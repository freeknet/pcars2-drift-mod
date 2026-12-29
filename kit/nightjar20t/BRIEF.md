# Nightjar 20T: a street-racer coupe of our own

**This is a car of our own.** It copies no real car and no film car. The idea is a late-90s street-race import (small turbo coupe, wide kit, big wing, loud side graphic, light under the car), but name, shape, colours and stickers are ours. No photos were downloaded.

How each number is known:

- **[files]** read from the game's files
- **[tested]** checked with our tools
- **[design]** our own choice, free to change
- **[source]** from a web page, named at the end
- **[guess]** nobody has checked it

## 1. Donor: Toyota_GT86_RB_Road

All values are **[files]**. Steering wheel: x plus is left.

| | GT86_RB_Road | GT86 | Evo IX FQ360 | Evo VI TME | MX-5 Radbul |
|---|---|---|---|---|---|
| DLC ID | none | none | none | none | none |
| Driven wheels | **rear** | rear | all | all | rear |
| Wheelbase, m | **2.578** | 2.578 | 2.625 | 2.521 | 2.330 |
| Wheel centre x front / rear, m | 0.818 / 0.803 | 0.760 / 0.770 | 0.758 / 0.758 | 0.754 / 0.753 | 0.850 / 0.810 |
| Tyre width front / rear, m | **0.255 / 0.285** | 0.215 / 0.215 | 0.235 / 0.235 | 0.245 / 0.245 | 0.245 / 0.275 |
| Weight, kg | 1373 | 1293 | 1480 | 1450 | 1310 |
| Steering lock, degrees | **60** | 32 | 30 | 30 | 65 |
| Steering wheel x, m | **+0.355, left** | +0.354, left | -0.384, right | -0.339, right | -0.376, right |
| Turbo sound | yes | no | yes | yes | yes |
| Class | Road C | Road G | Road E | Road F | Drift |

- **First choice: `Toyota_GT86_RB_Road`.** Left-hand cabin, rear drive, turbo, 60 degrees of lock, wide tyres. It is already the donor of `Drift_GT86`, which drives in the game, so all handling values can be taken over.
- **Second choice: `Toyota_GT86`.** The best one of the four that were asked about, but it has narrow tyres, 32 degrees of lock and no turbo.
- **The Evos** have the best sound, a turbo four in line, but right-hand cabins, four driven wheels, 30 degrees of lock and more weight in the nose (39.7 percent of the weight at the rear, against 43.5). `WheelDrive` can be changed from FOUR to REAR, as in the R34.
- **The Radbul** has a right-hand cabin and is used by the RX-7 already.
- **Sound.** The GT-86 has a flat four. An Evo sound under the GT-86 would mean giving the car the Evo's `.csdbin` with a new path hash. The builder has no key for that, and whether the game then loads the sound is a **[guess]**. Try it last.

**Trial build [tested]:** the spec of `Drift_GT86` under the name `Drift_Nightjar` builds without errors: 35 new files, 3 archives, 45.6 MB. The steering gain at full lock is 2.32, the limit is 3. Not tried in the game.

## 2. Sizes

The body is drawn round the donor's wheels, so **no axle moves** and the spec needs no `wheels` key.

| | mm | |
|---|---|---|
| Length / width over the arches / height | 4290 / 1932 / 1240 | [design] |
| Wheelbase | 2578 | [files] |
| Overhang front / rear | 871 / 841 | [design] |
| Wheel centre: side, height | front 818, rear 803; 330 | [files] |
| Tyre radius, width front / rear | 327.5, 255 / 285 | [files] |
| Outer face of the tyres | 945.5 front and rear | [files] |
| Lowest edge: front lip / sill / tail | 92 / 110 / 220 | [design] |
| Windscreen / rear glass, from level | 27.7 / 15.4 degrees | [design] |

For comparison, a real mid-90s coupe of this class is about 4370 long, 1740 wide and 1280 to 1310 high with a wheelbase of 2510 **[source]**. Ours is shorter, lower and wider.

