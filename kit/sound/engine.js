// Makes all engine samples of a car: node kit/sound/engine.js [supra] [eclipse] [--out <folder>] [--only <word>] [--synthetic]
//   Writes build/sound/<car>/<number>-<name>.wav and layers.json (which sample sounds when). About one minute for both cars.
// For the bank maker: const { samples, layers, tracks } = require('../kit/sound/engine.js').render('supra')
//   (or render() with the content of supra.json)
//   samples: 26 pieces { name, rate, channels: [Int16Array, ...] } in the order of the stock bank Mitsubishi_Evo_IX, ready for setSamples() in tools/fsb.js.
// Each engine sample is a mix of real engine cycles from a dyno pull (real.js) and a synthetic engine (synth.js) at the same crank angle.
// The recordings give the dirt and the life, the synthesis gives clean low notes, exact revs, and the character we want.
const fs = require('fs'), path = require('path');
const { FS, TAU, random, gain, clamp, mix, rms, peak, low, high, band, shelf, run, runLoop, fft, meanPower, read, readLoop, toInt16, writeWav } = require('./dsp.js');
const { exhaust, bay, blast, wander, noise } = require('./synth.js');
const real = require('./real.js');
const { layout } = require('./layout.js');

const EDGES = [31, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
// Share of each octave in dB of the whole.
function octaves(x) { const size = 8192, p = meanPower(x, size), df = FS / size, e = EDGES.slice(1).map((hi, i) => { let s = 1e-12; for (let k = Math.ceil(EDGES[i] / df); k < hi / df; k++) s += p[k]; return s; }), sum = e.reduce((a, b) => a + b, 0); return e.map(v => 10 * Math.log10(v / sum)); }
// Lines are given for a few revs; between them we slide.
function between(table, rpm) { const k = Object.keys(table).map(Number).sort((a, b) => a - b); if (rpm <= k[0]) return table[k[0]]; for (let i = 1; i < k.length; i++) if (rpm <= k[i]) { const f = (rpm - k[i - 1]) / (k[i] - k[i - 1]); return table[k[i - 1]].map((v, q) => mix(v, table[k[i]][q], f)); } return table[k.at(-1)]; }
// Moves the octaves towards the wanted balance, with one gentle filter, so that recordings with different microphones become one engine. The loop stays closed, because the filter runs round it.
function tone(x, want, strength, most = 11) {
  const have = octaves(x), top = Math.max(...want.map((w, i) => w - have[i]).filter((_, i) => want[i] > -16)), step = want.map((w, i) => clamp((w - have[i]) * strength, -most, most)), mid = EDGES.slice(1).map((h, i) => Math.log2(Math.sqrt(h * EDGES[i])));
  const TAPS = 1024, re = new Float64Array(TAPS), im = new Float64Array(TAPS); for (let k = 0; k <= TAPS / 2; k++) { const f = Math.log2(Math.max(20, k * FS / TAPS)); let g; if (f <= mid[0]) g = step[0]; else if (f >= mid.at(-1)) g = step.at(-1); else { let i = 0; while (mid[i + 1] < f) i++; const s = (f - mid[i]) / (mid[i + 1] - mid[i]); g = mix(step[i], step[i + 1], s * s * (3 - 2 * s)); } re[k] = gain(g); if (k && k < TAPS / 2) re[TAPS - k] = re[k]; }
  fft(im, re); const h = new Float32Array(TAPS); for (let i = 0; i < TAPS; i++) h[(i + TAPS / 2) % TAPS] = re[i] / TAPS * (.5 - .5 * Math.cos(TAU * ((i + TAPS / 2) % TAPS) / TAPS));
  const n = x.length, y = new Float32Array(n), long = new Float32Array(n + TAPS); for (let i = 0; i < long.length; i++) long[i] = x[((i - TAPS / 2) % n + n) % n]; for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < TAPS; k++) s += h[k] * long[i + k]; y[i] = s; }
  return y;
}
const scale = (x, db) => { const g = gain(db) / (rms(x) + 1e-9); return x.map(v => v * g); };
// Soft edge at full scale instead of a hard one.
const soft = x => x.map(v => { const a = Math.abs(v); return a < .7 ? v : Math.sign(v) * (.7 + .285 * Math.tanh((a - .7) / .285)); });
// The amplifier and the overdriven pipe: loud peaks are pressed flat, more on one side than on the other, which adds even notes.
const press = (x, drive, lean) => { const g = drive / (rms(x) * 2.2 + 1e-9), y = x.map(v => Math.tanh(v * g + lean * (v * g) ** 2)); let m = 0; for (const v of y) m += v / y.length; return y.map(v => v - m); };
const mixIn = (y, x, at, g) => { const n = y.length, s = Math.round(at); for (let i = 0; i < x.length; i++) y[((s + i) % n + n) % n] += x[i] * g; };

