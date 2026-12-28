// F40 kit wheels: three-piece forged mesh rims with a gold centre and a polished stepped lip, stretched tyres and spin-blur rims. Part format: kit/CONTRACT.md.
//   build({ stance, detail, tread, brakes, finish })  rims and tyres, all four corners
//   buildBlur({ stance, detail, brakes, finish })     spin-blur rims only (stock nodes *_WHEEL_xx_BLUR)
//   tyreSkin(part, stance, mode)                      bones and weights for a tyre part (see kit/f40/wheels-notes.md)
//   blurTexture(size)                                 RGBA pixels for the blur disc, soft arms and legs in the alpha channel
// tread:  'grooves' (default) has nothing that would show if the tyre mesh does not turn; 'blocks' has cut blocks.
// brakes: 'wheel' (default) clears the stock disc and caliper if they move out with the wheel;
//         'hub' is a far deeper dish, only for brakes that stay at the stock hub position.
// finish: 'stock' puts every piece on a plain spot of the stock parts sheet (materials.json, metal.finishes), so a wheel is one material.
//         'own' is for the textures in kit/f40/wheel-material (places on the sheet: layout.js there). The default is materials.json, wheels.finish.
// Every part also carries `slot`, the stock mesh it stands in for (WHEEL_LF, TIRE_LF, WHEEL_LF_BLUR, ...), and rim parts `finish`, their colour name.
'use strict';
const TABLE = require('../materials.json'), FINISHES = TABLE.materials.metal.finishes, L = require('../wheel-material/layout.js');
const TAU = Math.PI * 2, RAD = Math.PI / 180, SPOKES = L.SPOKES, HALF = Math.PI / SPOKES, mm = 0.001; // HALF is the angle from the middle of an arm to the middle of the gap beside it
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
  flat(pts, towards, uv) { let n = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))); if (dot(n, towards) < 0) n = n.map(v => -v); const k = uv || (Math.abs(n[0]) > 0.6 ? p => discUV(p[1], p[2]) : p => [p[0], Math.abs(n[1]) > Math.abs(n[2]) ? p[2] : p[1]]); this.quad(...pts.map(p => this.vert(p, n, k(p)))); }
  // A copy of another mesh, moved by `at` (points) and turned by `turn` (points and normals).
  stamp(m, turn = v => v, at = [0, 0, 0]) { const n = this.p.length / 3; for (let i = 0; i < m.p.length; i += 3) this.vert(turn(m.p.slice(i, i + 3)).map((v, k) => v + at[k]), turn(m.n.slice(i, i + 3)), m.t.slice(i / 3 * 2, i / 3 * 2 + 2)); for (const i of m.i) this.i.push(i + n); return this; }
}

