// Outline of the Boss 427, a widebody 1970 fastback. Metres from the midpoint of the axles: x left, y up, z backwards. All numbers
// were measured from six pictures with solved cameras (camera.json); good to 1 or 2 cm, the sail beside the rear glass to 3 or 4, because
// the pictures do not agree there. Left half only, `pair` mirrors it. After a change run match.js --edge (outline) and clear.js (tyres).
//
// SURFACES, all smooth, and valid a little beyond their panels
//   low(z, y) -> x            side below the crease, sill to crease
//   high(z, t) -> [x,y,z]     from the crease (t 0) over the shoulder to the inner edge (t 4): bonnet gap, belt, foot of the sail
//   house(z, t) -> [x,y,z]    glass house and rear deck: belt (t 0), window top or edge of the sail (t 2), centre line (t 5)
//   hood(z, x) -> y           bonnet                       roof(z, x) -> y   house as a height: roof, rear glass, boot lid
//   screen(u, v) -> [x,y,z]   windscreen, u -1..1 across, v 0 foot .. 1 top
//   cap(u, v) -> [x,y,z]      nose beside the grille: u 0 fender seam, 3 outer side of the lamp, 5 inner side; v 0 brow edge .. 1 bumper
//   chin(s, v) -> [x,y,z]     green valance: s 0 middle .. 1 arch, v 0 at the bumper, 1 crease, 2 lowest edge
//   cheek(u, v) -> [x,y,z]    fender under the horizontal seam, beside the chin: u 0 front .. 1 wheel, v 0 seam .. 1 low edge
//   tailZ(x, y) -> z          upright rear panel           arch(end, s, v) -> [x,y,z]   hump: s 0 front foot .. 1 rear foot, v 0 body .. 1 lip
// CURVES (body.lines, points or functions; both neighbours of an edge take the same one)
//   crease(z), edge(x) brow, bonnetGap(z), seam(y) and seamTop nose cap to fender, doorFront(y), doorRear(y), doorLow, sill(z), belt(z),
//   window (outline of the side glass on `house`), post (door glass to quarter glass), glassTop, glassFoot, glassSide of the windscreen,
//   rearGlass, bootGap, lidEnd, bonnetPanel (black paint), bonnetRear, scoop (footprint), bumper(s), rearBumper(s), chinTop/chinCrease/chinLow,
//   lip.front/rear, hump.front/rear (where a hump leaves the body), ventEdge (free rear edge of the front hump)
// PLAIN HELPERS as in kit/film: at(z) flank(z,y) shoulder(z) top(z,x); add pair round line ring face
//
// WHO OWNS WHAT, and where the borders run
//   sides.js   fenders behind the seam, doors, quarters, sills, both humps with lips and wheel houses, vent, side scoop, mirrors, handles, pipes
//   nose.js    everything in front of the seam (cap, brow, lamps, grille, bumper, chin), the cheek under the horizontal seam, and the bonnet
//              with scoop up to bonnetRear
//   glass.js   windscreen, cowl between bonnetRear and glassFoot, pillars, roof and sail (house, down to t 0 and back to lidEnd), all glass, wipers
//   tail.js    behind z = TAIL on the side and behind the rear glass on top: boot lid, spoiler, panel, lamps, bumper, valance
// Meshes come from panel.js: a panel is an outline in the coordinates of a surface, cut out by lowSkin, highSkin, houseSkin, hoodSkin, capSkin.
// A gap is GAP wide: every panel ends GAP/2 before the shared curve and turns inwards there.
'use strict';
const S = require('../delorean/textures/shapes');
const { mirror, sheet, move, mix, tube, box, clamp, lerp } = S;
const { spot } = require('../delorean/textures/sheet');
const M = require('./panel');
const { spline, even } = M;
const { uv } = require('./sheet');
const stance = require('./stance.json');

const GAP = .004, TAIL = 2.262;
const soft = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// ---- the side below the crease: z, then x at the heights LEVEL and at the crease ----
const LEVEL = [.21, .30, .38, .46, .54, .62];
const sideRows = [
  [-2.02, .800, .815, .832, .846, .852, .852, .842],
  [-1.90, .820, .845, .860, .871, .876, .876, .866],
  [-1.75, .820, .850, .872, .888, .895, .895, .886],
  [-1.40, .800, .838, .865, .884, .893, .895, .889],
  [-1.00, .785, .822, .848, .866, .876, .880, .876],
  [-.80, .785, .828, .862, .882, .893, .896, .890],
  [-.62, .782, .838, .874, .893, .904, .908, .901],
  [-.30, .762, .835, .876, .897, .909, .914, .907],
  [0, .750, .833, .876, .898, .911, .917, .911],
  [.40, .757, .829, .870, .892, .904, .910, .904],
  [.71, .776, .820, .850, .874, .888, .893, .886],
  [1.10, .770, .812, .845, .870, .885, .892, .886],
  [1.70, .760, .805, .840, .866, .880, .886, .883],
  [2.00, .742, .788, .822, .848, .864, .871, .866],
  [2.16, .722, .772, .808, .836, .855, .863, .860],
  [2.32, .690, .742, .780, .810, .832, .842, .842]
];
const creaseRows = [[-2.30, .676], [-2.15, .667], [-1.95, .663], [-1.72, .676], [-1.30, .690], [-.62, .701], [0, .706], [.71, .703], [1.4, .702], [2.32, .700]];
const sideAt = spline(sideRows), creaseY = spline(creaseRows);
// The brow and the crease are one line round the car. In front it runs across, so there its place is given over x.
const browRows = [[0, .680, -2.372], [.10, .680, -2.364], [.20, .679, -2.349], [.30, .678, -2.330], [.40, .677, -2.308], [.50, .676, -2.285], [.60, .674, -2.258], [.70, .669, -2.192], [.80, .666, -2.095], [.845, .664, -2.012]];
const edgeAt = spline([[-.10, .680, -2.364], ...browRows]);
const cornerX = spline([[-2.300, .45], [-2.258, .60], [-2.192, .70], [-2.095, .80], [-2.012, .845], [-1.95, .860], [-1.90, .866]]);
// How much the crease stands out: a narrow shelf that catches the sky, with a small shadow under it. It fades towards nose and tail.
const shelf = z => soft((z + 1.30) / .30) * (1 - .6 * soft(clamp((z - 1.8) / .4, 0, 1)));
const creaseX = z => z < -1.95 ? cornerX(z)[0] : sideAt(z)[6] + .007 * shelf(z);
const crease = z => [creaseX(z), creaseY(z)[0], z];
function low(z, y) {
  const row = sideAt(z), top = creaseY(z)[0], K = [...LEVEL, top], base = section(K, row.map(v => [v]))(Math.min(y, top))[0];
  return base + .007 * shelf(z) * Math.exp(-Math.max(0, top - y) / .012);
}

