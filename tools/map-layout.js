// Turns a map description (maps/<Name>.json) into shapes, props and cones. Used by tools/map-build.js, map-check.js and map-view.js.
//   lay(map, donor, stage)   { near, far, props, cones, places, loop, sectors, lines }
//     near, far   Shapes (tools/map-parts.js) of the lot and of the land round it
//     props       [{ what, at: [x, y, z], turn, size }], stock objects to put up; cones the same with `model`
// Stage A: ground only. B: everything in "scene". C: "course" as well. What the items mean: docs/own-map.md
'use strict';
const { Shapes, SURFACE, random, noise, heading, place, arc } = require('./map-parts.js'), Way = require('./map-line.js'), ART = require('./map-art.js');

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
    if (m.art) { const r = random(Math.round(bays[0] * 31 + bays[1] * 7)); for (let row = 0; row < (double ? 2 : 1); row++) for (let k = 0; k < n; k++) if (r() < 0.45) { const s = 0.7 + 1.1 * r(); m.near.decal('spots', put([(k + 0.35 + 0.3 * r()) * w, l * (row + 0.25 + 0.5 * r())]), 360 * r(), [s, s], Math.floor(4 * r()), { alpha: 110 + 130 * r() }); } } // parked cars drip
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
  // Shipping container. "colour": red, blue or green with our own pictures, the stock one has only one look. A short one shows half of the side picture.
  container: (m, i) => { const size = i.size || [2.44, 2.59, 6.06], part = ([a, b, c, d]) => size[2] < 8 ? [(a + c) / 2, b, c, d] : [a, b, c, d]; m.near.box(!m.art || !i.colour || i.colour === 'red' ? 'metal' : 'metal' + i.colour, i.container, i.turn || 0, size, { base: i.base || 0, faces: m.art ? { ...ART.BOX, side: part(ART.BOX.side), top: part(ART.BOX.top) } : m.donor.containerFaces, surface: SURFACE.CEMENTWALLS }); },
  // Lorry trailer without its lorry, 13.6 m, standing on its legs. Looks along turn, the doors are behind.
  trailer: (m, { trailer: at, turn = 0 }) => {
    if (!m.art) return; const put = place(at, turn), { side, end, black, tyre } = ART.TRAILER, dark = { side: black, end: black, top: black }, part = ([x, z], size, base, faces = dark) => m.near.box('trailer', put([x, z]), turn, size, { base, faces });
    part([0, 0], [2.55, 2.75, 13.6], 1.15, { side, end: [0.02, 0.05, 0.1, 0.45], back: end, top: [0.05, 0.1, 0.95, 0.4] }); part([0, 0], [1, 0.3, 12.6], 0.86); part([0, -6.6], [2.3, 0.14, 0.1], 0.5); for (const x of [-1, 1]) { part([0.75 * x, 4.3], [0.16, 0.9, 0.16], 0); part([0.75 * x, 4.3], [0.34, 0.05, 0.34], 0); part([1.2 * x, 1.1], [0.04, 0.4, 5.2], 0.5); for (const z of [-2.7, -4, -5.3]) m.near.wheel('trailer', at, turn, [1.04 * x, 0.5, z], 0.5, 0.36, tyre, black); }
    m.near.box(null, at, turn, [2.55, 3.9, 13.6], { surface: SURFACE.CEMENTWALLS });
  },
  // Cars left in some of the bays: `park` = corner of the bays, as in "bays". share = how many bays are taken, from = names of props.
  park: (m, { park, n, turn = 0, size: [w, l] = [2.5, 5], double, share = 0.1, from, seed = 1 }) => {
    const r = random(seed * 1000 + Math.round(park[0] + 7 * park[1])), put = place(park, turn); for (let row = 0; row < (double ? 2 : 1); row++) for (let k = 0; k < n; k++) { if (r() > share) continue; const what = from[Math.floor(r() * from.length)], at = put([(k + 0.5) * w + 0.24 * (r() - 0.5), (row + 0.5) * l + 0.5 * (r() - 0.5)]), way = turn + (r() < 0.5 ? 180 : 0) + 3 * (r() - 0.5); if (!m.props.some(p => Math.hypot(p.at[0] - at[0], p.at[2] - at[1]) < 2.4)) prop(m, what, at, way, 0); }
  },
  prop: (m, i) => prop(m, i.prop, i.at, i.turn || 0, i.base || 0),
  cones: (m, i) => {
    const P = i.cones ? i.cones : i.row ? Array.from({ length: i.n }, (_, k) => [0, 1].map(c => i.row[0][c] + (i.row[1][c] - i.row[0][c]) * k / (i.n - 1))) : Array.from({ length: i.n }, (_, k) => { const full = i.from === undefined, [x, z] = heading(full ? 360 * k / i.n : i.from + (i.to - i.from) * k / (i.n - 1)); return [i.ring[0] + i.r * x, i.ring[1] + i.r * z]; });
    for (const at of P) m.cones.push({ model: m.donor.cones[i.colour || 'red'], at: [at[0], 0, at[1]], turn: 0 });
  },
  // ---- things along the drift lap. A place is [piece of the path, share of its length, metres to the right of the line] ----
  // Three cones on each side to drive through, green on the inside of the next bend.
  gate: (m, { gate, wide = 13, inside = 'left' }) => { const p = spot(m, gate); for (const side of [-1, 1]) for (const k of [0, 1, 2]) cone(m, Way.at(m.line, p.s, side * (wide / 2 + k)), (side < 0) === (inside === 'left') ? 'green' : 'red'); },
  // Clipping point: the nose of the car should pass close to it. Five cones in a wedge that shows at the car, and a painted arc.
  clip: (m, { clip, off = 5, paint = 'yellow', length = 14 }) => { const p = spot(m, clip), side = Math.sign(p.k) || 1; for (const [a, b] of [[0, 0], [-1, 0.8], [1, 0.8], [-2, 1.6], [2, 1.6]]) cone(m, Way.at(m.line, p.s + a, side * (off + b)), 'green'); band(m, p.s - length / 2, p.s + length / 2, side * (off - 0.8), paint, 0.25); },
  // Row of cones on one side of the line. side: in or out of the bend.
  edge: (m, { edge: [a, b], side = 'out', off = 8, step = 6, colour = 'red' }) => { const p = spot(m, a), q = spot(m, b), sign = (Math.sign(Way.at(m.line, (p.s + q.s) / 2).k) || 1) * (side === 'out' ? -1 : 1), k = Math.abs(Way.at(m.line, (p.s + q.s) / 2).k), real = (q.s - p.s) * (1 + (side === 'out' ? 1 : -1) * k * off), n = Math.max(1, Math.round(real / step)); for (let i = 0; i <= n; i++) cone(m, Way.at(m.line, p.s + (q.s - p.s) * i / n, sign * off), colour); },
  // Zone on the outside, for the tail of the car: a painted band with slanted stripes.
  zone: (m, { zone: [a, b], off = [4.2, 7], paint = 'yellow', step = 2.6 }) => { const p = spot(m, a), q = spot(m, b), side = -(Math.sign(Way.at(m.line, (p.s + q.s) / 2).k) || 1), [near, far] = off.map(v => side * v); for (const o of [near, far]) band(m, p.s, q.s, o, paint, 0.2); for (const s of [p.s, q.s]) stroke(m, s, near, s, far, paint, 0.2); for (let s = p.s + step; s < q.s - 1.5; s += step) stroke(m, s, near, s + 1.5, far, paint, 0.2); },
  // Line on the ground beside the way: "side" metres to the right.
  beside: (m, { beside: [a, b], side, paint = 'white', width = 0.15, dash }) => { const p = spot(m, a), q = spot(m, b); band(m, p.s, q.s < p.s ? q.s + m.line.length : q.s, side, paint, width, dash); },
  // Text and arrow for the driver, read on the way.
  sign: (m, { sign, words, size = 4, stretch = 2.2, paint = 'white', width }) => { const p = spot(m, sign); m.near.text(paint, words, [p.x, p.z], p.h * 180 / Math.PI, size, width, stretch); },
  way: (m, { way, length = 6, paint = 'white', width = 0.3 }) => { const p = spot(m, way); m.near.arrow(paint, [p.x, p.z], p.h * 180 / Math.PI, length, width); },
  // Tyre marks of `drifts` laps, all different: each lap runs up to `wide` metres beside the line and slides a little more or less, earlier
  // or later than the line asks for. The rear wheels write only where the car slides, some laps leave a bend out, and old laps are pale.
  drifts: (m, { drifts, wide = 2, seed = 1 }) => {
    const r = random(seed), n = Math.round(m.line.length / 1.5), step = m.line.length / n;
    for (let lap = 0; lap < drifts; lap++) {
      const off = noise(seed * 100 + lap), more = 0.75 + 0.6 * r(), old = 0.16 + 0.5 * r() ** 1.6, stop = 10 + 5 * r(), skip = noise(seed * 100 + lap + 50), track = 0.72 + 0.1 * r(), late = 16 * (r() - 0.5);
      for (const side of [-1, 1]) {
        const P = []; for (let i = 0; i < n; i++) { const p = Way.at(m.line, i * step, wide * 1.6 * off(i * step, 0, 45)), slide = Way.at(m.line, i * step + late).a * more, b = p.h + slide * Way.RAD, c = Math.cos(b), s = Math.sin(b); P.push([p.x - 1.3 * s + side * track * c, p.z - 1.3 * c - side * track * s, old * Way.clamp((Math.abs(slide) - stop) / 9, 0, 1) * Way.clamp(1.1 + 3 * skip(i * step, 0, 70), 0, 1) * (0.8 + 0.6 * off(i * step, 90, 5)), 0.3 * (0.6 + 0.52 * (1 - Math.abs(Math.sin(slide * Way.RAD))))]); }
        // Cut into pieces where nothing is written. The lap has no start, so the search begins at such a place.
        const zero = Math.max(0, P.findIndex(p => p[2] < 0.02)); let run = []; for (let i = 0; i <= n; i++) { const p = P[(zero + i) % n]; run.push(p); if (p[2] < 0.02 || i === n) { if (run.length > 4) tyre(m, run, r); run = [p]; } }
      }
    }
  },

  // Old tarmac: long joints between the paving strips, random cracks and tar patches, and faint tyre marks.
  // With our own pictures also newer asphalt where the old was cut out, oil and sand. Each lies there once, so that nothing repeats.
  worn: (m, { worn: { cracks = 0, patches = 0, joints, spots = 0, sealed = 0, seed = 1 } }) => {
    const r = random(seed), [w, l] = m.map.size, at = () => [(r() - 0.5) * (w - 20), (r() - 0.5) * (l - 20)];
    if (joints) for (let z = -l / 2 + joints; z < l / 2 - 2; z += joints) m.near.line(m.art ? 'tar' : 'crack', Array.from({ length: Math.ceil(w / 40) + 1 }, (_, k) => [-w / 2 + Math.min(w, 40 * k), z]), m.art ? 0.09 : 0.12);
    for (let k = 0; k < cracks; k++) { let [x, z] = at(), a = r() * 360; const P = [[x, z]], n = 4 + Math.floor(r() * 14); for (let s = 0; s < n; s++) { a += (r() - 0.5) * 70; const [dx, dz] = heading(a), d = 0.8 + 1.6 * r(); x += dx * d; z += dz * d; if (Math.abs(x) > w / 2 - 2 || Math.abs(z) > l / 2 - 2) break; P.push([x, z]); } if (P.length > 2) m.near.line('crack', P, (0.06 + 0.08 * r()) * (m.art ? 3.2 : 1)); } // our picture has the side cracks beside the crack
    if (m.art) {
      for (let k = 0; k < patches; k++) { const s = 2.6 + 3.4 * r(), cell = [0, 1, 1, 2, 3][Math.floor(5 * r())]; m.near.decal('repair', at(), 90 * Math.floor(4 * r()) + (cell > 1 ? 40 * r() : 0), [s, s * (cell === 1 ? 1.7 : 1)], cell, { alpha: 130 + 60 * r(), y: 0.0068 + 0.001 * k / patches }); }
      for (let k = 0; k < sealed; k++) { let [x, z] = at(), a = r() * 360; const P = [[x, z]], n = 3 + Math.floor(r() * 9); for (let s = 0; s < n; s++) { a += (r() - 0.5) * 50; const [dx, dz] = heading(a), d = 1 + 1.8 * r(); x += dx * d; z += dz * d; if (Math.abs(x) > w / 2 - 2 || Math.abs(z) > l / 2 - 2) break; P.push([x, z]); } if (P.length > 2) m.near.line('tar', P, 0.05 + 0.06 * r()); }
      for (let k = 0; k < spots; k++) { const cell = Math.floor(16 * r()), s = (cell < 8 ? 0.7 : 1.4) + (cell > 11 ? 3.6 : 1.3) * r(); m.near.decal('spots', at(), 360 * r(), [s, s], cell, { alpha: 120 + 120 * r(), y: 0.0084 + 0.0006 * k / spots }); } return;
    }
    for (let k = 0; k < patches; k++) { const [x, z] = at(), [dx, dz] = heading(r() < 0.7 ? 90 * Math.round(r()) : r() * 180), d = 1 + 5 * r(); m.near.line('patch', [[x - dx * d, z - dz * d], [x + dx * d, z + dz * d]], 0.5 + 1.1 * r()); }
  },
  // Donuts round a place: n turns of the car, the middle of each up to `loose` metres away, radius from r[0] to r[1], `by` degrees long.
  donuts: (m, { donuts: [x, z], r: [r0, r1], n, by = [200, 560], loose = 1.2, seed = 1 }) => {
    const r = random(seed); for (let k = 0; k < n; k++) {
      const a = r() * 360, len = by[0] + (by[1] - by[0]) * r(), [dx, dz] = heading(r() * 360), l = loose * r(), R = r0 + (r1 - r0) * r(), way = r() < 0.5 ? 1 : -1, grow = 1.5 * (r() - 0.5), dark = 0.2 + 0.5 * r() ** 1.4, off = noise(seed * 100 + k), c = Math.max(6, Math.round(len / 360 * 2 * Math.PI * R / 1.1));
      for (const side of [-0.6, 0.6]) tyre(m, Array.from({ length: c + 1 }, (_, i) => { const t = i / c, [s, o] = heading(a + way * len * t), q = R + side + grow * t + 0.5 * off(i, 0, 14); return [x + dx * l + s * q, z + dz * l + o * q, dark * (0.8 + 0.6 * off(i, 90, 4)) * Math.min(1, 8 * t, 8 * (1 - t)), 0.23]; }), r);
    }
  },
  // Burnouts from standing at `burnouts`, looking along turn: short black pairs that wander a little.
  burnouts: (m, { burnouts, turn = 0, n, length = [3, 15], spread = [5, 0.7], seed = 1 }) => {
    const r = random(seed); for (let k = 0; k < n; k++) {
      const put = place(burnouts, turn + 3 * (r() - 0.5)), x = 2 * spread[1] * (r() - 0.5), z = 2 * spread[0] * (r() - 0.5), len = length[0] + (length[1] - length[0]) * r() ** 1.5, dark = 0.35 + 0.4 * r(), sway = 0.25 * r(), turnAt = 6 * r(), c = Math.max(5, Math.round(len));
      for (const side of [-0.78, 0.78]) tyre(m, Array.from({ length: c + 1 }, (_, i) => { const t = i / c; return [...put([x + side + sway * t * Math.sin(turnAt + 5 * t), z + len * t]), dark * Math.min(1, 6 * t, 2.5 * (1 - t)), 0.3]; }), r);
    }
  },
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

