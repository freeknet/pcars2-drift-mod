// Small pictures for the cabin of Tidebreaker, drawn on a free strip of the paint sheet (x 2072 to 4090, y 1950 to 2230).
'use strict';
const cells = { // name: [x, y, width, height]
  tacho: [2072, 1950, 228, 228], speed: [2304, 1950, 160, 160], water: [2468, 1950, 160, 160], boost: [2632, 1950, 150, 150], oil: [2786, 1950, 150, 150],
  yard: [2072, 2182, 152, 48], spark: [2228, 2182, 72, 48],
  hide: [2304, 2114, 116, 116], strap: [2424, 2114, 60, 116], left: [2488, 2114, 140, 116],
  fire: [2632, 2104, 304, 126], display: [2940, 1950, 440, 90], plaque: [2940, 2044, 300, 70], pad: [2940, 2118, 240, 112],
  arrows: [3244, 2044, 136, 66], tag: [3184, 2118, 196, 52], pull: [3184, 2174, 196, 56],
  panel: [3384, 1950, 380, 250], bone: [3384, 2204, 380, 26],
  knob: [3902, 1950, 92, 92], bias: [3768, 2084, 146, 146], door: [3918, 2084, 172, 60], seven: [3918, 2148, 172, 82], cut: [3998, 1950, 92, 92]
};
// Where the switches stand on their plate: [across, down, label]. The cabin puts the solid parts on the same places.
const PANEL = {
  guards: [[.125, .345, 'FUEL'], [.315, .345, 'PUMP'], [.505, .345, 'FAN'], [.695, .345, 'IGN']],
  toggles: [[.105, .755, 'LAMP'], [.263, .755, 'RAIN'], [.421, .755, 'WIPE'], [.579, .755, 'HEAT'], [.737, .755, 'COOL'], [.895, .755, 'PIT']],
  start: [.885, .345]
};
// Leather with holes: one hole every `pitch` pixels, which is `metres` on the seat. The field has so many columns and rows of them.
const HIDE = { pitch: 10, metres: .0062, cols: 11, rows: 11 };
// Parts of the display that shine: the row of bars and the gear, as shares of the picture.
const DISPLAY = { bars: 24, from: .030, to: .970, top: .10, foot: .30, gear: [.5, .700, .046, .38] };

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
  function gauge(name, { from = -130, to = 130, big, small = 5, labels, size = .17, ring = .64, red, title, unit }) {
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
    if (title) words(title, x, y + r * .41, r * .105, INK, .17); // in the lower half, where the needle never lies
    if (unit) words(unit, x, y + r * .66, r * .10, INK, .15);
  }
  gauge('tacho', { big: 9, small: 5, labels: range(10, i => i), size: .19, ring: .665, red: [87, 130], unit: 'RPM X1000' });
  gauge('speed', { big: 6, small: 5, labels: [0, 50, 100, 150, 200, 250, 300], size: .15, ring: .62, unit: 'KM/H' });
  gauge('water', { big: 4, small: 4, labels: [40, 60, 80, 100, 120], size: .17, red: [82, 130], title: 'WATER', unit: 'C' });
  gauge('boost', { big: 3, small: 5, labels: ['-1', '0', '1', '2'], size: .19, red: [88, 130], title: 'BOOST', unit: 'BAR' });
  gauge('oil', { big: 4, small: 4, labels: [0, 2, 4, 6, 8], size: .19, title: 'OIL', unit: 'BAR' });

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
    for (const i of range(7, k => k)) words(String(i + 2), x + w * (.05 + .148 * i), y + h * .405, 8, grey);
    frame(x + w * .435, y + h * .46, w * .13, h * .48, 1.6, [80, 60, 44], 5);
    for (const [s, name, value, c] of [[.10, 'WATER', '82', BONE], [.29, 'OIL', '96', BONE], [.70, 'LAP', '58 7', COPPER], [.89, 'FUEL', '31', BONE]]) { words(name, x + w * s, y + h * .555, 9, grey); words(value, x + w * s, y + h * .79, 22, c, .14); }
    rect(x + w * .7065, y + h * .79 + 8, 4, 4, COPPER); // the point in the lap time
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
    const [x, y, w, h] = field('arrows', [15, 17, 19], SATIN); words('-', x + 34, y + h / 2, 30, BONE, .2); words('+', x + w - 34, y + h / 2, 30, COPPER, .2); crest(x + 50, y + 44, 34, 20, TIDE.foam);
  }
  { const [x, y, R] = middle('knob'); field('knob', [150, 76, 36]); ringed(x, y, R * .84, 3, INK); fill([[x, y - R * .66], [x + R * .26, y - R * .28], [x - R * .26, y - R * .28]], INK); fill([[x, y + R * .66], [x - R * .26, y + R * .28], [x + R * .26, y + R * .28]], INK); words('N', x, y, R * .42, INK, .2); }
  { const [x, y, w, h] = field('door', [15, 16, 18]); words('TIDEBREAKER', x + w / 2, y + 22, 16, BONE, .18, .16); stroke([[x + 12, y + 38], [x + w - 12, y + 38]], 1.8, COPPER); words('KEEP CLEAR', x + w / 2, y + 49, 8, [150, 146, 134]); }
  { const [x, y, w, h] = field('seven', BONE, SATIN); crests(x + 10, y + 12, 58, 58, [INK, COPPER, TIDE.foam]); words('07', x + 118, y + h / 2, 50, INK, .22, .16); }
  { const [x, y, R] = middle('cut'); field('cut', [15, 17, 19], SATIN); ringed(x, y, R * .88, 3, RED); words('OFF', x - R * .40, y + R * .55, 9, BONE, .18); words('ON', x + R * .42, y + R * .55, 9, BONE, .18); }
}
module.exports = { cells, draw, PANEL, HIDE, DISPLAY };
