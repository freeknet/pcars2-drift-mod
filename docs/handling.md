# Drift handling

The game has not been run. Numbers below are read from the stock files or calculated from them. How the cars feel is untested.

Specs: `cars/*.json`. The F40 has its own page, `docs/f40-handling.md`. To change a car during the test session, see `docs/tuning.md`. Values are quoted with the car's first garage preset applied, because that preset replaces many chassis settings (see "Presets").

## 1. What makes the factory drift cars different

Medians cover the rear-drive cars whose files could be read: 43 road, 95 race. 14 cars could not be read and are left out.

| | Mustang RTR FD | MX-5 Radbul | GT-86 Rocket Bunny Street | road median | race median |
|---|---|---|---|---|---|
| Steering lock, deg | 71 | 65 | 60 | 30 | 21 |
| Steer ratio | 9.5 | 6.5 | 13 | 12.5 | 13 |
| SpeedSensitiveSteeringStartSpeed | 2.4 | 2.5 | 2 | 4.8 | 6.5 |
| SteerLockAtMaxSpeed | -2 | -0.8 | -1.2 | -1 | 0 |
| Rear diff in first preset | locked (spool) | locked (spool) | Torsen + clutch | clutch | clutch |
| Diff preload | not used | not used | 316 | 296 | 336 |
| Third-gear push / rear weight | 2.10 | 3.83 | 1.67 | 1.43 | 1.39 |
| Third-gear top speed, km/h | 216 | 220 | 163 | 172 | 194 |
| Menu torque Nm / power hp | 841 / 900 | 1268 / 1200 | 556 / 525 | 659 / 577 | 569 / 500 |
| Rear brake torque | 3700 | 3700 | 2000 | 2900 | 3000 |
| Handbrake pressure | 0.5 | 2.0 | 1.0 | 0 | 0 |
| Rear camber, deg | -0.5 | -0.5 | -2.0 | -1.8 | -2.2 |
| Caster, deg | 12.2 | 2 | 5.5 | 6 | 6 |
| Anti-roll front / rear, kN/m | 100 / 100 | 108 / 10 | 84 / 30 | 75 / 40 | 100 / 30 |
| Wheel rate front / rear, kN/m | 56 / 67 | 103 / 58 | 68 / 32 | 67 / 68 | 112 / 90 |
| Yaw inertia index (1 = mass at the axles) | 0.81 | 1.10 | 0.70 | 0.73 | 0.78 |
| CG height, m | 0.35 | 0.30 | 0.31 | 0.31 | 0.30 |
| Engine inertia | 0.25 | 0.14 | 0.20 | 0.25 | 0.25 |
| Lift front / rear | -0.03 / -0.08 | -0.12 / 0 | -0.17 / -0.02 | -0.06 / -0.03 | -0.17 / -0.21 |
| YawDampening | 0.01 | 0.01 | 0.01 | 0.01 | 0.01 |
| Tyre file: grip, slide, stiffness (rear) | 2.0, 2.0, 210000 | 2.0, 2.0, 160000 | 2.2, 2.2, 180000 | 2.2, 2.2, 180000 | 2.3, 2.3, 160000 |
| Tyre file: LatPeak, DropoffFunction | 0.14, 0.5 | 0.14, 0.5 | 0.14, 0.5 | 0.14, 0.5 | 0.14, 0.5 |

What is really different, in order of size:
1. About twice the steering lock. Only three stock cars have more than 36 deg.
2. A locked rear axle.
3. Enough push to keep the rear wheels spinning in third.
4. Steering that starts to depend on speed much earlier (2 to 2.5). Only two stock values are lower (1.9).
5. Strong rear brakes with a working handbrake, and almost no rear camber.

What is not different: the tyre file's slip curve. DropoffFunction is 0.5 in all 128 tyre files and LatPeak is 0.14 in 118. Yaw damping is also the ordinary value. LoadSens is (0, 0.65, 13000) in most files, the RTR included.

## 2. Findings that decide how the specs are written

**Presets.** Each car's `.cgp` (in HRDFPERSISTENT.bff) stores named setups as percentages of each Range's count. Matched against 209 cars, most fields agree in 90 to 100 percent of cases. So a changed `...Setting` can be overridden when a clone uses its donor's preset. The specs therefore put the wanted values in the **Range**, and every car was checked three ways: first preset, second preset, plain chassis settings. That the game applies presets this way is inferred from the files.

