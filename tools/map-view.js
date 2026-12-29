// Draws a built map, so that it can be looked at without the game. Reads the finished files back: scene, meshes, cones, lamps,
// and the stock pictures from the donor's archives. Light, weather and shaders are the game's own, so this shows shape, place,
// size and picture layout, not the final look. Stock trees, cars and houses are stand-ins (their meshes are left alone).
// The road is shown with its three pictures (grain, bumps, the large one over them), so that two builds can be compared. How strong bumps and shine are is a guess.
//   node --no-warnings --experimental-ffi tools/map-view.js <Name> <out.png> [--dir build/maps] [--eye x,y,z --at x,y,z --fov 60] [--top x,z,width] [--size 1600x900] [--season SUM] [--sun compass,height in degrees]
'use strict';
const fs = require('fs'), path = require('path');
const M = require('./mesh.js'), S = require('./map-scene.js'), T = require('./track-lib.js'), { png } = require('./render.js'), { ddsWrite } = require('./menu-assets.js'), ART = require('./map-art.js'), dds = require('../kit/f40/wheel-material/dds.js');
const MOD = path.resolve(__dirname, '..');

// ---- pictures: DXT1, DXT5 or plain, all sizes down to 1 pixel ----
function picture(b, skip = 0) { // skip: leaves out the largest sizes, which saves time
  let h = b.readUInt32LE(12), w = b.readUInt32LE(16), p = 128; const code = b.toString('latin1', 84, 88), bits = b.readUInt32LE(88); if (code === 'BC5U') { let q = dds.read(b, skip); const all = []; for (;;) { all.push({ w: q.w, h: q.h, d: q.px }); if (q.w === 1 && q.h === 1) return all; q = dds.half(q); } } const size = { DXT1: 8, DXT3: 16, DXT5: 16 }[code], five = c => [(c >> 11) * 255 / 31, (c >> 5 & 63) * 255 / 63, (c & 31) * 255 / 31]; if (size) for (let i = Math.min(skip, b.readUInt32LE(28) - 1); i > 0; i--) { p += Math.max(1, w + 3 >> 2) * Math.max(1, h + 3 >> 2) * size; w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); } const d = Buffer.alloc(4 * w * h, 255);
  if (!size) { const n = bits / 8; if (code !== '\0\0\0\0' || ![1, 3, 4].includes(n)) throw new Error('unknown picture ' + code); for (let i = 0; i < w * h; i++) { for (let k = 0; k < 3; k++) d[4 * i + k] = n === 1 ? b[p + i] : b[p + i * n + 2 - k]; if (n === 4) d[4 * i + 3] = b[p + 4 * i + 3]; } }
  else for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4, p += size) {
    let al = null, q = p; if (size === 16) { const a = b[p], c = b[p + 1], t = a > c ? [a, c, ...[1, 2, 3, 4, 5, 6].map(i => ((7 - i) * a + i * c) / 7)] : [a, c, ...[1, 2, 3, 4].map(i => ((5 - i) * a + i * c) / 5), 0, 255], z = b.readUIntLE(p + 2, 6); al = code === 'DXT3' ? i => (b[p + (i >> 1)] >> 4 * (i & 1) & 15) * 17 : i => t[Math.floor(z / 2 ** (3 * i)) & 7]; q += 8; }
    const c0 = b.readUInt16LE(q), c1 = b.readUInt16LE(q + 2), A = five(c0), B = five(c1), mix = (u, v) => A.map((a, i) => a * u + B[i] * v), col = c0 > c1 || size === 16 ? [A, B, mix(2 / 3, 1 / 3), mix(1 / 3, 2 / 3)] : [A, B, mix(0.5, 0.5), null], ix = b.readUInt32LE(q + 4);
    for (let i = 0; i < 16; i++) { const X = x + (i & 3), Y = y + (i >> 2); if (X >= w || Y >= h) continue; const o = 4 * (Y * w + X), c = col[ix >>> 2 * i & 3]; if (c) { d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; if (al) d[o + 3] = al(i); } else d.fill(0, o, o + 4); }
  }
  const levels = [{ w, h, d }]; while (w > 1 || h > 1) { const a = levels.at(-1), W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), n = Buffer.alloc(4 * W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let k = 0; k < 4; k++) n[4 * (y * W + x) + k] = (a.d[4 * (Math.min(h - 1, 2 * y) * w + Math.min(w - 1, 2 * x)) + k] + a.d[4 * (Math.min(h - 1, 2 * y) * w + Math.min(w - 1, 2 * x + 1)) + k] + a.d[4 * (Math.min(h - 1, 2 * y + 1) * w + Math.min(w - 1, 2 * x)) + k] + a.d[4 * (Math.min(h - 1, 2 * y + 1) * w + Math.min(w - 1, 2 * x + 1)) + k]) / 4; w = W; h = H; levels.push({ w, h, d: n }); }
  return levels;
}
function sample(levels, u, v, spread) { // spread = pictures per pixel
  const L = Math.min(levels.length - 1, Math.max(0, Math.round(Math.log2(Math.max(1e-9, spread * levels[0].w))))), { w, h, d } = levels[L], x = (u - Math.floor(u)) * w - 0.5, y = (v - Math.floor(v)) * h - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), a = x - x0, b = y - y0, at = (X, Y) => 4 * (((Y % h + h) % h) * w + (X % w + w) % w), [p, q, r, s] = [at(x0, y0), at(x0 + 1, y0), at(x0, y0 + 1), at(x0 + 1, y0 + 1)];
  return [0, 1, 2, 3].map(k => (d[p + k] * (1 - a) + d[q + k] * a) * (1 - b) + (d[r + k] * (1 - a) + d[s + k] * a) * b);
}

