# Status, 27 December 2026

**The mod is installed and runs in the game.** Eight cars and four tracks load and drive. The two faults we found are fixed. What was measured, with all numbers: [game-results.md](game-results.md).

## Fixed and tested again today

| What | Now |
|---|---|
| **Cars stopped dead near full steering.** In the BMW and the Escort the front wheels snapped round. Calculated, the 1966 Mustang and the R34 had the same fault | New tie rods in all four cars. In the retest no car stopped or jumped, also at full steering. The BMW held a slide for 9 seconds, before it was half a second |
| **Easy MX-5: the automatic gearbox stayed in first gear** and slides died | It changes up earlier, and full throttle now brings it round. While the wheels spin it can still stay in first, so changing gear yourself helps |
| **F40: the throttle was cut in very wide slides** | Stays fully open, up to 70 degrees of slide |

One run of each test per car, to the left. After that the owner's own case was driven: BMW, full throttle and full steering from 150 to 170 km/h, once to each side. The front wheels were at full lock up to 111 km/h (left) and 109 km/h (right), and nothing stopped.

## Works in the game

| Part | Seen |
|---|---|
| Cars | All eight are in the class Drift with name, picture and livery, and drive |
| Slides | In a 12 second test the script held RX-7, BMW, Escort, Mustang and GT-86 until the end, for 7 to 9 seconds. R34 6, F40 and easy MX-5 more than 4 |
| Against a stock car | The game's own BMW 1M never got sideways in the same test |
| RX-7 | Our own body, green livery, wheels and lights are right |
| F40 | Wide body, our own liveries, our own gold wheels with twelve arms. The first three liveries were seen in the game, before they were redrawn |
| Handbrake | Locks the rear wheels in 0.2 to 0.4 seconds in all eight cars |
| Traction control | Off by default, also with the game's aid on High |
| Drift Yard | Our own map. Loads in under 30 seconds the first time, then in about 7. About 140 frames per second, solid outer wall, tyre smoke |
| Rain | Drift Yard gets wet, with drops on the windows. The F40 did its donut there |
| Engines | F40 647 hp and R34 768 hp measured in one long pull each |
| Drift Lot | Loads and drives, about 143 frames per second |
| Drift Silverstone, Drift Long Beach | Load, start on the road 50 m before START. Cones stand and fall |
| Desktop icon | Alt+Tab three times while driving, no black window |

## Known limits

- RX-7: no crash damage, and the pop-up lights are always up.
- Drift Yard: no lap map in the race display, faint tyre marks.
- Drift Lot: the grandstand and the trucks have no collision, you drive into them. Behind the grandstand is a solid wall.
- Traction control slider, left end: it only limits wheelspin above about 85 km/h. The full aid: `node tools/tune.js <car> set traction-control on`, then build and install.
- F40: the front tyre can pass through the inner arch when steering. That is the stock body, we cannot move it.
- One crash, on the grid page, 13 seconds after the PC was unlocked. Probably not the mod. Quit the game before you lock the PC or let the screen sleep. Notes: [testing.md](testing.md#the-crash-of-27-december-2026-1354).

## Still open

- **How the cars feel to a person** on a gamepad or a wheel. All slides so far were driven with the keyboard, most of them by a script.
- Escort, R34 and Mustang: the front wheels at full lock above 65 km/h. All three were steered fully at 130 to 150 km/h without a jolt, but at that speed the game does not turn the wheels all the way. To the right only the BMW was driven.
- F40: the thin red strip inside the front arch is closed. In a replay picture the arch was dark; not yet looked at up close.
- F40: six own liveries, drawn for the wide kit, take the place of the stock ones in the list of this car. The stock ones were drawn for the narrow body, and the kit cut their numbers and words. Not seen in the game yet. Whoever had chosen the stock red "Team France #40" should get "Drift Classic #48". See `kit/f40/livery/README.md`.
- Drift Yard at night and in the replay.
- Drift Long Beach: the hairpin and FINISH.
- Drift Lot: the lap time, and cones after a restart.
- F40: the cockpit. Look also behind the rear wheel of the white car: the arches must be black there.
- RX-7: cockpit view, glow of the lights in the dark.
- For the owner to decide: the black F40 has a lime green kit on purpose, because a black one could not be seen. A calm grey is one line in `kit/f40/livery/designs.js`: `kit: { colour: [120, 124, 130], gloss: 110 }`.

## Tests that pass today

Tuning 7,958 checks. Installer 26. Drift Yard 22. Menu pictures 149. Meshes and tracks: all. Guided session: all groups.

How to build everything again, in the right order: [README.md](README.md#build-everything). How to test: [testing.md](testing.md).