// A curve through a few points with knots of its own; ends free, or with a given direction.
function section(K, P, first, last) {
  const n = K.length, dims = P[0].length, m2 = [];
  for (let k = 0; k < dims; k++) {
    const a = Array(n).fill(0), b = Array(n).fill(1), c = Array(n).fill(0), d = Array(n).fill(0), m = Array(n).fill(0), h = i => K[i + 1] - K[i], s = i => (P[i + 1][k] - P[i][k]) / h(i);
    if (first && first[k] !== null) { b[0] = 2 * h(0); c[0] = h(0); d[0] = 6 * (s(0) - first[k]); }
    if (last && last[k] !== null) { a[n - 1] = h(n - 2); b[n - 1] = 2 * h(n - 2); d[n - 1] = 6 * (last[k] - s(n - 2)); }
    for (let i = 1; i < n - 1; i++) { a[i] = h(i - 1); b[i] = 2 * (h(i - 1) + h(i)); c[i] = h(i); d[i] = 6 * (s(i) - s(i - 1)); }
    for (let i = 1; i < n; i++) { const w = a[i] / b[i - 1]; b[i] -= w * c[i - 1]; d[i] -= w * d[i - 1]; }
    m[n - 1] = d[n - 1] / b[n - 1];
    for (let i = n - 2; i >= 0; i--) m[i] = (d[i] - c[i] * m[i + 1]) / b[i];
    m2.push(m);
  }
  const f = (t, slope) => {
    let i = 0; while (i < n - 2 && t > K[i + 1]) i++;
    const h = K[i + 1] - K[i], u = (t - K[i]) / h, w = 1 - u;
    return m2.map((m, k) => {
      const A = P[i][k], B = P[i + 1][k], sA = (B - A) / h - h * (2 * m[i] + m[i + 1]) / 6, sB = (B - A) / h + h * (m[i] + 2 * m[i + 1]) / 6;
      if (slope) return (B - A) / h + h / 6 * ((3 * u * u - 1) * m[i + 1] - (3 * w * w - 1) * m[i]);
      if (u < 0) return A + u * h * sA;
      if (u > 1) return B + (u - 1) * h * sB;
      return w * A + u * B + h * h / 6 * ((w ** 3 - w) * m[i] + (u ** 3 - u) * m[i + 1]);
    });
  };
  return f;
}

// ---- bonnet: how high the skin is behind the brow, and a light crown ----
const behind = spline([[-.02, .664], [0, .679], [.02, .698], [.045, .714], [.08, .727], [.165, .751], [.265, .770], [.465, .798], [.765, .826], [1.065, .846], [1.365, .861], [1.64, .876], [1.80, .884]]);
// The middle of the bonnet stands up a little between two low walls. They begin behind the brow and move apart towards the windscreen.
const RAISED = { from: -2.13, high: .028, wall: .020, half: z => lerp(.276, .345, clamp((z + 2.13) / 1.25, 0, 1)) };
const raised = (z, x) => RAISED.high * soft((z - RAISED.from) / .75) * soft((RAISED.half(z) - Math.abs(x)) / RAISED.wall + .5);
const hood = (z, x) => { const e = edgeAt(Math.min(.6, Math.abs(x))), d = z - e[1]; return behind(d)[0] + (e[0] - .679) * (1 - soft(d / .12)) + .015 * soft(d / .3) * (1 - (x / .58) ** 2) + raised(z, x); };
const gapX = spline([[-2.30, .536], [-2.25, .539], [-2.05, .553], [-1.85, .568], [-1.65, .584], [-1.40, .603], [-1.10, .624], [-.624, .650], [-.40, .662]]);
const bonnetGap = z => [gapX(z)[0], hood(z, gapX(z)[0]), z];