The handbrake pressure is in the presets too: in 45 of the 48 stock cars that have one, a preset repeats the file's value. The first specs missed this. The GT-86, R34 and BMW would have had 1.0 instead of the 0.75 in the file, and the easy MX-5 2.0. File and presets now agree (easy MX-5: 0.85 and 0.75).

**Tyres.** The player tyre model sits in `tire.bin` and is picked by the tyre file's **name**. A tyre file under a new name matches no model and should fall back to the default tyre. So no spec has a `tyre` section, and clones must keep a stock tyre file name.

*Change to the brief:* the easy car was meant to get a longer slip-curve plateau. With the rule above that is not safe, and the curve probably does not drive the player tyre anyway. It gets a gentler engine instead (section 5).

**Gear tables are sorted**, shortest gear first, whatever the file order. With sorting, calculated top speeds fit the stock figures: Mustang RTR 277 against 264 listed (file order gives 203), KTM 263 against 265, KDR30 281 against 290.

**Drift\* keys.** None of the 938 stock physics files contains any of the 13 `Drift*` keys, neither as fields nor as raw bytes. That includes both factory drift cars, so there are no stock values to copy. The game's chassis reader does ask for all 13 (their hashes are in its code), so adding them is a possible later experiment. Effect and sensible values are unknown.

## 3. How much power an engine really makes

The specs scale the torque table in the engine file. The menu shows another number, from a separate statistics file. For some cars the two disagreed, so I worked out what was missing between them.

**Full-throttle torque = table x `torqueScale` x boost x intake.** Power in hp = Nm x rpm / 7127, highest value below the rev limiter.

| Part | How it is worked out | What was wrong before |
|---|---|---|
| Boost | 1 + (pressure ratio - 1) x 100,000 x `BoostTorque` | Always taken at full boost. The five pressure columns of `RPMBoost` belong to 0, 25, 50, 75 and 100 percent of the boost setting (`WastegatePercentage`), and the first garage setup of 21 stock cars uses less than 100 |
| Intake | 1 - (flow / 35.5) squared. Flow = litres x rpm / (number of intakes x diameter in mm squared), from `EngineSize` and the `Restrictor...` values | Left out. It costs almost nothing on road cars, and about a third of the power on the most restricted race cars |

Checked against the menu figures of the 210 stock cars without an electric motor (`tools/test-tune.js` repeats this):

| | Cars | Torque, middle value of formula / menu | Within 10 % | Power, middle value | Within 10 % |
|---|---|---|---|---|---|
| No turbo | 108 | 1.00 | 98 % | 1.00 | 99 % |
| Turbo | 102 | 1.00 | 81 % | 1.00 | 90 % |

- The number 35.5 is fitted, not read from the program. Fitted on half of the engines without a turbo, it put 96 to 98 percent of the other half within 10 percent for power. Without the intake part it was 78 to 84 percent.
- The 21 cars that run less than full boost come out about 5 percent low, so that part is a little less certain.
- **The stock Radbul is an exception in the menu, not in the formula.** Its torque fits exactly (1268 Nm). Its table keeps pulling up to 9500 rpm, which gives 1420 hp, 18 percent more than the 1200 hp in the menu. In power only three of the 210 cars are more than 15 percent off, in torque nine (the worst by 38 percent).
- So for the first version of the easy MX-5 787 hp was about right (781 with the intake). 660 was only the menu figure times 0.55.
- For the F40, 931 Nm was full boost without the intake. Both of its garage setups run 75 percent, which gives 801 Nm and 695 hp. The menu says 826 and 715.
- The builder scales the menu figure by `torqueScale`. The menu will therefore show about 550 hp for the easy MX-5, which really makes about 380.

## 4. The cars

Push/grip = wheel force at peak torque / rear weight / tyre file grip. With the corrected formula the Mustang RTR FD has 1.40, 1.08 and 0.84 in second, third and fourth, which is the target. Above about 1, a gear should hold wheelspin.

