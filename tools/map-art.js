// Our own ground, paint, concrete and container pictures for a map, calculated here, and the materials that show them.
//   kinds(map)              our kinds of material, in the shape of "materials" in maps/donors/*.json. tools/map-layout.js puts them over the donor's
//   pack(map)               { slot, data }: one archive with all pictures and materials, for Pakfiles/<slot>/patch.bff
//   node --no-warnings --experimental-ffi tools/map-art.js <Name> --look <dir> [picture ...]   writes the pictures as .png, to look at them
// Why an archive: the game reads materials (.bmt) from archives it registered at start, and patch.bff in Pakfiles/0000 to 0015 is one of those. Nobody
// has tried loose materials. All names are new, so no stock file and no other track changes.
// Every material is a copy of a stock one with other pictures and numbers. The switches inside stay as they are, because each set of switches is a
// shader of its own that has to exist in the game.
// How the road shader reads its pictures [data: counted on stock tracks]: uv0 = grain and its bumps, uv1 = the large picture over it,
// uv2 = puddles (only materials with a puddle picture have it). Colour times colour times vertex brightness, alpha = shine.
// So our two road pictures keep the mean values of the stock ones, or the lot would turn brighter or darker.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { random, FONT } = require('./map-parts.js'), dds = require('../kit/f40/wheel-material/dds.js'), bmt = require('../kit/f40/wheel-material/bmt.js');
const MOD = path.resolve(__dirname, '..'), CACHE = path.join(MOD, 'build/map-art'), SLOT = '0012'; // 0000, 0003 to 0006 and 0009 are in use: docs/engine.md
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, soft = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, TAU = 2 * Math.PI;

// ---- tools. All pictures repeat without a seam: whatever leaves on one side comes in on the other ----
// Adds soft hills, cx by cy of them over the picture.
function hills(a, W, H, cx, cy, amp, seed) {
  const r = random(seed), g = Float32Array.from({ length: cx * cy }, () => 2 * r() - 1), row = new Float32Array(cx), X = new Int32Array(W), X1 = new Int32Array(W), U = new Float32Array(W);
  for (let x = 0; x < W; x++) { const t = x * cx / W, i = Math.floor(t), f = t - i; X[x] = i % cx; X1[x] = (i + 1) % cx; U[x] = f * f * (3 - 2 * f); }
  for (let y = 0; y < H; y++) {
    const t = y * cy / H, j = Math.floor(t), f = t - j, v = f * f * (3 - 2 * f), p = (j % cy) * cx, q = ((j + 1) % cy) * cx; for (let i = 0; i < cx; i++) row[i] = amp * (g[p + i] * (1 - v) + g[q + i] * v);
    for (let x = 0, o = y * W; x < W; x++, o++) a[o] += row[X[x]] + (row[X1[x]] - row[X[x]]) * U[x];
  }
  return a;
}
const plane = (W, H, v = 0) => new Float32Array(W * H).fill(v), wrap = (v, n) => { v %= n; return v < 0 ? v + n : v; };
// Calls paint(place, how much 0 to 1) for each pixel near a line of points [x, y, half width].
function brush(W, H, P, edge, paint) {
  for (let i = 1; i < P.length; i++) {
    const [ax, ay, ar = 1] = P[i - 1], [bx, by, br = 1] = P[i], dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1e-9, m = Math.max(ar, br) + edge;
    for (let y = Math.floor(Math.min(ay, by) - m); y <= Math.max(ay, by) + m; y++) for (let x = Math.floor(Math.min(ax, bx) - m); x <= Math.max(ax, bx) + m; x++) {
      const t = clamp(((x - ax) * dx + (y - ay) * dy) / l, 0, 1), d = Math.hypot(x - ax - dx * t, y - ay - dy * t) - (ar + (br - ar) * t); if (d < edge) paint(wrap(y, H) * W + wrap(x, W), clamp((edge - d) / (2 * edge), 0, 1), t, i);
    }
  }
}
// Calls paint(place, distance from the middle: 0 middle, 1 edge) for a spot with an uneven edge.
function spot(W, H, cx, cy, r, rough, rnd, paint, flat = 1) {
  const waves = [2, 3, 5, 8, 13].map(k => [k, rough / Math.sqrt(k) * rnd(), TAU * rnd()]), turn = Math.PI * rnd(), c = Math.cos(turn), s = Math.sin(turn), m = Math.ceil(r * (1 + 1.6 * rough) + 1);
  for (let y = -m; y <= m; y++) for (let x = -m; x <= m; x++) { const u = (x * c + y * s) * flat, v = (y * c - x * s) / flat, a = Math.atan2(v, u); let R = r; for (const [k, h, f] of waves) R += r * h * Math.cos(k * a + f); const d = Math.hypot(u, v) / R; if (d < 1.25) paint(wrap(Math.round(cy) + y, H) * W + wrap(Math.round(cx) + x, W), d); }
}
function blur(a, W, H, n) { // mean over 2n+1 pixels each way
  const b = new Float32Array(W * H), k = 1 / (2 * n + 1), o = new Float32Array(W * H);
  for (let y = 0; y < H; y++) { let s = 0; const p = y * W; for (let x = -n; x <= n; x++) s += a[p + wrap(x, W)]; for (let x = 0; x < W; x++) { b[p + x] = s * k; s += a[p + (x + n + 1) % W] - a[p + (x - n + W) % W]; } }
  for (let x = 0; x < W; x++) { let s = 0; for (let y = -n; y <= n; y++) s += b[wrap(y, H) * W + x]; for (let y = 0; y < H; y++) { o[y * W + x] = s * k; s += b[((y + n + 1) % H) * W + x] - b[((y - n + H) % H) * W + x]; } }
  return o;
}
function stats(a) { let m = 0, q = 0; for (let i = 0; i < a.length; i++) { m += a[i]; q += a[i] * a[i]; } m /= a.length; return [m, Math.sqrt(q / a.length - m * m)]; }
const toRange = (a, mean, sd) => { const [m, s] = stats(a), k = sd / s; for (let i = 0; i < a.length; i++) a[i] = mean + (a[i] - m) * k; return a; };
const image = (w, h, pixel) => { const px = Buffer.alloc(4 * w * h, 255), c = [0, 0, 0, 255]; for (let i = 0; i < w * h; i++) { c[3] = 255; pixel(i, c); for (let k = 0; k < 4; k++) px[4 * i + k] = clamp(Math.round(c[k]), 0, 255); } return { w, h, px }; };
// Bumps from heights: red leans along +u, green along +v (down the picture), as in the stock pictures [data]. gx, gy: how steep.
function bumps(h, w, H, gx, gy = gx) { return image(w, H, (i, c) => { const x = i % w, y = (i - x) / w, a = (h[y * w + (x + w - 1) % w] - h[y * w + (x + 1) % w]) * gx, b = (h[((y + H - 1) % H) * w + x] - h[((y + 1) % H) * w + x]) * gy, l = 1 / Math.sqrt(1 + a * a + b * b); c[0] = 127.5 + 127.5 * a * l; c[1] = 127.5 + 127.5 * b * l; c[2] = 127.5 + 127.5 * l; }); }
const mirrorHalf = (a, W, H) => { const w = W >> 1, h = H >> 1, o = plane(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[y * w + x] = (a[2 * y * W + 2 * x] + a[2 * y * W + 2 * x + 1] + a[(2 * y + 1) * W + 2 * x] + a[(2 * y + 1) * W + 2 * x + 1]) / 4; return o; };

// ---- asphalt from close up: bitumen, then stones of real size in it, a few holes where a stone is gone ----
// N pixels, mm for one pixel. h = height in mm, a = brightness, s = shine, w = warm or cold stone (-1 to 1).
const once = new Map(), keep = (key, make) => { if (!once.has(key)) once.set(key, make()); return once.get(key); };
function grain(N, mm, seed, { big = [5, 11], fill = 0.82, light = 0.035, holes = 45 } = {}) {
  const r = random(seed), h = plane(N, N), a = plane(N, N), s = plane(N, N, 5), w = plane(N, N); for (let i = 0; i < N * N; i++) { a[i] = 54 + 26 * r(); h[i] = 0.25 * r(); }
  const pass = (cell, share, lo, hi, top, tone) => {
    const n = Math.round(N / cell), step = N / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      if (r() > share) continue; const cx = (i + r()) * step, cy = (j + r()) * step, R = lo + (hi - lo) * r() ** 1.5, turn = Math.PI * r(), c = Math.cos(turn), q = Math.sin(turn), flat = 0.62 + 0.38 * r(), z = top * (0.7 + 0.3 * r()), [ta, ts, tw] = tone(), cut = [0, 1, 2].map(k => { const f = TAU * (k + 0.8 * r()) / 3, d = R * (0.55 + 0.45 * r()); return [Math.cos(f) / d, Math.sin(f) / d]; }), m = Math.ceil(R + 0.5);
      const x0 = Math.floor(cx), y0 = Math.floor(cy);
      for (let y = y0 - m; y <= y0 + m; y++) for (let x = x0 - m; x <= x0 + m; x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy, u = dx * c + dy * q, v = (dy * c - dx * q) / flat; let e = Math.sqrt(u * u + v * v) / R; for (const [p, o] of cut) { const f = u * p + v * o; if (f > e) e = f; }
        const k = clamp((1 - e) * R + 0.35, 0, 1); if (k <= 0) continue; const o = wrap(y, N) * N + wrap(x, N), high = z * (1 - 0.3 * e * e);
        if (z < 0 || high > h[o]) { h[o] += (high - h[o]) * k; a[o] += (ta * (1 - 0.18 * e * e) - a[o]) * k; s[o] += (ts - s[o]) * k; w[o] += (tw - w[o]) * k; }
      }
    }
  };
  // Most stones are grey, a few pale or black, some a little red or blue. That keeps the ground neutral from afar and alive from near.
  const stone = () => { const p = r(), hue = r() < 0.12 ? 2 * r() - 1 : 0.25 * (r() - 0.5); return p < light ? [122 + 58 * r() ** 1.5, 40 + 90 * r() ** 2, hue] : p < light + 0.1 ? [38 + 16 * r(), 10, hue] : [80 + 48 * r(), 6 + 22 * r() ** 2, hue]; };
  pass(3.7 / mm, 0.85, 1 / mm, 2.1 / mm, 0.6, stone); pass(7.2 / mm, fill, big[0] / 2 / mm, big[1] / 2 / mm, 1.1, stone);
  const area = (N * mm / 1000) ** 2; pass(N / Math.sqrt(area * holes), 0.9, 2 / mm, 7 / mm, -1.6, () => [26, 0, 0]);
  const low = blur(h, N, N, Math.max(1, Math.round(5 / mm))); for (let i = 0; i < N * N; i++) a[i] *= 1 - clamp(0.42 * (low[i] - h[i]), -0.12, 0.5); // less light gets between the stones
  return { h, a, s, w };
}

