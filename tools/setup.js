// Everything between a fresh copy of this folder and a game that is ready to drive. setup.cmd starts it, see docs/another-pc.md.
//   node --no-warnings --experimental-ffi tools/setup.js              asks for the graphics, then builds, installs, makes the desktop icon
//   ... --graphics yes|no    no question        --build-only    stops before the game folder is touched
//   ... --jobs 4             so many steps at the same time     --again    builds everything new, even if nothing changed
//   ... --docs <folder> --desktop <folder>      other places for the saved games and the icon (for tests)
// Each step keeps a log in build/setup/. A finished step is not repeated, so after a stop one simply starts it again.
'use strict';
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto'), zlib = require('node:zlib'), { spawn, spawnSync, execFileSync } = require('node:child_process'), { parseArgs } = require('node:util');
const MOD = path.join(__dirname, '..'), GAME = path.join(MOD, '..'), WORK = path.join(MOD, 'build', 'setup'), STATE = path.join(WORK, 'state.json');
const sha = b => crypto.createHash('sha256').update(b).digest('hex'), shaOf = f => sha(fs.readFileSync(f)), at = r => path.join(GAME, r);
class Stop extends Error {} // a message for the player, no stack

// The two archives the installer replaces. A build must start from the game's own ones.
const STOCK = { 'BOOTFLOW.bff': 'f081ad5dd3501dd2ddc0c000da3fefbf91ba9092947cfc0c9722e84962d03ab2', 'PHYSICSPERSISTENT.bff': '905e6ef0350e7c142e59d89137cfbb6dadd653affbfc42b5f39161411c03e48f' };
function original(name) {
  const here = at('Pakfiles/' + name), kept = path.join(MOD, 'backup', 'archives', STOCK[name].slice(0, 12), name);
  for (const f of [here, kept]) if (fs.existsSync(f) && shaOf(f) === STOCK[name]) return f;
  throw new Stop(`Pakfiles\\${name} is not the original file of game version 7.1.0.1.1108.\nEither the game has another version, or another mod has changed it. In Steam: right-click the game, Properties, Installed Files,\n"Verify integrity of game files". Then start setup.cmd again.`);
}
const cars = () => fs.readdirSync(path.join(MOD, 'cars')).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(MOD, 'cars', f), 'utf8')));

function check() {
  if (!fs.existsSync(at('pCARS2AVX.exe'))) throw new Stop('This folder must lie inside the game folder, next to pCARS2AVX.exe. setup.cmd puts it there by itself.');
  if (/pCARS2/i.test(execFileSync('tasklist', ['/FI', 'IMAGENAME eq pCARS2*', '/FO', 'CSV', '/NH'], { encoding: 'utf8', windowsHide: true }))) throw new Stop('The game is running. Close it and start setup.cmd again.');
  Object.keys(STOCK).forEach(original);
  const need = [...new Set(cars().flatMap(c => [c.donor, ...Object.values(c.physicsFrom || {})]))], gone = need.filter(n => !fs.existsSync(at(`Pakfiles/Vehicles/${n}.bff`)));
  if (gone.length) throw new Stop(`These cars of the game are missing here, and our cars are built from them:\n  ${gone.join('\n  ')}\nThey belong to the game or to its add-ons (DLC). Install them, then start setup.cmd again.`);
  const s = fs.statfsSync(MOD), free = s.bavail * s.bsize / 1e9; if (free < 12) throw new Stop(`Only ${free.toFixed(0)} GB are free on this drive. The setup needs 12.`);
}

