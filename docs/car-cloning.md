# Add-on cars: how a clone is built

`tools/build-cars.js` turns each `cars/<id>.json` into a complete extra car: whole copies of the donor's three archives under the new name, plus 17 to 51 small new files (97 each for the F40 with its kit and the RX-7 with its own body). No stock file is replaced. This is the layout of the stock car `ferrari_488_challenge_apac`.

**The recipe works in the game:** all nine cars load and drive (`docs/game-results.md`). "Checked" below means checked on files. "Static" means read from `pCARS2AVX.exe`.

```
node --no-warnings --experimental-ffi tools/build-cars.js [--specs <dir>] [--out <dir>] [--check] [--packed] [--loose] [--gold <1|2>]
```

- Output: `build/cars/` (laid out like the game folder), `build/lists/vehiclelist.add.txt`, `build/lists/driveline.add.txt`.
- All specs are checked and prepared in memory first. One bad spec stops the build and nothing is written.
- A run replaces `build/cars` and those two lists only. Same specs, same bytes.
- `--check` writes nothing. `--packed` puts body kits into an archive, and `--gold` gives the F40 our own gold wheels, see "Body kits". `--loose` is an experiment that probably does not load, see below.
- It reads BOOTFLOW, PHYSICSPERSISTENT, PHYSICSMENU and PHYSICSBOOTFLOW from `extracted/`, so it still works while the mod is installed.

## Spec format

| Key | Meaning |
|---|---|
| `id` | New car name: letters, digits, `_`, 31 at most. The file must be called `<id>.json`. No stock name |
| `vehicleName`, `shortName`, `model`, `vehicleClass`, `vehicleGroup` | Menu texts and class |
| `donor` | A car from the stock vehicle list |
| `manufacturer` | Optional name from the stock manufacturers. The car and menu picture use it for a body of our own |
| `driveline` | `contents` = a group some stock car uses, plus `dl:` numbers |
| `physicsFrom` | `{ "gearbox": "<car>" }`: take that part from another listed car. Parts: chassis, engine, gearbox, suspension, turbo, hybrid, tyre |
| `soundFrom` | A stock car whose sounds this car gets: engine, exhaust, turbo, gears, starter. Without it: the donor's. Each car has one small file (`.csdbin`) with the names of its sound banks, and the banks lie open in `Audio/Cars`. Useful with `physicsFrom.engine` |
| `sound` | An engine sound of our own in new banks, and the car's own turbo, pops and bangs. See [sound.md](sound.md) |
| `chassis`, `engine`, `gearbox`, `suspension`, `turbo` | Section, then parameter, then value, named as `tools/shcb.js` prints them without the outer brackets. Two examples: `suspension`, `[BAR]#5` and `[BAR]#10` are the tie rods; `chassis`, `[CONTROLS]`, `UpshiftAlgorithm` is the shift point of the automatic gearbox |
| `torqueScale` | Multiplies full-throttle torque (last column, where positive) and `TorqueAverage`. Engine braking stays |
| `menuPower` | Horsepower shown in the menu, for a car whose torque curve changed shape. Without it: the donor's figure times `torqueScale` |
| `menuTopSpeed`, `menuSixty` | Top speed in mph and seconds from 0 to 60 mph shown in the menu. Without them: an estimate, see "Menu figures" below |
| `wheels` | `{ "front": { "centreX", "width", "radius", "y" }, "rear": {...} }` in metres. Sets the `.vdfm` wheels and moves the four wheel bodies in the suspension file. Optional `squash` (0 to 0.05): the tyre of the physics is this much larger than the drawn one. The game presses a tyre flat only in the physics and draws it round, so a heavy car stands with its wheels in the road **[game]** |
| `kit` | `{ "parts": "kit/f40/parts.json" }`: our own body parts and wheels, see "Body kits". Optional: `exhausts` = a kit part file with an `EXHAUSTS` list, `only` = a list of part names (for tests), `packed` = `true` for the archive version, `gold` = `1` or `2` for our own gold wheels |
| `liveries` | `false` leaves out our own liveries. Only `Drift_F40` has some, and they are in by default. They come from `build/livery`, so run `tools/livery.js` first |
| `ownModel` | `true` gives the car its own unchanged copy of the render model `.vhf`, without a `.bml`. `kit` includes this |
| `xlastId` | Optional fixed car number, 1 to 254 |
| `menu` | For `tools/menu-assets.js`. Ignored here |

