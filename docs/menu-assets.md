# Menu entries and images for new cars and tracks

What the menus show for a car or track, which file feeds it, and `tools/menu-assets.js`, which makes the images.

**The game has not been run.** Every claim has a label:

| Label | Meaning |
|---|---|
| [data] | Counted over all stock files, or read in the built files. Solid |
| [code] | Read in `pCARS2AVX.exe` (addresses are RVAs). Solid for what the code does, not for what you see on screen |
| [ran] | Our own tool was run and gave this result |
| [guess] | Likely, not shown |
| [test n] | Open. Test n at the end settles it |

How the game searches archives and loose files is in `docs/loader-notes.md`.

## The short version

- A new car needs its own `.crd`, its own `.rcf` livery list and one picture per livery. Maker and class logos exist already. [data]
- A new track needs its own `.trd`, a logo and a tilted map, both named after the `ScenegraphFile` in the `.trd`. The photo comes from the `Track Group` and can be borrowed. [code]
- `Drift` is a stock class. A car joins it through one field in its `.crd`; no member list has to be edited. [code]
- No text database has to be edited: a name without an entry is shown as it is written. [code]
- `build/menu/` holds 141 images for the 7 cars and 2 tracks, and the installer picks them up. [ran]

## The tool

```
node --no-warnings --experimental-ffi tools/menu-assets.js          build all images
node --no-warnings --experimental-ffi tools/menu-assets.js check    are they all there, with the right size, and nothing extra?
```

- Reads `cars/*.json` and `tracks/*.json`. If `build/cars` holds the new car's `.rcf`, its livery numbers are used, otherwise the donor's.
- Writes `build/menu/cars/GUI/...`, `build/menu/tracks/GUI/...` and PNG copies in `build/menu/preview/`. A run replaces those three folders and nothing else.
- `--root <folder>` works on another folder with `cars/`, `tracks/` and `build/` in it.
- Run it again after adding, renaming or removing a car or track. `check` reports pictures that belong to nobody, because the installer would copy them.

| Image | What it makes |
|---|---|
| Car pictures | The donor's picture with a small DRIFT badge. They show the donor's body, **not** a new body kit or wide wheels |
| Track logo | Drawn: the drift course on a dark disc |
| Track maps | Drawn from the AI line of the stock track: the full lap in grey, the drift course in colour. A lap that is longer north to south is given a quarter turn, so it fills the picture |
| Track photo | Only for a new `Track Group`: the donor's photo with warmer colours |
| Maker, class and HUD logo | Only if the game has none for that name: the name on a dark plate. Not needed for the present cars |

Optional keys in a spec: `"menu": { "accent": [r, g, b], "tint": [r, g, b], "strength": 0.5 }`. `accent` colours the badge, logo and map. `tint` recolours the car picture. `tools/build-cars.js` refuses unknown keys and does not know `menu`, so it has to allow it before a car file can use it. [code of the tool]

## Text

Text comes from 11 `text/*.tdb` files in `BOOTFLOW.bff`, in 14 languages. [data] The game looks up `<group>_<name>`, with spaces and `_ ( ) / - . , ' &` taken out of the name. **Without an entry it uses the name exactly as written in the `.crd` or `.trd`.** [code, 0x641BF0]

| Shown | Field | Text group [code] |
|---|---|---|
| Car name, short name | `Vehicle Name`, `ShortVehicleName` | `Game_VehicleNames` |
| Maker, model, group, shape | `VehicleManufacturer`, `VehicleModel`, `Vehicle Group`, `Vehicle Shape` | `VehicleDetails` |
| Class | `Vehicle Class` | `Game_CarClasses`, has `Drift` [data] |
| Track name, location, layout | `TrackName`, `ShortTrackName`, `Location`, `Track_Location`, `Track_Variation` | `General_TrackDetails` |
| Livery names | the car's `.rcf` | `Game_VehicleLiveryNames`, holds only "Custom Livery" [data] |

- **Cars:** 218 of the 234 stock cars have no entry for their name, so raw names are the normal case. [data] The 7 new names have none either and are shorter than the longest stock name (41 letters). [data]
- **Tracks:** `Drift_Long_Beach` and `Drift_Leipzig` have no entry, so expect the underscores on screen. [guess, test 2]
- 52 stock tracks have a `ShortTrackName` with an underscore and no entry, such as `Azure_Coast_S1` or `Brands_GP`. **The stock game therefore already shows how such names look, wherever the short name is used.** [data, test 2]
- Names with spaces ("Drift Long Beach") would read better. The text lookup allows them [code], but no stock track has a space in any of these fields [data], so other uses of the name are untested. Oulton Park has spaces only in the `Name` field. Change this in `tracks/*.json` only if test 2 shows underscores.

## Cars

