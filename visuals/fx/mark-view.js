// Draws tyre marks on tarmac to compare the game's own mark with ours. Used by mark-art.js.
//   previews(dir, picture)   writes mark-close, mark-chase, mark-far and mark-above .png, each with the stock mark on top and ours below
//   node --no-warnings --experimental-ffi visuals/fx/mark-view.js <dir> <mark.dds> [close|chase|far|above]
// The strips are built the way the game does it (read in the program, class TyreTrails): a new piece after 1 m or when the way has turned
// by about 3 degrees, width and alpha from the slide, two pictures per metre, the place along the picture kept as a 16-bit number.
// The tarmac is the picture and the brightness of Drift Yard, lit so that it gets the colour it has in a film take from the game at 18:00
// (128, 103, 88). Shine and shadows are missing, so this shows shape, density and repetition, not the final colour.
'use strict';
const fs = require('fs'), path = require('path');
const dds = require('../../kit/f40/wheel-material/dds.js'), { png } = require('../../tools/render.js'), { FONT, noise } = require('../../tools/map-parts.js');
const lin = Float64Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2), clamp = (v, a, b) => v < a ? a : v > b ? b : v, RAD = Math.PI / 180, SUN = [3.2, 1.9, 1.2];

// ---- the strips ----
const half16 = v => { if (v < 2 ** -14) return v; const e = Math.floor(Math.log2(v)), q = 2 ** (e - 10); return Math.trunc(v / q) * q; };
// A drive: at(t) gives [x, z, heading, slide in degrees], strength(t) 0 to 1. wheels: [right, ahead] of the middle of the car.
function drive(out, { at, from = 0, to, strength = () => 1, tyre = 0.3, wheels = [[-0.8, -1.3], [0.8, -1.3]] }) {
  for (const [right, ahead] of wheels) {
    const P = []; for (let t = from; t <= to; t += 0.28) { const [x, z, h, slide] = at(t), b = h + slide * RAD, s = Math.sin(b), c = Math.cos(b); P.push([x + s * ahead + c * right, z + c * ahead - s * right, slide, strength(t)]); }
    const ends = []; let last = 0, dir = [P[1][0] - P[0][0], P[1][1] - P[0][1]]; const cut = i => { const q = P[i], w = tyre * (0.6 + 0.52 * (1 - Math.abs(Math.sin(q[2] * RAD)))) / 2, l = Math.hypot(...dir), r = [dir[1] / l, -dir[0] / l], far = ends.length ? ends.at(-1).far + Math.hypot(q[0] - ends.at(-1).x, q[1] - ends.at(-1).z) : 0; ends.push({ x: q[0], z: q[1], far, v: half16(2 * far), a: Math.floor(255 * clamp(0.5 + 0.5 * q[3], 0, 1)) / 255, l: [q[0] - r[0] * w, q[1] - r[1] * w], r: [q[0] + r[0] * w, q[1] + r[1] * w] }); };
    cut(0); for (let i = 1; i < P.length; i++) { const d = [P[i][0] - P[last][0], P[i][1] - P[last][1]], n = Math.hypot(...d), turn = (d[0] * dir[0] + d[1] * dir[1]) / n / Math.hypot(...dir); if (n > 1 || n > 0.05 && turn < 0.99862 || i === P.length - 1) { dir = d; cut(i); last = i; } }
    ends[0].a = ends.at(-1).a = 0; for (let i = 1; i < ends.length; i++) out.push([ends[i - 1], ends[i]]);
  }
}
const arc = (x, z, r, from, slide) => t => { const s = Math.sign(r); return [x + Math.cos(from) * r - Math.cos(from + s * t / Math.abs(r)) * r, z - Math.sin(from) * r + Math.sin(from + s * t / Math.abs(r)) * r, from + s * t / Math.abs(r), s * slide]; };
// One long slide, a second car across it, one more over the first, donuts, and a burnout from standing.
function scene() {
  const q = [], wave = noise(3), soft = s => t => clamp(0.55 + 0.75 * wave(t + 50 * s, 7 * s, 9), 0, 1);
  drive(q, { at: arc(-1.2, 1, 34, -8 * RAD, 32), to: 62, strength: soft(1) });
  drive(q, { at: arc(-5.4, 6, 46, 17 * RAD, 24), to: 50, strength: soft(2) });
  drive(q, { at: arc(4.6, 4, -40, -14 * RAD, 38), to: 58, strength: soft(3) });
  drive(q, { at: arc(-0.6, 13, 33, 2 * RAD, 36), to: 44, strength: soft(4) });
  drive(q, { at: arc(-7.5, 20, 4.6, 0, 48), to: 54, strength: () => 0.9 });
  drive(q, { at: t => [5.2, 3 + t, 0, 0], to: 8, strength: () => 1 });
  return q;
}

