// Makes the picture of our tyre marks, drift_mark.dds, and pictures to judge it by. All of it is calculated here, nothing is copied.
//   node --no-warnings --experimental-ffi visuals/fx/mark-art.js --out <dir>    the texture and all previews (--out build/fx for the game)
//   ... --only-texture     without the previews, which need the game's own mark and tarmac from this PC to compare with
//   ... --size 512x1024    --edge 0.12   empty share of the width on each side    --cover 0.84  mean strength of the band
//
// How the game lays the picture on the road (read in the program, class TyreTrails):
//   along the way   it repeats every 0.5 m. The number is fixed in the program (2 pictures per metre).
//   across          once over a strip of 1.12 tyre widths when the car runs straight, down to 0.6 when it slides fully sideways.
//   strength        each end of a piece carries its own alpha, 0.5 for a light slide to 1 for a hard one, 0 at both ends of the mark.
// So the slow changes over metres come from the game. In the picture they are not possible: whatever is lighter or darker at one place
// along the way comes back twice in every metre and looks like a ladder. Every row therefore holds the same amount of rubber.
'use strict';
const fs = require('fs'), path = require('path');
const dds = require('../../kit/f40/wheel-material/dds.js'), { png } = require('../../tools/render.js');
const LONG = 0.5, WIDE = 0.27; // metres that one picture covers: along by the program, across for a 285 to 315 mm tyre in a normal slide
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;

// ---- random numbers that fit together again after `rows` steps along the way ----
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; return (Math.imul(h, 0x2c1b3c6d) >>> 0) / 4294967296; };
const wrap = (v, n) => (v % n + n) % n;
// Soft noise, about -1 to 1. x is free, y comes round after `rows`. Slopes at the corners instead of values, so no squares show.
function soft(x, y, rows, seed) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const at = (p, q) => { const h = hash(i + p, wrap(j + q, rows), seed) * 6.2831853; return Math.cos(h) * (fx - p) + Math.sin(h) * (fy - q); }; return 1.5 * mix(mix(at(0, 0), at(1, 0), u), mix(at(0, 1), at(1, 1), u), v);
}
// Stones of the tarmac: one point per cell, moved about. Returns [how far inside its stone 0 to 1, number of the stone].
function stone(x, y, rows, seed) {
  const i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9, id = 0;
  for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const r = wrap(j + q, rows), dx = i + p + hash(i + p, r, seed) - x, dy = j + q + hash(i + p, r, seed + 1) - y, d = Math.hypot(dx, dy) * (0.7 + 0.6 * hash(i + p, r, seed + 2)); if (d < a) { b = a; a = d; id = hash(i + p, r, seed + 3); } else if (d < b) b = d; }
  return [clamp((b - a) * 1.5), id];
}

