// Tests session.js on throw-away game trees with tiny archives. The real game folder is only read.
//   node tools/test-session.js [scratch folder]                 all groups side by side, about two minutes
//   node tools/test-session.js [scratch folder] <group>         one group: paths, kills1, kills2, kills3, window, trouble, strange, real
//   node tools/test-session.js [scratch folder] builders        by hand only: the real build tools on a copy (needs 3 GB and some minutes)
// The build tools, tune.js and telemetry.js are replaced by small stand-ins, except in "real" and "builders".
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), assert = require('assert'), { PassThrough } = require('stream');
const { spawn, spawnSync } = require('child_process');
const FLAGS = ['--no-warnings', '--experimental-ffi'], GROUPS = ['paths', 'kills1', 'kills2', 'kills3', 'window', 'trouble', 'strange', 'real'];
const BASE = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'driftmod-session')), group = process.argv[3];
const REAL = path.resolve(__dirname, '..', '..'), HERE = path.resolve(__dirname, '..');
if ((BASE + path.sep).toLowerCase().startsWith((REAL + path.sep).toLowerCase())) throw new Error('the scratch folder must be outside the game folder');
if (!group) {
  const t = Date.now(), codes = GROUPS.map(g => new Promise(done => { let text = ''; const p = spawn(process.execPath, [...FLAGS, __filename, BASE, g]); for (const o of [p.stdout, p.stderr]) o.on('data', d => { text += d; }); p.on('close', code => { console.log(`== ${g}\n${text.trimEnd()}`); done(code); }); }));
  return void Promise.all(codes).then(all => { const bad = all.filter(Boolean).length; console.log(`\n${bad ? bad + ' group(s) FAILED' : 'All groups passed'}, ${Math.round((Date.now() - t) / 1000)} s`); process.exitCode = bad ? 1 : 0; });
}
const ROOT = path.join(BASE, 'session-test ' + group), GAME = path.join(ROOT, 'Project CARS 2 (test copy)'), MOD = path.join(GAME, '_DriftMod'), DOCS = path.join(ROOT, 'My Documents'), SAFE = path.join(ROOT, 'original files');
const BOOT = 'Pakfiles/BOOTFLOW.bff', PHYS = 'Pakfiles/PHYSICSPERSISTENT.bff', SPLASH = 'Pakfiles/BOOTSPLASH.bff', PATCH = 'Pakfiles/0000/patch.bff';
const original = rel => { // while the mod is in the real game, two of its own archives are in the backup folder
  const man = path.join(HERE, 'backup/manifest.json'), a = fs.existsSync(man) && JSON.parse(fs.readFileSync(man, 'utf8')).archives[rel]; return a ? path.join(HERE, 'backup/archives', a.stock.slice(0, 12), path.basename(rel)) : path.join(REAL, rel);
};
const at = rel => path.join(GAME, rel), write = (file, data) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, data); };
const copy = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); };
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'), read = rel => fs.readFileSync(at(rel), 'latin1');
// Deletes only below the test's own folder.
const wipe = dir => { assert.ok(path.resolve(dir).startsWith(ROOT), 'not ours to delete: ' + dir); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }); };

function snapshot(root, skip = /^_DriftMod(\/|$)/) { // every folder, and every file with size, time and hash
  const out = {};
  for (const e of fs.readdirSync(root, { recursive: true, withFileTypes: true })) { const full = path.join(e.parentPath, e.name), rel = path.relative(root, full).replace(/\\/g, '/'); if (!skip.test(rel)) out[rel] = e.isDirectory() ? 'folder' : `${fs.statSync(full).size} ${Math.floor(fs.statSync(full).mtimeMs)} ${hash(full)}`; }
  return out;
}
function same(a, b, what) { const d = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => a[k] !== b[k]); assert.equal(d.length, 0, `${what}: ${d.length} differences, first: ${d.slice(0, 5).map(k => `${k}: ${a[k]} -> ${b[k]}`).join(' | ')}`); }

// ---- stand-ins for the tools that build, tune and record. One text, saved under each tool's name ----
function standIn() {
  const fs = require('fs'), path = require('path'), me = path.basename(__filename), args = process.argv.slice(2), MOD = path.resolve(__dirname, me === 'make.js' ? '../../..' : '..');
  const write = (p, d) => { const f = path.join(MOD, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, d); }, rm = p => fs.rmSync(path.join(MOD, p), { recursive: true, force: true }), has = p => fs.existsSync(path.join(MOD, p));
  const halfWay = () => { if (has('kill.txt') && fs.readFileSync(path.join(MOD, 'kill.txt'), 'utf8') === me) { rm('kill.txt'); process.kill(process.ppid, 'SIGKILL'); process.exit(1); } };
  fs.appendFileSync(path.join(MOD, 'calls.txt'), `${me} ${args.join(' ')}\n`);
  const spec = (dir, id) => JSON.parse(fs.readFileSync(path.join(dir, id + '.json'), 'utf8')), ids = dir => fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
  const track = n => `Tracks\\${n}\\@${n}.trd`;
  function cars(dir, tag) {
    rm('build/cars'); rm('build/lists/vehiclelist.add.txt'); rm('build/lists/driveline.add.txt');
    ids(dir).forEach((id, i) => {
      write(`build/cars/vehicles/${id}/${id}.crd`, `${id} ${id === 'Drift_F40' ? tag : spec(dir, id).chassis ? 'ours' : 'plain'}`); write(`build/cars/vehicles/${id}/${id}.phys`, 'tweak ' + (spec(dir, id).tweak || 0));
      for (const a of ['', '_cockpit']) write(`build/cars/Pakfiles/Vehicles/${id}${a}.bff`, id + a); if (i === 0) halfWay();
    });
    write('build/lists/driveline.add.txt', ids(dir).map(id => `RECORD DRIFTMOD_${id} l_driveline\r\n\tname "${id.toUpperCase()}"\r\n\tcontents X\r\n`).join('\r\n')); write('build/lists/vehiclelist.add.txt', ids(dir).map(id => `vehicles\\${id}\\${id}.crd\r\n`).join(''));
  }
  if (me === 'build-cars.js' && args[0] === '--gold' && has(`no-gold-${args[1]}.txt`)) { console.error('Build failed: own gold: a texture is damaged'); process.exit(1); }
  if (me === 'build-cars.js') cars(args[0] === '--specs' ? args[1] : path.join(MOD, 'cars'), args[0] === '--gold' ? args.join(' ') : 'normal');
  if (me === 'make.js') cars(path.join(MOD, 'cars'), args.join(' '));
  if (me === 'track-build.js') {
    const all = ids(path.join(MOD, 'tracks')); let names = all;
    if (args[0] === '--list') { names = args.slice(1); for (const n of names) if (!has(`build/tracks/Tracks/${n}/${n}.trd`)) throw new Error(n + ' is not built'); } else {
      rm('build/tracks'); rm('build/lists/tracklist.add.txt');
      if (args[0] === '--limits-off') { names = []; write('build/tracks/tracks/dynamik_strecke/dynamik_strecke.trd', 'no limits'); } else all.forEach((n, i) => { write(`build/tracks/Tracks/${n}/${n}.trd`, `${n} ${args[0] || 'normal'}`); for (const a of ['', 'SPR_', 'SUM_', 'AUT_', 'WIN_', 'SNO_']) write(`build/tracks/Pakfiles/TRACKS/${a}${n}.bff`, a + n); write(`build/tracks/Pakfiles/TRACKS/${n}_Physics.bff`, n); if (i === 0) halfWay(); });
    }
    if (names.length) write('build/lists/tracklist.add.txt', names.map(n => track(n) + '\r\n').join('')); else rm('build/lists/tracklist.add.txt');
  }
  if (me === 'tune.js') {
    const [id, what] = args, dir = path.join(MOD, 'cars'), s = spec(dir, id), now = s.tweak || 0;
    if (what === 'build') { if (!has(`build/cars/vehicles/${id}/${id}.phys`)) throw new Error('full build first'); write(`build/cars/vehicles/${id}/${id}.phys`, 'tweak ' + now); return; }
    if (what === 'understeers') return console.log('Nothing changed: front-bar is at its limit');
    fs.mkdirSync(path.join(dir, 'history'), { recursive: true }); write(`cars/${id}.json`, JSON.stringify({ ...s, tweak: what === 'undo' ? now - 1 : now + 1 }));
    fs.appendFileSync(path.join(dir, 'history', id + '.jsonl'), JSON.stringify(what === 'undo' ? { undo: 'more bar' } : { what: `for "${what}": more bar`, why: 'A stiffer bar helps.' }) + '\n'); halfWay();
  }
  if (me === 'telemetry.js' && args[0] === 'log-scan' && !args.includes('--mark')) { console.log('Compared with the mark\n  looked in X\n'); if (has('crash.txt')) { rm('crash.txt'); console.log('NEW     today  9 bytes  C:\\x\\pCARS2.dmp\n          exception 0xC0000005\n          in pCARS2AVX.exe at offset 0x123'); } }
  if (me === 'telemetry.js' && args[0] === 'record') {
    if (has('norecord.txt')) return console.log('Waiting: the game is not running. Start it yourself, this window picks it up\nNothing recorded: stopped by you before the car was on track.');
    let n = 1; while (has(`runs/${n}-${args[1]}.csv`)) n++; const b = `runs/${n}-${args[1]}`;
    write(b + '.csv', 't,seq,speed\n0,1,10\n1,2,40\n2,3,20\n'); write(b + '.json', JSON.stringify({ label: args[1], car: 'Ford Mustang RTR Spec - 5D', track: 'Oschersleben', layout: 'C_Course', seconds: 119.7 }));
    console.log(`Recording "${args[1]}" as soon as you drive.\nREC 5s  ok, torn 0  angle  +12.0   84 km/h  yaw +0/s  steer  +40%  thr 9%\nSaved ${path.join(MOD, b)}.csv (3 samples, 2 s)`);
  }
}

