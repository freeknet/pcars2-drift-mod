// A simple model of our drift cars, for trying tools/lap.js without the game. Two axles, no body roll, no bumps.
//   new SimCar(facts(id), fit)    .step(dt, keys) moves it on, .sample() looks like a sample of tools/telemetry.js
//   node tools/map-car.js fit [f40 rx7 ...]     fits the tyre numbers to runs/*.csv and prints how far the model is off
// The game's own rules for steering, pedals and handbrake are in docs/handling.md, section 3. The key speeds were measured in runs/*.csv.
'use strict';
const fs = require('fs'), path = require('path');
const MOD = path.resolve(__dirname, '..'), G = 9.81, RAD = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// What the keys do, per second of holding: measured on the F40, RX-7, BMW and GT-86.
const KEYS = { steer: 1.8, throttle: 4.4, brake: 4.4, handOn: 9.4, handOff: 3.9, shift: 0.14 };
// Tyre numbers, fitted by `fit` below: front and rear grip, how fast grip builds up with slip, how much is lost when sliding far,
// yaw inertia against the file, drag of the car in 1/m, rolling resistance, and `lag`: metres a tyre rolls until its side force is there.
const FIT = { front: 1.15, rear: 1.15, build: 14, frontBuild: 14, drop: 0.1, inertia: 1.2, drag: 0.0008, roll: 0.05, lag: 0.3 };
// The same for each car, from `node tools/map-car.js fit` on 27 December 2026.
const FITS = {
  F40: {front: 0.957, rear: 1.219, build: 30.625, frontBuild: 40, drop: 0.084, inertia: 1.906, drag: 0.003, roll: 0.025, lag: 0.86}, // these two with their first real laps, which count double
  RX7: {front: 0.906, rear: 1.075, build: 40, frontBuild: 28, drop: 0, inertia: 1.481, drag: 0, roll: 0, lag: 1.275},
  BMW: {front: 1.031, rear: 1.175, build: 40, frontBuild: 23.375, drop: 0, inertia: 1.194, drag: 0.002, roll: 0, lag: 0.035},
  GT86: {front: 1.187, rear: 1.2, build: 4.625, frontBuild: 40, drop: 0, inertia: 1.919, drag: 0, roll: 0, lag: 0.035},
  R34: {front: 0.962, rear: 1.206, build: 40, frontBuild: 27.688, drop: 0, inertia: 1.319, drag: 0.002, roll: 0, lag: 1.037},
  Escort: {front: 0.881, rear: 1.181, build: 3.688, frontBuild: 38, drop: 0, inertia: 1.181, drag: 0.001, roll: 0, lag: 0.062},
  Mustang66: {front: 1.156, rear: 1.15, build: 31, frontBuild: 21.688, drop: 0.041, inertia: 1.456, drag: 0, roll: 0, lag: 0.147},
  MX5: {front: 0.962, rear: 1.15, build: 10.063, frontBuild: 40, drop: 0.013, inertia: 1.056, drag: 0, roll: 0, lag: 0.01},
};

// Everything the model needs to know about one of our cars, from its spec.
function facts(id) {
  const T = require('./tune.js'), files = fs.readdirSync(path.join(MOD, 'cars')).filter(f => f.endsWith('.json')), file = files.find(f => f.toLowerCase().includes(id.toLowerCase())); if (!file) throw new Error('no car called ' + id);
  const spec = JSON.parse(fs.readFileSync(path.join(MOD, 'cars', file), 'utf8')), car = T.loadCar(spec), f = T.figures(car, 0), ctl = car.chassis['[CONTROLS]'], up = [].concat(ctl.UpshiftAlgorithm ?? 0.975)[0];
  const torque = [], braking = []; for (let r = 0; r <= 12000; r += 100) { torque.push(f.engine.torque(r)); braking.push(f.engine.braking(r)); }
  return { id, name: spec.vehicleName, m: f.mass, Iz: f.yawInertia, rear: f.rear, wb: f.wheelbase, lock: f.lock * RAD, atMax: (ctl.SteerLockAtMaxSpeed || 0) * RAD, v0: ctl.SpeedSensitiveSteeringStartSpeed || 5.5, hand: 2 * f.handbrakeNm * 0.81, R: car.rearRadius, gears: f.gears.map(g => g.total), limiter: f.engine.limiter, up: up * f.engine.limiter, engine: f.engine.inertia, torque, braking };
}
const table = (t, rpm) => { const x = clamp(rpm / 100, 0, t.length - 1.001), i = Math.floor(x); return t[i] + (t[i + 1] - t[i]) * (x - i); };

