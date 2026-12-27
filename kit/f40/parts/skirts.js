// F40 drift kit, sides: painted sill that grows out of the front fender and swells into the rear one, one NACA duct per side, and a carbon blade that kicks up at the rear wheel.
// Fittings: vanes and mesh in the duct, a gill panel, a jacking plate with its arrow, braces to the blade, screws.
// Original shapes. The left side is built and the right side is its exact mirror.
'use strict';
const { add, sub, mul, dot, cross, len, norm, lerp, quad, part, mirrorPart, chamfer, loft, slab, sheet, along, gridNormals, screw, pick, rings, face, box, pad, spot, lattice, join, finished } = require('./front.js').kit, { leg, fender, SHAPES } = require('./flares.js');
const RAD = Math.PI / 180, FLOOR = 0.069; // middle of the blade; its underside is 65 mm off the ground

// Stations along the car. The wheels at full lock reach z -0.874 (front) and 0.88 (rear). The front end lies on the fender's heel, see ROOT.
// The sill climbs steadily towards the rear fender and covers the F40's low side intake (z 0.20 to 0.61, y up to 0.398); its own duct replaces it.
// top: panel top edge [x, y], 3 to 4 mm outside the body skin; crease: [x, y]; foot: x on the blade; edge: blade outer x; lip: [length, fold angle];
// lift: the front end rises to meet the underside of the arch leg (y 0.10), so the blade grows out of the arch instead of hanging below it.
const SILL = [
  { z: -0.815, top: [0.941, 0.338], crease: [1.032, 0.226], foot: 0.972, lift: 0.024 },
  { z: -0.70, top: [0.941, 0.332], crease: [1.020, 0.214], foot: 0.963, lift: 0.014 },
  { z: -0.50, top: [0.941, 0.325], crease: [1.006, 0.198], foot: 0.952, lift: 0 },
  { z: -0.10, top: [0.942, 0.322], crease: [0.999, 0.183], foot: 0.947, lift: 0 },
  { z: 0.12, top: [0.942, 0.336], crease: [1.008, 0.188], foot: 0.952, lift: 0 },
  { z: 0.32, top: [0.942, 0.362], crease: [1.027, 0.202], foot: 0.964, lift: 0 },
  { z: 0.52, top: [0.942, 0.396], crease: [1.056, 0.222], foot: 0.982, lift: 0 },
];
// Behind the door the sill runs on over the rear fender: its top edge follows the fender's front face up to the intake, and its crease dies away
// into the flank and ends under the carbon arch lip (z 0.827). Every point stays at least 4 mm outside the fender. y: top edge; crease; foot.
const RUN = [
  { z: 0.610, y: 0.411, crease: [1.077, 0.238], foot: 0.998 }, { z: 0.650, y: 0.417, crease: [1.086, 0.247], foot: 1.008 }, { z: 0.690, y: 0.422, crease: [1.095, 0.259], foot: 1.018 },
  { z: 0.725, y: 0.426, crease: [1.101, 0.272], foot: 1.028 }, { z: 0.755, y: 0.429, crease: [1.106, 0.285], foot: 1.038 }, { z: 0.780, y: 0.431, crease: [1.108, 0.298], foot: 1.046 },
  { z: 0.805, y: 0.433, crease: [1.106, 0.312], foot: 1.050 }, { z: 0.825, y: 0.434, crease: [1.102, 0.324], foot: 1.050 }, { z: 0.845, y: 0.435, crease: [1.098, 0.336], foot: 1.050 },
];
// The first 30 cm. At its front edge the sill is the fender's own flank, from the leg's lower end to just under its vent; from there every row
// runs back in one easy curve, and shoulder, crease and undercut come out of the flat flank little by little.
// y: height of each of the eight rows at the front edge; in: how far inside the flank it starts there, so that the top edge is rounded from the start;
// to: where each row reaches the plain sill.
const ROOT = { z: -0.815, y: [0.353, 0.342, 0.333, 0.315, 0.295, 0.240, 0.200, 0.096], in: [0.06, 0.009, 0.0012, 0.0012, 0.0012, 0.0012, 0.0012, 0.0012], to: [-0.72, -0.56, -0.56, -0.55, -0.55, -0.58, -0.58, -0.52] };
const BLADE = [
  { z: -0.815, foot: 0.968, edge: 0.984, lip: [0.026, 14], lift: 0.024 },
  { z: -0.70, foot: 0.963, edge: 1.016, lip: [0.032, 14], lift: 0.014 },
  { z: -0.50, foot: 0.952, edge: 1.040, lip: [0.034, 14], lift: 0 },
  { z: -0.02, foot: 0.947, edge: 1.052, lip: [0.034, 14], lift: 0 },
  { z: 0.38, foot: 0.960, edge: 1.076, lip: [0.050, 36], lift: 0 },
  { z: 0.760, foot: 1.034, edge: 1.098, lip: [0.165, 85], lift: 0 },
];
const at = (S, j, z) => { let i = 0; while (i < S.length - 2 && S[i + 1][j][2] < z) i++; return lerp(S[i][j], S[i + 1][j], (z - S[i][j][2]) / (S[i + 1][j][2] - S[i][j][2])); };
const column = (S, z) => S[0].map((_, j) => at(S, j, z));

