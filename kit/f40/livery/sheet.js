// Where each body panel of the F40 LM lies on its livery sheet (vehicles/textures/common_paint.dds, square).
// Read by eye from the seven stock sheets and checked against the game's menu pictures of the same liveries. No mesh data is used.
// Good to about 2 cm on the bonnet, doors and rear flanks. The rest of the car is less certain, see README.md.
//
// Numbers are pixels on a 2048 sheet. The sheet is the car seen from above with the nose at the top and the sides folded out,
// so the car's left side (+x) is the left half. Across the car 1 m is about 530 pixels, along it about 335: art must be drawn in metres.
'use strict';
const SIZE = 2048, MID = SIZE / 2, K = SIZE / 1932; // tables below were read from pictures 1932 pixels wide
const table = rows => Object.assign(v => { let i = 0; while (i < rows.length - 2 && v > rows[i + 1][0]) i++; const [a, b] = [rows[i], rows[i + 1]]; return K * (a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0])); }, { rows });

const along = table([[-2.26, 165], [-2.13, 216], [-1.95, 275], [-1.755, 350], [-1.55, 425], [-1.38, 492], [-1.1, 575], [-.69, 733], [0, 952], [.35, 1067], [.85, 1222], [1.01, 1281], [2.05, 1610]]);
const doorUp = table([[.10, 835], [.165, 806], [.19, 760], [.30, 702], [.384, 663], [.43, 640], [.50, 602], [.67, 508], [.72, 481], [.80, 440]]);
const flankUp = table([[.13, 941], [.39, 811], [.563, 731], [.681, 666], [.72, 652], [.778, 621], [.936, 545], [.988, 505], [1.09, 455]]);
const flankAlong = z => K * (1264 + 317 * z);

// Each map turns a place on the car (metres; x left +, y up, z back) into sheet pixels. k = 1 left side, -1 right side.
const maps = {
  bonnet: (x, z) => [MID - 495 * K * x, along(z)],              // also the roof and the rear deck between the wing posts
  door: (k, z, y) => [MID - k * doorUp(y), along(z)],           // door, sill and the quarter up to the seam in front of the rear wheel
  flank: (k, z, y) => [MID - k * flankUp(y), flankAlong(z)],    // rear wing behind that seam, and the outside of the wing post
  bumper: (s, y) => [MID - 500 * K * s, K * (54 + 325 * y)],    // s = distance from the middle, measured round the nose
  tail: (x, y) => [MID - 500 * K * x, K * (1615 + 320 * (.77 - y))],
  blade: (x, t) => [MID - 500 * K * x, K * (1826 + 103 * t)],   // top of the stock wing, t 0 front to 1 back
  banner: (x, t) => [MID - 500 * K * x, K * (790 + 51 * t)],    // strip across the top of the windscreen, t 0 lower to 1 upper edge
};
// Parts of the sheet that the door and flank maps may paint, [x0, y0, x1, y1] on the left half.
// SIDE_FRONT: front fender, sill, door and the front of the rear fender. SIDE_REAR: the rest of the rear fender and the frame of the tail. They
// stay outside the visible bonnet, the black trim block (from 1361) and the wing post (from 366, 1806). FENDER: beside the bonnet the front fender
// reaches further in than the door does.
const SIDE_FRONT = [100, 745, 640, 1358], SIDE_REAR = [0, 1470, 560, SIZE], FENDER = [100, 300, 700, 745];
const BUMPER_AREA = [306, 30, MID, 240]; // the front bumper from the wheel arch to the middle; the corner beside it belongs to the fins
const BANNER_AREA = [690 * K, 786 * K, 1242 * K, 845 * K];

// Plain on every sheet, ours and stock. A painted kit part without a rule in place.js takes its colour from here (kit/f40/materials.json).
const KIT_SQUARE = [.385, .660, .615, .830].map(v => v * SIZE); // the engine cover behind z = 1.0

// Places of their own for kit parts that cover no stock panel they could borrow from (place.js). [x0, y0, x1, y1] on the left half; the right half mirrors.
// FIN: outer side of a wing fin, in the upper corner of the sheet, which is empty on all seven stock sheets. FIN_IN: its inner side, one plain field.
// STRAP: the tow straps, one plain field. TAIL_BAR: rear face of the ducktail, on the stock bumper, which the kit hides.
const FIN = [8, 8, 300, 186], FIN_IN = [8, 262, 104, 330], STRAP = [8, 362, 72, 426];
const fin = (k, z, y) => { const x = FIN[0] + 6 + (z - 1.30) * 276, v = FIN[3] - 6 - (y - .83) * 238; return [k > 0 ? x : SIZE - x, v]; };
// FLAP: underside of the wing's flap, on the windscreen, where the sheet is empty. t runs from the flap's nose (0) to its tail (1), 125 mm. The whole
// 2.1 m of span share its width, 224 pixels per metre. No words here, the main blade hides part of them. FLAP_TOP: its upper side, one plain row.
const FLAP = [784, 738, 1264, 828], FLAP_TOP = 822;
const flap = (x, t) => [MID - 224 * x, 816 - t * 74];
const TAIL_BAR = [500, 1800, 1548, 1889]; // between the black light panel (to 1795) and the black foot of the wing post (from 1892 at this width)
const tailBar = (x, y) => [MID - 500 * K * x, Math.max(1803, 1886 - (y - .73) * 530)];