`stance.json`, ready to use (`rimRadius`, `bump` and `droop` are [design]):

```
{ "front": { "centreX": 0.818, "y": 0.330, "z": -1.289, "width": 0.255, "radius": 0.3275, "rimRadius": 0.241 },
  "rear": { "centreX": 0.803, "y": 0.330, "z": 1.289, "width": 0.285, "radius": 0.3275, "rimRadius": 0.241 },
  "maxSteerDeg": 60, "bump": 0.05, "droop": 0.06 }
```

## 3. Outline

All tables are **[design]**, in mm. Origin on the ground, halfway between the axles, **x forward**. In the kit z points backwards, so z = -x / 1000. The script `build/nightjar/nightjar20t/outline.js` (not in git) makes the tables and the drawing `outline.png` from a few control points.

**Side, upper edge (x, height), 43 points**

| x | h | x | h | x | h | x | h |
|---|---|---|---|---|---|---|---|
| 2100 | 617 | 1000 | 859 | -100 | 1234 | -1200 | 1077 |
| 2000 | 668 | 900 | 872 | -200 | 1238 | -1300 | 1046 |
| 1900 | 699 | 800 | 888 | -300 | 1240 | -1400 | 1014 |
| 1800 | 724 | 700 | 926 | -400 | 1237 | -1500 | 984 |
| 1700 | 747 | 600 | 990 | -500 | 1231 | -1600 | 955 |
| 1600 | 767 | 500 | 1043 | -600 | 1220 | -1700 | 936 |
| 1500 | 785 | 400 | 1094 | -700 | 1205 | -1800 | 924 |
| 1400 | 802 | 300 | 1144 | -800 | 1186 | -1900 | 927 |
| 1300 | 818 | 200 | 1180 | -900 | 1163 | -2000 | 932 |
| 1200 | 833 | 100 | 1206 | -1000 | 1137 | -2100 | 919 |
| 1100 | 847 | 0 | 1224 | -1100 | 1108 | | |

**Nose, from the top down:** 2130 590, 2150 540, 2160 470, 2156 400, 2140 340, 2128 290, 2140 200, 2146 140, 2130 92.
**Tail, from the top down:** -2110 915, -2130 880, -2122 800, -2104 700, -2110 600, -2120 500, -2112 400, -2080 300, -2030 220.

**From above (x, half width), 43 points and the ends**

| x | half | x | half | x | half | x | half |
|---|---|---|---|---|---|---|---|
| 2160 | 0 | 1100 | 951 | -100 | 876 | -1300 | 966 |
| 2100 | 555 | 1000 | 933 | -200 | 878 | -1400 | 961 |
| 2000 | 752 | 900 | 915 | -300 | 880 | -1500 | 952 |
| 1900 | 838 | 800 | 898 | -400 | 884 | -1600 | 935 |
| 1800 | 885 | 700 | 889 | -500 | 888 | -1700 | 914 |
| 1700 | 915 | 600 | 882 | -600 | 894 | -1800 | 888 |
| 1600 | 936 | 500 | 878 | -700 | 902 | -1900 | 854 |
| 1500 | 951 | 400 | 876 | -800 | 913 | -2000 | 798 |
| 1400 | 960 | 300 | 875 | -900 | 929 | -2100 | 591 |
| 1300 | 964 | 200 | 874 | -1000 | 944 | -2128 | 0 |
| 1200 | 960 | 100 | 874 | -1100 | 958 | | |
| | | 0 | 875 | -1200 | 964 | | |

**Wheel openings:** front centre (1289, 330), radius 376; rear centre (-1289, 330), radius 362. The gap to the tyre is 48 and 34, the body covers the tyre by 19 and 21, and 114 mm of fender stay above the front opening. **[tested]** by calculation, straight ahead only. At 60 degrees of lock the front tyre will come close to the edge: use the method of `kit/rx7/shape/check.js` before the shape is final.

