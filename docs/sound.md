# A car with its own engine sound

The Supras, the Eclipses and the two RAM trucks do not borrow the sound of a stock car. Each engine has two sound banks of our own, made by script, and its own choice of turbo, pops and bangs. This page is about the way of that sound into the game. How the samples are made is in [kit/sound](../kit/sound/README.md).

Marks: **[code]** read from the game's exe or its files, **[tested]** checked on files by our tests, **[measured]** from recorded drives, **[calc]** worked out, **[guess]** not proven. Both banks play in the game, recorded and measured there on 28 December 2026 ([results](game-results.md)). Whether they please the ear is for a person to say.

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

**Start both cars from the Evo's file** (`"soundFrom": "Mitsubishi_Lancer_Evo_IX_FQ360"`), because the layout of our banks comes from the Evo too. With the file of the Skyline R34 the Supra's engine was 9 dB quieter in the game than the Eclipse with equally loud samples, and a hiss at 3 to 10 kHz filled the gaps of the limiter (9 dB between bang and gap, 15 dB now). Which field does that is not known. Setting 0x1C and 0x58, which are 0.5 and 0.4 in the R34 and 1 in 232 of 234 stock cars, to 1 changed nothing. [game]

The builder stops if a name is not in the game, so a typing slip does not end in silence.

## How the game finds a bank

1. The `.csdbin` holds the path `Audio/Cars/engine/Drift_Supra` and the event `event:/Car/BMW_M3_GT/BMW_M3_GT_Engine`. [code]
2. The game cuts the path at the last dot, adds `.bank`, puts the game folder in front and opens that file. **There is no list of allowed banks**, so a new loose file works like a stock one. [code]
3. An event is found by a number. The stock file `MasterBank.strings.bank` turns the event name into that number. We do not change stock files, so we cannot add names. But the list still has the names of cars that were cut from the game, and no bank uses them. Our banks answer to those. [tested]
4. If two banks hold the same number, FMOD refuses the second one and that car is silent. So the builder gives every part of our banks a new number, and stops when two cars use the same `eventNames`, or when a car of the game has a bank of that name. [code, tested]

Free names with all seven events: `BMW_M3_GT` (Supra), `Audi_S1_EKS_RX` (Eclipse), `Ferrari_458` (orange Supra), `Ferrari_250GT` (green Eclipse), `Porsche_961_GroupB` (RAM 3500), `Toyota_TS050` (RAM 2026), `Ferrari_512S`, `Audi_Sport_Quattro_S1`, `Porsche_919_Hybrid`, `Ferrari_FXX_K`, `Ferrari_F12`, `Ferrari_BB_512LM`, `Ford_Bronco_Ultra4`, `Porsche_959`, `Audi_R18`, `Porsche_908`.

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
| Supra | 7000 | 6864 | 6884 | 7143 | 6780 to 6850 |
| Eclipse | 7600 | 7538, once 7440 | 7560 | 7740 | 7380 to 7430 |

The fade must end below the lowest point, or the sound flutters. The builder prints a NOTE if it does not. The Supra has 14 rpm to spare.

### Loudness, and the way through the game

After the layers every car's sound goes through the same steps. `kit/sound/heard.js` copies them, so we can compare cars without the game:

1. The event as the camera hears it. From outside: an equaliser that takes 6 dB of bass off the exhaust, and FMOD's distortion, which lifts soft sounds and presses loud ones, `y = (1 + k) x / (1 + k |x|)` with `k = 2 level / (1 - level)`. From the cabin: another equaliser. [code] Our banks keep the donor's settings here.
2. The bus of the player's car: 4 dB more from 1500 Hz up. [file]
3. The main bus: 3 dB down, then a limiter at -0.5 dB that lets go within 10 ms. [file] So a loud bang never clips there. It only pushes everything else down for a moment.

Result for the finished banks, against the mean of the Toyota GT86 Rocket Bunny, the Mustang RTR and the Evo IX [calc]:

| | Supra | Eclipse |
|---|---|---|
| Foot down, 1500 to 6500 rpm, camera behind | 1.4 to 4.1 dB louder | 1.6 to 3.4 dB louder |
| The same in the cabin | 1.8 to 4.9 dB louder | 2.4 to 4.8 dB louder |
| Foot off | -1.0 to 1.2 dB | -2.0 to 1.7 dB |
| On the limiter, camera behind | 0.1 LUFS, bangs to 12 dB | 0.6 LUFS, bangs to 11 dB |
| Just below the limiter | 2.3 LUFS, peaks to 8 dB | 3.7 LUFS, peaks to 10 dB |
| Bangs over the middle level on the limiter | 12 dB | 12 dB |
| The stock Evo IX at the same place | | -3.3 LUFS, bangs 3 dB on file |