// Trim that six of the seven stock sheets keep black (the seventh is body colour there). Left half or middle; the right half mirrors.
const TRIM = {
  'wing blade': [[660, 1935], [1389, 1935], [1389, 2045], [660, 2045]],
  'tail light panel': [[621, 1762], [992, 1762], [992, 1795], [621, 1795]],
  'block at the rear wheel': [[164, 1361], [531, 1361], [531, 1446], [164, 1446]],
  'corner at the rear wheel': [[107, 1848], [165, 1822], [192, 1842], [126, 1866]],
};
// The two posts of the stock wing, left side. Ours are black in every livery: they stand 45 to 107 mm beside the kit's wing fins, and in
// the body colour each pair reads as a double leg. Both areas are drawn a little larger than the post.
// - outside: the upper end of the rear flank. Well known, stock liveries 51, 53 and 55 have lettering on it.
// - inside: AN EDUCATED GUESS, see README.md. Taken to follow on from the deck, at the same scale: out along the deck to the foot of the
//   post, then up it. A wrong guess is harmless: read as deck, this is the strip 0.87 m and more from the middle, which lies under our
//   fenders but for a hair line. Then only the inner side of the post keeps the plain body colour. For the same reason no design may paint here.
const POSTS = {
  'wing post outside': [[366, 1806], [420, 1836], [540, 1892], [640, 1916], [640, 2048], [366, 2048]],
  'wing post inside': [[566, 1534], [514, 1578], [450, 1596], [408, 1604], [408, 1724], [566, 1724]],
};
// Bucket under the headlight cover, as blacked out on one stock livery.
const HEADLIGHT = [[752, 200], [748, 325], [570, 359], [566, 350], [590, 246], [610, 234], [660, 217], [735, 197]];

// ---- the way back, for pictures only: a point on the stand-in body to a place on the sheet -----------------------------------
const NOSE = [[0, -2.262], [.34, -2.243], [.56, -2.192], [.69, -2.110], [.775, -2.010], [.826, -1.912], [.879, -1.700], [.918, -1.380]];
function round(x, z) { // distance from the middle, measured round the nose
  let best = 9, at = 0, s = 0;
  for (let i = 1; i < NOSE.length; i++) { const [a, b] = NOSE[i - 1], [c, d] = NOSE[i], l = Math.hypot(c - a, d - b), t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / l / l)), q = Math.hypot(a + (c - a) * t - x, b + (d - b) * t - z); if (q < best) { best = q; at = s + l * t; } s += l; }
  return at;
}
// Half girth of the upper body at each z, by angle from straight up: made once from the points of the stand-in.
function girth(points) {
  const NZ = 110, NA = 48, r = Array.from({ length: NZ }, () => new Float32Array(NA)), zOf = z => (z + 2.3) / 4.4 * NZ, aOf = (x, y) => Math.atan2(x, y - .25) / (Math.PI * .62) * NA;
  for (const [x, y, z] of points) { const i = Math.floor(zOf(z)), a = Math.round(aOf(x, y)); if (i >= 0 && i < NZ && a >= 0 && a < NA) r[i][a] = Math.max(r[i][a], Math.hypot(x, y - .25)); }
  const arc = r.map(row => { let last = 0; for (let a = NA - 1; a >= 0; a--) if (row[a]) last = row[a]; else row[a] = last; for (let a = 1; a < NA; a++) if (!row[a]) row[a] = row[a - 1]; let s = 0; const da = Math.PI * .62 / NA; return Float32Array.from(row, (v, a) => a ? (s += Math.hypot((v + row[a - 1]) / 2 * da, v - row[a - 1])) : 0); });
  for (const [from, to] of [[0, 36], [36, NZ]]) { // even out the bumps along the car, the bonnet apart from the cabin
    const old = arc.slice(from, to).map(r => r.slice()); for (let i = from; i < to; i++) for (let a = 0; a < NA; a++) { let s = 0, n = 0; for (let j = -5; j <= 5; j++) { const q = old[i + j - from]; if (q) { const w = 6 - Math.abs(j); s += w * q[a]; n += w; } } arc[i][a] = s / n; }
  }
  return (x, y, z) => { const i = Math.max(0, Math.min(NZ - 1.001, zOf(z) - .5)), a = Math.max(0, Math.min(NA - 1.001, aOf(x, y))), I = i | 0, A = a | 0, f = i - I, g = a - A; return (arc[I][A] * (1 - g) + arc[I][A + 1] * g) * (1 - f) + (arc[I + 1][A] * (1 - g) + arc[I + 1][A + 1] * g) * f; };
}
function finder(points) {
  const arc = girth(points);
  return ([x, y, z], n) => {
    const k = x < 0 ? -1 : 1, a = Math.abs(x), out = n[0] * k;
    if (y > .79 && z > 1.4 && a > .64 && (n[1] < .6 || y > .85)) return out > 0 ? maps.flank(k, z, y) : maps.bonnet(k * (.87 + y - .80), z); // the wing post; its inner side is a guess
    if (n[2] > .75 && z > 1.95) return maps.tail(x, y);
    if (z < -1.2 && y < .352 + .05 * Math.max(0, z + 1.9)) return maps.bumper(k * round(a, z), y);
    if (z > .944 + .7 * (.76 - y) && a > .72 && (out > .35 || y < .7)) return maps.flank(k, z, y);
    if (z > -.81 && a > .74 && (y < .72 && a > .78 || y < .80 && out > .3)) return maps.door(k, z, y); // from the front edge of the door (DOOR below) and up to the window line
    return [MID - k * 495 * K * arc(a, y, z), along(z)];
  };
}

