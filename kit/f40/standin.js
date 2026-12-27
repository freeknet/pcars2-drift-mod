// Stand-in body for the F40 LM kit pictures. FOR PREVIEWS ONLY: never shipped, never written to a .meb.
//
// THIS IS AN APPROXIMATION, NOT THE GAME'S MODEL. It is our own shape, drawn by eye from the game's menu picture of the car and
// fitted to a few plain facts: the bounding boxes in the mesh headers, the wheel positions in the .vhf and the corner points of the
// collision file. No stock vertex data is used. The side that faces the camera in that picture is the reliable one; the tail, the
// underside and the middle of the engine deck are not in it and are guesses. Expect a few centimetres of error anywhere.
// Measured 2026-12-26: 24 mm from the collision hull on average, 91% of the surface within 50 mm, worst 79 mm out and 108 mm in (the hull is
// itself coarse). Its outline covers 96.6% of the car in the menu picture. Light openings end 33 mm short of the stock box on each side.
//
//   build()            contract parts (see kit/CONTRACT.md) in car space, cached
//   COLOURS            colours for the extra materials: render(parts, { colours: { ...COLOURS, ... } })
//   MENU_VIEW          camera that matches the menu picture
//   node kit/f40/standin.js             how far the shape is from the collision hull and from the known boxes
//   node kit/f40/standin.js <folder>    also draws standin-*.png there, with plain stock-size wheels
'use strict';
const fs = require('fs'), path = require('path');
const COLOURS = {
  paint_body: [196, 20, 24], inside: [112, 14, 18], glass: [30, 36, 44], cover: [92, 74, 80], lamp: [206, 212, 220], tail: [176, 12, 14],
  ring: [92, 94, 98], trim: [17, 17, 19], gap: [46, 10, 12], well: [15, 15, 16], carbon: [46, 49, 55],
};
const MENU_VIEW = { eye: [5.4046, 1.8403, -3.5317], target: [0, 0.4387, -0.2876], fov: 16.253, width: 1480, height: 568 };

// ---- small maths ---------------------------------------------------------------------------------------------------
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], sub = (a, b) => add(a, b, -1);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const range = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n, i));

// Smooth curve through points p at parameters t (cubic Hermite, non-uniform). Values are arrays.
function curve(t, p) {
  const n = t.length, slope = i => p[i + 1].map((v, k) => (v - p[i][k]) / (t[i + 1] - t[i]));
  const m = p.map((_, i) => { if (!i) return slope(0); if (i === n - 1) return slope(n - 2); const a = slope(i - 1), b = slope(i), h = t[i] - t[i - 1], g = t[i + 1] - t[i]; return a.map((v, k) => (v * g + b[k] * h) / (h + g)); });
  return x => { let i = 0; while (i < n - 2 && x > t[i + 1]) i++; const h = t[i + 1] - t[i], s = clamp((x - t[i]) / h), s2 = s * s, s3 = s2 * s; return p[i].map((v, k) => v * (2 * s3 - 3 * s2 + 1) + m[i][k] * h * (s3 - 2 * s2 + s) + p[i + 1][k] * (3 * s2 - 2 * s3) + m[i + 1][k] * h * (s3 - s2)); };
}
const lengths = p => { let s = 0; return p.map((q, i) => (s += i ? Math.max(1e-4, Math.sqrt(len(sub(q, p[i - 1])))) : 0)); };

