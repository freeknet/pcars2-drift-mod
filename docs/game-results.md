# What the game showed (27 December 2026)

Everything on this page was seen or measured in the real game, version 7.1.0.1.1108 (AVX). There were three rounds on the same day. All were driven with the keyboard, by the assistant and by a script. What is still open is in the last section.

## In short
- All nine cars load in the game. The eight older ones have been driven in all tests, the DeLorean in the donut test, in laps and in the tests to the right.
- All four drift tracks load and can be driven: Drift Lot, Drift Yard, Drift Long Beach, Drift Silverstone.
- Alt+Tab works when the game is started with the "PCARS2 Drift" icon.
- Round 2 found two faults in the cars. Both are fixed. In round 3 **no car stopped dead any more**, and the easy MX-5 changes up earlier.
- The stock BMW 1M never got sideways in the same test. Ours is at 60 degrees after one second.

## RAM 3500 of 2026, 31 December 2026

Drift Yard, 16:00, driven by the test scripts with the driving keys, 2560x1440. It loaded and drove at the first try. Three things were repaired after the first drive, and the tests were repeated.

| Test | First version, 850 hp | Now, 1,000 hp and other gears | The 2019 truck |
|---|---|---|---|
| Holding a slide | broke off after 1.6 s, the front pushed wide | more than 9 s until the test ended, 17 to 25 degrees, up to 78 km/h, no spin | 7.7 to 8.8 s, 21 degrees |
| Full throttle and full steering at 70 km/h | 15 degrees after 1.06 s, 45 after 1.71 s | 0.72 s and 1.32 s | 0.67 s and 1.17 s |
| Handbrake and full steering at 70 km/h | 30 degrees after 0.90 s, 60 after 1.25 s | 0.89 s and 1.24 s | 0.88 s and 1.22 s |
| Sliding lap of Seven Swings | 51.59 s, sideways 23 %, no cone | 49.99 s, sideways 32 %, no cone, and 48.99 s in the last film | 49.59 s, no cone |

