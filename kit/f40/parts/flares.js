// Wide over-fenders for the F40 kit (contract: kit/CONTRACT.md).
// Each fender is one smooth skin swept around the wheel arch: flank -> rounded shoulder -> flat top -> thin flange on the body, then a
// foot that runs down under the body skin. The rear flank runs on into the rear bumper, and the rear shoulder into the ducktail.
// Only the left side (x > 0) is modelled; the right side is its exact mirror. `node flares.js` runs the clearance and mesh checks.
'use strict';

// ---------- small vector kit ----------
const add = (a, b, s = 1) => a.map((v, k) => v + b[k] * s), sub = (a, b) => add(a, b, -1), mul = (a, s) => a.map(v => v * s);
const dot = (a, b) => a.reduce((t, v, k) => t + v * b[k], 0), len = a => Math.hypot(...a), unit = a => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t), bez = (a, b, c, t) => mix(mix(a, b, t), mix(b, c, t), t);
const mean = l => mul(l.reduce((a, b) => add(a, b)), 1 / l.length), towards = (a, b, d) => add(a, unit(sub(b, a)), d);
const around = l => l.reduce((t, p, i) => add(t, cross(p, l[(i + 1) % l.length])), [0, 0, 0]); // axis a closed outline runs round
const uniq = list => [...list].sort((a, b) => a - b).filter((v, i, l) => !i || v - l[i - 1] > 1e-6);
const table = rows => x => { let i = 0; while (i < rows.length - 2 && x > rows[i + 1][0]) i++; const [a, b] = [rows[i], rows[i + 1]]; return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))); };
const smooth = rows => { const f = table(rows); return x => { const i = rows.findIndex(r => r[0] >= x); if (i <= 0) return f(x); const [a, b] = [rows[i - 1], rows[i]]; return a[1] + (b[1] - a[1]) * step((x - a[0]) / (b[0] - a[0])); }; }; // the same without kinks
const step = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, ramp = (d, e) => (d + Math.hypot(d, e)) / 2; // ramp: max(0, d) with a soft corner of size e

