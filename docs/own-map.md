# Making our own map

We can make a map from nothing: our own ground, our own scene, our own course. The first one is **Drift Yard**, a parking lot of 640 x 420 m with a cone course for drifting, **Seven Swings**. `tools/lap.js` drives a lap of it by itself. This page says how it works, how to make the next one, and what to look for in the game.

**It works in the game** (27 December 2026): it loads in under 30 seconds the first time and in about 7 after that, drives, the outer wall is solid at full speed, and it runs at about 140 frames per second. Details under "In the game" below. The course and the lap script were in the game later that evening: two laps, both finished, see "Driving a lap by itself". The film cameras follow the car around the whole lap.

Tags: [game] seen in the game. [ran] checked by running a tool. [data] seen in the stock files. [guess] not proven.

![Drift Yard](../maps/Drift_Yard.png)

The picture comes from `tools/map-view.js`. Ground, paint, walls, lamps and cones are the finished files with the stock pictures. Trees, vans and houses are stand-ins. Light and tarmac look different in the game.

## Build it
```
node --no-warnings --experimental-ffi tools/map-build.js Drift_Yard            build/maps/Drift_Yard, half a minute
node --no-warnings --experimental-ffi tools/map-check.js Drift_Yard            24 checks on the finished files, 2 seconds
node tools/map-line.js Drift_Yard                                              the line for tools/lap.js, after every change under "drift"
node --no-warnings --experimental-ffi tools/map-view.js Drift_Yard out.png --top 0,0,660
node --no-warnings --experimental-ffi tools/map-view.js Drift_Yard out.png --eye -120,45,60 --at -240,0,160
```
`map-build.js` options:

| Option | What it does |
|---|---|
| `--stage 0` | Only the collision is ours. The kart track looks as in stock, our floor lies 100 m above it, invisible |
| `--stage A` | Our ground, seen and driven. No props, a gate of two cones |
| `--stage B` | Plus walls, bays, islands, lamps, trees, containers, menu photo |
| `--stage C` | Plus the drift course. This is the default |
| `--keep LiveTrack` | Leaves the donor's file in place of ours where the path holds that word. For finding the file the game dislikes. Also useful: `Cameras`, `Audio`, `_lights`, `triggers` |
| `--list` | Writes `build/lists/tracklist.<Name>.add.txt`, so the game lists the map after the next install. Delete the file to take the map out |
| `--out <dir>` | Builds somewhere else |

`tools/install.js` installs every map in `build/maps` with the choice `all`.

## The course: Seven Swings
One closed lap of 937 m, against the clock, about 48 s sliding and 55 s without. It starts at the line in front of the first start place and every bend hands the car over to the next one, which goes the other way.

| Part | What it is | Planned speed |
|---|---|---|
| Run-up | 170 m straight, gate of green and red cones at the end | up to 86 km/h |
| 1 | long left sweeper, radius 50 m, 190 degrees | 73 to 82 |
| 2 | right, radius 30 m, 180 degrees | 60 to 66 |
| 3 | left hairpin, radius 23 m, 205 degrees, the slowest place | 52 to 59 |
| 4 | after a short straight with a gate: right, radius 42 m, 80 degrees | 71 |
| 5 | left, radius 36 m, 175 degrees | 66 to 71 |
| 6 | right, radius 36 m, 120 degrees | 66 to 72 |
| 7 | left, radius 34 m, 170 degrees, back onto the straight | 64 to 70 |

How to read it from the car: **green cones are clipping points on the inside**, the nose goes close to them. **The striped yellow field opposite each group of green cones is for the tail**, at the same moment. With the nose 0.3 to 1 m from the cones, the tail of a car of 4.3 x 1.9 m stands in the field at 35, 45 and 60 degrees of slide, at all twelve groups in the seven bends. [ran] **Red cones are the outer edge.** The lap **starts and ends at the same line**: a white line with a checkered band behind it, green cones on its left, the inside of bends 7 and 1, and red ones on its right. FINISH is painted 16 m before the line, START behind the band. A yellow number on the ground names the next bend, white arrows show the way, dashed white lines are the edges, 19 m apart. The nearest cone stands 4.6 m from the planned line. The course keeps at least 38 m from itself, and further than that from walls, lamp posts and the building.

There are 207 cones. Stock tracks have up to 453, so this is well inside of what the game takes. [data]

West of the lap are places to practise: DONUT (two circles) and SKID PAD (open tarmac with one large circle).

