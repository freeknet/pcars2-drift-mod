# Test: does the game load our own `patch.bff`?

Two archives, one changed file each. No stock file is replaced, so undoing means deleting a folder. Neither has been tried in the game. From reading the game's code we expect both to work.

| Archive | Changed file | What you should see |
|---|---|---|
| `1-menu/Pakfiles/0000/patch.bff` (4 MB) | the menu's sheet of panels and icons | white menu panels and icons are bright pink. Coloured ones may only change shade |
| `2-gearbox/Pakfiles/0000/patch.bff` (2.4 KB) | gearbox of the Ford Mustang RTR Spec-5D | all four forward gears are the same, and the car stops somewhere between 30 and 50 km/h |

They are separate because menu images and physics files may be loaded in different ways. Install one at a time: both use the same folder.

## Before you start

- Use the stock game, with none of our other mods installed. Stay offline.
- Pause OneDrive.
- Check that `Pakfiles/0000` does not exist in the game folder. It did not on 26 December 2026.

## Steps

1. Close the game. Copy the `Pakfiles` folder from `1-menu` into the game folder and let Windows merge it. You now have `Pakfiles/0000/patch.bff`.
2. Start the game and look at the main menu and the options pages.
3. Close the game. Delete the folder `Pakfiles/0000`, then copy the `Pakfiles` folder from `2-gearbox` the same way.
4. Start the game. Take the Ford Mustang RTR Spec-5D to any track with the default setup. Accelerate on a straight and shift up through all gears.
5. Close the game. Delete the folder `Pakfiles/0000`.
6. Start the game once more. The menu and the car must be normal again.

If step 2 crashes or hangs, still do steps 3 to 6.

## What the result means

| Menu pink | All gears the same | Meaning |
|---|---|---|
| yes | yes | `patch.bff` works for both. It could replace the boot-file swap for changed files |
| yes | no | The archive format is right. Physics files do not come from the patch, so keep the boot-file route for them |
| no | yes | The archive format is right. Menu images do not come from the patch |
| no | no | Not decided: the patch may be ignored, or loses to the stock archives. Carry on with the boot-file route |

Both files also exist in stock archives, so "no" can mean that the game used one of those copies:

- Gearbox: `PHYSICSMENU.bff` and the car's own archive.
- Menu sheet: `BOOTFLOW`, `guiloadingtextures`, `MENURESTART`, `MenuSetup`, `MenuTextures`, `IGPHASEACTIVATE` and `IGPHASEHUD`. The last two look like race archives by name, so watch the race screens too if you drive during the menu test. Pink in only some places is worth noting.

| Problem | Meaning |
|---|---|
| Box "CRC error loading file" | Not expected: that check belongs to another loader. Note the name in the box |
| Crash or hang only while a patch is installed | The game reads the archive and fails on it. Report which of the two, and at which screen |
| Game still pink or slow after step 5 | The folder `Pakfiles/0000` is still there, or the game was not fully closed |

The speed is calculated: 46 km/h with the car's own setup preset, 34 km/h with the plain chassis file. Stock gears give 122, 166, 216 and 277 km/h with the preset. The clear sign is that shifting up changes nothing.
