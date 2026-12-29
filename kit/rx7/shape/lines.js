// The lines on the body: panel gaps, window edges, wheel openings. Read from the line drawing in its pixels (see drawing.js) or off the photos
// in metres, and laid on the skin. Every line is a list of points [x, y, z] in car metres, left half of the car.
'use strict';
const S = require('./surface.js'), D = require('./drawing.js'), K = require('./kit.js'), SCOOP = require('./scoop.js'), { curve, sub, add } = require('./maths.js');
// Smooth line through [a, b] points, with points `h` apart.
function smooth(points, h = 0.006, scale = 1 / D.S) {
  const t = [0]; for (let i = 1; i < points.length; i++) t.push(t[i - 1] + Math.sqrt(Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])) || 1e-6);
  const a = curve(points.map((p, i) => [t[i], p[0]])), b = curve(points.map((p, i) => [t[i], p[1]])), n = Math.max(2, Math.ceil(points.reduce((l, p, i) => l + (i ? Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0), 0) * scale / h));
  return Array.from({ length: n + 1 }, (_, i) => { const q = t[t.length - 1] * i / n; return [a(q), b(q)]; });
}
const centreOf = px => 501 - Math.min(1, Math.max(0, (px - 220) / 300)); // the top view lies one pixel askew
const mid = p => Math.abs(p[0]) < 0.004 ? [0, p[1], p[2]] : p;            // the middle of the car is exactly the middle
const fromSide = (points, skin = S.side) => smooth(points).map(([px, py]) => skin(D.Z(px), D.sideY(px, py)));
const fromTop = points => smooth(points).map(([px, py]) => mid(S.top(Math.max(0, (centreOf(px) - py) / D.S), D.Z(px))));
const fromRear = points => smooth(points).map(([px, py]) => mid(S.rear(Math.max(0, D.rearX(px)), D.rearY(py))));
const metres = (points, place, h = 0.006) => smooth(points, h, 1).map(p => mid(place(...p)));
const side = points => metres(points, (z, y) => S.side(z, y)), top = points => metres(points, (x, z) => S.top(x, z)), rear = points => metres(points, (x, y) => S.rear(x, y)), front = points => metres(points, (x, y) => S.skin(x, y));
const onto = p => { let q = p; for (let i = 0; i < 6; i++) { const f = S.field(...q), n = S.normal(...q); q = add(q, n, -f); } return q; }; // nearest point of the skin
const straight = (a, b, h = 0.006) => { const n = Math.max(2, Math.ceil(Math.hypot(...sub(b, a)) / h)); return Array.from({ length: n + 1 }, (_, i) => i && i < n ? onto(add(a, sub(b, a), i / n)) : i ? b : a); };
const join = (...lines) => lines.flatMap((l, i) => i ? l.slice(1) : l), back = l => l.slice().reverse();
const nearest = (line, p) => line.reduce((b, q, i) => { const d = Math.hypot(...sub(q, p)); return d < b[1] ? [i, d] : b; }, [0, 1e9])[0];
const split = (line, p) => { const i = Math.max(1, Math.min(line.length - 2, nearest(line, p))); return [line.slice(0, i + 1), line.slice(i)]; };
const ends = (line, a, b) => { const o = line.slice(); if (a) o[0] = a; if (b) o[o.length - 1] = b; return o; }; // the same line with its ends set to given points

