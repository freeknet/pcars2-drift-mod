// Makes the menu images that new cars and tracks need, and the optional map for the race display. See docs/menu-assets.md.
//   node --no-warnings --experimental-ffi tools/menu-assets.js [build|cars|tracks|check] [--root <folder with cars/, tracks/, build/>]
//   build = everything, cars = car images only, tracks = track images and the map for the race display
// Reads cars/*.json, cars/<id>/menu.png and tracks/*.json. Writes build/menu/cars/GUI/... and build/menu/tracks/GUI/... (laid
// out like the game folder), PNG previews in build/menu/preview/, and build/patch/. Never writes anywhere else.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const bff = require('./bff.js'), { pack: packBff, writeArchive } = require('./bff-pack.js'), { png } = require('./render.js'), T = require('./track-lib.js'), C = require('./track-course.js');

const MOD = path.resolve(__dirname, '..'), GAME = path.resolve(MOD, '..');
const WHITE = [255, 255, 255], DARK = [16, 18, 22], AMBER = [255, 150, 20], GREEN = [70, 210, 90], RED = [235, 60, 50];

// ---- images: { w, h, d } with d = RGBA bytes ----
const blank = (w, h) => ({ w, h, d: Buffer.alloc(w * h * 4) });
const clamp = v => v < 0 ? 0 : v > 255 ? 255 : Math.round(v);

function blend(im, x, y, colour, a) {
  const i = (y * im.w + x) * 4, back = im.d[i + 3] / 255, out = a + back * (1 - a);
  if (out <= 0) return;
  for (let k = 0; k < 3; k++) im.d[i + k] = clamp((colour[k] * a + im.d[i + k] * back * (1 - a)) / out);
  im.d[i + 3] = clamp(out * 255);
}

// The only drawing tool: a smooth line of a given width through points [[x, y], ...]. Two equal points make a disc.
function stroke(im, pts, width, colour, alpha = 1) {
  const r = width / 2, near = new Map();
  for (let s = 0; s + 1 < pts.length; s++) {
    const [ax, ay] = pts[s], [bx, by] = pts[s + 1], dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - r - 1)), x1 = Math.min(im.w - 1, Math.ceil(Math.max(ax, bx) + r + 1));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by) - r - 1)), y1 = Math.min(im.h - 1, Math.ceil(Math.max(ay, by) + r + 1));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5, t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
      const cover = r + 0.5 - Math.hypot(px - ax - t * dx, py - ay - t * dy), key = y * im.w + x;
      if (cover > 0 && cover > (near.get(key) || 0)) near.set(key, cover);
    }
  }
  for (const [key, cover] of near) blend(im, key % im.w, Math.floor(key / im.w), colour, Math.min(1, cover) * alpha);
}
const disc = (im, x, y, r, colour, alpha) => stroke(im, [[x, y], [x, y]], r * 2, colour, alpha);

// Line letters on a grid 4 wide and 6 high: strokes split by a space, each point is two digits (x, y).
const FONT = {
  A: '0602204246 0444', B: '06003041423303 3344453606', C: '4130100105163645', D: '06003041453606', E: '40000646 0333', F: '400006 0333', G: '41301001051636454323',
  H: '0006 4046 0343', I: '2026', J: '4045361605', K: '0006 400346', L: '000646', M: '0600234046', N: '06004640', O: '103041453616050110', P: '06003041423303',
  Q: '103041453616050110 2446', R: '06003041423303 2346', S: '413010010213334445361605', T: '0040 2026', U: '000516364540', V: '002640', W: '0016233640', X: '0046 4006',
  Y: '002340 2326', Z: '00400646', 0: '103041453616050110', 1: '112026', 2: '01103041420646', 3: '01103041423313 334445361605', 4: '36300444', 5: '400003334445361605',
  6: '4130100105163645443303', 7: '004016', 8: '103041423313020110 1304051636454433', 9: '0516364541301001021343', '-': '1333', '+': '0343 2125', '.': '1616', "'": '2021', '/': '4006',
};
const advance = 5.6;
const textWidth = (s, size) => (s.length * advance - 1.6) * size / 6;
function text(im, s, x, y, size, colour, { weight = 0.16, slant = 0.18 } = {}) { // x, y = top left, size = letter height
  const u = size / 6;
  [...s.toUpperCase()].forEach((ch, n) => {
    for (const line of (FONT[ch] || '').split(' ').filter(Boolean)) {
      const p = line.match(/../g).map(q => [x + (n * advance + +q[0] + (6 - q[1]) * slant) * u, y + q[1] * u]);
      stroke(im, p, size * weight, colour);
    }
  });
}
function label(im, s, cx, cy, size, maxWidth, colour) {
  const fit = Math.min(size, size * maxWidth / (textWidth(s, size) + size * 0.2));
  text(im, s, cx - textWidth(s, fit) / 2 - fit * 0.09, cy - fit / 2, fit, colour);
}

// ---- DDS: 32-bit BGRA and DXT5, the two formats the menu images use ----
function ddsHeader(w, h, mips, dxt5) {
  const b = Buffer.alloc(128), top = dxt5 ? (w >> 2) * (h >> 2) * 16 : w * h * 4, u = (i, v) => b.writeUInt32LE(v, i * 4);
  b.write('DDS ', 'latin1'); u(1, 124); u(2, mips > 1 ? 0xa1007 : 0x81007); u(3, h); u(4, w); u(5, top); u(7, mips > 1 ? mips : 0); u(19, 32);
  if (dxt5) { u(6, mips > 1 ? 1 : 0); u(20, 4); b.write('DXT5', 84, 'latin1'); } else { u(20, 0x41); u(22, 32); u(23, 0xff0000); u(24, 0xff00); u(25, 0xff); u(26, 0xff000000); }
  u(27, mips > 1 ? 0x401008 : 0x1000);
  return b;
}
function ddsInfo(b) {
  const u = i => b.readUInt32LE(i * 4), dxt5 = b.toString('latin1', 84, 88) === 'DXT5';
  if (b.toString('latin1', 0, 4) !== 'DDS ' || !(dxt5 || (u(22) === 32 && u(23) === 0xff0000 && !(u(20) & 4)))) throw new Error('not a DXT5 or 32-bit BGRA texture');
  return { w: u(4), h: u(3), mips: Math.max(1, u(7)), dxt5 };
}
function ddsSize({ w, h, mips, dxt5 }) {
  let n = 128;
  for (let i = 0; i < mips; i++, w = Math.max(1, w >> 1), h = Math.max(1, h >> 1)) n += dxt5 ? Math.ceil(w / 4) * Math.ceil(h / 4) * 16 : w * h * 4;
  return n;
}
const from565 = c => [(c >> 11) * 255 / 31, (c >> 5 & 63) * 255 / 63, (c & 31) * 255 / 31];
const to565 = c => clamp(c[0]) * 31 / 255 + 0.5 << 11 | clamp(c[1]) * 63 / 255 + 0.5 << 5 | clamp(c[2]) * 31 / 255 + 0.5;
const colours4 = (c0, c1) => { const a = from565(c0), b = from565(c1); return [a, b, a.map((v, i) => (2 * v + b[i]) / 3), a.map((v, i) => (v + 2 * b[i]) / 3)]; };
const alphas8 = (a, b) => a > b ? [a, b, ...[1, 2, 3, 4, 5, 6].map(i => ((7 - i) * a + i * b) / 7)] : [a, b, ...[1, 2, 3, 4].map(i => ((5 - i) * a + i * b) / 5), 0, 255];
function nearest(list, dist) { let best = 0, low = Infinity; for (let i = 0; i < list.length; i++) { const e = dist(list[i]); if (e < low) { low = e; best = i; } } return best; }

