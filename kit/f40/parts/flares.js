// Box-flared over-fenders for the F40 kit (contract: kit/CONTRACT.md).
// Each fender is one thick shell swept around the arch: face -> chamfer -> roof -> crease -> riveted flange -> tuck into the body.
// Only the left side (x > 0) is modelled; the right side is its exact mirror. `node flares.js` runs the clearance and mesh checks.
'use strict';

// ---------- small vector kit ----------
const add = (a, b, s = 1) => a.map((v, k) => v + b[k] * s), sub = (a, b) => add(a, b, -1), mul = (a, s) => a.map(v => v * s);
const dot = (a, b) => a.reduce((t, v, k) => t + v * b[k], 0), len = a => Math.hypot(...a), unit = a => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t), bez = (a, b, c, t) => mix(mix(a, b, t), mix(b, c, t), t);
const mean = l => mul(l.reduce((a, b) => add(a, b)), 1 / l.length);
const uniq = list => [...list].sort((a, b) => a - b).filter((v, i, l) => !i || v - l[i - 1] > 1e-6);

// ---------- shape tables (metres, left side) ----------
// One row per corner: o = shoulder outline in side view [z, y], r = corner blend, a = flange edge on the body, n = body normal there, d = tuck depth.
const c = (o, r, a, n, d = 0.04) => ({ o, r, a, n, d });
const SHAPES = {
  front: {
    lip: 0.347, xMax: 1.054, taper: [0.022, 0.022], tumble: 0.016, tuckLow: 0.020, chamfer: 0.026, standoff: 0.012, inward: [[0, 0.075], [20, 0.060], [40, 0.036], [60, 0.022], [90, 0.020]],
    corners: [
      c([-1.715, 0.10], 0, [0.906, 0.10, -1.845], [1, 0, -0.1]),
      c([-1.697, 0.24], 0, [0.872, 0.26, -1.825], [0.87, 0.31, -0.38]),
      c([-1.675, 0.40], 0.018, [0.820, 0.426, -1.806], [0.87, 0.31, -0.38]),
      c([-1.585, 0.521], 0, [0.823, 0.571, -1.68], [0.55, 0.69, -0.46], 0.026), // shallow from here back: at full lock the tyre swings forward under this edge
      c([-1.50, 0.634], 0, [0.737, 0.614, -1.59], [0.15, 0.95, -0.32], 0.020),
      c([-1.44, 0.715], 0.02, [0.665, 0.640, -1.52], [0, 0.95, -0.25], 0.017),
      c([-1.2255, 0.732], 0, [0.655, 0.675, -1.2255], [0.06, 1, -0.08], 0.017), // shallow here: full bump puts the tyre just under the body skin
      c([-1.02, 0.748], 0.02, [0.665, 0.706, -0.95], [0.1, 1, -0.1], 0.035),
      c([-0.95, 0.669], 0, [0.790, 0.688, -0.87], [0.13, 0.99, 0], 0.035),
      c([-0.87, 0.579], 0, [0.900, 0.677, -0.78], [0.65, 0.76, 0], 0.06),
      c([-0.80, 0.50], 0.018, [0.925, 0.519, -0.72], [1, 0.2, 0], 0.08), // deep: the body may step in behind the bonnet edge
      c([-0.797, 0.39], 0, [0.943, 0.40, -0.72], [1, 0, 0]),
      c([-0.79, 0.10], 0, [0.909, 0.10, -0.72], [1, 0, 0]),
    ],
    holes: [{ kind: 'louvre', u0: 5.2, u1: 6.84, w0: 0.09, w1: 0.47 }, { kind: 'louvre', u0: 5.2, u1: 6.84, w0: 0.53, w1: 0.91 }, { kind: 'vent', u0: 8.1, u1: 9.86, w0: 0.09, w1: 0.91, depth: 0.018 }],
  },
  rear: {
    lip: 0.362, xMax: 1.143, taper: [0.030, 0.036], tumble: 0.022, tuckLow: 0.024, chamfer: 0.030, standoff: 0.012, inward: [[0, 0.150], [5, 0.150], [12, 0.050], [18, 0.014], [90, 0.014]],
    corners: [
      c([0.735, 0.10], 0, [0.904, 0.10, 0.665], [1, -0.1, 0]),
      c([0.684, 0.382], 0, [0.948, 0.405, 0.61], [1, 0, 0]),
      c([0.625, 0.70], 0.018, [0.908, 0.715, 0.54], [0.9, 0.42, 0]),
      c([0.77, 0.76], 0, [0.894, 0.750, 0.70], [0.6, 0.8, 0]),
      c([0.92, 0.822], 0.022, [0.80, 0.776, 0.90], [0, 1, 0], 0.03),
      c([1.66, 0.885], 0.022, [0.82, 0.781, 1.60], [0.06, 1, 0], 0.03),
      c([1.735, 0.800], 0, [0.905, 0.783, 1.71], [0.75, 0.66, 0]),
      c([1.805, 0.720], 0, [0.878, 0.705, 1.85], [0.98, 0.17, 0.09]),
      c([1.865, 0.655], 0.018, [0.873, 0.62, 1.935], [0.98, 0.02, 0.21]),
      c([1.832, 0.41], 0, [0.879, 0.40, 1.925], [0.98, 0, 0.21]),
      c([1.80, 0.17], 0, [0.859, 0.17, 1.90], [0.9, 0, 0.45]),
    ],
    holes: [{ kind: 'mouth', u0: 1.07, u1: 1.9, w0: 0.08, w1: 0.92 }, { kind: 'gill', u0: 4.24, u1: 4.76, w0: 0.08, w1: 0.92 }, { kind: 'vent', u0: 8.15, u1: 9.86, w0: 0.04, w1: 0.58, depth: 0.05 }],
  },
};
const T = 0.008, FLANGE = 0.042, BEVEL = 0.007, RIVET_IN = 0.018, RIVET_STEP = 0.09, TRIM = 0.036;

