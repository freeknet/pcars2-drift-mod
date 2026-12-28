// Draws our own textures for everything of the DeLorean that is not on the paint sheet. The same run always gives the same files. About 25 s.
//   node kit/delorean/textures/make-textures.js [folder]          writes the .dds files, by default next to this file into dds/
//   node kit/delorean/textures/make-textures.js --png <folder>    the same pictures as .png, to look at
//   more: --only parts|wheel|tyre
// parts sheet (2048 x 2048) _diff, _spec, _glow; wheel sheet (2048 x 1024) _diff, _spec, _nmp, _blur_diff, _blur_spec; tyre sheet (1024 x 1024)
// _diff, _spec, _nmp. The mirror colour is in _spec, its sharpness in the alpha of _spec. _glow is the light of the lamps, black where nothing shines.
// What is where: sheet.js. An area without a drawing below gets plain black, so an empty place is easy to see.
'use strict';
const fs = require('fs'), path = require('path'), L = require('./sheet.js');
const TAU = Math.PI * 2, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 2147483647); h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 16, 1911520717); return ((h ^ h >>> 15) >>> 0) / 2147483648 - 1; };
const noise = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), t = v => v * v * (3 - 2 * v), a = t(x - i), b = t(y - j), m = (p, q, k) => p + (q - p) * k; return m(m(hash(i, j, s), hash(i + 1, j, s), a), m(hash(i, j + 1, s), hash(i + 1, j + 1, s), a), b); };
// A look: d colour, s mirror colour, g sharpness, e light when lit.
const look = name => { const [d, s, g] = L.PLAIN[name]; return { d, s, g }; }, blend = (a, b, t) => ({ d: mix(a.d, b.d, t), s: mix(a.s, b.s, t), g: a.g + (b.g - a.g) * t, e: a.e || b.e ? mix(a.e || [0, 0, 0], b.e || [0, 0, 0], t) : undefined });
const tint = (l, k) => ({ ...l, d: l.d.map(v => v * k) }), box = (x, y, w, h, r) => { const a = Math.abs(x) - w + r, b = Math.abs(y) - h + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; }; // distance to a rounded box, negative inside
// Small digits for the instruments, five rows of three dots. (x, y) from the middle of the word, y up (or down with way = -1), h: height. Gives 0 to 1.
const FONT = { 0: 'xxxx.xx.xx.xxxx', 1: '.x.xx..x..x.xxx', 2: 'xxx..xxxxx..xxx', 4: 'x.xx.xxxx..x..x', 6: 'xxxx..xxxx.xxxx', 8: 'xxxx.xxxxx.xxxx' };
const digits = (word, x, y, h, way = 1) => { const d = h / 5, W = word.length * 4 - 1, c = x / d + W / 2, r = 2.5 - way * y / d, i = Math.floor(c / 4), m = Math.floor(c - 4 * i); return r < 0 || r >= 5 || i < 0 || i >= word.length || m > 2 ? 0 : FONT[word[i]][Math.floor(r) * 3 + m] === 'x' ? 1 : 0; };
// Ribbed glass: `n` ribs across, colour, light. Every cell is a small lens, brighter in its middle.
const ribs = (s, t, n, d, e, m = 1) => { const f = 0.5 + 0.5 * Math.cos(s * n * TAU), g = m > 1 ? 0.5 + 0.5 * Math.cos(t * m * TAU) : 1, k = 0.72 + 0.28 * f * g; return { d: d.map(v => v * k), s: [70, 68, 66], g: 240, e: e.map(v => v * (0.55 + 0.45 * f * g)) }; };
const GLASS = { clear: [[206, 208, 212], [0, 0, 0]], red: [[176, 14, 20], [255, 34, 14]], amber: [[226, 112, 12], [255, 128, 14]] };

