// Original artwork for the 1955 crate, reactor, instruments and barcode plate.
// Work in pixels here and let the parts sheet handle the UV margins and mipmaps.
'use strict';
const { blank, text } = require('../../../tools/menu-assets');
const { AREA } = require('./sheet');
const { curve, clamp } = require('./shapes');
const black = [12, 13, 15], white = [226, 225, 218], red = [158, 30, 20];

function canvas(name, background, shine = 55) {
  const [, , w, h] = AREA[name];
  const im = blank(w, h);
  const glow = blank(w, h);
  function rect(x, y, width, height, color, light = false) {
    for (let j = y; j < y + height; j++) for (let i = x; i < x + width; i++) {
      const offset = (j * w + i) * 4;
      im.d.set([...color, 255], offset);
      if (light) glow.d.set(color, offset);
    }
  }
  function label(word, x, y, size, color = white, weight = 0.14) {
    text(im, word, x, y, size, color, { slant: 0, weight });
  }
  function draw(s, t) {
    const offset = 4 * (Math.round(t * (h - 1)) * w + Math.round(s * (w - 1)));
    return { d: im.d.subarray(offset, offset + 3), s: [shine, shine, shine], g: 80,
      e: glow.d.subarray(offset, offset + 3) };
  }
  rect(0, 0, w, h, background);
  return { im, rect, label, draw };
}

// Hand-lettered double script, printed at both ends of the long boards.
function crate(name) {
  const { im, draw } = canvas(name, [179, 127, 68]);
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
    const grain = Math.sin(x * 0.71 + Math.sin(y * 0.032)) * 6 +
      Math.sin(x * 0.124 + Math.sin(y * 0.08)) * 7 + Math.sin(x * 0.032 + y * 0.025) * 8;
    const edge = Math.min(x, y, im.w - 1 - x, im.h - 1 - y);
    const tone = grain + 8 * Math.sin(x * 29 + y * 47) - 31 * Math.exp(-edge / 5)
      + 7 * Math.sin(x * 0.014 + y * 0.006) + 5 * Math.cos(y * 0.67);
    im.d.set([154, 103, 55].map(v => clamp(v + tone, 0, 255)), (y * im.w + x) * 4);
  }
  if (name === 'crate') {
    const strokes = [
      [[6, 28], [15, 14], [34, 10], [44, 19], [35, 34], [18, 36], [26, 23], [10, 73], [1, 86]],
      [[13, 66], [36, 49], [32, 42], [23, 56], [28, 64], [41, 51], [49, 39], [34, 77], [50, 43], [61, 39], [58, 53], [49, 57], [68, 46]],
      [[80, 33], [68, 34], [64, 43], [74, 49], [65, 57], [58, 57], [77, 44], [87, 30], [80, 51], [99, 39]],
      [[111, 27], [94, 36], [90, 58], [112, 55], [124, 43], [148, 34], [168, 34]],
      [[144, 14], [138, 7], [121, 12], [106, 34], [108, 50], [123, 47], [136, 32]],
      [[145, 24], [132, 29], [130, 43], [139, 46], [148, 31], [145, 24], [139, 31], [151, 34], [163, 15], [175, 2], [167, 23], [153, 41], [156, 46], [173, 36]],
      [[188, 23], [176, 26], [166, 41], [173, 45], [187, 24], [181, 44], [194, 38]],
      [[22, 77], [54, 67], [92, 66], [140, 58], [179, 55], [203, 47]]
    ];
    for (const origin of [18, 792]) {
      for (const stroke of strokes) for (const [x, y] of curve(stroke, 18)) {
        const cx = Math.round(origin + x), cy = Math.round(20 + y);
        for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
          if (i * i + j * j <= 10) im.d.set([115, 24, 12], ((cy + j) * im.w + cx + i) * 4);
        }
      }
      for (let y = 22; y < 29; y++) for (let x = 104; x < 111; x++) {
        im.d.set(red, (y * im.w + origin + x) * 4);
      }
    }
  }
  return draw;
}

