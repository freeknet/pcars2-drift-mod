# F40 LM drift widebody

Our own bodywork, wheels and tyres for `Drift_F40`. Nothing here has been run in the game yet.

**The body in the pictures is not the game's model.** `standin.js` is our own drawing of an F40 LM, made from the game's menu picture, the header boxes and the collision shape. Expect it to be a few centimetres off anywhere, and the tail and engine deck are guesses. It is never shipped. Colours are close guesses too, not the game's materials.

## The design
A wide F40, not a different car: the wedge, the light covers, the tail lights and the flat flanks stay visible, and each area has one bold piece.

- **Front:** a painted lower bumper with a wide mouth split by two pillars, one flat carbon splitter that folds up at the ends, one low canard and one adjustable stay per side.
- **Fenders:** smooth boxed arches with a riveted carbon lip at an even gap, louvres on top. The rear one has an intake in front and a vent behind the wheel.
- **Shoulder line:** the rear fender crest runs at y 0.835 straight into the ducktail. Fender and bumper share one width at the panel gap (z 1.975).
- **Sides:** the sill climbs in one line into the rear fender. It covers the F40's low side intake and has a duct of its own instead.
- **Rear:** a painted frame around the stock tail lights with four slots, three exhaust tips, and a diffuser with hanging fins.
- **Wing:** a full-width wing above the stock one. The end plates join both.
- **Wheels:** three-piece mesh in brushed gold with a deep polished lip, see `wheels-notes.md`.

## Build
```
node kit/f40/build-kit.js              checks, meshes, parts.json and pictures (about 30 s)
node kit/f40/build-kit.js --no-render  checks, meshes and parts.json
node kit/f40/build-kit.js --render     pictures only
node kit/f40/check.js                  every clearance under 50 mm and every joint, as a list
```
It stops with an error if a part is malformed, a wheel touches where it may not, or a rivet sits half inside another panel.

| File | What it is |
|---|---|
| `stance.json` | wheel positions and sizes, fixed |
| `parts/*.js` | the shapes, near and far version of each |
| `materials.json` | which stock material each part uses |
| `check.js` | clearance and joint checks |
| `parts.json` | written by the build: one entry per node to add |
| `standin.js` | the stand-in body for pictures |
| `livery/` | our three liveries, with their own README |
| `preview/final-*.png` | current pictures: `front34`, `rear34`, `side`, `front`, `top`, `low`. In `rear34` the car is turned round so that the light falls on its tail. Files starting with `v2-` show single parts while they were made; all others are the first version |
| `../../build/kit/f40/*.meb` | 28 meshes: 14 nodes, near (`LODA`) and far (`LODB`) |

Overall size with the kit: 2.30 m wide, 4.89 m long, 1.49 m high. Lowest points: diffuser fins 56 mm, splitter 65 mm off the ground.

After a change to the kit, also run `node --no-warnings --experimental-ffi tools/build-cars.js` (it stops if the meshes and `parts.json` do not match) and `tools/livery.js` for the menu pictures.

## Adding it to the car
`tools/build-cars.js` does all of this, see `docs/car-cloning.md`. Each entry in `parts.json` is one `LOD` node in `ferrari_f40_lm.vhf`.
1. **Wheels, tyres, blur wheels (12 nodes).** `replaces` names the stock node. Keep its matrix id, set the matrix `Offset` to `matrix.offset`, and point the node at our two files. Replace the stock `LODC` child by a copy of our `LODB` under a new name: with only two levels a wheel would probably vanish at 12.5 m and a body part at 30 m. Stock blur nodes have one level, so use only our `LODA` there to stay closest to stock.
2. **Body (`KIT_FRONT`, `KIT_REAR`).** New nodes with new matrices, ids 30 and 31. Raise `matrices` and `subobjects` on the root `HIERARCHY` node by two.
3. **Brakes.** Move the disc and caliper matrices (7, 8, 23 to 28) out with the wheels. The rims clear the stock disc and caliper boxes by 8 mm only if they move together.
4. Copy the `.meb` files to the folder in `folder`.

```xml
<MATRIX id="30" Offset="0.000000 0.000000 0.000000" Orientation="0.000000 0.000000 0.000000 1.000000" Scale="1.000000" parent="0" />
<NODE type="LOD" Name="DRIFT_F40_KIT_FRONT_LOD0" MatrixNumber="30" subobjects="3">
    <SPHERE Centre="x y z 1.000000" Radius="r" />        <!-- bounds.centre and bounds.radius of LODA -->
    <NODE type="OBJECT" Name="DRIFT_F40_KIT_FRONT_LODA" MatrixNumber="30" instances="1" userflags="112">
        <RESOURCE Filename="vehicles\Ferrari_F40_LM\DRIFT_F40_KIT_FRONT_LODA.meb" />
        <SPHERE Centre="x y z 1.000000" Radius="r" />
    </NODE>
    <!-- the same again for LODB, and for LODC, the copy of LODB -->
    <CONTROL Distances="0 0 0 " />
</NODE>
```
- Do not rename the files to stock names: a file in a stock archive wins over a loose one. Keep `_WHEEL_LF_LOD`, `_TIRE_LF` and `_WHEEL_LF_BLUR` in the names, because the game looks for them.
- Body nodes have no `_dmg` twin, like the stock wiper and wheels. So the kit will not bend in a crash.
- Exhaust flames should come from `EXHAUSTS` in `parts/rear.js`.
- Tyre bones and other wheel options: `wheels-notes.md`.

## Clearance
Checked against the real tyre and rim shape, steering 60 degrees each way, 50 mm bump, 60 mm droop. The build stops below 5 mm (steering about the wheel centre) or 2 mm (about the stock ball joints).

| | Near | Far |
|---|---|---|
| Front, about the wheel centre | 8.2 mm, carbon arch lip | 6.0 mm |
| Front, about the stock ball joints | 3.4 mm, inner foot of the fender | 2.7 mm |
| Front, about the ball joints, arch lip | 8.8 mm | 6.1 mm |
| Rear | 11.2 mm | 11.1 mm |

- The ball joint rows matter. The joints stay where they are when the wheel moves out, so the tyre swings fore and aft as it steers. Which rows are right depends on the finished suspension.
- The arch follows the tyre's rounded shoulder. A square-edged cylinder of the full rim width would overlap the front lip by 8 mm.
- At 50 mm front bump with the rear unmoved, the splitter's edge would dip about 12 mm into the road. It only looks wrong: the car's collision shape is unchanged. If it shows, raise `FLOOR` in `parts/front.js`.

## Only the game can settle
1. Whether it loads car meshes whose positions are stored plainly, as ours are, and loads them from loose files.
2. How the kit meets the real body: gaps, stock panels poking through, the stock splitter and wing, visible lights. First places to look: fender edge beside the headlight and door, sill edge along the door, ducktail flange on the deck, wing feet, scoop mouth, tail light frame.
3. Whether the tyres show, turn and flatten properly with our bones.
4. Paint, carbon and gold wheels in game light, and whether the kit follows each livery.
5. Rubbing at full lock and full bump, including against the stock inner arches, which we cannot see here.
6. Whether brakes and calipers move out with the wheels.
7. How far away the near version switches to the far one, and the frame rate.
