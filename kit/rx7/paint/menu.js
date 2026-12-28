// The car pictures for the menu, drawn from all parts with the finished sheet:  node kit/rx7/paint/menu.js [--out <folder>] [--sheet <file>]
// Writes menu.png (2080 x 800, for every livery) and menu_1.png (1024 x 320, for livery 1) into cars/Drift_RX7, both with a clear background.
// tools/menu-assets.js picks them up from there. Run it after make.js, and again when a part of the car changes.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), V = require('../preview.js');
// The camera of the stock pictures: from the front left and a little above, the car across the picture.
const SIZES = { 'menu.png': [2080, 800, .93], 'menu_1.png': [1024, 320, .97] }, EYE = [6.3, 2.75, -8.1], LOOK_AT = [.06, .56, .08];
function camera(w, h, fill) {
  const d = LOOK_AT.map((v, i) => v - EYE[i]), l = Math.hypot(...d), yaw = Math.atan2(d[0], d[2]), pitch = Math.asin(d[1] / l); // zoom so far that the car fills the picture
  return f => [...EYE, yaw, pitch, 0, f * fill, w / 2, h / 2];
}
// Two drawings on a black and a white ground: where they differ, the picture is clear.
function clear(parts, w, h, fill, sheet) {
  const cam = camera(w, h, fill), shot = (f, back) => { V.VIEWS.menu = { cam: cam(f), size: [w, h] }; return V.draw(parts, { view: 'menu', size: 1, ss: 3, ground: false, back, sheet }).rgb; };
  const boxOf = rgb => { let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = 3 * (y * w + x); if (rgb[i] === 255 && rgb[i + 1] === 0 && rgb[i + 2] === 255) continue; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; };
  let f = w * 1.2, b = boxOf(shot(f, [255, 0, 255])); f *= Math.min(w * .8 / (b[2] - b[0]), h * .92 / (b[3] - b[1])); b = boxOf(shot(f, [255, 0, 255])); const at = cam(f); at[7] += w / 2 - (b[0] + b[2]) / 2; at[8] += h / 2 - (b[1] + b[3]) / 2;
  const [dark, light] = [[0, 0, 0], [255, 255, 255]].map(back => { V.VIEWS.menu = { cam: at, size: [w, h] }; return V.draw(parts, { view: 'menu', size: 1, ss: 3, ground: false, back, sheet }).rgb; }), d = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) { const a = 1 - ((light[3 * i] - dark[3 * i]) + (light[3 * i + 1] - dark[3 * i + 1]) + (light[3 * i + 2] - dark[3 * i + 2])) / 765; if (a > 0) for (let k = 0; k < 3; k++) d[4 * i + k] = Math.min(255, dark[3 * i + k] / a); d[4 * i + 3] = Math.max(0, Math.min(255, Math.round(a * 255))); }
  return d;
}
function png(w, h, d) { // RGBA, 8 bits
  const T = Int32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; }), crc = b => { let c = -1; for (const v of b) c = T[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (t, b) => { const o = Buffer.alloc(b.length + 12); o.writeUInt32BE(b.length, 0); o.write(t, 4, 'latin1'); b.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + b.length)), 8 + b.length); return o; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 6; const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) d.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
function pictures(sheetFile = path.join(__dirname, 'sheet.png')) {
  const parts = V.load(null, 'near'); if (!parts.some(p => p.name === 'BANNER')) parts.push(...require('./banner.js').build({ stance: require('../stance.json'), detail: 'near' }));
  const sheet = V.readPng(sheetFile); return Object.fromEntries(Object.entries(SIZES).map(([n, [w, h, fill]]) => [n, png(w, h, clear(parts, w, h, fill, sheet))]));
}
module.exports = { pictures };
if (require.main === module) {
  const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : path.resolve(process.argv[i + 1]); }, out = arg('out', path.join(__dirname, '../../../cars/Drift_RX7')); fs.mkdirSync(out, { recursive: true });
  for (const [n, data] of Object.entries(pictures(arg('sheet')))) { fs.writeFileSync(path.join(out, n), data); console.log(path.join(out, n)); }
}
