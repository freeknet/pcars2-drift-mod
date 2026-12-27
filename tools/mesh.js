// Reader and writer for Project CARS 2 .meb meshes. Format notes: docs/mesh-format.md
// Stock car meshes have a protected position section (type 20). It is carried as opaque bytes and never interpreted.
//   parse(buf) / build(mesh)      exact file structure, any mesh
//   toParts(mesh)                 plain-position meshes only
//   write(parts, options)         contract parts (kit/CONTRACT.md) to a .meb Buffer
//   node tools/mesh.js info <file.meb>
'use strict';
const fs = require('fs'), path = require('path');
const TABLE = path.join(__dirname, '..', 'kit', 'f40', 'materials.json');

// Bytes per vertex for each section type (the numbers are Direct3D 9 vertex types; 20 is the protected one).
const SIZE = { 0: 4, 1: 8, 2: 12, 3: 16, 4: 4, 5: 4, 20: 12 };
// Our names for [type, usage, index]. In stock files usage 4 runs along +V and usage 5 along +U.
const STREAM = {
  position: [2, 0, 0], colour: [4, 6, 0], normal: [2, 2, 0], alongV: [2, 4, 0], alongU: [2, 5, 0],
  uv0: [1, 3, 0], uvw0: [2, 3, 0], uv1: [1, 3, 1], uvw1: [2, 3, 1], uv2: [1, 3, 2], uv3: [1, 3, 3], body: [0, 3, 3],
  uv4: [1, 3, 4], uv5: [1, 3, 5], bones: [5, 8, 0], weights: [3, 1, 0],
};
const ORDER = Object.keys(STREAM), nameOf = s => ORDER.find(k => STREAM[k].every((v, i) => v === [s.type, s.usage, s.index][i]));

// ---- exact structure -------------------------------------------------------------------------------------------
function parse(b) {
  let p = 0;
  const need = n => { if (p + n > b.length) throw new Error(`file ends early at ${p}`); };
  const u32 = () => { need(4); p += 4; return b.readUInt32LE(p - 4); };
  const floats = n => { need(4 * n); const a = new Float32Array(n); Buffer.from(a.buffer).set(b.subarray(p, p + 4 * n)); p += 4 * n; return a; };
  const pad = () => { while (p & 3) if (b[p++] !== 0) throw new Error(`padding is not zero at ${p - 1}`); };
  const text = () => { const e = b.indexOf(0, p); if (e < 0) throw new Error(`text does not end at ${p}`); const s = b.toString('latin1', p, e); p = e + 1; pad(); return s; };
  if (b.length < 8 || b.toString('hex', 0, 4) !== '00000001' || b[4] > 1 || b[5] > 1 || b[6] || b[7]) throw new Error('not a .meb header');
  const m = { exterior: b[5] === 1, bones: null, streams: [], materials: [] }, skinned = b[4] === 1; p = 8;
  m.name = text(); m.vertexCount = u32(); const ns = u32(), nm = u32(); m.sphere = floats(4); m.box = floats(6);
  if (skinned) {
    const n = u32(), end = p + 4 + u32(), names = Array.from({ length: n }, () => { const e = b.indexOf(0, p), s = b.toString('latin1', p, e); p = e + 1; return s; }); pad();
    if (p !== end) throw new Error('bone names do not fill their block');
    m.bones = names.map(name => ({ name, matrix: floats(12) }));
  }
  for (let i = 0; i < ns; i++) {
    const s = { type: u32(), usage: u32(), index: u32() }, n = SIZE[s.type] * m.vertexCount;
    if (!(s.type in SIZE)) throw new Error(`unknown section type ${s.type} at ${p - 12}`);
    need(n); s.data = b.subarray(p, p + n); p += n; m.streams.push(s);
  }
  for (let i = 0; i < nm; i++) {
    const t = { path: text(), bones: null }; if (u32() !== 0) throw new Error('reserved word after material path is not zero');
    const n = u32() * 3; if (skinned) { const k = u32(); need(2 * k); t.bones = Array.from({ length: k }, () => b.readUInt16LE((p += 2) - 2)); pad(); }
    need(2 * n); t.indices = new Uint16Array(n); for (let k = 0; k < n; k++) t.indices[k] = b.readUInt16LE(p + 2 * k); p += 2 * n; pad();
    need(4); t.min = b.readUInt16LE(p); t.max = b.readUInt16LE(p + 2); p += 4; t.sphere = floats(4); t.box = floats(6); m.materials.push(t);
  }
  if (p !== b.length) throw new Error(`${b.length - p} bytes left over`);
  return m;
}

