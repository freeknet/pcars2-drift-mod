# Add-on cars: how a clone is built

`tools/build-cars.js` turns each `cars/<id>.json` into a complete extra car: whole copies of the donor's three archives under the new name, plus 17 to 51 small new files. No stock file is replaced. This is the layout of the stock car `ferrari_488_challenge_apac`.

**The game has not been run.** "Checked" below means checked on files. "Static" means read from `pCARS2AVX.exe`.

```
node --no-warnings --experimental-ffi tools/build-cars.js [--specs <dir>] [--out <dir>] [--check] [--loose]
```

- Output: `build/cars/` (laid out like the game folder), `build/lists/vehiclelist.add.txt`, `build/lists/driveline.add.txt`.
- All specs are checked and prepared in memory first. One bad spec stops the build and nothing is written.
- A run replaces `build/cars` and those two lists only. Same specs, same bytes.
- `--check` writes nothing. `--loose` is an experiment that probably does not load, see below.
- It reads BOOTFLOW, PHYSICSPERSISTENT, PHYSICSMENU and PHYSICSBOOTFLOW from `extracted/`, so it still works while the mod is installed.

## Spec format

| Key | Meaning |
|---|---|
| `id` | New car name: letters, digits, `_`, 31 at most. The file must be called `<id>.json`. No stock name |
| `vehicleName`, `shortName`, `model`, `vehicleClass`, `vehicleGroup` | Menu texts and class |
| `donor` | A car from the stock vehicle list |
| `driveline` | `contents` = a group some stock car uses, plus `dl:` numbers |
| `physicsFrom` | `{ "gearbox": "<car>" }`: take that part from another listed car. Parts: chassis, engine, gearbox, suspension, turbo, hybrid, tyre |
| `chassis`, `engine`, `gearbox`, `suspension`, `turbo` | Section, then parameter, then value, named as `tools/shcb.js` prints them without the outer brackets |
| `torqueScale` | Multiplies full-throttle torque (last column, where positive) and `TorqueAverage`. Engine braking stays |
| `wheels` | `{ "front": { "centreX", "width", "radius", "y" }, "rear": {...} }` in metres. Sets the `.vdfm` wheels and moves the four wheel bodies in the suspension file |
| `ownModel` | `true` gives the car its own copy of the render model `.vhf`, without a `.bml`. Needed for added body parts |
| `xlastId` | Optional fixed car number, 1 to 254 |
| `menu` | For `tools/menu-assets.js`. Ignored here |

Rules for values:
- Files without sections (engine, turbo): put parameters directly under the part, or under a section called `""`.
- A name that occurs several times needs a number, counted from 1: `"Ratio#2"`, `"[Body]#4"`. Or give a list with one entry for each.
- An unknown key, section or parameter, a wrong list length, text, or a number that does not fit is an error.
- Empty fields can be set to a number. Zero is written as "empty", because stock stores every single zero that way (15,112 of 15,112).
- `tyre` values are refused. The game loads the tyres listed in `tyreshd.xml` and `tire.bin`, which stay in stock archives. Take another stock tyre with `physicsFrom.tyre`.

Set for you:
- **Car number (XLASTID):** stock uses 1 to 234 and 250. A clone gets a free number up to 254, picked from its name. The limit is there because code at 0x63386F replaces every number above 255 with 255, its value for "unknown car". Adding a car rarely moves another one's number. Use `xlastId` if it must never move, for example once there are saved games or records.
- **Grid Grouping** follows the class, as in stock.
- **WheelDrive** in the chassis follows the driveline group (`FOUR` to `REAR` for the R34).
- **Menu figures** (weight, torque, power, driven wheels) follow the changes. Acceleration and top speed stay the donor's.
- **DLC ID** is never touched. The build stops if it would change.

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

