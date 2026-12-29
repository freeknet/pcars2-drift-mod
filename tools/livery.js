// Makes the drift liveries of the F40 from kit/f40/livery/ and puts them, by game path, into build/livery/files/.
//   node --no-warnings --experimental-ffi tools/livery.js            build, check, and redraw the pictures (about 4 minutes)
//   node --no-warnings --experimental-ffi tools/livery.js --no-pictures   textures, lists and checks only
//   node --no-warnings --experimental-ffi tools/livery.js check      test what is in build/livery
// Reads extracted/Ferrari_F40_LM and the stock archives, never writes outside build/livery and kit/f40/livery/preview.
// How it works and how to merge it: kit/f40/livery/README.md. From code: forCar('Drift_F40') -> { files, list }.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { createHash } = require('crypto');
const MOD = path.join(__dirname, '..'), HOME = path.join(MOD, 'kit', 'f40', 'livery'), OUT = path.join(MOD, 'build', 'livery'), PREVIEW = path.join(HOME, 'preview');
const { LIVERIES, draw } = require('../kit/f40/livery/designs.js'), S = require('../kit/f40/livery/sheet.js'), D = require('../kit/f40/livery/draw.js'), bmt = require('../kit/f40/wheel-material/bmt.js');
const CAR = 'Drift_F40', FOLDER = 'vehicles/Ferrari_F40_LM/', TEX = 'vehicles/textures/liveries/', DONOR = path.join(MOD, 'extracted', 'Ferrari_F40_LM', 'vehicles', 'ferrari_f40_lm', 'ferrari_f40_lm');
const sha = b => createHash('sha256').update(b).digest('hex'), clamp = v => Math.max(0, Math.min(255, Math.round(v)));

// ---- images: { w, h, d } with RGBA bytes -------------------------------------------------------------------------------
// alpha: a layer of the drawing to put into alpha, and what its values are multiplied with.
const toImage = (im, alpha, by = 1) => { const d = Buffer.alloc(im.w * im.h * 4); for (let i = 0; i < im.w * im.h; i++) { for (let k = 0; k < 3; k++) d[4 * i + k] = clamp(im.rgb[3 * i + k]); d[4 * i + 3] = alpha ? clamp(alpha[i] * by) : 255; } return { w: im.w, h: im.h, d }; };
// Next smaller mip level. Colours are averaged as light, so thin bright lines keep their brightness.
const LIGHT = Float64Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2);
function half(im, light = true) {
  const w = Math.max(1, im.w >> 1), h = Math.max(1, im.h >> 1), d = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 4; k++) {
    let s = 0; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const v = im.d[4 * (Math.min(im.h - 1, 2 * y + b) * im.w + Math.min(im.w - 1, 2 * x + a)) + k]; s += light && k < 3 ? LIGHT[v] : v; }
    d[4 * (y * w + x) + k] = light && k < 3 ? clamp((s / 4) ** (1 / 2.2) * 255) : clamp(s / 4);
  }
  return { w, h, d };
}
function png(im) {
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeUInt32BE(zlib.crc32(b), b.length + 4); return o; };
  const n = im.d.some((v, i) => i % 4 === 3 && v < 255) ? 4 : 3, row = im.w * n, raw = Buffer.alloc((row + 1) * im.h), head = Buffer.alloc(13);
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) for (let k = 0; k < n; k++) raw[y * (row + 1) + 1 + x * n + k] = im.d[4 * (y * im.w + x) + k];
  head.writeUInt32BE(im.w, 0); head.writeUInt32BE(im.h, 4); head[8] = 8; head[9] = n === 4 ? 6 : 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---- DDS: DXT1 and DXT5 with the header stock uses -----------------------------------------------------------------------
