// Draws our own textures for the loose pieces of the RX-7. The same run always gives the same files.
//   node kit/rx7/textures/make-textures.js [folder]          writes the .dds files, by default next to this file into dds/
//   node kit/rx7/textures/make-textures.js --png <folder>    the same pictures as .png, to look at
//   more: --only parts,wheel,tyre                            only these sheets, or single pictures: --only parts_diff,tyre_spec
// parts sheet: _diff, _spec 4096 x 4096, _glow 2048 x 2048. Wheel sheet: _diff, _spec, _nmp 4096 x 2048, _blur_diff, _blur_spec 1024 x 512. Tyre
// sheet: _diff, _spec, _nmp 2048 x 2048. The numbers in this file count units, not pixels, so that the picture stays the same at every size. How many
// pixels a unit has: SHARP in sheet.js. `px` is one real pixel: edges and the finest lines are as wide as that allows.
// As in the stock files the mirror colour is in _spec and its sharpness in the alpha of _spec. _glow is the light of the lamps: black where nothing
// shines. What is where: sheet.js. All writing comes from text.png, see draw-text.ps1.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib'), T = require('worker_threads'), L = require('./sheet.js'), { blurTexture } = require('../parts/wheels.js');
const TAU = Math.PI * 2, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 2147483647); h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 16, 1911520717); return ((h ^ h >>> 15) >>> 0) / 2147483648 - 1; };
const noise = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), t = v => v * v * (3 - 2 * v), a = t(x - i), b = t(y - j), m = (p, q, k) => p + (q - p) * k; return m(m(hash(i, j, s), hash(i + 1, j, s), a), m(hash(i, j + 1, s), hash(i + 1, j + 1, s), a), b); };
function readPng(file) { // 8 bits per channel, not interlaced: what System.Drawing writes
  const b = fs.readFileSync(file), w = b.readUInt32BE(16), h = b.readUInt32BE(20), n = { 0: 1, 2: 3, 6: 4 }[b[25]], idat = []; for (let p = 8; p < b.length;) { const l = b.readUInt32BE(p); if (b.toString('latin1', p + 4, p + 8) === 'IDAT') idat.push(b.subarray(p + 8, p + 8 + l)); p += l + 12; }
  const raw = zlib.inflateSync(Buffer.concat(idat)), row = w * n, one = Buffer.alloc(w * h); let now = Buffer.alloc(row), up = Buffer.alloc(row);
  for (let y = 0; y < h; y++) {
    const o = y * (row + 1) + 1, f = raw[o - 1];
    if (f === 0) raw.copy(now, 0, o, o + row); else if (f === 2) for (let x = 0; x < row; x++) now[x] = raw[o + x] + up[x];
    else for (let x = 0; x < row; x++) { const a = x >= n ? now[x - n] : 0, u = up[x]; if (f === 1) now[x] = raw[o + x] + a; else if (f === 3) now[x] = raw[o + x] + (a + u >> 1); else { const c = x >= n ? up[x - n] : 0, q = a + u - c, pa = Math.abs(q - a), pu = Math.abs(q - u), pc = Math.abs(q - c); now[x] = raw[o + x] + (pa <= pu && pa <= pc ? a : pu <= pc ? u : c); } }
    for (let x = 0; x < w; x++) one[y * w + x] = now[x * n]; [now, up] = [up, now];
  }
  return { w, h, at: (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : one[(y | 0) * w + (x | 0)] / 255 };
}
let TEXT = null, FINER = 0; const letters = () => { TEXT = readPng(path.join(__dirname, 'text.png')); FINER = TEXT.w / 2048; }; // read once, when a sheet with writing is drawn
const BOX = { plate: [1032, 8, 900, 76], strip: [1032, 116, 420, 44], rx7: [1480, 116, 300, 90], efini: [1800, 116, 200, 90] };
// How much ink lies in a square of `wide` units round a place of the lettering picture, in units of 2048 x 1024.
const ink = (x, y, wide) => { if (!TEXT) letters(); const n = Math.max(1, Math.min(8, Math.round(wide * FINER))), d = wide / n; let v = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) v += TEXT.at((x + (i + 0.5 - n / 2) * d) * FINER, (y + (j + 0.5 - n / 2) * d) * FINER); return v / (n * n); };
const text = (name, s, t, ps) => { if (s < 0 || t < 0 || s > 1 || t > 1) return 0; const [x, y, w, h] = BOX[name]; return ink(x + s * w, y + t * h, ps * w); }; // ps: one pixel, as a part of the box's width
const LOOKS = Object.fromEntries(Object.entries(L.PLAIN).map(([n, [d, s, g]]) => [n, Object.freeze({ d, s, g, e: undefined })])), look = name => LOOKS[name], BLACK = [0, 0, 0], mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], times = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const blend = (a, b, t) => t <= 0 ? a : { d: mix3(a.d, b.d, t), s: mix3(a.s, b.s, t), g: a.g + (b.g - a.g) * t, e: a.e || b.e ? mix3(a.e || BLACK, b.e || BLACK, t) : undefined }; // with t = 0, by far the most frequent case, nothing has to be made
const tint = (l, k) => ({ d: times(l.d, k), s: l.s, g: l.g, e: l.e }), rr = (x, y, w, h, r) => { const a = Math.abs(x) - w + r, b = Math.abs(y) - h + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; }; // distance to a rounded box, negative inside
// Fine detail. All of these swing round zero, so the colour of an area stays the same from a distance, where the game shows the small levels.
const fill = (d, m) => { if (d >= m) return 0; if (d <= -m) return 1; const t = (d + m) / (2 * m); return 1 - t * t * (3 - 2 * t); }; // 1 inside, 0 outside, with an edge as wide as m on both sides
const near = v => Math.abs(v - Math.round(v)), thin = (v, w) => Math.exp(-((near(v) / w) ** 2)) - 1.7725 * w; // a thin line at every whole number
const saw = (v, e) => { const f = v - Math.floor(v); return f < 1 - e ? f / (1 - e) - 0.5 : (1 - f) / e - 0.5; }; // steps of a ribbed lens: a slope and a short jump back
const prism = (u, v, e) => { const a = u - Math.floor(u) - 0.5, b = v - Math.floor(v) - 0.5, side = soft(-e, e, Math.abs(a) - Math.abs(b)); return (1 - 2 * soft(-e, e, b)) * (1 - side) + 0.4 * (1 - 2 * soft(-e, e, a)) * side; }; // small pyramids, light from above
const grit = (s, t, px, k) => hash(Math.floor(s / px + 0.25), Math.floor(t / px + 0.25), k); // another number for every pixel
const rib = (u, e) => { const f = u - Math.floor(u); return 0.5 * Math.cos((f - 0.5) * TAU) + Math.exp(-(((f - 0.36) / 0.08) ** 2)) - 0.142 - 0.8 * (fill(near(u) - 0.05, e) - 0.10); }; // a rounded glass rib: bright along the middle, a thin gleam, a dark crease between two
const dome = (u, v, e) => { const a = u - Math.floor(u) - 0.5, b = v - Math.floor(v) - 0.5, seam = fill(0.455 - Math.max(Math.abs(a), Math.abs(b)), e); return Math.exp(-((a + 0.10) ** 2 + (b + 0.17) ** 2) / 0.022) - 0.069 - 0.9 * b - 0.7 * (seam - 0.172); }; // a small cushion of glass, light from above
const cube = (x, y, e) => { // six-sided cells one unit wide, three faces in each: [light of the face, how much of an edge]
  const H = 0.8660254, w = y / (2 * H), p = [x - Math.round(x), y - 2 * H * Math.round(w)], q = [x - Math.floor(x) - 0.5, y - H - 2 * H * Math.round(w - 0.5)], [a, b] = Math.hypot(...p) < Math.hypot(...q) ? p : q, turn = (Math.atan2(b, a) / TAU + 1.25) * 3 % 3, r = Math.hypot(a, b);
  return [[-0.42, -0.08, 0.50][Math.floor(turn) % 3], Math.max(fill(0.47 - Math.max(Math.abs(a), Math.abs(a) / 2 + Math.abs(b) * H), e), 0.6 * fill(near(turn) / 3 * TAU * r - 0.03, e)) - 0.17]; };