function build(m) {
  const out = [], raw = a => out.push(Buffer.from(a.buffer, a.byteOffset, a.byteLength)), u32 = (...v) => raw(Uint32Array.from(v)), zeros = n => out.push(Buffer.alloc(n));
  const text = s => { const b = Buffer.from(s + '\0', 'latin1'); out.push(b); zeros(-b.length & 3); };
  const shorts = a => { raw(Uint16Array.from(a)); zeros((a.length & 1) * 2); };
  out.push(Buffer.from([0, 0, 0, 1, m.bones ? 1 : 0, m.exterior ? 1 : 0, 0, 0])); text(m.name);
  u32(m.vertexCount, m.streams.length, m.materials.length); raw(m.sphere); raw(m.box);
  if (m.bones) { const n = m.bones.map(b => b.name).join('\0') + '\0'; u32(m.bones.length, n.length + (-n.length & 3)); text(n.slice(0, -1)); m.bones.forEach(b => raw(b.matrix)); }
  for (const s of m.streams) { if (s.data.length !== SIZE[s.type] * m.vertexCount) throw new Error(`section ${s.type}.${s.usage}.${s.index} has the wrong length`); u32(s.type, s.usage, s.index); out.push(s.data); }
  for (const t of m.materials) {
    text(t.path); u32(0, t.indices.length / 3); if (m.bones) { u32(t.bones.length); shorts(t.bones); }
    shorts(t.indices); raw(Uint16Array.of(t.min, t.max)); raw(t.sphere); raw(t.box);
  }
  return Buffer.concat(out);
}

// Section contents as numbers. Refuses the protected type.
function read(m, name) {
  const s = m.streams.find(s => nameOf(s) === name); if (!s) return null;
  if (s.type === 4 || s.type === 5) return Uint8Array.from(s.data);
  const a = new Float32Array(s.data.length / 4); Buffer.from(a.buffer).set(s.data); return a;
}
const isPlain = m => m.streams.some(s => s.usage === 0 && s.type === 2);

// ---- helpers ---------------------------------------------------------------------------------------------------
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]); return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : null; };
const at3 = (a, i) => [a[3 * i], a[3 * i + 1], a[3 * i + 2]];

// Box, and a sphere at its middle. The mesh sphere reaches the farthest vertex; the sphere of one material has the
// box's longest side as its radius. Single-precision steps, so results match stock files to the last bit nearly always.
function bounds(pos, indices) {
  const F = Math.fround, box = Float32Array.of(Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity), n = indices ? indices.length : pos.length / 3;
  for (let k = 0; k < n; k++) for (let a = 0, i = indices ? indices[k] : k; a < 3; a++) { const v = pos[3 * i + a]; if (v < box[a]) box[a] = v; if (v > box[a + 3]) box[a + 3] = v; }
  const c = [0, 1, 2].map(a => F(F(box[a] + box[a + 3]) * 0.5)); if (indices) return { box, sphere: Float32Array.of(...c, Math.max(...[0, 1, 2].map(a => F(box[a + 3] - box[a])))) };
  let r = 0; for (let i = 0; i < 3 * n; i += 3) { const [x, y, z] = [0, 1, 2].map(a => F(pos[i + a] - c[a])); r = Math.max(r, F(F(F(x * x) + F(y * y)) + F(z * z))); }
  return { box, sphere: Float32Array.of(...c, F(Math.sqrt(r))) };
}

