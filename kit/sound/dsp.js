// Small tools for sound: random numbers, filters, spectra, stretching, WAV files. Everything works on Float32Array at 48 kHz.
const { execFileSync } = require('child_process'), fs = require('fs');
const FS = 48000, TAU = 2 * Math.PI;

// The same seed always gives the same numbers, so a build can be repeated byte for byte.
function random(seed) {
  let s = 2166136261; for (const c of String(seed)) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
  const next = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  next.normal = () => Math.sqrt(-2 * Math.log(next() + 1e-12)) * Math.cos(TAU * next());
  next.between = (a, b) => a + (b - a) * next(); next.pick = list => list[Math.floor(next() * list.length)];
  return next;
}
const dB = x => 20 * Math.log10(Math.abs(x) + 1e-12), gain = d => 10 ** (d / 20), clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k;
const smooth = (x, a, b) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); };
const peak = x => { let p = 0; for (const v of x) { const a = Math.abs(v); if (a > p) p = a; } return p; };

// ---------------------------------------------------------------- filters, as functions that take one value and give one
function biquad(b0, b1, b2, a0, a1, a2) { b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return x => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; }
const at = (f, q) => { const w = TAU * Math.min(f, FS * .49) / FS; return [Math.cos(w), Math.sin(w) / 2 / q]; };
const low = (f, q = .7071) => { const [c, a] = at(f, q); return biquad((1 - c) / 2, 1 - c, (1 - c) / 2, 1 + a, -2 * c, 1 - a); };
const high = (f, q = .7071) => { const [c, a] = at(f, q); return biquad((1 + c) / 2, -1 - c, (1 + c) / 2, 1 + a, -2 * c, 1 - a); };
const band = (f, q) => { const [c, a] = at(f, q); return biquad(a, 0, -a, 1 + a, -2 * c, 1 - a); };
const bell = (f, q, g) => { const [c, a] = at(f, q), A = 10 ** (g / 40); return biquad(1 + a * A, -2 * c, 1 - a * A, 1 + a / A, -2 * c, 1 - a / A); };
const shelf = (f, g, up = true) => { const [c, a] = at(f, .7071), A = 10 ** (g / 40), r = 2 * Math.sqrt(A) * a, s = up ? 1 : -1;
  return biquad(A * (A + 1 + s * (A - 1) * c + r), -2 * s * A * (A - 1 + s * (A + 1) * c), A * (A + 1 + s * (A - 1) * c - r), A + 1 - s * (A - 1) * c + r, 2 * s * (A - 1 - s * (A + 1) * c), A + 1 - s * (A - 1) * c - r); };
const pole = f => { const k = 1 - Math.exp(-TAU * f / FS); let y = 0; return x => y += k * (x - y); };
const run = (x, ...filters) => { const y = Float32Array.from(x); for (const f of filters) for (let i = 0; i < y.length; i++) y[i] = f(y[i]); return y; };
// For a loop: the filter first hears the end of the sound, so that its memory fits at the seam.
const runLoop = (x, ...filters) => { const n = x.length, lead = Math.min(n, FS); let y = Float32Array.from(x); for (const f of filters) { for (let i = n - lead; i < n; i++) f(y[i]); y = y.map(f); } return y; };

// ---------------------------------------------------------------- spectra
const tables = new Map();
function fft(re, im) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  if (!tables.has(n)) { const c = new Float64Array(n / 2), s = new Float64Array(n / 2); for (let k = 0; k < n / 2; k++) { c[k] = Math.cos(TAU * k / n); s[k] = -Math.sin(TAU * k / n); } tables.set(n, [c, s]); }
  const [wc, ws] = tables.get(n);
  for (let l = 2; l <= n; l <<= 1) { const h = l >> 1, step = n / l; for (let i = 0; i < n; i += l) for (let k = 0, t = 0; k < h; k++, t += step) { const a = i + k, b = a + h, x = re[b] * wc[t] - im[b] * ws[t], y = re[b] * ws[t] + im[b] * wc[t]; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
}
function ifft(re, im) { fft(im, re); const n = re.length; for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; } }
// Power of one windowed piece that starts at `from`.
function power(x, from, size) { const re = new Float64Array(size), im = new Float64Array(size); for (let i = 0; i < size; i++) re[i] = (x[from + i] || 0) * (.5 - .5 * Math.cos(TAU * i / size)); fft(re, im); const p = new Float64Array(size / 2); for (let k = 0; k < size / 2; k++) p[k] = re[k] * re[k] + im[k] * im[k]; return p; }
function meanPower(x, size = 8192, a = 0, b = x.length) { const p = new Float64Array(size / 2); let n = 0; for (let s = a; s + size <= b || !n; s += size >> 1) { const q = power(x, s, size); for (let k = 0; k < p.length; k++) p[k] += q[k]; n++; } return p.map(v => v / n); }

