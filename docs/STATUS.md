# Status, 28 December 2026

**The mod is installed.** Eleven cars and four tracks are in the build. Nine cars and all four tracks have been driven in the game. The Supra and Eclipse are ready for their first runs. [Game results](game-results.md)

## Who works on what right now

| Part | Who | Since |
|---|---|---|
| **DeLorean**: `kit/delorean/`, `cars/Drift_DeLorean.json`, its files in `build/` | Codex | 28 December, 12:00 |
| Everything else | free | |

Took something over, or finished? Change this table in the same commit.

## New this evening

| What | Now |
|---|---|
| **DeLorean** | The Part III drive-in car with its own cabin, built by Codex. Seen in the game by day and in the dark, outside and inside, and driven for a lap |
| **Cone course "Seven Swings"** on Drift Yard | 937 m, seven linked bends, about 48 s |
| **A script drives the lap** (`tools/lap.js`) | New driver: all nine cars, about 45 s, sideways for about half of the lap, nearly always without touching a cone. The replay films it with the map's own cameras. Results per car: [game-results.md](game-results.md#laps-on-seven-swings) |
| **The promo film** ([film/](../film/README.md)) | 80 seconds from real replays, with our own graphics, music and the engine sound of the game. Made by scripts, so it can be made again. The film itself is not in git. Nobody has listened to it yet, the sound was only measured |
| **F40 liveries** | Six new ones for the wide body. Numbers and words are whole on doors and bonnet, stripes run on over the kit. All six seen in the game |
| **RX-7 and F40** | More detail, and the faults from an independent check repaired: headlights, fangs and exhaust of the F40, rear end, lamps and tyre sizes of the RX-7. Seen in the game by day and in the dark. On 28 December also the nose of the F40 (red rib, black corner, mirrors, screws and strakes, red window edge of #32) and the windscreen and front arches of the RX-7 |
| **Tyre smoke and tyre marks** ([visuals/fx](../visuals/fx/README.md)) | Our own pictures and numbers. Every drift smokes now, a clean lap does not. Old rubber lies on the course of Drift Yard. Seen in the game by day and in the dark |
| **Better picture** | ReShade with a look for driving and one for photos. 144 frames per second with and without the driving look |
| **Traction control switch** (`traction-control.cmd`) | Double-click, on or off for all cars. Seen in the game with the F40: on, the rear wheels hardly spin, off, it goes sideways. It is off |
| **Direct start** (`tools/go.js`) | Any car on any track in about 25 seconds, without clicking through menus |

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
| Cars | All nine are in the class Drift with name, picture and livery, and drive |
| Slides | In a 12 second test the script held RX-7, BMW, Escort, Mustang and GT-86 until the end, for 7 to 9 seconds. R34 6, F40 and easy MX-5 more than 4 |
| Against a stock car | The game's own BMW 1M never got sideways in the same test |
| RX-7 | Our own body, green livery, wheels and lights are right |
| F40 | Wide body, our own liveries, our own gold wheels with twelve arms. All six liveries were seen in the game |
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
- Drift Yard: no lap map in the race display.
- Drift Lot: the grandstand and the trucks have no collision, you drive into them. Behind the grandstand is a solid wall.
- Traction control slider, left end: it only limits wheelspin above about 85 km/h. The full aid: double-click `traction-control.cmd`.
- F40: the front tyre can pass through the inner arch when steering. That is the stock body, we cannot move it.
- One crash, on the grid page, 13 seconds after the PC was unlocked. Probably not the mod. Quit the game before you lock the PC or let the screen sleep. Notes: [testing.md](testing.md#the-crash-of-27-december-2026-1354).

## Still open

- **Supra and Eclipse** [tested] The installer checked both cars. All 113 meshes read back correctly. Check both in the game from outside and from the driver's seat, at full lock and with the lights on. [Models and drift setups](../kit/street/README.md)
- **How the cars feel to a person** on a gamepad or a wheel. All slides so far were driven with the keyboard, most of them by a script.
- **DeLorean** [tested] The new light strips and cockpit wiring are installed. The 88 mph effect was checked with simulated speed readings and the studio preview. The live crossing and chase camera alignment still need a run in the game. [Time travel effect](../kit/delorean/PARTS.md#time-travel-at-88-mph)
- **88 mph effect** [game] Made new on 28 December and driven in the game by day, at night, in slides and from five cameras, at a steady 144 pictures per second. It starts with the desktop icon, and shared memory is on. Open: other screen sizes, and a look at the repaired front parts at full steering lock. [How it works](../kit/delorean/fx/README.md), [what the game showed](game-results.md#the-new-effect-in-the-game-same-day)
- Escort, R34 and Mustang: the front wheels at full lock above 65 km/h. All three were steered fully at 130 to 150 km/h without a jolt, but at that speed the game does not turn the wheels all the way.
- F40: the black covers behind the rear wheel of the white car were not looked at in the game yet.
- RX-7: a hard bump at full lock. By calculation the front tyre is free up to 42 mm above its drawn place, and touches the fender by up to 4 mm at 50 mm. The wheel probably never gets there.
- Tyre smoke: rain, a full grid, and stock cars in fast bends. The new slip limits count for every car.
- F40: whoever had chosen the stock red "Team France #40" should get "Drift Classic #48". Read from the files, not tried.
- The lap script is not perfect: the GT86 touched 12 cones in one lap, the F40 one cone in two of ten.
- Drift Long Beach: the hairpin and FINISH.
- Drift Lot: the lap time, and cones after a restart.

## Tests that pass today

Tuning 9,015 checks. Installer 26. Liveries 568. Menu pictures 147. Guided session 103. Drift Yard, meshes, archives, tracks, F40 kit, RX-7 body: all.

How to build everything again, in the right order: [README.md](README.md#build-everything). How to test: [testing.md](testing.md).