function header(w, h, mips, dxt5) {
  const b = Buffer.alloc(128), u = (i, v) => b.writeUInt32LE(v, i * 4); b.write('DDS ', 'latin1');
  u(1, 124); u(2, mips > 1 ? 0xa1007 : 0x81007); u(3, h); u(4, w); u(5, w * h / (dxt5 ? 1 : 2)); u(6, dxt5 && mips > 1 ? 1 : 0); u(7, mips > 1 ? mips : 0); u(19, 32); u(20, 4); b.write(dxt5 ? 'DXT5' : 'DXT1', 84, 'latin1'); u(27, mips > 1 ? 0x401008 : 0x1000);
  return b;
}
const step = (v, top) => Math.round(Math.max(0, Math.min(255, v)) / 255 * top), to565 = c => step(c[0], 31) << 11 | step(c[1], 63) << 5 | step(c[2], 31), from565 = v => [(v >> 11) * 255 / 31, (v >> 5 & 63) * 255 / 63, (v & 31) * 255 / 31];
// The two best end colours for one flat colour: c0 and c1 and the 2:1 mix between them, for 5 and 6 bits.
const flat = [31, 63].map(top => Array.from({ length: 256 }, (_, v) => { let best = [1e9, 0, 0]; for (let a = 0; a <= top; a++) for (let b = Math.max(0, a - 3); b <= Math.min(top, a + 3); b++) { const e = Math.abs((2 * a + b) * 255 / top / 3 - v) + Math.abs(a - b) * .03; if (e < best[0]) best = [e, a, b]; } return best; }));
function colourBlock(px, out, p) { // px: 16 x RGBA in a flat array
  const mean = [0, 0, 0]; let same = true; for (let i = 0; i < 16; i++) for (let k = 0; k < 3; k++) { mean[k] += px[4 * i + k] / 16; if (px[4 * i + k] !== px[k]) same = false; }
  if (same) {
    const [r, g, b] = [flat[0][px[0]], flat[1][px[1]], flat[0][px[2]]]; let c0 = r[1] << 11 | g[1] << 5 | b[1], c1 = r[2] << 11 | g[2] << 5 | b[2], ix = 0xaaaaaaaa;
    if (c0 < c1) { [c0, c1] = [c1, c0]; ix = 0xffffffff; } if (c0 === c1) ix = 0; // equal ends switch DXT1 to three colours; index 0 is still right
    out.writeUInt16LE(c0, p); out.writeUInt16LE(c1, p + 2); out.writeUInt32LE(ix, p + 4); return;
  }
  const cov = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < 16; i++) { const [r, g, b] = [0, 1, 2].map(k => px[4 * i + k] - mean[k]); cov[0] += r * r; cov[1] += r * g; cov[2] += r * b; cov[3] += g * g; cov[4] += g * b; cov[5] += b * b; }
  let v = [1, 1, 1]; for (let i = 0; i < 8; i++) { v = [cov[0] * v[0] + cov[1] * v[1] + cov[2] * v[2], cov[1] * v[0] + cov[3] * v[1] + cov[4] * v[2], cov[2] * v[0] + cov[4] * v[1] + cov[5] * v[2]]; const l = Math.max(...v.map(Math.abs)) || 1; v = v.map(q => q / l); if (v.every(q => !q)) v = [cov[0], cov[3], cov[5]].map(Math.sqrt); }
  const l2 = v[0] ** 2 + v[1] ** 2 + v[2] ** 2 || 1; let lo = 1e9, hi = -1e9; for (let i = 0; i < 16; i++) { const t = [0, 1, 2].reduce((s, k) => s + (px[4 * i + k] - mean[k]) * v[k], 0) / l2; lo = Math.min(lo, t); hi = Math.max(hi, t); }
  let ends = [hi, lo].map(t => mean.map((m, k) => m + v[k] * t)), best = null;
  for (let pass = 0; pass < 3; pass++) {
    let [c0, c1] = ends.map(to565); if (c0 < c1) [c0, c1] = [c1, c0]; if (c0 === c1) c1 ? c1-- : c0++; // four colours only
    const A = from565(c0), B = from565(c1), pal = [A, B, A.map((q, k) => (2 * q + B[k]) / 3), A.map((q, k) => (q + 2 * B[k]) / 3)]; let ix = 0, err = 0; const W = [1, 0, 2 / 3, 1 / 3], n = [0, 0, 0], a = [0, 0, 0], b = [0, 0, 0];
    for (let i = 0; i < 16; i++) { let e = 1e9, j = 0; for (let q = 0; q < 4; q++) { const d = (px[4 * i] - pal[q][0]) ** 2 * .9 + (px[4 * i + 1] - pal[q][1]) ** 2 * 1.4 + (px[4 * i + 2] - pal[q][2]) ** 2 * .7; if (d < e) { e = d; j = q; } } err += e; ix = (ix | j << 2 * i) >>> 0; const w = W[j]; n[0] += w * w; n[1] += w * (1 - w); n[2] += (1 - w) ** 2; for (let k = 0; k < 3; k++) { a[k] += w * px[4 * i + k]; b[k] += (1 - w) * px[4 * i + k]; } }
    if (!best || err < best.err) best = { err, c0, c1, ix }; const det = n[0] * n[2] - n[1] * n[1]; if (Math.abs(det) < 1e-6) break;
    ends = [a.map((q, k) => (q * n[2] - b[k] * n[1]) / det), b.map((q, k) => (q * n[0] - a[k] * n[1]) / det)]; // best ends for these choices
  }
  out.writeUInt16LE(best.c0, p); out.writeUInt16LE(best.c1, p + 2); out.writeUInt32LE(best.ix, p + 4);
}
function alphaBlock(px, out, p) {
  let hi = 0, lo = 255; for (let i = 0; i < 16; i++) { hi = Math.max(hi, px[4 * i + 3]); lo = Math.min(lo, px[4 * i + 3]); }
  out[p] = hi; out[p + 1] = lo; let bits = 0n; if (hi > lo) for (let i = 0; i < 16; i++) { const s = Math.round((hi - px[4 * i + 3]) / (hi - lo) * 7); bits |= BigInt(s === 0 ? 0 : s === 7 ? 1 : s + 1) << BigInt(3 * i); }
  for (let i = 0; i < 6; i++) out[p + 2 + i] = Number(bits >> BigInt(8 * i) & 255n);
}
function dds(im, { mips = 1, dxt5 = false, light = true } = {}) {
  const out = [header(im.w, im.h, mips, dxt5)], size = dxt5 ? 16 : 8;
  for (let m = 0; m < mips; m++) {
    if (m) im = half(im, light); const cols = Math.ceil(im.w / 4), rows = Math.ceil(im.h / 4), b = Buffer.alloc(cols * rows * size), px = new Uint8Array(64);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      for (let i = 0; i < 16; i++) { const q = 4 * (Math.min(im.h - 1, 4 * y + (i >> 2)) * im.w + Math.min(im.w - 1, 4 * x + (i & 3))); for (let k = 0; k < 4; k++) px[4 * i + k] = im.d[q + k]; }
      const p = (y * cols + x) * size; if (dxt5) alphaBlock(px, b, p); colourBlock(px, b, p + size - 8);
    }
    out.push(b);
  }
  return Buffer.concat(out);
}
// Reads one mip level back. Used by the checks.
function undds(b, level = 0) {
  let h = b.readUInt32LE(12), w = b.readUInt32LE(16), p = 128; const dxt5 = b.toString('latin1', 84, 88) === 'DXT5', size = dxt5 ? 16 : 8;
  for (let m = 0; m < level; m++) { p += Math.ceil(w / 4) * Math.ceil(h / 4) * size; w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); }
  const d = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4, p += size) {
    const q = p + size - 8, c0 = b.readUInt16LE(q), c1 = b.readUInt16LE(q + 2), ix = b.readUInt32LE(q + 4), A = from565(c0), B = from565(c1), mix = (a, n) => A.map((v, k) => (v * a + B[k] * (n - a)) / n), pal = dxt5 || c0 > c1 ? [A, B, mix(2, 3), mix(1, 3)] : [A, B, mix(1, 2), [0, 0, 0]];
    const a0 = b[p], a1 = b[p + 1], al = a0 > a1 ? [a0, a1, ...[6, 5, 4, 3, 2, 1].map(i => (i * a0 + (7 - i) * a1) / 7)] : [a0, a1, ...[4, 3, 2, 1].map(i => (i * a0 + (5 - i) * a1) / 5), 0, 255], bits = dxt5 ? b.readUIntLE(p + 2, 6) : 0;
    for (let i = 0; i < 16; i++) { const X = x + (i & 3), Y = y + (i >> 2); if (X >= w || Y >= h) continue; const o = 4 * (Y * w + X), c = pal[ix >>> 2 * i & 3]; for (let k = 0; k < 3; k++) d[o + k] = clamp(c[k]); d[o + 3] = dxt5 ? clamp(al[Math.floor(bits / 2 ** (3 * i)) % 8]) : 255; }
  }
  return { w, h, d };
}

