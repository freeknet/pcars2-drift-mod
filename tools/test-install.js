// Tests install.js on a throw-away game tree. The real game folder is only read (a few archives are copied from it).
//   node tools/test-install.js [scratch folder] [only tests matching this pattern]     (all of them take 6 to 9 minutes)
// Parts can run side by side, each with its own scratch folder. Only "stage A1" and "uninstall through" belong together.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), assert = require('assert');
const { spawn, spawnSync } = require('child_process');
const FLAGS = ['--no-warnings', '--experimental-ffi'];
const ROOT = path.join(path.resolve(process.argv[2] || path.join(os.tmpdir(), 'driftmod-installer')), 'fake tree');
if (!process.execArgv.includes('--experimental-ffi')) {
  const code = spawnSync(process.execPath, [...FLAGS, __filename, ...process.argv.slice(2)], { stdio: 'inherit' }).status;
  if (!code) fs.rmSync(ROOT, { recursive: true, force: true }); // only possible once the child has let go of the game's DLL
  process.exit(code);
}

const REAL = path.resolve(__dirname, '..', '..');
const GAME = path.join(ROOT, 'Project CARS 2 (test copy)'), MOD = path.join(GAME, '_DriftMod'), DOCS = path.join(ROOT, 'My Documents é');
const BUILD = path.join(MOD, 'build'), STORE = path.join(MOD, 'backup'), SAVES = path.join(DOCS, 'Project CARS 2');
const BOOT = 'Pakfiles/BOOTFLOW.bff', PHYS = 'Pakfiles/PHYSICSPERSISTENT.bff', SPLASH = 'Pakfiles/BOOTSPLASH.bff';
const VLIST = 'vehicles/vehiclelist.lst', DRIVE = 'vehicles/physics/driveline/driveline.rg', TLIST = 'tracks/_data/tracklist.lst', FFB = 'vehicles/physics/ffb/ffb_specialize.rg';
if (ROOT.toLowerCase().startsWith(REAL.toLowerCase())) throw new Error('the scratch folder must be outside the game folder');

const original = rel => { // while the mod is in the real game, two of its own archives are in the backup folder
  const dir = path.join(REAL, '_DriftMod/backup'), man = path.join(dir, 'manifest.json'), a = fs.existsSync(man) && JSON.parse(fs.readFileSync(man, 'utf8')).archives[rel]; return a ? path.join(dir, 'archives', a.stock.slice(0, 12), path.basename(rel)) : path.join(REAL, rel);
};
const at = rel => path.join(GAME, rel);
const write = (file, data) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, data); };
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const text = rel => fs.readFileSync(at(rel), 'latin1');

// Every folder, and every file with size, time and hash. _DriftMod itself is left out unless asked for.
function snapshot(root, withMod) {
  const out = {};
  for (const e of fs.readdirSync(root, { recursive: true, withFileTypes: true })) {
    const full = path.join(e.parentPath, e.name), rel = path.relative(root, full).replace(/\\/g, '/');
    if (!withMod && /^_DriftMod(\/|$)/.test(rel)) continue;
    out[rel] = e.isDirectory() ? 'folder' : `${fs.statSync(full).size} ${Math.floor(fs.statSync(full).mtimeMs)} ${hash(full)}`;
  }
  return out;
}
function same(a, b, what) {
  const d = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => a[k] !== b[k]);
  assert.equal(d.length, 0, `${what}: ${d.length} differences, first: ${d.slice(0, 5).map(k => `${k}: ${a[k]} -> ${b[k]}`).join(' | ')}`);
}

// ---- fake game ----
fs.rmSync(ROOT, { recursive: true, force: true });
for (const f of [BOOT, PHYS, SPLASH, 'oo2core_4_win64.dll', 'GUI/aries_frontend.bspr', 'GUI/aries_frontend2.bspr']) {
  fs.mkdirSync(path.dirname(at(f)), { recursive: true });
  fs.copyFileSync(original(f), at(f));
}
for (const f of ['tools/install.js', 'tools/bff.js', 'tools/pc2-format.json', 'install.cmd', 'uninstall.cmd']) {
  fs.mkdirSync(path.dirname(path.join(MOD, f)), { recursive: true });
  fs.copyFileSync(path.join(REAL, '_DriftMod', f), path.join(MOD, f));
}
write(at('pCARS2.exe'), 'not a program, only a marker for the test');
write(at('Vehicles/Textures/CustomLiveries/stock.dds'), 'stock livery');
for (const f of ['pCARS2.exe', 'Vehicles/Textures/CustomLiveries/stock.dds']) fs.utimesSync(at(f), 1.5e9, 1.5e9); // whole seconds survive the copy that reset() makes
write(path.join(SAVES, 'savegame/profile 1/default.sav'), crypto.randomBytes(5000));
write(path.join(SAVES, 'graphicsconfigdx11.xml'), '<x/>');

