// Draws one picture of wheels with the real textures: our own ray tracer and a guess at outdoor light, not the game. preview.js uses it.
//   await shot({ finish, corners, blur, car, eye, at, fov, w, h, ss, sun, shade })   RGB bytes, w x h
// finish 'own' (our textures) or 'stock' (parts sheet of the game). corners: ['LR'] shows that wheel with its middle at 0,0,0; with car: true all four stand in
// their places with the kit round them. As in the game, metal mirrors only sky and ground, never the wheel itself. Sun shadows are real.
'use strict';
const fs = require('fs'), path = require('path'), { Worker, isMainThread, workerData, parentPort } = require('worker_threads'), dds = require('./dds.js'), { tracer, soupOf } = require('./trace.js'), wheels = require('../parts/wheels.js'), stance = require('../stance.json');
const MOD = path.join(__dirname, '..', '..', '..'), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const LIN = Float64Array.from({ length: 256 }, (_, v) => (v / 255) ** 2.2), step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;

// What a surface mirrors: asphalt, a dark line of trees and houses, bright haze, blue sky, one white cloud. Softer on rough surfaces.
function around(R, rough) {
  const w = 0.025 + rough * 0.85, up = step(-w, w, R[1] - 0.015), a = Math.atan2(R[0], R[2]), sky = step(0, 0.9, R[1]), top = 0.10 + 0.07 * Math.sin(3 * a + 1) + 0.04 * Math.sin(11 * a), tree = (1 - step(top - w * 0.5, top + w * 0.7, R[1])) * step(-w * 0.8, w * 0.8, R[1]) * (0.82 - 0.55 * rough), cloud = Math.exp(-(((R[1] - 0.66 - 0.1 * Math.sin(2 * a)) / (0.10 + w * 0.6)) ** 2)) * (1 - 0.65 * rough) * step(-0.5, 0.7, Math.sin(a * 2 + 0.6)), low = 0.55 + 0.75 * step(-0.95, 0, R[1]);
  return [[0.215, 0.80 - 0.52 * sky, 0.045], [0.205, 0.86 - 0.42 * sky, 0.055], [0.19, 0.94 - 0.24 * sky, 0.040]].map(([g, s, t]) => mix(mix(g * low, s * 1.12, up), t, tree) + cloud * 1.35);
}
function dxt1(b) { // the largest picture of a .dds of the simplest kind, the parts sheet's colours
  const h = b.readUInt32LE(12), w = b.readUInt32LE(16), px = Buffer.alloc(w * h * 4, 255), rgb = c => [(c >> 11) * 255 / 31, (c >> 5 & 63) * 255 / 63, (c & 31) * 255 / 31];
  for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const at = 128 + 8 * (y / 4 * (w / 4) + x / 4), c0 = b.readUInt16LE(at), c1 = b.readUInt16LE(at + 2), bits = b.readUInt32LE(at + 4), A = rgb(c0), B = rgb(c1), four = c0 > c1, C = [A, B, A.map((v, k) => four ? (2 * v + B[k]) / 3 : (v + B[k]) / 2), A.map((v, k) => four ? (v + 2 * B[k]) / 3 : 0)]; for (let i = 0; i < 16; i++) { const c = C[bits >>> 2 * i & 3], p = 4 * ((y + (i >> 2)) * w + x + (i & 3)); for (let k = 0; k < 3; k++) px[p + k] = c[k]; } }
  return { w, h, px };
}
const levels = f => { const b = fs.readFileSync(f), all = [b.toString('latin1', 84, 88) === 'DXT1' ? dxt1(b) : dds.read(b)]; while (all.at(-1).w > 8) all.push(dds.half(all.at(-1))); return all; };
function read(list, u, v, lod) { // one of the smaller copies when the picture is far away, smooth between pixels
  const t = list[Math.min(list.length - 1, Math.max(0, Math.round(lod)))], x = u * t.w - 0.5, y = v * t.h - 0.5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, X = k => ((i + k) % t.w + t.w) % t.w, Y = k => ((j + k) % t.h + t.h) % t.h, o = [0, 0, 0, 0]; for (const [p, q, w] of [[0, 0, (1 - a) * (1 - b)], [1, 0, a * (1 - b)], [0, 1, (1 - a) * b], [1, 1, a * b]]) { const k = 4 * (Y(q) * t.w + X(p)); for (let c = 0; c < 4; c++) o[c] += w * t.px[k + c]; } return o;
}