const L = {};
// ---- front: bonnet, bumper, fender, and the opening of the pop-up lamp ----
L.bonnetNose = fromTop([[92, 501], [92.3, 482], [94, 465], [97, 448], [101.5, 432]]);
const lidCorner = L.bonnetNose.at(-1);
L.lidInner = ends(fromTop([[101.5, 432], [115, 430.8], [130, 430], [136, 427.5], [140, 421], [142.3, 410], [143.6, 400.8]]), lidCorner);
const lidRear = L.lidInner.at(-1);
L.lidOuter = ends(fromTop([[143.6, 400.8], [142.8, 395], [139.5, 392], [133, 390.4], [125, 391.5], [117, 394], [113.7, 395.3]]), lidRear);
const lidLow = L.lidOuter.at(-1);
L.lidFront = ends(fromTop([[113.7, 395.3], [108, 398.5], [103, 405], [99, 413], [97.2, 421], [97, 427], [98.4, 430.6], [101.5, 432]]), lidLow, lidCorner);
L.bonnetSide = ends(fromTop([[143.6, 400.8], [160, 400.2], [200, 398.8], [240, 398], [270, 397.4], [279, 397.9], [285, 399.6]]), lidRear);
const cowlEnd = L.bonnetSide.at(-1);
L.cowl = ends(top([[0, -0.778], [0.13, -0.775], [0.25, -0.765], [0.37, -0.747], [0.456, -0.722], [0.54, -0.690], [0.60, -0.660], [0.65, -0.630], [cowlEnd[0], cowlEnd[2]]]), null, cowlEnd); // the bonnet reaches close to the glass (photo 01)
// From the corner of the lamp the seam runs down to the wheel, then upright to the lip (photos 01, 02 and 04). Its last piece is laid further down.
const seamHead = side([[-1.776, 0.548], [-1.745, 0.495], [-1.718, 0.455], [-1.693, 0.428], [-1.677, 0.395], [-1.676, 0.350], [-1.684, 0.275], [-1.690, 0.215], [-1.693, 0.172]]); L.bumperFender = join(straight(lidLow, seamHead[0]), seamHead);
// ---- windscreen, along the outer edge of its black border ----
const screen = ends(fromTop([[285, 399.6], [293, 397.6], [302, 396.8], [310, 397.6], [320, 400.6], [335, 406], [350, 411.5], [362, 416.2], [369, 419], [373, 422.4], [373.6, 426]]), cowlEnd);
let rest; [L.screenCowl, rest] = split(screen, S.top(0.695, D.Z(294.5))); [L.screenLow, L.screenSide] = split(rest, S.top(0.7, D.Z(303)));
const footEnd = L.screenCowl.at(-1), pillar = L.screenSide[0];
L.screenTop = ends(fromTop([[373.6, 426], [371.5, 436], [368, 451], [365, 467], [363.3, 482], [362.6, 501]]), L.screenSide.at(-1));
L.glassFoot = ends(fromTop([[266.2, 501], [266.8, 480], [268.8, 460], [272.2, 441], [277, 426], [283, 413.5], [289, 404], [294.5, 397.4]]), null, footEnd);
// ---- side window (from photos 02 and 06: a little taller than in the drawing) and door ----
const winFront = S.side(-0.373, 0.777), doorTop = S.side(D.Z(485.5), D.sideY(485.5, 166.2));
L.windowFoot = ends(fromSide([[318, 175.3], [335, 174.8], [360, 173.8], [390, 172.6], [420, 171.3], [450, 169.9], [470, 168.7], [481, 167.7], [485.5, 166.2]]), winFront, doorTop);
L.windowTop = ends(side([[-0.373, 0.777], [-0.285, 0.848], [-0.16, 0.925], [-0.04, 0.99], [0.06, 1.043], [0.14, 1.077], [0.24, 1.103], [0.36, 1.115], [0.48, 1.114], [0.58, 1.103], [0.64, 1.086], [0.685, 1.058], [0.735, 0.998], [0.772, 0.925], [0.794, 0.875], [0.803, 0.848], [0.800, 0.833]]), winFront, doorTop);
L.clear = side([[-0.143, 0.806], [-0.137, 0.86], [-0.112, 0.922], [-0.01, 0.998], [0.12, 1.054], [0.22, 1.081], [0.36, 1.092], [0.50, 1.088], [0.60, 1.069], [0.657, 1.040], [0.688, 1.0], [0.685, 0.95], [0.668, 0.89], [0.652, 0.845], [0.636, 0.832], [0.60, 0.830], [0.50, 0.826], [0.26, 0.812], [0.05, 0.803], [-0.08, 0.797], [-0.13, 0.796], [-0.143, 0.806]]).slice(0, -1);
L.pillarSeam = straight(pillar, winFront);
L.doorFront = ends(fromSide([[318, 175.3], [311, 177.2], [305, 179.4], [301.3, 182.4], [299.4, 187], [298.3, 196], [297.6, 215], [298, 235], [299, 250], [300, 256]], (z, y) => S.hit([1.15, y, z], [-1, 0, 0], 1.2, S.closed)), winFront);
const doorLow = L.doorFront.at(-1);
L.doorFoot = ends(fromSide([[300, 256], [302, 258.4], [306, 259], [320, 259], [340, 258.6], [370, 257.3], [400, 255], [425, 251], [440, 247], [452, 241.5], [462, 233.5], [470, 224.5], [477, 213.5], [483, 201], [486.5, 190], [487.8, 180], [487.2, 172], [485.5, 166.2]]), doorLow, doorTop);
// ---- tail lid with the rear glass: outlines of photos 00, 01, 04 and 06 laid on the skin ----
const lidEnd = fromTop([[640, 406.4], [656, 409.5]]).at(-1);
L.lidFrontEdge = ends(top([[0, 0.786], [0.15, 0.786], [0.30, 0.786], [0.40, 0.787], [0.46, 0.793], [0.505, 0.812], [0.545, 0.848], [0.585, 0.900], [0.622, 0.958], [0.655, 1.02], [0.685, 1.09], [0.710, 1.17], [0.727, 1.26], [0.733, 1.36], [0.731, 1.46], [0.722, 1.58], [0.708, 1.70], [0.685, 1.81], [0.655, 1.90], [lidEnd[0], lidEnd[2]]]), null, lidEnd);
const deckEnd = L.lidFrontEdge.at(-1);
L.lidRearEdge = ends(fromRear([[649.5, 777.6], [640, 776.2], [625, 775.4], [610, 774.2], [590, 772.4], [575, 771.7], [559, 771.6]]), deckEnd);
L.glassRear = top([[0, 0.868], [0.25, 0.868], [0.36, 0.870], [0.44, 0.880], [0.49, 0.902], [0.535, 0.945], [0.575, 1.00], [0.615, 1.06], [0.650, 1.12], [0.674, 1.185], [0.682, 1.25], [0.676, 1.32], [0.655, 1.395], [0.617, 1.465], [0.562, 1.535], [0.49, 1.605], [0.40, 1.67], [0.30, 1.725], [0.18, 1.772], [0.08, 1.795], [0, 1.802]]);
// ---- tail. The seam between fender and tail panel follows the round end of the black band ----
const bandEnd = fromRear([[655, 780.2], [664, 784.6], [670, 790.6], [672.8, 797.6], [671.2, 803]]);
L.tailSeam = join(straight(deckEnd, bandEnd[0]), bandEnd);
const shelfEnd = S.side(D.Z(653.6), 0.530);
L.shelf = ends(fromRear([[559, 808], [600, 809], [640, 811], [660, 811.6]]), null); L.shelf = join(L.shelf, straight(L.shelf.at(-1), shelfEnd));
L.tailCorner = straight(L.tailSeam.at(-1), shelfEnd);
// Rear bumper: its edge runs down the side along the rear edge of the apron, then along the crease under the round belly to the cut-out. No groove: in the
// photos bumper and apron are one piece. The line only keeps the net of triangles on the crease.
const crease = Array.from({ length: 41 }, (_, i) => { // where the flat rear face of the apron meets the round bumper: looked for from a point inside, turning from the outer side down
  const a = (42 - 122 * i / 40) * Math.PI / 180, at = r => { const y = 0.36 + r * Math.sin(a); return [0.60 + r * Math.cos(a), y, K.APRON.end(y)]; }; let lo = 0, hi = 0.25; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (S.bumper(...at(m)) < 0) lo = m; else hi = m; } return at(lo); }).filter(p => p[1] < 0.435 && p[0] > K.APRON.joint.x).map(onto);
{ const { CHART } = require('./panels.js'), J = K.APRON.joint, l = metres([shelfEnd, ...crease.filter((_, i) => i % 3 === 0), S.rear(J.x, crease.at(-1)[1])].map(CHART.tail.to), (s, v) => CHART.tail.from(s, v, S.field)); l[0] = shelfEnd;
  [L.tailCrease, L.bellyCrease] = split(l, [0.728, 0.335, 2.015]); }
