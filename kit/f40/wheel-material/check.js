// Checks our own wheel textures and materials. Reads only.
//   node --no-warnings --experimental-ffi kit/f40/wheel-material/check.js
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), bmt = require('./bmt.js'), dds = require('./dds.js'), A = require('./apply.js'), L = require('./layout.js'), M = require('../../../tools/mesh.js'), wheels = require('../parts/wheels.js'), { open, GAME } = require('../../../tools/bff.js');
const ROOT = path.join(__dirname, '..', '..', '..'), stance = require('../stance.json'), lc = s => s.toLowerCase();
const all = (d, re) => fs.readdirSync(d, { recursive: true }).filter(f => re.test(f)).map(f => path.join(d, f)), stock = all(path.join(ROOT, 'extracted'), /\.bmt$/i);

// 1. The file format: every stock material rebuilds byte for byte, and changing only the texts turns one stock material exactly into another.
const read = stock.map(f => { const b = fs.readFileSync(f), m = bmt.parse(b); assert(bmt.build(m).equals(b), f + ' does not rebuild'); return { b, m }; });
let pairs = 0; const groups = Map.groupBy(read, ({ m }) => JSON.stringify([m.counts, m.attributes, m.numbers]) + m.elements.toString('hex') + m.booleans.toString('hex') + m.lookups.toString('hex'));
for (const [first, ...rest] of groups.values()) for (const other of rest) {
  if (other.b.equals(first.b)) continue; const strings = {}; let clear = true;
  first.m.strings.forEach((s, i) => { const t = other.m.strings[i]; if (s === t) return; if (strings[s] && strings[s] !== t) clear = false; strings[s] = t; });
  if (clear) { assert(bmt.edit(first.b, { strings }).equals(other.b)); pairs++; }
}
assert(pairs > 20); console.log(`materials: ${stock.length} stock files rebuilt byte for byte; ${pairs} pairs turned into each other exactly by changing texts only`);

// 2. Our two materials: same settings and shader as stock, only name and texture paths changed, and every texture they name exists.
const inGame = new Set(); let archives = 0; for (const f of all(path.join(GAME, 'Pakfiles'), /\.bff$/i)) { let a; try { a = open(f); } catch { continue; } archives++; for (const e of a.entries) if (/wheel/i.test(e.name)) inGame.add(lc(e.name)); a.close(); }
assert(archives > 2000); for (const g of Object.keys(A.files('material'))) assert(!inGame.has(g), g + ' exists in stock, and the stock file would win'); console.log(`names: ours are in none of the game's ${archives} readable archives`);
const has = game => fs.existsSync(path.join(__dirname, ...game.split('\\'))) || inGame.has(lc(game));
for (const m of A.MATERIALS) {
  const file = A.files('material')[`vehicles\\ferrari_f40_lm\\${lc(m.ours)}.bmt`], b = fs.readFileSync(file), ours = bmt.parse(b), v = bmt.view(ours), from = bmt.view(bmt.parse(fs.readFileSync(path.join(ROOT, 'extracted/Ferrari_F40_LM/vehicles/ferrari_f40_lm', lc(m.stock) + '.bmt'))));
  assert(b.equals(A.material(m)), 'run apply.js again'); assert.equal(v.name, m.ours); assert.equal(v.shader, from.shader); assert.deepEqual(v.params, from.params); assert.deepEqual(v.flags, from.flags); assert.deepEqual(Object.keys(v.textures), Object.keys(from.textures));
  for (const t of Object.values(v.textures)) assert(has(t), `${m.ours}: ${t} does not exist`); assert(!Object.values(v.textures).some(t => /ferrari_f40lm_wheel/i.test(t)));
  console.log(`${m.ours}: ${v.shader}, ${Object.keys(v.textures).length} textures, all found`);
}

// 3. The textures: same kind and header as the stock ones, all smaller levels there, and names no stock file has.
const pic = {}; for (const t of [...A.TEXTURES, ...A.TYRES]) {
  const b = fs.readFileSync(A.files('livery')[t.ours]), old = all(path.join(ROOT, 'extracted/Ferrari_F40_LM'), /\.dds$/i).find(f => lc(f).endsWith('\\' + t.stock)), p = pic[t.ours.match(/f40_(\w+)/)[1]] = dds.read(b);
  assert.equal(p.mips, Math.log2(Math.max(p.w, p.h)) + 1); dds.read(b, p.mips - 1); if (old) { const s = fs.readFileSync(old); for (const at of [0, 4, 8, 76, 80, 84, 108]) assert.equal(b.readUInt32LE(at), s.readUInt32LE(at), `${t.ours}: header differs from stock at ${at}`); }
  console.log(`${t.ours}: ${p.w} x ${p.h} ${p.kind}, ${p.mips} levels${old ? ', header like stock' : ', no stock file at hand to compare'}`);
}

