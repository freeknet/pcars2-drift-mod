# The first test in the game

Double-click `test.cmd`. It puts the mod into the game, tells you what to look at, and asks one question at a time. You only start the game, look, drive and press a key.

## What will happen

1. **Safety check.** Is everything ready? Two original game files are copied to `C:\Users\<you>\PCARS2-original-files`.
2. **The normal game**, once: menu, one car, two minutes of driving. Then you close the game.
3. **The drift mod goes in**, all of it. You start the game again and answer about ten questions: cars, tracks, the red F40, the drift courses.
4. **Extras, if you like:** small maps on the screen, and making the F40 and the easy Mazda suit you, one change at a time.

Steps 1 to 3 take about 20 minutes and two game starts. If something does not work, the tool tries smaller pieces to find out why. Each piece needs one more game start.

## What to have ready

- The game closed, and your wheel or controller connected.
- OneDrive paused. The tool shows you how.
- A short track you like, for example Oschersleben C, with clear weather and no other cars.
- Stay offline as long as the mod is in the game.

## Good to know

- You can close the window at any time, even while it works. Open `test.cmd` again and it goes on from there.
- `B` takes back your last answer. `S` skips a question.
- **Back to the normal game:** press `R`. Your game is then exactly as before, checked against the safe copy.
- If the game hangs: wait two minutes, press Ctrl+Shift+Esc, click Project CARS 2, "End task". Then answer `H`.

## For the assistant

Run these in `_DriftMod`. `--dry-run` works with `do` and `stock`, and changes nothing.

| Command | Use |
|---|---|
| `node tools/session.js status` | Where the session is, what is in the game |
| `node tools/session.js next` | The next step or question, as text, with the command for it |
| `node tools/session.js do next` | Does the next file step. `do check`, `do <step>`, `do mod` (same version again), `do record` |
| `node tools/session.js answer <question> <yes, no, partly, hang or skip> ["note"]` | Also changes an earlier answer |
| `node tools/session.js again <question>` | Takes an answer back, so that it is asked again |
| `node tools/session.js report` | All answers, what they mean, recordings, crash files |
| `node tools/session.js stock` | Back to the normal game |
| `node tools/session.js new` | A new session, the old one is kept |
| `node tools/test-session.js` | Self-test on a fake game |

- Everything is kept in `runs/session-<date>/`: `session.json`, `log.txt` with all the tools said, `report.txt`.
- The next step is worked out from the answers and from what is really in the game. So it is fine to install or uninstall by hand in between.
- A newer full build in `build/` is noticed, and the tool offers to install it. After using `tools/tune.js` by hand: `do mod`.
- Test versions (F40 in steps, one track only) replace what is in `build/`. The report says so, and how to get the normal build back.
- The longer plan, with what each failure means: `docs/testing.md`.
