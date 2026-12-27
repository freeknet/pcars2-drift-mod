# Drift handling

The game has not been run. Numbers below are read from the stock files or calculated from them. How the cars feel is untested.

Specs: `cars/*.json` (6 cars). Values are quoted with the car's first garage preset applied, because that preset replaces many chassis settings (see "Presets").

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
| Torque Nm / power hp | 841 / 900 | 1268 / 1200 | 556 / 525 | 659 / 577 | 569 / 500 |
| Rear brake torque | 3700 | 3700 | 2000 | 2900 | 3000 |
| Handbrake pressure | 0.45 | 0.75 | 1.0 | 0 | 0 |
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

**Tyres.** The player tyre model sits in `tire.bin` and is picked by the tyre file's **name**. A tyre file under a new name matches no model and should fall back to the default tyre. So no spec has a `tyre` section, and clones must keep a stock tyre file name.

*Change to the brief:* the easy car was meant to get a longer slip-curve plateau. With the rule above that is not safe, and the curve probably does not drive the player tyre anyway. It gets less torque, more yaw damping and more yaw inertia instead.

**Gear tables are sorted**, shortest gear first, whatever the file order. With sorting, calculated top speeds fit the stock figures: Mustang RTR 277 against 264 listed (file order gives 203), KTM 263 against 265, KDR30 281 against 290.

**Drift\* keys.** None of the 938 stock physics files contains any of the 13 `Drift*` keys, neither as fields nor as raw bytes. That includes both factory drift cars, so there are no stock values to copy. The game's chassis reader does ask for all 13 (their hashes are in its code), so adding them is a possible later experiment. Effect and sensible values are unknown.

## 3. The cars

Push/grip = third-gear wheel force / rear weight / tyre file grip. The Mustang RTR FD has 1.05, which is the target. Above about 1, third gear should hold wheelspin.

| Spec | Donor | Role | Nm / hp | Push/grip 2nd, 3rd, 4th | km/h at limiter 2nd, 3rd, 4th | Lock, ratio | Front roll share |
|---|---|---|---|---|---|---|---|
| Drift_MX5_Easy | Mazda_MX5_Radbul | easy | 697 / 660 | 1.33, 1.05, 0.89 | 174, 220, 260 | 65, 6.5 | 0.76 |
| Drift_GT86 | Toyota_GT86_RB_Road | Japanese coupe | 751 / 709 | 1.45, 1.02, 0.81 | 115, 163, 207 | 60, 8 | 0.71 |
| Drift_R34 | Nissan_Skyline_R34_SMSR | Japanese, converted from 4WD | 850 / 695 | 1.47, 1.14, 0.89 | 118, 151, 193 | 60, 7.5 | 0.67 |
| Drift_BMW_1M | BMW_1M_SW | European | 902 / 644 | 1.47, 0.98, 0.75 | 100, 150, 196 | 60, 7.5 | 0.63 |
| Drift_Escort | Ford_Escort_Mk1 | old and light | 358 / 288 | 1.45, 1.03, 0.74 | 102, 143, 200 | 60, 8.5 | 0.62 |
| Drift_Mustang66 | Ford_Mustang_Fastback66 | big V8 | 726 / 459 | 1.46, 1.03, 0.76 | 116, 165, 224 | 60, 9 | 0.73 |

All six donors are present in Pakfiles/Vehicles and have no DLC ID. Factory front roll share runs from 0.48 to 0.76.

**Turbo cars.** The engine table holds torque without boost, so the GT-86 table peaks at only 278 Nm. Torque = table x (1 + (pressure ratio - 1) x 100,000 x `BoostTorque`), with the pressure ratio from the last column of `RPMBoost`. On 124 stock turbo cars this gives the menu torque (median 1.02 times, 80 percent of cars between 0.97 and 1.17). So `torqueScale` multiplies the boosted torque too: 754 Nm by this formula for the GT-86, 751 in the table above. Power is less certain: for the MX-5 the formula gives 787 hp, not 660.

