'use strict';
const S = require('../delorean/textures/shapes');
const P = require('../boss/panel');
const { spot } = require('../delorean/textures/sheet');
const paint = require('./sheet');
const { range, lerp, smooth, Shape, loft, move, roundRect, plate, box, tube } = S;

module.exports = truck => {
  const d = truck.dims, z = d.bedFront + .22;
  // The sloping lip crosses the centre at 2.28 m. Start the smallest
  // smoke puffs above it so the pipe cannot hide the whole first puff.
  const EXHAUSTS = truck.exhaust === 'side' ? [require('./chassis-hd2026').tip(d)] :
    [1, -1].slice(0, truck.stacks).map(s => [s * .42, 2.32, z]);
  return {
    EXHAUSTS,
    build({ detail }) {
      const parts = [], level = ['near', 'mid', 'far'].indexOf(detail);
      const pick = (...values) => values[level];
      const pair = shape => [shape, P.mirrored(shape)];
      const add = (name, colour, shape, material = 'metal', lamp, mapping = paint.auto) => {
        // The small lamp swatches have hardly any space around the centre.
        const swatch = material === 'paint' ? null : spot(colour)([0, 0, 0]);
        const uv = material === 'paint' ? mapping : () => swatch;
        parts.push(P.part('BED_' + name, material, [shape].flat(Infinity), { uv, lamp, crease: 42 }));
      };
      const panel = (name, shape, mapping) => add(name, null, shape, 'paint', undefined, mapping);
      const rounded = (w, h, depth, r, place, bevel = .003) =>
        plate(roundRect(w, h, r, pick(4, 2, 1)), depth, { bevel: level === 2 ? 0 : bevel, place });
      const bolt = (x, y, z, axis = 'y', r = .009) => {
        const place = S.chain(S.turn('x', axis === 'y' ? -90 : 0), S.turn('y', axis === 'x' ? 90 : 0), move(x, y, z));
        return plate(S.circle(r, 6), .006, { place, bevel: level === 0 ? .001 : 0 });
      };
      const kit = { truck, d, pick, detail, add, panel, pair, rounded, bolt, EXHAUSTS };
      sides(kit);
      liner(kit);
      require('./bed-tail')(kit);
      if (truck.front !== 'hd2026') require('./bed-load')(kit);
      return parts;
    }
  };
};

