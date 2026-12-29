---
name: game-test
description: Test this mod in the real game. Starts Project CARS 2 in a chosen car on a chosen track without clicks, drives tests or laps by script, takes pictures, and puts the player's settings back. Use before saying that a car, track, livery or handling change works in the game.
---

# Testing in the game

`N` = `node --no-warnings --experimental-ffi`, in `_DriftMod`. Background: `docs/game-hook.md`, `docs/testing.md`, `docs/own-map.md` ("Driving a lap by itself").

## 1. May you?

- Nobody else uses the game, the keyboard or the screen: neither the owner nor another agent. If somebody does, wait.
- The game is closed, and `node tools/install.js status` shows no changed or missing files. Is your build newer than the installation? Then install first (guide `build-install`).

## 2. Settings for the scripts

`test-driver.js` and `lap.js` press keyboard keys and read the shared memory. The owner drives with an Xbox pad, so the settings must go back afterwards.

Without clicks, game closed: `node tools/profile.js test`. It saves the owner's three profile files in `backup/` and puts a profile with keyboard and Shared Memory in their place. `status` shows which one is in use. Done already? It says so and changes nothing.

Is the test profile in `backup/save-2026-12-27-end` gone? Then in the game: Options, System, **Shared Memory** = "Project CARS 2", and Options, Controls, **Type** = "Keyboard".

`go.js` alone sends no keys, but it needs the shared memory too.

## 3. Start and drive

```
N tools/go.js F40 yard --short-intro --time 16 --limit 75
N tools/test-driver.js handbrake,power,hold --runs 3 --label f40-check
N tools/lap.js --style clean --countdown 1 --label f40-clean
```

- Several cars in a row: `--close --front`. Windows keeps a new window behind the others for 200 seconds after our key presses, and then every test stops with "bring the game to the front".
- Watch or film the lap afterwards: Esc, down, down, Enter opens the replay, `y` hides the bar, Enter plays it again (`test-driver.js keys down:200`). No photo mode.
- `go.js` comes back with "ready after 25 s" and leaves the game running. Wait 9 more seconds before `lap.js`, the camera is still moving.
- Tracks: `yard`, `lot`, `silverstone`, `"long beach"`. Cars: part of the name or of the file name. `Mustang` and `MX5` fit several cars, so write `Mustang66`, `MX5_Easy`.
- Several in one go: `--list rx7:yard,F40:yard:52 --stay 5` (car:track:livery, at least 5 seconds each). The last session stays open.
- F40 livery numbers: 1, 2, 3, 51, 52, 53, 99. Also `--weather rain`, `--time 21`.
- **Never put `timeout` in front of `go.js`.** Use `--limit`.
- After an error in `go.js` the car from before is still loaded. A lap then belongs to the wrong car. Read `car` in the newest `runs/*.json`.
- Compare cars only with the same track, speed, side and test.

## 4. Pictures

```
powershell -NoProfile -ExecutionPolicy Bypass -File tools/shots.ps1 -Burst <folder> -Count 10 -Every 800
powershell -NoProfile -ExecutionPolicy Bypass -File tools/shots.ps1 -Index <folder> -Out <folder>.jpg
```

Best way: start `go.js` in the background, wait 25 seconds, then take 26 pictures, one every 500 ms. The game's own opening shots show front, side and rear from close up before "ready" comes, then the camera goes behind the car. That is enough for most checks. No photo mode.

Other views: `N tools/test-driver.js keys f:150` goes to the next camera (small `f`): bumper, bonnet, driver's eye, and on until it is behind the car again. `--time 22` shows the car in the dark, the headlights come on by themselves. `keys down:3500` drives backwards. Pictures go to a scratch folder, not into the repository.

ReShade: Ctrl+F7 driving look, Ctrl+F8 photo look, Ctrl+F9 on and off. Short key presses get lost, hold for 0.15 s.

## 5. Close and put everything back

1. Close the window, do not kill the process: `$p = Get-Process pCARS2AVX; [void]$p.CloseMainWindow(); [void]$p.WaitForExit(15000)`
2. `N tools/go.js --clean`
3. With the game closed: `node tools/profile.js restore`. This puts back controls, Shared Memory and the race setup (time, weather, laps), which `go.js` changes. It works with the pad switched off too.
4. `node tools/profile.js status` must say "Controls: gamepad".

## 6. Write it down

Numbers into `docs/game-results.md`, open points into `docs/STATUS.md`. Write what you saw, not what you expect.
