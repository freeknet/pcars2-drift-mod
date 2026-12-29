# DMC-12: numbers and details

These are the dimensions of the 1981 to 1983 DMC-12 road car. The body in the mod carries the Part III drive-in equipment. See [PARTS.md](PARTS.md) for the film car references.

Metres. x: left +, right -. y: up from the ground. z: nose negative, 0 halfway between the axles. All numbers are for the left side; the car is the same on the right unless it says so.

How each fact is known:

- **S** sourced: published figure
- **M** measured by us on photos of real cars, with solved cameras
- **G** guessed or chosen by us

## Size

| What | Value | How |
|---|---|---|
| Wheelbase | 2.408 | S |
| Length | 4.216; ours 4.212. Some sources say 4.267 | S |
| Width | 1.857; ours 1.832, with rub strips 1.853. Figures near 1.99 probably include the mirrors | S |
| Height | 1.140; ours 1.141 at z 0.34 | S |
| Height, doors open | 1.961 | S |
| Track front / rear | 1.590 / 1.588. Ours 1.570, so that the tyres stay inside the arches at full lock | S / G |
| Ground clearance | 0.142 to 0.155 | S |
| Tyres | front 195/60 R14, rear 235/60 R15 | S |
| Tyres, ours | front 0.215 wide, radius 0.300, rear 0.245 wide, radius 0.325. Rim radius 0.184 all round. In body coordinates the axle heights are 0.240 and 0.265 | G |
| Weight | 1290 kg with a full tank, 38 percent front, 62 rear | S |
| Steering | 2.4 turns, turning circle 12.8 | S |
| Skin | stainless steel 304, brushed, no paint, on a plastic tub | S |
| Overhang front / rear | 0.907 / 0.887 | M |

## Outline (read from `shape/`, checked against the photos)

| What | Value |
|---|---|
| Nose, foremost | z -2.111 at y 0.48; leans back to z -2.013 at y 0.66 |
| Bonnet front edge | middle y 0.692, z -1.915; corner x 0.717, y 0.689, z -1.850 |
| Bonnet rear edge | middle y 0.829, z -0.790; corner x 0.755, y 0.799, z -0.726 |
| Bonnet crown | 13 mm lower at x 0.6 than in the middle at the nose, 21 mm at the rear |
| Windscreen | foot y 0.832, z -0.763; top y 1.124, z 0.034; 20.1 degrees from flat |
| Roof | highest y 1.141 at z 0.34; roof edge over the door y 1.10 to 1.11 at x 0.52 to 0.54 |
| Belt line (foot of the door window) | y 0.784 in front to 0.813 at the rear |
| Side glass | leans in 39.6 degrees from upright |
| Widest line (rub strip) | upper edge y 0.536 at the nose, 0.571 at the front of the door, 0.606 at the tail, skin at x 0.915 |
| Steel lower edge | y 0.312 to 0.315 |
| Black sill, lower edge | y 0.225 at z 0.85, 0.196 at z 0, 0.200 at z -0.86 |
| Louvre deck | from y 1.120, z 0.880 to y 0.909, z 1.985; 10.8 degrees |
| Tail, rearmost | z 2.091 at y 0.52; leans forward to z 2.052 at y 0.84 |
| Wheel openings | front radius 0.327, top y 0.627; rear radius 0.364, top y 0.689; not quite round, see `shape/arches.js` |

### How exact is it

`node kit/delorean/shape/check.js` compares the skin with 44 points whose place was solved from six photos at once:

- 4.0 mm on average, all 44 within 10 mm. Worst: outer top corner of the headlamp, 9.2 mm.
- Door gap, slot and windows were read on two photos each: most points within 5 to 10 mm. The top end of the front door gap is 11 to 13 mm off.
- The four-view drawings we found are 13 cm too short against the published length and contradict themselves by 1 to 3 cm. They were a guide only. The photos are the measure.
- Not checked against photos: straight top view and straight side view. There we only have the drawings and the published sizes.

## Details

### Front

