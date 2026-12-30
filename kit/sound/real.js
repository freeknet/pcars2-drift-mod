// What we take from real recordings (list and licences in README.md): engine cycles from dyno pulls, and single bangs.
// The recordings are not in git, and only ffmpeg can open them. What we take from them is: recorded.bin, so another PC needs neither.
// It holds the opened recordings, silent where nothing is taken. After a change of PULLS or BANGS: node kit/sound/real.js --pack. Without both files load() gives null, and engine.js works with the synthetic engine alone.
const fs = require('fs'), path = require('path'), v8 = require('v8'), zlib = require('zlib');
const { FS, TAU, random, gain, clamp, mix, rms, peak, low, high, band, pole, run, power, read, readLoop, decode } = require('./dsp.js');
const { revs, angle, flatten } = require('./track.js');
const FOLDER = path.join(__dirname, '..', '..', 'build', 'sound', 'ref');
const PACK = path.join(__dirname, 'recorded.bin');
const POINTS = 4096;   // samples per engine cycle after flattening

// Where the engine is on the throttle or coasting. main: firing order. ruler: the notes that show the crank angle. All found with track.js and checked by eye on spectrograms.
const PULLS = {
  supraPull: { file: '496171', main: 3, lo: 1500, hi: 8500, from: 11, to: 25.4, ruler: [3, 6, 4.5, 1.5], whistle: [19.4, 25.3] },   // Toyota Supra with one turbo on a dyno: 3190 to 8060 rpm
  supraRevs: { file: '496171', main: 3, lo: 1500, hi: 6000, from: 0, to: 10.9, rate: 4, ruler: [3, 6] },                         // the same car, short revs from a fast idle
  supraCoast: { file: '496171', main: 3, lo: 1500, hi: 8500, from: 25.3, to: 29.5, rate: 2.5, ruler: [3, 6] },                    // foot off after the pull
  fourPull: { file: '183654', main: 2, lo: 1700, hi: 8000, from: 3.4, to: 23.3, rate: .3, half: 0, ruler: [2, 4, 3, 5] },         // four cylinders on a dyno: 2100 to 7400 rpm
  fourCoast: { file: '183654', main: 2, lo: 1500, hi: 8000, from: 23.05, to: 26.2, rate: 1.2, half: 0, ruler: [3, 2, 4], guide: [[23, 7360], [23.15, 7300], [23.6, 6400], [24, 5400], [24.3, 4750], [24.5, 4450], [25.2, 3400], [26.5, 2100]] },
};
// Moments of single bangs: [recording, second, length in ms]. Chosen by how far they stand out of the sound before them (24 to 54 dB, two of 12 to 17 dB on an idling V8).
const BANGS = [['505321', 3.486, 110], ['505321', 1.010, 45], ['505321', 2.262, 60], ['797835', 1.579, 60], ['797835', 1.777, 70], ['797835', 1.979, 70], ['797835', 2.184, 70], ['797835', 1.422, 60], ['797835', 1.387, 34], ['797835', 5.309, 70], ['385935', .211, 160], ['675723', 5.060, 110], ['675723', 5.840, 120], ['699840', 73.481, 60], ['699840', 76.001, 60], ['699840', 174.523, 60]];

