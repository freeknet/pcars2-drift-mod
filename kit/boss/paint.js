// Paint sheet of the Boss 427, 4096 x 4096, laid out by sheet.js: olive green, the black C stripe with its thin line and the lettering on
// both sides, the black carbon bonnet panel with the red stripe and the handwritten name, tow and jack marks, dark lines at the gaps.
// texture() -> { diff, spec }. In diff the alpha is the lacquer (255 lacquer, 0 bare metal), in spec the alpha is the gloss.
// Places come from the curves of body.js, so the paint follows the body when that changes. The heights and widths of the stripe were
// measured in the photo and in two others, laid flat with the cameras of camera.json.
'use strict';
const { SIZE: N, AREA, pixel } = require('./sheet');
const B = require('./body');
const T = require('./letters');
const { clamp, range, curve } = require('../delorean/textures/shapes');
const L = B.lines;
// Colour and shine. The renderer's sun makes the green about a third lighter than it stands here.
const GREEN = [[78, 106, 46], [122, 124, 120, 246]], BLACK = [[11, 11, 12], [92, 92, 96, 246]];
const STRIPE = [[13, 13, 14], [92, 92, 95, 246]], RED = [[178, 19, 22], [104, 100, 102, 246]], INK = [[12, 12, 13], [64, 64, 67, 240]];

