# Better picture

How to get the game as close to a photo as this PC allows. Where the facts come from: [docs/visuals.md](../docs/visuals.md). Rules for paint, metal, glass, tyres and tarmac: [materials.md](materials.md).

**State on 28 December 2026:** ReShade 6.9.1 is in the game folder, put there by `node tools/reshade.js install`, and `remove` takes every file out again. MSAA is off (the old file is `backup/graphicsconfigdx11.before-reshade.xml`), and the contact shadows show. The archives `smoke`, `look`, `tarmac` and `wet` are in the game and were compared there with and without ([results](../docs/game-results.md)). `paint`, `tone` and `air` are inside `look`. `Drift-Max.ini` was driven too: no difference to see, for about a fifth more work of the graphics card. So it is not switched on. `tools/go.js` now starts at 18:00 with light cloud, before it was 16:00 and clear.

| File | What it is |
|---|---|
| `reshade/Drift-Drive.ini` | Preset for driving: contact shadows, edge smoothing, a little local contrast and sharpness |
| `reshade/Drift-Photo.ini` | Preset for photos and video: ray traced light and reflections, depth blur, fine film grain |
| `reshade/Drift-Max.ini` | Trial for driving: `Drift-Drive.ini` plus light that bounces between the things on the screen |
| `reshade/ReShade-additions.ini` | Lines for `ReShade.ini`: depth settings, keys, screenshot folder |
| [`../kit/delorean/fx/TimeJump.fx`](../kit/delorean/fx/README.md) | Our own effect in all presets: the DeLorean's jump at 88 mph. Costs next to nothing until then |
| `check.js` | Checks the presets and their keys, and reads ReShade's log after the first start |
| `fx/` | Tyre smoke and tyre marks: [own page](fx/README.md) |
| `patch.js` | Puts our small archives into the game and takes them out again |
| `build.js` | Makes the small archives from this PC's own game files, [one for each change](#the-archives). Writes to `visuals/out` only |

## Plan, best gain for the effort first

| # | Step | Gain | Effort | Cost | Sure? |
|---|---|---|---|---|---|
| 1 | Right light: sun 5 to 20 degrees high, clear or light cloud | big | none. `go.js` does it by itself. In the game's menu the owner picks 18:00 and Light Cloud once | none | Our own pictures: flat at 16:00, strong at sunset. Light cloud against clear not compared yet |
| 2 | ReShade with `Drift-Drive.ini` | big: cars stand on the ground instead of floating | 10 minutes once | my guess 1.5 to 3 ms per picture | ReShade runs in this game (seen in its log). Depth: worked for one author in 2018, must be tested |
| 3 | `Drift-Photo.ini` for pictures and video | big in photos | none after step 2 | heavy, not for driving | Same as step 2 |
| 4 | Better materials on our cars and tarmac | big, and works without ReShade | work of the car and map makers | none | Values measured on 235 stock cars |
| 5 | Archive `look` | medium to big: natural colours, sky and trees in the doors of seven cars, no large rings over the car | one command | none | Colours: sketched on real screenshots. That the block `RaceCarPaint` belongs to our race paint is a guess from its name |
| 6 | Supersampling, or DLDSR 2.25x for photos | medium: calm fine lines, fences, spokes | one setting | up to about double the graphics load | DLDSR with the borderless window needs the desktop at that size |
| 7 | Archives `tarmac` and `wet` | small on dry ground, big in rain [game] | one command | nothing measured, 144 with and without | Both are in |
| 8 | `Drift-Max.ini` | none seen while driving [game] | none after step 2 | my guess 1.5 to 3 ms, so not together with DLDSR | Must win in motion: no trails, no light around the speed display |
| 9 | RTX HDR or RTX Dynamic Vibrance in the NVIDIA App | taste. This screen is only HDR400, so do not expect much | one switch | small | Not proven for this game |

**RTX Remix (real path tracing) cannot work here.** It is made for DirectX 8 and 9 games, this one is DirectX 11. What we call ray tracing below runs on the finished picture: it only knows what is on the screen.

## Settings in the game first

ReShade cannot read depth while the game's MSAA is on. So the first line is a must for steps 2 and 3.

