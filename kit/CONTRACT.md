# Kit part contract
Units metres. x left(+)/right(-), y up, z backwards (nose at negative z). These axes are left-handed, so "clockwise" is ambiguous: order indices so that cross(b-a, c-a), computed as plain numbers, points along the outward normal. tools/mesh.js converts to the winding the game wants.
A part module `kit/f40/parts/<name>.js` exports `build({ stance, detail })` and returns an array of parts:
{ name: 'FLARE_LR', parent: 'body' | 'wheel_LF' | 'wheel_RF' | 'wheel_LR' | 'wheel_RR',
  material: 'paint' | 'carbon' | 'plastic' | 'metal' | 'rim' | 'tyre' | 'tread' | 'glow',
  positions: [x,y,z,...], normals: [x,y,z,...], uvs: [u,v,...], indices: [a,b,c,...] }
- parent 'body': positions in car space. Wheel parents: positions relative to the wheel centre, spin axis = x.
- detail: 'near' or 'far'. One material per part. At most 65535 vertices per part. Split vertices at hard edges so normals are right.
- `stance` is kit/f40/stance.json: { front:{centreX,y,z,width,radius,rimRadius}, rear:{...}, maxSteerDeg, bump, droop }.
The RX-7 (`kit/rx7`) uses the same format. Its parts may also carry `slot` (which stock mesh they replace) and `lamp` (which light of the car lights them), see docs/own-body.md.
`tools/render.js` draws contract parts to PNG: render(parts, { eye, target, width, height, fov, file, colours, wireHull }).

# Lead's notes for assembly (added 18:58, read before final styling)
- The stand-in body hides real details. Look at build/menu/preview/VehicleImages_Drift_F40__Drift_F40_livery_51.png (the game's own menu picture of this car). The real F40 LM ALREADY has a tall rear wing with end plates, and a front splitter, as part of its body mesh. We cannot remove them. The raised block at the tail of the collision hull is that wing (top at y 1.173).
- So the new wing must look deliberate with the stock one still there: for example a clear upper element of a two-tier wing, mounts that read as rising past or from the stock end plates, end plates that visually join both tiers. Mounts must not pass through the stock wing blade if that can be avoided.
- The new splitter and bumper lip must cover or sit clearly in front of the stock splitter, not fight it at the same height.
- The stock tail panel, tail lights and headlights must stay visible.

# Owner's wheel choice (added 20:05, overrides "keep the champagne split-spoke wheels")
- The owner picked a wheel style from a photo: three-piece centre-lock motorsport mesh. **Twelve** arms from the hub, each splitting into two legs (24 legs), a centre ring with 24 small bolts, satin GOLD centre and a deep, stepped, POLISHED lip. The first version had ten arms. Why twelve: kit/f40/wheels-notes.md. No brand names or logos on ours.
- kit/f40/parts/wheels.js is being rewritten for this by a separate wheel builder, who also owns the wheel entries in kit/f40/materials.json. Everybody else, the assembling lead included: do not edit wheels.js; build with whatever it exports (same function names and part slots as before). If it changes after your build, run kit/f40/build-kit.js again.
- Sizes, slots, brake clearance and tyre shape stay as they are.
- 22:10: the new wheels are finished in kit/f40/parts/wheels.js and pass their checks. For the assembling lead: run kit/f40/build-kit.js again (build/kit/f40 still holds the old wheels until then), set COLOURS.rim there to a gold such as [190, 150, 30], give the lip its own light polished colour in the pictures, and correct "champagne" in kit/f40/README.md. Leave wheels.finish on "stock". Our own gold comes in through `"gold": 1` in the car spec instead (kit/f40/wheel-material/README.md).

# Version 3 (22:50): make it crazier, as the owner asked from the start
- v2 is commit b5ee536. Its review: clearly an F40, but only half as wild as asked. v3 raises and swells the fenders so they change the car's outline, and fixes the review's faults. Same slots, same wheels, same sizes in stance.json, headlights and all four tail lights stay visible.
- Two builders work in their own copies: fenders and sills (`flares.js`, `skirts.js`), nose and tail (`front.js`, `rear.js`). The v3 lead brings both into this folder. Until then, leave those four files here alone unless you are fixing a fault found by a v2 check, and note the fix below.
- 22:55, for the v3 lead and checkers: `node kit/f40/sweep/sweep.js` (after build-kit.js, about 10 s) solves the car's real suspension links. The v2 check found a tyre contact with it that check.js misses, so it is a required test from now on: at least 5 mm everywhere. v2 had 7.7 to 8.3 mm. Also: `loft()` in flares.js was corrected (blades were partly inside out); keep that. The staged tests in build/tests/f40-steps now use stock liveries in steps 1 to 3 on purpose (`"liveries": false`).
- 23:55: v3 is in this folder and built. New since the note above: `wing.js` changed too (fins that grow out of the rear fenders replace the end plates; they take the fender's surface from `flares.fender()`, so change the two together), and `flares.js` has four more parts, the black arch covers `FLARE_.._LINER`. They lie on the stock skin and are the one exception in `check.js` and `sweep.js`; the reason and the numbers are in kit/f40/README.md under Clearance. Everything else keeps at least 9.6 mm in the sweep.
- 27 December, 00:30: checked with separate code. Fixed in `flares.js`: `tray()` and `duct()` now draw both sides in both versions, and `slotFloor()` puts a floor under each louvre slot in the near version. `tools/render.js` draws faces from behind too, only darker, so its pictures do not show such holes. Check with back faces left out.

# Version 4 (27 December, 04:00)
- Built from four parts made side by side: `flares.js` with `rear.js`, `skirts.js` with `front.js`, the liveries, the gold wheels. Names, parents, slots, wheels and `stance.json` are as in v3. Three things to know before changing a shape: (1) rear fender, bumper and ducktail are one surface at z 1.975, so change `flares.js` and `rear.js` together; (2) `FLARE_LR_LINER` and its twin now also hold the black cover behind the open rear corner, and `REAR_DIFFUSER` the carbon lip under the bumper; (3) `skirts.js` starts the sill on the front fender's flank and reads that surface from `flares.js`. Our own gold no longer waits for `wheels.finish`: it is `"gold": 1` or `2` under `"kit"` in `cars/Drift_F40.json`, or `--gold` on the builder. Way 1 works in the game and is set in the F40's spec since 27 December.
