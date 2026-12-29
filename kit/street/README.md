# The Supra and Eclipse

These two cars have their own bodies, glass, lamps, wheels, interiors and paint. They follow Brian's orange Supra and lime green Eclipse in the first *Fast and Furious* film. The artwork is drawn with shapes in `paint.js`. The small lettering, details of the equipment and scale of the graphics are estimates from the photographs.

## Photo references

- **Supra.** The side view shows the silver gladiator, green flames, small sponsor lettering and five broad spokes. The front view shows the four vents in the hood. The rear view shows two groups of four lamps, the black end plates and the twin blades of the wing. [Barrett-Jackson gallery](https://barrettjacksoncdn.azureedge.net/staging/Content/Pages/InventoryDetails/247854.html) [Petersen stunt car](https://petersen.org/pages/petersen-vehicle/toyota-supra-the-fast-the-furious-2001)
- **Supra cabin.** Blue racing seats, extra gauges, a screen on the passenger side and the polished bottles behind the seats. [Toyota interview with Craig Lieberman](https://pressroom.toyota.com/podcast/37-fast-famous-cinemas-most-recognizable-supra/)
- **Eclipse.** The thin lamps, high wing, side graphics, roof scoop, seven spokes and dark hood follow the auction photographs. The rear view shows the red strip and the two round lights in the number plate recess. [Front and cabin](https://paultan.org/2022/01/14/1996-mitsubishi-eclipse-from-2001s-the-fast-and-the-furious-is-going-up-for-auction-rm522k-estimated/) [Rear angle](https://paultan.org/2022/01/14/1996-mitsubishi-eclipse-from-2001s-the-fast-and-the-furious-is-going-up-for-auction-rm522k-estimated/1996-mitsubishi-eclipse-the-fast-and-the-furious-mecum-auctions-4/)
- **Eclipse cabin.** The green cage, blue bottles and floor follow the cars shown in the film. The light strips under the sills come on with the headlights. [Museum car](https://www.starcarstn.com/cars/mitsubishi-eclipse/)

## Drift setup

Both use the Ferrari 288 GTO chassis, collision hull, steering position and five-speed gearbox. The bodies have their own wheels and axle positions. Both are rear drive with a locked rear axle. The Eclipse uses a rear-drive setup for drifting. Its engine comes from the Lancer Evo IX. The Supra uses the turbo six from the BMW 1M. The sounds come from cars with the right kind of engine: the Eclipse has those of the Evo IX, the Supra those of the Skyline R34, also a Japanese straight six with two turbos. The gauges are fixed props. The game turns the steering wheel. No opening parts or damage model.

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
| `paint.js`, `gladiator.js` | The paint sheet with all lettering |

The [DeLorean builder](../delorean/build-body.js) writes the three levels, the distant car and the separate cockpit for each model.

```
node --no-warnings --experimental-ffi kit/street/build.js
node --no-warnings --experimental-ffi kit/street/build.js --view menu
node --no-warnings --experimental-ffi tools/build-cars.js
node --no-warnings --experimental-ffi tools/menu-assets.js cars
node --no-warnings --experimental-ffi tools/menu-assets.js check
```

Use `--mesh-only` to reuse the pictures, or give `supra` or `eclipse` to build one. For studio pictures use `--view front,rear,side,nose,deck,cabin,wheel`. The pictures go to `build/street/supra` and `build/street/eclipse`. Use `--quick` for a fast check and `--detail mid` or `--detail far` to look at the other levels. The builder leaves out a car until its kit exists.

`compare.js` puts a studio picture next to the photo of the film car. For the side view it also draws the outlines of the photo over ours, scaled by the wheel hubs. The photos are not in git: save them in `build/street/ref/supra` and `build/street/ref/eclipse`, with the names from the table in `compare.js`.

```
node --no-warnings kit/street/compare.js supra side,face,back --quick
```
