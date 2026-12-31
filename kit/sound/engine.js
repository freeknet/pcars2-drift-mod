// Makes all engine samples of a car: node kit/sound/engine.js [supra] [eclipse] [--out <folder>] [--only <word>] [--synthetic]
//   Writes build/sound/<car>/<number>-<name>.wav and layers.json (which sample sounds when). About one minute for both cars.
// For the bank maker: const { samples, layers, tracks } = require('../kit/sound/engine.js').render('supra')
//   (or render() with the content of supra.json)
//   samples: 26 pieces { name, rate, channels: [Int16Array, ...] } in the order of the stock bank Mitsubishi_Evo_IX, ready for setSamples() in tools/fsb.js.
// Each engine sample is a mix of real engine cycles from a dyno pull (real.js) and a synthetic engine (synth.js) at the same crank angle.
// The recordings give the dirt and the life, the synthesis gives clean low notes, exact revs, and the character we want.
const fs = require('fs'), path = require('path');
const { FS, TAU, random, gain, clamp, mix, rms, peak, low, high, band, shelf, pole, run, runLoop, fft, meanPower, read, readLoop, toInt16, writeWav } = require('./dsp.js');
const { exhaust, bay, blast, wander, noise, clatter, compound } = require('./synth.js');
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
// Soft edge below full scale instead of a hard one. The room above is for the codec of the bank, whose errors would touch full scale otherwise. They are largest at the front of a bang.
const soft = (x, top = .96) => x.map(v => { const a = Math.abs(v), room = top - .7; return a < .7 ? v : Math.sign(v) * (.7 + room * Math.tanh((a - .7) / room)); });
// The amplifier and the overdriven pipe: loud peaks are pressed flat, more on one side than on the other, which adds even notes.
const press = (x, drive, lean) => { const g = drive / (rms(x) * 2.2 + 1e-9), y = x.map(v => Math.tanh(v * g + lean * (v * g) ** 2)); let m = 0; for (const v of y) m += v / y.length; return y.map(v => v - m); };
const mixIn = (y, x, at, g) => { const n = y.length, s = Math.round(at); for (let i = 0; i < x.length; i++) y[((s + i) % n + n) % n] += x[i] * g; };

// Turns b against a until their low notes push together, and adds them.
function join(a, b, share, cycles) {
  const la = runLoop(a, low(420)), lb = runLoop(b, low(420)), n = a.length, per = n / cycles; let best = -1e9, at = 0; for (let s = 0; s < per; s += 6) { let v = 0; for (let i = 0; i < n; i += 37) v += la[i] * lb[(i + s) % n]; if (v > best) { best = v; at = Math.round(s); } }
  const ga = share / (rms(a) + 1e-9), gb = (1 - share) / (rms(b) + 1e-9); return a.map((v, i) => v * ga + b[(i + at) % n] * gb);
}

// Keeps the strong notes steady. A loop is laid from pieces of a pull, and at each joint the angle of a note jumps a little. Together with the synthetic engine that made the main note swell and sink
// by up to 15 dB within a second, like a flanger. So each strong note is measured (what lies within a few Hz of it), and most of its swing is taken out. All notes get the same angle in exhaust and engine bay, so both push together.
//   list: [note as a multiple of the revs, share of its swing that stays, extra dB]      turn: angle in parts of a turn, for left and right
function hold(x, cycles, drift, list, turn = 0) {
  const N = x.length, y = Float32Array.from(x), slow = () => pole(9);
  for (const [o, stay, lift] of list) {
    const re = new Float32Array(N), im = new Float32Array(N), c = new Float32Array(N), s = new Float32Array(N); for (let i = 0; i < N; i++) { const u = i / N, p = TAU * o * 2 * (u * cycles + drift(u)); c[i] = Math.cos(p); s[i] = Math.sin(p); re[i] = x[i] * c[i]; im[i] = -x[i] * s[i]; }
    // The filter runs forwards and backwards round the loop, so what it finds is not late.
    const both = z => { const f = runLoop(z, slow(), slow()).reverse(); return runLoop(f, slow(), slow()).reverse(); }, a = both(re), b = both(im); let sum = 1e-12; for (let i = 0; i < N; i++) sum += a[i] * a[i] + b[i] * b[i]; const mid = Math.sqrt(sum / N);
    for (let i = 0; i < N; i++) { const m = Math.hypot(a[i], b[i]) + 1e-9, want = mid * gain(lift) * clamp(m / mid, .05, 3) ** stay, p = TAU * turn; y[i] += 2 * ((want * Math.cos(p) - a[i]) * c[i] - (want * Math.sin(p) - b[i]) * s[i]); }
  }
  return y;
}

