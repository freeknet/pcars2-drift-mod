# What the game showed (27 December 2026)

Everything on this page was seen or measured in the real game, version 7.1.0.1.1108 (AVX). There were two rounds on the same day. Both were driven with the keyboard, by the assistant and by a script. What is still open is in the last section.

## In short
- All eight cars are built. Seven of them were driven in the game before the pad tuning, and the RX-7 after it.
- All four drift tracks load and can be driven: Drift Lot, Drift Yard, Drift Long Beach, Drift Silverstone.
- Alt+Tab works when the game is started with the "PCARS2 Drift" icon.
- Round 2 found two faults in the cars. The fixes are built, the second test of them is not in yet.

## Round 2, afternoon: the tuned cars and two new tracks

Game in a window without a border, started with the "PCARS2 Drift" icon. Speed, angles and wheel speeds come from the game's shared memory. `tools/test-driver.js` works the keys, so every run starts at the same place and speed, and repeats within about 0.02 s. How to run it: `docs/testing.md`.

### Handbrake and throttle

Handbrake test: full steering and handbrake at the same moment, straight from the run-up. Throttle test: full steering with full throttle, no handbrake. All times are seconds from the first key. "Locked" means the rear wheels turn slower than a tenth of road speed.

| Car | Start speed | Rear locked | 30 degrees | 60 degrees | Throttle: 15 degrees | Throttle: 45 degrees | Track |
|---|---|---|---|---|---|---|---|
| F40 | 70 km/h | 0.26 to 0.29 | 0.70 | 0.99 | 0.57 | 1.09 | Lot |
| RX-7 | 65 km/h | 0.35 | 0.81 | 1.11 | 0.62 | 1.26 | Lot |
| BMW 1M (old tie rods) | 70 km/h | 0.26 | 0.69 | 0.95 | 0.60 | 1.39 | Yard |
| Easy MX-5 | 60 km/h | 0.34 | 0.78 | 1.09 | 1.06 | never, the slide died | Yard |
| BMW 1M, new tie rods | | <!-- RETEST --> | | | | | |
| Easy MX-5, new shift point | | <!-- RETEST --> | | | | | |
| Escort | | <!-- RETEST --> | | | | | |
| GT-86 | | <!-- RETEST --> | | | | | |
| R34 | | <!-- RETEST --> | | | | | |
| Mustang 66 | | <!-- RETEST --> | | | | | |

Two or three runs each on the Lot and for the BMW, one run for the easy MX-5.

- **The handbrake now does its job.** In the old F40 the rear wheels stood still 0.45 s after the pull. Now it takes 0.26 to 0.37 s in the four cars above. The longest was the RX-7 in a later run on Drift Yard.
- **Traction control:** the RX-7 and the BMW kept full throttle up to 70 degrees of slide, at about 56 km/h, with the rear wheels at about twice road speed. So it stayed out of it.
- **In the F40 it did not, at first.** In both throttle tests the throttle was cut from about 55 degrees on, at 80 km/h. That car still had the old setting (`TractionControlFallOffSpeed` 45). It is 56 now in all cars, and by calculation that is enough. The F40 has not been driven with it yet.

### Holding a slide

The script pulls the handbrake, then steers against the slide and works the throttle to stay near 35 degrees. It gets 12 seconds. "Longest hold" is the longest time without a break between 12 and 65 degrees.

| Car | Longest hold | What happened |
|---|---|---|
| RX-7 | 9.1 s | It slid until the test ended, for the last 9 seconds between 15 and 25 degrees, up to 80 km/h |
| F40 | 4.75 s in both runs | Steady at about 20 degrees. After the change to second gear it grew to 27 degrees, the script lifted, and the car went straight. By then it had left the lot through the grandstand, and it hit the wall behind it, in both runs at the same place. The spins after that do not count |
| Easy MX-5 | 2.7 and 3.9 s | The slide died. The automatic gearbox stayed in first, see below |
| BMW 1M (old tie rods) | 0.54 s | Stopped dead at full lock, see below |
| BMW 1M, new tie rods | <!-- RETEST --> | |
| Easy MX-5, new shift point | <!-- RETEST --> | |
| Escort | <!-- RETEST --> | |
| GT-86 | <!-- RETEST --> | |
| R34 | <!-- RETEST --> | |
| Mustang 66 | <!-- RETEST --> | |

