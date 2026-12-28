# Nightjar 6T: a straight-six turbo coupe of our own

**This is a car of our own.** It copies no real car and no film car. The idea is a 90s street racer with a long bonnet, a short round cabin, wide hips and one big turbo, but name, shape, colours and stickers are ours. No photos were downloaded or opened. It is the third of a set: [Nightjar 70](../nightjar70/BRIEF.md), [Nightjar 20T](../nightjar20t/BRIEF.md).

How each number is known:

- **[files]** read from the game's files
- **[tested]** checked or calculated with our tools
- **[design]** our own choice, free to change
- **[source]** from a web page. None was used here
- **[guess]** nobody has checked it

## 1. Donor: BMW_1M_SW

All values are **[files]**, if not marked. Steering wheel: x plus is left.

| | **1M StanceWorks** | Skyline R34 SMSR | 300ZX IMSA | Skyline BNR32 | 280ZX IMSA |
|---|---|---|---|---|---|
| DLC ID | none | none | none | **japanesepack** | **japanesepack** |
| Driven wheels | **rear** | all | rear | all | rear |
| Wheelbase, m | **2.674** | 2.664 | 2.600 | 2.615 | 2.336 |
| Wheel centre x front / rear, m | 0.790 / 0.780 | 0.740 / 0.740 | 0.812 / 0.796 | 0.740 / 0.730 | 0.786 / 0.787 |
| Tyre width front / rear, m | 0.245 / 0.265 | **0.275 / 0.305** | 0.330 / 0.380 | 0.265 / 0.265 | 0.330 / 0.380 |
| Weight, kg | 1555 | 1515 | 1285 | 1345 | 1360 |
| Stock steering lock, degrees | 32 | 34 | 20 | 20 | 20 |
| Lock where the steering gain passes 3, stock rods **[tested]** | 53.9 | 42.3 | 68.7 | as the R34, same part | not calculated |
| Steering wheel x, m | **+0.352, left** | -0.359, right | +0.274, left | -0.375, right | +0.366, left |
| Driver's eye: x, height, z | +0.351, 1.092, 0.257 | -0.359, 1.063, 0.254 | +0.275, 0.908, 0.631 | not read | not read |
| Engine sound | its own, with `Turbo6` | its own, with `Turbo9` | its own, with `Turbo8` | its own, with `Turbo7` | its own, with `Turbo2` |
| Class | Road D | Track Day B | GTO | Group A | Group 5 |

The files do not say how many cylinders an engine has. That the 1M, both Skylines and the 280ZX have a straight six and the 300ZX a V6 is common knowledge about the real cars, not read here.

- **First choice: `BMW_1M_SW`.** The only one with everything at once: straight six with turbo, rear drive, left-hand cabin, no DLC mark. It is already the donor of `Drift_BMW_1M`, which drives and slides in the game, so all handling values can be taken over, also the new tie rods. The plain `BMW_1M` has the same engine and suspension, but its wheel centres are up to 19 mm further in.
- **Second choice: `Nissan_Skyline_R34_SMSR`.** The right age and wider tyres, and probably the better sound for this car **[guess]**. But the driver sits on the right, and `WheelDrive` must be changed from FOUR to REAR as in `Drift_R34`.
- **The 300ZX** has the widest tyres, but a V6, and the driver sits far back: his eye is 631 mm behind the middle. Our short cabin does not fit round that.
- **Out:** the BNR32 and the 280ZX. With a DLC mark the game would hide the copy.
- **The weak point:** the sound is the same as in `Drift_BMW_1M`. An R34 sound under this donor would mean giving the car the R34's `.csdbin` with a new path hash. The builder has no key for that, and whether the game then loads it is a **[guess]**. Try it last.

**Trial build [tested]:** the spec of `Drift_BMW_1M` under the name `Drift_Nightjar6T` builds without errors in a scratch folder: 37 new files, 3 archives, 37.5 MB. The steering gain at 60 degrees of lock is 2.01, the limit is 3. Built with the donor's body, not ours. Not tried in the game.

## 2. Sizes

The body is drawn round the donor's wheels, so **no axle moves** and the spec needs no `wheels` key.