const CAR = 'build/cars/vehicles/Drift_Test/Drift_Test.crd';
function makeBuild() {
  fs.rmSync(BUILD, { recursive: true, force: true });
  write(path.join(MOD, CAR), '<crd one/>');
  write(path.join(BUILD, 'cars/vehicles/physics/vehicles/drift_test.vdfm'), 'vdfm');
  write(path.join(BUILD, 'cars/vehicles/physics/chassis/drift_test.cdfbin'), 'chassis');
  write(path.join(BUILD, 'tracks/tracks/Drift_Pad/Drift_Pad.trd'), '<trd/>');
  write(path.join(BUILD, 'tracks/Pakfiles/TRACKS/Drift_Pad.bff'), 'track archive');
  write(path.join(BUILD, 'lists/vehiclelist.add.txt'), 'vehicles\\Drift_Test\\Drift_Test.crd\n');
  write(path.join(BUILD, 'lists/driveline.add.txt'), 'RECORD RWD_DRIFT_90 l_driveline\n\tname "DRIFT_TEST"\n\tcontents RWD_MODERN_SEQUENTIAL_HIGHPOWER\n\tdl:minhz\t3000\n');
  write(path.join(BUILD, 'lists/tracklist.add.txt'), 'Tracks\\Drift_Pad\\@Drift_Pad.trd\n');
  write(path.join(BUILD, 'lists/ffb_specialize.add.txt'), 'RECORD Drift_Pad scanned_track\n\tname "Drift_Pad"\n');
}
makeBuild();
const PRISTINE = path.join(ROOT, 'pristine');
fs.cpSync(GAME, PRISTINE, { recursive: true, preserveTimestamps: true });
const START = snapshot(GAME), SAVES0 = snapshot(SAVES);

// ---- running the installer ----
const inst = require(path.join(MOD, 'tools/install.js'));
const calm = { docs: DOCS, processes: () => '"explorer.exe","1"', free: () => 1e12, flush() {} }; // flushing 1,200 files takes 15 s; the install.cmd test does it for real
let out = '';
function run(cmd, o = {}) { out = ''; inst.run(cmd, { ...calm, log: s => { out += s + '\n'; }, ...o }); return out; }
function fails(re, cmd, o) { assert.throws(() => run(cmd, o), e => { assert.match(e.message, re); return true; }); }
// install.cmd and uninstall.cmd look at the real list of processes. If the real game is open right now, they get one without it: only the copy is touched here.
const open = /^"pcars2(avx)?\.exe"/im.test(spawnSync('tasklist', ['/FO', 'CSV', '/NH'], { encoding: 'latin1' }).stdout), hide = path.join(ROOT, 'no game.js');
if (open) { console.log('note  the real game is open, install.cmd and uninstall.cmd are tested with a list of processes without it'); write(hide, "const c = require('child_process'), real = c.execFileSync; c.execFileSync = (f, ...a) => f === 'tasklist' ? '' : real(f, ...a);"); }
const cmdEnv = open ? { ...process.env, NODE_OPTIONS: `--require "${hide.replace(/\\/g, '/')}"` } : process.env;
const cmdFile = (file, ...args) => { const r = spawnSync('cmd.exe', ['/d', '/s', '/c', `""${path.join(MOD, file)}" ${args.map(a => `"${a}"`).join(' ')}"`], { encoding: 'utf8', windowsVerbatimArguments: true, cwd: os.tmpdir(), env: cmdEnv }); return { code: r.status, out: r.stdout + r.stderr }; };
const isStock = what => same(START, snapshot(GAME), what);

// Back to a stock game without any backup. The first install has more steps than later ones, so step numbers only fit from here.
function firstTime() { run('uninstall'); fs.rmSync(STORE, { recursive: true, force: true }); }
// Counts the changes one run makes, so interruptions can be spread over all of it.
function steps(cmd, o) { const list = []; run(cmd, { ...o, step: s => list.push(s) }); return list; }
// Runs in a child that dies on the spot at step n, like a power cut: no catch, no finally.
function killAt(n, cmd, o = {}) {
  const code = `let n=0;require(${JSON.stringify(path.join(MOD, 'tools/install.js'))}).run(${JSON.stringify(cmd)},{docs:${JSON.stringify(DOCS)},...${JSON.stringify(o)},processes:()=>'',free:()=>1e12,flush(){},log(){},step(){if(++n===${n})process.kill(process.pid,'SIGKILL')}})`;
  const r = spawnSync(process.execPath, [...FLAGS, '-e', code], { encoding: 'utf8' });
  assert.notEqual(r.status, 0, 'the child should have died at step ' + n + ' ' + r.stderr);
}

