# Drive the mod on another PC

You need Windows 10 or 11 (64 bit), Project CARS 2 installed on that PC, 12 GB of free space and the internet for the setup. Nothing else.

1. **Start the game there once** and close it again. It makes its folder for saved games then.
2. Open [the page of the mod on GitHub](https://github.com/freeknet/pcars2-drift-mod) and sign in. The page is private.
3. Green button **Code**, then **Download ZIP**.
4. Right-click the ZIP file, **Extract All**.
5. In the new folder double-click **setup.cmd**. If Windows warns about an unknown program: **More info**, **Run anyway**.
6. Answer one question: better graphics, yes or no. Then leave the PC alone. It takes about 20 minutes, on a slower PC longer.
7. At **READY** there is an icon **PCARS2 Drift** on the desktop. Start the game with it.

In the game: **Quick Play → Private Testing**, class **Drift**, track **Drift Yard**.

If it stops or the PC goes off, double-click `setup.cmd` again. Finished steps are not repeated.

## Good to know

- **Why it takes so long.** The mod may not contain files of the game, so GitHub only has our own work. The setup builds the cars and tracks on that PC, from the game that is there.
- **The game must be unchanged,** version 7.1.0.1.1108, without other mods. The setup looks at the two files it replaces and at the cars it needs, and says what is wrong. Nothing in the game changes before everything is built and checked.
- **Better graphics** are ReShade 6.9.1 and free effects, 20 MB from the pages of their makers. For a strong graphics card. Too slow? The Home key in the game opens their menu, and there one can switch each effect off.
- **In the options of the game,** once: *Options, System, Shared Memory* = "Project CARS 2", only for the DeLorean's jump at 88 mph. *MSAA* off, only for the better graphics.
- **Saved games and controls** stay as they are on each PC. A wheel is set up on each PC again.
- **Game from Steam:** start Steam first, then use the icon. Not tried yet.
- **Stay offline** in the game while the mod is installed.
- **A newer version:** the same steps again. Your backup stays.
- **Back to the original game:** close it, then `uninstall.cmd` in the folder `_DriftMod` of the game. It takes out everything: cars, tracks, smoke, light and ReShade. The desktop icon stays and starts the normal game.

## What setup.cmd does

| Step | Detail |
|---|---|
| Finds the game | Next to the folder, in the Steam libraries, or it asks. Then it copies itself to `_DriftMod` in the game folder. `backup/` and `build/` there stay |
| Node.js | Uses the one on the PC if it fits. If not, it gets version 26.15.1 from nodejs.org into `build/node`, compares the fingerprint and uses it from there. Windows itself is not changed |
| Builds | 32 steps, several at a time: [setup.js](../tools/setup.js). Each has a log in `build/setup/` |
| Checks | Menu pictures, all cars, Drift Yard |
| Installs | [install.js](install.md) with its backup, the archives for smoke and light, ReShade if wanted, the icon |

Options for tests are at the top of [setup.js](../tools/setup.js), and `-Game <folder>` names the game folder.

**Tested on 30 December 2026** on the PC the mod was made on: the ZIP from GitHub, unpacked, `setup.cmd`, a clean copy of the game in a folder like that of Steam, no Node.js or ffmpeg to be found. READY after 17 and 21 minutes (i7-9700K, 32 GB of memory). 2,795 of the 2,796 installed files are the same as in the mod that was driven. The other one is the far model of the DeLorean, which GitHub has in a newer version. Uninstalling brought both original archives back.

**Not tested:** a real second PC, starting the game from that copy, the Steam version, and a PC with less memory.
