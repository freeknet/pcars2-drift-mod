# Drift tracks

All three tracks on this page are listed, load, start on the road and can be driven in the game (27 December, `docs/game-results.md`). Not seen there yet: the hairpin and FINISH of Long Beach, and a timed lap and a restart with knocked cones on Drift Lot. A map made from nothing, Drift Yard, has its own page: `docs/own-map.md`. File formats and checks are proven against stock files. How the game loads and shows them is read from `pCARS2AVX.exe`. Hex numbers are RVAs.

## What you get

**For testing a car, take Drift Lot** or Drift Yard. The lot is open and flat, with cones, and the car starts on it. It runs at about 143 frames per second.

| Shown as | Course | On | Number | Archives |
|---|---|---|---|---|
| **Drift Lot**, "Open lot" | `Drift_Lot`, 71 new cones | stock Jin_Ding (Zhuhai), no `DLC ID` | 172 | byte copies of the stock ones, 215 MB |
| **Drift Long Beach**, "Turns 9 to 11" | `Drift_Long_Beach`, 42 new cones | stock Long Beach, no `DLC ID` | 170 | byte copies of the stock ones, 514 MB |
| **Drift Silverstone**, "Becketts" | `Drift_Silverstone`, 53 new cones | stock Northampton_Classic (Silverstone Classic), no `DLC ID` | 171 | byte copies of the stock ones, 397 MB |

All three are in `build/tracks/` (104 files, 1191 MB) and only add files. The installer's list gets one line for each.

Of the two courses, Silverstone is the better place to practise: wide, flat, no barrier within 13 m, and two posts for donuts. Long Beach is a street course between walls.

Maps: `tracks/Drift_Lot.svg`, `tracks/Drift_Long_Beach.svg`, `tracks/Drift_Silverstone.svg`. Courses: the `.json` files beside them.

**Why there is no Drift Leipzig any more.** It was made from Dynamik_Strecke, which belongs to an add-on (`DLC ID` porschepack). The clone kept that mark, as every clone must, and the game did not list it: it only offers tracks of an add-on that the add-on's own list names. That list and the marks stay as they are. So a donor must have no `DLC ID`.

## Drift Lot

The asphalt behind the main grandstand of Zhuhai. 107 x 91 m are free of everything, about 150 x 92 m if you count the corners beside the parked trucks. Slope 0.10 %, bumps up to 12 cm, normal grip everywhere. The nearest barrier is 20 m away.

| Exercise | On the map | What to do |
|---|---|---|
| Handbrake turn | START, TURN, 90, 180 | The car stands 60 m before the green gate. Pull the handbrake at the gate and turn left round the post. Leave by the gate marked 90 or 180 |
| Long corner | SWEEP in, SWEEP out | Go straight on at the gate. Left, 180 degrees, 32 m radius, 9 m wide between the cones |
| Donuts | DONUT, 12 m, 18 m | One cone with a green ring at 12 m and a red ring at 18 m. Stay between the rings |
| Figure of eight | EIGHT 1, EIGHT 2 | Two posts 34 m apart, with room for circles of up to 16 m round each |
| Slalom | SLALOM | Seven cones, 18 m apart |

- **The grandstand and the trucks are pictures without collision.** The car drives into them, as the game showed. The row of cones marked EDGE shows where the grandstand begins. About 12 m behind the grandstand stands a solid wall of the stock track. The F40 hit it twice after sliding off the lot (`docs/game-results.md`). The violet areas on the map are such places.
- Cones weigh 10 kg and fall over. A restart should put them back (test 10).
- **Own lap.** The lap and the three timing lines are not the stock ones but lie on the lot: 338 m, start line at the START gate. So timing and restarts stay on the lot, and so should the Enter key, which puts the car back on the nearest piece of the lap. The AI file is written anew in the shape of the smallest stock track (Knockhill_Tri_Oval, 359 m). The game loads it.
- Cut-track and wrong-way checks are off, as on the other two.
- The cameras beside the track and the short film before a race are still those of the circuit.

**If the lot does not load**, build and install one of these, in this order:

1. `tools/track-build.js --stock-lap`: same cones and start places, stock lap and timing lines. The other two tracks work this way. Five of the 33 start places are then farther from the lap than on any stock track, but not the first one.
2. `tools/track-build.js --plain`: also the stock cones and start places.

**Changing the lot.** `tracks/Drift_Lot.json` has axes of its own (`frame`): the first number of a point runs along the grandstand, the second away from it, in metres. `arc` and `row` place many cones at once. `lap` holds the places of the two sector lines as parts of the lap. `seen` and `rings` are only drawn on the map.