// ---- the side above the crease: z, then three points between crease and inner edge, then the inner edge (null: bonnet gap) ----
const shoulderRows = [
  [-2.27, .578, .682, .565, .687, .550, .692, null],
  [-2.20, .675, .682, .640, .697, .592, .710, null],
  [-2.11, .768, .684, .725, .702, .645, .727, null],
  [-2.00, .838, .688, .800, .717, .690, .749, null],
  [-1.83, .872, .705, .832, .750, .715, .782, null],
  [-1.60, .886, .725, .852, .775, .735, .806, null],
  [-1.30, .886, .740, .856, .798, .750, .828, null],
  [-1.00, .876, .748, .853, .813, .765, .848, null],
  [-.80, .885, .752, .860, .818, .780, .858, null],
  [-.62, .893, .757, .866, .822, .802, .866, .700, .880],
  [-.52, .896, .758, .870, .822, .822, .864, .765, .882],
  [-.42, .899, .758, .875, .822, .834, .862, .790, .877],
  [-.20, .903, .759, .883, .820, .848, .860, .804, .876],
  [0, .905, .760, .887, .818, .856, .859, .818, .876],
  [.30, .900, .760, .884, .817, .860, .859, .829, .877],
  [.60, .887, .759, .875, .817, .855, .861, .827, .879],
  [.80, .881, .760, .873, .820, .853, .870, .816, .900],
  [1.10, .884, .763, .880, .828, .858, .882, .808, .918],
  [1.50, .884, .765, .878, .831, .852, .885, .790, .921],
  [1.80, .876, .762, .867, .824, .836, .874, .768, .908],
  [2.05, .862, .757, .851, .812, .815, .860, .742, .893],
  [2.32, .839, .748, .826, .800, .780, .848, .700, .880]
];
const innerAt = spline(shoulderRows.map(r => r[7] == null ? [r[0], ...bonnetGap(r[0]).slice(0, 2)] : [r[0], r[7], r[8]]));
const upperAt = spline(shoulderRows.map(r => r.slice(0, 7)));
// The bonnet gap itself, exactly, as long as the panels lie side by side.
const inner = z => { const k = soft((z + .626) / .10); if (k <= 0) return bonnetGap(z); const a = innerAt(z); if (k >= 1) return [a[0], a[1], z]; const b = bonnetGap(z); return [lerp(b[0], a[0], k), lerp(b[1], a[1], k), z]; };
// ---- glass house: z, middle of the side, window top, two points of the roof, centre line ----
const houseRows = [
  [-.45, .708, 1.000, .610, 1.150, .520, 1.180, .280, 1.205, 1.215],
  [-.25, .732, 1.028, .645, 1.180, .560, 1.205, .300, 1.226, 1.233],
  [-.10, .744, 1.042, .660, 1.198, .585, 1.232, .310, 1.260, 1.2700],
  [.10, .755, 1.046, .6725, 1.206, .597, 1.2510, .315, 1.2805, 1.2900],
  [.30, .762, 1.044, .684, 1.204, .606, 1.2510, .320, 1.2805, 1.2905],
  [.50, .764, 1.036, .690, 1.189, .612, 1.2385, .320, 1.2720, 1.2830],
  [.70, .761, 1.027, .687, 1.169, .607, 1.2215, .318, 1.2615, 1.2725],
  [.90, .760, 1.016, .672, 1.142, .597, 1.2020, .312, 1.2390, 1.2480],
  [1.20, .759, .997, .657, 1.095, .587, 1.1400, .306, 1.1530, 1.1600],
  [1.50, .737, .967, .640, 1.030, .575, 1.0550, .300, 1.0690, 1.0750],
  [1.80, .713, .933, .625, .959, .561, .9700, .295, .9850, .9910],
  [1.95, .698, .916, .616, .930, .548, .9410, .290, .9570, .9620],
  [2.32, .635, .885, .570, .889, .500, .893, .270, .899, .9000]
];
const houseAt = spline(houseRows);
const NARROW = -2.20;
const OUTER = [0, .25, 1, 2, 3, 4], ROOF = [0, 1, 2, 3, 4, 5], kept = new Map();
// Both halves of a cross section. Behind the door they are one curve without a kink; along the door the belt is a corner.
function cut(z) {
  const key = Math.round(z * 1e7); let c = kept.get(key); if (c) return c;
  const C = crease(z), a = upperAt(z), q = shelf(z), B = inner(z).slice(0, 2);
  const outer = [C.slice(0, 2), [lerp(lerp(C[0], a[0], .25), C[0] - .010, q), lerp(lerp(C[1], a[1], .25), C[1] + .010, q)], [a[0], a[1]], [a[2], a[3]], [a[4], a[5]], B];
  // In the last centimetres the brow runs across the car. There the section keeps its form and only gets narrower.
  if (z < NARROW) {
    const c = crease(NARROW), b = inner(NARROW), p = upperAt(NARROW), wide = (C[0] - B[0]) / (c[0] - b[0]);
    for (const [i, x, y] of [[2, p[0], p[1]], [3, p[2], p[3]], [4, p[4], p[5]]]) { const u = (x - c[0]) / (b[0] - c[0]); outer[i] = [lerp(C[0], B[0], u), lerp(C[1], B[1], u) + (y - lerp(c[1], b[1], u)) * wide]; }
    outer[1] = [lerp(C[0], outer[2][0], .25), lerp(C[1], outer[2][1], .25)];
  }
  let hi, up = null;
  if (z < -.6) hi = section(OUTER, outer);
  else {
    const h = houseAt(z), rows = [B, [h[0], h[1]], [h[2], h[3]], [h[4], h[5]], [h[6], h[7]], [0, h[8]]], k = soft(clamp((z - .60) / .28, 0, 1));
    const whole = section([...OUTER, 5, 6, 7, 8, 9], [...outer, ...rows.slice(1)], null, [null, 0]), run = whole(4, true);
    const one = section(OUTER, outer), two = section(ROOF, rows, null, [null, 0]), da = one(4, true), db = two(0, true);
    hi = section(OUTER, outer, null, da.map((v, i) => lerp(v, run[i], k))); up = section(ROOF, rows, db.map((v, i) => lerp(v, run[i], k)), [null, 0]);
  }
  if (kept.size > 60000) kept.clear();
  kept.set(key, c = { hi, up }); return c;
}
const high = (z, t) => { const p = cut(z).hi(t); return [p[0], p[1], z]; };
const house = (z, t) => { const c = cut(Math.max(-.599, z)), p = c.up(t); return [p[0], p[1], z]; };
// The place t on a section for a height or a distance from the middle.
const find = (f, value, k, from, to, rising) => { let a = from, b = to; for (let i = 0; i < 44; i++) { const m = (a + b) / 2; if (f(m)[k] < value === rising) a = m; else b = m; } return (a + b) / 2; };
const highT = (z, y) => find(t => high(z, t), y, 1, 0, 4, true);          // height -> t
const highX = (z, x) => find(t => high(z, t), x, 0, .5, 4, false);        // distance from the middle -> t
const houseT = (z, y) => find(t => house(z, t), y, 1, 0, 2.6, true);
const houseX = (z, x) => find(t => house(z, t), x, 0, 0, 5, false);
const roof = (z, x) => { const u = Math.abs(x); return house(z, u < 1e-6 ? 5 : houseX(z, u))[1]; };