// How far out the front fender reaches behind the wheel at (z, y).
const heel = stance => { const F = fender(SHAPES.front, stance.front); return (z, y) => {
  let a = 3.2, b = F.seam; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; F.crest(m)[1] > y ? a = m : b = m; }
  const pts = [['shoulder', [0, 1, 2, 3, 4, 5, 6, 7]], ['top', [0, 1, 2, 3, 4, 5, 6, 7, 8]]].flatMap(([p, ws]) => ws.map(w => F.at(a, p, w / 8).p)), i = pts.findIndex(p => p[2] > z);
  return i < 0 ? 0 : i ? lerp(pts[i - 1], pts[i], (z - pts[i - 1][2]) / (pts[i][2] - pts[i - 1][2]))[0] : F.X(z, y);
}; };
function root(S, stance, zs) {
  const reach = heel(stance), e = 0.004, z0 = ROOT.z, rows = ROOT.y.map((y, j) => {
    const z1 = ROOT.to[j], L = z1 - z0, B = at(S, j, z1), C = at(S, j, z1 + 0.02), A = [reach(z0, y) - ROOT.in[j], y], end = [0, 1].map(k => (C[k] - B[k]) / 0.02 * L), dx = B[0] - A[0];
    return { z1, L, A, B, from: [j ? Math.max(1.6 * dx, (reach(z0 + e, y) - reach(z0 - e, y)) / (2 * e) * L) : 0, 0], end };
  });
  return zs.map(z => rows.map(({ z1, L, A, B, from, end }, j) => {
    if (z >= z1) return at(S, j, z); const t = (z - z0) / L, u = 1 - t;
    return [...[0, 1].map(k => (1 + 2 * t) * u * u * A[k] + t * u * u * from[k] + t * t * (3 - 2 * t) * B[k] - t * t * u * end[k]), z];
  })).map(c => { // the narrow band that carries the rivets only takes shape towards the end, so that the front stays one calm surface
    const t = Math.min(1, (c[1][2] - z0) / (ROOT.to[1] - z0)), k = 1 - t * t * (3 - 2 * t); return c.map((p, j) => j === 3 ? [p[0] + (c[2][0] + (c[4][0] - c[2][0]) * (c[2][1] - p[1]) / (c[2][1] - c[4][1]) - p[0]) * k, p[1], p[2]] : p);
  });
}

// A submerged duct in the F40's own manner. Its outline has the S curve of the classic NACA duct, but the lower edge stays level with the crease while the upper one
// climbs with the sill. The dark floor ramps in from the skin and ends upright, just outside the body; a painted ledge runs in along its foot.
const DUCT = { from: -0.10, to: 0.50, upper: [0.485, 0.11], lower: [0.53, 0.965], deep: [0.019, 0.092], roll: 0.006, nose: [0.014, 0.0075], throat: 0.055 }; // z range; both edges at the point and at the lip, as parts of the sill's upper face; depth of the floor behind each edge at the lip; rounding of the edges; length and half thickness of the lip; how far the duct runs on under it
const wide = t => 0.4 * t + 0.6 * t * t * (3 - 2 * t); // 0 at the point, 1 at the lip
const ramp = t => (Math.hypot(t, 0.1) - 0.1) / (Math.hypot(1, 0.1) - 0.1); // the floor leaves the skin gently and then runs in a straight slope