// Unit vectors along +U and +V at every vertex, square to the normal. Any square pair where the UVs give no direction.
function directions(pos, nor, uv, indices) {
  const n = pos.length / 3, U = new Float64Array(3 * n), V = new Float64Array(3 * n), outU = new Float32Array(3 * n), outV = new Float32Array(3 * n);
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t], indices[t + 1], indices[t + 2]], e = sub(at3(pos, b), at3(pos, a)), f = sub(at3(pos, c), at3(pos, a));
    const du = uv[2 * b] - uv[2 * a], dv = uv[2 * b + 1] - uv[2 * a + 1], eu = uv[2 * c] - uv[2 * a], ev = uv[2 * c + 1] - uv[2 * a + 1], det = du * ev - eu * dv;
    if (Math.abs(det) < 1e-14) continue;
    for (let k = 0; k < 3; k++) { const x = (ev * e[k] - dv * f[k]) * Math.sign(det), y = (du * f[k] - eu * e[k]) * Math.sign(det); for (const i of [a, b, c]) { U[3 * i + k] += x; V[3 * i + k] += y; } }
  }
  for (let i = 0; i < n; i++) {
    const N = at3(nor, i), flat = v => { const d = dot(v, N); return unit([v[0] - d * N[0], v[1] - d * N[1], v[2] - d * N[2]]); };
    const v = flat(at3(V, i)) || flat(Math.abs(N[1]) < 0.9 ? [0, -1, 0] : [0, 0, 1]), s = cross(v, N), given = at3(U, i), side = dot(given, s) < 0 ? -1 : 1;
    for (let k = 0; k < 3; k++) { outV[3 * i + k] = v[k]; outU[3 * i + k] = side * s[k]; }
  }
  return { alongU: outU, alongV: outV };
}

// ---- UV recipes from kit/f40/materials.json ----------------------------------------------------------------------
function patch(uv, r) { // keep the part's own UVs, shrunk into a flat square
  const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity]; uv.forEach((v, i) => { lo[i & 1] = Math.min(lo[i & 1], v); hi[i & 1] = Math.max(hi[i & 1], v); });
  const k = Math.min(r.perMetre, r.size / Math.max(hi[0] - lo[0], hi[1] - lo[1], 1e-9)); return uv.map((v, i) => r.at[i & 1] + k * (v - (lo[i & 1] + hi[i & 1]) / 2));
}
function tile(uv, r) { // whole-tile shift keeps the numbers small, which half-precision UVs need
  const mid = [0, 1].map(a => { let lo = Infinity, hi = -Infinity; for (let i = a; i < uv.length; i += 2) { lo = Math.min(lo, uv[i]); hi = Math.max(hi, uv[i]); } return Math.round((lo + hi) / 2 * r.perMetre); });
  return uv.map((v, i) => v * r.perMetre - mid[i & 1]);
}
// Tyre UVs come from the shape. `turn` 1 or -1 is the way the picture runs round the tyre; only the game shows which is right.
// Triangles over the join get their own copy of the vertices one turn further on.
function tread(p, r) {
  const n = p.positions.length / 3, xs = p.positions.filter((_, i) => i % 3 === 0), lo = xs.reduce((a, b) => Math.min(a, b)), hi = xs.reduce((a, b) => Math.max(a, b));
  const u = i => { const a = Math.atan2(r.turn * p.positions[3 * i + 2], -p.positions[3 * i + 1]) / (2 * Math.PI); return (a < 0 ? a + 1 : a) * r.repeat; };
  const out = { positions: [...p.positions], normals: [...p.normals], uvs: [], indices: [...p.indices], from: xs.map((_, i) => i) }, extra = new Map();
  for (let i = 0; i < n; i++) out.uvs.push(u(i), 0.01 + 0.98 * (r.turn > 0 ? xs[i] - lo : hi - xs[i]) / Math.max(hi - lo, 1e-9));
  for (let t = 0; t < out.indices.length; t += 3) {
    const top = Math.max(...[0, 1, 2].map(k => out.uvs[2 * out.indices[t + k]]));
    for (let k = 0; k < 3; k++) { const i = out.indices[t + k]; if (top - out.uvs[2 * i] <= r.repeat / 2) continue;
      if (!extra.has(i)) { extra.set(i, out.from.length); out.from.push(i); out.positions.push(...at3(p.positions, i)); out.normals.push(...at3(p.normals, i)); out.uvs.push(out.uvs[2 * i] + r.repeat, out.uvs[2 * i + 1]); }
      out.indices[t + k] = extra.get(i); }
  }
  return out;
}
function sidewall(p, r) { // reads the right way round from outside on both faces
  const n = p.positions.length / 3, rad = Array.from({ length: n }, (_, i) => Math.hypot(p.positions[3 * i + 1], p.positions[3 * i + 2])), lo = rad.reduce((a, b) => Math.min(a, b)), hi = rad.reduce((a, b) => Math.max(a, b)), uvs = [], w = [];
  for (let i = 0; i < n; i++) { const [x, y, z] = at3(p.positions, i), k = (r.bead + (r.edge - r.bead) * (rad[i] - lo) / Math.max(hi - lo, 1e-9)) / (rad[i] || 1), side = x < 0 ? -1 : 1; uvs.push(0.5 + side * k * z, 0.5 - k * y); w.push(side * r.turn); }
  return { ...p, uvs, w };
}

