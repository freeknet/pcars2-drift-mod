# The .meb mesh format, and how the kit uses it

Tool: `tools/mesh.js`. Tests: `tools/test-mesh.js`. Material table: `kit/f40/materials.json`.
Our meshes work in the game: the F40 kit and the whole RX-7 are written with this tool. The last section lists what is still open.

## Use
```js
const M = require('./tools/mesh.js'), W = require('./kit/f40/parts/wheels.js');
M.split(bodyParts).map((g, i) => M.write(g, { name: `F40_DRIFT_KIT${i}_LODA` }));   // Buffers, one per mesh
M.write(rimParts, { name: 'FERRARI_F40LM_WHEEL_LF_LODA' });
M.write(tyreParts, { name: 'FERRARI_F40LM_TIRE_LF_LODA', skin: p => W.tyreSkin(p, stance, 'rigid') });
M.write(parts, { name, damage: true });                                              // the _dmg twin
```
- Parts follow `kit/CONTRACT.md`. The contract's triangle order is already the game's order, so nothing is flipped.
- UVs are stored as given: v grows down the picture.
- `write` stops with a plain message on: triangles facing away from their normals, bad indices, values that are not numbers, an unknown material, over 65,535 vertices, tyre parts without bones, or bones on anything else.
- The near body kit is about 90,000 vertices, so it needs two meshes. `split` caps each at 57,000. The biggest stock car mesh has 57,365.
- `node tools/mesh.js info <file>` prints a summary.

## File layout
Little-endian. Text ends with a zero and is padded with zeros to 4 bytes.

| Part | Content |
|---|---|
| Header, 8 bytes | `00 00 00 01`, then 1 if the mesh has bones, then 1 for exterior or 0 for most interior meshes (purpose not known), `00 00` |
| Name | Upper case on cars, same as the file name. A `_dmg` file carries the undamaged name |
| Counts | vertices, sections, materials (3 x u32) |
| Mesh sphere, box | centre xyz, radius; min xyz, max xyz (10 floats) |
| Bones, only if flagged | count, byte length of the names, the names, then 12 floats each: 3x3 rotation and position in car space |
| Sections | each: type, usage, index (3 x u32), then one item per vertex |
| Materials | see below |

There is nothing after the last material.

**Section types:** 0 one float, 1 two floats, 2 three floats, 3 four floats, 4 colour (4 bytes), 5 four bytes, 20 protected position (12 bytes).

| Section | Our name | Meaning |
|---|---|---|
| 2.0.0 | position | plain xyz, what we write |
| 20.0.0 | - | protected position on stock models. Copied as opaque bytes, never read |
| 4.6.0 | colour | r g b a. On cars a baked shade in grey, alpha 255. We write white |
| 2.2.0 | normal | unit length |
| 2.4.0 | alongV | unit vector towards **growing v** of UV set 0 |
| 2.5.0 | alongU | unit vector towards **growing u** of UV set 0 |
| 1.3.n | uv0, uv1 ... | UV set n |
| 2.3.0 | uvw0 | UV set 0 with a third value: wheels, discs, tyres |
| 0.3.3 | body | one float. 0 on every F40 LM panel checked |
| 5.8.0, 3.1.0 | bones, weights | four each. Bone numbers count within the material's own bone list. Biggest weight first; empty places repeat the first bone |

Sections always come in that order, with UV sets by number.

The public notes call 2.4.0 "tangents" and 2.5.0 "bitangents". Measured on plain stock props it is the other way round from the usual meaning (T along v, B along u). Taking the names at face value would turn every normal map by 90 degrees.

**Material block:** path ending `.mtx`; a zero u32; triangle count; on boned meshes a bone count and that many u16, padded; indices as u16, padded; lowest and highest vertex used (2 x u16); sphere; box.

- Front faces: cross(b-a, c-a) in plain numbers points along the normal, same as the contract. The opposite turned up on 39 of about 72,000 triangles of plain stock meshes.
- Mesh sphere: middle of the box, radius to the farthest vertex.
- Material sphere: middle of its box, radius equal to the box's **longest side**.
- `_dmg` meshes have the same vertices and sections, and no materials.

## Which sections a material needs
Counted over all 25,177 meshes in the car archives: the sections present every time a shader is used.

