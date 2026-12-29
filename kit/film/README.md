# The orange Supra and the green Eclipse

The two street cars Codex built first, a Toyota Supra in orange and a Mitsubishi Eclipse in green. On 28 December their bodies, cabins and paint were rebuilt, and then replaced by [Tidebreaker and Static](../street/README.md). On 29 December the owner asked for them back. They are now cars of their own, next to the other two.

| | Drift_Orange | Drift_Green |
|---|---|---|
| Base | Toyota Supra RZ | Mitsubishi Eclipse GS |
| Paint | Orange, a silver figure and green flames on the sides | Green, blue tears on the sides, dark bonnet |
| Wheels | Five wide spokes, 19 in | Seven spokes, 18 in |
| Outside | Round fog lamps, five bonnet vents, tall double wing | Deep front bumper, roof scoop, tall wing |
| Cabin | Blue bucket seats, gauges on the pillar and on the passenger's side, a screen, polished bottles | Green cage, white seats, checker plate floor, light strips |
| Handling, engine, sound | as `Drift_Supra`: 540 hp, 1,510 kg | as `Drift_Eclipse`: 342 hp, 1,290 kg |

Handling and sound come from the same numbers as those of the sister cars. When you tune one, copy the change to the other: `cars/Drift_Supra.json` to `cars/Drift_Orange.json`, `cars/Drift_Eclipse.json` to `cars/Drift_Green.json`. Only names, kit, sound bank and `eventNames` differ. Two cars must never share `eventNames`, or one of them is silent ([sound.md](../../docs/sound.md)).

The paint artwork is finished and stays as it is. Work goes into the parts around it.

## Build

```
node --no-warnings kit/film/build.js orange green
node --no-warnings kit/film/build.js orange --view front,rear,cabin --quick --out <folder>
node --no-warnings kit/film/build.js orange green --view menu
node --no-warnings --experimental-ffi tools/build-cars.js
```

`--mesh-only` keeps the finished pictures. The meshes go to `build/kit/orange` and `build/kit/green`, the paint sheets to `build/film-cars/`.

| File | What it draws |
|---|---|
| `body.js` | The lines of both bodies |
| `shell.js`, `cabin.js` | Side panels, arches, skirts, bonnet. Roof, glass, mirrors |
| `supra/`, `eclipse/` | What each car has for itself: `front.js`, `rear.js` with the wing, `interior.js`, and `decals.js` for the small prints in the cabin |
| `wheels.js` | Rims, brakes and rubber |
| `gladiator.js`, `paint.js` | The artwork and the paint sheet |