// The tile under everything: 4096 pixels on `tile` metres, by default 1.6 mm for a pixel. No crack and no spot in it that one would find again a tile further.
const roadGrain = () => keep('road', () => { const N = 4096, g = grain(N, 6400 / N, 4101); toRange(g.a, 90, 27); for (const [c, amp, seed] of [[5, 0.035, 1], [11, 0.035, 2], [27, 0.03, 3], [70, 0.03, 4]]) { const f = hills(plane(N, N, 1), N, N, c, c, amp, 4200 + seed); for (let i = 0; i < N * N; i++) g.a[i] *= f[i]; } return g; });
const roadColour = () => { const { a, s, w } = roadGrain(); return image(4096, 4096, (i, c) => { const v = a[i]; c[0] = v * (1.005 + 0.07 * w[i]); c[1] = v; c[2] = v * (0.985 - 0.07 * w[i]); c[3] = s[i]; }); };
// Bumps of the same stones, plus very flat waves of a metre or so, which only show when the sun is low.
const roadBumps = () => { const N = 4096, h = Float32Array.from(roadGrain().h); hills(h, N, N, 6, 6, 2.2, 4301); hills(h, N, N, 15, 15, 0.9, 4302); hills(h, N, N, 40, 40, 0.35, 4303); return bumps(h, N, N, 0.27); };

// The large picture over the tile: 4096 pixels on 72 m. Paving strips, stains, thin cracks, pale edges of dried puddles, faint old tyre tracks.
// Everything in it is small or weak, because it comes back every 72 m. What catches the eye lies on the ground once, as a decal ("worn" in the map).
function broad() {
  const N = 4096, m = N / 72, r = random(5100), t = plane(N, N, 1), g = plane(N, N), mul = (o, k) => { t[o] *= k; };
  for (const [c, amp, s] of [[3, 0.045, 1], [7, 0.045, 2], [15, 0.04, 3], [34, 0.03, 4], [90, 0.028, 5], [260, 0.025, 6], [820, 0.03, 7]]) hills(t, N, N, c, c, amp, 5200 + s);
  hills(t, N, N, 60, 16, 0.02, 5210); // each strip was laid on another day
  const strips = 16, tone = Array.from({ length: strips }, () => 0.075 * (r() - 0.5)), off = hills(plane(N, 1), N, 1, 60, 1, 1.6, 5211), rough = hills(plane(N, 1), N, 1, 700, 1, 0.8, 5212), gone = hills(plane(N, strips), N, strips, 24, strips, 1, 5213);
  for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) { const p = (y + off[x] + rough[x]) * strips / N, k = Math.floor(p), f = (p - k) * N / strips, n = wrap(k, strips); mul(y * N + x, 1 + tone[n]); if (f < 2.4) mul(y * N + x, 1 - 0.3 * clamp(0.75 + gone[n * N + x], 0, 1) * (1 - f / 2.4)); }
  for (let i = 0; i < N * N; i++) t[i] *= 0.955 + 0.09 * r();
  // Tyre tracks: two bands on a bend, 1.5 m apart, weak and streaked.
  for (let k = 0; k < 44; k++) {
    const R = (6 + 34 * r() ** 1.5) * m, cx = N * r(), cy = N * r(), from = TAU * r(), len = Math.min(5, (10 + 26 * r()) * m / R), dark = 0.05 + 0.12 * r() ** 1.5, n = Math.ceil(len * R / 14);
    for (const side of [-0.75, 0.75]) brush(N, N, Array.from({ length: n + 1 }, (_, i) => { const a = from + len * i / n; return [cx + (R + side * m) * Math.cos(a), cy + (R + side * m) * Math.sin(a), 4.5]; }), 2, (o, c, q, i) => { const e = Math.min(1, 6 * i / n, 6 * (1 - i / n)); mul(o, 1 - dark * c * e * (0.35 + 0.65 * r()) * 0.55); }); // two segments cover most pixels, so half as strong
  }
  for (let k = 0; k < 20; k++) spot(N, N, N * r(), N * r(), (0.5 + 1.8 * r()) * m, 0.3, r, (o, d) => mul(o, d < 0.86 ? 1.025 : 1 + 0.09 * soft(1.12, 1, d) * soft(0.84, 0.97, d))); // dried puddles
  for (let k = 0; k < 520; k++) { const dark = 0.15 + 0.35 * r(), shine = 60 * dark; spot(N, N, N * r(), N * r(), (0.02 + 0.09 * r() ** 2) * m + 0.8, 0.16, r, (o, d) => { const c = soft(1.15, 0.6, d); mul(o, 1 - dark * c); g[o] += shine * c; }); } // oil drops
  for (let k = 0; k < 30; k++) { const dark = 0.12 + 0.16 * r(), x = N * r(), y = N * r(), R = (0.15 + 0.35 * r()) * m; spot(N, N, x, y, R, 0.3, r, (o, d) => { const c = soft(1.15, 0.2, d); mul(o, 1 - dark * c); g[o] += 26 * c; }); }
  // Cracks: a wandering line with branches, thinner than a pixel at the ends.
  const walk = (x, y, a, n, w, dark) => { const P = [[x, y, w]], from = a; for (let i = 0; i < n; i++) { a += 0.75 * (r() - 0.5) + 0.12 * Math.sin(from - a); if (r() < 0.08) a += 1.6 * (r() - 0.5); const d = 3 + 9 * r(); x += Math.cos(a) * d; y += Math.sin(a) * d; P.push([x, y, w * (1 - 0.7 * i / n)]); if (w > 0.35 && r() < 0.05) walk(x, y, a + (r() < 0.5 ? 1 : -1) * (0.6 + 0.8 * r()), 6 + n * 0.3 * r(), w * 0.7, dark * 0.8); } brush(N, N, P, 0.7, (o, c) => { const k = 1 - dark * c; if (t[o] > k * 1.02) t[o] = Math.max(k * 0.9, t[o] * k); }); };
  for (let k = 0; k < 70; k++) walk(N * r(), N * r(), TAU * r(), 25 + 130 * r() ** 2, 0.3 + 0.5 * r(), 0.35 + 0.3 * r());
  return { N, t, g };
}
const broadColour = () => { const { N, t, g } = broad(), [m] = stats(t), k = 81.5 / m; return image(N, N, (i, c) => { const v = k * t[i]; c[0] = v * 1.004; c[1] = v; c[2] = v * 1.002; c[3] = 69 * (1 + 1.2 * (t[i] / m - 1)) + g[i]; }); };

