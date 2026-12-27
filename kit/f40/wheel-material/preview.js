// Draws the pictures of the wheels from the real meshes and textures, with our own renderer (shot.js), not the game.
//   node kit/f40/wheel-material/preview.js [both|face|close|car ...]      about a minute each
// both:  the plain stock gold on the left, our textures on the right. session.js shows this one
// face:  front wheel straight on, rear wheel at an angle      car: on the kit, with our stand-in for the stock body
// close: the angles of the reference photos: the owner's car front and rear, then the close-ups of a real wheel of this kind
'use strict';
const fs = require('fs'), path = require('path'), { shot } = require('./shot.js'), { png } = require('../../../tools/render.js');
// Letters of 5 x 7 dots, one number per row
const FONT = { A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 14], H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31], M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 27, 17], Y: [17, 17, 10, 4, 4, 4, 4], ':': [0, 4, 4, 0, 4, 4, 0], ',': [0, 0, 0, 0, 4, 4, 8] };
const VIEW = {
  side: { eye: [2.4, 0.10, -0.12], at: [0, 0, 0], fov: 14.5 }, angle: { eye: [0.95, 0.22, -0.72], at: [0.12, 0, 0], fov: 32 }, near: { eye: [0.62, 0.36, -0.30], at: [0.11, 0.13, 0.02], fov: 24 },
  photo1: { eye: [2.02, 2.11, 1.93], at: [0.13, 0, 0], fov: 9.6 }, photo2: { eye: [-1.94, 1.0, 2.73], at: [-0.16, 0, 0], fov: 10.4 },
  photo3: { eye: [0.30, 0.215, 0.085], at: [0.108, 0.182, 0.045], fov: 27 }, photo4: { eye: [0.33, -0.03, -0.22], at: [0.105, -0.115, -0.03], fov: 38 }, back: { eye: [0.85, 0.05, 0.72], at: [0.12, 0, 0], fov: 32 },
};
// Pictures in a grid, with a gap between them and lines of text on a dark band above and below.
function sheet(shots, size, across, titles = [], foot) {
  const gap = 8, top = titles.length ? 44 : 0, low = foot ? 44 : 0, down = Math.ceil(shots.length / across), W = across * size + (across - 1) * gap, H = down * size + (down - 1) * gap + top + low, all = Buffer.alloc(W * H * 3, 30);
  const text = (t, cx, y, s = 3) => { const x0 = Math.round(cx - t.length * 6 * s / 2); [...t].forEach((ch, i) => (FONT[ch] || []).forEach((row, j) => { for (let b = 0; b < 5; b++) if (row >> 4 - b & 1) for (let q = 0; q < s * s; q++) { const k = 3 * ((y + j * s + Math.floor(q / s)) * W + x0 + (6 * i + b) * s + q % s); all.fill(235, k, k + 3); } })); };
  shots.forEach((shot, i) => { const x = i % across * (size + gap), y = top + Math.floor(i / across) * (size + gap); for (let j = 0; j < size; j++) shot.copy(all, 3 * ((y + j) * W + x), 3 * j * size, 3 * (j + 1) * size); });
  titles.forEach((t, i) => text(t, size / 2 + i * (size + gap), 12)); if (foot) text(foot, W / 2, H - 32); return png(W, H, all);
}
const JOBS = {
  async both() { const size = 800, shots = []; for (const v of ['angle', 'near']) for (const finish of ['stock', 'own']) shots.push(await shot({ ...VIEW[v], finish, corners: ['LR'], w: size, h: size })); return sheet(shots, size, 2, ['WITHOUT: PLAIN GOLD OF THE GAME', 'WITH: OUR OWN SATIN GOLD'], 'OUR OWN PREVIEW, NOT A PICTURE FROM THE GAME'); },
  async face() { const size = 1100; return sheet([await shot({ ...VIEW.side, corners: ['LF'], w: size, h: size, ss: 3 }), await shot({ ...VIEW.back, corners: ['LR'], w: size, h: size, ss: 3 })], size, 2); },
  async close() { const size = 900, shots = []; for (const [v, c] of [['photo1', 'LF'], ['photo2', 'RR'], ['photo3', 'LF'], ['photo4', 'LF']]) shots.push(await shot({ ...VIEW[v], corners: [c], w: size, h: size, ss: 3 })); return sheet(shots, size, 2); },
  async car() { const w = 1600, h = 900, car = [...require('../standin.js').build(), ...require('../build-kit.js').body('near')].map(({ name, material, positions, normals, indices }) => ({ name, material, positions, normals, indices })); return png(w, h, await shot({ eye: [4.6, 1.25, -2.9], at: [0.15, 0.42, -0.1], fov: 31, corners: ['LF', 'RF', 'LR', 'RR'], car, w, h, ss: 2 })); },
};
(async () => { const want = process.argv.slice(2); for (const [n, draw] of Object.entries(JOBS)) if (!want.length || want.includes(n)) { const file = path.join(__dirname, `preview-${n}.png`); fs.writeFileSync(file, await draw()); console.log(file); } })();
