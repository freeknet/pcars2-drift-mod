// Where each piece of the wheel lies on our texture sheet. parts/wheels.js puts the meshes there, make-textures.js paints there.
// All numbers are pixels of a sheet of SIZE x SIZE: [left, top, width, height]. Neighbours keep 8 pixels of distance, so that the small
// copies of the picture (mip levels) do not mix them.
'use strict';
const SIZE = 2048, SPOKES = 12; // twelve arms, 24 legs, 24 bolts: counted on both photos of the owner's car, see wheels-notes.md
const RECT = {
  face: [4, 4, 904, 728],        // one arm with its two legs, seen from the front, hub at the left. All arms share it
  disc: [916, 4, 632, 632],      // the whole wheel from the front, for the blur wheel only
  pit: [1556, 4, 484, 484],      // nut, seat ring and everything else at the bottom of the hub bowl, seen from the front
  bowl: [916, 644, 1128, 180],   // the hub bowl unrolled once round, front edge at the top
  gapWall: [4, 740, 904, 300],   // side of a long window between two arms, from the hub end to the ring end, front edge at the top
  forkWall: [916, 832, 560, 208],// the same for the small window inside a Y
  back: [1484, 832, 560, 208],   // back of the centre
  ring: [0, 1048, 2048, 210],    // front of the outer ring on the front wheels: half a turn, so everything on it is there twice. Outer edge at the top
  ring2: [0, 1266, 2048, 210],   // the same for the rear wheels, with their own size cut in
  lip: [0, 1484, 2048, 282],     // polished lip, once round, tyre edge at the top
  barrel: [0, 1774, 2048, 90],   // inside of the barrel, once round, front at the top
  bolt: [4, 1872, 172, 172],     // one ring bolt with its washer, seen from the front
  nutSide: [184, 1872, 240, 132], // the flat sides of the nut, outer edge at the top
};
// Plain squares of 60 pixels for small things.
const PLAIN = Object.fromEntries(['steel', 'dark', 'chrome', 'weight', 'black'].map((n, i) => [n, [440 + 68 * i, 1872, 60, 60]]));
Object.assign(RECT, PLAIN);

// Sheet coordinates (0 to 1) of the place s, t (each 0 to 1) inside a rectangle, half a pixel away from its edge.
const on = ([x, y, w, h], s, t) => [(x + 0.5 + s * (w - 1)) / SIZE, (y + 0.5 + t * (h - 1)) / SIZE];
// Pieces that run once round: the picture must join up, so u covers the full width.
const round = ([x, y, w, h], turn, t) => [(x + turn * w) / SIZE, (y + 0.5 + t * (h - 1)) / SIZE];

// The front of one arm, measured on the front wheel: distance along the arm from the wheel centre and to the side, in metres. The rear wheel is the same, a little larger.
const FACE = { p0: 0.0615, p1: 0.1770, q: 0.0462 };
const face = (p, q) => on(RECT.face, (p - FACE.p0) / (FACE.p1 - FACE.p0), 0.5 + q / FACE.q / 2);
const BACK = { p0: 0.0300, p1: 0.2010, q: 0.0530 };
const back = (p, q) => on(RECT.back, (p - BACK.p0) / (BACK.p1 - BACK.p0), 0.5 + q / BACK.q / 2);
// Cut through the front of the ring: [mm inwards from its outer edge, mm above the floor the bolts stand on]. A flat floor, then a round step up to the
// raised rim that carries the legs. The picture follows the length of this line, so the steep step is not stretched.
const SECTION = [[0, 0], [16.7, 0], [18.1, 0.3], [19.4, 1.2], [20.6, 3.0], [21.6, 5.6], [22.5, 9.0], [22.66, 9.6], [23.1, 10.04], [23.7, 10.2]];
const LENGTH = SECTION.map((_, i) => SECTION.slice(1, i + 1).reduce((s, q, k) => s + Math.hypot(q[0] - SECTION[k][0], q[1] - SECTION[k][1]), 0)), RINGMM = LENGTH.at(-1);
const between = (X, Y, v) => { let k = 1; while (k < X.length - 1 && v > X[k]) k++; return Y[k - 1] + (Y[k] - Y[k - 1]) * Math.min(1, Math.max(0, (v - X[k - 1]) / (X[k] - X[k - 1]))); }, WIDTH = SECTION.map(q => q[0]);
const ringT = mm => between(WIDTH, LENGTH, mm) / RINGMM, ringMM = t => between(LENGTH, WIDTH, t * RINGMM); // mm inwards to place in the picture (0 to 1), and back
// Seen from the front, wheel centre in the middle: y up, z to the right. reach is the radius at the edge of the picture.
const flat = (rect, y, z, reach) => on(rect, 0.5 + z / reach / 2, 0.5 - y / reach / 2);
const PIT = 0.0360, BOLT = 0.0048;

module.exports = { SIZE, SPOKES, RECT, PLAIN, FACE, BACK, PIT, BOLT, SECTION, RINGMM, ringT, ringMM, on, round, face, back, flat };