let passed = 0, failed = 0;
function test(name, fn) {
  if (!new RegExp(process.argv[3] || '', 'i').test(name)) return;
  const t = Date.now();
  makeBuild(); // so that a test does not depend on the one before it
  try { fn(); passed++; console.log(`ok    ${name} (${Date.now() - t} ms)`); }
  catch (e) { failed++; console.log(`FAIL  ${name}\n      ${e.stack.split('\n').slice(0, 6).map(l => l.slice(0, 400)).join('\n      ')}`); reset(); }
}
// After a failed test: give the next one a clean start.
function reset() {
  const dll = 'oo2core_4_win64.dll'; // loaded into this process, so Windows will not let it go
  for (const e of fs.readdirSync(GAME)) if (e !== dll) fs.rmSync(at(e), { recursive: true, force: true });
  fs.cpSync(PRISTINE, GAME, { recursive: true, preserveTimestamps: true, filter: p => !p.endsWith(dll) });
}

// ---- tests ----
test('dry run changes nothing at all, not even in _DriftMod', () => {
  const before = snapshot(ROOT, true);
  assert.match(run('install', { dryRun: true }), /Dry run: nothing was changed/);
  same(before, snapshot(ROOT, true), 'dry run');
});

test('refusals before anything is touched: game running, low disk, wrong folder, bad stage', () => {
  fails(/is running/, 'install', { processes: () => '"pCARS2AVX.exe","4711","Console","1","2.000.000 K"\r\n' });
  fails(/not enough free disk space/, 'install', { free: () => 600 * 2 ** 20 });
  fails(/not a Project CARS 2 folder/, 'install', { game: DOCS });
  fails(/--stage must be/, 'install', { stage: 'B7' });
  isStock('refused installs');
  assert.ok(!fs.existsSync(path.join(STORE, 'manifest.json')));
});

test('stage A1 through install.cmd: bootfiles only, stock lists', () => {
  const r = cmdFile('install.cmd', '--stage', 'A1', '--docs', DOCS);
  assert.equal(r.code, 0, r.out);
  assert.equal(hash(at(BOOT)), hash(at(SPLASH)));
  assert.ok(!fs.existsSync(at(PHYS)));
  assert.ok(!Object.keys(snapshot(GAME)).some(k => /backfire\/.*\.bmt$/i.test(k)), 'backfire materials must be left out');
  const files = Object.entries(snapshot(GAME)).filter(([k, v]) => v !== 'folder' && !(k in START)).length;
  assert.equal(files, 1239 - 2 - 2, 'loose files'); // 601 + 638, minus 2 backfire, minus 2 that this tree ships loose
  assert.ok(!text(VLIST).includes('Drift_Test'));
  assert.match(cmdFile('install.cmd', 'status').out, /stage A1[\s\S]*1235 good, 0 changed, 0 missing[\s\S]*as installed/);
});

test('uninstall through uninstall.cmd: tree byte-identical, times included', () => {
  const r = cmdFile('uninstall.cmd', '--docs', DOCS);
  assert.equal(r.code, 0, r.out);
  isStock('after uninstall');
  assert.match(cmdFile('uninstall.cmd', '--docs', DOCS).out, /Nothing is installed/);
});

test('stage all: lists merged, files copied, saves and archives backed up', () => {
  run('install');
  const v = text(VLIST), d = text(DRIVE), t = text(TLIST);
  assert.ok(v.endsWith('VW_Polo_RX.crd\r\nvehicles\\Drift_Test\\Drift_Test.crd\r\n'));
  assert.ok(t.endsWith('\r\nTracks\\Drift_Pad\\@Drift_Pad.trd\r\n'));
  assert.match(d, /\r\nRECORD RWD_DRIFT_90 l_driveline\r\n\tname "DRIFT_TEST"\r\n\tcontents \S+\r\n\tdl:minhz\t3000\r\n\r\nEND\r\n$/);
  const own = '\r\nRECORD Drift_Pad scanned_track\r\n\tname "Drift_Pad"\r\n\r\nEND\r\n'; assert.ok(text(FFB).endsWith(own));
  const stock = require(path.join(MOD, 'tools/bff.js')).open(original(PHYS)), lst = stock.read(stock.entries.find(e => /ffb_specialize\.rg$/i.test(e.name))).toString('latin1'); stock.close();
  assert.equal(text(FFB).slice(0, -own.length), lst.slice(0, lst.lastIndexOf('END') - 2), 'the stock text is unchanged');
  assert.ok(!/[^\r]\n/.test(v + d + t + text(FFB)), 'only CRLF line ends');
  assert.equal(text('Pakfiles/TRACKS/Drift_Pad.bff'), 'track archive');
  assert.match(out, /archives are missing for Drift_Test \(Drift_Test\.bff, Drift_Test_Cockpit\.bff\), Drift_Pad \(SPR_Drift_Pad\.bff, .*Drift_Pad_Physics\.bff\)\./);
  assert.doesNotMatch(out, /in no list/);
  const man = JSON.parse(fs.readFileSync(path.join(STORE, 'manifest.json')));
  same(SAVES0, snapshot(path.join(STORE, 'saves', man.saves)), 'saves backup');
  for (const a of [BOOT, PHYS]) assert.equal(hash(path.join(STORE, 'archives', man.archives[a].stock.slice(0, 12), path.basename(a))), hash(original(a)));
  for (const [p, f] of Object.entries(man.files)) assert.equal(hash(at(p)), f.sha[0]);
  const listed = new Set([...Object.keys(START), ...Object.keys(man.files), ...man.dirs].map(s => s.toLowerCase()));
  for (const k of Object.keys(snapshot(GAME))) assert.ok(listed.has(k.toLowerCase()), 'not in the manifest: ' + k);
});

