# How the game gets a car or track on screen

This page comes from reading `pCARS2AVX.exe` and comparing stock archives. Since then the game has confirmed the main points (27 December 2026, `docs/game-results.md`):

| Confirmed in the game | By |
|---|---|
| Loose lists, loose physics files and loose files under new names are used | every car and track |
| Recipe A1: copied archives with small new names | seven cars |
| Recipe B1: own `.vhf` without `.bml`, own meshes and textures loose | F40, RX-7 |
| Recipe C1: new track key on copied archives | Long Beach, Silverstone, Lot, Yard |

Not tried in the game: what happens when an archive is missing, loose `.bmt` materials, and all other recipes. The labels below are from before the test.

- **[code]** read in the exe. Hex numbers are RVAs (image base 0x140000000).
- **[data]** counted over stock files.
- **[guess]** likely, not shown.
- Confidence: **high** = read or counted twice, by separate scripts. **medium** = read twice, but it depends on code around it that was only partly followed. **low** = read once or inferred. A heading's tag covers its section unless a line says otherwise.

A second, independent check corrected three things: a missing main or cockpit archive is **not** shown to be harmless (the code points to endless loading), `LIVERY` in `_kt.txt` loads nothing, and the menu preview does not open the livery archive.

## Short answers

| Question | Answer | Confidence |
|---|---|---|
| Which archives does a car open? | `Pakfiles/Vehicles/<crd>.bff`, `<crd>_cockpit.bff`, `<crd>_Livery.bff`. The code also knows `_GUI`, `_kit0n` and `_KC0n`, but no listed stock car has any. `<crd>` is the **file name of the `.crd`**, never `Name`, render model or folder | high [code + data] |
| What if they do not exist? | Livery: harmless. **Main or cockpit: loading most likely never ends.** Always ship both | livery high, others medium [code, needs a test] |
| Can `.bmt` load loose? | Nothing in the code prevents it, and the game ships four loose `.bmt` files that are in none of the 2,575 archives we can read. The AMS2 warning very likely does not apply | medium [code + data, needs a test] |
| Can one car's archive serve another car? | Only if it is **registered**. Livery archives are. Main and cockpit archives are not | high [code] |
| Do new archives need a `.toc` entry? | No | high for livery archives, medium in general [code] |
| What identifies a track? | The base name of `ScenegraphFile` in the `.trd`. Two tracks with the same one are the same track to the game | high [code + data] |

## The search order [code, high]

There are two kinds of archive.

- **Registered**: the game keeps its table and searches it for any request, whichever car or track asks (list at 0x25264D0).
- **Streamed**: read whole into memory for one car or track and dropped later. Main, cockpit and track archives are of this kind.

A request for an asset (0xC301E0) looks in this order [code]:

1. what is in memory already,
2. registered archives: an entry marked as patch wins, otherwise the **last** registered archive that has the file (0xC28020),
3. the disk, relative to the game folder.

Lists and other plain files use a second route, where the **first** registered archive wins (0xC29320), then the disk.

Meshes, textures, materials and `.vhf.bml` all go through 0xC301E0 (callers 0x14D79F0, 0x1441BD0, 0x1441F80, 0x1415DA0, 0xCD5D50).

**Consequence:** a loose file never beats a stock file of the same path that is in memory or in a registered archive. New names always work better than replacing.

## Registration order [code, high unless noted]

- Archives join the end of the list as start-up reaches them (0xC2AEE0). The order is in code. The `.toc` files do not set it.
- `.toc` files only hold ready-made tables for stock archives (DirPaks, DirPaksCert, GuiPaks, VehicleLiveries). `VehicleLiveries.toc` names all 234 stock livery archives and is read right after the walk below (0x73EEE0). An archive without an entry is registered from its own header.
- 0x73EBC0, called from 0x3B4160, walks the car list at start and registers `<crd>_Livery.bff` for every car without a DLC index, in `vehiclelist.lst` order. A missing file is skipped (0xC26EB0 checks the disk first). So **a clone's livery archive is picked up without a `.toc` entry**, and every such donor's livery archive can always be read.
- Patches: `Pakfiles/0015` to `0000` with `patch.bff` (0x3B2A50), and `pakfiles/%04d/vehicles/<archive>` and `.../tracks/<archive>` next to an archive being loaded (0x999B80, 0x990A40). The last two depend on a patch count set at start (medium). Not needed for our recipes.

