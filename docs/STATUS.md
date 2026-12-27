# Where the work stands (27 December 2026, 04:00)

Read this first when picking the work up again. Then read `docs/HANDOFF.md` (rules and decisions) and `kit/CONTRACT.md` (kit format and design choices).

**Nothing has been installed or run in the game yet.** The owner wants all offline work finished first, then one combined test session. The save is backed up in `backup/save-2026-12-26` (on the PC only).

## Finished and checked
- **Tracks, 27 December, 12:30:** the game listed Drift Long Beach but not Drift Leipzig, because its donor belongs to an add-on. Leipzig is out, **Drift Silverstone** (Becketts, no add-on) takes its place. On both tracks the car now starts on the road 50 m before the START gate instead of in the pits. Not driven yet. Reasons and course: `docs/track.md`
- Archive reader and writer, physics codec, mesh writer, preview renderer, car builder, seven car specs, Drift Long Beach
- Installer and telemetry: 25 of 25 and all self-tests pass; stock files came back identical after simulated errors and kills
- Gold mesh wheels for the F40. The normal build uses a plain gold of the game. Our own brushed gold is ready in the builder, in two ways, off by default: `tools/build-cars.js --gold 1` or `2`. The guided session offers it at the end (`kit/f40/wheel-material/README.md`)
- Three F40 liveries, in the car build; the eight stock ones show the plain red car with the kit in the menu
- **F40 kit v4 (27 December, 04:00), what is built now.** The points left open in the v3 review are done: the rear fender is cut open behind the wheel, so the wide tyre shows from behind (about 3.5 times as much of it as in v3, straight from behind); the sill grows out of the front fender and has a real sunk duct; the rear fender's edge on the door is straight; the stock wing posts are black in all three liveries; the white livery has a red field on the door instead of stripes that broke off. The black livery now has a lime kit, because a matt black kit could not be seen. Closest in the real-suspension sweep: 9.6 mm (limit 5). Kit check, sweep, test-mesh, livery check (294 checks), test-tune, test-track, test-telemetry, test-install (25 of 25), test-session (45 of 45), menu check, f40-steps and gold builds pass. test-telemetry failed once when seven other tests ran beside it (a timing check); alone it passes
- F40 kit v3 (26 December, 23:55), wilder than v2: wing fins growing out of the rear fenders, higher fenders, wedge nose with fangs, black covers inside the arches. In `kit/f40`, `build/kit/f40`, `build/cars` and `build/menu`. Kit check, real-suspension sweep (9.6 mm at the closest, limit 5), test-mesh, livery check, test-tune and menu check pass. One known exception, the arch covers: `kit/f40/README.md`, Clearance
- F40 kit v3, second check (27 December, 00:30) with separate code: mirrors, mesh rules, clearance, lights, near against far and the built car hold. Two small faults in `flares.js` fixed and everything that depends on it rebuilt: the vent and intake boxes in the fenders had no outer sides, so one could look through them from the wheel arch, and the slots under the fender louvres had no floor facing up
- On-screen track maps (optional patch in `build/patch`), road noise record, menu picture import

## Checked earlier
- (checked 22:25) names with spaces; track numbers 170 and 171
- (checked 22:25) Power formula, new easy MX-5 (581 Nm, 380 hp), `tools/tune.js`

## Final build, in this order
1. (done 22:30) the car builder takes the liveries, a `menuPower` key and 32-bit torque values
2. `node kit/f40/build-kit.js`, then `node kit/f40/sweep/sweep.js` (must say "room OK")
3. `node --no-warnings --experimental-ffi tools/livery.js`, then copy `kit/f40/livery/preview/menu_1..3.png` to `cars/Drift_F40/`. `node kit/f40/build-kit.js --menu` draws the plain `menu.png` there, which puts the kit on the stock liveries too.
4. `tools/build-cars.js` (all cars), `tools/track-build.js` if the courses changed (last built 27 December, 12:30)
5. `tools/menu-assets.js cars`, then `tracks`, then `check`
6. All tests: test-mesh, test-track, test-install (in parts), test-session, test-tune, livery check, kit check. test-telemetry alone, because it measures times. If `build/tests/f40-steps/make.js` was run, run it once more with 4: that is the normal build
7. `node tools/install.js --dry-run --stage A1`, then `cars` and `all`, on the real folder

## Before the first real install
Copy `Pakfiles/BOOTFLOW.bff` and `Pakfiles/PHYSICSPERSISTENT.bff` (26 MB) to a place outside the game folder. While the mod is installed, `_DriftMod/backup` holds the only other copy. Never delete `backup/` or run `git clean` while the mod is installed.

`extracted/` and `build/` are not in the repo; `README.md` says how to recreate them from the game's own files.
