# Installing and removing the drift mod

The installer was tested on a copy of the needed files, not on this game folder. **The game itself has not been started with the mod**, so whether it accepts the changed files is still open. That is what stage A1 is for.

## Quick use

1. Close the game. Pause OneDrive syncing, because the game folder is inside OneDrive.
   Before the first install, also copy `Pakfiles/BOOTFLOW.bff` and `Pakfiles/PHYSICSPERSISTENT.bff` (26 MB) to a place outside the game folder. The installer makes its own backup, but only inside `_DriftMod`.
2. Double-click `install.cmd` and choose **1, boot test**. Start the game. The menu must open and list the stock cars.
3. If that works: `install.cmd` again, option 2 (cars) or 3 (cars and tracks).
4. To go back to the original game: double-click `uninstall.cmd`.

If the game does not start after step 2, run `uninstall.cmd`. The next steps are in `docs/testing.md`.

You can run `install.cmd` again after every new build. It writes only the files that changed.

## What it does

| Step | Detail |
|---|---|
| Checks | Game closed, enough disk space (needed size plus 512 MB), stock archives whole, build complete. Nothing is written before all of this passes |
| Backup | `BOOTFLOW.bff`, `PHYSICSPERSISTENT.bff` and the folder `Project CARS 2` in Documents, copied to `backup/` and compared by SHA-256 |
| Boot files | All files from the two archives are unpacked into the game folder, except two exhaust flame materials |
| Lists | The lines in `build/lists/` are added to `vehiclelist.lst`, `driveline.rg`, `tracklist.lst` and `ffb_specialize.rg` (road noise per track). New records go before `END` |
| Mod files | `build/cars`, `build/tracks`, and the menu pictures in `build/menu/cars` and `build/menu/tracks` |
| Archives, last | `BOOTFLOW.bff` becomes a copy of `BOOTSPLASH.bff`, and `PHYSICSPERSISTENT.bff` is removed |
| Final check | Every file is read again and compared |

- If a step fails, everything is undone at once and the game is back to stock.
- If a program holds a file open, the installer retries for about 2 seconds and then stops with the file name. Close the program and run it again. An uninstall puts the two archives back first, so if it stops at a loose file the stock archives are already in place.
- If the PC loses power, `install.cmd status` says "INTERRUPTED". Run `uninstall.cmd` or install again. Both clean up first.
- Apart from the two archives, it never overwrites a file that it did not write. If the game has the same file loose already, that file stays and is not counted as ours (19 files at stage A1).
- It never installs programs, DLLs, `.ini` or `.cdx` files.

## Commands

In PowerShell, put `.\` in front: `.\install.cmd status`. `install.cmd` without options shows the menu. With options, or from a terminal:

| Command | Effect |
|---|---|
| `install.cmd --stage A1` | Boot files only, no mods |
| `install.cmd --stage cars` | Boot files and cars |
| `install.cmd --stage all` | Boot files, cars and tracks. This is the default |
| `install.cmd --dry-run` | Shows what would happen. Writes nothing. Works with every stage and with `uninstall.cmd` |
| `install.cmd status` | What is installed, whether files changed, whether the backup is good |
| `uninstall.cmd` | Restores the archives, removes our files and empty folders, checks the archives |
| `uninstall.cmd --restore-saves` | The same, and puts the saved games from before the install back |

More options: `--game <path>` for another copy of the game, `--docs <path>` if the Documents folder is not found, `--replace-edited` (next section).

You can go from a higher stage to a lower one. Files that are no longer needed are removed.

## Files you changed yourself

If you edit an installed file, for example `vehicles/vehiclelist.lst`:

- **Uninstall** leaves it where it is and tells you. With the original archives back, the game should ignore it (not tested in the game). Delete it if you do not want it.
- **Install** stops and names the file. Add `--replace-edited` to move your version to `backup/edited/` and carry on.

Files of your own in folders that we created are kept, and so are those folders.

## Saved games

- They are backed up each time the mod goes onto a stock game, in `backup/saves/<date>`. The same content is not stored twice. A folder without a `.json` file of the same name is an unfinished copy.
- A normal uninstall does not touch them.
- `--restore-saves` first copies your current saves to `backup/saves/<date>-before-restore`. Progress made since the install is then only in that copy.

## What is in `backup/`

| Item | Content |
|---|---|
| `archives/<code>/` | The original archives. `<code>` is the start of the file's SHA-256 |
| `saves/` | Saved games |
| `edited/` | Your changed files that were moved out of the way |
| `manifest.json`, `manifest.copy.json` | Every file and folder added, both archives, all hashes. If one is missing or damaged, the other is used. Do not edit or delete them while the mod is installed |
| `manifest.removed.json` | The manifest of the last uninstall, for reference |
| `leftovers.json` | Files and folders that an uninstall left behind |

With `--game` for another copy, all of this is in `backup/other-<code>/`.

**Do not delete `backup/` while the mod is installed**, also not by cleaning up ignored files with git. It holds the only copy of `PHYSICSPERSISTENT.bff`. If it is gone, look in the Recycle Bin and in the one on the OneDrive website.

## Restore by hand

Only if `uninstall.cmd` cannot run:

1. Copy `BOOTFLOW.bff` and `PHYSICSPERSISTENT.bff` from the folders in `backup/archives/` to `Pakfiles/`.
2. That should be enough to play. The game looks in its archives before it looks at loose files (read from the program, not tested in the game).
3. To clean up as well, delete the files listed in `backup/manifest.json`. If both manifests are lost, nothing knows which files are ours: leave them, or delete the folders that the stock game does not have.

If the manifests are lost, `install.cmd status` names the good copies of the archives.

## For the build scripts

- Files in `build/cars` and `build/tracks` are laid out as in the game folder, for example `build/cars/vehicles/...`. One extra folder per mod is allowed: `build/cars/<mod>/vehicles/...`.
- `build/lists/` holds files whose names start with `vehiclelist`, `driveline`, `tracklist` or `ffb_specialize` and end in `.add.txt`. ASCII text only.
- The install is refused if a listed file is missing from the build, a list line exists already, a record id or name in `driveline` or `ffb_specialize` is used twice, or such a file contains `END`.
- The installer prints a NOTE, but carries on, if a listed car or track lacks one of its archives (it would never finish loading), or if a `.crd` or `.trd` is in the build but in no list (the game will not show it).
- A build file with the path of a stock file from the two archives replaces that data. The installer reports it as "changes stock data".
- A picture in `build/menu/cars` or `build/menu/tracks` replaces the one with the same path in `build/cars` or `build/tracks`. `build/menu/preview` is ignored.
- Stage "cars" leaves out `build/tracks`, its menu pictures, `tracklist` and `ffb_specialize`.

## Tests

`node tools/test-install.js [scratch folder] [pattern]` builds a small fake game outside this folder and takes 6 to 9 minutes. Parts, chosen by a pattern of test names, can run side by side with a scratch folder each. It covers a fresh install, reinstall, errors and sudden stops at many points, changed files, read-only and held files, damaged archives, backups and manifests, bad builds, saved games, and an uninstall that leaves the tree byte-identical, file times included.