// ---- drawing: outlines with exact edges ----
let diff, spec, near;
const blend = (o, [c, s], a) => { for (let i = 0; i < 3; i++) { diff[o + i] += (c[i] - diff[o + i]) * a; spec[o + i] += (s[i] - spec[o + i]) * a; } spec[o + 3] += (s[3] - spec[o + 3]) * a; };
// Fills outlines given in pixels. Every pixel gets the exact share that they cover, so edges stay smooth and thin lines keep their weight.
// Outlines run one way round and holes the other way. `look` may be a function of column and row. `within` keeps the paint in an area.
function fill(list, look, { strength = 1, within } = {}) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of list) for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const a = within ? AREA[within] : { x: 0, y: 0, w: N, h: N };
  x0 = Math.max(a.x, Math.floor(x0)); y0 = Math.max(a.y, Math.floor(y0)); x1 = Math.min(a.x + a.w, Math.ceil(x1)); y1 = Math.min(a.y + a.h, Math.ceil(y1));
  const w = x1 - x0, h = y1 - y0; if (!(w > 0 && h > 0)) return;
  const cover = new Float32Array((w + 2) * h);
  for (const p of list) for (let i = 0; i < p.length; i++) {
    let [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length]; if (ay === by) continue;
    const way = ay < by ? 1 : -1; if (way < 0) [ax, ay, bx, by] = [bx, by, ax, ay];
    const step = (bx - ax) / (by - ay), from = Math.max(ay, y0), to = Math.min(by, y1);
    for (let row = Math.floor(from); row < to; row++) {
      const t = Math.max(from, row), b = Math.min(to, row + 1), d = (b - t) * way; if (b <= t) continue;
      let l = ax + (t - ay) * step - x0, r = ax + (b - ay) * step - x0; if (l > r) [l, r] = [r, l];
      l = clamp(l, 0, w); r = clamp(r, 0, w);
      const o = (row - y0) * (w + 2), c = Math.floor(l), e = Math.floor(r);
      if (c === e) { const m = (l + r) / 2 - c; cover[o + c] += d * (1 - m); cover[o + c + 1] += d * m; continue; }
      const k = d / (r - l); let before = 0;
      for (let x = c; x <= e; x++) { const u = Math.max(l, x), q = Math.min(r, x + 1), now = k * (Math.max(0, x - l) + (q - u) * (x + 1 - (u + q) / 2)); cover[o + x] += now - before; before = now; }
      cover[o + e + 1] += d - before;
    }
  }
  const varied = typeof look === 'function';
  for (let y = 0; y < h; y++) { let sum = 0; for (let x = 0; x < w; x++) { sum += cover[y * (w + 2) + x]; const k = Math.min(1, Math.abs(sum)) * strength; if (k > .004) blend(4 * ((y + y0) * N + x + x0), varied ? look(x + x0, y + y0) : look, k); } }
}
// Remembers how far every pixel is from some lines (in pixels, up to `reach`), for soft shadows at gaps and edges.
function measure(points, reach) {
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, ay] = points[i], [bx, by] = points[i + 1], dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1e-9;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - reach)), x1 = Math.min(N - 1, Math.ceil(Math.max(ax, bx) + reach)), y0 = Math.max(0, Math.floor(Math.min(ay, by) - reach)), y1 = Math.min(N - 1, Math.ceil(Math.max(ay, by) + reach));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const u = x + .5 - ax, v = y + .5 - ay, t = clamp((u * dx + v * dy) / l, 0, 1), d = Math.hypot(u - t * dx, v - t * dy), o = y * N + x; if (d < reach && d < (near.get(o) ?? 1e9)) near.set(o, d); }
  }
}
// How much light is left at distance d (pixels) from the lines measured since the last call. Shine goes down with the colour, or the gap would still mirror the sky.
function shade(left) { for (const [o, d] of near) { const k = left(d); if (k < 1) for (let i = 0; i < 3; i++) { diff[4 * o + i] *= k; spec[4 * o + i] *= .4 + .6 * k; } } near.clear(); }
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// ---- outlines in the car's own metres ----
// A band of a given width along a line (a list of points), both ends cut square.
function band(line, width) {
  const n = line.length, w = i => (typeof width === 'function' ? width(i / (n - 1)) : width) / 2, side = s => line.map((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1;
    const m = i ? [-u[1] / lu, u[0] / lu] : [-v[1] / lv, v[0] / lv], q = i < n - 1 ? [-v[1] / lv, v[0] / lv] : m, k = [m[0] + q[0], m[1] + q[1]], f = 2 / Math.max(.6, k[0] ** 2 + k[1] ** 2); return [p[0] + k[0] * f * w(i) * s, p[1] + k[1] * f * w(i) * s];
  });
  return [...side(1), ...side(-1).reverse()];
}
// A line through corners [x, y, radius], the corners turned into bends.
const bends = pts => pts.flatMap(([x, y, r], i) => {
  if (!r || !i || i === pts.length - 1) return [[x, y]];
  const cut = q => { const l = Math.hypot(q[0] - x, q[1] - y), k = Math.min(.5, r / l); return [x + (q[0] - x) * k, y + (q[1] - y) * k]; }, a = cut(pts[i - 1]), b = cut(pts[i + 1]);
  return range(9, k => { const t = k / 8, u = 1 - t; return [0, 1].map(c => u * u * a[c] + 2 * u * t * [x, y][c] + t * t * b[c]); });
});
// A pen stroke with round ends, for handwriting: points [x, y, width].
function stroke(points) {
  const n = points.length, line = [];
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j < 8 || (i === n - 2 && j === 8); j++) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(n - 1, i + 2)]], t = j / 8;
    line.push([0, 1, 2].map(k => b[k] + t / 2 * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k])))));
  }
  const m = line.length, turn = line.map((_, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(m - 1, i + 1)]; return Math.atan2(b[1] - a[1], b[0] - a[0]); });
  const rim = (i, angle, more) => [line[i][0] + Math.cos(turn[i] + angle) * (line[i][2] / 2 + more), line[i][1] + Math.sin(turn[i] + angle) * (line[i][2] / 2 + more)];
  // Drawn as a chain of short pieces: where the pen crosses its own line the pieces lie on each other instead of cutting holes.
  return more => range(m - 1, i => { const q = [rim(i, -Math.PI / 2, more), rim(i + 1, -Math.PI / 2, more), ...(i === m - 2 ? range(5, k => rim(m - 1, -Math.PI / 2 + (k + 1) * Math.PI / 6, more)) : []), rim(i + 1, Math.PI / 2, more), rim(i, Math.PI / 2, more), ...(i ? [] : range(5, k => rim(0, Math.PI / 2 + (k + 1) * Math.PI / 6, more)))]; return round1(q); });
}
const area2 = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0), round1 = p => area2(p) < 0 ? p.reverse() : p;

