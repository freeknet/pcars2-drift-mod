// Small DDS writer and reader: DXT5 (colour plus alpha), DXT1 (colour only) and BC5U (two-channel normal maps), full mip chains, same header as the stock files.
//   write({ w, h, px }, kind, { from })   px: RGBA bytes. kind 'DXT5', 'DXT1' or 'BC5U'. from: 1 starts at the half-size level
//   read(buf, level)                      { w, h, px, mips, kind }
//   length(buf)                           how long the file must be, going by its own header
'use strict';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

function half({ w, h, px }) { // average of 2x2
  const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), o = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let k = 0; k < 4; k++) {
    const x0 = Math.min(w - 1, 2 * x), x1 = Math.min(w - 1, 2 * x + 1), y0 = Math.min(h - 1, 2 * y) * w, y1 = Math.min(h - 1, 2 * y + 1) * w;
    o[4 * (y * W + x) + k] = (px[4 * (y0 + x0) + k] + px[4 * (y0 + x1) + k] + px[4 * (y1 + x0) + k] + px[4 * (y1 + x1) + k] + 2) >> 2;
  }
  return { w: W, h: H, px: o };
}

function ramp(a, b) { const t = [a, b]; for (let i = 1; i < 7; i++) t.push(((7 - i) * a + i * b) / 7); return t; }
function one(v, out, at) { // 16 values of one channel, 8 bytes
  const a = Math.max(...v), b = Math.min(...v); out[at] = a; out[at + 1] = b; if (a === b) return;
  const t = ramp(a, b), order = [0, 2, 3, 4, 5, 6, 7, 1]; let lo = 0, hi = 0;
  for (let i = 0; i < 16; i++) { const k = order[Math.round((a - v[i]) / (a - b) * 7)]; if (i < 8) lo |= k << 3 * i; else hi |= k << 3 * (i - 8); }
  out.writeUIntLE(lo >>> 0, at + 2, 3); out.writeUIntLE(hi >>> 0, at + 5, 3);
}

