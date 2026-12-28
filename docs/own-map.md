# Making our own map

We can make a map from nothing: our own ground, our own scene, our own course. The first one is **Drift Yard**, a parking lot of 640 x 420 m with cones. This page says how it works, how to make the next one, and what to look for in the game.

**It works in the game** (27 December 2026): it loads in under 30 seconds the first time and in about 7 after that, drives, the outer wall is solid at full speed, and it runs at about 140 frames per second. Details under "In the game" below.

Tags: [game] seen in the game. [ran] checked by running a tool. [data] seen in the stock files. [guess] not proven.

![Drift Yard](../maps/Drift_Yard.png)

The picture comes from `tools/map-view.js`. Ground, paint, walls, lamps and cones are the finished files with the stock pictures. Trees, vans and houses are stand-ins. Light and tarmac look different in the game.

## Build it
```
node --no-warnings --experimental-ffi tools/map-build.js Drift_Yard            build/maps/Drift_Yard, half a minute
node --no-warnings --experimental-ffi tools/map-check.js Drift_Yard            22 checks on the finished files, 2 seconds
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

## Make the next map
1. Copy `maps/Drift_Yard.json` to `maps/<Name>.json`. Change `name`, `ownGroup`, the names under `trd` and `XLASTID` (a free number; the check says if it is taken).
2. Set `size`, `start` and `lap`. Empty the lists `scene` and `course`, and fill them with the items below.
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
| Tyre marks | `{ "marks": [-220,-100], "r": 13, "from": 0, "to": 330 }` |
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
| `Tracks/<N>/*.meb` | our 298 meshes | ours, `tools/map-parts.js`, `tools/mesh.js` |
| `Tracks/<N>/<N>_lights.sgb64` | lamps at night | stock lamps at new places |
| `Tracks/_Data/AIW/<N>.aiw`, `triggers.xml` | lap, start places, timing lines | ours, `newLap` and `moveTriggers` in `tools/track-lib.js` |
| `Tracks/_Data/Dynamic/Physics/<N>.env.xml` | cones that fall over | ours, weight 10 kg |
| `Tracks/_Data/LiveTrack/<N>.mrdf` | grid for rain, puddles and rubber | ours |
| `Cameras/<N>.xml` | nine replay cameras, each with its zone (see below) | ours |
| `<N>.trd`, `GUI/` | track entry and menu pictures | ours. No kart filter, no track limits, all times of day from stage B |
| `<N>.gcl`, `.xcl`, `.enx`, `trackproperties.bin`, start cameras, others | track area, grass, sky | donor's. The track area is not used while track limits are off |

### Collision, `.csm`
Number 330, then for each mesh its size, a PhysX 3.3.4 cooked triangle mesh and a surface number (0 asphalt, 7 grass, 13 concrete, 14 rail, 21 pavement). The search tree inside is stored with the high byte first. Pieces have at most 4,000 triangles. Only front sides count.

### Scene, `.sgb64`
Parts: `FLAT` box tree, `SUMM` objects, `STR1` texts, `OCCL`, `END`, `STR2`. Stock often has a `NODE` part too. We leave it out and keep the last three empty; 9 stock tracks have no `NODE` and 28 an empty `OCCL`. [data] Flags hide an object in chosen seasons. Tarmac exists twice (normal, snow) and grass five times, because those materials differ by season archive.

### Paint and tarmac
Paint is a strip 12 mm above the road, as in stock. The brightness of tarmac is the vertex colour: stock roads use 44 to 110, we use 74 plus or minus 26. The picture sizes were measured on stock meshes and are written down in the donor file.

### Replay cameras, `Cameras/<N>.xml`
Each camera works while the car is in its zone, a box. `Dimensions` are **half** sizes. While loading, the game follows the lap to find where it leaves each zone. If the whole lap lies inside one zone it searches for ever: the picture is there, the loading bar stops at a quarter, and the game stops responding. That happened to Drift Yard at its first start, because full sizes were written. With half sizes it loads. [game] `map-check.js` now tests it.

### Weather grid, `.mrdf`
At most 250,000 cells of 6 bytes, here 1.04 m wide. The header is explained in `liveTrack` in `tools/map-build.js`. The number at 0x48 is a guess.

## Proof without the game
| Check | Result |
|---|---|
| All 449 stock scene files read and written again | same bytes, 449 of 449 [ran] |
| All 79 stock collision files read, rebuilt and searched with 3,160 rays | no difference [ran] |
| Drift Yard's collision loaded by the game's own PhysX files, 4,000 rays | all 5 meshes load, 3,999 rays equal to our reader. One grazes a kerb edge [ran] |
| `map-check.js`, 22 checks | all passed on the current map, before that also on stages 0, A and B [ran] |
| Seven planted faults (mesh gone, floor upside down, cone on the lap, cone in the air, taken number, wrong material, old path in a file) | all noticed [ran] |

## In the game

Seen on 27 December with stage C, the full map:

| What | Result |
|---|---|
| Loading | under 30 seconds, and about 7 once the game has loaded it before. The first try loaded for ever, see "Replay cameras" |
| Driving | level ground, the car stands and drives from the start place. All eight cars were driven here |
| Outer wall | solid, also at full speed |
| Frame rate | about 140 per second |
| Tyre smoke | works |
| Tyre marks | there, but faint |
| Map in the race display | missing, see "Known limits" |
| Night, rain, snow, replay | not tested |

## If a map does not work

This is for the next map, or when Drift Yard stops working after a change. Run `map-check.js` first. Then go through the steps. If the full map does not load, build the stages one by one, install, and test with a car of the Drift class in Free Practice, summer, noon, clear.

| Step | Good | If not |
|---|---|---|
| 1. Track list | "Drift Yard" with logo, map and photo | Not listed: list line missing, build with `--list`. Listed without photo: remove `ownGroup` |
| 2. Load stage C | The car stands on tarmac before a white line and the word START | See the next table, then build stage B, A, 0 in turn |
| 3. Drive straight for 200 m, then a donut | Level, quiet, normal grip and tyre smoke | Bumps on a 20 m pattern: edge flags in the collision. Strange grip: surface number |
| 4. Slalom, handbrake box, eight, sweeper | Cones fall over and lie down | Cones float or sink: height in `.env.xml` |
| 5. Hit wall, container, mast, kerb | The car stops or bumps | Drives through: that solid is missing or inside out |
| 6. One lap round the middle, then restart | Time counts, the car is back at the start | No time: `triggers.xml`. Placed elsewhere: `.aiw` |
| 7. Night, rain, snow | Lamps shine, puddles lie, snow on the ground | Dark: `--keep _lights`. Crash in rain: `--keep LiveTrack` |
| 8. Replay | Cameras round the lot | `--keep Cameras` |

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
- Tyre marks are faint. The reason was not looked for.
- No map in the race display. The list of those maps is inside a stock archive; `build/patch` handles only `tracks/*.json` so far.
- Computer drivers follow the simple lap round the middle, not the drift course.
- The donor's sound of crickets, birds and wind stays. Its crowd and loudspeakers are set to silent.
- Fence and wall are solid up to 1.9 m. Behind them is 60 m of grass to stand on, then nothing.
