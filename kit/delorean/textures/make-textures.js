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
// Ribbed glass: `n` ribs across, colour, light. Every cell is a small lens, brighter in its middle.
const ribs = (s, t, n, d, e, m = 1) => { const f = 0.5 + 0.5 * Math.cos(s * n * TAU), g = m > 1 ? 0.5 + 0.5 * Math.cos(t * m * TAU) : 1, k = 0.72 + 0.28 * f * g; return { d: d.map(v => v * k), s: [70, 68, 66], g: 240, e: e.map(v => v * (0.55 + 0.45 * f * g)) }; };
const GLASS = { clear: [[206, 208, 212], [0, 0, 0]], red: [[176, 14, 20], [255, 34, 14]], amber: [[226, 112, 12], [255, 128, 14]] };

// ---- the drawn areas of the parts sheet: (s, t) from 0 to 1, t = 0 on top. px is one pixel -------------------------------------
const DRAW = {
  headlamp(s, t) { // one square sealed lamp: polished bowl behind a glass with upright flutes and a flat field in the middle
    const x = 2 * s - 1, y = 2 * t - 1, core = Math.exp(-(x * x * 3.4 + y * y * 5)), rim = Math.max(Math.abs(x) ** 6, Math.abs(y) ** 6), part = Math.abs(y) < 0.36 ? 15 : 9, f = 0.5 + 0.5 * Math.cos(s * TAU * part), step = Math.exp(-(((Math.abs(y) - 0.36) / 0.03) ** 2)), road = Math.exp(-(((y - 0.50) / 0.26) ** 2));
    const k = (0.62 + 0.24 * f + 0.22 * core - 0.30 * road - 0.18 * step) * (1 - 0.40 * rim); return { d: [160, 164, 170].map(v => v * k), s: [204, 206, 210].map(v => v * (0.72 + 0.28 * f)), g: 248, e: [255, 246, 226].map(v => v * clamp(0.55 + 0.20 * f + 0.45 * core) * (1 - 0.25 * rim)) };
  },
  tailLamp(s, t, px) { // black frame with six by three ribbed windows; the outer edge of the frame is cut by the part itself
    const { x: X, y: Y, columns, rows } = L.TAIL_LAMP, x = X[0] + s * (X[1] - X[0]), y = Y[0] - t * (Y[0] - Y[1]), m = (X[1] - X[0]) * px * 1.2; let l = { ...look('glossBlack'), e: [0, 0, 0] };
    for (const [a, b, kind] of columns) for (const [top, low] of rows) { const d = box(x - (a + b) / 2, y - (top + low) / 2, (b - a) / 2, (top - low) / 2, 0.004); if (d > m) continue; const u = (x - a) / (b - a), v = (top - y) / (top - low), g = ribs(u, v, Math.round((b - a) / 0.0075), ...GLASS[kind], 3); l = blend(l, tint(g, 1 - 0.25 * soft(-0.005, 0, d)), 1 - soft(-m, m, d)); }
    return l;
  },
  turnLens: (s, t) => ribs(s, t, 16, ...GLASS.amber), markerFront: (s, t) => ribs(s, t, 20, ...GLASS.amber, 2), markerRear: (s, t) => ribs(s, t, 20, ...GLASS.red, 2), plateLight: (s, t) => ribs(s, t, 10, [226, 224, 216], [255, 244, 214]),
  plateRear(s, t, px) { const x = (s - 0.5) * 4, y = t - 0.5, m = 4 * px, on = d => 1 - soft(-m, m, d); let l = blend(look('black'), look('cream'), on(box(x, y, 1.97, 0.47, 0.06))); l = blend(l, look('teal'), on(Math.abs(box(x, y, 1.88, 0.38, 0.05)) - 0.018)); for (const q of [-1.7, 1.7]) l = blend(l, look('steel'), on(Math.hypot(x - q, y + 0.30) - 0.035)); return l; }, // our own plate, still without writing
  grille(s, t) { const v = t * 11, y = v % 1, lip = Math.exp(-(((y - 0.16) / 0.10) ** 2)), gap = soft(0.62, 0.74, y) * (1 - soft(0.94, 1, y)); return blend(tint(look('black'), 0.9 + 1.1 * lip), look('dark'), gap); }, // black slats lying one over the other, eleven of them
  bandRear(s, t) { return tint(look('black'), 1 + 0.06 * noise(s * 300, t * 90, 4)); },
  louvre(s, t) { return tint(look('black'), 1 + 0.10 * noise(s * 200, t * 100, 9)); },
  gauges(s, t, px) { let l = look('dark'); for (const [cx, cy, R, a] of [[0.14, 0.60, 0.085, 0.6], [0.34, 0.50, 0.15, -2.2], [0.62, 0.50, 0.15, -2.6], [0.84, 0.32, 0.07, 1.2], [0.84, 0.74, 0.07, -0.5]]) { const x = (s - cx) / R, y = (t - cy) / (2 * R), r = Math.hypot(x, y), w = px / R; if (r > 1.1) continue; const an = Math.atan2(y, x), tick = r > 0.76 && r < 0.90 && Math.abs(((an / TAU * 24) % 1 + 1) % 1 - 0.5) > 0.40;
    l = blend(l, look('alu'), 1 - soft(1.0, 1.0 + 2 * w, r)); l = blend(l, { ...look('black'), e: [0, 0, 0] }, 1 - soft(0.94, 0.94 + 2 * w, r)); if (tick) l = { ...look('number'), e: [120, 130, 120] }; const along = x * Math.cos(a) + y * Math.sin(a), side = Math.abs(y * Math.cos(a) - x * Math.sin(a)); if (along > -0.12 && along < 0.78 && side < 0.035) l = { ...look('amber'), e: [150, 60, 10] }; } return l; },
  centreDash(s, t, px) { const x = s * 512, y = t * 384; let l = tint(look('trim'), 0.8); const on = (name, d, k = 1) => { l = blend(l, look(name), k * (1 - soft(-1, 1, d))); }; void px; for (const c of [138, 374]) { on('dark', box(x - c, y - 56, 104, 38, 8)); if (Math.abs(x - c) < 98 && Math.abs(y - 56) < 32) on('trim', Math.abs((y + 4) % 12 - 6) - 2); }
    on('black', box(x - 256, y - 160, 220, 46, 6)); on('screen', box(x - 230, y - 160, 120, 26, 3)); for (const c of [78, 420, 452]) on('alu', Math.hypot(x - c, y - 160) - 12); for (let i = 0; i < 3; i++) { on('dark', box(x - 256, y - 250 - i * 26, 190, 3, 2)); on('alu', box(x - 130 - i * 90, y - 250 - i * 26, 8, 9, 2)); } on('black', box(x - 256, y - 346, 210, 18, 5)); return l; },
  leather(s, t) { const v = (t * 7) % 1, seam = Math.exp(-(((Math.min(v, 1 - v)) / 0.05) ** 2)), k = (0.92 + 0.22 * Math.sin(Math.PI * v)) * (1 - 0.45 * seam) * (1 + 0.05 * noise(s * 120, t * 120, 3)); return tint(look('leather'), k); }, // pleats
  carpet(s, t) { return tint(look('carpet'), 1 + 0.35 * hash(Math.floor(s * 512), Math.floor(t * 512), 2)); },
  steer(s, t) { const r = Math.hypot(2 * s - 1, 2 * t - 1); return blend(look('black'), look('trim'), soft(0.80, 0.84, r) - soft(0.92, 0.96, r)); },
  tubes(s, t) { // glowing glass tubes standing side by side, eight of them: warm rose at the ends, amber in the middle. For the ribbed dome of the nacelle
    const u = s * 8, f = u % 1 * 2 - 1, body = Math.sqrt(Math.max(0, 1 - (f / 0.86) ** 2)), wide = mix([255, 74, 88], [255, 176, 62], Math.sin(Math.PI * t)), k = 0.35 + 0.65 * body, end = soft(0, 0.05, t) * soft(1, 0.95, t); if (Math.abs(f) > 0.86) return { ...look('copper'), e: [30, 12, 6] };
    return { d: wide.map(v => v * 0.75 * k), s: [80, 72, 66], g: 245, e: wide.map(v => v * k * (0.4 + 0.6 * end)) }; },
  heat(s, t) { const c = [[92, 66, 42], [84, 58, 38], [70, 50, 40], [62, 50, 48], [58, 52, 54], [66, 56, 46]], u = clamp(s) * 4.999, i = Math.floor(u); return { d: mix(c[i], c[i + 1], u - i).map(v => v * 0.8), s: mix(c[i], c[i + 1], u - i).map(v => v * 1.9), g: 120 - 40 * t }; }, // hot steel pipe: straw, brown, blue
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
  const [W, H] = L.WHEEL.size, k = Object.fromEntries(['diff', 'spec', 'nmp', 'blurDiff', 'blurSpec'].map(n => [n, blank(W, H)])), line = (r, s) => 0.6 * noise(r / 1.3, 0.5, s) + 0.4 * noise(r / 5, 0.5, s + 1), C = look('chrome'), CREAM = look('cream');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let l, a = 255; put(k.nmp, x, y, [128, 128, 0]);
    if (x < H) { const dx = (x + 0.5 - 512) / 505, dy = (y + 0.5 - 512) / 505, r = Math.hypot(dx, dy), g = line(r * 505, 11), star = Math.abs(Math.sin(Math.atan2(dy, dx) * 2)); l = { d: C.d.map(v => v * (1 + 0.10 * g)), s: C.s.map(v => v * (0.94 + 0.05 * g)), g: C.g - 30 }; // spun metal: fine rings round the middle
      const haze = blend(l, CREAM, soft(0.55, 0.60, r)); a = 255 * (0.62 + 0.20 * soft(0.55, 0.6, r) + 0.10 * star); put(k.diff, x, y, l.d); put(k.spec, x, y, l.s, l.g); put(k.blurDiff, x, y, haze.d, a); put(k.blurSpec, x, y, haze.s.map(v => v * 0.8), 130); continue; }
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