// ---- writing contract parts --------------------------------------------------------------------------------------
// Problems worth stopping for, as plain sentences. Empty list means the part is sound.
function check(p) {
  const n = p.positions.length / 3, bad = [], say = s => bad.push(`${p.name}: ${s}`);
  if (!Number.isInteger(n) || !n) say('no vertices, or positions not in threes');
  if (n > 65535) say(`${n} vertices, the limit is 65535`);
  if (p.normals.length !== 3 * n) say('normals do not match positions'); if (p.uvs.length !== 2 * n) say('uvs do not match positions');
  if (!p.indices.length || p.indices.length % 3) say('indices are empty or not in threes');
  if (p.indices.some(i => !Number.isInteger(i) || i < 0 || i >= n)) say('an index points past the vertices');
  for (const k of ['positions', 'normals', 'uvs']) if (p[k].some(v => !Number.isFinite(v))) say(`${k} hold a value that is not a number`);
  if (bad.length) return bad;
  let wrong = 0, faces = 0;
  for (let t = 0; t < p.indices.length; t += 3) { const [a, b, c] = p.indices.slice(t, t + 3), f = cross(sub(at3(p.positions, b), at3(p.positions, a)), sub(at3(p.positions, c), at3(p.positions, a))); if (Math.hypot(...f) < 1e-12) continue; faces++; if (dot(f, at3(p.normals, a)) + dot(f, at3(p.normals, b)) + dot(f, at3(p.normals, c)) < 0) wrong++; }
  if (wrong > faces * 0.05) say(`${wrong} of ${faces} triangles face away from their normals`); // stock: about 1 in 1000
  return bad;
}

