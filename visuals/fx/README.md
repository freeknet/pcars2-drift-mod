# Tyre smoke and tyre marks

The game's own smoke needs about 6 seconds of sliding before one sees much of it, and its marks are pale. Slides here last 2 to 9 seconds. This folder makes a small archive with our own numbers and pictures. No file of the game is changed.

ReShade cannot do this. It only filters the finished picture.

## Build and switch on

Game closed. `N` stands for `node --no-warnings --experimental-ffi`.

| To do | Command |
|---|---|
| Make the picture of the marks | `N visuals/fx/mark-art.js --out build/fx` |
| Build the archive into `visuals/out/smoke` | `N visuals/fx/build.js`, then `N visuals/fx/build.js --check` |
| Put it into the game, take it out, look | `node visuals/patch.js on smoke`, `off smoke`, `status` |
| Sketch of the smoke without the game | `N visuals/fx/preview.js --out <folder>` (`--stock` for the game's own) |

Take the old archive out before you build again: `patch.js` only touches a file that it knows as ours.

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