// ---- paint: left half a line with frayed edges, right half paint all over (arrow heads). 6 m along, a line of 0.2 m is 359 pixels wide ----
const PAINT = { w: 1024, h: 4096, seen: 0.7 };
const paintCover = () => keep('paint', () => {
  const { w: W, h: H, seen } = PAINT, r = random(6100), wear = plane(W, H, 0.13), n = plane(W, H), side = hills(hills(hills(plane(1, H), 1, H, 1, 40, 0.008, 6101), 1, H, 1, 260, 0.007, 6102), 1, H, 1, 1500, 0.006, 6103);
  hills(wear, W, H, 2, 7, 0.1, 6110); hills(wear, W, H, 7, 26, 0.13, 6111); hills(wear, W, H, 24, 110, 0.07, 6112);
  hills(n, W, H, 46, 460, 0.55, 6120); hills(n, W, H, 120, 1150, 0.5, 6121); hills(n, W, H, 300, 2100, 0.42, 6122); toRange(n, 0, 1); // stones of 4 to 13 mm: paint goes from their tops first
  const c = plane(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * W + x, s = (x % (W / 2) + 0.5) / (W / 2), z = 1.9 - 3.4 * clamp(wear[o], 0.02, 0.6), e = x < W / 2 ? soft(-0.012, 0.012, seen / 2 - Math.abs(s - 0.5) + side[y] * (s < 0.5 ? 1 : -1) + 0.006 * n[o]) : 1; c[o] = e * soft(z + 0.2, z - 0.25, n[o] + (e < 0.98 ? 0.5 : 0)); }
  for (let k = 0; k < 34; k++) { const y0 = H * r(); let x = W / 2 * r(), y = y0; const P = [[x, y, 1.1]]; for (let i = 0; i < 4 + 14 * r(); i++) { x += 12 + 26 * r(); y += 16 * (r() - 0.5); P.push([x, y, 0.5 + r()]); } brush(W, H, P, 0.8, (o, k) => { c[o] *= 1 - 0.9 * k; }); } // cracks run on through the paint
  return c;
});
const paintBlend = () => { const c = paintCover(); return image(PAINT.w, PAINT.h, (i, p) => { p[0] = p[1] = p[2] = 236 * c[i]; }); };
const paintColour = (...rgb) => { const W = 1024, H = 2048, t = plane(W, H, 0.93), r = random(6200); hills(t, W, H, 3, 6, 0.05, 6201); hills(t, W, H, 14, 60, 0.045, 6202); hills(t, W, H, 90, 420, 0.05, 6203); for (let k = 0; k < 9; k++) { const y = H * r(), x = W * r(), l = 60 + 260 * r(), dark = 0.12 + 0.2 * r(); brush(W, H, [[x, y, 18 + 30 * r()], [x + 90 * (r() - 0.5), y + l, 18 + 30 * r()]], 16, (o, c) => { t[o] *= 1 - dark * c * (0.5 + 0.5 * r()); }); } return image(W, H, (i, c) => { const v = t[i] + 0.04 * (r() - 0.5); for (let k = 0; k < 3; k++) c[k] = rgb[k] * v; }); };
const paintShine = () => { const W = 512, H = 1024, t = plane(W, H, 62); hills(t, W, H, 9, 30, 12, 6301); hills(t, W, H, 60, 240, 14, 6302); return image(W, H, (i, c) => { c[0] = c[1] = c[2] = t[i]; }); };
const paintBumps = () => { const { w: W, h: H } = PAINT, h = Float32Array.from(paintCover(), v => 1.3 * v); hills(h, W, H, 100, 1000, 0.35, 6401); return bumps(blur(h, W, H, 1), W, H, 0.45, 0.3); };

// ---- old tyre marks: left half a full mark with darker shoulders, right half a mark that is nearly gone. 11 m along, 0.33 m across ----
const rubberBlend = () => {
  const W = 1024, H = 4096, fine = plane(W, H), rib = plane(W, 1), slow = plane(W, H), r = random(7100); hills(fine, W, H, 90, 1500, 0.6, 7101); hills(fine, W, H, 220, 2600, 0.5, 7102); hills(slow, W, H, 60, 9, 0.5, 7103); hills(slow, W, H, 170, 14, 0.5, 7104); hills(slow, W, H, 4, 60, 0.35, 7105);
  for (let x = 0; x < W; x++) { const s = (x % (W / 2) + 0.5) / (W / 2), k = s * 5 % 1; rib[x] = soft(0, 0.13, k) * soft(1, 0.87, k); }
  return image(W, H, (i, c) => { const x = i % W, s = (x % (W / 2) + 0.5) / (W / 2), full = x < W / 2, e = soft(0.02, 0.13, s) * soft(0.98, 0.87, s), shoulder = Math.max(soft(0.3, 0.12, s), soft(0.7, 0.88, s)); let v = full ? 0.74 + 0.2 * shoulder + 0.14 * slow[i] - 0.2 * (1 - rib[x]) : 0.5 + 0.3 * shoulder + 0.42 * slow[i] - 0.3 * (1 - rib[x]); v *= 1 - (full ? 0.3 : 0.55) * soft(0.05, 0.7, fine[i]); v = 255 * e * clamp(v, 0, 1); c[0] = c[1] = c[2] = v; });
};
const rubberColour = () => { const W = 512, H = 1024, t = plane(W, H, 29); hills(t, W, H, 40, 30, 3, 7201); hills(t, W, H, 200, 400, 4, 7202); return image(W, H, (i, c) => { c[0] = t[i]; c[1] = t[i]; c[2] = t[i] * 1.02; }); };

