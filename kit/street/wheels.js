// Wheels, tyres and brake discs of the two street cars, all to our own design. Axle is x, outside is +x, the right side is a mirrored copy.
//   Tidebreaker (supra)   ten thin blades in five pairs on a copper rim. Each blade climbs slowly to a crest and falls steeply on the side it rolls
//                         towards, and it curls backwards like a breaking wave. Mirrored, so there is a left and a right version.
//   Static (eclipse)      deep satin graphite wheel: six wide flat arms with a sunk black panel and three slots each, like the bars of a signal.
// Radii are written for the nominal rim (NOMINAL) and scaled to the rim of the stance. Depths are metres from the outer side of the tyre (h) or
// from the plane where the arms meet the rim (F).
'use strict';
const S = require('../delorean/textures/shapes');
const T = require('../delorean/textures/sheet');
const { STATIC, TIDE } = require('./designs');
const { Shape, TAU, lerp, clamp, smooth, range } = S;
const pick = (detail, near, mid, far) => ({ near, mid, far })[detail];
const CORNERS = [['LF', 1, 'front'], ['RF', -1, 'front'], ['LR', 1, 'rear'], ['RR', -1, 'rear']];

// The rim radius of the stance is the seat of the tyre. The visible flange stands about 18 mm higher, as on a real rim.
const NOMINAL = { supra: .241, eclipse: .229 }, FLANGE = { supra: .2597, eclipse: .2465 };
const spec = (w, supra, rear) => {
  const name = supra ? 'supra' : 'eclipse', h = w.width / 2, k = w.rimRadius / NOMINAL[name];
  // sink: how far the arms fall from the rim to the hub. The wider rear wheel is deeper.
  const face = h - (supra ? rear ? .050 : .035 : rear ? .025 : .019), sink = supra ? rear ? .026 : .021 : rear ? .023 : .019;
  return { supra, rear, h, k, F: w.rimRadius, flange: FLANGE[name] * k, face, sink, back: face - sink - (supra ? .024 : .020) };
};

// ---- places on the wheel picture (2048 x 2048) ------------------------------------------------------------------------------
// Top left: the face of the wheel, seen straight on. Right of it twelve plain squares. Below: bands that run round the rim, then two lines of words.
const SIZE = 2048, FACE = { mid: 768, px: 760, r: .262 };
const BANDS = ['lip', 'well', 'barrel', 'floor'], SQUARES = ['copper', 'copperCut', 'petrol', 'graphite', 'steel', 'iron', 'barrel', 'dark', 'black', 'mint', 'pink', 'bone'];
const faceUV = p => [(FACE.mid + p[2] / FACE.r * FACE.px) / SIZE, (FACE.mid - p[1] / FACE.r * FACE.px) / SIZE];
// reach: metres from the middle of the square to its edge. Small parts use a small reach, so that the grain of the metal shows on them.
const plain = (name, reach = .064) => {
  const i = SQUARES.indexOf(name), x = 1536 + 128 + 256 * (i % 2), y = 128 + 256 * (i >> 1);
  return p => [(x + clamp(p[2] / reach, -1, 1) * 116) / SIZE, (y - clamp((p[1] + .3 * p[0]) / reach, -1, 1) * 116) / SIZE];
};
// A profile spun round the axle. from, to: part of the turn. span: part of the height of the band.
const turned = (name, points, n, { from = 0, to = TAU, span = [0, 1] } = {}) => S.lathe(points, n, { from, to, uv: (i, t) => [
  clamp(lerp(from, to, t) / TAU, .0005, .9995), (1536 + 64 * BANDS.indexOf(name) + 3 + 58 * lerp(...span, i / (points.length - 1))) / SIZE] });
// Words on the rim stand on a piece of 30 degrees at the top or at the bottom, 128 lines high.
const WORDS = Math.PI / 12;
const label = (line, middle, low, high) => p => {
  const a = Math.atan2(p[2], p[1]) - middle, turn = a - TAU * Math.round(a / TAU);
  return [clamp(.5 + turn / WORDS / 2, .001, .999), (1792 + 128 * line + 2 + 124 * clamp((high - Math.hypot(p[1], p[2])) / (high - low), 0, 1)) / SIZE];
};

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

// ---- the two designs ------------------------------------------------------------------------------------------------------------
// A window between two arms: from and to are its ends, a and b the radius of its corners there, mid the angle of its middle line and gap half of
// its opening in metres. Everything between the windows is metal.
const BLADE = (() => {
  const start = .075, reach = .1315, curl = .36, power = 1.65;
  const sweep = r => curl * Math.max(0, (r - start) / reach) ** power, slope = r => r * curl * power / reach * Math.max(0, (r - start) / reach) ** (power - 1);
  const across = contour([[.075, .0120], [.090, .0094], [.110, .0079], [.140, .0069], [.175, .0066], [.195, .0070], [.2065, .0082]]);
  const wide = r => across(r) * Math.hypot(1, slope(r)); // half of a blade along the circle; `across` is measured square to the blade
  const apart = contour([[.080, .1180], [.098, .1270], [.130, .1640], [.170, .2080], [.2065, .2380]]); // each blade stands this far from the middle of its pair
  const step = TAU / 5, windows = [
    { from: .0985, to: .2065, a: .0032, b: .0100, mid: sweep, gap: r => apart(r) * r - wide(r) },
    { from: .0820, to: .2065, a: .0120, b: .0140, mid: r => sweep(r) + step / 2, gap: r => (step / 2 - apart(r)) * r - wide(r) }];
  return { count: 5, step, windows, hub: .0640, end: .2118, sweep, wide, apart, phase: -.08,
    crest: r => lerp(.50, .20, smooth(.100, .190, r)), // where the crest lies across the blade, 0 is the side that rolls forward
    high: r => .0064 * smooth(.090, .125, r) * (1 - smooth(.180, .2030, r)), lean: r => .0050 * smooth(.110, .180, r) * (1 - smooth(.186, .2050, r)),
    dish: r => clamp((r - .075) / .1345, 0, 1) ** 2.2 - 1,
    bolts: range(35, i => (i + .5) * TAU / 35), valve: 3 * TAU / 35 };
})();
const ARM = (() => {
  const half = r => lerp(.0212, .0272, smooth(.080, .205, r)), step = TAU / 6, along = r => Math.sqrt(r * r - (half(r) - .0014) ** 2);
  const rows = [.1010, .1060, .1325, .1590, .1855, .1905], slots = [.0072, .0114, .0152]; // rows: the panel begins, has its full width, two joints between slots, and the same at its end
  return { count: 6, step, half, hub: .0660, end: .2215, phase: 0, rim: .0060, // rim: width of the border round the sunk panel
    windows: [{ from: .0850, to: .2085, a: .0100, b: .0165, mid: () => step / 2, gap: r => (step / 2 - Math.asin(half(r) / r)) * r }],
    rows, along, fields: slots.map((long, i) => [(along(rows[i + 1]) + along(rows[i + 2])) / 2, long]), slotHigh: .0041, // a field: middle of its slot along the arm, half of its length
    dish: r => clamp((r - .070) / .1400, 0, 1) ** 1.9 - 1 };
})();
const cart = (r, w) => [r * Math.cos(w), r * Math.sin(w)];
// Half of the opening with its round corners taken off.
const opening = (q, r) => {
  if (r <= q.from || r >= q.to) return -1;
  const a = Math.min(q.a, q.gap(q.from) * .98), e = clamp((q.from + a - r) / a, 0, 1), f = clamp((r - q.to + q.b) / q.b, 0, 1);
  return q.gap(r) - a * (1 - Math.sqrt(1 - e * e)) - q.b * (1 - Math.sqrt(1 - f * f));
};
// One side of a window, from its middle at the hub to its middle at the rim. out: the way to the open side. The first and the last `arc` points
// run along the ends of the window, the rest is the edge of an arm with a round corner at both ends.
function half(q, side, corner, edge, arc) {
  const a = Math.min(q.a, q.gap(q.from) * .98), bend = range(corner + 1, i => i / corner * Math.PI / 2), flatIn = q.gap(q.from) - a, flatOut = q.gap(q.to) - q.b;
  const rows = typeof edge === 'number' ? range(edge - 1, i => lerp(q.from + a, q.to - q.b, (i + 1) / edge)) : edge;
  const list = [...range(arc, i => [q.from, flatIn * i / arc]), ...bend.map(f => { const r = q.from + a * (1 - Math.cos(f)); return [r, q.gap(r) - a * (1 - Math.sin(f))]; }), ...rows.map(r => [r, q.gap(r)]),
    ...bend.map(f => { const r = q.to - q.b * (1 - Math.sin(f)); return [r, q.gap(r) - q.b * (1 - Math.cos(f))]; }), ...range(arc, i => [q.to, flatOut * (1 - (i + 1) / arc)])];
  const dots = list.map(([r, m]) => cart(r, q.mid(r) + side * m / r)), n = dots.length;
  const way = (p, o) => { const x = o[0] - p[0], y = o[1] - p[1], l = Math.hypot(x, y); return l < 1e-6 ? null : side > 0 ? [y / l, -x / l] : [-y / l, x / l]; };
  return dots.map((p, i) => {
    if (i < arc || i >= n - arc) { const l = Math.hypot(...p) * (i < arc ? 1 : -1); return { p, out: [p[0] / l, p[1] / l] }; }
    let m = null, k = null;
    for (let j = i - 1; j >= 0 && !m; j--) m = way(dots[j], p);
    for (let j = i + 1; j < n && !k; j++) k = way(p, dots[j]);
    m = m || k; k = k || m; const s = 1 / Math.max(.5, 1 + m[0] * k[0] + m[1] * k[1]);
    return { p, out: [(m[0] + k[0]) * s, (m[1] + k[1]) * s] };
  });
}

