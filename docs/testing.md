# In-game test plan

**The normal way is the guided session:** double-click `test.cmd`, see `docs/test-session.md`. It installs everything at once and goes to the smaller steps below only when something fails.

This page is the long version. Use it to look up what a failure means, or to do a step by hand. You start the game and drive, the tools only watch.

Nothing here has been run in the game yet. The telemetry tool passed its self-test against a simulated game. Everything about how the real game reacts is an expectation from reading its files.

## Setup, once

1. Pause OneDrive syncing while you test. The game folder is inside OneDrive.
2. Open PowerShell in the `_DriftMod` folder and paste this. Do it again for every new window.
   ```
   function tele { node --no-warnings --experimental-ffi tools/telemetry.js @args }
   ```
3. In the game: Options > System > "Use Shared Memory" = "Project CARS 2". UDP can stay off.
4. Use a windowed or borderless mode, so you can see the readout next to the game.
5. Fix these and do not change them during the whole plan: one short track with run-off (suggestion: Oschersleben, "C Course", in the files `Anhalt_C_Circuit`), Quick Play > Private Testing, clear weather, fixed time, no AI cars, damage off, tyre wear off, the same driving aids, the same controller settings.
6. Stay offline while modded files are installed.

## The drive script

Drive the same script every time, about 3 minutes. The numbers can only be compared if the driving is similar.

1. **Slow circles.** First gear, light throttle, 5 to 10 km/h, full lock right for two circles, then full lock left. This measures the real steering lock.
2. **Coast.** Drive straight at about 80 km/h, lift off, no brake, 3 seconds. This calibrates the wheel speed.
3. **Gentle bends.** A few seconds left and right with full grip. This settles which way steering and rotation are signed.
4. **Handbrake entry** at about 80 to 90 km/h, hold the drift as long as you can. Three times.
5. **Left-right transitions.** Three times.
6. **One long drift**, as long as you can hold it.

Then pause the game, click the PowerShell window and press Enter. Paused time is not recorded.

## Test 0: stock game, before installing anything

This proves the tool and gives the numbers everything else is compared with.

1. `tele live`, then start the game yourself and drive the Ford Mustang RTR Spec - 5D (stock drift car).
2. Check the line on screen: speed matches the dashboard, full right steering shows `steer +100%`, handbrake shows `hb 100%`.
3. Press Enter, then record the script three times: `tele record stock-rtr` each time.
4. `tele report stock-rtr`

| You see | Meaning |
|---|---|
| Numbers follow the car, version accepted | Pass |
| "the game is not running" while it runs | The process has another name than pCARS2 or pCARS2AVX. Report it |
| "is missing" or "shares Project CARS 1 data" | The option "Use Shared Memory" is off or on the wrong setting. If changing it does not help, restart the game |
| "version is ..., this tool knows version 9 only" | The game shares another layout. Stop, the tool must be adapted |
| "Shared memory is not changing" while you drive | The game hangs, or this build does not count its writes. Report it |
| `steer` is negative when you turn right | Only the words left and right are swapped in the report. The angles stay correct |
| Slip shows `n/a` | You did not coast long enough (script step 2) |
| Lock shows `n/a` | No slow full-lock circle, or the wheelbase is unknown. For the second case add `--wheelbase 2.79` |

Keep the three runs. Their spread is your measuring error. The stock RTR file asks for 71 degrees of lock. The measured value may be lower, because a locked rear axle pushes the nose wide in slow circles.

## Before every test from here on

1. Close the game completely. It can keep physics files in memory between sessions.
2. Install the stage named in the test. `install.cmd` shows a menu and makes the backup. Details: `docs/install.md`.
3. `.\install.cmd status` must show no changed and no missing files.
4. `tele log-scan --mark`

After a crash or a hang, go to "After a crash" below **before** you start the game again.

## Test A1: boot files only

**Question:** does the game accept loose files in place of two of its archives? Everything depends on this.

**Do:** `install.cmd`, option 1 (boot test only). Start the game. Look at the car list. Load the test track with the Mustang RTR and drive the script as `tele record a1-rtr`, three times if the first one works. Then `tele compare stock-rtr a1-rtr`.

**Success:** the menu loads, the cars are listed, the track loads, and the comparison shows only "no change" or "within run-to-run spread".

