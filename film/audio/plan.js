// What is played when. Only data: score.js turns it into sound, and build/film/score.json tells the picture about it.
// F minor. One bar = 16 steps. Places are samples from the start of the film.
'use strict';
const { BEAT, STEP, BAR } = require('./dsp.js');
const PARTS = [['cold-open', 0], ['build', 4], ['f40', 8], ['liveries', 14], ['rx7', 16], ['delorean', 22], ['map', 28], ['script', 32], ['everything', 36], ['finale', 42], ['end', 46]].map(([name, bar], i, all) => ({ name, bar, bars: (all[i + 1]?.[1] ?? 48) - bar }));
const at = (bar, step = 0) => Math.round(bar * BAR + step * STEP);

// Chords: bass root, and a voicing that moves as little as possible from one to the next. Eb stays without its third, because the motif sings the fourth over it and then falls into the third.
const CHORD = {
  Fm: { root: 29, v: [53, 60, 65, 68, 72] }, Db: { root: 25, v: [53, 61, 65, 68, 72] }, Eb: { root: 27, v: [51, 58, 63, 65, 70] }, C: { root: 24, v: [52, 55, 60, 64, 72] }, Bbm: { root: 34, v: [53, 58, 61, 65, 72] }, Ab: { root: 32, v: [51, 56, 63, 67, 72] },
  FmDb: { root: 29, v: [53, 61, 65, 68, 73] }, FmBb: { root: 29, v: [53, 61, 64, 70, 73] }, FmC: { root: 29, v: [55, 60, 64, 70, 72] }, Cm: { root: 24, v: [55, 58, 63, 67, 72] },
};
const BARS = ('Fm Fm Fm Fm  Fm FmDb FmBb FmC  Fm Fm Db Eb Fm C  Fm Fm  Fm Fm Bbm C Db Eb  Fm Db Ab Eb Db C  Db Ab Bbm Cm  Fm Eb Db C  Fm Fm Db Eb Fm C  Db Eb Fm C  Fm Fm').split(/\s+/);
const chord = bar => CHORD[BARS[Math.floor(bar)]];

// The motif: five notes over two bars. Down a fourth, up a half tone, up a fifth, down a half tone: it opens and does not come home until the last bar of the film.
const MOTIF = [[0, 6, 77], [6, 6, 72], [12, 4, 73], [16, 6, 80], [22, 10, 79]];
const motif = (bar, { fast = 1, up = 0, take = 5, step = 0 } = {}) => MOTIF.slice(0, take).map(([s, l, m], i, all) => ({ at: at(bar, step + s / fast), len: Math.round(l / fast * STEP), midi: m + up, from: i ? all[i - 1][2] + up : 0, i }));
// Second voice on top for the finale, a new one for each half. The last note is E, the leading tone: the highest point of the piece.
const ABOVE = [[80, 77, 77, 84, 82], [80, 80, 77, 84, 88]];

