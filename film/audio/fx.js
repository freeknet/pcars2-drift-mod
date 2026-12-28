// Sounds that belong to the cut and not to the music: wind, blows, risers, machines.
'use strict';
const D = require('./dsp.js'), { SR, TAU, SAW, clamp, geo, gen, hiss, sound, map, vol, filt, steep, drive, lay, norm, ends, tone, rng, flip, reverb } = D, { sin, cos, exp, min, PI } = Math, drums = require('./drums.js'), synths = require('./synths.js');

// Something passes the camera: pitch and volume rise to the moment `at` and fall away behind it, from one side to the other.
function whoosh({ len = 0.6, at = 0.3, low = 260, top = 3800, end = 420, q = 1.1, from = -0.8, to = 0.8, seed = 301, weight = 0.5 } = {}) {
  const n = len * SR, x = hiss(n, seed, 2), f = t => t < at ? geo(low, top, (t / at) ** 1.7) : geo(top, end, ((t - at) / (len - at)) ** 0.6), e = t => t < at ? (t / at) ** 2.6 : exp(-(t - at) / ((len - at) * 0.27)), out = sound(n);
  lay(out, filt(x.map(c => c.slice()), 'bp', f, q), 0, 1); lay(out, filt(x.map(c => c.slice()), 'bp', t => f(t) * 2.7, q * 1.6), 0, 0.45); lay(out, filt(hiss(n, seed + 9, 2), 'bp', t => f(t) * 0.22, 0.8), 0, weight);
  const pan = t => from + (to - from) * clamp(0.5 + 0.5 * Math.tanh((t - at) / (len * 0.16))); map(out, (s, t, c) => s * cos((pan(t) + (c ? -1 : 1)) * PI / 4) * e(t)); return norm(ends(out, 0.004, len * 0.12));
}
// A blow on the ground. size 1 is a hit for a cut, 2 the drop. Weight, crunch and flying metal on top of each other, and a hall that is part of it.
function impact({ size = 1, seed = 321, hall, metal = 1 } = {}) {
  const len = 1.6 + size * 1.3, n = len * SR, dry = sound(n); let p = 0;
  lay(dry, drive(gen(n, t => { p += (33 + 40 * exp(-t / 0.09) + 190 * exp(-t / 0.012)) / SR; return sin(TAU * p) * exp(-t / (0.22 + size * 0.2)); }), 2.2, 0.05), 0, 1);
  lay(dry, vol(drive(filt(hiss(n, seed, 2), 'lp', t => 240 + 5200 * exp(-t / 0.06), 0.9), 3), t => 0.8 * exp(-t / 0.05) + 0.25 * exp(-t / (0.16 * size))), 0, 0.62); lay(dry, vol(filt(hiss(0.05 * SR, seed + 3, 2), 'hp', 3000), t => exp(-t / 0.005)), 0, 0.5);
  if (metal) { lay(dry, drums.metal({ f: 174.6, dec: 0.42 * size, hard: 0.3, seed: seed + 5, len: len * 0.9 }), 0, 0.26 * metal); lay(dry, drums.metal({ f: 622.3, dec: 0.16 * size, hard: 0.6, seed: seed + 7 }), 0.004 * SR, 0.2 * metal, 0.5); }
  if (hall) lay(dry, reverb(filt(dry.map(c => c.slice()), 'hp', 90), hall), 0, 0.3 + 0.12 * size); return norm(ends(dry, 0, 0.4));
}
function subDrop({ len = 2.2, from = 120, to = 29 } = {}) { let p = 0; const n = len * SR; return norm(ends(drive(gen(n, t => { p += geo(from, to, (t / len) ** 0.45) / SR; return sin(TAU * p) * min(1, t / 0.006) * (1 - t / len) ** 0.7; }), 1.9, 0.06), 0, 0.15)); }
// Tension over `len` seconds. The beating becomes twice as fast at every half that is left.
function riser({ len = 5 / 3, seed = 341, low = 420, top = 9500, tone: f = 174.6, up = 12, beat = SR / D.BEAT * 2, gate = 0.6 } = {}) {
  const n = len * SR, x = hiss(n, seed, 2), k = t => t / len, fc = t => geo(low, top, k(t) ** 1.25), out = sound(n); let ph = 0; const pulse = gen(n, t => { const rate = beat * (k(t) > 0.75 ? 4 : k(t) > 0.5 ? 2 : 1); ph += rate / SR; return 1 - gate * clamp(k(t) * 1.6) * (0.5 - 0.5 * cos(TAU * ph)) ** 0.7; })[0];
  lay(out, filt(x.map(c => c.slice()), 'bp', fc, 2.2), 0, 0.9); lay(out, filt(x, 'hp', t => fc(t) * 1.4), 0, 0.22); const saws = tone(n, { f: t => f * 2 ** (up * k(t) ** 1.5 / 12), tab: SAW, v: 6, det: 24, seed: seed + 4 }); lay(out, tone(n, { f: t => f * 1.4983 * 2 ** (up * k(t) ** 1.5 / 12), tab: SAW, v: 4, det: 24, seed: seed + 5 }), 0, 0.3); lay(out, filt(steep(saws, 'lp', t => geo(300, 9000, k(t))), 'hp', 180), 0, 0.5);
  return norm(ends(vol(out, (t, i) => (0.04 + 0.96 * k(t) ** 2.1) * pulse[i]), 0.01, 0.004));
}
// Air let out after a drop.
const fall = ({ len = 3.2, seed = 361 } = {}) => norm(ends(vol(filt(filt(hiss(len * SR, seed, 2), 'bp', t => geo(8500, 420, (t / len) ** 0.7), 1.3), 'hp', 300), t => (1 - t / len) ** 1.6), 0.004, 0.2));
// A cymbal and a chord in a hall, played backwards. Ends on the hit.
function swell({ len = 5 / 3, chord = [53, 60, 65, 68], seed = 381, hall, dark = 1 } = {}) { const n = len * SR, x = sound(n); lay(x, drums.cymbal({ len: 1.4, dec: 0.3, seed }), 0, 0.3 / dark); lay(x, synths.pad(chord.map(m => m + 12), 0.12, { a: 0.002, r: 0.12, fc: 4200 / dark, seed }), 0, 0.5); const y = reverb(x, hall); lay(y, x, 0, 0.35); return norm(ends(flip(vol(y.map(c => c.slice(0, n)), t => (1 - t / len) ** 1.3)), 0.02, 0.003)); }