// ---- left half an open crack, right half a joint or crack sealed with tar. 12 m along, 0.36 m across ----
const seam = () => keep('seam', () => {
  const W = 1024, H = 4096, w = W / 2, r = random(8100), b = plane(W, H), h = plane(W, H), dirt = plane(W, H), lay = (P, edge, amount) => brush(W, H, P, edge, (o, k) => { b[o] = Math.max(b[o], amount * k); h[o] = Math.min(h[o], -2 * amount * k); });
  const P = []; let x = w / 2, a = 0; for (let y = 0; y < H; y += 5 + 9 * r()) { a = 0.72 * a + 9 * (r() - 0.5) - 0.035 * (x - w / 2); if (r() < 0.05) a += 22 * (r() - 0.5); x = clamp(x + a, w * 0.24, w * 0.76); P.push([x, y, 1.4 + 3.6 * r() ** 2]); } P.push([P[0][0], H, P[0][2]]);
  lay(P, 1, 0.97); brush(W, H, P.map(([x, y]) => [x, y, 6]), 26, (o, k) => { dirt[o] = Math.max(dirt[o], k); });
  for (let i = 8; i < P.length - 8; i++) if (r() < 0.055) { let [x, y] = P[i], a = (r() < 0.5 ? 0 : Math.PI) + 1.2 * (r() - 0.5), n = 5 + 16 * r(); const Q = [[x, y, 1.6]]; for (let k = 0; k < n; k++) { a += 0.8 * (r() - 0.5); const d = 6 + 9 * r(); x += Math.cos(a) * d; y += Math.sin(a) * d * 0.7; if (x < 14 || x > w - 14) break; Q.push([x, y, 1.5 * (1 - k / n) + 0.3]); } if (Q.length > 2) lay(Q, 0.8, 0.85); } // side cracks
  for (const [x, y] of P) if (r() < 0.1) spot(W, H, x + 8 * (r() - 0.5), y, 4 + 7 * r(), 0.6, r, (o, d) => { if (o % W < w) { b[o] = Math.max(b[o], 0.8 * soft(1.1, 0.8, d)); h[o] = Math.min(h[o], -1.2 * soft(1.1, 0.8, d)); } }); // broken edges
  const mid = hills(hills(plane(1, H), 1, H, 1, 9, 26, 8110), 1, H, 1, 60, 9, 8111), wide = hills(hills(hills(plane(1, H, 78), 1, H, 1, 14, 16, 8112), 1, H, 1, 90, 12, 8113), 1, H, 1, 700, 4, 8114);
  for (let y = 0; y < H; y++) for (let x = w; x < W; x++) { const d = Math.abs(x - w * 1.5 - mid[y]) / wide[y], o = y * W + x, k = soft(1.03, 0.95, d); b[o] = 0.97 * k; h[o] = 1.6 * k * (1 - 0.5 * d * d); }
  hills(h, W, H, 60, 500, 0.12, 8120); const dust = hills(hills(plane(W, H), W, H, 120, 1300, 0.5, 8130), W, H, 30, 300, 0.5, 8131); for (let i = 0; i < W * H; i++) b[i] = Math.max(b[i], 0.42 * dirt[i] * soft(-0.3, 0.8, dust[i]));
  return { W, H, b, h };
});
const seamBlend = () => { const { W, H, b } = seam(); return image(W, H, (i, c) => { c[0] = c[1] = c[2] = 255 * b[i]; }); };
const seamColour = () => { const W = 512, H = 2048, t = plane(W, H, 26); hills(t, W, H, 30, 160, 3, 8201); hills(t, W, H, 160, 900, 4, 8202); return image(W, H, (i, c) => { const k = i % W < W / 2 ? 0.8 : 1.05; c[0] = t[i] * k; c[1] = t[i] * k; c[2] = t[i] * k * 1.03; }); };
const seamShine = () => { const W = 256, H = 1024, t = plane(W, H); hills(t, W, H, 14, 90, 22, 8301); hills(t, W, H, 60, 400, 14, 8302); return image(W, H, (i, c) => { const v = i % W < W / 2 ? 8 : 92 + t[i]; c[0] = c[1] = c[2] = v; }); };
const seamBumps = () => { const { W, H, h } = seam(); return bumps(blur(h, W, H, 1), W, H, 0.42, 0.16); };

// ---- newer asphalt where the old was cut out: four fields of 4 m with a tar edge. [middle x, z, half width, half length, corner, how uneven] in shares of a field ----
const PATCH = [[0.5, 0.5, 0.42, 0.42, 0.02, 0.004], [0.5, 0.5, 0.2, 0.45, 0.01, 0.004], [0.5, 0.5, 0.36, 0.3, 0.12, 0.03], [0.5, 0.5, 0.2, 0.17, 0.12, 0.06]];
const repair = () => keep('repair', () => {
  const N = 4096, F = N / 2, g = grain(N, 8000 / N, 9100, { big: [3, 7], light: 0.03, holes: 30 }), b = plane(N, N), tar = plane(N, N), r = random(9101), uneven = PATCH.map((p, k) => hills(hills(plane(F, F), F, F, 7, 7, 1, 9110 + k), F, F, 40, 40, 0.35, 9120 + k)), wide = hills(plane(N, N, 0.0115), N, N, 60, 60, 0.004, 9130);
  toRange(g.a, 40, 9.5); hills(g.a, N, N, 14, 14, 2.2, 9131); hills(g.a, N, N, 40, 40, 1.6, 9132);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = (y >= F ? 2 : 0) + (x >= F ? 1 : 0), [cx, cy, hw, hl, corner, rough] = PATCH[k], o = y * N + x, u = Math.abs((x % F) / F - cx) - hw + corner, v = Math.abs((y % F) / F - cy) - hl + corner, d = Math.min(Math.max(u, v), 0) + Math.hypot(Math.max(u, 0), Math.max(v, 0)) - corner + rough * uneven[k][(y % F) * F + x % F]; // metres / 4 to the edge
    tar[o] = soft(wide[o] + 0.0012, wide[o] - 0.0008, Math.abs(d)); b[o] = Math.max(0.88 * soft(0.0008, -0.0008, d), 0.95 * tar[o]);
  }
  for (let i = 0; i < N * N; i++) { g.a[i] += (22 + 3 * r() - g.a[i]) * tar[i]; g.s[i] += (85 - g.s[i]) * tar[i]; g.h[i] = g.h[i] * (1 - 0.8 * tar[i]) + 1.4 * tar[i]; }
  return { N, b, ...g };
});
const repairColour = () => { const { N, a, w } = repair(); return image(N, N, (i, c) => { c[0] = a[i] * (1 + 0.05 * w[i]); c[1] = a[i]; c[2] = a[i] * (1.01 - 0.05 * w[i]); }); };
const repairBlend = () => { const { N, b } = repair(), q = mirrorHalf(b, N, N); return image(N / 2, N / 2, (i, c) => { c[0] = c[1] = c[2] = 255 * q[i]; }); };
const repairShine = () => { const { N, s } = repair(), q = mirrorHalf(mirrorHalf(s, N, N), N / 2, N / 2); return image(N / 4, N / 4, (i, c) => { c[0] = c[1] = c[2] = 8 + q[i]; }); };
const repairBumps = () => { const { N, h } = repair(); return bumps(h, N, N, 0.2); };