// ---- edges of the real car that our stand-in body does not have -----------------------------------------------------------------
// A number that lies across one of them shows a step or a gap in the game, and nothing in our own pictures warns of it. All of them were measured on
// 27 December 2026 in game photos: the corners of our own numbers in the photo gave the scale. Doors good to about 1 cm, front edge of the door and bonnet to 2 cm.
const AIR = .040; // so much stays free between a number or word and every edge: more than the error of the map and of the measuring together
const turned = rows => { const r = rows.map(([a, b]) => [K * b, a / K]); return table(r[0][0] > r[1][0] ? r.reverse() : r); }, zOf = turned(along.rows), doorY = turned(doorUp.rows);
const DOOR = { // [z, y], the same on both sides
  'the door scoop': [[-.40, .637], [-.38, .618], [-.264, .604], [-.155, .594], [.01, .576], [.146, .562], [.30, .549], [.50, .53], [.50, .69], [.29, .672], [.15, .664], [-.04, .655], [-.38, .655], [-.40, .637]], // from its tip backwards the skin steps inward
  'the front edge of the door': [[-.78, .732], [-.80, .717], [-.81, .69], [-.81, .428]], 'the rear edge of the door': [[.30, .444], [.30, .714]],
  'the gap over the sill': [[-.83, .428], [-.49, .428], [.30, .444]], 'the side window': [[-.78, .735], [-.76, .734], [-.50, .720], [-.30, .716], [.30, .714]],
};
const both = r => [...r, ...r.map(([x, z]) => [-x, z]).reverse()];
const BONNET = { // [x, z]
  'the opening in front of the bonnet lid': both([[.35, -1.365], [.37, -1.715]]).concat([[.35, -1.365]]), // the lid ends at its rear edge, the front panel begins at the other
  'the windscreen': [[-.60, -1.14], [.60, -1.14]], // its foot covers the end of the lid
  'the nose vent': [[-.055, -1.965], [.055, -1.965], [0, -2.13], [-.055, -1.965]], 'the badge': [[-.03, -2.14], [.03, -2.14], [.03, -2.205], [-.03, -2.205], [-.03, -2.14]],
  'the left lamp': [[.80, -1.86], [.486, -1.885], [.53, -2.215]], 'the right lamp': [[-.80, -1.86], [-.486, -1.885], [-.53, -2.215]], 'the edge of the nose': [[-.53, -2.215], [0, -2.255], [.53, -2.215]],
};
// area: where on the sheet the panel lies. metres: from the sheet back to the car. sides: the panel is there twice, mirrored.
const EDGES = [{ area: SIDE_FRONT, sides: true, metres: ([u, v]) => [zOf(v), doorY(MID - u)], lines: DOOR }, { area: [700, 165, SIZE - 700, 745], metres: ([u, v]) => [(MID - u) / 495 / K, zOf(v)], lines: BONNET }];
// Inside of the door scoop, left half. It does not belong to the door map but has a place of its own beside the roof, and shows whatever a roof field
// spills there: a black and a red patch with a hard edge, seen in the game. designs.js gives it the colour of the door. Drawn a little larger than it is.
const SCOOP_IN = [[552, 716], [586, 716], [612, 801], [653, 895], [681, 957], [697, 1020], [697, 1062], [602, 1062], [596, 965], [584, 904]];
// The front edge of the door is rolled in, and the roll (with the front edge of the sill panel under it) has a strip of its own on the sheet, left half. It
// lies across the opening of the wheel arch, 146 pixels further out than the door beside it. Read on 27 December 2026 from game photos of old and new
// sheets: a white bar showed on the roll from 0.57 m up, where the sheet has it from column 280 on, and a lime wedge up to 0.50 m, where it ends at 244.
// Good to 2 cm along the edge. Across it only this much is sure: something between SEEN shows, and nothing before it does.
// No kit part shows this area: ROLL is the strip and what is free round it. Looked at from 24 cameras. A corner of the fender skin, 1 % of the area, reaches in, out of sight.
const ROLL = [112, 640, 380, 692], ROLL_SEEN = [652, 684];
const besideRoll = u => [Math.min(u + 146, 512), 738]; // the place on the door right behind the roll. 512: the window line, above it is no door
// The side walls of the small vent in the nose have a place of their own too, left half [x0, y0, x1, y1], and showed the red base in the black spear of #32. Read
// on 28 December 2026 with test sheets, squares of 32 pixels in a colour code, so it is good to one square. No kit part shows this area. How: README.md.
const VENT = [700, 220, 740, 292], BESIDE_VENT = 30; // paint of the bonnet this many pixels from the middle
// The big opening in front of the bonnet lid has two more: RIB, the small upright rib in its middle, and WALL, its two end walls. Read on 28 December 2026 with
// the same test sheets, good to one square of 32 pixels; the boxes are that much with 8 to 12 pixels round it. Both lie where the designs paint the front fender,
// so the rib was red in the black spear of #32 and the wall of #73 had a gold bar. [like]: the place on the bonnet beside them whose paint they take.
const RIB = { box: [414, 504, 492, 616], like: [MID - 14, 496] }, WALL = { box: [120, 344, 204, 488], like: [755, 470] };
// The deep edge behind the rear side window has a place of its own as well, 608 to 672 across and 1088 to about 1220 down, read from the same test sheets. The designs paint
// the window there, so it was red in the black pillar of #32. It takes the paint of the pillar beside it. No kit part shows this area.
const RECESS = { box: [600, 1080, 680, 1236], like: [724, 1240] };
// The mirrors lie right beside the rib, at 288 to 416 across and 544 to 640 down, read the same way. The stripes on the front fender run through there, so #48 had
// a loose white line across its mirrors and #32 a white cap. They take the plain base colour. No kit part shows this area.
const MIRROR = [276, 532, 414, 640];
// Ends of the strip across the windscreen, half its width in metres at the lower and the upper edge. The glass gets narrower towards the roof. A strip with square
// ends came out on the pillars beside it as a small wedge (#48, #06, #15). These ends run along the middle of the black window frame. It is about 11 pixels wide on
// the sheet and was measured on photos of the test sheets, good to 3 pixels. Further in, the base colour would show in the corner of the glass, further out the wedge.
const STRIP_ENDS = [.577, .48];
// Our own front fender used the same two places: with the strip above the tyre and with its low foot in front of the wheel. Both are in sight, so they moved to
// the empty upper corner of the sheet, beside and below the fin, and draw() copies their paint there. The fender looks as before.
//   below, from, to   the piece of the fender: heights below `below`, from `from` to `to` along the car (metres)
//   beyond            only what lies further out than this. The fender's inner lip is as low as the strip, but it belongs to the bonnet and stays there
//   shift             sheet pixels it moves by, squeeze: rows are pressed together round `row`. box: what is painted at the new place
const MOVED = [
  { name: 'strip above the tyre', below: .697, from: -1.4505, to: -1.0535, beyond: .85, shift: [-421, -480], row: 0, squeeze: 1, box: [0, 0, 90, 154] },
  { name: 'foot in front of the wheel', below: .187, from: -9, to: -1.44, beyond: 0, shift: [-122, -137], row: 336, squeeze: .5, box: [0, 188, 126, 261] },
];
const moved = ({ shift, row, squeeze }, [x, y]) => [x + shift[0], row + (y - row) * squeeze + shift[1]]; // left half, from the old place to the new one
const unmoved = ({ shift, row, squeeze }, [x, y]) => [x - shift[0], row + (y - shift[1] - row) / squeeze];
module.exports = { RIB, WALL, RECESS, MIRROR, STRIP_ENDS, MOVED, moved, unmoved, VENT, BESIDE_VENT, AIR, EDGES, SCOOP_IN, ROLL, ROLL_SEEN, besideRoll, FLAP, FLAP_TOP, flap, FIN, FIN_IN, STRAP, TAIL_BAR, fin, tailBar, round, SIZE, MID, K, maps, along, SIDE_FRONT, SIDE_REAR, FENDER, BUMPER_AREA, BANNER_AREA, KIT_SQUARE, TRIM, POSTS, HEADLIGHT, finder };
