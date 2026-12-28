// More lines on the body, needed by the parts of the plain car: lower edges of the steel, bumper bands, slots, handle recess, fuel flap, louvres.
// Same rules as lines.js: points [x, y, z] on the skin, left half of the car. Places were read from the photos with preview.js --pick.
//   M.<name>             the lines
//   cut(line, a, b)      the piece of a line between the points nearest to a and b (either way round), its ends moved onto a and b if they are given with `true`
//   around(which, y, from, to)   a line round the nose or the tail at the height y(s), s = metres along the outline from the middle of the car
'use strict';
const S = require('./surface.js'), A = require('./arches.js'), { L, side, top, front, rear, ends, back, join, ring, dist } = require('./lines.js'), { CHART, ringChart, outline } = require('./panels.js'), { mix, clamp } = require('./maths.js');
const nearest = (l, p) => l.reduce((b, q, i) => dist(q, p) < dist(l[b], p) ? i : b, 0);
const cut = (l, a, b, exact = true) => { const i = nearest(l, a), j = nearest(l, b), o = i <= j ? l.slice(i, j + 1) : l.slice(j, i + 1).reverse(); if (exact) { o[0] = a; o[o.length - 1] = b; } return o; };
// Under the bumper bands the skin steps back by up to 20 cm. The charts of nose and tail follow the bands, so their rays would cross there: these two follow the pieces below.
CHART.lip = ringChart(outline(0.388, -1, -1.42), 0.545, 3); CHART.apron = ringChart(outline(0.385, 1, 1.70), 0.62, 4);
// Nose and tail pieces turn round the corner and over the edge at once. Only a view from the inside sees all of them without a fold: rays out of a
// point C in the car. First coordinate: turn round the upright line through C, second: angle upwards, both times R, so that they are about metres.
const fan = (C, R, dir) => ({ to: p => { const d = [p[0] - C[0], p[1] - C[1], (p[2] - C[2]) * dir]; return [R * Math.atan2(d[0], d[2]), R * Math.atan2(d[1], Math.hypot(d[0], d[2]))]; }, from: (u, v, f) => { const a = u / R, b = v / R, d = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b) * dir]; return S.hit([0, 1, 2].map(k => C[k] + d[k] * 1.5), d.map(q => -q), 1.4, f); } });
CHART.noseFan = fan([0.25, 0.38, -1.35], 0.75, -1); CHART.tailFan = fan([0.25, 0.42, 1.35], 0.75, 1); CHART.lipFan = fan([0.25, 0.30, -0.60], 1.3, -1);
const alongAt = (which, p) => CHART[which].to(p)[0], steps = (points, s) => { let i = 1; while (i < points.length - 1 && points[i][0] < s) i++; const [a, b] = [points[i - 1], points[i]], t = clamp((s - a[0]) / (b[0] - a[0]), 0, 1); return mix(a[1], b[1], t * t * (3 - 2 * t)); };
const around = (which, y, from, to, h = 0.008) => { const n = Math.max(1, Math.ceil(Math.abs(to - from) / h)); return Array.from({ length: n + 1 }, (_, i) => { const s = mix(from, to, i / n), p = CHART[which].from(s, typeof y === 'function' ? y(s) : y, S.field); if (Math.abs(p[0]) < 0.004) p[0] = 0; return p; }); };
const middle = (a, b, at) => Array.from({ length: 61 }, (_, i) => i && i < 60 ? at(i / 60) : i ? b : a).map(p => [0, p[1], p[2]]); // along the middle of the car
const over = (a, b) => middle(a, b, t => S.top(0, mix(a[2], b[2], t))), ahead = (a, b) => middle(a, b, t => S.front(0, mix(a[1], b[1], t))), behind = (a, b) => middle(a, b, t => S.rear(0, mix(a[1], b[1], t)));