| Spec | Donor | Role | Nm / hp | Push/grip 2nd, 3rd, 4th | km/h at limiter 2nd, 3rd, 4th | Lock, ratio | Front roll share |
|---|---|---|---|---|---|---|---|
| Drift_MX5_Easy | Mazda_MX5_Radbul | easy | 581 / 380 | 1.10, 0.88, 0.74 | 132, 166, 197 | 65, 6.5 | 0.76 |
| Drift_GT86 | Toyota_GT86_RB_Road | Japanese coupe | 751 / 714 | 1.45, 1.02, 0.80 | 115, 163, 207 | 60, 8 | 0.71 |
| Drift_R34 | Nissan_Skyline_R34_SMSR | Japanese, converted from 4WD | 858 / 703 | 1.48, 1.15, 0.90 | 118, 151, 193 | 60, 7.5 | 0.67 |
| Drift_BMW_1M | BMW_1M_SW | European | 901 / 644 | 1.47, 0.98, 0.75 | 100, 150, 196 | 60, 7.5 | 0.63 |
| Drift_Escort | Ford_Escort_Mk1 | old and light | 356 / 283 | 1.44, 1.03, 0.73 | 102, 143, 200 | 60, 8.5 | 0.62 |
| Drift_Mustang66 | Ford_Mustang_Fastback66 | big V8 | 730 / 459 | 1.47, 1.04, 0.76 | 116, 165, 224 | 60, 9 | 0.73 |
| Drift_F40 | Ferrari_F40_LM | widebody F40 | 801 / 695 | 1.44, 1.03, 0.81 | 132, 184, 235 | 57, 8 | 0.67 |

With the corrected figures only the easy MX-5 was outside its role, and it was changed. The others moved by 1 to 2 percent and keep their specs. The R34 pushes hardest in third.

All seven donors are present in Pakfiles/Vehicles and have no DLC ID. Factory front roll share runs from 0.48 to 0.76.

Same choices on several cars:
- **Lock 60, -1.2, start speed 2.4** (all but the easy car): the stock Rocket Bunny GT-86 steering. That car uses the plain GT-86 suspension file, so lock needs no suspension change.
- **Ratio range 6 to 10**: 60 deg x 7.5 is 450 deg each way, a 900 deg wheel.
- **Spool range (1,1,1), other diff types off**: the stock Falcon V8 Supercar's way to a permanently locked axle. It holds in every preset.
- **Handbrake 1.0, rear BrakeTorque 3700** (GT-86, BMW; R34 with its own 3500): 1.4 to 1.75 times what locks a rear wheel at rest load. All seven cars lie between 1.2 and 1.75. The factory drift cars have 0.8 (RTR FD) and 3.6 (Radbul).
- **TCstandard and SCstandard 0**: as on both factory drift cars.
- **Sequential shift timings and the HIGHPOWER driveline group** (GT-86, R34, BMW): Radbul values and the group both factory drift cars use; its clutch holds 1500 Nm.
- **ClutchTorque** 1.4 to 1.6 times engine torque, so it does not slip.

Per car:
- **Drift_MX5_Easy.** See the next section.
- **Drift_GT86.** Torque x1.35: reaches the target push. Yaw inertia 1810: the plain GT-86 value. Rear camber about -0.8, toe-in 0.1: flatter contact patch.
- **Drift_R34.** Mass 1455 and 45 percent rear: estimate, 60 kg of front drive removed. Softer springs, dampers scaled to match, front bar stiffer: into the factory range. Tyre from BMW_1M_SW: the choice the stock Rocket Bunny GT-86 makes. Caster about 6.7: more self-steer.
- **Drift_BMW_1M.** Torque x1.4 and bevel 5:6: third gear reaches the target at 150 km/h. Yaw inertia 2150: slower rotation for a short car. Rear camber about -0.8. The donor's handbrake pressure is 0, so it needs its own range.
- **Drift_Escort.** Torque x2.4: target push on narrow 1970s tyres. Rear BrakeTorque 1500: the handbrake can lock the wheels. Front bar slightly stiffer: calmer rear. H-pattern kept; its clutch group is rated 500 Nm.
- **Drift_Mustang66.** Torque x1.7 and bevel 20:23: target push at 165 km/h. Stiffer front bar, softer rear bar, firmer springs and dampers: the stock car is very soft. Caster about 4 instead of 0.5: steering returns by itself. H-pattern kept.

## 5. What makes the easy car easy

The first version was not easy. It made 781 hp, held full torque far up the rev range, and leaned on a yaw damping value that nobody has seen the game use. Its second garage setup had 476 hp and slow steering, so it behaved like another car.

The new version leans on the torque table, the boost table, the rev limiter, the gears and the steering. All of them follow the menu figures of the stock cars or are ordinary settings, and all values lie within or close to the stock range.