| Menu | Now | With ReShade | Line in `graphicsconfigdx11.xml` |
|---|---|---|---|
| MSAA | highest | **Off** | `antialias="3"` becomes `antialias="0"` |
| Post AA (SMAA, FXAA) | off | off, the preset does it | `smaafxaa="0"` stays |
| Super Sampling | off | off for driving, try the lowest step for photos | `supersampling="0"` |
| Motion blur | low | low for driving, off for still photos | `motionblurLevel="1"` |
| Shadows, reflections, cars, track | highest | leave | nothing to gain |
| Vignette, Screen Dirt, Lens Flare | - | off for photos | kept in the player profile |

Without ReShade: leave MSAA on and try `sharpeningstrength="0.6"`. The value is not in the menu. Players use 1.1 to 1.6 in VR; on a screen that is too much for my taste.

Use the menu where it has the option. If a line is changed by hand: close the game, keep a copy of the file, change only that number.

## Install ReShade

The owner has allowed ReShade from reshade.me with its free effect packs. **Game closed.** Everything goes next to `pCARS2AVX.exe`.

1. Note what is there now. Before ReShade the game folder had no `d3d11.dll`, `dxgi.dll` or `ReShade.ini`. If one is there and it is not in the table below, stop and find out whose it is.
2. Download `ReShade_Setup_6.9.1.exe` from reshade.me, 4,171,000 bytes. Take the normal version, not the one "with full add-on support": it is signed, and enough.
3. Check it, in PowerShell. The signer must be `CN=ReShade`. Windows may give the status `UnknownError` instead of `Valid`: it did so for the installed `dxgi.dll`, probably because ReShade signs with a certificate of its own. `HashMismatch` or `NotSigned` means: do not use it. Note the hash in the table below.
   ```powershell
   Get-AuthenticodeSignature .\ReShade_Setup_6.9.1.exe | Format-List Status, SignerCertificate
   Get-FileHash .\ReShade_Setup_6.9.1.exe
   ```
4. Start it, choose `pCARS2AVX.exe`, then **DirectX 10/11/12**. If it wants to name its file `dxgi.dll`, that is fine too; note which one it was.
5. Tick these packs, nothing else: **Standard effects**, **SweetFX**, **iMMERSE**, **METEOR**, **dh-reshade-shaders**, **OtisFX**. All are free. Do not take packs that need an account or a payment.
6. Copy the three presets `Drift-*.ini` next to the program. Put the lines of `ReShade-additions.ini` into the new `ReShade.ini`: replace a line that is there, add the others.
7. Start the game with the desktop icon. After the main menu is up, close it and run:
   ```
   node visuals/check.js
   node visuals/check.js --log "<game folder>/ReShade.log"
   ```

**Without a window** the setup can do step 4 as `ReShade_Setup_6.9.1.exe --headless --api d3d11 "<full path of pCARS2AVX.exe>"`. By its source this puts in ReShade only and **no effect packs**. So for this mod the window is the simpler way.

### Files to note

Read on 27 December 2026 from the installed files. After a new version, fill it in again with `Get-FileHash <file>`.

| File next to the program | From | SHA-256 |
|---|---|---|
| `dxgi.dll`, 5,395,736 bytes, version 6.9.1.2253 | setup | `6a8c5eef0e68edc7cbc97d5bb215a765345bf02d945d2fd16d7807f77cc4a5a5` |
| `ReShade.ini` | setup, then our lines | changes while in use |
| `ReShadePreset.ini` | setup or first start, not there now | changes while in use |
| `reshade-shaders/` | effect packs | 153 files |
| `Drift-Drive.ini`, `Drift-Photo.ini`, `Drift-Max.ini` | this folder | changes if you move a slider |
| `ReShade.log`, `reshade-screenshots/` | made while playing | |

### Uninstall

1. Close the game. Start the setup again, choose the program, **Uninstall**. Or by hand: delete `dxgi.dll`, `ReShade.ini`, `ReShade.log` and `reshade-shaders`.
2. Delete what is left: `ReShadePreset.ini` if there is one, the presets `Drift-*.ini`, the rest of `reshade-shaders`, and `reshade-screenshots` if you do not want the pictures.
3. Turn MSAA back to highest.

**Quick way out if the game does not start:** rename `dxgi.dll` to `dxgi.off`. ReShade is then gone.

## Keys