// ---------- mesh builder, one per material ----------
class Mesh {
  constructor() { this.positions = []; this.normals = []; this.uvs = []; this.indices = []; }
  vert(p, n, uv) { this.positions.push(...p); this.normals.push(...n); this.uvs.push(...uv); return this.positions.length / 3 - 1; }
  at(i) { return this.positions.slice(3 * i, 3 * i + 3); }
  tri(a, b, d) { // winding follows the vertex normals
    const g = cross(sub(this.at(b), this.at(a)), sub(this.at(d), this.at(a))); if (len(g) < 1e-8) return;
    const n = [0, 1, 2].map(k => this.normals[3 * a + k] + this.normals[3 * b + k] + this.normals[3 * d + k]);
    this.indices.push(...(dot(g, n) >= 0 ? [a, b, d] : [a, d, b]));
  }
  quad(a, b, d, e) { this.tri(a, b, d); this.tri(a, d, e); }
  flat(pts, out) { // flat polygon, may have one bend inwards; `out` picks the side it faces
    let n = [0, 0, 0]; for (let i = 1; i + 1 < pts.length; i++) n = add(n, cross(sub(pts[i], pts[0]), sub(pts[i + 1], pts[0])));
    if (len(n) < 1e-9) return; n = unit(n); if (dot(n, out) < 0) n = mul(n, -1);
    const drop = [0, 1, 2].reduce((m, k) => Math.abs(n[k]) > Math.abs(n[m]) ? k : m, 0), [i, j] = [0, 1, 2].filter(k => k !== drop), ids = pts.map(p => this.vert(p, n, [p[j], p[i]]));
    const N = pts.length, fan = s => pts.slice(2).map((_, k) => [s, (s + k + 1) % N, (s + k + 2) % N]), side = ([a, b, d]) => dot(cross(sub(pts[b], pts[a]), sub(pts[d], pts[a])), n), turn = Math.sign(fan(0).reduce((t, f) => t + side(f), 0));
    const from = pts.findIndex((_, s) => fan(s).every(f => turn * side(f) > -1e-9)); // a fan from this corner stays inside the outline
    for (const f of fan(Math.max(0, from))) this.tri(...f.map(i => ids[i]));
  }
  loft(loops) { // closed loops joined with flat sides and capped ends
    for (let i = 0; i + 1 < loops.length; i++) { const A = loops[i], B = loops[i + 1], m = mean([...A, ...B]); A.forEach((p, k) => { const q = (k + 1) % A.length, f = [p, A[q], B[q], B[k]]; this.flat(f, sub(mean(f), m)); }); }
    const a = loops[0], b = loops.at(-1); this.flat(a, sub(mean(a), mean(b))); this.flat(b, sub(mean(b), mean(a)));
  }
}