// ---- spots: 4 by 4 fields. Row 0: oil under parked cars. Row 1: large spills. Row 2: trails and rust. Row 3: sand and dust ----
const spots = () => keep('spots', () => {
  const N = 2048, F = 512, r = random(9500), b = plane(N, N), c = [plane(N, N, 24), plane(N, N, 24), plane(N, N, 25)], s = plane(N, N, 20), ragged = hills(hills(plane(N, N), N, N, 260, 260, 0.35, 9501), N, N, 90, 90, 0.5, 9502); hills(ragged, N, N, 36, 36, 0.7, 9503);
  const put = (o, k, rgb, shine) => { if (k <= 0) return; const q = k / Math.max(k, b[o] + k * (1 - b[o]) || 1); b[o] = b[o] + k * (1 - b[o]); for (let i = 0; i < 3; i++) c[i][o] += (rgb[i] - c[i][o]) * q; s[o] += (shine - s[o]) * q; };
  for (let k = 0; k < 16; k++) {
    const fx = (k % 4) * F, fy = (k >> 2) * F, inside = o => { const x = o % N - fx, y = Math.floor(o / N) - fy; return x < 4 || y < 4 || x > F - 5 || y > F - 5 ? 0 : 1; }, drop = (x, y, R, amount, rgb, shine, rough = 0.2, edge = 0.5, flat = 1) => spot(N, N, fx + x, fy + y, R, rough, r, (o, d) => put(o, inside(o) * amount * soft(1.05, edge, d + 0.3 * ragged[o]), rgb, shine), flat);
    if (k < 4) { drop(256 + 40 * (r() - 0.5), 256, 70 + 60 * r(), 0.45, [30, 29, 28], 70); for (let i = 0; i < 26 + 30 * r(); i++) { const a = TAU * r(), d = 190 * r() ** 1.4; drop(256 + d * Math.cos(a), 256 + d * Math.sin(a), 4 + 22 * r() ** 2, 0.5 + 0.4 * r(), [20, 20, 21], 110, 0.12, 0.7); } }
    else if (k < 8) { drop(256, 256, 130 + 60 * r(), 0.5, [27, 26, 25], 95, 0.25, 0.3); drop(256 + 50 * (r() - 0.5), 256 + 50 * (r() - 0.5), 60 + 40 * r(), 0.6, [19, 19, 20], 130, 0.25, 0.5); for (let i = 0; i < 12; i++) { const a = TAU * r(), d = 150 + 80 * r(); drop(256 + d * Math.cos(a), 256 + d * Math.sin(a), 4 + 10 * r(), 0.55, [22, 22, 23], 100, 0.12, 0.7); } }
    else if (k < 12) { let x = 200 + 100 * r(), a = 0; const rust = k > 9; for (let y = 24; y < 488; y += 7 + 20 * r()) { a = 0.8 * a + 8 * (r() - 0.5); x = clamp(x + a, 110, 400); drop(x, y, (rust ? 14 : 7) + 12 * r(), rust ? 0.2 : 0.45, rust ? [62, 42, 30] : [23, 23, 24], rust ? 12 : 90, 0.2, 0.4); } }
    else { for (let i = 0; i < 6; i++) { const a = TAU * r(), d = 80 * r(); drop(256 + d * Math.cos(a), 256 + d * Math.sin(a), 80 + 70 * r(), 0.16, [92, 88, 80], 6, 0.25, 0.1, 0.8 + 0.4 * r()); } for (let i = 0; i < 900; i++) { const a = TAU * r(), d = 225 * r() ** 0.7, v = 60 + 80 * r(); drop(256 + d * Math.cos(a), 256 + d * Math.sin(a), 0.8 + 2.2 * r() ** 3, 0.8, [v, v * 0.97, v * 0.9], 8, 0.3, 0.8); } } // sand with small stones
  }
  return { N, b, c, s };
});
const spotsBlend = () => { const { N, b } = spots(); return image(N, N, (i, c) => { c[0] = c[1] = c[2] = 255 * clamp(b[i], 0, 0.95); }); };
const spotsColour = () => { const { N, c: q } = spots(); return image(N, N, (i, c) => { for (let k = 0; k < 3; k++) c[k] = q[k][i]; }); };
const spotsShine = () => { const { N, s } = spots(), q = mirrorHalf(mirrorHalf(s, N, N), N / 2, N / 2); return image(N / 4, N / 4, (i, c) => { c[0] = c[1] = c[2] = q[i]; }); };

// ---- concrete wall and kerbs: 9 m along, two cast pieces, the picture fills the height once ----
const wall = () => keep('wall', () => {
  const W = 4096, H = 1024, r = random(9700), t = plane(W, H, 128), h = plane(W, H), w = plane(W, H), green = plane(W, H);
  for (const [x, y, a, s] of [[4, 2, 7, 1], [18, 5, 7, 2], [60, 14, 5, 3], [260, 65, 5, 4], [900, 225, 6, 5], [2000, 500, 7, 6]]) hills(t, W, H, x, y, a, 9710 + s); hills(t, W, H, 110, 2, 9, 9720); hills(t, W, H, 400, 3, 6, 9721); hills(h, W, H, 700, 175, 0.25, 9722); // rain runs down
  for (let k = 0; k < 5200; k++) { const R = 0.8 + 3.4 * r() ** 4, d = 0.3 + 0.45 * r(); spot(W, H, W * r(), H * r(), R, 0.4, r, (o, q) => { const c = soft(1.2, 0.5, q); t[o] *= 1 - d * c; h[o] -= 1.2 * c; }); } // air bubbles
  for (let k = 0; k < 60; k++) { const x = W * r(), y = H * (0.02 + 0.12 * r()), l = H * (0.2 + 0.6 * r()), dark = 0.1 + 0.2 * r(), b = 2 + 9 * r(); brush(W, H, [[x, y, b], [x + 14 * (r() - 0.5), Math.min(H - 60, y + l), b * 0.3]], 7, (o, c, q) => { t[o] *= 1 - dark * c * (1 - q); if (dark > 0.24) w[o] = Math.max(w[o], 0.6 * c * (1 - q)); }); }
  for (let k = 0; k < 26; k++) { const x = W * r(), y = H * (0.5 + 0.34 * r()), l = 120 + 620 * r() ** 2, dark = 0.2 + 0.45 * r(); for (let i = 0; i < 5; i++) { const q = y + 34 * (r() - 0.5); brush(W, H, [[x + 60 * r(), q, 1 + 5 * r()], [x + l * (0.6 + 0.4 * r()), q + 26 * (r() - 0.5), 1 + 3 * r()]], 2.5, (o, c, z) => { t[o] *= 1 - dark * c * (1 - 0.8 * z) * (0.4 + 0.6 * r()) * 0.6; }); } } // tyres rubbed along it
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * W + x, low = soft(0.8, 1, y / H + 0.06 * (t[o] - 128) / 20), f = x % (W / 2), d = Math.min(f, W / 2 - f); t[o] *= 1 - 0.38 * low; green[o] = 0.5 * low; if (y < 0.13 * H) t[o] *= 1.05; const e = Math.abs(y - 0.13 * H); if (e < 3) { t[o] *= 0.72 + 0.09 * e; h[o] -= 0.8; } if (d < 16) { t[o] *= d < 9 ? 0.3 : 0.75; h[o] -= d < 9 ? 5 : 0; } }
  return { W, H, t, h, w, green };
});
const wallColour = () => { const { W, H, t, w, green } = wall(); return image(W, H, (i, c) => { const v = t[i]; c[0] = v * (1.01 + 0.12 * w[i] - 0.05 * green[i]); c[1] = v * (1 - 0.06 * w[i] + 0.03 * green[i]); c[2] = v * (0.965 - 0.22 * w[i] - 0.12 * green[i]); }); };
const wallShine = () => { const { W, H, t } = wall(), q = mirrorHalf(mirrorHalf(t, W, H), W / 2, H / 2); return image(W / 4, H / 4, (i, c) => { c[0] = c[1] = c[2] = clamp(0.6 * q[i], 10, 110); }); };
const wallBumps = () => { const { W, H, h } = wall(); return bumps(h, W, H, 0.32); };

