# Tyre smoke and tyre marks

The game's own smoke needs about 6 seconds of sliding before one sees much of it, and its marks are pale. Slides here last 2 to 9 seconds. This folder makes a small archive with our own numbers and pictures. No file of the game is changed.

ReShade cannot do this. It only filters the finished picture.

## Build and switch on

Game closed. `N` stands for `node --no-warnings --experimental-ffi`.

| To do | Command |
|---|---|
| Make the picture of the marks | `N visuals/fx/mark-art.js --out build/fx` |
| Make the pictures of the smoke, 1 to 2 minutes | `N visuals/fx/smoke-art.js --out build/fx` (needs Edge or Chrome) |
| Build the archive into `visuals/out/smoke` | `N visuals/fx/build.js`, then `N visuals/fx/build.js --check` |
| Put it into the game, take it out, look | `node visuals/patch.js on smoke`, `off smoke`, `status` |
| Sketch of the smoke without the game | `N visuals/fx/preview.js --out <folder>` (`--stock` for the game's own) |

`patch.js on smoke` also swaps an older build of ours for the new one. It never touches a file it does not know.

## Files

| File | What it does |
|---|---|
| `recipe.js` | **All our numbers.** Change the look here |
| `build.js` | Applies the recipe to the game's files and packs the archive. `--probe` makes everything red, to see whether the game takes our files |
| `psx.js` | Changes the game's effect files, and stops when a change hits nothing |
| `mark-art.js`, `mark-view.js` | Calculate the mark picture, and pictures to judge it by |
| `smoke-art.js`, `smoke-sim.js`, `smoke-browser.js`, `smoke-encode.js`, `smoke-preview.js` | Calculate a finer smoke picture |
| `preview.js` | The sketch. How often the game makes a puff and how wind moves it are guesses in it |

## What we know

- **[game]** An archive in `Pakfiles/0005` wins over the game's own effect files. Seen on 28 December 2026 with the red probe: smoke and marks were both red.
- **[game]** Two files make the smoke of the player's car: `tyre_smoke_cloud.psx` stays behind on the road, `tyre_smoke_local.psx` moves with the car.
- **[game]** Smoke that starts close to the wheel fills the F40 from inside and shows white through its open tail. It has to start behind the tyre.
- **[code]** The mark picture repeats every half metre. Anything uneven along it shows up as a ladder.
- **[code]** When a tyre smokes is decided by three numbers in `effectstweaking.bin`: wheelspin, slide angle, sideways slip. Stock asks for 48 degrees of slide at 73 km/h, and below 54 km/h no slide is enough. They count for every car on every track.
- **[code]** The game makes puffs by time or by distance, whichever gives more. On the spot only the time counts, and the particle density setting of the game takes a part of it away.
- **[code]** `LimitFill` hides a puff once others cover 65 % of it. That thins dense smoke right behind the car, so it is off in the cloud.
- **[code]** Front wheels leave no marks on tarmac, and in the wet there is no tyre smoke. Both come from the surface table, which we do not change.
- **[code]** A mark's darkness comes from the picture alone. The game only fades it between half and full strength.
