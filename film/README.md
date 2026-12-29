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

## Good to know

- **Another car or time of day:** `N film/take.js my-take --car R34 --time 19 --seconds 49`. Whole hours only. 19 is the best light on Drift Yard, 22 is black with good lamps.
- **Judder.** The game does not draw 60 different pictures in every second while it is filmed. `cut.js` measures that and works out the missing pictures from their neighbours. Up to one picture in six was repaired, and it does not show at full speed. Two or three missing in a row would. Then film again with nothing else running on the PC.
- **Colours.** The video chip writes the colours with the older of the two usual tables and marks the file wrongly. `cut.js` puts that right. Other programs show the raw takes a little too green.
- **Paint of the flying cars.** Tidebreaker and Static take their colour from the whole painted picture (`<car>.skin`, 64 MB each in `build/film/mesh/`). One colour for each corner smeared the stripes.
- **Sound** is taken from the game alone, also when the PC is muted.
- **Camera changes** of the replay happen at fixed metres of the lap (`from` and `to` in [Drift_Yard.json](../maps/Drift_Yard.json)). A piece must end before the next one, or one stray camera flashes up before the cut.
- On the stock tracks the cameras of the circuit are used. They often do not see our course. Drift Lot and Long Beach were therefore filmed while the script was driving, from the camera behind the car: start `film/capture.js live-lot --seconds 20` and then `N tools/test-driver.js donut --runs 1` (Long Beach: `handbrake`). The game's display is then in the picture, and `crop` in [shots.json](shots.json) cuts it away. The key for the next camera does nothing in the replay.