**Lines on the body (x, height)**

- Side window: 610 900, 470 985, 320 1062, 160 1118, -60 1148, -300 1154, -560 1138, -820 1098, -1040 1046, -1150 1006, -1080 962, -800 942, -300 924, 200 910
- Door, front edge: 640 892, 668 800, 676 600, 664 400, 640 262
- Door, rear edge: -560 934, -600 800, -590 600, -520 430, -420 262
- Headlamp, a slim blade: 2092 600, 2060 628, 1880 676, 1820 668, 1900 622, 2060 574
- Tail lamp, side end: -2108 850, -2100 800, -1900 812, -1840 840, -1900 858. A thin red band joins both sides across the tail

**Lines from above (x, half width)**

- Windscreen: 760 0, 720 420, 640 650, 360 590, 230 520, 200 0
- Rear glass: -720 0, -740 500, -900 560, -1440 600, -1500 0. A body-coloured spine, 60 wide, splits it in the middle
- Bonnet: 2060 0, 2030 480, 1850 640, 1300 690, 800 700, 770 0
- Tail lid: -1520 0, -1500 640, -1960 700, -2090 560, -2110 0

## 4. Kit, wheels and paint

All of this is **[design]**.

| Part | Where | What |
|---|---|---|
| Front bumper | below 500 | One wide mouth, 900 x 170, middle at height 270. An upright slot, 60 x 190, at each corner. Lip 40 deep |
| Bonnet | x 1500 to 1050 | Two slanted louvre fields, 5 slats each, 220 wide. No scoop in the middle |
| Arches | both axles | Swell out of the body, no bolts, with a sharp crease on top that fades out after 350 mm |
| Sills | x 880 to -900 | 70 deep, rising 30 mm to the rear, with a fin before the rear wheel |
| Wing | x -1780 to -2090, top at 1185 | Blade 1560 x 240, swept 12 degrees at the tips, on two leaning struts at half width 470. End plates are half-moons |
| Exhaust | (-2130, 290), half width 560, right side | One round slanted pipe, 110 across |
| Wheels | 19 inch, rim radius 241 | Seven wide blades, slightly turned like a fan, lip 45 deep. Cream, coral centre cap |
| Ride height | | 92 under the lip |

| Colour | sRGB | Used for |
|---|---|---|
| Night violet | 92, 48, 190 | Body |
| Deep violet | 48, 22, 112 | Fades in below height 350 towards the tail |
| Cream | 240, 232, 214 | Lower band up to height 250, wide zigzag, wheels |
| Coral | 255, 92, 64 | Narrow zigzag, wing end plates, centre caps |
| Teal light | 25, 211, 192 | Light under the car |
| Ink | 20, 18, 30 | Small lettering |

**Side graphic: a sound wave.** It starts as a sharp zigzag behind the front wheel, climbs over the door in five beats, calms down over the rear wheel and runs as two straight lines into the tail lamp. The cream wave is about 150 high, the coral one runs inside it, about 80 high. Points: `outline.js`. Both sides start at the front wheel, and the lettering is never mirrored.

**Signs, all invented:** NIGHTJAR across the windscreen strip. A flying bird of three strokes on the bonnet, 420 wide. On the rear fender, one above the other, 180 wide each: KESTREL CAMS, LOW TIDE TYRES, VOLT & VANE. No real brands, no start number.

**Light under the car.** Four thin tubes under the sills and bumpers at height 120, on the parts sheet with a glow picture, lamp numbers 1 and 2. So they shine whenever the headlamps are on. **[guess]** The pool of light on the road needs a flat, see-through piece 15 mm above it. Whether that looks right on bumps, only the game can show. Build the tubes first.

**Cabin.** Left-hand drive. The donor's cockpit stays for the driver's view. Seen from outside: two bucket seats in ink with coral belts, a cream half cage, three round gauges on the dashboard, no rear seat.

## 5. Building plan