| Failure | Meaning | Next |
|---|---|---|
| Closes or crashes before the menu | The game needs one of the two archives, or a loose file is not found | Uninstall. Check that the stock game still starts. Then try the fallback below |
| Box "CRC error loading file" | An archive is damaged | `.\install.cmd status`, then uninstall and install again |
| Menu loads, cars missing | The loose files from BOOTFLOW are not read | Uninstall, fallback |
| Menu is fine, crash or hang when the track loads | The loose files from PHYSICSPERSISTENT are not read (car setup, tyres, driveline) | Uninstall, fallback |
| Drives, but the numbers left the spread | Some physics file is replaced by a default | Report which numbers changed |
| Exhaust flames are missing | Expected. The recipe leaves those files out | Carry on |

**Fallback, in this order:** put a small stock archive in place of `PHYSICSPERSISTENT.bff` instead of removing it, then test each of the two archives alone, then consider the community bootfiles (a download, so your decision). If all of them fail, stop the project here. New cars and tracks cannot work without this step.

## Test A2: one edit in a list

**Question:** does the game really read the loose list?

**Do:** close the game. These lines copy the list, then remove one car that you do not use. If it was the last car you drove, choose another one.
```
Copy-Item ..\vehicles\vehiclelist.lst runs\vehiclelist.before.lst
(Get-Content ..\vehicles\vehiclelist.lst) | Where-Object { $_ -notmatch 'Agajanian_Watson_1963' } | Set-Content ..\vehicles\vehiclelist.lst -Encoding ascii
```
Start the game and look for the "Agajanian Watson Roadster". Then close the game, put the list back and look again:
```
Copy-Item runs\vehiclelist.before.lst ..\vehicles\vehiclelist.lst
```

**Success:** the car is gone, all others are there, and it is back after the restore. `.\install.cmd status` shows no changed files again.

| Failure | Meaning | Next |
|---|---|---|
| The car is still listed | The list comes from somewhere else, so a new car would never appear | Stop. The source of the list must be found first |
| No cars, or a crash | The list was damaged, or your profile still points to that car | Restore the list. If it then works, repeat with another car |
| Gone, but not back after the restore | The file was not restored, or the game was not fully closed | `.\install.cmd status`, restart the game |

## Test B: first new car

**Question:** does a car with a new name load and use its own files?

**Do:** `install.cmd`, option 2 (cars). Start with one car, the one closest to its stock donor. Note the first stage that fails: listed, preview, track load, first 10 seconds. Record the script as `tele record <car>-first`.

**Success:** the car is listed next to the stock cars, loads and drives. When you start driving, the recorder names the car's own file, for example `spec cars/Drift_R34.json`. The report shows the steering lock from that file, not the donor's.

| Failure | Meaning | Check first |
|---|---|---|
| Not listed | The list line or the .crd file is wrong | `.\install.cmd status`, the car's line in `vehiclelist.lst`, folder names |
| Listed, crash in the car preview | Model or cockpit file not found | Names inside the new .crd |
| Loading never ends | The main or cockpit archive of the car is missing (read from the program, not tested) | `Pakfiles/Vehicles/<car>.bff` and `<car>_cockpit.bff`. The installer prints a NOTE when one is missing. Close the game with the Task Manager |
| Listed, crash when the track loads | Driveline or physics link is wrong | The car's RECORD in `driveline.rg` (missing name or name used twice), the file names inside its .vdfm |
| Invisible, black or white body | Materials or textures not found | How the materials are packed. AMS2 notes say loose .bmt files do not work |
| Wheels in the wrong place, car sinks or floats | Wheel position or tyre size in the .vdfm | Wheel numbers in the .vdfm |
| Car jumps, spins by itself or shows no speed | Extreme physics values | Go back to the donor's values, add changes one group at a time |
| Drives exactly like the donor | The new physics files are not used | File names inside the new .vdfm |
| Recorder says `spec none` | The car name in the game differs from `vehicleName` in the spec | Harmless. Compare still works, but settings are not listed |

If one car fails, test a second one. If both fail at the same stage, the recipe is wrong. If only one fails, that car's files are wrong.

## Test C: handling

**Question:** is a change better, or does it only feel better?

**Do:** change one group of values, rebuild, install, restart the game, record three runs with a new label, for example `tele record r34-lock65 --note "lock 60 to 65"`. Then compare with the last good label: `tele compare r34-lock60 r34-lock65`.

- The comparison first lists the settings that differ. If it lists more than you meant to change, the test is not valid.
- `BETTER`, `WORSE` and `real change` mean that the difference is larger than your own run-to-run spread. Ignore everything else.
- If the numbers do not move at all, the game may not use that value. Try an extreme value once. If there is still no effect, drop it.

Which value to try first (engineering judgement, not measured):