| Change | Why |
|---|---|
| 581 Nm instead of 697, 380 hp instead of 781 | 17 percent less push in every gear than before, 24 percent less in second than the other cars |
| Torque is highest from 3200 to 4200 rpm and falls to a third at the limiter | Wheels that spin too fast lose push by themselves |
| A sixth of the Radbul's boost (pressure ratio 1.3 instead of 2.8; the lowest stock turbo car, the Caterham 620R, has 1.37) | Boost adds 18 percent torque at most, on the Radbul 110. So there is little lag or surge |
| Boost fixed at 100 percent | The garage setting cannot change the power |
| Limiter 8500 instead of 11250, flywheel 0.25 instead of 0.14 | Calmer revs |
| Steering ratio 6.5 to 7.5, front bar 99 to 108 N/mm, same power in both garage setups | The second setup is no longer a trap (it had a ratio of 11.5) |
| Lock 65 and ratio 6.5 kept from the Radbul | The quickest steering and most lock of our seven cars |
| Handbrake 0.85 instead of 2.0 | Still locks the rear wheels, but less suddenly |

Yaw inertia 2100, rear toe-in 0.2 and yaw damping 0.03 are still there, but the car does not need them.

**In a simple drift model** (script in section 9): the car slides at 30 degrees, the driver only steers and keeps the throttle still. The table shows which throttle positions keep the slide alive for 3 seconds, and the largest sudden kick at 25 degrees that steering can catch.

| | 50 km/h, 2nd gear | 60 km/h, 2nd gear | Kick caught at 60 km/h, deg/s |
|---|---|---|---|
| Easy, new | 42 to 67 % | 41 to 84 % | 66 |
| Easy, first version | 56 to 57 % | 47 to 51 % | 66 |
| Mustang RTR FD | 50 to 57 % | 49 to 57 % | 58 |
| GT-86 | 37 to 41 % | 31 to 49 % | 60 |
| R34 | 35 to 44 % | 32 to 51 % | 62 |
| BMW 1M | 32 to 53 % | 32 to 100 % | 64 |
| Escort | 42 to 62 % | 40 to 100 % | 56 |
| Mustang 66 | 45 to 65 % | 44 to 73 % | 56 |
| F40 | 46 % only | 37 to 49 % | 58 |

The BMW and the Escort look good at 60 km/h because their short second gear runs into the limiter. With more tyre grip, or a sharper loss of grip when sliding, the easy car still has the widest range at 50 km/h in this model. It knows nothing about tyre heat, bumps or turbo lag.

**A second model** was written separately to test this, with another tyre curve, weight shift, turbo lag and each car's own tyre grip. At 50 km/h in second gear:

| | Usable throttle | Kick caught, deg/s |
|---|---|---|
| Easy, new | 48 to 88 % | 48 |
| Easy, first version | 66 to 68 % | 16 |
| Mustang RTR FD | 51 to 62 % | 32 |
| R34 | 52 to 72 % | 30 |
| Mustang 66 | 42 to 70 % | 40 |
| GT-86 | 55 to 70 % | 12 |
| F40 | 56 to 63 % | 12 |
| BMW 1M | 46 to 100 % | 48 |
| Escort | 40 to 100 % | 48 |

- Both models say the same about the main point: much easier than the first version and than the factory drift cars.
- Whether it is easier than the BMW and the Escort is **not shown**. The second model puts those two level or ahead.
- **It has little push in reserve.** If the real tyre grips much more than assumed (about 1.7 instead of 1.2 to 1.4), it cannot hold a slide in third at 80 km/h. Then use a lower gear, or `node tools/tune.js mx5 more power`. In the second model two such steps cost little of the easiness.

## 6. What the car builder must do
- `torqueScale`: multiply only the last column of the engine torque rows, and only where it is positive. The middle column is engine braking.
- Fields stored empty in the donor: `shcb.setValue` refuses type 8, so set the type first (1 for whole numbers, 2 otherwise).
- R34: the chassis text `WheelDrive` says FOUR. Change it to REAR (same length). The text block is XORed with a fixed keystream. Whether the game needs this is unknown.
- Give changed part files new names. The 1M gearbox file is shared with the stock BMW 1M.
- Keep the donor's tyre file name, or the one in `physicsFrom.tyre`.

## 7. Checks run
`node tools/test-tune.js` checks the formula, the role of each car, every value of the tuning tool on every car, and that the builder accepts all of it (about a minute).

