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
// `lo` may be a function (i, j), for a panel that gets thinner towards an edge. hole(i, j) cuts out cells and closes the cut with walls,
// unless walls is false: then the caller fills the cut itself.
function slab(P, { hi = 0, lo = 0.008, bevel = 0.0025, open0 = false, hole = () => false, walls = true } = {}) {
  const N = gridNormals(P), ni = P.length - 1, nj = P[0].length - 1, tris = [], depth = typeof lo === 'function' ? lo : () => lo, cut = (i, j) => Math.min(bevel, 0.35 * (hi + depth(i, j)));
  if (open0) N[0] = N[0].map(n => [0, n[1], n[2]]); // keep the open edge on the centre plane
  const inset = (i, j) => { let p = P[i][j]; if (!bevel) return p; const pull = q => { p = add(p, norm(sub(q, P[i][j])), cut(i, j)); }; if (i === ni) pull(P[i - 1][j]); if (!i && !open0) pull(P[1][j]); if (!j) pull(P[i][1]); if (j === nj) pull(P[i][j - 1]); return p; };
  const top = P.map((c, i) => c.map((_, j) => add(inset(i, j), N[i][j], hi))), bot = P.map((c, i) => c.map((_, j) => add(inset(i, j), N[i][j], -depth(i, j))));
  for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) {
    if (!hole(i, j)) { tris.push(...quad(top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]), ...quad(bot[i][j + 1], bot[i + 1][j + 1], bot[i + 1][j], bot[i][j])); continue; }
    if (!walls) continue;
    for (const [a, b, c, d, u, v] of [[i, j, i + 1, j, i, j - 1], [i + 1, j, i + 1, j + 1, i + 1, j], [i + 1, j + 1, i, j + 1, i, j + 1], [i, j + 1, i, j, i - 1, j]]) if (!hole(u, v)) tris.push(...quad(top[a][b], top[c][d], bot[c][d], bot[a][b]));
  }
  const rim = []; for (let i = 0; i <= ni; i++) rim.push([i, 0]); for (let j = 1; j <= nj; j++) rim.push([ni, j]); for (let i = ni - 1; i >= 0; i--) rim.push([i, nj]); if (!open0) for (let j = nj - 1; j >= 0; j--) rim.push([0, j]);
  const rings = [([i, j]) => bot[i][j], ...(bevel ? [([i, j]) => add(P[i][j], N[i][j], cut(i, j) - depth(i, j)), ([i, j]) => add(P[i][j], N[i][j], hi - cut(i, j))] : []), ([i, j]) => top[i][j]];
  for (let k = 0; k + 1 < rim.length; k++) for (let r = 0; r + 1 < rings.length; r++) tris.push(...quad(rings[r](rim[k]), rings[r](rim[k + 1]), rings[r + 1](rim[k + 1]), rings[r + 1](rim[k])));
  return solid(tris);
}
// The same grid as a bare skin without thickness, for places whose back nobody sees.
const sheet = P => { const tris = []; for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j + 1 < P[0].length; j++) tris.push(...quad(P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1])); return tris; };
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
const kit = { add, sub, mul, dot, cross, len, norm, lerp, quad, flip, mirror, solid, part, mirrorPart, chamfer, frames, loft, gridNormals, slab, sheet, lathe, rod, rivet, along, stay, clevis };

// ---------- the front ----------
// One wedge from the splitter's tip to the edge of the stock mouth: the blade climbs into the bumper, the bumper is a single raked face
// (43 degrees) that dives under the mouth, and two painted fangs run down it on the F40's own pillars, between mouth and brake ducts.
const RAD = Math.PI / 180;
const FLOOR = 0.070; // middle of the splitter sheet; its underside is 5 mm lower, 65 mm off the ground

// Foot line of the bumper and outer edge of the blade in plan, station by station. Towards the fender the bumper already turns outwards, so that it
// runs into the fender's front face without a step; the blade under it goes on straight.
const DAM = [[0, -2.392], [0.40, -2.378], [0.63, -2.305], [0.81, -2.140], [0.897, -1.985], [0.940, -1.87], [0.992, -1.725]];
const BLADE = [[0, -2.505], [0.42, -2.493], [0.69, -2.415], [0.890, -2.235], [0.972, -2.06], [1.002, -1.90], [1.022, -1.618]];
const LIP = [[0.03, 0], [0.03, 0], [0.034, 6], [0.050, 28], [0.092, 60], [0.135, 77], [0.170, 84]]; // length and fold angle of the outer edge

