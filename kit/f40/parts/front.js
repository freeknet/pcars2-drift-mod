// F40 drift kit, front: one-piece splitter that folds up into low end plates, air dam with a wide mouth, one canard and one stay per side.
// Original shapes. The small mesh kit at the top is exported as `kit` and shared with skirts.js, roof.js and build-kit.js.
'use strict';

// ---------- vectors ----------
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], sub = (a, b) => add(a, b, -1);
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(...a), norm = a => mul(a, 1 / (len(a) || 1)), lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// ---------- triangles to contract part ----------
const quad = (a, b, c, d) => len(sub(a, c)) <= len(sub(b, d)) ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]];
const flip = tris => tris.map(([a, b, c]) => [a, c, b]);
const mirror = tris => tris.map(([a, b, c]) => [a, c, b].map(p => [-p[0], p[1], p[2]]));
// Make a closed solid face outwards. Also right for a half solid that is open on the plane x = 0.
const solid = tris => tris.reduce((v, [a, b, c]) => v + dot(a, cross(b, c)), 0) < 0 ? flip(tris) : tris;

// Weld, weight normals by face area (flat panels stay flat, bevels shade round), split above `crease` degrees,
// and give each smooth group its own planar UVs at 1 unit per metre, u along the car where possible.
function part(name, material, tris, crease = 50) {
  const id = p => p.map(v => Math.round(v * 1e5)).join(), T = [], at = new Map();
  for (const t of tris) {
    const k = t.map(id), n = cross(sub(t[1], t[0]), sub(t[2], t[0])), area = len(n);
    if (area < 1e-9 || k[0] === k[1] || k[1] === k[2] || k[0] === k[2]) continue;
    const f = { t, k, area, n: norm(n), group: -1 };
    f.ang = t.map((p, i) => Math.acos(Math.max(-1, Math.min(1, dot(norm(sub(t[(i + 1) % 3], p)), norm(sub(t[(i + 2) % 3], p)))))));
    T.push(f); k.forEach((key, i) => { if (!at.has(key)) at.set(key, []); at.get(key).push([f, f.ang[i]]); });
  }
  const cos = Math.cos(crease * Math.PI / 180), frames = [];
  for (const seed of [...T].sort((a, b) => b.area - a.area)) {
    if (seed.group >= 0) continue;
    seed.group = frames.length; let sum = [0, 0, 0]; const todo = [seed];
    while (todo.length) {
      const f = todo.pop(); sum = add(sum, f.n, f.area);
      for (const key of f.k) for (const [g] of at.get(key)) if (g.group < 0 && dot(g.n, f.n) > 0.9 && dot(g.n, seed.n) > 0.64) { g.group = seed.group; todo.push(g); }
    }
    const n = norm(sum), ref = Math.abs(n[2]) < 0.8 ? [0, 0, 1] : [1, 0, 0], u = norm(add(ref, n, -dot(ref, n)));
    let v = cross(n, u); if (v[1] < -1e-6 || (Math.abs(v[1]) <= 1e-6 && v[0] < 0)) v = mul(v, -1);
    frames.push([u, v]);
  }
  const out = { name, parent: 'body', material, positions: [], normals: [], uvs: [], indices: [] }, seen = new Map();
  for (const f of T) f.t.forEach((p, i) => {
    let n = [0, 0, 0]; for (const [g, w] of at.get(f.k[i])) if (dot(g.n, f.n) > cos) n = add(n, g.n, g.area * w);
    n = norm(n); const uv = frames[f.group].map(a => dot(a, p)), key = f.k[i] + '|' + n.map(v => Math.round(v * 500)) + '|' + f.group;
    if (!seen.has(key)) { seen.set(key, out.positions.length / 3); out.positions.push(...p); out.normals.push(...n); out.uvs.push(...uv); }
    out.indices.push(seen.get(key));
  });
  return out;
}
// Exact mirror image of a finished part.
function mirrorPart(p, name) {
  const fx = a => a.map((v, i) => i % 3 ? v : -v), indices = [];
  for (let i = 0; i < p.indices.length; i += 3) indices.push(p.indices[i], p.indices[i + 2], p.indices[i + 1]);
  return { ...p, name, positions: fx(p.positions), normals: fx(p.normals), uvs: [...p.uvs], indices };
}