All seven cars were also built into a scratch folder and read back with separate code: torque, power, speeds, push, roll share and handbrake match the table in section 4, in every garage setup.

Earlier, a script applied the first six specs in memory to the real donor files, rebuilt them and read them back: 233 fields, 0 problems. It checks donor, DLC ID, driveline group, section, parameter, list length, setting index, left/right match and tyre name. Every chassis value lies within the span of the stock cars. A deliberately broken spec was rejected.

A second check from the built files, with separate code, gave the same speeds, push/grip and roll share for all six cars. The GT-86 by hand, third gear:
- Ratio 1.542 x final drive 3.727 = 5.747. Wheel torque 751 x 5.747 = 4,316 Nm. Tyre radius 0.3275 m, so 13,179 N.
- Rear weight 1373 kg x 9.81 x 0.435 = 5,859 N. Push / weight 2.25, divided by tyre grip 2.2 = 1.02.
- Limiter 7600 rpm = 126.7 turns/s / 5.747 x 2.058 m = 45.4 m/s = 163 km/h.
- Handbrake 1.0 x 3700 = 3,700 Nm per wheel. Locking needs 2,111 at rest load.
- In all presets the axle stays locked and the lock stays at 60 degrees.

## 8. Only an in-game test can settle
- Whether presets, tyre choice and the R34 conversion work as read from the files.
- Whether the engine really makes these figures. The telemetry tool records the game's own engine torque (column `torque`): drive one gear at full throttle and compare with `node tools/tune.js <car> show`.
- What YawDampening does. It is read from the chassis file, but its use in the code was not found. No car depends on it.
- Whether the easy car is easy, and whether it has enough push in third.
- Whether front wheels clip the arches at 60 deg on the R34, BMW, Escort and Mustang.
- Real tyre grip, so whether push/grip 1.0 is enough or too much, and tyre heat in long slides.
- Feel on gamepad and wheel. `docs/tuning.md` lists what to change for each complaint.

## 9. Script for the table in section 5

Save it as `slide.js` and run it from `_DriftMod` with `node slide.js`. Two numbers after it change the tyre stand-in, for example `node slide.js 1.9 0.1` for more grip.

