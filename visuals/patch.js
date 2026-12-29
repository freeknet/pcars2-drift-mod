// Puts our small picture archives (visuals/build.js and visuals/fx/build.js make them) into the game and takes them out again. Game closed.
//   node visuals/patch.js status
//   node visuals/patch.js on smoke [look] [tarmac] [wet]     also swaps an older build of ours for the new one
//   node visuals/patch.js off [smoke]
// paint, tone, air and look change the same weather file, so they share one place and only one of them can be in: "on air" takes "paint" out.
// look holds the three together. The single ones are for comparing.
// They only add a folder, no file of the game is changed. A file is touched only if it is one of ours: visuals/out/installed.json remembers what we put in.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
// 0000 is taken by the maps in the race display, 0009 by tools/go.js
const SLOT = { paint: '0003', tone: '0003', air: '0003', look: '0003', reflections: '0004', smoke: '0005', tarmac: '0006', wet: '0007' };
const GAME = path.resolve(__dirname, '..', '..'), OUT = path.join(__dirname, 'out'), MARK = path.join(OUT, 'installed.json');
const ours = n => path.join(OUT, n, 'Pakfiles', SLOT[n], 'patch.bff'), there = n => path.join(GAME, 'Pakfiles', SLOT[n], 'patch.bff');
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'), known = () => fs.existsSync(MARK) ? JSON.parse(fs.readFileSync(MARK, 'utf8')) : {};
const same = n => Object.keys(SLOT).filter(k => SLOT[k] === SLOT[n]);
// Which of our parts lies in the place of n: { name, old }, null for none, or an error text for a file we do not know
function inPlace(n) {
  if (!fs.existsSync(there(n))) return null; const s = sha(there(n)), k = known();
  const fresh = same(n).find(m => fs.existsSync(ours(m)) && sha(ours(m)) === s); if (fresh) return { name: fresh };
  const old = same(n).find(m => k[m] === s); return old ? { name: old, old: true } : 'another file is in its place';
}
const state = n => { const p = inPlace(n); return !p ? 'off' : typeof p === 'string' ? p : p.name === n ? 'on' + (p.old ? ', an older build' : '') : `off, ${p.name} is in this place`; };
function note(n, s) { const k = known(); for (const m of same(n)) delete k[m]; if (s) k[n] = s; fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(MARK, JSON.stringify(k, null, 1) + '\n'); }

function main([cmd = 'status', ...names]) {
  const all = Object.keys(SLOT), bad = names.find(n => !SLOT[n]); if (bad || !['on', 'off', 'status'].includes(cmd) || cmd === 'on' && !names.length) throw new Error(`usage: node visuals/patch.js status | on <part> ... | off [part ...]     parts: ${all.join(', ')}`);
  if (cmd !== 'status' && /^"pcars2(avx)?\.exe"/im.test(execFileSync('tasklist', ['/FO', 'CSV', '/NH'], { encoding: 'latin1', maxBuffer: 2 ** 26 }))) throw new Error('Project CARS 2 is running. Close it first.');
  const list = cmd === 'status' ? [] : names.length ? names : all;
  for (const n of list) { // everything is looked at before the first file moves
    if (typeof inPlace(n) === 'string') throw new Error(`${there(n)} is not ours, so it stays`);
    if (cmd === 'on') { const twin = names.find(m => m !== n && SLOT[m] === SLOT[n]); if (twin) throw new Error(`${n} and ${twin} share one place, only one of them can be in. look holds paint, tone and air together`); if (!fs.existsSync(ours(n))) throw new Error(`${n} is not built yet: visuals/README.md`); }
  }
  for (const n of list) {
    const p = inPlace(n);
    if (cmd === 'on' && !(p?.name === n && !p.old)) { fs.mkdirSync(path.dirname(there(n)), { recursive: true }); fs.copyFileSync(ours(n), there(n)); note(n, sha(there(n))); }
    if (cmd === 'off' && p && (p.name === n || !names.length)) { fs.rmSync(there(n)); note(n); if (!fs.readdirSync(path.dirname(there(n))).length) fs.rmdirSync(path.dirname(there(n))); }
  }
  for (const n of all) console.log(`${n}: ${state(n)}`);
}
module.exports = { SLOT };
if (require.main === module) try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
