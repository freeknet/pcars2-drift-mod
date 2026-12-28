// Looks at the real near front wheel and works out, for every pixel of the sheet that shows a piece of it, how open the place is and how close to a sharp edge.
//   await bake()   { w, h, open, edge }  half the size of the sheet, 0 to 1 in Float32Array. open 1 = nothing in the way, edge 1 = right on a sharp edge
// Both come from rays: outwards into the air, and a few very short ones inwards. Inside solid metal those meet nothing, close to an edge they come out again.
'use strict';
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads'), { tracer, soupOf } = require('./trace.js'), L = require('./layout.js');
const W = L.SIZE / 2, H = W, OUT = 72, IN = 28, NEAR = 0.0022; // rays per pixel, length of the short ones
const ONE = 1 / L.SPOKES, PERIOD = { ring: [0, 2 * ONE], ring2: null, bowl: [0, ONE], lip: [0, ONE], barrel: [0, ONE] }; // pieces that repeat round the wheel: only one repeat is worked out, the rest is copied. ring2 is the same as ring

const spread = (i, n) => { const a = i * 2.39996323, z = (i + 0.5) / n; return [a, z]; };
function look({ soup, bright, spots }) { // bright: the first so many triangles are the polished lip, spots: x y z nx ny nz for each pixel
  const t = tracer(soup), n = spots.length / 6, open = new Float32Array(n), edge = new Float32Array(n), d = [0, 0, 0], o = [0, 0, 0];
  for (let p = 0; p < n; p++) {
    const [x, y, z, a, b, c] = spots.subarray(6 * p, 6 * p + 6), s = Math.abs(a) < 0.7 ? [1, 0, 0] : [0, 1, 0], tx = b * s[2] - c * s[1], ty = c * s[0] - a * s[2], tz = a * s[1] - b * s[0], l = 1 / Math.hypot(tx, ty, tz), T = [tx * l, ty * l, tz * l], B = [b * T[2] - c * T[1], c * T[0] - a * T[2], a * T[1] - b * T[0]];
    let sum = 0; const twist = (Math.imul(p, 2654435761) >>> 0) / 4294967296 * Math.PI * 2; o[0] = x + a * 2e-4; o[1] = y + b * 2e-4; o[2] = z + c * 2e-4;
    for (let i = 0; i < OUT; i++) { const [f, q] = spread(i, OUT), r = Math.sqrt(q), u = Math.sqrt(1 - q), e = r * Math.cos(f + twist), g = r * Math.sin(f + twist); for (let k = 0; k < 3; k++) d[k] = [a, b, c][k] * u + T[k] * e + B[k] * g; // more rays straight out than sideways
      const hit = t.first(o, d, 0.3); if (hit >= 0) sum += hit < bright ? 0.75 : 0.30 * Math.min(1, t.t / 0.09); /* light that comes back: much from the polished lip, a little from metal further away */ else sum += d[0] > 0 ? 1 : 0.25 + 0.75 * Math.exp(6 * d[0]) * 0.3; } // behind the wheel it is dark
    open[p] = sum / OUT;
    let out = 0; o[0] = x - a * 1.2e-4; o[1] = y - b * 1.2e-4; o[2] = z - c * 1.2e-4;
    for (let i = 0; i < IN; i++) { const [f, q] = spread(i, IN), u = 0.05 + 0.9 * q, r = Math.sqrt(1 - u * u), e = r * Math.cos(f + twist), g = r * Math.sin(f + twist); for (let k = 0; k < 3; k++) d[k] = -[a, b, c][k] * u + T[k] * e + B[k] * g; if (t.blocked(o, d, NEAR)) out++; }
    edge[p] = out / IN;
  }
  return { open, edge };
}

