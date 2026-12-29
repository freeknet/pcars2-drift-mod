// Small pictures for the Supra cabin, drawn on a free strip of the paint sheet (x 2072 to 4090, y 1950 to 2230).
'use strict';
const cells = { // name: [x, y, width, height]
  tacho: [2072, 1950, 180, 180], speed: [2256, 1950, 180, 180], levels: [2440, 1950, 180, 180],
  boost: [2626, 1950, 136, 136], oilTemp: [2766, 1950, 136, 136], oilPress: [2906, 1950, 136, 136],
  exhaust: [3046, 1950, 136, 136], volts: [3186, 1950, 136, 136], air: [3910, 2046, 136, 136],
  modes: [3330, 1950, 300, 62], flaps: [3330, 2016, 300, 62],
  warmth: [3638, 1950, 128, 128], blower: [3770, 1950, 128, 128],
  clock: [3904, 1950, 184, 44], hazard: [3904, 1998, 60, 44], horn: [3970, 1998, 44, 44], turn: [4020, 1998, 44, 44],
  screen: [2072, 2134, 172, 96], pad: [2250, 2134, 300, 96], timer: [2556, 2134, 150, 44], box: [2556, 2182, 150, 46],
  bottle: [2712, 2092, 420, 138], gears: [3140, 2092, 76, 76], windows: [3220, 2092, 120, 60]
};
const PAPER = [222, 224, 222], INK = [24, 25, 28], RED = [196, 28, 22], PALE = [214, 218, 214], NIGHT = [12, 13, 15];
const GREEN = [196, 196, 116]; // the pale yellow-green print of the climate buttons
const TAU = Math.PI * 2, rad = a => a * TAU / 360;

