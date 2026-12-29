// Wheels, tyres and brake discs of the two street cars. Axle is x, outside is +x, the right side gets a mirrored copy.
//   Supra    three-piece wheel: five flat polished spokes with a raised cast rib, a plate over the nuts, a bolted ring and a deep stepped lip
//   Eclipse  one-piece silver wheel: seven rounded spokes with a channel, a deep nut pocket and a dark cap
// Radii are written for the nominal rim (NOMINAL) and scaled to the rim of the stance. Depths are metres from the outer side of the tyre.
'use strict';
const S = require('../delorean/textures/shapes');
const T = require('../delorean/textures/sheet');
const { Shape, TAU, lerp, clamp, smooth, range } = S;
const pick = (detail, near, mid, far) => ({ near, mid, far })[detail];
const CORNERS = [['LF', 1, 'front'], ['RF', -1, 'front'], ['LR', 1, 'rear'], ['RR', -1, 'rear']];

// The rim radius of the stance is the seat of the tyre. The visible flange stands about 18 mm higher, as on a real rim.
const NOMINAL = { supra: .241, eclipse: .229 }, FLANGE = { supra: .2595, eclipse: .2465 };
const spec = (w, supra, rear) => {
  const name = supra ? 'supra' : 'eclipse', h = w.width / 2, k = w.rimRadius / NOMINAL[name];
  return { supra, rear, h, k, F: w.rimRadius, flange: FLANGE[name] * k, face: supra ? h - (rear ? .050 : .040) : h };
};

// ---- finishes on the wheel picture ---------------------------------------------------------------------------------------
// Left half: the face of the wheel, seen straight on. Right half: four bands that run round the rim and eight plain squares.
// Each finish: colour, mirror colour, sharpness of the mirror.
const FINISH = {
  polish: [[52, 53, 55], [222, 224, 228], 240], satin: [[122, 125, 130], [122, 125, 130], 158], machined: [[56, 57, 60], [150, 152, 156], 178],
  barrel: [[26, 27, 29], [58, 60, 63], 110], cast: [[84, 83, 81], [146, 144, 141], 128], side: [[40, 41, 43], [128, 130, 134], 190],
  iron: [[30, 30, 31], [80, 80, 82], 84], dark: [[7, 7, 8], [14, 14, 15], 30]
};
const BANDS = ['polish', 'satin', 'well', 'barrel'], SQUARES = ['polish', 'satin', 'cast', 'side', 'machined', 'barrel', 'iron', 'dark'];
const turned = (name, points, n) => S.lathe(points, n, { uv: (i, t) => T.wheelBand(T.WHEEL.bands[BANDS.indexOf(name)], t, i / (points.length - 1)) });
const plain = name => { const at = T.wheelSpot(T.WHEEL.squares[SQUARES.indexOf(name)]); return p => at(p[2], p[1]); };

