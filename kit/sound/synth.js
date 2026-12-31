// The engine made from nothing: one pressure pulse per firing, sent through the manifold, the turbine, a pipe with reflections, a can and an open end.
// Every function gives a loop without a seam: all random numbers and all noise repeat after the loop, and the model runs once through before we listen.
const { FS, TAU, random, gain, clamp, low, high, band, pole, run, runLoop, readLoop, rms } = require('./dsp.js');

// Slow drift of the revs, in cycles, for a place u (0 to 1) in the loop. A real engine never holds its revs exactly, and a loop that does sounds like an organ.
function wander(seed, cycles, share = .0025) {
  const r = random('wander ' + seed), waves = [1, 2, 3, 5, 7, 11, 13].map(k => ({ k, a: share * cycles / (TAU * k) / Math.sqrt(k) * r.between(.5, 1), p: r() * TAU }));
  const at = u => waves.reduce((s, w) => s + w.a * Math.sin(TAU * w.k * u + w.p), 0), zero = at(0); return u => at(u) - zero;
}
const noise = (seed, n) => { const r = random('noise ' + seed), x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = r() * 2 - 1; return x; };

// car: the "engine" part of supra.json or eclipse.json.   cuts: list of [from, to] in samples without spark.   bangs: list of { at, a, ms } (samples, strength, length of the blast)
// Gives { out: sound at the tip, flow: what comes out of the cylinders, level 0 to 1 }.
function exhaust(car, { rpm, load, cycles, length, seed, cuts = [], bangs = [], drift = () => 0 }) {
  const R = random('exhaust ' + seed), N = length, n = car.cylinders, cut = new Uint8Array(N); for (const [a, b] of cuts) for (let i = Math.floor(a); i < b; i++) cut[(i % N + N) % N] = 1;
  const u = clamp((rpm - 900) / 5000, 0, 1), lift = load < .15, sway = car.timing[0] + (car.timing[1] - car.timing[0]) * u, uneven = (car.strength[0] + (car.strength[1] - car.strength[0]) * u) * (lift ? 2 : 1);
  // All firings of the loop, each with its own strength, moment and length.
  const flow = new Float32Array(N), open = .10 + .90 * load ** .8; let fresh = 0, was = false;
  for (let k = 0; k < cycles * n; k++) {
    const cyl = car.order ? car.order[k % n] - 1 : k % n, centre = (k + .5) / n / cycles, at = Math.round((centre - drift(centre) / cycles) * N), off = cut[(at % N + N) % N]; if (was && !off) fresh = 2; was = !!off;
    // With the foot off, one firing in six or so catches late: longer and rougher. That is the burble.
    const late = !off && lift && rpm > 1500 && R() < car.late, kick = fresh > 0 && !off ? (fresh--, 1.35) : 1;
    const A = (off ? .05 : open) * car.gain[cyl] * Math.max(.1, 1 + R.normal() * uneven) * kick * (late ? R.between(1.4, 2.4) : 1), hum = lift || off ? .033 : .22 * open;
    const perSample = rpm * 6 / FS, start = at + (car.runner[cyl] / 1000 * FS) + (R.normal() * sway + (late ? 25 : 0)) / perSample, down = (late ? 1.8 : 1) * (20 + 2.4 * rpm / 1000), len = Math.ceil(260 / perSample);
    for (let i = Math.max(0, Math.ceil(-start - N)), o = Math.ceil(start); i < len; i++) { const d = (o + i - start) * perSample; flow[((o + i) % N + N) % N] += A * 1.45 * (1 - Math.exp(-d / 5)) * Math.exp(-d / down) + (d < 220 ? hum * car.gain[cyl] * Math.sin(Math.PI * d / 220) ** 2 : 0); }
  }
  // Rushing gas: noise that swells with every pulse.
  const wind = runLoop(noise('wind ' + seed, N), band(1400, .6), pole(5000)), x = new Float32Array(N); let mean = 0; for (const v of flow) mean += v / N;
  for (let i = 0; i < N; i++) x[i] = (flow[i] - mean) * (1 + car.turbulence * 3 * wind[i]) + car.turbulence * wind[i] * mean;
  const soft = runLoop(x, low(car.turbine.hz)), into = x.map((v, i) => soft[i] * (1 - car.turbine.leak) + v * car.turbine.leak);
  // A blast in the last third of the pipe: part rings in the pipe, part goes straight out.
  const hot = runLoop(noise('bang ' + seed, N), low(car.blast.hz)), ring = new Float32Array(N), direct = new Float32Array(N);
  for (const b of bangs) { const T = b.ms / 1000; for (let i = 0; i < .09 * FS; i++) { const w = i / FS, o = (Math.floor(b.at) + i) % N, wave = w < 4 * T ? (1 - Math.exp(-w / .00018)) * (1 - w / T) * Math.exp(-1.1 * w / T) : 0, tail = hot[o] * (1.5 * Math.exp(-w / .0013) + .16 * Math.exp(-w / .009)); ring[o] += b.a * (.7 * wave + .3 * tail); direct[o] += b.a * (.35 * wave + .55 * tail); } }
  // The pipe: two waves in opposite directions. The speed of sound follows the heat of the gas.
  const c = 20.05 * Math.sqrt(503 + 420 * load * Math.min(1, rpm / 4000)), delay = car.pipe.length / c * FS, D = 1 << 13, there = new Float32Array(D), back = new Float32Array(D), whole = Math.floor(delay), part = delay - whole;
  const wall = pole(4500), kE = 1 - Math.exp(-c / car.pipe.radius / FS), can = car.can ? { d: Math.round(2 * car.can.length / c * FS), buf: new Float32Array(2048) } : null, out = new Float32Array(N); let end = 0, slow = 0;
  for (let pass = 0; pass < 2; pass++) for (let q = pass ? 0 : Math.max(0, N - FS); q < N; q++) {
    const i = q + pass * N, r = (b, k) => b[(i - k + D * 64) & D - 1];
    const inc = wall(r(there, whole) * (1 - part) + r(there, whole + 1) * part) * car.pipe.loss; end += kE * (inc + ring[q] * .7 - end); const ref = -.94 * end;
    there[i & D - 1] = into[q] + car.pipe.closed * (r(back, whole) * (1 - part) + r(back, whole + 1) * part) * car.pipe.loss; back[i & D - 1] = ref;
    let e = inc + ring[q] * .7 - ref;
    if (can) { const z = e - .225 * can.buf[(i - can.d + 2048 * 8) & 2047]; can.buf[i & 2047] = z; e = e * (1 - car.can.mix) + z * car.can.mix; }
    slow += kE * (e - slow); if (pass) out[q] = (e - slow) * 3.2 + e * .10 + direct[q] * .9;
  }
  // Loud waves travel faster at their crest than in their valley, so they lean forward until they tear. This is what makes a big open pipe rasp.
  const torn = car.tear ? out.map((v, i) => readLoop(out, i + car.tear * clamp(v, -2, 2) * (.25 + .75 * load))) : out;
  const y = Float32Array.from(torn); for (const [f, q, g] of car.body) { const b = runLoop(torn, band(f, q)); for (let i = 0; i < N; i++) y[i] += .6 * g * b[i]; }
  // Hiss at the tip grows quickly with the flow.
  const tip = runLoop(noise('tip ' + seed, N), band(car.hiss.hz, car.hiss.q)), much = Math.min(1.2, rpm / 7000 * (.12 + .88 * load)) ** 2.5 * car.hiss.level; for (let i = 0; i < N; i++) y[i] += tip[i] * much * (.4 + .6 * Math.min(1.5, flow[i]));
  if (car.diesel) {
    // The second stack has a slightly longer run from the split.
    const delay = .24 * FS / c;
    return { out: y.map((v, i) => v + .85 * readLoop(y, i - delay)), flow };
  }
  return { out: y, flow };
}

