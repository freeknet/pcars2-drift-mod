// Draws our own textures for the loose pieces of the RX-7. The same run always gives the same files.
//   node kit/rx7/textures/make-textures.js [folder]          writes the .dds files, by default next to this file into dds/
//   node kit/rx7/textures/make-textures.js --png <folder>    the same pictures as .png, to look at
// parts sheet (2048 x 2048) _diff, _spec, _glow; wheel sheet (2048 x 1024) _diff, _spec, _nmp, _blur_diff, _blur_spec; tyre sheet (1024 x 1024)
// _diff, _spec, _nmp. As in the stock files the mirror colour is in _spec and its sharpness in the alpha of _spec. _glow is the light of the
// lamps: black where nothing shines. What is where: sheet.js. All writing comes from text.png, see draw-text.ps1.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), L = require('./sheet.js'), { blurTexture } = require('../parts/wheels.js');
const TAU = Math.PI * 2, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b, c = 0) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 2147483647); h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 16, 1911520717); return ((h ^ h >>> 15) >>> 0) / 2147483648 - 1; };
const noise = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), t = v => v * v * (3 - 2 * v), a = t(x - i), b = t(y - j), m = (p, q, k) => p + (q - p) * k; return m(m(hash(i, j, s), hash(i + 1, j, s), a), m(hash(i, j + 1, s), hash(i + 1, j + 1, s), a), b); };
function readPng(file) { // 8 bits per channel, not interlaced: what System.Drawing writes
  const b = fs.readFileSync(file), w = b.readUInt32BE(16), h = b.readUInt32BE(20), n = { 0: 1, 2: 3, 6: 4 }[b[25]], idat = []; for (let p = 8; p < b.length;) { const l = b.readUInt32BE(p); if (b.toString('latin1', p + 4, p + 8) === 'IDAT') idat.push(b.subarray(p + 8, p + 8 + l)); p += l + 12; }
  const raw = zlib.inflateSync(Buffer.concat(idat)), row = w * n, px = Buffer.alloc(row * h);
  for (let y = 0; y < h; y++) { const f = raw[y * (row + 1)]; for (let x = 0; x < row; x++) { const v = raw[y * (row + 1) + 1 + x], a = x >= n ? px[y * row + x - n] : 0, u = y ? px[(y - 1) * row + x] : 0, c = x >= n && y ? px[(y - 1) * row + x - n] : 0, q = a + u - c, pa = Math.abs(q - a), pu = Math.abs(q - u), pc = Math.abs(q - c); px[y * row + x] = v + [0, a, u, a + u >> 1, pa <= pu && pa <= pc ? a : pu <= pc ? u : c][f]; } }
  return { w, h, at: (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : px[(y | 0) * row + (x | 0) * n] / 255 };
}
const TEXT = readPng(path.join(__dirname, 'text.png')), BOX = { plate: [1032, 8, 900, 76], strip: [1032, 116, 420, 44], rx7: [1480, 116, 300, 90], efini: [1800, 116, 200, 90] };
const text = (name, s, t) => { if (s < 0 || t < 0 || s > 1 || t > 1) return 0; const [x, y, w, h] = BOX[name], X = x + s * w, Y = y + t * h; return (TEXT.at(X - 0.6, Y) + TEXT.at(X + 0.6, Y) + TEXT.at(X, Y - 0.6) + TEXT.at(X, Y + 0.6)) / 4; };
const look = name => { const [d, s, g] = L.PLAIN[name]; return { d, s, g }; }, blend = (a, b, t) => ({ d: mix(a.d, b.d, t), s: mix(a.s, b.s, t), g: a.g + (b.g - a.g) * t, e: a.e || b.e ? mix(a.e || [0, 0, 0], b.e || [0, 0, 0], t) : undefined });
const tint = (l, k) => ({ ...l, d: l.d.map(v => v * k) }), rr = (x, y, w, h, r) => { const a = Math.abs(x) - w + r, b = Math.abs(y) - h + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; }; // distance to a rounded box, negative inside

// ---- the drawn areas of the parts sheet: (s, t) from 0 to 1, t = 0 on top. px is one pixel -------------------------------------
function plateArt(s, t, px) { // 332 x 180 mm: a low white plate with one line of wide letters, a small tag above it and a strip below (photos 00, 03, 05)
  const x = (s - 0.5) * 0.332, y = (t - 0.5) * 0.180, m = 0.332 * px, on = (w, d, k = 1) => { l = blend(l, w, k * (1 - soft(-m, m, d))); }; let l = look('black');
  on(look('number'), rr(x, y + 0.010, 0.1605, 0.0690, 0.004)); l = blend(l, look('black'), text('plate', (x + 0.151) / 0.302, (y + 0.0155) / 0.0212)); for (const q of [-1, 1]) for (const r of [-0.069, 0.049]) on(look('steel'), Math.hypot(x - q * 0.150, y - r) - 0.0022);
  on(look('number'), rr(x, y + 0.0835, 0.047, 0.0052, 0.001)); on(look('black'), Math.hypot(x - 0.006, y + 0.0835) - 0.0036);
  const f = [x + 0.088, y - 0.0755]; if (Math.abs(f[0]) < 0.053 && Math.abs(f[1]) < 0.0095) { const a = ((f[0] + f[1] * 0.9) / 0.0165 % 1 + 1) % 1; l = blend(look('number'), { d: [186, 22, 26], s: [40, 40, 40], g: 90 }, soft(0.42, 0.50, a) * (1 - soft(0.94, 1, a))); }
  return blend(l, look('number'), text('strip', (x + 0.018) / 0.158, (y - 0.0675) / 0.0165));
}
const lampRed = (s, t) => { // one round tail lamp: red glass, a wide warm heart when it is lit, only a hint of rings
  const x = 2 * s - 1, y = 2 * t - 1, r = Math.hypot(x, y), ring = 0.5 + 0.5 * Math.cos(r * 40), core = 1 - soft(0.68, 1.0, r); let l = { d: mix([112, 8, 12], [214, 40, 28], 0.55 * core + 0.10 * ring), s: [72, 44, 44], g: 240 };
  l.e = mix([190, 16, 3], [255, 205, 62], clamp(core * (0.93 + 0.07 * ring))).map(v => v * (1 - 0.35 * soft(0.90, 1, r))); return l;
};
const DRAW = {
  headlamp(s, t) { // square lamp: the polished bowl with soft upright flutes; it mirrors the dark road in its lower half
    const x = 2 * s - 1, y = 2 * t - 1, bowl = Math.exp(-(x * x * 0.8 + y * y * 1.1)), r = Math.hypot(x, y * 0.7), core = Math.exp(-r * r * 7), edge = Math.max(Math.abs(x) ** 4, Math.abs(y) ** 4), sky = 0.5 - 0.5 * y;
    const flute = 0.5 + 0.5 * Math.cos(x * TAU * 9), road = Math.exp(-(((y - 0.30 - 0.25 * x * x) / 0.20) ** 2)), top = Math.exp(-(((y + 0.78) / 0.22) ** 2)), k = 0.66 + 0.16 * flute + 0.16 * sky - 0.40 * road - 0.26 * top;
    let l = { d: [150, 154, 161].map(v => v * k * (1 - 0.30 * edge)), s: [206, 208, 212].map(v => v * (0.80 + 0.20 * bowl)), g: 246, e: [255, 249, 236].map(v => v * (0.86 + 0.10 * bowl + 0.08 * core) * (1 - 0.06 * edge)) }; // lit it is one even white, as on photos 04 and 05
    return blend(l, { d: [212, 214, 218], s: [200, 202, 206], g: 250, e: [255, 252, 242] }, 0.25 * (1 - soft(0.10, 0.20, r)));
  },
  // The bulb and the small cap in front of it. Both shine with the lamp: without a glow of their own they would be a dark spot in the white.
  lampBulb: () => ({ d: [214, 216, 220], s: [120, 122, 126], g: 240, e: [255, 253, 246] }),
  lampShield(s, t) { const k = 0.80 + 0.20 * Math.sin(Math.PI * clamp(t)); return { d: [128, 131, 137].map(v => v * k), s: [206, 208, 212], g: 236, e: [246, 240, 226] }; },
  headlampUp: (s, t, px) => DRAW.headlamp(1 - s, t, px),
  tailOut: (s, t, px) => lampRed(s, t),
  tailField(s, t) { // smoked red glass round the two tail lamps: s runs from the inner end round to the fender
    const near = [0.20, 0.50].reduce((k, c) => Math.max(k, Math.exp(-(((s - c) / 0.23) ** 2 + ((t - 0.5) / 0.70) ** 2))), 0), f = 1, out = soft(1.0, 0.72, s) * soft(0, 0.05, s); return { d: mix([13, 6, 7], [112, 10, 12], near * (0.75 + 0.25 * f) * out + 0.10 * out), s: [70, 60, 61], g: 248, e: [215 * near * near * (0.8 + 0.2 * f) * out, 26 * near ** 3 * out, 4 * near * out] };
  },
  turnLens(s, t, px) { const f = 0.5 + 0.5 * Math.cos(s * 90), k = 0.7 + 0.3 * f; return { d: [224 * k, 104 * k, 14 * k], s: [80, 70, 60], g: 235, e: [255, 120, 10].map(v => v * (0.55 + 0.45 * f)) }; },
  fogLens(s, t) { const k = 0.75 + 0.25 * Math.sin(clamp(s) * Math.PI); return { d: [226 * k, 206 * k, 168 * k], s: [90, 88, 84], g: 200, e: [255 * k, 206 * k, 120 * k] }; }, // the warm strips over the rear plate
  plateFront: (s, t, px) => plateArt(s, t, px, true), plateRear: (s, t, px) => plateArt(s, t, px, false),
  centreBrake(s, t) { const n = (s * 3) % 1, seg = Math.min(n, 1 - n), led = Math.exp(-((n - 0.5) ** 2) * 9) * (0.75 + 0.25 * Math.exp(-((t - 0.5) ** 2) * 9)); const l = { d: mix([96, 6, 8], [214, 44, 24], led), s: [60, 40, 40], g: 238, e: mix([176, 12, 3], [255, 150, 36], led) }; return blend({ ...look('smoke'), e: [40, 2, 0] }, l, soft(0.01, 0.05, seg)); },
  reverse(s, t) { const f = Math.abs(((s * 16) % 1) - 0.5) * 2, k = (0.80 + 0.20 * f) * (0.88 + 0.12 * Math.cos((t - 0.35) * 3)); return { d: [222 * k, 224 * k, 227 * k], s: [90, 90, 92], g: 244, e: [255, 252, 244].map(v => v * k) }; }, // clear lens with upright ribs, white when reversing
  reflector(s, t) { const u = s * 44, v = t * 9, p = Math.abs(((u + (Math.floor(v) % 2) / 2) % 1) - 0.5) * 2, q = Math.abs((v % 1) - 0.5) * 2, k = 0.70 + 0.34 * (1 - Math.max(p, q)) + 0.10 * (1 - t); return { d: [178 * k, 13 * k, 18 * k], s: [84, 42, 42], g: 244, e: [70 * k, 2, 2] }; }, // small prisms
  carbon(s, t) { const u = s * 100, v = t * 128, i = Math.floor(u), j = Math.floor(v), over = ((i + j) % 4 + 4) % 4 < 2, a = over ? u - i : v - j, k = 0.35 + 0.65 * Math.sin(Math.PI * a), n = over ? 1 : 0.74; return { d: [23, 24, 26].map(c => c * (0.55 + 0.6 * k * n)), s: [58, 60, 63].map(c => c * (0.5 + 0.8 * k * n)), g: 170 }; }, // the back of the seats, 0.8 m round and 1 m high: threads of 8 mm both ways
  // A bucket seat laid out flat: s across it, t from the front of the cushion to the top of the back, 0.95 m. Suede on the raised sides, a quilted
  // panel in the middle with a seam and green stitches along it, dark where cushion and back meet.
  seat(s, t) {
    const x = Math.abs(2 * s - 1), y = t * 0.95, n = hash(Math.floor(s * 512), Math.floor(t * 512), 3), soft1 = noise(s * 9, t * 16, 4), fold = 1 - 0.45 * Math.exp(-(((t - 0.43) / 0.05) ** 2)), c = (y / 0.048 % 1 + 1) % 1, puff = Math.sin(Math.PI * c) ** 0.6, middle = 1 - soft(0.585, 0.605, x);
    let l = blend({ d: [31, 31, 34].map(v => v * (1 + 0.10 * n + 0.10 * soft1)), s: [34, 34, 36], g: 14 }, { d: [50, 50, 54].map(v => v * (0.46 + 0.62 * puff) * (1 + 0.12 * n)), s: [44, 44, 46], g: 22 }, middle);
    l = blend(l, look('dark'), 1 - soft(0.006, 0.014, Math.abs(x - 0.605))); if (((y / 0.011) % 1 + 1) % 1 < 0.62) l = blend(l, look('stitch'), 0.8 * (1 - soft(0.004, 0.010, Math.abs(x - 0.645))));
    return tint(l, fold);
  },
  gauges(s, t, px) { // five dials side by side behind one dark glass, the big rev counter in the middle
    let l = look('dark'), d = [[0.13, 0.62, 0.105, 2], [0.32, 0.55, 0.14, 1], [0.56, 0.50, 0.20, 0], [0.80, 0.42, 0.095, 3], [0.90, 0.70, 0.085, 4]]; l.e = [0, 0, 0];
    for (const [cx, cy, R, n] of d) { const x = (s - cx) / R, y = (t - cy) / (2 * R), r = Math.hypot(x, y), m = px / R; if (r > 1.12) continue; l = blend(l, { ...look('black'), e: [0, 0, 0] }, 1 - soft(1.02, 1.08, r)); l = blend(l, { ...look('alu'), e: [0, 0, 0] }, soft(0.98, 1.0, r) - soft(1.06, 1.08, r)); const v = r < 0.98 ? TEXT.at(1128 + n * 196 + x * 95, 340 + y * 95) : 0; l = blend(l, { d: [226, 230, 222], s: [20, 20, 20], g: 30, e: [60, 88, 44] }, v);
      const a = [0.4, -2.2, -2.9, -1.1, -1.6][n], along = x * Math.cos(a) + y * Math.sin(a), side = Math.abs(-x * Math.sin(a) + y * Math.cos(a)); if (along > -0.15 && along < 0.86) l = blend(l, { d: [232, 60, 20], s: [30, 20, 20], g: 40, e: [120, 24, 6] }, 1 - soft(0.022, 0.05, side)); if (n === 0 && r > 0.80 && r < 0.96 && x > 0.55 && y > -0.35 && y < 0.6) l = blend(l, { d: [196, 20, 16], s: [30, 20, 20], g: 40, e: [90, 6, 4] }, 0.75); l = blend(l, look('black'), 1 - soft(0.12, 0.16, r)); }
    return l;
  },
  centreDash(s, t, px) { // from the top: two vents, a screen, two rows of buttons, three knobs
    let l = tint(look('trim'), 0.8), x = s * 512, y = t * 384; const m = 1.2, put = (name, d, k = 1) => { l = blend(l, look(name), k * (1 - soft(-m, m, d))); };
    for (const c of [138, 374]) { put('dark', rr(x - c, y - 52, 104, 36, 10)); if (Math.abs(x - c) < 98 && Math.abs(y - 52) < 31) put('trim', Math.abs((y + 4) % 12 - 6) - 2.0); put('trim', rr(x - c, y - 52, 5, 34, 2)); }
    put('black', rr(x - 256, y - 160, 216, 56, 8)); put('screen', rr(x - 256, y - 160, 204, 46, 4)); if (Math.abs(x - 256) < 196 && Math.abs(y - 160) < 40) { const bar = Math.floor((x - 60) / 14), h = 18 + 14 * Math.abs(Math.sin(bar * 1.7)) + 6 * Math.abs(Math.sin(bar * 4.1)); if ((x - 60) % 14 < 9 && y > 194 - h) l = { d: [84, 180, 34], s: [40, 40, 40], g: 200 }; l = blend(l, look('white'), 0.9 * text('rx7', (x - 330) / 100, (y - 126) / 30)); }
    for (let i = 0; i < 6; i++) for (const r of [246, 276]) put('button', rr(x - 86 - i * 68, y - r, 27, 10, 4), 0.55); for (const c of [128, 256, 384]) { put('black', Math.hypot(x - c, y - 338) - 31); put('alu', Math.hypot(x - c, y - 338) - 22, 0.7); put('white', rr(x - c, y - 326, 2, 9, 1)); } return l;
  },
  grille(s, t) { // the cooler behind the mesh: flat tubes with fine fins between them, dim, because it stands in the shade
    const v = t * 13, y = v % 1, tube = 1 - soft(0.10, 0.16, Math.abs(y - 0.5)), fin = 0.5 + 0.5 * Math.cos(s * TAU * 74 + (Math.floor(v) % 2) * Math.PI), k = 0.75 + 0.25 * noise(s * 14, t * 9, 6); return blend({ d: [17, 17, 18].map(c => c * (0.5 + 0.8 * fin) * k), s: [26, 26, 27].map(c => c * (0.4 + 0.8 * fin)), g: 50 }, { d: [52, 53, 55].map(c => c * k), s: [92, 93, 95], g: 90 }, tube); },
  heat(s, t) { const c = [[92, 66, 42], [84, 58, 38], [70, 50, 40], [62, 50, 48], [58, 52, 54], [66, 56, 46]], u = clamp(s) * 4.999, i = Math.floor(u), k = 1 - 0.55 * soft(0.45, 1, t); return { d: mix(c[i], c[i + 1], u - i).map(v => v * 0.80 * k), s: mix(c[i], c[i + 1], u - i).map(v => v * 1.05 * k), g: 120 }; }, // burnt dark bronze, darker towards the pipe
  discFace(s, t) { // brake disc: ground iron with fine rings, eight curved slots and rows of drilled holes; heat has darkened the two edges of the path
    const x = 2 * s - 1, y = 1 - 2 * t, r = Math.hypot(x, y), a = Math.atan2(y, x), fine = hash(Math.floor(r * 420), 5, 2), wide = noise(r * 26, 1.5, 7), k = 0.92 + 0.07 * fine + 0.10 * wide, path = soft(0.60, 0.66, r) * (1 - soft(0.95, 0.985, r)); let l = { d: mix([34, 33, 33], [66, 66, 68], path).map(v => v * k), s: mix([54, 52, 50], [138, 138, 141], path).map(v => v * k), g: 120 + 40 * path };
    const turn = (n, off) => { const m = ((a / TAU * n + off) % 1 + 1) % 1 - 0.5; return m * TAU / n * r; }, u = turn(8, 0.9 * r), slot = rr(r - 0.785, u, 0.140, 0.0085, 0.0085); l = blend(l, look('dark'), 1 - soft(-0.004, 0.004, slot));
    for (const [q, off] of [[0.68, 0], [0.745, 0.17], [0.81, 0.34], [0.875, 0.51], [0.935, 0.68]]) for (const e of [0.30, 0.70]) { const d = Math.hypot(r - q, turn(8, 0.9 * r + e)) - 0.0145; void off; l = blend(l, look('steel'), 0.5 * (1 - soft(0.002, 0.008, Math.abs(d)))); l = blend(l, look('dark'), 1 - soft(-0.004, 0.004, d)); }
    return blend(l, look('dark'), 1 - soft(0.585, 0.60, r)); },
  badge(s, t, px) { return blend(look('chrome'), look('black'), text('rx7', s * 1.5 - 0.05, t * 1.3 - 0.15)); },
  sideLamp(s, t) { const r = Math.hypot(2 * s - 1, 2 * t - 1), k = 1 - 0.25 * soft(0.6, 1, r); return { d: [225 * k, 60 * k, 20 * k], s: [84, 60, 52], g: 242, e: [190 * k, 46 * k, 4] }; }, // smooth, deep orange
  // What the driver's side of a mirror shows: sky, a row of trees, road, and on the inner side the car's own flank. The game only mirrors its blurred
  // surroundings on it, and that alone looks like a grey plate. s = 0 is the outer end.
  mirror(s, t) {
    const far = 0.47 + 0.015 * noise(s * 4, 3.5, 12), trees = far - 0.045 - 0.055 * (0.5 + 0.5 * noise(s * 11, 1.5, 13)) - 0.03 * (0.5 + 0.5 * noise(s * 30, 7.5, 14)), sky = mix([70, 98, 124], [138, 150, 156], clamp(t / far)), road = mix([74, 73, 72], [50, 50, 51], clamp((t - far) / (1 - far))), flank = 0.93 - 0.30 * Math.max(0, t - far) / (1 - far) - 0.10 * Math.max(0, far - t);
    let d = mix(sky, [20, 27, 17], soft(trees - 0.012, trees + 0.012, t)); d = mix(d, road, soft(far - 0.008, far + 0.008, t));
    const line = 0.955 - 0.012 * t, body = t > far - 0.06 ? mix([104, 168, 14], [62, 104, 10], soft(far, 1, t)) : [16, 18, 20]; d = mix(d, s > line ? body.map(v => v * 0.55) : body, soft(flank - 0.008, flank + 0.008, s) * soft(0.12, 0.20, t)); // window dark, door green
    return { d, s: [128, 134, 142], g: 250 };
  },
  pedals(s, t) { const x = (s * 6) % 1 - 0.5, y = (t * 4) % 1 - 0.5; return blend(look('alu'), look('rubber'), 1 - soft(0.24, 0.30, Math.hypot(x, y))); },
  // The dashboard laid out flat: s across the car from right to left, 1.42 m, t from the foot of the windscreen (0) down the front (1), 0.62 m.
  dashTop(s, t) {
    const x = Math.abs(s - 0.5) * 1.42, y = t * 0.62, grain = hash(Math.floor(s * 512), Math.floor(t * 512), 5), l0 = look('dash'), on = (l, name, d, k = 1, m = 0.0015) => blend(l, look(name), k * (1 - soft(-m, m, d)));
    let l = { d: l0.d.map(v => v * (1 + 0.07 * grain + 0.10 * noise(s * 7, t * 5, 6)) * (1.10 - 0.18 * t)), s: l0.s.map(v => v * (1 + 0.08 * grain)), g: l0.g };
    const slot = rr(x - 0.265, y - 0.040, 0.200, 0.011, 0.005); l = on(l, 'trim', slot - 0.004); l = on(l, 'dark', slot); if (slot < -0.002) l = on(l, 'trim', Math.abs((x / 0.016 % 1 + 1) % 1 - 0.5) * 0.016 - 0.0018); // slots that blow air at the windscreen
    const hole = [(x / 0.0075 % 1 + 1) % 1 - 0.5, (y / 0.0075 % 1 + 1) % 1 - 0.5], cone = Math.hypot(x - 0.590, y - 0.105); l = on(l, 'trim', cone - 0.046, 0.7); if (cone < 0.042) l = on(l, 'dark', (Math.hypot(...hole) - 0.30) * 0.0075); // small loudspeakers in the corners
    for (const [q, w] of [[0.232, 0.0012], [0.244, 0.0009]]) l = on(l, q < 0.24 ? 'dark' : 'button', Math.abs(y - q) - w, q < 0.24 ? 0.8 : ((x / 0.010) % 1) < 0.6 ? 0.55 : 0); // seam over the front edge with its stitches
    return l;
  },
  steer(s, t, px) { const x = 2 * s - 1, y = 2 * t - 1, r = Math.hypot(x, y); let l = look('glossBlack'); l = blend(l, look('red'), soft(0.62, 0.66, r) - soft(0.76, 0.80, r)); l = blend(l, look('white'), text('rx7', (x + 0.42) / 0.84, (y + 0.17) / 0.34)); return l; },
};

// ---- putting the sheets together -------------------------------------------------------------------------------------------------
const blank = (w, h) => ({ w, h, px: Buffer.alloc(w * h * 4) }), byte = v => Math.max(0, Math.min(255, Math.round(v)));
const put = (im, x, y, c, a = 255) => { const i = 4 * (y * im.w + x); im.px[i] = byte(c[0]); im.px[i + 1] = byte(c[1]); im.px[i + 2] = byte(c[2]); im.px[i + 3] = byte(a); };
function partsSheet() {
  const N = L.SIZE, diff = blank(N, N), spec = blank(N, N), glow = blank(N, N), set = (x, y, l) => { put(diff, x, y, l.d); put(spec, x, y, l.s, l.g); put(glow, x, y, l.e || [0, 0, 0]); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) set(x, y, look('black'));
  for (const name of L.NAMES) { const [X, Y] = L.cell(name), l = look(name); for (let y = 0; y < L.CELL; y++) for (let x = 0; x < L.CELL; x++) set(X + x, Y + y, l); }
  for (const [name, [X, Y, w, h]] of Object.entries(L.AREA)) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { // the outer pixel repeats the one inside
    const l = DRAW[name](clamp((x + 0.5 - 1.5) / (w - 3)), clamp((y + 0.5 - 1.5) / (h - 3)), 1 / (w - 3)); set(X + x, Y + y, l); }
  return { diff, spec, glow };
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
function wheelSheet() {
  const W = 2048, H = 1024, k = Object.fromEntries(['diff', 'spec', 'nmp', 'blurDiff', 'blurSpec'].map(n => [n, blank(W, H)])), fans = blurTexture(H), line = (r, t, s) => 0.6 * noise(r / 1.3, t * 9, s) + 0.4 * noise(r / 5, t * 5, s + 1), flat = [128, 128, 0], cloud = (x, y, s) => 0.7 * noise(x / 70, y / 70, s) + 0.3 * noise(x / 23, y / 23, s + 1); // cloud: large soft patches, no polished metal is the same all over
  for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) { // the star: brushed along the spokes a little, bright flat faces, darker towards the hub hollows
    const dx = (x + 0.5) / H * 2 - 1, dy = 1 - (y + 0.5) / H * 2, r = Math.hypot(dx, dy), t = Math.atan2(dx, dy) / TAU + 0.5, g = line(r * 512, t * 20, 11), v = 1 + 0.03 * g; put(k.diff, x, y, FACE.d.map(c => c * v)); put(k.spec, x, y, FACE.s.map(c => c * (1 + 0.012 * g)), FACE.g + 7 * g + 14 * cloud(x, y, 31)); put(k.nmp, x, y, flat);
    const a = fans[4 * (y * H + x) + 3]; put(k.blurDiff, x, y, FACE.d, a); put(k.blurSpec, x, y, FACE.s.map(c => c * 0.9), 150);
  }
  for (let y = 0; y < H; y++) for (let x = H; x < W; x++) {
    if (y < H / 2) { const g = line(y, (x + 0.5 - H) / H * 3, 21), w = (y + 0.5) / 128, i = Math.min(3, Math.floor(w)), side = w - i < 0.5 ? -1 : 1, wall = blend(WALL, DEEP, soft(1.25, 1.95, w)), at = j => j === 1 ? wall : BANDS[j], near = at(clamp(i + side, 0, 3)), t = 0.5 * (1 - soft(0, 0.03, Math.abs(w - i - (side > 0 ? 1 : 0)))), b = at(i), fine = b === POLISH ? 1 : 0.4, turn = (x + 0.5 - H) / H * TAU, haze = i < 3 ? 8 * noise(3 + 2.5 * Math.cos(turn), 3 + 2.5 * Math.sin(turn), 41 + i) : 0;
      for (const [a, c, q] of [['diff', 'spec', 1], ['blurDiff', 'blurSpec', 0.5]]) { put(k[a], x, y, mix(b.d, near.d, t).map(v => v * (1 + 0.03 * q * fine * g))); put(k[c], x, y, mix(b.s, near.s, t).map(v => v * (1 + 0.010 * q * g)), b.g + (near.g - b.g) * t + 6 * q * fine * g + q * haze); } }
    else { const [d, s, g] = SQUARES[(x - H >> 8) + 4 * (y - H / 2 >> 8)]; for (const a of ['diff', 'blurDiff']) put(k[a], x, y, d); for (const a of ['spec', 'blurSpec']) put(k[a], x, y, s, g); }
    put(k.nmp, x, y, flat);
  }
  return k;
}
function tyreSheet() { // two dark walls, one ring inside the other, with raised lines and lettering
  const N = 1024, diff = blank(N, N), spec = blank(N, N), nmp = blank(N, N), high = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = Math.hypot(x + 0.5 - 512, y + 0.5 - 512) / N, a = Math.atan2(y + 0.5 - 512, x + 0.5 - 512) / TAU, h = r - (r > (L.TYRE.front[1] + L.TYRE.rear[0]) / 2 ? L.TYRE.rear : L.TYRE.front)[0], tick = h > 0.099 && h < 0.111 && ((a * 180) % 1 + 1) % 1 < 0.42 ? 0.6 : 0; high[y * N + x] = Math.max(TEXT.at(x, y), tick, soft(0.0008, 0.0002, Math.abs(h - 0.0835)) * 0.8, soft(0.0008, 0.0002, Math.abs(h - 0.0295)) * 0.8); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const h = high[y * N + x], n = 1 + 0.06 * hash(x, y, 5), at = (i, j) => high[Math.min(N - 1, Math.max(0, y + j)) * N + Math.min(N - 1, Math.max(0, x + i))]; put(diff, x, y, [20, 20, 21].map(c => c * n + 15 * h)); put(spec, x, y, [22, 22, 22].map(c => c + 16 * h), 24 + 22 * h); put(nmp, x, y, [128 - 46 * (at(1, 0) - at(-1, 0)), 128 - 46 * (at(0, 1) - at(0, -1)), 0]); }
  return { diff, spec, nmp };
}
const draw = () => ({ parts: partsSheet(), wheel: wheelSheet(), tyre: tyreSheet() });
// Game file name, kind of compression, levels left out at the top (the blur pictures are half size).
const FILES = {
  parts: { diff: ['diff', 'DXT5', 0], spec: ['spec', 'DXT5', 0], glow: ['glow', 'DXT5', 0] },
  wheel: { diff: ['diff', 'DXT5', 0], spec: ['spec', 'DXT5', 0], nmp: ['nmp8888', 'BC5U', 0], blurDiff: ['blur_diff', 'DXT5', 1], blurSpec: ['blur_spec', 'DXT5', 1] },
  tyre: { diff: ['diff', 'DXT5', 0], spec: ['spec', 'DXT5', 0], nmp: ['nmp8888', 'BC5U', 0] },
};
module.exports = { draw, FILES, readPng };
if (require.main === module) {
  const args = process.argv.slice(2), asPng = args[0] === '--png', to = asPng ? args[1] : args[0] || path.join(__dirname, 'dds'), sheets = draw(); fs.mkdirSync(to, { recursive: true });
  for (const [sheet, files] of Object.entries(FILES)) for (const [k, [name, kind, from]] of Object.entries(files)) {
    const im = sheets[sheet][k]; if (!asPng) { fs.writeFileSync(path.join(to, `drift_rx7_${sheet}_${name}.dds`), require('../../f40/wheel-material/dds.js').write(im, kind, { from })); continue; }
    const rgb = Buffer.alloc(im.w * im.h * 3); for (let i = 0; i < im.w * im.h; i++) for (let c = 0; c < 3; c++) rgb[3 * i + c] = im.px[4 * i + c]; fs.writeFileSync(path.join(to, `drift_rx7_${sheet}_${name}.png`), require('../../../tools/render.js').png(im.w, im.h, rgb));
  }
}
