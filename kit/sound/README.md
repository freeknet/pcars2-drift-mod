# Engine sounds of the Supra, Eclipse and Ram 3500

These scripts make 26 samples per car, in the places of the stock sound bank `Mitsubishi_Evo_IX`. `tools/build-cars.js` puts them into a bank of our own. No sound of the game is in the result.

- **Supra**: straight six, one big turbo, open pipe. Deep, with a growl between the firings, and it howls at the top.
- **Eclipse**: four cylinders and a cheap big can. Flatter, brighter, buzzing, with a drone.
- **Cummins** (`cummins.json`): the Ram 3500's 6.7 litre straight six, with a knock at every firing, two open stacks and a pair of turbos in series.

```
node kit/sound/engine.js              make all samples        -> build/sound/<car>/*.wav and layers.json
node kit/sound/check.js               measure them, says what is out of bounds
node kit/sound/preview.js             play them along a recorded drive -> build/sound/preview-<car>.wav

node --no-warnings --experimental-ffi kit/sound/heard.js <file.bank>                 how loud a finished bank is in the game, next to three stock cars
node --no-warnings --experimental-ffi kit/sound/preview.js supra --bank <file.bank>  play a finished bank, ours or a stock one
```

The first three take a car name (`supra`, `eclipse`), and `--out` or `--in` for another folder. `engine.js --only limiter` makes only the samples with that word in their name. The same input always gives the same samples.

## How a sample is made

1. **Real engine cycles** (`track.js`, `real.js`). We find the crank angle in a dyno recording, cut the pull into engine cycles, and lay cycles from the wanted revs end to end, at the same crank angle. That gives a steady note with the dirt and the unevenness of a real engine. The note of the turbo is taken out first, because it would jump at every joint.
2. **A synthetic engine** (`synth.js`). One pressure pulse per firing, in the real firing order, each a little different, through a pipe with reflections and an open end. It gives clean low notes and exact revs.
3. **Both together** (`engine.js`), turned until their low notes push together.
4. **Steady notes** (`hold`). The pieces of a pull never fit exactly, so the main note swelled and sank by up to 19 dB inside a loop, like a flanger. Now each strong note is measured and most of its swing is taken out. Stock loops swing by 1 to 14 dB, ours by 1 to 7 with the foot down. The same step gives exhaust and engine bay the same angle, so that they push together.
5. **Rasp** (`rasp`, foot down only). Above 900 Hz the sound comes in bursts, one per firing. The recordings were made in a hall that blurs this.
6. Set to the tone of the car and pressed a little, like an overdriven pipe.

The numbers of a car are in `supra.json` and `eclipse.json`. When which sample sounds is in `layout.js`. The bank and the preview read the same table.

