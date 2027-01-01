# A car with a complete body of our own

The Mazda RX-7 (`Drift_RX7`) is not in the game. It is a clone of a base-game car, like our other drift cars, but **everything one sees from outside is ours**: body, windows, lamps, wheels, tyres, seats. The donor gives the chassis, the engine sound, the driver and the cockpit. This page says how that works and how to make the next one.

What is known, and how:

- **[game]** seen in the real game (see `game-results.md`)
- **[files]** checked on files, or counted over the stock cars
- **[guess]** only the game can show it, and nobody has looked yet

**The RX-7 works in the game** (27 December 2026): it loads, the menu page is right, and body, green livery, wheels and lights look right. In the first slide tests with the test driver it held a slide longer than the F40 and the easy MX-5.

## Build it

```
node --no-warnings kit/rx7/textures/make-textures.js        our pictures for lamps, trim, wheels and tyres
node --no-warnings kit/rx7/paint/make.js                    the paint. Again after every change of the body
node --no-warnings kit/rx7/paint/menu.js                    the picture for the car menu
node --no-warnings kit/rx7/build-body.js                    all meshes, into build/kit/rx7
node --no-warnings --experimental-ffi tools/build-cars.js   all cars, into build/cars
node --no-warnings --experimental-ffi tools/menu-assets.js cars
node tools/install.js --stage all
```

For close-up pictures with our textures, glass and shadows, without the game: `node --no-warnings kit/rx7/studio.js --view hero,lamp,wheel --out <folder>`. `--style lime` shows plain green, `--detail mid` or `far` the other levels, `--eye x,y,z --target x,y,z --angle n` a free view.

`build-body.js` must run **before** `build-cars.js`. Without `build/kit/rx7/parts.json` the car builder leaves the RX-7 out, says so in a line that starts with NOTE, and builds the other cars. (`tools/test-tune.js` counts the cars, so two of its checks fail as long as the RX-7 is left out.) A kit build that fails leaves the last good kit alone.

For the first try of a **new** car, use the box car: `build-body.js --placeholder`. It is a rough green box with windows, lamps and wheels, made of the same nodes as the real car. If the box drives, the way into the game is proven, and later faults are faults of a mesh or a picture.

## The donor: Mazda_MX5_Radbul

| | FD3S wanted | MX-5 Radbul | GT-86 Rocket Bunny | Skyline R34 SMSR |
|---|---|---|---|---|
| Wheelbase, m | 2.425 | **2.330** | 2.578 | 2.664 |
| Tyre width front / rear, m | 0.245 / 0.275 | **0.245 / 0.275** | 0.255 / 0.285 | 0.275 / 0.305 |
| Weight, kg | 1180 | **1310** | 1373 | 1515 |
| Steering lock, degrees | 55 | 65 | 60 | 34 |
| Class | Drift | **Drift** | Road C | Track Day B |

All three are rear drive with six gears and have no DLC ID. The Radbul is right-hand drive: its steering wheel sits at x -0.376. Its engine file says 2.622 litres, the size of the four-rotor Mazda 26B in the real Radbul, so its sound should be that of a rotary. No other car in the list has such an engine, so the Radbul decides itself.

## What is in the car model

The `.vhf` lists the parts of a car by name. All 241 stock cars have BODY, CHASSIS, STEERINGWHEEL and four each of WHEEL, WHEEL_BLUR and TIRE. Every other part is missing in some stock car, so it may be left out. **[files]** The builder therefore gives each needed name one of our meshes, and drops the rest.

