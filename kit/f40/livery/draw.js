// Drawing for the livery sheets: smooth polygons, thick lines and our own block letters. Everything ends up as polygons.
'use strict';

// A picture with float RGB (0..255) and a gloss value (0..255), both the size of the sheet. With k = 2 it has twice as many pixels each way, and the same
// shapes are drawn anew on it: places are always given in pixels of the plain sheet, so no design has to know how large the picture is.
function canvas(w, h, colour, gloss = 255, k = 1) {
  w *= k; h *= k; const im = { w, h, k, rgb: new Float32Array(w * h * 3), gloss: new Float32Array(w * h).fill(gloss) };
  for (let i = 0; i < w * h; i++) im.rgb.set(colour, i * 3);
  return im;
}

// How much of each pixel lies inside the rings (overlaps count once). Five lines per pixel, exact along the line.
const LINES = 5;
function cover(w, h, rings) {
  let y0 = h, y1 = 0, x0 = w, x1 = 0; const edges = [];
  for (const r of rings) r.forEach((a, i) => {
    const b = r[(i + 1) % r.length]; y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]); x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]);
    if (a[1] !== b[1]) edges.push(a[1] < b[1] ? [a[1], b[1], a[0], (b[0] - a[0]) / (b[1] - a[1]), 1] : [b[1], a[1], b[0], (a[0] - b[0]) / (a[1] - b[1]), -1]);
  });
  y0 = Math.max(0, Math.floor(y0)); y1 = Math.min(h, Math.ceil(y1)); x0 = Math.max(0, Math.floor(x0)); x1 = Math.min(w, Math.ceil(x1));
  if (y1 <= y0 || x1 <= x0) return { x0: 0, y0: 0, w: 0, h: 0, a: new Float32Array(0) };
  const cw = x1 - x0, a = new Float32Array(cw * (y1 - y0)); edges.sort((p, q) => p[0] - q[0]);
  let live = [], next = 0;
  for (let s = 0; s < (y1 - y0) * LINES; s++) {
    const y = y0 + (s + .5) / LINES; while (next < edges.length && edges[next][0] <= y) live.push(edges[next++]); live = live.filter(e => e[1] > y);
    const hits = live.map(e => [e[2] + (y - e[0]) * e[3], e[4]]).sort((p, q) => p[0] - q[0]), row = Math.floor(s / LINES) * cw;
    for (let i = 0, n = 0, from = 0; i < hits.length; i++) {
      const was = n; n += hits[i][1]; if (!was) { from = hits[i][0]; continue; } if (n) continue;
      const l = Math.max(0, from - x0), r = Math.min(cw, hits[i][0] - x0); if (r <= l) continue;
      const L = Math.floor(l), R = Math.min(cw - 1, Math.floor(r));
      if (L === R) a[row + L] += (r - l) / LINES; else { a[row + L] += (L + 1 - l) / LINES; for (let x = L + 1; x < R; x++) a[row + x] += 1 / LINES; a[row + R] += (r - R) / LINES; }
    }
  }
  return { x0, y0, w: cw, h: y1 - y0, a };
}
// Paints rings of sheet pixels. colour or gloss may be null to leave that layer alone. clip = [x0, y0, x1, y1], in sheet pixels too.
// A livery with metal in its paint has a third layer, im.sticker: 0 where the base colour lies open, 1 where something else is painted over it.
function fill(im, rings, colour, { gloss = null, alpha = 1, clip = [0, 0, im.w, im.h] } = {}) {
  if (im.k > 1) { rings = rings.map(r => r.map(p => p.map(v => v * im.k))); clip = clip.map(v => v * im.k); }
  const over = colour && im.sticker && (colour.every((v, k) => v === im.base.colour[k]) ? 0 : 1);
  const c = cover(im.w, im.h, rings);
  for (let y = Math.max(0, Math.ceil(clip[1]) - c.y0); y < Math.min(c.h, Math.floor(clip[3]) - c.y0); y++) for (let x = Math.max(0, Math.ceil(clip[0]) - c.x0); x < Math.min(c.w, Math.floor(clip[2]) - c.x0); x++) {
    const a = Math.min(1, c.a[y * c.w + x]) * alpha; if (a <= 0) continue; const i = (c.y0 + y) * im.w + c.x0 + x;
    if (colour) for (let k = 0; k < 3; k++) im.rgb[3 * i + k] += (colour[k] - im.rgb[3 * i + k]) * a;
    if (gloss !== null) im.gloss[i] += (gloss - im.gloss[i]) * a;
    if (colour && im.sticker) im.sticker[i] += (over - im.sticker[i]) * a;
  }
}

// ---- lines as polygons: sharp corners, square ends ---------------------------------------------------------------------
function band(pts, width, closed = false) {
  const r = width / 2, n = pts.length, dir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const left = [], right = [];
  for (let i = 0; i < n; i++) {
    const a = closed || i ? dir(pts[(i + n - 1) % n], pts[i]) : null, b = closed || i < n - 1 ? dir(pts[i], pts[(i + 1) % n]) : null, d = a || b, e = b || a;
    const m = [-(d[1] + e[1]) / 2, (d[0] + e[0]) / 2], q = r / Math.max(.2, m[0] * m[0] + m[1] * m[1]), o = a ? (b ? 0 : r) : -r, p = [pts[i][0] + d[0] * o, pts[i][1] + d[1] * o];
    left.push([p[0] + m[0] * q, p[1] + m[1] * q]); right.push([p[0] - m[0] * q, p[1] - m[1] * q]);
  }
  return closed ? [left, right.reverse()] : [[...left, ...right.reverse()]];
}

