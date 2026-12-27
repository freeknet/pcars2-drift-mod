# F40 kit wheels: how to use them, and the tyre bones

Nothing here has been run in the game. Lines marked "test" can only be settled there.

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
- `brakes: 'hub'`: 65 mm front, 165 mm rear. Much better looking, but only if discs and calipers stay at the stock x (0.78 and 0.77). Otherwise the brakes will poke through the spokes. Pass the same option to `build` and `buildBlur`.
- Test: look at where the stock discs sit after the wheels are moved.
- Barrel inner radius is 0.2225 front and 0.235 rear. The caliper boxes reach 0.246 and 0.260 at their corners, which a real caliper should not fill. Check for rubbing in the game.

## For the assembler
- `build({ stance, detail })` gives rims and tyres. `buildBlur({ stance, detail })` gives the spin-blur rims separately, so both are never drawn together.
- `slot` names the stock mesh to replace: WHEEL_xx, TIRE_xx, WHEEL_xx_BLUR. The exe contains `_WHEEL_LF_LOD`, `_TIRE_LF` and `_WHEEL_LF_BLUR`, so keep those pieces in the mesh and node names.
- Near triangles per corner: rim 6,562 front and 6,712 rear, tyre 7,296 and 8,320, blur 5,380. Far: 1,290, 1,232 and 910. Far has no BOLTS part.
- UVs: rims about 1 unit per metre. Sidewalls and the blur disc fill the 0 to 1 square, centred on 0.5. Tread runs a whole number of repeats round the tyre.
- The blur disc is solid geometry. `blurTexture(size)` returns our own RGBA picture with see-through gaps, for a material that supports alpha. The stock car uses such a material (`ferrari_f40lm_wheel_alpha`).
- Widest point is the rim lip: exactly 0.165 front and 0.210 rear. The tyre is 3.5 mm narrower per side.