| Shader | Always there besides position, colour, normal |
|---|---|
| `bodywork2`, `bodywork_carbon` | alongV, alongU, uv0, uv2, body, uv4 |
| `vehicles_basic` | body. With a normal map also alongV, alongU. With lights also uv0, uv4 |
| `wheels` | alongV, alongU (and uvw0 on all but a few) |
| `tyres` | alongV, alongU, uvw0, bones, weights. No boneless tyre exists |

One mesh has one layout for all its materials. Mixing paint, carbon, plastic, metal and glow is what the stock bonnet does. Rim plus metal in one wheel mesh has 12 stock examples with the same layout.

## Material table
| Contract | Stock material | UVs | Livery |
|---|---|---|---|
| paint | F40LM_PAINT | own places on the livery sheet, given by `kit/f40/livery/place.js`. Parts without a place use a flat square | stripes and colour fields run on from the body; the square follows the main colour |
| carbon | F40LM_CARBON_EXT | tiled, 20 per metre | none |
| plastic | F40LM_PAINT_PLASTIC | any, texture is flat black | none |
| metal | F40LM_MISC | small grey spot of the parts sheet | none |
| rim | F40LM_WHEEL | plain grey spot, sharp and blurred alike | grey; white on Pilot Aldix #34 |
| tyre | F40LM_TYRE | circle made from the shape | brand lettering changes |
| tread | COMMON_TREAD | made from the shape, u 0 to 8 | none; follows the tyre choice |
| glow | F40LM_LIGHTS | orange-red lamp spot | none |

- **Livery paint.** The `.rcf` swaps `common_paint.dds` for the chosen sheet, which is unwrapped for the stock panels. Kit parts with UVs of their own would show random stickers. So `kit/f40/livery/place.js` gives each painted part a place of its own on our six sheets, and the stripes run on over the kit. A part without a place uses one square that is exactly the body colour.
- Kit rims come out dark grey, not the gold of the previews, and metal is mid-grey. Gold or polished needs textures of our own. The F40 has them now: `kit/f40/wheel-material/README.md`.
- **Tyre picture.** The third UV value is 0 on tread and +1 or -1 on the two walls. The tyre materials have `axialRotation` and `textureRepeat` (8 on tread, and stock tread u runs 0 to 8). So the shader seems to turn the picture and the mesh probably stands still.
- **Lights.** uv4 holds a light number and strength. Stock uses 1 and 2 at the front, 7 to 10 on the tail lights, 13 on brake discs, and 0 with strength 1 everywhere else.
- Material paths keep the donor folder `vehicles\Ferrari_F40_LM\`. That works for clones that keep donor paths (see car-cloning.md). Otherwise change `folder` in the table.
- The compiled shaders are encrypted and were left alone. Needs come from stock usage only.

## Proof
`node --no-warnings --experimental-ffi tools/test-mesh.js --all` (about 90 s; without `--all` a few seconds):

| Check | Result |
|---|---|
| Read to the last byte and rebuilt identical | 332,744 of 332,744 in the archives, 25,177 of them from cars |
| Plain-position stock meshes through `toParts` and `write` | 7,156 of 42,606 identical |
| - the rest | 35,195 (35,133 of them crowd figures) have stored bounds that do not fit their vertices; 255 others: 132 use one material twice, 76 are two-sided sheets, 33 differ in the last digit, 14 have half-length normals |
| Computed alongU and alongV within about 25 degrees of stock (props; no car can be checked) | 98% of 37 million vertices |
| Kit parts, near and far, written and read back | all, positions kept |
| Table | every material exists with the stated shader; the paint square is one colour on 7 liveries |

## Only the game can settle
1. ~~Plain positions on a car.~~ **Settled: they load.** No stock car mesh has them, but our kit and the RX-7 do, and both show in the game (27 December 2026).
2. Tyre spin direction. If lettering or tread runs backwards, set `turn` to -1 in the table (tread and tyre separately).
3. Tyre bones: start with `rigid`, then try `contact` (see kit/f40/wheels-notes.md).
4. Whether paint, dirt and rain on the kit match the panel next to it.
5. Whether light numbers 7 and 8 light the exhaust glow with the tail lights.
6. Whether white vertex colour looks too bright inside ducts. A part can carry its own shade in `streams.colour`.
