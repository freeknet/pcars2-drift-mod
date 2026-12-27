# Drift track

**Nothing here has been run in the game.** File formats and checks are proven against stock files. How the game loads them is read from `pCARS2AVX.exe` only.

## What you get

| Course | On | State |
|---|---|---|
| `Drift_Long_Beach` | stock Long Beach, turns 9 to 11, no `DLC ID` | **Built** in `build/tracks/`, new track entry, 42 new cones. The installer's dry run accepts it. |
| `Drift_Leipzig` | stock Dynamik_Strecke: paddock, 120 m skid pad, hill. `DLC ID` porschepack, kept | Course, map and build ready, **not in `build/`**. It needs a changed `TRACKSHAREGROUP.GRP`, which the installer refuses to replace. |

Leipzig is the better place to practise: wide, a skid pad, long corners. Long Beach comes first because it only adds files.

Maps: `tracks/Drift_Long_Beach.svg`, `tracks/Drift_Leipzig.svg`. Courses: the `.json` files beside them.

## Commands

Run with `node --no-warnings --experimental-ffi`.

| Command | Does |
|---|---|
| `tools/track-map.js Drift_Long_Beach` | checks the course, draws the map |
| `tools/track-build.js` | builds Long Beach into `build/tracks/` and `build/lists/tracklist.add.txt` |
| `tools/track-build.js Drift_Leipzig --out <folder>` | builds Leipzig somewhere else |
| `tools/test-track.js [--out <folder>]` | checks the build |

A Long Beach build is 538 MB, because it holds a copy of the 512 MB scene archive.

You can edit a course and build again while the mod is installed. The builder reads the stock `.trd` files from `extracted/BOOTFLOW`, so keep that folder.

## If it does not work: fewer moving parts

1. `tools/track-build.js --plain`: same new entry with the stock props and AI file. If this loads and the full build does not, the cones or the start position are at fault.
2. `tools/track-build.js --limits-off Dynamik_Strecke`: no new track. One loose file, the stock `.trd` with the two limit switches on. The skid pad and its 140 stock cones are already there. This changes a stock track's data. Uninstalling removes it.
3. Drive stock Dynamik_Strecke as it is.

Each build replaces what was in `build/tracks/`. Run `track-build.js` without options to get the full version back.

## In-game test, in this order

1. The track is in the list under Long Beach. Its name may show as blank or as a raw key.
2. It loads, and the road, buildings and pit lane look like stock.
3. Cones stand at the START gate and at turn 9, on the ground, and fall over when hit.
4. Cutting a corner and driving backwards give no warning or penalty.
5. Time trial starts on the straight before turn 9, about 45 m before the START gate.
   Use time trial or practice without AI cars: the stock AI line passes 1.4 to 2.5 m from the inner cones, so AI cars will probably hit them.
6. Stock Long Beach still loads and is unchanged.

## The courses

All props are placed from the drift line and measured on the venue's own collision mesh.

**Long Beach**, 686 m line: START, 150 m run-up, FLICK, turn 9 right (29 m radius), turn 10 left (48 m), turn 11 right hairpin (10 m), FINISH. Cones are 0.8 m high, 0.4 m wide and weigh 50 kg in the stock data, so expect a jolt when you hit one. The free road is at least 9.8 m wide across the drift line (measured from the mesh, cones and barriers counted). After the finish, follow the circuit round.

**Leipzig**, 1974 m line of a 2183 m lap: paddock sweep, long right, link road, half a lap of the skid pad (about 47 m radius), loop, tight right, 10 m hill, long left. Two posts 28 m apart in the middle of the pad are for donuts and figures of eight. The 36 safety pillows (800 to 1200 kg each) and the pad's old cone ring are removed. The road is narrow: the LINK gate leaves 4.8 m and the hill 5.3 to 6 m, so go through LINK nearly straight.

Edit a course in its `.json`. `line` is the drift line: points `[x, z]`, or stretches of the AI line. A group sits `gap` metres from that line, or `inset` metres in from the road edge. The build stops if a cone is off the paving, behind or within 0.35 m of a barrier, within 1.5 m of the line or within 0.6 m of another prop, or if the line comes within 3 m of a barrier.

## How a new track entry works

The game knows a track by the base name of **`ScenegraphFile`**, not by the `.trd` name (0x7F5FD0, 0x759EF0). A second `.trd` with the stock scene name is not a separate track. So the scene file and all per-track data need copies under the new name. The scene lists its meshes by full stock path, so meshes, materials and textures stay in the stock archive.

| Needs the new name | Path (`X` = new name) |
|---|---|
| Definition | `Tracks/X/X.trd`, list line `Tracks\X\@X.trd`. The game drops the `@` (0x75B8F7). |
| Scene | `Tracks/X/X.sgb64`, `X_lights.sgb64`, `X.enx`, `tracks.lod`, `trackproperties.bin` |
| Physics | `Tracks/X/Physics/X.csm`, `triggers.xml`, `dynamic_collisions.xml`, `object_properties.xml`, `pits.sim.mrdf`; `Tracks/X/Track_Cut/X.gcl` |
| Props | `Tracks/_Data/Dynamic/Physics/X.env.xml`, read by physics and by rendering |
| Other | `Tracks/_Data/` AIW, LiveTrack, Audio, Crowds, TrackLights; `Cameras/X.xml` |
| Start cameras | `animation/grid/camera/` and `animation/prerace/camera/`, each `X.bin` and `X_extra.bin`, from `HRDFPERSISTENT.bff`. All 154 stock tracks have all four. What happens without them was not traced |
| Menu pictures | `GUI/TrackLogos`, `TrackPhotos`, `TrackMaps`, `TrackMaps3D` |
| Archives | `Pakfiles/TRACKS/X_Physics.bff`, always opened by track name (0x994A40) |

