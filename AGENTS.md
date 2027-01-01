# AGENTS.md

For every coding agent in this repository (Claude Code, Codex, others). `CLAUDE.md` includes this file. People start at [README.md](README.md), the list of all pages is [docs/README.md](docs/README.md), and what works and what is open is in [docs/STATUS.md](docs/STATUS.md).

A private drift mod for Project CARS 2 on Windows: sixteen drift cars, courses on stock tracks, one map made from nothing, handling for a gamepad, picture presets. The folder `_DriftMod` lies **inside the game folder**, next to `pCARS2AVX.exe`, and the tools find the game through that place.

Plain JavaScript (CommonJS) for **Node.js 26**. No packages, no `package.json`, no linter, no compile step. A few helpers are PowerShell 5.1.

## Never

- **Never delete `backup/`, never delete `build/` as a whole, never run `git clean`.** While the mod is installed, `backup/` holds the original game archives. `build/` also holds downloads and reference pictures that no tool can make again.
- **Write only inside `_DriftMod`.** Four tools change the game folder, and each can undo it: `install.js` (also through `traction.js` and `setup.js`), `go.js`, `reshade.js`, and `session.js` (`test.cmd`, which installs and uninstalls). Never write a stock archive or the `.exe` by hand.
- Keep every stock `DLC ID`, also in copies. Leave `steam_*`, `*.cdx` and `steam_emu.ini` alone.
- Stock car meshes store sideways positions scrambled on purpose. Do not work that out, estimate it or copy shapes from them. Copy such files whole, or make our own meshes.
- No game data in git. `.gitignore` covers the four data folders and the main formats, so look at `git status` before you commit. No paths or names from this PC in files.
- No brand names or logos on our own F40 parts and wheels.

## You may not be alone here

Several agents work in this one folder, sometimes at the same time.

- Run `git status` first. It counts more than any table. Changes you did not make belong to somebody else: do not touch, format, revert, stash or commit them.
- Commit with exact paths (`git add <path> …`), never `git add -A` or `commit -a`.
- `build/` is shared. `build-cars.js` replaces all of `build/cars`. For a try use a folder of your own: `--specs` and `--out` (`build-cars.js`, `tune.js`), `--out` (`track-build.js`, `map-build.js`). `livery.js` and `map-line.js` always write in place, so only one agent at a time.
- Another agent's half finished car can stop the full car build or a test. Do not repair it. Build only your own cars (`tools/rebuild.js`) and leave that car out of the test (`test-tune.js <scratch folder> delorean`).
- One game, one installation, one keyboard. Do not start the game, install or close it while another agent or the owner is using it.
- Who works on what right now: first section of [docs/STATUS.md](docs/STATUS.md).

## Commands

Run them in `_DriftMod`. Tools that open game archives or shared memory need the two flags, and the flags never hurt, so use them always:

```
node --no-warnings --experimental-ffi tools/<tool>.js
```

Below, `N` stands for `node --no-warnings --experimental-ffi`.

| To do | Command |
|---|---|
| Everything from a fresh copy to an installed mod | `N tools/setup.js` (`--build-only` leaves the game alone), for the owner `setup.cmd`: [docs/another-pc.md](docs/another-pc.md) |
| Build all cars into `build/cars` | `N tools/build-cars.js` (`--check` writes nothing) |
| Build one or two cars into `build/cars`, others stay as they are | `node tools/rebuild.js f40 rx7` (10 s) |
| Try one car without touching `build/` | `N tools/build-cars.js --specs <folder with only that json> --out <scratch folder>` |
| Change the handling of one car | `node tools/tune.js <car> show`, `… set <name> <number>`, `… build` |
| Courses, map, menu pictures | `N tools/track-build.js`, `N tools/map-build.js Drift_Yard --list`, `N tools/menu-assets.js cars` (then `tracks`, `check`) |
| Traction control on or off in all cars | `node tools/traction.js on` (`off`, `status`). Installs as well, lasts until the next car build |
| What is installed | `node tools/install.js status` |
| Install (game closed) | `node tools/install.js install --stage all`, with `--dry-run` to look first |
| Start the game in a car on a track, no clicks | `N tools/go.js F40 yard --short-intro`, afterwards `N tools/go.js --clean` |
| The same for several cars one after the other | add `--close --front`: closes the old game, brings the new one to the front (`tools/front.ps1`) |
| Settings for scripted driving, and the owner's own back | `node tools/profile.js test`, afterwards `node tools/profile.js restore` (`status`), game closed |
| The promo film: film takes, cut, render | [film/README.md](film/README.md) |
| Look at a body without the game | `node --no-warnings kit/rx7/studio.js --view hero --out <folder>` (the DeLorean has the same) |