function sides({ truck, d, pick, add, panel, pair, rounded }) {
  const { bedFront: front, rear, tail, dual } = d;
  const end = tail - .24, low = .50, high = 1.415;
  const side = (z, y) => {
    const fold = .008 * smooth(1.15, 1.202, y) * (1 - smooth(1.202, 1.26, y)) * (1 - smooth(end - .12, end, z));
    return [truck.side(y, z) + fold, y, z];
  };
  const arch = (a, r = 0, flare = 0) => {
    const w = (dual ? .53 : .52) + r + flare * (Math.cos(a) > 0 ? .15 : .06);
    const h = (dual ? .52 : .53) + r + flare * .07;
    return [rear + w * Math.cos(a), .57 + h * Math.sin(a)];
  };
  const angles = range(pick(81, 37, 21), (i, n) => Math.PI * i / (n - 1));
  const row = (r, flare = 0) => {
    const arc = angles.map(a => arch(a, r, flare));
    return [[arc[0][0], low], ...arc, [arc.at(-1)[0], low]];
  };
  const opening = row(dual ? 0 : .029);
  const outline = [[front, low], [front, high], [end, high], [end, low], ...opening];
  const heights = pick(
    [.53, .60, .72, .86, .97, 1.10, 1.15, 1.18, 1.197, 1.204, 1.216, 1.24, 1.28, 1.33, 1.37, 1.40],
    [.56, .68, .91, 1.15, 1.19, 1.202, 1.22, 1.26, 1.34, 1.39],
    [.59, 1.15, 1.202, 1.26, 1.35]
  );
  const length = range(pick(42, 17, 4), (i, n) => lerp(front, end, (i + 1) / (n + 1)));
  const skin = P.fill(outline, length, heights, side, { out: [1, 0, 0] });
  const rim = new Shape();
  const frontEdge = [low, ...heights, high].map(y => side(front, y));
  rim.add(P.strip(frontEdge, frontEdge.map(([, y, z]) => [.866, y, z]), [0, 0, -1]));
  for (const [a, b] of [[front, opening.at(-1)[0]], [opening[0][0], end]]) {
    const line = [a, ...length.filter(z => z > a && z < b), b].map(z => side(z, low));
    rim.add(P.strip(line, line.map(([x, y, z]) => [x - .12, y, z]), [0, -1, 0]));
  }
  const crown = [front, ...length, end].map(z => side(z, high));
  rim.add(P.strip(crown, crown.map(([, y, z]) => [.86, y, z]), [0, 1, 0]));
  panel('SIDE', pair([skin, rim]));
  const cap = [
    [.84, 1.392], [.84, 1.429], [.845, 1.44], [.857, 1.445],
    [.918, 1.445], [.932, 1.441], [.942, 1.433], [.947, 1.42], [.947, 1.408], [.93, 1.408]
  ];
  const capRows = [front, tail - .30, tail - .18, tail - .09, tail - .04, tail - .016].map(z =>
    cap.map(([x, y]) => [x - (x - .84) * smooth(tail - .30, tail, z) * .21, y, z]));
  add('RAIL', 'black', pair(loft(capRows)), 'plastic');
  if (pick(true, true, false)) {
    const plugs = [], insets = [];
    for (const z of [front + .135, tail - .144]) {
      const x = z < rear ? .892 : .886;
      const at = S.chain(S.turn('x', -90), move(x, 1.443, z));
      plugs.push(rounded(.068, .089, .006, .009, at, .002));
      insets.push(rounded(.056, .075, .005, .007, S.chain(move(0, 0, .004), at), .002));
    }
    add('STAKE_CAPS', 'rubber', pair(plugs), 'plastic');
    add('STAKE_INSETS', 'black', pair(insets), 'plastic');
  }
  const lip = (r, x) => row(r).map(([z, y]) => [truck.side(y, z) + x, y, z]);
  const inward = ([, y, z]) => [0, .57 - y, rear - z];
  if (dual) {
    // The crown is wider behind the axle. The last few millimetres follow the bed skin.
    const section = [
      [0, 1.235], [.004, 1.235], [.009, 1.233], [.014, 1.228], [.018, 1.22],
      [.021, 1.206], [.023, 1.19], [.026, 1.165], [.03, 1.142], [.035, 1.121],
      [.041, 1.10], [.047, 1.078], [.052, 1.058], [.056, 1.041], [.059, 1.027],
      [.062, 1.018], [.065, 1.014], [.068, 1.012], [.07, 1.002]
    ];
    const point = (z, y, x) => {
      const extent = (x - 1.002) / .233;
      return [lerp(truck.side(y, z), 1.235, extent), y, z];
    };
    const rows = section.filter((_, i) => pick(true, i % 2 === 0, [0, 3, 6, 11, 15, 18].includes(i)))
      .map(([r, x]) => row(0, r / .07).map(([z, y]) => point(z, y, x)));
    const flare = P.net(rows, [1, 0, 0]);
    const edge = rows[0];
    const back = edge.map(([x, y, z]) => [x - .025, y, z]);
    flare.add(P.strip(edge, back, inward));
    for (const i of [0, edge.length - 1]) {
      const edge = rows.map(r => r[i]);
      flare.add(P.strip(edge, edge.map(([x, y, z]) => [truck.side(y, z) - .012, y, z]), [0, -1, 0]));
    }
    panel('FLARE', pair(flare));
    for (const dir of [-1, 1]) {
      const bases = [], lights = [];
      for (const y of [.71, .815]) {
        const a = Math.asin((y - .57) / .561);
        const [z] = arch(dir > 0 ? a : Math.PI - a, 0, .59);
        const place = S.chain(S.turn('y', dir > 0 ? 64 : 116), S.turn('x', -dir * a / S.RAD), move(...point(z, y, 1.10)));
        bases.push(rounded(.029, .063, .018, .011, place));
        lights.push(rounded(.022, .054, .008, .009, S.chain(move(0, 0, .016), place)));
      }
      const name = dir > 0 ? 'REAR' : 'FRONT';
      add(name + '_GASKET', 'rubber', pair(bases));
      add(name + '_MARKER', dir > 0 ? 'ledRed' : 'ledAmber', pair(lights), dir > 0 ? 'lamp_red' : 'lamp_amber', 'marker');
    }
  } else {
    const rows = [[0, .012], [.005, .018], [.014, .016], [.024, .006], [.029, 0]].map(p => lip(...p));
    panel('ARCH', pair([P.net(rows, [1, 0, 0]), P.strip(rows[0], lip(0, -.016), inward)]));
  }
  const outer = row(0).map(([z, y]) => [dual ? 1.21 : truck.side(y, z) - .016, y, z]);
  const inner = outer.map(([, y, z]) => [.631, y, z]);
  const wall = inner.map(([, y, z]) => [.631, Math.min(.89, y - .008), z]);
  add('WELL', 'underbody', pair([P.strip(outer, inner, inward), P.strip(inner, wall, [1, 0, 0])]), 'plastic');
}