The course is written in `maps/Drift_Yard.json` in two places:

- **`drift` is the way itself**, which nobody sees: `start`, the straights and bends under `path` (`{"go": 170}`, `{"left": 50, "by": 190}`), and `close`, the two straights whose length the tool may change so that the lap closes. The lap of the game and the line for `tools/lap.js` come from here. After a change run `tools/map-line.js`.
- **`course` is what stands and is painted along it**: cones, fields, numbers, arrows, tyre marks, also DONUT and SKID PAD.

Most items in `course` hang on pieces of the way, not on map positions: `{ "clip": [1, 0.52] }` is a clipping point in piece 1 at 52 percent of its length. So a bend can be moved and they move with it. Pieces count from 0, straights included; `tools/map-line.js Drift_Yard --dry` lists them. Items with map positions stay where they are: `cones`, `line`, `text`, `arc`, `ring`, `donuts`, `burnouts`.

| Item on the course | Example |
|---|---|
| Gate: three cones on each side, green on the inside of the next bend | `{ "gate": [0, 0.86], "wide": 15, "inside": "left" }` |
| Clipping point: always **five** green cones in a wedge, with a painted arc | `{ "clip": [3, 0.5], "off": 5 }` |
| One single cone, at a place on the map | `{ "cones": [[8, -90.5]], "colour": "green" }` |
| Row of cones along the edge | `{ "edge": [[3, 0.15], [3, 0.92]], "off": 8, "step": 6 }` |
| Striped field for the tail, here from 0.8 m inside the line to 3 m outside | `{ "zone": [[3, 0.404], [3, 0.553]], "off": [-0.8, 3] }` |
| Line beside the way | `{ "beside": [[0, 0.02], [13, 1]], "side": 9.6, "dash": [3, 3] }` |
| Number or word, arrow | `{ "sign": [4, 0.6], "words": "3", "size": 6 }`, `{ "way": [3, 0.86] }` |
| Old tyre marks of many laps, one item for the whole way | `{ "drifts": 26, "wide": 2, "seed": 21 }` |
| Checkered band: rows of dashes, every second row begins one square later | `{ "line": [[9.3, -109], [9.3, -91]], "width": 1.8, "dash": [1.5, 1.5] }` |

Put a field beside its clipping point, from 9 m before the tip of the cones to 5 m behind it, because the tail is up to 3 m behind the nose. Always write `off`: without it the field lies 4.2 to 7 m outside the line, 9.2 m from the cones, and a sliding car is only 4 to 4.7 m wide.

A cone of a gate, a clipping point or an edge that would stand within 4.3 m of any part of the line, 3.3 m of a start place or 0.75 m of another cone is left out by itself. `cones`, `row` and `ring` stand exactly where you write them.

## Driving a lap by itself
```
node --no-warnings --experimental-ffi tools/lap.js                     one sliding lap from the grid
node --no-warnings --experimental-ffi tools/lap.js --style clean --speed 0.8
node --no-warnings tools/lap.js --sim 10 --car F40 --grip 0.8          without the game
```
It needs what `tools/test-driver.js` needs: keyboard controls, Shared Memory "Project CARS 2", a session on Drift Yard. It counts down, puts the car back to the start place, drives, brakes after the finish line and lets go of all keys. It refuses when another track is loaded, and stops at once when another window comes to the front or at Ctrl+C. Everything driven is saved in `runs/` with three extra columns: `lineS` (metre of the lap), `off` (metres right of the line), `want` (planned slide).

| Option | Meaning |
|---|---|
| `--laps 1`, `--countdown 5`, `--label lap` | number of laps, seconds to bring the game to the front, name of the recording |
| `--style drift` or `clean` | sliding, or tidy without sliding |
| `--speed 0.4` to `1.2` | share of the planned speed |
| `--car auto` | whose numbers to use, for example `F40`. `auto` goes by the name of the car in the game |
| `--restart 0` | drives on from where the car stands |
| `--tune off=1.2,edge=15` | other numbers of `COST` for this run, see the last table of this part |
| `--simple 1` | a plain driver without the model of the car, for finding faults and for cars without numbers. Only with `--style clean --speed 0.6`: at 0.7 it loses the RX-7 in the simulation |

