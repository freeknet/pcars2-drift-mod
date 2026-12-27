// Collision meshes for our own maps: writes and reads the cooked PhysX 3.3.4 triangle meshes inside a track's .csm file.
//   cook(positions, indices)        one cooked mesh as a Buffer. Flat arrays, the front side is the one with cross(b-a, c-a) towards you
//   writeCsm([{ positions, indices, surface }])   a whole .csm; big meshes are cut into pieces first
//   readCsm(buffer)                 every mesh with its tree, edge flags and surface
//   raycast(mesh, from, dir, max)   walks the stored tree the way PhysX does, so a wrong tree is noticed here
// Layout and proof: docs/own-map.md
'use strict';
const PAGE = 112, FAN = 4, LEAF = 4, GROW = 5e-4, EMPTY = 0x39; // a tree page is 4 boxes and 4 pointers; boxes stand half a millimetre out
const PIECE = 4000; // triangles per mesh. Stock meshes have 2 to 16,113

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const point = (v, i) => [v[3 * i], v[3 * i + 1], v[3 * i + 2]];
const plane = (v, t) => { const a = point(v, t[0]), n = cross(sub(point(v, t[1]), a), sub(point(v, t[2]), a)), l = Math.hypot(...n) || 1; n.forEach((x, i) => { n[i] = x / l; }); return { n, d: -dot(n, a) }; };

// Points that are the same number in every coordinate become one. PhysX needs shared corners to know which edges are inner ones.
function weld(positions, indices) {
  const seen = new Map(), out = [], P = Float32Array.from(positions);
  const at = i => { const k = `${P[3 * i]},${P[3 * i + 1]},${P[3 * i + 2]}`; if (!seen.has(k)) { seen.set(k, out.length / 3); out.push(P[3 * i], P[3 * i + 1], P[3 * i + 2]); } return seen.get(k); };
  const T = []; for (let i = 0; i < indices.length; i += 3) { const t = [at(indices[i]), at(indices[i + 1]), at(indices[i + 2])]; if (new Set(t).size === 3) T.push(t); }
  return { v: Float32Array.from(out), T };
}

// One byte per triangle. Bit 3, 4, 5 = edge 01, 12, 20 can be hit: an outer edge, or a ridge sharper than cos 0.995.
// Read from stock meshes: this rule gives the stock bits on 99 % of their edges.
function edgeFlags(v, T) {
  const flags = new Uint8Array(T.length), edges = new Map(), planes = T.map(t => plane(v, t));
  T.forEach((t, i) => { for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], key = Math.min(a, b) * 0x400000 + Math.max(a, b); if (!edges.has(key)) edges.set(key, []); edges.get(key).push([i, k, t[(k + 2) % 3]]); } });
  for (const E of edges.values()) {
    const [p, q] = [planes[E[0][0]], E[1] && planes[E[1][0]]];
    const live = E.length === 1 || E.length === 2 && dot(p.n, q.n) < 0.995 && dot(p.n, point(v, E[1][2])) + p.d < 0;
    if (live) for (const [i, k] of E) flags[i] |= 8 << k;
  }
  return flags;
}

