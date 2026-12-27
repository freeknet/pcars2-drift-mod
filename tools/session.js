// The in-game test session, step by step: does the file work, asks what you see, and picks the next step. See docs/test-session.md.
//   node tools/session.js                              the guided session, same as test.cmd
//   node tools/session.js status | next | report       read only
//   node tools/session.js do <step|next|check|mod|record> [--dry-run]
//   node tools/session.js answer <question> <yes|no|partly|hang|skip> [note]
//   node tools/session.js again <question>             take one answer back, it is asked again
//   node tools/session.js stock [--dry-run]            back to the unmodified game
//   node tools/session.js new                          start over in a new session folder
// Options: --game <path> and --docs <path> as in install.js, --safe <path> for the second copy of the original archives.
//
// How it works: plan() replays all answers through flow() and stops at the first open question. That question also says which
// version of the mod must be in the game (`want`). If something else is there, bringing that version in is the next step.
// Nothing remembers "where we are", so closing the window at any moment, or changing an answer, does no harm.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const { spawn, spawnSync, execFileSync } = require('child_process');
const installer = require('./install.js');

const MOD = path.resolve(__dirname, '..'), FLAGS = ['--no-warnings', '--experimental-ffi'];
const BOOT = 'Pakfiles/BOOTFLOW.bff', PHYS = 'Pakfiles/PHYSICSPERSISTENT.bff', SPLASH = 'Pakfiles/BOOTSPLASH.bff';
const PATCHES = 'Pakfiles/0000', PATCH = PATCHES + '/patch.bff', CARLIST = 'vehicles/vehiclelist.lst';
const TMP = '.driftmod-tmp'; // the installer's name for half-written files, so that its clean-up finds ours too
const LB = 'Drift_Long_Beach', LZ = 'Drift_Leipzig';
const CARS = { mx5: 'Drift_MX5_Easy', f40: 'Drift_F40', gt86: 'Drift_GT86', r34: 'Drift_R34', bmw: 'Drift_BMW_1M', escort: 'Drift_Escort', mustang66: 'Drift_Mustang66' };
const HOURS = 36e5, VERSIONS = 'build/test-version.json'; // which version build/ holds

