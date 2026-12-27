// F40 drift kit, front: deep splitter with upturned end plates, slotted air dam, two canards per side, stays.
// Original shapes. The small mesh kit at the top is exported as `kit` and shared with skirts.js.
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
// hole(i, j) cuts out cells and closes the cut with walls.
function slab(P, { hi = 0, lo = 0.008, bevel = 0.0025, open0 = false, hole = () => false } = {}) {
  const N = gridNormals(P), ni = P.length - 1, nj = P[0].length - 1, tris = [];
  if (open0) N[0] = N[0].map(n => [0, n[1], n[2]]); // keep the open edge on the centre plane
  const inset = (i, j) => { let p = P[i][j]; if (!bevel) return p; const pull = q => { p = add(p, norm(sub(q, P[i][j])), bevel); }; if (i === ni) pull(P[i - 1][j]); if (!i && !open0) pull(P[1][j]); if (!j) pull(P[i][1]); if (j === nj) pull(P[i][j - 1]); return p; };
  const top = P.map((c, i) => c.map((_, j) => add(inset(i, j), N[i][j], hi))), bot = P.map((c, i) => c.map((_, j) => add(inset(i, j), N[i][j], -lo)));
  for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) {
    if (!hole(i, j)) { tris.push(...quad(top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]), ...quad(bot[i][j + 1], bot[i + 1][j + 1], bot[i + 1][j], bot[i][j])); continue; }
    for (const [a, b, c, d, u, v] of [[i, j, i + 1, j, i, j - 1], [i + 1, j, i + 1, j + 1, i + 1, j], [i + 1, j + 1, i, j + 1, i, j + 1], [i, j + 1, i, j, i - 1, j]]) if (!hole(u, v)) tris.push(...quad(top[a][b], top[c][d], bot[c][d], bot[a][b]));
  }
  const rim = []; for (let i = 0; i <= ni; i++) rim.push([i, 0]); for (let j = 1; j <= nj; j++) rim.push([ni, j]); for (let i = ni - 1; i >= 0; i--) rim.push([i, nj]); if (!open0) for (let j = nj - 1; j >= 0; j--) rim.push([0, j]);
  const rings = [([i, j]) => bot[i][j], ...(bevel ? [([i, j]) => add(P[i][j], N[i][j], bevel - lo), ([i, j]) => add(P[i][j], N[i][j], hi - bevel)] : []), ([i, j]) => top[i][j]];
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
function along(P, j, v, { gap = 0.09, end = 0.018, hi = 0, open0 = false, back = false } = {}) {
  const N = gridNormals(P), pts = P.map(c => lerp(c[j], c[j + 1], v)), s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + len(sub(pts[i], pts[i - 1])));
  const from = open0 ? gap / 2 : end, L = s[s.length - 1] - end - from, n = Math.max(1, Math.round(L / gap));
  return Array.from({ length: n + 1 }, (_, k) => { const d = from + L * k / n; let i = 0; while (i < s.length - 2 && s[i + 1] < d) i++; const t = (d - s[i]) / (s[i + 1] - s[i]), nn = mul(norm(lerp(lerp(N[i][j], N[i][j + 1], v), lerp(N[i + 1][j], N[i + 1][j + 1], v), t)), back ? -1 : 1); return { p: add(lerp(pts[i], pts[i + 1], t), nn, hi), n: nn }; });
}
// Rod with a hex adjuster, lock nuts and an eye bolt at both ends.
function stay(a, b, r = 0.005) {
  const d = norm(sub(b, a)), L = len(sub(b, a)), m = (s, w, R, turn) => lathe(add(a, d, s), d, [[0, 0], [R, 0], [R, w], [0, w]], 6, turn);
  return [...rod(a, b, r), ...m(L * 0.32, 0.055, r * 1.9), ...m(L * 0.32 - 0.009, 0.007, r * 1.7, 0.5), ...m(L * 0.32 + 0.057, 0.007, r * 1.7, 0.5)];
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
// Height of a grid surface at plan position (x, z), or null when the grid does not cover it.
function heightOn(P, x, z) {
  for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j + 1 < P[0].length; j++) for (const [a, b, c] of quad(P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1])) {
    const D = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(D) < 1e-9) continue;
    const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / D, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / D;
    if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) return u * a[1] + v * b[1] + (1 - u - v) * c[1];
  }
  return null;
}
const kit = { add, sub, mul, dot, cross, len, norm, lerp, quad, flip, mirror, solid, part, mirrorPart, chamfer, frames, loft, gridNormals, slab, lathe, rod, rivet, along, stay, clevis, heightOn };

// ---------- the front ----------
const RAD = Math.PI / 180;