The full build has a fixed order, bodies and liveries first: [docs/README.md](docs/README.md#build-everything). Which steps a change needs: [build-install](.claude/skills/build-install/SKILL.md).

### Tests

There is no test runner. Each test is a script, prints what failed and ends with code 1. None of them starts the game. Build first: they read `build/`.

| After a change of | Run | Takes |
|---|---|---|
| a car file, `tune.js`, `shcb.js`, `vdfm.js` | `N tools/test-tune.js` | 1 min |
| front suspension or steering | `node tools/steering.js [car] [--build <folder>]`, the limit is a gain of 3 | 2 s |
| `mesh.js`, `bff-pack.js`, `shcb.js` | `N tools/test-mesh.js`, `N tools/test-bff-pack.js`, `N tools/test-shcb.js` | seconds |
| the F40 kit | `node kit/f40/check.js`, `node kit/f40/sweep/sweep.js` | 15 s |
| the F40 liveries | `N tools/livery.js check` | 1 min |
| the RX-7 body | `node --no-warnings kit/rx7/shape/check.js` | 1 min |
| a course in `tracks/` | `N tools/test-track.js` | 15 s |
| `bas.js`, or the wheel places of a car | `node tools/test-bas.js` | 1 s |
| `fsb.js`, `kit/sound/` | `node tools/test-fsb.js`, `node kit/sound/check.js` | 1 min |
| the map | `N tools/map-check.js Drift_Yard` | 2 s |
| the map's path, `lap.js`, `map-car.js` | `N tools/lap.js --sim 5 --car F40` | 1 to 2 min |
| `install.js` | `N tools/test-install.js <scratch folder> [pattern]`, game closed | 6 to 9 min, about 3 in three parts |
| `session.js`, or the number of cars or tracks | `N tools/test-session.js <scratch folder> [group] [pattern]`, groups `paths kills1 kills2 kills3 window trouble strange real` | 4 min |
| `telemetry.js` | `N tools/test-telemetry.js`, alone, because it measures time | 1 min |
| any page | `node tools/check-links.js` | 1 s |

One single test: `N tools/test-session.js <scratch folder> paths symptom`. A pattern that fits no test counts as failed. Scratch folders must lie outside the game folder. The long tests can run in parts side by side, each part with a scratch folder of its own. `test-driver.js` and `go.js` have no test: only the game shows whether they work.

## How it fits together

```
game archives ─ bff.js ─> extracted/                         (once, from the original files)

cars/<id>.json ───────────────────────────────┐
kit/<body>/build-*.js ─> build/kit/ ──────────┼─> build-cars.js ─> build/cars/ + build/lists/
kit/f40/livery/ ─> livery.js ─> build/livery/ ┘
tracks/<name>.json ─> track-course.js ─> track-build.js ─> build/tracks/ + build/lists/
maps/<name>.json ─> map-layout.js ─> map-build.js ─> build/maps/ + build/lists/
                 └> map-line.js ─> maps/<name>.line.json ─> lap.js
cars/ + build/cars/, tracks/ ─> menu-assets.js ─> build/menu/          (a map draws its own pictures)
build/ ─> install.js ─> game folder
```

- **A car is a clone.** `build-cars.js` copies the three archives of a donor car under a new name and writes a few small files that point to our values. No stock file is replaced. Bodies (F40 kit, RX-7, DeLorean, the four street cars, Boss 427, the RAM trucks) are our own meshes, written by `mesh.js` in the part format of [kit/CONTRACT.md](kit/CONTRACT.md).
- **Why the installer unpacks two archives.** The game takes a file from its archives first and from disk only when no archive holds that path. The car and track lists are in `BOOTFLOW.bff` and `PHYSICSPERSISTENT.bff`, so the installer lays their content out as loose files, adds our lines, puts a stand-in in place of the first and takes the second away: [docs/engine.md](docs/engine.md#how-our-files-get-into-the-game). That is why the builders read `extracted/` for them.
- **Courses and maps are different things.** `tracks/` puts cones on a stock venue. `maps/` makes ground, walls, collision and lap from nothing. `maps/<name>.line.json` is the driving line for `lap.js`, made by `map-line.js`: run that again after a change of the path, and skip `*.line.json` when you list maps.
- **Format codecs** are shared: `bff.js` and `bff-pack.js` (archives), `shcb.js` (physics and scripts), `vdfm.js` (car links), `mesh.js` (models), `kit/f40/wheel-material/dds.js` and `bmt.js` (pictures, materials), `track-lib.js`, `map-scene.js`, `map-physx.js` (tracks). A codec must rebuild stock files byte for byte. Keep that when you change one.
- **Driving by script.** `telemetry.js` reads the game's shared memory. `test-driver.js` holds the key presses with the guards (keys only while the game is in front, everything let go on every way out), and `lap.js` uses them. `go.js` sends no keys, unless you add `--keys` or name a test. Do not send keys to the game any other way.

## Traps that cost us hours

- Axes: metres, x left is plus, y up, z backwards (the nose is at negative z), left-handed. Vertex colours are stored blue first. At most 65,535 vertices in one mesh file, all its parts together.
- One-byte numbers in physics files are signed. 130 written as a byte became a negative tyre pressure.
- `tune.js` writes `cars/*.json` in one fixed layout, and a test compares it. Edited by hand? Write it back with `toText(spec) + '\n'` from `tools/tune.js`.
- Our renderers draw back faces and simple stand-in bodies. They hide holes, and they lack details of the real car. A number looked whole in our pictures and was cut by the door scoop in the game. Only the game proves how something looks.
- Cars are listed and counted in several tools, tests and pages: [new-car](.claude/skills/new-car/SKILL.md) names them all.
- A failed install goes back to the **original game**, not to the mod version from before. Then install again.

## Before you say it works

Say how you know it: seen in the game, checked offline, calculated or guessed. The pages mark facts that way, as `[game]`, `[code]`, `[tested]` or `[guess]`. Enter what the game showed in [docs/game-results.md](docs/game-results.md), and what is open in [docs/STATUS.md](docs/STATUS.md). How to test in the game: [game-test](.claude/skills/game-test/SKILL.md).

Pages and comments are in plain, simple English. Comments give the reason, not the step.

## The owner

- Does not use the terminal. Do it yourself, and never answer with commands to type. Starts the game with the desktop icon "PCARS2 Drift" and drives with an Xbox pad.
- Wants short, plain messages, pictures of the progress, and an honest list of what is done and what is not.
- Is often away. Ask for every permission before that, then keep working. Do not take over screen, mouse or keyboard while the owner is using the PC.
- Test in the game with as few clicks as possible: `go.js`, not the menus. No photo mode.
