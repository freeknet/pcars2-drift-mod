// Puts our small picture archives (visuals/build.js and visuals/fx/build.js make them) into the game and takes them out again. Game closed.
//   node visuals/patch.js status
//   node visuals/patch.js on smoke [colour] [reflections]     also swaps an older build of ours for the new one
//   node visuals/patch.js off [smoke]
// They only add a folder, no file of the game is changed. A file is touched only if it is one of ours: visuals/out/installed.json remembers what we put in.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
const GAME = path.resolve(__dirname, '..', '..'), SLOT = { reflections: '0004', colour: '0003', smoke: '0005' }, MARK = path.join(__dirname, 'out', 'installed.json');
const ours = n => path.join(__dirname, 'out', n, 'Pakfiles', SLOT[n], 'patch.bff'), there = n => path.join(GAME, 'Pakfiles', SLOT[n], 'patch.bff');
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'), known = () => fs.existsSync(MARK) ? JSON.parse(fs.readFileSync(MARK, 'utf8')) : {};
const state = n => { if (!fs.existsSync(there(n))) return 'off'; const s = sha(there(n)); return fs.existsSync(ours(n)) && s === sha(ours(n)) ? 'on' : known()[n] === s ? 'on, an older build' : 'another file is in its place'; };
const note = (n, s) => { const k = known(); if (s) k[n] = s; else delete k[n]; fs.mkdirSync(path.dirname(MARK), { recursive: true }); fs.writeFileSync(MARK, JSON.stringify(k, null, 1) + '\n'); };
function main([cmd = 'status', ...names]) {
  const all = Object.keys(SLOT), bad = names.find(n => !SLOT[n]); if (bad || !['on', 'off', 'status'].includes(cmd) || cmd === 'on' && !names.length) throw new Error('usage: node visuals/patch.js status | on smoke | off [smoke]');
  if (cmd !== 'status' && /^"pcars2(avx)?\.exe"/im.test(execFileSync('tasklist', ['/FO', 'CSV', '/NH'], { encoding: 'latin1', maxBuffer: 2 ** 26 }))) throw new Error('Project CARS 2 is running. Close it first.');
  for (const n of names.length ? names : all) {
    const s = state(n); if (cmd !== 'status' && s.startsWith('another')) throw new Error(`${there(n)} is not ours, so it stays`);
    if (cmd === 'on' && s !== 'on') { if (!fs.existsSync(ours(n))) throw new Error('Build it first: visuals/README.md'); fs.mkdirSync(path.dirname(there(n)), { recursive: true }); fs.copyFileSync(ours(n), there(n)); note(n, sha(there(n))); }
    if (cmd === 'off' && s !== 'off') { fs.rmSync(there(n)); note(n); if (!fs.readdirSync(path.dirname(there(n))).length) fs.rmdirSync(path.dirname(there(n))); }
  }
  for (const n of all) console.log(`${n}: ${state(n)}`);
}
try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
