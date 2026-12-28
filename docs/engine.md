# Engine notes

What we know about the game program and its files, in one place. The details are in the pages linked here. Addresses are positions in `pCARS2AVX.exe`.

Three kinds of statement:
- **seen**: it worked, or failed, in the real game (`game-results.md`)
- **read**: read in the program or counted over the stock files
- **open**: nobody knows yet

## How our files get into the game

The game looks in its registered archives first and on disk second. A loose file under a **new** name is found. A loose file with a **stock** name is ignored as long as an archive still holds that path. [seen and read] The full search order is in [loader notes](loader-notes.md).

The lists that a new car or track needs sit in two boot archives:

| Archive | Files | What matters |
|---|---|---|
| `BOOTFLOW.bff` | 601 | `vehiclelist.lst`, `tracklist.lst`, 242 `.crd`, 161 `.trd`, the text files |
| `PHYSICSPERSISTENT.bff` | 638 | `driveline.rg`, 249 `.vdfm`, 128 tyre files (`.hdtbin`) |
| `PHYSICSMENU.bff` | 831 | chassis, engine, gearbox, suspension, turbo. The car archives hold second copies. Not changed by us |

**The recipe** [seen]. The [installer](install.md) does all of it, from this PC's own game files:
1. Unpack `BOOTFLOW.bff` and `PHYSICSPERSISTENT.bff` into the game folder.
2. Take `PHYSICSPERSISTENT.bff` away, and put a copy of `BOOTSPLASH.bff` in place of `BOOTFLOW.bff`.
3. Leave out two exhaust flame materials.
4. Add our lines to the lists. There is one merged list each for cars, tracks and drivelines.

