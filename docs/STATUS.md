# Status, 27 December 2026

**The mod is installed and runs in the game.** Eight cars and four tracks load and drive. What was measured, with all numbers: [game-results.md](game-results.md).

## Being tested right now

| What | State |
|---|---|
| **Steering near full lock.** In the BMW and the Escort the front wheels snapped round, and the car stopped dead or jumped on open tarmac. Calculated, the 1966 Mustang and the R34 have the same fault | New tie rod points in all four cars. The wheels now move at most 2.2 times as fast at full lock as straight ahead, it was 3.8 to 10, and the R34 could not reach its lock at all. Fix built, retest pending |
| **Easy MX-5, automatic gearbox.** It stayed in first gear up to 8,290 rpm, so slides died after 2.7 to 3.9 seconds | It now changes up at 76 percent of the limiter. Fix built, retest pending |

<!-- RETEST -->

## Works in the game

| Part | Seen |
|---|---|
| Cars | All eight are in the class Drift with name, picture and livery, and drive |
| RX-7 | Our own body, green livery, wheels and lights are right. Held a slide for 9 seconds, until the test ended |
| F40 | Wide body, three liveries, our own gold wheels |
| Handbrake | Locks the rear wheels in 0.26 to 0.37 seconds (F40, RX-7, BMW, easy MX-5) |
| Traction control | Off by default, also with the game's aid on High |
| Drift Yard | Our own map. Loads in under 30 seconds, about 140 frames per second, solid outer wall, tyre smoke |
| Drift Lot | Loads and drives, about 143 frames per second |
| Drift Silverstone, Drift Long Beach | Load, start on the road 50 m before START. Cones stand and fall |
| Desktop icon | Alt+Tab three times while driving, no black window |

## Known limits

- RX-7: no crash damage, and the pop-up lights are always up.
- Drift Yard: no lap map in the race display, faint tyre marks.
- Drift Lot: the grandstand and the trucks have no collision, you drive into them. Behind the grandstand is a solid wall.
- Traction control slider, left end: it only limits wheelspin above about 85 km/h. The full aid: `node tools/tune.js <car> set traction-control on`, then build and install.
- F40: the front tyre can pass through the inner arch when steering. That is the stock body, we cannot move it.
- One crash, on the grid page, 13 seconds after the PC was unlocked. Probably not the mod. Quit the game before you lock the PC or let the screen sleep. Notes: [handover/crash.md](../handover/crash.md).

## Still open

- **How the cars feel to a person** on a gamepad or a wheel. All slides so far were driven with the keyboard, most of them by a script.
- GT-86, R34 and 1966 Mustang: driven in the morning, before the new handbrake, steering and rear axle settings. Not measured since.
- F40: full throttle in a very wide slide at 80 km/h. In its test the game's traction control still cut in there. The setting was changed after that and has not been driven in the F40 again ([handling.md](handling.md), section 3).
- Drift Yard at night, in rain and in the replay.
- Drift Long Beach: the hairpin and FINISH.
- Drift Lot: the lap time, and cones after a restart.
- F40: the new twelve-arm wheels and the cockpit. Look also behind the rear wheel of the white car: the arches must be black there.
- RX-7: cockpit view, glow of the lights in the dark.
- For the owner to decide: the black F40 has a lime green kit on purpose, because a black one could not be seen. A calm grey is one line in `kit/f40/livery/designs.js`: `kit: { colour: [120, 124, 130], gloss: 110 }`.

## Tests that pass today

Tuning 7,958 checks. Installer 26. Drift Yard 22. Menu pictures 149. Meshes and tracks: all. The guided session passed too, but `tools/session.js` and its test were changed after that, so run that test once more.

How to build everything again, in the right order: [README.md](README.md#build-everything). How to test: [testing.md](testing.md).
