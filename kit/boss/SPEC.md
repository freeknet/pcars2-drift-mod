# Boss 427: a green widebody 1970 Mustang

The owner sent a photo and said "Make this". The car in it is a 1970 Ford Mustang fastback with a hand-made steel widebody. This page is the build sheet for everybody who draws a part. The photo wins over this page, and this page wins over memory.

Pictures to look at (never in git): `build/boss-ref/`. `photo.jpg` is the owner's photo, front right. The others show the same car: `front.jpg`, `front34.png` and `angle-left.jpg` (front left), `rear34.png` and `rear-road.jpg` (rear left), `wheel.jpg`, `fender.jpg`, `exhaust.jpg`, `badge.jpg`, `cabin.jpg`, `hub.jpg`.

Id `Drift_Boss427`, donor `Ford_Mustang_Fastback66`, kit name `boss`, prefix `drift_boss427_`.

## Axes and fixed numbers

Metres. x left is plus, y up, z backwards, so the nose is at negative z. Ground is y 0. z 0 is halfway between the axles.

| What | Number |
|---|---|
| Axles | z -1.379 and 1.379 (the donor's, 2.758 m; the real car has 2.743) |
| Front wheel | hub y 0.323, tyre radius 0.323, tyre 0.315 wide, rim 18 x 11 in (radius to the bead seat 0.2286) |
| Rear wheel | hub y 0.345, tyre radius 0.345, tyre 0.345 wide, rim 19 x 12.5 in (0.2413) |
| Hub x | about 0.80 in front, 0.81 behind. The shape lead settles it from the photo; it then stands in `cars/Drift_Boss427.json` |
| Length | front bumper z about -2.325, rear bumper z about 2.435 |
| Width | stock body 1.82. Over the arches about 2.02 to 2.10, tyre face level with the arch lip |
| Roof | highest y 1.292, measured on the photos. The game's driver wears a helmet: do not go lower than 1.235 between z 0.1 and 0.6 |
| Windscreen | foot in the middle z -0.60, y 0.885; foot at the pillar x 0.66, z -0.42, y 0.87; top z -0.03 to 0.05, y 1.20 |
| Belt line | y about 0.865 along the door |
| Door | from z -0.62 to z 0.62 |
| Rear glass | from z 1.02, y 1.15 down to z 1.78, y 0.94 |
| Sill, lowest edge | y about 0.21, measured on the photos |
| Steering wheel | centre x 0.3698, y 0.8304, z -0.1075, leaning 20 degrees (the donor's; the driver's hands are there) |

## What the car looks like

**Paint.** Solid olive green, clean and glossy, no metal flake. In sun about sRGB 118, 150, 70; in shade 75, 95, 40.

**Nose.** Grille opening the full width between two thin green edges, set back, with about nine thin black horizontal bars, few uprights, and the radiator and hoses dimly behind it. The upright badge in the middle: silver frame, red-white-blue bars, running horse across it. One round lamp at each end of the grille, about 0.18 m wide, in a black bowl with a thin bright ring, modern clear lens with inner LED shapes. Outside each lamp two short horizontal slots one above the other with black honeycomb. The nose leans forward at the top, the leading edge of the bonnet is a sharp brow, lowest at the sides. The small pony-size badge on the bumper middle.

**Bumper and chin.** Slim chrome bumper, wraps round the corners, ends at the arch. Under it a dark slot across the middle, then a deep green valance that sweeps down and forward to a wide, thin chin edge close to the road (y about 0.10), corners rounded like a shovel. Four thin rods with ball ends: one upright pair near the corners, one slanted pair nearer the middle, from the slot down to the chin. Amber round lamp in an oval recess on each side below the bumper (red-orange in some pictures, amber in the owner's: take amber). Red tow ring on the car's left of the middle, small red arrow under it. Small round red-orange marker lamp on the front fender ahead of the arch.

**Bonnet.** Black gloss carbon, only the middle panel: it leaves green edges at both sides and a green brow in front. Raised scoop in the middle, open to the front, wide and low, about 0.62 m wide at the mouth and 0.09 high, fading out to the windscreen, with a flat ram shape beside it. A red stripe about 0.16 m wide on the car's left, from the windscreen to the front edge, with a red handwritten word "Ruffian" across its front end. Two round flush hood locks. Black cowl grille, two wipers.

**Sides.** The stock shape: a straight crease from the front fender through the door just under the belt, the door skin nearly upright below it, tucked in at the sill. Front arch: a big smooth hump, higher than the fender line, sharp edge where it leaves the fender in front (a crisp line from the marker lamp upward), round and full over the wheel, blending backward into the door line. A black vent opening with two bright fins sits in the rear edge of the front arch behind the wheel. Rear arch: starts at the door edge, rises over the wheel to about y 0.86, broad and round, widest point of the car. Both arches keep a constant rolled lip round the wheel.
Black side scoop, triangular with two fins, high behind the door, just under the quarter window.
Black C-shaped stripe on the fender and door: a band along the crease from the arch to the rear of the door, down at the front end around the letters, and a second band low along the door. Thin black pinline beside both bands. Letters "BOSS" in black with "427" in red below it, on the fender at the front end of the stripe, between arch and door. Small red arrow on the sill ahead of the rear wheel, pointing to the jack place.
Slim black door handle. Small black mirrors on thin stalks. Chrome only at bumpers and a thin line round the side glass.

**Exhaust.** Two round polished pipes side by side under the sill on **each** side, tips about 0.10 m wide, cut slantwise, pointing back and a little out, tips at z 0.31 and 0.44, y about 0.18, ahead of the rear wheel.

**Glass.** Flush windscreen, six bright clips along its top edge, pillar bars with round holes inside behind it (a perforated strip along each pillar, cream). Door glass, small quarter glass behind it that ends in a point. Flat, long rear glass with two bright straps from top to bottom.

**Tail.** Boot lid nearly flat, then a black three-piece spoiler across the full width, 0.10 m high, slightly curved blade with small tabs and screws, the outer pieces on the fenders. Two bright struts to it near the rear glass. Upright rear panel in green, a little hollow. Three upright red lamps on each side in a black frame with rounded corners. Round black cap in the middle with a small red horse, a round lock above it. Slim chrome bumper that wraps round. Under it a green valance, round clear reversing lamp on each side, a red tow ring on the car's right, number plate in the middle, a thin bright bar under it. Plate: black with yellow letters **BOSS 427**. Do not copy the real number.
The black stripe also shows on the rear corner behind the wheel.

**Wheels.** Deep: a flat dark gunmetal mesh centre (ten Y-shaped spokes, each splitting into two, so twenty legs meet the ring), ring of small bolts, wide stepped gloss black outer lip. The centre lies about 0.06 m behind the outer edge in front and 0.09 behind. Five open bolts, bright cap with an S-shaped mark. Red brake calipers, drilled discs. Tyres: wide semi-slicks, thin white raised lettering **TOYO** at the top and **PROXES** at the bottom, slanted block tread.

**Cabin.** Black dashboard with a hood, brown stitching, thin wood-coloured strip. In front of the driver two large round gauges and four small ones, black faces, white figures, red glowing rings. Three-spoke steering wheel: wooden rim with rivets, bright spokes with holes, black hub with the horse. Two black bucket seats with harness, cream roll cage with a bar beside each seat, wrapped in carbon at the elbow, cream floor and tunnel, black carpets, switch box with coloured buttons on the tunnel, pistol-grip gear lever, two round vents in the middle, plain dark door panels with a red pull strap, metal pedals.

## Rules

- Same way of working as `kit/film` and `kit/street`: read `kit/film/README.md`, `kit/film/body.js` and the file there that matches yours. Reuse the shared helpers in `kit/delorean/textures/shapes.js` and `sheet.js`; do not edit files outside `kit/boss` unless your task says so.
- Every module draws three levels with the same piece names: near, mid, far. Whole car at most 640,000 / 240,000 / 70,000 triangles. Your share stands in your task.
- Real parts, not painted ones: thickness at every edge, gaps between panels, bolts, seals. No holes, no triangle turned the wrong way, no two faces in the same place. Where a surface turns, use small triangles, or the sun draws saw teeth on it.
- Everything seen from the driver's seat needs a real back side. Left and right mirror each other, except lettering, stripe, tow rings and cabin.
- Our renderer also draws back faces. Do not trust a picture alone: check the winding with numbers.
- Plain, simple English in comments, which give the reason and not the step. No paths or names from this PC in files.
- Do not start the game, do not install, do not commit. Do not delete files you did not make.
