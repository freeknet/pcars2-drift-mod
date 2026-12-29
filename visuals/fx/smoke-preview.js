// Pictures to judge the smoke by, without the game: the sheet, single puffs, and a long drift trail of many puffs over tarmac and dark trees.
// The trail is NOT the game's own drawing. Places, sizes and strengths follow the game's effect files, the light on the puffs is a guess.
'use strict';
const fs = require('node:fs'), zlib = require('node:zlib');
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const srgb = v => { v = clamp(v); return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)); };
const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const TABLE = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n >>> 0; }), crc = b => { let c = 0xFFFFFFFF; for (const x of b) c = TABLE[(c ^ x) & 255] ^ c >>> 8; return ~c >>> 0; };
function png(w, h, rgb) { const part = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; }, raw = Buffer.alloc(h * (w * 3 + 1)), head = Buffer.alloc(13); for (let y = 0; y < h; y++) rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', zlib.deflateSync(raw)), part('IEND', Buffer.alloc(0))]); }

// Colour on the left, density on the right.
function sheet(img) { const { w, h, px } = img, o = Buffer.alloc(w * h * 6); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = 4 * (y * w + x), q = 3 * (y * 2 * w + x); for (let k = 0; k < 3; k++) { o[q + k] = px[p + k]; o[q + 3 * w + k] = px[p + 3]; } } return png(2 * w, h, o); }

// Single puffs, each over a dark ground and below that its density.
function singles(img, frames, cols = 4) {
  const n = img.w / 8, rows = Math.ceil(frames.length / cols), W = cols * n, H = rows * 2 * n, o = Buffer.alloc(W * H * 3), g = [LIN[52], LIN[56], LIN[54]];
  frames.forEach((f, i) => { const X = i % cols * n, Y = Math.floor(i / cols) * 2 * n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const p = 4 * (((f >> 3) * n + y) * img.w + (f & 7) * n + x), a = img.px[p + 3] / 255, q = 3 * ((Y + y) * W + X + x), r = 3 * ((Y + n + y) * W + X + x); for (let k = 0; k < 3; k++) { o[q + k] = srgb(mix(g[k], LIN[img.px[p + k]], a)); o[r + k] = img.px[p + 3]; } } });
  return png(W, H, o);
}

function noise2(x, y, seed) { const h = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 1274126177); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; }, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return mix(mix(h(i, j), h(i + 1, j), s), mix(h(i, j + 1), h(i + 1, j + 1), s), t); }
const fbm = (x, y, seed, n = 5) => { let s = 0, a = 0.5; for (let k = 0; k < n; k++) { s += a * noise2(x, y, seed + k); x *= 2.03; y *= 2.03; a *= 0.5; } return s; };

// A place to smoke in: light sky, dark trees, grey tarmac, and a plain dark car shape for the scale.
const CAM = { up: 1.5, far: 11, f: 1.15, sky: 0.40, wheel: 2.75 }; // far: metres to the car, wheel: how far right of the middle its back wheel stands
function scene(W, H) {
  const o = new Float32Array(W * H * 3), hor = H * CAM.sky;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let c; const tree = hor * (0.35 + 0.35 * fbm(x / 90, 3, 5) + 0.12 * fbm(x / 14, 9, 6));
    if (y < tree) c = [0.42, 0.50, 0.60]; else if (y < hor) { const n = fbm(x / 26, y / 20, 11, 6), d = 0.012 + 0.05 * Math.max(0, n - 0.28) * mix(1.6, 0.4, (y - tree) / (hor - tree)); c = [d * 0.8, d * 1.05, d * 0.55]; }
    else { const z = CAM.up * CAM.f * H / Math.max(1, y - hor), X = (x - W / 2) * z / (CAM.f * H), g = 0.085 + 0.03 * (fbm(X * 1.3, z * 0.9, 21) - 0.5) + 0.05 * (noise2(X * 60, z * 40, 31) - 0.5) * clamp(6 / z); c = [g, g * 0.99, g * 0.97]; }
    o.set(c, 3 * (y * W + x));
  }
  return o;
}
function car(o, W, H, far) { // one plain silhouette, three quarters from behind, at the front end of the trail
  const s = CAM.f * H / far, cx = W / 2 + (1.35 + CAM.wheel * far / CAM.far) * s, gy = H * CAM.sky + CAM.up * s, pts = [[-2.1, 0.25], [-2.15, 0.75], [-1.9, 0.98], [-1.1, 1.05], [-0.5, 1.3], [0.55, 1.32], [1.15, 0.98], [1.95, 0.85], [2.2, 0.6], [2.2, 0.25]];
  const inside = (x, y) => { let r = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if (pts[i][1] > y !== pts[j][1] > y && x < (pts[j][0] - pts[i][0]) * (y - pts[i][1]) / (pts[j][1] - pts[i][1]) + pts[i][0]) r = !r; return r; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = (x - cx) / s, Y = (gy - y) / s; if (Y < -0.1 || Y > 1.5 || Math.abs(X) > 2.4) continue; const wheel = Math.min(Math.hypot(X + 1.35, Y - 0.32), Math.hypot(X - 1.4, Y - 0.32)); let c = null; if (inside(X, Y)) c = Y > 1.02 && X > -0.95 && X < 1.0 ? [0.02, 0.025, 0.03] : [0.24 * (0.5 + 0.5 * Y), 0.02, 0.02]; if (wheel < 0.33) c = wheel < 0.2 ? [0.1, 0.1, 0.1] : [0.008, 0.008, 0.008]; if (c) o.set(c, 3 * (y * W + x)); }
}