**Paint sheet.** 4096 x 4096 at 700 pixels per metre, the same layout as the RX-7. The car fits: 4.29 m of 4.4 m, half width 966 of 975, height 1240 of 1250. That leaves 9 mm at the arches and 10 mm at the roof, so do not let the body grow. The free strip on the right takes the wing blade, a plain violet square, a plain cream square and the windscreen strip.

| File in `kit/nightjar/` | Makes | From the RX-7 kit |
|---|---|---|
| `stance.json` | wheel places | see above |
| `shape/maths.js`, `mesh.js`, `sheet.js` | curves, triangles, sheet views | **as they are** |
| `textures/shapes.js` | basic solids | **as it is** |
| `paint/shapes.js` | drawing outlines and words | code as it is, new signs |
| `textures/skin.js`, `textures/sheet.js`, `paint/sheet.js` | parts sheet, colours | nearly, change names |
| `shape/panels.js`, `studio.js`, `preview.js` | panels, pictures | nearly, change names and views |
| `shape/data.js` | the tables above in metres | new, modelled on `kit/delorean/shape/data.js` |
| `shape/surface.js` | the skin as one function | new, same idea: outline, lid, cabin, plus arches |
| `shape/lines.js`, `under.js`, `check.js` | seams, liners, clearance | rewritten with the lines above |
| `parts/body.js`, `glass.js`, `lights.js`, `trim.js` | shell, windows, blade lamps, wing, mirrors, exhaust | new, same structure |
| `parts/wheels.js` | rims, tyres, blur, brakes | tyres and brakes nearly, new rim |
| `parts/interior.js` | seats, cage, dashboard | `driver: 'left'` exists already |
| `parts/glow.js` | tubes under the car | new |
| `paint/design.js`, `pattern.js`, `make.js`, `menu.js` | livery, menu picture | `make.js` nearly, the rest new |
| `materials.json` | material names | **new**: names and pictures of the GT-86 instead of the Radbul |
| `build-body.js` | everything together | change prefix, donor names and the steering wheel: matrix at 0.35514, 0.76157, -0.135839, tilt -16 degrees |

**Order**

1. A spec for `Drift_Nightjar`, copied from `cars/Drift_GT86.json`, without a kit. It should drive like that car.
2. Find out which GT-86 materials no other mesh uses, and write `materials.json`. **This is the main unknown.** The RX-7 list fits only the Radbul.
3. Box car (`--placeholder`) into the game.
4. `data.js`, `surface.js`, `lines.js`, then the check of the front wheels at full lock.
5. Body and glass. At the same time, by somebody else: wheels, wing and lamps. The paint can start as soon as the lines stand.
6. Cabin, light under the car, menu picture.
7. Enter the car everywhere: list in `.claude/skills/new-car/SKILL.md`.

**Hard parts:** the front tyre at 60 degrees behind an arch that covers it by only 19 mm; the zigzag running over door gaps and from the side view to the rear view; the split rear glass; the light on the road.

**Handling to start with:** everything from `Drift_GT86`, including `torqueScale` 1.35. That is 709 hp on the menu card **[tested]**, a lot for a two-litre street car. About 0.85 would give roughly 450 hp **[guess]**; then check the push with `tools/tune.js`.

## Open

- Nothing of this has been in the game.
- The owner has not seen the drawing yet. Show it before the building starts.
- Cockpit view: how the GT-86 cockpit model must be cut so that our bonnet shows is not looked at yet.
- "Nightjar" and the sticker names were made up. Nobody has searched whether a company uses them.

## Sources

- Game files of the five donors: `.crd`, `.vdfm`, `.cdfbin`, `.tbfbin`, `.csdbin`, cockpit `.vhf`.
- Size of a real coupe of this class: [motor-car.net](https://www.motor-car.net/mitsubishi/item/28525-mitsubishi-eclipse-2nd) and [carspecs.us](https://www.carspecs.us/cars/1995/mitsubishi/eclipse), read as search results, not page by page.
