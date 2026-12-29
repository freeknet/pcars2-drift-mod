// Drives a lap of the drift course by itself, with the game's keyboard keys. For the promo video and for comparing cars on a whole lap.
//   node --no-warnings --experimental-ffi tools/lap.js [--laps 1] [--style drift|clean] [--car auto] [--speed 1.0] [--countdown 5]
//        [--map Drift_Yard] [--label lap] [--restart 0] (drive on from where the car stands) [--simple 1] (driver without the model of the car) [--tune off=0.7,edge=9]
//   node tools/lap.js --sim 50 [--car f40] [--grip 0.8]     no game needed: drives GameCar of tools/map-car.js, which stands for the game, and counts laps and cones
// What to drive comes from maps/<map>.line.json (made by tools/map-line.js): place, speed and slide angle for every metre. Keys, front-window
// guard and key release are those of tools/test-driver.js, and so are the needs: keyboard controls, shared memory, a session on the map.
// It stops and lets go of all keys when another window comes to the front, or at Ctrl+C. What was driven until then is saved in runs/.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const MOD = path.resolve(__dirname, '..'), DEG = 180 / Math.PI, RAD = Math.PI / 180, G = 9.81;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), { KEYS, wheel, engine, coast } = require('./map-car.js');

// Numbers to tune if the real car behaves differently. docs/own-map.md, "Driving a lap by itself", says which one does what.
const TUNE = {
  grip: 1.12,       // side grip in g the driver counts on when he sets the front wheels
  look: 0.22,       // seconds he looks ahead: covers the slow keyboard steering
  line: 0.055,      // how hard he steers back to the line: curvature per metre off
  way: 0.8,         // and how hard he corrects the direction of travel
  swing: 2.2,       // how fast the slide angle is brought to the wanted one, 1/s
  turn: 0.09,       // front wheel angle per rad/s of missing rotation
  wide: 3.2,        // degrees more slide per metre outside the line, fewer inside
  hold: 0.62,       // throttle that keeps the speed in a slide
  push: 0.28,       // throttle per m/s too slow
};

// ---------- the line ----------
function loadLine(name) {
  const f = path.join(MOD, `maps/${name}.line.json`); if (!fs.existsSync(f)) throw new Error(`no ${f}: run node tools/map-line.js ${name}`);
  const j = JSON.parse(fs.readFileSync(f, 'utf8')); return { ...j, points: j.points.map(([x, z, h, k, v, a, clean]) => ({ x, z, h, k, v, a, clean })) };
}
class Track {
  constructor(line) { this.p = line.points; this.n = line.points.length; this.length = line.length; this.per = this.n / line.length; this.i = null; }
  point(s) { const u = ((s * this.per) % this.n + this.n) % this.n, i = Math.floor(u), t = u - i, a = this.p[i], b = this.p[(i + 1) % this.n], m = k => a[k] + (b[k] - a[k]) * t; return { x: m('x'), z: m('z'), h: a.h + wrap(b.h - a.h) * t, k: m('k'), v: m('v'), a: m('a'), clean: m('clean') }; }
  // Nearest place on the line. Looks round the last place first, so that a neighbouring part of the course cannot catch it.
  find(x, z, free) { let best = Infinity, at = 0; const near = this.i !== null && !free, from = near ? this.i - 25 : 0, to = near ? this.i + 45 : this.n; for (let j = from; j < to; j++) { const i = (j % this.n + this.n) % this.n, d = Math.hypot(this.p[i].x - x, this.p[i].z - z); if (d < best) { best = d; at = i; } }
    if (near && best > 30) return this.find(x, z, true); this.i = at; const p = this.p[at], along = (x - p.x) * Math.sin(p.h) + (z - p.z) * Math.cos(p.h); return { s: at / this.per + clamp(along, -2, 2), off: (x - p.x) * Math.cos(p.h) - (z - p.z) * Math.sin(p.h) }; } // off + = right of the line
}

