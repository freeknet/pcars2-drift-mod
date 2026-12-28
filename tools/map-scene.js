// Reader and writer for .sgb64 scene files (what a track shows and where). Layout and proof: docs/own-map.md
//   read(buffer)              { objects, tree, rest }     every text, matrix and box as plain values
//   write({ objects, tree, rest })   the same back. All 449 stock files come back byte for byte
//   arrange(objects)          makes the box tree for objects of our own; each needs `box`
//   object(...), lod(...)     new records; move(record, ...) puts a copy of a stock record (tree, lamp, light) somewhere else
'use strict';
const IDENTITY = () => ({ pos: [0, 0, 0], turn: [0, 0, 0, 1], scale: 1, parent: -1 });
const F = Math.fround;

function read(b) {
  if (b.toString('latin1', 0, 4) !== ' BGS' || b.readUInt32LE(4) !== 0x10000001) throw new Error('not a .sgb64 scene');
  const u32 = o => b.readUInt32LE(o), f32 = (o, n) => Array.from({ length: n }, (_, i) => b.readFloatLE(o + 4 * i)), text = o => o ? b.toString('latin1', o, b.indexOf(0, o)) : null;
  const part = {}; let p = 16; const names = [];
  while (p < b.length) { const t = b.toString('latin1', p, p + 4).split('').reverse().join(''), n = u32(p + 4); part[t] = { from: p, to: p + n }; names.push(t); p += n; }
  // Box tree: a node is a box, how many objects are below it, how many hang on it directly, and the way to the next node.
  const boxes = (q, end) => {
    const out = [];
    while (q < end) {
      const node = { box: [f32(q, 3), f32(q + 12, 3)], leaves: [], nodes: [] }, total = b.readUInt16LE(q + 24), own = b.readUInt16LE(q + 26), size = Math.abs(b.readInt32LE(q + 28)); let at = q + 32;
      for (let i = 0; i < own; i++, at += 80) node.leaves.push({ sphere: f32(at + 16, 4), box: [f32(at + 32, 3), f32(at + 44, 3)], object: u32(at + 64) });
      node.nodes = boxes(at, q + size); node.total = total; out.push(node); q += size;
    }
    return out;
  };
  const matrix = o => ({ pos: f32(o, 3), turn: f32(o + 12, 4), scale: b.readFloatLE(o + 28), parent: b.readInt32LE(o + 32) });
  const node = (o, root) => {
    const n = { type: text(u32(o)), name: text(u32(o + 4)), file: text(u32(o + 8)), count: u32(o + 12), sphere: f32(o + 16, 4) };
    if (n.type === 'LIGHT') return Object.assign(n, { matrix: u32(o + 32), texture: text(u32(o + 36)), bits: u32(o + 40), values: f32(o + 44, 17) });
    if (n.type === 'OBJECT') { n.matrix = u32(o + 32); n.flags = u32(o + 36); if (root) n.at = matrix(o + 40); return n; }
    n.matrix = b[o + 32]; const m = b[o + 34], k = b[o + 35]; let q = o + 36; n.matrices = []; n.children = [];
    for (let i = 0; i < m; i++, q += 36) n.matrices.push(matrix(q));
    if (n.type === 'LOD2') { n.distances = []; for (let i = 0; i < k; i++, q += 8) n.distances.push(f32(q, 2)); }
    for (let i = 0; i < k; i++, q += 8) n.children.push(node(u32(q), false));
    return n;
  };
  const objects = []; p = part.SUMM.from + 12;
  for (let i = u32(part.SUMM.from + 8); i--; p += u32(p)) objects.push({ id: u32(p + 4), kind: text(u32(p + 8)), vhf: text(u32(p + 12)), group: u32(p + 20), instanced: u32(p + 24), extra: b.readFloatLE(p + 28), node: node(p + 32, true) });
  // The parts after the texts are kept as they are. NODE and OCCL are not needed and only make sense in their own file.
  return { objects, tree: boxes(part.FLAT.from + 12, part.FLAT.to)[0], parts: names, rest: b.subarray(part.STR1.to) };
}