| Detail | Place | Material, colour | How |
|---|---|---|---|
| Nose piece | from the bonnet edge and `L.noseSeam` forwards | plastic, painted silver, no grain | M |
| Lamp field | `L.lampField`, y 0.553 to 0.664, 1 to 4 cm deep | black | M |
| Headlamps, two a side | outer x 0.560 to 0.732, inner x 0.385 to 0.546, y 0.556 to 0.658, faces at z -1.973 to -1.985 | clear glass, chrome bowl, ribs in the glass | M |
| Grille | between the lamps, about x 0.37 to the middle | black, fine horizontal bars | M |
| Badge | middle of the grille | our own, not the maker's | G |
| Front band | y 0.420 to 0.533, round the corner to the wheel side | black rubbery plastic, fine grooves | M |
| Indicators | recess x 0.48 to 0.63, y 0.43 to 0.505, z -2.08 | amber behind clear | M |
| Below the band | everything down to the lip | black | M |
| Lip | y 0.215, z -1.92 in the middle, corner x 0.65, z -1.85 | black | M |
| Side marker | in the band's end round the corner | amber | M |

### Top and glass

| Detail | Place | Material, colour | How |
|---|---|---|---|
| Bonnet | `L.bonnetNose`, `bonnetSide`, `cowl` | bare steel, grain lengthwise | M |
| Bonnet creases | two shallow lines, lengthwise | steel | G, depth not measured |
| Windscreen | `L.screenFoot`, `screenSide`, `screenTop` | tinted, black border 3 to 5 cm wide | M |
| Wipers | two, parked at the foot, pointing to the car's right | black | G |
| Roof T-piece | edge x 0.141, z 0.035 to 0.695, `L.roofSide` | steel | M |
| Aerial | in the glass or rear left | none modelled | G |

### Side

| Detail | Place | Material, colour | How |
|---|---|---|---|
| Door, gullwing | `L.doorFront`, `doorFoot`, `doorRear`, `roofRear`, `roofSide` | steel | M |
| Door gap | about 4 mm, small jog at the crease | black behind it | M |
| Door window | `L.doorWindow`; a small opening pane sits in its lower front half | tinted, black border | M; pane size G |
| Handle | recess under the strip, z 0.342 to 0.449, lower edge y 0.526 to 0.531, x 0.918 | black | M |
| Door lock | (0.873, 0.722, 0.607), 3 cm round | chrome | M |
| Slot behind the door | `L.slot`, two ribs inside | black | M |
| Quarter window | `L.quarterWindow` | tinted | M |
| Its slats | four, z 1.70 to 1.81, bent with the glass | black | M |
| Rub strip | upper edge `stripTop(z)`, 22 mm high (25 mm at the front markers, 23 mm at the rear ones, `stripHeight(z)`), stands out 11 mm; in pieces, joints at z 0.328 and 0.458 | black, thin bright line | M; bright line G |
| Mirror | on a black triangle in the front corner of the window | black | M; size of the housing G |
| Sill | below the steel | black | M |
| Wheel arch edges | steel turns in, about 14 mm | steel, dark liner behind | G |

### Rear

| Detail | Place | Material, colour | How |
|---|---|---|---|
| Rear deck | frame edge `L.deckSide` runs from (0.493, 1.104, 0.934) to (0.607, 0.894, 1.996). The time machine carries the exposed equipment here | black | M / G |
| Tail piece | from `L.tailSeam` rearwards | plastic, painted silver, no grain | M |
| Lamp field | `L.tailField`, y 0.668 to 0.846 | black frame | M |
| Tail lamps | three rows; columns from the middle: clear, three red, two amber. Exact edges: `TAIL_LAMP` in `textures/sheet.js` | see there | M |
| Between the lamps | plate field, x 0 to 0.28 | orange barcode plate | M / G |
| Rear band | y 0.434 to 0.606, round the corner | black with the maker's name in relief | M |
| Under the band | bright strip with eight slots, then the skirt | silver, black | M |
| Rear skirt | lower edge y 0.351 in the middle, 0.271 at the side (z 1.9), 0.255 behind the wheel (z 1.66) | black | M |
| Exhausts | two, (0.507, 0.366, 2.03) | steel pipe, dark inside | M |

### Inside (left-hand drive)