// ---------- the driver ----------
// Works on samples of tools/telemetry.js. All angles in radians, + = to the right, unlike the game's yaw rate.
class Driver {
  constructor(line, { style = 'drift', speed = 1, tune = {}, car = {}, simple = false } = {}) { Object.assign(this, { track: new Track(line), style, speed, T: { ...TUNE, ...tune }, mode: 'go', bias: 0, hb: 0, c: { wb: 2.5, front: 0.5, lock: 58 * RAD, atMax: 0, v0: 5.5, build: 22, R: 0.335, ...car } }); if (car.facts && !simple) this.planner = new Planner(this.track, car.facts, car.fit, { style, speed, tune: tune.cost }); }
  // Share of the lock that the keys reach, and what the game adds against the slide by itself: docs/handling.md, section 3.
  share(V) { const c = this.c; return clamp(1 - 0.95 * (1 - c.atMax / c.lock) * (V > c.v0 ? (V - c.v0) / (V + 0.4 * c.v0) : 0), 0.05, 1); }
  input(steer, slide, V) { // steering key position that gives this front wheel position (share of the lock, + right)
    const A = this.share(V), B = clamp(A + 0.675 * Math.abs(slide), 0, 1), away = -Math.sign(slide || 1), y = steer * away - (B - A); return clamp(away * y / (y > 0 ? A : B), -1, 1);
  }
  gives(input, slide, V) { const A = this.share(V), B = clamp(A + 0.675 * Math.abs(slide), 0, 1), away = -Math.sign(slide || 1), s = input * away; return away * clamp(s * (s > 0 ? A : B) + B - A, -A, B); }
  decide(s, dt) {
    const T = this.T, V = s.speed, u = -s.vz, r = -s.yawRate, nose = s.heading + Math.PI, slide = V > 2 ? Math.atan2(s.vx, u) : 0, way = nose - slide; // slide + = nose right of the way
    const here = this.track.find(s.x, s.z), late = T.look * V, drift = this.style === 'drift', now = this.track.point(here.s), p = this.track.point(here.s + late), q = this.track.point(here.s + late * 1.6);
    const off = here.off, bent = wrap(way - now.h); Object.assign(this, { s: here.s, off, slide });
    const from = this.away; this.away = Math.abs(wrap(nose - now.h)); if (this.mode === 'back' ? this.away > 0.5 || Math.abs(off) > 9 && V < 3 : Math.abs(slide) > 1.75 || V < 3 && this.away > 1.3 || Math.abs(off) > 22) return this.back(s, now, r); this.mode = 'go';
    if (this.planner && V > 7) { this.want = now.a * RAD; return this.planner.decide(s, here, dt); }
    const v = this.speed * (drift ? Math.min(p.v, q.v) : Math.min(p.clean, q.clean)) * (Math.abs(off) > 5 ? 0.85 : 1);
    // Which way to go: the bend itself, back to the line, and into its direction. Never more than the tyres can turn at this speed.
    const most = T.grip * G * 0.98 / Math.max(V, 5) ** 2, k = clamp(p.k - T.line * clamp(off, -8, 8) / Math.max(1, V / 11) - T.way * bent / Math.max(V, 6), -most, most);
    // How far to slide: as planned, more when the car runs wide, less when it cuts in. Only there where a slide is wanted at all.
    let want = 0; if (drift && V > 6.5) { const side = Math.sign(p.a), plan = Math.abs(p.a); if (plan > 3) want = side * clamp(plan - side * off * T.wide * Math.min(1, plan / 15), 0.55 * plan, plan + 13) * RAD; } this.want = want;
    const turn = V * k + T.swing * wrap(want - slide) * (drift ? 1 : 0.8), side = V * V * k, need = clamp(side / (T.grip * G), -0.92, 0.92);
    // Front wheels: along their own way over the ground, plus the slip that makes the side force, plus what turns the car quicker or slower.
    const ahead = Math.atan2(-s.vx + this.c.wb * (1 - this.c.front) * r, Math.max(u, 1)), slip = Math.atanh(need) / this.c.build, wheel = (V > 4 ? ahead : clamp(wrap(now.h - nose) * 1.2 - off * 0.05, -0.8, 0.8)) + slip + T.turn * (turn - r);
    const steer = clamp(wheel / this.c.lock, -1, 1); this.bias += clamp(s.steer - this.gives(s.steerInput, slide, V) - this.bias, -0.4 * dt, 0.4 * dt); // the car need not follow the formula exactly
    const c = { steer: this.input(clamp(steer - this.bias, -1, 1), slide, V), throttle: 0, brake: 0, hb: 0 };
    // Pedals. In a slide the throttle keeps the rear wheels loose, so it never goes off completely.
    const e = v - V, wheelspin = (Math.abs(s.rpsRL) + Math.abs(s.rpsRR)) / 2 * this.c.R / Math.max(V, 3), deep = Math.abs(slide) - Math.abs(want), sliding = Math.abs(want) > 0.17;
    if (sliding) c.throttle = clamp(T.hold + T.push * e - 1.4 * Math.max(0, deep - 0.12) + 1.2 * Math.max(0, -deep - 0.1), 0.12, 1); else c.throttle = clamp(0.3 + 0.45 * e, 0, 1) * (wheelspin > 1.35 && Math.abs(slide) > 0.06 || wheelspin > 1.6 ? 0.35 : 1) * (Math.abs(slide) > 0.35 ? 0.5 : 1);
    if (!sliding && e < -1.2 || e < -4) { c.throttle = 0; c.brake = clamp(-e * 0.16, 0, drift && sliding ? 0.35 : 0.9); }
    // Getting the car sideways: a short pull of the handbrake when it still points straight ahead at the place where it should slide.
    if (drift && sliding && Math.sign(want) * slide < 0.4 * Math.abs(want) - 0.05 && Math.sign(want) * r < 0.9 && V > 9 && this.hb < 0.3 && Math.sign(p.a) === Math.sign(now.a || p.a) && Math.abs(now.a) > 6) { this.hb += dt; c.hb = 1; c.throttle = 0; c.brake = 0; } else if (!sliding || Math.sign(want) * slide > 0.6 * Math.abs(want)) this.hb = 0;
    return c;
  }
  // Turned round, stuck or far off: brake until slow, then a tight turn on the throttle towards the course, and on from there.
  back(s, now, r) {
    if (this.mode !== 'back') { this.mode = 'back'; this.spins = (this.spins || 0) + 1; } this.want = 0; const aim = this.track.point(this.s + 14), nose = s.heading + Math.PI, to = Math.atan2(aim.x - s.x, aim.z - s.z), e = wrap(to - nose);
    if (s.speed > 6) return { brake: 1, steer: clamp(this.slide * 1.2, -1, 1), throttle: 0, hb: 0 }; return { steer: clamp(e * 1.6 - r * 0.25, -1, 1), throttle: s.speed < 4.5 ? 0.5 : 0.15, brake: 0, hb: 0 };
  }
}

