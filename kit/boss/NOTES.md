# Boss 427: notes for everybody who builds a part

The technical base. [SPEC.md](SPEC.md) says what the car looks like, this page how a part gets into the game. Marks: **[files]** read from the donor's files, **[calc]** worked out from them, **[guess]** only the game can show it.

## Build and look

`N` = `node --no-warnings --experimental-ffi`, in `_DriftMod`.

| To do | Command |
|---|---|
| Pictures | `N kit/boss/build.js --view front,rear --quick --out build/boss-ref/work/<you>` |
| The owner's photo and the five others, cameras from `camera.json` | `--view photo`, also `front34`, `rear34`, `faceOn`, `angleLeft`, `rearRoad` |
| Only your part | `--only body` (`wheels`, `interior`), `--detail near` (`mid`, `far`), `--bare` no glass, `--clay` grey, `--lit` lamps on |
| Front wheels at full lock | `--steer 48` to the left, `-48` to the right |
| A view of your own | `--eye x,y,z --target x,y,z --angle 30 --size 1600x900` |
| Triangles, turned faces, missing names | `N kit/boss/build.js --check` |
| The kit, into `build/kit/boss` | `N kit/boss/build.js` (`--mesh-only` keeps the finished pictures) |
| The car, without touching `build/cars` | `N tools/build-cars.js --specs <folder with only Drift_Boss427.json> --out <scratch folder>` |

`node tools/rebuild.js boss427` works only after one full `build-cars.js`, because the car needs its number among all cars.

A module that is missing or throws is named in one line and replaced by [plain.js](plain.js). `plain.js` is also the shortest example of each interface.

## Modules

`body.js`, `wheels.js` and `interior.js` export `build({ stance, detail })` and give a list of parts, as in `kit/film`. `paint.js` exports `texture()`: `{ diff: { w, h, px }, spec: { w, h, px } }`. `wheels.js` may export `textures()`: `{ wheel, tyre }`.

- `stance.front` and `stance.rear`: `centreX, y, z, width, radius, rimRadius`. The car file has the last word, then `stance.json`.
- Wheel parts are drawn round the middle of the wheel. Slots `WHEEL_LF`, `TIRE_LF`, `WHEEL_LF_BLUR`, `DISC_LF`, with `parent: 'wheel_LF'`.
- **Calipers:** the donor has nodes for the front ones, `CALIPER_LF` and `CALIPER_RF`. They steer with the wheel and do not turn. Drawn round the middle of the wheel like the disc, levels near and far. The rear ones have no node: draw them in car space with `parent: 'body'` and no slot.
- **`EXHAUSTS`** in `body.js`: at most **two** points, because the donor has two. Take the middle between the two pipes of each side. **[files]**
- Cabin parts have the slot `INTERIOR`. The steering wheel has the slot `STEERINGWHEEL` and is drawn flat round its axle, face to +z. It hangs at 0.3698, 0.8304, -0.1075, top leaning forward by 20 degrees. **[files]**

## Materials

Names for `material`: `paint`, `steel` (painted too), `chrome`, `glass`, `glass_black`, `wheel`, `wheel_alpha`, `tyre`, `tread`, and everything on the shared parts sheet: `metal`, `plastic`, `rubber`, `carbon`, `copper`, `interior`, `lamp_white`, `lamp_red`, `lamp_amber`. Which stock material stands behind each is in [materials.json](materials.json).

- **`chrome`** is the mirror of the donor's own bumpers. Use it for bumpers and the thin line round the side glass, with `uv: spot('chrome')`: our pictures, the cockpit view and the far car show that spot of the parts sheet instead.
- From the seat the game shows other materials than from outside. The builder changes them by itself. Parts of the body that can be seen from the seat are taken over into the cockpit view.
- The clear glass is a plain grey field without the traces of the stock wipers.

## The driver