function ddsRead(b) {
  const { w, h, dxt5 } = ddsInfo(b), im = blank(w, h);
  if (!dxt5) { for (let i = 0, p = 128; i < im.d.length; i += 4) { im.d[i] = b[p + i + 2]; im.d[i + 1] = b[p + i + 1]; im.d[i + 2] = b[p + i]; im.d[i + 3] = b[p + i + 3]; } return im; }
  for (let y = 0, p = 128; y < h; y += 4) for (let x = 0; x < w; x += 4, p += 16) {
    const al = alphas8(b[p], b[p + 1]), bits = b.readUIntLE(p + 2, 6), col = colours4(b.readUInt16LE(p + 8), b.readUInt16LE(p + 10)), ix = b.readUInt32LE(p + 12);
    for (let i = 0; i < 16; i++) {
      const X = x + (i & 3), Y = y + (i >> 2); if (X >= w || Y >= h) continue;
      const o = (Y * w + X) * 4, c = col[ix >>> 2 * i & 3];
      for (let k = 0; k < 3; k++) im.d[o + k] = clamp(c[k]);
      im.d[o + 3] = clamp(al[Math.floor(bits / 2 ** (3 * i)) & 7]);
    }
  }
  return im;
}
function dxt5Block(px, out, p) { // px: 16 x [r, g, b, a]
  const a = px.map(q => q[3]), hi = Math.max(...a), lo = Math.min(...a), al = alphas8(hi, lo);
  out[p] = hi; out[p + 1] = lo;
  out.writeUIntLE(hi === lo ? 0 : a.reduce((s, v, i) => s + nearest(al, q => Math.abs(q - v)) * 2 ** (3 * i), 0), p + 2, 6);
  const seen = px.filter(q => q[3] > 0); if (!seen.length) return;
  const mean = [0, 1, 2].map(k => seen.reduce((s, q) => s + q[k], 0) / seen.length), cov = [0, 1, 2].map(i => [0, 1, 2].map(j => seen.reduce((s, q) => s + (q[i] - mean[i]) * (q[j] - mean[j]), 0)));
  let axis = [0.6, 0.7, 0.5].map((v, i) => v + cov[i][i] * 1e-3); // main direction of the colours in this block
  for (let n = 0; n < 8; n++) { const v = cov.map(r => r[0] * axis[0] + r[1] * axis[1] + r[2] * axis[2]), l = Math.hypot(...v); if (l < 1e-9) break; axis = v.map(q => q / l); }
  let min = Infinity, max = -Infinity, from = mean, to = mean;
  for (const q of seen) { const t = q[0] * axis[0] + q[1] * axis[1] + q[2] * axis[2]; if (t < min) { min = t; from = q; } if (t > max) { max = t; to = q; } }
  const c0 = to565(to), c1 = to565(from), col = colours4(c0, c1);
  out.writeUInt16LE(c0, p + 8); out.writeUInt16LE(c1, p + 10);
  out.writeUInt32LE(px.reduce((s, q, i) => s + nearest(col, c => (c[0] - q[0]) ** 2 + (c[1] - q[1]) ** 2 + (c[2] - q[2]) ** 2) * 4 ** i, 0), p + 12);
}
function half(im) { // next mip level, colours weighted by alpha so that edges stay clean
  const o = blank(Math.max(1, im.w >> 1), Math.max(1, im.h >> 1));
  for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
    const s = [0, 0, 0, 0], i = (y * o.w + x) * 4;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const q = (Math.min(im.h - 1, y * 2 + dy) * im.w + Math.min(im.w - 1, x * 2 + dx)) * 4, a = im.d[q + 3];
      for (let k = 0; k < 3; k++) s[k] += im.d[q + k] * a; s[3] += a;
    }
    for (let k = 0; k < 3; k++) o.d[i + k] = s[3] ? clamp(s[k] / s[3]) : 0;
    o.d[i + 3] = clamp(s[3] / 4);
  }
  return o;
}
function ddsWrite(im, { mips = 1, dxt5 = false } = {}) {
  const out = [ddsHeader(im.w, im.h, mips, dxt5)];
  for (let n = 0; n < mips; n++, im = half(im)) {
    if (!dxt5) { const b = Buffer.from(im.d); for (let i = 0; i < b.length; i += 4) { b[i] = im.d[i + 2]; b[i + 2] = im.d[i]; } out.push(b); continue; }
    const bw = Math.ceil(im.w / 4), b = Buffer.alloc(bw * Math.ceil(im.h / 4) * 16);
    for (let p = 0; p < b.length; p += 16) {
      const x = p / 16 % bw * 4, y = Math.floor(p / 16 / bw) * 4;
      dxt5Block(Array.from({ length: 16 }, (_, i) => { const q = (Math.min(im.h - 1, y + (i >> 2)) * im.w + Math.min(im.w - 1, x + (i & 3))) * 4; return [im.d[q], im.d[q + 1], im.d[q + 2], im.d[q + 3]]; }), b, p);
    }
    out.push(b);
  }
  return Buffer.concat(out);
}

