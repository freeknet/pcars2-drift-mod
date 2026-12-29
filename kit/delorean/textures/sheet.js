// Which spot of our own pictures is what. Used by the parts (their uvs) and by make-textures.js (which draws the pictures).
//   parts sheet  4096 x 4096  chrome, plastic, rubber, copper, interior, all lamps and everything of the dressing that is not on the paint sheet (its light: 2048)
//   wheel sheet  4096 x 2048  the wheel alone       tyre sheet  2048 x 2048  the sidewall, a circle in the middle: bead at radius 0.375, tread edge at 0.49
// All places below are pixels of a smaller plan: parts 2048 x 2048, wheel 2048 x 1024, tyre 1024 x 1024. The uvs in the meshes come from this plan, so
// its numbers stay as they are. To draw sharper, change SHARP: how many pixels of the picture stand for one pixel of the plan, each way.
// Steel and painted skin do not use these: their uvs point at the shared 4096 paint sheet, see paint() below and sheet.json.
'use strict';
const SIZE = 2048, CELL = 128, SHARP = { parts: 2, wheel: 2, tyre: 2 };
// Plain colours: colour, mirror colour, sharpness of the mirror (0 to 255). Sixteen squares in a row, two rows. Free squares may be added at the end.
const PLAIN = {
  chrome: [[30, 31, 32], [216, 217, 219], 250], polish: [[48, 49, 51], [206, 207, 209], 205], steel: [[66, 67, 68], [191, 191, 192], 66], iron: [[34, 33, 33], [84, 82, 80], 70],
  black: [[15, 15, 16], [40, 40, 42], 60], glossBlack: [[8, 8, 9], [58, 58, 62], 235], dark: [[6, 6, 7], [10, 10, 10], 10], rubber: [[17, 17, 18], [24, 24, 24], 25],
  white: [[214, 216, 218], [46, 46, 48], 130], red: [[150, 14, 16], [50, 40, 40], 180], amber: [[214, 98, 12], [60, 52, 40], 200], teal: [[22, 104, 104], [54, 60, 60], 225],
  copper: [[108, 52, 30], [220, 140, 104], 190], alu: [[96, 98, 101], [168, 170, 173], 90], mirrorGlass: [[52, 60, 68], [220, 226, 232], 255], lens: [[150, 156, 160], [90, 92, 94], 250],
  dash: [[30, 30, 31], [26, 26, 27], 28], trim: [[60, 60, 61], [32, 32, 34], 40], cloth: [[30, 30, 33], [12, 12, 12], 8], leather: [[70, 70, 71], [40, 40, 41], 60],
  belt: [[20, 20, 22], [22, 22, 22], 20], cream: [[206, 192, 158], [50, 48, 44], 225], carpet: [[34, 34, 35], [6, 6, 6], 5], cage: [[122, 125, 129], [74, 76, 78], 150],
  grille: [[12, 12, 13], [30, 30, 32], 50], shell: [[18, 18, 20], [58, 58, 60], 200], brass: [[112, 84, 34], [214, 176, 100], 190], screen: [[10, 22, 30], [60, 64, 68], 240],
  number: [[226, 226, 222], [40, 40, 40], 90], underbody: [[14, 14, 15], [12, 12, 12], 8], glow: [[236, 150, 60], [60, 50, 40], 200], smoke: [[12, 7, 8], [70, 66, 68], 250],
  rimRed: [[149, 38, 19], [78, 43, 33], 175],
  enamel: [[228, 227, 220], [65, 64, 62], 190],
  blueGrey: [[91, 110, 128], [71, 79, 85], 95],
  alloy: [[133, 134, 132], [168, 170, 174], 146],
  lead: [[43, 45, 48], [70, 75, 80], 68],
  bronze: [[154, 105, 46], [174, 136, 92], 140],
  strap: [[100, 38, 23], [40, 28, 24], 44],
  cable: [[12, 13, 16], [66, 68, 74], 152],
  navy: [[24, 51, 85], [42, 57, 70], 98],
  yellow: [[224, 169, 37], [69, 55, 40], 124],
  vermilion: [[200, 34, 18], [81, 52, 45], 148],
  purple: [[95, 50, 125], [50, 46, 55], 110],
  tubeGlass: [[65, 50, 38], [138, 116, 93], 230],
  vent: [[38, 39, 42], [72, 72, 74], 90],
  heatShield: [[113, 116, 117], [162, 164, 167], 110],
  olive: [[82, 100, 59], [49, 57, 38], 88],
  whiteWire: [[196, 198, 189], [38, 40, 43], 74],
  ivory: [[212, 202, 160], [53, 47, 36], 88],
  paleGreen: [[107, 129, 112], [57, 63, 61], 54],
  ledRed: [[193, 28, 16], [55, 38, 30], 200, [255, 20, 8]],
  ledGreen: [[16, 130, 65], [30, 59, 41], 200, [12, 255, 69]],
  ledAmber: [[225, 105, 12], [66, 47, 35], 200, [255, 125, 7]],
  ledCream: [[216, 202, 159], [67, 60, 50], 200, [255, 227, 144]],
  bulb: [[214, 178, 130], [149, 119, 88], 225, [255, 190, 89]],
  blueWire: [[24, 98, 170], [49, 51, 62], 94],
  yellowWire: [[182, 151, 36], [44, 43, 34], 65],
  gasket: [[26, 29, 30], [53, 54, 55], 115],
  brown: [[86, 47, 25], [85, 59, 48], 109],
  copperWire: [[116, 44, 25], [106, 70, 53], 143],
  brassCan: [[155, 121, 53], [192, 154, 93], 170],
  canGlass: [[62, 70, 74], [147, 149, 150], 216],
  ledBlue: [[34, 97, 157], [95, 139, 177], 212, [57, 166, 255]],
};
const NAMES = Object.keys(PLAIN);
// The original 32 swatches occupy the first two rows. The prop finishes fit
// in two rows below the brake disc, clear of the lamp and instrument artwork.
function cell(name) {
  const i = NAMES.indexOf(name);
  if (i < 0) throw new Error(`no colour called ${name}`);
  if (i < 32) return [i % 16 * CELL, Math.floor(i / 16) * CELL, CELL];
  if (i < 48) return [i % 8 * 64, 1920 + Math.floor((i - 32) / 8) * 64, 64];
  return [1536 + i % 8 * 64, 768 + Math.floor((i - 48) / 8) * 64, 64];
}
// Drawn areas: [x, y, width, height] in pixels of the plan.
const AREA = {
  mesh: [1536, 640, 512, 128], ventSkin: [512, 1408, 512, 128],
  instruments: [1024, 1408, 512, 128], fluxLabel: [1536, 1408, 512, 128],
  guard: [0, 1152, 512, 128], hoodVent: [0, 1280, 512, 128],
  crate: [512, 1536, 1024, 128], timber: [512, 1664, 1024, 128],
  reactor: [1536, 1536, 512, 128], warning: [1536, 1664, 512, 128],
  timeCircuits: [512, 1792, 1024, 256], speed: [1536, 1792, 256, 128],
  meter: [1792, 1792, 256, 256], keypad: [1536, 1920, 256, 128],
  headlamp: [0, 256, 512, 384], tailLamp: [512, 256, 1024, 384], turnLens: [1536, 256, 256, 128], markerFront: [1792, 256, 256, 128], markerRear: [1792, 384, 256, 128], plateLight: [1536, 384, 256, 128],
  plateRear: [1536, 512, 512, 128], grille: [0, 640, 512, 256], bandRear: [512, 640, 1024, 256], gauges: [0, 896, 512, 256], centreDash: [512, 896, 512, 384], leather: [1024, 896, 512, 512], carpet: [1536, 896, 512, 512],
  heat: [512, 1280, 512, 128], discFace: [0, 1408, 512, 512],
};
// Tail lamp picture: s = 0 at x 0.280, s = 1 at x 0.745, t = 0 at y 0.850, t = 1 at y 0.664. Its nine by three windows in car metres (read from the tail photo).
const TAIL_LAMP = { x: [0.280, 0.745], y: [0.850, 0.664], columns: [[0.290, 0.337, 'clear'], [0.344, 0.421, 'red'], [0.428, 0.517, 'red'], [0.525, 0.599, 'red'], [0.604, 0.660, 'amber'], [0.665, 0.735, 'amber']], rows: [[0.8175, 0.7750], [0.7660, 0.7280], [0.7200, 0.6810]] };
const tailLamp = p => place('tailLamp', (Math.abs(p[0]) - TAIL_LAMP.x[0]) / (TAIL_LAMP.x[1] - TAIL_LAMP.x[0]), (TAIL_LAMP.y[0] - p[1]) / (TAIL_LAMP.y[0] - TAIL_LAMP.y[1]));
// The wheel sheet, in pixels of the plan: left half a round picture of spun metal (centre of the wheel in the middle, edge at radius 0.200 m), right half above four bands of
// 128 lines that run round the rim, below eight plain squares of 256.
const WHEEL = { size: [2048, 1024], radius: 0.200, bands: ['chrome', 'cream', 'steel', 'rimRed'], squares: ['chrome', 'cream', 'teal', 'copper', 'steel', 'rimRed', 'iron', 'dark'] };
const wheelFace = (a, b) => [(512 + a / WHEEL.radius * 505) / 2048, (512 - b / WHEEL.radius * 505) / 1024];                                             // a, b: metres from the middle
const wheelBand = (name, turn, across) => { const i = WHEEL.bands.indexOf(name); if (i < 0) throw new Error('no band ' + name); return [0.5 + 0.5 * turn, (i * 128 + 3 + across * 122) / 1024]; }; // turn 0 to 1 once round, across 0 to 1
const wheelSpot = name => { const i = WHEEL.squares.indexOf(name); if (i < 0) throw new Error('no square ' + name); return (a, b) => [(1024 + (i % 4) * 256 + 128 + a * 200) / 2048, (512 + (i >> 2) * 256 + 128 + b * 200) / 1024]; };
// The tyre sheet: the whitewall lies between these radii of the picture (bead 0.375, tread edge 0.49).
const WHITEWALL = [0.385, 0.472];