// ---- drawing: x right and z up on the page as seen from above, so the axes are left-handed ----
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const SUN = unit([0.5, 0.75, -0.35]);
// parts: { positions, normals, indices, uv?, grey?, picture?, colour?, over?, glow? } in map space. view: { eye, at, fov } or { top: [x, z, width] }, sun: [compass, height] in degrees
// Optional too: shade (three brightnesses for each vertex), broad (second picture, multiplied) with uv1, bumps with along (directions of u and v), shine (picture)
function draw(parts, view, W, H) {
  const low = view.sun && view.sun[1] * Math.PI / 180, way = view.sun && view.sun[0] * Math.PI / 180, sun = low ? [Math.sin(way) * Math.cos(low), Math.sin(low), Math.cos(way) * Math.cos(low)] : SUN, strong = 0.72 * (low ? Math.min(3, 0.82 / Math.max(0.15, sun[1])) : 1);
  const top = view.top, f = top ? [0, -1, 0] : unit(sub(view.at, view.eye)), r = top ? [1, 0, 0] : unit(cross([0, 1, 0], f)), u = top ? [0, 0, 1] : cross(f, r), eye = top ? [top[0], 200, top[1]] : view.eye, k = top ? W / top[2] : H / 2 / Math.tan((view.fov || 60) * Math.PI / 360);
  const depth = new Float32Array(W * H).fill(-Infinity), img = Buffer.alloc(3 * W * H); // depth: 1 / distance, so it runs straight across the picture
  for (let y = 0; y < H; y++) { const e = (H / 2 - y) / k, s = top ? 0 : Math.max(0, Math.min(1, (e + f[1]) * 1.6)); for (let x = 0; x < W; x++) { const o = 3 * (y * W + x); img[o] = 196 - 92 * s; img[o + 1] = 210 - 66 * s; img[o + 2] = 224 - 34 * s; } }
  for (const p of parts) {
    const n = p.positions.length / 3, X = new Float64Array(n), Y = new Float64Array(n), Z = new Float64Array(n), D = new Float64Array(n);
    for (let i = 0; i < n; i++) { const a = p.positions[3 * i] - eye[0], b = p.positions[3 * i + 1] - eye[1], c = p.positions[3 * i + 2] - eye[2]; D[i] = a * f[0] + b * f[1] + c * f[2]; X[i] = a * r[0] + b * r[1] + c * r[2]; Y[i] = a * u[0] + b * u[1] + c * u[2]; Z[i] = top ? 1 : 0; }
    const tri = list => { // list: three or four corners after the cut at the near plane, each [X, Y, D, w0, w1, w2]
      for (let j = 2; j < list.length; j++) {
        const C = [list[0], list[j - 1], list[j]].map(q => { const g = top ? 1 : 1 / q[2]; return [W / 2 + q[0] * g * k, H / 2 - q[1] * g * k, top ? 1 / q[2] : g, q[3], q[4], q[5], g]; }), area = (C[1][0] - C[0][0]) * (C[2][1] - C[0][1]) - (C[1][1] - C[0][1]) * (C[2][0] - C[0][0]); if (!(area > 1e-9)) continue; // back sides are not drawn, as in the game
        const x0 = Math.max(0, Math.ceil(Math.min(C[0][0], C[1][0], C[2][0]) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(C[0][0], C[1][0], C[2][0]) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(C[0][1], C[1][1], C[2][1]) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(C[0][1], C[1][1], C[2][1]) - 0.5));
        const at = (px, py) => { const a = ((C[1][0] - px) * (C[2][1] - py) - (C[1][1] - py) * (C[2][0] - px)) / area, b = ((C[2][0] - px) * (C[0][1] - py) - (C[2][1] - py) * (C[0][0] - px)) / area; return [a, b, 1 - a - b]; }, back = (g, w) => { const q = [0, 1, 2].map(i => g[i] * C[i][6]), s = q[0] + q[1] + q[2]; return (q[0] * C[0][w] + q[1] * C[1][w] + q[2] * C[2][w]) / s; };
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const g = at(x + 0.5, y + 0.5); if (g[0] < 0 || g[1] < 0 || g[2] < 0) continue; const o = y * W + x, z = (g[0] * C[0][2] + g[1] * C[1][2] + g[2] * C[2][2]) * (p.over ? 1.0004 : 1); if (z <= depth[o]) continue; // paint wins against the ground under it
          const w = [back(g, 3), back(g, 4), back(g, 5)], mix = (a, s, c) => w[0] * a[s * V[0] + c] + w[1] * a[s * V[1] + c] + w[2] * a[s * V[2] + c]; let col = p.colour || [150, 150, 150], alpha = 255, N = unit([mix(p.normals, 3, 0), mix(p.normals, 3, 1), mix(p.normals, 3, 2)]), gloss = 0;
          if (p.picture) { const uv = [mix(p.uv, 2, 0), mix(p.uv, 2, 1)], h = at(x + 1.5, y + 0.5), v = at(x + 0.5, y + 1.5), G = q => [0, 1, 2].map(i => back(q, 3 + i)), far = q => { const e = G(q), a = [0, 1].map(c => e[0] * p.uv[2 * V[0] + c] + e[1] * p.uv[2 * V[1] + c] + e[2] * p.uv[2 * V[2] + c]); return Math.hypot(a[0] - uv[0], a[1] - uv[1]); }; const spread = Math.min(far(h), far(v)) * 0.7 + Math.max(far(h), far(v)) * 0.3; col = sample(p.picture, uv[0], uv[1], spread); alpha = col[3] * (p.alpha ? mix(p.alpha, 1, 0) / 255 : 1);
            if (p.broad) { const b = sample(p.broad, mix(p.uv1, 2, 0), mix(p.uv1, 2, 1), spread * wider); gloss = 0.7 * (col[3] + b[3]); col = col.map((v, c) => v * b[c] / 82); }
            if (p.shine) gloss = sample(p.shine, uv[0], uv[1], spread)[1];
            if (p.bumps) { const q = sample(p.bumps, uv[0], uv[1], spread), a = (q[0] - 127.5) / 127.5, b = (q[1] - 127.5) / 127.5; N = unit(N.map((v, c) => v + a * mix(p.along, 6, c) + b * mix(p.along, 6, 3 + c))); } }
          if (p.shade) col = col.map((v, c) => c < 3 ? v * mix(p.shade, 3, c) / 128 : v);
          if (p.tint) col = col.map((v, c) => v * (p.tint[c] ?? 1)); if (p.see === false) alpha = 255; if (alpha < 6 || p.cut && alpha < 90) continue; const light = p.glow || (0.42 + strong * Math.max(0, dot(N, sun))) * (p.grey ? mix(p.grey, 1, 0) / 128 : 1) * (p.bright || 1), a = p.over ? alpha / 255 : 1, fog = top ? 0 : 1 - Math.exp(-1 / z / 2600);
          let spark = 0; if (gloss && !top) { const e = unit([0, 1, 2].map(c => -f[c] - r[c] * (x + 0.5 - W / 2) / k - u[c] * (H / 2 - y - 0.5) / k)), half = unit(e.map((v, c) => v + sun[c])); spark = 0.9 * gloss * strong * Math.max(0, dot(N, half)) ** 28; }
          for (let c = 0; c < 3; c++) { const v = Math.min(255, col[c] * light + spark) * (1 - fog) + [196, 208, 220][c] * fog; img[3 * o + c] = img[3 * o + c] * (1 - a) + v * a; }
          if (!p.over) depth[o] = z;
        }
      }
    };
    const wider = p.broad && (() => { const span = a => { let lo = 1e9, hi = -1e9; for (let i = 0; i < a.length; i += 2) { lo = Math.min(lo, a[i]); hi = Math.max(hi, a[i]); } return hi - lo; }; return span(p.uv1) / span(p.uv); })();
    let V; for (let t = 0; t < p.indices.length; t += 3) {
      V = [p.indices[t], p.indices[t + 1], p.indices[t + 2]]; const q = V.map((v, i) => [X[v], Y[v], D[v], +(i === 0), +(i === 1), +(i === 2)]), near = 0.1; if (q.every(c => c[2] < near)) continue; if (q.every(c => c[2] >= near)) { tri(q); continue; }
      const cut = []; q.forEach((a, i) => { const b = q[(i + 1) % 3]; if (a[2] >= near) cut.push(a); if ((a[2] >= near) !== (b[2] >= near)) { const s = (near - a[2]) / (b[2] - a[2]); cut.push(a.map((v, c) => v + (b[c] - v) * s)); } }); tri(cut);
    }
  }
  return img;
}
function half(img, W, H) { const w = W >> 1, h = H >> 1, o = Buffer.alloc(3 * w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) o[3 * (y * w + x) + k] = (img[3 * (2 * y * W + 2 * x) + k] + img[3 * (2 * y * W + 2 * x + 1) + k] + img[3 * ((2 * y + 1) * W + 2 * x) + k] + img[3 * ((2 * y + 1) * W + 2 * x + 1) + k]) / 4; return o; }