// ---- windscreen ----
const footAt = spline([[0, 0, .893, -.615], [.35, .30, .893, -.603], [.7, .58, .889, -.548], [1, .762, .884, -.462]]);
const headAt = spline([[0, 0, 1.2435, -.1865], [.35, .23, 1.239, -.176], [.7, .46, 1.226, -.140], [1, .643, 1.206, -.076]]);
const screenEdge = (f, u) => { const p = f(Math.abs(u)); return [u < 0 ? -p[0] : p[0], p[1], p[2]]; };
const screen = (u, v) => mix(screenEdge(footAt, u), screenEdge(headAt, u), v).map((q, k) => q + (k ? [0, .010, -.012][k] * 4 * v * (1 - v) : 0));

// ---- nose ----
const capRows = [[[.848, .664, -1.985], [.869, .570, -1.925], [.866, .413, -1.884]], [[.800, .666, -2.095], [.845, .570, -2.000], [.840, .425, -1.944]], [[.742, .668, -2.152], [.778, .570, -2.083], [.768, .444, -2.015]],
  [[.660, .671, -2.222], [.700, .570, -2.140], [.680, .455, -2.070]], [[.580, .675, -2.265], [.600, .570, -2.182], [.580, .455, -2.105]], [[.490, .676, -2.288], [.500, .570, -2.205], [.490, .455, -2.122]]];
const capAt = [0, 1, 2].map(k => spline(capRows.map((r, i) => [i, ...r[k]])));
const capRaw = (u, v) => section([0, .45, 1], capAt.map(f => f(u)))(v);
// Its upper edge is pulled onto the brow and its outer edge onto the seam, so the pieces meet to the hair.
const cap = (u, v) => {
  const p = capRaw(u, v), q = capRaw(u, 0), e = q[2] < -2.262 ? edgeAt(q[0]) : null, up = e ? [q[0], e[0], e[1]] : crease(q[2]), a = (1 - clamp(v / .45, 0, 1)) ** 2;
  const r = p.map((x, k) => x + (up[k] - q[k]) * a), g = clamp(1 - u / 1.2, 0, 1) ** 2; if (!g) return r;
  const o = capRaw(0, v), o0 = capRaw(0, 0), c = crease(o0[2]), side = o.map((x, k) => x + (c[k] - o0[k]) * a), line = seam(Math.min(side[1], .664)); return r.map((x, k) => x + (line[k] - side[k]) * g);
};
const seamAt = spline([[.41, -1.884], [.46, -1.893], [.50, -1.903], [.54, -1.916], [.58, -1.931], [.62, -1.951], [.65, -1.973], [.664, -1.985]]);
const seam = y => { const z = seamAt(y)[0]; return [low(z, y), y, z]; };
const seamOver = spline([[.541, -2.170], [.60, -2.158], [.65, -2.143], [.70, -2.112], [.75, -2.079], [.80, -2.032], [.848, -1.985]]); // x -> z on top

const rail = spline([[0, 0, .408, -2.294], [1, .20, .409, -2.283], [2, .40, .410, -2.246], [3, .50, .411, -2.224], [4, .60, .412, -2.188], [5, .70, .413, -2.128], [6, .768, .413, -2.056], [7, .808, .413, -1.990], [8, .836, .413, -1.936], [9, .851, .413, -1.899]]);
// Chrome bumper, s 0 in the middle, 9 at the arch: a point of the blade's middle, the outward direction, half height.
const railOf = (f, high, n) => s => { const u = Math.abs(s), p = f(u), a = f(Math.max(0, u - .02)), b = f(u + .02), d = S.unit([b[2] - a[2], 0, a[0] - b[0]]), o = d[2] * (n) < 0 ? d.map(v => -v) : d, side = s < 0 ? -1 : 1; if (u < 1e-6) { o[0] = 0; o[2] = n; } return { at: [p[0] * side, p[1], p[2]], out: [o[0] * side, 0, o[2]], half: high(u) }; };
const bumper = railOf(rail, u => .039 - .020 * soft(clamp((u - 7.5) / 1.5, 0, 1)), -1);

