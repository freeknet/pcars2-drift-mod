# F40 drift handling

Spec: `cars/Drift_F40.json`, donor `Ferrari_F40_LM`. The car drives in the game (`docs/game-results.md`). The pad tuning of 27 December 2026 is marked "new" below. It has been driven by a script on keys, see "Measured". A person on a pad or wheel has not driven it for long yet. The other numbers come from the stock files, the game program and a small drift model.

## Result

- The stock F40 LM cannot drift: 20 degrees of steering lock, and a 40 degree slide at 90 km/h needs about 34.
- **Steering lock and steering speed do most of the work.** In the model they take the largest catchable kick at a 25 degree slide from 2 to 54 deg/s. The factory cars reach 36 (Mustang RTR FD) and 64 (Radbul).
- Weight and yaw inertia matter less than expected. They mainly help if the tyres turn out grippier than assumed.
- **On a pad, traction control, handbrake and Speed Sensitivity mattered more than all of the above.** What the game does there and what was changed: `docs/handling.md`, section 3.
- In the pad model the new values widen the throttle range that holds a 30 degree slide from 34-48 to 32-73 percent (second gear, 60 km/h) and from 45-50 to 39-76 percent (third, 80 km/h). The largest swing he can catch grows from 60 to 80 and from 40 to 70 degrees per second.
- The F40 should land between the two factory drift cars. It will still rotate faster than them: 45 deg/s2 per 1 kN of front force, against 38 and 36 (stock F40 LM: 60).

## Measured in the game

27 December 2026, Drift Lot if nothing else is said, with the tuning on this page. The test driver worked the keys (`docs/testing.md`).

| Test | Result |
|---|---|
| From standstill | 60 km/h in 2.84 s, 60 mph in 4.29 s |
| Handbrake and full steering at 70 km/h | rear wheels stand still after 0.26 to 0.29 s, 30 degrees after 0.70 s, 60 degrees after 0.99 s. In the evening on Drift Yard 0.19, 0.70 and 0.97 s |
| Full throttle and full steering at 70 km/h, no handbrake | 15 degrees after 0.57 s, 45 degrees after 1.09 s. From 55 degrees on, at 80 km/h, traction control still cut the throttle, because this car had the old fall-off speed of 45 |
| The same in the evening on Drift Yard, fall-off speed 56 | 15 degrees after 0.90 s, 45 degrees after 1.79 s. The throttle stayed fully open to the end, 70 degrees of slide. It came round later most likely because the script no longer starts with spinning wheels (`docs/game-results.md`) |
| Share of the steering lock on keys | 0.36 at 72 km/h, 0.40 at 63 km/h, as calculated |
| Holding a slide | 4.75 s without a break in both runs, steady at about 20 degrees. After the change to second gear, at 80 km/h, it grew to 27 degrees, the script lifted and the car went straight. Then it hit the wall behind the grandstand of Drift Lot, in both runs. The spins after that do not count. In the evening on Drift Yard 4.6 s, ended by the script lifting at 80 km/h |
| Steering near full lock | clean, no jump there. The gain is 1.6 (`docs/handling.md`, "The steering dead point") |

So the F40 lets go easily now. It asks for a careful foot when it changes from first to second in a slide.

## What was changed and why