// ---- meshes: { p: points, n: normals, t: triangles } on the left half; build() mirrors them -------------------------
// Surface through a net of rows of points. Column 0 is the middle of the car when `centre` is set.
function skin(P) {
  const nu = P.length, nv = P[0].length, m = { p: [], n: [], t: [] }, at = (i, j) => P[clamp(i, 0, nu - 1)][clamp(j, 0, nv - 1)];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { m.p.push(P[i][j]); let v = sub(at(i, j + 1), at(i, j - 1)); if (Math.abs(P[i][j][0]) < 1e-9 && j === 0) v = [v[0], 0, 0]; m.n.push(norm(cross(sub(at(i + 1, j), at(i - 1, j)), v))); }
  for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) { const a = i * nv + j; m.t.push([a, a + nv, a + nv + 1], [a, a + nv + 1, a + 1]); }
  return m;
}
const flipped = m => ({ ...m, n: m.n.map(v => [-v[0], -v[1], -v[2]]) });
// One side for the whole mesh: normals mostly point away from inside(point).
const facing = (m, inside) => m.p.reduce((s, p, i) => s + Math.sign(dot(m.n[i], sub(p, inside(p)))), 0) < 0 ? flipped(m) : m;
// Splits triangles near f = 0 until their edges are shorter than `size`, so that small openings are not missed.
function refine(m, f, size) {
  for (let go = true, k = 0; go && k < 4; k++) { go = false; const p = m.p.slice(), n = m.n.slice(), d = p.map(f), t = [], id = new Map(), mid = (a, b) => { const key = a < b ? a * 1e7 + b : b * 1e7 + a; if (!id.has(key)) { id.set(key, p.length); p.push(lerp(p[a], p[b], .5)); n.push(norm(add(n[a], n[b]))); } return id.get(key); };
    for (const [a, b, c] of m.t) { const l = Math.max(len(sub(p[a], p[b])), len(sub(p[b], p[c])), len(sub(p[c], p[a]))); if (l < size || Math.min(Math.abs(d[a]), Math.abs(d[b]), Math.abs(d[c])) > l) { t.push([a, b, c]); continue; } go = true; const x = mid(a, b), y = mid(b, c), z = mid(c, a); t.push([a, x, z], [x, b, y], [z, y, c], [x, y, z]); } m = { p, n, t }; }
  return m;
}
// Cuts a mesh along f(point) = 0. Returns the part with f < 0, the rest, and the cut line as pairs of [point, normal].
function cut(m, f) {
  const d = m.p.map(f), made = new Map(), p = m.p.slice(), n = m.n.slice(), inside = [], outside = [], line = [];
  const cross0 = (a, b) => {
    const key = a < b ? a * 1e7 + b : b * 1e7 + a; if (made.has(key)) return made.get(key);
    let lo = 0, hi = 1; for (let k = 0; k < 16; k++) { const t = (lo + hi) / 2; (f(lerp(m.p[a], m.p[b], t)) < 0) === (d[a] < 0) ? lo = t : hi = t; }
    p.push(lerp(m.p[a], m.p[b], lo)); n.push(norm(lerp(m.n[a], m.n[b], lo))); made.set(key, p.length - 1); return p.length - 1;
  };
  for (const t of m.t) {
    const s = t.map(i => d[i] < 0), k = s.filter(Boolean).length; if (k === 3) { inside.push(t); continue; } if (!k) { outside.push(t); continue; }
    const o = k === 1 ? s.indexOf(true) : s.indexOf(false), [a, b, c] = [t[o], t[(o + 1) % 3], t[(o + 2) % 3]], x = cross0(a, b), y = cross0(a, c);
    (k === 1 ? inside : outside).push([a, x, y]); (k === 1 ? outside : inside).push([x, b, c], [x, c, y]); line.push([x, y]);
  }
  return { inside: pack(p, n, inside), outside: pack(p, n, outside), line: line.map(l => l.map(i => [p[i], n[i]])) };
}
function pack(p, n, t) { const id = new Map(), m = { p: [], n: [], t: [] }; for (const f of t) m.t.push(f.map(i => { if (!id.has(i)) { id.set(i, m.p.length); m.p.push(p[i]); m.n.push(n[i]); } return id.get(i); })); return m; }
// Fresh soft normals after points moved; keeps the old side.
function resmooth(m) { const s = m.p.map(() => [0, 0, 0]); for (const [a, b, c] of m.t) { let k = cross(sub(m.p[b], m.p[a]), sub(m.p[c], m.p[a])); if (dot(k, m.n[a]) < 0) k = [-k[0], -k[1], -k[2]]; for (const i of [a, b, c]) s[i] = add(s[i], k); } return { ...m, n: s.map((v, i) => len(v) > 1e-12 ? norm(v) : m.n[i]) }; }
// Walls that join the cut line of region f to the same line moved by `to(point, normal)`. They look into the opening.
function walls(line, to, f) {
  const m = { p: [], n: [], t: [] }, e = 2e-3, look = (p, q) => { const g = [0, 1, 2].map(k => { const a = p.slice(), b = p.slice(); a[k] += e; b[k] -= e; return clamp(f(b) - f(a), -2 * e, 2 * e); }), d = norm(sub(q, p)); return norm(add(g, d, -dot(g, d))); };
  for (const [[a, na], [b, nb]] of line) { const c = to(b, nb), d = to(a, na); if (len(sub(c, b)) + len(sub(d, a)) < 2e-4) continue; const i = m.p.length, ka = look(a, len(sub(d, a)) > 1e-5 ? d : c), kb = look(b, len(sub(c, b)) > 1e-5 ? c : d); m.p.push(a, b, c, d); m.n.push(ka, kb, kb, ka); m.t.push([i, i + 1, i + 2], [i, i + 2, i + 3]); }
  return m;
}
// Signed distance to a closed outline in a plane, negative inside. `soft` rounds the outline by running a curve through it.
function outline(pts, soft = 0) {
  if (soft) { const q = [...pts.slice(-2), ...pts, ...pts.slice(0, 2)].map(v => [...v, 0]), t = lengths(q), c = curve(t, q); pts = pts.flatMap((_, i) => range(soft - 1, s => c(t[i + 2] + (t[i + 3] - t[i + 2]) * s * (soft - 1) / soft).slice(0, 2))); }
  const [u0, u1, v0, v1] = [Math.min(...pts.map(q => q[0])), Math.max(...pts.map(q => q[0])), Math.min(...pts.map(q => q[1])), Math.max(...pts.map(q => q[1]))];
  return (u, v) => { const far = Math.max(u0 - u, u - u1, v0 - v, v - v1); if (far > .05) return far; let best = 1e9, inside = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[j], [c, d] = pts[i], x = c - a, y = d - b, t = clamp(((u - a) * x + (v - b) * y) / (x * x + y * y)); best = Math.min(best, (a + t * x - u) ** 2 + (b + t * y - v) ** 2); if (b > v !== d > v && u < (c - a) * (v - b) / (d - b) + a) inside = !inside; } return (inside ? -1 : 1) * Math.sqrt(best); };
}