// The engine bay: air drawn in, valve gear, belts, turbo. Two microphones left and right hear the parts at different strength.
function bay(car, { rpm, load, cycles, length, seed, flow, drift = () => 0 }) {
  const N = length, R = random('bay ' + seed), n = car.cylinders, L = new Float32Array(N), Q = new Float32Array(N), per = N / cycles;
  // Air: every cylinder pulls once per cycle, through a short pipe with a deep note of its own, with a rush of air on top.
  const pull = new Float32Array(N); for (let k = 0; k < cycles * n; k++) { const centre = (k + .5) / n / cycles, at = (centre - drift(centre) / cycles) * N + R.normal() * per * .002, len = per * .30, a = (.12 + .88 * load) * (1 + R.normal() * .08) * car.gain[(k + 2) % n]; for (let i = 0; i < len; i++) pull[((Math.round(at) + i) % N + N) % N] -= a * Math.sin(Math.PI * i / len) ** 1.5; }
  const box = runLoop(pull, high(60), band(car.intake.hz, .8)), throat = runLoop(pull, band(car.intake.hz * 3.1, 1.6)), rush = runLoop(noise('rush ' + seed, N), band(1800, .5)), rush2 = runLoop(noise('rush right ' + seed, N), band(2300, .5));
  // Valve gear: two ticks per cylinder and cycle, none like the other.
  const tick = [new Float32Array(N), new Float32Array(N)]; for (let k = 0; k < cycles * n * 2; k++) { const at = Math.round((k + R.between(-.08, .08)) / (2 * n) * per), a = R.between(.4, 1) * (.5 + .5 * Math.min(1, rpm / 4000)), f = R.between(2600, 5200), side = R(); for (let i = 0; i < 260; i++) { const v = a * Math.exp(-i / 45) * Math.sin(TAU * f * i / FS); tick[0][((at + i) % N + N) % N] += v * (.4 + .6 * side); tick[1][((at + i + 9) % N + N) % N] += v * (1 - .6 * side); } }
  const whole = o => Math.round(o * cycles * 2) / cycles / 2, sing = (o, i, p) => { const u = i / N; return Math.sin(TAU * whole(o) * 2 * (u * cycles + drift(u)) + p); };
  const breath = .06 + .94 * load, spin = clamp((rpm - 1500) / 5500, 0, 1), tone = car.turbo.level * breath ** 2 * spin ** 1.5, order = car.turbo.hz * 60 / 7000 * 1;
  for (let i = 0; i < N; i++) {
    const air = box[i] * car.intake.level, suck = Math.max(0, -pull[i]), wide = suck * breath * car.intake.rush * (.3 + .7 * rpm / 7000);
    // The belts and gears whine at fixed multiples of the revs, very quietly. The turbo sings at its own speed and trembles a little.
    const gears = car.whine * (.6 * sing(21.5, i, 0) + .4 * sing(34, i, 1)) * (.3 + .7 * rpm / 7000), turbo = tone ? tone * (sing(order, i, 0) + .35 * sing(order * 1.007, i, 2) + .25 * sing(order * 5.02, i, 1)) : 0;
    L[i] = air + .5 * throat[i] * car.intake.level + wide * rush[i] + tick[0][i] * car.ticks + gears + turbo; Q[i] = .85 * air + .7 * throat[(i + 17) % N] * car.intake.level + wide * rush2[i] + tick[1][i] * car.ticks + .7 * gears + 1.2 * turbo;
  }
  return [L, Q];
}

