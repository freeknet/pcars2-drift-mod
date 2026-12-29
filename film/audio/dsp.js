// Building blocks for sound made by calculation: oscillators, filters, saturation, reverb, limiter, loudness, WAV.
// A sound is always a list of channels, [mono] or [left, right], each a Float32Array. Times inside a sound are seconds, places in the film are samples.
// Every random number comes from a seed, so that a second run gives the same file.
'use strict';
const fs = require('node:fs');
const SR = 48000, BEAT = 20000, STEP = BEAT / 4, BAR = BEAT * 4, LEN = BAR * 48, TAU = Math.PI * 2; // 144 beats a minute fits 48 kHz without a remainder
const { sin, cos, exp, tan, tanh, abs, min, max, sqrt, PI, round, floor, ceil } = Math;
const hz = midi => 440 * 2 ** ((midi - 69) / 12), db = x => 10 ** (x / 20), clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, k) => a + (b - a) * k, geo = (a, b, k) => a * (b / a) ** clamp(k);
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const sound = (n, ch = 2) => Array.from({ length: ch }, () => new Float32Array(round(n)));
const gen = (n, f) => { const x = new Float32Array(round(n)); for (let i = 0; i < x.length; i++) x[i] = f(i / SR, i); return [x]; };
const hiss = (n, seed, ch = 1) => sound(n, ch).map((x, c) => { const r = rng(seed + c * 977); for (let i = 0; i < x.length; i++) x[i] = r() * 2 - 1; return x; });
const map = (b, f) => { for (const [c, x] of b.entries()) for (let i = 0; i < x.length; i++) x[i] = f(x[i], i / SR, c); return b; };
const vol = (b, f) => { if (typeof f === 'number') for (const x of b) for (let i = 0; i < x.length; i++) x[i] *= f; else { const n = b[0].length; for (let i = 0; i < n; i++) { const g = f(i / SR, i); for (const x of b) x[i] *= g; } } return b; };
const wide = b => b.length > 1 ? b : [b[0], b[0].slice()];
const peak = b => { let p = 0; for (const x of b) for (let i = 0; i < x.length; i++) if (abs(x[i]) > p) p = abs(x[i]); return p; };
const norm = (b, to = 1) => vol(b, to / (peak(b) || 1));
const flip = b => { b.forEach(x => x.reverse()); return b; };
const ends = (b, a = 0.001, r = 0.004) => { const T = b[0].length / SR; return vol(b, t => min(1, a ? t / a : 1, (T - t) / r)); }; // no sound may begin or stop with a step

// Lays a sound into a longer one. pan -1 (left) to 1 (right), equal power; a stereo sound is only balanced.
function lay(dst, b, at, g = 1, pan = 0) {
  at = round(at); const l = b.length > 1 ? min(1, 1 - pan) : cos((pan + 1) * PI / 4) * Math.SQRT2, r = b.length > 1 ? min(1, 1 + pan) : sin((pan + 1) * PI / 4) * Math.SQRT2;
  dst.forEach((d, c) => { const x = b[c] || b[0], k = g * (c ? r : l), e = min(x.length, d.length - at); for (let i = max(0, -at); i < e; i++) d[at + i] += x[i] * k; }); return dst;
}

// Wave tables with a limited number of overtones, one for each half octave: no aliasing at any pitch.
const TN = 4096;
function table(harmonic) {
  const mips = []; for (let h = 480; h >= 1; h /= Math.SQRT2) { const H = floor(h), re = new Float64Array(TN), im = new Float64Array(TN); for (let k = 1; k <= H; k++) { const [a, p = 0] = [].concat(harmonic(k)); re[k] = a * sin(p) / 2; im[k] = -a * cos(p) / 2; re[TN - k] = re[k]; im[TN - k] = -im[k]; } fft(re, im, true); const t = new Float32Array(TN + 1); for (let i = 0; i < TN; i++) t[i] = re[i] * TN; t[TN] = t[0]; mips.push({ H, t }); }
  return mips;
}
const pick = (tab, f) => { for (const m of tab) if (m.H * f <= 20500) return m.t; return tab[tab.length - 1].t; };

