# Changing a car during the test session

You say what is wrong, the tool makes one small change and tells you why. Nothing here has been tried in the game yet: the directions come from the car files, a simple drift model and general car knowledge.

Open PowerShell in the `_DriftMod` folder. A part of the car's name is enough: `mx5`, `gt86`, `r34`, `bmw`, `escort`, `mustang`, `f40`.

## One round

1. **Say it:** `node tools/tune.js r34 "spins on entry"`
2. **Build it:** `node tools/tune.js r34 build` (a few seconds, only this car)
3. **Install it:** close the game, run `install.cmd` with the same choice as last time, start the game.
4. **Drive** the same corners in the same way.
5. Better? Keep it. Not better? `node tools/tune.js r34 undo`, then build and install again.

Make one change per round. With two at once you will not know which one helped.

**Faster:** try springs, anti-roll bars, camber, toe, caster, tyre pressure and steering ratio in the garage menu first. That needs no restart. When you like a value, make it permanent, for example `node tools/tune.js r34 set front-bar 85`. For these tests, start from the car's own garage setup. A setup you saved yourself can hide the change.

## What to say

| You feel | Type | First change | If that is used up |
|---|---|---|---|
| Spins when you throw it in | `"spins on entry"` | stiffer front bar | softer handbrake |
| Spins when you press the throttle | `"spins on throttle"` | less power | straighter rear tyres |
| Snaps when you lift | `"too snappy on lift-off"` | less engine braking | more yaw inertia |
| The slide dies | `"won't hold angle"` | more power | shorter gears |
| Goes straight again too soon | `"straightens too fast"` | less rear toe-in | more power |
| Whips back the other way | `"hard to catch"` | quicker steering | more yaw inertia |
| Swings round too fast | `"swings too fast"` | more yaw inertia | softer rear bar |
| Slow from left to right | `"transitions too slow"` | less yaw inertia | quicker steering |
| Full countersteer, still spins | `"runs out of steering"` | more steering lock | less power |
| Nose pushes wide | `"understeers"` | softer front bar | more front camber |
| Rear will not let go | `"won't break loose"` | stiffer rear bar | more power |
| Rear wheels do not lock, or lock too hard | `"handbrake too weak"`, `"handbrake too strong"` | handbrake force | |
| Engine screams, no more speed | `"hits the limiter"` | longer gears | |
| Engine has no pull | `"bogs down"` | shorter gears | more power |
| Power comes late | `"turbo lag"` | lighter turbo | shorter gears |

Yaw inertia is how lazily the car starts and stops turning. More of it gives you more time.

Own words work too if they are close. `node tools/tune.js` alone lists everything it knows. Say the same thing again and it takes another small step.

## Changing one value yourself

| Type | Result |
|---|---|
| `node tools/tune.js f40 show` | All values with units, what more of each does, speed and push in each gear |
| `node tools/tune.js f40 more power` | One small step up. `less power` goes down |
| `node tools/tune.js f40 set power 650` | Exactly this value |
| `node tools/tune.js f40 history` | What you changed, and when |
| `node tools/tune.js f40 undo` | One step back. Repeat it to go back to the start |

Add `--build` to a change to build it at once.

## Good to know

- The tool stops at the limits of the stock cars, more or less, so you cannot make a car that is far out. The F40 stops at 57 degrees of lock because of its body kit.
- **Push** near 1.0 means that full throttle can just keep the rear wheels spinning in that gear. Drift in the gear that shows 1.0 to 1.5.
- "Not proven" next to a value means that the game may ignore it.
- More power also raises the clutch limit when needed, so the clutch does not slip.
- The Escort and the 1966 Mustang have a solid rear axle, so they have no rear toe or camber. The tool then takes the next change.
- The power in the game's menu is rough. `show` gives the better figure.
- Your changes are in `cars/<car>.json`, the history in `cars/history/`.
- To measure instead of guess, record before and after with the telemetry tool: `docs/testing.md`, Test C.