| What | x, y, z | |
|---|---|---|
| Eye of the cockpit camera | 0.361, 1.096, 0.342 | [files], view `cabin` stands there |
| Top of the helmet | about 0.36, 1.24, 0.38 | [guess]: eye height plus 0.14. No file gives the number |
| Feet: clutch, brake, throttle | 0.468, 0.345, -0.475; 0.365, 0.348, -0.476; 0.263, 0.351, -0.523 | [files] Put the pedal plates there |
| Gear lever, point it turns about | 0.025, 0.456, -0.335 | [files] The donor's place. How far the driver's hand follows another place is open |
| Bonnet camera | 0, 1.16, -0.82 | set by `bonnetCamera` in the car file, 4 cm above the stock one to clear the scoop |
| Mirrors | 0.93, 0.95, -0.33 | in the car file. Change it when the real mirrors stand somewhere else |

## Dials that move

Nothing of the donor's cockpit stays: needles, lever, glass, wipers, seats and dash are left out, because they use pictures that we replace. But its **nodes** can carry our own needles, and then the game moves them.

- Slots `NEEDLE_SPEED`, `NEEDLE_TACH`, `NEEDLE_FUEL`, `NEEDLE_OILP`, `NEEDLE_OILT` and `GEARSHIFT`. Give the piece `at: [x, y, z]`, the point it turns about, and draw it round that point with the dial facing +z. `tilt: -12` leans it with its dial, minus means top forward.
- They may sit **anywhere** on our dash. The donor's own places: speed 0.370, 0.811, -0.478 (tilt -12); revs 0.447, 0.788, -0.340 (-20); fuel 0.551, 0.836, -0.481 (-12); oil pressure 0.478, 0.836, -0.479 (-12); oil temperature 0.188, 0.836, -0.479 (-12). **[files]**
- Draw the needle where it stands at zero, and print the dial to this scale **[files]**, turning clockwise for the driver when not marked:

| Needle | From | To | Angle |
|---|---|---|---|
| speed | 0 | 225 km/h (140 mph) | 234 |
| revs | 0 | 6000 (the engine goes to 7000, which would be 287) | 246 |
| fuel | empty | full | 50, the other way |
| oil pressure | 0 | 450 kPa | 45, the other way |
| oil temperature | 30 | 120 degrees C | 45, the other way |

- Whether the needles stop at the end of the scale, and that the drawn place is the zero, is a **[guess]**.
- **A lever with the slot `GEARSHIFT` is needed.** Another file of the donor names that node, so the builder refuses a cabin without it.
- The lean and the name of the lever need a small change in `tools/build-cars.js`. Until it is in, needles stand upright and the lever's name in the donor's file fits no node.

## The front wheels in the arch

- Lock 48 degrees at the wheels: 50 on the inner, 46 on the outer one. **[calc]**
- They do not turn about their own middle. The ball joints stand 0.117 m further in, so at full lock the middle of the tyre moves 87 mm forward or back and 39 mm inward. Turned to the left, the left wheel moves back and the right one forward. `--steer` shows it. **[calc]**
- The front links stand 136 mm further out than in the donor, together with the wheels. With the links at the stock place that distance would be 0.253 m.

## The car file

`cars/Drift_Boss427.json`. Engine: the 7-litre V8 of the Ford GT40 Mk IV with 1.26 times the torque, 813 Nm and 626 hp, limiter 7000 with a 250 rpm bounce. Sound: the same car's, with loud bangs, no samples of our own. Tyres: the file of the BMW 1M. Gears 69, 99, 140 and 191 km/h, push 1.44 in second and 1.02 in third. `node tools/tune.js boss427 show` prints the rest.

`stance.json` and the car file must agree on `centreX`, `width` and `radius`, or the builder stops. If the front `centreX` changes, move `[Body]#2`, `#3` and `[BAR]#1` to `#10` under `suspension` by the same distance.

`xlastId` is fixed at 249, so the other thirteen cars keep their numbers.