**How it drives.** `tools/map-line.js` works out one point per metre from the map: place, direction, speed and slide angle (`maps/Drift_Yard.line.json`). There are no key times anywhere. The game turns the wheels slowly when a key is held, 0.55 s from the middle to full lock, so a slide can only be held by looking ahead. The driver carries a small model of the car (`tools/map-car.js`), tries about 100 ways of working the keys for the next 1.3 seconds, does the start of the best one, and does that again with every new sample. It also learns while sliding how much the tyres hold.

**The model of the car** has the masses, gears, engine and steering of our own car files, and tyres fitted to the recordings in `runs/`. After up to one second on its own it is off by 2 to 3 km/h, 3 to 9 degrees of slide and 10 to 20 degrees per second of turning. [ran] So it is good enough to plan one second, not to foretell a lap. New recordings of `lap.js` make it better: `node tools/map-car.js fit f40` reads them too and prints new numbers for `FITS`.

**Laps in the game**, night of 28 December 2026, one lap each, no cone touched in any of them [game]:

| Car | Lap | Sideways | Mean angle | Off the line, mean and most |
|---|---|---|---|---|
| F40, three laps | 44.5 to 45.1 s | 46 to 56 % | 26 degrees | 0.8 to 0.9 m, 3.2 m |
| RX-7, two laps | 44.3 s | 53 and 57 % | 25 degrees | 0.3 to 0.4 m, 1.8 m |
| DeLorean, two laps | 44.7 and 45.1 s | 54 and 49 % | 24 degrees | 0.5 m, 2.3 m |
| Escort | 45.1 s | 65 % | 29 degrees | 0.5 m, 1.6 m |
| GT86 | 43.2 s | 68 % | 29 degrees | 0.7 m, 2.3 m |
| R34 | 45.1 s | 38 % | 26 degrees | 0.9 m, 3.7 m |
| F40 and RX-7, clean | 56.4 and 55.8 s | 0 | | 0.3 to 0.4 m, 1.2 m |