// ---------- fender surface: u runs corner to corner around the arch, w runs shoulder to body ----------
function fender(shape, wheel) {
  const { corners: C, lip: R, chamfer: CH } = shape, zc = wheel.z, yc = wheel.y, last = C.length - 1;
  const P = C.map(k => [...k.o, ...add(k.a, unit(k.n), shape.standoff), ...unit(k.n), k.d + shape.standoff]);
  const seg = i => Math.hypot(C[i + 1].o[0] - C[i].o[0], C[i + 1].o[1] - C[i].o[1]);
  const blend = C.map((k, i) => i && i < last ? [(k.r || 0.012) / seg(i - 1), (k.r || 0.012) / seg(i)] : [0, 0]);
  const rail = u => { // every rail is rounded by the same quadratic at each corner
    u = Math.min(last, Math.max(0, u)); const i = Math.round(u), [b0, b1] = blend[i];
    let v; if (u > i - b0 && u < i + b1) v = bez(mix(P[i], P[i - 1], b0), P[i], mix(P[i], P[i + 1], b1), u < i ? 0.5 * (u - i + b0) / b0 : 0.5 + 0.5 * (u - i) / b1);
    else { const k = Math.min(last - 1, Math.floor(u)); v = mix(P[k], P[k + 1], u - k); }
    return { o: [v[0], v[1]], a: v.slice(2, 5), n: unit(v.slice(5, 8)), d: v[8] };
  };
  const X = (z, y) => { const hi = Math.max(0, (y - 0.45) / 0.35), lo = Math.max(0, (yc - y) / 0.21); return shape.xMax - shape.taper[z < zc ? 0 : 1] * ((z - zc) / 0.5) ** 2 - shape.tumble * hi * hi - shape.tuckLow * lo * lo; };
  const faceN = (z, y) => { const e = 1e-4; return unit([1, -(X(z, y + e) - X(z, y - e)) / (2 * e), -(X(z + e, y) - X(z - e, y)) / (2 * e)]); };
  const lipAt = o => { // arch opening: circle about the wheel centre above the hub, straight legs below
    const dz = o[0] - zc, dy = o[1] - yc, l = Math.hypot(dz, dy), r = dy <= 0 ? [Math.sign(dz), 0] : [dz / l, dy / l]; return { p: [zc + r[0] * R, dy <= 0 ? o[1] : yc + r[1] * R], r };
  };
  const section = u => {
    const { o, a, n, d } = rail(u), S = [X(...o), o[1], o[0]], edge = add(a, n, T), w = sub(S, edge), t = unit(add(w, n, -dot(w, n)));
    return { L: lipAt(o), o, S, a, n, d, t, edge, G: add(edge, t, FLANGE) }; // S = sharp shoulder, G = crease between roof and flange
  };
  const flatRoof = (u, w) => { const s = section(u), dir = unit(sub(s.G, s.S)); return mix(add(s.S, dir, CH + BEVEL), add(s.G, dir, -0.008), w); };
  const roof = (u, w) => { // gently crowned, with its normal
    const e = 2e-3, du = sub(flatRoof(Math.min(last, u + e), w), flatRoof(Math.max(0, u - e), w)), a = flatRoof(u, 0), dw = sub(flatRoof(u, 1), a), W = len(dw), h = 0.025 * W;
    let n = unit(cross(du, dw)); if (dot(n, sub(a, [0.7, yc, zc])) < 0) n = mul(n, -1);
    return { p: add(flatRoof(u, w), n, h * 4 * w * (1 - w)), n: unit(add(n, dw, -h * 4 * (1 - 2 * w) / (W * W))), W };
  };
  const inward = a => { const t = shape.inward; let i = 0; while (i < t.length - 2 && a > t[i + 1][0]) i++; const [p, q] = [t[i], t[i + 1]]; return p[1] + (q[1] - p[1]) * Math.min(1, (a - p[0]) / (q[0] - p[0])); };
  return { last, blend, seg, X, faceN, section, roof, inward, zc, yc, CH };
}
function stations(F, step, blendSteps, extra = []) {
  const us = [0, F.last, ...extra];
  for (let i = 0; i < F.last; i++) { const a = i + F.blend[i][1], b = i + 1 - F.blend[i + 1][0], n = Math.max(1, Math.round(F.seg(i) * (b - a) / step)); for (let k = 0; k <= n; k++) us.push(a + (b - a) * k / n); }
  for (let i = 1; i < F.last; i++) for (let k = 1; k < blendSteps; k++) us.push(i - F.blend[i][0] + (F.blend[i][0] + F.blend[i][1]) * k / blendSteps);
  return uniq(us);
}