// A grid that runs outwards from the centre line, with extra columns every `gap` metres from x0 to x1 (measured along row j).
function columnsAt(P, j, x0, x1, gap) {
  const x = c => c[j][0], cut = v => { const i = P.findIndex(c => x(c) > v); return P[i].map((q, k) => lerp(P[i - 1][k], q, (v - x(P[i - 1])) / (x(P[i]) - x(P[i - 1])))); }, n = Math.round((x1 - x0) / gap);
  return [...P.filter(c => x(c) < x0 - 0.008), ...Array.from({ length: n + 1 }, (_, i) => cut(x0 + (x1 - x0) * i / n)), ...P.filter(c => x(c) > x1 + 0.008)];
}
const ease = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// One carbon sheet. It lies over the stock splitter (header box z -2.388), climbs from the blade to the foot of the bumper, and folds up
// round the corner into a tall end plate whose tail stands parallel to the arch lip.
function splitter(far) {
  const inner = frames([...DAM.slice(0, -1), [0.955, -1.66]]), cols = frames(BLADE).map((at, k) => {
    const [L, a] = LIP[k], foot = inner[k], rows = [[-0.06, 0.042], ...(far ? [[0.010, 0.041], [0.056, 0.004]] : [[-0.027, 0.042], [0.006, 0.041], [0.022, 0.029], [0.042, 0.014], [0.066, 0.004]])].map(([d, h]) => foot(d, FLOOR + h)); if (!far) rows.push(lerp(rows.at(-1), at(0, FLOOR), 0.45).map((v, i) => i === 1 ? FLOOR + 0.001 : v)); rows.push(at(0, FLOOR)); let [d, y] = [0, FLOOR];
    for (const [l, w] of far ? [[0.026, a / 2], [L - 0.026, a * 0.98]] : [[0.013, a / 3], [0.013, a * 2 / 3], [(L - 0.026) * 0.62, a], [(L - 0.026) * 0.38, a * 0.95]]) rows.push(at(d += l * Math.cos(w * RAD), y += l * Math.sin(w * RAD)));
    return rows;
  });
  const P = loft(cols, { cut: 0.08, step: far ? 0.2 : 0.07, crown: far ? 0 : 0.014, round: far ? 1 : 4 });
  // Under each fang the sheet swells a little, so that the fang stands on one easy curve from its tip to the grille instead of on blade, ramp and shelf in turn.
  return columnsAt(P, far ? 3 : 4, FANG.x - 0.14, FANG.x + 0.12, far ? 0.065 : 0.013).map(c => c.map(([x, y, z]) => [x, footAt(x, z) + (y - footAt(x, z)) * ease(Math.abs(x - fangX(z)), 0.034, 0.125), z]));
}

