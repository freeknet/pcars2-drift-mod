# What the game showed (27 December 2026)

First tests in the real game, driven by the assistant with the keyboard. Version 7.1.0.1.1108 (AVX), window 1600 x 900.

## Works
- **Loader.** The install (stage `all`) starts, and every loose file, archive and list entry tried so far loads. The decision to ship three archives per car holds.
- **Cars.** All seven are in the class Drift with name, picture, logo and liveries. All seven load and drive, with healthy tyres.
- **F40.** Kit complete in the showroom and on the track. The cockpit view was not checked. All three liveries show. Steering lock 59.6 degrees at the inner wheel, as planned. The kit stays put in spins and against walls.
- **Own gold wheels, way 1.** Right on track and in the replay, front and rear. They are in the normal build now (`"gold": 1` under `kit` in `cars/Drift_F40.json`). The plain stock gold came out yellow in sunlight. The two cockpit front wheels were not looked at.
- **Drift Silverstone.** Listed, loads, cones where the map has them. Knocked cones fly and lie down.
- **Drift Long Beach.** Listed, loads. START, FLICK, turns 9 and 10 and their cones seen. The hairpin (IC3) and FINISH were not reached.
- **Start places.** Both courses start on the grid, 50 m before START. A restart puts the car back there. The Enter key puts it back on the road near where it stands.

## Found and fixed
| What | Cause | Fix |
|---|---|---|
| F40 did not move, rear tyres dead | our codec wrote 130 as an unsigned byte, the game reads one-byte numbers as signed, so the pressure was negative | `tools/shcb.js`, see `docs/car-cloning.md` |
| Drift Leipzig not in the list | its donor belongs to an add-on | moved to Silverstone, see `docs/track.md` |
| Courses started in the pits, far away | the donor's pit places | empty `[PITS]` and moved grid, as in stock tracks without pits |

## Same keys, five runs
Oschersleben C, from standstill: throttle 1.5 s, throttle and right 1.0 s, throttle and left 1.0 s, throttle and right 3.0 s. One run each. Times from the first throttle.

| Car | Traction control | 45 degrees after | 90 degrees after | Yaw rate at 2.5 s |
|---|---|---|---|---|
| Mustang RTR (stock) | High | 2.31 s | 2.62 s | 99 deg/s |
| MX-5 Radbul (stock) | High | 2.27 s | 2.52 s | 122 deg/s |
| MX-5 Drift Easy | High | 2.29 s | 2.58 s | 107 deg/s |
| MX-5 Drift Easy | Off | 2.30 s | 2.59 s | 107 deg/s |
| F40 Drift | Off | 2.27 s | 2.53 s | 120 deg/s |

The F40 turns in like the stock Radbul, and quicker than the stock Mustang. The easy MX-5 is a little calmer than the Radbul. This says how fast a car comes round, **not** how easy a drift is to hold: a keyboard is too coarse for that. Nobody has held a long drift in these cars yet. That needs a gamepad or wheel and `docs/testing.md`.

## Good to know
- The owner's profile has Traction Control on High and Opposite Lock Assist on. High cuts the throttle in every slide, in stock drift cars too. For drifting it should be Off (Options, Gameplay).
- The menu's "Hard" tyre is the F40's default, from its donor.
- Shared Memory must be "Project CARS 2" for `tools/telemetry.js`. It is back on "No", as the owner had it.
- `telemetry.js record` counts driving time only and waits through pauses and menus. Stop a recorder before the next car, or it records that one under the old name.
- Changing the controller type in the menu overwrites the button layout. Save `default.controllersettings.v1.03.sav` first and copy it back with the game closed.
