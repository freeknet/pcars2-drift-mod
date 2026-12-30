# Menu entries and images for new cars and tracks

What the menus and the race display show for a car or track, which file feeds it, and `tools/menu-assets.js`, which makes the images.

**In the game** (27 December 2026) all nine cars show their name, picture, logo and liveries, and all four tracks are in the list and load. The rest of this page was worked out without the game. Every claim has a label:

| Label | Meaning |
|---|---|
| [data] | Counted over all stock files, or read in the built files. Solid |
| [code] | Read in `pCARS2AVX.exe` (addresses are RVAs). Solid for what the code does, not for what you see on screen |
| [ran] | Our own tool was run and gave this result |
| [guess] | Likely, not shown |
| [game] | Seen in the game |
| [test n] | Open. Test n at the end settles it |

How the game searches archives and loose files is in `docs/loader-notes.md`.

## The short version

- A new car needs its own `.crd`, its own `.rcf` livery list and one picture per livery. Maker and class logos exist already. [data]
- A new track needs its own `.trd`, a logo and a tilted map, both named after the `ScenegraphFile` in the `.trd`. The photo comes from the `Track Group` and can be borrowed. [code]
- `Drift` is a stock class. A car joins it through one field in its `.crd`; no member list has to be edited. [code]
- No text database has to be edited: a name without an entry is shown as it is written. [code]
- `build/menu/` holds 156 images for the thirteen cars and four tracks, and the installer picks them up. [ran]
- New tracks have no map on screen while driving. `build/patch/` fixes that with one extra file. It is optional and not part of the main install. [code, test 4]
- One command makes the car pictures use a render of the new body: save it as `cars/<id>/menu.png` and run the tool. [ran]

## The tool

```
node --no-warnings --experimental-ffi tools/menu-assets.js          build everything, about half a minute
node --no-warnings --experimental-ffi tools/menu-assets.js tracks   only the track pictures and build/patch, a few seconds
node --no-warnings --experimental-ffi tools/menu-assets.js cars     only the car pictures
node --no-warnings --experimental-ffi tools/menu-assets.js check    is everything there, up to date with the tracks and renders, and nothing extra? About 20 seconds
```

- **Run `tracks` again after every change to `tracks/*.json`.** The line and cones come from the same code as the track build.
- Reads `cars/*.json` and `tracks/*.json`. If `build/cars` holds the new car's `.rcf`, its livery numbers are used, otherwise the donor's.
- Writes `build/menu/cars/GUI/...`, `build/menu/tracks/GUI/...`, PNG copies in `build/menu/preview/`, and `build/patch/`. A run replaces those folders and nothing else. It draws all pictures first, so a bad render stops it before the old ones are removed. [ran]
- `--root <folder>` works on another folder with `cars/`, `tracks/` and `build/` in it.
- Run it again after adding, renaming or removing a car or track. `check` reports pictures that belong to nobody, because the installer would copy them.

| Image | What it makes |
|---|---|
| Car pictures | The supplied render if there is one, otherwise the donor's picture, which shows the donor's body and **not** a new kit or wide wheels. Both get a small DRIFT badge |
| Track logo | Drawn: the drift course on a dark disc |
| Track maps | Drawn from the AI line of the stock track: the full lap in grey, the drift course in colour. A lap that is longer north to south is given a quarter turn, so it fills the picture |
| Track photo | Only for a new `Track Group`: the donor's photo with warmer colours |
| Maker, class and HUD logo | Only if the game has none for that name: the name on a dark plate. Not needed for the present cars |

### A render instead of the donor's picture

| Where | Used for |
|---|---|
| `cars/<id>/menu_<livery number>.png` | that livery only, wins over the others |
| `"menu": { "image": "<path from _DriftMod>" }` in the car file | all liveries |
| `cars/<id>/menu.png` | all liveries |