// The metal between two windows as one skin: front with rounded edges, undercut sides, back. L and R are sides of windows. lead: number of rows
// from the hub to the windows, tail: rows behind them as [r, lift]. top(r, u) is the front, back(r) the rear. us(row): places across the arm, 0 to 1. sharp: columns whose edge
// stays hard. Their two sides are a few thousandths of a millimetre apart, so that the light does not flow over them.
// flat(row): the row runs straight across, not round the axle. hole: [first row, last row, first place, last place] that stays open.
function web({ L, R, arc, hub, lead, tail, us, bevel, turns, top, back, wall, flat = () => false, hole, rear, sharp = [] }) {
  const front = new Shape(), sides = new Shape(), inner = ({ p, out }, d) => [p[0] - out[0] * d, p[1] - out[1] * d], polar = p => [Math.hypot(...p), Math.atan2(p[1], p[0])];
  const strip = (into, a, b, look) => { for (let j = 0; j < a.length - 1; j++) into.add(new Shape().quad(a[j], a[j + 1], b[j + 1], b[j]).facing(look)); }, ahead = [1, 0, 0];
  const lip = [L, R].map((path, u) => path.map(e => { const p = inner(e, bevel); return [top(Math.hypot(...p), u), ...p]; })), n = L.length - 2 * arc;
  const rows = range(n, i => {
    const a = lip[0][arc + i], b = lip[1][arc + i], [ra, wa] = polar(a.slice(1)), [rb, wb] = polar(b.slice(1));
    return us(i).map(u => { if (!u || u === 1) return u ? b : a; const p = flat(i) ? S.mix(a, b, u).slice(1) : cart(lerp(ra, rb, u), lerp(wa, wb, u)); return [top(Math.hypot(...p), u), ...p]; });
  });
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < rows[i].length - 1; j++) if (!(hole && i >= hole[0] && i < hole[1] && j >= hole[2] && j < hole[3])) {
    const at = (k, m) => sharp.includes(m) && k && k < n - 1 ? [rows[k][m][0] - (m === j ? 0 : 3e-6), ...rows[k][m].slice(1)] : rows[k][m];
    front.add(new Shape().quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)).facing(ahead));
  }
  // Towards the hub and the rim the rows are wider: they also hold the points along the ends of both windows.
  const first = [...lip[0].slice(0, arc), ...rows[0], ...lip[1].slice(0, arc).reverse()], last = [...lip[0].slice(-arc).reverse(), ...rows[n - 1], ...lip[1].slice(-arc)];
  const wider = (row, make) => { const at = row.map(p => polar(p.slice(1))), w0 = at[0][1], w1 = at.at(-1)[1]; return at.map(([r, w]) => make(r, (w - w0) / (w1 - w0))); };
  const mids = r => [L.mid(r), R.mid(r)], dot = (r, t, lift) => [top(r, t) + lift, ...cart(r, lerp(...mids(r), t))];
  const near = range(lead, i => wider(first, (r, t) => { const q = lerp(hub, r, i / lead); return dot(q, t, 0); })), beyond = tail.map(([r, lift = 0]) => wider(last, (_, t) => dot(r, t, lift)));
  [...near, first].slice(1).forEach((b, i) => strip(front, near[i], b, ahead)); beyond.forEach((b, i) => strip(front, i ? beyond[i - 1] : last, b, ahead));
  // The edge all along both windows, then the side of the arm below it.
  const feet = [L, R].map((path, k) => {
    const cuts = path.map((e, i) => {
      const x = lip[k][i][0], edge = [lip[k][i], ...range(turns, j => { const f = (j + 1) / turns * Math.PI / 2; return turns === 1 ? [x - bevel, ...e.p] : [x - bevel * (1 - Math.cos(f)), ...inner(e, bevel * (1 - Math.sin(f)))]; })];
      return { edge, deep: wall(edge.at(-1)[0], back(Math.hypot(...e.p))).map(([y, d]) => [y, ...inner(e, d)]) };
    });
    for (let i = 0; i < path.length - 1; i++) { const o = [0, 1].map(j => path[i].out[j] + path[i + 1].out[j]); strip(front, cuts[i].edge, cuts[i + 1].edge, [1, ...o]); strip(sides, cuts[i].deep, cuts[i + 1].deep, [0, ...o]); }
    return cuts.map(c => c.deep.at(-1));
  });
  if (rear) for (let i = arc; i < arc + n - 1; i++) sides.add(new Shape().quad(feet[0][i], feet[1][i], feet[1][i + 1], feet[0][i + 1]).facing([-1, 0, 0]));
  return { front, sides, rows };
}
const spread = (c, shape) => { const s = new Shape(); for (let i = 0; i < c.count; i++) s.add(shape.map(S.turn('x', (c.phase + i * c.step) / S.RAD))); return s; };
// Side of an arm: straight below the edge, then cut back so that the arm looks thin, with a foot at the rear.
const under = (depth, n) => (x, y) => n < 2 ? [[x, 0], [y, 0]] : n < 3 ? [[x, 0], [lerp(x, y, .25), 0], [lerp(x, y, .40), depth], [y, depth]]
  : [[x, 0], [lerp(x, y, .20), 0], [lerp(x, y, .24), depth * .45], [lerp(x, y, .34), depth], [lerp(x, y, .78), depth], [lerp(x, y, .88), .0002], [y, .0006]];

function blades(g, detail) {
  const c = BLADE, [corner, edge] = pick(detail, [5, 11], [2, 5], [1, 2]), P = (u, t) => u < t ? (u / t) ** .85 : ((1 - u) / (1 - t)) ** 1.3;
  const top = (r, u) => { const t = c.crest(r); return g.face + g.sink * c.dish(r) + c.high(r) * (Math.abs(u - t) < .035 ? 1 : P(u, t)) + c.lean(r) * (.5 - u); };
  const back = r => g.face + g.sink * c.dish(r) - lerp(.024, .0155, smooth(.08, .195, r));
  const [small, large] = c.windows, turn = (q, by) => ({ ...q, mid: r => q.mid(r) + by }), front = new Shape(), sides = new Shape(), arc = pick(detail, 4, 2, 2);
  for (const [a, b] of [[small, large], [large, turn(small, c.step)]]) {
    const L = half(a, 1, corner, edge, arc), R = half(b, -1, corner, edge, arc); L.mid = a.mid; R.mid = b.mid;
    const made = web({ L, R, arc, hub: c.hub, lead: pick(detail, 3, 2, 1), tail: detail === 'far' ? [[c.end]] : [[.2092], [.2108], [c.end, -.0009], [c.end, -.0038]], bevel: .0011, turns: pick(detail, 2, 1, 1), top, back, wall: under(.0021, pick(detail, 3, 2, 1)), rear: detail === 'near', sharp: pick(detail, [2, 3], [1, 2], [1]),
      us: i => { const t = c.crest(Math.hypot(...L[arc + i].p)); return pick(detail, [0, .5 * t, t - .034, t + .034, lerp(t, 1, .3), lerp(t, 1, .62), 1], [0, t - .034, t + .034, 1], [0, t, 1]); } });
    front.add(made.front); sides.add(made.sides);
  }
  return { front: spread(c, front), sides: spread(c, sides) };
}

// A flat outline with a hole in it, cut into triangles. Both are lists of points, the outline runs anticlockwise.
function holed(outline, hole) {
  let best = [9, 0, 0];
  outline.forEach((p, i) => hole.forEach((q, j) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < best[0]) best = [d, i, j]; }));
  const [, i, j] = best, inside = S.ccw(hole).slice().reverse(), k = inside.indexOf(hole[j]);
  const all = [...outline.slice(0, i + 1), ...inside.slice(k), ...inside.slice(0, k + 1), ...outline.slice(i)];
  return S.triangles(all).map(t => t.map(q => all[q]));
}
function arms(g, detail) {
  const c = ARM, far = detail === 'far', near = detail === 'near', corner = pick(detail, 6, 3, 2), edges = far ? [.1300, .1700] : c.rows, q = c.windows[0];
  const front = r => g.face + g.sink * c.dish(r), back = r => front(r) - lerp(.020, .0145, smooth(.08, .20, r));
  const arc = pick(detail, 4, 2, 2), L = half({ ...q, mid: () => -c.step / 2 }, 1, corner, edges, arc), R = half(q, -1, corner, edges, arc), first = corner + 1, last = first + edges.length - 1;
  L.mid = () => -c.step / 2; R.mid = q.mid;
  // How far the border of the panel reaches in from the edge of the arm. The corners of the panel are cut off at 45 degrees.
  const cut = i => { if (far || i < first || i > last) return .27; const w = c.half(edges[i - first]) - .0014; return (i === first || i === last ? c.rim + .0050 : c.rim) / (2 * w); };
  const us = i => { const s = cut(i); return near ? [0, s / 2, s, lerp(s, .5, .5), .5, 1 - lerp(s, .5, .5), 1 - s, 1 - s / 2, 1] : far ? [0, .25, .5, .75, 1] : [0, s, .5, 1 - s, 1]; }, [j0, j1] = near ? [2, 6] : [1, 3];
  const made = web({ L, R, arc, hub: c.hub, lead: pick(detail, 3, 2, 1), tail: far ? [[c.end]] : [[.2115], [.2165], [c.end]], us, bevel: .0014, turns: 1, top: front, back, wall: under(.0030, pick(detail, 3, 2, 1)), flat: i => i >= first - 1 && i <= last + 1, hole: far ? null : [first, last, j0, j1], rear: near });
  const out = { front: spread(c, made.front), sides: spread(c, made.sides) }; if (far) return out;
  // The sunk panel: a slanted wall all round, then a floor in three fields. Each field has one slot, and the slots grow towards the rim.
  const deep = .0017, floor = new Shape(), walls = new Shape(), slots = new Shape(), grid = made.rows.slice(first, last + 1).map(r => r.slice(j0, j1 + 1)), low = ([, a, b]) => [front(Math.hypot(a, b)) - deep, a, b];
  const step = .0009, inset = grid.map((row, i) => row.map(([, a, b]) => low([0, a + (i === 0 ? step : i === grid.length - 1 ? -step : 0), b - Math.sign(b) * (i % (grid.length - 1) ? step : step * .6)]))), end = grid.length - 1, w = j1 - j0;
  const loop = a => [...a[0], ...a.slice(1, -1).map(r => r[w]), ...a[end].slice().reverse(), ...a.slice(1, -1).map(r => r[0]).reverse()], A = loop(grid), B = loop(inset), lift = p => low([0, ...p]);
  A.forEach((p, i) => { const k = (i + 1) % A.length; walls.add(new Shape().quad(p, A[k], B[k], B[i]).facing([1, 0, 0])); });
  const side = (i, j) => inset[i][j].slice(1), fields = [[0, 1, 2], [2, 3], [3, 4, 5]];
  fields.forEach((list, k) => {
    const whole = i => i === 0 || i === end ? range(w + 1, j => side(i, j)) : [side(i, 0), side(i, w)], a = list[0], b = list.at(-1);
    const outline = S.ccw([...whole(a), ...list.slice(1, -1).map(i => side(i, w)), ...whole(b).reverse(), ...list.slice(1, -1).map(i => side(i, 0)).reverse()]);
    const [middle, long] = c.fields[k], shape = d => S.roundRect(2 * (c.slotHigh + d), 2 * (long + d), .0022 + d, near ? 3 : 1).map(([x, y]) => [x + middle, y]);
    const wide = shape(.0007), tight = shape(0); for (const t of holed(outline, wide)) floor.add(new Shape().tri(...t.map(lift)).facing([1, 0, 0]));
    wide.forEach((p, i) => {
      const o = (i + 1) % wide.length, a1 = lift(p), b1 = lift(wide[o]), down = (e, d) => [front(Math.hypot(...e)) - deep - d, ...e], a2 = down(tight[i], .0007), b2 = down(tight[o], .0007), rear = e => [back(Math.hypot(...e)) + .0004, ...e];
      const look = v => [0, middle - v[1], -v[2]]; walls.add(new Shape().quad(a1, b1, b2, a2).facing([1, 0, 0])); slots.add(new Shape().quad(a2, b2, rear(tight[o]), rear(tight[i])).facing(look));
    });
  });
  return { ...out, floor: spread(c, floor), walls: spread(c, walls), slots: spread(c, slots) };
}

