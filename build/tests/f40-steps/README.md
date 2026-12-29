# Test: the Drift F40 in four steps

Each step adds one thing to the car. If something breaks, you know which part did it. Nothing here has been run in the game yet.

| Step | The car has | What it settles |
|---|---|---|
| 1 | stock looks, our handling | does the copied car load and drive |
| 2 | step 1 plus the front of the body kit: bumper, front arches, side skirts | **does the game show our own car parts at all** |
| 3 | step 2 plus our wheels and tyres, wide stance | do new wheels turn, steer and follow the physics |
| 4 | everything: rear, wing, exhausts and our six liveries too | the finished car |

Step 2 is the important one. If it fails, stop there: the later steps cannot work either.

Two folders are named below. `_DriftMod` is our folder. The **game folder** is the one that holds `_DriftMod`.

## Before you start

1. Tests A1 and A2 in `docs/testing.md` must have passed. If you can, also load one other drift car (test B), for example "Mazda MX-5 Radbul Drift Easy". If that car works and the F40 fails at step 1, the F40 files are to blame, not the method.
2. Do not use the online modes while the mod is installed.
3. In the game: damage off, one short track, clear weather, no AI cars. Keep the same track for all steps.

## For every step

1. Close the game completely.
2. Double-click `steps.cmd` in this folder and type the number of the step. From step 2 on it asks about packing: answer **N**.
3. It must say "Step … is built". If it says "NOT built", stop and keep the text.
4. Double-click `install.cmd` in `_DriftMod` and type **2** (cars).
5. Start the game. The car is in class "Drift" and is called "Ferrari F40 Widebody Drift". Choose the livery **Team France #40**.
6. Load the track. Look at the car from an **outside** camera, then drive.
7. Write down what you see, and take a screenshot. If it fails, note where: menu, loading, or on the track.

Two things can mislead you:

- **Small pictures of the car in the menu** are ready-made images. They may show the wrong body. Only the 3D car counts.
- **The cockpit view** never shows the kit. It has its own model, and we did not change it.

## Step 1: stock looks

**Good:** the car loads. It looks like the stock F40 LM and steers much further than a stock car.

| You see | It means | Do this |
|---|---|---|
| Not in the car list | the list was not installed | `install.cmd`, type **5** (Status). It must say `0 changed, 0 missing` |
| Loading never ends | one of the car's archives is not found | Close the game with the Task Manager. In the game folder, look for `Pakfiles/Vehicles/drift_f40.bff`, `drift_f40_cockpit.bff` and `drift_f40_livery.bff` |
| Crash, or the car jumps or spins by itself | perhaps one of our physics values | `steps.cmd`, type **5**: the same car with the handling of the stock F40 LM. Install again. If that works, one of our values is wrong. If not, the copied car itself is |

If it still fails, stop here and report it.

## Step 2: the front part

The new front has wide arches. The stock wheels sit too far inside them. That is right for this step.

**Good:** bumper, front arches and side skirts are on the car, in the right place, painted or in carbon. The rest of the car looks stock.

Then check these too:

- Same look of the 3D car in the menu and on the track.
- Move a free or replay camera away: 10, 40 and 70 metres (about 2, 9 and 16 car lengths). The part may get simpler. It may disappear at about 60 metres, but not earlier.

| You see | It means | Do this |
|---|---|---|
| Car looks completely stock | the game does not use our model file, or does not find our part | In the game folder, `vehicles/Ferrari_F40_LM/Drift_F40.vhf.bml` must **not** exist. Then build step 2 again and answer **Y** to packing |
| Car is invisible, wheels too | the game does not accept our model file | step 2 again, packed (**Y**) |
| Crash or endless loading, but step 1 was fine | our model file or our part | step 2 again, packed (**Y**) |
| Spikes, a crumpled lump, or a part far away from the car | the game reads the points of our part in another way than we wrote them | stop and report with a screenshot. Packing does not help |
| Part is there, but white, black or flickering | the material does not fit the part | report which area. Packing probably does not help, because these materials come from the car's own archive |
| Part disappears when the camera moves a few metres away | the distance steps are wrong | report the distance |

- **Packed works, loose does not:** answer **Y** in steps 3 and 4 as well.
- **Both fail:** stop and report both results.

## Step 3: wheels