// Turns b against a until their low notes push together, and adds them.
function join(a, b, share, cycles) {
  const la = runLoop(a, low(420)), lb = runLoop(b, low(420)), n = a.length, per = n / cycles; let best = -1e9, at = 0; for (let s = 0; s < per; s += 6) { let v = 0; for (let i = 0; i < n; i += 37) v += la[i] * lb[(i + s) % n]; if (v > best) { best = v; at = Math.round(s); } }
  const ga = share / (rms(a) + 1e-9), gb = (1 - share) / (rms(b) + 1e-9); return a.map((v, i) => v * ga + b[(i + at) % n] * gb);
}

// Whole engine cycles in whole frames of 256 samples: { cycles, length }.
const turns = ({ at, s }) => { const cycles = Math.round(s * at / 120); return { cycles, length: Math.round(cycles * 120 * FS / at / 256) * 256 }; };
// One running engine at steady revs, from the exhaust ('ex') or from the engine bay ('in'). Gives one or two channels, loudness 0.1 RMS, before the tone is set.
function note(car, material, { side, at, load, s, seed }) {
  const { cycles, length } = turns({ at, s }), rpm = cycles * 120 * FS / length, drift = wander(seed, cycles, at < 1500 ? .006 : .0025), e = car.engine, on = load > .15;
  const s1 = exhaust(e, { rpm, load, cycles, length, seed, drift }), rec = car.recorded, name = on ? at < 2350 ? rec.low : rec.on : rec.off;
  const recorded = k => { if (!material) return null; const p = material.pulls[name], near = p.rpm.filter(r => Math.abs(Math.log(r / rpm)) < .3).length; if (near < 10) return null; return real.weave(p, { rpm, cycles, length, seed: seed + k, drift, balance: rec.balance, n: e.cylinders, even: on ? .6 : .4, reach: on ? .07 : .12, calm: on ? 0 : .5, piece: on ? [5, 13] : [4, 9] }).y; };
  if (side === 'ex') { const r = recorded(''); return { cycles, length, rpm, channels: [r ? join(r, s1.out, rec.share[on ? 'on' : 'off'], cycles) : s1.out] }; }
  // Engine bay: left and right get other pieces of the same pull, so they are related but not the same, as with two microphones.
  const b = bay(e, { rpm, load, cycles, length, seed, flow: s1.flow, drift }); return { cycles, length, rpm, channels: b.map((x, k) => { const r = recorded(k ? ' right' : ' left'), leak = runLoop(s1.out, high(160)), own = join(x, leak, .6, cycles); return r ? join(runLoop(r, high(110)), own, rec.share.in * (on ? 1 : .7), cycles) : own; }) };
}
const finish = (car, side, on, rpm, x) => { const d = car.drive, t = car.tone; let y = tone(x, between(t[side][on ? 'on' : 'off'], rpm), t.strength); y = press(y, d[on ? 'on' : 'off'] * (side === 'in' ? .7 : 1), d.lean); return tone(y, between(t[side][on ? 'on' : 'off'], rpm), t.strength * .6, 6); };

