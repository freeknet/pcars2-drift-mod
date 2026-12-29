---
name: new-car
description: Add a drift car to this mod, either from one of the game's cars or with a whole body of our own. Lists the files to write, the donor rules, and every place where cars are registered or counted.
---

# Adding a car

`N` = `node --no-warnings --experimental-ffi`, in `_DriftMod`. Read `docs/car-cloning.md` (spec format) and `docs/handling.md` (why the cars drive as they do). For a body of our own also `docs/own-body.md` and `kit/CONTRACT.md`.

## The car

1. **Donor.** A stock car with rear drive or a layout close to it, and **without a `DLC ID`**: look for that name in its `.crd` in `extracted/BOOTFLOW/vehicles`. With one, the game hides the copy, and no tool warns you.
2. **Spec.** `cars/Drift_<Name>.json`. The name must start with `Drift_`. A donor we never used: build it first without values of our own, and add them when it drives like its donor. Then take over from the car closest in weight and power: traction and stability control off, locked rear axle, handbrake values.
3. **Push.** Full throttle push against rear tyre grip should be about 1.4 in second and 1.05 in third gear. `node tools/tune.js <car> show` prints it, `torqueScale` moves it, `tools/test-tune.js` checks the band.
4. `N tools/build-cars.js --specs <folder> --out <scratch folder>` until it runs without errors. It refuses a front suspension that comes near its dead point at full lock, where the wheels snap round and the car stops dead. The numbers: `node tools/steering.js <car> --build <scratch folder>`.
5. The real build.

## A body of our own

- Follow `kit/rx7`: `parts/` (one module per area, levels near, mid and far with the same piece names), `shape/`, `textures/`, `paint/`, `materials.json`, `stance.json`, `build-body.js`.
- Start with a rough box of the same nodes (`build-body.js --placeholder`). When the box drives in the game, the way in is proven, and later faults are faults of a mesh or a picture.
- Look at it with `studio.js` often, from behind and above too. That is how the player sees it.
- Photos are for looking only. They do not go into the repository.

## Enter it everywhere

| Place | What |
|---|---|
| `tools/session.js` | `CARS`, `OTHERS`, its line in the question list, and the numbers written as words ("nine cars") |
| `tools/test-session.js` | `OURS`, and the sentences that count cars |
| `cars/<id>/menu.png` | menu picture, if the donor's does not fit |
| `README.md` | table row and `docs/images/car-<name>.jpg` (1000 x 562, from the game) |
| `docs/`, `AGENTS.md` | search for the old number of cars in words and digits, also in `game-results.md` and `play.md` |
| `tools/go.js`, `CARPLACE` | only for its second way, `--keys` |
| `tools/map-car.js`, `FITS` | only if `lap.js` shall slide this car: numbers fitted to recordings |

## Then

Tests from the table in `AGENTS.md`, install, and guide `game-test`: it loads, looks right from all sides and in the dark, the wheels are free at full lock, handbrake and power tests are close to the other cars, one lap on Drift Yard.
