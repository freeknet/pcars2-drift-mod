// Everything with a pitch: bass, pads, the lead for the motif, glass, plucks, brass.
'use strict';
const D = require('./dsp.js'), { SR, TAU, SAW, SQUARE, hz, clamp, geo, gen, sound, vol, filt, steep, drive, lay, norm, ends, tone } = D, { sin, cos, exp, min, max, PI } = Math;
const adsr = (len, a, d, s, r) => t => t < a ? sin(t / a * PI / 2) : (s + (1 - s) * exp(-(t - a) / d)) * (t < len ? 1 : exp(-(t - len) / r)); // len: when the key goes up
const slide = (from, to, time) => t => to * (from / to) ** exp(-t / time);

// Middle of the bass, one sound for each way to play it. fc: the filter opens and shuts; v1, v2: two peaks that make it speak; g: how hard it is driven.
const wob = (rate, a, b, p = 1.5) => t => geo(a, b, (0.5 - 0.5 * cos(TAU * rate * t)) ** p), HZ8 = SR / (D.STEP * 2); // HZ8: one swing for each 1/8
const BASS = {
  growl: { det: 16, fc: () => wob(HZ8 / 2, 210, 3400), v1: () => wob(HZ8 / 2, 380, 1050, 1), v2: () => wob(HZ8 / 4, 1300, 2700, 1), g: 3.4, bias: 0.12 },
  hold: { det: 22, fc: T => t => geo(380, 5200, (t / T) ** 0.7), v1: T => t => geo(300, 820, t / T), v2: T => t => geo(2900, 1250, t / T), g: 3.8, bias: 0.15 },
  reese: { det: 26, fc: T => t => geo(420, 1500, t / T), v1: () => () => 420, v2: () => wob(HZ8 / 8, 900, 1900, 1), g: 2, bias: 0.05 },
  stab: { det: 10, fc: () => t => 240 + 4200 * exp(-t / 0.055), v1: () => () => 700, v2: () => () => 1900, g: 3, bias: 0.1 },
  yoy: { det: 14, fc: T => t => geo(4600, 300, t / T), v1: T => t => geo(1150, 330, t / T), v2: T => t => geo(2600, 850, t / T), g: 3.8, bias: 0.18 },
  trip: { det: 16, fc: () => wob(HZ8 * 1.5, 260, 4200, 1.2), v1: () => wob(HZ8 * 1.5, 420, 1150, 1), v2: () => () => 2300, g: 3.6, bias: 0.14 },
  wide: { det: 19, fc: T => t => 900 + 700 * sin(PI * clamp(t / T)), v1: () => () => 380, v2: () => () => 1500, g: 1.6, bias: 0.04 },
  pluck: { det: 7, fc: () => t => 190 + 2300 * exp(-t / 0.075), v1: () => () => 600, v2: () => () => 1700, g: 1.5, bias: 0.04 },
};
// notes: [{ at, len (samples), midi, type, v, open }]. Gives the sub (one channel) and the middle (two) of the whole film.
function bass(notes, n = D.LEN) {
  const sub = sound(n, 1), mid = sound(n); let last;
  notes.forEach((o, i) => {
    const T = o.len / SR, rel = 0.018, m = o.len + 0.07 * SR, f = hz(o.midi), from = last && last.at + last.len >= o.at - 10 && last.midi !== o.midi ? hz(last.midi) : f, pitch = slide(from, f, 0.016), B = BASS[o.type || 'growl'], open = o.open || 1, v = o.v ?? 1, fc = B.fc(T), v1 = B.v1(T), v2 = B.v2(T); last = o;
    let low = f; while (low > 62) low /= 2; if (f > 62 && f < 80) low = f; let p = 0; const lowFrom = from * low / f; const s = gen(m, t => { p += (low * (lowFrom / low) ** exp(-t / 0.016)) / SR; return sin(TAU * p) * min(1, t / 0.004) * (t < T - 0.01 ? 1 : exp(-(t - T + 0.01) / 0.012)); }); lay(sub, ends(s, 0, 0.01), o.at, v);
    const x = tone(m, { f: pitch, tab: SAW, v: 4, det: B.det, width: 0.75, seed: 200 + i }); lay(x, tone(m, { f: t => pitch(t) * 2, tab: SQUARE, seed: 400 + i }), 0, 0.32); lay(x, tone(m, { f: t => pitch(t) * 1.498, tab: SAW, seed: 600 + i }), 0, o.type === 'hold' || o.type === 'growl' ? 0.18 : 0); // a quiet fifth makes the dirt richer
    steep(x, 'lp', t => fc(min(t, T)) * open, 1.25); const y = drive(vol(x, 0.55), B.g, B.bias), one = filt(y.map(c => c.slice()), 'bp', t => v1(min(t, T)), 2.4), two = filt(y.map(c => c.slice()), 'bp', t => v2(min(t, T)), 3); lay(vol(y, 0.55), one, 0, 0.95); lay(y, two, 0, 0.6 * min(1, open));
    lay(mid, ends(vol(drive(y, 1.5, 0.05), adsr(T - 0.008, 0.002, 1, 1, rel)), 0, 0.01), o.at, v);
  });
  return { sub, mid };
}