### How the lot was found

All 145 listed tracks without a `DLC ID` were searched: the largest rectangle of paving in the collision mesh with no barrier in it and less than 3 % slope. Then the scene file told what is drawn inside. Seven tracks on ice or without paving have nothing.

| Track | Free area m | Slope % | Own archives | Verdict |
|---|---|---|---|---|
| anhalt_c_circuit | 178 x 163 | 1.02 | no | the largest, but on paint that counts as off the track |
| **jin_ding**, behind the grandstand | 109 x 152 | 0.14 | **yes** | **taken**. 107 x 91 without the grandstand |
| jin_ding, behind the pits | 114 x 208 | 0.13 | **yes** | car ports and two buildings inside, without collision |
| badenring_gp | 190 x 90 | 0.49 | no | |
| red_bull_ring_national | 169 x 81 | 0.26 | no | tents inside |
| emirates_raceway_club | 194 x 61 | 0.10 | no | |
| dirtfish_boneyard_course | 74 x 148 | 0.00 | no | nothing inside, perfectly flat |
| derby_gp | 68 x 135 | 0.65 | no | tents and buildings inside |
| daytona_circuit | 145 x 63 | 1.10 | no | |
| eifelwald_muellenbach | 99 x 92 | 1.25 | no | trucks inside |

"Own archives" decides: a track that shares archives cannot be copied by our builder (see "Archives" below). After jin_ding the next one that stands alone is Silverstone Classic, with 62 x 112 m.

## Commands

Run with `node --no-warnings --experimental-ffi`.

| Command | Does |
|---|---|
| `tools/track-map.js Drift_Long_Beach` | checks the course, draws the map |
| `tools/track-build.js` | builds all tracks into `build/tracks/` and `build/lists/tracklist.add.txt`. A few seconds, more if the archives are copied for the first time |
| `tools/track-build.js Drift_Silverstone` | builds only that one and removes the others from `build/tracks/` |
| `tools/track-build.js --list Drift_Silverstone` | builds nothing. All tracks stay built, only the named one is in the game's track list. Takes a second |
| `... --out <folder>` | the same somewhere else: under `_DriftMod/build` or outside the game folder. A build deletes files in `<folder>/tracks` that it does not make, so use a folder of its own |
| `tools/test-track.js [--out <folder>]` | checks a build of one or more tracks, about 10 seconds |

After a change of a course also run `tools/menu-assets.js tracks`: the menu pictures show the line. You can edit a course and build again while the mod is installed. The builder reads the stock `.trd` files from `extracted/BOOTFLOW`, so keep that folder.

## If a track does not work: fewer moving parts

After each step, install again.

1. **One track alone:** `tools/track-build.js --list Drift_Long_Beach` (or `Drift_Silverstone`, `Drift_Lot`). The files of the others stay but the game never asks for them. Naming all three brings all back.
2. **None works:** `tools/track-build.js --plain`. Same new entries with the stock props and AI file. If these load, the cones or the start places are at fault.
3. `tools/track-build.js --limits-off Dynamik_Strecke`: no new track. One loose file, the stock `.trd` with the two limit switches on. A round area of 120 m and 140 stock cones are already there. This changes a stock track's data. Uninstalling removes it.

Run `track-build.js` without options to get the full version back.

## In-game test, in this order

For a new course, or after a change. Points 1 to 3 are done for all three tracks, 5 for Silverstone.

1. Track selection: "Drift Long Beach", "Drift Lot" and "Drift Silverstone" are there, under D, as three entries of their own. Note any underscore, blank or cut-off text, here, on the loading screen and in the race.
2. All load, and the road, buildings and trees look like stock.
3. "Private Testing": the car stands on the road, 50 m before the START gate (60 m on the lot), and faces it. It should not be in the pits, and the game should not drive it. Note where a restart and "return to pits" put it.
4. Silverstone in one other season (autumn or winter), because each season is a separate archive.
5. Cones stand at the START gates, on the ground, and fall over when hit, with a light tap, not a jolt.
6. Cutting a corner and driving backwards give no warning or penalty.
7. Practise without AI cars. The stock AI line passes 1.4 to 2.3 m from Long Beach's inner cones and 2.0 m from Silverstone's outer cones (OZ2), so AI cars will probably hit them.
8. Stock Long Beach, stock Silverstone Classic and stock Zhuhai still load and are unchanged.
9. Save a car setup on a drift track, restart the game and load it. This shows whether the game keeps the new tracks apart.
10. Drift Lot: is the ground asphalt all over, does nothing stand between the cones that is not on the map, and do the cones stand on the ground? Drive the lap once: does the clock start at the green gate and give a time after one round? Then restart: the car must be back on its place, with all cones up.