The clone's `.crd` differs from the donor's in ten lines at most: the four names, car number, physics model, vehicle properties, class, group, grid grouping.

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
- **`.vhf`** holds the car name. It is changed when `ownModel` is set.
- **Not changed:** car names inside `.csdbin` and `.bas`. The name in the `.bas` differs from the file name in the R34 too.
- **No car number or name hash** was found in any `.cgp`, `.csdbin`, `.mrdf`, `.vdfm`, `.cdp`, `.cdv` or `.bas` of the 234 stock cars.

`tools/vdfm.js` holds the container code. The `.vdfm` data block is 0x1A0 bytes. Part names are at 0x08 chassis, 0x18 engine, 0x20 turbo, 0x30 gearbox, 0x38 suspension, 0x40 collision, 0x48 tyre, 0xB8 hybrid. Wheel centres start at 0x58 (12 bytes each), width and diameter at 0x88 (8 bytes each), in the order front left, front right, rear left, rear right. Add 0x30 for file offsets.

`WheelDrive` sits in an encrypted text block. All files use the same byte stream, so one word can be exchanged for another of equal length without the key. In stock, 199 of 207 cars have the word that fits their driveline record. The other 8 do not, so a mismatch seems to be tolerated.

## Checks run

| Check | Result |
|---|---|
| Rebuild stock `.vdfm` from parsed parts (`node tools/vdfm.js --test extracted/PHYSICSPERSISTENT`) | 249 of 249 byte-identical |
| All 7 specs | build without a warning, 259 MB. Two runs give the same bytes |
| Second checker with its own path hash, container and `.vdfm` reader | 3,347 checks on the 7 cars, 0 failed |
| The same checker on 17 planted faults | all 17 found |
| Every file the `.crd`, `.vdfm`, `.rcf` and `.vhf` name | found. One texture of the R34 is missing in stock too |
| Physics against donor and spec | only named values differ, 302 of 302 spec values arrived |
| Setting indexes | 728 in range. 5 stock settings are outside theirs and were left alone |
| Built paths against 480,209 stock paths and the loose game files | no collision |
| Bad specs refused | 14 of 14 |
| `tools/install.js --stage cars --dry-run` | accepts all 7 cars and 21 archives |

## Not proven until the game runs

In order of risk:

1. The game accepts the renamed archive copies and finishes loading. If loading never ends, close the game with the Task Manager and check the three archive names first.
2. The car appears in the menu with its names and images.
3. Loose physics parts are used, and the driveline record is found.
4. A car number of 235 or more works in saves and records.
5. Pit stop and pre-race camera files list stock cars by name. A clone is not in them. Three listed stock cars are not in them either, so expect default cameras at worst.

First test: one car with `physicsFrom`, values, `torqueScale` and `wheels` left out. If it drives like its donor, the recipe works. Then add the values.

## Experiments, not the default

**`--loose`.** The donor's meshes and textures as loose files and no archives. By the code such a car never finishes loading, and it needs loose `.bmt` materials to work. Only worth a try if test 3 in `docs/loader-notes.md` shows that a missing archive is harmless.

## Adding body parts

- Set `"ownModel": true`. The build then has `vehicles/<F>/<N>.vhf`, and the `.crd` points to it. Add the parts there with full paths.
- Do not add `<N>.vhf.bml`. The game reads a `.bml` first and would ignore the edited `.vhf`.
- A new build replaces `build/cars`, so add the parts after it. `cars/Drift_F40.json` does not have the key yet.
- Not proven: that the game takes a car `.vhf` without its `.bml`. Every stock car has both.

## Known limits

- FWD cannot be swapped with RWD or AWD: `FRONT` has another length than `REAR` and `FOUR`.
- Gears cannot be added or removed, only changed.
- Default setups come from the donor's `.cgp`, which stores percentages of each range. Put wanted values in the `...Range`, see `docs/handling.md`.
- Each car costs 30 to 46 MB of disk space.
- The loader treats a car with a `DLC ID` differently. Every donor used here has none, and clones never get one.
