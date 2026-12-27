# F40 LM drift widebody

Our own bodywork, wheels and tyres for `Drift_F40`. Nothing here has been run in the game yet.

**The grey body in the pictures is not the real car.** It is only the car's collision shape, drawn so the kit has something to sit on. Two things in it are redrawn or assumed:
- The collision file fills in the stock rear wing as one solid block. The pictures show a thin blade and two side plates through the same corner points.
- The dark discs behind the wheels stand in for the stock wheel openings. Their size and place are a guess.

The real headlights, tail lights, splitter and panel gaps are therefore not in the pictures. Colours are close guesses, not the game's materials.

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
| `preview/final-*.png` | current pictures. The other pictures there show single parts before they were fitted together |
| `../../build/kit/f40/*.meb` | 28 meshes: 14 nodes, near (`LODA`) and far (`LODB`) |

Overall size with the kit: 2.33 m wide, 5.08 m long, 1.64 m high.

## Adding it to the car
Each entry in `parts.json` is one `LOD` node in `ferrari_f40_lm.vhf`.
1. **Wheels, tyres, blur wheels (12 nodes).** `replaces` names the stock node. Keep its matrix id, set the matrix `Offset` to `matrix.offset`, and point the node at our two files. Drop the stock `LODC` child. Stock blur nodes have one level, so use only our `LODA` there to stay closest to stock.
2. **Body (`KIT_FRONT`, `KIT_REAR`).** New nodes with new matrices, ids 30 and 31. Raise `matrices` and `subobjects` on the root `HIERARCHY` node by two.
3. **Brakes.** Move the disc and caliper matrices (7, 8, 23 to 28) out with the wheels. The rims clear the stock disc and caliper boxes by 8 mm only if they move together.
4. Copy the `.meb` files to the folder in `folder`.

```xml
<MATRIX id="30" Offset="0.000000 0.000000 0.000000" Orientation="0.000000 0.000000 0.000000 1.000000" Scale="1.000000" parent="0" />
<NODE type="LOD" Name="DRIFT_F40_KIT_FRONT_LOD0" MatrixNumber="30" subobjects="2">
    <SPHERE Centre="x y z 1.000000" Radius="r" />        <!-- bounds.centre and bounds.radius of LODA -->
    <NODE type="OBJECT" Name="DRIFT_F40_KIT_FRONT_LODA" MatrixNumber="30" instances="1" userflags="112">
        <RESOURCE Filename="vehicles\Ferrari_F40_LM\DRIFT_F40_KIT_FRONT_LODA.meb" />
        <SPHERE Centre="x y z 1.000000" Radius="r" />
    </NODE>
    <!-- the same again for LODB -->
    <CONTROL Distances="0 0 " />
</NODE>
```
- Do not rename the files to stock names: a file in a stock archive wins over a loose one. Keep `_WHEEL_LF_LOD`, `_TIRE_LF` and `_WHEEL_LF_BLUR` in the names, because the game looks for them.
- Body nodes have no `_dmg` twin, like the stock wiper and wheels. So the kit will not bend in a crash.
- Exhaust flames should come from `EXHAUSTS` in `parts/rear.js`.
- Tyre bones and other wheel options: `wheels-notes.md`.

## Clearance
Checked against the real tyre and rim shape, steering 60 degrees each way, 50 mm bump, 60 mm droop.

| | Closest point |
|---|---|
| Front, steering about the wheel centre | 7.0 mm (far version), 8.2 mm (near) |
| Rear | 9.4 mm |
| Front, steering about the stock ball joints | 0.2 mm at the carbon arch lip, and **the tyre overlaps the fender's inner foot by 18 mm** at full lock and full bump |

- The second front row matters. The stock ball joints stay where they are when the wheel moves out, so the tyre swings fore and aft as it steers. Which row is right depends on the finished suspension.
- The 18 mm overlap is allowed by the check because that spot is 19 mm inside the collision shape, so it is probably under the stock skin. That is not proven.
- The arch follows the tyre's rounded shoulder. A square-edged cylinder of the full rim width would overlap the front lip by 8 mm.

## Only the game can settle
1. Whether it loads car meshes whose positions are stored plainly, as ours are, and loads them from loose files.
2. How the kit meets the real body: gaps, stock panels poking through, the stock splitter and wing, visible lights.
3. Whether the tyres show, turn and flatten properly with our bones.
4. Paint, carbon and champagne rims in game light, and whether the kit follows each livery.
5. Rubbing at full lock and full bump, including against the stock inner arches, which we cannot see here.
6. Whether brakes and calipers move out with the wheels.
7. How far away the near version switches to the far one, and the frame rate.
