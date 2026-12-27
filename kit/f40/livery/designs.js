// The three liveries. Sizes are metres on the car, places come from sheet.js. All words, numbers and shapes are our own.
//
// The idea of the set: the kit wears ONE loud plain colour (the game gives it no other choice, see KIT_SQUARE in sheet.js) and the
// body between the kit parts carries the graphics. So a painted field on the body either runs under the kit as a whole field, or it
// ends in a point before the kit. A stripe is never cut off by a fender.
// Rules every design keeps: the kit square stays one plain colour, the stock trim and the stock wing posts are black.
'use strict';
const S = require('./sheet.js'), D = require('./draw.js');
const WHITE = [238, 238, 236], BLACK = [15, 15, 17];

// Paints a panel in metres. Panels: top [x across, z back] (bonnet, roof, pillars), door and flank [z, y] with side k, tail [x, y],
// blade [x, 0 front..1 back], strip [x, 0 lower..1 upper edge].
function painter(im) {
  const maps = { top: ([x, z]) => S.maps.bonnet(x, z), door: ([z, y], k) => S.maps.door(k, z, y), flank: ([z, y], k) => S.maps.flank(k, z, y), tail: ([x, y]) => S.maps.tail(x, y), blade: ([x, t]) => S.maps.blade(x, t), strip: ([x, t]) => S.maps.banner(x, t) };
  const areas = { door: S.DOOR_AREA, flank: S.FLANK_AREA, strip: S.BANNER_AREA };
  const clipOf = (panel, k) => { const a = areas[panel]; return a ? (k < 0 ? [S.SIZE - a[2], a[1], S.SIZE - a[0], a[3]] : a) : [0, 0, S.SIZE, S.SIZE]; };
  const shape = (panel, rings, colour, { k = 1, ...o } = {}) => D.fill(im, rings.map(r => D.split(r, .03).map(p => maps[panel](p, k))), colour, { clip: clipOf(panel, k), ...o });
  // How a reader's right and up lie on each panel. The bonnet reads from in front of the car, the roof from behind.
  const reader = { top: (a, b) => [a, b], roof: (a, b) => [-a, -b], door: (a, b, k) => [k * a, b], flank: (a, b, k) => [k * a, b], tail: (a, b) => [-a, b], blade: (a, b) => [a, b / .31], strip: (a, b) => [a, b / .15] };
  function text(panel, s, at, size, colour, { k = 1, turn = 0, font, ...o } = {}) {
    const rings = D.place(D.word(s, font), [0, 0], size, turn).map(r => D.split(r, .02).map(([a, b]) => { const p = reader[panel](a, b, k); return [at[0] + p[0], at[1] + p[1]]; }));
    shape(panel === 'roof' ? 'top' : panel, rings, colour, { k, ...o });
  }
  const sheet = (ring, colour, o) => { D.fill(im, [ring], colour, o); D.fill(im, [ring.map(([x, y]) => [S.SIZE - x, y])], colour, o); }; // sheet pixels, both sides
  const both = f => [1, -1].forEach(f);
  const trim = () => { for (const r of [...Object.values(S.TRIM), ...Object.values(S.POSTS)]) sheet(r, BLACK); };
  const strip = ({ text: s, ground, ink }) => { shape('strip', [[[-.6, 0], [.6, 0], [.6, 1], [-.6, 1]]], ground, { gloss: 200 }); text('strip', s, [0, .5], .085, ink); }; // across the top of the windscreen
  return { shape, text, sheet, both, trim, strip };
}
const mirror = ring => ring.map(([x, z]) => [-x, z]);
// The roof and both shoulders: from the windscreen up to the side windows, then back to a point at the foot of each wing fin.
// Right half; d widens the inner edge, for lines beside it. It stays outside KIT_PLATE.
const canopy = d => [[0, -.32], [.8, -.32], [.8, .74], [.735, 1], [.73, 1.38 + d], [.62 - d, .86], [.585 - d, .56], [.50 - d, .43 + d / 2], [0, .34 + d]];
const both = (panel, ring, colour, p, o) => { p.shape(panel, [ring], colour, o); p.shape(panel, [mirror(ring)], colour, o); };
const circle = (x, y, r, n = 48) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * 2 * Math.PI), y + r * Math.sin(i / n * 2 * Math.PI)]);
// Slanted bar on a side panel: from z0 to z1 at height y0, leaning back by `lean` metres at y1.
const slash = (z0, z1, y0, y1, lean) => [[z0, y0], [z1, y0], [z1 + lean, y1], [z0 + lean, y1]];