// ---- the parts of a wheel --------------------------------------------------------------------------------------------------
const around = (list, r, make) => { const s = new Shape(); for (const w of list) s.add(make(w).map(S.move(0, r, 0)).map(S.turn('x', w / S.RAD))); return s; };
const loop = (angles, x, r) => angles.map(a => [typeof x === 'function' ? x(a) : x, ...cart(typeof r === 'function' ? r(a) : r, a)]);
// A band of the rim with a gap at the top and at the bottom, where the words stand.
const gaps = (name, points, n, span) => new Shape().add(...[0, Math.PI].map(a => turned(name, points, Math.round(n * 5 / 12), { from: a + WORDS, to: a + Math.PI - WORDS, span })));
const words = (points, n, middle) => S.lathe(points, Math.round(n / 12), { from: middle - WORDS, to: middle + WORDS });
// Stick-on weights inside the barrel. They lie flat in the curve, five in a row.
const weights = (r, x, at, long, detail) => around(range(5, i => at + i * long / r * 1.09), r, () => S.box(.0125, .0042, long, { bevel: detail === 'near' ? .0008 : 0 }).map(S.move(x, 0, 0)));

function tide(g, detail, blur) {
  const { h, face: F } = g, c = BLADE, far = detail === 'far', near = detail === 'near' && !blur, n = blur ? 72 : pick(detail, 120, 48, 24), m = blur ? 48 : pick(detail, 60, 36, 24), hub = F - g.sink;
  // Copper rim: rolled edge, a small step, the slanted band with the words, a bead, the deep wall and a flat flange with the bolts.
  const lip = far ? [[h - .012, .2575], [h - .0014, .2592], [h - .0018, .2530]] : [...S.curve([[h - .0135, .2570], [h - .0088, .2592], [h - .0045, .2597], [h - .0014, .2589], [h - .0002, .2570], [h - .0005, .2553]], blur ? 1 : 2).slice(1), [h - .0013, .2545], [h - .0016, .2531], [h - .0036, .2526]];
  const band = [lip.at(-1), [h - .0060, .2446]], shelf = F - .0034;
  const well = far ? [band[1], [F + .004, .2345], [shelf, .2325]] : [band[1], [h - .0056, .2440], [h - .0060, .2431], [h - .0080, .2424], [h - .0125, .2408], [F + .0075, .2366], [F + .0062, .2352], [F + .0010, .2341], [shelf + .0016, .2334], [shelf, .2318]];
  const ring = far ? [[shelf, .2325], [shelf, .2085]] : [[shelf, .2318], [shelf, .2096], [shelf - .0010, .2085]];
  const barrel = [...far ? [[shelf, .2090]] : [[shelf - .001, .2085], [shelf - .0030, .2078], [F - .0200, .2076], [F - .0216, .2096], [F - .0370, .2102]], [F - .0390, .2128], [F - .0570, .2136], ...far ? [] : [[F - .0600, .2168], [F - .0860, .2178]], [F - .0890, .2206], [-h + .040, .2215], [-h + .034, .2192], [-h + .027, .2196], [-h + .018, .2320], [-h + .008, .2440], [-h + .005, .2575], [-h + .013, .2590]];
  const boss = far ? [[hub, .0645], [hub + .014, .0570], [hub + .016, .0480], [hub + .006, .0450], [hub + .004, .0300]]
    : [[hub - .0006, .0652], [hub + .0002, .0638], [hub + .0010, .0626], [hub + .0046, .0606], [hub + .0112, .0584], [hub + .0146, .0572], [hub + .0160, .0556], [hub + .0163, .0530], [hub + .0163, .0500], [hub + .0156, .0488], [hub + .0066, .0472], [hub + .0040, .0456], [hub + .0040, .0300]];
  const parts = [
    { name: 'LIP', shape: turned('lip', lip, n), crease: 34 }, { name: 'WELL', shape: turned('well', well, n), crease: 34 }, { name: 'BARREL', shape: turned('barrel', barrel, m), crease: 34, dim: .55 },
    { name: 'FLOOR', shape: far || blur ? turned('floor', band, n) : gaps('floor', band, n), crease: 30 }, { name: 'RING', shape: S.lathe(ring, n), crease: 34, uv: faceUV }, { name: 'HUB', shape: S.lathe(boss, m), crease: 34, uv: faceUV }];
  // Lock nut: six flats with a groove in each. A steel pin lies in two of the grooves, so the nut cannot turn, and hangs on a wire ring.
  const foot = hub + .0036, high = hub + .0262, flat = .0338, edge = near ? 1e-3 : .02, six = [-30, -27, -23, -18, -12, -6.2 - edge, -6.2, 0, 6.2, 6.2 + edge, 12, 18, 23, 27], turn = range(blur || far ? 24 : 6 * six.length, i => c.phase + (blur || far ? i * TAU / 24 : ((i / six.length | 0) * 60 + six[i % six.length]) * S.RAD));
  const spot = a => { const t = (a - c.phase) / (TAU / 6); return Math.abs(t - Math.round(t)) * TAU / 6; }, hex = a => flat / Math.cos(spot(a)), dent = !blur && !far, low = (a, x) => dent && spot(a) < 6.21 * S.RAD ? Math.min(x, high - .0064) : x;
  const nut = S.loft([loop(turn, foot, blur ? .0362 : hex), loop(turn, a => low(a, high - .0010 - Math.max(0, hex(a) - .0350) * .5), a => blur ? .0362 : hex(a)), loop(turn, a => low(a, high), .0332), loop(turn, a => low(a, high), .0276), loop(turn, a => low(a, high - .0009), .0268), loop(turn, foot + .008, .0266)], { caps: false }).facing(p => [.3, p[1], p[2]]);
  parts.push({ name: 'NUT', shape: nut, crease: 28, uv: plain('copperCut', .046) });
  parts.push({ name: 'SPINDLE', shape: S.lathe([[foot + .008, .0270], [foot + .009, .0244], [high - .0098, .0240], [high - .0084, .0226], [high - .0084, .0098], [high - .0112, .0082], [high - .0150, 0]], pick(detail, 36, 20, 12)), crease: 30, uv: plain('iron', .046) });
  if (blur) return [...parts, { name: 'SPOKE_BLUR', shape: S.lathe(range(7, i => { const r = lerp(c.end - .001, .0650, i / 6); return [F + g.sink * c.dish(r) + c.high(r) * .5 - .0012, r]; }), n), crease: 60, uv: faceUV, alpha: true }];
  const { front, sides } = blades(g, detail);
  parts.push({ name: 'SPOKES', shape: front, crease: 46, uv: faceUV }, { name: 'SPOKE_SIDES', shape: sides, crease: 38, uv: plain('petrol', .262), dim: .7 });
  if (far) return parts;
  parts.push({ name: 'WORDS_TOP', shape: words(band, n, 0), crease: 30, uv: label(0, 0, .2446, .2526), reads: true }, { name: 'WORDS_LOW', shape: words(band, n, Math.PI), crease: 30, uv: label(1, Math.PI, .2446, .2526), reads: true });
  const bolt = () => near ? new Shape().add(S.lathe([[shelf - .0002, .0060], [shelf + .0014, .0060], [shelf + .0018, .0056], [shelf + .0018, .0040]], 12), S.lathe([[shelf + .0016, .0043], [shelf + .0052, .0043], [shelf + .0061, .0036], [shelf + .0061, .0024], [shelf + .0040, .0021], [shelf + .0040, 0]], 6))
    : S.lathe([[shelf, .0054], [shelf + .0040, .0044], [shelf + .0052, 0]], 6);
  parts.push({ name: 'RIM_BOLTS', shape: around(c.bolts.filter(w => Math.abs(w - c.valve) > .02).map(w => w + c.phase), .2212, bolt), crease: 30, uv: plain('steel', .262) });
  const valve = S.lathe([[shelf, .0064], [shelf + .0034, .0062], [shelf + .0036, .0043], [shelf + .0130, .0041], [shelf + .0134, .0049], [shelf + .0235, .0047], [shelf + .0245, .0038], [shelf + .0245, 0]], near ? 12 : 6).map(S.move(0, .2212, 0)).map(S.turn('x', (c.valve + c.phase) / S.RAD));
  const pin = S.lathe([[-.0428, 0], [-.0428, .0036], [-.0418, .0044], [-.0390, .0044], [-.0384, .0022], [.0392, .0022], [.0402, .0015], [.0402, 0]], near ? 10 : 6).map(p => [high - .0036 + p[1], p[0], -p[2]]).map(S.turn('x', c.phase / S.RAD));
  const wire = S.tube(range(near ? 20 : 10, i => { const a = i / (near ? 20 : 10) * TAU; return [high - .0036 - .0028 * Math.sin(a) - .0012, .0408 + .0068 * Math.cos(a), .0068 * Math.sin(a)]; }), .0009, { seg: near ? 6 : 4, closed: true }).map(S.turn('x', c.phase / S.RAD));
  parts.push({ name: 'VALVE', shape: valve, crease: 34, uv: plain('steel', .262) }, { name: 'PIN', shape: pin, crease: 34, uv: plain('steel') }, { name: 'PIN_RING', shape: wire, crease: 60, uv: plain('steel') },
    { name: 'WEIGHTS', shape: weights(.2080, F - .0290, 2.35, .0170, detail), crease: 30, uv: plain('iron', .262) });
  return parts;
}