The driver before it took the same F40 round in 52.0 s with 13 cones. By now all nine cars have driven it: [results](game-results.md#laps-on-seven-swings).

**Why its slides collapsed.** Four things in the model of the car were wrong, all found by comparing it with recordings [ran]:

- **The tyres were too weak.** A real slide holds 11 to 12 m/s2 to the side, the model had 9.2. So the planned speed was about 13 % too low for a slide, and the car straightened up.
- **The steering comes back to the middle four times faster** than it was thought to (7.1 a second, not 1.8).
- **The torque of the F40 comes in short bursts**, together only about half of its table.
- **One wheel size for all cars** and a straight steering curve.

The model flattered itself, because the simulation used the same wrong numbers.

**Simulated laps** of the new driver, with noise, late data, late keys and a grip he does not know about:

| Car | Grip against what he expects | Finished | Lap | Cones a lap | Sideways | The driver before |
|---|---|---|---|---|---|---|
| F40 | as expected | 30 of 30 | 44.7 s | 0.00 | 60 % | 55.0 s, 3.6 cones, 34 % |
| RX-7 | as expected | 30 of 30 | 44.6 s | 0.00 | 59 % | 51.8 s, 3.3 cones, 30 % |
| Escort | as expected | 30 of 30 | 45.1 s | 0.00 | 61 % | 54.1 s, 3.2 cones, 40 % |
| F40 | 20 % less | 30 of 30 | 49.0 s | 0.00 | 66 % | 51.0 s, 0.8 cones, 58 % |
| RX-7 | 20 % less | 30 of 30 | 49.7 s | 0.00 | 62 % | 54.5 s, 0.8 cones, 42 % |
| Escort | 20 % less | 30 of 30 | 49.8 s | 0.00 | 65 % | 57.0 s, 2.9 cones, 45 % |

More grip than expected was not run with the new driver.

"Cones" are worked out from the place of the car and its size (`SIZES` in `tools/lap.js`, the F40 is 2.28 m wide with its kit). The game does not tell. `--sim` ends with code 1 when a lap does not finish.

**If the real car behaves differently**, look at the recording first (`off`, `want`, `angle`), then try other numbers with `--tune`. What works goes into `COST` in `tools/lap.js`:

| What you see | Change |
|---|---|
| Runs wide in all bends | `--speed 0.9`, then lower `side` under `drift.limits` in the map (9.2 m/s2) and make the line again |
| Slides too little, tidy but dull | `slide` up (14 to 20), `off` down (0.8 to 0.5) |
| Slides too far, nearly turns round | `over` up (40 to 80), or `angle` in `drift.limits` down (32 degrees) |
| Steering looks nervous on video | `shake` and `move` up |
| Crawls in the bends | `slow` up |
| Swings from side to side everywhere | the keys work later than thought: raise `this.late` (0.04 s) in `Planner` |
| Nonsense from the first metre | try `--simple 1 --style clean --speed 0.6`: if that works, the fault is in the model of this car |

## Make the next map
1. Copy `maps/Drift_Yard.json` to `maps/<Name>.json`. Change `name`, `ownGroup`, the names under `trd` and `XLASTID` (a free number; the check says if it is taken).
2. Set `size`, `start` and either `drift` (a course, see above) or `lap` (`box` and `corner`, a plain round). Empty the lists `scene` and `course`, and fill them with the items below.
3. Build, check, look at the top view. Repeat. Each round takes under a minute.
4. Add `--list`, install, drive.

All numbers are metres. x points right (east), z up the page (north), 0,0 is the middle. Turns are degrees clockwise from north.

| Item | Example |
|---|---|
| Line, dashed or closed | `{ "line": [[0,0],[50,0]], "width": 0.12, "dash": [3,6] }` |
| Circle or arc | `{ "arc": [0,10], "r": 30, "from": 0, "to": 180, "paint": "yellow" }` |
| Text | `{ "text": "START", "at": [18,-100], "turn": 90, "size": 4, "stretch": 2.2 }` read when driving along `turn` |
| Arrow, striped box | `{ "arrow": [0,0], "turn": 90, "length": 5 }`, `{ "hatch": [70,-183,110,-147] }` |
| Parking bays | `{ "bays": [-290,142], "n": 20, "double": true, "number": 1 }` |
| Kerbed island with props | `{ "island": [0,0], "size": [3,10], "with": [["mast",[0,0]]] }` |
| Concrete wall with fence | `{ "wall": [[...]], "fence": 0.8 }` round the lot, or open with `"closed": false` |
| Container, stock prop | `{ "container": [282,-195], "turn": 0 }`, `{ "prop": "van red", "at": [246,188] }` |
| Cones | `{ "cones": [[8,-121],[8,-79]], "colour": "green" }`, `{ "row": [[-250,-165],[-70,-165]], "n": 11 }`, `{ "ring": [205,15], "r": 58, "n": 17, "from": 180, "to": -10 }` |
| Old donuts: `n` of them, radius from, to | `{ "donuts": [-250,-100], "r": [9.5, 14.5], "n": 11, "loose": 2.6 }` |
| Old burnouts, looking along `turn` | `{ "burnouts": [2,-100], "turn": 90, "n": 16 }` |
| Old tarmac | `{ "worn": { "cracks": 190, "patches": 34, "joints": 35 } }` |
| Trees outside | `{ "trees": [8,190], "n": 420, "kinds": { "elm": 4 } }` |
| Any of these several times | `"repeat": { "n": 9, "step": [54,0] }` |

Props and materials to choose from are in `maps/donors/Chesterfield.json`. The ground inside a lot is flat. Hills under the wheels need a height in `ground` and `floor` in `tools/map-parts.js`; only the land outside has hills now.

## How it works
- **A donor carries the pictures.** The game opens seven archives by track name. We copy those of the small stock track Chesterfield unchanged (192 MB) under the new name, so all its materials, pictures and props are loaded. It needs no add-on and shares no archives. [data]
- **Everything else is a loose file under the new name.** The game reads those after its archives. [game]
- **Materials are stock**, named by their full path. Our own `.bmt` files are not used, since a loose one has not been tried.

| File | What it is | Ours or the donor's |
|---|---|---|
| `Tracks/<N>/Physics/<N>.csm` | what the wheels feel | ours, `tools/map-physx.js` |
| `Tracks/<N>/<N>.sgb64` | what is seen and where | ours, `tools/map-scene.js` |
| `Tracks/<N>/*.meb` | our 299 meshes | ours, `tools/map-parts.js`, `tools/mesh.js` |
| `Tracks/<N>/<N>_lights.sgb64` | lamps at night | stock lamps at new places |
| `Tracks/_Data/AIW/<N>.aiw`, `triggers.xml` | lap, start places, timing lines | ours, `newLap` and `moveTriggers` in `tools/track-lib.js` |
| `Tracks/_Data/Dynamic/Physics/<N>.env.xml` | cones that fall over | ours, weight 10 kg |
| `Tracks/_Data/LiveTrack/<N>.mrdf` | grid for rain, puddles and rubber | ours |
| `Cameras/<N>.xml` | twenty film cameras with their zones (see below) | ours |
| `<N>.trd`, `GUI/` | track entry and menu pictures | ours. No kart filter, no track limits, all times of day from stage B |
| `<N>.gcl`, `.xcl`, `.enx`, `trackproperties.bin`, start cameras, others | track area, grass, sky | donor's. The track area is not used while track limits are off |

### Collision, `.csm`
Number 330, then for each mesh its size, a PhysX 3.3.4 cooked triangle mesh and a surface number (0 asphalt, 7 grass, 13 concrete, 14 rail, 21 pavement). The search tree inside is stored with the high byte first. Pieces have at most 4,000 triangles. Only front sides count.

### Scene, `.sgb64`
Parts: `FLAT` box tree, `SUMM` objects, `STR1` texts, `OCCL`, `END`, `STR2`. Stock often has a `NODE` part too. We leave it out and keep the last three empty; 9 stock tracks have no `NODE` and 28 an empty `OCCL`. [data] Flags hide an object in chosen seasons. Tarmac exists twice (normal, snow) and grass five times, because those materials differ by season archive.

### Paint and tarmac
Paint is a strip 12 mm above the road, as in stock. The brightness of tarmac is the vertex colour: stock roads use 44 to 110, we use 74 plus or minus 26. Two more settings in `"ground"` change its look: `tile` = how often the stock picture repeats per metre (0.3 as in stock looks like gravel from the chase camera, we use 0.6), `tint` = red, green, blue factors on the brightness. `[0.9, 1, 1.14]` takes the brown out. [game] The picture sizes were measured on stock meshes and are written down in the donor file.

Old tyre marks are strips of the same tar pictures, dark and see-through: the alpha of a vertex says how much the strip covers there. Stock tracks fade their painted skid marks the same way. [code] The tarmac between many marks gets up to 42 percent darker, so the squares of the ground are 2.5 m.

### Replay cameras, `Cameras/<N>.xml`
Each camera works while the car is in its zone, a box. `Dimensions` are **half** sizes. While loading, the game follows the lap to find where it leaves each zone. If the whole lap lies inside one zone it searches for ever: the picture is there, the loading bar stops at a quarter, and the game stops responding. That happened to Drift Yard at its first start, because full sizes were written. With half sizes it loads. [game] `map-check.js` now tests it.

A map with `cameras` gets its own film cameras; without, nine plain ones over the lot. Drift Yard has twenty: 18 along the lap, each for 2 to 4 seconds, most of them half a metre above the ground and 8 to 17 m from the car, one crane over the gate, two long lenses, and one each for the donuts and the skid pad. The car comes towards nearly all of them and grows from about 15 % to 70 % or more of the picture. [ran] [game]

```json
{ "name": "first swing, from the inside", "metre": [262, -16], "up": 0.6, "fov": 0.23, "from": 204, "to": 274 }
```
`metre` is a place on the lap (metres after the start, metres to the right of the line), `from` and `to` the stretch it films. The older way does the same with pieces of the way: `by` (piece, share, metres to the right) and `over`. `at` is a place on the map, `up` the height, `fov` the opening in radians: at 10 m and 0.3 the picture is 5.3 m wide. The tool cuts the stretch into short boxes turned along the line, so a zone never reaches another part of the lap. A camera can have up to 9 zones. [data]

**Leave `zoom` away.** With it the game widens the picture while the car is far and narrows it when it is close, so the car was tiny first and cut off later. [game] The first set of twelve cameras had that fault, and most of them stood too far away.

`bStaticDirection` must be false or the camera does not follow the car: it is false on about 880 of the 1000 tracking cameras of the game and true on all VR cameras, which stand still. [data] Ours follow the car. [game]

**The upper side of a camera is its negative y axis**, as in 4,209 of the 4,269 stock cameras. [data] Ours were first turned the plain way, and the whole replay stood on its head. [game] `map-check.js` now tests it.

**To watch or film a lap:** after `lap.js` press Esc, twice down, Enter ("View replay"). `Y` hides the bar, Enter plays from the start again. With `test-driver.js keys` use 200 ms for each key and half a second between them. No photo mode is needed. [game]

### Weather grid, `.mrdf`
At most 250,000 cells of 6 bytes, here 1.04 m wide. The header is explained in `liveTrack` in `tools/map-build.js`. The number at 0x48 is a guess.

## Proof without the game
| Check | Result |
|---|---|
| All 449 stock scene files read and written again | same bytes, 449 of 449 [ran] |
| All 79 stock collision files read, rebuilt and searched with 3,160 rays | no difference [ran] |
| Drift Yard's collision loaded by the game's own PhysX files, 4,000 rays | all 5 meshes load, 3,999 rays equal to our reader. One grazes a kerb edge [ran] |
| `map-check.js`, 24 checks | all passed on the current map, before that also on stages 0, A and B [ran] |
| Seven planted faults (mesh gone, floor upside down, cone on the lap, cone in the air, taken number, wrong material, old path in a file) | all noticed [ran] |

## In the game

Seen on 27 December with stage C, the full map:

| What | Result |
|---|---|
| Loading | under 30 seconds, and about 7 once the game has loaded it before. The first try loaded for ever, see "Replay cameras" |
| Driving | level ground, the car stands and drives from the start place. All nine cars were driven here |
| Outer wall | solid, also at full speed |
| Frame rate | about 140 per second |
| Tyre smoke | works |
| Tyre marks | there. Faint with the game's own picture, clear with ours: [visuals/fx](../visuals/fx/README.md) |
| Map in the race display | missing, see "Known limits" |
| Rain | the lot gets wet, drops on the windows, the F40 did its donut |
| Night, snow, replay | not tested |

## If a map does not work

This is for the next map, or when Drift Yard stops working after a change. Run `map-check.js` first. Then go through the steps. If the full map does not load, build the stages one by one, install, and test with a car of the Drift class in Free Practice, summer, noon, clear.

| Step | Good | If not |
|---|---|---|
| 1. Track list | "Drift Yard" with logo, map and photo | Not listed: list line missing, build with `--list`. Listed without photo: remove `ownGroup` |
| 2. Load stage C | The car stands on tarmac before a white line, a checkered band and the word START | See the next table, then build stage B, A, 0 in turn |
| 3. Drive straight for 200 m, then a donut | Level, quiet, normal grip and tyre smoke | Bumps on a 20 m pattern: edge flags in the collision. Strange grip: surface number |
| 4. A lap of the course by hand | Cones fall over and lie down | Cones float or sink: height in `.env.xml` |
| 5. Hit wall, container, mast, kerb | The car stops or bumps | Drives through: that solid is missing or inside out |
| 6. One lap of the course, then restart | Time counts, the car is back at the start | No time: `triggers.xml`. Placed elsewhere: `.aiw` |
| 7. Night, rain, snow | Lamps shine, puddles lie, snow on the ground | Dark: `--keep _lights`. Crash in rain: `--keep LiveTrack` |
| 8. Replay | Film cameras take over from each other along the lap and follow the car | Picture stands still: `bStaticDirection`. Trouble while loading: `--keep Cameras` |

| What happens | What it means | Do this |
|---|---|---|
| Endless loading, picture there, bar stops at a quarter | one camera zone holds the whole lap | `map-check.js`, or `--keep Cameras` to be sure |
| Endless loading at stage C, fine at B | cones: too many or a wrong name | fewer cones |
| Endless loading at B, fine at A | a moved stock prop or a lamp | take items out of `scene` in halves |
| Endless loading at A, fine at 0 | our scene or a loose `.meb` | `--stage A --keep _lights`, then tell which |
| Endless loading at 0 | archives, `.csm`, weather grid or `.aiw` | `--stage 0 --keep LiveTrack`; still stuck: the `.csm` |
| The car falls for ever | the game did not take our `.csm` or found the donor's | stage 0 tells: standing on nothing high above the karts is right |
| The car stands, the ground is invisible | the scene loads, our meshes or materials do not | one colour or black: material. Nothing at all: mesh path |
| Ground flickers with the paint | paint too close to the road | raise `above` in the donor file |
| Tufts of 3D grass on the tarmac | the donor's grass map does not know our lot | take `terrain` out of the flags of `grass` in the donor file |
| Crash when loading | a file with a wrong inner size | go down the stages, then use `--keep` |

## Known limits
- No map in the race display. The list of those maps is inside a stock archive; `build/patch` handles only `tracks/*.json` so far.
- Computer drivers follow the course, but nobody has tried them on it. They do not slide.
- What the game shows in a replay when the car is in no camera zone, for example among the parking bays, is not known.
- The donor's sound of crickets, birds and wind stays. Its crowd and loudspeakers are set to silent.
- Fence and wall are solid up to 1.9 m. Behind them is 60 m of grass to stand on, then nothing.