// v voices around one pitch, spread in pitch (cents) and in the room. f: hertz, or a function of time. pw: pulse width (two saws against each other).
function tone(n, { f, tab, v = 1, det = 0, width = 1, seed = 1, pw, phase }) {
  n = round(n); const C = 32, blocks = ceil(n / C) + 1, F = new Float64Array(blocks), r = rng(seed), out = sound(n, v > 1 ? 2 : 1); for (let i = 0; i < blocks; i++) F[i] = typeof f === 'function' ? f(i * C / SR) : f;
  for (let j = 0; j < v; j++) {
    const p = v > 1 ? j / (v - 1) * 2 - 1 : 0, ratio = 2 ** (det * (p + (v > 1 ? (r() - 0.5) * 0.5 / v : 0)) / 1200), rate = 0.13 + r() * 0.4, off = r() * TAU, side = (j % 2 ? 1 : -1) * width * (v > 1 ? 0.35 + 0.65 * abs(p) : 0), gl = cos((side + 1) * PI / 4) * Math.SQRT2 / sqrt(v), gr = sin((side + 1) * PI / 4) * Math.SQRT2 / sqrt(v), L = out[0], R = out[1]; let ph = phase ?? r();
    for (let b = 0, i = 0; i < n; b++) { const drift = v > 1 ? 1 + 0.0009 * sin(TAU * rate * i / SR + off) : 1, f0 = F[b] * ratio * drift, f1 = F[b + 1] * ratio * drift, t = pick(tab, max(f0, f1)), e = min(n, i + C); let inc = f0 / SR * TN, d = (f1 - f0) / SR * TN / C; const w = pw === undefined ? 0 : (typeof pw === 'function' ? pw(i / SR) : pw) * TN;
      let q = ph * TN; for (; i < e; i++) { const k = q | 0; let s = t[k] + (t[k + 1] - t[k]) * (q - k); if (w) { let q2 = q + w; if (q2 >= TN) q2 -= TN; const m = q2 | 0; s -= t[m] + (t[m + 1] - t[m]) * (q2 - m); } if (R) { L[i] += s * gl; R[i] += s * gr; } else L[i] += s; q += inc; inc += d; if (q >= TN) q -= TN; } ph = q / TN; }
  } return out;
}

// State variable filter without delay in its loop (trapezoid rule): stays in tune and stable while the frequency moves fast.
function filt(b, kind, fc, q = Math.SQRT1_2, gain = 0) {
  const move = typeof fc === 'function' || typeof q === 'function', A = 10 ** (gain / 40); let k, a1, a2, a3, m0, m1, m2;
  const set = t => { const f = clamp(typeof fc === 'function' ? fc(t) : fc, 8, SR * 0.47), Q = typeof q === 'function' ? q(t) : q; let g = tan(PI * f / SR); k = 1 / Q; if (kind === 'bell') k /= A; if (kind === 'low') g /= sqrt(A); if (kind === 'high') g *= sqrt(A); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
    [m0, m1, m2] = kind === 'lp' ? [0, 0, 1] : kind === 'hp' ? [1, -k, -1] : kind === 'bp' ? [0, k, 0] : kind === 'notch' ? [1, -k, 0] : kind === 'bell' ? [1, k * (A * A - 1), 0] : kind === 'low' ? [1, k * (A - 1), A * A - 1] : [A * A, k * (1 - A) * A, 1 - A * A]; };
  for (const x of b) { let s1 = 0, s2 = 0; set(0); for (let i = 0; i < x.length;) { if (move) set(i / SR); const e = min(x.length, i + 16); for (; i < e; i++) { const v0 = x[i], v3 = v0 - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; x[i] = m0 * v0 + m1 * v1 + m2 * v2; }
    if (abs(s1) + abs(s2) < 1e-14) s1 = s2 = 0; } } return b; // numbers near zero make the processor slow
}
const steep = (b, kind, fc, q = 1) => filt(filt(b, kind, fc, 0.54 * q), kind, fc, 1.31 * q); // 24 dB an octave