// ---- the car, collected as [material, mesh] --------------------------------------------------------------------------
let cache, lightRim = [];
function build() {
  if (cache) return cache;
  const out = [], put = (material, ...m) => { for (const x of m) if (x.t.length) out.push([material, x]); };

  // Upper body. Each line runs nose to tail as [z, x, y]; the first and last points sit on the nose edge and the tail edge.
  const lines = [
    [[-2.262, 0, .404], [-2.240, 0, .426], [-2.12, 0, .472], [-1.95, 0, .534], [-1.7, 0, .614], [-1.4, 0, .696], [-1.1, 0, .742], [-.95, 0, .748], [-.7, 0, .70], [0, 0, .66], [.9, 0, .68], [1.4, 0, .75], [1.75, 0, .780], [2.0, 0, .780], [2.085, 0, .768]],
    [[-2.243, .34, .391], [-2.218, .34, .416], [-2.10, .34, .468], [-1.95, .34, .530], [-1.7, .34, .616], [-1.4, .34, .698], [-1.1, .34, .744], [-.95, .34, .748], [-.7, .34, .70], [0, .34, .66], [.9, .34, .69], [1.4, .34, .755], [1.75, .34, .782], [2.0, .34, .781], [2.08, .34, .768]],
    [[-2.192, .560, .364], [-2.165, .568, .394], [-2.06, .580, .464], [-1.9, .585, .546], [-1.7, .585, .634], [-1.45, .585, .713], [-1.2, .585, .752], [-.95, .585, .755], [-.6, .60, .71], [0, .60, .69], [.9, .60, .74], [1.3, .60, .780], [1.75, .60, .790], [2.0, .60, .784], [2.072, .60, .769]],
    [[-2.110, .690, .350], [-2.085, .697, .380], [-1.98, .710, .456], [-1.82, .718, .557], [-1.62, .722, .658], [-1.42, .724, .718], [-1.2, .730, .746], [-.9, .742, .740], [-.5, .750, .734], [0, .755, .746], [.6, .765, .782], [1.2, .775, .804], [1.7, .775, .800], [2.0, .76, .788], [2.06, .75, .772]],
    [[-2.010, .775, .342], [-1.988, .781, .372], [-1.89, .808, .450], [-1.76, .832, .536], [-1.58, .848, .614], [-1.38, .855, .660], [-1.1, .857, .686], [-.8, .858, .690], [-.4, .860, .696], [0, .864, .712], [.6, .876, .755], [1.2, .886, .782], [1.7, .880, .778], [1.98, .848, .768], [2.048, .828, .752]],
    [[-1.972, .798, .340], [-1.952, .806, .362], [-1.86, .838, .412], [-1.74, .861, .472], [-1.56, .879, .537], [-1.38, .892, .588], [-1.1, .901, .620], [-.8, .905, .626], [-.4, .908, .634], [0, .914, .650], [.6, .926, .688], [1.2, .934, .708], [1.7, .926, .700], [1.98, .882, .692], [2.036, .856, .682]],
    [[-1.940, .814, .338], [-1.922, .821, .350], [-1.84, .849, .374], [-1.72, .872, .412], [-1.55, .894, .450], [-1.38, .911, .488], [-1.1, .926, .508], [-.8, .934, .520], [-.4, .938, .528], [0, .943, .536], [.6, .950, .552], [1.2, .956, .567], [1.55, .955, .560], [1.95, .905, .558], [2.028, .872, .556]],
    [[-1.912, .826, .337], [-1.898, .832, .339], [-1.82, .857, .347], [-1.7, .879, .360], [-1.55, .901, .376], [-1.38, .918, .389], [-1.1, .932, .402], [-.95, .938, .410], [-.82, .941, .427], [-.70, .943, .443], [-.4, .945, .444], [0, .947, .441], [.6, .950, .434], [1.2, .954, .434], [1.55, .953, .437], [1.95, .913, .432], [2.022, .880, .431]],
  ];
  const Z0 = -2.262, Z1 = 2.085, along = lines.map(l => curve(l.map(k => k[0]), l.map(k => [k[1], k[2]])));
  const zOf = (l, w) => w + (l[0][0] - Z0) * (1 - ease((w - Z0) / 0.95)) + (l.at(-1)[0] - Z1) * ease((w - 1.55) / (Z1 - 1.55));
  const across = 64, tub = range(230, s => {
    const w = Z0 + (Z1 - Z0) * (s < .1 ? 5 * s * s : .05 + .95 * (s - .1) / .9), row = lines.map((l, j) => { const z = zOf(l, w), q = along[j](z); return [q[0], q[1], z]; });
    const net = [[-row[1][0], row[1][1], row[1][2]], ...row], t = lengths(net), c = curve(t, net); return range(across, v => c(t[1] + (t.at(-1) - t[1]) * v)).map((q, i) => i ? q : [0, q[1], q[2]]);
  });
  const core = p => [p[0] * .3, .3, p[2] * .9]; // a point well inside the car
  let upper = facing(skin(tub), core);

  // Lower band: hangs from the edge of the upper body, front bumper to rear bumper.
  const edge = [...tub[0].slice(0, -1), ...tub.map(r => r.at(-1))], side = edge.map((p, i) => { const d = sub(edge[Math.min(i + 1, edge.length - 1)], edge[Math.max(i - 1, 0)]), l = Math.hypot(d[0], d[2]); return i ? [d[2] / l, 0, -d[0] / l] : [0, 0, -1]; });
  // Sideways push down its height: a little belly, then between the wheels a ledge above the sill, tucked in at the foot.
  const mid = z => ease((z + .95) / .15) * ease((.95 - z) / .15), push = (v, z) => .005 * Math.sin(Math.PI * Math.min(1, v * 1.25)) + mid(z) * (.016 * ease((v - .69) / .03) - .018 * ease((v - .25) / .44)) - (z < -1 ? .016 : .045) * ease((v - .45) / .55);
  const footY = z => z < .9 ? .094 - .008 * ease((-1.55 - z) / .5) : .144 + .178 * Math.max(0, z - 1.61);
  const band = edge.map((p, i) => range(40, v => { const q = push(v, p[2]), b = footY(p[2]); return [p[0] + side[i][0] * q, p[1] - .006 - (p[1] - .006 - b) * v, p[2] + side[i][2] * q]; }));
  let lower = facing(skin(band), core);
  let strip = facing(skin(edge.map((p, i) => [.010, .004, -.004, -.010].map((y, k) => add([p[0], p[1] + y - .003, p[2]], side[i], k % 3 ? .0035 : -.004)))), core);

  // Cabin: rows go over the car from the foot of the windscreen to the tail deck.
  const rows = [
    [[0, .690, -1.085], [.33, .690, -1.050], [.585, .690, -.90], [.685, .690, -.80], [.712, .685, -.752], [.80, .60, -.74]],
    [[0, .735, -1.010], [.33, .733, -.975], [.57, .730, -.835], [.668, .735, -.755], [.708, .712, -.705], [.80, .62, -.70]],
    [[0, .872, -.765], [.31, .867, -.735], [.525, .856, -.625], [.618, .848, -.580], [.708, .718, -.500], [.80, .63, -.50]],
    [[0, 1.004, -.520], [.29, .998, -.495], [.485, .982, -.420], [.566, .968, -.385], [.706, .726, -.300], [.80, .64, -.30]],
    [[0, 1.064, -.375], [.28, 1.056, -.350], [.465, 1.034, -.290], [.548, 1.014, -.265], [.705, .733, -.150], [.80, .65, -.15]],
    [[0, 1.103, -.150], [.27, 1.095, -.130], [.455, 1.070, -.100], [.543, 1.036, -.085], [.704, .742, .000], [.80, .66, .0]],
    [[0, 1.115, .120], [.27, 1.106, .120], [.450, 1.077, .120], [.542, 1.038, .120], [.703, .752, .150], [.80, .68, .15]],
    [[0, 1.098, .420], [.27, 1.088, .420], [.450, 1.057, .420], [.550, 1.014, .410], [.703, .768, .380], [.81, .70, .38]],
    [[0, 1.052, .700], [.28, 1.042, .700], [.468, 1.010, .690], [.588, .945, .670], [.705, .786, .620], [.82, .72, .62]],
    [[0, .992, 1.000], [.29, .977, .990], [.490, .926, .970], [.640, .858, .920], [.735, .796, .860], [.84, .73, .85]],
    [[0, .918, 1.330], [.30, .896, 1.310], [.510, .838, 1.270], [.665, .808, 1.200], [.765, .792, 1.140], [.85, .73, 1.12]],
    [[0, .840, 1.680], [.30, .826, 1.660], [.510, .796, 1.600], [.660, .790, 1.530], [.770, .780, 1.480], [.85, .72, 1.46]],
    [[0, .732, 1.940], [.30, .730, 1.920], [.510, .728, 1.860], [.660, .725, 1.800], [.770, .720, 1.750], [.85, .68, 1.74]],
  ];
  const ts = lengths(rows.map(r => r[2])), cols = rows[0].map((_, j) => curve(ts, rows.map(r => r[j])));
  let cabin = facing(skin(range(190, s => { const r = cols.map(c => c(ts.at(-1) * s)), net = [[-r[1][0], r[1][1], r[1][2]], ...r], t = lengths(net), c = curve(t, net); return range(72, v => c(t[1] + (t.at(-1) - t[1]) * v)).map((q, i) => i ? q : [0, q[1], q[2]]); })), core);

  // ---- openings and lines. Each helper takes a region function (negative inside) and changes the mesh it is given.
  const side2 = (o, x = .3) => p => p[0] < x ? 1 : o(p[2], p[1]), top2 = (o, y = 0) => p => p[1] < y ? 1 : o(p[0], p[2]), front2 = (o, z) => p => p[2] > z ? 1 : o(p[0], p[1]), back2 = (o, z) => p => p[2] < z ? 1 : o(p[0], p[1]);
  const groove = (m, f, w = .0024, material = 'gap') => { const a = cut(m, p => f(p) + w), b = cut(a.outside, p => f(p) - w); put(material, b.inside); return { p: [...a.inside.p, ...b.outside.p], n: [...a.inside.n, ...b.outside.n], t: [...a.inside.t, ...b.outside.t.map(t => t.map(i => i + a.inside.p.length))] }; };
  // Region sunk by depth(point) along `dir` (or the normal). floor and wall are materials.
  const sink = (m, f, depth, floor, wall = floor, dir) => { const c = cut(m, f), to = (p, n) => add(p, dir || n, dir ? depth(p) : -depth(p)); put(floor, resmooth({ ...c.inside, p: c.inside.p.map((p, i) => to(p, c.inside.n[i])) })); put(wall, walls(c.line, to, f)); return c.outside; };
  const swap = (m, f, material) => { const c = cut(m, f); put(material, c.inside); return c.outside; };

  // Wheel arches as [z, y]: open down to the ground, edge pulled in a little, dark box behind.
  const arch = [
    [outline([[-1.53, -.1], [-1.540, .1], [-1.560, .25], [-1.568, .37], [-1.530, .485], [-1.440, .580], [-1.335, .612], [-1.2255, .624], [-1.11, .612], [-1.00, .562], [-.925, .485], [-.893, .37], [-.875, .25], [-.855, .1], [-.85, -.1]], 5), .47, .64],
    [outline([[.79, -.1], [.80, .1], [.828, .25], [.852, .38], [.890, .495], [.965, .596], [1.08, .652], [1.21, .670], [1.345, .652], [1.465, .596], [1.553, .495], [1.585, .38], [1.60, .25], [1.612, .1], [1.62, -.1]], 5), .60, .68],
  ];
  for (const [o, deep] of arch) {
    const f = side2(o, .5), a = cut(upper, f), b = cut(lower, f), line = [...a.line, ...b.line]; upper = a.outside; lower = b.outside;
    strip = cut(strip, f).outside;
    put('paint_body', walls(line, p => [p[0] - .022, p[1], p[2]], f)); put('well', walls(line.map(l => l.map(([p, n]) => [[p[0] - .022, p[1], p[2]], n])), p => [deep, p[1], p[2]], f));
    put('well', cut(skin(range(20, u => range(20, v => [deep, .066 + .62 * v, -1.6 + 3.3 * u]))), p => o(p[2], p[1])).inside);
  }

  // Nose: middle intake, two brake ducts, light covers with lamps, the two bonnet outlets, lid lines.
  const box = (x0, x1, y0, y1, r) => (u, v) => { const a = Math.abs(u - (x0 + x1) / 2) - (x1 - x0) / 2 + r, b = Math.abs(v - (y0 + y1) / 2) - (y1 - y0) / 2 + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; };
  lower = sink(lower, front2(box(-.42, .42, .226, .326, .025), -1.7), () => .11, 'well', 'well', [0, 0, 1]);
  const inlet = front2(box(.575, .745, .212, .306, .02), -1.7); // brake duct: painted ramp inside, black hole outside
  { const c = cut(lower, inlet), to = p => add(p, [0, 0, 1], .07 * ease((p[0] - .575) / .065)), floor = cut(resmooth({ ...c.inside, p: c.inside.p.map(to) }), p => .640 - p[0]), hole = l => l[0][0][0] > .640; lower = c.outside; put('well', floor.inside, walls(c.line.filter(hole), to, inlet)); put('paint_body', floor.outside, walls(c.line.filter(l => !hole(l)), to, inlet)); }
  const slant = p => [p[0] - p[1] * .7, p[2] + p[1] * .65], inLight = p => p[1] < .3 || p[2] > -1.6 || p[0] < .4 ? 1 : light(...slant(p));
  const light = outline([[.600, .552, -1.880], [.612, .404, -2.172], [.632, .400, -2.160], [.725, .394, -2.075], [.800, .390, -1.985], [.835, .458, -1.880], [.860, .528, -1.784], [.848, .536, -1.780], [.72, .552, -1.832]].map(slant));
  { // covers: seal, then a sunk bucket with two round lamps in the rear corner
    const s = cut(upper, p => inLight(p) - .006); upper = s.outside; const c = cut(s.inside, inLight); put('trim', c.outside); lightRim = c.line.flatMap(l => l.map(e => e[0]));
    const to = (p, n) => add(p, n, -.008 - .055 * ease((p[2] + 2.13) / .25)); put('cover', resmooth({ ...c.inside, p: c.inside.p.map((p, i) => to(p, c.inside.n[i])) })); put('inside', walls(c.line, to, inLight));
    for (const [x, y, z, r] of [[.782, .462, -1.834, .036], [.700, .482, -1.862, .036]]) { const n = norm([.25, .32, -1]); put('ring', disc([x, y, z], n, r * 1.16, .010)); put('lamp', disc(add([x, y, z], n, .008), n, r, .010)); }
  }
  const duct = outline([[.150, -1.668], [.180, -1.668], [.425, -1.405], [.055, -1.405]]);
  upper = sink(upper, top2(duct, .3), p => .045 * clamp((-1.400 - p[2]) / .20), 'paint_body', 'paint_body');
  const lid = outline([[-.405, -1.708], [.405, -1.708], [.415, -1.385], [-.415, -1.385]]);
  upper = sink(upper, top2(outline([[-.006, -2.100], [.006, -2.100], [.032, -1.962], [-.032, -1.962]]), .3), p => .022 * ease((p[2] + 2.1) / .13), 'paint_body', 'inside');
  upper = groove(upper, top2(lid, .3)); upper = groove(upper, p => p[0] > .80 ? 1 : p[1] < .3 ? 1 : p[2] - (-1.750 - .07 * (1 - p[0] / .7)));

  // Doors, side intakes, sill step, rear louvres and engine cover lines.
  const door = outline([[-.74, .10], [-.768, .40], [-.755, .70], [-.72, .80], [.30, .80], [.36, .70], [.34, .46], [.24, .27], [.10, .16], [.0, .10]]);
  const scoop = outline([[-.40, .686], [.0, .708], [.452, .728], [.462, .715], [.462, .575], [.450, .566], [.0, .632]]), low = outline([[.20, .322], [.585, .398], [.600, .390], [.612, .262], [.600, .250], [.42, .275]]);
  upper = sink(upper, side2(scoop, .8), p => .001 + .075 * ease((p[2] + .38) / .86) * ease((.712 + .046 * p[2] - p[1]) / .075), 'paint_body', 'paint_body');
  lower = sink(lower, side2(low, .8), p => .001 + .055 * ease((p[2] - .2) / .4) * ease((.284 + .195 * p[2] - p[1]) / .06), 'paint_body', 'paint_body');
  put('well', plate(.920, [[.578, .268], [.592, .266], [.590, .372], [.576, .368]]));
  upper = groove(upper, side2(door, .7)); lower = groove(lower, side2(door, .7));
  for (let k = 0; k < 6; k++) for (const y of [.485, .565, .645]) { const f = side2(box(1.770 + .030 * k, 1.786 + .030 * k, y, y + .066, .005), .7); upper = sink(refine(upper, f, .009), f, () => .014, 'well', 'inside'); }
  upper = groove(upper, p => p[0] < .55 || p[1] < .60 || p[2] > 1.2 ? 1 : p[2] - 1.03 + (p[1] - .70) * .9);

  // Glass: windscreen with a dark top band, side windows with a pillar line, engine cover with slats.
  const screen = outline([[-.690, .700], [.690, .700], [.660, .742], [.553, .952], [.532, .988], [.490, 1.018], [.42, 1.036], [.25, 1.048], [0, 1.054], [-.25, 1.048], [-.42, 1.036], [-.490, 1.018], [-.532, .988], [-.553, .952], [-.660, .742]]), inScreen = p => p[2] > -.2 ? 1 : screen(p[0], p[1]);
  { const s = cut(cabin, p => inScreen(p) - .012); cabin = s.outside; const c = cut(s.inside, inScreen); put('trim', c.outside); const b = cut(c.inside, p => 1.000 - .06 * p[0] * p[0] - p[1]); put('trim', b.inside); put('glass', b.outside); }
  const win = outline([[-.690, .722], [-.655, .745], [-.262, 1.006], [-.215, 1.022], [.0, 1.030], [.20, 1.028], [.36, 1.012], [.45, .985], [.62, .900], [.765, .816], [.755, .800], [.30, .768], [-.10, .745]]);
  { const s = cut(cabin, p => side2(win, .4)(p) - .010); cabin = s.outside; const c = cut(s.inside, side2(win, .4)); put('trim', c.outside); const b = cut(c.inside, p => p[2] - .345 - .04 * (p[1] - .9) - .016), a = cut(b.inside, p => p[2] - .345 - .04 * (p[1] - .9) + .016); put('glass', b.outside, a.inside); put('trim', a.outside); }
  const vent = outline([[-.40, .80], [.40, .80], [.455, .86], [.468, 1.40], [.44, 1.58], [.34, 1.665], [0, 1.69], [-.34, 1.665], [-.44, 1.58], [-.468, 1.40], [-.455, .86]]);
  { const s = cut(cabin, p => top2(vent, .7)(p) - .010); cabin = s.outside; let c = cut(s.inside, top2(vent, .7)); put('trim', c.outside); let m = c.inside; for (let k = 0; k < 8; k++) { const z = .87 + .088 * k; m = sink(m, p => box(-.42, .42, z, z + .044, .01)(p[0], p[2] + (p[0] * .12) ** 2), () => .022, 'well', 'trim'); } put('glass', m); }
  upper = sink(upper, top2(outline([[.752, 1.40], [.764, 1.40], [.808, 1.575], [.742, 1.575]]), .6), p => .03 * ease((p[2] - 1.40) / .17), 'well', 'inside');
  for (let k = 0; k < 4; k++) { const f = top2(box(-.56, .56, 1.885 + .034 * k, 1.897 + .034 * k, .004), .6); upper = swap(refine(upper, f, .008), f, 'well'); }
  upper = cut(upper, p => Math.max(p[0] - .6, -.7 - p[2], p[2] - 1.0)).outside; // never seen: it lies under the cabin
  put('paint_body', upper, lower, cabin); put('trim', strip);

  // Tail: a flat panel, sunk black middle with two round lights a side, dark valance under the bumper.
  const last = tub.at(-1), topY = x => { let i = 0; while (i < last.length - 2 && last[i + 1][0] < x) i++; const t = clamp((x - last[i][0]) / (last[i + 1][0] - last[i][0] || 1)); return last[i][1] + (last[i + 1][1] - last[i][1]) * t; };
  const rim = [...last.slice(across * .6 | 0), ...band.at(-1)], edgeAt = y => { if (y < rim.at(-1)[1]) return rim.at(-1); let i = 0; while (i < rim.length - 2 && rim[i + 1][1] > y) i++; return lerp(rim[i], rim[i + 1], clamp((rim[i][1] - y) / (rim[i][1] - rim[i + 1][1] || 1))); };
  let tail = skin(range(60, u => range(48, v => { const y0 = band.at(-1).at(-1)[1], e0 = rim[0][0], x0 = u * e0, y = y0 + (topY(x0) - y0) * v, e = edgeAt(y), x = u * e[0]; return [x, y, 2.085 - (2.085 - e[2]) * Math.abs(u) ** 2.4]; })));
  if (tail.n[60][2] < 0) tail = flipped(tail);
  tail = sink(tail, back2(box(-.812, .812, .508, .708, .03), 1), () => .028, 'trim', 'inside', [0, 0, -1]);
  tail = sink(tail, back2(box(-.52, .52, .262, .372, .02), 1), () => .06, 'well', 'inside', [0, 0, -1]);
  put('paint_body', tail);
  for (const x of [.719, .565]) { const z = 2.081 - .05 * (x / .83) ** 2.4 - .034; put('ring', disc([x, .603, z], [0, 0, 1], .071, .016)); put('tail', disc([x, .603, z + .012], [0, 0, 1], .066, .016)); }
  for (let k = 0; k < 4; k++) put('well', slabBox([0, .524 + .05 * k, 2.053], [.44, .004, .004]));

  // Floor, front lip with stays, rear valance.
  const foot = edge.map((p, i) => [p[0] - .11 * Math.abs(side[i][0]), p[2] - side[i][2] * .06]);
  put('well', skin(foot.map(([x, z]) => range(1, v => [x * v, z < 1.5 ? .075 : footY(z) - .015, z])).filter(r => r[1][2] > -2.2)));
  const lipEdge = [[0, -2.388], [.22, -2.384], [.42, -2.366], [.60, -2.318], [.735, -2.215], [.835, -2.075], [.885, -1.93], [.904, -1.75], [.906, -1.562]], lt = lengths(lipEdge.map(q => [q[0], 0, q[1]])), lc = curve(lt, lipEdge), lip = range(60, s => lc(lt.at(-1) * s));
  const inner = lip.map(([x, z]) => [x * .72, Math.max(z + .30, -2.09)]), ring = (y0, y1, a, b) => skin(lip.map((q, i) => [[a[i][0], y0, a[i][1]], [b[i][0], y1, b[i][1]]]));
  const up = m => m.n[0][1] < 0 ? flipped(m) : m, out2 = m => m.n[0][2] > 0 ? flipped(m) : m;
  put('carbon', up(ring(.098, .092, inner, lip)), out2(ring(.092, .064, lip, lip)), flipped(up(ring(.066, .064, inner, lip))));
  put('ring', rod([.30, .094, -2.352], [.262, .335, -2.262], .0035));
  put('carbon', slabBox([0, .186, 1.965], [.66, .034, .085]));

  // Mirror.
  put('paint_body', blob([.785, .846, -.440], [.074, .040, .050])); put('trim', rod([.690, .775, -.47], [.745, .830, -.445], .010)); put('glass', disc([.785, .847, -.394], [0, .05, 1], .037, .004));

  // Stock wing: painted posts growing out of the rear flanks, black blade, end caps and middle strut.
  const post = range(26, s => { const y = .755 + .325 * s, x = curve([.755, .80, .90, 1.00, 1.08], [[.892], [.878], [.835], [.768], [.709]])(y)[0], a = curve([.755, .80, .90, 1.02, 1.08], [[1.44], [1.585], [1.692], [1.752], [1.772]])(y)[0], b = curve([.755, .90, 1.02, 1.08], [[2.028], [2.050], [2.070], [2.082]])(y)[0], h = .024 - .008 * s; return range(28, v => { const t = 2 * Math.PI * v, c = Math.cos(t), q = Math.sin(t); const z = (a + b) / 2 - (b - a) / 2 * Math.sign(c) * Math.abs(c) ** .8; return [x - h + h * Math.sign(q) * Math.abs(q) ** .55, y + s * (.112 * (z - 1.78) - .018), z]; }); });
  put('paint_body', facing(skin(post), p => [.80, p[1], 1.86]));
  const foil = x => range(30, v => { const t = 2 * Math.PI * v, c = (1 - Math.cos(t)) / 2, th = .018 * Math.sqrt(Math.max(0, Math.sin(Math.PI * Math.sqrt(c)))) * Math.sign(Math.sin(t)); return [x, 1.074 + .088 * c ** 1.3 + th, 1.782 + .290 * c]; });
  put('carbon', facing(skin(range(12, s => foil(.706 * s))), p => [p[0], 1.12, 1.93]));
  const cap = [[1.768, 1.046], [1.768, 1.092], [1.90, 1.140], [2.03, 1.1733], [2.086, 1.168], [2.088, 1.086], [1.95, 1.070]];
  put('carbon', prism(cap.map(([z, y]) => [y, z]), .688, .7063));
  put('carbon', prism([[1.092, 1.79], [1.128, 2.00], [.80, 2.045], [.80, 1.985], [.95, 1.955]], -.007, .007));

  for (const [, m] of out) for (const t of m.t) for (const i of t) if (len(m.n[i]) < .5) m.n[i] = m.n[t.find(k => len(m.n[k]) > .5) ?? i]; // tips where a surface closes to a point
  const parts = new Map();
  for (const [material, m] of out) for (const k of [1, -1]) {
    if (!parts.has(material) || parts.get(material).positions.length / 3 + m.p.length > 65535) { if (parts.has(material)) parts.set(material + parts.size, parts.get(material)); parts.set(material, { name: '', parent: 'body', material, positions: [], normals: [], uvs: [], indices: [] }); }
    const q = parts.get(material), o = q.positions.length / 3; for (const v of m.p) { q.positions.push(k * v[0], v[1], v[2]); q.uvs.push(v[2], v[1]); } for (const v of m.n) q.normals.push(k * v[0], v[1], v[2]);
    for (const [a, b, c] of m.t) { const g = cross(sub(m.p[b], m.p[a]), sub(m.p[c], m.p[a])), right = dot(g, add(add(m.n[a], m.n[b]), m.n[c])) >= 0; if (len(g) > 1e-12) q.indices.push(...((right === (k === 1)) ? [a + o, b + o, c + o] : [a + o, c + o, b + o])); }
  }
  return cache = [...parts.values()].map((p, i) => ({ ...p, name: `STANDIN_${p.material.toUpperCase()}_${i}` }));
}