// Spin a profile [[x, r], ...] about the x axis. Travel towards +x gives normals away from the axis.
// `into` is a mesh, or a function(segment index) returning one. facet: flat sides, for nuts and bolts. uv(x, y, z, angle, planar, point number)
function lathe(into, pts, seg, { crease = 35, facet = false, at = [0, 0], phase = 0, uv } = {}) {
  const pick = typeof into === 'function' ? into : () => into, k0 = facet ? Math.cos(Math.PI / seg) : 1, rows = new Map();
  const len = pts.slice(1).map((q, k) => Math.hypot(q[0] - pts[k][0], q[1] - pts[k][1])), nrm = pts.slice(1).map((q, k) => unit([-(q[1] - pts[k][1]) * k0, q[0] - pts[k][0]])), limit = Math.cos(crease * RAD);
  const normalAt = (k, j) => { const e = j === k ? k - 1 : k + 1, o = nrm[e]; return o && dot(nrm[k], o) > limit ? unit([0, 1].map(c => nrm[k][c] * len[k] + o[c] * len[e])) : nrm[k]; }; // long faces stay flat, the small ones between them take the bend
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
// The lip steps in to RO, the outer edge of the gold ring. Behind the ring the barrel is wider (BR), so that the caliper keeps its room.
// ringX is the front of the bolt ring. The arms and the rim that carries them stand HIGH in front of it. dish is measured from the lip to the ring.
const HIGH = 0.0090;
function rimSpec(w, rear, brakes) {
  const h = w.width / 2, F = w.rimRadius, shift = brakes === 'hub' ? w.centreX - (rear ? 0.77 : 0.78) : 0;
  const cal = (rear ? 0.105 : 0.0578) - shift + 0.008, disc = (rear ? 0.0811 : 0.0384) - shift + 0.008, room = r => table([[0.055, disc], [0.078, cal]], r);
  const dish = brakes === 'hub' ? (rear ? 0.165 : 0.070) : (rear ? 0.079 : 0.036), ringX = h - dish, rise = 0.014;
  const RO = rear ? 0.212 : 0.200, BR = F - (rear ? 0.020 : 0.0155), ringR = RO - 0.0285, k = ringR / 0.1715, HUB = 0.065 * k; // ringR: outer end of the windows. HUB: front edge of the hub bowl
  const top = r => ringX + HIGH + rise * clamp((ringR - r) / (ringR - HUB), 0, 1.05), T = top(HUB); // the face climbs like a flat cone towards the hub
  const flatBack = Math.max(room(0.0705), T - 0.060), deep = r => top(r) - table([[0.085, 0.046], [0.12, 0.041], [ringR, 0.036]], r);
  const back = r => Math.max(room(r), lerp(flatBack, Math.max(room(r), deep(r)), smooth(0.0705, 0.085, r)));
  return { h, F, ringX, RO, BR, ringR, rear, top, back, T, HUB, k };
}

// Triangles given as corner points { p, uv }. mesh() joins equal points and smooths across every edge flatter than `crease`; big faces count more than
// the small bevels beside them, so they stay flat. tag keeps apart what must not share points, like the two mirrored halves of a picture.
class Solid {
  constructor() { this.t = []; }
  tri(a, b, c, out, tag = 0) { const g = cross(sub(b.p, a.p), sub(c.p, a.p)), l = Math.hypot(...g); if (l > 1e-11) this.t.push(dot(g, out) >= 0 ? { v: [a, b, c], n: g.map(q => q / l), l, tag } : { v: [a, c, b], n: g.map(q => -q / l), l, tag }); }
  quad(a, b, c, d, out, tag) { // split along the diagonal that keeps both halves facing out
    const f = (p, q, r) => dot(cross(sub(q.p, p.p), sub(r.p, p.p)), out);
    if (Math.abs(Math.min(f(a, b, c), f(a, c, d))) * Math.sign(f(a, b, c) * f(a, c, d)) >= Math.abs(Math.min(f(a, b, d), f(b, c, d))) * Math.sign(f(a, b, d) * f(b, c, d))) { this.tri(a, b, c, out, tag); this.tri(a, c, d, out, tag); } else { this.tri(a, b, d, out, tag); this.tri(b, c, d, out, tag); }
  }
  loops(rows, out, uv) { for (let j = 1; j < rows.length; j++) for (let i = 0, n = rows[j].length; i < n; i++) { const q = [rows[j - 1][i], rows[j - 1][(i + 1) % n], rows[j][(i + 1) % n], rows[j][i]], a = Math.atan2(q[0][2] + q[1][2] + q[2][2] + q[3][2], q[0][1] + q[1][1] + q[2][1] + q[3][1]), [ox, or] = out[j - 1]; this.quad(...q.map(p => ({ p, uv: uv(p, j - 1, a) })), [ox, or * Math.cos(a), or * Math.sin(a)], j); } return this; } // closed rings of points round the x axis
  mesh(crease) {
    const m = new Mesh(), limit = Math.cos(crease * RAD), at = new Map(), made = new Map(), key = p => p.map(v => Math.round(v * 2e6)).join();
    for (const t of this.t) { t.k = t.v.map(q => key(q.p)); t.k.forEach((k, i) => { const e = sub(t.v[(i + 1) % 3].p, t.v[i].p), f = sub(t.v[(i + 2) % 3].p, t.v[i].p), w = Math.acos(clamp(dot(unit(e), unit(f)), -1, 1)) * t.l; if (!at.has(k)) at.set(k, []); at.get(k).push([t.n, w]); }); }
    for (const t of this.t) m.i.push(...t.v.map((q, i) => {
      const n = [0, 0, 0]; for (const [o, w] of at.get(t.k[i])) if (dot(o, t.n) > limit) for (let c = 0; c < 3; c++) n[c] += o[c] * w;
      const u = unit(n), id = [t.k[i], t.tag, u.map(v => Math.round(v * 500)).join(), q.uv.map(v => Math.round(v * 1e5)).join()].join('|'); if (!made.has(id)) made.set(id, m.vert(q.p, u, q.uv)); return made.get(id);
    }));
    return m;
  }
}

// Half outline of one window, [distance along its middle line, distance to the side], from its hub end round to the middle of its ring end.
// cuts: distances from the wheel centre where the next side piece starts.
// nose [start, length, half width], open: angle at which the sides leave it; end: angle of the ring corner, lean: way the side points there; n: points for nose, side pieces, corner, ring end.
function outline({ nose: [p0, a, b], open = 0, end, lean, bow = 0.4, corner, cuts = [] }, R, n) {
  const turn = open ? Math.atan(b / a / Math.tan(open)) : Math.PI / 2, round = f => [p0 + a * (1 - Math.cos(f)), b * Math.sin(f)], E = [R * Math.cos(end), R * Math.sin(end)], S = round(turn), W = Math.hypot(E[0] - S[0], E[1] - S[1]) * bow, B = [S[0] + W * Math.cos(open), S[1] + W * Math.sin(open)], C = [E[0] - W * Math.cos(lean), E[1] - W * Math.sin(lean)];
  const side = t => [0, 1].map(k => (1 - t) ** 3 * S[k] + 3 * t * (1 - t) ** 2 * B[k] + 3 * t * t * (1 - t) * C[k] + t ** 3 * E[k]), find = ok => { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const t = (lo + hi) / 2; if (ok(side(t))) lo = t; else hi = t; } return lo; };
  const stop = find(p => Math.hypot(p[0] - E[0], p[1] - E[1]) > corner), marks = [0, ...cuts.map(c => find(p => Math.hypot(...p) < c)), stop], out = [];
  for (let i = 0; i < n.nose; i++) out.push(round(i / n.nose * turn));
  n.side.forEach((c, k) => { for (let i = 0; i < c; i++) out.push(side(lerp(marks[k], marks[k + 1], i / c))); });
  const P = side(stop), a1 = end - corner / R, Q = [R * Math.cos(a1), R * Math.sin(a1)];
  for (let i = 0; i < n.corner; i++) { const t = i / n.corner; out.push([0, 1].map(k => (1 - t) ** 2 * P[k] + 2 * t * (1 - t) * E[k] + t * t * Q[k])); }
  for (let i = 0; i <= n.ring; i++) { const f = a1 * (1 - i / n.ring); out.push([R * Math.cos(f), R * Math.sin(f)]); }
  return out;
}
// Unit vectors from each outline point into the metal, and the outline moved that way by d (one number, or one per point).
const inward = o => o.map((p, i) => { const t = i === 0 ? [0, 1] : i === o.length - 1 ? [0, -1] : unit(sub(o[i + 1], o[i - 1])); return [-t[1], t[0]]; });
const grown = (o, d) => { const n = inward(o); return o.map((p, i) => { const e = typeof d === 'number' ? d : d[i]; return [p[0] + n[i][0] * e, p[1] + n[i][1] * e]; }); };

// The two windows: a long one between two arms, widest near the hub, and a three-cornered one inside each Y. Measured on the owner's front wheel and on the
// straight-on photo of the race wheel (wheels-notes.md). The legs of two neighbours almost meet at the ring; each is about 9 mm wide at the fork and 7 mm at the ring.
// Their point counts belong together: both have the same number from the fork outwards.
function openings({ k, ringR }, far) {
  const nGap = far ? { nose: 3, side: [1, 1, 2], corner: 1, ring: 1 } : { nose: 8, side: [3, 5, 7], corner: 6, ring: 2 }, nFork = far ? { nose: 1, side: [2], corner: 1, ring: 1 } : { nose: 5, side: [7], corner: 6, ring: 2 }, fork = 0.1195 * k;
  return { nGap, nFork, fork, gapO: outline({ nose: [0.0765 * k, 0.0230 * k, 0.0165 * k], end: 3.9 * RAD, lean: -9 * RAD, bow: 0.42, corner: 7.5 * mm, cuts: [fork - 0.002, fork + 0.008] }, ringR, nGap), forkO: outline({ nose: [fork, 0.0045, 0.0046], open: 30 * RAD, end: 8.7 * RAD, lean: 17 * RAD, corner: 8.5 * mm }, ringR, nFork) };
}
// Half the angle a window takes up on the circle of radius r.
const halfAngle = o => { const rows = o.map(([p, q]) => [Math.hypot(p, q), Math.atan2(q, p)]); return r => { let w = 0; for (let i = 1; i < rows.length; i++) { const [a, b] = [rows[i - 1], rows[i]], t = (r - a[0]) / (b[0] - a[0] || 1e-9); if (t >= 0 && t <= 1) w = Math.max(w, lerp(a[1], b[1], t)); } return w; }; };

