# Project CARS 2 drift mods: engineering brief

**Verdict.** Cars and handling: go. Track: use existing venues now, then treat a small new course as an experiment. Everything depends on one loading test that nobody has run on this copy yet.

**How to read this**
- "AVX exe" means `pCARS2AVX.exe` in the game folder. Addresses are RVAs unless marked as file offsets.
- **Proven**: a source shows it working. **Static**: read from the exe or archives on this PC, never run. **Proposal**: engineering judgement, untested. **Unverified**: no source could be opened.
- "Local decode" means the read-only archive listing from `C:/Users/ADUPU/AppData/Local/Temp/claude/s/516897341635/scratchpad/archives/dump.js`. A second decoder re-checked it: 610,562 table entries in 2,575 of 2,576 archives.
- Claims are about PC2 unless labelled AMS2 or PC1.

---

## 1. What decides everything: can changed data be loaded?

**Answer: very likely yes, through loose files plus replaced boot archives.** PC2 car mods already ship this way ([Steam guide](https://steamcommunity.com/sharedfiles/filedetails/?id=2918883538), [Drifted](https://www.drifted.com/project-cars-2-mods/)).

**The rule (static).** The game looks in its registered archives first and on disk second.
- Evidence: AVX exe, BFile::Load 0xB4BDE0, BFile::Open 0xB96CE0, asset load 0xC301E0.
- A loose file with a *new* name loads automatically.
- A loose file with a *stock* name is ignored while an archive still holds that path.
- No launch switch is needed, and none exists for physics, cars or tracks (AVX exe switch scan, 62 names).

**Why the boot archives matter.** The lists a new car or track needs are inside two archives (local decode):

| Archive | Contents that matter |
|---|---|
| `Pakfiles/BOOTFLOW.bff` (601 files) | `vehicles\vehiclelist.lst`, `tracks\_data\tracklist.lst`, 242 `.crd`, 161 `.trd` |
| `Pakfiles/PHYSICSPERSISTENT.bff` (638 files) | `vehicles\physics\driveline\driveline.rg`, 249 `.vdfm`, 128 `.hdtbin`, `physicstweaker.mrdf` |

### Mechanism A: generated bootfiles (primary)
The recipe is proven on AMS2 ([AMS2CM source](https://raw.githubusercontent.com/OpenSimTools/AMS2CM/HEAD/src/Core/Mods/Installation/Installers/GeneratedBootfilesInstaller.cs)). It is untested on PC2, but the same three archives exist here.
1. Unpack BOOTFLOW and PHYSICSPERSISTENT to loose files in the game root.
2. Remove `PHYSICSPERSISTENT.bff`.
3. Replace `BOOTFLOW.bff` with a copy of `BOOTSPLASH.bff`.
4. Delete `vehicles\_data\effects\backfire\*.bmt`.

Generate these from this install rather than using the community "Bootfiles V7". Both archives here are dated August 2025 (local file listing), and V7 was built from someone else's copy.

### Mechanism B: `patch.bff` (cleaner, unproven)
- At boot the exe checks `Pakfiles/0015` down to `Pakfiles/0000` for a `patch.bff` and registers any it finds (static, 0x3B2A50). No such folder exists here.
- The header check accepts an unencrypted archive (static, 0x192B2E0). However, every stock archive is encrypted, so there is no local precedent.
- Patched files win on the streaming loader (0xC70670). They may not win on the plain file route (0xC29320), which returns the first registered archive.
- Which route each file type uses is unknown. No public mention of anyone using this was found.

### Mechanism C: editing stock archives in place (avoid)
Data is compressed, encrypted and covered by a CRC over the stored bytes (local test, 11,134 of 11,134 entries). All 831 `PHYSICSMENU.bff` files are also duplicated in car archives (local decode).

### Smallest experiment that proves it
Run this on a copy of the game, never the original.
- **Test A1:** apply mechanism A with no edits. Pass: the game reaches the menu with all stock cars listed.
- **Test A2:** delete one stock car's line from the loose `vehiclelist.lst`. Pass: that car disappears, and it returns when the line is restored. This needs no knowledge of physics formats.
- **Test B (side test):** a `Pakfiles/0000/patch.bff` holding one changed file, stored uncompressed and unencrypted.
  - Good candidate: a `.gdfbin` with an absurd gear ratio. Some `.gdfbin` files in PHYSICSMENU are uncompressed (local decode), so no decompressor is needed. Check that the chosen car's file is one of them.
  - Pass: the ratio of engine speed to wheel speed changes in telemetry.
  - A fail proves little, because the load route for that file type is unknown. Test B is not a stop condition.

---

## 2. Handling

### Base car
`Ford_Mustang_RTR_FD` has its own `.cdfbin`, `.edfbin`, `.gdfbin`, `.sdfbin` and `.vdfm`. The Toyota GT86 cars share gearbox and suspension files, so an edit there affects several cars (local decode).

### Files
The `.vdfm` points to all the others ([format notes](https://raw.githubusercontent.com/mikevapour/ams2-modding-docs/HEAD/docs/vehicles.md)).

| File | Controls |
|---|---|
| `.vdfm` | Which parts the car uses, wheel offsets, tyre dimensions |
| `.cdfbin` | Mass, inertia, steering, brakes, handbrake, differential, springs, aero |
| `.edfbin` | Engine torque |
| `.gdfbin` | Gear ratios |
| `.hdtbin` | Tyre (weakest documentation) |

### Parameters, in the order to try them
The order is a proposal. Keys marked (a) come from the [v1.01 chassis translation](https://raw.githubusercontent.com/RangeyRover/AMS2-CDF-File-Editor/HEAD/Translation_for_ChassisCDFbin_JDougNY_V1.01.txt), re-checked by computing the name hash.

| # | Parameter | Key bytes | Direction | Status |
|---|---|---|---|---|
| 1 | Steering lock: `SteerLockRange` | `24 30 43 CE 21 23 00`, then base, step, count (a) | 50 to 60 degrees | PC2 mods ship 35 to 60 degree files ([S15 release](https://projectcarsmoddingteam.weebly.com/news/nissan-silvia-s15-rocketbunny-v100-released-for-project-cars-2)). `SteerLockSetting` is stored separately, so check both. |
| 2 | Rear differential: spool, or clutch preload and ramps | See the rear diff block in (a) | Spool or heavy lock | Documented. Keep the spool permanently on: Hobbnob's drift mod warns of a glitch when it is switched on (search excerpt, [mod page](https://www.overtake.gg/downloads/hobbnobs-noncomp-drift-mod.19907/)). |
| 3 | Handbrake: `HandbrakePressSetting`, `BrakeTorque` | `20 52 30 1F D2`, `22 4B A4 81 7A` (a) | Up at the rear | Documented; `BrakeTorque` is per wheel |
| 4 | Engine torque and gearing | `.edfbin`, `.gdfbin` | Enough to hold wheelspin | Editors exist ([EDF](https://github.com/RangeyRover/AMS2-EDF-File-Editor), [GDF](https://github.com/RangeyRover/AMS2-GDF-Editor)) |
| 5 | Front/rear tyre width in `.vdfm` | 0x0B8 to 0x0D4 ([notes](https://raw.githubusercontent.com/mikevapour/ams2-modding-docs/HEAD/docs/vehicles.md)) | Wider front or narrower rear | Unverified that this changes grip in PC2 |
| 6 | `YawDampening`, inertia, anti-roll | `CA 88 11 AF` for yaw | Small steps | Community map mislabels this key as `AITireFalloff` (local hash check against the [map](https://raw.githubusercontent.com/RangeyRover/AMS2-CDF-File-Editor/HEAD/cdf-hex-map.xml)) |
| 7 | `DriftGrip`, `DriftSteerLockSetting`, `DriftInertia`, `DriftDiffSpool` and nine more | `DriftDiffSpool` = `6A EF 39 A8` | Experiment only | The exe reads all 13 keys (static, 0x104C55A to 0x10535F5). Whether the simulation uses them is unknown. |

- **Target feel:** more lock, a softer rear breakaway and more yaw stability. Players report the rear snapping into a spin once it lets go ([Steam thread](https://steamcommunity.com/app/378860/discussions/1/1480982338953726183)).
- **Naming keys:** each key is a hash of the upper-case parameter name (Jenkins lookup2). Script: `C:/Users/ADUPU/AppData/Local/Temp/claude/s/516897341635/scratchpad/handling/l2.js`.

### Tool
Either of these:
- [Open Madness Vehicle Tools](https://github.com/ohyeah2389/Open-Madness-Vehicle-Tools). It converts these files to text and back. Its README says it was tested with PC2 (author's statement only).
- Our own node script doing same-size overwrites. Same-size edits need no header changes ([format map](https://raw.githubusercontent.com/RangeyRover/AMS2-CDF-File-Editor/HEAD/cdf-hex-map.xml)). A parser must handle marker 0x26. The map was checked on AMS2 files only.

### Limits
- New `.hdtbin` tyres could not be made as of December 2017 ([modding team news, Dec 2017](https://projectcarsmoddingteam.weebly.com/)). Reuse a stock tyre.
- Do not tune slip curves. They are unused in PC2 because another tyre model overrides them ([OMVT README](https://raw.githubusercontent.com/ohyeah2389/Open-Madness-Vehicle-Tools/master/README.md)).

### Effort and risk
- **Effort (proposal):** the scripts are small. The real cost is driving. Seven parameter groups at about three values each is roughly 20 test cycles, each with a full restart.
- **Risk: medium.** Steering, diff and brakes are well documented; tyres are not. Extreme values may break the simulation: the exe contains the message "Physics Integrator exploded" (AVX exe, 0x1EAFEB8).

---

## 3. Cars

**Best route: a new car slot cloned from a stock car, with new file names.** Do not replace a stock car.
- New names avoid the archive-priority problem and the duplicated files (section 1).
- The route is proven. One team alone lists about 39 add-on cars for PC2 ([list](https://projectcarsmoddingteam.weebly.com/downloads---project-cars-2.html)), and all mod cars start as clones ([KAOS FAQ](https://kaosmods.weebly.com/faqstroubleshootingandguides.html)).

**Donors installed here** (local listing, `Pakfiles/Vehicles`):
- First: `Ford_Mustang_RTR_FD`.
- Next: `Mazda_MX5_Radbul`, `Ford_Mustang_66_RTR`, `Nissan_Skyline_R34_SMSR`, `Ford_Escort_Mk1`.
- `Toyota_GT86_RB`, only if its shared gearbox and suspension files are cloned too.

**Steps**
1. Copy the donor's `.crd` and `.vdfm` under new names. Point the new `.crd` at the new `.vdfm`.
2. Copy `.cdfbin`, `.edfbin`, `.gdfbin` and `.sdfbin` under new names. Point the new `.vdfm` at them.
3. Add the `.crd` path to `vehiclelist.lst`. If it is missing, the car does not appear ([Steam guide](https://steamcommunity.com/sharedfiles/filedetails/?id=2918883538)).
4. Add a RECORD block with a unique name to `driveline.rg`, before END. A reused name crashes the game (same guide).

**Unknown to settle first:** can the clone keep using the donor's stock 3D model archive, or must it carry its own loose copies? No source answers this. A PC1 thread also lists `.cdv`, `.cgp` and `.cdp` files to rename (unverified; excerpts say `.cdv` and `.cgp` changed in PC2).

**Prior art**
- Hobbnob's NonComp Drift Mod 0.4, eleven cars ([Drifted](https://www.drifted.com/project-cars-2-mods/)). Other excerpts say nine.
- KAOS Caper Monterey Stockcar, February 2023. It has a Drift version using Hobbnob's altered "flex" clutch entry in the driveline file ([KAOS](https://kaosmods.weebly.com/)).

**Tools:** an extractor plus OMVT or our own editor (section 6). No 3D software is needed for stock-bodied cars.

**Effort:** the first clone is the slow one, because the exact file set has to be found. Later cars repeat it. For scale, KAOS says a medium-to-high quality mod can take a person upwards of 50 hours, and the 3D model is only about 5% of that ([KAOS FAQ](https://kaosmods.weebly.com/faqstroubleshootingandguides.html)).

**Risk:** low to medium. The menu image for a new car is undocumented, so expect a blank or borrowed one.

---

## 4. Track

| Level | Feasibility | Why |
|---|---|---|
| 0. Use an existing venue | Works now | See picks below |
| 1. Tweak a venue | Plausible, no published PC2 example | `.trd`, `.aiw`, `triggers.xml` and `.env.xml` are readable text or documented ([format list](https://raw.githubusercontent.com/ohyeah2389/Open-Madness-Track-Tools/master/OMTT%20Docs/Notes/File%20Format%20Listing.md), mostly AMS2-based) |
| 2. New layout in a venue | Not recommended | The stock scene file is undocumented and the track toolkit has no importer by design ([author's post](https://forum.reizastudios.com/threads/open-madness-track-tools.36571/)) |
| 3. Wholly new track | Possible, thinly proven | A full Blender toolchain exists ([README](https://raw.githubusercontent.com/ohyeah2389/Open-Madness-Track-Tools/master/README.md)). The one released PC2 add-on track found is self-reported and seems to be a conversion ([pc2-tracks](https://github.com/Z0MB1XCAT/pc2-tracks)). |

### Level 0 picks
- Recommended by players and writers: Brno, Sakitto, Mojave Sidewinder, Oschersleben ([Steam](https://steamcommunity.com/app/378860/discussions/1/1780514838718138331/), [Drifted](https://www.drifted.com/project-cars-2-track-list/)).
- Local archives: `Sakitto` and `Mojave` by name. `moravia` is probably Brno and `Anhalt_C_Circuit` probably Oschersleben C (inferred from names).

### Level 1 tweaks, easiest first (proposal)
1. **Turn off cut-track penalties.** The exe has a track property "Cut track disabled" (`pCARS2.exe`, file offset 31971800). Mechanism A makes all 161 `.trd` files loose, so this is one text edit. Untested.
2. **Move or add cones** in the track's `.env.xml` ([format list](https://raw.githubusercontent.com/ohyeah2389/Open-Madness-Track-Tools/master/OMTT%20Docs/Notes/File%20Format%20Listing.md)). The venue must already have that cone model.
3. **Change a surface's grip type** in the `.csm` collision file. Surfaces include LOWGRIPROADS and ICEROAD ([cooker README](https://raw.githubusercontent.com/ohyeah2389/Open-Madness-Track-Tools/master/PhysicsMeshCooker/README.md)). The names are not checked against PC2 data.

Do not plan on `GripBase`. It is an AMS2 field and appears in neither PC2 exe.

### Level 3 needs
- Blender 4.0+, someone to model the course, and Open Madness Track Tools v0.3.0 or later. Earlier versions wrote faulty archives ([releases](https://github.com/ohyeah2389/Open-Madness-Track-Tools/releases)).
- The toolkit's PC2 shader database. Turn off its AMS2 v1.7 AI-line fields (proposal).
- Our own packaging. Its packer writes an AMS2 layout; PC2 has five seasonal archive sets (AUT, SPR, SUM, WIN, SNO; local listing).
- A line `Tracks\Name\@Name.trd` in `tracklist.lst`, plus files in about six folders ([tutorial](https://raw.githubusercontent.com/ohyeah2389/Open-Madness-Track-Tools/master/OMTT%20Docs/Tutorial.md)).
- Patience. The engine reports no errors, and bad materials hang loading at about one third (AMS2, [thread](https://forum.reizastudios.com/threads/open-madness-track-tools.36571/)).

**Recommended route:** Level 0 while tuning, then Level 1 item 1 on one short venue. After the cars work, try Level 3 as a flat paved pad with a few walls and only basic materials. Build the real course only if the pad loads.

---

## 5. Debugging path

### Launch switches
Names were found in the exe (static). Effects are untested unless noted.

| Use | Switch | Note |
|---|---|---|
| Yes | `-windowed`, `-windowsize` | Try `-windowsize=1280,720` first; the parser accepts `=` and `,` (0xB63A40) |
| Yes | `-skipcrowds` | Also reported by PC2 users ([thread](https://forum.reizastudios.com/threads/official-list-of-startup-commands.23104/)) |
| Yes | `-devcameras` | Linked to the free-camera code |
| Later | `-looseloadtext` | Text files try disk first (0x155E1A0); may help with car names |
| Try once | `-runTest=0` | Starts an internal "CustomRace" script that may not ship |
| No | `-noMsgBox` | By its name it may hide the CRC error box we want to see |
| No | `-log` | The value is read and never used |
| No | `-forceLevel`, `-configDetail` | Graphics settings, not track loading |

`FinalModeConfig.xml` with `Dev_Mode="1"` does nothing. Neither exe contains its name or that option.

### Logs and error output
- **CRC box:** "CRC error loading file: ..." means a bad archive entry (AVX exe, 0xC6E230).
- **Physics trace:** `LiveTrace.txt` looks switchable.
  - Set the integer at offset 0x420 of `vehicles\physics\physicstweaker.mrdf` to 1 ([field notes](https://raw.githubusercontent.com/RangeyRover/AMS2-MRDF-Editor/HEAD/Translation_for_Physicstweaker_MRDF.txt); flag test at AVX exe 0xF758B9).
  - Untested, and the 0x30-byte header behind that offset is inferred. The output folder is unknown, so search by name.
- **Crash files:** search for `MWLDumpFnl.dmp`, `MWLDumpSessionFnl*.dmp.txt`, `MWLBugSplat*.dmp.txt` and a `dbgSession` folder. PC2's base path for these was not found.
- **No load log exists.** Find a bad file by elimination.

### Telemetry (main instrument)
Shared memory `$pcars2$` ([CREST2 source](https://github.com/viper4gh/CREST2)), 20,576 bytes, version field must read 9. Offsets come from [SharedMemory.h](https://raw.githubusercontent.com/viper4gh/CREST2/master/SharedMemory.h), and the total size matches the AVX exe.

| Field | Offset | Field | Offset |
|---|---|---|---|
| mSpeed | 6848 | mTyreRPS | 7040 |
| mThrottle | 6864 | mTyreSlipSpeed | 7056 |
| mSteering | 6872 | mTyreGrip | 7088 |
| mOrientation | 6908 | mTyreTreadTemp | 7200 |
| mLocalVelocity | 6920 | mSequenceNumber | 7320 |
| mAngularVelocity | 6944 | mHandBrake | 7404 |

- In game: Options > System > Shared Memory = "Project CARS 2" ([MOZA guide](https://support.mozaracing.com/en/support/solutions/articles/70000628474-project-cars-2)). UDP can stay off.
- Discard samples where mSequenceNumber is odd or changes during the read.
- mTyreSlipSpeed and mTyreGrip are marked obsolete, but the exe still writes them (0x166300). One lap will show whether they are live.

**Drift measures (derived)**
- Slip angle: `atan2(localVel[0], |localVel[2]|)`, ignored below 5 m/s.
- Yaw rate: `angularVelocity[1]`.
- Rear slip ratio: (wheel speed − car speed) / car speed. Calibrate tyre radius while coasting straight.
- Real steering lock: at walking pace on full lock, `atan(wheelbase × yaw rate / speed)` (proposal).
- Axis signs and mTyreRPS units need calibrating on the first run.

### Repeatable test loop
1. Log the test ID, file, field, old value, new value and file hash. Change one thing per test.
2. Restart the game fully. The exe has a "Using cached physics file" path (0xF71062).
3. Note the first stage that fails: menu, car listed, car preview, track load, first 10 seconds.
4. Fix the conditions: one car, one track, no AI, fixed weather and time, damage and tyre wear off, same assists.
5. Drive the same script: straight pull and coast, steady circle, handbrake entry, 30-second drift, left-right transition.
6. Do 3 to 5 runs each of baseline and mod. Accept a change only if it exceeds the baseline's own spread.

### Symptom to first suspect

| Symptom | Check first |
|---|---|
| Car not listed | `vehiclelist.lst` line, folder nesting ([KAOS FAQ](https://kaosmods.weebly.com/faqstroubleshootingandguides.html)) |
| Crash loading the car | `driveline.rg` entry, bootfiles version (same source) |
| CRC box | Our archive's CRC or the wrong bytes |
| Loads, drives wrongly | Physics values |
| Track hangs near one third | Materials, leftover files, lower-case file names (AMS2, [notes](https://raw.githubusercontent.com/ohyeah2389/Open-Madness-Track-Tools/master/OMTT%20Docs/Notes/Open%20Questions%20and%20Notes.md)) |

---

## 6. Tools to obtain

Nothing has been downloaded. Each download needs the user's approval. Licences come from the first research pass and were not re-checked.

| Tool | URL | Licence / size | Why | What we could write instead |
|---|---|---|---|---|
| PCarsTools 1.1.4 | https://github.com/Nenkai/PCarsTools | MIT; early zips about 1.2 MB | Unpacks archives. Needs .NET 6 and `oo2core_7_win64.dll`, which it does not include | **Yes, preferred.** Our node decoder already lists and decrypts. It lacks only Oodle decompression |
| Open Madness Vehicle Tools | https://github.com/ohyeah2389/Open-Madness-Vehicle-Tools | GPL-3.0-or-later; size not noted | Physics files to text and back. Needs Python 3.10+ | Yes, for same-size edits |
| Open Madness Track Tools v0.3.0+ | https://github.com/ohyeah2389/Open-Madness-Track-Tools/releases | GPL-3.0-or-later (cooker MIT); size not checked | New track, collision, archive writer | Archive writer yes; exporter no |
| Blender 4.0+ | https://www.blender.org/download/ (vendor site, not opened here) | Not checked | Level 3 track only | No |
| Python 3.10+ | https://www.python.org/downloads/windows/ (vendor site, not opened here) | Not checked | Only if we use the two Madness toolkits from source | Avoid by using node |
| JSGME | https://www.overtake.gg/downloads/jsgme-mod-enabler.13803/ | Not checked | Installs and removes mod folders | **Yes, preferred:** a PowerShell copy/restore script with a manifest |
| Bootfiles V7.0.0.0 | https://projectcarsmoddingteam.weebly.com/downloads---project-cars-2.html | Not stated | Fallback if our generated bootfiles fail | **Yes, preferred:** generate from this install |

**The one hard dependency is an Oodle decoder.** Almost all entries are Oodle-compressed (607,228 of 610,562, local decode). Small physics files use a variant that the open-source ooz decoder does not accept.
- **Proposal:** call the game's own `oo2core_4_win64.dll` from the working copy, using a small C# wrapper inside PowerShell. That needs no download. Untested.
- Do not fetch `oo2core_7` from a DLL download site.

**Not needed:** QuickBMS, the BFF renaming tool, AMS2CM, BM3 Garage and the telemetry apps.

**Worth reading in a browser:** Hobbnob's mod page and the RaceDepartment PC2 modding thread. Both block automated reading.

---

## 7. Backup and rollback

1. **Leave the original game folder untouched for good.** It and Documents both sit under OneDrive (local paths), which could sync or restore files mid-test. That OneDrive would actually cause trouble is an inference.
2. **Make a working copy outside OneDrive**, for example `C:/PC2Mod/game`. Size and free disk space were not measured, so check first.
3. **Write a hash list** of every file in the working copy before the first change.
4. **Back up `Documents/Project CARS 2`** with OneDrive paused. It holds saves, settings and tuning setups (local listing). The copy and the original would share this folder, so restore it before going back to the stock game.
5. **Keep pristine `BOOTFLOW.bff` and `PHYSICSPERSISTENT.bff`** outside the game tree. They are the only stock files mechanism A changes.
6. **Install by script.** Record every file added or replaced. Rollback deletes the added files, restores the two archives, then checks the hashes.
7. **Do not touch:**
   - `build.dat`, which is compared with the exe at start (AVX exe, 0x39F575).
   - The 249 archives mirrored in `TOCFiles/*.toc` (local comparison): livery, GUI, Dir and similar.
   - The Steam and licensing files.
8. **Move our scripts out of the temp scratch folder** to a permanent place before starting.

---

## 8. Build plan

| Step | Do | Go if | If not |
|---|---|---|---|
| 0 | Get the user's OK to copy the game, run it, and download anything | Yes given | Stop |
| 1 | Make the backup and working copy. Launch it unmodified | It boots and the RTR FD drives on a short track | Fix the copy first; do not mod |
| 2 | Write the telemetry logger. Record 3 to 5 baseline runs | Version reads 9, axis signs settled, run-to-run spread known | Fix the logger |
| 3 | Finish the extractor with Oodle. Unpack the two boot archives | 601 and 638 files, all sizes match the tables | Use PCarsTools |
| 4 | **Test A1, then A2** | Menu loads; the deleted car vanishes and returns | Use a dummy copy instead of removing PHYSICSPERSISTENT, then test each archive alone, then Bootfiles V7. **If all fail, stop the project here** |
| 5 | Test B (`patch.bff`), optional | The changed ratio shows in telemetry | Carry on with mechanism A |
| 6 | Clone the RTR FD with new names and identical physics | New menu entry loads and matches baseline within spread | Add loose copies of the donor's files; re-check the `driveline.rg` entry |
| 7 | Change only steering lock on the clone | Measured lock changes | Wrong field or wrong file; check the `.vdfm` pointers |
| 8 | Switch on the physics trace | `LiveTrace.txt` appears | Drop it; use telemetry only |
| 9 | Tune table items 2 to 6, one at a time | 30-second drift held on 3 of 3 runs, and fewer spins than stock | Revert to the last good build |
| 10 | Set one Drift* key to an extreme value | Clear effect: add it to tuning | No effect: drop all 13 |
| 11 | Clone two more donors | Each loads and passes the same script | Ship with the RTR only |
| 12 | Track Level 1: one `.trd` edit | The change is visible in game | Stay on stock venues |
| 13 | Track Level 3: flat test pad | Loads 5 of 5 times and the car sits on the surface | Stop track work; keep Level 0 and 1 |
| 14 | Build the real drift course | User is happy with the pad | n/a |

Keep one list each for cars, tracks and drivelines, and merge every mod into them. Published guides disagree on order: cars go before bootfiles ([KAOS FAQ](https://kaosmods.weebly.com/faqstroubleshootingandguides.html)), but the Hungaroring track goes after ([pc2-tracks](https://github.com/Z0MB1XCAT/pc2-tracks)). Owning one merged set should avoid the conflict (proposal).

---

## 9. Open questions and unverified points

**Loading**
- Nothing has been run. All exe findings are static and mostly from the AVX exe, so test with that one.
- Not known: which archives must exist at boot, whether `patch.bff` is registered before the boot archives, and what happens after the CRC box.
- Unverified: small stock archives work as dummies, and repacked archives are refused by the game. Both rest on [forum pages](https://www.racedepartment.com/threads/project-cars-2-modding-discussions.141370/) that block automated reading.

**Handling**
- No PC2 physics file has been fully decoded here. The stock drift cars' real lock, diff and tyre values are unknown.
- Unverified: the Radbul's 60-degree lock, changing grip through `.hdtbin` width, and the ice-front/snow-rear tyre trick.
- Not known: whether the 13 Drift* keys affect normal driving. Next step: search the unpacked RTR and Radbul files for those keys.

**Cars**
- Not known: the minimum file set for a PC2 clone, how menu images are supplied, and whether a clone can borrow the donor's 3D archive.
- One user's mod clashed with Spirit of Le Mans cars until the bootfiles were updated (search excerpt). This install is that edition, so generated bootfiles are the safer choice.

**Track**
- No published PC2 mod was found that changes cones, grip, track limits or layout.
- No drift track mod was found for PC1, PC2 or AMS2.
- No independent confirmation exists that a toolkit-built track, or the Hungaroring add-on, runs in PC2.
- The toolkit's own documents disagree on whether loose material files work with packed tracks.

**Debugging**
- Unverified: the earlier PowerShell logger self-test. Its script no longer exists, so write a new one.
- Not known: whether a drift game mode ever works. The names SoloDrift and TandemDrift are in the exe with no direct code reference, so do not plan on drift scoring.