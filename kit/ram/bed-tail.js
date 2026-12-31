'use strict';
const S = require('../delorean/textures/shapes');
const P = require('../boss/panel');
const L = require('../boss/letters');
const { range, lerp, smooth, box, move, plate, roundRect, loft, tube, Shape } = S;

module.exports = kit => {
  gate(kit);
  lamps(kit);
  bumper(kit);
};

function gate({ truck, d, pick, detail, panel, add, pair, rounded }) {
  const { tail: t } = d;
  const profile = P.spline(truck.front === 'hd2026' ? require('./tail-hd2026').profile : [
    [.865, -.054], [.88, -.021], [.91, -.009], [.95, -.006], [.972, -.008],
    [.992, -.022], [1.011, -.027], [1.06, -.028], [1.235, -.028],
    [1.263, -.024], [1.291, -.006], [1.306, -.003], [1.37, -.004], [1.415, -.016]
  ]);
  const face = (x, y) => {
    const edge = smooth(.595, .72, Math.abs(x));
    return [x, y, t + lerp(profile(y)[0], -.009, edge) - .009 * (x / .76) ** 2];
  };
  const outline = S.rounded([[-.76, .865, .031], [.76, .865, .031], [.76, 1.415, .02], [-.76, 1.415, .02]], 3);
  const xs = range(pick(56, 22, 5), (i, n) => (i / n - .5) * 1.5);
  const ys = pick([.876, .89, .91, .95, .97, .98, .99, 1.003, 1.016, 1.027, 1.04, 1.14, 1.225, 1.245, 1.257, 1.27, 1.284, 1.3, 1.33, 1.37, 1.40], [.89, .95, .985, 1.01, 1.04, 1.24, 1.28, 1.31, 1.38], [.91, .98, 1.03, 1.25, 1.30]);
  const skin = P.fill(outline, xs, ys, face, { out: [0, 0, 1] });
  const back = outline.map(([x, y]) => [x, y, t - .075]);
  const { tailgate } = require('./paint')(truck);
  const rim = P.strip(outline.map(q => face(...q)), back, p => [p[0], p[1] - 1.14, 0], true);
  panel('GATE', [skin, rim], tailgate);
  add('GATE_LINER', 'underbody', rounded(1.51, .54, .015, .024, move(0, 1.14, t - .082)));
  add('GATE_SEALS', 'rubber', pair(box(.039, .53, .035, { place: move(.769, 1.14, t - .068) })));
  add('HINGES', 'iron', pair(rounded(.08, .056, .06, .012, move(.71, .896, t - .114))));
  const spoiler = [[-.093, 1.392], [-.092, 1.432], [-.081, 1.445], [-.018, 1.445],
    [.022, 1.44], [.034, 1.432], [.03, 1.419], [-.005, 1.407], [-.018, 1.392]];
  add('SPOILER', 'black', loft([-.76, -.73, -.58, 0, .58, .73, .76].map(x =>
    spoiler.map(([z, y]) => [x, y, t + z - .017 * (x / .76) ** 2]))), 'plastic');
  const letters = (words, h, x, y, z, colour, opts = {}) => L.solid(
    L.text(words, { height: h, detail, ...opts }), colour === 'black' ? .005 : .012,
    { bevel: pick(colour === 'black' ? .001 : .003, colour === 'black' ? .001 : .003, 0), back: false, place: ([u, v, w]) => [x - u, y + v, z + w] });
  if (truck.front === 'hd2026') return require('./tail-hd2026').badges({t,detail,add,rounded,pick});
  const ram = { bold: 1.12, wide: 1.35, gap: .19, round: .65 };
  add('RAM_EDGE', 'steel', letters('RAM', .24, 0, 1.14, t - .023, 'steel', ram));
  add('RAM_FACE', 'black', letters('RAM', .228, 0, 1.14, t - .014, 'black', { ...ram, wide: 1.405 }));
  const badges = [], words = [];
  for (const [x, label, width] of [[.588, '3500', .174], [-.574, 'CUMMINS', .224]]) {
    badges.push(rounded(width, .05, .009, .008, move(x, .95, t - .016)));
    words.push(letters(label, .029, x, .95, t - .009, 'steel', { wide: .87, gap: .1, round: pick(.78, .53, 0) }));
  }
  add('BADGE', 'glossBlack', badges);
  add('BADGE_TEXT', 'polish', words);
  add('HANDLE', 'glossBlack', rounded(.248, .094, .023, .024, move(0, 1.35, t - .011), .007));
  add('GRIP', 'black', rounded(.168, .045, .013, .012, move(.019, 1.353, t + .009)));
  add('CAMERA', 'iron', plate(S.circle(.017, pick(24, 12, 8)), .013, { place: move(-.089, 1.34, t + .01), bevel: .003 }));
  add('LENS', 'smoke', plate(S.circle(.01, pick(20, 10, 8)), .007, { place: move(-.089, 1.34, t + .019), bevel: .003 }));
  if (pick(true, true, false)) {
    add('CAMERA_GLINT', 'blueGrey', plate(S.circle(.004, pick(16, 8)), .004,
      { place: move(-.089, 1.34, t + .024), bevel: .001 }));
    add('HANDLE_TRIM', 'iron', rounded(.158, .009, .006, .003, move(.018, 1.342, t + .02)));
  }
}

