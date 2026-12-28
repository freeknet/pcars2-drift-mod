# Testing in the game

There are three ways, from quick to thorough:

| Way | For | You need |
|---|---|---|
| **Test driver** (`tools/test-driver.js`) | Comparing two versions of a car. The main way | The game on a track. The script drives |
| **Telemetry** (`tools/telemetry.js`) | Recording a person who drives | You drive, the tool watches |
| **Guided session** (`test.cmd`) | First install on a PC, or when something does not load | You answer questions, the tool installs and tries smaller pieces |

What came out so far: [game results](game-results.md). Put new results there.

## The test driver

It drives fixed tests in the running game. It reads speed and angle from the shared memory and works the driving keys from that. Every move starts at an exact speed and every run starts from the same place, so runs repeat within about 0.02 s. A person cannot do that, and a small change in a car would get lost.

**Get ready**
1. Options, System: "Use Shared Memory" = "Project CARS 2".
2. Options, Controls: Type = Keyboard, with the game's own layout (arrow keys, right Shift for the handbrake). First make a copy of `default.controllersettings.v1.03.sav`, because changing the type overwrites the button layout. Copy it back later, with the game closed. With the pad switched off the menu does not offer "Gamepad" at all, so the copy is also the only way back then.
3. Start a Private Testing session on **Drift Lot** or **Drift Yard** with the car. Clear weather, no other cars.
4. Bring the game window to the front and leave keyboard and mouse alone. The script lets go of all keys and stops at once when another window comes to the front.

**Run it** (in the `_DriftMod` folder)
```
node --no-warnings --experimental-ffi tools/test-driver.js handbrake,power,hold --runs 3 --speed 70 --side left --label bmw-new-rods
```

| Option | Meaning | Without it |
|---|---|---|
| `--runs` | how often each test is driven | 3 |
| `--speed` | km/h at which the move starts | 70 |
| `--side` | `left` or `right` | right |
| `--label` | name of the recording | test |

| Test | What it does | What it tells you |
|---|---|---|
| `straight` | full throttle straight ahead | seconds to 60 and 100 **km/h**, most wheelspin |
| `handbrake` | handbrake and full steering together | when the rear locks, when the slide reaches 30 and 60 degrees |
| `power` | full throttle and full steering, no handbrake | does the rear let go by itself, and how soon |
| `flick` | steer away, then into the bend with full throttle | the same, with a weight shift |
| `hold` | handbrake entry, then 12 s of holding about 35 degrees | longest slide without a break, spins |
| `donut` | full steering and throttle from walking pace | how fast it turns on the spot |
| `brake` | full brakes, straight | time to stop, locked front wheels |
| `steer` | full steering, no pedals | how much of the steering lock the game gives at this speed |

- Results are printed and saved as `runs/<time>-<label>.csv` and `.json`. "never" means that the car did not get there.
- **Compare like with like:** same track, speed, side and tests. Since the evening of 27 December the script eases off on the run-up when the rear wheels spin. Older recordings started with spinning wheels, so do not compare them with new ones.
- To look for sudden stops in a recording: `node tools/test-driver.js jolts <recording>`. It needs no game.
- A run that says "touched something" does not count. Neither does one in which the car stopped dead or was thrown sideways from one moment to the next: look at speed and `yawRate` in the `.csv`.
- `hold` lifts the throttle when the car is 8 km/h faster than at the start. That can end the slide of a gentle car.
- **Drive `hold` on Drift Yard.** On Drift Lot a car that slides for more than six seconds leaves the lot through the grandstand and can hit the wall behind it. That happened to the F40 in both runs.
- For single steps: `test-driver.js restart` goes back to the start, `test-driver.js keys enter` presses one key.
- The driver is simple. `hold` compares cars and versions. It does not say how a car feels in your hands.

**After a change of a car:** `node tools/tune.js <car> build`, close the game, `install.cmd`, start the game, then the same test line with a new label.

## Recording a person

Open PowerShell in the `_DriftMod` folder and paste this. Do it again for every new window.
```
function tele { node --no-warnings --experimental-ffi tools/telemetry.js @args }
```

| Command | Use |
|---|---|
| `tele live` | Readout while you drive |
| `tele record <label> [--note "..."] [--seconds n]` | Saves `runs/<time>-<label>.csv` and `.json`. Starts when you drive, stops with Enter |
| `tele report <label or file>` | Numbers of each run |
| `tele compare <a> <b>` | A label stands for all runs with that label |
| `tele log-scan --mark`, `tele log-scan` | Before and after a test. `--since 30` looks at the last 30 minutes instead |

Use the borderless icon (`docs/window.md`), so you can see the readout. Keep track, weather, time, driving aids and controller settings the same during a comparison, with damage and tyre wear off. The recorder waits through pauses and menus. Stop it before you change cars.

