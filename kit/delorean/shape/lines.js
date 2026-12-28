// The lines on the body: panel gaps, window edges, lamp fields, wheel openings. Each is a list of points [x, y, z] on the skin, left half of the car.
// Places are car metres, solved from the photos (REFERENCE.md). A line is given where one sees it best: from the side as [z, y], from above as
// [x, z], from the front or the rear as [x, y]. Two lines that meet share the same end point, so that panels fit without a gap.
//   L.<name>        the lines        side(points) top(points) front(points) rear(points)   lay more lines on the skin
//   stripTop(z)     height of the upper edge of the rub strip: it falls by 1.45 cm per metre towards the nose, like the whole belt of the car. In front of
//                   the front wheel it falls faster. stripHeight(z): 22 mm, a little more at the marker lamps. Read off three photos, plus or minus 3 mm.
'use strict';
const S = require('./surface.js'), A = require('./arches.js'), { curve, sub, add } = require('./maths.js');
const STRIP = { height: 0.022, out: 0.011 }, stripTop = z => z < -1.3 ? 0.6135 + 0.0425 * z : (z > 1.3 ? 0.579 : 0.582) + 0.0145 * z, stripHeight = z => z < -1.3 ? 0.025 : z > 1.3 ? 0.023 : STRIP.height;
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

// A closed outline whose edges are curves: corners [a, b, radius, via], via = the points the edge to the next corner runs through.
const loop = (corners, n = 6) => { const N = corners.length, far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const edges = corners.map(([a, b, , via = []], i) => { const e = corners[(i + 1) % N], p = run([[a, b], ...via, [e[0], e[1]]], 0.006, via.length > 0), r0 = Math.max(corners[i][2] || 0, 1e-6), r1 = Math.max(e[2] || 0, 1e-6); return p.filter(q => far(q, p[0]) >= r0 && far(q, p.at(-1)) >= r1); });
  const out = corners.flatMap((c, i) => { const a = edges[(i + N - 1) % N].at(-1), b = edges[i][0]; return [...Array.from({ length: n + 1 }, (_, k) => { const t = k / n; return [0, 1].map(j => (1 - t) ** 2 * a[j] + 2 * t * (1 - t) * c[j] + t * t * b[j]); }), ...edges[i].slice(1, -1)]; }); return [...out, out[0]]; };

const L = {};
// ---- bonnet and windscreen ----
L.bonnetSide = top([[0.717, -1.850], [0.733, -1.4], [0.746, -1.0], [0.755, -0.726]], true);          // front to rear
L.bonnetNose = ends(top([[0, -1.915], [0.2, -1.913], [0.4, -1.901], [0.6, -1.876], [0.717, -1.850]], true), null, L.bonnetSide[0]); // middle to side
L.screenFoot = top([[0, -0.763], [0.2, -0.758], [0.4, -0.738], [0.6, -0.701], [0.787, -0.651]], true);  // middle to side, the rear edge of the bonnet lies 2 cm before it
L.cowl = ends(top([[0, -0.790], [0.2, -0.787], [0.4, -0.774], [0.6, -0.749], [0.755, -0.726]], true), null, L.bonnetSide.at(-1));
L.screenSide = ends(top([[0.787, -0.651], [0.774, -0.576], [0.751, -0.509], [0.721, -0.434], [0.674, -0.324], [0.610, -0.189], [0.569, -0.102], [0.531, -0.018], [0.516, 0.008]], true), L.screenFoot.at(-1)); // foot to roof
L.screenTop = ends(top([[0, 0.034], [0.15, 0.035], [0.3, 0.038], [0.45, 0.036], [0.497, 0.026], [0.516, 0.008]], true), null, L.screenSide.at(-1)); // edge of the steel, the black border of the glass lies before it
// ---- door ----
L.doorFront = ends(side([[-0.655, 0.798], [-0.648, 0.787], [-0.638, 0.765], [-0.626, 0.727], [-0.609, 0.683], [-0.595, 0.644], [-0.581, 0.608], [-0.574, 0.585], [-0.565, 0.556], [-0.550, 0.515], [-0.534, 0.478], [-0.511, 0.413], [-0.490, 0.358], [-0.475, 0.315]], true), L.screenFoot.at(-1)); // down
L.doorRear = side([[0.760, 1.109], [0.758, 1.078], [0.756, 1.045], [0.755, 1.007], [0.754, 0.962], [0.7535, 0.915], [0.754, 0.854], [0.743, 0.804], [0.724, 0.764], [0.698, 0.722], [0.670, 0.682], [0.633, 0.630], [0.612, 0.605], [0.600, 0.589], [0.581, 0.564], [0.555, 0.530], [0.485, 0.451], [0.416, 0.373], [0.359, 0.315]], true);  // down
L.doorFoot = ends(side([[-0.475, 0.315], [0.359, 0.315]]), L.doorFront.at(-1), L.doorRear.at(-1));
L.doorWindow = side(loop([[0.035, 1.0735, 0.035, [[0.10, 1.079], [0.17, 1.0835], [0.34, 1.087], [0.50, 1.0895]]], [0.655, 1.090, 0.045, [[0.661, 1.032], [0.660, 0.994], [0.656, 0.955], [0.652, 0.904], [0.645, 0.860]]], [0.640, 0.813, 0.030, [[0.487, 0.809], [0.325, 0.805], [0.10, 0.798], [-0.184, 0.790], [-0.337, 0.7855]]],
  [-0.511, 0.784, 0.008, [[-0.473, 0.8124], [-0.421, 0.8482], [-0.348, 0.8935], [-0.290, 0.9260], [-0.237, 0.9534], [-0.181, 0.9805], [-0.125, 1.0059], [-0.070, 1.0299], [-0.017, 1.0523]]]]));