// ---- simple solids -------------------------------------------------------------------------------------------------
function disc(c, n, r, h) { // flat button facing n with a rounded edge
  n = norm(n); const u = norm(cross(Math.abs(n[1]) > .9 ? [1, 0, 0] : [0, 1, 0], n)), v = cross(n, u), prof = [[0, h, 0], [.5, h * .98, .06], [.82, h * .82, .3], [.96, h * .45, .8], [1, 0, 1], [1, -h, 1]];
  const m = { p: [], n: [], t: [] }, N = 36; prof.forEach(([q, y, k], i) => { for (let j = 0; j <= N; j++) { const a = 2 * Math.PI * j / N, d = add([u[0] * Math.cos(a), u[1] * Math.cos(a), u[2] * Math.cos(a)], v, Math.sin(a)); m.p.push(add(add(c, n, y), d, q * r)); m.n.push(norm(add([n[0] * (1 - k * .9), n[1] * (1 - k * .9), n[2] * (1 - k * .9)], d, k))); if (i && j) { const e = i * (N + 1) + j; m.t.push([e, e - 1, e - N - 2], [e, e - N - 2, e - N - 1]); } } }); return m;
}
function rod(a, b, r) { const d = norm(sub(b, a)), u = norm(cross(d, [.3, .1, 1])), v = cross(d, u), ring = c => range(10, t => add(add(c, u, r * Math.cos(2 * Math.PI * t)), v, r * Math.sin(2 * Math.PI * t))); return facing(skin([ring(a), ring(b)]), p => add(a, d, dot(sub(p, a), d))); }
function blob(c, s) { return facing(skin(range(20, u => range(28, v => { const a = Math.PI * u, b = 2 * Math.PI * v, f = q => Math.sign(q) * Math.abs(q) ** .75; return [c[0] + s[0] * f(Math.cos(a)), c[1] + s[1] * f(Math.sin(a) * Math.cos(b)), c[2] + s[2] * f(Math.sin(a) * Math.sin(b))]; }))), () => c); }
function plate(x, pts) { return { p: pts.map(([z, y]) => [x, y, z]), n: pts.map(() => [1, 0, 0]), t: pts.slice(2).map((_, i) => [0, i + 1, i + 2]) }; }
function prism(pts, x0, x1) { // outline [y, z] pushed from x0 to x1
  const m = { p: [], n: [], t: [] }, mid = pts.reduce((a, q) => [a[0] + q[0] / pts.length, a[1] + q[1] / pts.length], [0, 0]);
  for (const [x, k] of [[x0, -1], [x1, 1]]) { const o = m.p.length; for (const q of pts) { m.p.push([x, ...q]); m.n.push([k, 0, 0]); } m.p.push([x, ...mid]); m.n.push([k, 0, 0]); pts.forEach((_, i) => m.t.push([o + pts.length, o + i, o + (i + 1) % pts.length])); }
  pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length], o = m.p.length; let n = norm([0, b[1] - a[1], a[0] - b[0]]); if (n[1] * (a[0] - mid[0]) + n[2] * (a[1] - mid[1]) < 0) n = [0, -n[1], -n[2]]; m.p.push([x0, ...a], [x0, ...b], [x1, ...b], [x1, ...a]); m.n.push(n, n, n, n); m.t.push([o, o + 1, o + 2], [o, o + 2, o + 3]); });
  return m;
}
function slabBox(c, h) { return prism([[c[1] - h[1], c[2] - h[2]], [c[1] + h[1], c[2] - h[2]], [c[1] + h[1], c[2] + h[2]], [c[1] - h[1], c[2] + h[2]]], c[0] - h[0], c[0] + h[0]); }