### The drive script
Drive the same script every time, about 3 minutes. The numbers can only be compared if the driving is similar.

1. **Slow circles.** First gear, light throttle, 5 to 10 km/h, full lock right for two circles, then full lock left. This measures the real steering lock.
2. **Coast.** Drive straight at about 80 km/h, lift off, no brake, 3 seconds. This calibrates the wheel speed.
3. **Gentle bends.** A few seconds left and right with full grip. This settles which way steering and rotation are signed.
4. **Handbrake entry** at about 80 to 90 km/h, hold the drift as long as you can. Three times.
5. **Left-right transitions.** Three times.
6. **One long drift**, as long as you can hold it.

Then pause the game, click the PowerShell window and press Enter.

### Stock car first
For a baseline, record the stock Ford Mustang RTR Spec-5D three times: `tele record stock-rtr`, then `tele report stock-rtr`. The spread of the three runs is your measuring error.

| You see | Meaning |
|---|---|
| "the game is not running" while it runs | The process has another name than pCARS2 or pCARS2AVX |
| "is missing" or "shares Project CARS 1 data" | "Use Shared Memory" is off or on the wrong setting. If changing it does not help, restart the game |
| "version is ..., this tool knows version 9 only" | The game shares another layout. The tool must be adapted |
| "Shared memory is not changing" while you drive | The game hangs |
| `steer` is negative when you turn right | Only the words left and right are swapped in the report. The angles stay correct |
| Slip shows `n/a` | You did not coast long enough (step 2) |
| Lock shows `n/a` | No slow full-lock circle, or the wheelbase is unknown. For the second case add `--wheelbase 2.79` |

### Better, or does it only feel better?
Change one group of values, rebuild, install, restart the game, record three runs with a new label, for example `tele record r34-power --note "power up 5 percent"`. Then `tele compare` it with the last good label.

- The comparison first lists the settings that differ. If it lists more than you meant to change, the test is not valid.
- `BETTER`, `WORSE` and `real change` mean that the difference is larger than your own run-to-run spread. Ignore everything else.
- If the numbers do not move at all, look at the garage setup in use and at the installed files first.

| The report shows | Try |
|---|---|
| "Drift time on full countersteer" above about 10% | More steering lock, but check it with `tools/steering.js` first (`docs/handling.md`, "The steering dead point") |
| Many spins with little time on full countersteer | Less power or a softer power delivery |
| Drifts die early and rear slip stays low | More torque or shorter gears. With the automatic gearbox also the shift point |
| Rear slip very high, little forward speed | Less torque or longer gears |
| Handbrake entries fail or are slow | More rear handbrake force |
| Large angle wobble | Smaller steps on the anti-roll bars |
| Slow or missing transitions | Less yaw inertia, or more steering at speed |
| The car stops dead or jumps on open tarmac | Steering dead point, see `docs/handling.md` |
| Measured lock does not follow the file | Wrong file, or a second setting limits it (`SteerLockSetting`, `SteerLockAtMaxSpeed`) |

`YawDampening` does nothing in the player's car, so leave it alone. In plain words, `node tools/tune.js <car> "<what you feel>"` picks the change for you (`docs/tuning.md`).

### What the numbers mean
- **Drift angle:** between the nose and the direction of travel. 0 is straight.
- **Drift:** starts at 15 degrees above 29 km/h, ends below 10 degrees or 18 km/h, lasts at least half a second. A slower car on full lock shows 15 degrees without sliding, so slow donuts do not count.
- **Linked drift:** drifts with no more than 1.5 seconds between them.
- **Spin:** past 90 degrees, and then either past 120 or stopped. The last second before a spin does not count as drift.
- **Angle wobble:** what is left of the angle after taking out a one-second average.
- **Rear slip ratio:** 0 means the rear wheels roll freely. 0.5 means they turn faster than that by half the car's speed.
- **Measured steering lock:** from the turning circle, with the wheelbase from the car's own files.

## Guided session

Close the game, connect your controller, stay offline and double-click `test.cmd`. It installs the mod, tells you what to look at and asks one question at a time. The first three steps take about 20 minutes.

1. It checks the build and makes a second copy of the two original boot archives outside the game folder.
2. You start the stock game once: menu, one car, two minutes of driving. Then close it.
3. The whole mod goes in. You start the game again and answer questions about cars, tracks, the F40 and the courses.
4. If something fails, it tries smaller pieces to find out why. Each piece needs one more game start.
5. Extras, if you like: maps on the screen, and tuning the F40 and the easy MX-5.

| Key | Action |
|---|---|
| B | Take back the last answer |
| S | Skip a question |
| H | "It hangs." If a track loads for three minutes, or the game does not react for two, end it in the Task Manager first |
| R | Back to the normal game. It compares the two archives with the safe copy and also takes out the maps on the screen |

