# A car with its own engine sound

The Supra and the Eclipse do not borrow the sound of a stock car. Each has two sound banks of our own, made by script, and its own choice of turbo, pops and bangs. This page is about the way of that sound into the game. How the samples are made is in [kit/sound](../kit/sound/README.md).

Marks: **[code]** read from the game's exe or its files, **[tested]** checked on files by our tests, **[measured]** from recorded drives, **[calc]** worked out, **[guess]** not proven. **Nobody has heard these banks in the game yet.**

## The key "sound" in a car file

It stands next to `soundFrom`. `soundFrom` still picks the stock car whose small sound file (`.csdbin`) ours starts from. `sound` then changes single things in it. Every part of `sound` may be left out.

| Key | Meaning |
|---|---|
| `samples` | The recipe of our engine sound: `kit/sound/<car>.json`. With it the car gets banks of its own, and the next three keys are needed too |
| `bank` | Name of the new bank. Must start with the car's `id`, without dots. The one for other people's cars gets `_AI` behind it |
| `donorBank` | The stock bank that gives the layout. Every sample in it is replaced. Only `Mitsubishi_Evo_IX` fits the slots of `kit/sound/layout.js` |
| `eventNames` | A car that was cut from the game, see below. Each of our cars needs another one |
| `testTones` | `true` puts plain test tones into all slots. Quick, and needs no recordings |
| `turbo` | `Turbo1` to `Turbo14`, `TurboHuayra`: a bank in `Audio/Cars/Turbo` |
| `transmission`, `gearChange` | For example `Race1` and `Race`: the end of a bank name in `Audio/Cars/Transmission` and `Audio/Cars/GearChange` |
| `backfire`, `splutter` | Kind of bang and of crackle: `Loud_Generic`, `Rally`, `GT` |
| `shiftPop` | `true`: the extra pop on a gear change |
| `loudness` | `turbo`, `gearChange`, `splutter`, `backfire`, from 0 to 3, 1 is normal. `exhaustOnStab` is a kick of the exhaust when the foot goes down |
| `bangs` | How often the car bangs, see below |

The builder stops if a name is not in the game, so a typing slip does not end in silence.

## How the game finds a bank

1. The `.csdbin` holds the path `Audio/Cars/engine/Drift_Supra` and the event `event:/Car/BMW_M3_GT/BMW_M3_GT_Engine`. [code]
2. The game cuts the path at the last dot, adds `.bank`, puts the game folder in front and opens that file. **There is no list of allowed banks**, so a new loose file works like a stock one. [code]
3. An event is found by a number. The stock file `MasterBank.strings.bank` turns the event name into that number. We do not change stock files, so we cannot add names. But the list still has the names of cars that were cut from the game, and no bank uses them. Our banks answer to those. [tested]
4. If two banks hold the same number, FMOD refuses the second one and that car is silent. So the builder gives every part of our banks a new number, and stops when two cars use the same `eventNames`. [code, tested]

Free names with all seven events: `BMW_M3_GT` (Supra), `Audi_S1_EKS_RX` (Eclipse), `Ferrari_458`, `Ferrari_250GT`, `Toyota_TS050`, `Ferrari_512S`, `Audi_Sport_Quattro_S1`, `Porsche_919_Hybrid`, `Ferrari_FXX_K`, `Ferrari_F12`, `Ferrari_BB_512LM`, `Ford_Bronco_Ultra4`, `Porsche_961_GroupB`, `Porsche_959`, `Audi_R18`, `Porsche_908`.

## What is in the bank

Two halves, exhaust (`ex`, one channel) and engine bay (`in`, two channels). Each has five layers for foot down (`onidle` to `onhigh`), five for foot off (`idle` to `offhigh`) and one for the limiter. Four extra layers: rumble on lift, drone, shaking panels, deep bass. That is 26 samples. The bank for other people's cars has 12 of them, only the exhaust.

The table with revs, fades and loudness is `kit/sound/layout.js`. `tools/fsb.js` writes all of it into the bank, and no number of the donor's layers stays. The bend of its load lines stays: a straight line would leave a hole of about 20 dB between foot off and foot down. [calc]