const PLAIN = { tread: { diff: [21, 21, 22], spec: [52, 52, 52, 22] }, disc: { diff: [56, 54, 52], spec: [128, 126, 124, 90] }, caliper: { diff: [30, 30, 32], spec: [70, 70, 70, 80] }, floor: { diff: [92, 91, 88], spec: [30, 30, 30, 10] }, paint: { diff: [168, 12, 16], spec: [92, 60, 60, 240] }, carbon: { diff: [15, 15, 17], spec: [66, 66, 70, 200] }, plastic: { diff: [18, 18, 19], spec: [50, 50, 52, 70] }, metal: { diff: [70, 71, 74], spec: [180, 181, 184, 140] }, glow: { diff: [120, 14, 10], spec: [80, 60, 60, 220] }, hull: { diff: [150, 12, 16], spec: [90, 60, 60, 240] }, glass: { diff: [10, 12, 14], spec: [110, 112, 116, 250] }, dark: { diff: [9, 9, 10], spec: [22, 22, 22, 20] } };
PLAIN.paint_body = PLAIN.paint; PLAIN.tail = PLAIN.glow; PLAIN.lamp = PLAIN.metal; for (const n of ['well', 'gap', 'inside', 'trim']) PLAIN[n] = PLAIN.dark; for (const n of ['ring', 'cover']) PLAIN[n] = PLAIN.plastic;
function scene({ finish = 'own', corners = ['LR'], detail = 'near', blur, car, brakes = true }) {
  let list = blur ? [...wheels.buildBlur({ stance, detail, finish }), ...wheels.build({ stance, detail, finish }).filter(p => /^TIRE/.test(p.slot))] : wheels.build({ stance, detail, finish }); list = list.filter(p => corners.includes(p.parent.slice(6)));
  const out = []; for (const p of list) {
    const id = p.parent.slice(6), w = id[1] === 'R' ? stance.rear : stance.front, side = id[0] === 'L' ? 1 : -1, move = car ? [w.centreX * side, w.y, w.z] : [0, 0, 0], q = { ...p, positions: p.positions.map((v, i) => v + move[i % 3]), sheet: 'plain', plain: PLAIN.tread };
    if (p.streams && p.streams.uvw0) { q.sheet = blur ? 'ownBlur' : 'own'; q.uv = p.streams.uvw0.filter((_, i) => i % 3 < 2); } else if (p.streams) { q.sheet = 'stock'; q.uv = p.streams.uv0; } if (p.streams) q.col = p.streams.colour;
    if (/WALL/.test(p.name)) { const n = p.positions.length / 3, r = Array.from({ length: n }, (_, i) => Math.hypot(p.positions[3 * i + 1], p.positions[3 * i + 2])), lo = Math.min(...r), hi = Math.max(...r); q.sheet = finish !== 'own' ? 'plain' : blur ? 'tyreBlur' : 'tyre'; q.uv = r.flatMap((v, i) => { const [x, y, z] = p.positions.slice(3 * i, 3 * i + 3), k = (0.375 + 0.115 * (v - lo) / (hi - lo)) / v; return [0.5 + (x < 0 ? -1 : 1) * k * z, 0.5 - k * y]; }); } // as tools/mesh.js does it
    out.push(q);
  }
  if (brakes) for (const id of corners) { // stand-ins for the brakes of the game, so that the windows show something
    const rear = id[1] === 'R', w = rear ? stance.rear : stance.front, side = id[0] === 'L' ? 1 : -1, move = car ? [w.centreX * side, w.y, w.z] : [0, 0, 0], X = rear ? 0.0811 : 0.0384, P = [], N = [], I = [], n = 72; for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI; for (const r of [0.095, 0.178]) { P.push(X * side + move[0], r * Math.cos(a) + move[1], r * Math.sin(a) + move[2]); N.push(side, 0, 0); } if (i < n) I.push(2 * i, 2 * i + 1, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 2); }
    out.push({ name: 'disc', positions: P, normals: N, indices: I, sheet: 'plain', plain: PLAIN.disc, both: true, dim: 0.42 });
    const back = -w.width / 2 + 0.05, flat = (x, r0, r1, plain) => { const c = [], m = [], q = []; for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI; for (const r of [r0, r1]) { c.push(x * side + move[0], r * Math.cos(a) + move[1], r * Math.sin(a) + move[2]); m.push(side, 0, 0); } if (i < n) q.push(2 * i, 2 * i + 1, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 2); } out.push({ name: 'behind', positions: c, normals: m, indices: q, sheet: 'plain', plain, both: true, dim: 0.5 }); }; flat(X - 0.03, 0.001, 0.094, PLAIN.disc); flat(back, 0.001, 0.215, PLAIN.dark);
  }
  if (car) out.push(...car.map(p => ({ ...p, sheet: 'plain', plain: PLAIN[p.material] || PLAIN.plastic, both: true, dim: 0.9 })));
  if (car) out.push({ name: 'floor', positions: [-9, 0, -9, -9, 0, 9, 9, 0, 9, 9, 0, -9], normals: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], indices: [0, 1, 2, 0, 2, 3], sheet: 'plain', plain: PLAIN.floor, both: true });
  return out;
}

