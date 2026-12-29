# Black window after Alt+Tab

**Fix: start the game with the desktop icon "PCARS2 Drift".** It opens the game in a window without a border that fills the screen. It looks like full screen, but Windows never has to switch the screen over, so Alt+Tab has nothing to break.

Tested in the game on 27 December 2026: three times away and back with Alt+Tab, in the middle of a drive. No black window. Drift Yard ran at about 140 frames per second that way.

The icon is made once. Open PowerShell in the `_DriftMod` folder and run:

```
powershell -NoProfile -ExecutionPolicy Bypass -File tools\play-shortcut.ps1
```

It starts `pCARS2AVX.exe -windowed -borderless`, and beside it a small program without a window that gives the DeLorean its [jump at 88 mph](../kit/delorean/fx/README.md) and ends with the game. No game file and no setting changes. With `-Plain` the icon starts the game alone. To go back, delete the icon and start the game as before.

## Good to know

- **Keep the resolution in the game's options at the size of your screen** (here 2560x1440). The window has exactly that size. With a smaller one you get a smaller picture in the middle of the desktop.
- **The options menu cannot break this.** The game asks for a restart after a change of resolution or window mode, and at the next start the icon wins.
- **Quit the game before you lock the PC or let the screen sleep.** The one crash we saw came 13 seconds after the PC was unlocked. It was probably not the mod. Details: [testing.md](testing.md).
- **Starting the game without the icon** follows the settings file again: real full screen (with the black window), or a window with a title bar.
- **The game should pause while you are in another program**, as it does now.
- **V-sync still works.** In a window the picture goes through the Windows desktop, which runs at 144 Hz here.
- If steering feels a little slower than in real full screen: Windows Settings, System, Display, Graphics, "Optimizations for windowed games". That setting is made for older games like this one. Not tried here.

## The settings file alone is not enough

`Documents/Project CARS 2/graphicsconfigdx11.xml` has `<prop name="Windowed" windowed="0" />`. With `1` the game gets a window **with** a title bar: 2576x1479 on a 2560x1440 screen, so the bottom is cut off. Only the switch `-borderless` takes the title bar away, and it only counts together with window mode.

| Switch | Effect |
|---|---|
| `-windowed` | Window mode, whatever the settings file says |
| `-borderless` | No title bar and no frame. Ignored in full screen |
| `-windowsize=2560,1440` | Also sets the size. Not needed while the options have the right one |

## Why it turned black

In full screen the game minimises itself when it loses the focus, and Windows gives the screen back to the desktop. On return the game must take the screen again and then fit its picture buffers to it. It does the first part but never the second: the two calls for it (`ResizeBuffers`, `ResizeTarget`) are not used on its window. It also ignores the errors it gets while drawing. So it can go on running and drawing to a picture that is never shown.

This is the most likely cause, not a proven one. The game could also hang between its window and its drawing part at that moment. In a window neither can happen, because the game neither minimises itself nor takes the screen.

## What is proven

| Claim | How we know |
|---|---|
| The two switches give a window at 0,0 with 2560x1440 and no title bar | Measured on the running game, 27 December |
| It loses and regains the focus without being minimised | Measured, several times in the menus |
| Alt+Tab while driving, three times: the picture comes back every time | Seen in the game, 27 December |
| `windowed="1"` alone gives a title bar | Measured on the running game |
| In full screen the game minimises itself | Measured, and read from the program |
| Pause in the background, restart after a change in the options, no fitting of the buffers | Read from the program (`pCARS2AVX.exe`, 0x3B8EE0, 0x58D5B0, 0x1435B0A) |
| How the steering feels compared with real full screen | Not compared yet |
