// Drums and metal, each built from layers: a click that says when, a body that says what, a tail that says how big the room is.
'use strict';
const D = require('./dsp.js'), { SR, TAU, SQUARE, clamp, gen, hiss, sound, vol, filt, steep, drive, lay, norm, ends, tone, rng } = D, { sin, exp, min } = Math;
const falls = (t, ...d) => d.reduce((s, [a, k]) => s + a * exp(-t / k), 0);

// low: where the pitch lands (F1, the root of the piece), so that kick and bass agree.
function kick({ low = 43.65, len = 0.36, punch = 1, click = 1, dirt = 2.4, seed = 3 } = {}) {
  const n = len * SR; let p = 0; const out = gen(n, t => { p += (low + 44 * exp(-t / 0.05) + 260 * punch * exp(-t / 0.0095)) / SR; return sin(TAU * p) * (t < 0.045 ? 1 : exp(-(t - 0.045) / (len * 0.3))); });
  const body = drive(out, dirt, 0.08); if (click) { lay(body, vol(filt(hiss(0.03 * SR, seed), 'bp', 3600, 0.8), t => exp(-t / 0.0028)), 0, 0.9 * click); lay(body, gen(0.02 * SR, t => sin(TAU * 1750 * t) * exp(-t / 0.0035)), 0, 0.3 * click); lay(body, vol(filt(hiss(0.09 * SR, seed + 1), 'bp', 420, 0.9), t => exp(-t / 0.022)), 0, 0.34 * click); }
  return norm(ends(filt(body, 'hp', 24), 0, 0.02));
}
function snare({ f = 184, len = 0.32, noise = 1, clap = 0.5, tight = 1, seed = 11 } = {}) {
  const n = len * SR, out = sound(n); let a = 0, b = 0;
  lay(out, gen(n, t => { a += (f + 130 * exp(-t / 0.009)) / SR; b += (f * 1.79 + 90 * exp(-t / 0.007)) / SR; return sin(TAU * a) * exp(-t / (0.085 * tight)) + 0.45 * sin(TAU * b) * exp(-t / (0.05 * tight)); }), 0, 0.85);
  lay(out, vol(filt(filt(hiss(n, seed, 2), 'hp', 900), 'bell', 2100, 0.8, 7), t => falls(t, [0.75, 0.014], [0.55, 0.085 * tight])), 0, 0.62 * noise); lay(out, vol(filt(hiss(n, seed + 5, 2), 'hp', 6500), t => falls(t, [0.6, 0.01], [0.45, 0.06 * tight])), 0, 0.55 * noise);
  if (clap) [0, 0.0085, 0.0182, 0.0271].forEach((at, i) => lay(out, vol(filt(filt(hiss(0.2 * SR, seed + 20 + i, 2), 'bp', 1450, 0.9), 'hp', 700), t => exp(-t / (i === 3 ? 0.062 * tight : 0.0045))), at * SR, clap * 1.5));
  lay(out, vol(hiss(0.004 * SR, seed + 40), t => exp(-t / 0.0009)), 0, 0.5); return norm(ends(filt(drive(norm(out), 2.1), 'hp', 110), 0, 0.03));
}
// Six square waves that share no overtone: the classic way to a cymbal, here without aliasing.
const RATIO = [1, 1.483, 1.932, 2.546, 2.631, 3.897];
function hat({ dec = 0.04, open = 0, bright = 1, seed = 31 } = {}) {
  const n = (open ? open * 3 : dec * 5 + 0.03) * SR, out = sound(n); RATIO.forEach((r, i) => lay(out, tone(n, { f: 317 * r * (1 + seed % 7 * 0.004), tab: SQUARE, seed: seed + i }), 0, 0.3, (i % 2 ? 1 : -1) * 0.35));
  lay(out, hiss(n, seed + 9, 2), 0, 0.55); steep(out, 'hp', 7200 * bright); filt(out, 'bell', 9800 * bright, 1.2, 4); return norm(ends(vol(out, t => open ? falls(t, [0.5, 0.012], [0.8, open]) : falls(t, [0.6, 0.006], [0.7, dec])), 0, 0.01));
}
function shaker(seed = 51, len = 0.075) { return norm(ends(vol(filt(hiss(len * SR, seed, 2), 'bp', 7400, 1.1), t => min(1, t / 0.012) ** 2 * exp(-Math.max(0, t - 0.012) / 0.018)), 0, 0.01)); }
function cymbal({ len = 2.6, dec = 0.8, low = 2300, seed = 61, ping = 0 } = {}) {
  const n = len * SR, out = sound(n), r = rng(seed); for (let i = 0; i < 260; i++) { const f = low * (15500 / low) ** (r() ** 0.8), d = dec * (0.25 + 0.8 * r()) * (low * 2.2 / f) ** 0.35, w = TAU * f / SR, k = exp(-1 / d / SR), c = Math.cos(w) * k, s = sin(w) * k, p = r() * TAU; let x = sin(p), y = Math.cos(p); lay(out, gen(min(n, d * 7 * SR), () => { const q = x * c + y * s; y = y * c - x * s; return x = q; }), 0, 0.03 * (0.4 + r()), r() * 1.8 - 0.9); } // so many tones that no single one is heard as a whistle
  lay(out, vol(filt(hiss(n, seed + 3, 2), 'hp', low * 1.6), t => falls(t, [0.5, 0.03], [0.4, dec * 0.75])), 0, 0.8); if (ping) lay(out, gen(n, t => falls(t, [ping, 0.09]) * (sin(TAU * 3150 * t) + 0.6 * sin(TAU * 4720 * t))), 0); return norm(ends(vol(filt(out, 'hp', low * 0.7), t => (1 - t / len) ** 1.2), 0.0005, 0.2));
}
function tom({ f = 90, len = 0.42, seed = 71 } = {}) { let p = 0; const n = len * SR, out = gen(n, t => { p += (f + f * 0.9 * exp(-t / 0.03)) / SR; return sin(TAU * p) * exp(-t / (len * 0.3)); }); lay(out, vol(filt(hiss(0.1 * SR, seed), 'bp', 900, 0.7), t => exp(-t / 0.014)), 0, 0.8); return norm(ends(drive(out, 2), 0, 0.02)); }

