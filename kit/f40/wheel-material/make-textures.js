// Draws the wheel textures: brushed gold, polished lip and a few plain colours on one sheet of 2048 x 1024. The same run always gives the same files.
//   node kit/f40/wheel-material/make-textures.js [folder for preview pictures]
// Run it again when the spoke count in parts/wheels.js changes, because the see-through blur fans come from there.
//   left half        gold disc, wheel centre in the middle, up is up, the edge of the barrel just inside the edge of the picture
//   right, top half  polished strip: once round the wheel from left to right, tyre edge at the top, back of the barrel at the bottom
//   right, bottom    4 x 2 plain squares, see SQUARES
'use strict';
const fs = require('fs'), path = require('path'), dds = require('./dds.js'), { blurTexture } = require('../parts/wheels.js');
const W = 2048, H = 1024, OUT = path.join(__dirname, 'vehicles', 'textures'), TAU = Math.PI * 2;

// Colour (diff), mirror colour (spec) and gloss, 0 to 255. Stock wheels use: gold 74-104,58-86,24-54 with 172-222,133-182,49-112
// and gloss 25-66; polished 30-60 with 202-230 and gloss 129-255. Ours is a touch richer than stock gold, like the photo it follows.
const GOLD = { diff: [116, 80, 30], spec: [232, 176, 80], gloss: 72 };
const POLISH = { diff: [35, 36, 38], spec: [217, 217, 218], gloss: 208 };
const SQUARES = [
  { name: 'bolt steel', diff: [40, 41, 43], spec: [196, 197, 200], gloss: 128 }, { name: 'titanium nut', diff: [46, 45, 43], spec: [165, 163, 158], gloss: 100 },
  { name: 'dark anodised', diff: [14, 14, 15], spec: [54, 54, 58], gloss: 60 }, { name: 'black rubber', diff: [12, 12, 12], spec: [26, 26, 26], gloss: 18 },
  { name: 'satin aluminium', diff: [64, 65, 67], spec: [180, 181, 183], gloss: 60 }, { name: 'gold sides', diff: [92, 66, 28], spec: [200, 154, 76], gloss: 60 },
  { name: 'dark gold', diff: [80, 56, 24], spec: [176, 131, 62], gloss: 84 }, { name: 'chrome', diff: [30, 31, 30], spec: [214, 214, 214], gloss: 255 },
];

const hash = (a, b, c = 0) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 2147483647); h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 16, 1911520717); return ((h ^ h >>> 15) >>> 0) / 2147483648 - 1; };
const mix = (a, b, t) => a + (b - a) * t, soft = t => t * t * (3 - 2 * t);
// Long scratches: rows across, each row slowly changing along the turn (0 to 1, joins up with itself). -1 to 1
function streak(row, turn, parts, seed) {
  const line = i => { const x = ((turn + hash(i, 7, seed)) % 1 + 1) % 1 * parts, k = Math.floor(x); return mix(hash(i, k % parts, seed), hash(i, (k + 1) % parts, seed), soft(x - k)); };
  const i = Math.floor(row); return mix(line(i), line(i + 1), soft(row - i));
}
const goldGrain = (r, turn) => 0.6 * streak(r / 1.2, turn, 11, 1) + 0.28 * streak(r / 2.7, turn, 9, 2) + 0.1 * streak(r / 8, turn, 5, 3); // r in pixels
const polishLines = (y, turn) => 0.6 * streak(y / 1.5, turn, 3, 4) + 0.4 * streak(y / 9, turn, 2, 5);

const sheets = Object.fromEntries(['diff', 'spec', 'nmp', 'blurDiff', 'blurSpec'].map(k => [k, { w: W, h: H, px: Buffer.alloc(W * H * 4) }]));
const put = (sheet, x, y, rgb, a, k = 1) => { const p = 4 * (y * W + x), px = sheets[sheet].px; for (let i = 0; i < 3; i++) px[p + i] = Math.max(0, Math.min(255, Math.round(rgb[i] * k))); px[p + 3] = Math.max(0, Math.min(255, Math.round(a))); };
const tilt = (x, y, u, v) => put('nmp', x, y, [128 + u, 128 + v, 0], 255);