// ---- pictures with all their sizes, read back out of the finished file ----
function load(b) { const first = dds.read(b), out = [first]; for (let i = 1; i < first.mips; i++) out.push(dds.read(b, i)); return out.map(({ w, h, px }) => { const d = new Float32Array(4 * w * h); for (let i = 0; i < d.length; i++) d[i] = (i & 3) === 3 ? px[i] / 255 : lin[px[i]]; return { w, h, d }; }); }
function tap({ w, h, d }, u, v, o) { const x = (u - Math.floor(u)) * w - 0.5, y = (v - Math.floor(v)) * h - 0.5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, i0 = (i + w) % w, i1 = (i + 1) % w, j0 = (j + h) % h * w, j1 = (j + 1) % h * w, W = [(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b], at = [j0 + i0, j0 + i1, j1 + i0, j1 + i1]; for (let n = 0; n < 4; n++) for (let k = 0; k < 4; k++) o[k] += W[n] * d[4 * at[n] + k]; }
// Looks the picture up like a graphics card with 8 x anisotropic filtering. ux, vx, uy, vy: steps from one pixel to the next.
function look(L, u, v, ux, vx, uy, vy) {
  const { w, h } = L[0], a = Math.hypot(ux * w, vx * h), b = Math.hypot(uy * w, vy * h), big = Math.max(a, b), small = Math.max(Math.min(a, b), big / 8, 1e-6), n = Math.max(1, Math.ceil(big / small)), [du, dv] = a > b ? [ux, vx] : [uy, vy], m = clamp(Math.log2(small), 0, L.length - 1), lo = Math.floor(m), hi = Math.min(L.length - 1, lo + 1), f = m - lo, p = [0, 0, 0, 0], q = [0, 0, 0, 0];
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5; tap(L[lo], u + du * t, v + dv * t, p); if (f > 0) tap(L[hi], u + du * t, v + dv * t, q); } return p.map((x, k) => (f > 0 ? x * (1 - f) + q[k] * f : x) / n);
}
let road; // the tarmac of Drift Yard, read from the game on this PC
function tarmac() {
  if (road) return road; const { readArchive } = require('../../tools/track-course.js'), root = path.join(__dirname, '..', '..', 'maps'), map = JSON.parse(fs.readFileSync(path.join(root, 'Drift_Yard.json'), 'utf8')), f = 'tracks/textures/chestefield/milan_road1_det_d.dds', b = readArchive(`Pakfiles/TRACKS/${map.donor}.bff`, n => n === f).get(f), cloud = noise(map.seed);
  return road = { L: load(b), tile: map.ground.tile, grey: (x, z) => map.ground.brightness + map.ground.spread * (0.6 * cloud(x, z, 70) + 0.4 * cloud(x + 900, z, 17)), tint: map.ground.tint };
}
function stockMark() { const { open } = require('../../tools/bff.js'), a = open('Pakfiles/IGPHASEFX.bff'); try { return a.read(a.entries.find(e => e.name.toLowerCase().replace(/\//g, '\\') === 'effects\\particles\\textures\\skidtarmac.dds')); } finally { a.close(); } }

// ---- the picture: one ray to the flat ground for each point, marks laid over each other in the order they were driven ----
function draw(quads, L, { eye, at, fov = 50 }, W, H, S = 2) {
  const T = tarmac(), n = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, f = n(at.map((v, i) => v - eye[i])), r = n([f[2], 0, -f[0]]), u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]], k = H * S / 2 / Math.tan(fov * RAD / 2), near = new Map(), out = Buffer.alloc(3 * W * H);
  quads.forEach((q, id) => { const xs = q.flatMap(e => [e.l[0], e.r[0]]), zs = q.flatMap(e => [e.l[1], e.r[1]]); for (let i = Math.floor(Math.min(...xs)); i <= Math.max(...xs); i++) for (let j = Math.floor(Math.min(...zs)); j <= Math.max(...zs); j++) { const key = i * 4096 + j; if (!near.has(key)) near.set(key, []); near.get(key).push(id); } });
  // Two triangles for each piece, as the card draws them: corner, corner, corner, and u, v, alpha as flat functions of the place.
  const tri = quads.map(([p, q]) => [[[...p.l, 0, p.v, p.a], [...p.r, 1, p.v, p.a], [...q.l, 0, q.v, q.a]], [[...p.r, 1, p.v, p.a], [...q.r, 1, q.v, q.a], [...q.l, 0, q.v, q.a]]].map(([a, b, c]) => { const d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(d) < 1e-9) return null; const g = [2, 3, 4].map(i => [((b[i] - a[i]) * (c[1] - a[1]) - (c[i] - a[i]) * (b[1] - a[1])) / d, ((c[i] - a[i]) * (b[0] - a[0]) - (b[i] - a[i]) * (c[0] - a[0])) / d]); return { a, b, c, d, g }; }));
  const spot = (X, Y) => { const p = (X - W * S / 2) / k, q = (H * S / 2 - Y) / k, d = [0, 1, 2].map(i => f[i] + r[i] * p + u[i] * q); if (d[1] > -1e-3) return null; const t = -eye[1] / d[1]; return [eye[0] + d[0] * t, eye[2] + d[2] * t, t]; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const sum = [0, 0, 0]; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const X = x * S + i + 0.5, Y = y * S + j + 0.5, p = spot(X, Y); if (!p || p[2] > 400) { sum[0] += 0.42; sum[1] += 0.52; sum[2] += 0.62; continue; }
      const a = spot(X + 1, Y), b = spot(X, Y + 1) || p, ax = a[0] - p[0], az = a[1] - p[1], bx = b[0] - p[0], bz = b[1] - p[1], s = T.tile, g = T.grey(p[0], p[1]) * 1.5 / 128 * 0.96, c = look(T.L, p[0] * s, p[1] * s, ax * s, az * s, bx * s, bz * s).slice(0, 3).map((v, m) => v * (g * T.tint[m]) ** 2.2);
      for (const id of near.get(Math.floor(p[0]) * 4096 + Math.floor(p[1])) || []) for (const t of tri[id]) {
        if (!t) continue; const e = (m, n) => ((n[0] - m[0]) * (p[1] - m[1]) - (n[1] - m[1]) * (p[0] - m[0])) / t.d; if (e(t.a, t.b) < 0 || e(t.b, t.c) < 0 || e(t.c, t.a) < 0) continue;
        const [U, V, A] = t.g.map((h, m) => t.a[m + 2] + h[0] * (p[0] - t.a[0]) + h[1] * (p[1] - t.a[1])), [gu, gv] = t.g, col = look(L, U, V, gu[0] * ax + gu[1] * az, gv[0] * ax + gv[1] * az, gu[0] * bx + gu[1] * bz, gv[0] * bx + gv[1] * bz), al = clamp(col[3] * A, 0, 1); for (let m = 0; m < 3; m++) c[m] = c[m] * (1 - al) + col[m] * al; break; // blended in linear light, as the game most likely does
      }
      const fog = 1 - Math.exp(-p[2] / 900); for (let m = 0; m < 3; m++) sum[m] += c[m] * SUN[m] * (1 - fog) + [0.42, 0.5, 0.58][m] * fog;
    }
    for (let m = 0; m < 3; m++) out[3 * (y * W + x) + m] = Math.round(255 * clamp(sum[m] / S / S, 0, 1) ** (1 / 2.2));
  }
  return out;
}
function label(img, W, H, words, x, y, s = 3) { [...words].forEach((c, n) => { for (const l of FONT[c] || []) for (let i = 1; i < l.length; i++) for (let t = 0; t <= 1; t += 0.02) { const X = x + (n * 5.6 + l[i - 1][0] + (l[i][0] - l[i - 1][0]) * t) * s, Y = y + (6 - l[i - 1][1] - (l[i][1] - l[i - 1][1]) * t) * s; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const o = 3 * (Math.min(H - 1, Math.round(Y) + a) * W + Math.min(W - 1, Math.round(X) + b)); img[o] = img[o + 1] = img[o + 2] = 235; } } }); }