**Good:** wide gold wheels under the front arches. At the rear they stick out of the stock body, because the wide rear comes in step 4.

Check one by one:

1. Standing still: all four wheels and tyres are there, with brakes inside them, and they touch the road.
2. Steer fully left and right: the front wheels turn and do not cut through the arches.
3. Drive slowly: wheels and tyres spin.
4. Drive fast: the wheels change to a blurred version. They must not vanish or jump sideways.
5. Camera at 5, 10, 15 and 40 metres: the wheels stay visible.

| You see | It means |
|---|---|
| Wheels or tyres missing everywhere | the game does not accept our wheel parts. Step 2 still stands, so the kit could keep stock wheels |
| Wheels missing only from about 12 metres on | the furthest detail step is not used as we think |
| Wheels missing only when fast | the blurred version |
| Tyres look twisted or flat | the bones that deform the tyre |
| Wheels in the stock place, inside the car | the game takes the position from somewhere else |
| Brakes float beside the wheels | the brakes were not moved with them |
| Car floats or sinks | tyre size in the physics |
| Tyre cuts through the arch at full lock | not enough room. Note the side and whether the car was leaning |

Write down what you see. Go on to step 4 only if all wheels are there.

## Step 4: everything

**Good:** front, rear and wheels fit together, and the car drives like in step 3.

- Look for gaps, flickering surfaces and stock parts poking through the kit. Behind the rear wheels the bodywork is cut away on purpose: there the tyre and a black cover show, never the painted body.
- Try our liveries: Drift Red #32, Drift White #73, Drift Black #06, Drift Classic #48, Drift Retro #15, Drift Violet #9. Stripes run on from the body to the kit, and no number or word is cut off. The black car is matt. Steps 1 to 3 still show the stock liveries, step 4 does not. If only the liveries are wrong, the kit is still fine.
- Lift off at high revs in the dark: flames, if there are any, come out of the new exhaust tips. Missing flames are expected, the installer leaves two flame materials out.
- Compare the frame rate from close outside with step 1, on the same spot. Without a frame rate display, note whether it stutters.
- Load the car five times. All five must work.
- Last, with damage switched on: our parts have no dented version. They should stay straight while the stock body dents.

## After step 4: your own brushed gold wheels

The wheels of steps 3 and 4 use a plain gold spot of a stock picture. Our own brushed gold has never been loaded by the game, so it comes last and alone. `test.cmd` offers it at the end of the guided session. By hand it is **6** in `steps.cmd`, or `make.js 4 --gold 1`.

**Good:** warm brushed gold with fine lines, and a polished outer ring. At speed the spokes blur, but the wheels stay gold.

| You see | It means |
|---|---|
| Wheels white, black, patchy or missing | the game does not find our textures this way. Try **7**, the second way |
| Gold, but the light on them looks wrong | the swap of one texture is not allowed. Try **7** |
| The game hangs | go back to step 4. The second way has one more unknown, so do not try it next |
| Both ways fail | go back to step 4 and report it |

The numbers are the ways in `kit/f40/wheel-material/README.md`. If one works, put `"gold": 1` or `"gold": 2` under `"kit"` in `cars/Drift_F40.json`. Then every normal build has it.

## Going back

- **One step back:** `steps.cmd` with the lower number, then `install.cmd`, option 2.
- **Stock game:** `uninstall.cmd` in `_DriftMod`.
- **Normal build again:** `steps.cmd`, step 4. It is the same as running `tools/build-cars.js`.

If only the packed version works, the normal build must be packed too. In `cars/Drift_F40.json` add the middle line below. Every normal build is packed from then on.

```
  "kit": {
    "packed": true,
    "parts": "kit/f40/parts.json",
```

If the game hangs or crashes, follow "After a crash" in `docs/testing.md` before you start it again.

## Notes

- `steps.cmd` writes only `build/cars` and `build/lists`. It does not touch the game. The other drift cars stay in the build unchanged.
- **Finish with step 4.** Until then the build folder holds a half-finished F40.
- Each step uses the kit as it was last built. After a change to the kit: `node kit/f40/build-kit.js`, then the step again.
- Do not compare telemetry from steps 1 to 3 with later runs. The recorder notes the settings of the finished car, and the wheels sit further in during steps 1 and 2.