The recipe comes from the AMS2 community ([AMS2CM](https://raw.githubusercontent.com/OpenSimTools/AMS2CM/HEAD/src/Core/Mods/Installation/Installers/GeneratedBootfilesInstaller.cs)). Files made from the own copy of the game are safer than ready-made "bootfiles", because those come from another version.

**What decides how a car or track is packed**
- **Every car ships its main, cockpit and livery archive.** By the code, loading never ends without the first two. The archive names come from the file name of the `.crd`. [read; that three archives work is seen]
- **A car with its own body parts ships no `.vhf.bml`.** The game reads that file first and would ignore our `.vhf`. [read; the kit shows, seen]
- **New names for all physics parts.** The stock names exist in several archives.
- **A donor must have no `DLC ID`.** The mark stays in the copy, and the game then hides the new track. [seen with Drift Leipzig]
- The driveline record is found by the chassis part name in the `.vdfm`: right for 234 of 234 stock cars. [read]
- `build.dat` is compared with the program at start (0x39F575). Leave it alone. [read]

**Other ways in**
- `Pakfiles/0000/patch.bff`: one extra archive that wins over stock files. It works: `tools/go.js` puts its script in this way (seen in the game, 27 December 2026). The game reads one `patch.bff` in each numbered folder from 0015 to 0000. In use: 0000 maps in the race display, 0003 colours, 0004 reflections, 0009 `go.js`. We use it for the optional [maps in the race display](menu-assets.md#map-in-the-race-display). Format: [archive writer](archive-writer.md).
- Changing a stock archive in place: do not. Data is packed, encrypted, covered by a CRC and stored in more than one archive.

## Tools for the files

| Tool | For |
|---|---|
| `tools/bff.js list <bff> [regex]`, `extract <bff> <outdir> [regex]` | Reads archives. Checks size and CRC. Format after [PCarsTools](https://github.com/Nenkai/PCarsTools) (MIT) |
| `tools/bff-pack.js` | Writes archives, see [archive writer](archive-writer.md) |
| `tools/shcb.js <file>` | Prints a physics file: `.cdfbin .edfbin .gdfbin .sdfbin .tbfbin .hdtbin`. In code: `parse`, `build`, `setValue`, `toText`, `hash`, `label`. Rebuilds all 948 unpacked stock files byte for byte (`tools/test-shcb.js`) |
| `tools/vdfm.js` | The `.vdfm`, the file that links the physics parts, and the `.vhf`. See [car cloning](car-cloning.md#names-inside-files) |
| `tools/mesh.js` | Meshes, see [mesh format](mesh-format.md) |
| `tools/steering.js` | Solves the front suspension, see [handling](handling.md#the-steering-dead-point) |

- Run tools that use a DLL with `node --no-warnings --experimental-ffi`. They unpack with the game's own `oo2core_4_win64.dll`.
- Physics parameter names are stored as a hash (Jenkins lookup2) of the name in capital letters.
- One-byte numbers in physics files are **signed**. 128 and more must be stored wider. [seen: the F40 stood on flat tyres]
- `tools/render.js` also draws faces seen from behind, only darker. So its pictures hide holes in a mesh. To look for holes, leave the back faces out: `leak.js` and `pic.js` in `kit/f40/notes` are a pattern.

## What each physics file holds

| File | Controls |
|---|---|
| `.vdfm` | which parts the car uses, wheel places, tyre sizes |
| `.cdfbin` | weight, inertia, steering, traction control, brakes, handbrake, differential, springs, wings, gear change points |
| `.sdfbin` | the rods of the suspension, also the tie rods |
| `.edfbin`, `.tbfbin` | engine torque and boost, turbo |
| `.gdfbin` | gears |
| `.hdtbin` | tyre. Must keep a stock name: the real tyre model is picked by it. The slip curve in it is not used by the player's tyre, other modders say |

What the values do: [handling](handling.md). No player tyre of our own is possible so far.

## Shared memory

The block `$pcars2$` is 20,576 bytes, version 9. The option "Use Shared Memory" must be "Project CARS 2". Byte offsets, from the public [SharedMemory.h](https://raw.githubusercontent.com/viper4gh/CREST2/master/SharedMemory.h):

| Field | Offset | Field | Offset |
|---|---:|---|---:|
| mSpeed | 6848 | mTyreRPS | 7040 |
| mThrottle | 6864 | mTyreSlipSpeed | 7056 |
| mSteering | 6872 | mTyreGrip | 7088 |
| mOrientation | 6908 | mTyreTreadTemp | 7200 |
| mLocalVelocity | 6920 | mSequenceNumber | 7320 |
| mAngularVelocity | 6944 | mHandBrake | 7404 |

- Throw a sample away if `mSequenceNumber` is odd, or changes while you read.
- `mSteering` is the share of the steering lock that the game gives, not the stick. `mThrottle` is what is left after traction control. [seen]
- Drift angle: `atan2(sideways speed, forward speed)`, not used below 5 m/s.
- The header calls slip speed and grip obsolete. The program still writes them (0x166300).
- `tools/telemetry.js` works out all offsets by itself and stops if the size does not fit.

## Switches when starting the game

| Switch | Effect |
|---|---|
| `-windowed`, `-borderless` | window without a border, see [window](window.md) [seen] |
| `-windowsize=<w>,<h>` | size of the window. Not needed with the icon |
| `-skipcrowds`, `-devcameras` | names found in the program, not tried |
| `-looseloadtext` | text files from disk first (0x155E1A0), not tried |
| `-log` | read and never used |
| `-noMsgBox` | by its name it hides the CRC box, which we want to see |

`Dev_Mode="1"` in `FinalModeConfig.xml` does nothing: neither program contains the name.

## When something goes wrong
- "CRC error loading file": a bad entry in an archive (0xC6E230).
- `pmodel_error.txt`: the game could not open a suspension file.
- There is no log of what is being loaded. Find a bad file by taking out half of the changes, then half of the rest.
- `LiveTrace.txt`, a trace of the physics, can probably be switched on: the whole number at offset 0x420 of `vehicles\physics\physicstweaker.mrdf` set to 1 (flag test at 0xF758B9). Not tried.
- The game may keep physics files in memory (0xF71062, "Using cached physics file"). Restart it after every install.
- Crash files and what to do: [testing](testing.md#after-a-crash).

## Open questions
- 13 `Drift*` keys (`DriftGrip`, `DriftSteerLockSetting`, `DriftInertia`, `DriftDiffSpool` and others) are read by the program. No stock file has one. Effect unknown.
- `SoloDrift` and `TandemDrift` are words in the program. Nothing that uses them was found, so do not plan on drift points.
- Whether a missing main or cockpit archive really hangs the game. We always ship both.
- Whether materials (`.bmt`) work loose, outside an archive. Notes about AMS2 say no, the PC2 program says nothing against it. We do not need it.
- Whether physics really uses a stock tyre file name for the choice of the tyre model. All our cars keep one, so it has not mattered.

## House rules
- Write only inside `_DriftMod`. Only the installer touches the game folder, and it takes everything out again.
- Keep `backup/` as long as the mod is installed. No `git clean` in that time.
- Keep every stock `DLC ID` as it is, in copies too. Leave Steam and licence files alone.
- Stock car meshes store their sideways positions scrambled on purpose, to protect licensed models. Do not work that out. Copy such files whole. New parts are our own meshes.
- `extracted/`, `build/`, `backup/` and `runs/` are not in the repository. `extracted/` and `build/` can be made again.

## Read more
- [Open Madness Vehicle Tools](https://github.com/ohyeah2389/Open-Madness-Vehicle-Tools) and [Track Tools](https://github.com/ohyeah2389/Open-Madness-Track-Tools), made for AMS2, with format notes. We use none of their code.
- [AMS2 vehicle file notes](https://raw.githubusercontent.com/mikevapour/ams2-modding-docs/HEAD/docs/vehicles.md)
- [Chassis parameter list](https://raw.githubusercontent.com/RangeyRover/AMS2-CDF-File-Editor/HEAD/Translation_for_ChassisCDFbin_JDougNY_V1.01.txt).
