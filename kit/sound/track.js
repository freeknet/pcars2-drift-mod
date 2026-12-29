// Finds the crank angle in a recording of an engine: first the revs, then the exact angle. With it a pull can be flattened to steady revs.
const { FS, TAU, power, clamp, read } = require('./dsp.js');

// The revs over time. A comb over the firing order is laid on each spectrum, and the best path without jumps wins (Viterbi).
//   main   firing order: 3 for a six, 2 for a four      lo, hi  rpm      rate  fastest change, share per second
function revs(x, { main, lo, hi, from = 0, to = x.length / FS, size = 8192, hop = 960, rate = 1.6, top = 2400, half = .35, guide = null }) {
  const STEP = 1.004, cand = []; for (let r = lo; r <= hi; r *= STEP) cand.push(r);
  const df = FS / size, rows = [], times = [];
  for (let s = Math.round(from * FS); s + size <= Math.min(x.length, to * FS); s += hop) {
    const L = power(x, s, size).map(v => 10 * Math.log10(v + 1e-12)), n = Math.ceil(top / df) + 40, floor = new Float64Array(n);
    for (let k = 0; k < n; k++) { const a = []; for (let j = Math.max(1, k - 24); j <= k + 24; j += 2) a.push(L[j]); a.sort((p, q) => p - q); floor[k] = a[a.length >> 1]; }
    const see = f => { const q = f / df, i = Math.floor(q); return clamp(L[i] * (1 - q + i) + L[i + 1] * (q - i) - floor[Math.round(q)], -3, 25); }, t = (s + size / 2) / FS; times.push(t);
    rows.push(cand.map(r => { let sum = 0, w = 0; for (let k = 1; k * main * r / 60 < top; k++) { const g = 1 / Math.sqrt(k); sum += g * see(k * main * r / 60) - half * g * see((k - .5) * main * r / 60); w += g; } let v = sum / w; if (guide) v -= 40 * Math.abs(Math.log(r / guide(t))); return v; }));
  }
  const reach = Math.max(1, Math.ceil(Math.log(1 + rate * hop / FS) / Math.log(STEP))), back = []; let best = rows[0].slice();
  for (let i = 1; i < rows.length; i++) { const next = [], from = new Int32Array(cand.length); for (let c = 0; c < cand.length; c++) { let b = -1e9; for (let j = Math.max(0, c - reach); j <= Math.min(cand.length - 1, c + reach); j++) { const v = best[j] - .12 * Math.abs(j - c); if (v > b) { b = v; from[c] = j; } } next[c] = b + rows[i][c]; } back.push(from); best = next; }
  let c = best.indexOf(Math.max(...best)); const path = [c]; for (let i = back.length - 1; i >= 0; i--) path.unshift(c = back[i][c]);
  return path.map((c, i) => ({ t: times[i], rpm: cand[c], score: rows[i][c] }));
}

// Crank angle in engine cycles (two turns) for every sample. `orders` are the notes used as a ruler, strongest first.
function angle(x, path, { orders, windows = [.12, .07, .05] }) {
  const a = Math.round(path[0].t * FS), b = Math.round(path.at(-1).t * FS), n = b - a, turns = new Float64Array(n); let j = 0, sum = 0;
  for (let i = 0; i < n; i++) { const t = (a + i) / FS; while (j < path.length - 2 && path[j + 1].t < t) j++; const k = (t - path[j].t) / (path[j + 1].t - path[j].t); turns[i] = sum; sum += (path[j].rpm + (path[j + 1].rpm - path[j].rpm) * k) / 60 / FS; }
  // Turn the note down to standing still, look how its angle drifts, and give that drift back to the crank angle. Shorter windows each time.
  for (const w of windows) {
    const hop = 240, len = Math.round(w * FS), m = Math.floor(n / hop), drift = new Float64Array(m), sure = new Float64Array(m);
    const series = orders.map(o => { const re = new Float64Array(m), im = new Float64Array(m); for (let q = 0; q < m; q++) { let r = 0, s = 0; for (let i = Math.max(0, q * hop - len); i < Math.min(n, q * hop + len); i += 4) { const h = .5 + .5 * Math.cos(Math.PI * (i - q * hop) / len), p = TAU * o * turns[i]; r += h * x[a + i] * Math.cos(p); s -= h * x[a + i] * Math.sin(p); } re[q] = r; im[q] = s; } return { o, re, im }; });
    // Speed of the drift from neighbour to neighbour, all notes weighted by their strength.
    let d = 0; for (let q = 1; q < m; q++) { let up = 0, down = 1e-9; for (const { o, re, im } of series) { const cr = re[q] * re[q - 1] + im[q] * im[q - 1], ci = im[q] * re[q - 1] - re[q] * im[q - 1], g = Math.hypot(cr, ci); up += g * o * Math.atan2(ci, cr) / TAU; down += g * o * o; } d += up / down; drift[q] = d; sure[q] = down; }
    for (let i = 0; i < n; i++) { const q = i / hop, k = Math.min(m - 2, Math.floor(q)); turns[i] += drift[k] + (drift[k + 1] - drift[k]) * Math.min(1, q - k); }
  }
  return { start: a, cycles: turns.map(v => v / 2) };
}

// Places (in samples) where each engine cycle starts, `parts` marks per cycle.
function marks({ start, cycles }, parts = 24) { const out = []; let i = 0; for (let k = 0; ; k++) { const want = k / parts; while (i < cycles.length - 1 && cycles[i + 1] < want) i++; if (i >= cycles.length - 1) break; out.push(start + i + (want - cycles[i]) / Math.max(1e-9, cycles[i + 1] - cycles[i])); } return out; }

// The recording as engine cycles of `points` samples each: flat revs, whatever the engine did.
function flatten(x, ang, points, parts = 24) {
  const m = marks(ang, parts), count = Math.floor((m.length - 1) / parts), y = new Float32Array(count * points), rpm = new Float64Array(count);
  for (let i = 0; i < y.length; i++) { const q = i / points * parts, k = Math.floor(q); y[i] = read(x, m[k] + (m[k + 1] - m[k]) * (q - k)); }
  for (let c = 0; c < count; c++) rpm[c] = 120 * FS / (m[(c + 1) * parts] - m[c * parts]);
  return { y, rpm, points, count, time: Array.from({ length: count }, (_, c) => m[c * parts] / FS) };
}
module.exports = { revs, angle, marks, flatten };