// The kicks, one for each kind of beat. check.js looks for them in the finished file.
const KICK = { build: { len: 0.26, punch: 0.8, click: 0.8, dirt: 1.8 }, half: { len: 0.42, punch: 1.05, dirt: 2.8 }, drive: { len: 0.3, dirt: 2.6 }, eighty: { len: 0.32, punch: 0.75, click: 1.3, dirt: 2 }, fast: { len: 0.23, punch: 1.1, click: 1.15, dirt: 2.8 } };
// Drums. One sign for each 1/16: X hard, x normal, o soft, - very soft.
const VEL = { X: 1, x: 0.82, o: 0.55, '-': 0.3 };
const DRUMS = {
  kick: { 4: 'X...............', 5: 'X.......x.......', 6: 'X...x...x...x...', 7: 'X.x.x.x.x.x.x.x.',
    8: 'X.........x.....', 9: 'X..x......x..x..', 10: 'X.........xx....', 11: 'X..x..x...x.....', 12: 'X..x......x..x..', 13: 'X..x..x...x.x...', 14: 'X...X...X...X...', 15: 'X...X...X...X...',
    16: 'X.....x..x......', 17: 'X..x..x..x....x.', 18: 'X.....x.X.x.....', 19: 'X..x..x..x..x...', 20: 'X.....x..x....x.', 21: 'X..x..x.x.x.x...',
    22: 'X...X...X...X...', 23: 'X...X...X...X.x.', 24: 'X...X...X...X...', 25: 'X...X...X...X...', 26: 'X...X...X...X.x.', 27: 'X...X...X.......', 28: '', 29: '', 30: '', 31: '',
    32: 'x.......x.......', 33: 'x...x...x...x...', 34: 'x...x...x...x...', 35: 'x...x...x.x.x.x.',
    36: 'X.x.......xx....', 37: 'X.x...x...x..x..', 38: 'X.....x.x.x.....', 39: 'X.x.......xx..x.', 40: 'X...X...X...X...', 41: 'X...X...X.X.X.x.',
    42: 'X.........x.....', 43: 'X..x......x..x..', 44: 'X.........xx....', 45: 'X..x..x...X.X...', 46: 'X...............' },
  soft: { 28: 'x.........o.....', 29: 'x.........o.....', 30: 'x.........o.....', 31: 'x.........o...o.' },
  snare: { 8: '........X.......', 9: '........X.......', 10: '........X......-', 11: '........X...-..-', 12: '........X.......', 13: '........X...x.xx', 15: '........-.o.xxXX',
    16: '....X.......X...', 17: '....X.......X..-', 18: '....X.......X...', 19: '....X..-....X.x.', 20: '....X.......X...', 21: '....X.......xxXX',
    22: '....X.......X...', 23: '....X.......X...', 24: '....X.......X...', 25: '....X.......X.o.', 26: '....X.......X...', 27: '....X.......X...',
    34: '....o.......o...', 35: '....o...o.o.xxx.', 36: '....X..-.-..X..-', 37: '....X..-.-..X.-o', 38: '....X..-.o..X..-', 39: '....X..-.-o.X-xx', 40: '....X..-....X..-', 41: '....X...x.x.xXXX',
    42: '........X.......', 43: '........X......-', 44: '........X.......', 45: '........X.x.xxXX' },
  roll: { 5: '........-...-...', 6: '-...-...-.-.-.-.', 7: 'o.o.o.o.xxxxxx..' }, // light snare of the build, stops with everything else half a beat before the drop
  hat: { 5: '..-...-...-...-.', 6: 'o.-.o.-.o.-.o.-.', 7: 'o-o-o-o-oooooo..', 8: '................', 9: 'x-o-x-o-..x-x-o-', 10: 'x-o-x-o-x-o-x-ox', 11: 'x-o-x-o-x-o-x-xx', 12: 'x-o-x-o-x-o-x-ox', 13: 'x-o-x-o-x-o-....', 14: '.-o-.-o-.-o-.-o-', 15: '.-o-.-o-........',
    16: 'x-o-x-o-x-o-x-o-', 17: 'x-o-x-o-x-o-x-ox', 18: 'x-o-x-o-x-o-x-o-', 19: 'x-o-x-oxx-o-x-xx', 20: 'x-o-x-o-x-o-x-o-', 21: 'x-o-x-o-x-o-....', 22: 'o-.-o-.-o-.-o-.-', 23: 'o-.-o-.-o-.-o-.-', 24: 'o-.-o-.-o-.-o-.-', 25: 'o-.-o-.-o-.-o-.-', 26: 'o-.-o-.-o-.-o-.-', 27: 'o-.-o-.-o-......',
    33: '-...-...-...-...', 34: '-.o.-.o.-.o.-.o.', 35: 'o-o-o-o-oooooo..', 36: 'x-xox-xox-xox-xo', 37: 'x-xox-xox-xox-xx', 38: 'x-xox-xox-xox-xo', 39: 'x-xox-xox-xox-xx', 40: 'xoxoxoxoxoxoxoxo', 41: 'xoxoxoxoxoxo....', 42: 'o-o-o-o-o-o-o-o-', 43: 'o-o-o-o-o-o-o-ox', 44: 'o-o-o-o-o-o-o-o-', 45: 'o-o-o-o-o-o-....' },
  open: { 9: '..............x.', 10: '......x.........', 11: '..............x.', 12: '......x.........', 16: '..x...x...x...x.', 17: '..x...x...x...x.', 18: '..x...x...x...x.', 19: '..x...x...x.....', 20: '..x...x...x...x.', 21: '..x...x...x.....', 22: '..x...x...x...x.', 23: '..x...x...x...x.', 24: '..x...x...x...x.', 25: '..x...x...x...x.', 26: '..x...x...x...x.', 27: '..x...x...x.....', 34: '..-...-...-...-.', 35: '..o...o.........', 37: '..............x.', 39: '..............x.' },
  ride: { 36: 'x...x...x...x...', 37: 'x...x...x...x...', 38: 'x...x...x...x...', 39: 'x...x...x...x...', 40: 'x.x.x.x.x.x.x.x.', 41: 'x.x.x.x.x.x.....', 42: 'x...o...x...o...', 43: 'x...o...x...o...', 44: 'x.o.x.o.x.o.x.o.', 45: 'x.o.x.o.x.o.....' },
  shaker: { 9: 'o-o-o-o-o-o-o-o-', 10: 'o-o-o-o-o-o-o-o-', 11: 'o-o-o-o-o-o-o-o-', 12: 'o-o-o-o-o-o-o-o-', 13: 'o-o-o-o-o-o-o-o-', 30: '-...-...-...-...', 31: '-...-...-...-...', 32: '-.-.-.-.-.-.-.-.', 33: '-.-.-.-.-.-.-.-.', 34: 'o-o-o-o-o-o-o-o-', 35: 'o-o-o-o-o-o-o...', 44: 'o-o-o-o-o-o-o-o-', 45: 'o-o-o-o-o-o-....' },
  metal: { 9: '...o.....-....o.', 10: '...o.....-..o...', 11: '...o.....-....o.', 12: '...o.....-..o...', 13: '...o.....-......', 17: '.......o........', 18: '...-......o.....', 19: '.......o......-.', 20: '...-......o.....', 36: '...o......o.....', 37: '...o.....o......', 38: '...o......o.....', 39: '...o.....o......' },
  tom: { 13: '..............h.', 21: '........m.l.....', 25: '..............hm', 27: '........hhmmllll', 35: '................', 41: '........h.h.m.l.', 43: '..............ml', 45: '............hmll' },
};
function hits(name) { const out = []; for (const [bar, line] of Object.entries(DRUMS[name])) [...line].forEach((c, step) => { if (c !== '.') out.push({ at: at(+bar, step), v: VEL[c] ?? 0.9, c, bar: +bar, step }); }); return out; }

