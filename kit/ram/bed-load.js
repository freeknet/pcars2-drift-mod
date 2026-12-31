'use strict';
const S = require('../delorean/textures/shapes');
const { range, move, box, plate, loft, tube, circle, Shape } = S;

module.exports = kit => {
  rack(kit);
  stacks(kit);
  tools(kit);
  bottles(kit);
};

function rack({ d, add, pair, rounded, bolt, pick }) {
  const z = d.bedFront + .062;
  const leg = [[.66, 1.43], [.66, 1.84], [.644, 1.885], [.59, 1.935],
    [.59, 1.976], [.637, 1.976], [.711, 1.907], [.732, 1.852], [.732, 1.43]];
  const rails = [plate(leg, .055, { bevel: .005, place: move(0, 0, z - .03) }),
    rounded(.185, .056, .008, .013, S.chain(S.turn('x', -90), move(.697, 1.442, z)))];
  const bars = [box(1.23, .054, .056, { place: move(0, 1.95, z) }),
    box(1.34, .045, .05, { place: move(0, 1.58, z) })];
  for (const y of [1.655, 1.735, 1.815]) bars.push(box(1.35, .021, .028, { place: move(0, y, z) }));
  add('RACK', 'black', [pair(rails), bars]);
  add('RACK_BOLTS', 'steel', pair([.63, .761].map(x => bolt(x, 1.449, z))));
  if (pick(true, true, false)) {
    const braces = [box(.03, .34, .03, { place: move(.508, 1.754, z - .01) }),
      box(.025, .092, .04, { place: move(.702, 1.435, z + .03) })];
    const anchors = [1.58, 1.655, 1.735, 1.815].map(y => bolt(.682, y, z + .024, 'z', .007));
    anchors.push(bolt(.616, 1.95, z + .024, 'z', .007));
    add('RACK_BRACES', 'iron', pair(braces));
    add('RACK_ANCHORS', 'steel', pair(anchors));
  }
  const bar = (w, h, depth, offset) => rounded(w, h, depth, .009, move(.355, 1.948, z + offset));
  add('BARS', 'glossBlack', pair(bar(.452, .047, .04, .014)));
  add('BAR_LENS', 'lens', pair(bar(.423, .029, .009, .051)), 'lamp_white', 'glow');
  const leds = range(pick(20, 12, 6), (i, n) =>
    box(.37 / n, .017, .005, { place: move(.16 + .39 * (i + .5) / n, 1.948, z + .061) }));
  add('BAR_LEDS', 'ledCream', pair(leds), 'lamp_white', 'glow');
  const shield = [[-.067, .028], [0, .046], [.067, .028], [.062, -.025], [0, -.064], [-.062, -.025]];
  add('CREST', 'steel', plate(shield, .008, { place: move(0, 1.947, z + .028), bevel: .002 }));
  add('CREST_FIELD', 'glossBlack', plate(S.inset(shield, .005), .005, { place: move(0, 1.947, z + .034) }));
  add('CREST_MARK', 'rimRed', pair(plate([[0, .02], [.047, .016], [.041, -.012], [.009, -.035],
    [.009, -.017], [.024, -.004], [.011, -.004]], .004, { place: move(.003, 1.947, z + .037) })));
}