// A smooth line through [place, value] pairs. Outside of them it stays level.
function contour(rows) {
  const n = rows.length, slope = rows.map((_, i) => { const a = rows[Math.max(0, i - 1)], b = rows[Math.min(n - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); });
  return v => {
    if (v <= rows[0][0]) return rows[0][1];
    if (v >= rows[n - 1][0]) return rows[n - 1][1];
    let i = 0; while (v > rows[i + 1][0]) i++;
    const [x, y] = rows[i], [X, Y] = rows[i + 1], d = X - x, t = (v - x) / d, u = 1 - t;
    return u * u * (1 + 2 * t) * y + t * t * (3 - 2 * t) * Y + d * t * u * (u * slope[i] - t * slope[i + 1]);
  };
}

// ---- shapes of the two wheel centres -------------------------------------------------------------------------------------
// Read from the straight side photos. half: half the width of a spoke at a distance from the axle. The first spoke stands as in the photo.
const SUPRA = {
  count: 5, phase: -.31, plate: .0756, end: .2287, ring: [.2085, .2325],
  half: contour([[.080, .0375], [.0905, .0338], [.0985, .0312], [.1116, .0285], [.1395, .0251], [.173, .0219], [.2145, .0202], [.2287, .0197]]),
  // The spokes leave the plate steeply and run out flat.
  height: r => .0186 * clamp((.2287 - r) / .1531, 0, 1) ** 2.2,
  rib: contour([[.0605, 0], [.0612, .0022], [.0630, .0038], [.0665, .0048], [.075, .0061], [.090, .0073], [.115, .0084], [.1395, .0085],
    [.173, .0071], [.2006, .0051], [.2145, .0037], [.2215, .0030], [.2238, .0020], [.2250, 0]]),
  bolts: range(40, i => (i + .5) * TAU / 40).filter(a => { const d = a / (TAU / 5); return Math.abs(d - Math.round(d)) > .1; })
};
const ECLIPSE = {
  count: 7, phase: Math.PI, plate: .0690, end: .2230, ring: [.2190, .2465],
  half: contour([[.076, .0310], [.085, .0288], [.095, .0262], [.108, .0238], [.125, .0218], [.150, .0196], [.175, .0180], [.197, .0171],
    [.206, .0174], [.2125, .0188], [.2170, .0215], [.2195, .0250], [.2230, .0290]]),
  height: contour([[.069, -.0150], [.080, -.0153], [.095, -.0172], [.120, -.0192], [.150, -.0178], [.180, -.0138], [.205, -.0100], [.223, -.0082]]),
  groove: .0056, nuts: range(5, i => i * TAU / 5 + .25), holes: range(5, i => (i + .5) * TAU / 5 + .25)
};

// Rows across half a spoke. `edge` runs along the window from the rim to the middle between two spokes, `root` along the middle of the spoke
// and then round the plate on the hub.
function halfSpoke(c, detail) {
  const A = Math.PI / c.count, supra = c.count === 5, rows = [];
  const steps = supra
    ? pick(detail, [.2215, .2145, .200, .186, .172, .158, .1445, .131, .119, .108, .099, .0900], [.2145, .185, .150, .119, .0900], [.160, .0900])
    : pick(detail, [.2230, .2200, .2178, .2150, .2115, .206, .195, .180, .163, .146, .130, .115, .103, .094],
      [.2230, .2180, .2125, .200, .165, .130, .102, .094], [.2230, .2060, .140, .094]);
  const mid = supra ? 0 : c.groove, inner = supra ? c.end - .013 : c.end;
  if (supra) for (const b of detail === 'near' ? [0, .010, c.half(c.end)] : [0, c.half(c.end)]) rows.push({ root: [inner, 0], edge: [c.end, b] });
  for (const a of steps) rows.push({ root: [Math.min(a, inner), mid], edge: [a, c.half(a)] });
  // The corner of the window: a round one on the Eclipse, on the Supra a flat edge with two corners.
  const last = steps.at(-1), at = (r, w) => [r * Math.cos(w), r * Math.sin(w)], from = [last, c.half(last)];
  const middle = supra ? at(.0880, A) : at(.0828, A), corner = supra ? [.0843, .0358] : S.add([...middle, 0], S.mul([Math.sin(A), -Math.cos(A), 0], .0085)).slice(0, 2);
  // The root runs down to the plate first and then round it, with a row exactly at the corner, or a gap would stay open there.
  const [n1, n2] = pick(detail, [3, 7], [1, 4], [1, 2]), n = n1 + n2, first = Math.asin(mid / c.plate);
  for (let i = 1; i <= n; i++) {
    const t = i / n, edge = supra
      ? t < .6 ? bend(from, corner, S.mix(corner, middle, .28), t / .6) : S.mix(S.mix(corner, middle, .28), middle, (t - .6) / .4)
      : bend(from, corner, middle, t);
    rows.push({ root: i <= n1 ? [lerp(last, c.plate * Math.cos(first), i / n1), mid] : at(c.plate, lerp(first, A, (i - n1) / n2)), edge });
  }
  // Which way the window lies from each point of the edge.
  const turn = (p, q) => { const x = q[0] - p[0], y = q[1] - p[1], l = Math.hypot(x, y) || 1; return [y / l, -x / l]; };
  rows.forEach((row, i) => {
    const p = i ? rows[i - 1].edge : null, q = i < rows.length - 1 ? rows[i + 1].edge : null;
    if (!p) { row.out = supra ? [1, 0] : [0, 1]; return; }
    if (!q) { row.out = [Math.cos(A), Math.sin(A)]; return; }
    const m = turn(p, row.edge), k = turn(row.edge, q), s = 1 / Math.max(.5, 1 + m[0] * k[0] + m[1] * k[1]);
    row.out = [(m[0] + k[0]) * s, (m[1] + k[1]) * s];
  });
  return rows;
}
const bend = (a, b, c, t) => [0, 1].map(k => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * b[k] + t * t * c[k]);

// All spokes with the part round the hub, as one skin: front, rounded or cut edge, deep sides and back.
function star(g, detail) {
  const c = g.supra ? SUPRA : ECLIPSE, rows = halfSpoke(c, detail), front = new Shape(), sides = new Shape();
  const bevel = g.supra ? .0016 : .0052, turns = g.supra ? 1 : pick(detail, 4, 2, 1), base = g.supra ? g.face : g.h;
  const cols = g.supra ? pick(detail, [0, .2, .4, .6, .8, .94, 1], [0, .5, 1], [0, 1]) : pick(detail, [0, .35, .7, .94, 1], [0, .5, 1], [0, 1]);
  const top = (a, b) => { const r = Math.hypot(a, b); return base + c.height(r) - (g.supra ? .0006 : .0016) * (b / .025) ** 2 * smooth(.085, .115, r); };
  const back = r => g.supra ? g.face + lerp(-.020, -.026, smooth(.08, .22, r)) : g.h + lerp(-.056, -.040, smooth(.07, .21, r));
  const line = rows.map(({ root, edge, out }) => {
    const inset = [edge[0] - out[0] * bevel, edge[1] - out[1] * bevel], skin = cols.map(t => { const p = S.mix(root, inset, t); return [top(...p), ...p]; });
    const x0 = skin.at(-1)[0];
    for (let i = 1; i <= turns; i++) {
      const w = i / turns * Math.PI / 2, s = turns === 1 ? 1 : Math.sin(w), d = turns === 1 ? 1 : 1 - Math.cos(w);
      skin.push([x0 - bevel * d, inset[0] + out[0] * bevel * s, inset[1] + out[1] * bevel * s]);
    }
    const low = [back(Math.hypot(...edge)), edge[0] + out[0] * .0015, edge[1] + out[1] * .0015];
    return { out, skin, wall: [skin.at(-1), low], rear: [low, [low[0], ...root]] };
  });
  const half = (key, into, look) => {
    for (let i = 0; i < line.length - 1; i++) for (let j = 0; j < line[i][key].length - 1; j++) {
      const p = line[i][key], q = line[i + 1][key]; into.add(new Shape().quad(p[j], p[j + 1], q[j + 1], q[j]).facing(look(line[i], line[i + 1])));
    }
  };
  const window = (a, b) => [0, a.out[0] + b.out[0], a.out[1] + b.out[1]];
  half('skin', front, () => [1, 0, 0]); half('wall', sides, window); if (detail !== 'far') half('rear', sides, () => [-1, 0, 0]);
  if (!g.supra) {
    // The channel along the spoke. It runs out before the rim and at the hub.
    const f = c.groove, strip = rows.filter(r => r.root[1] === f).map(({ root: [a] }) => {
      const d = .0026 * smooth(.2150, .2060, a) * smooth(c.plate, .080, a), x = top(a, f);
      return [[x, a, f], [x - d, a, f - .0016], [x - d, a, 0]];
    });
    for (let i = 0; i < strip.length - 1; i++) for (let j = 0; j < 2; j++) front.add(new Shape().quad(strip[i][j + 1], strip[i][j], strip[i + 1][j], strip[i + 1][j + 1]).facing([1, 0, 0]));
  }
  let ribs = null;
  if (g.supra && detail !== 'far') {
    // The cast rib is a skin of its own. Its foot lies in the spoke, so the edge stays sharp.
    const stops = pick(detail, [.0605, .0607, .0612, .0620, .0632, .0665, .072, .080, .092, .108, .125, .145, .165, .185, .200, .2115, .2185, .2215, .2232, .2244, .2250], [.0605, .064, .075, .115, .165, .2145, .2250]);
    const rib = stops.map(a => {
      const w = c.rib(a), x = top(Math.max(a, c.plate), 0) + (a < c.plate + .0006 ? .0009 : 0), lift = smooth(0, .0035, w);
      return [[1, -.0016], [.94, .0020], [.5, .0027], [0, .0034]].map(([u, v]) => [x + (v > 0 ? v * lift - .0016 * (1 - lift) : v), a, w * u]);
    });
    ribs = new Shape();
    for (let i = 0; i < rib.length - 1; i++) for (let j = 0; j < 3; j++) ribs.quad(rib[i][j + 1], rib[i][j], rib[i + 1][j], rib[i + 1][j + 1]);
    ribs.facing([1, 0, 0]);
  }
  // Mirror the half, then repeat it round the axle. In here a point is [x, along the spoke, across].
  const spread = shape => {
    const all = new Shape(), both = new Shape().add(shape, shape.map(([x, a, b]) => [x, a, -b]));
    for (let i = 0; i < c.count; i++) { const w = c.phase + TAU * i / c.count, C = Math.cos(w), N = Math.sin(w); all.add(both.map(([x, a, b]) => [x, a * C - b * N, a * N + b * C])); }
    return all;
  };
  return { front: spread(front), ribs: ribs && spread(ribs), sides: spread(sides) };
}

// ---- the parts of a wheel --------------------------------------------------------------------------------------------------
const around = (list, r, make) => { const s = new Shape(); for (const w of list) s.add(make().map(S.move(0, r * Math.cos(w), r * Math.sin(w)))); return s; };
const faceUV = p => T.wheelFace(p[2] * .2 / .241, p[1] * .2 / .241);

function supraParts(g, detail, blur) {
  const { h, face } = g, c = SUPRA, n = pick(detail, blur ? 64 : 104, 48, 28), far = detail === 'far', from = face - .012;
  // Rolled edge, a fine step and the broad bright band. Behind its corner the deep wall runs in to the bolted ring.
  const lip = far ? [[h - .012, .2575], [h - .0015, .2590], [h - .0010, .2530], [h - .0072, .2408]]
    : [...S.curve([[h - .0135, .2572], [h - .0085, .2594], [h - .0040, .2596], [h - .0012, .2586], [h - .0004, .2568]], blur ? 1 : 2).slice(1), [h - .0015, .2559], [h - .0017, .2549],
      ...S.curve([[h - .0006, .2535], [h - .0012, .2495], [h - .0032, .2450], [h - .0060, .2417]], blur ? 1 : 2), [h - .0076, .2407]];
  const well = far ? [[h - .0076, .2407], [from - .002, .2300]] : [[h - .0076, .2407], [h - .0096, .2398], [h - .0180, .2372], [from + .012, .2336], [from + .002, .2309], [from - .002, .2300]];
  const barrel = [[from - .020, .2064], [from - .029, .2100], [from - .036, .2190], [-h + .034, .2215], [-h + .018, .2320], [-h + .008, .2440], [-h + .005, .2575], [-h + .013, .2590]];
  const ring = far ? [[from, .2330], [from, .2110], [from - .024, .2042]]
    : [[from, .2316], [from, .2118], [from + .0007, .2108], [from + .0004, .2098], [from - .0022, .2084], [from - .024, .2042]];
  const plate = face + .0192, hub = far ? [[plate - .004, .0775], [plate, .0752], [plate, .0585], [plate - .012, .0480], [plate - .006, .0444], [plate - .003, .0385], [plate - .003, 0]]
    : [[plate - .0040, .0772], [plate - .0004, .0757], [plate, .0748], [plate + .0006, .0670], [plate + .0004, .0592], [plate - .0006, .0578], [plate - .0034, .0560], [plate - .0082, .0528], [plate - .0118, .0496], [plate - .0132, .0470], [plate - .0132, .0438]];
  const parts = [['LIP', turned('polish', lip, n), 36, plain('polish')], ['WELL', turned('well', well, n), 40, plain('side')], ['BARREL', turned('barrel', barrel, pick(detail, blur ? 40 : 56, 36, 28)), 40, plain('barrel')],
    ['RING', S.lathe(ring, n), 36, faceUV], ['HUB', S.lathe(hub, pick(detail, blur ? 48 : 64, 40, 20)), 34, faceUV]];
  if (!far) {
    // The cap: a round plate with six flats cut into it, six small screws and a raised disc in the middle.
    const m = 48, hex = i => .0384 / Math.cos((i / m * TAU + Math.PI / 6) % (TAU / 6) - Math.PI / 6), loop = (x, r) => range(m, i => [x, ...[Math.cos, Math.sin].map(f => (typeof r === 'function' ? r(i) : r) * f(i / m * TAU))]);
    const cap = S.loft([loop(plate - .0136, .0446), loop(plate - .0062, .0446), loop(plate - .0050, .0440), loop(plate - .0022, hex), loop(plate - .0022, .0270)], { caps: false }).facing(p => [.5, p[1], p[2]]);
    cap.add(S.lathe([[plate - .0022, .0271], [plate + .0002, .0266], [plate + .0008, .0258], [plate + .0008, .0238], [plate - .0014, .0230], [plate - .0014, 0]], m));
    parts.push(['CAP', cap, 24, faceUV]);
    const screw = () => S.lathe([[plate - .003, .0027], [plate - .0002, .0026], [plate + .0004, .0021], [plate + .0004, .0013], [plate - .0014, .0012], [plate - .0014, 0]], pick(detail, 10, 6));
    if (!blur) parts.push(['CAP_SCREWS', around(range(6, i => i * TAU / 6 + c.phase), .0326, screw), 30, plain('side')]);
  }
  if (blur) return [...parts, ['SPOKE_BLUR', S.lathe(range(6, i => { const r = lerp(c.end + .002, .0740, i / 5); return [face + c.height(r) - .003, r]; }), n), 60, faceUV]];
  const { front, ribs, sides } = star(g, detail);
  parts.push(['SPOKES', front, 32, faceUV], ['SPOKE_SIDES', sides, 40, plain('side')]);
  if (far) return parts;
  const bolt = () => S.lathe(detail === 'near' ? [[from - .001, .0056], [from + .0021, .0053], [from + .0021, .0043], [from + .0042, .0040], [from + .0052, .0030], [from + .0032, 0]]
    : [[from - .001, .0050], [from + .0036, .0042], [from + .0044, 0]], pick(detail, 8, 5));
  const valve = S.lathe([[0, .0050], [.010, .0045], [.012, .0036], [.026, .0036], [.027, 0]], 8).map(S.chain(S.turn('z', -24), S.move(from - .030, .2130, 0), S.turn('x', 90)));
  parts.push(['SPOKE_RIBS', ribs, 20, faceUV], ['RIM_BOLTS', around(c.bolts.map(w => w + c.phase), .2216, bolt), 34, faceUV], ['VALVE', valve, 40, plain('iron')]);
  return parts;
}

function eclipseParts(g, detail, blur) {
  const { h } = g, c = ECLIPSE, n = pick(detail, blur ? 64 : 104, 48, 28), far = detail === 'far', floor = h - .0440;
  // A broad rounded lip, a wall behind its corner, then the ledge that shows as a second bright ring behind the spokes.
  const lip = far ? [[h - .012, .2445], [h - .001, .2450], [h - .003, .2215], [h - .0056, .2197]]
    : [...S.curve([[h - .0130, .2440], [h - .0085, .2460], [h - .0045, .2465], [h - .0015, .2455], [h - .0004, .2430], [h - .0008, .2370], [h - .0022, .2290], [h - .0034, .2224]], blur ? 1 : 2).slice(1), [h - .0040, .2207], [h - .0056, .2197]];
  const well = far ? [[h - .0056, .2197], [h - .040, .2145], [h - .048, .1995]] : [[h - .0056, .2197], [h - .0090, .2190], [h - .0240, .2174], [h - .0380, .2146], [h - .0430, .2112], [h - .0462, .2050], [h - .0480, .1995]];
  const barrel = [[h - .0500, .2008], [h - .0522, .1968], [h - .0640, .1960], [-h + .040, .1970], [-h + .026, .2110], [-h + .010, .2290], [-h + .005, .2440], [-h + .013, .2460]];
  const hub = far ? [[h - .018, .0705], [h - .0145, .0690], [h - .017, .0660], [floor, .0640], [floor, .0310], [floor + .006, .0295], [floor + .006, 0]]
    : [[h - .0190, .0708], [h - .0147, .0694], [h - .0142, .0686], [h - .0146, .0674], [h - .0170, .0664], [floor + .0030, .0658], [floor, .0650], [floor, .0360], [floor + .0012, .0338], [floor + .0050, .0330], [floor + .0062, .0320], [floor + .0050, .0311], [floor + .0020, .0309]];
  const parts = [['LIP', turned('satin', lip, n), 44, plain('satin')], ['WELL', turned('well', well, n), 44, plain('side')],
    ['BARREL', turned('barrel', barrel, pick(detail, blur ? 40 : 56, 36, 28)), 40, plain('barrel')], ['HUB', S.lathe(hub, pick(detail, blur ? 48 : 64, 40, 20)), 36, faceUV]];
  if (!far) parts.push(['CAP', S.lathe([[floor + .0006, .0326], [floor + .0008, .0300], [floor + .0068, .0293], [floor + .0080, .0282], [floor + .0088, .0150], [floor + .0090, 0]], pick(detail, 40, 24)), 40, faceUV]);
  if (blur) return [...parts, ['SPOKE_BLUR', S.lathe(range(6, i => { const r = lerp(.2200, .0685, i / 5); return [h + c.height(r) - .004, r]; }), n), 60, faceUV]];
  const { front, sides } = star(g, detail);
  parts.push(['SPOKES', front, 40, faceUV], ['SPOKE_SIDES', sides, 40, plain('satin')]);
  if (far) return parts;
  const nut = () => S.lathe([[floor + .001, .0088], [floor + .0102, .0088], [floor + .0128, .0072], [floor + .0128, .0042], [floor + .0070, .0040], [floor + .0070, 0]], 6);
  const seat = () => S.lathe([[floor - .001, .0117], [floor + .0024, .0112], [floor + .0024, .0098], [floor + .0021, .0086]], pick(detail, 18, 10));
  const valve = S.lathe([[0, .0060], [.004, .0056], [.006, .0040], [.022, .0038], [.023, .0046], [.030, .0044], [.030, 0]], 10).map(S.chain(S.turn('z', -12), S.move(h - .0480, .2065, 0), S.turn('x', 90 / Math.PI * (Math.PI + 1.0))));
  parts.push(['NUTS', around(c.nuts, .0540, nut), 30, plain('machined')], ['SEATS', around(c.nuts, .0540, seat), 30, plain('satin')], ['VALVE', valve, 40, plain('iron')]);
  return parts;
}
// The fast version keeps lip, hub and cap. In place of the spokes it has a see-through disc with the same dish.
const rim = (g, detail, blur = false) => (g.supra ? supraParts : eclipseParts)(g, detail, blur)
  .map(([name, shape, crease, uv]) => [name, shape.map(S.scale(1, g.k, g.k)), crease, p => uv([p[0], p[1] / g.k, p[2] / g.k])]);

// ---- pictures ----------------------------------------------------------------------------------------------------------------
const blank = (w, h) => ({ w, h, px: Buffer.alloc(w * h * 4) });
const byte = v => Math.max(0, Math.min(255, Math.round(v)));
function put(im, x, y, rgb, a = 255) {
  const k = (y * im.w + x) * 4;
  im.px[k] = byte(rgb[0]); im.px[k + 1] = byte(rgb[1]); im.px[k + 2] = byte(rgb[2]); im.px[k + 3] = byte(a);
}
const grain = (x, y) => {
  let h = Math.imul(x + 19, 374761393) ^ Math.imul(y + 71, 668265263);
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return ((h ^ h >>> 16) >>> 0) / 4294967295;
};
const cloud = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = smooth(0, 1, x - i), b = smooth(0, 1, y - j); return lerp(lerp(grain(i, j), grain(i + 1, j), a), lerp(grain(i, j + 1), grain(i + 1, j + 1), a), b); };
const near = (v, w) => 1 - smooth(w * .5, w, Math.abs(v)); // 1 on a line, 0 at the distance w from it
const blend = (a, b, t) => [S.mix(a[0], b[0], t), S.mix(a[1], b[1], t), lerp(a[2], b[2], t)];