- PNG with 8 bits per channel, RGB or RGBA, not interlaced. Any size; about 2,000 pixels wide is plenty.
- **Transparent background:** used as it is.
- **Plain background:** the car is cut out. The background may shade smoothly from side to side and top to bottom, as `tools/render.js` draws it. No ground, no shadow, and free space on all sides. Gaps such as the one under a rear wing are cleared too.
- The car is scaled to the box of the car in the donor's picture, on the same ground line, so it stands like the stock ones. Use the same view: from the front left, nose pointing left.
- A picture without a car, a car cut off at any side, a missing or damaged file, or a wrong PNG kind stops the run with a message. [ran] On a transparent picture a cut-off car is not noticed.
- A small picture is enlarged without a warning and looks blurred. [ran: 200 pixels wide]
- `MENU_VIEW` in `kit/f40/standin.js` is the matching camera. `node kit/f40/build-kit.js --menu` uses it, opened up to `fov: 23` for version 3 of the kit, and writes `cars/Drift_F40/menu.png`. [ran]
- **The six F40 liveries** from `kit/f40/livery/` have their own renders, `preview/menu_<number>.png` with the numbers 1, 2, 3, 51, 52 and 53. Copies of them lie in `cars/Drift_F40/`, where the tool finds them. Tried in a scratch folder: 7 F40 pictures, the six with their own render and 99, the custom livery, with `menu.png`. The stock liveries are no longer in this car's list. [ran]

Other optional keys in a spec: `"menu": { "accent": [r, g, b], "tint": [r, g, b], "strength": 0.5 }`. `accent` colours the badge, logo and map. `tint` recolours the donor's picture and does nothing to a render. `tools/build-cars.js` accepts the `menu` key and ignores it. [code of the tool]

## Text

Text comes from 11 `text/*.tdb` files in `BOOTFLOW.bff`, in 14 languages. [data] The game looks up `<group>_<name>`, with spaces and `_ ( ) / - . , ' &` taken out of the name. **Without an entry it uses the name exactly as written in the `.crd` or `.trd`.** [code, 0x641BF0]

| Shown | Field | Text group [code] |
|---|---|---|
| Car name, short name | `Vehicle Name`, `ShortVehicleName` | `Game_VehicleNames` |
| Maker, model, group, shape | `VehicleManufacturer`, `VehicleModel`, `Vehicle Group`, `Vehicle Shape` | `VehicleDetails` |
| Class | `Vehicle Class` | `Game_CarClasses`, has `Drift` [data] |
| Track name, location, layout | `TrackName`, `ShortTrackName`, `Location`, `Track_Location`, `Track_Variation` | `General_TrackDetails` |
| Livery names | the car's `.rcf` | `Game_VehicleLiveryNames`, holds only "Custom Livery" [data] |

- **Cars:** 218 of the 234 stock cars have no entry for their name, so raw names are the normal case. [data] The 8 new names have none either and are shorter than the longest stock name (41 letters). [data]
- **Tracks:** our track files use names with spaces, such as "Drift Long Beach" and "Drift Yard". They have no entry, so expect them exactly like that. [code, test 2]
- 52 stock tracks have a `ShortTrackName` with an underscore and no entry, such as `Azure_Coast_S1` or `Brands_GP`. **The stock game therefore already shows how such names look, wherever the short name is used.** [data, test 2]
- The text lookup allows spaces [code], but no stock track has one in any of these fields [data], so other uses of the name are untested. Oulton Park has spaces only in the `Name` field. If a screen shows our names wrongly, go back to underscores in `tracks/*.json`.
- The names that link files together (`Name`, `ScenegraphFile`, folder and file names) keep their underscores.

## Cars

`<Car>` is the **file name of the `.crd`** without the ending, not the `Name` field. [code, 0x63AD60 and 0x646720] In all 234 stock cars and the 8 new ones both are the same. [data] Keep it so.