// ---------- shape tables (metres, left side) ----------
const SEAM = { z: 1.975, half: 0.950, corner: 0.858, low: 0.140 }; // where the rear fender meets the bumper and the ducktail; `corner` is the shoulder before it is rounded, the crest you see is at y 0.835
const lean = y => 0.0235 * (ramp(y - 0.45, 0.03) / 0.35) ** 2 + 0.20 * ramp(0.42 - y, 0.012); // rear side view: leans in above y 0.45, folds under below 0.42
const BELL = 0.012; // the flank swells by this much towards the arch
const slots = (n, u0, u1, w0, w1) => Array.from({ length: n }, (_, i) => ({ kind: 'louvre', on: 'top', u0: u0 + (u1 - u0) * i / n, u1: u0 + (u1 - u0) * (i + 0.66) / n, w0, w1 })); // a row of louvres
const SHAPES = {
  front: {
    lip: 0.347, width: 1.054, round: 0.046, ends: [0.10, 0.10], flankColumns: 6,
    plan: d => 0.022 * (d / 0.5) ** 2, lean: y => 0.016 * (Math.max(0, y - 0.45) / 0.35) ** 2 + 0.020 * (Math.max(0, 0.31 - y) / 0.21) ** 2,
    // shoulder line in side view: z, y, corner blend
    outline: [[-1.715, 0.10], [-1.708, 0.41, 0.09], [-1.515, 0.738, 0.13], [-1.000, 0.745, 0.13], [-0.805, 0.47, 0.08], [-0.790, 0.10]],
    // how far the lip's return may reach inwards, by angle around the arch: the turning tyre sweeps close by
    inward: [[0, 0.075], [20, 0.060], [40, 0.036], [60, 0.022], [90, 0.020]],
    // flange edge: points on the body skin with the skin's direction, six per outline corner, read off the plain-text collision shape; the three beside the headlight are eased by up to 8 mm
    edge: [
      [0.906, 0.1, -1.845, 0.993, 0.083, -0.086], [0.901, 0.139, -1.842, 0.974, 0.147, -0.17], [0.895, 0.178, -1.839, 0.947, 0.206, -0.246], [0.883, 0.219, -1.834, 0.917, 0.257, -0.305], [0.867, 0.272, -1.827, 0.889, 0.301, -0.345], [0.846, 0.345, -1.817, 0.863, 0.346, -0.368],
      [0.828, 0.418, -1.795, 0.826, 0.412, -0.385], [0.82, 0.481, -1.761, 0.754, 0.52, -0.401], [0.820, 0.541, -1.721, 0.624, 0.666, -0.41], [0.795, 0.578, -1.684, 0.437, 0.806, -0.399], [0.757, 0.594, -1.647, 0.257, 0.895, -0.364], [0.715, 0.609, -1.604, 0.135, 0.939, -0.318],
      [0.674, 0.629, -1.546, 0.078, 0.961, -0.265], [0.655, 0.654, -1.472, 0.065, 0.976, -0.21], [0.647, 0.666, -1.384, 0.075, 0.985, -0.155], [0.646, 0.672, -1.289, 0.091, 0.99, -0.111], [0.65, 0.679, -1.19, 0.114, 0.99, -0.077], [0.676, 0.682, -1.106, 0.162, 0.986, -0.047],
      [0.722, 0.682, -1.028, 0.265, 0.964, -0.018], [0.789, 0.673, -0.963, 0.441, 0.897, 0.01], [0.851, 0.654, -0.914, 0.663, 0.748, 0.028], [0.893, 0.618, -0.876, 0.846, 0.532, 0.03], [0.913, 0.568, -0.842, 0.946, 0.324, 0.021], [0.923, 0.508, -0.811, 0.985, 0.173, 0.011],
      [0.931, 0.444, -0.784, 0.997, 0.074, 0.004], [0.933, 0.379, -0.763, 1, 0.011, 0.001], [0.93, 0.316, -0.749, 1, -0.031, 0], [0.922, 0.256, -0.739, 0.998, -0.056, 0], [0.913, 0.2, -0.732, 0.998, -0.071, 0], [0.904, 0.149, -0.726, 0.997, -0.078, 0],
      [0.896, 0.101, -0.72, 0.997, -0.083, 0],
    ],
    foot: table([[0, 0.04], [1.2, 0.03], [1.7, 0.016], [2.7, 0.012], [3, 0.022], [3.35, 0.024], [3.6, 0.045], [4.3, 0.05], [5, 0.04]]), // depth below the skin
    slant: table([[1.3, 0], [1.8, 1.2], [2.7, 1.2], [3.1, 0]]), // the foot runs inboard as it goes down, away from the tyre at full lock
    rivets: [0.95, 3.35], // the flange carries rivets from here to here; air dam, canard and sill cover the rest
    flange: smooth([[1.4, 0.034], [1.9, 0.046], [2.1, 0.046], [2.6, 0.034]]), rise: smooth([[1.0, 0.005], [1.85, 0.034], [2.05, 0.034], [2.8, 0.005], [3.0, 0.005], [3.65, 0.015], [4.4, 0.005]]), // width, and height of its inner end
    holes: [...slots(5, 2.24, 2.90, 0.09, 0.68)],
  },
  rear: {
    lip: 0.362, width: 1.143, round: 0.050, ends: [0.075, SEAM.low], flankColumns: 10, seam: 4,
    plan: d => d < 0 ? 0.030 * (d / 0.5) ** 2 : (1.143 - BELL - SEAM.half) * step((d - 0.300) / 0.445), lean,
    outline: [[0.735, 0.075], [0.688, 0.40, 0.08], [0.640, 0.735, 0.10], [1.060, 0.843, 0.16], [SEAM.z, SEAM.corner], [SEAM.z, SEAM.low]],
    inward: [[0, 0.150], [5, 0.150], [12, 0.050], [18, 0.014], [90, 0.014]],
    edge: [
      [0.906, 0.099, 0.665, 0.95, -0.311, -0.001], [0.916, 0.15, 0.655, 0.994, -0.108, -0.002], [0.921, 0.199, 0.645, 0.996, -0.093, -0.002], [0.928, 0.25, 0.635, 0.997, -0.076, -0.002], [0.934, 0.302, 0.625, 0.997, -0.074, -0.002], [0.941, 0.356, 0.616, 0.997, -0.076, -0.002],
      [0.948, 0.41, 0.605, 0.997, -0.076, -0.002], [0.944, 0.466, 0.592, 0.999, 0.043, -0.003], [0.94, 0.523, 0.578, 0.999, 0.045, -0.003], [0.936, 0.58, 0.565, 0.998, 0.064, -0.003], [0.934, 0.641, 0.551, 0.993, 0.119, -0.003], [0.913, 0.698, 0.547, 0.901, 0.431, -0.044],
      [0.895, 0.734, 0.582, 0.818, 0.574, -0.045], [0.892, 0.747, 0.653, 0.424, 0.905, -0.045], [0.896, 0.751, 0.736, 0.392, 0.919, -0.045], [0.896, 0.758, 0.817, 0.366, 0.93, -0.045], [0.895, 0.765, 0.898, 0.337, 0.94, -0.045], [0.893, 0.772, 0.969, 0.296, 0.954, -0.045],
      [0.89, 0.778, 1.06, 0.061, 0.998, -0.014], [0.888, 0.781, 1.203, 0.043, 0.999, -0.013], [0.886, 0.781, 1.365, 0.054, 0.999, 0.007], [0.883, 0.778, 1.517, 0.05, 0.999, 0.007], [0.877, 0.777, 1.67, 0.054, 0.999, 0.007], [0.867, 0.775, 1.825, 0.073, 0.997, 0.007],
      [0.85, 0.775, 1.975, 0.074, 0.997, 0.007],
    ],
    foot: table([[0, 0.04], [2, 0.04], [2.6, 0.03], [4, 0.03]]), slant: () => 0, rivets: [1.05, 3.55],
    flange: table([[3.2, 0.036], [4, 0.014]]), rise: () => 0.005,
    holes: [{ kind: 'mouth', on: 'top', u0: 1.02, u1: 1.72, w0: 0.10, w1: 0.86 }, ...slots(6, 3.06, 3.52, 0.14, 0.86), { kind: 'vent', on: 'flank', u0: 4.20, u1: 4.86, w0: 0.21, w1: 0.56, depth: [0.046, 0.026], vanes: 6, chord: [-0.034, 0.014, -0.012] }],
  },
};
const T = 0.008, THIN = 0.0035, TRIM = 0.036, RIVET_IN = 0.016; // skin thickness, flange edge, carbon strip width, rivet distance from an edge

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
  loft(loops) { // closed loops joined with flat sides and capped ends; a bent outline is fine, because each side faces away from its own edge
    for (let i = 0; i + 1 < loops.length; i++) { const A = loops[i], B = loops[i + 1], axis = add(around(A), around(B)); A.forEach((p, k) => { const q = (k + 1) % A.length; this.flat([p, A[q], B[q], B[k]], cross(add(sub(A[q], p), sub(B[q], B[k])), axis)); }); }
    const a = loops[0], b = loops.at(-1); this.flat(a, sub(mean(a), mean(b))); this.flat(b, sub(mean(b), mean(a)));
  }
}