// Bars on the cover of the hub, in rows as on an equalizer: [row, from, to, finish], in units of 6 mm.
const COVER = { from: .0085, high: .0044, bars: [[-3, -2.6, -.3, 'mint'], [-3, .5, 1.6, 'mint'], [-2, -4.6, 1.2, 'mint'], [-2, 2.0, 3.6, 'pink'], [-1, -5.6, -3.4, 'mint'], [-1, -2.6, 5.0, 'mint'], [0, -6.2, 6.2, 'mint'], [1, -5.2, 2.0, 'mint'], [1, 2.8, 5.4, 'mint'], [2, -3.8, -2.2, 'pink'], [2, -1.4, 4.4, 'mint'], [3, -1.8, 2.4, 'mint']] };
const domed = r => .0092 - .0012 * (r / .05) ** 2; // the cover of the hub stands this far out, above the foot of the arms
function signal(g, detail, blur) {
  const { h, face: F } = g, c = ARM, far = detail === 'far', near = detail === 'near' && !blur, n = blur ? 72 : pick(detail, 120, 48, 24), m = blur ? 48 : pick(detail, 60, 36, 24), hub = F - g.sink;
  // Round lip, a flat ring with the mint line in a groove, the band with the words, then a deep wall down to the arms.
  const lip = far ? [[h - .012, .2445], [h - .0012, .2455], [h - .0003, .2425]] : S.curve([[h - .0132, .2438], [h - .0088, .2460], [h - .0045, .2465], [h - .0014, .2456], [h - .0002, .2438], [h - .0003, .2424]], blur ? 1 : 2).slice(1);
  const ring = far ? [lip.at(-1), [h - .0008, .2374]] : [lip.at(-1), [h - .0005, .2406], [h - .0011, .2402], [h - .0011, .2381], [h - .0004, .2377], [h - .0007, .2366]], band = [ring.at(-1), [h - .0016, .2294]];
  const well = far ? [band[1], [h - .004, .2275], [F - .0010, .2205]] : [band[1], [h - .0022, .2287], [h - .0042, .2279], [lerp(h, F, .5), .2252], [F + .0050, .2234], [F + .0044, .2222], [F + .0012, .2214], [F - .0012, .2204]];
  const barrel = [...far ? [[F - .0040, .2120]] : [[F - .0060, .2110], [F - .0062, .2090], [F - .0200, .2084], [F - .0222, .2060]], [F - .0420, .2050], ...far ? [] : [[F - .0450, .2018]], [F - .0820, .2008], [F - .0880, .2050], [-h + .036, .2062], ...far ? [] : [[-h + .031, .2090]], [-h + .024, .2100], [-h + .015, .2230], [-h + .009, .2300], [-h + .005, .2440], [-h + .013, .2460]];
  const cup = far ? [[hub, .0665], [hub - .003, .0650], [hub - .003, .0620], [hub + .006, .0605], [hub + domed(.057), .0570], [hub + .0092, 0]]
    : [[hub - .0004, .0672], [hub, .0656], [hub - .0010, .0648], [hub - .0040, .0644], [hub - .0040, .0622], [hub + .0030, .0618], [hub + .0052, .0610], [hub + .0066, .0592], [hub + domed(.0572), .0572], ...range(near ? 5 : 3, i => { const r = .0572 * (1 - (i + 1) / (near ? 5 : 3)); return [hub + domed(r), r]; })];
  const parts = [
    { name: 'LIP', shape: turned('lip', lip, n), crease: 36 }, { name: 'RING', shape: S.lathe(ring, n), crease: 34, uv: faceUV }, { name: 'FLOOR', shape: far || blur ? turned('floor', band, n) : gaps('floor', band, n), crease: 30 },
    { name: 'WELL', shape: turned('well', well, n), crease: 34 }, { name: 'BARREL', shape: turned('barrel', barrel, m), crease: 34, dim: .55 }, { name: 'HUB', shape: S.lathe(cup, m), crease: 32, uv: faceUV }];
  if (blur) return [...parts, { name: 'SPOKE_BLUR', shape: S.lathe(range(7, i => { const r = lerp(c.end - .0005, .0670, i / 6); return [F + g.sink * c.dish(r) - .0010, r]; }), n), crease: 60, uv: faceUV, alpha: true }];
  const { front, sides, floor, walls, slots } = arms(g, detail);
  parts.push({ name: 'SPOKES', shape: front, crease: 32, uv: faceUV }, { name: 'SPOKE_SIDES', shape: sides, crease: 38, uv: plain('graphite', .262), dim: .7 });
  if (far) return parts;
  parts.push({ name: 'PANELS', shape: floor, crease: 40, uv: faceUV, dim: .9 }, { name: 'PANEL_EDGES', shape: walls, crease: 30, uv: faceUV, dim: .85 }, { name: 'SLOTS', shape: slots, crease: 40, uv: plain('black', .262), dim: .6 },
    { name: 'WORDS_TOP', shape: words(band, n, 0), crease: 30, uv: label(0, 0, .2294, .2366), reads: true }, { name: 'WORDS_LOW', shape: words(band, n, Math.PI), crease: 30, uv: label(1, Math.PI, .2294, .2366), reads: true });
  const bar = (row, a, b) => { const y = -row * COVER.from, z0 = a * .006, z1 = b * .006, x = hub + domed(Math.hypot(y, (z0 + z1) / 2)); return S.plate(S.roundRect(z1 - z0, COVER.high, .0008, near ? 2 : 1), .0030, { bevel: near ? .0004 : 0, place: p => [x - .0008 + p[2], y + p[1], p[0] + (z0 + z1) / 2] }); };
  for (const [name, tone] of [['COVER_BARS', 'mint'], ['COVER_BARS_PINK', 'pink']]) parts.push({ name, shape: new Shape().add(...COVER.bars.filter(b => b[3] === tone).map(([row, a, b]) => bar(row, a, b))), crease: 30, uv: plain(tone) });
  const screw = () => S.lathe([[hub + .0074, .0033], [hub + .0098, .0031], [hub + .0104, .0025], [hub + .0104, .0015], [hub + .0088, .0013], [hub + .0088, 0]], near ? 12 : 6);
  parts.push({ name: 'COVER_SCREWS', shape: around(range(6, i => (i + .5) * TAU / 6), .0528, screw), crease: 30, uv: plain('steel') });
  const valve = S.lathe([[0, .0070], [.0040, .0062], [.0075, .0042], [.0200, .0038], [.0205, .0048], [.0300, .0046], [.0310, .0036], [.0310, 0]], near ? 12 : 6).map(S.chain(S.turn('z', -40), S.move(F - .0165, .2080, 0), S.turn('x', 30)));
  parts.push({ name: 'VALVE', shape: valve, crease: 34, uv: plain('black') }, { name: 'WEIGHTS', shape: weights(.2030, F - .0320, 2.30, .0165, detail), crease: 30, uv: plain('iron', .262) });
  return parts;
}
// The fast version keeps rim and hub. In place of the arms it has a see-through disc with the same curve.
const rim = (g, detail, blur = false) => (g.supra ? tide : signal)(g, detail, blur)
  .map(p => ({ ...p, shape: p.shape.map(S.scale(1, g.k, g.k)), uv: p.uv && (q => p.uv([q[0], q[1] / g.k, q[2] / g.k])) }));

// ---- pictures ----------------------------------------------------------------------------------------------------------------
const blank = (w, h) => ({ w, h, px: Buffer.alloc(w * h * 4) });
const byte = v => v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
function put(im, x, y, rgb, a = 255, light = 1) { // light: the colour is made so much brighter or darker
  const k = (y * im.w + x) * 4, p = im.px;
  p[k] = byte(rgb[0] * light); p[k + 1] = byte(rgb[1] * light); p[k + 2] = byte(rgb[2] * light); p[k + 3] = byte(a);
}
function slope(im, x, y, across, down) { // a pixel of the normal picture
  const k = (y * im.w + x) * 4, p = im.px; p[k] = byte(128 - across); p[k + 1] = byte(128 - down); p[k + 2] = 0; p[k + 3] = 255;
}
const grain = (x, y) => {
  let h = Math.imul(x + 19, 374761393) ^ Math.imul(y + 71, 668265263);
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return ((h ^ h >>> 16) >>> 0) / 4294967295;
};
const cloud = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = smooth(0, 1, x - i), b = smooth(0, 1, y - j); return lerp(lerp(grain(i, j), grain(i + 1, j), a), lerp(grain(i, j + 1), grain(i + 1, j + 1), a), b); };
// Brake dust: streaks that the wheel has thrown outwards. Runs round the axle without a seam.
const ringCloud = (w, y, n) => { const x = (w / TAU + 9) % 1 * n, i = Math.floor(x), j = Math.floor(y), a = smooth(0, 1, x - i), b = smooth(0, 1, y - j), k = (i + 1) % n; return lerp(lerp(grain(i, j), grain(k, j), a), lerp(grain(i, j + 1), grain(k, j + 1), a), b); };
const soil = (r, w) => .45 * ringCloud(w, r * 45, 60) + .35 * ringCloud(w, r * 130 + 40, 190) + .20 * ringCloud(w, r * 420 + 90, 420);
const near = (v, w) => 1 - smooth(w * .5, w, Math.abs(v)); // 1 on a line, 0 at the distance w from it
const blend = (a, b, t) => t <= 0 ? a : [S.mix(a[0], b[0], t), S.mix(a[1], b[1], t), lerp(a[2], b[2], t)];
// Each finish: colour, mirror colour, sharpness of the mirror.
const FINISH = {
  copper: [[82, 36, 19], [218, 130, 88], 216], copperCut: [[98, 46, 26], [190, 112, 78], 172], petrol: [[5, 20, 26], [38, 62, 70], 204], petrolCut: [[26, 58, 66], [128, 166, 173], 220],
  graphite: [[41, 42, 47], [88, 89, 96], 136], graphiteCut: [[66, 67, 72], [164, 165, 173], 186], steel: [[56, 57, 60], [200, 202, 207], 196], iron: [[32, 32, 34], [92, 92, 95], 110],
  barrel: [[22, 25, 28], [66, 71, 76], 124], dark: [[6, 6, 7], [12, 12, 13], 30], black: [[13, 13, 15], [42, 42, 47], 104], dust: [[50, 45, 41], [24, 22, 21], 50],
  mint: [STATIC.mint, [66, 84, 78], 165], pink: [STATIC.pink, [84, 70, 76], 165], bone: [TIDE.bone, [58, 56, 50], 150]
};
const turnedLine = r => grain(Math.floor(r * 2500), 5) * .6 + grain(Math.floor(r * 900), 9) * .4 - .5; // fine marks of the lathe, by radius