// The rasp of a loud exhaust: everything above 900 Hz comes in bursts, one per firing, each a little different. The recordings were made some metres away in a hall that blurs this, so it is put back.
function rasp(x, cycles, drift, n, depth, seed) {
  const N = x.length, R = random('rasp ' + seed), force = Array.from({ length: cycles * n }, () => Math.max(.2, 1 + .3 * R.normal())), deep = runLoop(x, low(900), low(900)); let sum = 0; const beat = new Float32Array(N);
  for (let i = 0; i < N; i++) { const u = i / N, q = ((u * cycles + drift(u)) * n % force.length + force.length) % force.length, k = Math.floor(q), f = q - k; beat[i] = force[k] * Math.exp(-f * 4) + force[(k + 1) % force.length] * Math.exp((f - 1) * 14); sum += beat[i] / N; }
  return x.map((v, i) => deep[i] + (v - deep[i]) * Math.max(.1, 1 + depth * (beat[i] / sum - 1)));
}

// Whole engine cycles in whole frames of 256 samples: { cycles, length }.
const turns = ({ at, s }) => { const cycles = Math.round(s * at / 120); return { cycles, length: Math.round(cycles * 120 * FS / at / 256) * 256 }; };
// One running engine at steady revs, from the exhaust ('ex') or from the engine bay ('in'). Gives one or two channels, loudness 0.1 RMS, before the tone is set.
function note(car, material, { side, at, load, s, seed }) {
  const { cycles, length } = turns({ at, s }), rpm = cycles * 120 * FS / length, on = load > .15, drift = wander(`${car.id} ${at} ${on}`, cycles, at < 1500 ? .006 : .0025), e = car.engine; // the same drift for exhaust and engine bay, or their low notes would push together and against each other in turn
  const s1 = exhaust(e, { rpm, load, cycles, length, seed, drift });
  if (e.diesel) {
    const timing = { rpm, load, cycles, length, drift, seed };
    const knock = scale(clatter(e, timing, material), 0);
    const inside = side === 'in';
    const sources = inside ? bay(e, { ...timing, flow: s1.flow }) : [s1.out];
    const channels = sources.map((x, k) => {
      const pipe = inside ? join(x, s1.out, .4, cycles) : x;
      const rough = rasp(pipe, cycles, drift, e.cylinders, on ? car.rasp : .7, seed);
      const orders = car.hold[on ? 'on' : 'off'];
      const steady = hold(rough, cycles, drift, orders, k ? .015 : 0);
      const weight = (inside ? .77 : .38) * (1 - .72 * load) * Math.min(1, 1250 / rpm);
      return scale(steady, 0).map((v, i) => v + weight * knock[(i + length - k * 7) % length]);
    });
    return { cycles, length, rpm, channels };
  }
  const rec = car.recorded, name = on ? at < 2350 ? rec.low : rec.on : rec.off;
  const recorded = k => { if (!material) return null; const p = material.pulls[name], near = p.rpm.filter(r => Math.abs(Math.log(r / rpm)) < .3).length; if (near < 10) return null; return real.weave(p, { rpm, cycles, length, seed: seed + k, drift, balance: rec.balance, n: e.cylinders, even: on ? .6 : .4, reach: on ? .07 : .12, calm: on ? 0 : .5, piece: on ? [5, 13] : [4, 9] }).y; };
  const steady = (x, turn) => at < 1500 ? x : hold(on ? rasp(x, cycles, drift, e.cylinders, car.rasp * (side === 'ex' ? 1 : .6), seed) : x, cycles, drift, car.hold[on ? 'on' : 'off'], turn);
  if (side === 'ex') { const r = recorded(''); return { cycles, length, rpm, channels: [steady(r ? join(r, s1.out, rec.share[on ? 'on' : 'off'], cycles) : s1.out, 0)] }; }
  // Engine bay: left and right get other pieces of the same pull, so they are related but not the same, as with two microphones.
  const b = bay(e, { rpm, load, cycles, length, seed, flow: s1.flow, drift }); return { cycles, length, rpm, channels: b.map((x, k) => { const r = recorded(k ? ' right' : ' left'), leak = runLoop(s1.out, high(160)), own = join(x, leak, .6, cycles); return steady(r ? join(runLoop(r, high(110)), own, rec.share.in * (on ? 1 : .7), cycles) : own, k ? .08 : -.08); }) };
}
const finish = (car, side, on, rpm, x) => { const d = car.drive, t = car.tone; let y = tone(x, between(t[side][on ? 'on' : 'off'], rpm), t.strength); y = press(y, d[on ? 'on' : 'off'] * (side === 'in' ? .7 : 1), d.lean); return tone(y, between(t[side][on ? 'on' : 'off'], rpm), t.strength * .6, 6); };

