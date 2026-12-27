# Drift liveries for the F40

Three liveries, all shapes, words and numbers our own, drawn by code:

| Number | Name in the menu | Look |
|---|---|---|
| 1 | Drift Red #32 | red, black bonnet and roof with white lines, black wedge on the doors, strip "SIDEWAYS" |
| 2 | Drift White #73 | white, red blades with gold lines, strip "FULL LOCK" |
| 3 | Drift Black #06 | matt black, lime stripes and speed lines, shiny black arrows on the matt, strip "NO GRIP" |

They come first in the list, in front of the eight stock ones. **The game has not been run**, so everything about how they look there is untested.

```
node --no-warnings --experimental-ffi tools/livery.js                 build, check, redraw the pictures (about 1 minute)
node --no-warnings --experimental-ffi tools/livery.js --no-pictures   textures, lists and checks only
node --no-warnings --experimental-ffi tools/livery.js check           test what is in build/livery
```

- `designs.js` the three designs, `draw.js` shapes and lettering, `sheet.js` which area of the sheet is which panel, `view.js` the 3D preview.
- `preview/` has the flat sheets, four views of each livery, and `menu_1.png` to `menu_3.png` for the menu. The preview uses the simplified car body from `kit/f40/standin.js`, not the game's mesh.
- `build/livery/files/` holds the finished files by game path, `build/livery/manifest.json` lists them with sizes and sha256.

## Merging into the build

`tools/build-cars.js` needs one line changed and two added, where it copies `.csdbin`, `.rcf` and `_hr.rcf`:

```js
const own = require('./livery.js').forCar(id);   // null for every car but Drift_F40
for (const x of ['.csdbin', '.rcf', '_hr.rcf']) putIf(`${dir}${N}${x}`, `${dir}${id}${x}`, own && x.endsWith('.rcf') ? b => own.list(b, x === '_hr.rcf') : undefined);
if (own) for (const [p, data] of own.files) add(p, data);
```

- `own.list` takes the donor's `.rcf` and returns it with our entries added. It stops with an error if a number is taken or the file looks different than expected.
- `own.files` are 13 new files: ten textures and three menu pictures. They stay loose files, also with `--packed`.
- The two `.rcf` files in `build/livery/files/` are the finished result, for comparison. They **replace** the plain copies in `build/cars`; everything else is new. Do not point the installer at `build/livery` as well, because it refuses two build files with the same path.
- These lines were tried on a copy of the builder in memory, with the real kit, normal and `--packed`. Both builds worked.

Then the menu pictures. `tools/menu-assets.js` reads the numbers from the built `.rcf`, and its pictures win over the ones in `build/cars`. Without a PNG it shows the stock #40 car for numbers 1 to 3. So:

1. Run `tools/livery.js`.
2. Copy `kit/f40/livery/preview/menu_1.png`, `menu_2.png` and `menu_3.png` to `cars/Drift_F40/`.
3. Run `tools/build-cars.js`, then `tools/menu-assets.js cars`.

Run `tools/livery.js` again when the kit's shape changes, so the menu pictures show the new kit.

## Rules for every design

- **The kit square stays one plain colour.** The painted kit parts (fenders, bumpers, skirts, wing plates) take their colour from u 0.385 to 0.615, v 0.600 to 0.830. This square also covers a real panel: the middle of the engine cover and the deck between the wing posts. So no graphics there, and it must be the body colour. Keep about 50 pixels of a 2048 sheet free around it, or small mip levels pick up the graphics. `check` tests this.
- Four pieces of trim stay black, as on six of the seven stock sheets: wing blade, tail light panel, and two small pieces at the rear wheels (`TRIM` in `sheet.js`).
- Use new numbers below 51 for new liveries. Number 99 and 51 to 57 are the donor's, and stock has leftover pictures for 58 to 71.

To add a livery, add an entry to `LIVERIES` in `designs.js` with the next number. All the rest follows from that list.

## The sheet

The car seen from above, nose at the top, sides folded out. The car's left side is the left half. Across the car one metre is about 530 pixels of 2048, along it about 335, so art is drawn in metres and `sheet.js` converts it.

The map was read by eye from the seven stock sheets. As a test, a stock livery was put on the stand-in body and compared with the game's menu picture of it: logos, number and stripes were within a few centimetres. A second check with stock liveries 51 and 54 showed the same. Bonnet, roof, doors and rear flanks are good. Less certain: tail, wing blade, front bumper sides, mirrors and other small parts. The designs keep those plain.

## Formats, as in the stock files

| File | Size | Format |
|---|---|---|
| paint | 1024 x 1024 | DXT1, 11 mip levels |
| paint `_hr`, named by `_hr.rcf` | 2048 x 2048 | DXT1, 12 mip levels |
| gloss `_spec`, only for the matt livery | 1024 x 1024 | DXT5, 11 mip levels. RGB is the strength of reflections, alpha how sharp they are |
| windscreen strip seen from inside | 1024 x 128 | DXT5, no mip levels. Mirrored and dimmed. The two grey patches at the lower left belong to other parts and stay |
| menu picture | 1024 x 320 | DXT5, 11 mip levels, transparent background, number without a leading zero |

- There is no normal map for the paint. Matt is 15 in alpha and 208 in RGB, the values of the stock `common_paint_matte_spec.dds`.
- **A gloss sheet alone is not enough.** The F40's paint material has the setting `SPECULAR_CONSTANT` with the value 1, 1, 1, 1: a fixed full shine, by its name in place of the sheet. So the black livery also swaps the three paint materials (outside, moving parts, cockpit view) for `vehicles/_generic_materials/livery_generic_effects*`, which reads the sheet and is otherwise set the same. Stock matt liveries do exactly this, for example BMW 1M 55 and Audi A1 55. Of the 230 stock liveries that change the gloss sheet, 220 end up on a material without `SPECULAR_CONSTANT`.
- We do not ship that material. 58 stock livery archives of cars without a DLC number hold the same file, and the game opens those at the start (`docs/loader-notes.md`). The kit's painted parts name the same F40 material as the body, so they are swapped too.
- An `.rcf` holds the names (`<NAMES INPUT ="LIVERY">`), a count without number 99 (`OPTIONS`, now 10 instead of 7), and one `<CONDITION LIVERY="n">` block per livery that swaps textures (and materials, written without an ending): paint, strip, and on some stock liveries tyres and wheels. Ours leave tyres and wheels alone, so the tyre is the plain one.
- Drivers are not in the `.rcf`. They are in the `.crd`.

## What only the game can settle

1. Numbers 1 to 3 come first and load as loose files, with normal and with high texture detail.
2. Kit parts have the same colour as the body, and the black car is matt on body and kit alike. If only the black car is white, invisible or has no texture, the shared material was not found: take the three `REPLACE MATERIAL` lines out of `Drift_F40.rcf` and `Drift_F40_hr.rcf` in the game folder. It is then shiny, but complete.
3. The graphics sit where the preview shows them, and small parts have a sensible colour.
4. The strip reads correctly from outside and is mirrored from the driver's seat.