const loadTable = file => JSON.parse(fs.readFileSync(file || TABLE, 'utf8'));
// options: name (stock-style name, no extension; a *_dmg file carries the undamaged name inside), table (materials.json content),
//   skin (tyre meshes only: part => { bones: [{ name, position }], indices, weights }, four per vertex, as tyreSkin in parts/wheels.js returns),
//   exterior (default true), damage (true writes the *_dmg twin: same vertices, no materials).
// A part may carry `streams` with ready-made data, for example { colour: [r,g,b,a,...], uv1: [...] }.
function write(parts, { name, table, skin = null, exterior = true, damage = false } = {}) {
  if (!name) throw new Error('write needs a name');
  const problems = parts.flatMap(check); if (problems.length) throw new Error(problems.join('\n'));
  table = table || loadTable(); const groups = new Map();
  for (const p of parts) {
    const recipe = table.materials[p.material]; if (!recipe) throw new Error(`${p.name}: no material called ${p.material}`);
    if (!!recipe.skin !== !!skin) throw new Error(`${p.name}: ${p.material} ${recipe.skin ? 'needs' : 'cannot have'} bones, so tyres go in a mesh of their own`);
    if (!groups.has(p.material)) groups.set(p.material, { recipe, parts: [] }); groups.get(p.material).parts.push(p);
  }
  const wanted = new Set(['position', 'colour', 'normal']); for (const g of groups.values()) { g.recipe.streams.forEach(s => wanted.add(s)); g.parts.forEach(p => Object.keys(p.streams || {}).forEach(s => wanted.add(s))); }
  if (wanted.has('uvw0')) wanted.delete('uv0');
  const names = ORDER.filter(s => wanted.has(s)), data = Object.fromEntries(names.map(s => [s, []])), add = (to, from) => { for (const v of from) to.push(v); }, materials = []; let count = 0, bones = null;
  for (const { recipe, parts } of groups.values()) {
    const indices = [];
    for (const source of parts) {
      const r = recipe.uv, made = r.mode === 'tread' ? tread(source, r) : r.mode === 'sidewall' ? sidewall(source, r) : source, n = made.positions.length / 3, own = source.streams || {}, from = made.from || Array.from({ length: n }, (_, i) => i), rig = skin && skin(source);
      if (rig) { const same = bones && bones.every((b, i) => b.name === rig.bones[i].name); if (bones && !same) throw new Error(`${source.name}: parts of one tyre mesh must share the same bones`); bones = rig.bones; }
      const main = r.mode === 'patch' ? patch(made.uvs, r) : r.mode === 'tile' ? tile(made.uvs, r) : made.uvs, rest = r.restAsPatch ? patch(made.uvs, r.restAsPatch) : main;
      const normals = []; for (let i = 0; i < n; i++) { const v = at3(made.normals, i); normals.push(...(Math.abs(Math.hypot(...v) - 1) < 1e-5 ? v : unit(v) || [0, 1, 0])); }
      const dirs = wanted.has('alongV') ? directions(made.positions, normals, made.uvs, made.indices) : null;
      const uvw = () => { const a = []; for (let i = 0; i < n; i++) a.push(main[2 * i], main[2 * i + 1], made.w ? made.w[i] : recipe.w || 0); return a; };
      const light = () => { const a = []; for (let i = 0; i < n; i++) a.push(...(made.positions[3 * i] < 0 ? recipe.light.right : recipe.light.left)); return a; };
      const skins = rig && from.map(i => { // biggest weight first, empty places repeat the first bone, sum 1: as stock files have it
        const w = [0, 1, 2, 3].map(k => [rig.indices[4 * i + k], rig.weights[4 * i + k]]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]), sum = w.reduce((a, x) => a + x[1], 0);
        if (!(sum > 0) || w.some(x => !(x[0] in rig.bones))) throw new Error(`${source.name}: vertex ${i} has no valid bone`);
        return w.map(x => [x[0], x[1] / sum]);
      });
      const make = {
        position: () => made.positions, normal: () => normals, colour: () => new Uint8Array(4 * n).fill(255), alongU: () => dirs.alongU, alongV: () => dirs.alongV,
        uv0: () => main, uvw0: uvw, body: () => new Array(n).fill(0), uv4: () => recipe.light ? light() : rest,
        bones: () => skins.flatMap(s => [0, 1, 2, 3].map(k => (s[k] || s[0])[0])), weights: () => skins.flatMap(s => [0, 1, 2, 3].map(k => s[k] ? s[k][1] : 0)),
      };
      for (const s of names) {
        const size = SIZE[STREAM[s][0]] / (s === 'colour' || s === 'bones' ? 1 : 4), v = own[s] ? from.flatMap(i => Array.from(own[s].slice(size * i, size * (i + 1)))) : (make[s] || (() => rest))();
        if (v.length !== size * n) throw new Error(`${source.name}: ${s} has ${v.length} values, expected ${size * n}`); add(data[s], v);
      }
      for (const i of made.indices) indices.push(i + count); count += n;
    }
    if (count > 65535) throw new Error(`${name}: ${count} vertices in one mesh, the limit is 65535. Split it with split(parts)`);
    materials.push({ path: /[\\/]/.test(recipe.file) ? recipe.file : table.folder + recipe.file, bones: bones && bones.map((_, i) => i), indices: Uint16Array.from(indices) });
  }
  const pos = Float32Array.from(data.position), all = bounds(pos);
  for (const t of materials) { Object.assign(t, bounds(pos, t.indices)); t.min = t.indices.reduce((a, b) => Math.min(a, b)); t.max = t.indices.reduce((a, b) => Math.max(a, b)); }
  const streams = names.map(s => { const [type, usage, index] = STREAM[s], a = s === 'colour' || s === 'bones' ? Uint8Array.from(data[s]) : Float32Array.from(data[s]); return { type, usage, index, data: Buffer.from(a.buffer) }; });
  if (bones) bones = bones.map(b => ({ name: b.name, matrix: b.matrix || Float32Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1, ...b.position) }));
  return build({ name: name.toUpperCase(), exterior, bones, vertexCount: count, ...all, streams, materials: damage ? [] : materials });
}
// Groups of parts that each fit in one mesh. The biggest stock car mesh has 57,365 vertices.
function split(parts, limit = 57000) { const out = []; let n = Infinity; for (const p of parts) { const k = p.positions.length / 3; if (n + k > limit) { out.push([]); n = 0; } out.at(-1).push(p); n += k; } return out; }