// Bumper face. Per station, as [distance behind the foot line, height]: S lower edge of the painted bar, C its upper edge, I the end inside the stock nose.
const S = [[0.080, 0.183], [0.080, 0.183], [0.078, 0.182], [0.058, 0.176], [0.030, 0.150], [0.0138, 0.123], [0.012, 0.122]];
const C = [[0.126, 0.222], [0.126, 0.222], [0.124, 0.218], [0.094, 0.224], [0.064, 0.238], [0.046, 0.245], [0.040, 0.25]];
const I = [[0.165, 0.224], [0.165, 0.224], [0.170, 0.222], [0.158, 0.236], [0.135, 0.256], [0.125, 0.267], [0.100, 0.272]];
function dam(far) {
  const opt = { cut: 0.06, step: far ? 0.2 : 0.07, crown: far ? 0 : 0.01, round: far ? 1 : 3 }, bev = p => far ? p : chamfer(p, 0.009), parts = [[], []];
  frames(DAM).forEach((at, k) => {
    const put = p => at(-p[0], p[1]), [s, c, i] = [S[k], C[k], I[k]], b = k > 4 ? 0.023 : 0.030, top = [s[0] + b, s[1] + 0.008], low = [b * 0.9, FLOOR + 0.036];
    parts[0].push(bev([i, c, s, [s[0] + b + 0.030, s[1] - 0.005]]).map(put));
    // louvres, leaning with the face: five steps that fade out towards the tip of the opening
    const n = far ? 8 : 10, deep = Math.min(0.011, Math.max(0, s[1] - 0.122) * 0.24);
    parts[1].push(Array.from({ length: n + 1 }, (_, j) => { const t = j / n, q = lerp(top, low, t); return [q[0] + (j % 2 ? deep : 0), q[1]]; }).map(put));
  });
  const a = parts[0][0].length, all = loft(parts[0].map((_, k) => parts.flatMap(p => p[k])), opt);
  // The louvres stop 3 mm short of each fang, on a face level with their edges, so that they and the paint meet in one straight line.
  const plain = all.map(c => c.slice(a)), row = (j, x) => { const i = plain.findIndex(c => c[j][0] > x), [p, q] = [plain[i - 1][j], plain[i][j]]; return lerp(p, q, (x - p[0]) / (q[0] - p[0])); };
  const post = [[-1, 0.02], [-1, 0.005], [-1, 0.003], [1, 0.003], [1, 0.005], [1, 0.02]].map(([side, gap]) => {
    const c = plain[0].map((_, j) => { const [, y, z] = row(j - j % 2, FANG.x); return row(j, flank(y, z, side)[0] + side * gap); }); return gap > 0.004 ? c : c.map((p, j) => j % 2 ? lerp(c[j - 1], c[j + 1], 0.5) : p);
  });
  const grille = [...plain.filter(c => c.every((p, j) => p[0] < post[0][j][0] - 0.004)), ...post, ...plain.filter(c => c.every((p, j) => p[0] > post[5][j][0] + 0.004))];
  return { high: all.map(c => c.slice(0, a)), grille };
}

// Fang: an upright painted knife from the blade to the top of the mouth. Its front edge is one hollow curve through foot, bow and head
// [z, height]; it grows wider backwards and stands on the body between mouth and brake duct.
const FANG = { x: 0.495, toe: 0.020, foot: [-2.470, 0.076], bow: [-2.312, 0.160], head: [-2.200, 0.342], half: 0.030 };
const fangX = z => FANG.x - FANG.toe * (1 - (z - FANG.foot[0]) / 0.28); // its middle line leans inwards towards the tip
const footAt = (x, z) => { const back = DAM[1][1] + (DAM[2][1] - DAM[1][1]) * (x - DAM[1][0]) / (DAM[2][0] - DAM[1][0]) + 0.027, s = (z - FANG.foot[0]) / (back - FANG.foot[0]); return FLOOR + 0.042 * Math.min(1, Math.max(0, s)) ** 1.25; }; // the curve it stands on
function fangRow(y) { // cross-section at height y: six points round the front, from the inner back corner to the outer one
  const { x, toe, foot, bow, head, half } = FANG, a = foot[1] - 2 * bow[1] + head[1], b = bow[1] - foot[1], t = (Math.sqrt(b * b + a * (y - foot[1])) - b) / a, z = lerp(lerp(foot, bow, t), lerp(bow, head, t), t)[0], back = -2.150 - 0.08 * (1 - t), at = (w, zz) => [x - toe * (1 - (zz - foot[0]) / (back - foot[0])) + w, y, zz];
  const e = 0.0035, L = 0.7 * (back - z); return [at(-half, back), at(-half * 0.92, z + L), at(-e, z + 0.002), at(e, z + 0.002), at(half * 0.92, z + L), at(half, back)];
}
const flank = (y, z, side) => { const r = fangRow(y), l = side > 0 ? r.slice(3) : [r[2], r[1], r[0]], i = Math.max(1, l.findIndex(p => p[2] > z)); return lerp(l[i - 1], l[i], (z - l[i - 1][2]) / (l[i][2] - l[i - 1][2])); }; // point on its side, 1 outer, -1 inner
function fang(far) {
  const n = far ? 6 : 14, rows = Array.from({ length: n + 1 }, (_, i) => fangRow(FANG.foot[1] + (FANG.head[1] - FANG.foot[1]) * i / n));
  const tris = []; for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) tris.push(...quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]));
  for (const [r, s] of [[rows[0], 1], [rows[n], -1]]) for (let j = 1; j < 5; j++) tris.push(s > 0 ? [r[0], r[j + 1], r[j]] : [r[0], r[j], r[j + 1]]);
  for (let i = 0; i < n; i++) tris.push(...quad(rows[i][5], rows[i][0], rows[i + 1][0], rows[i + 1][5]));
  return solid(tris);
}