// One plain colour. The uv still moves a little with the point, so that the game finds a direction for its shading.
const spot = name => { const [x, y, size] = cell(name), u = (x + size / 2) / SIZE, v = (y + size / 2) / SIZE; return p => [u + (p[2] + 0.37 * p[0]) * 0.006, v - (p[1] + 0.21 * p[0]) * 0.006]; };
// A place in a drawn area. s and t run from 0 to 1, t = 0 is the top edge. One pixel of the plan is kept free all round.
const place = (name, s, t) => { const a = AREA[name]; if (!a) throw new Error(`no area called ${name}`); return [(a[0] + 1.5 + s * (a[2] - 3)) / SIZE, (a[1] + 1.5 + t * (a[3] - 3)) / SIZE]; };
// A flat picture laid on a part: `at` gives [s, t] for a point.
const picture = (name, at) => p => place(name, ...at(p).map(v => Math.min(1, Math.max(0, v))));

// ---- the shared paint sheet, 4096 x 4096, plain straight views at 700 pixels per metre --------------------------------------
const { VIEWS, SIZE: PAINT, PX } = require('../shape/sheet.js'), VIEW = Object.fromEntries(Object.entries(VIEWS).map(([k, f]) => [k, p => f(...p)]));
const viewOf = n => Math.abs(n[1]) >= Math.max(Math.abs(n[0]), Math.abs(n[2])) ? 'top' : Math.abs(n[0]) >= Math.abs(n[2]) ? n[0] > 0 ? 'left' : 'right' : n[2] < 0 ? 'front' : 'rear';
const paint = view => (p, n) => VIEW[view || viewOf(n)](p).map(v => v / PAINT);
// The free strip at the right, one list for code and painter: sheet.json. `to` maps a point to metres inside the box.
const FREE = Object.fromEntries(Object.entries(require('../sheet.json').boxes).map(([k, b]) => [k, b.box]));
const free = (name, to) => { const [x, y, w, h] = FREE[name] || fail(name); return p => { const [a, b] = to(p); return [(x + Math.min(w, Math.max(0, a * PX))) / PAINT, (y + Math.min(h, Math.max(0, b * PX))) / PAINT]; }; };
const fail = n => { throw new Error('no box called ' + n + ' in sheet.json'); };
const plainPaint = (name = 'plainSteel') => { const [x, y, w, h] = FREE[name] || fail(name); return p => [(x + w / 2 + (p[2] + 0.3 * p[0]) * 20) / PAINT, (y + h / 2 - (p[1] + 0.2 * p[0]) * 20) / PAINT]; };

module.exports = { TAIL_LAMP, tailLamp, WHEEL, wheelFace, wheelBand, wheelSpot, WHITEWALL, SIZE, SHARP, CELL, PLAIN, NAMES, cell, AREA, spot, place, picture, VIEW, viewOf, paint, FREE, free, plainPaint, PAINT, PX };