| Detail | How |
|---|---|
| Dashboard, high middle tunnel, two seats, everything grey or black leather | S, shapes G |
| Steering wheel, three spokes (left, right, down), hung at (0.320, 0.711, -0.424), 30 degrees | place from the donor's steering node, shape G |
| Driver's eye in the game: x 0.337, y 0.942, z 0 | donor |

## Donor: Ferrari 288 GTO

Base game, no DLC. Chosen because:

- wheelbase 2.451, so each axle moves in by only 21.5 mm
- tyres 0.225 and 0.265 wide, close to ours
- engine behind the driver, rear drive, **left-hand drive**, H-pattern gearbox, year 1984
- it allows four exhausts; we need two
- its cockpit model name is long enough for ours (26 of 27 letters)

Looked at and left: BMW M1, Mercedes 300 SL, BMW 2002 Turbo and Toyota GT86 (left-hand drive, but further from the wheelbase, tyres or layout), Toyota 86 and MX-5 (right-hand drive).

Known price: it sounds like a turbo V8, not like the V6 of the real car.

## Steel

The bare steel is the game's own metal, not grey paint.

- The donor's paint material is swapped in the livery list for the shared stock material `livery_standard_paint_chrome.mtx`. Stock chrome liveries use the same one.
- It reads three pictures: colour, shine, and a third one (the game calls it fresnel) where **black is bare metal and white is paint**. So steel, silver plastic and coloured paint can sit side by side on one sheet.
- Steel: colour about 66 to 70, shine about 191, sharpness about 66, the values of stock bare metal cars. The grain runs lengthwise.
- Without the swap the car would be shiny dark grey paint, because the donor's own material has a fixed shine.

The first Part III build loaded on Drift Yard. See [game results](../../docs/game-results.md) for the checks.

## Jet-age parts ("Nightjar 55")

`options/jetage.js` is an optional design in the style of 1955 show cars. It is available in the studio with `--option jetage`. Its positions and sizes are estimates (G).

| Part | Place | Size | Material, colour |
|---|---|---|---|
| Turbine nacelle | over the louvres, axis y 1.200 at z 1.02, 4 degrees down to the rear | 0.98 long, 0.28 across | teal, chrome lip and rings, bare ribs, 14 copper petals, fan with 15 blades |
| Glow ring in the nozzle | z 1.83 | 0.05 to 0.09 radius | lamp_amber, lamp `glow` |
| Pylon, four struts | z 1.16 to 1.86 | foot 6 mm under the skin | cream, chrome |
| Oil drum, copper lines | x -0.355, z 1.16 to 1.50 (right side only) | 0.12 across | cream, chrome straps, brass cap |
| Tail fins | x 0.57 to 0.65, z 1.28 to 2.11 | up to 0.18 high | teal, chrome edge, three cream blades |
| Bullet lamps | on the fins, z 2.09 to 2.18 | 0.06 across | lamp_red, lamp `brake` |
| Sun visor | over the top edge of the windscreen | 0.97 wide, 0.20 deep | teal, chrome edges |
| Three marker lamps | on the visor | 0.04 across | lamp_amber, lamp `side` |
| Side spear and flash | z -1.80 to 1.95, y 0.67 to 0.77 | spear 21 mm, flash up to 54 mm high | chrome, teal; cut at the front door joint |
| Copper side pipes | z -0.80 to 0.80, y 0.262, x to 0.975 | pipe 0.06, stubs 0.033 | copper, chrome shield with 15 slots |
| Portholes | three, front fender, y 0.64 | 0.045 across | chrome, dark |
| Bonnet spear and dart | middle, z -1.86 to -0.86 | dart 0.27 long | chrome |
| Bonnet blisters | x 0.34, z -1.50 to -0.90 | 0.18 wide, 0.05 high | teal, chrome ring and bars |
| Radio, compass | shelf at z 0.78; dashboard at z -0.56 | 0.40 x 0.17; 0.07 | teal, brass, cream; dial lamp `glow` |

## Sources

Wikipedia (DMC DeLorean), deloreandirectory.com, auto-data.net, iseecars.com, carsales.com.au, a scanned specification sheet, carsized.com (search result only), drawings from getoutlines.com. Photos and drawings were used for measuring only and are not part of the mod.
