// Turns a map description (maps/<Name>.json) into shapes, props and cones. Used by tools/map-build.js, map-check.js and map-view.js.
//   lay(map, donor, stage)   { near, far, props, cones, places, loop, sectors, lines }
//     near, far   Shapes (tools/map-parts.js) of the lot and of the land round it
//     props       [{ what, at: [x, y, z], turn, size }], stock objects to put up; cones the same with `model`
// Stage A: ground only. B: everything in "scene". C: "course" as well. What the items mean: docs/own-map.md
'use strict';
const { Shapes, SURFACE, random, noise, heading, place, arc } = require('./map-parts.js');

// One maker for each kind of item. m = { near, far, props, cones, map, donor, high }, i = the item.
const MAKERS = {
  line: (m, i) => m.near.line(i.paint || 'white', i.line, i.width || 0.12, i),
  arc: (m, i) => { const full = Math.abs(i.to - i.from) >= 359.9 || i.from === undefined, P = arc(i.arc, i.r, i.from ?? 0, i.to ?? 360, Math.min(3, i.r / 6)); m.near.line(i.paint || 'white', full ? P.slice(0, -1) : P, i.width || 0.12, { dash: i.dash, closed: full && !i.dash }); },
  text: (m, i) => m.near.text(i.paint || 'white', i.text, i.at, i.turn || 0, i.size || 2, i.width, i.stretch),
  arrow: (m, i) => m.near.arrow(i.paint || 'white', i.arrow, i.turn || 0, i.length, i.width),
  // Box with slanted stripes: [x0, z0, x1, z1]
  hatch: (m, { hatch: [x0, z0, x1, z1], paint = 'yellow', width = 0.2, step = 2.5 }) => {
    const h = z1 - z0; m.near.line(paint, [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], width, { closed: true });
    for (let c = x0 - h + step; c < x1; c += step) { const a = Math.max(x0, c), b = Math.min(x1, c + h); if (b - a > 0.5) m.near.line(paint, [[a, z0 + a - c], [b, z0 + b - c]], width); }
  },
  // Bays side by side from the corner `bays`, seen looking along `turn`. double: a second row behind the first.
  bays: (m, { bays, n, turn = 0, size: [w, l] = [2.5, 5], double, number, paint = 'white', width = 0.1 }) => {
    const put = place(bays, turn), deep = double ? 2 * l : l;
    for (let k = 0; k <= n; k++) m.near.line(paint, [put([k * w, 0]), put([k * w, deep])], width);
    if (double || number === undefined) m.near.line(paint, [put([0, l]), put([n * w, l])], width);
    if (number !== undefined) for (let k = 0; k < n; k++) m.near.text(paint, String(number + k), put([(k + 0.5) * w, 0.9]), turn, 0.8, 0.09);
  },
  island: (m, i) => {
    m.near.island('concrete', 'grass', i.island, i.turn || 0, i.size);
    const put = place(i.island, i.turn || 0); for (const [what, at, turn] of i.with || []) prop(m, what, put(at), (i.turn || 0) + (turn || 0), 0.1);
  },
  // Concrete barrier along the points, with or without a wire fence behind it.
  wall: (m, i) => {
    const edge = [[-0.3, 0], [-0.3, 0.08], [-0.14, 0.33], [-0.08, 1], [0.08, 1], [0.14, 0.33], [0.3, 0.08], [0.3, 0]], closed = i.closed !== false;
    m.near.along('concrete', i.wall, edge, { closed }); m.near.barrier(i.wall, 0.5, 1, { closed });
    if (i.fence) { const [mx, mz] = [0, 1].map(k => i.wall.reduce((s, p) => s + p[k], 0) / i.wall.length), out = i.wall.map(([x, z]) => [x + Math.sign(x - mx) * i.fence, z + Math.sign(z - mz) * i.fence]);
      for (const side of [[[0, 0], [0, 1.9]], [[0, 1.9], [0, 0]]]) m.near.along('fence', out, side, { closed }); m.near.barrier(out, 0.1, 1.9, { closed, surface: SURFACE.GUARDRAILS }); }
  },
  container: (m, i) => m.near.box('metal', i.container, i.turn || 0, i.size || [2.44, 2.59, 6.06], { base: i.base || 0, faces: m.donor.containerFaces, surface: SURFACE.CEMENTWALLS }),
  prop: (m, i) => prop(m, i.prop, i.at, i.turn || 0, i.base || 0),
  cones: (m, i) => {
    const P = i.cones ? i.cones : i.row ? Array.from({ length: i.n }, (_, k) => [0, 1].map(c => i.row[0][c] + (i.row[1][c] - i.row[0][c]) * k / (i.n - 1))) : Array.from({ length: i.n }, (_, k) => { const full = i.from === undefined, [x, z] = heading(full ? 360 * k / i.n : i.from + (i.to - i.from) * k / (i.n - 1)); return [i.ring[0] + i.r * x, i.ring[1] + i.r * z]; });
    for (const at of P) m.cones.push({ model: m.donor.cones[i.colour || 'red'], at: [at[0], 0, at[1]], turn: 0 });
  },
  // Old tarmac: long joints between the paving strips, random cracks and tar patches, and faint tyre marks.
  worn: (m, { worn: { cracks = 0, patches = 0, joints, seed = 1 } }) => {
    const r = random(seed), [w, l] = m.map.size, at = () => [(r() - 0.5) * (w - 20), (r() - 0.5) * (l - 20)];
    if (joints) for (let z = -l / 2 + joints; z < l / 2 - 2; z += joints) m.near.line('crack', Array.from({ length: Math.ceil(w / 40) + 1 }, (_, k) => [-w / 2 + Math.min(w, 40 * k), z]), 0.12);
    for (let k = 0; k < cracks; k++) { let [x, z] = at(), a = r() * 360; const P = [[x, z]], n = 4 + Math.floor(r() * 14); for (let s = 0; s < n; s++) { a += (r() - 0.5) * 70; const [dx, dz] = heading(a), d = 0.8 + 1.6 * r(); x += dx * d; z += dz * d; if (Math.abs(x) > w / 2 - 2 || Math.abs(z) > l / 2 - 2) break; P.push([x, z]); } if (P.length > 2) m.near.line('crack', P, 0.06 + 0.08 * r()); }
    for (let k = 0; k < patches; k++) { const [x, z] = at(), [dx, dz] = heading(r() < 0.7 ? 90 * Math.round(r()) : r() * 180), d = 1 + 5 * r(); m.near.line('patch', [[x - dx * d, z - dz * d], [x + dx * d, z + dz * d]], 0.5 + 1.1 * r()); }
  },
  marks: (m, i) => { for (const off of [-0.75, 0.75]) m.near.line('patch', i.r ? arc(i.marks, i.r + off, i.from, i.to, 1) : i.marks.map(([x, z]) => [x, z + off]), 0.24, { y: m.donor.materials.patch.above + 0.001 }); },
  // Trees round the lot, between `trees`[0] and [1] metres outside its edge.
  trees: (m, { trees: [from, to], n, kinds, seed = 1 }) => {
    const r = random(seed), [w, l] = m.map.size.map(v => v / 2), names = Object.entries(kinds).flatMap(([k, share]) => Array(share).fill(k)), stand = [];
    for (let k = 0; k < n * 20 && stand.length < n; k++) {
      const d = from + (to - from) * r() ** 1.5, x = (2 * r() - 1) * (w + d), z = (2 * r() - 1) * (l + d); if (Math.max(Math.abs(x) - w, Math.abs(z) - l) < from) continue;
      if (stand.some(p => Math.hypot(p[0] - x, p[1] - z) < 5)) continue; stand.push([x, z]);
      prop(m, names[Math.floor(r() * names.length)], [x, z], r() * 360, m.high(x, z) - 0.1, 0.85 + 0.35 * r());
    }
  },
};

