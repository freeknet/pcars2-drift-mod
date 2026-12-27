// F40 kit wheels: three-piece mesh rims with a gold centre and polished dish, stretched tyres and spin-blur rims. Part format: kit/CONTRACT.md.
//   build({ stance, detail, tread, brakes, finish })  rims and tyres, all four corners
//   buildBlur({ stance, detail, brakes, finish })     spin-blur rims only (stock nodes *_WHEEL_xx_BLUR)
//   tyreSkin(part, stance, mode)                      bones and weights for a tyre part (see kit/f40/wheels-notes.md)
//   blurTexture(size)                                 RGBA pixels for the blur disc, soft arms and legs in the alpha channel
// tread:  'grooves' (default) has nothing that would show if the tyre mesh does not turn; 'blocks' has cut blocks.
// brakes: 'wheel' (default) clears the stock disc and caliper if they move out with the wheel;
//         'hub' is a far deeper dish, only for brakes that stay at the stock hub position.
// finish: 'stock' puts every piece on a plain spot of the stock parts sheet (materials.json, metal.finishes), so a wheel is one material.
//         'own' is for the textures in kit/f40/wheel-material. The default is materials.json, wheels.finish.
// Every part also carries `slot`, the stock mesh it stands in for (WHEEL_LF, TIRE_LF, WHEEL_LF_BLUR, ...), and rim parts `finish`, their colour name.
'use strict';
const TABLE = require('../materials.json'), FINISHES = TABLE.materials.metal.finishes;
const TAU = Math.PI * 2, RAD = Math.PI / 180, SPOKES = 10, HUB_R = 0.046; // arms, radius of the hub's front edge
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), sub = (a, b) => a.map((v, i) => v - b[i]);
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const table = (rows, v) => { let k = 1; while (k < rows.length - 1 && v > rows[k][0]) k++; const [a, b] = [rows[k - 1], rows[k]], t = clamp((v - a[0]) / (b[0] - a[0]), 0, 1); return lerp(a[1], b[1], t); };
const discUV = (y, z, scale = 1) => [0.5 + z * scale, 0.5 - y * scale];

class Mesh {
  constructor() { this.p = []; this.n = []; this.t = []; this.i = []; }
  vert(p, n, uv) { this.p.push(...p); this.n.push(...n); this.t.push(...uv); return this.p.length / 3 - 1; }
  tri(a, b, c) { // winding always follows the vertex normals
    const P = k => this.p.slice(3 * k, 3 * k + 3), N = k => this.n.slice(3 * k, 3 * k + 3), g = cross(sub(P(b), P(a)), sub(P(c), P(a)));
    if (Math.hypot(...g) < 1e-10) return;
    if (dot(g, N(a)) + dot(g, N(b)) + dot(g, N(c)) >= 0) this.i.push(a, b, c); else this.i.push(a, c, b);
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  flat(pts, towards) { let n = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))); if (dot(n, towards) < 0) n = n.map(v => -v); const k = Math.abs(n[0]) > 0.6 ? p => discUV(p[1], p[2]) : p => [p[0], Math.abs(n[1]) > Math.abs(n[2]) ? p[2] : p[1]]; this.quad(...pts.map(p => this.vert(p, n, k(p)))); }
}

// Spin a profile [[x, r], ...] about the x axis. Travel towards +x gives normals away from the axis.
// `into` is a mesh, or a function(segment index) returning one. facet: flat sides, for nuts and bolts.
function lathe(into, pts, seg, { crease = 35, facet = false, at = [0, 0], phase = 0, uv } = {}) {
  const pick = typeof into === 'function' ? into : () => into, k0 = facet ? Math.cos(Math.PI / seg) : 1, rows = new Map();
  const nrm = pts.slice(1).map((q, k) => unit([-(q[1] - pts[k][1]) * k0, q[0] - pts[k][0]])), limit = Math.cos(crease * RAD);
  const normalAt = (k, j) => { const o = nrm[j === k ? k - 1 : k + 1]; return o && dot(nrm[k], o) > limit ? unit([nrm[k][0] + o[0], nrm[k][1] + o[1]]) : nrm[k]; };
  const vert = (m, j, n, a, na, planar) => { const [x, r] = pts[j], y = r * Math.cos(a), z = r * Math.sin(a), arc = a / TAU * Math.max(1, Math.round(TAU * r)); return m.vert([x, y + at[0], z + at[1]], [n[0], n[1] * Math.cos(na), n[1] * Math.sin(na)], uv ? uv(x, y, z, a, planar, j) : planar ? discUV(y, z) : [arc, x]); };
  for (let k = 0; k < nrm.length; k++) {
    const m = pick(k), planar = Math.abs(nrm[k][0]) > 0.7;
    if (facet) { for (let s = 0; s < seg; s++) { const a = phase + s / seg * TAU, b = phase + (s + 1) / seg * TAU, c = (a + b) / 2; m.quad(vert(m, k, nrm[k], a, c, planar), vert(m, k, nrm[k], b, c, planar), vert(m, k + 1, nrm[k], b, c, planar), vert(m, k + 1, nrm[k], a, c, planar)); } continue; }
    const row = j => { const n = normalAt(k, j), key = [j, n[0].toFixed(4), n[1].toFixed(4), planar].join(); let byMesh = rows.get(key); if (!byMesh) rows.set(key, byMesh = new Map()); if (!byMesh.has(m)) byMesh.set(m, Array.from({ length: seg + 1 }, (_, s) => vert(m, j, n, phase + s / seg * TAU, phase + s / seg * TAU, planar))); return byMesh.get(m); };
    const A = row(k), B = row(k + 1); for (let s = 0; s < seg; s++) m.quad(A[s], A[s + 1], B[s + 1], B[s]);
  }
}