// ---------- the painted shell, its dark underside and all visible edges ----------
function shell(paint, under, F, us, holes, near) {
  const ws = uniq([0, 1, ...(near ? [0.25, 0.5, 0.75] : []), ...holes.flatMap(h => [h.w0, h.w1])]), fw = near ? [0, 0.33, 0.66, 1] : [0, 1];
  let run = 0, prev = null;
  const rows = us.map(u => {
    const s = F.section(u), row = [], lip = add(s.L.p, s.L.r, 0.003), wEnd = 1 - (F.CH + BEVEL) / len(sub(lip, s.o));
    if (prev) run += len(sub(s.S, prev)); prev = s.S;
    for (const w of fw) { const [z, y] = mix(lip, s.o, w * wEnd); row.push({ p: [F.X(z, y), y, z], n: F.faceN(z, y), uv: [z, y] }); }
    const f = row.at(-1), r0 = F.roof(u, 0), r1 = F.roof(u, 1), nc = unit(add(f.n, r0.n)), toFace = unit(sub(f.p, s.S)), toRoof = unit(sub(r0.p, s.S));
    if (near) row.push({ p: add(s.S, toFace, F.CH), n: nc, uv: [run, 0.95] }, { p: add(s.S, toRoof, F.CH), n: nc, uv: [run, 0.99] });
    row.roof0 = row.length; for (const w of ws) { const r = F.roof(u, w); row.push({ p: r.p, n: r.n, uv: [run, 1 + r.W * w], w }); } row.roof1 = row.length - 1;
    const root = add(s.G, s.t, -0.008); if (near) row.push({ p: bez(r1.p, s.G, root, 0.5), n: unit(add(r1.n, s.n)), uv: [run, 1.008 + r1.W] });
    row.under = row.length - 1; // the underside stops here and then runs to the foot of the tuck
    row.push({ p: root, n: s.n, uv: [run, 1.016 + r1.W] }, { p: add(s.edge, s.t, near ? 0.003 : 0), n: s.n, uv: [run, 1.05 + r1.W] });
    const inner = row.slice(0, row.under + 1).map(q => ({ p: add(q.p, q.n, -T), n: mul(q.n, -1), uv: q.uv }));
    if (near) for (const j of [row.roof0 - 3, row.roof0 - 1]) inner[j].p = inner[j + 1].p = mean([inner[j].p, inner[j + 1].p]); // inside, each small bevel is a plain corner
    return Object.assign(row, { inner, edge: add(s.edge, s.n, near ? -0.003 : 0), foot: add(s.a, s.n, -s.d), out: mul(s.t, -1), up: s.n, run });
  });
  const { roof0, roof1, under: lo } = rows[0], N = us.length - 1, J = rows[0].length - 1;
  const cut = list => (i, j) => { if (i < 0 || i >= N || j < roof0 || j >= roof1) return false; const u = (us[i] + us[i + 1]) / 2, w = (rows[0][j].w + rows[0][j + 1].w) / 2; return list.some(h => u > h.u0 && u < h.u1 && w > h.w0 && w < h.w1); };
  const open = cut(holes), through = cut(holes.filter(h => h.kind === 'mouth' || h.kind === 'vent')); // under louvres and gills the inner skin stays closed as a dark floor
  const skin = (m, grid, a, b, gone = open) => { const g = grid.map(r => r.slice(a, b + 1).map(q => m.vert(q.p, q.n, q.uv))); for (let i = 0; i < N; i++) for (let j = a; j < b; j++) if (!gone(i, j)) m.quad(g[i][j - a], g[i + 1][j - a], g[i + 1][j - a + 1], g[i][j - a + 1]); };
  const faceEnd = fw.length - 1; // split where the UVs change projection
  skin(paint, rows, 0, faceEnd); skin(paint, rows, faceEnd, roof1); skin(paint, rows, roof1, J); skin(under, rows.map(r => r.inner), 0, lo, through);
  const strip = (A, B, a, b, nA, nB) => { const h = len(sub(A[a], A[b])), v = [[A, a, nA, 0], [A, b, nA, h], [B, a, nB, 0], [B, b, nB, h]].map(([r, k, n, y]) => paint.vert(r[k], n, [r.run, y])); paint.quad(v[0], v[2], v[3], v[1]); };
  for (let i = 0; i < N; i++) {
    const A = rows[i], B = rows[i + 1]; A.lastPt = A.at(-1).p; B.lastPt = B.at(-1).p;
    if (near) strip(A, B, 'lastPt', 'edge', unit(add(A.out, A.up)), unit(add(B.out, B.up))); strip(A, B, 'edge', 'foot', A.out, B.out);
    under.flat([A.inner.at(-1).p, B.inner.at(-1).p, B.foot, A.foot], mul(A.up, -1));
    const lipEdge = [A[0].p, B[0].p, B.inner[0].p, A.inner[0].p]; paint.flat(lipEdge, sub([1, F.yc, F.zc], lipEdge[0]));
    for (let j = roof0; j < roof1; j++) if (open(i, j)) { // hole rims show the panel thickness
      const m = mean([A[j].p, A[j + 1].p, B[j].p, B[j + 1].p]), rim = (r, a, s, b) => { const f = [r[a].p, s[b].p, s.inner[b].p, r.inner[a].p]; paint.flat(f, sub(m, f[0])); };
      if (!open(i - 1, j)) rim(A, j, A, j + 1); if (!open(i + 1, j)) rim(B, j, B, j + 1); if (!open(i, j - 1)) rim(A, j, B, j); if (!open(i, j + 1)) rim(A, j + 1, B, j + 1);
    }
  }
  for (const A of [rows[0], rows[N]]) { for (let j = 0; j < lo; j++) paint.flat([A[j].p, A[j + 1].p, A.inner[j + 1].p, A.inner[j].p], [0, -1, 0]); paint.flat([A[lo].p, A[J - 1].p, A[J].p, A.edge, A.foot, A.inner[lo].p], [0, -1, 0]); }
}