// ---- the fake game ----
const stockList = ['Acura_NSX_2017', 'Agajanian_Watson_1963', 'Ford_Mustang_RTR_FD'].map(n => `vehicles\\${n}\\${n}.crd\r\n`).join('');
function tree(realArchives) {
  wipe(ROOT);
  const { pack } = require('./bff-pack.js'), file = (name, text) => ({ name, data: Buffer.from(text), time: new Date(1.6e12) });
  if (realArchives) for (const f of [BOOT, PHYS, SPLASH, 'oo2core_4_win64.dll', 'GUI/aries_frontend.bspr', 'GUI/aries_frontend2.bspr']) copy(original(f), at(f));
  else {
    write(at(BOOT), pack([file('vehicles\\vehiclelist.lst', stockList), file('tracks\\_data\\tracklist.lst', 'Tracks\\Long_Beach\\@Long_Beach.trd\r\n'), file('vehicles\\_data\\effects\\backfire\\a.bmt', 'flame'), file('text\\game.tdb', 'texts'), file('tracks\\dynamik_strecke\\dynamik_strecke.trd', 'with limits')]));
    write(at(PHYS), pack([file('vehicles\\physics\\driveline\\driveline.rg', 'RECORD A l_driveline\r\n\tname "Mazda_MX5_Radbul"\r\n\tcontents X\r\n\r\nEND\r\n'), file('vehicles\\physics\\ffb\\ffb_specialize.rg', 'RECORD B scanned_track\r\n\tname "Long_Beach"\r\n\r\nEND\r\n'), file('vehicles\\physics\\vehicles\\a.vdfm', 'physics')]));
    write(at(SPLASH), pack([file('gui\\splash.dds', 'picture')]));
  }
  write(at('pCARS2.exe'), 'not a program, only a marker for the test'); write(at('Vehicles/stock.dds'), 'stock');
  for (const f of ['tools/session.js', 'tools/install.js', 'tools/bff.js', 'tools/pc2-format.json', 'test.cmd', 'kit/f40/livery/preview/front34-1.png']) copy(path.join(HERE, f), path.join(MOD, f));
  for (const d of ['cars', 'tracks']) for (const f of fs.readdirSync(path.join(HERE, d)).filter(f => /\.(json|svg)$/.test(f))) copy(path.join(HERE, d, f), path.join(MOD, d, f));
  for (const f of [...['diff', 'spec', 'nmp8888', 'blur_diff', 'blur_spec'].map(k => `textures/drift_f40_wheel_${k}.dds`), 'ferrari_f40_lm/drift_f40_wheel.bmt', 'ferrari_f40_lm/drift_f40_wheel_alpha.bmt', '../preview-both.png']) write(path.join(MOD, 'kit/f40/wheel-material/vehicles', f), 'gold'); // only looked for here, the real builder reads them
  const spec = path.join(MOD, 'cars/Drift_F40.json'), f40 = JSON.parse(fs.readFileSync(spec, 'utf8')); if (f40.kit.gold) { delete f40.kit.gold; write(spec, JSON.stringify(f40, null, 2)); } // whatever the real one says today
  copy(path.join(HERE, 'extracted/PHYSICSPERSISTENT/vehicles/physics/driveline/driveline.rg'), path.join(MOD, 'extracted/PHYSICSPERSISTENT/vehicles/physics/driveline/driveline.rg'));
  for (const f of ['tools/build-cars.js', 'tools/track-build.js', 'tools/tune.js', 'tools/telemetry.js', 'build/tests/f40-steps/make.js']) write(path.join(MOD, f), `(${standIn})();`);
  write(path.join(MOD, 'build/patch', PATCH), 'our maps'); write(path.join(MOD, 'build/tests/patch-test/1-menu', PATCH), 'our pink menu');
  write(path.join(DOCS, 'Project CARS 2/savegame/default.sav'), 'saved game');
  for (const t of ['build-cars.js', 'track-build.js']) assert.equal(spawnSync(process.execPath, [path.join(MOD, 'tools', t)]).status, 0);
  write(path.join(MOD, 'build/lists/ffb_specialize.add.txt'), 'RECORD Drift_Long_Beach scanned_track\r\n\tname "Drift_Long_Beach"\r\n');
}
let START, S;
function reset(realArchives) { tree(realArchives); START = snapshot(GAME); S = require(path.join(MOD, 'tools/session.js')); }
// Runs a command line in this process. Closed game and enough disk space unless a test says otherwise.
let out = '';
const calm = { docs: DOCS, safe: SAFE, processes: () => '"explorer.exe","1"', free: () => 1e12, flush() {}, shares: () => false };
async function run(line, o = {}) { out = ''; process.exitCode = 0; await S.main(Array.isArray(line) ? line : line.split(' '), { ...calm, log: t => { out += t + '\n'; }, ...o }); return out; }
const ctx = (o = {}) => S.context({ ...calm, log() {}, ...o }), state = () => S.find(ctx()), pending = o => S.pending(ctx(o), state());
const calls = () => { const f = path.join(MOD, 'calls.txt'), t = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; fs.rmSync(f, { force: true }); return t; };

// ---- what must be on the disk for a question, worked out here from the files alone ----
// The made-up game has the three tracks of track-build.js. Drift Yard comes from map-build.js and is not in it, so the check says 3 tracks here and 4 in the real folder.
const OURS = ['Drift_BMW_1M', 'Drift_Escort', 'Drift_F40', 'Drift_GT86', 'Drift_MX5_Easy', 'Drift_Mustang66', 'Drift_R34', 'Drift_RX7', 'Drift_DeLorean', 'Drift_Supra', 'Drift_Eclipse', 'Drift_Orange', 'Drift_Green', 'Drift_Boss427', 'Drift_Ram3500', 'Drift_Ram2026'], TRACKS = ['Drift_Long_Beach', 'Drift_Lot', 'Drift_Silverstone'];
const ALL = OURS.length; // cars of the whole mod
function verify(want, what) {
  const there = rel => fs.existsSync(at(rel)), lines = rel => read(rel).split('\r\n').filter(Boolean), ok = (v, t) => assert.ok(v, `${what}: ${t} (wanted ${JSON.stringify(want)})`);
  if (want.stage === 'none') return same(START, snapshot(GAME), what + ', stock game');
  const splash = hash(at(SPLASH)), stock = f => START[f].split(' ')[2];
  ok(hash(at(BOOT)) === (want.boot === 'stock' ? stock(BOOT) : splash), 'BOOTFLOW'); ok(want.phys === 'gone' ? !there(PHYS) : hash(at(PHYS)) === (want.phys === 'small' ? splash : stock(PHYS)), 'PHYSICSPERSISTENT');
  const cars = lines('vehicles/vehiclelist.lst'), ours = cars.filter(l => /Drift_/.test(l)).length, mine = want.stage === 'A1' ? 0 : want.cars === 'plain-car' ? 1 : ALL;
  ok(ours === mine, `${ours} cars listed`); ok(cars.some(l => /Agajanian/.test(l)) === !want.list, 'the old car'); ok(cars.length === 3 + mine - (want.list ? 1 : 0), 'list length');
  for (const id of OURS) ok(there(`Vehicles/${id}/${id}.crd`) === (mine === ALL || mine === 1 && id === 'Drift_MX5_Easy'), 'files of ' + id);
  const f40 = { normal: 'normal', 'f40-1': '1', 'f40-1-stock': '1 --stock-handling', 'f40-2': '2', 'f40-2-packed': '2 --packed', 'f40-3': '3', 'f40-3-packed': '3 --packed', 'f40-4-packed': '4 --packed', 'gold-1': '--gold 1', 'gold-2': '--gold 2', 'gold-1-packed': '--gold 1 --packed', 'gold-2-packed': '--gold 2 --packed' }[want.cars];
  if (mine === ALL) ok(read('vehicles/Drift_F40/Drift_F40.crd') === 'Drift_F40 ' + f40, 'F40 version'); if (mine === 1) ok(read('vehicles/Drift_MX5_Easy/Drift_MX5_Easy.crd').endsWith(' plain'), 'plain car');
  if (mine === ALL) for (const id of ['Drift_F40', 'Drift_MX5_Easy']) { const n = want.tune.filter(k => k.includes(id === 'Drift_F40' ? '-f40-' : '-mx5-')).reduce((n, k) => { const t = state().tune[k]; return n + (!t || !t.changed ? 0 : k.startsWith('undo') ? -1 : 1); }, 0); ok(read(`vehicles/${id}/${id}.phys`) === 'tweak ' + n, 'tuning of ' + id); }
  const listed = lines('tracks/_data/tracklist.lst').filter(l => /Drift_/.test(l)).map(l => /@(.+)\.trd/.exec(l)[1]), wanted = want.stage !== 'all' || want.tracks === 'skid-pad' ? [] : want.tracks.startsWith('only-') ? [want.tracks.slice(5)] : TRACKS;
  assert.deepEqual(listed.sort(), wanted, what + ': tracks');
  for (const t of wanted) ok(read(`tracks/${t}/${t}.trd`) === `${t} ${want.tracks === 'plain' ? '--plain' : 'normal'}`, 'track version');
  ok(read('tracks/dynamik_strecke/dynamik_strecke.trd') === (want.stage === 'all' && want.tracks === 'skid-pad' ? 'no limits' : 'with limits'), 'skid pad');
  ok(there(PATCH) === want.patch, 'map file'); if (want.patch) ok(read(PATCH) === 'our maps', 'map file content');
  const strays = Object.keys(snapshot(GAME)).filter(f => f.endsWith('.driftmod-tmp')); assert.deepEqual(strays, [], what + ': half-written files');
}