// ---------- the drifter ----------
// The keys turn the wheels slowly, so a slide can only be held by somebody who knows what the car will do next. This one carries a small
// model of the car (the fitted numbers of tools/map-car.js), tries many key plans for the next second or so, and does the first bit of the best one.
// A plan: three steering positions, two throttle positions and the length of a pull on the handbrake.
// Why the first real laps failed: the driver did not know that steering back is quick, took the tyres for weaker and the pedals for other than they are,
// and the line was slower than a car really goes round in a slide. So he ran inside the line, held full steering into the bend and braked until the slide was gone.
const PLAN = { ahead: 1.3, step: 0.02, times: [0.3, 0.7], pedal: 0.45, first: 54, second: 32 };
// The line is planned for 9.2 m/s2 of side pull, but cars that slide steadily in the game are pulled round with 11 to 12. Too slow a line ends the slide,
// so the driver goes this much faster than it, and more or less than that with the grip he feels.
const PACE = 1.07;
// How the driver learns: seconds until he believes a difference between the car and his model, seconds until he expects it to be gone, and how fast the grip follows.
const FEEL = { react: 0.1, fade: 0.4, grip: 0.8 };
const COST = { // what counts how much
  off: 0.8,    // metres off the line, squared
  edge: 10,    // and more from 2.5 m on
  way: 9,      // travelling in another direction than the line
  slide: 22,   // another slide angle than planned
  over: 40,    // more than 45 degrees of slide
  fast: 0.10,  // m/s too fast, squared
  slow: 0.30,  // m/s too slow, squared
  turn: 0.25, move: 0.9, shake: 0.5, hand: 0.9, // turning unlike the bend, big steering moves, changes of plan, handbrake
};
class Planner {
  constructor(track, facts, fit, { style = 'drift', speed = 1, tune = {}, seed = 5 } = {}) {
    Object.assign(this, { t: track, c: facts, f: fit, style, speed, w: { ...COST, ...tune }, g: 1, plan: [0, 0, 0, 0.6, 0.6, 0], late: 0.04, seed, Yf: 0, Yr: 0, turning: 0, dr: 0, dy: 0 }); const n = track.n; this.L = { k: Float64Array.from(track.p, p => p.k), v: Float64Array.from(track.p, p => style === 'drift' ? p.v : p.clean), a: Float64Array.from(track.p, p => style === 'drift' ? p.a * RAD : 0), n };
    this.a = facts.wb * facts.rear; this.b = facts.wb - this.a; this.torque = Float64Array.from(facts.torque, t => t * fit.push); this.braking = Float64Array.from(facts.braking);
  }
  rnd() { let x = this.seed; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.seed = x; return (x >>> 0) / 4294967296; }
  bell() { return this.rnd() + this.rnd() + this.rnd() - 1.5; }
  // Rolls the car on from state q with a plan. Returns the cost, or with `time` the state after that time. Everything + to the right.
  roll(q, p, time) {
    const { c, f, L, a, b, g, w: W } = this, DT = PLAN.step, m = c.m, Nf0 = 1 - c.rear, lim = c.limiter, N = c.gears[Math.max(0, q.gear - 1)], J0 = 3.4, J1 = J0 + c.engine * N * N, end = time || PLAN.ahead, per = this.t.per;
    let { u, v, r, w, n, th, br, ha, sl, st, off, e, s, az, shift, Yf, Yr } = q, cost = 0, ln = n, open = 0, { dr, dy } = this; const keep = 1 - DT / FEEL.fade, pace = this.speed * (this.style === 'drift' ? PACE * Math.sqrt(g) : 1);
    for (let t = 0; t < end - 1e-9; t += DT) {
      const want = t < PLAN.times[0] ? p[0] : t < PLAN.times[1] ? p[1] : p[2], push = t < PLAN.pedal ? p[3] : p[4], pull = t < p[5];
      if (n * (want - n) < 0) n += clamp((want * n > 0 ? want : 0) - n, -KEYS.back * DT, KEYS.back * DT); else n += clamp(want - n, -KEYS.steer * DT, KEYS.steer * DT); // towards the middle the other key works, and that is quick
      th += clamp((pull ? 0 : push) - th, -KEYS.throttle * DT, KEYS.throttle * DT); br += clamp((p[6] || 0) - br, -KEYS.brake * DT, KEYS.brake * DT); ha = clamp(ha + (pull ? KEYS.handOn : -KEYS.handOff) * DT, 0, 1);
      const V = Math.sqrt(u * u + v * v), slide = Math.atan2(-v, Math.max(u, 0.5)); sl += (slide - sl) * 0.2;
      const A = clamp(1 - 0.95 * (1 - c.atMax / c.lock) * (V > c.v0 ? (V - c.v0) / (V + 0.4 * c.v0) : 0), 0, 1), B = Math.min(1, A + 0.675 * Math.abs(sl)), away = sl > 0 ? -1 : 1, x = n * away; st += clamp(away * clamp(x * (x > 0 ? A : B) + B - A, -A, B) * c.lock - st, -12 * DT, 12 * DT);
      const sw = wheel(st / c.lock) * c.lock, cs = Math.cos(sw), sn = Math.sin(sw), pitch = f.h / c.wb * clamp(az, -9, 9) / G, nf = m * G * clamp(Nf0 - pitch, 0.2, 0.8), nr = m * G * clamp(c.rear + pitch, 0.2, 0.8), vf = v + a * r, sf = (vf * cs - u * sn) / Math.max(1.5, Math.abs(u * cs + vf * sn)), asf = Math.abs(sf);
      const yf = -g * f.front * nf * (1 - f.drop + (asf > 0.14 ? f.drop * Math.exp(-3 * (asf - 0.14)) : f.drop)) * Math.tanh(f.frontBuild * asf) * Math.sign(sf), rolled = DT * Math.max(V, 3); let xr = 0, yr = 0; Yf += (yf - Yf) * Math.min(1, rolled / f.lag); // the side force comes after the wheel has rolled a bit
      if (shift > 0) shift -= DT; const gas = engine(th), shut = coast(th);
      for (let i = 0; i < 4; i++) { // the rear wheels are quicker than the rest of the car
        const ws = w, base = Math.max(1.5, ws, Math.abs(u)), sx = (ws - u) / base, sy = (v - b * r) / base, S = Math.sqrt(sx * sx + sy * sy) + 1e-6, k = g * f.rear * nr * (1 - f.drop + (S > 0.14 ? f.drop * Math.exp(-3 * (S - 0.14)) : f.drop)) * Math.tanh(f.build * S) / S; xr += k * sx / 4; yr -= k * sy / 4;
        const rpm = ws / c.R * N * 9.549; if (rpm < 950 && ha > 0.05) open = 0.2; else if (i === 0 && open > 0) open -= DT; const clutch = open <= 0 && shift <= 0, R = clamp(rpm, 950, 11900) / 100, j = R | 0, h = R - j; let drive = 0;
        if (clutch) drive = N * (rpm > lim ? this.braking[lim / 100 | 0] : gas * (this.torque[j] * (1 - h) + this.torque[j + 1] * h) + (rpm < 1000 ? 0 : shut * this.braking[j]));
        const J = clutch ? J1 : J0, free = w + DT / 4 * (drive - k * sx * c.R) / J * c.R, stop = DT / 4 * (ha * c.hand + br * f.rear * nr * c.R * 0.45) / J * c.R, crossed = (ws - u) * (free - u) < 0 && Math.abs(drive) < k * Math.abs(sx) * c.R; w = Math.max(0, (crossed ? u : free) - stop);
      }
      Yr += (yr - Yr) * Math.min(1, rolled / f.lagR); const bf = br * f.front * nf * 0.75, Fx = -Yf * sn + xr - bf * cs - f.drag * m * V * u, Fy = Yf * cs + Yr - bf * sn - f.drag * m * V * v; az = Fx / m; const du = az - v * -r, dv = Fy / m - u * r + dy; dy *= keep; dr *= keep; // turning right moves the way of travel to the left of the car
      u += (du) * DT; v += dv * DT; r += ((a * Yf * cs - b * Yr) / (c.Iz * f.inertia) + dr) * DT;
      const I = ((s * per) % L.n + L.n) % L.n | 0, K = L.k[I], ce = Math.cos(e), se = Math.sin(e), fwd = u * ce - v * se, right = u * se + v * ce, ds = fwd / Math.max(0.3, 1 - K * off) * DT; s += ds; off += right * DT; e += r * DT - K * ds;
      if (time) continue;
      const way = Math.atan2(right, fwd), now = Math.atan2(-v, Math.max(u, 0.5)), plan = L.a[I], aim = plan === 0 ? 0 : plan - Math.sign(plan) * clamp(Math.sign(plan) * off * 0.05, -0.2, 0.2) * Math.min(1, Math.abs(plan) / 0.3), goal = L.v[I] * pace, late = t > end - 0.3 ? 2 : 1; // outside the line: more slide, inside: less
      cost += DT * late * (W.off * off * off + (Math.abs(off) > 2.5 ? W.edge * (Math.abs(off) - 2.5) ** 2 : 0) + W.way * way * way + W.slide * (now - aim) ** 2 + (V > goal ? W.fast : W.slow) * Math.min(36, (V - goal) ** 2) + W.turn * (r - K * V) ** 2 + (Math.abs(now) > 0.78 ? W.over * (Math.abs(now) - 0.78) : 0)); if (u < 0) return cost + 500;
    }
    if (time) return { u, v, r, w, n, th, br, ha, sl, st, off, e, s, az, shift, Yf, Yr, gear: q.gear };
    const o = this.last || p; return cost + W.move * ((p[0] - ln) ** 2 * 0.3 + (p[1] - p[0]) ** 2 + (p[2] - p[1]) ** 2) * 0.3 + W.shake * ((p[0] - o[0]) ** 2 + 0.5 * (p[3] - o[3]) ** 2) + W.hand * p[5] * 2 + (p[6] || 0) * 0.3;
  }
  decide(s, here, dt) {
    const way = Math.atan2(s.vx, -s.vz), nose = s.heading + Math.PI, now = this.t.point(here.s), wheels = (Math.abs(s.rpsRL) + Math.abs(s.rpsRR)) / 2 * this.c.R; this.sl = (this.sl ?? way) + (way - (this.sl ?? way)) * Math.min(1, dt / 0.1);
    let q = { u: -s.vz, v: -s.vx, r: -s.yawRate, w: wheels, n: s.steerInput, th: s.throttle, br: s.brake, ha: s.handbrake, sl: this.sl, st: s.steer * this.c.lock, off: here.off, e: wrap(nose - now.h), s: here.s, az: -s.az, shift: s.gear === 0 ? 0.08 : 0, gear: s.gear > 0 ? this.gear = s.gear : this.gear || 2 };
    this.learn(q, s, dt); q = this.roll({ ...q, Yf: this.Yf, Yr: this.Yr }, this.plan, this.late); // the data are a little old, and the keys work a little late
    // The old plan, moved on a bit, is the first guess. Then wide and narrow changes of it, then narrow ones of the best.
    const mix = Math.min(1, dt / 0.35), P = this.plan, best0 = [P[0] + (P[1] - P[0]) * mix, P[1] + (P[2] - P[1]) * mix, P[2], P[3] + (P[4] - P[3]) * mix, P[4], Math.max(0, P[5] - dt), Math.max(0, P[6] || 0)]; let best = best0, low = this.roll(q, best); const planned = Math.abs(this.t.point(here.s + 0.35 * s.speed).a) > 6, pull = this.style === 'drift' && planned && s.speed > 8;
    const test = p => { const c = this.roll(q, p); if (c < low) { low = c; best = p; } }, vary = (p, k) => { const o = [0, 1, 2].map(i => clamp(p[i] + this.bell() * k, -1, 1)); o.push(clamp(p[3] + this.bell() * k * 0.8, 0, 1), clamp(p[4] + this.bell() * k * 0.8, 0, 1), p[5], p[6]); if (this.rnd() < 0.18) o[5] = pull && this.rnd() < 0.7 ? 0.08 + 0.3 * this.rnd() : 0; if (this.rnd() < 0.15) { o[6] = this.rnd() < 0.5 ? 0 : 0.7 * this.rnd(); if (o[6]) o[3] = 0; } return o; };
    for (const p of [[-1, -1, 0], [1, 1, 0], [-1, 0, 1], [1, 0, -1], [0, 0, 0]]) for (const th of [best0[3], 0.7]) test([...p, th, th, 0, 0]);
    for (let i = 0; i < PLAN.first; i++) test(vary(i % 2 ? best0 : best, i % 3 ? 0.9 : 0.35)); for (let i = 0; i < PLAN.second; i++) test(vary(best, i % 2 ? 0.25 : 0.1));
    this.last = this.plan = best; this.low = low; return { steer: best[0], throttle: best[5] > 0.02 ? 0 : best[3], brake: best[6] > 0.08 ? best[6] : 0, hb: best[5] > 0.02 ? 1 : 0 };
  }
  // Compares the car with its model at every sample. What does not fit is used twice: the side pull in a slide says slowly how much the tyres really
  // hold (g), and the rest of the last tenth of a second, in turning (dr) and in side pull (dy), is expected to go on for a moment.
  learn(q, s, dt) {
    const { c, f, a, b } = this, m = c.m, sw = wheel(q.st / c.lock) * c.lock, cs = Math.cos(sw), sn = Math.sin(sw), V = Math.max(s.speed, 3), pitch = f.h / c.wb * clamp(q.az, -9, 9) / G, nf = m * G * clamp(1 - c.rear - pitch, 0.2, 0.8), nr = m * G * clamp(c.rear + pitch, 0.2, 0.8);
    const vf = q.v + a * q.r, sf = (vf * cs - q.u * sn) / Math.max(1.5, Math.abs(q.u * cs + vf * sn)), base = Math.max(1.5, q.w, Math.abs(q.u)), sx = (q.w - q.u) / base, sy = (q.v - b * q.r) / base, S = Math.hypot(sx, sy) + 1e-6, T = (S, k) => (1 - f.drop + (S > 0.14 ? f.drop * Math.exp(-3 * (S - 0.14)) : f.drop)) * Math.tanh(k * S);
    this.Yf += (-this.g * f.front * nf * T(Math.abs(sf), f.frontBuild) * Math.sign(sf) - this.Yf) * Math.min(1, dt * V / f.lag); this.Yr += (-this.g * f.rear * nr * T(S, f.build) * sy / S - this.Yr) * Math.min(1, dt * V / f.lagR);
    const side = (this.Yf * cs + this.Yr) / m - (q.br * f.front * nf * 0.75 * sn) / m, sure = s.speed > 9 && Math.abs(q.sl) > 0.2 && s.handbrake < 0.05 && s.brake < 0.05;
    if (sure && Math.abs(side) > 5) this.g = clamp(this.g + dt * FEEL.grip * this.g * (clamp(Math.abs(s.ax / side), 0.6, 1.5) - 1), 0.65, 1.4);
    const k = Math.min(1, dt / FEEL.react), miss = q.r - this.turning; if (s.speed < 6 || Math.abs(miss) > 0.5) { this.turning = q.r; this.dr = this.dy = 0; return; }
    this.turning += ((a * this.Yf * cs - b * this.Yr) / (c.Iz * f.inertia) + this.dr) * dt + 2 * k * miss; this.dr = clamp(this.dr + k * miss / FEEL.react, -6, 6); this.dy += (clamp(-s.ax - side, -6, 6) - this.dy) * k;
  }
}