// ---------- add-on pieces ----------
function archLip(m, F, near) { // carbon strip wrapping the opening, with a return that runs inwards as deep as the turning tyre allows
  const loops = stations(F, near ? 0.045 : 0.09, near ? 2 : 1).map(u => {
    const { L } = F.section(u), at = (r, x) => { const [z, y] = add(L.p, L.r, r); return [F.X(z, y) + x, y, z]; }, deep = -F.inward(Math.atan2(Math.max(0, L.p[1] - F.yc), Math.abs(L.p[0] - F.zc)) * 180 / Math.PI);
    return near ? [at(0, deep), at(0, 0.004), at(0.004, 0.008), at(TRIM - 0.005, 0.008), at(TRIM, 0.003), at(TRIM, -0.002), at(0.006, -0.002), at(0.006, deep)] : [at(0, deep), at(0, 0.008), at(TRIM, 0.008), at(TRIM, -0.002)];
  }), n = loops[0].length;
  for (let k = 0; k < n; k++) { // smooth along the arch, hard edges across the section
    const q = (k + 1) % n; let run = 0, prev = null;
    loops.forEach((l, i) => {
      const along = sub(loops[Math.min(loops.length - 1, i + 1)][k], loops[Math.max(0, i - 1)][k]), across = sub(l[q], l[k]), outward = [0, l[k][1] - F.yc, l[k][2] - F.zc];
      const hint = near && k === 5 ? [-1, 0, 0] : near && k === 6 ? outward : sub(mean([l[k], l[q]]), mean(l)); let nn = unit(cross(along, across)); if (dot(nn, hint) < 0) nn = mul(nn, -1);
      if (i) run += len(sub(l[k], loops[i - 1][k])); const v = [m.vert(l[k], nn, [run, 0]), m.vert(l[q], nn, [run, len(across)])]; if (prev) m.quad(prev[0], v[0], v[1], prev[1]); prev = v;
    });
  }
  for (const l of [loops[0], loops.at(-1)]) for (const f of near ? [[6, 7, 0, 1], [6, 1, 2, 3, 4, 5]] : [[0, 1, 2, 3]]) m.flat(f.map(i => l[i]), [0, -1, 0]);
}
function rivet(m, p, n) { // 14 mm dome
  const a = unit(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), b = cross(n, a), N = 10;
  const ring = (r, h, up) => Array.from({ length: N }, (_, i) => { const t = i / N * 2 * Math.PI, d = add(mul(a, Math.cos(t)), b, Math.sin(t)); return m.vert(add(add(p, d, r), n, h), unit(add(mul(d, 1 - up), n, up)), [r * Math.cos(t), r * Math.sin(t)]); });
  const A = ring(0.007, -0.001, 0.15), B = ring(0.0055, 0.0026, 0.6), top = m.vert(add(p, n, 0.0042), n, [0, 0]);
  for (let i = 0; i < N; i++) { const j = (i + 1) % N; m.quad(A[i], A[j], B[j], B[i]); m.tri(B[i], B[j], top); }
}
// Rivets that would sit half inside a neighbour's panel are left out: air dam end, lower canard, ducktail end.
const COVERED = [[0.923, 0.118, -1.828], [0.848, 0.460, -1.770], [0.918, 0.743, 1.770]], covered = p => COVERED.some(q => len(sub(p, q)) < 0.016);
function rivetRow(m, F, at) { // evenly spaced along any curve at(u) -> [point, normal]
  const N = 900, pts = Array.from({ length: N + 1 }, (_, i) => at(F.last * i / N)), acc = [0]; for (let i = 1; i <= N; i++) acc.push(acc[i - 1] + len(sub(pts[i][0], pts[i - 1][0])));
  const total = acc[N] - 2 * RIVET_IN, n = Math.round(total / RIVET_STEP); for (let k = 0, j = 0; k <= n; k++) { while (acc[j] < RIVET_IN + total * k / n) j++; if (!covered(pts[j][0])) rivet(m, ...pts[j]); }
}
function slats(m, F, h, { count, lift, over = 1, thick = 0.005, cheeks, near }) { // bent blades across an opening, lifting towards +u
  const w0 = h.w0 - 0.012, w1 = h.w1 + 0.012, pitch = (h.u1 - h.u0) / count, spans = near ? 2 : 1, prof = near ? [[0, -0.006], [0.45, lift * 0.3], [1, lift]] : [[0, -0.006], [1, lift]];
  for (let k = 0; k < count; k++) {
    const at = (f, w, up) => { const r = F.roof(h.u0 + pitch * (k + over * f), w); return add(r.p, r.n, up); };
    m.loft(Array.from({ length: spans + 1 }, (_, i) => { const w = w0 + (w1 - w0) * i / spans; return [...prof.map(([f, up]) => at(f, w, up)), ...prof.toReversed().map(([f, up]) => at(f, w, up - thick))]; }));
    if (near && cheeks) for (const [a, b] of [[w0, w0 + 0.018], [w1 - 0.018, w1]]) m.loft([a, b].map(w => [at(0.2, w, -0.004), at(1, w, lift - 0.002), at(1, w, -0.004)]));
  }
}
const onRoof = (F, u, w, up = 0) => { const r = F.roof(u, w); return add(r.p, r.n, up); };
function grille(m, F, h, { vanes, chord, near }) { // proud carbon frame with thin vanes running from `chord` offset to the surface
  const P = (u, w, up) => onRoof(F, u, w, up), e = 0.006 / F.roof((h.u0 + h.u1) / 2, 0.5).W, us = [h.u0, ...Array.from({ length: F.last }, (_, i) => i).filter(i => i > h.u0 && i < h.u1), h.u1];
  const bar = (from, to, inU, inW) => m.loft([from, to].map(([u, w]) => [P(u, w, -T), P(u, w, 0.012), P(u + inU, w + inW, 0.012), P(u + inU, w + inW, -T)]));
  for (let i = 0; i + 1 < us.length; i++) { bar([us[i], h.w0], [us[i + 1], h.w0], 0, e); bar([us[i], h.w1], [us[i + 1], h.w1], 0, -e); }
  bar([h.u0, h.w0], [h.u0, h.w1], 0.025, 0); bar([h.u1, h.w0], [h.u1, h.w1], -0.025, 0);
  const N = 240, path = Array.from({ length: N + 1 }, (_, i) => { const u = h.u0 + (h.u1 - h.u0) * i / N; return { u, p: P(u, 0.5) }; }); path.forEach((a, i) => { a.s = i ? path[i - 1].s + len(sub(a.p, path[i - 1].p)) : 0; });
  const uAt = f => path.find(a => a.s >= f * path[N].s).u;
  for (let k = 1; k <= vanes; k++) m.loft([h.w0 + e / 2, h.w1 - e / 2].map(w => { const u = uAt(k / (vanes + 1)), p = P(u, w, 0.004), q = add(mix(p, P(u, 0.5 * (h.w0 + h.w1)), 0.3), chord); return near ? [add(p, [0, 0.0025, 0]), add(mix(p, q, 0.5), [0, 0.003, 0]), add(q, [0, 0.0005, 0]), add(q, [0, -0.0005, 0]), add(mix(p, q, 0.5), [0, -0.003, 0]), add(p, [0, -0.0025, 0])] : [p, q, add(q, [0, -0.005, 0]), add(p, [0, -0.005, 0])]; }));
}
function tray(m, F, h, depth) { // dark box behind a vent, so that it reads as an opening and hides the stock body
  const us = [h.u0, ...Array.from({ length: F.last }, (_, i) => i).filter(i => i > h.u0 && i < h.u1), h.u1], P = (u, w, d) => onRoof(F, u, w, -d), mid = P((h.u0 + h.u1) / 2, (h.w0 + h.w1) / 2, (T + depth) / 2);
  const wall = (a, b) => { const f = [P(...a, T), P(...b, T), P(...b, depth), P(...a, depth)]; m.flat(f, sub(mid, mean(f))); };
  for (let i = 0; i + 1 < us.length; i++) { const [a, b] = [us[i], us[i + 1]], floor = [P(a, h.w0, depth), P(b, h.w0, depth), P(b, h.w1, depth), P(a, h.w1, depth)], up = F.roof((a + b) / 2, 0.5).n; m.flat(floor, up); m.flat(floor.map(p => add(p, up, -0.003)), mul(up, -1)); for (const w of [h.w0, h.w1]) wall([a, w], [b, w]); }
  for (const u of [h.u0, h.u1]) wall([u, h.w0], [u, h.w1]);
}
function duct(m, F, h, near) { // dark box behind the intake mouth
  const ring = [[h.u0, h.w0], [h.u0, h.w1], [h.u1, h.w1], [h.u1, h.w0]].map(([u, w]) => onRoof(F, u, w, -T)), mid = mean(ring), back = ring.map(p => add(mix(p, mid, 0.15), [0, 0, 0.11]));
  ring.forEach((p, i) => { const q = (i + 1) % 4, f = [p, ring[q], back[q], back[i]]; m.flat(f, sub(mid, p)); if (near) m.flat(f.map(v => add(v, unit(sub(v, mid)), 0.003)), sub(p, mid)); });
  m.flat(back, [0, 0, -1]); if (near) m.flat(back.map(p => add(p, [0, 0, 0.003])), [0, 0, 1]);
}