You can close the window at any time and open `test.cmd` again. If you closed it while it was working, open it again before you start the game. Saved games are copied before the first install, and `R` does not touch them.

**From the command line**, in `_DriftMod`. `--dry-run` works with `do` and `stock` and changes nothing.

| Command | Use |
|---|---|
| `node tools/session.js status` | Where the session is, what is in the game |
| `node tools/session.js next` | The next step or question, as text, with the command for it |
| `node tools/session.js do next` | Does the next file step. `do check`, `do <step>`, `do mod` (same version again), `do record` |
| `node tools/session.js answer <question> <yes, no, partly, hang or skip> ["note"]` | Also changes an earlier answer |
| `node tools/session.js again <question>` | Takes an answer back, so that it is asked again |
| `node tools/session.js report` | All answers, what they mean, recordings, crash files |
| `node tools/session.js stock` | Back to the normal game. Says what it compared, and what is left over |
| `node tools/session.js new` | A new session, the old one is kept |

- Everything is kept in `runs/session-<date>/`: `session.json`, `log.txt`, `report.txt`.
- The next step is worked out from the answers and from what is really in the game. So it is fine to install or uninstall by hand in between. After using `tools/tune.js` by hand: `do mod`.
- One window works at a time. An answer counts only when its files are in the game, and a step refuses an incomplete build.
- Test versions (F40 in steps, one track only) replace what is in `build/`. `build/test-version.json` says which version is there, and the report says how to get the normal one back.
- Files that something else changed are moved to `backup/edited/` at the next install, never deleted.
- With `"gold"` in the F40's spec, as it is now, the session keeps those wheels and skips the gold questions. Without it they are `gold-wanted`, `gold-1` and `gold-2`. More: `kit/f40/wheel-material/README.md`.

## When something does not load

All nine cars and all four tracks have loaded in the game (`docs/game-results.md`). The tables below are for new cars, new tracks and other PCs.

**Before each try**
1. Close the game completely. It can keep physics files in memory between sessions.
2. Install the stage you want. `install.cmd` shows a menu and makes the backup, see `docs/install.md`.
3. `.\install.cmd status` must show no changed and no missing files.
4. `tele log-scan --mark`

### Boot files (stage A1)
Install option 1, "boot test". The menu must open and list the stock cars, and a stock car must drive as before.

| Failure | Meaning | Next |
|---|---|---|
| Closes or crashes before the menu | The game needs one of the two archives, or a loose file is not found | Uninstall. Check that the stock game still starts |
| Box "CRC error loading file" | An archive is damaged | `.\install.cmd status`, then uninstall and install again |
| Menu loads, cars missing | The loose files from BOOTFLOW are not read | Uninstall, then install again |
| Menu is fine, crash or hang when the track loads | The loose files from PHYSICSPERSISTENT are not read (car setup, tyres, driveline) | Uninstall, then install again |
| Exhaust flames are missing | Expected. The recipe leaves those files out | Carry on |

Does the game read the loose car list at all? Close the game, copy `vehicles/vehiclelist.lst` to a safe place, take out the line with `Agajanian_Watson_1963`, start the game. The Agajanian Watson Roadster must be gone. Then put the list back.

### A new car
| Failure | Meaning | Check first |
|---|---|---|
| Not listed | The list line or the .crd file is wrong | `.\install.cmd status`, the car's line in `vehiclelist.lst`, folder names |
| Listed, crash in the car preview | Model or cockpit file not found | Names inside the new .crd |
| Loading never ends | The main or cockpit archive of the car is missing (read from the program, not tested) | `Pakfiles/Vehicles/<car>.bff` and `<car>_cockpit.bff`. The installer prints a NOTE when one is missing. Close the game with the Task Manager |
| Listed, crash when the track loads | Driveline or physics link is wrong | The car's RECORD in `driveline.rg` (missing name or name used twice), the file names inside its .vdfm |
| Invisible, black or white body | Materials or textures not found | How the materials are packed, `docs/car-cloning.md`, "Body kits" |
| Wheels in the wrong place, car sinks or floats | Wheel position or tyre size in the .vdfm | Wheel numbers in the .vdfm |
| Flat rear tyres, engine revs but the car stays | A one-byte number above 127 in a physics file | `docs/car-cloning.md`, "Names inside files" |
| Car jumps or stops dead near full lock | Steering dead point | `node tools/steering.js <car>` |
| Car jumps, spins by itself or shows no speed | Extreme physics values | Go back to the donor's values, add changes one group at a time |
| Drives exactly like the donor | The new physics files are not used | File names inside the new .vdfm |
| Recorder says `spec none` | The car name in the game differs from `vehicleName` in the spec | Harmless. Settings are not listed |

If one car fails, test a second one. If both fail at the same stage, the recipe is wrong. If only one fails, that car's files are wrong. For a car with its own body, go through the steps in `docs/own-body.md`.

