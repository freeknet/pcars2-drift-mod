# The promo film

80 seconds, 1920 x 1080, 60 pictures a second. Everything is made by scripts: they drive the cars, film the replay, cut, draw the words and calculate the music. So the film can be made again after a change of a car. The film itself, the takes and the music lie in `build/film/` and are not in git.

What is real: every car you see driving was filmed in the game. The cars that fly together from parts are our own meshes, drawn by us. All numbers on the screen come from this repository or from the recording of the lap that is shown.

## Make it again

`N` stands for `node --no-warnings --experimental-ffi`. You need ffmpeg with `gfxcapture` (version 8 or newer), an Nvidia card and Edge or Chrome.

| Step | Command | Takes |
|---|---|---|
| 1. Settings for scripted driving, game closed | `node tools/profile.js test` | 1 s |
| 2. The look for the takes | copy `film/Drift-Film.ini` into the game folder and name it in `ReShade.ini` as `PresetPath`. Keep a copy of `ReShade.ini` | |
| 3. Film | `N film/take.js all`, or one name from [takes.json](takes.json) | 3 min each |
| 4. Settings and `ReShade.ini` back | `node tools/profile.js restore` | 1 s |
| 5. Cut the pieces | `node --no-warnings film/cut.js film/shots.json [names]` | 10 min for all |
| 6. Data for the lap with numbers | `node --no-warnings film/data.js film-f40-l1` | 1 s |
| 7. Our meshes, music | `node --no-warnings film/mesh/export.js`, `node --no-warnings film/audio/score.js` | 1 min |
| 8. Look at the edit | `node --no-warnings film/render.js --sheet 60`, one moment: `--still 13.4` | 10 s |
| 9. The film | `node --no-warnings film/render.js` | 80 s |
| 10. Look for stray camera changes | `node --no-warnings film/check-cuts.js` | 10 s |

The edit is one file: [timeline.js](timeline.js). Which piece comes from which take is in [shots.json](shots.json), by the metre of the lap, so a new take of the same lap fits without counting seconds. How the parts fit together, all layers and all fields: [CONTRACT.md](CONTRACT.md).

## From straight above

One lap, seen from right above the car, north up. The first one is the green Mustang on Drift Yard, 30 to 31 December 2026: `build/film/boss-top.mp4`, 45.7 seconds.

The game has no camera that flies above the car. So 40 still cameras hang 140 m over the lap, each sees a tile of 84 m, and the replay changes from one to the next. The cutter then moves a window of 48 m with the car, so the changes do not show.

| Step | Command | Takes |
|---|---|---|
| 1. Cameras along a lap that was driven before | `node --no-warnings film/topdown.js --mode tiles --csv runs/<recording>.csv --out build/film/top-tiles` (`--csv` more than once is safer) | 1 s |
| 2. Does the window always stay inside a tile? | `node --no-warnings film/topdown-check.js build/film/top-tiles --csv runs/<recording>.csv` | 5 s |
| 3. Film, with the settings and the look of steps 1 and 2 above, and the game's motion blur off | `N film/take.js boss-top --car Boss427 --track yard --time 18 --seconds 50 --with build/film/top-tiles` | 3 min |
| 4. One picture, then the film | `node --no-warnings film/topdown-cut.js boss-top --still 13`, then without `--still` | 35 s, 2 min |
| 5. Look for jumps and smeared pictures | `node --no-warnings film/topdown-watch.js boss-top` | 1 min |

- **The cameras are only borrowed.** `--with` puts them into the start patch of `go.js`, nothing is installed. `go.js --clean` takes them out.
- **Height.** Tyre smoke is drawn from 80 and 150 m, not from 300 m. Above 600 m the ground turns blue.
- **Motion blur** (`motionblurLevel` in the game's `graphicsconfigdx11.xml`) smears one picture at each camera change. With 0 it still happens at most changes, and the cutter leaves those pictures out.
- **Time.** The game draws 144 pictures a second and the take keeps 120, so each picture is a few milliseconds early or late. The cutter measures that from the way of the car. The ground then runs evenly, and only the outline of the car is put where it belongs, by up to 3 pixels. Its shadow and the smoke are not moved.
- **The car looks 0.6 % further from the middle than it is**, because it is higher than the ground. That is put right in the same way.
- **Look at the movement, not only at single pictures.** The first versions looked right as pictures, but one jumped by 12 pixels at the camera changes and one stood still after 13 seconds. `topdown-watch.js` finds both.
- Long shadows of far cones can change a little when the camera changes.

## Good to know

- **Another car or time of day:** `N film/take.js my-take --car R34 --time 19 --seconds 49`. Whole hours only. 19 is the best light on Drift Yard, 22 is black with good lamps.
- **Judder.** The game does not draw 60 different pictures in every second while it is filmed. `cut.js` measures that and works out the missing pictures from their neighbours. Up to one picture in six was repaired, and it does not show at full speed. Two or three missing in a row would. Then film again with nothing else running on the PC.
- **Colours.** The video chip writes the colours with the older of the two usual tables and marks the file wrongly. `cut.js` puts that right. Other programs show the raw takes a little too green.
- **Paint of the flying cars.** Tidebreaker and Static take their colour from the whole painted picture (`<car>.skin`, 64 MB each in `build/film/mesh/`). One colour for each corner smeared the stripes.
- **Sound** is taken from the game alone, also when the PC is muted.
- **Camera changes** of the replay happen at fixed metres of the lap (`from` and `to` in [Drift_Yard.json](../maps/Drift_Yard.json)). A piece must end before the next one, or one stray camera flashes up before the cut.
- On the stock tracks the cameras of the circuit are used. They often do not see our course. Drift Lot and Long Beach were therefore filmed while the script was driving, from the camera behind the car: start `film/capture.js live-lot --seconds 20` and then `N tools/test-driver.js donut --runs 1` (Long Beach: `handbrake`). The game's display is then in the picture, and `crop` in [shots.json](shots.json) cuts it away. The key for the next camera does nothing in the replay.