test('reinstall writes only what changed, keeps the backup, removes dropped files', () => {
  run('install');
  const b = snapshot(path.join(STORE, 'archives')), s = snapshot(path.join(STORE, 'saves'));
  write(path.join(MOD, CAR), '<crd two/>');
  fs.rmSync(path.join(BUILD, 'cars/vehicles/physics/chassis/drift_test.cdfbin'));
  write(path.join(BUILD, 'cars/vehicles/physics/engine/drift_test.edfbin'), 'engine');
  const done = steps('install').filter(x => x.startsWith('rename ') && !x.includes('_DriftMod'));
  assert.equal(done.length, 2, done.join('\n'));
  assert.equal(text('vehicles/Drift_Test/Drift_Test.crd'), '<crd two/>');
  assert.ok(!fs.existsSync(at('vehicles/physics/chassis/drift_test.cdfbin')));
  same(b, snapshot(path.join(STORE, 'archives')), 'archive backup'); same(s, snapshot(path.join(STORE, 'saves')), 'saves backup');
  run('install', { stage: 'A1' }); // going back a stage drops cars and tracks
  assert.ok(!fs.existsSync(at('vehicles/Drift_Test')) && !text(VLIST).includes('Drift_Test'));
  run('uninstall'); isStock('after reinstalls');
});

test('a track that the new build no longer has goes out completely, the new one comes in', () => {
  run('install');
  for (const p of ['tracks/tracks/Drift_Pad', 'tracks/Pakfiles/TRACKS/Drift_Pad.bff']) fs.rmSync(path.join(BUILD, p), { recursive: true });
  write(path.join(BUILD, 'tracks/tracks/Drift_New/Drift_New.trd'), '<trd new/>'); write(path.join(BUILD, 'tracks/Pakfiles/TRACKS/Drift_New.bff'), 'new archive');
  write(path.join(BUILD, 'lists/tracklist.add.txt'), 'Tracks\\Drift_New\\@Drift_New.trd\n'); fs.rmSync(path.join(BUILD, 'lists/ffb_specialize.add.txt'));
  assert.match(run('install', { dryRun: true }), / 2 to remove/); assert.match(run('install'), / 2 to remove/);
  assert.ok(!Object.keys(snapshot(GAME)).some(k => /drift_pad/i.test(k)), 'files or folders of the old track'); assert.ok(!/Drift_Pad/.test(text(TLIST) + text(FFB)));
  assert.ok(text(TLIST).endsWith('\r\nTracks\\Drift_New\\@Drift_New.trd\r\n')); assert.equal(text('Pakfiles/TRACKS/Drift_New.bff'), 'new archive');
  assert.match(run('status'), / 0 changed, 0 missing/); run('uninstall'); isStock('after the change of tracks');
});

test('sound banks of our own go loose into Audio and come out again, a missing one is named', () => {
  run('uninstall'); // the test before this one may have left the mod in
  const bank = 'Audio/Cars/engine/Drift_Test.bank', ai = 'Audio/Cars/engine/AI/Drift_Test_AI.bank', stock = 'Audio/Cars/engine/Stock_Car.bank', before = snapshot(GAME), names = () => /sound banks are missing for [^\n]*/.exec(out)?.[0];
  const csdbin = (...banks) => write(path.join(BUILD, 'cars/vehicles/Drift_Test/drift_test.csdbin'), banks.map(b => b.slice(0, -5) + '\0').join(''));
  write(at(stock), 'stock bank'); fs.mkdirSync(at('Audio/Cars/engine/AI')); const withStock = snapshot(GAME); // the game has these folders already
  try {
    csdbin(bank, ai, stock); run('install', { dryRun: true }); assert.match(names(), /drift_test\.csdbin \(Audio\/Cars\/engine\/Drift_Test\.bank, Audio\/Cars\/engine\/AI\/Drift_Test_AI\.bank\)/);
    for (const b of [bank, ai]) write(path.join(BUILD, 'cars', b.toLowerCase()), 'our ' + b); // the car builder writes lower-case names
    run('install'); assert.equal(names(), undefined); assert.equal(text(bank), 'our ' + bank); assert.equal(text(ai), 'our ' + ai);
    fs.rmSync(at(ai)); assert.match(run('status'), / 1 missing\n\s+audio\/cars\/engine\/ai\/drift_test_ai\.bank/); run('install'); assert.equal(text(ai), 'our ' + ai); // found, and put back by the next install
    fs.rmSync(path.join(BUILD, 'cars/audio/cars/engine/ai'), { recursive: true }); run('install'); assert.match(names(), /\(Audio\/Cars\/engine\/AI\/Drift_Test_AI\.bank\)/); assert.ok(!fs.existsSync(at(ai)) && fs.existsSync(at(bank))); // dropped by the build: goes out, and is not counted as still there
    write(path.join(BUILD, 'cars', stock), 'our own stock car'); fails(/are not ours and would be overwritten[\s\S]*Stock_Car/, 'install'); fs.rmSync(path.join(BUILD, 'cars', stock));
    run('uninstall'); same(withStock, snapshot(GAME), 'after uninstall');
  } finally { run('uninstall'); fs.rmSync(at('Audio'), { recursive: true }); }
  same(before, snapshot(GAME), 'the test itself');
});