// The face at a point: finish, shade in the corners and a height for the normal picture. (a, b): along and across the nearest spoke.
// Lines and corner shade are painted, because the far wheel has only this picture to show them.
const strokes = (u, v, lean, wide, list) => Math.max(...list.map(([at, long]) => (1 - smooth(-.0004, .0004, Math.abs(v - at - u * lean) - wide)) * (1 - smooth(-.0004, .0004, Math.abs(u) - long))));
const pocket = contour([[.0300, .55], [.0335, .60], [.0390, .85], [.0560, .80], [.0620, .58], [.0660, .52], [.0674, .50], [.0684, .90], [.0690, 1]]);
function supraFace(y, z, r, a, b, px, py) {
  const c = SUPRA, side = Math.abs(b), covered = r < c.end + .001 && a > .07 && side < c.half(a) || r < .0880, spoke = covered || r < .2030 || r < c.end + .001 && side < c.half(a) + .0006; // the finish goes on a little past every edge
  let f = FINISH.polish, shade = 1, high = 0;
  if (!spoke) {
    // The ring behind the spokes with its bolts. It stands in the shadow of lip and spokes.
    f = blend(FINISH.machined, FINISH.polish, .8 * near(r - .2098, .0016)); shade = .62 + .25 * near(r - .2098, .0016);
    shade *= lerp(.55, 1, smooth(.0, .010, side - c.half(a))) * lerp(.55, 1, smooth(.2335, .2300, r));
    const w = Math.atan2(z, y) - c.phase, step = TAU / 40, q = ((w / step - .5) - Math.round(w / step - .5)) * step * .2216, d = Math.hypot(q, r - .2216);
    shade *= lerp(.35, 1, smooth(.0052, .0074, d)); if (d < .0055) { f = FINISH.polish; shade = (1 - .75 * smooth(.0028, .0017, d)) * (1 - .6 * near(d - .0046, .0007)); }
    return { f, shade, high, metal: 1 };
  }
  const rib = c.rib(r < .0605 || r > .2250 ? 0 : a), inRib = a > .0605 && a < .2250 && side < rib;
  const drift = cloud(px / 90, py / 90) - .5;
  shade = 1 + .10 * drift * smooth(.0468, .0500, r); // no marks where the hub drops straight down, the picture would smear there
  if (r > c.plate) {
    // Every cut edge of a polished spoke catches light, and the rib has a fine dark line beside a bright one.
    const cut = Math.max(near(side - c.half(a) + .0006, .0014) * smooth(.090, .098, a), near(r > .2 ? a - c.end + .0006 : 1, .0014));
    f = blend(f, [[150, 151, 154], [226, 227, 230], 240], .75 * cut);
    const beside = smooth(.0600, .0640, a) * smooth(.2262, .2240, a); shade *= 1 - .38 * near(side - rib - .0009, .0009) * beside;
    shade *= lerp(1, .8, near(r - c.plate - .001, .0024));
  } else {
    // Plate, the hollow round the cap, and the cap with its ring.
    const spun = .5 * Math.sin(r * 5200) + .5 * Math.sin(r * 2300 + 1); shade *= 1 + .016 * spun * Math.max(smooth(.0468, .0500, r), smooth(.0425, .0410, r));
    shade *= lerp(1, .55, near(r - c.plate + .0002, .0009));
    if (r < .0585) shade *= r > .0444 ? lerp(.34, .95, smooth(.0450, .0580, r)) : lerp(1, .34, smooth(.0425, .0440, r));
    if (r < .0425 && r > .0268) shade *= 1 - .35 * near(r - .0278, .0014);
    shade *= 1 - .45 * near(r - .0229, .0010);
    // Three slanted strokes as a mark of nobody.
    if (r < .0215) { const on = strokes(y * .94 - z * .34, y * .34 + z * .94, .35, .0017, [[-.0075, .0068], [0, .0115], [.0075, .0068]]); f = blend(f, FINISH.cast, on); shade *= 1 - .3 * on; high = -.6 * on; }
  }
  if (inRib && (r > c.plate || side > 0 && a > .0605)) {
    const rough = grain(px, py) * .6 + cloud(px / 2.6, py / 2.6) * .9, t = r > c.plate ? 1 : .25;
    f = blend(f, FINISH.cast, .85 * t); shade = 1 + t * .17 * (rough - .75); if (rib - side < .0011) f = blend(f, FINISH.polish, .8), shade = 1.05; high = t * .55 * rough;
  }
  return { f, shade, high, metal: covered ? 1 : 0 };
}
function eclipseFace(y, z, r, a, b, px, py) {
  const c = ECLIPSE, side = Math.abs(b), open = r > .0835 && r < .2190 && side > c.half(a);
  const quiet = Math.max(smooth(.0690, .0705, r), smooth(.0630, .0615, r) * smooth(.0345, .0360, r)); // no marks where the hub drops straight down, the picture would smear there
  let f = FINISH.satin, shade = 1 + quiet * (.05 * (cloud(px / 60, py / 60) - .5) + .035 * (grain(px, py) - .5)), high = 0;
  if (r > c.plate) {
    const along = smooth(.2150, .2080, a) * smooth(.0690, .0740, a);
    shade *= 1 - .42 * along * near(side - c.groove + .0007, .0014);
    if (side < c.groove) shade *= lerp(1, .90, along);
    shade *= lerp(1, .72, near(r - .2200, .0030)); shade *= lerp(1, .55, near(r - .0700, .0012));
  } else if (r < .0318) {
    f = blend([[27, 22, 21], [58, 50, 47], 170], FINISH.satin, smooth(.0304, .0314, r)); shade = lerp(1, .55, smooth(.0290, .0300, r));
    const on = strokes(y * .5 + z * .87, -y * .87 + z * .5, .18, .0014, [[-.0045, .0125], [.0045, .0125]]); f = blend(f, FINISH.satin, on); high = .5 * on;
  } else {
    // The pocket for the nuts lies deep, its wall keeps the light away.
    shade *= pocket(r);
    const w = Math.atan2(z, y), spots = (list, R) => Math.min(...list.map(q => Math.hypot(y - R * Math.cos(q), z - R * Math.sin(q))));
    const hole = spots(c.holes, .0485), nut = spots(c.nuts, .0540);
    shade *= lerp(lerp(.5, 1, smooth(.0100, .0140, nut)), 1, smooth(.0620, .0650, r));
    if (r > .034 && r < .060) { const t = smooth(.0055, .0048, hole); shade *= 1 + .18 * near(hole - .0064, .0011); f = blend(f, FINISH.dark, t); shade = lerp(shade, 1, t); }
  }
  return { f, shade, high, metal: open ? 0 : 1 };
}