## The courses

All props are placed from the drift line and measured on the venue's own collision mesh.

**Long Beach**, 686 m line: START, 150 m run-up, FLICK, turn 9 right (29 m radius), turn 10 left (48 m), turn 11 right hairpin (10 m), FINISH. The cones are 0.8 m high and 0.4 m wide in the collision data. They weigh 50 kg in stock and 10 kg here, see below. The free road is never narrower than about 9 m across the drift line (at the hairpin; measured from the mesh, cones and barriers counted). After the finish, follow the circuit round.

**Silverstone**, 647 m line on the old airfield at Becketts, clockwise: START, 130 m run-up on a 15 m wide road, FLICK, a long right that starts fast (about R 130) along the outer edge of the road and tightens to R 43 on the pad, 245 degrees in all, change of direction, left round the end of the grass (R 41, 75 degrees), FINISH back on the road. For the next run turn round in the old runway on the left, 40 m wide, some 30 m after the FINISH gate. The line comes back up the same road it went down, so this is a course for one car at a time.

- Four outer zones, four inner clipping points, 53 cones in all. Two posts 28 m apart inside the big right are for donuts and figures of eight. They are at least 27 m from the line.
- The pad is about 107 m across and flat (2 m of fall over the whole line). Cones never leave less than 8.5 m, the nearest barrier is 13 m away.
- Its surface is LOWGRIPROADS: grip 0.96 where ROADS has 1.00 and grass 0.6 to 0.7 (`terrainpool.mrdf`). That is a 4 % loss, hardly more than nothing.
- The line crosses the painted kerb inside Becketts once, at the start of OZ2. It is 3 to 4 cm high.
- 92 stock props are removed: 14 corner markers on the inner edge of the road and the five rows of catch fence right behind OZ1.

**Start places.** Without pit spots in the AI file the game puts the car on the first start place in "Private Testing" (seen on stock Anhalt_C_Circuit). With them it starts in the pits and is driven out, on Long Beach 1.9 km before the first cones. Time trial cannot be chosen in this copy. So `start` in a course, in metres, does two things in the AI file: it takes the pits out as stock tracks without pits have it, and it moves all start places. The first is on the drift line that far before the START gate and faces along it. The others stand behind it in two rows, on paving, at least 2 m from barriers and clear of props.

Edit a course in its `.json`. `line` is the drift line: points `[x, z]`, or stretches of the AI line. A group sits `gap` metres from that line, `inset` metres in from the road edge, or `verge` metres outside it on the grass. The build stops if a cone is off the paving (or, with `verge`, not on grass), behind or within 0.35 m of a barrier, within 1.5 m of the line or within 0.6 m of another prop, if props leave less than 7.5 m of a road that is wider, or if the line comes within 3 m of a barrier.

**Cone weight.** `coneMass` in a course sets the weight of the cone models it adds, in the track's own `dynamic_collisions.xml`. The game hands the number to its physics as it is (0x133A450). All three use 10 kg instead of 50. Stock objects go down to 5 kg (Oulton Park poles), so 10 is inside the stock range. No stock cone is lighter than 20 kg. A stock cone of the same model on that track becomes lighter too.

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

All three donors stand alone like that, so the seven archives are byte copies of the stock ones, and the files under the new name lie loose beside them. The game takes Long Beach this way (27 December). Most other tracks share a `[Group]` archive with their other layouts. The new name would miss that part, so the builder refuses such a donor. Packing both parts into new archives was done for Drift Leipzig and is in the repo's history (e647fb9, `merge` in `tools/track-build.js`), but the game never got to load the result.

Left out: 3D grass (`Pakfiles/TRACKS/livegrass/X.bff`). The game checks that this one exists (0x992706), and 13 listed stock tracks have none. The HUD map is tied to stock names in `hud_maps.xml` inside `IGPHASEHUD.bff`, so expect no HUD map. `build/patch/` has an optional extra file for that, see `docs/menu-assets.md`.

Force feedback: `ffb_specialize.rg` gives some tracks, Long Beach among them, 0.6 road noise instead of 1.0. `build/lists/ffb_specialize.add.txt` adds our Long Beach. Northampton_Classic and Jin_Ding are not in the file, so Silverstone and the lot need no line. Details are in `docs/menu-assets.md`.

## Names and numbers

