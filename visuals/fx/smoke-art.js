// Makes the pictures of our tyre smoke: 64 stages of one slowly boiling puff, and the still picture that tells the game which way its surface looks.
//   node visuals/fx/smoke-art.js --out <folder>       drift_smoke_anim.dds (4096), drift_smoke_n.dds and pictures to look at
//     --size 2048          a smaller sheet, 256 pixels for each puff
//     --stock <folder>     the game's own tyresmokeanim.dds and tyre_smoke_stat_n.dds, taken out of its archives: for the comparison pictures only
//     --raw <file>         keeps the result of the simulation there, or takes it from there: then only light and density are done again
//     --grid 160           coarser simulation, for a quick try.  --set name=value,name=value  other settings, see PUFF and TONE
// Needs Edge or Chrome and a graphics chip that knows WebGPU. Everything in the pictures is worked out here, from fixed random numbers: nothing is taken from the game or the net.
'use strict';
const fs = require('node:fs'), path = require('node:path'), { parseArgs } = require('node:util');
const { open } = require('./smoke-browser.js'), { CHANNELS } = require('./smoke-sim.js'), { encode } = require('./smoke-encode.js'), show = require('./smoke-preview.js'), dds = require('../../kit/f40/wheel-material/dds.js');
const FRAMES = 64, clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;

// The simulation. Lengths are parts of the box. pace: time from one picture to the next, so a higher pace boils faster (the game shows 8 pictures a second and blends from one to the next).
const PUFF = { seed: 7, grid: 320, size: 512, frames: FRAMES, overlap: 16, pace: 2.4, steps: 4, warm: 60, solve: 8,
  push: 0.0017, rise: 0.0003, whirl: 0.06, drag: 0.02,             // hot smoke outwards, upwards, small whirls, brake
  fade: 0.015, cool: 0.05, erode: 0.003, near: 0.17, thinOut: 0.22, tear: 0.018, rim: 0.42, // losses: everywhere, and more of them far from the middle
  sharpS: 0.9, sharpV: 0.7,                                        // how sharp smoke and flow are carried along. The flow at 1 gives stripes along the grid
  life: 16, every: 1.15, spread: 0.22, lump: 0.08, speed: 0.004, feed: 1, grow: 0.06, // the lumps of new smoke
  zoom: 0.93, edge0: 0.36, edge1: 0.468,                           // how much of the box is seen, and where every picture ends in nothing
  lamp: [0.25, 0.9, 0.4], thick: 35 };                             // the light from above, and how deep it goes
// From smoke to picture.
// dense: how quickly smoke becomes solid. thin: less than this is nothing. even: how far all 64 pictures get the same amount of smoke.
// key and sky: shares of the two lights. wide, middle, fine: how strong differences of light are, by their size. dark: the darkest shade.
const TONE = { dense: 6.2, thin: 0.008, even: 0.7, key: 0.5, sky: 0.5, wide: 1.35, middle: 0.8, fine: 0.4, calm: 0.35, dark: 0.67 };

// Fills the empty part of each picture with the colour next to it. Else the smaller levels would mix the smoke's rim with black.
function spread(col, wt, n) {
  const c = [col], w = [wt]; for (let s = n; s > 1; s >>= 1) { const a = c.at(-1), b = w.at(-1), h = s >> 1, C = new Float32Array(h * h), B = new Float32Array(h * h); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) { let sum = 0, k = 0; for (let j = 0; j < 4; j++) { const p = (2 * y + (j >> 1)) * s + 2 * x + (j & 1); sum += a[p] * b[p]; k += b[p]; } C[y * h + x] = k > 0 ? sum / k : 0; B[y * h + x] = Math.min(1, k); } c.push(C); w.push(B); }
  for (let l = c.length - 2; l >= 0; l--) { const s = n >> l, h = s >> 1, a = c[l], b = w[l], C = c[l + 1]; for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const p = y * s + x; if (b[p] >= 1) continue; const u = clamp(x / 2 - 0.25, 0, h - 1), v = clamp(y / 2 - 0.25, 0, h - 1), i = Math.floor(u), j = Math.floor(v), i1 = Math.min(h - 1, i + 1), j1 = Math.min(h - 1, j + 1), up = mix(mix(C[j * h + i], C[j * h + i1], u - i), mix(C[j1 * h + i], C[j1 * h + i1], u - i), v - j); a[p] = mix(up, a[p], b[p]); } }
  return c[0];
}