function lamps({ truck, d, pick, panel, pair, add, rounded }) {
  const t = d.tail;
  const curve = P.spline([[0, .99, -.24], [.08, .984, -.16], [.13, .976, -.11],
    [.17, .957, -.075], [.205, .93, -.053], [.25, .889, -.036], [.345, .794, -.027]]);
  const at = (u, y, w = 0) => {
    const [x, z] = curve(u), [a, b] = curve(u + .001), [c, e] = curve(u - .001);
    const l = Math.hypot(b - e, a - c);
    const inset = (truck.side(y, t - .24) - .99) * (1 - smooth(0, .22, u));
    return [x + inset + w * (b - e) / l, y, t + z - w * (a - c) / l];
  };
  const corner = (u, y) => at(u, y);
  const us = range(pick(28, 12, 5), (i, n) => .345 * (i + 1) / (n + 1));
  const ys = [.55, .67, .78, .89, .96, 1.03, 1.14, 1.21, 1.25, 1.32, 1.36, 1.39];
  const frame = [[0, .50], [.345, .50], [.345, 1.415], [0, 1.415]];
  const modern = truck.front === 'hd2026';
  const hole = roundRect(.322, modern ? .42 : .36, .034, 4).map(([u, y]) => [u + .1725, y + 1.14]);
  const skin = P.fill(frame, us, ys, corner, { out: [1, 0, 1], holes: [hole] });
  const edge = [.5, ...ys, 1.415].map(y => corner(.345, y));
  const bottom = [0, ...us, .345].map(u => corner(u, .5));
  const top = [0, ...us, .345].map(u => corner(u, 1.415));
  const ledge = line => line.map(([x, y, z]) => [x - .032, y, z - .045]);
  const { tailgate } = require('./paint')(truck);
  panel('CORNER', pair([skin, P.strip(edge, edge.map(([, y]) => [.765, y, t - .075]), [-1, 0, 0]),
    P.strip(bottom, ledge(bottom), [0, -1, 0]), P.strip(top, ledge(top), [0, 1, 0])]), tailgate);
  add('CORNER_POST', 'black', pair(box(.067, .87, .15, { place: move(.806, .96, t - .109) })));
  if (modern) return require('./tail-hd2026').lamps({ at, us, pick, add, pair, rounded });
  const loop = (width, height, radius, w) => roundRect(width, height, radius, pick(6, 3, 1))
    .map(([u, y]) => at(u + .1725, y + 1.14, w));
  const frameSeal = loft([
    loop(.326, .364, .036, -.012), loop(.326, .364, .036, .006),
    loop(.318, .356, .032, .012), loop(.31, .348, .028, .012)
  ], { caps: false });
  add('SEAL', 'rubber', pair(frameSeal), 'plastic');
  const lensEdge = loft([
    loop(.31, .348, .028, .009), loop(.309, .347, .027, .026),
    loop(.304, .342, .026, .037), loop(.294, .332, .024, .044),
    loop(.278, .316, .021, .049), loop(.27, .308, .019, .051)
  ], { caps: false });
  add('LENS_EDGE', 'smoke', pair(lensEdge));
  const cover = (name, colour, width, height, radius, offset, material) => {
    const o = roundRect(width, height, radius, pick(6, 3, 1)).map(([u, y]) => [u + .1725, y + 1.14]);
    const face = P.fill(o, us, [], (u, y) => at(u, y, offset), { out: [1, 0, 1] });
    add(name, colour, pair(face), material);
  };
  cover('BUCKET', 'smoke', .31, .348, .028, .011, 'metal');
  const guide = S.curve([[.297, 1.027], [.244, 1.027], [.204, 1.041], [.185, 1.067],
    [.178, 1.14], [.185, 1.213], [.204, 1.239], [.244, 1.253], [.297, 1.253]], pick(5, 3, 1));
  for (const [name, r, colour, w] of [['RED', .021, 'red', .022], ['GUIDE', .01, 'ledRed', .037]]) {
    add(name, colour, pair(tube(guide.map(p => at(...p, w)), r, { seg: pick(16, 10, 6) })), 'lamp_red', 'tail');
  }
  const place = (u, y, w) => ([x, v, z]) => at(x + u, y + v, w + z);
  const cells = [], reflectors = [];
  for (const y of [1.085, 1.195]) {
    reflectors.push(rounded(.094, .075, .012, .014, place(.263, y, .016)));
    if (pick(false, false, true)) {
      cells.push(box(.074, .045, .008, { place: place(.263, y, .031) }));
    } else {
      for (let i = -2; i <= 2; i++) {
        cells.push(rounded(.009, .047, .008, .004, place(.263 + i * .016, y, .027), .002));
      }
    }
  }
  add('REFLECTORS', 'red', pair(reflectors), 'lamp_red', 'tail');
  add('BRAKES', 'ledRed', pair(cells), 'lamp_red', 'brake');
  add('REVERSE', 'lens', pair(rounded(.088, .027, .013, .008, place(.266, 1.14, .018))), 'lamp_white', 'reverse');
  add('AMBER', 'ledAmber', pair(rounded(.112, .021, .013, .009, place(.088, 1.14, .024))), 'lamp_amber', 'tail');
  add('SIDE_STRIP', 'red', pair(rounded(.086, .23, .012, .03, place(.088, 1.14, .014))), 'lamp_red', 'tail');
  cover('GLASS', 'smoke', .27, .308, .019, .051, 'glass');
  const sideLights = [];
  for (const y of pick([1.06, 1.08, 1.1, 1.18, 1.20, 1.22], [1.06, 1.08, 1.1, 1.18, 1.20, 1.22], [1.08, 1.20])) {
    sideLights.push(rounded(.064, .009, .005, .004, place(.088, y, .026), .001));
  }
  add('SIDE_LEDS', 'ledRed', pair(sideLights), 'lamp_red', 'tail');
  if (pick(true, true, false)) {
    const optics = [];
    for (const y of [1.132, 1.14, 1.148]) {
      optics.push(rounded(.078, .004, .004, .0018, place(.265, y, .03), .001));
    }
    add('REVERSE_OPTICS', 'ledCream', pair(optics), 'lamp_white', 'reverse');
  }
}