// Our own letters: thick lines on a grid 4 wide and 6 high with cut corners. A space separates lines, "o" closes one. Letters with slopes are lists of points instead.
const FONT = {
  A: '00,05,16,36,45,40 02.5,42.5', B: '00,06,36,45,44,33,42,41,30o 03,33', C: '46,16,05,01,10,40', D: '00,06,36,45,41,30o', E: '46,06,00,40 03,3.43', F: '46,06,00 03,3.23',
  G: '46,16,05,01,10,40,42.8,2.42.8', H: '00,06 40,46 03,43', I: '00,06', J: '46,41,30,10,01', K: [[[0, 0], [0, 6]], [[5.5, 7.5], [1.3, 3], [5.5, -1.5]]], L: '06,00,40', M: '00,06,56,65,60 36,32', N: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[-.9, 7.35], [4.9, -1.35]]],
  O: '10,01,05,16,36,45,41,30o', P: '00,06,36,45,43.6,32.6,02.6', R: '00,06,36,45,43.8,32.8,02.8 32.8,41.8,40', S: '46,16,05,04,13,33,42,41,30,00', T: '06,46 26,20', U: '06,01,10,30,41,46', V: [[[-.5, 7.5], [2, 0], [4.5, 7.5]]],
  W: '06,01,10,50,61,66 30,34', X: [[[-.75, 7.5], [4.75, -1.5]], [[4.75, 7.5], [-.75, -1.5]]], Y: '06,03.6,12.6,32.6,43.6,46 22.6,20', Z: [[[0, 6], [4, 6]], [[0, 0], [4, 0]], [[4.67, 7], [-.67, -1]]],
  0: '10,01,05,16,36,45,41,30o', 1: '06,16,10', 2: '06,36,45,44,33,13,02,00,40', 3: '06,36,45,44,33,42,41,30,00 13,33', 4: '06,02.2,42.2 46,40', 5: '46,06,03.4,33.4,42.4,41,30,00',
  6: '46,16,05,01,10,30,41,42.4,33.4,03.4', 7: '06,46,44.6,22.2,20', 8: '10,01,02,13,04,05,16,36,45,44,33,42,41,30o 13,33', 9: '00,30,41,45,36,16,05,03.6,12.6,42.6', '-': '0.63,2.43', '/': '00,36',
};
const wide = { I: 0, 1: 1, M: 6, W: 6, '-': 3, '/': 3, ' ': 1.6 }, SPACE = 2.1; // SPACE = from one letter to the next, stroke included
const points = s => s.split(',').map(q => { const m = q.match(/^(\d(?:\.\d(?=\d))?)(\d(?:\.\d)?)$/); return [+m[1], +m[2]]; });
const wordWidth = s => [...s].reduce((w, c, i) => w + (wide[c] ?? 4) + (i ? SPACE : 0) + (c === 'I' ? .3 : 0), 0);
// Cuts a ring at height h and keeps the part above (side 1) or below (side -1).
function level(ring, h, side) {
  return ring.flatMap((a, i) => { const b = ring[(i + 1) % ring.length], p = (a[1] - h) * side >= 0, q = (b[1] - h) * side >= 0, cut = p !== q ? [[a[0] + (b[0] - a[0]) * (h - a[1]) / (b[1] - a[1]), h]] : []; return p ? [a, ...cut] : cut; });
}
// Rings of a word in units of its own height, centred on 0, 0: x to the reader's right, y up. weight = line width in grid units.
function word(s, { weight = 1.35, slant = .22, wide: stretch = 1 } = {}) {
  const out = [], full = 6 + 1.35; let x = -wordWidth(s) / 2;
  for (const c of s) {
    const g = FONT[c] || '', lines = typeof g === 'string' ? g.split(' ').filter(Boolean).map(l => [points(l.replace('o', '')), l.endsWith('o')]) : g.map(l => [l, false]);
    for (const [line, closed] of lines) out.push(...band(line.map(([a, b]) => [a + x, b]), weight, closed).map(r => level(level(r, -weight / 2, 1), 6 + weight / 2, -1)));
    x += (wide[c] ?? 4) + SPACE;
  }
  return out.map(r => r.map(([a, b]) => [(a * stretch + (b - 3) * slant) / full, (b - 3) / full]));
}
const spanOf = (s, stretch = 1) => (wordWidth(s) + 1.35) * stretch / 7.35; // width of a word that is 1 high

// Puts rings of a word or badge at `at` = [across, up], `size` high, turned by `turn` degrees.
const place = (rings, at, size, turn = 0) => { const c = Math.cos(turn * Math.PI / 180) * size, s = Math.sin(turn * Math.PI / 180) * size; return rings.map(r => r.map(([a, b]) => [at[0] + a * c - b * s, at[1] + a * s + b * c])); };
// Splits long edges, so that a shape follows the bends of a panel map.
const split = (ring, step) => ring.flatMap((a, i) => { const b = ring[(i + 1) % ring.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: n }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); });
module.exports = { canvas, cover, fill, band, word, spanOf, place, split, FONT };