// ---------- what came of it ----------
const BODY = [2.15, 0.95], CONE = 0.2; // half length and width of a car, half width of a cone
const SIZES = { F40: [2.44, 1.14], DeLorean: [2.2, 0.98], R34: [2.3, 0.95], Mustang66: [2.31, 0.95] }; // cars that are larger. The F40 is measured with its kit, the others are rounded up
const sizeOf = id => SIZES[Object.keys(SIZES).find(k => String(id || '').toLowerCase().includes(k.toLowerCase()))] || BODY;
class Lap { // collects samples and says how the lap was
  constructor(length, cones, body = BODY) { Object.assign(this, { length, body, cones: cones || [], hit: new Set(), time: 0, sideways: 0, worst: 0, far: 0, sum: 0, laps: [], from: null, last: null, total: 0, angles: 0 }); }
  add(s, d) {
    const dt = this.last ? clamp(s.t - this.last.t, 0, 0.2) : 0; if (this.last) { let ds = d.s - this.last.s; if (ds < -this.length / 2) ds += this.length; if (ds > this.length / 2) ds -= this.length; this.total += ds; } else this.total = d.s > this.length / 2 ? d.s - this.length : d.s;
    this.last = { t: s.t, s: d.s }; const n = Math.floor(this.total / this.length); if (this.total >= 0 && this.from === null) this.from = s.t; if (this.from === null) return; if (n > this.laps.length) { this.laps.push(s.t - this.from); this.from = s.t; }
    this.time += dt; this.sum += dt * Math.abs(d.off); if (Math.abs(d.slide) > 15 * RAD && s.speed > 6) { this.sideways += dt; this.angles += dt * Math.abs(d.slide); } if (Math.abs(d.off) > Math.abs(this.far)) { this.far = d.off; this.where = d.s; }
    const h = s.heading + Math.PI, sn = Math.sin(h), cs = Math.cos(h); this.cones.forEach(([x, z], i) => { const a = x - s.x, b = z - s.z; if (Math.abs(a) > 3 || Math.abs(b) > 3) return; if (Math.abs(a * sn + b * cs) < this.body[0] + CONE && Math.abs(a * cs - b * sn) < this.body[1] + CONE) this.hit.add(i); });
  }
  get done() { return this.laps.length; }
  result() { return { laps: this.laps.map(t => +t.toFixed(2)), cones: this.hit.size, sideways: +(100 * this.sideways / Math.max(this.time, 0.01)).toFixed(0), meanAngle: +(this.angles / Math.max(this.sideways, 0.01) * DEG).toFixed(0), farthest: +this.far.toFixed(1), farthestAt: Math.round(this.where || 0), meanOff: +(this.sum / Math.max(this.time, 0.01)).toFixed(2) }; }
}
function conesOf(name) { // the cones of the built map, or of the map file when it is not built
  const M = require('./map-build.js'), { map, donor } = M.readMap(name); return require('./map-layout.js').lay(map, donor, 'C').cones.map(c => [c.at[0], c.at[2]]);
}
function carFacts(id, name) { // numbers of our own cars for the steering formula; any other car gets ordinary ones
  try { const { facts } = require('./map-car.js'), specs = fs.readdirSync(path.join(MOD, 'cars')).filter(f => f.endsWith('.json')), hit = id && id !== 'auto' ? specs.find(f => f.toLowerCase().includes(id.toLowerCase())) : specs.find(f => JSON.parse(fs.readFileSync(path.join(MOD, 'cars', f), 'utf8')).vehicleName === name); if (!hit) return {}; const f = facts(hit.replace('.json', '')); const { FITS, FIT } = require('./map-car.js'), key = Object.keys(FITS).find(k => hit.toLowerCase().includes(k.toLowerCase())); return { facts: f, fit: FITS[key] || FIT, id: f.id, wb: f.wb, front: 1 - f.rear, lock: f.lock, atMax: f.atMax, v0: f.v0, R: f.R }; } catch { return {}; }
}

