// Shapes for the RX-7's paint: smooth outlines, flames, brush strokes, words and small signs. Everything becomes closed rings of points.
'use strict';
const LETTERS = require('./letters.json'), { band } = require('../../f40/livery/draw.js');

// A smooth line through points. A third value of 1 marks a corner. closed: the last point runs back to the first. Any further values are mixed along.
function smooth(points, closed = false, step = .004) {
  const n = points.length, out = [], corner = i => !!points[i].corner, last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const a = points[i], b = points[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]), before = !corner(i) && (closed || i) ? points[(i + n - 1) % n] : null, after = !corner((i + 1) % n) && (closed || i < n - 2) ? points[(i + 2) % n] : null;
    // tangents at both ends, shorter where the neighbour is close, so that nothing overshoots
    const tan = (p, q, near) => { const la = Math.hypot(near[0] - p[0], near[1] - p[1]) || 1e-9, lb = Math.hypot(q[0] - near[0], q[1] - near[1]) || 1e-9; return [0, 1].map(k => ((near[k] - p[k]) / la * lb + (q[k] - near[k]) / lb * la) / (la + lb) * len); };
    let ta = before && tan(before, b, a), tb = after && tan(a, after, b); const flat = [b[0] - a[0], b[1] - a[1]];
    if (!ta) ta = tb ? flat.map((v, k) => 1.5 * v - .5 * tb[k]) : flat; if (!tb) tb = flat.map((v, k) => 1.5 * v - .5 * ta[k]);
    const m = Math.max(2, Math.ceil(len / step)); for (let j = 0; j < m; j++) { const t = j / m, t2 = t * t, t3 = t2 * t, h = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2], e = t2 * (3 - 2 * t); out.push([0, 1].map(k => h[0] * a[k] + h[1] * ta[k] + h[2] * b[k] + h[3] * tb[k]).concat(a.slice(2).map((v, k) => v + (b[k + 2] - v) * e))); }
  }
  if (!closed) out.push(points[n - 1].slice()); return out;
}
const marked = list => list.map(p => { const q = [p[0], p[1]]; q.corner = p[2] === 1; return q; });
const outline = (list, step) => [smooth(marked(list), true, step)];

// A line whose width changes: [[a, b, width], ...]. Width 0 at an end gives a point. round: round ends for a brush, true or so many points.
function blade(list, { step, round = false } = {}) {
  const s = smooth(list, false, step), left = [], right = [], n = s.length;
  for (let i = 0; i < n; i++) { const a = s[Math.max(0, i - 1)], b = s[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], w = s[i][2] / 2; left.push([s[i][0] - d[1] * w, s[i][1] + d[0] * w]); right.push([s[i][0] + d[1] * w, s[i][1] - d[0] * w]); }
  const out = [[...left, ...right.reverse()]]; if (!round) return out;
  for (const i of [0, n - 1]) { const m = round === true ? 20 : round; out.push(Array.from({ length: m }, (_, k) => { const t = 2 * k / m * Math.PI, w = s[i][2] / 2 * (1 + .1 * Math.sin(3 * t)); return [s[i][0] + Math.cos(t) * w, s[i][1] + Math.sin(t) * w]; })); } return out;
}
// The line that runs beside the middle of a blade: t = -0.5 on one edge, 0.5 on the other.
const beside = (list, t) => list.map((p, i) => { const a = list[Math.max(0, i - 1)], b = list[Math.min(list.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / l * p[2] * t, p[1] + (b[0] - a[0]) / l * p[2] * t]; });
// A thin line that gets finer towards both ends.
function line(list, width, step) {
  const s = smooth(marked(list), false, step), n = s.length; let run = 0; const at = s.map((p, i) => run += i ? Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) : 0), full = Math.min(.06, run / 3);
  return blade(s.map((p, i) => [p[0], p[1], width * (.4 + .6 * Math.min(1, at[i] / full, (run - at[i]) / full))]), { step: 1 });
}
// All rings run the same way round, so that overlapping rings add up instead of cutting holes.
const area = r => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - p[1] * q[0]; }, 0), same = rings => rings.map(r => area(r) < 0 ? r.slice().reverse() : r);

// ---- words ---------------------------------------------------------------------------------------------------------------
// Rings of a word, centred on 0, 0: width x height, x to the reader's right, y up. Without height it keeps the font's shape.
function word(name, width, height) {
  const l = LETTERS[name]; if (!l) throw new Error('no word called ' + name); height ??= width / l.aspect;
  return l.rings.map(r => { const o = []; for (let i = 0; i < r.length; i += 2) o.push([(r[i] - .5) * width, (.5 - r[i + 1]) * height]); return o; });
}
// The rim round a shape, w wide on both sides of its edge: short boxes along the edge and small circles at its points.
function rim(rings, w) {
  const out = []; for (const r of rings) r.forEach((a, i) => { const b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 1e-9) { const n = [-(b[1] - a[1]) / l * w, (b[0] - a[0]) / l * w]; out.push([[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]]); } out.push(Array.from({ length: 8 }, (_, k) => [a[0] + w * 1.02 * Math.cos(k * Math.PI / 4), a[1] + w * 1.02 * Math.sin(k * Math.PI / 4)])); });
  return same(out);
}
const box = (w, h, slant = 0) => [[[-w / 2 - slant, h / 2], [w / 2 - slant, h / 2], [w / 2 + slant, -h / 2], [-w / 2 + slant, -h / 2]]];
const disc = (r, n = 48) => [Array.from({ length: n }, (_, i) => [r * Math.cos(i / n * 2 * Math.PI), r * Math.sin(i / n * 2 * Math.PI)])];
const shift = (rings, x, y, k = 1, turn = 0) => { const c = Math.cos(turn) * k, s = Math.sin(turn) * k; return rings.map(r => r.map(([a, b]) => [x + a * c - b * s, y + a * s + b * c])); };