// ---------- assembly ----------
function buildLeft(end, stance, near) {
  const { holes } = SHAPES[end], F = fender(SHAPES[end], stance[end]), M = { paint: new Mesh(), plastic: new Mesh(), carbon: new Mesh(), metal: new Mesh() };
  shell(M.paint, M.plastic, F, stations(F, near ? 0.045 : 0.15, near ? 4 : 1, holes.flatMap(h => [h.u0, h.u1])), holes, near);
  archLip(M.carbon, F, near);
  for (const h of holes) {
    if (h.kind === 'mouth') { duct(M.plastic, F, h, near); grille(M.carbon, F, h, { vanes: near ? 3 : 1, chord: [0, 0.018, 0.07], near }); }
    if (h.kind === 'louvre') slats(M.carbon, F, h, { count: near ? 7 : 4, lift: 0.024, over: 0.92, cheeks: true, near });
    if (h.kind === 'gill') slats(M.carbon, F, h, { count: near ? 6 : 3, lift: 0.024, over: 0.92, cheeks: true, near });
    if (h.kind === 'vent') { tray(M.plastic, F, h, h.depth); grille(M.carbon, F, h, { vanes: near ? 8 : 4, chord: [0, -0.02, -0.045], near }); }
  }
  if (near) {
    rivetRow(M.metal, F, u => { const s = F.section(u); return [add(s.edge, s.t, RIVET_IN), s.n]; });
    rivetRow(M.metal, F, u => { const { L } = F.section(u), [z, y] = add(L.p, L.r, RIVET_IN); return [[F.X(z, y) + 0.008, y, z], F.faceN(z, y)]; });
  }
  return M;
}
const mirror = a => a.map((v, i) => i % 3 ? v : -v), reverse = a => a.map((_, i) => a[i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i]);
function build({ stance, detail = 'near' }) {
  return [['front', 'F'], ['rear', 'R']].flatMap(([end, tag]) => Object.entries(buildLeft(end, stance, detail !== 'far')).filter(([, m]) => m.indices.length).flatMap(([material, { positions, normals, uvs, indices }]) => {
    const name = side => `FLARE_${side}${tag}${material === 'paint' ? '' : '_' + material.toUpperCase()}`;
    return [{ name: name('L'), parent: 'body', material, positions, normals, uvs, indices }, { name: name('R'), parent: 'body', material, positions: mirror(positions), normals: mirror(normals), uvs: [...uvs], indices: reverse(indices) }];
  }));
}
module.exports = { build, SHAPES, fender };