// ---- stand-ins for stock things ----
function lump(list, colour) { const positions = [], normals = [], indices = []; for (const [a, b, c] of list) { const n = unit(cross(sub(b, a), sub(c, a))); indices.push(positions.length / 3, positions.length / 3 + 1, positions.length / 3 + 2); positions.push(...a, ...b, ...c); normals.push(...n, ...n, ...n); } return { positions, normals, indices, colour }; }
function cone(r0, y0, r1, y1, n = 9) { const P = (r, y, i) => [r * Math.sin(2 * Math.PI * i / n), y, r * Math.cos(2 * Math.PI * i / n)], out = []; for (let i = 0; i < n; i++) { const [a, b, c, d] = [P(r0, y0, i + 1), P(r1, y1, i + 1), P(r1, y1, i), P(r0, y0, i)]; if (r1) out.push([a, b, c]); out.push(r1 ? [a, c, d] : [a, b, d]); } return out; }
function block([x0, y0, z0], [x1, y1, z1]) { const q = (a, b, c, d) => [[a, b, c], [a, c, d]]; return [...q([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]), ...q([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]), ...q([x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]), ...q([x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, z1]), ...q([x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0])]; }
function standIn(name, file, [x, y, z, r]) {
  if (/spruce/.test(file)) return [lump(cone(0.2, 0, 0.15, 2), [84, 66, 48]), lump([...cone(r * 0.3, 1.2, r * 0.12, y * 1.1), ...cone(r * 0.2, y * 0.9, 0, y * 1.9)], [46, 72, 44])];
  if (/bush/.test(file)) return [lump([...cone(r * 0.3, 0, r * 0.4, 0.8), ...cone(r * 0.4, 0.8, 0, 1.9)], [66, 92, 50])];
  if (/elm|horsenut/.test(file)) return [lump(cone(0.3, 0, 0.2, y * 0.7), [88, 72, 54]), lump([...cone(r * 0.22, y * 0.45, r * 0.52, y * 0.8), ...cone(r * 0.52, y * 0.8, r * 0.45, y * 1.3), ...cone(r * 0.45, y * 1.3, 0, y * 1.9)], [72, 104, 52])];
  if (/van_re/i.test(file)) return [lump(block([-1, 0.35, -2.6], [1, 2.4, 2.6]), [225, 225, 222])];
  if (/van_bl/i.test(file)) return [lump(block([-1, 0.35, -2.6], [1, 2.4, 2.6]), [205, 212, 222])];
  if (/fordtrans/i.test(file)) return [lump(block([-1, 0.3, -2.5], [1, 2.1, 2.5]), /w_loda/i.test(file) ? [214, 214, 210] : /y_loda/i.test(file) ? [190, 160, 60] : /b_loda/i.test(file) ? [60, 80, 120] : [150, 154, 158])];
  if (/gen_e_/i.test(file)) return [lump([...block([-0.9, 0.25, -2.15], [0.9, 0.85, 2.15]), ...block([-0.7, 0.85, -1.5], [0.7, 1.42, 0.7])], /a45w/i.test(file) ? [208, 208, 206] : /_bl_/i.test(file) ? [44, 70, 130] : [96, 98, 102])];
  if (/lamp_street/i.test(file)) return [lump(cone(0.1, 0, 0.07, 8.6), [150, 154, 156]), lump(block([-0.08, 8.35, -1.9], [0.08, 8.5, 0]), [150, 154, 156])];
  if (/light_t1/i.test(file)) return [lump(cone(0.2, 0, 0.1, 15), [150, 154, 156]), lump(block([-0.9, 14.4, -0.3], [0.9, 15, 0.3]), [190, 192, 194])];
  if (/PITBUILD/.test(name)) return [lump(block([-8.3, -3.55, -5.34], [8.3, 3.55, 5.34]), [168, 158, 146])];
  if (/BACKGRBUILD/.test(name)) return [lump(block([-13.74, -2.13, -11.95], [1.61, 2.0, 3.09]), [150, 142, 136])];
  return [lump(block([x - r / 3, y - r / 2, z - r / 3], [x + r / 3, y + r / 2, z + r / 3]), [200, 60, 200])];
}

