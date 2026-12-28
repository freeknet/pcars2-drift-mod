# Starting a session without the menus

Tool: `tools/go.js`. **Seen working in the game on 27 December 2026:** the probe closed the game with code 0 after 23 s, and `go.js F40 yard --short-intro` stood on Drift Yard with the right car after 22 s, driving, no key sent. Also seen the same evening: `--weather` clear, rain and overcast, `--time` 17 to 20, `--livery 2` (Drift White) and `--list` with two cars on two tracks. A change of car puts another track into the choice: three of three starts with a new car came up on Drift Lot instead of Drift Yard. The script now sets the track again one second after the car, and three more starts with a new car were right. If the track is wrong all the same, `go.js` sees it and starts once more. Not yet seen: practice, and the other weathers.

**The save is copied first.** Once that evening the game came up with an empty player profile and wrote it over the old one, reason unknown. So `go.js` copies the save to `build/go/saves` before every start (the newest 8 stay) and warns if the controls file has changed its size.

**Do not put `timeout` in front of `go.js` in Git Bash.** When the time is up it kills the game too, and the game then hangs on without a window. Use `--limit <seconds>`.
Marks: [game] = seen in the game, [code] = read in `pCARS2AVX.exe` or a stock script, [tested] = checked offline, [guess] = only the game can tell. Addresses are relative to the exe's image base.

## The way: the makers' own test start

1. `-runTest=0` makes the game run `Scribe_Internal/Scripts/Tests/CustomRace.script.object` once, when the main menu opens. 1 = MultiplayerBrowser, 2 = MultiplayerCreate (0x3E5186 to 0x3E570D). [code]
2. The scripts are still in `Pakfiles/Scripts/INTERNALSCRIPT.bff`, with the makers' AutoTest set. `autotest/core/autocustomrace` picks track and car, sets the session, starts it and drives out of the garage. [code]
3. The stock CustomRace script first waits for an online sign-in (`|Multiplayer|AuthAccountSignedIn`), so offline it probably just waits. [guess] That is why we need our own version.
4. `go.js` builds that version from the steps of `autocustomrace`, without the sign-in, and packs it under the stock name into a patch archive.
5. At start the game registers `Pakfiles/0015/patch.bff` down to `Pakfiles/0000/patch.bff`, every one that exists (0x3B2A50). [code] We use **0009**, so the mod's own `0000` stays free.
6. A patch archive wins over the stock one on the lookups described in `archive-writer.md`. Scripts are asked for by name through the same resource manager (0x1550B30, 0xB5F050, 0xC30670, 0xC304C0), which puts them in the loader's queue. The last step from the queue to the lookup was not followed in the code, but the patch does win. [game]

No stock file is changed and no key is sent.

### What the script does

| Step | Call |
|---|---|
| Wait until the menu can start a race | `\|Race\|Start` available |
| Track by name, part of the name is enough, capitals count | library 36bc4e2c, method 0 (make ready), 3 (by name, 0x408950), 5 (index) |
| Car by name, the same | library f19e5f82, methods 0, 3 (0x408E70), 7 (0x4091D0), 5 |
| Write the choice | `\|Race\|TrackAndVehicleSelection\|CurrentTrackIndex` and `VehicleIndex` |
| Session | fields under `\|Race\|SessionSetup\|`: only Race1 active, 50 laps, 0 opponents, grid place 1, plus the settings below |
| Start, leave the garage | `\|Race\|Start`, then `\|Pit\|SessionOverview\|ReleasePlayerFromGarage` |

Seen in the game: our drift cars are in the list, the session starts offline, the race setup is accepted. [game]

Method 3 does nothing until method 0 has said yes. If a name is not found, the script stops and the main menu stays open.
The script's messages are not visible: the log function behind them is empty in this exe (0xFA3D0). [code]

### Settings

All are whole numbers. Setting a field that does not exist does nothing (0x409E10). [code]