function draw({ fill, text }) {
  const rect = (x, y, w, h, c) => fill([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], c);
  const field = (name, c) => rect(...cells[name], c);
  // text() starts at the left edge, so the width of the words has to be known: 5.6 of 6 units per letter.
  const words = (s, x, y, h, c, weight = .15) => text(s, x - (s.length * 5.6 - 1.6) * h / 12, y - h / 2, h, c, { weight, slant: 0 });
  const stroke = (points, w, c) => {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1], [x, y] = points[i], l = Math.hypot(x - a, y - b) || 1, p = (b - y) / l * w / 2, q = (x - a) / l * w / 2;
      fill([[a + p, b + q], [x + p, y + q], [x - p, y - q], [a - p, b - q]], c);
    }
  };
  // Angles run clockwise from twelve o'clock, as on a gauge.
  const at = (x, y, r, a) => [x + r * Math.sin(rad(a)), y - r * Math.cos(rad(a))];
  const arc = (x, y, r, w, from, to, c, n = 24) => {
    const side = q => Array.from({ length: n + 1 }, (_, i) => at(x, y, q, from + (to - from) * i / n));
    fill([...side(r + w / 2), ...side(r - w / 2).reverse()], c);
  };
  const disc = (x, y, r, c) => fill(Array.from({ length: 28 }, (_, i) => at(x, y, r, i * 360 / 28)), c);
  const ticks = (x, y, r, from, to, big, small, c, long = .13) => {
    for (let i = 0; i <= big * small; i++) {
      const main = i % small === 0, a = from + (to - from) * i / (big * small);
      stroke([at(x, y, r, a), at(x, y, r * (1 - (main ? long : long * .55)), a)], r * (main ? .032 : .018), c);
    }
  };
  const middle = name => { const [x, y, w, h] = cells[name]; return [x + w / 2, y + h / 2, w / 2]; };
  function gauge(name, { from = -125, to = 125, big, small = 5, labels, size = .17, ring = .66, paper = PAPER, ink = INK, red, title, sub, maker, makerAt = .3, makerSize = .1 }) {
    const [x, y, R] = middle(name), r = R * .93;
    field(name, paper);
    if (red) arc(x, y, r * .95, r * .08, ...red, RED);
    ticks(x, y, r, from, to, big, small, ink);
    labels.forEach((s, i) => s !== '' && words(String(s), ...at(x, y, r * ring, from + (to - from) * i / (labels.length - 1)), r * size, ink, .16));
    if (title) words(title, x, y + r * .42, r * .13, ink, .15);
    if (sub) words(sub, x, y + r * .60, r * .10, ink, .14);
    if (maker) words(maker, x, y - r * makerAt, r * makerSize, ink, .17);
  }
  // The three factory dials: white faces with black print, the kilometres in red.
  gauge('tacho', { big: 8, labels: [0, 1, 2, 3, 4, 5, 6, 7, 8], size: .2, red: [88, 125], sub: 'X1000 RPM' });
  gauge('speed', { big: 8, small: 4, labels: [0, 20, 40, 60, 80, 100, 120, 140, 160], size: .145, ring: .70, sub: 'MPH' });
  {
    const [x, y, R] = middle('speed');
    [0, 40, 80, 120, 160, 200, 240].forEach((s, i) => words(String(s), ...at(x, y, R * .42, -120 + i * 38), R * .085, RED, .16));
  }
  {
    const [x, y, R] = middle('levels'), r = R * .93;
    field('levels', PAPER);
    ticks(x, y, r, -38, 72, 4, 5, INK);
    words('F', ...at(x, y, r * .68, -38), r * .2, INK, .17); words('E', ...at(x, y, r * .68, 72), r * .2, INK, .17);
    ticks(x, y, r, -96, -152, 3, 2, INK); arc(x, y, r * .95, r * .08, -96, -108, RED);
    words('H', ...at(x, y, r * .68, -98), r * .2, INK, .17); words('C', ...at(x, y, r * .68, -150), r * .2, INK, .17);
    words('UNLEADED', x + r * .30, y + r * .34, r * .095, INK); words('FUEL ONLY', x + r * .30, y + r * .48, r * .095, INK);

    const [a, b] = at(x, y, r * .5, -20); rect(a - 5, b - 6, 7, 12, INK); rect(a - 4, b - 4, 5, 4, PAPER); stroke([[a + 3, b - 4], [a + 6, b - 1], [a + 6, b + 5]], 1.6, INK); // fuel pump
  }
  // The three meters on the passenger side and the one on the windscreen pillar.
  const meter = { size: .15, ring: .68, maker: 'GREDDY' };
  gauge('boost', { ...meter, big: 5, small: 4, labels: ['500', '0', '0.5', '1.0', '1.5', '2.0'], red: [95, 125], title: 'TURBO', sub: 'KG/CM2' });
  gauge('oilTemp', { ...meter, size: .135, big: 6, small: 4, labels: [30, 50, 70, 90, 110, 130, 150], red: [100, 125], title: 'TEMP', sub: 'OIL C' });
  gauge('oilPress', { ...meter, big: 5, small: 4, labels: [0, '2.0', '4.0', '6.0', '8.0', '10'], title: 'PRESS', sub: 'OIL' });
  gauge('exhaust', { ...meter, size: .16, big: 9, small: 2, labels: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(String), red: [62, 125], title: 'EXT', sub: 'TEMP' });
  gauge('volts', { size: .2, ring: .64, big: 5, small: 4, labels: [0, 20, 40, 60, 80, 100], paper: NIGHT, ink: PALE, title: 'PSI', maker: 'AUTO METER', makerAt: -.22, makerSize: .08 });
  gauge('air', { size: .2, ring: .64, big: 4, small: 4, labels: [8, 10, 12, 14, 16], paper: NIGHT, ink: PALE, title: 'VOLTS', maker: 'AUTO METER', makerAt: -.22, makerSize: .08 });

  // Climate buttons: two strips, pale signs on black, with a thin gap between two buttons.
  const strip = (name, edges, signs) => {
    const [x, y, w, h] = cells[name]; field(name, NIGHT);
    edges.slice(1).forEach((e, i) => {
      const a = x + 3 + edges[i] * (w - 6) + 2, b = x + 3 + e * (w - 6) - 2;
      rect(a, y + 17, b - a, h - 21, [19, 20, 22]); rect(a, y + 17, b - a, 2, [46, 48, 52]);
      rect((a + b) / 2 - 5, y + 7, 10, 4, [70, 62, 48]);
      signs[i]((a + b) / 2, y + 17 + (h - 21) / 2);
    });
  };
  const fan = (x, y, r, c) => { for (let i = 0; i < 4; i++) fill([[x, y], at(x, y, r, i * 90 - 8), at(x, y, r * 1.05, i * 90 + 22), at(x, y, r * .8, i * 90 + 50)], c); };
  const glass = (x, y, c) => { stroke([[x - 11, y - 6], [x + 11, y - 6], [x + 8, y + 5], [x - 8, y + 5], [x - 11, y - 6]], 1.8, c); for (const k of [-4, 0, 4]) stroke([[x + k, y + 9], [x + k + 1.5, y + 3], [x + k - 1, y - 1], [x + k, y - 4]], 1.5, c); };
  const man = (x, y, c, down, up) => { disc(x + 5, y - 8, 2.6, c); stroke([[x + 5, y - 4], [x + 3, y + 3], [x - 4, y + 4], [x - 7, y + 10]], 2.6, c); if (up) stroke([[x - 14, y - 6], [x - 3, y - 6], [x - 6, y - 9]], 1.8, c); if (down) stroke([[x - 16, y + 2], [x - 10, y + 7], [x - 14, y + 8]], 1.8, c); };
  const car = (x, y, c, shut) => { stroke([[x - 14, y + 5], [x - 14, y], [x - 7, y - 1], [x - 3, y - 6], [x + 6, y - 6], [x + 10, y], [x + 14, y + 1], [x + 14, y + 5], [x - 14, y + 5]], 1.6, c); stroke(shut ? [[x - 5, y - 2], [x + 5, y - 2], [x + 5, y + 2], [x - 2, y + 2]] : [[x - 15, y - 8], [x + 4, y + 2]], 1.6, c); };
  strip('modes', [0, .21, .50, .79, 1], [(x, y) => { fan(x, y - 9, 6, GREEN); words('OFF', x, y + 8, 11, GREEN); }, (x, y) => words('AUTO', x, y, 14, GREEN),
    (x, y) => { car(x - 19, y, GREEN, true); car(x + 19, y, GREEN); }, (x, y) => { glass(x, y - 8, GREEN); words('REAR', x, y + 11, 9, GREEN); }]);
  strip('flaps', [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1], [(x, y) => man(x + 3, y, GREEN, 0, 1), (x, y) => man(x + 3, y, GREEN, 1, 1), (x, y) => man(x + 3, y, GREEN, 1, 0),
    (x, y) => { man(x + 6, y + 3, GREEN, 1, 0); stroke([[x - 14, y - 10], [x - 2, y - 10], [x - 4, y - 3], [x - 12, y - 3], [x - 14, y - 10]], 1.5, GREEN); }, (x, y) => glass(x, y, GREEN), (x, y) => words('A/C', x, y, 12, GREEN)]);
  // The varnish of the paint makes every picture a little lighter, so black things are drawn almost black.
  const scale = name => { const [x, y, R] = middle(name); field(name, [7, 8, 9]); return [x, y, R]; };
  {
    const [x, y, R] = scale('warmth');
    for (let i = 0; i <= 10; i++) if (i % 5) stroke([at(x, y, R * .88, -105 + i * 21), at(x, y, R * .72, -105 + i * 21)], 3, PALE);
    words('65', ...at(x, y, R * .70, -90), 11, PALE); words('75', ...at(x, y, R * .74, 0), 11, PALE); words('85', ...at(x, y, R * .70, 90), 11, PALE); words('TEMP', x, y + R * .70, 11, PALE);
  }
  {
    const [x, y, R] = scale('blower');
    for (let i = 0; i <= 6; i++) stroke([at(x, y, R * .88, -84 + i * 28), at(x, y, R * .68, -84 + i * 28)], 4 + i, PALE);
    words('LO', ...at(x, y, R * .70, -118), 11, PALE); words('HI', ...at(x, y, R * .70, 118), 11, PALE); fan(x, y + R * .70, 9, PALE);
  }
  field('clock', NIGHT);
  {
    const [x, y, w, h] = cells.clock; rect(x + 4, y + 5, w - 8, h - 10, [22, 10, 10]);
    words('10.35', x + w * .36, y + h / 2, 22, [226, 58, 34], .15); words('PASSENGER', x + w * .80, y + h * .36, 7, [150, 60, 40]); words('BELT', x + w * .80, y + h * .66, 7, [150, 60, 40]);
  }
  field('hazard', [20, 21, 23]);
  { const [x, y, w, h] = cells.hazard, m = [x + w / 2, y + h / 2 + 3]; for (const [r, k] of [[17, 3], [9, 2.4]]) stroke([0, 120, 240, 0].map(a => at(...m, r, a)), k, [214, 40, 28]); }
  field('horn', [44, 46, 49]);
  { const [x, y, w, h] = cells.horn, a = x + w / 2, b = y + h / 2; fill([[a - 13, b - 9], [a + 2, b - 3], [a + 2, b + 4], [a - 13, b + 9]], PALE); stroke([[a, b], [a + 14, b], [a + 14, b + 7], [a - 2, b + 7]], 3, PALE); }
  field('turn', [9, 10, 11]);
  { const [x, y, w, h] = cells.turn, a = x + w / 2, b = y + h / 2; arc(a, b, 9, 4, 80, 370, PALE); fill([[a + 1, b - 15], [a + 9, b - 8], [a, b - 2]], PALE); }

  // The big screen of the radio: a dark glass with the station, a row of level bars and touch keys at the left edge.
  field('screen', [9, 11, 15]);
  {
    const [x, y, w, h] = cells.screen;
    for (let i = 0; i < 8; i++) rect(x + 22, y + 6 + i * 10, w - 28, 10, [12 + i, 18 + i * 2, 30 + i * 4]);
    [3, 5, 8, 7, 9, 6, 7, 10, 8, 5, 6, 8, 6, 4, 5, 3, 2].forEach((n, i) => { for (let k = 0; k < n; k++) rect(x + 29 + i * 8, y + 78 - k * 4, 6, 3, k > 7 ? [150, 70, 60] : [44 + k * 6, 88 + k * 8, 138 + k * 6]); });
    for (let i = 0; i < 5; i++) rect(x + 9, y + 12 + i * 16, 6, 3, [96, 104, 112]);
    words('98.7', x + 47, y + 21, 17, [196, 208, 220]); words('FM', x + 87, y + 24, 8, [130, 148, 168]); words('10.35', x + w - 28, y + 14, 8, [130, 148, 168]);
  }
  field('timer', [150, 154, 160]);
  { const [x, y, w, h] = cells.timer; rect(x + 28, y + 9, w - 62, h - 18, [18, 60, 150]); rect(x + 34, y + 14, w - 74, h - 28, [120, 168, 232]); for (const a of [14, w - 22, w - 9]) { disc(x + a, y + h / 2, 5.5, [70, 74, 80]); disc(x + a, y + h / 2, 3, [196, 200, 204]); } }
  field('box', NIGHT);
  { const [x, y, w, h] = cells.box; words('BOOST', x + 32, y + 11, 8, PALE); for (const a of [66, 88, 110, 132]) { disc(x + a, y + 27, 8, [54, 57, 61]); stroke([[x + a, y + 27], [x + a + 3, y + 20]], 2, PALE); } rect(x + 12, y + 22, 14, 10, [150, 20, 18]); rect(x + 34, y + 22, 14, 10, [54, 57, 61]); }

  field('pad', [22, 23, 26]);
  { const [x, y, w, h] = cells.pad; for (const k of [7, h - 9]) for (let i = 0; i < 24; i++) rect(x + 8 + i * 12, y + k, 7, 2, [150, 154, 158]); words('SPARCO', x + w / 2, y + h / 2, 40, [226, 228, 230], .19); }

  // The label of the nitrous bottles: cream paper with two blue bands. The three letters are on the car's livery as well.
  field('bottle', [206, 188, 138]);
  {
    const [x, y, w, h] = cells.bottle, navy = [30, 44, 104];
    rect(x, y + 5, w, 14, navy); rect(x, y + h - 19, w, 14, navy); words('COMPRESSED GAS', x + w / 2, y + 12, 7, PAPER); words('NITROUS OXIDE', x + w / 2, y + h - 12, 7, PAPER);
    rect(x + w * .30, y + 27, w * .40, h - 54, navy); rect(x + w * .30 + 3, y + 30, w * .40 - 6, h - 60, [226, 214, 176]); words('NOS', x + w / 2, y + h / 2, 52, RED, .25);
    for (const s of [.035, .74]) for (let i = 0; i < 9; i++) rect(x + w * s, y + 32 + i * 9, w * (i % 3 === 2 ? .15 : .22), 3, [96, 84, 62]);
  }
  field('gears', [14, 15, 17]);
  { const [x, y, w, h] = cells.gears, a = x + w / 2, b = y + h / 2; for (const k of [-16, 0, 16]) stroke([[a + k, b - 13], [a + k, b + 13]], 2.4, PALE); stroke([[a - 16, b], [a + 16, b]], 2.4, PALE); ['1', '3', '5'].forEach((s, i) => words(s, a - 16 + i * 16, b - 21, 10, PALE)); ['2', '4', '6'].forEach((s, i) => words(s, a - 16 + i * 16, b + 21, 10, PALE)); }
  field('windows', [16, 17, 19]);
  { const [x, y, w, h] = cells.windows; for (const a of [.25, .75]) { rect(x + w * a - 22, y + 10, 44, h - 20, [40, 42, 46]); stroke([[x + w * a - 9, y + 38], [x + w * a - 9, y + 24], [x + w * a - 3, y + 18], [x + w * a + 9, y + 18], [x + w * a + 9, y + 38], [x + w * a - 9, y + 38]], 2.2, PALE); } }
}
module.exports = { cells, draw };