// Four times the samples while a curve bends the wave, so that the new overtones do not fold back. Linear phase, no delay: hits stay on the grid.
const OS = 4, HALF = 32, FIR = (() => { const bessel = x => { let s = 1, t = 1; for (let k = 1; k < 30; k++) { t *= (x / 2 / k) ** 2; s += t; } return s; }, h = new Float64Array(HALF * 2 + 1); let sum = 0; for (let i = -HALF; i <= HALF; i++) { const c = 0.92 / OS, w = bessel(8 * sqrt(1 - (i / (HALF + 0.5)) ** 2)) / bessel(8); h[i + HALF] = (i ? sin(PI * i * c) / (PI * i) : c) * w; sum += h[i + HALF]; } return h.map(v => v / sum); })();
const PH = Array.from({ length: OS }, (_, p) => { const t = new Float64Array(17); for (let j = 0; j < 17; j++) { const m = p - (j - 8) * OS + HALF; t[j] = m >= 0 && m <= 2 * HALF ? FIR[m] * OS : 0; } return t; }), PAD = new Float64Array(8192); // the same filter sorted by the place between two samples
function above(x, from, n, y) { // y[0] is the sample OS * from - HALF of the fast signal
  const M = n + 34; for (let i = 0; i < M; i++) PAD[i] = x[from - 16 + i] || 0;
  for (let i = 0, u = 0; i <= n + 16; i++) for (let p = 0; p < (i === n + 16 ? 1 : OS); p++, u++) { const h = PH[p]; let s = 0; for (let j = 0; j < 16; j += 4) s += PAD[i + j] * h[j] + PAD[i + j + 1] * h[j + 1] + PAD[i + j + 2] * h[j + 2] + PAD[i + j + 3] * h[j + 3]; y[u] = s + PAD[i + 16] * h[16]; } return y;
}
function shape(b, curve) {
  const B = 2048, y = new Float64Array((B + 17) * OS), C = FIR[HALF];
  return b.map(x => { const out = new Float32Array(x.length); for (let a = 0; a < x.length; a += B) { let on = false; for (let i = max(0, a - 16); i < min(x.length, a + B + 16); i++) if (abs(x[i]) > 1e-7) { on = true; break; } if (!on) continue; const n = min(B, x.length - a); above(x, a, n, y); for (let u = 0; u < n * OS + 2 * HALF + 1; u++) y[u] = curve(y[u]); for (let i = 0; i < n; i++) { const o = i * OS, e = o + 2 * HALF; let s = y[o + HALF] * C; for (let m = 0; m < HALF; m++) s += (y[o + m] + y[e - m]) * FIR[m]; out[a + i] = s; } } return out; });
}
const drive = (b, g, bias = 0) => { const z = tanh(g * bias), k = 1 / (tanh(g * (1 + bias)) - z); return shape(b, x => (tanh(g * (x + bias)) - z) * k); };
const clip = (b, knee, top = 1) => shape(b, x => { const a = abs(x); return a <= knee ? x : (x < 0 ? -1 : 1) * (knee + (top - knee) * tanh((a - knee) / (top - knee))); }); // clean below the knee