Loudness: `loud` is that of the sample on file, `trim` turns one layer up or down, `play` a whole track, `limiter.volume` the limiter. They were set with `heard.js`, so that with the foot down each step is about 1 to 4 dB louder than the stock drift cars at the same revs, and about as loud with the foot off. The way of the sound through the game is in [docs/sound.md](../../docs/sound.md#loudness-and-the-way-through-the-game).

## The limiter

The game's own limiter only lets the revs swing, it never cuts the sound. So the cut is in the sample itself: an 8 second loop with 12 to 13 cuts a second, uneven in length, and about 30 (Supra) and 37 (Eclipse) bangs and cracks a second.

What makes it a limiter is not the rhythm but how far the bangs stand out. If the engine between the cuts is as loud as the bangs, the ear hears a tone that is switched on and off. So the engine is 21 to 22 dB down there, comes back softly after each cut, and most bangs go off just before it does. Measured in 2 ms pieces [measured]:

| | Bang over the middle level | Fall in 10 ms |
|---|---|---|
| Real launch limiter (369797) | 14 dB | 9 dB |
| Real anti-lag (797835) | 21 dB | 9 dB |
| Stock Skyline R34 and Evo VI | 6 to 7 dB | 6 to 8 dB |
| Ours on file | 18 dB | 9 to 11 dB |
| Ours after the game's distortion, camera behind [calc] | 12 dB | 7 to 8 dB |

| | Supra | Eclipse |
|---|---|---|
| Limiter | 7000 rpm | 7600 rpm |
| Loop fades in between | 6780 and 6850 rpm | 7380 and 7430 rpm |
| Lowest revs on the limiter in the recordings in `runs/` | 6864 | 7440 |

The loop has its own rhythm and does not follow the swing of the revs. It must only stay on during the swing, so its start lies just below the lowest point. All other layers are silent there, or they would fill the gaps between the bangs. The loop starts to run much earlier, at 72 % of the limiter's revs, but silent. So each time the car reaches the limiter, it is at another place in the loop.

Change it in the car file under `limiter`: `cut` and `fire` are the lengths in ms and how much they vary, `none`, `big` and `crackle` are shares, `double` is the chance of a second bang right after the first, `bang` is the loudness of all bangs in dB, `note` that of the engine between them, `burst` how much that differs from cut to cut, and `rise` how many ms it needs to come back. More engine: raise `note`, but above about -15 the bangs no longer stand free (`check.js` says so).

## Pops with the foot off

They are in the sample `ex_offhighrumble`. It runs all the time and is only heard while the engine brakes the car, so each lift meets another part of it. The stock bank opens that layer at a much stronger braking load than our cars reach by calculation, so ours opens earlier (`layout.js`). More pops, at a shift or a lift, come from the game itself: `sound.bangs` in `cars/Drift_*.json`.

## Recordings

All are from freesound.org and are CC0 (free for any use). They are not in git. They belong in `build/sound/ref/<number>.mp3`. If one is missing, [recorded.bin](recorded.bin) takes their place: the parts we use, already opened, so another PC needs neither the recordings nor ffmpeg and gets the same sound. After a change of `PULLS` or `BANGS` in `real.js`: `node kit/sound/real.js --pack`.

| Number | What | Used for |
|---|---|---|
| [496171](https://freesound.org/people/editboy23/sounds/496171/) | Toyota Supra with a turbo on a dyno | Supra: all engine notes, 2000 to 8000 rpm |
| [183654](https://freesound.org/people/dezoris/sounds/183654/) | Scion FR-S on a dyno, four cylinders | Eclipse: all engine notes, 2100 to 7400 rpm |
| [505321](https://freesound.org/people/marcelweiss/sounds/505321/) | Mercedes S63 AMG, revs | bangs |
| [797835](https://freesound.org/people/modusmogulus/sounds/797835/) | anti-lag of a car | bangs |
| [385935](https://freesound.org/people/P%C3%B3l/sounds/385935/) | one backfire | bangs |
| [675723](https://freesound.org/people/craigsmith/sounds/675723/) | car backfires | bangs |
| [699840](https://freesound.org/people/nonameuser121/sounds/699840/) | drift cars at an event | bangs |
| [369797](https://freesound.org/people/t33kno/sounds/369797/) | Subaru Impreza on its launch limiter | measured only: the rhythm of a real limiter |

The FR-S has a flat four, which growls more than the straight four of the Eclipse. So its cylinders are made more alike (`balance`).

## What we know and what not

- `[measured]` Revs and limiter swing come from `runs/`. The rhythm of the limiter follows the Impreza: loud bangs with weaker ones between them, about 20 dB between bang and gap.
- `[tested]` Loops close without a step, cycles are neither all the same nor only noise, the limiter has deep and uneven gaps, its bangs stand free, and the main note does not swell and sink: `check.js`.
- `[guess]` Pipe lengths, body notes and the tone of each car were set by numbers and spectrograms. Both banks were recorded and measured in the game on 28 December 2026, but no person has judged them yet.
- The last 4.5 seconds of each preview, foot off the throttle, are made up. The recorded drives never lift for long.
- The preview lacks what the game plays from its own banks: turbo, gears and the extra pops. How it cross-fades the layers is our reading of the bank, not a recording of the game. With `--bank` it also has the game's equaliser, distortion and last limiter.