const chinRows = [
  [0, 0, .302, -2.262, 0, .215, -2.095, 0, .119, -2.180], [1, .1, .304, -2.257, .1, .215, -2.093, .1, .119, -2.174], [2, .2, .307, -2.243, .2, .215, -2.085, .2, .119, -2.152],
  [3, .3, .307, -2.220, .3, .217, -2.062, .3, .119, -2.128], [4, .4, .309, -2.192, .4, .221, -2.036, .4, .120, -2.107], [5, .5, .322, -2.172, .5, .231, -2.014, .5, .123, -2.092],
  [6, .6, .358, -2.140, .6, .251, -1.992, .6, .127, -2.076], [7, .7, .376, -2.078, .7, .279, -1.964, .7, .138, -2.052], [8, .77, .383, -2.010, .775, .303, -1.945, .768, .163, -2.034],
  [9, .803, .389, -1.955, .800, .322, -1.932, .805, .200, -2.012], [10, .826, .396, -1.918, .816, .343, -1.912, .822, .256, -1.955], [11, .838, .403, -1.897, .826, .368, -1.892, .824, .312, -1.910], [12, .848, .409, -1.884, .834, .390, -1.879, .824, .360, -1.880]];
const chinAt = spline(chinRows);
const chin = (s, v) => { const r = chinAt(12 * Math.abs(s)), p = section([0, 1, 2], [r.slice(0, 3), r.slice(3, 6), r.slice(6, 9)])(v); return [s < 0 ? -p[0] : p[0], p[1], p[2]]; };

// ---- tail ----
const tailZ = (x, y) => 2.334 - .030 * Math.abs(x / .80) ** 5 - .012 * (1 - (x / .84) ** 4) * Math.max(0, 1 - ((y - .665) / .125) ** 2) ** 1.5;
const rearRail = spline([[0, 0, .484, 2.418], [1, .30, .484, 2.415], [2, .55, .484, 2.404], [3, .68, .484, 2.388], [4, .745, .485, 2.364], [5, .785, .492, 2.334], [6, .800, .511, 2.312], [7, .806, .526, 2.292]]);
// Its ends stand up a little beside the lamps and turn round the corner.
const rearBumper = railOf(rearRail, u => .062 + .004 * soft((u - 4.2) / 2), 1);