function painter(o) { // returns a function that draws the rows from..to of the picture
  const { eye, at, fov = 30, w, h, ss = 2, sun: S = [0.62, 0.75, -0.42], shade = 1, back = [0.50, 0.54, 0.58] } = o, parts = scene(o), T = tracer(soupOf(parts)), owner = []; parts.forEach((p, i) => { for (let t = 0; t < p.indices.length; t += 3) owner.push(i, t); });
  const tex = (n, k) => levels(path.join(__dirname, `vehicles/textures/drift_f40_${n}_${k}.dds`)), stock = k => levels(path.join(MOD, `extracted/Ferrari_F40_LM/vehicles/textures/ferrari_f40lm_misc_${k}.dds`)), make = { own: () => ({ diff: tex('wheel', 'diff'), spec: tex('wheel', 'spec'), nmp: tex('wheel', 'nmp8888') }), ownBlur: () => ({ diff: tex('wheel', 'blur_diff'), spec: tex('wheel', 'blur_spec') }), tyre: () => ({ diff: tex('tire', 'diff'), spec: tex('tire', 'spec'), nmp: tex('tire', 'nmp8888') }), tyreBlur: () => ({ diff: tex('tire', 'blur_diff'), spec: tex('tire', 'blur_spec') }), stock: () => ({ diff: stock('diff'), spec: stock('spec') }) }, sheets = {};
  for (const p of parts) if (make[p.sheet]) sheets[p.sheet] ??= make[p.sheet]();
  const SUN = unit(S), f = unit(sub(at, eye)), r = unit(cross([0, 1, 0], f)), u = cross(f, r), s = h * ss / 2 / Math.tan(fov * Math.PI / 360);
  const look = (o, d, depth) => {
    const hit = T.first(o, d); if (hit < 0) return back.map(v => v * (1 + 0.55 * d[1])); const t0 = T.t, k1 = T.u, k2 = T.v, k0 = 1 - k1 - k2, p = parts[owner[2 * hit]], q = owner[2 * hit + 1], a = p.indices[q], b = p.indices[q + 1], c = p.indices[q + 2], P = [0, 1, 2].map(k => o[k] + d[k] * t0), at3 = (m, i) => [m[3 * i], m[3 * i + 1], m[3 * i + 2]], e1 = sub(at3(p.positions, b), at3(p.positions, a)), e2 = sub(at3(p.positions, c), at3(p.positions, a)), G = cross(e1, e2);
    const through = 1e-5; if (!p.both && dot(G, d) >= 0) return depth > 6 ? [0, 0, 0] : look(P.map((v, k) => v + d[k] * through), d, depth + 1); // faces turned away are not drawn, as in the game
    let N = unit([0, 1, 2].map(k => k0 * p.normals[3 * a + k] + k1 * p.normals[3 * b + k] + k2 * p.normals[3 * c + k])), D, sp, alpha = 1; if (p.both && dot(N, d) > 0) N = N.map(v => -v); const flat = N;
    if (p.uv && sheets[p.sheet]) {
      const uv = p.uv, sh = sheets[p.sheet], u1 = uv[2 * b] - uv[2 * a], v1 = uv[2 * b + 1] - uv[2 * a + 1], u2 = uv[2 * c] - uv[2 * a], v2 = uv[2 * c + 1] - uv[2 * a + 1], area = u1 * v2 - u2 * v1, U = uv[2 * a] + k1 * u1 + k2 * u2, V = uv[2 * a + 1] + k1 * v1 + k2 * v2, lod = Math.log2(Math.max(1e-9, Math.sqrt(Math.abs(area) / (Math.hypot(...G) || 1e-12)) * t0 / s / Math.max(0.35, Math.abs(dot(N, d))) * sh.diff[0].w)) + 0.2;
      D = read(sh.diff, U, V, lod); sp = read(sh.spec, U, V, lod - Math.log2(sh.diff[0].w / sh.spec[0].w)); alpha = p.sheet === 'ownBlur' && p.finish === 'fan' ? D[3] / 255 : 1;
      if (sh.nmp && Math.abs(area) > 1e-14) { const m = read(sh.nmp, U, V, lod - Math.log2(sh.diff[0].w / sh.nmp[0].w)), X = unit([0, 1, 2].map(k => (e1[k] * v2 - e2[k] * v1) / area)), Y = unit([0, 1, 2].map(k => (e2[k] * u1 - e1[k] * u2) / area)), nx = (m[0] - 128) / 127, ny = (m[1] - 128) / 127; N = unit(N.map((v, k) => v * Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny)) + nx * X[k] + ny * Y[k])); }
    } else { D = p.plain.diff; sp = p.plain.spec; }
    const nv = Math.max(0.02, -dot(N, d)), gloss = Math.min(1, sp[3] / 255), rough = (1 - gloss) ** 1.3 * 0.75, pw = 2 ** (gloss * 8) * 4, ao = (p.col ? (k0 * p.col[4 * a] + k1 * p.col[4 * b] + k2 * p.col[4 * c]) / 255 * 1.74 : p.dim || 0.85) * shade, R = [0, 1, 2].map(k => d[k] + 2 * nv * N[k]), E = around(R, rough), nl = Math.max(0, dot(N, SUN)), lit = nl > 0 && dot(flat, SUN) > -0.1 && !T.blocked(P.map((v, k) => v + flat[k] * 4e-4), SUN) ? nl : 0, H = unit([0, 1, 2].map(k => SUN[k] - d[k])), spot = lit ? Math.min(3, Math.max(0, dot(N, H)) ** pw * (pw + 2) / 8 * 0.42 * lit) : 0, edge = 0.90 + 0.5 * (1 - nv) ** 5, sky = 0.5 + 0.5 * N[1];
    const col = [0, 1, 2].map(k => { const dd = LIN[Math.round(D[k])], ss = LIN[Math.round(sp[k])]; return dd * ((0.18 + [0.40, 0.46, 0.55][k] * sky) * ao + [1.32, 1.24, 1.10][k] * lit) + ss * (0.60 * E[k] * edge * Math.min(1.05, 0.10 + 0.95 * ao) + [1.05, 1, 0.9][k] * spot); });
    if (alpha < 0.995 && depth < 7) { const behind = look(P.map((v, k) => v + d[k] * through), d, depth + 1); return col.map((v, k) => mix(behind[k], v, alpha)); } return col;
  };
  return (from, to) => { const out = new Float32Array((to - from) * w * 3); for (let y = from; y < to; y++) for (let x = 0; x < w; x++) for (let j = 0; j < ss * ss; j++) { const X = (x * ss + j % ss + 0.5 - w * ss / 2) / s, Y = (h * ss / 2 - y * ss - Math.floor(j / ss) - 0.5) / s, c = look(eye, unit([0, 1, 2].map(k => f[k] + r[k] * X + u[k] * Y)), 0), i = 3 * ((y - from) * w + x); for (let k = 0; k < 3; k++) out[i + k] += c[k] / (1 + 0.16 * c[k]) / ss / ss; }
  return out; };
}
async function shot(o, workers = 3) {
  const { w, h } = o, img = Buffer.alloc(w * h * 3), rows = Array.from({ length: Math.ceil(h / 40) }, (_, i) => i * 40), bands = Array.from({ length: workers }, (_, i) => rows.filter((_, j) => j % workers === i));
  await Promise.all(bands.map(list => new Promise((ok, bad) => { let left = list.length; if (!left) return ok(); new Worker(__filename, { workerData: { shot: o, list } }).on('message', ([y, data]) => { for (let i = 0; i < data.length; i++) img[3 * y * w + i] = 255 * Math.min(1, Math.max(0, data[i] * 1.12)) ** (1 / 2.2); if (!--left) ok(); }).on('error', bad); }))); return img;
}
module.exports = { shot };
if (!isMainThread && workerData && workerData.shot) { const rows = painter(workerData.shot); for (const y of workerData.list) parentPort.postMessage([y, rows(y, Math.min(workerData.shot.h, y + 40))]); }