function draw() {
  const fans = blurTexture(H);
  for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) { // gold
    const dx = x + 0.5 - H / 2, dy = H / 2 - y - 0.5, r = Math.hypot(dx, dy), turn = Math.atan2(dx, dy) / TAU + 0.5, g = goldGrain(r, turn), slow = 0.5 * streak(r / 40, turn, 3, 6), body = 1.02 - 0.05 * (2 * r / H) ** 2;
    put('diff', x, y, GOLD.diff, 255, 1 + 0.05 * g); put('spec', x, y, GOLD.spec, GOLD.gloss * (1 + 0.28 * g + 0.06 * slow), Math.min(1.12, body * (1 + 0.06 * g)));
    const rise = 16 * (goldGrain(r + 0.6, turn) - goldGrain(Math.max(0, r - 0.6), turn)); tilt(x, y, rise * dx / (r || 1), -rise * dy / (r || 1));
    const ring = 0.6 * hash(Math.floor(r), 3, 9) + 0.4 * hash(Math.floor(r / 3), 4, 9), a = fans[4 * (y * H + x) + 3];
    put('blurDiff', x, y, GOLD.diff, a, 1 + 0.03 * ring); put('blurSpec', x, y, GOLD.spec, GOLD.gloss * 0.9, body * (1 + 0.02 * ring));
  }
  for (let y = 0; y < H / 2; y++) for (let x = H; x < W; x++) { // polished strip
    const turn = ((x + 0.5 - H) / H - 0.004) / 0.992, l = polishLines(y, turn), haze = streak(y / 60, turn, 4, 8);
    for (const [d, s, k] of [['diff', 'spec', 1], ['blurDiff', 'blurSpec', 0.6]]) { put(d, x, y, POLISH.diff, 255, 1 + k * (0.05 * l + 0.03 * haze)); put(s, x, y, POLISH.spec, POLISH.gloss + k * (9 * l + 5 * haze), 1 + k * (0.014 * l + 0.008 * haze)); }
    tilt(x, y, 0, 2.6 * (polishLines(y + 0.6, turn) - polishLines(y - 0.6, turn)));
  }
  for (let y = H / 2; y < H; y++) for (let x = H; x < W; x++) { const q = SQUARES[(x - H >> 8) + 4 * (y - H / 2 >> 8)]; for (const k of ['diff', 'blurDiff']) put(k, x, y, q.diff, 255); for (const k of ['spec', 'blurSpec']) put(k, x, y, q.spec, q.gloss); tilt(x, y, 0, 0); }
}

const FILES = { diff: ['diff', 'DXT5', 0], spec: ['spec', 'DXT5', 0], nmp: ['nmp8888', 'BC5U', 0], blurDiff: ['blur_diff', 'DXT5', 1], blurSpec: ['blur_spec', 'DXT5', 1] };
module.exports = { GOLD, POLISH, SQUARES, FILES, OUT, sheets, draw };
if (require.main === module) {
  draw(); fs.mkdirSync(OUT, { recursive: true });
  for (const [k, [name, kind, from]] of Object.entries(FILES)) { const b = dds.write(sheets[k], kind, { from }); fs.writeFileSync(path.join(OUT, `drift_f40_wheel_${name}.dds`), b); console.log(`drift_f40_wheel_${name}.dds`, b.length); }
  const to = process.argv[2]; if (to) { const { png } = require('../../../tools/render.js'); for (const [k, [name]] of Object.entries(FILES)) { const t = dds.read(fs.readFileSync(path.join(OUT, `drift_f40_wheel_${name}.dds`))), rgb = Buffer.alloc(t.w * t.h * 3), al = Buffer.alloc(t.w * t.h * 3); for (let i = 0; i < t.w * t.h; i++) for (let c = 0; c < 3; c++) { rgb[3 * i + c] = t.px[4 * i + c]; al[3 * i + c] = t.px[4 * i + 3]; } fs.writeFileSync(path.join(to, name + '.png'), png(t.w, t.h, rgb)); if (k !== 'nmp') fs.writeFileSync(path.join(to, name + '-alpha.png'), png(t.w, t.h, al)); } }
}