// Tree over the triangles: sort along the longest side, cut in up to four parts, until a part is small enough for a leaf.
function tree(v, T) {
  const lo = T.map(t => [0, 1, 2].map(k => Math.min(v[3 * t[0] + k], v[3 * t[1] + k], v[3 * t[2] + k]) - GROW)), hi = T.map(t => [0, 1, 2].map(k => Math.max(v[3 * t[0] + k], v[3 * t[1] + k], v[3 * t[2] + k]) + GROW));
  const box = ids => { const a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity]; for (const i of ids) for (let k = 0; k < 3; k++) { if (lo[i][k] < a[k]) a[k] = lo[i][k]; if (hi[i][k] > b[k]) b[k] = hi[i][k]; } return [a, b]; };
  const halve = ids => {
    const mid = i => k => lo[i][k] + hi[i][k], a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity];
    for (const i of ids) for (let k = 0; k < 3; k++) { const m = mid(i)(k); a[k] = Math.min(a[k], m); b[k] = Math.max(b[k], m); }
    const size = sub(b, a), k = size.indexOf(Math.max(...size)), s = [...ids].sort((p, q) => mid(p)(k) - mid(q)(k) || p - q), c = Math.ceil(ids.length / 2);
    return [s.slice(0, c), s.slice(c)];
  };
  const pages = [], order = []; let levels = 0;
  const grow = (ids, depth) => { // makes the page for a group of triangles, children after it
    const n = pages.push([]) - 1; levels = Math.max(levels, depth);
    let parts = [ids];
    while (parts.length < FAN) { const big = parts.reduce((m, p, i) => p.length > parts[m].length ? i : m, 0); if (parts[big].length <= LEAF) break; parts.splice(big, 1, ...halve(parts[big])); }
    for (const p of parts) {
      const slot = { box: box(p) }; pages[n].push(slot);
      if (p.length <= LEAF) { slot.ptr = (order.length << 5 | p.length - 1 << 1 | 1) >>> 0; order.push(...p); } else slot.ptr = grow(p, depth + 1) * PAGE;
    }
    return n;
  };
  grow(T.map((_, i) => i), 1);
  return { pages, order, levels, box: box(T.map((_, i) => i)) };
}

function cook(positions, indices) {
  let { v, T } = weld(positions, indices); if (!T.length) throw new Error('a collision mesh has no triangles');
  const t = tree(v, T), nv = v.length / 3, nt = T.length, wide = nv - 1 > 0xFFFF ? 4 : nv - 1 > 0xFF ? 2 : 1, far = nt - 1 > 0xFFFF ? 4 : nt - 1 > 0xFF ? 2 : 1;
  T = t.order.map(i => T[i]); // leaves name a run of triangles, so the triangles are stored in tree order
  const flags = edgeFlags(v, T), size = 28 + 12 * nv + 3 * nt * wide + 4 + nt * far + 8 + 64 + 24 + PAGE * t.pages.length + 28 + 4 + nt, b = Buffer.alloc(size); let p = 0;
  const u32 = x => { p = b.writeUInt32LE(x, p); }, f32 = x => { p = b.writeFloatLE(x, p); }, U32 = x => { p = b.writeUInt32BE(x >>> 0, p); }, F32 = x => { p = b.writeFloatBE(x, p); };
  p = b.write('NXS\x01MESH', 0, 'latin1'); u32(12); u32(2 | (wide === 1 ? 4 : wide === 2 ? 8 : 0)); f32(0.001); u32(nv); u32(nt);
  v.forEach(f32); for (const q of T) for (const i of q) p = b.writeUIntLE(i, p, wide);
  u32(nt - 1); for (const i of t.order) p = b.writeUIntLE(i, p, far); // which triangle it was before sorting
  p += b.write('RTRE', p, 'latin1'); U32(1); // the tree is stored with the big end first
  const [a, c] = t.box; for (const q of [a, c]) { q.forEach(F32); F32(0); } for (let i = 0; i < 4; i++) F32(1); a.forEach((x, k) => F32((c[k] - x) / 65536)); F32(0);
  [FAN, 1, t.levels, t.pages.length * FAN, t.pages.length, 0].forEach(U32);
  for (const page of t.pages) { for (let side = 0; side < 2; side++) for (let k = 0; k < 3; k++) for (let j = 0; j < FAN; j++) F32(page[j] ? page[j].box[side][k] : side ? -3.4028234663852886e38 : 3.4028234663852886e38); for (let j = 0; j < FAN; j++) U32(page[j] ? page[j].ptr : EMPTY); }
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]; v.forEach((x, i) => { min[i % 3] = Math.min(min[i % 3], x); max[i % 3] = Math.max(max[i % 3], x); });
  f32(Math.max(...min.map(Math.abs), ...max.map(Math.abs)) * 2 ** -22); [...min, ...max].forEach(f32); u32(nt); p += Buffer.from(flags).copy(b, p);
  if (p !== size) throw new Error(`cooked ${p} bytes, planned ${size}`);
  return b;
}