function stacks({ d, pick, add, rounded, bolt, EXHAUSTS }) {
  if (!EXHAUSTS.length) return;
  const base = [], screws = [], pipes = [], soot = [], cages = [], clamps = [], fittings = [];
  const floor = d.bedFloor;
  for (const [x, , z] of EXHAUSTS) {
    const s = Math.sign(x), n = pick(64, 32, 16);
    const ring = (r, y) => circle(r, n).map(([u, v]) => [x + u, y + (y > 2 ? -.46 * (s * u + v) : 0), z + v]);
    const spin = profile => loft(profile.map(([r, y]) => ring(r, y)), { wrap: true });
    base.push(rounded(.272, .268, .015, .026, S.chain(S.turn('x', -90), move(x, floor + .008, z))));
    if (pick(true, true, false)) {
      base.push(spin([[.101, .948], [.125, .948], [.125, .958], [.12, .965], [.108, .969], [.103, .965]]));
    }
    for (const a of [-.111, .111]) for (const b of [-.108, .108]) screws.push(bolt(x + a, floor + .022, z + b));
    pipes.push(spin([[.1016, floor + .02], [.1016, 2.278], [.099, 2.28], [.094, 2.28], [.092, 2.277], [.092, floor + .02]]));
    soot.push(loft([ring(.088, 1.74), ring(.088, 2.274)], { caps: [true, false] }).flip());
    const holes = pick(28, 16, 8), rows = pick(22, 10, 4);
    const on = (a, y, r = .114) => [x + r * Math.cos(a), y, z + r * Math.sin(a)];
    const cage = new Shape();
    const hole = [[.5, .15], [.83, .5], [.5, .85], [.17, .5]];
    for (let j = 0; j < rows; j++) for (let i = 0; i < holes; i++) {
      const a = i * S.TAU / holes, y = 1.005 + j * .725 / rows;
      const cell = (u, v, r) => on(a + u * S.TAU / holes, y + v * .725 / rows, r);
      const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(p => cell(...p));
      const cut = hole.map(p => cell(...p));
      if (pick(true, false, false)) {
        const rim = hole.map(([u, v]) => cell(u, v, .111));
        for (let k = 0; k < 4; k++) {
          const next = (k + 1) % 4;
          cage.quad(cut[k], cut[next], rim[next], rim[k]);
        }
      }
      for (let k = 0; k < 4; k++) {
        const next = (k + 1) % 4;
        cage.tri(corners[k], corners[next], cut[k]).tri(cut[k], corners[next], cut[next]);
      }
    }
    cages.push(cage.facing(p => [p[0] - x, 0, p[2] - z]));
    for (const y of [.995, 1.337, 1.741]) {
      const band = [[.104, y - .016], [.115, y - .016], [.119, y - .012], [.119, y + .012],
        [.115, y + .016], [.104, y + .016]];
      clamps.push(spin(pick(band, band, [[.104, y - .016], [.119, y - .016], [.119, y + .016], [.104, y + .016]])));
      fittings.push(box(.041, .025, .023, { place: move(x, y, z + .119) }));
      screws.push(bolt(x, y, z + .13, 'z', .007));
    }
  }
  if (EXHAUSTS.length === 2) {
    const z = EXHAUSTS[0][2];
    fittings.push(rounded(.638, .032, .028, .006, move(0, 1.337, z - .014)));
    fittings.push(box(.038, .036, .108, { place: move(0, 1.337, z - .063) }));
    if (pick(true, true, false)) {
      fittings.push(box(.108, .076, .015, { place: move(0, 1.337, z - .115) }));
      for (const x of [-.04, .04]) screws.push(bolt(x, 1.337, z - .11, 'z', .008));
    }
  }
  add('STACK_BASE', 'iron', base);
  add('STACK_SCREWS', 'steel', screws);
  add('STACKS', 'polish', pipes);
  add('SOOT', 'dark', soot);
  add('SHIELDS', 'black', cages);
  add('CLAMPS', 'chrome', clamps);
  add('BRACE', 'iron', fittings);
}

function tools({ d, pick, add, pair, rounded, bolt }) {
  const z = d.bedFront + .399;
  const up = S.turn('x', -90);
  // On a shorter bed the box bridges the wheel houses.
  const raised = z + .306 > d.rear - .54;
  const height = raised ? 1.206 : .937;
  const depth = raised ? .208 : .331;
  const lid = height + depth - .011;
  if (raised) {
    const support = box(.052, height - .939, .225, { place: move(.584, (height + .939) / 2, z + .145) });
    add('CHEST_STANDS', 'iron', pair(support));
    add('STAND_BOLTS', 'steel', pair([z + .023, z + .267].map(v => bolt(.584, .94, v))));
  }
  add('CHEST', 'black', rounded(1.602, .29, depth, .032, S.chain(up, move(0, height, z + .145))));
  add('LID', 'iron', rounded(1.634, .314, .035, .027, S.chain(up, move(0, lid, z + .145))));
  const diamonds = [];
  const n = pick(42, 22, 10), m = pick(7, 4, 2);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const x = (i + .5 - n / 2) * 1.57 / n, v = z + .145 + (j + .5 - m / 2) * .263 / m;
    const dir = (i + j) % 2 ? 1 : -1;
    const a = [x + .014, lid + .034, v + .012 * dir], b = [x - .014, lid + .034, v - .012 * dir];
    const c = [x + .004, lid + .034, v - .004 * dir], e = [x - .004, lid + .034, v + .004 * dir];
    const top = [x, lid + .039, v];
    diamonds.push(new Shape().tri(a, c, top).tri(c, b, top).tri(b, e, top).tri(e, a, top).facing([0, 1, 0]));
  }
  add('TREAD_PLATE', 'steel', diamonds);
  add('LOCKS', 'glossBlack', pair(rounded(.105, .067, .013, .013, move(.604, lid - .036, z + .289))));
  add('LATCHES', 'steel', pair(rounded(.072, .036, .009, .008, move(.604, lid - .035, z + .299))));
  add('CHEST_BOLTS', 'steel', pair([z + .034, z + .25].map(v => bolt(.8, height + .028, v))));
  if (pick(true, true, false)) {
    const feet = box(.075, .025, .306, { place: move(.782, height + .013, z + .145) });
    const key = plate(circle(.008, pick(16, 8)), .005, { place: move(.604, lid - .039, z + .306) });
    add('CHEST_FEET', 'iron', pair(feet));
    add('KEYHOLES', 'dark', pair(key));
    add('KEY_SLOTS', 'steel', pair(box(.003, .011, .003, { place: move(.604, lid - .039, z + .311) })));
  }
}