// ---------- fender surface: u runs corner to corner along the shoulder line, w runs across each of the pieces below ----------
function fender(shape, wheel) {
  const { outline: O, lip: R, round: CH, edge: A } = shape, zc = wheel.z, yc = wheel.y, last = O.length - 1, seam = shape.seam ?? last;
  const seg = i => Math.hypot(O[i + 1][0] - O[i][0], O[i + 1][1] - O[i][1]);
  const blend = O.map((k, i) => i && i < last && k[2] ? [k[2] / seg(i - 1), k[2] / seg(i)] : [0, 0]);
  const shoulder = u => { // every corner is rounded by a quadratic
    const i = Math.round(u), [b0, b1] = blend[i], P = k => O[k].slice(0, 2);
    if (u > i - b0 && u < i + b1) return bez(mix(P(i), P(i - 1), b0), P(i), mix(P(i), P(i + 1), b1), u < i ? 0.5 * (u - i + b0) / b0 : 0.5 + 0.5 * (u - i) / b1);
    const k = Math.min(last - 1, Math.floor(u)); return mix(P(k), P(k + 1), u - k);
  };
  const line = u => { // smooth curve through the edge points
    const x = Math.min(A.length - 1, u * 6), i = Math.min(A.length - 2, Math.floor(x)), t = x - i, [a, b, c, d] = [A[Math.max(0, i - 1)], A[i], A[i + 1], A[Math.min(A.length - 1, i + 2)]];
    const v = b.map((q, k) => q + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * q + 4 * c[k] - d[k] + t * (3 * (q - c[k]) + d[k] - a[k])))); return { a: v.slice(0, 3), n: unit(v.slice(3)) };
  };
  const X = (z, y) => { const d = y > yc ? Math.hypot(z - zc, y - yc) : Math.abs(z - zc); return shape.width - shape.plan(z - zc) - shape.lean(y) - BELL * step((d - R - 0.034) / 0.08); };
  const on = ([z, y]) => [X(z, y), y, z], flankN = (z, y) => { const e = 1e-4; return unit([1, -(X(z, y + e) - X(z, y - e)) / (2 * e), -(X(z + e, y) - X(z - e, y)) / (2 * e)]); };
  const lipAt = q => { // arch opening: circle about the wheel centre above the hub, straight legs below
    const dz = q[0] - zc, dy = q[1] - yc, l = Math.hypot(dz, dy), r = dy <= 0 ? [Math.sign(dz), 0] : [dz / l, dy / l]; return { p: [zc + r[0] * R, dy <= 0 ? q[1] : yc + r[1] * R], r };
  };
  const memo = new Map(), section = u => {
    const key = u.toFixed(7); if (memo.has(key)) return memo.get(key);
    let s; if (u > seam + 1e-9) { const top = [O[seam][0], O[seam][1] - CH], q = mix(top, O[last], u - seam); s = { q, L: lipAt(q) }; }
    else {
      const e = 1e-4, o = shoulder(u), t = unit(sub(shoulder(Math.min(seam, u + e)), shoulder(Math.max(0, u - e)))), q = add(o, [t[1], -t[0]], CH), { a, n } = line(u), S = on(o), E = add(a, n, THIN), w = sub(S, E), d = shape.foot(u);
      const across = unit(add(w, n, -dot(w, n))), G = add(add(E, across, shape.flange(u)), n, shape.rise(u)), foot = add(add(a, n, -d), across, -d * shape.slant(u));
      s = { q, L: lipAt(q), n, across, foot, slant: shape.slant(u), ...skin({ F: on(q), S, G, E }, CH) };
    }
    memo.set(key, s); return s;
  };
  // Point and normal: piece 'flank' (lip to shoulder), 'shoulder', 'top', 'fillet' or 'flange', w from 0 to 1 across it.
  const point = (u, piece, w) => { const s = section(u); return piece === 'flank' ? on(mix(add(s.L.p, s.L.r, 0.003), s.q, w)) : s[piece](w); };
  const at = (u, piece, w) => {
    const p = point(u, piece, w); if (piece === 'flank') return { p, n: flankN(p[2], p[1]) };
    const e = 2e-3, du = sub(point(Math.min(seam, u + e), piece, w), point(Math.max(0, u - e), piece, w)), dw = sub(point(u, piece, Math.min(1, w + 0.02)), point(u, piece, Math.max(0, w - 0.02))); return { p, n: unit(cross(dw, du)) };
  };
  return { last, seam, blend, seg, X, on, flankN, section, at, zc, yc, R };
}
// The cross-section above the flank, shared with the ducktail: F flank end, S sharp shoulder, G foot of the top, E flange edge.
function skin({ F, S, G, E }, round, soft = 0.03) {
  const L = len(sub(G, S)), a = towards(S, G, Math.min(round, 0.55 * L)), b = towards(G, S, Math.min(soft, 0.35 * L)), c = towards(G, E, Math.min(0.02, 0.6 * len(sub(E, G))));
  return { S, E, shoulder: w => bez(F, S, a, w), top: w => mix(a, b, w), fillet: w => bez(b, G, c, w), flange: w => mix(c, E, w) };
}
const COLUMNS = near => near ? [['shoulder', [1, 2, 3, 4, 5, 6].map(k => k / 6)], ['top', [1 / 3, 2 / 3, 1]], ['fillet', [0.5, 1]], ['flange', [1]]] : [['shoulder', [0.5, 1]], ['top', [1]], ['fillet', [1]], ['flange', [1]]];
function stations(F, dist, round, extra = []) {
  const us = [0, F.last, F.seam, ...extra];
  for (let i = 0; i < F.last; i++) { const a = i + F.blend[i][1], b = i + 1 - F.blend[i + 1][0], n = Math.max(1, Math.round(F.seg(i) * (b - a) / dist)); for (let k = 0; k <= n; k++) us.push(a + (b - a) * k / n); }
  for (let i = 1; i < F.last; i++) for (let k = 1; k < round; k++) us.push(i - F.blend[i][0] + (F.blend[i][0] + F.blend[i][1]) * k / round);
  return uniq(us).filter((u, i, l) => !i || extra.includes(u) || u === F.seam || u === F.last || (u - l[i - 1] > 0.012 && !extra.some(e => Math.abs(e - u) < 0.012)));
}

