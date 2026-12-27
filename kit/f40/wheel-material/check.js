// Checks our own wheel textures and materials. Reads only.
//   node --no-warnings --experimental-ffi kit/f40/wheel-material/check.js
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert/strict'), bmt = require('./bmt.js'), dds = require('./dds.js'), A = require('./apply.js'), M = require('../../../tools/mesh.js'), wheels = require('../parts/wheels.js'), { open, GAME } = require('../../../tools/bff.js');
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
const pic = {}; for (const t of A.TEXTURES) {
  const b = fs.readFileSync(A.files('livery')[t.ours]), old = all(path.join(ROOT, 'extracted/Ferrari_F40_LM'), /\.dds$/i).find(f => lc(f).endsWith('\\' + t.stock)), p = pic[t.ours.match(/wheel_(\w+)/)[1]] = dds.read(b);
  assert.equal(p.mips, Math.log2(Math.max(p.w, p.h)) + 1); dds.read(b, p.mips - 1); if (old) { const s = fs.readFileSync(old); for (const at of [0, 4, 8, 76, 80, 84, 108]) assert.equal(b.readUInt32LE(at), s.readUInt32LE(at), `${t.ours}: header differs from stock at ${at}`); }
  console.log(`${t.ours}: ${p.w} x ${p.h} ${p.kind}, ${p.mips} levels${old ? ', header like stock' : ', no stock file at hand to compare'}`);
}

// 4. The meshes with these textures: each piece lands on its own part of the sheet, and with way 2 every material they name is ours and exists.
const look = (p, u, v) => { const x = Math.min(p.w - 1, Math.floor(u * p.w)), y = Math.min(p.h - 1, Math.floor(v * p.h)); return [...p.px.subarray(4 * (y * p.w + x), 4 * (y * p.w + x) + 4)]; };
let seen = {}; for (const detail of ['near', 'far']) for (const p of [...wheels.build({ stance, detail, finish: 'own' }), ...wheels.buildBlur({ stance, detail, finish: 'own' })]) {
  if (/TIRE/.test(p.slot)) continue; const uv = p.streams.uvw0, c = p.finish; seen[c] = (seen[c] || 0) + 1;
  for (let i = 0; i < uv.length; i += 3) for (const s of ['spec', 'blur_spec']) { const [r, g, b] = look(pic[s], uv[i], uv[i + 1]), gold = r > 180 && r - b > 100, bright = b > 190 && r - b < 12; assert(/gold|fan/.test(c) ? gold : c === 'polish' ? bright : !gold, `${p.name}: ${c} lands on ${[r, g, b]} at ${uv.slice(i, i + 2)}`); }
}
console.log('pieces on the right spots:', JSON.stringify(seen)); let meshes = 0;
for (const detail of ['near', 'far']) for (const [k, list] of Object.entries(Object.groupBy([...wheels.build({ stance, detail, finish: 'own' }), ...wheels.buildBlur({ stance, detail, finish: 'own' })].filter(p => !/TIRE/.test(p.slot)), p => p.slot))) {
  const m = M.parse(M.write(list, { name: 'DRIFT_F40_' + k })), w = M.parse(M.build(A.ownMaterials(m))); meshes++; assert.equal(new Set(w.materials.map(t => t.path)).size, w.materials.length); assert.equal(w.vertexCount, m.vertexCount);
  for (const t of m.materials) assert(/\\FERRARI_F40LM_WHEEL(_ALPHA)?\.mtx$/.test(t.path)); for (const t of w.materials) assert(A.files('material')[lc(t.path).replace(/\.mtx$/, '.bmt')], t.path);
}
console.log(`${meshes} wheel meshes written with our textures, read back, and pointed at our materials`);

// 5. The livery file: five lines more in each livery, the white wheels of livery 56 gone, nothing else touched, and doing it twice changes nothing.
for (const f of all(path.join(ROOT, 'extracted/Ferrari_F40_LM/vehicles'), /\.rcf$/i)) {
  const old = fs.readFileSync(f, 'latin1'), now = A.liveryText(old), n = (old.match(/<CONDITION LIVERY="/g) || []).length, line = /drift_f40_wheel_|ferrari_f40lm_wheel_(diff|spec|blur|white)/i, rest = t => t.split(/\r?\n/).filter(l => !line.test(l)).join('\n');
  assert.equal((now.match(/drift_f40_wheel_/g) || []).length, 5 * n); assert(!/wheel_white/i.test(now)); assert.equal(rest(now), rest(old)); assert.equal(A.liveryText(now), now); console.log(`${path.basename(f)}: ${n} liveries, ${5 * n} lines`);
}
console.log('all passed');