const M = {};
// ---- lower edge of the steel and of the black pieces under it ----
const seamLow = S.side(-1.838, 0.376), tailLow = S.side(1.899, 0.362), foot = z => S.floor(z) + 0.0065; // joints of nose and tail with the steel, lower ends
M.fenderFoot = ends(side([[-1.838, 0.376], [-1.70, 0.346], [L.archFront[0][2], 0.315]], true), seamLow, L.archFront[0]);             // front to rear
M.quarterFoot = ends(side([[L.archRear.at(-1)[2], 0.315], [1.70, 0.332], [1.899, 0.362]], true), L.archRear.at(-1), tailLow);
M.noseSeam = join(cut(L.noseSeam, L.noseSeam[0], S.side(-1.838, 0.402)), side([[-1.838, 0.402], [-1.838, 0.376]])); M.noseSeam[M.noseSeam.length - 1] = seamLow;  // bonnet corner down to the lower edge
M.tailSeam = join(cut(L.tailSeam, L.tailSeam[0], S.side(1.912, 0.41)), side([[1.912, 0.41], [1.899, 0.362]])); M.tailSeam[M.tailSeam.length - 1] = tailLow;
// The rest of a wheel opening below the steel, down to the lower edge of the black pieces. dir -1: in front of the wheel, 1: behind it. From the steel down.
const rest = (which, dir) => { const a0 = A.angleAt(which, 0.315, dir); let lo = Math.abs(a0), hi = 130; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2, [z, y] = A.point(which, m * dir); if (y > foot(z)) lo = m; else hi = m; } return Array.from({ length: 13 }, (_, i) => S.side(...A.point(which, mix(a0, lo * dir, i / 12)))); };
M.archLip = ends(rest('front', -1), L.archFront[0]); M.archSillFront = ends(rest('front', 1), L.archFront.at(-1)); M.archSillRear = ends(rest('rear', -1), L.archRear[0]); M.archSkirt = ends(rest('rear', 1), L.archRear.at(-1));
const low = (a, b, n = 60) => Array.from({ length: n + 1 }, (_, i) => { const z = mix(a[2], b[2], i / n); return i === 0 ? a : i === n ? b : S.side(z, foot(z)); });
M.sillFoot = low(M.archSillFront.at(-1), M.archSillRear.at(-1), 120); M.skirtFoot = low(M.archSkirt.at(-1), S.side(1.885, foot(1.885)), 30);
M.skirtEnd = ends(side([[1.899, 0.362], [1.885, foot(1.885)]]), tailLow, M.skirtFoot.at(-1));