```js
// node slide.js, run in _DriftMod. Throttle range that keeps a 30 degree slide alive, and the largest kick caught. Reads only.
'use strict';
const T = require(process.cwd() + '/tools/tune.js'), fs = require('fs'), RAD = Math.PI / 180, G = 9.81;
const MU = +process.argv[2] || 1.35, DROP = +process.argv[3] || 0.1; // tyre stand-in: grip, and how much of it is lost when sliding
const mu = s => MU * (1 - DROP + DROP * Math.exp(-3 * Math.max(0, s - 0.14))) * Math.tanh(14.86 * s);
function model(car, gear) { const f = T.figures(car), N = f.gears[gear].total; return { m: f.mass, Iz: f.yawInertia, rear: f.rear, a: f.wheelbase * f.rear, b: f.wheelbase * (1 - f.rear), R: car.rearRadius, N, lock: f.lock * RAD, hand: 700 / f.ratio * RAD, e: f.engine, J: 3.7 + f.engine.inertia * N ** 2 }; }
function wheelTorque(c, w, throttle) { const r = Math.max(500, w * c.N * 30 / Math.PI), t = throttle * c.e.torque(r) + (1 - throttle) * c.e.braking(r); return c.N * (r > c.e.limiter ? Math.min(t, c.e.braking(c.e.limiter)) : t); }
// state: forward speed, side speed, yaw rate, rear wheel speed. Steering is the angle of the front wheels.
function forces(c, [u, v, r, w], steer) {
  const cs = Math.cos(steer), sn = Math.sin(steer), vf = v + c.a * r, sf = (vf * cs - u * sn) / Math.max(1, Math.abs(u * cs + vf * sn)), yf = -mu(Math.abs(sf)) * c.m * G * (1 - c.rear) * Math.sign(sf);
  const ws = Math.max(1, w * c.R), sx = (ws - u) / Math.max(ws, Math.abs(u)), sy = (v - c.b * r) / ws, s = Math.hypot(sx, sy) || 1e-6, k = mu(s) * c.m * G * c.rear / s;
  return { fx: -yf * sn, fy: yf * cs, rx: k * sx, ry: -k * sy };
}
const rates = (c, x, steer, f = forces(c, x, steer)) => [(f.fx + f.rx) / c.m + x[1] * x[2], (f.fy + f.ry) / c.m - x[0] * x[2], (c.a * f.fy - c.b * f.ry) / c.Iz, f.rx * c.R];
function solve(A, b) { const M = A.map((r, i) => [...r, b[i]]); for (let i = 0; i < 3; i++) { let p = i; for (let j = i; j < 3; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; [M[i], M[p]] = [M[p], M[i]]; for (let j = 0; j < 3; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let k = i; k < 4; k++) M[j][k] -= f * M[i][k]; } } return M.map((r, i) => r[3] / r[i]); }
function steady(c, speed, angle) { // steering, yaw rate and wheel speed that hold this slide, then the throttle for it
  const u = speed * Math.cos(angle), v = -speed * Math.sin(angle), left = y => rates(c, [u, v, y[1], y[2]], y[0]).slice(0, 3); let y = [-0.7 * angle, 0.45, 1.4 * u / c.R];
  for (let i = 0; i < 200; i++) { const r = left(y), J = [[], [], []]; for (let k = 0; k < 3; k++) { const h = 1e-5 * (1 + Math.abs(y[k])), q = left(y.map((t, j) => j === k ? t + h : t)); for (let j = 0; j < 3; j++) J[j][k] = (q[j] - r[j]) / h; } const d = solve(J, r); y = y.map((t, k) => t - 0.3 * d[k]); }
  const x = [u, v, y[1], y[2]], zero = wheelTorque(c, y[2], 0), throttle = (rates(c, x, y[0])[3] - zero) / (wheelTorque(c, y[2], 1) - zero);
  return Math.hypot(...left(y)) < 1e-3 && throttle <= 1 && -y[0] <= c.lock ? { x, steer: y[0], throttle, angle } : null;
}
function drive(c, s, throttle, seconds, kick = 0) { // the driver steers against the slide after 0.2 s, at 700 deg/s of steering wheel. Returns the smallest and largest angle
  let x = [...s.x], steer = s.steer, min = s.angle, max = s.angle; const past = [], dt = 0.002; x[2] += kick;
  for (let i = 0; i < seconds / dt; i++) {
    const slide = Math.atan2(-x[1], x[0]); min = Math.min(min, slide); max = Math.max(max, slide); if (Math.abs(slide) > 1.4 || x[0] < 2) return [min, Infinity];
    past.push(s.steer - (slide - s.angle) - 0.35 * (x[2] - s.x[2])); const want = Math.max(-c.lock, Math.min(c.lock, past[Math.max(0, i - 100)] * (i >= 100) + s.steer * (i < 100)));
    steer += Math.max(-c.hand * dt, Math.min(c.hand * dt, want - steer)); const d = rates(c, x, steer);
    x = [x[0] + dt * d[0], x[1] + dt * d[1], x[2] + dt * d[2], Math.max(0, x[3] + dt * (wheelTorque(c, x[3], throttle) - d[3]) / c.J)];
  }
  return [min, max];
}
const list = fs.readdirSync('cars').filter(f => f.endsWith('.json')).map(f => [f.slice(6, -5), T.loadCar(JSON.parse(fs.readFileSync('cars/' + f)))]).concat(['Ford_Mustang_RTR_FD', 'Mazda_MX5_Radbul'].map(n => [n, T.loadCar({}, n)]));
for (const [name, car] of list) console.log(name.padEnd(20), [50, 60].map(kmh => {
  const c = model(car, 1), s = steady(c, kmh / 3.6, 30 * RAD); if (!s) return 'cannot hold it'; let low = s.throttle, high = low, kick = 0;
  const alive = p => { const [a, b] = drive(c, s, p, 3); return a > 8 * RAD && b < 60 * RAD; }; while (low > 0 && alive(low - 0.01)) low -= 0.01; while (high < 1 && alive(Math.min(1, high + 0.01))) high = Math.min(1, high + 0.01);
  const k = steady(c, kmh / 3.6, 25 * RAD); while (k && kick < 300 && drive(c, k, k.throttle, 5, (kick + 2) * RAD)[1] < Infinity) kick += 2;
  return `${kmh} km/h: throttle ${(100 * low).toFixed(0)} to ${(100 * high).toFixed(0)} %, kick ${kick} deg/s`; }).join('   '));
```