// A soft average over 2 r + 1 pixels, three times over, which comes close to a bell curve.
function blur(src, n, r) {
  let a = src, b = new Float32Array(n * n); for (let pass = 0; pass < 3; pass++) for (const across of [true, false]) { const step = across ? 1 : n, line = across ? n : 1; for (let l = 0; l < n; l++) { const o = l * line; let s = 0; for (let i = -r; i <= r; i++) s += a[o + clamp(i, 0, n - 1) * step]; for (let i = 0; i < n; i++) { b[o + i * step] = s / (2 * r + 1); s += a[o + Math.min(n - 1, i + r + 1) * step] - a[o + Math.max(0, i - r) * step]; } } const t = a === src ? new Float32Array(n * n) : a; a = b; b = t; }
  return a;
}
// Hundreds of puffs lie over each other. Loud fine detail then adds up to wool, and only wide lobes make rolling billows. So the light is taken apart by size and put together again.
function shape(v, n, T) { const a = blur(v, n, Math.round(n / 170)), b = blur(v, n, Math.round(n / 40)), c = blur(v, n, Math.round(n / 9)), o = new Float32Array(n * n); for (let i = 0; i < o.length; i++) o[i] = c[i] + T.wide * (b[i] - c[i]) + T.middle * (a[i] - b[i]) + T.fine * (v[i] - a[i]); return o; }

function tone(raw, n, T) { // raw: Map of picture number to numbers
  const keys = [...raw.keys()].sort((a, b) => a - b), mass = keys.map(k => { const d = raw.get(k); let s = 0; for (let i = 0; i < n * n; i++) s += 1 - Math.exp(-T.dense * d[i * CHANNELS + 3]); return s / n / n; }), mean = mass.reduce((a, b) => a + b, 0) / mass.length, out = new Map();
  keys.forEach((key, at) => { const d = raw.get(key), shade = new Float32Array(n * n), sure = new Float32Array(n * n), alpha = new Float32Array(n * n), k = T.dense * (mean / mass[at]) ** T.even;
    for (let i = 0; i < n * n; i++) { const p = i * CHANNELS, cover = d[p + 2]; if (cover > 1e-4) shade[i] = clamp((T.key * d[p] + T.sky * d[p + 1]) / cover, 0, 1); sure[i] = clamp(cover * 4, 0, 1) ** 2; const a = 1 - Math.exp(-k * d[p + 3]); alpha[i] = clamp((a - T.thin) / (1 - T.thin), 0, 1); }
    
    const calm = blur(alpha, n, Math.round(n / 170)); for (let i = 0; i < alpha.length; i++) if (alpha[i] > 0) alpha[i] = Math.min(alpha[i] * 1.5, mix(alpha[i], calm[i], T.calm * alpha[i])); // calmer inside, edges stay torn
    out.set(key, { shade: shape(spread(shade, sure, n), n, T), alpha }); });
  // The lightest and darkest smoke of all 64 pictures become the ends of the scale: 1 of 50 pixels may lie beyond each end.
  const count = new Float64Array(2048); let all = 0; for (const { shade, alpha } of out.values()) for (let i = 0; i < shade.length; i++) { count[clamp(Math.floor(shade[i] * 2048), 0, 2047)] += alpha[i]; all += alpha[i]; }
  const at = q => { let s = 0; for (let i = 0; i < 2048; i++) { s += count[i]; if (s >= q * all) return i / 2048; } return 1; }, low = at(0.02), high = at(0.98); for (const { shade } of out.values()) for (let i = 0; i < shade.length; i++) shade[i] = (shade[i] - low) / (high - low);
  return { frames: out, mass };
}
const colours = (shade, T) => { const s = clamp(shade, 0, 1), v = mix(T.dark, 1, s); return [v * mix(0.97, 1, s), v * mix(0.988, 1, s), v]; }; // light to a very light grey, a little blue in the shade