| Item | File | Stock archive | If missing |
|---|---|---|---|
| Car list | a line in `vehicles/vehiclelist.lst` | BOOTFLOW | The car does not exist for the game [guess] |
| Livery list | `<folder of the .crd>/<Vehicle Properties>.rcf` | Vehicles/vehiclespersistent | The car stays in the list with no liveries, and its picture becomes `VehicleImages/.dds`, which does not exist [code, 0x63B849, 0x63F690]. What you see is open |
| Picture per livery | `GUI/VehicleImages/VehicleImages_<Car>/<Car>_livery_<n>.dds`, n = number in the `.rcf` | GUIVEHICLEIMAGES | No check and no substitute where the path is made [code, 0x642B20]. What is drawn: [test 1] |
| Maker logo | `GUI/manufacturerlogos/<VehicleManufacturer>.dds` | GUIMANUFACTURERLOGOS | Same [code]. All stock makers have one [data] |
| Class logo | `GUI/VehicleClassLogos/<class>.dds` | guiloadingtextures | Same [code]. All 61 classes have one, Drift too [data] |
| Class logo in the race display | `GUI/VehicleClassLogosHUD/<class>.dds` | loose files | `all.dds` is used [code, 0x643AF0]. All 61 classes have one [data] |
| Setup presets | `<folder>/<Vehicle Properties>.cgp` | HRDFPERSISTENT | Default values and a log line, no stop [code, 0x5977C0]. `tools/build-cars.js` makes one per car [data] |

- **Setup names:** the preset names are in the `.cgp`. [guess: all 234 files hold names that the text group `Game_TuningSetups` translates] Only the two stock Drift cars have "Drift" and "Racing". A clone keeps its donor's names, mostly "Loose" and "Stable", even if the values are drift values. [data]
- `properties/setupengineer/vehicles/` has files for two cars only (Acura NSX, VW Polo RX), so a new car needs none. [data]
- Every stock car also has a `_hr.rcf`. [data]
- Spaces are taken out of names in paths. [code] Upper and lower case do not matter. [data: stock mixes them]
- **One listed stock picture is missing:** Ford Capri Group 5, livery 72 "Turbolio Racing #82". The other 4,358 are there. [data] This is a free way to see what the game does (test 1).
- Livery 99, "Custom Livery", is in every stock list. [data]
- **The game remembers a livery by its number,** not by its place in the list or its name. It looks for the number in the names of the `.rcf` (0x63EE30). If it is not there, it takes the last entry (0x1E0E91, 0x642BBF), which is 99. So a car that loses a livery shows the plain custom one to a player who had chosen it. Give a new livery the old number to avoid that. [code]
- `XLASTID` is different for every stock car, up to 234. The 8 new cars use free numbers. [data]
- No stock file exists for `IconManufacturerLogos/` and `ManufacturerLogo_big/`, which the exe can also ask for. [data] The sheets `GUI/tracklogos.bspr` and `GUI/manufacturerlogos.bspr` lack many stock tracks and makers, so new ones cannot depend on them. [guess]

### Class "Drift"

- Stock members: Ford Mustang RTR Spec-5D and Mazda MX-5 Radbul. `Vehicle Group` is `Drift`, `Grid Grouping` is 10. The 8 new cars match. [data]
- At start the game goes through all listed cars, adds each new `Vehicle Class` to the class list, sorts it and adds "All". [code, 0x73BFB0] So the class filter should show Drift with ten cars: two stock ones and our eight. [test 3]
- These files (in HRDFPERSISTENT) name classes or cars, and none contains the class Drift [data]:

| File | Meaning for us [guess] |
|---|---|
| `properties/motorsportpresets.bin` | No ready-made drift event. Pick class and track by hand |
| `championships/*.bin` | Not in the career |
| `properties/racingrules/vehicleclassrules.bin` | Default rules apply |

- The exe compares with the word "Drift" in three more places. None needs a change:
  - 0x63E690: is the car's class Drift? Used once, in a general criteria check (0x9D9370). The new cars pass it like the stock ones. [code]
  - 0x75A730 and 0x7F8C40: about **tracks**. They look for "Drift" in the track's `Event Types`. [code] Nothing that calls them was found, so they are probably unused. [guess] Keep the donor's `Event Types` (`!RallyCross`, "everything but rallycross").

## Tracks

`<Track>` is the `ScenegraphFile` without the ending. [code, 0x7F5FD0] In stock it equals the folder and the `.trd` name. [data] Keep it so.

