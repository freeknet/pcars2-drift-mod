# Where the work stands (26 December 2026, 20:15)

Read this first when picking the work up again. Then read `docs/HANDOFF.md` (rules and decisions) and `kit/CONTRACT.md` (kit format and design choices).

**Nothing has been installed or run in the game yet.** The owner wants all offline work finished first, then one combined test session. The save is backed up in `backup/save-2026-12-26` (on the PC only).

## Finished and checked
- Archive reader and writer, physics codec, mesh writer, preview renderer
- Seven drift car specs and the car builder (copied archives by default, so loading should not hang)
- Drift Long Beach track, F40 handling, menu pictures
- First F40 widebody kit: commit 7530b45 is a complete, working version to fall back to

## In progress when this was written (files may be half-edited)
| Work | Files | Done when |
|---|---|---|
| F40 restyle after the design review: lower wing (`wing.js`), rounder fenders, shorter diffuser, no canards over the headlights, lower scoop, a stand-in body with windows for pictures | `kit/f40/parts/`, `kit/f40/standin.js`, `kit/f40/build-kit.js` | `node kit/f40/build-kit.js` passes and `final-*.png` are redrawn |
| Fit the kit to the car, plus four staged F40 tests | `tools/build-cars.js`, `tools/vdfm.js`, `cars/Drift_F40.json`, `build/tests/f40-steps/` | Drift_F40 builds with an edited `.vhf`, no `.vhf.bml` |
| Gold mesh wheels, polished lip (style: instagram.com/p/CzMpnWaStGx) | `kit/f40/parts/wheels.js`, `kit/f40/materials.json`, `kit/f40/wheel-material/` | ten Y-shaped arms, checks pass |
| Drift Leipzig as an add-only build, track numbers of 214 or lower, readable names | `tools/track*.js`, `tracks/`, `docs/track.md` | both tracks build and pass `tools/test-track.js` |
| On-screen track maps, road noise record, F40 menu picture | `tools/menu-assets.js`, `build/patch/`, `docs/menu-assets.md` | optional patch ready |
| Power figures check and a quick tuning tool | `cars/*.json`, `tools/tune.js`, `docs/tuning.md` | docs and formula agree |
| Three F40 liveries: red, white, matt black | `tools/livery.js`, `kit/f40/livery/` | files and manifest in `build/livery/` |
| Installer and telemetry check | `tools/install.js`, `tools/telemetry.js`, their tests | tests pass, docs match |

## Then
1. Merge the liveries and the wheel material into the car build, rebuild everything, run every test.
2. Full dry run of install and uninstall on a fake game folder.
3. One test plan for the session: pink-menu patch, plain clone, F40 in four steps, tracks, then tuning with telemetry.
4. Ask the owner, then install and test.

`extracted/` and `build/` are not in the repo; `README.md` says how to recreate them from the game's own files.

## Paused at 20:15 (usage limit)
All agents were stopped on purpose; their files are in this commit as they stood. Nobody is editing anything now.

| Piece | How far | How to continue |
|---|---|---|
| Installer and telemetry check | 7 of 8 agents done, only the last checker was cut off | resume workflow `wf_ed2a22b4-b33`, or just run and review both tests |
| F40 restyle and fitting | 3 of 5 rework agents done; two unfinished, then assembly and three checks | resume `wf_0f3c906d-82c` |
| Leipzig, maps, power and tuning, liveries | four agents started, none finished; drafts on disk | resume `wf_94c042f5-102` |
| Gold mesh wheels | started, `parts/wheels.js` still holds the old split-spoke design | drafts, if any, in `kit/f40/drafts/`; reference pictures in `build/wheel-ref/` (PC only); brief in `kit/CONTRACT.md` |

Resuming a workflow only works in the original Claude Code session: finished agents are reused, cut-off ones start again and should first look at what is already on disk.