function bottles({ d, pick, add, pair, rounded, bolt }) {
  const z = d.bedFront + .815, y = 1.076, x = .15;
  const spin = profile => S.lathe(profile, pick(48, 24, 12), {
    place: S.chain(S.turn('y', -90), move(x, y, z))
  });
  add('BOTTLES', 'polish', pair(spin([[0, 0], [0, .093], [.009, .107], [.019, .11], [.451, .11],
    [.48, .106], [.506, .094], [.529, .073], [.547, .042], [.551, .025], [.56, .025], [.56, 0]])));
  add('VALVES', 'brass', pair(spin([[.55, 0], [.55, .023], [.59, .023], [.59, .035],
    [.618, .035], [.618, .017], [.646, .017], [.646, 0]])));
  add('KNOBS', 'black', pair(plate(circle(.038, pick(16, 10, 6)), .026,
    { place: S.chain(S.turn('x', -90), move(x, y + .021, z + .604)), bevel: .005 })));
  const brackets = [], straps = [], fixings = [];
  const gauges = [], dials = [], needles = [];
  if (pick(true, true, false)) {
    const p = S.chain(S.turn('x', -90), move(x + .041, y + .024, z + .583));
    gauges.push(plate(circle(.027, pick(24, 12)), .038, { place: p, bevel: .003 }));
    dials.push(plate(circle(.021, pick(24, 12)), .004, { place: S.chain(move(0, 0, .037), p) }));
    needles.push(box(.003, .022, .004, { place: S.chain(S.turn('z', 42), move(0, .006, .043), p) }));
    add('GAUGES', 'chrome', pair(gauges));
    add('DIALS', 'number', pair(dials));
    add('NEEDLES', 'red', pair(needles));
    const hose = S.curve([[x, y, z + .64], [x, 1.066, z + .678], [x + .034, 1.017, z + .692],
      [x + .087, .982, z + .674], [x + .14, .956, z + .617], [x + .145, .952, z + .543]], pick(5, 2));
    add('HOSES', 'rubber', pair(tube(hose, .008, { seg: pick(12, 7) })));
    add('HOSE_UNIONS', 'steel', pair(plate(circle(.014, 6), .026, { place: move(x, y, z + .638) })));
  }
  for (const v of [z + .092, z + .392]) {
    brackets.push(rounded(.279, .076, .043, .01, S.chain(S.turn('x', -90), move(x, .937, v))));
    straps.push(S.lathe([[v - z - .018, .109], [v - z - .018, .117], [v - z + .018, .117],
      [v - z + .018, .109], [v - z - .018, .109]], pick(40, 20, 12), {
      place: S.chain(S.turn('y', -90), move(x, y, z))
    }));
    for (const a of [x - .124, x + .124]) {
      fixings.push(bolt(a, .979, v + .026, 'y', .008));
      brackets.push(box(.021, .067, .035, { place: move(a, 1.012, v) }));
    }
  }
  add('CRADLES', 'rimRed', pair(brackets));
  add('BANDS', 'rimRed', pair(straps));
  add('BOTTLE_BOLTS', 'chrome', pair(fixings));
}