const RED = [172, 4, 8], RACE = [184, 6, 12], GOLD = [198, 142, 36], LIME = [178, 230, 0];
const LIVERIES = [
  {
    id: 1, name: 'Drift Red #32', file: 'drift_f40_livery01', base: RED, strip: { text: 'SIDEWAYS', ground: BLACK, ink: WHITE },
    paint(p) {
      // black spear from windscreen to nose, black roof, white lines beside both
      const spear = (a, b, c) => [[-a, -.6], [a, -.6], [b, -1.85], [c, -2.24], [-c, -2.24], [-b, -1.85]];
      p.shape('top', [spear(.47, .27, .2)], WHITE); p.shape('top', [spear(.445, .245, .175)], RED); p.shape('top', [spear(.42, .22, .15)], BLACK);
      // black roof up to the side windows, running out over the shoulders to a point at the foot of each wing fin; a white line on its inner edge
      for (const [d, c] of [[.05, WHITE], [.025, RED], [0, BLACK]]) both('top', canopy(d), c, p);
      p.text('top', '32', [0, -1.3], .27, WHITE);
      p.both(k => {
        const wedge = d => [[-1, .1], [-1, .37 + d], [.95, .70 + d], [.95, .1]];
        p.shape('door', [wedge(.075)], WHITE, { k }); p.shape('door', [wedge(.055)], RED, { k }); p.shape('door', [wedge(.03)], WHITE, { k }); p.shape('door', [wedge(0)], BLACK, { k });
        p.shape('door', [circle(-.36, .562, .138)], WHITE, { k }); p.text('door', '32', [-.36, .567], .16, BLACK, { k });
      });
    },
  },
  {
    id: 2, name: 'Drift White #73', file: 'drift_f40_livery02', base: WHITE, strip: { text: 'FULL LOCK', ground: RACE, ink: WHITE },
    paint(p) {
      const sides = (ring, c) => both('top', ring, c, p);
      // bonnet: red blades running to a point at the nose, gold beside them
      const blade = (x0, x1, z0, z1, n0, n1) => [[x0, z0], [x1, z0 + .1], [n1, z1], [n0, z1]];
      sides(blade(.34, .60, -.95, -2.24, .09, .17), RACE); sides(blade(.275, .315, -.95, -2.24, .05, .068), GOLD);
      p.text('top', '73', [0, -1.2], .2, RACE);
      // roof: the same blades, then out over the shoulders to a point at the foot of each wing fin
      sides([[.40, -.32], [.60, .56], [.65, .86], [.725, 1.38], [.735, 1], [.80, .74], [.80, -.32]], RACE); sides([[.37, -.32], [.335, -.32], [.54, .56], [.585, .86], [.72, 1.47], [.622, .86], [.573, .56]], GOLD);
      p.both(k => {
        // door: a whole red field with a slanted front edge. It runs on under the fender, so the plain white kit stands out against it
        p.shape('door', [[[-.20, .1], [1, .1], [1, .82], [.42, .82]]], RACE, { k });
        p.shape('door', [slash(-.265, -.23, .1, .82, .62)], GOLD, { k }); p.shape('door', [slash(-.33, -.30, .1, .82, .62)], RACE, { k });
        p.text('door', '73', [-.47, .572], .21, RACE, { k });
      });
      p.sheet(S.HEADLIGHT, BLACK);
    },
  },
  {
    id: 3, name: 'Drift Black #06', file: 'drift_f40_livery03', base: [18, 18, 20], gloss: 15, kit: { colour: LIME, gloss: 200 }, strip: { text: 'NO GRIP', ground: LIME, ink: BLACK },
    paint(p) {
      const INK = [10, 10, 11], shiny = { gloss: 255 }, lime = { gloss: 200 };
      both('top', canopy(0), INK, p, shiny); // shiny black roof over the matt black body, like the visor of a helmet
      // one wide and one thin lime stripe on the car's left, from the nose to the windscreen
      for (const [a, b] of [[.225, .385], [.41, .43]]) p.shape('top', [[[a, -2.24], [b, -2.24], [b, -.6], [a, -.6]]], LIME, lime);
      p.text('top', '06', [-.2, -1.24], .27, LIME, lime);
      p.both(k => {
        p.text('door', '06', [-.45, .575], .215, LIME, { k, ...lime });
        // the lime fender throws streaks forward over the black door
        for (const [y, h, z] of [[.352, .072, -.62], [.478, .046, -.10], [.548, .026, .16]]) p.shape('door', [[[z, y], [1, y], [1, y + h], [z + h * 5, y + h]]], LIME, { k, ...lime });
      });
      p.sheet(S.HEADLIGHT, BLACK, lime);
    },
  },
];
// Draws one livery on a sheet: { w, h, rgb, gloss }. The kit's plate goes on first, the black trim and the windscreen strip last.
function draw(livery) {
  const im = D.canvas(S.SIZE, S.SIZE, livery.base, livery.gloss ?? 255), p = painter(im); im.base = { colour: livery.base, gloss: livery.gloss ?? 255 };
  if (livery.kit) for (const r of S.KIT_PLATE) D.fill(im, [r], livery.kit.colour, { gloss: livery.kit.gloss });
  livery.paint(p); p.trim(); p.strip(livery.strip); return im;
}
module.exports = { LIVERIES, draw, WHITE, BLACK };