// ---- the textures of one livery ----------------------------------------------------------------------------------------
// Strip across the windscreen as the driver sees it: mirrored, dim, a little see-through. Values as on the stock ones. The two grey
// patches in the corner belong to other parts of the windscreen and are the same on all seven stock files.
function banner(l) {
  const im = D.canvas(1024, 128, l.strip.ground.map(v => v * .42 + 4), 245), rings = D.place(D.word(l.strip.text), [0, 0], 62 * (l.strip.size || .085) / .085).map(r => r.map(([x, y]) => [512 - x * 1.34, 53 - y]));
  D.fill(im, rings, l.strip.ink.map(v => v * .42 + 4), { gloss: 255 }); const box = (a, b) => [[a, 106], [b, 106], [b, 128], [a, 128]];
  D.fill(im, [box(0, 28)], [43, 45, 46], { gloss: 23 }); D.fill(im, [box(30, 57)], [85, 86, 87], { gloss: 130 });
  return toImage(im, im.gloss);
}
// Gloss sheet: RGB is the strength of reflections, alpha how sharp they are. Ends of the scale = stock common_paint_matte_spec and common_paint_spec.
// No real paint is one single number, so the sharpness wanders in soft patches, from half a metre down to a hand wide, with a trace of grain. WANDER: how far, as a
// share of the value, and the least step, because a tenth of the matt 15 would be nothing. Shiny paint stays between about 228 and 255, much as on stock cars (235 to 255).
const WANDER = { share: .10, least: 8 }, swing = g => Math.max(WANDER.least, g * WANDER.share);
const dice = (x, y, n) => { let h = Math.imul(x + 71 * n, 0x27d4eb2d) ^ Math.imul(y + 31 * n, 0x165667b1); h = Math.imul(h ^ h >>> 15, 0x85ebca6b); h = Math.imul(h ^ h >>> 13, 0xc2b2ae35); return ((h ^ h >>> 16) >>> 0) / 2 ** 32; };
const soft = (x, y, n) => { const X = Math.floor(x), Y = Math.floor(y), ease = t => t * t * (3 - 2 * t), u = ease(x - X), v = ease(y - Y), a = dice(X, Y, n), b = dice(X, Y + 1, n); return (a + (dice(X + 1, Y, n) - a) * u) * (1 - v) + (b + (dice(X + 1, Y + 1, n) - b) * u) * v; };
// PATCHES: [metres, share, turn]. Each size is turned another way, or the squares of the grid behind it show.
const PATCHES = [[.5, .5, .5], [.27, .3, 1.3], [.13, .2, 2.2]].map(([size, share, a], n) => [Math.cos(a) / size, Math.sin(a) / size, share, n]), patch = (x, y) => PATCHES.reduce((s, [c, k, share, n]) => s + share * soft(x * c + y * k, y * c - x * k, n), 0);
// Pieces that lie elsewhere on the sheet than on the car take the patch of their neighbour on the car, or the patches would end at a line there.
const home = (x, y) => {
  const turn = q => x < S.MID ? q : S.SIZE - q, a = turn(x), into = ([x0, y0, x1, y1]) => a >= x0 && a < x1 && y >= y0 && y < y1, m = S.MOVED.find(m => into(m.box));
  if (!m && !into(S.ROLL)) return [x, y]; const [u, v] = m ? S.unmoved(m, [a, y]) : S.besideRoll(a); return [turn(u), v];
};
function shine(im) {
  const d = Buffer.alloc(im.w * im.h * 4);
  for (let y = 0, i = 0; y < im.h; y++) for (let x = 0; x < im.w; x++, i++) {
    const [u, v] = home((x + .5) / im.k, (y + .5) / im.k), n = patch(u / 530, v / 335), g = im.gloss[i], s = swing(g); // in metres on the car
    d.fill(clamp(208 + 47 * (g - 15) / 240), 4 * i, 4 * i + 3); d[4 * i + 3] = clamp(Math.min(255, g + s / 2) - s * Math.max(0, Math.min(1, (n - .5) * 1.5 + .5)) - 2 * dice(x, y, 3));
  }
  return { w: im.w, h: im.h, d };
}
// The F40's own paint material has SPECULAR_CONSTANT set: a fixed full shine, so a gloss sheet alone would very likely do nothing. Stock matt
// liveries (BMW 1M 55, Audi A1 55) also swap the paint material for a shared one without that setting. Same three swaps here: outside, moving parts, cockpit view.
// Seen in the game on our matt black car. The other settings are the same in both, so all our liveries do it.
const SHARED = 'vehicles/_generic_materials/livery_generic_effects', ENDS = [['', ''], ['_SKIN', '_autoskin'], ['_CPIT', '_autocpit']], metalOf = l => `${FOLDER}${l.file}_metal`;
const paints = l => ENDS.map(([a, b]) => [`${FOLDER}FERRARI_F40LM_PAINT${a}`, `${l.metal ? metalOf(l) : SHARED}${b}.mtx`]);
// Paint with metal in it needs a material with that colour, so these are copies of a stock one that reads all our pictures, with our name and colour. In it the
// ALPHA OF THE COLOUR PICTURE decides: 0 is open metallic paint, 255 a sticker without metal. All 13 stock liveries we compared have it so (BMW 1M SW 59, 91 % at 0).
const METAL = { archive: 'Audi_R18_2016_Livery.bff', name: 'livery_r18_2016_grey_metallic' };
function metals(l) {
  const bff = require('./bff.js'), p = bff.open(path.join(bff.GAME, 'Pakfiles', 'Vehicles', METAL.archive)), wanted = b => `vehicles\\_generic_materials\\${METAL.name}${b}.bmt`;
  try {
    return ENDS.map(([, b]) => {
      const e = p.entries.find(e => e.name.toLowerCase() === wanted(b)); if (!e) throw new Error(`${METAL.archive} has no ${wanted(b)}`); const stock = p.read(e), to = metalOf(l) + b;
      return { path: to + '.bmt', stock, data: bmt.edit(stock, { strings: { [bmt.view(bmt.parse(stock)).name]: path.posix.basename(to) }, params: { metallicColour: [...l.metal.colour.map(v => v / 255), 1], metallicPower: l.metal.power, raceCarPaint: false } }) };
    });
  } finally { p.close(); }
}