| Item | Stock F40 LM | Drift F40 | Reason |
|---|---|---|---|
| Steering lock | 20 | 57 | Room to catch slides. Limited by the body kit, see below |
| Steer ratio | 11.5 | 7.75 | For a steering wheel: 442 degrees each way, just inside a 900 degree wheel (8 needed 456). The front wheels move 48 percent faster |
| Steering points | stock | rack 40 mm forward, tie rod ends 10 mm outward | Stock points turn the inner wheel 12 degrees more than the outer at this lock; now 5. Toe change over bumps gets smaller too. It also keeps the front wheels farther from the steering dead point |
| Steering start speed (new) | 6.6 | 5.5 m/s | A pad reaches 38 percent of the lock at 70 km/h, it was 20 with 2.5 |
| Traction control (new) | on | off by default | The left end of the garage slider brings it back |
| Rear weight | 60 % | 56 % | Matches the tyre widths: 7.6 kN per metre of tyre width at both ends (stock 7.5 front, 9.3 rear) |
| Yaw inertia | 1400 | 1750 | The same push gives 20 percent less rotation |
| Rear axle | clutch diff | locked | Same method as the stock Falcon V8. The default setups of both factory drift cars also lock it |
| Handbrake (new) | none | 1.7, slider 1.2 to 2.2 | 5780 Nm per rear wheel in both garage setups, it was 2890. That beats the tyres and the engine in third gear, so it also locks with the throttle held |
| Final drive | 3.87 | 4.61 | Third gear ends at 184 km/h (was 218) |
| Power | 695 hp (menu 715) | the same | Third-gear push per rear weight is then 2.06, the Mustang RTR FD has 2.15 |
| Turbo inertia | 12000 | 6000 | Half the lag, same full boost. Lowest stock value is 5000 |
| Boost (new) | full at 4500 rpm | full at 4000 rpm | Same peak and same 695 hp. Third gear can spin the wheels from about 60 km/h instead of 70 |
| Rear springs, bar (bar new) | 100 / 50 kN/m | 60 / 32 kN/m | 2.2 Hz rear, 2.8 Hz front. 63 percent of the roll stiffness is at the front (stock 53). The bar was 20: a little stiffer lets the rear go sooner |
| Rear dampers | 6000 / 10000 | 4500 / 7000 | Keeps the damping ratio at 0.5 / 0.8 with the softer springs |
| Front springs | 150 kN/m | 130 kN/m | Same reason, smaller step |
| Rear camber, toe (toe new) | -1.9, 0 | -1.0, 0 | Flat contact for the 420 mm tyre. Toe-in was 0.2 and pulled the car straight |
| Caster | 5.2 | 7.0 | More self-steering into the slide (Mustang RTR FD: 12.2) |
| Tyre | racing slick of the 300ZX | drift tyre of the Radbul | See below |
| Fuel | 95 l | 41 l in the file | Less weight. **The range now ends lower, so file and both garage setups give about 40 l** (changed 22:30) |
| Gearbox group | `RWD_FORMULA_HEWLAND` | `RWD_MODERN_SEQUENTIAL_HIGHPOWER` | Used by both factory drift cars. Clutch 1500 Nm in that group's file, engine about 801 Nm. `tune.js` shows the value that is built into the car |

**Default setups.** The builder copies the donor's setup file, and that stores settings as percentages. So I moved the ranges and kept the donor's positions. File and both default setups then agree, caster included. The exceptions are rear brake balance (34 or 36 percent), fuel (41 and 95 l) and front tyre pressure (161 and 162 kPa). This relies on the reading of that file in `docs/handling.md`.

## Power, checked again

An earlier note gave 826 Nm, and the engine formula seemed to give 931. The formula was missing two things (`docs/handling.md`, section 4):

- Both garage setups of the F40 LM run 75 percent boost. 931 Nm is full boost.
- The air intake costs a little, less than 1 percent here.

Correct figures: **801 Nm at 4500 rpm, 695 hp at 7500 rpm**. The menu says 826 and 715, 3 percent more. The model results below used 826, which changes nothing that matters.

| | 2nd | 3rd | 4th |
|---|---|---|---|
| Drift F40, push / tyre grip | 1.44 | 1.03 | 0.81 |
| Mustang RTR FD | 1.40 | 1.08 | 0.84 |

**No change to the spec is needed.** The power is where it was meant to be. Two things to know:

- Setting boost to 100 percent in the garage gives about 930 Nm and 810 hp. Leave it at 75 until the car feels right.
- Below about 60 km/h in second the slide needs a steady foot, because the turbo pushes harder as the revs rise. In the pad model the usable throttle at 50 km/h is 37 to 49 percent. If that annoys you, use first gear, or try slightly shorter gears: `node tools/tune.js f40 set gearing 173`.

## Tyres: what cannot be tuned