Rules for values:
- Files without sections (engine, turbo): put parameters directly under the part, or under a section called `""`.
- A name that occurs several times needs a number, counted from 1: `"Ratio#2"`, `"[Body]#4"`. Or give a list with one entry for each.
- An unknown key, section or parameter, a wrong list length, text, or a number that does not fit is an error.
- Empty fields can be set to a number. Zero is written as "empty", because stock stores every single zero that way (15,112 of 15,112).
- **A steering lock that the front suspension cannot follow is refused**: at the car's lock the wheels may move at most 3 times as fast as straight ahead. Otherwise the car stops dead near full lock. Why, and how to fix it: `docs/handling.md`, "The steering dead point".
- `tyre` values are refused. The game loads the tyres listed in `tyreshd.xml` and `tire.bin`, which stay in stock archives. Take another stock tyre with `physicsFrom.tyre`.

Set for you:
- **Car number (XLASTID):** stock uses 1 to 234 and 250. A clone gets a free number up to 254, picked from its name. The limit is there because code at 0x63386F replaces every number above 255 with 255, its value for "unknown car". Adding a car rarely moves another one's number. Use `xlastId` if it must never move, for example once there are saved games or records.
- **Grid Grouping** follows the class, as in stock.
- **WheelDrive** in the chassis follows the driveline group (`FOUR` to `REAR` for the R34).
- **Menu figures** follow the changes: weight, torque, power, driven wheels, top speed and 0 to 60 mph. See the next section.
- **DLC ID** is never touched. The build stops if it would change.

## Menu figures

The car card reads them from `statistics/<N>.mrdf`. Offsets are in the data block, which starts at byte 0x20 of the file:

| Offset | Figure | What the builder writes |
|---|---|---|
| 0x00 | Top speed, m/s | `menuTopSpeed`, or the estimate |
| 0x04 | 0 to 60 mph, seconds | `menuSixty`, or the estimate |
| 0x1C | Weight, kg | the donor's figure plus the change in the chassis file |
| 0x24, 0x28 | Torque in lb-ft, power in hp | the donor's times `torqueScale`, or `menuPower` |
| 0x2C | Driven wheels: 0 rear, 1 all, 2 front | from the driveline group |

**The estimate** (`paceOf` in `tools/build-cars.js`) drives the car in a straight line on paper, with its own torque curve, boost, gears, rev limit, weight, tyre grip and drag:

- Push at the wheels = torque x gear x 0.9 / wheel radius. Against it: drag from the body, wings and radiator, and rolling resistance of 1.5 % of the weight.
- **Top speed:** the highest speed at which some gear, below the rev limit, still pushes harder than that.
- **0 to 60:** the same push in small time steps, limited by the grip of the driven tyres, with weight moving to the rear. Each gear change costs the car's own delay plus 0.1 s, the start 0.4 s.

The fixed numbers were chosen to fit the 234 stock cars. Half of those come out within about 5 % for top speed and 10 % for 0 to 60, nine in ten within 13 % and 29 %. So read them as "about". They are figures for the card only and change nothing in the driving.