// ---- livery lists (.rcf) -----------------------------------------------------------------------------------------------
// Puts our liveries in the place of the donor's seven. Those are drawn for the stock body: the kit's fenders, sills and canards cut through their
// numbers and words. The game saves the number of the chosen livery and looks it up in the names (0x63EE30). One that is not there becomes the last
// entry, 99 (0x1E0E91, 0x642BBF). So three of ours have the donor's numbers 51 to 53: whoever drove the stock red 51 gets our classic red one.
// Numbers that leave the menu keep a block that shows the same red one, in case something asks for them past the menu. 99, the player's own
// livery, is a plain sheet and stays. Everything else in the text stays byte for byte.
const CUSTOM = 99, OLD = 51, STAND_IN = LIVERIES.find(l => l.id === OLD);
function list(text, hr = false) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n', win = p => p.replaceAll('/', '\\'), fail = m => { throw new Error('livery list: ' + m); }, once = (re, f) => { if ((text.match(new RegExp(re.source, re.flags + 'g')) || []).length !== 1) fail('expected exactly one ' + re); text = text.replace(re, f); };
  if (!STAND_IN || !new RegExp(`<NAME LIVERY="${OLD}"`).test(text)) fail(`number ${OLD} must be one of ours and one of the donor's`);
  once(/(<INPUT NAME="LIVERY" OPTIONS=")(\d+)"/, (_, a) => `${a}${LIVERIES.length}"`); // the count leaves out 99
  once(/(<NAMES INPUT\s*=\s*"LIVERY">)([\s\S]*?)(\s*<\/NAMES>)/, (_, a, old, z) => a + LIVERIES.map(l => `${eol}\t\t<NAME LIVERY="${l.id}" NAME="${l.name}" />`).join('') + (old.match(/\s*<NAME LIVERY="99"[^>]*>/) || fail('no number 99'))[0] + z);
  const swap = (from, to, kind = 'TEXTURE') => `\t\t<REPLACE ${kind}="${win(from)}" NEW${kind}="${win(to)}" />${eol}`, at = text.search(/[ \t]*<CONDITION LIVERY\s*=/); if (at < 0) fail('no livery conditions');
  const swaps = l => paints(l).map(([a, b]) => swap(a, b, 'MATERIAL')).join('') + ['common_paint', ...(l.metal ? ['common_paint_alpha'] : [])].map(t => swap(`vehicles/textures/${t}.dds`, `${TEX}${l.file}${hr ? '_hr' : ''}.dds`)).join('') // the metallic material asks for its picture by the second name
    + swap('vehicles/textures/common_paint_spec.dds', `${TEX}${l.file}_spec.dds`) + swap('vehicles/textures/ferrari_f40lm_banner_diff.dds', `${TEX}${l.file}_banner.dds`);
  const rest = text.slice(at).replace(/([ \t]*<CONDITION LIVERY="(\d+)">\r?\n)([\s\S]*?)([ \t]*<\/CONDITION>\s*)/g, (m, a, n, old, z) => +n === CUSTOM ? m : LIVERIES.some(l => l.id === +n) ? '' : a + swaps(STAND_IN) + z);
  return text.slice(0, at) + LIVERIES.map(l => `\t<CONDITION LIVERY="${l.id}">${eol}${swaps(l)}\t</CONDITION>${eol}${eol}`).join('') + rest;
}