// Shutter of a camera: mirror up, curtain, mirror down.
function shutter(seed = 401) { const out = sound(0.24 * SR), one = (at, f, g, s) => { lay(out, vol(filt(hiss(0.05 * SR, s, 2), 'bp', f, 1.1), t => exp(-t / 0.0042)), at * SR, g * 1.6, (s % 3 - 1) * 0.25); lay(out, drums.metal({ f: f * 0.31, dec: 0.012, hard: 0.6, seed: s }), at * SR, g * 0.6); lay(out, gen(0.06 * SR, t => sin(TAU * 205 * t) * exp(-t / 0.012)), at * SR, g * 0.6); }; one(0, 2600, 0.7, seed); one(0.021, 5200, 0.55, seed + 2); one(0.074, 1900, 1, seed + 4); return norm(ends(out, 0, 0.02)); }

// An engine is woken: key, fuel pump, starter against the compression of the cylinders on every 1/16, then it catches. Fits into `beats` beats, catches at `catches`.
function ignition({ beats = 4, catches = 3, seed = 421 } = {}) {
  const n = beats * D.BEAT, out = sound(n), r = rng(seed), S = D.BEAT / 2, C = catches * D.BEAT; lay(out, drums.metal({ f: 1480, dec: 0.014, seed }), 0, 0.5, -0.3); lay(out, drums.metal({ f: 990, dec: 0.02, seed: seed + 1 }), D.STEP, 0.6, -0.3);
  const pump = tone(S, { f: t => geo(150, 236, t / 0.12), tab: SAW, seed }); lay(out, ends(filt(pump, 'bp', 940, 2), 0.02, 0.03), D.STEP, 0.32, -0.4);
  const crank = C - S, whine = tone(crank, { f: t => { const beat = (t * SR / D.STEP) % 1; return 292 * (1 + 0.13 * sin(PI * beat) + 0.1 * t * SR / crank); }, tab: SAW, v: 2, det: 14, seed: seed + 2 }); lay(whine, vol(hiss(crank, seed + 3), 0.5), 0); filt(whine, 'bp', t => 1050 + 330 * t, 1.3); lay(out, ends(vol(whine, t => 0.45 + 0.55 * sin(PI * ((t * SR / D.STEP) % 1)) ** 2), 0.012, 0.03), S, 0.85, 0.15);
  for (let i = 0; i * D.STEP < crank; i++) { let p = 0; lay(out, gen(0.09 * SR, t => { p += (62 + 70 * exp(-t / 0.01)) / SR; return sin(TAU * p) * exp(-t / 0.026); }), S + i * D.STEP, 0.8 + 0.2 * r()); lay(out, vol(filt(hiss(0.05 * SR, seed + 20 + i), 'bp', 620, 1), t => exp(-t / 0.011)), S + i * D.STEP, 0.45); }
  lay(out, engine((n - C) / SR, t => geo(520, 4300, clamp(t / 0.24) ** 0.8) * (t > 0.24 ? geo(1, 0.42, (t - 0.24) / 0.2) : 1), { seed: seed + 50 }), C, 1.05); return norm(ends(out, 0, 0.03));
}
// Eight cylinders as what they are: a row of explosions, no two the same, through pipes that ring. rpm: function of time.
function engine(T, rpm, { seed = 451 } = {}) {
  const n = T * SR, src = sound(n, 1)[0], r = rng(seed), uneven = Array.from({ length: 8 }, () => 0.75 + r() * 0.5); let p = 0, k = 0, e = 0; const nz = rng(seed + 1); for (let i = 0; i < n; i++) { p += rpm(i / SR) / 60 * 4 / SR; if (p >= 1) { p -= 1; k++; e = uneven[k % 8] * (0.9 + r() * 0.2); } e *= 0.9925; src[i] = e * (0.7 + 0.6 * (nz() - 0.5)); }
  const x = filt([src], 'hp', 45), out = sound(n); [[92, 1.4, 1], [188, 2, 0.8], [410, 2.4, 0.5], [860, 2.2, 0.3], [2100, 1.2, 0.16]].forEach(([f, q, g], i) => lay(out, filt(x.map(c => c.slice()), 'bp', f, q), i * 7, g, (i % 2 ? 1 : -1) * i * 0.12)); return norm(ends(drive(norm(out), 2.6, 0.1), 0.002, 0.05));
}
// Deep unrest under the first pictures: wind far away and a root note that beats slowly.
function rumble(T, seed = 471) { const n = T * SR, x = filt(steep(hiss(n, seed, 2), 'lp', 120), 'hp', 26); norm(x, 0.9); vol(x, t => 0.55 + 0.3 * sin(TAU * 0.31 * t + 1) + 0.15 * sin(TAU * 0.83 * t)); lay(x, gen(n, t => sin(TAU * 43.65 * t) * (0.6 + 0.4 * sin(TAU * 0.6 * t - 1.6)) + 0.3 * sin(TAU * 87.6 * t) * (0.5 + 0.5 * sin(TAU * 0.24 * t))), 0, 0.5); return norm(x); }
module.exports = { whoosh, impact, subDrop, riser, fall, swell, shutter, ignition, engine, rumble };