| Car | Top speed, mph: donor's -> now | 0 to 60, s: donor's -> now | Ends at |
|---|---|---|---|
| Drift_MX5_Easy | 191 -> 148 | 3.9 -> 4.8 | drag |
| Drift_GT86 | 180 -> 204 | 4.3 -> 4.7 | rev limit in top gear |
| Drift_R34 | 205 -> 182 | 4.1 -> 4.5 | rev limit in top gear |
| Drift_BMW_1M | 186 -> 170 | 4.3 -> 4.2 | rev limit in top gear |
| Drift_Escort | 116 -> 124 | 10.7 -> 5.9 | rev limit in top gear |
| Drift_Mustang66 | 140 -> 139 | 7.4 -> 6.1 | rev limit in top gear |
| Drift_F40 | 230 -> 183 | 3.8 -> 4.1 | rev limit in top gear |
| Drift_RX7 | 191 -> 131 | 3.9 -> 4.8 | rev limit in top gear |

The numbers follow the specs, so they change by themselves with the power or the gears. The build log shows them.

## Which archive the game opens for a car (static)

The game takes the **file name of the `.crd`**, not the name inside it, and opens `Pakfiles/Vehicles/<name>.bff`, `<name>_Cockpit.bff` and `<name>_Livery.bff`. The **folder of the `.crd`** is the car folder.

**Main and cockpit archive must exist.** The loading step waits for the first data from the archive (0x998060) and has no time limit (0xB5C100). Without the file that data never comes, so by the code the car never finishes loading. An earlier version of this page called a missing archive harmless. That was wrong.

A renamed copy works as it is. The game files each entry under its own path (0x997AC0) and does not compare it with the car's name. The key is chosen by folder: all 702 archives in `Pakfiles/Vehicles` except `vehiclespersistent.bff` use the same one.

Livery archives are registered at start, for every car in the list without a `DLC ID` (0x73EBC0). No `.toc` entry is needed.

## The file set

`<F>` = the donor's folder, `<N>` = the clone's name.

| What | Files | Stock source |
|---|---|---|
| Archives, byte copies | `pakfiles/vehicles/<N>.bff`, `<N>_cockpit.bff`, `<N>_livery.bff` | the donor's |
| Description | `vehicles/<F>/<N>.crd` | BOOTFLOW |
| Physics index, menu figures | `vehicles/physics/vehicles/<N>.vdfm`, `statistics/<N>.mrdf` | PHYSICSPERSISTENT |
| Physics parts | `chassis/<N>.cdfbin`, `engines/<N>.edfbin`, `gearbox/<N>.gdfbin`, `suspension/<N>.sdfbin`, `turbo/<N>.tbfbin` | PHYSICSMENU |
| Setups | `<N>.cgp` | HRDFPERSISTENT |
| Audio links, liveries | `<N>.csdbin`, `<N>.rcf`, `<N>_hr.rcf` | car, vehiclespersistent |
| Animation | `anims/<N>_chassis.bas`, `anims/<N>_cockpit.bas` | car, cockpit |
| Menu images | `gui/vehicleimages/vehicleimages_<N>/<N>_livery_##.dds` | GUIVEHICLEIMAGES |
| Our liveries (F40) | `vehicles/textures/liveries/<N>_livery0#*.dds`, six menu images, and six entries in `<N>.rcf`, `<N>_hr.rcf` in the place of the donor's seven. Of the donor's only 99, the custom livery, stays | `build/livery` |
| Body kit, if any | `vehicles/<F>/<N>.vhf` and the kit's `.meb` files | the donor's `.vhf`, and `kit/` |
| Own gold wheels, with `"gold"` or `--gold` | `vehicles/textures/drift_f40_wheel_*.dds`, and with way 2 `vehicles/<F>/drift_f40_wheel*.bmt` | `kit/f40/wheel-material/` |

The clone's `.crd` differs from the donor's in ten lines at most: the four names, car number, physics model, vehicle properties, class, group, grid grouping. A kit adds the render model and the exhaust positions.

**Kept from the donor**, under the donor's names: render model, cockpit, driver, collision shape, hybrid file, tyre. They are in the archive copies or in stock archives that are always open.

**Physics parts work as loose files.** All 234 stock cars have every part in their own archive too, so stock is no proof here. The code is: chassis, engine, gearbox, suspension, turbo and hybrid files are all opened by 0xF70E90, which looks in memory, then in the registered archives, then on disk (0xC301E0). If the game cannot open a suspension file it writes `pmodel_error.txt`, so look for that file when a car fails.