function perforated(guard) {
  return (s, t) => {
    const u = s * (guard ? 40 : 19), v = t * (guard ? 32 : 9);
    const x = u + (Math.floor(v) % 2) * 0.5;
    const r = Math.hypot(x - Math.floor(x) - 0.5, v - Math.floor(v) - 0.5);
    const glow = guard ? Math.max(0, 1 - Math.abs(t - 0.35) * 13) ** 2 : 0.67 + 0.23 * Math.cos(9 * s);
    const light = r < 0.29 ? glow : 0;
    const metal = r > 0.37 ? 1 : r > 0.28 ? 0.54 : 0.1;
    return { d: [139, 140, 141].map(c => c * metal + light * 85),
      s: [178, 178, 169].map(c => c * metal), g: 145, e: [255, 193, 107].map(c => c * light) };
  };
}

function reactor() {
  const { label, rect, draw } = canvas('reactor', white, 66);
  label('MR. FUSION', 15, 12, 52, black, 0.23);
  rect(10, 74, 492, 5, black);
  label('HOME ENERGY REACTOR', 13, 86, 25, black);
  return draw;
}

function warning() {
  const { label, rect, draw } = canvas('warning', [178, 21, 18]);
  rect(8, 7, 496, 114, white);
  rect(12, 11, 488, 106, [179, 24, 20]);
  label('DISCONNECT CAPACITOR', 35, 21, 23, white, 0.18);
  label('DRIVE BEFORE OPENING', 35, 68, 23, white, 0.18);
  return draw;
}

function fluxLabel() {
  const c = canvas('fluxLabel', [137, 35, 30]);
  c.label('SHIELD EYES FROM LIGHT', 15, 50, 23, white, 0.23);
  return c.draw;
}

// Seven-segment LEDs, with unlit segments visible behind the smoked covers.
function display(c, value, x, y, color, size) {
  const digits = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
  const active = { ...digits, S: 'acdfg', E: 'adefg', P: 'abefg', N: 'ceg', O: 'abcdef', V: 'cde' };
  const segments = [[1, 0, 6, 1], [7, 1, 1, 5], [7, 7, 1, 5], [1, 12, 6, 1],
    [0, 7, 1, 5], [0, 1, 1, 5], [1, 6, 6, 1]];
  for (const char of value) {
    for (const [i, [dx, dy, w, h]] of segments.entries()) {
      const on = active[char].includes('abcdefg'[i]);
      const fill = on ? color : [34, 34, 33];
      const horizontal = w > h;
      for (let j = 0; j < h * size; j++) {
        const inset = horizontal ? Math.max(0, Math.floor(size / 2) - Math.min(j, size - j - 1)) : 0;
        const skew = Math.round((12 * size - dy * size - j) * 0.092);
        c.rect(x + dx * size + inset + skew, y + dy * size + j, w * size - 2 * inset, 1, fill, on);
      }
    }
    x += 10 * size;
  }
}

function timeCircuits() {
  const c = canvas('timeCircuits', [155, 156, 155], 88);
  const rows = [
    ['DESTINATION TIME', 'SEP 02 1885 08 00', [255, 39, 19]],
    ['PRESENT TIME', 'NOV 16 1955 10 00', [44, 255, 128]],
    ['LAST TIME DEPARTED', 'NOV 12 1955 09 44', [255, 169, 28]]
  ];
  for (const [i, [caption, date, color]] of rows.entries()) {
    const y = 5 + 83 * i;
    c.rect(10, y, 1004, 77, [166, 168, 168]);
    for (const [j, name] of ['MONTH', 'DAY', 'YEAR', 'HOUR', 'MIN'].entries()) {
      const x = [24, 232, 372, 686, 866][j];
      const size = [137, 98, 179, 99, 99][j];
      c.rect(x - 10, y + 15, size, 55, black);
      const offset = Math.round((size - name.length * 11) / 2);
      c.rect(x + offset - 14, y + 1, name.length * 11 + 10, 14, [148, 17, 14]);
      c.label(name, x + offset - 8, y + 3, 11, white, 0.2);
      display(c, date.split(' ')[j], x, y + 17, color, 4);
    }
    for (const [j, period] of ['AM', 'PM'].entries()) {
      const top = y + 15 + j * 28;
      c.rect(594, top, 33, 12, [148, 17, 14]);
      c.label(period, 600, top + 1, 10, white, 0.19);
      c.rect(605, top + 15, 9, 9, j === (i === 2 ? 1 : 0) ? color : black, j === (i === 2 ? 1 : 0));
    }
    for (const dy of [32, 54]) c.rect(815, y + dy, 7, 7, color, true);
    const left = 512 - Math.round(caption.length * 5);
    c.rect(left - 7, y + 69, caption.length * 10 + 14, 13, [27, 28, 29]);
    c.label(caption, left, y + 70, 10, white, 0.2);
  }
  return c.draw;
}