test('an error at any point of an install rolls back by itself', () => {
  firstTime();
  const total = steps('install').length;
  const points = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 40, 41, total >> 1, total - 6, total - 5, total - 4, total - 3, total - 2, total - 1, total];
  for (const n of points) {
    let i = 0; firstTime();
    fails(/simulated/, 'install', { step: s => { if (++i === n) throw new Error('simulated failure at ' + s); } });
    isStock(`error at step ${n} of ${total}`);
    assert.ok(!fs.existsSync(path.join(STORE, 'manifest.json')));
  }
  console.log(`      ${points.length} failure points out of ${total} steps`);
});

test('a killed install is undone by uninstall, and by the next install', () => {
  firstTime();
  const total = steps('install').length;
  for (const n of [1, 2, 3, 4, 9, 10, 11, 12, 13, 14, 15, total >> 2, total - 6, total - 5, total - 4, total - 3, total - 2, total - 1, total]) {
    firstTime(); killAt(n, 'install');
    if (n > total - 2) assert.match(run('status'), /Installed:.* 0 changed, 0 missing/s); // only the copy of the finished manifest was not written yet
    else if (fs.existsSync(path.join(STORE, 'manifest.json'))) { assert.match(run('status'), /INTERRUPTED/); fails(/interrupted/, 'install', { dryRun: true }); }
    run('uninstall'); isStock(`killed at step ${n} of ${total}`);
  }
  killAt(total >> 1, 'install');
  assert.notDeepEqual(Object.keys(START), Object.keys(snapshot(GAME)), 'the kill should have left files behind');
  assert.match(run('install'), /interrupted[\s\S]*Installed and checked/);
  assert.match(run('status'), / 0 changed, 0 missing/);
});

test('a killed reinstall and a killed uninstall both end at stock', () => {
  run('install');
  write(path.join(MOD, CAR), '<crd three/>');
  killAt(4, 'install'); run('uninstall'); isStock('killed reinstall');
  run('install');
  const total = steps('uninstall').length;
  for (const n of [1, 2, 3, 4, 5, 6, total >> 1, total]) { run('install'); killAt(n, 'uninstall'); run('uninstall'); isStock(`uninstall killed at step ${n} of ${total}`); }
});

test('a file changed by the user is kept, reported and never overwritten silently', () => {
  run('install');
  const mine = text(VLIST) + 'edited by hand\r\n'; write(at(VLIST), mine);
  fails(/changed by hand/, 'install'); assert.equal(text(VLIST), mine); assert.ok(!fs.existsSync(at(PHYS)), 'still installed');
  assert.match(run('uninstall'), /changed after the install:\s+vehicles\/vehiclelist\.lst/);
  assert.equal(text(VLIST), mine);
  const extra = Object.keys(snapshot(GAME)).filter(k => !(k in START)); assert.deepEqual(extra, ['Vehicles/vehiclelist.lst']);
  assert.match(run('status'), /left from an earlier install/);
  fails(/changed by hand/, 'install');
  assert.match(run('install', { replaceEdited: true }), /Moved a changed file/);
  const kept = Object.keys(snapshot(path.join(STORE, 'edited'))).find(k => k.endsWith('vehiclelist.lst'));
  assert.equal(fs.readFileSync(path.join(STORE, 'edited', kept), 'latin1'), mine);
  run('uninstall'); isStock('after replace-edited');
});

test('files the user adds in our folders survive; our folder goes once it is empty', () => {
  run('install'); write(at('tracks/my notes.txt'), 'hello');
  assert.match(run('uninstall'), /hold other files:\s+tracks/);
  assert.equal(text('tracks/my notes.txt'), 'hello');
  run('install'); run('uninstall'); assert.equal(text('tracks/my notes.txt'), 'hello');
  fs.rmSync(at('tracks/my notes.txt')); run('uninstall'); isStock('after the note was deleted');
});

test('a stock loose file is never overwritten', () => {
  write(at('GUI/background_generic.dds'), 'someone else made this');
  fails(/not ours and would be overwritten:\s+gui\/background_generic\.dds/, 'install');
  fs.rmSync(at('GUI/background_generic.dds'));
  write(at('Vehicles/Drift_Test/Drift_Test.crd'), 'stock car'); fails(/not ours/, 'install'); fs.rmSync(at('Vehicles/Drift_Test'), { recursive: true });
  isStock('after refusals');
});