Ctrl+F7 driving, Ctrl+F8 photo, Ctrl+F11 driving with bounce light, Ctrl+F9 all effects on and off, Home opens ReShade. In the photo and the bounce light preset Ctrl+F5 switches the ray traced light, in the photo preset Ctrl+F6 the blur. Press for a moment, very short presses get lost. PrintScreen saves two pictures, without and with effects. I have not checked whether the game uses one of these keys itself.

## If the depth is wrong

Open ReShade with Home and switch on **DisplayDepth**. Right: the left half shows smooth surface colours, the right half goes from dark near you to light far away.

| You see | Do |
|---|---|
| One flat colour everywhere | Is MSAA really off? Then open the tab Add-ons, Generic Depth, and pick the row with 2560x1440 and the most draw calls |
| Near is light, far is dark | `RESHADE_DEPTH_INPUT_IS_REVERSED=1` |
| Upside down | `RESHADE_DEPTH_INPUT_IS_UPSIDE_DOWN=1` |
| Many thin stripes | `RESHADE_DEPTH_INPUT_IS_LOGARITHMIC=1` |
| The depth comes and goes | `DepthCopyBeforeClears=2`, then try the numbers of `DepthCopyAtClearIndex` |
| Right in the menu, gone while driving | The signed version switches depth off when it sees network traffic. Turn off UDP in the game's options, or use the add-on version |

The values in our lines come from Automobilista 2, a game on the same engine. For Project CARS 2 ReShade has no entry of its own.

Speed, map and menu are drawn on top of the picture, so contact shadows may shine through them. If that disturbs, lower `MXAO_SSAO_AMOUNT`. In `Drift-Max.ini` the lit display could also throw light on the car. The effect avoids the outer 256 pixels, but the speed dial reaches further in. ReShade's `UIMask` could keep it out completely. It needs a picture of the display, painted from a screenshot, and is not made yet.

## The archives

`N` stands for `node --no-warnings --experimental-ffi`.

| To do | Command |
|---|---|
| Build all parts, or some | `N visuals/build.js`, `N visuals/build.js air wet` |
| Read them again and compare | `N visuals/build.js --check` |
| Another number | `N visuals/build.js look mirror=0.9` (0.4 to 0.9), `haze=2500` (1000 to 5000), `tarmac bumps=0.5` (0 to 1) |
| In, out, look. Game closed | `node visuals/patch.js on look tarmac wet`, `off`, `off wet`, `status` |

| Part | Place in `Pakfiles` | What it changes |
|---|---|---|
| `paint` | `0003` | Race paint mirrors at 0.75 instead of 0.4, stickers on it at 0.6. Counts for BMW, Escort, F40, GT86, MX-5, R34, RX-7 and every stock car with race paint. Normal paint has 0.9 |
| `tone` | `0003` | Our own colour table over the finished picture: grey road instead of brown, blue sky instead of turquoise, a soft foot in the shadows, white that does not burn out. Nights keep the stock table |
| `air` | `0003` | Rings of the sun at a quarter, glow at 60 % (also in the cockpit), more haze and stronger light shafts at low sun |
| `look` | `0003` | `paint`, `tone` and `air` together |
| `tarmac` | `0006` | Relief of the stones on, and the shine that other stock roads have. Drift Yard and the stock kart track Chesterfield share this road |
| `wet` | `0007` | Puddles mirror 0.45 by day and 0.7 at night (stock 0.2 to 0.5) and are larger. Rain, storm and thunderstorm. Light rain mirrors with the numbers of the base file and stays |
| `reflections` | `0004` | Paint mirrors 400 m instead of 100 m. Tried, no difference seen, stays out |
| `smoke` | `0005` | Tyre smoke and marks: [own page](fx/README.md) |

- **`paint`, `tone`, `air` and `look` change the same file**, `default_clear.wtc`, with which every weather begins. Two archives with the same file would hide each other. So they share one place, and `on air` takes `paint` out. To compare, put in one of the single ones. To keep them, put in `look`. If one of the three loses, take it out of `look` in `build.js`.
- **They add files and change none.** `off` deletes the folders again, but only files that are ours.
- `out/<part>/changes.txt` lists every changed value with the old and new number.
- `0000` belongs to the maps in the race display and `0009` to `tools/go.js`. By the code the game takes every numbered folder from 0015 to 0000. Several at once ran together on 27 December 2026. **[game]**