function sill(far, stance) {
  const row = (p, z) => chamfer(p, 0.010).map(([a, b]) => [a, b, z]), face = leg(stance), out = (x, y, z, r = 0) => { const f = face(z, y) + 0.004; return (x + f + Math.hypot(x - f, r)) / 2; }; // the larger of the two, with a change-over rounded by r. Eight rows; the upper face lies between rows 4 and 5
  const S = loft([
    ...SILL.map(({ z, top: [x, y], crease: c, foot, lift }) => row([[x - 0.045, y + 0.014], [x + 0.012, y], [x + 0.016, y - 0.04], c, [foot, FLOOR + lift - 0.002]], z)),
    ...RUN.map(({ z, y, crease: [cx, cy], foot }) => { const x = out(0.954, y, z, 0.018); return row([[x - Math.min(0.057, 0.012 + Math.max(0, 0.76 - z) * 0.45), y + 0.014], [x, y], [out(0.958, y - 0.04, z, 0.018), y - 0.04], [out(cx, cy, z), cy], [out(foot, 0.075, z), FLOOR - 0.002]], z); }),
  ], { cut: 0.06, step: far ? 0.2 : 0.08, crown: far ? 0 : 0.01, round: far ? 1 : 3 });
  if (!far) { // behind the door the sill bends both ways: short even stations and a few smoothing passes keep streaks out of its highlight
    const from = S.findIndex(c => c[4][2] > 0.40), z0 = S[from][4][2], z1 = S.at(-1)[4][2], n = Math.round((z1 - z0) / 0.022), fine = Array.from({ length: n + 1 }, (_, i) => column(S, z0 + (z1 - z0) * i / n)); S.splice(from, S.length - from, ...fine);
    for (let k = 0; k < 24; k++) { const old = S.map(c => c.map(p => [...p])); for (let i = from + 1; i + 1 < S.length; i++) S[i] = old[i].map((p, j) => { const [a, b] = [old[i - 1][j], old[i + 1][j]], q = lerp(p, lerp(a, b, (p[2] - a[2]) / (b[2] - a[2])), 0.5); return [Math.max(q[0], p[2] > 0.60 ? face(p[2], q[1]) + 0.003 : 0), q[1], q[2]]; }); }
  }
  const first = root(S, stance, far ? [-0.815, -0.775, -0.72, -0.64, -0.55] : [-0.815, -0.803, -0.79, -0.775, -0.758, -0.74, -0.72, -0.698, -0.674, -0.648, -0.62, -0.59, -0.558, -0.525]); S.splice(0, S.findIndex(c => c[4][2] > -0.50), ...first);
  // Two extra rows run along the edges of the duct, so that cutting out the cells between them leaves its outline.
  const zs = (far ? [0, 0.5, 0.8, 1] : Array.from({ length: 19 }, (_, i) => i / 18)).map(t => DUCT.from + (DUCT.to - DUCT.from) * t), keep = S.filter(c => zs.every(z => Math.abs(c[4][2] - z) > 0.012)), all = [...keep, ...zs.map(z => column(S, z))].sort((a, b) => a[4][2] - b[4][2]);
  const share = z => Math.min(1, Math.max(0, (z - DUCT.from) / (DUCT.to - DUCT.from))), rows = all.map(c => [...c.slice(0, 5), ...[DUCT.upper, DUCT.lower].map(([a, b]) => lerp(c[4], c[5], a + (b - a) * wide(share(c[4][2])))), ...c.slice(5)]);
  const near = z => rows.reduce((b, c, i) => Math.abs(c[4][2] - z) < Math.abs(rows[b][4][2] - z) ? i : b, 0);
  return { S: rows, i0: near(DUCT.from), i1: near(DUCT.to), share };
}
// What fills the cut: painted edges that roll in, painted side walls and lip, a dark floor and a dark throat under the lip.
function duct({ S, i0, i1, share }, far) {
  const N = gridNormals(S), U = [], V = [], floor = [], ledge = norm([-1, -0.09, 0]);
  for (let i = i0; i <= i1; i++) {
    const [u, v, n] = [S[i][5], S[i][6], norm(N[i][5])], a = norm(sub(v, u)), g = ramp(share(u[2])), wall = (p, along, down, d) => { // skin edge, roll, foot of the wall
      const r = Math.min(DUCT.roll, d * 0.45), c = add(p, along, r), e = add(c, down, r); return [p, ...(far ? [] : [0.3, 0.6].map(t => lerp(lerp(p, c, t), lerp(c, e, t), t))), ...(far ? [] : [e]), add(c, down, d)];
    };
    U.push(wall(u, a, mul(n, -1), DUCT.deep[0] * g)); V.push(wall(v, mul(a, -1), ledge, DUCT.deep[1] * g)); floor.push([U.at(-1).at(-1), V.at(-1).at(-1)]);
  }
  const back = p => add(p, [0.002, 0.008, DUCT.throat]), [u, v] = [U.at(-1), V.at(-1)].map(w => w.slice(-2)), mouth = [u[0], u[1], v[1], v[0]], end = mouth.map(back);
  const [p, q, n] = [S[i1][5], S[i1][6], norm(N[i1][5])], ahead = norm(sub(S[i1 - 1][5], p)), [L, H] = DUCT.nose, turns = far ? [90, 0] : [180, 150, 120, 90, 60, 30, 0];
  const lip = [[-0.035, -2 * H - 0.003], ...(far ? [[0, -2 * H]] : []), ...turns.map(w => [L * Math.sin(w * RAD), -H * (1 - Math.cos(w * RAD))])].map(([d, h]) => [p, q].map(o => add(add(o, ahead, d), n, h)));
  // A mesh across the throat, just behind the lip, and two vanes that run back along the floor to it.
  if (!far) {
    const [a, b] = [u, v].map(([o, i]) => ({ o: add(o, [0, 0, 0.012]), d: norm(sub(i, o)), w: len(sub(i, o)) })), L = len(sub(b.o, a.o)), k = s => Math.min(1, Math.max(0, s / L)), wide = s => a.w + (b.w - a.w) * k(s);
    duct.wires = lattice('SILL_MESH_L', (s, h) => add(add(a.o, sub(b.o, a.o), s / L), norm(lerp(a.d, b.d, k(s))), h), [0, L], wide, { pitch: 0.017, slope: 0.6, w: 0.0022 });
    duct.vanes = [0.36, 0.68].flatMap((f, n) => { const from = Math.round((i1 - i0) * (n ? 0.34 : 0.48)), rows = floor.slice(from).map(([p, q], i) => { const o = lerp(U[from + i][0], V[from + i][0], f), g = lerp(p, q, f); return [0, 1].map(t => lerp(g, o, t * 0.90 * Math.min(1, 0.25 + i / 5))); }).filter((_, i, l) => i % 2 === 0 || i === l.length - 1); return slab(rows, { hi: 0.0014, lo: 0.0014, bevel: 0 }); });
  }
  return { paint: [...sheet(U), ...sheet(V.map(c => c.toReversed())), ...sheet(lip)], dark: [...sheet(floor), ...sheet([mouth, end]), ...quad(...end.toReversed())] };
}
// The inner edge turns up into the floor. The outer edge has a small lip that folds up into a fin ahead of the rear wheel.
function blade(far) {
  return loft(BLADE.map(({ z, foot, edge, lip: [L, a], lift }, k) => {
    const low = FLOOR + lift, rows = [[0.86, low + 0.04], [0.86, low], ...(far ? [] : [[foot, low]]), [edge, low]]; let [x, y] = [edge, low];
    for (const [l, w] of far ? [[L * 0.6, a], [L * 0.4, a * 0.9]] : [[0.012, a / 3], [0.012, a * 2 / 3], [(L - 0.024) * 0.6, a], [(L - 0.024) * 0.4, a * 0.9]]) rows.push([x += l * Math.cos(w * RAD), y += l * Math.sin(w * RAD)]);
    return rows.map(([a, b]) => [a, b, k === BLADE.length - 1 ? 0.848 + (b - FLOOR) * 0.02 : z]); // the tail laps over the front edge of the arch lip
  }), { cut: 0.07, step: far ? 0.2 : 0.09, crown: far ? 0 : 0.008, round: far ? 1 : 3 });
}

