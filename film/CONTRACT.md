# The film: who makes what, and how the parts fit

The parts of the promo film and what they expect from each other. How to make the film: [README.md](README.md).

**Fixed numbers:** 1920 x 1080, 60 pictures a second, 80 s = 4,800 pictures. 144 beats a minute: one beat = 25 pictures, one bar (4 beats) = 100 pictures = 1.6667 s, 48 bars. Everything is a function of time. No `Date`, no `Math.random`: a picture made twice is the same twice.

**Tools here:** Node.js 26 (`node --no-warnings`), no packages, nothing downloaded. ffmpeg 9.1 is in the path. Microsoft Edge or Chrome run headless through the DevTools protocol (Node has `WebSocket`), with a user folder of their own under `build/film/tmp`, never the owner's profile. No Python. Plain JavaScript in the browser, WebGL 2 allowed.

| Bars | Seconds | Part | Picture | Words |
|---|---|---|---|---|
| 0-4 | 0-6.67 | **Cold open** | night, lamps come on, details of the F40, engine | A PROJECT CARS 2 MOD / TAUGHT TO GO SIDEWAYS |
| 4-8 | 6.67-13.33 | **Build** | our own meshes as lines: car parts fly together, music rises | names of the parts, real counts |
| 8 | 13.33 | **Drop: title** | F40 sideways | DRIFT (large) |
| 8-14 | 13.33-23.33 | **F40** | film cameras on the cone course | Ferrari F40 Widebody, 695 hp, 1,160 kg |
| 14-16 | 23.33-26.67 | **Seven liveries** | same picture, another livery on every beat | #32 #73 ... SEVEN LIVERIES |
| 16-22 | 26.67-36.67 | **RX-7** | film cameras, close, sun and rain | Mazda RX-7 FD3S, 450 hp, 1,180 kg, EVERY PANEL IS OUR OWN |
| 22-28 | 36.67-46.67 | **Tidebreaker and Static** | Tidebreaker by day, Static at dusk and at night | 540 hp, 1,510 kg and 342 hp, 1,290 kg |
| 28-32 | 46.67-53.33 | **Breakdown: the map** | course draws itself as a line, then the crane camera | OUR OWN MAP, 640 x 420 m, 207 cones, 937 m |
| 32-36 | 53.33-60 | **The script drives** | one slide with its real data on top | angle, speed, line, and the time of this lap |
| 36-42 | 60-70 | **Everything** | ten cars, four tracks, night, rain, two cuts a bar and faster | names of cars and tracks |
| 42-46 | 70-76.67 | **Finale** | best slides, long | |
| 46-48 | 76.67-80 | **End card** | black | DRIFT, for Project CARS 2 |

Look: dark, precise, warm light. Colours: signal lime `#C6FF1A` (the RX-7), warm white `#F4F1EA`, near black `#0B0C0E`, red `#E5262B` only for the F40. One type family, condensed and heavy for large words, a light one with wide spacing for small ones. Take fonts that Windows 11 brings (Bahnschrift has widths and weights). Thin lines, measuring marks, small numbers that are true. No clichés: no lens flare stock look, no glitch on everything, no fake loading bars. Words stay long enough to be read: at least 0.35 s for each word.

Honest: every number on the screen is a real one from this repository. No logos of car makers, of the game or of a film drawn by us.

**The numbers and names of all eleven cars and four tracks** are in the two tables of [README.md](../README.md). Use those and no others.

## Layers (names are fixed, the timeline calls them)