// ---------- shapes ----------
// Chamfer the inner corners of a 2D profile: each becomes two points, r from the corner.
const chamfer = (pts, r) => pts.flatMap((p, i) => {
  if (!i || i === pts.length - 1) return [p];
  const q = [pts[i - 1], pts[i + 1]].map(o => lerp(p, o, Math.min(0.45, r / Math.hypot(o[0] - p[0], o[1] - p[1])))); return q;
});
// Plan path [x, z] to frames: place(d, y) gives the car-space point d metres outside the path at height y.
// The last frame points straight sideways, so rear edges are square.
function frames(path) {
  const dir = path.slice(1).map((p, i) => { const dx = p[0] - path[i][0], dz = p[1] - path[i][1], l = Math.hypot(dx, dz); return [dz / l, -dx / l]; });
  return path.map((p, i) => {
    if (i === path.length - 1) return (d, y) => [p[0] + d, y, p[1]];
    let a = dir[Math.max(0, i - 1)], b = dir[Math.min(dir.length - 1, i)]; if (!i && p[0] === 0) a = [-b[0], b[1]];
    const m = [a[0] + b[0], a[1] + b[1]], k = 2 / (m[0] * m[0] + m[1] * m[1]);
    return (d, y) => [p[0] + m[0] * k * d, y, p[1] + m[1] * k * d];
  });
}
// Control sections (same number of points each) to a fine grid. Section corners are rounded over `cut` metres,
// long stretches are divided every `step` metres and bowed outwards by `crown` times their length.
function loft(cols, { cut = 0.012, step = 0.1, crown = 0, round = 1 } = {}) {
  const out = [], last = cols.length - 1, size = (a, b) => a.reduce((s, p, j) => s + len(sub(b[j], p)), 0) / a.length, mix = (a, b, t) => a.map((p, j) => lerp(p, b[j], t));
  for (let k = 0; k <= last; k++) {
    const c = cols[k];
    if (!k || k === last) out.push(c);
    else {
      const a = mix(c, cols[k - 1], Math.min(0.3, cut / size(c, cols[k - 1]))), b = mix(c, cols[k + 1], Math.min(0.3, cut / size(c, cols[k + 1])));
      out.push(a); for (let r = 1; r <= round; r++) { const t = r / (round + 1); out.push(mix(mix(a, c, t), mix(c, b, t), t)); } out.push(b);
    }
    if (k === last) break;
    const a = out[out.length - 1], b = k + 1 === last ? cols[last] : mix(cols[k + 1], c, Math.min(0.3, cut / size(c, cols[k + 1]))), L = size(a, b), n = Math.max(1, Math.round(L / step));
    for (let i = 1; i < n; i++) { const t = i / n; out.push(a.map((p, j) => { const q = lerp(p, b[j], t), dx = b[j][0] - p[0], dz = b[j][2] - p[2], w = 4 * t * (1 - t) * crown; return [q[0] + dz * w, q[1], q[2] - dx * w]; })); }
  }
  return out;
}
// Grid point normals, along cross(d/di, d/dj), stretched at folds so that an offset keeps the panel thickness.
function gridNormals(P) {
  const ni = P.length, nj = P[0].length, cell = [];
  for (let i = 0; i < ni - 1; i++) { cell.push([]); for (let j = 0; j < nj - 1; j++) cell[i].push(norm(cross(sub(P[i + 1][j + 1], P[i][j]), sub(P[i][j + 1], P[i + 1][j])))); }
  return P.map((c, i) => c.map((_, j) => {
    const near = []; for (const a of [i - 1, i]) for (const b of [j - 1, j]) if (cell[a] && cell[a][b]) near.push(cell[a][b]);
    const n = norm(near.reduce((s, v) => add(s, v))); return mul(n, 1 / Math.max(0.75, Math.min(...near.map(v => dot(v, n)))));
  }));
}
// Panel from a grid: `hi` above it, `lo` below, chamfered edges. open0 leaves the i = 0 edge open (centre line).
// `lo` may be a function (i, j), for a panel that gets thinner towards an edge. hole(i, j) cuts out cells and closes the cut with walls.
function slab(P, { hi = 0, lo = 0.008, bevel = 0.0025, open0 = false, hole = () => false } = {}) {
  const N = gridNormals(P), ni = P.length - 1, nj = P[0].length - 1, tris = [], depth = typeof lo === 'function' ? lo : () => lo, cut = (i, j) => Math.min(bevel, 0.35 * (hi + depth(i, j)));
  if (open0) N[0] = N[0].map(n => [0, n[1], n[2]]); // keep the open edge on the centre plane
  const inset = (i, j) => { let p = P[i][j]; if (!bevel) return p; const pull = q => { p = add(p, norm(sub(q, P[i][j])), cut(i, j)); }; if (i === ni) pull(P[i - 1][j]); if (!i && !open0) pull(P[1][j]); if (!j) pull(P[i][1]); if (j === nj) pull(P[i][j - 1]); return p; };
  const top = P.map((c, i) => c.map((_, j) => add(inset(i, j), N[i][j], hi))), bot = P.map((c, i) => c.map((_, j) => add(inset(i, j), N[i][j], -depth(i, j))));
  for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) {
    if (!hole(i, j)) { tris.push(...quad(top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]), ...quad(bot[i][j + 1], bot[i + 1][j + 1], bot[i + 1][j], bot[i][j])); continue; }
    for (const [a, b, c, d, u, v] of [[i, j, i + 1, j, i, j - 1], [i + 1, j, i + 1, j + 1, i + 1, j], [i + 1, j + 1, i, j + 1, i, j + 1], [i, j + 1, i, j, i - 1, j]]) if (!hole(u, v)) tris.push(...quad(top[a][b], top[c][d], bot[c][d], bot[a][b]));
  }
  const rim = []; for (let i = 0; i <= ni; i++) rim.push([i, 0]); for (let j = 1; j <= nj; j++) rim.push([ni, j]); for (let i = ni - 1; i >= 0; i--) rim.push([i, nj]); if (!open0) for (let j = nj - 1; j >= 0; j--) rim.push([0, j]);
  const rings = [([i, j]) => bot[i][j], ...(bevel ? [([i, j]) => add(P[i][j], N[i][j], cut(i, j) - depth(i, j)), ([i, j]) => add(P[i][j], N[i][j], hi - cut(i, j))] : []), ([i, j]) => top[i][j]];
  for (let k = 0; k + 1 < rim.length; k++) for (let r = 0; r + 1 < rings.length; r++) tris.push(...quad(rings[r](rim[k]), rings[r](rim[k + 1]), rings[r + 1](rim[k + 1]), rings[r + 1](rim[k])));
  return solid(tris);
}
// Turned shape on the axis p + n: rings [radius, height] listed from the bottom, outwards and up; closed where the radius is 0.
function lathe(p, n, rings, sides = 8, turn = 0) {
  n = norm(n); const a = norm(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), b = cross(n, a), tris = [];
  const at = ([r, h], k) => { const w = (k % sides + turn) / sides * 2 * Math.PI; return add(add(add(p, n, h), a, r * Math.cos(w)), b, r * Math.sin(w)); };
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < sides; k++) tris.push(...quad(at(rings[i], k), at(rings[i], k + 1), at(rings[i + 1], k + 1), at(rings[i + 1], k)));
  return tris;
}
const rod = (a, b, r, sides = 8) => { const l = len(sub(b, a)); return lathe(a, sub(b, a), [[0, 0], [r, 0], [r, l], [0, l]], sides); };
// Dome rivet, 14 mm across. The hidden underside is left open.
const rivet = ({ p, n }) => lathe(p, n, [[0.007, -0.001], [0.0055, 0.003], [0, 0.005]], 8);
// Points along grid row j (moved by v towards row j + 1), every `gap` metres, `end` metres in from both ends.
// `back` puts them on the underside of the panel, facing the other way.
function along(P, j, v, { gap = 0.15, end = 0.018, hi = 0, open0 = false, back = false } = {}) {
  const N = gridNormals(P), pts = P.map(c => lerp(c[j], c[j + 1], v)), s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + len(sub(pts[i], pts[i - 1])));
  const from = open0 ? gap / 2 : end, L = s[s.length - 1] - end - from, n = Math.max(1, Math.round(L / gap));
  return Array.from({ length: n + 1 }, (_, k) => { const d = from + L * k / n; let i = 0; while (i < s.length - 2 && s[i + 1] < d) i++; const t = (d - s[i]) / (s[i + 1] - s[i]), nn = mul(norm(lerp(lerp(N[i][j], N[i][j + 1], v), lerp(N[i + 1][j], N[i + 1][j + 1], v), t)), back ? -1 : 1); return { p: add(lerp(pts[i], pts[i + 1], t), nn, hi), n: nn }; });
}
// Rod with a hex adjuster, lock nuts and an eye bolt at both ends.
function stay(a, b, r = 0.005) {
  const d = norm(sub(b, a)), L = len(sub(b, a)), W = Math.min(0.055, L * 0.28), m = (s, w, R, turn) => lathe(add(a, d, s), d, [[0, 0], [R, 0], [R, w], [0, w]], 6, turn);
  return [...rod(a, b, r), ...m(L * 0.34, W, r * 1.9), ...m(L * 0.34 - 0.009, 0.007, r * 1.7, 0.5), ...m(L * 0.34 + W + 0.002, 0.007, r * 1.7, 0.5)];
}
// Clevis: two ears on a riveted foot, with a cross bolt. `up` is the foot normal, `side` the bolt axis.
function clevis(p, up, side, far = false) {
  up = norm(up); side = norm(add(side, up, -dot(side, up))); const f = cross(up, side), box = (c, x, y, z, bevel) => slab([[-1, -1], [-1, 1], [1, -1], [1, 1]].reduce((g, [i, j]) => { g[(i + 1) / 2].push(add(add(c, side, i * x), f, j * z)); return g; }, [[], []]), { hi: y, lo: 0, bevel: far ? 0 : bevel });
  const out = box(p, 0.016, 0.004, 0.03, 0.0015); if (far) return out;
  for (const s of [-1, 1]) out.push(...solid(lathe(add(add(p, up, 0.016), side, s * 0.0075), mul(side, s), [[0, 0], [0.011, 0], [0.011, 0.0035], [0, 0.0035]], 10)), ...box(add(p, side, s * 0.00925), 0.00175, 0.016, 0.011, 0));
  out.push(...lathe(add(add(p, up, 0.016), side, -0.016), side, [[0, 0], [0.0055, 0], [0.0055, 0.005], [0.0035, 0.005], [0.0035, 0.027], [0.0055, 0.027], [0.0055, 0.032], [0, 0.032]], 6));
  for (const s of [-1, 1]) out.push(...rivet({ p: add(add(p, up, 0.004), f, s * 0.021), n: up }));
  return out;
}
const kit = { add, sub, mul, dot, cross, len, norm, lerp, quad, flip, mirror, solid, part, mirrorPart, chamfer, frames, loft, gridNormals, slab, lathe, rod, rivet, along, stay, clevis };

