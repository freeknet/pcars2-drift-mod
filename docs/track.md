# Drift tracks

**Nothing here has been run in the game.** File formats and checks are proven against stock files. How the game loads and shows them is read from `pCARS2AVX.exe` only. Hex numbers are RVAs.

## What you get

| Shown as | Course | On | Number | Archives |
|---|---|---|---|---|
| **Drift Long Beach**, "Turns 9 to 11" | `Drift_Long_Beach`, 42 new cones | stock Long Beach, no `DLC ID` | 170 | byte copies of the stock ones, 514 MB |
| **Drift Leipzig**, "Skid Pad" | `Drift_Leipzig`, 98 new cones | stock Dynamik_Strecke: paddock, 120 m skid pad, hill. `DLC ID` porschepack, kept | 171 | new ones, packed by us, 501 MB |

Both are in `build/tracks/` (64 files, 1063 MB) and only add files. The installer's list gets one line for each.

Leipzig is the better place to practise: wide, a skid pad, long corners. Long Beach is the safer first test, because its archives are exact stock copies.

Maps: `tracks/Drift_Long_Beach.svg`, `tracks/Drift_Leipzig.svg`. Courses: the `.json` files beside them.

## Commands

Run with `node --no-warnings --experimental-ffi`.

| Command | Does |
|---|---|
| `tools/track-map.js Drift_Long_Beach` | checks the course, draws the map |
| `tools/track-build.js` | builds both tracks into `build/tracks/` and `build/lists/tracklist.add.txt`. About 1 to 2 minutes, most of it packing Leipzig |
| `tools/track-build.js Drift_Leipzig` | builds only that one and removes the other from `build/tracks/` |
| `tools/track-build.js --list Drift_Leipzig` | builds nothing. Both tracks stay built, only the named one is in the game's track list. Takes a second |
| `... --out <folder>` | the same somewhere else: under `_DriftMod/build` or outside the game folder. A build deletes files in `<folder>/tracks` that it does not make, so use a folder of its own |
| `tools/test-track.js [--out <folder>]` | checks a build of one or both tracks, about 15 seconds |

You can edit a course and build again while the mod is installed. The builder reads the stock `.trd` files from `extracted/BOOTFLOW`, so keep that folder. After an edit always run the builder: Leipzig's archives hold a second copy of the cone file, and the game takes that one first.

## If a track does not work: fewer moving parts

After each step, install again.

1. **One track alone:** `tools/track-build.js --list Drift_Long_Beach` (or `Drift_Leipzig`). The other one's files stay but the game never asks for them. Naming both brings both back.
2. **Leipzig works, Long Beach does not:** `tools/track-build.js --repack`. Long Beach then gets its archives made the way Leipzig's are. The likely cause would be the loose scene or physics files, which only Long Beach depends on.
3. **Long Beach works, Leipzig does not:** our own archives are the likely cause. Play Long Beach. There is no second recipe for Leipzig that leaves stock files alone.
4. **Neither works:** `tools/track-build.js --plain`. Same new entries with the stock props and AI file. If these load, the cones or the start position are at fault.
5. `tools/track-build.js --limits-off Dynamik_Strecke`: no new track. One loose file, the stock `.trd` with the two limit switches on. The skid pad and its 140 stock cones are already there. This changes a stock track's data. Uninstalling removes it.

Run `track-build.js` without options to get the full version back.

## In-game test, in this order

1. Track selection: "Drift Leipzig" and "Drift Long Beach" are there, under D, as two entries of their own. Note any underscore, blank or cut-off text, here, on the loading screen and in the race.
2. Long Beach loads, and the road, buildings and pit lane look like stock. Then the same for Leipzig: look for white or missing trees, cones and buildings, because its shared textures come from our own archive.
3. Leipzig in one other season (autumn or winter), because each season is a separate archive.
4. Cones stand at the START gates, on the ground, and fall over when hit. Long Beach: hitting one should be a light tap, not a jolt.
5. Cutting a corner and driving backwards give no warning or penalty.
6. Time trial starts on the run-up: Long Beach about 45 m before the START gate, Leipzig about 40 m. This is reckoned from the first grid place; if the game counts from the start line instead, it is about 40 and 20 m.
   Use time trial or practice without AI cars. The stock AI line passes 1.4 to 2.3 m from Long Beach's inner cones and 0.4 to 2.2 m from Leipzig's, so AI cars will probably hit them.
7. Stock Long Beach and stock Dynamik_Strecke still load and are unchanged.
8. Save a car setup on a drift track, restart the game and load it. This shows whether the game keeps the new tracks apart.

## The courses

All props are placed from the drift line and measured on the venue's own collision mesh.