// ---- PNG: 8 bits per channel, RGB or RGBA, not interlaced ----
function pngRead(b) {
  if (b.toString('latin1', 1, 4) !== 'PNG') throw new Error('not a PNG file');
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20), n = { 2: 3, 6: 4 }[b[25]], idat = [];
  if (b[24] !== 8 || !n || b[28]) throw new Error('save it as a plain 8-bit RGB or RGBA PNG, not interlaced');
  for (let p = 8; p < b.length; p += 12 + b.readUInt32BE(p)) if (b.toString('latin1', p + 4, p + 8) === 'IDAT') idat.push(b.subarray(p + 8, p + 8 + b.readUInt32BE(p)));
  const raw = zlib.inflateSync(Buffer.concat(idat)), row = w * n, px = Buffer.alloc(row * h), im = blank(w, h);
  if (raw.length !== (row + 1) * h) throw new Error('damaged PNG');
  for (let y = 0; y < h; y++) for (let i = 0, o = y * row, kind = raw[y * (row + 1)]; i < row; i++) {
    const left = i < n ? 0 : px[o + i - n], up = y ? px[o + i - row] : 0, corner = i < n || !y ? 0 : px[o + i - row - n], t = left + up - corner;
    const da = Math.abs(t - left), db = Math.abs(t - up), dc = Math.abs(t - corner), paeth = da <= db && da <= dc ? left : db <= dc ? up : corner;
    px[o + i] = raw[y * (row + 1) + 1 + i] + [0, left, up, left + up >> 1, paeth][kind];
  }
  for (let i = 0; i < w * h; i++) { for (let k = 0; k < 3; k++) im.d[i * 4 + k] = px[i * n + k]; im.d[i * 4 + 3] = n === 4 ? px[i * n + 3] : 255; }
  return im;
}

// ---- supplied car renders ----
// Cuts a car out of a render without transparency. The background may change from top to bottom and from left to right (it is
// read from both ends of every row), but it must be smooth and the car must not touch the sides.
const NO_ROOM = 'the car touches the edge of the picture, or the background is not smooth. Leave free space all round, or save it with a transparent background';
function cutOut(im) {
  smoothEdge(im);
  const { w, h, d } = im, at = (x, y) => (y * w + x) * 4, off = new Float32Array(w * h), bg = (x, y, k) => { const l = d[at(0, y) + k], r = d[at(w - 1, y) + k]; return l + (r - l) * x / (w - 1); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) off[y * w + x] = Math.hypot(...[0, 1, 2].map(k => d[at(x, y) + k] - bg(x, y, k)));
  const back = new Uint8Array(w * h);
  const grow = (seeds, limit) => { // marks everything joined to the seeds that is close to the background colour
    const got = [], visit = i => { if (!back[i] && off[i] < limit) { back[i] = 1; got.push(i); } };
    seeds.forEach(visit);
    for (let n = 0; n < got.length; n++) { const i = got[n], x = i % w; if (x) visit(i - 1); if (x < w - 1) visit(i + 1); if (i >= w) visit(i - w); if (i < w * (h - 1)) visit(i + w); }
    return got;
  };
  grow([...Array(w).keys()].flatMap(x => [x, (h - 1) * w + x]).concat([...Array(h).keys()].flatMap(y => [y * w, y * w + w - 1])), 12);
  for (let i = 0; i < w * h; i++) if (!back[i] && off[i] < 3) { // gaps inside the outline, such as under a rear wing: a closer match and a fair size
    const got = grow([i], 3); if (got.length < w * h / 8000) for (const q of got) { back[q] = 0; off[q] = 3; }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o = i * 4; let edge = false, car = i; if (back[i]) { d[o + 3] = 0; continue; }
    for (let v = Math.max(0, y - 2); v <= Math.min(h - 1, y + 2); v++) for (let u = Math.max(0, x - 2); u <= Math.min(w - 1, x + 2); u++) {
      const q = v * w + u; if (back[q]) edge ||= Math.abs(u - x) + Math.abs(v - y) === 1; else if (off[q] > off[car]) car = q;
    }
    if (edge) { d.copy(d, o, car * 4, car * 4 + 3); d[o + 3] = clamp(off[i] / off[car] * 255); } // half car, half background: colour of the car next to it
  }
  return im;
}
function smoothEdge({ w, h, d }) { // once round the picture: a jump in colour means that something other than background is there
  const xs = [...Array(w).keys()], ys = [...Array(h).keys()], round = [...xs, ...ys.map(y => y * w + w - 1), ...xs.toReversed().map(x => (h - 1) * w + x), ...ys.toReversed().map(y => y * w)];
  round.forEach((i, n) => { const p = round[n ? n - 1 : 0]; if (Math.hypot(...[0, 1, 2].map(k => d[i * 4 + k] - d[p * 4 + k])) > 12) throw new Error(NO_ROOM); });
}
function boxOf(im) { // smallest box around everything visible
  let x0 = im.w, y0 = im.h, x1 = -1, y1 = -1;
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) if (im.d[(y * im.w + x) * 4 + 3] > 100) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { x0, y0, x1: x1 + 1, y1: y1 + 1 };
}
const renders = new Map(); // each file is read and cut out once, not once per livery
function readRender(file) {
  const im = pngRead(fs.readFileSync(file));
  let clear = false; for (let i = 3; i < im.d.length; i += 4) if (im.d[i] < 10) { clear = true; break; }
  if (!clear) cutOut(im);
  const b = boxOf(im), share = b.x1 > b.x0 ? (b.x1 - b.x0) * (b.y1 - b.y0) / (im.w * im.h) : 0;
  if (share < 0.05) throw new Error('found no car in it');
  if (!clear && (!b.x0 || !b.y0 || b.x1 === im.w || b.y1 === im.h)) throw new Error(NO_ROOM);
  return { im, b };
}
// Puts the render where the stock car stands in the donor's picture: same middle, same ground line, as large as fits its box.
function placeRender(donor, file) {
  if (!renders.has(file)) try { renders.set(file, readRender(file)); } catch (e) { throw new Error(`${file}: ${e.message}`); }
  const { im, b } = renders.get(file), to = boxOf(donor);
  const k = Math.min((to.x1 - to.x0) / (b.x1 - b.x0), (to.y1 - to.y0) / (b.y1 - b.y0)), out = blank(donor.w, donor.h), n = Math.max(1, Math.ceil(1.5 / k)); // n x n samples per pixel
  const left = (to.x0 + to.x1) / 2 - (b.x1 - b.x0) / 2 * k, top = to.y1 - (b.y1 - b.y0) * k;
  const get = (x, y, c) => x < 0 || y < 0 || x >= im.w || y >= im.h ? 0 : im.d[(y * im.w + x) * 4 + c];
  for (let y = Math.max(0, Math.floor(top)); y < Math.min(out.h, Math.ceil(to.y1) + 1); y++) for (let x = Math.max(0, Math.floor(left)); x < out.w; x++) {
    const sum = [0, 0, 0, 0];
    for (let j = 0; j < n * n; j++) {
      const sx = (x + (j % n + 0.5) / n - left) / k + b.x0 - 0.5, sy = (y + (Math.floor(j / n) + 0.5) / n - top) / k + b.y0 - 0.5, fx = Math.floor(sx), fy = Math.floor(sy);
      for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const a = get(fx + u, fy + v, 3) * (u ? sx - fx : 1 - sx + fx) * (v ? sy - fy : 1 - sy + fy); if (a) { for (let c = 0; c < 3; c++) sum[c] += get(fx + u, fy + v, c) * a; sum[3] += a; } }
    }
    const o = (y * out.w + x) * 4; if (sum[3]) { for (let c = 0; c < 3; c++) out.d[o + c] = clamp(sum[c] / sum[3]); out.d[o + 3] = clamp(sum[3] / (n * n)); }
  }
  return out;
}