// ---------- without the game ----------
// One simulated run. The data reach the driver late, the keys work late, there is noise, and the tyres may have another grip than he thinks.
function simulate(line, cones, { car = 'F40', style = 'drift', laps = 1, seed = 1, grip = 1, speed = 1, noise = 1, late = 0.035, tune, trace, fit, simple } = {}) {
  const { GameCar, facts, FITS, FIT, GAME } = require('./map-car.js'), { wanted } = require('./test-driver.js'), f = facts(car); let q = seed * 7919 + 13; const rnd = () => { q = (q * 1103515245 + 12345) % 2147483648; return q / 2147483648 - 0.5; }, bell = () => (rnd() + rnd() + rnd()) * 1.2;
  const sim = new GameCar(f, fit || GAME[car] || FITS[car] || FIT, { grip, seed }), driver = new Driver(line, { style, speed, tune, simple, car: carFacts(car) }), lap = new Lap(line.length, cones, sizeOf(car)), p0 = line.points[0], back = 8; sim.put({ x: p0.x - Math.sin(p0.h) * back, z: p0.z - Math.cos(p0.h) * back, heading: wrap(p0.h - Math.PI) });
  const dt = 1 / 100, seen = [], keysLate = []; let keys = {}, touched = new Set();
  for (let i = 0; i < 100 * (100 + 90 * (laps - 1)); i++) {
    const s = sim.sample(); seen.push(s); const o = seen[Math.max(0, seen.length - 1 - Math.round(late * 60))], n = noise, m = { ...o, x: o.x + 0.05 * n * bell(), z: o.z + 0.05 * n * bell(), yawRate: o.yawRate + 0.03 * n * bell(), vx: o.vx + 0.08 * n * bell(), vz: o.vz + 0.08 * n * bell(), heading: o.heading + 0.004 * n * bell(), steer: o.steer + 0.01 * n * bell() }; m.speed = Math.hypot(m.vx, m.vz);
    const c = lap.done >= laps ? { brake: 1, steer: 0 } : driver.decide(m, dt); keysLate.push(wanted(c, m, NEAR)); keys = keysLate[Math.max(0, keysLate.length - 1 - Math.round(late * 40))]; sim.step(dt, keys);
    if (noise && rnd() > 0.485) { sim.r += 0.03 * noise * bell(); } const track = new Track(line); track.i = driver.track.i; const h = track.find(s.x, s.z); if (lap.done < laps) lap.add(s, { ...h, slide: Math.atan2(s.vx, -s.vz) });
    if (lap.hit.size > touched.size) { sim.u *= 0.985; sim.r += 0.15 * bell(); touched = new Set(lap.hit); } // a cone of 10 kg slows the car a little and turns it a bit
    if (trace) trace(s, driver, c, h, keys, sim); if (lap.done >= laps && s.speed < 0.6) break;
  }
  return { ...lap.result(), finished: lap.done >= laps, spins: driver.spins || 0, hit: [...lap.hit] };
}
function simMain(o) {
  const line = loadLine(o.map), cones = conesOf(o.map), n = o.sim, cars = o.car === 'auto' ? ['F40', 'RX7', 'BMW'] : o.car.split(',');
  for (const car of cars) { const all = []; for (let i = 1; i <= n; i++) all.push(simulate(line, cones, { car, style: o.style, laps: o.laps, seed: i, grip: o.grip * (1 + 0.04 * Math.sin(i * 1.7)), speed: o.speed, simple: !!o.simple, tune: o.tune ? { cost: weights(o.tune) } : undefined })); const ok = all.filter(r => r.finished), mean = f => ok.reduce((s, r) => s + f(r), 0) / (ok.length || 1);
    console.log(`${car} ${o.style}, grip x ${o.grip}: ${ok.length} of ${n} finished. Lap ${mean(r => r.laps[0]).toFixed(1)} s (${Math.min(...ok.map(r => r.laps[0])).toFixed(1)} to ${Math.max(...ok.map(r => r.laps[0])).toFixed(1)}), cones ${mean(r => r.cones).toFixed(2)} a lap (most ${Math.max(...all.map(r => r.cones))}, none in ${ok.filter(r => !r.cones).length}), turned round ${all.filter(r => r.spins).length} times, sideways ${mean(r => r.sideways).toFixed(0)} %, slide ${mean(r => r.meanAngle).toFixed(0)} degrees, off the line ${mean(r => r.meanOff).toFixed(1)} m, at most ${Math.max(...ok.map(r => Math.abs(r.farthest))).toFixed(1)}`); if (ok.length < n) process.exitCode = 1; }
}

