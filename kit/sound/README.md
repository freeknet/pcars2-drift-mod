# Engine sounds of the Supra and the Eclipse

These scripts make all engine samples of the two film cars: 26 pieces per car, in the places of the stock sound bank `Mitsubishi_Evo_IX`. `tools/build-cars.js` puts them into a bank of our own. No sound of the game is in the result.

- **Supra**: straight six, one big turbo, open pipe. Deep, with a growl between the firings, and it howls at the top.
- **Eclipse**: four cylinders and a cheap big can. Flatter, brighter, buzzing, with a drone.

```
node kit/sound/engine.js              make all samples        -> build/sound/<car>/*.wav and layers.json
node kit/sound/check.js               measure them, says what is out of bounds
node kit/sound/preview.js             play them along a recorded drive -> build/sound/preview-<car>.wav
```

All three take a car name (`supra`, `eclipse`), and `--out` or `--in` for another folder. `engine.js --only limiter` makes only the samples with that word in their name. The same input always gives the same samples.

## How a sample is made

1. **Real engine cycles** (`track.js`, `real.js`). We find the crank angle in a dyno recording, cut the pull into engine cycles, and lay cycles from the wanted revs end to end, at the same crank angle. That gives a steady note with the dirt and the unevenness of a real engine. The note of the turbo is taken out first, because it would jump at every joint.
2. **A synthetic engine** (`synth.js`). One pressure pulse per firing, in the real firing order, each a little different, through a pipe with reflections and an open end. It gives clean low notes and exact revs.
3. **Both together** (`engine.js`), turned until their low notes push together, then set to the tone of the car and pressed a little, like an overdriven pipe.

The numbers of a car are in `supra.json` and `eclipse.json`. When which sample sounds is in `layout.js`. The bank and the preview read the same table.

## The limiter

The game's own limiter only lets the revs swing, it never cuts the sound. So the cut is in the sample itself: an 8 second loop with about 12 to 13 cuts a second, uneven in length, and a different bang after nearly every one. Some bangs are much louder, some cuts have none.

| | Supra | Eclipse |
|---|---|---|
| Limiter | 7000 rpm | 7600 rpm |
| Loop fades in between | 6800 and 6860 rpm | 7380 and 7430 rpm |
| Lowest revs on the limiter in the recordings in `runs/` | 6864 | 7440 |

The loop has its own rhythm and does not follow the swing of the revs. It must only stay on during the swing, so its start lies just below the lowest point. All other layers are silent there, or they would fill the gaps between the bangs.

Change it in the car file under `limiter`: `cut` and `fire` are the lengths in ms and how much they vary, `none`, `big` and `crackle` are shares, `bang` is the loudness of all bangs in dB, `note` that of the engine between them.

## Pops with the foot off

They are in the sample `ex_offhighrumble`. It runs all the time and is only heard while the engine brakes the car, so each lift meets another part of it. The stock bank opens that layer at a much stronger braking load than our cars reach by calculation, so ours opens earlier (`layout.js`). More pops, at a shift or a lift, come from the game itself: `sound.bangs` in `cars/Drift_*.json`.

## Recordings

All are from freesound.org and are CC0 (free for any use). They are not in git. They belong in `build/sound/ref/<number>.mp3`. If one is missing, the synthetic engine works alone and says so. That sounds less real.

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
- `[tested]` Loops close without a step, cycles are neither all the same nor only noise, the limiter has deep and uneven gaps: `check.js`.
- `[guess]` Pipe lengths, body notes and the tone of each car were set by numbers and spectrograms. Nobody has judged them by ear yet, and nobody has heard them in the game.
- The last 4.5 seconds of each preview, foot off the throttle, are made up. The recorded drives never lift for long.
- The preview lacks what the game plays from its own banks: turbo, gears and the extra pops. How it cross-fades the layers is our reading of the bank, not a recording of the game.