| | mm | |
|---|---|---|
| Length / width over the hips / height of the roof | 4407 / 1932 / 1290 | [design] |
| Height with the wing | 1470, top of the end plates | [design] |
| Wheelbase | 2674 | [files] |
| Overhang front / rear | 898 / 835, the pipe 43 more | [design] |
| Wheel centre: side, height | front 790, 327; rear 780, 334 | [files] |
| Tyre radius, width front / rear | 324, 245 / 332, 265 | [files] |
| Outer face of the tyres | 912.5 front and rear | [files] |
| Lowest edge: front lip / sill / tail | 92 / 118 to 132 / 222 | [design] |
| Windscreen / rear glass, from level | 31 / 34 degrees | [design] |

The bonnet takes 35 percent of the length, the cabin with all its glass 39, the tail 25. The wide look comes from the narrow waist: 846 at the doors, 966 over the rear wheels.

`stance.json`, ready to use (`rimRadius`, `bump` and `droop` are [design]):

```
{ "front": { "centreX": 0.790, "y": 0.327, "z": -1.337, "width": 0.245, "radius": 0.324, "rimRadius": 0.238 },
  "rear": { "centreX": 0.780, "y": 0.334, "z": 1.337, "width": 0.265, "radius": 0.332, "rimRadius": 0.238 },
  "maxSteerDeg": 60, "bump": 0.05, "droop": 0.06 }
```

**Later, if the rear wheels look too far in:** they sit 54 mm inside the hips. `"wheels": { "rear": { "centreX": 0.795, "width": 0.285 } }` brings them 25 mm out. That spec builds too **[tested]**. How it drives is a **[guess]**. Then `stance.json` must say the same.

## 3. Outline

All tables are **[design]**, in mm. Origin on the ground, halfway between the axles, **x forward**. In the kit z points backwards, so z = -x / 1000. The script `build/nightjar/nightjar6t/outline.js` (not in git) holds the control points. It makes the drawing `outline.png` and prints the checks in 10 seconds; with `--tables` it prints the tables. All four views are pictures of one rough skin made from these tables, so they cannot disagree.

**Side, upper edge in the middle of the car (x, height), 44 points**

| x | h | x | h | x | h | x | h |
|---|---|---|---|---|---|---|---|
| 2200 | 598 | 1100 | 864 | 0 | 1269 | -1100 | 955 |
| 2100 | 662 | 1000 | 877 | -100 | 1282 | -1200 | 957 |
| 2000 | 698 | 900 | 891 | -200 | 1288 | -1300 | 958 |
| 1900 | 724 | 800 | 906 | -300 | 1290 | -1400 | 954 |
| 1800 | 747 | 700 | 918 | -400 | 1285 | -1500 | 948 |
| 1700 | 768 | 600 | 972 | -500 | 1271 | -1600 | 943 |
| 1600 | 787 | 500 | 1034 | -600 | 1244 | -1700 | 939 |
| 1500 | 804 | 400 | 1096 | -700 | 1202 | -1800 | 938 |
| 1400 | 820 | 300 | 1157 | -800 | 1143 | -1900 | 940 |
| 1300 | 835 | 200 | 1209 | -900 | 1066 | -2000 | 947 |
| 1200 | 850 | 100 | 1246 | -1000 | 986 | -2100 | 959 |

**Nose, from the top down:** 2195 612, 2220 560, 2232 490, 2234 420, 2226 320, 2224 200, 2235 150, 2235 112, 2218 92.
**Tail, from the top down:** -2150 962, -2162 930, -2170 860, -2168 740, -2158 640, -2172 540, -2170 430, -2140 330, -2080 262, -2010 222.

**Crest of the fenders (x, height):** 2200 600, 2100 668, 1950 728, 1750 788, 1550 832, 1337 852, 1100 852, 800 856, 500 864, 100 876, -300 892, -600 914, -850 948, -1080 980, -1300 994, -1500 990, -1700 976, -1900 962, -2080 958. Low at the doors, 36 mm above the tail lid over the rear wheel. This line and the waist give the car its look. Keep them.

**From above (x, half width), 44 points and the ends**