async function bake(parts, workers = 3) {
  parts ??= require('../parts/wheels.js').build({ stance: require('../stance.json'), detail: 'near', finish: 'own' }).filter(p => p.slot === 'WHEEL_LF');
  parts = [...parts.filter(p => p.finish === 'polish'), ...parts.filter(p => !/polish|dark/.test(p.finish))]; const soup = soupOf(parts), bright = parts[0].indices.length / 3, at = new Float32Array(6 * W * H), full = new Uint8Array(W * H), owner = new Uint8Array(W * H), names = Object.keys(L.RECT);
  names.forEach((n, i) => { const [x, y, w, h] = L.RECT[n]; for (let v = y >> 1; v < y + h >> 1; v++) for (let u = x >> 1; u < x + w >> 1; u++) owner[v * W + u] = i + 1; });
  for (const p of parts) for (let q = 0; q < p.indices.length; q += 3) { // place, direction of every pixel. The first copy of a piece wins
    const I = p.indices.slice(q, q + 3), P = I.map(i => [p.uvs[2 * i] * W, p.uvs[2 * i + 1] * H]), area = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[1][1] - P[0][1]) * (P[2][0] - P[0][0]); if (Math.abs(area) < 1e-6) continue;
    const mine = owner[Math.min(H - 1, Math.floor((P[0][1] + P[1][1] + P[2][1]) / 3)) * W + Math.min(W - 1, Math.floor((P[0][0] + P[1][0] + P[2][0]) / 3))], slack = Math.min(0.5, 0.7 / Math.sqrt(Math.abs(area)));
    for (let v = Math.max(0, Math.floor(Math.min(P[0][1], P[1][1], P[2][1]) - 1)); v <= Math.min(H - 1, Math.max(P[0][1], P[1][1], P[2][1]) + 1); v++) for (let u = Math.max(0, Math.floor(Math.min(P[0][0], P[1][0], P[2][0]) - 1)); u <= Math.min(W - 1, Math.max(P[0][0], P[1][0], P[2][0]) + 1); u++) {
      const k = v * W + u, X = u + 0.5, Y = v + 0.5; if (full[k] === 2 || owner[k] !== mine) continue;
      const a = ((P[1][0] - X) * (P[2][1] - Y) - (P[1][1] - Y) * (P[2][0] - X)) / area, b = ((P[2][0] - X) * (P[0][1] - Y) - (P[2][1] - Y) * (P[0][0] - X)) / area, c = 1 - a - b, inside = a >= -1e-4 && b >= -1e-4 && c >= -1e-4; if (!inside && (full[k] || a < -slack || b < -slack || c < -slack)) continue;
      const m = [Math.max(0, a), Math.max(0, b), Math.max(0, c)], sum = m[0] + m[1] + m[2]; for (let j = 0; j < 6; j++) { const from = j < 3 ? p.positions : p.normals; at[6 * k + j] = (m[0] * from[3 * I[0] + j % 3] + m[1] * from[3 * I[1] + j % 3] + m[2] * from[3 * I[2] + j % 3]) / sum; }
      const l = Math.hypot(at[6 * k + 3], at[6 * k + 4], at[6 * k + 5]) || 1; for (let j = 3; j < 6; j++) at[6 * k + j] /= l; full[k] = inside ? 2 : 1;
    }
  }
  const list = []; names.forEach((n, i) => { if (PERIOD[n] === null) return; const [x, y, w, h] = L.RECT[n], reach = PERIOD[n] ? w * PERIOD[n][1] : w; for (let v = y >> 1; v < y + h >> 1; v++) for (let u = x >> 1; u < x + reach + 2 >> 1; u++) if (full[v * W + u] && owner[v * W + u] === i + 1) list.push(v * W + u); });
  const open = new Float32Array(W * H).fill(-1), edge = new Float32Array(W * H), each = 6000, jobs = []; for (let i = 0; i < list.length; i += each) jobs.push(list.slice(i, i + each));
  await Promise.all(Array.from({ length: workers }, () => new Promise((ok, bad) => {
    const w = new Worker(__filename, { workerData: { bakeSoup: soup, bright } }); let mine; const next = () => { mine = jobs.shift(); if (!mine) { w.terminate(); return ok(); } const spots = new Float32Array(6 * mine.length); mine.forEach((k, i) => spots.set(at.subarray(6 * k, 6 * k + 6), 6 * i)); w.postMessage(spots); };
    w.on('message', r => { mine.forEach((k, i) => { open[k] = r.open[i]; edge[k] = r.edge[i]; }); next(); }).on('error', bad); next();
  })));
  for (const [n, p] of Object.entries(PERIOD)) if (p) { const [x, y, w, h] = L.RECT[n].map(v => v >> 1), step = w * p[1]; for (let v = 0; v < h; v++) for (let u = Math.ceil(step); u < w; u++) { const from = (y + v) * W + x + Math.floor(u % step), to = (y + v) * W + x + u; open[to] = open[from]; edge[to] = edge[from]; } }
  { const [x, y, w, h] = L.RECT.ring.map(v => v >> 1), y2 = L.RECT.ring2[1] >> 1; for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) { open[(y2 + v) * W + u] = open[(y + v) * W + u]; edge[(y2 + v) * W + u] = edge[(y + v) * W + u]; } }
  // Noise out, and the last value carried outwards into empty pixels, so that no edge of a piece picks up another colour.
  for (let i = 0; i < 2; i++) for (const m of [open, edge]) { const old = m.slice(); for (let v = 1; v < H - 1; v++) for (let u = 1; u < W - 1; u++) { const k = v * W + u; if (open[k] < 0) continue; let s = 0, n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = k + b * W + a; if (open[q] < 0 || owner[q] !== owner[k]) continue; const g = (2 - Math.abs(a)) * (2 - Math.abs(b)) * (Math.abs(old[q] - old[k]) < 0.25 ? 1 : 0.15); s += g * old[q]; n += g; } m[k] = s / n; } }
  for (let i = 0; i < 10; i++) { const old = open.slice(), was = edge.slice(); for (let v = 1; v < H - 1; v++) for (let u = 1; u < W - 1; u++) { const k = v * W + u; if (old[k] >= 0) continue; let s = 0, e = 0, n = 0; for (const q of [k - 1, k + 1, k - W, k + W]) if (old[q] >= 0) { s += old[q]; e += was[q]; n++; } if (n) { open[k] = s / n; edge[k] = e / n; } } }
  for (let k = 0; k < W * H; k++) if (open[k] < 0) open[k] = 1;
  return { w: W, h: H, open, edge };
}
module.exports = { bake };
if (!isMainThread && workerData && workerData.bakeSoup) parentPort.on('message', spots => parentPort.postMessage(look({ soup: workerData.bakeSoup, bright: workerData.bright, spots })));