// Bass lines: step:length:degree of the scale above the root:way to play it. 8 to 10 stays free in half time, there the snare speaks.
const LINES = {
  8: '0:7:0:hold 10:2:0:stab 12:4:0:growl', 9: '0:3:0:growl 3:3:0:growl 6:2:7:stab 10:3:2:yoy 13:3:-1:reese', 10: '0:4:0:growl 4:2:0:stab 6:2:7:stab 10:2:0:stab 12:4:0:trip', 11: '0:3:0:growl 3:3:0:stab 6:2:4:yoy 10:2:0:stab 12:2:0:stab 14:2:1:yoy',
  12: '0:3:0:growl 3:3:7:yoy 6:2:0:stab 10:3:2:stab 13:3:0:trip', 13: '0:4:0:hold 4:3:0:stab 10:2:4:yoy 12:1:0:stab 13:1:0:stab 14:2:0:yoy',
  16: '0:4:0:hold 5:2:0:stab 7:2:7:yoy 9:3:0:growl 13:3:2:yoy', 17: '0:3:0:growl 3:2:0:stab 6:3:0:trip 9:2:0:stab 11:1:7:stab 13:3:-1:yoy', 18: '0:4:0:growl 5:2:0:stab 7:2:4:yoy 9:3:0:trip 13:3:1:yoy', 19: '0:3:0:growl 3:2:0:stab 6:3:0:trip 9:3:4:yoy 13:1:0:stab 14:2:0:yoy',
  20: '0:4:0:hold 5:2:0:stab 7:2:7:yoy 9:3:0:growl 13:3:2:yoy', 21: '0:3:0:growl 3:2:0:stab 6:2:4:yoy 8:4:0:trip',
  36: '0:2:0:stab 2:2:0:growl 5:2:0:stab 7:1:7:stab 8:2:0:yoy 10:1:0:stab 11:1:0:stab 13:3:2:yoy', 37: '0:2:0:stab 2:2:0:growl 5:1:0:stab 6:2:7:yoy 8:2:0:stab 10:2:0:growl 13:3:-1:yoy', 38: '0:2:0:stab 2:2:0:growl 5:1:0:stab 6:2:4:yoy 8:2:0:stab 10:2:0:growl 13:3:0:trip', 39: '0:2:0:stab 2:2:0:growl 5:2:0:stab 7:1:7:stab 8:2:0:yoy 10:1:0:stab 11:1:0:stab 13:3:1:yoy',
  40: '0:2:0:stab 2:2:0:yoy 4:2:0:stab 6:2:7:yoy 8:2:0:stab 10:2:0:yoy 12:2:2:stab 14:2:0:yoy', 41: '0:2:0:stab 2:2:0:yoy 4:2:0:stab 6:2:4:yoy 8:2:0:stab 10:2:0:stab 12:1:0:stab 13:1:0:stab 14:1:0:stab',
  42: '0:10:0:wide 10:6:0:wide', 43: '0:10:0:wide 10:3:0:wide 13:3:4:wide', 44: '0:10:0:wide 10:6:0:wide', 45: '0:6:0:wide 6:4:0:wide 10:2:0:growl 12:2:0:growl 14:2:0:growl',
};
const SCALE = [0, 2, 3, 5, 7, 8, 10], degree = (root, d) => { const i = SCALE.indexOf((root - 29 + 120) % 12), k = i + d, oct = Math.floor(k / 7); return root - SCALE[i] + SCALE[k - oct * 7] + oct * 12; };
function bassNotes() {
  const out = []; for (const [bar, line] of Object.entries(LINES)) for (const o of line.split(' ')) { const [s, l, d, type] = o.split(':'); out.push({ at: at(+bar, +s), len: +l * STEP - (type === 'stab' ? 900 : 260), midi: degree(chord(+bar).root, +d), type }); }
  for (let bar = 5; bar < 8; bar++) for (let s = 0; s < (bar === 7 ? 14 : 16); s += 2) out.push({ at: at(bar, s), len: STEP * 1.5, midi: 29, type: 'pluck', open: 0.35 + 1.1 * ((bar - 5) * 16 + s) / 48, v: 0.5 + 0.35 * (bar - 5) / 2 });
  for (let i = 0; i < 6; i++) out.push({ at: at(14, i * 4), len: STEP * 1.7, midi: 29, type: 'stab', open: 1.25 }); out.push({ at: at(15, 8), len: STEP * 3.4, midi: 29, type: 'yoy' });
  for (let bar = 22; bar < 28; bar++) for (let s = 0; s < (bar === 27 ? 8 : 16); s++) out.push({ at: at(bar, s), len: STEP * 0.8, midi: chord(bar).root + (s % 4 === 2 ? 12 : s % 8 === 7 ? 12 : 0), type: 'pluck', v: s % 4 === 0 ? 0.85 : 0.78, open: 1.1 + 0.9 * (bar - 22) / 6 });
  for (let bar = 32; bar < 36; bar++) for (let s = 0; s < (bar === 35 ? 15 : 16); s += bar < 34 ? 2 : 1) out.push({ at: at(bar, s), len: STEP * (bar < 34 ? 1.4 : 0.75), midi: chord(bar).root, type: 'pluck', open: 0.3 + 1.6 * ((bar - 32) * 16 + s) / 64, v: 0.55 + 0.3 * (bar - 32) / 3 });
  return out.sort((a, b) => a.at - b.at);
}