// Canard rows: z, height, inner x (inside the nose), width, end fin height. Kept under y 0.37, below the clear headlight covers, and
// behind the F40's own brake duct (x 0.58 to 0.75).
const CANARD = [[-2.12, 0.266, 0.796, 0.016, 0.004], [-1.98, 0.267, 0.81, 0.152, 0.034], [-1.84, 0.281, 0.83, 0.196, 0.066], [-1.69, 0.304, 0.845, 0.210, 0.086]];
function canard(far) {
  const opt = { cut: 0.05, step: far ? 0.2 : 0.07, crown: far ? 0 : 0.01, round: far ? 0 : 2 };
  const blade = loft(CANARD.map(([z, y, xi, w]) => (far ? [0, 1] : [0, 0.5, 1]).map(t => [xi + w * t, y + w * 0.09 * t * t, z])), opt);
  // the fin starts a little below the blade, leans out, and ends in a raked tail
  const fin = loft(CANARD.map(([z, y, xi, w, h], i) => (far ? [0, 1] : [0, 0.5, 1]).map(t => [xi + w - 0.004 + h * t * 0.2, y + w * 0.09 - h * 0.24 + h * 1.24 * t, z + (i === 3 ? 0.045 * (t - 0.1) : 0)])), opt);
  return { blade, fin };
}

// Two parts of the same material as one.
const join = (a, b) => ({ ...a, positions: [...a.positions, ...b.positions], normals: [...a.normals, ...b.normals], uvs: [...a.uvs, ...b.uvs], indices: [...a.indices, ...b.indices.map(i => i + a.positions.length / 3)] });

function build({ detail = 'near' } = {}) {
  const far = detail === 'far', both = t => [...t, ...mirror(t)], d = dam(far), c = canard(far);
  // three bolts a side hold each fang, in a line 15 mm above its foot
  const metal = [-2.390, -2.360, -2.330].flatMap(z => [1, -1].flatMap(side => {
    const y = footAt(FANG.x, z) + 0.020, o = flank(y, z, side), n = mul(norm(cross(sub(flank(y + 0.005, z, side), o), sub(flank(y, z + 0.005, side), o))), side); return far ? lathe(o, n, [[0.007, -0.001], [0, 0.005]], 5) : rivet({ p: o, n });
  }));
  const canards = part('CANARDS_L', 'carbon', [...slab(c.blade, { hi: 0.004, lo: 0.004, bevel: far ? 0 : 0.0025 }), ...slab(c.fin, { hi: 0.003, lo: 0.003, bevel: far ? 0 : 0.0015 })]);
  return [
    part('SPLITTER', 'carbon', both(slab(splitter(far), { hi: 0.005, lo: 0.005, open0: true, bevel: far ? 0 : 0.003 }))),
    join(part('AIR_DAM', 'paint', both(slab(d.high, { lo: (i, j) => j ? 0.008 : 0.0035, open0: true, bevel: far ? 0 : 0.0025 })), 75), part('AIR_DAM', 'paint', both(fang(far)), 30)),
    part('AIR_DAM_GRILLE', 'plastic', both(far ? sheet(d.grille) : slab(d.grille, { lo: 0.004, open0: true, bevel: 0 })), 20),
    canards, mirrorPart(canards, 'CANARDS_R'),
    part('FRONT_HARDWARE', 'metal', both(metal), 56),
  ];
}
module.exports = { build, kit };