// Plain-position mesh back to parts, one per material, with every other section kept in `streams`.
function toParts(m) {
  if (!isPlain(m)) throw new Error(`${m.name}: protected position section, left alone`);
  const all = Object.fromEntries(m.streams.map(s => [nameOf(s) || [s.type, s.usage, s.index].join('.'), s]));
  return m.materials.map((t, k) => {
    const ids = [...new Set(t.indices)].sort((a, b) => a - b), to = new Map(ids.map((v, i) => [v, i])), pick = name => { const s = all[name], size = SIZE[s.type], b = Buffer.alloc(size * ids.length); ids.forEach((v, i) => s.data.copy(b, i * size, v * size, (v + 1) * size)); return s.type === 4 || s.type === 5 ? Uint8Array.from(b) : new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
    const uv = all.uv0 ? pick('uv0') : all.uvw0 ? pick('uvw0').filter((_, i) => i % 3 < 2) : new Float32Array(2 * ids.length), streams = {}; for (const s of Object.keys(all)) if (!['position', 'normal'].includes(s)) streams[s] = pick(s);
    return { name: `${m.name}_${k}`, parent: 'body', material: t.path, positions: [...pick('position')], normals: [...pick('normal')], uvs: [...uv], indices: Array.from(t.indices, i => to.get(i)), streams };
  });
}

module.exports = { parse, build, read, toParts, write, split, check, bounds, directions, isPlain, loadTable, nameOf, STREAM, SIZE };

if (require.main === module) {
  const [cmd, file] = process.argv.slice(2); if (cmd !== 'info' || !file) { console.log('usage: mesh.js info <file.meb>'); process.exit(1); }
  const m = parse(fs.readFileSync(file)), f = a => [...a].map(v => v.toFixed(4)).join(' ');
  console.log(`${m.name}: ${m.vertexCount} vertices, ${m.exterior ? 'exterior' : 'interior'}, positions ${isPlain(m) ? 'plain' : 'protected (not read)'}`);
  console.log(`box ${f(m.box)}\nsphere ${f(m.sphere)}\nsections ${m.streams.map(s => nameOf(s) || (s.type === 20 ? 'protected position' : [s.type, s.usage, s.index].join('.'))).join(', ')}`);
  (m.bones || []).forEach(b => console.log(`bone ${b.name} at ${f(b.matrix.slice(9))}`));
  m.materials.forEach(t => console.log(`material ${t.path}: ${t.indices.length / 3} triangles, vertices ${t.min}-${t.max}`));
}