// Plays a session with the given answers (yes for all others) and checks the disk at every question. Returns the file steps and the end.
async function play(answers = {}, { until, o } = {}) {
  const steps = [], asked = [];
  for (let i = 0; i < 80; i++) {
    const p = pending(o);
    if (p.kind === 'question' || p.kind === 'end') verify(p.want, p.question || p.end);
    if (p.kind === 'end') return { steps, asked, end: p.end, notes: p.notes.map(n => n.text + (n.detail || '')).join(' ') };
    if (until && until === (p.kind === 'question' ? p.question : p.name)) return { steps, asked };
    if (p.kind !== 'question') { steps.push(p.name); await run('do ' + p.name, o); assert.match(out, /Done and checked|ok /); continue; }
    asked.push(p.question); const v = answers[p.question] || (p.question.endsWith('-wanted') ? 'no' : p.q.pick ? 'good' : 'yes');
    await run(['answer', p.question, ...[].concat(v)], o);
  }
  throw new Error('the session does not end: ' + asked.join(' '));
}
async function stockAgain(what) { await run('stock'); assert.match(out, /normal game is back/); same(START, snapshot(GAME), what + ', after "stock"'); }

let passed = 0, failed = 0;
async function test(name, fn, real) {
  if (only && !only.test(name)) return;
  const t = Date.now(); reset(real);
  try { await fn(); passed++; console.log(`ok    ${name} (${Date.now() - t} ms)`); } catch (e) { failed++; console.log(`FAIL  ${name}\n      ${e.stack.split('\n').slice(0, 40).map(l => l.slice(0, 500)).join('\n      ')}`); }
  for (const k of Object.keys(require.cache)) if (k.startsWith(MOD)) delete require.cache[k];
}