**Long Beach**, 686 m line: START, 150 m run-up, FLICK, turn 9 right (29 m radius), turn 10 left (48 m), turn 11 right hairpin (10 m), FINISH. The cones are 0.8 m high and 0.4 m wide in the collision data. They weigh 50 kg in stock and 10 kg here, see below. The free road is never narrower than about 9 m across the drift line (at the hairpin; measured from the mesh, cones and barriers counted). After the finish, follow the circuit round.

**Leipzig**, 1974 m line of a 2183 m lap: paddock sweep, long right, link road, half a lap of the skid pad (about 47 m radius), loop, tight right, 10 m hill, long left. Two posts 28 m apart in the middle of the pad are for donuts and figures of eight. The 36 safety pillows (800 to 1200 kg each) and the pad's old cone ring are removed. At the tight right, a stock row of 12 cones crossed the junction 2.6 m from the drift line and left 6.2 m of an 18 m wide road. It is replaced by a row farther out (OZ3B), which leaves 10 m. The LINK gate stands in the wide junction and leaves 8 m, the cones of OZ3, OZ4 and the finish stand on the grass, and the inner cones of the hill leave about 8 m. What is left is the road itself: about 440 m of the line are only 6.5 to 7 m wide, and no cone narrows them. (`track-map.js` measures in 0.25 m steps and says 6.0 for the same place.) The nearest barrier is 3.2 m from the drift line.

Edit a course in its `.json`. `line` is the drift line: points `[x, z]`, or stretches of the AI line. A group sits `gap` metres from that line, `inset` metres in from the road edge, or `verge` metres outside it on the grass. The build stops if a cone is off the paving (or, with `verge`, not on grass), behind or within 0.35 m of a barrier, within 1.5 m of the line or within 0.6 m of another prop, if props leave less than 7.5 m of a road that is wider, or if the line comes within 3 m of a barrier.

**Cone weight.** `coneMass` in a course sets the weight of the cone models it adds, in the track's own `dynamic_collisions.xml`. The game hands the number to its physics as it is (0x133A450). Long Beach uses 10 kg instead of 50. Stock objects go down to 5 kg (Oulton Park poles), so 10 is inside the stock range. No stock cone is lighter than 20 kg, which is what Leipzig's cones weigh; those are left alone.

## How a new track entry works

The game knows a track by the base name of **`ScenegraphFile`**, not by the `.trd` name (0x7F5FD0, 0x759EF0). A second `.trd` with the stock scene name is not a separate track. So the scene file and all per-track data need copies under the new name. The scene lists its meshes by full stock path, so meshes, materials and textures stay in the stock archive.

| Needs the new name | Path (`X` = new name) |
|---|---|
| Definition | `Tracks/X/X.trd`, list line `Tracks\X\@X.trd`. The game drops the `@` (0x75B8F7) |
| Scene | `Tracks/X/X.sgb64`, `X_lights.sgb64`, `X.enx`, `tracks.lod`, `trackproperties.bin` |
| Physics | `Tracks/X/Physics/X.csm`, `triggers.xml`, `dynamic_collisions.xml`, `object_properties.xml`, `pits.sim.mrdf`; `Tracks/X/Track_Cut/X.gcl` |
| Props | `Tracks/_Data/Dynamic/Physics/X.env.xml`, read by physics and by rendering |
| Other | `Tracks/_Data/` AIW, LiveTrack, Audio, Crowds, TrackLights; `Cameras/X.xml` |
| Start cameras | `animation/grid/camera/` and `animation/prerace/camera/`, each `X.bin` and `X_extra.bin`, from `HRDFPERSISTENT.bff`. All 154 stock tracks have all four. What happens without them was not traced |
| Menu pictures | `GUI/TrackLogos`, `TrackPhotos`, `TrackMaps`, `TrackMaps3D` |
| Archives | `Pakfiles/TRACKS/X_Physics.bff`, always opened by track name (0x994A40) |

**Path hash.** `trackproperties.bin`, `pits.sim.mrdf`, the LiveTrack `.mrdf` and the camera `.bin` files hold a hash of their own path at byte 8. It is right in every stock file checked, so the builder writes the new one (`restamp` in `tools/vdfm.js`).

The loose `Track_Cut/X.gcl` is probably unused: the game takes the `.gcl` inside `X_Physics.bff` (`docs/loader-notes.md`), which has the stock content and fits.

