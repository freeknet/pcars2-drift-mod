// The three liveries. Sizes are metres on the car, places come from sheet.js. All words, numbers and shapes are our own.
//
// The idea of the set: the graphics belong to the whole car, not to the panels. The kit's painted parts take their paint from the same place of
// the sheet as the body beside them (place.js), so a stripe that starts on the door runs on across sill and fender, round the tail.
// Rules every design keeps (tested by tools/livery.js check):
// - A number or word lies on one panel, completely free of kit parts. Its place is measured by hidden.js, not guessed.
// - A stripe or field crosses from panel to panel, or ends in a point of its own. It never stops at a kit edge.
// - The middle of the engine cover (KIT_SQUARE) stays one plain colour. The stock trim and the stock wing posts are black.
'use strict';
const S = require('./sheet.js'), D = require('./draw.js');
const WHITE = [238, 238, 236], BLACK = [15, 15, 17];

// Paints a panel in metres. Panels: top [x across, z back] (bonnet, roof, pillars), side [z, y] with side k (door, sill, both fenders and the
// frame of the tail in one), bumper [way round the nose, y] with side k, fin [z, y] (outside of a wing fin), bar [x, y] (rear face of the
// ducktail), strip [x, 0 lower..1 upper edge].
// Every graphic is also noted in im.marks, for the check. o.name names it. Text is kind 'word', everything else 'field'.
function painter(im) {
  im.marks = []; const right = r => r.map(([x, y]) => [S.SIZE - x, y]), flip = ([a, b, c, d], k) => k < 0 ? [S.SIZE - c, b, S.SIZE - a, d] : [a, b, c, d];
  const maps = { top: ([x, z]) => S.maps.bonnet(x, z), fin: ([z, y], k) => S.fin(k, z, y), bar: ([x, y]) => S.tailBar(x, y), bumper: ([s, y], k) => S.maps.bumper(k * s, y), strip: ([x, t]) => S.maps.banner(x, t) };
  const areas = { fin: S.FIN, bar: S.TAIL_BAR, bumper: S.BUMPER_AREA, strip: S.BANNER_AREA }, all = [0, 0, S.SIZE, S.SIZE];
  const paint = (rings, colour, clip, { name, kind = 'field', ...o }) => { D.fill(im, rings, colour, { clip, ...o }); if (name) im.marks.push({ name, kind, rings: rings.map(r => cut(r, clip)).filter(r => r.length > 2) }); };
  function shape(panel, rings, colour, { k = 1, ...o } = {}) {
    const fine = rings.map(r => D.split(r, .03));
    if (panel !== 'side') return paint(fine.map(r => r.map(p => maps[panel](p, k))), colour, areas[panel] ? flip(areas[panel], k) : all, o);
    // The side of the car is two maps, which meet in front of the rear wheel. Each gets the whole shape, cut to its own area.
    for (const area of [S.FENDER, S.SIDE_FRONT]) paint(fine.map(r => r.map(([z, y]) => S.maps.door(k, z, y))), colour, flip(area, k), o);
    paint(fine.map(r => r.map(([z, y]) => S.maps.flank(k, z, y))), colour, flip(S.SIDE_REAR, k), { ...o, name: o.name && o.name + ', rear part' });
  }
  // How a reader's right and up lie on each panel. The bonnet reads from in front of the car, the roof from behind.
  const reader = { top: (a, b) => [a, b], roof: (a, b) => [-a, -b], door: (a, b, k) => [k * a, b], flank: (a, b, k) => [k * a, b], fin: (a, b, k) => [k * a, b], bar: (a, b) => [-a, b], strip: (a, b) => [a, b / .15] };
  const mapOf = { roof: maps.top, door: ([z, y], k) => S.maps.door(k, z, y), flank: ([z, y], k) => S.maps.flank(k, z, y), ...maps };
  function text(panel, s, at, size, colour, { k = 1, turn = 0, font, name = `"${s}" on the ${panel}`, ...o } = {}) { // must lie inside one map, so it does not go through 'side'
    const rings = D.place(D.word(s, font), [0, 0], size, turn).map(r => D.split(r, .02).map(([a, b]) => { const p = reader[panel](a, b, k); return mapOf[panel]([at[0] + p[0], at[1] + p[1]], k); }));
    paint(rings, colour, all, { kind: 'word', name, ...o });
  }
  const badge = (panel, ring, colour, { k = 1, ...o }) => paint([D.split(ring, .02).map(p => mapOf[panel](p, k))], colour, all, { kind: 'word', ...o }); // a plate behind a number
  const sheet = (ring, colour, o = {}) => { for (const r of [ring, right(ring)]) D.fill(im, [r], colour, o); }; // sheet pixels, both sides
  const box = ([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d]], both = f => [1, -1].forEach(f);
  // The stock tail panel behind the lights shows inside the kit's frame, so it takes the frame's colour.
  const tail = (c, o) => D.fill(im, [box([494, 1712, 1554, 1800])], c, o);
  // Fields that belong to the kit alone. fins(outer, inner), straps(c), bar(c): colour or [colour, gloss]
  const fins = (outer, inner, o) => { sheet(box(grow(S.FIN)), outer, o); sheet(box(grow(S.FIN_IN)), inner, o); }, straps = (c, o) => sheet(box(grow(S.STRAP)), c, o), bar = (c, o) => D.fill(im, [box(S.TAIL_BAR)], c, o);
  const trim = () => { for (const r of [...Object.values(S.TRIM), ...Object.values(S.POSTS)]) sheet(r, BLACK); };
  const strip = ({ text: s, ground, ink }) => { shape('strip', [[[-.6, 0], [.6, 0], [.6, 1], [-.6, 1]]], ground, { gloss: 200 }); text('strip', s, [0, .5], .085, ink, { name: '' }); }; // across the top of the windscreen
  return { shape, text, badge, sheet, both, tail, fins, straps, bar, trim, strip };
}
const grow = ([a, b, c, d], m = 6) => [a - m, b - m, c + m, d + m];
const cut = (ring, [x0, y0, x1, y1]) => [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]].reduce((r, [k, v, s]) => r.flatMap((a, i) => { const b = r[(i + 1) % r.length], p = (a[k] - v) * s, q = (b[k] - v) * s; return [...(p >= 0 ? [a] : []), ...(p * q < 0 ? [a.map((w, j) => w + (b[j] - w) * p / (p - q))] : [])]; }), ring);
const mirror = ring => ring.map(([x, z]) => [-x, z]);
const both = (panel, ring, colour, p, o) => { p.shape(panel, [ring], colour, o); p.shape(panel, [mirror(ring)], colour, o); };
const circle = (x, y, r, n = 48) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * 2 * Math.PI), y + r * Math.sin(i / n * 2 * Math.PI)]);
// Slanted bar on the side: from z0 to z1 at height y0, leaning back by `lean` metres at y1.
const slash = (z0, z1, y0, y1, lean) => [[z0, y0], [z1, y0], [z1 + lean, y1], [z0 + lean, y1]];
const TOP = 1.05, LOW = .04, END = 2.2; // past the edges of the car: a field that reaches them covers the panel to its end