Same choices on several cars:
- **Lock 60, -1.2, start speed 2.4** (all but the easy car): the stock Rocket Bunny GT-86 steering. That car uses the plain GT-86 suspension file, so lock needs no suspension change.
- **Ratio range 6 to 10**: 60 deg x 7.5 is 450 deg each way, a 900 deg wheel.
- **Spool range (1,1,1), other diff types off**: the stock Falcon V8 Supercar's way to a permanently locked axle. It holds in every preset.
- **Handbrake 0.75 with rear BrakeTorque 3700** (GT-86, BMW): Radbul values. On every car handbrake torque exceeds what is needed to lock a rear wheel at rest load.
- **TCstandard and SCstandard 0**: as on both factory drift cars.
- **Sequential shift timings and the HIGHPOWER driveline group** (GT-86, R34, BMW): Radbul values and the group both factory drift cars use; its clutch holds 1500 Nm.
- **ClutchTorque** 1.4 to 1.6 times engine torque, so it does not slip.

Per car:
- **Drift_MX5_Easy.** Torque x0.55: same push/grip as the Mustang RTR. YawDampening 0.03: the highest stock value. Yaw inertia 2100: slower rotation. Rear toe-in 0.2: calmer in a straight line.
- **Drift_GT86.** Torque x1.35: reaches the target push. Yaw inertia 1810: the plain GT-86 value. Rear camber about -0.8, toe-in 0.1: flatter contact patch.
- **Drift_R34.** Mass 1455 and 45 percent rear: estimate, 60 kg of front drive removed. Softer springs, dampers scaled to match, front bar stiffer: into the factory range. Tyre from BMW_1M_SW: the choice the stock Rocket Bunny GT-86 makes. Caster about 6.7: more self-steer.
- **Drift_BMW_1M.** Torque x1.4 and bevel 5:6: third gear reaches the target at 150 km/h. Yaw inertia 2150: slower rotation for a short car. Rear camber about -0.8. The donor's handbrake pressure is 0, so it needs its own range.
- **Drift_Escort.** Torque x2.4: target push on narrow 1970s tyres. Rear BrakeTorque 1500: the handbrake can lock the wheels. Front bar slightly stiffer: calmer rear. H-pattern kept; its clutch group is rated 500 Nm.
- **Drift_Mustang66.** Torque x1.7 and bevel 20:23: target push at 165 km/h. Stiffer front bar, softer rear bar, firmer springs and dampers: the stock car is very soft. Caster about 4 instead of 0.5: steering returns by itself. H-pattern kept.

## 4. What the car builder must do
- `torqueScale`: multiply only the last column of the engine torque rows, and only where it is positive. The middle column is engine braking.
- Fields stored empty in the donor: `shcb.setValue` refuses type 8, so set the type first (1 for whole numbers, 2 otherwise).
- R34: the chassis text `WheelDrive` says FOUR. Change it to REAR (same length). The text block is XORed with a fixed keystream. Whether the game needs this is unknown.
- Give changed part files new names. The 1M gearbox file is shared with the stock BMW 1M.
- Keep the donor's tyre file name, or the one in `physicsFrom.tyre`.

## 5. Checks run
A script applied all six specs in memory to the real donor files, rebuilt them and read them back: 233 fields, 0 problems. It checks donor, DLC ID, driveline group, section, parameter, list length, setting index, left/right match and tyre name. Every chassis value lies within the span of the stock cars. A deliberately broken spec was rejected.

A second check from the built files, with separate code, gave the same speeds, push/grip and roll share for all six cars. The GT-86 by hand, third gear:
- Ratio 1.542 x final drive 3.727 = 5.747. Wheel torque 751 x 5.747 = 4,316 Nm. Tyre radius 0.3275 m, so 13,179 N.
- Rear weight 1373 kg x 9.81 x 0.435 = 5,859 N. Push / weight 2.25, divided by tyre grip 2.2 = 1.02.
- Limiter 7600 rpm = 126.7 turns/s / 5.747 x 2.058 m = 45.4 m/s = 163 km/h.
- Handbrake 0.75 x 3700 = 2,775 Nm per wheel. Locking needs 2,111 at rest load.
- In all presets the axle stays locked and the lock stays at 60 degrees.

## 6. Only an in-game test can settle
- Whether presets, tyre choice and the R34 conversion work as read from the files.
- What YawDampening does. It is read from the chassis file, but its use in the code was not found.
- Whether front wheels clip the arches at 60 deg on the R34, BMW, Escort and Mustang.
- Real tyre grip, so whether push/grip 1.0 is enough or too much, and tyre heat in long slides.
- Feel on gamepad and wheel. If a car spins too easily: lower `torqueScale` first, then raise the front anti-roll range. If it will not hold a slide: raise `torqueScale`.
