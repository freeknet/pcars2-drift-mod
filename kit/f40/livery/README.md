# Drift liveries for the F40

Seven liveries, all shapes, words and numbers our own, drawn by code:

| Number | Name in the menu | Look |
|---|---|---|
| 1 | Drift Red #32 | red front, black rear. A white-red-white line starts behind the front wheel, runs over sill and door and up the rear fender to the black roof. White bars over the front fenders, black spear on the bonnet, red wing fins. "SIDEWAYS" |
| 2 | Drift White #73 | white front, red rear. Steep gold and red bars across door and sill and over the front fenders, red blades on the bonnet and over the pillars. "FULL LOCK" |
| 3 | Drift Black #06 | matt black, shiny roof. Lime splinters on front, sill and rear, lime tail. "NO GRIP" |
| 4 | Drift Metallic #27 | a trial: blue paint with metal in it, over black sills, one gold line. "WIDE OPEN" |
| 51 | Drift Classic #48 | red over navy, split by one ribbon with a white edge that goes over the bonnet, down the front fender, along the sill and round the tail. "TAIL OUT", "ALL ANGLE" |
| 52 | Drift Retro #15 | dark green, a pack of cream and orange stripes, numbers on round cream plates. "SLOW HANDS" |
| 53 | Drift Violet #9 | one deep violet, a single fine silver line on each side. "LOW KEY" |

**The idea of the set:** the graphics belong to the whole car, not to the panels. The kit's painted parts have their own places on the sheet, the same ones as the body beside them. So a stripe that starts on the door runs on across sill and fender and round the tail. Numbers and words lie completely free of the kit.

**The stock liveries are not in this car's menu.** They are drawn for the stock body, and the kit's fenders, sills and canards cut through their numbers and words. That cannot be fixed from our side. The stock F40 LM keeps them. The game saves the number of the chosen livery, so three of ours use the stock numbers 51 to 53: whoever had the stock red 51 gets our classic red one. Numbers 54 to 57 keep a hidden entry that shows the same one. 99, the player's own livery, is unchanged.

Seen in the game on the evening of 27 December 2026, the six without #27, from the left, the front and behind: the numbers on door and bonnet are whole, the door scoop is plain. The last faults were gone in the night after that: the blue line down the front edge of the red door of #48 ([how](#the-front-edge-of-the-door)) and the red walls of the nose vent in the black spear of #32 ([how](#find-a-place-on-the-sheet-with-test-sheets)). The right side is on none of the photos. **Not seen in the game yet:** everything from the round after that, on 28 December: the large pictures at 4096, the gloss sheets on all liveries, the calmer white and cream, and #27.

```
node --no-warnings --experimental-ffi tools/livery.js                 build, check, redraw the pictures (4 minutes)
node --no-warnings --experimental-ffi tools/livery.js --no-pictures   textures, lists and checks only
node --no-warnings --experimental-ffi tools/livery.js check           test what is in build/livery
```

- `designs.js` the designs, `draw.js` shapes and lettering, `sheet.js` which area of the sheet is which panel, `view.js` the 3D preview.
- `place.js` gives every painted kit part its place on the sheet. `build-kit.js` uses it, so a change there needs a new kit build first.
- `hidden.js` the test for cut off graphics, see below.
- `preview/` has the flat sheets, five views of each livery, and one `menu_<number>.png` each for the menu. The preview uses the simplified car body from `kit/f40/standin.js`, not the game's mesh.
- `build/livery/files/` holds the finished files by game path, `build/livery/manifest.json` lists them with sizes and sha256.

## In the build

`tools/build-cars.js` takes the liveries in by itself, through `forCar(id)` in `tools/livery.js`. It gives nothing for every car but `Drift_F40`.

- `own.list` takes the donor's `.rcf` and returns it with our seven in place of the stock ones. It stops with an error if the file looks different than expected.
- `own.files` are 38 new files: 28 textures, three paint materials for #27 and seven menu pictures. They stay loose files, also with `--packed`.
- The two `.rcf` files in `build/livery/files/` are the finished result, for comparison. They **replace** the plain copies in `build/cars`; everything else is new. Do not point the installer at `build/livery` as well, because it refuses two build files with the same path.

The menu pictures need a copy by hand. `tools/menu-assets.js` reads the numbers from the built `.rcf`, and its pictures win over the ones in `build/cars`. Without a PNG it shows a picture of the stock car. So after a change of a livery:

1. Run `tools/livery.js`.
2. Copy all `menu_*.png` from `kit/f40/livery/preview/` to `cars/Drift_F40/`.
3. Run `tools/build-cars.js`, then `tools/menu-assets.js cars`.

Run `tools/livery.js` again when the kit's shape changes, so the menu pictures show the new kit.

## Nothing may be cut off

`tools/livery.js check` runs `hidden.js`. It looks at the car from 56 cameras, from front to back in steps of 15 degrees, 2 to 35 degrees up, and a few from high above (one side only, the other is its mirror image), and notes for every place on the sheet how often a kit part hides it.

- **Numbers and words on doors and bonnet** must also stay 40 mm (`AIR`) away from the edges of the real car: door scoop, door gaps, sill gap, side window, the opening in front of the bonnet lid, windscreen, nose vent, badge and lamps. Our stand-in body has none of them, so they are lines of their own, `EDGES` in `sheet.js`, measured in game photos with the corners of our own numbers as the scale. On the doors the same 40 mm count for the fenders and sills of the kit, measured along the skin. From flat angles in front the fender stands out and hides more, and there the 25 mm below are the limit.
- **No paint of another colour within 30 mm** (`ROOM`) of a number or word. The white 48 and the white line beside it ran together from a distance.
- **The inside of the door scoop** (`SCOOP_IN`) has the colour and gloss of the door. `draw()` paints it last, `check` compares it.
- **The small stock parts with a place of their own**, the rib and the end walls of the bonnet opening and the mirrors, must have one plain colour, and no kit part may use their places. The two pieces of our front fender that made room must lie wholly inside their new boxes. `spots()` in `hidden.js` tests it, see [below](#small-parts-in-the-wheel-arch).
- **The rolled-in front edge of the door** must have the paint of the door behind it, see [below](#the-front-edge-of-the-door). `check` reads it from the finished texture, on both sides.
- **Numbers and words** must lie on one surface and be free from every camera, with 25 mm to spare to any kit part. No exception for the wing flap: a word there was tried and looked cut, because the main blade hides its lower part from about 10 degrees up, which is where the driving camera is.
- **Stripes and fields** may cross from body to kit. There the test walks along every seam and compares the paint on both sides. At most 3 % of a seam may differ (`STEP`).
- The output lists the hidden share of every number and word, its distance to the nearest edge, and the worst seam of each livery. It is an error if one fails.

Tested with faults put in on purpose: a door number moved 75 pixels towards the sill, 60 up, or too far forward or back is reported, and a kit in one plain colour, as it was before, gives 100 % stepped seams. All earlier places of the door numbers, of the bonnet numbers and of the plates of #15 fail as well. The rule for the front edge of the door was run on older sheets: it reports the three that showed the fault in a photo (white on #32, lime on #06, blue on #48) and passes #73, which was clean. The rule for the small parts was run with the fender in its old place, and with a box that was too short for the fender's foot: it reports both.

**Its limit:** the body is our stand-in, not the game's mesh. The 25 mm are there for that. The kit itself is exact. The lines in `EDGES` are good to 1 to 2 cm, the 40 mm are there for that. An edge that nobody has measured is not in the test: before a number goes to a new place, look at that place in a game photo.

## Where the kit parts are on the sheet

| Kit part | Place on the sheet |
|---|---|
| front fenders | door area, going over into the bonnet area at the crest. Two pieces lie in the upper corners instead (`MOVED`): the strip above the tyre and the foot in front of the wheel |
| rear fenders | the same in front; behind the wheel the rear flank |
| sills | door area |
| air dam | front bumper |
| roof scoop | roof |
| rear bumper, ends of the ducktail | rear flank, so stripes run round the tail |
| ducktail, rear face and top | tail bar (`TAIL_BAR`) and rear deck |
| wing fins outside, inside | `FIN`, `FIN_IN`: in the upper corners of the sheet, which no body panel uses |
| wing flap underside, top | `FLAP`, `FLAP_TOP`, on the windscreen, where the sheet is empty. Plain, no words |
| tow straps | `STRAP`, also in the upper corner |

Fenders and body meet within 1.3 cm on the sheet. That is the most a stripe can jump there.

## Rules for every design

- **Draw in sheet pixels of 2048.** The large picture is the same drawing done again with twice the pixels (`draw(livery, 2)`), so a design never has to know the size.
- **No white or cream above 215.** Ours had 238 and burned out in full sun. `check` tests it.
- **Numbers, words and plates are foil:** gloss 205 on shiny paint (`STICKER`), a little duller than the clear coat round them.
- **Numbers and words** go where there is room: door, rear flank, bonnet, tail bar, windscreen strip. Not the wing flap. Then let the check decide.
- **On the door** the room is small: between the kit's front fender and the tip of the scoop, 0.27 m long. That is a two-digit number 0.15 m high.
- **On the bonnet** the room is the front panel: 0.16 m high between the opening and the nose vent, more beside the vent. Not on the lid behind it: the windscreen covers its end, and the rest is too short and too flat to read.
- **A stripe or field** crosses from panel to panel or ends in a shape of its own. It never stops at a kit edge.
- **The middle of the engine cover** (`KIT_SQUARE`, u 0.385 to 0.615, v 0.660 to 0.830) stays one plain colour. A kit part without a place of its own would take its colour there. No part does at the moment.
- **The stock wing posts are black in every livery** (`POSTS` in `sheet.js`), and no design paints there. They stand 45 to 107 mm beside our wing fins; in the same colour each pair looks like a double leg. `check` tests this.
- Four pieces of trim stay black, as on six of the seven stock sheets: wing blade, tail light panel, and two small pieces at the rear wheels (`TRIM` in `sheet.js`).
- Use numbers from 4 up for new liveries, below 51. 54 to 57 and 99 are the donor's, and stock has leftover pictures for 58 to 71. One of ours must keep number 51.

To add a livery, add an entry to `LIVERIES` in `designs.js` with the next number. All the rest follows from that list.

## Find a place on the sheet with test sheets

When something on the car has a colour that nobody painted there, and no map tells where it comes from, let the game answer. This is how the walls of the nose vent were found:

1. Make two copies of a livery picture in which every square of 32 pixels has a colour of its own: in one the colour tells the column, in the other the row.
2. Put them in the place of two liveries in `build/`, install, start the car with `tools/go.js F40 yard --livery …` and take a close picture of the spot.
3. Read the two colours. They name the square. Enter the area in `sheet.js` (like `VENT`), paint it like the panel round it, and give `check` a rule for it.
4. Build the real liveries again and install. No test sheet may stay in `build/`.

It is good to one square, 6 cm across the car and 10 cm along it. With four sheets instead of two (three bits of the square's number in each, as red, green and blue) a photo also shows where a square ends, and a place can be read to a few pixels.

### Small parts in the wheel arch

The sheet is empty where the wheel arch is open, and there the game keeps the paint of small parts from elsewhere on the car. Our stripes run across that spot. Three such parts were read from four test sheets on 28 December 2026:

| Part | Place on the left half | Fault it had | Paint now |
|---|---|---|---|
| `RIB`, the small upright rib in the middle of the bonnet opening | 416 to 480 across, 512 to 608 down | red in the black spear of #32, and the fender's colour in the others | the bonnet right beside it |
| `WALL`, the two end walls of that opening | 128 to 192, 352 to 480 | a gold and red bar on #73. By its place it was lime on #06, that one was not seen | the bonnet right beside it |
| `MIRROR`, the mirrors | 288 to 416, 544 to 640 | a loose white line on #48, a white cap on #32 | base colour |

A fourth part lies elsewhere: the deep edge behind the rear side window (`RECESS`), 608 to 672 across and 1088 to about 1220 down on the left half. The designs paint the window there. So it was a long red triangle in the black pillar of #32, seen in the game's own side shot. It now takes the paint of the pillar beside it.

Our own front fender used the places of rib and wall too, with two pieces that are in sight. They moved to the free upper corners of the sheet, and `draw()` copies their paint there, so the fender looks as before. Only the strip itself moved: the inner lip of the fender is just as low, but belongs to the bonnet, and `beyond` keeps it there. The foot in front of the wheel is pressed to half its height there: its stripe on #73 gets soft a little earlier from far away.

The strip across the windscreen had square ends, and they showed on the pillars as a small wedge (#48, #06, #15). The ends now lean with the window frame and lie under it (`STRIP_ENDS`). The frame is about 11 pixels wide on the sheet, measured to 3 pixels.

Two things that look like wrong lines are none. White dashes on the front edge of the door, in a few pictures only, are the sun between the black louvres: the one-coloured #9 has them too. And short steps in a stripe at the front edge of the rear fender are the same stripe on a stock panel that is rolled in there.

## The sheet

The car seen from above, nose at the top, sides folded out. The car's left side is the left half. Across the car one metre is about 530 pixels of 2048, along it about 335, so art is drawn in metres and `sheet.js` converts it.

The map was read by eye from the seven stock sheets. As a test, a stock livery was put on the stand-in body and compared with the game's menu picture of it: logos, number and stripes were within a few centimetres. A second check with stock liveries 51 and 54 showed the same. Bonnet, roof, doors and rear flanks are good. The inside of the door scoop is not part of the door area: it lies beside the roof, `SCOOP_IN`, 550 to 700 across and 715 to 1060 down. Found on 27 December 2026 from the corners of two roof fields that showed inside the scoop. Less certain: tail, wing blade, front bumper sides, the back of the mirrors and other small parts. The designs keep those plain.

**The inner side of a wing post is a guess.** The outer side is well known, because stock liveries 51, 53 and 55 have lettering on it. For the inner side there is only this: stock liveries 54 and 55 have a green strip with a white line at 424 to 704 across and 1662 to 1706 down (of 2048), and the game's menu pictures show just that on the back edge of the post's inner side. That the area goes on from there to the post's front edge is assumed. If it is wrong:

- The inner side of the posts keeps the body colour, as before, and is mostly hidden behind the blade and its supports.
- If the area is really deck, it lies under our fenders. Seen from 24 cameras round the back of the car, 660 of 6.2 million car pixels would turn black: a hair line along the fender edge. On the stand-in body, not in the game.

### The front edge of the door

The stock door is rolled in at the front, and you see that roll from the side as a line about 1 cm wide. It does not take its paint from the door area. It has a strip of its own, which lies where the wheel arch is open: 112 to 380 across and about 650 to 684 down (of 2048), 146 further out than the door beside it. Every stripe a design draws down the front fender runs through that place, so the door showed a line in the colour of the stripe.

`draw()` now copies the paint of the door into that area (`ROLL` in `sheet.js`), for every livery. No design has to care, and the stripes stay as they are: no kit part shows the area.

The place was read from photos of old and new sheets: a white bar on #32, a lime wedge on #06, the blue ribbon on #48. It is good to about 2 cm along the edge. Two things are assumed: that the right door is the mirror image, as everything else on the sheet is, and that the strip ends below 380 at the window line. If a short piece of blue is left at the very top of the edge, the strip goes on further than that.

## Formats, as in the stock files

| File | Size | Format |
|---|---|---|
| paint | 1024 x 1024 | DXT1, 11 mip levels |
| paint `_hr`, named by `_hr.rcf` | 4096 x 4096 | DXT1, 13 mip levels. The F40's own are 2048. Two stock liveries of the game have 4096 (Porsche 919), and so has our RX-7 |
| the same two for #27 | 1024 and 4096 | DXT5: alpha says where the metal is, see below |
| gloss `_spec`, both lists use the same | 2048 x 2048 | DXT5, 12 mip levels. RGB is the strength of reflections, alpha how sharp they are |
| windscreen strip seen from inside | 1024 x 128 | DXT5, no mip levels. Mirrored and dimmed. The two grey patches at the lower left belong to other parts and stay |
| menu picture | 1024 x 320 | DXT5, 11 mip levels, transparent background, number without a leading zero |

- **How sharp that is on the car:** 0.9 mm per pixel across the car and 1.5 mm along it. Before it was 1.9 and 3 mm. In video memory the 4096 picture takes 11 MB, that of #27 21 MB, and a gloss sheet 5 MB. Only the livery in use is loaded.
- **The gloss is never one single number.** In `shine()` in `tools/livery.js` the sharpness wanders by a tenth, in soft patches from half a metre down to a hand wide. Shiny paint lies between about 228 and 255, the matt black between 9 and 19.
- There is no normal map for the paint. Matt is 15 in alpha and 208 in RGB, the values of the stock `common_paint_matte_spec.dds`.
- **A gloss sheet alone is not enough.** The F40's paint material has the setting `SPECULAR_CONSTANT` with the value 1, 1, 1, 1: a fixed full shine, by its name in place of the sheet. So every livery also swaps the three paint materials (outside, moving parts, cockpit view) for `vehicles/_generic_materials/livery_generic_effects*`, which reads the sheet and is otherwise set the same. At first only the black one did, and there it works in the game: matt body, shiny roof. Stock matt liveries do exactly this, for example BMW 1M 55 and Audi A1 55. Of the 230 stock liveries that change the gloss sheet, 220 end up on a material without `SPECULAR_CONSTANT`.
- We do not ship that material. 58 stock livery archives of cars without a DLC number hold the same file, and the game opens those at the start (`docs/loader-notes.md`). The kit's painted parts name the same F40 material as the body, so they are swapped too.
- An `.rcf` holds the names (`<NAMES INPUT ="LIVERY">`), a count without number 99 (`OPTIONS`), and one `<CONDITION LIVERY="n">` block per livery that swaps textures (and materials, written without an ending): paint, strip, and on some stock liveries tyres and wheels. Ours leave tyres and wheels alone, so the tyre is the plain one.
- Drivers are not in the `.rcf`. They are in the `.crd`.

## Paint with metal in it

An entry in `LIVERIES` with `metal: { colour, power }` gets a paint material of its own. `tools/livery.js` copies `livery_r18_2016_grey_metallic` and its two brothers for moving parts and cockpit from a stock livery archive, and changes the name, `metallicColour` and `metallicPower`. Nothing of it is in the repo. The rest is read from stock files, not seen in the game:

- **Alpha of the colour picture is the switch.** 0 is open metallic paint, 255 is a sticker without metal. All 13 stock liveries we compared have it so, for example BMW 1M SW 59 with 91 % at 0. With a DXT1 picture, which has no alpha, the whole car would be a sticker and nothing would glitter. `draw.js` keeps the layer `sticker` for this: everything that is not the base colour counts as sticker.
- The material asks for its picture by the name `common_paint_alpha.dds`, so the list swaps that name as well.
- `common_paint_fresnel.dds` is white all over: paint. Black there would be bare metal. We leave it alone.
- **The colour of the flakes** is brighter than the paint: 1.3 to 2.2 times in stock (paint 0, 16, 96 has flakes 0, 48, 217). Power is 10 to 16.
- `raceCarPaint` is off in it. The weather file lets such paint mirror the world stronger than race paint, so #27 may look more like a road car also for that reason.

If #27 is white, invisible or without texture in the game, the loose material was not found. Nobody has tried a loose `.bmt` before. The other six do not use it. The way out is to pack the three files into the car's livery archive.

## What only the game can settle

0. The round of 28 December: sharper numbers close up, calm white in full sun on #73, soft patches in the reflections that do not look like dirt, and #27, which must change from dark to bright blue with the angle while its numbers do not.

Settled: our numbers show up and load as loose files. To look at with this version:

1. The front edge of the door on #48 and #32: red all the way, no line of another colour? On #48 the white edge of the ribbon should go on round the door's lower front corner.
2. The right side: numbers clear of scoop and gaps, front edge of the door as on the left? It has never been photographed with one of our liveries.
3. The stripes meet at door and front fender, door and sill, door and rear fender, and rear fender and tail. The stand-in body can be a few centimetres off, so a small step is possible. The tables at the top of `place.js` move the kit's side of each seam.
4. The word on the tail bar and the wing fins: right way round, sharp enough, not stretched.
5. A game that still has the stock livery 51 saved shows "Drift Classic #48". The menu shows our seven and "Custom Livery", each with its own picture.
6. The black car has a matt body with a shiny roof and shiny lime. If only the black car is white, invisible or has no texture, the shared material was not found: take the three `REPLACE MATERIAL` lines out of `Drift_F40.rcf` and `Drift_F40_hr.rcf` in the game folder. It is then shiny, but complete.
7. The inner side of the stock wing posts: black, or still in the body colour?
8. The strip across the windscreen reads correctly from outside and is mirrored from the driver's seat.
9. The same with normal and with high texture detail.
10. The bonnet opening from the front in all of them: rib and end walls in the colour of the bonnet beside them? The mirrors in one colour, also from behind? No wedge of the strip's colour on the pillars, and on #32 no red in the upper corners of the windscreen?