| Part | In the RX-7 |
|---|---|
| BODY | ours: paint and glass. More than 57,000 points are split into BODY and PANELS_2 ... Each of them has all levels, or its panels would vanish 7 m away |
| CHASSIS | ours: all outer trim without paint. Its last level holds the whole car, because from 60 m to 2 km the game shows nothing else |
| LIGHTS | ours. A number at each point says which lamp of the car lights it |
| LIGHTGLOWS_F, _R | ours: the glow round a lit lamp. **[guess]** see below |
| WHEEL, WHEEL_BLUR, TIRE, DISC, CALIPER | ours |
| INTERIOR | ours, seen from outside through the windows |
| STEERINGWHEEL | ours. `build-body.js` cuts the wheel out of the interior and puts it on the donor's own matrix, because that one turns and the driver's hands are there |
| BONNET, BOOT, BUMPER_F, BUMPER_R, WIPER, SHADOW | left out. So nothing opens or falls off, and there is no damage model |

Kept from the donor without a change: collision hull, driver, animations, tyre physics. The hull belongs to a car that is about 20 cm shorter, so nose and tail can dip a little into a wall.

`vehicles\cars.lod` says how far each level is shown: body and lamps 7, 30, 61 m; wheels 7, 12.5, 63 m; CHASSIS 7, 30, 60 m and then 2 km. **[files]**

### From the driver's seat

**Which material may be used in the cockpit view.** A lamp material with the switch `BROKEN_LIGHT` shows nothing there, although it is fine from outside. The Ferrari 288 GTO has it, the Radbul has not. In the first version of the DeLorean cabin only the painted edges were to be seen, no dashboard and no floor. The donor's dashboard material (`…_COCKPIT_GLOW`) has the same pictures and lamp numbers without that switch, so `kit/delorean/build-body.js` uses it for everything in the cockpit model. **[game]**

**The outside paint shows nothing there either.** Until 29 December 2026 the painted parts of the Supra and Eclipse cabins (23 and 50 pieces: gauge panel, dial numbers, seats, door panels, the plum cage) were in the file and stayed invisible in the game. No offline picture shows that. Whatever one sees from the seat needs the `_PAINT_CPIT` material, `paint_inside` in our builders. The builder in `kit/delorean/` now does this by itself.

**The bonnet camera** is in the donor's `.cgp`, 0x5C in its data: x, y, z. If something of ours stands there, move it with `"bonnetCamera": [0, 1.22, -0.8]` in the `kit` block of the car. **[game]**

The cockpit archive stays the donor's: dashboard, gauges, cage, gear lever, handbrake and hands are those of the Radbul. Its cockpit model also holds a stock bonnet, front bumper, body and chassis, and those would show. So the car has a cockpit model of its own, `Drift_RX7_Cockpit.vhf`, in which **BODY_CPIT is our body** and those stock parts are gone. The driver looks over our bonnet, from a Radbul's seat: the eye point in the donor's file is x -0.373, y 0.942, z 0.480, about 20 cm under our roof. The Radbul is an open car, so its cockpit has no roof. `build-body.js` makes one: the painted skin round the cabin, turned inside out and dark, with the windows left open. `Drift_RX7_Cockpit.bin` is the donor's settings file with the new name written into it.

- The donor's cage takes its colour from one spot of the paint sheet: pixel (41, 4055) of 4096. The painter fills that corner with silver. **[files]**
- If the donor's chassis part was also the floor, a dark plate of ours just above the road shows instead of the road. **[guess]**

## Wheels and wheelbase

`wheels.front.z` and `wheels.rear.z` in the spec move an axle. The builder writes the wheel place into the `.vdfm` and moves the hubs, the wheels and both ends of every link of that axle by the same distance, so the suspension keeps its shape. For the RX-7 that is 47.5 mm at each end, 24 points per axle. **[files]** The undertray points and the AI's struts are moved in the spec by hand.

The builder refuses a kit whose wheels sit somewhere else than the physics has them.

**Some donors draw their wheels at the bones of a skeleton**, `anims/<car>_chassis.bas`, and not at the places in the `.vhf` or the `.vdfm`. Of our donors with wheel places of our own these are the Ferrari 288 GTO and the Ford F-150 (bones named `..._SUSP_LF_WHEEL` and so on). The suspension animation in `VehicleAnims.bab` probably keeps those bones on the axles of the donor. **[guess]** Until 31 December 2026 both RAM trucks were drawn with the wheels of the F-150: 42 cm too far forward at the back of the 2026 truck, 19 cm off at its front and at both ends of the 2019 truck. The physics was right all the time. **[game]**