// name, command, what must be done before, words for the player
const N = (...a) => ['node', '--no-warnings', '--experimental-ffi', ...a], unpack = (bff, to = bff) => N('tools/bff.js', 'extract', `Pakfiles/${bff}.bff`, `extracted/${path.basename(to)}`);
const STEPS = [
  ['unpack-boot', () => N('tools/bff.js', 'extract', original('BOOTFLOW.bff'), 'extracted/BOOTFLOW'), [], 'Reading the game files'],
  ['unpack-physics', () => N('tools/bff.js', 'extract', original('PHYSICSPERSISTENT.bff'), 'extracted/PHYSICSPERSISTENT'), [], 'Reading the physics'],
  ...['PHYSICSMENU', 'PHYSICSBOOTFLOW', 'Vehicles/Ferrari_F40_LM', 'Vehicles/Ferrari_F40_LM_Livery'].map(b => ['unpack-' + path.basename(b).toLowerCase(), () => unpack(b), [], 'Reading ' + path.basename(b)]),
  ['f40-textures', () => N('kit/f40/wheel-material/make-textures.js'), ['unpack-ferrari_f40_lm'], 'F40: wheel pictures'],
  ['f40-body', () => N('kit/f40/build-kit.js'), ['f40-textures', 'unpack-physicsmenu', 'unpack-physics'], 'F40: body kit'],
  ['f40-paint', () => N('tools/livery.js'), ['f40-body', 'unpack-ferrari_f40_lm_livery'], 'F40: paint jobs'],
  ['rx7-textures', () => N('kit/rx7/textures/make-textures.js'), ['f40-textures'], 'RX-7: pictures'],
  ['rx7-paint', () => N('kit/rx7/paint/make.js'), [], 'RX-7: paint'],
  ['rx7-body', () => N('kit/rx7/build-body.js'), ['rx7-textures', 'rx7-paint'], 'RX-7: body'],
  ['delorean-textures', () => N('kit/delorean/textures/make-textures.js'), ['f40-textures'], 'DeLorean: pictures'],
  ['delorean-paint', () => N('kit/delorean/paint/make.js'), [], 'DeLorean: paint'],
  ['delorean-body', () => N('kit/delorean/build-body.js'), ['delorean-textures', 'delorean-paint'], 'DeLorean: body'],
  ['supra', () => N('kit/street/build.js', 'supra'), ['delorean-textures'], 'Tidebreaker'],
  ['eclipse', () => N('kit/street/build.js', 'eclipse'), ['delorean-textures'], 'Static'],
  ['orange', () => N('kit/film/build.js', 'orange'), ['delorean-textures'], 'Orange Supra'],
  ['green', () => N('kit/film/build.js', 'green'), ['delorean-textures'], 'Green Eclipse'],
  ['boss', () => N('kit/boss/build.js'), ['delorean-textures'], 'Mustang Boss 427'],
  ['ram', () => N('kit/ram/build.js', 'Drift_Ram3500'), ['delorean-textures'], 'RAM 3500'],
  ['ram2026', () => N('kit/ram/build.js', 'Drift_Ram2026'), ['delorean-textures'], 'RAM 2026'],
  ['cars', () => N('tools/build-cars.js'), ['unpack-boot', 'unpack-physicsbootflow', 'f40-paint', 'rx7-body', 'delorean-body', 'supra', 'eclipse', 'orange', 'green', 'boss', 'ram', 'ram2026'], 'All sixteen cars with physics and engine sounds'],
  ['tracks', () => N('tools/track-build.js'), ['unpack-boot', 'unpack-physics'], 'Three drift courses'],
  ['yard', () => N('tools/map-build.js', 'Drift_Yard', '--list'), ['tracks'], 'Drift Yard'],
  ['menu-cars', () => N('tools/menu-assets.js', 'cars'), ['cars'], 'Menu pictures of the cars'],
  ['menu-tracks', () => N('tools/menu-assets.js', 'tracks'), ['yard', 'menu-cars'], 'Menu pictures of the tracks'],
  ['smoke-pictures', () => N('visuals/fx/smoke-art.js', '--out', 'build/fx'), [], 'Tyre smoke'],
  ['mark-pictures', () => N('visuals/fx/mark-art.js', '--out', 'build/fx'), [], 'Tyre marks'],
  ['smoke', () => N('visuals/fx/build.js'), ['smoke-pictures', 'mark-pictures', 'unpack-boot'], 'Smoke and marks for the game'],
  ['look', () => N('visuals/build.js', 'look', 'tarmac', 'wet'), ['unpack-boot'], 'Light, tarmac and wet road'],
  ['test-menu', () => N('tools/menu-assets.js', 'check'), ['menu-tracks'], 'Check: menu pictures'],
  ['test-cars', () => N('tools/test-tune.js'), ['menu-tracks'], 'Check: all cars'],
  ['test-yard', () => N('tools/map-check.js', 'Drift_Yard'), ['yard'], 'Check: Drift Yard'],
];

// The game drives without these. If one fails, it is left out and the setup goes on.
const EXTRA = new Set(['smoke-pictures', 'mark-pictures', 'smoke', 'look']);