// Hub bowl, seen from its front edge: [depth below the edge, radius]. A long cone wall, a round step, a floor, then a small well for the nut.
const BOWL = [[0.0262, 0.0562], [0.0288, 0.0550], [0.0306, 0.0530], [0.0317, 0.0498], [0.0322, 0.0455], [0.0326, 0.0395], [0.0332, 0.0362], [0.0344, 0.0343], [0.0364, 0.0332], [0.0395, 0.0328]], FARBOWL = [1, 3, 6, 9];

// The gold centre: arms that each split into two legs. Only half of one is worked out, from the middle of an arm to the middle of the gap
// beside it; the rest is mirrored and turned copies. Points are [x, radius, angle], and place on the sheet where the picture is not simply the view from the front.
function centre(g, far) {
  const { ringR, RO, ringX, top, back, T, HUB, k } = g, s = new Solid(), H = HALF, { nGap, fork, gapO, forkO } = openings(g, far), gapA = halfAngle(gapO), forkA = halfAngle(forkO);
  const gapP = o => o.map(([p, q]) => [Math.hypot(p, q), H - Math.atan2(q, p)]), forkP = o => o.map(([p, q]) => [Math.hypot(p, q), Math.atan2(q, p)]);
  const once = (turn, whole) => ((turn % whole) + whole) % whole, chart = { // place on the sheet; mid is the angle in the middle of the face, so that no face reaches over a join
    face: ([, r, a], m) => L.face(r * Math.cos(a) / k, m * r * Math.sin(a) / k), back: ([, r, a], m) => L.back(r * Math.cos(a) / k, m * r * Math.sin(a) / k), wall: v => [v[3], v[4]],
    ring: ([, r, a], m, f, mid) => { const c = once(mid, Math.PI); return L.round(g.rear ? L.RECT.ring2 : L.RECT.ring, (c + f(a) - mid) / Math.PI, L.ringT((RO - r) * 1000)); },
    bowl: ([, , a, t], m, f, mid) => L.round(L.RECT.bowl, (once(mid, TAU) + f(a) - mid) / TAU, t),
  };
  const copies = []; for (let i = 0; i < SPOKES; i++) for (const m of [1, -1]) copies.push([a => m * a + 2 * H * i, m]);
  const put = (A, B, C, D, out, uv) => { for (const [f, m] of copies) { const mid = f((A[2] + B[2] + C[2] + D[2]) / 4), q = [A, B, C, D].map(v => ({ p: [v[0], v[1] * Math.cos(f(v[2])), v[1] * Math.sin(f(v[2]))], uv: chart[uv](v, m, f, mid) })), [ox, or, oa] = out; s.quad(...q, [ox, or * Math.cos(mid) - oa * m * Math.sin(mid), or * Math.sin(mid) + oa * m * Math.cos(mid)], uv === 'wall' ? 'w' + m : uv); } };
  const strip = (A, B, out, uv) => { for (let i = 1; i < A.length; i++) put(A[i - 1], A[i], B[i], B[i - 1], typeof out === 'function' ? out(i) : out, uv); };
  const zip = (A, B, out, uv) => { let i = 0, j = 0; while (i < A.length - 1 || j < B.length - 1) if (j === B.length - 1 || i < A.length - 1 && A[i + 1][2] <= B[j + 1][2]) { put(A[i], A[i + 1], B[j], B[j], out, uv); i++; } else { put(A[i], B[j], B[j + 1], B[j + 1], out, uv); j++; } }; // rows with different point counts
  const UP = [1, 0, 0], DOWN = [-1, 0, 0], e = (far ? 2 : 1.5) * mm, face = ([r, a], drop = 0) => [top(r) - drop, r, a], arc = (r, x, m, ...more) => Array.from({ length: m + 1 }, (_, c) => [x, r, H * c / m, ...more]);
  const bevel = (far ? [0, 90] : [0, 30, 60, 90]).map(d => [e * (1 - Math.cos(d * RAD)), e * (1 - Math.sin(d * RAD))]); // the small round edge: [into the metal, below the face]

  // Edges and side walls of the windows. The long window has a trough milled into its walls, all round the hub end and out to where the ring begins:
  // below a straight edge the wall falls back into the arm, and its foot comes out again, most of all at the hub, like a spoon. At the ring end both windows have a ledge.
  const feet = [];
  for (const [o, polar, sign, rect, n, scoop] of [[gapO, gapP, -1, L.RECT.gapWall, nGap, 1], [forkO, forkP, 1, L.RECT.forkWall, null, 0]]) {
    const edges = bevel.map(([d, drop]) => polar(grown(o, d)).map(p => face(p, drop))); for (let i = 1; i < edges.length; i++) strip(edges[i - 1], edges[i], UP, 'face');
    const facing = i => { const t = unit(sub(o[i], o[i - 1])); return [0, t[1], -t[0] * sign]; }; // out of the metal
    const run = [0]; for (let i = 1; i < o.length; i++) run.push(run[i - 1] + Math.hypot(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1]));
    const total = run.at(-1), into = inward(o), turn = run[o.length - 1 - nGap.ring - nGap.corner], rows = []; // turn: where the corner to the ring begins
    const at = (i, t) => { // [into the metal, below the face] at t = 0 (under the straight edge) to 1 (foot) for outline point i
      const r = Math.hypot(...o[i]), leg = r * (H - gapA(r) - forkA(r)), live = scoop * smooth(0, 24 * mm, turn - 7 * mm - run[i]), end = Math.sqrt(1 - (1 - live) ** 2), ledge = smooth(turn + 1 * mm, turn + 11 * mm, run[i]), foot = scoop * lerp(6 * mm, 2.0 * mm, smooth(4 * mm, 30 * mm, run[i])) * live;
      const H0 = top(r) - back(Math.hypot(...o[i].map((v, c) => v - into[i][c] * (foot + ledge * 3.4 * mm)))), mid = (H0 + 1.5 * mm) / 2, half = Math.max(1 * mm, H0 / 2 - 3.6 * mm) * lerp(scoop ? 0.6 : 0.98, 1, end), deep = Math.min(lerp(7.0, 4.0, smooth(0.095 * k, 0.14 * k, r)) * mm, (r < fork ? 0.72 : 0.46) * leg) * Math.min(1, H0 / (26 * mm)); // leg: how wide the metal is here, half an arm or a whole leg
      return [live * deep * 4 * t * (1 - t) - foot * smooth(0.45, 1, t) - ledge * 3.4 * mm * smooth(0.16, 0.42, t), mid + half * (2 * t - 1)];
    };
    const place = (i, d, x, v) => { const q = into[i], p = [o[i][0] + q[0] * d, o[i][1] + q[1] * d], [r, a] = polar([p])[0]; return [x === null ? back(r) + 0.8 * mm : x, r, a, ...L.on(rect, run[i] / total, v)]; };
    const steps = far ? [] : scoop ? [0, 0.13, 0.3, 0.5, 0.7, 0.87, 1] : [0, 0.2, 0.32, 0.45, 1], last = o.map((_, i) => at(i, 1)[0]);
    rows.push(edges[0].map(([x, r, a], i) => [x, r, a, ...L.on(rect, run[i] / total, 0)]));
    for (const t of steps) rows.push(o.map((p, i) => { const [d, z] = at(i, t); return place(i, d, top(Math.hypot(...p)) - z, 0.10 + 0.80 * t); }));
    if (far) rows.push(o.map((_, i) => place(i, 0, null, 1))); else rows.push(o.map((_, i) => place(i, last[i], null, 1)));
    for (let i = 1; i < rows.length; i++) strip(rows[i - 1], rows[i], facing, 'wall');
    const foot = polar(grown(o, far ? 0.8 * mm : last.map(d => d + 0.8 * mm))).map(([r, a]) => [back(r), r, a]); strip(rows.at(-1), foot, DOWN, 'back'); feet.push(foot.map(([, r, a]) => [r, a]));
  }
  // Arm and legs: rungs from the arm's middle line, then the fork's edge, across to the gap's edge. Returns the hub end, and everything along the ring.
  const ladder = (R, Y, height, out, cells, uv) => {
    const n = R.length - Y.length, f = (Y[0][0] - R[0][0]) / (R[n][0] - R[0][0]), A = [...R.slice(0, n).map(q => [R[0][0] + (q[0] - R[0][0]) * f, 0]), ...Y], m = R.length - 1 - nGap.ring;
    const rows = R.slice(0, m + 1).map((q, i) => Array.from({ length: cells + 1 }, (_, c) => height([lerp(A[i][0], q[0], c / cells), lerp(A[i][1], q[1], c / cells)]))); for (let i = 1; i <= m; i++) strip(rows[i - 1], rows[i], out, uv);
    return [rows[0], [...A.slice(m + 1).reverse().map(q => height(q)), ...rows[m], ...R.slice(m + 1).map(q => height(q))]];
  };
  const inner = bevel.at(-1)[0], [hubRow, ringRow] = ladder(gapP(grown(gapO, inner)), forkP(grown(forkO, inner)), face, UP, far ? 1 : 2, 'face');
  const [hubBack, ringBack] = ladder(...feet, ([r, a]) => [back(r), r, a], DOWN, 1, 'back');
  // Hub: the face runs up to the edge of the bowl, over it and down to the seat of the nut.
  const cells = far ? 2 : 4, lens = [0]; for (let i = 0; i < BOWL.length; i++) lens.push(lens[i] + Math.hypot(BOWL[i][0] - (i ? BOWL[i - 1][0] : 0.0015), BOWL[i][1] - (i ? BOWL[i - 1][1] : 0.065)));
  let last = arc(HUB + e, top(HUB + e), cells); zip(hubRow, last, UP, 'face');
  for (const [d, drop] of [...bevel].reverse().slice(1)) { const row = arc(HUB + d, T - drop, cells); strip(last, row, UP, 'face'); last = row; }
  last = arc(HUB, T - e, cells, 0); for (const i of far ? FARBOWL : BOWL.keys()) { const row = arc(BOWL[i][1], T - BOWL[i][0], cells, lens[i + 1] / lens.at(-1)); strip(last, row, [1, -1, 0], 'bowl'); last = row; }
  let rear = hubBack; for (const r of [0.0705, 0.050]) { const row = arc(r, back(r), far ? 1 : 2); zip(rear, row, DOWN, 'back'); rear = row; } if (!far) strip(rear, arc(0.0365, Math.min(back(0.05) + 0.010, T - 0.049), 2), [-1, -1, 0], 'back');
  // Ring: the raised rim that carries the legs, a round step down to the floor, then low pads with a wavy edge round each bolt, and a fine groove against the lip.
  const { boltR, floor, bay } = ringParts(g), hi = floor + L.SECTION.at(-1)[1] * mm, cut = far ? [9, 6, 1] : [...L.SECTION.keys()].slice(1).reverse(), step = cut.map(i => [RO - L.SECTION[i][0] * mm, floor + L.SECTION[i][1] * mm]), few = far ? 1 : 5;
  let rest = arc(step[0][0], hi, few); zip(ringRow, rest, UP, 'face'); for (const [r, x] of step.slice(1)) { const row = arc(r, x, few); strip(rest, row, [0.5, 1, 0], 'ring'); rest = row; }
  zip(ringBack, arc(RO, back(ringR), far ? 1 : 3), DOWN, 'back'); if (far) { strip(rest, arc(RO, ringX, few), UP, 'ring'); return s; }
  const cols = [0, 1.8, 3.4, 4.6, 5.7, 6.7, 7.8, 9.2, 11.2, 14.5].map(d => d * mm / boltR), angles = [...cols, H / 2, ...cols.map(d => H - d).reverse()], pad = ringX, end = RO - 2.2 * mm; // bolts at both ends of the piece: over the middle of an arm and over the middle of a gap
  const row = f => angles.map(a => { const [r, x] = f(Math.min(a, H - a) * boltR); return [x, r, a]; });
  const rows = [d => [bay(d) - 1.0 * mm, floor], d => [bay(d) - 0.1 * mm, floor + 0.25 * mm], d => [bay(d) + 0.6 * mm, pad - 0.25 * mm], d => [bay(d) + 1.4 * mm, pad], () => [end - 0.6 * mm, pad], () => [end, pad - 0.6 * mm], () => [end + 0.05 * mm, pad - 3.6 * mm], () => [RO, pad - 3.6 * mm]].map(row);
  zip(rest, rows[0], UP, 'ring'); for (let i = 1; i < rows.length; i++) strip(rows[i - 1], rows[i], i === 6 ? [0, 1, 0] : UP, 'ring');
  return s;
}
// Shape of the ring's front: where the bolts sit, the floor they stand on, and where the pad begins at the distance d along the ring from the next bolt.
function ringParts({ RO, ringX }) { return { boltR: RO - 12 * mm, floor: ringX - 1.2 * mm, bay: d => RO - 14.8 * mm + 9.4 * mm / (1 + (d / (7.2 * mm)) ** 3) }; }

