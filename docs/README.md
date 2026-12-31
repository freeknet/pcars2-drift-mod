# All pages

New here? The [player README](../README.md) shows the cars and tracks and how to install them.

## Play

| Page | What is in it |
|---|---|
| [play.md](play.md) | First drift lesson on Drift Yard, controls, garage sliders, which car next |
| [tuning.md](tuning.md) | Change a car by saying what is wrong with it |
| [another-pc.md](another-pc.md) | Put the mod on another PC, with a double-click |
| [install.md](install.md) | Install, uninstall, backups, and what to do if something fails |
| [window.md](window.md) | The desktop icon, and why Alt+Tab turned the screen black |
| [STATUS.md](STATUS.md) | What works, what is open |
| [game-results.md](game-results.md) | Everything measured in the real game |

## Make cars

| Page | What is in it |
|---|---|
| [car-cloning.md](car-cloning.md) | How a new car is made from one of the game's cars |
| [own-body.md](own-body.md) | A car with a complete body of our own: the RX-7, and the DeLorean made the same way ([its parts](../kit/delorean/PARTS.md)) |
| [Supra and Eclipse](../kit/street/README.md) | Tidebreaker and Static, two street cars of our own: their bodies, cabins, paint and drift setups |
| [Orange Supra and green Eclipse](../kit/film/README.md) | The two street cars Codex began, next to their sister cars |
| [RAM trucks](../kit/ram/NOTES.md) | The black 2019 RAM 3500 and the grey 2026: how the kit is put together, and how to make the next truck. What it should look like: [build sheet](../kit/ram/SPEC.md) |
| [Boss 427](../kit/boss/NOTES.md) | The green widebody 1970 Mustang: how it is put together. What it should look like: [build sheet](../kit/boss/SPEC.md) |
| [handling.md](handling.md) | Why the cars drive as they do: power, handbrake, traction control, steering |
| [f40-handling.md](f40-handling.md) | The same for the F40 |
| [sound.md](sound.md) | A car with its own engine sound, limiter and bangs: the Supra and the Eclipse |
| [F40 body kit](../kit/f40/README.md) | Wide body, wheels, room around the tyres |
| [Kit rules](../kit/CONTRACT.md) | The format of our body parts |

## Make tracks

| Page | What is in it |
|---|---|
| [track.md](track.md) | A cone course on one of the game's tracks: Lot, Silverstone, Long Beach |
| [own-map.md](own-map.md) | A map from nothing: Drift Yard, its cone course, and the script that drives a lap |
| [The promo film](../film/README.md) | How the film of the mod is made: takes, cut, graphics, music, all by script |
| [menu-assets.md](menu-assets.md) | Pictures in the menu, map in the race display |

## Test

| Page | What is in it |
|---|---|
| [testing.md](testing.md) | The test driver, recording a drive, the guided test, what to do after a crash |

## How the game works inside

| Page | What is in it |
|---|---|
| [visuals.md](visuals.md) | How good the picture can get: ReShade, NVIDIA, hidden settings. Steps in [visuals/README.md](../visuals/README.md) |
| [game-hook.md](game-hook.md) | Starting a chosen car and track with one command |
| [engine.md](engine.md) | Boot files, file formats, shared memory |
| [export-glb.md](export-glb.md) | One of our cars as a GLB file for Blender or Unreal |
| [port.md](port.md) | Which game or engine a bigger version of the mod could move to |
| [loader-notes.md](loader-notes.md) | Where the game looks for its files |
| [archive-writer.md](archive-writer.md) | The archive format and our packer |
| [mesh-format.md](mesh-format.md) | The format of the 3D models |

## For whoever works on this

Coding agents start with [AGENTS.md](../AGENTS.md). It has the commands, the tests for each kind of change and how the tools fit together.

Read the [house rules](engine.md#house-rules) first. The most important one: never delete `backup/` and never run `git clean` while the mod is installed, because `backup/` can hold the only copy of two original game files.

`extracted/` and `build/` are not in git. They are made from the game's own files:

**`setup.cmd` does all of the following by itself**, on this or [another PC](another-pc.md). The single steps:

### Unpack the game files once

Node.js 26, in the `_DriftMod` folder. The tools read these files.

```powershell
node --no-warnings --experimental-ffi tools/bff.js extract Pakfiles/BOOTFLOW.bff extracted/BOOTFLOW
node --no-warnings --experimental-ffi tools/bff.js extract Pakfiles/PHYSICSPERSISTENT.bff extracted/PHYSICSPERSISTENT
node --no-warnings --experimental-ffi tools/bff.js extract Pakfiles/PHYSICSMENU.bff extracted/PHYSICSMENU
node --no-warnings --experimental-ffi tools/bff.js extract Pakfiles/PHYSICSBOOTFLOW.bff extracted/PHYSICSBOOTFLOW
node --no-warnings --experimental-ffi tools/bff.js extract Pakfiles/Vehicles/Ferrari_F40_LM.bff extracted/Ferrari_F40_LM
node --no-warnings --experimental-ffi tools/bff.js extract Pakfiles/Vehicles/Ferrari_F40_LM_Livery.bff extracted/Ferrari_F40_LM_Livery
node tools/test-shcb.js
```

Do this with the original game files. While the mod is installed, `BOOTFLOW.bff` is a stand-in and `PHYSICSPERSISTENT.bff` is gone.

### Build everything

The order matters.

1. **F40 body:** `node kit/f40/wheel-material/make-textures.js`, `node kit/f40/build-kit.js`, then `node kit/f40/sweep/sweep.js`. It must say "room OK".
2. **F40 liveries:** `node --no-warnings --experimental-ffi tools/livery.js`. Copy the six `menu_<number>.png` (1, 2, 3, 51, 52, 53) from `kit/f40/livery/preview/` to `cars/Drift_F40/`. Then `node kit/f40/build-kit.js --menu`.
3. **RX-7 body:** the four `kit/rx7` commands in [own-body.md](own-body.md#build-it). Without them the car builder leaves the RX-7 out.
   **DeLorean body:** the same with `kit/delorean`: `textures/make-textures.js`, `paint/make.js`, `build-body.js`.
   **Supra and Eclipse:** `node --no-warnings --experimental-ffi kit/street/build.js` builds both bodies and their pictures. See [the two cars](../kit/street/README.md). The orange and the green car are built the same way by `kit/film/build.js`: [how](../kit/film/README.md).
4. **Cars, tracks, map and pictures:**

   ```powershell
   node --no-warnings --experimental-ffi tools/build-cars.js
   node --no-warnings --experimental-ffi tools/track-build.js
   node --no-warnings --experimental-ffi tools/map-build.js Drift_Yard --list
   node tools/map-line.js Drift_Yard
   node --no-warnings --experimental-ffi tools/map-check.js Drift_Yard
   node --no-warnings --experimental-ffi tools/menu-assets.js cars
   node --no-warnings --experimental-ffi tools/menu-assets.js tracks
   node --no-warnings --experimental-ffi tools/menu-assets.js check
   ```

5. **Tests:** [testing.md](testing.md). Run `tools/test-telemetry.js` alone, because it measures times.
6. **Look before you install:** `.\install.cmd --stage all --dry-run` shows what would change.

Changed only one thing?

- **Handling numbers of a car:** `node tools/tune.js <car> build`.
- **Anything else in a car file, or a body:** `node tools/rebuild.js <car>`, then the `menu-assets.js` lines for `cars` and `check`.
- **A course in `tracks/`:** `track-build.js` for all courses, then `menu-assets.js tracks` and `check`.
- **The map:** `map-build.js`, `map-line.js`, `map-check.js`. It draws its own menu pictures.