| Layer | Full screen? | Data | What |
|---|---|---|---|
| `words` | see-through | `{ lines: ['TAUGHT TO', 'GO SIDEWAYS'], place: 'centre' or 'left' or 'low' or 'top', size: 'l' or 'm' or 's', accent }` | statements over the picture |
| `title` | see-through | `{ text: 'DRIFT', sub: 'PROJECT CARS 2' }` | the main title on the drop, bar 8. Hits on the first picture |
| `carcard` | see-through | `{ name, sub, hp, kg, facts: [], accent, side: 'left' or 'right' }` | name and numbers of a hero car. Must leave the car free: stays in a third at the edge |
| `tag` | see-through | `{ name, sub, n, of, accent }` | small label for fast cuts (0.4 to 0.9 s long): a car, a track, a livery "3 / 6" |
| `frame` | see-through | `{ label, code }` | thin marks at the edge, running time code of the film, very quiet |
| `endcard` | yes, black | `{}` | the end |
| `course` | yes, dark, or `{ back: false }` | `{ mode: 'draw' or 'mini', csv }` | the map draws itself: line of Seven Swings, cones, bends numbered. `mini`: small, in a corner, with the car running on it |
| `telemetry` | see-through | `{ file, from, accent }` | real driving data of one lap over the picture of the same lap: angle, speed, steering, throttle, metres off the line. `file` is JSON made by `film/data.js` from `runs/*.csv`, `from` the second of the recording at t = 0 |
| `mesh-build` | yes, near black | `{ part: 'f40' or 'rx7' or 'delorean' or 'all' }` | our meshes as lines that become a car |

**Try a layer:** `node --no-warnings film/preview.js <name> --dur 3 --at 0,0.5,2.9 --data '{…}' [--back picture.jpg] [--sheet 24]` writes pictures to `build/film/preview`. Pages are served with this folder as the root, so a layer may `fetch('/build/film/mesh/f40.bin')` or `fetch('/maps/Drift_Yard.line.json')`. Browser without a window and file server: `film/lib/browser.js`.

## Parts

| Folder | Makes | Interface |
|---|---|---|
| `film/render.js`, `film/page/` | the renderer | `node film/render.js [--from 13.3 --to 20] [--scale 0.5] [--workers 4] [--still 13.4 --out x.png] [--timeline file.js]` writes `build/film/film.mp4` |
| `film/gfx/<name>.js` | motion graphics | browser script: `Film.gfx('<name>', { async load(data) {}, draw(ctx, t, dur, data, W, H) {} })`. `ctx` is a 2D canvas context, already cleared, see-through. `t` seconds since the layer began. W, H are always 1920, 1080 (the renderer scales) |
| `film/mesh/` | our own meshes as moving lines | the same interface, `Film.gfx('mesh-…', …)`. Draws with WebGL on a canvas of its own and copies it with `ctx.drawImage`. `film/mesh/export.js` (Node) writes the data to `build/film/mesh/` |
| `film/audio/score.js` | music and sound effects | `node film/audio/score.js` writes `build/film/score.wav` (48 kHz, 24 bit, stereo, 80 s), one stem for each group, and `build/film/score.json` (times of hits) |
| `film/timeline.js` | the edit | `module.exports = { fps, size, length, clips: [], layers: [], sound: [] }` |

```
clips:  { src: 'f40-bend7', in: 3.2, at: 13.333, dur: 1.667, speed: 1, zoom: [1, 1.05], move: [[0,0],[0,0]], shake: 0.3, grade: 'day', enter: 'cut' | 'whip' | 'flash' | 'dip' | 'zoom', track: 0 }
        src = build/film/clips/<src>.mp4 (2560 x 1440, 60 a second, no sound). at and dur in seconds of the film. A higher track lies on top.
layers: { gfx: 'title', at: 13.333, dur: 1.667, data: {…}, glow: 0.4, blend: 'normal' | 'add' }
sound:  { file: 'score.wav', at: 0, gain: 1 } or { file: 'clips/f40-lap.wav', in: 3.2, at: 13.333, dur: 1.667, gain: 0.5, fade: 0.05 }
```
A clip that is missing is drawn as a grey card with its name, so that everybody can work before the pictures are there.

Nobody but the director starts the game, installs or commits. Big files go to `build/film/`, never into git.