// ---- front bumper ----
const nTop = S.side(-1.846, 0.547), nLow = S.side(-1.838, 0.403), sTop = alongAt('nose', nTop), sLow = alongAt('nose', nLow);
M.bandFrontTop = ends(around('nose', s => steps([[0.76, 0.534], [sTop, 0.547]], s), 0, sTop), null, cut(M.noseSeam, M.noseSeam[0], nTop, false).at(-1));
M.bandFrontLow = ends(around('nose', s => steps([[0.76, 0.420], [sLow, 0.403]], s), 0, sLow), null, cut(M.noseSeam, M.noseSeam[0], nLow, false).at(-1));
{ const s = alongAt('lip', seamLow); M.stripFrontLow = ends(around('lip', q => steps([[s - 0.10, 0.4055], [s, 0.376]], q), 0, s), null, seamLow); }
{ const e = M.archLip.at(-1), s1 = alongAt('lip', e); M.lipFoot = ends(around('lip', s => foot(CHART.lip.from(s, 0.30, S.field)[2]), 0, s1), null, e); }
M.mouth = front(ring([[0.500, 0.350, 0.02], [0.500, 0.262, 0.03], [0, 0.262], [0, 0.350]])); // air inlet between spoiler and bumper, behind the number plate
M.turn = front(ring([[0.641, 0.504, 0.010], [0.448, 0.504, 0.010], [0.448, 0.434, 0.010], [0.641, 0.434, 0.010]])); // recess of the indicator
// ---- rear bumper ----
const rTop = S.side(1.923, 0.606), rLow = S.side(1.920, 0.439), tTop = alongAt('tail', rTop), tLow = alongAt('tail', rLow), tEnd = alongAt('tail', S.rear(0, 0.5)), t0 = tEnd; // the chart of the tail runs from the side to the middle
M.bandRearTop = back(ends(around('tail', 0.606, tTop, t0), cut(M.tailSeam, M.tailSeam[0], rTop, false).at(-1)));
M.bandRearLow = back(ends(around('tail', s => steps([[tLow, 0.439], [tLow + 0.18, 0.450], [tLow + 0.45, 0.456]], s), tLow, t0), cut(M.tailSeam, M.tailSeam[0], rLow, false).at(-1)));
{ const a = alongAt('apron', tailLow), b = alongAt('apron', S.rear(0, 0.385)); M.apron = back(ends(around('apron', s => steps([[a, 0.362], [a + 0.22, 0.352]], s), a, b), tailLow)); }
// The apron ends in the middle of the exhaust pipes: its edge goes round them in half a circle.
const PIPE = { x: 0.507, y: 0.366, r: 0.052 }, low1 = Math.asin((0.352 - PIPE.y) / PIPE.r), notch = Array.from({ length: 21 }, (_, i) => { const a = mix(Math.PI - low1, low1, i / 20); return S.rear(PIPE.x + PIPE.r * Math.cos(a), PIPE.y + PIPE.r * Math.sin(a)); });
M.apron = [...M.apron.filter(p => p[0] < notch[0][0] - 0.003), ...notch, ...M.apron.filter(p => p[0] > notch.at(-1)[0] + 0.003 || p[2] < 1.97 && p[0] > 0.6)];
for (const n of ['bandRearTop', 'bandRearLow', 'apron']) M[n][0] = [0, M[n][0][1], M[n][0][2]];
M.slots = [0, 1, 2, 3].map(i => 0.3478 - 0.0991 * i).map(x => rear(ring([[x - 0.039, 0.4340, 0.006], [x + 0.039, 0.4340, 0.006], [x + 0.039, 0.4470, 0.006], [x - 0.039, 0.4470, 0.006]], 3)));
// ---- side ----
M.handle = side(ring([[0.337, 0.5405, 0.004], [0.337, 0.527, 0.009], [0.446, 0.5275, 0.009], [0.451, 0.5405, 0.004], [0.451, 0.5760], [0.337, 0.5760]])); // recess for the fingers, its upper part hides behind the rub strip
M.toll = side(ring([[0.392, 0.9405, 0.022], [0.094, 0.9335, 0.040], [-0.186, 0.7955, 0.006], [0.478, 0.8105, 0.010]], 6)); // the small window that opens
M.cap = ends(S.top && top([[0.755, -0.726], [0.774, -0.692], [0.787, -0.651]], true), L.bonnetSide.at(-1), L.screenFoot.at(-1)); // end of the fender beside the windscreen
// ---- bonnet of an early car: a groove along each side, and the fuel flap on the left at the rear ----
const CREASE = { x: z => 0.615 + 0.012 * (z + 1.3), half: 0.0075, deep: 0.0026 };
M.crease = [-1.15, -0.6, 0, 0.6, 1.15].map(k => top(Array.from({ length: 60 }, (_, i) => { const z = mix(-1.835, -0.772, i / 59); return [CREASE.x(z) + k * CREASE.half, z]; })));
M.flap = top(ring([[0.345, -0.972, 0.008], [0.485, -0.968, 0.008], [0.485, -0.792, 0.008], [0.345, -0.802, 0.008]], 3));
const groove = (x, z) => { const a = (Math.abs(x) - CREASE.x(z)) / CREASE.half; return Math.abs(a) < 1 && z > -1.90 && z < -0.70 ? CREASE.deep * (1 - a * a) ** 2 : 0; };
const bonnetSkin = (x, y, z) => S.field(x, y, z) + groove(x, z);
// Where the tail turns from its back face to the top and the sides the bend is only 2 to 4 cm wide. Lines along it, one for each step of the turn: with
// points on them the net follows the bend and the light runs along it without teeth.
M.tailBends = [0.93, 0.76, 0.55, 0.36, 0.20].map(level => { const C = CHART.tailFan, c = C.to(S.rear(0.34, 0.75)), out = []; for (let x = 0.004; x < 0.33; x += 0.012) { const y = [...Array(60)].map((_, i) => 0.85 + i * 0.001).find(y => { const p = S.rear(x, y); return !p || S.normal(...p)[2] < level; }), p = y && S.rear(x, y); if (p) out.push(p); }
  for (let a = 88; a > -24; a -= 1.2) { const dx = Math.cos(a * Math.PI / 180), dy = Math.sin(a * Math.PI / 180); for (let r = 0.06; r < 0.75; r += 0.001) { const p = C.from(c[0] + dx * r, c[1] + dy * r, S.field); if (!p) break; if (S.normal(...p)[2] < level) { if (p[1] > 0.615) out.push(p); break; } } } return out; });
// The same for the ledge under the lamps: level lines across the back and round the corner.
for (const y of [0.6115, 0.6230, 0.6295, 0.6365, 0.6440]) { const out = []; for (let x = 0.004; x < 0.78; x += 0.012) { const p = S.rear(x, y); if (p && S.normal(...p)[2] > 0.5) out.push(p); } for (let z = out.at(-1)[2] - 0.01; z > 1.90; z -= 0.012) { const p = S.side(z, y); if (p) out.push(p); } M.tailBends.push(out); }
module.exports = { M, cut, around, middle, over, ahead, behind, foot, nearest, alongAt, bonnetSkin, CREASE };