This is a simple script on keys, not a good driver. It shows that a car can be held, and lets two versions of a car be compared. The verdict of a person on a pad or a steering wheel is still open.

### Pulling away

From standstill, full throttle, on Drift Lot. Mean of two (RX-7) or three runs (F40).

| Car | 0 to 60 km/h | 0 to 60 mph |
|---|---|---|
| F40 | 2.84 s | 4.29 s |
| RX-7 | 2.98 s | 4.52 s |

The menu estimate for the F40 is 4.1 s to 60 mph, so it is close.

### Two faults found, both fixed in the build

| What we saw | Cause | Fix | Tested again |
|---|---|---|---|
| **Cars stop dead or jump near full steering lock, on open tarmac.** It happened in all five BMW runs that tried to hold a slide, on both tracks, and in the handbrake run of the Escort, always at 0.9 of the lock or more. In the owner's own drive the BMW went from 112 to 0 km/h within one sample, at 65 degrees of slide and 0.9 of the lock | With the lock raised to 60 degrees, the stock tie rods bring the front suspension close to a dead point. A small move of the rack then throws the wheel. The R34 and the 1966 Mustang have the same fault on paper | New tie rod points for the BMW, Escort, R34 and Mustang 66. The builder now refuses a car like that. Numbers: `docs/handling.md`, "The steering dead point" | fix built, retest pending <!-- RETEST --> |
| **Slides die in the easy MX-5.** The automatic gearbox stayed in first gear up to 8,290 rpm, although the power peaks at 5,500 | The Radbul's shift point is 97.5 percent of the limiter. Our engine is past its best long before that | Shift point lowered to 76 percent, about 6,460 rpm (`UpshiftAlgorithm`) | fix built, retest pending <!-- RETEST --> |

`CollisionOffset` was the first suspect for the sudden stops. Changing it did not help, so it is not the cause.

### The RX-7, our first complete body
Loads, has the right menu page, and body, green livery, wheels and lights look right on the track. The pop-up lights are always up and there is no damage model. That was planned, see `docs/own-body.md`.

### Tracks

| Track | Seen in the game |
|---|---|
| **Drift Yard**, our own map | Loads in under 30 seconds and drives. The outer wall is solid at full speed. About 140 frames per second. Tyre smoke works, tyre marks are faint. The race display has no lap map. Not tested: night, rain, replay |
| **Drift Lot** | Loads and drives, about 143 frames per second. The grandstand and the trucks have no collision: the car drives into them. About 12 m behind the grandstand is a solid wall that is part of the stock track |

The Yard first loaded for ever. The replay cameras store half sizes for their zones, we had written full ones, and one zone then held the whole lap. Fixed, and `tools/map-check.js` now looks for it (`docs/own-map.md`).

### Game and settings
- **Alt+Tab:** three times away and back while driving, with the borderless icon. No black window.
- **Traction control** is off by default in our cars, also with the game's own aid on High. The key bound to traction control in the game (K here) is set to switch it. The left end of the garage slider only limits wheelspin above about 85 km/h. For the full stock aid: `node tools/tune.js <car> set traction-control on`, then build and install.
- **One crash,** at 13:54, on the start screen with nobody driving, seconds after the PC was unlocked. Probably not the mod. **Quit the game before you lock the PC or let the screen go to sleep.** Details: `docs/testing.md`, "After a crash".

## Round 1, morning: does it load?

