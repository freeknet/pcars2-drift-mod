// The seven liveries. Sizes are metres on the car, places come from sheet.js. All words, numbers and shapes are our own.
//
// The idea of the set: the graphics belong to the whole car, not to the panels. The kit's painted parts take their paint from the same place of
// the sheet as the body beside them (place.js), so a stripe that starts on the door runs on across sill and fender, round the tail.
// Rules every design keeps (tested by tools/livery.js check):
// - A number or word lies on one panel, completely free of kit parts and of the gaps, scoops and vents of the real car. Its place is measured by
//   hidden.js, not guessed. On the bonnet that leaves the front panel, between the opening and the nose vent: on the lid behind it the windscreen
//   covers the top of every number that is large enough to read.
// - A number keeps clear of lines of its own colour, or the two run together from a distance (ROOM in hidden.js).
// - No words on the wing flap: the main blade hides the lower part of them from the driving camera.
// - A stripe or field crosses from panel to panel, or ends in a point of its own. It never stops at a kit edge.
// - The middle of the engine cover (KIT_SQUARE) stays one plain colour. The stock trim and the stock wing posts are black.
// - The inside of the door scoop (SCOOP_IN) has the livery's base colour, which is the colour of the door in all of them. draw() sees to it.
// - The rolled-in front edge of the door (ROLL) goes on with the paint of the door behind it. draw() copies it, a design need not care.
// - The mirrors (MIRROR) have the plain base colour. draw() sees to it.
// - The rib and the end walls of the bonnet opening (RIB, WALL) have the paint of the bonnet beside them, and the two pieces of our front fender that made room
//   for them (MOVED) keep the paint the design gives the fender there. draw() copies both.
// - The deep edge behind the rear side window (RECESS) has the paint of the pillar beside it. draw() copies it.
'use strict';
const S = require('./sheet.js'), D = require('./draw.js'), { ROOM } = require('./hidden.js');
// White and cream stay at 215 or below. Stock white is about 192, and ours burned out in full sun at 238 (visuals/materials.md).
const WHITE = [212, 212, 210], BLACK = [15, 15, 17];
const STICKER = 205; // gloss of numbers, words and plates on shiny paint: foil is a little duller than the clear coat round it