// ---- rims -------------------------------------------------------------------------------------------------------
// All sizes for one outboard (+x) rim. Brake limits are the stock boxes plus 8 mm: nothing that turns may sit inboard of them.
function rimSpec(w, rear, brakes) {
  const h = w.width / 2, F = w.rimRadius, shift = brakes === 'hub' ? w.centreX - (rear ? 0.77 : 0.78) : 0;
  const cal = (rear ? 0.105 : 0.0578) - shift + 0.008, disc = (rear ? 0.0811 : 0.0384) - shift + 0.008;
  const dish = brakes === 'hub' ? (rear ? 0.165 : 0.065) : (rear ? 0.083 : 0.037), ringX = h - dish;
  const barrelR = F - (rear ? 0.020 : 0.0155), ringR = barrelR - 0.024, rise = rear ? 0.022 : 0.015;
  const top = r => ringX + rise * clamp((ringR - r) / (ringR - HUB_R), 0, 1.02) ** 2.3; // the face climbs in a soft cone towards the hub
  const back = r => Math.max(table([[0.055, disc], [0.078, cal]], r), top(r) - table([[0.07, 0.034], [0.12, 0.026], [ringR, 0.020]], r));
  return { h, F, cal, disc, ringX, barrelR, ringR, rear, top, back };
}

// Triangles given as corner points. mesh() joins equal points and smooths across every edge flatter than `crease`.
class Solid {
  constructor() { this.t = []; }
  tri(a, b, c, out) { const g = cross(sub(b, a), sub(c, a)), l = Math.hypot(...g); if (l > 1e-11) this.t.push(dot(g, out) >= 0 ? { v: [a, b, c], n: g.map(q => q / l) } : { v: [a, c, b], n: g.map(q => -q / l) }); }
  quad(a, b, c, d, out) { // split along the diagonal that keeps both halves facing out
    const f = (p, q, r) => dot(cross(sub(q, p), sub(r, p)), out);
    if (Math.abs(Math.min(f(a, b, c), f(a, c, d))) * Math.sign(f(a, b, c) * f(a, c, d)) >= Math.abs(Math.min(f(a, b, d), f(b, c, d))) * Math.sign(f(a, b, d) * f(b, c, d))) { this.tri(a, b, c, out); this.tri(a, c, d, out); } else { this.tri(a, b, d, out); this.tri(b, c, d, out); }
  }
  mesh(crease, uv) {
    const m = new Mesh(), limit = Math.cos(crease * RAD), at = new Map(), made = new Map(), key = p => p.map(v => Math.round(v * 2e6)).join();
    for (const t of this.t) { t.k = t.v.map(key); t.k.forEach((k, i) => { const e = sub(t.v[(i + 1) % 3], t.v[i]), f = sub(t.v[(i + 2) % 3], t.v[i]), w = Math.acos(clamp(dot(unit(e), unit(f)), -1, 1)); if (!at.has(k)) at.set(k, []); at.get(k).push([t.n, w]); }); }
    for (const t of this.t) m.i.push(...t.v.map((p, i) => {
      const n = [0, 0, 0]; for (const [q, w] of at.get(t.k[i])) if (dot(q, t.n) > limit) for (let c = 0; c < 3; c++) n[c] += q[c] * w;
      const u = unit(n), id = t.k[i] + '|' + u.map(v => Math.round(v * 500)).join(); if (!made.has(id)) made.set(id, m.vert(p, u, uv(p))); return made.get(id);
    }));
    return m;
  }
}

// Half outline of one opening, [distance along its middle line, distance to the side], from its hub end round to the middle of its ring end.
// cuts: distances from the wheel centre where the next side piece starts.
// nose [start, length, half width], open: angle at which the sides leave it; end: angle of the ring corner, lean: way the side points there; n: points for nose, side pieces, corner, ring end.
function outline({ nose: [p0, a, b], open = 0, end, lean, bow = 0.4, corner, cuts = [] }, R, n) {
  const turn = open ? Math.atan(b / a / Math.tan(open)) : Math.PI / 2, round = f => [p0 + a * (1 - Math.cos(f)), b * Math.sin(f)], E = [R * Math.cos(end), R * Math.sin(end)], S = round(turn), L = Math.hypot(E[0] - S[0], E[1] - S[1]) * bow, B = [S[0] + L * Math.cos(open), S[1] + L * Math.sin(open)], C = [E[0] - L * Math.cos(lean), E[1] - L * Math.sin(lean)];
  const side = t => [0, 1].map(k => (1 - t) ** 3 * S[k] + 3 * t * (1 - t) ** 2 * B[k] + 3 * t * t * (1 - t) * C[k] + t ** 3 * E[k]), find = ok => { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const t = (lo + hi) / 2; if (ok(side(t))) lo = t; else hi = t; } return lo; };
  const stop = find(p => Math.hypot(p[0] - E[0], p[1] - E[1]) > corner), marks = [0, ...cuts.map(c => find(p => Math.hypot(...p) < c)), stop], out = [];
  for (let i = 0; i < n.nose; i++) out.push(round(i / n.nose * turn));
  n.side.forEach((c, k) => { for (let i = 0; i < c; i++) out.push(side(lerp(marks[k], marks[k + 1], i / c))); });
  const P = side(stop), a1 = end - corner / R, Q = [R * Math.cos(a1), R * Math.sin(a1)];
  for (let i = 0; i < n.corner; i++) { const t = i / n.corner; out.push([0, 1].map(k => (1 - t) ** 2 * P[k] + 2 * t * (1 - t) * E[k] + t * t * Q[k])); }
  for (let i = 0; i <= n.ring; i++) { const f = a1 * (1 - i / n.ring); out.push([R * Math.cos(f), R * Math.sin(f)]); }
  return out;
}
// The same outline moved d into the metal.
const grown = (o, d) => o.map((p, i) => { const t = i === 0 ? [0, 1] : i === o.length - 1 ? [0, -1] : unit(sub(o[i + 1], o[i - 1])); return [p[0] - t[1] * d, p[1] + t[0] * d]; });