// ---- rear quarter: the slot behind the door and the window with its louvres ----
L.slot = side(loop([[0.791, 1.087, 0.010], [0.864, 1.084, 0.010, [[0.872, 1.050], [0.880, 1.000], [0.888, 0.940], [0.893, 0.880]]], [0.901, 0.820, 0.010], [0.817, 0.822, 0.010, [[0.813, 0.860], [0.810, 0.900], [0.808, 0.950], [0.806, 1.000], [0.801, 1.045]]]]));
L.quarterWindow = side(loop([[0.927, 1.080, 0.045, [[1.073, 1.056], [1.19, 1.0365], [1.37, 1.003], [1.52, 0.9745], [1.66, 0.9485], [1.766, 0.924]]], [1.812, 0.913, 0.018, [[1.808, 0.891], [1.805, 0.871], [1.799, 0.850], [1.788, 0.835]]], [1.777, 0.824, 0.008, [[1.6, 0.8265], [1.4, 0.8255], [1.15, 0.823]]],
  [0.968, 0.826, 0.010, [[0.956, 0.862], [0.948, 0.900], [0.939, 0.955], [0.931, 1.010]]]]));
// ---- ends: joints between the steel and the nose and tail pieces ----
L.noseSeam = join(ends(top([[0.717, -1.850], [0.745, -1.8545], [0.764, -1.853]], true), L.bonnetSide[0]), side([[-1.853, 0.684], [-1.853, 0.664], [-1.852, 0.639], [-1.853, 0.607], [-1.853, 0.583], [-1.850, 0.565], [-1.837, 0.547], [-1.839, 0.508], [-1.838, 0.443], [-1.838, 0.402], [-1.835, 0.33]], true));  // from the bonnet corner outwards, then down. Two photos
L.tailSeam = join(top([[0.6065, 1.955], [0.628, 1.948], [0.643, 1.930], [0.652, 1.920]], true), side([[1.919, 0.8885], [1.907, 0.866], [1.897, 0.833], [1.892, 0.798], [1.890, 0.765], [1.893, 0.735], [1.898, 0.700], [1.907, 0.655], [1.915, 0.615], [1.923, 0.590], [1.920, 0.517], [1.919, 0.442], [1.905, 0.385]], true));  // from the louvre edge outwards, then down, mean of two photos that differ by 1 to 2 cm
L.sillFront = side([[A.point('front', A.angleAt('front', 0.315, 1))[0], 0.315], [-0.475, 0.315]]); L.sillRear = side([[0.359, 0.315], [A.point('rear', A.angleAt('rear', 0.315, -1))[0], 0.315]]);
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
// Roof: a T-shaped piece stays with the car, the doors take the rest of the roof with them when they open.
L.roofSide = ends(top([[0.141, 0.035], [0.141, 0.300], [0.141, 0.695]]), L.screenTop.find(p => p[0] >= 0.141));             // front to rear, edge of the T beside the door
L.roofRear = ends(top([[0.141, 0.695], [0.300, 0.706], [0.400, 0.722], [0.457, 0.737], [0.505, 0.750], [0.540, 0.760]], true), L.roofSide.at(-1), L.doorRear[0]); // rear edge of the door on the roof, middle to side
L.roofJoint = ends(top([[0.457, 0.737], [0.452, 0.786], [0.450, 0.836], [0.458, 0.887], [0.493, 0.934]], true), L.roofRear.reduce((b, p) => dist(p, [0.457, p[1], 0.737]) < dist(b, [0.457, b[1], 0.737]) ? p : b), L.deckSide.at(-1)); // between roof and rear side panel, to the louvre corner
L.stripMiddle = strip(-0.950, 0.900); L.stripFront = strip(-1.840, -1.500); L.stripRear = strip(1.530, 1.929);
// ---- wheel openings: from the front lower end over the top to the rear lower end ----
const arch = (which, low) => { const a = A.angleAt(which, low, -1), b = A.angleAt(which, low, 1); return Array.from({ length: 121 }, (_, i) => S.side(...A.point(which, a + (b - a) * i / 120))); };
L.archFront = arch('front', 0.315); L.archRear = arch('rear', 0.315);
module.exports = { L, STRIP, stripTop, stripHeight, side, top, front, rear, ring, run, ends, back, join, mid, dist, add, loop };
