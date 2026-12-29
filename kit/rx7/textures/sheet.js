// Which spot of our own pictures is what. Used by the parts (their uvs) and by make-textures.js (which draws the pictures).
//   parts sheet  2048 x 2048 units  chrome, plastic, rubber, metal, carbon, interior and all lamps
//   wheel sheet  2048 x 1024 units  the wheel alone, laid out like the F40's (kit/f40/wheel-material/make-textures.js)
//   tyre sheet   1024 x 1024 units  two sidewalls, one circle inside the other: rear tyre outside, front tyre inside, see TYRE below
// The numbers here are units, not pixels. The uvs of all parts are made from them, so SIZE, CELL and AREA stay as they are when a picture gets sharper.
// Painted parts do not use these: their uvs point at the shared 4096 paint sheet, see paint() below.
'use strict';
const SIZE = 2048, CELL = 128;
// How many pixels the painter gives to one unit, each way. With these numbers the parts sheet is 4096 x 4096 (its glow 2048 x 2048), the wheel sheet
// 4096 x 2048 (the pictures of the spinning wheel are drawn at 2048 x 1024 and stored at half of that) and the tyre sheet 2048 x 2048. Only whole powers
// of two. After a change of the lettering size see draw-text.ps1 too.
const SHARP = { parts: 2, wheel: 2, blur: 1, tyre: 2 };
// Plain colours: colour, mirror colour, sharpness of the mirror (0 to 255). Sixteen squares in a row, two rows.
const PLAIN = {
  chrome: [[30, 31, 32], [216, 217, 219], 250], polish: [[48, 49, 51], [206, 207, 209], 205], steel: [[62, 63, 65], [150, 151, 153], 120], iron: [[34, 33, 33], [84, 82, 80], 70],
  black: [[15, 15, 16], [40, 40, 42], 60], glossBlack: [[8, 8, 9], [58, 58, 62], 235], dark: [[6, 6, 7], [10, 10, 10], 10], rubber: [[17, 17, 18], [24, 24, 24], 25],
  white: [[214, 216, 218], [46, 46, 48], 130], red: [[150, 14, 16], [50, 40, 40], 180], amber: [[214, 98, 12], [60, 52, 40], 200], lime: [[104, 186, 14], [54, 58, 44], 190],
  gold: [[118, 84, 34], [214, 168, 82], 110], alu: [[96, 98, 101], [168, 170, 173], 90], mirrorGlass: [[52, 60, 68], [220, 226, 232], 255], lens: [[150, 156, 160], [90, 92, 94], 250],
  dash: [[27, 27, 29], [70, 70, 73], 46], trim: [[35, 35, 38], [62, 62, 65], 42], cloth: [[30, 30, 33], [12, 12, 12], 8], clothRed: [[122, 16, 20], [14, 12, 12], 10],
  belt: [[158, 18, 24], [22, 18, 18], 20], beltGreen: [[72, 140, 20], [20, 22, 18], 20], carpet: [[20, 20, 22], [6, 6, 6], 5], cage: [[122, 125, 129], [74, 76, 78], 150],
  stitch: [[120, 200, 30], [30, 34, 24], 40], shell: [[18, 18, 20], [58, 58, 60], 200], blueSteel: [[66, 74, 110], [170, 172, 196], 190], screen: [[10, 22, 30], [60, 64, 68], 240],
  number: [[226, 226, 222], [40, 40, 40], 90], underbody: [[14, 14, 15], [12, 12, 12], 8], button: [[80, 82, 86], [60, 60, 62], 70], smoke: [[12, 7, 8], [70, 66, 68], 250],
};
const NAMES = Object.keys(PLAIN), cell = name => { const i = NAMES.indexOf(name); if (i < 0) throw new Error(`no colour called ${name}`); return [i % 16 * CELL, Math.floor(i / 16) * CELL]; };
// Drawn areas: [x, y, width, height] in units.
const AREA = {
  headlamp: [0, 256, 512, 512], headlampUp: [512, 256, 512, 512], tailOut: [1024, 256, 512, 512], turnLens: [1536, 256, 256, 128], fogLens: [1792, 256, 256, 128],
  plateFront: [1536, 384, 512, 256], plateRear: [1536, 640, 512, 256], centreBrake: [1024, 768, 512, 64], reverse: [1024, 832, 256, 128], reflector: [1280, 832, 256, 128],
  carbon: [0, 768, 512, 512], seat: [512, 768, 512, 512], gauges: [1024, 960, 512, 256], centreDash: [1536, 896, 512, 384], grille: [0, 1280, 512, 512], heat: [512, 1280, 512, 128],
  discFace: [512, 1408, 512, 512], badge: [1024, 1280, 512, 128], sideLamp: [1536, 1280, 256, 128], pedals: [1792, 1280, 256, 128], mirror: [1792, 1408, 256, 256], lampBulb: [1024, 1216, 128, 64], lampShield: [1152, 1216, 128, 64], dashTop: [1024, 1408, 512, 512], steer: [1536, 1408, 256, 256], tailField: [1536, 1664, 512, 256],
};
// One plain colour. The uv still moves a little with the point, so that the game finds a direction for its shading.
const spot = name => { const [x, y] = cell(name), u = (x + CELL / 2) / SIZE, v = (y + CELL / 2) / SIZE; return p => [u + (p[2] + 0.37 * p[0]) * 0.006, v - (p[1] + 0.21 * p[0]) * 0.006]; };
// A place in a drawn area. s and t run from 0 to 1, t = 0 is the top edge. One unit is kept free all round.
const place = (name, s, t) => { const a = AREA[name]; if (!a) throw new Error(`no area called ${name}`); return [(a[0] + 1.5 + s * (a[2] - 3)) / SIZE, (a[1] + 1.5 + t * (a[3] - 3)) / SIZE]; };
// A flat picture laid on a part: `at` gives [s, t] for a point.
const picture = (name, at) => p => place(name, ...at(p).map(v => Math.min(1, Math.max(0, v))));