// ---- build ---------------------------------------------------------------------------------------------------------------
const FINE = 2, paintOf = im => toImage(im, im.sticker, 255); // the colour picture of a livery, with the stickers in alpha if its paint has metal
const picture = id => `GUI/VehicleImages/VehicleImages_${CAR}/${CAR}_livery_${id}.dds`;
function build({ pictures = true } = {}) {
  const files = [], out = [], add = (p, data, what) => { out.push([path.join(OUT, 'files', p), data]); files.push({ path: p, action: /\.rcf$/.test(p) ? 'replace' : 'add', what, bytes: data.length, sha256: sha(data) }); }, show = (n, im) => out.push([path.join(PREVIEW, n + '.png'), png(im)]);
  const keep = pictures ? null : LIVERIES.map(l => path.join(OUT, 'files', picture(l.id))).map(f => fs.existsSync(f) ? fs.readFileSync(f) : null); // slow to draw, so keep the old ones
  const view = pictures && require('../kit/f40/livery/view.js'), shots = pictures && Object.entries(view.VIEWS).map(([n, v]) => [n, view.scene(v)]), shot = pictures && view.scene(view.MENU, { ground: false, ss: 3 });
  const base = {}; for (const x of ['.rcf', '_hr.rcf']) { const b = fs.readFileSync(DONOR + x); base[x] = sha(b); add(`${FOLDER}${CAR}${x}`, Buffer.from(list(b.toString('latin1'), x === '_hr.rcf'), 'latin1'), `livery list${x === '_hr.rcf' ? ' for high texture detail' : ''}: our own and the player's`); }
  LIVERIES.forEach((l, n) => {
    const im = draw(l), dxt5 = !!l.metal; // the large picture is drawn anew with twice the pixels, not enlarged
    add(`${TEX}${l.file}.dds`, dds(half(paintOf(im)), { mips: 11, dxt5 }), 'paint, 1024'); add(`${TEX}${l.file}_hr.dds`, dds(paintOf(draw(l, FINE)), { mips: 13, dxt5 }), 'paint, 4096'); add(`${TEX}${l.file}_banner.dds`, dds(banner(l), { dxt5: true }), 'windscreen strip from inside');
    add(`${TEX}${l.file}_spec.dds`, dds(shine(im), { mips: 12, dxt5: true, light: false }), 'gloss, 2048');
    if (l.metal) for (const m of metals(l)) add(m.path, m.data, 'paint material with metal, a stock one with our colour');
    show(`sheet-${l.id}`, half(toImage(im)));
    if (pictures) {
      for (const [v, s] of shots) show(`${v}-${l.id}`, view.paint(s, im));
      const menu = view.paint(shot, im); show(`menu_${l.id}`, menu); add(picture(l.id), dds(menu, { mips: 11, dxt5: true }), 'menu picture, drawn from our own 3D preview');
    } else if (keep[n]) add(picture(l.id), keep[n], 'menu picture, drawn from our own 3D preview');
  });
  const manifest = { note: 'Written by tools/livery.js. Paths are relative to build/livery/files and to the game folder. How to merge: kit/f40/livery/README.md', car: CAR, donor: 'Ferrari_F40_LM', liveries: LIVERIES.map(l => ({ number: l.id, name: l.name, menuPicture: `kit/f40/livery/preview/menu_${l.id}.png` })), madeFrom: Object.fromEntries(Object.entries(base).map(([x, h]) => [`Ferrari_F40_LM${x}`, h])), files };
  // Written last, so that a kit that does not build today leaves the finished files alone.
  fs.rmSync(OUT, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); out.push([path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n']);
  for (const [f, data] of out) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); }
  return manifest;
}

// For tools/build-cars.js: files = [[path, data]] to add, numbers = the donor's liveries that stay, list(buffer, hr) = the new .rcf from the donor's. null for a car without liveries.
function forCar(id) {
  const file = path.join(OUT, 'manifest.json'); if (id.toLowerCase() !== CAR.toLowerCase()) return null; if (!fs.existsSync(file)) throw new Error('run tools/livery.js first');
  const files = JSON.parse(fs.readFileSync(file, 'utf8')).files.filter(f => f.action === 'add').map(f => { const data = fs.readFileSync(path.join(OUT, 'files', f.path)); if (sha(data) !== f.sha256) throw new Error('build/livery is damaged: ' + f.path); return [f.path.replaceAll('/', '\\'), data]; });
  return { files, numbers: [String(CUSTOM)], list: (buffer, hr) => Buffer.from(list(buffer.toString('latin1'), hr), 'latin1') };
}