// ---------------------------------------------------------------- the limiter
// The spark is cut, the engine falls silent, unburnt mixture goes off in the pipe, the spark comes back. The loop starts with a moment of full noise, then the first cut.
// Lengths follow a real launch limiter (recording 369797): about 11 cuts a second, uneven, loud bangs with weaker ones between them, up to 20 dB between bang and gap.
function rhythm(car, length, seed) {
  const R = random('rhythm ' + seed), l = car.limiter, ms = FS / 1000, cuts = [], bangs = []; let t = 55 * ms, streak = 0;
  while (t < length - 40 * ms) {
    let c = l.cut[0] * Math.max(.55, 1 + l.cut[1] * R.normal()), f = l.fire[0] * Math.max(.45, 1 + l.fire[1] * R.normal()); const long = R() < l.long; if (long) c = Math.min(74, c * R.between(1.5, 1.9)); if (R() < .07) f *= 1.9;
    const left = length - t; if (left < (c + f) * 1.5 * ms) { c = left / ms * .52; f = left / ms - c; } const a = t, b = t + c * ms; cuts.push([a, b]);
    // Never two silent cuts in a row, and never the same kind of bang too often: the ear finds a pattern quickly.
    const dice = long ? 1 : R(), none = dice < l.none && streak < 1, big = !none && dice > 1 - l.big; streak = none ? streak + 1 : 0;
    if (!none) { const late = long || R() < .62, when = late ? b + R.between(-7, 5) * ms : mix(a, b, R.between(.35, .7)); bangs.push({ at: when, db: (big ? R.between(0, 3) : -4 + R.normal() * 2.4) + l.bang, big }); if (R() < .3) bangs.push({ at: when + R.between(9, 22) * ms, db: -9 + R.normal() * 2.5 + l.bang, big: false }); }
    for (let k = R() < l.crackle ? 1 + (R() < .4) : 0; k > 0; k--) bangs.push({ at: R.between(a, b + 5 * ms), db: R.between(-20, -11) + l.bang, big: false, thin: true });
    t = b + f * ms;
  }
  return { cuts, bangs };
}
// Each bang is another one: real ones at another pitch, colour and strength, on top of a synthetic blast that gives the sharp front.
function makeBang(car, material, b, seed) {
  const R = random('bang ' + seed), l = car.limiter, syn = blast(seed, { ms: b.thin ? .5 : b.big ? 1.5 : 1.1, hz: car.engine.blast.hz * (b.thin ? 1.4 : 1), tail: b.big ? 24 : b.thin ? 5 : 12, boom: l.boom * (b.big ? 1.3 : b.thin ? 0 : .7) }), n = Math.round((b.big ? .13 : b.thin ? .035 : .075) * FS), y = new Float32Array(n), put = (x, step, g) => { for (let i = 0; i < n && i * step < x.length - 5; i++) y[i] += read(x, i * step) * g; };
  put(syn, 1, material ? .5 : 1); if (material) { put(R.pick(material.bangs).y, R.between(...l.pitch), 1); if (!b.thin && R() < .6) put(R.pick(material.bangs).y, R.between(...l.pitch), .55 * (R() < .5 ? -1 : 1)); }
  const lift = R.between(-3, 4), z = run(y, shelf(1500, lift), high(b.thin ? 350 : 50)), p = peak(z); return z.map((v, i) => v / p * Math.min(1, (n - i) / 400));
}
function limiter(car, material, slot, seed) {
  const { side, at, s } = slot, on = note(car, material, { side, at, load: 1, s, seed }), off = note(car, material, { side, at, load: 0, s, seed: seed + ' cut' }), N = on.length, { cuts, bangs } = rhythm(car, N, car.id), inside = side === 'in';
  // How open the engine is, 0 to 1: falls within some milliseconds as the pipe empties, comes back at once and a little too strong.
  const open = new Float32Array(N).fill(1), ms = FS / 1000, fall = inside ? 9 : 5.5, floor = inside ? .20 : .045; for (const [a, b] of cuts) { for (let i = Math.round(a); i < b; i++) { const w = (i - a) / ms; open[i % N] = Math.max(floor, Math.exp(-w / fall)); } for (let i = Math.round(b); i < b + 30 * ms; i++) { const w = (i - b) / ms, v = (1 - Math.exp(-w / 1.2)) * (1 + .4 * Math.exp(-w / 9)); if (i < N) open[i] = Math.max(floor, v); } }
  // The revs sag while there is no spark and jump up again after it. The game's own swing comes on top.
  const bend = new Float32Array(N), turn = new Float32Array(N); let v = 0, sum = 0; for (let i = 0, j = 0; i < N; i++) { while (j < cuts.length - 1 && i >= cuts[j][1]) j++; v += ((i >= cuts[j][0] && i < cuts[j][1] ? -1 : 1) - v) / (22 * ms); bend[i] = v; sum += v / N; } v = 0; for (let i = 0; i < N; i++) { v += (bend[i] - sum) * car.limiter.sag; turn[i] = v; } const sway = x => x.map((_, i) => readLoop(x, i + turn[i]));
  const made = bangs.map((b, i) => ({ ...b, y: makeBang(car, material, b, `${car.id} ${i}`) }));
  // In the engine bay the same bangs arrive through the floor: weaker and dull.
  const heard = new Float32Array(N); for (const b of made) mixIn(heard, b.y, b.at, gain(b.db + (inside ? -11 : 0))); const through = inside ? runLoop(heard, low(1400)) : heard;
  const level = gain(car.limiter.note), channels = on.channels.map((x, k) => { const y = sway(scale(finish(car, side, true, at, x), 0)), z = sway(scale(finish(car, side, false, at, off.channels[k]), 0)); return soft(y.map((v, i) => (v * open[i] + z[i] * .16 * (1 - Math.min(1, open[i]))) * level + through[k ? (i + N - 14) % N : i] * .92)); });
  return { channels, cuts, bangs: made.map(({ y, ...b }) => b), length: N, rpm: on.rpm };
}