// Everything in a built map as parts for draw(). get(file) returns a file of the map, or null.
function load(name, get, map, season = 'SUM', skip = 0) {
  const pack = (() => { try { return get(`Pakfiles/${ART.SLOT}/patch.bff`); } catch { return null; } })(), ours = pack ? ART.unpack(pack) : new Map(); // an older build has none
  const { readArchive } = require('./track-course.js'), { view } = require(path.join(MOD, 'kit/f40/wheel-material/bmt.js')), stock = (name, want) => { const all = new Map([...ours].filter(([k]) => want(k))); for (const a of [`${season}_`, '']) for (const [k, v] of readArchive(`Pakfiles/TRACKS/${a}${name}.bff`, want)) all.set(k, v); return all; };
  const scene = S.read(get(`Tracks/${name}/${name}.sgb64`)), hidden = 2 ** (23 + ['SPR', 'SUM', 'AUT', 'WIN', 'SNO'].indexOf(season)), parts = [], low = f => f.replace(/\\/g, '/').toLowerCase(), cones = T.parseEnv(get(`Tracks/_Data/Dynamic/Physics/${name}.env.xml`).toString('latin1'));
  const plain = o => o.node.type === 'LOD2' && /_data\\static\\[^\\]+$/i.test(o.vhf || '') && o.node.children[0].file, own = scene.objects.filter(o => o.node.type === 'OBJECT' && !(o.node.flags & hidden)).map(o => ({ o, m: M.parse(get(o.node.file.replace(/\\/g, '/'))) })), wanted = new Set([...scene.objects.map(plain).filter(Boolean).map(low), ...cones.map(c => `tracks/_data/dynamic/${c.model}.meb`)]);
  const first = stock(map.donor, n => wanted.has(n)), loose = new Map([...first].map(([k, v]) => [k, M.parse(v)])), mats = new Set([...own.map(x => x.m), ...loose.values()].flatMap(m => m.materials.map(t => low(t.path).replace('.mtx', '.bmt')))), second = stock(map.donor, n => mats.has(n)), seen = {};
  const layers = new Map(), names = new Map([...second].map(([k, b]) => { const v = view(require(path.join(MOD, 'kit/f40/wheel-material/bmt.js')).parse(b)), t = Object.entries(v.textures).filter(([, f]) => /\.(dds|tga)$/i.test(f)), best = t.find(([n]) => /diffuse|albedo|colou?r|base/i.test(n)) || t[0], extra = k => v.textures[k] && low(v.textures[k]), more = { broad: v.shader === 'road_dbv.fx' && extra('detailDSTexture'), bumps: v.shader === 'road_dbv.fx' ? v.params.broadNormalStrength && extra('broadNormalTexture') : ours.size && extra('normalTexture'), shine: v.shader !== 'road_dbv.fx' && ours.has(extra('specularTexture')) && extra('specularTexture') }; layers.set(k, more); return [k, best && [best[1], ...(v.shader === 'overlay.fx' ? [v.textures.blendTexture] : [])].map(f => low(f).replace(/\.tga$/, '.dds'))]; })), files = new Set([...[...names.values()].flat(), ...[...layers.values()].flatMap(l => Object.values(l)).filter(Boolean)]), third = stock(map.donor, n => files.has(n));
  // Paint has two pictures: the colour, and in the second one how much it covers.
  const both = (a, b) => a.map(p => { const q = b.reduce((x, y) => Math.abs(y.w - p.w) < Math.abs(x.w - p.w) ? y : x), d = Buffer.from(p.d); for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) d[4 * (y * p.w + x) + 3] = q.d[4 * (Math.floor(y * q.h / p.h) * q.w + Math.floor(x * q.w / p.w))]; return { ...p, d }; });
  const pic = mat => { const [f, g] = names.get(low(mat).replace('.mtx', '.bmt')) || []; if (!f || !third.has(f)) return null; return seen[f + g] ||= g && third.has(g) ? both(picture(third.get(f), skip), picture(third.get(g), skip)) : picture(third.get(f), skip); }, one = f => f && third.has(f) ? seen[f] ||= picture(third.get(f), skip) : null;
  const give = (m, to = p => p, turn = v => v, tint) => { for (const t of m.materials) { const g = Object.fromEntries(m.streams.map(s => [M.nameOf(s), s.data])), n = m.vertexCount, F = (b, k) => b && Float32Array.from({ length: k * n }, (_, i) => b.readFloatLE(4 * i)), pos = F(g.position, 3), nor = F(g.normal, 3), kind = path.posix.basename(low(t.path), '.mtx');
    const positions = new Float32Array(3 * n), normals = new Float32Array(3 * n); for (let i = 0; i < n; i++) { positions.set(to([pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]]), 3 * i); normals.set(turn([nor[3 * i], nor[3 * i + 1], nor[3 * i + 2]]), 3 * i); }
    const paint = /whitelines|gridstripes|seams|seam_edge|yard_(white|yellow|rubber|seam|repair|spots)/.test(kind), road = /road|runoff|yard_tarmac/.test(kind), more = layers.get(low(t.path).replace('.mtx', '.bmt')) || {}, bumps = g.alongU && one(more.bumps); parts.push({ kind, broad: road ? one(more.broad) : null, uv1: road && F(g.uv1, 2), bumps, shine: one(more.shine), along: bumps && Float32Array.from({ length: 6 * n }, (_, i) => g[i % 6 < 3 ? 'alongU' : 'alongV'].readFloatLE(4 * (3 * Math.floor(i / 6) + i % 3))), shade: road && g.colour && Float32Array.from({ length: 3 * n }, (_, i) => g.colour[4 * Math.floor(i / 3) + 2 - i % 3] * 1.5), positions, normals, indices: Array.from(t.indices), uv: F(g.uv0, 2), grey: g.colour && !road && Float32Array.from({ length: n }, (_, i) => paint ? g.colour[4 * i] * 128 / 255 : 128), alpha: paint && g.colour && Float32Array.from({ length: n }, (_, i) => g.colour[4 * i + 3]), picture: pic(t.path), over: paint, cut: /fence/.test(kind), see: road || /terrain|wall_conc|hut|yard_(concrete|box|trailer)/.test(kind) ? false : undefined, tint, bright: /terrain/.test(kind) ? 0.8 : /whitelines/.test(kind) ? 1.1 : 1 }); } };
  for (const { m } of own) give(m);
  for (const o of scene.objects) { const n = o.node; if (n.type === 'OBJECT' || n.type === 'LIGHT') continue; const m = n.matrices[0], f = plain(o); if (f && loose.has(low(f))) { give(loose.get(low(f)), v => S.toWorld(m, v), v => S.spin(m.turn, v)); continue; }
    for (const p of standIn(n.name, o.vhf || '', n.sphere)) { for (let i = 0; i < p.positions.length; i += 3) { p.positions.splice(i, 3, ...S.toWorld(m, p.positions.slice(i, i + 3))); p.normals.splice(i, 3, ...S.spin(m.turn, p.normals.slice(i, i + 3))); } parts.push(p); } }
  for (const c of cones) { const m = loose.get(`tracks/_data/dynamic/${c.model}.meb`), at = v => [0, 1, 2].map(i => v[0] * c.m[i] + v[1] * c.m[4 + i] + v[2] * c.m[8 + i]); if (m) give(m, v => at(v).map((x, i) => x + c.m[12 + i]), at, /green/.test(c.model) ? [0.3, 1.5, 0.5] : [2, 0.62, 0.3]); }
  return parts.sort((a, b) => !!a.over - !!b.over || (a.over ? level(a) - level(b) : 0));
}
const level = p => p.positions[1];