// Plain wheels of the stock size, only to compare with the menu picture. The kit brings its own.
function stockWheels() {
  const parts = [];
  for (const [x, y, z, r, w, rim] of [[.78, .31, -1.2255, .31, .125, .225], [.77, .345, 1.2255, .345, .158, .235]]) {
    const at = (a, q, t) => [x + a, y + q * Math.cos(t), z + q * Math.sin(t)], lathe = prof => facing(skin(prof.map(([a, q]) => range(64, t => at(a, q, 2 * Math.PI * t)))), p => [x + w * .5, y, z]);
    parts.push(['tyre', lathe([[-w, rim], [-w, r - .02], [-w + .02, r], [w - .02, r], [w - .004, r - .012], [w, r - .035], [w - .006, rim]])], ['ring', lathe([[w - .004, rim + .003], [w - .012, rim - .008], [w - .10, rim - .016]])], ['well', plate(x + w - .1, range(40, t => at(0, rim, 2 * Math.PI * t).slice(1).reverse()))], ['ring', disc([x + w - .035, y, z], [1, 0, 0], .05, .012)]);
    for (let k = 0; k < 5; k++) { const t = 2 * Math.PI * k / 5, u = [Math.cos(t), Math.sin(t)], q = (d, h) => [z + d * u[1] + h * u[0], y + d * u[0] - h * u[1]]; parts.push(['ring', plate(x + w - .032, [q(.03, -.045), q(rim - .01, -.03), q(rim - .01, .03), q(.03, .045)])]); }
  }
  return parts.flatMap(([material, m]) => [1, -1].map(k => ({ name: 'STOCKWHEEL', parent: 'body', material, positions: m.p.flatMap(v => [k * v[0], v[1], v[2]]), normals: m.n.flatMap(v => [k * v[0], v[1], v[2]]), indices: m.t.flat() })));
}