// ---------------------------------------------------------------- reading at a place between two samples (8 points, windowed sinc)
const PTS = 8, STEPS = 512, SINC = new Float32Array((STEPS + 1) * PTS);
for (let s = 0; s <= STEPS; s++) { let sum = 0; for (let k = 0; k < PTS; k++) { const d = k - PTS / 2 + 1 - s / STEPS, w = Math.cos(Math.PI * d / (PTS + .5)) ** 2, v = Math.abs(d) < 1e-9 ? 1 : Math.sin(Math.PI * d) / (Math.PI * d) * w; SINC[s * PTS + k] = v; sum += v; } for (let k = 0; k < PTS; k++) SINC[s * PTS + k] /= sum; }
function read(x, p) { const i = Math.floor(p), s = Math.round((p - i) * STEPS) * PTS, o = i - PTS / 2 + 1; let y = 0; for (let k = 0; k < PTS; k++) y += (x[o + k] || 0) * SINC[s + k]; return y; }
function readLoop(x, p) { const n = x.length, i = Math.floor(p), s = Math.round((p - i) * STEPS) * PTS, o = i - PTS / 2 + 1; let y = 0; for (let k = 0; k < PTS; k++) y += x[((o + k) % n + n) % n] * SINC[s + k]; return y; }

// ---------------------------------------------------------------- files
// ffmpeg decodes the recordings. One channel: `pan` picks a side, because two microphones added together cancel some of the high notes.
const decode = (file, pan = 'mono|c0=.5*c0+.5*c1', filter = '') => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-af', (pan ? 'pan=' + pan + ',' : '') + (filter ? filter + ',' : '') + 'aresample=48000', '-ac', '1', '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3))); };
const toInt16 = x => Int16Array.from(x, v => clamp(Math.round(v * 32767), -32768, 32767));
function writeWav(file, channels) { const n = channels[0].length, c = channels.length, b = Buffer.alloc(44 + 2 * n * c); b.write('RIFF', 0); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(c, 22); b.writeUInt32LE(FS, 24); b.writeUInt32LE(FS * 2 * c, 28); b.writeUInt16LE(2 * c, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(2 * n * c, 40);
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) { const v = channels[k][i]; b.writeInt16LE(channels[k] instanceof Int16Array ? v : clamp(Math.round(v * 32767), -32768, 32767), 44 + 2 * (i * c + k)); } fs.writeFileSync(file, b); }
function readWav(file) { const b = fs.readFileSync(file), c = b.readUInt16LE(22), rate = b.readUInt32LE(24); let p = 12; while (b.toString('latin1', p, p + 4) !== 'data') p += 8 + b.readUInt32LE(p + 4); const n = Math.min(b.readUInt32LE(p + 4), b.length - p - 8) / 2 / c | 0; return { rate, channels: Array.from({ length: c }, (_, k) => Float32Array.from({ length: n }, (_, i) => b.readInt16LE(p + 8 + 2 * (i * c + k)) / 32768)) }; }

module.exports = { FS, TAU, random, dB, gain, clamp, mix, smooth, rms, peak, biquad, low, high, band, bell, shelf, pole, run, runLoop, fft, ifft, power, meanPower, read, readLoop, decode, toInt16, writeWav, readWav };