// ---- the shared paint sheet, 4096 x 4096, plain straight views at 700 pixels per metre --------------------------------------
const VIEW = {
  left: p => [(p[2] + 2.2) * 700, (1.25 - p[1]) * 700], right: p => [(2.2 - p[2]) * 700, 875 + (1.25 - p[1]) * 700], top: p => [(p[2] + 2.2) * 700, 1750 + (0.975 + p[0]) * 700],
  front: p => [(p[0] + 0.975) * 700, 3115 + (1.25 - p[1]) * 700], rear: p => [1365 + (0.975 - p[0]) * 700, 3115 + (1.25 - p[1]) * 700],
};
const viewOf = n => Math.abs(n[1]) >= Math.max(Math.abs(n[0]), Math.abs(n[2])) ? 'top' : Math.abs(n[0]) >= Math.abs(n[2]) ? n[0] > 0 ? 'left' : 'right' : n[2] < 0 ? 'front' : 'rear';
const paint = view => (p, n) => VIEW[view || viewOf(n)](p).map(v => v / 4096);
// The free strip at the right. Our boxes there are also listed in kit/rx7/sheet.json. `to` maps a point to metres inside the box.
const FREE = { wing: [3096, 16, 984, 400], plainGreen: [3096, 432, 240, 240] };
const free = (name, to) => { const [x, y, w, h] = FREE[name]; return p => { const [a, b] = to(p); return [(x + Math.min(w, Math.max(0, a * 700))) / 4096, (y + Math.min(h, Math.max(0, b * 700))) / 4096]; }; };
const plainPaint = p => { const [x, y, w, h] = FREE.plainGreen; return [(x + w / 2 + (p[2] + 0.3 * p[0]) * 24) / 4096, (y + h / 2 - (p[1] + 0.2 * p[0]) * 24) / 4096]; };

// The tyre sheet: radius of the bead and of the tread edge, as parts of the picture's width. Front and rear tyre have different sizes written on
// them, but the game gives both the same picture. So each has a ring of its own. The game's dust picture is thickest in the outer ring, that is
// why the rear tyre has that one.
const TYRE = { rear: [0.375, 0.490], front: [0.245, 0.360] };

module.exports = { SIZE, CELL, SHARP, PLAIN, NAMES, cell, AREA, spot, place, picture, VIEW, viewOf, paint, FREE, free, plainPaint, TYRE };