// Cut a triangle list along its longest side until every piece is small, like the stock files with their 13 to 160 meshes.
function pieces(positions, indices, most = PIECE) {
  if (indices.length / 3 <= most) return [indices];
  const mid = (t, k) => positions[3 * indices[t] + k] + positions[3 * indices[t + 1] + k] + positions[3 * indices[t + 2] + k], ids = []; for (let t = 0; t < indices.length; t += 3) ids.push(t);
  const size = [0, 1, 2].map(k => { let a = Infinity, b = -Infinity; for (const t of ids) { const m = mid(t, k); a = Math.min(a, m); b = Math.max(b, m); } return b - a; }), k = size.indexOf(Math.max(...size));
  ids.sort((s, t) => mid(s, k) - mid(t, k)); const half = ids.length >> 1, take = list => list.flatMap(t => [indices[t], indices[t + 1], indices[t + 2]]);
  return [...pieces(positions, take(ids.slice(0, half)), most), ...pieces(positions, take(ids.slice(half)), most)];
}
function writeCsm(meshes) {
  const out = [Buffer.from([330 & 255, 330 >> 8, 0, 0])], u32 = x => { const b = Buffer.alloc(4); b.writeUInt32LE(x); out.push(b); };
  for (const m of meshes) for (const part of pieces(m.positions, m.indices)) { const c = cook(m.positions, part); u32(c.length); out.push(c); u32(m.surface); }
  return Buffer.concat(out);
}

function readMesh(b) {
  let p = 28; const u32 = o => b.readUInt32LE(o), U32 = o => b.readUInt32BE(o), F32 = o => b.readFloatBE(o);
  if (b.toString('latin1', 0, 8) !== 'NXS\x01MESH' || u32(8) !== 12) throw new Error('not a cooked mesh of version 12');
  const f = u32(12), nv = u32(20), nt = u32(24), wide = f & 4 ? 1 : f & 8 ? 2 : 4, m = { v: new Float32Array(3 * nv), T: [], remap: [], pages: [], flags: f };
  for (let i = 0; i < 3 * nv; i++, p += 4) m.v[i] = b.readFloatLE(p);
  for (let i = 0; i < nt; i++, p += 3 * wide) m.T.push([0, 1, 2].map(k => b.readUIntLE(p + k * wide, wide)));
  if (f & 1) p += 2 * nt;
  if (f & 2) { const top = u32(p), far = top > 0xFFFF ? 4 : top > 0xFF ? 2 : 1; p += 4; for (let i = 0; i < nt; i++, p += far) m.remap.push(b.readUIntLE(p, far)); }
  if (b.toString('latin1', p, p + 4) !== 'RTRE' || U32(p + 4) !== 1) throw new Error('no tree of version 1');
  p += 8; m.treeBox = [0, 1].map(s => [0, 1, 2].map(k => F32(p + 16 * s + 4 * k))); p += 64;
  [m.fan, m.roots, m.levels, m.nodes, m.pageCount] = [0, 1, 2, 3, 4].map(i => U32(p + 4 * i)); p += 24;
  for (let i = 0; i < m.pageCount; i++, p += PAGE) m.pages.push([0, 1, 2, 3].map(j => ({ lo: [0, 1, 2].map(k => F32(p + 16 * k + 4 * j)), hi: [3, 4, 5].map(k => F32(p + 16 * k + 4 * j)), ptr: U32(p + 96 + 4 * j) })));
  m.epsilon = b.readFloatLE(p); m.box = [0, 1].map(s => [0, 1, 2].map(k => b.readFloatLE(p + 4 + 12 * s + 4 * k))); p += 28;
  const extra = u32(p); m.edges = b.subarray(p + 4, p + 4 + extra); p += 4 + extra;
  if (p !== b.length) throw new Error(`${b.length - p} bytes left over in a cooked mesh`);
  return m;
}
function readCsm(b) {
  if (b.readUInt32LE(0) !== 330) throw new Error('not a .csm of version 330');
  const out = []; let p = 4;
  while (p < b.length) { const n = b.readUInt32LE(p), m = readMesh(b.subarray(p + 4, p + 4 + n)); m.surface = b.readUInt32LE(p + 4 + n); out.push(m); p += 8 + n; }
  return out;
}