// ---------- in the game ----------
const NEAR = 0.045; // the keys stop this close to the wanted steering position
// Drives until the laps are done. io: next() gives a sample, keys(c, s) works the keys, check() throws when it has to stop. Fills run as it goes, so nothing is lost when it is cut off.
async function play(io, line, cones, o, run) {
  const driver = run.driver = new Driver(line, { style: o.style, speed: o.speed, car: o.facts || {}, simple: !!o.simple, tune: o.tune ? { cost: weights(o.tune) } : {} }), lap = run.lap = new Lap(line.length, cones, sizeOf(o.facts?.id)), all = run.all; let s = await io.next(), last, moved, mark; if (!s) throw new Error('the game gives no data');
  const at = driver.track.find(s.x, s.z, true); if (Math.abs(at.off) > 25) throw new Error(`the car is ${Math.abs(at.off).toFixed(0)} m away from the course: is this ${o.map}?`); if (Math.abs(wrap(s.heading + Math.PI - driver.track.point(at.s).h)) > 1.2) throw new Error('the car does not point along the course: restart the session');
  last = s.t; moved = s.t; mark = { x: s.x, z: s.z }; const begin = s.t, limit = 120 + 100 * (o.laps - 1); let steer = 0;
  while (true) {
    s = await io.next(); if (!s) throw new Error('the game gives no data'); io.check(s); const dt = clamp(s.t - last, 0.001, 0.05); last = s.t;
    const c = lap.done >= o.laps ? { brake: 1, steer } : driver.decide(s, dt), h = driver.track.find(s.x, s.z), slide = s.speed > 2 ? Math.atan2(s.vx, -s.vz) : 0; if (lap.done < o.laps) lap.add(s, { ...h, slide }); else if (!run.done) { run.done = true; io.say?.('Lap done, stopping.'); }
    all.push({ ...s, lineS: h.s, off: h.off, want: (driver.want || 0) * DEG }); io.keys(c, s);
    if (Math.hypot(s.x - mark.x, s.z - mark.z) > 3) { mark = { x: s.x, z: s.z }; moved = s.t; } if (run.done && s.speed < 0.6) return;
    if (!run.done && s.t - moved > 12) throw new Error('the car has not moved for 12 seconds'); if (s.t - begin > limit) throw new Error(`not finished after ${limit} seconds`);
  }
}
function tell(run, o) { // the result in plain words
  const r = run.lap.result(), n = run.driver.spins || 0; if (r.laps.length) console.log(`Lap time ${r.laps.map(t => t.toFixed(2) + ' s').join(', ')}`); else console.log('No full lap.');
  console.log(`Cones probably touched ${r.cones}${r.cones ? ' at ' + [...run.lap.hit].slice(0, 8).map(i => run.lap.cones[i].map(v => v.toFixed(0)).join('/')).join(', ') : ''} (worked out from the place of the car; the game does not tell)`);
  console.log(`Sideways ${r.sideways} % of the lap${r.sideways ? `, ${r.meanAngle} degrees in the mean` : ''}. Off the line ${r.meanOff} m in the mean, at most ${Math.abs(r.farthest)} m ${r.farthest > 0 ? 'right' : 'left'} of it at metre ${r.farthestAt}. Turned round or stuck: ${n}`); return { ...r, spins: n, finished: r.laps.length >= o.laps };
}
function save(run, o, about) {
  const T = require('./telemetry.js'), { COLUMNS, cell } = T; if (!run.all.length) return null; fs.mkdirSync(o.out || T.RUNS, { recursive: true }); const base = path.join(o.out || T.RUNS, `${T.stamp(new Date())}-${T.tidy(String(o.label))}`), extra = ['lineS', 'off', 'want'];
  fs.writeFileSync(base + '.csv', ['t,' + COLUMNS.map(c => c[0]).join(',') + ',' + extra.join(','), ...run.all.map(s => [cell(s.t - run.all[0].t), ...COLUMNS.map(c => cell(s[c[0]] ?? 0)), ...extra.map(k => cell(s[k]))].join(','))].join('\n') + '\n');
  fs.writeFileSync(base + '.json', JSON.stringify(about, null, 2)); console.log(`Saved ${path.relative(process.cwd(), base)}.csv`); return base + '.csv';
}
const OPTIONS = { laps: v => Number.isInteger(v) && v > 0 && v < 100, style: v => ['drift', 'clean'].includes(v), car: v => /^[\w-]+(,[\w-]+)*$/.test(v), speed: v => v >= 0.4 && v <= 1.2, countdown: v => v >= 0 && v <= 60, map: v => /^\w+$/.test(v), label: v => v !== undefined, sim: v => Number.isInteger(v) && v > 0, grip: v => v >= 0.5 && v <= 1.5, simple: v => v === 0 || v === 1, restart: v => v === 0 || v === 1, tune: v => { try { return !!weights(v); } catch { return false; } } };
// "off=0.7,edge=9" changes numbers of COST for one run
const weights = v => Object.fromEntries(String(v).split(',').map(x => { const [k, n] = x.split('='); if (!(k in COST) || !(+n >= 0) || n === '') throw new Error('unknown ' + x); return [k, +n]; }));
function options(a) {
  const o = { laps: 1, style: 'drift', car: 'auto', speed: 1, countdown: 5, map: 'Drift_Yard', label: 'lap', grip: 1, simple: 0, restart: 1 };
  for (let i = 0; i < a.length; i += 2) { const k = a[i].replace(/^--/, ''), v = a[i + 1]; o[k] = v === undefined || v === '' || isNaN(v) ? v : +v; if (!a[i].startsWith('--') || !OPTIONS[k] || !OPTIONS[k](['car', 'map', 'label'].includes(k) && v !== undefined ? (o[k] = String(v)) : o[k])) throw new Error(`${a[i]} ${v ?? ''}: options are --laps 1 --style drift|clean --car auto --speed 0.4 to 1.2 --countdown 5 --map Drift_Yard --label lap --restart 0|1 --simple 0|1 --tune off=0.7,edge=9 (names in COST), and without the game --sim 50 --grip 0.8`); } return o;
}
async function main() {
  const o = options(process.argv.slice(2)); if (o.sim) return simMain(o);
  const D = require('./test-driver.js'), T = require('./telemetry.js'), line = loadLine(o.map), cones = conesOf(o.map); D.guard(); D.open(); const car = new D.Car(), run = { all: [] };
  car.state(); const name = T.text(car.buf, 'mCarName'), place = T.text(car.buf, 'mTrackLocation'), home = JSON.parse(fs.readFileSync(path.join(MOD, `maps/${o.map}.json`), 'utf8')).trd.Track_Location;
  if (place !== home) throw new Error(`the game is on "${place || 'no track'}", this lap is for "${home}". Nothing was pressed`); // before the countdown, so that no other session is disturbed
  o.facts = carFacts(o.car, name); console.log(`${name || 'car without a name'} on ${place || 'a track without a name'}: ${o.style}, ${o.laps} lap${o.laps > 1 ? 's' : ''}, about ${((o.style === 'drift' ? line.time / PACE : line.cleanTime) / o.speed).toFixed(0)} s each. ${o.facts.facts ? 'Numbers of ' + o.facts.id : 'No numbers for this car: the simple driver takes over. Name one with --car'}`);
  for (let i = Math.ceil(o.countdown); i > 0; i--) { console.log(`Start in ${i}, bring the game to the front`); await D.sleep(1000); if (D.stopped()) throw new Error('Ctrl+C'); }
  if (!D.inFront()) throw new Error('the game is not in front'); const about = { car: name, track: place, options: { ...o, facts: undefined }, line: line.name, started: new Date().toISOString() };
  const io = { next: () => car.next(), keys: (c, s) => D.apply(c, s, NEAR), say: console.log, check: s => { if (D.stopped()) throw new Error('Ctrl+C'); if (s.state !== D.DRIVING) throw new Error('left the track: ' + T.GAME_STATE[s.state]); if (!D.inFront()) throw new Error('the game is not in front, stopped'); } };
  try { if (o.restart) await D.restart(car); else if (car.state() !== D.DRIVING) throw new Error('no car on the track'); await play(io, line, cones, o, run); } catch (e) { about.stopped = e.message; throw e; } finally { D.releaseAll(); if (run.lap) about.result = tell(run, o); save(run, o, about); }
}
module.exports = { Driver, Track, Lap, sizeOf, TUNE, COST, NEAR, loadLine, conesOf, simulate, carFacts, play, tell, save, options };
if (require.main === module) main().catch(e => { try { require('./test-driver.js').releaseAll(); } catch {} console.log('Stopped: ' + e.message); process.exitCode = 1; });