// ---------- the front ----------
const RAD = Math.PI / 180;
const FLOOR = 0.070; // middle of the splitter sheet; its underside is 5 mm lower, 65 mm off the ground

// One carbon sheet: a flat blade in front that folds up round the corner and ends as a low end plate against the arch lip.
// It stops 20 mm ahead of the stock splitter (header box z -2.388), so the two never share a height.
const BLADE = [[0, -2.525], [0.42, -2.513], [0.70, -2.435], [0.893, -2.25], [0.988, -2.02], [1.022, -1.645]];
const LIP = [[0.03, 0], [0.03, 0], [0.036, 8], [0.064, 40], [0.100, 72], [0.125, 84]]; // length and fold angle of the outer edge
function splitter(far) {
  const cols = frames(BLADE).map((at, k) => {
    const [L, a] = LIP[k], deep = 0.12, rows = [[-deep, FLOOR + 0.03], [-deep, FLOOR], [0, FLOOR]]; let [d, y] = [0, FLOOR];
    for (const [l, w] of far ? [[L * 0.6, a], [L * 0.4, a * 0.95]] : [[0.013, a / 3], [0.013, a * 2 / 3], [(L - 0.026) * 0.62, a], [(L - 0.026) * 0.38, a * 0.95]]) rows.push([d += l * Math.cos(w * RAD), y += l * Math.sin(w * RAD)]);
    return rows.map(r => { const p = at(...r); return k === 5 ? add(p, [0, 0, (r[1] - FLOOR) * 0.2]) : p; }); // raked tail
  });
  return loft(cols, { cut: 0.07, step: far ? 0.2 : 0.09, crown: far ? 0 : 0.012, round: far ? 1 : 3 });
}