// ---- humps ----
// Lip: x, y, z round the wheel from the front foot to the rear foot.
const lipPoints = {
  front: [[.943, .412, -1.790], [.951, .445, -1.755], [.962, .480, -1.727], [.975, .520, -1.692], [.988, .561, -1.648], [1.000, .612, -1.582], [1.009, .651, -1.505], [1.013, .673, -1.420], [1.012, .674, -1.335], [1.007, .651, -1.240], [.999, .605, -1.138], [.988, .560, -1.075], [.980, .520, -1.040], [.971, .480, -1.018], [.962, .440, -1.004], [.952, .400, -.996], [.940, .360, -.989], [.922, .320, -.983], [.903, .280, -.977], [.880, .245, -.966], [.862, .226, -.952]],
  rear: [[.905, .226, .895], [.920, .245, .918], [.934, .280, .938], [.945, .320, .955], [.955, .360, .972], [.965, .440, 1.008], [.978, .520, 1.055], [.989, .590, 1.115], [.997, .645, 1.190], [1.002, .678, 1.285], [1.003, .690, 1.375], [1.000, .686, 1.440], [.994, .665, 1.520], [.992, .639, 1.585], [.986, .602, 1.647], [.974, .560, 1.700], [.956, .520, 1.743], [.939, .480, 1.778], [.928, .440, 1.810], [.916, .400, 1.843], [.905, .365, 1.875], [.898, .340, 1.900]]
};
// Where the hump leaves the body: z, y on the skin, and how it leaves: 1 as a sharp edge, 0 as one soft surface with it.
const humpPoints = {
  front: [[-1.874, .412, 1], [-1.868, .460, 1], [-1.854, .520, 1], [-1.823, .560, 1], [-1.793, .600, 1], [-1.760, .640, 1], [-1.720, .678, 1], [-1.668, .722, .8], [-1.600, .762, .55], [-1.520, .787, .3], [-1.420, .797, .12], [-1.320, .790, .05], [-1.220, .768, .1], [-1.130, .738, .3], [-1.050, .712, .55], [-.990, .690, .8], [-.965, .650, 1], [-.945, .600, 1], [-.922, .550, 1], [-.900, .500, 1], [-.880, .450, 1], [-.862, .400, .9], [-.858, .340, .6], [-.866, .280, .45], [-.880, .222, .4]],
  rear: [[.775, .226, .55], [.792, .280, .5], [.806, .340, .5], [.820, .400, .5], [.842, .460, .5], [.875, .530, .5], [.915, .600, .5], [.970, .665, .5], [1.030, .725, .45], [1.100, .782, .35], [1.190, .832, .18], [1.300, .862, .05], [1.420, .864, .03], [1.540, .846, .15], [1.625, .820, .5], [1.687, .790, .85], [1.734, .757, 1], [1.778, .719, 1], [1.814, .680, 1], [1.846, .640, 1], [1.883, .600, 1], [1.918, .560, 1], [1.947, .520, 1], [1.972, .480, 1], [1.997, .440, 1], [2.024, .400, 1], [2.050, .362, 1], [2.066, .338, 1]]
};
const onSkin = (z, y) => { const c = creaseY(z)[0]; return y <= c ? [low(z, y), y, z] : high(z, highT(z, y)); };
const slopeIn = (z, y) => { const e = .004, a = onSkin(z, y); return (q, r) => { const b = onSkin(z + q * e, y + r * e); return (b[0] - a[0]) / e; }; };
const evenly = (points, n) => { const f = spline(points.map((p, i) => [i, ...p])), fine = Array.from({ length: 40 * (points.length - 1) + 1 }, (_, i) => f(i / 40)); return even(fine.map(p => p), n); };
const N = 241, HUB = { front: [-1.40, .30], rear: [1.40, .25] };
function makeHump(end) {
  const H = evenly(humpPoints[end], N), mid = HUB[end], turn = p => Math.atan2(p[0] - mid[0], p[1] - mid[1]);
  // Every rib runs straight away from the wheel: the lip point is taken at the same angle as the body point.
  const round = evenly(lipPoints[end], 1201), A = round.map(p => turn([p[2], p[1]])), B0 = turn(H[0]), B1 = turn(H[N - 1]);
  const L = H.map(h => { const a = A[0] + (turn(h) - B0) * (A[1200] - A[0]) / (B1 - B0); let i = A.findIndex(v => v >= a); if (i < 0) i = 1200; if (!i) return round[0]; return mix(round[i - 1], round[i], clamp((a - A[i - 1]) / (A[i] - A[i - 1] || 1), 0, 1)); });
  const free = end === 'front' ? ventRise : () => 0;
  const made = L.map((l, i) => {
    const [z, y, sharp] = H[i], B = onSkin(z, y), d = [B[2] - l[2], B[1] - l[1]], chord = Math.hypot(...d), r = [d[0] / chord, d[1] / chord], w = [z, y];
    const skin = slopeIn(z, y)(-r[0], -r[1]); // how the skin itself runs towards the wheel
    const lift = free(i / (N - 1));
    return { sharp, full: end === 'front' ? .47 : .60, B: [B[0] + lift, B[1], B[2]], skinB: B, L: l, r, chord, take: Math.atan(skin) + clamp(sharp, 0, 1) * (end === 'front' ? .62 : .60) };
  });
  // The direction in which the ribs leave changes slowly along the hump, whatever the skin does under it: no lumps.
  const calm = [], R = 22; made.forEach((_, i) => { let a = 0, b = 0; for (let k = -R; k <= R; k++) { const j = clamp(i + k, 0, N - 1), w = 1 - (k / (R + 1)) ** 2; a += w * made[j].take; b += w; } calm.push(a / b); });
  made.forEach((h, i) => { h.take = calm[i]; });
  return made;
}
// The rear edge of the front hump stands off the fender: air from the wheel house leaves there (the vent).
const ventRise = s => { const k = clamp((s - .755) / .045, 0, 1) * clamp((.925 - s) / .05, 0, 1); return .042 * soft(clamp(k, 0, 1)); };
const HUMP = { front: makeHump('front'), rear: makeHump('rear') };
// One rib of a hump from the body (v 0) to the lip (v 1), a curve that leaves the skin, swells over the lip and turns down to it.
function rib(h, v) {
  const reach = h.chord, a = Math.cos(h.take), b = Math.sin(h.take), run = h.full * .60 * reach, over = Math.min(h.full * reach, .15), lean = .27 * (h.full / .60) ** 2;
  const P = [[reach, h.B[0]], [reach - run * a, h.B[0] + run * b], [over * Math.cos(lean), h.L[0] + over * Math.sin(lean)], [0, h.L[0]]], w = 1 - v;
  const q = [0, 1].map(k => w ** 3 * P[0][k] + 3 * w * w * v * P[1][k] + 3 * w * v * v * P[2][k] + v ** 3 * P[3][k]);
  return [q[1], h.L[1] + h.r[1] * q[0], h.L[2] + h.r[0] * q[0]];
}
const arch = (end, s, v) => { const i = clamp(s, 0, 1) * (N - 1), j = Math.min(N - 2, Math.floor(i)), f = i - j; return f < 1e-6 ? rib(HUMP[end][j], v) : mix(rib(HUMP[end][j], v), rib(HUMP[end][j + 1], v), f); };
// The fender goes on under the horizontal seam: a cheek that turns in under the car. Its rear edge keeps on round the wheel where the lip ends.
const cheekLow = spline([[0, .785, .284, -1.815], [.18, .812, .302, -1.807], [.48, .857, .334, -1.801], [.76, .903, .371, -1.796], [1, .941, .402, -1.790]]);
const cheek = (u, v) => { const a = rib(HUMP.front[0], u), b = cheekLow(u), k = 4 * v * (1 - v) * (1 - u); return a.map((q, i) => lerp(q, b[i], v) + [.010, -.006, -.010][i] * k); };
const humpLine = end => HUMP[end].map(h => h.skinB);

// ---- shared lines ----
const doorFrontZ = spline([[.24, -.545], [.30, -.592], [.34, -.612], [.40, -.622], [.50, -.628], [.62, -.629], [.70, -.619], [.74, -.612], [.78, -.598], [.82, -.566], [.86, -.508], [.89, -.462]]);
const doorRearZ = spline([[.24, .790], [.30, .765], [.36, .754], [.44, .742], [.52, .731], [.60, .721], [.70, .708], [.76, .699], [.82, .688], [.89, .660]]);
const sillLow = spline([[-1.0, .222], [-.62, .214], [0, .212], [.55, .217], [.90, .226]]);
const windowOutline = [ // z, y of the side opening, from the foot of the front pillar clockwise
  [-.425, .878], [-.36, .930], [-.28, .994], [-.20, 1.057], [-.12, 1.118], [-.06, 1.164], [-.035, 1.184], [-.010, 1.196], [.04, 1.203], [.10, 1.2055], [.20, 1.203], [.30, 1.197], [.40, 1.188], [.50, 1.178], [.60, 1.167], [.68, 1.157], [.735, 1.146], [.768, 1.128], [.790, 1.102], [.808, 1.062], [.824, 1.015], [.836, .972], [.836, .952], [.822, .936], [.790, .925], [.74, .914], [.69, .902], [.650, .888]];