const CROWN = 0.0014; // how far the middle of an arm stands proud of its edges near the hub
const flat0 = (g, far) => g.top(HUB_R) + (far ? 0 : CROWN); // height of the hub's front edge

// The gold centre: ten arms that each split into two legs. Only 18 degrees are worked out, from the middle of an arm to the middle of the gap
// beside it; the rest is mirrored and turned copies. Points are [x, radius, angle].
function centre(g, far) {
  const { ringR, barrelR, ringX, top, back } = g, s = new Solid(), k = ringR / 0.211, H = Math.PI / SPOKES, mm = 0.001;
  const nGap = far ? { nose: 3, side: [1, 1, 2], corner: 1, ring: 1 } : { nose: 7, side: [3, 4, 5], corner: 4, ring: 2 }, nFork = far ? { nose: 1, side: [2], corner: 1, ring: 1 } : { nose: 4, side: [5], corner: 4, ring: 2 };
  const fork = 0.137 * k, gapO = outline({ nose: [0.079 * k, 0.018 * k, 0.0172 * k], end: 8.1 * RAD, lean: 7 * RAD, corner: 6 * mm, cuts: [fork - 0.003, fork + 0.006] }, ringR, nGap), forkO = outline({ nose: [fork, 0.0030, 0.0034], open: 33 * RAD, end: 8.05 * RAD, lean: 11 * RAD, corner: 5 * mm }, ringR, nFork);
  const edge = far ? [[0, 2], [2.4, 0]] : [[0, 2.2], [0.4, 1.0], [1.1, 0.3], [2.2, 0]], w = edge.at(-1)[0] * mm; // the soft edge: [mm into the metal, mm below the face]
  const gapP = o => o.map(([p, q]) => [Math.hypot(p, q), H - Math.atan2(q, p)]), forkP = o => o.map(([p, q]) => [Math.hypot(p, q), Math.atan2(q, p)]);
  const rims = [...gapP(gapO).map(v => [v, 1]), ...forkP(forkO).map(v => [v, 0])].map(([[r, a], id]) => [r * Math.cos(a), r * Math.sin(a), id]);
  const away = (r, a) => { const p = [r * Math.cos(a), r * Math.sin(a)]; let d = 1; for (let i = 1; i < rims.length; i++) { const A = rims[i - 1], B = rims[i]; if (A[2] !== B[2]) continue; const e = [B[0] - A[0], B[1] - A[1]], t = clamp(((p[0] - A[0]) * e[0] + (p[1] - A[1]) * e[1]) / (e[0] ** 2 + e[1] ** 2 || 1), 0, 1); d = Math.min(d, Math.hypot(p[0] - A[0] - t * e[0], p[1] - A[1] - t * e[1])); } return d; };
  const crown = (r, a) => far ? 0 : CROWN * smooth(0, 1, clamp((away(r, a) - w) / (15 * mm), 0, 1)) * (1 - smooth(fork - 0.045, fork - 0.004, r)), face = ([r, a], drop = 0) => [top(r) + crown(r, a) - drop, r, a];
  const copies = []; for (let i = 0; i < SPOKES; i++) for (const m of [1, -1]) copies.push(a => m * a + 2 * H * i);
  const put = (A, B, C, D, out) => { for (const f of copies) { const q = [A, B, C, D].map(([x, r, a]) => [x, r * Math.cos(f(a)), r * Math.sin(f(a))]), [ox, or, oa] = out, c = f((A[2] + C[2]) / 2), t = f(1) > f(0) ? 1 : -1; s.quad(...q, [ox, or * Math.cos(c) - oa * t * Math.sin(c), or * Math.sin(c) + oa * t * Math.cos(c)]); } };
  const strip = (A, B, out) => { for (let i = 1; i < A.length; i++) put(A[i - 1], A[i], B[i], B[i - 1], typeof out === 'function' ? out(i) : out); };
  const zip = (A, B, out) => { let i = 0, j = 0; while (i < A.length - 1 || j < B.length - 1) if (j === B.length - 1 || i < A.length - 1 && A[i + 1][2] <= B[j + 1][2]) { put(A[i], A[i + 1], B[j], B[j], out); i++; } else { put(A[i], B[j], B[j + 1], B[j + 1], out); j++; } }; // rows with different point counts
  const UP = [1, 0, 0], DOWN = [-1, 0, 0], under = 1.6 * mm;

  // Edges and walls of the openings.
  for (const [o, polar, sign] of [[gapO, gapP, -1], [forkO, forkP, 1]]) {
    const rows = edge.map(([d, drop]) => polar(grown(o, d * mm)).map(p => face(p, drop * mm)));
    for (let i = 1; i < rows.length; i++) strip(rows[i - 1], rows[i], UP);
    const facing = i => { const t = unit(sub(o[i], o[i - 1])); return [0, t[1], -t[0] * sign]; }; // out of the metal
    const foot = polar(o).map(([r, a]) => [Math.min(back(r) + (far ? 0 : under), top(r) - 3 * mm), r, a]); strip(rows[0], foot, facing);
    if (!far) strip(foot, polar(grown(o, under)).map(([r, a]) => [back(r), r, a]), DOWN);
  }
  // Arm and legs: rungs from the arm's middle line, then the fork's edge, across to the gap's edge.
  const across = far ? 1 : 3, ladder = (d, height, out, cells) => {
    const R = gapP(grown(gapO, d)), Y = forkP(grown(forkO, d)), n = R.length - Y.length, f = (Y[0][0] - R[0][0]) / (R[n][0] - R[0][0]), L = [...R.slice(0, n).map(q => [R[0][0] + (q[0] - R[0][0]) * f, 0]), ...Y], m = R.length - 1 - nGap.ring;
    const rows = R.slice(0, m + 1).map((q, i) => Array.from({ length: cells + 1 }, (_, c) => height([lerp(L[i][0], q[0], c / cells), lerp(L[i][1], q[1], c / cells)]))); for (let i = 1; i <= m; i++) strip(rows[i - 1], rows[i], out);
    return [rows[0], [...L.slice(m + 1).reverse().map(q => height(q)), ...rows[m], ...R.slice(m + 1).map(q => height(q))]]; // the hub end, and everything along the ring
  };
  const [hubRow, ringRow] = ladder(w, face, UP, across), arc = (r, x, m = across) => Array.from({ length: m + 1 }, (_, c) => [x, r, H * c / m]);
  const [hubBack, ringBack] = ladder(far ? 0 : under, ([r, a]) => [back(r), r, a], DOWN, 1);
  // Hub: a smooth cone with a rounded rim and a bore for the nut.
  const T = flat0(g, far), r0 = hubRow[0][1], cone = far ? [0.062, HUB_R] : [0.080, 0.072, 0.064, 0.056, 0.050, HUB_R].filter(r => r < r0 - 0.003); let last = hubRow;
  for (const r of cone) { const row = arc(r, 0).map(([, , a]) => face([r, a])); strip(last, row, UP); last = row; }
  for (const [r, d] of far ? [[0.041, 0.014]] : [[HUB_R - 0.0016, 0.0006], [HUB_R - 0.0026, 0.0020], [HUB_R - 0.0030, 0.0040], [HUB_R - 0.0030, 0.0180]]) { const row = arc(r, T - d); strip(last, row, d > 0.003 ? [0, -1, 0] : UP); last = row; }
  strip(last, arc(0, last[0][0]), UP); strip(hubBack, arc(0, back(0.05), 1), DOWN); zip(ringBack, arc(barrelR + 0.0004, back(ringR), 4), DOWN);
  // Ring: a thin inner rim, a groove, then raised pads with a notch for a bolt at the middle of every opening.
  if (far) { zip(ringRow, arc(barrelR, ringX - 0.001, 2), UP); return s; }
  const rim = ringR + 4 * mm, floor = ringX - 3 * mm, pad = ringX - 0.4 * mm, dist = [0, 4.2, 5.4, 6.6, 7.8, 9.6, 18], cols = dist.map(d => d * mm / rim), angles = [...cols, H / 2, ...cols.map(a => H - a).reverse()];
  const notch = a => lerp(ringR + 0.0162, ringR + 0.0075, smooth(4.2 * mm, 9.6 * mm, Math.min(a, H - a) * rim)), row = (r, x) => angles.map(a => [x, typeof r === 'function' ? r(a) : r, a]);
  const rows = [row(rim, ringX), row(rim + 0.5 * mm, ringX - 0.6 * mm), row(rim + 0.7 * mm, floor), row(a => notch(a) - 0.5 * mm, floor), row(notch, pad - 0.7 * mm), row(a => notch(a) + 0.8 * mm, pad), row(barrelR - 2.7 * mm, pad), row(barrelR - 2 * mm, pad - 0.7 * mm), row(barrelR - 2 * mm, floor), row(barrelR, floor)];
  zip(ringRow, rows[0], UP); [UP, [0, 1, 0], UP, [1, -1, 0], UP, UP, UP, [0, 1, 0], UP].forEach((o, i) => strip(rows[i], rows[i + 1], o));
  return s;
}

