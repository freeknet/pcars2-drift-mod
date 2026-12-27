# F40 kit wheels: how to use them, and the tyre bones

Nothing here has been run in the game. Lines marked "test" can only be settled there.

## The design
Three-piece mesh, after the owner's photo (pictures in `build/wheel-ref/`), our own drawing without any lettering.
Ten broad arms come out of a smooth cone-shaped hub. Each splits about halfway out, so twenty slim legs meet the ring. The ring has a thin inner rim, a groove, and raised pads with twenty notches that hold a small bolt each. Polished stepped lip, plain round centre nut.
`SPOKES`, `HUB_R` and the two `outline({...})` lines in `centre()` set the look.

## Colours
`materials.json`, `wheels.finish`, chooses for the whole kit. `build` and `buildBlur` also take `finish`.
- `stock` (default): plain spots on the stock parts sheet, `metal.finishes`. One material per wheel and no new files. The only real gold on that sheet is a bright yellow one, so the vertex shade darkens it (`GOLD_SHADE`). Test: if it looks too yellow or too dark in the game, change that number, or put `gold` on the `champagne` spot.
- `own`: our brushed gold and polish. Needs extra files and a step in the car builder, see `wheel-material/README.md`.

The vertex colour holds a baked grey shade, darker in the grooves, behind the spokes and down the barrel, in the range stock wheels use (up to 146).

## Tyre bones: carry the same five
Yes. Give our tyre the same five bones, same order and names, for LODA, LODB and LODC. `tyreSkin(part, stance)` in `parts/wheels.js` returns them.

What the stock headers show (F40 LM and road F40 agree):

| # | Bone (`bone_TIRE_LF_...`) | Stock LM front left | Rule |
|---|---|---|---|
| 0 | CARCASS | 0.78, 0.31, -1.2255 | wheel centre |
| 1 | RIM | 0.78, 0.072, -1.2255 | bottom of the rim |
| 2 | ROAD | 0.78, 0, -1.2255 | ground under the wheel |
| 3 | SIDEWALL_LEFT | 0.93, 0.036, -1.2255 | car-left (+x) wall, halfway between ground and rim |
| 4 | SIDEWALL_RIGHT | 0.63, 0.036, -1.2255 | car-right (-x) wall, same height |

- LEFT and RIGHT are the car's, not outer and inner. On the right-hand wheels LEFT is the inner wall.
- Bone positions are in car space; the mesh is centred on the wheel. Each matrix is 12 floats: an identity 3x3, then the position.
- All matrices are unrotated. `tyreSkin` moves the positions to our stance by the same rule.
- Stock tyres have 8 vertex streams and header flags 01 01; stock LODA rims have 6 streams and flags 00 01. The two extra are probably bone indices and weights (not read, only inferred).
- The exe holds `_CARCASS`, `_RIM`, `_ROAD`, `_SIDEWALL_LEFT` and `_SIDEWALL_RIGHT` next to the label "Tyre Meshes and Bones", so it looks bones up by name ending. Leaving them out is a needless risk.

## How to weight it
1. First build: `tyreSkin(part, stance, 'rigid')`. Every vertex is 100% CARCASS. The tyre stays round and cannot tear, but may not flatten on the road.
2. Second build: `tyreSkin(part, stance, 'contact')`. Only rubber within 48 degrees of straight down hands over, smoothly: tread to ROAD, sidewall to its SIDEWALL bone, bead to RIM. The rest stays on CARCASS.

Reason for 2: four bones sit at the bottom of the tyre, so they can only fit rubber that stays at the bottom.
That suggests the tyre mesh does not turn and the shader turns the picture. The tyre material has an `axialRotation` value and the rim material does not; the common tyre picture is a round sidewall centred in the image.
This is an inference. If the mesh does turn, 'contact' will wobble once per turn and 'rigid' is the one to keep.

## Tread option
- `tread: 'grooves'` (default): rings only, so it looks right whether or not the mesh turns.
- `tread: 'blocks'`: V blocks and sidewall ticks. Use it only if the mesh turns, or the blocks will look frozen while the car rolls.
- Test: put blocks on the left front and grooves on the right front, roll at walking pace, and watch the left tyre.

## Dish option
- `brakes: 'wheel'` (default): 37 mm dish front, 83 mm rear. Nothing that turns comes closer than 8 mm to the faces of the stock disc and caliper boxes, even when they move out with the wheel. The `.vdfm` has one position per corner, so they probably do.
- `brakes: 'hub'`: 65 mm front, 165 mm rear. Much better looking, but only if discs and calipers stay at the stock x (0.78 and 0.77). Otherwise the brakes will poke through the spokes. Pass the same option to `build` and `buildBlur`. The depth is measured from the lip to the ring; the hub comes 16 mm further out in front and 23 mm at the rear.
- Test: look at where the stock discs sit after the wheels are moved.
- Barrel inner radius is 0.2225 front and 0.235 rear. The caliper boxes reach 0.246 and 0.260 at their corners, which a real caliper should not fill. Check for rubbing in the game.

## For the assembler
- `build({ stance, detail })` gives rims and tyres. `buildBlur({ stance, detail })` gives the spin-blur rims separately, so both are never drawn together.
- `slot` names the stock mesh to replace: WHEEL_xx, TIRE_xx, WHEEL_xx_BLUR. The exe contains `_WHEEL_LF_LOD`, `_TIRE_LF` and `_WHEEL_LF_BLUR`, so keep those pieces in the mesh and node names.
- Near triangles per corner: rim 24,134 front and 24,894 rear, tyre 7,296 and 8,320, blur 10,790 and 11,550. Far: rim 2,872 and 3,032, tyre 1,232, blur 1,432 and 1,592. The largest mesh has 18,702 vertices. Far has no BOLTS part.
- Rim parts also carry `finish`, their colour name (gold, fan, polish, nut, steel, dark), and `look` ('rim' or 'metal') for the preview colours in `build-kit.js`.
- UVs: the gold centre and the blur disc fill the 0 to 1 square, centred on 0.5, with the barrel's edge just inside. The lip runs once round (u) and from tyre edge to the back (v). Rim parts bring finished `streams`, so the recipe's own patch is not used for them. Sidewalls fill the 0 to 1 square too. Tread runs a whole number of repeats round the tyre.
- With `stock` the blur disc is solid gold with soft ribs. With `own` it uses the stock see-through material (`rimAlpha`) and `blurTexture(size)`: ten soft fans near the hub, twenty further out.
- Widest point is the rim lip: exactly 0.165 front and 0.210 rear. The tyre is 3.5 mm narrower per side.
