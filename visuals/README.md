# Better picture

How to get the game as close to a photo as this PC allows. **State on 27 December 2026, 19:05:** ReShade 6.9.1 is in the game folder with both presets, put there by `node tools/reshade.js install`. `node tools/reshade.js remove` takes every file out again. The game starts with it, and all six effects of the driving preset compile without an error. MSAA is off (the old file is `backup/graphicsconfigdx11.before-reshade.xml`), and the contact shadows show. First look: the blur is off by default because it focused on the wrong place, reflections on dry tarmac, colours and sharpness are toned down. Press the keys for a moment, very short presses get lost. The two archives load without trouble, but side by side on Drift Yard at 18:00 the colours looked almost the same with and without, and no gain from the finer reflections was seen in the chase view. So neither is installed. The test list at the end decides what stays. Where the facts come from: [docs/visuals.md](../docs/visuals.md). Rules for paint, metal, glass, tyres and tarmac: [materials.md](materials.md).

| File | What it is |
|---|---|
| `reshade/Drift-Drive.ini` | Preset for driving: contact shadows, edge smoothing, a little local contrast and sharpness |
| `reshade/Drift-Photo.ini` | Preset for photos and video: ray traced light and reflections, depth blur, fine film grain |
| `reshade/ReShade-additions.ini` | Lines for `ReShade.ini`: depth settings, keys, screenshot folder |
| [`../kit/delorean/fx/TimeJump.fx`](../kit/delorean/fx/README.md) | Our own effect in both presets: the DeLorean's jump at 88 mph. Costs next to nothing until then |
| `check.js` | Checks both presets, and reads ReShade's log after the first start |
| `fx/` | Tyre smoke and tyre marks: [own page](fx/README.md) |
| `patch.js` | Puts our small archives into the game and takes them out again |
| `build.js` | Makes two small archives from this PC's own game files: finer reflections, milder colours. Writes to `visuals/out` only |

## Plan, best gain for the effort first

| # | Step | Gain | Effort | Cost | Sure? |
|---|---|---|---|---|---|
| 1 | Right light: sun 5 to 20 degrees high, clear or light cloud | big | none, pick the time in the menu | none | The game's own tables show a warm sky, and low glare below 10 degrees. Look not compared yet |
| 2 | ReShade with `Drift-Drive.ini` | big: cars stand on the ground instead of floating | 10 minutes once | my guess 1.5 to 3 ms per picture | ReShade runs in this game (seen in its log). Depth: worked for one author in 2018, must be tested |
| 3 | `Drift-Photo.ini` for pictures and video | big in photos | none after step 2 | heavy, not for driving | Same as step 2 |
| 4 | Better materials on our cars and tarmac | big, and works without ReShade | work of the car and map makers | none | Values measured on 235 stock cars |
| 5 | Archive `reflections` | medium: paint mirrors trees and buildings up to 400 m instead of 100 m, all six sides renewed every frame | copy one folder | some processor time, not measured | The files and their use are clear, a patch archive is not yet proven in the game |
| 6 | Supersampling, or DLDSR 2.25x for photos | medium: calm fine lines, fences, spokes | one setting | up to about double the graphics load | DLDSR with the borderless window needs the desktop at that size |
| 7 | Archive `colour` | small: slightly bluer sky, more colour, softer glare | copy one folder | none | Same as step 5 |
| 8 | RTX HDR or RTX Dynamic Vibrance in the NVIDIA App | taste. This screen is only HDR400, so do not expect much | one switch | small | Not proven for this game |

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
6. Copy `Drift-Drive.ini` and `Drift-Photo.ini` next to the program. Put the lines of `ReShade-additions.ini` into the new `ReShade.ini`: replace a line that is there, add the others.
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
| `Drift-Drive.ini`, `Drift-Photo.ini` | this folder | changes if you move a slider |
| `ReShade.log`, `reshade-screenshots/` | made while playing | |

### Uninstall

1. Close the game. Start the setup again, choose the program, **Uninstall**. Or by hand: delete `dxgi.dll`, `ReShade.ini`, `ReShade.log` and `reshade-shaders`.
2. Delete what is left: `ReShadePreset.ini` if there is one, `Drift-Drive.ini`, `Drift-Photo.ini`, the rest of `reshade-shaders`, and `reshade-screenshots` if you do not want the pictures.
3. Turn MSAA back to highest.

**Quick way out if the game does not start:** rename `dxgi.dll` to `dxgi.off`. ReShade is then gone.

## Keys

Ctrl+F7 driving, Ctrl+F8 photo, Ctrl+F9 all effects on and off, Home opens ReShade. In the photo preset Ctrl+F5 switches the ray traced light and Ctrl+F6 the blur. PrintScreen saves two pictures, without and with effects. I have not checked whether the game uses one of these keys itself.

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

Speed, map and menu are drawn on top of the picture, so contact shadows may shine through them. If that disturbs, lower `MXAO_SSAO_AMOUNT`.

## The two archives

```
node --no-warnings --experimental-ffi visuals/build.js
node --no-warnings --experimental-ffi visuals/build.js --check
```

| Part | Copy to | SHA-256 of 27 December 2026 |
|---|---|---|
| `out/reflections/Pakfiles/0004/patch.bff` | `Pakfiles/0004/` in the game folder | `5c948ff20e631aefb26061c189fe71accbe63c150fa50cfc78468f097aa81809` |
| `out/colour/Pakfiles/0003/patch.bff` | `Pakfiles/0003/` | `fb78fbcd2a36fbee830324077349b5d7d530d638c17919ce20c311330c3c626b` |

**Tried in the game on 27 December 2026, both stay out.** `reflections`: no difference to be seen on the RX-7 or on the bare steel of the DeLorean, which mirrors the trees just as well without it. `colour`: the sky a little bluer, the glare a little softer, a matter of taste. The game ran with both at once, at the same speed (137 updates per second without, 143 and 142 with). **[game]**

- In and out, game closed: `node visuals/patch.js on colour`, `node visuals/patch.js off`, `… status`.
- **They add files and change none.** `off` deletes the folders `Pakfiles/0003`, `0004` and `0005` again, but only files that are ours.
- `out/<part>/changes.txt` lists every changed line with the old and new number.
- `0000` belongs to the maps in the race display and `0009` to `tools/go.js`. By the code the game takes every numbered folder from 0015 to 0000. Several at once are untested.
- With ReShade's own colour effects on, try the picture without `colour` first.

## Test in the game

Same car, place, time and camera for every pair. Three places: F40 from the front corner on Drift Yard, RX-7 from the rear corner, cockpit view while standing. Time: 15 June, 19:00, clear. Note frames per second each time. Make pairs with `tools/compare.ps1 -Before a.png -After b.png -Out pair.jpg`.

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
| 9 | Archive `reflections` alone | trees and lamp posts in the doors, frames per second | clearly more in the paint, less than 10 % slower |
| 10 | Archive `colour` alone | sky, red and lime paint, white parts | taste of the owner |
| 11 | Rain on Drift Yard, and night | wet ground, lamps | never looked at so far |
| 12 | Everything out again | same picture as 1 | uninstall works |

If 9 and 10 show no change at all, the game does not take these files from a patch archive. Then remove the folders; nothing else is needed.