// The polished outer part, from the tyre's outer bead down the stepped dish and along the barrel to the inner bead.
// The barrel only ever widens inboard: a narrowing step would show its culled back face from behind the car.
function lipProfile(g, far) {
  const { h, F, ringX, barrelR, rear } = g, d = h - ringX, bead = [[0.018, 0.004], [0.006, 0], [0.0022, 0.0004], [0.0006, 0.0014], [0, 0.0030], [0.0004, 0.0050], [0.0018, 0.0066], [0.0042, 0.0076]];
  const step = rear ? [[0.0145, 0.0088], [0.0160, 0.0096], [0.0168, 0.0112], [0.0176, 0.0128], [0.0192, 0.0136], [0.55 * d, 0.0156], [0.55 * d + 0.0016, 0.0162], [0.55 * d + 0.0024, 0.0176], [0.55 * d + 0.0034, 0.0190], [0.55 * d + 0.0050, 0.0194]] : [[0.0110, 0.0086], [0.0124, 0.0092], [0.0132, 0.0106], [0.0140, 0.0122], [0.0156, 0.0129]];
  const dish = [...bead, ...step].map(([x, r]) => [h - x, F - r]), e = barrelR - 0.0006, mid = lerp(ringX, -h, 0.6);
  const barrel = [[ringX + 0.002, e], [ringX - 0.004, barrelR], [mid, barrelR + 0.0005], [mid - 0.006, barrelR + 0.0035], [-h + 0.02, barrelR + 0.005], [-h + 0.004, F - 0.009], [-h, F - 0.006], [-h, F - 0.002], [-h + 0.006, F], [-h + 0.018, F - 0.004]];
  return far ? [...[1, 4, 7, ...(rear ? [10, 12, 15, 17] : [9, 12])].map(i => dish[i]), barrel[1], barrel[4], barrel[7], barrel[9]] : [...dish, ...barrel];
}
function lip(g, far) {
  const m = new Mesh(), pts = lipProfile(g, far), run = [0]; for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  lathe(m, pts, far ? 40 : 76, { crease: 50, uv: (x, y, z, a, planar, j) => [a / TAU, run[j] / run.at(-1)] }); return m;
}