function prop(m, what, at, turn, base, size = 1) {
  const p = m.donor.props[what]; if (!p) throw new Error(`the donor has no prop called ${what}`);
  m.props.push({ what, at: [at[0], base + (p.lift || 0), at[1]], turn, size });
  if (p.post) m.near.post(at, p.post[0], base + p.post[1]);
  if (p.box) m.near.box(null, place(at, turn)(p.middle || [0, 0]), turn, p.box, { base, surface: SURFACE.CEMENTWALLS });
}

function lay(map, donor, stage = 'C') {
  const [w, l] = map.size.map(v => v / 2), near = new Shapes(donor.materials, 120), far = new Shapes(donor.materials, 1500), wide = noise(map.seed || 1);
  // Flat near the lot, then low hills, so that nobody sees where the world ends.
  const land = map.land, high = (x, z) => { const d = Math.hypot(Math.max(0, Math.abs(x) - w), Math.max(0, Math.abs(z) - l)), t = Math.min(1, Math.max(0, (d - land.flat) / (land.size - land.flat) * 1.6)); return t * t * (3 - 2 * t) * (land.hills + 0.5 * land.hills * wide(x, z, 500)); };
  const m = { near, far, props: [], cones: [], map, donor, high };
  const dark = map.ground.brightness, spread = map.ground.spread, grey = (x, z) => dark + spread * (0.6 * wide(x, z, 70) + 0.4 * wide(x + 900, z, 17));
  near.ground('tarmac', [-w, -l, w, l], 0, 5, grey); near.floor(SURFACE[map.ground.surface], [-w, -l, w, l], 0, 20);
  // Fine squares close to the lot, coarse ones further out.
  const S = land.size, G = land.grass, inner = [[-w - G, l, w + G, l + G], [-w - G, -l - G, w + G, -l], [-w - G, -l, -w, l], [w, -l, w + G, l]], W = w + G, L = l + G;
  for (const b of inner) { far.ground('grass', b, high, 20); near.floor(SURFACE.GRASS, b, 0, 20); }
  for (const b of [[-S, L, S, S], [-S, -S, S, -L], [-S, -L, -W, L], [W, -L, S, L]]) far.ground('grass', b, high, 60);
  const items = [...(stage >= 'B' ? map.scene : []), ...(stage >= 'C' ? map.course : [])];
  for (const i of items) { const kind = Object.keys(MAKERS).find(k => k in i) || (i.ring || i.row ? 'cones' : null); if (!kind) throw new Error('nothing known in ' + JSON.stringify(i)); for (const c of copies(i)) MAKERS[kind](m, c); }
  return { ...m, stage, ...start(map) };
}