const RED = [172, 4, 8], RACE = [184, 6, 12], GOLD = [198, 142, 36], LIME = [178, 230, 0];
const LIVERIES = [
  {
    // Red front, black rear. One line parts them: it starts behind the front wheel, climbs over sill and door, crosses the crest of the rear
    // fender and runs up the pillar to the black roof.
    id: 1, name: 'Drift Red #32', file: 'drift_f40_livery01', base: RED, strip: { text: 'SIDEWAYS', ground: BLACK, ink: WHITE },
    paint(p) {
      const spear = (a, b, c) => [[-a, -.6], [a, -.6], [b, -1.85], [c, -2.24], [-c, -2.24], [-b, -1.85]];
      // white bars over each front fender, bent forward on the bonnet, where the black spear takes them up
      for (const z of [-1.13, -1.02]) both('top', [[.66, z + .05], [.66, z + .112], [.40, z - .038], [.40, z - .10]], WHITE, p, { name: 'bonnet bars' });
      for (const [d, c] of [[.05, WHITE], [.025, RED], [0, BLACK]]) p.shape('top', [spear(.42 + d, .22 + d, .15 + d)], c, d ? {} : { name: 'bonnet spear' });
      const rear = d => [[0, -.32], [.8, -.32], [.8, .16 - d], [.63 + d * .5, .46 - d], [.78, .72 - d], [.9, .72 - d], [.9, 2.3], [0, 2.3]];
      for (const [d, c] of [[.062, WHITE], [.045, RED], [.026, WHITE], [0, BLACK]]) both('top', rear(d), c, p, d ? {} : { name: 'black roof and deck' });
      p.text('top', '32', [0, -1.25], .27, WHITE);
      p.fins(RED, BLACK); p.straps(WHITE); p.bar(BLACK); p.tail(BLACK);
      p.both(k => {
        const blade = d => [[-1.02 - d * 2.6, LOW], [-.80, .16 + d], [.34 - d * .4, .42 + d], [.60 - d, .64 + d * .4], [.72 - d, .86], [.72 - d, TOP], [END, TOP], [END, LOW]];
        for (const [d, c] of [[.062, WHITE], [.045, RED], [.026, WHITE], [0, BLACK]]) p.shape('side', [blade(d)], c, { k, ...(d ? {} : { name: 'black rear' }) });
        for (const z of [-1.13, -1.02]) p.shape('side', [slash(z, z + .062, .3, TOP, .05)], WHITE, { k, name: 'fender bars' });
        p.text('door', '32', [-.20, .583], .215, WHITE, { k });
        p.text('flank', '32', [1.825, .655], .12, WHITE, { k });
      });
      p.text('bar', 'SIDEWAYS', [0, .806], .046, WHITE);
    },
  },
  {
    // White front, red rear, parted by a steep slant with a gold and a red bar ahead of it. The same slant crosses the front fenders and goes on
    // over the windscreen pillars, along the roof and back into the red rear.
    id: 2, name: 'Drift White #73', file: 'drift_f40_livery02', base: WHITE, strip: { text: 'FULL LOCK', ground: RACE, ink: WHITE },
    paint(p) {
      const sides = (ring, c, o) => both('top', ring, c, p, o);
      const blade = (x0, x1, z0, z1, n0, n1) => [[x0, z0], [x1, z0 + .1], [n1, z1], [n0, z1]]; // bonnet: blades running to a point at the nose
      sides(blade(.35, .56, -.98, -2.24, .09, .17), RACE, { name: 'bonnet blades' }); sides(blade(.285, .325, -.98, -2.24, .05, .068), GOLD);
      p.text('top', '73', [0, -1.22], .25, RACE);
      // from the front fender over the pillar and along the roof edge
      sides([[.66, -1.05], [.66, -.87], [.80, -.60], [.80, .84], [.585, .86], [.54, .56], [.40, -.32], [.44, -.62]], RACE, { name: 'roof blades' }); sides([[.37, -.32], [.335, -.32], [.505, .56], [.55, .86], [.585, .86], [.54, .56]], GOLD);
      sides([[0, .845], [.9, .845], [.9, 2.3], [0, 2.3]], RACE, { name: 'red deck' }); sides([[0, .795], [.56, .795], [.56, .825], [0, .825]], GOLD);
      p.fins(WHITE, RACE); p.straps(RACE); p.bar(RACE); p.tail(RACE);
      p.both(k => {
        const edge = (a, b) => slash(a, b, LOW, TOP, .80);
        p.shape('side', [[[.08, LOW], [END, LOW], [END, TOP], [.88, TOP]]], RACE, { k, name: 'red rear' });
        p.shape('side', [edge(.005, .042)], GOLD, { k, name: 'side bars' }); p.shape('side', [edge(-.065, -.03)], RACE, { k, name: 'side bars' });
        p.shape('side', [edge(-1.85, -1.67)], RACE, { k, name: 'front fender bars' }); p.shape('side', [edge(-1.635, -1.60)], GOLD, { k, name: 'front fender bars' });
        p.text('door', '73', [-.24, .583], .215, RACE, { k }); p.text('flank', '73', [1.825, .655], .12, WHITE, { k });
      });
      p.text('bar', 'FULL LOCK', [0, .806], .046, WHITE);
      p.sheet(S.HEADLIGHT, BLACK);
    },
  },
  {
    // Matt black with lime splinters. One pack flies back from the nose over the front fenders, one flies forward from the tail.
    id: 3, name: 'Drift Black #06', file: 'drift_f40_livery03', base: [18, 18, 20], gloss: 15, strip: { text: 'NO GRIP', ground: LIME, ink: BLACK },
    paint(p) {
      const INK = [10, 10, 11], shiny = { gloss: 255 }, lime = { gloss: 200 };
      both('top', [[0, -.32], [.8, -.32], [.8, .72], [.62, .83], [0, .83]], INK, p, { ...shiny, name: 'shiny roof' }); // like the visor of a helmet
      // one wide and one thin lime stripe on the car's left, from the nose to the windscreen
      for (const [a, b] of [[.225, .385], [.41, .43]]) p.shape('top', [[[a, -2.24], [b, -2.24], [b, -.6], [a, -.6]]], LIME, { ...lime, name: 'bonnet stripes' });
      p.text('top', '06', [-.2, -1.24], .27, LIME, lime);
      // the splinters go on from the fenders: three points on the bonnet, one long wedge on the deck
      both('top', [[.64, -1.82], [.50, -1.50], [.64, -1.58]], LIME, p, { ...lime, name: 'bonnet splinters' }); both('top', [[.64, -1.62], [.47, -1.16], [.64, -1.40]], LIME, p, lime);
      both('top', [[.95, 1.05], [.80, 1.05], [.50, 2.02], [.50, 2.3], [.95, 2.3]], LIME, p, { ...lime, name: 'deck wedges' });
      p.fins(LIME, INK, lime); p.straps(LIME, lime); p.bar(LIME, lime); p.tail(LIME, lime);
      p.both(k => {
        const splinter = (tip, z, y0, y1) => [[tip[0], tip[1]], [z, y0], [z, y1]];
        p.shape('side', [[[-2.6, LOW], [-2.6, TOP], [-1.40, TOP], [-1.22, .80], [-1.36, .75], [-.93, .67], [-1.42, .58], [-1.62, .30], [-.62, .20], [-1.7, .10], [-1.7, LOW]]], LIME, { k, ...lime, name: 'front splinters' });
        p.shape('bumper', [[[1.62, 0], [1.62, .5], [1.0, .46], [1.0, .37], [.70, .275], [1.0, .225], [1.0, .15], [.84, .09], [1.1, .05]]], LIME, { k, ...lime, name: 'bumper splinters' });
        p.shape('side', [[[END, LOW], [END, TOP], [1.05, TOP], [1.05, .70], [.36, .485], [1.25, .63], [1.45, .575], [1.62, .52], [1.7, LOW]]], LIME, { k, ...lime, name: 'rear splinters' });
        p.shape('side', [splinter([-.55, .335], 1.02, .10, .44)], LIME, { k, ...lime, name: 'sill splinter' }); p.shape('side', [splinter([-.36, .13], .95, LOW, .075)], LIME, { k, ...lime });
        p.text('door', '06', [-.20, .583], .215, LIME, { k, ...lime }); p.text('flank', '06', [1.825, .655], .12, INK, { k, ...shiny });
      });
      p.text('bar', 'NO GRIP', [0, .806], .046, INK, shiny);
      p.sheet(S.HEADLIGHT, BLACK, lime);
    },
  },
];
// Draws one livery on a sheet: { w, h, rgb, gloss, marks }. The black trim and the windscreen strip go on last.
function draw(livery) {
  const im = D.canvas(S.SIZE, S.SIZE, livery.base, livery.gloss ?? 255), p = painter(im); im.base = { colour: livery.base, gloss: livery.gloss ?? 255 };
  livery.paint(p); p.trim(); p.strip(livery.strip); return im;
}
module.exports = { LIVERIES, draw, WHITE, BLACK };