// One look at a texture between its pixels, at the level that fits the size on the screen.
function levels(img, half) { const l = [img]; while (l.at(-1).w > 64) l.push(half(l.at(-1))); return l; }
function tap(img, u, v, out) { const x = u * img.w - 0.5, y = v * img.h - 0.5, i = Math.floor(x), j = Math.floor(y), s = x - i, t = y - j, W = img.w, H = img.h, x0 = clamp(i, 0, W - 1), x1 = clamp(i + 1, 0, W - 1), y0 = clamp(j, 0, H - 1) * W, y1 = clamp(j + 1, 0, H - 1) * W, p = img.px; for (let k = 0; k < 4; k++) out[k] = (p[4 * (y0 + x0) + k] * (1 - s) + p[4 * (y0 + x1) + k] * s) * (1 - t) + (p[4 * (y1 + x0) + k] * (1 - s) + p[4 * (y1 + x1) + k] * s) * t; return out; }

// set: { anim, normal } as levels. how: count, strength (of one puff), size, seed, time.
function trail(set, { W = 1280, H = 600, count = 240, strength = 0.09, size = 1, seed = 3, turn = false, far: away = CAM.far } = {}) {
  const o = scene(W, H); car(o, W, H, away); const rnd = random(seed), list = [], hor = H * CAM.sky, a = [0, 0, 0, 0], b = [0, 0, 0, 0], n = [0, 0, 0, 0];
  for (let i = 0; i < count; i++) { const age = 1 - (i + rnd()) / count, far = age * age * 0.35 + age * 0.65, r = () => rnd() * 2 - 1; // the oldest first, as the game draws them in the order they were born
    const x = CAM.wheel * away / CAM.far - 9.5 * far + r() * (0.15 + 0.9 * age), z = away + 0.2 - away * 0.27 * Math.sin(age * 2.2) + 3.5 * age + r() * (0.2 + 1.0 * age), wide = size * mix(0.9, 4.2, 1 - (1 - age) ** 2) * (0.8 + 0.4 * rnd()), y = 0.25 + wide * 0.22 + 0.9 * age * rnd() + 0.2 * r();
    const env = age < 0.08 ? mix(0.55, 1, age / 0.08) : age < 0.7 ? 1 : 1 - (age - 0.7) / 0.3; list.push({ x, y, z, wide, a: env * strength * (0.8 + 0.4 * rnd()), at: rnd() * 64, spin: turn ? r() * Math.PI : 0 }); }
  for (const p of list) {
    const s = CAM.f * H / p.z, cx = W / 2 + p.x * s, cy = hor + (CAM.up - p.y) * s, R = p.wide * s / 2, f0 = Math.floor(p.at) % 64, f1 = (f0 + 1) % 64, t = p.at % 1, pick = (l, cell) => l.reduce((q, m) => m.w / cell >= 2 * R * 0.8 ? m : q, l[0]), A = pick(set.anim, 8), N = pick(set.normal, 1), c = Math.cos(p.spin), sn = Math.sin(p.spin), ground = hor + CAM.up * s;
    for (let y = Math.max(0, Math.floor(cy - R)); y < Math.min(H, cy + R); y++) for (let x = Math.max(0, Math.floor(cx - R)); x < Math.min(W, cx + R); x++) {
      const X = (x + 0.5 - cx) / (2 * R), Y = (y + 0.5 - cy) / (2 * R), u = X * c + Y * sn + 0.5, v = -X * sn + Y * c + 0.5; if (u <= 0 || v <= 0 || u >= 1 || v >= 1) continue;
      tap(A, ((f0 & 7) + u) / 8, ((f0 >> 3) + v) / 8, a); tap(A, ((f1 & 7) + u) / 8, ((f1 >> 3) + v) / 8, b); let al = mix(a[3], b[3], t) / 255 * p.a; if (al < 0.0004) continue; al *= smooth(0, 0.35 * R, ground + 0.15 * R - y); // soft where it meets the ground
      tap(N, u, v, n); const nx = n[0] / 127.5 - 1, ny = n[1] / 127.5 - 1, nz = n[2] / 255, light = 0.62 + 0.38 * clamp((0.35 * nx + 0.75 * ny + 0.45 * nz) * 0.5 + 0.5), q = 3 * (y * W + x);
      for (let k = 0; k < 3; k++) { const v = mix(a[k], b[k], t), i = Math.floor(v), l = mix(LIN[i], LIN[Math.min(255, i + 1)], v - i) * light * 1.05; o[q + k] = mix(o[q + k], l, al); }
    }
  }
  const out = Buffer.alloc(W * H * 3); for (let i = 0; i < out.length; i++) out[i] = srgb(o[i]); return { w: W, h: H, rgb: out };
}
function under(...im) { const w = im[0].w, h = im.reduce((s, i) => s + i.h, 0); return png(w, h, Buffer.concat(im.map(i => i.rgb))); }
// The game blends from each picture to the next. Left and right two neighbours, between them the half-way blend: it must not show things twice.
function between(img, f) { const n = img.w / 8, o = Buffer.alloc(3 * n * n * 3), g = [LIN[52], LIN[56], LIN[54]], at = (f, x, y) => 4 * (((f >> 3) * n + y) * img.w + (f & 7) * n + x); for (let i = 0; i < 3; i++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const p = at(f, x, y), q = at((f + 1) % 64, x, y), a = mix(img.px[p + 3], img.px[q + 3], i / 2) / 255; for (let k = 0; k < 3; k++) o[3 * (y * 3 * n + i * n + x) + k] = srgb(mix(g[k], LIN[Math.round(mix(img.px[p + k], img.px[q + k], i / 2))], a)); } return png(3 * n, n, o); }
module.exports = { png, sheet, singles, between, trail, levels, under, random };