// ---- checks ---------------------------------------------------------------------------------------------------------------
// The rolled-in front edge of the door takes its paint from a strip on the fender's part of the sheet (S.ROLL). -> { left, right }: share of that strip
// whose colour is not on the door right behind it. 6 pixels, about 1 cm, may lie between the two, because the strip is known no better.
function roll({ w, d }) {
  const like = (i, j) => Math.abs(d[i] - d[j]) + Math.abs(d[i + 1] - d[j + 1]) + Math.abs(d[i + 2] - d[j + 2]) < 90, out = {};
  for (const side of ['left', 'right']) { const at = (u, v) => 4 * (v * w + (side === 'left' ? u : w - 1 - u)); let all = 0, wrong = 0;
    for (let u = S.ROLL[0]; u < S.ROLL[2]; u++) for (let v = S.ROLL_SEEN[0]; v < S.ROLL_SEEN[1]; v++) { const [x, y] = S.besideRoll(u); all++; let found = false; for (let e = -6; e <= 6 && !found; e++) found = like(at(u, v), at(x + e, y)); if (!found) wrong++; }
    out[side] = wrong / all; }
  return out;
}
async function check() {
  const bff = require('./bff.js'), man = JSON.parse(fs.readFileSync(path.join(OUT, 'manifest.json'), 'utf8')), read = p => fs.readFileSync(path.join(OUT, 'files', p)), bad = [], ok = (c, m) => { n++; if (!c) bad.push(m); }; let n = 0;
  const archive = f => { const p = bff.open(path.join(bff.GAME, 'Pakfiles', f)); return { names: new Map(p.entries.map(e => [e.name.toLowerCase(), e])), read: e => p.read(e), close: () => p.close() }; };
  const own = archive('Vehicles/Ferrari_F40_LM_Livery.bff'), hr = archive('VehicleHRLiveries.bff'), common = archive('CommonVehicleTextures.bff'), pics = archive('GUIVEHICLEIMAGES.bff'), shared = archive('Vehicles/BMW_1M_Livery.bff'), rest = ['Vehicles/Ferrari_F40_LM.bff', 'Vehicles/Ferrari_F40_LM_Cockpit.bff', 'Vehicles/vehiclespersistent.bff', 'BOOTFLOW.bff'].map(archive);
  const all = [own, hr, common, pics, shared, ...rest], stock = p => all.some(a => a.names.has(p.toLowerCase().replaceAll('/', '\\'))), like = (a, p) => a.read(a.names.get(p));
  // every file is as listed, new to the game, and nothing else lies there
  const there = fs.readdirSync(path.join(OUT, 'files'), { recursive: true, withFileTypes: true }).filter(e => e.isFile()).length; ok(there === man.files.length, `${there} files on disk, ${man.files.length} in the manifest`);
  for (const f of man.files) { const b = read(f.path); ok(sha(b) === f.sha256 && b.length === f.bytes, `${f.path} does not match the manifest`); ok(!stock(f.path), `${f.path} exists in the game`); ok(/drift_f40/i.test(f.path) || !fs.existsSync(path.join(bff.GAME, f.path)), `${f.path} lies in the game folder already and is not ours`); ok(/^[\x20-\x7e]+$/.test(f.path), f.path + ' has odd letters'); }
  // textures: header and length as stock, and close to the drawing
  // The F40's own large pictures are 2048. Two of the game's cars have 4096, so those are the pattern for ours. Gloss 2048 and paint with alpha as on the car our metal comes from.
  const audi = archive('Vehicles/' + METAL.archive), T = 'vehicles\\textures\\liveries\\', [paint, sharp, strip, gloss, foil, menu] = [like(own, T + 'ferrari_f40_lm_livery01.dds'), like(hr, T + 'por_919_livery01_hr.dds'), like(own, T + 'ferrari_f40lm_banner_diff01.dds'), like(audi, T + 'audi_r18_16_livery01_spec.dds'), like(audi, T + 'audi_r18_16_livery01.dds'), like(pics, 'gui\\vehicleimages\\vehicleimages_ferrari_f40_lm\\ferrari_f40_lm_livery_51.dds')];
  const head = b => { const h = Buffer.from(b.subarray(0, 128)); h.writeUInt32LE(0, 24); return h; }; // without the depth: stock files have 0 or 1 there, and both load
  const same = (p, s) => { const b = read(p); ok(b.length === s.length && head(b).equals(head(s)), `${p}: header or length differs from stock`); return b; }, blank = Buffer.alloc(128 + 22369648); header(4096, 4096, 13, true).copy(blank); // no stock livery is 4096 with alpha
  const error = (a, b) => { let s = 0; for (let i = 0; i < a.d.length; i++) if (i % 4 < 3) s += (a.d[i] - b.d[i]) ** 2; return Math.sqrt(s / a.d.length * 4 / 3); };
  for (const l of LIVERIES) {
    const im = draw(l), sheet = toImage(im), large = paintOf(draw(l, FINE)), big = same(`${TEX}${l.file}_hr.dds`, l.metal ? blank : sharp), low = same(`${TEX}${l.file}.dds`, l.metal ? foil : paint); same(`${TEX}${l.file}_banner.dds`, strip); if (fs.existsSync(path.join(OUT, 'files', picture(l.id)))) same(picture(l.id), menu); else ok(false, `${l.name}: no menu picture, run without --no-pictures`);
    // The last of these: the large picture shows the same drawing as the plain one.
    const full = undds(big, 1), e = [error(undds(big), large), error(undds(low), half(sheet)), error(full, half(large)), error(full, sheet)]; ok(e.every(v => v < 3), `${l.name}: compressed picture is off by ${e.map(v => v.toFixed(1))} of 255`);
    // the plain square is one colour, also in smaller mip levels; black trims and wing posts are there
    // From here on on the level of the large picture that has the size of the sheet, where every place of sheet.js is one pixel.
    { let white = 0; for (let i = 0; i < sheet.d.length; i += 4) if (Math.min(sheet.d[i], sheet.d[i + 1], sheet.d[i + 2]) > 215) white++; ok(!white, `${l.name}: ${white} pixels are brighter than 215, they burn out in the sun`); }
    const mid = 4 * (Math.round(.715 * S.SIZE) * S.SIZE + S.MID), kit = { colour: [0, 1, 2].map(k => sheet.d[mid + k]), gloss: im.gloss[mid / 4] };
    for (const [b, top] of [[big, 4], [low, 2]]) for (let m = 0; m <= top; m++) { const q = undds(b, m), [x0, y0, x1, y1] = S.KIT_SQUARE.map(v => Math.round(v / S.SIZE * q.w)); let worst = 0; for (let y = y0 - 1; y <= y1; y++) for (let x = x0 - 1; x <= x1; x++) for (let k = 0; k < 3; k++) worst = Math.max(worst, Math.abs(q.d[4 * (y * q.w + x) + k] - kit.colour[k])); ok(worst <= 5, `${l.name}, mip ${m}: the kit square is not plain, off by ${worst}`); }
    for (const [name, r] of Object.entries(S.TRIM)) { const [x, y] = [0, 1].map(k => Math.round(r.reduce((s, p) => s + p[k], 0) / r.length)); for (const u of [x, S.SIZE - 1 - x]) ok(sheet.d[4 * (y * S.SIZE + u)] < 30, `${l.name}: trim "${name}" is not black`); }
    for (const [name, r] of Object.entries(S.POSTS)) for (const side of [r, r.map(([x, y]) => [S.SIZE - x, y])]) { const m = D.canvas(S.SIZE, S.SIZE, [0, 0, 0]); D.fill(m, [side], [255, 255, 255]); let all = 0, wrong = 0; for (let i = 0; i < S.SIZE ** 2; i++) if (m.rgb[3 * i] > 254) { all++; if (Math.max(...full.d.subarray(4 * i, 4 * i + 3)) > 40) wrong++; } ok(wrong < all / 100, `${l.name}: "${name}" is not black, ${wrong} of ${all} pixels`); }
    // the inside of the door scoop has one colour and one gloss, on both sides
    { const m = D.canvas(S.SIZE, S.SIZE, [0, 0, 0]); D.fill(m, [S.SCOOP_IN, S.SCOOP_IN.map(([x, y]) => [S.SIZE - x, y])], [255, 255, 255]); let wrong = 0; for (let i = 0; i < S.SIZE ** 2; i++) if (m.rgb[3 * i] > 254 && (Math.abs(im.gloss[i] - (l.gloss ?? 255)) > 1 || [0, 1, 2].some(k => Math.abs(sheet.d[4 * i + k] - l.base[k]) > 1))) wrong++; ok(!wrong, `${l.name}: the inside of the door scoop is not plain, ${wrong} pixels`); }
    for (const [side, share] of Object.entries(roll(full))) ok(share <= .01, `${l.name}: the rolled front edge of the ${side} door shows another colour than the door, along ${(share * 100).toFixed(0)} % of it`);
    { const [x0, y0, x1, y1] = S.VENT, at = (x, y) => 4 * (y * full.w + x); let wrong = 0; for (const left of [true, false]) for (let y = y0 + 4; y < y1 - 4; y++) for (let x = x0 + 4; x < x1 - 4; x++) { const a = at(left ? x : S.SIZE - 1 - x, y), b = at(left ? S.MID - S.BESIDE_VENT : S.MID - 1 + S.BESIDE_VENT, y); if ([0, 1, 2].some(k => Math.abs(full.d[a + k] - full.d[b + k]) > 24)) wrong++; } ok(!wrong, `${l.name}: the walls of the nose vent show another colour than the bonnet, ${wrong} pixels`); }
    // the gloss sheet: everywhere near the drawing's gloss, never one single number, and without a step where nothing is painted (some 200 lie on the borders of the boxes in home(), out of sight)
    { const q = undds(same(`${TEX}${l.file}_spec.dds`, gloss)); let off = 0, step = 0; const seen = new Set(), g = l.gloss ?? 255, s = swing(g);
      for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) { const i = y * q.w + x, a = q.d[4 * i + 3]; if (im.gloss[i] !== g) continue; if (a > g + s / 2 + 3 || a < g - s - 5) off++; seen.add(a); if (x && im.gloss[i - 1] === g && Math.abs(a - q.d[4 * i - 1]) > 8) step++; }
      ok(off < 200, `${l.name}: the gloss is too far from ${g} in ${off} places`); const share = (Math.max(...seen) - Math.min(...seen)) / 255; ok(share > .025 && share < .15, `${l.name}: the gloss varies by ${(share * 100).toFixed(1)} %`); ok(step < 600, `${l.name}: the gloss jumps in ${step} places`); }
    if (l.metal) { // alpha of the colour picture: 0 on the open paint, 255 on numbers and stripes. The other way round the car would have no metal at all
      const m = D.canvas(S.SIZE, S.SIZE, [0, 0, 0]); for (const k of im.marks.filter(k => k.kind === 'word')) D.fill(m, k.rings, [255, 255, 255]); let word = 0, bare = 0, open = 0; for (let i = 0; i < S.SIZE ** 2; i++) { const a = full.d[4 * i + 3]; if (m.rgb[3 * i] > 254 && a < 200) word++; if (a < 8) { open++; if ([0, 1, 2].some(k => Math.abs(full.d[4 * i + k] - l.base[k]) > 40)) bare++; } }
      ok(open > .5 * S.SIZE ** 2, `${l.name}: only ${(open / S.SIZE ** 2 * 100).toFixed(0)} % is open metallic paint`); ok(word < 200 && bare < 200, `${l.name}: metal under ${word} pixels of numbers and words, and ${bare} open pixels in another colour`);
      for (const { path: p, stock: from, data } of metals(l)) { const [a, b] = [from, read(p)].map(x => bmt.view(bmt.parse(x))), near = (x, y) => Math.abs(x - y) < 1e-4; ok(data.equals(read(p)) && bmt.build(bmt.parse(from)).equals(from), `${p} is not the stock material with our colour`);
        ok(b.params.metallicColour.every((v, k) => near(v, k < 3 ? l.metal.colour[k] / 255 : 1)) && near(b.params.metallicPower, l.metal.power) && b.params.raceCarPaint === false && /common_paint_alpha/i.test(b.textures.diffuseTexture), `${p}: wrong colour or settings`);
        for (const x of [a, b]) { delete x.name; for (const k of ['metallicColour', 'metallicPower', 'raceCarPaint']) delete x.params[k]; } ok(JSON.stringify(a) === JSON.stringify(b), `${p}: something besides name and colour differs from stock`); for (const t of Object.values(b.textures)) ok(stock(t), `${p} asks for ${t}, which the game does not have`); } }
  }
  // lists: outside names and livery blocks nothing changed, the menu shows ours and 99, no block loads a stock livery, every texture they name exists
  for (const x of ['.rcf', '_hr.rcf']) {
    const text = read(`${FOLDER}${CAR}${x}`).toString('latin1'), old = fs.readFileSync(DONOR + x, 'latin1'), bare = t => t.replace(/[ \t]*<CONDITION LIVERY="(?!99)\d+">[\s\S]*?<\/CONDITION>\s*/g, '').replace(/<NAME LIVERY="(?!99)[^>]*>\s*/g, '').replace(/(<INPUT NAME="LIVERY" OPTIONS=")\d+/, '$1');
    ok(bare(text) === bare(old), `${x}: something besides the liveries differs from the donor's`); ok(!/liver(y|ies)\\ferrari_f40|banner_diff0/i.test(text.replace(/customliveries\\ferrari_f40/gi, '')), `${x}: a stock livery is still in use`); ok(sha(Buffer.from(old, 'latin1')) === man.madeFrom[`Ferrari_F40_LM${x}`], `${x}: the donor's list has changed since the build`);
    const plain = text.replace(/<!--[\s\S]*?-->/g, ''), ids = [...plain.match(/<NAMES INPUT\s*=\s*"LIVERY">([\s\S]*?)<\/NAMES>/)[1].matchAll(/LIVERY="(\d+)"/g)].map(m => +m[1]); ok(ids.join() === [...LIVERIES.map(l => l.id), CUSTOM].join(), `${x}: the menu shows ${ids}`);
    for (const m of old.matchAll(/<CONDITION LIVERY="(\d+)">/g)) ok((plain.match(new RegExp(`<CONDITION LIVERY="${m[1]}">`, 'g')) || []).length === 1, `${x}: number ${m[1]} has no block any more`); ok(+plain.match(/NAME="LIVERY" OPTIONS="(\d+)"/)[1] === ids.length - 1, `${x}: OPTIONS does not fit the list`);
    const old51 = plain.match(new RegExp(`<NAME LIVERY="${OLD}" NAME="([^"]*)"`)), red = plain.match(new RegExp(`<CONDITION LIVERY="${OLD}">([\\s\\S]*?)</CONDITION>`)); ok(old51?.[1] === STAND_IN.name && red?.[1].includes(STAND_IN.file), `${x}: a saved choice of the stock red ${OLD} does not lead to ${STAND_IN.name}`);
    for (const m of plain.matchAll(/<CONDITION LIVERY="(\d+)">([\s\S]*?)<\/CONDITION>/g)) for (const t of m[2].matchAll(/NEWTEXTURE="([^"]+)"/g)) ok(man.files.some(f => f.path.toLowerCase() === t[1].toLowerCase().replaceAll('\\', '/')) || stock(t[1]) || fs.existsSync(path.join(bff.GAME, t[1])), `${x}: livery ${m[1]} names ${t[1]}, which does not exist`);
    // a gloss sheet only counts if the paint material is swapped too: from one with a fixed shine to one that reads the sheet
    for (const l of LIVERIES) { const block = plain.match(new RegExp(`<CONDITION LIVERY="${l.id}">([\\s\\S]*?)</CONDITION>`))[1], pairs = [...block.matchAll(/REPLACE MATERIAL="([^"]+)" NEWMATERIAL="([^"]+)\.mtx"/g)]; ok(pairs.length === ENDS.length, `${x}: livery ${l.id} does not swap the paint material`);
      for (const [, a, b] of pairs) { const [from, to] = [a, b].map(p => { const k = p.toLowerCase() + '.bmt', at = all.find(q => q.names.has(k)); return at ? at.read(at.names.get(k)).toString('latin1') : man.files.some(f => f.path.toLowerCase() === k.replaceAll('\\', '/')) ? read(k).toString('latin1') : ''; }); ok(from.includes('SPECULAR_CONSTANT') && /common_paint_spec/i.test(from), `${x}: ${a} is not the paint we expect`); ok(/common_paint_spec/i.test(to) && !to.includes('SPECULAR_CONSTANT'), `${x}: ${b} is missing or ignores the gloss sheet`); } }
    for (const tag of ['CONDITION', 'NAMES', 'INPUTS', 'REPLACEMENT_SYSTEM']) ok((plain.match(new RegExp('<' + tag + '[ >]', 'g')) || []).length === (plain.match(new RegExp('</' + tag + '>', 'g')) || []).length, `${x}: ${tag} is not closed`);
  }
  // graphics and kit parts: no number or word is covered, and body and kit show the same paint where they meet (hidden.js)
  const hidden = require('../kit/f40/livery/hidden.js'), map = await hidden.survey();
  for (const l of LIVERIES) {
    const im = draw(l), rows = hidden.judge(map, im), seams = hidden.jumps(map, im), one = new Map(); for (const r of rows) { const k = `${r.name} ${r.on}`, o = one.get(k); if (!o || r.air < o.air || r.hidden > o.hidden) one.set(k, r); } console.log(`${l.name}: hidden share of each graphic, then the seams`);
    for (const r of rows) if (r.kind === 'word') ok(r.ok, `${l.name}: ${r.name} ${r.why.join(', and ')}`);
    for (const r of one.values()) if (r.cells > 3) console.log(`  ${r.kind.padEnd(6)}${(r.hidden * 100).toFixed(1).padStart(5)} %  ${r.name.padEnd(30)} ${r.on}${r.to ? `, ${Math.round(r.air * 1000)} mm to ${r.to}` : ''}`);
    for (const s of seams) ok(s.share <= hidden.STEP, `${l.name}: paint steps along ${(s.share * 100).toFixed(1)} % of the seam at ${s.name}, for example at height ${s.bad[0]?.[6]}, ${s.bad[0]?.[5]} m from the middle of the car`); const worst = seams.sort((a, b) => b.share - a.share)[0]; console.log(`  seams ${(worst.share * 100).toFixed(1)} % at worst (${worst.name}), allowed ${hidden.STEP * 100} %`);
  }
  for (const s of ['common_paint', 'common_paint_alpha', 'common_paint_spec']) ok(common.names.has(`vehicles\\textures\\${s}.dds`), s + ' is not where it was');
  for (const a of [...all, audi]) a.close(); for (const b of bad) console.log('WRONG', b); console.log(`${n} checks, ${bad.length} wrong`); return bad.length;
}
module.exports = { build, check, roll, list, forCar, dds, undds, half, png };
if (require.main === module) {
  const args = process.argv.slice(2); if (args[0] !== 'check') { const m = build({ pictures: !args.includes('--no-pictures') }); for (const f of m.files) console.log(String(f.bytes).padStart(8), f.path, ' ', f.what); }
  check().then(bad => { process.exitCode = bad ? 1 : 0; });
}
