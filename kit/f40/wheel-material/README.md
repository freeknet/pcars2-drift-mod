# Our own brushed gold for the wheels

**Way 1 works in the game (27 December) and is in the normal build**, through `"gold": 1` in `cars/Drift_F40.json`. Way 2 was never tried. Without either, the rims use plain spots of the stock parts sheet, and that gold is a bright mustard yellow. This is the brushed gold with a polished lip that was asked for: a warmer gold, fine turning lines, and a blur disc you can see through at speed.

`preview-both.png` shows both, drawn by our own renderer from the real textures. It is not a picture from the game.

## Try it

| How | Command |
|---|---|
| In the guided session | `test.cmd` offers it as an extra after the main questions, and takes it out again if it does not work |
| Whole build | `node --no-warnings --experimental-ffi tools/build-cars.js --gold 1` (or `--gold 2`) |
| One F40 test step | `node build/tests/f40-steps/make.js 4 --gold 1`, or 6 and 7 in `steps.cmd` |
| In every build from now on | `"gold": 1` under `"kit"` in `cars/Drift_F40.json` |
| Out again | the normal build |

All of them also work with `--packed`. Nothing has to be edited by hand, and `materials.json` and `build/kit` stay as they are: the builder makes the 16 rim and blur wheel meshes again in memory. It stops if their shape is not the one in the kit, or if a texture is missing or damaged. All other files of the F40, and all other cars, stay the same.

## The two ways

Both use the same meshes and the same five textures. They differ in how the wheels find the textures.

**Way 1, `--gold 1`: through the livery lists. Try this first.** The meshes keep the stock material names. In every livery, `Drift_F40.rcf` and `Drift_F40_hr.rcf` swap the five stock wheel textures for ours. The game does this itself: livery 56 swaps four of them for its white wheels. The fifth, the normal map, has a stock example only on tyres.

**Way 2, `--gold 2`: our own materials.** `drift_f40_wheel.bmt` and `drift_f40_wheel_alpha.bmt` are copies of the two stock wheel materials with a new name and our texture paths. The livery lists stay as they are. New here: a loose `.bmt`. No car needs one otherwise.

If way 1 shows white, black or patchy wheels, way 2 may still work. If the game hangs with way 1, do not go on to way 2. It has the same meshes and one more unknown.

What else way 1 touches:
- `ferrari_f40lm_lodc` reads the same textures. Only the four stock far-away wheels use that material, and ours replace them. So nothing else on the outside of the car changes. (An earlier version of this page said that the far-away body changes. That was wrong.)
- The cockpit view has its own two front wheels, with the stock shape and the stock material. They probably get our picture too, in the wrong places. Way 2 leaves them alone.

## Proved without the game

`check.js` (5 seconds) looks at the pieces:
- All 126 unpacked stock materials are read and rebuilt byte for byte. In 56 of 56 pairs, changing only the texts of one gives the other. So paths and names can be replaced, and nothing else in the file depends on them.
- Our two copies keep the stock shader and settings, and all six textures each one names exist.
- None of our names is in any of the 2,575 readable archives.
- Every wheel piece lands on its own part of the picture, sharp and blurred.
- The livery text changes only the wheel lines, and running it twice changes nothing.

`check-build.js` (half a minute) builds the F40 normally and in both ways, loose and packed, and follows the finished car with its own readers: `.crd`, `.vhf`, 84 meshes, 20 materials, 58 textures, 11 liveries in two lists.
- Every file that is named exists. Both `.rcf` files are well-formed. Nothing points at a file of another car.
- The textures have headers, sizes and level counts that textures of the game have too. They are larger than any stock wheel texture: 2048 x 1024, where stock wheels have 512 x 512 at most.
- Against the normal build only the wheel meshes, the two lists (way 1) or the two materials (way 2) and our textures differ.
- 18 planted faults were all found.

## Only the game can show

Whether it finds loose textures and materials, whether the normal map may be swapped, the look in game light, and whether the see-through parts of the blur disc sort correctly against brakes and tyre.

## Files

| File | What |
|---|---|
| `apply.js` | what the builder uses. Run it to write the two `.bmt` again |
| `make-textures.js` | draws the five textures. Run it again if the spoke count in `parts/wheels.js` changes |
| `bmt.js`, `dds.js` | read and write materials and textures |
| `check.js`, `check-build.js` | the checks above |
| `preview.js` | draws `preview-both.png` |
| `preview-face.png`, `preview-car.png` | older previews in plain colours, without the brush lines |
| `vehicles/` | the finished files under their game paths. Not in the repo, `make-textures.js` and `apply.js` make them |

`"wheels": { "finish": "own" }` in `materials.json` is the older way to get these meshes: it changes the kit itself. Leave it on `stock`. The normal build refuses such a kit, because without our textures the stock wheel picture would sit in the wrong places.
