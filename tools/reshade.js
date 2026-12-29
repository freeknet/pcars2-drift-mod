// Puts ReShade with its free effects into the game folder, and takes it out again.
//   node tools/reshade.js install     game closed. Files come from build/reshade (see docs/visuals.md for where they were downloaded)
//   node tools/reshade.js remove      game closed. Deletes every file that install put there, and nothing else
//   node tools/reshade.js effects     only copies our own effects again, after a change of one of them. Game running? Then jump.js --reload afterwards
//   node tools/reshade.js status      what is in place
// ReShade is one file next to the game program, dxgi.dll. Without it the game is as it was before.
'use strict';
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), { execFileSync } = require('node:child_process');
const MOD = path.join(__dirname, '..'), GAME = path.join(MOD, '..'), FROM = path.join(MOD, 'build', 'reshade'), PRESETS = path.join(MOD, 'visuals', 'reshade'), LIST = path.join(MOD, 'backup', 'reshade-files.json');
const EFFECTS = ['kit/delorean/fx/TimeJump.fx']; // our own, beside the downloaded ones
const LOOKS = ['Drift-Drive.ini', 'Drift-Photo.ini', 'Drift-Max.ini'];
const DLL = 'dxgi.dll', OWN = ['ReShade.ini', ...LOOKS, 'ReShadePreset.ini']; // ReShade writes into these by itself, so their content may differ
const WRITES = ['ReShade.log', 'ReShade.log1', 'ReShade.log2', 'ReShade.log3', 'ReShade.log4'];
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'), at = r => path.join(GAME, r);
const walk = (dir, rel = '') => fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(dir, path.join(rel, e.name)) : [path.join(rel, e.name)]);
const running = () => /pCARS2/i.test(execFileSync('tasklist', ['/FI', 'IMAGENAME eq pCARS2*', '/FO', 'CSV', '/NH'], { encoding: 'utf8', windowsHide: true }));
const load = () => { try { return JSON.parse(fs.readFileSync(LIST, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };

// ReShade.ini: where the effects are, no welcome tour, then the lines of visuals/reshade/ReShade-additions.ini
function settings() {
  const ini = { GENERAL: { EffectSearchPaths: '.\\reshade-shaders\\Shaders\\**', TextureSearchPaths: '.\\reshade-shaders\\Textures\\**', NoReloadOnInit: '0' }, OVERLAY: { TutorialProgress: '4', ShowFPS: '0', ShowClock: '0', ShowFrameTime: '0' } };
  let part; for (const l of fs.readFileSync(path.join(PRESETS, 'ReShade-additions.ini'), 'utf8').split(/\r?\n/)) {
    const h = l.match(/^\[(.+)\]$/), v = l.match(/^([^;=]+)=(.*)$/); if (h) part = ini[h[1]] ??= {}; else if (v) { if (!part) throw new Error('ReShade-additions.ini: a line before the first [part]'); part[v[1].trim()] = v[2]; }
  }
  return Object.entries(ini).map(([k, o]) => `[${k}]\r\n` + Object.entries(o).map(([a, b]) => `${a}=${b}\r\n`).join('')).join('\r\n');
}
function install() {
  if (!fs.existsSync(path.join(FROM, 'ReShade64.dll'))) throw new Error('build/reshade is empty, see docs/visuals.md');
  const old = load(); if (old) remove(true); // never two versions on top of each other
  const plan = [[DLL, path.join(FROM, 'ReShade64.dll')], ...['Shaders', 'Textures'].flatMap(k => walk(path.join(FROM, k)).map(f => [path.join('reshade-shaders', k, f), path.join(FROM, k, f)])), ...EFFECTS.map(f => [path.join('reshade-shaders', 'Shaders', path.basename(f)), path.join(MOD, f)]), ...LOOKS.map(f => [f, path.join(PRESETS, f)])];
  const taken = [...plan.map(p => p[0]), 'ReShade.ini'].filter(r => fs.existsSync(at(r))); if (taken.length) throw new Error('these files are in the game folder already and are not ours: ' + taken.slice(0, 5).join(', '));
  const text = settings(); fs.mkdirSync(path.dirname(LIST), { recursive: true });
  fs.writeFileSync(LIST, JSON.stringify({ installed: new Date().toISOString(), files: Object.fromEntries([...plan.map(([r, f]) => [r, sha(f)]), ['ReShade.ini', crypto.createHash('sha256').update(text).digest('hex')]]) }, null, 1)); // the list first: a broken copy can still be taken out
  for (const [r, f] of plan) { fs.mkdirSync(path.dirname(at(r)), { recursive: true }); fs.copyFileSync(f, at(r)); }
  fs.writeFileSync(at('ReShade.ini'), text); console.log(`ReShade is in place: ${plan.length + 1} files`);
}
function remove(quiet) {
  const l = load(); if (!l) return console.log('ReShade is not installed'); const kept = []; let n = 0; const dirs = new Set();
  for (const [r, h] of Object.entries(l.files)) { const f = at(r); if (!fs.existsSync(f)) continue; if (!OWN.includes(r) && sha(f) !== h) { kept.push(r); continue; } fs.rmSync(f); n++; for (let d = path.dirname(r); d !== '.'; d = path.dirname(d)) dirs.add(d); }
  for (const r of WRITES) if (fs.existsSync(at(r))) { fs.rmSync(at(r)); n++; }
  for (const d of [...dirs].sort((a, b) => b.length - a.length)) if (fs.existsSync(at(d)) && !fs.readdirSync(at(d)).length) fs.rmdirSync(at(d));
  if (kept.length) { l.files = Object.fromEntries(kept.map(r => [r, l.files[r]])); fs.writeFileSync(LIST, JSON.stringify(l, null, 1)); throw new Error('changed since the install, left in place: ' + kept.join(', ')); }
  fs.rmSync(LIST); if (!quiet) console.log(`ReShade is out: ${n} files deleted`);
}
function effects() { // the settings stay as the player has them
  const l = load(); if (!l) throw new Error('ReShade is not installed');
  for (const f of EFFECTS) { const r = path.join('reshade-shaders', 'Shaders', path.basename(f)); if (fs.existsSync(at(r)) && !l.files[r]) throw new Error(r + ' is there already and is not ours'); l.files[r] = sha(path.join(MOD, f)); fs.writeFileSync(LIST, JSON.stringify(l, null, 1)); fs.copyFileSync(path.join(MOD, f), at(r)); }
  console.log(`${EFFECTS.length} own effect copied`);
}
function status() {
  const l = load(); if (!l) return console.log(fs.existsSync(at(DLL)) ? 'dxgi.dll is there, but not from this tool' : 'ReShade is not installed');
  const e = Object.entries(l.files), gone = e.filter(([r]) => !fs.existsSync(at(r))), other = e.filter(([r, h]) => !OWN.includes(r) && fs.existsSync(at(r)) && sha(at(r)) !== h);
  console.log(`installed ${l.installed}, ${e.length} files, ${gone.length} missing, ${other.length} changed`); if (gone.length || other.length) process.exitCode = 1;
}
if (require.main === module) try {
  const what = process.argv[2]; if (!['install', 'remove', 'effects', 'status'].includes(what)) throw new Error('install, remove, effects or status'); if (!['status', 'effects'].includes(what) && running()) throw new Error('close the game first');
  ({ install, remove, effects, status })[what]();
} catch (e) { console.log('Stopped: ' + e.message); process.exitCode = 1; }
