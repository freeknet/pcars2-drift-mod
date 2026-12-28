// Draws our own wheel and tyre textures. The same run always gives the same files. About a minute, three processes at most.
//   node kit/f40/wheel-material/make-textures.js [folder for preview pictures]
// Run it again after every change to the shape in parts/wheels.js, because shadows and worn edges are worked out from the real wheel (bake.js).
// Where each piece lies on the sheet: layout.js. The tyre pictures: tyre-textures.js.
'use strict';
const fs = require('fs'), path = require('path'), dds = require('./dds.js'), L = require('./layout.js'), { text } = require('./letters.js'), { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const { hash, mix, clamp, step, blend, times, streak, cloud, sheet, put, tilt } = require('./paint.js'), W = L.SIZE, OUT = path.join(__dirname, 'vehicles', 'textures'), TAU = Math.PI * 2, mm = 0.001;

// Colour (diff), mirror colour (spec) and gloss, 0 to 255. Stock wheels use: gold 74-104,58-86,24-54 with 172-222,133-182,49-112
// and gloss 25-66; polished 30-60 with 202-230 and gloss 129-255. Ours follows the photos: a warm satin gold.
const GOLD = { diff: [122, 96, 50], spec: [240, 202, 130], gloss: 84 };
const POLISH = { diff: [74, 75, 78], spec: [222, 222, 224], gloss: 242 };
const STEEL = { diff: [56, 57, 60], spec: [204, 205, 208], gloss: 150 }, BLACK = { diff: [15, 15, 17], spec: [58, 58, 64], gloss: 124 };
const SQUARES = { steel: STEEL, dark: { diff: [7, 7, 7], spec: [20, 20, 21], gloss: 30 }, weight: { diff: [46, 46, 48], spec: [112, 112, 116], gloss: 52 }, black: BLACK, chrome: { diff: [58, 59, 61], spec: [228, 228, 230], gloss: 236 } };
// Sizes and numbers cut into the ring between the bolts. Our own, no brand. Front wheels use the first half turn of the ring picture, rear wheels the second.
const ENGRAVED = [['12Jx17', 'NO 0417-F'], ['15.5Jx18', 'NO 0417-R']].map(row => row.map(text)), PADS = [2.5, 8.5], ARMS = L.SPOKES; // PADS: which places between the twelve bolts of a half turn

const HALFW = W / 2;
const sample = (m, x, y) => { const u = clamp(x / 2 - 0.25, 0, HALFW - 1.001), v = clamp(y / 2 - 0.25, 0, HALFW - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * HALFW + i; return mix(mix(m[k], m[k + 1], a), mix(m[k + HALFW], m[k + HALFW + 1], a), b); };

// ---- finishes: what a place looks like, from its grain g (-1 to 1), how open it is and how worn ----
// Gold gets darker and warmer in the pockets, because there it mostly mirrors other gold. Sharp edges are a little lighter. The photos show smooth satin paint, so the brushing is only just there.
function gold(g, open, edge, x, y, { plain = 1 } = {}) {
  const worn = step(0.09, 0.30, edge), s = clamp(open / 0.93 + 0.30 * worn, 0.05, 1), flake = hash(x, y, 21), spot = cloud(x / 37, y / 37, 5), wear = worn * (0.70 + 0.20 * cloud(x / 23, y / 23, 6) + 0.05 * flake) * plain, dust = clamp((0.62 - s) * 1.1) * (0.8 + 0.3 * spot);
  let d = [GOLD.diff[0] * s ** 0.85, GOLD.diff[1] * s ** 1.05, GOLD.diff[2] * s ** 1.65], p = [GOLD.spec[0] * s ** 0.62, GOLD.spec[1] * s ** 0.86, GOLD.spec[2] * s ** 1.55], gloss = GOLD.gloss * (1 + 0.08 * g + 0.10 * flake + 0.07 * spot);
  const k = 1 + 0.020 * g + 0.045 * flake + 0.018 * spot; d = blend(times(d, k), [152, 128, 82], wear * 0.30); p = blend(times(p, k), [255, 232, 176], wear * 0.35); gloss = mix(gloss, 120, wear * 0.4);
  d = blend(d, [40, 31, 18], dust * 0.45); p = blend(p, [104, 80, 44], dust * 0.45); return [d, p, gloss * (1 - 0.35 * dust)];
}
const wall = (g, open, edge, x, y) => { const [d, p, gloss] = gold(g, 1.15 * open ** 1.25, edge, x, y); return [d, times(p, 1.06), gloss * 1.5]; }; // the pockets: smoother than the face, so that their round walls catch a sharp light, and nearly black where nothing reaches
function metal({ diff, spec, gloss }, g, open, edge, { wear = 0, dust = 0, power = 0.8 } = {}) {
  const s = clamp(open / 0.9, 0.08, 1) ** power, w = wear * step(0.10, 0.4, edge), a = blend(times(diff, s * (1 + 0.06 * g)), [120, 120, 122], w), b = blend(times(spec, s * (1 + 0.035 * g)), [206, 206, 210], w); return [blend(a, [34, 27, 19], dust), blend(b, [70, 60, 48], dust), mix(gloss * (1 + 0.10 * g), 40, dust)];
}

// ---- pieces: grain and height in mm at a place, then the finish. s, t: place in the rectangle, 0 to 1 ----
const lines = (row, turn, seed, parts = 11) => 0.58 * streak(row / 1.3, turn, parts, seed) + 0.30 * streak(row / 3.1, turn, parts - 2, seed + 1) + 0.16 * streak(row / 9, turn, 5, seed + 2); // brushing along the turn; row in pixels
const along = (x, y, seed, long) => 0.58 * cloud(x / long, y / 1.3, seed) + 0.30 * cloud(x / long / 1.4, y / 3.1, seed + 1) + 0.16 * cloud(x / long / 2, y / 9, seed + 2); // brushing along x
const FACEMM = (L.FACE.p1 - L.FACE.p0) / (L.RECT.face[2] - 1) * 1000, GRAIN = 0.0020; // mm per pixel, height of the brushing in mm
const legs = p => 11.5 + 0.30 * Math.max(0, p - 108) + 0.0008 * Math.max(0, p - 108) ** 2; // mm from the middle line of an arm to the middle of a leg: the grain spreads with the legs
const PIECES = {
  face: { mm: [FACEMM, FACEMM], look(s, t, x, y) {
    const p = (L.FACE.p0 + s * (L.FACE.p1 - L.FACE.p0)) * 1000, q = (t - 0.5) * 2 * L.FACE.q * 1000, r = Math.hypot(p, q), turn = Math.atan2(q, p) / TAU * ARMS + 0.5;
    const ring = Math.max(1 - step(66, 78, r), step(170, 174, r)), a = along(p / FACEMM, Math.abs(q) / legs(p) * 11.5 / FACEMM + 300 * (q < 0), 31, 150), b = lines(r / FACEMM, turn, 41, 3), g = mix(a, b, ring); return { g, h: g * GRAIN };
  }, finish: gold },
  gapWall: { mm: [0.15, 0.13], look: (s, t, x, y) => { const g = along(x, y, 51, 120); return { g: 0.7 * g, h: g * GRAIN * 0.6 }; }, finish: wall },
  forkWall: { mm: [0.15, 0.19], look: (s, t, x, y) => { const g = along(x, y, 61, 120); return { g: 0.7 * g, h: g * GRAIN * 0.6 }; }, finish: wall },
  back: { mm: [0.31, 0.51], look: (s, t, x, y) => ({ g: 0.5 * cloud(x / 3, y / 3, 71), h: 0 }), finish: gold },
  bowl: { mm: [0.306, 0.35], look: (s, t, x, y) => { const g = lines(y, s, 81, 9); return { g, h: g * GRAIN }; }, finish: (g, open, edge, x, y) => gold(g, open * 1.22, edge, x, y) },
  ring: ringPiece(0), ring2: ringPiece(1),
  lip: { mm: [0.69, 0.46], look: (s, t, x, y) => { const g = 0.18 * streak(y / 1.5, s, 3, 91) + 0.12 * streak(y / 9, s, 2, 92), haze = 0.3 * streak(y / 60, s, 4, 93); return { g: g + haze, h: g * 0.001 }; }, finish: lipFinish },
  barrel: { mm: [0.72, 1.45], look: (s, t, x, y) => { const g = lines(y, s, 101, 7); return { g, h: g * 0.02, t }; }, finish: (g, open, edge, x, y, { t }) => metal({ diff: [70, 71, 73], spec: [172, 173, 176], gloss: 92 }, g, open, edge, { dust: 0.18 + 0.30 * step(0.2, 0.9, t) + 0.10 * cloud(x / 60, y / 12, 111) }) },
  pit: { mm: [L.PIT * 2000 / L.RECT.pit[2], L.PIT * 2000 / L.RECT.pit[2]], look(s, t) {
    const z = (s - 0.5) * 2 * L.PIT, yy = (0.5 - t) * 2 * L.PIT, r = Math.hypot(z, yy), a = Math.atan2(z, yy), six = ((a - 0.2) / TAU * 6 % 1 + 1) % 1, hex = r * Math.cos((six - 0.5) * TAU / 6), g = lines(r * 5400, a / TAU + 0.5, 121, 7), kind = Math.abs(yy * Math.cos(0.42) + z * Math.sin(0.42)) < 0.0160 && Math.abs(z * Math.cos(0.42) - yy * Math.sin(0.42)) < 0.0020 ? 'bar' : r < 0.0288 ? 'cap' : hex < 0.0274 ? 'nut' : 'seat'; return { g, h: g * (kind === 'seat' ? 0.02 : 0.008), kind };
  }, finish: (g, open, edge, x, y, { kind }) => kind === 'bar' ? metal(SQUARES.chrome, 0, 0.9, 0) : /* the far wheel has no bar of its own */ kind === 'seat' ? metal(STEEL, g * 1.4, 0.10 + 1.1 * open, edge) : metal(BLACK, g * 0.5, Math.min(1, open * 1.25), edge, { wear: kind === 'nut' ? 0.4 : 0.12 }) },
  nutSide: { mm: [0.13, 0.07], look: (s, t, x, y) => { const g = along(x, y, 131, 40); return { g, h: g * 0.008 }; }, finish: (g, open, edge, x, y, { s, t }) => metal(BLACK, g, Math.max(open, 0.55), Math.max(edge, 0.4 * (1 - step(0, 0.05, Math.min(s, 1 - s))), 0.35 * (1 - step(0, 0.08, t))), { wear: 0.5 }) },
  bolt: { mm: [0.056, 0.056], look: () => ({ g: 0, h: 0 }), finish: (g, open, edge) => metal({ diff: [66, 67, 70], spec: [226, 227, 231], gloss: 170 }, 0, 0.45 + 0.8 * open, edge, { power: 0.6 }) },
  disc: { mm: [0.64, 0.64], look: (s, t) => { const r = Math.hypot(s - 0.5, t - 0.5) * 632, g = lines(r, Math.atan2(s - 0.5, 0.5 - t) / TAU + 0.5, 141); return { g, h: g * 0.01 }; }, finish: (g, open, edge, x, y) => gold(g, 0.9, 0, x, y) },
  ...Object.fromEntries(Object.entries(SQUARES).map(([n, m]) => [n, { mm: [1, 1], look: () => ({ g: 0, h: 0 }), finish: () => [m.diff, m.spec, m.gloss] }])),
};
// Front of the ring: brushed round, sizes cut in, and the bolts painted where the far wheel has none of its own.
function ringPiece(half) {
  const R = 0.1885, perU = Math.PI * R * 1000 / 2048, perV = L.RINGMM / L.RECT.ring[3], tall = 5.0 / 6; // tall: mm per letter unit
  return { mm: [perU, perV], look(s, t, x, y) {
    const g = lines(y, s, 151 + 10 * half, 9), r = 200 - L.ringMM(t), at = s * ARMS, k = PADS.findIndex(p => Math.abs(at - p) < 0.45), across = (at - Math.round(at)) * Math.PI / ARMS * 188, bolt = Math.hypot(across, r - 188); let cut = 0; // bolts at the whole numbers
    if (k >= 0) { const word = ENGRAVED[half][k], away = word.away((at - PADS[k]) * Math.PI / ARMS * R * 1000 / tall + word.width / 2, (r - 191.6) / tall + 3) * tall; cut = 1 - step(0.20, 0.60, away); }
    return { g, h: g * GRAIN - 0.20 * cut, cut, bolt };
  }, finish(g, open, edge, x, y, { cut, bolt }) { // the figures show by their shadow (normal map), the paint in them is the same gold
    if (bolt < 4.15) { const rim = step(3.0, 3.3, bolt) * (1 - step(3.9, 4.15, bolt)), hole = 1 - step(1.1, 1.5, bolt); return metal({ diff: [60, 61, 64], spec: [220, 221, 225], gloss: 178 }, 0, 0.92 - 0.35 * rim - 0.5 * hole, 0); }
    const [d, p, l] = gold(g, open, edge, x, y); return [times(d, 1 - 0.15 * cut), times(p, 1 - 0.20 * cut), l];
  } };
}
// The lip mirrors what lies in the wheel, which the game cannot work out: near the seam a squeezed picture of the ring with its bolts, with a clear edge,
// and a gold glow on the two walls of the steps. The bottom of the first step is a dark line. t: 0 at the tyre, 1 at the seam (lipProfile in parts/wheels.js).
function lipFinish(g, open, edge, x, y, { t, s }) {
  let [d, p, gloss] = metal(POLISH, g * 0.4, Math.min(1, open * 1.12 + 0.06), edge, { power: 0.45 }); const tint = (dd, pp, k) => { d = blend(d, dd, k); p = blend(p, pp, k); };
  const m = (0.988 - t) / 0.110, at = s * 2 * ARMS, turn = (at - Math.round(at)) * Math.PI / ARMS * 200, bolt = Math.hypot(turn / 5.2, (m * 30 - 12) / 4.4);
  if (m > 0 && m < 1.1) { const light = 0.92 - 0.62 * step(16, 19, m * 30) * (1 - step(21.5, 23.5, m * 30)) - 0.10 * hash(Math.floor(at * 6), 5, 97) ** 2; tint(times([100, 76, 36], light), times([188, 140, 66], light), 0.80 * step(0, 0.05, m) * (1 - step(1.0, 1.1, m))); if (bolt < 1.2) tint([80, 80, 82], [214, 214, 216], 0.45 * (1 - step(0.7, 1.2, bolt))); }
  tint([92, 72, 38], [206, 168, 104], 0.42 * step(0.262, 0.272, t) * (1 - step(0.296, 0.304, t)) + 0.46 * step(0.402, 0.415, t) * (1 - step(0.455, 0.470, t)));
  const line = 0.55 * step(0.296, 0.306, t) * (1 - step(0.322, 0.334, t)); return [times(d, 1 - line), times(p, 1 - line), gloss * (1 - 0.3 * step(0.985, 1, t))];
}

// ---- drawing ----
const sheets = Object.fromEntries(['diff', 'spec', 'nmp', 'blurDiff', 'blurSpec'].map(k => [k, sheet(W)])), PAD = 4; // every piece is painted a little over its edge
function draw({ open, edge }) {
  for (let i = 0; i < W * W; i++) { const x = i % W, y = (i - x) / W; put(sheets.diff, x, y, GOLD.diff, 255); put(sheets.spec, x, y, GOLD.spec, GOLD.gloss); put(sheets.nmp, x, y, [128, 128, 0], 255); }
  for (const [name, [x0, y0, w, h]] of Object.entries(L.RECT)) {
    const { mm: [du, dv], look, finish } = PIECES[name], wide = w === W, X0 = wide ? 0 : -PAD, X1 = wide ? w : w + PAD, row = X1 - X0 + 2, high = new Float32Array(row * (h + 2 * PAD + 2)), seen = [], bolt = name === 'bolt';
    for (let j = -PAD - 1; j < h + PAD + 1; j++) for (let i = X0 - 1; i < X1 + 1; i++) { const s = wide ? ((i + 0.5) / w + 1) % 1 : clamp(i / (w - 1)), t = clamp(j / (h - 1)), v = look(s, t, wide ? (i + w) % w : i, j); high[(j + PAD + 1) * row + i - X0 + 1] = v.h; v.s = s; v.t = t; seen.push(v); }
    for (let j = -PAD; j < h + PAD; j++) for (let i = X0; i < X1; i++) {
      const X = x0 + i, Y = y0 + j; if (X < 0 || Y < 0 || X >= W || Y >= W) continue; const k = (j + PAD + 1) * row + i - X0 + 1, v = seen[k], bx = x0 + (wide ? i : clamp(i, 1, w - 2)), by = y0 + clamp(j, 1, h - 2);
      const [d, p, gloss] = finish(v.g, sample(open, bx, by), bolt ? 0 : sample(edge, bx, by), X, Y, v); put(sheets.diff, X, Y, d, 255); put(sheets.spec, X, Y, p, gloss); tilt(sheets.nmp, X, Y, (high[k + 1] - high[k - 1]) / 2 / du, (high[k + row] - high[k - row]) / 2 / dv);
    }
  }
  blur();
}
// At speed: everything that turns is an average of its own circle, and the arms a see-through disc.
function blur() {
  const { blurTexture } = require('../parts/wheels.js'); for (const [from, to] of [['diff', 'blurDiff'], ['spec', 'blurSpec']]) {
    const A = sheets[from], B = sheets[to]; A.px.copy(B.px); const row = (rect, j) => { const [x0, y0, w] = L.RECT[rect], m = [0, 0, 0, 0]; for (let i = 0; i < w; i++) for (let c = 0; c < 4; c++) m[c] += A.px[4 * ((y0 + j) * W + x0 + i) + c] / w; return m; }, rows = name => Array.from({ length: L.RECT[name][3] }, (_, j) => row(name, j));
    for (const name of ['ring', 'ring2', 'lip', 'bowl', 'barrel']) { const m = rows(name), [x0, y0, w, h] = L.RECT[name], wide = w === W; for (let j = -PAD; j < h + PAD; j++) for (let i = wide ? 0 : -PAD; i < (wide ? w : w + PAD); i++) if (y0 + j < W && x0 + i < W && x0 + i >= 0) { const q = m[clamp(j, 0, h - 1)]; put(B, x0 + i, y0 + j, q, q[3]); } }
    { const [x0, y0, w] = L.RECT.pit, n = w / 2, sum = Array.from({ length: n + 1 }, () => [0, 0, 0, 0, 0]); for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const q = Math.min(n, Math.floor(Math.hypot(i + 0.5 - n, j + 0.5 - n))); for (let c = 0; c < 4; c++) sum[q][c] += A.px[4 * ((y0 + j) * W + x0 + i) + c]; sum[q][4]++; } for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const q = sum[Math.min(n, Math.floor(Math.hypot(i + 0.5 - n, j + 0.5 - n)))]; put(B, x0 + i, y0 + j, q.map(v => v / q[4]), q[3] / q[4]); } }
    const [x0, y0, w] = L.RECT.disc, ring = rows('ring'), fans = blurTexture(w, [255, 255, 255]), reach = 0.2 * 1.012, inner = 0.2 - L.SECTION.at(-1)[0] / 1000; // the disc: the ring's own average outside, soft arms inside. inner: where the ring's picture ends
    for (let j = -PAD; j < w + PAD; j++) for (let i = -PAD; i < w + PAD; i++) {
      if (x0 + i >= W || y0 + j < 0) continue; const I = clamp(i, 0, w - 1), J = clamp(j, 0, w - 1), r = Math.hypot(I + 0.5 - w / 2, J + 0.5 - w / 2) / (w / 2) * reach, f = 4 * (J * w + I), t = L.ringT((0.2 - r) * 1000), streaks = 1 + 0.05 * hash(Math.floor(r * 4000), 3, 9) + 0.03 * hash(Math.floor(r * 1300), 4, 9), base = from === 'diff' ? [...GOLD.diff, 255] : [...GOLD.spec, GOLD.gloss * 0.8];
      const q = r > inner ? ring[clamp(Math.floor(t * ring.length), 0, ring.length - 1)] : base.map((v, c) => c < 3 ? v * streaks * fans[f] / 255 : v); put(B, x0 + i, y0 + j, q, from === 'diff' ? (r > inner ? 255 : fans[f + 3]) : q[3]);
    }
  }
}