## Cars

### From list to archive [code, high]

1. `Vehicles/vehiclelist.lst` is read line by line (0x73FBD0). `@` is dropped, `/` becomes `\`. A `.crd` that fails to load is skipped.
   There is no fixed limit: `properties/vehiclelist.bin` and `tracklist.bin` in `HRDFPERSISTENT.bff` hold a start size of 128 and a step of 32, and stock already has 234 cars and 154 tracks.
2. The `.crd` base name becomes the car's id and archive name, and its folder becomes the car folder (0x63AD60, 0x646720). Every car needs a unique `.crd` file name.
3. On loading, the vehicle phase (0x9963B0) streams `<crd>.bff` or `<crd>_cockpit.bff`. Entries are handled by extension (0x997AC0).
4. The main archive holds a small text file, `<car>_kt.txt`. The game only looks for the words `LIVERY` and `KIT0n` in it (0x996F10).
   - `LIVERY` only sets a flag (0x997045). Nothing that reads the flag was found, and nothing loads the livery archive here. It is used because it was registered at start. The path written in the text is not used.
   - `KIT0n` makes the game stream `<crd>_kit0n.bff` **without checking that it exists**. All 192 stock files compared say only `LIVERY`, so a copied one is safe. Do not write `KIT0n` into one.
5. The menu preview (0x6227D0, 0x623000) opens `<crd>.bff`, plus `_GUI` and `_KIT0n` if they exist. The name with `_livery` is only used to look for a patch (medium).

### Exact paths [code, high unless noted]

`<F>` = folder of the `.crd`.

| File | Path asked for | Name comes from |
|---|---|---|
| Render model | `<F>\<x>_ULTRA.vhf` first for the player's car at top detail, then `<F>\<x>.vhf` (0x8C1910) | `Vehicle Render Model` |
| | For each, **`<path>.bml` is tried first**. The readable `.vhf` is used only if no `.bml` is found anywhere (0xCD5D50) | |
| Cockpit | `<F>\<x>.vhf`, same `.bml` rule (0x92BB20, medium) | the `.bin` in `Cockpit properties` |
| Mesh | the full path in the `.vhf`, such as `vehicles\Ferrari_F40\X.meb`. Any folder works (medium) | `.vhf` |
| Material | the path in the mesh, **always changed to `.bmt`** (0x1413BF0): memory, registered archives, disk. Only if none is found, the same path as `.mtx` (0x1416180) | mesh or `.rcf` |
| Texture | full path in the material | material |
| Liveries | `<F>\<x>.rcf` or `<x>_hr.rcf` (0x806360). Stock ones are also in `vehiclespersistent.bff`, which is where the menu probably gets them (low) | `Vehicle Properties` |
| Animation | `<F>\Anims\<crd>_Chassis.BAS`, `<crd>_Cockpit.BAS` and `VehicleAnims.bab` (0x93D890). If missing: a warning, no animated parts. 7 of 192 stock cars have no `_Chassis.BAS` | `.crd` file name (medium: in stock it always equals `Name` too) |
| Sound links | `<F>\<x>.csdbin` (0xACF290) | not settled. In all 192 cars the `.crd` name, `Name` and `Vehicle Properties` are equal. Keep it so and it does not matter |
| Collision | `vehicles\physics\collision\<x>.xml` (low) | physics model |

Parts whose names contain WHEEL, TIRE, DISC or CALIPER go through a separate swap step with fixed naming rules (0x8B8F30). **Do not use those words in kit part names.**

### Missing archive [code, medium]

**Main and cockpit archive: expect endless loading.** The chain:

1. The vehicle phase clears "last batch arrived" (byte +0x9A0), queues the read and returns 5, "waiting" (0x9963B0). A missing file is not noticed yet.
2. The queue thread (0xC6BEC0) fails to open the file (0xC2D5F0) and reports the error (0xC21710, 0xC6FCE0, 0xC6EF10).
3. The report runs the phase's cleanup (0x999310, 0x995D90). It does not set +0x9A0 or change the phase's state.
4. Every tick the phase answers 5 again while +0x9A0 is 0 (0x998060). The only place found that sets it to 1 is the arrival of a last batch (0x998E30), which never comes.
5. The phase driver (0xB5C100) starts no further phase and does not finish while one phase answers 5. It has no time limit.

The return value 7 at 0x996EC2 is only for an empty name or a read that cannot be queued, not for a missing file. What could still be wrong: something outside these functions may step in. Only the game can tell.

- **Track, season and track physics archives** use the same kind of phase, with its own "last batch" byte (0x990240, 0x990500). Same expectation, slightly less certain. The game checks that a file exists where stock files are missing (group table, `_GUI`), and all 29 stock tracks without that check have every file.
- **Livery archive:** harmless. It is only registered, and registration skips missing files (high).

### Loose `.bmt` [code + data, medium]

- The material loader asks for `.bmt` through the normal route, disk included. No check for "came from an archive" was found.
- `Render/Materials/` in the game folder has `bh_cwall_impact01`, `projectivedecal`, `projectivedecal_batch` and `projectivedecal_batch_axisaligned` as loose `.bmt`, same `BLMY` format. None of the 2,575 readable archives holds them (one script archive cannot be read). What asks for them was not found.
- `.mtx` is a real fallback, but only when no usable `.bmt` of that path exists anywhere (0x1415DA0, high).

### What stock does [data, high]

The file lists of the 192 listed cars without `DLC ID` were compared.

- Each of the 234 listed cars has its own three archives, also when two cars share a folder. Each archive is complete. Shared meshes are simply stored twice.
- 13 folders hold more than one listed car, for example `audi_r18_2016`, `ferrari_488_challenge`, `ligier_jsp2`.
- `.csdbin`, `.rcf`, `_hr.rcf` and `_kt.txt` carry the car name in 192 of 192. The `.vhf` carries the render model name in 192 of 192. In 5 cars that name is a sibling's.
- **Closest model for a clone:** `Ferrari_488_Challenge_APAC.bff` lists the same files as `Ferrari_488_Challenge.bff` except for the four small files above. It keeps the sibling's `.vhf`. The `_chassis.bas` of all three siblings is in each of their archives.

## Tracks

### From list to archive [code, high unless noted]

1. `Tracks/_Data/tracklist.lst` is read like the car list and entries go to the end (0x75B710, 0x75C0F0).
2. The track key is the base name of `ScenegraphFile` (0x7F5FD0). Every lookup compares with it and takes the **first** match (0x759EF0). A second `.trd` with the stock `ScenegraphFile` would therefore open the stock entry. In all 161 stock `.trd` files key, file name and folder are equal. `Name` differs in 9.
3. Scene archives (0x98F760), for the season archive first and then the plain one:
   - **Name is in `Pakfiles/TRACKS/TRACKSHAREGROUP.GRP`** (990 names, 774 pairs): that archive plus its `[Group]` parent. Each is skipped if the file does not exist (0xA9AF30). 121 of the 990 names (111 tracks or seasons, 10 groups) have no file, so this is normal.
   - **Name is not in it:** `<SEASON>_<key>.bff` and `<key>.bff`, added **without** an existence check, so a missing one probably stops loading (see "Missing archive"). All 29 listed stock tracks of this kind have all five season files (`SPR_ SUM_ AUT_ WIN_ SNO_`).
4. `<key>_Physics.bff` (0x994A40). It also holds two shared files, `dynamic.obj.bml` and `fx.obj.bml`. All 154 stock physics archives have both, and a `.gcl` [data, high].
5. `InstTexturePakFilename` and `Crowd Pak Filename` name two more archives (low). Keep the donor's values.

### Which name each track file needs [code, medium]

In all 161 stock tracks key, file name and folder are equal. Keep that in a new track and a wrong entry in this table does no harm.

| Uses the key | Uses the folder of the `.trd` |
|---|---|
| `tracks\<key>\tracks.lod`, `tracks\<key>\hud_map.meb` | `<key>.sgb64` and `<key>_lights.sgb64` (0x6061A0), `<track properties>.bin`, from `Track Properties File` (0x7F1160) |
| `Tracks\_Data\`: `TrackLights`, `AnimatedSigns`, `PitGarages`, `Audio`, `Crowds`, `AIW`, `DynamicTerrain`, `LiveTrack`, `Dynamic\Physics\<key>.env.xml` | physics folder: `triggers.xml`, `dynamic_collisions.xml`, `object_properties.xml`, `<key>.csm` (0xFAC780) |
| `Cameras/<key>.xml` | |

- Another part (0xABF5D0) asks for `tracks/<key>/<key>.sgb`. The two stock archives looked at for this, Long Beach, hold only `.sgb64`.
- Meshes, materials and textures are listed by full path and stay under the donor's folder.
- **`AIW Override`** in the `.trd` (offset 0x280) names the AI file to use instead of the key (0xFAC780). Medium: the use of a second name was seen, the step that copies it there was not. No stock track sets it.
- **`.gcl` (track limits) is not asked for by name.** The game takes every `.gcl` entry it finds in `<key>_Physics.bff` (0x994EA0). A loose renamed copy is not read (high). To change or drop it, rebuild that archive. In a plain copy the donor's `.gcl` is used, which fits.
- If a track is not found the game logs `Couldn't find track details for "%s".`