test('foreign or damaged archives are refused', () => {
  fs.copyFileSync(at(SPLASH), at(BOOT)); // what another bootfiles pack leaves behind
  fails(/not the stock ones/, 'install');
  fs.copyFileSync(original(BOOT), at(BOOT));
  const b = fs.readFileSync(at(PHYS)), bad = Buffer.from(b), t = fs.statSync(at(PHYS)), pak = require(path.join(MOD, 'tools/bff.js')).open(at(PHYS));
  bad[pak.entries[100].pos + 5] ^= 1; pak.close(); // inside a file: the gaps between files are not covered by any check
  fs.writeFileSync(at(PHYS), bad); fails(/CRC mismatch/, 'install');
  fs.writeFileSync(at(PHYS), b); fs.utimesSync(at(PHYS), t.atime, t.mtime);
  isStock('after refusals');
});

test('a damaged backup stops the uninstall before it removes anything, and is replaced on a stock game', () => {
  run('install');
  const dir = path.join(STORE, 'archives'), f = path.join(dir, Object.keys(snapshot(dir)).find(k => k.endsWith('PHYSICSPERSISTENT.bff'))), good = fs.readFileSync(f), t = fs.statSync(f);
  fs.writeFileSync(f, 'broken'); const before = snapshot(GAME);
  fails(/missing or damaged[\s\S]*Nothing was removed/, 'uninstall'); fails(/missing or damaged/, 'install'); assert.match(run('status'), /MISSING OR DAMAGED/);
  same(before, snapshot(GAME), 'tree');
  fs.writeFileSync(f, good); fs.utimesSync(f, t.atime, t.mtime); run('uninstall'); isStock('after repair');
  fs.writeFileSync(f, 'broken'); run('install'); assert.equal(hash(f), hash(original(PHYS)));
  run('uninstall'); isStock('second round');
});

test('a lost or damaged manifest: the copy takes over, and without both nothing is claimed', () => {
  const files = ['manifest.json', 'manifest.copy.json'].map(f => path.join(STORE, f));
  for (const damage of [f => fs.rmSync(f), f => fs.writeFileSync(f, ''), f => fs.writeFileSync(f, '{"state":"inst'), f => fs.writeFileSync(f, '{}')]) {
    run('install', { stage: 'A1' }); damage(files[0]);
    assert.match(run('status'), /Using its copy[\s\S]*1235 good, 0 changed, 0 missing/); run('uninstall'); isStock('undone with the copy');
  }
  run('install', { stage: 'A1' }); const good = fs.readFileSync(files[0]);
  for (const f of files) fs.writeFileSync(f, '{'); fails(/installed files is damaged[\s\S]*Good copies[\s\S]*BOOTFLOW\.bff[\s\S]*PHYSICSPERSISTENT\.bff/, 'uninstall');
  for (const f of files) fs.rmSync(f); fails(/no list of installed files[\s\S]*Good copies/, 'uninstall'); assert.match(run('status'), /missing or replaced/);
  fs.renameSync(STORE, STORE + ' gone'); fails(/no copy in the backup folder[\s\S]*Recycle Bin/, 'uninstall'); fs.rmSync(STORE, { recursive: true, force: true }); fs.renameSync(STORE + ' gone', STORE);
  fs.writeFileSync(files[0], good); run('uninstall'); isStock('with the manifest back');
  fs.writeFileSync(path.join(STORE, 'leftovers.json'), '{'); run('install', { stage: 'A1' }); run('uninstall'); isStock('damaged leftovers.json');
});

test('read-only files do not stop an install or uninstall, and the flag comes back on the archives', () => {
  const readOnly = f => !(fs.statSync(f).mode & 0o200);
  for (const a of [BOOT, PHYS]) fs.chmodSync(at(a), 0o444);
  run('install'); for (const f of [at(VLIST), path.join(STORE, 'manifest.json')]) fs.chmodSync(f, 0o444);
  write(path.join(BUILD, 'lists/vehiclelist.add.txt'), ''); run('install'); assert.ok(!text(VLIST).includes('Drift_Test'));
  fs.chmodSync(path.join(STORE, 'manifest.json'), 0o444); run('uninstall'); isStock('after uninstall');
  for (const a of [BOOT, PHYS]) { assert.ok(readOnly(at(a)), a + ' was read-only before'); fs.chmodSync(at(a), 0o666); }
 
});