// ---------- the painted shell, its dark underside and all visible edges ----------
function shell(paint, under, F, us, holes, near, flankColumns) {
  const inHoles = piece => holes.filter(h => h.on === piece).flatMap(h => [h.w0, h.w1]), nf = near ? flankColumns : Math.ceil(flankColumns * 0.6);
  const cols = [['flank', [...Array(nf + 1).keys()].map(k => (k / nf) ** 1.3)], ...COLUMNS(near)].flatMap(([piece, ws]) => {
    const must = inHoles(piece), all = uniq([...ws.filter(w => !must.some(m => Math.abs(m - w) < 0.05)), ...must]);
    return all.map((w, k) => ({ piece, w, inner: !near || must.includes(w) || w === 0 || w === 1 || (piece === 'flank' && k % 3 === 0) || w === 0.5 })); // the near underside uses fewer columns; the far skin is too coarse for that, it would show through
  });
  const J = cols.length - 1, jf = cols.findIndex(c => c.piece === 'flank' && c.w === 1), lo = cols.findIndex(c => c.piece === 'fillet' && c.w === 1), N = us.length - 1, iE = us.findIndex(u => Math.abs(u - F.seam) < 1e-9);
  let run = 0; const rows = us.map((u, i) => {
    const row = cols.map((c, j) => { if (j > jf && i > iE) return null; const q = F.at(u, c.piece, c.w); q.back = add(q.p, q.n, -T); return q; }); return Object.assign(row, { s: F.section(u) });
  });
  rows.forEach((r, i) => { if (i) run += len(sub(r[jf].p, rows[i - 1][jf].p)); r.run = run; let v = 0; r.forEach((q, j) => { if (!q) return; if (j) v += len(sub(q.p, r[j - 1].p)); q.uv = [run, v]; }); });
  const openIn = list => (i, a, b) => { if (i < 0 || i >= N || a < 0 || b > J || cols[a].piece !== cols[b].piece && cols[a].w !== 1) return false; const u = (us[i] + us[i + 1]) / 2, w = ((cols[a].piece === cols[b].piece ? cols[a].w : 0) + cols[b].w) / 2; return list.some(h => h.on === cols[b].piece && u > h.u0 && u < h.u1 && w > h.w0 && w < h.w1); };
  const open = openIn(holes), through = openIn(holes.filter(h => h.kind !== 'louvre')); // under louvres the inner skin stays closed as a dark floor
  const outer = rows.map(r => r.map(q => q && paint.vert(q.p, q.n, q.uv))), js = [...cols.keys()].filter(j => cols[j].inner && j <= lo), inner = rows.map(r => js.map(j => r[j] && under.vert(r[j].back, mul(r[j].n, -1), r[j].uv)));
  for (let i = 0; i < N; i++) {
    const A = rows[i], B = rows[i + 1], end = i >= iE ? jf : J;
    for (let j = 0; j < end; j++) if (!open(i, j, j + 1)) paint.quad(outer[i][j], outer[i + 1][j], outer[i + 1][j + 1], outer[i][j + 1]);
    js.forEach((j, k) => { const b = js[k + 1]; if (b !== undefined && b <= end && !through(i, j, b)) under.quad(inner[i][k], inner[i + 1][k], inner[i + 1][k + 1], inner[i][k + 1]); });
    const lip = [A[0].p, B[0].p, B[0].back, A[0].back]; paint.flat(lip, sub([1, F.yc, F.zc], lip[0]));
    if (i >= iE) paint.flat([A[jf].p, B[jf].p, B[jf].back, A[jf].back], [0, 0, 1]); // thin edge along the bumper
    else { // the flange edge and its foot
      const down = r => unit(add(mul(r.s.across, -1), r.s.n, r.s.slant)), v = [[A, A[J].p, 0], [A, A.s.foot, 1], [B, B[J].p, 0], [B, B.s.foot, 1]].map(([r, p, k]) => paint.vert(p, down(r), [r.run, k * len(sub(r[J].p, r.s.foot))])); paint.quad(v[0], v[2], v[3], v[1]);
      under.flat([A[lo].back, B[lo].back, B.s.foot, A.s.foot], mul(A.s.n, -1));
    }
    for (let j = 0; j < end; j++) if (open(i, j, j + 1)) { // hole rims show the panel thickness
      const m = mean([A[j].p, A[j + 1].p, B[j].p, B[j + 1].p]), rim = (p, q) => { const f = [p.p, q.p, q.back, p.back]; paint.flat(f, sub(m, f[0])); };
      if (!open(i - 1, j, j + 1)) rim(A[j], A[j + 1]); if (!open(i + 1, j, j + 1)) rim(B[j], B[j + 1]); if (!open(i, j - 1, j)) rim(A[j], B[j]); if (!open(i, j + 1, j + 2)) rim(A[j + 1], B[j + 1]);
    }
  }
  const cap = (r, a, b, out) => { for (let j = a; j < Math.min(b, lo); j++) paint.flat([r[j].p, r[j + 1].p, r[j + 1].back, r[j].back], out); if (b > lo) paint.flat([r[lo].p, r[J].p, r.s.foot, r[lo].back], out); };
  cap(rows[0], 0, J, [0, -1, 0]); if (iE < N) { cap(rows[N], 0, jf, [0, -1, 0]); cap(rows[iE], jf, J, [0, 0, 1]); } else cap(rows[N], 0, J, [0, -1, 0]);
}