// ---- pictures ----
const accentOf = o => (o.menu && o.menu.accent) || o.accent || AMBER;

// Donor's car picture, or the supplied render in its place, with a small DRIFT badge. An optional
// "menu": { "tint": [r, g, b], "strength": 0..1 } recolours the donor's picture.
function carImage(donor, spec, render) {
  let im = ddsRead(donor); const { tint, strength = 0.5 } = spec.menu || {}, s = im.h / 320;
  if (render) im = placeRender(im, render);
  else if (tint) for (let i = 0; i < im.d.length; i += 4) {
    const grey = 0.3 * im.d[i] + 0.59 * im.d[i + 1] + 0.11 * im.d[i + 2];
    for (let k = 0; k < 3; k++) im.d[i + k] = clamp(im.d[i + k] * (1 - strength) + grey * tint[k] / 160 * strength);
  }
  const x = im.w - 190 * s, y = im.h - 46 * s;
  stroke(im, [[x, y], [x + 146 * s, y]], 50 * s, DARK, 0.92);
  stroke(im, [[x + 4 * s, y + 21 * s], [x + 142 * s, y + 21 * s]], 5 * s, accentOf(spec));
  text(im, 'DRIFT', x + 6 * s, y - 15 * s, 27 * s, WHITE);
  return im;
}
function wordLogo(word, w, h, accent) {
  const im = blank(w, h);
  stroke(im, [[h * 0.3, h / 2], [w - h * 0.3, h / 2]], h * 0.42, DARK, 0.95);
  if (h > 40) stroke(im, [[h * 0.3, h * 0.67], [w - h * 0.3, h * 0.67]], h * 0.025, accent);
  label(im, word, w / 2, h / 2, h * 0.24, w * 0.76, WHITE);
  return im;
}
// Fits lines of [x, y, z] into one box. squash = how flat the ground is seen (1 = from above), lift = height drawn upwards.
function fit(lines, x, y, w, h, squash = 1, lift = 0) {
  const flat = lines.map(l => l.map(p => [p[0], -p[2] * squash - p[1] * lift])), all = flat.flat(); // z points up the page
  const [x0, y0] = [0, 1].map(k => Math.min(...all.map(p => p[k]))), [x1, y1] = [0, 1].map(k => Math.max(...all.map(p => p[k])));
  const k = Math.min(w / (x1 - x0 || 1), h / (y1 - y0 || 1));
  return flat.map(l => l.map(p => [x + w / 2 + (p[0] - (x0 + x1) / 2) * k, y + h / 2 + (p[1] - (y0 + y1) / 2) * k]));
}
const mark = (im, [x, y], size, ring, fill) => { disc(im, x, y, size, ring); disc(im, x, y, size * 0.62, fill); };

// circuit = the stock lap, route = the drift course on it (may be missing). A lot has neither: its circuit is the lap round the lot, and
// `cones` are the places of its cones.
const dots = (im, cones, size, colour) => { for (const [x, y] of cones) disc(im, x, y, size + 2, DARK); for (const [x, y] of cones) disc(im, x, y, size, colour); };
function trackLogo({ circuit, route, cones }, accent) {
  const im = blank(256, 256), [line, spots] = fit([route || circuit, ...(cones ? [cones] : [])], 54, 44, 148, 108);
  disc(im, 128, 128, 126, accent); disc(im, 128, 128, 120, DARK);
  if (spots) { stroke(im, line, 3, [120, 124, 134]); dots(im, spots, 2.6, WHITE); } else stroke(im, line, 5, WHITE);
  label(im, 'DRIFT', 128, 190, 34, 130, accent);
  return im;
}
function trackMap({ circuit, route, cones }, accent) {
  const im = blank(1024, 512), [lap, run] = fit(route ? [circuit, route] : [circuit, ...(cones ? [cones] : [])], 60, 50, 904, 412);
  if (cones) { stroke(im, lap, 13, DARK, 0.8); stroke(im, lap, 5, [190, 192, 198]); dots(im, run, 5, accent); mark(im, lap[0], 13, WHITE, DARK); return im; }
  stroke(im, lap, 15, DARK, 0.8); stroke(im, lap, 7, run ? [190, 192, 198] : WHITE);
  if (run) { stroke(im, run, 19, DARK, 0.9); stroke(im, run, 12, accent); }
  mark(im, (run || lap)[0], 14, WHITE, DARK);
  return im;
}
function trackMap3d({ circuit, route, cones }, accent) {
  const im = blank(1024, 512), [lap, run] = fit(route ? [circuit, route] : [circuit, ...(cones ? [cones] : [])], 70, 60, 884, 370, 0.5, 1);
  for (let d = 36; d > 0; d -= 3) stroke(im, lap.map(q => [q[0], q[1] + d]), 9, [86 - d, 89 - d, 100 - d]); // the wall below the road
  stroke(im, lap, 9, run ? [190, 192, 198] : accent);
  if (cones) { for (const [x, y] of run) for (let d = 0; d < 13; d++) disc(im, x, y - d, 6.5 - d * 0.42, d < 5 || d > 8 ? accent : WHITE); mark(im, lap[0], 13, WHITE, DARK); return im; } // small cones, standing up
  if (run) stroke(im, run, 13, accent);
  mark(im, (run || lap)[0], 14, WHITE, DARK);
  return im;
}
function warm(photo) { // a stock photo regraded for a new track group
  const im = ddsRead(photo);
  for (let i = 0; i < im.d.length; i += 4) { im.d[i] = clamp(im.d[i] * 1.08 + 6); im.d[i + 1] = clamp(im.d[i + 1] * 0.95); im.d[i + 2] = clamp(im.d[i + 2] * 0.8 + 10); }
  return im;
}