// Distance to the edge of the metal for one section of a wheel: above 0 on the arms, below 0 in a window.
function edges(c) {
  const N = 240, r0 = .058, r1 = .214, map = new Float32Array(N * N), lines = [];
  for (const k of [-1, 0, 1]) for (const q of c.windows) for (const side of [1, -1]) {
    const row = half(q, side, 7, 16, 4).map(({ p }) => { const [C, D] = cart(1, k * c.step); return [p[0] * C - p[1] * D, p[0] * D + p[1] * C]; });
    row.slice(1).forEach((p, i) => { const [x, y] = row[i], X = p[0] - x, Y = p[1] - y, l = X * X + Y * Y; if (l > 1e-12) lines.push([x, y, X, Y, l]); });
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const r = lerp(r0, r1, i / (N - 1)), w = j / N * c.step, [a, b] = cart(r, w); let best = 1;
    for (const [x, y, X, Y, l] of lines) { const t = clamp(((a - x) * X + (b - y) * Y) / l, 0, 1), e = a - x - t * X, f = b - y - t * Y, d = e * e + f * f; if (d < best) best = d; }
    const open = c.windows.some(q => { const m = opening(q, r); if (m <= 0) return false; const e = w - q.mid(r); return Math.abs(e - c.step * Math.round(e / c.step)) * r < m; });
    map[i * N + j] = (open ? -1 : 1) * Math.sqrt(best);
  }
  return (r, w) => {
    const x = clamp((r - r0) / (r1 - r0), 0, .9999) * (N - 1), t = w / c.step, y = (t - Math.floor(t)) * N, i = x | 0, j = Math.min(N - 1, y | 0), k = (j + 1) % N, a = x - i, b = y - j;
    return lerp(lerp(map[i * N + j], map[i * N + k], b), lerp(map[(i + 1) * N + j], map[(i + 1) * N + k], b), a);
  };
}
// The face at a point: finish, shade in the corners and a height for the normal picture. metal: 0 in a window. The finish goes on a little past
// every edge. Lines and corner shade are painted too, because the far wheel has only this picture to show them.
function tideFace(r, w, d, px, py) {
  const c = BLADE, line = turnedLine(r), dirt = smooth(.15, .95, soil(r, w)); let f = FINISH.petrol, shade = 1, high = 0;
  if (r > .2116) { // copper flange with its bolts, in the shadow of the wall
    f = blend(FINISH.copperCut, FINISH.dust, .22 * dirt); shade = (1 + .16 * line) * lerp(.62, 1, smooth(.2325, .2290, r)) * lerp(.55, 1, smooth(.2116, .2150, r));
    const at = (w / (TAU / 35) - .5), q = (at - Math.round(at)) * TAU / 35 * .2212, e = Math.hypot(q, r - .2212);
    // Scale marks for setting the wheel together, every seventh one is longer.
    const tick = w / TAU * 245, off = Math.abs(tick - Math.round(tick)) * TAU / 245 * r, long = ((Math.round(tick) % 7) + 7) % 7 ? .2292 : .2278, mark = smooth(.00045, .0002, off) * smooth(long - .0002, long + .0002, r) * smooth(.2309, .2305, r);
    const head = smooth(.0050, .0044, e); // the far wheel has its bolts only in this picture
    return { f: blend(blend(f, FINISH.petrol, .8 * mark), FINISH.steel, head), shade: shade * lerp(lerp(.35, 1, smooth(.0052, .0080, e)), .9, head), high: .08 * line - .6 * mark, metal: 1 };
  }
  if (r < c.hub) {
    // Boss: painted slope, a turned bright ring round the nut and the dark seat.
    const top = smooth(.0562, .0556, r) * smooth(.0486, .0490, r); f = blend(f, FINISH.petrolCut, .55 * top);
    shade = (1 + (.05 + .16 * top) * line) * lerp(1, .55, near(r - .0634, .0016)); if (r < .0488) shade *= lerp(.30, .62, smooth(.0440, .0488, r));
    const at = w / (TAU / 10), q = (at - Math.round(at)) * TAU / 10 * .0522, hole = Math.hypot(q, r - .0522); // ten marks of a drill
    f = blend(f, FINISH.dark, smooth(.0016, .0012, hole)); shade *= 1 + .25 * near(hole - .0021, .0007); high = -smooth(.0017, .0012, hole);
    return { f: blend(f, FINISH.dust, .30 * dirt * smooth(.0555, .0600, r)), shade, high, metal: 1 };
  }
  const e = w - c.sweep(r), q = e - c.step * Math.round(e / c.step), v = q - Math.sign(q || 1) * c.apart(r), u = .5 + v * r / c.wide(r) / 2, t = c.crest(r), on = smooth(.094, .120, r) * smooth(.2040, .1860, r), wide = 2 * c.wide(r);
  shade = 1 + .05 * (cloud(px / 70, py / 70) - .5) + .03 * line;
  shade *= lerp(1, u < t ? .72 : lerp(1.12, .92, clamp((u - t) / (1 - t), 0, 1)), on * smooth(0, .0015, d));
  // The crest is cut bright, and every edge of the paint catches a little light.
  f = blend(f, FINISH.copperCut, near((u - t) * wide, .0013) * on);
  f = blend(f, FINISH.petrolCut, .75 * near(d - .0006, .0012) * (r < .2060 ? 1 : 0)); shade *= lerp(1, .70, near(r - .2108, .0012));
  // Brake dust settles near the hub and in the corners of the windows.
  f = blend(f, FINISH.dust, dirt * (.50 * smooth(.135, .078, r) + .30 * smooth(.007, .001, Math.abs(d)) * smooth(.180, .204, r) + .10));
  // Three small waves at the root of each pair show which way the wheel rolls.
  if (r < .0960 && Math.abs(q) < .22) {
    const i = Math.floor((r - .0710) / .0070), v0 = r - .0710 - i * .0070, x = -q * r, long = .0062 - .0012 * i, t0 = (x + long) / (2 * long), body = t0 > 0 && t0 < 1 ? .0040 * (t0 < .8 ? (t0 / .8) ** 1.5 : (1 - t0) / .2) : 0;
    if (i >= 0 && i < 3) f = blend(f, FINISH.bone, .85 * smooth(0, .0004, body - v0) * smooth(-.0002, .0003, v0));
  }
  return { f, shade, high, metal: d > 0 ? 1 : 0 }; // paint has no marks of the lathe in the normal picture, they would sparkle
}
function signalFace(r, w, d, px, py) {
  const c = ARM, line = turnedLine(r), dirt = smooth(.15, .95, soil(r, w)); let f = FINISH.graphite, shade = 1 + .10 * line, high = .06 * line;
  if (r > .2220) { // flat ring at the edge with the mint line in its groove
    const mint = smooth(.2380, .2382, r) * smooth(.2403, .2401, r);
    f = blend(f, FINISH.graphiteCut, .55 * near(r - .2424, .0010) + .55 * near(r - .2372, .0010)); shade *= 1 - .45 * Math.max(near(r - .2404, .0005), near(r - .2379, .0005));
    return { f: blend(f, FINISH.mint, mint), shade: lerp(shade, 1 + .06 * line, mint), high, metal: 1 };
  }
  if (r < .0660) {
    f = r < .0574 ? FINISH.black : blend(FINISH.graphite, FINISH.graphiteCut, .7 * smooth(.0626, .0622, r)); if (r > .0622) shade = lerp(1, lerp(.30, .80, smooth(.0644, .0656, r)), smooth(.0622, .0627, r)); else if (r > .0580) shade = 1; // the steep side of the cover shows only a few lines of the picture
    if (r < .0574) shade *= 1 + .5 * near(r - .0452, .0006) - .4 * near(r - .0460, .0006);
    if (r < .0420) { // the bars once more in the picture, for the far wheel
      const [y, z] = cart(r, w + c.phase), hit = COVER.bars.find(([row, a, b]) => Math.abs(y + row * COVER.from) < COVER.high / 2 && z > a * .006 && z < b * .006); if (hit) { f = FINISH[hit[3]]; shade = 1; }
    }
    return { f, shade, high, metal: 1 };
  }
  const q = w - c.step * Math.round(w / c.step), [a, b] = cart(r, Math.abs(q)), p = c.half(r) - .0014 - c.rim, [a0, a1] = [c.along(c.rows[0]), c.along(c.rows.at(-1))];
  const inside = Math.min(p - b, a - a0, a1 - a, (p - .0050 - b + a - a0) * .7071, (p - .0050 - b + a1 - a) * .7071);
  shade *= 1 + .05 * (cloud(px / 60, py / 60) - .5); let metal = d > 0 ? 1 : 0;
  if (inside > 0) {
    // The black floor of the panel. The slots are dark here too, because the far wheel has no holes.
    f = FINISH.black; shade = (1 + .10 * (grain(px, py) - .5)) * lerp(.62, 1, smooth(.0005, .0035, inside)); high = .12 * grain(px, py);
    const slot = Math.max(...c.fields.map(([m, long]) => { const x = Math.max(Math.abs(a - m) - c.slotHigh + .0022, 0), y = Math.max(b - long + .0022, 0); return .0022 - Math.hypot(x, y); }));
    f = blend(f, FINISH.mint, near(slot + .0004, .0011)); if (slot > 0) { f = FINISH.dark; shade = 1; metal = 0; }
  } else f = blend(f, FINISH.graphiteCut, .85 * near(inside + .0004, .0012));
  f = blend(f, FINISH.graphiteCut, .85 * near(d - .0007, .0015) * (r < .2080 ? 1 : 0)); shade *= lerp(1, .60, near(r - .2200, .0022));
  // Two cut lines run from the panel to the hub and bend away at 45 degrees, like the tracks on a circuit board.
  if (a < .1000 && inside <= 0) {
    const lane = Math.min(...[.0035, .0085].map((m, i) => { const turn = .0900 - .0045 * i, x = b - m - Math.max(0, turn - a); return Math.max(Math.abs(x) * (a < turn ? .7071 : 1), a - .0985 + .0002, .0725 - a); })), dot = Math.min(...[.0035, .0085].map((m, i) => { const e = .0740 + .0010 * i, turn = .0900 - .0045 * i; return Math.hypot(a - e, b - m - turn + e); }));
    const on = Math.max(smooth(.00055, .0003, lane), smooth(.0015, .0012, dot)); f = blend(f, FINISH.black, on); f = blend(f, FINISH.mint, .9 * smooth(.0008, .0005, dot)); high -= .7 * on;
  }
  f = blend(f, FINISH.dust, dirt * (.30 * smooth(.120, .072, r) + .25 * smooth(.008, .001, Math.abs(d)) * smooth(.185, .205, r) + .08));
  return { f, shade, high, metal };
}