Moving the bones in the `.bas` changes nothing **[game]**, probably because the animation puts them back **[guess]**. What works: `tools/bas.js` gives the four wheel bones another name. Then the game finds no wheel bones and places the wheels by the physics, as on the Mustang, the F40 and the RX-7. **[game]** The builder does that for every car with wheel places in its spec. Test: `tools/test-bas.js`.

## Materials and pictures

`kit/rx7/materials.json` says for each of our material names which game material it uses, and which stock picture is swapped for which of ours. Materials cannot be new, so we take the donor's and swap their pictures in the livery list (`.rcf`). That way works in the game, on the F40 and on the RX-7. **[game]**

- `paint` is the donor's car paint with our 4096 sheet.
- All trim, lamps and metal share **one** sheet and one material, the donor's lamp material. No other mesh of the donor uses its four pictures, so swapping them changes nothing else. **[files]**
- `glass` is a clear grey field of a picture all cars share.
- Lamp numbers, counted over 234 stock cars: 1, 2 front; 3, 4 brake; 5, 6 tail; 7, 8 tail and brake in one; 9, 10 **reversing**; 12 middle brake lamp; 17, 18 extra front lamps; 19 rear fog. Odd is left. 0 is no lamp.

## The spec: three new keys

They are read by `tools/build-cars.js`. The rest is in `car-cloning.md`.

| Key | Meaning |
|---|---|
| `wheels.front.z`, `wheels.rear.z` | Place of the axle in metres, front negative |
| `crd` | Places and sizes that belong to the body: shadow, mirrors, bounding box, engine heat and smoke, year. Nothing else is allowed there |
| `kit.parts` with `"wholeCar": true` inside | Own body. Two switches for looking for faults: `kit.stockCockpit: true` keeps the donor's cockpit model, `kit.leaveOut: ["LIGHTGLOWS_F"]` leaves out one of our parts. `kit.optional: true` leaves the whole car out as long as its kit is not built |

## First tests of a new car, in small steps

The RX-7 loads and drives with its full body, so for this car the steps are only needed when a change breaks something. For the next car, start here. One change at a time. Build and install before each step.

| Step | Do | It works if | If not |
|---|---|---|---|
| 1 | Box car, `"stockCockpit": true` and `"leaveOut": ["LIGHTGLOWS_F", "LIGHTGLOWS_R"]` in `kit` | The car is in the menu, loads, stands on its wheels | **Not in the menu:** car list. **Loads for ever:** a file is missing. **Crash while loading:** a mesh or the `.vhf`; also leave out `LIGHTS`, `INTERIOR`, the `DISC_LF` and `CALIPER_LF` family to find it (BODY, CHASSIS, wheels and tyres cannot be left out). **Invisible car:** the names in the `.vhf` |
| 2 | Drive it, outside camera | Wheels turn, steer and sit in the arches. The front lamps shine, the red ones at braking | **Wheels beside the car:** `wheels` and `stance.json` differ. **Car jumps or shakes:** the moved suspension; put `z` at -1.165 and 1.165 in the spec and in `stance.json` to compare. **Lamps dark:** lamp numbers |
| 3 | Fly the camera away to 100 m and more | The car stays | **It vanishes at 60 m:** last level of CHASSIS |
| 4 | Without `stockCockpit`, cockpit camera | Our bonnet in front, Radbul dashboard, no stock bonnet | **Loads for ever or crash only now:** `Drift_RX7_Cockpit.bin` or `.vhf`. **Donor's cage sticks out of the roof:** the cage cannot be moved, so it stays or the stock cockpit comes back (`stockCockpit`) |
| 5 | Without `leaveOut`, in the dark | A glow round the lamps | **Nothing:** harmless, the corner rule was wrong. **Big squares in the air:** the same rule; leave them out again |
| 6 | Real body, all of the above again | It looks like the pictures | **Black or pink parts:** a picture is missing. **See-through from one side:** triangles turned the wrong way. **Wrong stripes:** paint sheet |
| 7 | Drift it: handbrake, third gear, full lock | Rear comes round, front tyres do not cut the fenders | Handling values: `node tools/tune.js Drift_RX7 show` |