// The turbo's own note climbs through the pull. In a loop it would jump at every joint, so it is followed and taken out. engine.js adds a steady one.
function takeWhistle(x, [from, to]) {
  const hop = 480, size = 2048, df = FS / size, rows = [], n = Math.floor((to - from) * FS / hop), lo = Math.floor(2100 / df), hi = Math.floor(15000 / df);
  for (let q = 0; q < n; q++) { const L = power(x, Math.round(from * FS) + q * hop - size / 2, size).map(v => 10 * Math.log10(v + 1e-12)), r = new Float32Array(hi - lo); for (let k = lo; k < hi; k++) { let s = 0; for (let j = 6; j < 16; j++) s += L[k - j] + L[k + j]; r[k - lo] = clamp(L[k] - s / 20, 0, 22); } rows.push(r); }
  let best = Array.from(rows[0]); const back = []; for (let q = 1; q < n; q++) { const next = [], f = []; for (let k = 0; k < hi - lo; k++) { let b = -1, w = k; for (let j = Math.max(0, k - 6); j <= k + 1 && j < hi - lo; j++) if (best[j] > b) { b = best[j]; w = j; } next.push(b + rows[q][k]); f.push(w); } back.push(f); best = next; }
  let k = best.indexOf(Math.max(...best)); const track = [k]; for (let q = back.length - 1; q >= 0; q--) track.unshift(k = back[q][k]);
  const y = Float32Array.from(x), a = Math.round(from * FS), len = n * hop, lpr = [pole(70), pole(70)], lpi = [pole(70), pole(70)], re = new Float32Array(len), im = new Float32Array(len), ph = new Float64Array(len); let p = 0, levels = [];
  const speed = i => { const q = Math.min(n - 1.001, i / hop), j = Math.floor(q); let s = 0, c = 0; for (let m = -4; m <= 5; m++) if (track[j + m] !== undefined) { s += track[j + m]; c++; } return (lo + s / c) * df; };
  for (let i = 0; i < len; i++) { ph[i] = p; p += TAU * speed(i) / FS; re[i] = x[a + i] * Math.cos(ph[i]); im[i] = -x[a + i] * Math.sin(ph[i]); }
  // Filter forwards and backwards, so that the copy we subtract is not late.
  for (const [s, f] of [[re, lpr], [im, lpi]]) { for (let i = 0; i < len; i++) s[i] = f[0](s[i]); for (let i = len - 1; i >= 0; i--) s[i] = f[1](s[i]); }
  for (let i = 0; i < len; i++) { const edge = Math.min(1, i / 4800, (len - i) / 4800); y[a + i] -= 2 * edge * (re[i] * Math.cos(ph[i]) - im[i] * Math.sin(ph[i])); if (i % 4800 === 0) levels.push([+(from + i / FS).toFixed(2), Math.round(speed(i)), +(20 * Math.log10(2 * Math.hypot(re[i], im[i]) + 1e-9)).toFixed(1)]); }
  return { x: y, levels };
}

const recipe = () => JSON.stringify([PULLS, BANGS]);
let cache = null;
function load(folder = FOLDER) {
  if (cache) return cache.none ? null : cache;
  const need = [...new Set([...Object.values(PULLS).map(p => p.file), ...BANGS.map(b => b[0])])], missing = need.filter(f => !fs.existsSync(path.join(folder, f + '.mp3')));
  let pack = null;
  if (missing.length) {
    pack = fs.existsSync(PACK) ? v8.deserialize(zlib.brotliDecompressSync(fs.readFileSync(PACK))) : null;
    if (pack?.recipe !== recipe()) { console.warn(`kit/sound: no recordings (${missing.join(', ')}) in build/sound/ref${pack ? ' and recorded.bin is older than the recipe' : ''}, so the engine is made by the synthesis alone. It sounds less real. The list is in kit/sound/README.md.`); cache = { none: true }; return null; }
  }
  const files = pack ? pack.files : {}, open = f => files[f] ||= decode(path.join(folder, f + '.mp3')), pulls = {}, whistles = {};
  for (const [name, p] of Object.entries(PULLS)) {
    let x = open(p.file); if (p.whistle) { const w = takeWhistle(x, p.whistle); x = w.x; whistles[name] = w.levels; }
    const g = p.guide, guide = g && (t => { let i = 0; while (i < g.length - 2 && g[i + 1][0] < t) i++; return g[i][1] + (g[i + 1][1] - g[i][1]) * clamp((t - g[i][0]) / (g[i + 1][0] - g[i][0]), 0, 1); });
    pulls[name] = flatten(run(x, high(28)), angle(x, revs(x, { ...p, guide }), { orders: p.ruler }), POINTS);
  }
  const bangs = BANGS.map(([file, at, ms], i) => cutBang(open(file), at, ms, `${file}@${at}`));
  return cache = { pulls, bangs, whistles };
}