// ---------- fittings on the sill ----------
// The undercut between the sill's crease and the blade: spot at (z, v), v from 0 at the crease to 1 at the blade.
const under = (S, z, v, hi = 0) => pick(S, 2, z, 8, v, hi);
// Air exit behind the front wheel: a bolted carbon panel with a row of pressed gills. Each gill is a hood that rises towards the rear over a dark slot.
const GILLS = { z: [-0.505, -0.165], v: [0.13, 0.87], n: 6, rise: 0.012 };
function gills(S, far) {
  const { z: [z0, z1], v: [v0, v1], n, rise } = GILLS, grid = (zs, vs, hi) => zs.map(z => vs.map(v => { const q = under(S, z, v, hi); return q.p; })), steps = (a, b, k) => Array.from({ length: k + 1 }, (_, i) => a + (b - a) * i / k);
  const plate = slab(grid(steps(z0, z1, far ? 2 : 8), [v0, v1], 0.0032), { hi: 0, lo: 0.004, bevel: far ? 0 : 0.0014 }), carbon = [...plate], dark = [], gap = (z1 - z0 - 0.05) / n; if (far) return { carbon, dark, screws: [] };
  for (let k = 0; k < n; k++) {
    const a = z0 + 0.030 + gap * k, w = gap * 0.66, lean = 0.016, at = (t, v, h) => under(S, a + w * t + lean * (0.5 - v), 0.24 + 0.52 * v, 0.0032 + h).p, vs = [0, 0.10, 0.30, 0.70, 0.90, 1], dome = v => Math.min(1, Math.sin(Math.PI * Math.min(0.5, Math.min(v, 1 - v) * 3.2)));
    const hood = steps(0, 1, 3).map(t => vs.map(v => at(t, v, rise * Math.sin(t * Math.PI / 2 * 0.92) * dome(v)))); carbon.push(...face(sheet(hood), under(S, a, 0.5).n));
    const slot = [0.80, 1.34].map(t => vs.map(v => at(t, v, 0.0004))), back = [slot[0], vs.map(v => at(0.80, v, rise * dome(v)))]; dark.push(...face(sheet(slot), under(S, a, 0.5).n), ...face(sheet(back), [0, 0, 1]));
  }
  return { carbon, dark, screws: [z0 + 0.013, z1 - 0.013].flatMap(z => [v0 + 0.085, v1 - 0.085].map(v => under(S, z, v, 0.0032))) };
}
// Jacking point: a steel plate on the undercut with a tube socket.
function jack(S, z) {
  const q = under(S, z, 0.5), at = spot(q), o = box(0.112, 0.066, 0.010, 5), round = (r, h) => o.map((_, i) => { const a = (i + 0.5) / o.length * 2 * Math.PI; return at(r * Math.cos(a), r * Math.sin(a), h); });
  const outer = [o.map(([u, v]) => at(u, v, -0.006)), o.map(([u, v]) => at(u, v, 0.0035)), o.map(([u, v]) => at(u * 0.975, v * 0.955, 0.0048)), round(0.0235, 0.0048), round(0.0235, 0.012), round(0.0215, 0.0135), round(0.0185, 0.0125), round(0.0175, 0.004)];
  const steel = rings(outer).map(t => { const m = mul(add(add(t[0], t[1]), t[2]), 1 / 3), c = cross(sub(t[1], t[0]), sub(t[2], t[0])), r = sub(m, q.p), flat = add(r, q.n, -dot(r, q.n)), d = Math.abs(dot(norm(c), q.n)) > 0.5 ? q.n : len(flat) < 0.0205 ? mul(flat, -1) : flat; return dot(c, d) < 0 ? [t[0], t[2], t[1]] : t; });
  return { steel, dark: face(rings([round(0.0178, 0.0045), round(0.0002, 0.0045)]), q.n), screws: [[-0.043, 0.021], [-0.043, -0.021], [0.043, 0.021], [0.043, -0.021]].map(([u, v]) => ({ p: at(u, v, 0.0048), n: q.n })) };
}
// Small carbon brace between undercut and blade, standing across the car.
function brace(S, K, z) {
  const foot = under(S, z, 0.97).p, high = under(S, z, 0.42).p, lie = pick(K, 2, z, 2, 0.62, 0.004).p, o = [[foot[0] - 0.004, foot[1] + 0.002], [lie[0], lie[1]], [lie[0], lie[1] + 0.005], lerp([lie[0], lie[1] + 0.005], high, 0.35).slice(0, 2).map((v, k) => v - (k ? 0.010 : 0.006)), lerp([lie[0], lie[1] + 0.005], high, 0.70).slice(0, 2).map((v, k) => v - (k ? 0.010 : 0.007)), [high[0] + 0.004, high[1]], [high[0] - 0.004, high[1]]];
  return rings([-0.0018, 0.0018].map(d => o.map(([x, y]) => [x, y, z + d])), true);
}