// One carbon sheet: a flat blade in front that folds up round the corner into the end plate. The inner edge turns up into the floor.
function splitter(far) {
  const path = [[0, -2.535], [0.38, -2.527], [0.68, -2.458], [0.925, -2.25], [1.025, -1.97], [1.056, -1.64]];
  const lip = [[0.04, 0], [0.04, 0], [0.05, 8], [0.1, 50], [0.185, 82], [0.23, 87]], Y = 0.057; // lip: length, fold angle
  const cols = frames(path).map((at, k) => {
    const [L, a] = lip[k], deep = k < 3 ? 0.235 : 0.2, rows = far ? [[-deep, Y + 0.045], [-deep, Y], [0, Y]] : [[-deep, Y + 0.045], [-deep, Y], [-0.1, Y], [0, Y]]; let [d, y] = [0, Y];
    for (const [l, w] of far ? [[L * 0.6, a], [L * 0.4, a * 0.8]] : [[0.013, a / 3], [0.013, a * 2 / 3], [(L - 0.026) * 0.62, a], [(L - 0.026) * 0.38, a * 0.76]]) rows.push([d += l * Math.cos(w * RAD), y += l * Math.sin(w * RAD)]);
    return rows.map(r => at(...r));
  });
  return loft(cols, { cut: 0.03, step: far ? 0.2 : 0.09, crown: far ? 0 : 0.012, round: far ? 1 : 2 });
}

// Air dam: painted lower lip and upper band with a wedge-shaped slot between them, louvres behind.
// The slot closes just ahead of the flare flange (z -1.85). Per station: slot top, crease height, ledge depth into the body, louvre recess, face lean.
const DAM = [[0, -2.43], [0.38, -2.424], [0.665, -2.365], [0.845, -2.19], [0.925, -1.965], [0.938, -1.87], [0.955, -1.66]];
const SLOT = [0.152, 0.152, 0.158, 0.168, 0.14, 0.099, 0.099], CREASE = [0.2, 0.2, 0.21, 0.23, 0.238, 0.24, 0.246], INNER = [0.198, 0.198, 0.2, 0.158, 0.138, 0.125, 0.1], BACK = [0.032, 0.032, 0.032, 0.03, 0.02, 0.012, 0.012], LEAN = [0.085, 0.085, 0.078, 0.066, 0.05, 0.046, 0.04];
function dam(far) {
  const opt = { cut: 0.025, step: far ? 0.2 : 0.07, crown: far ? 0 : 0.01, round: far ? 1 : 2 }, bev = p => far ? p : chamfer(p, 0.009), parts = [[], [], []];
  frames(DAM).forEach((at, k) => {
    const s = SLOT[k], c = CREASE[k], b = BACK[k], lean = LEAN[k], put = p => at(...p);
    parts[0].push(bev([[-b - 0.018, 0.102], [-0.004, 0.097], [0, 0.06]]).map(put));
    parts[1].push(bev([[-INNER[k], c + 0.022], [-lean, c], [-lean * 0.3, s], [-b - 0.03, s - 0.005]]).map(put));
    parts[2].push(Array.from({ length: far ? 2 : 7 }, (_, j) => put([-b - (j % 2) * b * 0.4, s - (s - 0.1) * j / (far ? 1 : 6)])));
  });
  const [a, b] = parts.map(p => p[0].length), all = loft(parts[0].map((_, k) => parts.flatMap(p => p[k])), opt); // one loft: all three share their columns
  return { low: all.map(c => c.slice(0, a)), high: all.map(c => c.slice(a, a + b)), grille: all.map(c => c.slice(a + b)) };
}
// Posts across the slot. Column i of both bands is the same station.
function posts(d, far) {
  if (far) return [];
  const n = d.low.length - 1, mids = [0.17, 0.35, 0.53, 0.68].map(t => Math.round(t * n)), out = [];
  for (const i of mids) {
    const lo = d.low[i], hi = d.high[i], back = d.grille[i], o1 = lerp(lo[1], lo[2], 0.5), o2 = hi[4], next = sub(d.high[i + 1][3], d.high[i][3]), run = mul(norm(next), 0.03);
    out.push(...slab([[add(o1, [0, -0.006, 0]), add(add(o2, run), [0, 0.006, 0])], [add(back[6], [0, -0.006, 0]), add(add(back[0], run), [0, 0.006, 0])]], { hi: 0.006, lo: 0.006, bevel: 0.003 }));
  }
  return out;
}

// Canard rows: z, height, inner x (inside the nose), width, end fin height.
const LOWER = [[-2.17, 0.262, 0.655, 0.04, 0.014], [-2.03, 0.268, 0.72, 0.19, 0.045], [-1.87, 0.294, 0.8, 0.24, 0.09], [-1.7, 0.346, 0.845, 0.24, 0.13]];
const UPPER = [[-2.045, 0.402, 0.68, 0.045, 0.012], [-1.94, 0.409, 0.725, 0.165, 0.036], [-1.82, 0.434, 0.775, 0.2, 0.07], [-1.7, 0.48, 0.81, 0.2, 0.1]];
function canard(rows, far) {
  const opt = { cut: 0.03, step: far ? 0.2 : 0.07, crown: far ? 0 : 0.01, round: far ? 0 : 1 }, tip = ([, y, xi, w]) => [xi + w, y + w * 0.09];
  const blade = loft(rows.map(r => { const [z, y, xi, w] = r; return (far ? [0, 1] : [0, 0.5, 1]).map(t => [xi + w * t, y + w * 0.09 * t * t, z]); }), opt);
  // the fin starts a little below the blade, leans out, and ends in a raked tail
  const fin = loft(rows.map((r, i) => { const [x, y] = tip(r), h = r[4], z = r[0]; return (far ? [0, 1] : [0, 0.5, 1]).map(t => [x - 0.004 + (h * t) * 0.2, y - h * 0.24 + h * 1.24 * t, z + (i === 3 ? 0.045 * (t - 0.25) : 0)]); }), opt);
  return { blade, fin };
}

