// Pictures of the RX-7, from the same places as the photos in build/rx7-ref. Shared by everybody who works on this car.
//   node kit/rx7/preview.js                         all views to the scratch folder below, with every module in kit/rx7/parts
//   node kit/rx7/preview.js --view 02,05,side       only these views (00 to 06, 01b, side, right, top, front, rear, low, high, back)
//   node kit/rx7/preview.js --parts body,glass      only these modules
//   node kit/rx7/preview.js --sheet file.png        paint sheet to use (default: kit/rx7/paint/sheet.png or build/kit/rx7/sheet.png, if there is one)
//   node kit/rx7/preview.js --style clay|stripes|sides|grid   grey, zebra reflections, faces from behind in pink, triangle edges
//   more: --out folder  --size 1.5  --detail near|mid|far  --photo (puts the photo beside the drawing)
// From code: require('./preview.js').draw(parts, { view: '02', file, style, sheet, detail })
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { png } = require('../../tools/render.js');
const COLOURS = { paint: [150, 205, 12], glass: [26, 36, 40], glass_black: [9, 9, 10], chrome: [215, 218, 224], plastic: [24, 24, 26], rubber: [16, 16, 17], lamp_white: [235, 238, 240], lamp_red: [190, 16, 18], lamp_amber: [240, 120, 12], interior: [42, 42, 46], carbon: [36, 38, 42], metal: [165, 168, 174], wheel: [205, 208, 214], tyre: [24, 24, 25], tread: [30, 30, 31] };
const GLOSS = { paint: 0.06, glass: 0.09, glass_black: 0.06, chrome: 0.75, metal: 0.35, wheel: 0.5, lamp_white: 0.12, lamp_red: 0.1, lamp_amber: 0.1, carbon: 0.07, plastic: 0.02 };
// Cameras: where the eye stands, where it looks (yaw, pitch, roll), focal length in pixels, middle of the picture, picture size.
// The numbered ones were solved by the paint helper from points on all photos together, so the drawing lies on the photo.
// 00 is a webp: for --photo put a PNG copy of it beside it (00.png).
const VIEWS = {
  '00': { cam: [-6.5673, 0.60093, 21.05632, 2.83648, 0.00159, 0.00082, 4233.9, 320, 426], size: [640, 853], crop: [50, 300, 610, 570], photo: '00-GOAL-owner-photo.webp' },
  '01': { cam: [10.55875, 6.29514, -7.20384, -0.97491, -0.425, -0.02098, 1784, 390, 360], size: [777, 1046], crop: [130, 215, 665, 545], photo: '01-studio-front34-top-and-side.png' },
  '01b': { cam: [-9.34563, 1.25575, 5.53861, 2.0945, -0.06764, 0.00898, 1388.2, 390, 680], size: [777, 1046], crop: [105, 580, 675, 780], photo: '01-studio-front34-top-and-side.png' },
  '02': { cam: [14.44369, 2.21003, -10.75405, -0.93342, -0.08312, -0.00114, 2378.1, 307, 380], size: [614, 807], crop: [30, 300, 590, 510], photo: '02-front34-left-lights-up.png' },
  '03': { cam: [1.63696, 0.87955, 11.59734, -3.00749, -0.00827, 0.04747, 2333, 307, 380], size: [614, 807], crop: [90, 280, 580, 570], photo: '03-rear.png' },
  '04': { cam: [24.0318, 3.39955, -24.80468, -0.77149, -0.0796, -0.0082, 4829.7, 307, 380], size: [614, 807], crop: [40, 290, 590, 500], photo: '04-side-left.png' },
  '05': { cam: [34.17177, 0.6636, -55.02793, -0.55676, 0.01245, 0.01699, 10343.8, 307, 380], size: [614, 807], crop: [40, 420, 590, 625], photo: '05-front-left.png' },
  '06': { cam: [-4.07279, 0.79504, 7.04997, 2.58317, 0.01205, 0.00423, 1058.8, 307, 380], size: [614, 807], crop: [75, 330, 545, 530], photo: '06-rear34-right.png' },
};
const LOOK = { // free views: eye, target, opening angle
  side: [[14, 0.62, 0.03], [0, 0.6, 0.03], 18.5], right: [[-14, 0.62, 0.03], [0, 0.6, 0.03], 18.5], top: [[0, 15, 0.031], [0, 0, 0.03], 18.5, -Math.PI / 2], front: [[0, 0.62, -14], [0, 0.6, 0], 9.5], rear: [[0, 0.62, 14], [0, 0.6, 0], 9.5],
  tailclose: [[-1.0, 0.75, 3.9], [-0.25, 0.42, 2.0], 26], corner: [[2.6, 0.75, 4.2], [0.6, 0.35, 1.9], 22], lipclose: [[2.6, 0.75, -3.9], [0.65, 0.25, -1.75], 20], vent: [[3.2, 0.7, 1.2], [0.85, 0.36, -0.6], 16], high: [[6.6, 4.4, -7.4], [0, 0.45, 0], 25], low: [[6.4, 0.7, -9.2], [0, 0.55, 0], 22], back: [[6.0, 2.6, 8.6], [0, 0.5, 0.1], 23], nose: [[1.6, 0.9, -4.2], [0.2, 0.4, -1.3], 26], tail: [[-1.7, 1.0, 4.4], [-0.1, 0.5, 1.4], 26], flank: [[3.6, 1.0, -0.2], [0.7, 0.45, 0], 40],
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
function axes(cam) { // x is left-positive, so these axes are left-handed
  const [, , , yaw, pitch, roll] = cam, f = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], r = unit(cross([0, 1, 0], f)), u = cross(f, r), c = Math.cos(roll), s = Math.sin(roll);
  return { f, r: r.map((v, i) => v * c + u[i] * s), u: u.map((v, i) => v * c - r[i] * s) };
}
function camera(view, size) { // to pixels of a picture `size` times the photo
  if (VIEWS[view]) { const v = VIEWS[view], [x0, y0, x1, y1] = v.crop || [0, 0, ...v.size], cam = [...v.cam]; cam[7] -= x0; cam[8] -= y0; for (const k of [6, 7, 8]) cam[k] *= size; return { cam, w: Math.round((x1 - x0) * size), h: Math.round((y1 - y0) * size) }; }
  const [eye, target, angle, roll = 0] = LOOK[view] || LOOK.high, d = unit(sub(target, eye)), wide = /side|right|top/.test(view), w = Math.round(520 * size), h = Math.round((view === 'top' ? 240 : wide ? 170 : /front|rear/.test(view) ? 340 : 320) * size);
  return { cam: [...eye, Math.atan2(d[0], d[2]), Math.asin(d[1]), roll, w / 2 / Math.tan(angle * Math.PI / 360), w / 2, h / 2], w, h };
}
function readPng(file) {
  const b = fs.readFileSync(file); let p = 8, w, h, type; const parts = [];
  while (p < b.length) { const n = b.readUInt32BE(p), t = b.toString('latin1', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + n); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); type = d[9]; if (d[8] !== 8 || d[12]) throw new Error(file + ': only plain 8 bit PNG'); } if (t === 'IDAT') parts.push(d); p += 12 + n; }
  const ch = { 0: 1, 2: 3, 4: 2, 6: 4 }[type], raw = zlib.inflateSync(Buffer.concat(parts)), st = w * ch, o = Buffer.alloc(st * h); if (!ch) throw new Error(file + ': palette PNG not supported');
  for (let y = 0; y < h; y++) { const f = raw[y * (st + 1)], q = y * st; for (let x = 0; x < st; x++) { const v = raw[y * (st + 1) + 1 + x], a = x >= ch ? o[q + x - ch] : 0, u = y ? o[q + x - st] : 0; let g = 0; if (f === 1) g = a; else if (f === 2) g = u; else if (f === 3) g = (a + u) >> 1; else if (f === 4) { const c = y && x >= ch ? o[q + x - st - ch] : 0, e = a + u - c, i = Math.abs(e - a), j = Math.abs(e - u), k = Math.abs(e - c); g = i <= j && i <= k ? a : j <= k ? u : c; } o[q + x] = v + g; } }
  return { w, h, ch, data: o, at(u, v) { const x = Math.max(0, Math.min(w - 1, (u - Math.floor(u)) * w | 0)), y = Math.max(0, Math.min(h - 1, (v - Math.floor(v)) * h | 0)), i = (y * w + x) * ch; return ch < 3 ? [o[i], o[i], o[i]] : [o[i], o[i + 1], o[i + 2]]; } };
}
const sky = r => { // what a shiny surface mirrors: bright sky, darker trees at the horizon, grey road
  const y = r[1]; if (y > 0.02) { const t = Math.min(1, y / 0.9), side = 0.5 + 0.5 * r[0]; return [150 + 95 * t + 10 * side, 160 + 90 * t + 8 * side, 165 + 90 * t]; } return [70 + 40 * Math.max(0, 1 + y * 3), 72 + 40 * Math.max(0, 1 + y * 3), 74 + 40 * Math.max(0, 1 + y * 3)];
};
const road = () => { // squares, so that those behind the camera can be left out
  const p = { material: '_g', positions: [], normals: [], uvs: [], indices: [] }; for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) { p.positions.push(i * 1.5, 0, j * 1.5); p.normals.push(0, 1, 0); } for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) { const a = i * 25 + j; p.indices.push(a, a + 1, a + 26, a, a + 26, a + 25); } return p;
};
function draw(parts, { view = 'high', style = 'paint', size = 2, sheet = null, file = null, colours = {}, ground = true, ss = 2, back = [236, 238, 240] } = {}) {
  if (typeof sheet === 'string') sheet = readPng(sheet);
  const C = camera(view, size * ss), { cam } = C, W = C.w, H = C.h, B = axes(cam), eye = cam.slice(0, 3), F = cam[6], cx = cam[7], cy = cam[8], col = { ...COLOURS, ...colours, _g: [128, 129, 131] };
  const zb = new Float32Array(W * H).fill(Infinity), id = new Int32Array(W * H).fill(-1), nrm = new Float32Array(W * H * 3), uvb = new Float32Array(W * H * 2), edge = style === 'grid' ? new Uint8Array(W * H) : null;
  const all = ground ? [road(), ...parts] : parts;
  all.forEach((p, pi) => {
    const o = p.offset || [0, 0, 0], n = p.positions.length / 3, X = new Float32Array(n), Y = new Float32Array(n), Q = new Float32Array(n), P = p.positions, N = p.normals, U = p.uvs;
    for (let i = 0; i < n; i++) { const a = P[3 * i] + o[0] - eye[0], b = P[3 * i + 1] + o[1] - eye[1], c = P[3 * i + 2] + o[2] - eye[2], z = a * B.f[0] + b * B.f[1] + c * B.f[2]; Q[i] = 1 / z; X[i] = cx + (a * B.r[0] + b * B.r[1] + c * B.r[2]) / z * F; Y[i] = cy - (a * B.u[0] + b * B.u[1] + c * B.u[2]) / z * F; }
    for (let t = 0; t < p.indices.length; t += 3) {
      const a = p.indices[t], b = p.indices[t + 1], c = p.indices[t + 2]; if (Q[a] <= 0 || Q[b] <= 0 || Q[c] <= 0) continue;
      const area = (X[b] - X[a]) * (Y[c] - Y[a]) - (Y[b] - Y[a]) * (X[c] - X[a]); if (Math.abs(area) < 1e-7 || area !== area) continue; // cross(b-a, c-a) along the normal shows as area < 0 from the front
      const front = area > 0, x0 = Math.max(0, Math.ceil(Math.min(X[a], X[b], X[c]) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(X[a], X[b], X[c]) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(Y[a], Y[b], Y[c]) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(Y[a], Y[b], Y[c]) - 0.5));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5, w0 = ((X[b] - px) * (Y[c] - py) - (Y[b] - py) * (X[c] - px)) / area, w1 = ((X[c] - px) * (Y[a] - py) - (Y[c] - py) * (X[a] - px)) / area, w2 = 1 - w0 - w1; if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const q = w0 * Q[a] + w1 * Q[b] + w2 * Q[c], z = 1 / q, i = y * W + x; if (z >= zb[i]) continue; zb[i] = z; id[i] = pi * 2 + (front ? 0 : 1);
        const k0 = w0 * Q[a] * z, k1 = w1 * Q[b] * z, k2 = w2 * Q[c] * z; for (let k = 0; k < 3; k++) nrm[3 * i + k] = k0 * N[3 * a + k] + k1 * N[3 * b + k] + k2 * N[3 * c + k];
        if (U && U.length) { uvb[2 * i] = k0 * U[2 * a] + k1 * U[2 * b] + k2 * U[2 * c]; uvb[2 * i + 1] = k0 * U[2 * a + 1] + k1 * U[2 * b + 1] + k2 * U[2 * c + 1]; }
        if (edge) { const l = Math.sqrt(Math.abs(area)); edge[i] = Math.min(w0, w1, w2) * l < 0.7 ? 1 : 0; }
      }
    }
  });
  const sun = unit([0.45, 0.85, -0.3]), out = Buffer.alloc(W / ss * (H / ss) * 3 | 0), w = Math.floor(W / ss), h = Math.floor(H / ss), acc = new Float32Array(w * h * 3), pixel = [0, 0, 0];
  for (let y = 0; y < h * ss; y++) for (let x = 0; x < w * ss; x++) {
    const i = y * W + x, q = id[i]; let c = back;
    if (q >= 0) {
      const p = all[q >> 1], inside = q & 1, m = p.material, v = unit([0, 1, 2].map(k => B.f[k] + B.r[k] * (x + 0.5 - cx) / F - B.u[k] * (y + 0.5 - cy) / F)); let n = unit([nrm[3 * i], nrm[3 * i + 1], nrm[3 * i + 2]]), nv = -dot(n, v);
      if (nv < 0) { n = n.map(k => -k); nv = -nv; }
      if (m === '_g') { const d = Math.min(1, Math.hypot((eye[0] + v[0] * zb[i]) / 1.05, (eye[2] + v[2] * zb[i]) / 2.3)); c = col._g.map(k => k * (0.42 + 0.58 * d ** 6)); if (y / H < 0.02) c = back; }
      else if (style === 'sides' && inside) c = [255, 0, 200];
      else {
        const r = [0, 1, 2].map(k => v[k] + 2 * nv * n[k]), base = style === 'clay' || style === 'stripes' || style === 'grid' ? (m === 'glass' ? [70, 80, 90] : m === 'paint' ? [176, 178, 182] : col[m]) : m === 'paint' && sheet ? sheet.at(uvb[2 * i], uvb[2 * i + 1]) : p.colour || col[m] || [255, 0, 255];
        if (style === 'stripes' && (m === 'paint' || m === 'glass')) { const a = Math.atan2(r[1], Math.hypot(r[0], 0.0001) * Math.sign(r[0] || 1)) * 9, s = 0.5 + 0.5 * Math.tanh(6 * Math.sin(a * 1.6)); c = m === 'glass' ? [40 + 90 * s, 50 + 90 * s, 60 + 100 * s] : [30 + 215 * s, 30 + 215 * s, 32 + 215 * s]; }
        else { const g = GLOSS[m] || 0.015, fr = Math.min(1, g + (1 - g) * (1 - nv) ** 5 * (GLOSS[m] ? 0.75 : 0.2)), s = sky(r), dif = 0.42 + 0.2 * n[1] + 0.62 * Math.max(0, dot(n, sun)), hi = GLOSS[m] ? 190 * Math.max(0, dot(r, sun)) ** 120 : 0; c = [0, 1, 2].map(k => base[k] * dif * (1 - fr) + s[k] * fr + hi); if (inside && style !== 'paint') c = c.map(k => k * 0.5); }
        if (edge && edge[i]) c = c.map(k => k * 0.45);
      }
    }
    const o = ((y / ss | 0) * w + (x / ss | 0)) * 3; for (let k = 0; k < 3; k++) acc[o + k] += Math.min(255, c[k]);
  }
  for (let i = 0; i < acc.length; i++) out[i] = acc[i] / (ss * ss);
  const data = png(w, h, out); if (file) fs.writeFileSync(file, data); return { data, w, h, rgb: out };
}
function load(names, detail = 'near') { // the car's parts, wheels moved to their places
  const dir = path.join(__dirname, 'parts'), stance = require('./stance.json'), at = { LF: ['front', 1], RF: ['front', -1], LR: ['rear', 1], RR: ['rear', -1] }, out = [];
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js') && (!names || names.includes(f.slice(0, -3))))) {
    try { const m = require(path.join(dir, f)); if (typeof m.build !== 'function') continue; for (const p of m.build({ stance, detail })) { const w = /^wheel_(..)$/.exec(p.parent || ''); out.push(w ? { ...p, offset: [stance[at[w[1]][0]].centreX * at[w[1]][1], stance[at[w[1]][0]].y, stance[at[w[1]][0]].z] } : p); } } catch (e) { console.error(`${f}: ${e.message}`); }
  }
  return out;
}
function photo(view) { const v = VIEWS[view]; if (!v || !v.photo) return null; for (const f of [v.photo, view + '.png']) try { return readPng(path.join(process.env.RX7_PHOTOS || path.join(__dirname, '../../build/rx7-ref'), f)); } catch { /* next */ } return null; }
module.exports = { draw, load, readPng, VIEWS, LOOK, COLOURS, camera, axes, photo };
if (require.main === module) {
  const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; }, views = (arg('view') || [...Object.keys(VIEWS), 'side', 'top', 'front', 'rear', 'high', 'back'].join()).split(',');
  const out = arg('out', path.join(require('os').tmpdir(), 'rx7-preview')), parts = load(arg('parts') && arg('parts').split(','), arg('detail', 'near')), given = arg('sheet'), found = [given, path.join(__dirname, 'paint/sheet.png'), path.join(__dirname, '../../build/kit/rx7/sheet.png')].find(f => f && fs.existsSync(f));
  fs.mkdirSync(out, { recursive: true }); const sheet = found && arg('style', 'paint') === 'paint' ? readPng(found) : null; if (given && !sheet) console.error('no sheet at ' + given);
  console.log(parts.length + ' parts, ' + parts.reduce((n, p) => n + p.indices.length / 3, 0) + ' triangles' + (sheet ? ', sheet ' + found : ''));
  for (const view of views) {
    const size = +arg('size', 2), file = path.join(out, `${view}${arg('style') ? '-' + arg('style') : ''}.png`), d = draw(parts, { view, style: arg('style', 'paint'), size, sheet, file }), ph = process.argv.includes('--photo') && photo(view);
    if (ph) { const [x0, y0] = VIEWS[view].crop, rgb = Buffer.alloc(d.w * d.h * 6); d.rgb.copy(rgb, 0); for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) { const c = ph.at((x0 + (x + 0.5) / size) / ph.w, (y0 + (y + 0.5) / size) / ph.h); for (let k = 0; k < 3; k++) rgb[(d.w * d.h + y * d.w + x) * 3 + k] = c[k]; } fs.writeFileSync(file, png(d.w, d.h * 2, rgb)); }
    console.log(file);
  }
}