// Six liveries: a hard chord on each beat whose top note climbs, then two beats that lead into the second drop.
const LIVERIES = [65, 67, 68, 70, 72, 73, 76, 77];
const BLOWS = [ // the big ones. t: also in score.json
  { at: at(0), kind: 'cut', size: 0.5 }, { at: at(1), kind: 'cut', size: 0.6 }, { at: at(2), kind: 'cut', size: 0.7 }, { at: at(3), kind: 'cut', size: 0.8 }, { at: at(4), kind: 'part', size: 0.9 }, { at: at(8), kind: 'drop', size: 2, sub: true }, { at: at(16), kind: 'part', size: 1.2 }, { at: at(22), kind: 'part', size: 1.1 },
  { at: at(28), kind: 'breakdown', size: 1.3, sub: true }, { at: at(36), kind: 'drop', size: 1.7, sub: true }, { at: at(42), kind: 'drop', size: 1.8, sub: true }, { at: at(46), kind: 'last', size: 2.2, sub: true }];
const SILENT = [{ from: at(7, 14), to: at(8) }, { from: at(15, 15.5), to: at(16) }, { from: at(35, 15), to: at(36) }, { from: at(45, 15.5), to: at(46) }]; // everything stops, also the halls: the hit after it sounds twice as large
// Here the motif is silent and the middle of the bass steps back 4 dB: place for real engines and tyres between 300 Hz and 2 kHz.
const ROOM = [[8, 10], [16, 18], [36, 38]].map(([a, b]) => ({ from: at(a), to: at(b) }));
module.exports = { ROOM, KICK, PARTS, BARS, chord, at, MOTIF, motif, ABOVE, hits, bassNotes, LIVERIES, BLOWS, SILENT, DRUMS };