// ---- files ----
const sha = data => crypto.createHash('sha256').update(data).digest('hex');
const shaIf = file => { try { return sha(retry(() => fs.readFileSync(file))); } catch (e) { if (['ENOENT', 'ENOTDIR', 'EISDIR'].includes(e.code)) return null; throw e; } };
const sizeOf = file => { try { return fs.statSync(file).size; } catch { return null; } };
const list = dir => { try { return fs.readdirSync(dir); } catch { return []; } };
const inside = (file, dir) => !!dir && (path.resolve(file) + path.sep).toLowerCase().startsWith((path.resolve(dir) + path.sep).toLowerCase());
const nap = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
function retry(fn) { // OneDrive and virus scanners hold files for a moment
  for (let i = 0; ; i++) try { return fn(); } catch (e) {
    if (!['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
    if (i >= 8) { e.message += '\nAnother program may have this file open. Close it, then try again.'; throw e; }
    nap(50 * (i + 1));
  }
}
const unlink = file => retry(() => fs.rmSync(file, { force: true }));
// The real name never holds half a file. `src` is a path (time stamp kept) or a buffer. The result is compared by hash.
function place(c, dest, src) {
  const tmp = dest + TMP, want = Buffer.isBuffer(src) ? sha(src) : shaIf(src);
  c.step('write ' + dest);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  unlink(tmp);
  retry(() => Buffer.isBuffer(src) ? fs.writeFileSync(tmp, src) : fs.copyFileSync(src, tmp));
  fs.chmodSync(tmp, 0o666);
  const fd = retry(() => fs.openSync(tmp, 'r+')); try { c.flush(fd); } finally { fs.closeSync(fd); }
  if (shaIf(tmp) !== want) { unlink(tmp); throw new Error('The copy is not the same as the original: ' + dest); }
  c.step('rename ' + dest);
  retry(() => fs.renameSync(tmp, dest));
}
const readJson = file => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };

// ---- context, and what is in the game right now ----
function context(o = {}) {
  const game = path.resolve(o.game || path.dirname(MOD)), own = game.toLowerCase() === path.dirname(MOD).toLowerCase(), e = process.env;
  return {
    game, docs: o.docs, safe: path.resolve(o.safe || path.join(os.homedir(), 'PCARS2-original-files')), runs: path.join(MOD, 'runs'),
    store: own ? path.join(MOD, 'backup') : path.join(MOD, 'backup', 'other-' + sha(game.toLowerCase()).slice(0, 8)), // same rule as install.js
    log: o.log || console.log, step: o.step || (() => {}), flush: o.flush || fs.fsyncSync, now: o.now || Date.now,
    processes: o.processes || (() => execFileSync('tasklist', ['/FO', 'CSV', '/NH'], { encoding: 'latin1', maxBuffer: 2 ** 26 })),
    free: o.free || (dir => { const s = fs.statfsSync(dir); return s.bavail * s.bsize; }),
    cloud: o.cloud || [e.OneDrive, e.OneDriveConsumer, e.OneDriveCommercial].filter(Boolean),
    show: o.show || (file => spawn('cmd', ['/d', '/s', '/c', '"start "" "%DRIFT_FILE%""'], { windowsVerbatimArguments: true, detached: true, stdio: 'ignore', env: { ...e, DRIFT_FILE: file } }).unref()), // as a variable, so that a % in the path does no harm
    shares: o.shares || (() => { try { const m = require('./telemetry.js').openMap('$pcars2$'); if (m) m.close(); return !!m; } catch { return false; } }), // does the game give out its driving data right now?
    at: rel => path.join(game, rel),
  };
}
const gameRunning = c => /^"pcars2(avx)?\.exe"/im.test(c.processes()); // same check as install.js
const cloudRunning = c => c.cloud.some(d => inside(c.game, d)) && /^"OneDrive(\.Sync\.Service)?\.exe"/im.test(c.processes());
const manifest = c => ['manifest.json', 'manifest.copy.json'].map(f => readJson(path.join(c.store, f))).find(m => m && m.state && m.files && m.archives) || null;
const backupOf = (c, man, a) => path.join(c.store, 'archives', man.archives[a].stock.slice(0, 12), path.basename(a));
const safeOf = (c, a) => path.join(c.safe, path.basename(a));

const OUR_PATCHES = ['build/patch', 'build/tests/patch-test/1-menu', 'build/tests/patch-test/2-gearbox'].map(d => path.join(MOD, d, PATCH));
function look(c, s) {
  const man = manifest(c), splash = sizeOf(c.at(SPLASH)), boot = sizeOf(c.at(BOOT)), phys = sizeOf(c.at(PHYS)), there = fs.existsSync(c.at(PATCHES));
  const names = list(c.at(PATCHES)), live = there ? shaIf(c.at(PATCH)) : null;
  const ours = live !== null && [...OUR_PATCHES.map(shaIf), ...(s ? s.patches : [])].includes(live);
  return {
    man, stage: !man ? 'none' : man.state === 'installed' ? man.stage : 'broken',
    boot: boot === null ? 'gone' : boot === splash ? 'mod' : 'stock', phys: phys === null ? 'gone' : phys === splash ? 'small' : 'stock',
    patch: ours, patchNew: ours && live === shaIf(OUR_PATCHES[0]), patchTrace: ours || names.includes('patch.bff' + TMP) || there && !names.length && !!s && s.patches.length > 0,
    foreign: there && !fs.statSync(c.at(PATCHES)).isDirectory() ? [PATCHES] : names.filter(n => n !== 'patch.bff' + TMP && !(n === 'patch.bff' && ours)),
  };
}

// ---- the session file ----
const stamp = t => new Date(t - new Date(t).getTimezoneOffset() * 6e4).toISOString().slice(0, 16).replace('T', ' ');
function find(c) {
  const all = list(c.runs).filter(n => /^session-/.test(n)).map(n => { const dir = path.join(c.runs, n), s = ['session.json', 'session.copy.json'].map(f => readJson(path.join(dir, f))).find(x => x && x.game && x.started && x.answers); return s && { ...s, dir }; });
  return all.filter(s => s && s.game.toLowerCase() === c.game.toLowerCase()).sort((a, b) => a.started - b.started).pop() || null;
}
function save(c, s) { const data = Buffer.from(JSON.stringify({ ...s, dir: undefined }, null, 1)); for (const f of ['session.json', 'session.copy.json']) place(c, path.join(s.dir, f), data); }
const create = c => locked(c, null, () => createNow(c));
function createNow(c) {
  const old = find(c), day = 'session-' + stamp(c.now()).slice(0, 10); let name = day;
  for (let i = 2; fs.existsSync(path.join(c.runs, name)); i++) name = `${day}-${i}`;
  if (old) mendTune(c, old);
  const s = { game: c.game, started: c.now(), checked: null, cloud: null, stock: old ? old.stock : null, answers: {}, old: [], logs: [], recordings: [], failed: [], tune: {}, tuning: null,
    world: old ? old.world : null, patches: old ? old.patches : [], list: old ? old.list : null, dir: path.join(c.runs, name) };
  save(c, s); logScan(c, s, true);
  return s;
}
const diary = (c, s, text) => { fs.mkdirSync(s.dir, { recursive: true }); fs.appendFileSync(path.join(s.dir, 'log.txt'), `${stamp(c.now())}  ${text.replace(/\n/g, '\n                  ')}\n`); };

// Runs one of the other tools. It gets no window of its own, its words go to the diary.
function tool(c, s, script, args) {
  c.step('run ' + script);
  const r = spawnSync(process.execPath, [...FLAGS, path.join(MOD, script), ...args], { encoding: 'utf8', cwd: MOD, maxBuffer: 2 ** 28 }), text = ((r.stdout || '') + (r.stderr || '') + (r.error ? r.error.message : '')).trim();
  diary(c, s, `${script} ${args.join(' ')}\n${text}`);
  if (r.status !== 0) throw new Error(`${script} stopped: ${text.split('\n').filter(Boolean).slice(-4).join('\n')}`);
  return text;
}
function install(c, s, command, options = {}) {
  let text = '';
  try { installer.run(command, { game: c.game, docs: c.docs, processes: c.processes, free: c.free, flush: c.flush, step: c.step, log: t => { text += t + '\n'; }, ...options }); }
  finally {
    if (s && !options.dryRun) diary(c, s, `install.js ${command} ${options.stage || ''}\n${text.trim()}`);
    for (const [, file] of text.matchAll(/^Moved a changed file to (.+)$/gm)) c.log(`One file had been changed by something else. I kept that version here:\n  ${file}`);
  }
  return text;
}
// Which dumps and logs did the game write since the last mark? Never a reason to stop.
function logScan(c, s, mark) {
  try {
    const text = tool(c, s, 'tools/telemetry.js', ['log-scan', '--out', s.dir, ...(mark ? ['--mark'] : [])]);
    return text.split(/\r?\n(?=NEW |CHANGED )/).slice(1).map(t => t.split(/\r?\n/).slice(0, 4).map(l => l.trim()).join(' | '));
  } catch { return []; }
}

// ---- first step: is everything ready? ----
const count = name => { try { return fs.readFileSync(path.join(MOD, 'build/lists', name), 'utf8').split('\n').filter(l => l.trim()).length; } catch { return 0; } };
// What a dry run says about parts that are missing in build/. A build can also break or change after the safety check, so this runs before every install.
function gaps(text, want) {
  const cars = want.cars === 'plain-car' ? [CARS.mx5] : Object.values(CARS), tracks = want.stage !== 'all' || want.tracks === 'skid-pad' ? [] : [LB, LZ].filter(t => !/^only-/.test(want.tracks) || want.tracks === 'only-' + t);
  const listed = name => { try { return fs.readFileSync(path.join(MOD, 'build/lists', name), 'latin1').toLowerCase(); } catch { return ''; } }, lists = listed('vehiclelist.add.txt') + listed('tracklist.add.txt');
  return [...(want.stage === 'A1' ? [] : [...cars, ...tracks]).filter(n => !lists.includes(n.toLowerCase() + (tracks.includes(n) ? '.trd' : '.crd'))).map(n => n + ' is not in the lists of the build.'),
    ...text.split('\n').filter(l => /^NOTE: (archives are missing|in the build but in no list|build\/tracks does not)/.test(l) && !(/^only-/.test(want.tracks) && /in no list/.test(l) && !/\.crd/i.test(l)))]; // with one track only, the other one is there but not listed
}
// The two original archives, copied to a place that neither OneDrive nor a clean-up of the game folder reaches. Returns their hashes.
function safeCopies(c, dry) {
  if (inside(c.safe, c.game) || c.cloud.some(d => inside(c.safe, d))) throw new Error(`The folder ${c.safe} must be outside the game folder and outside OneDrive.`);
  const man = manifest(c), hashes = {};
  for (const a of [BOOT, PHYS]) {
    const from = man ? backupOf(c, man, a) : c.at(a), to = safeOf(c, a), have = shaIf(to), want = hashes[a] = man ? man.archives[a].stock : shaIf(from);
    if (have && have !== want) throw new Error(`${to} is a different file. I did not touch it. Rename the folder it is in, then try again.`);
    if (!have && shaIf(from) !== want) throw new Error(`The backup of ${path.basename(a)} is damaged.`);
    if (!have && !dry) place(c, to, from);
  }
  const about = path.join(c.safe, 'READ ME.txt');
  if (!dry && !fs.existsSync(about)) place(c, about, Buffer.from('These are original files of Project CARS 2, saved before the drift mod was installed.\r\nKeep them for as long as the mod is in the game.\r\nTo put them back by hand: close the game and copy the two .bff files into the folder Pakfiles of the game.\r\n'));
  return hashes;
}
const check = (c, s, dry) => dry ? checkAll(c, s, true) : locked(c, s, () => checkAll(c, s));
function checkAll(c, s, dry) {
  const problems = [], good = t => c.log('  ok       ' + t), bad = (t, more) => { problems.push(t); c.log('  PROBLEM  ' + t + (more ? '\n           ' + more : '')); };
  let now = look(c, s);
  if (gameRunning(c)) bad('The game is running.', 'Close it completely and try again.'); else good('The game is closed');
  if (problems.length && !dry) return problems;
  if (!dry && (now.stage === 'broken' || now.man && (now.boot !== 'mod' || now.phys !== 'gone'))) { for (const [, how] of work(c, s, STOCK)) how(); good('Something was left over from an earlier test. It is cleaned up'); now = look(c, s); }
  if (!now.man && (now.boot !== 'stock' || now.phys !== 'stock')) { bad('The original game files are not in their place.', 'Bring the normal game back first (key R).'); return problems; }
  if (now.foreign.length) bad('There is something in the folder Pakfiles\\0000 that is not from us: ' + now.foreign.join(', '), 'Another mod? Move that folder somewhere else, then try again. I leave it alone.');
  else good('No other mod in the way');
  const free = c.free(c.game);
  if (free < 2.2 * 2 ** 30) bad(`Only ${(free / 2 ** 30).toFixed(1)} GB free on the disk.`, 'The mod needs about 2 GB. Make some room, then try again.'); else good(`${Math.floor(free / 2 ** 30)} GB free on the disk`);

  let whole = false, text = ''; const tests = ['cars', 'tracks'].filter(k => built(k) !== 'normal'); // an earlier session may have left test versions in build/
  if (tests.length && dry) c.log('  note     The last test left a test version behind. The real check builds the normal one again first.');
  else try {
    if (tests.length) { c.log('  ...      The last test left a test version behind. I build the normal one again. This can take three minutes.'); for (const k of tests) build(c, s, k, 'normal'); }
    text = install(c, s, 'install', { dryRun: true, stage: 'all' });
    const notes = [...new Set([...gaps(text, { ...STOCK, stage: 'all' }), ...text.split('\n').filter(l => l.startsWith('NOTE') && !/game is running|saved-game folder|files changed since/.test(l))])];
    if (notes.length) bad('The mod is not complete.', 'Tell the assistant: ' + notes.join('\n           '));
    else { whole = true; good(`The mod is complete: ${count('vehiclelist.add.txt')} cars, ${count('tracklist.add.txt')} tracks`); }
  } catch (e) { bad('The mod cannot be installed like this.', 'Tell the assistant: ' + e.message.replace(/\n/g, '\n           ')); }

  if (whole) try { // only now are the archives known to be sound and the stock ones
    const hashes = safeCopies(c, dry); if (!dry) s.stock = hashes;
    good(dry ? `The original game files can be copied to ${c.safe}` : `The original game files are safe in ${c.safe}`);
  } catch (e) { bad('No safe copy of the original game files.', e.message); }

  const saves = list(path.join(MOD, 'backup')).some(n => /^save-/.test(n) && list(path.join(MOD, 'backup', n)).length) || list(path.join(c.store, 'saves')).some(n => n.endsWith('.json'));
  if (/^NOTE: no saved-game folder/m.test(text)) c.log(saves ? '  ok       Your saved games are backed up' : '  note     I found no saved games in your Documents folder, so there is nothing to back up');
  else good(saves ? 'Your saved games are backed up' : 'Your saved games will be backed up together with the first install');
  if (!problems.length && !dry) { s.checked = c.now(); save(c, s); }
  return problems;
}

// ---- file work: from what is in the game to what the next question needs ----
const STOCK = { stage: 'none', cars: 'normal', tracks: 'normal', boot: 'mod', phys: 'gone', patch: false, list: false, tune: [] };
const LISTFILE = { cars: 'vehiclelist.add.txt', tracks: 'tracklist.add.txt' }; // each build writes its list last
const builtAt = kind => { try { return fs.statSync(path.join(MOD, 'build/lists', LISTFILE[kind])).mtimeMs; } catch { return null; } };
const parts = want => ({ cars: ['cars'], all: ['cars', 'tracks'] }[want.stage] || []);
// The label of what build/ holds. A build that somebody made outside the session counts as the normal one.
const versions = () => readJson(path.join(MOD, VERSIONS)) || { cars: { label: 'normal' }, tracks: { label: 'normal' } };
// The exception: gold wheels that were tried by hand. The main test must start with the safe ones.
const goldKept = () => { const spec = readJson(path.join(MOD, 'cars', CARS.f40 + '.json')); return !!(spec && spec.kit && spec.kit.gold); };
const built = kind => {
  const b = versions()[kind], at = builtAt(kind), label = b && b.at !== undefined && b.at !== at && !(Math.abs(b.at - at) < 10) ? 'normal' : b && b.label; // 10 ms: a copied folder keeps its times, but not to the last digit
  return label === 'normal' && kind === 'cars' && fs.existsSync(path.join(MOD, 'build/cars/vehicles/textures/drift_f40_wheel_diff.dds')) && !goldKept() ? 'gold by hand' : label;
};
const listState = (c, s) => s.list && shaIf(c.at(CARLIST)) === s.list.after;

function installed(c, s, want, now) { // is this version in the game, as last built?
  if (now.stage !== want.stage) return false;
  if (want.stage === 'none') return now.boot === 'stock' && now.phys === 'stock';
  if (now.boot !== want.boot || now.phys !== want.phys) return false;
  const w = s.world || {}, known = w.date === now.man.date, blank = s.world && w.date === null; // null: an install of ours did not finish
  return !blank && parts(want).every(k => (known ? w[k] : 'normal') === want[k] && !(builtAt(k) > Date.parse(now.man.date)));
}
const opsLeft = (s, want) => want.tune.filter(k => !s.tune[k]);
const fits = (c, s, want, now = look(c, s)) => installed(c, s, want, now) && !opsLeft(s, want).length && !!s.list === want.list && (!want.list || listState(c, s)) && (want.patch ? now.patchNew : !now.patchTrace);

const GOLD = /^gold-([12])(-packed)?$/; // the normal cars, but the F40 with our own gold wheels: way 1 or 2
function carBuild(c, s, label) {
  if (label === 'normal') return tool(c, s, 'tools/build-cars.js', []);
  const step = /^f40-(\d)(-stock)?(-packed)?$/.exec(label);
  if (step) return tool(c, s, 'build/tests/f40-steps/make.js', [step[1], ...(step[2] ? ['--stock-handling'] : []), ...(step[3] ? ['--packed'] : [])]);
  const gold = GOLD.exec(label);
  if (gold) try { return tool(c, s, 'tools/build-cars.js', ['--gold', gold[1], ...(gold[2] ? ['--packed'] : [])]); } catch (e) { // an extra must not hold up the session
    s.answers['gold-' + gold[1]] = { value: 'skip', note: 'could not be built', at: c.now() }; save(c, s);
    throw Object.assign(new Error(e.message + '\nSo I leave your own gold wheels out for now, and we go on with the wheels that worked.'), { settled: true });
  }
  // plain-car: only the easy Mazda, as an exact copy of its stock car under a new name
  const id = CARS.mx5, spec = readJson(path.join(MOD, 'cars', id + '.json')), dir = path.join(s.dir, 'specs');
  const group = new RegExp(`name\\s+"${spec.donor}"\\s+contents\\s+(\\S+)`, 'i').exec(fs.readFileSync(path.join(MOD, 'extracted/PHYSICSPERSISTENT/vehicles/physics/driveline/driveline.rg'), 'latin1'));
  const plain = Object.fromEntries(['id', 'vehicleName', 'shortName', 'model', 'donor', 'vehicleClass', 'vehicleGroup'].map(k => [k, spec[k]]));
  place(c, path.join(dir, id + '.json'), Buffer.from(JSON.stringify({ ...plain, driveline: { ...spec.driveline, contents: group[1] } }, null, 2)));
  return tool(c, s, 'tools/build-cars.js', ['--specs', dir]);
}
function trackBuild(c, s, label, have) {
  const all = fs.readdirSync(path.join(MOD, 'tracks')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)), one = /^only-(.+)$/.exec(label), run = (...a) => tool(c, s, 'tools/track-build.js', a);
  const full = ['normal', 'only-' + LB, 'only-' + LZ].includes(have); // both tracks are built, only the list differs
  if (one) { if (!full) run(); return run('--list', one[1]); }
  return label === 'normal' ? full ? run('--list', ...all) : run() : run(...{ plain: ['--plain'], repack: ['--repack'], 'skid-pad': ['--limits-off', 'Dynamik_Strecke'] }[label]);
}
function build(c, s, kind, label) {
  const have = built(kind), keep = value => place(c, path.join(MOD, VERSIONS), Buffer.from(JSON.stringify({ ...versions(), [kind]: value })));
  keep(null); // null: closed half-way, so build again
  (kind === 'cars' ? carBuild : trackBuild)(c, s, label, have);
  keep({ label, at: builtAt(kind) });
}

// One change with tools/tune.js. Its history tells whether a change that was cut off had been made already.
const history = id => { try { return fs.readFileSync(path.join(MOD, 'cars/history', id + '.jsonl'), 'utf8').split('\n').filter(Boolean); } catch { return []; } };
// tune.js writes the car first and its history second. If it was cut off in between, the car goes back to how it was, or one change would count twice.
function mendTune(c, s) {
  const t = s.tuning; if (!t || !t.spec) return;
  const id = CARS[t.key.split('-')[1]], file = path.join(MOD, 'cars', id + '.json');
  if (history(id).length !== t.lines || shaIf(file) === sha(t.spec)) return;
  place(c, path.join(s.dir, id + '.json.cut-off'), file); place(c, file, Buffer.from(t.spec));
}
function tune(c, s, key) {
  const [, back, car, n] = /^(undo|feel)-(\w+)-(\d+)$/.exec(key), id = CARS[car], again = s.tuning && s.tuning.key === key;
  if (again) mendTune(c, s); else { s.tuning = { key, lines: history(id).length, spec: fs.readFileSync(path.join(MOD, 'cars', id + '.json'), 'utf8') }; save(c, s); }
  let text = '';
  if (history(id).length === s.tuning.lines) text = tool(c, s, 'tools/tune.js', [id, back === 'undo' ? 'undo' : s.answers[key].value]);
  const last = history(id).length > s.tuning.lines ? JSON.parse(history(id).pop()) : null;
  const version = built('cars'); // tune.js builds the finished car, so a test version of the F40 is built again as a whole
  if (last) { if (car === 'f40' && version !== 'normal') build(c, s, 'cars', version); else tool(c, s, 'tools/tune.js', [id, 'build']); }
  s.tune[key] = { car, changed: !!last, what: last ? last.undo ? 'undone: ' + last.undo : last.what : text.split('\n')[0], why: last && last.why || '' };
  s.tuning = null; if (last) s.world = { cars: 'normal', tracks: 'normal', ...s.world, date: null }; // the game still has the old values
  save(c, s);
}