// The polished lip, from the tyre's outer bead down the stepped dish to the seam at the gold ring. [depth below the lip, how much smaller than the rim flange].
// A rolled bead, a broad softly crowned flange, a deep dark step behind it, a second band, another step, then the long slope to the ring. The same steps in front and at the rear, only the slope is longer.
function lipProfile({ h, F, RO, ringX }) {
  const D = (h - ringX) * 1000, Q = (F - RO) * 1000, slope = u => [lerp(19.4, D - 3, u), lerp(29.8, Q - 0.5, u ** 0.8)];
  return [[18, 4], [6, 0], [2.4, 0.3], [0.9, 1.0], [0.2, 2.2], [0, 4.0], [0.05, 6.6], [0.5, 9.2], [1.2, 11.6], [2.1, 13.5], [3.0, 14.5], [4.4, 15.0], [7.2, 15.3], [8.3, 15.8], [8.8, 16.9], [8.6, 18.0], [7.6, 18.9], [7.0, 20.2], [6.9, 21.8], [7.4, 24.0], [8.4, 25.8], [9.8, 26.8], [16.0, 27.5], [17.6, 28.0], [18.6, 28.8],
    slope(0), slope(0.12), slope(0.26), slope(0.42), slope(0.58), slope(0.74), slope(0.88), slope(1), [D + 5, Q + 0.3]].map(([x, r]) => [h - x * mm, F - r * mm]);
}
const lengths = pts => { const run = [0]; for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return run.map(v => v / run.at(-1)); };
const once = (m, rect, pts, seg, crease, place) => lathe(m, pts, seg, { crease, uv: (x, y, z, a, planar, j) => L.round(rect, a / TAU, place[j]) });
const LIPV = lengths(lipProfile({ h: 0.21, F: 0.255, RO: 0.212, ringX: 0.131 })), FARLIP = [1, 5, 8, 11, 14, 17, 20, 22, 25, 29, 33]; // front and rear use the same place on the sheet for the same step
function lip(g, far) { const m = new Mesh(), pts = lipProfile(g), pick = far ? FARLIP : pts.map((_, i) => i); once(m, L.RECT.lip, pick.map(i => pts[i]), far ? 40 : 128, 50, pick.map(i => LIPV[i])); return m; }

