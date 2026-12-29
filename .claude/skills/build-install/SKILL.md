---
name: build-install
description: Which build steps a change in this mod needs, in which order, how to try one car without disturbing others, and how to install safely. Use after changing a car spec, body part, livery, track, map or menu picture.
---

# Building and installing

`N` = `node --no-warnings --experimental-ffi`, in `_DriftMod`. The whole build from nothing: `docs/README.md`, "Build everything".

## What a change needs

| Changed | Steps, in this order |
|---|---|
| Handling numbers in `cars/<id>.json` | `node tools/tune.js <car> build` |
| Anything else in `cars/<id>.json` (name, wheels, kit, driveline), or a new car | cars, menu |
| F40 body (`kit/f40/parts`, `stance.json`) | after a change of the wheels or `stance.json`: `node kit/f40/wheel-material/make-textures.js`. Then `node kit/f40/build-kit.js`, `check.js` and `sweep/sweep.js` there (must say "room OK"), the liveries (next row) |
| F40 liveries (`kit/f40/livery`) | `N tools/livery.js` (2 minutes), copy the six `kit/f40/livery/preview/menu_<number>.png` to `cars/Drift_F40/`, `node kit/f40/build-kit.js --menu`, cars, menu |
| RX-7 or DeLorean pictures (`textures/`) | `node --no-warnings kit/<body>/textures/make-textures.js`, body, cars |
| RX-7 or DeLorean paint, or the shape of the body | `node --no-warnings kit/<body>/paint/make.js`, body, cars. RX-7: `paint/menu.js` and menu as well |
| RX-7 or DeLorean parts | `node --no-warnings kit/<body>/build-body.js`, cars |
| `kit/f40/parts/wheels.js` | the F40 body **and** the bodies of RX-7 and DeLorean: they use it too |
| Menu picture of a car | cars, menu |
| `tracks/<name>.json` | `N tools/track-build.js`, `N tools/test-track.js`, `N tools/menu-assets.js tracks` |
| `maps/Drift_Yard.json` | `N tools/map-build.js Drift_Yard --list`. If the path changed: `node tools/map-line.js Drift_Yard`, else `lap.js` drives the old one. Then `N tools/map-check.js Drift_Yard`. The map draws its own menu pictures |

"cars" = `N tools/build-cars.js` for all, or `node tools/rebuild.js <car> …` for your own cars only, "menu" = `N tools/menu-assets.js cars`. Finish with `N tools/menu-assets.js check`. Then run the tests from the table in `AGENTS.md`.

- `build-cars.js` checks every spec first and writes nothing if one is bad. If the RX-7 or DeLorean body is missing, that car is left out with a line that starts with NOTE. If the F40 body, its liveries or its gold wheel pictures are missing, nothing is built. Read the output.
- `track-build.js` with a name builds only that track, and the others are gone from `build/tracks`.
- After a change of power or gears also correct the numbers in `README.md`, `docs/handling.md` and the `notes` of the car file.
- Pictures and liveries drawn earlier stay as they were. If something looks old in the game, a step before the car build is missing.

## One car alone

Put a copy of its json into an empty folder, and its folder with the menu pictures if it has one:

```
N tools/build-cars.js --specs <that folder> --out <scratch folder>
```

Good for a try. For the game the car must be in `build/`: `node tools/rebuild.js <car>` puts it there and leaves the other cars alone.

## Install

1. The game is closed, nobody else is building or testing.
2. `node tools/install.js install --stage all --dry-run`, then the same without `--dry-run`. About 20 seconds. It writes only what changed.
3. It must end with "Installed and checked". If a step fails, it goes back to the **original game** by itself, not to the mod version from before. Solve what it names and install again.

`node tools/install.js uninstall` brings the original game back. Do not do that unasked: the owner plays this installation. Details: `docs/install.md`.
