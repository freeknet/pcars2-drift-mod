# The first test in the game

Double-click `test.cmd`. It puts the mod into the game, tells you what to look at, and asks one question at a time. You only start the game, look, drive and press a key.

## What will happen

1. **Safety check.** Is everything ready? Two original game files are copied to `C:\Users\<you>\PCARS2-original-files`.
2. **The normal game**, once: menu, one car, two minutes of driving. Then you close the game.
3. **The drift mod goes in**, all of it. You start the game again and answer eleven questions: cars, tracks, the red F40, the drift courses.
4. **Extras, if you like:** small maps on the screen, and making the F40 and the easy Mazda suit you, one change at a time.

Steps 1 to 3 take about 20 minutes and two game starts. If something does not work, the tool tries smaller pieces to find out why. Each piece needs one more game start.

## What to have ready

- The game closed, and your wheel or controller connected.
- OneDrive paused. The tool shows you how.
- A short track you like, for example Oschersleben, "C Course". "Quick Play", "Private Testing" lets you drive there alone.
- Stay offline as long as the mod is in the game.

## Good to know

- You can close the window at any time, even while it works. Open `test.cmd` again and it goes on from there. If you closed it while it worked, open it again before you start the game.
- `B` takes back your last answer. `S` skips a question.
- "The assistant" on the screens is Claude, in the chat where this mod was made.
- **Back to the normal game:** press `R`. Your game is then as before, and the two exchanged start files are compared with the safe copy. If you or another program changed one of the new files, the tool leaves it there and names it.
- Your saved games are copied before the first install, and `R` does not touch them. If you ever want the old ones back: `docs/install.md`, "--restore-saves".
- **The gold wheels:** the brushed gold works in the game and is on the F40 from the start now, so the tool no longer asks about it. The rest of this point holds only if `"gold"` is taken out of `cars/Drift_F40.json`: in the main test the F40 has wheels in a plain gold of the game, because they are the safest. Your own brushed gold is an extra, one more game start. If it comes out white or black, the tool can try a second way. If the game hangs, or the second way fails too, you get the wheels back that worked.
- If a track still loads after three minutes, or the game does not react for two: press Ctrl+Shift+Esc, click Project CARS 2, "End task". Then answer `H`.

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
| `node tools/session.js stock` | Back to the normal game. Says what it compared, and what is left over |
| `node tools/session.js new` | A new session, the old one is kept |
| `node tools/test-session.js` | Self-test on a fake game |

- One window works at a time. A second one says so and waits for you. After a crash nothing has to be cleaned up.
- An answer counts only when its files are in the game. A step refuses to copy a build that became incomplete.
- Only the last tuning change of a car can be taken back. For an earlier one, take the later ones back first.
- Files that something else changed are moved to `backup/edited/` at the next install, never deleted.
- `build/test-version.json` says which version `build/` holds.
- Everything is kept in `runs/session-<date>/`: `session.json`, `log.txt` with all the tools said, `report.txt`.
- The next step is worked out from the answers and from what is really in the game. So it is fine to install or uninstall by hand in between.
- A newer full build in `build/` is noticed, and the tool offers to install it. After using `tools/tune.js` by hand: `do mod`.
- Test versions (F40 in steps, one track only) replace what is in `build/`. The report says so, and how to get the normal build back.
- With `"gold"` in the F40's spec, as it is now, the session keeps those wheels and skips the gold questions. Without it, the gold wheels are the questions `gold-wanted`, `gold-1` and `gold-2`. They come only if the kit, the wheels and the paints of the F40 are right. To try them later: `again gold-wanted`. If they cannot be built, the session leaves them out by itself and goes on. Gold wheels that somebody built by hand (loose, without `"gold"` in the spec) are replaced by the safe ones before the main test. When one way works, the report names the line for `cars/Drift_F40.json` that keeps it in every build. Details: `kit/f40/wheel-material/README.md`.
- The longer plan, with what each failure means: `docs/testing.md`.