- The game finds its real tyre model by the name of the tyre file. A renamed tyre file would match nothing, so `tyre` stays empty and the file is shared with the Radbul.
- The slip curve in the tyre file is identical in the F40, F40 LM and both drift cars, and other modders report that the game ignores it. A softer breakaway can therefore only come from **choosing a compound in the setup menu**.
- The default is the donor's **hard** compound: the game shows "(Hard) Nitto NT555" (27 December 2026). The factory cars use medium. Try medium if the car grips and snaps.
- The Mustang's tyre was rejected: its file narrows the front tyre to 175 mm on a 308 mm wheel, the largest mismatch of all stock cars. A mid-engined car needs its front grip.

## Steering lock and the body kit

At 57 degrees the inner wheel stands at 59.6 and the outer at 54.4. The kit allows 60. **Do not raise the lock** without more room in the front arches. With the stock tie rods the limit would be 54.

`build-cars.js` moves the wheels and their suspension bodies out to the kit position from `wheels`. That raises the scrub radius from 27 to 107 mm (Radbul 87). Expect heavier steering and more kick over kerbs.

## Model results

These are older numbers, for a steering wheel and the first tuning. For a pad and today's values see `docs/handling.md`, sections 3 and 6.

90 km/h, third gear. The tyre in the model is a stand-in and the same for all cars, so compare the columns and ignore the absolute values.

| | F40 LM | RTR FD | Radbul | Drift F40 |
|---|---|---|---|---|
| Steering left at a 40 degree slide | none | 36 | 30 | 22 |
| Engine speed at a 40 degree slide | 4593 | 5653 | 6489 | 5478 |
| Largest kick caught at 25 degrees, deg/s | 2 | 36 | 64 | 54 |
| Largest kick caught at 40 degrees, deg/s | no drift | 38 | 52 | 40 |

One change after the other, largest kick caught at 25 / 33 / 40 / 50 degrees:

| | 25 | 33 | 40 | 50 |
|---|---|---|---|---|
| Stock | 2 | - | - | - |
| Lock 57 | 28 | 26 | 34 | 22 |
| Ratio 8 | 54 | 48 | 42 | 24 |
| Yaw inertia 1750 | 54 | 48 | 40 | 24 |
| Weight and gearing | 54 | 48 | 40 | 24 |

I repeated this with 25 percent more grip, with a sharper drop after the peak and with none. The F40 stayed between the factory cars or level with one of them each time. With 25 percent more grip, the yaw inertia step alone raised the first column from 30 to 54.

Not in the model: turbo lag, tyre heat, lifting off the throttle, aerodynamics.

## Only the game can settle

Settled in the game: the inner front wheel reaches 59.6 degrees, so "lock 57" is the average of both wheels. In a handbrake turn the tyres grip with about 1.2 to 1.25.

Still open:

1. The open points in `docs/handling.md`, section 9: feel for a person, higher speeds, engine figures.
2. Grip of the 420 mm rear tyre under power. This decides whether the power is right.
3. Whether lifting off mid-drift snaps the car round. This is the typical mid-engine fault.

## Tuning by symptom

Use `node tools/tune.js f40 "<symptom>"`, for example `"spins on lift-off"`. It knows the 57 degree limit of the body kit. The one-page guide is `docs/tuning.md`. One change per run, recorded with the telemetry tool.

Only by hand, because they belong to this car alone:

| Symptom | Change in `cars/Drift_F40.json` |
|---|---|
| Jumps, shakes or stops dead at full lock (not seen so far) | Run `node tools/steering.js f40` first. The gain must stay under 3. If the number is fine and it still shakes, put the caster back to 5.2 |
| Grips and then snaps | No change here. Choose the medium compound in the garage |

## Script

Save as `maths.js`, run it from `_DriftMod` with `node maths.js`. It only reads.