| The report shows | Try |
|---|---|
| "Drift time on full countersteer" above about 10% | More steering lock |
| Many spins with little time on full countersteer | More yaw damping, or less power or a softer power delivery |
| Drifts die early and rear slip stays low | More torque or shorter gears |
| Rear slip very high, little forward speed | Less torque or longer gears |
| Handbrake entries fail or are slow | More rear handbrake force |
| Large angle wobble | Smaller steps on yaw damping and anti-roll bars |
| Slow or missing transitions | Less yaw damping, more lock |
| Measured lock does not follow the file | Wrong file, or a second setting limits it (`SteerLockSetting`, `SteerLockAtMaxSpeed`) |

**Success:** you hold a linked drift of 30 seconds in 3 of 3 runs, with fewer spins than `stock-rtr`.

## Test D: track

**Do:** `install.cmd`, option 3 (cars and tracks). Load the new track with the **stock** Mustang RTR first, so a car problem cannot be mistaken for a track problem. Load it five times. Then drive it with a new car.

**Success:** five loads out of five, the car stands on the surface, and driving over the whole pad does not drop it through.

| Failure | Meaning | Check first |
|---|---|---|
| Not listed | Line in `tracklist.lst` or the .trd file | The line needs the `@`, the file name does not have it |
| Loading stops at about one third | Bad or missing material (known from AMS2) | Go back to basic stock materials |
| Crash while loading | Scene, collision or AI line file | Remove one of them at a time in the build |
| Car falls through or starts in the air | Collision mesh or start position | Start position, direction of the collision faces |
| Drives like ice or grass | Wrong surface type | The `terrain` columns in the run's CSV. 0 is road |
| Laps are cancelled or you are put back | Track limits | Track limit data in the .trd |
| Stock tracks fail now too | The merged track list is broken | Uninstall, install option 2 |

## After a crash

1. Write down the time and the stage: menu, car list, preview, track load, or seconds after the start.
2. If the game hangs, wait two minutes, then close it in Task Manager.
3. `tele log-scan` shows every dump or log that is new or changed since the mark. It only reads.
4. `.\install.cmd status`
5. Keep both outputs. They belong to the test result.

| log-scan shows | Meaning |
|---|---|
| `exception 0xC0000005 ... in pCARS2AVX.exe at offset 0x...` | The game read something it could not handle, usually a missing or wrong file. The offset can be looked up in the exe. The same offset twice means the same cause |
| An exception in another module | Look at that module first: graphics driver, overlay, controller software |
| `LiveTrace.txt` | Physics trace. Only exists if it was switched on |
| Nothing new | Also a result. The game has no load log, so find the file by removing half of the changes, then half of the rest |

To get back to the stock game at any time: `uninstall.cmd`, or the key R in `test.cmd`. The second one also takes out the on-screen maps (`Pakfiles/0000`), which `uninstall.cmd` does not know.

## Commands

| Command | Use |
|---|---|
| `tele live` | Readout while you drive |
| `tele record <label> [--note "..."] [--seconds n]` | Saves `runs/<time>-<label>.csv` and `.json`. Starts when you drive, stops with Enter |
| `tele report <label or file>` | Numbers of each run |
| `tele compare <a> <b>` | A label stands for all runs with that label |
| `tele log-scan --mark`, `tele log-scan` | Before and after a test. `--since 30` looks at the last 30 minutes instead |
| `node --no-warnings --experimental-ffi tools/test-telemetry.js` | Self-test, 50 seconds, no game needed |

## What the numbers mean

- **Drift angle:** between the nose and the direction of travel. 0 is straight.
- **Drift:** starts at 15 degrees above 29 km/h, ends below 10 degrees or 18 km/h, lasts at least half a second. A slower car on full lock shows 15 degrees without sliding, so slow donuts do not count.
- **Linked drift:** drifts with no more than 1.5 seconds between them.
- **Spin:** past 90 degrees, and then either past 120 or stopped. The last second before a spin does not count as drift.
- **Angle wobble:** what is left of the angle after taking out a one-second average.
- **Rear slip ratio:** 0 means the rear wheels roll freely. 0.5 means they turn faster than that by half the car's speed.
- **Measured steering lock:** from the turning circle, with the wheelbase from the car's own files.

## Only the game can settle

- Whether loose boot files work at all (A1, A2).
- Which way the game signs speed, steering and rotation, and the unit of the wheel speed. The report works these out from the drive and prints them.
- Whether the car name in shared memory equals the name in the car's file. The wheelbase and the spec are found through it.
- Whether the old slip and grip fields hold live values. The report says so.
- Where this game version writes its crash files.