// Air dam: painted lower lip and upper band with a wedge-shaped mouth between them, louvres behind.
// The mouth narrows to an 8 mm slit just ahead of the flare flange (z -1.85). Per station: mouth top, crease height, ledge depth into the body, louvre recess, face lean.
const DAM = [[0, -2.43], [0.40, -2.42], [0.67, -2.352], [0.845, -2.185], [0.925, -1.965], [0.938, -1.87], [0.955, -1.66]];
const MOUTH = [0.168, 0.168, 0.172, 0.178, 0.152, 0.123, 0.122], CREASE = [0.216, 0.216, 0.224, 0.238, 0.243, 0.245, 0.25], INNER = [0.198, 0.198, 0.2, 0.158, 0.138, 0.125, 0.1], BACK = [0.040, 0.040, 0.040, 0.036, 0.029, 0.023, 0.023], LEAN = [0.085, 0.085, 0.078, 0.066, 0.05, 0.046, 0.04];
function dam(far) {
  const opt = { cut: 0.06, step: far ? 0.2 : 0.07, crown: far ? 0 : 0.01, round: far ? 1 : 3 }, bev = p => far ? p : chamfer(p, 0.009), parts = [[], [], []];
  frames(DAM).forEach((at, k) => {
    const s = MOUTH[k], c = CREASE[k], b = BACK[k], lean = LEAN[k], put = p => at(...p);
    parts[0].push(bev([[-b - 0.018, FLOOR + 0.043], [-0.004, FLOOR + 0.038], [0, FLOOR + 0.003]]).map(put));
    parts[1].push(bev([[-INNER[k], c + 0.022], [-lean, c], [-lean * 0.3, s], [-b - 0.03, s - 0.005]]).map(put));
    // louvres; the first and last strips stand upright and run 10 mm behind the painted lips, so the lips cut them in a clean line. The steps fade out towards the tip of the mouth
    const base = FLOOR + 0.0435, slats = Array.from({ length: far ? 0 : 5 }, (_, j) => [-b - ((j + 1) % 2) * Math.min(0.011, (s - 0.122) * 0.24), s - 0.006 + (base - s + 0.006) * (j + 0.5) / 5]);
    parts[2].push([[-b, s + 0.01], ...(far ? [] : [[-b, s - 0.006]]), ...slats, ...(far ? [] : [[-b, base]]), [-b, FLOOR + 0.028]].map(put));
  });
  const [a, b] = parts.map(p => p[0].length), all = loft(parts[0].map((_, k) => parts.flatMap(p => p[k])), opt); // one loft: all three share their columns
  return { low: all.map(c => c.slice(0, a)), high: all.map(c => c.slice(a, a + b)), grille: all.map(c => c.slice(a + b)) };
}
// One broad body-colour pillar per side: it splits the mouth into a middle grille and two brake ducts, like the F40's own three openings.
// `end` is a dark plate just behind it, 8 mm wider, where the louvres stop in a straight line.
function pillar(d, far) {
  const hi = far ? 2 : 4, lo = far ? 1 : 2, X = 0.50, i = d.high.findIndex(c => c[hi][0] > X), [a, b] = [d.high[i - 1][hi], d.high[i][hi]], run = mul(norm(sub(b, a)), 0.07);
  const [high, low, back] = [d.high, d.low, d.grille].map(g => g[i - 1].map((p, j) => lerp(p, g[i][j], (X - a[0]) / (b[0] - a[0])))); // the cross-section at x = X
  const plate = (top, foot, wide) => [-wide, 1 + wide].map(t => [add(top, run, t), add(foot, run, t * 1.25 - 0.1)]);
  const post = slab(plate(add(high[hi], [0, 0.006, 0.004]), add(low[lo], [0, -0.004, 0.004]), 0), { lo: 0.055, bevel: far ? 0 : 0.006 });
  return { post, end: slab(plate(back[0], back.at(-1), 0.12), { hi: 0.002, lo: 0.014, bevel: 0 }) };
}