| x | half | x | half | x | half | x | half |
|---|---|---|---|---|---|---|---|
| 2235 | 0 | 1100 | 926 | -100 | 849 | -1300 | 966 |
| 2200 | 494 | 1000 | 914 | -200 | 852 | -1400 | 965 |
| 2100 | 728 | 900 | 899 | -300 | 857 | -1500 | 961 |
| 2000 | 815 | 800 | 881 | -400 | 865 | -1600 | 953 |
| 1900 | 862 | 700 | 868 | -500 | 874 | -1700 | 940 |
| 1800 | 892 | 600 | 860 | -600 | 886 | -1800 | 922 |
| 1700 | 911 | 500 | 854 | -700 | 901 | -1900 | 896 |
| 1600 | 924 | 400 | 850 | -800 | 916 | -2000 | 851 |
| 1500 | 931 | 300 | 848 | -900 | 932 | -2100 | 740 |
| 1400 | 935 | 200 | 847 | -1000 | 945 | -2172 | 0 |
| 1300 | 936 | 100 | 846 | -1100 | 956 | | |
| 1200 | 932 | 0 | 847 | -1200 | 963 | | |

**Side wall, step inwards below the widest line (height, step):** 700 0, 560 7, 430 24, 330 40, 252 46, 238 26, 150 30, 118 33. Round the wheel openings the wall comes out again, up to 36, but never past the line from above.

**Wheel openings:** front centre (1337, 333), radius 378; rear centre (-1337, 338), radius 370. Round above the middle, straight down below it. The gap to the tyre at the top is 60 and 42. Over the axle the body covers the tyre by 24 and 54, at the edge of the opening by 7 and 38. Above the opening 141 and 286 of fender stay up to the crest. **[tested]** by calculation.

**Front tyre at full lock [tested]** by calculation, 0 to 64 degrees: 48 mm stay free to the edge at rest, 6 mm with the wheel pressed in by 50. The wheel was turned about its own middle, not on the donor's rods. Use the method of `kit/rx7/shape/check.js` before the shape is final.

**Lines on the body (x, height)**

- Side window: 545 896, 430 978, 300 1062, 160 1132, 0 1180, -150 1204, -310 1204, -450 1178, -560 1128, -640 1060, -690 985, -700 950, -640 932, -400 914, 0 900. A dark post from -476 900 to -424 1190
- Windscreen, side edge: 602 868, 576 896, 464 978, 340 1062, 204 1132, 112 1170, 50 1200
- Door, front edge: 632 862, 662 780, 664 600, 640 420, 612 262
- Door, rear edge: -470 908, -522 800, -522 640, -484 490, -436 372, -412 262
- Two slanted vents behind the front wheel: 905 640, 862 640, 812 470, 855 470, and the same 73 further back

**Lines from above (x, half width)**

- Windscreen: 676 0, 664 230, 625 430, 560 600, up to the side edge; top 180 540, 215 300, 230 0
- Rear glass: -612 0, -620 250, -650 420, -705 480, -900 580, -962 520, -1010 300, -1026 0
- Bonnet: 2060 0, 2042 300, 1960 560, 1840 640, 1300 700, 760 722, 700 640
- Tail lid: -1130 0, -1118 480, -1220 640, -1900 660, -2070 600, -2118 380, -2126 0

**Lines from the front and from behind (half width, height)**

- Mouth: 0 440, 470 440, 590 404, 628 340, 590 200, 540 172, 0 172
- Headlamp: 452 548, 492 616, 838 654, 872 616, 832 566
- Tail band: 0 834, 350 834, 410 914, 590 914, 650 834, 735 834, 735 754, 650 754, 590 674, 410 674, 350 754, 0 754
- Dark field under the tail: 0 372, 560 372, 640 236, 640 150, 0 150

## 4. Kit, wheels and paint

All of this is **[design]**. The sign of the car is the **hexagon**, six sides for six cylinders: headlamps, tail lamps, end plates of the wing.

| Part | Where | What |
|---|---|---|
| Mouth | table above, 1256 wide, 268 high | One mouth, no second opening above it. The cooler stands 125 behind the skin, 1080 wide, six bars, bare metal |
| Lip | below 236, all round | Ink. Sticks out 11 mm further than the bumper above it |
| Headlamps | table above | One dark cover on each side, flat, never pops up. Behind it three white hexagons, 54, 54 and 50 across |
| Bonnet | x 1510 to 1090, y -440 to -150 | A field with six slanted slats **on the right side only**, over the turbo. In the middle a flat dome, 15 high, 540 wide |
| Hips | crest table | Swell out of the body, no bolts, no added arches |
| Sills | below 236 | Ink, 20 proud of the door, rising 14 to the rear |
| Wing | x -1890 to -2168, 1362 to 1412 high | Blade 1560 x 280 on two swept struts at half width 420. End plates are flat hexagons, 330 x 180 |
| Tail lamps | half width 490, height 794 | One big red hexagon ring on each side, 208 across, 34 wide. In its middle a small white hexagon, the reversing lamp. A band in ink joins both |
| Exhaust | (-2215, 300), half width 420, left side | One round pipe, 132 across, cut at a slant |
| Mirrors | x 398, half width 872, height 984 | Flat eggs in ink |
| Wheels | rim radius 238 | Six split spokes in berry, deep polished lip: 62 in front, 104 at the back. Ink centre cap |