// The inside of the barrel, from behind the gold ring to the inner bead. It only ever widens inboard: a narrowing step would show its culled back face from behind the car.
function barrel(g, far) {
  const { h, F, BR, RO, ringR, back } = g, x0 = back(ringR), mid = lerp(x0, -h, 0.55), m = new Mesh();
  const pts = [[x0, RO - 0.001], [x0 - 0.0006, BR - 0.001], [x0 - 0.002, BR], [mid, BR + 0.0005], [mid - 0.005, BR + 0.0035], [-h + 0.020, BR + 0.005], [-h + 0.004, F - 0.009], [-h, F - 0.006], [-h, F - 0.002], [-h + 0.006, F], [-h + 0.018, F - 0.004]], pick = far ? [0, 1, 3, 5, 7, 9] : pts.map((_, i) => i), v = [0, 0.06, 0.08, 0.5, 0.54, 0.9, 0.95, 0.96, 0.975, 0.99, 1];
  once(m, L.RECT.barrel, pick.map(i => pts[i]), far ? 24 : 72, 40, pick.map(i => v[i])); return m;
}
const spotUV = (name, k = 6) => { const [x, y, w, h] = L.RECT[name]; return (a, b) => [(x + w / 2 + clamp(a * k * 1000, -w / 2 + 6, w / 2 - 6)) / L.SIZE, (y + h / 2 + clamp(b * k * 1000, -h / 2 + 6, h / 2 - 6)) / L.SIZE]; }; // k pixels per mm around the middle of a plain square
const pitUV = p => L.flat(L.RECT.pit, p[1], p[2], L.PIT);

// Centre lock, at the bottom of the bowl: a narrow steel seat, a black hexagon nut, and over it the smooth round cap of the axle end with a bright bar.
const NUT = { seat: 0.0386, face: 0.0325, end: 0.0258, flat: 0.0270, chamfer: 0.0263, cap: 0.0286, bar: [0.0160, 0.0020] }; // depths below the edge of the bowl, half width across the flats, start of the corner chamfer, radius of the cap, half length and width of the bar
function centreLock({ T }, far) {
  const steel = new Mesh(), nut = new Mesh(), black = new Mesh(), s = new Solid(), n = far ? 6 : 48, x = d => T - d, turns = Array.from({ length: n }, (_, i) => (i / n + (far ? 0.5 / 6 : 0)) * TAU + 0.2), uv = { uv: (px, y, z) => pitUV([px, y, z]) };
  const wide = a => NUT.flat / Math.cos((((a - 0.2) / TAU * 6 % 1 + 1) % 1 - 0.5) * TAU / 6), ring = (d, r) => turns.map(a => { const q = typeof r === 'function' ? r(a) : r; return [x(typeof d === 'function' ? d(a) : d), q * Math.cos(a), q * Math.sin(a)]; }), drop = a => NUT.face + (wide(a) - NUT.chamfer) * 0.58;
  const e = NUT.end, r = NUT.cap;
  lathe(steel, far ? [[x(NUT.seat), 0.0332], [x(NUT.seat + 0.004), 0.0250]] : [[x(NUT.seat), 0.0332], [x(NUT.seat + 0.0003), 0.0326], [x(NUT.seat + 0.0022), 0.0318], [x(NUT.seat + 0.0026), 0.0250]], far ? 16 : 96, uv);
  s.loops([ring(NUT.seat + 0.0022, wide), ring(drop, wide), ring(NUT.face, NUT.chamfer), ring(NUT.face, 0.0200)], [[0, 1], [1, 0.4], [1, 0]], (p, j, mid) => { const six = a => (a - 0.2) / TAU * 6, off = Math.atan2(p[2], p[1]) - mid; return j ? pitUV(p) : L.on(L.RECT.nutSide, clamp(six(mid + off - TAU * Math.round(off / TAU)) - Math.floor(six(mid)), 0, 1), clamp((T - NUT.face - p[0]) / 0.009, 0, 1)); });
  lathe(nut, far ? [[x(NUT.face), r], [x(e), r - 0.0008], [x(e), 0]] : [[x(NUT.face + 0.0004), r - 0.0012], [x(NUT.face - 0.0008), r - 0.0012], [x(NUT.face - 0.0010), r], [x(e + 0.0021), r], [x(e + 0.0010), r - 0.0003], [x(e + 0.0003), r - 0.0010], [x(e), r - 0.0021], [x(e), r - 0.0052], [x(e + 0.0007), r - 0.0058], [x(e + 0.0007), 0]], far ? 16 : 60, uv); nut.stamp(s.mesh(20)); // the cap first: where both lie on the same spot of the picture, bake.js takes the first
  if (!far) { const c = 0.42, [A, B] = NUT.bar, P = (a, b, d) => [x(d), a * Math.cos(c) - b * Math.sin(c), a * Math.sin(c) + b * Math.cos(c)], tint = p => spotUV('chrome', 1)(p[1], p[2]), q = [[-A, -B], [A, -B], [A, B], [-A, B]], at = d => q.map(v => P(...v, d)), lo = at(e + 0.0007), up = at(e - 0.0009); steel.flat(up, [1, 0, 0], tint); q.forEach((v, i) => { const j = (i + 1) % 4; steel.flat([lo[i], lo[j], up[j], up[i]], sub(P((v[0] + q[j][0]) / 2, (v[1] + q[j][1]) / 2, 0), P(0, 0, 0)), tint); }); } // the bright bar across the cap
  return { steel, nut, black };
}
// A round wire along a list of points, closed at both ends.
function wire(m, path, R, seg, uv) {
  const P = path.map((p, i) => { const t = unit(sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)])), u = unit(cross(t, Math.abs(t[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0])), v = cross(t, u); return { p, t, spoke: Array.from({ length: seg + 1 }, (_, k) => [0, 1, 2].map(q => u[q] * Math.cos(k / seg * TAU) + v[q] * Math.sin(k / seg * TAU))) }; });
  const ring = ({ p, spoke }, n) => spoke.map((d, k) => m.vert(p.map((q, j) => q + d[j] * R), n || d, uv(k / seg - 0.5, 0))), rows = P.map(q => ring(q));
  for (let i = 1; i < rows.length; i++) for (let k = 0; k < seg; k++) m.quad(rows[i - 1][k], rows[i - 1][k + 1], rows[i][k + 1], rows[i][k]);
  for (const [q, s] of [[P[0], -1], [P.at(-1), 1]]) { const n = q.t.map(v => v * s), mid = m.vert(q.p, n, uv(0, 0)), edge = ring(q, n); for (let k = 0; k < seg; k++) m.tri(mid, edge[k], edge[k + 1]); }
}
// The safety clip, black like the nut: a spring wire round the foot of the cap whose two ends stand out side by side, so that the nut cannot turn loose.
function clip({ T }) {
  const m = new Mesh(), x = T - NUT.face + 0.0022, r = NUT.cap + 0.0009, gap = 0.13, turn = 2.2, at = (a, q) => [x, q * Math.cos(a + turn), q * Math.sin(a + turn)], n = 40, path = [at(gap * 0.82, r + 0.0052), at(gap * 0.86, r + 0.0018)];
  for (let i = 0; i <= n; i++) path.push(at(lerp(gap, TAU - gap, i / n), r)); path.push(at(-gap * 0.86, r + 0.0018), at(-gap * 0.82, r + 0.0052)); wire(m, path, 0.0011, 6, spotUV('black', 0.03)); return m;
}