function build({ detail = 'near' } = {}) {
  const far = detail === 'far', half = g => slab(g, { hi: 0.005, lo: 0.005, open0: true, bevel: far ? 0 : 0.003 }), panel = g => slab(g, { lo: 0.008, open0: true, bevel: far ? 0 : 0.0025 });
  const both = t => [...t, ...mirror(t)], sp = splitter(far), d = dam(far), low = canard(LOWER, far), up = canard(UPPER, far);

  // carbon on the splitter: two fences on the blade and a dive plane outside the end plate
  const carbon = half(sp), sheet = { hi: 0.003, lo: 0.003, bevel: far ? 0 : 0.0015 };
  const fence = (x, z0, z1, h) => slab([0, 0.4, 0.85, 1].map(t => [0, 1].map(j => [x + 0.03 * t + j * h * t * 0.15, 0.058 + j * Math.max(0.005, h * Math.min(1, t * 1.18)), z0 + (z1 - z0) * t + (t === 1 ? 0.012 * j : 0)])), sheet);
  carbon.push(...fence(0.5, -2.525, -2.385, 0.052), ...fence(0.76, -2.40, -2.275, 0.045));
  carbon.push(...slab(loft([[-2.06, 0.125, 1.006, 0.014], [-1.9, 0.13, 1.036, 0.045], [-1.655, 0.162, 1.055, 0.045]].map(([z, y, x, w]) => [[x, y, z], [x + w, y + w * 0.12, z]]), { cut: 0.03, step: far ? 1 : 0.08, round: far ? 0 : 1 }), sheet));

  // metal: stays from blade to nose, canard links, rivets
  const metal = [], foot = [0.3, 0.062, -2.515], eye = add(foot, [0, 0.016, 0]), head = [0.262, 0.37, -2.14];
  metal.push(...clevis(foot, [0, 1, 0], [1, 0, 0], far), ...(far ? rod(eye, head, 0.006, 4) : stay(eye, head, 0.006)));
  const link = [[1.0, 0.058, -1.825], [0.915, 0.46, -1.835]], dir = norm(sub(link[1], link[0]));
  metal.push(...rod(link[0], add(link[1], dir, 0.03), 0.005, far ? 4 : 8));
  if (!far) {
    metal.push(...lathe(lerp(eye, head, 0.745), [0, 0.52, -0.86], [[0, -0.03], [0.021, -0.03], [0.021, 0.002], [0.017, 0.005], [0.009, 0.005], [0.0075, 0.014], [0, 0.014]], 12));
    const nut = p => [-1, 1].forEach(s => metal.push(...lathe(add(p, dir, s * 0.004), mul(dir, s), [[0, 0], [0.012, 0], [0.012, 0.0015], [0.0095, 0.0015], [0.0095, 0.009], [0, 0.009]], 6)));
    for (const { blade } of [low, up]) { let t = 0.5; for (let n = 0; n < 12; n++) { const p = lerp(link[0], link[1], t), y = heightOn(blade, p[0], p[2]); if (y === null) { t = Math.min(1.05, t + 0.05); continue; } t += (y - p[1]) / (link[1][1] - link[0][1]); } nut(lerp(link[0], link[1], t)); }
    const rows = [along(d.high, 0, 0.8, { open0: true }), along(sp, 2, 0.3, { hi: 0.005, open0: true })];
    rows.push(along(sp, 5, 0.1, { hi: 0.005, back: true }).filter(r => r.p[2] > -2.06));
    for (const g of [low, up]) rows.push(along(g.blade, 0, 0.62, { hi: 0.004 }), along(g.fin, 0, 0.55, { hi: 0.003, back: true, gap: 0.12, end: 0.09 }));
    for (const r of rows.flat()) metal.push(...rivet(r));
  }
  const blade = { hi: 0.004, lo: 0.004, bevel: far ? 0 : 0.0025 };
  const canards = part('CANARDS_L', 'carbon', [low, up].flatMap(g => [...slab(g.blade, blade), ...slab(g.fin, sheet)]));
  return [
    part('SPLITTER', 'carbon', both(carbon)),
    part('AIR_DAM', 'paint', both([...panel(d.low), ...panel(d.high), ...posts(d, far)])),
    part('AIR_DAM_GRILLE', 'plastic', both(slab(d.grille, { lo: 0.004, open0: true, bevel: 0 })), 20),
    canards, mirrorPart(canards, 'CANARDS_R'),
    part('FRONT_HARDWARE', 'metal', both(metal), 56),
  ];
}
module.exports = { build, kit };