// ---------- add-on pieces ----------
function archLine(F, [y0, y1]) { // the arch opening by length: point [z, y] and outward direction
  const a = F.yc - y0, b = Math.PI * F.R, total = a + b + F.yc - y1;
  return { total, at: s => { if (s < a) return { p: [F.zc - F.R, y0 + s], r: [-1, 0] }; if (s > a + b) return { p: [F.zc + F.R, F.yc - (s - a - b)], r: [1, 0] }; const g = (s - a) / F.R, r = [-Math.cos(g), Math.sin(g)]; return { p: [F.zc + r[0] * F.R, F.yc + r[1] * F.R], r }; } };
}
function archLip(m, F, shape, near) { // carbon strip wrapping the opening, with a return that runs inwards as deep as the turning tyre allows
  const line = archLine(F, shape.ends), N = Math.round(line.total / (near ? 0.035 : 0.09)), inward = table(shape.inward), loops = Array.from({ length: N + 1 }, (_, i) => {
    const { p, r } = line.at(line.total * i / N), at = (d, x) => { const q = F.on(add(p, r, d)); q[0] += x; return q; }, deep = -inward(Math.atan2(Math.max(0, p[1] - F.yc), Math.abs(p[0] - F.zc)) * 180 / Math.PI);
    return near ? [at(0, deep), at(0, 0.004), at(0.004, 0.008), at(TRIM - 0.005, 0.008), at(TRIM, 0.003), at(TRIM, -0.002), at(0.006, -0.002), at(0.006, deep)] : [at(0, deep), at(0, 0.008), at(TRIM, 0.008), at(TRIM, -0.002)];
  }), n = loops[0].length;
  for (let k = 0; k < n; k++) { // smooth along the arch, hard edges across the section
    const q = (k + 1) % n; let run = 0, prev = null;
    loops.forEach((l, i) => {
      const along = sub(loops[Math.min(N, i + 1)][k], loops[Math.max(0, i - 1)][k]), across = sub(l[q], l[k]), outward = [0, l[k][1] - F.yc, l[k][2] - F.zc];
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
function rivetRow(m, gap, from, to, at) { // evenly spaced along the curve at(x), x from..to -> { p, n }
  const N = 600, pts = Array.from({ length: N + 1 }, (_, i) => at(from + (to - from) * i / N)), acc = [0]; for (let i = 1; i <= N; i++) acc.push(acc[i - 1] + len(sub(pts[i].p, pts[i - 1].p)));
  const total = acc[N] - 2 * RIVET_IN, n = Math.round(total / gap); for (let k = 0, j = 0; k <= n; k++) { while (j < N && acc[j] < RIVET_IN + total * k / n) j++; rivet(m, pts[j].p, pts[j].n); }
}
const lift = (F, h) => (u, w, up = 0) => { const q = F.at(u, h.on, w); return add(q.p, q.n, up); };
function louvre(m, F, h, near) { // one wide blade per slot: its front edge dips into the slot, its rear edge stands 7 mm proud and leaves a dark gap behind it
  const P = lift(F, h), w0 = h.w0 - 0.01, w1 = h.w1 + 0.01, prof = near ? [[-0.04, -0.003], [0.2, 0.0025], [0.45, 0.0055], [0.70, 0.007]] : [[0, 0.001], [1.02, 0.007]], spans = near ? 3 : 1, at = (f, w, up) => P(h.u0 + (h.u1 - h.u0) * f, w, up);
  m.loft(Array.from({ length: spans + 1 }, (_, i) => { const w = w0 + (w1 - w0) * i / spans; return [...prof.map(([f, up]) => at(f, w, up)), ...prof.toReversed().map(([f, up]) => at(f, w, up - 0.003))]; }));
  if (near) for (const [a, b] of [[w0, w0 + 0.014], [w1 - 0.014, w1]]) m.loft([a, b].map(w => [at(0.14, w, -0.004), at(0.68, w, 0.006), at(0.98, w, -0.004)])); // side cheeks
}
const corners = (F, h) => [h.u0, ...Array.from({ length: F.last }, (_, i) => i).filter(i => i > h.u0 && i < h.u1), h.u1];
function grille(m, F, h, { vanes, chord, near }) { // slim carbon frame with vanes that run from the surface inwards along `chord`
  const P = lift(F, h), W = len(sub(P(h.u0, h.w0), P(h.u0, h.w1))) / (h.w1 - h.w0), e = 0.007 / W, us = uniq([...corners(F, h), ...Array.from({ length: near ? 7 : 3 }, (_, i) => h.u0 + (h.u1 - h.u0) * i / (near ? 6 : 2))]), v = 0.007 * (h.u1 - h.u0) / len(sub(P(h.u0, 0.5), P(h.u1, 0.5)));
  const bar = (from, to, inU, inW) => m.loft([from, to].map(([u, w]) => [P(u, w, -T), P(u, w, 0.004), P(u + inU, w + inW, 0.004), P(u + inU, w + inW, -T)]));
  for (let i = 0; i + 1 < us.length; i++) { bar([us[i], h.w0], [us[i + 1], h.w0], 0, e); bar([us[i], h.w1], [us[i + 1], h.w1], 0, -e); }
  bar([h.u0, h.w0], [h.u0, h.w1], v, 0); bar([h.u1, h.w0], [h.u1, h.w1], -v, 0);
  const N = 240, path = Array.from({ length: N + 1 }, (_, i) => { const u = h.u0 + (h.u1 - h.u0) * i / N; return { u, p: P(u, 0.5) }; }); path.forEach((a, i) => { a.s = i ? path[i - 1].s + len(sub(a.p, path[i - 1].p)) : 0; });
  const uAt = f => path.find(a => a.s >= f * path[N].s).u, t = 0.004;
  for (let k = 1; k <= vanes; k++) m.loft([h.w0 + e / 2, h.w1 - e / 2].map(w => { const u = uAt(k / (vanes + 1)), p = P(u, w, 0.002), q = add(p, chord, h.depth ? (deep(h, w) - 0.006) / 0.040 : 1); return near ? [add(p, [0, t * 0.6, 0]), add(mix(p, q, 0.5), [0, t, 0]), add(q, [0, 0.001, 0]), add(q, [0, -0.001, 0]), add(mix(p, q, 0.5), [0, -t, 0]), add(p, [0, -t * 0.6, 0])] : [add(p, [0, t, 0]), q, add(p, [0, -t, 0])]; }));
}
const deep = (h, w) => { const [a, b] = h.depth; return a + (b - a) * (w - h.w0) / (h.w1 - h.w0); }; // a vent is shallower at its rear edge, where the fender closes in on the body
function tray(m, F, h) { // dark box behind a vent, so that it reads as an opening and hides the stock body
  const us = uniq([...corners(F, h), ...[1, 2, 3].map(k => h.u0 + (h.u1 - h.u0) * k / 4)]), L = lift(F, h), P = (u, w, d) => L(u, w, -d), mid = P((h.u0 + h.u1) / 2, (h.w0 + h.w1) / 2, (T + deep(h, (h.w0 + h.w1) / 2)) / 2);
  const wall = (a, b) => { const f = [P(...a, T), P(...b, T), P(...b, deep(h, b[1])), P(...a, deep(h, a[1]))]; m.flat(f, sub(mid, mean(f))); };
  for (let i = 0; i + 1 < us.length; i++) { const [a, b] = [us[i], us[i + 1]], floor = [[a, h.w0], [b, h.w0], [b, h.w1], [a, h.w1]].map(([u, w]) => P(u, w, deep(h, w))), up = F.at((a + b) / 2, h.on, 0.5).n; m.flat(floor, up); m.flat(floor.map(p => add(p, up, -0.003)), mul(up, -1)); for (const w of [h.w0, h.w1]) wall([a, w], [b, w]); }
  for (const u of [h.u0, h.u1]) wall([u, h.w0], [u, h.w1]);
}
function duct(m, F, h, near) { // dark box behind the intake mouth
  const P = lift(F, h), ring = [[h.u0, h.w0], [h.u0, h.w1], [h.u1, h.w1], [h.u1, h.w0]].map(([u, w]) => P(u, w, -T)), mid = mean(ring), back = ring.map(p => add(mix(p, mid, 0.15), [0, 0, 0.11]));
  ring.forEach((p, i) => { const q = (i + 1) % 4, f = [p, ring[q], back[q], back[i]]; m.flat(f, sub(mid, p)); if (near) m.flat(f.map(v => add(v, unit(sub(v, mid)), 0.003)), sub(p, mid)); });
  m.flat(back, [0, 0, -1]); if (near) m.flat(back.map(p => add(p, [0, 0, 0.003])), [0, 0, 1]);
}

// ---------- assembly ----------
function buildLeft(end, stance, near) {
  const shape = SHAPES[end], holes = shape.holes.filter(h => near || h.kind !== 'louvre'), // the far version lays its louvres on a closed skin
     F = fender(shape, stance[end]), M = { paint: new Mesh(), plastic: new Mesh(), carbon: new Mesh(), metal: new Mesh() };
  shell(M.paint, M.plastic, F, stations(F, near ? 0.045 : 0.12, near ? 8 : 4, holes.flatMap(h => [h.u0, h.u1])), holes, near, shape.flankColumns);
  archLip(M.carbon, F, shape, near);
  for (const h of shape.holes) {
    if (h.kind === 'mouth') { duct(M.plastic, F, h, near); grille(M.carbon, F, h, { vanes: 2, chord: [0, 0.018, 0.07], near }); }
    if (h.kind === 'louvre') louvre(M.carbon, F, h, near);
    if (h.kind === 'vent') { tray(M.plastic, F, h); grille(M.carbon, F, h, { ...h, near }); }
  }
  if (near) {
    rivetRow(M.metal, 0.15, ...shape.rivets, u => { const s = F.section(u); return F.at(u, 'flange', Math.max(0, 1 - 0.013 / len(sub(s.E, s.flange(0))))); });
    const line = archLine(F, shape.ends); rivetRow(M.metal, 0.09, 0, line.total, s => { const { p, r } = line.at(s), [z, y] = add(p, r, 0.018), q = F.on([z, y]); q[0] += 0.008; return { p: q, n: F.flankN(z, y) }; });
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
// For rear.js: the seam plane, the side lean, and the fender's last cross-section, so that bumper and ducktail start exactly where it ends.
const tail = stance => { const F = fender(SHAPES.rear, stance.rear), { S, E, foot } = F.section(F.seam), n = F.section(F.seam).n, across = F.section(F.seam).across; return { ...SEAM, lean, round: SHAPES.rear.round, S, E, G: add(add(E, across, SHAPES.rear.flange(F.seam)), n, SHAPES.rear.rise(F.seam)), foot }; };
module.exports = { build, SHAPES, SEAM, lean, fender, skin, COLUMNS, tail };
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
