// The lines on the body: panel gaps, window edges, lamp fields, wheel openings. Each is a list of points [x, y, z] on the skin, left half of the car.
// Places are car metres, solved from the photos (REFERENCE.md). A line is given where one sees it best: from the side as [z, y], from above as
// [x, z], from the front or the rear as [x, y]. Two lines that meet share the same end point, so that panels fit without a gap.
//   L.<name>        the lines        side(points) top(points) front(points) rear(points)   lay more lines on the skin
//   stripTop(z)     height of the upper edge of the rub strip: it falls by 1.45 cm per metre towards the nose, like the whole belt of the car
'use strict';
const S = require('./surface.js'), A = require('./arches.js'), { curve, sub, add } = require('./maths.js');
const STRIP = { height: 0.036, out: 0.011 }, stripTop = z => 0.582 + 0.0145 * z;
const dist = (a, b) => Math.hypot(...sub(a, b)), mid = p => Math.abs(p[0]) < 0.004 ? [0, p[1], p[2]] : p;
// Points `h` apart. `soft`: a smooth curve through them, otherwise straight pieces with their corners.
function run(points, h = 0.008, soft = false) {
  if (!soft) { const out = []; points.forEach((p, i) => { if (!i) return out.push(p); const a = points[i - 1], n = Math.max(1, Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / h)); for (let k = 1; k <= n; k++) out.push([a[0] + (p[0] - a[0]) * k / n, a[1] + (p[1] - a[1]) * k / n]); }); return out; }
  const t = [0]; for (let i = 1; i < points.length; i++) t.push(t[i - 1] + Math.sqrt(Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])) || 1e-6);
  const a = curve(points.map((p, i) => [t[i], p[0]])), b = curve(points.map((p, i) => [t[i], p[1]])), l = points.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0), 0), n = Math.max(2, Math.ceil(l / h));
  return Array.from({ length: n + 1 }, (_, i) => { const q = t.at(-1) * i / n; return [a(q), b(q)]; });
}
const lay = place => (points, soft = false, h) => run(points, h, soft).map(p => place(...p)).filter(Boolean).map(mid);
const side = lay((z, y) => S.side(z, y)), top = lay((x, z) => S.top(x, z)), front = lay((x, y) => S.front(x, y)), rear = lay((x, y) => S.rear(x, y));
const ends = (l, a, b) => { const o = l.slice(); if (a) o[0] = a; if (b) o[o.length - 1] = b; return o; }, back = l => l.slice().reverse(), join = (...l) => l.flatMap((q, i) => i ? q.slice(1) : q);
// A closed outline with round corners, given as corners [a, b, radius].
const ring = (corners, n = 5) => { const N = corners.length, out = corners.flatMap(([x, y, r = 0], i) => { const p = corners[(i + N - 1) % N], q = corners[(i + 1) % N], d = o => { const v = [o[0] - x, o[1] - y], l = Math.hypot(...v), k = Math.min(r, l * 0.45); return [x + v[0] / l * k, y + v[1] / l * k]; }; if (!r) return [[x, y]]; const a = d(p), b = d(q); return Array.from({ length: n + 1 }, (_, k) => { const t = k / n; return [0, 1].map(c => (1 - t) ** 2 * a[c] + 2 * t * (1 - t) * [x, y][c] + t * t * b[c]); }); }); return [...out, out[0]]; };

