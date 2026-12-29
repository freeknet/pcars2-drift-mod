// Good-looking pictures of the DeLorean for judging it: our own textures on every part, clear windows, sun shadows, soft shade in corners and mirrored sky.
// preview.js is quicker and lays the drawing on the photos; this one shows what lamps, wheels, brakes and cabin really look like.
//   node --no-warnings kit/delorean/studio.js --view hero,wheel,scoop --out folder        views: see LOOK below, and all of preview.js
//   more: --parts wheels,trim (only these modules)  --option dressing (with an extra from options/)  --skin (the plain outline as body)  --bare (without glass)  --size 1600x900  --style clay (grey)  --lit (lamps on)  --detail near|mid|far  --quick (no soft shade)
//   --menu   flat background for the menu image cutout
//   --eye x,y,z --target x,y,z --angle degrees --name file      one free view
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { png } = require('../../tools/render.js');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; }, has = n => process.argv.includes('--' + n);
const LOOK = { // eye, target, opening angle across the picture
  cabinDetail: [[-0.42, 0.931, 0.098], [0.015, 0.688, -0.419], 88],
  passenger: [[-0.655, 1.02, 0.445], [0.092, 0.748, -0.27], 74],
  bulkhead: [[0.011, 0.889, -0.216], [0.02, 0.892, 0.536], 80],
  reactor: [[-1.13, 1.56, 1.97], [0, 1.31, 1.38], 46],
  dash: [[-0.175, 0.913, 0.112], [-0.243, 0.732, -0.446], 85],
  overhead: [[-0.43, 0.778, -0.305], [0, 1.01, 0.323], 64],
  front: [[1.1, 1.09, -3.93], [0, 0.58, -1.93], 51],
  deckRight: [[-2.76, 1.706, 1.986], [0, 1.003, 1.307], 40],
  menu: [[4.3, 1.85, -6.2], [0, 0.67, 0], 38],
  drivein: [[4.3, 1.85, -6.2], [0, 0.67, 0], 34],
  desert: [[8.6, 1.4, -3.6], [0, 0.69, 0], 28],
  bonnet: [[1.05, 1.63, -2.63], [0, 0.88, -1.29], 41],
  machinery: [[-1.9, 2.14, 3.86], [0, 0.88, 1.65], 51],
  controls: [[0.27, 1.025, 0.12], [0, 0.671, -0.37], 74],
  hero: [[5.2, 1.25, -5.6], [0.05, 0.50, -0.05], 32], herorear: [[-4.6, 1.45, 6.0], [-0.02, 0.50, 0.15], 32], side: [[9, 0.85, 0.02], [0, 0.55, 0.02], 28], high: [[6.6, 4.4, -7.4], [0, 0.45, 0], 25], low: [[4.6, 0.55, -6.4], [0, 0.5, -0.2], 34],
  wheel: [[2.5, 0.52, -1.55], [0.86, 0.300, -1.204], 23], wheelrear: [[2.5, 0.50, 0.95], [0.86, 0.325, 1.204], 23], cap: [[1.75, 0.42, -1.42], [0.86, 0.30, -1.204], 24], inner: [[-0.4, 0.35, -0.5], [0.72, 0.30, -1.204], 36],
  scoop: [[1.25, 1.35, -2.75], [0.0, 0.80, -1.25], 24], mouth: [[0.35, 0.98, -2.55], [0, 0.80, -1.45], 20], scooprear: [[1.3, 1.5, 0.1], [0, 0.82, -1.2], 28], pipe: [[2.6, 0.55, -0.5], [0.86, 0.26, -0.05], 38], pipeend: [[1.9, 0.42, 1.25], [0.87, 0.26, 0.62], 24], pipefront: [[1.9, 0.42, -0.95], [0.87, 0.26, -0.55], 24], badge: [[1.9, 0.85, -0.95], [0.88, 0.700, -0.735], 12],
  louvre: [[-1.4, 2.3, 3.4], [0, 0.98, 1.45], 30], louvrelow: [[-1.0, 1.45, 4.2], [-0.05, 0.95, 1.5], 24], deck: [[0.7, 1.65, 2.9], [0.25, 0.92, 1.85], 20], quarter: [[2.3, 1.25, 2.4], [0.70, 0.92, 1.35], 26], slot: [[2.0, 1.15, 1.2], [0.68, 0.95, 0.85], 15], mirror: [[2.0, 1.10, -1.35], [0.90, 0.85, -0.38], 18], mirrorrear: [[1.7, 1.05, 0.55], [0.90, 0.85, -0.38], 18], wipers: [[0.9, 1.5, -1.9], [0.10, 0.85, -0.68], 34],
  handle: [[1.9, 0.75, 0.75], [0.90, 0.56, 0.42], 14], tail: [[-1.5, 0.95, 4.5], [-0.12, 0.55, 1.7], 27], plate: [[0.5, 0.85, 3.2], [0, 0.76, 2.0], 20], exhaust: [[1.15, 0.50, 3.2], [0.45, 0.37, 2.0], 19],
  cabin: [[2.2, 1.45, -0.9], [0.0, 0.72, 0.15], 34], screen: [[0.5, 1.55, -2.2], [0.05, 0.80, -0.1], 34], seats: [[1.5, 1.5, -0.35], [0.0, 0.60, 0.25], 40], driver: [[0.337, 0.942, 0.02], [0.20, 0.66, -0.8], 80],
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ---- textures: drawn once by textures/make-textures.js and kept in the scratch folder until its sources change ----
const OPTION = process.argv.includes('--option') ? process.argv[process.argv.indexOf('--option') + 1] : ''; // an extra dressing from options/
function sheets(kit) {
  const has = f => fs.existsSync(f), files = ['textures/make-textures.js', 'textures/sheet.js', 'textures/prop-art.js', 'paint/make.js', 'paint/dressing.js', 'options/dressing-paint.js', 'shape/lines.js', 'sheet.json'].map(f => path.join(kit, f)).filter(has), out = {};
  const keep = (name, sources, make) => { // one group of pictures, drawn again only when one of its sources changed
    const dir = path.join(os.tmpdir(), 'delorean-sheets-' + name + '-' + sources.map(f => fs.statSync(f).mtimeMs | 0).join('-')); if (has(path.join(dir, 'done'))) return dir; const all = make(), tmp = dir + '.' + process.pid; fs.mkdirSync(tmp, { recursive: true });
    for (const [k, im] of Object.entries(all)) { const h = Buffer.alloc(8); h.writeUInt32LE(im.w, 0); h.writeUInt32LE(im.h, 4); fs.writeFileSync(path.join(tmp, k), Buffer.concat([h, im.px])); } fs.writeFileSync(path.join(tmp, 'done'), '');
    try { fs.renameSync(tmp, dir); return dir; } catch { return has(path.join(dir, 'done')) ? dir : tmp; } }; // several runs at once: the first one to finish gives the folder its name
  const read = dir => Object.fromEntries(fs.readdirSync(dir).filter(f => f !== 'done').map(f => { const b = fs.readFileSync(path.join(dir, f)); return [f, { w: b.readUInt32LE(0), h: b.readUInt32LE(4), n: 4, d: b.subarray(8) }]; })), { MAKE } = require(path.join(kit, 'textures/make-textures.js'));
  for (const k of Object.keys(MAKE)) out[k] = read(keep(k, files.slice(0, 3), MAKE[k]));
  // The paint sheet: colour with the metal picture in its alpha, mirror colour with the sharpness in its alpha.
  out.paint = read(keep(OPTION ? 'paint-' + OPTION : 'paint', files.slice(3), () => { const im = require(path.join(kit, 'paint/make.js')).make(); const more = path.join(kit, 'options', OPTION + '-paint.js'); if (OPTION && fs.existsSync(more)) require(more).draw(im); const N = 4096, d = Buffer.alloc(N * N * 4), s = Buffer.alloc(N * N * 4); for (let i = 0; i < N * N; i++) { for (let k = 0; k < 3; k++) { d[4 * i + k] = im.d[3 * i + k]; s[4 * i + k] = im.s[3 * i + k]; } d[4 * i + 3] = im.metal[i]; s[4 * i + 3] = im.g[i]; } return { diff: { w: N, h: N, px: d }, spec: { w: N, h: N, px: s } }; }));
  return out;
}
// Colour at (u, v), smoothed between four pixels. The result goes into `o`.
function sample(im, u, v, o) {
  const x = Math.max(0, Math.min(im.w - 1.001, u * im.w - 0.5)), y = Math.max(0, Math.min(im.h - 1.001, v * im.h - 0.5)), i = x | 0, j = y | 0, a = x - i, b = y - j, n = im.n, p = (j * im.w + i) * n, q = p + im.w * n, d = im.d;
  for (let k = 0; k < 4; k++) { if (k >= n) { o[k] = 255; continue; } o[k] = (d[p + k] * (1 - a) + d[p + n + k] * a) * (1 - b) + (d[q + k] * (1 - a) + d[q + n + k] * a) * b; } return o;
}

// ---- drawing ----
class View { // one camera with its buffers: depth, part, the three weights are turned into normal and uv at once
  constructor(w, h) { this.w = w; this.h = h; this.z = new Float32Array(w * h).fill(Infinity); this.id = new Int32Array(w * h).fill(-1); this.n = new Float32Array(w * h * 3); this.uv = new Float32Array(w * h * 2); }
}
function raster(V, parts, cam, keep) {
  const { w: W, h: H } = V, { eye, f, r, u, F } = cam;
  parts.forEach((p, pi) => {
    if (!keep(p)) return; const o = p.offset || [0, 0, 0], n = p.positions.length / 3, X = new Float32Array(n), Y = new Float32Array(n), Q = new Float32Array(n), P = p.positions, N = p.normals, U = p.uvs, two = p.two;
    for (let i = 0; i < n; i++) { const a = P[3 * i] + o[0] - eye[0], b = P[3 * i + 1] + o[1] - eye[1], c = P[3 * i + 2] + o[2] - eye[2], z = a * f[0] + b * f[1] + c * f[2]; Q[i] = 1 / z; X[i] = W / 2 + (a * r[0] + b * r[1] + c * r[2]) / z * F; Y[i] = H / 2 - (a * u[0] + b * u[1] + c * u[2]) / z * F; }
    for (let t = 0; t < p.indices.length; t += 3) {
      const a = p.indices[t], b = p.indices[t + 1], c = p.indices[t + 2]; if (Q[a] <= 0 || Q[b] <= 0 || Q[c] <= 0 || Q[a] > 20 || Q[b] > 20 || Q[c] > 20) continue;
      const area = (X[b] - X[a]) * (Y[c] - Y[a]) - (Y[b] - Y[a]) * (X[c] - X[a]); if (!(Math.abs(area) > 1e-7)) continue; if (area < 0 && !two) continue; // like the game: faces from behind are not drawn
      const x0 = Math.max(0, Math.ceil(Math.min(X[a], X[b], X[c]) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(X[a], X[b], X[c]) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(Y[a], Y[b], Y[c]) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(Y[a], Y[b], Y[c]) - 0.5));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5, w0 = ((X[b] - px) * (Y[c] - py) - (Y[b] - py) * (X[c] - px)) / area, w1 = ((X[c] - px) * (Y[a] - py) - (Y[c] - py) * (X[a] - px)) / area, w2 = 1 - w0 - w1; if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = 1 / (w0 * Q[a] + w1 * Q[b] + w2 * Q[c]), i = y * W + x; if (z >= V.z[i]) continue; V.z[i] = z; V.id[i] = pi; const k0 = w0 * Q[a] * z, k1 = w1 * Q[b] * z, k2 = w2 * Q[c] * z;
        for (let k = 0; k < 3; k++) V.n[3 * i + k] = k0 * N[3 * a + k] + k1 * N[3 * b + k] + k2 * N[3 * c + k]; if (U) { V.uv[2 * i] = k0 * U[2 * a] + k1 * U[2 * b] + k2 * U[2 * c]; V.uv[2 * i + 1] = k0 * U[2 * a + 1] + k1 * U[2 * b + 1] + k2 * U[2 * c + 1]; }
      }
    }
  });
}
// The car seen from far away in one direction, depth only: what a point sees of the sky in that direction.
function shadowMap(parts, d, size, half) {
  const f = d.map(v => -v), r = unit(cross(Math.abs(f[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], f)), u = cross(f, r), z = new Float32Array(size * size).fill(Infinity), k = size / 2 / half;
  for (const p of parts) {
    if (p.clear) continue; const o = p.offset || [0, 0, 0], n = p.positions.length / 3, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), P = p.positions;
    for (let i = 0; i < n; i++) { const a = P[3 * i] + o[0], b = P[3 * i + 1] + o[1] - 0.6, c = P[3 * i + 2] + o[2]; X[i] = size / 2 + (a * r[0] + b * r[1] + c * r[2]) * k; Y[i] = size / 2 - (a * u[0] + b * u[1] + c * u[2]) * k; Z[i] = a * f[0] + b * f[1] + c * f[2]; }
    for (let t = 0; t < p.indices.length; t += 3) {
      const a = p.indices[t], b = p.indices[t + 1], c = p.indices[t + 2], area = (X[b] - X[a]) * (Y[c] - Y[a]) - (Y[b] - Y[a]) * (X[c] - X[a]); if (!(Math.abs(area) > 1e-9)) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(X[a], X[b], X[c]) - 0.5)), x1 = Math.min(size - 1, Math.floor(Math.max(X[a], X[b], X[c]) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(Y[a], Y[b], Y[c]) - 0.5)), y1 = Math.min(size - 1, Math.floor(Math.max(Y[a], Y[b], Y[c]) - 0.5));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const w0 = ((X[b] - x - 0.5) * (Y[c] - y - 0.5) - (Y[b] - y - 0.5) * (X[c] - x - 0.5)) / area, w1 = ((X[c] - x - 0.5) * (Y[a] - y - 0.5) - (Y[c] - y - 0.5) * (X[a] - x - 0.5)) / area, w2 = 1 - w0 - w1; if (w0 < 0 || w1 < 0 || w2 < 0) continue; const q = w0 * Z[a] + w1 * Z[b] + w2 * Z[c], i = y * size + x; if (q < z[i]) z[i] = q; }
    }
  }
  return { d, see(p, bias) { const a = p[0], b = p[1] - 0.6, c = p[2], x = (size / 2 + (a * r[0] + b * r[1] + c * r[2]) * k) | 0, y = (size / 2 - (a * u[0] + b * u[1] + c * u[2]) * k) | 0; return x < 0 || y < 0 || x >= size || y >= size || a * f[0] + b * f[1] + c * f[2] - bias < z[y * size + x] ? 1 : 0; } };
}
const SUN = unit([0.55, 0.80, -0.42]), LIN = v => (v / 255) ** 2.2, OUT = v => 255 * Math.pow(Math.max(0, 1 - Math.exp(-1.35 * v)) / (1 - Math.exp(-1.35 * 1.6)), 1 / 2.2);
// What a mirror sees: pale sky with a bright band, a row of dark trees at the horizon, grey road.
function around(r, rough, o) {
  const y = r[1], h = 0.10 + 0.05 * Math.sin(Math.atan2(r[0], r[2]) * 7) + 0.03 * Math.sin(Math.atan2(r[0], r[2]) * 19), s = 0.02 + rough * 0.5, t = Math.max(0, Math.min(1, (y - h) / s * 0.5 + 0.5)), g = Math.max(0, Math.min(1, (y + 0.01) / s * 0.5 + 0.5)), up = Math.max(0, y), cloud = 0.12 * Math.sin(r[0] * 5 + 1) * Math.sin(r[2] * 4) * up;
  const sky = [0.62 + 0.50 * up + cloud, 0.74 + 0.42 * up + cloud, 0.95 + 0.30 * up + cloud], tree = [0.06, 0.075, 0.05], road = [0.17, 0.172, 0.178]; for (let k = 0; k < 3; k++) o[k] = (sky[k] * t + tree[k] * (1 - t)) * g + road[k] * (1 - g); return o;
}
function picture(parts, tex, { eye, target, angle, roll = 0, width = 1600, height = 900, ss = 2, clay = false, lit = false, quick = false, menu = false }) {
  const W = width * ss, H = height * ss, f = unit(sub(target, eye)); let r = unit(cross([0, 1, 0], f)), u = cross(f, r); if (roll) { const c = Math.cos(roll), s = Math.sin(roll), R = r; r = r.map((v, i) => v * c + u[i] * s); u = u.map((v, i) => v * c - R[i] * s); }
  const cam = { eye, f, r, u, F: W / 2 / Math.tan(angle * Math.PI / 360) }, road = { material: '_road', positions: [], normals: [], uvs: null, indices: [] }; for (let i = -14; i <= 14; i++) for (let j = -14; j <= 14; j++) { road.positions.push(i * 1.4, 0, j * 1.4); road.normals.push(0, 1, 0); } for (let i = 0; i < 28; i++) for (let j = 0; j < 28; j++) { const a = i * 29 + j; road.indices.push(a, a + 1, a + 30, a, a + 30, a + 29); }
  const all = menu ? parts : [road, ...parts], A = new View(W, H), G = new View(W, H); raster(A, all, cam, p => !p.clear); raster(G, all, cam, p => p.clear);
  const sun = shadowMap(parts, SUN, 3000, 2.9), sky = quick ? [] : Array.from({ length: 48 }, (_, i) => { const y = 0.10 + 0.88 * (i + 0.5) / 48, a = i * 2.39996, l = Math.sqrt(1 - y * y); return shadowMap(parts, [l * Math.cos(a), y, l * Math.sin(a)], 1000, 2.9); });
  const acc = new Float32Array(width * height * 3), D = [0, 0, 0, 0], S = [0, 0, 0, 0], E = [0, 0, 0, 0], env = [0, 0, 0], v = [0, 0, 0], P = [0, 0, 0], col = [0, 0, 0];
  const shade = (B, i, x, y) => { // colour of what buffer B shows at pixel i, in linear light, into col. Returns how much of it covers what is behind
    const id = B.id[i]; for (let k = 0; k < 3; k++) v[k] = f[k] + r[k] * (x + 0.5 - W / 2) / cam.F - u[k] * (y + 0.5 - H / 2) / cam.F; if (id < 0) { const l = Math.hypot(...v); around([v[0] / l, v[1] / l, v[2] / l], 0.6, col); col[0] *= 0.9; return 1; }
    const p = all[id], m = p.material, z = B.z[i]; for (let k = 0; k < 3; k++) P[k] = eye[k] + v[k] * z; const l = Math.hypot(...v); for (let k = 0; k < 3; k++) v[k] /= l;
    let n = unit([B.n[3 * i], B.n[3 * i + 1], B.n[3 * i + 2]]), nv = -dot(n, v); if (nv < 0) { n = [-n[0], -n[1], -n[2]]; nv = -nv; }
    const U = B.uv[2 * i], T = B.uv[2 * i + 1]; let F0, gloss, glow = 0, cover = 1;
    if (m === '_road') { const g = 112; D[0] = D[1] = D[2] = g; F0 = 0.03; gloss = 0.1; }
    else if (m === 'paint' || m === 'steel') { if (clay || !tex.paint) { D[0] = D[1] = D[2] = 165; F0 = 0.045; gloss = 1; } else { sample(tex.paint.diff, U, T, D); sample(tex.paint.spec, U, T, S); if (D[3] > 127) { F0 = 0.045; gloss = 1; } else { F0 = -1; gloss = S[3] / 255; } } }
    else if (m === 'wheel') { sample(tex.wheel.diff, U, T, D); sample(tex.wheel.spec, U, T, S); F0 = -1; gloss = S[3] / 255; }
    else if (m === 'tyre') { sample(tex.tyre.diff, U, T, D); sample(tex.tyre.spec, U, T, S); F0 = 0.03; gloss = 0.25; }
    else if (m === 'tread') { D[0] = D[1] = D[2] = 26; F0 = 0.02; gloss = 0.1; }
    else if (m === 'glass_black') { D[0] = D[1] = D[2] = 7; F0 = 0.05; gloss = 1; }
    else if (m === 'glass') { D[0] = 20; D[1] = 24; D[2] = 24; F0 = 0.05; gloss = 1; cover = 0.22; }
    else { sample(tex.parts.diff, U, T, D); sample(tex.parts.spec, U, T, S); F0 = -1; gloss = S[3] / 255; if (lit) { sample(tex.parts.glow, U, T, E); glow = p.lamp && p.lamp !== 'none' ? 2.6 : 0; } }
    const Q = [P[0] + n[0] * 0.004, P[1] + n[1] * 0.004, P[2] + n[2] * 0.004]; let seen = 0, most = 0; for (const s of sky) { const w = dot(n, s.d); if (w <= 0) continue; most += w; if (s.see(Q, 0.006)) seen += w; } let ao = quick ? 0.8 : most ? seen / most : 0;
    if (quick || most < 1.2) ao = Math.max(ao, 0.25); const bounce = (0.25 + 0.75 * ao) * Math.max(0, 0.5 - 0.5 * n[1]) * 0.22, ns = Math.max(0, dot(n, SUN)), direct = ns > 0 ? ns * sun.see(Q, 0.005) * 2.1 : 0;
    const R = [v[0] + 2 * nv * n[0], v[1] + 2 * nv * n[1], v[2] + 2 * nv * n[2]], rough = 1 - gloss, fr = (1 - nv) ** 5; around(R, rough, env); const block = 0.30 + 0.70 * Math.min(1, ao * 1.5), rs = Math.max(0, dot(R, SUN)), hot = direct > 0 ? (rs ** (4 + 900 * gloss ** 4)) * (0.2 + 9 * gloss ** 3) : 0;
    for (let k = 0; k < 3; k++) { const spec = F0 < 0 ? LIN(S[k]) : F0, a = spec + (1 - spec) * fr * gloss * 0.9, sk = [0.80, 0.90, 1.05][k], base = LIN(D[k]); col[k] = base * (1 - (F0 < 0 ? 0 : a)) * (direct * [1.05, 1, 0.92][k] + (0.62 * ao + bounce) * sk) + env[k] * a * block * (F0 < 0 ? 0.35 + 0.65 * gloss : 1) + hot * a * [1, 0.97, 0.9][k] + (glow ? LIN(E[k]) * glow : 0); if (cover < 1) cover = Math.min(1, cover + a * 0.33); }
    return cover;
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (menu && A.id[i] < 0 && G.id[i] < 0) continue; let a = 0, c0 = 0, c1 = 0, c2 = 0; if (G.id[i] >= 0 && G.z[i] < A.z[i]) { a = shade(G, i, x, y); [c0, c1, c2] = col; }
    shade(A, i, x, y); const o = ((y / ss | 0) * width + (x / ss | 0)) * 3, tint = a ? 1 - a : 1; acc[o] += Math.min(255, OUT(col[0] * tint + c0)); acc[o + 1] += Math.min(255, OUT(col[1] * tint + c1)); acc[o + 2] += Math.min(255, OUT(col[2] * tint + c2));
  }
  const rgb = Buffer.alloc(width * height * 3); for (let i = 0; i < acc.length; i++) rgb[i] = Math.min(255, acc[i] / (ss * ss)); return { w: width, h: height, rgb };
}
function load(kit, detail, names) { // all parts, or those of some modules; wheels at their places, brakes too
  const stance = JSON.parse(fs.readFileSync(path.join(kit, 'stance.json'))), dir = path.join(kit, 'parts'), at = { LF: ['front', 1], RF: ['front', -1], LR: ['rear', 1], RR: ['rear', -1] }, out = [];
  for (const f of [...fs.readdirSync(dir).filter(f => f.endsWith('.js') && (!names || names.includes(f.slice(0, -3)))), ...(OPTION ? [`../options/${OPTION}.js`] : [])]) { let m; try { m = require(path.join(dir, f)); } catch (e) { console.error(f + ': ' + e.message); continue; }
    for (const b of has('blur') ? ['build', 'buildBlur', 'buildBrakes'] : ['build', 'buildBrakes']) if (m[b]) for (const p of m[b]({ stance, detail })) { if (has('blur') && /^WHEEL_..$/.test(p.slot || '')) continue; if (/^STEER_/.test(p.name) && m.WHEEL) hang(p, m.WHEEL); const w = /^wheel_(..)$/.exec(p.parent || ''), s = w && at[w[1]]; out.push({ ...p, clear: p.material === 'glass', two: false, ...(w ? { offset: [stance[s[0]].centreX * s[1], stance[s[0]].y, stance[s[0]].z] } : {}) }); } }
  return out;
}
// The steering wheel is drawn at the tilt where build-body.js looks for it. Here it is hung up the way the builder does it.
function hang(p, { at, drawn, hung }) { const { turn } = require('./textures/shapes.js'), r = turn('x', hung - drawn); for (let i = 0; i < p.positions.length; i += 3) { const q = r([0, 1, 2].map(k => p.positions[i + k] - at[k])), n = r(p.normals.slice(i, i + 3)); for (let k = 0; k < 3; k++) { p.positions[i + k] = q[k] + at[k]; p.normals[i + k] = n[k]; } } }
function stanceHeight(kit) {
  const { front, rear } = require(path.join(kit, 'stance.json'));
  return Math.max(front.radius - front.y, rear.radius - rear.y);
}
module.exports = { picture, load, sheets, LOOK };
if (require.main === module) {
  const kit = __dirname, PRE = require('./preview.js'), detail = arg('detail', 'near'), names = arg('parts') && arg('parts').split(','), body = has('skin') ? PRE.skin(detail, false).map(p => ({ ...p, clear: p.material === 'glass' })) : [], tex = sheets(kit), out = arg('out', path.join(os.tmpdir(), 'delorean-studio')), [width, height] = arg('size', '1600x900').split('x').map(Number); fs.mkdirSync(out, { recursive: true });
  const parts = [...body, ...load(kit, detail, names)].filter(p => !(has('bare') && /^glass/.test(p.material)));
  // The desert car sits higher on its suspension. In model space the contact
  // patches are below zero, so lift the assembly onto the studio floor.
  const lift = stanceHeight(kit);
  for (const p of parts) {
    const [x, y, z] = p.offset || [0, 0, 0];
    p.offset = [x, y + lift, z];
  }
  const o = { width, height, menu: has('menu'), clay: arg('style') === 'clay', lit: has('lit'), quick: has('quick'), ss: +arg('ss', 2) }, num = s => s.split(',').map(Number), list = arg('eye') ? [[arg('name', 'free'), [num(arg('eye')), num(arg('target')), +arg('angle', 30)]]] : arg('view', 'hero,herorear').split(',').map(v => [v, LOOK[v] || PRE.LOOK[v]]);
  for (const [name, look] of list) { if (!look) { console.error('no view ' + name); continue; } const d = picture(parts, tex, { eye: look[0].map((v, i) => i === 1 ? v + lift : v), target: look[1].map((v, i) => i === 1 ? v + lift : v), angle: look[2], roll: look[3] || 0, ...o }), file = path.join(out, name + '.png'); fs.writeFileSync(file, png(d.w, d.h, d.rgb)); console.log(file); }
}