function build({ stance = require('../stance.json'), detail = 'near' } = {}) {
  const far = detail === 'far', cut = sill(far, stance), { S, i0, i1 } = cut, K = blade(far), lo = (i, j) => j ? 0.008 : 0.0035; // row 0 is the edge on the body
  const vent = gills(S, far), carbon = [...vent.carbon], dark2 = [...vent.dark], screws = [...vent.screws], steel = []; let mesh = null;
  const L = [];
  // Two dark bulkheads: one across the sill's open rear end, which would show body colour from behind, and one in the corner between sill and fin,
  // where paint would show past the arch lip. The second stands 12 mm further forward, clear of the lip's rivets.
  const tail = K.at(-1), fin = tail.slice(far ? 2 : 3), high = fin.at(-1)[1], finX = y => { const i = Math.max(1, fin.findIndex(p => p[1] >= y)), t = (y - fin[i - 1][1]) / (fin[i][1] - fin[i - 1][1]); return fin[i - 1][0] + (fin[i][0] - fin[i - 1][0]) * Math.min(1, Math.max(0, t)); };
  const wallAt = (z, [x0, x1], list) => slab([x0, x1].map(f => list.map(p => [f(p), p[1], z])), { hi: 0.001, lo: 0.001, bevel: 0 }), end = S.at(-1).slice(1), corner = p => finX(p[1]) - 0.002, inner = () => 1.0, heights = l => l.map(t => [0, FLOOR + (high - FLOOR) * t]);
  const caps = [...wallAt(0.8465, [inner, p => Math.max(1.002, p[0] - 0.0015)], end), ...wallAt(0.834, [inner, corner], heights([0.94, 0.5, 0.2, 0.08, 0.035, 0.02])), ...wallAt(0.8465, [inner, corner], heights([0.08, 0.05, 0.02]))]; // the last one closes the slit under the arch lip
  const { paint, dark } = duct(cut, far); // also leaves its mesh and vanes, near version only
  if (!far) {
    const J = jack(S, 0.015), arrow = [[0, 0.013], [0.0165, -0.011], [-0.0165, -0.011]];
    carbon.push(...duct.vanes, ...[-0.105, 0.125, 0.265, 0.405].flatMap(z => brace(S, K, z))); steel.push(...J.steel); dark2.push(...J.dark); screws.push(...J.screws);
    { const q = pick(S, 2, 0.015, 6, 0.55), at = spot(q); dark2.push(...pad(arrow.map(([u, v]) => [-u, -v]), at, { t: 0.0012, b: 0.0004, down: 0.0004 })); } // points down at the jacking plate
    screws.push(...along(S.filter(c => c[0][2] > -0.60 && c[0][2] < 0.62), 2, 0.45, { gap: 0.13 }), ...along(K.filter(c => c[2][2] > -0.70 && c[2][2] < 0.62), 2, 0.80, { gap: 0.13, hi: 0.004 }));
    mesh = finished(duct.wires, 'dark');
  }
  L.push(part('SKIRT_L', 'carbon', [...slab(K, { hi: 0.004, lo: 0.004, bevel: far ? 0 : 0.0025 }), ...carbon]));
  L.push(part('SILL_L', 'paint', [...slab(S, { lo, bevel: far ? 0 : 0.0025, hole: (i, j) => j === 5 && i >= i0 && i < i1, walls: false }), ...paint]), part('SILL_VENT_L', 'plastic', [...dark, ...caps, ...dark2], 30, true));
  if (!far) L.push(join(part('SKIRT_HARDWARE_L', 'metal', steel, 40, true), part('SKIRT_HARDWARE_L', 'metal', screws.flatMap(q => screw(q)), 75, true)), mesh);
  return [...L, ...L.map(p => mirrorPart(p, p.name.replace(/_L$/, '_R')))];
}
module.exports = { build };