// One ring bolt with its washer, standing on x = 0: a twelve-point head with a small dish.
function boltShape(far) {
  const s = new Solid(), ring = (x, r, r2 = r, n = 24) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, q = i % 2 ? r2 : r; return [x * mm, q * mm * Math.cos(a), q * mm * Math.sin(a)]; }), uv = p => L.flat(L.RECT.bolt, p[1], p[2], L.BOLT), out = [0, 1], up = [1, 0];
  s.loops([ring(0, 4.3, 4.3, 12), ring(0.8, 4.3, 4.3, 12), ring(1.1, 4.0, 4.0, 12), ring(1.1, 2.4, 2.4, 12)], [out, [1, 1], up], uv);
  s.loops([ring(1.1, 3.1, 2.65), ring(4.0, 3.1, 2.65), ring(4.5, 2.6, 2.3)], [out, [1, 1]], uv); s.loops([ring(4.5, 2.6, 2.3).filter((_, i) => i % 2 === 0), ring(4.5, 1.5, 1.5, 12), ring(3.9, 1.2, 1.2, 12), ring(3.9, 0.001, 0.001, 12)], [up, [1, -1], up], uv);
  return s.mesh(35);
}
function bolts(g) {
  const m = new Mesh(), one = boltShape(), { boltR, floor } = ringParts(g); for (let i = 0; i < 2 * SPOKES; i++) { const a = i * HALF, t = i * 0.37; m.stamp(one, ([x, y, z]) => [x, y * Math.cos(t) - z * Math.sin(t), y * Math.sin(t) + z * Math.cos(t)], [floor, boltR * Math.cos(a), boltR * Math.sin(a)]); } return m;
}
// Tyre valve on the slope of the lip, close to the ring: hexagon nut, stem, cap. Leans out like the real one.
const VALVE = (SPOKES + 0.5) * HALF; // its angle: near the bottom, in the middle between two bolts
function valve(g) {
  const pts = lipProfile(g), [x, r] = pts[29], d = unit([0.80, -0.60]), nut = new Mesh(), stem = new Mesh(), cap = new Mesh(), metal = new Mesh();
  const uv = name => (px, y, z) => spotUV(name)(z, px * 0.5);
  lathe(nut, [[-0.004, 0.0062], [0.0030, 0.0062], [0.0040, 0.0050], [0.0040, 0.0030]], 6, { facet: true, uv: uv('steel') }); lathe(stem, [[0.0035, 0.0031], [0.0125, 0.0031], [0.0125, 0.0040]], 12, { uv: uv('steel') });
  lathe(cap, [[0.0125, 0.0042], [0.0135, 0.0046], [0.0200, 0.0046], [0.0222, 0.0036], [0.0226, 0]], 14, { uv: uv('chrome') });
  const to = ([a, b, c]) => { const ex = a * d[0] - b * d[1], er = a * d[1] + b * d[0]; return [ex, er * Math.cos(VALVE) - c * Math.sin(VALVE), er * Math.sin(VALVE) + c * Math.cos(VALVE)]; }, at = [x, r * Math.cos(VALVE), r * Math.sin(VALVE)];
  for (const q of [nut, stem, cap]) metal.stamp(q, to, at); return metal;
}
// Stick-on balance weights inside the barrel, a row of five.
function weights(g) {
  const m = new Mesh(), uv = p => spotUV('weight', 2)(p[1] % 0.01, p[0] % 0.01), x1 = Math.min(0.02, g.back(g.ringR) - 0.012), x0 = x1 - 0.022, R = g.BR + 0.0005, r = g.BR - 0.0038;
  for (let i = 0; i < 5; i++) { const a0 = 3.9 + i * 0.066, a1 = a0 + 0.060, P = (x, q, a) => [x, q * Math.cos(a), q * Math.sin(a)], c = (a0 + a1) / 2, inn = [0, -Math.cos(c), -Math.sin(c)], along = [0, -Math.sin(c), Math.cos(c)];
    m.flat([P(x0, r, a0), P(x1, r, a0), P(x1, r, a1), P(x0, r, a1)], inn, uv); m.flat([P(x1, r, a0), P(x1, R, a0), P(x1, R, a1), P(x1, r, a1)], [1, 0, 0], uv); m.flat([P(x0, r, a0), P(x0, R, a0), P(x0, R, a1), P(x0, r, a1)], [-1, 0, 0], uv);
    m.flat([P(x0, r, a0), P(x1, r, a0), P(x1, R, a0), P(x0, R, a0)], along.map(v => -v), uv); m.flat([P(x0, r, a1), P(x1, r, a1), P(x1, R, a1), P(x0, R, a1)], along, uv); }
  return m;
}
// What is dark: the bore behind the nut, closed at the back so that nobody looks through it, and on the near wheel the ten bores for the drive pins in the back of the hub.
function bores(g, far) {
  const m = new Mesh(), uv = (x, y, z) => spotUV('dark', 1)(z % 0.02, y % 0.02), x = g.T - 0.046, b = g.back(0.05), end = Math.min(b + 0.010, g.T - 0.049); lathe(m, [[end, 0], [end, 0.0365]], far ? 12 : 4 * SPOKES, { uv }); if (far) return m;
  lathe(m, [[x, 0.0365], [end, 0.0365]], 4 * SPOKES, { uv }); for (let i = 0; i < 10; i++) { const a = (i + 0.5) * TAU / 10; lathe(m, [[b - 0.0005, 0], [b - 0.0005, 0.0065]], 10, { at: [0.0600 * Math.cos(a), 0.0600 * Math.sin(a)], uv }); } return m;
}