const FILES = { diff: ['diff', 'DXT5', 0], spec: ['spec', 'DXT5', 0], nmp: ['nmp8888', 'BC5U', 0], blurDiff: ['blur_diff', 'DXT5', 1], blurSpec: ['blur_spec', 'DXT5', 1] };
const TYRE = { diff: ['diff', 'DXT1', 1], spec: ['spec', 'DXT5', 1], nmp: ['nmp8888', 'BC5U', 0], blurDiff: ['blur_diff', 'DXT1', 2], blurSpec: ['blur_spec', 'DXT5', 2] };
module.exports = { GOLD, POLISH, SQUARES, FILES, TYRE, OUT, sheets, draw };

const save = (list, sheets, start) => { for (const [k, [name, kind, from]] of Object.entries(list)) fs.writeFileSync(path.join(OUT, `${start}_${name}.dds`), dds.write(sheets[k], kind, { from })); };
if (!isMainThread && workerData && workerData.job) {
  const { job, open, edge } = workerData; if (job === 'tyre') { const t = require('./tyre-textures.js'); t.draw(); save(TYRE, t.sheets, 'drift_f40_tire'); }
  else { draw({ open, edge }); save(Object.fromEntries(Object.entries(FILES).filter(([k]) => job.includes(k))), sheets, 'drift_f40_wheel'); } parentPort.postMessage('done');
} else if (require.main === module) (async () => {
  fs.mkdirSync(OUT, { recursive: true }); const only = process.env.ONLY, cache = process.env.BAKE; let b; // BAKE: a file that keeps the result of the slow first part while working on the colours
  if (cache && fs.existsSync(cache)) { const f = fs.readFileSync(cache), n = f.length / 2, a = new Float32Array(new Uint8Array(f).buffer); b = { open: a.slice(0, n / 4), edge: a.slice(n / 4) }; } else { b = await require('./bake.js').bake(); if (cache) fs.writeFileSync(cache, Buffer.concat([Buffer.from(b.open.buffer), Buffer.from(b.edge.buffer)])); }
  await Promise.all([['diff', 'nmp'], ['spec', 'blurDiff', 'blurSpec'], 'tyre'].filter(j => !only || (only === 'tyre') === (j === 'tyre')).map(job => new Promise((ok, bad) => new Worker(__filename, { workerData: { job, open: b.open, edge: b.edge } }).on('message', ok).on('error', bad))));
  const to = process.argv[2], { png } = require('../../../tools/render.js'); for (const f of fs.readdirSync(OUT).filter(f => /^drift_f40_(wheel|tire)_\w+\.dds$/.test(f))) {
    const file = path.join(OUT, f); console.log(f, fs.statSync(file).size); if (!to) continue; const t = dds.read(fs.readFileSync(file)), rgb = Buffer.alloc(t.w * t.h * 3), al = Buffer.alloc(t.w * t.h * 3); for (let i = 0; i < t.w * t.h; i++) for (let c = 0; c < 3; c++) { rgb[3 * i + c] = t.px[4 * i + c]; al[3 * i + c] = t.px[4 * i + 3]; }
    const n = f.slice(10, -4); fs.writeFileSync(path.join(to, n + '.png'), png(t.w, t.h, rgb)); if (!/nmp/.test(n)) fs.writeFileSync(path.join(to, n + '-alpha.png'), png(t.w, t.h, al));
  }
})();
