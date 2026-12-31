# Drift handling

Numbers below are read from the stock files, from the game program, or calculated from them, unless a line says "measured". The eight older cars have been driven in the game with the tuning on this page, by a script on keys (`docs/game-results.md`). Long drifts by a person on a pad or wheel are still open for all of them.

Playing with a gamepad? Section 3 is the one to read. Steering lock and tie rods: "The steering dead point" in section 5. Specs: `cars/*.json`. The F40 has its own page, `docs/f40-handling.md`. To change a car, see `docs/tuning.md`. Values are quoted with the car's first garage preset applied, because that preset replaces many chassis settings (see "Presets").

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

**Presets.** Each car's `.cgp` (in HRDFPERSISTENT.bff) stores named setups as percentages of each Range's count. Matched against 209 cars, most fields agree in 90 to 100 percent of cases. So a changed `...Setting` can be overridden when a clone uses its donor's preset. The specs therefore put the wanted values in the **Range**, and every car was checked three ways: first preset, second preset, plain chassis settings. That the game applies presets this way was inferred from the files.

**Corrected on 31 December 2026 [game]:** the game drove the Supra with its own settings, not with a garage setup. Steering: full lock at 0.585 of a 900 degree wheel, so a ratio of 5.0. That is the car's own setting, all three setups say 8.5. Tyres: 240 kPa in the shared memory, again the own setting, the first setup says 200. Only the Supra was measured. So give every value its `...Setting` as well, not only its range, and do not trust the column "Loose" of `tune.js show` until both agree. `tools/test-tune.js` checks that for the steering ratio.

The handbrake pressure is in the presets too: in 45 of the 48 stock cars that have one, a preset repeats the file's value. File and presets agree in all our cars.

**Tyres.** The player tyre model sits in `tire.bin` and is picked by the tyre file's **name**. A tyre file under a new name matches no model and should fall back to the default tyre. So no spec has a `tyre` section, and clones must keep a stock tyre file name.

*Change to the brief:* the easy car was meant to get a longer slip-curve plateau. With the rule above that is not safe, and the curve probably does not drive the player tyre anyway. It gets a gentler engine instead (section 6).

**Gear tables are sorted**, shortest gear first, whatever the file order. With sorting, calculated top speeds fit the stock figures: Mustang RTR 277 against 264 listed (file order gives 203), KTM 263 against 265, KDR30 281 against 290.

**Drift\* keys.** None of the 938 stock physics files contains any of the 13 `Drift*` keys, neither as fields nor as raw bytes. That includes both factory drift cars, so there are no stock values to copy. The game's chassis reader does ask for all 13 (their hashes are in its code), so adding them is a possible later experiment. Effect and sensible values are unknown.

## 3. Traction control, handbrake and steering in the game program

Read from the machine code of `pCARS2AVX.exe` (27 December 2026) and checked against two handbrake pulls recorded in the game. Addresses are for a program loaded at 0x140000000, so 0xFA2280 means 0x140FA2280. "Sure" means the code is plain and a recording agrees. "Read" means code only.

**In short, for a pad with the owner's settings (Traction Control High, Speed Sensitivity 95):**

| Complaint | Cause | What our cars do now |
|---|---|---|
| Hard to break loose | High allows only 8 percent wheelspin above 64 km/h, then shuts the throttle | Allowed wheelspin so large that the aid never cuts in |
| Handbrake does little | It fights the engine: 4,700 Nm at the rear axle, against about 2,700 Nm of tyre and up to 4,500 Nm of engine in third (F40) | Twice the force or more. It wins with the throttle held |
| Hard to hold | At 70 km/h the stick reaches only a fifth of the steering lock | Two fifths, and more as the slide grows |

### Traction control (0xFA2280, sure)

- Slip = (wheel speed - forward speed of the car) / total speed of the car. 1.0 means twice as fast when driving straight. **In a slide the forward part shrinks with the angle**, so the same wheel speed counts as more slip: at 55 degrees the rear wheels only need to turn 1.6 times as fast as the car moves.
- Low: limit = slider. High: limit = 0.8 x slider, but never more than 1.0.
- Below `TractionControlFallOffSpeed` (mph) the limit grows: + `TractionControlSlipBase` x (1 - speed / fall-off speed).
- Above the limit the throttle drops by 25 x (slip - limit), so 4 percent too much shuts it completely.
- Slider = `TractionControlSlipRange` start + step x setting. The garage shows it as percent ("Traction Control 10%", seen in the game). The start setup stores it as byte 66: 9 percent of the count in all our donors, 29 percent in the first setup of the Radbul. That byte fits 531 of 550 stock setups exactly.
- Measured in the game on 27 December with fall-off speed 45: the F40 kept full throttle with the wheels at three times road speed, then High shut the throttle at 55 degrees and 80 km/h, at a slip of 1.03. That is the calculated limit of 1.0.
- The aid works before the engine, on the throttle only. It never opens the clutch or brakes a wheel.

