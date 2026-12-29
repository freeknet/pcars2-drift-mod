# Rules for materials

For whoever makes the F40, the RX-7, the DeLorean and Drift Yard. The numbers were measured on 235 stock cars with 4,399 materials. They describe real car surfaces: paint, steel, glass, rubber. Nothing here has been compared in the game yet. Two archives change how these values look on the screen: `tone` and `paint` in [README.md](README.md#the-archives).

## How the game reads a surface

- **Colour picture:** the colour without light. No painted shadows, no painted shine.
- **Shine picture (`_spec`):** red, green, blue = how strong the reflection is. Alpha = how sharp. High is a mirror, low is dull.
- **`SPECULAR_CONSTANT` in a material switches the shine picture off** and uses one fixed value. 188 of 208 stock paints have it.
- `fresnelFactor`: how much stronger the reflection gets at a flat angle.

**The rule behind all others: no surface is one single number.** Real paint, rubber and tarmac change their shine from place to place. Vary the alpha of the shine picture by 5 to 15 % in large soft patches, plus a little fine grain. That does more than a sharper colour picture.

## Values

| Surface | Colour (0 to 255) | Shine RGB | Sharpness (alpha) | Notes |
|---|---|---|---|---|
| Glossy paint | white at most 200, black at least 12 | 255 | 235 to 255 | `fresnelFactor` 0.67 |
| Satin paint | same | 255 | 105 | |
| Matt paint | same | 208 | 15 | |
| Stickers | same | 200 to 215 | 180 to 215 | a bit duller than the paint around them |
| Bare brushed metal, body | 65, 67, 72 | 190 to 192 | 45 to 70 | fresnel 0.15, streaks see below |
| Polished lip or pipe | 30 to 60 | 202 to 230 | 129 to 255 | the darker the colour, the more it looks like metal |
| Chrome | 30 | 255 | 255 | |
| Gold wheel | 122, 96, 50 | 240, 202, 130 | 84 | metal has a coloured shine, paint has a white one |
| Black plastic | 25 to 33 | 130 | 50 | never 0 black |
| Tyre side | 21 to 24 | 130 to 135 | 42 to 46 | |
| Tyre tread | 36 | 96 | 17 | greyer and duller than the side |
| Clear glass, lamps | glass materials of the game | - | `maxSpecPower` 1024 | reflection 1, fresnel 0.67 |

Our own colours to check against this: the RX-7 white (238, 240, 240) and the F40 white (238, 238, 236) are brighter than the stock white of 192. In full sun such a white burns out. **Try 205 to 215.**

## Shape does half the work

- Round every edge that catches light, even if only 2 to 4 mm. A sharp edge has no highlight, and that is what looks like a toy.
- Shut lines need real depth, or a dark line with a light edge beside it. 4 to 5 mm wide.
- Large panels must be smooth: look at a long reflection along the side. If it wobbles, the mesh wobbles.
- Leave no gap of light under trims, lamps and glass. Give glass a black border.
- Behind each lamp glass belongs something with depth: bowl, bulb, ribs.

## F40

- Paint is already set like the best stock cars. Gain comes from the shine picture, soft edges on the kit, and clean seams between kit and body.
- The kit's carbon: weave small (2 to 3 mm in real size), colour nearly black, clear coat on top. If the weave is visible from 5 m, it is too large.
- Stickers must run over kit parts or stop with a clear margin. A cut letter destroys the picture faster than any material.

## RX-7

- **Its shine picture is probably ignored today**, because the donor paint has `SPECULAR_CONSTANT`. The way round is the one the black F40 livery uses: the livery swaps the paint for the shared stock material `livery_generic_effects` (outside, `_autoskin`, `_autocpit`), which reads the picture. That is in 69 stock livery archives. Needs a test: dust and stickers should then look duller than the paint.
- The lime looks flat in the game picture. Three things help: the shine picture above, stronger shut lines, and slightly darker green towards sills and arches.
- For a metallic colour the game has ready shared materials with `metallicColour` and `metallicPower` (8 to 16). The paint picture must then still be ours.

## DeLorean

The road car's body is brushed stainless steel without paint. In the game that is bodywork without a clear coat.

- Start from the stock bare metal body: colour about (66, 68, 71), shine 190, sharpness 45 to 70, fresnel 0.15. Stock cars with such a finish: Audi R8, Mercedes C63, Aston Martin DB11 (`*_PAINT_ALUMINUM`).
- **Shared stock material that reads our pictures:** `livery_standard_paint_chrome`. It has `raceCarPaint` off and no fixed shine. Its fresnel is 0.67, so go lower with the sharpness. Whether it beats a copied metal material only the game shows.
- **The brushing is in the shine, not in the colour.** Very fine streaks, 0.3 to 0.5 mm, in one direction per panel, alpha up and down by about 12, shine by about 8. In the colour picture 2 or 3 steps are enough. The game has no stretched highlight for brushed metal, so streaks are the only hint.
- Put soft large patches over it: hands and rain leave marks on bare steel. Small, or it looks dirty.
- Grey, not blue. The sky brings the blue.
- Panels meet at dark gaps. Rubber and plastic trim is matt black (28, 28, 29) with shine 110, sharpness 30.
- A white ring on a tyre is a picture, not a second mesh: off-white (175, 172, 163), duller than paint (shine 120, sharpness 40), with a soft edge of 1 to 2 mm and a little dirt towards the tread.

## Drift Yard: tarmac, marks, light

- The tarmac is one even brown-grey in the pictures. **Make it more neutral**, red at most 4 above blue. The colour table of the archive `tone` takes about half of the brown away by itself, so judge the ground with that archive in, or it turns out too blue.
- Give it a story in patches of 5 to 30 m: repaired squares, darker lanes, oil spots, pale edges. Brightness between 44 and 110 as in stock; we stay near 74 today.
- Lay tyre marks where people really drift: at the turning points, in pairs, dark in the middle and fading out. Use the game's road decal layer a few millimetres above the ground.
- Joints, drains, a few stones and leaves at the edge. The first 15 m round the car decide a photo.
- Something to mirror: lamp posts, containers, a fence, a light wall. Paint without surroundings looks like plastic.
- Wet ground: a puddle needs a hollow and a smooth, darker surface. Rain on our own map has never been looked at.

**Sun height at Drift Yard** (53.2 degrees north, own calculation in Greenwich time; the clock in the game can differ by an hour):

| Day | Highest | Below 20 degrees from | Below 10 | Below 5 | Sunset |
|---|---|---|---|---|---|
| 21 March | 37 | 15:55 | 17:07 | 17:41 | 18:20 |
| 15 June | 60 | 17:56 | 19:07 | 19:45 | 20:34 |
| 15 August | 51 | 17:13 | 18:20 | 18:55 | 19:36 |
| 15 October | 28 | 14:30 | 15:55 | 16:32 | 17:12 |

Best for photos: 5 to 20 degrees, sun from the side and a little behind the camera. In the game's tables glare is a third of the noon value at 5 degrees, half at 10, and full from 20 on. An overcast sky is the better choice for showing the shape of a car.

Our own track file names a climate of the game. There are 35, among them `japan`, `california` and `mediterranean`. Another one would change sky and sun without touching a stock file. Not tried.

## Check before you hand over a car

1. Picture from 1.2 m height, from the front corner, long lens. No toy-like sharp edges?
2. A reflection along the side: one calm line?
3. Black parts: can you still see shape in them?
4. White parts: below 215?
5. Shine picture: is there anything in it besides flat areas?
6. Tyres: tread greyer than the side?