// ---- shipping containers: a sheet with side, roof, doors and front. BOX says where, in shares of the picture [left, top, right, bottom] ----
const BOX = { side: [0, 0, 1, 0.42], top: [0, 0.43, 1, 0.62], end: [0, 0.63, 0.36, 1], back: [0.37, 0.63, 0.73, 1] };
const box = () => keep('box', () => {
  const N = 2048, r = random(9900), h = plane(N, N), t = plane(N, N, 1), rust = plane(N, N), bare = plane(N, N), at = ([a, b, c, d]) => [a * N, b * N, c * N, d * N].map(Math.round), noise = hills(hills(hills(plane(N, N), N, N, 30, 30, 0.5, 9901), N, N, 120, 120, 0.45, 9902), N, N, 500, 500, 0.35, 9903);
  hills(t, N, N, 9, 9, 0.05, 9910); hills(t, N, N, 60, 60, 0.03, 9911); hills(t, N, N, 200, 6, 0.045, 9912);
  const ribs = ([x0, y0, x1, y1], n, across, frame) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const o = y * N + x, u = across ? (y - y0) / (y1 - y0) : (x - x0) / (x1 - x0), e = Math.min(x - x0, x1 - 1 - x, y - y0, y1 - 1 - y), k = u * n % 1, z = soft(0.06, 0.2, k) * soft(0.56, 0.42, k); if (e < frame) { h[o] = 5; t[o] *= 0.94; } else { h[o] = 4 * z; t[o] *= 0.8 + 0.2 * z - (e < frame + 7 ? 0.12 : 0); } } }; // waves in the sheet, a frame round it, less light in the dents
  ribs(at(BOX.side), 42, false, 30); ribs(at(BOX.top), 40, false, 18); ribs(at(BOX.back), 9, false, 34);
  const [x0, y0, x1, y1] = at(BOX.end), mid = (x0 + x1) >> 1; // two doors with four locking bars
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const o = y * N + x, e = Math.min(x - x0, x1 - 1 - x, y - y0, y1 - 1 - y), k = (y - y0) / (y1 - y0) * 5 % 1, z = soft(0.04, 0.12, k) * soft(0.96, 0.88, k); h[o] = e < 34 ? 5 : 3 * z; t[o] *= e < 34 ? 0.94 : 0.86 + 0.14 * z; if (Math.abs(x - mid) < 4 || e >= 34 && e < 40) { h[o] = -3; t[o] *= 0.35; } }
  for (const f of [0.17, 0.4, 0.6, 0.83]) { const x = x0 + f * (x1 - x0); brush(N, N, [[x, y0 + 26, 6], [x, y1 - 26, 6]], 1.5, (o, k) => { h[o] += (9 - h[o]) * k; t[o] += (1.06 - t[o]) * k; }); for (const y of [0.09, 0.36, 0.64, 0.91]) brush(N, N, [[x - 11, y0 + y * (y1 - y0), 7], [x + 11, y0 + y * (y1 - y0), 7]], 1.5, (o, k) => { h[o] += (12 - h[o]) * k; t[o] *= 1 - 0.18 * k; }); brush(N, N, [[x, y0 + 0.55 * (y1 - y0), 5], [x + 52 * (f < 0.5 ? 1 : -1), y0 + 0.55 * (y1 - y0), 5]], 1.5, (o, k) => { h[o] += (13 - h[o]) * k; }); }
  for (const b of Object.values(BOX)) { const [a, c, d, e] = at(b); // rust starts at the lower edge, at corners and scratches, and runs down
    for (let k = 0; k < 95; k++) { const x = a + (d - a) * r(), low = r() < 0.55, y = low ? e - 34 * r() : c + (e - c) * r(), R = 3 + 16 * r() ** 2; spot(N, N, x, y, R, 0.8, r, (o, q) => { const v = soft(1.2, 0.5, q + 0.5 * noise[o]); rust[o] = Math.max(rust[o], v); }); const l = 20 + 130 * r(); brush(N, N, [[x, y, 1 + 3 * r()], [x + 3 * (r() - 0.5), Math.min(e - 3, y + l), 0.5]], 2.5, (o, k, q) => { rust[o] = Math.max(rust[o], 0.5 * k * (1 - q)); }); }
    for (let k = 0; k < 22; k++) { const x = a + (d - a) * r(), y = c + (e - c) * (0.2 + 0.7 * r()), l = 10 + 90 * r() ** 2; brush(N, N, [[x, y, 0.6], [x + l, y + 14 * (r() - 0.5), 0.4]], 0.8, (o, q) => { bare[o] = Math.max(bare[o], 0.7 * q); }); } }
  // A number in stencil letters on the side and the doors, a yard number and nobody's name.
  const letters = (text, x, y, size) => [...text].forEach((ch, i) => { if (ch !== ' ') for (const l of FONT[ch]) brush(N, N, l.map(([u, v]) => [x + (i * 5.6 + u) * size / 6, y - v * size / 6, size / 13]), 1, (o, k) => { bare[o] = Math.max(bare[o], 1.6 * k * (0.8 + 0.4 * noise[o])); }); }); letters('YARD 0715', at(BOX.side)[2] - 420, 128, 46); letters('0715', mid + 110, y0 + 118, 34);
  return { N, h, t, rust, bare, noise };
});
const boxColour = (...rgb) => { const { N, t, rust, bare, noise } = box(); return image(N, N, (i, c) => { const q = clamp(rust[i], 0, 1), b = clamp(bare[i], 0, 1.4), z = bare[i] > 1 ? [188, 186, 178] : [150, 146, 138], v = t[i] * (1 + 0.05 * noise[i]); const iron = [92 + 26 * noise[i], 52 + 16 * noise[i], 34 + 9 * noise[i]]; for (let k = 0; k < 3; k++) { let a = rgb[k] * v; a += (z[k] * v - a) * Math.min(1, b); a += (iron[k] - a) * q * 0.9; c[k] = a; } }); };
const boxShine = () => { const { N, rust, noise } = box(), a = plane(N, N); for (let i = 0; i < N * N; i++) a[i] = 95 * (1 - 0.85 * clamp(rust[i], 0, 1)) * (1 + 0.15 * noise[i]); const q = mirrorHalf(a, N, N); return image(N / 2, N / 2, (i, c) => { c[0] = c[1] = c[2] = q[i]; }); };
const boxBumps = () => { const { N, h } = box(); return bumps(blur(h, N, N, 1), N, N, 0.35); };

// ---- lorry trailers: side with a curtain and straps, rear doors, and black parts ----
const TRAILER = { side: [0, 0, 1, 0.5], end: [0, 0.52, 0.42, 1], black: [0.46, 0.56, 0.62, 0.96], tyre: [0.66, 0.54, 0.88, 0.98] };
const trailer = () => keep('trailer', () => {
  const W = 2048, H = 1024, h = plane(W, H), c = [plane(W, H, 26), plane(W, H, 26), plane(W, H, 27)], r = random(9950), fold = hills(hills(plane(W, H), W, H, 70, 2, 0.6, 9951), W, H, 150, 5, 0.4, 9952), dirt = hills(hills(plane(W, H), W, H, 24, 12, 0.5, 9953), W, H, 300, 150, 0.4, 9954), S = H / 2, set = (o, v, k = 1) => { for (let i = 0; i < 3; i++) c[i][o] += (v[i] - c[i][o]) * k; };
  for (let y = 0; y < S; y++) for (let x = 0; x < W; x++) { const o = y * W + x, low = soft(0.7, 1, y / S + 0.1 * dirt[o]), v = 176 * (1 + 0.045 * fold[o]) * (1 - 0.3 * low) * (1 + 0.03 * dirt[o]); set(o, y < 26 || y > S - 30 || x < 22 || x > W - 23 ? [116, 118, 120] : [v, v * 0.995, v * 0.97]); h[o] = 2.5 * fold[o] + (y < 26 || y > S - 30 ? 4 : 0); }
  for (let k = 0; k < 24; k++) { const x = 60 + k * (W - 120) / 23; brush(W, H, [[x, 24, 3.5], [x + 2 * (r() - 0.5), S - 20, 3.5]], 1, (o, q) => { set(o, [58, 60, 64], q); h[o] += 2 * q; }); brush(W, H, [[x, S - 74, 8], [x, S - 52, 8]], 1.5, (o, q) => { set(o, [140, 141, 142], q); h[o] += 3 * q; }); }
  const [x0, y0, x1, y1] = TRAILER.end.map((v, i) => Math.round(v * (i % 2 ? H : W))), mid = (x0 + x1) >> 1; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const o = y * W + x, e = Math.min(x - x0, x1 - 1 - x, y - y0, y1 - 1 - y), v = 168 * (1 - 0.3 * soft(0.6, 1, (y - y0) / (y1 - y0) + 0.12 * dirt[o])); set(o, e < 16 ? [110, 112, 114] : Math.abs(x - mid) < 3 ? [40, 40, 42] : [v, v, v * 0.98]); if (y > y1 - 46 && y < y1 - 20 && e > 18) set(o, Math.floor((x + y) / 26) % 2 ? [150, 28, 22] : [190, 188, 180]); }
  for (const f of [0.2, 0.42, 0.58, 0.8]) brush(W, H, [[x0 + f * (x1 - x0), y0 + 12, 4], [x0 + f * (x1 - x0), y1 - 50, 4]], 1, (o, q) => { set(o, [130, 132, 134], q); h[o] += 4 * q; });
  const [tx0, ty0, tx1, ty1] = TRAILER.tyre.map((v, i) => Math.round(v * (i % 2 ? H : W))), cx = (tx0 + tx1) / 2, cy = (ty0 + ty1) / 2, R = (tx1 - tx0) / 2; for (let y = ty0; y < ty1; y++) for (let x = tx0; x < tx1; x++) { const o = y * W + x, d = Math.hypot((x - cx) / R, (y - cy) / ((ty1 - ty0) / 2)); set(o, d < 0.55 ? (d < 0.2 ? [70, 71, 72] : Math.abs(d - 0.36) < 0.05 && Math.sin(10 * Math.atan2(y - cy, x - cx)) > 0.1 ? [30, 30, 32] : [128, 128, 126]) : [25, 25, 26]); }
  return { W, H, h, c };
});
const trailerColour = () => { const { W, H, c: q } = trailer(); return image(W, H, (i, c) => { for (let k = 0; k < 3; k++) c[k] = q[k][i]; }); };
const trailerShine = () => { const { W, H, c: q } = trailer(), a = mirrorHalf(q[1], W, H); return image(W / 2, H / 2, (i, c) => { c[0] = c[1] = c[2] = 20 + 0.35 * a[i]; }); };
const trailerBumps = () => { const { W, H, h } = trailer(); return bumps(blur(h, W, H, 1), W, H, 0.3); };