**The driveline record is found by the chassis part name** in the `.vdfm`: that fits 234 of 234 stock cars, the `.crd` name only 202. So the chassis part and the record always get the clone's name together.

## Why this recipe

Stock has two kinds of second cars in one folder. Both ship three full archives of their own.

- **Light:** `ferrari_488_challenge_apac` keeps its sibling's render model, driver, cockpit and collision. It has only its own `.crd`, `.vdfm`, `.mrdf`, `.cgp`, `.csdbin`, `.rcf`, two `.bas` and menu images. **We copy this one.** Our cars add their own physics parts.
- **Full rename:** `audi_r18_lm2016` beside `audi_r18_2016`. More new names, more that can go wrong. For example, a renamed driver may look for `animation/driver/<N>/<N>.bab`, which no clone has.

A clone's archive holds the donor's `.csdbin`, `.rcf` and `_kt.txt` under the donor's names. They are unused, except `_kt.txt`, which is accepted under any name.

## Names inside files

Renaming a file is not always enough:

- **HRDF files** (`.vdfm .mrdf .csdbin .cdp .cdv .cgp .vdp` and most `.bin`) hold a hash of their own path at byte 8. The builder writes the new one.
- **`.vhf`** holds the car name. It is changed when `kit` or `ownModel` is set.
- **Not changed:** car names inside `.csdbin` and `.bas`. The name in the `.bas` differs from the file name in the R34 too.
- **No car number or name hash** was found in any `.cgp`, `.csdbin`, `.mrdf`, `.vdfm`, `.cdp`, `.cdv` or `.bas` of the 234 stock cars.

**One-byte numbers in the `.?dfbin` files are signed** (-128 to 127). 128 to 255 must be stored as int32, as all 948 stock files do. Our codec once wrote them as a byte: the F40's rear pressure range began at 130 kPa, the game read -126, and the car stood on flat rear tyres with its engine revving. `tools/test-shcb.js` checks this.

`tools/vdfm.js` holds the container code. The `.vdfm` data block is 0x1A0 bytes. Part names are at 0x08 chassis, 0x18 engine, 0x20 turbo, 0x30 gearbox, 0x38 suspension, 0x40 collision, 0x48 tyre, 0xB8 hybrid. Wheel centres start at 0x58 (12 bytes each), width and diameter at 0x88 (8 bytes each), in the order front left, front right, rear left, rear right. Add 0x30 for file offsets.

`WheelDrive` sits in an encrypted text block. All files use the same byte stream, so one word can be exchanged for another of equal length without the key. In stock, 199 of 207 cars have the word that fits their driveline record. The other 8 do not, so a mismatch seems to be tolerated.

## Checks run

Most of these were made with the seven cars before the RX-7.