| Colour | sRGB | Used for |
|---|---|---|
| Frost | 172, 209, 226 | Body |
| Berry | 216, 24, 92 | Needle, two marks, stripe, spokes, end plates |
| Ink blue | 24, 32, 66 | Lip, sills, wing, lettering, four marks, tail band |
| Lip silver | 226, 229, 233 | Wheel lips |
| Glass | 26, 31, 40 | Windows, lamp covers |

**Beside the other two:** the 70 is dark petrol with copper, the 20T strong violet with cream and coral. This one is the light car of the three. The strip at the bottom of the drawing shows the three sets of colours next to each other.

**Side graphic: a boost gauge.** The rear wheel is the dial. A thin ink ring runs round it (radius 398 to 420 from the middle of the opening), with six marks outside, at 152, 128, 104, 80, 56 and 32 degrees from forward. They start at radius 446 and grow from 54 to 244 long: four ink, the last two berry. A long berry needle lies along the door: -900 398, -880 480, 735 512. It ends in a point at the vents. Under it runs an ink line, 14 wide. The 20T's graphic climbs to the rear in zigzags, the 70's splits into feathers, this one is round and points forward.

**From above:** one berry stripe, y +130 to +330, with an ink line beside it (+352 to +378), from the nose over roof and tail lid. It lies on the left, the slats on the right.

**Signs, all invented:** NIGHTJAR on the door, 150 high, slanted. Under the needle, one above the other, 25 high: BRINE ROAD TURBO, SIX BELLS OIL, LANTERN GAUGES. SIX IN LINE on the windscreen strip. 6T in the tail band. The flying bird of three strokes on the nose, 240 wide, 45 to the right of the middle, so that it does not touch the stripe. On the right side the words start at the rear, so they are never mirrored; the script does it that way already. No real brands, no start number.

**No light under the car.** That belongs to the 20T.

**Cabin.** Left-hand drive. The donor's cockpit stays for the driver's view. Seen from outside: two bucket seats in ink with berry belts, one round boost gauge standing on the dashboard, no rear seat.

## 5. Building plan

**Paint sheet.** 4096 x 4096. The roof is too high for the 700 pixels per metre of the RX-7, so use **680**, as for the 70. Left, right and from above, then front and rear side by side: 3998 of 4096 high, 2997 wide **[tested]** by calculation, with 1300 for the height and 990 for the half width. That leaves 10 mm over the roof and 24 mm beside the hips. The free strip on the right is 1099 wide. It takes the wing blade, an ink square, a berry square and the windscreen strip.

**Materials of the donor [files].** This is the part that was still open for the 20T.

| Use | Donor material | Note |
|---|---|---|
| paint | `bmw_1m_11_sw_paint` | shows `common_paint`, like the RX-7's donor |
| parts sheet | `bmw_1m_11_sw_lights` | its pictures `bmw_1m_11_lights_diff`, `_spec`, `_glow` are used by the stock lamps and the boot only. Both go, so they are free for us |
| cabin, seen from inside | `bmw_1m_11_sw_cockpit_glow` | the lamp material has `BROKEN_LIGHT` and shows nothing in the cockpit view. Its pictures belong to the donor's dashboard too, so do not swap them while that stays |
| glass | `generic_windows` | the same common picture as in the RX-7 |
| wheels | `bmw_1m_11_sw_wheel`, `bmw_1m_11_sw_rim_alpha` | five pictures `wheel_1552_formula_ltw_*` |
| tyres | `generic_tyre`, `generic_tread` | the side wall shows a picture with a real tyre maker's name, `tire_nitto_nt05_*`. Swap it, or a brand is on our car |

The stock car has a glow mesh for the front lamps and one for the rear lamps.

