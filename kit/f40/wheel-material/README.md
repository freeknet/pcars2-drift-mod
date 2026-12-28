# Our own satin gold for the wheels

This is what the wheels and tyres of the F40 wear in the normal build, through `"gold": 1` in `cars/Drift_F40.json`: smooth satin gold with dark warm pockets, a polished lip that mirrors the gold ring, a black centre nut, sizes cut into the ring, and tyres with plain raised lettering. Without it the rims use plain spots of the stock parts sheet, and that gold is a bright yellow one.

| Picture | Shows |
|---|---|
| `preview-close.png` | the angles of the reference photos: the owner's car front and rear, then ring and pockets close up |
| `preview-face.png` | front wheel straight on, rear wheel at an angle |
| `preview-car.png` | on the kit, with our stand-in for the stock body |
| `preview-both.png` | plain stock gold and our own side by side |

All drawn by our own renderer from the real meshes and textures, in a guessed light. None is a picture from the game.

## Change something

| What | Where | Then run |
|---|---|---|
| Colours, grain, wear, the sizes on the ring | `GOLD`, `POLISH`, `ENGRAVED` and `PIECES` in `make-textures.js` | `make-textures.js` |
| What the lip mirrors | `lipFinish()` in `make-textures.js` | `make-textures.js` |
| Lettering on the tyre (front and rear share one picture, so no size on it) | `WORDS` in `tyre-textures.js` | `make-textures.js` |
| Shape of the wheel | `parts/wheels.js`, see `wheels-notes.md` | `make-textures.js`, then `kit/f40/build-kit.js` |

Then build the cars as always, and `preview.js` for new pictures. `make-textures.js` takes about a minute and always makes the same files.

## The two ways

| | Way 1, `--gold 1` | Way 2, `--gold 2` |
|---|---|---|
| In the game | works since 27 December, with the first version of the textures | never tried |
| How | every livery in `Drift_F40.rcf` and `Drift_F40_hr.rcf` swaps the stock wheel and tyre textures for ours | two materials of our own, copies of the stock ones with our texture paths |
| Tyres | our plain lettering on every livery | the tyre brands of the game |

Both also work with `--packed`, and the builder stops if a texture is missing or damaged, or if the kit was built from another shape.

Way 1 also touches the cockpit view: its two front wheels have the stock shape and the stock material, so they probably get our picture in the wrong places.

## Checks

- `node --no-warnings --experimental-ffi kit/f40/wheel-material/check.js` (a few seconds): materials and textures are sound, no name of ours is in a stock archive, every triangle lies inside one piece of the sheet, and the livery lists change only where they should.
- `node --no-warnings --experimental-ffi kit/f40/wheel-material/check-build.js [scratch folder]` (one to two minutes): builds the F40 normally and in both ways, loose and packed, follows every file name in the finished car, and plants 20 faults that all have to be found.

## Only the game can show

- The look in game light, above all how bright the lip and the face are. The gold and the lines on the lip are painted, so they stay in place when the camera moves.
- Whether the sidewall lettering turns with the wheel and reads the right way round.
- Whether the see-through blur disc sorts correctly against brakes and tyre.

## Files

| File | What |
|---|---|
| `apply.js` | what the builder uses. Run it to write the two `.bmt` again |
| `layout.js` | where each piece of the wheel lies on the sheet |
| `make-textures.js`, `tyre-textures.js` | draw the five wheel and the five tyre textures |
| `bake.js`, `trace.js` | shadows and worn edges from the real shape, by ray tracing |
| `paint.js`, `letters.js` | noise and blends, our own plain letters |
| `preview.js`, `shot.js` | the pictures above |
| `bmt.js`, `dds.js` | read and write materials and textures |
| `check.js`, `check-build.js` | the checks above |
| `vehicles/` | the finished files under their game paths. Not in the repo, `make-textures.js` and `apply.js` make them |

`"wheels": { "finish": "own" }` in `materials.json` is the older way to get these meshes: it changes the kit itself. Leave it on `stock`, the normal build refuses such a kit.