## Recipes, best first

A1, B1 and C1 work in the game, the others are untested. Confidence is for the packaging only and was given before the test.

All need the two lists and the physics files to load loose, which they do, or from a patch archive.

### (a) Clone with stock looks and new physics

**A1. Copied archives, small new names. Recommended. Confidence: medium to high.**
- `.crd` with a new file name in the **donor's folder**, and a line in `vehiclelist.lst`. `Name` = `Vehicle Properties` = `.crd` name. New `Vehicle Physics Model`. `Vehicle Render Model`, `Cockpit properties`, `Driver Character` and `DLC ID` stay as they are.
- `<clone>.bff`, `<clone>_cockpit.bff`, `<clone>_Livery.bff` = byte copies of the donor's.
- Loose, in the car folder: `<clone>.csdbin`, `.rcf`, `_hr.rcf`, `anims\<clone>_chassis.bas`, `anims\<clone>_cockpit.bas`, plus the menu, setup and physics files from `docs/car-cloning.md`.
- Why first: it is the 488 APAC layout. Stock meshes and materials stay in archives, and it needs neither a missing archive nor loose `.bmt` to work.
- Never leave out `<clone>.bff` or `<clone>_cockpit.bff`.
- **This is what `tools/build-cars.js` makes by default** for a car without a kit. Details: `docs/car-cloning.md`.
- Open: the label inside the copies is still the donor's. The community bootfiles rely on the same thing (BOOTSPLASH renamed to BOOTFLOW), so it should be accepted.

