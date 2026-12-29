# F40 LM drift widebody

Our own bodywork, wheels and tyres for `Drift_F40`. The kit works in the game: complete, on the body, following the livery (`docs/game-results.md`). The twelve-arm wheels and the wheel houses have been seen there too and are right. The strip of red inside the front arch is closed in the model, but that has not been seen in the game yet. The same goes for the painted wing flap, the panel joints at the tail and the kit's own places on the livery sheet. See "Only the game can settle".

**The body in the pictures is not the game's model.** `standin.js` is our own drawing of an F40 LM, made from the game's menu picture, the header boxes and the collision shape. Expect it to be a few centimetres off anywhere, and the tail and engine deck are guesses. It is never shipped. Colours are close guesses too, not the game's materials.

## The design (version 4)
Wild on purpose, but still an F40: the wedge, the light covers, the four round tail lights and the flat flanks stay visible, and each area has one bold piece.

- **Wing:** the F40's own wing hoop at the width of the new body. Two painted fins grow out of the rear fenders, sweep back and carry both wing tiers, ours above the stock one. They are what changes the car's outline most. The two struts in the middle are carbon. The upper flap is painted. A bolted strip of bare metal is its trailing edge.
- **Fenders:** round, high humps with louvres on top and a riveted carbon lip at an even gap. The front ones rise about 9 cm above version 2 (y 0.83), the rear ones 4 cm (y 0.88). The front fender has a vent behind the wheel, the rear one an intake in front. Behind the wheel the rear fender is cut open: its lip leaves the arch, runs down to the bumper and shows the wide tyre from behind. Fender, bumper and ducktail are one surface there, with a thin rubber joint between fender and bumper and three quarter-turn fasteners beside it (near version only). The front edge of the rear fender on the door is a straight line.
- **Front:** a wedge nose. Two painted fangs run from the bumper down onto one large splitter that folds up at its ends into the fenders. One canard per side. The wire mesh between bumper and splitter ends in black strips along the fangs, and on the outside in a slim black seal. The seal leans with the stock bumper corner, which comes through the opening there: it follows the line on which that corner's paint begins. Before, an upright plate stood there and left a black triangle beside the leaning corner. The splitter climbs earlier between fang and fender, because the edge of the stock splitter came up through it as a dark wedge. Both are drawn and tested, but not seen in the game yet.
- **Sides:** the sill grows out of the front fender's flank, climbs into the rear one and has a sunk duct with a dark floor. A carbon blade under it starts as a point. The sill covers the F40's low side intake.
- **Rear:** a painted frame around the stock tail lights with four slots, a carbon lip along its lower edge, three polished exhaust pipes in one carbon surround, and a diffuser with hanging fins. Below the lip everything is dark.
- **Inside the arches:** a black cover on the stock skin, so that no body colour shows behind the wheels, also at full lock. At the rear it runs on to the bumper, behind the open corner. In the game the real skin stood further out than our stand-in and showed red above the tyres, so a second black part, the wheel house (`FLARE_LF_HOUSE`, `FLARE_LR_HOUSE` and their twins), goes from the carbon lip to close above the tyre. In front a strip of red still showed between wheel house and tyre, so a third black part, the lining (`FLARE_LF_LINING` and its twin), closes that window. It has not been seen in the game yet.
- **Paint:** every painted part has its own place on the livery sheet, the same as the body beside it, so graphics run on across the kit (`livery/place.js`).
- **Wheels:** three-piece mesh in gold with a deep polished lip, see `wheels-notes.md`.

## Build
```
node kit/f40/build-kit.js              checks, meshes, parts.json and pictures (about 2 min, most of it sky shade)
node kit/f40/build-kit.js --no-render  checks, meshes and parts.json
node kit/f40/build-kit.js --render     pictures only
node kit/f40/build-kit.js --menu       cars/Drift_F40/menu.png, the plain red car for the menu
node kit/f40/check.js                  the room in front of the headlights, every clearance under 50 mm and every joint, as a list
node kit/f40/sweep/sweep.js            clearance with the real suspension solved (about 10 s, after build-kit.js). Required: it must say "room OK"
```
It stops with an error if a part is malformed, a wheel touches where it may not, a part stands in front of a headlight, or a rivet sits half inside another panel.