function bumper({ truck, d, pick, detail, add, panel, pair, rounded, bolt }) {
  const t = d.tail, rear = d.bumperRear;
  const outline = [[.27, .095], [.29, .115], [.38, .13], [.78, .13], [.89, .119],
    [.955, .096], [.999, .052], [1.006, -.01], [.99, -.124], [.968, -.22]];
  const section = [[.556, -.082], [.562, -.062], [.579, -.037], [.618, -.019], [.674, -.005],
    [.76, 0], [.809, -.003], [.827, -.014], [.836, -.036], [.838, -.07], [.838, -.15],
    [.815, -.16], [.568, -.16], [.556, -.082]];
  const rows = section.map(([y, w]) => outline.map(([x, z]) =>
    [x + w * smooth(.86, 1, x), y, t + z + w * (1 - smooth(.94, 1, x))]));
  const bumper = P.net(rows.slice(0, 10), p => [smooth(.87, 1, p[0]), (p[1] - .71) * 3, 1 - smooth(.93, 1, p[0])]);
  bumper.add(S.sheet(rows.slice(9), { out: [-1, 0, -1] }));
  for (const i of [0, outline.length - 1]) {
    const line = rows.map(r => r[i]);
    bumper.add(P.flat(line.slice(0, -1), i ? [0, 0, -1] : [-1, 0, 0]));
  }
  panel('BUMPER', pair(bumper));
  const top = S.chain(S.turn('x', -90), move(.627, .837, t + .021));
  add('STEP', 'black', pair(rounded(.663, .172, .018, .04, top)), 'plastic');
  const modern = truck.front === 'hd2026';
  const ribs = modern ? require('./tail-hd2026').pads(t, pick) : range(pick(32, 16, 6), i => box(.008, .004, .128, {
    place: move(.335 + i * .584 / (pick(32, 16, 6) - 1), .855, t + .021)
  }));
  add('GRIP_TREAD', 'rubber', pair(ribs));
  if (pick(true, true, false)) {
    const link = box(.555, .005, .008, { place: move(.627, .855, t + .087) });
    add('STEP_EDGE', 'rubber', pair(link));
  }
  if (modern) require('./tail-hd2026').centre({t, panel, rounded, add, pair});
  else add('CENTRE', 'black', rounded(.55, .28, .095, .032, move(0, .698, t - .031)), 'plastic');
  add('PLATE_FRAME', 'glossBlack', rounded(.348, .181, .017, .014, move(0, .709, t + .058)));
  add('PLATE', 'number', rounded(.308, .152, .007, .009, move(0, .709, t + .072)));
  const letters = L.text(truck.plate || '3500', { height: .062, detail, wide: .76, gap: .075, bold: .81 });
  const bounds = L.size(letters), scale = Math.min(1, .272 / (bounds.x1 - bounds.x0));
  add('REGISTRATION', 'navy', L.solid(letters, .004, { place: ([x, y, z]) => [-x * scale, .707 + y, t + .078 + z] }));
  add('PLATE_BOLTS', 'steel', pair([.647, .77].map(y => bolt(.136, y, t + .078, 'z', .006))));
  if (pick(true, true, false)) {
    const stripe = box(.251, .004, .004, { place: move(0, .761, t + .08) });
    add('PLATE_STRIPE', 'navy', stripe);
    add('PLATE_TAGS', 'vermilion', pair(rounded(.028, .012, .004, .004, move(.107, .652, t + .078), .001)));
  }
  add('PLATE_HOODS', 'black', pair(rounded(.054, .019, .04, .007, move(.099, .813, t + .058))));
  add('PLATE_LIGHTS', 'ledCream', pair(rounded(.04, .009, .009, .003, move(.099, .812, t + .095), .001)), 'lamp_white', 'tail');
  const sensors = [], bezels = [];
  for (const x of modern ? [.6] : [.394, .786]) {
    bezels.push(plate(S.circle(.017, pick(20, 12, 8)), .012, { place: move(x, .722, rear - .009) }));
    sensors.push(plate(S.circle(.012, pick(20, 12, 8)), .007, { place: move(x, .722, rear), bevel: .002 }));
  }
  add('SENSOR_SEAL', 'rubber', pair(bezels));
  add('SENSORS', 'glossBlack', pair(sensors));
  add('PLUG', 'black', rounded(.079, .083, .035, .012, move(.218, .696, t + .064)));
  add('SOCKET', 'iron', plate(S.circle(.031, pick(24, 12, 8)), .012, { place: move(.218, .695, t + .096), bevel: .003 }));
  add('SOCKET_LID', 'black', rounded(.06, .014, .02, .004, move(.218, .731, t + .094)));
  add('HITCH', 'iron', [
    box(.19, .097, .141, { place: move(0, .508, t - .057) }),
    box(.202, .042, .106, { place: move(0, .573, t - .009) })
  ]);
  add('RECEIVER_SHADE', 'dark', box(.066, .066, .012, { place: move(0, .50, t + .017) }));
  const receiver = roundRect(.098, .092, .009, pick(4, 2, 1)), inside = roundRect(.063, .063, .005, pick(4, 2, 1));
  add('RECEIVER', modern ? 'iron' : 'rimRed', L.solid([{ outer: receiver, holes: [inside.reverse()] }], .141,
    { place: move(0, .5, t + .012), back: true, bevel: .003 }));
  add('TOW_LOOPS', modern ? 'iron' : 'rimRed', pair(tube([[.084, .53, t + .009], [.09, .461, t + .064],
    [.118, .451, t + .081], [.141, .47, t + .065], [.147, .53, t + .01]], .012, { seg: pick(14, 8, 5) })));
  add('TOW_BRACKET', 'iron', pair(box(.085, .038, .102, { place: move(.121, .533, t - .015) })));
  add('PIN', 'chrome', pair(bolt(.047, .5, t + .059, 'x', .012)));
}
