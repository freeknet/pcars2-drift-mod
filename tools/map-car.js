// Simple models of our drift cars, for trying tools/lap.js without the game. Two axles, no body roll, no bumps.
//   new SimCar(facts(id), fit)    the car as the driver in lap.js imagines it. .step(dt, keys) moves it on, .sample() looks like a sample of tools/telemetry.js
//   new GameCar(facts(id), game)  a second one with other tyres, which stands for the game. A driver who is tried on his own idea of the car always looks good
//   node tools/map-car.js fit [f40 rx7 ...]     fits the tyre numbers to runs/*.csv and prints how far the model is off
//   node tools/map-car.js game [f40 rx7 ...]    the same for the numbers of GameCar
// The game's own rules for steering, pedals and handbrake are in docs/handling.md, section 3. The key speeds were measured in runs/*.csv.
'use strict';
const fs = require('fs'), path = require('path');
const MOD = path.resolve(__dirname, '..'), G = 9.81, RAD = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// What the keys do, per second of holding: measured on the F40, RX-7, BMW and GT-86. `back`: with the opposite key down the steering
// runs to the middle four times as fast, seen in all nine recorded laps. So catching a slide is quick, only building up lock is slow.
const KEYS = { steer: 1.8, back: 7.1, throttle: 4.5, brake: 4.5, handOn: 9.9, handOff: 4, shift: 0.14 };
// Where the steering goes in dt when the keys want it at `to`.
const steering = (now, to, dt) => now * (to - now) < 0 && now * to <= 0 && to ? (Math.abs(now) > KEYS.back * dt ? now - Math.sign(now) * KEYS.back * dt : 0) : now + clamp(to - now, -KEYS.steer * dt, KEYS.steer * dt);
// The game tells the place of the steering rack, not the angle of the wheels, and near the middle the wheels turn less than the rack.
// Curve from the suspension files with tools/steering.js, within 0.05 for all our cars. Goes in and out as a share of the lock.
const wheel = x => x * (0.855 + 0.145 * x * x);
// What the engine gives at part throttle, as a share of full, and how much of its braking is left. The braking is gone as soon as the pedal is touched:
// measured from the push on the car and from the telemetry, which agree. Mixing the two by throttle, as before, was wrong by up to half at 0.5.
const engine = th => th * (1.2 - 0.2 * th), coast = th => Math.max(0, 1 - th / 0.08);
// Tyre numbers, fitted by `fit` below: front and rear grip, how fast grip builds up with slip, how much is lost when sliding far,
// yaw inertia against the file, drag of the car in 1/m, rolling resistance, `lag` and `lagR`: metres a front and a rear tyre roll until their side force is there,
// h: height in metres that decides how much weight goes to the back under power, push: share of the engine table that really arrives.
// The turbo cars never build up their full pressure in the short bursts of a lap: `push` is what the telemetry shows, not a fit.
const FIT = { front: 1.15, rear: 1.3, build: 20, frontBuild: 20, drop: 0, inertia: 1.4, drag: 0.0008, roll: 0.02, lag: 0.4, lagR: 0.2, h: 0.12, push: 1 };
const PUSH = { F40: 0.49, BMW: 0.6, GT86: 0.6, R34: 0.47 };
// The same for each car, from `node tools/map-car.js fit` on 27 December 2026.
const FITS = {
  F40: { front: 1.155, rear: 1.3, build: 30.255, frontBuild: 33.867, drop: 0, inertia: 1.511, drag: 0.0008, roll: 0.02, lag: 0.593, lagR: 0.043, h: 0.179, push: 0.49 },
  RX7: { front: 1.24, rear: 1.483, build: 60, frontBuild: 18.76, drop: 0, inertia: 1.382, drag: 0.0017, roll: 0.02, lag: 1.03, lagR: 0.684, h: 0.114, push: 1 },
  Escort: { front: 1.113, rear: 1.363, build: 9.191, frontBuild: 16.966, drop: 0.012, inertia: 1.539, drag: 0.0011, roll: 0.02, lag: 1.304, lagR: 0.051, h: 0.181, push: 1 },
  BMW: { front: 1.254, rear: 1.447, build: 4.745, frontBuild: 23.805, drop: 0, inertia: 1.333, drag: 0.0011, roll: 0.02, lag: 1.254, lagR: 0.012, h: 0.298, push: 0.6 },
  GT86: { front: 1.281, rear: 1.325, build: 33.021, frontBuild: 18.214, drop: 0, inertia: 1.599, drag: 0.0002, roll: 0.02, lag: 1.5, lagR: 0.029, h: 0.191, push: 0.6 },
  R34: { front: 1.421, rear: 1.473, build: 50.018, frontBuild: 20.134, drop: 0, inertia: 1.76, drag: 0, roll: 0.02, lag: 1.5, lagR: 0.02, h: 0.148, push: 0.47 },
  Mustang66: { front: 1.167, rear: 1.308, build: 6.225, frontBuild: 12.011, drop: 0, inertia: 1.23, drag: 0.0012, roll: 0.02, lag: 0.463, lagR: 0.036, h: 0.134, push: 1 },
  MX5: { front: 1.199, rear: 1.485, build: 54.595, frontBuild: 30.489, drop: 0.018, inertia: 1.17, drag: 0.0012, roll: 0.02, lag: 0.531, lagR: 0.01, h: 0.132, push: 1 },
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
    Object.assign(this, { c: car, p: { ...FIT, ...fit }, sens: sensitivity, grip }); this.torque = car.torque.map(t => t * this.p.push); const a = car.wb * car.rear; Object.assign(this, { a, b: car.wb - a });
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
    this.steerInput = steering(this.steerInput, (keys.right ? 1 : 0) - (keys.left ? 1 : 0), dt);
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
    if (rpm > 0.97 * c.up && this.u * c.gears[this.gear - 1] / c.R * 30 / Math.PI > 0.8 * c.up && this.gear < n) { this.next = this.gear + 1; this.shifting = KEYS.shift; } // while the wheels only spin it stays in gear: in nine recorded laps it changed up from 0.8 of the road speed on
    else if (this.gear > 1 && Math.max(rpm, 900) < 0.44 * c.up) { this.next = this.gear - 1; this.shifting = KEYS.shift; }
  }
  tyre(s, build = this.p.build) { const p = this.p; return (1 - p.drop + p.drop * Math.exp(-3 * Math.max(0, s - 0.14))) * Math.tanh(build * s); }
  physics(dt, rack) {
    const c = this.c, p = this.p, g = this.grip, steer = wheel(rack / c.lock) * c.lock, V = Math.hypot(this.u, this.v), cs = Math.cos(steer), sn = Math.sin(steer), pitch = p.h / c.wb * clamp(this.az, -9, 9) / G; // weight goes to the back when the car speeds up
    const nf = c.m * G * clamp(1 - c.rear - pitch, 0.2, 0.8), nr = c.m * G * clamp(c.rear + pitch, 0.2, 0.8);
    const vf = this.v + this.a * this.r, along = this.u * cs + vf * sn, across = vf * cs - this.u * sn; let bf = this.brake * p.front * nf * 0.75; if (V < 0.5) bf *= V * 2;
    const sf = across / Math.max(1.5, Math.abs(along)), yfNow = -g * p.front * this.tyre(Math.abs(sf), p.frontBuild) * nf * Math.sign(sf) * Math.sqrt(Math.max(0.1, 1 - (bf / (p.front * nf)) ** 2)), xf = -Math.sign(along) * bf;
    const ws = this.w * c.R, base = Math.max(1.5, Math.abs(ws), Math.abs(this.u)), sx = (ws - this.u) / base, sy = (this.v - this.b * this.r) / base, s = Math.hypot(sx, sy) || 1e-6, k = g * p.rear * this.tyre(s) * nr / s, xr = k * sx, yrNow = -k * sy, soft = l => Math.min(1, dt * Math.max(V, 3) / Math.max(0.01, l)); this.yf = (this.yf ?? yfNow) + (yfNow - (this.yf ?? yfNow)) * soft(p.lag); this.yr = (this.yr ?? yrNow) + (yrNow - (this.yr ?? yrNow)) * soft(p.lagR); const { yf, yr } = this;
    const Fx = xf * cs - yf * sn + xr - p.drag * c.m * V * this.u - p.roll * c.m * Math.tanh(this.u), Fy = xf * sn + yf * cs + yr - p.drag * c.m * V * this.v;
    this.axle(dt, xr, p.rear * nr); this.move(dt, V, Fx, Fy, this.a * (yf * cs + xf * sn) - this.b * yr);
  }
  axle(dt, pull, hold) { // engine, gearbox and brakes turn the rear wheels, the push on the road slows them
    const { c, p } = this, N = c.gears[this.gear - 1], rpm = Math.max(950, this.w * N * 30 / Math.PI); this.open = rpm <= 960 && this.hand > 0.05 ? 0.2 : Math.max(0, (this.open || 0) - dt); const clutch = !this.shifting && !this.open;
    let drive = 0; if (clutch) { drive = N * (rpm > c.limiter ? table(c.braking, c.limiter) : engine(this.throttle) * table(this.torque, rpm) + coast(this.throttle) * table(c.braking, rpm)); if (rpm <= 950) drive = Math.max(drive, 0); }
    const J = this.wheels + (clutch ? c.engine * N * N : 0), brake = this.hand * c.hand + this.brake * hold * c.R * 0.45, free = this.w + dt * (drive - pull * c.R) / J; this.w = Math.max(0, free - Math.min(free, dt * brake / J)); this.rpm = clutch ? rpm : this.rpm + (1500 + 5500 * this.throttle - this.rpm) * dt * 3;
  }
  move(dt, V, Fx, Fy, turn) {
    const { c, p } = this, du = Fx / c.m + this.v * this.r, dv = Fy / c.m - this.u * this.r, dr = turn / (c.Iz * p.inertia); this.az = Fx / c.m; this.ax = Fy / c.m;
    this.u += du * dt; this.v += dv * dt; this.r += dr * dt; if (V < 0.3 && !this.throttle) { this.u *= 0.9; this.v *= 0.9; this.r *= 0.9; }
    this.h -= this.r * dt; const sh = Math.sin(this.h), ch = Math.cos(this.h); this.x += (-this.u * sh + this.v * ch) * dt; this.z += (-this.u * ch - this.v * sh) * dt; // the game's heading falls when the car turns left
  }
  sample() { // names and signs of tools/telemetry.js: vx is + to the left, vz - ahead
    const V = Math.hypot(this.u, this.v), rps = this.w; return { t: this.t, speed: V, vx: this.v, vy: 0, vz: -this.u, yawRate: this.r, heading: Math.atan2(Math.sin(this.h), Math.cos(this.h)), ax: this.ax, az: -this.az, steer: -this.steer / this.c.lock, steerInput: this.steerInput, throttle: this.throttle, brake: this.brake, clutch: 0, handbrake: this.hand, gear: this.shifting ? 0 : this.gear, rpm: this.rpm, rpsFL: -this.u / 0.32, rpsFR: -this.u / 0.32, rpsRL: -rps, rpsRR: -rps, x: this.x, z: this.z, crash: 0, lapDist: 0 };
  }
}