### Why the numbers are what they are

- **A colour table in `0003` works. [game]** The first try of 27 December (part `colour`, now gone) only named the mildest stock table. Measured in the pictures of that day, sky and road moved by 2 to 5 of 255, and the road became browner, because that table keeps more colour. So we make our own table. We put it over the stock table `cont10_desat0`: if the game ignored ours, the mild one would still be there. That the game takes a table from a patch archive is a **[guess]**, the smoke pictures come that way.
- **Checked on screenshots. [tested]** A sketch takes the stock table out of a real screenshot and puts another one in. For the stock table it was within 4 of 255 of what the game then showed. With ours the road of Drift Yard at 18:00 goes from (95, 73, 57) to (83, 71, 63).
- **The game's own tone curve stays as it is.** The plan was `HDRInsomniac` B 0, C 0.3, T 0.4, S 0.86 with exposure 0.85. In the same sketch that made the road darker and browner, (86, 59, 42), and mild values could not be seen. The table does the job in a place that is known to work.
- **Haze [calculated, the formula is a guess from the names]:** at 400 m 1.5 % instead of 0.7 %, at 1 km 6 % instead of 3 %, at 5 to 10 degrees of sun. If it is too little, `haze=2500`.
- **Storm has puddle numbers of its own**, which come after those of rain. So `wet` changes both files. The water level is left alone, because it may change the grip. That the size of the puddles does not is a **[guess]**: drive a donut in the rain before and after.
- **The relief picture shows stones, no large waves.** Expect it near the camera and at low sun, not over the whole lot.

## Test in the game

Same car, place, time and camera for every pair. Three places: F40 from the front corner on Drift Yard, RX-7 from the rear corner, cockpit view while standing. Start with `tools/go.js`, 18:00 and **clear**, because clouds may differ from start to start. Note frames per second each time. Make pairs with `tools/compare.ps1 -Before a.png -After b.png -Out pair.jpg`.

| # | Change | Look at | Stays if |
|---|---|---|---|
| 1 | Nothing. Pictures of today | - | base for all others |
| 2 | Time 13:00 against 19:00 | sky, paint, shadows | decides the time for the film |
| 3 | MSAA off, no ReShade | jagged edges, frames per second | base for ReShade |
| 4 | ReShade in, effects off (Ctrl+F9) | the game starts, Alt+Tab still works, frames per second | no crash in 10 minutes |
| 5 | DisplayDepth on Drift Yard, on a stock track and in the cockpit | the table above | depth is steady while driving |
| 6 | Drive preset | dark contact under tyres and sills, halo round the car against the sky, speed display, mirrors | over 100 frames per second, no halo, no flicker |
| 7 | Photo preset | light bounced on the lower body, noise, ghost edges | better than 6 in a still picture |
| 8 | Photo preset, car drives past | trails behind the car | decides whether film uses 7 or 6 |
| 9 | Archive `paint` alone, RX-7 and F40 beside the trees. DeLorean as a check | sky and trees in the doors | more in the paint of RX-7 and F40, white cars not like glass, **no change on the DeLorean**. A change there means the switch works in another way |
| 10 | Archive `tone` alone, at 13, 18 and 22 | road grey, sky blue, shape in black parts | the change is there at all, and the owner likes it |
| 11 | Archive `air` alone, F40 against the sun at 18 and 19, then a stock track by day | rings, glow, depth between the trees | rings no longer over the car, the distance not milky |
| 12 | Archive `tarmac` alone, low camera, sun from the side, then a donut and a lap | relief near the camera, flicker further away | visible, no flicker, same grip |
| 13 | Archive `wet` alone, `--weather rain` at 18 and 22, F40 | lamps and sky in the ground, grip | more in the ground, same grip |
| 14 | `Drift-Max.ini` against `Drift-Drive.ini`, a drift past the trees | trails behind the car, light around the speed display, frames per second | better in motion, over 120 frames per second. If it trails, `iGIFrameAccu=8` |
| 15 | Everything out again | same picture as 1 | uninstall works |

If one archive shows no change at all, the game does not take that file from a patch archive. Then take it out with `patch.js off`; nothing else is needed.
