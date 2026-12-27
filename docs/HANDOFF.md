# Drift mod: working facts (2026-12-26)

Rules for anyone working here
- Write only inside `_DriftMod/`. Never change, add or delete a file elsewhere in the game folder. Never launch the game.
- Leave Steam and licensing files alone (steam_api*, steam_emu.ini, *.cdx). Do not research them.
- Keep every car's and track's stock `DLC ID` exactly as it is, in clones too. Prefer donors whose `DLC ID` is empty.
- No downloads and no installs. Node 26 is available; Python is not. Use `node --no-warnings --experimental-ffi` for tools that call DLLs.

What works (proven here)
- `tools/bff.js`: `list <bff> [regex]`, `extract <bff> <outdir> [regex]`. Paths are relative to the game folder. CRC and size checked.
- `tools/shcb.js`: reads and rebuilds .cdfbin .edfbin .gdfbin .sdfbin .tbfbin .hdtbin. `node tools/shcb.js <file>` prints text. API: parse, build, setValue, toText, hash, label. `tools/test-shcb.js`: 938 of 938 stock files rebuild byte-identical.
- Unpacked already: `extracted/BOOTFLOW`, `extracted/PHYSICSPERSISTENT`, `extracted/PHYSICSMENU`, `extracted/PHYSICSBOOTFLOW`.

How the game loads files (read from the exe, not yet run)
- Registered archives first, disk second. A loose file under a path that no archive holds is used automatically.
- Lists needed for a new car or track sit in BOOTFLOW.bff (vehiclelist.lst, tracks/_data/tracklist.lst, .crd, .trd) and PHYSICSPERSISTENT.bff (driveline.rg, .vdfm, .hdtbin). Community "bootfiles" recipe: unpack both to the game root, remove PHYSICSPERSISTENT.bff, replace BOOTFLOW.bff with a copy of BOOTSPLASH.bff, delete vehicles/_data/effects/backfire/*.bmt.
- PHYSICSMENU.bff holds chassis, engine, gearbox, suspension and turbo files. Car archives hold second copies. New names avoid both.
- driveline.rg records match a car by upper-case car name. .vdfm = 0x1D0 header area, then a string table with a fixup list (see docs/research-brief.md section 2 for sources).
- Precedent for two cars in one folder: vehicles/audi_r18_2016/ holds audi_r18_2016.crd and audi_r18_lm2016.crd.

Stock drift cars: Ford_Mustang_RTR_FD and Mazda_MX5_Radbul (Vehicle Class "Drift"). The RTR FD already has SteerLockRange 71.
Full research: docs/research-brief.md

Added while the build was running
- Car meshes (.meb) whose position section starts 14 00 00 00 have a deliberately scrambled X coordinate. That is a protection on licensed models. Do NOT work out or undo it. Copy those files whole and treat them as opaque; new parts are our own meshes with plain positions (section 02 00 00 00).
- Open Madness Track Tools notes (AMS2) say .bmt materials only work from inside a .bff, not loose on disk; loose materials must be .mtx. Not checked on PC2. This matters for any car built from loose files, so prefer recipes that leave stock materials in their stock archive.
- Shared kit files: kit/CONTRACT.md (part format), kit/f40/stance.json (F40 wheel position and size), tools/render.js (preview PNGs, stable).
- docs/loader-notes.md, docs/menu-assets.md and tools/bff-pack.js are being written by a separate team; check whether they exist and use them before deciding how a car or track is packaged.
- This folder is a git repo. Do not run git commands that change it (add, commit, checkout, stash, reset); the lead commits finished work. extracted/, build/, backup/ and runs/ are ignored.

PACKAGING DECISION (19:25, from docs/loader-notes.md, checked twice in the code, not yet run in game)
- A car whose main or cockpit archive is missing probably never finishes loading. So every car must ship <clone>.bff and <clone>_cockpit.bff, plus <clone>_Livery.bff. In tools/build-cars.js the --archives recipe must be the DEFAULT; the all-loose recipe must need an explicit experimental flag.
- Archive names come from the .crd file name.
- A car with added kit parts must NOT ship <clone>.vhf.bml: the game reads it first and would ignore the edited .vhf.
- Tracks: the same applies to the plain, season and physics archives of a new track key.
- Our own archives come from tools/bff-pack.js (--stream for cars and tracks; { sector: 16 } from code for livery archives).
- docs/car-cloning.md still says a missing archive is harmless; that is wrong and needs correcting.

## Restarted agents: read this (26 December 2026, 21:45)
The work was paused at 20:15 and restarted at 21:45. If your brief matches a row below, an earlier agent already began it and was cut off without reporting. Read its files first, judge them on their merits (they are unchecked and may stop half-way through an idea), keep what is good and carry on from there. Do not start from zero, and do not assume a draft is correct.
- Fenders and rear: `kit/f40/parts/flares.js`, `rear.js`; pictures `kit/f40/preview/v2-fend-*.png`
- Front, sides, roof: `kit/f40/parts/front.js`, `skirts.js`, `roof.js`
- Tracks: `tools/track-*.js`, `tracks/Drift_Leipzig.*`, `tracks/Drift_Long_Beach.json`
- On-screen maps: `tools/menu-assets.js`
- Power and tuning: `tools/tune.js`
- Liveries: `kit/f40/livery/`
- Installer and telemetry check: `tools/install.js`, `tools/telemetry.js`, their tests, `docs/install.md`, `docs/testing.md`
Run slow test suites in independent parts at the same time where that is safe, and keep your own check scripts to about a minute.

## OneDrive (checked 27 December, 00:18)

OneDrive runs on this PC, as `OneDrive.Sync.Service.exe`, and is signed in. An earlier note here or in the chat that it was not running is wrong: that check looked for the old name `OneDrive.exe`. Files in the game folder and in `_DriftMod/build` report sync state 4 (waiting to upload). Over 20 seconds it moved no data. Pause it before every install and test; `tools/session.js` asks for that and looks for both names.

## F40 v3: open points (27 December, 00:35)

The v3 kit is checked and built. Next, at full speed after 02:40:
1. Open the rear fender behind the wheel (behind z 1.45, below y 0.50) so the wide tyre shows from behind: v3 shows less of it than v2. Needs a carbon lip, a moved or smaller flank vent, a closed bumper corner at z 1.98, a black cover over the stock flank, near and far, then every check again. Mock-up: `kit/f40/notes/mock-open-rear-own2-v3.png` (an idea, not the kit).
2. In our three liveries: paint the stock wing posts black and remove the stripes on them.
3. Straighten the front edge of the rear fender on the door, or end the white livery's stripe before it.

Known and not fixable on our side: the front tyre passes through the stock inner arch, and so our black cover, from about 5 degrees of steering at normal ride height (22 to 50 mm deep between 10 and 60 degrees, on the stand-in body). Look at this first in the game. Our renderer draws faces seen from behind, so it hides holes; use `leak.js` and `pic.js` in `kit/f40/notes` as a pattern (written for a scratch folder, paths need changing) when looking for them.