What `tools/fsb.js` wants from `require('../kit/sound/engine.js').render('supra')`:

- `samples`: 26 times `{ name, rate, channels: [Int16Array, ...] }`, in the order of the donor's samples. Every sample is a loop from its first to its last value. The length must be a whole number of blocks of 256.
- `layers`: `{ nr, side, track, from, to, at, root, rise, fall, volume, follow }`. `nr` is the sample. `root` is the revs the sample was made for, the game changes the pitch by revs / root. `follow: false` keeps the pitch.
- `tracks`: `{ 'ex on': { db, load: [[load, dB], ...], rpm: [[revs, dB], ...] }, ... }`

### The limiter

The cuts and bangs of the limiter are inside the limiter loop. The steady layers fade out below it, or they would fill the gaps. The revs swing while the limiter works [measured]:

| Car | Limit | Lowest | Middle of the low points | Highest | Our fade |
|---|---|---|---|---|---|
| Supra | 7000 | 6864 | 6884 | 7143 | 6800 to 6860 |
| Eclipse | 7600 | 7538, once 7440 | 7560 | 7740 | 7380 to 7430 |

The fade must end below the lowest point, or the sound flutters. The builder prints a NOTE if it does not. The Supra has only 4 rpm to spare.

## Pops and bangs

They come from the game itself, on top of the limiter loop. `sound.bangs` sets the numbers in the car's `.vdfm`:

| Key | Meaning |
|---|---|
| `threshold` | How much unburnt fuel must gather before anything bangs. Small means often |
| `downshiftFactor`, `liftSpeed` | How much a downshift adds, and how fast the pedal must come up to count as a lift |
| `wait` | Shortest and longest time between two bangs, in seconds |
| `downshift`, `fullThrottle`, `lift`, `turboDump` | Chance of a bang, 0 to 1 |
| `loudDownshift`, `loudLift` | Chance that it is a loud bang and not a crackle, 0 to 1 |

What our numbers should give, from recorded drives run through the game's rule [calc]:

| | Supra | Eclipse |
|---|---|---|
| Bangs per second on the limiter | 3.1 | 2.8 |
| Bangs per second, foot down elsewhere | 0.6 | 0.9 |
| Upshifts with a bang | 100 % | 100 % |
| Downshifts with a bang | 98 % | 95 % |
| Bangs and crackles in one full lift | about 1.1 | about 1.5 |

## Build and install

- `node tools/rebuild.js supra` or the full build. The first time, the two cars take about 2 minutes. Finished banks are kept in `build/sound/cache`, under a name that changes with the recipe, the scripts and the recordings, so later builds take seconds. `--check` does not make the samples, it tries the layers with test tones.
- `render()` mixes in recordings from `build/sound/ref`. They are not in git. Without them the sound is all made by formula, so another PC gets another sound. [code]
- The banks land in `build/cars/audio/cars/engine` and go loose into the game's `Audio/Cars/engine`. The installer never replaces a stock bank, takes ours out again with `uninstall`, and puts a deleted one back at the next install. [tested, on a made-up game folder]
- If a car names a bank that is neither in the build nor in the game folder, the installer prints `NOTE: sound banks are missing`.

## Look and test

```powershell
node --no-warnings --experimental-ffi tools/fsb.js build/cars/audio/cars/engine/drift_supra.bank
node --no-warnings --experimental-ffi tools/test-fsb.js
node --no-warnings --experimental-ffi tools/vdfm.js --test-csdbin
```

The first prints every sample with its loudness, every layer and every line. The second reads all stock banks, writes them back byte for byte and builds the banks of our cars with test tones. The third does the same for the 245 stock `.csdbin` files.

## Open

- Does the game play the events of the cut cars? Files say yes, only the game can prove it.
- **Loudness.** Foot down, below the limiter, the finished exhaust sound is 1 to 9 dB below the stock Evo IX, most at low revs. The engine bay is 7 to 13 dB below [calc]. If the cars are too quiet, turn up `play` in the recipes.
- The sample block of a bank has a checksum made by a rule that we do not know. We put the MD5 of the samples there. [guess: the game does not check it]
