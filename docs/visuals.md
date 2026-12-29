# Picture quality: what is possible

Research of 27 December 2026. What to do with it is in [visuals/README.md](../visuals/README.md), rules for surfaces in [visuals/materials.md](../visuals/materials.md).

**In short:** real ray tracing (RTX Remix) is impossible in this game. ReShade with free effects gives most of what can be had: contact shadows, bounced light and reflections worked out from the finished picture. The rest comes from our own materials, the time of day and a few hidden settings.

Marks: **proven** = shown for Project CARS 2 by somebody, **read** = read in its files or program, **likely** = works in games like it, **no** = cannot work.

## This PC

GeForce RTX 4080 with 16 GB, driver 621.40, Windows 11, Core i7-9700K, 32 GB. Screen ROG XG27AQ, 27 inch, 2560x1440 at 144 Hz, HDR400 by the maker's data sheet. Drift Yard runs at about 140 frames per second in the [borderless window](window.md), so the card has room. The processor is the older part: settings that make it draw more can cost more than expected.

## ReShade

| Question | Answer | Mark |
|---|---|---|
| Newest version | 6.9.1 of 19 December 2026. Setup 4,171,000 bytes, with add-on support 4,426,008 bytes [1] | |
| Does it run here? | Yes. Version 6.9.1 started with the game on this PC on 27 December 2026, its log has no error, and the six effects of our driving preset compile. Others have published presets for years [2] | proven |
| Which file | `dxgi.dll` next to the program is the one in use here. The game loads `d3d11.dll` and `dxgi.dll` by name at run time, so either should do | proven for `dxgi.dll` |
| Can it read depth? | The usual way failed in 2018; a version that copies the buffer earlier worked, with pictures [3]. That is today's setting "copy depth buffer before clear operations" | proven once |
| With MSAA on? | No. ReShade cannot resolve a multisampled depth buffer in DirectX 11 [4]. **MSAA must be off** | read in its source |
| Which way round is depth? | ReShade's list has no entry for this game. For Automobilista 2, same engine family: not reversed, copy before clears [5] | likely |
| Silent install | `--headless --api d3d11 "<program>"`, but it brings no effects [6] | read in its source |
| Uninstall | `--state uninstall`. Leaves textures and `ReShadePreset.ini` | read in its source |

### Free effects we use

| Effect | Pack | For |
|---|---|---|
| Launchpad | iMMERSE [7] | Surface direction and motion for the others. Must run first |
| MXAO | iMMERSE | Contact shadows |
| Anti Aliasing (SMAA), Sharpen, Film Grain, Solaris (glare) | iMMERSE | as named |
| Local Laplacian | METEOR | Local contrast without hard edges |
| DH_UBER_RT | dh-reshade-shaders [8] | Ray traced bounce light, shadows and reflections on the screen picture. GPL |
| Cinematic DOF | OtisFX [9] | Depth blur of a real lens |
| Vibrance, Lift Gamma Gain | SweetFX | Colour |

All names and ranges in our presets were compared with the source of each effect. The presets are our own values and contain no code of the packs. Do not copy the packs into this folder: each has its own licence.

**Not used because they cost money or need an account:** iMMERSE Pro with RTGI, ReGrade and more (Patreon), RenoDX for real HDR in this game (Nexus account and the add-on version of ReShade).

**Limits of every such effect:** it knows only what is on the screen. No light from behind the camera, no reflection of the hidden side of a car, noise in motion. It also works on the speed display.

## NVIDIA

| Technique | Here? | Why |
|---|---|---|
| RTX Remix (path tracing) | **no** | Only DirectX 8 and 9 games with fixed function drawing [10] |
| DLSS, DLSS ray reconstruction | **no** | The game must build it in |
| Ray traced shadows from the driver | **no** | There is no such driver option for DirectX 11 games |
| Driver ambient occlusion | not found | Works only in games with a profile. Nothing found for this one. MXAO is better |
| DLDSR 1.78x and 2.25x | likely | Works on the output size. 2.25x means 3840x2160 here. In a borderless window the desktop must run at that size |
| RTX HDR | likely | DirectX 11 is supported, needs Windows HDR [11]. This screen reaches only 400 nits, so the gain is small |
| RTX Dynamic Vibrance | likely | Colour filter of the NVIDIA App, no HDR screen needed |
| Smooth Motion | likely | Made-up frames in between, also on RTX 40 [12]. Smoother, not prettier, and steering gets slower. Not for drifting |

## What the game hides

