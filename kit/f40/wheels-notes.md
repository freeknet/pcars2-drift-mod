# F40 kit wheels: how to use them, and the tyre bones

The first version of these wheels works in the game. The shape and textures described here are newer and have only been checked with our own tools. Lines marked "test" can only be settled in the game.

## The design
Three-piece mesh, after photos of the owner's car and of the same kind of wheel, our own drawing without any brand. Pictures: `wheel-material/preview-close.png`, `preview-face.png`, `preview-car.png`.
- **Arms.** Twelve arms with a flat face and small round edges. Each splits into two slim legs. The side walls are 36 to 46 mm deep, 27 mm at the ring of the rear wheel, where the brakes need the room. The long windows have a trough milled into their walls, which ends in a spoon at the hub. At the ring all windows have a rounded ledge.
- **Hub.** An open bowl: cone wall, round step, steel seat, black hexagon nut under a smooth black cap with one bright bar, and round its foot a black spring clip with two short ends. Ten bores for drive pins in the back.
- **Ring.** The arms and the rim they end in stand 9 mm in front of the ring that carries the bolts. Between them lies a round step. Each of the 24 twelve-point bolts sits in a bay of a low wavy pad. Sizes are cut in between the bolts: `12Jx17` in front, `15.5Jx18` at the rear, and a made-up number.
- **Lip.** Rolled bead, broad flange, deep dark step, second band, second step, long slope. Valve with nut and cap. Inside the barrel a row of balance weights.

### Why twelve arms
The first version had ten, like one of the reference wheels. The owner's car has twelve, and so 24 legs and 24 bolts:
- The forks between the legs were picked on photo 01 (the owner's front wheel, 11 of them) and photo 02 (rear wheel, 9), and compared with evenly spaced arms seen by a camera. Mean miss in pixels:

| Arms | Photo 01 | Photo 02 |
|---|---|---|
| 10 | 35.6 | 30 to 42 |
| 11 | 14.0 | 15.7 |
| 12 | 5.3 | 7.9 |

- The race wheel of the same car, seen straight on (photo 07), has twelve arms and 24 bolts too.
- The same camera gives rough heights: bowl edge 21 to 28 mm and window ends 10 mm in front of the bolt ring, lip 22 to 36 mm. That is why the front wheel has a dish of 36 mm and the raised rim.

Where to change things in `parts/wheels.js`: `openings()` for the arms, `BOWL` and `NUT` for the hub, `ringParts()` for the ring, `lipProfile()` for the lip, `rimSpec()` for all sizes. The number of arms and the cut through the ring (`SPOKES`, `SECTION`) are in `wheel-material/layout.js`, because the textures need them too. After any change of shape run `wheel-material/make-textures.js` again, then the kit build.

## Colours
`materials.json`, `wheels.finish`, chooses for the whole kit. `build` and `buildBlur` also take `finish`.
- `stock` (default): plain spots on the stock parts sheet, `metal.finishes`. One material per wheel and no new files. The only real gold on that sheet is a bright yellow one, so the vertex shade darkens it (`GOLD_SHADE`). Test: if it looks too yellow or too dark in the game, change that number, or put `gold` on the `champagne` spot.
- `own`: our satin gold and polish. Needs extra files and a step in the car builder, see `wheel-material/README.md`.

The vertex colour holds a grey shade in the range stock wheels use (up to 146): darker the deeper a place lies in the dish, behind the spokes and down the barrel. The lip stays bright, because on the first version it was too dark to see in the game. The fine shadows between the arms are in our textures (`wheel-material/bake.js`), so plain stock gold does not have them.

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
- Lettering, wear marks and the ends of the tread blocks on the sidewall are in our tyre pictures, not in the mesh. The game turns the picture, so they turn with the wheel either way. The mesh only has what looks the same all round: one step and the rib that guards the rim.

## Dish option
- `brakes: 'wheel'` (default): 36 mm dish front, 79 mm rear. Nothing that turns comes closer than 8 mm to the faces of the stock disc and caliper boxes, even when they move out with the wheel. The `.vdfm` has one position per corner, so they probably do.
- `brakes: 'hub'`: 70 mm front, 165 mm rear. Much better looking, but only if discs and calipers stay at the stock x (0.78 and 0.77). Otherwise the brakes will poke through the spokes. Pass the same option to `build` and `buildBlur`. The depth is measured from the lip to the ring; the arms stand 9 mm further out at the ring and 23 mm at the hub bowl.
- Test: look at where the stock discs sit after the wheels are moved.
- The gold ring is 0.200 in radius in front and 0.212 at the rear, so that the lip is as broad as in the photos. Behind the ring the barrel is wider again, inner radius 0.2225 front and 0.235 rear, to keep the caliper's room. The caliper boxes reach 0.246 and 0.260 at their corners, which a real caliper should not fill. Check for rubbing in the game.

## For the assembler
- `build({ stance, detail })` gives rims and tyres. `buildBlur({ stance, detail })` gives the spin-blur rims separately, so both are never drawn together.
- `slot` names the stock mesh to replace: WHEEL_xx, TIRE_xx, WHEEL_xx_BLUR. The exe contains `_WHEEL_LF_LOD`, `_TIRE_LF` and `_WHEEL_LF_BLUR`, so keep those pieces in the mesh and node names.
- Near triangles per corner: rim 62,790, tyre 8,640 front and 9,920 rear, blur 19,690. Far: rim 4,936, tyre 1,232, blur 2,328. The largest mesh has about 49,300 vertices; a mesh cannot have more than 65,535. The far rim has no bolts, clip, valve or weights: its bolts and the bar on the nut are painted.
- Rim parts also carry `finish`, their colour name (gold, fan, polish, barrel, nut, steel, weight, dark), and `look` ('rim' or 'metal') for the preview colours in `build-kit.js`.
- UVs: rim parts carry their place on our own texture sheet, `wheel-material/layout.js`. They bring finished `streams`, so the recipe's own patch is not used for them. Sidewalls fill the 0 to 1 square. Tread runs a whole number of repeats round the tyre.
- Left and right rims are one shape, turned round and not mirrored, so the figures on the ring can be read on both sides. Tyres are mirrored.
- With `stock` the blur disc is solid gold with soft ribs. With `own` it uses the stock see-through material (`rimAlpha`) and `blurTexture(size)`: as solid as there is metal on each circle, in twelve soft fans near the hub that split into the 24 legs.
- Widest point is the rim lip: exactly 0.165 front and 0.210 rear. The tyre is 3.5 mm narrower per side.
