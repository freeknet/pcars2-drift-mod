// Makes the menu images that new cars and tracks need. See docs/menu-assets.md.
//   node --no-warnings --experimental-ffi tools/menu-assets.js [build|check] [--root <folder with cars/, tracks/, build/>]
// Reads cars/*.json and tracks/*.json. Writes build/menu/cars/GUI/... and build/menu/tracks/GUI/... (laid out like
// the game folder) and PNG previews in build/menu/preview/. Never writes anywhere else.
'use strict';
const fs = require('fs'), path = require('path');
const bff = require('./bff.js'), { png } = require('./render.js'), T = require('./track-lib.js');

const MOD = path.resolve(__dirname, '..'), GAME = path.resolve(MOD, '..');
const WHITE = [255, 255, 255], DARK = [16, 18, 22], AMBER = [255, 150, 20];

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

// ---- pictures ----
const accentOf = o => (o.menu && o.menu.accent) || o.accent || AMBER;

// Donor's car picture with a small DRIFT badge. An optional "menu": { "tint": [r, g, b], "strength": 0..1 } recolours it.
function carImage(donor, spec) {
  const im = ddsRead(donor), { tint, strength = 0.5 } = spec.menu || {}, s = im.h / 320;
  if (tint) for (let i = 0; i < im.d.length; i += 4) {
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

// circuit = the stock lap, route = the drift course on it (may be missing)
function trackLogo({ circuit, route }, accent) {
  const im = blank(256, 256), [line] = fit([route || circuit], 54, 44, 148, 108);
  disc(im, 128, 128, 126, accent); disc(im, 128, 128, 120, DARK);
  stroke(im, line, 5, WHITE);
  label(im, 'DRIFT', 128, 190, 34, 130, accent);
  return im;
}
function trackMap({ circuit, route }, accent) {
  const im = blank(1024, 512), [lap, run] = fit(route ? [circuit, route] : [circuit], 60, 50, 904, 412);
  stroke(im, lap, 15, DARK, 0.8); stroke(im, lap, 7, run ? [190, 192, 198] : WHITE);
  if (run) { stroke(im, run, 19, DARK, 0.9); stroke(im, run, 12, accent); }
  mark(im, (run || lap)[0], 14, WHITE, DARK);
  return im;
}
function trackMap3d({ circuit, route }, accent) {
  const im = blank(1024, 512), [lap, run] = fit(route ? [circuit, route] : [circuit], 70, 60, 884, 370, 0.5, 1);
  for (let d = 36; d > 0; d -= 3) stroke(im, lap.map(q => [q[0], q[1] + d]), 9, [86 - d, 89 - d, 100 - d]); // the wall below the road
  stroke(im, lap, 9, run ? [190, 192, 198] : accent);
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
function needsOfCar(spec, built) {
  const donor = definition(`vehicles/${spec.donor}/${spec.donor}.crd`), out = [], base = `gui/vehicleimages/vehicleimages_${spec.donor}/${spec.donor}_livery_`;
  const own = built.find(f => path.basename(f).toLowerCase() === spec.id.toLowerCase() + '.rcf'); // the new car's livery list, if it is built already
  const ids = liveries(own ? fs.readFileSync(own) : stock('Vehicles/vehiclespersistent.bff', `vehicles/${spec.donor}/${donor['Vehicle Properties']}.rcf`));
  if (!ids.length) throw new Error(`${spec.id}: no livery list found for donor ${spec.donor}`);
  for (const n of ids) {
    const src = stock('GUIVEHICLEIMAGES.bff', `${base}${n}.dds`) || ids.map(i => stock('GUIVEHICLEIMAGES.bff', `${base}${i}.dds`)).find(Boolean);
    if (!src) throw new Error(`${spec.id}: donor ${spec.donor} has no picture`);
    out.push({ part: 'cars', file: `GUI/VehicleImages/VehicleImages_${spec.id}/${spec.id}_livery_${n}.dds`, how: `picture of ${spec.donor} with badge`, like: ddsInfo(src), draw: () => carImage(src, spec) });
  }
  const maker = compact(spec.manufacturer || donor.VehicleManufacturer), cls = compact(spec.vehicleClass || donor['Vehicle Class']), accent = accentOf(spec);
  if (!stock('GUIMANUFACTURERLOGOS.bff', `gui/manufacturerlogos/${maker}.dds`)) out.push({ part: 'cars', file: `GUI/manufacturerlogos/${maker}.dds`, how: 'drawn', like: bgra(200, 200), draw: () => wordLogo(maker, 200, 200, accent) });
  if (!stock('guiloadingtextures.bff', `gui/vehicleclasslogos/${cls}.dds`)) out.push( // stock classes have both logos. Do not look in the game's GUI folder: ours is there once installed
    { part: 'cars', file: `GUI/VehicleClassLogos/${cls}.dds`, how: 'drawn', like: bgra(192, 192), draw: () => wordLogo(cls, 192, 192, accent) },
    { part: 'cars', file: `GUI/VehicleClassLogosHUD/${cls}.dds`, how: 'drawn', like: bgra(42, 21), draw: () => wordLogo(cls, 42, 21, accent) });
  return out;
}
function trackLines(spec) {
  const { wps, main } = T.parseAiw(stock(`TRACKS/${spec.stock}_Physics.bff`, `tracks/_data/aiw/${spec.stock}.aiw`).toString('latin1')), circuit = [];
  for (let i = 0, seen = new Set(); wps[i] && !seen.has(i); i = wps[i].PTRS[1]) { seen.add(i); circuit.push(wps[i].pos); } // file order is not driving order
  if (Math.hypot(circuit[0][0] - circuit.at(-1)[0], circuit[0][2] - circuit.at(-1)[2]) < 40) circuit.push(circuit[0]);
  const size = k => Math.max(...circuit.map(p => p[k])) - Math.min(...circuit.map(p => p[k])), tall = size(2) > size(0);
  const turned = line => tall ? line.map(([x, y, z]) => [z, y, -x]) : line; // a quarter turn, so that the long side lies across the picture
  if (!spec.line) return { circuit: turned(circuit) };
  const points = spec.line.flatMap(p => Array.isArray(p) ? [p] : main.slice(p.wps[0], p.wps[1] + 1).map(w => [w.pos[0], w.pos[2]])); // as in track-course.js, without the metre or two of sideways shift
  const height = (x, z) => circuit.reduce((b, p) => { const d = (p[0] - x) ** 2 + (p[2] - z) ** 2; return d < b[0] ? [d, p[1]] : b; }, [Infinity, 0])[1];
  return { circuit: turned(circuit), route: turned(T.curve(points, 5).map(([x, z]) => [x, height(x, z), z])) };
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

function plan(root) {
  const cars = specs(path.join(root, 'cars'), 'id'), tracks = specs(path.join(root, 'tracks'), 'name'), built = ['cars', 'tracks'].flatMap(p => walk(path.join(root, 'build', p))).map(f => f.replace(/\\/g, '/'));
  if (!cars.length && !tracks.length) throw new Error(`no cars/*.json or tracks/*.json in ${root}`);
  const copies = new Set(built.map(f => f.toLowerCase()).map(f => f.slice(f.lastIndexOf('/gui/') + 1)));
  const byFile = new Map();
  for (const n of [...cars.flatMap(c => needsOfCar(c, built)), ...tracks.flatMap(needsOfTrack)]) if (!byFile.has(n.file.toLowerCase())) byFile.set(n.file.toLowerCase(), n);
  return { cars, tracks, needs: [...byFile.values()].map(n => ({ ...n, alsoBuilt: copies.has(n.file.toLowerCase()) })) };
}

function preview(im, file) { // PNG on grey, at most 512 wide
  const k = Math.max(1, Math.ceil(im.w / 512)), w = Math.floor(im.w / k), h = Math.floor(im.h / k), rgb = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = (y * k * im.w + x * k) * 4, a = im.d[q + 3] / 255; for (let c = 0; c < 3; c++) rgb[(y * w + x) * 3 + c] = clamp(im.d[q + c] * a + 110 * (1 - a)); }
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, png(w, h, rgb));
}

function build(root) {
  const out = path.join(root, 'build/menu'), { cars, tracks, needs } = plan(root);
  for (const d of ['cars', 'tracks', 'preview']) fs.rmSync(path.join(out, d), { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
  const done = new Map(); // folder, format and origin -> file names
  for (const n of needs) {
    const im = n.draw(), dest = path.join(out, n.part, n.file), data = ddsWrite(im, n.like);
    fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, data);
    preview(ddsRead(data), path.join(out, 'preview', path.basename(path.dirname(n.file)) + '__' + path.basename(n.file).replace('.dds', '.png')));
    const key = `${path.dirname(n.file)}  ${im.w}x${im.h} ${n.like.dxt5 ? 'DXT5' : 'BGRA'}, ${data.length} bytes each, ${n.how}`;
    done.set(key, [...(done.get(key) || []), path.basename(n.file)]);
  }
  for (const [key, names] of done) console.log(`made  ${names.length} x ${key}: ${names.length > 1 ? names[0] + ' ... ' + names.at(-1) : names[0]}`);
  const twice = needs.filter(n => n.alsoBuilt).length;
  console.log(`${cars.length} cars, ${tracks.length} tracks, ${needs.length} images.${twice ? ` ${twice} of them also exist in build/cars or build/tracks as plain copies: the ones in build/menu are meant to win.` : ''}`);
}

// Every needed image must exist, have the right size and format, and not share a path with a stock file. No other files may
// be there, because the installer takes all it finds.
function check(root) {
  const { needs } = plan(root), bad = [], wanted = new Set(needs.map(n => `${n.part}/${n.file}`.toLowerCase())), names = new Set(['GUIVEHICLEIMAGES.bff', 'GUITRACKLOGOS.bff', 'GUITRACKMAPS.bff', 'GUITRACKPHOTOS.bff', 'GUIMANUFACTURERLOGOS.bff', 'guiloadingtextures.bff'].flatMap(p => [...pack(p).files.keys()]));
  for (const n of needs) {
    if (names.has(n.file.toLowerCase().replace(/\//g, '\\'))) bad.push(`${n.file}: a stock archive already holds this name, so a loose file would be ignored`);
    const f = path.join(root, 'build/menu', n.part, n.file);
    if (!fs.existsSync(f)) { bad.push(`${n.file}: missing`); continue; }
    const b = fs.readFileSync(f), { w, h, mips, dxt5 } = n.like;
    if (ddsSize(n.like) !== b.length || !b.subarray(0, 128).equals(ddsHeader(w, h, mips, dxt5))) bad.push(`${n.file}: damaged, or not ${w}x${h} ${dxt5 ? 'DXT5' : 'BGRA'} with ${mips} mip level(s)`);
  }
  const top = path.join(root, 'build/menu');
  for (const f of ['cars', 'tracks'].flatMap(p => walk(path.join(top, p))).map(f => path.relative(top, f).replace(/\\/g, '/'))) if (!wanted.has(f.toLowerCase())) bad.push(`${f}: belongs to no car or track, run the build again`);
  console.log(bad.length ? bad.join('\n') : `all ${needs.length} images are in place`);
  if (bad.length) process.exitCode = 1;
}

module.exports = { ddsRead, ddsWrite, ddsInfo, ddsSize, ddsHeader, liveries, stock, pack, plan, blank, text };

if (require.main === module) {
  const args = process.argv.slice(2), at = args.indexOf('--root'), root = at < 0 ? MOD : args.splice(at, 2)[1], run = { build, check }[args[0] || 'build'];
  try {
    if (!run || !root || args.length > 1) throw new Error('usage: menu-assets.js [build|check] [--root <folder>]');
    run(path.resolve(root));
  } catch (e) { console.error('ERROR: ' + e.message); process.exitCode = 1; }
}