// Canard rows: z, height, inner x (inside the nose), width, end fin height. Kept under y 0.37, below the clear headlight covers, and
// behind the F40's own brake duct (x 0.58 to 0.75).
const CANARD = [[-2.10, 0.268, 0.800, 0.016, 0.004], [-1.98, 0.268, 0.81, 0.138, 0.028], [-1.84, 0.281, 0.83, 0.176, 0.054], [-1.70, 0.302, 0.845, 0.185, 0.068]];
function canard(far) {
  const opt = { cut: 0.05, step: far ? 0.2 : 0.07, crown: far ? 0 : 0.01, round: far ? 0 : 2 };
  const blade = loft(CANARD.map(([z, y, xi, w]) => (far ? [0, 1] : [0, 0.5, 1]).map(t => [xi + w * t, y + w * 0.09 * t * t, z])), opt);
  // the fin starts a little below the blade, leans out, and ends in a raked tail
  const fin = loft(CANARD.map(([z, y, xi, w, h], i) => (far ? [0, 1] : [0, 0.5, 1]).map(t => [xi + w - 0.004 + h * t * 0.2, y + w * 0.09 - h * 0.24 + h * 1.24 * t, z + (i === 3 ? 0.045 * (t - 0.1) : 0)])), opt);
  return { blade, fin };
}