// ---- stock data ----
const packs = new Map();
function pack(name) { // opened once; entries by lower-case path
  if (!packs.has(name)) { const p = bff.open(path.join(GAME, 'Pakfiles', name)); packs.set(name, { ...p, files: new Map(p.entries.map(e => [e.name.toLowerCase(), e])) }); }
  return packs.get(name);
}
function stock(name, file) { const p = pack(name), e = p.files.get(file.toLowerCase().replace(/\//g, '\\')); return e ? p.read(e) : null; }
const fields = xml => Object.fromEntries([...xml.toString('latin1').matchAll(/<prop name="([^"]+)" data="([^"]*)"/g)].map(m => [m[1], m[2]]));
function definition(file) { // the unpacked copy also works while the mod is installed
  const loose = path.join(MOD, 'extracted/BOOTFLOW', file.toLowerCase()), b = fs.existsSync(loose) ? fs.readFileSync(loose) : stock('BOOTFLOW.bff', file);
  if (!b) throw new Error(`the game has no ${file}`);
  return fields(b);
}
function liveries(rcf) { // livery numbers of a .rcf file
  const part = rcf.toString('latin1').replace(/<!--[\s\S]*?-->/g, '').match(/<NAMES INPUT\s*=\s*"LIVERY"\s*>([\s\S]*?)<\/NAMES>/i);
  return part ? [...part[1].matchAll(/LIVERY\s*=\s*"(\d+)"/gi)].map(m => +m[1]) : [];
}
function walk(dir) { return fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => path.join(e.parentPath, e.name)) : []; }
const compact = s => s.replace(/ /g, ''); // logo and photo file names are the menu names without spaces

function specs(dir, key) { // key = the field that becomes the file name of the images
  const seen = new Set();
  return (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter(f => /\.json$/i.test(f)).sort().map(f => {
    const spec = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), name = spec[key];
    if (!/^[\w-]+$/.test(name || '')) throw new Error(`${f}: "${key}" must be letters, digits, _ or -`);
    if (seen.has(name.toLowerCase())) throw new Error(`${f}: "${name}" is already used by another file in ${dir}`);
    seen.add(name.toLowerCase());
    return spec;
  });
}

// ---- what is needed: a list of { part, file, how, like, draw() -> image }, like = size and format of the texture ----
const bgra = (w, h, mips = 1) => ({ w, h, mips, dxt5: false });
// A supplied render: "menu": { "image": "path from the project folder" }, or cars/<id>/menu.png. cars/<id>/menu_<livery>.png wins for one livery.
function renderFor(root, spec, livery) {
  const set = spec.menu && spec.menu.image, at = p => path.join(root, 'cars', spec.id, p);
  if (set && !fs.existsSync(path.resolve(root, set))) throw new Error(`${spec.id}: "menu" names ${set}, which does not exist`);
  return [at(`menu_${livery}.png`), set && path.resolve(root, set), at('menu.png')].find(p => p && fs.existsSync(p));
}
function needsOfCar(spec, built, root) {
  const donor = definition(`vehicles/${spec.donor}/${spec.donor}.crd`), out = [], base = `gui/vehicleimages/vehicleimages_${spec.donor}/${spec.donor}_livery_`;
  const own = built.find(f => path.basename(f).toLowerCase() === spec.id.toLowerCase() + '.rcf'); // the new car's livery list, if it is built already
  const ids = liveries(own ? fs.readFileSync(own) : stock('Vehicles/vehiclespersistent.bff', `vehicles/${spec.donor}/${donor['Vehicle Properties']}.rcf`));
  if (!ids.length) throw new Error(`${spec.id}: no livery list found for donor ${spec.donor}`);
  for (const n of ids) {
    const src = stock('GUIVEHICLEIMAGES.bff', `${base}${n}.dds`) || ids.map(i => stock('GUIVEHICLEIMAGES.bff', `${base}${i}.dds`)).find(Boolean);
    if (!src) throw new Error(`${spec.id}: donor ${spec.donor} has no picture`);
    const render = renderFor(root, spec, n);
    out.push({ part: 'cars', file: `GUI/VehicleImages/VehicleImages_${spec.id}/${spec.id}_livery_${n}.dds`, how: render ? `render ${path.relative(root, render).replace(/\\/g, '/')} with badge` : `picture of ${spec.donor} with badge`, like: ddsInfo(src), draw: () => carImage(src, spec, render) });
  }
  const maker = compact(spec.manufacturer || donor.VehicleManufacturer), cls = compact(spec.vehicleClass || donor['Vehicle Class']), accent = accentOf(spec);
  if (!stock('GUIMANUFACTURERLOGOS.bff', `gui/manufacturerlogos/${maker}.dds`)) out.push({ part: 'cars', file: `GUI/manufacturerlogos/${maker}.dds`, how: 'drawn', like: bgra(200, 200), draw: () => wordLogo(maker, 200, 200, accent) });
  if (!stock('guiloadingtextures.bff', `gui/vehicleclasslogos/${cls}.dds`)) out.push( // stock classes have both logos. Do not look in the game's GUI folder: ours is there once installed
    { part: 'cars', file: `GUI/VehicleClassLogos/${cls}.dds`, how: 'drawn', like: bgra(192, 192), draw: () => wordLogo(cls, 192, 192, accent) },
    { part: 'cars', file: `GUI/VehicleClassLogosHUD/${cls}.dds`, how: 'drawn', like: bgra(42, 21), draw: () => wordLogo(cls, 42, 21, accent) });
  return out;
}
const courses = new Map();
function course(spec) { // the drift line and cones as track-build.js uses them, or null for a track without a line
  if (!courses.has(spec)) courses.set(spec, spec.line ? C.build(spec, C.loadVenue(spec.stock)) : null);
  return courses.get(spec);
}
function trackLines(spec) {
  const lot = course(spec);
  if (lot && lot.lap) { // along the lot, so that it fills the picture. The start gate comes first
    const a = -((spec.frame || {}).turn || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), turned = ({ x, y, z }) => [x * c - z * s, y, x * s + z * c], P = lot.lap.loop.slice(1).map(p => ({ x: p.pos[0], y: p.pos[1], z: p.pos[2] }));
    return { circuit: [...P, P[0]].map(turned), cones: lot.added.map(turned) };
  }
  const { wps } = T.parseAiw(stock(`TRACKS/${spec.stock}_Physics.bff`, `tracks/_data/aiw/${spec.stock}.aiw`).toString('latin1')), circuit = [];
  for (let i = 0, seen = new Set(); wps[i] && !seen.has(i); i = wps[i].PTRS[1]) { seen.add(i); circuit.push(wps[i].pos); } // file order is not driving order
  if (Math.hypot(circuit[0][0] - circuit.at(-1)[0], circuit[0][2] - circuit.at(-1)[2]) < 40) circuit.push(circuit[0]);
  const size = k => Math.max(...circuit.map(p => p[k])) - Math.min(...circuit.map(p => p[k])), tall = size(2) > size(0);
  const turned = line => tall ? line.map(([x, y, z]) => [z, y, -x]) : line; // a quarter turn, so that the long side lies across the picture
  const run = course(spec);
  return { circuit: turned(circuit), route: run && turned(run.line.filter((p, i) => i % 5 === 0 && p.y === p.y).map(p => [p.x, p.y, p.z])) }; // y is not a number where there is no ground
}
function needsOfTrack(spec) {
  const donor = definition(`tracks/${spec.stock}/${spec.stock}.trd`), lines = trackLines(spec), accent = accentOf(spec), noSpace = g => g.replace(' ', ''); // the game drops only the first space here (0x755CA0)
  const group = noSpace((spec.trd || {})['Track Group'] || donor['Track Group']);
  const add = (dir, draw, like) => ({ part: 'tracks', file: `GUI/${dir}/${spec.name}.dds`, how: 'drawn', like, draw: () => draw(lines, accent) });
  const out = [add('tracklogos', trackLogo, bgra(256, 256)), add('trackmaps', trackMap, { w: 1024, h: 512, mips: 1, dxt5: true }), add('trackmaps3d', trackMap3d, bgra(1024, 512, 3))];
  const photo = g => stock('GUITRACKPHOTOS.bff', `gui/trackphotos/${g}.dds`);
  if (!photo(group)) {
    const src = photo(noSpace(donor['Track Group']));
    out.push({ part: 'tracks', file: `GUI/trackphotos/${group}.dds`, how: `regraded photo of ${donor['Track Group']}`, like: { ...ddsInfo(src), mips: 1, dxt5: false }, draw: () => warm(src) });
  }
  return out;
}

// ---- the map in the race display ----
// The game looks up the track in hud_maps.xml inside IGPHASEHUD.bff. A loose copy of that file is ignored, so the list with our
// tracks goes into a patch archive of its own (build/patch, optional). Why and how: docs/menu-assets.md.
const HUD = 'IGPHASEHUD.bff', HUD_XML = 'gui\\hud\\hud_maps.xml', TIME = new Date(2026, 11, 26); // fixed time, so a rebuild gives the same bytes
// At start the game registers this archive from TOCFiles/DirPaks.toc, which holds a byte copy of its header and file table. A
// rebuilt archive needs a rebuilt copy, or files asked for that way are read with the stock table and come out as rubbish.
const TOC = 'TOCFiles/DirPaks.toc';
function tocFor(archive) {
  const toc = fs.readFileSync(path.join(GAME, TOC)), size = b => 0x130 + 42 * b.readUInt32LE(8), old = fs.readFileSync(path.join(GAME, 'Pakfiles', HUD));
  const at = toc.indexOf(old.subarray(0, size(old)));
  if (at < 0 || size(old) !== size(archive)) throw new Error(`${TOC} does not fit ${HUD}. Are both stock files?`);
  archive.copy(toc, at, 0, size(archive));
  return toc;
}
const hudEntries = xml => [...xml.matchAll(/<Map\s+name="([^"]+)"\s+texture="([^"]+)"[^>]*>([\s\S]*?)<\/Map>/g)].map(m => ({
  body: m[0], name: m[1].toLowerCase(), file: 'gui\\' + m[2].toLowerCase().replace(/(\.dds)?$/, '.dds'),
  coords: [...m[3].matchAll(/realx="([^"]+)"\s+realz="([^"]+)"\s+mapx="([^"]+)"\s+mapy="([^"]+)"/g)].map(c => c.slice(1).map(parseFloat)),
}));
// World x, z -> picture x, y in pixels: turn, scale and shift taken from the first two Coord lines, z points up the picture.
function hudPlace([a, b]) {
  const rx = b[0] - a[0], rz = b[1] - a[1], mx = b[2] - a[2], my = b[3] - a[3], l = rx * rx + rz * rz, kx = (mx * rx - my * rz) / l, ky = (mx * rz + my * rx) / l;
  const place = (x, z) => { const dx = x - a[0], dy = a[1] - z; return [a[2] + kx * dx - ky * dy, a[3] + kx * dy + ky * dx]; };
  place.scale = Math.hypot(kx, ky); // pixels per metre
  return place;
}
function hudStock(tracks) { // the stock list, and for every new track the entry of the track it is made from
  const b = stock(HUD, HUD_XML); if (!b) throw new Error(`${HUD} holds no ${HUD_XML}`);
  const xml = b.toString('latin1'), all = hudEntries(xml), find = name => all.find(e => e.name === name.toLowerCase());
  return { xml, donors: tracks.map(t => {
    if (find(t.name)) throw new Error(`${HUD} already lists ${t.name}. Put the stock file back first`);
    if (!find(t.stock)) throw new Error(`${t.name}: ${t.stock} has no map entry to start from`);
    return find(t.stock);
  }) };
}
const hudFile = spec => `gui\\maps\\map_${spec.name.toLowerCase()}.dds`;
function hudList({ xml, donors }, tracks) {
  const own = tracks.map((t, i) => donors[i].body.replace(/name="[^"]+"/, `name="${t.name.toLowerCase()}"`).replace(/texture="[^"]+"/, `texture="Maps\\${hudFile(t).split('\\').pop()}"`));
  let out = xml.replace('</Maps>', () => own.map(e => ` ${e}\r\n\r\n`).join('') + '</Maps>'), extra = out.length - xml.length;
  out = out.replace(/^ {4}(?=\t<Coord )/gm, s => { const n = Math.min(4, extra); extra -= n; return s.slice(n); }); // drop leading spaces until the file is as long as the stock one
  return Buffer.from(out, 'latin1');
}
function hudPicture(spec, donor) { // the stock map with the drift course on it. The game shows about 180 m around the car
  const im = ddsRead(stock('Dir/GUI.bff', donor.file)), place = hudPlace(donor.coords), m = place.scale, run = course(spec);
  if (!run) return im;
  const line = run.line.filter((_, i) => i % 3 === 0 || i === run.line.length - 1).map(p => place(p.x, p.z));
  stroke(im, line, 6 * m, accentOf(spec), 0.95);
  for (const p of run.added) if (!/start|finish/i.test(p.group)) disc(im, ...place(p.x, p.z), 1.6 * m, WHITE);
  if (run.lap) { const [x, , z] = run.lap.loop[1].pos; mark(im, place(x, z), 5 * m, WHITE, GREEN); return im; }
  mark(im, line[0], 7 * m, WHITE, GREEN); mark(im, line.at(-1), 7 * m, WHITE, RED);
  return im;
}
const PATCH_README = names => `# Optional: map in the race display for our tracks

Without this, ${names} have no map on screen while driving. Everything else works. Not part of the main install, and **not tried in the game yet**. Made by \`tools/menu-assets.js\`, explained in \`docs/menu-assets.md\`.

Install the mod with its tracks first, and check that they load. Pause OneDrive and stay offline, as in the other tests. The installer neither adds nor removes these files, so undo them by hand.

## Plan A: add one file

1. Close the game. Check that the game folder has no \`Pakfiles/0000\`. If it has, a patch test from \`build/tests/patch-test\` is still there: delete it first.
2. Copy \`Pakfiles\` from here into the game folder and let Windows merge it. You now have \`Pakfiles/0000/patch.bff\`. No stock file is touched.
3. Start the game and drive one of our tracks and one stock track.
4. To undo: close the game and delete the folder \`Pakfiles/0000\`.

Expected: our tracks show the stock circuit with the drift course as an amber line, green dot at the start, red dot at the finish, white dots for cones. The car sits on the line it is driving. Stock tracks look as before.

## Plan B: only if plan A shows no map

It replaces two stock files. They belong together: the second holds a copy of the first one's file table. Never swap only one.

1. Undo plan A.
2. Move \`Pakfiles/${HUD}\` and \`${TOC}\` to a safe place outside the game folder.
3. Copy \`Pakfiles\`, \`TOCFiles\` and \`GUI\` from \`plan-b\` into the game folder.
4. To undo: close the game, put both stock files back and delete the folder \`GUI/Maps\` (the stock game has none).

## What the result means

| You see | Meaning |
|---|---|
| Map with the course on our tracks | Works. \`patch.bff\` can also carry other changed files |
| No map with A, map with B | The game does not take this file from a patch archive |
| No map with A or B | The track name in the list does not match. Note whether stock tracks still have their map |
| Map, but the car is beside the road | The four \`Coord\` lines are wrong |
| Crash or hang, at start or while loading a track | Undo, and note at which screen |
| Any change in stock tracks or menus | Undo, and note what |
`;
function buildPatch(root, tracks) {
  const out = path.join(root, 'build/patch'), base = hudStock(tracks), list = hudList(base, tracks);
  const pictures = tracks.map((t, i) => { const im = hudPicture(t, base.donors[i]); return { name: hudFile(t), time: TIME, data: ddsWrite(im, { dxt5: true }) }; });
  for (const d of ['Pakfiles', 'plan-b', 'preview']) fs.rmSync(path.join(out, d), { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
  const save = (rel, data, write = fs.writeFileSync) => { const f = path.join(out, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); write(f, data); };
  save('Pakfiles/0000/patch.bff', packBff([{ name: HUD_XML, time: TIME, data: list }, ...pictures], { name: 'patch' }), writeArchive);
  const p = pack(HUD); // plan B: the whole stock archive again with the one file changed, in stock order
  const whole = packBff(p.entries.map(e => ({ name: e.name, time: TIME, data: e.name === HUD_XML ? list : p.read(e) })), { name: path.parse(HUD).name, compress: 'oodle', keepOrder: true });
  save('plan-b/Pakfiles/' + HUD, whole, writeArchive);
  save('plan-b/' + TOC, tocFor(whole));
  for (const f of pictures) { save('plan-b/GUI/Maps/' + f.name.split('\\').pop(), f.data); preview(ddsRead(f.data), path.join(out, 'preview', f.name.split('\\').pop().replace('.dds', '.png')), 1); }
  save('README.md', PATCH_README(tracks.map(t => t.name).join(' and ')));
  console.log(`made  build/patch: ${tracks.length} maps for the race display, optional`);
}
function checkPatch(root, tracks) { // reads both archives back and drives the course over the stock picture
  const out = path.join(root, 'build/patch'), base = hudStock(tracks), bad = [], squash = t => t.replace(/\s+/g, ' '), without = (xml, names) => hudEntries(xml).filter(e => names.includes(e.name)).reduce((t, e) => t.replace(e.body, ''), xml);
  const names = tracks.map(t => t.name.toLowerCase()), fresh = tracks.map((t, i) => ddsWrite(hudPicture(t, base.donors[i]), { dxt5: true })), open = rel => { const f = path.join(out, rel); if (!fs.existsSync(f)) { bad.push(`build/patch/${rel}: missing`); return null; } const p = bff.open(f), m = new Map(p.entries.map(e => [e.name, p.read(e)])); p.close(); return m; };
  for (const rel of ['Pakfiles/0000/patch.bff', 'plan-b/Pakfiles/' + HUD]) {
    const files = open(rel), list = files && files.get(HUD_XML); if (!files) continue;
    if (!list) { bad.push(`${rel}: no ${HUD_XML}`); continue; }
    const xml = list.toString('latin1');
    if (squash(without(xml, names)) !== squash(base.xml)) bad.push(`${rel}: the stock entries were changed`);
    if (list.length !== base.xml.length) bad.push(`${rel}: the list is not as long as the stock one`);
    tracks.forEach((t, i) => {
      const e = hudEntries(xml).find(q => q.name === names[i]), file = path.join(out, 'plan-b/GUI/Maps', hudFile(t).split('\\').pop());
      if (!e || e.file !== hudFile(t) || e.coords.length !== 4 || String(e.coords) !== String(base.donors[i].coords)) return bad.push(`${rel}: entry for ${t.name} missing or wrong`);
      const pic = rel.startsWith('plan-b') ? fs.existsSync(file) && fs.readFileSync(file) : files.get(e.file);
      if (!pic || !pic.equals(fresh[i])) bad.push(`${rel}: picture for ${t.name} missing or out of date, run the build again`);
    });
  }
  const [archive, toc] = ['Pakfiles/' + HUD, TOC].map(f => path.join(out, 'plan-b', f));
  if (fs.existsSync(archive) && !(fs.existsSync(toc) && fs.readFileSync(toc).equals(tocFor(fs.readFileSync(archive))))) bad.push(`plan-b/${TOC}: missing, or does not fit plan-b/Pakfiles/${HUD}`);
  tracks.forEach((t, i) => {
    const run = course(t); if (!run) return;
    const im = ddsRead(stock('Dir/GUI.bff', base.donors[i].file)), place = hudPlace(base.donors[i].coords);
    if (run.lap) return console.log(`${t.name}: a lot beside the road of the stock map, ${(1 / place.scale).toFixed(2)} m per pixel`);
    const on = run.line.filter(p => { const [x, y] = place(p.x, p.z).map(Math.floor); return x >= 0 && y >= 0 && x < im.w && y < im.h && im.d[(y * im.w + x) * 4 + 3] > 110; }).length / run.line.length;
    console.log(`${t.name}: ${(on * 100).toFixed(1)}% of the drift line lies on the road of the stock map, ${(1 / place.scale).toFixed(2)} m per pixel`);
  });
  return bad;
}

// what: 'cars', 'tracks' or undefined for both
function plan(root, what) {
  const cars = what === 'tracks' ? [] : specs(path.join(root, 'cars'), 'id'), tracks = what === 'cars' ? [] : specs(path.join(root, 'tracks'), 'name'), built = ['cars', 'tracks'].flatMap(p => walk(path.join(root, 'build', p))).map(f => f.replace(/\\/g, '/'));
  if (!cars.length && !tracks.length) throw new Error(`no ${what || 'cars or tracks'} described in ${root}`);
  const copies = new Set(built.map(f => f.toLowerCase()).map(f => f.slice(f.lastIndexOf('/gui/') + 1)));
  const byFile = new Map();
  for (const n of [...cars.flatMap(c => needsOfCar(c, built, root)), ...tracks.flatMap(needsOfTrack)]) if (!byFile.has(n.file.toLowerCase())) byFile.set(n.file.toLowerCase(), n);
  return { cars, tracks, needs: [...byFile.values()].map(n => ({ ...n, alsoBuilt: copies.has(n.file.toLowerCase()) })) };
}

function preview(im, file, k = Math.max(1, Math.ceil(im.w / 512))) { // PNG on grey, at most 512 wide
  const w = Math.floor(im.w / k), h = Math.floor(im.h / k), rgb = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = (y * k * im.w + x * k) * 4, a = im.d[q + 3] / 255; for (let c = 0; c < 3; c++) rgb[(y * w + x) * 3 + c] = clamp(im.d[q + c] * a + 110 * (1 - a)); }
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, png(w, h, rgb));
}

function build(root, what) {
  const out = path.join(root, 'build/menu'), { cars, tracks, needs } = plan(root, what);
  const made = needs.map(n => ({ n, data: ddsWrite(n.draw(), n.like) })); // all of it first: a bad picture must not cost the old ones
  for (const d of what ? [what] : ['cars', 'tracks', 'preview']) fs.rmSync(path.join(out, d), { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
  if (what && fs.existsSync(path.join(out, 'preview'))) for (const f of fs.readdirSync(path.join(out, 'preview'))) if (/^track/.test(f) === (what === 'tracks')) fs.rmSync(path.join(out, 'preview', f));
  const done = new Map(); // folder, format and origin -> file names
  for (const { n, data } of made) {
    const im = ddsRead(data), dest = path.join(out, n.part, n.file);
    fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, data);
    preview(im, path.join(out, 'preview', path.basename(path.dirname(n.file)) + '__' + path.basename(n.file).replace('.dds', '.png')));
    const key = `${path.dirname(n.file)}  ${im.w}x${im.h} ${n.like.dxt5 ? 'DXT5' : 'BGRA'}, ${data.length} bytes each, ${n.how}`;
    done.set(key, [...(done.get(key) || []), path.basename(n.file)]);
  }
  for (const [key, names] of done) console.log(`made  ${names.length} x ${key}: ${names.length > 1 ? names[0] + ' ... ' + names.at(-1) : names[0]}`);
  const twice = needs.filter(n => n.alsoBuilt).length;
  console.log(`${cars.length} cars, ${tracks.length} tracks, ${needs.length} images.${twice ? ` ${twice} of them also exist in build/cars or build/tracks as plain copies: the ones in build/menu are meant to win.` : ''}`);
  if (tracks.length) buildPatch(root, tracks);
}

// Every needed image must exist, have the right size and format, show the course and the render as they are now, and not share
// a path with a stock file. No other files may be there, because the installer takes all it finds.
function check(root) {
  const { tracks, needs } = plan(root), bad = tracks.length ? checkPatch(root, tracks) : [], wanted = new Set(needs.map(n => `${n.part}/${n.file}`.toLowerCase())), names = new Set(['GUIVEHICLEIMAGES.bff', 'GUITRACKLOGOS.bff', 'GUITRACKMAPS.bff', 'GUITRACKPHOTOS.bff', 'GUIMANUFACTURERLOGOS.bff', 'guiloadingtextures.bff'].flatMap(p => [...pack(p).files.keys()]));
  for (const n of needs) {
    if (names.has(n.file.toLowerCase().replace(/\//g, '\\'))) bad.push(`${n.file}: a stock archive already holds this name, so a loose file would be ignored`);
    const f = path.join(root, 'build/menu', n.part, n.file);
    if (!fs.existsSync(f)) { bad.push(`${n.file}: missing`); continue; }
    const b = fs.readFileSync(f), { w, h, mips, dxt5 } = n.like;
    if (ddsSize(n.like) !== b.length || !b.subarray(0, 128).equals(ddsHeader(w, h, mips, dxt5))) bad.push(`${n.file}: damaged, or not ${w}x${h} ${dxt5 ? 'DXT5' : 'BGRA'} with ${mips} mip level(s)`);
    else if (!b.equals(ddsWrite(n.draw(), n.like))) bad.push(`${n.file}: out of date, run the build again`);
  }
  const top = path.join(root, 'build/menu');
  for (const f of ['cars', 'tracks'].flatMap(p => walk(path.join(top, p))).map(f => path.relative(top, f).replace(/\\/g, '/'))) if (!wanted.has(f.toLowerCase())) bad.push(`${f}: belongs to no car or track, run the build again`);
  console.log(bad.length ? bad.join('\n') : `all ${needs.length} images${tracks.length ? ' and build/patch' : ''} are in place`);
  if (bad.length) process.exitCode = 1;
}

module.exports = { ddsRead, ddsWrite, ddsInfo, ddsSize, ddsHeader, pngRead, liveries, stock, pack, plan, blank, text };

if (require.main === module) {
  const args = process.argv.slice(2), at = args.indexOf('--root'), root = at < 0 ? MOD : args.splice(at, 2)[1], run = { build, check, cars: r => build(r, 'cars'), tracks: r => build(r, 'tracks') }[args[0] || 'build'];
  try {
    if (!run || !root || args.length > 1) throw new Error('usage: menu-assets.js [build|cars|tracks|check] [--root <folder>]');
    run(path.resolve(root));
  } catch (e) { console.error('ERROR: ' + e.message); process.exitCode = 1; }
}