| File | What it is |
|---|---|
| `stance.json` | wheel positions and sizes, fixed |
| `parts/*.js` | the shapes, near and far version of each |
| `materials.json` | which stock material each part uses |
| `check.js` | headlight, nose, clearance and joint checks. It ends with code 1 if a part stands in front of a headlight or a stock part comes through our nose, and only lists the rest; `build-kit.js` is what stops on a fault |
| `sweep/` | the clearance test with the car's own suspension links |
| `parts.json` | written by the build: one entry per node to add |
| `standin.js` | the stand-in body for pictures |
| `notes/` | `leak.js` looks for holes: faces that a camera sees from behind, which the game leaves out (about 3 min for each version). `pic.js` draws a picture without such faces. Both use `ras.js` and `car.js` beside them |
| `livery/` | our seven liveries, the kit's places on the sheet and the test for cut off graphics, with their own README |
| `preview/final-*.png` | current pictures: `front34`, `rear34`, `side`, `front`, `top`, `low`, `behind`. In `rear34` and `behind` the car is turned round so that the light falls on its tail. All others show single parts while they were made: `v2-` is the second version, the rest the first |
| `../../build/kit/f40/*.meb` | 30 meshes: 15 nodes, near (`LODA`) and far (`LODB`) |

Overall size with the kit: 2.28 m wide, 4.87 m long, 1.52 m high. Lowest points: diffuser fins 56 mm, splitter 64 mm off the ground.

After a change to the kit, also run `tools/livery.js`, copy its menu pictures (`menu_*.png`), then `build-kit.js --menu`, `tools/build-cars.js` (it stops if the meshes and `parts.json` do not match) and `tools/menu-assets.js cars`. The exact order is in `docs/README.md`, "Build everything".

**Sky shade.** The builder bakes it into the vertex colour of the whole kit with [kit/shade.js](../shade.js), near and far version. The body there is the stand-in, and only its outer side blocks light, because our edges reach under the skin. Checked against the stock F40 LM, by the direction a face looks: the stand-in without the kit gets nearly the same values as the real car (sides 142 against 108 to 128, upper faces 204 against 184 to 207). Where kit paint lies on the skin it was about 107 of 255 too bright, now it is about 15 darker. The older fine shade from `bake()` in `rear.js`, `flares.js` and `wing.js` is replaced in the meshes. The pictures in `preview/` do not show vertex colour.

## Adding it to the car
`tools/build-cars.js` does all of this, see `docs/car-cloning.md`. Each entry in `parts.json` is one `LOD` node in `ferrari_f40_lm.vhf`.
1. **Wheels, tyres, blur wheels (12 nodes).** `replaces` names the stock node. Keep its matrix id, set the matrix `Offset` to `matrix.offset`, and point the node at our two files. Replace the stock `LODC` child by a copy of our `LODB` under a new name: with only two levels a wheel would probably vanish at 12.5 m and a body part at 30 m. Stock blur nodes have one level, so use only our `LODA` there to stay closest to stock.
2. **Body (`KIT_FRONT`, `KIT_REAR`, `KIT_FLARES`).** New nodes with new matrices, ids from 30 on. Raise `matrices` and `subobjects` on the root `HIERARCHY` node by three.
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
| Front, about the wheel centre | 7.2 mm, wheel house | 5.6 mm, carbon arch lip |
| Front, about the stock ball joints | 3.8 mm, inner foot of the fender | 2.6 mm |
| Front, about the ball joints, arch lip | 8.6 mm | 5.8 mm |
| Rear, wheel house | 6.8 mm | 6.7 mm |
| Rear, front end of the carbon arch lip | 13.4 mm | 11.5 mm |
| **Front, real suspension solved** (`sweep.js`, limit 5 mm) | 7.1 mm, wheel house | 6.8 mm, wheel house |
| **Rear, real suspension solved** | 7.2 mm, wheel house | 6.6 mm, wheel house |

