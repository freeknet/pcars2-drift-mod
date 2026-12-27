# Where the work stands (26 December 2026, 22:25)

Read this first when picking the work up again. Then read `docs/HANDOFF.md` (rules and decisions) and `kit/CONTRACT.md` (kit format and design choices).

**Nothing has been installed or run in the game yet.** The owner wants all offline work finished first, then one combined test session. The save is backed up in `backup/save-2026-12-26` (on the PC only).

## Finished and checked
- Archive reader and writer, physics codec, mesh writer, preview renderer, car builder, seven car specs, Drift Long Beach
- Installer and telemetry: 25 of 25 and all self-tests pass; stock files came back identical after simulated errors and kills
- Gold mesh wheels for the F40 (stock colours on; own brushed gold ready behind `wheels.finish`)
- Three F40 liveries, in the car build; the eight stock ones show the plain red car with the kit in the menu
- F40 kit v3 (26 December, 23:55), wilder than v2: wing fins growing out of the rear fenders, higher fenders, wedge nose with fangs, black covers inside the arches. In `kit/f40`, `build/kit/f40`, `build/cars` and `build/menu`. Kit check, real-suspension sweep (9.6 mm at the closest, limit 5), test-mesh, livery check, test-tune and menu check pass. One known exception, the arch covers: `kit/f40/README.md`, Clearance
- F40 kit v3, second check (27 December, 00:30) with separate code: mirrors, mesh rules, clearance, lights, near against far and the built car hold. Two small faults in `flares.js` fixed and everything that depends on it rebuilt: the vent and intake boxes in the fenders had no outer sides, so one could look through them from the wheel arch, and the slots under the fender louvres had no floor facing up
- On-screen track maps (optional patch in `build/patch`), road noise record, menu picture import

## Built, being checked
- (checked 22:25) Drift Leipzig as an add-only build; names with spaces; track numbers 170 and 171
- (checked 22:25) Power formula, new easy MX-5 (581 Nm, 380 hp), `tools/tune.js`

## Final build, in this order
1. (done 22:30) the car builder takes the liveries, a `menuPower` key and 32-bit torque values
2. `node kit/f40/build-kit.js`, then `node kit/f40/sweep/sweep.js` (must say "room OK")
3. `node --no-warnings --experimental-ffi tools/livery.js`, then copy `kit/f40/livery/preview/menu_1..3.png` to `cars/Drift_F40/`. `node kit/f40/build-kit.js --menu` draws the plain `menu.png` there, which puts the kit on the stock liveries too.
4. `tools/build-cars.js` (all cars), `tools/track-build.js` if the courses changed
5. `tools/menu-assets.js cars`, then `tracks`, then `check`
6. All tests: test-mesh, test-track, test-install (in parts), test-telemetry, test-tune, livery check, kit check
7. `node tools/install.js --dry-run` for every stage on the real folder

## Before the first real install
Copy `Pakfiles/BOOTFLOW.bff` and `Pakfiles/PHYSICSPERSISTENT.bff` (26 MB) to a place outside the game folder. While the mod is installed, `_DriftMod/backup` holds the only other copy. Never delete `backup/` or run `git clean` while the mod is installed.

`extracted/` and `build/` are not in the repo; `README.md` says how to recreate them from the game's own files.
