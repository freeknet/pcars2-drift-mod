// Small pictures for the cabin of Tidebreaker and the middle of its rear bumper, drawn on three free places of the paint sheet:
// x 2072 to 4090, y 1950 to 2230, x 1704 to 2036, y 3620 to 4086, and for the bumper x 928 to 2056, y 1952 to 2288.
'use strict';
const cells = { // name: [x, y, width, height]
  tacho: [2072, 1950, 228, 228], speed: [2304, 1950, 160, 160], water: [2468, 1950, 160, 160], boost: [2632, 1950, 150, 150], oil: [2786, 1950, 150, 150],
  yard: [2072, 2182, 152, 48], spark: [2228, 2182, 72, 48],
  hide: [2304, 2114, 116, 116], strap: [2424, 2114, 60, 116], left: [2488, 2114, 140, 116],
  fire: [2632, 2104, 304, 126], display: [2940, 1950, 440, 90], plaque: [2940, 2044, 300, 70], pad: [2940, 2118, 240, 112],
  tag: [3184, 2118, 196, 52], pull: [3184, 2174, 196, 56],
  panel: [3384, 1950, 380, 250], bone: [3384, 2204, 380, 26],
  knob: [3902, 1950, 92, 92], bias: [3768, 2084, 146, 146], door: [3918, 2084, 172, 60], seven: [3918, 2148, 172, 82], cut: [3998, 1950, 92, 92],
  arrows: [1704, 3620, 66, 136], ecu: [1776, 3620, 256, 84], limits: [1776, 3710, 170, 84], hot: [1952, 3710, 80, 84], radio: [1704, 3800, 150, 176], fuses: [1860, 3800, 172, 28],
  fluidC: [1860, 3834, 64, 28], fluidF: [1930, 3834, 64, 28], fluidR: [1860, 3868, 64, 28], plugA: [1998, 3834, 34, 28], plugB: [1930, 3868, 34, 28], cell: [1860, 3902, 172, 74], tape: [1704, 3982, 328, 36], wave: [1704, 4024, 328, 60],
  tail: [928, 1952, 1128, 336]
};
// The middle of the rear bumper as one sees it from behind: x across and the height, 800 pixels a metre like the sides of the car.
const tailSpot = (x, y) => [cells.tail[0] + 564 + x * 800, cells.tail[1] + 8 + (.835 - Math.min(y, .838)) * 800];
// Where the switches stand on their plate: [across, down, label]. The cabin puts the solid parts on the same places.
const PANEL = {
  guards: [[.125, .345, 'FUEL'], [.315, .345, 'PUMP'], [.505, .345, 'FAN'], [.695, .345, 'IGN']],
  toggles: [[.105, .755, 'LAMP'], [.263, .755, 'RAIN'], [.421, .755, 'WIPE'], [.579, .755, 'HEAT'], [.737, .755, 'COOL'], [.895, .755, 'PIT']],
  start: [.885, .345]
};
// Leather with holes: one hole every `pitch` pixels, which is `metres` on the seat. The field has so many columns and rows of them.
const HIDE = { pitch: 10, metres: .0062, cols: 11, rows: 11 };
// Parts of the display that shine, as shares of the picture: the row of bars from 0 to 8000 a minute, the gear and the numbers.
// Every number is a row of [place across, digit]. The cabin lights the bars of the digits that are on, here all seven are printed dark.
const DISPLAY = { bars: 24, from: .030, to: .970, top: .10, foot: .30, gear: [.468, .700, .040, .38], digit: [.030, .25, .790],
  numbers: { water: [[.0800, 8], [.1210, 8]], oil: [[.2460, 9], [.2870, 6]], lap: [[.6100, 0], [.6640, 0], [.7050, 0], [.7590, 0]], fuel: [[.8800, 3], [.9210, 1]] }, dots: [[.6370, .72], [.6370, .85], [.7320, .895]] };