test('a file held open by another program: install rolls back, uninstall can be repeated', () => {
  const nap = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms), flag = path.join(ROOT, 'held.txt'), q = f => "'" + f.replace(/'/g, "''") + "'";
  const held = (rel, fn) => { // node itself always shares its files, so PowerShell has to hold them
    const p = spawn('powershell', ['-NoProfile', '-Command', `$f = [IO.File]::Open(${q(at(rel))}, 'Open', 'Read', 'Read'); Set-Content -LiteralPath ${q(flag)} 1; Start-Sleep 120`], { stdio: 'ignore' });
    for (let i = 0; !fs.existsSync(flag); i++) { assert.ok(i < 300, 'the file could not be held'); nap(100); }
    try { fn(); } finally { p.kill(); nap(500); fs.rmSync(flag); }
  };
  for (const a of [BOOT, PHYS]) held(a, () => { fails(/have this file open[\s\S]*back to stock/, 'install', { stage: 'A1' }); isStock(a + ' held during install'); });
  run('install', { stage: 'A1' });
  held(VLIST, () => { fails(/have this file open/, 'uninstall'); const r = cmdFile('uninstall.cmd', '--docs', DOCS); assert.notEqual(r.code, 0); assert.match(r.out, /have this file open[\s\S]*half put back/); for (const a of [BOOT, PHYS]) assert.equal(hash(at(a)), hash(original(a)), 'the archives come back first'); });
  run('uninstall'); isStock('uninstall repeated');
});

test('uninstall works without BOOTSPLASH.bff', () => {
  run('install', { stage: 'A1' }); fs.renameSync(at(SPLASH), at(SPLASH) + '.away'); run('uninstall');
  fs.renameSync(at(SPLASH) + '.away', at(SPLASH)); isStock('after uninstall');
});

test('an archive swapped by something else is moved aside, not lost', () => {
  run('install'); write(at(PHYS), 'from another tool');
  fails(/changed by something else/, 'install'); run('uninstall'); isStock('after uninstall');
  assert.ok(Object.keys(snapshot(path.join(STORE, 'edited'))).some(k => k.endsWith('PHYSICSPERSISTENT.bff')));
});