function wheelSheet(supra) {
  const maps = Object.fromEntries(['diff', 'spec', 'nmp', 'blurDiff', 'blurSpec'].map(k => [k, blank(2048, 1024)])), N = 1024, M = .241 / 505;
  const c = supra ? SUPRA : ECLIPSE, look = supra ? supraFace : eclipseFace, step = TAU / c.count, height = new Float32Array(N * N);
  const at = (y, z, px, py) => { const r = Math.hypot(y, z), w = Math.atan2(z, y) - c.phase, q = w - Math.round(w / step) * step; return look(y, z, r, r * Math.cos(q), r * Math.sin(q), px, py); };
  // What each circle shows on average while the wheel spins, and how much of it is metal.
  const spin = range(560, i => {
    const r = (i + .5) * M, d = [0, 0, 0], s = [0, 0, 0]; let g = 0, metal = 0; const n = 90;
    for (let k = 0; k < n; k++) { const w = k / n * step, q = at(r * Math.cos(w + c.phase), r * Math.sin(w + c.phase), k * 7, i); if (!q.metal) continue; metal++; for (let j = 0; j < 3; j++) { d[j] += q.f[0][j] * q.shade; s[j] += q.f[1][j] * q.shade; } g += q.f[2]; }
    return metal ? { d: d.map(v => v / metal), s: s.map(v => v / metal), g: g / metal, share: metal / n } : { d: FINISH.side[0], s: FINISH.side[1], g: 150, share: 0 };
  });
  const calm = spin.map((_, i) => { const l = spin.slice(Math.max(0, i - 4), i + 5), sum = l.reduce((v, q) => v + q.share, 0) || 1, mean = k => [0, 1, 2].map(j => l.reduce((v, q) => v + q[k][j] * q.share, 0) / sum); return { ...spin[i], d: mean('d'), s: mean('s') }; });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const v = (512 - y - .5) * M, u = (x + .5 - 512) * M, r = Math.hypot(u, v), { f, shade, high } = at(v, u, x, y); height[y * N + x] = high;
    put(maps.diff, x, y, f[0].map(q => q * shade)); put(maps.spec, x, y, f[1].map(q => q * shade), f[2]);
    const m = calm[Math.min(559, r / M | 0)], w = (Math.atan2(u, v) - c.phase) / step, fan = (.5 + .5 * Math.cos(w * TAU)) ** 2;
    // Solid where the circle is all metal, else as dense as the spokes are, with faint fans.
    const cover = m.share > .97 ? 1 : clamp(.10 + .92 * m.share + .16 * (fan - .3), 0, 1), lit = .92 + .10 * fan;
    put(maps.blurDiff, x, y, m.d.map(q => q * lit), 255 * cover); put(maps.blurSpec, x, y, m.s.map(q => q * .8), Math.min(150, m.g));
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const h = (i, j) => height[clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)];
    put(maps.nmp, x, y, [128 - 60 * (h(x + 1, y) - h(x - 1, y)), 128 - 60 * (h(x, y + 1) - h(x, y - 1)), 0]);
  }
  for (let y = 0; y < N; y++) for (let x = N; x < 2 * N; x++) {
    const band = y < 512, name = band ? BANDS[y >> 7] : SQUARES[(x - N >> 8) + 4 * (y - 512 >> 8)], [d, s, g] = FINISH[name === 'well' ? supra ? 'machined' : 'satin' : name];
    // Fine turning marks run round the rim, the lip keeps a clean mirror. The wall behind the lip starts in its shadow.
    let k = band ? 1 + (y < 128 ? .02 : .05) * (cloud(.5, y / 1.7) - .5) : 1 + .03 * (grain(x, y) - .5);
    if (name === 'well') { const t = (y - 256) / 128; k *= supra ? lerp(.95, .50, smooth(.1, 1, t)) : lerp(.42, 1, smooth(0, .55, t)); }
    for (const [p, q] of [['diff', 'spec'], ['blurDiff', 'blurSpec']]) { put(maps[p], x, y, d.map(v => v * k)); put(maps[q], x, y, s.map(v => v * k), g); }
    put(maps.nmp, x, y, [128, 128, 0]);
  }
  return maps;
}