| Check | Result |
|---|---|
| Rebuild stock `.vdfm` from parsed parts (`node tools/vdfm.js --test extracted/PHYSICSPERSISTENT`) | 249 of 249 byte-identical |
| All 7 specs of that time | build without a warning, 291 MB. Two runs give the same bytes. With the RX-7 and the newer F40 it is 440 MB |
| The other six cars, made by the builder from before the kit and by today's from the same specs | 227 files, byte-identical except the one menu figure that the newer key `menuPower` sets |
| Top speed and 0 to 60 for the menu: the builder from before and today's, same specs | 321 files, byte-identical except those two numbers (8 bytes) in each of the 7 `.mrdf` files |
| Rebuild every stock `.vhf` from its parsed parts (`tools/vdfm.js --test-vhf`) | 468 of 468 byte-identical. All 234 exteriors pass `checkVhf` |
| F40 with kit, by a third checker with its own readers for `.crd`, `.vhf`, `.vdfm`, `.rcf` and mesh headers | 3,436 checks, 0 wrong. Every mesh, material, texture, livery and physics file is found where the game looks: archives in memory, archives registered at start, disk. The `.vhf` uses only structures that stock files have. All test steps pass too, loose and packed. 8 planted faults were all found |
| Our own gold wheels: the builder from before `--gold` and today's, normal build and all F40 test steps, loose and packed | byte-identical, all 7 cars. With `--gold` the other six cars are byte-identical too |
| F40 with our own gold, both ways, loose and packed, by `kit/f40/wheel-material/check-build.js` with its own readers | every named file found, only the files for the wheels differ from the normal build. 20 of 20 planted faults found |
| Broken kits refused | 18 of 18, nothing written. Later also: a rim, tyre or blur wheel that does not sit with the others |
| Second checker (before the kit) with its own path hash, container and `.vdfm` reader | 3,347 checks on the 7 cars, 0 failed |
| The same checker on 17 planted faults | all 17 found |
| Every file the `.crd`, `.vdfm`, `.rcf` and `.vhf` name | found. One texture of the R34 is missing in stock too |
| Physics against donor and spec | only named values differ, 302 of 302 spec values arrived |
| Setting indexes | 728 in range. 5 stock settings are outside theirs and were left alone |
| Built paths against 480,209 stock paths and the loose game files | no collision |
| Bad specs refused | 14 of 14 |
| `tools/install.js --stage cars --dry-run` | accepts all 7 cars and 21 archives, at every F40 test step, loose and packed |

## What the game has shown

Settled on 27 December 2026:

1. The game accepts the renamed archive copies and finishes loading.
2. The cars appear in the menu with their names, pictures and liveries.
3. Loose physics parts are used, and the driveline record is found. The F40's steering lock was measured at the planned 59.6 degrees.
4. A car `.vhf` works without its `.bml`, and the game shows loose meshes with plain positions (F40 kit, RX-7).

Still open:

1. Whether a car number of 235 or more works in saves and records.
2. Pit stop and pre-race camera files list stock cars by name. A clone is not in them. Three listed stock cars are not in them either, so expect default cameras at worst.

For a car from a new donor, start with `physicsFrom`, values, `torqueScale` and `wheels` left out. If it drives like its donor, the recipe works for it. Then add the values.

## Experiments, not the default

**`--loose`.** The donor's meshes and textures as loose files and no archives. By the code such a car never finishes loading, and it needs loose `.bmt` materials to work. Only worth a try if test 3 in `docs/loader-notes.md` shows that a missing archive is harmless.

## Body kits

With a `kit` key the car gets its own `<N>.vhf`, an edited copy of the donor's, and the `.crd` points to it. The builder:

1. swaps each wheel, tyre and blur wheel for ours. The matrix number stays, the position is new.
2. adds each body part at the end with the next free matrix number, and raises `matrices` and `subobjects`.
3. moves discs and calipers outward with their wheel.
4. takes every sphere from the mesh itself, and grows the sphere round the car if a part sticks out of it (not needed for the F40).
5. moves the exhaust positions in the `.crd`. The aiming point keeps its distance.
6. ships no `.vhf.bml`. The game reads a `.bml` first and would ignore the edited `.vhf`.

The build stops if a mesh or material is not in the car's archives or in the kit, if the rim, tyre or blur wheel of a new wheel is more than 1 cm from the `wheels` of the spec (so they can only be swapped together), if `parts.json` and the meshes come from different kit builds, if a mesh is not one of ours, or if a rule below is broken.

**Loose or packed.** The normal build puts the `.vhf` and the meshes loose into `vehicles/<F>/` (B1 in `docs/loader-notes.md`). With `--packed`, or `"packed": true` in the spec, they go into our own `<N>_livery.bff` (B2), and the paint files come from the donor's livery archive. Our kit uses only materials of the donor, so no loose `.bmt` is needed either way. Use packed if the loose version does not show up in the game.