// ---- the stripe: z and y on the side of the body ----
// How far its lower edge lies under the crease. It gets thin towards the rear edge of the door and ends there.
const drop = z => { const K = [[-1.2, .0365], [-.80, .0335], [-.65, .0305], [-.50, .0280], [-.30, .0255], [0, .0215], [.30, .0155], [.60, .0095], [.80, .0070]]; let i = 0; while (i < K.length - 2 && z > K[i + 1][0]) i++; const [a, b] = [K[i], K[i + 1]]; return a[1] + (b[1] - a[1]) * (z - a[0]) / (b[0] - a[0]); };
const creaseY = z => L.crease(z)[1], TOP = .0052;
const LOW = { top: .4295, foot: .3845, gap: .0070, line: .0062 }; // the lower band, and the thin line beside it
const FRONT = { post: -.8065, cut: .6080, block: .5480, rear: y => -.7745 + (.5480 - y) * .152 }; // front end: the upper piece, the block with the 427, its slanted rear edge
// z of an arch's foot line at the height y: `rear` its rear end, otherwise its front end.
function footAt(end, rear, y) { const h = L.hump[end], n = h.length, list = rear ? h.slice(n >> 1) : h.slice(0, n >> 1).reverse(); let i = 1; while (i < list.length - 1 && list[i][1] > y) i++; const [a, b] = [list[i - 1], list[i]]; return a[2] + (b[2] - a[2]) * clamp((y - a[1]) / (b[1] - a[1] || 1), 0, 1); }
function stripes() {
  const doorEnd = z => z - .0035, end = doorEnd(L.doorRear(.698)[2]), foot = y => footAt('front', true, y) + .0022;
  const zs = range(60, i => FRONT.post + (end - FRONT.post) * i / 59), under = (z, more = 0) => creaseY(z) - drop(z) - more, high = creaseY(foot(.695)) - TOP, ahead = range(16, i => { const y = high - (high - FRONT.cut) * i / 15; return [foot(y), y]; });
  // the upper piece: along the crease, down the edge of the hump, back at the cut, up the post
  const start = ahead[0][0], upper = [...range(20, i => { const z = start + (FRONT.post - start) * i / 20; return [z, creaseY(z) - TOP]; }), ...zs.map(z => [z, creaseY(z) - TOP]), ...zs.slice(1).reverse().map(z => [z, under(z)]), ...bends([[zs[2], under(zs[2])], [FRONT.post, under(FRONT.post), .013], [FRONT.post, FRONT.cut]]).slice(1), ...ahead.slice().reverse().slice(0, -1)];
  const thin = .0062, off = LOW.gap + thin / 2, post = FRONT.post + off;
  // Towards the rear edge of the door the thin line closes up to the stripe, and both end as one line (photos).
  const upperLine = band([[post, FRONT.cut], ...bends([[post, FRONT.cut], [post, under(post, off), .017], [zs[4], under(zs[4], off)]]).slice(1), ...zs.slice(5).map(z => [z, under(z, off * (1 - .80 * ease((z + .45) / .85)))])], t => thin * (1 - .35 * t));
  // the lower piece: the block under the letters runs into the lower band, which ends at the rear hump
  // The rear arch grows softly out of the side, its edge shows only a little behind its foot line.
  const hump = y => footAt('rear', false, y) + .0075;
  const R = FRONT.rear, along = [[R(FRONT.block), FRONT.block], [R(LOW.top), LOW.top, .016], [hump(LOW.top), LOW.top]], lower = [...bends(along), [hump(LOW.foot), LOW.foot], ...range(14, i => { const y = LOW.foot + (FRONT.block - LOW.foot) * i / 13; return [foot(y), y]; })];
  const up = LOW.top + off, lineTop = FRONT.block - thin / 2, lowerLine = band(bends([[foot(lineTop), lineTop], [R(lineTop) + off, lineTop, .004], [R(up) + off, up, .021], [hump(up), up]]), thin);
  const footLine = band([[foot(LOW.foot - off), LOW.foot - off], [hump(LOW.foot - off), LOW.foot - off]], thin * .92);
  // the rear corner, between the hump and the bumper: it climbs a little towards the tail
  const rise = z => .4995 + (z - 1.975) * .078, edge = y => footAt('rear', true, y) + .0015;
  const piece = (a, b) => { const A = edge(a + .4995), B2 = edge(b + .4995); return [[A, rise(A) + a], [2.36, rise(2.36) + a], [2.36, rise(2.36) + b], [B2, rise(B2) + b]]; };
  // The last piece of it runs round the corner and ends behind the bumper. There the sheet looks from behind.
  const last = rise(2.312), tail = [[0, -thin], [-.0125, -.0575], [-.0575 - LOW.gap, -.0575 - LOW.gap - thin]].map(([a, b]) => [[.800, last + a], [.92, last + a], [.92, last + b], [.800, last + b]]);
  return { tail, black: [upper, upperLine, lower, lowerLine, footLine], corner: [piece(-.0125, -.0575), piece(0, -thin), piece(-.0575 - LOW.gap, -.0575 - LOW.gap - thin)], letters: { boss: [-.8255, .5735], number: [-.8235, .5215] } };
}