// Letters of the tyre wall as strokes on a grid four wide and six high.
const STROKES = {
  A: ['0,0 2,6 4,0', '1,2 3,2'], B: ['0,0 0,6 3,6 4,5 3,3 0,3', '3,3 4,1.5 3,0 0,0'], D: ['0,0 0,6 2.5,6 4,4.5 4,1.5 2.5,0 0,0'], E: ['4,0 0,0 0,6 4,6', '0,3 3,3'], F: ['0,0 0,6 4,6', '0,3 3,3'],
  I: ['2,0 2,6'], L: ['0,6 0,0 4,0'], O: ['1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0'], P: ['0,0 0,6 3,6 4,5 4,4 3,3 0,3'], R: ['0,0 0,6 3,6 4,5 4,4 3,3 0,3', '2,3 4,0'], S: ['0,.8 1,0 3,0 4,1 4,2 3,3 1,3 0,4 0,5 1,6 3,6 4,5.2'],
  T: ['0,6 4,6', '2,6 2,0'], U: ['0,6 0,1 1,0 3,0 4,1 4,6'], Z: ['0,6 4,6 0,0 4,0'], '/': ['0,0 4,6'], '-': ['.6,3 3.4,3'],
  0: ['1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0'], 1: ['1,5 2,6 2,0'], 2: ['0,5 1,6 3,6 4,5 4,4 0,0 4,0'], 3: ['0,6 4,6 2,3.5 4,2 4,1 3,0 1,0 0,1'], 4: ['3,0 3,6 0,2 4,2'], 5: ['4,6 0,6 0,3.4 3,3.4 4,2.4 4,1 3,0 0,0'],
  8: ['1,3 0,4 0,5 1,6 3,6 4,5 4,4 3,3 1,3 0,2 0,1 1,0 3,0 4,1 4,2 3,3'], 9: ['4,3 1,3 0,4 0,5 1,6 3,6 4,5 4,1 3,0 1,0']
};
const LINES = Object.fromEntries(Object.entries(STROKES).map(([k, list]) => [k, list.flatMap(t => { const p = t.split(' ').map(q => q.split(',').map(Number)); return p.slice(1).map((q, i) => [...p[i], ...q]); })]));
function inkAt(letter, u, v) { // distance from the strokes of a letter
  let best = 9; for (const [a, b, c, d] of LINES[letter] || []) { const x = c - a, y = d - b, t = clamp(((u - a) * x + (v - b) * y) / (x * x + y * y), 0, 1); best = Math.min(best, Math.hypot(u - a - t * x, v - b - t * y)); }
  return best;
}
// The wall is a circle in the picture: the rim edge at .375, the shoulder at .49 of its width. The game lays it on by itself.
function tyreSheet(supra) {
  const N = 2048, diff = blank(N, N), spec = blank(N, N), nmp = blank(N, N), height = new Float32Array(N * N), cut = new Float32Array(N * N);
  const words = [['SPORT RADIAL', -Math.PI / 2, .4295, .0170], [supra ? '245/35 ZR19' : '225/40 ZR18', Math.PI / 2, .4295, .0135], ['TUBELESS', 0, .4275, .0090], ['TUBELESS', Math.PI, .4275, .0090]];
  const letters = (r, w) => {
    for (const [word, middle, foot, tall] of words) {
      const v = (r - foot + tall / 2) / tall * 6; if (v < -1 || v > 7) continue;
      const s = tall / 6, u = ((w - middle + Math.PI * 3) % TAU - Math.PI) * foot / s / 5.6 + word.length / 2, i = Math.floor(u); if (i < 0 || i >= word.length) continue;
      return 1 - smooth(.42, .72, inkAt(word[i], (u - i) * 5.6 - .8, v));
    }
    return 0;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = x + .5 - N / 2, dy = y + .5 - N / 2, r = Math.hypot(dx, dy) / N; if (r < .37 || r > .495) continue;
    const w = Math.atan2(dy, dx), turn = w / TAU + .5, k = y * N + x, line = (q, half) => 1 - smooth(half * .6, half, Math.abs(r - q));
    // Raised rings beside the rim guard and under the shoulder, and a field of fine ribs between the words.
    let h = Math.max(.55 * line(.3965, .0009), .45 * line(.4470, .0009), .55 * line(.4620, .0011), .3 * line(.3925, .0007), letters(r, w));
    const gap = Math.abs(((turn * 4 + .5) % 1) - .5) * 2; // 0 at the middle of each word, 1 between two words
    if (gap > .80 && r > .4215 && r < .4395) h = Math.max(h, .45 * (.5 + .5 * Math.sin(turn * TAU * 420)));
    // Slots of the tread reach over the shoulder, long and short in turn.
    const slot = turn * 72, long = Math.floor(slot) % 2, s = Math.abs(slot % 1 - .5 - (r - .478) * 9) / 72 * TAU * r;
    const open = (1 - smooth(.0011, .0019, s)) * smooth(long ? .4660 : .4745, long ? .4690 : .4775, r);
    height[k] = h - 1.6 * open; cut[k] = open;
  }
  const at = (x, y) => height[clamp(y, 0, N - 1) * N + clamp(x, 0, N - 1)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = y * N + x, h = Math.max(0, height[k]), o = cut[k], v = (27 + 3 * (grain(x, y) - .5) + 3 * (cloud(x / 40, y / 40) - .5) + 11 * h) * (1 - .7 * o);
    put(diff, x, y, [v * 1.01, v, v * .99]); const s = (30 + 14 * h) * (1 - .7 * o); put(spec, x, y, [s, s, s], 40 + 14 * h);
    put(nmp, x, y, [128 - 46 * (at(x + 1, y) - at(x - 1, y)), 128 - 46 * (at(x, y + 1) - at(x, y - 1)), 0]);
  }
  return { diff, spec, nmp };
}
const textures = supra => ({ wheel: wheelSheet(supra), tyre: tyreSheet(supra) });