const EMPTY_REST = ['LCCO', ' DNE', '2RTS'].map(t => Buffer.from(t + '\x0c\0\0\0\0\0\0\0', 'latin1'));
function write({ objects, tree, rest }) {
  if (objects.length > 65535) throw new Error('too many objects');
  const head = Buffer.alloc(16); head.write(' BGS', 0, 'latin1'); head.writeUInt32LE(0x10000001, 4); head.writeUInt32LE(3, 8);
  const words = (...a) => { const b = Buffer.alloc(4 * a.length); a.forEach((v, i) => b.writeUInt32LE(v >>> 0, 4 * i)); return b; }, floats = a => { const b = Buffer.alloc(4 * a.length); a.forEach((v, i) => b.writeFloatLE(v, 4 * i)); return b; };
  // A stock root sometimes counts a few objects more than it has. The number is kept so that stock files come back the same.
  const count = n => n.leaves.length + n.nodes.reduce((s, c) => s + count(c), 0);
  const boxes = (n, last) => {
    const kids = n.nodes.map((c, i) => boxes(c, i === n.nodes.length - 1)), leaves = n.leaves.map(l => Buffer.concat([Buffer.alloc(16), floats([...l.sphere, ...l.box[0], ...l.box[1]]), words(0, 0, l.object, 0, 0, 0)]));
    const size = 32 + 80 * leaves.length + kids.reduce((s, k) => s + k.length, 0), h = Buffer.concat([floats([...n.box[0], ...n.box[1]]), Buffer.alloc(8)]);
    h.writeUInt16LE(n.total ?? count(n), 24); h.writeUInt16LE(n.leaves.length, 26); h.writeInt32LE(last ? -size : size, 28);
    return Buffer.concat([h, ...leaves, ...kids]);
  };
  const flat = boxes(tree, true), flatSize = 12 + flat.length, start = 16 + flatSize + 12; // where the first record will stand
  // Records name texts and each other by place in the file, so sizes come first, then the bytes.
  const sizeOf = (n, root) => n.type === 'LIGHT' ? 112 : n.type === 'OBJECT' ? root ? 80 : 44 : 36 + 36 * n.matrices.length + (n.distances ? 8 * n.children.length : 0) + 8 * n.children.length + n.children.reduce((s, c) => s + sizeOf(c, false), 0);
  const total = objects.reduce((s, o) => s + 32 + sizeOf(o.node, true), 0), textStart = start + total + 12, texts = new Map(); let textSize = 0;
  const text = s => { if (s === null || s === undefined) return 0; if (!texts.has(s)) { texts.set(s, textStart + textSize); textSize += s.length + 1; } return texts.get(s); };
  const matrix = m => Buffer.concat([floats([...m.pos, ...m.turn, m.scale]), words(m.parent)]);
  const node = (n, at, root) => {
    const h = Buffer.concat([words(text(n.type), text(n.name), text(n.file), n.count), floats(n.sphere)]);
    if (n.type === 'LIGHT') return Buffer.concat([h, words(n.matrix, text(n.texture), n.bits), floats(n.values)]);
    if (n.type === 'OBJECT') return Buffer.concat([h, words(n.matrix, n.flags), ...(root ? [matrix(n.at)] : []), words(0)]);
    const k = n.children.length, fixed = 36 + 36 * n.matrices.length + (n.distances ? 8 * k : 0) + 8 * k, kids = [], places = []; let q = at + fixed;
    for (const c of n.children) { places.push(q, 0); q += sizeOf(c, false); }
    n.children.forEach((c, i) => kids.push(node(c, places[2 * i], false)));
    return Buffer.concat([h, Buffer.from([n.matrix, 0, n.matrices.length, k]), ...n.matrices.map(matrix), ...(n.distances || []).map(floats), words(...places), ...kids]);
  };
  let at = start; const records = objects.map(o => {
    const size = 32 + sizeOf(o.node, true), h = Buffer.concat([words(size, o.id, ...[text(o.vhf), text(o.kind)].reverse(), 0, o.group, o.instanced), floats([o.extra])]), out = Buffer.concat([h, node(o.node, at + 32, true)]);
    if (out.length !== size) throw new Error(`${o.node.name}: record is ${out.length} bytes, planned ${size}`); at += size; return out;
  });
  const strings = Buffer.from([...texts.keys()].map(s => s + '\0').join(''), 'latin1'), pad = Buffer.alloc(-strings.length & 3), tag = (t, size, n) => Buffer.concat([Buffer.from(t.split('').reverse().join(''), 'latin1'), words(size, n)]);
  return Buffer.concat([head, tag('FLAT', flatSize, 1), flat, tag('SUMM', 12 + total, objects.length), ...records, tag('STR1', 12 + strings.length + pad.length, texts.size), strings, pad, ...(rest ? [rest] : EMPTY_REST)]);
}