| Option | Field | Values |
|---|---|---|
| `--weather` | `Race1\|WeatherSlotsInUse` = 1, `Race1\|Weather1`, `WeatherProgression` = 0 (Off) | Place in the condition list of `tracks/_data/weather/weatherconfig.wtc`: 0 clear, 1 light cloud, 2 medium cloud, 3 heavy cloud, 4 overcast, 5 light rain, 6 rain, 7 storm, 8 thunderstorm, 9 snow, 10 heavy snow, 11 blizzard, 12 fog, 13 fog with rain, 14 heavy fog, 15 heavy fog with rain, 16 haze, 17 random |
| `--time` | `Race1\|Hour`, `TimeProgression` = 0 (Off) | 0 to 23. A change of `Minute` is thrown away (0x380BC6), so whole hours only |
| `--date`, `--season` | `Race1\|DateType` = 2 (custom date), then `Year`, `Month`, `Day` | 1970 to 2099. DateType 0 = the track's race date, 1 = today |
| `--livery` | `TrackAndVehicleSelection\|LiveryIndex` | Place in the car's livery file from 0. [guess] You give the number or a part of the name, and the tool looks up the place in the installed list. F40: 1, 2, 3, 51, 52, 53, 99 |
| `--rules keep` leaves them | `\|Race\|RulesSetup\|`: Damage, MechanicalFailures, penalties, Flags | 0 = off for Damage (1 visual only, 2 performance, 3 full); the others are taken to be off at 0 [guess] |

- The number of a weather is stepped through the list from 0, entries without a display name are skipped (0x3812xx, 0x544850). [code] That the list keeps the order of the file is a [guess].
- All four drift tracks allow all weather (`Allowed Weather` = All in the `.trd`). A track that does not allow a weather gets its own default instead (0x380D30). [code]
- **Track grip:** no field for it was found in the race setup.
- Tyre wear and fuel use are left as saved, so that driving tests stay comparable.
- `--session practice` uses only Practice1 with `Duration` in minutes. [guess: starts as well as the race]

### Several sessions in one start

`--list car:track[:livery],... --stay <seconds>` builds one block of states for each session. When the time is up the script leaves the race the way the stock state "InGameMenuExitRace" does (library 548a1b69, methods 4 and 6), waits for the main menu (message 2385024598 = 3) and starts the next one. [code, not seen in the game]

### Script files (ShCB)

Twelve blocks behind a table of name, size and position. `parseScript` and `buildScript` in `go.js` hold the layout. Nine stock scripts, `customrace` and `autocustomrace` among them, come out byte for byte the same when built again. [tested] The other 22 are not supported: 21 are refused because of several functions per state, and `scribehelper` comes out different.
The last block lists type versions. The game ends itself when one does not match (0x155B500), so `go.js` copies the block from the stock script. [code]

## The intro film

- `Movies/projectcars_boottrailer.bik` is 95 s long. When it ends, the game goes on by the same path as after a key press (0x3F18A7 to 0x3F1A67), so no key is needed. [code]
- No switch skips it. Taking the file away is no good idea: the code then seems to wait for a key. [guess]
- `--short-intro` renames the film and puts `demo_scene01.bik` (9 s) in its place. The film goes back when the session is open, or with `--clean`.

## What did not work out

| Way | Result |
|---|---|
| Command line | No switch for car, track, session or skipping the intro. `-auto_ai` and `-auto_laps` are only read by the makers' race settings (0x408220, 0x408540) |
| Save files | `default.sav` always has the same size, about 230,000 bytes differ between two copies, and no car or track name is readable in it. Looks scrambled. Not usable without working that out |
| Shared memory, UDP, CREST2 | Give data out only, as far as found |
| Dedicated server | Sets up online sessions, needs a connection. Not followed up |
| Web | Nothing found about `-runTest` or skipping the intro |

## Second way: `--keys`

Works the menus of a running game with mouse and keys. Off unless asked for. It sends nothing while another window is in front, checks that the picture changes after each click that opens a page, lets go of everything on every way out, and compares car and track with the shared memory at the end. Tested only against a stand-in. [tested] The click places come from earlier work by hand. [guess: still right] Weather, time, date, livery and rules are not set this way.

## Trying it

1. `node --no-warnings --experimental-ffi tools/go.js --probe --short-intro`: the game must reach the main menu and close itself about 10 s later. Then our script runs.
2. `node --no-warnings --experimental-ffi tools/go.js F40 yard --short-intro`: the session opens by itself.
3. With the game closed, `node --no-warnings --experimental-ffi tools/go.js --clean` takes everything out again.

A start through the script changes the game's saved Custom Race settings, as doing it by hand would.