// ---------- a car that stands for the game ----------
// Tyres of another shape than the driver believes in: the front loses grip when it slides far, the spinning rear gains some, the locked rear
// axle resists turning, and the grip wanders. `restless` is as large as the part of the recorded slides that no fitted model explains.
const GAME = {
  F40: { front: 1.384, fade: 0.155, rear: 1.3, rise: 0.038, build: 24.061, frontBuild: 24.928, ell: 0.959, cx: 1.004, inertia: 1.673, drag: 0, roll: 0.02, lag: 0.448, h: 0.203, push: 0.49, restless: 0.06 },
  RX7: { front: 1.256, fade: 0.01, rear: 1.358, rise: 0.05, build: 53.193, frontBuild: 20.154, ell: 1.075, cx: 0.828, inertia: 1.308, drag: 0.0009, roll: 0.02, lag: 0.774, h: 0.083, push: 1, restless: 0.075 },
  Escort: { front: 1.333, fade: 0.19, rear: 1.271, rise: 0.17, build: 9.64, frontBuild: 11.775, ell: 1.045, cx: 1.085, inertia: 1.812, drag: 0.0012, roll: 0.02, lag: 0.614, h: 0.167, push: 1, restless: 0.1 },
  BMW: { front: 1.368, fade: 0.079, rear: 1.282, rise: 0.256, build: 6.619, frontBuild: 16.265, ell: 0.966, cx: 0.985, inertia: 1.44, drag: 0.0007, roll: 0.02, lag: 0.031, h: 0.207, push: 0.6, restless: 0.03 },
};
class GameCar extends SimCar {
  constructor(car, game = {}, { seed = 1, restless = 1, ...o } = {}) { super(car, { rise: 0, ell: 1, cx: 1, fade: 0, track: 1.5, damp: 0, restless: 0.08, ...game }, o); this.p.restless *= restless; this.seed = seed * 7919 + 13; this.nf = this.nr = 0; }
  bell() { let t = 0; for (let i = 0; i < 6; i++) { this.seed = (this.seed * 1103515245 + 12345) % 2147483648; t += this.seed / 2147483648 - 0.5; } return t * 1.41; }
  wander(dt) { const k = dt / 0.4, r = this.p.restless; if (r) { this.nf += r * Math.sqrt(2 * k) * this.bell() - this.nf * k; this.nr += r * Math.sqrt(2 * k) * this.bell() - this.nr * k; } }
  step(dt, keys) { this.wander(dt); super.step(dt, keys); }
  physics(dt, rack) {
    const c = this.c, p = this.p, steer = wheel(rack / c.lock) * c.lock, V = Math.hypot(this.u, this.v), cs = Math.cos(steer), sn = Math.sin(steer), pitch = p.h / c.wb * clamp(this.az, -9, 9) / G, gf = this.grip * Math.max(0.5, 1 + this.nf), gr = this.grip * Math.max(0.5, 1 + this.nr);
    const nf = c.m * G * clamp(1 - c.rear - pitch, 0.2, 0.8), nr = c.m * G * clamp(c.rear + pitch, 0.2, 0.8), vf = this.v + this.a * this.r, along = this.u * cs + vf * sn, across = vf * cs - this.u * sn; let bf = Math.min(this.brake * 0.9 * nf, gf * p.front * nf * 0.98); if (V < 0.5) bf *= V * 2;
    const sf = across / Math.max(1.5, Math.abs(along)), as = Math.abs(sf), yfNow = -gf * p.front * Math.tanh(p.frontBuild * as) * (1 - p.fade * clamp((as - 0.15) / 0.6, 0, 1)) * nf * Math.sign(sf) * Math.sqrt(Math.max(0.05, 1 - (bf / (gf * p.front * nf)) ** 2)), xf = -Math.sign(along) * bf;
    const ws = this.w * c.R, half = p.track / 2; let xr = 0, yrNow = 0, turn = 0; // both rear wheels turn together, so in a bend the inner one pushes and the outer one drags
    for (const side of [1, -1]) { const ui = this.u - side * half * this.r, base = Math.max(1.5, Math.abs(ws), Math.abs(ui)), sx = p.cx * (ws - ui) / base, sy = (this.v - this.b * this.r) / base, s = Math.hypot(sx, sy) || 1e-6, k = gr * (p.rear + p.rise * Math.min(1, s / 0.6)) * Math.tanh(p.build * s) * nr / 2 / s, x = k * sx * p.ell; xr += x; yrNow -= k * sy; turn -= side * half * x; }
    const soft = Math.min(1, dt * Math.max(V, 3) / Math.max(0.01, p.lag)); this.yf = (this.yf ?? yfNow) + (yfNow - (this.yf ?? yfNow)) * soft; this.yr = (this.yr ?? yrNow) + (yrNow - (this.yr ?? yrNow)) * soft; const { yf, yr } = this;
    this.axle(dt, xr, 1.2 * nr); this.move(dt, V, xf * cs - yf * sn + xr - p.drag * c.m * V * this.u - p.roll * c.m * Math.tanh(this.u), xf * sn + yf * cs + yr - p.drag * c.m * V * this.v, this.a * (yf * cs + xf * sn) - this.b * yr + turn - p.damp * this.r * c.Iz * p.inertia);
  }
}

