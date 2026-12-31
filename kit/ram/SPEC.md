# RAM trucks: the build sheet

One kit for many trucks. The first is `Drift_Ram3500`: a black 2019 RAM 3500 with extended cab, 8 foot bed, two wheels on each side behind, lowered, and a 6.7 litre Cummins with **two turbos one after the other** (compound). Planned next, all owned by the owner: a 2026 3500 dually, a 2016 3500 crew cab with long bed, a 2022 1500 Rebel.

So no module may count on this one truck. A truck is a file in `trucks/` with options (year, front, cab, bed, rear, drop, engine, bonnet, stacks, colours, plate). `truck.js` turns them into places and surfaces. **Every place that depends on cab, bed or wheelbase comes from `truck.dims`**, everything at the engine and the front end from `truck.dims.front` (the front axle).

## Interface

A module is `module.exports = truck => ({ build({ stance, detail }) { return [parts] } })`, `detail` is `near`, `mid` or `far`. Parts are made with `S.part(name, material, shape, { uv: spot('chrome'), crease, slot, lamp, ... })` from `kit/delorean/textures/shapes.js` (short, good helpers: `box`, `plate`, `lathe`, `tube`, `loft`, `sheet`, `curve`, `roundRect`, `move`, `turn`, `chain`, `mirror`; read that file first) or with `kit/boss/panel.js` (`net`, `fill`, `spline`, normals of a smooth surface). Same part names in all three levels.

- `spot(name)` from `kit/delorean/textures/sheet.js` gives the colour. Names: `node -e "console.log(require('./kit/delorean/textures/sheet').NAMES.join(' '))"`. Useful: chrome polish steel iron black glossBlack dark rubber red rimRed alu copper brass gasket heatShield leather cloth carpet dash trim screen number underbody ledRed ledAmber yellow blueGrey lead alloy.
- Materials: `paint` (truck colour), `metal`, `plastic`, `rubber`, `carbon`, `copper`, `interior`, `lamp_white`, `lamp_red`, `lamp_amber` (these all on the shared parts sheet), `glass`, `glass_black`, `wheel`, `wheel_alpha`, `tyre`, `tread`.
- Letters: `kit/boss/letters.js`, `text('CUMMINS', { height, detail })` and `solid(glyphs, depth, { bevel, place })`.
- Look at it: `node --no-warnings --experimental-ffi kit/ram/build.js --view engine,bay --only cummins --quick --out build/ram-ref/work/<you>`. Views: front rear side nose face back tail lamp engine engineleft bay bed stacks wheel wheelrear under cabin dash seats gauges upper top left right low menu, or `--eye x,y,z --target x,y,z --angle n`. `--check` counts triangles and finds turned faces. `--trace` prints where a module broke.

## Axes and measures

Metres. x left is plus (the driver sits left), y up, z backwards: the nose is at negative z. z 0 is halfway between the axles. **y 0 is the road under a truck at stock height.** This truck is lowered by `truck.drop` 0.15, so its wheels stand at y 0.57 (`truck.hub`) and the real road is at y 0.15. Draw everything else at stock height and never think about the drop.

This truck: axles at z -2.0385 and 2.0385. Nose of the front bumper -3.016. Bonnet front edge -2.871, foot of the windscreen -1.709 (y 1.508), top of it -0.869 (y 1.938). Gap fender to front door -1.424, behind the front door -0.359, behind the small rear door 0.262. Cab rear wall 0.532 (at the belt). Bed from 0.567 to 3.147. Rear bumper to 3.277. Sill y 0.475, belt line y 1.41, roof y 1.967, bed rail y 1.445, bed floor y 0.93, cab floor y 0.63.

Surfaces as functions: `truck.side(y, z)` half width of the body, `truck.hood(x, z)` height of the bonnet, `truck.screen(x, t)` windscreen, `truck.roof(x, z)`, `truck.wall(y)` rear wall of the cab.

## What it is

**Look.** All black, gloss, low and wide. Second colour: Cummins red, used on purpose and little (charge pipes, tow hooks, traction bars, brake calipers, stitching). Polished metal for turbo housings, stacks and wheel lips. Clean, expensive show truck that also drifts, not a farm truck. No rust, no dirt.

