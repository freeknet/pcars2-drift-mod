'use strict';
const S = require('../delorean/textures/shapes');
const P = require('../boss/panel');
const L = require('../boss/letters');
const { line, grid, pair, parts, edges, point } = require('./skin-shell');
const { spot } = require('../delorean/textures/sheet');
const { Shape, roundRect, rounded, inset, lerp, smooth, lathe, plate, box, tube } = S;

function hd2019(truck, detail) {
  const { dims: d, back, hood, hoodEdge } = truck;
  const { front: f, nose } = d;
  const { list, put, paint } = parts();
  const pick = (near, mid, far) => ({ near, mid, far })[detail];
  const steps = pick(7, 4, 2), fine = detail === 'near', far = detail === 'far';
  const out = [0, 0, -1], up = [0, 1, 0];
  const front = (x, y, w = 0) => [x, y, f - .925 + back(x) - w];
  const face = ([x, y, w]) => front(x, y, w);
  const span = line(-.55, .55, pick(48, 26, 12));
  const band = (outline, profile, place = face) => {
    const counts = outline.map(([x], i) =>
      Math.max(1, Math.ceil(Math.abs(outline[(i + 1) % outline.length][0] - x) / pick(.025, .05, .14))));
    const rows = profile.map(([d, w]) => {
      const loop = inset(outline, d);
      return loop.flatMap(([x, y], i) => {
        const next = loop[(i + 1) % loop.length];
        const count = counts[i];
        return S.range(count, j => place([...S.mix([x, y], next, j / count), w]));
      });
    });
    return S.loft(rows, { caps: false, wrap: true }).solid();
  };
  const stator = new Shape(), fins = new Shape(), net = new Shape();
  const surround = rounded([[-.55, .898, .042], [.55, .898, .042], [.574, 1.27, .044],
    [.48, 1.31, .045], [-.48, 1.31, .045], [-.574, 1.27, .044]], steps);
  const grille = band(surround, [[0, -.074], [0, .009], [.007, .022], [.015, .028],
    [.034, .028], [.046, .018], [.048, -.029], [.064, -.042], [.064, -.074]]);
  put('GRILLE_FRAME', grille, 'glossBlack');
  const edge = band(surround, [[.027, .026], [.029, .032], [.034, .032], [.036, .025]]);
  put('GRILLE_LIP', edge, 'shell', 'metal');
  const grilleBack = P.fill(inset(surround, .014), span.slice(1, -1), [],
    (x, y) => front(x, y, -.068), { out });
  stator.add(grilleBack);
  const rail = (y, w, h, projection, depth, place) => {
    const profile = [[-h / 2, -depth], [-h / 2, projection - .006], [-h / 2 + .005, projection],
      [h / 2 - .005, projection], [h / 2, projection - .006], [h / 2, -depth]];
    return S.loft(line(-w / 2, w / 2, pick(40, 22, 10)).map(x =>
      profile.map(([v, a]) => place([x, y + v, a]))));
  };
  fins.add(rail(1.105, 1.008, .164, .025, .037, face));
  const ribs = new Shape();
  for (const side of [-1, 1]) {
    const y = 1.105 + side * .078;
    const profile = [[y - .003, .025], [y, .03], [y + .003, .025]];
    ribs.add(P.net(span.map(x => profile.map(([y, w]) => front(x, y, w))), out));
  }
  put('BAR_EDGES', ribs, 'shell', 'metal');
  for (const y of [.967, 1.241]) fins.add(rail(y, 1.02, .019, .005, .047, face));
  put('GRILLE_BARS', fins, 'glossBlack');
  const ram = L.text('RAM', { height: .132, bold: 1.34, wide: 1.48, gap: .59, detail });
  const letters = L.solid(ram, .021, { bevel: .004, place: ([x, y, w]) => front(x, y + 1.105, .024 + w) });
  put('RAM', letters, 'polish', 'metal', {
    uv: (p, n) => spot(Math.abs(n[2]) > .94 ? 'lead' : 'polish')(p)
  });

  function mesh(y, width, rows, pitch, place) {
    const r = pitch / Math.sqrt(3);
    for (let j = 0; j < rows; j++) {
      for (let i = -Math.floor(width / pitch); i <= width / pitch; i++) {
        const x = pitch * (i + .5 * (j % 2)), v = y + (j - (rows - 1) / 2) * r * 1.5;
        if (Math.abs(x) > width) continue;
        const cell = (radius, w) => S.circle(radius, 6, Math.PI / 6).map(([a, b]) => place([x + a, v + b, w]));
        const rim = cell(r, -.045), hole = cell(r - .003, -.045);
        for (let k = 0; k < 6; k++) {
          const l = (k + 1) % 6;
          net.quad(rim[l], rim[k], hole[k], hole[l]);
        }
        if (fine) net.add(P.strip(hole, cell(r - .003, -.058), p => [x - p[0], v - p[1], 0], true));
      }
    }
  }
  for (const y of [.972, 1.236]) mesh(y, .48, pick(4, 3, 1), pick(.031, .046, .058), face);

  const hoodRail = span.map(x => {
    const z = hoodEdge(x), y = hood(x, z);
    const high = 1.305 - .035 * smooth(.44, .55, Math.abs(x));
    return [front(x, high - .013, -.012), front(x, high, -.033),
      [x, lerp(high, y, .58), z - .027], [x, y - .009, z - .007],
      [x, y - .018, z + .009]];
  });
  paint('GRILLE_CAP', S.sheet(hoodRail, { out: [0, 1, -1] }));
  const bridge = line(.55, .964, pick(32, 16, 8)).map(x => {
    const z = hoodEdge(x), y = hood(x, z);
    const v = 1.211 - .056 * smooth(.835, .97, x);
    const top = lerp(y - .009, 1.226, smooth(.77, .86, x)) - .037 * smooth(.895, .97, x);
    const rear = lerp(z - .006, f - .546, smooth(.80, .96, x));
    return [[x, v - .008, f - .901 + back(x)], [x, v, f - .885 + back(x)],
      [x, lerp(v, top, .65), lerp(z, rear, .65) - .012], [x, top, rear],
      [x, top - .016, rear + .012]];
  });
  paint('LAMP_HEADER', pair(S.sheet(bridge, { out: [0, 1, -1] })));
  const housing = new Shape(), rings = new Shape(), bezels = new Shape(), optics = new Shape();
  const light = new Shape(), running = new Shape(), amber = new Shape(), cover = new Shape();
  const fogGlass = new Shape();
  const reflector = new Shape(), baffles = new Shape(), lenses = new Shape();
  const lampFace = ([x, y, w]) => [x, y, f - .911 + back(x) - w];
  const head = rounded([[.56, .895, .024], [.589, 1.198, .02], [.836, 1.204, .024],
    [.974, 1.15, .028], [.974, .928, .023], [.854, .887, .024]], steps);
  const panel = (o, place, offset, count) => P.fill(o, grid(.55, .98, count), [],
    (x, y) => place([x, y, offset]), { out });
  housing.add(band(head, [[0, -.075], [0, .004], [.009, .011], [.019, .011],
    [.024, -.008], [.027, -.075]], lampFace));
  housing.add(panel(inset(head, .018), lampFace, -.075, pick(28, 15, 8)));
  // The window shader veils the lamps in daylight. Keep its reflection
  // on the cut edge only, with the inner bevel clear of the light strip.
  cover.add(band(head, [[.009, .004], [.011, .007], [.016, .007],
    [.019, .004], [.019, -.001], [.009, -.001]], lampFace));
  const lightPath = [[.621, 1.156], [.796, 1.156], [.832, 1.146], [.864, 1.113], [.875, 1.066],
    [.875, .991], [.863, .952], [.832, .933], [.786, .928], [.618, .928]];
  const path = S.curve(lightPath, pick(5, 3, 1)).map(([x, y]) => lampFace([x, y, -.024]));
  const guide = [0, 0, 1];
  bezels.add(tube(path, .018, { seg: pick(12, 8, 4), up: guide, flat: [1, 1.3] }));
  running.add(tube(path.map(p => S.add(p, [0, 0, -.016])), .011, { seg: pick(12, 8, 5), up: guide }));
  if (!far) {
    const trim = path.map(p => S.add(p, [0, 0, -.007]));
    reflector.add(tube(trim, .014, { seg: pick(12, 6), up: guide }));
    const insert = rounded([[.595, .952, .03], [.612, 1.135, .028], [.810, 1.135, .024],
      [.853, 1.104, .025], [.853, .971, .021], [.805, .948, .02]], steps);
    baffles.add(plate(insert, .014, { bevel: .006, steps: 2, place: ([x, y, w]) => lampFace([x, y, w - .075]) }));
    const vane = (x, y, w) => lampFace([x, y, w]);
    for (const sign of [-1, 1]) {
      for (let i = 0; i < pick(7, 4); i++) {
        const y = 1.045 + sign * (.038 + .008 * i);
        const x = .831 - i * .003;
        baffles.add(S.sheet([[vane(.606, y, -.059), vane(x, y, -.059)],
          [vane(.606, y + .004, -.052), vane(x, y + .004, -.052)]], { out }));
      }
    }
  }
  const marker = rounded([[.903, .966, .01], [.905, 1.108, .011], [.951, 1.121, .01],
    [.955, .947, .008]], steps);
  amber.add(panel(marker, lampFace, -.024, pick(36, 18, 10)));
  if (!far) {
    const shade = inset(marker, -.008);
    baffles.add(band(shade, [[0, -.070], [0, -.020], [.005, -.013], [.009, -.017], [.009, -.069]], lampFace));
    for (let i = 0; i < pick(13, 7); i++) {
      const y = .972 + .0105 * i * pick(1, 1.8);
      const row = line(.909, .946, 5).map(x => [lampFace([x, y, -.023]), lampFace([x, y + .003, -.019]),
        lampFace([x, y + .006, -.023])]);
      amber.add(P.net(row, out));
    }
  }
  function projector(x, y, r, fog = false) {
    const c = fog ? bump([x, y, -.026]) : lampFace([x, y, -.039]);
    const tilt = fog ? -12 : -15;
    const place = S.chain(S.turn('y', 90 + tilt), S.move(...c));
    const turn = (shape, profile) => shape.add(lathe(profile.map(([w, q]) => [w * r, q * r]),
      pick(52, 28, 12), { place }));
    turn(bezels, [[-.65, 1.27], [.15, 1.27], [.23, 1.2], [.25, 1.04], [.17, 1], [-.45, 1]]);
    turn(rings, [[.05, 1.06], [.23, 1.06], [.28, 1.01], [.28, .94], [.20, .90]]);
    turn(light, [[.24, .66], [.28, .59], [.335, .45], [.365, .29], [.373, 0]]);
    if (!far) {
      turn(reflector, [[-.32, .7], [-.28, .79], [-.24, .875], [-.115, .882]]);
      turn(baffles, [[-.24, .725], [-.20, .727], [-.20, .60], [-.21, .60]]);
      turn(lenses, [[-.18, .88], [-.04, .87], [.06, .84], [.14, .79], [.21, .72], [.239, .665]]);
      if (fine) {
        for (const radius of [.75, .81, .87]) {
          const q = .34 - .25 * radius ** 2;
          turn(reflector, [[q - .014, radius + .013], [q + .033, radius], [q - .008, radius - .013]]);
        }
      }
      const lens = [[.20, .86], [.29, .81], [.36, .73], [.42, .60], [.46, .38], [.48, 0]];
      // Leave the centre open for the headlamp bulb. The fog lamp
      // keeps its original glass and light signal.
      if (fog) turn(fogGlass, lens);
      else turn(optics, [[.20, .86], [.29, .81], [.36, .73], [.42, .60], [.34, .60]]);
    }
    if (far) {
      if (fog) turn(fogGlass, [[.16, .92], [.32, .68], [.48, 0]]);
      else turn(optics, [[.16, .92], [.32, .68], [.42, .60], [.34, .60]]);
      turn(baffles, [[-.5, .87], [.10, .87]]);
      turn(reflector, [[.10, .87], [.17, .79]]);
      turn(lenses, [[.17, .79], [.24, .66]]);
    }
  }
  projector(.653, 1.048, .055);
  projector(.785, 1.048, .048);
  put('HEAD_HOUSINGS', pair(housing), 'glossBlack');
  put('HEAD_COVERS', pair(cover), 'black', 'glass');
  // The LED swatches are too small for a UV shift across the whole truck.
  const diode = colour => {
    const uv = spot(colour);
    return p => uv(S.mul(p, .18));
  };
  put('DRL', pair(running), diode('white'), 'lamp_white', { lamp: 'fog' });
  put('AMBER_MARKERS', pair(amber), diode('ledAmber'), 'lamp_amber', { lamp: 'side' });
  put('PROJECTORS', pair(light), diode('ledCream'), 'lamp_white', { lamp: 'head' });

  function bump([x, y, w = 0]) {
    return [x, y, nose + back(x) - w];
  }
  const shield = new Shape(), lip = new Shape(), dark = new Shape();
  const bumperWidth = .947;
  const faceProfile = P.spline([[.44, .020], [.477, .014], [.505, .006], [.535, .003],
    [.67, .003], [.709, .005], [.731, .003], [.763, 0], [.793, .001], [.823, .005]]);
  const bow = (x, y) => bump([x, y, -faceProfile(y)[0]]);
  const bumper = line(-bumperWidth, bumperWidth, pick(74, 42, 24));
  const inlet = roundRect(1.04, .183, .041, steps).map(([x, y]) => [x, y + .604]);
  const fog = roundRect(.256, .207, .045, steps).map(([x, y]) => [x + .751, y + .62]);
  const outline = [[-bumperWidth, .44], [bumperWidth, .44], [bumperWidth, .823], [-bumperWidth, .823]];
  const holes = [inlet, fog, fog.map(([x, y]) => [-x, y])];
  const rows = [.477, .505, .535, .67, .709, .731, .763, .793];
  const skin = P.fill(outline, bumper.slice(1, -1), rows, bow, { out, holes });
  shield.add(skin);
  for (const [a, b] of edges(skin)) {
    if (Math.abs(a[0]) >= bumperWidth - .0001 || a[1] < .441 || a[1] > .822) continue;
    const returnAt = p => [p[0], p[1], p[2] + .043];
    shield.quad(point(b), point(a), returnAt(a), returnAt(b));
  }
  const noseTop = bumper.map(x => {
    const z = nose + back(x);
    return [bow(x, .823), [x, .836, z + .014], [x, .844, z + .03], [x, .844, z + .122]];
  });
  shield.add(P.net(noseTop, up));
  const lower = bumper.map(x => {
    const z = nose + back(x);
    return [bow(x, .44), [x, .426, z + .031], [x, .42, z + .052], [x, .42, z + .15]];
  });
  shield.add(P.net(lower, [0, -1, -1]));
  const wrap = [.44, ...rows, .823].map(y => {
    const [x, , z] = bow(bumperWidth, y);
    return [[x, y, z], [x + .015, y, z + .026], [x + .023, y, z + .057],
      [x + .023, y, z + .091], [truck.side(y, f - .557), y, f - .561]];
  });
  shield.add(pair(P.net(wrap, [1, 0, -1])));
  for (const [row, dir] of [[wrap[0], [0, -1, 0]], [wrap.at(-1), up]]) {
    const lip = row.map((p, i) => [p[0] - .004 - i * .002, p[1] + dir[1] * .014, p[2] + .009]);
    const cap = row.map((p, i) => [p[0] - .01 - i * .005, p[1] + dir[1] * .020, p[2] + .025]);
    shield.add(pair(P.net([row, lip, cap], dir)));
  }
  paint('BUMPER', shield);
  const spoiler = bumper.map(x => {
    const z = nose + back(x);
    return [[x, .426, z + .030], [x, .413, z - .023], [x, .401, z - .041],
      [x, .385, z - .039], [x, .38, z + .103], [x, .42, z + .139]];
  });
  lip.add(S.loft(spoiler.map(r => [...r, [r[0][0], .421, r[0][2] + .027]])));
  const tips = wrap[0].slice(1).map(([x, y, z]) => [[x, .426, z], [x + .018, .413, z - .018],
    [x + .023, .401, z - .021], [x + .022, .385, z - .019], [x - .03, .38, z], [x - .03, .42, z],
    [x - .019, .421, z]]);
  lip.add(pair(S.loft([spoiler.at(-1).concat([[bumperWidth, .421, spoiler.at(-1)[0][2] + .027]]), ...tips])));
  put('SPLITTER', lip, 'glossBlack');
  const bumperSeal = bumper.map(x => [bump([x, .838, -.077]), bump([x, .92, -.112])]);
  dark.add(P.net(bumperSeal, out));
  const filler = line(.89, 1.16, pick(14, 8, 4)).map(y => {
    const z = f - .557, x = truck.side(y, z);
    return [[.944, y, f - .911 + back(.944) + .036], [.964, y, f - .911 + back(.964) + .03],
      [x, y, z], [x - .013, y, z + .011]];
  });
  paint('LAMP_RETURNS', pair(P.net(filler, [1, 0, -1])));
  const heel = wrap.at(-1).map(([x, y, z]) => [x - .01, y + .008, z + .014]);
  const ledge = heel.map(([x, y, z]) => [x - .012, y + .083, z + .012]);
  dark.add(pair(S.sheet([heel, ledge], { out: [1, 0, -1] })));
  dark.add(band(inlet, [[0, -.072], [0, -.005], [.008, .006], [.017, .004], [.022, -.03], [.025, -.072]], bump));
  stator.add(P.fill(inset(inlet, .015), grid(-.52, .52, 18), [], (x, y) => bump([x, y, -.065]), { out }));
  mesh(.604, .465, pick(5, 3, 1), pick(.032, .049, .058), bump);
  for (const y of [.55, .658]) dark.add(rail(y, .96, .014, -.02, .05, bump));
  dark.add(pair(band(fog, [[0, -.078], [0, -.004], [.011, .007], [.021, .005], [.034, -.016], [.037, -.077]], bump)));
  dark.add(pair(P.fill(inset(fog, .024), grid(.62, .88, 10), [], (x, y) => bump([x, y, -.071]), { out })));
  put('LOWER_GRILLE', dark, 'black');
  put('MESH', net, 'lead', 'metal');
  put('GRILLE_BACK', stator, 'dark');
  const headCount = light.t.length;
  projector(.755, .619, .058, true);
  const fogLight = new Shape();
  fogLight.t = light.t.splice(headCount);
  put('FOGS', pair(fogLight), diode('ledCream'), 'lamp_white', { lamp: 'fog' });
  put('LAMP_RIMS', pair(rings), 'polish', 'metal');
  put('REFLECTORS', pair(reflector), 'steel', 'metal');
  put('LAMP_BAFFLES', pair(baffles), 'glossBlack');
  put('INNER_OPTICS', pair(lenses), 'screen', 'metal');
  put('LAMP_BEZELS', pair(bezels), 'shell');
  put('LENSES', pair(optics), 'mirrorGlass', 'metal');
  put('FOG_GLASS', pair(fogGlass), 'black', 'glass');

  const hook = S.curve([[.362, .58, nose + .052], [.362, .58, nose - .035], [.368, .58, nose - .061],
    [.408, .58, nose - .067], [.443, .58, nose - .053], [.454, .58, nose - .015],
    [.454, .58, nose + .067]], pick(5, 3, 1));
  put('TOW_HOOKS', pair(tube(hook, .018, { seg: pick(20, 10, 6), flat: [1, 1.25], up })), 'red', 'metal');
  const clamps = new Shape();
  for (const x of [.362, .454]) {
    const place = S.chain(S.turn('y', 90), S.move(x, .58, nose + .024));
    clamps.add(lathe([[-.045, .03], [-.007, .03], [0, .024], [0, .019]], pick(18, 10, 6), { place }));
  }
  put('HOOK_SOCKETS', pair(clamps), 'black');
  const plateAt = S.frame([0, .604, nose - .024], [1, 0, 0], up, out);
  put('PLATE_HOLDER', box(.324, .169, .038, { bevel: .007, steps: steps - 1,
    place: S.chain(S.move(0, 0, -.018), plateAt) }), 'black');
  put('PLATE', plate(roundRect(.302, .149, .011, steps), .004, { bevel: .001, place: plateAt }), 'number');
  const words = L.text(truck.plate, { detail, height: .060, wide: .8, bold: .9 });
  const size = L.size(words);
  const scale = Math.min(1, .26 / (size.x1 - size.x0));
  const bolts = new Shape();
  for (const sign of [-1, 1]) {
    const place = S.chain(S.turn('y', 90), S.move(sign * .128, .661, nose - .028));
    bolts.add(lathe([[0, .006], [.003, .006], [.005, .004], [.005, 0]], pick(16, 10, 6), { place }));
  }
  put('PLATE_BOLTS', bolts, 'steel', 'metal');
  put('PLATE_TEXT', L.solid(words, .003, { place: S.chain(S.scale(scale, 1, 1), S.move(0, .002, .004), plateAt) }), 'black');
  return list;
}

const fronts = { hd2019, hd2026: require('./nose-hd2026') };
module.exports = truck => ({
  build({ detail }) {
    const make = fronts[truck.front];
    if (!make) throw new Error('No front for ' + truck.front);
    return make(truck, detail);
  }
});