// Nearest hit along a ray, by the stored tree only. Like PhysX it sees front sides only: a floor that faces down is no floor.
function hitTriangle(m, i, o, d, max) {
  const [a, b, c] = m.T[i].map(k => point(m.v, k)), e = sub(b, a), f = sub(c, a), h = cross(d, f), det = dot(e, h); if (det < 1e-12) return null;
  const s = sub(o, a), u = dot(s, h) / det, q = cross(s, e), w = dot(d, q) / det, t = dot(f, q) / det;
  return u < -1e-6 || w < -1e-6 || u + w > 1 + 1e-6 || t < 0 || t > max ? null : { t, triangle: i };
}
function raycast(m, o, d, max = 1e4, visits = { boxes: 0, triangles: 0 }) {
  let best = null; const inv = d.map(x => 1 / (x || 1e-30)), stack = []; for (let i = 0; i < m.roots; i++) stack.push(i * PAGE);
  while (stack.length) {
    const at = stack.pop(), page = m.pages[at / PAGE]; if (!page) throw new Error('the tree points outside its pages: ' + at);
    for (const s of page) {
      visits.boxes++; let near = 0, far = best ? best.t : max;
      for (let k = 0; k < 3; k++) { const x = (s.lo[k] - o[k]) * inv[k], y = (s.hi[k] - o[k]) * inv[k]; near = Math.max(near, Math.min(x, y)); far = Math.min(far, Math.max(x, y)); }
      if (near > far || s.lo[0] > s.hi[0]) continue;
      if (!(s.ptr & 1)) { stack.push(s.ptr); continue; }
      for (let i = s.ptr >>> 5, n = (s.ptr >>> 1 & 15) + 1; n--; i++) { visits.triangles++; const h = hitTriangle(m, i, o, d, best ? best.t : max); if (h) best = h; }
    }
  }
  return best;
}
// What is wrong with a mesh, as plain sentences. Empty list = sound.
function check(m) {
  const bad = [], seen = new Uint8Array(m.T.length), used = new Uint8Array(m.pages.length); let deep = 0;
  const walk = (n, box, depth) => {
    if (!m.pages[n]) return bad.push('a tree pointer leads outside'); if (used[n]++) return bad.push('a tree page is used twice'); deep = Math.max(deep, depth);
    for (const s of m.pages[n]) {
      if (s.lo[0] > s.hi[0]) continue;
      if (box && s.lo.some((x, k) => x < box.lo[k] || s.hi[k] > box.hi[k])) bad.push('a box stands out of its parent');
      if (!(s.ptr & 1)) { walk(s.ptr / PAGE, s, depth + 1); continue; }
      for (let i = s.ptr >>> 5, c = (s.ptr >>> 1 & 15) + 1; c--; i++) { if (i >= m.T.length) { bad.push('a leaf names a triangle that is not there'); break; } seen[i]++; if (m.T[i].some(q => point(m.v, q).some((x, k) => x < s.lo[k] || x > s.hi[k]))) bad.push('a triangle stands out of its box'); }
    }
  };
  for (let i = 0; i < m.roots; i++) walk(i, null, 1);
  if (seen.some(c => c !== 1)) bad.push(`${seen.filter(c => c !== 1).length} triangles are not in exactly one leaf`);
  if (used.some(c => !c)) bad.push('a tree page is never reached'); if (deep !== m.levels) bad.push(`tree is ${deep} deep, the file says ${m.levels}`);
  if (m.T.flat().some(i => 3 * i >= m.v.length)) bad.push('a triangle names a point that is not there');
  if (m.edges.length !== m.T.length) bad.push('edge flags do not match the triangles');
  return [...new Set(bad)];
}

module.exports = { cook, writeCsm, readMesh, readCsm, raycast, check, edgeFlags, weld, pieces, plane };