// ---- tyres ---------------------------------------------------------------------------------------------------------------------
function tyre(g, w, detail) {
  const R = w.radius, h = g.h, E = g.flange, H = R - E, n = pick(detail, 88, 48, 26);
  // Round shoulder, a slight belly, the guard that stands out beside the rim, then the bead behind the flange.
  const wall = [[h - .0175, R - .0085], [h - .0125, R - .0118], [h - .0082, R - .0165], [h - .0044, R - .0235], [h - .0016, R - H * .50], [h - .0004, R - H * .64],
    [h + .0002, E + H * .24], [h + .0012, E + H * .19], [h + .0016, E + H * .13], [h + .0004, E + H * .085], [h - .0030, E + H * .055], [h - .0075, E + H * .020], [h - .0125, E - .0030]];
  const round = [...S.curve(wall.slice(0, 5), 2), ...wall.slice(5)], outer = detail === 'near' ? round : detail === 'mid' ? wall.filter((_, i) => [0, 2, 4, 6, 8, 10, 12].includes(i)) : [wall[0], wall[3], wall[8], wall[12]];
  const inner = detail === 'near' ? wall.filter((_, i) => i % 2 === 0) : [wall[0], wall[4], wall.at(-1)];
  const crown = x => R - .0016 * (x / (h - .025)) ** 2, run = [[0, R]];
  if (detail !== 'far') for (const x of w.width > .26 ? [.022, .056] : [.017, .045]) run.push([x - .0046, crown(x)], [x - .0032, crown(x) - .0060], [x + .0032, crown(x) - .0060], [x + .0046, crown(x)]);
  run.push([h - .0310, crown(h - .031)], [h - .0230, R - .0044], wall[0]);
  const flip = a => a.map(([x, r]) => [-x, r]).reverse(), low = wall.at(-1)[1], high = wall[0][1], hide = .012;
  const map = lo => p => { const r = Math.hypot(p[1], p[2]) || 1e-6, k = (.375 + .115 * (r - lo) / (high - lo)) / r; return [.5 + (p[0] < 0 ? -1 : 1) * k * p[2], .5 - k * p[1]]; };
  // The game stretches the picture from the smallest to the largest radius of a piece. A hidden sliver at the axle keeps the letters off the inner wall.
  const sliver = new Shape().tri([-.02, hide, 0], [-.02, hide + .004, .0005], [-.02, hide + .004, -.0005]).facing([-1, 0, 0]);
  return [['TREAD', S.lathe([...flip(run.slice(1)), ...run], n), 40, p => [Math.atan2(p[2], p[1]) / TAU, p[0]], 'tread'],
    ['WALL', S.lathe(outer, n), 46, map(low), 'tyre'], ['WALL_INNER', new Shape().add(S.lathe(flip(inner), n), sliver), 40, map(hide), 'tyre']];
}