// Centre lock: a plain round nut sitting in the hub's bore, with a dark hollow in the middle.
function centreLock(g, far) {
  const x = flat0(g, far), m = new Mesh();
  if (far) lathe(m, [[x - 0.012, 0.0385], [x - 0.002, 0.0375], [x + 0.002, 0.024], [x + 0.002, 0]], 12);
  else lathe(m, [[x - 0.018, 0.0395], [x - 0.0050, 0.0395], [x - 0.0034, 0.0386], [x + 0.0006, 0.0330], [x + 0.0014, 0.0318], [x + 0.0020, 0.0250], [x + 0.0016, 0.0236], [x + 0.0004, 0.0228], [x - 0.0120, 0.0222]], 44, { crease: 32 });
  return m;
}
const bolt = (m, x, r, a, size, height) => { const at = [r * Math.cos(a), r * Math.sin(a)]; lathe(m, [[x, size], [x + height * 0.8, size], [x + height, size * 0.8], [x + height, size * 0.5], [x + height * 0.5, size * 0.45], [x + height * 0.5, 0]], 8, { at }); };
function fasteners(g) {
  const m = new Mesh(); for (let i = 0; i < 2 * SPOKES; i++) bolt(m, g.ringX - 0.003, g.ringR + 0.0103, i * Math.PI / SPOKES, 0.0034, 0.0036); return m;
}
function blackBits(g, far) { // the hollow of the nut, and the tyre valve standing on the ring close to the dish
  const m = new Mesh(), c = flat0(g, far); if (far) { lathe(m, [[c + 0.0022, 0.0225], [c + 0.0022, 0]], 12); return m; }
  lathe(m, [[c - 0.012, 0.0225], [c - 0.012, 0.0165], [c - 0.0075, 0.0160], [c - 0.0062, 0.0145], [c - 0.0056, 0]], 28, { crease: 40 });
  const a = TAU * 0.6 + 0.02, r = g.barrelR - 0.0055, x = g.ringX - 0.001; lathe(m, [[x, 0.0034], [x + 0.016, 0.0034], [x + 0.016, 0.0044], [x + 0.024, 0.0044], [x + 0.0255, 0.003], [x + 0.0255, 0]], 10, { at: [r * Math.cos(a), r * Math.sin(a)] }); return m;
}

// Baked shade, as stock wheels carry it: about 140 on open faces, 15 to 70 down in the barrel and behind the spokes.
function shade(g, m, scale) {
  const c = new Uint8Array(m.p.length / 3 * 4);
  for (let i = 0; i < m.p.length; i += 3) {
    const [x, y, z] = m.p.slice(i, i + 3), r = Math.hypot(y, z), nx = m.n[i], R = g.barrelR, deep = Math.max(0, g.h - x), open = R * R / (R * R + deep * deep), behind = clamp((g.top(r) - 0.003 - x) / 0.022, 0, 1);
    const corner = 1 - 0.45 * smooth(g.ringR - 0.01, g.barrelR, r) * deep / (deep + 0.05), light = r > R - 1e-3 ? open * (0.62 - 0.45 * smooth(g.ringX, g.ringX - 0.03, x)) + 0.38 * Math.exp(-deep / 0.02) : open * corner * (0.55 + 0.45 * Math.max(0, nx)) * (1 - 0.72 * behind) * (nx < -0.3 ? 0.4 : 1) * (r > g.ringR + 0.003 && r < R && x < g.ringX - 0.002 ? 0.4 : 1);
    c.set([0, 1, 2].map(() => Math.round(146 * scale * clamp(light, 0.08, 1))).concat(255), i / 3 * 4);
  }
  return c;
}

const goldUV = g => p => [0.5 + 0.4925 * p[2] / g.barrelR, 0.5 - 0.4925 * p[1] / g.barrelR];
const rim = (g, far) => [['LIP', 'polish', lip(g, far)], ['CENTRE', 'gold', centre(g, far).mesh(42, goldUV(g))], ['NUT', 'nut', centreLock(g, far)], ['BLACK', 'dark', blackBits(g, far)], ...(far ? [] : [['BOLTS', 'steel', fasteners(g)]])];

