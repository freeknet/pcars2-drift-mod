// Draws preview-both.png: the wheel as it is in the normal build, and with our own gold, side by side in the same light. Our own renderer, not the game.
//   node kit/f40/wheel-material/preview.js [file.png]
// Every pixel reads the real pictures at the place the mesh gives it: the stock parts sheet from extracted/ on the left, our textures on the right.
// The light is a guess: sky, sun, a bright cloud and grey ground, with the reflection strength of the two stock materials.
'use strict';
const fs = require('fs'), path = require('path'), { Worker, isMainThread, workerData, parentPort } = require('worker_threads'), dds = require('./dds.js'), wheels = require('../parts/wheels.js'), stance = require('../stance.json'), { png } = require('../../../tools/render.js');
const MOD = path.join(__dirname, '..', '..', '..'), SIZE = 800, SS = 2, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const LIN = Float64Array.from({ length: 256 }, (_, v) => (v / 255) ** 2.2), SUN = unit([0.62, 0.75, -0.42]), step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const VIEWS = [{ eye: [0.95, 0.22, -0.72], at: [0.12, 0, 0], fov: 32 }, { eye: [0.62, 0.36, -0.30], at: [0.11, 0.13, 0.02], fov: 24 }]; // from the middle of the rear left wheel

function around(R, rough) { // what a surface reflects: ground, bright horizon with trees, sky, one bright cloud. Softer on rough surfaces
  const w = 0.03 + rough * 0.9, up = step(-w, w, R[1] - 0.02), sky = step(0, 1, R[1]), tree = Math.exp(-(((R[1] - 0.07) / (0.05 + w * 0.6)) ** 2)) * (0.55 - 0.4 * rough) * (0.6 + 0.4 * Math.sin(3 * Math.atan2(R[0], R[2]) + 1)), cloud = Math.exp(-(((R[1] - 0.72) / (0.10 + w * 0.5)) ** 2)) * (1 - 0.7 * rough) * step(-0.6, 0.5, R[0] * 0.8 - R[2] * 0.5), low = 0.55 + 0.7 * step(-0.9, 0, R[1]);
  return [[0.24, 0.62 - 0.30 * sky], [0.235, 0.74 - 0.25 * sky], [0.23, 0.92 - 0.12 * sky]].map(([g, s]) => (g * low * (1 - up) + s * 1.15 * up) * (1 - tree) + cloud * 1.5);
}
function dxt1(b) { // the largest picture of a .dds of the simplest kind, the parts sheet's colours
  const h = b.readUInt32LE(12), w = b.readUInt32LE(16), px = Buffer.alloc(w * h * 4, 255), rgb = c => [(c >> 11) * 255 / 31, (c >> 5 & 63) * 255 / 63, (c & 31) * 255 / 31];
  for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const at = 128 + 8 * (y / 4 * (w / 4) + x / 4), c0 = b.readUInt16LE(at), c1 = b.readUInt16LE(at + 2), bits = b.readUInt32LE(at + 4), A = rgb(c0), B = rgb(c1), four = c0 > c1, C = [A, B, A.map((v, k) => four ? (2 * v + B[k]) / 3 : (v + B[k]) / 2), A.map((v, k) => four ? (v + 2 * B[k]) / 3 : 0)]; for (let i = 0; i < 16; i++) { const c = C[bits >>> 2 * i & 3], p = 4 * ((y + (i >> 2)) * w + x + (i & 3)); for (let k = 0; k < 3; k++) px[p + k] = c[k]; } }
  return { w, h, px };
}
function draw({ finish, view, size = SIZE }) {
  const tex = f => { const b = fs.readFileSync(f); return b.toString('latin1', 84, 88) === 'DXT1' ? dxt1(b) : dds.read(b); }, own = k => tex(path.join(__dirname, `vehicles/textures/drift_f40_wheel_${k}.dds`)), stock = k => tex(path.join(MOD, `extracted/Ferrari_F40_LM/vehicles/textures/ferrari_f40lm_misc_${k}.dds`));
  const sheet = finish === 'own' ? { diff: own('diff'), spec: own('spec'), nmp: own('nmp8888') } : { diff: stock('diff'), spec: stock('spec') }, rubber = { diff: [22, 22, 23], spec: [40, 40, 40, 20] };
  const at = (t, u, v) => { const x = (Math.floor(u * t.w) % t.w + t.w) % t.w, y = (Math.floor(v * t.h) % t.h + t.h) % t.h, i = 4 * (y * t.w + x); return [t.px[i], t.px[i + 1], t.px[i + 2], t.px[i + 3]]; };
  const w = stance.rear, org = [w.centreX, w.y, w.z], parts = wheels.build({ stance, detail: 'near', finish }).filter(p => p.parent === 'wheel_LR'), W = size * SS, zb = new Float32Array(W * W).fill(Infinity), img = new Float32Array(W * W * 3);
  const disc = { positions: [], normals: [], indices: [], plain: { diff: [60, 58, 56], spec: [120, 118, 116, 60] }, both: true }; for (let i = 0; i <= 64; i++) { const a = i / 32 * Math.PI; for (const r of [0.09, 0.178]) { disc.positions.push(0.0811, r * Math.cos(a), r * Math.sin(a)); disc.normals.push(1, 0, 0); } if (i < 64) disc.indices.push(2 * i, 2 * i + 1, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 2); } // a brake disc, so that the gaps show something
  for (let i = 0; i < W * W; i++) for (let k = 0; k < 3; k++) img[3 * i + k] = LIN[Math.round([206, 212, 220][k] - 56 * Math.floor(i / W) / W)];
  const { eye, at: target, fov } = VIEWS[view], f = unit(sub(target, eye)), r = unit(cross([0, 1, 0], f)), u = cross(f, r), s = W / 2 / Math.tan(fov * Math.PI / 360);
  for (const p of [...parts, disc]) {
    const n = p.positions.length / 3, P = [], Q = [], col = p.streams && p.streams.colour, uv = p.streams && (p.streams.uvw0 || p.streams.uv0), per = p.streams && p.streams.uvw0 ? 3 : 2, plain = p.plain || (uv ? null : rubber);
    for (let i = 0; i < n; i++) { const a = p.positions.slice(3 * i, 3 * i + 3), d = sub(a, eye), z = dot(d, f); P.push(a); Q.push([W / 2 + dot(d, r) / z * s, W / 2 - dot(d, u) / z * s, z]); }
    for (let t = 0; t < p.indices.length; t += 3) {
      const [a, b, c] = p.indices.slice(t, t + 3), [A, B, C] = [Q[a], Q[b], Q[c]], area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (Math.min(A[2], B[2], C[2]) < 0.05 || Math.abs(area) < 1e-9) continue;
      const e1 = sub(P[b], P[a]), e2 = sub(P[c], P[a]); if (!p.both && dot(cross(e1, e2), sub(eye, P[a])) <= 0) continue;
      let T = null, S = null; if (sheet.nmp && uv && !plain) { const [u1, v1, u2, v2] = [uv[per * b] - uv[per * a], uv[per * b + 1] - uv[per * a + 1], uv[per * c] - uv[per * a], uv[per * c + 1] - uv[per * a + 1]], d = u1 * v2 - u2 * v1; if (Math.abs(d) > 1e-14) { T = unit([0, 1, 2].map(k => (e1[k] * v2 - e2[k] * v1) / d)); S = unit([0, 1, 2].map(k => (e2[k] * u1 - e1[k] * u2) / d)); } } // the directions of the picture on the surface
      for (let y = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))); y <= Math.min(W - 1, Math.ceil(Math.max(A[1], B[1], C[1]))); y++) for (let x = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))); x <= Math.min(W - 1, Math.ceil(Math.max(A[0], B[0], C[0]))); x++) {
        const X = x + 0.5, Y = y + 0.5, w0 = ((B[0] - X) * (C[1] - Y) - (B[1] - Y) * (C[0] - X)) / area, w1 = ((C[0] - X) * (A[1] - Y) - (C[1] - Y) * (A[0] - X)) / area, w2 = 1 - w0 - w1; if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = 1 / (w0 / A[2] + w1 / B[2] + w2 / C[2]), i = y * W + x; if (z >= zb[i]) continue; zb[i] = z; const k0 = w0 / A[2] * z, k1 = w1 / B[2] * z, k2 = w2 / C[2] * z, mix = (arr, m, k) => k0 * arr[m * a + k] + k1 * arr[m * b + k] + k2 * arr[m * c + k];
        let N = unit([0, 1, 2].map(k => mix(p.normals, 3, k))), d, sp; if (plain) ({ diff: d, spec: sp } = plain); else { const U = mix(uv, per, 0), V = mix(uv, per, 1); d = at(sheet.diff, U, V); sp = at(sheet.spec, U, V); if (T) { const m = at(sheet.nmp, U, V), [nu, nv] = [(m[0] - 128) / 127, (m[1] - 128) / 127]; N = unit(N.map((v, k) => v + nu * T[k] + nv * S[k])); } }
        const V = unit(sub(eye, [0, 1, 2].map(k => k0 * P[a][k] + k1 * P[b][k] + k2 * P[c][k]))); let nv = dot(N, V); if (nv < 0) { if (p.both) N = N.map(v => -v); nv = Math.abs(nv); }
        const gloss = sp[3] / 255, rough = (1 - gloss) ** 1.3 * 0.75, pw = 2 ** (gloss * 8) * 4, ao = p === disc ? 0.35 : col ? mix(col, 4, 0) / 255 * 1.72 : 0.85, E = around(N.map((v, k) => 2 * nv * v - V[k]), rough), sun = Math.max(0, dot(N, SUN)) * Math.min(1, ao * 1.25), h = unit([0, 1, 2].map(k => SUN[k] + V[k])), spot = Math.min(1.5, Math.max(0, dot(N, h)) ** pw * (pw + 2) / 8 * 0.35 * sun), edge = 0.88 + 0.48 * (1 - nv) ** 5, sky = 0.5 + 0.5 * N[1];
        for (let k = 0; k < 3; k++) img[3 * i + k] = LIN[d[k]] * ((0.20 + [0.42, 0.47, 0.55][k] * sky) * ao + 1.15 * sun) + LIN[sp[k]] * (0.57 * E[k] * edge * Math.min(1, 0.12 + 0.95 * ao) + spot);
      }
    }
  }
  const out = Buffer.alloc(size * size * 3); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) for (let k = 0; k < 3; k++) { let v = 0; for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) { const q = img[3 * ((y * SS + j) * W + x * SS + i) + k]; v += q / (1 + 0.12 * q); } out[3 * (y * size + x) + k] = Math.min(255, 255 * Math.min(1, v / SS / SS * 1.02) ** (1 / 2.2)); }
  return out;
}
// Letters of 5 x 7 dots, one number per row
const FONT = { A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 14], H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31], M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 27, 17], Y: [17, 17, 10, 4, 4, 4, 4], ':': [0, 4, 4, 0, 4, 4, 0], ',': [0, 0, 0, 0, 4, 4, 8] };
if (!isMainThread) parentPort.postMessage(draw(workerData));
else (async () => {
  const jobs = [0, 1].flatMap(view => ['stock', 'own'].map(finish => ({ finish, view }))), shots = await Promise.all(jobs.map(job => new Promise((ok, bad) => new Worker(__filename, { workerData: job }).on('message', ok).on('error', bad))));
  const band = 44, GW = 2 * SIZE + 8, GH = 2 * SIZE + 8 + 2 * band, all = Buffer.alloc(GW * GH * 3, 30), text = (t, cx, y, s) => { const x0 = Math.round(cx - t.length * 6 * s / 2); [...t].forEach((ch, i) => (FONT[ch] || []).forEach((row, j) => { for (let b = 0; b < 5; b++) if (row >> 4 - b & 1) for (let q = 0; q < s * s; q++) all.fill(235, 3 * ((y + j * s + Math.floor(q / s)) * GW + x0 + (6 * i + b) * s + q % s), 3 * ((y + j * s + Math.floor(q / s)) * GW + x0 + (6 * i + b) * s + q % s) + 3); })); };
  shots.forEach((shot, i) => { const x = i % 2 * (SIZE + 8), y = band + Math.floor(i / 2) * (SIZE + 8); for (let j = 0; j < SIZE; j++) Buffer.from(shot).copy(all, 3 * ((y + j) * GW + x), 3 * j * SIZE, 3 * (j + 1) * SIZE); });
  text('NOW: PLAIN GOLD OF THE GAME', SIZE / 2, 12, 3); text('NEW: YOUR OWN BRUSHED GOLD', SIZE * 1.5 + 8, 12, 3); text('OUR OWN PREVIEW, NOT A PICTURE FROM THE GAME', GW / 2, GH - 32, 3);
  const file = path.resolve(process.argv[2] || path.join(__dirname, 'preview-both.png')); fs.writeFileSync(file, png(GW, GH, all)); console.log(file);
})();
