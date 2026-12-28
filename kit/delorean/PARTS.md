# DMC-12: who builds what, and how the parts meet

Read first: `kit/CONTRACT.md` (part format), `REFERENCE.md` (numbers, details), `docs/own-body.md` (way into the game).

## What the car is

**Decided by the owner, 27 December, 19:45. This replaces the plan of an "own 1950s dressing" and everything the report of step 1 says about it.**

The DeLorean time machine as it looks in Back to the Future Part III after the repair in 1955: a real DMC-12 with whitewall tyres on 1950s wheels, the open box with vacuum tubes on the bonnet, and the film car's bands, cables, coils, vents and reactor. It is a private fan model. All shapes and pictures are made by us, from what photos show.

So: no scoop, no copper side pipes, no teal and cream, no jukebox front. The steel stays bare. A third builder, C, makes the film parts in `parts/film.js`. **Builder B: leave `dressing.js` and `paint/dressing.js` out** (if they exist already, they will not be used) and give the time to wheels, trim and cabin.

## Who owns which file

Two builders at the same time. Each changes only the own files. Wishes for shared files go into the report.

| | Builder A: body | Builder B: dressing, wheels, cabin |
|---|---|---|
| Modules in `parts/` | `body.js`, `glass.js`, `lights.js` | `wheels.js`, `trim.js`, `interior.js`. Builder C: `film.js` |
| Pictures | in `textures/make-textures.js`: headlamp, tailLamp, turnLens, marker*, plateLight, bandRear, grille | in the same file: gauges, centreDash, leather, carpet, steer, mouth, heat, discFace, louvre, plateRear, wheel and tyre sheets; and `paint/dressing.js` |
| Boxes on the paint sheet | plainSteel, plainFascia | scoop, stripes, plainTeal, plainCream, plainCopper |

`textures/make-textures.js` has two owners: change only the functions of your own areas and read the file again right before you save.

Shared, ready, change only after asking the lead: `stance.json`, `sheet.json`, `materials.json`, `build-body.js`, `preview.js`, `shape/*`, `textures/sheet.js`, `textures/shapes.js`, `paint/make.js`.

One exception: a line in `shape/lines.js` that is clearly wrong may be fixed by builder A, with `shape/check.js` run after it.

## Parts, slots, places

A piece goes by its `slot`. Without one: steel, paint and glass go to BODY, lamps to LIGHTS, `interior.js` to INTERIOR, all else to CHASSIS.

| Module | Pieces | Slot, material |
|---|---|---|
| body | BONNET, FENDER, DOOR, ROOF, QUARTER, NOSE, TAIL; SILL, BAND_FRONT, BAND_REAR, LIP, SKIRT, STRIP; arch liners, floor, dark strips behind gaps, lining behind the pillars | none. steel; paint for NOSE and TAIL (box or views, silver); plastic for black parts |
| glass | windscreen, door windows, quarter windows, black borders, glass under the louvres | none. glass, glass_black |
| lights | headlamps, indicators, side markers, tail lamps, reverse lamps, plate lamps, lamp fields, grille and badge | none. lamp_white, lamp_red, lamp_amber with `lamp` head, side, tail, brake, reverse, none |
| wheels | rims, tyres, blur, discs | WHEEL_xx, TIRE_xx, WHEEL_xx_BLUR, DISC_xx |
| trim | louvres, slats of the quarter window, ribs of the slot, mirrors, wipers, handles, locks, exhausts, rear plate | none. plastic, chrome, metal |
| interior | dashboard, tunnel, seats, belts, door skins inside, steering wheel | INTERIOR; the wheel is found and hung up by the builder |
| film (builder C) | tube box on the bonnet with frame, straps and wiring; bands round the body with brackets; cables, coils, vents, reactor, roof parts; cabin: flux capacitor on the back wall, time displays, switches | none; cabin pieces INTERIOR. metal, chrome, plastic; lamp materials for what glows |

Words that must not be in the name of an extra node are listed in `docs/own-body.md`. Piece names inside a module are free, but must be the **same at near, mid and far**.

Rules the builder checks:

- BODY, CHASSIS, all WHEEL, TIRE and WHEEL_BLUR must exist. Every slot needs pieces at each of its levels.
- **No CALIPER**: this donor has none, and discs turn with the wheel. Leave calipers out.
- `wheels.js` exports `tyreSkin`, `trim.js` exports `EXHAUSTS = [[0.507, 0.366, 2.05], [-0.507, 0.366, 2.05]]`.

## How the parts meet

