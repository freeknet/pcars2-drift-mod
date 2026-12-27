// Small helpers for painting our textures: noise that is the same in every run, blends, sheets of pixels.
'use strict';
const hash = (a, b, c = 0) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 2147483647); h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 16, 1911520717); return ((h ^ h >>> 15) >>> 0) / 2147483648 - 1; }; // -1 to 1
const mix = (a, b, t) => a + (b - a) * t, soft = t => t * t * (3 - 2 * t), clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, step = (a, b, v) => soft(clamp((v - a) / (b - a)));
const blend = (A, B, t) => [mix(A[0], B[0], t), mix(A[1], B[1], t), mix(A[2], B[2], t)], times = (A, k) => [A[0] * k, A[1] * k, A[2] * k];
// Long scratches: rows across, each row slowly changing along the turn (0 to 1, joins up with itself). -1 to 1
function streak(row, turn, parts, seed) {
  const i = Math.floor(row), f = soft(row - i), line = j => { const x = ((turn + hash(j, 7, seed)) % 1 + 1) % 1 * parts, k = Math.floor(x), t = soft(x - k); return mix(hash(j, k % parts, seed), hash(j, (k + 1) % parts, seed), t); }; return mix(line(i), line(i + 1), f);
}
// Soft spots of about one unit. -1 to 1
function cloud(x, y, seed) { const i = Math.floor(x), j = Math.floor(y), u = soft(x - i), v = soft(y - j); return mix(mix(hash(i, j, seed), hash(i + 1, j, seed), u), mix(hash(i, j + 1, seed), hash(i + 1, j + 1, seed), u), v); }
const sheet = (w, h = w) => ({ w, h, px: Buffer.alloc(w * h * 4) });
function put(s, x, y, rgb, a) { const p = 4 * (y * s.w + x), px = s.px; for (let i = 0; i < 3; i++) px[p + i] = rgb[i] <= 0 ? 0 : rgb[i] >= 255 ? 255 : Math.round(rgb[i]); px[p + 3] = a <= 0 ? 0 : a >= 255 ? 255 : Math.round(a); }
// Height differences (same unit as the distances) to the two numbers of a normal map: red leans to the right, green leans down.
function tilt(s, x, y, right, down) { const l = Math.min(1, 0.92 / (Math.hypot(right, down) || 1)); put(s, x, y, [128 - 127 * right * l, 128 - 127 * down * l, 0], 255); }
module.exports = { hash, mix, soft, clamp, step, blend, times, streak, cloud, sheet, put, tilt };