const cells = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9; for (let n = -1; n < 2; n++) for (let m = -1; m < 2; m++) { const d = (i + m + 0.5 + 0.45 * hash(i + m, j + n, s) - x) ** 2 + (j + n + 0.5 + 0.45 * hash(i + m, j + n, s + 500) - y) ** 2; if (d < a) { b = a; a = d; } else if (d < b) b = d; } return Math.sqrt(b) - Math.sqrt(a); }; // cells of uneven shape: 0 on the crease between two of them
const capsule = (along, side, pitch, long, wide) => { const a = along / pitch; return rr((a - Math.floor(a) - 0.5) * pitch, side, long / 2, wide / 2, wide / 2); }; // distance to a row of stitches
const round = (x, turn, n, s) => { const y = (turn - Math.floor(turn)) * n, i = Math.floor(x), j = Math.floor(y) % n, q = (j + 1) % n, a = soft(0, 1, x - i), b = soft(0, 1, y - Math.floor(y)); return (hash(i, j, s) * (1 - a) + hash(i + 1, j, s) * a) * (1 - b) + (hash(i, q, s) * (1 - a) + hash(i + 1, q, s) * a) * b; }; // noise on a circle, without a seam

// ---- the drawn areas of the parts sheet: (s, t) from 0 to 1, t = 0 on top. px and py are one pixel, across and down ----------------
// This material has no normal map of its own in the game, so ribs, prisms and seams bring their light and shade along, from above. Not on the brake
// disc and the horn button: those turn, and a painted light would turn with them.
function plateArt(s, t, px, py) { // 332 x 180 mm: a low white plate with one line of wide letters, a small tag above it and a strip below (photos 00, 03, 05)
  const x = (s - 0.5) * 0.332, y = (t - 0.5) * 0.180, m = 0.332 * px, on = (w, d, k = 1) => { l = blend(l, w, k * fill(d, m)); }; let l = look('black');
  const word = d => text('plate', (x + 0.151) / 0.302, (y + 0.0155 + d) / 0.0212, m / 0.302), face = rr(x, y + 0.010, 0.1605, 0.0690, 0.004), ink0 = word(0);
  on(look('number'), face); // the sheet metal is pressed: a low rim runs round it, and the letters stand out by half a millimetre
  if (face < 0) l = tint(l, 1 + 0.012 * noise(s * 150, t * 80, 61) + 0.010 * grit(s, t, px, 62) + 0.07 * (fill(Math.abs(face + 0.0046) - 0.0006, m) - fill(Math.abs(face + 0.0032) - 0.0006, m)) + 0.16 * (word(-0.0008) - ink0) - 0.16 * (word(0.0008) - ink0) * (1 - ink0));
  l = blend(l, look('black'), ink0); for (const q of [-1, 1]) for (const r of [-0.069, 0.049]) { const a = x - q * 0.150, b = y - r, d = Math.hypot(a, b); on(look('black'), d - 0.0036, 0.30); on(tint(look('steel'), 1 + 110 * -b), d - 0.0026); on(look('dark'), Math.min(rr(a, b, 0.0015, 0.0003, 0), rr(a, b, 0.0003, 0.0015, 0))); } // four screws with a cross
  on(look('number'), rr(x, y + 0.0835, 0.047, 0.0052, 0.001)); on(look('black'), Math.hypot(x - 0.006, y + 0.0835) - 0.0036);
  const f = [x + 0.088, y - 0.0755], strip = Math.max(Math.abs(f[0]) - 0.053, Math.abs(f[1]) - 0.0095); if (strip < m) { const a = (f[0] + f[1] * 0.9) / 0.0165, d = (Math.abs(a - Math.floor(a) - 0.71) - 0.25) * 0.0165 * 0.74; l = blend(l, blend(tint(look('number'), 1 + 0.02 * thin(f[0] / 0.0022, 0.2)), { d: [186, 22, 26], s: [40, 40, 40], g: 90 }, fill(d, m)), fill(strip, m)); }
  return blend(l, look('number'), text('strip', (x + 0.018) / 0.158, (y - 0.0675) / 0.0165, m / 0.158));
}
// One round tail lamp, 95 mm wide: red glass, a wide warm heart when it is lit. The steps of the mesh (parts/lights.js) part it into four rings, and
// each has a pattern of its own, as on a real lens: small cushions, rings, upright flutes, and prisms that throw back light at the edge.
function lampRed(s, t, px) {
  const x = 2 * s - 1, y = 2 * t - 1, r = Math.hypot(x, y), a = Math.atan2(y, x) / TAU, core = 1 - soft(0.68, 1.0, r), m = 2 * px, round = m / TAU / Math.max(r, 0.1);
  const v = r < 0.37 ? 0.75 * dome(x / 0.062, y / 0.062, m / 0.062) : r < 0.58 ? 0.55 * saw((r - 0.37) / 0.035, 0.18) - 0.35 * thin((r - 0.37) / 0.035, 0.06) : r < 0.79 ? 0.75 * rib(a * 90, 90 * round) : r < 0.965 ? 0.85 * prism(a * 132, (r - 0.79) / 0.0583, 0.10) : 0;
  const step = [0.37, 0.58, 0.79, 0.965].reduce((k, q) => k + 0.75 * fill(Math.abs(r - q) - 0.0035, m) - 0.45 * fill(Math.abs(r - q - 0.009) - 0.0025, m), 0), k = clamp(1 + 0.34 * v - 0.40 * step, 0.35, 1.6);
  return { d: mix([112, 8, 12], [214, 40, 28], 0.55 * core + 0.05).map(c => c * k), s: [72, 44, 44].map(c => c * (1 + 0.45 * v - 0.4 * step)), g: 240 - 14 * step, e: mix([190, 16, 3], [255, 205, 62], clamp(core * 0.965)).map(c => c * (1 - 0.35 * soft(0.90, 1, r)) * clamp(1 + 0.16 * v - 0.22 * step, 0, 1.1)) };
}
const DRAW = {
  headlamp(s, t, px, py) { // square lamp, 220 x 100 mm: the polished bowl behind pressed glass; it mirrors the dark road in its lower half
    const x = 2 * s - 1, y = 2 * t - 1, bowl = Math.exp(-(x * x * 0.8 + y * y * 1.1)), r = Math.hypot(x, y * 0.7), core = Math.exp(-r * r * 7), edge = Math.max(Math.abs(x) ** 4, Math.abs(y) ** 4), sky = 0.5 - 0.5 * y;
    const road = Math.exp(-(((y - 0.30 - 0.25 * x * x) / 0.20) ** 2)), top = Math.exp(-(((y + 0.78) / 0.22) ** 2)), k = 0.74 + 0.16 * sky - 0.40 * road - 0.26 * top;
    // The glass is pressed in blocks of 20 mm. Each spreads the light with upright ribs of its own width, both halves alike. The rows at the top and at
    // the bottom bend it down as well: there small steps lie across the ribs.
    const u = s * 11, v = t * 5, i = Math.floor(u), j = Math.min(4, Math.floor(v)), c = Math.abs(i - 5), n = [4, 6, 5, 7, 5, 8][(c + 2 * j + (c * j) % 3) % 6], step = j === 0 || j === 4 || (c + j) % 4 === 3;
    const ribs = rib((u - i) * n, n * 11 * px), steps = step ? 0.75 * saw(v * 6, 0.16) - 0.25 * thin(v * 6, 0.09) : 0, joint = Math.max(fill(near(u) - 0.014, 11 * px), fill(near(v) - 0.014, 5 * py)), gleam = fill(Math.abs(v - Math.round(v) - 0.034) - 0.010, 5 * py) * (1 - joint), w = 0.105 * ribs + 0.085 * steps - 0.16 * joint + 0.12 * gleam + 0.010;
    const l = { d: [150, 154, 161].map(q => q * (k + w) * (1 - 0.30 * edge)), s: [206, 208, 212].map(q => q * (0.80 + 0.20 * bowl + 0.45 * w)), g: 246 - 22 * joint, e: [255, 249, 236].map(q => q * (0.86 + 0.10 * bowl + 0.08 * core) * (1 - 0.06 * edge) * (1 + 0.55 * w)) }; // lit it is one even white, as on photos 04 and 05
    return blend(l, { d: [212, 214, 218].map(q => q * (1 + 0.5 * w)), s: [200, 202, 206], g: 250, e: [255, 252, 242] }, 0.25 * (1 - soft(0.10, 0.20, r)));
  },
  // The bulb and the small cap in front of it. Both shine with the lamp: without a glow of their own they would be a dark spot in the white.
  lampBulb: () => ({ d: [214, 216, 220], s: [120, 122, 126], g: 240, e: [255, 253, 246] }),
  lampShield(s, t) { const k = 0.80 + 0.20 * Math.sin(Math.PI * clamp(t)) + 0.03 * noise(t * 60, 1.5, 63); return { d: [128, 131, 137].map(v => v * k), s: [206, 208, 212].map(v => v * (0.98 + 0.12 * (k - 0.9))), g: 236, e: [246, 240, 226] }; }, // turned, so it has fine rings
  headlampUp: (s, t, px, py) => DRAW.headlamp(1 - s, t, px, py),
  tailOut: (s, t, px) => lampRed(s, t, px),
  tailField(s, t, px) { // smoked red glass round the two tail lamps: s runs from the inner end round to the fender. Fine upright ribs inside
    const close = [0.20, 0.50].reduce((k, c) => Math.max(k, Math.exp(-(((s - c) / 0.23) ** 2 + ((t - 0.5) / 0.70) ** 2))), 0), f = 1 + 0.10 * rib(s * 84, 84 * px), out = soft(1.0, 0.72, s) * soft(0, 0.05, s); return { d: mix([13, 6, 7], [112, 10, 12], close * out + 0.10 * out).map(v => v * f), s: [70, 60, 61].map(v => v * f), g: 248, e: [215 * close * close * out * f, 26 * close ** 3 * out * f, 4 * close * out] };
  },
  turnLens(s, t, px, py) { const v = rib(s * 28, 28 * px) - 0.5 * thin(t * 4, 0.02), k = 0.85 + 0.15 * v; return { d: [224 * k, 104 * k, 14 * k], s: [80, 70, 60].map(c => c * (1 + 0.3 * v)), g: 235, e: [255, 120, 10].map(c => c * (0.775 + 0.20 * v)) }; },
  fogLens(s, t, px) { const k = 0.75 + 0.25 * Math.sin(clamp(s) * Math.PI) + 0.07 * rib(s * 84, 84 * px); return { d: [226 * k, 206 * k, 168 * k], s: [90 * k + 10, 88 * k + 10, 84 * k + 10], g: 200, e: [255 * k, 206 * k, 120 * k] }; }, // the warm strips over the rear plate
  plateFront: plateArt, plateRear: plateArt,
  centreBrake(s, t, px, py) { // 296 x 21 mm: three lenses with eight light diodes each, and fine ribs in the red glass before them
    const n = (s * 3) % 1, seg = Math.min(n, 1 - n), wide = Math.exp(-((n - 0.5) ** 2) * 9) * (0.75 + 0.25 * Math.exp(-((t - 0.5) ** 2) * 9)), c = clamp((n - 0.05) / 0.90) * 8, u = c - Math.floor(c) - 0.5, v = (t - 0.5) * 1.8, dot = Math.exp(-(u * u + v * v) / 0.030), cup = rr(u, v, 0.43, 0.62, 0.12), e = 27 * px;
    const f = 0.10 * rib(s * 132, 132 * px) - 0.28 * fill(Math.abs(cup) - 0.02, e) + 0.12 * dot, led = clamp(wide * (0.88 + 0.55 * dot)), l = { d: mix([96, 6, 8], [214, 44, 24], led).map(q => q * (1 + f)), s: [60, 40, 40].map(q => q * (1 + 1.4 * f)), g: 238, e: mix([176, 12, 3], [255, 150, 36], led).map(q => q * (1 + 0.6 * f)) }; return blend({ ...look('smoke'), e: [40, 2, 0] }, l, soft(0.01, 0.05, seg)); },
  reverse(s, t, px, py) { const v = dome(s * 24, t * 9, 24 * px), k = (0.90 + 0.11 * v + 0.05 * rib(s * 24, 24 * px)) * (0.88 + 0.12 * Math.cos((t - 0.35) * 3)); return { d: [222 * k, 224 * k, 227 * k], s: [90, 90, 92].map(c => c * (1 + 0.35 * v)), g: 244, e: [255, 252, 244].map(c => c * k) }; }, // clear lens with small cushions, white when reversing
  reflector(s, t, px) { const [f, e] = cube(s * 62, t * 17.5, 62 * px), k = 0.87 + 0.30 * f - 0.34 * e + 0.10 * (1 - t); return { d: [178 * k, 13 * k, 18 * k], s: [84, 42, 42].map(c => c * (1.06 + 0.55 * f - 0.4 * e)), g: 244, e: [70 * k, 2, 2] }; }, // six-sided cells of 4 mm, each the corner of a cube: that is what throws the light back
  // The back of the seats, 0.8 m round and 1 m high. Twill: each tow is 4 mm wide, goes over two others and under the next two, one step further from
  // row to row. The filaments lie along it, so the two directions shine differently.
  carbon(s, t, px) {
    const u = s * 200, v = t * 250, i = Math.floor(u), j = Math.floor(v), q = w => ((w % 4) + 4) % 4, up = q(i + j) < 2, along = (up ? q(i + v) : q(u + j) - 2) / 2, c = 2 * (up ? u - i : v - j) - 1, hair = hash(Math.floor(up ? u * 5 : v * 5), up ? Math.floor((v + i) / 2) : Math.floor((u + j) / 2) + 999, 64);
    const bulge = Math.sin(Math.PI * clamp(along, 0.02, 0.98)) ** 0.7, k = (up ? 1.10 : 0.80) * (0.34 + 0.66 * bulge) * (1 - 0.55 * c ** 6) * (1 + 0.10 * hair); return { d: [23, 24, 26].map(w => w * (0.52 + 0.65 * k)), s: [58, 60, 63].map(w => w * (0.46 + 0.88 * k)), g: 162 + 12 * k };
  },
  // A bucket seat laid out flat: s across it, 0.48 m, t from the front of the cushion to the top of the back, 0.95 m. Suede on the raised sides. In the
  // middle padded bars of a knitted cloth, quilted to the shell, with a piped seam and green stitches along it. Dark where cushion and back meet.
  seat(s, t, px, py) {
    const X = (s - 0.5) * 0.48, x = Math.abs(2 * s - 1), y = t * 0.95, m = 0.48 * px, my = 0.95 * py, wide = noise(s * 9, t * 16, 4), fold = 1 - 0.45 * Math.exp(-(((t - 0.43) / 0.05) ** 2)), bar = y / 0.048, c = bar - Math.floor(bar), puff = Math.sin(Math.PI * c) ** 0.6, middle = fill(x - 0.595, 2 * px);
    const nap = 0.5 * noise(X / 0.0016, y / 0.0030, 65) + 0.35 * noise(X / 0.005, y / 0.009, 66) + 0.35 * grit(s, t, px, 67); // short hair, brushed this way and that
    const a = X / 0.0042, b = y / 0.0062, odd = Math.floor(b) % 2 / 2, hole = Math.exp(-(((a + odd - Math.floor(a + odd) - 0.5) / 0.20) ** 2 + ((b - Math.floor(b) - 0.5) / 0.26) ** 2)) - 0.163, yarn = 0.12 * noise(X / 0.0011, y / 0.0040, 68); // the knit: small holes in rows, each row shifted by half
    let l = blend({ d: [31, 31, 34].map(v => v * (1 + 0.17 * nap + 0.10 * wide)), s: [34, 34, 36].map(v => v * (1 + 0.15 * nap)), g: 14 }, { d: [50, 50, 54].map(v => v * (0.46 + 0.62 * puff) * (1 - 0.62 * hole + yarn)), s: [44, 44, 46].map(v => v * (1 - 0.5 * hole)), g: 22 }, middle);
    const quilt = capsule(X, (c < 0.5 ? c : c - 1) * 0.048 - 0.0012, 0.0046, 0.0032, 0.0011); if (middle > 0.5) l = blend(l, look('trim'), 0.8 * fill(quilt, m)); // the thread that holds the bars down
    const pipe = (x - 0.605) * 0.24; l = blend(l, look('dark'), fill(Math.abs(pipe) - 0.0030, m)); l = blend(l, tint(look('trim'), 1.25 - 330 * Math.abs(pipe + 0.0004)), fill(Math.abs(pipe) - 0.0017, m)); // piping in its groove
    const seam = (x - 0.645) * 0.24, d = capsule(y, seam, 0.0085, 0.0056, 0.0019), under = capsule(y - 0.0010, seam - 0.0008, 0.0085, 0.0062, 0.0030); l = tint(l, 1 - 0.40 * Math.exp(-((seam / 0.0030) ** 2)));
    l = blend(l, look('dark'), 0.55 * fill(under, my)); l = blend(l, tint(look('stitch'), 1.05 - 0.30 * (seam / 0.0010) ** 2 + 0.18 * Math.sin(y / 0.0085 * TAU * 4 + seam * 2600)), 0.95 * fill(d, m)); return tint(l, fold); // twisted thread, each stitch pulled into the cloth
  },
  gauges(s, t, px, py) { // five dials side by side behind one dark glass, the big rev counter in the middle
    let l = tint(look('dark'), 1 + 0.25 * noise(s * 330, t * 124, 69)); l.e = [0, 0, 0]; const none = { e: [0, 0, 0] }, dials = [[0.13, 0.62, 0.105, 2], [0.32, 0.55, 0.14, 1], [0.80, 0.42, 0.095, 3], [0.90, 0.70, 0.085, 4], [0.56, 0.50, 0.20, 0]]; // the big one last, on top: the three gauges on the dashboard show it alone
    for (const [cx, cy, R, n] of dials) {
      const x = (s - cx) / R, y = (t - cy) / (2 * R), r = Math.hypot(x, y), m = px / R; if (r > 1.12) continue; const turn = Math.atan2(y, x), on = (w, d, k = 1) => { l = blend(l, { ...none, ...w }, k * fill(d, m)); };
      on(look('black'), r - 1.10, 0.8); on(tint(look('alu'), (1 - 0.55 * y / r * Math.sin((r - 0.98) / 0.10 * TAU)) * (1 + 0.10 * Math.cos(turn * 150))), Math.abs(r - 1.03) - 0.050); on(look('dark'), r - 0.985); // milled ring, its inner slope in the shade above and lit below
      on(tint(look('black'), 1.05 - 0.25 * r + 0.05 * noise(r * 70, 2.5, 70)), r - 0.965); if (n === 0) on({ d: [196, 20, 16], s: [30, 20, 20], g: 40, e: [90, 6, 4] }, Math.max(Math.abs(r - 0.90) - 0.034, Math.abs(turn - 0.393) - 0.393), 0.9); // red from 7500 to 9000
      if (r < 0.98) l = blend(l, { d: [226, 230, 222], s: [20, 20, 20], g: 30, e: [60, 88, 44] }, ink(1128 + n * 196 + x * 95, 340 + y * 95, m * 95));
      const a = [0.4, -2.2, -2.9, -1.1, -1.6][n], needle = (X, Y) => { const along = X * Math.cos(a) + Y * Math.sin(a), side = Math.abs(-X * Math.sin(a) + Y * Math.cos(a)); return Math.max(side - 0.040 + 0.030 * clamp(along / 0.86), along - 0.87, -0.24 - along); }; // slim, pointed, with a short tail
      on(look('dark'), needle(x - 0.018, y - 0.030), 0.55); on({ d: [232, 60, 20], s: [30, 20, 20], g: 40, e: [120, 24, 6] }, needle(x, y)); on({ d: [250, 120, 70], s: [40, 30, 30], g: 60, e: [150, 50, 20] }, needle(x, y) + 0.016, 0.7);
      on(look('black'), r - 0.145); on(look('trim'), Math.abs(r - 0.125) - 0.010, 0.6 - 0.6 * y / 0.125); on(look('trim'), Math.hypot(x, y + 0.02) - 0.045, 0.5);
    }
    return l;
  },
  centreDash(s, t, px, py) { // 235 x 170 mm, from the top: two vents, a screen, two rows of buttons, three knobs
    const x = s * 512, y = t * 384, m = 512 * px, grain = 0.5 * noise(x / 1.7, y / 1.7, 71) + 0.3 * noise(x / 4.1, y / 4.1, 72) + 0.25 * grit(s, t, px, 73); let l = tint(look('trim'), 0.8 * (1 + 0.11 * grain)); const put = (w, d, k = 1) => { l = blend(l, typeof w === 'string' ? look(w) : w, k * fill(d, m)); }, word = (c, r, X, Y, w, h, n = 1) => { const u = (x - X) / w + 0.5, v = (y - Y) / h + 0.5; return u < 0 || v < 0 || u > 1 || v > 1 ? 0 : ink(1032 + 124 * c + u * (124 * n - 4), 470 + 44 * r + v * 40, m / w * (124 * n - 4)); };
    for (const c of [138, 374]) { // vents: a frame, tilted slats with a bright upper edge, and a small slide in the middle
      const box = rr(x - c, y - 52, 104, 36, 10), slat = ((y + 4) % 12 + 12) % 12 - 6; put(tint(look('trim'), 1.35), Math.abs(box - 2.2) - 0.7, 0.62 + 0.30 * soft(-36, 36, y - 52)); put('dark', box);
      if (Math.abs(x - c) < 98 && Math.abs(y - 52) < 31) { put(tint(look('trim'), 0.95 - 0.16 * slat), Math.abs(slat) - 2.6); put(tint(look('trim'), 1.7), Math.abs(slat + 2.2) - 0.45, 0.8); } put(tint(look('trim'), 1 + 0.5 * Math.cos((x - c) * 0.6)), rr(x - c, y - 52, 5, 34, 2)); put('dark', Math.abs(((y - 40) % 4 + 4) % 4 - 2) - 0.6, Math.abs(x - c) < 4 && Math.abs(y - 52) < 11 ? 0.8 : 0); }
    put(tint(look('trim'), 1.5), rr(x - 256, y - 160.8, 217, 57, 9), 0.5); put('black', rr(x - 256, y - 160, 216, 56, 8)); put('screen', rr(x - 256, y - 160, 204, 46, 4));
    if (Math.abs(x - 256) < 200 && Math.abs(y - 160) < 42) { // the screen: rows of dots, a scale, bars built of small blocks, two words
      const c = (x - 60) / 14, i = Math.floor(c), h = 18 + 14 * Math.abs(Math.sin(i * 1.7)) + 6 * Math.abs(Math.sin(i * 4.1)), up = 194 - y, block = Math.max(Math.abs((c - i) * 14 - 4.5) - 4.5, Math.abs(up / 3.6 - Math.floor(up / 3.6) - 0.5) * 3.6 - 1.25), lit = Math.ceil(h / 3.6) * 3.6; l = tint(l, 1 + 0.22 * thin(y / 8, 0.05) + 0.10 * Math.cos(y * Math.PI));
      if (i >= 0 && i < 28 && up > 0) { if (up < lit) put({ d: up > lit - 3.6 ? [170, 220, 90] : [84, 180, 34], s: [40, 40, 40], g: 200 }, block); else if (up < 54) put({ d: [20, 40, 38], s: [50, 54, 56], g: 230 }, block, 0.6); } put('white', Math.max(Math.abs(y - 197) - 0.5, Math.abs((x - 60) / 14 - Math.round((x - 60) / 14)) * 14 - (i % 7 ? 0.5 : 1.2)), 0.5);
      l = blend(l, look('white'), 0.9 * text('rx7', (x - 330) / 100, (y - 126) / 30, m / 100)); l = blend(l, look('white'), 0.75 * word(0, 3, 110, 130, 104, 17, 2)); l = blend(l, look('amber'), 0.9 * word(2, 3, 226, 130, 104, 17, 2));
    }
    for (let i = 0; i < 6; i++) for (const r of [246, 276]) { // buttons: a dark gap round each, light from above on the rounded edge, a printed word, a small lamp
      const X = x - 86 - i * 68, Y = y - r, d = rr(X, Y, 27, 10, 4); if (d > 3) continue; put('dark', d - 1.6); put(tint(look('button'), 0.55 * (1 - 0.018 * Y + 0.06 * grain)), d); put(tint(look('button'), Y < 0 ? 1.15 : 0.30), Math.abs(d + 0.9) - 0.5, Math.min(1, Math.abs(Y) / 8)); l = blend(l, look('white'), 0.75 * word(i, r === 246 ? 0 : 1, 86 + i * 68, r, 54, 18));
      put((i * 5 + (r === 246 ? 1 : 0)) % 6 === 1 ? look('lime') : tint(look('dark'), 1.5), Math.hypot(X - 21, Y + 5) - 1.3); }
    [128, 256, 384].forEach((c, i) => { // knobs: a scale round the skirt, a milled edge, a turned cap
      const X = x - c, Y = y - 338, r = Math.hypot(X, Y), a = Math.atan2(Y, X); if (r > 46) return; const scale = a / TAU * 24, low = Y > 22 && Math.abs(X) < 26; if (!low) put('white', Math.max(Math.abs(r - 36.5) - (Math.round(scale) % 3 ? 1.3 : 2.4), near(scale) * TAU / 24 * r - 0.5), 0.6);
      put('black', r - 31); put(tint(look('trim'), 1.1 - 0.9 * Y / 31 * soft(26, 31, r)), Math.abs(r - 29.4) - 1.2); put(tint(look('trim'), 0.9 + 0.75 * Math.cos(a * 44) - 0.4 * Y / 27), Math.abs(r - 24.6) - 2.5); put(tint(look('alu'), 0.72 * (1 + 0.20 * Math.cos(2 * a + 1.2) + 0.09 * noise(r * 1.4, 3.5, 74 + i) - 0.35 * soft(19.5, 22, r) * Y / 22)), r - 22); put('white', rr(X, Y + 12, 1.6, 8.5, 1)); });
    [128, 256, 384].forEach((c, i) => { l = blend(l, look('white'), 0.65 * word(i, 2, c, 377, 54, 15)); }); return l;
  },
  grille(s, t, px, py) { // the cooler behind the mesh, 0.42 m square: flat tubes with folded fins between them, dim, because it stands in the shade
    const v = t * 26, y = v - Math.floor(v), u = s * 112, half = Math.abs(y - 0.5), f = clamp(half < 0.13 ? 0 : y < 0.5 ? (y + 0.37) / 0.74 : (y - 0.63) / 0.74), a = near(u + 0.5 * f), b = near(u - 0.5 * f), w = 112 * px, k = 0.75 + 0.25 * noise(s * 14, t * 9, 6) + 0.05 * noise(s * 60, v, 75); // the fins run to and fro from one tube to the next
    const fin = 1.45 * fill(a - 0.07, w) + 0.75 * fill(b - 0.07, w), tube = fill(half - 0.13, 26 * py); return blend({ d: [17, 17, 18].map(c => c * (0.50 + 1.05 * fin) * k), s: [26, 26, 27].map(c => c * (0.40 + 1.05 * fin)), g: 50 }, { d: [52, 53, 55].map(c => c * k * (1 - 2.6 * (y - 0.5))), s: [92, 93, 95].map(c => c * (1 - 2.2 * (y - 0.5))), g: 90 }, tube); },
  heat(s, t, px, py) { const c = [[92, 66, 42], [84, 58, 38], [70, 50, 40], [62, 50, 48], [58, 52, 54], [66, 56, 46]], u = clamp(s + 0.03 * noise(s * 9, t * 5, 76)) * 4.999, i = Math.floor(u), k = 1 - 0.55 * soft(0.45, 1, t), f = 0.09 * noise(s * 12, t * 120, 77) + 0.06 * noise(s * 60, t * 60, 78); return { d: mix(c[i], c[i + 1], u - i).map(v => v * 0.80 * k * (1 + f)), s: mix(c[i], c[i + 1], u - i).map(v => v * 1.05 * k * (1 + 1.4 * f)), g: 120 + 90 * f }; }, // burnt dark bronze, brushed round the pipe, darker towards the inside
  discFace(s, t, px) { // brake disc, 0.35 m: ground iron with fine rings, eight curved slots and rows of drilled holes; heat has darkened the two edges of the path
    const x = 2 * s - 1, y = 1 - 2 * t, r = Math.hypot(x, y), a = Math.atan2(y, x), m = 2 * px, wide = noise(r * 26, 1.5, 7), path = soft(0.60, 0.66, r) * (1 - soft(0.95, 0.985, r));
    // The lathe left rings of half a millimetre to one millimetre. The pads cut a few deeper ones, and short arcs that begin and end.
    const lathe = 0.5 * noise(r * 235, 5.5, 2) + 0.8 * noise(r * 430, 7.5, 3), arcs = round(r * 190, a / TAU + 0.5, 46, 79), deep = Math.max(0, noise(r * 74, 9.5, 80) - 0.45), k = 0.92 + 0.09 * lathe + 0.06 * arcs + 0.10 * wide - 0.35 * deep; let l = { d: mix([34, 33, 33], [66, 66, 68], path).map(v => v * k), s: mix([54, 52, 50], [138, 138, 141], path).map(v => v * k), g: 120 + 40 * path + 16 * lathe * path + 10 * arcs * path };
    const turn = (n, off) => { const w = a / TAU * n + off; return (w - Math.floor(w) - 0.5) * TAU / n * r; }, u = turn(8, 0.9 * r), slot = rr(r - 0.785, u, 0.140, 0.0085, 0.0085); l = blend(l, tint(look('steel'), 1.25), 0.65 * fill(Math.abs(slot - 0.004) - 0.0022, m)); l = blend(l, look('dark'), fill(slot, m)); l = blend(l, look('iron'), 0.7 * fill(Math.max(slot + 0.004, Math.abs(u + 0.004) - 0.0018), m));
    for (const q of [0.68, 0.745, 0.81, 0.875, 0.935]) { if (Math.abs(r - q) > 0.03) continue; for (const e of [0.30, 0.70]) { const w = turn(8, 0.9 * r + e), d = Math.hypot(r - q, w) - 0.0145; l = blend(l, look('iron'), 0.8 * fill(Math.abs(d - 0.0052) - 0.0010, m)); l = blend(l, tint(look('steel'), 1.35), 0.85 * fill(Math.abs(d - 0.0022) - 0.0024, m)); l = blend(l, look('dark'), fill(d, m)); } } // each hole has a bright slope round it, cut after drilling
    return blend(l, tint(look('dark'), 1 + 0.2 * lathe), 1 - soft(0.585, 0.60, r)); },
  badge(s, t, px, py) { const at = d => text('rx7', s * 1.5 - 0.05, t * 1.3 - 0.15 + d, 1.5 * px), k = at(0); return blend(tint(look('chrome'), 1 + 0.05 * noise(s * 30, t * 125, 81) + 0.5 * (at(-0.02) - k) * (1 - k)), look('black'), k); },
  sideLamp(s, t, px, py) { const r = Math.hypot(2 * s - 1, 2 * t - 1), v = dome(s * 22, t * 11, 22 * px), k = (1 - 0.25 * soft(0.6, 1, r)) * (1 + 0.09 * v * (1 - soft(0.80, 0.86, r)) - 0.20 * fill(Math.abs(r - 0.88) - 0.012, 2 * px)); return { d: [225 * k, 60 * k, 20 * k], s: [84, 60, 52].map(c => c * (1 + 0.25 * v)), g: 242, e: [190 * k, 46 * k, 4] }; }, // deep orange, smooth from two steps away, small cushions inside the glass
  // What the driver's side of a mirror shows: sky, a row of trees, road, and on the inner side the car's own flank. The game only mirrors its blurred
  // surroundings on it, and that alone looks like a grey plate. s = 0 is the outer end.
  mirror(s, t, px, py) {
    const far = 0.47 + 0.015 * noise(s * 4, 3.5, 12), crown = noise(s * 30, 7.5, 14) + 0.5 * noise(s * 74, 2.5, 82) + 0.3 * noise(s * 170, 4.5, 83), trees = far - 0.045 - 0.055 * (0.5 + 0.5 * noise(s * 11, 1.5, 13)) - 0.03 * (0.5 + 0.4 * crown), cloud = soft(0.1, 0.9, noise(s * 5, t * 16, 84) + 0.5 * noise(s * 13, t * 40, 85) + 0.25 * noise(s * 31, t * 90, 86));
    const deep = clamp((t - far) / (1 - far)), sky = mix(mix([70, 98, 124], [138, 150, 156], clamp(t / far)), [176, 184, 190], 0.40 * cloud), leaf = 1 + 0.35 * noise(s * 90, t * 130, 87) + 0.25 * noise(s * 200, t * 260, 88), road = mix([74, 73, 72], [50, 50, 51], deep).map(v => v * (1 + 0.09 * noise(s * (260 - 180 * deep), t * 300, 89) + 0.05 * noise(s * 9, t * 44, 90))), flank = 0.93 - 0.30 * Math.max(0, t - far) / (1 - far) - 0.10 * Math.max(0, far - t), m = 1.2 * px;
    let d = mix(sky, [20, 27, 17].map(v => v * leaf), soft(trees - 2 * py, trees + 2 * py, t)); d = mix(d, road, soft(far - 2 * py, far + 2 * py, t));
    for (const [at, w] of [[0.10, 0.012], [0.62, 0.008]]) { const mid = 0.40 + (at - 0.40) * deep * 1.9, on = at < 0.3 || (3.2 / (deep + 0.10)) % 1 < 0.45 ? 1 : 0; if (t > far) d = mix(d, [168, 168, 164], 0.8 * on * soft(0, 0.05, deep) * fill(Math.abs(s - mid) - w * (0.1 + deep), m)); } // white lines run to the horizon
    const line = 0.955 - 0.012 * t, body = t > far - 0.06 ? mix([104, 168, 14], [62, 104, 10], soft(far, 1, t)) : [16, 18, 20]; d = mix(d, mix(body, body.map(v => v * 0.55), soft(line - m, line + m, s)), soft(flank - m, flank + m, s) * soft(0.12, 0.20, t)); // window dark, door green
    if (s > flank && t > far - 0.06) d = mix(d, [18, 26, 8], 0.7 * fill(Math.abs(s - line) - 0.002, m) + 0.6 * fill(Math.abs(t - far + 0.052) - 0.006, m)); return { d, s: [128, 134, 142], g: 250 };
  },
  pedals(s, t, px) { // brushed plate with holes, each with a pressed rim that gives the shoe a hold
    const x = (s * 6) % 1 - 0.5, y = (t * 4) % 1 - 0.5, r = Math.hypot(x, y), m = 6 * px, l = tint(look('alu'), 1 + 0.10 * noise(s * 170, t * 9, 91) + 0.05 * noise(s * 60, t * 5, 92)); return blend(blend(l, tint(look('alu'), 1.05 - 1.7 * y), fill(Math.abs(r - 0.325) - 0.055, m)), tint(look('rubber'), 1 + 1.6 * y), fill(r - 0.27, m)); },
  // The dashboard laid out flat: s across the car from right to left, 1.42 m, t from the foot of the windscreen (0) down the front (1), 0.62 m.
  dashTop(s, t, px, py) {
    const X = (s - 0.5) * 1.42, x = Math.abs(X), y = t * 0.62, m = 1.42 * px, my = 0.62 * py, l0 = look('dash'), on = (l, w, d, k = 1, e = my) => blend(l, typeof w === 'string' ? look(w) : w, k * fill(d, e));
    // Moulded plastic with the skin of leather: soft flat cells with narrow creases between them.
    const crease = Math.exp(-((cells(X / 0.0062, y / 0.0048, 5) / 0.20) ** 2)) - 0.372, skin = -0.15 * crease + 0.04 * noise(X / 0.0140, y / 0.0110, 94) + 0.03 * grit(s, t, px, 95);
    let l = { d: l0.d.map(v => v * (1 + skin + 0.10 * noise(s * 7, t * 5, 6)) * (1.10 - 0.18 * t)), s: l0.s.map(v => v * (1 + 1.2 * skin)), g: l0.g + 30 * skin };
    const slot = rr(x - 0.265, y - 0.040, 0.200, 0.011, 0.005); l = on(l, tint(look('trim'), 0.75 + 0.75 * soft(0.027, 0.053, y)), slot - 0.004); l = on(l, 'trim', slot - 0.0025); l = on(l, 'dark', slot); if (slot < -0.001) { const f = x / 0.010 - Math.floor(x / 0.010) - 0.5; l = on(l, tint(look('trim'), 1.1 - 1.6 * f), Math.abs(f) * 0.010 - 0.0017, 1, m); } // slots that blow air at the windscreen, with thin fins
    const b = y / 0.0065, a = x / 0.0075 + Math.floor(b) % 2 / 2, hole = Math.hypot((a - Math.floor(a) - 0.5) * 0.0075, (b - Math.floor(b) - 0.5) * 0.0065), cone = Math.hypot(x - 0.590, y - 0.105); l = on(l, tint(look('trim'), 1.45 - 0.70 * soft(0.060, 0.150, y)), Math.abs(cone - 0.0475) - 0.0016, 0.9); l = on(l, 'trim', cone - 0.046, 0.8); if (cone < 0.042) l = on(l, 'dark', hole - 0.0021, 1, 1.2 * my); // small loudspeakers in the corners
    l = tint(l, 1 - 0.35 * Math.exp(-(((y - 0.232) / 0.0040) ** 2))); l = on(l, 'dark', Math.abs(y - 0.232) - 0.0011, 0.9); // seam over the front edge, a row of stitches on both sides of it
    for (const q of [0.224, 0.240]) { l = on(l, 'dark', capsule(X, y - q - 0.0010, 0.0100, 0.0074, 0.0030), 0.5); l = on(l, tint(look('button'), 0.95), capsule(X, y - q, 0.0100, 0.0066, 0.0020), 0.8); } return l;
  },
  steer(s, t, px) { // horn button, 62 mm: glossy black with a red ring, fine turned lines, a milled rim
    const x = 2 * s - 1, y = 2 * t - 1, r = Math.hypot(x, y), m = 2 * px, a = Math.atan2(y, x), rings = noise(r * 95, 1.5, 96); let l = tint(look('glossBlack'), 1 + 0.25 * rings); l = blend(l, tint(look('red'), 1 + 0.10 * rings), fill(Math.abs(r - 0.71) - 0.070, m)); for (const q of [0.632, 0.788]) l = blend(l, look('steel'), 0.75 * fill(Math.abs(r - q) - 0.007, m));
    l = blend(l, tint(look('trim'), 1 + 0.6 * Math.cos(a * 96)), 0.8 * fill(Math.abs(r - 0.925) - 0.035, m)); return blend(l, look('white'), text('rx7', (x + 0.42) / 0.84, (y + 0.17) / 0.34, m / 0.84)); },
};

