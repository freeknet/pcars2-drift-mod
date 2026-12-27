# Project CARS 2 drift mod

Drift cars, drift handling and a drift course for a local copy of Project CARS 2, single player only.
Work in progress: nothing here has been tested in the game yet.

| Folder | What it holds |
|---|---|
| `tools/` | Archive reader, physics file codec, installer, telemetry logger, preview renderer |
| `cars/` | One JSON spec per drift car |
| `kit/` | Original body kit and wheel parts, made by script |
| `tracks/` | Drift course design |
| `docs/` | Research and format notes. Start with `docs/HANDOFF.md` |

Not in the repo: files unpacked from the game (`extracted/`), builds (`build/`), backups and telemetry runs.

Needs Node 26. This folder must sit inside the game folder. To unpack the physics files the tools use, and check them:

```
node --no-warnings --experimental-ffi tools/bff.js extract Pakfiles/BOOTFLOW.bff extracted/BOOTFLOW
node --no-warnings --experimental-ffi tools/bff.js extract Pakfiles/PHYSICSPERSISTENT.bff extracted/PHYSICSPERSISTENT
node --no-warnings --experimental-ffi tools/bff.js extract Pakfiles/PHYSICSMENU.bff extracted/PHYSICSMENU
node --no-warnings --experimental-ffi tools/bff.js extract Pakfiles/PHYSICSBOOTFLOW.bff extracted/PHYSICSBOOTFLOW
node tools/test-shcb.js
```

The archive format and keys follow [PCarsTools](https://github.com/Nenkai/PCarsTools) (MIT).