| Item | File | Stock archive | Stock tracks that have it [data] | If missing |
|---|---|---|---|---|
| Track list | a line in `Tracks/_data/tracklist.lst` | BOOTFLOW | all 154 | The track does not exist for the game [guess] |
| Logo | `GUI/tracklogos/<Track>.dds` | GUITRACKLOGOS | 154 | No check where the path is made [code, 0x755BC0]. Effect open |
| Tilted map | `GUI/trackmaps3d/<Track>.dds` | GUITRACKMAPS | 154 | Same [code, 0x755C30] |
| Photo | `GUI/trackphotos/<Track Group>.dds` | GUITRACKPHOTOS | 154 | Same [code, 0x755CA0] |
| Flat map | `GUI/trackmaps/<Track>.dds` | GUITRACKMAPS | 150 | Probably nothing: nothing in the exe uses this folder name [code], and 4 stock tracks have no such map [data] |
| Map in the race display | a `<Map name="<Track>">` entry in `GUI/HUD/hud_maps.xml` and its picture | IGPHASEHUD, Dir/GUI | 154 | No map during the race [code, 0xA03900]. See the next section |

- The four without a flat map: Besos_Rx, Dynamik_Strecke, Fiorano, Short_ueber_Laguna. [data]
- Photos are found by `Track Group`. Drift Long Beach, Drift Silverstone and Drift Lot keep the donor's group, so `GUI/TrackPhotos/Drift_Long_Beach.dds` (8 MB) in `build/tracks` is not needed. [code] Drift Yard has a group and a photo of its own, made by `tools/map-build.js`.
- For photos the game drops only the **first** space of the group name. [code, 0x755CA0] Use groups with at most one space, or underscores as stock does. The tool follows the same rule.
- `XLASTID` is **not** unique in stock: 159 and 181 are each used by two listed tracks. Listed tracks go up to 181, unlisted ones up to 213. The new tracks use 170 to 173, which are free. [data]
- Way points in an `.aiw` are not always stored in driving order. Following the second number of `PTRS` gives steps under 25 m on all 154 tracks. In file order 122 tracks are fine too, but Long Beach jumps 769 m. [data]
- The drawn maps are not mirrored: `hud_maps.xml` gives world positions for its map corners, and all 153 entries that could be compared have the same handedness as ours. [data] The tilted map of Long Beach lies like the stock one (seen side by side). Stock flat maps are often turned further, Long Beach by 45 degrees; ours are not.

## Map in the race display

### How it works

1. When a session starts, the game reads `GUI/HUD/hud_maps.xml` and takes the first entry whose name equals the track key, upper or lower case. [code, 0xA03900] No field in the `.trd` can point to another entry.
2. The entry names a picture and four pairs of world and picture positions:
   ```
   <Map name="long_beach" texture="Maps\map_long_beach.dds" TMIconScale="0.6">
       <Coord realx="62.512" realz="731.369" mapx="0" mapy="0" />
   ```
   The picture is `gui\maps\map_long_beach.dds` in `Pakfiles/Dir/GUI.bff`. [data] `TMIconScale` is not used by this version of the exe: the word is not in it. [code]
3. Pictures are DXT5 without mip levels, transparent outside the road. 147 are 1024 x 1024 and 10 are 2048 x 2048. [data]
4. The list sets how much is shown: 180 m on each side of the car, up to 300 m at speed. Nine rallycross entries have a setting of their own, our donors do not. [data] The map turns with the car. [code] So the course is drawn in real road scale, not as a thin line.

**The maths** [code, 0xA07CC0]: a plain turn, scale and shift. World x points right and world z **up** the picture, so z has the opposite sign of the picture's y.

- Scale in pixels per metre = distance between the first two points in the picture / the same distance in the world. Only the first two `Coord` lines count for this.
- With `a` the first `Coord`, `dx = x - a.realx` and `dy = a.realz - z`:
  `mapx = a.mapx + kx * dx - ky * dy`, `mapy = a.mapy + kx * dy + ky * dx`. `kx` and `ky` follow from the first two lines.
- The game averages this over all pairs of the four lines. For consistent entries the short form gives the same place within 0.01 pixel. [ran]

**Checked against stock** [ran]:

| Check | Result |
|---|---|
| Entry for each of the 154 listed tracks, with a picture | all there |
| Third and fourth `Coord` worked out from the first two | within 0.5 m on all 154. 15 stock entries write decimals with a comma (`-870,419`); a reader that stops at the comma is up to 2.2 m off on 11 of them. Ours use points |
| The track's own AI line, moved into the picture | on 140 of 154 tracks every point is on painted ground, the lowest is 93% (Azure Coast stage 3). "Painted" means an alpha over 60 of 255. Some stock pictures are paler: with a limit of 110 only 126 are complete and the lowest is 68% (Emirates Raceway GP) |
| Long Beach and Northampton Classic, our donors | every point |
| The same with a wrong map | the middle track drops to 56% (25 m east), 55% (25 m north), 20% (mirrored) and 8% (quarter turn), so the check does notice |

### What we add

Entries `drift_long_beach`, `drift_silverstone` and `drift_lot` with the four `Coord` lines of the donor, and copies of the donor's pictures with the course drawn on them: amber line 6 m wide, green dot at the start, red dot at the finish, white dots for cones. All of the line lies on the painted road. [ran] Previews: `build/patch/preview/`. Drift Yard has no entry, because its donor's map would be wrong for it.

### How it is delivered

| Way | Verdict |
|---|---|
| Loose `GUI/HUD/hud_maps.xml` | **Does not work.** `IGPHASEHUD.bff` is read into memory first, and files in memory win [code, 0x98E0C0, 0x4037B0]. The archive is also registered at start, and registered archives come before the disk [code, 0x3B5CD0] |
| **`Pakfiles/0000/patch.bff`** with the list and the three pictures | **Plan A.** Adds one file and changes none. While reading `IGPHASEHUD.bff` the game checks each file against the patched ones and takes ours instead [code, 0xC70B30, 0xC71281] |
| A rebuilt `IGPHASEHUD.bff` | Plan B. Replaces **two** stock files: the archive and `TOCFiles/DirPaks.toc`, see below. All files except the list have the stock content and place [ran] |

- **Why plan B needs the second file:** `TOCFiles/DirPaks.toc` holds a byte copy of the header and file table of ten archives, `IGPHASEHUD.bff` among them. [data] At start the game registers those archives from the copy, not from the archive. [code, 0x3B5CD0, 0xC71F10, 0xC23A40] Our archive is not encrypted and the stock one is, so with the stock copy its files would be decrypted wrongly. The tool puts our table into a copy of `DirPaks.toc`, and `check` compares the two. [ran]
- The same holds for every archive named in the four `TOCFiles/*.toc`. `BOOTFLOW.bff` and `PHYSICSPERSISTENT.bff`, which the installer changes, are in none of them. [data] Plan A is not affected.
- Both plans are in `build/patch/` with install and undo steps in its `README.md`. The installer does not touch that folder.
- Stock entries stay word for word the same, and the list keeps its stock length (some leading spaces are dropped to make room). [ran]
- With a patch in place the game also looks for per-car and per-track patches in `Pakfiles/0000`. Missing ones are skipped. [code, 0x999B80, 0x990A40]
- `build/tests/patch-test` uses the same folder. Only one `patch.bff` fits into each numbered folder.
- If `tracks/<Track>/hud_map.meb` exists, the game loads it as an old kind of 3D map. Only 5 Azure Coast tracks have one, and it needs the entry too. [code, data]

## Steering feel: road noise

`vehicles/physics/ffb/ffb_specialize.rg` has a record for 43 scanned tracks: 41 with a road noise of 0.6, Indianapolis Oval with 0.0 and its road course with 0.2. All others get 1.0, a rougher wheel. [data] The name in the record is compared with the track key, not with `Name`: all 43 match a key, only 39 match a `Name`. [data] Case does not matter, and a track without a record gets `track_default`. [code, 0x10953A0]

- Long Beach is listed, so `Drift_Long_Beach` should be too. The record is in `build/lists/ffb_specialize.add.txt`.
- Northampton_Classic is not listed, so `Drift_Silverstone` gets no record. It then feels like its donor.

`tools/install.js` adds the record before `END`, at stage "all" only. With our file the result is the stock text plus this one record. [ran] That the wheel feels smoother is open. [test 7]