// 4. The meshes with these textures: every triangle lies inside one piece of the sheet, and that piece has its colour. With way 2 every material they name is ours and exists.
const PLACE = { gold: ['face', 'back', 'gapWall', 'forkWall', 'ring', 'ring2', 'bowl', 'disc'], fan: ['disc'], polish: ['lip'], barrel: ['barrel'], nut: ['pit', 'nutSide', 'black'], steel: ['pit', 'bolt', 'steel', 'chrome'], dark: ['dark'], weight: ['weight'] };
const mean = (p, name) => { const [x, y, w, h] = L.RECT[name].map(v => v * p.w / L.SIZE), s = [0, 0, 0]; let n = 0; for (let j = Math.ceil(y); j < y + h; j += 3) for (let i = Math.ceil(x); i < x + w; i += 3, n++) for (let k = 0; k < 3; k++) s[k] += p.px[4 * (j * p.w + i) + k]; return s.map(v => Math.round(v / n)); };
for (const s of ['wheel_spec', 'wheel_blur_spec']) for (const [n, test] of [['face', ([r, , b]) => r > 200 && r - b > 80 && b > 90], ['disc', ([r, , b]) => r > 180 && r - b > 70], ['bowl', ([r, , b]) => r > 160 && r - b > 80], ['lip', ([r, , b]) => r > 200 && r - b < 30], ['barrel', ([r, , b]) => r < 170 && r - b < 20], ['dark', ([r]) => r < 40], ['chrome', ([r]) => r > 210]]) assert(test(mean(pic[s], n)), `${s}: ${n} has the colour ${mean(pic[s], n)}`);
const inside = ([x, y, w, h], u, v) => u >= x - 0.01 && u <= x + w + 0.01 && v >= y - 0.01 && v <= y + h + 0.01;
let seen = {}; for (const detail of ['near', 'far']) for (const p of [...wheels.build({ stance, detail, finish: 'own' }), ...wheels.buildBlur({ stance, detail, finish: 'own' })]) {
  if (/TIRE/.test(p.slot)) continue; const uv = p.streams.uvw0, c = p.finish; seen[c] = (seen[c] || 0) + 1; assert(PLACE[c], 'no place for ' + c);
  for (let t = 0; t < p.indices.length; t += 3) { const q = p.indices.slice(t, t + 3).map(i => [uv[3 * i] * L.SIZE, uv[3 * i + 1] * L.SIZE]); assert(PLACE[c].some(n => q.every(([u, v]) => inside(L.RECT[n], u, v))), `${p.name}: a ${c} triangle lies across ${q.map(a => a.map(Math.round))}`); }
}
{ const r = Object.entries(L.RECT); for (const [i, [n, a]] of r.entries()) for (const [m, b] of r.slice(i + 1)) assert(a[0] + a[2] + 7 < b[0] || b[0] + b[2] + 7 < a[0] || a[1] + a[3] + 7 < b[1] || b[1] + b[3] + 7 < a[1], n + ' and ' + m + ' are too close on the sheet'); for (const [n, [x, y, w, h]] of r) assert(x >= 0 && y >= 0 && x + w <= L.SIZE && y + h <= L.SIZE, n); }
console.log('pieces on the right spots:', JSON.stringify(seen)); let meshes = 0;
for (const detail of ['near', 'far']) for (const [k, list] of Object.entries(Object.groupBy([...wheels.build({ stance, detail, finish: 'own' }), ...wheels.buildBlur({ stance, detail, finish: 'own' })].filter(p => !/TIRE/.test(p.slot)), p => p.slot))) {
  const m = M.parse(M.write(list, { name: 'DRIFT_F40_' + k })), w = M.parse(M.build(A.ownMaterials(m))); meshes++; assert.equal(new Set(w.materials.map(t => t.path)).size, w.materials.length); assert.equal(w.vertexCount, m.vertexCount);
  for (const t of m.materials) assert(/\\FERRARI_F40LM_WHEEL(_ALPHA)?\.mtx$/.test(t.path)); for (const t of w.materials) assert(A.files('material')[lc(t.path).replace(/\.mtx$/, '.bmt')], t.path);
}
console.log(`${meshes} wheel meshes written with our textures, read back, and pointed at our materials`);

// 5. The livery file: ten lines of ours in each livery, the white wheels of livery 56 and the tyre brands gone, nothing else touched, and doing it twice changes nothing.
for (const f of all(path.join(ROOT, 'extracted/Ferrari_F40_LM/vehicles'), /\.rcf$/i)) {
  const old = fs.readFileSync(f, 'latin1'), now = A.liveryText(old), n = (old.match(/<CONDITION LIVERY="/g) || []).length, line = /drift_f40_(wheel|tire)_|ferrari_f40lm_wheel_(diff|spec|blur|white)|common_tire_/i, rest = t => t.split(/\r?\n/).filter(l => !line.test(l)).join('\n');
  assert.equal((now.match(/drift_f40_(wheel|tire)_/g) || []).length, 10 * n); assert(!/pirelli|michelin/i.test(now), 'a tyre brand is left'); assert(!/wheel_white/i.test(now)); assert.equal(rest(now), rest(old)); assert.equal(A.liveryText(now), now); console.log(`${path.basename(f)}: ${n} liveries, ${10 * n} lines`);
}
console.log('all passed');