// ---- putting the sheets together -------------------------------------------------------------------------------------------------
// Memory that several threads can write to at the same time, see the end of this file.
const blank = (w, h) => ({ w, h, px: Buffer.from(new SharedArrayBuffer(w * h * 4)) }), byte = v => v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v);
const put = (im, x, y, c, a = 255) => { const i = 4 * (y * im.w + x), p = im.px; p[i] = byte(c[0]); p[i + 1] = byte(c[1]); p[i + 2] = byte(c[2]); p[i + 3] = byte(a); };
function partsStart() { // black everywhere, and the squares of plain colour. Plain on purpose: a part reads one small spot of its square, a pattern would smear
  const k = L.SHARP.parts, N = L.SIZE * k, im = { diff: blank(N, N), spec: blank(N, N), glow: blank(N, N) }, all = (l, X, Y, n) => { for (let y = Y; y < Y + n; y++) for (let x = X; x < X + n; x++) { put(im.diff, x, y, l.d); put(im.spec, x, y, l.s, l.g); put(im.glow, x, y, BLACK); } };
  all(look('black'), 0, 0, N); for (const name of L.NAMES) all(look(name), ...L.cell(name).map(v => v * k), L.CELL * k); return im;
}
const EVEN = new Set(['lampBulb', 'lampShield', 'fogLens', 'heat', 'tailField', 'headlampUp']); // soft pictures, and one that no part shows now: one sample in the middle of a pixel is enough. The others take four
function partsArea(im, name) { // the outer unit repeats what lies inside
  const k = L.SHARP.parts, [X, Y, w, h] = L.AREA[name], f = DRAW[name], px = 1 / (w - 3) / k, py = 1 / (h - 3) / k, n = EVEN.has(name) ? 1 : 2, q = 1 / (n * n), d = [0, 0, 0], s = [0, 0, 0], e = [0, 0, 0], more = v => v > 0 ? v * q : 0;
  for (let y = 0; y < h * k; y++) for (let x = 0; x < w * k; x++) {
    let g = 0; d.fill(0); s.fill(0); e.fill(0);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const l = f(clamp(((x + (i + 0.5) / n) / k - 1.5) / (w - 3)), clamp(((y + (j + 0.5) / n) / k - 1.5) / (h - 3)), px, py); for (let c = 0; c < 3; c++) { d[c] += more(l.d[c]); s[c] += more(l.s[c]); if (l.e) e[c] += more(l.e[c]); } g += l.g * q; }
    put(im.diff, X * k + x, Y * k + y, d); put(im.spec, X * k + x, Y * k + y, s, g); put(im.glow, X * k + x, Y * k + y, e);
  }
}
// Polished aluminium. In this game a metal looks bright through what it mirrors, not through its colour: with a colour of 112 the wheels were an
// even dull grey on the track (docs/images/car-rx7.jpg). The donor's own lip has 64, mirror 208, sharpness 176 in the same material, and that one
// looks polished (docs/images/car-mx5.jpg). See also visuals/materials.md. The flat spokes look sideways at dark trees, so they keep a little more
// colour than the lip. Squares: the order is SQUARE in parts/wheels.js.
const POLISH = { d: [58, 59, 62], s: [242, 243, 245], g: 244 }, FACE = { d: [82, 83, 86], s: [238, 239, 241], g: 226 }, SQUARES = [[[74, 75, 77], [204, 205, 208], 160], [[62, 63, 66], [212, 213, 216], 215], [[5, 5, 5], [14, 14, 14], 20], [[14, 14, 14], [26, 26, 26], 20], [[90, 91, 93], [170, 171, 173], 90], [[9, 9, 10], [56, 56, 60], 235], [[52, 53, 56], [160, 161, 166], 210], [[42, 43, 45], [240, 241, 243], 250]];
// The four bands of the rim, 128 lines each: lip, the deep wall behind it, inner ring, black barrel. The wall is polished too: on photos 01, 02 and 05
// it shows the bright sky in its lower half and the dark ground in the upper one, as only a mirror does. Towards the bottom it gets duller, there is
// less light down there.
const WALL = { d: [36, 37, 39], s: [226, 227, 230], g: 240 }, DEEP = { d: [24, 24, 26], s: [150, 152, 156], g: 226 }, BANDS = [POLISH, WALL, POLISH, { d: [20, 20, 22], s: [52, 53, 56], g: 120 }];
const FLAT = [128, 128, 0], line = (r, t, s) => 0.6 * noise(r / 1.3, t * 9, s) + 0.4 * noise(r / 5, t * 5, s + 1), cloud = (x, y, s) => 0.7 * noise(x / 70, y / 70, s) + 0.3 * noise(x / 23, y / 23, s + 1); // cloud: large soft patches, no polished metal is the same all over
function wheelStar(im) { // the star, on the left half: bright flat faces, cut on a lathe after casting, so fine marks run round the middle
  const { diff, spec, nmp } = im, H = diff.h, k = H / 1024;
  for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) {
    const dx = (x + 0.5) / H * 2 - 1, dy = 1 - (y + 0.5) / H * 2, r = Math.hypot(dx, dy), t = Math.atan2(dx, dy) / TAU + 0.5;
    // Short strokes on the arms, whole rings on the round middle. The normal map tilts by two or three steps of 255, no more: this is polished.
    const hub = 1 - soft(0.30, 0.36, r), f = round(r * 740, t, 420, 51) * (1 - hub) + noise(r * 620, 2.5, 52) * hub, g = line(r * 512, t * 20, 11) * (1 - 0.6 * hub), v = 1 + 0.03 * g + 0.045 * f, tilt = 3.2 * (round(r * 620, t, 300, 53) * (1 - hub) + 1.2 * noise(r * 620, 7.5, 54) * hub) / (r || 1);
    put(diff, x, y, times(FACE.d, v)); put(spec, x, y, times(FACE.s, 1 + 0.012 * g + 0.022 * f), FACE.g + 7 * g + 11 * f + 14 * cloud((x + 0.5) / k - 0.5, (y + 0.5) / k - 0.5, 31)); put(nmp, x, y, [128 + tilt * dx, 128 - tilt * dy, 0]);
  }
}
function wheelRim(diff, spec, nmp) { // the bands of the rim and the plain squares, on the right half. Without nmp: the spinning wheel, with half the marks
  const H = diff.h, k = H / 1024, q = nmp ? 1 : 0.5;
  for (let y = 0; y < H; y++) for (let x = H; x < 2 * H; x++) {
    if (y >= H / 2) { const [d, s, g] = SQUARES[Math.floor((x - H) / (256 * k)) + 4 * Math.floor((y - H / 2) / (256 * k))]; put(diff, x, y, d); put(spec, x, y, s, g); if (nmp) put(nmp, x, y, FLAT); continue; } // one spot each for nuts, holes and caps: plain, as on the parts sheet
    const Y = (y + 0.5) / k - 0.5, X = (x + 0.5 - H) / H, g = line(Y, X * 3, 21), w = (y + 0.5) / (128 * k), i = Math.min(3, Math.floor(w)), side = w - i < 0.5 ? -1 : 1, band = j => j === 1 ? blend(WALL, DEEP, soft(1.25, 1.95, w)) : BANDS[j], b = band(i), next = band(clamp(i + side, 0, 3)), t = 0.5 * (1 - soft(0, 0.03, Math.abs(w - i - (side > 0 ? 1 : 0)))), much = b === POLISH ? 1 : 0.4, turn = X * TAU, haze = i < 3 ? 8 * noise(3 + 2.5 * Math.cos(turn), 3 + 2.5 * Math.sin(turn), 41 + i) : 0;
    const f = nmp ? 0.7 * noise(Y * 1.45, 3.5, 55) + 0.5 * round(Y * 1.45, X, 90, 56) : 0; // the lathe leaves rings: closed lines all the way round, a little stronger and weaker on the way
    put(diff, x, y, times(mix3(b.d, next.d, t), 1 + 0.03 * q * much * g + 0.035 * much * f)); put(spec, x, y, times(mix3(b.s, next.s, t), 1 + 0.010 * q * g + 0.018 * f), b.g + (next.g - b.g) * t + 6 * q * much * g + q * haze + 7 * much * f);
    if (nmp) put(nmp, x, y, [128, 128 + (i === 3 ? 3.5 : 2.4) * (0.8 * noise(Y * 1.45, 8.5, 57) + 0.4 * round(Y * 1.45, X, 90, 58)), 0]);
  }
}
function wheelBlur({ blurDiff, blurSpec }) { // the spinning wheel: arms as a veil
  const H = blurDiff.h, fans = blurTexture(H); for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) { put(blurDiff, x, y, FACE.d, fans[4 * (y * H + x) + 3]); put(blurSpec, x, y, times(FACE.s, 0.9), 150); } wheelRim(blurDiff, blurSpec, null);
}
function tyrePaint({ diff, spec, nmp }) { // two dark walls, one ring inside the other, with raised lines and lettering. h: way from the bead to the tread, a part of the width
  const N = diff.w, k = N / 1024, px = 1 / N, high = new Float32Array(N * N), mark = new Float32Array(N * N), split = (L.TYRE.front[1] + L.TYRE.rear[0]) / 2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const X = (x + 0.5) / N - 0.5, Y = (y + 0.5) / N - 0.5, r = Math.hypot(X, Y), a = Math.atan2(Y, X) / TAU, h = r - (r > split ? L.TYRE.rear : L.TYRE.front)[0]; if (h < -0.004 || h > 0.118) continue;
    const c = a * 180 - Math.floor(a * 180), u = X * 1024 + 512, v = Y * 1024 + 512, i = y * N + x, lines = m => { const wide = m * 180 / TAU / r, edge = d => fill(Math.abs(h - d) - 0.0005, m), block = 0.6 * fill(Math.abs(h - 0.105) - 0.006, m) * fill(Math.abs(c - 0.21) - 0.21, wide), sipe = fill(Math.abs(c - 0.21) - 0.030, wide) * fill(Math.abs(h - 0.1055) - 0.0042, m); // blocks at the shoulder, each with a thin cut
    const ribs = 0.20 * fill(Math.abs(h - 0.0915) - 0.0042, m) * (0.5 + 0.5 * Math.cos(a * 720 * TAU)) + 0.14 * fill(Math.abs(h - 0.0345) - 0.0030, m) * (0.5 + 0.5 * Math.cos(a * 540 * TAU)); // bands of fine upright ribs above and below the lettering
    const rings = 0.20 * fill(Math.abs(h - 0.0787) - 0.0026, m) * (0.5 + 0.5 * Math.cos((h - 0.0787) / 0.0017 * TAU)); return Math.max(block * (1 - 0.8 * sipe), ribs, rings, 0.8 * edge(0.0835), 0.8 * edge(0.0295)); }; // rings: three fine ones over the lettering
    mark[i] = Math.max(ink(u, v, 1.1 / k), lines(0.75 * px)); high[i] = Math.max(ink(u, v, 3.2 / k), lines(1.9 * px)); // the colour has a sharp edge. The height gets a slope of three pixels, a jump would be lost between two of them
  }
  const steep = 46 * k; // slope of the flanks in the normal map. A pixel is k times smaller than it was with one pixel for a unit, so the same height is k times as steep
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const at = (i, j) => high[Math.min(N - 1, Math.max(0, y + j)) * N + Math.min(N - 1, Math.max(0, x + i))], h = mark[y * N + x], gx = at(1, 0) - at(-1, 0), gy = at(0, 1) - at(0, -1), rim = Math.min(1, Math.hypot(gx, gy)), grain = 0.6 * noise(x / k, y / k, 5) + 0.6 * hash(x, y, 6), tone = 15 * h + 3 * rim;
    put(diff, x, y, [20 * (1 + 0.06 * grain) + tone, 20 * (1 + 0.06 * grain) + tone, 21 * (1 + 0.06 * grain) + tone]); const s = 22 * (1 + 0.05 * grain) + 16 * h + 4 * rim; put(spec, x, y, [s, s, s], 24 + 22 * h); put(nmp, x, y, [128 - steep * gx + 1.6 * hash(x, y, 7), 128 - steep * gy + 1.6 * hash(x, y, 8), 0]);
  }
}
// Every sheet: its empty pictures, and the steps that fill them. No step touches the pixels of another one, so it does not matter in which order and in
// which thread they run: the files are always the same.
const SHEETS = {
  parts: { start: partsStart, steps: Object.keys(L.AREA), paint: partsArea },
  wheel: { start: () => { const H = 1024 * L.SHARP.wheel, B = 1024 * L.SHARP.blur; return { diff: blank(2 * H, H), spec: blank(2 * H, H), nmp: blank(2 * H, H), blurDiff: blank(2 * B, B), blurSpec: blank(2 * B, B) }; }, steps: ['star', 'rim', 'blur'], paint: (im, step) => step === 'star' ? wheelStar(im) : step === 'rim' ? wheelRim(im.diff, im.spec, im.nmp) : wheelBlur(im) },
  tyre: { start: () => { const N = 1024 * L.SHARP.tyre; return { diff: blank(N, N), spec: blank(N, N), nmp: blank(N, N) }; }, steps: ['all'], paint: im => tyrePaint(im) },
};
const draw = (names = Object.keys(SHEETS)) => Object.fromEntries(names.map(n => { const { start, steps, paint } = SHEETS[n], im = start(); for (const s of steps) paint(im, s); return [n, im]; })); // everything in this thread, for kit/rx7/studio.js
// Game file name, kind of compression, levels left out at the top (the glow and the blur pictures are half as wide as they are drawn).
const FILES = {
  parts: { diff: ['diff', 'DXT5', 0], spec: ['spec', 'DXT5', 0], glow: ['glow', 'DXT5', 1] },
  wheel: { diff: ['diff', 'DXT5', 0], spec: ['spec', 'DXT5', 0], nmp: ['nmp8888', 'BC5U', 0], blurDiff: ['blur_diff', 'DXT5', 1], blurSpec: ['blur_spec', 'DXT5', 1] },
  tyre: { diff: ['diff', 'DXT5', 0], spec: ['spec', 'DXT5', 0], nmp: ['nmp8888', 'BC5U', 0] },
};
module.exports = { draw, FILES, readPng };