**Engine: `cummins.js`.** The real thing: 6.7 l straight six, bore 107, stroke 124 mm, 1.06 m long, 0.73 wide, 0.96 high, iron block, 24 valves. It stands lengthwise, centre x 0, front of the block (fan side) at `front - 0.48`, rear at `front + 0.58`, crank at y 0.80, top of the valve cover at y 1.30. The bonnet has a big opening over it (x -0.60 to 0.40, z `front - 0.60` to `front + 0.12`), so one looks straight at the engine from outside and from the bonnet camera: this is the show piece of the truck.
- Right side (passenger, x minus): exhaust side with the manifold and both turbos. Left side (x plus): intake side, injection pump, filters, fuel rail, brake booster behind.
- **Compound turbos, how it works:** air filter -> **big low-pressure turbo** ("atmosphere" turbo, S480: 80 mm wheel, compressor housing about 0.28 m across) -> cold pipe -> **small high-pressure turbo** on the manifold (S363 size, housing about 0.20 m) -> hot pipe -> intercooler in front of the radiator -> pipe back -> intake horn on the left of the head. Exhaust: manifold -> small turbine -> big turbine -> 5 inch downpipe to the rear. About 70 psi together, wastegate 45 mm on the hot pipe between the turbines.
- The big turbo sits in front on the right (about x -0.40, y 1.36, z `front - 0.36`), **so high that its housing stands through the bonnet opening** by about 0.10 m, inlet forward with a polished bell mouth and a visible billet wheel with blades. The small one sits behind it at the manifold (x -0.34, y 1.16, z `front + 0.05`).
- To be seen: V-band clamps, braided oil lines, polished compressor housings, dark cast turbine housings with heat blanket, red pipes with silicone boots and T-bolt clamps, valve cover with CUMMINS in raised letters, six injector lines with nuts, fuel rail, serpentine belt with pulleys, alternator, fan with shroud, radiator, two batteries, fluid tanks, wiring looms, coil of heater hoses, twin fuel filters.
- Bay: x up to 0.72, floor open, firewall at `front + 0.62`, radiator at `front - 0.68`. Nothing may pass through the bonnet outside the opening: stay 2 cm under `truck.hood(x, z)`.

**Cabin: `cabin.js`.** 2019 heavy duty inside in black, red stitching. The driver's eye is at (0.461, 1.536, -0.278). Steering wheel: slot `STEERINGWHEEL`, drawn flat round its axle, face to +z, radius 0.195; the builder hangs it at (0.462, 1.282, -0.715), leaning 20.7 degrees. **Lever: slot `GEARSHIFT` with `at: [0.080, 0.913, -0.673]`** (needed). Needles, slots with `at`, drawn at zero, face to +z, and `tilt`: `NEEDLE_SPEED`, `NEEDLE_TACH`, `NEEDLE_FUEL`, `NEEDLE_WATER`, `NEEDLE_OILP`, `NEEDLE_OILT`; the donor's own places are SPEED (0.342, 1.266, -1.081), TACH (0.582, 1.266, -1.081), the small four at y 1.354, z -1.105, x 0.394 water, 0.440 fuel, 0.482 oil temperature, 0.527 oil pressure, all tilt -13. They may sit elsewhere on our dash.

**Wheels: `wheels.js`.** 24 inch forged, two behind each other at the rear: the front one bulges out, the rear outer one is deep, with ten holes or spokes, polished face, black inside. `stance.rear.width` is the width over both tyres.

**Chassis: `chassis.js`.** Frame, axles, springs, traction bars, drive shaft, tank, arch liners, exhaust, brakes. Seen from low cameras and through the arches.

**Body: `skin.js` with `nose.js` and `paint.js`, and `bed.js`.** Painted parts take `uv: require('./sheet').auto` (or `.left .right .top .plain`), the layout of the one paint picture. `bed.js` draws everything behind the cab: bed, dually fenders, tailgate, lamps, rear bumper, stacks.

## Rules

- Near, mid, far. Whole truck at most 640,000 / 240,000 / 70,000 triangles. Your share stands in your task.
- Real parts: thickness at edges, bolts, clamps, seals. No holes, no turned faces, no two faces in one place (3 mm apart at least). Our pictures also show back faces, so trust `--check`, not the picture.
- Left and right mirror each other, except the engine, letters and the cabin.
- Comments in plain, simple English, with the reason and not the step. No paths or names from this PC in files.
- Everything you write lies in `kit/ram/<your files>` and `build/ram-ref/work/<you>`. Do not start the game, install, commit, or touch other files. Do not delete files you did not make.