// ---------- checks: node kit/f40/parts/flares.js ----------
// Smallest gap to the wheel through steer and travel comes from ../check.js, which uses the real tyre and rim shape. The arch is cut close to
// the rounded tyre shoulder on purpose: a square-edged cylinder of the full rim width would overlap the front carbon lip by 8 mm.
function* samples({ positions: p, indices }, step) {
  for (let t = 0; t < indices.length; t += 3) { const [a, b, d] = [0, 1, 2].map(k => p.slice(3 * indices[t + k], 3 * indices[t + k] + 3)), n = Math.max(1, Math.ceil(Math.max(len(sub(a, b)), len(sub(b, d)), len(sub(d, a))) / step)); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) yield add(add(a, sub(b, a), i / n), sub(d, a), j / n); }
}
function check(stance) {
  const near = build({ stance }), far = build({ stance, detail: 'far' }), tris = l => l.reduce((t, p) => t + p.indices.length / 3, 0), fail = [];
  const { gaps } = require('../check.js'), found = [...gaps('near'), ...gaps('far')].filter(g => g.model === 'centre' && g.part.startsWith('FLARE')).sort((a, b) => a.gap - b.gap);
  for (const [end, tag] of [['front', 'LF'], ['rear', 'LR']]) {
    const w = stance[end], hw = w.width / 2, pts = near.concat(far).filter(p => p.name.startsWith('FLARE_' + tag)).flatMap(p => [...samples(p, 0.006)]), best = found.find(g => g.axle === end); let cover = 9;
    for (let z = w.z - w.radius; z <= w.z + w.radius; z += 0.01) cover = Math.min(cover, Math.max(...pts.filter(q => Math.abs(q[2] - z) < 0.006).map(q => q[0])) - w.centreX - hw);
    console.log(`${end}: smallest gap ${(best.gap * 1000).toFixed(1)} mm (steer ${best.deg}, travel ${(best.travel * 1000).toFixed(0)} mm, at ${best.at}); fender reaches ${(cover * 1000).toFixed(0)} mm or more past the tyre in plan`);
    if (best.gap < 0.005) fail.push(end + ' wheel touches'); if (cover < 0) fail.push(end + ' tyre not covered');
  }
  for (const p of [...near, ...far]) {
    const at = (l, i) => l.slice(3 * i, 3 * i + 3), n = p.positions.length / 3; let low = 9, bad = 0;
    if (n > 65535 || p.uvs.length !== 2 * n || p.normals.length !== 3 * n || [...p.positions, ...p.normals, ...p.uvs].some(v => !Number.isFinite(v))) fail.push(p.name + ' arrays');
    for (let i = 0; i < n; i++) { low = Math.min(low, p.positions[3 * i + 1]); if (Math.abs(len(at(p.normals, i)) - 1) > 1e-3) bad++; }
    for (let t = 0; t < p.indices.length; t += 3) { const [a, b, d] = p.indices.slice(t, t + 3), g = cross(sub(at(p.positions, b), at(p.positions, a)), sub(at(p.positions, d), at(p.positions, a))); if ([a, b, d].some(i => dot(g, at(p.normals, i)) <= 0)) bad++; }
    if (low < 0.05) fail.push(p.name + ' below y 0.05'); if (bad) fail.push(`${p.name} has ${bad} bad normals or windings`);
  }
  console.log(`triangles: near ${tris(near)}, far ${tris(far)} (${(100 * tris(far) / tris(near)).toFixed(0)}%)`); console.log(fail.length ? 'FAIL\n' + fail.join('\n') : 'all checks passed'); process.exitCode = fail.length ? 1 : 0;
}
if (require.main === module) check(require('../stance.json'));