**Our own gold wheels.** The F40's spec has `"gold": 1`, which works in the game. Without it the rims get a plain gold spot of the donor's parts sheet, which looks yellow in sunlight. `--gold 1`, `--gold 2` or `"gold"` in the spec put our own brushed gold on them, in one of two ways: through the livery lists, or with two materials of our own. Only the 16 rim and blur wheel meshes, ten textures (five for the rims, five for the tyres) and either the two lists or the two materials are different. It works for a kit that has a folder `wheel-material` next to its `parts.json`, so only for the F40. What the ways are, and what is still unknown: `kit/f40/wheel-material/README.md`.

### Rules of a car `.vhf`

All 234 stock exterior files follow these. `checkVhf` in `tools/vdfm.js` tests them, and `tools/vdfm.js --test-vhf` runs it on stock.

- One `HIERARCHY` node: a sphere, then pairs of one `MATRIX` and one `LOD` node. `matrices` counts the matrices, `subobjects` the nodes, so there is one matrix more.
- Matrix numbers run from 0 without gaps. All except 0 have `parent="0"`. No scaling.
- Names end in `_LOD0`. The levels inside end in `_LODA`, `_LODB`, `_LODC`, `_LODD`, and each one is called like its file.
- The first part of a name may differ within one car, as in `Bentley_Continental_GT3Abt`. So our `DRIFT_F40_` beside `FERRARI_F40LM_` is nothing new.
- The sphere of a node equals the sphere of its first level. `Distances` has one number for each level, and stock almost always writes 0.
- Wheels and tyres have exactly three levels, blur wheels one, everything else one to four.
- Not a rule: wheels at the physics position. In 43 of the 234 cars they are drawn 1 to 5 cm away from it. In the F40 LM, and in ours, both agree to a hundredth of a millimetre.

### Two things that are easy to get wrong

**Do not leave out the third level.** A distance of 0 means that the loader takes the limit from `vehicles\cars.lod` (static, 0xCDD3B0):

| Name contains | LODA up to | LODB | LODC | LODD |
|---|---|---|---|---|
| `WHEEL`, `TIRE` | 7 m | 12.5 m | 63 m | |
| `CHASSIS` | 7 m | 30 m | 60 m | 2000 m |
| no word from that file, so our body parts too | 7 m | 30 m | 61 m | 500 m |

By this a wheel with two levels would disappear at 12.5 m. The kit makes only LODA and LODB, so the builder adds a LODC that is the same mesh as LODB under another name. What the renderer does past the last limit was not read.

**Names have meanings.** The game finds wheels, brakes and moving parts by words in the node name (tables at 0x1CEC7C0 and 0x230A670). A body part must not contain WHEEL, TIRE, DISC, CALIPER, FENDER, SUSPENSION, WIPER, WINDOW, POPUP, _WING, BONNET, HOOD, BOOT, TRUNK, BUMPER, CHASSIS, INTERIOR, SHADOW, DOOR, STEERING, LIGHT, NEEDLE, EARLYZ, or `_KIT` followed by two characters and `_`. The builder refuses them. `DRIFT_F40_KIT_FRONT` is fine.

### Testing a kit

`build/tests/f40-steps/` builds the F40 in four steps: stock looks, front part, wheels, everything. Start there, not with the full car. The folder is not in the repo, because all of `build/` is ignored.

## Known limits

- FWD cannot be swapped with RWD or AWD: `FRONT` has another length than `REAR` and `FOUR`.
- Gears cannot be added or removed, only changed.
- Default setups come from the donor's `.cgp`, which stores percentages of each range. Put wanted values in the `...Range`, see `docs/handling.md`.
- A car costs 30 to 46 MB of disk space, the F40 and the RX-7 about 105 MB.
- **Cockpit view shows no kit.** It has its own `.vhf` and meshes, with the stock front wheels at the stock width.
- Kit parts have no dented version. The stock body dents, ours should not.
- The collision shape is the donor's, so the wider arches do not touch anything.
- `AABBMin` and `AABBMax` in the `.crd` keep the donor's values. Three places in the exe read them, what for was not found out.
- The loader treats a car with a `DLC ID` differently. Every donor used here has none, and clones never get one.