// Paints a panel in metres. Panels: top [x across, z back] (bonnet, roof, pillars), side [z, y] with side k (door, sill, both fenders and the
// frame of the tail in one), bumper [way round the nose, y] with side k, fin [z, y] (outside of a wing fin), bar [x, y] (rear face of the
// ducktail), strip [x, 0 lower..1 upper edge].
// Every graphic is also noted in im.marks, for the check. o.name names it. Text is kind 'word', everything else 'field'.
function painter(im) {
  im.marks = []; const right = r => r.map(([x, y]) => [S.SIZE - x, y]), flip = ([a, b, c, d], k) => k < 0 ? [S.SIZE - c, b, S.SIZE - a, d] : [a, b, c, d];
  const f = im.k; // pixels of this picture for one of the sheet. Only the code that goes over single pixels needs it
  const maps = { top: ([x, z]) => S.maps.bonnet(x, z), fin: ([z, y], k) => S.fin(k, z, y), bar: ([x, y]) => S.tailBar(x, y), flap: ([x, t]) => S.flap(x, t), bumper: ([s, y], k) => S.maps.bumper(k * s, y), strip: ([x, t]) => S.maps.banner(x, t) };
  const areas = { fin: S.FIN, bar: S.TAIL_BAR, flap: S.FLAP, bumper: S.BUMPER_AREA, strip: S.BANNER_AREA }, all = [0, 0, S.SIZE, S.SIZE];
  const paint = (rings, colour, clip, { name, kind = 'field', on, ...o }) => { const beside = kind === 'word' && !on && mixed(rings); D.fill(im, rings, colour, { clip, ...o }); if (name) im.marks.push({ name, kind, beside, rings: rings.map(r => cut(r, clip)).filter(r => r.length > 2) }); };
  // Is there more than one colour within ROOM of these rings? Asked before a word is painted, so that its own colour does not count. 1 m is 530 pixels across and 335 along.
  const at = (x, y) => { const i = 3 * (Math.max(0, Math.min(im.h - 1, Math.round(y * f))) * im.w + Math.max(0, Math.min(im.w - 1, Math.round(x * f)))); return [im.rgb[i], im.rgb[i + 1], im.rgb[i + 2]]; };
  const mixed = rings => { const c = at(...rings[0][0]); return rings.flat().some(([x, y]) => [0, .4, .7, 1].some(r => Array.from({ length: 16 }, (_, i) => i / 8 * Math.PI).some(a => at(x + Math.cos(a) * r * ROOM * 530, y + Math.sin(a) * r * ROOM * 335).reduce((s, v, k) => s + Math.abs(v - c[k]), 0) > 60))); };
  function shape(panel, rings, colour, { k = 1, ...o } = {}) {
    const fine = rings.map(r => D.split(r, .03));
    if (panel !== 'side') return paint(fine.map(r => r.map(p => maps[panel](p, k))), colour, areas[panel] ? flip(areas[panel], k) : all, o);
    // The side of the car is two maps, which meet in front of the rear wheel. Each gets the whole shape, cut to its own area.
    for (const area of [S.FENDER, S.SIDE_FRONT]) paint(fine.map(r => r.map(([z, y]) => S.maps.door(k, z, y))), colour, flip(area, k), o);
    paint(fine.map(r => r.map(([z, y]) => S.maps.flank(k, z, y))), colour, flip(S.SIDE_REAR, k), { ...o, name: o.name && o.name + ', rear part' });
  }
  // How a reader's right and up lie on each panel. The bonnet reads from in front of the car, the roof from behind.
  const reader = { top: (a, b) => [a, b], roof: (a, b) => [-a, -b], door: (a, b, k) => [k * a, b], flank: (a, b, k) => [k * a, b], fin: (a, b, k) => [k * a, b], bar: (a, b) => [-a, b], flap: (a, b) => [-a * 3.3, b / .125], strip: (a, b) => [a, b / .15] };
  const mapOf = { roof: maps.top, door: ([z, y], k) => S.maps.door(k, z, y), flank: ([z, y], k) => S.maps.flank(k, z, y), ...maps };
  function text(panel, s, at, size, colour, { k = 1, turn = 0, font, name = `"${s}" on the ${panel}`, ...o } = {}) { // must lie inside one map, so it does not go through 'side'
    const rings = D.place(D.word(s, font), [0, 0], size, turn).map(r => D.split(r, .02).map(([a, b]) => { const p = reader[panel](a, b, k); return mapOf[panel]([at[0] + p[0], at[1] + p[1]], k); }));
    paint(rings, colour, all, { kind: 'word', name, gloss: foil(), ...o });
  }
  const foil = () => im.base.gloss > STICKER ? STICKER : null; // on matt paint a design gives the gloss itself
  const badge = (panel, ring, colour, { k = 1, ...o }) => paint([D.split(ring, .02).map(p => mapOf[panel](p, k))], colour, all, { kind: 'word', gloss: foil(), ...o }); // a plate behind a number
  const sheet = (ring, colour, o = {}) => { for (const r of [ring, right(ring)]) D.fill(im, [r], colour, o); }; // sheet pixels, both sides
  const box = ([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d]], both = f => [1, -1].forEach(f);
  // The stock tail panel behind the lights shows inside the kit's frame, so it takes the frame's colour.
  const tail = (c, o) => D.fill(im, [box([494, 1712, 1554, 1800])], c, o);
  // Fields that belong to the kit alone. fins(outer, inner), straps(c), bar(c): colour or [colour, gloss]
  const fins = (outer, inner, o) => { sheet(box(grow(S.FIN)), outer, o); sheet(box(grow(S.FIN_IN)), inner, o); }, straps = (c, o) => sheet(box(grow(S.STRAP)), c, o), bar = (c, o) => D.fill(im, [box(S.TAIL_BAR)], c, o), flap = (c, o) => D.fill(im, [box(S.FLAP)], c, o);
  const trim = () => { for (const r of [...Object.values(S.TRIM), ...Object.values(S.POSTS)]) sheet(r, BLACK); };
  const strip = ({ text: s, size = .085, ground, ink }) => { const [low, high] = S.STRIP_ENDS; shape('strip', [[[-low, 0], [low, 0], [high, 1], [-high, 1]]], ground, { gloss: 200 }); text('strip', s, [0, .5], size, ink, { name: '' }); }; // across the top of the windscreen
  const scoop = (c, gloss) => sheet(S.SCOOP_IN, c, { gloss }); // the inside of the door scoop
  // The rolled-in front edge of the door has a strip of its own on the sheet, in the middle of what the designs paint as fender. Without this it shows a
  // piece of whatever stripe runs there: a thin blue line down the red door, seen in the game.
  const big = box => box.map(v => v * f), right1 = x => im.w - 1 - x; // a box or place of the sheet in pixels of this picture, and the same column on the other half
  const copy = (to, from) => { im.gloss[to] = im.gloss[from]; if (im.sticker) im.sticker[to] = im.sticker[from]; for (let k = 0; k < 3; k++) im.rgb[3 * to + k] = im.rgb[3 * from + k]; };
  const roll = () => { const [x0, y0, x1, y1] = big(S.ROLL); for (let x = x0; x < x1; x++) { const [u, v] = big(S.besideRoll(x / f)); for (const [a, b] of [[x, u], [right1(x), right1(u)]]) for (let y = y0; y < y1; y++) copy(y * im.w + a, v * im.w + b); } };
  // The walls of the nose vent take the paint of the bonnet beside it, row by row.
  const vent = () => { const [x0, y0, x1, y1] = big(S.VENT), u = (S.MID - S.BESIDE_VENT) * f; for (const h of [x => x, right1]) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) copy(y * im.w + h(x), y * im.w + h(u)); };
  // The bonnet opening. First the paint of our two fender pieces goes to their new place, then the rib and the end walls take one plain colour from the bonnet beside them,
  // and the edge behind the rear side window one from the pillar.
  const mirrors = (c, gloss) => { const [x0, y0, x1, y1] = S.MIRROR; sheet([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], c, { gloss }); };
  const opening = () => {
    const halves = [x => x, right1], put = (to, gloss, c, sticker) => { im.gloss[to] = gloss; if (im.sticker) im.sticker[to] = sticker; for (let k = 0; k < 3; k++) im.rgb[3 * to + k] = c[k]; };
    for (const m of S.MOVED) { const [x0, y0, x1, y1] = big(m.box), n = Math.max(1, Math.ceil(1 / m.squeeze)); // rows that are pressed together are averaged
      for (const h of halves) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const sum = [0, 0, 0, 0, 0]; for (let q = 0; q < n; q++) { const [u, v] = big(S.unmoved(m, [x / f, (y + (q + .5) / n) / f])), i = Math.floor(v) * im.w + h(Math.round(u)); for (let k = 0; k < 3; k++) sum[k] += im.rgb[3 * i + k] / n; sum[3] += im.gloss[i] / n; if (im.sticker) sum[4] += im.sticker[i] / n; } put(y * im.w + h(x), Math.round(sum[3]), sum.map(Math.round), sum[4]); } }
    for (const part of [S.RIB, S.WALL, S.RECESS]) for (const h of halves) { const [x0, y0, x1, y1] = big(part.box), [u, v] = big(part.like), i = v * im.w + h(u), c = [...im.rgb.slice(3 * i, 3 * i + 3)], g = im.gloss[i], s = im.sticker?.[i]; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) put(y * im.w + h(x), g, c, s); }
  };
  return { shape, text, badge, sheet, both, tail, fins, straps, bar, flap, trim, strip, scoop, roll, vent, opening, mirrors };
}
const grow = ([a, b, c, d], m = 6) => [a - m, b - m, c + m, d + m];
const cut = (ring, [x0, y0, x1, y1]) => [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]].reduce((r, [k, v, s]) => r.flatMap((a, i) => { const b = r[(i + 1) % r.length], p = (a[k] - v) * s, q = (b[k] - v) * s; return [...(p >= 0 ? [a] : []), ...(p * q < 0 ? [a.map((w, j) => w + (b[j] - w) * p / (p - q))] : [])]; }), ring);
const mirror = ring => ring.map(([x, z]) => [-x, z]);
const both = (panel, ring, colour, p, o) => { p.shape(panel, [ring], colour, o); p.shape(panel, [mirror(ring)], colour, o); };
const circle = (x, y, r, n = 48) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * 2 * Math.PI), y + r * Math.sin(i / n * 2 * Math.PI)]);
// Slanted bar on the side: from z0 to z1 at height y0, leaning back by `lean` metres at y1.
const slash = (z0, z1, y0, y1, lean) => [[z0, y0], [z1, y0], [z1 + lean, y1], [z0 + lean, y1]];
// A stripe along a path: the strip between the offsets a and b, measured to the left of the way (up on the side, inwards on the deck). With `tip` it starts in a point.
function lane(path, a, b, tip = 0) {
  const n = path.length, dir = i => { const [p, q] = [path[i], path[i + 1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
  const edge = o => path.map((p, i) => { const d = dir(Math.max(0, i - 1)), e = dir(Math.min(n - 2, i)), m = [-(d[1] + e[1]) / 2, (d[0] + e[0]) / 2], q = o / (m[0] ** 2 + m[1] ** 2); return [p[0] + m[0] * q, p[1] + m[1] * q]; });
  const [d] = [dir(0)], c = (a + b) / 2, start = tip ? [[path[0][0] - d[0] * tip - d[1] * c, path[0][1] - d[1] * tip + d[0] * c]] : []; return [...start, ...edge(a), ...edge(b).reverse()];
}
// A smooth curve through the points.
const bend = (pts, n = 8) => [...pts.slice(1).flatMap((c, i) => { const b = pts[i], a = pts[i - 1] || b, d = pts[i + 2] || c; return Array.from({ length: n }, (_, j) => { const t = j / n; return [0, 1].map(k => b[k] + t * ((c[k] - a[k]) + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * b[k] - a[k] - 3 * c[k] + d[k]))) / 2); }); }), pts.at(-1)];
const TOP = 1.05, LOW = .04, END = 2.2; // past the edges of the car: a field that reaches them covers the panel to its end

const RED = [172, 4, 8], RACE = [184, 6, 12], GOLD = [198, 142, 36], LIME = [178, 230, 0];
const ENDURO = [190, 10, 14], NAVY = [20, 44, 122], GREEN = [12, 58, 42], CREAM = [214, 203, 174], ORANGE = [214, 92, 24], VIOLET = [50, 18, 84], SILVER = [196, 198, 206], BLUE = [12, 46, 110];
// In the order of the menu. `id` is the number in the livery list. The game saves the number of the chosen livery, and a number that is not in the list
// becomes the last entry, the plain custom livery. So the classic red one has 51, the number of the stock "Team France #40". See README.md.
const LIVERIES = [
  {
    // Red front, black rear. One line parts them: it starts behind the front wheel, climbs over sill and door, crosses the crest of the rear
    // fender and runs up the pillar to the black roof.
    id: 1, name: 'Drift Red #32', file: 'drift_f40_livery01', base: RED, strip: { text: 'SIDEWAYS', ground: BLACK, ink: WHITE },
    paint(p) {
      const spear = (a, b, c) => [[-a, -.6], [a, -.6], [b, -1.85], [c, -2.24], [-c, -2.24], [-b, -1.85]];
      // white bars over each front fender, bent forward on the bonnet, where the black spear takes them up
      for (const z of [-1.18, -1.07]) both('top', [[.66, z + .05], [.66, z + .112], [.40, z - .038], [.40, z - .10]], WHITE, p, { name: 'bonnet bars' });
      for (const [d, c] of [[.05, WHITE], [.025, RED], [0, BLACK]]) p.shape('top', [spear(.42 + d, .22 + d, .15 + d)], c, d ? {} : { name: 'bonnet spear' });
      // It reaches under the windscreen strip, or a red hair line stays between the two.
      const rear = d => [[0, -.36], [.8, -.36], [.8, .16 - d], [.63 + d * .5, .46 - d], [.78, .72 - d], [.9, .72 - d], [.9, 2.3], [0, 2.3]];
      for (const [d, c] of [[.062, WHITE], [.045, RED], [.026, WHITE], [0, BLACK]]) both('top', rear(d), c, p, d ? {} : { name: 'black roof and deck' });
      p.text('top', '32', [0, -1.842], .16, WHITE);
      p.fins(RED, BLACK); p.straps(WHITE); p.bar(BLACK); p.flap(RED); p.tail(BLACK);
      p.both(k => {
        const blade = d => [[-1.02 - d * 2.6, LOW], [-.80, .16 + d], [.34 - d * .4, .42 + d], [.60 - d, .64 + d * .4], [.72 - d, .86], [.72 - d, TOP], [END, TOP], [END, LOW]];
        for (const [d, c] of [[.062, WHITE], [.045, RED], [.026, WHITE], [0, BLACK]]) p.shape('side', [blade(d)], c, { k, ...(d ? {} : { name: 'black rear' }) });
        for (const z of [-1.18, -1.07]) p.shape('side', [slash(z, z + .062, .3, TOP, .05)], WHITE, { k, name: 'fender bars' });
        p.text('door', '32', [-.5765, .572], .15, WHITE, { k });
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
      const blade = (x0, x1, z0, z1, n0, n1) => [[x0, z0], [x1, z0 + .1], [n1, z1], [n0, z1]]; // bonnet: blades that close in towards the nose, with room for the number between them
      sides(blade(.35, .56, -.98, -2.24, .205, .285), RACE, { name: 'bonnet blades' }); sides(blade(.285, .325, -.98, -2.24, .165, .183), GOLD);
      p.text('top', '73', [0, -1.842], .16, RACE);
      // from the front fender over the pillar and along the roof edge
      sides([[.66, -1.05], [.66, -.87], [.80, -.60], [.80, .84], [.585, .86], [.54, .56], [.40, -.32], [.44, -.62]], RACE, { name: 'roof blades' }); sides([[.37, -.32], [.335, -.32], [.505, .56], [.55, .86], [.585, .86], [.54, .56]], GOLD);
      sides([[0, .845], [.9, .845], [.9, 2.3], [0, 2.3]], RACE, { name: 'red deck' }); sides([[0, .795], [.56, .795], [.56, .825], [0, .825]], GOLD);
      p.fins(WHITE, RACE); p.straps(RACE); p.bar(RACE); p.flap(WHITE); p.tail(RACE);
      p.both(k => {
        const edge = (a, b) => slash(a, b, LOW, TOP, .80);
        p.shape('side', [[[.08, LOW], [END, LOW], [END, TOP], [.88, TOP]]], RACE, { k, name: 'red rear' });
        p.shape('side', [edge(.005, .042)], GOLD, { k, name: 'side bars' }); p.shape('side', [edge(-.065, -.03)], RACE, { k, name: 'side bars' });
        p.shape('side', [edge(-1.85, -1.67)], RACE, { k, name: 'front fender bars' }); p.shape('side', [edge(-1.635, -1.60)], GOLD, { k, name: 'front fender bars' });
        p.text('door', '73', [-.5765, .572], .15, RACE, { k }); p.text('flank', '73', [1.825, .655], .12, WHITE, { k });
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
      p.text('top', '06', [-.235, -1.862], .19, LIME, lime);
      // the splinters go on from the fenders: three points on the bonnet, one long wedge on the deck
      both('top', [[.64, -1.82], [.50, -1.50], [.64, -1.58]], LIME, p, { ...lime, name: 'bonnet splinters' }); both('top', [[.64, -1.62], [.47, -1.16], [.64, -1.40]], LIME, p, lime);
      both('top', [[.95, 1.05], [.80, 1.05], [.50, 2.02], [.50, 2.3], [.95, 2.3]], LIME, p, { ...lime, name: 'deck wedges' });
      p.fins(LIME, INK, lime); p.straps(LIME, lime); p.bar(LIME, lime); p.flap(LIME, lime); p.tail(LIME, lime);
      p.both(k => {
        const splinter = (tip, z, y0, y1) => [[tip[0], tip[1]], [z, y0], [z, y1]];
        p.shape('side', [[[-2.6, LOW], [-2.6, TOP], [-1.40, TOP], [-1.22, .80], [-1.36, .75], [-.93, .67], [-1.42, .58], [-1.62, .30], [-1.10, .20], [-1.7, .10], [-1.7, LOW]]], LIME, { k, ...lime, name: 'front splinters' });
        p.shape('bumper', [[[1.62, 0], [1.62, .5], [1.0, .46], [1.0, .37], [.70, .275], [1.0, .225], [1.0, .15], [.84, .09], [1.1, .05]]], LIME, { k, ...lime, name: 'bumper splinters' });
        p.shape('side', [[[END, LOW], [END, TOP], [1.05, TOP], [1.05, .70], [.36, .485], [1.25, .63], [1.45, .575], [1.62, .52], [1.7, LOW]]], LIME, { k, ...lime, name: 'rear splinters' });
        p.shape('side', [splinter([-.55, .335], 1.02, .10, .44)], LIME, { k, ...lime, name: 'sill splinter' }); p.shape('side', [splinter([-.36, .13], .95, LOW, .075)], LIME, { k, ...lime });
        p.text('door', '06', [-.5765, .572], .15, LIME, { k, ...lime }); p.text('flank', '06', [1.825, .655], .12, INK, { k, ...shiny });
      });
      p.text('bar', 'NO GRIP', [0, .806], .046, INK, shiny);
      p.sheet(S.HEADLIGHT, BLACK, lime);
    },
  },
  {
    // Metallic blue over a black sill, parted by one gold line, to go with the gold wheels. Most of the car is open paint, because this livery is there for the
    // paint: it changes with the angle. `metal` gives it a material of its own (tools/livery.js). colour is what the metal flakes throw back, 0 to 255, about
    // twice as bright as the paint, as in the stock pearl blue. power: how tight that glow is, stock 10 to 16.
    id: 4, name: 'Drift Metallic #27', file: 'drift_f40_livery07', base: BLUE, metal: { colour: [30, 98, 214], power: 12 }, strip: { text: 'WIDE OPEN', ground: BLACK, ink: GOLD },
    paint(p) {
      p.fins(BLUE, BLACK); p.straps(GOLD); p.bar(BLUE); p.flap(BLACK);
      p.text('top', '27', [0, -1.842], .16, WHITE);
      both('top', lane([[.95, .76], ...bend([[.86, .76], [.74, .79], [.67, .90], [.63, 1.10], [.61, 1.5], [.61, 2.3]])], -.009, .009), GOLD, p, { name: 'gold line on the deck' });
      p.tail(BLUE); // after the line, which would end on the tail
      p.both(k => {
        const edge = [...bend([[-.50, .16], [0, .205], [.32, .285], [.54, .40], [.68, .55], [.75, .70], [.76, .80]])];
        p.shape('side', [[[-1.02, LOW], [-.93, .115], ...bend([[-.80, .125], [-.50, .135], [0, .165], [.34, .215]]), [.62, LOW]]], BLACK, { k, name: 'black sill' });
        p.shape('side', [lane([...edge, [.76, TOP]], -.009, .009, .3)], GOLD, { k, name: 'gold line' });
        p.text('door', '27', [-.5765, .572], .15, WHITE, { k }); p.text('flank', '27', [1.825, .655], .12, WHITE, { k });
      });
      p.text('bar', 'WIDE OPEN', [0, .806], .046, GOLD);
      p.sheet(S.HEADLIGHT, BLACK);
    },
  },
  {
    // Classic endurance red. One blue ribbon with white edges is tied round the car: it crosses the bonnet with the big word on it, comes down
    // over the front fenders, runs back along the sills, climbs the rear fenders and covers the whole tail. One more white line goes ahead of it.
    id: 51, name: 'Drift Classic #48', file: 'drift_f40_livery04', base: ENDURO, strip: { text: 'ALL ANGLE', ground: WHITE, ink: NAVY },
    paint(p) {
      for (const [d, c] of [[.024, WHITE], [0, NAVY]]) p.shape('top', [[[0, -1.40 - d], [.66, -1.24 - d], [.9, -1.24 - d], [.9, -1.02 + d], [.66, -1.02 + d], [0, -1.12 + d], [-.66, -1.02 + d], [-.9, -1.02 + d], [-.9, -1.24 - d], [-.66, -1.24 - d]]], c, d ? {} : { name: 'ribbon on the bonnet' });
      both('top', [[0, -1.476], [.66, -1.316], [.9, -1.316], [.9, -1.300], [.66, -1.300], [0, -1.460]], WHITE, p, { name: 'line on the bonnet' });
      p.text('top', 'TAIL OUT', [0, -1.842], .155, WHITE);
      p.fins(ENDURO, NAVY); p.straps(WHITE); p.bar(NAVY); p.flap(WHITE); p.tail(NAVY);
      p.both(k => {
        const ribbon = d => [[-1.24 - d, TOP], [-1.24 - d, .80], [-1.02 - d, .30], [-1.02 - d, LOW], [END, LOW], [END, TOP], [1.86 - d, TOP], [1.60 - d, .64 + d], [.98, .64 + d], [.52, .36 + d], [-.72 + d * .5, .36 + d], [-.84 + d, .46 + d * .5], [-1.02 + d, .80], [-1.02 + d, TOP]]; // its rear edge meets the door only below the number
        for (const [d, c] of [[.024, WHITE], [0, NAVY]]) p.shape('side', [ribbon(d)], c, { k, ...(d ? {} : { name: 'ribbon' }) });
        p.shape('side', [[[-1.316, TOP], [-1.316, .80], [-1.096, .30], [-1.080, .30], [-1.300, .80], [-1.300, TOP]]], WHITE, { k, name: 'line on the fender' });
        p.text('door', '48', [-.5765, .572], .15, WHITE, { k }); p.text('flank', '48', [1.825, .655], .12, WHITE, { k });
      });
      p.text('bar', 'TAIL OUT', [0, .806], .046, WHITE);
      p.sheet(S.HEADLIGHT, BLACK);
    },
  },
  {
    // Dark green with a pack of three stripes, cream, orange and cream. On the bonnet and roof it runs down the middle, on each side it starts in
    // points behind the front wheel, runs back along the sill, climbs the rear fender and goes on along the deck. Numbers on round cream plates.
    id: 52, name: 'Drift Retro #15', file: 'drift_f40_livery05', base: GREEN, strip: { text: 'SLOW HANDS', ground: CREAM, ink: GREEN },
    paint(p) {
      const UP = .86, LANES = [[.030, .085, CREAM], [-.030, .012, ORANGE], [-.085, -.048, CREAM]], name = 'stripes';
      for (const [a, b, c] of [[-.17, -.06, CREAM], [-.04, .04, ORANGE], [.06, .17, CREAM]]) p.shape('top', [[[a, -2.24], [b, -2.24], [b, -.72], [a, -.72]], [[a, -.36], [b, -.36], [b, .83], [a, .83]]], c, { name }); // not on the windscreen
      const plate = (panel, at, r, size, o) => { p.badge(panel, circle(...at, r), CREAM, { ...o, name: `plate on the ${panel}` }); p.text(panel, '15', at, size, GREEN, { ...o, on: true }); };
      plate('top', [.322, -1.905], .118, .13); // beside the stripes: between the opening and the nose vent there is no room for a plate
      for (const [a, b, c] of LANES) both('top', lane([[.90, UP], [.66, UP], [.66, 2.3]], a, b), c, p, { name: 'stripes on the deck' });
      p.fins(GREEN, ORANGE); p.straps(ORANGE); p.bar(GREEN); p.flap(CREAM); p.tail(GREEN);
      p.both(k => {
        LANES.forEach(([a, b, c], i) => p.shape('side', [lane([[-.45 + i * .1, .36], [.28 + UP - .72, .36], [UP, .70], [UP, TOP]], a, b, .25)], c, { k, name }));
        plate('door', [-.605, .577], .105, .12, { k }); p.text('flank', '15', [1.825, .655], .12, CREAM, { k });
      });
      p.text('bar', 'SLOW HANDS', [0, .806], .046, CREAM);
      p.sheet(S.HEADLIGHT, BLACK);
    },
  },
  {
    // One deep colour, so that the shape of the kit speaks. A single fine line on each side: along the sill, up the rear fender, along the deck.
    id: 53, name: 'Drift Violet #9', file: 'drift_f40_livery06', base: VIOLET, strip: { text: 'LOW KEY', size: .055, ground: VIOLET, ink: SILVER },
    paint(p) {
      p.fins(VIOLET, VIOLET); p.straps(SILVER); p.bar(VIOLET); p.flap(VIOLET);
      both('top', lane([[.95, .76], ...bend([[.86, .76], [.74, .79], [.67, .90], [.63, 1.10], [.61, 1.5], [.61, 2.3]])], -.007, .007), SILVER, p, { name: 'fine line on the deck' });
      p.tail(VIOLET); // after the line, which would end on the tail
      p.both(k => {
        p.shape('side', [lane([...bend([[-.45, .16], [0, .205], [.32, .285], [.54, .40], [.68, .55], [.75, .70], [.76, .80]]), [.76, TOP]], -.007, .007, .3)], SILVER, { k, name: 'fine line' });
        p.text('door', '9', [-.56, .50], .06, SILVER, { k });
      });
      p.text('bar', 'LOW KEY', [0, .806], .04, SILVER);
    },
  },
];
// Draws one livery on a sheet: { w, h, k, rgb, gloss, marks }, and sticker for a paint with metal in it. k = 2 draws everything anew with twice the pixels each way.
// The door scoop, the bonnet opening, the front edge of the door, the black trim and the windscreen strip go on last.
function draw(livery, k = 1) {
  const im = D.canvas(S.SIZE, S.SIZE, livery.base, livery.gloss ?? 255, k), p = painter(im); im.base = { colour: livery.base, gloss: livery.gloss ?? 255 };
  if (livery.metal) { im.metal = livery.metal; im.sticker = new Float32Array(im.w * im.h); }
  livery.paint(p); p.scoop(livery.base, im.base.gloss); p.opening(); p.mirrors(livery.base, im.base.gloss); p.roll(); p.vent(); p.trim(); p.strip(livery.strip); return im;
}
module.exports = { LIVERIES, draw, WHITE, BLACK };