function sheetOf(frames, n, T) {
  const W = n * 8, px = Buffer.alloc(W * W * 4); for (const [f, { shade, alpha }] of frames) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, p = 4 * (((f >> 3) * n + y) * W + (f & 7) * n + x), c = colours(shade[i], T); px[p] = Math.round(c[0] * 255); px[p + 1] = Math.round(c[1] * 255); px[p + 2] = Math.round(c[2] * 255); px[p + 3] = Math.round(alpha[i] * 255); }
  return { w: W, h: W, px };
}

// The still picture. Read off the game's own one: red = right, green = up, both from -1 to 1; blue = towards the viewer, from 0 to 1 (not -1 to 1);
// alpha = depth, 1 in the middle and down to 0.25 at the rim, and 0.25 outside. Ours has the mean shape of our 64 puffs instead of a perfect ball.
function normals(frames, n) {
  const mean = new Float32Array(n * n), N = 256, px = Buffer.alloc(N * N * 4); for (const { alpha } of frames.values()) for (let i = 0; i < mean.length; i++) mean[i] += alpha[i] / frames.size;
  let h = new Float32Array(N * N); const k = n / N; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) s += mean[(y * k + j) * n + x * k + i]; h[y * N + x] = s / k / k; }
  const blur = r => { for (let pass = 0; pass < 3; pass++) for (const d of [1, N]) { const o = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0, c = 0; for (let i = -r; i <= r; i++) { const X = d === 1 ? x + i : x, Y = d === 1 ? y : y + i; if (X >= 0 && Y >= 0 && X < N && Y < N) { s += h[Y * N + X]; c++; } } o[y * N + x] = s / c; } h = o; } }; blur(7);
  // How far out is the rim in each direction: where the mean density falls to a tenth of its middle.
  const mid = Math.max(...h), A = 180, rim = new Float32Array(A); for (let a = 0; a < A; a++) { const t = a / A * 2 * Math.PI; let r = 0.5; for (; r > 0.1; r -= 0.002) { const x = Math.floor((0.5 + r * Math.cos(t)) * N), y = Math.floor((0.5 - r * Math.sin(t)) * N); if (x >= 0 && y >= 0 && x < N && y < N && h[y * N + x] > 0.1 * mid) break; } rim[a] = r; }
  const round = rim.reduce((a, b) => a + b, 0) / A, even = Float32Array.from(rim, (_, a) => { let s = 0; for (let i = -14; i <= 14; i++) s += rim[(a + i + A) % A]; return mix(round, s / 29, 0.5); }); // half way to a circle, because one still picture must fit all 64
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = (x + 0.5) / N - 0.5, Y = 0.5 - (y + 0.5) / N, r = Math.hypot(X, Y), t = (Math.atan2(Y, X) / 2 / Math.PI + 1) % 1 * A, i = Math.floor(t), R = mix(even[i % A], even[(i + 1) % A], t - i) * 1.08, q = r / R, side = Math.min(q, 1) * 0.96, c = r > 1e-6 ? [X / r * side, Y / r * side] : [0, 0], p = 4 * (y * N + x);
    px[p] = Math.round((c[0] + 1) * 127.5); px[p + 1] = Math.round((c[1] + 1) * 127.5); px[p + 2] = Math.round(Math.sqrt(1 - side * side) * 255); px[p + 3] = Math.round(255 * (0.25 + 0.75 * Math.max(0, 1 - q))); }
  return { w: N, h: N, px };
}

async function simulate(P) {
  const raw = new Map(), page = await open([path.join(__dirname, 'smoke-sim.js')], (name, b) => raw.set(+name.slice(5), new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))));
  try { const r = await page.run(`SMOKE.run(${JSON.stringify(P)})`); console.log(`simulation: ${r.seconds.toFixed(0)} s`); } finally { await page.close(); } return raw;
}
const save = (file, raw, n) => { const fd = fs.openSync(file, 'w'); for (let f = 0; f < FRAMES; f++) { const d = raw.get(f), b = new Float16Array(d); fs.writeSync(fd, Buffer.from(b.buffer)); } fs.closeSync(fd); };
const load = file => { const b = fs.readFileSync(file), one = b.length / FRAMES, n = Math.sqrt(one / 2 / CHANNELS), raw = new Map(); if (n % 1) throw new Error('this is no file of raw smoke'); for (let f = 0; f < FRAMES; f++) raw.set(f, Float32Array.from(new Float16Array(b.buffer.slice(b.byteOffset + f * one, b.byteOffset + (f + 1) * one)))); return raw; };