// ---------------------------------------------------------------- extra layers
// Foot off the throttle: pops and crackle over a low rumble. The game plays it at its own pitch, whatever the revs are, and it runs all the time in silence, so each lift hits another place in it.
function burble(car, material, { s }, seed) {
  const N = Math.round(s * FS / 256) * 256, R = random('burble ' + seed), y = new Float32Array(N), l = car.limiter; let t = 0, i = 0;
  // Pops come in small groups with a rest between them.
  while (t < N) { const group = 1 + Math.floor(R() * 5); for (let k = 0; k < group; k++) { const big = R() < .12; mixIn(y, makeBang(car, material, { big, thin: !big && R() < .55 }, `${car.id} burble ${i++}`), t, gain(big ? R.between(-4, 0) : R.between(-17, -5))); t += R.between(.018, .075) * FS; } t += R.between(.05, .26) * FS; }
  const rumble = runLoop(noise('rumble ' + seed, N), band(car.engine.cylinders === 6 ? 85 : 120, 1.1)), swell = runLoop(noise('swell ' + seed, N), low(9), low(9)), k = .9 / (rms(swell) + 1e-9), g = .045 / (rms(rumble) + 1e-9);
  return [soft(y.map((v, q) => v * .85 + rumble[q] * g * clamp(1 + .6 * swell[q] * k, .2, 2.2)))];
}
// A few low notes that follow the revs, pressed a little so that they hum in the car. orders: [note, strength]
function hum(car, { at, s }, orders, seed, dirt) {
  const { cycles, length: N } = turns({ at, s }), drift = wander('hum ' + seed, cycles, .003), R = random('hum ' + seed), beat = [2, 3, 5].map(k => [k, R() * TAU]), air = runLoop(noise('hum ' + seed, N), band(orders[0][0] * at / 60 * 1.5, .8)), y = new Float32Array(N); const p = orders.map(() => R() * TAU);
  for (let i = 0; i < N; i++) { const u = i / N, turn = (u * cycles + drift(u)) * 2; let v = 0; orders.forEach(([o, a], q) => { v += a * Math.sin(TAU * o * turn + p[q]); }); const swell = 1 + .12 * beat.reduce((m, [k, f]) => m + Math.sin(TAU * k * u + f), 0); y[i] = Math.tanh(v * swell * .9 + dirt * air[i]); }
  return [y];
}
// Panels and trim that buzz with the engine. The pitch stays, so it is only noise with a rough beat.
function shake({ s }, seed) { const N = Math.round(s * FS / 256) * 256, a = runLoop(noise('shake ' + seed, N), band(340, 1.4)), b = runLoop(noise('shake2 ' + seed, N), band(1250, 1)), m = runLoop(noise('shake3 ' + seed, N), low(38)), g = 1 / rms(m); return [a.map((v, i) => (v / 1 + .5 * b[i]) * clamp(.6 + .7 * m[i] * g, .05, 2.5))]; }

