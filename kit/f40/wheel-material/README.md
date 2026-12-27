# Our own gold and polish for the wheels (optional)

**Off by default.** Nothing here has been run in the game. The kit uses plain spots of the stock parts sheet until `kit/f40/materials.json` says `"wheels": { "finish": "own" }`.

What it adds over the default: a warmer brushed gold instead of the bright yellow stock spot, fine turning lines on the lip, and a blur disc you can see through at speed. `preview-face.png` and `preview-car.png` show these colours in our own renderer (plain colours, without the brush lines). `kit/f40/preview/v2-wheels-*.png` show the default.

## Way 1: textures only (try this first)
The wheel meshes keep the stock material names. The livery file swaps the five stock wheel textures for ours. Stock livery 56 already swaps four of them this way for its white wheels; the fifth, the normal map, has a stock example only on tyres. No new material file.

1. Set `finish` to `own`, then run `kit/f40/build-kit.js`.
2. In the car builder, with `const own = require('kit/f40/wheel-material/apply.js')`:
   - copy every file in `own.files('livery')` to its game path;
   - pass the text of the clone's `.rcf` **and** `_hr.rcf` through `own.liveryText(text)`.

Side effect: the stock far-away body material (`ferrari_f40lm_lodc`) reads the same wheel textures, so the wheels painted on the most distant body may look wrong. Way 2 does not have this.

## Way 2: our own materials
`vehicles/ferrari_f40_lm/drift_f40_wheel.bmt` and `drift_f40_wheel_alpha.bmt` are copies of the two stock wheel materials with a new name and our texture paths. This also tests whether the game loads a loose `.bmt`.

1. Set `finish` to `own`, then run `kit/f40/build-kit.js`.
2. In the car builder:
   - copy every file in `own.files('material')` to its game path;
   - pass each parsed wheel mesh through `own.ownMaterials(mesh)`;
   - let the "which this car does not have" test in `fitKit` accept those two `.bmt` paths.
3. Leave the `.rcf` files alone.

## Going back
Set `finish` to `stock`, run `build-kit.js`, build the car again. Do not mix: `own` meshes without our textures put the stock wheel picture on the wrong places.

## Proved without the game
Run `node --no-warnings --experimental-ffi kit/f40/wheel-material/check.js` (5 seconds).
- All 126 unpacked stock materials are read and rebuilt byte for byte.
- In 56 of 56 pairs, changing only the texts of one stock material gives the other one byte for byte. One pair is the road F40's wheel material and the LM's. So paths and names can be replaced, and nothing else in the file depends on them.
- Our two copies keep the stock shader and settings, and all six textures each one names exist.
- The textures have the same format and header fields as the stock ones. None of our names is in any of the 2,575 readable archives.
- Every wheel piece lands on its own part of the picture, sharp and blurred.
- The livery text changes only the wheel lines, and running it twice changes nothing.

## Only the game can show
Whether loose textures and materials are found, the look in game light, and whether the blur disc's see-through parts sort correctly against the brakes and tyre.

## Files
| File | What |
|---|---|
| `apply.js` | the functions above; run it to write the two `.bmt` again |
| `make-textures.js` | draws the five textures; run it again if the spoke count in `parts/wheels.js` changes |
| `bmt.js`, `dds.js` | read and write materials and textures |
| `check.js` | all checks |
| `vehicles/` | the finished files under their game paths |