- **Skin.** Everything on the outside takes its place from `shape/surface.js`: `side(z, y)`, `top(x, z)`, `front(x, y)`, `rear(x, y)` give the point, `normal(x, y, z)` the direction. Never type a skin coordinate.
- **Lines.** `shape/lines.js` has all joints as `L.name`, left half, listed with places in REFERENCE.md. Two neighbours use the same line, one of them with `back()`.
- **Panels.** `panel({ name, chart, legs, holes })` in `shape/panels.js` cuts a panel from its lines. Kinds of edge: `gap` between two panels, `lip` free edge or edge at glass, `arch` wheel opening, `seam` no groove, `mid` middle of the car.
  Tested with bonnet, door and roof. Use triangles of 12 mm (`h: 0.012, line: 0.008`) on the pillars: with 24 mm the shading ripples there.
- **Glass** lies 4 mm under the steel, ends 12 mm behind its edge and has the black border. A cuts the opening with `lip`, so nothing else is needed.
- **Louvres.** A leaves the field `L.deck`, `L.deckSide`, `L.deckFront` open, with a dark glass 40 mm below the skin. B fills it.
- **Slot and quarter slats.** A makes the dark hollow 25 mm deep, B the ribs and slats in it.
- **Handles, locks, strip.** A makes the strip with its joints and the recess for the handle. B makes handle and lock.
- **Mirror** stands on the black triangle in the front corner of `L.doorWindow`. A makes the triangle, B the mirror.
- **Lamp fields** are holes in NOSE and TAIL, all A.
- **Arches.** Edges in `shape/arches.js`. At full lock the inner wheel stands at 51 degrees, with 5 cm bump and 6 cm droop (`stance.json`). The liner must stay clear of that; the tyre reaches in to x 0.48.
- **Cabin.** A ends at the lining behind pillars and roof and at a dark wall under the windscreen (z about -0.70). B stays inside: dashboard top not above y 0.80, nothing outside x 0.70 below the belt line.
- **Tube box.** On the bonnet, which stays whole under it. Its feet follow `top(x, z)`. The driver's eye is at y 0.942: do not hide the road ahead completely.
- **Film parts at the doors.** The gull-wing doors stay shut in the game, so bands and cables may cross the door joints. Louvres and rear glass: B builds the plain ones; C says in the report which pieces of B the film car does not have.

## Pictures

- **Paint sheet**, 4096 pixels, 700 per metre, layout in `sheet.json`. Steel and paint pieces from `panel()` get their place on it by themselves. For free pieces: `paint(view)`, `plainPaint('plainTeal')`, `free('scoop', p => [a, b])` in `textures/sheet.js`.
- Paint on the car's skin and all patterns of the dressing go into **`paint/dressing.js`** (B), which `paint/make.js` runs last if it exists:

  ```js
  exports.draw = sheet => {
    sheet.box('scoop', (a, b) => [LOOK, amount]);      // a, b: metres in the box
    sheet.view('left', (z, y) => null);                  // null: leave the steel as it is
  };
  ```

  A LOOK is `{ d: [r, g, b], s: [r, g, b], g: sharpness, metal: 0 for bare metal or 255 for paint, grain: 0 to 1 }`. Ready ones are in `paint/make.js`.
- **Parts sheet** for all else: `spot('chrome')` for a plain colour, `picture('headlamp', at)` for a drawn area.
- **Wheel sheet**: `wheelFace`, `wheelBand`, `wheelSpot`. **Whitewall**: radius 0.390 to 0.446 on the tyre sheet (`WHITEWALL`), already drawn.

## Build and look

Run from the mod folder.

```
node kit/delorean/shape/check.js                      outline against 44 measured points
node kit/delorean/textures/make-textures.js           parts, wheel and tyre pictures, 15 s
node kit/delorean/paint/make.js                       steel sheet, 20 s
node kit/delorean/preview.js --parts body,glass       only these modules (names of files in parts/)
node kit/delorean/preview.js --style stripes          zebra: shows dents
node kit/delorean/preview.js --style sides            faces seen from behind are pink
node kit/delorean/preview.js --lines --view side      our lines over the drawing
node kit/delorean/build-body.js                       everything, into build/kit/delorean
node kit/delorean/build-body.js --placeholder         plain test car, needs no modules
```

`--photo`, `--over` and `--pick <view> x,y` work with the reference photos. They are not in the mod; set `DELOREAN_PHOTOS` to their folder. `--pick` tells where in the car a pixel of a photo lies.

While both work at once, build into an own folder (`--out <scratch>`); only the lead writes build/kit/delorean.

**Careful:** `tools/build-cars.js` needs two small changes before it can take this car (donor cockpit node `INTERIOR1`, material swaps for the steel). Until they are in, a finished `build/kit/delorean` makes it refuse every car. While the folder is missing, it only leaves this car out.

## Budget

At most 65,535 points in one mesh; the builder splits BODY, CHASSIS, LIGHTS and INTERIOR by itself. Aim, near level: body 90,000, glass 6,000, lights 30,000, wheels 25,000 a corner, trim 40,000, interior 60,000, dressing 40,000. mid about a quarter, far about a twentieth.