## Image formats

Header and size of every image made here equal the most common stock kind. All 140 car pictures have the same header and length as their donor's. [ran]

| Image | Pixels | Format | Mip levels | Bytes |
|---|---|---|---|---|
| Car picture | 1024 x 320 | DXT5 | 11 | 437,200 |
| Track logo | 256 x 256 | BGRA, 32 bit | none | 262,272 |
| Flat map | 1024 x 512 | DXT5 | none | 524,416 |
| Tilted map | 1024 x 512 | BGRA | 3 | 2,752,640 |
| Track photo | 1920 x 1080 | BGRA | none | 8,294,528 |
| Maker logo | 200 x 200 | BGRA | none | 160,128 |
| Class logo | 192 x 192 | BGRA | none | 147,584 |
| HUD class logo | 42 x 21 | BGRA | none | 3,656 |

Stock is not strict. One listed car picture is 512 x 128 without mip levels (Ford Mustang GT 2015, livery 68), class logos are 192, 200 or 256 wide, and some flat maps are 2048 x 1024. [data] The tool keeps the donor's car picture format. [ran]

## Which route each file needs

| Route | Files |
|---|---|
| Loose file, new name | All images above, the `.crd`, `.trd`, `.rcf` and `.cgp`. No stock archive holds these names [data] |
| Changed stock file, by boot-file swap | `vehiclelist.lst`, `tracklist.lst`, `driveline.rg`, `ffb_specialize.rg` |
| Changed stock file, by patch archive | `hud_maps.xml` and the three race display pictures (optional) |
| Not needed | Text databases, class lists, logos for Drift, presets |

- `GUI/` already has 1,190 loose stock files (flags, posters, HUD class logos). [data] The loader also looks on disk after its archives. [code, `docs/loader-notes.md`] The car pictures are found loose. [game]
- If that ever fails, put them into the car's own `Pakfiles/Vehicles/<Car>_Livery.bff`, written with `tools/bff-pack.js`. The game registers that archive at start for cars without a DLC index, and a registered archive serves any request. [code, 0x73EBC0; not tried] The name `<Car>_GUI.bff` also appears in the exe, but it is not registered and no stock car has one, so it is the weaker choice.

## Install

`tools/build-cars.js` and `tools/track-build.js` already copy the donor's images unchanged, so nothing is missing without `build/menu`. The images here replace those copies, so that a drift car or track can be told apart from its donor. [data]

`tools/install.js` reads `build/menu/cars` and `build/menu/tracks` and lets them win. A dry run of stage "all" on 26 December (22:12) listed 135 car and 6 track pictures, four merged lists and no clash. Now there are 142 and 9. `build/patch/` is not part of it: copy that by hand. [ran]

## Tests in the game

| # | Do | Settles |
|---|---|---|
| 1 | **Stock game:** Ford Capri Group 5, look at livery "Turbolio Racing #82" | What a missing car picture looks like, and whether it is harmless |
| 2 | With the mod: look at the drift tracks in track selection, on the loading screen and in the results. Compare with Azure Coast stage 1 and Brands Hatch GP, which have underscores in their files | Whether names with spaces show correctly everywhere |
| 3 | With the mod: vehicle selection, filter by class Drift, step through all liveries of one car | Loose car pictures (DRIFT badge visible), livery list, class membership (ten cars expected). The pictures and liveries are settled [game], the number in the filter is not. For the F40: the picture shows the kit and sits like the stock ones |
| 4 | With the mod: select Drift Long Beach, open its details, then drive. Close the game, add plan A from `build/patch/README.md` and drive it again, then one stock track | Loose logo and tilted map, borrowed photo. No map at first, then a map with the course and the car on the road. The stock track still has its map |
| 5 | With the mod: compare the car name on the selection page, loading screen and results | Raw names everywhere, nothing cut off |
| 6 | With the mod: open the tuning page of one car | Which preset names appear |
| 7 | With the mod: drive Drift Long Beach, then stock Long Beach, with the same car | The wheel shakes equally little on both. If ours is rougher, the road noise record is not used |