function speed() {
  const c = canvas('speed', black);
  c.rect(8, 6, 66, 116, [39, 41, 42]);
  c.label('SET', 18, 13, 17);
  c.label('TO', 22, 45, 18);
  c.rect(12, 76, 53, 38, [151, 18, 10]);
  c.label('88', 18, 83, 21, white);
  display(c, '00', 87, 10, [255, 45, 15], 8);
  return c.draw;
}

function keypad() {
  const c = canvas('keypad', [70, 82, 72]);
  for (let i = 0; i < 12; i++) {
    const x = 7 + (i % 3) * 84, y = 4 + Math.floor(i / 3) * 31;
    c.rect(x, y, 74, 27, [199, 193, 165]);
    c.label('123456789C0E'[i], x + 31, y + 5, 17, black);
  }
  return c.draw;
}

function meter(s, t) {
  const x = 2 * s - 1, y = 2 * t - 1, r = Math.hypot(x, y), angle = Math.atan2(x, -y);
  const tick = r > 0.69 && r < 0.86 && Math.abs(angle) < 2.25 && Math.cos(angle * 28) > 0.81;
  const needle = y < 0 && r < 0.74 && Math.abs(x + y * 0.31) < 0.022;
  return { d: needle ? red : tick || r < 0.085 ? black : r > 0.92 ? [71, 73, 76] : white,
    s: [61, 61, 61], g: 110 };
}

// Each plate occupies a quarter of the strip. The labels are on separate
// metal tags, so they stay sharp when viewed from the driver's seat.
function instruments() {
  const c = canvas('instruments', [33, 34, 34], 55);
  for (const [i, label] of ['BATTERY', 'PERCENT', 'PLUTONIUM CHAMBER', 'ROENTGENS'].entries()) {
    const start = 128 * i;
    const size = i === 2 ? 7 : 12;
    const x = start + Math.round((128 - label.length * size) / 2);
    c.rect(start + 2, 3, 124, 122, i === 3 ? [214, 208, 187] : [32, 33, 34]);
    c.label(label, x, i < 2 ? 24 : 54, size, i === 3 ? black : white, 0.17);
    if (i < 2) c.label(i ? 'POWER' : 'CHARGE', start + (i ? 34 : 29), 74, 12, white, 0.17);
  }
  return c.draw;
}

function plateRear() {
  const c = canvas('plateRear', [202, 69, 32], 47);
  c.rect(5, 4, 502, 120, [228, 191, 130]);
  c.rect(8, 7, 496, 114, [198, 64, 27]);
  c.label('2015', 28, 11, 12);
  c.label('CALIFORNIA', 180, 10, 14);
  const widths = [2, 3, 4, 2, 1, 4, 2, 2, 1, 2, 1, 3, 2, 1, 1, 4, 2, 3, 1, 2, 1, 4, 1, 2, 1, 2, 1, 2, 1, 3];
  let x = 39;
  for (const [i, width] of widths.entries()) {
    if (i % 2 === 0) c.rect(x, 30, width * 7, 63, white);
    x += width * 7;
  }
  c.label('1 9 8 5 1 0 2 6', 133, 99, 14);
  return c.draw;
}

module.exports = { crate: crate('crate'), timber: crate('timber'), reactor: reactor(),
  warning: warning(), timeCircuits: timeCircuits(), speed: speed(), keypad: keypad(), meter,
  instruments: instruments(), plateRear: plateRear(),
  guard: perforated(true), hoodVent: perforated(false), fluxLabel: fluxLabel() };