## The next car

1. **Pictures and numbers.** Side, top, front and rear, plus length, width, height, wheelbase and tyre sizes of the real car.
2. **Donor.** Base game, empty DLC ID, driven wheels, wheelbase and tyre widths as near as possible, the right sound, the driver on the right side. Do not look at its body, it goes.
3. **`kit/<car>/stance.json`:** wheel places and sizes. Origin on the ground, halfway between the axles.
4. **Paint sheet first.** Plain side, top, front and rear views on one square picture. Body and paint can then be made at the same time.
5. **Parts** in `kit/<car>/parts/*.js`, each with `build({ stance, detail })`. A steering wheel, brakes and blurred wheels get a `slot`, lamps a `lamp`.
6. **Copy `build-body.js` and `materials.json`** and change the names, the donor's materials and the picture list. Look for a donor material whose pictures no other mesh uses.
7. **Box car into the game** before the real body is finished.
8. **Spec** in `cars/<id>.json`, with `wheels`, `crd` and `kit`.

Never take over a stock body mesh. Their sideways positions are scrambled on purpose, and we leave that alone. All shapes here are our own.

## Not proven or not there

- Not looked at in the game yet: the car from more than 60 m away, and the steered front tyres against the fenders over kerbs and hard bumps.
- Small things on the RX-7 that the check of 28 December 2026 found in our own pictures and nobody has seen in the game: the black rubber ends square, 1 cm wide, at both lower corners of the windscreen. From 30 m on there is no black cowl, so a gap of 3 to 4 cm shows the road between bonnet and glass from behind. The rear tyre stands in the cabin trim, black in black.
- The glow corners: in stock they were read as "all four corners sit on the lamp". That is a guess.
- No damage and no opening parts. The wipers one sees from outside do not move, and the pop-up lamps are always up. This is as planned. **[game]**
- Front tyres and fenders of the RX-7: the tyre keeps at least 2 mm to the fender at every steering angle and every detail level, up to 42 mm above the place in `stance.json`. Before, it was 28 to 30 mm, and at 50 mm the steered tyre stood in the edge. The edge of the fender is now 6 mm higher and 9 mm further out at its top, and its lip there is rolled flat. Straight ahead 50 mm are free. Behind, 7 mm are left at 55 mm of travel. `kit/rx7/shape/check.js` moves the wheel on the rods of the car in `build/cars` and calls less than 2 mm a fault. It looks no higher than `bump` in `stance.json`, which was 50 mm and is now 42 in front and 55 behind. **[files]**
- Above 42 mm a front wheel steered to about 45 degrees still touches: 4 mm deep at 50 mm. The physics is unchanged, because the wheel should not get there. In the game the standing car hangs lower on its wheels than `stance.json` says, by about 34 mm in front and 31 mm behind, give or take 5, measured on a picture of the standing car **[game]**. So the front wheel has about 76 mm from standing to that point. The recordings hold no suspension travel. From their forces, the springs and the weight, nine runs used 21 mm, and 30 mm if the anti-roll bars did nothing. As we read the bump stop, it would take about eight times the standing load of the wheel to get there. **[guess]**
- The edge of the windscreen of the RX-7: the white strip lies in the plane of the glass and reaches to its edge, and a black rubber closes the groove to the roof and the pillars at all detail levels. `check.js` sends rays at that edge from 54 sides and counts those that pass through or end on the shining edge of the paint. **[files]** In the game the line of light is gone: seen on 28 December 2026 from the front and from the side, close up, at 16:00. **[game]**
- `tools/tune.js` works out the yaw figure with the donor's 2.33 m wheelbase, so it reads about 8 percent high for this car.