// ---- as a program: up to four threads share the steps, and then the packing of the finished pictures ------------------------------
function save(im, file, kind, from) {
  if (kind) return fs.writeFileSync(file, require('../../f40/wheel-material/dds.js').write(im, kind, { from }));
  const rgb = Buffer.alloc(im.w * im.h * 3); for (let i = 0; i < im.w * im.h; i++) for (let c = 0; c < 3; c++) rgb[3 * i + c] = im.px[4 * i + c]; fs.writeFileSync(file, require('../../../tools/render.js').png(im.w, im.h, rgb));
}
if (!T.isMainThread && T.workerData === 'rx7 textures') {
  const own = im => ({ ...im, px: Buffer.from(im.px.buffer) }); // a buffer comes through as a plain array of bytes
  T.parentPort.on('message', ({ sheet, step, pictures, file, im, kind, from }) => { if (file) save(own(im), file, kind, from); else SHEETS[sheet].paint(Object.fromEntries(Object.entries(pictures).map(([k, v]) => [k, own(v)])), step); T.parentPort.postMessage('done'); });
} else if (require.main === module) {
  const args = process.argv.slice(2), i = args.indexOf('--only'), only = i < 0 ? null : args.splice(i, 2)[1].split(','), asPng = args[0] === '--png', to = (asPng ? args[1] : args[0]) || path.join(__dirname, 'dds'), jobs = [], files = [];
  for (const sheet of Object.keys(FILES)) {
    const list = Object.entries(FILES[sheet]).filter(([, [name]]) => !only || only.includes(sheet) || only.includes(`${sheet}_${name.replace('8888', '')}`)); if (!list.length) continue;
    const pictures = SHEETS[sheet].start(), left = { n: SHEETS[sheet].steps.length }, done = () => { if (!--left.n) jobs.unshift(...list.map(([k, [name, kind, from]]) => ({ im: pictures[k], kind: asPng ? null : kind, from, file: path.join(to, `drift_rx7_${sheet}_${name}.${asPng ? 'png' : 'dds'}`) }))); };
    files.push(...list); for (const step of SHEETS[sheet].steps) jobs.push({ sheet, step, pictures, done });
  }
  if (!files.length) { console.error('--only knows: ' + Object.keys(FILES).flatMap(n => [n, ...Object.values(FILES[n]).map(([f]) => `${n}_${f.replace('8888', '')}`)]).join(', ')); process.exit(1); }
  fs.mkdirSync(to, { recursive: true }); const idle = [], threads = Array.from({ length: Math.max(1, Math.min(4, os.availableParallelism() - 2)) }, () => new T.Worker(__filename, { workerData: 'rx7 textures' })); let busy = 0;
  const next = () => { while (idle.length && jobs.length) { const w = idle.pop(), { done, ...job } = jobs.shift(); busy++; w.once('message', () => { busy--; if (done) done(); idle.push(w); next(); }); w.postMessage(job); } if (!busy && !jobs.length) for (const w of threads) w.terminate(); };
  for (const w of threads) { w.on('error', e => { throw e; }); idle.push(w); } next();
}