function putListBack(c, s) { // the line goes back into the file. If something else changed the file meanwhile, the installer deals with it: a new install moves it to the backup, "stock" leaves it and says so
  const { after, before, at, line } = s.list, live = shaIf(c.at(CARLIST)), man = manifest(c);
  if (live === after) {
    if (man && Object.keys(man.files).some(f => f.toLowerCase() === CARLIST)) { const text = fs.readFileSync(c.at(CARLIST), 'latin1'); place(c, c.at(CARLIST), Buffer.from(text.slice(0, at) + line + text.slice(at), 'latin1')); }
    else { c.step('delete ' + CARLIST); unlink(c.at(CARLIST)); } // the mod is out already and left this file because it was changed
  } else if (live !== before && s.world) s.world.date = null; // so that the right list is copied again
  s.list = null; save(c, s);
}
function shortenList(c, s) {
  const text = retry(() => fs.readFileSync(c.at(CARLIST))).toString('latin1'), hit = /^.*Agajanian_Watson_1963.*\r?\n/im.exec(text);
  if (!hit) throw new Error('The Agajanian Watson Roadster is not in the car list, so this test cannot be made.');
  const short = text.slice(0, hit.index) + text.slice(hit.index + hit[0].length);
  s.list = { before: sha(Buffer.from(text, 'latin1')), after: sha(Buffer.from(short, 'latin1')), at: hit.index, line: hit[0] }; save(c, s); // known before it is done
  place(c, c.at(CARLIST), Buffer.from(short, 'latin1'));
}
function takePatchOut(c, s) { // only our own files, and the folder only when it is empty then
  if (look(c, s).patch) { c.step('delete ' + PATCH); unlink(c.at(PATCH)); }
  unlink(c.at(PATCH + TMP));
  if (!list(c.at(PATCHES)).length) { c.step('remove folder ' + PATCHES); retry(() => fs.rmdirSync(c.at(PATCHES))); }
}
function putPatchIn(c, s) {
  if (look(c, s).foreign.length) throw new Error('There is another file in Pakfiles\\0000 that is not from us. I left it alone.');
  const hash = shaIf(OUR_PATCHES[0]); if (!hash) throw new Error('build/patch is missing. Tell the assistant.');
  if (!s.patches.includes(hash)) { s.patches.push(hash); save(c, s); } // known as ours before it is there
  place(c, c.at(PATCH), OUR_PATCHES[0]);
}
// If the installer's own backup is lost or damaged, the copy outside the game folder steps in.
function mendBackup(c) {
  const man = manifest(c);
  if (man) for (const a of [BOOT, PHYS]) if (shaIf(c.at(a)) !== man.archives[a].stock && shaIf(backupOf(c, man, a)) !== man.archives[a].stock && shaIf(safeOf(c, a)) === man.archives[a].stock) place(c, backupOf(c, man, a), safeOf(c, a));
}
function dropStandIn(c) { if (manifest(c) && fs.existsSync(c.at(PHYS)) && shaIf(c.at(PHYS)) === shaIf(c.at(SPLASH))) { c.step('delete ' + PHYS); unlink(c.at(PHYS)); } } // the installer does not know our stand-in
const NOTES = 'drift-mod-files.json'; // a copy of the installer's list of files, next to the safety copy, for as long as the mod is in the game
function findManifest(c) { // the list of installed files is gone, but the game's archives are not the original ones
  const copy = readJson(path.join(c.safe, NOTES)), now = look(c, null), gone = readJson(path.join(c.store, 'manifest.removed.json'));
  if (copy && copy.game.toLowerCase() === c.game.toLowerCase() && !(gone && gone.date === copy.manifest.date)) return place(c, path.join(c.store, 'manifest.json'), Buffer.from(JSON.stringify(copy.manifest, null, 1)));
  for (const [a, state] of [[BOOT, now.boot], [PHYS, now.phys]]) {
    if (state === 'stock') continue;
    if (!shaIf(safeOf(c, a))) throw new Error(`There is no copy of ${path.basename(a)} in ${c.safe}. See "Restore by hand" in docs\\install.md.`);
    if (state !== 'gone' && shaIf(c.at(a)) !== shaIf(c.at(SPLASH))) throw new Error(`${a} is from another mod. I left it alone.`);
    place(c, c.at(a), safeOf(c, a));
  }
  c.log('The original game files are back. The list of the mod\'s own files is lost, so those files are still there. They should do no harm. Tell the assistant.');
}