const beltLine = z => high(z, 4);
const lipLine = end => HUMP[end].map(h => h.L);
const line = {
  crease, edge: x => { const e = edgeAt(Math.abs(x)); return [x, e[0], e[1]]; }, bonnetGap, seam, seamTop: x => [x, null, seamOver(x)[0]],
  doorFront: y => [onSkin(doorFrontZ(y)[0], y)[0], y, doorFrontZ(y)[0]], doorRear: y => [onSkin(doorRearZ(y)[0], y)[0], y, doorRearZ(y)[0]], doorLow: .293,
  sill: z => { const y = sillLow(z)[0]; return [low(z, y), y, z]; }, belt: beltLine,
  window: windowOutline, post: [[.632, 1.163], [.645, .888]], glassFoot: u => screen(u, 0), glassTop: u => screen(u, 1), glassSide: v => screen(1, v),
  rearGlass: { half: .556, top: x => .962 + .020 * (x / .556) ** 2, low: 1.800 }, bootGap: .556, lidEnd: 2.325,
  bonnetPanel: [[0, .726, -2.287], [.10, .725, -2.280], [.20, .722, -2.264], [.30, .720, -2.246], [.40, .718, -2.228], [.488, .716, -2.212], [.512, .722, -2.194], [.522, .754, -2.10], [.531, .771, -2.0], [.547, .799, -1.8], [.565, .820, -1.6], [.582, .832, -1.4], [.598, .845, -1.2], [.611, .856, -1.0], [.623, .867, -.8], [.633, .876, -.645], [.42, .88, -.685], [.2, .88, -.705], [0, .88, -.71]],
  bonnetRear: x => -.712 + .088 * (Math.abs(x) / .65) ** 2, scoop: { mouth: -1.56, end: -.76, half: z => lerp(.264, .250, clamp((z + 1.56) / .82, 0, 1)), high: z => .072 * (1 - .72 * soft(clamp((z + 1.45) / .75, 0, 1))) },
  bumper, rearBumper, chinTop: s => chin(s, 0), chinCrease: s => chin(s, 1), chinLow: s => chin(s, 2),
  lip: { front: lipLine('front'), rear: lipLine('rear') }, hump: { front: humpLine('front'), rear: humpLine('rear') }, ventEdge: HUMP.front.filter(h => h.B[0] - h.skinB[0] > 1e-4).map(h => h.B),
  roofFront: x => { const u = Math.abs(x) / .643; return -.1865 + .1105 * Math.min(1.1, u) ** 2.35; }, spoiler: { low: .872, high: .995, gap: .557, half: .815, z: 2.335 }
};

// ---- panels ----
// Net lines and point counts for a level. Panels of different files that touch use the same z lines, so their edges agree.
const LEVELS = { near: { dz: .024, low: [.004, .009, .015, .024, .036, .052, .072, .095, .12, .145, .17, .195, .22, .245, .27, .295, .32, .345, .37, .395, .42, .445, .47], t: [.05, .1, .15, .2, .25, .32, .42, .56, .75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75], house: 6, ribs: 241, across: 18 },
  mid: { dz: .06, low: [.008, .02, .04, .09, .16, .23, .30, .37, .44], t: [.1, .25, .5, 1, 1.5, 2, 2.5, 3, 3.5], house: 3, ribs: 49, across: 8 },
  far: { dz: .16, low: [.02, .16, .34], t: [.25, 1, 2, 3], house: 1, ribs: 17, across: 4 } };
