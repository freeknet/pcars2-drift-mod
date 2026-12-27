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

How the game loads files (read from the exe; the mod built on it runs, see docs/game-results.md)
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

PACKAGING DECISION (19:25, from docs/loader-notes.md, checked twice in the code; cars built this way run in the game)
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
- Tracks: `tools/track-*.js`, `tracks/Drift_Silverstone.*` (it replaced Drift Leipzig, see `docs/track.md`), `tracks/Drift_Long_Beach.json`
- On-screen maps: `tools/menu-assets.js`
- Power and tuning: `tools/tune.js`
- Liveries: `kit/f40/livery/`
- Installer and telemetry check: `tools/install.js`, `tools/telemetry.js`, their tests, `docs/install.md`, `docs/testing.md`
Run slow test suites in independent parts at the same time where that is safe, and keep your own check scripts to about a minute.

## OneDrive (checked 27 December, 00:18)

OneDrive runs on this PC, as `OneDrive.Sync.Service.exe`, and is signed in. An earlier note here or in the chat that it was not running is wrong: that check looked for the old name `OneDrive.exe`. Files in the game folder and in `_DriftMod/build` report sync state 4 (waiting to upload). Over 20 seconds it moved no data. Pause it before every install and test; `tools/session.js` asks for that and looks for both names.

## F40 v4: open points (27 December, 04:00)

The three points that v3 left open are done and built: the open rear fender, the black wing posts, the straight door edge with a white livery that no longer breaks off there.

For the owner to decide:
- The black livery has a lime kit on a matt black body. It is bold on purpose: a black kit on the black car could not be seen. A calm grey is one line in `kit/f40/livery/designs.js` (`kit: { colour: [120, 124, 130], gloss: 110 }`), then the final build again.

Look at these first in the game:
1. The front tyre passes through the stock inner arch, and so through our black cover, from about 5 degrees of steering at normal ride height (22 to 50 mm deep between 10 and 60 degrees, on the stand-in body). Not fixable on our side.
2. The open corner behind the rear wheel. The black cover there must hide the stock flank and bumper. If red shows, the cover (`FLARE_LR_LINER` in `parts/flares.js`) has to go further out.
3. The wing posts. Which area of the livery sheet is their inner side is a guess (`POSTS` in `livery/sheet.js`).
4. The kit against the real body, wherever the two meet. The list is in `kit/f40/README.md`, "Only the game can settle".

Our renderer draws faces seen from behind, so it hides holes. When looking for them, use `leak.js` and `pic.js` in `kit/f40/notes` as a pattern (written for a scratch folder, paths need changing).

Small, not touched: `tools/test-install.js` refuses a scratch folder whose path merely begins with the game folder's path. `test-session.js` had the same fault and is fixed.

## Ready for the game test (27 December, 05:15)

- v4 passed its geometry, car and design checks, and a full rehearsal of the guided session, install and removal on a copy with real archives (all 4792 files identical afterwards; only folder time stamps differ).
- After that rehearsal, two small changes: the front of the black cover behind the rear wheel stands 10 mm further out (`COVER.out` in `kit/f40/parts/flares.js`), because the real body may be fatter than our stand-in; and `uninstall.cmd` says when it stopped half-way. The kit, liveries, cars and menus were built again and every test was run again: installer 25 of 25, session (all groups), tuning, tracks, telemetry, mesh, livery, menus, sweep, built car 3436 checks. The rehearsal itself was not repeated.
- Next: the owner runs `test.cmd`. Look first behind the rear wheel, low from the side, on the white car: body colour there means the cover has to go out further (it now has about 20 mm left to the tyre). Then the front arches while steering.