```js
// F40 drift maths. node maths.js  (reads the stock files and cars/Drift_F40.json, writes nothing)
'use strict';
const fs = require('fs'), ROOT = process.cwd().replace(/\\/g, '/') + '/';
const shcb = require(ROOT + 'tools/shcb.js'), vdfm = require(ROOT + 'tools/vdfm.js'), G = 9.81, RAD = Math.PI / 180;
const MENU = ROOT + 'extracted/PHYSICSMENU/vehicles/physics/', PERS = ROOT + 'extracted/PHYSICSPERSISTENT/vehicles/physics/';
const spec = JSON.parse(fs.readFileSync(ROOT + 'cars/Drift_F40.json', 'utf8'));
const flat = file => { const o = {}; let sec = ''; for (const it of shcb.parse(fs.readFileSync(file)).items) { if (it.kind === 3) { sec = shcb.label(it.h); o[sec] ??= {}; } else for (const f of it.fields || []) (o[sec] ??= {})[shcb.label(f.h)] ??= f.v ?? 0; } return o; };
const rows = (file, sec, name) => { const r = []; let s = ''; for (const it of shcb.parse(fs.readFileSync(file)).items) { if (it.kind === 3) s = shcb.label(it.h); else for (const f of it.fields || []) if (s === sec && shcb.label(f.h).toLowerCase() === name) r.push(f.v); } return r; };
// Real torque peak: the statistics file shown in the menu (pound-feet). It includes turbo boost, the engine file does not.
const menuNm = n => fs.readFileSync(PERS + 'statistics/' + n + '.mrdf').readFloatLE(0x44) * 1.3558;

function car(n, s) {
  const c = flat(MENU + 'chassis/' + n + '.cdfbin'), w = vdfm.parse(fs.readFileSync(PERS + 'vehicles/' + n + '.vdfm')).data, q = o => w.readFloatLE(o - 0x30), gb = MENU + 'gearbox/' + n + '.gdfbin';
  let bevel = rows(gb, '[FINAL_DRIVE]', 'bevel')[0] || [1, 1];
  if (s) { for (const S in s.chassis) Object.assign(c[S], s.chassis[S]); bevel = s.gearbox?.['[FINAL_DRIVE]']?.bevel || bevel; }
  const at = (S, p) => c[S][p + 'Range'][0] + c[S][p + 'Range'][1] * c[S][p + 'Setting'], g = c['[GENERAL]'], d = c['[driveline]'], F = '[FrontLeft]', R = '[RearLeft]';
  const down = r => r.map(x => x[1] / x[0]).sort((x, y) => y - x), ratios = down(rows(gb, '[GEAR_RATIOS]', 'ratio')), fin = down(rows(gb, '[FINAL_DRIVE]', 'ratio'))[d.FinalDriveSetting] || 1;
  const rear = at('[GENERAL]', 'CGRear'), wb = 2 * Math.abs(q(0x90)), W = s ? s.wheels : { front: { centreX: q(0x88), width: q(0xB8), radius: q(0xBC) / 2 }, rear: { centreX: q(0xA0), width: q(0xC8), radius: q(0xCC) / 2 } };
  return { m: g.Mass, Iz: g.inertia[1], rear, L: wb, a: rear * wb, b: (1 - rear) * wb, W, lock: c['[CONTROLS]'].SteerLockRange[0], ratio: at('[CONTROLS]', 'SteerRatio'), hb: c['[CONTROLS]'].HandbrakePressRange[0] + c['[CONTROLS]'].HandbrakePressRange[1] * c['[CONTROLS]'].HandbrakePressSetting,
    btR: c[R].BrakeTorque, gears: Array.from({ length: d.ForwardGears }, (_, i) => ratios[d['Gear' + (i + 1) + 'Setting']]), fd: bevel[1] / bevel[0] * fin, Nm: menuNm(n) * (s?.torqueScale || 1), rev: flat(MENU + 'engines/' + n + '.edfbin')[''].RevLimitRange[0],
    kF: at(F, 'Spring') * c[F].SpringMult, kR: at(R, 'Spring') * c[R].SpringMult, arbF: at('[Suspension]', 'FrontAntiSway'), arbR: at('[Suspension]', 'RearAntiSway'),
    dF: [at(F, 'SlowBump') * c[F].DamperMult, at(F, 'SlowRebound') * c[F].DamperMult], dR: [at(R, 'SlowBump') * c[R].DamperMult, at(R, 'SlowRebound') * c[R].DamperMult] };
}

// Drift model: single track, 4 states (forward speed, side speed, yaw rate, rear wheel speed), grip depends on total slip.
// The tyre is a stand-in (peak 1.35 at slip 0.14, 10 percent less when sliding), the same for every car, so only the cars are compared.
const MU = 1.35, mu = s => MU * (0.9 + 0.1 * Math.exp(-3 * Math.max(0, s - 0.14))) * Math.tanh(2.6 * s / 0.14 * 0.8);
function forces(c, x, steer) { const [u, v, r, w] = x, Rw = c.W.rear.radius, Ff = c.m * G * (1 - c.rear), Fr = c.m * G * c.rear;
  const vf = v + c.a * r, cs = Math.cos(steer), sn = Math.sin(steer), ul = u * cs + vf * sn, vl = -u * sn + vf * cs, sf = vl / Math.max(1, Math.abs(ul)), yf = -mu(Math.abs(sf)) * Ff * Math.sign(sf);
  const vr = v - c.b * r, ws = w * Rw, sx = (ws - u) / ws, sy = vr / ws, s = Math.hypot(sx, sy), k = mu(s) * Fr / s; return { fx: -yf * sn, fy: yf * cs, rx: k * sx, ry: -k * sy }; }
function deriv(c, x, steer, T) { const [u, v, r, w] = x, f = forces(c, x, steer), J = 3.7 + 0.36 * (c.gears[2] * c.fd) ** 2, w0 = T.w0; // engine torque falls gently with speed
  return [(f.fx + f.rx) / c.m + v * r, (f.fy + f.ry) / c.m - u * r, (c.a * f.fy - c.b * f.ry) / c.Iz, (T.t * (1 - 0.4 * (w - w0) / w0) - f.rx * c.W.rear.radius) / J]; }
function solve(A, b) { const n = b.length, M = A.map((r, i) => [...r, b[i]]); for (let i = 0; i < n; i++) { let p = i; for (let j = i; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; [M[i], M[p]] = [M[p], M[i]]; for (let j = 0; j < n; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let k = i; k <= n; k++) M[j][k] -= f * M[i][k]; } } return M.map((r, i) => r[n] / r[i]); }
function drift(c, V, beta) { // steady drift, tail out: find steer, yaw rate, wheel speed
  const u = V * Math.cos(beta), v = -V * Math.sin(beta); let y = [-beta * 0.7, 0.45, 1.4 * u / c.W.rear.radius];
  const res = y => { const f = forces(c, [u, v, y[1], y[2]], y[0]); return [(f.fx + f.rx) / c.m + v * y[1], (f.fy + f.ry) / c.m - u * y[1], (c.a * f.fy - c.b * f.ry) / c.Iz]; };
  for (let i = 0; i < 200; i++) { const r = res(y), J = [[], [], []]; for (let k = 0; k < 3; k++) { const h = 1e-5 * (1 + Math.abs(y[k])), z = [...y]; z[k] += h; const q = res(z); for (let j = 0; j < 3; j++) J[j][k] = (q[j] - r[j]) / h; } const d = solve(J, r); y = y.map((t, k) => t - 0.3 * d[k]); }
  if (Math.hypot(...res(y)) > 1e-3) return null; const x = [u, v, y[1], y[2]], f = forces(c, x, y[0]), T = { t: f.rx * c.W.rear.radius, w0: y[2] };
  // growth of a small disturbance with hands and feet held still
  const A = [[], [], [], []]; for (let k = 0; k < 4; k++) { const h = 1e-4 * (1 + Math.abs(x[k])), p = [...x], q = [...x]; p[k] += h; q[k] -= h; const P = deriv(c, p, y[0], T), Q = deriv(c, q, y[0], T); for (let j = 0; j < 4; j++) A[j][k] = (P[j] - Q[j]) / 2 / h; }
  let z = [0.1, 0.3, 0.5, 0.2], g = 0; const dt = 1e-3; for (let i = 0; i < 40000; i++) { z = z.map((t, j) => t + dt * A[j].reduce((s, a, k) => s + a * z[k], 0)); const n = Math.hypot(...z); if (i >= 20000) g += Math.log(n); z = z.map(t => t / n); }
  const growth = g / (20000 * dt); return { x, y: y[0], T, steer: -y[0] / RAD, yaw: y[1], wheel: y[2] * c.W.rear.radius * 3.6, Nm: T.t / (c.gears[2] * c.fd), rpm: y[2] * c.gears[2] * c.fd * 30 / Math.PI, growth, dbl: Math.LN2 / growth }; }
// Catch test: in a steady drift the car gets a sudden kick towards a spin. The driver reacts after 0.2 s, turns the steering wheel
// at up to 700 deg/s and steers against the slide, up to full lock. Result: the largest kick (deg/s of extra rotation) that does not end in a spin.
function catches(c, V, beta) { const e = drift(c, V, beta); if (!e || e.steer > c.lock) return null; const rate = 700 / c.ratio * RAD, lock = c.lock * RAD, dt = 0.002, lag = 100;
  const saved = kick => { let x = [...e.x], steer = e.y; const past = []; x[2] += kick; for (let i = 0; i < 2500; i++) { const slide = Math.atan2(-x[1], x[0]); if (Math.abs(slide) > 1.4 || x[0] < 2) return false;
      past.push(e.y - 1.0 * (slide - beta) - 0.35 * (x[2] - e.x[2])); const want = Math.max(-lock, Math.min(lock, i < lag ? e.y : past[i - lag])); steer += Math.max(-rate * dt, Math.min(rate * dt, want - steer));
      x = deriv(c, x, steer, e.T).map((d, k) => x[k] + d * dt); } return true; };
  let k = 0; while (k < 300 && saved((k + 2) * RAD)) k += 2; return k; }

const f = (x, n = 2) => (+x).toFixed(n), cars = { 'F40 LM stock': car('ferrari_f40_lm'), 'RTR FD': car('ford_mustang_rtr_fd'), Radbul: car('mazda_mx5_radbul'), 'F40 drift': car('ferrari_f40_lm', spec) };
const table = (title, list) => { console.log('\n' + title); const w = Math.max(...list.map(r => r[0].length)); console.log(' '.repeat(w), Object.keys(cars).map(n => n.padStart(13)).join('')); for (const [n, fn] of list) console.log(n.padEnd(w), Object.values(cars).map(c => String(fn(c)).padStart(13)).join('')); };
const loadF = c => c.m * G * (1 - c.rear) / 2, loadR = c => c.m * G * c.rear / 2, sm = (c, p) => p === 'F' ? loadF(c) / G - 45 : loadR(c) / G - 50, zeta = (d, k, m) => d / (2 * Math.sqrt(k * m));
table('Balance and rotation', [['rear weight %', c => f(c.rear * 100, 1)], ['load per tyre width F/R kN/m', c => f(loadF(c) / c.W.front.width / 1e3, 1) + '/' + f(loadR(c) / c.W.rear.width / 1e3, 1)], ['yaw inertia', c => c.Iz], ['inertia / (m a b)', c => f(c.Iz / c.m / c.a / c.b)], ['yaw rate gained per 1 kN on the front, deg/s2', c => f(1000 * c.a / c.Iz / RAD, 1)]]);
for (const b of [25, 40]) { const r = new Map(Object.values(cars).map(c => [c, drift(c, 25, b * RAD)])), g = (k, n) => c => r.get(c) ? f(r.get(c)[k], n) : '-'; table(`Steady drift at 90 km/h, ${b} deg slide, third gear`, [['steer needed deg', g('steer', 1)], ['steer left before lock', c => r.get(c) ? f(c.lock - r.get(c).steer, 1) : '-'], ['wheel speed km/h', g('wheel', 0)], ['engine rpm', g('rpm', 0)], ['torque needed Nm', g('Nm', 0)], ['torque available Nm', c => f(c.Nm, 0)], ['spin doubles every, s', g('dbl', 2)]]); }
table('Steering', [['lock deg', c => c.lock], ['steering wheel each way', c => f(c.lock * c.ratio, 0)], ...[25, 40].map(b => ['largest kick caught at ' + b + ' deg, deg/s', c => catches(c, 25, b * RAD) ?? 'no drift'])]);
table('Drive', [['final drive', c => f(c.fd, 3)], ...[1, 2, 3, 4].map(i => ['gear ' + i + ' km/h at limiter', c => f(c.rev / 60 * 2 * Math.PI * c.W.rear.radius / c.gears[i - 1] / c.fd * 3.6, 0)]), ['third gear push / rear weight', c => f(c.Nm * c.gears[2] * c.fd / c.W.rear.radius / (2 * loadR(c)))], ['handbrake Nm per wheel', c => f(c.hb * c.btR, 0)], ['Nm to lock a rear wheel', c => f(MU * loadR(c) * c.W.rear.radius, 0)]]);
table('Springs', [['wheel rate F/R N/mm', c => f(c.kF / 1e3, 0) + '/' + f(c.kR / 1e3, 0)], ['ride frequency F/R Hz', c => f(Math.sqrt(c.kF / sm(c, 'F')) / 2 / Math.PI) + '/' + f(Math.sqrt(c.kR / sm(c, 'R')) / 2 / Math.PI)], ['front share of roll stiffness', c => f((c.kF + c.arbF) / (c.kF + c.arbF + c.kR + c.arbR))], ['damping F bump/reb', c => c.dF.map(d => f(zeta(d, c.kF, sm(c, 'F')))).join('/')], ['damping R bump/reb', c => c.dR.map(d => f(zeta(d, c.kR, sm(c, 'R')))).join('/')]]);

// What each change adds in the catch test, one on top of the other.
const s0 = cars['F40 LM stock'], end = cars['F40 drift'], steps = [['stock F40 LM', {}], ['+ lock 57', { lock: 57 }], ['+ ratio 8', { ratio: 8 }], ['+ yaw inertia 1750', { Iz: 1750 }], ['+ weight, gearing', end]];
console.log('\nLargest kick caught (deg/s) at 25, 33, 40, 50 deg slide'); let c0 = { ...s0 };
for (const [n, ch] of steps) { c0 = { ...c0, ...ch }; console.log(n.padEnd(20), [25, 33, 40, 50].map(b => String(catches(c0, 25, b * RAD) ?? '-').padStart(5)).join('')); }

// Steering linkage, left side: upper joint, lower joint, tie rod outer and inner end (suspension bars 1, 3 and 5; ".neg" is the wheel end).
const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function linkage(n, s, wheelX, radius) {
  const file = MENU + 'suspension/' + n + '.sdfbin', bars = rows(file, '[BAR]', 'pos').map((p, i) => ({ p, w: rows(file, '[BAR]', 'neg')[i] })), rod = (s && s.suspension['[BAR]#5']) || {};
  const U = bars[0].w, L = bars[2].w, A = rod.nEg || bars[4].w, R = rod.Pos || bars[4].p, ax = sub(U, L), k = ax.map(x => x / Math.hypot(...ax)), rod2 = dot(sub(A, R), sub(A, R));
  const rack = deg => { const t = deg * RAD, v = sub(A, L), x = cross(k, v), P = L.map((l, i) => l + v[i] * Math.cos(t) + x[i] * Math.sin(t) + k[i] * dot(k, v) * (1 - Math.cos(t))); return P[0] - R[0] - Math.sqrt(rod2 - (P[1] - R[1]) ** 2 - (P[2] - R[2]) ** 2); };
  const inner = outer => { let a = 0; while (a < 89 && rack(-a) < -rack(outer)) a += 0.05; return a; }, y = -0.025 - radius; // positive angle = left wheel turned right = outer wheel; y = road height
  let o = 0; while ((o + inner(o)) / 2 < 57) o += 0.05; return { outer: o, inner: inner(o), scrub: 1000 * (wheelX - (L[0] + (L[1] - y) * (L[0] - U[0]) / (U[1] - L[1]))) }; }
const files = ['ferrari_f40_lm', 'ford_mustang_rtr_fd', 'mazda_mx5_radbul', 'ferrari_f40_lm'], links = Object.values(cars).map((c, i) => linkage(files[i], i === 3 && spec, c.W.front.centreX, c.W.front.radius));
console.log('\nFront wheel angles when their mean is 57 deg, and scrub radius'); Object.keys(cars).forEach((n, i) => console.log(n.padEnd(14), 'outer', f(links[i].outer, 1), 'inner', f(links[i].inner, 1), 'scrub', f(links[i].scrub, 0), 'mm'));
```