// The seven bars of a digit: [across, down, lies flat]. ON says which of them a number needs.
const SEGMENTS = [[0, -.5, 1], [0, 0, 1], [0, .5, 1], [-.5, -.25, 0], [.5, -.25, 0], [-.5, .25, 0], [.5, .25, 0]];
const ON = ['0234567', '46', '01245', '01246', '1346', '01236', '012356', '046', '0123456', '012346'].map((l, i) => i ? l : '023456');

const { TIDE } = require('../designs');
// The varnish of the paint makes every picture a little lighter, so black things are drawn almost black.
const PAPER = [216, 203, 176], INK = [10, 30, 38], NIGHT = [9, 11, 13], BONE = TIDE.bone, COPPER = [196, 92, 36], WAVE = [186, 178, 156], RED = [176, 30, 20];
// Reflections for a painter who can set them: colour of the mirror and its sharpness.
const MATT = [26, 26, 26, 40], CLOTH = [14, 13, 12, 14], SATIN = [44, 45, 48, 100], SKIN = [34, 32, 28, 46], HIDE_TONE = [214, 200, 172];
const TAU = Math.PI * 2, rad = a => a * TAU / 360, range = (n, f) => Array.from({ length: n }, (_, i) => f(i));

function draw({ fill, text, coat = () => {} }) {
  const rect = (x, y, w, h, c) => fill([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], c);
  const field = (name, c, shine) => { rect(...cells[name], c); if (shine) coat(cells[name], shine); return cells[name]; };
  // text() starts at the left edge, so the width of the words has to be known: 5.6 of 6 units per letter.
  const wide = (s, h) => (s.length * 5.6 - 1.6) * h / 6;
  const words = (s, x, y, h, c, weight = .15, slant = 0) => text(s, x - wide(s, h) / 2 - slant * h / 2, y - h / 2, h, c, { weight, slant });
  const stroke = (points, w, c) => {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1], [x, y] = points[i], l = Math.hypot(x - a, y - b) || 1, p = (b - y) / l * w / 2, q = (x - a) / l * w / 2;
      fill([[a + p, b + q], [x + p, y + q], [x - p, y - q], [a - p, b - q]], c);
    }
  };
  const frame = (x, y, w, h, line, c, r = 0) => stroke([[x + r, y], [x + w, y], [x + w, y + h - r], [x + w - r, y + h], [x, y + h], [x, y + r], [x + r, y]], line, c);
  // Angles run clockwise from twelve o'clock, as on a gauge.
  const at = (x, y, r, a) => [x + r * Math.sin(rad(a)), y - r * Math.cos(rad(a))];
  const disc = (x, y, r, c) => fill(range(32, i => at(x, y, r, i * 360 / 32)), c);
  const ringed = (x, y, r, w, c) => { for (let i = 0; i < 48; i++) stroke([at(x, y, r, i * 7.5), at(x, y, r, i * 7.5 + 7.7)], w, c); };
  const middle = name => { const [x, y, w, h] = cells[name]; return [x + w / 2, y + h / 2, w / 2]; };
  // Our mark: a wave that climbs slowly and falls steeply.
  const crest = (x, y, w, h, c) => fill([[x, y], [x + w * .62, y - h], [x + w * .74, y - h * .45], [x + w, y - h * .25], [x + w * .72, y + h * .12], [x + w * .58, y - h * .40]], c);
  const crests = (x, y, w, h, colours) => colours.forEach((c, i) => crest(x + w * (.10 - .05 * i), y + h * (.42 + .24 * i), w * .82, h * .34, c));

  // ---- gauges: bone faces, deep petrol print, a swell in the lower half and a copper wedge for the danger zone
  function gauge(name, { from = -130, to = 130, big, small = 5, labels, size = .17, ring = .64, red, unit }) {
    const [x, y, R] = middle(name), r = R * .94, turn = k => from + (to - from) * k;
    field(name, PAPER, MATT);
    for (const [k, h, c] of [[.30, .16, [204, 192, 166]], [.50, .20, WAVE]]) { // two rows of waves, cut off at the edge of the face
      const row = []; for (let i = -3; i < 3; i++) for (const [u, v] of [[0, 0], [.70, 1], [.80, .35]]) row.push([x + (i + u) * r * .42 + k * r * .3, y + r * (k + h * (1 - v))]);
      const inside = row.map(([a, b]) => { const d = Math.hypot(a - x, b - y), m = Math.min(1, r * .97 / d); return [x + (a - x) * m, y + (b - y) * m]; });
      fill([...inside, ...range(13, i => at(x, y, r * .97, 118 + i * 124 / 12))], c);
    }
    if (red) { // the wedge grows towards the end of the scale and stops with a steep edge
      const [a, b] = red, n = 14; fill([...range(n + 1, i => at(x, y, r * .985, a + (b - a) * i / n)), ...range(n + 1, i => at(x, y, r * (.79 + .17 * i / n), b + (a - b) * i / n))], COPPER);
    }
    for (let i = 0; i <= big * small; i++) { const main = i % small === 0; stroke([at(x, y, r * .985, turn(i / big / small)), at(x, y, r * (main ? .82 : .90), turn(i / big / small))], r * (main ? .036 : .017), INK); }
    labels.forEach((s, i) => s !== '' && words(String(s), ...at(x, y, r * ring, turn(i / (labels.length - 1))), r * size, INK, .17));
        if (unit) words(unit, x, y + r * .67, r * .112, INK, .17); // in the lower half, where the needle never lies
  }
  gauge('tacho', { big: 9, small: 5, labels: range(10, i => i), size: .19, ring: .665, red: [87, 130], unit: 'RPM X1000' });
  gauge('speed', { big: 6, small: 5, labels: [0, 50, 100, 150, 200, 250, 300], size: .15, ring: .62, unit: 'KM/H' });
  gauge('water', { big: 4, small: 4, labels: [40, 60, 80, 100, 120], size: .17, red: [82, 130], unit: 'WATER C' });
  gauge('boost', { big: 3, small: 5, labels: ['-1', '0', '1', '2'], size: .19, red: [88, 130], unit: 'BOOST BAR' });
  gauge('oil', { big: 4, small: 4, labels: [0, 2, 4, 6, 8], size: .19, unit: 'OIL BAR' });

  // ---- leather and webbing that repeat
  { // leather: a small dark hole with a light lower edge in each square; the grain between them repeats with the holes
    const [x, y, w, h] = field('hide', HIDE_TONE, SKIN), p = HIDE.pitch;
    for (let j = 0; j * p < h; j++) for (let i = 0; i * p < w; i++) {
      const a = x + 3 + (i + .5) * p, b = y + 3 + (j + .5) * p; if (a > x + w - 2 || b > y + h - 2) continue;
      disc(a, b + .7, 2.0, [236, 226, 204]); disc(a, b, 1.7, [96, 84, 66]);
      rect(a - 4.4, b + 3.6, 3.0, .8, [198, 184, 156]); rect(a + 1.4, b - 4.4, 3.2, .8, [202, 188, 160]); rect(a + 3.6, b + 1.0, .8, 3.0, [200, 186, 158]);
    }
  }
  { // webbing: ribs in a zigzag, a firm edge and a row of thread at both sides
    const [x, y, w, h] = field('strap', [186, 82, 30], CLOTH);
    for (let j = 0; j * 6 < h; j++) for (let i = 0; i < 8; i++) { const a = x + 8 + i * 5.5, b = y + j * 6 + 1, up = i % 2 ? 3 : -3; stroke([[a, b + up], [a + 5.5, b - up]], 2, [146, 58, 20]); }
    for (const a of [x, x + w - 6]) rect(a, y, 6, h, [150, 60, 20]);
    for (const a of [x + 7, x + w - 9]) for (let j = 0; j < h; j += 8) rect(a, y + j + 2, 2, 5, [222, 190, 140]);
  }
  field('bone', BONE, SATIN);

  // ---- the display on the column: here only what does not shine by itself
  {
    const [x, y, w, h] = field('display', NIGHT), D = DISPLAY, dim = [30, 38, 42], grey = [128, 134, 130];
    for (let i = 0; i < D.bars; i++) { const a = x + w * (D.from + (D.to - D.from) * i / D.bars); rect(a + 2, y + h * D.top, w * (D.to - D.from) / D.bars - 4, h * (D.foot - D.top), dim); }
    for (const i of range(9, k => k)) words(String(i), x + w * (D.from + (D.to - D.from) * i / 8 + (i ? i === 8 ? -.008 : 0 : .008)), y + h * .405, 9, grey);
    frame(x + w * (D.gear[0] - .062), y + h * .46, w * .124, h * .48, 1.6, [80, 60, 44], 5);
    for (const [s, name] of [[.10, 'WATER'], [.267, 'OIL C'], [.685, 'LAP'], [.90, 'FUEL']]) words(name, x + w * s, y + h * .555, 10, grey);
    const [dw, dh, dt] = D.digit, thick = 3.4; // all bars of all digits, dark
    for (const list of Object.values(D.numbers)) for (const [s] of list) for (const [a, b, flat] of SEGMENTS) { const cx = x + w * s + a * (w * dw - thick), cy = y + h * dt + b * (h * dh - thick), l = flat ? w * dw - thick - 1 : thick, t = flat ? thick : h * dh / 2 - thick - .5; rect(cx - l / 2, cy - t / 2, l, t, dim); }
  }

  // ---- the switch plate: satin black, thin bone lines, every label right under its switch
  {
    const [x, y, w, h] = field('panel', [15, 17, 19], SATIN), X = s => x + s * w, Y = t => y + t * h, thin = [120, 112, 96];
    crests(X(.03), Y(.015), 30, 24, [BONE, COPPER, TIDE.foam]); words('EBB TIDE', X(.505), Y(.075), 11, BONE, .16, .16); words('CONTROL', X(.86), Y(.075), 10, thin);
    stroke([[X(.03), Y(.135)], [X(.97), Y(.135)]], 1.4, COPPER);
    for (const [a, b] of [[.03, .785], [.805, .965]]) frame(X(a), Y(.165), X(b) - X(a), h * .46, 1.4, thin, 7);
    frame(X(.03), Y(.655), w * .94, h * .315, 1.4, thin, 7);
    for (const [s, , name] of PANEL.guards) words(name, X(s), Y(.575), 13, BONE, .16);
    for (const [s, , name] of PANEL.toggles) words(name, X(s), Y(.925), 11, BONE, .16);
    for (const [s] of PANEL.guards) rect(X(s) - 23, Y(.505), 46, 3, COPPER);
    words('START', X(PANEL.start[0]), Y(.575), 11, COPPER, .17);
  }
  { // three keys beside the wheel for the display
    const [x, y, w, h] = field('left', [15, 17, 19], SATIN); frame(x + 5, y + 5, w - 10, h - 10, 1.6, [120, 112, 96], 7);
    ['PAGE', 'LAP', 'DIM'].forEach((s, i) => words(s, x + 27 + i * 43, y + h - 22, 11, BONE, .16)); stroke([[x + 14, y + 22], [x + w - 14, y + 22]], 1.4, COPPER); words('DISPLAY', x + w / 2, y + 14, 9, BONE);
  }
  { // brake balance: arrows to the front and to the rear round the knob
    const [x, y, R] = middle('bias'); field('bias', [15, 17, 19], SATIN); ringed(x, y, R * .93, 1.8, [120, 112, 96]);
    for (let i = 0; i <= 20; i++) { const a = -140 + i * 14; stroke([at(x, y, R * .84, a), at(x, y, R * (i % 5 ? .76 : .68), a)], i % 5 ? 1.8 : 3.4, i > 10 ? COPPER : BONE); }
    words('F', ...at(x, y, R * .76, -160), 15, BONE, .18); words('R', ...at(x, y, R * .76, 160), 15, COPPER, .18);
  }

  // ---- plates, labels and stickers
  {
    const [x, y, w, h] = field('plaque', [150, 146, 134], SATIN);
    rect(x + 4, y + 4, w - 8, h - 8, [14, 24, 28]); crests(x + 14, y + 10, 48, 44, [BONE, COPPER, TIDE.foam]);
    words('TIDEBREAKER', x + 178, y + 27, 21, BONE, .17, .16); words('SEVEN SWINGS', x + 136, y + 52, 11, COPPER, .16, .16); words('07', x + 268, y + 52, 13, BONE, .18);
  }
  { // pad on the shoulder belts, the word runs along the belt
    const [x, y, w, h] = field('pad', [22, 25, 27], CLOTH);
    frame(x + 7, y + 7, w - 14, h - 14, 2, [150, 74, 34], 10); crests(x + 16, y + 28, 52, 52, [BONE, COPPER, TIDE.foam]); words('TIDE', x + 148, y + h / 2, 42, BONE, .22, .16);
  }
  { const [x, y, w, h] = field('tag', [22, 25, 27], CLOTH); frame(x + 4, y + 4, w - 8, h - 8, 2, COPPER, 6); words('TIDE', x + 126, y + h / 2, 28, BONE, .2, .16); crests(x + 18, y + 9, 44, 32, [BONE, COPPER, TIDE.foam]); }
  { // label round the extinguisher
    const [x, y, w, h] = field('fire', [214, 206, 188], SATIN);
    rect(x, y, w, 24, INK); rect(x, y + h - 16, w, 16, COPPER); words('EBB TIDE', x + w / 2, y + 12, 13, BONE, .17, .16);
    words('FIRE', x + w * .30, y + 58, 40, RED, .22); for (const [i, s] of ['PULL PIN', 'AIM LOW', 'SQUEEZE'].entries()) { disc(x + w * .60, y + 42 + i * 18, 6.5, INK); words(String(i + 1), x + w * .60, y + 42 + i * 18, 8, BONE, .18); words(s, x + w * .80, y + 42 + i * 18, 10, INK, .17); }
    for (let i = 0; i < 4; i++) rect(x + w * .10, y + 86 + i * 6, w * (i === 3 ? .24 : .40), 2, [120, 114, 100]);
  }
  { const [x, y, w, h] = field('yard', [14, 24, 28]); frame(x + 4, y + 4, w - 8, h - 8, 1.6, BONE, 6); words('DRIFT YARD', x + w / 2, y + h / 2, 15, BONE, .17, .16); }
  { // electric spark in a triangle: the main switch is behind it
    const [x, y, w, h] = field('spark', [14, 24, 28]), a = x + w / 2; fill([[a, y + 4], [a + 26, y + h - 5], [a - 26, y + h - 5]], [22, 88, 150]); fill([[a + 4, y + 12], [a - 9, y + 30], [a - 1, y + 30], [a - 5, y + 41], [a + 9, y + 24], [a + 1, y + 24]], BONE);
  }
  { const [x, y, w, h] = field('pull', COPPER); fill([[x + 12, y + h / 2], [x + 44, y + 9], [x + 44, y + 20], [x + 70, y + 20], [x + 70, y + h - 20], [x + 44, y + h - 20], [x + 44, y + h - 9]], INK); words('PULL', x + 130, y + h / 2, 27, INK, .2); }
  { // up and down for the lever: forward is down a gear
const [x, y, w, h] = field('arrows', [15, 17, 19], SATIN), a = x + w / 2; frame(x + 5, y + 5, w - 10, h - 10, 1.6, [120, 112, 96], 7); words('-', a, y + 34, 34, BONE, .2); crest(a - 19, y + h / 2 + 12, 38, 24, TIDE.foam); words('+', a, y + h - 34, 34, COPPER, .2);
  }
  { const [x, y, R] = middle('knob'); field('knob', [150, 76, 36]); ringed(x, y, R * .84, 3, INK); fill([[x, y - R * .66], [x + R * .26, y - R * .28], [x - R * .26, y - R * .28]], INK); fill([[x, y + R * .66], [x - R * .26, y + R * .28], [x + R * .26, y + R * .28]], INK); words('N', x, y, R * .42, INK, .2); }
  { const [x, y, w, h] = field('door', [15, 16, 18]); words('TIDEBREAKER', x + w / 2, y + 22, 16, BONE, .18, .16); stroke([[x + 12, y + 38], [x + w - 12, y + 38]], 1.8, COPPER); words('KEEP CLEAR', x + w / 2, y + 49, 8, [150, 146, 134]); }
  { const [x, y, w, h] = field('seven', BONE, SATIN); crests(x + 10, y + 12, 58, 58, [INK, COPPER, TIDE.foam]); words('07', x + 118, y + h / 2, 50, INK, .22, .16); }
  { const [x, y, R] = middle('cut'); field('cut', [15, 17, 19], SATIN); ringed(x, y, R * .88, 3, RED); words('OFF', x - R * .35, y - R * .47, 10, BONE, .19); words('ON', x + R * .38, y - R * .47, 10, BONE, .19); }

  // ---- labels in the footwells, on the engine computer, the radio and the panel ----
  { const [x, y, w, h] = field('ecu', [176, 170, 154], SATIN); rect(x + 4, y + 4, w - 8, h - 8, [14, 24, 28]); crests(x + 12, y + 14, 52, 50, [BONE, COPPER, TIDE.foam]); words('TIDE', x + 128, y + 30, 32, BONE, .2, .16); words('ENGINE CONTROL', x + 158, y + 62, 11.5, COPPER, .17); words('07', x + 218, y + 30, 26, COPPER, .2, .16); }
  { // what the driver has to keep in mind, on a small plate of its own
    const [x, y, w, h] = field('limits', PAPER, MATT); rect(x, y, w, 20, INK); words('LIMITS', x + w / 2, y + 10, 11, BONE, .17);
    [['SHIFT', '7800'], ['WATER', '105 C'], ['OIL', '2 BAR']].forEach(([a, b], i) => { words(a, x + 40, y + 32 + i * 18, 11, INK, .18); words(b, x + 122, y + 32 + i * 18, 11.5, i ? INK : RED, .19); if (i) rect(x + 8, y + 23 + i * 18, w - 16, 1.2, [150, 140, 116]); });
  }
  { const [x, y, w, h] = field('hot', [196, 92, 36], SATIN), a = x + w / 2; fill([[a, y + 8], [a + 30, y + 58], [a - 30, y + 58]], INK); for (const k of [-10, 0, 10]) stroke([[a + k, y + 52], [a + k - 3, y + 45], [a + k + 3, y + 39], [a + k, y + 32]], 3, COPPER); words('HOT', a, y + 71, 14, INK, .2); }
  { // the radio: a small window, a row of dots for the voice and three keys
    const [x, y, w, h] = field('radio', [15, 17, 19], SATIN); rect(x + 14, y + 14, w - 28, 62, NIGHT); frame(x + 14, y + 14, w - 28, 62, 2, [120, 112, 96], 6); words('YARD', x + 50, y + 28, 11, [128, 134, 130], .16); words('CH', x + 34, y + 56, 13, [128, 134, 130], .16);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 11 - j; i++) disc(x + 30 + i * 9 + j * 4.5, y + 112 + j * 11, 3, [78, 82, 86]);
    words('DRIFT YARD', x + w / 2, y + 90, 10, COPPER, .17, .16); words('RADIO', x + w / 2, y + 167, 9, [150, 146, 134], .16);
  }
  { const [x, y, w, h] = field('fuses', [15, 17, 19], SATIN); ['ECU', 'FAN', 'LAMP', 'PUMP', 'SPARE'].forEach((t, i) => words(t, x + [17, 45, 76, 111, 149][i], y + h / 2, 7, BONE, .17)); }
  for (const [name, t] of [['fluidC', 'CLUTCH'], ['fluidF', 'BRAKE F'], ['fluidR', 'BRAKE R']]) { const [x, y, w, h] = field(name, [214, 206, 188], SATIN); rect(x, y, w, 5, name === 'fluidC' ? TIDE.foam : COPPER); words(t, x + w / 2, y + 16.5, name === 'fluidC' ? 9.5 : 8.6, INK, .19); }
  for (const [name, t] of [['plugA', 'A'], ['plugB', 'B']]) { const [x, y, w, h] = field(name, BONE, SATIN); words(t, x + w / 2, y + h / 2, 17, INK, .2); }
  { const [x, y, w, h] = field('cell', [214, 206, 188], SATIN); rect(x, y, w, 20, INK); words('EBB TIDE', x + w / 2, y + 10, 11, BONE, .17, .16); words('FUEL 45 L', x + w / 2, y + 38, 19, INK, .2); rect(x, y + h - 18, w, 18, COPPER); words('NO SMOKING', x + w / 2, y + h - 9, 10, INK, .19); }
  { // a strip of cloth tape with a note by hand
    const [x, y, w, h] = field('tape', [206, 192, 158], MATT); for (let i = 0; i < 40; i++) rect(x + i * 8.4, y, 1, h, [194, 180, 146]); words('FLICK LATE', x + 82, y + 19, 15, [22, 40, 92], .15, .22); words('LOOK FAR', x + 246, y + 17, 15, [22, 40, 92], .15, .22); stroke([[x + 176, y + 30], [x + 296, y + 28]], 2, [22, 40, 92]);
  }
  { // the rear bumper: the paint of the sides with its flakes, and the bands of the sides run out in it. Their first points lie on the seam.
    const [x, y, w, h] = cells.tail, G = 256, grain = new Float32Array(G * G), at = (a, b) => grain[(b & 255) * G + (a & 255)], soft = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    let seed = 4711; for (let i = 0; i < grain.length; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; grain[i] = ((seed >>> 8) ^ (seed >>> 19)) / 16777216 % 1; }
    // No flakes at the upper edge, where the plain boot lid begins, and none round the word, which has a plain ground.
    const much = (a, b) => { const X = Math.abs(a - x - 564) / 800, Y = .835 - (b - y - 8) / 800; return soft(.825, .770, Y) * (1 - soft(.205, .170, X) * soft(.555, .530, Y)); };
    const flaked = c => (a, b) => { a |= 0; b |= 0; const f = much(a, b), n = at(a, b), m = at(a * 7 + 131, b * 5 + 77) > .972 ? n * f : 0, k = 1 + f * (.17 * (n - .5) - .012) + m * .42; return c.map((v, i) => Math.min(255, (v + ([70, 150, 160][i] - v) * m * .10) * k)); };
    fill([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], flaked(TIDE.base));
    const both = (points, c) => { for (const k of [1, -1]) fill(points.map(([a, b]) => tailSpot(k * a, b)), c); };
    both([[.640, .617], [.5656, .617], [.515, .596], [.430, .541], [.262, .4445], [.262, .40], [.640, .40]], flaked(TIDE.deep));
    both([[.640, .6065], [.5692, .6065], [.514, .5835], [.360, .4925], [.515, .5795], [.5705, .6030], [.640, .6030]], TIDE.deep.map((v, i) => v + (TIDE.foam[i] - v) * .42));
    both([[.640, .7125], [.5295, .7125], [.470, .7100], [.372, .6930], [.500, .6660], [.5656, .6170], [.640, .6170]], TIDE.copper);
    both([[.640, .800], [.470, .800], [.440, .7560], [.335, .7290], [.460, .7185], [.5295, .7125], [.640, .7125]], BONE);
    for (const [a, b, s, c] of [[.352, .7000, .021, BONE], [.306, .6930, .015, COPPER], [.268, .7030, .011, TIDE.foam], [.352, .5230, .017, COPPER], [.305, .5180, .012, TIDE.foam], [.262, .5350, .009, BONE]])
      both([[a, b], [a - s * 1.9, b + s * .55], [a - s * .7, b - s * .30]], c); // spray in front of the points
  }
  { // a row of our waves, thin on the ground of the carbon
    const [x, y, w, h] = field('wave', [15, 17, 19]); for (let i = 0; i < 5; i++) crest(x + 8 + i * 63, y + h * .78, 62, h * (.30 + .09 * i), [BONE, COPPER, TIDE.foam, COPPER, BONE][i]);
  }
}
module.exports = { cells, draw, tailSpot, PANEL, HIDE, DISPLAY, SEGMENTS, ON };