`<Car>` is the **file name of the `.crd`** without the ending, not the `Name` field. [code, 0x63AD60 and 0x646720] In all 234 stock cars and the 7 new ones both are the same. [data] Keep it so.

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
- `XLASTID` is different for every stock car, up to 234. The 7 new cars use free numbers. [data]
- No stock file exists for `IconManufacturerLogos/` and `ManufacturerLogo_big/`, which the exe can also ask for. [data] The sheets `GUI/tracklogos.bspr` and `GUI/manufacturerlogos.bspr` lack many stock tracks and makers, so new ones cannot depend on them. [guess]

### Class "Drift"

- Stock members: Ford Mustang RTR Spec-5D and Mazda MX-5 Radbul. `Vehicle Group` is `Drift`, `Grid Grouping` is 10. The 7 new cars match. [data]
- At start the game goes through all listed cars, adds each new `Vehicle Class` to the class list, sorts it and adds "All". [code, 0x73BFB0] So the class filter should show Drift with 9 cars. [test 3]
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
| Map in the race display | a `<Map name="<Track>">` entry in `GUI/HUD/hud_maps.xml` | IGPHASEHUD | 154 | Expect no map during the race [guess, test 4] |

- The four without a flat map: Besos_Rx, Dynamik_Strecke (donor of Drift_Leipzig), Fiorano, Short_ueber_Laguna. [data]
- **The race display map is not solved here.** All tracks share that one stock file, so a new entry needs a changed stock file, see `docs/track.md`.
- Photos are found by `Track Group`. Both drift tracks keep the donor's group, so `GUI/TrackPhotos/Drift_Long_Beach.dds` (8 MB) in `build/tracks` is not needed. [code]
- For photos the game drops only the **first** space of the group name. [code, 0x755CA0] Use groups with at most one space, or underscores as stock does. The tool follows the same rule.
- `XLASTID` is **not** unique in stock: 159 and 181 are each used by two listed tracks. Listed tracks go up to 181, unlisted ones up to 213. The new tracks use 214 and 215, which are free. [data]
- Way points in an `.aiw` are not always stored in driving order. Following the second number of `PTRS` gives steps under 25 m on all 154 tracks. In file order 122 tracks are fine too, but Long Beach jumps 769 m. [data]
- The drawn maps are not mirrored: `hud_maps.xml` gives world positions for its map corners, and all 153 entries that could be compared have the same handedness as ours. [data] The tilted maps lie like the stock ones for Long Beach and Leipzig (seen side by side). Stock flat maps are often turned further, Long Beach by 45 degrees; ours are not.

## Image formats

Header and size of every image made here equal the most common stock kind. All 135 car pictures have the same header and length as their donor's. [ran]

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
| Changed stock file: boot-file swap or patch archive | `vehiclelist.lst`, `tracklist.lst`; `hud_maps.xml` if a race display map is wanted |
| Not needed | Text databases, class lists, logos for Drift, presets |

- `GUI/` already has 1,190 loose stock files (flags, posters, HUD class logos). [data] The loader also looks on disk after its archives. [code, `docs/loader-notes.md`] That the car and track images are found loose is likely, not proven. [test 3, test 4]
- **If they are not:** put them into the car's own `Pakfiles/Vehicles/<Car>_Livery.bff`, written with `tools/bff-pack.js`. The game registers that archive at start for cars without a DLC index, and a registered archive serves any request. [code, 0x73EBC0; not tried] The name `<Car>_GUI.bff` also appears in the exe, but it is not registered and no stock car has one, so it is the weaker choice.

## Install

`tools/build-cars.js` and `tools/track-build.js` already copy the donor's images unchanged, so nothing is missing without `build/menu`. The images here replace 138 of those copies, so that a drift car can be told apart from its donor. The other 3 belong to Drift_Leipzig, which is not built yet. [data]

`tools/install.js` reads `build/menu/cars` and `build/menu/tracks` and lets them win. A dry run of stage "all" on 26 December listed 135 car and 6 track pictures and no clash. [ran]

## Tests in the game

| # | Do | Settles |
|---|---|---|
| 1 | **Stock game:** Ford Capri Group 5, look at livery "Turbolio Racing #82" | What a missing car picture looks like, and whether it is harmless |
| 2 | **Stock game:** look at Azure Coast stage 1 and Brands Hatch GP in track selection, on the loading screen and in the results. Any `Azure_Coast_S1` or `Brands_GP` with underscores? | Whether track names need spaces instead of underscores |
| 3 | With the mod: vehicle selection, filter by class Drift, step through all liveries of one car | Loose car pictures (DRIFT badge visible), livery list, class membership (9 cars expected) |
| 4 | With the mod: select Drift Long Beach, open its details, then drive | Loose logo and tilted map, borrowed photo, and whether the race display has a map |
| 5 | With the mod: compare the car name on the selection page, loading screen and results | Raw names everywhere, nothing cut off |
| 6 | With the mod: open the tuning page of one car | Which preset names appear |
