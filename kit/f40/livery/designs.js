// The three liveries. Sizes are metres on the car, places come from sheet.js. All words, numbers and shapes are our own.
// Rules every design keeps: the kit square stays one plain colour (it paints the fenders), stock trim stays black.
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
  const trim = () => { for (const r of Object.values(S.TRIM)) sheet(r, BLACK); };
  const strip = ({ text: s, ground, ink }) => { shape('strip', [[[-.6, 0], [.6, 0], [.6, 1], [-.6, 1]]], ground, { gloss: 200 }); text('strip', s, [0, .5], .085, ink); }; // across the top of the windscreen
  return { shape, text, sheet, both, trim, strip };
}
const mirror = ring => ring.map(([x, z]) => [-x, z]), circle = (x, y, r, n = 48) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * 2 * Math.PI), y + r * Math.sin(i / n * 2 * Math.PI)]);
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
      const roof = (w, end) => [[-w, -.32], [w, -.32], [w, end - .16], [0, end], [-w, end - .16]];
      p.shape('top', [roof(.5, .49)], WHITE); p.shape('top', [roof(.475, .465)], RED); p.shape('top', [roof(.45, .44)], BLACK);
      p.text('top', '32', [0, -1.3], .27, WHITE);
      p.both(k => {
        const wedge = d => [[-1, .1], [-1, .37 + d], [.95, .70 + d], [.95, .1]];
        p.shape('door', [wedge(.075)], WHITE, { k }); p.shape('door', [wedge(.055)], RED, { k }); p.shape('door', [wedge(.03)], WHITE, { k }); p.shape('door', [wedge(0)], BLACK, { k });
        p.shape('door', [circle(-.36, .53, .142)], WHITE, { k }); p.text('door', '32', [-.36, .53], .155, BLACK, { k });
        p.shape('flank', [slash(1.70, 1.80, .7, 1.2, .12)], BLACK, { k }); p.shape('flank', [slash(1.82, 1.84, .7, 1.2, .12)], WHITE, { k });
      });
      p.trim();
    },
  },
  {
    id: 2, name: 'Drift White #73', file: 'drift_f40_livery02', base: WHITE, strip: { text: 'FULL LOCK', ground: RACE, ink: WHITE },
    paint(p) {
      const sides = (ring, c) => { p.shape('top', [ring], c); p.shape('top', [mirror(ring)], c); };
      // bonnet: red blades running to a point at the nose, gold beside them, each cut by a slanted gap
      const blade = (x0, x1, z0, z1, n0, n1) => [[x0, z0], [x1, z0 + .1], [n1, z1], [n0, z1]];
      sides(blade(.34, .60, -.95, -2.24, .09, .17), RACE); sides(blade(.275, .315, -.95, -2.24, .05, .068), GOLD);
      sides([[.2, -1.60], [.62, -1.42], [.62, -1.46], [.2, -1.64]], WHITE);
      sides([[.5, -1.62], [.72, -1.2], [.74, -.98], [.62, -1.2]], GOLD);
      p.text('top', '73', [0, -1.2], .2, RACE);
      // roof: the same blades, closing towards the engine cover
      sides([[.60, -.32], [.36, -.32], [.13, .49], [.23, .49]], RACE); sides([[.32, -.32], [.285, -.32], [.07, .45], [.09, .48]], GOLD);
      p.both(k => {
        const s = (z0, z1, c, lean = .62) => p.shape('door', [slash(z0, z1, .1, .82, lean)], c, { k });
        s(-.20, -.165, GOLD); s(-.13, .13, RACE); s(.165, .20, GOLD); s(.235, .27, RACE); s(.36, .40, RACE);
        p.shape('door', [[[-.95, .10], [-.24, .10], [-.10, .262], [-.95, .40]]], RACE, { k }); p.shape('door', [[[-.95, .425], [-.095, .28], [-.08, .297], [-.95, .447]]], GOLD, { k });
        p.text('door', '73', [-.44 , .555], .2, RACE, { k });
        p.shape('flank', [slash(1.72, 1.80, .7, 1.2, .12)], RACE, { k }); p.shape('flank', [slash(1.83, 1.85, .7, 1.2, .12)], GOLD, { k });
      });
      p.sheet(S.HEADLIGHT, BLACK); p.trim();
    },
  },
  {
    id: 3, name: 'Drift Black #06', file: 'drift_f40_livery03', base: [18, 18, 20], gloss: 15, strip: { text: 'NO GRIP', ground: LIME, ink: BLACK },
    paint(p) {
      const INK = [10, 10, 11], shiny = { gloss: 255 }, lime = { gloss: 200 };
      // shiny black arrows on matt black, only visible in the light
      for (let i = 0; i < 4; i++) { const z = -2.15 + i * .4; p.shape('top', [[[-.8, z + .34], [0, z], [.8, z + .34], [.8, z + .5], [0, z + .16], [-.8, z + .5]]], INK, shiny); }
      // one wide and two thin lime stripes on the car's left, from the nose over the roof
      for (const [a, b] of [[.225, .385], [.41, .43], [.455, .468]]) for (const [z0, z1] of [[-2.24, -.6], [-.32, .49 - (.468 - b) * .5]]) p.shape('top', [[[a, z0], [b, z0], [b, z1], [a, z1 - (b - a) * .5]]], LIME, lime);
      p.text('top', '06', [-.2, -1.24], .27, LIME, lime);
      p.both(k => {
        for (let i = 0; i < 4; i++) p.shape('door', [slash(-.95 + i * .4, -.79 + i * .4, .1, .82, .5)], INK, { k, ...shiny });
        p.text('door', '06', [-.40, .555], .235, LIME, { k, ...lime });
        // speed lines, longer towards the bottom
        for (const [y, h, z] of [[.335, .05, -.72], [.405, .022, -.60], [.452, .035, -.06], [.507, .016, .04], [.545, .028, .16], [.60, .014, .30]]) p.shape('door', [[[z, y], [1, y], [1, y + h], [z + h * .7, y + h]]], LIME, { k, ...lime });
        p.shape('flank', [slash(1.74, 1.84, .7, 1.2, .12)], LIME, { k, ...lime });
      });
      p.sheet(S.HEADLIGHT, BLACK, lime); p.trim();
    },
  },
];
// Draws one livery on a sheet: { w, h, rgb, gloss }.
function draw(livery) {
  const im = D.canvas(S.SIZE, S.SIZE, livery.base, livery.gloss ?? 255); const p = painter(im); livery.paint(p); p.strip(livery.strip); return im;
}
module.exports = { LIVERIES, draw, WHITE, BLACK };