class SimCar {
  constructor(car, fit = {}, { sensitivity = 0.95, grip = 1 } = {}) {
    Object.assign(this, { c: car, p: { ...FIT, ...fit }, sens: sensitivity, grip }); const a = car.wb * car.rear; Object.assign(this, { a, b: car.wb - a });
    this.wheels = 3.4; this.put({ x: 0, z: 0, heading: 0 });
  }
  put({ x, z, heading, speed = 0 }) { Object.assign(this, { x, z, h: heading, u: speed, v: 0, r: 0, w: speed / this.c.R, steerInput: 0, steer: 0, slip: 0, throttle: 0, brake: 0, hand: 0, gear: 1, shifting: 0, next: 1, open: 0, rpm: 1000, ax: 0, az: 0, t: 0, yf: 0, yr: 0 }); }
  // Share of the lock at this speed, and how the game turns the front wheels against a slide by itself (Opposite Lock Assist).
  wheelAngle(input, slide, V) {
    const c = this.c, share = clamp(1 - (1 - c.atMax / c.lock) * this.sens * (V > c.v0 ? (V - c.v0) / (V + 0.4 * c.v0) : 0), 0, 1), wide = clamp(share + 0.675 * Math.abs(slide), 0, 1), away = -Math.sign(slide || 1), s = input * away, shift = wide - share;
    return away * clamp(s * (s > 0 ? share : wide) + shift, -share, wide);
  }
  // keys: { left, right, up, down, hb }. Signs as in the game: steer + is right, yaw rate + is left, heading grows to the right.
  step(dt, keys = {}) {
    const go = (now, to, rate) => now + clamp(to - now, -rate * dt, rate * dt), c = this.c;
    this.steerInput = go(this.steerInput, (keys.right ? 1 : 0) - (keys.left ? 1 : 0), KEYS.steer);
    this.brake = go(this.brake, keys.down ? 1 : 0, KEYS.brake); this.hand = clamp(this.hand + (keys.hb ? KEYS.handOn : -KEYS.handOff) * dt, 0, 1); this.pedal = go(this.pedal || 0, keys.up ? 1 : 0, KEYS.throttle);
    const V = Math.hypot(this.u, this.v), slide = V > 2 ? Math.atan2(-this.v, Math.max(this.u, 0.1)) : 0; // + = the nose points left of the way the car goes
    this.slip += (slide - this.slip) * Math.min(1, dt / 0.1); // the assist is a little late
    // steer + is right in the game, + left in the model
    const target = this.wheelAngle(-this.steerInput, this.slip, V) * c.lock;
    this.steer = this.steer + clamp(target - this.steer, -12 * dt, 12 * dt); this.gearbox(dt);
    for (let n = Math.max(1, Math.round(dt / 0.002)), k = 0; k < n; k++) this.physics(dt / n, this.steer);
    this.t += dt;
  }
  gearbox(dt) {
    const c = this.c; this.shifting = Math.max(0, this.shifting - dt); if (this.shifting > 0) { this.throttle = 0; return; } this.throttle = this.pedal; this.gear = this.next;
    const rpm = this.w * c.gears[this.gear - 1] * 30 / Math.PI, n = c.gears.length; if (this.hand > 0.3) return;
    if (rpm > this.c.up && this.u * c.gears[this.gear - 1] / c.R * 30 / Math.PI > 0.62 * this.c.up && this.gear < n) { this.next = this.gear + 1; this.shifting = KEYS.shift; } // while the wheels only spin it stays in gear, as recorded
    else if (this.gear > 1 && Math.max(rpm, 900) < 0.42 * this.c.up) { this.next = this.gear - 1; this.shifting = KEYS.shift; }
  }
  tyre(s, build = this.p.build) { const p = this.p; return (1 - p.drop + p.drop * Math.exp(-3 * Math.max(0, s - 0.14))) * Math.tanh(build * s); }
  physics(dt, steer) {
    const c = this.c, p = this.p, g = this.grip, V = Math.hypot(this.u, this.v), cs = Math.cos(steer), sn = Math.sin(steer), pitch = 0.3 / c.wb * clamp(this.az, -9, 9) / G; // weight goes to the back when the car speeds up
    const nf = c.m * G * clamp(1 - c.rear - pitch, 0.2, 0.8), nr = c.m * G * clamp(c.rear + pitch, 0.2, 0.8);
    const vf = this.v + this.a * this.r, along = this.u * cs + vf * sn, across = vf * cs - this.u * sn; let bf = this.brake * p.front * nf * 0.75; if (V < 0.5) bf *= V * 2;
    const sf = across / Math.max(1.5, Math.abs(along)), yfNow = -g * p.front * this.tyre(Math.abs(sf), p.frontBuild) * nf * Math.sign(sf) * Math.sqrt(Math.max(0.1, 1 - (bf / (p.front * nf)) ** 2)), xf = -Math.sign(along) * bf;
    const ws = this.w * c.R, base = Math.max(1.5, Math.abs(ws), Math.abs(this.u)), sx = (ws - this.u) / base, sy = (this.v - this.b * this.r) / base, s = Math.hypot(sx, sy) || 1e-6, k = g * p.rear * this.tyre(s) * nr / s, xr = k * sx, yrNow = -k * sy, soft = Math.min(1, dt * Math.max(V, 3) / Math.max(0.01, p.lag)); this.yf = (this.yf ?? yfNow) + (yfNow - (this.yf ?? yfNow)) * soft; this.yr = (this.yr ?? yrNow) + (yrNow - (this.yr ?? yrNow)) * soft; const { yf, yr } = this;
    const Fx = xf * cs - yf * sn + xr - p.drag * c.m * V * this.u - p.roll * c.m * Math.tanh(this.u), Fy = xf * sn + yf * cs + yr - p.drag * c.m * V * this.v;
    const N = c.gears[this.gear - 1], rpm = Math.max(950, this.w * N * 30 / Math.PI); this.open = rpm <= 960 && this.hand > 0.05 ? 0.2 : Math.max(0, (this.open || 0) - dt); const clutch = !this.shifting && !this.open;
    let drive = 0; if (clutch) { drive = N * (rpm > c.limiter ? -table(c.braking, c.limiter) * 0 + table(c.braking, c.limiter) : this.throttle * table(c.torque, rpm) + (1 - this.throttle) * table(c.braking, rpm)); if (rpm <= 950) drive = Math.max(drive, 0); }
    const J = this.wheels + (clutch ? c.engine * N * N : 0), brake = (this.hand * c.hand + this.brake * p.rear * nr * c.R * 0.45), free = this.w + dt * (drive - xr * c.R) / J; this.w = Math.max(0, free - Math.min(free, dt * brake / J)); this.rpm = clutch ? rpm : this.rpm + (1500 + 5500 * this.throttle - this.rpm) * dt * 3;
    const du = Fx / c.m + this.v * this.r, dv = Fy / c.m - this.u * this.r, dr = (this.a * (yf * cs + xf * sn) - this.b * yr) / (c.Iz * p.inertia); this.az = Fx / c.m; this.ax = Fy / c.m;
    this.u += du * dt; this.v += dv * dt; this.r += dr * dt; if (V < 0.3 && !this.throttle) { this.u *= 0.9; this.v *= 0.9; this.r *= 0.9; }
    this.h -= this.r * dt; const sh = Math.sin(this.h), ch = Math.cos(this.h); this.x += (-this.u * sh + this.v * ch) * dt; this.z += (-this.u * ch - this.v * sh) * dt; // the game's heading falls when the car turns left
  }
  sample() { // names and signs of tools/telemetry.js: vx is + to the left, vz - ahead
    const V = Math.hypot(this.u, this.v), rps = this.w / (this.c.R / 0.335) * (this.c.R / 0.335) * this.c.R / 0.335; return { t: this.t, speed: V, vx: this.v, vy: 0, vz: -this.u, yawRate: this.r, heading: Math.atan2(Math.sin(this.h), Math.cos(this.h)), ax: this.ax, az: -this.az, steer: -this.steer / this.c.lock, steerInput: this.steerInput, throttle: this.throttle, brake: this.brake, clutch: 0, handbrake: this.hand, gear: this.shifting ? 0 : this.gear, rpm: this.rpm, rpsFL: -this.u / 0.32, rpsFR: -this.u / 0.32, rpsRL: -rps, rpsRR: -rps, x: this.x, z: this.z, crash: 0, lapDist: 0 };
  }
}