// ---- menu pictures ----
// Where the photo is taken from, if the map does not say so itself ("photo": { eye, at, fov }).
const VIEW = { eye: [-120, 45, 60], at: [-240, 0, 160], fov: 62 };
function pictures(map, plan) {
  const [w, l] = map.size, out = [], box = [-w / 2, -l / 2, w / 2, l / 2];
  // A plain drawing of the lot: edge, bays, course and lap. cx, cy: middle, s: pixels per metre, slant: how far the far side leans back.
  const chart = (W, H, s, { slant = 1, clear = true, disc } = {}) => { const d = Buffer.alloc(4 * W * H), px = (x, y, c, a) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const o = 4 * (y * W + x), b = a / 255; for (let k = 0; k < 3; k++) d[o + k] = d[o + k] * (1 - b) + c[k] * b; d[o + 3] = Math.max(d[o + 3], a); };
    const to = (x, z) => [W / 2 + x * s, H / 2 - z * s * slant], line = (P, width, c, a = 255) => { for (let i = 1; i < P.length; i++) { const [A, B] = [to(...P[i - 1]), to(...P[i])], n = Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) * 2) || 1; for (let k = 0; k <= n; k++) { const x = A[0] + (B[0] - A[0]) * k / n, y = A[1] + (B[1] - A[1]) * k / n, h = width / 2; for (let v = Math.floor(y - h); v <= y + h; v++) for (let u = Math.floor(x - h); u <= x + h; u++) if (Math.hypot(u + 0.5 - x, v + 0.5 - y) <= h) px(u, v, c, a); } } };
    if (disc) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.hypot(x - W / 2, y - H / 2) < W / 2 - 4) px(x, y, [30, 33, 40], 255);
    const [a, b] = [to(box[0], box[3]), to(box[2], box[1])]; if (!disc) for (let y = a[1]; y < b[1]; y++) for (let x = a[0]; x < b[0]; x++) px(x, y, [70, 74, 84], 255);
    const edge = [[box[0], box[1]], [box[0], box[3]], [box[2], box[3]], [box[2], box[1]], [box[0], box[1]]]; line(edge, Math.max(2, W / 300), [232, 234, 240]);
    for (const p of plan.props) if (!plan.donor.props[p.what].tree && Math.abs(p.at[0]) < w / 2) line([[p.at[0], p.at[2]], [p.at[0] + 0.1, p.at[2]]], Math.max(2, 5 * s), [150, 156, 170]);
    line([...plan.loop, plan.loop[0]].map(p => [p.pos[0], p.pos[2]]), Math.max(3, W / 170), [240, 240, 244]); for (const c of plan.cones) line([[c.at[0], c.at[2]], [c.at[0] + 0.1, c.at[2]]], Math.max(3, W / 200), /green/.test(c.model) ? [70, 220, 110] : [255, 96, 40]);
    const g = plan.lines.start, r = [g.dir[1], -g.dir[0]]; line([-12, 12].map(k => [g.pos[0] + r[0] * k, g.pos[2] + r[1] * k]), Math.max(3, W / 200), [255, 220, 60]); return { w: W, h: H, d }; };
  const n = map.name; out.push([`GUI/TrackLogos/${n}.dds`, ddsWrite(chart(256, 256, 226 / Math.hypot(w, l), { disc: true }))], [`GUI/TrackMaps/${n}.dds`, ddsWrite(chart(1024, 512, 940 / w * Math.min(1, 480 / (l * 940 / w))), { dxt5: true })], [`GUI/TrackMaps3D/${n}.dds`, ddsWrite(chart(1024, 512, 960 / w, { slant: 0.62 }), { mips: 3 })]);
  return out;
}
function photo(name, get, map) { const [W, H] = [1920, 1080], img = half(draw(load(name, get, map, 'SUM', 1), map.photo || VIEW, 2 * W, 2 * H), 2 * W, 2 * H), d = Buffer.alloc(4 * W * H, 255); for (let i = 0; i < W * H; i++) for (let k = 0; k < 3; k++) d[4 * i + k] = img[3 * i + k]; return ddsWrite({ w: W, h: H, d }); }

module.exports = { picture, draw, load, pictures, photo };
if (require.main === module) {
  const args = process.argv.slice(2), take = (f, other) => { const i = args.indexOf(f); return i < 0 ? other : args.splice(i, 2)[1]; }, nums = s => s && s.split(',').map(Number), dir = path.resolve(take('--dir', path.join(MOD, 'build/maps'))), top = nums(take('--top')), eye = nums(take('--eye')) || VIEW.eye, at = nums(take('--at')) || VIEW.at, fov = +take('--fov', 60), [W, H] = take('--size', '1600x900').split('x').map(Number), season = take('--season', 'SUM'), sun = nums(take('--sun')), [name, file] = args;
  const get = f => fs.readFileSync(path.join(dir, name, f)), map = JSON.parse(fs.readFileSync(path.join(MOD, `maps/${name}.json`), 'utf8')), parts = load(name, get, map, season);
  fs.writeFileSync(file, png(W, H, half(draw(parts, top ? { top, sun } : { eye, at, fov, sun }, 2 * W, 2 * H), 2 * W, 2 * H))); console.log(`${file}: ${parts.length} parts, pictures: ${[...new Set(parts.map(p => (p.kind || 'stand-in') + (p.picture ? '' : ' (none)')))].join(', ')}`);
}