### A new track
Load it with the **stock** Mustang RTR first, so a car problem cannot be mistaken for a track problem.

| Failure | Meaning | Check first |
|---|---|---|
| Not listed | Line in `tracklist.lst` or the .trd file. Or the donor belongs to an add-on | The line needs the `@`, the file name does not have it. The donor's `DLC ID` must be empty |
| Loading stops at about a quarter, picture is there | One camera zone holds the whole lap. This happened with Drift Yard | `tools/map-check.js`, and `docs/own-map.md`, "Replay cameras" |
| Loading stops at about one third | Bad or missing material (known from AMS2) | Go back to basic stock materials |
| Crash while loading | Scene, collision or AI line file | Remove one of them at a time in the build |
| Car falls through or starts in the air | Collision mesh or start position | Start position, direction of the collision faces |
| Drives like ice or grass | Wrong surface type | The `terrain` columns in the run's CSV. 0 is road |
| Laps are cancelled or you are put back | Track limits | Track limit data in the .trd |
| Stock tracks fail now too | The merged track list is broken | Uninstall, install option 2 |

Own maps have their own list: `docs/own-map.md`, "If a map does not work".

## After a crash

1. Write down the time and the stage: menu, car list, preview, track load, or seconds after the start. Also what the PC did just before: locked, screen off, another program in front.
2. If the game hangs, wait two minutes, then close it in the Task Manager.
3. `tele log-scan` shows every dump or log that is new or changed since the mark. It only reads. Names to look for: `MWLDumpFnl.dmp`, `MWLDumpSessionFnl*.dmp.txt`, `MWLBugSplat*.dmp.txt`, a `dbgSession` folder, and `pCARS2AVX*.dmp` in the temp folder of Windows. Copy the dump away before you close the crash window: it may delete it.
4. `.\install.cmd status`
5. Keep both outputs. They belong to the test result.

| log-scan shows | Meaning |
|---|---|
| `exception 0xC0000005 ... in pCARS2AVX.exe at offset 0x...` | The game read something it could not handle, often a missing or wrong file. The same offset twice means the same cause |
| An exception in another module | Look at that module first: graphics driver, overlay, controller software |
| `pmodel_error.txt` | The game could not open a suspension file |
| `LiveTrace.txt` | Physics trace. Only exists if it was switched on |
| Nothing new | Also a result. The game has no load log, so find the file by removing half of the changes, then half of the rest |

### The crash of 27 December 2026, 13:54
The only crash so far that was looked into.

- The game had been running for half an hour, without a border, and stood on the start screen of a session (F40, Drift Long Beach). Nobody was driving and no script was pressing keys.
- **Windows was unlocked 13 seconds earlier.** That is the most likely trigger. It is not proven.
- The game read from an empty address (0xC0000005, address 0x8) in its own code, at `pCARS2AVX.exe+0x1436494`. No graphics driver on the stack, and 17 GB of memory were free.
- So it is probably not the mod. To be sure, lock and unlock the PC once with a stock car and see if it happens again. Nobody has tried that yet.

**What to do:** quit the game before you lock the PC or let the screen go to sleep.

The dump is `build/crash-20261227.dmp`. `node tools/read-dump.js <file.dmp>` shows the exception and the addresses on the stack.

To get back to the stock game at any time: `uninstall.cmd`, or the key R in `test.cmd`. The second one also takes out the maps on the screen (`Pakfiles/0000`), which `uninstall.cmd` does not know.

## Tests without the game

Run them after a change of a tool or a spec. None of them starts the game.

| Command | Checks | Last result, 27 December |
|---|---|---|
| `node tools/test-tune.js` | power formula, roles of the cars, every value of the tuning tool on every car. Two to four minutes | 7958 passed |
| `node tools/steering.js` | steering dead point of every built car. Two seconds | all below 3 |
| `node --no-warnings --experimental-ffi tools/map-check.js Drift_Yard` | the finished map | 22 passed |
| `node --no-warnings --experimental-ffi tools/menu-assets.js check` | menu pictures | 149 pictures, passed |
| `node --no-warnings --experimental-ffi tools/test-mesh.js` | mesh writer | passed |
| `node --no-warnings --experimental-ffi tools/test-track.js` | the built courses | passed |
| `node tools/test-session.js` | guided session on a fake game | all groups passed: 103 checks side by side, and the group `real` once more with the game closed |
| `node tools/test-install.js [scratch folder] [pattern]` | installer on a fake game, 6 to 9 minutes | 26 passed |
| `node --no-warnings --experimental-ffi tools/test-telemetry.js` | telemetry against a simulated game, 50 seconds | see below |

- Run the telemetry test **alone**. It measures time, and it failed once when seven other tests ran beside it.
- `test-install.js` refuses a scratch folder whose path merely begins with the path of the game folder. Pick another name.