// Baked shade, as stock wheels carry it: about 140 on open faces, 15 to 70 down in the barrel and behind the spokes. The fine shadows between the
// arms are in our own textures, so here is only what depends on how deep the wheel is.
function shade(g, m, scale, name) {
  const c = new Uint8Array(m.p.length / 3 * 4), R = g.RO, bright = name === 'polish';
  for (let i = 0; i < m.p.length; i += 3) {
    const [x, y, z] = m.p.slice(i, i + 3), r = Math.hypot(y, z), nx = m.n[i], deep = Math.max(0, g.h - x), open = R * R / (R * R + deep * deep), behind = clamp((g.top(r) - 0.003 - x) / 0.045, 0, 1);
    const light = bright ? lerp(1, open, 0.35) : name === 'barrel' ? 0.10 + 0.42 * open * (1 - smooth(g.ringX - 0.02, -g.h, x) * 0.6) : name === 'weight' ? 0.35 : lerp(1, open, 0.8) * (1 - 0.40 * behind) * (nx < -0.3 ? 0.35 : 1);
    c.set([0, 1, 2].map(() => Math.round(146 * scale * clamp(light, 0.08, 1))).concat(255), i / 3 * 4);
  }
  return c;
}

// All pieces of a rim: [label, colour name, mesh].
function rim(g, far) {
  const { steel, nut, black } = centreLock(g, far), list = [['LIP', 'polish', lip(g, far)], ['BARREL', 'barrel', barrel(g, far)], ['CENTRE', 'gold', centre(g, far).mesh(35)], ['NUT', 'nut', far ? nut : nut.stamp(clip(g))], ['SEAT', 'steel', steel]];
  list.push(['BLACK', 'dark', black.stamp(bores(g, far))]); return far ? list : [...list, ['BOLTS', 'steel', bolts(g)], ['VALVE', 'steel', valve(g)], ['WEIGHTS', 'weight', weights(g)]];
}

