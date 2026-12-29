# Tidebreaker and Static

Two street cars with bodies, glass, lamps, wheels, cabins and paint of our own. The base shapes are a mid-nineties Toyota Supra and a Mitsubishi Eclipse. Everything bolted, printed or painted on them is our own design.

| | Tidebreaker (Supra) | Static (Eclipse) |
|---|---|---|
| Character | Sharp and technical, a time-attack car | Round body with hard electronic details |
| Colours | Petrol blue, copper, bone white, abyss blue | Dark plum, mint, pale pink |
| Shape that comes back everywhere | A slanted blade that climbs slowly and falls steeply, like a breaking wave | Short horizontal bars in rows, like an equalizer |
| Other materials | Carbon, copper-coloured metal, black | Graphite, satin black, mint light |

Rules for new parts: work from this table, not from photos of other people's cars. No names or logos of real companies. Words that may stand on the cars: TIDEBREAKER, TIDE, EBB TIDE, STATIC, SIGNAL, DRIFT YARD, SEVEN SWINGS.

## Drift setup

Both use the Ferrari 288 GTO chassis, collision hull, steering position and five-speed gearbox. The bodies have their own wheels and axle positions. Both are rear drive with a locked rear axle. The Eclipse uses a rear-drive setup for drifting. Its engine comes from the Lancer Evo IX. The Supra uses the turbo six from the BMW 1M. The engine sounds are our own, see [sound.md](../../docs/sound.md). The gauges are fixed props. The game turns the steering wheel. No opening parts or damage model.

| Car | Wheelbase | Rims | Mass | Power | Steering lock | Push in second and third |
|---|---:|---:|---:|---:|---:|---:|
| Supra | 2.55 m | 19 in | 1,510 kg | 540 hp | 52° | 1.44 / 1.03 |
| Eclipse | 2.51 m | 18 in | 1,290 kg | 342 hp | 50° | 1.44 / 1.03 |

[tested] Power and push are calculated from the physics files. The steering check gave a gain of 1.31 at full lock for each car. Both models passed mesh read-back and the full build. The studio pictures show the cars outside the game. The first live checks are still open. Look at the windows and dash from the driver's seat, the lights at night and the front tyres at full lock. Check how the wheels look at speed and how the rear axle breaks loose on Drift Yard.

## Build

The two specs are in `cars/`. The wheel centres and tyre sizes come straight from them.

| File | What it draws |
|---|---|
| `body.js` | The lines of both bodies, and the helpers that all other files measure from |
| `shell.js`, `cabin.js` | Side panels, arches, skirts, bonnet. Roof, glass, mirrors |
| `supra/`, `eclipse/` | What each car has for itself: `front.js`, `rear.js` with the wing, `interior.js`, and `decals.js` for the small prints in the cabin |
| `wheels.js` | Rims, discs and rubber |
| `designs.js` | The side artwork of both cars, in metres on the car, and their colours |
| `paint.js` | The paint sheet: artwork, letters, plates, how matt or shiny each part is |

The [DeLorean builder](../delorean/build-body.js) writes the three levels, the distant car and the separate cockpit for each model. For these two cars it also bakes the shade of the sky into the meshes ([shade.js](../shade.js)), which takes about 45 seconds per car.

```
node --no-warnings --experimental-ffi kit/street/build.js
node --no-warnings --experimental-ffi kit/street/build.js --view menu
node --no-warnings --experimental-ffi tools/build-cars.js
node --no-warnings --experimental-ffi tools/menu-assets.js cars
node --no-warnings --experimental-ffi tools/menu-assets.js check
```

Use `--mesh-only` to reuse the pictures, or give `supra` or `eclipse` to build one. For studio pictures use `--view front,rear,side,nose,deck,cabin,wheel`. The pictures go to `build/street/supra` and `build/street/eclipse`. Use `--quick` for a fast check and `--detail mid` or `--detail far` to look at the other levels. The builder leaves out a car until its kit exists.
