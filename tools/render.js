// Small software renderer for previewing kit parts (see kit/CONTRACT.md). Writes PNG.
'use strict';
const fs = require('fs'), zlib = require('zlib');
const COLOURS = { paint: [200, 24, 28], carbon: [44, 46, 52], plastic: [34, 34, 36], metal: [170, 172, 178], rim: [205, 170, 90], tyre: [26, 26, 28], tread: [38, 38, 40], glow: [255, 120, 40], hull: [120, 60, 62] };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
function png(w, h, rgb) { const crcT = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }); const crc = b => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; }; const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeUInt32BE(crc(b), b.length + 4); return o; }; const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); const hd = Buffer.alloc(13); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]); }
// parts: contract parts already moved to car space, or with an `offset` [x,y,z] to add.
function render(parts, { eye = [3.4, 1.7, -4], target = [0, 0.5, 0], width = 1280, height = 720, fov = 32, file, colours = {}, ss = 2, ground = true } = {}) {
  const W = width * ss, H = height * ss, col = { ...COLOURS, ...colours }, zb = new Float32Array(W * H).fill(Infinity), img = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) { const t = y / H, c = [205 - 60 * t, 212 - 60 * t, 222 - 60 * t]; for (let x = 0; x < W; x++) for (let k = 0; k < 3; k++) img[(y * W + x) * 3 + k] = c[k]; }
  const f = norm(sub(target, eye)), r = norm(cross([0, 1, 0], f)), u = cross(f, r) /* x is left-positive, so the axes are left-handed */, s = H / 2 / Math.tan(fov * Math.PI / 360);
  const L1 = norm([0.5, 0.9, -0.45]), L2 = norm([-0.7, 0.3, 0.6]);
  const proj = p => { const d = sub(p, eye), z = dot(d, f); return [W / 2 + dot(d, r) / z * s, H / 2 - dot(d, u) / z * s, z]; };
  const all = ground ? [{ material: '_g', positions: [-9, 0, -9, -9, 0, 9, 9, 0, 9, 9, 0, -9], normals: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], indices: [0, 1, 2, 0, 2, 3] }, ...parts] : parts; col._g = [150, 152, 156];
  for (const p of all) { const o = p.offset || [0, 0, 0], c = col[p.material] || [255, 0, 255], n = p.positions.length / 3, P = new Array(n), Q = new Array(n);
    for (let i = 0; i < n; i++) { P[i] = [p.positions[3 * i] + o[0], p.positions[3 * i + 1] + o[1], p.positions[3 * i + 2] + o[2]]; Q[i] = proj(P[i]); }
    for (let t = 0; t < p.indices.length; t += 3) { const [a, b, d] = [p.indices[t], p.indices[t + 1], p.indices[t + 2]], A = Q[a], B = Q[b], C = Q[d]; if (A[2] < 0.05 || B[2] < 0.05 || C[2] < 0.05) continue; const area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (Math.abs(area) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(A[0], B[0], C[0]))), y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + 0.5, py = y + 0.5, w0 = ((B[0] - px) * (C[1] - py) - (B[1] - py) * (C[0] - px)) / area, w1 = ((C[0] - px) * (A[1] - py) - (C[1] - py) * (A[0] - px)) / area, w2 = 1 - w0 - w1; if (w0 < 0 || w1 < 0 || w2 < 0) continue; const iz = w0 / A[2] + w1 / B[2] + w2 / C[2], z = 1 / iz, i = y * W + x; if (z >= zb[i]) continue; zb[i] = z;
        const N = norm([0, 1, 2].map(k => (w0 * p.normals[3 * a + k] / A[2] + w1 * p.normals[3 * b + k] / B[2] + w2 * p.normals[3 * d + k] / C[2]) * z)), pos = [0, 1, 2].map(k => (w0 * P[a][k] / A[2] + w1 * P[b][k] / B[2] + w2 * P[d][k] / C[2]) * z), V = norm(sub(eye, pos)), front = dot(N, V) >= 0, M = front ? N : N.map(v => -v), hv = norm([L1[0] + V[0], L1[1] + V[1], L1[2] + V[2]]);
        const dif = 0.32 + 0.62 * Math.max(0, dot(M, L1)) + 0.22 * Math.max(0, dot(M, L2)), sp = p.material === '_g' || p.material === 'tyre' || p.material === 'tread' ? 0 : 90 * Math.pow(Math.max(0, dot(M, hv)), 40); for (let k = 0; k < 3; k++) img[3 * i + k] = Math.min(255, c[k] * dif * (front ? 1 : 0.55) + sp); } } }
  const out = Buffer.alloc(width * height * 3); for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) for (let k = 0; k < 3; k++) { let v = 0; for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) v += img[((y * ss + j) * W + x * ss + i) * 3 + k]; out[(y * width + x) * 3 + k] = v / (ss * ss); }
  const data = png(width, height, out); if (file) fs.writeFileSync(file, data); return data;
}
module.exports = { render, png, COLOURS };