const grid = detail => { const g = LEVELS[detail] || LEVELS.near, zs = []; for (let z = -2.4; z < 2.4; z += g.dz) zs.push(+z.toFixed(4)); return { ...g, zs, detail, near: detail === 'near', far: detail === 'far' }; };
const along = (f, from, to, step) => { const n = Math.max(2, Math.ceil(Math.abs(to - from) / step) + 1); return S.range(n, i => f(from + (to - from) * i / (n - 1))); };
// Panels: an outline in the coordinates of a surface, cut out of it. lowSkin takes [z, y], highSkin [z, t], houseSkin [z, t], hoodSkin [x, z], capSkin [u, v].
const lowSkin = (outline, g, o = {}) => M.fill(outline.map(([z, y]) => [z, y - creaseY(z)[0]]), g.zs, g.low.map(v => -v).reverse(), (z, w) => { const y = w + creaseY(z)[0]; return [low(z, y), y, z]; }, { out: [1, 0, 0], ...o, holes: (o.holes || []).map(h => h.map(([z, y]) => [z, y - creaseY(z)[0]])) });
const highSkin = (outline, g, o = {}) => M.fill(outline, g.zs, g.t, high, { out: [1, .6, 0], ...o });
const houseSkin = (outline, g, o = {}) => { const ts = []; for (let i = 1; i < 5 * g.house; i++) ts.push(i / g.house); return M.fill(outline, g.zs, ts, house, { out: [.5, 1, 0], ...o }); };
// The bonnet is drawn whole, both halves in one: x runs from right to left.
// The mesh of the bonnet runs along the walls of its raised middle (w = WALL there), or the walls would get teeth.
const WALL = .31, REST = .50;
const wide = (w, z) => { const a = Math.abs(w), h = RAISED.half(z); return Math.sign(w) * (a < WALL ? a * h / WALL : a < REST ? h + (a - WALL) * (REST - h) / (REST - WALL) : a); };
const narrow = (x, z) => { const a = Math.abs(x), h = RAISED.half(z); return Math.sign(x) * (a < h ? a * WALL / h : a < REST ? WALL + (a - h) * (REST - WALL) / (REST - h) : a); };
const hoodLines = g => { const fine = (g.far ? [-.012, .012] : g.near ? [-.016, -.0105, -.007, -.0035, 0, .0035, .007, .0105, .016] : [-.011, -.004, .004, .011]).map(d => WALL + d), rest = along(x => x, 0, .65, g.far ? .22 : g.near ? .03 : .08).filter(x => Math.abs(x - WALL) > .024); const r = [...rest, ...fine].sort((a, b) => a - b); return [...r.slice(1).reverse().map(x => -x), ...r]; };
const hoodSkin = (outline, g, o = {}) => M.fill(outline.map(([x, z]) => [narrow(x, z), z]), hoodLines(g), g.zs, (w, z) => { const x = wide(w, z); return [x, hood(z, x), z]; }, { out: [0, 1, 0], ...o });
const capSkin = (outline, g, o = {}) => M.fill(outline, along(u => u, 0, 5, g.far ? 1 : g.near ? .1 : .33), along(v => v, 0, 1, g.far ? .5 : g.near ? .05 : .14), cap, { out: [.4, 0, -1], ...o });
// The turned-in edge of a panel: a strip along part of its outline, `depth` into the car along the skin's normal.
// `inside` is any point of the panel's middle: the edge faces away from it.
function hem(points, surface, depth, out, inside, closed = false) {
  const e = 1e-4, a = points.map(([u, v]) => surface(u, v)), n = points.map(([u, v]) => { const k = S.unit(S.cross(S.sub(surface(u + e, v), surface(u - e, v)), S.sub(surface(u, v + e), surface(u, v - e)))); return S.dot(k, out) < 0 ? k.map(q => -q) : k; });
  const b = a.map((p, i) => p.map((v, k) => v - n[i][k] * depth)), s = new S.Shape(), m = a.length;
  for (let i = 0; i < (closed ? m : m - 1); i++) { const j = (i + 1) % m, q = new S.Shape().quad(a[i], a[j], b[j], b[i]); s.add(q.facing(S.sub(a[i], inside))); }
  return s;
}
const lowAt = (z, y) => [low(z, y), y, z];

// ---- helpers in the manner of kit/film ----
const out = [];
const add = (name, geometry, finish, map, options = {}) => {
  const own = ['paint', 'glass', 'glass_black', 'chrome'].includes(finish), black = finish === 'black_paint';
  out.push(M.part(name, own ? finish : black ? 'paint' : 'sheet', geometry, { uv: map || (finish === 'paint' ? uv.green : black ? uv.black : finish.startsWith('glass') ? p => [p[0], p[2]] : spot(finish)), ...options }));
};
const pair = shape => [Array.isArray(shape) ? new S.Shape().add(shape) : shape, M.mirrored(shape)];
const round = (w, h, d, x, y, z, r = .008) => box(w, h, d, { bevel: r, steps: 2, place: move(x, y, z) });
const wire = (points, r, seg = 7) => tube(points, r, { seg });
const ring = (path, r) => tube(path, r, { seg: 7, closed: true });
const face = (points, direction) => sheet([points.slice(0, 2), points.slice(2).reverse()], { out: direction });
// z, half width at the crease, crease height, height and half width of the inner edge, half width at the sill.
const at = z => { const i = inner(z); return [z, creaseX(z), creaseY(z)[0], i[1], i[0], sideAt(z)[0]]; };
const flank = (z, y) => low(z, y);
const shoulder = z => S.range(13, i => high(z, i / 3));
const top = (z, x) => { const u = Math.abs(x), i = inner(z); if (u <= i[0]) return z < -.63 ? hood(z, x) : z > .62 ? roof(z, x) : i[1]; return high(z, highX(z, Math.min(u, creaseX(z))))[1]; };

const body = { GAP, TAIL, stance, out, uv, S, ...M, section, low, high, house, hood, roof, screen, cap, chin, cheek, tailZ, arch, rib, HUMP, inner, onSkin, creaseY: z => creaseY(z)[0], doorFrontZ: y => doorFrontZ(y)[0], doorRearZ: y => doorRearZ(y)[0], seamZ: y => seamAt(y)[0], sillLow: z => sillLow(z)[0], ventRise, grid, along, lowSkin, highSkin, houseSkin, hoodSkin, capSkin, hem, lowAt, highT, highX, houseT, houseX, lines: line,
  add, pair, round, line: wire, ring, face, at, flank, shoulder, top, edge: line.edge, crease, bumper, rearBumper };
module.exports = Object.assign(body, {
  EXHAUSTS: [[.832, .172, .49], [-.832, .172, .49]],
  build({ detail = 'near' } = {}) {
    out.length = 0;
    for (const file of ['sides', 'nose', 'tail', 'glass']) require('./' + file)(body)(detail);
    return out.slice();
  }
});