// The rim as the eye sees it at speed: hub, ring and dish unchanged, arms melted into a shallow disc, bolts into a ridge.
function rimBlur(g, far) {
  const { ringX, ringR, barrelR, top, back } = g, seg = far ? 40 : 84, T = flat0(g, far), uv = (x, y, z) => goldUV(g)([x, y, z]), solid = new Mesh(), disc = new Mesh();
  const wave = 0.078 * ringR / 0.211, flat = r => top(r) + (far ? 0 : CROWN) * (1 - smooth(ringR - 0.03, ringR, r)), nr = far ? 3 : 9, na = far ? 40 : 160;
  lathe(solid, far ? [[flat(wave), wave], [flat(0.062), 0.062], [T, HUB_R], [T - 0.014, 0.041]] : [...[wave, 0.072, 0.064, 0.056, 0.050, HUB_R].map(q => [flat(q), q]), [T - 0.0006, HUB_R - 0.0016], [T - 0.002, HUB_R - 0.0026], [T - 0.004, HUB_R - 0.003], [T - 0.018, HUB_R - 0.003]], seg, { uv });
  lathe(solid, (far ? [[ringX - 0.001, barrelR], [ringX, ringR]] : [[ringX - 0.003, barrelR], [ringX - 0.003, barrelR - 0.002], [ringX - 0.0011, barrelR - 0.002], [ringX - 0.0004, barrelR - 0.0027], [ringX - 0.0004, ringR + 0.0155], [ringX - 0.0012, ringR + 0.013], [ringX - 0.0012, ringR + 0.0075], [ringX - 0.0022, ringR + 0.0062], [ringX - 0.0022, ringR + 0.0048], [ringX, ringR + 0.004], [ringX, ringR]]), seg, { uv });
  lathe(solid, [[back(0.05), 0.02], [back(0.08), 0.08], [back(0.1125), 0.1125], [back(ringR), ringR], [back(ringR), barrelR]], far ? 20 : 48, { uv }); // back
  const X = (r, a) => { const t = clamp((r - wave) / (ringR - wave), 0, 1); return flat(r) - 0.0045 * Math.sin(Math.PI * t) - 0.0016 * Math.sin(Math.PI * t) * (1 - Math.cos(2 * SPOKES * a)); }, id = [], e = 1e-3;
  for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { const r = lerp(wave, ringR, j / nr), a = i / na * TAU, dr = (X(Math.min(r + e, ringR), a) - X(Math.max(r - e, wave), a)) / (j && j < nr ? 2 * e : e), da = (X(r, a + e) - X(r, a - e)) / (2 * e * r), y = Math.cos(a), z = Math.sin(a), p = [X(r, a), r * y, r * z]; id.push(disc.vert(p, unit([1, -dr * y + da * z, -dr * z - da * y]), uv(...p))); }
  for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const q = j * (na + 1) + i; disc.quad(id[q], id[q + 1], id[q + na + 2], id[q + na + 1]); }
  return [['LIP', 'polish', lip(g, far)], ['CENTRE', 'gold', solid], ['DISC', 'fan', disc], ['NUT', 'nut', centreLock(g, far)], ['BLACK', 'dark', blackBits(g, far)]];
}

// ---- tyres ------------------------------------------------------------------------------------------------------
// Half profile measured outwards along the rubber: crown, rounded shoulder, then a sidewall that leans out to a wider rim.
function tyreShape(w) {
  const R = w.radius, h = w.width / 2, F = w.rimRadius, c = 0.755 * h, e = 0.885 * h, drop = 0.36 * (R - F), crown = 0.003, len = c + (e - c + drop) * 0.80;
  const point = s => { const a = Math.abs(s), k = Math.sign(s) || 1; if (a <= c) return { x: s, r: R - crown * (a / c) ** 2 }; const f = (a - c) / (len - c) * Math.PI / 2; return { x: k * (c + (e - c) * Math.sin(f)), r: R - crown - drop * (1 - Math.cos(f)) }; };
  const at = s => { const p = point(s), d = 1e-4, a = point(s - d), b = point(s + d), n = unit([-(b.r - a.r), b.x - a.x]); return { ...p, n }; };
  const wall0 = [e, R - crown - drop], wall1 = [h - 0.006, F + 0.013]; // lean of the stretched sidewall
  const wall = (t, out = 0) => { const n = unit([wall0[1] - wall1[1], wall1[0] - wall0[0]]); const bulge = 0.0025 * Math.sin(Math.PI * t) + out; return [lerp(wall0[0], wall1[0], t) + n[0] * bulge, lerp(wall0[1], wall1[1], t) + n[1] * bulge]; };
  return { R, h, F, c, len, at, wall, bead: [[h - 0.0035, F + 0.0115], [h - 0.0035, F + 0.0065], [h - 0.008, F + 0.0015], [h - 0.014, F - 0.004]] };
}

function tyre(w, rear, far, tread) {
  const g = tyreShape(w), { c, len, at, wall, bead, R } = g, side = new Mesh(), top = new Mesh(), seg = far ? 44 : 64, blocks = tread === 'blocks' && !far;
  const grooves = rear ? [[0.024, 0.0055], [0.073, 0.0065], [0.122, 0.0055]] : [[0.021, 0.005], [0.071, 0.006]], deep = 0.008;
  const run = []; // half of the tread, from the centre line outwards
  if (far) for (const s of [0, c * 0.6, c, lerp(c, len, 0.5), len]) run.push([at(s).x, at(s).r]);
  else {
    const put = (s, d = 0) => { const p = at(s); run.push([p.x - p.n[0] * d, p.r - p.n[1] * d]); };
    put(0); if (blocks) { for (const s of [0.35 * c, 0.7 * c, c]) put(s, deep); run[0][1] -= deep; }
    else for (const [s, hw] of grooves) { put(s - hw - 0.0005); put(s - hw + 0.0012, deep); put(s + hw - 0.0012, deep); put(s + hw + 0.0005); }
    for (const t of blocks ? [0.2, 0.4, 0.6] : [0, 0.2, 0.4, 0.6, 0.8]) put(lerp(c, len, t), blocks ? deep * (1 - t) : 0);
    put(len);
  }
  const plain = [0.3, 0.7, 1].map(t => wall(t)), ringed = [[0.08], [0.11, 0.0022], [0.17, 0.0022], [0.20], [0.30], [0.34, 0.0026], [0.41, 0.0026], [0.425, 0.0012], [0.45, 0.0012], [0.465, 0.0026], [0.55, 0.0026], [0.565, 0.0012], [0.59, 0.0012], [0.605, 0.0026], [0.68, 0.0026], [0.72], [0.90], [1]].map(q => wall(...q));
  const neg = a => a.map(([x, r]) => [-x, r]).reverse(), out = [...(far ? [wall(0.5), wall(1)] : ringed), ...(far ? [bead[1], bead[3]] : bead)], inn = [...(far ? [wall(1)] : plain), ...(far ? [bead[3]] : bead)];
  const all = [...neg(inn), ...neg(run.slice(1)), ...run, ...out], first = inn.length, last = all.length - out.length - 1;
  lathe(k => k >= first && k < last ? top : side, all, seg, { crease: 40, uv: (x, y, z, a) => { const r = Math.hypot(y, z), n = Math.abs(x) >= g.at(len).x - 1e-6; return n ? discUV(y, z, 0.49 / R) : [0.5 + x, a / TAU * Math.round(TAU * R)]; } });
  if (blocks) cutBlocks(top, side, g, rear);
  return [['TREAD', 'tread', top], ['WALL', 'tyre', side]];
}