// "repeat": { "n": 9, "step": [54, 0] } puts the item up n times, each one step further.
const SPOTS = new Set(['at', 'bays', 'island', 'container', 'arrow', 'arc', 'ring', 'marks']), PATHS = new Set(['line', 'wall', 'cones', 'row']);
function copies(i) {
  if (!i.repeat) return [i]; const { n, step } = i.repeat, go = (p, k) => [p[0] + step[0] * k, p[1] + step[1] * k];
  return Array.from({ length: n }, (_, k) => Object.fromEntries(Object.entries(i).map(([key, v]) => [key, key === 'number' ? v + k * i.n : key === 'hatch' ? [...go(v, k), ...go(v.slice(2), k)] : SPOTS.has(key) && !Array.isArray(v[0]) ? go(v, k) : PATHS.has(key) || SPOTS.has(key) ? v.map(p => go(p, k)) : v])));
}

// Start places in two rows, and a lap round the lot with the start line in front of the first car.
function start(map) {
  const { at, turn, gap, apart } = map.start, put = place(at, turn), h = Math.atan2(-heading(turn)[0], -heading(turn)[1]);
  const places = Array.from({ length: 24 }, (_, k) => { const [x, z] = put([k % 2 ? apart : 0, -Math.floor(k / 2) * gap - (k % 2 ? gap / 2 : 0)]); return { pos: [x, 0.05, z], ori: [0, h, 0] }; });
  const [x0, z0, x1, z1] = map.lap.box, r = map.lap.corner, P = [[x1 - r, z0], ...arc([x1 - r, z0 + r], r, 180, 90, 1), ...arc([x1 - r, z1 - r], r, 90, 0, 1), ...arc([x0 + r, z1 - r], r, 0, -90, 1), ...arc([x0 + r, z0 + r], r, -90, -180, 1), [x1 - r, z0]]; // against the clock
  const first = put([0, map.start.line]), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), fine = []; for (let i = 1; i < P.length; i++) { const n = Math.max(1, Math.round(dist(P[i], P[i - 1]) / 0.25)); for (let k = 0; k < n; k++) fine.push([0, 1].map(c => P[i - 1][c] + (P[i][c] - P[i - 1][c]) * k / n)); }
  let near = 0; fine.forEach((p, i) => { if (dist(p, first) < dist(fine[near], first)) near = i; }); const ring = [...fine.slice(near), ...fine.slice(0, near)];
  let length = 0; const far = ring.map((p, i) => { const v = length; length += dist(p, ring[(i + 1) % ring.length]); return v; }), n = Math.round(length / 5), [w, l] = map.size.map(v => v / 2);
  const point = i => { const want = length * ((i + n) % n) / n; let j = far.findIndex(v => v > want); j = (j < 0 ? ring.length : j) - 1; const p = ring[j], q = ring[(j + 1) % ring.length], s = dist(p, q), d = [(q[0] - p[0]) / s, (q[1] - p[1]) / s], right = [d[1], -d[0]], t = want - far[j], x = p[0] + d[0] * t, z = p[1] + d[1] * t;
    const free = [-1, 1].map(k => Math.min(...[[x, w, right[0] * k], [z, l, right[1] * k]].map(([v, e, g]) => Math.abs(g) < 1e-6 ? Infinity : (Math.sign(g) * e - v) / g))); return { pos: [x, 0, z], right: [right[0], 0, right[1]], dir: d, road: [6, 6], free }; };
  const loop = Array.from({ length: n }, (_, i) => point(i - 1)), mark = f => { const i = Math.round(n * f), p = point(i); return { point: i + 1, line: { pos: [p.pos[0], 2, p.pos[2]], dir: p.dir, length: 24 } }; }, [a, b, c] = [0, 0.33, 0.67].map(mark);
  return { places, loop, sectors: [b.point, c.point], lines: { start: a.line, sector1: b.line, sector2: c.line }, lap: length };
}

module.exports = { lay };
