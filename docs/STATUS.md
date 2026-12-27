# Where the work stands (26 December 2026, 22:25)

Read this first when picking the work up again. Then read `docs/HANDOFF.md` (rules and decisions) and `kit/CONTRACT.md` (kit format and design choices).

**Nothing has been installed or run in the game yet.** The owner wants all offline work finished first, then one combined test session. The save is backed up in `backup/save-2026-12-26` (on the PC only).

## Finished and checked
- Archive reader and writer, physics codec, mesh writer, preview renderer, car builder, seven car specs, Drift Long Beach
- Installer and telemetry: 25 of 25 and all self-tests pass; stock files came back identical after simulated errors and kills
- Gold mesh wheels for the F40 (stock colours on; own brushed gold ready behind `wheels.finish`)
- Three F40 liveries, not yet merged into the car build
- On-screen track maps (optional patch in `build/patch`), road noise record, menu picture import

## Built, being checked
- (checked 22:25) Drift Leipzig as an add-only build; names with spaces; track numbers 170 and 171
- (checked 22:25) Power formula, new easy MX-5 (581 Nm, 380 hp), `tools/tune.js`
- F40 kit v2: all parts done, being assembled; then geometry, design and built-car checks

## Final build, in this order
1. (done 22:30) the car builder takes the liveries, a `menuPower` key and 32-bit torque values
2. `node kit/f40/build-kit.js`
3. `node --no-warnings --experimental-ffi tools/livery.js`, then copy `kit/f40/livery/preview/menu_1..3.png` to `cars/Drift_F40/`. A plain `menu.png` there puts the kit on the stock liveries too.
4. `tools/build-cars.js` (all cars), `tools/track-build.js` if the courses changed
5. `tools/menu-assets.js cars`, then `tracks`, then `check`
6. All tests: test-mesh, test-track, test-install (in parts), test-telemetry, test-tune, livery check, kit check
7. `node tools/install.js --dry-run` for every stage on the real folder

## Before the first real install
Copy `Pakfiles/BOOTFLOW.bff` and `Pakfiles/PHYSICSPERSISTENT.bff` (26 MB) to a place outside the game folder. While the mod is installed, `_DriftMod/backup` holds the only other copy. Never delete `backup/` or run `git clean` while the mod is installed.

`extracted/` and `build/` are not in the repo; `README.md` says how to recreate them from the game's own files.