// One bang on its own: starts at its first edge, fades into nothing, so that the room and the engine behind it do not come along. Peak 1.
function cutBang(x, at, ms, name) {
  const y = run(x.subarray(Math.round((at - .1) * FS), Math.round((at + ms / 1000 + .05) * FS)), high(55)), lead = Math.round(.1 * FS);
  let top = lead; for (let i = lead - 240; i < lead + 960; i++) if (Math.abs(y[i]) > Math.abs(y[top])) top = i; let start = top; while (start > lead - 480 && start > top - 360 && rms(y, start - 24, start) > Math.abs(y[top]) * .06) start -= 12;
  const n = Math.round(ms / 1000 * FS), out = new Float32Array(n), hold = (top - start) / FS + ms / 1000 * .22, tau = ms / 1000 * .22; for (let i = 0; i < n; i++) { const w = i / FS; out[i] = (y[start + i] || 0) * Math.min(1, i / 20) * (w < hold ? 1 : Math.exp(-(w - hold) / tau)) * Math.min(1, (n - i) / 300); }
  const p = peak(out); return { name, y: out.map(v => v / p) };
}

// A loop from a pull: pieces of a few engine cycles recorded near the wanted revs, laid end to end at the same crank angle with soft joints.
//   reach  how far the revs of a piece may lie away (.08 = 8 percent)     even  0 to 1, how much the loudness of the cycles is levelled
//   balance  1 keeps the engine as recorded, 0 makes all its cylinders alike (n = cylinders)
function weave(flat, { rpm, cycles, length, seed, reach = .08, piece = [5, 13], even = .6, balance = 1, n = 1, drift = () => 0, calm = 0 }) {
  const P = flat.points, R = random('weave ' + seed), S = 256, ok = []; let r = reach; const count = () => { ok.length = 0; for (let c = 1; c < flat.count - 2; c++) if (Math.abs(Math.log(flat.rpm[c] / rpm)) < r) ok.push(c); }; count(); while (ok.length < 14 && r < .6) { r *= 1.15; count(); }
  if (ok.length < 6) throw new Error(`no recorded cycles near ${rpm} rpm`);
  const level = c => rms(flat.y, c * P, (c + 1) * P), mid = ok.map(level).sort((a, b) => a - b)[ok.length >> 1];
  // Small pictures of the cycles, to find the turn at which two of them fit best.
  const small = new Map(), pic = c => { if (!small.has(c)) { const s = new Float32Array(S), w = P / S; let e = 0; for (let i = 0; i < S; i++) { let v = 0; for (let k = 0; k < w; k++) v += flat.y[c * P + i * w + k] || 0; s[i] = v; e += v * v; } e = Math.sqrt(e) + 1e-9; small.set(c, s.map(v => v / e)); } return small.get(c); };
  const fit = (a, b) => { const x = pic(a), y = pic(b); let best = -2, at = 0; for (let s = 0; s < S; s++) { let v = 0; for (let i = 0; i < S; i += 2) v += x[i] * y[(i + s) % S]; if (v > best) { best = v; at = s; } } return { v: best * 2, turn: (at > S / 2 ? at - S : at) / S }; };
  const set = new Set(ok), used = new Map(), pieces = []; let filled = 0, turn = 0, prev = null, stuck = 0;
  while (filled < cycles) {
    let want = Math.round(R.between(...piece)); if (cycles - filled - want < piece[0]) want = cycles - filled; const last = filled + want >= cycles; let best = null;
    for (let t = 0; t < 60; t++) { const c = R.pick(ok); let len = want; while (len > 1 && !set.has(c + len)) len--; if (len < want && !last && len < 3) continue; if (last && len < want) continue;
      let old = 0; for (let k = 0; k < len; k++) old += used.get(c + k) || 0; let score = -.35 * old / len, tn = 0; if (prev) { const f = fit(prev.c + prev.len, c); score += f.v; tn = prev.turn + f.turn; } if (last && pieces.length) { const f = fit(c + len, pieces[0].c), e = tn + f.turn - Math.round(tn + f.turn); score += f.v - 6 * Math.abs(e); if (!best || score > best.score) best = { c, len, turn: tn, score, slip: e }; } else if (!best || score > best.score) best = { c, len, turn: tn, score, slip: 0 }; }
    if (!best) { if (piece[0] === 2 && ++stuck > 20) return { y: null }; /* no two cycles in a row to be had: the caller then plays the calculated engine alone */ piece = [Math.max(2, piece[0] - 2), Math.max(3, piece[1] - 3)]; continue; }
    for (let k = 0; k < best.len; k++) used.set(best.c + k, (used.get(best.c + k) || 0) + 1); pieces.push({ ...best, at: filled }); filled += best.len; prev = pieces.at(-1);
  }
  // Lay them out. A joint is one cycle long; where both sides agree a straight fade keeps the loudness, where they are noise it needs a lift, so the middle way.
  const total = cycles * P, y = new Float32Array(total), F = P;
  for (const p of pieces) for (let i = -F / 2; i < p.len * P + F / 2; i++) { const a = clamp(i / F + .5, 0, 1), b = clamp((p.len * P - i) / F + .5, 0, 1), k = Math.min(a, b), g = pieces.length === 1 && 0 ? 1 : k / Math.sqrt(k * k + (1 - k) * (1 - k) + 1.2 * k * (1 - k)), pos = p.c * P + i + (p.turn - p.slip * i / (p.len * P)) * P, src = Math.floor(pos), f = pos - src, c = Math.min(flat.count - 1, Math.max(0, Math.floor(pos / P)));
    y[((p.at * P + i) % total + total) % total] += g * ((flat.y[src] || 0) * (1 - f) + (flat.y[src + 1] || 0) * f) * (mid / level2(c)) ** even; }
  function level2(c) { if (!level2.m) level2.m = new Map(); if (!level2.m.has(c)) level2.m.set(c, level(c) + 1e-6); return level2.m.get(c); }
  let z = y;
  // Mean of neighbouring cycles: the engine stays, noise that has nothing to do with it gets weaker.
  if (calm) { const w = [1, .8, .5, .25], sum = 1 + 2 * (.8 + .5 + .25); z = Float32Array.from(z, (v, i) => { let s = v; for (let k = 1; k < 4; k++) s += w[k] * (y[(i + k * P) % total] + y[(i - k * P + total) % total]); return mix(v, s / sum, calm); }); }
  // Mean over the firings of one cycle: what is left are the notes all cylinders share. Mixed in to make them more alike.
  if (balance < 1 && n > 1) { const step = P / n, w = z; z = Float32Array.from(w, (v, i) => { let s = 0; for (let k = 0; k < n; k++) s += w[(i + Math.round(k * step) + total) % total]; return mix(s / n, v, balance); }); }
  const out = new Float32Array(length); for (let i = 0; i < length; i++) { const u = i / length; out[i] = readLoop(z, (u * cycles + drift(u)) * P); }
  return { y: out, used: used.size, pieces: pieces.length };
}
module.exports = { load, weave, cutBang, PULLS, BANGS, FOLDER };
if (require.main === module && process.argv[2] === '--pack') {
  const whole = new Set(Object.values(PULLS).map(p => p.file)), files = {};
  for (const [f, at, ms] of [...Object.values(PULLS).map(p => [p.file]), ...BANGS]) { const x = decode(path.join(FOLDER, f + '.mp3')); if (whole.has(f)) { files[f] = x; continue; }
    const y = files[f] ||= new Float32Array(x.length), a = Math.max(0, Math.round((at - .2) * FS)), b = Math.round((at + ms / 1000 + .2) * FS); y.set(x.subarray(a, b), a); }
  const data = v8.serialize({ recipe: recipe(), files }), small = zlib.brotliCompressSync(data, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9, [zlib.constants.BROTLI_PARAM_LGWIN]: 24 } });
  fs.writeFileSync(PACK, small); console.log(`recorded.bin: ${(small.length / 1e6).toFixed(1)} MB, ${(data.length / 1e6).toFixed(1)} MB unpacked`);
}