// Colours of the bands that run round the rim. t: 0 at the outer side, 1 further in.
function bandLook(supra, name, t, x, y) {
  const mark = .5 * grain(3, Math.floor(y * 1.0)) + .5 * grain(8, Math.floor(y / 3)) - .5, dirt = cloud(x / 40, y / 9) * .5 + cloud(x / 11, y / 5) * .5;
  if (name === 'lip') return [supra ? FINISH.copper : blend(FINISH.graphite, FINISH.graphiteCut, .35), 1 + (supra ? .05 : .10) * mark];
  if (name === 'floor') return [supra ? FINISH.copperCut : FINISH.graphite, 1 + .16 * mark];
  if (name === 'well') return [blend(supra ? blend(FINISH.copper, FINISH.copperCut, .4) : FINISH.graphite, FINISH.dust, (supra ? .16 : .24) * t * smooth(.3, .9, dirt)), (1 + .10 * mark) * (supra ? lerp(1, .72, t) : lerp(1, .60, t))];
  return [blend(FINISH.barrel, FINISH.dust, .38 * smooth(.35, .9, dirt) * (1 - .5 * t)), 1 + .20 * mark];
}
function wheelSheet(supra) {
  const maps = Object.fromEntries(['diff', 'spec', 'nmp', 'blurDiff', 'blurSpec'].map(k => [k, blank(SIZE, SIZE)])), N = 1536, M = FACE.r / FACE.px, c = supra ? BLADE : ARM, look = supra ? tideFace : signalFace;
  const edge = edges(c), height = new Float32Array(N * N), at = (r, w, px, py) => look(r, w, r > c.hub && r < .2130 ? edge(r, w) : 1, px, py);
  // What each circle shows on average while the wheel spins, and how much of it is metal.
  const spin = range(780, i => {
    const r = (i + .5) * M, d = [0, 0, 0], s = [0, 0, 0], n = 90; let g = 0, metal = 0;
    for (let k = 0; k < n; k++) { const q = at(r, k / n * (r < c.hub ? TAU : c.step), k * 7, i); if (!q.metal) continue; metal++; for (let j = 0; j < 3; j++) { d[j] += q.f[0][j] * q.shade; s[j] += q.f[1][j] * q.shade; } g += q.f[2]; }
    return metal ? { d: d.map(v => v / metal), s: s.map(v => v / metal), g: g / metal, share: metal / n } : { d: FINISH.barrel[0], s: FINISH.barrel[1], g: 150, share: 0 };
  });
  const lean = supra ? c.sweep : () => 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = (FACE.mid - y - .5) * M, b = (x + .5 - FACE.mid) * M, r = Math.hypot(a, b), w = Math.atan2(b, a) - c.phase, { f, shade, high } = at(r, w, x, y); height[y * N + x] = high;
    put(maps.diff, x, y, f[0], 255, shade); put(maps.spec, x, y, f[1], f[2], shade);
    // At speed: solid where the circle is all metal, else as dense as the arms are, with faint fans that keep their curl.
    const m = spin[Math.min(779, r / M | 0)], fan = (.5 + .5 * Math.cos((w - lean(r)) / c.step * TAU)) ** 2, cover = m.share > .97 ? 1 : clamp(.10 + .92 * m.share + .16 * (fan - .3), 0, 1), lit = .92 + .10 * fan;
    put(maps.blurDiff, x, y, m.d, 255 * cover, lit); put(maps.blurSpec, x, y, m.s, Math.min(150, m.g), .8);
  }
  const all = (x, y, [d, s, g], k) => { put(maps.diff, x, y, d, 255, k); put(maps.spec, x, y, s, g, k); put(maps.blurDiff, x, y, d, 255, k); put(maps.blurSpec, x, y, s, g, k); slope(maps.nmp, x, y, 0, 0); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (!x || !y || x === N - 1 || y === N - 1) { slope(maps.nmp, x, y, 0, 0); continue; }
    const k = y * N + x; slope(maps.nmp, x, y, 50 * (height[k + 1] - height[k - 1]), 50 * (height[k + N] - height[k - N]));
  }
  for (let y = 0; y < N; y++) for (let x = N; x < SIZE; x++) { // plain squares: brushed one way, a few marks of use
    const name = SQUARES[(x - N >> 8) + 2 * (y >> 8)], paint = /mint|pink|bone|petrol|black|dark/.test(name);
    all(x, y, FINISH[name], 1 + (paint ? .05 : .16) * (.6 * grain(7, y) + .4 * grain(x >> 3, y) - .5) + .06 * (cloud(x / 30, y / 30) - .5));
  }
  for (let y = N; y < N + 256; y++) for (let x = 0; x < SIZE; x++) { const t = clamp(((y & 63) - 3) / 58, 0, 1), [f, k] = bandLook(supra, BANDS[y - N >> 6], t, x, y); all(x, y, f, k); }
  // The words are cut into the rim and filled with paint. A row of blades or bars closes each line.
  const lines = supra ? ['TIDEBREAKER', 'SEVEN SWINGS'] : ['STATIC', 'DRIFT YARD'], ink = supra ? FINISH.petrol : FINISH.mint, slant = supra ? .22 : 0;
  for (let y = 0; y < 256; y++) for (let x = 0; x < SIZE; x++) {
    const t = (y & 127) / 127, [f, k] = bandLook(supra, 'floor', t, x, N + 192 + 3 + Math.round(t * 58)), u = x - SIZE / 2, v = 64 - (y & 127), l = lines[y >> 7], long = l.length * 38 + 34, s = Math.abs(u) - long;
    let on = lettering(l, (u - v * slant) / 72, v / 72, 1.02, 1.05);
    if (s > 0 && s < 330) { const p = supra ? s - Math.sign(u) * v * slant * 2.2 : s, i = Math.floor(p / 30), q = p - i * 30; on = Math.max(on, i < 0 || i > 9 ? 0 : supra ? smooth(9, 7, Math.abs(q - 12)) * smooth(30 - 2.4 * i, 28 - 2.4 * i, Math.abs(v)) : smooth(11, 9, Math.abs(q - 14)) * smooth(7, 5, Math.abs((v + 60) % 20 - 10)) * (Math.abs(v) < 8 + 22 * grain(i, 40 + (y >> 7)) ? 1 : 0)); }
    all(x, N + 256 + y, blend(f, ink, on), k); put(maps.blurDiff, x, N + 256 + y, f[0]); put(maps.blurSpec, x, N + 256 + y, f[1], f[2]);
  }
  return maps;
}