// ---- the handwritten name: strokes in a box of its own, letters about 1 high ----
const SCRIPT = [
  [[.30, 1.72, .10], [.42, 1.95, .13], [.40, 1.40, .17], [.18, .62, .16], [.00, .02, .10], [-.16, -.18, .06]], // stem of the R
  [[-.62, 1.42, .05], [-.30, 1.86, .09], [.30, 2.16, .13], [.98, 2.08, .16], [1.14, 1.70, .16], [.86, 1.28, .12], [.36, 1.06, .09], [.62, .86, .13], [.92, .38, .16], [1.22, .10, .12], [1.48, .26, .07]], // its bow and leg
  [[1.50, .90, .08], [1.50, .40, .14], [1.64, .10, .11], [1.92, .36, .08], [2.12, .92, .10], [2.06, .36, .14], [2.24, .12, .09], [2.46, .40, .06]], // u
  [[2.40, .36, .06], [2.86, 1.20, .09], [3.18, 2.04, .11], [2.98, 2.20, .09], [2.76, 1.40, .15], [2.52, .00, .16], [2.36, -.72, .12], [2.52, -.66, .08], [2.78, .10, .07], [3.02, .46, .06]], // f
  [[3.02, .46, .06], [3.44, 1.24, .09], [3.80, 2.16, .11], [3.60, 2.34, .09], [3.36, 1.46, .15], [3.12, .02, .16], [2.96, -.78, .12], [3.12, -.70, .08], [3.38, .08, .07], [3.66, .46, .06]], // f
  [[2.50, .98, .07], [3.04, 1.04, .10], [3.72, 1.16, .06]], // the bar through both
  [[3.66, .46, .06], [3.96, .94, .10], [3.88, .34, .14], [4.04, .12, .09], [4.26, .36, .06]], // i
  [[4.12, 1.36, .13], [4.20, 1.44, .10]],
  [[4.86, .84, .08], [4.58, .96, .10], [4.32, .52, .13], [4.42, .14, .12], [4.70, .30, .09], [4.92, .90, .11], [4.88, .34, .13], [5.04, .12, .09], [5.24, .40, .06]], // a
  [[5.24, .40, .06], [5.40, .94, .10], [5.36, .10, .14], [5.60, .72, .09], [5.86, .94, .11], [5.88, .36, .14], [6.10, .14, .11], [6.60, .44, .08], [7.10, .80, .04]] // n with a tail
].map(stroke);