function liner({ d, pick, add, pair, bolt }) {
  const { bedFront: front, bedFloor: floor, rear, tail } = d;
  const start = front + .039, end = tail - .065;
  const walls = [], runners = [], mounts = [], hooks = [];
  for (const x of [-.84, .84]) {
    walls.push(box(.042, .49, end - start, { place: move(x + Math.sign(x) * .019, 1.164, (start + end) / 2) }));
    walls.push(box(.05, .41, .043, { place: move(x + Math.sign(x) * .028, .705, front + .019) }));
    for (const z of [start + .11, end - .11]) {
      mounts.push(box(.018, .086, .081, { place: move(x, 1.03, z) }));
      hooks.push(tube([[x, 1.01, z - .025], [x * .96, 1.01, z - .025], [x * .94, 1.045, z],
        [x * .96, 1.01, z + .025], [x, 1.01, z + .025]], .007, { seg: pick(10, 6, 4) }));
    }
  }
  walls.push(box(1.74, .51, .038, { place: move(0, 1.184, start - .019) }));
  const house = [];
  for (const [z, y] of [[-.54, floor], [-.54, 1.027], [-.51, 1.102], [-.46, 1.155], [-.37, 1.18],
    [.37, 1.18], [.46, 1.155], [.51, 1.102], [.54, 1.027], [.54, floor]]) {
    house.push([[.645, y, rear + z], [.67, y + .015, rear + z], [.81, y + .015, rear + z], [.84, y, rear + z]]);
  }
  const cover = S.sheet(house, { out: [0, 1, 0] });
  cover.add(P.strip(house.map(r => r[0]), house.map(r => [.645, floor, r[0][2]]), [-1, 0, 0]));
  cover.add(P.strip(house.map(r => r.at(-1)), house.map(r => [.857, r.at(-1)[1], r[0][2]]), [0, 1, 0]));
  add('LINER', 'underbody', [walls, pair(cover)], 'plastic');
  if (pick(true, true, false)) {
    const emboss = [];
    for (const x of [.706, .764]) {
      const path = house.slice(1, -1).map(r => [x, r[1][1] + .002, r[1][2]]);
      emboss.push(tube(path, .008, { seg: pick(10, 6), flat: [1, .55], up: [1, 0, 0] }));
    }
    add('HOUSE_RIBS', 'black', pair(emboss), 'plastic');
  }
  const floorSkin = [
    box(1.76, .418, .031, { place: move(0, .716, front + .016) }),
    box(1.58, .28, .047, { place: move(0, .73, tail - .09) }),
    box(1.26, .24, 1.068, { place: move(0, .765, rear) })
  ];
  const spans = [[start, rear - .54], [rear + .54, end]];
  const deck = [[-.84, start], [.84, start], [.84, rear - .54], [.645, rear - .54],
    [.645, rear + .54], [.84, rear + .54], [.84, end], [-.84, end],
    [-.84, rear + .54], [-.645, rear + .54], [-.645, rear - .54], [-.84, rear - .54]];
  floorSkin.push(plate(deck, .04, { place: ([x, z, y]) => [x, floor - .04 + y, z] }));
  for (const [a, b] of spans) {
    floorSkin.push(box(1.78, .26, b - a - .008, { place: move(0, .75, (a + b) / 2) }));
  }
  for (let i = -9; i <= 9; i++) {
    const x = i * .084;
    const runs = Math.abs(x) + .03 > .645 ? spans : [[start, end]];
    for (const [a, b] of runs) {
      const section = pick(
        [[-.032, -.005], [-.022, .009], [.022, .009], [.032, -.005]],
        [[-.032, -.005], [-.022, .009], [.022, .009], [.032, -.005]],
        [[-.032, -.005], [0, .009], [.032, -.005]]
      );
      runners.push(loft([a + .005, b - .005].map(z => section.map(([u, v]) => [x + u, floor + v, z]))));
    }
  }
  add('FLOOR', 'underbody', floorSkin, 'plastic');
  if (pick(true, true, false)) {
    const ribs = [], bolts = [];
    for (const z of [start + .18, rear - .64, rear + .64, end - .13]) {
      ribs.push(box(.88, .045, .035, { place: move(.447, .607, z) }));
      for (const x of [.4, .78]) bolts.push(bolt(x, .585, z).map(([x, y, z]) => [x, 1.17 - y, z]));
    }
    add('SUPPORTS', 'iron', pair(ribs));
    add('SUPPORT_BOLTS', 'steel', pair(bolts));
  }
  add('RIBS', 'black', runners, 'plastic');
  add('ANCHORS', 'iron', mounts);
  if (pick(true, true, false)) {
    const screws = [];
    for (const z of [start + .11, end - .11]) {
      for (const y of [1.002, 1.058]) screws.push(bolt(.821, y, z, 'x', .006));
    }
    add('TIE_BOLTS', 'steel', pair(screws));
  }
  add('TIES', 'steel', hooks);
  if (pick(true, true, false)) {
    const panels = [], fasteners = [];
    for (const z of [start + .26, end - .26]) {
      panels.push(roundedPanel(z));
      for (const y of [1.064, 1.298]) fasteners.push(bolt(.836, y, z, 'x', .007));
    }
    add('LINER_PADS', 'black', pair(panels), 'plastic');
    add('LINER_SCREWS', 'iron', pair(fasteners));
  }

  function roundedPanel(z) {
    const at = S.chain(S.turn('y', -90), move(.842, 1.18, z));
    return plate(roundRect(.044, .314, .012, pick(4, 2)), .008, { bevel: .003, place: at });
  }
}