test('bad builds are refused with nothing changed', () => {
  const lists = path.join(BUILD, 'lists');
  const bad = (re, change) => { makeBuild(); change(); fails(re, 'install'); isStock(String(re)); };
  bad(/exists already/, () => fs.appendFileSync(path.join(lists, 'driveline.add.txt'), 'RECORD RWD_DRIFT_91 l_driveline\n\tname "Ford_Mustang_RTR_FD"\n\tcontents X\n'));
  bad(/exists already/, () => fs.appendFileSync(path.join(lists, 'driveline.add.txt'), 'RECORD RWD_DRIFT_91 l_driveline\n\tname "drift_test"\n\tcontents X\n'));
  // A car may bring a driveline group with a clutch of its own, once
  const clutch = 'RECORDGROUP DRIFTMOD_GROUP_X_3600Nm\n\twheel_FR_GT3\n\nRECORD DRIFTMOD_CLUTCH_X_3600Nm l_clutch\n\tclutch:torque 3600\n';
  makeBuild(); fs.appendFileSync(path.join(lists, 'driveline.add.txt'), '\n' + clutch); run('install'); assert.match(text(DRIVE), /\r\nRECORDGROUP DRIFTMOD_GROUP_X_3600Nm\r\n\twheel_FR_GT3\r\n\r\nRECORD DRIFTMOD_CLUTCH_X_3600Nm l_clutch\r\n/); run('uninstall'); isStock('own clutch');
  bad(/DRIFTMOD_GROUP_X_3600Nm" exists already/, () => fs.appendFileSync(path.join(lists, 'driveline.add.txt'), '\n' + clutch + '\n' + clutch));
  bad(/expected only l_driveline/, () => fs.appendFileSync(path.join(lists, 'driveline.add.txt'), '\nRECORD clutch_OTHER l_clutch\n\tclutch:torque 9\n'));
  bad(/without END/, () => fs.appendFileSync(path.join(lists, 'driveline.add.txt'), 'END\n'));
  bad(/ffb_specialize: "Brands_Hatch_GP" exists already/, () => fs.appendFileSync(path.join(lists, 'ffb_specialize.add.txt'), 'RECORD X scanned_track\n\tname "Brands_Hatch_GP"\n'));
  bad(/expected only scanned_track/, () => fs.appendFileSync(path.join(lists, 'ffb_specialize.add.txt'), 'RECORD X known_device\n\tname "X"\n'));
  bad(/not in the build/, () => fs.rmSync(path.join(MOD, CAR)));
  bad(/listed twice/, () => fs.appendFileSync(path.join(lists, 'vehiclelist.add.txt'), 'vehicles\\Ford_Mustang_RTR_FD\\Ford_Mustang_RTR_FD.crd\n'));
  bad(/does not look like/, () => write(path.join(lists, 'vehiclelist.add.txt'), 'Drift_Test.crd'));
  bad(/never installed/, () => write(path.join(BUILD, 'cars/vehicles/steam_api64.dll'), 'x'));
  bad(/not inside a game folder/, () => write(path.join(BUILD, 'cars/readme.txt'), 'x'));
  bad(/add\.txt only/, () => write(path.join(BUILD, 'cars', VLIST), 'x'));
  bad(/build\/ holds nothing/, () => fs.rmSync(BUILD, { recursive: true }));
 
});

test('a build may use one folder per car, and stock data it changes is reported', () => {
  fs.renameSync(path.join(BUILD, 'cars/vehicles'), path.join(BUILD, 'moving')); write(path.join(BUILD, 'cars/Drift_Test/x'), ''); fs.rmSync(path.join(BUILD, 'cars/Drift_Test/x'));
  fs.renameSync(path.join(BUILD, 'moving'), path.join(BUILD, 'cars/Drift_Test/vehicles'));
  write(path.join(BUILD, 'tracks/tracks/fuji/fuji.trd'), 'tweaked');
  assert.match(run('install'), /changes stock data in 1 file\(s\): tracks\/fuji\/fuji\.trd/);
  assert.equal(text('vehicles/Drift_Test/Drift_Test.crd'), '<crd one/>'); assert.equal(text('tracks/fuji/fuji.trd'), 'tweaked');
  fs.rmSync(path.join(BUILD, 'lists/tracklist.add.txt')); assert.match(run('install'), /in no list, so the game will not show it: tracks\/Drift_Pad\/Drift_Pad\.trd\./);
  run('uninstall'); isStock('after uninstall');
});

test('menu pictures replace the ones in build/cars, and follow the stage', () => {
  const pic = 'GUI/VehicleImages/VehicleImages_Drift_Test/Drift_Test_livery_51.dds';
  write(path.join(BUILD, 'cars', pic), 'donor picture'); write(path.join(BUILD, 'menu/cars', pic), 'drift picture');
  write(path.join(BUILD, 'menu/tracks/GUI/TrackLogos/Drift_Pad.dds'), 'logo'); write(path.join(BUILD, 'menu/preview/x.png'), 'not for the game');
  run('install', { stage: 'cars' });
  assert.equal(text(pic), 'drift picture'); assert.ok(!fs.existsSync(at('GUI/TrackLogos')) && !text(TLIST).includes('Drift_Pad') && !text(FFB).includes('Drift_Pad') && !fs.existsSync(at('tracks/Drift_Pad')));
  run('install'); assert.equal(text('GUI/TrackLogos/Drift_Pad.dds'), 'logo');
  assert.ok(!Object.keys(snapshot(GAME)).some(k => k.endsWith('x.png')));
  run('uninstall'); isStock('after uninstall');
});

test('saved games: untouched by default, restored on request with the current ones copied first', () => {
  run('install');
  write(path.join(SAVES, 'graphicsconfigdx11.xml'), 'newer'); write(path.join(SAVES, 'new setup.xml'), 'made later');
  const newer = snapshot(SAVES); run('uninstall'); same(newer, snapshot(SAVES), 'saves after a normal uninstall');
  run('install'); run('uninstall'); // a second set, because the saves changed
  const sets = fs.readdirSync(path.join(STORE, 'saves')).filter(n => n.endsWith('.json')).sort(); assert.equal(sets.length, 2, sets.join());
  run('uninstall', { restoreSaves: true }); same(newer, snapshot(SAVES), 'the newest set equals the current saves');
  fs.rmSync(path.join(STORE, 'saves', sets[1])); run('install'); write(path.join(SAVES, 'later.xml'), 'x');
  const now = snapshot(SAVES); run('uninstall', { restoreSaves: true }); same(newer, snapshot(SAVES), 'back to the set from before the install');
  const copy = fs.readdirSync(path.join(STORE, 'saves')).find(n => n.endsWith('-before-restore')); same(now, snapshot(path.join(STORE, 'saves', copy)), 'copy made before the restore');
  isStock('game tree');
});

test('--game with another folder keeps its own backup set', () => {
  const other = path.join(ROOT, 'second copy'); fs.mkdirSync(path.join(other, 'Pakfiles'), { recursive: true });
  for (const f of ['pCARS2.exe', BOOT, PHYS, SPLASH]) fs.copyFileSync(at(f), path.join(other, f));
  const before = snapshot(other); run('install', { game: other }); isStock('the first game');
  assert.ok(!fs.existsSync(path.join(STORE, 'manifest.json')) && fs.readdirSync(STORE).some(n => n.startsWith('other-')));
  assert.match(run('status', { game: other }), /Installed:/); run('uninstall', { game: other }); same(before, snapshot(other), 'second copy');
});

test('the live process list and the Documents lookup work on this PC', () => {
  const o = { dryRun: true, processes: undefined, docs: undefined, free: undefined };
  assert.match(run('install', o), /Saved games:|no saved-game folder/);
  const list = spawnSync('tasklist', ['/FO', 'CSV', '/NH'], { encoding: 'latin1' }).stdout;
  assert.match(list, /^"node\.exe"/im, 'the same pattern as for pCARS2.exe finds a program that is running');
});

console.log(`\n${passed} passed, ${failed} failed. ${failed ? 'The test tree was kept: ' + ROOT : ''}`);
if (!passed && !failed) console.log("No test has that pattern in its name"); // a mistyped pattern must not look like a pass
if (failed || !passed) process.exitCode = 1;