The scene and physics files are looked up in memory first (what the track's archives brought in), then opened as normal files, archives before disk (0x6061A0, 0xFAF820, 0x489870). So they work loose, by the code.

### Archives

For the scene the game looks for the track in `TRACKSHAREGROUP.GRP` (0x98F760) and loads its archives plus their parents. If the name is not in there, it loads `X.bff` and the season file, for example `SUM_X.bff`, and nothing else. Stock Long Beach works that way. `X_Physics.bff` is always opened by name. So a new track needs seven archives and no change to the group file.

- **Long Beach**: byte copies of the stock seven. The files under the new name lie loose beside them.
- **Leipzig**: its donor shares `Porsche_Leipzig[Group].bff` with two other tracks, so `tools/track-build.js` packs the parts into new archives:

| New archive | Made of | Files | MB |
|---|---|---|---|
| `Drift_Leipzig.bff` | `Porsche_Leipzig[Group]` + `Dynamik_Strecke` | 1899 | 312 |
| `SPR_`, `SUM_`, `AUT_`, `WIN_`, `SNO_Drift_Leipzig.bff` | the season's own two | 239 to 256 each | 34, 34, 37, 31, 49 |
| `Drift_Leipzig_Physics.bff` | `Dynamik_Strecke_Physics` | 10 | 3.4 |

- **Order**: shared part first. The game puts the season archive into its queue, then the plain one, each followed by its parent (0x98F760, 0xA9AF30), and reads the queue from the back (0x991290). So stock reads shared, own, season shared, season own. Ours are read in the same order.
- **Runs** (files read in one go) are kept as in stock, one part after the other. Files outside the runs go to the end, as in stock.
- **Duplicates**: the parts share no path, in any season. If they ever did, the build would stop.
- **Own files**: the 16 files that carry the donor's name (scene, lights, props, AI line, collision mesh and so on) are swapped for ours under the new name, as in a stock track's archive. The same files also lie loose.
- **Limits**: 1899 files and 1581 runs are below the largest stock track archive (4662 and 3763).

Left out: 3D grass (`Pakfiles/TRACKS/livegrass/X.bff`). The game checks that this one exists (0x992706), and 13 listed stock tracks have none. The HUD map is tied to stock names in `hud_maps.xml` inside `IGPHASEHUD.bff`, so expect no HUD map. `build/patch/` has an optional extra file for that, see `docs/menu-assets.md`.

Force feedback: `ffb_specialize.rg` gives some tracks, Long Beach among them, 0.6 road noise instead of 1.0. `build/lists/ffb_specialize.add.txt` adds our Long Beach. Leipzig's donor is not in the file, so Leipzig needs no line. Details are in `docs/menu-assets.md`.

## Names and numbers

**Text on screen.** The game looks each text up in its text files and shows it **exactly as written** if there is no entry (0x641BF0, 0x7F6720). No stock entry exists for our names, so an underscore would show. That is why these fields have spaces:

| `.trd` field | Where the code uses it | Drift tracks |
|---|---|---|
| `TrackName` | track selection, second list (the layouts of a place, or all tracks), and its details panel, championship and career screens, race display ("Track Name") (0x1C2070, 0x3D3960, 0x1177C0, 0x141B50) | Drift Long Beach, Drift Leipzig |
| `ShortTrackName` | championship rounds (0x1CA940) | same |
| `Track_Location` | track selection, first list: one entry for each different text, sorted by it (0x1C2AB0). Ours differ from stock, so each drift track is an entry of its own. Also leaderboard screen, online game browser with one entry per location, and what telemetry programs get (0x283780, 0x2BF820, 0x16E5F0) | same |
| `Track_Variation` | details panel, leaderboard screen, telemetry programs | Turns 9 to 11, Skid Pad |
| `Track Description` | details panel, never translated (0x3D3960) | one line |
| `Location`, `Country` | country text and flag | stock |
| `Track Group` | photo, play-time statistics | stock |

- All of this is read from the code. Which text really appears where is test 1.
- No lookup or path that was found uses the fields with spaces: tracks are found by `ScenegraphFile`, pictures by `ScenegraphFile` and `Track Group`. `Name`, `ScenegraphFile`, the folder and all file names keep their underscores.
- `Track_Location` must not start with `PhotoScene` (0x98F7F5). Telemetry programs get at most 63 letters.
- Stock tracks have no space in these fields, but their translated texts do, and those take the same way to the screen.

**Track number** (`XLASTID`). One routine turns every number above 214 into 213 (0x633851), so 215 is out. The 161 stock `.trd` files, 7 of them not in the list, use 157 different numbers up to 213. Free are 37 to 39, 45, 95, 106, 129, 160, 162 to 180, 182 to 210 and 214. The drift tracks use **170** and **171**, which lie between numbers stock tracks use. No other archive and no loose file holds a `.trd`.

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
- **`TRACKSHAREGROUP.GRP`**: `BGRP`, version, name count, pair count, name lengths, names, pairs (archive, parent). Only read here.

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