**Our cars: range (0.1, 0.4, 40), SlipBase 6, FallOffSpeed 56** (90 km/h; it was 45 until the measurement above). Default 170 percent (the easy MX-5's first setup 490). The left end of the slider is 10 percent, the stock value. The next steps are 50 and 90 percent, a mild aid. From 130 up it is off.

Fastest rear wheels that High allows, in km/h:

| Road speed | 10 | 20 | 30 | 40 | 50 | 60 | 70 | 80 | 100 | 120 |
|---|---|---|---|---|---|---|---|---|---|---|
| Stock cars | 36 | 63 | 80 | 89 | 87 | 77 | 76 | 86 | 108 | 130 |
| Ours, default | 73 | 133 | 180 | 213 | 234 | 240 | 234 | 214 | 200 | 240 |
| Ours, slider at the left end | 64 | 115 | 152 | 177 | 188 | 185 | 169 | 140 | 108 | 130 |

- Second gear ends at 100 to 132 km/h and third at 143 to 184, so in normal drifting the default stays out of the way. It can still cut in above 90 km/h in a very wide slide.
- "Wheels at five times road speed at any speed" is **not possible on High**, because the game stops at 1.0. It holds below about 30 km/h, where it matters for donuts.
- **The left end of the slider only limits wheelspin above about 85 km/h.** Both ends share the same extra below the fall-off speed, so "never in the way" and "fully on at the left end" cannot both be had in one car. For the full aid of a stock car use the command below.
- `node tools/tune.js <car> set traction-control on` gives a car the stock aid back for good, `off` removes it again.
- The game also has a key that switches the aid in the car (K in the owner's profile).
- **Measured with these values:** off by default in our cars, also with the game's aid on High. RX-7 and BMW kept full throttle to the end of the throttle test, 70 degrees of slide at about 56 km/h, with the rear wheels at about twice road speed (slip 1.5 to 1.6).
- **The F40 needed the 56.** With 45 the game cut its throttle from 55 degrees on. With 56 it stayed fully open to the end of the test, 70 degrees of slide at 71 to 84 km/h.

### Handbrake (0xFA4B06, sure)

- Torque at each rear wheel = `HandbrakePress` x `BrakeTorque` of that wheel x a heat factor. The recording fits a heat factor of 0.81 (cold discs), which is also what the file's fade values give.
- It takes 0.1 s to reach full force and 0.25 s to let go, on a button too.
- **ABS never touches it.** The handbrake is added after ABS has worked on the foot brake (0xFA2380).
- **Nothing opens the clutch.** The automatic clutch opens only near idle (about 950 rpm). Until then the engine drives the wheels against the brake. In the recording of the old F40 the rear wheels stood still 0.45 s after the pull, although the throttle was shut.
- No upper limit was found for `HandbrakePress`. Stock cars go up to 2.0, and the strongest stock total is the first Radbul setup with 7,400 Nm.

Value that locks at once: both wheels together, cold, about 1.3 times tyre torque plus engine torque in third. `tune.js show` prints this figure as "Handbrake".

| Car | Press x torque, Nm per wheel | before | "Handbrake" | Stands still after, 3rd gear, throttle shut, 60 / 100 / 140 km/h | Full throttle, 80 / 100 km/h |
|---|---|---|---|---|---|
| F40 | 1.70 x 3400 = 5780 | 2890 | 1.29 | 0.11 / 0.16 / 0.20 s | 0.20 / 0.27 s |
| GT86 | 1.60 x 3700 = 5920 | 3700 | 1.43 | 0.11 / 0.15 / 0.20 | 0.19 / 0.25 |
| R34 | 1.90 x 3500 = 6650 | 3500 | 1.36 | 0.11 / 0.16 / 0.21 | 0.21 / 0.29 |
| BMW 1M | 2.00 x 3700 = 7400 | 3700 | 1.44 | 0.10 / 0.14 / 0.18 | 0.21 / 0.27 |
| Escort | 2.30 x 1500 = 3450 | 1500 | 1.75 | 0.14 / 0.22 / 0.30 | 0.29 / 0.37 |
| Mustang 66 | 2.70 x 2000 = 5400 | 2000 | 1.49 | 0.11 / 0.16 / 0.20 | 0.24 / 0.30 |
| Easy MX-5 | 1.50 or 1.40 x 3700 | 3145, 2775 | 1.44, 1.31 | 0.13 / 0.18 / 0.24 | 0.29 / 0.36 |
| RX-7 | 1.50 x 3700 = 5550 | new car | 1.48 | 0.13 / 0.18 / 0.24 | only for 100: 0.36 |
| Mustang RTR FD, stock | 0.5 x 3700 = 1850 | | 0.38 | 0.38 / 0.51 / 0.64 | never |
| Radbul, stock | 2.0 x 3700 = 7400 | | 1.14 | 0.09 / 0.12 / 0.14 | 0.16 / 0.21 |

The times come from the model in section 10. With the old values and the throttle held, only the GT86 locked within half a second at 80 km/h. The range starts 0.5 below the new value, so the garage slider can make it softer or harder.

**Measured in the game,** second or first gear, handbrake and full steering at the same moment, throttle open until then:

| Car | Speed | Rear wheels stand still after | 30 degrees after | 60 degrees after |
|---|---|---|---|---|
| F40 | 70 km/h | 0.26 to 0.29 s, later 0.19 | 0.70 s | 0.97 to 0.99 s |
| GT86 | 70 | 0.30 | 0.72 | 1.01 |
| R34 | 70 | 0.20 | 0.74 | 1.03 |
| BMW 1M | 70 | 0.26 | 0.69 | 0.95 |
| Escort | 60 | 0.18 | 0.72 | 0.99 |
| Mustang 66 | 65 | 0.22 | 0.72 | 0.99 |
| Easy MX-5 | 60, later 65 | 0.34, later 0.22 | 0.78, later 0.76 | 1.09, later 1.04 |
| RX-7 | 65 | 0.35, later 0.37 | 0.81 | 1.11 |

The shorter times of the F40 and the easy MX-5 come from later runs, in which the wheels were not spinning so much when the handbrake went on.

Most of these are up to 0.2 s later than the table above with the throttle shut. The game needs about 0.2 s to close the throttle, and the engine pushes for that time. It is still well ahead of the old F40 (0.45 s).

### Steering with a stick (0xFA3ED0 and 0xFA1B40, sure)

- The stick moves the front wheels at 4 full strokes a second: centre to full in 0.25 s. No value in the car file changes this.
- At speed the stick reaches only a share of the steering lock:

  share = 1 - (1 - A / lock) x S x (V - V0) / (V + 0.4 x V0)

  S = the player's Speed Sensitivity (0.95), V = speed in m/s, V0 = `SpeedSensitiveSteeringStartSpeed` in m/s, A = `SteerLockAtMaxSpeed` in degrees. The formula gives 0.26 to 0.20 for the old F40 between 50 and 70 km/h. The game showed 0.25 to 0.20.
- In a slide the share on the counter-steer side grows by 0.675 x slide angle in radians, 0.35 at 30 degrees.
- **Opposite Lock Assist** moves the middle position of the stick by that same amount. It steers against the slide by itself, about 20 degrees at a 30 degree slide. When the share is already 1 there is nothing left to add, so with Speed Sensitivity 0 the assist does nothing.
- `MaxSteerVelocityScale`, `SpeedSensitiveSteeringScale` and `JoypadDampeningScale` are loaded, but nothing was found that reads them.
- The steering ratio does not appear in this path. It matters for a steering wheel only (read).

**Our cars: start speed 5.5 m/s instead of 2.5 (easy MX-5 5.0).** Stock cars go from 1.9 to 9.3, so this is an ordinary value.

| Share of the lock at | 30 | 50 | 70 | 100 | 150 km/h |
|---|---|---|---|---|---|
| Before | 0.38 | 0.26 | 0.20 | 0.15 | 0.11 |
| Now | 0.74 | 0.49 | 0.38 | 0.28 | 0.20 |
| Now, easy MX-5 | 0.69 | 0.46 | 0.35 | 0.26 | 0.19 |

**Measured** with the F40, full steering, no pedals: 0.36 of the lock at 72 km/h and 0.40 at 63 km/h. The formula says 0.37 and 0.41.

Why not more: in the model a pad driver catches the biggest swings at a share of about 0.4. With much more lock the assist fades and small stick movements become too strong on a straight. So **set Speed Sensitivity to 95** with these cars. With 0 every car, stock or ours, gets the full lock at any speed. To try more in one car: `node tools/tune.js f40 more fast-steering`.

### Other aids
- **ABS** (0xFA2380) works on the foot brake only. It stays as it is.
- **Stability control "Authentic"** works only in cars with `SCstandard` above 0. Ours have 0, so it is off (0xFA6F20, read).
- **`YawDampening` does nothing in the player's car.** Its only reader is the simpler physics of the other cars (0xFD6B50, read). It is no longer in the tuning tool. The value 0.03 in two specs is harmless.

## 4. How much power an engine really makes

The specs scale the torque table in the engine file. The menu shows another number, from a separate statistics file. For some cars the two disagreed, so I worked out what was missing between them.

**Full-throttle torque = table x `torqueScale` x boost x intake.** Power in hp = Nm x rpm / 7127, highest value below the rev limiter.

| Part | How it is worked out | What was wrong before |
|---|---|---|
| Boost | 1 + (pressure ratio - 1) x 100,000 x `BoostTorque` | Always taken at full boost. The five pressure columns of `RPMBoost` belong to 0, 25, 50, 75 and 100 percent of the boost setting (`WastegatePercentage`), and the first garage setup of 21 stock cars uses less than 100 |
| Rev limiter | `RevLimitRange` is the speed, `RevLimitLogic` the width of the bounce in rpm | 50 in nearly all stock cars, 250 in the Lotus 49. [Measured in the game](game-results.md#supra-and-eclipse-first-runs-28-december-2026) |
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

## 5. The cars

Push/grip = wheel force at peak torque / rear weight / tyre file grip. With the corrected formula the Mustang RTR FD has 1.40, 1.08 and 0.84 in second, third and fourth, which is the target. Above about 1, a gear should hold wheelspin.

| Spec | Donor | Role | Nm / hp | Push/grip 2nd, 3rd, 4th | km/h at limiter 2nd, 3rd, 4th | Lock, ratio | Front roll share |
|---|---|---|---|---|---|---|---|
| Drift_MX5_Easy | Mazda_MX5_Radbul | easy | 581 / 380 | 1.10, 0.88, 0.74 | 132, 166, 197 | 65, 6.5 | 0.74 |
| Drift_GT86 | Toyota_GT86_RB_Road | Japanese coupe | 751 / 714 | 1.45, 1.02, 0.80 | 115, 163, 207 | 60, 8 | 0.68 |
| Drift_R34 | Nissan_Skyline_R34_SMSR | Japanese, converted from 4WD | 858 / 703 | 1.48, 1.15, 0.90 | 118, 151, 193 | 60, 7.5 | 0.64 |
| Drift_BMW_1M | BMW_1M_SW | European | 901 / 644 | 1.47, 0.98, 0.75 | 100, 150, 196 | 60, 7.5 | 0.60 |
| Drift_Escort | Ford_Escort_Mk1 | old and light | 356 / 283 | 1.44, 1.03, 0.73 | 102, 143, 200 | 60, 8.5 | 0.61 |
| Drift_Mustang66 | Ford_Mustang_Fastback66 | big V8 | 730 / 459 | 1.47, 1.04, 0.76 | 116, 165, 224 | 60, 9 | 0.70 |
| Drift_F40 | Ferrari_F40_LM | widebody F40 | 801 / 695 | 1.44, 1.03, 0.81 | 132, 184, 235 | 57, 8 | 0.63 |
| Drift_RX7 | Mazda_MX5_Radbul | RX-7 with a body of our own | 481 / 450 | 1.41, 1.12, 0.94 | 101, 127, 150 | 55, 7.5 | 0.69 |

With the corrected figures only the easy MX-5 was outside its role, and it was changed. The others moved by 1 to 2 percent and keep their specs. The R34 pushes hardest in third.

All donors are present in Pakfiles/Vehicles and have no DLC ID. Factory front roll share runs from 0.48 to 0.76.

Same choices on several cars:
- **Lock 60** (BMW, Escort, GT-86, Mustang, R34): the stock Rocket Bunny GT-86 value. That car manages it with the plain GT-86 suspension. **The other four do not:** their stock tie rods come close to a dead point at this lock, so they have new ones. See "The steering dead point" below.
- **Steering start speed 5.5, traction control range, handbrake force:** see section 3.
- **A looser rear (27 December):** rear toe-in 0 (easy car 0.1 and 0.2), stiffer rear bar: +12 N/mm on the F40 and the BMW, +10 on the GT86 and the R34, +8 on the easy MX-5, +6 on the Mustang. The Escort gets a softer front bar instead (31 to 27), because its other garage setups have no rear bar. The front still takes 60 to 74 percent of the roll, more than on the Mustang RTR FD (48), so the rear stays the calmer end.
- **Ratio range 6 to 10**: 60 deg x 7.5 is 450 deg each way, a 900 deg wheel.
- **Spool range (1,1,1), other diff types off**: the stock Falcon V8 Supercar's way to a permanently locked axle. It holds in every preset.
- **Rear BrakeTorque 3700** (GT-86, BMW): the Radbul value.
- **TCstandard and SCstandard 0**: as on both factory drift cars. They count only when the player lets the car decide ("Authentic").
- **Sequential shift timings and the HIGHPOWER driveline group** (GT-86, R34, BMW): Radbul values and the group both factory drift cars use; its clutch holds 1500 Nm.
- **ClutchTorque** 1.4 to 1.6 times engine torque, so it does not slip.

Per car:
- **Drift_MX5_Easy.** See the next section.
- **Drift_GT86.** Torque x1.35: reaches the target push. Boost 400 rpm earlier: third gear can spin the wheels from about 50 km/h instead of 60. Yaw inertia 1810: the plain GT-86 value. Rear camber about -0.8: flatter contact patch.
- **Drift_R34.** Mass 1455 and 45 percent rear: estimate, 60 kg of front drive removed. Softer springs, dampers scaled to match, front bar stiffer: into the factory range. Tyre from BMW_1M_SW: the choice the stock Rocket Bunny GT-86 makes. Caster about 6.7: more self-steer.
- **Drift_BMW_1M.** Torque x1.4 and bevel 5:6: third gear reaches the target at 150 km/h. Yaw inertia 2150: slower rotation for a short car. Rear camber about -0.8. The donor's handbrake pressure is 0, so it has its own range.
- **Drift_F40.** Boost 500 to 700 rpm earlier, same peak: third gear can spin the wheels from about 60 km/h instead of 70. See `docs/f40-handling.md`.
- **Drift_Escort.** Torque x2.4: target push on narrow 1970s tyres. Rear BrakeTorque 1500 instead of 900. H-pattern kept; its clutch group is rated 500 Nm.
- **Drift_Mustang66.** Torque x1.7 and bevel 20:23: target push at 165 km/h. Stiffer front bar, firmer springs and dampers: the stock car is very soft. Caster about 4 instead of 0.5: steering returns by itself. H-pattern kept.
- **Drift_RX7.** Body, donor and axle places: `docs/own-body.md`. The model in section 10 calls it the hardest one to catch after a long handbrake pull. In the game the script caught it from 69 degrees and then held it to the end of the test.

### The steering dead point

**What it looks like:** close to full steering lock the car stops dead or jumps, on open, flat tarmac. In the owner's own drive the BMW went from 112 to 0 km/h within one sample, at 65 degrees of slide and 0.9 of the lock. It happened in all five BMW runs that tried to hold a slide, on Drift Yard and on Drift Lot, and in the handbrake run of the Escort, always at about 0.9 of the lock or more. In the BMW's handbrake runs it was a hard jolt: 10 to 17 km/h gone at once.

**Why:** each front wheel hangs on five rods. The fifth is the tie rod, which the steering rack pushes. If the lock is raised far beyond the stock value, tie rod and steering arm come close to one line. Then a tiny move of the rack throws the wheel round, and the game's physics cannot follow. `CollisionOffset` was the first suspect. Changing it did not help.

**The number to watch is the gain:** how far the wheel moves for the same move of the rack, compared with straight ahead. 1 is the same, and at the dead point it grows without end.

| Car | Lock | Gain with stock rods | Gain now | Inner / outer wheel now | In the game |
|---|---|---|---|---|---|
| BMW 1M | 60 | **3.8** | 2.0 | 64 / 57 | stock rods: stops dead. New rods: clean |
| Escort | 60 | **4.6** | 1.8 | 64 / 57 | stock rods: stops dead. New rods: clean |
| Mustang 66 | 60 | **10** | 1.9 | 63 / 58 | stock rods: not driven to the lock. New rods: clean |
| R34 | 60 | **cannot get there**, ends at 50 | 2.2 | 60 / 60 | stock rods: not driven to the lock. New rods: clean |
| GT-86 | 60 | 2.3 | the same | 65 / 56 | clean |
| Easy MX-5 | 65 | 2.8 | the same | 67 / 64 | clean |
| RX-7 | 55 | 1.8 | the same | 57 / 53 | clean |
| F40 | 57 | 2.0 | 1.6 | 60 / 54 | clean |

The gains are calculated. "Clean" means that the test driver came to full lock without a jump there. So up to 2.8 is fine and 3.8 is broken. **`build-cars.js` refuses a car with more than 3** at its lock. For comparison, the stock Mustang RTR FD passes 3 at 66 degrees and has 5.4 at its full 71. Whether it jumps there was not tried.

**The fix** is in the `suspension` block of the four specs: `[BAR]#5` (left) and `[BAR]#10` (right, the mirror image). `Pos` is the end at the rack, `nEg` the end at the wheel, in metres: sideways, up, back.

| Car | Wheel end | Rack end |
|---|---|---|
| BMW 1M | 21 mm further out | 90 mm forward |
| Escort | 23 mm further out | 7 mm forward |
| Mustang 66 | 20 mm further out | 11 mm forward |
| R34 | 40 mm further out, 52 mm forward | 9 mm out, 9 mm up |

**Status: it works.** Retest on 27 December, one run of each test per car, to the left: all of them went to full lock and no car stopped or jumped. The BMW now holds a slide for 8.9 s, until the test ends. Before it was 0.54 s. At full lock the retest reached about 40 km/h, as fast as in the runs that failed before. The owner's case was driven after that: the BMW at full throttle and full steering from 168 km/h (left) and 149 km/h (right). Its wheels were at full lock up to 111 and 109 km/h, with no sudden stop.

**Using the tool.** `node tools/steering.js` prints every car, `node tools/steering.js bmw r34` only those two. It reads the built files, so build the car first.
- *gain there*: the gain at the car's own lock. Stay under 3, better near 2.
- *lock where the gain passes 2 / 3 / 5*: how much lock is still possible.
- *last lock it can reach*: the dead point itself.

**Before you raise a lock,** look at the middle one of the three numbers. In a new car, move the wheel end of the tie rod outward in steps of 10 mm. If that is not enough, move the rack end forward. Build with `--check`, which writes nothing and prints the gain. The two front wheels should also stay close to each other. The F40 has a limit of its own: 57, because of its body kit.

## 6. What makes the easy car easy

The first version was not easy. It made 781 hp, held full torque far up the rev range, and leaned on a yaw damping value that the game does not use for the player. Its second garage setup had 476 hp and slow steering, so it behaved like another car.

The new version leans on the torque table, the boost table, the rev limiter, the gears and the steering. All of them follow the menu figures of the stock cars or are ordinary settings, and all values lie within or close to the stock range.

| Change | Why |
|---|---|
| 581 Nm instead of 697, 380 hp instead of 781 | 17 percent less push in every gear than before, 24 percent less in second than the other cars |
| Torque is highest from 3200 to 4200 rpm and falls to a third at the limiter | Wheels that spin too fast lose push by themselves |
| A sixth of the Radbul's boost (pressure ratio 1.3 instead of 2.8; the lowest stock turbo car, the Caterham 620R, has 1.37) | Boost adds 18 percent torque at most, on the Radbul 110. So there is little lag or surge |
| Boost fixed at 100 percent | The garage setting cannot change the power |
| Limiter 8500 instead of 11250, flywheel 0.25 instead of 0.14 | Calmer revs |
| Steering ratio 6.5 to 7.5 (steering wheel only), front bar 99 to 108 N/mm, same power in both garage setups | The second setup is no longer a trap (it had a ratio of 11.5) |
| Lock 65 and ratio 6.5 kept from the Radbul | The quickest steering and most lock of our eight cars |
| Handbrake 1.5 and 1.4 instead of 2.0 | Locks the rear wheels also with the throttle held. Of our cars it leaves the most time before a spin |

Yaw inertia 2100 (Radbul 1955) and a little rear toe-in (0.1 and 0.2) help too.

**The automatic gearbox needed its own change.** Its shift point is `UpshiftAlgorithm` under `[CONTROLS]`: the first number is the share of the rev limiter at which it changes up. The Radbul has 0.975, which was 8,290 rpm here, far above the 5,500 rpm where this engine is strongest. So in the game the car stayed in first and its slides died after 2.7 to 3.9 s. Now it is `[0.76, 0]`, about 6,460 rpm. In the game it changes up at 6,450 rpm on the straight, reaches 45 degrees on the throttle (it never did before) and holds a slide for 4.3 s. One thing is left: while the wheels spin it stays in first, up to about 7,850 rpm. With manual gears the number changes nothing. If you give another car an engine that peaks early, lower this number too.

**In the pad model** (script in section 10): tyre grip 1.25 and Speed Sensitivity 95, as measured in the game. The driver sees the slide 0.2 s late and moves the stick at the game's speed, Opposite Lock Assist is on, traction control is off.
- *Throttle*: positions that keep a 30 degree slide alive for 3 seconds without moving the foot. Wider is easier.
- *Kick*: the largest sudden swing at 25 degrees that he still catches, in degrees per second.
- *Pull*: the longest handbrake pull that does not end in a spin.

| | Throttle, 2nd, 60 km/h | Throttle, 3rd, 80 km/h | Kick, 60 / 80 km/h, before | now | Pull, 60 / 80 km/h, throttle shut |
|---|---|---|---|---|---|
| Easy MX-5 | 30 to 84 % | 34 to 94 % | 75 / 60 | 85 / 80 | 0.80 / 0.70 s |
| BMW 1M | 24 to 100 | 29 to 59 | 70 / 50 | 90 / 80 | 0.35 / 0.25 |
| Mustang 66 | 36 to 69 | 42 to 75 | 70 / 50 | 90 / 80 | 0.30 / 0.25 |
| F40 | 32 to 73 (was 34 to 48) | 39 to 76 (was 45 to 50) | 60 / 40 | 80 / 70 | 0.25 / 0.20 |
| Escort | 31 to 67 | 37 to 70 | 65 / 45 | 85 / 75 | 0.20 / 0.15 |
| R34 | 26 to 46 | 29 to 52 | 65 / 50 | 85 / 75 | 0.30 / 0.25 |
| GT86 | 25 to 42 | 32 to 50 | 65 / 50 | 85 / 75 | 0.25 / 0.20 |
| Mustang RTR FD, stock | 48 to 52 | 50 to 65 | 95 / 60 | | 1.45 / 0.75 (hardly locks) |
| Radbul, stock | 25 to 31 | 27 to 38 | 75 / 60 | | 1.45 / 0.20 |

What this says:
- **The easy MX-5 is the easiest:** the widest throttle range together with the longest pull.
- The F40 gained most.
- **Use the handbrake as a short tap,** 0.2 to 0.3 s. A strong handbrake turns the car quickly, and a longer pull at 80 km/h ends in a spin in every car but the easy one. With the old values a long pull at 60 km/h could still be caught (1.45 s in the F40), because the wheels locked late and the stick gave less angle. That is the price.
- The GT86 and the R34 ask for the most careful foot. Their upper throttle limit in second is lower than before (was 54 and 58), because more steering angle lets the car swing further.
- The easy car has the least push in reserve. In third above about 105 km/h it cannot keep the wheels spinning. Drift it in second.
- The model knows nothing about weight shift, tyre heat, bumps, turbo lag or the steering dead point. With grip 1.5 the order of the cars stays about the same.

## 7. What the car builder must do
- Refuse a car whose front wheels come too close to the steering dead point (gain above 3, section 5).
- `torqueScale`: multiply only the last column of the engine torque rows, and only where it is positive. The middle column is engine braking.
- Fields stored empty in the donor: `shcb.setValue` refuses type 8, so set the type first (1 for whole numbers, 2 otherwise).
- R34: the chassis text `WheelDrive` says FOUR. Change it to REAR (same length). The text block is XORed with a fixed keystream. Whether the game needs this is unknown.
- Give changed part files new names. The 1M gearbox file is shared with the stock BMW 1M.
- Keep the donor's tyre file name, or the one in `physicsFrom.tyre`.

## 8. Checks run
27 December 2026, after the pad changes:
- `node tools/test-tune.js`: all passed. It checks the formula, the role of each car, the traction control default and its slider end, the handbrake figure, every value of the tuning tool on every car, and that the builder accepts all of it (two to four minutes).
- `build-cars.js --check` accepted all seven cars of that time. They were also built into a scratch folder, and all 337 chassis values were read back from the built files. None was wrong.
- The model in section 10 against a recording of the old F40, a handbrake turn from 72 km/h with the steering key held:

| Time, s | 0.16 | 0.31 | 0.47 | 0.62 | 0.78 | 0.93 | 1.09 |
|---|---|---|---|---|---|---|---|
| Rotation in the game, deg/s | 19 | 51 | 78 | 101 | 117 | 122 | 124 |
| Rotation in the model | 13 | 49 | 84 | 110 | 126 | 133 | 134 |
| Steering in the game | 0.12 | 0.20 | 0.21 | 0.22 | 0.23 | 0.25 | 0.28 |
| Steering in the model | 0.09 | 0.21 | 0.22 | 0.24 | 0.26 | 0.28 | 0.32 |

That is one recording, at one speed, without throttle. It fits a tyre grip of about 1.2 to 1.25.

Earlier, a script applied the first six specs in memory to the real donor files, rebuilt them and read them back: 233 fields, 0 problems. It checks donor, DLC ID, driveline group, section, parameter, list length, setting index, left/right match and tyre name. Every chassis value lay within the span of the stock cars. Since the pad changes two kinds do not: the traction control range, and the handbrake pressure of the Escort (2.3) and the Mustang (2.7), where stock cars stop at 2.0. A deliberately broken spec was rejected.

A second check from the built files, with separate code, gave the same speeds, push/grip and roll share for all six cars. The GT-86 by hand, third gear:
- Ratio 1.542 x final drive 3.727 = 5.747. Wheel torque 751 x 5.747 = 4,316 Nm. Tyre radius 0.3275 m, so 13,179 N.
- Rear weight 1373 kg x 9.81 x 0.435 = 5,859 N. Push / weight 2.25, divided by tyre grip 2.2 = 1.02.
- Limiter 7600 rpm = 126.7 turns/s / 5.747 x 2.058 m = 45.4 m/s = 163 km/h.
- Handbrake (old value) 1.0 x 3700 = 3,700 Nm per wheel. Locking needs 2,111 at rest load.
- In all presets the axle stays locked and the lock stays at 60 degrees.

## 9. Only an in-game test can settle

**Settled on 27 December** (numbers in section 3 and in `docs/game-results.md`): High leaves the throttle alone in a slide of 70 degrees, at about 56 km/h (RX-7, BMW) and at 71 to 84 km/h (F40). The new tie rods cure the sudden stops at the speeds of the test. The handbrake locks in 0.18 to 0.37 s at 60 to 70 km/h. The steering share fits the formula. A simple script can hold a slide: RX-7, Escort, Mustang, BMW and GT-86 for 7 to 9 s, until the test ended, R34 6.2 s, F40 4.6 and 4.75 s, easy MX-5 4.3 s. The engines make about what `tune.js show` says: at full throttle, over 0.3 s, RX-7, easy MX-5, Escort, Mustang and GT-86 came within 3 percent, the BMW gave a little more. R34 and F40 see below.

**Still open,** most important first. Telemetry columns are those of `tools/telemetry.js record`.

1. Whether a person can hold a slide with a pad, and whether the easy car really is the easiest.
2. **Full lock above 65 km/h** in the Escort, R34 and Mustang, and to the right as well. The BMW has done it to both sides, up to 111 km/h ([game-results.md](game-results.md)). Speed must never fall to 0 within one sample (`node tools/test-driver.js jolts <recording>` finds such places).
3. **Does the easy MX-5 hold a slide longer** when the script does not lift? It lifts at 8 km/h above the start speed, and that ended the last slide.
4. **The handbrake at higher speed:** rear `rps` must reach 0 at 100 and 140 km/h too, also in third gear.
5. **The steering share at other speeds:** stick fully over at 50 and 100 km/h should show about 0.49 and 0.28 in the column `steer`.
6. ~~Whether the F40 and the R34 make their full power.~~ **They do.** One long pull each on Drift Long Beach, 27 December: F40 647 hp at 7,700 rpm (695 worked out), R34 768 hp at 6,900 rpm (703 worked out, but this was in cold, wet weather, and dense air gives a turbo engine more). The earlier runs showed less because the turbos need a long pull in a high gear.
7. Tyre grip under power and tyre heat in long slides. The recording in section 8 covers braked and rolling tyres only.
8. Whether front wheels clip the arches at 60 degrees on the R34, BMW, Escort and Mustang.
9. Feel on a steering wheel.

## 10. The pad model

Save it as `pad.js` and run it from `_DriftMod` with `node pad.js`. Numbers after it change the setting: folder of specs, tyre grip, grip lost when sliding, Speed Sensitivity. Example: `node pad.js cars 1.5 0.1 0.7`. It takes two seconds and only reads.

```js
// node pad.js [cars folder] [tyre grip] [grip lost when sliding] [speed sensitivity], run in _DriftMod. Reads only.
// A drift car driven with a pad: the game's own rules for stick, Opposite Lock Assist and handbrake (section 3), a simple tyre.
'use strict';
const T = require(process.cwd() + '/tools/tune.js'), fs = require('fs'), RAD = Math.PI / 180, G = 9.81, dt = 0.002;
const DIR = process.argv[2] || 'cars', MU = +process.argv[3] || 1.25, DROP = +(process.argv[4] ?? 0.1), SENS = +(process.argv[5] ?? 0.95);
const mu = s => MU * (1 - DROP + DROP * Math.exp(-3 * Math.max(0, s - 0.14))) * Math.tanh(14.86 * s), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), slideOf = x => Math.atan2(-x[1], x[0]);
function model(car, gear, setup = 0) {
  const f = T.figures(car, setup), ctl = car.chassis['[CONTROLS]'], N = f.gears[gear].total, wheels = 2 * (car.chassis['[RearLeft]'].SpinInertia || 1.7);
  return { m: f.mass, Iz: f.yawInertia, rear: f.rear, a: f.wheelbase * f.rear, b: f.wheelbase * (1 - f.rear), R: car.rearRadius, N, e: f.engine, wheels, J: wheels + f.engine.inertia * N ** 2,
    lock: f.lock * RAD, atMax: (ctl.SteerLockAtMaxSpeed || 0) * RAD, v0: ctl.SpeedSensitiveSteeringStartSpeed || 6, brake: 2 * f.handbrakeNm * 0.81 }; // 0.81: cold rear discs
}
function engine(c, w, throttle) { const r = Math.max(900, w * c.N * 30 / Math.PI), t = throttle * c.e.torque(r) + (1 - throttle) * c.e.braking(r); return c.N * (r > c.e.limiter ? Math.min(t, c.e.braking(c.e.limiter)) : t); }
// Share of the full lock that the stick gives at this speed, straight ahead. SENS is the owner's Speed Sensitivity / 100.
const share = (c, V) => clamp(1 - (1 - c.atMax / c.lock) * SENS * (V > c.v0 ? (V - c.v0) / (V + 0.4 * c.v0) : 0), 0, 1);
// Angle of the front wheels, + is left. stick + is left. slide > 0: the nose points left of the way the car goes, so counter-steer is to the right.
function steering(c, stick, slide, V) {
  const A = share(c, V), B = clamp(A + 0.675 * Math.abs(slide), 0, 1); // B is the limit on the counter-steer side
  const away = -Math.sign(slide || 1), s = stick * away, shift = B - A; return away * c.lock * clamp(s * (s > 0 ? A : B) + shift, -A, B);
}
// state x: forward speed, side speed, yaw rate, rear wheel speed
function forces(c, [u, v, r, w], steer) {
  const cs = Math.cos(steer), sn = Math.sin(steer), vf = v + c.a * r, sf = (vf * cs - u * sn) / Math.max(1, Math.abs(u * cs + vf * sn)), yf = -mu(Math.abs(sf)) * c.m * G * (1 - c.rear) * Math.sign(sf);
  const ws = w * c.R, base = Math.max(1, Math.abs(ws), Math.abs(u)), sx = (ws - u) / base, sy = (v - c.b * r) / Math.max(1, Math.abs(ws) > 0.5 * Math.abs(u) ? Math.abs(ws) : Math.abs(u)), s = Math.hypot(sx, sy) || 1e-6, k = mu(s) * c.m * G * c.rear / s;
  return { fx: -yf * sn - 0.45 * Math.hypot(u, v) * u, fy: yf * cs, rx: k * sx, ry: -k * sy };
}
const rates = (c, x, steer, f = forces(c, x, steer)) => [(f.fx + f.rx) / c.m + x[1] * x[2], (f.fy + f.ry) / c.m - x[0] * x[2], (c.a * f.fy - c.b * f.ry) / c.Iz, f.rx * c.R];
// Traction Control on High: how much throttle is left. aid = { value, base, kmh }: slider value, TractionControlSlipBase, FallOffSpeed
function traction({ value, base, kmh }, c, x, throttle) { const V = Math.max(1, Math.hypot(x[0], x[1])), limit = clamp(0.8 * value, 0, 1) + base * Math.max(0, 1 - V * 3.6 / kmh); return clamp(throttle - 25 * Math.max(0, Math.abs(x[3] * c.R - x[0]) / V - limit), 0, 1); }
function step(c, x, steer, throttle, hand) { // x[4]: how long the automatic clutch stays open. It opens near idle, as recorded in the game
  if (c.aid) throttle = traction(c.aid, c, x, throttle);
  let open = x[3] * c.N * 30 / Math.PI < 950 ? 0.25 : x[4] || 0; if (hand < 0.05) open = Math.max(0, open - dt);
  const d = rates(c, x, steer), J = open ? c.wheels : c.J, w = x[3] + dt * ((open ? 0 : engine(c, x[3], throttle)) - d[3]) / J;
  return [x[0] + dt * d[0], x[1] + dt * d[1], x[2] + dt * d[2], Math.max(0, w - dt * hand * c.brake / J), open];
}
function lockTime(c, kmh, throttle) { let x = [kmh / 3.6, 0, 0, kmh / 3.6 / c.R], hand = 0; for (let t = 0; t < 3; t += dt) { hand = Math.min(1, hand + 10 * dt); x = step(c, x, 0, throttle, hand); if (x[3] < 0.05 * x[0] / c.R) return t; } return Infinity; }
function solve(A, b) { const M = A.map((r, i) => [...r, b[i]]); for (let i = 0; i < 3; i++) { let p = i; for (let j = i; j < 3; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; [M[i], M[p]] = [M[p], M[i]]; for (let j = 0; j < 3; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let k = i; k < 4; k++) M[j][k] -= f * M[i][k]; } } return M.map((r, i) => r[3] / r[i]); }
function steady(c, speed, slide) { // front wheel angle, yaw rate and wheel speed that hold this slide, then the throttle and the stick for it
  const u = speed * Math.cos(slide), v = -speed * Math.sin(slide), left = y => rates(c, [u, v, y[1], y[2]], y[0]).slice(0, 3); let y = [-0.7 * slide, 0.45, 1.4 * u / c.R];
  for (let i = 0; i < 200; i++) { const r = left(y), J = [[], [], []]; for (let k = 0; k < 3; k++) { const h = 1e-5 * (1 + Math.abs(y[k])), q = left(y.map((t, j) => j === k ? t + h : t)); for (let j = 0; j < 3; j++) J[j][k] = (q[j] - r[j]) / h; } const d = solve(J, r); y = y.map((t, k) => t - 0.3 * d[k]); }
  const x = [u, v, y[1], y[2]], zero = engine(c, y[2], 0), throttle = (rates(c, x, y[0])[3] - zero) / (engine(c, y[2], 1) - zero); if (!(Math.hypot(...left(y)) < 1e-3) || throttle > 1) return null;
  let lo = -1, hi = 1; if (steering(c, lo, slide, speed) > y[0] || steering(c, hi, slide, speed) < y[0]) return null; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (steering(c, m, slide, speed) < y[0]) lo = m; else hi = m; }
  return { x, steer: y[0], throttle, stick: lo, slide, speed };
}
// A driver with a pad: 0.2 s late, and the game lets the stick make 4 full strokes a second. plan(t) gives { stick, throttle, hand }, or null when he only holds the slide at `aim`.
function run(c, x, { plan = () => null, aim = 30 * RAD, hold = 0.5, seconds = 4, stick = 0, late = 0.2, kp = 1.2, kd = 0.25 } = {}) {
  const rest = stick, past = [], lag = Math.round(late / dt); let ola = slideOf(x), last = ola, hand = 0, max = -9, min = 9, at25 = Infinity;
  for (let i = 0; i * dt < seconds; i++) {
    const t = i * dt, slide = slideOf(x), p = plan(t, slide), gain = 0.5 / Math.max(0.25, share(c, Math.hypot(x[0], x[1]))); past.push(rest - gain * (kp * (slide - aim) + kd * (slide - last) / dt)); last = slide;
    stick += clamp((p?.stick ?? clamp(past[Math.max(0, i - lag)], -1, 1)) - stick, -4 * dt, 4 * dt); ola += dt / 0.1 * (slide - ola); hand += clamp((p?.hand ? 1 : 0) - hand, -4 * dt, 10 * dt);
    x = step(c, x, steering(c, stick, ola, Math.hypot(x[0], x[1])), p ? p.throttle : hold, hand);
    const b = slideOf(x) / RAD; max = Math.max(max, b); min = Math.min(min, t > 1.5 ? b : 9e9); if (b > 25 && at25 === Infinity) at25 = t; if (Math.abs(b) > 75 || x[0] < 2) return { spun: true, max, min, at25 };
  }
  return { max, min, at25, end: slideOf(x) / RAD };
}
const straight = (c, kmh) => [kmh / 3.6, 0, 0, kmh / 3.6 / c.R];
function throttleRange(c, kmh, angle = 30) { const s = steady(c, kmh / 3.6, angle * RAD); if (!s) return null; const ok = p => { const r = run(c, s.x, { aim: s.slide, hold: p, seconds: 3, stick: s.stick }); return !r.spun && r.max < 60 && r.min > 8 && r.end > 8; }; let lo = s.throttle, hi = lo; if (!ok(lo)) return [lo, lo]; while (lo > 0 && ok(lo - 0.01)) lo -= 0.01; while (hi < 1 && ok(Math.min(1, hi + 0.01))) hi = Math.min(1, hi + 0.01); return [lo, hi]; }
function kick(c, kmh) { const s = steady(c, kmh / 3.6, 25 * RAD); if (!s) return 0; let k = 0; while (k < 200) { const x = [...s.x]; x[2] += (k + 5) * RAD; if (run(c, x, { aim: s.slide, hold: s.throttle, stick: s.stick }).spun) break; k += 5; } return k; }
// Handbrake entry: turn in for 0.25 s, pull, counter-steer from 8 degrees on. The foot helps too: less throttle at big angles. Longest pull he still catches, and the angle after 0.3 s of it.
function pulls(c, kmh, throttle) {
  const half = (steady(c, kmh / 4, 30 * RAD) || { throttle: 0.5 }).throttle, foot = slide => clamp(half + 1.5 * (30 * RAD - slide), 0, 1);
  const go = p => { let away = false; return run(c, straight(c, kmh), { plan: (t, slide) => { away ||= slide > 8 * RAD; const pull = t > 0.25 && t < 0.25 + p; return { stick: away ? undefined : 0.6, throttle: t < 0.25 + p ? throttle : foot(slide), hand: pull ? 1 : 0 }; }, seconds: 2.5 }); };
  let long = 0; for (let p = 0.1; p <= 1.5; p += 0.05) if (!go(p).spun) long = p; else if (long) break; const r = go(0.3); return `${long.toFixed(2)} s (${r.spun ? 'spin' : r.max.toFixed(0) + ' deg'})`;
}
module.exports = { share, T, model, step, lockTime, steady, throttleRange, kick, pulls, run, straight, steering, slideOf, RAD, G, dt, clamp, engine, DIR };
if (require.main === module) {
  const list = fs.readdirSync(DIR).filter(f => f.endsWith('.json')).map(f => [f.slice(6, -5), T.loadCar(JSON.parse(fs.readFileSync(DIR + '/' + f)))]).concat([['Mustang RTR FD', 'Ford_Mustang_RTR_FD'], ['Radbul', 'Mazda_MX5_Radbul']].map(([a, n]) => [a, T.loadCar({}, n)]));
  const n = v => Number.isFinite(v) ? v.toFixed(2) : 'never', range = r => r ? r.map(x => (100 * x).toFixed(0)).join('-') : 'no';
  for (const [name, car] of list) {
    const g = [1, 2, 3].map(i => model(car, i)), over = (c, v) => n(run(c, straight(c, v), { plan: t => ({ stick: 0.6, throttle: t < 0.4 ? 0.2 : 1 }), seconds: 3 }).at25);
    console.log(name.padEnd(15) + [`rear locks after, 3rd gear 60/100/140 km/h: off throttle ${[60, 100, 140].map(v => n(lockTime(g[1], v, 0))).join(' ')}, full throttle ${[60, 100, 140].map(v => n(lockTime(g[1], v, 1))).join(' ')}; 2nd full 60/90: ${[60, 90].map(v => n(lockTime(g[0], v, 1))).join(' ')}`,
      `longest pull he catches (angle with 0.3 s), 80 km/h 3rd: off throttle ${pulls(g[1], 80, 0)}, on it ${pulls(g[1], 80, 1)}; 60 km/h 2nd: ${pulls(g[0], 60, 0)}, ${pulls(g[0], 60, 1)}`,
      `25 degrees with throttle alone: 2nd 50/70 ${[50, 70].map(v => over(g[0], v)).join(' ')} s, 3rd 70/100 ${[70, 100].map(v => over(g[1], v)).join(' ')} s`,
      `throttle that holds 30 degrees: 2nd 50/60/70 ${[50, 60, 70].map(v => range(throttleRange(g[0], v))).join(' ')} %, 3rd 60/80/100 ${[60, 80, 100].map(v => range(throttleRange(g[1], v))).join(' ')} %; kick caught 2nd 60 ${kick(g[0], 60)}, 3rd 80 ${kick(g[1], 80)} deg/s`].join('\n' + ' '.repeat(15)));
  }
}
```