// One loud crack without any recording: a short blast wave, a burst of torn gas, a little echo from the pipe. Peak 1.
function blast(seed, { ms = 1.2, hz = 2600, tail = 14, boom = .5 } = {}) {
  const R = random('blast ' + seed), n = Math.round(.12 * FS), T = ms / 1000 * R.between(.8, 1.3), lp = low(hz * R.between(.7, 1.4)), bp = band(R.between(500, 1100), 1.2), x = new Float32Array(n), echo = Math.round(R.between(.0085, .0125) * FS), tau = tail / 1000 * R.between(.7, 1.5);
  for (let i = 0; i < n; i++) { const w = i / FS, z = R() * 2 - 1, wave = w < 5 * T ? (1 - Math.exp(-w / .00015)) * (1 - w / T) * Math.exp(-1.1 * w / T) : 0; x[i] = 1.2 * wave + lp(z) * 1.6 * Math.exp(-w / .0016) + bp(z) * 1.3 * Math.exp(-w / tau) + boom * Math.sin(TAU * 95 * w * (1 - 1.2 * w)) * Math.exp(-w / .022) * (1 - Math.exp(-w / .002)); if (i >= echo) x[i] -= .35 * x[i - echo]; }
  const y = run(x, high(45)), p = y.reduce((m, v) => Math.max(m, Math.abs(v)), 0); return y.map((v, i) => v / p * Math.min(1, (n - i) / 600));
}
// The block rings for a few ms after injection. Its decay takes the same time at any speed.
function clatter(car, { cycles, length, drift, seed }, material) {
  const R = random('block ' + seed), click = new Float32Array(length);
  const grit = material?.pulls.supraPull.y;
  for (let k = 0; k < cycles * car.cylinders; k++) {
    const cyl = car.order[k % car.cylinders] - 1;
    const centre = (k + .5) / (cycles * car.cylinders);
    const at = Math.round((centre - drift(centre) / cycles) * length);
    const force = car.diesel.knock[cyl] * R.between(.77, 1.23);
    const hz = car.diesel.ring[cyl] * R.between(.97, 1.03);
    const start = grit ? Math.floor(R() * (grit.length - 480)) : 0;
    const crack = run(noise(seed + k, 480), high(1200), low(5000));
    for (let i = 0; i < crack.length; i++) {
      const t = i / FS;
      const edge = crack[i] + (grit ? grit[start + i] : 0);
      const ring = Math.sin(TAU * hz * t) + .46 * Math.sin(TAU * hz * 1.83 * t);
      click[(at + i + length) % length] += force * (edge * Math.exp(-t / .0011) + .35 * ring * Math.exp(-t / .0026));
    }
  }
  return runLoop(click, high(1150), low(5200));
}

// A narrow whistle inside a much wider rush of air. Whole turns keep the whistle closed.
function compound(diesel, step, load, length, seed) {
  const R = random('boost ' + seed), air = noise(seed, length);
  const spin = (hz, width, level) => {
    const turns = Math.round(hz * length / FS);
    const breath = runLoop(air, band(hz, width));
    const g = .7 / rms(breath);
    const phase = R() * TAU;
    return breath.map((v, i) => {
      const u = TAU * i / length;
      const tremble = .9 * Math.sin(13 * u + phase) + .55 * Math.sin(37 * u);
      return level * (Math.sin(turns * u + tremble) + g * v);
    });
  };
  const high = spin(diesel.whistle[step], 9, .065);
  const big = spin(diesel.howl[step], 2.4, .09);
  return high.map((v, i) => (v + big[i]) * load ** 3);
}

module.exports = { exhaust, bay, blast, wander, noise, clatter, compound };