// A raised pad between rows s0..s1 and angles a0..a1 on the surface S(s) -> { x, r, n }. lean shears it into a V pattern.
function pad(m, S, s0, s1, a0, a1, lean, up, down, nt, na, uv) {
  const P = (t, u, d) => { const s = lerp(s0, s1, t), q = S(s), a = lerp(a0, a1, u) + lean * (Math.abs(s) - Math.abs(s0)), r = q.r + q.n[1] * d; return { p: [q.x + q.n[0] * d, r * Math.cos(a), r * Math.sin(a)], n: [q.n[0], q.n[1] * Math.cos(a), q.n[1] * Math.sin(a)], a }; };
  const id = []; for (let i = 0; i <= nt; i++) for (let j = 0; j <= na; j++) { const v = P(i / nt, j / na, up); id.push(m.vert(v.p, v.n, uv(v.p, v.a))); }
  for (let i = 0; i < nt; i++) for (let j = 0; j < na; j++) { const k = i * (na + 1) + j; m.quad(id[k], id[k + 1], id[k + na + 2], id[k + na + 1]); }
  const mid = P(0.5, 0.5, down).p, wallQ = (A, B) => { const f = [P(...A, up).p, P(...B, up).p, P(...B, down).p, P(...A, down).p]; m.flat(f, sub(f[0].map((v, i) => (v + f[1][i]) / 2), mid)); };
  for (let j = 0; j < na; j++) for (const t of [0, 1]) wallQ([t, j / na], [t, (j + 1) / na]);
  for (let i = 0; i < nt; i++) for (const u of [0, 1]) wallQ([i / nt, u], [(i + 1) / nt, u]);
}

function cutBlocks(top, side, g, rear) {
  const n = rear ? 36 : 32, pitch = TAU / n, deep = 0.0065, uv = (p, a) => [0.5 + p[0], a / TAU * Math.round(TAU * g.R)];
  const cols = rear ? [[0.024, 0.066, 0.86, 2.2], [0.075, 0.120, 0.84, 2.2]] : [[0.022, 0.070, 0.86, 2.4]], edge = rear ? 0.129 : 0.079;
  lathe(top, [[-0.0155, g.R - 0.0065], [-0.0145, g.at(0.0145).r], [0, g.R], [0.0145, g.at(0.0145).r], [0.0155, g.R - 0.0065]], 68, { uv: (x, y, z, a) => uv([x], a) });
  for (let i = 0; i < n; i++) for (const k of [1, -1]) {
    cols.forEach(([a, b, fill, lean], q) => { const o = (i + q * 0.45) * pitch; pad(top, g.at, k * a, k * b, o, o + pitch * fill, lean, 0, -deep, 1, 2, uv); });
    const o = (i + 0.7) * pitch; pad(top, g.at, k * edge, k * (g.len - 0.004), o, o + pitch * 0.89, 0.8, 0, -deep, 4, 2, uv);
  }
  const wall = s => { const [x, r] = g.wall(s), [x1, r1] = g.wall(s + 1e-3), n = unit([-(r1 - r), x1 - x]); return { x, r, n }; }, wuv = p => discUV(p[1], p[2], 0.49 / g.R);
  for (let i = 0; i < 60; i++) { const o = i / 60 * TAU; pad(side, wall, 0.76, 0.87, o, o + 0.05, 0.3, 0.0022, 0, 1, 1, wuv); }
}