function sides() {
  const { black, corner, tail, letters } = stripes();
  for (const p of tail) for (const k of [1, -1]) fill([p.map(([x, y]) => pixel('rear', [x * k, y, 0]))], STRIPE, { within: 'rear' });
  for (const area of ['left', 'right']) {
    const k = AREA[area].s, at = ([z, y]) => pixel(area, [0, y, z]), draw = (list, look) => fill(list, look, { within: area });
    for (const p of [...black, ...corner]) draw([p.map(at)], STRIPE);
    // Letters start from their middle and run to the reader's right on both sides, whichever way the car stands on the sheet.
    const write = (glyphs, [z, y], look) => { const [x, r] = at([z, y]); for (const g of glyphs) draw([g.outer, ...g.holes].map(p => p.map(([a, b]) => [x + a * k, r - b * k])), look); };
    write(T.text('BOSS', { height: .0335, bold: .86, wide: .90 }), letters.boss, INK);
    write(T.text('427', { height: .0325, bold: .92, wide: 1.02, gap: .10 }), letters.number, RED);
    // the jack place, on the sill just ahead of the rear wheel
    const [jx, jy] = at([.690, .262]), tri = [[-.021, .024], [.021, .024], [0, -.030]].map(([a, b]) => [jx + a * k, jy - b * k]); draw([tri], RED);
    write(T.text('JACK', { height: .0085, bold: .9 }), [.690, .2785], GREEN);
  }
}

// ---- bonnet ----
// Carbon cloth under lacquer: two bands over, two under, each 4 mm wide. Seen from a few metres it is plain black.
const weave = (x, y) => {
  const t = 3.4, i = Math.floor(x / t), j = Math.floor(y / t), up = ((i - j) % 4 + 4) % 4 < 2, u = (up ? x : y) / t % 1, lit = (up ? 1 : .42) * (.75 + .25 * Math.sin(Math.PI * u)), c = 7 + 10 * lit, s = 50 + 16 * lit;
  return [[c, c, c + 1], [s, s, s + 4, 236]];
};
function bonnet() {
  // Front edge, corner, long side: each a smooth line, the points of the body are only its marks.
  const marks = L.bonnetPanel, k0 = marks.findIndex(p => p[0] > .48), k1 = marks.findIndex((p, i) => i > k0 + 1 && p[0] < marks[i - 1][0]), flat = curve([...marks.slice(1, k0 + 1).reverse().map(([x, y, z]) => [-x, y, z]), ...marks.slice(0, k0 + 1)], 6).slice(6 * k0), long = curve(marks.slice(k0 + 1, k1), 4), half = [...flat, ...long, ...curve(marks.slice(k1 - 1), 6).slice(1)];
  const whole = [...half, ...half.slice(1, -1).reverse().map(([x, y, z]) => [-x, y, z])].map(([x, , z]) => [x, z]), at = ([x, z]) => pixel('hood', [x, 0, z]), k = AREA.hood.s, draw = (list, look, o) => fill(list, look, { within: 'hood', ...o });
  draw([whole.map(at)], weave);
  // A thin black line runs round the panel, a finger's width of green between them.
  const front = [...flat, ...long], n = front.length, line = front.map(([x, , z], i) => {
    const a = front[Math.max(0, i - 1)], b = front[Math.min(n - 1, i + 1)], d = [b[0] - a[0], b[2] - a[2]], l = Math.hypot(...d); return [x + d[1] / l * .0098, z - d[0] / l * .0098]; });
  const round = [...line.slice().reverse().map(([x, z]) => [-x, z]), ...line.slice(1)]; draw([band(round, .0032).map(at)], STRIPE);
  // The red stripe on the car's left narrows with the panel towards the nose. A fine dark line runs just inside each of its edges.
  const mid = z => .4425 + (z + .6) * .0415, wide = z => .0600 + (z + .6) * .0028, from = -2.200, to = -.60, zs = range(24, i => from + (to - from) * i / 23), side = (s, k2) => zs.map(z => [mid(z) + s * (wide(z) - k2), z]);
  draw([[...side(-1, 0), ...side(1, 0).reverse()].map(at)], RED);
  for (const s of [-1, 1]) draw([band(side(s, .0075), .0018).map(at)], [[84, 12, 14], RED[1]], { strength: .85 });
  // The name lies across the front end of the stripe: red on black, with a dark rim that keeps it readable on the red.
  const box = .0335, [x0, y0] = at([.268, -2.1965]), pen = ([a, b]) => [x0 + (a + b * .20) * box * k * .94, y0 - (b - a * .035) * box * k];
  const strokes = SCRIPT.map(f => more => f(more).map(p => p.map(pen)).map(p => area2(p) < 0 ? p.reverse() : p));
  for (const f of strokes) draw(f(.085), INK); for (const f of strokes) draw(f(.012), [[184, 20, 24], RED[1]]);
}

