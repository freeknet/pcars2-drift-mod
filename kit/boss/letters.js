// Outlines of the running horse and of letters for the Boss 427: badge, cap and plate as real metal, lettering in the paint.
// Every outline lies flat in [across, up] as the reader sees it, in metres when you give the size in metres.
//
//   horse({ width, detail, flip }) -> [glyph]         runs to the reader's left, as on the car; its middle at 0,0; .48 as high as wide
//   text('BOSS 427', { height, detail, ... })         -> [glyph, ...], the whole line centred on 0,0 (`from: 'left'` starts it at 0)
//        bold .5 .. 1.6 (line weight), wide .6 .. 1.6, gap (space between letters in parts of the height)
//   badge({ height }) -> { frame, inner, red, white, blue, horse }   the upright grille badge, each a [glyph]
//   Detail near, mid, far sets how many corners a bend gets.
//
// A glyph is { outer: [[x, y], ...] anticlockwise, holes: [[...], ...] clockwise }.
//   solid(glyphs, depth, { bevel, back, place }) -> Shape of shapes.js: raised letters, foot at w 0, face at w `depth`
//        (place takes [x, y, w]; frame() and move() of shapes.js fit). Without `back` the foot is open: it stands on something.
//   cutFlat(outer, holes) -> { points, triangles }    size(glyphs) -> { x0, y0, x1, y1 }
//   Seen from outside, "across" has to run to the reader's right: on the nose that is +x, on the tail -x.
//   Example, red horse on the cap in the tail:
//     solid(horse({ width: .062 }), .002, { bevel: .0005, place: frame([0, y, z], [-1, 0, 0], [0, 1, 0], [0, 0, 1]) })
'use strict';
const S = require('../delorean/textures/shapes');
const { Shape } = S;
const STEPS = { near: 4, mid: 2, far: 1 };

// ---- the horse, traced from the owner's grille badge; 1000 wide, "!" is a sharp corner ----
const HORSE = `-397,242! -386,196 -361,180 -311,193 -259,193 -201,190 -155,172 -118,152 -67,169 -4,191 48,198 100,178 149,139 186,116
211,135 222,178 245,215 289,226 358,213 419,215 462,228 498,228! 500,181 474,139 427,115 373,112 325,121 295,118 272,86 232,71
187,74 164,37 136,-8 96,-49 44,-93 0,-128 -24,-163 -23,-203 -10,-238! -53,-242! -67,-209 -67,-175 -96,-190 -126,-205 -150,-222 -168,-240!
-209,-229! -189,-204 -146,-181 -106,-153 -68,-114 -38,-69 -29,-27 -44,-2 -81,-18 -131,-25 -177,-22 -200,-44 -211,-88 -225,-111 -203,-133
-173,-149! -193,-178! -240,-159 -280,-140 -292,-115 -272,-84 -255,-47 -261,2 -268,39 -297,68 -332,83 -365,75 -394,46 -420,7 -438,-27
-462,-43 -485,-33 -500,-9 -494,15 -468,41 -452,82 -444,126 -420,159 -410,187`.trim().split(/\s+/).map(t => [...t.replace('!', '').split(',').map(v => v / 1000), t.endsWith('!')]);
const FEW = [0, 2, 5, 7, 10, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31, 33, 35, 36, 38, 39, 41, 45, 46, 48, 50, 52, 53, 56, 58, 60, 61, 62, 64, 66, 68, 70, 71, 73, 75, 77, 78, 80, 82];
const area2 = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0);
const turned = (p, left) => area2(p) > 0 === left ? p : p.slice().reverse();
// A smooth closed line through points; "sharp" points stay corners.
function bend(p, steps) {
  const n = p.length, out = [], gap = (a, b) => Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1])) || 1e-6;
  for (let i = 0; i < n; i++) {
    const b = p[i], c = p[(i + 1) % n], a = b[2] ? b.map((v, k) => k < 2 ? 2 * v - c[k] : v) : p[(i + n - 1) % n], d = c[2] ? c.map((v, k) => k < 2 ? 2 * v - b[k] : v) : p[(i + 2) % n];
    const t0 = 0, t1 = t0 + gap(a, b), t2 = t1 + gap(b, c), t3 = t2 + gap(c, d);
    for (let s = 0; s < steps; s++) {
      const t = t1 + (t2 - t1) * s / steps, mix = (P, Q, s0, s1) => [0, 1].map(k => (P[k] * (s1 - t) + Q[k] * (t - s0)) / (s1 - s0));
      const A = mix(a, b, t0, t1), B = mix(b, c, t1, t2), C = mix(c, d, t2, t3); out.push(mix(mix(A, B, t0, t2), mix(B, C, t1, t3), t1, t2));
    }
  }
  return out;
}
function horse({ width = 1, detail = 'near', flip = false } = {}) {
  const p = detail === 'far' ? FEW.map(i => HORSE[i]) : HORSE, o = bend(p, detail === 'near' ? 3 : 1).map(([x, y]) => [(flip ? -x : x) * width, y * width]);
  return [{ outer: turned(o, true), holes: [] }];
}