- **Gears.** First and second were so close together (76 and 82 km/h) that first pushed hardly more than second: 1.53 against 1.42 times the grip of the rear tyres. Now first pushes 1.95 times and second reaches 96 km/h.
- **Paint.** The grey of 29, 32, 37 looked black in the game. Now 48, 51, 56.
- **Dark dashes on the back of the cab, left side.** The inner lining of the cab corner lay in the same plane as the back wall. The 2019 truck had the same fault. Repaired in both (`kit/ram/skin.js`).
- **Wheels in the wrong place.** In the film the rear wheel stood 42 cm too far forward in its arch. The donor draws its wheels at the bones of its skeleton, on its own axles. The 2019 truck had the fault too, and by 2 to 5 cm the five cars from the 288 GTO. Repaired in all seven by taking the wheels off the skeleton: [own-body.md](own-body.md#wheels-and-wheelbase).

Lean in the first version: 2.6 degrees for each g, 4.0 at most. Springs and bars did not change afterwards. The wheels stand about 1 cm in the road, 2.7 cm at most during the lap.

## RAM 3500, 31 December 2026

Drift Yard, driven by the test scripts with the driving keys, 2560x1440. It loaded at the first try, stands low on its wheels as planned, and the driver, lamps, badges and tyre smoke are right. Two faults the owner saw while watching, both measured and repaired:

| Fault | Cause | Before | Now |
|---|---|---|---|
| Leans like a boat | Soft off-road springs of the donor truck | 8 degrees per g, 9.5 at most | 2.0 degrees per g, 3.9 at most |
| Wheels dig into the road | Tyre pressure of a light truck under 3,000 kg. The game presses the tyre flat in the physics, but draws it round | 5.8 cm deep at rest, 8.1 in a slide | about 1.3 cm at rest, 2.8 in a slide |

| Test | Result |
|---|---|
| Handbrake and full steering at 70 km/h | rear wheels locked after 0.11 s, 30 degrees after 0.88 s, 60 after 1.22 s |
| Full throttle and full steering at 70 km/h | 15 degrees after 0.67 s, 45 after 1.17 s |
| Holding a slide | 7.7 to 8.8 s until the test ended, no spin, about 60 km/h, 21 degrees |
| Sliding lap of Seven Swings, filmed | 49.59 s, no cone |

The first three tests ran between the repairs. The final state, with the larger tyre of the physics and a final drive of 7:5 instead of 3:2 to make up for it, was driven in the filmed lap only.

**A fault in the test script** turned up as well: on the run-up `test-driver.js` steered away from its line instead of back to it. The other cars reached 70 km/h before it mattered. Repaired. Older results stay valid, because the tests begin after the run-up.

The depth comes from `mTyreHeightAboveGround`. The Mustang Boss 427 shows 3.3 cm at rest, so the other cars stand a little in the road too. Not changed.

## Ford Mustang Boss 427, 30 December 2026

Drift Yard, driven by the test scripts with the driving keys, 2560x1440. It loaded and drove at the first try. 144 pictures per second by day (15:00, 17:00) and at night (21:00).

| Lap of Seven Swings, sliding, from a standing start | Time | Cones | Sideways | Mean angle | Farthest off the line |
|---|---|---|---|---|---|
| First run | 45.60 s | 0 | 58 % | 23 degrees | 0.9 m |
| Second run, after the repairs | 45.54 s | 0 | 58 % | 23 degrees | 0.8 m |
| Third run, filmed as a replay with the cameras of the map | 45.65 s | 0 | | | |

That is the largest share sideways of the street cars so far. In the donut test it turned 115 degrees a second on the spot.

On 31 December it drove one more lap for the [film from straight above](../film/README.md#from-straight-above): 45.70 s, no cone. Tyre smoke is drawn when the camera is 80 or 150 m up, but not at 300 m.

Works: name and menu picture, all lamps by day and at night, the hands on the steering wheel, the red rings of the dials, the needles for speed and revs. The driver's helmet clears the roof.

**Faults seen, all four repaired and looked at again**

| Fault | Cause | Now |
|---|---|---|
| Large white spot of sun on the boot lid | The green lacquer was not sharp enough in the gloss picture, so the sun became a wide oval | Gloss 246 instead of 200, stronger reflection. The spot is gone. The paint still mirrors less than on the photo |
| The grille was one black hole, only its hoses showed | Black bars in front of black | Bars in dark metal, hoses in black |
| Strip of sky above the cage, seen from the seat | The black print of the windscreen shows from outside only | It has a back now |
| The horse on the steering wheel looked like a spider | Too few points | The horse of the grille badge |

Not looked at: the horse on the steering wheel and the closed strip of sky after the repair in daylight, the gear lever while it moves, the car on other tracks, its damage. Nobody has judged the sound by ear yet.

## Orange Supra and green Eclipse, 29 December 2026

Drift Yard, driven by the test scripts with the driving keys, 2560x1440. Both cars load with the right name and menu picture. They look whole from outside and from the cockpit, by day (17:00) and at night (21:00). 143 to 144 pictures per second.

One sliding lap of Seven Swings each, from a standing start:

| Car | Lap | Cones | Sideways | Mean angle | Farthest off the line |
|---|---|---|---|---|---|
| Orange Supra | 45.13 s | 0 | 51 % | 24 degrees | 2.1 m |
| Green Eclipse | 45.40 s | 0 | 46 % | 23 degrees | 1.8 m |

The sound of both laps was recorded. It has no gap while the car drives. Nobody has judged it by ear yet.

**Faults seen, all three fixed and looked at again in the game**

| Fault | Cause | Now |
|---|---|---|
| The red glow of the tail lamps sat 7 to 20 cm beside the lamps, on Tidebreaker next to the wing | The builder took the middle of all red parts, also of side reflectors, wing lights and rain lights | Only the real tail lamps count. Right on all four street cars |
| Jagged edge of light on the orange front bumper, under the mesh | The surface turns there within single large triangles | More rows where it turns |
| Jagged white streak beside the number plate of the green car | The same | More columns in the side wall of the recess. A thin, clean highlight is left |

At night both cabins are very dark apart from the gauges, like in the other cars.

## The DeLorean at 88 mph, 28 December 2026

Codex's time travel effect and the new lights and cabin parts, driven by a script and filmed from the screen at 2560x1440. Places: Monza by day, Fuji at 21:00, Drift Yard by day and at night. What the effect is: [PARTS.md](../kit/delorean/PARTS.md#time-travel-at-88-mph).

**Works**

- The effect came at 88.0 to 88.2 mph in every run, by day and at night, after 130 to 210 m from a standstill. On Drift Yard 140 m are enough, straight on from the start.
- A second jump in the same run: braked to 73 mph, faster again, fired again 3.5 s after the first. Speed that wobbles round 88 (down to 85.4) does not fire twice.
- `PCARS2 Drift 88.cmd` starts the game and the effect, and nothing stays open after the game closes. Driven past 88 this way once, with shared memory on.
- Seen from the chase camera the lightning, flash, sparks and fire sit on the car when it drives straight.
- Head, tail and brake lamps, blue light strips, time display and switches light up at night.
- Handling is as before: handbrake to 30 degrees 0.66 s, to 60 degrees 0.92 s, full throttle to 15 degrees 0.70 s. A lap of Seven Swings 44.8 s, no cone, 54 % sideways. The held slide lasted 6.7 s and ended in a spin (one run, no older one to compare).

**Faults**

| Fault | What one sees | Cause |
|---|---|---|
| Shared memory is off in the owner's settings | No effect at all. The hint stands in a small window behind the game | Option in the game, Options, System |
| Lightning stands still | Half a second shows only 3 different pictures, the first 0.1 to 0.2 s late. The game itself runs smoothly | Drawing one picture takes 160 to 180 ms, nearly all of it for the soft glow |
| Effect beside the car in a slide | The car moves one way on the screen, the effect a little the other way, and it does not follow | Sign in `Jump.cs`, and the angle is sent only once |
| Red glow of the tail lamps in the wrong place | 14 cm too far out and 5 cm too low, so it lies on the bumper and beside the car | `glows()` in `build-body.js` takes the middle of all parts marked `tail`, and the side markers on the wings are marked so too [code] |
| Bumper camera and driver's view | Lightning round a car that is not there, fire on the dashboard | Made for the chase camera only, as PARTS.md says |
| Pause during the effect | It is gone and does not go on | Made so |
| Speed display, needles | Stay at 00 and at rest, also at 87 mph | Fixed parts, as PARTS.md says |

Not tried: other screen sizes (calculated: too wide on screens that are not 16:9), Alt+Tab during the effect, a pad, reversing lamps.

**Since then** the effect has been made new as a part of the picture ([how it works](../kit/delorean/fx/README.md)), and the tail glow and eleven small flaws of the add-on parts were repaired. That answers every line of the table except the speed display.

### The new effect in the game, same day

Drift Yard at 16:00 and 22:00, 2560x1440, driven by the test script and filmed from the screen.

- Fires at 88 mph in every run, straight on and in slides to both sides up to 24 degrees. Lightning, flash, shadow, sparks and fire stay on the car, the fire follows the wheel tracks and glows through the tyre smoke. A second jump came 3.5 s after the first. In the pause menu it hides, and goes on afterwards.
- Chase camera, bonnet, cockpit, wide cockpit and bumper were each driven through a jump. In the bumper camera ReShade has no usable depth, so there the effect takes a flat road 61 cm below the camera.
- At night flash and fire light up the road and the tail of the car. The red glow sits on the lamps, the blue strips shine.
- 144 pictures per second before, during and after a jump, the longest gap 7.3 ms. The load of the graphics card goes from 43 to 55 % (RTX 4080, car standing still, two jumps).
- The desktop icon starts game and effect, the game comes to the front, and the effect program ends with the game. Shared memory is now on in the owner's own settings, and the game delivers data with them.

The effect also draws over the speedometer and the lap display, because ReShade gets the finished picture. Not tried: other screen sizes, Alt+Tab during a jump, a jump driven with the pad, the repaired front parts at full steering lock.

## Supra and Eclipse, first runs, 28 December 2026

Drift Yard, by day, driven by the test scripts with the driving keys. Both cars load, start, drive and look whole from the chase, bonnet and cockpit cameras. Gauges, wipers, mirrors and the driver's hands sit right. Each drove a clean lap of the 937 m course from a standing start without touching a cone: Eclipse 56.6 s, Supra 56.2 s.

The Eclipse held a slide for 9.0 s with its first setup. **The Supra spun after 0.6 s.** Two causes: only 44 degrees of steering lock (the cars that hold have 48 to 65) and a handbrake that threw it round too hard. First and second gear were also nearly the same length in both cars.

| Car | Setup | Handbrake to 30° / 60° | Full throttle to 15° / 45° | Slide held |
|---|---|---|---|---|
| Supra | first | 0.72 / 1.00 s | 0.76 / 1.49 s | 0.6 s, then a spin (two runs) |
| Supra | lock 52, weaker handbrake, less yaw inertia, gears of the 288 GTO | 0.67 / 0.94 s | 0.67 / 1.65 s | 3.8 s (two runs). The hard entry swings to 100°, the car catches itself, then a steady 24° up to 80 km/h |
| Eclipse | first | 0.76 / 1.06 s | 1.03 / 1.70 s | 9.0 s |
| Eclipse | lock 50, gears of the 288 GTO | 0.76 / 1.05 s | 0.97 / 1.78 s | 5.0 s, broken by a gear change |

After these runs the Supra got 540 instead of 455 hp and both cars got shorter gears, because their push in second and third was below that of the other drift cars. **Not driven yet with those last values.**

**The rev limiter.** `RevLimitLogic` in the engine file is the width of the bounce in rpm [game]. Measured in a slide in second gear:

| Value | Revs swing over | |
|---|---|---|
| 50 (nearly all stock cars) | about 50 rpm | flat drone |
| 90 | about 80 rpm | |
| 250 (stock Lotus 49, now Supra and Eclipse) | about 240 rpm, 12 times a second | hard bounce |

Not judged yet: how the borrowed engine sounds and the new limiter sound. A script cannot hear.


## Own engine sounds and the graphics tests, night of 28 December 2026

**Sound.** Both banks of our own play in the game: idle, pull, gear changes, the banging limiter, pops on lift. Recorded with `film/sound.ps1` while `test-driver.js` drove a launch and a held slide, then lined up with the recorded revs. Levels only while the car was on the limiter:

| Car | Loudness of the slide | Between bang and gap | 3 to 8 kHz in the gaps |
|---|---|---|---|
| Eclipse | -12.0 LUFS | 14.8 dB | -38.5 dB |
| Supra, sound file of the Skyline R34 | -18.0 LUFS | 9.0 dB | -30.4 dB, a steady hiss |
| Supra, sound file of the Evo IX, turbo at 1 | -13.0 LUFS | 14.7 dB | -37.8 dB |

How that came about: [sound.md](sound.md). With their last power and gears the Supra held the slide for 6.6 s in all three runs and the Eclipse for 5.4 s. The Supra spun at the end of two of its three runs.

**Graphics**, RTX 4080 at 2560 x 1440, 144 pictures per second in every row:

| Tried | Load of the card | Seen |
|---|---|---|
| `Drift-Drive.ini`, before | about 55 % | |
| Supersampling 1 in the game's settings, effects 3 | 61 to 63 % | A little calmer edges. Stays on |
| `Drift-Max.ini`, bounce light | not measured | No difference to be found in the pictures |
| The same, three to five times as strong, with ambient shade | 79 to 81 % | Still none on Drift Yard: there is nothing near the car that could throw light back |
| The same with mirrored ground | 78 % | None on dry ground |
| Archives `look` and `tarmac` | as before | Sky a little bluer, road a little greyer |
| Archive `wet`, F40 in the rain, on and off | as before | Puddles are brighter and mirror the sky clearly. Stays on |
| F40 with baked shade and liveries drawn at 4096 pixels | 144 pictures per second | #27, #73, #32 and #06 load. #27 is the first livery with its own loose material files: real metallic paint |

## Tyre smoke and tyre marks, 28 December 2026

F40 on Drift Yard at 16:00, a donut and a held slide, driven by `tools/test-driver.js`. How it is made: [visuals/fx](../visuals/fx/README.md).

| Run | What was in the game | What one saw | New states a second, donut / slide |
|---|---|---|---|
| Probe | everything red | smoke and marks were red, so the game takes our files | 53 / 128 |
| 1 | our numbers, the game's smoke picture | thick at once, but it filled the car and shone white through the open tail | 121 / 139 |
| 2 | smoke starts behind the tyre, new marks | car stays clear, dark rings on the ground, dark cracks in the smoke near the wheel | 143 / 119 |
| 3 | our own smoke picture as well | soft billows without cracks | 133 / 144 |

One run each, so small differences in the last column mean nothing. The low number of the probe was not looked into.

- **Night**, Mustang 1966 at 22:00: the smoke is dark where no light falls and pale in the headlights.
- **Drift laps on Seven Swings**, F40. With the game's own slip limits: 44.7 s, 0 cones, and no smoke in the bends at 40 to 55 mph. With ours: 44.5 s, 1 cone probably touched, and smoke all through the same bends.
- The old rubber painted on the course shows as wanted. No flicker was seen in the stills.
- **Clean lap on Seven Swings**, GT86, no drifting, 28 to 47 mph in the four stills: 55.5 s, 0 cones, no smoke in any of them. So the lower limits do not make normal driving smoke there.
- Not tried: rain, a full grid, stock cars in fast bends (they could smoke too easily now).

## F40 nose and RX-7 windscreen, 28 December 2026

Looked at in the game's own opening shots (front, side, rear from close up) at 16:00 on Drift Yard, and for the RX-7 also in the replay of a drift lap.

| What | Seen |
|---|---|
| F40, bonnet opening, all six liveries | Rib and end walls have the colour of the bonnet beside them. No red rib on #32 any more. The light spot on the rib is the sky in the paint |
| F40, front corners, all six | No black triangle, no dark wedge on the splitter. The black seal meets the bumper |
| F40, mirrors and windscreen strip, all six | Mirrors in one colour from the front, no wedges on the pillars |
| RX-7, windscreen | No line of light beside the white strip. A thin black rubber line runs round the glass |
| RX-7, front tyres | One drift lap, 44.2 s, 0 cones. In the stills of the replay the steered tyre stays under the fender |

An independent check of that repair found four faults more. They were repaired the same day and looked at again in the opening shots of #32, #73 and #48:

| What | Before | Now |
|---|---|---|
| F40, lower end of the black seal | ran on 3 cm past the painted corner as a dark point | ends where the paint ends, on both sides |
| F40, painted strakes on the ends of the splitter | their feet and screws had sunk into the sheet, two screws cut into each other | stand on their bolted foot, three screws in a row |
| F40, lowest screws of the front fangs | stuck out 3 mm over the front edge | sit on the side of the fang |
| F40 #32, edge behind the rear side window | a long red triangle in the black pillar | black like the pillar. On #73 it is red like the pillar |

Not looked at: the inner lip of the front fender, which had the paint of the wing fin in the files and has that of the bonnet now. The mirrors of the F40 from behind, the lower corners of the RX-7's windscreen from close up, a kerb or a hard bump at full lock.

## Laps on Seven Swings

**Night of 28 December 2026, new driver:** 12 laps with six cars, no cone touched. Sliding laps take 43 to 45 s and are 38 to 68 % sideways, clean laps take 56 s. The table is in [own-map.md](own-map.md#driving-a-lap-by-itself). The replay of these laps, filmed by the map's own cameras, shows the car on the whole lap.

**Later that night, while filming**, one sliding lap each, cones counted with the real size of the car:

| Car | Lap | Cones | Sideways |
|---|---|---|---|
| F40, ten laps by day, sunset and night | 44.4 to 45.2 s | 1 in two laps (both at x 170, z 92), 0 in the others | 44 to 59 % |
| RX-7, four laps | 44.1 to 44.4 s | 0 | 53 to 59 % |
| RX-7 in the rain | 45.7 s | 0 | 54 % |
| DeLorean, four laps | 44.8 to 45.1 s | 0 | 52 to 55 % |
| BMW 1M | 43.6 s | 0 | 63 % |
| Mustang | 46.8 s | 0 | 67 % |
| MX-5, easy | 44.5 s | 0 | 46 % |
| Escort, R34 | 45.0 and 44.8 s | 0 | |
| GT86, two laps | 43.2 and 44.4 s | 0 and **12**, in the last two bends | 65 % in the first |

**Night to 29 December**, for the new film, one sliding lap each, no cone touched in any of them: RX-7 with its sharper paint and new cabin 44.28, 45.59 and 44.10 s, R34 44.65 s, Escort 45.48 s, Mustang 47.00 s, F40 in the green #15 44.98 s. Early on 29 December, with their finished bodies: Tidebreaker 45.05 s by day and 44.90 s at sunset, Static 45.27 s at sunset and 45.45 s at night, again no cone. Both cars ran at 143 to 145 pictures per second at 17 and 21 o'clock, from outside, in the cockpit and while drifting.

So the driver is good, not perfect: the GT86 lost the line once and drove the same lap at the same hour without a cone twenty minutes later.

What follows are the laps of the evening before, **with the old driver**:

The cone course on Drift Yard, 937 m, driven by `tools/lap.js` with the game's driving keys. Dry, one lap per line, from a standing start. The script times the lap itself. Cones are worked out from the place of the car, because the game does not tell. Nobody spun or got stuck.

| Car | Style | Lap | Cones touched | Sideways | Mean angle | Farthest off the line |
|---|---|---|---|---|---|---|
| RX-7 | clean | 52.6 s | 0 | 0 % | | 1.0 m |
| F40 | clean | 54.0 s | 0 | 0 % | | 0.9 m |
| DeLorean, torque x1.3, without the kit | sliding | 47.7 s | 0 | 32 % | 28 degrees | 4.7 m |
| DeLorean, earlier body with torque x1.42 | sliding | 48.0 s | 0 | 30 % | 31 degrees | 5.5 m |
| RX-7 | sliding | 53.8 s | 6 | 35 % | 30 degrees | 11.1 m |
| F40, two laps | sliding | 54.8 and 53.3 s | 4 and 5 | 28 and 37 % | 28 and 27 degrees | 4.8 m |
| Escort | sliding | 50.9 s | 7 | 40 % | 29 degrees | 6.0 m |
| RX-7, `--speed 0.92 --tune off=1.2,edge=15` | sliding | 58.4 s | 14 | 22 % | 29 degrees | 8.6 m |
| F40, same options | sliding | 65.1 s | 9 | 24 % | 30 degrees | 11.7 m |

- **Slower is worse.** With less speed the slides collapse, the car straightens and runs wide.
- An earlier version of the driver took the RX-7 round in 46.5 s with no cone, but only 23 % sideways. The same version touched 9 cones with the F40.
- The cones at x 208, z -83 and at x 199, z -10 were touched most often, by three cars.

## Night round: how the rebuilt cars look

Between 22:30 and 23:15, Drift Yard, by day (16:00) and in the dark (22:00). Looked at in the game's own opening shots (front, side and rear from close up), from behind, and in the inside views.

| Car | Seen |
|---|---|
| **F40**, all six liveries | Numbers on doors and bonnet are whole. No body colour in the headlights, smooth fangs, clean end plates. The exhaust glows evenly, by day and in the dark. The cockpit view is whole, and the livery goes on inside |
| **RX-7** | Straight bumper edge, smooth corners, no patch on the rear fender. In the dark: headlamps, tail lamps, side markers and number plate lamps are lit. The reversing lamps come on in reverse gear. The cockpit view is whole. It has the dashboard of the stock Radbul |
| **DeLorean**, Part III drive-in car | Body, whitewalls, lamps and the box on the bonnet look right. The cabin has its dashboard, time display and wiring, by day and in the dark. The bonnet camera looks over the box |

- **The headlights come on by themselves** in the dark, in all three cars.
- **Traction control switch**, F40, test `power`, one run each. Off: 45 degrees after 1.68 s, rear wheels at 1.45 times slip. On: never reached 15 degrees, 0.26. So the switch works. It is off again.
- **Two picture patches** (`visuals/patch.js`): finer reflections made no difference one can see, other colours made the sky a little bluer. The game's data then came 137 times a second instead of 142. Both stay out.
- **Drift Yard:** the chequered band, START, and the green and red cones at the line are clean and easy to read.

**After midnight:** the blue line on the door of #48 is gone. The front arch of the F40 is clean from close up, seen in the replay: even gap, rivets, vents, no red strip. The RX-7 keeps its banner, stripes and front lip at a distance. On #32 the walls of the small nose vent were red in the black stripe. They are painted black now, not yet seen in the game. The rib in the big bonnet opening stays in the base colour, because our wide fender uses the same place of the paint sheet.

### To the right

Handbrake, throttle and steering tests to the right, one run each from 70 km/h. No car stopped dead. Seconds until the rear wheels lock and until the car stands at an angle:

| Car | Rear wheels locked | Handbrake 30° | Handbrake 60° | Throttle 15° | Throttle 45° |
|---|---|---|---|---|---|
| Escort | 0.19 | 0.67 | 0.94 | 1.14 | 2.63 |
| R34 | 0.18 | 0.74 | 1.02 | 0.71 | 1.37 |
| Mustang | 0.11 | 0.70 | 0.97 | 0.64 | 1.27 |
| GT86 | 0.22 | 0.70 | 0.97 | 0.56 | 1.07 |
| MX-5, easy | 0.24 | 0.73 | 1.01 | 0.98 | never |
| RX-7 | 0.30 | 0.78 | 1.08 | 0.72 | 1.57 |
| F40 | 0.19 | 0.69 | 0.97 | 0.85 | 1.67 |
| DeLorean | 0.24 | 0.66 | 0.92 | 0.71 | never |

## Loading, evening round

All nine cars were started with `tools/go.js` and stood on the track after 19 to 28 seconds: eight on Drift Yard or on one of the other three drift tracks one after another, and the F40 once with each of its six liveries.

## Rounds 2 and 3, afternoon and evening: the tuned cars and two new tracks

Round 3 is the retest after the two fixes: seven cars on Drift Yard, one run of each test, always to the left. The RX-7 needed no fix and was not driven again.

Game in a window without a border, started with the "PCARS2 Drift" icon. Speed, angles and wheel speeds come from the game's shared memory. `tools/test-driver.js` works the keys, so every run starts at the same place and speed, and repeats within about 0.02 s. How to run it: `docs/testing.md`.

### Handbrake and throttle

Handbrake test: full steering and handbrake at the same moment, straight from the run-up. Throttle test: full steering with full throttle, no handbrake. All times are seconds from the first key. "Locked" means the rear wheels turn slower than a tenth of road speed.

| Car | Start speed | Rear locked | 30 degrees | 60 degrees | Throttle: 15 degrees | Throttle: 45 degrees | Recording |
|---|---|---|---|---|---|---|---|
| BMW 1M | 70 km/h | 0.26 | 0.69 | 0.95 | 0.60 | 1.40 | `bmw-rods` * |
| GT-86 | 70 km/h | 0.30 | 0.72 | 1.01 | 0.55 | 1.08 | `gt86-yard` * |
| RX-7 | 65 km/h | 0.35 | 0.81 | 1.11 | 0.62 | 1.26 | `rx7-first`, Drift Lot * |
| F40, round 2 | 70 km/h | 0.26 to 0.29 | 0.70 | 0.99 | 0.57 | 1.09 | `f40-new`, Drift Lot * |
| F40, round 3 | 70 km/h | 0.19 | 0.70 | 0.97 | 0.90 | 1.79 | `f40-yard` |
| R34 | 70 km/h | 0.20 | 0.74 | 1.03 | 0.65 | 1.42 | `r34-yard` |
| Mustang 66 | 65 km/h | 0.22 | 0.72 | 0.99 | 0.90 | 1.58 | `mustang66-yard` |
| Escort | 60 km/h | 0.18 | 0.72 | 0.99 | 0.70 | 1.53 | `escort-rods`, 17:59 |
| Easy MX-5 | 65 km/h | 0.22 | 0.76 | 1.04 | 0.88 | 3.46 | `mx5-shift` |
| Easy MX-5, old shift point | 60 km/h | 0.34 | 0.78 | 1.09 | 1.06 | never, the slide died | `mx5-yard` * |
| **Stock BMW 1M StanceWorks** | 65 km/h | never | never | never | never | never | `stock-bmw-stanceworks` |

Drift Yard, if nothing else is said. The F40 and the RX-7 had two or three runs each in round 2.

**Do not compare a row with * to one without.** With * the run-up was at full throttle, so the rear wheels were often spinning already when the test began. After those runs the script was changed: it now eases off when they spin. The F40 shows the difference. In round 2 its engine turned at 6,370 rpm at the start of the test, in round 3 at 4,900. That is most likely why it comes round later on the throttle now.

- **The handbrake now does its job.** In the old F40 the rear wheels stood still 0.45 s after the pull. Now it takes 0.18 to 0.37 s in all eight cars. The longest was the RX-7 in a later run on Drift Yard.
- **Traction control:** the RX-7 and the BMW kept full throttle up to 70 degrees of slide, at about 56 km/h, with the rear wheels at about twice road speed. So it stayed out of it.
- **In the F40 it did not, at first.** In both throttle tests of round 2 the throttle was cut from about 55 degrees on, at 80 km/h. That car still had the old setting (`TractionControlFallOffSpeed` 45). With 56, as in all cars now, the throttle stayed fully open to the end of the test at 70 degrees, at 71 to 84 km/h.
- **The easy MX-5 really is the gentle one.** On the throttle alone it takes 3.5 s to 45 degrees, the others 1.1 to 1.8 s.
- **Donut in the BMW:** full steering and full throttle from walking pace. It turns 60 degrees per second at about 20 km/h.

### Against a stock car

The game's own BMW 1M StanceWorks, same script, same place, same game settings, from 65 km/h:

| | Stock BMW 1M | Our BMW 1M |
|---|---|---|
| Handbrake and full steering | rear wheels never lock, largest slide 3 degrees | locked after 0.26 s, 60 degrees after 0.95 s |
| Full throttle and full steering | largest slide 8 degrees | 45 degrees after 1.40 s |
| Holding a slide for 12 s | never starts to slide | 8.9 s, until the test ended |

On the throttle, the game's traction control is a big part of the difference: it kept cutting the stock car's throttle, down to a third. In our cars it stays out of the way. From walking pace in first gear the stock car does come round.

### Holding a slide

The script pulls the handbrake, then steers against the slide and works the throttle to stay near 35 degrees. It gets 12 seconds. "Longest hold" is the longest time without a break between 12 and 65 degrees.

| Car | Longest hold | What happened |
|---|---|---|
| Escort | 9.3 s | Slid until the test ended |
| Mustang 66 | 9.3 s | Slid until the test ended |
| RX-7 | 9.1 s | Slid until the test ended, mostly between 15 and 25 degrees, up to 80 km/h |
| BMW 1M | 8.9 s | Slid until the test ended. With the old tie rods it slid for 0.54 s, then stopped dead |
| GT-86 | 7.3 s | Slid until the test ended, up to 97 km/h. A change of gear had broken the slide once before |
| R34 | 6.2 s | Went straight again slowly, at 85 km/h |
| F40 | 4.6 s | Went straight again after the script lifted, at 80 km/h. In round 2 it was 4.75 s, twice |
| Easy MX-5 | 4.3 s | The same. With the old shift point 2.7 s from 60 km/h and 3.9 s from 70 |
| Stock BMW 1M | 0 | Never slid |

**The limit of this test:** the script lifts to less than half throttle when the car is 8 km/h faster than at the start. In the easy MX-5, and probably in the F40, that ended the slide, not the car.

In round 2 the F40 left Drift Lot through the grandstand and hit the wall behind it, in both runs at the same place. The spins after that do not count. Since then this test is driven on Drift Yard.

This is a simple script on keys, not a good driver. It shows that a car can be held, and lets two versions of a car be compared. The verdict of a person on a pad or a steering wheel is still open.

### Pulling away

From standstill, full throttle, on Drift Lot. Mean of two (RX-7) or three runs (F40).

| Car | 0 to 60 km/h | 0 to 60 mph |
|---|---|---|
| F40 | 2.84 s | 4.29 s |
| RX-7 | 2.98 s | 4.52 s |

The menu estimate for the F40 is 4.1 s to 60 mph, so it is close.

### Two faults found, both fixed

| What we saw | Cause | Fix | Tested again |
|---|---|---|---|
| **Cars stop dead or jump near full steering lock, on open tarmac.** It happened in all five BMW runs that tried to hold a slide, on both tracks, and in the handbrake run of the Escort, always at 0.9 of the lock or more. In the owner's own drive the BMW went from 112 to 0 km/h within one sample, at 65 degrees of slide and 0.9 of the lock | With the lock raised to 60 degrees, the stock tie rods bring the front suspension close to a dead point. A small move of the rack then throws the wheel. The R34 and the 1966 Mustang have the same fault on paper | New tie rod points for the BMW, Escort, R34 and Mustang 66. The builder now refuses a car like that. Numbers: `docs/handling.md`, "The steering dead point" | **No sudden stop in any run of any car.** All four went to full lock in the handbrake and in the hold test. The BMW also did it at 110 km/h, to both sides |
| **Slides die in the easy MX-5.** The automatic gearbox stayed in first gear up to 8,290 rpm, although the power peaks at 5,500 | The Radbul's shift point is 97.5 percent of the limiter. Our engine is past its best long before that | Shift point lowered to 76 percent, about 6,460 rpm (`UpshiftAlgorithm`) | **Better.** It changes up at 6,450 rpm on the straight and reaches 45 degrees on the throttle, which it never did before. While the wheels spin it still stays in first, up to about 7,850 rpm |

`CollisionOffset` was the first suspect for the sudden stops. Changing it did not help, so it is not the cause.

The retest was at full lock only up to about 40 km/h. That is where the script had its stops before. So the owner's case, 112 km/h, was driven afterwards: full throttle and full steering at top speed, on Drift Yard, one run each.

| Car | Steering | Speed at the start of the turn | Widest slide | Wheels at full lock up to | Sudden stops |
|---|---|---|---|---|---|
| BMW 1M | left | 168 km/h | a full spin | 111 km/h | none |
| BMW 1M | right | 149 km/h | a full spin | 109 km/h | none |
| R34 | left | 135 km/h | a full spin | 65 km/h | none |
| Mustang 1966 | left | 128 km/h | a full spin | not reached | none |
| Escort | left | 154 km/h | 19 degrees | not reached | none |

At high speed the game turns the front wheels only part of the way, so the wheels come to full lock late in the spin, or not at all. In two of the drives the car then ran into the building at the edge of the lot (x 263 to 273, z 179). The recordings show those hits as stops.

### The RX-7, our first complete body
Loads, has the right menu page, and body, green livery, wheels and lights look right on the track. The pop-up lights are always up and there is no damage model. That was planned, see `docs/own-body.md`.

### Tracks

| Track | Seen in the game |
|---|---|
| **Drift Yard**, our own map | Loads in under 30 seconds the first time and in about 7 after that. All nine cars were driven here. The outer wall is solid at full speed. About 140 frames per second. Tyre smoke works, tyre marks are faint. The race display has no lap map. In rain it gets wet, with drops on the windows, and the F40 did its donut there. Not tested: night, replay |
| **Drift Lot** | Loads and drives, about 143 frames per second. The grandstand and the trucks have no collision: the car drives into them. About 12 m behind the grandstand is a solid wall that is part of the stock track |

The Yard first loaded for ever. The replay cameras store half sizes for their zones, we had written full ones, and one zone then held the whole lap. Fixed, and `tools/map-check.js` now looks for it (`docs/own-map.md`).

### Game and settings
- **Alt+Tab:** three times away and back while driving, with the borderless icon. No black window.
- **Traction control** is off by default in our cars, also with the game's own aid on High. The key bound to traction control in the game (K here) is set to switch it. The left end of the garage slider only limits wheelspin above about 85 km/h. For the full stock aid: `traction-control.cmd`.
- **One crash,** at 13:54, on the start screen with nobody driving, seconds after the PC was unlocked. Probably not the mod. **Quit the game before you lock the PC or let the screen go to sleep.** Details: `docs/testing.md`, "After a crash".

## Round 1, morning: does it load?

Window 1600 x 900. The cars had the first tuning, before the changes for a pad.

### Works
- **Loader.** The install (stage `all`) starts, and every loose file, archive and list entry tried so far loads. The decision to ship three archives per car holds.
- **Cars.** All seven are in the class Drift with name, picture, logo and liveries. All seven load and drive, with healthy tyres.
- **F40.** Kit complete in the showroom and on the track. The cockpit view was not checked. All three liveries show. Steering lock 59.6 degrees at the inner wheel, as planned. The kit stays put in spins and against walls.
- **Own gold wheels, way 1.** Right on track and in the replay, front and rear. They are in the normal build now (`"gold": 1` under `kit` in `cars/Drift_F40.json`). The plain stock gold came out yellow in sunlight. The two cockpit front wheels were not looked at. The wheels have been drawn anew since then, with twelve arms. In the evening those looked right too, together with the kit and the livery (photo mode). Only a thin red strip showed inside the front arch. That is being fixed.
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
- Long drifts by a person, on a pad or a steering wheel.
- Full lock above 65 km/h in the Escort, R34 and Mustang.
- F40: the black covers in the rear arches of the white car, the nose vent of #32.
- RX-7: stiff bumps.
- Drift Lot: lap time, restart with all cones up.
- Drift Long Beach: the hairpin and FINISH.