// Letters as strokes on a grid four wide and six high.
const STROKES = {
  A: ['0,0 0,4 2,6 4,4 4,0', '0,2.4 4,2.4'], B: ['0,0 0,6 3,6 4,5 3,3 0,3', '3,3 4,1.5 3,0 0,0'], C: ['4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1'], D: ['0,0 0,6 2.6,6 4,4.6 4,1.4 2.6,0 0,0'], E: ['4,0 0,0 0,6 4,6', '0,3 3.2,3'], F: ['0,0 0,6 4,6', '0,3 3,3'],
  G: ['4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1 4,2.8 2.2,2.8'], I: ['2,0 2,6'], K: ['0,0 0,6', '4,6 .4,2.6', '1.6,3.7 4,0'], L: ['0,6 0,0 4,0'], N: ['0,0 0,6 4,0 4,6'], R: ['0,0 0,6 3,6 4,5 4,4 3,3 0,3', '2,3 4,0'], S: ['0,.8 1,0 3,0 4,1 4,2 3,3 1,3 0,4 0,5 1,6 3,6 4,5.2'],
  T: ['0,6 4,6', '2,6 2,0'], V: ['0,6 2,0 4,6'], W: ['0,6 .8,0 2,4 3.2,0 4,6'], Y: ['0,6 2,3.2 4,6', '2,3.2 2,0'], '/': ['.6,0 3.4,6'],
  0: ['1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0'], 1: ['1,5 2,6 2,0'], 2: ['0,5 1,6 3,6 4,5 4,4 0,0 4,0'], 3: ['0,6 4,6 2,3.5 4,2 4,1 3,0 1,0 0,1'], 4: ['3,0 3,6 0,2 4,2'], 5: ['4,6 0,6 0,3.4 3,3.4 4,2.4 4,1 3,0 0,0'],
  8: ['1,3 0,4 0,5 1,6 3,6 4,5 4,4 3,3 1,3 0,2 0,1 1,0 3,0 4,1 4,2 3,3'], 9: ['4,3 1,3 0,4 0,5 1,6 3,6 4,5 4,1 3,0 1,0']
};
const LINES = Object.fromEntries(Object.entries(STROKES).map(([k, list]) => [k, list.flatMap(t => { const p = t.split(' ').map(q => q.split(',').map(Number)); return p.slice(1).map((q, i) => [...p[i], ...q]); })]));
// How much ink of a word lies at (u, v). The word stands in the middle, its letters are 1 high. thick: half of a stroke in sixths, pace: from letter to letter.
function lettering(word, u, v, pace, thick) {
  const y = v * 6 + 3; if (y < -1.2 || y > 7.2) return 0;
  const x = u / pace + word.length / 2, i = Math.floor(x); if (i < 0 || i >= word.length) return 0;
  const a = (x - i - .5) * pace * 6 + 2; let best = 9;
  for (const [p, q, r, s] of LINES[word[i]] || []) { const c = r - p, d = s - q, t = clamp(((a - p) * c + (y - q) * d) / (c * c + d * d), 0, 1); best = Math.min(best, Math.max(Math.abs(a - p - t * c), Math.abs(y - q - t * d), Math.hypot(a - p - t * c, y - q - t * d) * .86)); }
  return 1 - smooth(thick * .55 - .16, thick * .55 + .16, best);
}
// The wall is a circle in the picture: the rim edge at .375, the shoulder at .49 of its width. The game lays it on by itself, the words read the
// right way round on both sides of the car. Raised: rings, words and ribs. Cut: the grooves of the tread, which reach over the shoulder.
function tyreSheet(supra) {
  const N = 2048, diff = blank(N, N), spec = blank(N, N), nmp = blank(N, N), height = new Float32Array(N * N), tone = new Float32Array(N * N), wear = new Float32Array(N * N), cut = new Float32Array(N * N);
  // [word, middle, radius of its middle line, height, slant, painted]
  const words = supra ? [['TIDE', -Math.PI / 2, .4270, .0265, .22, 1], ['TIDE', Math.PI / 2, .4270, .0265, .22, 1], ['245/35 R19', 0, .4265, .0125, 0, 0], ['EBB TIDE', Math.PI, .4265, .0125, .22, 0]]
    : [['SIGNAL', -Math.PI / 2, .4270, .0240, 0, 1], ['SIGNAL', Math.PI / 2, .4270, .0240, 0, 1], ['225/40 R18', 0, .4265, .0125, 0, 0], ['DRIFT YARD', Math.PI, .4265, .0125, 0, 0]];
  const paint = (supra ? TIDE.bone : STATIC.mint).map(q => q * .80), line = (r, q, w) => 1 - smooth(w * .6, w, Math.abs(r - q));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = x + .5 - N / 2, dy = y + .5 - N / 2, r = Math.hypot(dx, dy) / N; if (r < .37 || r > .495) continue;
    const w = Math.atan2(dy, dx), turn = w / TAU + .5, k = y * N + x; let letters = 0, inkOn = 0, room = 1;
    for (const [word, middle, foot, tall, slant, painted] of words) {
      const a = (w - middle + Math.PI * 3) % TAU - Math.PI, v = (r - foot) / tall, u = a * foot / tall - v * slant, long = word.length * .53 + .5; room = Math.min(room, smooth(long, long + .6, Math.abs(u)));
      if (Math.abs(u) > long || Math.abs(v) > .8) continue;
      const e = lettering(word, u, v, painted ? 1.10 : .98, painted ? 1.40 : 1.10); letters = Math.max(letters, e);
      if (painted) inkOn = Math.max(inkOn, lettering(word, u, v, 1.10, .95)); // the paint keeps a small distance from the raised edge
    }
    // Rings beside the rim guard and under the shoulder. Between the words a field of small blades (Tide) or bars (Static).
    let h = Math.max(.5 * line(r, .3985, .0009), .35 * line(r, .4015, .0006), .5 * line(r, .4520, .0010), .3 * line(r, .4555, .0006), letters);
    if (room > .5 && r > .4100 && r < .4440) {
      const t = (r - .4100) / .0340, p = turn * 180 + (supra ? 1.5 * t ** 1.8 : 0), i = Math.floor(p), q = p - i;
      const field = supra ? smooth(0, .12, q) * (1 - q * .8) * smooth(.0, .12, t) * smooth(1, .88, t) : (() => { const b = Math.floor(t * 6), f = t * 6 - b, g = Math.floor(turn * 60 + b * .37), z = turn * 60 + b * .37 - g; return smooth(.15, .25, f) * smooth(.85, .75, f) * smooth(.0, .04, z) * smooth(.35 + .6 * grain(g, b), .31 + .6 * grain(g, b), z); })();
      h = Math.max(h, .5 * field);
    }
    // Grooves of the tread, long and short in turn, leaning over the shoulder.
    const slot = turn * 76, i = Math.floor(slot), s = Math.abs(slot - i - .5 - (r - .470) * (supra ? 14 : 5)) / 76 * TAU * r, open = (1 - smooth(.0010, .0018, s)) * (i % 2 ? smooth(.4625, .4650, r) : smooth(.4700, .4725, r));
    const small = turn * 304, sipe = (1 - smooth(.10, .20, Math.abs(small - Math.floor(small) - .5))) * smooth(.4800, .4815, r) * .5;
    height[k] = h - 1.7 * open - sipe; cut[k] = Math.max(open, sipe); tone[k] = inkOn;
    wear[k] = smooth(.468, .486, r) * (.35 + .65 * cloud(turn * 900, r * 700)) * (1 - open);
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = y * N + x, h = clamp(height[k], 0, 1), o = cut[k], e = wear[k], v = (24 + 3 * (grain(x, y) - .5) + 5 * (cloud(x / 40, y / 40) - .5) + 9 * h + 16 * e) * (1 - .72 * o);
    const p = tone[k] * (.80 + .16 * cloud(x / 7, y / 7)) * (.55 + .45 * smooth(.10, .32, cloud(x / 9 + 40, y / 9))), c = [v * 1.02, v, v * .98]; // the painted words are a little rubbed off
    put(diff, x, y, p > 0 ? S.mix(c, paint, p) : c); const s = (30 + 14 * h - 14 * e) * (1 - .7 * o); put(spec, x, y, [s, s, s], 42 + 14 * h - 20 * e);
    if (x && y && x < N - 1 && y < N - 1) slope(nmp, x, y, 46 * (height[k + 1] - height[k - 1]), 46 * (height[k + N] - height[k - N])); else slope(nmp, x, y, 0, 0);
  }
  return { diff, spec, nmp };
}
const textures = supra => ({ wheel: wheelSheet(supra), tyre: tyreSheet(supra) });

// ---- tyres ---------------------------------------------------------------------------------------------------------------------
function tyre(g, w, detail) {
  const R = w.radius, h = g.h, E = g.flange, H = R - E, n = pick(detail, 96, 48, 26);
  // From the last row of the tread round the shoulder, over a slight belly to the guard that stands out beside the rim, then in to the bead.
  const wall = [[h - .0280, R - .0030], [h - .0215, R - .0050], [h - .0152, R - .0090], [h - .0100, R - .0148], [h - .0062, R - .0222], [h - .0034, R - H * .46], [h - .0012, R - H * .58], [h - .0003, E + H * .335],
    [h - .0004, E + H * .275], [h - .0002, E + H * .250], [h + .0014, E + H * .225], [h + .0016, E + H * .170], [h + .0008, E + H * .120], [h - .0024, E + H * .080], [h - .0072, E + H * .035], [h - .0125, E - .0030]];
  const round = [...S.curve(wall.slice(0, 9), 2), ...wall.slice(9)], outer = pick(detail, round, wall.filter((_, i) => [0, 2, 3, 5, 7, 9, 11, 13, 15].includes(i)), wall.filter((_, i) => [0, 3, 6, 11, 15].includes(i)));
  const inner = pick(detail, wall.filter((_, i) => i % 2 === 0 || i > 14), [wall[0], wall[2], wall[4], wall[8], wall.at(-1)], [wall[0], wall[4], wall.at(-1)]);
  // Four straight grooves with broken edges. The crown is a little rounded.
  const crown = x => R - .0017 * (x / (h - .028)) ** 2, run = [[0, R]];
  if (detail !== 'far') for (const x of w.width > .26 ? [.020, .058] : [.016, .047]) {
    const near = detail === 'near' ? [[x - .0056, 0], [x - .0046, .0008], [x - .0036, .0062], [x + .0036, .0062], [x + .0046, .0008], [x + .0056, 0]] : [[x - .0050, 0], [x - .0034, .0060], [x + .0034, .0060], [x + .0050, 0]];
    run.push(...near.map(([a, d]) => [a, crown(a) - d]));
  }
  run.push([h - .0360, crown(h - .036)], wall[0]);
  const flip = a => a.map(([x, r]) => [-x, r]).reverse(), low = wall.at(-1)[1], high = wall[0][1], hide = .012;
  const map = lo => p => { const r = Math.hypot(p[1], p[2]) || 1e-6, k = (.375 + .115 * (r - lo) / (high - lo)) / r; return [.5 + (p[0] < 0 ? -1 : 1) * k * p[2], .5 - k * p[1]]; };
  // The game stretches the picture from the smallest to the largest radius of a piece. A hidden sliver at the axle keeps the words off the inner wall.
  const sliver = new Shape().tri([-.02, hide, 0], [-.02, hide + .004, .0005], [-.02, hide + .004, -.0005]).facing([-1, 0, 0]);
  return [{ name: 'TREAD', shape: S.lathe([...flip(run.slice(1)), ...run], n), crease: 40, uv: p => [Math.atan2(p[2], p[1]) / TAU, p[0]], material: 'tread' },
    { name: 'WALL', shape: S.lathe(outer, n), crease: 46, uv: map(low), material: 'tyre', reads: true }, { name: 'WALL_INNER', shape: new Shape().add(S.lathe(flip(inner), n), sliver), crease: 40, uv: map(hide), material: 'tyre', reads: true }];
}