// ---- making scenes ----------------------------------------------------------------------------------------------
const FLAGS = { far: 1, noCull: 4, castsShadow: 1 << 4, receivesShadow: 1 << 5, inEnvMap: 1 << 6, highDetail: 1 << 9, terrain: 1 << 19, inReflection: 1 << 20, hideSpring: 1 << 23, hideSummer: 1 << 24, hideAutumn: 1 << 25, hideWinter: 1 << 26, hideSnow: 1 << 27, notInStaticEnvMap: 2 ** 31 };
const flags = names => names.reduce((s, n) => { if (!(n in FLAGS)) throw new Error('no object flag ' + n); return s + FLAGS[n]; }, 0);
const turnY = a => [0, Math.sin(a / 2), 0, Math.cos(a / 2)]; // forward (0,0,1) goes to (sin a, 0, cos a)
const spin = ([x, y, z, w], v) => { const t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
const toWorld = (m, v) => spin(m.turn, v).map((x, i) => x * m.scale + m.pos[i]);
const cornersOf = ([a, b]) => [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]]);
const boxOf = pts => [0, 1].map(s => [0, 1, 2].map(k => (s ? Math.max : Math.min)(...pts.map(p => p[k]))));

// mesh: { file, sphere: [x, y, z, r], box: [min, max] } in the mesh's own space. at: { pos, turn, scale }.
const place = at => ({ ...IDENTITY(), ...at });
const worldBox = (box, m) => boxOf(cornersOf(box).map(v => toWorld(m, v)));
function object(name, mesh, at, flagBits) {
  const m = place(at); return { id: 0, kind: '', vhf: null, group: 1, instanced: 0, extra: 0, box: worldBox(mesh.box, m), node: { type: 'OBJECT', name, file: mesh.file, count: 1, sphere: [...mesh.sphere], matrix: 255, flags: flagBits, at: m } };
}
// meshes near to far, and up to which distance in metres each one shows.
function lod(name, meshes, distances, at, flagBits) {
  const m = place(at), all = { box: boxOf(meshes.flatMap(x => x.box)), sphere: meshes[0].sphere };
  return { id: 0, kind: '', vhf: null, group: 0, instanced: 0, extra: 0, box: worldBox(all.box, m), node: { type: 'LOD2', name: name.toUpperCase() + '_LOD0', file: null, count: 0, sphere: [...all.sphere], matrix: 255, matrices: [m], distances: distances.map((d, i) => [i ? distances[i - 1] : 0, d]),
    children: meshes.map((x, i) => ({ type: 'OBJECT', name: `${name}_LOD${'ABCD'[i]}`, file: x.file, count: 1, sphere: [...x.sphere], matrix: 0, flags: flagBits })) } };
}
// A stock record (a tree, a lamp) put somewhere else. Its own matrices, meshes and flags stay.
function move(record, at) {
  const o = structuredClone(record), v = o.node.values;
  if (v) { v.splice(0, 6, ...at.pos, ...(at.turn ? spin(at.turn, v.slice(3, 6)) : v.slice(3, 6))); o.box = [at.pos.map(p => p - v[10]), at.pos.map(p => p + v[10])]; return o; } // a light reaches v[10] metres
  const m = o.node.at || o.node.matrices?.[0]; if (!m) throw new Error(o.node.name + ' cannot be moved');
  Object.assign(m, at); const [x, y, z, r] = o.node.sphere, c = toWorld(m, [x, y, z]), s = r * m.scale; o.box = [c.map(v => v - s), c.map(v => v + s)]; return o;
}
const sphereOf = o => { const n = o.node, m = n.at || n.matrices?.[0]; if (n.values) return [...n.values.slice(0, 3), 0]; return [...toWorld(m, n.sphere.slice(0, 3)), n.sphere[3] * m.scale]; };