// Best end points for a value that sits one third of the way from one to the other: flat blocks come out within 1 of what was asked.
const pairs = max => Array.from({ length: 256 }, (_, v) => { let best = [9e9, 0, 0]; for (let a = 0; a <= max; a++) for (let b = Math.max(0, a - 3); b <= Math.min(max, a + 3); b++) { const e = Math.abs((2 * a + b) / 3 * 255 / max - v) + 0.01 * Math.abs(a - b); if (e < best[0]) best = [e, a, b]; } return best; });
const P5 = pairs(31), P6 = pairs(63), S = [31, 63, 31], pack = c => c[0] << 11 | c[1] << 5 | c[2];
function colour(c, out, at) { // c: 48 numbers, 8 bytes out
  const mean = [0, 0, 0], lo = [255, 255, 255], hi = [0, 0, 0]; for (let i = 0; i < 48; i++) { const k = i % 3, v = c[i]; mean[k] += v / 16; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  if (hi.every((v, k) => v - lo[k] <= 2)) { const m = mean.map((v, k) => (k === 1 ? P6 : P5)[Math.round(v)]); out.writeUInt16LE(pack(m.map(p => p[1])), at); out.writeUInt16LE(pack(m.map(p => p[2])), at + 2); out.writeUInt32LE(0xAAAAAAAA, at + 4); return; }
  let axis = hi.map((v, k) => v - lo[k]); // main direction of the colours, by repeated multiplication
  for (let n = 0; n < 4; n++) { const s = [0, 0, 0]; for (let i = 0; i < 48; i += 3) { const d = (c[i] - mean[0]) * axis[0] + (c[i + 1] - mean[1]) * axis[1] + (c[i + 2] - mean[2]) * axis[2]; for (let k = 0; k < 3; k++) s[k] += d * (c[i + k] - mean[k]); } const l = Math.hypot(...s) || 1; axis = s.map(v => v / l); }
  let t0 = 9e9, t1 = -9e9; for (let i = 0; i < 48; i += 3) { const d = (c[i] - mean[0]) * axis[0] + (c[i + 1] - mean[1]) * axis[1] + (c[i + 2] - mean[2]) * axis[2]; t0 = Math.min(t0, d); t1 = Math.max(t1, d); }
  let ends = [t1, t0].map(t => mean.map((v, k) => v + t * axis[k])), best = [9e9];
  const shades = q => { const [a, b] = q.map(e => e.map((v, k) => v * 255 / S[k])); return [a, b, a.map((v, k) => (2 * v + b[k]) / 3), a.map((v, k) => (v + 2 * b[k]) / 3)]; };
  for (let n = 0; n < 3; n++) { // pick the nearest shade for each pixel, then move the ends to the least-squares fit
    const q = ends.map(e => e.map((v, k) => clamp(Math.round(v * S[k] / 255), 0, S[k]))), pal = shades(q);
    let bits = 0, err = 0, aa = 0, bb = 0, ab = 0; const ax = [0, 0, 0], bx = [0, 0, 0];
    for (let i = 0; i < 16; i++) { let m = 9e9, w = 0; for (let j = 0; j < 4; j++) { const e = (c[3 * i] - pal[j][0]) ** 2 + (c[3 * i + 1] - pal[j][1]) ** 2 + (c[3 * i + 2] - pal[j][2]) ** 2; if (e < m) { m = e; w = j; } } err += m; bits += w * 4 ** i; const u = [1, 0, 2 / 3, 1 / 3][w], v = 1 - u; aa += u * u; bb += v * v; ab += u * v; for (let k = 0; k < 3; k++) { ax[k] += u * c[3 * i + k]; bx[k] += v * c[3 * i + k]; } }
    if (err < best[0]) best = [err, q, bits];
    const det = aa * bb - ab * ab; if (Math.abs(det) < 1e-6) break; ends = [ax.map((v, k) => (v * bb - bx[k] * ab) / det), bx.map((v, k) => (v * aa - ax[k] * ab) / det)];
  }
  // Rounding to 5 and 6 bits tints dark colours, so try each end one step up and down and keep what lies closer.
  const fit = q => { const pal = shades(q); let err = 0, bits = 0; for (let i = 0; i < 16; i++) { let m = 9e9, w = 0; for (let j = 0; j < 4; j++) { const e = (c[3 * i] - pal[j][0]) ** 2 + (c[3 * i + 1] - pal[j][1]) ** 2 + (c[3 * i + 2] - pal[j][2]) ** 2; if (e < m) { m = e; w = j; } } err += m; bits += w * 4 ** i; } return [err, q, bits]; };
  for (let k = 0; k < 6; k++) for (const d of [1, -1]) { const q = best[1].map(e => [...e]), e = q[+(k > 2)], j = k % 3; e[j] = clamp(e[j] + d, 0, S[j]); const f = fit(q); if (f[0] < best[0]) best = f; }
  out.writeUInt16LE(pack(best[1][0]), at); out.writeUInt16LE(pack(best[1][1]), at + 2); out.writeUInt32LE(best[2], at + 4);
}

const SIZE = kind => kind === 'DXT1' ? 8 : 16; // bytes for 4 x 4 pixels
function opaque(out, at) { // in DXT1 the first colour must be the larger number, or the block has holes
  const a = out.readUInt16LE(at), b = out.readUInt16LE(at + 2); if (a === b) out.writeUInt32LE(0, at + 4); else if (a < b) { out.writeUInt16LE(b, at); out.writeUInt16LE(a, at + 2); out.writeUInt32LE((out.readUInt32LE(at + 4) ^ 0x55555555) >>> 0, at + 4); }
}
function level({ w, h, px }, kind) {
  const step = SIZE(kind), W = Math.max(1, w + 3 >> 2), H = Math.max(1, h + 3 >> 2), out = Buffer.alloc(W * H * step), c = new Array(48), v = new Array(16), u = new Array(16); let at = 0;
  for (let y = 0; y < 4 * H; y += 4) for (let x = 0; x < 4 * W; x += 4, at += step) {
    for (let i = 0; i < 16; i++) { const p = 4 * (Math.min(h - 1, y + (i >> 2)) * w + Math.min(w - 1, x + (i & 3))); c[3 * i] = px[p]; c[3 * i + 1] = px[p + 1]; c[3 * i + 2] = px[p + 2]; v[i] = kind === 'DXT5' ? px[p + 3] : px[p]; u[i] = px[p + 1]; }
    if (kind === 'DXT1') { colour(c, out, at); opaque(out, at); continue; }
    one(v, out, at); if (kind === 'DXT5') colour(c, out, at + 8); else one(u, out, at + 8);
  }
  return out;
}

function write(img, kind, { from = 0 } = {}) {
  for (let i = 0; i < from; i++) img = half(img);
  const { w, h } = img, out = []; for (;;) { out.push(level(img, kind)); if (img.w === 1 && img.h === 1) break; img = half(img); }
  const head = Buffer.alloc(128); head.write('DDS '); [124, 0x000A1007, h, w, out[0].length, kind === 'BC5U' ? 1 : 0, out.length].forEach((v, i) => head.writeUInt32LE(v, 4 + 4 * i));
  head.writeUInt32LE(32, 76); head.writeUInt32LE(4, 80); head.write(kind, 84); head.writeUInt32LE(0x401008, 108); return Buffer.concat([head, ...out]);
}

function read(b, want = 0) {
  const kind = b.toString('latin1', 84, 88), mips = b.readUInt32LE(28); let h = b.readUInt32LE(12), w = b.readUInt32LE(16), at = 128; const size = (w, h) => Math.max(1, w + 3 >> 2) * Math.max(1, h + 3 >> 2) * SIZE(kind);
  if (b.toString('latin1', 0, 4) !== 'DDS ' || !['DXT5', 'DXT1', 'BC5U'].includes(kind)) throw new Error('not a DXT5, DXT1 or BC5U texture');
  for (let i = 0; i < want; i++) { at += size(w, h); w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); }
  const px = Buffer.alloc(w * h * 4, 255), single = p => { const t = ramp(b[p], b[p + 1]); if (b[p] <= b[p + 1]) { for (let i = 1; i < 5; i++) t[i + 1] = ((5 - i) * b[p] + i * b[p + 1]) / 5; t[6] = 0; t[7] = 255; } const q = [b.readUIntLE(p + 2, 3), b.readUIntLE(p + 5, 3)]; return i => t[q[i >> 3] >> 3 * (i & 7) & 7]; };
  for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4, at += SIZE(kind)) {
    const at0 = kind === 'DXT1' ? at : at + 8, a = kind === 'DXT1' ? () => 255 : single(at), g = kind === 'BC5U' && single(at + 8), ends = [0, 2].map(o => { const v = b.readUInt16LE(at0 + o); return [(v >> 11) * 255 / 31, (v >> 5 & 63) * 255 / 63, (v & 31) * 255 / 31]; }), bits = b.readUInt32LE(at0 + 4);
    for (let i = 0; i < 16; i++) { const X = x + (i & 3), Y = y + (i >> 2); if (X >= w || Y >= h) continue; const p = 4 * (Y * w + X), k = bits >>> 2 * i & 3, u = [1, 0, 2 / 3, 1 / 3][k]; if (g) { px[p] = Math.round(a(i)); px[p + 1] = Math.round(g(i)); px[p + 2] = 0; } else { for (let j = 0; j < 3; j++) px[p + j] = Math.round(u * ends[0][j] + (1 - u) * ends[1][j]); px[p + 3] = Math.round(a(i)); } }
  }
  return { w, h, px, mips, kind };
}
function length(b) { let h = b.readUInt32LE(12), w = b.readUInt32LE(16), at = 128; const step = SIZE(b.toString('latin1', 84, 88)); for (let i = b.readUInt32LE(28); i > 0; i--) { at += Math.max(1, w + 3 >> 2) * Math.max(1, h + 3 >> 2) * step; w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); } return at; }
module.exports = { write, read, half, length };