// ---- brakes ----------------------------------------------------------------------------------------------------------------------
// The disc turns with the wheel in this game, and so would a caliper. So there is a vented disc on its bell, and a dark plate behind it.
// Tidebreaker: drilled in curved rows, black bell with copper bolts. Static: short straight slots in rows like bars, graphite bell.
function brake(g, detail) {
  const { supra, rear, k } = g, far = detail === 'far', R = supra ? rear ? .170 : .182 : rear ? .152 : .162, q = .66 * R, x = g.face - (supra ? .078 : .071), t = .0145, n = pick(detail, 60, 48, 20);
  const face = T.picture('discFace', p => [.5 + p[2] / (2 * R), .5 - p[1] / (2 * R)]), out = [], put = (name, shape, crease, uv) => out.push({ name, shape, crease, uv, material: 'metal' });
  const reach = supra ? .2222 : .2075, plate = S.lathe([[x - .030, reach * k], [x - .030, reach * k - .012], [x - .025, reach * k - .017], [x - .025, R * .86], [x - .031, R * .82], [x - .031, R * .60], [x - .026, R * .56], [x - .026, R * .36], [x - .034, R * .33], [x - .034, 0]], pick(detail, 40, 32, 18));
  const shield = new Shape().add(plate, plate.map(S.move(-.003, 0, 0)).flip()), top = g.back - .003;
  if (far) {
    put('DISC', S.lathe([[x - t, q], [x - t, R], [x + t, R], [x + t, q]], n), 30, face); put('BELL', S.lathe([[x + t, q], [top - .004, q * .92], [top, q * .86], [top, 0]], n), 30, T.spot(supra ? 'black' : 'iron')); put('SHIELD', shield, 30, T.spot('black')); return out;
  }
  // The face in fields that repeat round the disc. Each field has its holes, a hole is [radius, place in the field, half long, half wide, lean].
  const fields = supra ? 12 : 15, step = TAU / fields, a0 = q + .004, a1 = R - .0012, skin = x + t, depth = .0060, bend = r => supra ? .55 * step * ((r - a0) / (a1 - a0)) ** 1.4 : 0;
  const lanes = supra ? [.10, .28, .47, .66, .85] : [.20, .50, .80], cuts = lanes.map((f, i) => supra ? [lerp(a0, a1, f), 0, .0026, .0026] : [lerp(a0, a1, f), (i - 1) * .11, .0019, [.0052, .0080, .0062][i]]);
  const disc = new Shape(), holes = new Shape(), rows = [a0, ...lanes.slice(1).map((f, i) => lerp(a0, a1, (f + lanes[i]) / 2)), a1], arc = 5, spotAt = (r, u) => cart(r, u * step + bend(r));
  rows.slice(1).forEach((r1, i) => {
    const r0 = rows[i], line = r => range(arc, j => spotAt(r, j / (arc - 1) - .5)), outline = S.ccw([...line(r0), ...line(r1).reverse()]), [r, u, a, b] = cuts[i], w = u * step + bend(r), C = Math.cos(w), N = Math.sin(w);
    const shape = d => (supra ? S.circle(a + d, 8) : S.roundRect(2 * (a + d), 2 * (b + d), a + d - 1e-5, 2)).map(([y, z]) => [r * C + y * C - z * N, r * N + y * N + z * C]), wide = shape(.0007), tight = shape(0);
    for (const c of holed(outline, wide)) disc.add(new Shape().tri(...c.map(p => [skin, ...p])).facing([1, 0, 0]));
    wide.forEach((p, j) => {
      const o = (j + 1) % wide.length, low = skin - (supra ? depth + .003 : .0026); disc.add(new Shape().quad([skin, ...p], [skin, ...wide[o]], [skin - .0007, ...tight[o]], [skin - .0007, ...tight[j]]).facing([1, 0, 0]));
      holes.add(new Shape().quad([skin - .0007, ...tight[j]], [skin - .0007, ...tight[o]], [low, ...tight[o]], [low, ...tight[j]]).facing(c => [0, r * C - c[1], r * N - c[2]]));
    });
    if (!supra) for (const c of S.triangles(tight)) holes.add(new Shape().tri(...c.map(j => [skin - .0026, ...tight[j]])).facing([1, 0, 0]));
  });
  const whole = s => { const a = new Shape(); for (let i = 0; i < fields; i++) a.add(s.map(S.turn('x', i * 360 / fields))); return a; }, m = fields * (arc - 1);
  // Two plates with air between them. The vanes in the gap lean back.
  const gap = .0056, body = whole(disc).add(S.lathe([[skin, a0], [skin - .0085, a0]], m), S.lathe([[skin - t + gap, R - .030], [skin - t + gap, R - .0008], [skin - t + gap + .0008, R], [skin - .0012, R], [skin, a1]], m), S.lathe([[x - t, q], [x - t, R - .0008], [x - t + .0008, R], [x - gap - .0008, R], [x - gap, R - .0008], [x - gap, R - .030]], m));
  const vane = () => { const w = .0013, l = [R - .0265, R - .0012].map((r, i) => [r, i * .0072]); return new Shape().add(...[-1, 1].map(s => new Shape().quad(...[[x - gap - .0005, l[0], s], [x + gap + .0005, l[0], s], [x + gap + .0005, l[1], s], [x - gap - .0005, l[1], s]].map(([a, [r, z], e]) => [a, r, z + e * w])).facing([0, 0, s])), new Shape().quad([x - gap - .0005, l[1][0], l[1][1] - w], [x + gap + .0005, l[1][0], l[1][1] - w], [x + gap + .0005, l[1][0], l[1][1] + w], [x - gap - .0005, l[1][0], l[1][1] + w]).facing([0, 1, 0])); };
  const vanes = around(range(pick(detail, 48, 36), i => i * TAU / pick(detail, 48, 36)), 0, vane).add(S.lathe([[x - gap - .001, R - .028], [x + gap + .001, R - .028]], m));
  put('DISC', body, 30, face); put('HOLES', whole(holes), 40, T.spot('iron')); put('VANES', vanes, 30, T.spot('iron'));
  // The bell rises to the back of the wheel. Its rim is scalloped between the bolts that carry the disc.
  const nuts = supra ? 12 : 10, fringe = range(nuts * 5, i => i * TAU / nuts / 5), wave = a => q + .0045 + .0040 * Math.cos(a * nuts), bell = new Shape();
  const flange = [loop(fringe, skin - .001, a => wave(a) + .0006), loop(fringe, skin + .0030, a => wave(a) + .0006), loop(fringe, skin + .0038, wave), loop(fringe, skin + .0038, q - .009)]; bell.add(S.loft(flange, { caps: false }).facing(p => [1, p[1], p[2]]));
  bell.add(S.lathe([[skin + .0038, q - .009], [skin + .0060, q - .0115], [top - .0050, q * .87], [top - .0012, q * .84], [top, q * .80], [top, 0]], nuts * 5));
  const bolt = () => S.lathe([[skin + .0036, .0056], [skin + .0052, .0054], [skin + .0052, .0040], [skin + .0092, .0038], [skin + .0100, .0030], [skin + .0084, .0018], [skin + .0084, 0]], 6);
  put('BELL', bell, 34, T.spot(supra ? 'black' : 'iron')); put('BELL_BOLTS', around(range(nuts, i => i * TAU / nuts), q + .0015, bolt), 30, T.spot(supra ? 'copper' : 'steel')); put('SHIELD', shield, 30, T.spot('black'));
  return out;
}

// ---- assembly --------------------------------------------------------------------------------------------------------------------
// Baked shade, as stock wheels carry it: 146 on open faces, darker down in the wheel.
function shade(g, dim, p) {
  const colour = new Uint8Array(p.positions.length / 3 * 4);
  for (let i = 0; i < p.positions.length; i += 3) { const v = byte(146 * dim * lerp(.55, 1, smooth(g.face - g.sink - .030, g.face - g.sink * .5, p.positions[i]))); colour.set([v, v, v, 255], i / 3 * 4); }
  return colour;
}

function wheels(supra) {
  function assemble(stance, slot, list) { // left and right share one shape
    const made = Object.fromEntries(['front', 'rear'].map(k => {
      const g = spec(stance[k], supra, k === 'rear');
      return [k, list(g, stance[k]).map(({ name, shape, crease, uv, material = 'wheel', reads, dim = 1, alpha }) => {
        const p = S.part(name, material, shape, { crease, uv }); if (material === 'wheel') p.streams = { colour: shade(g, dim, p) };
        return { p: alpha ? { ...p, alpha } : p, other: reads ? uv : null };
      })];
    }));
    return CORNERS.flatMap(([id, dir, k]) => made[k].map(({ p, other }) => {
      const s = (typeof slot === 'function' ? slot(p.name) : slot).replace('xx', id), q = { ...p, name: `${s}_${p.name}`, slot: s, parent: `wheel_${id}` };
      if (dir > 0) return q;
      const flip = a => a.map((v, i) => i % 3 ? v : -v), indices = p.indices.slice(), uvs = other ? range(p.positions.length / 3, i => other([p.positions[3 * i], p.positions[3 * i + 1], -p.positions[3 * i + 2]])).flat() : p.uvs; // words read the right way round on the right side too
      for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
      return { ...q, positions: flip(p.positions), normals: flip(p.normals), uvs, indices };
    }));
  }
  const build = ({ stance, detail = 'near' }) => assemble(stance, n => /^(TREAD|WALL)/.test(n) ? 'TIRE_xx' : 'WHEEL_xx', (g, w) => [...rim(g, detail), ...tyre(g, w, detail)]);
  const buildBlur = ({ stance, detail = 'near' }) => assemble(stance, 'WHEEL_xx_BLUR', g => rim(g, detail, true)).map(p => ({ ...p, blur: true }));
  const buildBrakes = ({ stance, detail = 'near' }) => assemble(stance, 'DISC_xx', g => brake(g, detail));
  const tyreSkin = (...args) => require('../f40/parts/wheels').tyreSkin(...args);
  return { build, buildBlur, buildBrakes, tyreSkin, spec };
}
module.exports = { wheels, textures };