**A2. The same, with renamed render model and cockpit. Fallback for A1. Confidence: medium.** No tool makes this variant any more (it was the old `--archives` option). More new names, so a little more can go wrong, but no new kind of risk.

**A3. No archives, everything loose. Do not use. Confidence that it loads: low.** `tools/build-cars.js --loose` makes it, as an experiment only. By the code the missing main archive makes loading hang, before loose `.bmt` files are even tried.

**A4. Everything loose plus two small archives. Confidence: low to medium [guess].** If the full copies are unwanted, pack a small `<clone>.bff` and `<clone>_cockpit.bff` with `tools/bff-pack.js --stream`, each with a few of the clone's own files. The read then ends normally and the rest is searched on disk. Size is no problem in itself: stock `SNO_long_beach.bff` is 20 KB with six files. Still needs loose `.bmt` to work.

### (b) Clone with extra meshes

Start from A1 or A2, then:

- Set `Vehicle Render Model` to a new name, `<clone>.vhf`, and add the parts to the readable `.vhf` with full paths.
- **Ship no `<clone>.vhf.bml`, or build one that has the new parts too.** With an old `.bml` present the edited `.vhf` is ignored and the kit never shows. `tools/build-cars.js` ships none for a car with a kit.
- Parts are our own `.meb` files with plain positions. Stock meshes stay untouched and are named by their old path.

**B1. `.vhf`, meshes, `.bmt` and textures loose. Recommended for the first try, confidence medium**, because a change is one file copy. It is also the test for loose `.bmt`. The normal build of a car with a kit.