**Path hash.** `trackproperties.bin`, `pits.sim.mrdf`, the LiveTrack `.mrdf` and the camera `.bin` files hold a hash of their own path at byte 8. It is right in every stock file checked, so the builder writes the new one (`restamp` in `tools/vdfm.js`).

`Track_Cut/X.gcl` is built but probably unused: the game takes the `.gcl` inside `X_Physics.bff` (`docs/loader-notes.md`), which is the stock one and fits.

Scene archives (0x98F760): the game looks for the track in `TRACKSHAREGROUP.GRP` and loads the archive plus its parents. If the name is not in there, it loads `X.bff` and the season file, for example `SUM_X.bff`. Stock Long Beach works that way, so plain copies are enough. Dynamik_Strecke also needs its parent `Porsche_Leipzig[Group].bff`, so its copy needs six new lines in the group file.

Left out: 3D grass (`Pakfiles/TRACKS/livegrass/X.bff`); stock tracks such as Sampala have none either. The HUD map is tied to stock names in `hud_maps.xml` inside `IGPHASEHUD.bff`, so expect no HUD map.

Force feedback: `ffb_specialize.rg` in `PHYSICSPERSISTENT.bff` lists some tracks, Long Beach among them, with 0.6 road noise. The new name is not in it, so it should get the default of 1.0 and a rougher wheel. The installer cannot add lines to that file.

**Next step for Leipzig**, pick one:
- Let the installer back up and replace `Pakfiles/TRACKS/TRACKSHAREGROUP.GRP`. The new file keeps all stock lines in place and adds 6.
- Use `tools/bff-pack.js` to merge `Dynamik_Strecke.bff` and `Porsche_Leipzig[Group].bff` into `Drift_Leipzig.bff`, and the same for the five seasons. This only adds files, but needs about 510 MB and an archive the game has not loaded before.

## Track limits

`.trd` has two switches no stock track uses: `Cut track disabled` and `Wrong way disabled`. The race manager copies both at the start (0x6B52D8, 0x6B52FD). With the first one set, three routines return at once (0x734E06, 0x7352B0, 0x737EE0). That they are the cut-track checks is an inference. The game's own track-limit setting in the menus is the safe alternative.

## Formats

- **`.env.xml`**: one block per prop: id, `model number`, 4x4 matrix (rows = right, up, forward, position). `elements` must equal the count. Cones have their origin at the base: the 140 stock Dynamik cones sit on the mesh with 0.000 m median error. 152 stock files, 15,833 props, up to 623 in one track.
- **`dynamic_collisions.xml`**: PhysX shape and mass for each model. Only listed models can be placed.
- **`object_properties.xml`**: damage scale and heavy-obstacle flag per model. May be empty.
- **`triggers.xml`**: boxes for start line, sectors and pit lane. `Material CRC` is the type.
- **`.csm`**: u32 330, then per mesh: size, PhysX 3 cooked mesh, surface index.
- **`.aiw`**: text. Grid, rolling start, teleport and pit spots, then waypoints about 5 m apart with position and road half-widths. It also has a leftover drift section: `clippingpoints=N` under `[Features]`, then `Index=` and `Pos=(x,y,z)` under `[CLIPPING POINTS]`. 20 of 154 stock files hold 1 to 3 points, and `driftversion` is 0 in all of them. What the game does with them was not traced, so our courses leave the section alone.
- **`.gcl`**: header, 100 m cells, triangles with a type (1 = road). Partly decoded, copied unchanged.
- **`.trd`**: declarations, then values. A new field needs both.
- **`TRACKSHAREGROUP.GRP`**: `BGRP`, version, name count, pair count, name lengths, names, pairs (archive, parent).

Seen from above, x to the right and z up the page is not mirrored.

## Venues looked at

Width = paving across the AI line in metres (10 % / middle / 90 %).

| Venue | Lap m | Width | Placed props |
|---|---|---|---|
| Dynamik_Strecke | 2181 | 6 / 8 / 53 | cones, safety pillows |
| Long_Beach | 3148 | 11.5 / 13 / 22 | large cones, red and green cones, pit markers |
| Sachsen_Teststrecke | 3835 | 12 / 12.5 / 18 | cones, tyre stacks, signs |
| Mojave_Sidewinder | 2690 | 15 / 16 / 18.5 | cones |
| Lydden_Hill_Circuit | 1437 | 9 / 13 / 25 | cones |
| Knockhill_Racing | 2007 | 8.5 / 11 / 16 | cones, signs, brake markers |
| California_Horse_Thief_Mile | 1613 | 9 / 9.5 / 11 | cones, safety pillows, brake markers |
| Glencairn_East | 510 | 8 / 8 / 11 | large cones, tyre stacks |

Only Dynamik_Strecke and Sachsen_Teststrecke in this table have a `DLC ID`. Of the rest, Long Beach had a real drift section and archives that can be copied without touching the group file. Physics data of eight venues is unpacked in `extracted/<venue>_Physics`.