// The rim as the eye sees it at speed: hub bowl, lip and nut unchanged, arms melted into a shallow disc, bolts and pads into a ridge.
function rimBlur(g, far) {
  const { ringX, ringR, RO, top, back, T, HUB, k } = g, seg = far ? 40 : 84, uv = (x, y, z) => L.flat(L.RECT.disc, y, z, g.RO * 1.012), solid = new Mesh(), disc = new Mesh(), hub = new Mesh(), wave = 0.079 * k, nr = far ? 3 : 9, na = far ? 40 : 160;
  lathe(solid, far ? [[top(wave), wave], [T, HUB]] : [[top(wave), wave], [top(HUB + 0.0015), HUB + 0.0015], [T - 0.0004, HUB + 0.0004], [T - 0.0015, HUB]], seg, { uv });
  const bowl = [[0.0015, HUB], ...(far ? FARBOWL : [...BOWL.keys()]).map(i => BOWL[i])], place = lengths([[0.0015, 0.065], ...BOWL]), pick = far ? [0, ...FARBOWL.map(i => i + 1)] : bowl.map((_, i) => i); once(hub, L.RECT.bowl, bowl.map(([d, r]) => [T - d, r]), seg, 35, pick.map(i => place[i]));
  const foot = ringX - 1.2 * mm, step = L.SECTION.map(([d, up]) => [foot + up * mm, RO - d * mm]); lathe(solid, [...(far ? [[ringX, RO], ...[1, 6, 9].map(i => step[i])] : [[ringX - 0.0036, RO], [ringX - 0.0036, RO - 0.0021], [ringX - 0.0006, RO - 0.0022], [ringX, RO - 0.0028], [ringX, RO - 0.0075], ...step.slice(1)]), [top(ringR), ringR]], seg, { uv });
  lathe(solid, [[back(0.05), 0.0365], [back(0.0705), 0.0705], [back(0.085), 0.085], [back(0.1125), 0.1125], [back(ringR), ringR], [back(ringR), RO]], far ? 20 : 48, { uv }); // back
  const X = (r, a) => { const t = clamp((r - wave) / (ringR - wave), 0, 1); return top(r) - 0.0065 * Math.sin(Math.PI * t) - 0.0016 * Math.sin(Math.PI * t) * (1 - Math.cos(2 * SPOKES * a)); }, id = [], e = 1e-3;
  for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { const r = lerp(wave, ringR, j / nr), a = i / na * TAU, dr = (X(Math.min(r + e, ringR), a) - X(Math.max(r - e, wave), a)) / (j && j < nr ? 2 * e : e), da = (X(r, a + e) - X(r, a - e)) / (2 * e * r), y = Math.cos(a), z = Math.sin(a), p = [X(r, a), r * y, r * z]; id.push(disc.vert(p, unit([1, -dr * y + da * z, -dr * z - da * y]), uv(...p))); }
  for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const q = j * (na + 1) + i; disc.quad(id[q], id[q + 1], id[q + na + 2], id[q + na + 1]); }
  const { steel, nut, black } = centreLock(g, far); black.stamp(bores(g, true)); return [['LIP', 'polish', lip(g, far)], ['BARREL', 'barrel', barrel(g, far)], ['CENTRE', 'gold', solid.stamp(hub)], ['DISC', 'fan', disc], ['NUT', 'nut', nut], ['SEAT', 'steel', steel], ['BLACK', 'dark', black]];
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
  const g = tyreShape(w), { c, len, at, wall, bead, R } = g, side = new Mesh(), top = new Mesh(), seg = far ? 44 : 80, blocks = tread === 'blocks' && !far;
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
  // Outer wall, [place from shoulder 0 to bead 1, how far it stands out]: a step below the shoulder, a smooth field for the raised letters
  // (they are in our tyre pictures, because the mesh does not turn), then the thick rib that guards the rim and runs down to it.
  const plain = [0.3, 0.7, 1].map(t => wall(t)), ringed = [[0.05, 0.0014], [0.085, 0.0013], [0.105], [0.18], [0.30], [0.42], [0.54], [0.66], [0.76, 0.0004], [0.80, 0.0014], [0.835, 0.0026], [0.87, 0.0032], [0.93, 0.0032], [0.965, 0.0026], [1, 0.0014]].map(q => wall(...q));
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
// Our own sheet: the pieces lie where wheel-material/layout.js puts them. Stock sheet: a plain spot of the nearest colour.
const NEAREST = { fan: 'gold', barrel: 'steel', weight: 'nut' };
const paint = (name, uvs, finish) => finish === 'own' ? { material: name === 'fan' ? 'rimAlpha' : 'rim', streams: { uvw0: uvs.flatMap((v, i) => i & 1 ? [v, 0] : [v]) } } : { material: 'metal', streams: { uv0: spot(uvs, FINISHES[NEAREST[name] || name]) } };
// Left and right share one shape. A right-hand rim is the left one turned round, not mirrored, so that its engraved figures can be read. Tyres are mirrored, for the V of the block tread.
function toPart(slot, parent, dir, [label, material, m, skin]) {
  const turn = skin ? [dir, 1, dir] : [dir, 1, 1], move = a => a.map((v, i) => v * turn[i % 3]), indices = dir > 0 || skin ? m.i.slice() : m.i.map((_, i) => m.i[i % 3 ? i + 3 - 2 * (i % 3) : i]);
  const p = { name: `${slot}_${label}`, slot, parent, material, positions: move(m.p), normals: move(m.n), uvs: m.t.slice(), indices }; if (!skin) return p;
  const { material: made, streams } = paint(material, p.uvs, skin.finish); return { ...p, material: made, finish: material, look: /gold|fan/.test(material) ? 'rim' : 'metal', streams: { ...streams, colour: skin.colour } };
}
const SHAPES = new Map(); // finished shapes, because the kit asks for the same wheels many times. Nobody changes them, toPart makes copies
function corners(stance, what, make) {
  const shape = rear => { const w = rear ? stance.rear : stance.front, key = JSON.stringify([what, rear, w]); if (!SHAPES.has(key)) SHAPES.set(key, make(w, rear)); return SHAPES.get(key); };
  return CORNERS.flatMap(([id, dir, rear]) => shape(rear).flatMap(([slot, list]) => list.filter(q => q[2].i.length).map(q => toPart(slot.replace('xx', id), 'wheel_' + id, dir, q))));
}
// The stock sheet's only real gold is a bright yellow one. Baked darker, more of what you see is its golden reflection and less is paint.
const GOLD_SHADE = 0.48;
const dressed = (g, list, finish) => list.map(([label, name, m]) => [label, name, m, { finish, colour: shade(g, m, finish === 'stock' && /gold|fan/.test(name) ? GOLD_SHADE : 1, name) }]), usual = TABLE.wheels.finish;

function build({ stance, detail = 'near', tread = 'grooves', brakes = 'wheel', finish = usual }) {
  const far = detail === 'far'; return corners(stance, ['rim', far, tread, brakes, finish], (w, rear) => { const g = rimSpec(w, rear, brakes); return [['WHEEL_xx', dressed(g, rim(g, far), finish)], ['TIRE_xx', tyre(w, rear, far, tread)]]; });
}
function buildBlur({ stance, detail = 'near', brakes = 'wheel', finish = usual }) {
  const far = detail === 'far'; return corners(stance, ['blur', far, brakes, finish], (w, rear) => { const g = rimSpec(w, rear, brakes); return [['WHEEL_xx_BLUR', dressed(g, rimBlur(g, far), finish)]]; });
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

// The turning arms for the see-through blur disc, wheel centre in the middle, the picture a little larger than the gold ring.
// Alpha is solid at hub and ring. Between them it is the share of metal on that circle, plus what the sides of the arms hide, in soft fans, one for each arm, that split into two.
function blurTexture(size = 256, rgb = [205, 170, 90]) {
  const g = rimSpec(require('../stance.json').front, false, 'wheel'), { gapO, forkO, fork: at } = openings(g), px = Buffer.alloc(size * size * 4), reach = g.RO * 1.012;
  const gap = halfAngle(gapO), fork = halfAngle(forkO);
  const legs = (m, a) => { const mid = (HALF + fork(m) - gap(m)) / 2, d = Math.abs(a - 2 * HALF * Math.round(a / 2 / HALF)); return Math.max(0, 1 - Math.abs(d - mid) / (0.36 * HALF)) ** 1.2; }; // the two legs, where they really are on this circle
  const share = Array.from({ length: size + 1 }, (_, i) => 1 - (gap(i / size * reach) + fork(i / size * reach)) / HALF);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = (i + 0.5) / size * 2 - 1, v = 1 - (j + 0.5) / size * 2, r = Math.min(1, Math.hypot(u, v)), m = r * reach, a = Math.atan2(u, v), split = smooth(at, at + 0.022 * g.k, m), fan = lerp((0.5 + 0.5 * Math.cos(SPOKES * a)) ** 1.5, legs(m, a), split), metal = share[Math.round(r * size)];
    const alpha = metal > 0.999 ? 1 : clamp(0.14 + 0.80 * metal + (0.24 * fan - 0.09) * (1 - metal), 0, 1), lit = lerp(0.74, 1, metal) + 0.10 * fan * (1 - metal);
    rgb.forEach((c, k) => { px[(j * size + i) * 4 + k] = Math.min(255, c * lit); }); px[(j * size + i) * 4 + 3] = 255 * alpha;
  }
  return px;
}
module.exports = { build, buildBlur, tyreSkin, blurTexture };