// ---------------------------------------------------------------- the limiter
// The spark is cut, the engine falls silent, unburnt mixture goes off in the pipe, the spark comes back. The loop starts with a moment of full noise, then the first cut.
// Rhythm and shape follow a real launch limiter (369797) and a real anti-lag (797835): uneven, each bang jumps 10 dB and more out of the sound, is half gone after 5 ms and falls for another 30,
// with weaker cracks in between. The first version had an engine between the cuts that was as loud as the bangs. That is a tone switched on and off, not a limiter.
function rhythm(car, length, seed) {
  const R = random('rhythm ' + seed), l = car.limiter, ms = FS / 1000, cuts = [], bangs = []; let t = 55 * ms, streak = 0;
  while (t < length - 40 * ms) {
    let c = l.cut[0] * Math.max(.55, 1 + l.cut[1] * R.normal()), f = l.fire[0] * Math.max(.45, 1 + l.fire[1] * R.normal()); const long = R() < l.long; if (long) c = Math.min(74, c * R.between(1.5, 1.9)); if (R() < .07) f *= 1.9;
    const left = length - t; if (left < (c + f) * 1.5 * ms) { c = left / ms * .52; f = left / ms - c; } const a = t, b = t + c * ms; cuts.push([a, b]);
    // Never two silent cuts in a row, and never the same kind of bang too often: the ear finds a pattern quickly.
    const dice = long ? 1 : R(), none = dice < l.none && streak < 1, big = !none && dice > 1 - l.big; streak = none ? streak + 1 : 0;
    // Most bangs go off before the spark is back, so that they stand free.
    if (!none) { const late = long || R() < .7, when = late ? b - R.between(1, 15) * ms : mix(a, b, R.between(.25, .6)); bangs.push({ at: when, db: (big ? R.between(-.5, 2) : -5 + clamp(R.normal(), -1.6, 1.6) * 2.8) + l.bang, big }); if (R() < l.double) bangs.push({ at: when + R.between(9, 24) * ms, db: -9 + R.normal() * 2.5 + l.bang, big: false }); }
    for (let k = R() < l.crackle ? 1 + (R() < .5) : 0; k > 0; k--) bangs.push({ at: R.between(a, b + 25 * ms), db: R.between(-18, -9) + l.bang, big: false, thin: true });
    t = b + f * ms;
  }
  return { cuts, bangs };
}
// Each bang is another one: real ones at another pitch, colour and strength, on top of a synthetic blast that gives the sharp front.
function makeBang(car, material, b, seed) {
  const R = random('bang ' + seed), l = car.limiter, syn = blast(seed, { ms: b.thin ? .5 : b.big ? 1.5 : 1.1, hz: car.engine.blast.hz * (b.thin ? 1.4 : 1), tail: b.big ? 15 : b.thin ? 3 : 7, boom: l.boom * (b.big ? 1.3 : b.thin ? 0 : .7) }), n = Math.round((b.big ? .13 : b.thin ? .035 : .075) * FS), y = new Float32Array(n), put = (x, step, g) => { for (let i = 0; i < n && i * step < x.length - 5; i++) y[i] += read(x, i * step) * g; };
  // A recorded bang keeps its first milliseconds and then falls faster than it did in its yard or hall: measured on the clean ones, half is gone after 5 ms and nine tenths after 20.
  const short = (x, ms) => { const h = .004 * FS, t = ms / 1000 * FS; return x.map((v, i) => i < h ? v : v * Math.exp(-(i - h) / t)); };
  put(syn, 1, material ? .5 : 1); if (material) { put(short(R.pick(material.bangs).y, b.big ? 22 : b.thin ? 5 : 11), R.between(...l.pitch), 1); if (!b.thin && R() < .6) put(short(R.pick(material.bangs).y, b.big ? 16 : 8), R.between(...l.pitch), .55 * (R() < .5 ? -1 : 1)); }
  const lift = R.between(-3, 4), z = run(y, shelf(1500, lift), high(b.thin ? 350 : 50)), p = peak(z); return z.map((v, i) => v / p * Math.min(1, (n - i) / 400));
}
function limiter(car, material, slot, seed) {
  const { side, at, s } = slot, on = note(car, material, { side, at, load: 1, s, seed }), off = note(car, material, { side, at, load: 0, s, seed: seed + ' cut' }), N = on.length, { cuts, bangs } = rhythm(car, N, car.id), inside = side === 'in', l = car.limiter;
  // How open the engine is, 0 to 1. After a cut it needs a few firings to get going again, and each burst is of another strength. With the next cut it falls within some milliseconds, as the pipe empties.
  const open = new Float32Array(N), ms = FS / 1000, fall = inside ? 9 : 6, floor = inside ? .15 : .06, R = random('bursts ' + car.id), force = cuts.map(() => R.between(l.burst[0], l.burst[1]));
  cuts.forEach(([a, b], k) => { const end = k + 1 < cuts.length ? cuts[k + 1][0] : N + cuts[0][0], next = k + 1 < cuts.length ? cuts[k + 1][1] : N + cuts[0][1]; for (let i = Math.round(b); i < next; i++) { const w = (i - b) / ms, up = force[k] * (1 - Math.exp(-w / l.rise)); open[i % N] = Math.max(floor, i < end ? up : up * Math.exp(-(i - end) / ms / fall)); } });
  // The revs sag while there is no spark and jump up again after it. The game's own swing comes on top.
  const bend = new Float32Array(N), turn = new Float32Array(N); let v = 0, sum = 0; for (let i = 0, j = 0; i < N; i++) { while (j < cuts.length - 1 && i >= cuts[j][1]) j++; v += ((i >= cuts[j][0] && i < cuts[j][1] ? -1 : 1) - v) / (22 * ms); bend[i] = v; sum += v / N; } v = 0; for (let i = 0; i < N; i++) { v += (bend[i] - sum) * car.limiter.sag; turn[i] = v; } const sway = x => x.map((_, i) => readLoop(x, i + turn[i]));
  const made = bangs.map((b, i) => ({ ...b, y: makeBang(car, material, b, `${car.id} ${i}`) }));
  // In the engine bay the same bangs arrive through the floor: weaker and dull.
  const heard = new Float32Array(N); for (const b of made) mixIn(heard, b.y, b.at, gain(b.db + (inside ? -8 : 0))); // Outside only the very top goes: a jump from nothing to full scale within one value is more than the codec of the bank can follow.
  const through = runLoop(heard, low(inside ? 1400 : 10000));
  const level = gain(inside ? l.note - 1 : l.note), channels = on.channels.map((x, k) => { const y = sway(scale(finish(car, side, true, at, x), 0)), z = sway(scale(finish(car, side, false, at, off.channels[k]), 0)); return soft(y.map((v, i) => (v * open[i] + z[i] * .16 * (1 - Math.min(1, open[i]))) * level + through[k ? (i + N - 14) % N : i] * .92), .87); });
  return { channels, cuts, bangs: made.map(({ y, ...b }) => b), length: N, rpm: on.rpm };
}