// Numbers the objects, counts how often each .vhf stands in the scene and hangs everything into a tree of boxes.
function arrange(objects, most = 12) {
  const used = {}; objects.forEach((o, i) => { o.id = i + 1; if (o.vhf) used[o.vhf] = (used[o.vhf] || 0) + 1; });
  const recount = (n, k, top) => { n.count = n.type === 'OBJECT' ? k + 1 : k; (n.children || []).forEach(c => recount(c, k, false)); };
  for (const o of objects) if (o.vhf) { o.group = used[o.vhf]; recount(o.node, o.group, true); }
  const leaf = i => ({ sphere: sphereOf(objects[i]).map(F), box: objects[i].box, object: i });
  const node = ids => {
    const box = boxOf(ids.flatMap(i => objects[i].box)), n = { box, leaves: [], nodes: [] }; if (ids.length <= most) { n.leaves = ids.map(leaf); return n; }
    const half = [0, 1, 2].map(k => (box[0][k] + box[1][k]) / 2), wide = [box[1][0] - box[0][0], box[1][2] - box[0][2]], cells = [[], [], [], []];
    for (const i of ids) { // things as large as the area itself hang on it directly
      const b = objects[i].box, big = b[1][0] - b[0][0] > wide[0] / 2 || b[1][2] - b[0][2] > wide[1] / 2;
      if (big) n.leaves.push(leaf(i)); else cells[(b[0][0] + b[1][0] > 2 * half[0] ? 1 : 0) + (b[0][2] + b[1][2] > 2 * half[2] ? 2 : 0)].push(i);
    }
    const full = cells.filter(c => c.length); if (full.length === 1 && !n.leaves.length) { n.leaves = ids.map(leaf); return n; }
    n.nodes = full.map(node); return n;
  };
  return { objects, tree: node(objects.map((_, i) => i)) };
}

// Everything the scene wants to load, for the check that it is there.
function filesOf({ objects }) { const out = new Set(), walk = n => { if (n.file) out.add(n.file); if (n.texture && /\./.test(n.texture)) out.add(n.texture); (n.children || []).forEach(walk); }; for (const o of objects) { if (o.vhf) out.add(o.vhf); walk(o.node); } return [...out]; }

module.exports = { read, write, arrange, object, lod, move, flags, FLAGS, turnY, spin, toWorld, worldBox, boxOf, filesOf, sphereOf };

// node tools/map-scene.js <file.sgb64>      what is in a scene
if (require.main === module) {
  const s = read(require('fs').readFileSync(process.argv[2]));
  for (const o of s.objects) { const n = o.node, m = n.at || n.matrices?.[0]; console.log(o.id, n.type, n.name, n.file || o.vhf || '', m ? m.pos.map(v => v.toFixed(1)).join(',') : '', n.flags === undefined ? '' : '0x' + n.flags.toString(16)); }
}