function pad(midis, T, { v = 7, det = 13, fc = 1800, q = 0.8, a = 0.35, r = 0.5, seed = 1, tab = SAW, width = 1, pw } = {}) { // T: seconds until the keys go up
  const n = (T + r * 5) * SR, out = sound(n); midis.forEach((m, i) => lay(out, tone(n, { f: hz(m), tab, v, det, width, seed: seed + i * 17, pw }), 0, 0.42 * (m < 55 ? 0.8 : 1)));
  return ends(vol(filt(filt(out, 'lp', fc, q), 'lp', typeof fc === 'function' ? t => fc(t) * 1.6 : fc * 1.6, 0.6), adsr(T, a, 1, 1, r)), 0, 0.05);
}
// A pad that sings "ah": the same saws through the three peaks of a voice.
function choir(midis, T, { a = 0.5, r = 0.7, seed = 1 } = {}) { const src = pad(midis, T, { v: 6, det: 17, fc: 7000, a, r, seed }), out = sound(src[0].length); [[720, 5, 1], [1120, 6, 0.6], [2700, 7, 0.32], [3500, 8, 0.15]].forEach(([f, q, g]) => lay(out, filt(src.map(c => c.slice()), 'bp', t => f * (1 + 0.012 * sin(TAU * 4.7 * t + seed)), q), 0, g * 2)); return out; }

// The voice of the motif: saws, a square an octave below, a hint of an octave above. glide: hertz of the note before.
function lead(midi, T, { from, fc = 4200, bright = 1, seed = 1, v = 5, det = 11, sub = 0.35, top = 0.18, g = 1.6, r = 0.09, vib = 1 } = {}) {
  const n = (T + r * 5) * SR, f = hz(midi), s = slide(from ? hz(from) : f, f, 0.022), pitch = t => s(t) * (1 + 0.0042 * vib * clamp((t - 0.22) / 0.3) * sin(TAU * 5.4 * t)), out = tone(n, { f: pitch, tab: SAW, v, det, width: 0.8, seed });
  lay(out, tone(n, { f: t => pitch(t) / 2, tab: SQUARE, seed: seed + 5 }), 0, sub); lay(out, tone(n, { f: t => pitch(t) * 2, tab: SAW, v: 3, det: 16, width: 1, seed: seed + 7 }), 0, top);
  steep(out, 'lp', t => fc * bright * (0.42 + 0.9 * exp(-t / 0.14)), 0.95); return ends(vol(drive(vol(out, 0.6), g), adsr(T, 0.005, 0.35, 0.72, r)), 0, 0.03);
}
// Glass: frequency modulation with a ratio that is not whole, so the overtones of the strike die and a clean tone stays.
function glass(midi, T, { dec = 0.7, hard = 1, seed = 1, warm = 0 } = {}) {
  const n = max(T, dec * 5) * SR, f = hz(midi), det = 1 + (seed % 5 - 2) * 0.0004, w = TAU * f * det, one = gen(n, t => sin(w * t + 1.5 * hard * exp(-t / 0.05) * sin(3.51 * w * t) + 0.5 * hard * exp(-t / (dec * 0.6)) * sin(1.0021 * w * t)) * exp(-t / dec)), two = gen(n, t => (0.32 * sin(2.003 * w * t) * exp(-t / (dec * 0.6)) + 0.14 * hard * sin(5.41 * w * t) * exp(-t / (dec * 0.16)) + warm * sin(w / 2 * t) * exp(-t / dec)));
  const out = sound(n); lay(out, one, 0, 0.8, -0.12); lay(out, one, 0.0004 * SR, 0.2, 0.5); lay(out, two, 0, 1, seed % 2 ? 0.45 : -0.45); return ends(vol(out, t => min(1, t / 0.0015)), 0, 0.05);
}
// Short pulse note with moving width, the arpeggio of the eighties.
function arp(midi, T, { fc = 2600, env = 0.09, seed = 1, q = 1.5, pw = 0.3, r = 0.05 } = {}) { const n = (T + r * 5) * SR, x = tone(n, { f: hz(midi), tab: SAW, seed, pw }); lay(x, tone(n, { f: hz(midi) * 1.006, tab: SAW, seed: seed + 3 }), 0, 0.5); steep(x, 'lp', t => 260 + fc * exp(-t / env), q); return ends(vol(x, adsr(T, 0.002, 0.16, 0.3, r)), 0, 0.02); }
// Slow brass: the filter opens after the tone has begun, like a player who leans in.
const brass = (midis, T, { top = 3000, a = 0.09, seed = 1, r = 0.35 } = {}) => pad(midis, T, { v: 5, det: 9, a: 0.03, r, seed, q: 1, fc: t => 280 + top * (1 - exp(-t / a)) * (0.55 + 0.45 * exp(-t / 0.5)) });
// One hard chord for a cut.
function stab(midis, { T = 0.13, fc = 6500, seed = 1, g = 2.2 } = {}) { const n = (T + 0.25) * SR, x = pad(midis, T, { v: 7, det: 20, a: 0.001, r: 0.045, fc: t => 500 + fc * exp(-t / 0.07), seed }); return norm(ends(drive(norm(x, 0.8), g).map(c => c.slice(0, n)), 0, 0.02)); }
module.exports = { adsr, bass, pad, choir, lead, glass, arp, brass, stab };