const spot = (m, [i, share = 0.5, off = 0]) => { if (!m.line) throw new Error('this item needs "drift" in the map'); const q = Way.piece(m.line, i), s = q.from + q.len * share; return { ...Way.at(m.line, s, off), s }; };
const band = (m, a, b, off, paint, width, dash, y) => { const n = Math.max(1, Math.round((b - a) / 2)); m.near.line(paint, Array.from({ length: n + 1 }, (_, i) => { const p = Way.at(m.line, a + (b - a) * i / n, off); return [p.x, p.z]; }), width, { dash, y }); };
// One old tyre mark. P: [x, z, strength 0 to 1, width] for each metre or so. Two of three have soft edges (the picture of the tar patches),
// the third is ragged (the picture of the joints, only its middle half is seen). Each lies a hair higher than the one before, so that they do not flicker
// where they cross, but all of them lie under the paint, which starts at 12 mm.
function tyre(m, P, r) {
  const n = m.tyres = (m.tyres || 0) + 1, own = m.art && m.near.kinds.rubber, ragged = n % 3 === 0, width = P.reduce((s, p) => s + p[3], 0) / P.length, alpha = P.map(p => 255 * Way.clamp(p[2] * (own ? 1.25 : ragged ? 1.15 : 1), 0, own ? 0.95 : 0.85)); // our picture has gaps, so it may cover more alpha[0] = alpha[P.length - 1] = 0;
  m.near.line(own ? 'rubber' : ragged ? 'crack' : 'patch', P.map(([x, z]) => [x, z]), ragged && !own ? 2 * width : width, { y: 0.0102 + 0.0016 * (n % 500) / 500, grey: 110, alpha, from: r(), long: ragged && !own ? 24 : 11, half: own && ragged ? own.worn : undefined });
  for (let i = 1; i < P.length; i++) m.rubber.add(P[i][0], P[i][1], P[i][2] * P[i][3] * Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
}
// Rubber dust: where many marks lie the tarmac between them is darker too. add(x, z, square metres), at(x, z) = share of the ground that is covered.
function dust(w, l, cell) {
  const W = Math.round(2 * w / cell) + 1, H = Math.round(2 * l / cell) + 1, f = new Float32Array(W * H);
  return { add(x, z, much) { const a = (x + w) / cell, b = (z + l) / cell; for (let j = Math.max(0, Math.ceil(b - 3)); j <= Math.min(H - 1, b + 3); j++) for (let i = Math.max(0, Math.ceil(a - 3)); i <= Math.min(W - 1, a + 3); i++) f[j * W + i] += much * Math.exp(-((i - a) ** 2 + (j - b) ** 2) / 1.4) / (1.4 * Math.PI * cell * cell); }, at: (x, z) => f[Math.round((z + l) / cell) * W + Math.round((x + w) / cell)] };
}
const stroke = (m, a, x, b, y, paint, width) => { const p = Way.at(m.line, a, x), q = Way.at(m.line, b, y); m.near.line(paint, [[p.x, p.z], [q.x, q.z]], width); };
// A cone of the drift course. It stays away if it would stand on another part of the lap, on a start place or on top of another cone.
function cone(m, { x, z }, colour) {
  const near = m.line.points.some((p, i) => i % 4 === 0 && Math.hypot(p.x - x, p.z - z) < 4.3), grid = m.places.some(p => Math.hypot(p.pos[0] - x, p.pos[2] - z) < 3.3), taken = m.cones.some(c => Math.hypot(c.at[0] - x, c.at[2] - z) < 0.75);
  if (near || grid || taken) { m.left = (m.left || 0) + 1; return; } m.cones.push({ model: m.donor.cones[colour], at: [x, 0, z], turn: 0 });
}

function prop(m, what, at, turn, base, size = 1) {
  const p = m.donor.props[what]; if (!p) throw new Error(`the donor has no prop called ${what}`);
  m.props.push({ what, at: [at[0], base + (p.lift || 0), at[1]], turn, size });
  if (p.post) m.near.post(at, p.post[0], base + p.post[1]);
  if (p.box) m.near.box(null, place(at, turn)(p.middle || [0, 0]), turn, p.box, { base, surface: SURFACE.CEMENTWALLS });
}

function lay(map, donor, stage = 'C') {
  const art = !!ART.own(map), tar = donor.materials.tarmac, tile = !art && map.ground.tile, kinds = tile ? { ...donor.materials, tarmac: { ...tar, planar: { ...tar.planar, uv0: { scale: [tile, tile] } } } } : donor.materials; // tile: pictures per metre, more = finer stones
  const [w, l] = map.size.map(v => v / 2), near = new Shapes(kinds, 120), far = new Shapes(donor.materials, 1500), wide = noise(map.seed || 1);
  // Flat near the lot, then low hills, so that nobody sees where the world ends.
  const land = map.land, high = (x, z) => { const d = Math.hypot(Math.max(0, Math.abs(x) - w), Math.max(0, Math.abs(z) - l)), t = Math.min(1, Math.max(0, (d - land.flat) / (land.size - land.flat) * 1.6)); return t * t * (3 - 2 * t) * (land.hills + 0.5 * land.hills * wide(x, z, 500)); };
  const line = Way.courseLine(map), begin = start(map, line), fine = 2.5, rubber = dust(w, l, fine), m = { near, far, props: [], cones: [], map, donor, high, line, places: begin.places, rubber, art };
  const dark = map.ground.brightness, spread = map.ground.spread, grey = (x, z) => (dark + spread * (0.6 * wide(x, z, 70) + 0.4 * wide(x + 900, z, 17))) * (1 - 0.42 * (1 - Math.exp(-2.5 * rubber.at(x, z))));
  near.floor(SURFACE[map.ground.surface], [-w, -l, w, l], 0, 20);
  // Fine squares close to the lot, coarse ones further out.
  const S = land.size, G = land.grass, inner = [[-w - G, l, w + G, l + G], [-w - G, -l - G, w + G, -l], [-w - G, -l, -w, l], [w, -l, w + G, l]], W = w + G, L = l + G;
  for (const b of inner) { far.ground('grass', b, high, 20); near.floor(SURFACE.GRASS, b, 0, 20); }
  for (const b of [[-S, L, S, S], [-S, -S, S, -L], [-S, -L, -W, L], [W, -L, S, L]]) far.ground('grass', b, high, 60);
  const items = [...(stage >= 'B' ? map.scene : []), ...(stage >= 'C' ? map.course : [])];
  for (const i of items) { const kind = Object.keys(MAKERS).find(k => k in i) || (i.ring || i.row ? 'cones' : null); if (!kind) throw new Error('nothing known in ' + JSON.stringify(i)); for (const c of copies(i)) MAKERS[kind](m, c); }
  near.ground('tarmac', [-w, -l, w, l], 0, fine, grey); // last, because the marks darken it
  return { ...m, stage, ...begin, cams: line && map.cameras ? films(m) : null };
}

// Film cameras from "cameras" in the map: where each one stands, and its zones. A camera is on while the car is in one of its zones.
// "over" names the stretches of the lap, each [from place, to place]; they are cut into short boxes turned along the line, so that a
// zone never reaches another part of the lap. "metre" [metre of the lap, metres right of the line] and "from", "to" in metres say the same
// more simply. "boxes" [x, z, half x, half z] are for places off the lap. Dimensions are HALF sizes.
function films({ map, line }) {
  const wide = 16, tall = 12, most = 9; // the game's files have at most 9 zones for a camera
  const [sx, sz] = map.drift.start.at; let zero = 0, best = 1e9; for (let s = 0; s < line.length; s += 0.5) { const w = Way.at(line, s), d = Math.hypot(w.x - sx, w.z - sz); if (d < best) { best = d; zero = s; } } // where the lap begins
  return map.cameras.map(c => {
    const p = c.by ? spot({ line }, c.by) : c.metre ? Way.at(line, zero + c.metre[0], c.metre[1]) : null, pos = p ? [p.x, c.up, p.z] : [c.at[0], c.up, c.at[1]], zones = (c.boxes || []).map(([x, z, a, b]) => ({ pos: [x, 0, z], h: 0, half: [a, tall, b] })); let middle = zones.length ? zones[0].pos : null;
    for (const [a, b] of c.over || (c.metre || 'from' in c ? [[c.from, c.to]] : [])) {
      const place = v => typeof v === 'number' ? zero + v : spot({ line }, v).s, from = place(a); let to = place(b); if (to <= from) to += line.length;
      for (let s = from; s < to - 0.5;) { let len = Math.min(45, to - s), k = 0; const bend = l => Math.max(...Array.from({ length: 9 }, (_, i) => Math.abs(Way.at(line, s + l * i / 8).k))); k = bend(len); if (k > 0.004) { len = Math.min(len, Math.max(18, 0.75 / k)); k = bend(len); } if (to - s - len < 6) len = to - s; const m = Way.at(line, s + len / 2); zones.push({ pos: [m.x, 0, m.z], h: m.h, half: [wide, tall, len / 2 * (1 + 8 * k) + 1] }); s += len; }
      if (!middle) { const m = Way.at(line, (from + to) / 2); middle = [m.x, 0, m.z]; }
    }
    if (!zones.length || zones.length > most) throw new Error(`camera ${c.name}: ${zones.length} zones, 1 to ${most} are possible`);
    return { ...c, pos, zones, look: Math.atan2(middle[0] - pos[0], middle[2] - pos[2]) };
  });
}

// "repeat": { "n": 9, "step": [54, 0] } puts the item up n times, each one step further.
const SPOTS = new Set(['at', 'bays', 'island', 'container', 'arrow', 'arc', 'ring', 'donuts', 'burnouts', 'trailer', 'park']), PATHS = new Set(['line', 'wall', 'cones', 'row']);
function copies(i) {
  if (!i.repeat) return [i]; const { n, step } = i.repeat, go = (p, k) => [p[0] + step[0] * k, p[1] + step[1] * k];
  return Array.from({ length: n }, (_, k) => Object.fromEntries(Object.entries(i).map(([key, v]) => [key, key === 'number' ? v + k * i.n : key === 'hatch' ? [...go(v, k), ...go(v.slice(2), k)] : SPOTS.has(key) && !Array.isArray(v[0]) ? go(v, k) : PATHS.has(key) || SPOTS.has(key) ? v.map(p => go(p, k)) : v])));
}

// Start places in two rows, and the lap with the start line in front of the first car: the drift course, or a plain round of the lot.
function start(map, line) {
  const { at, turn, gap, apart } = map.start, put = place(at, turn), h = Math.atan2(-heading(turn)[0], -heading(turn)[1]);
  const places = Array.from({ length: 24 }, (_, k) => { const [x, z] = put([k % 2 ? apart : 0, -Math.floor(k / 2) * gap - (k % 2 ? gap / 2 : 0)]); return { pos: [x, 0.05, z], ori: [0, h, 0] }; });
  const [x0, z0, x1, z1] = map.lap?.box || [0, 0, 1, 1], r = map.lap?.corner || 0, P = line ? [...line.points, line.points[0]].map(p => [p.x, p.z]) : [[x1 - r, z0], ...arc([x1 - r, z0 + r], r, 180, 90, 1), ...arc([x1 - r, z1 - r], r, 90, 0, 1), ...arc([x0 + r, z1 - r], r, 0, -90, 1), ...arc([x0 + r, z0 + r], r, -90, -180, 1), [x1 - r, z0]]; // against the clock
  const first = put([0, map.start.line]), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), fine = []; for (let i = 1; i < P.length; i++) { const n = Math.max(1, Math.round(dist(P[i], P[i - 1]) / 0.25)); for (let k = 0; k < n; k++) fine.push([0, 1].map(c => P[i - 1][c] + (P[i][c] - P[i - 1][c]) * k / n)); }
  let near = 0; fine.forEach((p, i) => { if (dist(p, first) < dist(fine[near], first)) near = i; }); const ring = [...fine.slice(near), ...fine.slice(0, near)];
  let length = 0; const far = ring.map((p, i) => { const v = length; length += dist(p, ring[(i + 1) % ring.length]); return v; }), n = Math.round(length / 5), [w, l] = map.size.map(v => v / 2);
  const point = i => { const want = length * ((i + n) % n) / n; let j = far.findIndex(v => v > want); j = (j < 0 ? ring.length : j) - 1; const p = ring[j], q = ring[(j + 1) % ring.length], s = dist(p, q), d = [(q[0] - p[0]) / s, (q[1] - p[1]) / s], right = [d[1], -d[0]], t = want - far[j], x = p[0] + d[0] * t, z = p[1] + d[1] * t;
    const free = [-1, 1].map(k => Math.min(...[[x, w, right[0] * k], [z, l, right[1] * k]].map(([v, e, g]) => Math.abs(g) < 1e-6 ? Infinity : (Math.sign(g) * e - v) / g))); return { pos: [x, 0, z], right: [right[0], 0, right[1]], dir: d, road: [6, 6], free }; };
  const loop = Array.from({ length: n }, (_, i) => point(i - 1)), mark = f => { const i = Math.round(n * f), p = point(i); return { point: i + 1, line: { pos: [p.pos[0], 2, p.pos[2]], dir: p.dir, length: 24 } }; }, [a, b, c] = [0, 0.33, 0.67].map(mark);
  return { places, loop, sectors: [b.point, c.point], lines: { start: a.line, sector1: b.line, sector2: c.line }, lap: length };
}

module.exports = { lay };