// ---- assembly ---------------------------------------------------------------------------------------------------
const CORNERS = [['LF', 1, false], ['RF', -1, false], ['LR', 1, true], ['RR', -1, true]];
// Same rule as a 'patch' in tools/mesh.js: the part's own UVs, shrunk into a small square of the sheet.
function spot(uvs, { at, size, perMetre }) {
  const range = k => { let lo = Infinity, hi = -Infinity; for (let i = k; i < uvs.length; i += 2) { lo = Math.min(lo, uvs[i]); hi = Math.max(hi, uvs[i]); } return [(lo + hi) / 2, hi - lo]; }, r = [range(0), range(1)], k = Math.min(perMetre, size / Math.max(r[0][1], r[1][1], 1e-9));
  return uvs.map((v, i) => at[i & 1] + k * (v - r[i & 1][0]));
}
// Our own sheet (wheel-material/make-textures.js): gold disc on the left half, polished strip top right, plain squares bottom right.
const SQUARE = { steel: 0, nut: 1, dark: 3 };
const ownUV = (name, uvs) => { const q = SQUARE[name], out = []; for (let i = 0; i < uvs.length; i += 2) { const [u, v] = [uvs[i], uvs[i + 1]]; out.push(...(name === 'polish' ? [0.502 + 0.496 * u, 0.005 + 0.49 * v] : q === undefined ? [u / 2, v] : [0.5625 + 0.125 * q, 0.625]), 0); } return out; };
const paint = (name, uvs, finish) => finish === 'own' ? { material: name === 'fan' ? 'rimAlpha' : 'rim', streams: { uvw0: ownUV(name, uvs) } } : { material: 'metal', streams: { uv0: spot(uvs, FINISHES[name === 'fan' ? 'gold' : name]) } };
function toPart(slot, parent, dir, [label, material, m, skin]) {
  const flip = a => a.map((v, i) => i % 3 ? v : v * dir), indices = [];
  for (let t = 0; t < m.i.length; t += 3) indices.push(...(dir > 0 ? m.i.slice(t, t + 3) : [m.i[t], m.i[t + 2], m.i[t + 1]]));
  const p = { name: `${slot}_${label}`, slot, parent, material, positions: flip(m.p), normals: flip(m.n), uvs: m.t.slice(), indices }; if (!skin) return p;
  const { material: made, streams } = paint(material, p.uvs, skin.finish); return { ...p, material: made, finish: material, look: /gold|fan/.test(material) ? 'rim' : 'metal', streams: { ...streams, colour: skin.colour } };
}
function corners(stance, make) { // left and right share one shape
  const done = new Map(), shape = rear => { if (!done.has(rear)) done.set(rear, make(rear ? stance.rear : stance.front, rear)); return done.get(rear); };
  return CORNERS.flatMap(([id, dir, rear]) => shape(rear).flatMap(([slot, list]) => list.filter(q => q[2].i.length).map(q => toPart(slot.replace('xx', id), 'wheel_' + id, dir, q))));
}
// The stock sheet's only real gold is a bright yellow one. Baked darker, more of what you see is its golden reflection and less is paint.
const GOLD_SHADE = 0.48;
const dressed = (g, list, finish) => list.map(([label, name, m]) => [label, name, m, { finish, colour: shade(g, m, finish === 'stock' && /gold|fan/.test(name) ? GOLD_SHADE : 1) }]), usual = TABLE.wheels.finish;

function build({ stance, detail = 'near', tread = 'grooves', brakes = 'wheel', finish = usual }) {
  const far = detail === 'far'; return corners(stance, (w, rear) => { const g = rimSpec(w, rear, brakes); return [['WHEEL_xx', dressed(g, rim(g, far), finish)], ['TIRE_xx', tyre(w, rear, far, tread)]]; });
}
function buildBlur({ stance, detail = 'near', brakes = 'wheel', finish = usual }) {
  return corners(stance, (w, rear) => { const g = rimSpec(w, rear, brakes); return [['WHEEL_xx_BLUR', dressed(g, rimBlur(g, detail === 'far'), finish)]]; });
}

// Bones in the stock order, in car space, and four bone indices and weights per vertex.
// mode 'rigid': everything follows the wheel. mode 'contact': only rubber near the ground hands over to the ground bones.
function tyreSkin(part, stance, mode = 'rigid') {
  const id = part.parent.slice(6), dir = id[0] === 'L' ? 1 : -1, w = id[1] === 'R' ? stance.rear : stance.front, X = w.centreX * dir, low = w.y - w.rimRadius, half = w.width / 2 - 0.004;
  const bones = [['CARCASS', [X, w.y, w.z]], ['RIM', [X, low, w.z]], ['ROAD', [X, 0, w.z]], ['SIDEWALL_LEFT', [X + half, low / 2, w.z]], ['SIDEWALL_RIGHT', [X - half, low / 2, w.z]]].map(([n, position]) => ({ name: `bone_TIRE_${id}_${n}`, position }));
  const indices = [], weights = [];
  for (let i = 0; i < part.positions.length; i += 3) {
    const [x, y, z] = part.positions.slice(i, i + 3), r = Math.hypot(y, z), down = mode === 'contact' ? smooth(Math.cos(48 * RAD), 1, -y / r) : 0;
    const road = smooth(lerp(w.rimRadius, w.radius, 0.45), w.radius - 0.004, r), bead = 1 - smooth(w.rimRadius + 0.004, lerp(w.rimRadius, w.radius, 0.45), r);
    indices.push(0, 1, 2, x >= 0 ? 3 : 4); weights.push(1 - down, down * bead, down * road, down * (1 - bead - road));
  }
  return { bones, indices, weights };
}

// The turning arms for the see-through blur disc, wheel centre in the middle, edge of the barrel at the rim of the picture.
// Alpha is solid at the hub and ring, ten soft fans further in, twenty finer ones where the arms have split.
function blurTexture(size = 256, rgb = [205, 170, 90]) {
  const px = Buffer.alloc(size * size * 4);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = (i + 0.5) / size * 2 - 1, v = 1 - (j + 0.5) / size * 2, r = Math.hypot(u, v), a = Math.atan2(u, v), split = smooth(0.52, 0.64, r), fan = lerp((0.5 + 0.5 * Math.cos(SPOKES * a)) ** 1.5, 0.5 - 0.5 * Math.cos(2 * SPOKES * a), split);
    const solid = Math.max(1 - smooth(0.36, 0.46, r), smooth(0.86, 0.89, r)), alpha = Math.max(solid, lerp(0.52, 0.30, split) + 0.16 * fan), lit = 0.80 + 0.20 * Math.max(solid, fan);
    rgb.forEach((c, k) => { px[(j * size + i) * 4 + k] = c * lit; }); px[(j * size + i) * 4 + 3] = 255 * alpha;
  }
  return px;
}
module.exports = { build, buildBlur, tyreSkin, blurTexture };