function build({ detail = 'near' } = {}) {
  const far = detail === 'far', both = t => [...t, ...mirror(t)], d = dam(far), c = canard(far), { post, end } = pillar(d, far);
  const panel = g => slab(g, { lo: (i, j) => j ? 0.008 : 0.0035, open0: true, bevel: far ? 0 : 0.0025 }); // row 0 is the edge on the body
  const metal = [], foot = [0.27, FLOOR + 0.005, -2.485], head = [0.27, 0.196, -2.362]; // short stays from the blade to the dam, both our own parts
  metal.push(...clevis(foot, [0, 1, 0], [1, 0, 0], far), ...(far ? rod : stay)(add(foot, [0, 0.016, 0]), head, 0.0055));
  if (!far) {
    metal.push(...lathe(head, [0, 0.76, -0.65], [[0, -0.004], [0.017, -0.004], [0.017, 0.003], [0.013, 0.006], [0.008, 0.006], [0.007, 0.013], [0, 0.013]], 12));
    for (const r of along(d.high, 0, 0.8, { open0: true })) if (r.p[2] < -2.14) metal.push(...rivet(r)); // none under the canard or the fender's edge
  }
  const canards = part('CANARDS_L', 'carbon', [...slab(c.blade, { hi: 0.004, lo: 0.004, bevel: far ? 0 : 0.0025 }), ...slab(c.fin, { hi: 0.003, lo: 0.003, bevel: far ? 0 : 0.0015 })]);
  return [
    part('SPLITTER', 'carbon', both(slab(splitter(far), { hi: 0.005, lo: 0.005, open0: true, bevel: far ? 0 : 0.003 }))),
    part('AIR_DAM', 'paint', both([...panel(d.low), ...panel(d.high), ...post]), 75),
    part('AIR_DAM_GRILLE', 'plastic', both([...slab(d.grille, { lo: 0.004, open0: true, bevel: 0 }), ...(far ? [] : end)]), 20),
    canards, mirrorPart(canards, 'CANARDS_R'),
    part('FRONT_HARDWARE', 'metal', both(metal), 56),
  ];
}
module.exports = { build, kit };