const PLAN = new Map();
function fft(re, im, back) {
  const n = re.length; let p = PLAN.get(n); if (!p) { const bits = Math.log2(n), rev = new Uint32Array(n), c = new Float64Array(n / 2), s = new Float64Array(n / 2); for (let i = 0; i < n; i++) rev[i] = rev[i >> 1] >> 1 | (i & 1) << bits - 1; for (let i = 0; i < n / 2; i++) { c[i] = cos(TAU * i / n); s[i] = -sin(TAU * i / n); } PLAN.set(n, p = { rev, c, s }); }
  const { rev, c, s } = p; for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  const sg = back ? -1 : 1; for (let i = 0; i < n; i += 4) { const a = re[i] + re[i + 1], b = im[i] + im[i + 1], d = re[i] - re[i + 1], e = im[i] - im[i + 1], f = re[i + 2] + re[i + 3], g = im[i + 2] + im[i + 3], u = (im[i + 2] - im[i + 3]) * sg, v = (re[i + 3] - re[i + 2]) * sg; re[i] = a + f; im[i] = b + g; re[i + 2] = a - f; im[i + 2] = b - g; re[i + 1] = d + u; im[i + 1] = e + v; re[i + 3] = d - u; im[i + 3] = e - v; }
  for (let h = 4; h < n; h <<= 1) { const st = n / h / 2; for (let i = 0; i < n; i += h * 2) for (let j = 0, k = 0; j < h; j++, k += st) { const wr = c[k], wi = s[k] * sg, a = i + j, d = a + h, xr = re[d] * wr - im[d] * wi, xi = re[d] * wi + im[d] * wr; re[d] = re[a] - xr; im[d] = im[a] - xi; re[a] += xr; im[a] += xi; } }
  if (back) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

// An impulse response from noise: every band dies away at its own speed, a few first echoes before it. t60 = [[hertz, seconds], ...] rising in hertz.
function space({ t60, pre = 0.012, first = 14, size = 0.06, seed = 1, low = 160, build = 0.012 }) {
  const T = max(...t60.map(b => b[1])) * 1.05, n = ceil((T + pre) * SR), out = sound(n), r = rng(seed);
  t60.forEach(([f, s], i) => { const b = hiss(n - pre * SR, seed + 31 * i, 2), lo = i ? sqrt(f * t60[i - 1][0]) : 0, hi = i < t60.length - 1 ? sqrt(f * t60[i + 1][0]) : 0; if (lo) filt(b, 'hp', lo); if (hi) filt(b, 'lp', hi); vol(b, t => (1 - exp(-t / build)) * exp(-6.91 * t / s) * clamp((T - t) / 0.1)); lay(out, b, pre * SR); });
  for (let i = 0; i < first; i++) { const t = pre * 0.4 + size * ((i + r()) / first) ** 1.3; out[i % 2][round(t * SR)] += (r() < 0.5 ? -1 : 1) * 5 * exp(-t / size); }
  filt(out, 'hp', low); for (const x of out) { let e = 0; for (const v of x) e += v * v; const k = 1 / sqrt(e); for (let i = 0; i < x.length; i++) x[i] *= k; } return out;
}
const SPECTRA = new WeakMap();
function reverb(b, ir) { // fast convolution, left with left and right with right in one go
  const [x, y] = wide(b), n = x.length, I = min(n, ir[0].length), N = 1 << max(15, ceil(Math.log2(I)) + 1), B = N - I + 1, out = sound(n), known = SPECTRA.get(ir) || new Map(); SPECTRA.set(ir, known); let H = known.get(I); if (!H) { H = ir.map(c => { const re = new Float64Array(N), im = new Float64Array(N); re.set(c.subarray(0, I)); fft(re, im); return [re, im]; }); known.set(I, H); if (known.size > 6) known.delete(known.keys().next().value); }
  const [[lr, li], [rr, ri]] = H, re = new Float64Array(N), im = new Float64Array(N);
  for (let a = 0; a < n; a += B) { const m = min(B, n - a); re.fill(0); im.fill(0); let p = 0; for (let i = 0; i < m; i++) { re[i] = x[a + i]; im[i] = y[a + i]; p = max(p, abs(re[i]), abs(im[i])); } if (p < 1e-7) continue; fft(re, im);
    for (let k = 0; k <= N / 2; k++) { const j = N - k & N - 1, ar = (re[k] + re[j]) / 2, ai = (im[k] - im[j]) / 2, br = (im[k] + im[j]) / 2, bi = (re[j] - re[k]) / 2, pr = ar * lr[k] - ai * li[k], pi = ar * li[k] + ai * lr[k], qr = br * rr[k] - bi * ri[k], qi = br * ri[k] + bi * rr[k]; re[k] = pr - qi; im[k] = pi + qr; re[j] = pr + qi; im[j] = qr - pi; }
    fft(re, im, true); const e = min(N, n - a); for (let i = 0; i < e; i++) { out[0][a + i] += re[i]; out[1][a + i] += im[i]; } }
  return out;
}

// Echoes only, each one duller than the one before and on the other side.
function echo(b, time, fb = 0.45, hi = 4200, lo = 350) {
  const [x, y] = wide(b), n = x.length, out = sound(n), d = round(time), dl = new Float64Array(d), dr = new Float64Array(d), kh = 1 - exp(-TAU * hi / SR), kl = 1 - exp(-TAU * lo / SR); let p = 0, a = 0, c = 0, e = 0, g = 0;
  for (let i = 0; i < n; i++) { const l = dl[p], r = dr[p]; out[0][i] = l; out[1][i] = r; a += kh * (r - a); c += kl * (a - c); e += kh * (l - e); g += kl * (e - g); dl[p] = (x[i] + y[i]) * 0.5 + (a - c) * fb + 1e-18; dr[p] = (e - g) * (fb > 0 ? 1 : 0) * 0.94; if (++p === d) p = 0; } return out;
}
function chorus(b, depth = 0.0024, rate = 0.5, wet = 0.5, base = 0.009) {
  const [x, y] = wide(b), out = [x.slice(), y.slice()]; [x, y].forEach((s, c) => { const o = out[c]; for (let i = 0; i < s.length; i++) { const d = (base + depth * sin(TAU * rate * i / SR + c * PI / 2 + 0.4)) * SR, p = i - d; if (p < 1) continue; const k = floor(p), f = p - k; o[i] += (s[k] + (s[k + 1] - s[k]) * f) * wet * (c ? -1 : 1); } }); return out;
}
function side(b, below = 0, w = 1) { // the part that differs left and right: scaled, and taken away in the low end
  const n = b[0].length, s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = (b[0][i] - b[1][i]) / 2; const h = [s.slice()]; if (below) steep(h, 'hp', below); for (let i = 0; i < n; i++) { const m = (b[0][i] + b[1][i]) / 2; b[0][i] = m + h[0][i] * w; b[1][i] = m - h[0][i] * w; } return b;
}

// Volume curve that makes room for the drums. It starts to fall a little before the hit, so that the click stays clean.
function duck(events, { depth, hold = 0.03, rel = 0.16, n = LEN }) {
  const g = new Float32Array(n).fill(1), A = 144; for (const { at, v = 1 } of events) { const d = depth * min(1, v), H = hold * SR, e = min(n, round(at + H + rel * SR * 5)); for (let i = max(0, at - A); i < e; i++) { const t = i - at, k = t < 0 ? 0.5 - 0.5 * cos(PI * (t + A) / A) : t < H ? 1 : exp(-(((t - H) / SR / rel) ** 1.35)); const w = 1 - d * k; if (w < g[i]) g[i] = w; } } return g;
}
const times = (b, g) => { for (const x of b) for (let i = 0; i < x.length; i++) x[i] *= g[i]; return b; };

// Volume curve of a slow compressor on the sum. It does not listen below 100 Hz, or the bass would press everything down.
function glue(b, { over = -16, ratio = 2, att = 0.02, rel = 0.18 }) {
  const s = steep(b.map(x => x.slice()), 'hp', 100), n = s[0].length, g = new Float32Array(n), ka = 1 - exp(-1 / att / SR), kr = 1 - exp(-1 / rel / SR), ke = 1 - exp(-1 / 0.01 / SR); let e = 0, d = 0;
  for (let i = 0; i < n; i++) { e += ke * ((s[0][i] ** 2 + s[1][i] ** 2) / 2 - e); const o = 10 * Math.log10(e + 1e-12) - over, want = o > 3 ? o * (1 - 1 / ratio) : o > -3 ? (o + 3) ** 2 / 12 * (1 - 1 / ratio) : 0; d += (want > d ? ka : kr) * (want - d); g[i] = db(-d); } return g;
}
// Volume curve of a limiter that sees the peaks between the samples and 3 ms ahead.
function limit(b, gain, top, rel = 0.09) {
  const n = b[0].length, W = 144, need = new Float32Array(n).fill(1), B = 2048, y = new Float64Array((B + 17) * OS);
  for (const x of b) for (let a = 0; a < n; a += B) { const m = min(B, n - a); let p = 0; for (let i = a; i < a + m; i++) p = max(p, abs(x[i])); if (p * gain < top * 0.7) continue; above(x, a, m, y); for (let i = 0; i < m; i++) { let q = 0; for (let u = -2; u <= 2; u++) q = max(q, abs(y[i * OS + HALF + u])); q *= gain; if (q > top) need[a + i] = min(need[a + i], top / q); } }
  const low = new Float32Array(n), dq = new Int32Array(n); let h = 0, t = 0; for (let i = 0; i < n + W; i++) { if (i < n) { while (t > h && need[dq[t - 1]] >= need[i]) t--; dq[t++] = i; } const c = i - W; if (c < 0) continue; while (dq[h] < c - W) h++; low[c] = need[dq[h]]; } // lowest value from 3 ms before to 3 ms after
  const kr = 1 - exp(-1 / rel / SR); let g = 1; for (let i = 0; i < n; i++) { g += kr * (1 - g); if (low[i] < g) g = low[i]; low[i] = g; }
  const w = W / 2 | 0, soft = src => { const o = new Float32Array(n); let s = 0; for (let i = -w; i <= w; i++) s += src[clamp(i, 0, n - 1)]; for (let i = 0; i < n; i++) { o[i] = s / (2 * w + 1); s += src[min(n - 1, i + w + 1)] - src[max(0, i - w)]; } return o; }; // twice a mean over half the window: a smooth bend that never lets a peak through
  const out = soft(soft(low)); for (let i = 0; i < n; i++) out[i] *= gain; return out;
}

// Loudness after ITU-R BS.1770: power in steps of 0.1 s behind the K filter, then the integrated value with both gates, and the 3 s and 0.4 s curves.
function loud(b) {
  const k = b.map(x => { const o = new Float32Array(x.length); let a1 = 0, a2 = 0, b1 = 0, b2 = 0; for (let i = 0; i < x.length; i++) { const w = x[i] + 1.69065929318241 * a1 - 0.73248077421585 * a2, u = 1.53512485958697 * w - 2.69169618940638 * a1 + 1.19839281085285 * a2; a2 = a1; a1 = w; const z = u + 1.99004745483398 * b1 - 0.99007225036621 * b2; o[i] = z - 2 * b1 + b2; b2 = b1; b1 = z; if (abs(a1) + abs(b1) < 1e-14) a1 = a2 = b1 = b2 = 0; } return o; });
  const S = SR / 10, m = floor(b[0].length / S), p = new Float64Array(m); for (const x of k) for (let i = 0; i < m * S; i++) p[i / S | 0] += x[i] * x[i] / S; const lu = e => -0.691 + 10 * Math.log10(e + 1e-12), win = w => Array.from({ length: m }, (_, i) => { let s = 0; for (let j = max(0, i - w + 1); j <= i; j++) s += p[j]; return s / w; });
  const mean = a => a.reduce((s, v) => s + v, 0) / (a.length || 1), four = win(4).slice(3), one = four.filter(e => lu(e) > -70), two = one.filter(e => lu(e) > lu(mean(one)) - 10); return { integrated: lu(mean(two)), short: win(30).map(lu), moment: win(4).map(lu) };
}

// 24 bit with a little noise (triangle, one step) in place of rounding errors. The noise stops where the sound is truly silent.
function saveWav(file, b, seed = 5) {
  const n = b[0].length, C = b.length, buf = Buffer.alloc(44 + n * C * 3), r = rng(seed); buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * C * 3, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(C, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * C * 3, 28); buf.writeUInt16LE(C * 3, 32); buf.writeUInt16LE(24, 34); buf.write('data', 36); buf.writeUInt32LE(n * C * 3, 40);
  for (let i = 0, o = 44; i < n; i++) for (let c = 0; c < C; c++, o += 3) { const x = b[c][i], v = x ? clamp(round(x * 8388607 + r() - r()), -8388608, 8388607) : 0; buf[o] = v & 255; buf[o + 1] = v >> 8 & 255; buf[o + 2] = v >> 16 & 255; } fs.writeFileSync(file, buf);
}
function loadWav(file) { const d = fs.readFileSync(file), C = d.readUInt16LE(22), n = d.readUInt32LE(40) / 3 / C, b = sound(n, C); for (let i = 0, o = 44; i < n; i++) for (let c = 0; c < C; c++, o += 3) b[c][i] = d.readIntLE(o, 3) / 8388608; return b; } // only our own files

const SAW = table(k => 1 / k * 0.62), SQUARE = table(k => k % 2 ? 1 / k * 0.8 : 0), TRI = table(k => k % 2 ? [1 / k / k * 0.8, PI / 2] : 0), SINE = table(k => k === 1 ? 1 : 0);
module.exports = { SR, BEAT, STEP, BAR, LEN, TAU, hz, db, clamp, lerp, geo, rng, sound, gen, hiss, map, vol, wide, peak, norm, flip, ends, lay, table, tone, filt, steep, shape, drive, clip, fft, space, reverb, echo, chorus, side, duck, times, glue, limit, loud, saveWav, loadWav, SAW, SQUARE, TRI, SINE };
