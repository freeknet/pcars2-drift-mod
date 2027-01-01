# Status, 31 December 2026

**The mod is installed with sixteen cars and four tracks**, and all of them have been driven in the game. [Game results](game-results.md)

## Who works on what right now

| Part | Who | Since |
|---|---|---|
| **Supra and Eclipse**: `kit/street/`, `cars/Drift_Supra*`, `cars/Drift_Eclipse*`, their files in `build/` | Claude | 28 December, 17:30 |
| **Orange Supra and green Eclipse**: `kit/film/`, `cars/Drift_Orange*`, `cars/Drift_Green*` | Claude | 29 December, 14:30 |
| **RAM trucks**: `kit/ram/`, `cars/Drift_Ram3500*` | Claude, with Codex for the parts | 31 December, 00:30 |
| Everything else | free | |

Took something over, or finished? Change this table in the same commit.

## New since the evening of 28 December

| What | Now |
|---|---|
| **One-click setup for another PC** ([another-pc.md](another-pc.md)) | `setup.cmd` finds the game, gets Node.js and the free effects, builds everything from the game on that PC, installs and makes the icon. Tested in a clean copy of the game folder: the same files as here. Not yet run on a second PC |
| **RAM 3500 of 2026, car 16** ([kit/ram](../kit/ram/NOTES.md#the-2026-dually)) | Dark grey, crew cab, long bed, dual rear wheels, about 435,000 triangles close up, 1,000 hp by calculation. Built with the kit of the 2019 truck. Driven in the game: one sliding lap in 49.0 s without a cone, and a slide held for more than 9 s ([results](game-results.md#ram-3500-of-2026-31-december-2026)). **Open:** the owner has not driven it yet. The engine can be heard and follows the revs (measured in the film), nobody has judged the sound |
| **RAM 3500, car 15** ([kit/ram](../kit/ram/NOTES.md)) | A black 2019 dually with extended cab, long bed, two big turbos and two stacks, all of our own meshes, about 580,000 triangles close up. 1,036 hp and 3,000 kg by calculation. Driven in the game: one sliding lap in 49.6 s without a cone, body roll and sinking wheels repaired ([results](game-results.md#ram-3500-31-december-2026)). Repaired and installed later that day: clear headlights, dials above the wheel rim, a speedometer with the right scale, no fixed 0 MPH, red line across the tailgate. The owner drove that version and calls it fine. **Open:** no dark smoke from the stacks (no setting found that only this truck uses), the three gauges on the pillar show fixed readings, the owner's verdict on the Cummins sound. The kit is made for more trucks |
| **Ford Mustang Boss 427, car 14** ([kit/boss](../kit/boss/NOTES.md)) | The green widebody 1970 Mustang from the owner's photo, with a body, wheels and cabin of our own on the 1966 Mustang. About 568,000 triangles close up. Moving needles and gear lever, the first of our bodies that has them. Seen in the game by day and in the dark, one sliding lap in 45.5 s without a cone. The engine sound is a stock V8, not one of our own recordings |
| **Graphics round** | Baked sky shade in our own bodies ([shade.js](../kit/shade.js)), F40 liveries at double sharpness, new scenery and road relief on Drift Yard, colour table, puddles that mirror the sky, supersampling, effects one step higher. 144 pictures per second with all of it. [What each part does](../visuals/README.md) |
| **Orange Supra and green Eclipse are back** ([kit/film](../kit/film/README.md)) | The two film cars Codex began, now cars 12 and 13 next to Tidebreaker and Static. Handling and sound of the sister cars. On 29 December both got a detail round outside and inside (about 586,000 and 551,000 triangles close up), an independent check and repairs. Installed and driven in the game by day and at night, one drift lap each without a cone, 143 to 144 pictures per second. [Results](game-results.md#orange-supra-and-green-eclipse-29-december-2026). Left on purpose: one skirt logo on the orange car reads backwards |
| **Detail round for Tidebreaker and Static** | More real parts outside and in the cabin, about 660,000 and 635,000 triangles close up. An independent check found 28 faults, nearly all are repaired. Left: a strip 0.8 mm too close on Static's arches, uneven rubber under Static's headlamp, a half hidden name on the cooler, thin open edges on some window bands. Seen in the game by day, at night and from the cockpit, 144 pictures per second |
| **Engine sounds of our own** ([sound.md](sound.md)) | Tidebreaker and Static, with a hard, banging rev limiter. Recorded and measured in the game, not judged by a person yet |
| **RX-7** | Paint at double sharpness, new leather, cloth and carbon in the cabin. Seen in the game, 144 pictures per second |
| **Steering wheel** | Measured on 31 December with a 900 degree wheel: the Supra was at full lock after about 262 degrees each way, a ratio of 5.0 instead of the 8.5 in its garage setups. The game drives with the car's own setting ([handling.md](handling.md#2-findings-that-decide-how-the-specs-are-written)). Now both say the same in all fifteen cars, and full lock takes 825 to 900 degrees from side to side. Measured again in the Supra after the change: wheel and game steering agree one to one up to both ends. **Open:** the other cars were not measured, and the owner has not judged it yet. Other values still differ between the cars' own settings and their garage setups (tyre pressure, camber, anti-roll bars, handbrake) |
| **DeLorean** | The Part III drive-in car with its own cabin, built by Codex. Seen in the game by day and in the dark, outside and inside, and driven for a lap |
| **Cone course "Seven Swings"** on Drift Yard | 937 m, seven linked bends, about 48 s |
| **A script drives the lap** (`tools/lap.js`) | New driver: all nine cars, about 45 s, sideways for about half of the lap, nearly always without touching a cone. The replay films it with the map's own cameras. Results per car: [game-results.md](game-results.md#laps-on-seven-swings) |
| **The promo film** ([film/](../film/README.md)) | New version of 29 December: 80 seconds from real replays, now with Tidebreaker and Static, their cabins and their own flying-parts scene. Our own graphics and music, and the engine sound of the game. The DeLorean is not in it. Made by scripts, so it can be made again. The film itself is not in git. Nobody has listened to it yet, the sound was only measured |
| **F40 liveries** | Seven for the wide body, drawn at 4096 pixels, #27 in real metallic paint. Numbers and words are whole on doors and bonnet, stripes run on over the kit. All seven seen in the game |
| **RX-7 and F40** | More detail, and the faults from an independent check repaired: headlights, fangs and exhaust of the F40, rear end, lamps and tyre sizes of the RX-7. Seen in the game by day and in the dark. On 28 December also the nose of the F40 (red rib, black corner, mirrors, screws and strakes, red window edge of #32) and the windscreen and front arches of the RX-7 |
| **Tyre smoke and tyre marks** ([visuals/fx](../visuals/fx/README.md)) | Our own pictures and numbers. Every drift smokes now, a clean lap does not. Old rubber lies on the course of Drift Yard. Seen in the game by day and in the dark |
| **Better picture** | ReShade with a look for driving and one for photos. 144 frames per second with and without the driving look |
| **Traction control switch** (`traction-control.cmd`) | Double-click, on or off for all cars. Seen in the game with the F40: on, the rear wheels hardly spin, off, it goes sideways. It is off |
| **Direct start** (`tools/go.js`) | Any car on any track in about 25 seconds, without clicking through menus |
| **Film from straight above** ([how](../film/README.md#from-straight-above)) | The green Mustang's lap of Drift Yard on 31 December, seen from right above the car: one lap in 45.70 s, no cone. Made from 40 still cameras that are only borrowed for the take, nothing is installed. Checked by measuring, nobody has listened to the sound yet |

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
| Cars | All sixteen are in the class Drift with name, picture and livery, and drive |
| Slides | In a 12 second test the script held RX-7, BMW, Escort, Mustang and GT-86 until the end, for 7 to 9 seconds. R34 6, F40 and easy MX-5 more than 4 |
| Against a stock car | The game's own BMW 1M never got sideways in the same test |
| RX-7 | Our own body, green livery, wheels and lights are right |
| F40 | Wide body, our own liveries, our own gold wheels with twelve arms. All seven liveries were seen in the game |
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

- **Supra and Eclipse** [game] Both load, drift and drive clean laps, [numbers](game-results.md#supra-and-eclipse-first-runs-28-december-2026). New bodies, cabins, wheels and paint are being made. Open: those in the game, full lock, lights at night, the borrowed engine sounds, and the last change of power and gears. [Models and drift setups](../kit/street/README.md)
- **How the cars feel to a person** on a gamepad or a wheel. All slides so far were driven with the keyboard, most of them by a script.
- **88 mph effect** [game] Made new on 28 December and driven in the game by day, at night, in slides and from five cameras, at a steady 144 pictures per second. It starts with the desktop icon, and shared memory is on. Open: other screen sizes, and a look at the repaired front parts at full steering lock. [How it works](../kit/delorean/fx/README.md), [what the game showed](game-results.md#the-new-effect-in-the-game-same-day)
- Escort, R34 and Mustang: the front wheels at full lock above 65 km/h. All three were steered fully at 130 to 150 km/h without a jolt, but at that speed the game does not turn the wheels all the way.
- RX-7: a hard bump at full lock. By calculation the front tyre is free up to 42 mm above its drawn place, and touches the fender by up to 4 mm at 50 mm. The wheel probably never gets there.
- Tyre smoke: rain, a full grid, and stock cars in fast bends. The new slip limits count for every car.
- F40: whoever had chosen the stock red "Team France #40" should get "Drift Classic #48". Read from the files, not tried.
- The lap script is not perfect: the GT86 touched 12 cones in one lap, the F40 one cone in two of ten.
- Drift Long Beach: the hairpin and FINISH.
- Drift Lot: the lap time, and cones after a restart.

## Tests that pass today

Tuning 14,051 checks. Installer 27. Liveries 857. Menu pictures 158. Sound banks: all. Guided session 103. Drift Yard, meshes, archives, tracks, F40 kit, RX-7 body: all.

How to build everything again, in the right order: [README.md](README.md#build-everything). How to test: [testing.md](testing.md).