// ---- lists ----
// Every picture: name, format, maker, the shared fields it is made from, numbers for the maker. Formats as the stock pictures in the same place have them.
const PICTURES = {
  tarmac_d: ['DXT5', roadColour, [roadGrain, grain]], tarmac_n: ['BC5U', roadBumps, [roadGrain, grain]], tarmac_broad_d: ['DXT5', broadColour, [broad]],
  white_d: ['DXT1', paintColour, [], [188, 185, 176]], yellow_d: ['DXT1', paintColour, [], [186, 130, 38]], paint_b: ['DXT1', paintBlend, [paintCover]], paint_s: ['DXT1', paintShine], paint_n: ['DXT1', paintBumps, [paintCover]],
  rubber_d: ['DXT1', rubberColour], rubber_b: ['DXT1', rubberBlend], seam_d: ['DXT1', seamColour], seam_b: ['DXT1', seamBlend, [seam]], seam_s: ['DXT1', seamShine], seam_n: ['DXT1', seamBumps, [seam]],
  repair_d: ['DXT1', repairColour, [repair, grain]], repair_b: ['DXT1', repairBlend, [repair, grain]], repair_s: ['DXT1', repairShine, [repair, grain]], repair_n: ['DXT1', repairBumps, [repair, grain]], spots_d: ['DXT1', spotsColour, [spots]], spots_b: ['DXT1', spotsBlend, [spots]], spots_s: ['DXT1', spotsShine, [spots]],
  concrete_d: ['DXT1', wallColour, [wall]], concrete_s: ['DXT1', wallShine, [wall]], concrete_n: ['DXT1', wallBumps, [wall]],
  box_red_d: ['DXT1', boxColour, [box], [118, 50, 36]], box_blue_d: ['DXT1', boxColour, [box], [38, 72, 104]], box_green_d: ['DXT1', boxColour, [box], [62, 86, 74]], box_s: ['DXT1', boxShine, [box]], box_n: ['DXT1', boxBumps, [box]],
  trailer_d: ['DXT1', trailerColour, [trailer]], trailer_s: ['DXT1', trailerShine, [trailer]], trailer_n: ['DXT1', trailerBumps, [trailer]],
};
const ROAD = 'tracks/chesterfield/road_main_new_generic_lt', road = { baseDSTexture: 'tarmac_d', broadNormalTexture: 'tarmac_n', detailDSTexture: 'tarmac_broad_d' };
// Every material: the stock one it is copied from, our pictures by the name of their place in the shader, changed numbers.
// Cracks and patches are copies of the painted stripes with the shine of the stock cracks. The stock cracks themselves (seams1) are drawn only where they lie
// exactly in the road ("Overlay", ETF_EQUAL). Ours lie millimetres above it, and all stock overlays that do so are "Overlay_floatingMesh" [data: 14 tracks].
const RELIEF = { broadNormalStrength: 1, globalSpecularFactor: 1 }; // the donor has 0 and 0.7. Sakitto and Oulton Park have the relief on [data], the shine is that of the archive "tarmac" in visuals/build.js. If the relief flickers in the distance, try 0.5
const TAR = { minSpecPower: 16, maxSpecPower: 32 };
const MATERIALS = {
  tarmac: { from: ROAD + '.bmt', season: 'SUM_', pictures: road, params: RELIEF }, tarmac_snow: { from: ROAD + '_snow.bmt', season: 'SNO_', pictures: road, params: RELIEF },
  white: { from: 'tracks/chesterfield/gridstripes.bmt', pictures: { diffuseTexture: 'white_d', blendTexture: 'paint_b', specularTexture: 'paint_s', normalTexture: 'paint_n' } }, yellow: { from: 'tracks/chesterfield/gridstripes.bmt', pictures: { diffuseTexture: 'yellow_d', blendTexture: 'paint_b', specularTexture: 'paint_s', normalTexture: 'paint_n' } },
  rubber: { from: 'tracks/chesterfield/seam_edge.bmt', pictures: { diffuseTexture: 'rubber_d', blendTexture: 'rubber_b', specularTexture: 'rubber_d' } },
  seam: { from: 'tracks/chesterfield/gridstripes.bmt', params: TAR, pictures: { diffuseTexture: 'seam_d', blendTexture: 'seam_b', specularTexture: 'seam_s', normalTexture: 'seam_n' } }, repair: { from: 'tracks/chesterfield/gridstripes.bmt', params: TAR, pictures: { diffuseTexture: 'repair_d', blendTexture: 'repair_b', specularTexture: 'repair_s', normalTexture: 'repair_n' } },
  spots: { from: 'tracks/chesterfield/seam_edge.bmt', pictures: { diffuseTexture: 'spots_d', blendTexture: 'spots_b', specularTexture: 'spots_s' } },
  concrete: { from: 'tracks/_data/static/gen_wall_conc1.bmt', pictures: { diffuseTexture: 'concrete_d', specularTexture: 'concrete_s', normalTexture: 'concrete_n' } },
  ...Object.fromEntries(['red', 'blue', 'green'].map(k => ['box_' + k, { from: 'tracks/chesterfield/gen_marshall_hut.bmt', pictures: { diffuseTexture: `box_${k}_d`, specularTexture: 'box_s', normalTexture: 'box_n' } }])),
  trailer: { from: 'tracks/chesterfield/gen_marshall_hut.bmt', pictures: { diffuseTexture: 'trailer_d', specularTexture: 'trailer_s', normalTexture: 'trailer_n' } },
};
const own = map => map.ground && map.ground.art, folder = map => `tracks\\${map.name.toLowerCase()}\\`, material = (map, k) => `${folder(map)}yard_${k}.mtx`, texture = (map, k) => `tracks\\textures\\${map.name.toLowerCase()}\\yard_${k}.dds`;