// ---- the drawn areas of the parts sheet: (s, t) from 0 to 1, t = 0 on top. px is one pixel -------------------------------------
const DRAW = {
  timekit: (s, t) => require('../parts/timekit.js').draw(s, t),
  headlamp(s, t) { // one square sealed lamp: polished bowl with a dark shelf above and below, seen through glass with fine upright ribs and three fields
    const x = 2 * s - 1, y = 2 * t - 1, fine = 0.5 + 0.5 * Math.cos(s * TAU * 26), wide = 0.5 + 0.5 * Math.cos(s * TAU * 9), low = soft(0.20, 0.24, y), high = soft(-0.30, -0.34, y), mid = 1 - low - high, line = Math.exp(-(((y - 0.22) / 0.018) ** 2)) + Math.exp(-(((y + 0.32) / 0.018) ** 2)), core = Math.exp(-(x * x * 5 + (y - 0.05) ** 2 * 7)), shelf = soft(0.74, 0.90, Math.abs(y)), rim = soft(0.90, 1, Math.max(Math.abs(x), Math.abs(y))), glint = low * soft(0.35, 0.95, wide) * Math.exp(-(((y - 0.47) / 0.17) ** 2)) * (0.45 + 0.55 * Math.cos(x * 2.4));
    const k = (0.60 + mid * (0.10 * fine + 0.24 * core) + high * (0.05 + 0.13 * fine) + low * (0.02 + 0.10 * fine) + 0.42 * glint - 0.16 * line) * (1 - 0.42 * shelf) * (1 - 0.45 * rim); return { d: [168, 172, 178].map(v => v * k), s: [150, 153, 158].map(v => v * (0.55 + 0.45 * k)), g: 190, e: [255, 246, 226].map(v => v * clamp(0.50 + 0.18 * fine + 0.55 * core + 0.2 * glint) * (1 - 0.35 * rim)) };
  },
  tailLamp(s, t, px) { // black frame with six by three ribbed windows; the outer edge of the frame is cut by the part itself
    const { x: X, y: Y, columns, rows } = L.TAIL_LAMP, x = X[0] + s * (X[1] - X[0]), y = Y[0] - t * (Y[0] - Y[1]), m = (X[1] - X[0]) * px * 1.2; let l = { ...look('glossBlack'), e: [0, 0, 0] };
    for (const [a, b, kind] of columns) for (const [top, low] of rows) { const d = box(x - (a + b) / 2, y - (top + low) / 2, (b - a) / 2, (top - low) / 2, 0.004); if (d > m) continue; const u = (x - a) / (b - a), v = (top - y) / (top - low), g = ribs(u, v, Math.round((b - a) / 0.0075), ...GLASS[kind], 3); l = blend(l, tint(g, 1 - 0.25 * soft(-0.005, 0, d)), 1 - soft(-m, m, d)); }
    return l;
  },
  turnLens: (s, t) => ribs(s, t, 16, ...GLASS.amber), markerFront: (s, t) => ribs(s, t, 20, ...GLASS.amber, 2), markerRear: (s, t) => ribs(s, t, 20, ...GLASS.red, 2), plateLight: (s, t) => ribs(s, t, 10, [226, 224, 216], [255, 244, 214]),
  plateRear(s, t, px) { const x = (s - 0.5) * 4, y = t - 0.5, m = 4 * px, on = d => 1 - soft(-m, m, d); let l = blend(look('black'), look('white'), on(box(x, y, 1.97, 0.47, 0.06))); l = blend(l, look('black'), on(Math.abs(box(x, y, 1.88, 0.38, 0.05)) - 0.014)); for (const q of [-1.7, 1.7]) l = blend(l, look('steel'), on(Math.hypot(x - q, y + 0.30) - 0.035)); return l; }, // a plate without writing
  grille(s, t, px) { const wire = (v, n) => { const f = Math.abs(((v * n) % 1 + 1) % 1 - 0.5) * 2; return soft(0.58, 0.80, f); }, w = Math.max(wire(s, 42), wire(t, 21 / 2.45)); void px; return blend(look('dark'), tint(look('grille'), 1.9), w); }, // wire mesh of the air inlet below the front bumper
  bandRear(s, t) { return tint(look('black'), 1 + 0.06 * noise(s * 300, t * 90, 4)); },
  louvre(s, t) { return tint(look('black'), 1 + 0.10 * noise(s * 200, t * 100, 9)); },
  gauges(s, t) { // black face of the instrument pod, in millimetres: two big dials, two small ones at each end, warning lamps between them
    const x = (s - 0.5) * 414, y = (0.5 - t) * 118, on = (d, w = 0.45) => 1 - soft(-w, w, d); let l = { ...tint(look('black'), 0.75), e: [0, 0, 0] }; const lay = (name, k, e = [0, 0, 0]) => { if (k > 0) l = blend(l, { ...look(name), e }, k); }, W = [120, 128, 118];
    for (const [cx, cy, R, from, to, n, labels, value] of [[-56, 0, 50, 225, -45, 16, ['0', '20', '40', '60', '80'], 0.02], [57, 0, 50, 225, -45, 16, ['0', '2', '4', '6', '8'], 0.12], [-154, 27, 25, 210, -30, 4, [], 0.55], [-154, -28, 25, 210, -30, 4, [], 0.45], [155, 27, 25, 210, -30, 4, [], 0.70], [155, -28, 25, 210, -30, 4, [], 0.35]]) {
      const u = x - cx, v = y - cy, r = Math.hypot(u, v), big = R > 30; if (r > R + 2) continue; lay('alu', 0.55 * on(Math.abs(r - R) - 0.6)); lay('dark', on(r - R + 0.9));
      for (let i = 0; i <= n; i++) { const a = (from + (to - from) * i / n) * Math.PI / 180, c = Math.cos(a), q = Math.sin(a), f = u * c + v * q, g = Math.abs(v * c - u * q), main = i % (n / 4) === 0, len = big ? main ? 9 : 5.5 : main ? 6 : 4; lay(big && cx > 0 && i > 12 ? 'red' : 'number', on(Math.max(g - (main ? 0.85 : 0.5), Math.abs(f - (R - 4 - len / 2)) - len / 2)), big && cx > 0 && i > 12 ? [130, 10, 6] : W); }
      labels.forEach((w, i) => { const a = (from + (to - from) * i / (labels.length - 1)) * Math.PI / 180; lay('number', digits(w, u - (R - 20) * Math.cos(a), v - (R - 20) * Math.sin(a), 8.5), W); });
      const a = (from + (to - from) * value) * Math.PI / 180, f = u * Math.cos(a) + v * Math.sin(a), g = Math.abs(v * Math.cos(a) - u * Math.sin(a)); lay('amber', on(Math.max(g - (big ? 1.1 : 0.9), Math.abs(f - R * 0.33) - R * 0.47)), [170, 62, 10]); lay('black', on(r - (big ? 7 : 4.5)));
    }
    for (let i = 0; i < 6; i++) { const u = Math.abs(x) - 118, v = y - 40 + i * 16; lay(['red', 'amber', 'glossBlack', 'teal', 'glossBlack', 'amber'][i], 0.45 * on(box(u, v, 4, 3, 1))); }
    return l;
  },
  centreDash(s, t) { // black panel of the centre stack, in millimetres (192 x 262): air vents, radio with cassette slot, three rotary knobs. The knobs and vents stand on it as solid pieces
    const x = (s - 0.5) * 192, y = t * 262, on = (d, w = 0.4) => 1 - soft(-w, w, d); let l = { ...tint(look('black'), 1 + 0.05 * noise(s * 220, t * 300, 6)), e: [0, 0, 0] }; const lay = (name, d, k = 1, e = [0, 0, 0]) => { const a = k * on(d); if (a > 0) l = blend(l, { ...look(name), e }, a); };
    for (const c of [-46, 46]) lay('dark', box(x - c, y - 30, 38, 20, 5)); lay('trim', Math.abs(box(x, y - 30, 88, 27, 6)) - 0.35, 0.6);
    lay('glossBlack', box(x, y - 101, 90, 25, 3)); lay('alu', Math.abs(box(x, y - 101, 90, 25, 3)) - 0.5, 0.8); lay('screen', box(x, y - 89, 40, 6.5, 1.5)); lay('number', 1 - digits('88', x - 9, y - 89, 7, -1), 0.8, [120, 170, 140]); lay('number', 1 - digits('10', x + 3, y - 89, 7, -1), 0.8, [120, 170, 140]);
    lay('dark', box(x, y - 104, 50, 5, 1)); lay('alu', Math.abs(box(x, y - 104, 50, 5, 1)) - 0.3, 0.7); for (let i = 0; i < 6; i++) lay('alu', box(x + 42.5 - i * 17, y - 118, 7, 3, 1), 0.75);
    for (const [cx, cy] of [[-52, 181], [52, 181], [0, 219]]) { const r = Math.hypot(x - cx, y - cy), a = Math.atan2(x - cx, cy - y), k = Math.abs(a) / 2.3; if (k < 1) { const step = Math.abs(((a / 0.46) % 1 + 1.5) % 1 - 0.5) * 0.46 * 27; lay(cx < 0 ? a < 0 ? 'teal' : 'red' : 'number', Math.max(step - 0.7, Math.abs(r - 27) - 1.8), 0.9, [90, 96, 90]); } }
    lay('trim', box(x, y - 142, 88, 0.4, 0.2), 0.7); lay('trim', box(x, y - 60, 88, 0.4, 0.2), 0.7); return l;
  },
  leather(s, t) { // a seat laid flat: s across it, the cushion in the upper half, the back in the lower one. Seams at the same places as the grooves in parts/interior.js
    const a = Math.abs(2 * s - 1), v = t % 0.5 * 2, back = t > 0.5, end = back ? 1 - soft(0.55, 0.60, v) : 1, line = (p, w) => Math.exp(-(((a - p) / w) ** 2)) * end, groove = Math.max(line(0.145, 0.010), line(0.495, 0.011));
    const thread = [0.120, 0.170, 0.470, 0.520].reduce((m, p) => Math.max(m, Math.exp(-(((a - p) / 0.0035) ** 2))), 0) * end * ((t * 150) % 1 < 0.62 ? 1 : 0), fold = a > 0.15 && a < 0.49 ? soft(0.15, 0.24, a) * soft(0.49, 0.38, a) * end : 0;
    const k = (1 + 0.035 * hash(Math.floor(s * 512), Math.floor(t * 512), 3) + 0.05 * noise(s * 14, t * 14, 5) + 0.10 * fold * noise(s * 7, t * 74, 12)) * (1 - 0.42 * groove); return blend(tint(look('leather'), 1.06 * k), tint(look('number'), 0.62), 0.55 * thread);
  },
  carpet(s, t) { return tint(look('carpet'), 1 + 0.35 * hash(Math.floor(s * 512), Math.floor(t * 512), 2)); },
  steer(s, t) { const r = Math.hypot(2 * s - 1, 2 * t - 1); return blend(look('black'), look('trim'), soft(0.80, 0.84, r) - soft(0.92, 0.96, r)); },
  mouth(s, t) { // mouth of the bonnet scoop: chrome bars that follow an arch, dark between them. t = 0 on top, the arch stands on t = 1
    const r = Math.hypot((s - 0.5) * 2, (1 - t) * 0.98), f = (r * 5) % 1, bar = soft(0.30, 0.38, f) * (1 - soft(0.80, 0.88, f)), k = 0.75 + 0.25 * Math.sin(Math.PI * clamp((f - 0.3) / 0.58)); return r > 1 ? look('teal') : blend(look('dark'), tint(look('chrome'), k), bar); },
  heat(s, t) { const c = [[74, 70, 64], [70, 63, 55], [62, 54, 48], [55, 51, 51], [50, 50, 53], [48, 46, 45]], u = clamp(s) * 4.999, i = Math.floor(u); return { d: mix(c[i], c[i + 1], u - i).map(v => v * 0.8), s: mix(c[i], c[i + 1], u - i).map(v => v * 1.9), g: 120 - 40 * t }; }, // steel pipe tinted by the heat: bright at the end, then a breath of straw, brown and blue, then sooty
  discFace(s, t) { const x = 2 * s - 1, y = 1 - 2 * t, r = Math.hypot(x, y), fine = hash(Math.floor(r * 420), 5, 2), k = 0.94 + 0.08 * fine + 0.08 * noise(r * 26, 1.5, 7), way = soft(0.58, 0.62, r) * (1 - soft(0.96, 0.99, r)); return blend(look('iron'), tint(look('steel'), k), way); }, // plain solid disc, as this car has it
};