// ---- letters: each a clean outline of its own, drawn for a stem `s` and a bar `b`; capitals are 1 high ----
// A corner is [x, y, radius]. R is the outer rounding, r the one of the holes.
const box = (x0, y0, x1, y1, ...r) => [[x0, y0, r[0]], [x1, y0, r[1] ?? r[0]], [x1, y1, r[2] ?? r[0]], [x0, y1, r[3] ?? r[0]]];
const GLYPH = {
  A: (W, s, b, R, r) => [[[0, 0], [s, 0], [s, .26], [W - s, .26], [W - s, 0], [W, 0], [W, 1, R], [0, 1, R]], box(s, .26 + b, W - s, 1 - b, 0, 0, r, r)],
  B: (W, s, b, R, r) => [[[0, 0], [W, 0, R], [W, .51, R * .6], [W - s * .34, .53, 0], [W - s * .14, .56, R * .4], [W - s * .14, 1, R], [0, 1]], box(s, b, W - s, .5 - b * .38, 0, r, r, 0), box(s, .5 + b * .62, W - s * 1.14, 1 - b, 0, r, r, 0)],
  C: (W, s, b, R, r) => [[[0, 0, R], [W, 0, R], [W, .34], [W - s, .34], [W - s, b, r], [s, b, r], [s, 1 - b, r], [W - s, 1 - b, r], [W - s, .66], [W, .66], [W, 1, R], [0, 1, R]]],
  D: (W, s, b, R, r) => [[[0, 0], [W, 0, R], [W, 1, R], [0, 1]], box(s, b, W - s, 1 - b, 0, r, r, 0)],
  E: (W, s, b) => [[[0, 0], [W, 0], [W, b], [s, b], [s, .5 - b / 2], [W * .9, .5 - b / 2], [W * .9, .5 + b / 2], [s, .5 + b / 2], [s, 1 - b], [W, 1 - b], [W, 1], [0, 1]]],
  F: (W, s, b) => [[[0, 0], [s, 0], [s, .48 - b / 2], [W * .9, .48 - b / 2], [W * .9, .48 + b / 2], [s, .48 + b / 2], [s, 1 - b], [W, 1 - b], [W, 1], [0, 1]]],
  G: (W, s, b, R, r) => [[[0, 0, R], [W, 0, R], [W, .56], [W * .52, .56], [W * .52, .56 - b], [W - s, .56 - b], [W - s, b, r], [s, b, r], [s, 1 - b, r], [W - s, 1 - b, r], [W - s, .72], [W, .72], [W, 1, R], [0, 1, R]]],
  H: (W, s, b) => [[[0, 0], [s, 0], [s, .5 - b / 2], [W - s, .5 - b / 2], [W - s, 0], [W, 0], [W, 1], [W - s, 1], [W - s, .5 + b / 2], [s, .5 + b / 2], [s, 1], [0, 1]]],
  I: (W, s) => [box(0, 0, s, 1, 0)],
  J: (W, s, b, R, r) => [[[0, 0, R], [W, 0, R], [W, 1], [W - s, 1], [W - s, b, r], [s, b, r], [s, .32], [0, .32]]],
  K: (W, s) => [[[0, 0], [s, 0], [s, .27], [s + (W - 2.2 * s) * .3, .40], [W - s * 1.2, 0], [W, 0], [s * 1.15 + (W - s) * .42, .55], [W, 1], [W - s * 1.2, 1], [s, .50], [s, 1], [0, 1]]],
  L: (W, s, b) => [[[0, 0], [W, 0], [W, b], [s, b], [s, 1], [0, 1]]],
  M: (W, s) => [[[0, 0], [s, 0], [s, .56], [W / 2 - s * .28, .16], [W / 2 + s * .28, .16], [W - s, .56], [W - s, 0], [W, 0], [W, 1], [W - s * 1.05, 1], [W / 2, .50], [s * 1.05, 1], [0, 1]]],
  N: (W, s) => [[[0, 0], [s, 0], [s, .62], [W - s * 1.1, 0], [W, 0], [W, 1], [W - s, 1], [W - s, .38], [s * 1.1, 1], [0, 1]]],
  O: (W, s, b, R, r) => [box(0, 0, W, 1, R), box(s, b, W - s, 1 - b, r)],
  P: (W, s, b, R, r) => [[[0, 0], [s, 0], [s, .36], [W, .36, R], [W, 1, R], [0, 1]], box(s, .36 + b, W - s, 1 - b, 0, r, r, 0)],
  Q: (W, s, b, R, r) => [[[0, 0, R], [W * .58, 0], [W * .72, -.12], [W, -.12], [W * .92, 0], [W, .08, R * .5], [W, 1, R], [0, 1, R]], box(s, b, W - s, 1 - b, r)],
  R: (W, s, b, R, r) => [[[0, 0], [s, 0], [s, .38], [W * .42, .38], [W - s * 1.05, 0], [W, 0], [W - s * .55, .40], [W, .46, R * .5], [W, 1, R], [0, 1]], box(s, .38 + b * .95, W - s, 1 - b, 0, r, r, 0)],
  S: (W, s, b, R, r) => [[[0, 0, R], [W, 0, R], [W, .5 + b / 2, R], [s, .5 + b / 2, r], [s, 1 - b, r], [W - s, 1 - b, r], [W - s, .70], [W, .70], [W, 1, R], [0, 1, R], [0, .5 - b / 2, R], [W - s, .5 - b / 2, r], [W - s, b, r], [s, b, r], [s, .30], [0, .30]]],
  T: (W, s, b) => [[[W / 2 - s / 2, 0], [W / 2 + s / 2, 0], [W / 2 + s / 2, 1 - b], [W, 1 - b], [W, 1], [0, 1], [0, 1 - b], [W / 2 - s / 2, 1 - b]]],
  U: (W, s, b, R, r) => [[[0, 0, R], [W, 0, R], [W, 1], [W - s, 1], [W - s, b, r], [s, b, r], [s, 1], [0, 1]]],
  V: (W, s) => [[[W / 2 - s * .52, 0], [W / 2 + s * .52, 0], [W, 1], [W - s * 1.05, 1], [W / 2, .30], [s * 1.05, 1], [0, 1]]],
  W: (W, s) => [[[W * .16, 0], [W * .16 + s, 0], [W / 2, .52], [W * .84 - s, 0], [W * .84, 0], [W, 1], [W - s, 1], [W * .80 - s * .35, .36], [W / 2 + s * .4, .86], [W / 2 - s * .4, .86], [W * .20 + s * .35, .36], [s, 1], [0, 1]]],
  X: (W, s) => [[[0, 0], [s * 1.1, 0], [W / 2, .36], [W - s * 1.1, 0], [W, 0], [W / 2 + s * .6, .5], [W, 1], [W - s * 1.1, 1], [W / 2, .64], [s * 1.1, 1], [0, 1], [W / 2 - s * .6, .5]]],
  Y: (W, s) => [[[W / 2 - s / 2, 0], [W / 2 + s / 2, 0], [W / 2 + s / 2, .40], [W, 1], [W - s * 1.1, 1], [W / 2, .60], [s * 1.1, 1], [0, 1], [W / 2 - s / 2, .40]]],
  Z: (W, s, b) => [[[0, 0], [W, 0], [W, b], [s * 1.25, b], [W, 1 - b], [W, 1], [0, 1], [0, 1 - b], [W - s * 1.25, 1 - b], [0, b]]],
  0: (W, s, b, R, r) => [box(0, 0, W, 1, R), box(s, b, W - s, 1 - b, r)],
  1: (W, s, b) => [[[W - s, 0], [W, 0], [W, 1], [W - s * .9, 1], [0, .80], [0, .80 - b * .9], [W - s, .84]]],
  2: (W, s, b, R, r) => [[[0, 0], [W, 0], [W, b], [s, b], [s, .5 - b / 2, r], [W, .5 - b / 2, R], [W, 1, R], [0, 1, R], [0, .70], [s, .70], [s, 1 - b, r], [W - s, 1 - b, r], [W - s, .5 + b / 2, r], [0, .5 + b / 2, R]]],
  3: (W, s, b, R, r) => [[[0, 0, R], [W, 0, R], [W, .47, R * .6], [W - s * .2, .5], [W, .53, R * .6], [W, 1, R], [0, 1, R], [0, .72], [s, .72], [s, 1 - b, r], [W - s, 1 - b, r], [W - s, .5 + b / 2, r], [W * .34, .5 + b / 2], [W * .34, .5 - b / 2], [W - s, .5 - b / 2, r], [W - s, b, r], [s, b, r], [s, .28], [0, .28]]],
  4: (W, s, b) => [[[W * .84 - s, 0], [W * .84, 0], [W * .84, .20], [W, .20], [W, .20 + b], [W * .84, .20 + b], [W * .84, 1], [W * .84 - s * 1.15, 1], [0, .20 + b * 1.05], [0, .20], [W * .84 - s, .20]], [[s * .95, .20 + b], [W * .84 - s, .20 + b], [W * .84 - s, .80]]],
  5: (W, s, b, R, r) => [[[0, 0, R], [W, 0, R], [W, .62, R], [s, .62], [s, 1 - b], [W, 1 - b], [W, 1], [0, 1], [0, .62 - b], [W - s, .62 - b, r], [W - s, b, r], [s, b, r], [s, .26], [0, .26]]],
  6: (W, s, b, R, r) => [[[0, 0, R], [W, 0, R], [W, .5 + b / 2, R], [s, .5 + b / 2], [s, 1 - b, r], [W - s, 1 - b, r], [W - s, .74], [W, .74], [W, 1, R], [0, 1, R]], box(s, b, W - s, .5 - b / 2, r)],
  7: (W, s, b) => [[[W * .18, 0], [W * .18 + s * 1.12, 0], [W, 1 - b * .92], [W, 1], [0, 1], [0, 1 - b], [W - s * 1.12, 1 - b]]],
  8: (W, s, b, R, r) => [[[0, 0, R], [W, 0, R], [W, .47, R * .6], [W - s * .2, .5], [W, .53, R * .6], [W, 1, R], [0, 1, R], [0, .53, R * .6], [s * .2, .5], [0, .47, R * .6]], box(s, b, W - s, .5 - b * .4, r), box(s, .5 + b * .4, W - s, 1 - b, r)],
  9: (W, s, b, R, r) => [[[0, 0, R], [W, 0, R], [W, 1, R], [0, 1, R], [0, .5 - b / 2, R], [W - s, .5 - b / 2], [W - s, b, r], [s, b, r], [s, .26], [0, .26]], box(s, .5 + b / 2, W - s, 1 - b, r)],
  '-': (W, s, b) => [box(0, .5 - b / 2, W, .5 + b / 2, 0)], '.': (W, s, b) => [box(0, 0, s, b, 0)], '/': (W, s) => [[[0, 0], [s, 0], [W, 1], [W - s, 1]]],
  ':': (W, s, b) => [box(0, .18, s, .18 + b, 0), box(0, .64, s, .64 + b, 0)], '+': (W, s, b) => [[[W / 2 - s / 2, .18], [W / 2 + s / 2, .18], [W / 2 + s / 2, .5 - b / 2], [W, .5 - b / 2], [W, .5 + b / 2], [W / 2 + s / 2, .5 + b / 2], [W / 2 + s / 2, .82], [W / 2 - s / 2, .82], [W / 2 - s / 2, .5 + b / 2], [0, .5 + b / 2], [0, .5 - b / 2], [W / 2 - s / 2, .5 - b / 2]]]
};
const WIDTH = { I: 0, 1: .46, M: 1.02, W: 1.12, E: .66, F: .64, L: .62, J: .66, T: .74, 4: .80, 7: .72, V: .82, X: .82, Y: .82, K: .80, '-': .4, '.': 0, ':': 0, '/': .5, '+': .6 };
// Corners of a glyph turned into bends.
function rounded(p, steps) {
  const q = p.filter((a, i) => { const b = p[(i + 1) % p.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-6; });
  return q.flatMap(([x, y, r], i) => {
    if (!r || r < 1e-4) return [[x, y]];
    const n = q.length, cut = b => { const l = Math.hypot(b[0] - x, b[1] - y), k = Math.min(r, l * (b[2] ? r / (r + b[2]) : .96)) / l; return [x + (b[0] - x) * k, y + (b[1] - y) * k]; };
    const a = cut(q[(i + n - 1) % n]), b = cut(q[(i + 1) % n]), k = Math.SQRT1_2;
    return S.range(steps + 1, j => { const t = j / steps, u = 1 - t, w = u * u + 2 * u * t * k + t * t; return [0, 1].map(c => (u * u * a[c] + 2 * u * t * k * [x, y][c] + t * t * b[c]) / w); });
  }).filter((a, i, all) => { const b = all[(i + 1) % all.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-6; });
}
function text(words, { height = 1, detail = 'near', bold = 1, wide = 1, gap = .13, space = .42, from = 'middle', round = 1 } = {}) {
  const s = .235 * bold, b = .195 * bold, R = .16 * round, r = Math.max(0, R - .11), out = []; let x = 0;
  for (const c of String(words).toUpperCase()) {
    if (c === ' ') { x += space * wide; continue; }
    const make = GLYPH[c] || GLYPH['-'], w = WIDTH[c] ?? .76, W = w ? Math.max(w * wide, s * 1.9) : s;
    const parts = make(W, s, b, R, r).map(p => rounded(p, STEPS[detail] || 4).map(([a, y]) => [(a + x) * height, (y - .5) * height]));
    // A second outline that does not lie in the first one is a piece of its own, like the dots of a colon.
    if (c === ':') out.push(...parts.map(p => ({ outer: turned(p, true), holes: [] }))); else out.push({ char: c, outer: turned(parts[0], true), holes: parts.slice(1).map(p => turned(p, false)) });
    x += W + gap;
  }
  const back = from === 'left' ? 0 : (x - gap) * height / 2; for (const g of out) for (const p of [g.outer, ...g.holes]) for (const q of p) q[0] -= back;
  return out;
}
const size = glyphs => { const p = glyphs.flatMap(g => g.outer), x = p.map(q => q[0]), y = p.map(q => q[1]); return { x0: Math.min(...x), y0: Math.min(...y), x1: Math.max(...x), y1: Math.max(...y) }; };

// The badge in the grille: an upright frame .42 as wide as high, three bars in it, the horse across.
function badge({ height = 1, detail = 'near' } = {}) {
  const h = height, plate = (w, t, x = 0) => ({ outer: [[x - w / 2, -t / 2], [x + w / 2, -t / 2], [x + w / 2, t / 2], [x - w / 2, t / 2]].map(p => p.map(v => v * h)), holes: [] });
  const ring = (w, t, k) => { const g = plate(w, t); g.holes = [plate(w - 2 * k, t - 2 * k).outer.slice().reverse()]; return [g]; };
  return { frame: ring(.33, 1, .035), inner: ring(.225, .80, .018), red: [plate(.045, .70, -.056)], white: [plate(.060, .70, 0)], blue: [plate(.045, .70, .056)], horse: horse({ width: .60 * h, detail }) };
}

// ---- flat faces and solids ----
const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
// Triangles of an outline with holes. Every hole is joined to the outline by a cut without width, then ears are taken off.
function cutFlat(outer, holes = []) {
  const points = outer.slice(); let ring = outer.map((_, i) => i);
  const crossing = (a, b, c, d) => !same(a, c) && !same(a, d) && !same(b, c) && !same(b, d) && side(a, b, c) * side(a, b, d) <= 0 && side(c, d, a) * side(c, d, b) <= 0;
  const lists = [outer, ...holes];
  for (const hole of holes.slice().sort((a, b) => Math.max(...b.map(p => p[0])) - Math.max(...a.map(p => p[0])))) {
    const base = points.length; points.push(...hole); let best = null;
    ring.forEach((o, i) => hole.forEach((h, j) => {
      const p = points[o], d = Math.hypot(p[0] - h[0], p[1] - h[1]); if (best && d >= best.d) return;
      const a = points[ring[(i + ring.length - 1) % ring.length]], c = points[ring[(i + 1) % ring.length]], open = side(a, p, c) >= 0 ? side(a, p, h) > 0 && side(p, c, h) > 0 : side(a, p, h) > 0 || side(p, c, h) > 0;
      if (!open || lists.some(l => l.some((q, k) => crossing(p, h, q, l[(k + 1) % l.length])))) return; best = { d, i, j };
    }));
    if (!best) throw new Error('letters: a hole does not lie in its outline');
    const loop = hole.map((_, k) => base + (best.j + k) % hole.length); ring = [...ring.slice(0, best.i + 1), ...loop, loop[0], ...ring.slice(best.i)];
  }
  const triangles = [], P = i => points[i];
  // A corner on the straight line between its neighbours gives no triangle. It splits the one on the other side of that line, or the mesh would have a crack there.
  const split = (a, m, b) => { const i = triangles.findIndex(t => [0, 1, 2].some(k => t[k] === b && t[(k + 1) % 3] === a || t[k] === a && t[(k + 1) % 3] === b)); if (i < 0) return; const t = triangles[i], o = t.find(q => q !== a && q !== b), k = t.indexOf(o), p = t[(k + 1) % 3], q = t[(k + 2) % 3]; triangles.splice(i, 1, [o, p, m], [o, m, q]); };
  while (ring.length > 3) {
    let pick = -1, score = -Infinity; const n = ring.length;
    for (let i = 0; i < n; i++) {
      const a = P(ring[(i + n - 1) % n]), b = P(ring[i]), c = P(ring[(i + 1) % n]), k = side(a, b, c); if (k <= 1e-16) continue;
      if (ring.some(q => { const p = P(q); return !same(p, a) && !same(p, b) && !same(p, c) && side(a, b, p) >= 0 && side(b, c, p) >= 0 && side(c, a, p) >= 0; })) continue;
      const l = Math.max(Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(c[0] - b[0], c[1] - b[1]), Math.hypot(a[0] - c[0], a[1] - c[1])), q = k / (l * l); if (q > score) { score = q; pick = i; }
    }
    if (pick < 0) { // only corners on a straight line are left
      pick = ring.findIndex((q, i) => Math.abs(side(P(ring[(i + n - 1) % n]), P(q), P(ring[(i + 1) % n]))) <= 1e-16); if (pick < 0) throw new Error('letters: outline crosses itself'); split(ring[(pick + n - 1) % n], ring[pick], ring[(pick + 1) % n]); ring.splice(pick, 1); continue;
    }
    triangles.push([ring[(pick + n - 1) % n], ring[pick], ring[(pick + 1) % n]]); ring.splice(pick, 1);
  }
  if (Math.abs(side(P(ring[0]), P(ring[1]), P(ring[2]))) > 1e-14) triangles.push(ring);
  else { const l = (i, j) => Math.hypot(P(ring[i])[0] - P(ring[j])[0], P(ring[i])[1] - P(ring[j])[1]), e = [l(1, 2), l(2, 0), l(0, 1)], m = e.indexOf(Math.max(...e)); split(ring[(m + 2) % 3], ring[m], ring[(m + 1) % 3]); }
  return { points, triangles };
}
// The outline moved into the material by d.
function inward(p, d) {
  const n = p.length; return p.map((q, i) => {
    const a = p[(i + n - 1) % n], b = p[(i + 1) % n], u = [q[0] - a[0], q[1] - a[1]], v = [b[0] - q[0], b[1] - q[1]], lu = Math.hypot(...u), lv = Math.hypot(...v);
    const m = [-u[1] / lu - v[1] / lv, u[0] / lu + v[0] / lv], k = 2 / Math.max(.8, m[0] ** 2 + m[1] ** 2); return [q[0] + m[0] * d * k, q[1] + m[1] * d * k];
  });
}
function solid(glyphs, depth, { bevel = 0, back = false, place = p => p } = {}) {
  const shape = new Shape(), at = (p, w) => place([p[0], p[1], w]), O = place([0, 0, 0]), [X, Y, W] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(e => S.sub(place(e), O)), ok = S.dot(S.cross(X, Y), W) > 0;
  const tri = (a, b, c) => ok ? shape.tri(a, b, c) : shape.tri(a, c, b);
  for (const g of glyphs) {
    const lines = [g.outer, ...g.holes], tops = bevel ? lines.map(l => inward(l, bevel)) : lines, rows = l => bevel ? [[lines[l], 0], [lines[l], depth - bevel], [tops[l], depth]] : [[lines[l], 0], [lines[l], depth]];
    lines.forEach((l, k) => { const r = rows(k); for (let j = 0; j + 1 < r.length; j++) l.forEach((_, i) => { const n = (i + 1) % l.length, [a, wa] = r[j], [b, wb] = r[j + 1]; tri(at(a[i], wa), at(a[n], wa), at(b[n], wb)); tri(at(a[i], wa), at(b[n], wb), at(b[i], wb)); }); });
    // The triangles come from the untouched outline, so a narrow bevel cannot make two edges cross.
    const { triangles } = cutFlat(g.outer, g.holes), top = tops.flat(), foot = lines.flat();
    for (const [a, b, c] of triangles) { tri(at(top[a], depth), at(top[b], depth), at(top[c], depth)); if (back) tri(at(foot[a], 0), at(foot[c], 0), at(foot[b], 0)); }
  }
  return shape;
}
module.exports = { horse, text, badge, solid, cutFlat, size, HORSE };