// ---- the big brush writing: four characters, drawn stroke by stroke with a changing width --------------------------------------
// In a frame 1452 wide and 440 high, y down. Every stroke is a list of x, y, width.
const BRUSH = [
  // heaven
  '88,122,14 118,128,36 165,136,34 230,122,30 300,94,34 352,68,50 380,64,40', '122,268,20 145,256,42 200,236,42 270,200,34 325,184,32 358,200,34 352,224,28 300,256,26 262,276,20', '268,112,20 246,130,40 232,190,40 218,262,48 176,326,38 112,372,24 46,396,7', '214,268,44 262,322,46 318,370,46 368,396,42 386,404,26',
  // below
  '424,176,18 452,172,42 492,158,48 545,126,30 620,102,30 676,102,40 706,124,16', '600,134,16 575,160,18 552,196,34 540,260,42 530,330,42 526,386,38', '604,214,20 640,226,36 684,250,40 696,270,30 654,288,24 588,310,12',
  // five
  '772,150,18 792,160,42 850,142,38 925,120,30 990,108,32 1030,112,30', '905,128,32 896,200,38 866,280,36 824,345,30', '776,232,16 812,236,30 870,228,26 930,222,32 970,242,40 966,290,36 936,336,34', '724,384,24 752,370,42 810,340,36 876,326,36 950,332,38 1010,352,40 1040,370,14',
  // sword
  '1202,78,42 1188,126,38 1144,186,30 1080,254,8', '1216,104,18 1264,154,22 1326,192,8', '1142,196,10 1196,186,18 1262,184,12', '1116,222,18 1130,250,24 1146,272,18', '1126,232,14 1200,212,20 1270,212,26 1282,232,22 1250,262,22 1150,276,18', '1202,186,20 1200,250,26 1178,320,22 1132,364,12 1078,388,4', '1180,286,20 1204,326,34 1230,352,36 1244,366,24', '1110,296,10 1134,322,22 1160,336,10', '1322,132,34 1320,196,36 1306,254,20', '1404,62,48 1392,120,36 1382,220,27 1380,320,28 1370,388,42 1352,398,30 1318,366,14 1286,334,4',
];
// strokes: one list per stroke, first the stroke itself (its two edges, there and back), then its round ends.
const strokes = (width, step = 6, round = true) => { const k = width / 1452; return BRUSH.map(s => blade(s.split(' ').map(p => { const [x, y, w] = p.split(',').map(Number); return [x, y, w * 1.07]; }), { step, round }).map(r => r.map(([x, y]) => [(x - 742) * k, (228 - y) * k]))); };
const brush = width => same(strokes(width).flat());

// The maker's name in square letters, drawn as thick lines.
function logo(width, height) {
  const w = .25, t = 1 - w / 2, b = w / 2, c = .16; // line width, upper and lower middle line, cut corners
  const a = x => [[[x, t], [x + .85 - c, t], [x + .85, t - c], [x + .85, b]], [[x + .85, .49], [x + c * .6, .49], [x, .49 - c * .6], [x, b + c * .6], [x + c * .6, b], [x + .85, b]]];
  const lines = [[[b, b], [b, t], [1.6 - c, t], [1.6, t - c], [1.6, b]], [[.86, t], [.86, b]], ...a(2.02), [[3.26, t], [4.14, t], [4.14, .73], [3.26, .27], [3.26, b], [4.14, b]], [[4.54, b], [5.12, b], [5.4, b + c * 1.5], [5.4, t - c * 1.5], [5.12, t], [4.54, t], [4.54, b]], ...a(5.82)], wide = 6.8;
  return same(lines.flatMap(l => band(l, w))).map(r => r.map(([x, y]) => [(x / wide - .5) * width, (y - .5) * height]));
}
// ---- small signs, about 1 high --------------------------------------------------------------------------------------------------
const star = (points, inner, turn = Math.PI / 2) => [Array.from({ length: points * 2 }, (_, i) => { const r = i % 2 ? inner : .5, a = turn + i * Math.PI / points; return [r * Math.cos(a), r * Math.sin(a)]; })];
const LEAF = [[0, -.3, 1], [.09, -.08], [.115, .14], [.075, .34], [0, .48, 1], [-.075, .34], [-.115, .14], [-.09, -.08]], SIDE = [[-.02, -.3, 1], [.2, -.17], [.38, .02], [.47, .31, 1], [.28, .21], [.14, .05], [.02, -.1]]; // middle leaf and one side leaf of the trefoil, 1 wide
const trefoil = () => [...outline(LEAF, .02), ...outline(SIDE, .02), ...outline(SIDE.map(([x, y, c]) => [-x, y, c]), .02)];
const trefoilCuts = () => [0, 1, 2, 3].map(i => box(.74 - i * .16, .052)[0].map(([x, y]) => [x, y - .02 - i * .075])); // the stripes through its foot
module.exports = { smooth, outline, blade, beside, line, same, word, rim, box, disc, shift, brush, strokes, logo, star, trefoil, trefoilCuts, LETTERS };