const VIEWS = {
  close: { eye: [0.4, 1.15, 9.6], at: [-1.1, 0, 11.6], fov: 55 },      // standing beside the marks
  chase: { eye: [0.2, 1.8, 1.5], at: [0.3, 0, 8.5], fov: 50 },         // behind the car, the marks are 3 to 15 m away
  far: { eye: [1, 4.2, -9], at: [0.5, 0, 17], fov: 36 },               // the way ahead, 12 to 70 m
  above: { eye: [-1, 17, 2], at: [-0.5, 0, 15], fov: 60 },             // the crane
};
function previews(dir, only, file = fs.readFileSync(path.join(dir, 'drift_mark.dds'))) {
  const quads = scene(), both = [['STOCK', load(stockMark())], ['OURS', load(file)]], W = 1500, H = 640;
  for (const [name, view] of Object.entries(VIEWS)) { if (only && only !== name) continue; const img = Buffer.concat(both.map(([words, L]) => { const i = draw(quads, L, view, W, H); label(i, W, H, words, 24, 24); return i; })); fs.writeFileSync(path.join(dir, `mark-${name}.png`), png(W, 2 * H, img)); console.log(`mark-${name}.png`); }
}
module.exports = { previews, scene, draw, load, stockMark, VIEWS };
if (require.main === module) { const [dir, file, only] = process.argv.slice(2); previews(dir, only, fs.readFileSync(file)); }