// A changed source file makes every step run again. Simple, and never wrong.
function sourceKey() {
  const h = crypto.createHash('sha256'), skip = /(^|\/)(dds|preview|out)(\/|$)|\.(dds|log|md|tmp)$/;
  const walk = d => { for (const e of fs.readdirSync(path.join(MOD, d), { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) { const r = d + '/' + e.name; if (skip.test(r)) continue; if (e.isDirectory()) walk(r); else h.update(r).update(fs.readFileSync(path.join(MOD, r))); } };
  ['cars', 'kit', 'maps', 'tracks', 'tools', 'visuals'].forEach(walk); return h.digest('hex');
}
const minutes = ms => ms < 90e3 ? `${Math.round(ms / 1000)} s` : `${(ms / 60e3).toFixed(1)} min`;
function start(name, cmd) {
  return new Promise(ok => { const t = Date.now(), log = path.join(WORK, name + '.log'), out = fs.openSync(log, 'w');
    const p = spawn(cmd[0] === 'node' ? process.execPath : cmd[0], cmd.slice(1), { cwd: MOD, windowsHide: true, stdio: ['ignore', out, out] });
    p.on('error', e => { fs.writeSync(out, String(e)); }); p.on('close', code => { fs.closeSync(out); ok({ code, ms: Date.now() - t, log }); }); });
}
async function build(jobs, again) {
  fs.mkdirSync(WORK, { recursive: true }); const key = sourceKey(); let state = {}; try { state = JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch {} if (again || state.key !== key) state = { key, done: {} };
  const save = () => fs.writeFileSync(STATE, JSON.stringify(state, null, 1)), left = STEPS.filter(([n]) => !state.done[n]), running = new Map(); let count = STEPS.length - left.length, bad = null; const out = new Set(); save();
  if (count) console.log(`  ${count} of ${STEPS.length} steps were finished before.`);
  while (left.length || running.size) {
    while (!bad && running.size < jobs) { const i = left.findIndex(([, , after]) => after.every(a => state.done[a])); if (i < 0) break; const [n, cmd, , words] = left.splice(i, 1)[0]; running.set(n, start(n, cmd()).then(r => ({ n, words, ...r }))); }
    if (!running.size) break; const r = await Promise.race(running.values()); running.delete(r.n);
    if (r.code && EXTRA.has(r.n)) { out.add(r.n); for (let i; (i = left.findIndex(([, , after]) => after.some(a => out.has(a)))) >= 0;) out.add(left.splice(i, 1)[0][0]); console.log(`  LEFT OUT ${r.words}`); }
    else if (r.code) { bad ??= r; console.log(`  FAILED   ${r.words}`); } else { state.done[r.n] = r.ms; save(); console.log(`  ${String(++count).padStart(2)} of ${STEPS.length}  ${r.words} (${minutes(r.ms)})`); }
  }
  if (bad) throw new Stop(`The step "${bad.words}" failed. Nothing in the game was changed.\nIts last lines:\n${fs.readFileSync(bad.log, 'utf8').trim().split(/\r?\n/).slice(-8).map(l => '  ' + l.slice(0, 220)).join('\n')}\nThe whole text: ${bad.log}`);
  return out;
}

// ReShade and the free effects come from their makers, each file is compared with the fingerprint of the one we tested. Their licences do not let us pass them on.
async function graphics() {
  const { reshade, files } = JSON.parse(fs.readFileSync(path.join(MOD, 'visuals', 'reshade', 'downloads.json'), 'utf8')), to = path.join(MOD, 'build', 'reshade'), good = (f, h) => fs.existsSync(f) && shaOf(f) === h;
  const get = async url => { for (let i = 0; ; i++) try { const r = await fetch(url, { signal: AbortSignal.timeout(60e3) }); if (!r.ok) throw new Error(`${r.status} from ${url}`); return Buffer.from(await r.arrayBuffer()); } catch (e) { if (i === 2) throw e; await new Promise(r => setTimeout(r, 1500)); } };
  const put = (f, b, h) => { if (sha(b) !== h) throw new Error(`${path.basename(f)} is not the file we tested`); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); };
  const dll = path.join(to, 'ReShade64.dll'); if (!good(dll, reshade.sha256)) put(dll, fromZip(await get(reshade.url), 'ReShade64.dll'), reshade.sha256);
  const left = files.filter(f => !good(path.join(to, f.to), f.sha256)); await Promise.all(Array.from({ length: 6 }, async () => { for (let f; (f = left.shift());) put(path.join(to, f.to), await get(`https://raw.githubusercontent.com/${f.repo}/${f.commit}/${f.path.split('/').map(encodeURIComponent).join('/')}`), f.sha256); }));
}
// One file out of a zip, or out of a program with a zip at its end, as the setup of ReShade is
function fromZip(b, name) {
  const end = b.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1')); if (end < 0) throw new Error('no zip inside'); const size = b.readUInt32LE(end + 12), dir = end - size, base = dir - b.readUInt32LE(end + 16);
  for (let p = dir; p < end;) { const n = b.readUInt16LE(p + 28), next = p + 46 + n + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
    if (b.toString('utf8', p + 46, p + 46 + n) === name) { const h = base + b.readUInt32LE(p + 42), from = h + 30 + b.readUInt16LE(h + 26) + b.readUInt16LE(h + 28), part = b.subarray(from, from + b.readUInt32LE(p + 20)); return b.readUInt16LE(p + 10) ? zlib.inflateRawSync(part) : Buffer.from(part); } p = next; }
  throw new Error(`${name} is not in the zip`);
}

const run = (words, ...cmd) => { const r = spawnSync(process.execPath, ['--no-warnings', '--experimental-ffi', ...cmd], { cwd: MOD, encoding: 'utf8', windowsHide: true, maxBuffer: 1 << 26 }), text = (r.stdout + r.stderr).trim(); fs.writeFileSync(path.join(WORK, words.replace(/\W+/g, '-') + '.log'), text); if (r.status) throw new Error(`${words}: ${text.split(/\r?\n/).slice(-6).join('\n')}`); return text; };

async function main() {
  const text = { type: 'string' }, flag = { type: 'boolean' }, { values: o } = parseArgs({ options: { graphics: text, 'build-only': flag, jobs: text, again: flag, docs: text, desktop: text } }), t = Date.now();
  console.log('Drift mod for Project CARS 2: setup\n'); check();
  let extra = o.graphics === 'yes'; if (!o.graphics && !o['build-only']) { console.log('Better graphics? Adds ReShade and free effects, 20 MB from the pages of their makers. Good with a strong graphics card.\nThe cars, tracks and smoke come in both cases.'); extra = spawnSync('choice', ['/c', 'YN', '/t', '60', '/d', 'Y', '/m', 'Better graphics (yes by itself after one minute)'], { stdio: 'inherit' }).status !== 2; console.log(''); }
  const jobs = Math.max(1, +o.jobs || Math.min(os.availableParallelism() - 1, Math.floor(os.totalmem() / 3.5e9), 8));
  console.log(`Building everything from the files of your game, ${jobs} steps at a time. You can leave the PC alone. If it stops, start setup.cmd again.`); const missing = await build(jobs, o.again);
  if (o['build-only']) { console.log(`\nBuilt in ${minutes(Date.now() - t)}. Nothing was installed.`); return; }
  console.log('\nInstalling'); check(); const notes = [];
  run('install', 'tools/install.js', 'install', '--stage', 'all', ...(o.docs ? ['--docs', o.docs] : [])); console.log('  Cars and tracks are in the game and checked');
  for (const p of ['look', 'smoke', 'tarmac', 'wet']) if (!missing.has(p === 'smoke' ? 'smoke' : 'look')) try { run('patch ' + p, 'visuals/patch.js', 'on', p); } catch (e) { notes.push(e.message); } console.log('  Smoke, tyre marks and light'); if (missing.size) notes.push(`Left out, the rest works: ${STEPS.filter(s => missing.has(s[0])).map(s => s[3]).join(', ')}. The logs are in build\\setup.`);
  if (extra) try { await graphics(); run('reshade', 'tools/reshade.js', 'install'); console.log('  Better graphics'); } catch (e) { notes.push('The better graphics are left out, everything else works: ' + e.message); }
  const s = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(MOD, 'tools', 'play-shortcut.ps1'), ...(o.desktop ? ['-Folder', o.desktop] : [])], { encoding: 'utf8', windowsHide: true }); if (s.status) notes.push('No desktop icon: ' + (s.stderr || s.stdout).trim().slice(0, 300)); else console.log('  Desktop icon "PCARS2 Drift"');
  for (const n of notes) console.log('\nNOTE: ' + n);
  console.log(`\nREADY after ${minutes(Date.now() - t)}. Start the game with the desktop icon "PCARS2 Drift".\nThen: Quick Play, Private Testing, car class "Drift", track "Drift Yard".`);
}
module.exports = { graphics, STEPS };
if (require.main === module) main().catch(e => { console.error('\n' + (e instanceof Stop ? e.message : e.stack)); process.exitCode = 1; });