L.bumperFoot = rear([0.615, 0.56, 0.488, 0.40, 0.30, 0.22, 0.12, 0].map(x => [x, K.bellyFoot(x)])); L.bumperFoot[0] = L.bellyCrease.at(-1);

// Fuel flap, on the left side only: a circle on the skin behind the door, over the wheel.
{ const c = S.side(D.Z(611), D.sideY(611, 202) + 0.014), n = S.normal(...c), u = [0, n[2] * -1, n[1]], l = Math.hypot(...u), a = u.map(v => v / l), b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]], R = 0.070;
  L.fuelFlap = Array.from({ length: 73 }, (_, i) => { const t = (i % 72) / 36 * Math.PI, r = R * (1 - 0.010 * Math.cos(4 * t)); return onto(c.map((v, k) => v + r * (Math.cos(t) * a[k] + Math.sin(t) * b[k]))); }); }

// ---- openings over the wheels ----
const arch = (which, from, to, n = Math.ceil(Math.abs(to - from) / 0.9)) => { const A = K.ARCH[which]; return Array.from({ length: n + 1 }, (_, i) => { const a = from + (to - from) * i / n, r = A.r(a), t = a * Math.PI / 180; return S.side(A.at[0] + r * Math.sin(t), A.at[1] + r * Math.cos(t)); }); };
const angleAt = (which, y, dir) => { const A = K.ARCH[which]; let lo = 0, hi = 135; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (A.at[1] + A.r(m * dir) * Math.cos(m * Math.PI / 180) > y) lo = m; else hi = m; } return lo * dir; };
const FOOT = { lip: 0.082, skirt: 0.090 }, SEAM = 0.224; // heights of the lower edges, and of the joint between fender and skirt
const low = L.bumperFender.at(-1), A = { bumper: angleAt('front', 0.166, -1), lip: angleAt('front', FOOT.lip, -1), seam: angleAt('front', SEAM, 1), skirtF: angleAt('front', FOOT.skirt, 1), skirtR: angleAt('rear', FOOT.skirt, -1), apron: angleAt('rear', 0.104, 1), apronSeam: angleAt('rear', 0.502, 1) };
L.archBumper = arch('front', A.lip, A.bumper); L.archFender = arch('front', A.bumper, A.seam); L.archSkirt = arch('front', A.seam, A.skirtF); L.archRear = arch('rear', A.skirtR, A.apronSeam); L.archApron = arch('rear', A.apronSeam, A.apron);
// The rear bumper reaches forward to the wheel: a joint runs from the corner of the tail to the opening (photos 00, 01, 02, 04).
L.apronSeam = ends(side([[shelfEnd[2], shelfEnd[1]], [1.80, 0.527], [1.62, 0.514], [L.archApron[0][2], 0.502]]), shelfEnd, L.archApron[0]);
L.fenderFoot = ends(side([[low[2], low[1]], [-1.67, 0.171], [L.archFender[0][2], 0.166]]), low, L.archFender[0]); // the fender stands on the lip here
L.skirtSeam = metres([[doorLow[2], doorLow[1]], [-0.56, SEAM], [-0.65, SEAM], [L.archFender.at(-1)[2], SEAM]], (z, y) => S.hit([1.15, y, z], [-1, 0, 0], 1.2, S.closed)); L.skirtSeam = ends(L.skirtSeam, doorLow, L.archFender.at(-1));
L.skirtFoot = side([[L.archSkirt.at(-1)[2], FOOT.skirt], [-0.5, FOOT.skirt], [0, FOOT.skirt], [0.5, FOOT.skirt], [L.archRear[0][2], FOOT.skirt]]); L.skirtFoot = ends(L.skirtFoot, L.archSkirt.at(-1), L.archRear[0]);
const J = K.APRON.joint, foot = K.APRON.foot, tip = [J.x, J.low];
const tailLine = pts => { const { CHART } = require('./panels.js'); return metres(pts.map(CHART.tail.to), (s, v) => CHART.tail.from(s, v, S.field)); };
const footSide = side([1, 0.72, 0.45, 0.2, 0].map(t => { const z = 2.02 + (L.archApron.at(-1)[2] - 2.02) * t; return [z, t === 1 ? L.archApron.at(-1)[1] : foot(z)]; })), footRear = rear([[0.700, foot(2.045)], [0.66, foot(2.045)], tip]);
L.apronFoot = ends(tailLine([...[0, 0.33, 0.66, 1].map(t => footSide[Math.round(t * (footSide.length - 1))]), ...[0, 0.5, 1].map(t => footRear[Math.round(t * (footRear.length - 1))])]), L.archApron.at(-1), footRear.at(-1));
// ---- front bumper: lower edge of the lip, and the two intakes ----
{ const { CHART } = require('./panels.js'), s1 = CHART.nose.to(L.archBumper[0])[0], n = 260; L.lipFoot = Array.from({ length: n + 1 }, (_, i) => i < n ? mid(CHART.nose.from(s1 * i / n, FOOT.lip, S.field)) : L.archBumper[0]); }
L.mouth = SCOOP.rim('MOUTH'); L.intake = SCOOP.grille('MOUTH');
L.scoop = SCOOP.rim('SCOOP'); L.sideIntake = SCOOP.grille('SCOOP');
// ---- the slot behind the front wheel: edge of the fender, and where the door line passes it ----
{ const at = y => L.doorFront.reduce((b, p, i) => Math.abs(p[1] - y) < Math.abs(L.doorFront[b][1] - y) ? i : b, 0), hi = at(0.470), lo = at(0.236), skin = (z, y) => S.hit([1.15, y, z], [-1, 0, 0], 1.2, S.closed);
  L.doorUpper = L.doorFront.slice(0, hi + 1); L.doorSlot = L.doorFront.slice(hi, lo + 1); L.doorLower = L.doorFront.slice(lo); const P = L.doorFront[hi], Q = L.doorFront[lo], y = P[1];
  L.slotTop = metres([[P[2], y], [-0.535, y], [-0.560, y]], (z, y) => S.side(z, y)); L.slotTop[0] = P;
  L.slotEdge = ends(side([[-0.560, y], [-0.558, 0.44], [-0.553, 0.36], [-0.547, 0.28], [-0.543, 0.245], [-0.541, Q[1]]]), L.slotTop.at(-1)); L.slotFoot = metres([[-0.541, Q[1]], [-0.52, Q[1]], [Q[2], Q[1]]], skin); L.slotFoot[0] = L.slotEdge.at(-1); L.slotFoot[L.slotFoot.length - 1] = Q; }