// Everything between here and there, as a list of [what, how]. Each part can be repeated, so a step that was cut off just runs again.
function work(c, s, want, force) {
  const now = look(c, s), todo = [], add = (what, how) => todo.push([what, how]), odd = !!s.list && ![s.list.before, s.list.after].includes(shaIf(c.at(CARLIST)));
  if (s.list && !want.list) add('put the car list back', () => putListBack(c, s));
  if (now.patchTrace && !want.patch) add('take the map file out', () => takePatchOut(c, s));
  if (!now.man && (now.boot !== 'stock' || now.phys !== 'stock')) add('find the list of installed files', () => findManifest(c));
  if (want.stage === 'none') {
    if (now.stage !== 'none' || now.boot !== 'stock' || now.phys !== 'stock') add('take the mod out of the game', () => { mendBackup(c); dropStandIn(c); install(c, s, 'uninstall'); unlink(path.join(c.safe, NOTES)); s.world = null; save(c, s); });
    return todo;
  }
  let fresh = false;
  for (const k of parts(want)) if (built(k) !== want[k]) { fresh = true; add(`prepare the ${k} (version "${want[k]}")`, () => build(c, s, k, want[k])); }
  for (const key of opsLeft(s, want)) { fresh = true; add(`change the car (${key})`, () => tune(c, s, key)); }
  const need = force || fresh || odd || !installed(c, s, want, now);
  if (need && s.list && want.list) todo.unshift(['put the car list back', () => putListBack(c, s)]);
  if (need) add(`copy the mod into the game (stage ${want.stage})`, () => {
    if (installed(c, s, want, look(c, s)) && !force) return; // a tuning change that changed nothing
    mendBackup(c); dropStandIn(c);
    const was = manifest(c), other = was && [BOOT, PHYS].some(a => ![null, was.archives[a].stock, was.archives[a].installed].includes(shaIf(c.at(a))));
    if (was && (was.state !== 'installed' || other)) install(c, s, 'uninstall'); // cut off half-way, or another program put its own archive there: start from the normal game. The installer keeps that other file
    s.stock = safeCopies(c);
    const missing = gaps(install(c, s, 'install', { dryRun: true, stage: want.stage }), want);
    if (missing.length) throw new Error('The mod in the folder "build" is not complete right now, so I did not copy it. Tell the assistant:\n' + missing.join('\n'));
    s.world = { cars: want.cars, tracks: want.tracks, date: null }; save(c, s);
    install(c, s, 'install', { stage: want.stage, replaceEdited: true });
    const man = manifest(c); place(c, path.join(c.safe, NOTES), Buffer.from(JSON.stringify({ game: c.game, manifest: man }))); // for the day when backup/ is lost
    if (want.boot === 'stock') place(c, c.at(BOOT), backupOf(c, man, BOOT));
    if (want.phys !== 'gone') place(c, c.at(PHYS), want.phys === 'small' ? c.at(SPLASH) : backupOf(c, man, PHYS));
    s.world.date = man.date; save(c, s);
  });
  if (want.list) add('take one car off the list', () => { if (s.list) putListBack(c, s); shortenList(c, s); });
  if (want.patch && !now.patchNew) add('add the map file', () => putPatchIn(c, s));
  return todo;
}
// One worker at a time. Windows holds this lock and lets go when the program ends, however it ends. So an old lock can never block anything.
const ALONE = 0x10000000; // libuv: open a file without sharing it
function locked(c, s, fn) { // `s` is read again once we have the lock, because another window may have written it
  fs.mkdirSync(c.runs, { recursive: true }); let fd;
  try { fd = retry(() => fs.openSync(path.join(c.runs, 'session.lock'), fs.constants.O_RDWR | fs.constants.O_CREAT | ALONE)); } catch (e) { if (!['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e; throw Object.assign(new Error('Another test window is working right now. Wait until it is done.'), { busy: true }); }
  try {
    const now = s && find(c); if (now && now.dir === s.dir) Object.assign(s, now);
    // The installer's own lock is a process number. After a crash that number can belong to any other program, which would block it for good.
    const lock = path.join(c.store, 'installer.lock');
    if (fs.existsSync(lock) && !(Date.now() - fs.statSync(lock).mtimeMs < HOURS / 2 && new RegExp(`^"node\\.exe","${Number(fs.readFileSync(lock, 'utf8'))}"`, 'im').test(c.processes()))) unlink(lock);
    return fn();
  } finally { fs.closeSync(fd); }
}
const update = (c, s, change) => locked(c, s, () => { change(s); save(c, s); });
function failed(c, s, step, e) { if (!e.busy) try { update(c, s, () => s.failed.push({ at: c.now(), step, message: e.message })); } catch { /* the message on the screen is what counts */ } }
function reach(c, s, want, force) {
  locked(c, s, () => { for (const [what, how] of work(c, s, want, force)) {
    if (gameRunning(c)) throw new Error('The game is running. Close it completely first.');
    diary(c, s, 'step: ' + what); how();
  } });
  if (!fits(c, s, want)) throw new Error('The files in the game are not what they should be. Tell the assistant.');
  if (want.stage !== 'none') logScan(c, s, true);
}
function backToStock(c, s) { // returns what the two archives were compared with
  const man = manifest(c), known = Object.fromEntries([BOOT, PHYS].map(a => [a, man ? man.archives[a].stock : s.stock && s.stock[a]]));
  reach(c, s, STOCK);
  const all = [BOOT, PHYS].map(a => { const live = shaIf(c.at(a)); let safe = null; try { safe = shaIf(safeOf(c, a)); } catch { /* held by another program: then the known hash decides */ } return { name: path.basename(a), safe, copy: live === safe, known: live === known[a], proof: !!(safe || known[a]) }; });
  const bad = all.filter(x => x.proof && !x.copy && !x.known), left = readJson(path.join(c.store, 'leftovers.json')) || { files: [], dirs: [] }, there = l => l.filter(p => fs.existsSync(c.at(p))), show = l => l.slice(0, 10).map(p => '  ' + c.at(p)).join('\n') + (l.length > 10 ? `\n  and ${l.length - 10} more` : '');
  if (bad.length) throw new Error(`${bad.map(x => x.name).join(' and ')} in the folder Pakfiles is not the original file. The original should be in ${c.safe}. Tell the assistant.`);
  for (const x of all) if (x.safe && !x.copy) c.log(`The copy of ${x.name} in ${c.safe} was changed by something. The one in the game is the original.`);
  const files = there(left.files), dirs = there(left.dirs).filter((d, i, l) => ![...files, ...l].some(p => p.toLowerCase().startsWith(d.toLowerCase() + '/'))), { foreign } = look(c, s);
  if (files.length) c.log(`Left over: these files were changed after I put them in, so I did not delete them. They should do no harm. If you do not need them, delete them.\n${show(files)}`);
  if (dirs.length) c.log(`Left over: these folders hold files that are not from me.\n${show(dirs)}`);
  if (foreign.length) c.log('One thing is left in the folder Pakfiles\\0000 that is not from us: ' + foreign.join(', '));
  return all.every(x => x.copy) ? 'copy' : all.every(x => x.copy || x.known) ? 'known' : '';
}
const PROOF = { copy: 'Its two start files are the same as the safe copies.', known: 'Its two start files are the original ones.', '': 'I have no copy of the original files to compare it with.' };

// ---- the path through the questions ----
function flow({ ask, go, note, end, tuned, gold, trouble, open }) {
  const fails = v => v === 'no' || v === 'hang', works = id => !fails(ask(id)), fine = id => { const v = ask(id); if (fails(v) || v === 'partly') trouble(id); return !fails(v); }, stop = id => { go({ ...STOCK }); end(id); };

  // Part 1: the normal game
  if (!works('stock-menu')) stop('game-broken');
  const shared = ask('shared-memory') !== 'no';
  if (!works('stock-drive')) stop('game-broken');
  if (shared) ask('stock-record');

  // Part 2: everything at once, and smaller steps only where something fails
  const boot = () => { // is it the exchanged start files?
    go({ stage: 'A1' }); if (works('boot')) return note('The two exchanged start files alone are fine.', 'Stage A1 works.');
    go({ phys: 'small' }); if (works('boot-small')) { note('The start files had to be exchanged in a slightly different way.', 'PHYSICSPERSISTENT.bff must be a copy of BOOTSPLASH.bff instead of missing. install.js does not do that yet.', true); return 'small'; }
    go({ phys: 'stock' }); const first = works('boot-first');
    go({ phys: 'gone', boot: 'stock' }); const second = works('boot-second');
    note(first && second ? 'Each of the two start files can be exchanged alone, but not both together.' : first || second ? 'Only one of the two start files can be exchanged.' : 'Neither of the two start files can be exchanged.', `Only BOOTFLOW exchanged: ${first ? 'works' : 'fails'}. Only PHYSICSPERSISTENT removed: ${second ? 'works' : 'fails'}.`);
    stop('boot-fails');
  };
  const plainCar = () => { go({ cars: 'plain-car' }); const ok = works('plain-car'); note(ok ? 'One plain copy of a normal car works. So the fault is in our changes or in another car.' : 'Not even one plain copy of a normal car works.'); return ok; };

  go({ stage: 'all' });
  let tracks = [LB, LZ], cars = true, f40 = false, rims = false, mx5 = false, menu = works('menu');
  if (!menu && boot() === 'small') { go({ stage: 'all' }); menu = works('menu-small'); }
  if (!menu) {
    go({ stage: 'cars' });
    if (!works('menu-cars')) { plainCar(); stop('cars-break-menu'); }
    note('The menu opens with our cars, but not with both tracks.');
    go({ stage: 'all', tracks: 'only-' + LB }); if (works('menu-long-beach')) tracks = [LB];
    else { go({ tracks: 'only-' + LZ }); if (works('menu-leipzig')) tracks = [LZ]; else { tracks = []; go({ stage: 'cars', tracks: 'normal' }); } }
  }

  const listed = ask('cars-listed'); if (listed === 'partly') trouble('cars-listed');
  if (listed === 'hang') { plainCar(); stop('cars-break-menu'); }
  if (listed === 'no') {
    cars = false; go({ list: true }); const read = ask('list-test') === 'yes'; go({ list: false });
    note(read ? 'The game reads our car list, but does not take our cars.' : 'The game does not read our car list.');
    if (!read) stop('list-ignored');
  }
  if (tracks.length && !fine('tracks-listed')) { tracks = []; note('The new tracks are not listed.'); }
  if (!cars && !tracks.length) stop('nothing-new');

  if (cars) {
    mx5 = works('mx5');
    if (!mx5 && !works('stock-car')) { // our car is not to blame, even a normal one fails
      if (boot() !== 'small') { note('With our cars added, a normal car fails too.'); stop('cars-break-stock'); }
      go({ stage: 'all' }); mx5 = works('mx5-small'); if (!mx5) stop('cars-break-stock');
    }
    if (!mx5 || ask('mx5') === 'partly') trouble('mx5');
    if (!mx5) { if (works('gt86')) note('The easy Mazda fails, but another drift car works.'); else { plainCar(); cars = false; } }
  }

  let best = 'normal';
  const steps = first => { // the F40 in small steps, loose files first, then packed
    if (first) { go({ cars: 'f40-1' }); if (!works('f40-1')) { go({ cars: 'f40-1-stock' }); note(works('f40-1-stock') ? 'The F40 works with its normal handling: one of our handling values is at fault.' : 'Even a plain copy of the F40 fails.'); return false; } }
    go({ cars: 'f40-2' }); const front = ask('f40-2'); let p = '';
    if (front === 'partly') { note('The game shows our car parts, but wrongly.'); return false; }
    if (fails(front)) { p = '-packed'; go({ cars: 'f40-2-packed' }); const v = ask('f40-2-packed'); if (v === 'partly' || fails(v)) { note('The game does not show our car parts properly, loose or packed.'); return false; } }
    go({ cars: 'f40-3' + p }); if (!works('f40-3' + p)) { best = 'f40-2' + p; note('The body kit works, our wheels do not.'); return true; }
    if (p) { go({ cars: 'f40-4-packed' }); if (works('f40-4-packed')) { best = 'f40-4-packed'; rims = true; note('The F40 works when its parts are packed.', 'To keep it: "packed": true under "kit" in cars/Drift_F40.json.', true); return true; } }
    best = 'f40-3' + p; note('The F40 works without the rear part and our own paint. One of those is at fault.'); return true;
  };
  // Our own gold wheels. Two new things at once would hide which one fails, so this comes after everything else on the car works.
  // Way 1 first: the game does the same itself for its white wheels. Way 2 has the same meshes and textures, but finds the textures in another way.
  // So it can help where way 1 shows a wrong picture. It adds a new kind of file, so after a hang the old wheels come back at once.
  const ownGold = safe => {
    const p = safe.endsWith('-packed') ? '-packed' : '', seen = [];
    for (const way of [1, 2]) {
      const id = 'gold-' + way; go({ cars: id + p }); let v = ask(id); seen.push(`Way ${way}: ${v}`);
      if (v === 'partly') { const odd = ask(id + '-odd'); if (odd === 'keep') { trouble(id); v = 'yes'; } else if (odd !== 'second') { note('Your own gold wheels load, but do not look right. The plain gold ones are back.', seen.join(', ') + '.'); break; } }
      if (v === 'yes') return note('Your own gold wheels work in the game.', `To have them in every build: "gold": ${way} under "kit" in cars/Drift_F40.json.`, true);
      if (v === 'skip') { open(); break; }
      if (v === 'hang' || way === 2) { note('Your own gold wheels do not work yet. The plain gold ones are back.', `${seen.join(', ')}.${way === 2 && !p ? ' Not tried: tools/build-cars.js --gold 2 --packed.' : ''}`); break; }
    }
    go({ cars: safe });
  };
  if (cars) {
    const v = ask('f40');
    if (fails(v)) { f40 = steps(true); if (!f40) trouble('f40'); }
    else if (v !== 'skip') { f40 = true; if (v === 'partly') trouble('f40'); if (fails(ask('f40-kit'))) { if (!steps(false)) trouble('f40-kit'); } else { fine('f40-kit'); rims = fine('f40-wheels'); rims = fine('f40-liveries') && rims; } }
  }

  if (tracks.length) {
    const ids = { [LB]: 'long-beach', [LZ]: 'leipzig' }, ok = tracks.filter(t => works(ids[t])); for (const t of ok) if (ask(ids[t]) === 'partly') trouble(ids[t]);
    if (tracks.length === 2 && !ok.length) {
      go({ tracks: 'plain' });
      if (works('tracks-plain')) note('A track loads without our cones: the cones or the start position are at fault.');
      else { tracks = []; go({ tracks: 'skid-pad' }); note(`Neither new track loads. The normal track with the round area ${works('skid-pad') ? 'works' : 'fails too'}.`, 'track-build.js --plain fails, now --limits-off Dynamik_Strecke is in the game.'); }
    } else if (tracks.length === 2 && ok[0] === LZ) {
      go({ tracks: 'repack' }); if (works('long-beach-repack')) note('Drift Long Beach works when it is packed in another way.', 'Always build with: track-build.js --repack', true); else { tracks = ok; go({ tracks: 'only-' + LZ }); note('Drift Long Beach does not load.'); }
    } else if (ok.length < tracks.length) { note(`${ok.length || tracks[0] === LZ ? 'Drift Leipzig' : 'Drift Long Beach'} does not load.`); tracks = ok; if (ok.length) go({ tracks: 'only-' + LB }); }
  }
  if (cars && ask('other-cars') === 'no') for (const id of ['gt86', 'r34', 'bmw', 'escort', 'mustang66']) fine(id);

  // Extras
  if (cars) go({ cars: best });
  if (f40 && rims && !gold.kept) { if (gold.ready && ask('gold-wanted') === 'yes') ownGold(best); else open(); }
  if (tracks.length && ask('maps-wanted') === 'yes') { go({ patch: true }); if (fails(ask('maps'))) { go({ patch: false }); note('The map on the screen does not work this way.', 'patch.bff failed. The other way is plan B in build/patch/README.md.'); } else if (ask('maps') === 'partly') trouble('maps'); }
  for (const car of [f40 && 'f40', mx5 && 'mx5'].filter(Boolean)) for (let n = 1; ; n++) {
    const feel = `feel-${car}-${n}`; if (['good', 'skip'].includes(ask(feel))) break;
    go({ tune: feel }); if (tuned(feel) && !tuned(feel).changed) continue; // that value is at its limit already
    if (ask(`better-${car}-${n}`) === 'no') go({ tune: `undo-${car}-${n}` });
  }
  end(cars ? 'done' : 'done-no-cars');
}
const GOLDFILES = [...['diff', 'spec', 'nmp8888', 'blur_diff', 'blur_spec'].map(k => `textures/drift_f40_wheel_${k}.dds`), 'ferrari_f40_lm/drift_f40_wheel.bmt', 'ferrari_f40_lm/drift_f40_wheel_alpha.bmt']; // not in the repo, so they can be missing
const extra = id => !QUESTIONS[id] || QUESTIONS[id]().part === 3;
function plan(s, smooth) { // smooth: count on, as if every open question of the main test were answered with yes
  const want = { ...STOCK, tune: [] }, notes = [], asked = [], wrong = [], out = {}, halt = (k, v) => { out[k] = v; throw out; };
  const answers = s ? s.answers : {}, gold = { ready: GOLDFILES.every(f => fs.existsSync(path.join(MOD, 'kit/f40/wheel-material/vehicles', f))), kept: goldKept(), open: false };
  try {
    flow({
      ask: id => { if (!asked.includes(id)) asked.push(id); return answers[id] ? answers[id].value : smooth && !extra(id) ? 'yes' : halt('question', id); }, end: id => halt('end', id), note: (text, detail, solved) => { notes.push({ text, detail, solved }); }, tuned: k => s && s.tune[k], trouble: id => { if (!wrong.includes(id)) wrong.push(id); },
      go: v => { if (typeof v.tune === 'string') want.tune.push(v.tune); else Object.assign(want, v, v.tune && { tune: [...want.tune] }); }, gold, open: () => { gold.open = true; },
    });
  } catch (e) { if (e !== out) throw e; }
  return { ...out, want, notes, asked, gold, wrong: wrong.map(id => ({ id, value: answers[id] && answers[id].value })) };
}
// What comes next: the OneDrive pause, the safety check, file work, a question, or the end.
function pending(c, s) {
  const p = plan(s), q = p.question ? question(p.question, s, p.want) : ENDS[p.end], cloud = () => cloudRunning(c) && !(s && s.cloud && c.now() - s.cloud < 20 * HOURS);
  const step = !s || !s.checked ? { kind: 'check', name: 'check' } : !fits(c, s, p.want) ? { kind: 'step', name: (q.step || ['mod'])[0], text: (q.step || [])[1] || (p.want.stage === 'none' ? TAKE_OUT : s.world && GOLD.test(s.world.cars) && !GOLD.test(p.want.cars) ? 'I take the new gold wheels out. The F40 gets the wheels back that it had before.' : 'I put the mod back into the game, the way it has to be for the next question.') } : null;
  return { ...p, q, ...(step ? cloud() ? { ...step, kind: 'cloud' } : step : { kind: p.question ? 'question' : 'end' }) };
}

// ---- the words ----
const nameOf = id => (readJson(path.join(MOD, 'cars', id + '.json')) || { vehicleName: id }).vehicleName;
const THING = { 'cars-listed': 'The list of cars', 'tracks-listed': 'The list of tracks', 'f40-kit': 'The body kit of the F40', 'f40-wheels': 'The wheels of the F40', 'f40-liveries': 'The paints of the F40', 'gold-1': 'The new gold wheels of the F40', 'gold-2': 'The new gold wheels of the F40', maps: 'The map on the screen', 'long-beach': 'Drift Long Beach', leipzig: 'Drift Leipzig' };
const wrongLine = ({ id, value }) => `${CARS[id] ? nameOf(CARS[id]) : THING[id]}: ${QUESTIONS[id]().say[value]}${CARS[id] && value !== 'partly' ? '. Leave this car alone for now' : ''}`;
const RTR = '"Ford Mustang RTR Spec - 5D"', TAKE_OUT = 'I take the mod out. The game is then exactly as it was before.';
const LOADS = { yes: 'it loads and drives', no: 'it does not', hang: 'it hangs or crashes', partly: 'it loads, but something is wrong' }, SLOW = 'If it is still loading after three minutes, it hangs.';
const KIT = { yes: 'it is all there', no: 'the body kit is missing, or the car is invisible', partly: 'it is there, but something looks wrong', hang: 'the game hangs or crashes' };
const FRONT = { yes: 'the new parts are there', no: 'they are missing, or the car is invisible', partly: 'they are there, but crumpled or in the wrong place', hang: 'the game hangs or crashes' };
const F40PIC = 'kit/f40/livery/preview/front34-1.png', GOLDPIC = 'kit/f40/wheel-material/preview-both.png';
const SYMPTOMS = [
  ['It spins when I throw it into the corner', 'spins on entry'], ['It spins when I press the throttle', 'spins on throttle'], ['It snaps round when I lift off the throttle', 'too snappy on lift-off'],
  ['The slide ends too early', "won't hold angle"], ['It whips back the other way', 'hard to catch'], ['It turns round too fast', 'swings too fast'],
  ['It is slow to swing from left to right', 'transitions too slow'], ['The nose pushes wide', 'understeers'], ['The rear will not let go', "won't break loose"],
];
const base = `Start the game. Then load the car ${RTR} on your usual track.`;
const single = (id, more = '') => ({ part: 2, do: `Now the car "${nameOf(CARS[id])}", on any track that worked.${more}`, see: 'The track loads and the car drives.', ask: 'Does it load and drive?', say: LOADS });
const QUESTIONS = {
  'stock-menu': () => ({ part: 1, do: 'Start the game the way you always do.', see: 'The main menu, as always.', ask: 'Does the main menu open?', say: { yes: 'it opens', no: 'it does not', hang: 'the game hangs or crashes' } }),
  'shared-memory': () => ({ part: 1, do: 'In the game, open Options, then System. Set "Use Shared Memory" to "Project CARS 2". With this I can read your speed and steering while you drive.', ask: 'Is it set?', say: { yes: 'it is set', no: 'I cannot find it' } }),
  'stock-drive': () => ({ part: 1, do: `In "Quick Play", choose "Private Testing". There you are alone on the track.\nTake the car ${RTR} and a short track, for example Oschersleben, "C Course". Set the weather to clear. Then drive off.\nIf you do not have that car, any other will do. Remember the track, we use the same one again later.`, see: 'The track loads and the car drives as always.', ask: 'Does it load and drive?', say: LOADS }),
  'stock-record': () => ({ part: 1, record: 'stock-rtr', do: 'Now I measure how the car moves, to compare the drift cars with it later. When measuring has started, drive for two minutes and slide around a bit. Please also turn one slow circle with the steering all the way to the left, and one to the right.', ask: 'Does that fit what you just drove?', say: { yes: 'yes, about right', no: 'no, that is wrong' } }),

  menu: () => ({ part: 2, step: ['everything', 'Now I put the whole mod into the game: seven cars and two tracks. This takes a minute or two.'], do: 'Start the game.', see: 'The main menu, the same as before.', ask: 'Does the main menu open?', say: { yes: 'it opens', no: 'it does not', hang: 'the game hangs or crashes' } }),
  'cars-listed': () => ({ part: 2, do: 'Open the car selection and choose the class "Drift".', see: 'Nine cars. These seven are new:\n' + Object.values(CARS).map(id => '  ' + nameOf(id)).join('\n'), ask: 'Are the seven new cars there?', say: { yes: 'all seven', no: 'none of them', partly: 'some are missing', hang: 'the game hangs or crashes' } }),
  'tracks-listed': () => ({ part: 2, do: 'Open the track selection and look under D.', see: 'Two new tracks: "Drift Leipzig" and "Drift Long Beach".', ask: 'Are both there?', say: { yes: 'both', no: 'neither', partly: 'only one, or the name looks odd', hang: 'the game hangs or crashes' } }),
  mx5: () => ({ part: 2, do: `Choose the car "${nameOf(CARS.mx5)}" and the same track as before. Drive a little. It is the easiest car for drifting.`, see: `The track loads, the car stands on the road and drives. ${SLOW}`, ask: 'Does it load and drive?', say: LOADS }),
  f40: () => ({ part: 2, do: `Same track, now with the car "${nameOf(CARS.f40)}".\nChoose the paint "Drift Red #32" (the game calls paints liveries).`, see: 'The track loads. The front wheels turn much further than on a normal car.', ask: 'Does it load and drive?', say: LOADS }),
  'f40-kit': () => ({ part: 2, picture: F40PIC, do: 'Look at the F40 from an outside camera.', see: 'A red F40 with a black roof and number 32, wide wheel arches, a low front lip, side skirts and a tall rear wing.\nBehind the rear wheels the bodywork is cut away, so that the wide tyres show. That is meant to be so.\nThe cockpit view does not show the kit. That is normal.', ask: 'Is the body kit there?', say: KIT }),
  'f40-wheels': () => ({ part: 2, picture: F40PIC, do: 'Look at the wheels. Steer all the way left and right, then drive off.', see: 'Wide gold wheels that touch the road, steer and spin, and do not cut through the arches.', ask: 'Are the wheels right?', say: { yes: 'they are right', no: 'they are missing or in the wrong place', partly: 'almost, something is off' } }),
  'f40-liveries': () => ({ part: 2, do: 'Go back to the car selection. Look at the F40 in our three paints:\n  Drift Red #32, Drift White #73, Drift Black #06', see: 'Three different designs. The body kit is red on the red car, white on the white car and lime green on the black car.\nOnly the big 3D car counts, not the small pictures.', ask: 'Are all three right?', say: { yes: 'all three', no: 'none of them', partly: 'some are right, some are not' } }),
  'long-beach': () => ({ part: 2, picture: 'tracks/Drift_Long_Beach.svg', do: 'Choose the track "Drift Long Beach", with any car that worked. Drive through the cones.', see: `The streets of Long Beach with rows of cones. The cones stand on the road and fall over when you hit them. ${SLOW}`, ask: 'Does it load, and can you drift there?', say: LOADS }),
  leipzig: () => ({ part: 2, picture: 'tracks/Drift_Leipzig.svg', do: 'Choose the track "Drift Leipzig", with any car that worked.', see: `A big round area, a link road and a small hill, all with cones. ${SLOW}`, ask: 'Does it load, and can you drift there?', say: LOADS }),
  'other-cars': () => ({ part: 2, do: 'Now have fun with the other five cars, on any track:\n' + ['gt86', 'r34', 'bmw', 'escort', 'mustang66'].map(k => '  ' + nameOf(CARS[k])).join('\n'), see: 'Each one loads and drives.', ask: 'Are all five fine?', say: { yes: 'all five', no: 'at least one is not' } }),
  gt86: () => single('gt86'), r34: () => single('r34'), bmw: () => single('bmw'), escort: () => single('escort'), mustang66: () => single('mustang66'),

  // Only when something fails
  boot: () => ({ part: 2, step: ['boot-files', 'I take the cars and tracks out again. Only the two exchanged start files of the game stay in. That shows where to look.'], do: base, see: 'Menu and car work as in the normal game.', ask: 'Does all of that work?', say: LOADS }),
  'boot-small': () => ({ part: 2, step: ['boot-small', 'I exchange the two start files in a slightly different way.'], do: base, see: 'Menu and car work as in the normal game.', ask: 'Does all of that work?', say: LOADS }),
  'boot-first': () => ({ part: 2, step: ['boot-first', 'I exchange only the first of the two start files.'], do: base, see: 'Menu and car work as in the normal game.', ask: 'Does all of that work?', say: LOADS }),
  'boot-second': () => ({ part: 2, step: ['boot-second', 'I exchange only the second start file. This is the last try of this kind.'], do: base, see: 'Menu and car work as in the normal game.', ask: 'Does all of that work?', say: LOADS }),
  'menu-small': () => ({ ...QUESTIONS.menu(), step: ['everything', 'That way works. I put the whole mod on top of it.'] }),
  'menu-cars': () => ({ ...QUESTIONS.menu(), step: ['cars-only', 'I add the seven cars, but not the tracks.'] }),
  'menu-long-beach': () => ({ ...QUESTIONS.menu(), step: ['one-track', 'The cars are fine. I add one track, Drift Long Beach.'] }),
  'menu-leipzig': () => ({ ...QUESTIONS.menu(), step: ['other-track', 'I try the other track instead, Drift Leipzig.'] }),
  'plain-car': () => ({ part: 2, step: ['plain-car', 'I leave only one drift car in: an exact copy of the normal Mazda, without our changes.'], do: `Start the game. In the class "Drift", choose the car "${nameOf(CARS.mx5)}" and your usual track.`, see: 'It looks and drives like the normal Radbul Mazda.', ask: 'Does it load and drive?', say: LOADS }),
  'list-test': () => ({ part: 2, step: ['list-test', 'A small test: I take one old car off the list of the game for a moment.'], do: 'Start the game. Look for the car "Agajanian Watson Roadster".', see: 'The car is gone.', ask: 'Is it gone?', say: { yes: 'it is gone', no: 'it is still there', hang: 'the game hangs or crashes' } }),
  'stock-car': () => ({ part: 2, do: `Same track, now with a car of the normal game: ${RTR}.`, see: 'It loads and drives as always.', ask: 'Does it load and drive?', say: LOADS }),
  'mx5-small': () => ({ ...QUESTIONS.mx5(), step: ['everything', 'That way works. I put the whole mod on top of it.'] }),
  'f40-1': () => ({ part: 2, step: ['f40-1', 'I build the F40 up in small steps. Step 1: normal looks, our handling.'], do: `Start the game. Choose the car "${nameOf(CARS.f40)}" with the paint "Team France #40" and your usual track.`, see: 'It looks like a normal F40 LM. The front wheels turn much further.', ask: 'Does it load and drive?', say: LOADS }),
  'f40-1-stock': () => ({ ...QUESTIONS['f40-1'](), step: ['f40-1-stock', 'Step 1 again, now with the normal handling of the F40 LM.'], see: 'It looks and drives like the normal F40 LM.' }),
  'f40-2': () => ({ part: 2, step: ['f40-2', 'I build the F40 up in small steps. Now only the front of the body kit.'], do: `Start the game. Choose the car "${nameOf(CARS.f40)}" with the paint "Team France #40" and your usual track.\nLook at it from an outside camera.`, see: 'A new front bumper, wide front arches and side skirts. The rest looks normal.\nThe wheels sit too far inside the arches. That is right for this step.', ask: 'Are the new parts there?', say: FRONT }),
  'f40-2-packed': () => ({ ...QUESTIONS['f40-2'](), step: ['f40-2-packed', 'I pack the same parts in another way.'] }),
  'f40-3': () => ({ part: 2, step: ['f40-3', 'The front works. Now I add our wheels.'], do: 'Start the game and load the same car. Look at the wheels, steer left and right, drive off.', see: 'Wide gold wheels that touch the road, steer and spin. At the rear they stick out. That is right for this step.', ask: 'Are the wheels right?', say: { yes: 'they are right', no: 'they are missing or in the wrong place', partly: 'almost, something is off', hang: 'the game hangs or crashes' } }),
  'f40-3-packed': () => ({ ...QUESTIONS['f40-3'](), step: ['f40-3-packed', 'That works. Now I add our wheels, packed in the same way.'] }),
  'f40-4-packed': () => ({ ...QUESTIONS['f40-kit'](), step: ['f40-4-packed', 'That works. Now the complete F40, packed in the same way.'], do: `Start the game. Choose the car "${nameOf(CARS.f40)}" with the paint "Drift Red #32" and your usual track.\nLook at it from an outside camera.` }),
  'tracks-plain': () => ({ part: 2, step: ['tracks-plain', 'I put simpler versions of both tracks in, without our cones. This takes two or three minutes.'], do: 'Start the game and choose the track "Drift Long Beach". If it fails, try "Drift Leipzig".', see: 'The track loads and you can drive.', ask: 'Does at least one of them load?', say: { yes: 'at least one', no: 'neither', hang: 'the game hangs or crashes on both' } }),
  'skid-pad': () => ({ part: 2, step: ['skid-pad', 'I take our two tracks out. Instead I switch off the lap penalties on a normal track that has a big round area for drifting.'], do: 'Start the game. Choose the track "Porsche Leipzig On-road Circuit", layout "Dynamic Circuit". Slide across the round area.', see: 'Your lap is not cancelled when you cut across.', ask: 'Does it work?', say: { yes: 'the lap still counts', no: 'the lap is cancelled, or the track does not load', hang: 'the game hangs or crashes' } }),
  'long-beach-repack': () => ({ ...QUESTIONS['long-beach'](), step: ['long-beach-repack', 'I pack Drift Long Beach in another way. This takes two or three minutes.'], do: 'Start the game and choose the track "Drift Long Beach", with any car that worked.' }),

  'gold-wanted': () => ({ part: 3, picture: GOLDPIC, do: 'The main test is done. Here is an extra: your own brushed gold wheels for the F40.\nThe wheels you have now use a plain gold that the game brings along. The new ones use our own colours, and no game has ever loaded those. I put them in and you start the game once more. If they do not work, the wheels you have now come back. The picture shows both, drawn by us.', ask: 'Do you want to try them?', say: { yes: 'yes', no: 'no, thanks' } }),
  'gold-1': () => ({ part: 3, picture: GOLDPIC, step: ['gold-1', 'I put your brushed gold wheels on the F40. Nothing else changes.'], do: `Start the game. Choose the car "${nameOf(CARS.f40)}" with the paint "Drift Red #32" and your usual track.\nLook at the wheels from outside, in the sun if you can. Then drive off and look again.`, see: 'Warm brushed gold with fine lines, and a polished outer ring.\nAt speed the spokes blur, but the wheels stay gold.', ask: 'Are the wheels right?', say: { yes: 'they are right', no: 'they are white, black, patchy or missing', partly: 'they are gold, but something is odd', hang: 'the game hangs or crashes' } }),
  'gold-1-odd': () => ({ part: 3, do: 'I can put the same gold on in a second way. That may help, and you start the game once more. Or you keep the wheels like this, or have the old ones back.', ask: 'What do you want?', pick: [['Try the second way', 'second'], ['Keep them like this', 'keep'], ['Take the old ones back', 'back']] }),
  'gold-2': () => ({ ...QUESTIONS['gold-1'](), step: ['gold-2', 'I put the same gold on in a second way. Nothing else changes.'] }),
  'gold-2-odd': () => ({ part: 3, do: 'You can keep the wheels like this, or have the old ones back.', ask: 'What do you want?', pick: [['Keep them like this', 'keep'], ['Take the old ones back', 'back']] }),
  'maps-wanted': () => ({ part: 3, do: 'The main test is done. Here is an extra: a small map on the screen while you drive our tracks.\nFor this I add one file to the game and you start it once more.', ask: 'Do you want to try it?', say: { yes: 'yes', no: 'no, thanks' } }),
  maps: () => ({ part: 3, step: ['maps', 'I add the file with the maps.'], do: 'Start the game. Drive on one of our tracks, then on a normal track.', see: 'Our track has a small map with the drift course in amber. The map of the normal track looks as before.', ask: 'Do the maps work?', say: { yes: 'they do', no: 'no map on our track', partly: 'a map, but something is wrong', hang: 'the game hangs or crashes' } }),
};
function question(id, s, want) {
  if (id === 'tracks-listed' && want && /^only-/.test(want.tracks)) return { id, ...QUESTIONS[id](), see: `One new track: "${want.tracks === 'only-' + LB ? THING['long-beach'] : THING.leipzig}". I left the other one out.`, ask: 'Is it there?', say: { yes: 'it is there', no: 'it is not', partly: 'the name looks odd', hang: 'the game hangs or crashes' } };
  if (id === 'maps-wanted' && s && s.answers['gold-wanted']) { const q = QUESTIONS[id](); return { id, ...q, do: q.do.replace(/^.*? Here is an extra/, 'Here is another extra') }; }
  if (QUESTIONS[id]) return { id, ...QUESTIONS[id]() };
  const [, kind, car, n] = /^(feel|better)-(\w+)-(\d+)$/.exec(id), name = nameOf(CARS[car]), shared = !(s.answers['shared-memory'] && s.answers['shared-memory'].value === 'no'), t = s.tune[`feel-${car}-${kind === 'better' ? n : n - 1}`];
  if (kind === 'feel') return { id, part: 3, record: n === '1' && shared ? `${car}-0` : null, step: s.answers[`better-${car}-${n - 1}`] && s.answers[`better-${car}-${n - 1}`].value === 'no' ? ['tune-back', `I change the car "${name}" back to how it was before.`] : undefined, do: `${+n === 1 ? `Now we make the car "${name}" suit you.` : t && !t.changed ? `That is at its limit already, so nothing was changed. Pick something else for the car "${name}".` : `Drive the car "${name}" some more.`} Slide it around for as long as you like. Then tell me what bothers you.`, ask: 'What bothers you most?', pick: [...SYMPTOMS, ['Nothing. It is good like this', 'good']] };
  return { id, part: 3, record: shared ? `${car}-${n}` : null, step: ['tune', `I make one small change to the car "${name}".`], do: `I changed one thing. ${t ? t.why : ''}\nStart the game and drive the same corners with the car "${name}".`, ask: 'Is it better than before?', say: { yes: 'better, keep it', no: 'not better, change it back' } };
}
const PARTS = { 1: 'Part 1 of 2: the normal game', 2: 'Part 2 of 2: with the drift mod', 3: 'Extras' };
const ENDS = {
  done: { text: 'That was the last question. The drift mod is in your game. Have fun!' },
  'done-but': { text: 'That was the last question. The drift mod is in your game, but not everything in it works yet.\nThe assistant can find out more from the report.' },
  'done-no-cars': { text: 'That was the last question. The drift cars do not work yet, but the rest is in your game.\nThe assistant can find out more from the report.' },
  'game-broken': { text: 'The normal game has a problem of its own, without any mod.\nThat has to be solved first. Tell the assistant what happened.' },
  'boot-fails': { text: 'The game does not accept the exchanged start files, in any of the ways I know. Without them there are no new cars or tracks.\nYour game is back to normal. There is one more way, with files from the internet. That is a download, so you decide.\nTalk to the assistant first.' },
  'cars-break-menu': { text: 'The game does not start with our cars in it. Your game is back to normal.\nThe assistant can find out more from the report.' },
  'cars-break-stock': { text: 'With our cars added, even the normal cars do not load. Your game is back to normal.\nThe assistant can find out more from the report.' },
  'list-ignored': { text: 'The game does not look at our list of cars, so new cars cannot show up. Your game is back to normal.\nThe assistant has to find another way.' },
  'nothing-new': { text: 'The game starts, but shows neither our cars nor our tracks. Your game is back to normal.\nThe assistant can find out more from the report.' },
};
const HELLO = `DRIFT MOD TEST

I put the drift mod into your game, step by step, and ask you what you see. You play and answer with single keys.

- It takes about 20 minutes and two game starts. Driving for fun comes on top.
- You can close this window at any time. Open it again and we go on from there.
- The key R brings your normal game back, at any time.
- You go back and forth between the game and this window with Alt+Tab.
- Stay offline while the mod is in the game. No online races.`;
const CHECK = c => `First I check that everything is ready. I also copy two original files of the game to a safe place, because the mod replaces them:
  ${c.safe}
Nothing in the game changes yet.`;
const CLOUD = `Your game folder is inside OneDrive. OneDrive would now upload everything I copy, about 1.5 GB. Please pause it:

  1. Click the cloud at the bottom right of the screen, next to the clock. If you see no cloud, click the small arrow ^ first.
  2. Click the gear wheel, then "Pause syncing", then "24 hours".`;
const CLOUD_HELP = 'Then close OneDrive for today: click the cloud, the gear wheel, then "Quit OneDrive". It comes back when you start the PC again.';
const HANG_HELP = 'If the game does not react: wait two minutes. Then press Ctrl+Shift+Esc, click Project CARS 2 and choose "End task".';

// ---- answers ----
const SIMPLE = ['shared-memory', 'stock-record', 'gold-wanted', 'maps-wanted', 'other-cars']; // no note and no look at the logs needed
const LABEL = { yes: 'Y', partly: 'P', no: 'N', hang: 'H' };
function answer(c, s, id, value, note = '') {
  const p = plan(s), q = p.asked.includes(id) && question(id, s);
  if (!q) throw new Error(`"${id}" is not a question that was asked. The next one is ${p.question ? `"${p.question}"` : 'none: the session is at its end'}.`);
  value = value.toLowerCase();
  if (q.pick) { const hit = q.pick.find(([t, v]) => [t, v].some(x => x.toLowerCase() === value)) || value === 'skip' && [0, 'skip'], own = hit || /\s/.test(value) && require('./tune.js').findSymptom(value) && [0, value]; if (!own) throw new Error(`Answer with one of these: ${q.pick.map(x => `"${x[1]}"`).join(', ')}, skip`); value = own[1]; }
  else if (value !== 'skip' && !q.say[value]) throw new Error(`Answer "${id}" with one of these: ${Object.keys(q.say).join(', ')}, skip`);
  update(c, s, () => { if (s.answers[id]) takeBack(s, id); s.answers[id] = { value, note, at: c.now() }; });
  diary(c, s, `answer: ${id} = ${value}${note ? ' (' + note + ')' : ''}`);
  if (value === 'hang' || ['no', 'partly'].includes(value) && (q.part < 3 || /^gold-/.test(id)) && !SIMPLE.includes(id)) {
    const hits = logScan(c, s); if (hits.length) { update(c, s, () => s.logs.push({ question: id, at: c.now(), hits })); logScan(c, s, true); }
  }
}
const again = (c, s, id) => update(c, s, () => takeBack(s, id));
function takeBack(s, id) {
  if (!s.answers[id]) throw new Error(`There is no answer to "${id}". Answered so far: ${Object.keys(s.answers).join(', ') || 'nothing'}`);
  if (s.tune[id] && s.tune[id].changed) throw new Error('That change is already made. Answer the next question with "not better" to take it back.');
  if (s.tune[id.replace(/^better/, 'undo')]) throw new Error('That change was already taken back.');
  const [, car, nr] = /^better-(\w+)-(\d+)$/.exec(id) || [], later = car && Object.keys(s.tune).find(k => { const m = /^feel-(\w+)-(\d+)$/.exec(k); return m && m[1] === car && +m[2] > +nr && s.tune[k].changed && !s.tune[`undo-${car}-${m[2]}`]; });
  if (later) throw new Error(`Another change to this car was made after that one. Take the later one back first: answer ${later.replace('feel', 'better')} no`); // tune.js can only undo the last one
  s.old.push({ id, ...s.answers[id] }); delete s.answers[id]; delete s.tune[id];
  s.recordings = s.recordings.filter(r => r.question !== id || r.files.length); // a failed recording is offered again
}

// ---- recording ----
// telemetry.js does the work. Its lines are for experts, so they become one simple line here.
async function record(c, s, q, { onLine = () => {}, stopWhen = () => () => {}, seconds = 120, patience = 300 } = {}) {
  const child = spawn(process.execPath, [...FLAGS, path.join(MOD, 'tools/telemetry.js'), 'record', q.record, '--seconds', String(seconds)], { cwd: MOD, stdio: ['pipe', 'pipe', 'pipe'] });
  let text = '', started = false, why = '', ended = false; const finish = () => { if (!ended) { ended = true; child.stdin.write('\n'); } };
  child.stdin.on('error', () => {});
  const off = stopWhen(finish), timer = setTimeout(() => { if (!started) finish(); }, patience * 1000);
  const read = d => { text += d; for (const l of String(d).split(/\r?\n/)) {
    const m = /REC (\d+)s.*?(\d+) km\/h.*?steer\s+([+-]\d+)%/.exec(l), w = /^(?:Waiting: |Shared memory |Connected: |Recording is on hold: |Error: )(.*)/.exec(l);
    if (m) { started = true; onLine(`Recording: ${m[1]} of ${seconds} seconds   ${m[2]} km/h   steering ${m[3]}%`); } else if (w) { why = w[1]; onLine(started ? 'On hold. Drive on, please.' : /not running|missing|shares/.test(why) ? 'Waiting: ' + why : 'Waiting until you drive ...'); }
  } };
  child.stdout.on('data', read); child.stderr.on('data', read);
  await new Promise(done => child.on('close', done)); clearTimeout(timer); off();
  const files = [...text.matchAll(/^Saved (.+\.csv) \(/gm)].map(m => m[1]), runs = files.map(summary).filter(Boolean);
  diary(c, s, `recording ${q.record}: ${files.map(f => path.basename(f)).join(', ') || 'nothing'}`);
  update(c, s, () => s.recordings.push({ question: q.id, label: q.record, files: files.map(f => path.basename(f)), runs, at: c.now() }));
  return { runs, why };
}
function summary(csv) {
  const head = readJson(csv.replace(/\.csv$/, '.json')), rows = fs.readFileSync(csv, 'utf8').split('\n').filter(Boolean), at = rows[0].split(',').indexOf('speed');
  return head && { car: head.car, track: `${head.track} ${head.layout}`.replace(/_/g, ' ').trim(), seconds: Math.round(head.seconds || 0), top: Math.round(3.6 * rows.slice(1).reduce((m, r) => Math.max(m, +r.split(',')[at] || 0), 0)) };
}
const recorded = (s, q) => { const r = q.record && s.recordings.filter(x => x.question === q.id).pop(); return r && r.runs.length ? r.runs.map(x => wrap(`I measured ${x.seconds} seconds: ${x.car}, ${x.track}, top speed ${x.top} km/h.`)).join('\n') : ''; };

// ---- output ----
const RULE = '-'.repeat(78);
const wrap = text => text.replace(/"[^"\n]{1,60}"/g, q => q.replace(/ /g, '\x01')).split('\n').map(line => { // 78 columns, a list item keeps its indent, a name in quotes stays on one line
  const lead = /^ *(?:- |\d\. )?/.exec(line)[0], out = []; let row = lead;
  for (const w of line.slice(lead.length).split(' ')) { if (row !== lead && row.length + w.length > 77) { out.push(row); row = ' '.repeat(lead.length) + w; } else row += (row === lead ? '' : ' ') + w; }
  return [...out, row].join('\n');
}).join('\n').replace(/\x01/g, ' ');
function screen(c, s, p, keys) { // what the owner reads for one step or question
  const answered = p.asked.filter(id => s && s.answers[id]).length, head = `${RULE}\n${p.kind === 'question' ? `${PARTS[p.q.part]}${p.q.part < 3 ? `, question ${answered + 1} of ${Math.max(answered + 1, plan(s, true).asked.filter(id => !extra(id)).length)}` : ''}` : p.kind === 'end' ? 'The end' : p.kind === 'check' ? 'Safety check' : p.kind === 'cloud' ? 'OneDrive' : 'My turn: I prepare the game'}\n`;
  const half = look(c, s).stage === 'broken' ? wrap(HALF + (keys ? ' Enter finishes the work, R brings your normal game back.' : '')) + '\n\n' : '';
  if (p.kind === 'cloud') return head + '\n' + half + wrap(CLOUD);
  if (p.kind === 'check') return head + '\n' + half + wrap(CHECK(c));
  if (p.kind === 'step') return head + '\n' + half + (gameRunning(c) ? 'Please close the game completely.\n' : '') + wrap(p.text);
  const skipped = p.asked.filter(id => !extra(id) && s.answers[id] && s.answers[id].value === 'skip').length;
  if (p.kind === 'end') return head + '\n' + wrap((p.end === 'done' && (p.wrong.length || p.notes.some(x => !x.solved)) ? ENDS['done-but'] : p.q).text) + (p.wrong.length && /^done/.test(p.end) ? '\n\nNot right yet:\n' + p.wrong.map(w => wrap('- ' + wrongLine(w))).join('\n') : '') + (skipped && /^done/.test(p.end) ? '\n\n' + wrap(`You skipped ${skipped} question${skipped > 1 ? 's' : ''}, so I do not know whether those parts work.`) : '') + (p.notes.length ? '\n\nWhat we found out:\n' + p.notes.map(n => wrap('- ' + n.text)).join('\n') : '') + (/^done/.test(p.end) && p.gold.open ? '\n\n' + wrap(`Still to come: your own brushed gold wheels for the F40. ${p.gold.ready ? 'They are ready, but no game has loaded them yet. Tell the assistant when you want to try them.' : 'The assistant has to make their files first.'}`) : '');
  const { q } = p, seen = recorded(s, q), lines = [q.do];
  if (q.part > 1 && !/start the game/i.test(q.do) && !/-(wanted|odd)$/.test(q.id) && !gameRunning(c)) lines.unshift('(The game is closed. Start it first.)');
  if (seen) return `${head}\n${seen}\n\n${q.ask}`;
  return head + '\n' + wrap(lines.join('\n')) + (q.see ? '\n\nYou should see:\n' + wrap(q.see.replace(/^/gm, '  ')) : '') + (keys && q.record ? '' : '\n\n' + q.ask);
}
const HALF = 'The files in the game are only half done. Do not start the game now.';
const VERSION = { none: 'the normal game', A1: 'only the exchanged start files', cars: 'the drift cars', all: 'the drift cars and tracks', broken: 'a half-finished install' };
function status(c, s) {
  const now = look(c, s), p = pending(c, s), safe = [BOOT, PHYS].every(a => fs.existsSync(safeOf(c, a)));
  const variant = s && s.world && now.man && s.world.date === now.man.date ? ['cars', 'tracks'].filter(k => s.world[k] !== 'normal' && now.stage !== 'A1').map(k => `${k}: ${s.world[k]}`).join(', ') : '';
  return [`Session:      ${s ? `${path.basename(s.dir)}, ${Object.keys(s.answers).length} answers` : 'none yet'}`, `Game folder:  ${c.game} (the game is ${gameRunning(c) ? 'running' : 'closed'})`,
    `In the game:  ${VERSION[now.stage]}${variant ? ` (${variant})` : ''}${now.patch ? ', on-screen maps' : ''}${s && s.list ? ', car list test' : ''}${!now.man && (now.boot !== 'stock' || now.phys !== 'stock') ? ', but its archives are NOT the original ones. Run: node tools/session.js stock' : ''}`,
    `Safety copy:  ${safe ? c.safe : 'none yet'}`, `Next:         ${p.kind === 'question' ? `question ${p.question}` : p.kind === 'end' ? `the end (${p.end})` : p.kind === 'cloud' ? `pause OneDrive, then: do ${p.name}` : `do ${p.name}`}`].join('\n');
}
function hint(p) {
  const run = 'node tools/session.js ';
  if (p.kind === 'cloud') return `${run}answer onedrive yes        when it is paused`;
  if (p.kind === 'check' || p.kind === 'step') return `${run}do ${p.name}`;
  if (p.kind === 'end') return `${run}report`;
  return (p.q.record ? `${run}do record        while the owner drives, two minutes\n` : '') + (p.q.pick ? `${run}answer ${p.question} "<words>"\n` + p.q.pick.map(x => `    "${x[1]}"  ${x[0]}`).join('\n') : `${run}answer ${p.question} ${[...Object.keys(p.q.say), 'skip'].join('|')} ["note"]\n` + Object.entries(p.q.say).map(([k, t]) => `    ${k}: ${t}`).join('\n'));
}
function report(c, s) {
  const p = plan(s), out = [`DRIFT MOD TEST REPORT`, '', status(c, s), `Started:      ${stamp(s.started)}`, '', 'Answers'];
  const row = (id, a) => `  ${stamp(a.at).slice(5)}  ${id.padEnd(18)} ${a.value}${a.note ? '  "' + a.note + '"' : ''}`;
  for (const [id, a] of Object.entries(s.answers)) out.push(row(id, a) + (p.asked.includes(id) ? '' : '  (no longer on the path)'));
  if (!Object.keys(s.answers).length) out.push('  none yet');
  if (s.old.length) out.push('', 'Answers taken back', ...s.old.map(a => row(a.id, a)));
  if (p.wrong.length) out.push('', 'Not right yet', ...p.wrong.map(w => '  ' + wrongLine(w)));
  if (p.notes.length) out.push('', 'What it means', ...p.notes.map(n => `  ${n.text}${n.detail ? ' ' + n.detail : ''}`));
  if (s.recordings.length) out.push('', 'Recordings (node --no-warnings --experimental-ffi tools/telemetry.js report <label>, or compare <a> <b>)', ...s.recordings.map(r => `  ${r.label.padEnd(12)} ${r.runs.map((x, i) => `${r.files[i]}: ${x.car}, ${x.track}, ${x.seconds} s, top ${x.top} km/h`).join('; ') || 'nothing recorded'}`));
  if (Object.keys(s.tune).length) out.push('', 'Changes to the cars', ...Object.entries(s.tune).map(([k, t]) => `  ${k.padEnd(14)} ${t.changed ? t.what : 'nothing changed. ' + t.what}`));
  out.push('', 'New crash files and logs of the game', ...(s.logs.length ? s.logs.flatMap(l => [`  after "${l.question}", ${stamp(l.at)}`, ...l.hits.map(h => '    ' + h)]) : ['  none seen']));
  if (s.failed.length) out.push('', 'File work that did not succeed at once', ...s.failed.map(f => `  ${stamp(f.at)}  ${f.step}: ${f.message.replace(/\n/g, '\n      ')}`));
  const odd = ['cars', 'tracks'].filter(k => built(k) !== 'normal');
  if (odd.length) out.push('', `Note: the build folder holds a test version (${odd.map(k => `${k}: ${built(k) || 'half-finished'}`).join(', ')}).`, `  The normal one: ${odd.map(k => `node --no-warnings --experimental-ffi tools/${k === 'cars' ? 'build-cars' : 'track-build'}.js`).join('  and  ')}`);
  out.push('', `Everything the tools said is in ${path.join(s.dir, 'log.txt')}`);
  return out.join('\n');
}

// ---- the guided session ----
// Single key presses in a window, characters from a pipe in the tests. Closed input counts as Q.
function terminal(input = process.stdin, tty = input.isTTY) {
  let keys = '', wake = null, closed = false, listener = null;
  if (tty) input.setRawMode(true);
  input.setEncoding('utf8');
  input.on('data', d => { d = d.replace(/\x1b(\[[0-9;]*[A-Za-z~]|O.)?/g, ''); if (listener && /[\r\n]/.test(d)) return listener(); keys += d; if (wake) wake(); });
  input.on('end', () => { closed = true; if (wake) wake(); });
  const next = async () => { while (!keys && !closed) await new Promise(r => { wake = r; }); wake = null; const k = keys ? [...keys][0] : '\x03'; keys = keys.slice(k.length); return k; };
  return {
    key: async allowed => { if (tty) { await new Promise(r => setTimeout(r, 100)); keys = ''; } for (;;) { let k = (await next()).toUpperCase(); if (k === '\x03') k = 'Q'; if (k === '\r' || k === '\n') k = 'ENTER'; if (allowed.includes(k)) { console.log(k === 'ENTER' ? '' : '> ' + k); return k; } } }, // keys pressed while the tool was working do not count
    line: async () => { let t = ''; for (;;) { const k = await next(); if (k === '\r' || k === '\n' || k === '\x03') { console.log(''); return t.trim(); } if (k === '\b' || k === '\x7f') { if (t && tty) process.stdout.write('\b \b'); t = t.slice(0, -1); } else if (k >= ' ') { t += k; if (tty) process.stdout.write(k); } } },
    onEnter: fn => { listener = fn; return () => { listener = null; }; },
    status: t => tty ? process.stdout.write('\r' + t.slice(0, 78).padEnd(78)) : console.log(t),
    close: () => { if (tty) input.setRawMode(false); input.pause(); },
  };
}
const SEEN = 'seen by the tool itself';
async function guided(c, ui) {
  const say = t => console.log(t), row = (k, t) => say(`  ${k}  ${t}`);
  let s = find(c);
  if (!s) { say(wrap(HELLO) + '\n'); say('Enter  begin        Q  close'); if (await ui.key(['ENTER', 'Q']) === 'Q') return; s = create(c); }
  else say(`DRIFT MOD TEST. Welcome back, we go on where we stopped. Answers so far: ${Object.keys(s.answers).length}`);
  const modIn = () => { const n = look(c, s); return n.stage !== 'none' || n.patch || n.boot !== 'stock' || n.phys !== 'stock'; };
  const goodbye = () => { say('\nYour answers are saved. Open test.cmd again to go on.' + (look(c, s).stage === 'broken' ? '\n' + wrap(HALF + ' Open test.cmd first: Enter finishes the work, R brings your normal game back.') : modIn() ? '\nThe drift mod is still in the game. To take it out, open test.cmd and press R.' : '')); };
  const normal = async () => {
    say('\n' + wrap(TAKE_OUT)); say('\nEnter  take it out        B  back');
    if (await ui.key(['ENTER', 'B', 'Q']) !== 'ENTER') return;
    await files('normal-game', () => { const sure = backToStock(c, s); say(`Done. Your normal game is back. ${PROOF[sure]}`); say('Press Enter to go on testing, or Q to close.'); });
  };
  const files = async (name, fn) => { // returns true when it worked
    while (gameRunning(c)) { say('The game is still running. Close it completely, then press Enter.'); if (await ui.key(['ENTER', 'Q']) === 'Q') return false; }
    say('\nI am working. Please do not start the game yet ...'); s = find(c) || s;
    try { fn(); return true; } catch (e) {
      s = find(c) || s; failed(c, s, name, e); diary(c, s, `FAILED ${name}: ${e.stack}`);
      const held = /^(EPERM|EBUSY|EACCES)\b/.test(e.message) && !/Another program/.test(e.message) ? '\nAnother program may have this file open. Close it, then try again.' : '';
      say('\nThat did not work:\n  ' + (e.message + held).replace(/\n/g, '\n  ') + (e.settled ? '' : '\n\nYou can simply try again. If it fails twice, show this to the assistant.')); return false;
    }
  };
  let pause = false; // after going back to the normal game, wait before offering to install again
  for (;;) try {
    if (pause) { pause = false; if (await ui.key(['ENTER', 'Q']) === 'Q') return goodbye(); }
    s = find(c) || create(c); const p = pending(c, s), back = [...p.asked].reverse().find(id => s.answers[id] && s.answers[id].note !== SEEN);
    const more = [...(back ? ['B'] : []), 'Q', ...(modIn() ? ['R'] : [])], foot = `${back ? 'B  back        ' : ''}Q  close        ${more.includes('R') ? 'R  back to the normal game' : ''}`.trimEnd();
    const common = async k => { if (k === 'Q') { goodbye(); return 'close'; } if (k === 'B') { const answers = { ...s.answers }; delete answers[back];
      if (p.kind === 'question' && !fits(c, s, plan({ ...s, answers }).want)) { say('\n' + wrap('To ask that again, I have to change the files in the game first. That takes a minute or two.') + '\n\nEnter  do that        S  stay here'); if (await ui.key(['ENTER', 'S', 'Q']) !== 'ENTER') return; }
      const a = s.answers[back], was = question(back, s), words = a.value === 'skip' ? 'skipped' : was.pick ? (was.pick.find(x => x[1] === a.value) || [a.value])[0] : was.say[a.value];
      try { again(c, s, back); say('\n' + wrap(`Taken back: "${was.ask}" Your answer was: ${words}`)); } catch (e) { say('\n' + wrap(e.message)); } } if (k === 'R') { const was = modIn(); await normal(); if (was && !modIn()) pause = true; } };
    if (p.kind === 'question' && p.question === 'shared-memory' && gameRunning(c) && c.shares()) { say('\n"Use Shared Memory" is set already. Good.'); answer(c, s, p.question, 'yes', SEEN); continue; }
    say('\n' + screen(c, s, p, true) + '\n');

    if (p.kind === 'cloud') {
      row('Y', 'it is paused'); row('N', 'I cannot do that'); row('S', 'go on without pausing'); say('\n' + foot);
      const k = await ui.key(['Y', 'N', 'S', ...more]);
      if (k === 'N') say('\n' + wrap(CLOUD_HELP)); else if ('YS'.includes(k)) { update(c, s, () => { s.cloud = c.now(); }); diary(c, s, k === 'Y' ? 'OneDrive is paused' : 'OneDrive is NOT paused'); } else if (await common(k)) return;
    } else if (p.kind === 'check' || p.kind === 'step') {
      say(`Enter  ${p.kind === 'check' ? 'start' : 'go'}        ${foot}`);
      const k = await ui.key(['ENTER', ...more]);
      if (k !== 'ENTER') { if (await common(k)) return; continue; }
      if (p.kind === 'check') await files('check', () => { if (check(c, s).length) say('\nPlease solve the problem above, then press Enter to check again.'); else say('\nEverything is ready.'); });
      else await files(p.name, () => { reach(c, s, p.want); say('Done and checked.'); });
    } else if (p.kind === 'end') {
      fs.writeFileSync(path.join(s.dir, 'report.txt'), report(c, s) + '\n'); say(`The report for the assistant is in this file:\n${path.join(s.dir, 'report.txt')}\n\n${foot}`);
      if (await common(await ui.key(more))) return;
    } else {
      const { q } = p, tried = q.record && s.recordings.some(r => r.question === q.id);
      if (q.record && !recorded(s, q)) {
        if (tried) say('The last recording was empty. In the game, check Options, System, Shared Memory: "Project CARS 2". Then start the game again.\n');
        say(`Enter  start measuring        S  without measuring\n${foot}`);
        const k = await ui.key(['ENTER', 'S', ...more]);
        if (k === 'ENTER') { say('\n' + wrap('Go back to the game and drive. Measuring starts when the car moves and stops after two minutes of driving. Then come back here. Enter stops it early.')); await record(c, s, q, { onLine: ui.status, stopWhen: ui.onEnter }); say(''); continue; }
        if (k !== 'S') { if (await common(k)) return; continue; }
        if (q.id === 'stock-record') { answer(c, s, q.id, 'skip'); continue; }
        say('\n' + q.ask + '\n');
      }
      const choice = {};
      if (q.pick) q.pick.forEach(([t, v], i) => { const k = v === 'good' ? '0' : String(i + 1); choice[k] = v; row(k, t); });
      else for (const v of Object.keys(LABEL).filter(v => q.say[v])) { choice[LABEL[v]] = v; row(LABEL[v], q.say[v]); }
      row('S', 'skip this question'); const pic = q.picture && fs.existsSync(path.join(MOD, q.picture)); if (pic) row('V', q.picture.endsWith('.svg') ? 'show me a plan of the course' : 'show me how it should look');
      say('\n' + foot);
      const k = await ui.key([...Object.keys(choice), 'S', ...(pic ? ['V'] : []), ...more]);
      if (k === 'V') { c.show(path.join(MOD, q.picture)); continue; }
      if (k !== 'S' && !choice[k]) { if (await common(k)) return; continue; }
      let note = '';
      if (['N', 'P', 'H'].includes(k) && !SIMPLE.includes(q.id) && !/^better/.test(q.id)) { if (k === 'H') say(wrap(HANG_HELP)); say('What do you see? A few words are enough. Then press Enter.'); note = await ui.line(); }
      const fresh = find(c); // the assistant may have answered in the meantime
      if (!fresh || plan(fresh).question !== q.id || pending(c, fresh).kind !== 'question') { say('\nSomething changed in the meantime. Let me look again.'); continue; }
      if (q.id === 'shared-memory' && k === 'Y' && gameRunning(c) && !c.shares()) say('\n' + wrap('I cannot see any data from the game yet. If the measuring does not work in a moment, close the game and start it again.'));
      answer(c, fresh, q.id, k === 'S' ? 'skip' : choice[k], note);
    }
  } catch (e) { if (!e.busy) throw e; say('\n' + wrap(e.message) + '\n\nEnter  go on        Q  close'); if (await ui.key(['ENTER', 'Q']) === 'Q') return; }
}

// ---- command line ----
async function main(argv, o = {}) {
  const opt = { ...o }, words = [];
  for (let i = 0; i < argv.length; i++) if (argv[i] === '--dry-run') opt.dry = true; else if (['--game', '--docs', '--safe'].includes(argv[i])) { opt[argv[i].slice(2)] = argv[++i]; if (!argv[i]) throw new Error(`${argv[i - 1]} needs a folder`); } else words.push(argv[i]);
  const c = context(opt), [cmd, a, b, ...rest] = words, say = c.log;
  if (!fs.existsSync(c.at('pCARS2.exe'))) throw new Error(`"${c.game}" is not a Project CARS 2 folder.`);
  if (!cmd) { const ui = o.ui || terminal(); try { return await guided(c, ui); } finally { ui.close(); } }
  let s = find(c);
  const next = () => { const p = pending(c, s); say(`${screen(c, s, p)}\n\n${hint(p)}`); };
  if (cmd === 'status') return say(status(c, s));
  if (cmd === 'next') return next();
  if (cmd === 'report') { if (!s) throw new Error('There is no session yet.'); return say(report(c, s)); }
  if (cmd === 'new') { if (s && s.list) throw new Error('The car list test is still in the game. Run "stock" first.'); s = create(c); say(`New session: ${path.basename(s.dir)}`); return next(); }
  if (cmd === 'stock' && opt.dry) { const t = work(c, s || { patches: [], list: null }, STOCK); return say(t.length ? 'Would do: ' + t.map(x => x[0]).join(', ') : 'It is the normal game already.'); }
  if (!s && opt.dry) s = { patches: [], answers: {}, recordings: [], tune: {}, list: null };
  if (!['do', 'answer', 'again', 'stock'].includes(cmd)) throw new Error('Usage: session.js [status | next | report | do <step> [--dry-run] | answer <question> <answer> [note] | again <question> | stock | new] [--game <path>] [--docs <path>] [--safe <path>]');
  s = s || create(c);
  if (cmd === 'stock') { const sure = backToStock(c, s); return say(`The normal game is back. ${PROOF[sure]}`); }
  if (cmd === 'again') { again(c, s, a); return next(); }
  if (cmd === 'answer') {
    if (a === 'onedrive') { update(c, s, () => { s.cloud = c.now(); }); return next(); }
    if (!b) throw new Error('Say: answer <question> <answer> [note]');
    const p = pending(c, s); if (a === p.question && p.kind !== 'question') throw new Error(`The files for that question are not in the game yet. First: ${p.kind === 'cloud' ? 'answer onedrive yes, then ' : ''}do ${p.name}`);
    answer(c, s, a, b, rest.join(' ')); return next();
  }
  const p = pending(c, s), name = a === 'next' ? p.name : a;
  if (name === 'record') {
    if (p.kind !== 'question' || !p.q.record) throw new Error('There is nothing to record at this point.');
    const r = await record(c, s, p.q, { onLine: say, ...o.record }); s = find(c); if (!r.runs.length) throw new Error(`Nothing was recorded. ${r.why}`); return next();
  }
  if (!name) throw new Error(`There is no file work to do. Next is ${p.question ? `the question "${p.question}"` : 'the report'}.`);
  if (name === 'check') { if (check(c, s, opt.dry).length) { process.exitCode = 1; return; } return opt.dry ? say('Dry run: nothing was changed.') : next(); }
  if (name !== 'mod' && name !== (p.q.step || ['mod'])[0]) throw new Error(`"${name}" is not the step for this point. ${p.kind === 'question' ? `Next is the question "${p.question}". To install the same version again: do mod` : `Next: do ${p.name}`}`);
  if (opt.dry) { const t = work(c, s, p.want, true); say(`${p.text || 'The version for this question is in the game. This would copy it again.'}\nWould do:${t.map(x => '\n  ' + x[0]).join('') || ' nothing'}`); if (p.want.stage !== 'none' && !t.some(x => x[0].startsWith('prepare'))) say(install(c, s, 'install', { stage: p.want.stage, dryRun: true }).split('\n').filter(l => !/^  (write|same)/.test(l)).join('\n')); return say('Dry run: nothing was changed.'); }
  if (!s.checked) throw new Error('Do the safety check first: do check');
  if (p.kind === 'cloud') throw new Error('OneDrive is running. Pause it first, then: answer onedrive yes');
  try { reach(c, s, p.want, name === 'mod' || p.kind === 'question'); } catch (e) { failed(c, s, name, e); throw e; }
  say('Done and checked.'); return next();
}
module.exports = { main, context, find, plan, pending, screen, look, work, question, terminal, QUESTIONS, ENDS, SYMPTOMS, STOCK, BOOT, PHYS, PATCH };

if (require.main === module) {
  if (!process.execArgv.includes('--experimental-ffi')) { const r = spawnSync(process.execPath, [...FLAGS, __filename, ...process.argv.slice(2)], { stdio: 'inherit' }); process.exit(r.status === null ? 1 : r.status); } // the archive reader needs it
  main(process.argv.slice(2)).catch(e => { console.error('ERROR: ' + e.message); process.exitCode = 1; });
}