async function main() {
  const { values: v } = parseArgs({ options: { out: { type: 'string' }, size: { type: 'string', default: '4096' }, stock: { type: 'string' }, raw: { type: 'string' }, grid: { type: 'string' }, set: { type: 'string' }, 'no-dds': { type: 'boolean' } } });
  if (!v.out) throw new Error('where to? --out <folder>'); const size = +v.size, n = size / 8, began = Date.now(), P = { ...PUFF, size: Math.max(n, 256) }, T = { ...TONE }; if (![4096, 2048, 1024].includes(size)) throw new Error('--size is 4096, 2048 or 1024');
  if (v.grid) P.grid = +v.grid; for (const s of v.set ? v.set.split(',') : []) { const [k, x] = s.split('='); if (k in P) P[k] = +x; else if (k in T) T[k] = +x; else throw new Error('no setting ' + k); }
  fs.mkdirSync(v.out, { recursive: true }); const to = f => path.join(v.out, f);
  const cached = v.raw && fs.existsSync(v.raw), raw = cached ? load(v.raw) : await simulate(P), m = Math.sqrt(raw.get(0).length / CHANNELS); if (raw.size !== FRAMES) throw new Error(`only ${raw.size} pictures came back`); if (v.raw && !cached) save(v.raw, raw, m);
  const { frames, mass } = tone(raw, m, T); let sheet = sheetOf(frames, m, T); while (sheet.w > size) sheet = dds.half(sheet); if (sheet.w !== size) throw new Error('the raw smoke is smaller than --size');
  const still = normals(frames, m); console.log(`mean density of the pictures: ${Math.round(255 * Math.min(...mass))} to ${Math.round(255 * Math.max(...mass))} of 255 before evening out`);
  if (!v['no-dds']) { fs.writeFileSync(to('drift_smoke_anim.dds'), await encode(sheet)); fs.writeFileSync(to('drift_smoke_n.dds'), dds.write(still, 'DXT5')); }
  let small = sheet; while (small.w > 1024) small = dds.half(small); fs.writeFileSync(to('sheet.png'), show.sheet(small)); fs.writeFileSync(to('normal.png'), show.sheet(still)); fs.writeFileSync(to('blend.png'), show.between(sheet, 30)); fs.writeFileSync(to('puffs.png'), show.singles(sheet, [0, 8, 16, 24, 32, 40, 48, 56]));
  // The comparison uses the finished files, so faults of the packing are in the picture too.
  const ours = v['no-dds'] ? { anim: sheet, normal: still } : { anim: dds.read(fs.readFileSync(to('drift_smoke_anim.dds'))), normal: dds.read(fs.readFileSync(to('drift_smoke_n.dds'))) }, sets = [{ anim: show.levels(ours.anim, dds.half), normal: show.levels(ours.normal, dds.half) }];
  if (v.stock) { const [a, b] = ['tyresmokeanim.dds', 'tyre_smoke_stat_n.dds'].map(f => dds.read(fs.readFileSync(path.join(v.stock, f)))); sets.unshift({ anim: show.levels(a, dds.half), normal: show.levels(b, dds.half) }); }
  for (const [name, how] of [['trail-game', { count: 260, strength: 0.09 }], ['trail-thick', { count: 200, strength: 0.32 }], ['trail-near', { count: 170, strength: 0.4, seed: 8, far: 6 }], ['trail-turned', { count: 200, strength: 0.32, turn: true }]]) fs.writeFileSync(to(name + '.png'), show.under(...sets.map(s => show.trail(s, how))));
  console.log(`${v.out}: ${((Date.now() - began) / 1000).toFixed(0)} s`);
}
if (require.main === module) main().then(() => process.exit(0), e => { console.error(e.message); process.exit(1); });
module.exports = { PUFF, TONE, tone, sheetOf, normals };
