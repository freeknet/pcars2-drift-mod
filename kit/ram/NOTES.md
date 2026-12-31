# RAM trucks: how the kit is put together, and how to make the next one

One kit for all RAM trucks. A truck is a small file in `trucks/` with choices (year, front, cab, bed, rear wheels, height). [truck.js](truck.js) turns the choices into places, sizes and surfaces, and every part asks there. What the parts should look like: [SPEC.md](SPEC.md). Marks: **[tested]** ran here without the game, **[calc]** calculated, **[guess]** only the game can tell.

`N` = `node --no-warnings --experimental-ffi`, in `_DriftMod`.

| To do | Command |
|---|---|
| Pictures | `N kit/ram/build.js Drift_Ram3500 --view front,left,cabin --out <folder>` (`--quick`, `--lit`, `--only bed`, `--steer 48`) |
| Triangles, turned faces, missing names | `N kit/ram/build.js --check --detail near` (`mid`, `far`) |
| The kit, into `build/kit/drift_ram3500` | `N kit/ram/build.js Drift_Ram3500` (2 to 3 minutes, `--mesh-only` keeps the finished pictures) |
| The car, without touching `build/cars` | `N tools/build-cars.js --specs <folder with only Drift_Ram3500.json> --out <scratch folder>` |

## Parts

| File | What |
|---|---|
| `skin.js`, `skin-shell.js` | Fenders, doors, bonnet, roof, cab, glass |
| `trim.js` | Tow mirrors, cab lights, wipers, aerial, third brake light |
| `nose.js` | Grille, lamps, bumper. One function for each front, chosen by `front` |
| `bed.js`, `bed-tail.js`, `bed-load.js` | Bed, dually fenders, tailgate, lamps, bumper; stacks, headache rack, bottles |
| `cummins.js` | The engine with both turbos |
| `chassis.js` | Frame, axles, springs, exhaust, wheel wells, running boards |
| `wheels.js` | Wheels and tyres, single or dual |
| `cabin.js` | Dash, seats, dials |
| `paint.js`, `sheet.js` | The paint picture and where each surface lies in it |

## The next truck

1. Copy `trucks/Drift_Ram3500.json` and change the choices. `prefix` must be new. All parts build with the cabs `crew` and `mega`, the beds `short`, `standard` and `long`, single and dual rear wheels, a closed bonnet, no stacks and stock height. **[tested]** as geometry only: nobody has looked at pictures of these mixes yet.
2. **A new front:** add a function to `fronts` in `nose.js` under the name you give in `front`. Ready: `hd2019`. Missing: `hd2026` (2026 dually), `hd2016` (2016 crew cab long bed: the older face with the cross-shaped grille) and `rebel2022`.
3. **A 1500 is another truck:** the 2022 Rebel has a smaller body, five or six lugs and a petrol engine. The surfaces in `truck.js` are those of the heavy duty, so it needs a second set of curves there, chosen by a new option, and an engine file of its own.
4. The dashboard is the 2019 one. The 2016 truck has an older one.
5. The car file in `cars/`, and all the places in the skill `new-car`.

## Things to know

- **Lowered by the game.** The body is drawn at stock height. A truck with `drop` gets `GraphicalOffset` of the same size in its car file, and `build.js` lowers the wheels in `parts.json` by it, so that they stand on the road. **[game]** The stock cars only use up to 5 cm of this, ours 15, and it works.
- **Tyres need real truck pressure.** The game presses a tyre flat in the physics and draws it round. With the 200 to 250 kPa of the donor the wheels stood 6 cm deep in the road, 8 cm in a slide. Now 480 and 450 kPa, and `squash` 0.028 in the car file makes the tyre of the physics that much larger than the drawn one: about 1 cm at rest, 3 cm at worst. A heavier or lighter truck needs other numbers: read `mTyreHeightAboveGround` in the shared memory, at rest and in a slide. **[game]**
- **Body roll.** The donor is a soft off-road truck: 8 degrees of lean per g. Springs, bars, dampers, a low centre of weight and the tyre pressure bring it to 2. **[game]**
- **Smoke** comes out of the stacks. `parts.json` holds place and direction for each pipe, and the builder writes as many exhausts as the truck has, up to three.
- **Clutch.** No clutch in the game's own list holds this engine, so the builder writes a record of our own (`driveline.clutchTorque`).
- **Power** **[calc]**: 1,038 hp at 3,500 rpm, 2,394 Nm at 2,750 rpm, 3,000 kg. Push against rear grip 1.41 in second and 1.03 in third gear.
- The game has no maker RAM or Dodge, so the truck stands under "RWD".