- **Room in front of the headlights.** Nothing of ours may stand in front of the round lamps (`LAMPS` in `check.js`: x 0.50 to 0.84, y 0.37 to 0.53, ahead of z -1.70, and a narrower box above it up to y 0.56). The stand-in cannot show this, because its lamps sit elsewhere and it has no lamp glass. So the box was measured on game photos. The front edge of the fender once stood in it and showed inside the lamp in body colour. It now ends at x 0.845 or further out.
- **The stock splitter and bumper corner under our nose.** The stand-in has neither, so both lines were read off one game photo from straight ahead. The camera was worked out from 36 of our own screws: 0.8 pixels off, under 1 mm there, and left and right agree within 2 mm. `COVERED` in `check.js` is the line behind which our splitter must lie above the stock one. `PAINT` is the line where the bumper corner's paint begins and our wires must have ended. On the old kit this test finds the fault: the stock splitter came through by up to 21 mm. Above a height of 0.159 the old plate hid the corner in the photo, so the upper 3 cm of the seal follow a guess: the line goes on as it leans below.
- **Screws of the nose** (`screws()` in `check.js`). Screws and strakes stand on the splitter's grid. When the splitter's climb was moved forward, they moved along: the strakes' feet sank into the sheet and four screws stuck out over the front edge of the fangs, and no check saw it. Now the strakes have places in metres, and the check looks at every screw: not sunk in, not over the edge of a fang, not into the next one. On the faulty version it finds all of that.
- **First exception: the black covers inside the arches** (`FLARE_LF_LINER`, `FLARE_LR_LINER` and their twins). They lie on the stock skin, and the new tyres run through that skin: by up to 78 mm in front and 76 mm at the rear at full bump, measured on the stand-in body. We cannot move it. The cover goes at most about 5 mm deeper, so both checks leave out the cover points that lie within 8 mm of the skin. `sweep.js` lists them in brackets. The clash is there with or without the cover. Without it the same spots would be body colour.
  - The rear cover also closes the open corner behind the wheel. That part (behind z 1.6) keeps 30 mm or more from the tyre.
  - It happens in normal driving, not only at full bump. At ride height the front tyre touches the cover from about 5 degrees of steering and goes 22 to 50 mm through it between 10 and 60 degrees. At full bump the cover itself is cut by up to 81 mm in front (89 mm about the ball joints) and 57 mm at the rear. In our pictures this is black on black and hard to see.
- **The wheel house has no exception:** both checks count all of it. Its shape is the free space round the moving tyre plus about 7 mm (table `HOUSE` in `parts/flares.js`), so a change of `stance.json` or of the tyre needs new numbers there. In front the turned tyre needs all the room inside the house, so the house alone leaves a window through which the stock skin shows.
- **Second exception: the front lining** (`FLARE_LF_LINING`, `FLARE_RF_LINING`), a flat black sheet at x 0.960 across that window, just outside the stock skin. Anything that closes the window is in the tyre's path, like the skin behind it, so the tyre cuts through the sheet when it steers or springs: by up to 69 mm at full bump. That is black on black. `check.js` excuses only this part and only between x 0.924 and 0.961. Its numbers are in `HOUSE.front.lining` in `parts/flares.js`. If red still shows in the game, move `x` out in small steps together with the limit in `check.js`.
- The ball joint rows matter. The joints stay where they are when the wheel moves out, so the tyre swings fore and aft as it steers. Which rows are right depends on the finished suspension.
- The arch follows the tyre's rounded shoulder. A square-edged cylinder of the full rim width would overlap the front lip by 8 mm.
- At 50 mm front bump with the rear unmoved, the splitter's edge would dip about 12 mm into the road. It only looks wrong: the car's collision shape is unchanged. If it shows, raise `FLOOR` in `parts/front.js`.

## Only the game can settle
Seen in the game on 27 December (`docs/game-results.md`): 1 works, the kit is complete and sits on the body (2), the gold wheels and the first version of our liveries look right (4), and so do the twelve-arm wheels and the wheel houses. The other points were not checked one by one.

1. Whether it loads car meshes whose positions are stored plainly, as ours are, and loads them from loose files.
2. How the kit meets the real body: gaps, stock panels poking through, the stock splitter and wing, visible lights. First places to look: the headlights from the front and from both sides (no body colour inside the lamp), the wire mesh between bumper and splitter at the fangs, the black seal at its outer end (does it meet the stock bumper corner along its whole height?), the splitter below it (no stock edge through it), fender edge beside the headlight and door, sill edge along the door, ducktail flange on the deck, wing feet, scoop mouth, tail light frame. Also how the wing fins pass the stock wing's ends, and whether the black covers lie on the real skin or show red beside them. New in version 4: the open rear corner, where the stock flank and bumper must stay behind the black cover.
3. Whether the tyres show, turn and flatten properly with our bones.
4. Paint, carbon and gold wheels in game light. New: whether stripes meet where the body goes over into the kit, and the word on the tail. See `livery/README.md`.
   Also the glow in the three exhaust pipes: it should be an even, mottled orange-red, not wedges like a cut pie.
5. Rubbing at full lock and full bump, including against the stock inner arches, which we cannot see here. Look also for the tyre cutting through the black cover and the front lining inside the arch, see Clearance.
6. Whether brakes and calipers move out with the wheels.
7. How far away the near version switches to the far one, and the frame rate.