A loose copy of a stock file is ignored while an archive holds the same path ([engine notes](engine.md#how-our-files-get-into-the-game)). So most of these need a patch archive. `visuals/build.js` makes [one for each change](../visuals/README.md#the-archives).

| File | In | Holds | Change prepared |
|---|---|---|---|
| `render\viewsettings.xml` | `IGPHASEACTIVATE.bff` | What is drawn for reflections. Paint of your car: only 100 m far, coarse models. Wet ground: 400 m | 400 m, finer models |
| `cameras\cameraconfig.xml` | `IGPHASEACTIVATE.bff` | Each of 48 cameras renews 3 or 4 of 6 sides of the reflection per frame. Also field of view | 6 of 6 |
| `tracks\_data\tracks.cul` | `IGPHASEACTIVATE.bff`, `BOOTPERSISTENT.bff` | How small a thing may be before it is left out, also in reflections and shadows | 6 becomes 2 for reflections |
| `tracks\_data\weather\*.wtc` | `WEATHERDATA.bff` | Sun, sky, fog, exposure, tone curve, glare, all by height of the sun | race paint mirrors more, smaller sun rings, glare 60 %, more haze at low sun, wet ground mirrors more |
| Colour tables `*_colcube.dds` | `WEATHERTEXTURES.bff` | Last step of the picture. A clear day uses "contrast 20, colour minus 9" | a table of our own |
| `tracks\_data\tracks.lod` | `BOOTPERSISTENT.bff` | Distance of the model steps: 100, 750, 1000 m | none, "track detail" is already highest |
| `cameras\speeddepthoffield.xml` | `IGPHASEACTIVATE.bff` | Blur near the camera at speed | none |
| `Render/postprocessingfilters.xml` | loose in the game folder | Filters of the photo mode, with grain 0.15 | none, ReShade does it better |
| `Settings/PredefinedSettings.xml` | loose | Switches per quality level: glare, god rays, screen dirt, vignette, particles | none, use the menu |

- **`tracks.cul` lies in two archives** with the same content. A patch archive should win over both. [read]
- **Shadow size:** the program knows a shadow map size by name, but no table of sizes was found. "Shadows" is on its highest step (4). More is not possible as far as we know.
- **Sharpening:** `sharpeningstrength` in `graphicsconfigdx11.xml` is off and not in the menu.
- **MSAA:** `antialias` is 3, the highest step. The program has versions for 2, 4 and 8 samples.
- **Colour tables measured:** on a clear day grey 132 becomes 143 and grey 33 becomes 29, blue loses the most. With the mild table grey 132 becomes 138. On a picture of the F40 this changes the average by about 4 of 255: **visible, but small.**
- Shaders are stored compiled and scrambled. We leave them alone.

## Materials

Counted over 235 stock cars, 4,399 materials:

- 200 of 208 paints use fresnel 0.67, and 188 have a fixed full shine, so their shine picture does nothing.
- 69 stock livery archives carry `livery_generic_effects`, 33 carry `livery_standard_paint_chrome`. Both read the shine picture. The second has the race paint switch off.
- Metallic paint is a setting (`metallicColour`, `metallicPower`), used by several shared livery materials.
- Bare metal bodies use colour about 66, shine 191, sharpness 66, fresnel 0.15.

## Still open, only the game can tell

1. Does ReShade see the depth, and which way round?
2. Does the game take these files from a patch archive, and more than one archive at a time?
3. Cost of the finer reflections.
4. Night, rain and replay on Drift Yard.

## Sources

1. [reshade.me](https://reshade.me), sizes from the server's own answer, nothing was downloaded
2. A preset page on [overtake.gg](https://www.overtake.gg/downloads/pcars-2-realistic-reshade-graphics-mod.17359/) (title only, the page refuses automatic reading)
3. [ReShade forum, depth buffer detection modification](https://reshade.me/forum/general-discussion/4083-depth-buffer-detection-modification)
4. [ReShade source](https://github.com/crosire/reshade), `source/d3d11` and `examples/09-depth`. Also [Marty's depth guide](https://guides.martysmods.com/reshade/depth/)
5. [reshade-shaders, list branch](https://github.com/crosire/reshade-shaders/tree/list), `Compatibility.ini` and `EffectPackages.ini`
6. ReShade source, `setup/MainWindow.xaml.cs`
7. [iMMERSE](https://github.com/martymcmodding/iMMERSE), [METEOR](https://github.com/martymcmodding/METEOR)
8. [dh-reshade-shaders](https://github.com/AlucardDH/dh-reshade-shaders)
9. [OtisFX](https://github.com/FransBouma/OtisFX), [SweetFX](https://github.com/CeeJayDK/SweetFX)
10. [RTX Remix](https://github.com/NVIDIAGameWorks/rtx-remix) and its [compatibility page](https://docs.omniverse.nvidia.com/kit/docs/rtx_remix/latest/docs/introduction/intro-compatibility.html)
11. [NVIDIA App announcement](https://www.nvidia.com/en-us/geforce/news/nvidia-app-beta-download/)
12. [NVIDIA on Smooth Motion for RTX 40](https://www.nvidia.com/en-us/geforce/news/nvidia-app-global-dlss-overrides-rtx-40-series-smooth-motion/)

The rest was read in this PC's own game files with `tools/bff.js`.