// What tools/map-layout.js builds with. Fields as in maps/donors/*.json; square = metres of map in one mesh, larger where little lies about.
function kinds(map, donor) {
  const art = own(map); if (!art) return {}; const d = donor.materials, all = k => ({ all: material(map, k) }), flat = d.crack.flags, both = ['alongV', 'alongU', 'uv0', 'uv1'], wide = 240, metal = { ...d.metal };
  return {
    tarmac: { ...d.tarmac, files: { 'SPR,SUM,AUT,WIN': material(map, 'tarmac'), SNO: material(map, 'tarmac_snow') }, planar: { uv0: { scale: [1 / art.tile, 1 / art.tile] }, uv1: { scale: [1 / art.broad, 1 / art.broad] }, uv2: d.tarmac.planar.uv2 } },
    white: { files: all('white'), streams: both, flags: flat, above: d.white.above, strip: [0, 0.5, PAINT.seen, 6], solid: [0.52, 0.98], field: 4 }, yellow: { files: all('yellow'), streams: both, flags: flat, above: d.yellow.above, strip: [0, 0.5, PAINT.seen, 6], solid: [0.52, 0.98], field: 4 },
    rubber: { files: all('rubber'), streams: d.patch.streams, flags: flat, above: 0.0102, strip: [0, 0.5, 0.9, 11], worn: [0.5, 1], square: wide },
    crack: { files: all('seam'), streams: d.crack.streams, flags: flat, above: 0.0092, strip: [0, 0.5, 1, 12], square: wide }, tar: { files: all('seam'), streams: d.crack.streams, flags: flat, above: 0.0088, strip: [0.5, 1, 0.31, 12], square: wide },
    repair: { files: all('repair'), streams: d.crack.streams, flags: flat, above: 0.0068, cells: 2, square: wide }, spots: { files: all('spots'), streams: d.patch.streams, flags: flat, above: 0.0084, cells: 4, square: wide },
    concrete: { ...d.concrete, files: all('concrete'), tile: [9] },
    metal: { ...metal, files: all('box_red') }, metalblue: { ...metal, files: all('box_blue') }, metalgreen: { ...metal, files: all('box_green') }, trailer: { ...metal, files: all('trailer') },
  };
}

// Our pictures as .dds. All together they take minutes, so each one is kept in build/map-art. Its name there changes when the code that makes it does.
const SHARED = [hills, brush, spot, blur, bumps, image, toRange, mirrorHalf, random, dds.write, JSON.stringify([PAINT, PATCH, BOX, TRAILER, FONT])].join('');
const mark = ([kind, make, from = [], numbers = []]) => crypto.createHash('sha256').update([SHARED, kind, make, ...from, numbers].join('|')).digest('hex').slice(0, 10);
function picture(name, say = () => {}) {
  const p = PICTURES[name], [kind, make, , numbers = []] = p, file = path.join(CACHE, `${name}-${mark(p)}.dds`); if (fs.existsSync(file)) { const b = fs.readFileSync(file); if (dds.length(b) === b.length) return b; }
  const t = Date.now(), b = dds.write(make(...numbers), kind); fs.mkdirSync(CACHE, { recursive: true }); for (const f of fs.readdirSync(CACHE)) if (f.replace(/-[0-9a-f]+\.dds$/, '') === name) fs.rmSync(path.join(CACHE, f)); fs.writeFileSync(file, b); say(`  ${name} ${b.readUInt32LE(16)} x ${b.readUInt32LE(12)} ${kind}, ${((Date.now() - t) / 1000).toFixed(0)} s`); return b;
}
// Reads back an archive written by pack(): Map of path -> data. Only for plain archives like ours.
function unpack(b) { const n = b.readUInt32LE(8), names = 0x130 + b.readUInt32LE(0x118) + 0x308, out = new Map(); for (let i = 0; i < n; i++) { const row = 0x130 + 42 * i, at = Number(b.readBigUInt64LE(names + 16 * i)), from = Number(b.readBigUInt64LE(row + 8)); out.set(b.toString('latin1', at + 1, at + 1 + b[at]).replace(/\\/g, '/'), b.subarray(from, from + b.readUInt32LE(row + 16))); } return out; }
const forget = () => once.clear(); // the big fields in memory

function pack(map, say) {
  const { pack: write } = require('./bff-pack.js'), { readArchive } = require('./track-course.js'), files = [], stock = {}, time = new Date(2026, 11, 28), name = map.donor;
  for (const m of Object.values(MATERIALS)) (stock[m.season || ''] ||= new Set()).add(m.from);
  for (const [season, want] of Object.entries(stock)) stock[season] = readArchive(`Pakfiles/TRACKS/${season}${name}.bff`, n => want.has(n));
  for (const [k, m] of Object.entries(MATERIALS)) {
    const from = stock[m.season || ''].get(m.from); if (!from) throw new Error(`${name} has no ${m.from}`); const v = bmt.view(bmt.parse(from)), title = material(map, k), strings = { [v.name]: title.split('\\').pop().replace('.mtx', '') };
    // A picture that stands in two places of the material is one text in the file, so it can only be exchanged for one of ours.
    const places = Object.entries(m.pictures); let data = from; const twice = new Set(places.map(([p]) => v.textures[p].toLowerCase()).filter((t, i, a) => a.indexOf(t) !== i));
    if (twice.size) data = split(data, places.map(([p]) => p)); const now = bmt.view(bmt.parse(data)).textures; for (const [p, t] of places) strings[now[p]] = texture(map, t);
    files.push({ name: title.replace('.mtx', '.bmt'), data: bmt.edit(data, { strings, params: m.params || {} }), time });
  }
  for (const k of new Set(Object.values(MATERIALS).flatMap(m => Object.values(m.pictures)))) files.push({ name: texture(map, k), data: picture(k, say), time }); forget();
  return { slot: SLOT, file: `Pakfiles/${SLOT}/patch.bff`, data: write(files, { name: 'patch' }) }; // plain layout, like the archive for the smoke, which the game reads [game]
}
// Gives every named picture place a text of its own.
function split(buf, names) {
  const m = bmt.parse(buf), at = (i, k) => m.elements.readUInt32LE(28 * i + 4 * k), own = i => m.attributes.slice(at(i, 1), at(i, 1) + at(i, 2)), text = a => a.type === 2 ? m.strings[a.place] : '';
  for (let i = 0; i < m.elements.length / 28; i++) { const a = own(i); if (!a.some(x => text(x) === 'EPT_TEXTURE')) continue; const name = names.find(n => a.some(x => text(x) === n)); if (!name) continue; for (let k = at(i, 4); k !== 0xFFFFFFFF; k = at(k, 5)) for (const x of own(k)) if (/\.dds$/i.test(text(x))) { m.strings.push(`${name}.dds`); x.place = m.strings.length - 1; } }
  return bmt.build(m);
}

module.exports = { kinds, pack, unpack, own, picture, PICTURES, MATERIALS, BOX, TRAILER, SLOT, material, texture };
if (require.main === module) {
  const args = process.argv.slice(2), i = args.indexOf('--look'), dir = i < 0 ? null : args.splice(i, 2)[1], [name, ...want] = args, { png } = require('./render.js'); if (!name || !dir) { console.log('usage: map-art.js <Name> --look <dir> [picture ...]'); process.exit(2); }
  fs.mkdirSync(dir, { recursive: true });
  for (const k of want.length ? want : Object.keys(PICTURES)) { const b = picture(k, console.log), top = dds.read(b, 0), n = top.w * top.h, sum = [0, 0, 0, 0], two = [0, 0, 0, 0]; for (let p = 0; p < 4 * n; p++) { sum[p & 3] += top.px[p]; two[p & 3] += top.px[p] ** 2; } let l = 0; while (Math.max(top.w, top.h) >> l > 1400) l++; const q = dds.read(b, l), rgb = Buffer.alloc(3 * q.w * q.h); for (let p = 0; p < q.w * q.h; p++) for (let c = 0; c < 3; c++) rgb[3 * p + c] = q.px[4 * p + c];
    fs.writeFileSync(path.join(dir, k + '.png'), png(q.w, q.h, rgb)); console.log(`${k}: mean ${sum.map(v => (v / n).toFixed(0)).join(' ')}, spread ${two.map((v, c) => Math.sqrt(v / n - (sum[c] / n) ** 2).toFixed(0)).join(' ')}`); }
}