// ---------------------------------------------------------------- extra layers
// Foot off the throttle: pops and crackle over a low rumble. The game plays it at its own pitch, whatever the revs are, and it runs all the time in silence, so each lift hits another place in it.
function burble(car, material, { s }, seed) {
  const N = Math.round(s * FS / 256) * 256, R = random('burble ' + seed), y = new Float32Array(N), l = car.limiter; let t = 0, i = 0;
  if (car.engine.diesel) {
    // The big compressor stalls in short, falling bursts when the throttle closes.
    const air = runLoop(noise(seed, N), band(2350, 1.3));
    while (t < N) {
      const count = R.between(4, 8);
      for (let k = 0; k < count; k++) {
        const hz = 2900 - k * 180, force = 1 - k / count;
        for (let j = 0; j < .06 * FS; j++) {
          const w = j / FS, q = (Math.round(t) + j) % N;
          const beat = Math.sin(TAU * hz * w * (1 - 4 * w));
          y[q] += force * (air[q] + .22 * beat) * (1 - Math.exp(-w / .002)) * Math.exp(-w / .014);
        }
        t += FS * R.between(.036, .059);
      }
      t += FS * R.between(.12, .36);
    }
    return [soft(scale(y, -21))];
  }
  // Pops come in small groups with a rest between them.
  while (t < N) { const group = 1 + Math.floor(R() * 5); for (let k = 0; k < group; k++) { const big = R() < .16; mixIn(y, makeBang(car, material, { big, thin: !big && R() < .55 }, `${car.id} burble ${i++}`), t, gain(big ? R.between(-1, 2.5) : R.between(-13, -1))); t += R.between(.018, .075) * FS; } t += R.between(.05, .26) * FS; }
  const rumble = runLoop(noise('rumble ' + seed, N), band(car.engine.cylinders === 6 ? 85 : 120, 1.1)), swell = runLoop(noise('swell ' + seed, N), low(9), low(9)), k = .9 / (rms(swell) + 1e-9), g = .045 / (rms(rumble) + 1e-9);
  return [soft(runLoop(y, low(10000)).map((v, q) => v * .92 + rumble[q] * g * clamp(1 + .6 * swell[q] * k, .2, 2.2)), .87)];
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
    if (l.kind === 'engine') {
      channels = note(car, material, { ...l, seed }).channels.map(x => finish(car, l.side, l.track === 'on', l.at, x));
      if (car.engine.diesel && l.track === 'on') {
        // The whistle is continuous between firings and would be lost in the pipe's distortion.
        const step = ['idle', 'verylow', 'low', 'mid', 'high'].indexOf(l.step);
        const boost = compound(car.engine.diesel, step, l.load, channels[0].length, seed);
        channels = channels.map(x => {
          const g = rms(x) * (l.side === 'in' ? 1.35 : .8);
          return x.map((v, i) => v + g * boost[i]);
        });
      }
    }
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
  for (const id of cars.length ? cars : ['supra', 'eclipse', 'cummins']) {
    const r = render(id, { synthetic, only, log: console.log }), dir = path.join(out, id); fs.mkdirSync(dir, { recursive: true });
    const table = path.join(dir, 'layers.json'), before = only && fs.existsSync(table) ? JSON.parse(fs.readFileSync(table, 'utf8')).notes : {};
    r.samples.forEach((s, i) => writeWav(path.join(dir, `${String(i).padStart(2, '0')}-${s.name}.wav`), s.channels)); fs.writeFileSync(table, JSON.stringify({ car: r.car.id, layers: r.layers, tracks: r.tracks, notes: { ...before, ...r.notes } }, null, 1)); console.log(`${id}: ${r.samples.filter(Boolean).length} samples in ${dir}`);
  }
}
module.exports = { render, carOf, octaves, tone, between };
