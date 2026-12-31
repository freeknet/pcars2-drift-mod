'use strict';
const S = require('../delorean/textures/shapes');
const { spot } = require('../delorean/textures/sheet');
const { move, turn, chain, range, lerp, lathe, loft, box, tube, curve, TAU } = S;
const pick = (detail, near, mid, far) => ({ near, mid, far })[detail];

module.exports = truck => ({
  build({ stance, detail = 'near' }) {
    const d = truck.dims, f = d.front, r = d.rear, F = stance.front, R = stance.rear;
    const near = detail === 'near', far = detail === 'far', n = pick(detail, 16, 10, 6);
    // Keep each assembly under one name when its fasteners disappear at distance.
    const assemblies = new Map();
    let assembly = 'FRAME';
    function put(tone, shape, both = false, crease = 34) {
      if (Array.isArray(shape)) shape = new S.Shape().add(shape);
      if (both) shape.add(shape.map(S.mirror));
      const part = S.part(assembly, 'metal', shape, { uv: spot(tone), crease });
      const base = assemblies.get(assembly);
      if (!base) {
        assemblies.set(assembly, part);
        return;
      }
      const offset = base.positions.length / 3;
      for (const key of ['positions', 'normals', 'uvs']) base[key].push(...part[key]);
      for (const index of part.indices) base.indices.push(index + offset);
    }
    const block = (x, y, z, w, h, length, bevel = 0) =>
      box(w, h, length, { place: move(x, y, z), bevel: far ? 0 : bevel });
    const rod = (a, b, radius, seg = n) => tube([a, b], radius, { seg });
    const pipe = (path, radius, seg = n) => tube(curve(path, pick(detail, 4, 2, 1)), radius, { seg });
    const bolt = (x, y, z, direction = [1, 0, 0], radius = .013) =>
      rod([x, y, z], S.add([x, y, z], S.mul(direction, .014)), radius, 6);
    const upright = (x, z, profile, seg = n) => lathe(profile, seg, {
      place: chain(turn('z', 90), move(x, 0, z))
    });
    const along = (z, y, profile, seg = n) => lathe(profile, seg, {
      place: chain(turn('y', -90), move(0, y, z))
    });

    // The kick keeps the rails above the axle even at the top of its travel.
    const stations = [
      [d.nose + .15, .57, .32], [f - .45, .64, .32], [f - .22, .825, .32],
      [f + .21, .825, .32], [f + .57, .46, .32], [f + .83, .425, .38],
      [r - .75, .425, .40], [r - .48, .52, .40], [r - .22, .815, .40],
      [r + .26, .815, .40], [r + .55, .615, .40], [d.tail, .595, .40]
    ];
    const rail = stations.map(([z, y, x]) => {
      const section = far ? [[-.047, -.083], [.047, -.083], [.047, .083], [-.047, .083]] :
        S.roundRect(.094, .166, .012, 1);
      return section.map(([a, b]) => [x + a, y + b, z]);
    });
    put('iron', loft(rail), true);
    const cross = [0, 1, 5, 6, 10, 11].map(i => {
      const [z, y, x] = stations[i];
      return block(0, y, z, 2 * x, .084, .09, .008);
    });
    put('dark', cross);
    assembly = 'FLOOR';
    const floorStart = f + .62, floorEnd = d.cabRear;
    put('underbody', block(0, d.floor - .037, (floorStart + floorEnd) / 2,
      1.82, .018, floorEnd - floorStart));
    const notch = R.centreX - R.width / 2 - .041;
    const halfBed = [[.925, d.bedFront], [.925, r - .535], [notch, r - .535],
      [notch, r + .535], [.925, r + .535], [.925, d.tail]];
    const bed = [...halfBed, ...halfBed.slice().reverse().map(([x, z]) => [-x, z])];
    put('underbody', S.plate(bed, .025, {
      place: ([x, z, y]) => [x, d.bedFloor - .047 + y, z]
    }));
    if (!far) {
      assembly = 'FRAME';
      put('steel', stations.slice(1, -1).map(([z, y, x]) =>
        block(x + .05, y, z, .012, .142, .142, .005)), true);
      put('alu', stations.slice(1, -1).flatMap(([z, y, x]) =>
        [-1, 1].map(k => bolt(x + .054, y + k * .045, z))), true);
      assembly = 'FLOOR';
      put('iron', range(7, i => block(0, d.floor - .065,
        lerp(floorStart + .08, floorEnd - .08, i / 6), 1.74, .043, .051)), false);
    }

    function liner(w, rear) {
      assembly = rear ? 'REAR_LINER' : 'FRONT_LINER';
      const z = w.z, y = w.y, radius = rear ? .523 : .522;
      const inner = rear ? w.centreX - w.width / 2 - .033 : .389;
      const count = pick(detail, 48, 24, 16);
      const section = a => {
        // The shoulder swings higher than the crown when the wheel turns.
        const rise = rear ? 0 : .035 * (1 - S.smooth(.5, 1.05, Math.abs(a)));
        const top = y + radius * Math.cos(a), along = z + radius * Math.sin(a);
        const edge = rear && d.dual ? 1.222 : truck.side(top, along) - .014;
        // The outer return tucks behind the painted arch while the inner
        // roof gains the extra room needed at full lock.
        const trim = rear ? -.008 : -.005 + .01 * Math.sin(a) ** 2;
        const row = [[inner, -.12], [inner, rise + .011], [edge - .049, rise + .011],
          [edge, trim + .011], [edge, trim], [edge - .049, rise],
          [inner + .011, rise], [inner + .011, -.12]];
        return row.map(([x, offset]) => [x, y + (radius + offset) * Math.cos(a), z + (radius + offset) * Math.sin(a)]);
      };
      const angles = range(count + 1, i => lerp(-1.84, 1.84, i / count));
      const lip = loft(angles.map(section));
      const panel = (x, a) => [x, y + (radius - .115) * Math.cos(a), z + (radius - .115) * Math.sin(a)];
      const guard = S.plate([...angles.map(a => panel(inner, a).slice(1)),
        [y - .16, z + .4], [y - .16, z - .4]], .009, {
        place: ([yy, zz, x]) => [inner + x, yy, zz]
      });
      put('black', [lip, guard], true);
      if (near) {
        const ribs = [.16, .43, .72].map(t => tube(angles.map(a => {
          const [left, right] = [section(a)[1], section(a)[2]];
          return S.mix(left, right, t);
        }), .007, { seg: 6 }));
        put('dark', ribs, true);
      }
    }
    liner(F, false);
    liner(R, true);

    assembly = 'STEPS';
    if (truck.front === 'hd2026') require('./chassis-hd2026').steps(d, detail, put);
    else {
    const start = f + .612, end = r - .596, length = end - start, middle = (start + end) / 2;
    put('glossBlack', block(.952, .363, middle, .229, .07, length, .018), true);
    put('iron', block(1.061, .368, middle, .016, .047, length - .035, .006), true);
    const mounts = range(4, i => lerp(start + .13, end - .13, i / 3));
    put('dark', mounts.map(z => rod([.40, .421, z], [.937, .342, z], .031, 6)), true);
    if (!far) {
      const pads = mounts.map(z => block(.95, .401, z, .181, .012, .32, .005));
      put('rubber', pads, true);
      if (near) put('iron', mounts.flatMap(z => range(14, i =>
        block(.95, .409, z + (i - 6.5) * .021, .154, .006, .009))), true);
    }
    }
    function axle(w, rear) {
      const z = w.z, y = w.y, span = w.centreX - (rear && d.dual ? .268 : .081);
      const prefix = rear ? 'REAR_' : 'FRONT_';
      assembly = prefix + 'AXLE';
      const housing = lathe([[-span, 0], [-span, .063], [-.17, .063], [-.12, .127], [0, .15],
        [.12, .127], [.17, .063], [span, .063], [span, 0]], n, { place: move(0, y, z) });
      put('iron', housing);
      const sign = rear ? 1 : -1;
      const cover = along(z, y, [[.047, .145], [.104, .145], [.115, .134],
        [.156, .098], [.17, .069], [.174, 0]], pick(detail, 36, 18, 10));
      const face = sign > 0 ? cover : cover.map(([x, yy, zz]) => [x, yy, 2 * z - zz]);
      put(rear ? 'alu' : 'dark', face);
      if (!far) {
        const flange = along(z, y, [[.077, .157], [.105, .157], [.112, .146]], n * 2);
        put('steel', rear ? flange : flange.map(([x, yy, zz]) => [x, yy, 2 * z - zz]));
        put('polish', range(12, i => {
          const a = i * TAU / 12;
          return bolt(.146 * Math.cos(a), y + .146 * Math.sin(a), z + sign * .104, [0, 0, sign], .009);
        }));
        put('dark', [.23, span - .065].map(x =>
          lathe([[x - .025, .06], [x - .025, .076], [x + .025, .076], [x + .025, .06]], n, { place: move(0, y, z) })), true);
      }
      if (rear) {
        const fins = range(far ? 5 : 9, i => {
          const x = (i - (far ? 2 : 4)) * (far ? .044 : .022);
          const h = Math.sqrt(.128 ** 2 - x ** 2);
          return block(x, y, z + .146, .01, h * 2, .058);
        });
        put('polish', fins);
        put('iron', bolt(0, y + .052, z + .175, [0, 0, 1], .022));
      }
      assembly = prefix + 'CALIPERS';
      const wheel = w.centreX, offset = rear && d.dual ? -.252 : -.065;
      const pivot = wheel + offset;
      const brakes = [[-.061, .152], [-.047, .14], [.047, .14], [.061, .152],
        [.066, .181], [.054, .209], [.033, .216], [-.033, .216], [-.054, .209], [-.066, .181]];
      const scale = truck.wheels?.style === 'forged17' ? .86 : 1;
      const jaw = S.plate(brakes, .083, { bevel: far ? 0 : .007, steps: near ? 2 : 1,
        place: ([a, b, c]) => [pivot - .043 + c, y + b * scale, z + a] });
      put(truck.wheels?.style === 'forged17' ? 'iron' : 'red', jaw, true);
      if (near) {
        const saddle = block(pivot - .052, y + .098, z, .045, .111, .073, .008);
        put('iron', saddle, true);
        put('alu', [-.019, .019].map(a =>
          bolt(pivot - .034, y + .105, z + a, [1, 0, 0], .008)), true);
      }
      if (!far && scale === 1) {
        const pistons = [-.035, 0, .035].map(a => rod([pivot + .036, y + .174, z + a],
          [pivot + .049, y + .174, z + a], .016));
        put('rimRed', pistons, true);
        if (near) {
          put('red', [-.019, .019].map(a =>
            block(pivot + .044, y + .177, z + a, .011, .057, .005)), true);
          put('steel', [-.035, 0, .035].map(a =>
            bolt(pivot + .046, y + .174, z + a, [1, 0, 0], .005)), true);
          put('iron', block(pivot, y + .216, z, .062, .012, .061, .004), true);
        }
        put('polish', [-.039, .039].map(a =>
          bolt(pivot + .04, y + .193, z + a, [1, 0, 0], .006)), true);
        put('rubber', pipe([[pivot - .036, y + .177, z + .022],
          [pivot - .098, y + .145, z + .045], [pivot - .14, y + .047, z + .04],
          [pivot - .21, y + .048, z]], .006, 6), true, 60);
      }
    }
    axle(F, false);
    axle(R, true);

    assembly = 'STEERING';
    const mount = F.y;
    if (near) {
      put('steel', [.61, .67].map(x =>
        lathe([[x - .029, .024], [x - .027, .032], [x + .024, .032], [x + .027, .024]], 12,
          { place: move(0, mount - .058, f - .106) })), true);
      put('alu', [.34, .36].map((x, i) =>
        bolt(x + .046, i ? .355 : mount - .054, i ? f + .78 : f, [1, 0, 0], .019)), true);
      put('steel', lathe([[.736, .077], [.748, .09], [.776, .09],
        [.792, .071], [.805, .071], [.805, 0]], 24, { place: move(0, mount, f) }), true);
    }
    const arm = (x, y, z, x2, y2, z2, radius) =>
      rod([x, y, z], [x2, y2, z2], radius);
    put('iron', [
      arm(.34, mount - .054, f, .36, .355, f + .78, .038),
      arm(.34, mount + .045, f, .36, .447, f + .69, .028)
    ], true);
    put('steel', arm(-.32, mount + .119, f - .102, .584, mount - .02, f - .104, .019));
    put('dark', arm(-.69, mount - .058, f - .106, .69, mount - .058, f - .106, .022));
    put('iron', block(.714, mount, f, .089, .19, .106, .016), true);
    assembly = 'COILOVERS';
    const springX = .295, bottom = mount + .067, top = 1.105;
    put('iron', [
      upright(springX, f, [[bottom - .018, 0], [bottom - .018, .085], [bottom, .092], [bottom, 0]]),
      upright(springX, f, [[top, 0], [top, .092], [top + .03, .09], [top + .03, 0]])
    ], true);
    const turns = 7, steps = pick(detail, 22, 12, 6);
    const coil = range(steps * turns + 1, i => {
      const a = i / steps * TAU;
      return [springX + .068 * Math.cos(a), lerp(bottom, top, i / (steps * turns)), f + .068 * Math.sin(a)];
    });
    put('red', tube(coil, .010, { seg: pick(detail, 10, 6, 4) }), true, 55);
    put('brass', upright(springX, f, [[bottom, 0], [bottom, .034], [bottom + .23, .034],
      [bottom + .24, .028], [bottom + .24, 0]]), true);
    put('chrome', upright(springX, f, [[bottom + .23, .015], [top, .015]]), true);
    if (!far) {
      put('rimRed', range(3, i => {
        const y = bottom + .035 + i * .014;
        return upright(springX, f, [[y, .034], [y, .044], [y + .009, .044], [y + .009, .034]]);
      }), true);
      put('brass', upright(.32, f - .155, [[.76, 0], [.76, .031], [.94, .031], [.95, 0]]), true);
      put('rubber', pipe([[.32, .94, f - .155], [.32, .99, f - .156],
        [.325, 1.02, f - .094], [.297, 1.04, f - .036]], .009, 8), true);
    }

    if (near) {
      put('iron', block(.282, 1.123, f, .171, .055, .209, .017), true);
      put('alu', upright(springX, f, [[1.149, .022], [1.165, .022], [1.165, 0]], 6), true);
      put('steel', [f - .069, f + .069].map(z =>
        block(.291, .916, z, .076, .419, .018, .005)), true);
    }
    assembly = 'REAR_SUSPENSION';
    const bagX = .47, bagY = R.y + .065;
    const bag = [[bagY, .066], [bagY + .019, .084], [bagY + .048, .09],
      [bagY + .074, .083], [bagY + .082, .068], [bagY + .091, .084], [bagY + .123, .089],
      [bagY + .151, .077], [bagY + .16, .064]];
    put('rubber', upright(bagX, r, far ? [bag[0], bag[2], bag[4], bag[6], bag[8]] : bag), true);
    put('steel', [bagY, bagY + .16].map(y =>
      upright(bagX, r, [[y - .009, 0], [y - .009, .091], [y + .009, .091], [y + .009, 0]])), true);
    const frontJoint = [.45, .335, r - 1.15], rearJoint = [.50, R.y - .087, r];
    put('red', rod(frontJoint, rearJoint, .03), true);
    const bushes = [frontJoint, rearJoint];
    put('iron', bushes.map(([x, y, z]) =>
      rod([x - .047, y, z], [x + .047, y, z], .049)), true);
    put('dark', bushes.map(([x, y, z]) =>
      block(x, y + .058, z, .11, .098, .124, .009)), true);
    if (!far) {
      put('polish', bushes.map(([x, y, z]) => bolt(x + .048, y, z, [1, 0, 0], .024)), true);
      put('brass', [0, 1].map(i => rod(S.mix(frontJoint, rearJoint, .09 + i * .81),
        S.mix(frontJoint, rearJoint, .12 + i * .81), .039, 6)), true);
      put('red', arm(.52, R.y - .044, r + .09, .45, .77, r + .37, .037), true);
      if (near) {
        put('iron', [[.52, R.y - .044, r + .09], [.45, .77, r + .37]].map(([x, y, z]) =>
          rod([x - .044, y, z], [x + .044, y, z], .045)), true);
        put('polish', [[.52, R.y - .044, r + .09], [.45, .77, r + .37]].map(([x, y, z]) =>
          bolt(x + .044, y, z, [1, 0, 0], .016)), true);
        put('rubber', pipe([[bagX, bagY + .17, r], [bagX, bagY + .2, r - .04],
          [.42, .832, r - .15], [.405, .63, r - .45], [.41, .51, r - .72]], .009, 8), true);
      }
    }

    assembly = 'DRIVELINE';
    const bell = f + .55, gearbox = f + 1.36;
    put('alloy', along(bell, .568, [[0, 0], [0, .228], [.09, .221],
      [.236, .151], [.72, .145], [.82, .115], [.94, .082], [.94, 0]], n));
    put('iron', block(0, .388, bell + .47, .282, .098, .54, .018));
    put('steel', block(.073, .52, gearbox + .155, .385, .28, .258, .055));
    put('steel', [
      arm(0, .485, gearbox + .273, 0, .493, r - .201, .052),
      arm(.19, .466, gearbox + .055, 0, F.y - .02, f + .18, .037)
    ]);
    if (!far) {
      put('iron', [gearbox + .28, r - .22].map(z =>
        block(0, .49, z, .146, .126, .119, .021)));
      put('alu', range(6, i => along(bell, .568,
        [[.27 + i * .073, .141], [.27 + i * .073, .157], [.282 + i * .073, .157], [.282 + i * .073, .141]], n)));
    }

    assembly = 'TANK';
    if (truck.front === 'hd2026') require('./chassis-hd2026').tank(d, detail, put);
    else {
    const tankStart = f + 1.58, tankEnd = r - .735, tankZ = (tankStart + tankEnd) / 2;
    put('dark', block(.674, .414, tankZ, .387, .288, tankEnd - tankStart, .05));
    put('steel', [.16, .53, .87].map(t => {
      const z = lerp(tankStart, tankEnd, t);
      return tube([[.465, .541, z], [.465, .31, z], [.514, .258, z],
        [.831, .258, z], [.88, .31, z], [.88, .54, z]], .017, { section: [[-1, -.28], [1, -.28], [1, .28], [-1, .28]] });
    }));
    if (near) {
      put('iron', block(.678, .259, tankZ, .375, .014, tankEnd - tankStart - .085, .005));
      put('alu', [.16, .53, .87].map(t =>
        bolt(.88, .49, lerp(tankStart, tankEnd, t), [1, 0, 0], .013)));
      put('rubber', pipe([[.75, .52, tankStart + .05], [.69, .545, tankStart - .015],
        [.5, .54, tankStart - .055], [.46, .527, tankStart - .235]], .014, 8));
    }
    }
    if (near) {
      assembly = 'DRIVELINE';
      const joints = [gearbox + .276, r - .207];
      put('steel', joints.flatMap(z => [
        rod([-.077, .491, z], [.077, .491, z], .026),
        rod([0, .414, z], [0, .568, z], .026)
      ]));
      put('dark', joints.map(z =>
        rod([0, .491, z - .05], [0, .491, z + .05], .061)));
      put('alu', [-.124, .124].flatMap(x => range(8, i =>
        bolt(x, .347, bell + .245 + i * .064, [0, -1, 0], .009))));
      put('steel', range(5, i =>
        block((i - 2) * .046, .336, bell + .47, .012, .011, .469)));
      put('iron', along(gearbox + .255, .485,
        [[0, 0], [0, .094], [.016, .094], [.02, .065], [.05, .065], [.05, 0]]));
    }
    assembly = 'EXHAUST';
    if (truck.exhaust === 'side') {
      require('./chassis-hd2026').exhaust(d, detail, put);
      return [...assemblies.values()];
    }
    const split = d.bedFront + .22;
    const exhaust = [[-.44, .605, f + .70], [-.50, .52, f + .82], [-.58, .401, f + .98],
      [-.61, .395, split - .5], [-.54, .48, split - .203], [-.42, .61, split - .07],
      [-.42, .77, split], [-.42, .90, split]];
    const branch = [[-.421, .619, split - .057], [-.284, .642, split], [0, .65, split],
      [.31, .65, split], [.42, .73, split], [.42, .9, split]];
    put('steel', [pipe(exhaust, .0635), pipe(branch, .0635)]);
    if (near) {
      const hangers = [f + 1.3, split - .68];
      put('iron', hangers.map(z =>
        rod([-.594, .446, z], [-.43, .486, z], .012)));
      put('rubber', hangers.map(z =>
        rod([-.47, .475, z], [-.447, .481, z], .033)));
      put('polish', hangers.map(z =>
        rod([-.604, .397, z - .012], [-.604, .397, z + .012], .068)));
      put('alu', upright(.42, split, [[.74, .063], [.74, .068],
        [.747, .068], [.747, .063]]), true);
    }
    if (!far) {
      put('polish', upright(.42, split, [[.802, .063], [.802, .077],
        [.838, .077], [.838, .063]]), true);
      put('alu', [f + 1.18, split - .58].map(z =>
        rod([-.602, .397, z - .023], [-.602, .397, z + .023], .072)));
      put('heatShield', block(-.605, .503, (f + 1.18 + split - .58) / 2,
        .235, .021, split - .58 - f - 1.18));
    }
    return [...assemblies.values()];
  }
});