**B2. Kit inside our own `<clone>_Livery.bff`. Fallback, confidence medium.** Pack the new `.vhf`, meshes, materials and textures with `tools/bff-pack.js --stream`, without the donor's livery files (those are read from the donor's own livery archive). The game registers this archive at start, so it can serve any request. No loose material is needed and the big donor copies stay unchanged. Use this if B1 shows the parts white or not at all: `tools/build-cars.js --packed`, or `"packed": true` in the `kit` part of the spec. Only for donors without `DLC ID`.

**B3. Confidence medium. Rebuild `<clone>.bff`** from the donor's files plus the kit, with `--stream`. Most like stock, but it is a large archive of our own making.

**B4. Confidence low. Loose `.mtx` instead of `.bmt`**, under names no `.bmt` has. Only if loose `.bmt` fails and packing is not wanted.

### (c) Track variant

**C1. New key on a donor that is not in the group table. Recommended. Confidence: medium.**
- New `.trd` in its own folder with `ScenegraphFile` = `<new>.sgx`, and a line in `tracklist.lst`.
- `<new>.bff`, all five season files and `<new>_Physics.bff` = byte copies of the donor's. Do not leave one out: a missing file probably stops loading.
- Every file from the table above, loose, under the new key and folder.
- This is what `tools/track-build.js` makes for Long Beach, Silverstone and the Lot, and `tools/map-build.js` for the Yard. The game loads all four. Its loose `.gcl` is harmless and unused.
- Donors of this kind without `DLC ID`: autodromo_algarve, azure_circuit, badenring_historic, bannochbrae1, bathurst, belgian_forest_circuit, belgian_forest_historic, belgian_forest_karting_circuit, bologna, chesterfield, fuji, hell_rallycross, heusden, jin_ding, le_mans_kart_int, loheac, long_beach, monterey, moravia, northampton_classic, oulton_park (3), sampala, sugo, wildcrest, wisconsin_raceway.

**C2. Donor with a `[Group]` parent (most tracks with several layouts): merge, leave the group table alone. Fallback, confidence medium, not used now.** `docs/track.md` says where the code for it is. Pack `<new>.bff` from `<donor>.bff` plus `<venue>[Group].bff`, and each season file from the season's own two archives, with `--stream`. The new name is not in the table, so the game takes these six files. Only adds files.

**C3. Same donor, changed `TRACKSHAREGROUP.GRP`. Confidence: low to medium.** Smaller, but it replaces a stock file, which the installer refuses. The table is read as a plain file, so a copy inside `Pakfiles/00nn/patch.bff` should win over the one on disk [guess].

**C4. No new track. Confidence: high that it loads.** Change data of the stock track, for example its loose `.trd` with the limit switches. Least new, but the stock track changes with it.

## Tests that settle the open points

Tests 1 and 5 passed, and so did test 4 apart from the loose `.bmt`. The others are only needed if somebody wants a car or track with fewer archives. Do them in this order. Each one changes a single thing.

1. **A1 with the donor's physics.** The car is in the list, shows in the menu preview, loads and drives. Proves new list line, archive by `.crd` name, renamed copy accepted.
2. **Same car, `<clone>_Livery.bff` taken away.** Expected to load. Liveries still right? Then the donor's livery archive serves the clone.
3. **Same car, `<clone>.bff` taken away.** Expected: loading never ends. Be ready to close the game with the Task Manager. If it does load, recipe A3 is worth a try. Skip this test if A1 works and nobody needs loose-only cars.
4. **B1 with one plain box** and one loose `.bmt`. Box missing: check for a leftover `.vhf.bml`. Box white: go to B2.
5. **C1 plain** (`tools/track-build.js --plain`). The track is in the list as its own entry and loads.
6. Optional: C1 without one season file. Expected: loading never ends in that season.

## Not settled

- Whether a missing main archive really hangs in the game. The code says so, nothing was run.
- What the menu preview does without the main archive. Not followed to the end.
- What asks for the four loose `.bmt` files.
- Which `.crd` field names the `.csdbin` and the `.BAS` files. Stock data cannot tell, because the fields are always equal.
- Whether the count for per-car patch folders is set without a stock patch folder.