// ---- putting the sheets together -------------------------------------------------------------------------------------------------
const blank = (w, h) => ({ w, h, px: Buffer.alloc(w * h * 4) }), byte = v => Math.max(0, Math.min(255, Math.round(v)));
const put = (im, x, y, c, a = 255) => { const i = 4 * (y * im.w + x); im.px[i] = byte(c[0]); im.px[i + 1] = byte(c[1]); im.px[i + 2] = byte(c[2]); im.px[i + 3] = byte(a); };
function partsSheet() {
  const N = L.SIZE, diff = blank(N, N), spec = blank(N, N), glow = blank(N, N), set = (x, y, l) => { put(diff, x, y, l.d); put(spec, x, y, l.s, l.g); put(glow, x, y, l.e || [0, 0, 0]); }, none = look('black');
  // Lamps are also painted with plain squares: a few of them shine when their lamp is on.
  const SHINE = { white: [255, 250, 235], red: [255, 20, 10], amber: [255, 120, 12], lens: [255, 248, 230], glow: [255, 168, 70] };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) set(x, y, none);
  for (const name of L.NAMES) { const [X, Y] = L.cell(name), l = { ...look(name), e: SHINE[name] }; for (let y = 0; y < L.CELL; y++) for (let x = 0; x < L.CELL; x++) set(X + x, Y + y, l); }
  for (const [name, [X, Y, w, h]] of Object.entries(L.AREA)) { const f = DRAW[name]; if (!f) { console.log('no drawing for ' + name); continue; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) set(X + x, Y + y, f(clamp((x + 0.5 - 1.5) / (w - 3)), clamp((y + 0.5 - 1.5) / (h - 3)), 1 / (w - 3))); } // the outer pixel repeats the one inside
  return { diff, spec, glow };
}
function wheelSheet() {
  const [W, H] = L.WHEEL.size, k = Object.fromEntries(['diff', 'spec', 'nmp', 'blurDiff', 'blurSpec'].map(n => [n, blank(W, H)])), line = (r, s) => 0.6 * noise(r / 1.3, 0.5, s) + 0.4 * noise(r / 5, 0.5, s + 1), C = look('chrome'), HUB = look('black'); // HUB: colour of the steel wheel, same as PAINT in parts/wheels.js
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let l, a = 255; put(k.nmp, x, y, [128, 128, 0]);
    if (x < H) { const dx = (x + 0.5 - 512) / 505, dy = (y + 0.5 - 512) / 505, r = Math.hypot(dx, dy), g = line(r * 505, 11), star = Math.abs(Math.sin(Math.atan2(dy, dx) * 2)); l = { d: C.d.map(v => v * (1 + 0.10 * g)), s: C.s.map(v => v * (0.94 + 0.05 * g)), g: C.g - 30 }; // spun metal: fine rings round the middle
      const out = blend(l, HUB, soft(0.55, 0.60, r)), slot = soft(0.685, 0.705, r) * (1 - soft(0.800, 0.820, r)), dim = tint(out, 1 - 0.35 * slot); a = 255 * (1 - slot * (0.30 - 0.06 * star)); // outside the cap: painted steel. See-through only where the slots run past
      put(k.diff, x, y, out.d); put(k.spec, x, y, out.s, out.g); put(k.blurDiff, x, y, dim.d, a); put(k.blurSpec, x, y, dim.s.map(v => v * (1 - 0.3 * slot)), 130); continue; }
    if (y < H / 2) { const i = y >> 7, g = line(y % 128 + i * 300, 21); l = look(L.WHEEL.bands[i]); l = { d: l.d.map(v => v * (1 + 0.04 * g)), s: l.s.map(v => v * (1 + 0.03 * g)), g: l.g }; } else l = look(L.WHEEL.squares[(x - H >> 8) + 4 * (y - H / 2 >> 8)]);
    for (const [p, q] of [['diff', 'spec'], ['blurDiff', 'blurSpec']]) { put(k[p], x, y, l.d); put(k[q], x, y, l.s, l.g); }
  }
  return k;
}
function tyreSheet() { // a dark wall with a wide white band, a raised ring at both of its edges and a row of ribs outside
  const N = 1024, diff = blank(N, N), spec = blank(N, N), nmp = blank(N, N), high = new Float32Array(N * N), [a, b] = L.WHITEWALL, at = (x, y) => high[clamp(y, 0, N - 1) * N + clamp(x, 0, N - 1)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = Math.hypot(x + 0.5 - 512, y + 0.5 - 512) / N, t = Math.atan2(y + 0.5 - 512, x + 0.5 - 512) / TAU + 0.5, rib = r > 0.470 && r < 0.486 && (t * 160) % 1 < 0.45 ? 0.6 : 0; high[y * N + x] = Math.max(rib, ...[a - 0.003, b + 0.003, 0.462].map(q => 0.8 * soft(0.0016, 0.0005, Math.abs(r - q))), 0.5 * soft(a - 0.002, a + 0.001, r) * soft(b + 0.002, b - 0.001, r)); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = Math.hypot(x + 0.5 - 512, y + 0.5 - 512) / N, h = high[y * N + x], w = soft(a - 0.0008, a + 0.0008, r) * soft(b + 0.0008, b - 0.0008, r), n = 1 + 0.06 * hash(x, y, 5), old = 1 - 0.05 * (0.5 + 0.5 * noise(x / 60, y / 60, 8));
    put(diff, x, y, mix([20, 20, 21].map(c => c * n + 14 * h), [208, 205, 196].map(c => c * old), w)); put(spec, x, y, mix([22, 22, 22].map(c => c + 14 * h), [34, 34, 33], w), 24 + 20 * h + 20 * w); put(nmp, x, y, [128 - 46 * (at(x + 1, y) - at(x - 1, y)), 128 - 46 * (at(x, y + 1) - at(x, y - 1)), 0]); }
  return { diff, spec, nmp };
}
const MAKE = { parts: partsSheet, wheel: wheelSheet, tyre: tyreSheet };
// Game file name, kind of compression, levels left out at the top (the blur pictures are half size).
const FILES = {
  parts: { diff: ['diff', 'DXT5', 0], spec: ['spec', 'DXT5', 0], glow: ['glow', 'DXT5', 0] },
  wheel: { diff: ['diff', 'DXT5', 0], spec: ['spec', 'DXT5', 0], nmp: ['nmp8888', 'BC5U', 0], blurDiff: ['blur_diff', 'DXT5', 1], blurSpec: ['blur_spec', 'DXT5', 1] },
  tyre: { diff: ['diff', 'DXT5', 0], spec: ['spec', 'DXT5', 0], nmp: ['nmp8888', 'BC5U', 0] },
};
module.exports = { MAKE, DRAW, FILES };
if (require.main === module) {
  const args = process.argv.slice(2), i = args.indexOf('--only'), only = i < 0 ? null : args.splice(i, 2)[1], asPng = args[0] === '--png', to = asPng ? args[1] : args[0] || path.join(__dirname, 'dds'); fs.mkdirSync(to, { recursive: true });
  for (const [sheet, files] of Object.entries(FILES)) { if (only && only !== sheet) continue; const made = MAKE[sheet]();
    for (const [k, [name, kind, from]] of Object.entries(files)) { const im = made[k]; if (!asPng) { fs.writeFileSync(path.join(to, `drift_delorean_${sheet}_${name}.dds`), require('../../f40/wheel-material/dds.js').write(im, kind, { from })); continue; }
      const rgb = Buffer.alloc(im.w * im.h * 3); for (let q = 0; q < im.w * im.h; q++) for (let c = 0; c < 3; c++) rgb[3 * q + c] = im.px[4 * q + c]; fs.writeFileSync(path.join(to, `drift_delorean_${sheet}_${name}.png`), require('../../../tools/render.js').png(im.w, im.h, rgb)); } }
}