// ---------- fit ----------
const SKIP = /cmp|hb-f40-old|first|stock|photo|fixed|donut|user|silverstone/, WANT = { f40: 'F40', rx7: 'RX7', bmw: 'BMW', gt86: 'GT86', r34: 'R34', escort: 'Escort', mustang: 'Mustang66', mx5: 'MX5' };
function recordings(id) { // [{ rows }] pieces of 1 s that start in a slide or a turn, with everything the game had at that moment
  const names = { f40: /F40/, rx7: /RX-7/, bmw: /BMW 1 Series M Drift/, gt86: /GT-86/, r34: /R34/, escort: /Escort/, mustang: /Mustang 2\+2/, mx5: /MX-5/ }, out = [];
  for (const f of fs.readdirSync(path.join(MOD, 'runs')).filter(f => f.endsWith('.csv') && !SKIP.test(f))) {
    let car = ''; try { car = JSON.parse(fs.readFileSync(path.join(MOD, 'runs', f.replace('.csv', '.json')), 'utf8')).car || ''; } catch { continue; } if (!names[id].test(car)) continue;
    const [h, ...L] = fs.readFileSync(path.join(MOD, 'runs', f), 'utf8').trim().split(/\r?\n/), cols = h.split(','); const lap = cols.includes('lineS'); if (cols[0] !== 'test' && !lap) continue; /* files of test-driver.js and of lap.js */ let run = [], key = '';
    const cut = () => { for (let i = 0; i + 145 < run.length; i += 90) { const w = run.slice(i, i + 145), s = w[0]; if (s.speed > 8 && w.every((q, k) => !k || q.t - w[k - 1].t < 0.03) && w.some(q => Math.abs(q.vx) > 0.1 * q.speed) && w.every(q => q.speed > 6) && !w.some(q => q.crash > 0) && !w.some((q, k) => k && Math.abs(q.speed - w[k - 1].speed) > 1.2)) { w.from = f; out.push(w); } } run = []; };
    for (const l of L) { const v = l.split(','), s = Object.fromEntries(cols.map((c, i) => [c, c === 'test' ? v[i] : +v[i]])), k = lap ? 'lap' : s.test + s.run; if (k !== key) { cut(); key = k; } run.push(s); } cut();
  }
  return out;
}
// Drives the model with the recorded front wheels, pedals and gear, and compares it with the recording after up to 1 s. The way over the ground
// and the side pull count too: without them the fit took too little grip and hid it in the turning.
function miss(car, fit, pieces, Kind = SimCar) {
  const e = { speed: 0, slide: 0, yaw: 0, way: 0, pull: 0, bias: 0, n: 0 }, turn = a => Math.atan2(Math.sin(a), Math.cos(a)) / RAD, spin = q => (Math.abs(q.rpsRL) + Math.abs(q.rpsRR)) / 2;
  for (const w of pieces) {
    const m = new Kind(car, fit, { restless: 0 }), s = w[0], start = s.heading - Math.atan2(s.vx, -s.vz); m.put({ x: 0, z: 0, heading: 0 }); Object.assign(m, { u: -s.vz, v: s.vx, r: s.yawRate, az: -s.az, yf: null, yr: null, w: spin(s), gear: Math.max(1, s.gear), next: Math.max(1, s.gear) }); const from = -Math.atan2(m.v, m.u);
    for (let i = 1; i < w.length; i++) { const q = w[i], dt = q.t - w[i - 1].t; if (dt <= 0) continue; m.throttle = q.throttle; m.brake = q.brake; m.hand = q.handbrake; m.shifting = q.gear === 0 ? 1 : 0; if (q.gear > 0) m.gear = m.next = q.gear; m.steer = -q.steer * car.lock; const k = Math.max(1, Math.round(dt / 0.004)); for (let j = 0; j < k; j++) m.physics(dt / k, m.steer);
      if (i % 36 === 0) { const mine = Math.atan2(m.v, m.u), real = Math.atan2(q.vx, -q.vz), d = turn(mine - real); e.speed += (Math.hypot(m.u, m.v) - q.speed) ** 2; e.slide += d ** 2; e.bias += d * Math.sign(real); e.yaw += ((m.r - q.yawRate) / RAD) ** 2; e.way += turn(m.h - mine - from - (q.heading - real - start)) ** 2; e.pull += (m.ax - q.ax) ** 2; e.n++; } }
  }
  const rms = k => Math.sqrt(e[k] / e.n), r = { speed: rms('speed') * 3.6, slide: rms('slide'), yaw: rms('yaw'), way: rms('way'), pull: rms('pull'), bias: e.bias / e.n }; return { ...r, all: r.speed / 5 + r.slide / 6 + r.yaw / 20 + r.way / 4 + r.pull / 3 + Math.abs(r.bias) / 3 };
}
const RANGE = { front: [0.7, 1.8, 0.1], rear: [0.7, 1.9, 0.1], build: [3, 60, 4], frontBuild: [3, 60, 4], drop: [0, 0.5, 0.05], inertia: [0.8, 2.4, 0.1], lag: [0.01, 1.5, 0.15], lagR: [0.01, 1.5, 0.15], h: [0.02, 0.6, 0.06], drag: [0, 0.004, 0.0006] };
const RANGE2 = { front: [0.8, 1.8, 0.1], rear: [0.8, 1.7, 0.1], build: [4, 60, 4], frontBuild: [4, 60, 4], fade: [0, 0.4, 0.05], rise: [0, 0.8, 0.1], ell: [0.6, 1.5, 0.08], cx: [0.4, 1.6, 0.1], inertia: [0.8, 2.4, 0.1], lag: [0.01, 1.5, 0.15], h: [0.02, 0.6, 0.06], drag: [0, 0.004, 0.0006] };
function fitCar(id, Kind = SimCar, { start = {}, rounds = 3, tries = 600, pieces = recordings(id) } = {}) {
  const car = facts(WANT[id]), game = Kind === GameCar, base = { ...FIT, push: PUSH[WANT[id]] ?? 1, ...start }; if (pieces.length < 3) return { id, car, pieces: pieces.length }; if (pieces.length > 260) { const every = pieces.length / 260; pieces = Array.from({ length: 260 }, (_, i) => pieces[Math.floor(i * every)]); }
  let best = game ? { ...base, rise: 0.2, ell: 1, cx: 1, fade: 0.1 } : base, first = miss(car, best, pieces, Kind), score = first.all;
  for (let r = 0; r < rounds; r++) for (const [k, [lo, hi, step]] of Object.entries(game ? RANGE2 : RANGE)) for (const s of [step / 2 ** r, -step / 2 ** r]) for (;;) { const t = { ...best, [k]: clamp(best[k] + s, lo, hi) }, v = miss(car, t, pieces, Kind).all; if (v < score - 1e-5) { best = t; score = v; } else break; }
  // The numbers hang together (more grip in front can be paid for with more inertia), so the last part changes several at once.
  let q = 11, wide = 1; const rnd = () => (q = (q * 1103515245 + 12345) % 2147483648) / 2147483648, range = Object.entries(game ? RANGE2 : RANGE);
  for (let i = 0; i < tries; i++) { const t = { ...best }; for (const [k, [lo, hi, step]] of range) if (rnd() < 0.35) t[k] = clamp(t[k] + (rnd() + rnd() + rnd() - 1.5) * 2 * step * wide, lo, hi); const v = miss(car, t, pieces, Kind).all; if (v < score) { best = t; score = v; wide = Math.min(1.5, wide * 1.15); } else wide = Math.max(0.08, wide * 0.99); }
  return { id, car, pieces: pieces.length, first, best, last: miss(car, best, pieces, Kind) };
}

module.exports = { SimCar, GameCar, facts, steering, wheel, engine, coast, FIT, FITS, GAME, PUSH, KEYS, WANT, fitCar, recordings, miss };
if (require.main === module) {
  const [what, ...ids] = process.argv.slice(2); if (!['fit', 'game'].includes(what)) { console.log('usage: node tools/map-car.js fit|game [f40 rx7 bmw gt86 r34 escort mustang mx5]'); process.exit(1); }
  for (const id of ids.length ? ids : ['f40', 'rx7', 'bmw']) { const r = fitCar(id, what === 'game' ? GameCar : SimCar); if (!r.best) { console.log(id, 'too few pieces:', r.pieces); continue; } const f = o => `speed ${o.speed.toFixed(1)} km/h, slide ${o.slide.toFixed(1)} (mean ${o.bias.toFixed(1)}), turning ${o.yaw.toFixed(1)} deg/s, way ${o.way.toFixed(1)}`; console.log(`${id}: ${r.pieces} pieces of 1 s. before ${f(r.first)} | after ${f(r.last)}\n  ${JSON.stringify(Object.fromEntries(Object.entries(r.best).map(([k, v]) => [k, +v.toFixed(4)])))}`); }
}