Window 1600 x 900. The cars had the first tuning, before the changes for a pad.

### Works
- **Loader.** The install (stage `all`) starts, and every loose file, archive and list entry tried so far loads. The decision to ship three archives per car holds.
- **Cars.** All seven are in the class Drift with name, picture, logo and liveries. All seven load and drive, with healthy tyres.
- **F40.** Kit complete in the showroom and on the track. The cockpit view was not checked. All three liveries show. Steering lock 59.6 degrees at the inner wheel, as planned. The kit stays put in spins and against walls.
- **Own gold wheels, way 1.** Right on track and in the replay, front and rear. They are in the normal build now (`"gold": 1` under `kit` in `cars/Drift_F40.json`). The plain stock gold came out yellow in sunlight. The two cockpit front wheels were not looked at. The wheels have been drawn anew since then, with twelve arms.
- **Drift Silverstone.** Listed, loads, cones where the map has them. Knocked cones fly and lie down.
- **Drift Long Beach.** Listed, loads. START, FLICK, turns 9 and 10 and their cones seen. The hairpin (IC3) and FINISH were not reached.
- **Start places.** Both courses start on the grid, 50 m before START. A restart puts the car back there. The Enter key puts it back on the road near where it stands.

### Found and fixed
| What | Cause | Fix |
|---|---|---|
| F40 did not move, rear tyres dead | our codec wrote 130 as an unsigned byte, the game reads one-byte numbers as signed, so the pressure was negative | `tools/shcb.js`, see `docs/car-cloning.md` |
| Drift Leipzig not in the list | its donor belongs to an add-on | moved to Silverstone, see `docs/track.md` |
| Courses started in the pits, far away | the donor's pit places | empty `[PITS]` and moved grid, as in stock tracks without pits |

### Same keys, five runs
Oschersleben C, from standstill: throttle 1.5 s, throttle and right 1.0 s, throttle and left 1.0 s, throttle and right 3.0 s. One run each. Times from the first throttle.

| Car | Traction control | 45 degrees after | 90 degrees after | Yaw rate at 2.5 s |
|---|---|---|---|---|
| Mustang RTR (stock) | High | 2.31 s | 2.62 s | 99 deg/s |
| MX-5 Radbul (stock) | High | 2.27 s | 2.52 s | 122 deg/s |
| MX-5 Drift Easy | High | 2.29 s | 2.58 s | 107 deg/s |
| MX-5 Drift Easy | Off | 2.30 s | 2.59 s | 107 deg/s |
| F40 Drift | Off | 2.27 s | 2.53 s | 120 deg/s |

The F40 turns in like the stock Radbul, and quicker than the stock Mustang. The easy MX-5 is a little calmer than the Radbul. This says how fast a car comes round, **not** how easy a drift is to hold.

## Good to know
- With High, the game cuts the throttle in every slide of a stock car, the stock drift cars too. Our cars are built so that this does not happen.
- The menu's "Hard" tyre is the F40's default, from its donor.
- Shared Memory must be "Project CARS 2" (Options, System) for `tools/telemetry.js` and `tools/test-driver.js`.
- `telemetry.js record` counts driving time only and waits through pauses and menus. Stop a recorder before the next car, or it records that one under the old name.
- Changing the controller type in the menu overwrites the button layout. Save `default.controllersettings.v1.03.sav` first and copy it back with the game closed.

## Still open in the game
- The two fixes of round 2, and the first script runs of Escort, GT-86, R34 and Mustang 66. <!-- RETEST -->
- Long drifts by a person, on a pad or a steering wheel.
- F40: the new twelve-arm wheels, the cockpit view, the black covers in the wheel arches.
- RX-7: cockpit view, the car from far away, the lamp glow at night, stiff bumps.
- Drift Yard at night, in rain and in the replay. Drift Lot: lap time, restart with all cones up.
- Drift Long Beach: the hairpin and FINISH.
