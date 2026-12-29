# DeLorean DMC-12 Time Machine

The car in the Drift class is the 1955 drive-in version from *Back to the Future Part III*. The livery is **1955 Drive-In**. The model has a raised body, steel wheels with whitewalls and the box of electronics on the hood. Mr. Fusion stands upright on a tapered mount.

## Photo references

- **Body and stance.** The screen-used desert car gives the height of the whitewalls, the hubcap size, the wiring over the arches and the placement of the rear housings. [On-set and restored car photos](https://www.88mphtimemachine.com/screen-used-bttf-iii-delorean)
- **Hood.** The front view shows the box, insulators, guard, two sets of straps and the leads running back to the windscreen. [4,272 × 2,848 photo](https://commons.wikimedia.org/wiki/File:Back_To_the_Future_Part_III_DeLorean_-_5959689611.jpg) [Original hood box](https://entertainment.ha.com/itm/movie-tv-memorabilia/screen-used-iconic-delorean-crash-car-and-hood-mounted-time-travel-component-box-from-back-to-the-future-part-iii/a/997059-1623.s)
- **Rear deck.** The ribbed base, red latch, hose sockets and curved cup follow the close-up. [Mr. Fusion](https://commons.wikimedia.org/wiki/File:TeamTimeCar.com-BTTF_DeLorean_Time_Machine-OtoGodfrey.com-JMortonPhoto.com-03.jpg)
- **Dashboard.** The time boxes step forward below the radio. The left side carries the speed display, the right side the two meters, the chamber gauge and the switch bank. [4,032 × 3,024 dashboard photo](https://commons.wikimedia.org/wiki/File:Back_to_the_Future_Time_Machine_Dashboard.jpg)
- **Behind the seats.** The capacitor has three branches, a thick gasket and warning strips. The shelves carry the relay box, power cables and light panels. [Rear cabin](https://commons.wikimedia.org/wiki/File:TeamTimeCar.com-BTTF_DeLorean_Time_Machine-OtoGodfrey.com-JMortonPhoto.com-06.jpg)

The road car measurements are in [REFERENCE.md](REFERENCE.md). The photos guide the shapes and placement of the props. The added hardware sizes, hidden connections and small labels are estimates. All the meshes and artwork are drawn by the kit.

## Parts in the game

| File | What it builds |
|---|---|
| `parts/body.js` and `parts/glass.js` | Body panels, brushed steel, openings, window trim and rear equipment wells |
| `parts/lights.js` and `parts/trim.js` | Lamps, grille, badges, mirrors, door hardware, wipers, exhausts and barcode plate |
| `parts/wheels.js` | Steel rims, caps, tyre walls, treads, rotating discs and blurred rims |
| `parts/interior.js` | Dash, seats, tunnel, gear lever, steering wheel, door panels, belts and mirror |
| `parts/timekit.js` | Bumper guard, wiring, hood unit, roof bridge, deck, reactor, vents, instruments, console, overhead switches, roll cage and flux capacitor |
| `textures/prop-art.js` | Wood grain, lettering, labels, instrument faces, LED segments, vent holes and barcode |
| `textures/make-textures.js` | Parts, wheel and tyre sheets, with separate colour, shine and lamp maps |
| `build-body.js` | Meshes for each distance and the separate cockpit model |

The game uses the Ferrari 288 GTO for its chassis, sound and steering position. The DeLorean has its own cabin in the cockpit view. The steering wheel uses the game's steering node. The gear lever, needles, digital speed readout and time circuits are fixed props. The destination shows 2 September 1885 at 8 am. The other rows show 16 November 1955 at 10 am and 12 November 1955 at 9.44 pm. The lamps on the props use the headlight circuit.

The wheel centres sit 60 mm below the road car's centres in model space. The studio lifts the car by the same amount to put the tyres on the ground. The cockpit uses the driver's eye and the steering position from the donor. The builder splits the large panels and the cabin into meshes of at most 65,535 vertices.

## Time travel at 88 mph

Lightning, a flash, sparks and two tracks of fire when the car passes 88 mph. It is a ReShade effect, started with the desktop icon "PCARS2 Drift": [own page](fx/README.md). It does not change the car's position or speed. The light strips on the car itself use the game's headlights.

## Build and check

Use these commands from the mod folder. The steel sheet needs a fresh build when the body shape or paint changes.

```
node --no-warnings --experimental-ffi kit/delorean/shape/check.js
node --no-warnings --experimental-ffi kit/delorean/paint/make.js
node --no-warnings --experimental-ffi kit/delorean/textures/make-textures.js
node --no-warnings --experimental-ffi kit/delorean/build-body.js
node --no-warnings --experimental-ffi kit/delorean/studio.js --view menu --menu --size 1200x750 --out cars/Drift_DeLorean --ss 2
node --no-warnings --experimental-ffi tools/rebuild.js delorean
node --no-warnings --experimental-ffi tools/menu-assets.js cars
node --no-warnings --experimental-ffi tools/menu-assets.js check
```

To inspect the car, use the studio with the lights on.

```
node --no-warnings --experimental-ffi kit/delorean/studio.js --view drivein,desert,front,bonnet,machinery,reactor,deckRight,driver,dash,cabinDetail,bulkhead,overhead --size 1600x900 --out build/replica/part-iii --ss 2 --lit
```

Add `--quick` for a faster preview. Use `--detail mid` or `--detail far` for the other levels. The studio draws the kit before packing. The game decides which mesh is visible and how its lighting looks. See [mesh format](../CONTRACT.md) and [installing a body](../../docs/own-body.md).