// ---------- fit ----------
const SKIP = /cmp|hb-f40-old|first|stock|photo|fixed|donut|user|silverstone/, WANT = { f40: 'F40', rx7: 'RX7', bmw: 'BMW', gt86: 'GT86', r34: 'R34', escort: 'Escort', mustang: 'Mustang66', mx5: 'MX5' };
function recordings(id) { // [{ rows }] pieces of 1 s that start in a slide or a turn, with everything the game had at that moment
  const names = { f40: /F40/, rx7: /RX-7/, bmw: /BMW 1 Series M Drift/, gt86: /GT-86/, r34: /R34/, escort: /Escort/, mustang: /Mustang 2\+2/, mx5: /MX-5/ }, out = [];
  for (const f of fs.readdirSync(path.join(MOD, 'runs')).filter(f => f.endsWith('.csv') && !SKIP.test(f))) {
    let car = ''; try { car = JSON.parse(fs.readFileSync(path.join(MOD, 'runs', f.replace('.csv', '.json')), 'utf8')).car || ''; } catch { continue; } if (!names[id].test(car)) continue;
    const [h, ...L] = fs.readFileSync(path.join(MOD, 'runs', f), 'utf8').trim().split(/\r?\n/), cols = h.split(','); const lap = cols.includes('lineS'); if (cols[0] !== 'test' && !lap) continue; /* files of test-driver.js and of lap.js */ let run = [], key = '';
    const cut = () => { for (let i = 0; i + 145 < run.length; i += 90) { const w = run.slice(i, i + 145), s = w[0]; if (s.speed > 8 && w.every((q, k) => !k || q.t - w[k - 1].t < 0.03) && w.some(q => Math.abs(q.vx) > 0.1 * q.speed) && w.every(q => q.speed > 6) && !w.some(q => q.crash > 0) && !w.some((q, k) => k && Math.abs(q.speed - w[k - 1].speed) > 1.2)) { w.lap = lap; out.push(w); } } run = []; };
    for (const l of L) { const v = l.split(','), s = Object.fromEntries(cols.map((c, i) => [c, c === 'test' ? v[i] : +v[i]])), k = lap ? 'lap' : s.test + s.run; if (k !== key) { cut(); key = k; } run.push(s); } cut();
  }
  return out;
}
// Drives the model with the recorded front wheels, pedals and gear, and compares speed, slide and turning after up to 1 s.
function miss(car, fit, pieces) {
  const e = { speed: 0, slide: 0, yaw: 0, n: 0 };
  for (const w of pieces) {
    const m = new SimCar(car, fit), s = w[0]; m.put({ x: 0, z: 0, heading: 0 }); Object.assign(m, { u: -s.vz, v: s.vx, r: s.yawRate, yf: null, yr: null, w: (Math.abs(s.rpsRL) + Math.abs(s.rpsRR)) / 2 * 0.335 / car.R, gear: Math.max(1, s.gear), next: Math.max(1, s.gear) });
    for (let i = 1; i < w.length; i++) { const q = w[i], dt = q.t - w[i - 1].t; if (dt <= 0) continue; m.throttle = q.throttle; m.brake = q.brake; m.hand = q.handbrake; m.shifting = q.gear === 0 ? 1 : 0; if (q.gear > 0) m.gear = m.next = q.gear; m.steer = -q.steer * car.lock; const k = Math.max(1, Math.round(dt / 0.003)); for (let j = 0; j < k; j++) m.physics(dt / k, m.steer);
      if (i % 36 === 0) { const S = Math.atan2(m.v, m.u) - Math.atan2(q.vx, -q.vz); e.speed += (Math.hypot(m.u, m.v) - q.speed) ** 2; e.slide += Math.atan2(Math.sin(S), Math.cos(S)) ** 2 / RAD ** 2; e.yaw += ((m.r - q.yawRate) / RAD) ** 2; e.n++; } }
  }
  const r = { speed: Math.sqrt(e.speed / e.n) * 3.6, slide: Math.sqrt(e.slide / e.n), yaw: Math.sqrt(e.yaw / e.n) }; return { ...r, all: r.speed / 4 + r.slide / 8 + r.yaw / 15 };
}
function fitCar(id, rounds = 5) {
  const car = facts(WANT[id]), pieces = recordings(id); if (pieces.length < 3) return { id, car, pieces: pieces.length }; let best = { ...FIT }, score = miss(car, best, pieces).all; const first = miss(car, best, pieces);
  const range = { front: [0.7, 1.8, 0.1], rear: [0.7, 1.9, 0.1], build: [3, 40, 3], frontBuild: [3, 40, 3], drop: [0, 0.5, 0.05], inertia: [0.6, 2.2, 0.1], lag: [0.01, 2.5, 0.2], drag: [0, 0.004, 0.0006], roll: [0, 0.6, 0.08] };
  for (let r = 0; r < rounds; r++) for (const [k, [lo, hi, step]] of Object.entries(range)) for (const s of [step / 2 ** r, -step / 2 ** r]) for (;;) { const t = { ...best, [k]: clamp(best[k] + s, lo, hi) }, v = miss(car, t, pieces).all; if (v < score - 1e-5) { best = t; score = v; } else break; }
  return { id, car, pieces: pieces.length, first, best, last: miss(car, best, pieces) };
}

module.exports = { SimCar, facts, FIT, FITS, KEYS, WANT, fitCar, recordings, miss };
if (require.main === module) {
  const [what, ...ids] = process.argv.slice(2); if (what !== 'fit') { console.log('usage: node tools/map-car.js fit [f40 rx7 bmw gt86 r34 escort mustang mx5]'); process.exit(1); }
  for (const id of ids.length ? ids : ['f40', 'rx7', 'bmw']) { const r = fitCar(id); if (!r.best) { console.log(id, 'too few pieces:', r.pieces); continue; } const f = o => `speed ${o.speed.toFixed(1)} km/h, slide ${o.slide.toFixed(1)}, turning ${o.yaw.toFixed(1)} deg/s`; console.log(`${id}: ${r.pieces} pieces of 1 s. before ${f(r.first)} | after ${f(r.last)}\n  ${JSON.stringify(Object.fromEntries(Object.entries(r.best).map(([k, v]) => [k, +v.toFixed(4)])))}`); }
}