// ---- brakes ----------------------------------------------------------------------------------------------------------------------
// The disc turns with the wheel in this game, and so would a caliper. So there is a slotted disc on its hat, and a dark plate behind it.
function brake(g, detail) {
  const x = g.supra ? g.face - (g.rear ? .060 : .054) : g.h - .078, R = g.supra ? (g.rear ? .148 : .160) : (g.rear ? .120 : .131), far = detail === 'far', n = pick(detail, 56, 36, 18), q = .66 * R, reach = g.k * (g.supra ? .2190 : .1952);
  const face = T.picture('discFace', p => [.5 + p[2] / (2 * R), .5 - p[1] / (2 * R)]), t = .011;
  const cover = S.lathe([[x - .026, reach], [x - .026, 0]], pick(detail, 48, 32, 18)), shield = new Shape().add(cover, cover.map(S.move(-.003, 0, 0)).flip());
  const edge = S.lathe([[x - t, q], [x - t, R - .001], [x - t + .001, R], [x + t - .001, R], [x + t, R - .001]], n);
  if (far) return [['DISC', edge.add(S.lathe([[x + t, R - .001], [x + t, q]], n)), 30, face, 'metal'], ['HAT', S.lathe([[x + t, q], [x + t + .012, q * .94], [x + t + .012, 0]], n), 30, T.spot('iron'), 'metal'], ['SHIELD', shield, 30, T.spot('dark'), 'metal']];
  // Cut slots, swept back: each of twelve fields of the face has one narrow lane that lies deeper.
  const fields = 12, lanes = [0, .3, .6, .9, .905, .965, .97, 1], radii = [q, q + .006, q + .0075, lerp(q, R, .5), R - .0085, R - .007, R - .001], floor = new Shape(), swept = r => .20 * (r - q) / (R - q);
  const slots = new Shape(), at = (i, j) => { const w = (lanes[j] + swept(radii[i])) * TAU / fields, deep = i > 1 && i < 5 && (j === 4 || j === 5) ? .0022 : 0; return [x + t - deep, radii[i] * Math.cos(w), radii[i] * Math.sin(w)]; };
  for (let i = 0; i < radii.length - 1; i++) for (let j = 0; j < lanes.length - 1; j++) (i > 0 && i < 5 && j > 2 && j < 6 ? slots : floor).quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j));
  const cut = new Shape(); floor.facing([1, 0, 0]); slots.facing([1, 0, 0]); for (let i = 0; i < fields; i++) { const t = S.turn('x', i * 360 / fields); edge.add(floor.map(t)); cut.add(slots.map(t)); }
  const top = x + t + .016, hat = S.lathe([[x + t - .003, q + .0005], [x + t - .003, q - .003], [x + t + .002, q - .005], [top - .002, q * .93], [top, q * .90], [top, .040], [top + .002, .038], [top + .004, .034], [top + .004, 0]], n); // ends 3 mm behind the hub of the Eclipse, or both would flicker
  const bolts = around(range(10, i => i * TAU / 10), q * .955, () => S.lathe([[x + t - .002, .0052], [x + t + .0075, .0050], [x + t + .0085, .0040], [x + t + .0085, 0]], 6));
  return [['DISC', edge, 30, face, 'metal'], ['SLOTS', cut, 30, T.spot('iron'), 'metal'], ['HAT', hat, 34, T.spot('iron'), 'metal'], ['HAT_BOLTS', bolts, 30, T.spot('steel'), 'metal'], ['SHIELD', shield, 30, T.spot('dark'), 'metal']];
}