const L = {};
// ---- bonnet and windscreen ----
L.bonnetSide = top([[0.717, -1.850], [0.733, -1.4], [0.746, -1.0], [0.755, -0.726]], true);          // front to rear
L.bonnetNose = ends(top([[0, -1.915], [0.2, -1.913], [0.4, -1.901], [0.6, -1.876], [0.717, -1.850]], true), null, L.bonnetSide[0]); // middle to side
L.screenFoot = top([[0, -0.763], [0.2, -0.758], [0.4, -0.738], [0.6, -0.701], [0.787, -0.651]], true);  // middle to side, the rear edge of the bonnet lies 2 cm before it
L.cowl = ends(top([[0, -0.790], [0.2, -0.787], [0.4, -0.774], [0.6, -0.749], [0.755, -0.726]], true), null, L.bonnetSide.at(-1));
L.screenSide = ends(top([[0.787, -0.651], [0.723, -0.500], [0.655, -0.340], [0.588, -0.180], [0.523, -0.018]], true), L.screenFoot.at(-1)); // foot to roof
L.screenTop = ends(top([[0, -0.078], [0.2, -0.072], [0.4, -0.046], [0.523, -0.018]], true), null, L.screenSide.at(-1));
// ---- door ----
L.doorFront = ends(side([[-0.651, 0.806], [-0.622, 0.70], [-0.576, 0.576], [-0.526, 0.44], [-0.472, 0.315]], true), L.screenFoot.at(-1)); // down
L.doorRear = side([[0.690, 1.085], [0.700, 0.98], [0.715, 0.86], [0.700, 0.77], [0.660, 0.68], [0.607, 0.593], [0.490, 0.455], [0.365, 0.315]], true);  // down
L.doorFoot = ends(side([[-0.472, 0.315], [0.365, 0.315]]), L.doorFront.at(-1), L.doorRear.at(-1));
L.doorWindow = side(ring([[0.047, 1.073, 0.03], [0.630, 1.085, 0.05], [0.616, 0.819, 0.03], [-0.500, 0.795, 0.01]]));
// ---- rear quarter: the slot behind the door and the window with its louvres ----
L.slot = side(ring([[0.800, 1.080, 0.008], [0.850, 1.080, 0.008], [0.870, 0.823, 0.008], [0.820, 0.823, 0.008]]));
L.quarterWindow = side(ring([[0.960, 1.069, 0.02], [1.796, 0.916, 0.02], [1.774, 0.828, 0.02], [0.982, 0.826, 0.02]]));
// ---- ends: joints between the steel and the nose and tail pieces ----
L.noseSeam = join(ends(top([[0.717, -1.850], [0.745, -1.8545], [0.764, -1.853]], true), L.bonnetSide[0]), side([[-1.853, 0.684], [-1.853, 0.664], [-1.852, 0.639], [-1.853, 0.607], [-1.853, 0.583], [-1.850, 0.565], [-1.837, 0.547], [-1.839, 0.508], [-1.838, 0.443], [-1.838, 0.402], [-1.835, 0.33]], true));  // from the bonnet corner outwards, then down. Two photos
L.tailSeam = join(top([[0.6065, 1.955], [0.628, 1.948], [0.643, 1.930], [0.652, 1.920]], true), side([[1.919, 0.8885], [1.907, 0.866], [1.897, 0.833], [1.892, 0.798], [1.890, 0.765], [1.893, 0.735], [1.898, 0.700], [1.907, 0.655], [1.915, 0.615], [1.923, 0.590], [1.920, 0.517], [1.919, 0.442], [1.905, 0.385]], true));  // from the louvre edge outwards, then down, mean of two photos that differ by 1 to 2 cm
L.sillFront = side([[A.point('front', A.angleAt('front', 0.315, 1))[0], 0.315], [-0.472, 0.315]]); L.sillRear = side([[0.365, 0.315], [A.point('rear', A.angleAt('rear', 0.315, -1))[0], 0.315]]);
// ---- nose and tail fields ----
L.lampField = front(ring([[0.742, 0.664, 0.012], [0.742, 0.553, 0.012], [0, 0.553], [0, 0.664]]));
L.lampOuter = front(ring([[0.732, 0.658, 0.012], [0.560, 0.658, 0.012], [0.560, 0.556, 0.012], [0.732, 0.556, 0.012]])); L.lampInner = front(ring([[0.546, 0.658, 0.012], [0.385, 0.658, 0.012], [0.385, 0.556, 0.012], [0.546, 0.556, 0.012]]));
L.bandFrontTop = front([[0, 0.533], [0.76, 0.533]]); L.bandFrontLow = front([[0, 0.420], [0.76, 0.420]]);
L.tailField = rear(ring([[0, 0.846], [0.640, 0.846, 0.03], [0.738, 0.668, 0.045], [0, 0.668]]));
L.bandRearTop = rear([[0, 0.606], [0.80, 0.606]]); L.bandRearLow = rear([[0, 0.434], [0.80, 0.434]]);
L.deck = top([[0, 1.985], [0.3, 1.988], [0.607, 1.996]], true); L.deckSide = ends(top([[0.607, 1.996], [0.606, 1.888], [0.586, 1.749], [0.568, 1.609], [0.548, 1.464], [0.531, 1.317], [0.514, 1.165], [0.501, 1.037], [0.493, 0.934]], true), L.deck.at(-1)); // edge of the louvre frame, to the front
L.deckFront = ends(top([[0, 0.880], [0.2, 0.883], [0.4, 0.910], [0.493, 0.934]], true), null, L.deckSide.at(-1));
// ---- rub strip, upper edge ----
const strip = (a, b) => side([[a, stripTop(a)], [b, stripTop(b)]]);
L.stripMiddle = strip(-0.950, 0.900); L.stripFront = strip(-1.840, -1.500); L.stripRear = strip(1.530, 1.929);
// ---- wheel openings: from the front lower end over the top to the rear lower end ----
const arch = (which, low) => { const a = A.angleAt(which, low, -1), b = A.angleAt(which, low, 1); return Array.from({ length: 121 }, (_, i) => S.side(...A.point(which, a + (b - a) * i / 120))); };
L.archFront = arch('front', 0.315); L.archRear = arch('rear', 0.315);
module.exports = { L, STRIP, stripTop, side, top, front, rear, ring, run, ends, back, join, mid, dist, add };