const carOf = id => JSON.parse(fs.readFileSync(path.join(__dirname, id.replace(/^Drift_/, '').toLowerCase() + '.json'), 'utf8'));
// { car, samples, layers, tracks, notes }
function render(id, { synthetic = false, only = null, log = () => {} } = {}) {
  const car = typeof id === 'string' ? carOf(id) : id, material = synthetic ? null : real.load(), { layers, tracks } = layout(car), samples = [], notes = {}, short = car.id.replace('Drift_', '').toLowerCase();
  for (const l of layers) {
    if (samples[l.nr] || only && !l.name.includes(only)) continue; const seed = `${car.id} ${l.name}`, t0 = Date.now(); let channels;
    if (l.kind === 'engine') channels = note(car, material, { ...l, seed }).channels.map(x => finish(car, l.side, l.track === 'on', l.at, x));
    else if (l.kind === 'limiter') { const m = limiter(car, material, l, seed); channels = m.channels; notes[l.name] = { cuts: m.cuts, bangs: m.bangs }; }
    else if (l.kind === 'burble') channels = burble(car, material, l, seed); else if (l.kind === 'drone') channels = hum(car, l, car.drone, seed, .35); else if (l.kind === 'sub') channels = hum(car, l, car.sub, seed, .1); else channels = shake(l, seed);
    // One factor for both channels, so that the sides keep their difference. The limiter already has its loudness: its peaks belong to the bangs.
    if (l.kind !== 'limiter' && l.kind !== 'burble') { const g = gain(l.db) / (Math.sqrt(channels.reduce((q, x) => q + rms(x) ** 2, 0) / channels.length) + 1e-9); channels = channels.map(x => soft(x.map(v => v * g))); }
    samples[l.nr] = { name: `${short}_${l.name}`, rate: FS, channels: channels.map(toInt16) }; log(`${String(l.nr).padStart(2)} ${l.name.padEnd(18)} ${(channels[0].length / FS).toFixed(2)} s, ${((Date.now() - t0) / 1000).toFixed(1)} s work`);
  }
  // The game turns the pitch by revs / at. The length was rounded to whole frames, so the true revs differ a little; the bank may use this number as "root".
  for (const l of layers) if (l.follow !== false) { const { cycles, length } = turns(l); l.root = +(cycles * 120 * FS / length).toFixed(2); }
  return { car, samples, layers, tracks, notes };
}

if (require.main === module) {
  const a = process.argv.slice(2), take = f => { const i = a.indexOf(f); return i < 0 ? null : a.splice(i, 2)[1]; }, out = take('--out') || path.join(__dirname, '..', '..', 'build', 'sound'), only = take('--only'), synthetic = a.includes('--synthetic'), cars = a.filter(x => !x.startsWith('--'));
  for (const id of cars.length ? cars : ['supra', 'eclipse']) {
    const r = render(id, { synthetic, only, log: console.log }), dir = path.join(out, id); fs.mkdirSync(dir, { recursive: true });
    const table = path.join(dir, 'layers.json'), before = only && fs.existsSync(table) ? JSON.parse(fs.readFileSync(table, 'utf8')).notes : {};
    r.samples.forEach((s, i) => writeWav(path.join(dir, `${String(i).padStart(2, '0')}-${s.name}.wav`), s.channels)); fs.writeFileSync(table, JSON.stringify({ car: r.car.id, layers: r.layers, tracks: r.tracks, notes: { ...before, ...r.notes } }, null, 1)); console.log(`${id}: ${r.samples.filter(Boolean).length} samples in ${dir}`);
  }
}
module.exports = { render, carOf, octaves, tone, between };