// ---- groups ----
const only = process.argv[4] && new RegExp(process.argv[4], 'i'); // a third word runs only the tests with that in their name
const tests = {
  async paths() {
    const F = 'no', H = 'hang', scenario = (name, answers, steps, end, re) => test(name, async () => {
      const r = await play(answers); assert.deepEqual(r.steps, ['check', ...steps]); assert.equal(r.end, end); if (re) assert.match(r.notes, re); await run('report'); assert.match(out, /DRIFT MOD TEST REPORT/); await stockAgain(name);
    });
    await scenario('happy path: one install, then only questions', {}, ['everything'], 'done');
    await scenario('everything skipped', Object.fromEntries(Object.keys(require('./session.js').QUESTIONS).map(q => [q, 'skip'])), ['everything'], 'done');
    await scenario('the normal game does not start', { 'stock-menu': F }, [], 'game-broken');
    await scenario('menu: the two tracks together are the problem', { menu: H }, ['everything', 'boot-files', 'cars-only', 'one-track'], 'done', /not with our tracks/);
    await scenario('menu: only the other track works', { menu: H, 'menu-long-beach': H }, ['everything', 'boot-files', 'cars-only', 'one-track', 'other-track'], 'done');
    await scenario('menu: no track works', { menu: H, 'menu-long-beach': H, 'menu-silverstone': F }, ['everything', 'boot-files', 'cars-only', 'one-track', 'other-track', 'mod'], 'done');
    await scenario('menu: the stand-in archive helps and stays', { menu: F, boot: F }, ['everything', 'boot-files', 'boot-small', 'everything'], 'done', /BOOTSPLASH/);
    await scenario('menu: the groundwork fails in every way', { menu: F, boot: F, 'boot-small': H, 'boot-first': F, 'boot-second': F }, ['everything', 'boot-files', 'boot-small', 'boot-first', 'boot-second', 'mod'], 'boot-fails', /Neither of/);
    await scenario('menu: the cars break it', { menu: F, 'menu-cars': H }, ['everything', 'boot-files', 'cars-only', 'plain-car', 'mod'], 'cars-break-menu', /One plain copy/);
    await scenario('no cars listed, but the list is read', { 'cars-listed': F }, ['everything', 'list-test', 'mod'], 'done-no-cars', /reads our car list/);
    await scenario('the list is not read', { 'cars-listed': F, 'list-test': F }, ['everything', 'list-test', 'mod'], 'list-ignored');
    await scenario('nothing new is listed', { 'cars-listed': F, 'tracks-listed': F }, ['everything', 'list-test', 'mod', 'mod'], 'nothing-new');
    await scenario('only the easy Mazda hangs', { mx5: H }, ['everything'], 'done', /easy Mazda fails/);
    await scenario('two cars hang, the plain copy works', { mx5: H, gt86: F }, ['everything', 'plain-car'], 'done-no-cars', /One plain copy/);
    await scenario('even the normal car fails with the mod', { mx5: H, 'stock-car': F }, ['everything', 'boot-files', 'mod'], 'cars-break-stock');
    await scenario('normal car fails, the stand-in helps', { mx5: H, 'stock-car': F, boot: F }, ['everything', 'boot-files', 'boot-small', 'everything'], 'done');
    await scenario('F40 hangs: step by step up to the wheels', { f40: H }, ['everything', 'f40-1', 'f40-2', 'f40-3'], 'done', /without the rear part/);
    await scenario('F40 hangs: handling at fault', { f40: H, 'f40-1': H }, ['everything', 'f40-1', 'f40-1-stock', 'mod'], 'done', /handling values/);
    await scenario('F40 kit invisible: packed works', { 'f40-kit': F, 'f40-2': F }, ['everything', 'f40-2', 'f40-2-packed', 'f40-3-packed', 'f40-4-packed'], 'done', /"packed": true/);
    await scenario('F40 kit invisible: packed fails too', { 'f40-kit': F, 'f40-2': F, 'f40-2-packed': F }, ['everything', 'f40-2', 'f40-2-packed', 'mod'], 'done', /loose or packed/);
    await scenario('F40 kit crumpled', { 'f40-kit': F, 'f40-2': ['partly', 'spikes', 'everywhere'] }, ['everything', 'f40-2', 'mod'], 'done', /wrongly/);
    await scenario('F40 wheels fail', { f40: H, 'f40-3': F }, ['everything', 'f40-1', 'f40-2', 'f40-3', 'mod'], 'done', /wheels do not/);
    await scenario('both tracks hang, without cones they load', { 'long-beach': H, silverstone: H }, ['everything', 'tracks-plain'], 'done', /cones/);
    await scenario('no track loads at all: skid pad of the normal game', { 'long-beach': H, silverstone: H, 'tracks-plain': F }, ['everything', 'tracks-plain', 'skid-pad'], 'done', /round area works/);
    await scenario('Long Beach hangs', { 'long-beach': H }, ['everything', 'mod'], 'done', /Long Beach does not load/);
    await scenario('Silverstone hangs', { silverstone: H }, ['everything', 'mod'], 'done', /Silverstone does not load/);
    await scenario('one of the other cars fails', { 'other-cars': F, r34: H }, ['everything'], 'done');
    await scenario('maps on screen', { 'maps-wanted': 'yes' }, ['everything', 'maps'], 'done');
    await scenario('maps do not work and go out again', { 'maps-wanted': 'yes', maps: F }, ['everything', 'maps', 'mod'], 'done', /plan B/);
    const G = { 'gold-wanted': 'yes' }, P = { 'f40-kit': F, 'f40-2': F };
    await scenario('gold wheels: the first way works', G, ['everything', 'gold-1'], 'done', /"gold": 1 under "kit"/);
    await scenario('gold wheels: white, the second way works', { ...G, 'gold-1': F }, ['everything', 'gold-1', 'gold-2'], 'done', /"gold": 2 under "kit"/);
    await scenario('gold wheels: both ways fail, the old ones come back', { ...G, 'gold-1': F, 'gold-2': F }, ['everything', 'gold-1', 'gold-2', 'mod'], 'done', /do not work yet[^]*Way 1: no, Way 2: no\. Not tried: .*--packed/);
    await scenario('gold wheels: the game hangs, the old ones come back at once', { ...G, 'gold-1': H }, ['everything', 'gold-1', 'mod'], 'done', /do not work yet[^]*Way 1: hang\./);
    await scenario('gold wheels: only the second way hangs', { ...G, 'gold-1': F, 'gold-2': H }, ['everything', 'gold-1', 'gold-2', 'mod'], 'done', /Way 1: no, Way 2: hang/);
    await scenario('gold wheels: a little odd, but kept', { ...G, 'gold-1': 'partly', 'gold-1-odd': 'keep' }, ['everything', 'gold-1'], 'done', /"gold": 1/);
    await scenario('gold wheels: a little odd, the second way is right', { ...G, 'gold-1': 'partly', 'gold-1-odd': 'second' }, ['everything', 'gold-1', 'gold-2'], 'done', /"gold": 2/);
    await scenario('gold wheels: odd both times, taken back', { ...G, 'gold-1': 'partly', 'gold-1-odd': 'second', 'gold-2': 'partly', 'gold-2-odd': 'back' }, ['everything', 'gold-1', 'gold-2', 'mod'], 'done', /do not look right/);
    await scenario('gold wheels: odd, taken back at once, then maps and tuning', { ...G, 'gold-1': 'partly', 'gold-1-odd': 'back', 'maps-wanted': 'yes', 'feel-f40-1': 'spins on entry' }, ['everything', 'gold-1', 'mod', 'maps', 'tune'], 'done');
    await scenario('gold wheels: question skipped', { ...G, 'gold-1': 'skip' }, ['everything', 'gold-1', 'mod'], 'done');
    await scenario('gold wheels on the packed F40', { ...G, ...P, 'gold-1': F }, ['everything', 'f40-2', 'f40-2-packed', 'f40-3-packed', 'f40-4-packed', 'gold-1', 'gold-2'], 'done', /"packed": true[^]*"gold": 2/);
    await scenario('gold wheels on the packed F40 hang, the packed one comes back', { ...G, ...P, 'gold-1': H }, ['everything', 'f40-2', 'f40-2-packed', 'f40-3-packed', 'f40-4-packed', 'gold-1', 'mod'], 'done', /Way 1: hang/);
    await test('gold wheels are offered only on an F40 that is right, and only once', async () => {
      for (const [what, answers] of Object.entries({ hangs: { f40: H, 'f40-1': H }, 'has no wheels': { 'f40-wheels': F }, 'has no paint': { 'f40-liveries': F }, 'is not packed right': { f40: H }, 'was skipped': { f40: 'skip' }, 'is not listed': { 'cars-listed': F } })) { reset(); const r = await play(answers); assert.ok(!r.asked.includes('gold-wanted'), 'the F40 ' + what); assert.ok(!/Still to come/.test(S.screen(ctx(), state(), pending())), what); }
      const end = async () => { const r = await play({}); return [r.asked.includes('gold-wanted'), S.screen(ctx(), state(), pending()).replace(/\s+/g, ' ')]; };
      reset(); let [asked, text] = await end(); assert.ok(asked); assert.match(text, /Still to come: your own brushed gold[^]*They are ready/);
      reset(); fs.rmSync(path.join(MOD, 'kit/f40/wheel-material/vehicles/textures/drift_f40_wheel_spec.dds')); [asked, text] = await end(); assert.ok(!asked, 'files missing'); assert.match(text, /has to make their files first/);
      reset(); const file = path.join(MOD, 'cars/Drift_F40.json'), spec = JSON.parse(fs.readFileSync(file, 'utf8')); spec.kit.gold = 2; write(file, JSON.stringify(spec)); [asked, text] = await end(); assert.ok(!asked, 'in every build already'); assert.ok(!/Still to come/.test(text));
    });
    await scenario('tuning: keep, at the limit, take back', { 'feel-f40-1': 'spins on entry', 'feel-f40-2': 'understeers', 'feel-f40-3': 'spins on throttle', 'better-f40-3': F, 'feel-mx5-1': 'hard to catch' }, ['everything', 'tune', 'tune', 'tune', 'tune-back', 'tune'], 'done');
    await test('every symptom is known to the real tune.js, every question has its words', () => {
      const real = require('./tune.js'); for (const [t, v] of S.SYMPTOMS) assert.ok(real.findSymptom(v), t);
      for (const id of [...Object.keys(S.QUESTIONS), 'feel-f40-1', 'better-f40-1']) { const q = S.question(id, { tune: {}, answers: {} }), text = JSON.stringify(q); assert.ok(q.do && q.ask && q.part, id); assert.ok(!/undefined|\[object/.test(text), id); assert.ok(!q.picture || fs.existsSync(path.join(HERE, q.picture)), 'picture of ' + id); }
      const text = (id, k) => S.question(id, { tune: {}, answers: {} })[k], specs = dir => fs.readdirSync(path.join(HERE, dir)).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(HERE, dir, f), 'utf8')));
      for (const c of specs('cars')) { assert.ok(text('cars-listed', 'see').includes(c.vehicleName), 'cars-listed names ' + c.id); assert.ok(['mx5', 'f40', 'other-cars'].some(id => text(id, 'do').includes(c.vehicleName)), 'a question about ' + c.id); }
      for (const t of [...specs('tracks'), ...specs('maps')].filter(t => t.trd)) assert.ok(text('tracks-listed', 'see').includes(`"${t.trd.TrackName}"`), 'tracks-listed names ' + t.name);
    });
  },

  // Dies on the spot at many points of every kind of file step, like a closed window or a power cut. Then the session goes on.
  async kills(share) {
    const child = (line, n) => { const code = `let n=0;require(${JSON.stringify(path.join(MOD, 'tools/session.js'))}).main(${JSON.stringify(line.split(' '))},{docs:${JSON.stringify(DOCS)},safe:${JSON.stringify(SAFE)},processes:()=>'',free:()=>1e12,flush(){},log(){},step(){if(++n===${n})process.kill(process.pid,'SIGKILL')}}).catch(e=>{console.error(e);process.exit(9)})`; return new Promise(done => { const p = spawn(process.execPath, [...FLAGS, '-e', code], { stdio: ['ignore', 'ignore', 'pipe'] }); let err = ''; p.stderr.on('data', d => { err += d; }); p.on('close', (c, sig) => { assert.ok(c !== 9, err); done(c === 0 && !sig); }); }); };
    const KEEP = path.join(ROOT, 'kept'), put = (from, to) => { for (const d of [path.basename(GAME), path.basename(DOCS), path.basename(SAFE)]) { wipe(path.join(to, d)); if (fs.existsSync(path.join(from, d))) fs.cpSync(path.join(from, d), path.join(to, d), { recursive: true, preserveTimestamps: true }); } };
    let turn = 0; const mine = () => !share || share === 1 + turn++ % 3; // three processes share the work
    const cut = (name, answers, until, line, points = 14) => mine() && test(`closed in the middle of: ${name}`, async () => {
      await play(answers, { until }); let total = 0; put(ROOT, KEEP);
      await run(line, { step: () => { total++; } }); put(KEEP, ROOT);
      const list = [...new Set([1, 2, 3, total - 3, total - 2, total - 1, total, ...Array.from({ length: points }, (_, i) => 1 + Math.round(i * (total - 1) / (points - 1)))])].filter(n => n > 0 && n <= total);
      for (const n of list) {
        assert.equal(await child(line, n), false, `should have died at ${n} of ${total}`);
        if (n % 2) await stockAgain(`cut at ${n} of ${total}`); // half of them go straight back to the normal game, the others go on
        if (line !== 'stock') { const r = await play(answers, { until: 'end' }); assert.ok(r.end, 'reaches the end'); }
        await stockAgain(`cut at ${n} of ${total}, to the end`); put(KEEP, ROOT);
      }
      console.log(`      ${list.length} points out of ${total}`);
    });
    await cut('the safety check', {}, 'check', 'do check');
    await cut('everything in', {}, 'everything', 'do everything');
    await cut('back to the groundwork', { menu: 'no' }, 'boot-files', 'do boot-files', 8);
    await cut('stand-in archive', { menu: 'no', boot: 'no' }, 'boot-small', 'do boot-small', 6);
    await cut('only the first half', { menu: 'no', boot: 'no', 'boot-small': 'no', 'boot-first': 'no', 'boot-second': 'no' }, 'boot-first', 'do boot-first', 6);
    await cut('car list test', { 'cars-listed': 'no' }, 'list-test', 'do list-test', 6);
    await cut('car list put back', { 'cars-listed': 'no' }, 'tracks-listed', 'do mod', 6);
    await cut('F40 step 2', { 'f40-kit': 'no' }, 'f40-2', 'do f40-2', 8);
    await cut('one track', { menu: 'no' }, 'one-track', 'do one-track', 6);
    await cut('gold wheels in', { 'gold-wanted': 'yes' }, 'gold-1', 'do gold-1', 8);
    await cut('gold wheels, the second way', { 'gold-wanted': 'yes', 'gold-1': 'no' }, 'gold-2', 'do gold-2', 6);
    await cut('gold wheels out again', { 'gold-wanted': 'yes', 'gold-1': 'hang' }, 'mod', 'do mod', 8);
    await cut('gold wheels in, straight to the normal game', { 'gold-wanted': 'yes' }, 'maps-wanted', 'stock', 8);
    await cut('maps in', { 'maps-wanted': 'yes' }, 'maps', 'do maps', 6);
    await cut('a tuning change', { 'feel-f40-1': 'spins on entry' }, 'tune', 'do tune', 10);
    await cut('back to the normal game', { 'maps-wanted': 'yes' }, 'feel-f40-1', 'stock', 12);
    for (const [tool, answers, until, line] of [['make.js', { 'f40-kit': 'no' }, 'f40-2', 'do f40-2'], ['build-cars.js', { 'gold-wanted': 'yes' }, 'gold-1', 'do gold-1'], ['build-cars.js', { 'gold-wanted': 'yes', 'gold-1': 'hang' }, 'mod', 'do mod'], ['track-build.js', { 'long-beach': 'no', silverstone: 'no' }, 'tracks-plain', 'do tracks-plain'], ['tune.js', { 'feel-f40-1': 'spins on entry' }, 'tune', 'do tune']])
      if (mine()) await test(`closed while ${tool} runs`, async () => {
        await play(answers, { until }); write(path.join(MOD, 'kill.txt'), tool); assert.equal(await child(line, 0), false, 'should have died'); assert.ok(!fs.existsSync(path.join(MOD, 'kill.txt')));
        const r = await play(answers); assert.equal(r.end, 'done');
        if (tool === 'tune.js') assert.equal(fs.readFileSync(path.join(MOD, 'cars/history/Drift_F40.jsonl'), 'utf8').trim().split('\n').length, 1, 'the change was made once'); await stockAgain(tool);
      });
  },

  kills1: () => tests.kills(1), kills2: () => tests.kills(2), kills3: () => tests.kills(3),

  // The guided session, with keys sent through a pipe
  async window() {
    const guide = async (keys, o = {}) => { const input = new PassThrough(), lines = [], old = console.log; console.log = (...a) => lines.push(a.join(' ')); input.end(keys); try { await S.main([], { ...calm, ui: S.terminal(input, false), log: t => lines.push(t), ...o }); } finally { console.log = old; } return lines.join('\n'); };
    await test('happy path with keys only', async () => {
      // An owner who closes the game when told to and has it running for every question
      const shown = [], ui = S.terminal(new PassThrough().end('\n\nYYY\nY\nYYYYYVYYYYYYVNNS0S0Q'), false), real = ui.key; let playing = false;
      ui.key = async keys => { const k = await real(keys); if (state() && state().checked) playing = 'YVN0'.includes(k) || k === 'S' || k === 'ENTER' && keys.includes('S'); return k; };
      const text = await guide('', { ui, show: f => shown.push(path.basename(f)), unsafe: [GAME], processes: () => '"OneDrive.Sync.Service.exe","1"\r\n' + (playing ? '"pCARS2AVX.exe","1"' : '') }); assert.ok(!/OneDrive|cloud|syncing/i.test(text), 'other programs are never a topic'); assert.ok(!/The game is closed\. Start it/.test(text));
      assert.match(text, /That was the last question/); assert.deepEqual(shown, ['front34-1.png', 'preview-both.png']); assert.match(text, /Still to come: your own brushed gold/); assert.match(text, /I measured 120 seconds: Ford Mustang RTR Spec - 5D, Oschersleben C\s+Course,\s+top\s+speed 144 km\/h/); assert.match(text, /The drift mod is still in the game/);
      verify(pending().want, 'end'); await stockAgain('window'); fs.writeFileSync(path.join(BASE, 'happy-path.txt'), text);
    });
    await test('gold wheels with keys only: not wanted, wanted, a hang, back, and the second way', async () => {
      const o = { processes: () => '"pCARS2AVX.exe","1"' }; await play({}, { until: 'gold-wanted' }); let t = await guide('VQ', { show() {} }); assert.match(t, /Here is an extra: your own brushed gold wheels/); assert.ok(!/The game is closed/.test(t)); t = await guide('NQ'); assert.match(t, /Here is another extra: a small map/);
      t = await guide('B' + 'Y' + 'Q'); assert.match(t, /I put your brushed gold wheels on the F40\. Nothing else changes/); t = await guide('\nQ'); verify({ ...S.STOCK, stage: 'all', cars: 'gold-1' }, 'gold in'); assert.match(t, /Warm brushed gold[^]*white, black, patchy or missing/);
      write(path.join(MOD, 'crash.txt'), ''); t = await guide('H' + 'stuck at the loading picture\n' + 'Q', o); assert.match(t, /I take the new gold wheels out/); assert.match(t, /Please close the game completely/); await guide('\nQ'); verify({ ...S.STOCK, stage: 'all' }, 'old wheels back'); assert.equal(pending().question, 'maps-wanted'); await run('report'); assert.match(out, /gold-1 +hang +"stuck at the loading picture"/); assert.match(out, /after "gold-1"[^]*0xC0000005/);
      t = await guide('B\n\nQ'); assert.equal(pending().question, 'gold-1', 'B asks for the gold wheels again'); verify({ ...S.STOCK, stage: 'all', cars: 'gold-1' }, 'in again');
      t = await guide('P' + 'far too bright\n' + '1' + '\n' + 'Q'); assert.match(t, /1 +Try the second way\s+2 +Keep them like this\s+3 +Take the old ones back/); assert.match(t, /I put the\s+same gold on in a second way/); assert.ok(!/The game is closed\. Start it first/.test(t)); verify({ ...S.STOCK, stage: 'all', cars: 'gold-2' }, 'the second way'); await guide('YNQ'); assert.equal(pending().question, 'feel-f40-1'); await stockAgain('R from the gold wheels');
      await run('do ' + pending().name); verify(pending().want, 'gold is back after the normal game'); assert.equal(pending().want.cars, 'gold-2');
    });
    await test('gold wheels that cannot be built, in the window', async () => {
      await play({ 'gold-wanted': 'yes' }, { until: 'gold-1' }); write(path.join(MOD, 'no-gold-1.txt'), ''); const t = await guide('\nQ'); assert.match(t, /That did not work:[^]*a texture is damaged[^]*wheels that worked/); assert.ok(!/simply try again/.test(t)); assert.match(t, /Here is another extra: a small map/);
      fs.rmSync(path.join(MOD, 'no-gold-1.txt')); await guide('B\n\nYQ'); verify({ ...S.STOCK, stage: 'all', cars: 'gold-1' }, 'B tries them again'); assert.equal(state().answers['gold-1'].value, 'yes'); await stockAgain('window');
    });
    await test('close at any question, go on later; B goes back; R brings the normal game back', async () => {
      await guide('\n\nY'); assert.deepEqual(Object.keys(state().answers), ['stock-menu']); let t = await guide('YQ'); assert.match(t, /Welcome back/);
      await guide('B' + 'N' + 'Q'); assert.equal(state().answers['shared-memory'].value, 'no'); assert.equal(state().old.length, 1);
      t = await guide('YQ'); assert.match(t, /sixteen cars and four tracks/); assert.ok(!state().answers['stock-record'], 'no recording without shared memory');
      await guide('\nYQ'); verify({ ...S.STOCK, stage: 'all' }, 'installed'); t = await guide('R' + 'B' + 'R' + '\n' + 'Q'); assert.match(t, /normal game is back. Its two start files are the same as the safe copies/); same(START, snapshot(GAME), 'R');
      t = await guide('\nQ'); verify({ ...S.STOCK, stage: 'all' }, 'in again'); assert.equal(pending().question, 'cars-listed');
    });
    await test('a hang: note, advice and crash logs reach the report', async () => {
      await play({}, { until: 'mx5' }); write(path.join(MOD, 'crash.txt'), ''); const t = await guide('Hblack screen after loading\nQ'); assert.match(t, /Ctrl\+Shift\+Esc/); assert.match(t, /Ford Mustang RTR/);
      await run('report'); assert.match(out, /mx5 +hang +"black screen after loading"/); assert.match(out, /after "mx5"[\s\S]*pCARS2\.dmp \| exception 0xC0000005 \| in pCARS2AVX/);
    });
    await test('the game must be closed for file work', async () => {
      await play({}, { until: 'everything' }); let looks = 0; const busy = () => ++looks < 6 ? '"pCARS2AVX.exe","1"' : '';
      let t = await guide('\n\n\n\n\nQ', { processes: busy }); assert.match(t, /Please close the game completely/); assert.match(t, /still running. Close it completely/); verify({ ...S.STOCK, stage: 'all' }, 'after closing'); await run('stock');
    });
    await test('an empty recording is offered again, a problem in the check too', async () => {
      write(at('Pakfiles/0000/patch.bff'), 'foreign'); let t = await guide('\n\nQ'); assert.match(t, /PROBLEM +There is something in the folder/); assert.match(t, /solve the problem above/); wipe(at('Pakfiles/0000'));
      write(path.join(MOD, 'norecord.txt'), ''); t = await guide('\nYYY\nSQ'); assert.match(t, /last recording was empty/); assert.equal(state().answers['stock-record'].value, 'skip');
    });
    await test('going back asks first when files must change; the shared memory setting is seen by the tool', async () => {
      await play({}, { until: 'menu' }); let t = await guide('BSQ'); assert.match(t, /have to change the files in the game first/); assert.equal(pending().question, 'menu', 'stayed'); t = await guide('B\nQ'); assert.equal(pending().question, 'stock-record'); await run('stock');
      reset(); await play({}, { until: 'shared-memory' }); t = await guide('Q', { processes: () => '"pCARS2AVX.exe","1"', shares: () => true }); assert.match(t, /is set already/); assert.equal(state().answers['shared-memory'].value, 'yes'); t = await guide('BQ'); assert.equal(pending().question, 'stock-menu', 'B goes past what the tool saw itself');
    });
    await test('odd folder names, with test.cmd and the picture opener', async () => {
      const odd = path.join(ROOT, "ä ö [x] (1) 100% & 'q' ,;= ^ !y!"), dir = path.join(odd, 'Project CARS 2/_DriftMod'); fs.mkdirSync(path.join(odd, 'Project CARS 2/Pakfiles'), { recursive: true }); for (const f of ['pCARS2.exe', BOOT, PHYS, SPLASH]) fs.copyFileSync(at(f), path.join(odd, 'Project CARS 2', f)); fs.cpSync(MOD, dir, { recursive: true });
      const r = spawnSync('cmd.exe', ['/c', `""${path.join(dir, 'test.cmd')}" status --safe "${SAFE}""`], { encoding: 'utf8', windowsVerbatimArguments: true, cwd: os.tmpdir() }); assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /Session: +none yet/);
      const script = path.join(dir, 'a picture ä 100%.vbs'), mark = path.join(dir, 'opened.txt'); write(script, 'Set f = CreateObject("Scripting.FileSystemObject")\r\nf.CreateTextFile(f.GetParentFolderName(WScript.ScriptFullName) & "\\opened.txt").Close'); ctx().show(script); for (let i = 0; i < 100 && !fs.existsSync(mark); i++) await new Promise(r => setTimeout(r, 100)); assert.ok(fs.existsSync(mark), 'opened');
    });
    await test('test.cmd starts the session and passes options on', () => {
      const r = spawnSync('cmd.exe', ['/d', '/s', '/c', `""${path.join(MOD, 'test.cmd')}" status --safe "${SAFE}""`], { encoding: 'utf8', windowsVerbatimArguments: true, cwd: os.tmpdir() }); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /Session: +none yet[\s\S]*Next: /);
      const w = spawnSync('cmd.exe', ['/d', '/s', '/c', `""${path.join(MOD, 'test.cmd')}""`], { encoding: 'utf8', windowsVerbatimArguments: true, input: 'Q', cwd: os.tmpdir() }); assert.match(w.stdout, /DRIFT MOD TEST/); assert.ok(!state(), 'nothing is written before Enter');
    });
  },

  async trouble() {
    await test('reading commands and dry runs write nothing', async () => {
      const all = () => snapshot(ROOT, /^$/); const a = all(); for (const l of ['status', 'next', 'do check --dry-run', 'stock --dry-run']) await run(l); same(a, all(), 'before a session');
      await play({}, { until: 'everything' }); const b = all(); await run('do everything --dry-run'); assert.match(out, /Would do:\n +copy the mod[\s\S]*Dry run: nothing was changed/); for (const l of ['status', 'next', 'report']) await run(l); same(b, all(), 'in a session');
    });
    await test('nothing happens while the game runs', async () => {
      const o = { processes: () => '"pCARS2.exe","1"' }; await run('do check', o); assert.match(out, /PROBLEM +The game is running/); await play({}, { until: 'everything' });
      await assert.rejects(run('do everything', o), /game is running/i); same(START, snapshot(GAME), 'refused'); await run('do everything'); await assert.rejects(run('stock', o), /game is running/i); verify({ ...S.STOCK, stage: 'all' }, 'still in'); await stockAgain('later');
    });
    await test('a foreign patch.bff blocks the start and is never touched; ours is known by its content', async () => {
      write(at(PATCH), 'from another mod'); await run('do check'); assert.match(out, /PROBLEM.*not from us: patch\.bff/); assert.equal(process.exitCode, 1); process.exitCode = 0; await run('stock'); assert.equal(read(PATCH), 'from another mod'); assert.match(out, /not from us: patch\.bff/); fs.rmSync(at(PATCH)); fs.rmdirSync(at('Pakfiles/0000'));
      write(at(PATCH), 'our pink menu'); await stockAgain('our own test file'); await play({ 'maps-wanted': 'yes' }, { until: 'maps' }); write(at('Pakfiles/0000/other.bff'), 'x');
      await assert.rejects(run('do maps'), /not from us/); assert.ok(!fs.existsSync(at(PATCH))); await run('stock'); assert.equal(read('Pakfiles/0000/other.bff'), 'x'); fs.rmSync(at('Pakfiles/0000/other.bff')); fs.rmdirSync(at('Pakfiles/0000')); same(START, snapshot(GAME), 'all but the foreign file');
      await play({ 'maps-wanted': 'yes' }, { until: 'feel-f40-1' }); write(at('Pakfiles/0000/note.txt'), 'mine'); await run('stock'); assert.deepEqual(fs.readdirSync(at('Pakfiles/0000')), ['note.txt'], 'only our file went');
    });
    await test('an incomplete or missing build is refused', async () => {
      const bad = async (re, change) => { reset(); change(); await run('do check'); assert.match(out, re); process.exitCode = 0; assert.equal(pending().kind, 'check'); same(START, snapshot(GAME), 'untouched'); assert.ok(!fs.existsSync(path.join(SAFE, 'BOOTFLOW.bff')), 'no safe copy of something unchecked'); };
      await bad(/PROBLEM +The mod is not complete[\s\S]*archives are missing for Drift_R34/, () => fs.rmSync(path.join(MOD, 'build/cars/Pakfiles/Vehicles/Drift_R34.bff')));
      await bad(/PROBLEM +The mod cannot be installed[\s\S]*not in the build/, () => wipe(path.join(MOD, 'build/cars'))); await bad(/PROBLEM +The mod cannot/, () => wipe(path.join(MOD, 'build')));
      reset(); await run('do check', { free: () => 1.5 * 2 ** 30 }); assert.match(out, /PROBLEM +Only 1\.5 GB free/);
    });
    await test('the safe copies: made once, compared, a different file is left alone', async () => {
      await run('do check'); assert.equal(hash(path.join(SAFE, 'BOOTFLOW.bff')), START[BOOT].split(' ')[2]); assert.equal(hash(path.join(SAFE, 'PHYSICSPERSISTENT.bff')), START[PHYS].split(' ')[2]); const a = snapshot(SAFE); await run('do check'); same(a, snapshot(SAFE), 'second check');
      write(path.join(SAFE, 'BOOTFLOW.bff'), 'something else'); await run('do check'); assert.match(out, /PROBLEM[\s\S]*different file/); assert.equal(fs.readFileSync(path.join(SAFE, 'BOOTFLOW.bff'), 'utf8'), 'something else');
      await run('do check', { safe: path.join(GAME, 'copies') }); assert.match(out, /outside the game folder/); await run('do check', { unsafe: [ROOT] }); assert.match(out, /not a good place for the safety copy/); process.exitCode = 0;
      reset(); await play({}, { until: 'menu' }); wipe(SAFE); await run('do check'); assert.equal(hash(path.join(SAFE, 'BOOTFLOW.bff')), START[BOOT].split(' ')[2], 'copied from the backup while the mod is in'); await stockAgain('checked while installed');
    });
    await test('the backup folder is lost: the safe copy brings the normal game back', async () => {
      const lose = async change => { reset(); await play({}, { until: 'cars-listed' }); change(); }, store = path.join(MOD, 'backup');
      await lose(() => wipe(store)); await run('status'); assert.match(out, /NOT the original ones/); await stockAgain('everything in backup/ lost');
      await lose(() => wipe(path.join(store, 'archives'))); await stockAgain('archives lost'); await lose(() => { for (const f of ['manifest.json', 'manifest.copy.json']) write(path.join(store, f), '{'); }); await stockAgain('lists damaged');
      await lose(() => { wipe(store); fs.rmSync(path.join(SAFE, 'drift-mod-files.json')); }); await run('stock'); assert.match(out, /list of the mod's own files is lost/); for (const a of [BOOT, PHYS]) assert.equal(hash(at(a)), START[a].split(' ')[2]);
      await lose(() => { wipe(store); wipe(SAFE); }); await assert.rejects(run('stock'), /no copy of BOOTFLOW\.bff/);
    });
    await test('work done outside the session is noticed', async () => {
      await play({}, { until: 'cars-listed' }); const inst = require(path.join(MOD, 'tools/install.js')), by = (c, o) => inst.run(c, { ...calm, log() {}, ...o });
      by('uninstall'); assert.equal(pending().kind, 'step'); await run('do mod'); verify({ ...S.STOCK, stage: 'all' }, 'in again'); by('install', { stage: 'all' }); assert.equal(pending().kind, 'question', 'the same version by hand is fine');
      const soon = new Date(Date.now() + 5000); fs.utimesSync(path.join(MOD, 'build/lists/vehiclelist.add.txt'), soon, soon); assert.equal(pending().kind, 'step', 'a newer build is put in'); const past = new Date(Date.now() - 1000); fs.utimesSync(path.join(MOD, 'build/lists/vehiclelist.add.txt'), past, past); await run('do mod'); assert.equal(pending().kind, 'question');
      by('install', { stage: 'A1' }); assert.equal(pending().kind, 'step'); await run('do mod'); await play({ 'cars-listed': 'no' }, { until: 'list-test' }); await run('do list-test'); by('uninstall'); await stockAgain('uninstalled by hand during the list test');
    });
    await test('changed answers, wrong commands, a new session, a second window', async () => {
      await assert.rejects(run('answer f40 yes'), /not a question that was asked/); await play({}, { until: 'f40-kit' }); await assert.rejects(run('answer f40-kit maybe'), /yes, no, partly, hang, skip/); await assert.rejects(run('do f40-2'), /not the step for this point/); await assert.rejects(run('do record'), /nothing to record/);
      await run('answer f40 hang'); assert.equal(pending().name, 'f40-1'); await run('answer f40 yes'); assert.equal(pending().question, 'f40-kit'); await run('again menu'); assert.equal(pending().question, 'menu'); await run('answer menu yes'); assert.equal(pending().question, 'f40-kit');
      const fd = fs.openSync(path.join(MOD, 'runs/session.lock'), fs.constants.O_RDWR | fs.constants.O_CREAT | 0x10000000); await assert.rejects(run('do mod'), /Another test window/); await assert.rejects(run('answer menu no'), /Another test window/); fs.closeSync(fd); write(path.join(MOD, 'runs/session.lock'), String(process.ppid)); await run('do mod');
      const first = state().dir; await run('new'); assert.notEqual(state().dir, first); assert.ok(fs.existsSync(first)); assert.equal(pending().kind, 'check'); await play({}, { until: 'stock-menu' }); assert.equal(pending().kind, 'question'); await play({}); await stockAgain('second session');
      const s = state(); write(path.join(s.dir, 'session.json'), '{"game'); assert.ok(state().answers.menu, 'the copy of the session file takes over');
      await assert.rejects(S.main(['status'], { ...calm, game: ROOT }), /not a Project CARS 2 folder/);
    });
    await test('a new session after one that ended with test versions in build/', async () => {
      const end = await play({ 'long-beach': 'no', silverstone: 'no', 'tracks-plain': 'no', 'f40-kit': 'no', 'f40-2': 'no', 'f40-2-packed': 'no' }); assert.equal(end.end, 'done'); await run('stock'); calls();
      await run('new'); await run('do check'); assert.match(out, /The mod is complete: 16 cars, 3 tracks/); assert.match(calls(), /track-build\.js/); assert.equal(pending().question, 'stock-menu'); const r = await play({}); assert.deepEqual(r.steps, ['everything']); await stockAgain('second session');
    });
    await test('gold wheels that somebody built by hand do not get into the main test', async () => {
      const file = path.join(MOD, 'build/cars/vehicles/textures/drift_f40_wheel_diff.dds'); write(file, 'gold'); calls(); await run('do check'); assert.match(out, /I build the normal one again/); assert.match(calls(), /build-cars\.js \n/); assert.ok(!fs.existsSync(file)); const r = await play({}); assert.deepEqual(r.steps, ['everything']); await stockAgain('by hand');
      reset(); const spec = path.join(MOD, 'cars/Drift_F40.json'), s = JSON.parse(fs.readFileSync(spec, 'utf8')); s.kit.gold = 1; write(spec, JSON.stringify(s)); write(file, 'gold'); calls(); await run('do check'); assert.equal(calls().includes('build-cars'), false, 'kept in the spec: this is the normal build then');
    });
    await test('the gold wheels cannot be built: the session goes on with the safe ones by itself', async () => {
      const o = { show() {} }, end = () => S.screen(ctx(), state(), pending()).replace(/\s+/g, ' ');
      await play({ 'gold-wanted': 'yes' }, { until: 'gold-1' }); write(path.join(MOD, 'no-gold-1.txt'), ''); await assert.rejects(run('do gold-1', o), /a texture is damaged[^]*go on with the wheels that worked/); assert.equal(pending().kind, 'question'); assert.equal(pending().question, 'maps-wanted'); verify({ ...S.STOCK, stage: 'all' }, 'nothing was changed');
      const r = await play({ 'feel-f40-1': 'spins on entry' }); assert.deepEqual(r.steps, ['tune']); assert.match(end(), /Still to come: your own brushed gold/); await run('report'); assert.match(out, /gold-1 +skip +"could not be built"/); await stockAgain('way 1 not built');
      reset(); await play({ 'gold-wanted': 'yes', 'gold-1': 'no' }, { until: 'gold-2' }); write(path.join(MOD, 'no-gold-2.txt'), ''); await assert.rejects(run('do gold-2', o), /go on with the wheels that worked/); assert.equal(pending().name, 'mod', 'the wheels that did not work are still in'); const q = await play({}); assert.equal(q.end, 'done'); verify({ ...S.STOCK, stage: 'all' }, 'safe wheels'); await stockAgain('way 2 not built');
    });
    await test('a new session after one that ended with the gold wheels starts with the safe ones', async () => {
      await play({ 'gold-wanted': 'yes' }); assert.match(read('Vehicles/Drift_F40/Drift_F40.crd'), /--gold 1$/); await run('stock'); calls(); await run('new'); await run('do check'); assert.match(calls(), /build-cars\.js \n/); const r = await play({}); assert.deepEqual(r.steps, ['everything']); verify({ ...S.STOCK, stage: 'all' }, 'safe wheels'); await stockAgain('second session');
    });
    await test('--game: another copy of the game keeps its own session', async () => {
      const other = path.join(ROOT, 'second'); fs.mkdirSync(path.join(other, 'Pakfiles'), { recursive: true }); for (const f of ['pCARS2.exe', BOOT, PHYS, SPLASH]) fs.copyFileSync(at(f), path.join(other, f)); const before = snapshot(other), o = { game: other };
      await run('do check', o); await run('answer stock-menu yes', o); assert.ok(!state(), 'the first game has no session'); await run('answer stock-drive yes', o).catch(e => assert.match(e.message, /not a question/)); for (const q of ['shared-memory no', 'stock-drive yes']) await run('answer ' + q, o); await run('do everything', o); same(START, snapshot(GAME, /^_DriftMod(\/|$)/), 'first game'); await run('stock', o); same(before, snapshot(other), 'second game');
    });
  },

  // Things that other programs, the owner or a crash can do between two steps
  async strange() {
    const list = 'vehicles/vehiclelist.lst', store = path.join(MOD, 'backup'), kept = name => fs.readdirSync(path.join(store, 'edited'), { recursive: true }).some(f => String(f).endsWith(name));
    const only = async (re, files, what) => { await run('stock'); assert.match(out, re); const now = snapshot(GAME); for (const f of files) { assert.ok(now[f], f + ' is kept'); delete now[f]; } same(START, now, what); };
    await test('a file of ours was changed: "stock" keeps it and says so, the next install moves it to the backup', async () => {
      await play({}, { until: 'cars-listed' }); fs.appendFileSync(at(list), 'mine\r\n'); await only(/Left over: these files were changed[\s\S]*vehiclelist\.lst[\s\S]*normal game is back/i, ['Vehicles/vehiclelist.lst'], 'all but the changed file');
      await run('do mod'); assert.match(out, /I kept that version here/); assert.ok(kept('vehiclelist.lst')); verify({ ...S.STOCK, stage: 'all' }, 'in again'); await stockAgain('changed file moved away');
    });
    await test('a file of the owner in our folder is kept, and he hears about it', async () => {
      await play({}, { until: 'cars-listed' }); write(at('Vehicles/Drift_F40/my photo.png'), 'mine'); await only(/Left over: these folders[\s\S]*Drift_F40/, ['Vehicles/Drift_F40', 'Vehicles/Drift_F40/my photo.png'], 'all but the photo');
    });
    await test('the car list is changed by something else during the list test', async () => {
      await play({ 'cars-listed': 'no' }, { until: 'list-test' }); await run('do list-test'); fs.appendFileSync(at(list), 'mine\r\n'); await only(/normal game is back/, ['Vehicles/vehiclelist.lst'], 'list test'); fs.rmSync(at(list)); await play({ 'cars-listed': 'no' }); await stockAgain('later');
    });
    await test('another program puts its own BOOTFLOW.bff there', async () => {
      await play({}, { until: 'cars-listed' }); write(at(BOOT), 'another mod'); assert.equal(pending().kind, 'step'); await run('do mod'); assert.ok(kept('BOOTFLOW.bff')); verify({ ...S.STOCK, stage: 'all' }, 'ours again'); await stockAgain('foreign start file');
    });
    await test('old locks whose number now belongs to another program', async () => {
      await play({}, { until: 'everything' }); write(path.join(store, 'installer.lock'), String(process.ppid)); write(path.join(MOD, 'runs/session.lock'), String(process.ppid)); await run('do everything'); await stockAgain('old locks');
    });
    await test('the build changes between the check and the install', async () => {
      await play({}, { until: 'everything' }); fs.rmSync(path.join(MOD, 'build/lists/vehiclelist.add.txt')); await assert.rejects(run('do everything'), /not complete right now[\s\S]*Drift_F40 is not in the lists/); same(START, snapshot(GAME), 'no list');
      reset(); await play({}, { until: 'everything' }); fs.rmSync(path.join(MOD, 'build/cars/Pakfiles/Vehicles/Drift_R34.bff')); await assert.rejects(run('do everything'), /archives are missing for Drift_R34/); same(START, snapshot(GAME), 'no archive');
    });
    await test('the safe copy: changed, deleted, held by another program', async () => {
      const safe = path.join(SAFE, 'BOOTFLOW.bff'); await play({}, { until: 'cars-listed' }); write(safe, 'x'); await run('stock'); assert.match(out, /copy of BOOTFLOW\.bff[\s\S]*was changed by something[\s\S]*start files are the original ones/); same(START, snapshot(GAME), 'copy changed');
      reset(); await play({}, { until: 'everything' }); wipe(SAFE); await run('do everything'); assert.equal(hash(safe), START[BOOT].split(' ')[2], 'made again before the install'); wipe(store); await stockAgain('backup lost, copy made again');
    });
    await test('after "stock" the saved list of files is gone, so files of another mod are safe', async () => {
      await play({}, { until: 'cars-listed' }); await stockAgain('first'); assert.ok(!fs.existsSync(path.join(SAFE, 'drift-mod-files.json'))); wipe(store); write(at('Vehicles/Drift_F40/Drift_F40.crd'), 'Drift_F40 normal'); await run('stock'); assert.equal(read('Vehicles/Drift_F40/Drift_F40.crd'), 'Drift_F40 normal');
    });
    await test('a tuning change is cut off between the car and its history', async () => {
      for (const damage of [t => t.replace('{', '{"tweak":1,'), t => t.slice(0, 40)]) {
        reset(); await play({ 'feel-f40-1': 'spins on entry' }, { until: 'tune' }); const file = path.join(MOD, 'cars/Drift_F40.json'), text = fs.readFileSync(file, 'utf8'), s = state();
        write(path.join(s.dir, 'session.json'), JSON.stringify({ ...s, dir: undefined, tuning: { key: 'feel-f40-1', lines: 0, spec: text } })); write(file, damage(text)); const r = await play({ 'feel-f40-1': 'spins on entry' }); assert.equal(r.end, 'done'); assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).tweak, 1, 'changed once'); await stockAgain('tuning');
      }
    });
    await test('tuning a test version of the F40 builds that version again; only the last change can be taken back', async () => {
      calls(); await play({ 'f40-kit': 'no', 'f40-3': 'no', 'feel-f40-1': 'spins on entry', 'feel-f40-2': 'spins on entry' }, { until: 'feel-f40-3' }); const log = calls(); assert.ok(!/tune\.js \S+ build/.test(log), log); assert.match(log, /make\.js 2\n[^]*tune\.js Drift_F40 spins on entry\nmake\.js 2\n/); assert.match(read('Vehicles/Drift_F40/Drift_F40.crd'), / 2$/);
      await assert.rejects(run('answer better-f40-1 no'), /Take the later one back first: answer better-f40-2 no/); await run('answer better-f40-2 no'); await run('do tune-back'); await run('answer better-f40-1 no'); await run('do tune-back'); assert.equal(JSON.parse(fs.readFileSync(path.join(MOD, 'cars/Drift_F40.json'), 'utf8')).tweak, 0);
    });
    await test('tuning with the gold wheels in keeps them', async () => {
      const r = await play({ 'gold-wanted': 'yes', 'feel-f40-1': 'spins on entry', 'better-f40-1': 'no', 'feel-mx5-1': 'hard to catch' }); assert.equal(r.end, 'done'); assert.deepEqual(r.steps.slice(2), ['gold-1', 'tune', 'tune-back', 'tune']); assert.match(read('Vehicles/Drift_F40/Drift_F40.crd'), /--gold 1$/); await stockAgain('tuned gold');
    });
    await test('a damaged session file, an answer without its files, no saved games', async () => {
      await play({}, { until: 'everything' }); await assert.rejects(run('answer menu yes'), /not in the game yet. First: do everything/); const file = path.join(state().dir, 'session.json'); for (const text of ['{}', '[]', '']) { write(file, text); assert.ok(state().answers['stock-menu'], 'the copy is used'); }
      reset(); wipe(path.join(DOCS, 'Project CARS 2')); await run('do check'); assert.match(out, /found no saved games/); assert.ok(!/will be backed up/.test(out));
    });
    await test('the last screen names what does not work, and what was skipped', async () => {
      const end = () => S.screen(ctx(), state(), pending()); await play({ 'other-cars': 'no', r34: 'hang', 'f40-wheels': 'no', silverstone: 'skip' }); assert.match(end(), /not everything\s+in it works[^]*wheels of the F40: they are missing[^]*R34 Drift: it hangs or crashes. Leave this car alone[^]*skipped 1 question,/); assert.ok(!/Have fun/.test(end()));
      await run('new'); await play({ 'other-cars': 'skip' }); assert.ok(!state().answers.gt86, 'no six more questions'); reset(); await play({}); assert.match(end(), /Have fun/); assert.ok(!/skipped|Not right/.test(end()));
      reset(); await play({ menu: 'no', 'menu-long-beach': 'no' }, { until: 'tracks-listed' }); assert.match(end(), /The new track "Drift Silverstone"\. "Drift Yard" may be there too/);
    });
  },

  // The game's own archives, the real telemetry tool, real flushing and the real process list
  async real() { // the light test first: later the archive DLL is loaded and the folder cannot be cleared
    await test('real telemetry.js without the game: an empty recording ends by itself', async () => {
      copy(path.join(HERE, 'tools/telemetry.js'), path.join(MOD, 'tools/telemetry.js')); await play({}, { until: 'stock-record' }); await assert.rejects(run('do record', { record: { patience: 3 } }), /Nothing was recorded/);
    });
    await test('real archives and telemetry.js: whole session, crash files, recording', async () => {
      copy(path.join(HERE, 'tools/telemetry.js'), path.join(MOD, 'tools/telemetry.js')); copy(path.join(HERE, 'tools/telemetry.js'), path.join(MOD, 'player/telemetry.js')); copy(path.join(HERE, 'tools/test-telemetry.js'), path.join(MOD, 'player/test-telemetry.js'));
      const o = { processes: undefined, free: undefined, flush: undefined }, busy = /^"pcars2/im.test(spawnSync('tasklist', ['/FO', 'CSV', '/NH'], { encoding: 'latin1' }).stdout);
      if (busy) return console.log('      the real game is running, this part is left out');
      const go = async (line, x) => run(line, { ...o, ...x }); await go('do check'); assert.match(out, /The mod is complete/); for (const q of ['stock-menu', 'shared-memory', 'stock-drive']) await go(`answer ${q} yes`);
      const player = spawn(process.execPath, [...FLAGS, path.join(MOD, 'player/test-telemetry.js'), '--play', '$pcars2$'], { stdio: 'ignore' }); // a simulated drive under the game's own memory name
      await go('do record', { record: { seconds: 8 } }); player.kill(); assert.match(out, /I measured 8 seconds: Ford Mustang RTR Spec - 5D, Testville Pad, top speed 90\s+km\/h/); await go('answer stock-record yes');
      const t = Date.now(); await go('do everything'); console.log(`      install with real archives: ${((Date.now() - t) / 1000).toFixed(1)} s`); assert.equal(hash(at(BOOT)), hash(at(SPLASH))); assert.ok(!fs.existsSync(at(PHYS)));
      write(at('BugSplat dump.txt'), 'it crashed here'); await go('answer menu hang'); await go('report'); assert.match(out, /after "menu"[\s\S]*BugSplat dump\.txt[^\n]*it crashed here/); fs.rmSync(at('BugSplat dump.txt'));
      await go('stock'); same(START, snapshot(GAME), 'real archives');
    }, true);
  },

  // By hand: the real car and track builders and tune.js in a full copy of what they need
  async builders() {
    reset(true); const t0 = Date.now(), say = t => console.log(`${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s  ${t}`);
    const skip = /[\\/](preview|history)([\\/]|$)/, donors = fs.readdirSync(path.join(HERE, 'cars')).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(HERE, 'cars', f))).donor);
    for (const d of ['tools', 'kit', 'extracted', 'build', 'cars', 'tracks']) { wipe(path.join(MOD, d)); fs.cpSync(path.join(HERE, d), path.join(MOD, d), { recursive: true, preserveTimestamps: true, filter: f => !skip.test(f.slice(HERE.length)) || /livery/.test(f) }); }
    { const spec = path.join(MOD, 'cars/Drift_F40.json'), f40 = JSON.parse(fs.readFileSync(spec, 'utf8')); delete f40.kit.gold; write(spec, JSON.stringify(f40, null, 2)); } // as in tree(): the gold wheels are a question here
    for (const f of ['HRDFPERSISTENT.bff', 'GUIVEHICLEIMAGES.bff', 'Vehicles/vehiclespersistent.bff', 'GUITRACKLOGOS.bff', 'GUITRACKMAPS.bff', 'GUITRACKPHOTOS.bff', 'TRACKS/TRACKSHAREGROUP.GRP', ...fs.readdirSync(path.join(REAL, 'Pakfiles/TRACKS')).filter(f => /long_beach|jin_ding|dynamik|porsche_leipzig|northampton_classic/i.test(f)).map(f => 'TRACKS/' + f), ...fs.readdirSync(path.join(REAL, 'Pakfiles/Vehicles')).filter(f => donors.some(d => f.toLowerCase().startsWith(d.toLowerCase()))).map(f => 'Vehicles/' + f)]) copy(path.join(REAL, 'Pakfiles', f), at('Pakfiles/' + f));
    START = snapshot(GAME); for (const k of Object.keys(require.cache)) if (k.startsWith(MOD)) delete require.cache[k]; S = require(path.join(MOD, 'tools/session.js')); say('copied');
    const walk = async answers => { for (let i = 0; i < 60; i++) { const p = pending(); if (p.kind === 'end') return p; if (p.kind !== 'question') { await run('do ' + p.name); say('did ' + p.name); if (p.name === 'check') { console.log(out); assert.ok(!process.exitCode, 'the safety check'); } } else await run(['answer', p.question, answers[p.question] || (p.q.pick ? 'good' : p.question.endsWith('-wanted') ? 'no' : 'yes')]); } };
    const T = 'Vehicles/textures/drift_f40_wheel_', F = 'Vehicles/ferrari_f40_lm/', has = p => fs.existsSync(at(p)), rims = ['lf', 'rf', 'lr', 'rr'].map(c => `${F}drift_f40_wheel_${c}_loda.meb`), rcf = () => (read(F + 'Drift_F40.rcf').match(/drift_f40_wheel_/g) || []).length; // what is in the game, seen from the files alone
    await walk({ 'shared-memory': 'no', 'f40-kit': 'no', 'f40-2': 'no', 'long-beach': 'no', silverstone: 'no', 'tracks-plain': 'no', 'feel-f40-1': 'spins on entry', 'better-f40-1': 'no', 'maps-wanted': 'yes', 'gold-wanted': 'yes', 'gold-1': 'no' });
    assert.equal(pending().want.cars, 'gold-2-packed'); { const a = require(path.join(MOD, 'tools/bff.js')).open(at('Pakfiles/Vehicles/Drift_F40_livery.bff')), n = a.entries.map(e => e.name.toLowerCase()); a.close(); assert.equal(n.filter(x => /drift_f40_wheel_(blur_)?(diff|spec|nmp8888)\.dds$/.test(x)).length, 5); assert.equal(n.filter(x => /drift_f40_wheel(_alpha)?\.bmt$/.test(x)).length, 2); assert.ok(!has(T + 'diff.dds') && rcf() === 0); }
    assert.equal(pending().end, 'done'); await run('report'); say('end reached\n' + out); await run('stock'); same(START, snapshot(GAME), 'real builders'); say('stock again');
    await run('new'); await walk({ 'shared-memory': 'no', 'gold-wanted': 'yes', 'gold-1': 'no', 'feel-f40-1': 'spins on entry' }); assert.equal(pending().want.cars, 'gold-2'); assert.ok(['diff', 'spec', 'nmp8888', 'blur_diff', 'blur_spec'].every(k => has(T + k + '.dds')) && has(F + 'drift_f40_wheel.bmt') && has(F + 'drift_f40_wheel_alpha.bmt') && rcf() === 0, 'gold, way 2, loose'); assert.ok(rims.every(p => /DRIFT_F40_WHEEL\.mtx/i.test(read(p)))); say('gold wheels, the second way, loose, tuned');
    await run('again gold-1'); await run('do ' + pending().name); await run('answer gold-1 yes'); await walk({}); assert.equal(pending().want.cars, 'gold-1'); assert.ok(has(T + 'diff.dds') && !has(F + 'drift_f40_wheel.bmt') && rcf() > 40, 'gold, way 1, loose'); assert.ok(rims.every(p => /FERRARI_F40LM_WHEEL\.mtx/i.test(read(p)))); say('gold wheels, the first way, loose');
    await run('answer gold-1 hang'); await run('do ' + pending().name); assert.equal(pending().want.cars, 'normal'); assert.ok(!has(T + 'diff.dds') && rcf() === 0 && rims.every(p => !/_WHEEL\.mtx/i.test(read(p))), 'safe wheels'); await run('stock'); same(START, snapshot(GAME), 'gold wheels'); say('safe wheels again, then stock');
    await run('new'); await walk({ 'shared-memory': 'no', menu: 'no', 'menu-cars': 'no', 'plain-car': 'yes' }); assert.equal(pending().end, 'cars-break-menu'); await run('do check'); same(START, snapshot(GAME), 'plain car'); say('plain car built, installed and removed');
    passed++;
  },
};

(async () => {
  if (!tests[group]) throw new Error('Groups: ' + Object.keys(tests).join(', '));
  await tests[group](); console.log(`${passed} passed, ${failed} failed`);
  if (!passed && !failed) { console.log(`No test in the group "${group}" has "${process.argv[4]}" in its name`); failed = 1; } // a mistyped pattern must not look like a pass
  process.chdir(BASE); if (!failed) try { wipe(ROOT); } catch { /* the archive DLL is still loaded, the next run clears it */ }
  process.exitCode = failed ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; });