L.apronEnd = ends(rear([tip, [J.x, J.mid], [J.x, L.bellyCrease.at(-1)[1]]]), L.apronFoot.at(-1), L.bellyCrease.at(-1)); [L.apronShelf, L.apronEnd] = split(L.apronEnd, S.rear(J.x, J.mid));
for (const k of Object.keys(L)) L[k] = L[k].filter((p, i, l) => p[0] !== 0 || i === 0 || i === l.length - 1); // only the end of a line lies on the middle of the car
// Lines on the apron: along the fold, over the flared part below it, and its upright rear corner, where side and rear face meet at 45 degrees.
function apronCorner() {
  const { CHART } = require('./panels.js'), a = CHART.tail.to(S.side(1.94, 0.3))[0], b = CHART.tail.to(S.rear(K.APRON.joint.x + 0.04, 0.25))[0], flat = (s, y) => { const p = CHART.tail.from(s, y, S.field), n = S.normal(...p); return n[0] < n[2]; }, out = [];
  for (let y = K.APRON.foot(2.045) + 0.004; y < 0.335; y += 0.004) { let lo = a, hi = a; while (hi < b && !flat(hi, y)) hi += 0.004; if (hi >= b) break; lo = hi - 0.004; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (flat(m, y)) hi = m; else lo = m; } out.push(CHART.tail.from(lo, y, S.field)); }
  return out;
}
function apronRidges() {
  const { CHART } = require('./panels.js'), { fold, foot, joint } = K.APRON, a = CHART.tail.to(S.side(1.60, 0.2))[0], b = CHART.tail.to(S.rear(joint.x + 0.01, 0.23))[0], n = 64, row = y => Array.from({ length: n + 1 }, (_, i) => { const s = a + (b - a) * i / n; let z = 1.8; for (let k = 0; k < 5; k++) z = CHART.tail.from(s, y(z), S.field)[2]; return CHART.tail.from(s, y(z), S.field); });
  return [0.022, 0.008, -0.004].map(d => row(() => fold + d)).concat([0.7, 0.42, 0.14].map(t => row(z => foot(z) + (fold - foot(z)) * t))).map(l => Object.assign(l, { apart: 0.0062 })); // they give way to the rows of the corner
}
// Lines along the sharp bends of the kit: five for each step, from its start to its end.
const along = (steps, at, parts = [0, 0.2, 0.5, 0.8, 1]) => parts.map(t => at(z => { const [a, b] = steps(z); return a + (b - a) * t; }));
const flankLine = (z0, z1, y) => { const n = Math.ceil((z1 - z0) / 0.012); return Array.from({ length: n + 1 }, (_, i) => { const z = z0 + (z1 - z0) * i / n; return S.side(z, y(z)); }).filter(Boolean); };
const roundNose = (sEnd, y) => { const { CHART } = require('./panels.js'), n = Math.ceil(sEnd / 0.012); return Array.from({ length: n + 1 }, (_, i) => { let z = -2; for (let k = 0; k < 4; k++) z = CHART.nose.from(sEnd * i / n, y(z), S.field)[2]; return CHART.nose.from(sEnd * i / n, y(z), S.field); }); };
const nose = require('./panels.js').CHART.nose, RIDGES = { nose: [...along(K.RIM.lip, y => roundNose(nose.to(L.archBumper[0])[0], y), [0, 0.2, 0.4, 0.6, 0.8, 1, 1.3]), ...along(K.RIM.brow, y => roundNose(nose.to(S.front(0.79, 0.37))[0], y))], fender: [...along(K.RIM.ventTop, y => flankLine(-0.86, -0.565, y)), ...along(K.RIM.ventFoot, y => flankLine(-0.86, -0.55, y))], skirt: [0.216, 0.176, 0.136, 0.100].map(y => flankLine(L.archSkirt.at(-1)[2] + 0.02, L.archRear[0][2] - 0.02, () => y)), apron: apronRidges(),
  bumper: [0.176, 0.184, 0.192].flatMap(x => [rear([[x, 0.27], [x, 0.36], [x, 0.448]])]).concat([0.432, 0.440, 0.448].map(y => rear([[0, y], [0.09, y], [0.176, y]]))) };