// The mark as two pictures: how much rubber (0 to 1) and how light it is.
function mark(W, H, { edge = 0.12, cover = 0.84, seed = 5 } = {}) {
  const press = new Float32Array(W * H), side = new Float32Array(W * H), light = new Float32Array(W * H);
  // Noise with spots of `across` by `along` millimetres.
  const spot = (x, y, across, along, s) => { const rows = Math.max(1, Math.round(LONG * 1000 / along)); return soft(x * WIDE * 1000 / across + 0.37 * s, y * rows, rows, seed + s); };
  const rows = Math.round(LONG * 1000 / 7.5);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = (i + 0.5) / W, y = (j + 0.5) / H, o = j * W + i;
    // The edge wanders by a millimetre or two and is a little ragged, because the tyre is soft and the road is rough.
    const wander = 0.004 * spot(x < 0.5 ? 0.1 : 0.9, y, 300, 90, 1) + 0.010 * spot(x < 0.5 ? 0.1 : 0.9, y, 60, 14, 2) + 0.020 * spot(x, y, 4, 6, 3);
    const from = (Math.min(x, 1 - x) - edge + wander) / (0.5 - edge); // 0 at the edge of the rubber, 1 in the middle
    if (from <= -0.05) continue;
    const left = x < 0.5;
    // The tyre leans on its shoulders: two dark bands, not quite the same, then a lighter groove, then the flat middle.
    const shoulder = Math.exp(-(((from - 0.13) / 0.11) ** 2)) * (left ? 1 : 0.85), groove = Math.exp(-(((from - 0.35) / 0.08) ** 2)) * (left ? 0.7 : 1);
    // Streaks: stones and grit in the road comb the rubber along the way. They are long against the picture, so that none shows a beginning.
    const comb = 0.62 * spot(x, y, 19, 500, 10) + 0.52 * spot(x, y, 7, 500, 14) + 0.34 * spot(x, y, 4.6, 250, 11) + 0.30 * spot(x, y, 2.4, 125, 12) + 0.16 * spot(x, y, 1.2, 60, 13);
    const patch = 0.20 * spot(x, y, 26, 40, 20) + 0.14 * spot(x, y, 11, 17, 21);
    const weight = 0.44 * shoulder - 0.30 * groove + comb * (1 - 0.55 * shoulder) + patch; // how hard the rubber is pressed on here
    // The road: high stones take the rubber first, the pits between them stay open. Some of it is dragged along the way, off the back of a stone.
    const [inside, id] = stone(x * WIDE * 1000 / 7.5, y * rows, rows, seed + 30), grain = 0.55 * spot(x, y, 6.2, 7.5, 31) + 0.50 * spot(x, y, 3.1, 4.4, 32) + 0.34 * spot(x, y, 1.6, 2.1, 33), drag = 0.30 * spot(x, y, 2.6, 13, 34);
    const high = grain + drag + 0.34 * (id - 0.5) * step(0, 0.35, inside) - 0.16 * step(0.16, 0, inside);
    side[o] = step(-0.05, 0.08, from); press[o] = weight + 0.95 * high;
    light[o] = 0.45 + 0.5 * high + 0.5 * comb - 0.3 * shoulder;
  }
  return { W, H, a: rubber(press, side, W, H, edge, cover), light };
}
// From pressure to rubber. The pressure is raised or lowered a little, in eight lanes side by side, until what changes slowly along the way
// is gone (it would come back every half metre) and the band has the mean strength asked for. The pattern of the stones stays as it is.
function rubber(press, side, W, H, edge, cover) {
  const lanes = 8, blur = Math.round(H * 0.035), x0 = edge * W, w = (1 - 2 * edge) * W / lanes, a = new Float32Array(W * H), add = Array.from({ length: lanes }, () => new Float64Array(H)), bell = Array.from({ length: 2 * blur + 1 }, (_, k) => (1 + Math.cos(Math.PI * (k - blur) / (blur + 1))) / (2 * blur + 2)); let all = 0.25;
  for (let n = 0; n < 12; n++) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * W + x; if (!side[o]) continue; const l = clamp((x + 0.5 - x0) / w - 0.5, 0, lanes - 1), i = Math.min(lanes - 2, Math.floor(l)); a[o] = side[o] * (0.03 + 0.97 * step(-0.95, 0.75, press[o] + all + mix(add[i][y], add[i + 1][y], l - i))); }
    if (n === 11) break; let sum = 0, count = 0; for (let y = 0; y < H; y++) for (let x = Math.ceil((edge + 0.02) * W); x < Math.floor((0.98 - edge) * W); x++) { sum += a[y * W + x]; count++; } all += 1.2 * (cover - sum / count);
    for (let l = 0; l < lanes; l++) { const row = new Float64Array(H), from = Math.round(x0 + l * w), to = Math.round(x0 + (l + 1) * w); for (let y = 0; y < H; y++) for (let x = from; x < to; x++) row[y] += a[y * W + x] / (to - from); const mean = row.reduce((s, v) => s + v) / H; for (let y = 0; y < H; y++) { let s = 0; for (let k = -blur; k <= blur; k++) s += row[wrap(y + k, H)] * bell[k + blur]; add[l][y] += 1.2 * (mean - s); } }
  }
  return a;
}
// Colour: nearly black, a little warm, a little lighter where the rubber lies on high stones. The empty part has the same colour,
// or small copies of the picture would get a light rim.
function picture({ W, H, a, light }) {
  const px = Buffer.alloc(4 * W * H); for (let i = 0; i < W * H; i++) { const v = a[i] > 0 ? clamp(13 + 15 * light[i], 8, 30) : 17; px[4 * i] = Math.round(v * 1.10); px[4 * i + 1] = Math.round(v); px[4 * i + 2] = Math.round(v * 0.90); px[4 * i + 3] = Math.round(255 * a[i]); } return { w: W, h: H, px };
}
// Numbers that say whether the picture keeps its promises. Works on any mark texture, so the stock one can be measured the same way.
function measure({ w, h, px }) {
  const al = (x, y) => px[4 * (y * w + x) + 3] / 255, col = Array.from({ length: w }, (_, x) => { let s = 0; for (let y = 0; y < h; y++) s += al(x, y); return s / h; }), top = Math.max(...col), first = col.findIndex(v => v > top * 0.3) / w, last = (w - 1 - col.findLastIndex(v => v > top * 0.3)) / w, x0 = Math.ceil((first + 0.03) * w), x1 = Math.floor((1 - last - 0.03) * w);
  let s = 0, n = 0, joint = 0, normal = 0; for (let y = 0; y < h; y++) for (let x = x0; x < x1; x++) { s += al(x, y); n++; const d = Math.abs(al(x, y) - al(x, (y + 1) % h)); if (y === h - 1) joint += d / (x1 - x0); else normal += d / (x1 - x0) / (h - 1); }
  // The ladder: how much 16 blocks along the way differ in their mean, as a share of the mean.
  const rung = Array.from({ length: 16 }, (_, k) => { let q = 0, m = 0; for (let y = Math.floor(k * h / 16); y < (k + 1) * h / 16; y++) for (let x = x0; x < x1; x++) { q += al(x, y); m++; } return q / m; }), c = [0, 1, 2].map(k => { let q = 0; for (let i = 0; i < w * h; i++) q += px[4 * i + k]; return q / w / h; }), f = v => +v.toFixed(3);
  return { emptyLeft: f(first), emptyRight: f(last), band: f(s / n), onePass: `${f(s / n * 0.5)} to ${f(s / n)}`, twoPasses: `${f(1 - (1 - s / n * 0.5) ** 2)} to ${f(1 - (1 - s / n) ** 2)}`, ladder: f((Math.max(...rung) - Math.min(...rung)) / (s / n)), joint: `${f(joint)}, other rows ${f(normal)}`, colour: c.map(Math.round).join(',') };
}
// The texture alone: left its strength, right how it looks on plain grey tarmac, two pictures long to show the joint.
function sheet(t) {
  const W = 2 * t.w, H = 2 * t.h, o = Buffer.alloc(3 * W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = 4 * ((y % t.h) * t.w + x % t.w), a = t.px[p + 3] / 255; for (let k = 0; k < 3; k++) o[3 * (y * W + x) + k] = x < t.w ? t.px[p + 3] : 255 * (((t.px[p + k] / 255) ** 2.2 * a + ([96, 92, 88][k] / 255) ** 2.2 * (1 - a)) ** (1 / 2.2)); } return png(W, H, o);
}

module.exports = { mark, picture, measure, sheet, LONG, WIDE };
if (require.main === module) {
  const args = process.argv.slice(2), take = (f, other) => { const i = args.indexOf(f); return i < 0 ? other : args.splice(i, 2)[1]; }, out = take('--out'), [W, H] = take('--size', '512x1024').split('x').map(Number), edge = +take('--edge', 0.12), cover = +take('--cover', 0.84), seed = +take('--seed', 5);
  if (!out) { console.error('usage: node --no-warnings --experimental-ffi visuals/fx/mark-art.js --out <dir>'); process.exit(1); }
  fs.mkdirSync(out, { recursive: true }); const file = dds.write(picture(mark(W, H, { edge, cover, seed })), 'DXT5'), ours = dds.read(file);
  fs.writeFileSync(path.join(out, 'drift_mark.dds'), file); fs.writeFileSync(path.join(out, 'drift_mark.png'), sheet(ours)); console.log('drift_mark.dds', `${W} x ${H}, ${ours.mips} sizes, ${(file.length / 1024).toFixed(0)} KB`); console.log('ours ', JSON.stringify(measure(ours)));
  if (!args.includes('--only-texture')) require('./mark-view.js').previews(out);
}