// Distance from the painted, glass and lamp surface to the collision shapes: over 0 is outside them, under 0 inside. Wing left out.
function departure() {
  const file = path.join(__dirname, '../../extracted/Ferrari_F40_LM/vehicles/physics/collision/ferrari_f40_lm.xml');
  const hulls = fs.readFileSync(file, 'utf8').split('class="ShapeDesc"').slice(1).map(t => [...t.matchAll(/name="Vertex" data="([^"]+)"/g)].map(m => m[1].split(';').map(Number))).filter((_, i) => i !== 1).map(pts => {
    const faces = []; for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) for (let k = j + 1; k < pts.length; k++) { let n = cross(sub(pts[j], pts[i]), sub(pts[k], pts[i])); if (len(n) < 1e-7) continue; n = norm(n); const d = pts.map(q => dot(n, sub(q, pts[i]))); if (d.some(v => v > 1e-4) && d.some(v => v < -1e-4)) continue; if (d.some(v => v > 1e-4)) n = n.map(v => -v); faces.push({ n, tri: [pts[i], pts[j], pts[k]] }); } return faces;
  });
  const near = (p, [a, b, c], n) => { const q = add(p, n, -dot(n, sub(p, a))), e = [[a, b], [b, c], [c, a]], w = e.map(([u, v]) => dot(cross(sub(v, u), sub(q, u)), n)); if (w.every(v => v >= 0) || w.every(v => v <= 0)) return len(sub(p, q)); return Math.min(...e.map(([u, v]) => len(sub(p, lerp(u, v, clamp(dot(sub(p, u), sub(v, u)) / dot(sub(v, u), sub(v, u)))))))); };
  const rows = []; for (const q of build()) if (/^(paint_body|glass|cover|tail)$/.test(q.material)) for (let t = 0; t < q.indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => q.positions.slice(3 * q.indices[t + k], 3 * q.indices[t + k] + 3)), m = [0, 1, 2].map(k => (a[k] + b[k] + c[k]) / 3), area = len(cross(sub(b, a), sub(c, a))) / 2; if (m[0] < 0 || area < 1e-7 || (m[2] > 1.44 && m[1] > .82 && m[0] > .66) || (m[1] > .76 && Math.abs(m[2] + .44) < .08 && m[0] > .70)) continue; // right half, wing posts and mirror skipped
    let best = 9; for (const h of hulls) { const d = Math.max(...h.map(f => dot(f.n, sub(m, f.tri[0])))); best = Math.min(best, d <= 0 ? d : d > best ? best : Math.min(...h.map(f => near(m, f.tri, f.n)))); } rows.push({ d: best, area, m });
  }
  return rows;
}
function report() {
  const rows = departure().sort((a, b) => a.d - b.d), all = rows.reduce((s, r) => s + r.area, 0), mm = v => (v * 1000).toFixed(0) + ' mm', at = r => `${mm(r.d)} at ${r.m.map(v => v.toFixed(2)).join(' ')}`;
  const share = (f, list = rows) => list.filter(f).reduce((s, r) => s + r.area, 0) / list.reduce((s, r) => s + r.area, 0), pick = q => { let s = 0; return rows.find(r => (s += r.area) >= q * all); };
  console.log(`against the collision hull (area weighted, wing and mirrors left out): average distance ${mm(rows.reduce((s, r) => s + Math.abs(r.d) * r.area, 0) / all)}, middle ${mm(pick(.5).d)}, 5% to 95% ${mm(pick(.05).d)} to ${mm(pick(.95).d)}`);
  console.log(`  farthest out ${at(rows.at(-1))}; deepest inside ${at(rows[0])}; within 20 mm ${(100 * share(r => Math.abs(r.d) < .02)).toFixed(0)}%, within 50 mm ${(100 * share(r => Math.abs(r.d) < .05)).toFixed(0)}% of the surface`);
  for (const [name, f] of [['nose, z below -1.6', r => r.m[2] < -1.6], ['front wings and bonnet', r => r.m[2] >= -1.6 && r.m[2] < -.8], ['doors and sills', r => r.m[2] >= -.8 && r.m[2] < .8 && r.m[1] < .7], ['cabin and engine cover', r => r.m[2] >= -.8 && r.m[1] >= .7 && r.m[0] < .7], ['rear flanks and tail', r => r.m[2] >= .8 && !(r.m[1] >= .7 && r.m[0] < .7)]]) { const l = rows.filter(f), a = l.reduce((s, r) => s + r.area, 0); console.log(`  ${name.padEnd(24)} average ${mm(l.reduce((s, r) => s + r.d * r.area, 0) / a).padStart(7)}, from ${mm(l[0].d)} to ${mm(l.at(-1).d)}`); }
  const box = l => [0, 1, 2].map(k => { const v = l.flatMap(q => q.positions.filter((_, i) => i % 3 === k)); return [v.reduce((a, b) => Math.min(a, b)), v.reduce((a, b) => Math.max(a, b))]; }), show = b => ['x', 'y', 'z'].map((n, k) => `${n} ${b[k].map(v => v.toFixed(3)).join(' to ')}`).join(', ');
  console.log('whole stand-in:', show(box(build())), '\nstock body plus bonnet boxes: x -0.959 to 0.959, y 0.061 to 1.173, z -2.388 to 2.090'); console.log('light openings:', show(box([{ positions: lightRim.flatMap(p => [...p, -p[0], p[1], p[2]]) }])), '\nstock box:       x -0.877 to 0.877, y 0.374 to 0.543, z -2.168 to -1.780'); console.log('tail lights:   ', show(box(build().filter(q => q.material === 'tail'))), '\nstock box:       x -0.787 to 0.787, y 0.534 to 0.670, z 2.041 to 2.058');
}
module.exports = { build, stockWheels, departure, COLOURS, MENU_VIEW };
if (require.main === module) {
  report(); const dir = process.argv[2];
  if (dir) { const { render } = require('../../tools/render.js'), { VIEWS } = require('./build-kit.js'); for (const [n, v] of Object.entries({ menu: MENU_VIEW, ...VIEWS })) render([...build(), ...stockWheels()], { width: 1600, height: 900, colours: COLOURS, ground: n !== 'menu', ...v, file: path.join(dir, `standin-${n}.png`) }); console.log('pictures in', dir); }
}