// ---- nose and tail: the marks for the tow rings ----
function marks() {
  const put = (area, tri, words) => {
    const at = ([x, y]) => pixel(area, [x, y, 0]), k = AREA[area].s; fill([tri.map(at)], RED, { within: area });
    for (const [word, x, y, height, wide] of words) { const [c, r] = at([x, y]); for (const g of T.text(word, { height, wide, bold: .8 })) fill([g.outer, ...g.holes].map(p => p.map(([a, b]) => [c + a * k, r - b * k])), GREEN, { within: area }); }
  };
  put('front', [[.3935, .197], [.4150, .1300], [.3665, .1300]], [['T', .3935, .1715, .0098, 1], ['O', .3930, .1563, .0104, 1.05], ['W', .3920, .1405, .0108, 1.05]]);
  put('rear', [[-.405, .3660], [-.327, .3820], [-.334, .3665], [-.327, .3510]], [['TOW', -.3575, .3665, .0105, 1]]);
}

// ---- gaps and edges ----
// Every gap is GAP wide and its edges turn inwards, so they lie on the same pixels as the gap itself. Dark there, and a breath of shadow beside it.
function gaps() {
  const s = AREA.left.s, both = f => { for (const area of ['left', 'right']) f(p => pixel(area, p)); };
  const r = (n, a, b, f) => range(n, i => f(a + (b - a) * i / (n - 1))), low = L.doorLow, c = .035, zf = L.doorFront(low + c)[2], zr = L.doorRear(low + c)[2];
  const door = [...r(60, .885, low + c, y => L.doorFront(y)), ...bends([[zf, low + c], [zf, low, .0352], [zr, low, .0352], [zr, low + c]]).slice(1, -1).map(([z, y]) => [0, y, z]), ...r(60, low + c, .885, y => L.doorRear(y))];
  both(at => { measure(door.map(at), 6); measure(r(40, .412, .664, L.seam).map(at), 6); });
  for (const k of [1, -1]) {
    measure(r(90, -2.30, -.63, z => { const p = L.bonnetGap(z); return [p[0] * k, p[1], p[2]]; }).map(p => pixel('hood', p)), 6);
    measure(r(30, 1.862, 2.32, z => [L.bootGap * k, 0, z]).map(p => pixel('top', p)), 5);
  }
  shade(d => .42 + .58 * ease((d - .9) / 3.4));
  // On top the fender lies nearly flat, and one pixel of the side view is a long way there: only a hair.
  both(at => measure(r(40, .545, .845, x => { const z = L.seamTop(x)[2]; return [x, B.high(z, B.highX(z, x))[1], z]; }).map(at), 3));
  shade(d => .60 + .40 * ease((d - .3) / 1.1));
  // Where a hump leaves the body with a sharp edge, and at the turned lips, a faint shadow.
  both(at => { for (const end of ['front', 'rear']) { const h = L.hump[end], w = B.HUMP[end]; let run = []; h.forEach((p, i) => { if (w[i].sharp > .6) run.push(at(p)); else { if (run.length > 1) measure(run, 9); run = []; } }); if (run.length > 1) measure(run, 9); } });
  shade(d => .80 + .20 * ease(d / (.0095 * s)));
}

function texture() {
  diff = Buffer.alloc(N * N * 4); spec = Buffer.alloc(N * N * 4); near = new Map();
  diff.fill(Buffer.from([...GREEN[0], 255])); spec.fill(Buffer.from(GREEN[1]));
  const k = AREA.black; fill([[[k.x, k.y], [k.x + k.w, k.y], [k.x + k.w, k.y + k.h], [k.x, k.y + k.h]]], BLACK);
  bonnet(); sides(); marks(); gaps();
  const out = { diff: { w: N, h: N, px: diff }, spec: { w: N, h: N, px: spec } }; diff = spec = near = null; return out;
}
module.exports = { texture, GREEN, BLACK, RED, STRIPE };
