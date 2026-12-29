# Where this mod could go next

Research from 28 December 2026: which game or engine fits if the mod should grow into something bigger and more modern. Five candidates for a mod and five engines were compared, and the pages that decide the choice were read a second time. **Nothing was installed, built or driven for this.**

## The answer

| If it ... | Then | Why |
|---|---|---|
| stays a mod | **Assetto Corsa** (2014) with Custom Shaders Patch | Official tools for cars and tracks, its own drift cars, a free script for gamepads, drift scoring and online drift servers made by players. Readable text files for the handling |
| becomes its own game | **Unreal Engine 5.9** | The best picture on an RTX 4080: ray traced light and reflections, many lamps at night. Our models go in as GLB, by script |

Order: one car and Drift Yard in Assetto Corsa first, then a picture test in Unreal, then decide. Assetto Corsa will drive well quickly, but it is an old game too and will not look brand new. Unreal can look brand new, but its ready-made car physics is marked experimental, so good drifting needs our own tyre code. That is the big piece of work.

The Project CARS 2 mod stays. It works today.

## What can move

| | Moves | Stays behind |
|---|---|---|
| Cars | RX-7, DeLorean, Supra, Eclipse: whole bodies, wheels and paint. The F40 body kit without the car under it | BMW 1M, Escort, GT86, MX-5, Mustang, R34: bodies of the stock game |
| Track | Layout, walls, lines, cones and driving line of Drift Yard | Stock ground pictures, trees, props, the other three tracks |
| Handling | Mass, power, gears, steering lock, 130 recorded runs to compare with | Tyre and suspension files, they are in a format of their own |
| Sound | | Everything, it belongs to the stock game |

## The others, in short

| Candidate | What speaks against it |
|---|---|
| Assetto Corsa EVO | Tools for cars only, none for tracks. Its licence forbids real cars and brands without rights, also in private mods |
| BeamNG.drive | The cars would have to be built anew as bending structures, and the cars are the heart of this mod |
| Forza Horizon 6 | Closed. Changed files can lead to a ban |
| s&box | Two companies must agree before a game may be passed on. The picture is not the best |
| Unity 6.7, Godot 4.8 | Neither gets to the wanted look as directly as Unreal |

## First small goal

Our Supra on Drift Yard in Assetto Corsa. Reached when all four wheels turn and steer, slides can be linked through the course with an Xbox pad, the lap counts, and three pictures from the same places lie next to those of Project CARS 2.

1. One exporter in plain Node.js that reads our parts ([kit/CONTRACT.md](../kit/CONTRACT.md)) and writes the Assetto Corsa model format and GLB. The GLB half serves Unreal later. This needs no other game and can start at any time.
2. The Supra's outside, wheels and cabin on the data of the game's own drift Supra.
3. Drift Yard with plain ground pictures of our own.
4. Our mass, power, gears and lock. Then the owner drives.

Needed from the owner: Assetto Corsa Ultimate Edition (the cheap version lacks the pack with the Supra), and a yes to Custom Shaders Patch and Content Manager. For Unreal later: an Epic account and about 100 GB of disk space.

Before anything is shared with others, real car names, logos and film liveries need rights or have to go. In private use nothing changes.
