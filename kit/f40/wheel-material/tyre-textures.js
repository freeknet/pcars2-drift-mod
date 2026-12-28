// Draws the sidewall of our tyres: raised plain lettering, turning arrows, fine rings, wear bars and the ends of the tread blocks. No brand.
// The picture is one round sidewall seen from outside, like the stock ones: bead at radius 0.375 of the picture, edge of the tread at 0.49 (materials.json, tyre).
// The letters are here and not in the mesh, because the tyre mesh does not turn: the game turns this picture. make-textures.js calls it.
'use strict';
const { hash, clamp, step, blend, times, streak, cloud, sheet, put, tilt } = require('./paint.js'), { text } = require('./letters.js');
const N = 2048, TAU = Math.PI * 2, BEAD = 0.375, EDGE = 0.49, UNIT = 0.235; // UNIT: mm per pixel, about right for both axles
const sheets = Object.fromEntries(['diff', 'spec', 'nmp', 'blurDiff', 'blurSpec'].map(k => [k, sheet(N)]));
// Front and rear tyres share this picture, so it says nothing about the size.
// [text, middle as a part of the turn (0 is up, clockwise), distance from the bead 0 to 1, size: pixels per letter unit, how much is worn bright]
const WORDS = [['TUBELESS RADIAL', 0, 0.62, 7.0, 0.8], ['TUBELESS RADIAL', 0.5, 0.62, 7.0, 0.8], ['SEMI SLICK', 0.25, 0.62, 7.0, 0.6], ['SEMI SLICK', 0.75, 0.62, 7.0, 0.6], ['ROTATION >', 0.135, 0.62, 5.0, 0.6], ['ROTATION >', 0.635, 0.62, 5.0, 0.6],
  ['TREADWEAR 100  TRACTION A  TEMPERATURE A', 0.375, 0.68, 2.6, 0.2], ['TREAD 5 PLIES  SIDEWALL 2 PLIES RAYON', 0.375, 0.56, 2.6, 0.2], ['MAX LOAD 850 KG AT 340 KPA COLD', 0.875, 0.68, 2.6, 0.2], ['NO 0417 8826', 0.875, 0.56, 2.6, 0.2]].map(([t, a, d, size, wear]) => ({ glyphs: text(t), a, d, size, wear, squash: 0.80 })); // squash: the picture is stretched a little along the turn
const WEAR = Array.from({ length: 8 }, (_, i) => (i + 0.5) / 8), BLOCKS = 68;

function place(px, py) { // height in mm and what is there
  const x = (px + 0.5) / N - 0.5, y = 0.5 - (py + 0.5) / N, r = Math.hypot(x, y), turn = (Math.atan2(x, y) / TAU + 1) % 1, d = (r - BEAD) / (EDGE - BEAD), wall = d > -0.25 && d < 1.3; let h = 0, word = 0;
  if (!wall) return { r, turn, d, h, word, wall };
  for (const w of WORDS) { let a = turn - w.a; a -= Math.round(a); const X = a * TAU * r * N / w.size / w.squash + w.glyphs.width / 2, Y = (d - w.d) * (EDGE - BEAD) * N / w.size + 3; if (X < -1.5 || X > w.glyphs.width + 1.5 || Y < -1.5 || Y > 7.5) continue; const e = 1 - step(0.42 + 0.02 * w.size, 0.62 + 1.1 / w.size, w.glyphs.away(X, Y)); h = Math.max(h, e * (0.25 + 0.05 * w.size)); word = Math.max(word, e * w.wear); }
  for (const at of WEAR) { let a = turn - at; a -= Math.round(a); const X = Math.abs(a) * TAU * r * N, Y = (d - 0.875) * (EDGE - BEAD) * N; if (Y > 0 && Y < 13 && X < (13 - Y) * 0.62) h = Math.max(h, 0.4); } // small triangles that point at the wear bars
  const rings = d > 0.30 && d < 0.90 ? 0 : 0.02 * Math.sin(d * (EDGE - BEAD) * N * 0.9), block = step(0.925, 0.945, d) * step(0.10, 0.16, Math.abs(((turn * BLOCKS) % 1) - 0.5 + 0.06 * (d - 0.9) / 0.1)); // fine rings beside the lettering, and slots between the ends of the tread blocks
  return { r, turn, d, wall, word, h: h + rings - (d > 0.925 ? 0.9 * step(0.925, 0.945, d) * (1 - block) : 0), slot: d > 0.925 ? step(0.925, 0.945, d) * (1 - block) : 0 };
}
function draw() {
  let rows = [new Array(N + 2), new Array(N + 2), new Array(N + 2)]; const line = y => Array.from({ length: N + 2 }, (_, i) => place(i - 1, y)); rows = [line(-1), line(0), line(1)];
  const average = Array.from({ length: 800 }, () => [0, 0, 0, 0, 0, 0]), id = v => clamp(Math.floor(v.r * 1130), 0, 799);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const v = rows[1][x + 1], old = cloud(x / 90, y / 90, 3), grain = hash(x >> 1, y >> 1, 4), arc = v.wall ? streak(v.r * N / 3, v.turn, 9, 5) : 0, middle = v.r < 0.09 ? 1.25 : 1, brown = v.wall ? 0.30 * step(0.55, 1, v.d) * (0.6 + 0.4 * old) + 0.18 * (1 - step(0, 0.25, v.d)) : 0; // road dust near the tread, brake dust at the bead
      let c = times([24, 24, 24.5], middle * (1 + 0.06 * old + 0.05 * grain + 0.06 * arc) * (1 - 0.55 * (v.slot || 0))), s = 132 * (1 + 0.05 * arc + 0.04 * old), g = 27 + 3 * arc; c = blend(c, [41, 36, 30], brown); s *= 1 - 0.35 * brown; if (v.word) { c = blend(c, [40, 40, 41], 0.55 * v.word); g += 9 * v.word; }
      put(sheets.diff, x, y, c, 255); put(sheets.spec, x, y, [s, s, s], g); tilt(sheets.nmp, x, y, (rows[1][x + 2].h - rows[1][x].h) / 2 / UNIT, (rows[2][x + 1].h - rows[0][x + 1].h) / 2 / UNIT); const a = average[id(v)]; for (let k = 0; k < 3; k++) a[k] += c[k]; a[3] += s; a[4] += g; a[5]++;
    }
    rows = [rows[1], rows[2], line(y + 2)];
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = Math.hypot((x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5), a = average[clamp(Math.floor(r * 1130), 0, 799)], n = a[5] || 1, s = a[3] / n; put(sheets.blurDiff, x, y, [a[0] / n, a[1] / n, a[2] / n], 255); put(sheets.blurSpec, x, y, [s, s, s], a[4] / n); }
}
module.exports = { sheets, draw };