// A struck piece of metal: a handful of tones that belong to a plate, the high ones die first.
const PLATE = [1, 1.51, 2.27, 2.93, 3.71, 4.87, 5.93, 7.31, 9.1];
function metal({ f = 1150, dec = 0.07, hard = 1, seed = 81, len = dec * 6 + 0.05 } = {}) {
  const n = len * SR, out = sound(n), r = rng(seed); PLATE.forEach((k, i) => { const w = f * k * (1 + (r() - 0.5) * 0.03); if (w < 17000) lay(out, gen(n, t => sin(TAU * w * t) * exp(-t / (dec / (1 + i * 0.28)))), 0, 1 / (1 + i * 0.45), r() * 1.2 - 0.6); });
  lay(out, vol(filt(hiss(0.02 * SR, seed + 2, 2), 'hp', 2500), t => exp(-t / 0.0016)), 0, 1.4 * hard); return norm(ends(out, 0, 0.01));
}
// A car part that finds its place: the ratchet before it, the clack, and the weight of the sheet behind it. The clack is at 0.104 s, one 1/16 after the start.
function partSnap({ f = 1150, seed = 91, weight = 1, ratchet = 1 } = {}) {
  const at = D.STEP, out = sound(0.42 * SR); for (let i = 0; i < 5; i++) lay(out, metal({ f: f * (1.9 + i * 0.13), dec: 0.006, seed: seed + i, len: 0.03 }), at * (i / 5) ** 0.8, 0.1 * ratchet * (0.5 + i * 0.13), (i - 2) * 0.2);
  lay(out, metal({ f, dec: 0.055, seed: seed + 9 }), at, 0.75); lay(out, metal({ f: f * 0.36, dec: 0.05, hard: 0.2, seed: seed + 10 }), at + 0.007 * SR, 0.5 * weight); let p = 0; lay(out, gen(0.16 * SR, t => { p += (118 + 120 * exp(-t / 0.012)) / SR; return sin(TAU * p) * exp(-t / 0.035); }), at, 0.8 * weight); return norm(ends(drive(out, 1.4), 0, 0.02));
}
// The switch of a large lamp: relay, a dull iron case, then half a second of mains hum that settles.
function lamp(seed = 101, f = 210) {
  const out = sound(1.4 * SR), r = rng(seed); lay(out, metal({ f: f * 6.3, dec: 0.012, seed }), 0, 0.5); lay(out, metal({ f, dec: 0.11, hard: 0.5, seed: seed + 3 }), 0.011 * SR, 1); lay(out, metal({ f: f * 1.62, dec: 0.08, hard: 0.2, seed: seed + 4 }), 0.019 * SR, 0.5, 0.4);
  const hum = tone(1.4 * SR, { f: 100, tab: D.SAW, seed }); filt(hum, 'bp', 1250, 1.4); const flick = Array.from({ length: 12 }, () => 0.35 + r() * 0.65); lay(out, vol(hum, t => clamp((t - 0.03) / 0.02) * exp(-t / 0.35) * (t < 0.36 ? flick[t / 0.03 | 0] : 1)), 0, 0.22, -0.3); return norm(ends(out, 0, 0.1));
}
module.exports = { kick, snare, hat, shaker, cymbal, tom, metal, partSnap, lamp };