| File in `kit/nightjar6t/` | Makes | From the RX-7 kit |
|---|---|---|
| `stance.json` | wheel places | see above |
| `shape/maths.js`, `mesh.js`, `textures/shapes.js` | curves, triangles, basic solids | **as they are** |
| `shape/sheet.js` | sheet views | copy, 680 instead of 700, new offsets |
| `shape/data.js` | the tables above in metres | new, modelled on `kit/delorean/shape/data.js` |
| `shape/surface.js` | the skin as one function | new. `outline.js` has a rough one in three pieces, side wall, lid and cabin, that can be the start |
| `shape/lines.js`, `under.js`, `panels.js`, `check.js` | seams, liners, clearance | rewritten with the lines above |
| `parts/body.js`, `glass.js`, `lights.js`, `trim.js` | shell, windows, lamps, wing, mirrors, pipe | new, same structure |
| `parts/front.js` | walls of the mouth, cooler, two pipes to it | new |
| `parts/wheels.js` | rims, tyres, blur, brakes | tyres and brakes nearly, new rim |
| `parts/interior.js` | seats, dashboard | `driver: 'left'` exists already |
| `paint/` | livery, menu picture | `make.js` nearly, the rest new. Letters, ring, marks and needle are already formulas in `outline.js` |
| `materials.json` | material names | the table above |
| `build-body.js`, `studio.js`, `preview.js` | everything together, pictures | change prefix, donor names and the steering wheel: matrix at 0.352295, 0.857916, -0.230294, tilt -21 degrees |

**Order**

1. Show the owner the drawing.
2. A spec for `Drift_Nightjar6T`, copied from `cars/Drift_BMW_1M.json`, without a kit. It should drive like that car.
3. Box car (`--placeholder`) into the game.
4. `data.js`, `surface.js`, `lines.js`, then the check of the front wheels at full lock.
5. Body, glass and mouth. At the same time, by somebody else: wheels, wing and lamps. The paint can start as soon as the lines stand.
6. Cabin, view from the driver's seat, menu picture.
7. Enter the car everywhere: list in `.claude/skills/new-car/SKILL.md`.

**Hard parts**

- **The mouth.** Skin, walls and cooler must meet at all three levels, or one looks through the car.
- **The donor is 133 mm taller than our roof** (its box ends at 1423) **[files]**. Our roof is 154 above the driver's eye **[tested]**. The donor's inner mirror hangs at height 1203, and our windscreen is at 1202 there, so it would stick out: take it out or lower it. Whether the donor's cockpit has a cage or pillars that stick out too, only the box car can show.
- **The front tyre** with only 6 mm left when pressed in.
- **The hull for crashes** stays the donor's: 168 mm longer than our tail, 61 mm shorter than our nose, by its box **[files]**. The tail stops before it touches the wall, the nose dips in a little.
- **Ring and marks** run over the round hip, from the side view into the view from above. Paint them from the side view only, or the marks break on the crest.

**Handling to start with:** everything from `Drift_BMW_1M`: lock 60, moved tie rods, handbrake, locked rear axle, `torqueScale` 1.4. The menu card then says 644 hp, 170 mph, 4.2 seconds to 60 mph **[tested]**. That suits a big single turbo, so leave it. The gearbox is sequential, as in that car.

## Open

- Nothing of this has been in the game.
- The owner has not seen the drawing yet.
- The drawing comes from a rough skin: no gaps, no walls in the openings, no seats behind the glass. The shape round the pillars and the lower corners of the windscreen needs work in the real body.
- Whether the outline is by chance close to some real car was only judged by eye, without photos. A long bonnet, a round cabin and a tall wing are shared by many coupes of that time. The upright rear glass with a long separate tail, the hexagon lamps and the slats on one side are there to keep it apart.
- "Nightjar" and the sticker names were made up. Nobody has searched whether a company uses them.
- The donor's steering wheel may carry a badge that one sees from the driver's seat **[guess]**.

## Sources

- Game files of the five donors: `.crd`, `.vdfm`, `.cdfbin`, `.edfbin`, `.sdfbin`, `.csdbin`, cockpit `.vhf` and settings file, material files `.bmt`. Of the mesh files only the names of materials were read, no shapes.
- Our own `cars/Drift_BMW_1M.json`, [docs/own-body.md](../../docs/own-body.md) and [docs/game-results.md](../../docs/game-results.md).