// ---- assembly --------------------------------------------------------------------------------------------------------------------
// Baked shade, as stock wheels carry it: 146 on open faces, darker down in the wheel.
function shade(g, name, p) {
  const colour = new Uint8Array(p.positions.length / 3 * 4), base = /BARREL/.test(name) ? .42 : /SIDES/.test(name) ? .72 : 1;
  for (let i = 0; i < p.positions.length; i += 3) { const v = byte(146 * base * lerp(.62, 1, smooth(g.h - .075, g.h - .030, p.positions[i]))); colour.set([v, v, v, 255], i / 3 * 4); }
  return colour;
}

function wheels(supra) {
  function assemble(stance, slot, list) { // left and right share one shape
    const made = Object.fromEntries(['front', 'rear'].map(k => {
      const g = spec(stance[k], supra, k === 'rear');
      return [k, list(g, stance[k]).map(([label, shape, crease, uv, material = 'wheel']) => {
        const p = S.part(label, material, shape, { crease, uv }); if (material === 'wheel') p.streams = { colour: shade(g, label, p) }; return p;
      })];
    }));
    return CORNERS.flatMap(([id, dir, k]) => made[k].map(p => {
      const s = (typeof slot === 'function' ? slot(p.name) : slot).replace('xx', id), q = { ...p, name: `${s}_${p.name}`, slot: s, parent: `wheel_${id}` };
      if (dir > 0) return q;
      const flip = a => a.map((v, i) => i % 3 ? v : -v), indices = p.indices.slice();
      for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
      return { ...q, positions: flip(p.positions), normals: flip(p.normals), indices };
    }));
  }
  const build = ({ stance, detail = 'near' }) => assemble(stance, n => /^(TREAD|WALL)/.test(n) ? 'TIRE_xx' : 'WHEEL_xx', (g, w) => [...rim(g, detail), ...tyre(g, w, detail)]);
  const buildBlur = ({ stance, detail = 'near' }) => assemble(stance, 'WHEEL_xx_BLUR', g => rim(g, detail, true)).map(p => ({ ...p, blur: true, ...(/SPOKE_BLUR$/.test(p.name) ? { alpha: true } : {}) }));
  const buildBrakes = ({ stance, detail = 'near' }) => assemble(stance, 'DISC_xx', g => brake(g, detail));
  const tyreSkin = (...args) => require('../f40/parts/wheels').tyreSkin(...args);
  return { build, buildBlur, buildBrakes, tyreSkin, spec };
}
module.exports = { wheels, textures };