// Where the paint changes from the side view to the view from above (facing in sheet.js). The big triangles of the mid level reach further over this
// border than the two drawings overlap, and a stripe would break there. With points along the border every triangle stays on its side.
// On the fender the line starts in front of the bumper gap: points outside a panel are left out, and a line that ends too early gives a kink in the stripe.
const viewBorder = (z0, z1) => { const { from } = require('./panels.js').CHART.flank, n = Math.ceil((z1 - z0) / 0.02); return Array.from({ length: n + 1 }, (_, i) => { const z = z0 + (z1 - z0) * i / n; let lo = 0.10, hi = 0.36; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2, q = S.normal(...from(z, m, S.field)); if (q[1] * 1.05 < q[0]) lo = m; else hi = m; } return from(z, (lo + hi) / 2, S.field); }); };
const VIEW_BORDER = { FENDER_FRONT: viewBorder(-1.80, -0.61), SHELL: viewBorder(1.0, 1.86) };
// Rows of points beside the seams of the tail (see `strips` in panels.js): over the bend above the bumper at fixed heights, and on both sides of the soft
// valley between bumper and apron. The top row on the tail panel stands where the bend has run out (0.600): right on the bend (0.584) the uneven net above it
// showed as a faint comb in the reflection.
const creaseLine = join(L.tailCrease, L.bellyCrease), level = (chart, y) => s => { const c = require('./panels.js').CHART[chart]; let v = y; for (let i = 0; i < 8; i++) { const p = c.from(s, v, S.field); if (!p) return null; v += y - p[1]; } return [s, v]; };
const STRIPS = {
  apron: [{ line: creaseLine, d: [0.010, 0.020, 0.031, 0.044, 0.060] }, { line: apronCorner(), d: [0, -0.008, 0.008, -0.018, 0.018], leg: false }],
  bumper: [{ line: L.shelf, d: [0.516, 0.496, 0.480, 0.468, 0.459, 0.450, 0.441].map(y => level('tail', y)) }, { line: creaseLine, d: [0.010, 0.021, 0.036], only: (s, v) => v < 0.428 }],
  tail: [{ line: L.shelf, d: [0.562, 0.569, 0.578, 0.600].map(y => level('lamps', y)) }],
};
module.exports = { RIDGES, STRIPS, VIEW_BORDER, L, A, FOOT, SEAM, arch, smooth, fromSide, fromTop, fromRear, side, top, rear, front, metres, onto, straight, join, back, split, nearest };
