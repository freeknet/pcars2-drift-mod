# RAM trucks: how the kit is put together, and how to make the next one

One kit for all RAM trucks. A truck is a small file in `trucks/` with choices (year, front, cab, bed, rear wheels, height). [truck.js](truck.js) turns the choices into places, sizes and surfaces, and every part asks there. What the parts should look like: [SPEC.md](SPEC.md). Marks: **[game]** seen in the game, **[files]** read from the files, **[tested]** ran here without the game, **[calc]** calculated, **[guess]** only the game can tell.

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

## The 2026 dually

**[files]** [Drift_Ram2026](trucks/Drift_Ram2026.json) has the crew cab, long bed and dual rear wheels. With `frontAxle` at −2.0385 m the driver stays in place. The 169.5 inch wheelbase puts the rear axle at 2.2668 m. The drop is 13 cm.

- `front: "hd2026"` picks the split lamps, five grille bars, tailgate, rear lamps, steps and tank. The white strip uses 17 and 18, like the 2019 strip. The two lower rows sit deep in black housings.
- `bonnet: "vented"` closes the bonnet over a simple engine and adds the raised centre, creases, vents and badges. `mirrorCaps: "chrome"` covers the tow mirrors.
- `stacks: 0` and `exhaust: "side"` give one 5 inch pipe behind the right rear wheel. The smoke starts at the lip.
- `wheels.style: "forged17"` gives polished wheels with eight holes and eight nuts. Each LT235/80R17 tyre is 235 mm wide. The gap between the rear tyres is 30 mm.
- `colours.stripes: false` clears the stripes and pin lines. `colours.metallic: true` adds fine flecks to the paint and shine. Granite Crystal starts at RGB 29, 32, 37.
- `cabin: "hd2026"` gives the brown and black cabin, column lever, map and wide cluster. The main pivots follow the raised 2019 dials. The speed scale runs to 120 mph at 1.935° per mph. Only the six needles give readings.

**[tested]** The near, mid and far counts are 434,921, 182,613 and 62,763. The 2019 counts before and after were 595,246, 219,238 and 59,147. The driver picture shows the scales above the rim.