**Text on screen.** The game looks each text up in its text files and shows it **exactly as written** if there is no entry (0x641BF0, 0x7F6720). No stock entry exists for our names, so an underscore would show. That is why these fields have spaces:

| `.trd` field | Where the code uses it | Drift tracks |
|---|---|---|
| `TrackName` | track selection, second list (the layouts of a place, or all tracks), and its details panel, championship and career screens, race display ("Track Name") (0x1C2070, 0x3D3960, 0x1177C0, 0x141B50) | Drift Long Beach, Drift Silverstone, Drift Lot |
| `ShortTrackName` | championship rounds (0x1CA940) | same |
| `Track_Location` | track selection, first list: one entry for each different text, sorted by it (0x1C2AB0). Ours differ from stock, so each drift track is an entry of its own. Also leaderboard screen, online game browser with one entry per location, and what telemetry programs get (0x283780, 0x2BF820, 0x16E5F0) | same |
| `Track_Variation` | details panel, leaderboard screen, telemetry programs | Turns 9 to 11, Becketts, Open lot |
| `Track Description` | details panel, never translated (0x3D3960) | one line |
| `Location`, `Country` | country text and flag | stock |
| `Track Group` | photo, play-time statistics | stock |

- All of this is read from the code. Which text really appears where is test 1.
- No lookup or path that was found uses the fields with spaces: tracks are found by `ScenegraphFile`, pictures by `ScenegraphFile` and `Track Group`. `Name`, `ScenegraphFile`, the folder and all file names keep their underscores.
- `Track_Location` must not start with `PhotoScene` (0x98F7F5). Telemetry programs get at most 63 letters.
- Stock tracks have no space in these fields, but their translated texts do, and those take the same way to the screen.

**Track number** (`XLASTID`). One routine turns every number above 214 into 213 (0x633851), so 215 is out. The 161 stock `.trd` files, 7 of them not in the list, use 157 different numbers up to 213. Free are 37 to 39, 45, 95, 106, 129, 160, 162 to 180, 182 to 210 and 214. The drift tracks use **170** to **172**, and the map Drift Yard uses **173**. They lie between numbers stock tracks use. No other archive and no loose file holds a `.trd`.

## Track limits

`.trd` has two switches no stock track uses: `Cut track disabled` and `Wrong way disabled`. The race manager copies both at the start (0x6B52D8, 0x6B52FD). With the first one set, three routines return at once (0x734E06, 0x7352B0, 0x737EE0). That they are the cut-track checks is an inference. The game's own track-limit setting in the menus is the safe alternative.

## Formats

- **`.env.xml`**: one block per prop: id, `model number`, 4x4 matrix (rows = right, up, forward, position). `elements` must equal the count. Cones have their origin at the base: the 140 stock Dynamik cones sit on the mesh with 0.000 m median error. 152 stock files, 15,833 props, up to 623 in one track.
- **`dynamic_collisions.xml`**: PhysX shape and mass for each model. Only listed models can be placed.
- **`object_properties.xml`**: damage scale and heavy-obstacle flag per model. May be empty.
- **`triggers.xml`**: boxes for start line, sectors and pit lane. `Material CRC` is the type: start 4110219313, sectors 2964580884 and 2964580887. `Length` runs across the track, `Width` along it. A box stands where the lap distance in the AI file is 0 or the sector length.
- **`.csm`**: u32 330, then per mesh: size, PhysX 3 cooked mesh, surface index.
- **`.aiw`**: text. Grid, rolling start, teleport and pit spots, then waypoints about 5 m apart with position and road half-widths. `wp_branchID` is 0 for the lap, 1 for the pit lane, 2 + i for start place i, 106 + j for pit spot j, 999 for extra lines. `WP_PTRS` = previous, next, branch that leaves here, own branch. Bit 2 of `trackstate` = there is a pit lane. A start place is 5 cm above the ground, `Ori` = pitch, heading, roll in radians, forward = (-sin h, -cos h) in x/z. Its waypoint lies 5 cm higher and must be within 0.1 m of it, or the game works all of them out anew (0xECE020). A car takes its pit spot if there is one, otherwise its start place (0x10043F0). It also has a leftover drift section: `clippingpoints=N` under `[Features]`, then `Index=` and `Pos=(x,y,z)` under `[CLIPPING POINTS]`. 20 of 154 stock files hold 1 to 3 points, and `driftversion` is 0 in all of them. What the game does with them was not traced, so our courses leave the section alone.
- **`.sgb64`** (scene): names, and for each object its position, rotation, size and a box around it. Only read, to find out what is drawn on a lot. Meshes stay untouched.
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