On the limiter the mean is 2 to 3 dB lower than just below it, but the bangs are up to 4 dB higher. How much of that arrives depends on how loud the game sets the car before its main limiter: at 12 dB down the bangs stand 12 dB free, at 6 dB down 7 to 9, at 0 dB only 4 to 5. [calc]

Of 83 stock banks that can be measured, the middle one is about as loud as ours. How loud the game sets the whole car under its main limiter is not known.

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

- `node tools/rebuild.js supra` or the full build. The first time, and after each change of the recipe, one car takes about 2 minutes. Finished banks are kept in `build/sound/cache`, under a name that changes with the recipe, the scripts and the recordings, so later builds take seconds. `--check` does not make the samples, it tries the layers with test tones.
- Every sample is made twice and compared, and so are the finished banks. The PC this was made on damages a few numbers per minute: 16 bytes in a row turn to zero while a program copies them [measured]. That would be a click in the engine sound. The builder says which samples it had to make again.
- `render()` mixes in recordings from `build/sound/ref`. They are not in git. Without them it takes the same parts from `kit/sound/recorded.bin`, so another PC gets the same sound. [tested]
- The banks land in `build/cars/audio/cars/engine` and go loose into the game's `Audio/Cars/engine`. The installer never replaces a stock bank, takes ours out again with `uninstall`, and puts a deleted one back at the next install. [tested, on a made-up game folder]
- If a car names a bank that is neither in the build nor in the game folder, the installer prints `NOTE: sound banks are missing`.

## Look and test

```powershell
node --no-warnings --experimental-ffi tools/fsb.js build/cars/audio/cars/engine/drift_supra.bank
node --no-warnings --experimental-ffi tools/test-fsb.js
node --no-warnings --experimental-ffi tools/vdfm.js --test-csdbin
```

The first prints every sample with its loudness, every layer and every line. To compare a finished bank with the stock cars: `node --no-warnings --experimental-ffi kit/sound/heard.js <file.bank>`, and with `--slots` sample by sample with the donor. The second reads all stock banks, writes them back byte for byte and builds the banks of our cars with test tones. The third does the same for the 245 stock `.csdbin` files.

## If the car is silent, or sounds like before

Other sounds (tyres, turbo, gears, bangs) come from other banks. Listen for them first: they tell which part failed.

| What you hear | Likely reason | How to see it |
|---|---|---|
| The old sound: no stutter on the limiter | The new build was not made or not installed | `node tools/install.js status`. Is `Audio/Cars/engine/drift_supra.bank` in the game folder, with the same MD5 as in `build/cars`? |
| No engine and no exhaust, but turbo, tyres and bangs | The bank did not open, its events were not found, or FMOD refused the samples | Set `"testTones": true` for one car and build. A test tone there means that the way works and our samples are at fault. Silence means bank or names |
| The same with test tones | The free event name does not work, or another bank has the same numbers | Give `eventNames` another name of the list above, build again |
| Silence also with another name | FMOD may check the checksum of the sample block, or the bank name | Take the donor's bank unchanged under our name, with the donor's event names in the `.csdbin`. If that plays, it is the checksum |
| Only one of the two cars is silent | Both use one event name, or one file is damaged | `tools/test-fsb.js`, and compare the MD5 |
| No sound of the car at all, also no turbo | The `.csdbin` was not read | `tools/vdfm.js --test-csdbin`, and look whether the car's `.csdbin` is in the game folder |
| Good from the driver's seat, silent as an opponent or in a replay | The second bank, `ai/drift_supra_ai.bank` | Is it there? |
| Engine good, but flat on the limiter | The limiter layer stays shut: the revs stay below the fade, or the game smooths them | Drive in first gear with the foot down. Try a `fade` 200 rpm lower |
| The stutter comes and goes | The revs fall below the fade in between | Lower `fade` by 50 rpm |
| A click at the same place in each round of a loop | A damaged sample | Build again and compare the MD5 |

To go back at once: take the key `sound` out of the car file and build. `soundFrom` then gives the stock sound again.

## Open

- Does the game play the events of the cut cars? Files say yes, only the game can prove it.
- **Loudness** is calculated, and measured on the limiter in the game. If a car is too loud or too quiet, change `play` (`ex` exhaust, `in` engine bay) in its recipe. `trim` and `limiter.volume` move single layers. Stock banks go up to 7.5 dB for a track and 9 dB for a layer, and we stay within that.
- The sample block of a bank has a checksum made by a rule that we do not know. We put the MD5 of the samples there. [guess: the game does not check it]