**[calc]** The [car](../../cars/Drift_Ram2026.json) weighs 3,300 kg. At 1,000 hp the push is 1.95 in first, 1.42 in second and 1.04 in third. First reaches 70 km/h, second 96. An earlier version had 850 hp and a first and second gear close together (76 and 82 km/h). It could not hold a slide: [results](../../docs/game-results.md#ram-3500-of-2026-31-december-2026). The steering setting and both garage setups give 9:1. At 48° each way that is 864° from lock to lock. The tyres have 480 and 460 kPa and 30 mm of squash.

**[guess]** Check the white strip by day, the lamps at night, the paint in sunlight, the needles and the driver's view. Check tyre clearance at full lock, roll in a slide, smoke at idle and the engine sound.

## The next truck

1. Copy `trucks/Drift_Ram3500.json` and change the choices. `prefix` must be new. All parts build with the cabs `crew` and `mega`, the beds `short`, `standard` and `long`, single and dual rear wheels, a closed bonnet, no stacks and stock height. **[tested]** as geometry only: nobody has looked at pictures of these mixes yet.
2. **A new front:** add a function to `fronts` in `nose.js` under the name you give in `front`. Ready: `hd2019` and `hd2026`. Missing: `hd2016` (2016 crew cab long bed: the older face with the cross-shaped grille) and `rebel2022`.
3. **A 1500 is another truck:** the 2022 Rebel has a smaller body, five or six lugs and a petrol engine. The surfaces in `truck.js` are those of the heavy duty, so it needs a second set of curves there, chosen by a new option, and an engine file of its own.
4. The dashboard defaults to the 2019 one. The 2016 truck has an older one.
5. The car file in `cars/`, and all the places in the skill `new-car`.

## Things to know

- **Lowered by the game.** The body is drawn at stock height. A truck with `drop` gets `GraphicalOffset` of the same size in its car file, and `build.js` lowers the wheels in `parts.json` by it, so that they stand on the road. **[game]** The stock cars only use up to 5 cm of this, ours 15, and it works.
- **Tyres need real truck pressure.** The game presses a tyre flat in the physics and draws it round. With the 200 to 250 kPa of the donor the wheels stood 6 cm deep in the road, 8 cm in a slide. Now 480 and 450 kPa, and `squash` 0.028 in the car file makes the tyre of the physics that much larger than the drawn one: about 1 cm at rest, 3 cm at worst. A heavier or lighter truck needs other numbers: read `mTyreHeightAboveGround` in the shared memory, at rest and in a slide. **[game]**
- **Body roll.** The donor is a soft off-road truck: 8 degrees of lean per g. Springs, bars, dampers, a low centre of weight and the tyre pressure bring it to 2. **[game]**
- **Smoke** has two outlets at the stacks on the 2019 truck. `parts.json` holds place and direction for each pipe, and the builder writes as many exhausts as the truck has, up to three.
- **Clutch.** No clutch in the game's own list holds this engine, so the builder writes a record of our own (`driveline.clutchTorque`).
- **Power** **[calc]**: 1,038 hp at 3,500 rpm, 2,394 Nm at 2,750 rpm, 3,000 kg. Push against rear grip 1.41 in second and 1.03 in third gear.
- The game has no maker RAM or Dodge, so the truck stands under "RWD".

## The 2019 truck after the game pictures

### Headlamps

**[game]** In `headlight.png` the grey film covers the whole lamp. The fog lamps shine and the white strip is dull.

**[files]** The Boss, the street cars, the RX-7 and the DeLorean use window glass over the lamps. On the RAM the livery sends `FOR_FUNHA_16_WINDOWS` to `common_glass_combi_diffuse`. At (.25, .25) that is RGBA (66, 63, 66, 44) with white specular. The black border at (.75, .25) has alpha 255. The window shader has Fresnel .67 and reflection factor 1. The Ford's own window sheet has a lighter patch at (.97, .12) with alpha 30, still grey. Its `LIGHT_LENSE` uses the translucent lamp shader with Fresnel .15 and reflection .6. In the Ford's lights mesh it serves the reverse and centre brake lights. The Radbul and 288 GTO have their own translucent lamp sheets.

**[tested]** The headlamp has a bevel of window glass round the opening. The projector has a reflective ring with the bulb showing through it. The strip takes the white swatch and the fog signal (17 and 18, strength −.8) in place of 1 and 2 at −.35. **[guess]** This should light it by day when the fogs shine. Check both ends of the strip and the projectors at night.

### Instruments

**[files]** In the Ford's cockpit settings the six gauge names are in section 50. In the first section the table starts at byte 704, after 264 bytes, 40 per gauge and 200 more. Each pair of floats gives the high reading and the travel in degrees. In order they are speed (193, 232), revs (7000, 234), oil pressure (550, −78), oil temperature (150, −78), water (120, −78) and fuel (1, −78). The Mustang's table in the same place gives 225 and 234 for speed. The old RAM dial used 193 as the travel and 140 mph as the limit.

**[game]** At 24 and 26 mph the old dial reads about 36 and 39. **[calc]** Fitting a line to red pixels along each shaft in the two crops gives about −89° and −84° from twelve, clockwise positive. From the drawn zero at −135° that is about 46° and 51°. The file gives 232 × 1.609344 / 193 = 1.935° per mph, or 46.4° and 50.3°. The pictures agree within about a degree or two. There is one pair for speed and no break in the scale. The new dial ends at 120 mph, 193.12 km/h. The tach stays at 234°. The small dials turn backwards. The oil pressure scale ends at 80 psi (550 kPa), the temperatures at 150 and 120 °C. **[guess]** Check the small needles at a known fuel level and when warm.

**[tested]** The screens show the engine name and a drawing of the two turbos. The three pillar instruments still have fixed needles. Only the six in the cluster have moving slots.

### View from the seat

**[game]** In `driver-view.png` the old pod centres are at x 616 and y 374, 472 and 572. The wheel starts at y 621, the dash at about 616 and the foreground hides everything below about 770. **[calc]** The cockpit file gives (.461, 1.536, −.278). Looking straight ahead with 1150 pixels of focal length at 1600 wide puts the old pod at x 615 to 616, y 372, 470 and 569. It puts the wheel top at 614 and the dash at 616. The turbo and the foot of the glass also line up. This is the `driver` view, 69.65° across.

**[tested]** Both main faces now fit above the rim. Their centres rose 192 mm and moved 91 mm forward. The pivots follow the faces. The pod moved 81 mm towards the pillar to clear the speedometer. The blades park at .016 of the glass height instead of .075, about 27 mm lower in the middle. **[calc]** The brow projects near y 490, below the horizon and near the foot of the glass. The front lip of the bonnet opening projects near y 530, behind the cluster. **[guess]** Check the road and the lower ticks with the driver's hands in view.

### Smoke

**[game]** In the slide picture there is smoke at the tyres and none at the stacks. **[files]** The installed truck has two outlets, with the target 50 mm up and 25 mm back from each. The multiplier is already 1.0. Of 242 stock records, 11 use this maximum, including the Ferrari 330 P4, Ford GT40 Mk IV and Lotus 72D. The Ford donor uses .4, the Audi R18s .3 and four cars use zero.

**[files]** In `IGPHASEFX`, `effectdefinitions.edx` gives ExhaustSmoke its own system, `exhaustsmoke.psx`, attached to EXHAUST. The point emits 45 puffs per second, up to twice that with revs, with a limit of 25 alive. RPM ratio also increases speed and growth and shortens life. Emitter speed cuts emission at 8 m/s, brings life down to one hundredth and fades alpha to zero. The distance limit is 15 m. The two greys (.3 and .15) have alpha .125 before those cuts. The material uses `tyreSmoke.dds` and fades near the camera. The CRD multiplier goes through MiscFactor3 and scales alpha from zero to one over 0 to 1. There is no extra gain shown above 1.

**[files]** The system has no throttle or temperature input. The engine files have cooling and warning temperatures but no named exhaust smoke control. The backfire and heat haze have separate settings. The two BlownEngine systems are for damage and use pale smoke. Their position is a separate CRD entry. The executable names the exhaust particles and the blown engine effector separately. **[guess]** An extra condition in the game could still affect when the emitter runs.

**[tested]** The kit now puts the outlets at y 2.32, 40 mm above the middle of each sloping lip. **[guess]** Look from 3 to 6 m away at idle and on a short throttle blip while stopped, then below 10 mph. If the lip still hides the start, try y 2.38, then 2.30. Move the targets by the same amount. The stock effect cannot give a dark plume under load at speed just for this truck. Its colour and fade are shared.

### Rear paint

**[tested]** The red line goes round the corners and across the gate at y 1.278, clear of the letters. The cab turn has more rows across the belt and shorter triangles on each side of the arc. **[calc]** In the close view the sharp teeth lower down, near y 1.31, follow the tree line in the picture maker. At image row 540, x 571 to 584, the reflected vertical direction rises smoothly from .103 to .145 while the tree height falls from .174 to .090. The light changes at that crossing. **[guess]** Look at the belt in the game against a straight reflected edge.
