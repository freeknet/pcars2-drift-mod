// Where a painted place lies on the paint picture of a RAM. One square picture: left side, right side, everything seen from above, and a
// strip of plain colour for the rest (nose, tailgate, edges). The same scale everywhere, so a stripe runs on from the side over the edge.
//   S.part('CAB', 'paint', shape, { uv: sheet.auto })     chooses by the direction the surface looks
'use strict';
const SIZE = 4096, LONG = 7.0, PER = SIZE / LONG, SIDE = 1170, TOP = 1521;      // pixels per metre: 585, for trucks up to 7 m
const Z = -3.35, HIGH = 2.0, HALF = TOP / 2 / PER;                                 // first z, highest y, half width on the picture
const AREA = { left: { x: 0, y: 0, w: SIZE, h: SIDE }, right: { x: 0, y: SIDE, w: SIZE, h: SIDE }, top: { x: 0, y: 2 * SIDE, w: SIZE, h: TOP }, plain: { x: 0, y: 2 * SIDE + TOP, w: SIZE, h: SIZE - 2 * SIDE - TOP } };
const pixel = { // column and row of a place in metres
  left: ([, y, z]) => [(z - Z) * PER, (HIGH - y) * PER], right: ([, y, z]) => [(z - Z) * PER, SIDE + (HIGH - y) * PER],
  top: ([x, , z]) => [(z - Z) * PER, 2 * SIDE + (HALF - x) * PER], plain: () => [SIZE / 2, SIZE - 100]
};
const to = name => p => pixel[name](p).map(v => v / SIZE);
const auto = (p, n) => !n || Math.abs(n[2]) > .75 ? to('plain')(p) : Math.abs(n[1]) > .7 ? to('top')(p) : to(p[0] >= 0 ? 'left' : 'right')(p);
module.exports = { SIZE, PER, AREA, pixel, left: to('left'), right: to('right'), top: to('top'), plain: to('plain'), auto };
