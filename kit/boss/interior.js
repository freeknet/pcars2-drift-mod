// The cabin of the Boss 427, after cabin.jpg and hub.jpg: padded black dashboard with two hoods and brown stitching, six gauges with red rings,
// wooden steering wheel, two bucket seats with harness, cream cage and tunnel, switch box, pistol-grip lever, plain door panels.
// Car space, metres: x left is plus, y up, z backwards. The steering wheel lies flat round its axle, needles and lever round the point they turn about.
// Borders: glass.js draws the cowl, the inside of the pillars with their strips and the roof lining. sides.js draws the skins of doors and
// quarters. This file closes everything between them and below the windows: firewall, kick panels, doors, rear sides, floor, bulkhead.
'use strict';
const S = require('../delorean/textures/shapes');
const { spot, place: drawn } = require('../delorean/textures/sheet');
const M = require('./panel');
const B = require('./body');
const D = require('./decals');
const { TAU, RAD, Shape, range, lerp, mix, clamp, curve, circle, loft, box, tube, lathe, plate, roundRect, inset, turn, move, chain, mirror, sheet, unit, sub, add, mul, dot, cross, len, frame } = S;

// Finishes that more than one piece shares.
const LEATHER = 'dash', SEAT = 'gasket', PANEL = 'black', CREAM = 'cream', THREAD = 'brown';

// ---- tools ---------------------------------------------------------------------------------------------------------------------------
// Faces without any width can appear where a cut meets a corner. They are left out.
const clean = p => { const P = p.positions, v = i => P.slice(3 * i, 3 * i + 3); p.indices = p.indices.filter((_, i, l) => { const [a, b, c] = l.slice(i - i % 3, i - i % 3 + 3).map(v), A = len(cross(sub(b, a), sub(c, a))); return A > 1e-10 && A / Math.max(len(sub(b, a)), len(sub(c, a)), len(sub(c, b))) > 3e-6; }); return p; };
const piece = (name, geometry, finish, extra = {}) => clean(S.part(name, 'interior', geometry, { crease: 40, uv: spot(finish), slot: 'INTERIOR', ...extra }));
const both = shape => [].concat(shape).flatMap(s => [s, s.map(mirror)]);
const pick = (detail, a, b, c) => detail === 'near' ? a : detail === 'mid' ? b : c;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
// A frame on a surface: u runs to the left of somebody who looks at it, v up, w out of it.
const facing = (o, out, up = [0, 1, 0]) => { const W = unit(out), U = unit(cross(up, W)); return frame(o, U, cross(W, U), W); };
// The same for things that are read: u runs to the right.
const reading = place => p => place([-p[0], p[1], p[2]]);
// A profile of [height, radius] spun round w of a frame.
const spin = (profile, seg, place = p => p, options) => lathe(profile, seg, options).map(p => place([p[1], p[2], p[0]]));
const block = (w, h, d, place, bevel = .003, steps = 1) => box(w, h, d, { bevel: Math.min(bevel, w / 3, h / 3, d / 3), steps, place });
const pipe = (points, r, { seg = 8, soft = 0, ...o } = {}) => tube(soft ? curve(points, soft) : points, r, { seg, ...o });
const bare = shape => { const s = new Shape(); s.t = shape.t.map(t => t.map((p, i) => i < 3 ? p.slice(0, 3) : p)); return s; };
const lines = (list, k, step) => { const v = list.map(p => p[k]), a = Math.min(...v), b = Math.max(...v), n = Math.floor((b - a) / step); return range(n, i => a + (b - a) * (i + 1) / (n + 1)); };
// A flat plate with holes, from height low to high of its frame.
function slab(outline, holes, low, high, place = p => p, { step = .04, back = true, edge = 0 } = {}) {
  const o = S.ccw(outline), H = holes.map(S.ccw), s = new Shape(), top = edge ? inset(o, edge) : o, net = (line, w, out) => bare(M.fill(line, lines(line, 0, step), lines(line, 1, step), (u, v) => [u, v, w], { out, holes: H }));
  const wall = (a, wa, b, wb, turned) => a.forEach((p, i) => { const j = (i + 1) % a.length, q = [[...p, wa], [...a[j], wa], [...b[j], wb], [...b[i], wb]]; s.add(turned ? new Shape().quad(...q).flip() : new Shape().quad(...q)); });
  s.add(net(top, high, [0, 0, 1])); if (back) s.add(net(o, low, [0, 0, -1]));
  if (edge) { wall(o, low, o, high - edge, false); wall(o, high - edge, top, high, false); } else wall(o, low, o, high, false);
  for (const h of H) wall(h, low, h, high, true);
  return s.map(place);
}
// Sewing thread: short flat stitches a little above the surface. up gives the way out of the surface.
function stitches(points, up, { pitch = .0092, length = .0058, width = .0013, lift = .0012 } = {}) {
  const s = new Shape(), way = Array.isArray(up[0]) ? i => up[i] : () => up; let gone = 0, next = pitch / 2;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], l = len(sub(b, a)); if (l < 1e-9) continue; const d = unit(sub(b, a));
    for (; next <= gone + l; next += pitch) {
      const t = (next - gone) / l, n = unit(mix(way(i - 1), way(i), t)), side = mul(unit(cross(d, n)), width / 2), half = mul(d, length / 2), o = add(mix(a, b, t), mul(n, lift));
      s.add(new Shape().quad(sub(sub(o, half), side), sub(add(o, half), side), add(add(o, half), side), add(sub(o, half), side)).facing(n));
    }
    gone += l;
  }
  return s;
}
// Screws with a washer. The near ones have a hexagon hole.
function screws(name, detail, head = 'steel', washer = 'iron') {
  const heads = [], washers = [], holes = [];
  return {
    add(place, r = .0040, plain = false) {
      if (detail === 'far') return;
      const near = detail === 'near', z = plain ? 0 : .0016; if (!plain) washers.push(spin([[-.0008, r * 1.8], [z, r * 1.7], [z, near ? r * .8 : 0]], near ? 10 : 6, place));
      if (!near) { heads.push(spin([[z - .0003, r], [z + r * .8, r * .85], [z + r * .8, 0]], 6, place)); return; }
      const ring = (k, w) => circle(k, 12).map(p => place([...p, w])), hex = (k, w) => range(12, i => { const a = i / 12 * TAU, q = k * (i % 2 ? .866 : 1); return place([q * Math.cos(a), q * Math.sin(a), w]); });
      heads.push(loft([ring(r, z - .0004), ring(r * .94, z + r * .84), hex(r * .58, z + r * .92)], { caps: false }));
      holes.push(loft([hex(r * .58, z + r * .92), hex(r * .55, z + r * .35)], { caps: [false, true] }).flip());
    },
    pieces: () => heads.length ? [piece(name + '_SCREWS', heads, head), ...washers.length ? [piece(name + '_WASHERS', washers, washer)] : [], ...holes.length ? [piece(name + '_SOCKETS', holes, 'dark')] : []] : []
  };
}
// Carbon weave: a tube, or a part of its round, laid out in small fields. Two fields light, two dark, and every row one further.
function weave(path, r, { from = 0, to = TAU, cell = .0055, up = [0, 1, 0] }) {
  const run = [0]; for (let i = 1; i < path.length; i++) run.push(run[i - 1] + len(sub(path[i], path[i - 1])));
  const at = d => { let i = 1; while (i < path.length - 1 && run[i] < d) i++; const t = clamp((d - run[i - 1]) / (run[i] - run[i - 1]), 0, 1); return [mix(path[i - 1], path[i], t), unit(sub(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 2)]))]; };
  const n = 2 * Math.round(run.at(-1) / cell / 2), m = Math.max(4, Math.round((to - from) * r / cell)), light = new Shape(), dark = new Shape(), rows = new Map();
  const ring = i => { if (!rows.has(i)) { const [p, d] = at(run.at(-1) * i / n), U = unit(cross(up, d)), V = cross(d, U); rows.set(i, range(m + 1, k => { const a = from + (to - from) * k / m; return [add(p, add(mul(U, r * Math.sin(a)), mul(V, r * Math.cos(a)))), p]; })); } return rows.get(i); };
  for (let k = 0; k < m; k++) for (let i = -(k % 4); i < n; i += 2) {
    const a = Math.max(0, i), b = Math.min(n, i + 2); if (b <= a) continue; const P = ring(a), Q = ring(b);
    (((i + k % 4) / 2) % 2 ? light : dark).add(new Shape().quad(P[k][0], Q[k][0], Q[k + 1][0], P[k + 1][0]).facing(sub(P[k][0], P[k][1])));
  }
  return { light, dark };
}
// Carpet is a small picture that repeats. The sheet holds other pictures next to it, so every triangle is cut along the borders of the tiles.
const CLOTH = .22;
const cut = (poly, k, v, side) => poly.flatMap((p, i) => { const q = poly[(i + 1) % poly.length], a = (p[k] - v) * side, b = (q[k] - v) * side, out = a >= 0 ? [p] : []; if (a > 0 && b < 0 || a < 0 && b > 0) out.push(mix(p, q, a / (a - b))); return out; });
function wool(shape) {
  const out = new Shape();
  for (const [a, b, c] of new Shape().add(shape).t) {
    const n = cross(sub(b, a), sub(c, a)).map(Math.abs), to = n[1] >= n[0] && n[1] >= n[2] ? p => [p[0], p[2]] : n[0] >= n[2] ? p => [p[1], p[2]] : p => [p[0], p[1]];
    let list = [[a, b, c].map(p => [...p, ...to(p).map(v => v / CLOTH)])];
    for (const k of [3, 4]) list = list.flatMap(poly => { const v = poly.map(p => p[k]), lo = Math.floor(Math.min(...v) + 1e-7), hi = Math.ceil(Math.max(...v) - 1e-7); return range(Math.max(1, hi - lo), i => hi - lo < 2 ? poly : cut(cut(poly, k, lo + i, 1), k, lo + i + 1, -1)).filter(p => p.length > 2); });
    for (const poly of list) { const s0 = Math.floor(Math.min(...poly.map(p => p[3])) + 1e-7), t0 = Math.floor(Math.min(...poly.map(p => p[4])) + 1e-7), uv = poly.map(p => drawn('carpet', p[3] - s0, p[4] - t0)), at = poly.map(p => p.slice(0, 3)); for (let i = 1; i < poly.length - 1; i++) out.tri(at[0], at[i], at[i + 1], uv[0], uv[i], uv[i + 1]); }
  }
  return out;
}
const carpet = (name, shape, detail) => piece(name, detail === 'near' ? wool(shape) : shape, 'carpet');

// ---- the dashboard -------------------------------------------------------------------------------------------------------------------
// Two hoods with a low middle between them. A hood is a line round its opening (LIP) and the line where it ends in front: the foot of the
// windscreen, the side of the car, or the middle panel. Point by point: lip x, y, z, end x, y, z.
const DRIVER = [
  [.655, .612, -.352, .752, .612, -.400], [.660, .700, -.350, .755, .700, -.405], [.655, .790, -.348, .756, .800, -.402], [.630, .855, -.346, .745, .881, -.452], [.576, .901, -.344, .664, .885, -.500],
  [.500, .923, -.342, .548, .8885, -.549], [.395, .933, -.341, .400, .890, -.577], [.270, .930, -.342, .270, .8910, -.597], [.190, .914, -.346, .180, .8915, -.605], [.136, .872, -.354, .122, .8800, -.572],
  [.116, .800, -.364, .100, .8150, -.468], [.108, .720, -.374, .094, .7200, -.436], [.104, .642, -.382, .090, .6420, -.424]];
const PASSENGER = [
  [-.082, .642, -.382, -.070, .642, -.424], [-.104, .720, -.376, -.088, .720, -.436], [-.136, .800, -.368, -.112, .815, -.468], [-.190, .862, -.360, -.140, .880, -.572], [-.275, .890, -.354, -.230, .8910, -.601],
  [-.395, .899, -.352, -.400, .890, -.577], [-.500, .896, -.352, -.545, .8885, -.549], [-.578, .878, -.352, -.664, .885, -.500], [-.630, .838, -.352, -.745, .881, -.452], [-.655, .778, -.352, -.756, .800, -.402], [-.660, .700, -.352, -.755, .700, -.405], [-.655, .612, -.354, -.752, .612, -.400]];
const ROLL = .013;
const LEAN = -6;                                                                       // the gauge panel leans its top forward by this
const DIALS = facing([.385, .785, -.446], turn('x', LEAN)([0, 0, 1]));                 // the plane of the gauge panel
const COVE = facing([-.42, .77, -.490], turn('x', LEAN)([0, 0, 1]));                   // the panel in front of the passenger
const inPlane = place => { const o = place([0, 0, 0]), W = sub(place([0, 0, 1]), o), U = sub(place([1, 0, 0]), o), V = sub(place([0, 1, 0]), o); return { hit: (p, d) => add(p, mul(d, dot(sub(o, p), W) / dot(d, W))), flat: p => [dot(sub(p, o), U), dot(sub(p, o), V)] }; };

// The skin of one hood: from its end over the top to the lip, round the roll and back inside to the panel behind the opening.
function hood(table, plane, middle, detail) {
  const n = pick(detail, 5, 3, 1), P = curve(table, n), near = detail === 'near', half = pick(detail, 8, 4, 2), over = pick(detail, 8, 4, 2), { hit, flat } = inPlane(plane);
  const lips = P.map(p => p.slice(0, 3)), info = P.map((p, i) => {
    const L = p.slice(0, 3), F = p.slice(3), t = unit(sub(lips[Math.min(P.length - 1, i + 1)], lips[Math.max(0, i - 1)])), d = unit(sub(L, F)); let N = unit(cross(t, d)); if (dot(N, sub(L, middle)) < 0) N = mul(N, -1);
    return { L, F, N, d };
  });
  const rows = [], bulge = .012;
  for (let k = 0; k <= over; k++) rows.push(info.map(({ L, F, N }) => { const t = k / over, a = add(L, mul(N, ROLL)); return add(mix(F, a, t), mul(N, bulge * 4 * t * (1 - t) * (1 - .5 * t))); }));
  for (let k = 1; k <= half; k++) rows.push(info.map(({ L, N, d }) => { const a = Math.PI * k / half; return add(L, add(mul(N, ROLL * Math.cos(a)), mul(d, ROLL * Math.sin(a)))); }));
  const inner = info.map(({ L, N }) => hit(sub(L, mul(N, ROLL)), [0, 0, -1])); rows.push(inner);
  const skin = sheet(rows, { out: [0, 1, .2] });
  // Two seams along the roll, and one more where the top is sewn to it.
  const seam = (a, lift = 0) => info.map(({ L, N, d }) => add(L, add(mul(N, (ROLL + lift) * Math.cos(a)), mul(d, (ROLL + lift) * Math.sin(a))))), way = a => info.map(({ N, d }) => add(mul(N, Math.cos(a)), mul(d, Math.sin(a))));
  const back = f => ({ line: info.map(({ L, F, N }) => { const t = 1 - f, a = add(L, mul(N, ROLL)); return add(mix(F, a, t), mul(N, bulge * 4 * t * (1 - t) * (1 - .5 * t))); }), up: info.map(i => i.N) });
  return { skin, inner, info, seam, way, back, outline: inner.map(flat), near };
}
// The six gauges: place on the panel, radius, and what stands on them. Scales as the donor's needles move, see NOTES.md.
const BIG = .0635, SMALL = .0335;
const GAUGES = [
  { u: .0580, v: .010, R: BIG, zero: -135, sweep: 234 / 140, from: 0, to: 160, main: 20, fine: 10, title: 'MPH', slot: 'NEEDLE_SPEED' },
  { u: -.0750, v: .010, R: BIG, zero: -143.5, sweep: 41, from: 0, to: 7, main: 1, fine: .5, title: 'RPM', red: 6.5, slot: 'NEEDLE_TACH' },
  { u: .1565, v: .042, R: SMALL, zero: -155, sweep: -50, title: 'FUEL', ends: ['E', 'F'], slot: 'NEEDLE_FUEL' },
  { u: .1565, v: -.032, R: SMALL, zero: -157.5, sweep: -45, title: 'OIL', ends: ['0', '65'], slot: 'NEEDLE_OILP' },
  { u: -.1735, v: .042, R: SMALL, zero: -157.5, sweep: -45, title: 'OIL', sub: 'TEMP', ends: ['85', '250'], slot: 'NEEDLE_OILT' },
  { u: -.1735, v: -.032, R: SMALL, zero: -157.5, sweep: -45, title: 'WATER', ends: ['C', 'H'], still: .45 }];

function dashboard(detail) {
  const near = detail === 'near', far = detail === 'far', out = [], put = (...a) => out.push(piece(...a));
  const left = hood(DRIVER, DIALS, [.40, .76, -.36], detail), right = hood(PASSENGER, COVE, [-.42, .74, -.36], detail);
  put('DASH_PAD', [left.skin, right.skin], LEATHER, { crease: 60 });

  // ---- the middle: one panel that comes up from below and lies back towards the windscreen ----
  const mid = curve([[.610, -.418], [.642, -.424], [.720, -.436], [.770, -.448], [.815, -.468], [.852, -.505], [.878, -.560], [.8915, -.608]], pick(detail, 4, 2, 1)), across = pick(detail, 13, 5, 2);
  const side = (list, y) => { let i = 1; while (i < list.length - 1 && list[i][0] < y) i++; const [a, p] = list[i - 1], [b, q] = list[i]; return lerp(p, q, clamp((y - a) / (b - a), -.5, 1)); };
  // It runs a finger's width under the feet of both hoods, so no light comes through there.
  const wideL = [[.610, .118], [.720, .118], [.815, .130], [.878, .160], [.8915, .215]], wideR = [[.610, -.098], [.720, -.112], [.815, -.142], [.878, -.180], [.8915, -.260]];
  const middle = mid.map(([y, z]) => range(across, i => [lerp(side(wideL, y), side(wideR, y), i / (across - 1)), y - .0015, z - .0015]));
  put('DASH_MIDDLE', sheet(middle, { out: [0, .3, 1] }), 'dash');

  // ---- the panels behind both openings ----
  const holes = far ? [] : GAUGES.map(g => circle(g.R + .001, near ? 40 : 16).map(([a, b]) => [a + g.u, b + g.v]));
  const low = o => S.ccw(o);
  put('DASH_PANEL', [far ? S.plate(low(left.outline), .002, { back: false, place: chain(move(0, 0, -.002), DIALS) }) : slab(low(left.outline), holes, -.014, 0, DIALS, { back: false, step: .05 }), slab(low(right.outline), [], -.004, 0, COVE, { back: false, step: .10 })], PANEL);
  // The lower edge is rolled as well, and black sheet closes the way under it to the firewall.
  const rim = [[.642, .612, -.426], [.60, .622, -.4275], [.52, .634, -.4285], [.12, .636, -.4285]], rimR = [[-.085, .640, -.476], [-.30, .636, -.4755], [-.55, .624, -.4745], [-.642, .612, -.4735]];
  put('DASH_HEM', [rim, rimR].map(r => pipe(r, .0085, { seg: pick(detail, 10, 6, 4) })), LEATHER);
  const under = [[.74, .608], [.50, .632], [.10, .634], [-.10, .632], [-.50, .626], [-.74, .608]];
  put('DASH_UNDER', sheet([under.map(([x, y], i) => [x, y, i < 3 ? -.4345 : -.4800]), under.map(([x, y]) => [x, y + .02, -.795])], { out: [0, -1, 0], thick: .003 }), PANEL);

  // Between the dashboard and the foot of the glass stays a slit of some millimetres. The cowl shows nothing from below, so a black strip closes it.
  { const us = range(pick(detail, 25, 13, 7), i => lerp(-.995, .995, i / pick(detail, 24, 12, 6))), foot = us.map(u => B.screen(u, 0)), up = us.map(u => B.screen(u, .02)); put('DASH_FOOT', sheet([foot.map((p, i) => add(mix(p, up[i], .35), [0, -.0004, .0016])), foot.map(p => add(p, [0, -.016, .012]))], { out: [0, .5, 1] }), PANEL); }
  // Behind the padded ends the pillar bars of the cage run down: closed at the side and from below.
  put('DASH_ENDS', both([sheet([0, 1, 2, 3].map(i => { const [, , , x, y, z] = DRIVER[i]; return [[x, y, z], [.757, y, -.608]]; }), { out: [1, 0, 0] }), sheet([[[.654, .6125, -.352], [.752, .6125, -.400]], [[.642, .6125, -.4305], [.752, .6125, -.4335]]], { out: [0, -1, 0] }), sheet([[[.640, .8800, -.505], [.745, .8795, -.452], [.766, .8790, -.444]], [[.640, .850, -.640], [.745, .845, -.640], [.766, .845, -.640]]], { out: [0, 1, 0] })]), PANEL);
  // ---- thread, piping and the wood-coloured strip ----
  if (!far) {
    const seam = (h, a, from = 0, to = 1) => { const n = h.info.length - 1, i0 = Math.round(from * n), i1 = Math.round(to * n); return stitches(h.seam(a).slice(i0, i1 + 1), h.way(a).slice(i0, i1 + 1), near ? {} : { pitch: .030, length: .019, width: .0018 }); };
    const row = (h, f) => { const b = h.back(f); return stitches(b.line, b.up, near ? {} : { pitch: .030, length: .019, width: .0018 }); };
    put('DASH_STITCHES', [seam(left, .35), seam(right, .35), ...near ? [row(left, .10), row(right, .10), row(left, .125), row(right, .125)] : []], THREAD);
    if (near) put('DASH_SEAMS', [left, right].map(h => { const b = h.back(.1125); return pipe(b.line.map((p, i) => sub(p, mul(b.up[i], .0008))), .0018, { seg: 5 }); }), PANEL);
  }
  // The strip lies in the opening, a little inside the lip, and shows a brown edge towards the driver.
  const strip = h => { const at = (k, w) => h.info.map(({ L, N }, i) => add(mix(sub(L, mul(N, ROLL)), h.inner[i], k), mul(N, w))); return loft([at(.04, .001), at(.04, -.0042), at(.10, -.0055), at(.22, -.0055), at(.26, .001)], { closed: false }); };
  put('DASH_WOOD', [left, right].map(h => strip(h).facing(p => sub([h === left ? .40 : -.42, .74, p[2] + .05], p))), 'brown');

  out.push(...gauges(detail), ...controls(detail, middle));
  return out;
}

function gauges(detail) {
  const near = detail === 'near', far = detail === 'far', out = [], put = (...a) => out.push(piece(...a)), lit = { lamp: 'glow' };
  const bezel = [], ring = [], tubeLight = [], faces = [], white = [], red = [], hubs = [], rest = [];
  const seg = R => pick(detail, R > .05 ? 48 : 32, R > .05 ? 20 : 14, 8);
  for (const g of GAUGES) {
    const { R } = g, at = chain(move(g.u, g.v, 0), DIALS), read = reading(at), n = seg(R), deep = far ? .0015 : -.0100, inner = R * .80, big = R > .05;
    bezel.push(spin(far ? [[0, R + .003], [.005, R + .001], [.005, R * .93]] : [[-.0005, R + .0040], [.0042, R + .0036], [.0062, R + .0014], [.0062, R - .0008], [.0045, R - .0024]], n, at));
    // The red ring is the lit wall between glass and face; half-way down runs the bright thread of the lamp.
    if (far) ring.push(spin([[.005, R * .93], [deep, inner]], n, at));
    else {
      const top = [.0045, R - .0024], a = [lerp(top[0], deep, .42), lerp(top[1], inner, .42)], b = [lerp(top[0], deep, .60), lerp(top[1], inner, .60)];
      ring.push(spin([top, a], n, at), spin([b, [deep, inner]], n, at)); tubeLight.push(spin([a, [(a[0] + b[0]) / 2 + .0006, (a[1] + b[1]) / 2 - .0002], b], n, at));
    }
    faces.push(spin([[deep, inner], [deep, 0]], n, at));
    if (far) continue;
    const up = (s, w = .0012) => s.map(chain(move(0, 0, deep + w), read)), turnTo = a => [Math.sin(a * RAD), Math.cos(a * RAD)];
    if (big) {
      const count = Math.round((g.to - g.from) / g.fine);
      for (let i = 0; i <= count; i++) {
        const v = g.from + i * g.fine, main = i % Math.round(g.main / g.fine) === 0, a = g.zero + v * g.sweep;
        (g.red && v >= g.red ? red : white).push(up(D.tick(a, inner * (main ? .85 : .91), inner * .975, main ? .0017 : .0010)));
        if (main && near) { const [x, y] = turnTo(a), t = String(v), h = g.slot === 'NEEDLE_TACH' ? .0094 : .0072, r = inner * (t.length > 2 ? .665 : .70); white.push(up(D.word(t, h, { weight: .17, wide: 1.12 }).map(move(x * r, y * r, 0)))); }
      }
      if (g.red) red.push(up(D.arc(inner * .93, inner * .975, g.zero + g.red * g.sweep + 2.8, g.zero + g.to * g.sweep - 2.8, near ? 6 : 2)));
      if (near) { white.push(up(D.word(g.title, .0062, { weight: .17, wide: 1.2 }).map(move(0, -inner * .50, 0)))); red.push(up(D.word(g.slot === 'NEEDLE_TACH' ? 'X1000' : 'BOSS', .0038, { weight: .18, wide: 1.2 }).map(move(0, -inner * .33, 0))), up(D.word('427', .0050, { weight: .18, wide: 1.2 }).map(move(0, inner * .36, 0)))); }
    } else {
      for (let i = 0; i <= 4; i++) (g.title === 'WATER' && i === 4 || g.title === 'FUEL' && !i ? red : white).push(up(D.tick(g.zero + g.sweep * i / 4, inner * (i % 2 ? .86 : .80), inner * .97, i % 2 ? .0009 : .0013)));
      if (near) {
        g.ends.forEach((t, i) => { const [x, y] = turnTo(g.zero + g.sweep * i + (i ? -31 : 31)), k = t.length > 2 ? .52 : .60; white.push(up(D.word(t, .0048, { weight: .17, wide: t.length > 2 ? .9 : 1.05 }).map(move(x * inner * k, y * inner * k, 0)))); });
        white.push(up(D.word(g.title, .0047, { weight: .17, wide: 1.1 }).map(move(0, inner * (g.sub ? .60 : .50), 0)))); if (g.sub) white.push(up(D.word(g.sub, .0040, { weight: .17, wide: 1.05 }).map(move(0, inner * .33, 0))));
        red.push(up(D.stroke([[-inner * .34, inner * .16], [inner * .34, inner * .16]], .0011)));
      }
    }
    // The needle, drawn where it stands at zero, round the point it turns about.
    const L = inner * (big ? .86 : .82), tail = inner * .22, w = big ? .0017 : .0011, needle = angle => plate([[-w, -tail], [w, -tail], [w * .9, L * .55], [w * .35, L], [-w * .35, L], [-w * .9, L * .55]], .0012, { place: chain(turn('z', -angle), move(0, 0, -.0006)) });
    const cap = spin([[-.0028, big ? .0064 : .0040], [.0014, big ? .0060 : .0037], [.0026, big ? .0042 : .0026], [.0026, 0]], near ? 14 : 7);
    const high = deep + .0052;
    if (g.slot) {
      const o = at([0, 0, high]), more = { slot: g.slot, at: o, tilt: LEAN }, mark = g.slot.slice(7);
      out.push(piece('NEEDLE_' + mark, needle(g.zero).map(reading(p => p)), 'white', { ...more, ...lit }), piece('NEEDLE_CAP_' + mark, cap, 'black', more));
    } else { rest.push(needle(g.zero + g.sweep * g.still).map(chain(move(0, 0, high), read))); hubs.push(cap.map(chain(move(0, 0, high), at))); }
  }
  put('GAUGE_BEZELS', bezel, 'polish'); put('GAUGE_RINGS', ring, 'ledRed', lit); put('GAUGE_FACES', faces, 'dark');
  if (!far) { put('GAUGE_TUBES', tubeLight, 'ledAmber', lit); put('GAUGE_FIGURES', white, 'white', lit); put('GAUGE_MARKS', red, 'ledRed', lit); put('GAUGE_NEEDLE', rest, 'white', lit); put('GAUGE_NEEDLE_CAP', hubs, 'black'); }
  return out;
}

// Vents, warning lamps, knobs and small switches.
function controls(detail, middle) {
  if (detail === 'far') return [];
  const near = detail === 'near', out = [], put = (...a) => out.push(piece(...a)), seg = near ? 32 : 12, knobs = [], black = [], shine = [], dark = [];
  const vents = [], slats = [], backs = [];
  for (const x of [.052, -.022]) {
    const at = facing([x + .002, .7920, -.4490], [0, .30, 1]), r = .0315;
    vents.push(spin([[-.016, r + .0030], [.0060, r + .0022], [.0085, r - .0004], [.0085, r - .0030], [.0050, r - .0050], [-.0010, r - .0058]], seg, at));
    backs.push(spin([[-.0012, r - .0054], [-.0012, 0]], seg, at));
    for (let i = -2; i <= 2; i++) { const y = i * .0098, h = Math.sqrt((r - .0066) ** 2 - y * y); slats.push(block(2 * h, .0020, .0085, chain(turn('x', -24), move(0, y, .0048), at), .0006)); }
    slats.push(block(.0032, 2 * (r - .0064), .0042, chain(move(0, 0, .0020), at), .0006));
    if (near) shine.push(spin([[.0084, r - .0008], [.0092, r - .0016], [.0084, r - .0026]], seg, at));
  }
  put('VENT_RINGS', vents, 'glossBlack'); put('VENT_BACKS', backs, 'dark'); put('VENT_SLATS', slats, 'black');
  // Two amber lamps under the vents, a row of knobs below them and on the driver's side.
  const amber = [.040, .012].map(x => block(.0165, .0110, .010, chain(turn('z', x > .02 ? 8 : -8), facing([x, .7285, -.4335], [0, .14, 1])), .003, near ? 2 : 1));
  put('WARNING_LAMPS', amber, 'ledAmber', { lamp: 'glow' });
  const knob = (at, r, long) => { shine.push(spin([[-.001, r * .45], [long * .55, r * .42], [long * .58, r * .95], [long * .80, r], [long * .95, r * .85], [long, r * .5], [long, 0]], near ? 18 : 8, at)); if (near) knobs.push(spin([[-.0005, r * 1.05], [.0022, r], [.0022, r * .4]], 18, at)); };
  for (const [x, y] of [[.198, .678], [.164, .668]]) knob(chain(move(x - .385, y - .785, 0), DIALS), .0095, .026);
  for (const [x, y, r] of [[.066, .690, .0080], [.034, .688, .0080], [.002, .690, .0080]]) knob(facing([x, y, -.4305], [0, .16, 1]), r, .020);
  const switches = near ? [-.022, -.040, -.058] : [];
  for (const x of switches) { const at = facing([x, .693, -.4310], [0, .16, 1]); black.push(spin([[-.0005, .0062], [.0030, .0056], [.0030, .0025]], 6, at)); shine.push(pipe([at([0, 0, .001]), at([0, .0040, .015])], t => .0016 + .0011 * t, { seg: 8 })); }
  // The ignition lock beside the column, and the hose of the fresh air under the left gauges.
  const lock = chain(move(.186 - .385, .712 - .785, 0), DIALS); shine.push(spin([[-.001, .0135], [.0040, .0128], [.0055, .0105], [.0055, 0]], near ? 20 : 8, lock)); if (near) dark.push(block(.0024, .0120, .0016, chain(move(0, 0, .0056), lock), .0004));
  const mouth = facing([.612, .590, -.445], [0, .1, 1]); black.push(spin([[-.060, .034], [-.004, .036], [.004, .036], [.004, .031], [-.040, .029]], near ? 24 : 10, mouth)); dark.push(spin([[-.038, .0295], [-.038, 0]], near ? 24 : 10, mouth));
  if (near) for (let i = -2; i <= 2; i++) black.push(block(2 * Math.sqrt(.031 ** 2 - (i * .0105) ** 2) * .98, .0022, .012, chain(turn('x', -20), move(0, i * .0105, -.006), mouth), .0005));
  black.push(pipe([[.612, .586, -.500], [.625, .575, -.60], [.640, .60, -.70], [.640, .64, -.80]], .032, { soft: near ? 5 : 2, seg: near ? 12 : 6 }));
  put('DASH_KNOBS', shine, 'polish'); put('DASH_BLACK', black, 'black'); if (dark.length) put('DASH_DARK', dark, 'dark'); if (near) put('DASH_COLLARS', knobs, 'iron');
  // The lid of the glove box with its lock: a panel with a gap round it.
  const lid = roundRect(.355, .118, .014, near ? 5 : 2).map(([a, b]) => [a - .012, b - .012]);
  put('GLOVE_BOX', slab(lid, [], .001, .0060, COVE, { back: false, edge: .0015, step: .08 }), LEATHER);
  if (near) { put('GLOVE_THREAD', stitches([...inset(S.ccw(lid), .008), inset(S.ccw(lid), .008)[0]].map(p => COVE([...p, .0060])), COVE([0, 0, 1]).map((v, k) => v - COVE([0, 0, 0])[k])), THREAD); put('GLOVE_LOCK', spin([[.0055, .0095], [.0085, .0088], [.0092, .0070], [.0092, 0]], 18, chain(move(-.012, .030, 0), COVE)), 'polish'); }
  return out;
}

// ---- steering wheel and column -------------------------------------------------------------------------------------------------------
const HUB = [.369814, .830375, -.107482], TILT = turn('x', -20), onAxle = p => add(TILT(p), HUB);
const RIM = { r: .181, wide: .0142, thick: .0118 };
function steering(detail) {
  const near = detail === 'near', far = detail === 'far', out = [], put = (name, shape, finish, more) => out.push(piece(name, shape, finish, { slot: 'STEERINGWHEEL', ...more }));
  // ---- the wooden rim, laid out in long narrow fields of two browns, as the grain runs round it ----
  const n = pick(detail, 96, 40, 20), m = pick(detail, 26, 10, 5), tone = { a: new Shape(), b: new Shape() }, hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const ringAt = (i, k) => {
    const a = i / n * TAU, t = k / m * TAU, c = Math.cos(t), s = Math.sin(t), grip = s < -.1 ? 1 - .05 * smooth(-s) * (1 + Math.cos(a * 24)) : 1; // fingers find soft waves on the far side
    const r = RIM.r + RIM.wide * Math.sign(c) * Math.abs(c) ** .92, z = RIM.thick * Math.sign(s) * Math.abs(s) ** .92 * grip; return [r * Math.cos(a), r * Math.sin(a), z];
  };
    for (let k = 0; k < m; k++) {
    const long = 7 + Math.floor(hash(k, 1) * 9), start = Math.floor(hash(k, 2) * n), isDark = i => !far && k % 3 === 1 && hash(k, 3 + Math.floor((((i % n + n) % n + start) % n) / long)) < .42;
    for (let i = 0; i < n; i++) {
      const mid = (i + .5) / n * TAU, away = sub(ringAt(i, k), [RIM.r * Math.cos(mid), RIM.r * Math.sin(mid), 0]), [a, b, c, d] = [ringAt(i, k), ringAt(i + 1, k), ringAt(i + 1, k + 1), ringAt(i, k + 1)], give = (s, ...p) => { const q = new Shape(); q.tri(...p); s.add(q.facing(away)); };
      if (!isDark(i)) { give(tone.a, a, b, c); give(tone.a, a, c, d); } else if (!isDark(i - 1)) { give(tone.b, a, b, c); give(tone.a, a, c, d); } else if (!isDark(i + 1)) { give(tone.b, a, b, d); give(tone.a, b, c, d); } else { give(tone.b, a, b, c); give(tone.b, a, c, d); }
    }
  }
  // The normals must run on over the fields, so both browns are built as one skin and then sorted.
  const wood = [tone.a, tone.b], all = S.part('x', 'interior', wood, { crease: 80, uv: () => [0, 0] }), known = new Map();
  for (let i = 0; i < all.positions.length; i += 3) known.set(all.positions.slice(i, i + 3).map(v => Math.round(v * 1e6)).join(), all.normals.slice(i, i + 3));
  ['brown', 'copperWire'].forEach((finish, q) => { if (!wood[q].t.length) return; const p = piece('WHEEL_RIM_' + 'ABC'[q], wood[q], finish, { slot: 'STEERINGWHEEL' }); for (let i = 0; i < p.positions.length; i += 3) { const N = known.get(p.positions.slice(i, i + 3).map(v => Math.round(v * 1e6)).join()); if (N) for (let j = 0; j < 3; j++) p.normals[i + j] = N[j]; } out.push(p); });
  // The metal ring shows as a thin bright line on the inside of the wood.
  if (!far) put('WHEEL_CORE', spin([[-.0026, RIM.r - RIM.wide + .002], [-.0022, RIM.r - RIM.wide - .0009], [.0022, RIM.r - RIM.wide - .0009], [.0026, RIM.r - RIM.wide + .002]], n).flip(), 'polish');
  // Twelve rivets on each side.
  if (!far) put('WHEEL_RIVETS', range(12, i => { const a = (i + .5) / 12 * TAU, c = [RIM.r * Math.cos(a), RIM.r * Math.sin(a)]; return (near ? [1, -1] : [1]).map(s => spin([[-.001, .0032], [.0004, .0031], [.0013, .0021], [.0016, 0]], near ? 10 : 5, chain(s < 0 ? turn('x', 180) : p => p, move(c[0], c[1], s * (RIM.thick - .0002))))); }).flat(), 'polish');

  // ---- three spokes and the round in the middle, one plate with holes ----
  const ANG = [14, 166, 270], R1 = RIM.r - .004, Rc = .046, w0 = .0205, w1 = .0130, plateLine = [];
  for (const deg of ANG) {
    const a = deg * RAD, dir = [Math.cos(a), Math.sin(a)], nrm = [-dir[1], dir[0]], at = (r, w) => [dir[0] * r + nrm[0] * w, dir[1] * r + nrm[1] * w], flare = pick(detail, 4, 2, 1);
    const sideOf = s => range(flare + 1, i => { const t = i / flare, r = lerp(Rc * .955, .088, t); return at(r, s * (w0 - .0040 * smooth(t))); });
    const sweep = ANG[(ANG.indexOf(deg) + 1) % 3] + (deg === 270 ? 360 : 0), end = Math.asin(w0 / Rc);
    plateLine.push(...sideOf(-1).map((p, i) => i ? p : at(Rc * Math.cos(end), -w0)), at(R1, -w1), at(R1, w1), ...sideOf(1).reverse().map((p, i, l) => i < l.length - 1 ? p : at(Rc * Math.cos(end), w0)));
    const g0 = a + end, g1 = sweep * RAD - end, k = pick(detail, 6, 3, 1); for (let i = 1; i < k; i++) { const g = lerp(g0, g1, i / k); plateLine.push([Rc * Math.cos(g), Rc * Math.sin(g)]); }
  }
  const spokeHoles = far ? [] : ANG.flatMap(deg => [[.079, .0102], [.108, .0080], [.134, .0060]].map(([r, q]) => circle(q, near ? 20 : 8).map(([x, y]) => [Math.cos(deg * RAD) * r + x, Math.sin(deg * RAD) * r + y])));
  // The spokes bend away from the driver by one centimetre, so the hub lies deeper than the rim.
  const dish = p => { const r = Math.hypot(p[0], p[1]); return [p[0], p[1], p[2] - .012 * smooth((.170 - r) / .10)]; };
  // Long edges are cut up, or they would run straight past the dish.
  const cutLine = plateLine.flatMap((p, i) => { const q = plateLine[(i + 1) % plateLine.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / pick(detail, .014, .025, .05))); return range(n, k => mix(p, q, k / n)); });
  const spokes = slab(cutLine, spokeHoles, -.0016, .0016, p => p, { step: pick(detail, .018, .030, .05) });
  put('WHEEL_SPOKES', bend(spokes, dish), 'alu', { crease: 30 });
  { // The many small faces round the holes would show as streaks, so the flat sides get the exact normals of the dish.
    const p = out.at(-1), f = r => dish([r, 0, 0])[2]; for (let i = 0; i < p.normals.length; i += 3) if (Math.abs(p.normals[i + 2]) > .85) { const [x, y] = p.positions.slice(i, i + 2), r = Math.hypot(x, y) || 1, k = (f(r + .001) - f(r - .001)) / .002, n = mul(unit([-k * x / r, -k * y / r, 1]), Math.sign(p.normals[i + 2])); for (let j = 0; j < 3; j++) p.normals[i + j] = n[j]; } }

  // ---- hub: black cup, bright ring, badge ----
  const seg = pick(detail, 40, 16, 8), Z = -.012;
  put('WHEEL_CUP', [spin([[Z + .0012, .0475], [Z + .004, .0470], [Z + .020, .0440], [Z + .036, .0395], [Z + .0400, .0378]], seg), spin([[Z - .0480, .0300], [Z - .0470, .0330], [Z - .012, .0405], [Z - .0012, .0440]], seg)], 'glossBlack');
  put('WHEEL_BADGE_RING', spin([[Z + .0385, .0384], [Z + .0430, .0382], [Z + .0462, .0362], [Z + .0462, .0345], [Z + .0440, .0334]], seg), 'chrome');
  const dome = r => Z + .0440 + .0034 * (1 - (r / .0338) ** 2);
  put('WHEEL_BADGE', spin([.0338, .0290, .0200, .0100, 0].map(r => [dome(r), r]), seg), 'glossBlack');
  if (!far) {
    const onDome = lift => p => [p[0], p[1], dome(Math.hypot(p[0], p[1])) + lift], printed = (s, lift) => bend(s.map(mirror), onDome(lift));
    const bar = (x0, x1) => { const s = new Shape(), k = near ? 6 : 4; for (let i = 0; i < k; i++) { const y = j => lerp(-.0175, .0175, j / k); s.quad([x0, y(i), 0], [x1, y(i), 0], [x1, y(i + 1), 0], [x0, y(i + 1), 0]); } return s; };
    put('BADGE_RED', printed(bar(-.0050, -.0017), .0007), 'vermilion'); put('BADGE_WHITE', printed(bar(-.0017, .0017), .0007), 'white'); put('BADGE_BLUE', printed(bar(.0017, .0050), .0007), 'ledBlue');
    if (near) {
      put('BADGE_HORSE', printed(D.horse(.0350).map(move(.001, .0010, 0)), .0016), 'chrome');
      const round = (text, radius, low) => { const s = new Shape(), step = 14.5; [...text].forEach((c, i) => { const a = (i - (text.length - 1) / 2) * step; s.add(D.word(c, .0052, { weight: .16 }).map(chain(move(0, low ? -radius : radius, 0), turn('z', low ? a : -a)))); }); return s; };
      put('BADGE_LETTERS', printed(new Shape().add(round('FORD', .0258), round('MUSTANG', .0258, true)), .0008), 'alu');
    }
  }
  // ---- what stands still behind it: red collar, column, lever of the indicators ----
  const still = (name, shape, finish) => out.push(piece(name, shape.map(onAxle), finish));
  still('COLUMN_COLLAR', spin([[-.0760, .0300], [-.0750, .0520], [-.0690, .0535], [-.0645, .0520], [-.0635, .0300]], seg), 'vermilion');
  still('STEERING_COLUMN', spin([[-.500, .0230], [-.260, .0230], [-.258, .0290], [-.110, .0300], [-.0760, .0360], [-.0740, .0300]], pick(detail, 20, 10, 6)), 'black');
  if (!far) {
    out.push(piece('INDICATOR_LEVER', pipe([[.030, -.004, -.090], [.075, .004, -.088], [.120, .012, -.076], [.150, .016, -.070]], .0032, { soft: near ? 3 : 1, seg: near ? 8 : 4 }).map(onAxle), 'polish'), piece('INDICATOR_KNOB', tube([[.148, .0157, -.0703], [.158, .0172, -.0686], [.168, .0187, -.0669]], t => .0050 + .0016 * Math.sin(Math.PI * t), { seg: near ? 10 : 6 }).map(onAxle), CREAM));
    still('COLUMN_GASKET', spin([[-.385, .0470], [-.352, .0455], [-.346, .0420], [-.346, .0300]], seg), 'rubber');
  }
  return out;
}
// Shapes that follow a bent surface: moves every corner by f, whatever f does.
const bend = (shape, f) => { const s = new Shape(); s.t = shape.t.map(([a, b, c, ...r]) => [f(a), f(b), f(c), ...r]); return s; };

// ---- seats ---------------------------------------------------------------------------------------------------------------------------
// Stations along the middle of the seat, from the front edge over the hip up to the head: z, y, half width, height of the sides, half width of the
// quilted middle, thickness.
const SEAT_AT = .362;
const STATIONS = [
  [.050, .318, .205, .004, .130, .060], [.058, .362, .215, .012, .135, .070], [.092, .393, .222, .026, .138, .080], [.170, .393, .228, .040, .140, .085], [.300, .372, .233, .050, .142, .085], [.420, .352, .236, .060, .142, .085],
  [.512, .352, .238, .070, .142, .085], [.572, .392, .240, .080, .142, .080], [.603, .470, .243, .088, .142, .075], [.622, .580, .250, .092, .142, .070], [.641, .700, .258, .090, .140, .066], [.661, .820, .258, .076, .134, .062],
  [.680, .920, .232, .050, .122, .058], [.695, 1.000, .180, .034, .104, .056], [.705, 1.060, .150, .026, .090, .056], [.711, 1.102, .136, .018, .080, .052], [.714, 1.124, .118, .010, .070, .046]];
function seatForm(detail) {
  const rows = curve(STATIONS, pick(detail, 4, 2, 1)), way = i => { const a = rows[Math.max(0, i - 1)], b = rows[Math.min(rows.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  // A point of the seat: x across, n out of the padding, at station s (may lie between two).
  const at = (s, x, n) => { const i = clamp(Math.floor(s), 0, rows.length - 2), f = s - i, r = mix(rows[i], rows[i + 1], f), t = mix(way(i), way(i + 1), f), l = Math.hypot(...t); return [x, r[1] + n * t[0] / l, r[0] - n * t[1] / l]; };
  const normal = s => sub(at(s, 0, 1), at(s, 0, 0)), row = s => { const i = clamp(Math.floor(s), 0, rows.length - 2); return mix(rows[i], rows[i + 1], s - i); };
  const find = y => { let i = rows.findIndex((r, k) => k > rows.length / 2 && r[1] >= y); return i < 0 ? rows.length - 1 : i - (rows[i][1] - y) / (rows[i][1] - rows[i - 1][1]); };
  return { rows, at, normal, row, find, last: rows.length - 1 };
}
// The thick side of the seat, from the quilted middle outwards and round to the back: distance from the middle, height over the padding.
const sideForm = ([, , w, b, wi, t]) => [[wi, -.001], [wi + .006, .010 + b * .10], [lerp(wi, w, .38), b * .74], [lerp(wi, w, .70), b], [w - .004, b * .80], [w + .002, b * .30], [w - .002, -t * .45]];
function seats(detail) {
  const near = detail === 'near', far = detail === 'far', F = seatForm(detail), { rows, at } = F, out = [], put = (name, shape, finish, more) => out.push(piece(name, both(shape), finish, more)), here = move(SEAT_AT, 0, 0), T = F.last;
  // ---- the padding: quilted middle, two thick sides, shell behind; both ends are rounded ----
  const round = pick(detail, 4, 2, 1), ends = [...range(round, i => [0, i / round * Math.PI / 2, -1]).reverse(), ...range(T - 1, i => [i + 1, 0, 0]), ...range(round, i => [T, i / round * Math.PI / 2, 1])];
  ends[0] = [0, Math.PI / 2 * .999, -1]; ends.splice(round, 0, [0, 0, 0]); ends.push([T, Math.PI / 2 * .999, 1]);
  const uniq = ends.filter((e, i) => !i || e[0] !== ends[i - 1][0] || Math.abs(e[1] - ends[i - 1][1]) > 1e-6);
  const PLEATS = 7, per = pick(detail, 4, 2, 1), cols = pick(detail, PLEATS * 4 + 1, PLEATS + 1, 3);
  const section = ([s, a, dir]) => { // the closed round of one station, moved out and flattened towards both ends
    const r = F.row(s), narrow = 1 - .30 * Math.sin(a) ** 3 * (dir > 0), [w, b, wi, t] = [r[2] * narrow, r[3], r[4] * narrow, r[5]], mid = -t / 2, c = Math.cos(a), push = dir * Math.sin(a) * (t / 2 + .004), dirOf = mul(unit(sub(F.at(clamp(s + .01, 0, T), 0, 0), F.at(clamp(s - .01, 0, T), 0, 0))), push);
    const fade = smooth(s / T * 9) * smooth((T - s) / T * 7), point = (x, n) => add(F.at(s, x, mid + (n - mid) * c), dirOf);
    const pad = range(cols, i => { const u = lerp(-1, 1, i / (cols - 1)), q = Math.abs(Math.sin(u * PLEATS * Math.PI / 2)); return point(wi * u, near ? -.0065 * (1 - q ** .6) * fade - .001 : -.001); });
    const bolster = k => curve(sideForm([0, 0, w, b, wi, t]), per).map(([x, n]) => point(k * x, n));
    const shell = pick(detail, 7, 5, 3), behind = range(shell, i => { const u = lerp(1, -1, i / (shell - 1)); return point((w - .002) * u, lerp(-t * .45, -t - .006, Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 3)))); });
    return { pad, left: bolster(1), right: bolster(-1), behind };
  };
  const all = uniq.map(section), skin = (key, out0) => sheet(all.map(q => q[key]), {}).facing(out0);
  const centre = p => { let best = 9, m = [0, 0, 0]; for (let s = 0; s <= T; s += 1) { const q = F.at(s, 0, -.03), d = (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; if (d < best) { best = d; m = q; } } return sub(p, [p[0] * .6, m[1], m[2]]); };
  put('SEAT_PLEATS', skin('pad', centre).map(here), SEAT); put('SEAT_SIDES', [skin('left', centre), skin('right', centre)].map(s => s.map(here)), SEAT); put('SEAT_BACKS', skin('behind', centre).map(here), PANEL);
  // ---- seams, piping along the edge, two openings for the belts ----
  const along = (x, n, a, b, k) => range(k, i => { const s = lerp(a, b, i / (k - 1)), r = F.row(s); return { p: here(F.at(s, x(r), n(r))), up: F.normal(s) }; });
  if (!far) {
    const lists = [1, -1].map(k => along(r => k * lerp(r[4], r[2], .70), r => r[3] + .0012, .6, T - .4, near ? 60 : 20)); put('SEAT_PIPING', lists.map(l => pipe(l.map(q => q.p), .0032, { seg: near ? 6 : 3 })), SEAT);
    if (near) put('SEAT_STITCHES', [1, -1].flatMap(k => [.012, -.012].map(d => { const l = along(r => k * (lerp(r[4], r[2], .70) + d), r => r[3] - .0012, .9, T - .8, 90); return stitches(l.map(q => q.p), l.map(q => q.up), { pitch: .0125, length: .0082, width: .0012, lift: .0012 }); })), 'trim');
    const s = F.find(.925), eye = [1, -1].map(k => { const o = here(F.at(s, k * .062, .0005)); return facing(o, F.normal(s)); }), hole = roundRect(.062, .024, .0115, near ? 5 : 2), rim = roundRect(.080, .042, .0205, near ? 5 : 2);
    put('SEAT_SLOT_RINGS', eye.map(e => slab(rim, [hole], -.004, .0045, e, { back: false, edge: near ? .0018 : 0 })), 'glossBlack'); put('SEAT_SLOTS', eye.map(e => slab(hole, [], -.004, .0012, e, { back: false })), 'dark');
  }
  // ---- base, rails and brackets ----
  put('SEAT_BASE', block(.288, .020, .34, chain(turn('x', 8), move(SEAT_AT, .267, .31)), .006, near ? 2 : 1), PANEL);
  put('SEAT_RAILS', [-.165, .165].flatMap(x => [block(.030, .016, .46, move(SEAT_AT + x, .259, .30), .002), block(.004, .070, .36, move(SEAT_AT + x * 1.12, .292, .31), .001)]), 'iron');
  if (!far) { const b = screws('SEAT', detail); for (const m of [1, -1]) for (const x of [-.165, .165]) for (const z of [.17, .44]) b.add(facing([m * (SEAT_AT + x * 1.12 + (x > 0 ? .002 : -.002)), .300, z], [m * Math.sign(x), 0, 0]), .0055); out.push(...b.pieces()); }

  out.push(...harness(detail, F, here));
  return out;
}

// Four belts with a round lock. They hang unbuckled along the seat, so they never cut through the driver.
function ribbon(points, up, width, thick = .0018) {
  const L = [], R = [], l = [], r = []; points.forEach((p, i) => { const d = unit(sub(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)])), n = unit(Array.isArray(up[0]) ? up[i] : up), s = mul(unit(cross(d, n)), width / 2), m = unit(cross(s, d)), k = dot(m, n) < 0 ? -1 : 1, h = mul(m, thick / 2 * k); L.push(add(add(p, s), h)); R.push(add(sub(p, s), h)); l.push(sub(add(p, s), h)); r.push(sub(sub(p, s), h)); });
  return loft(points.map((_, i) => [L[i], R[i], r[i], l[i]]));
}
function harness(detail, F, here) {
  const near = detail === 'near', far = detail === 'far', out = [], put = (name, shape, finish) => out.push(piece(name, both(shape), finish)), belts = [], steel = [], black = [], n = pick(detail, 26, 12, 5);
  const T = F.last, sTop = F.find(.925), lap = F.rows.findIndex(r => r[0] > .33), lapY = F.at(lap, 0, .014);
  for (const k of [1, -1]) {
    // Shoulder belt: from the bar behind the seat through the opening, down the back and onto the cushion.
    const from = here([k * .070, .872, .800]), slot = here(F.at(sTop, k * .062, -.030)), front = here(F.at(sTop, k * .062, .0045));
    belts.push(ribbon([from, mix(from, slot, .5), slot, front], [0, .8, -.4], .045));
    const run = range(n, i => { const t = i / (n - 1), s = lerp(sTop, lap + 1.2, t), x = lerp(k * .062, k * .030, smooth(t)); return { p: here(F.at(s, x, .0045 + .0035 * (k > 0) + .004 * Math.sin(Math.PI * t))), up: F.normal(s) }; }); belts.push(ribbon(run.map(q => q.p), run.map(q => q.up), .045));
    // Lap belt from the rail over the side of the cushion.
    const s0 = lap + 1.6, r = F.row(s0), lift = .0048, form = curve(sideForm(r), pick(detail, 4, 2, 1)).map(([x, h], i, l) => { const a = l[Math.max(0, i - 1)], c = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(c[0] - a[0], c[1] - a[1]); return [x + (c[1] - a[1]) / d * lift, h + (c[0] - a[0]) / d * lift]; });
    const crown = form.reduce((m, p, i) => p[1] > form[m][1] ? i : m, 0), hull = []; for (const p of [[.046, .0112], [r[4] * .5, .0104], ...form.slice(0, crown + 1)]) { while (hull.length > 1) { const [a, b] = hull.slice(-2); if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > .0008 * Math.hypot(p[0] - a[0], p[1] - a[1])) break; hull.pop(); } hull.push(p); }
    const path = [...hull, ...form.slice(crown + 1).filter(p => p[1] > -.016)].reverse().map(([x, h]) => here(F.at(s0, k * x, h))), c = here(F.at(s0, 0, -.12)); belts.push(ribbon(path, path.map(p => sub(p, c)), .045));
    if (near) { const q = run[Math.round(n * .55)], e = facing(q.p, q.up, sub(run[Math.round(n * .55) - 1].p, q.p)); steel.push(slab(roundRect(.058, .040, .005, 3), [roundRect(.046, .010, .002, 2).map(([a, b]) => [a, b + .011]), roundRect(.046, .010, .002, 2).map(([a, b]) => [a, b - .011])], .0022, .0050, e)); }
  }
  put('BELTS', belts, 'belt');
  if (!far) {
    // The lock with its three levers, lying on the cushion.
    const e = facing(here(F.at(lap + .9, 0, .0160)), F.normal(lap + .9)), seg = near ? 26 : 10;
    black.push(spin([[-.006, .0310], [.0060, .0305], [.0085, .0280], [.0085, .0200]], seg, e)); steel.push(spin([[.0080, .0215], [.0140, .0205], [.0155, .0180], [.0155, 0]], seg, e));
    const lever = curve([[.006, .010], [.011, .022], [.0085, .034], [.010, .046], [.0045, .0535], [-.0035, .052], [-.0050, .042], [-.0085, .032], [-.0065, .020], [-.006, .010]], near ? 3 : 1);
    for (const a of [0, 120, 240]) steel.push(slab(lever, [], .0100, .0128, chain(turn('z', a), e), { step: 1 }));
    put('BELT_STEEL', steel, 'polish'); put('BELT_LOCK', black, 'black');
  }
  return out;
}

// ---- the cage --------------------------------------------------------------------------------------------------------------------------
const PIPE = .0215;
function cage(detail) {
  const near = detail === 'near', far = detail === 'far', out = [], put = (name, shape, finish, more) => out.push(piece(name, shape, finish, more)), seg = pick(detail, 14, 8, 5), soft = pick(detail, 7, 3, 1);
  const under = (x, z, gap = .030) => B.roof(z, x) - gap - PIPE, pipes = [], bend4 = (list, r = PIPE) => pipe(list, r, { soft, seg });
  // Bar along the pillar: comes from the floor, runs through the end of the dashboard and up behind the strip of the pillar.
  const post = [[.700, .240, -.462], [.703, .400, -.458], [.706, .620, -.450], [.709, .780, -.432], [.703, .876, -.396], [.672, .990, -.272], [.632, 1.100, -.140], [.594, 1.166, -.040], [.566, under(.566, .06, .034), .070], [.556, under(.556, .25, .034), .250], [.553, under(.553, .50, .034), .500], [.548, under(.548, .76, .036), .775]];
  pipes.push(...both(bend4(post)));
  const hoop = [[.655, .240, .800], [.660, .450, .800], [.664, .700, .799], [.660, .900, .795], [.634, 1.040, .788], [.560, 1.150, .782], [.430, under(.430, .78), .780], [.200, under(.200, .78), .780], [0, under(0, .78), .780]];
  pipes.push(bend4([...hoop, ...hoop.slice(0, -1).reverse().map(mirror)]));
  pipes.push(pipe([[.560, 1.180, -.022], [.30, 1.196, -.066], [0, 1.203, -.082], [-.30, 1.196, -.066], [-.560, 1.180, -.022]], .0190, { soft, seg }));             // over the windscreen
  pipes.push(...both(pipe([[.545, 1.135, .800], [.545, .860, 1.180], [.545, .610, 1.520]], PIPE, { seg })));                                                             // to the rear axle
  pipes.push(pipe([[.655, .872, .800], [-.655, .872, .800]], .0190, { seg }), pipe([[.560, 1.128, .806], [-.640, .330, .812]], .0190, { seg }));                         // for the belts, and one across
  // Side bars, elbow high and low.
  const high = [[.706, .610, -.450], [.700, .606, -.300], [.694, .600, .100], [.680, .598, .520], [.663, .600, .800]], low = [[.702, .345, -.458], [.700, .350, -.200], [.694, .356, .300], [.664, .372, .800]];
  pipes.push(...both([pipe(high, .0195, { seg }), pipe(low, .0195, { seg })]));
  put('CAGE', pipes, CREAM, { crease: 60 });
  // Joints: a wider sleeve at every end of a side bar, with its bolt and coloured cap, and plates on the floor.
  const sleeves = [], plates = [], caps = [], reds = [], b = screws('CAGE', detail, 'polish');
  if (!far) for (const line of [high, low]) for (const [a, c] of [[line[0], line[1]], [line.at(-1), line.at(-2)]]) { const d = unit(sub(c, a)), e = facing(add(a, mul(d, .018)), d); sleeves.push(spin([[0, .0195], [0, .0275], [.052, .0270], [.060, .0240], [.060, .0190]], near ? 18 : 8, e)); if (line === high && near) { const q = add(a, mul(d, .048)), f = facing(add(q, [-.0265, .004, 0]), [-1, .15, 0]); caps.push(spin([[-.002, .0140], [.0030, .0135], [.0042, .0110], [.0042, 0]], 18, f)); reds.push(spin([[.0040, .0106], [.0052, .0100], [.0052, .0070], [.0040, .0066]], 18, f)); } }
  for (const [x, z] of [[.700, -.462], [.655, .800]]) { plates.push(block(.100, .008, .120, move(x, .2410, z), .002)); for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (const m of [1, -1]) b.add(facing([m * (x + i * .036), .2450, z + j * .046], [0, 1, 0]), .0060); }
  if (sleeves.length) put('CAGE_SLEEVES', both(sleeves), CREAM); put('CAGE_FEET', both(plates), CREAM); if (near) { put('CAGE_CAPS', both(caps), 'glossBlack'); put('CAGE_CAP_RINGS', both(reds), 'red'); }
  out.push(...b.pieces());
  // Carbon: a shell on the upper half of the elbow bar, the cream pipe shows below it. The low bar is wrapped all round.
  const between = (line, a, c) => { const l = [0]; for (let i = 1; i < line.length; i++) l.push(l[i - 1] + len(sub(line[i], line[i - 1]))); const at = d => { let i = 1; while (i < line.length - 1 && l[i] < d) i++; return mix(line[i - 1], line[i], (d - l[i - 1]) / (l[i] - l[i - 1])); }; return range(13, i => at(lerp(a, l.at(-1) - c, i / 12))); };
  const top = between(high, .092, .110), all = between(low, .092, .110), R = .0290;
  if (near) {
    const w = [weave(top, R, { from: -1.95, to: 1.95, cell: .0046 }), weave(all, .0250, { from: -2.1, to: 1.1, cell: .0066 })];
    put('CARBON_LIGHT', w.flatMap(x => both(x.light)), SEAT, { crease: 60 }); put('CARBON_DARK', w.flatMap(x => both(x.dark)), 'glossBlack', { crease: 60 });
    out.splice(out.length - 2, 2, ...together(out.slice(-2)));
    // Edge of the shell, so it has a thickness, and its two end rings.
    const edge = s => { const o = i => { const p = top[i], d = unit(sub(top[Math.min(12, i + 1)], top[Math.max(0, i - 1)])), U = unit(cross([0, 1, 0], d)), V = cross(d, U); return [R, .0190].map(q => add(p, add(mul(U, q * Math.sin(s * 1.95)), mul(V, q * Math.cos(1.95))))); }; return sheet(range(13, o), { out: [0, -1, 0] }); };
    put('CARBON_EDGE', both([edge(1), edge(-1), ...[[top[0], top[1]], [top.at(-1), top.at(-2)]].map(([p, q]) => spin([[-.001, .0192], [-.001, .0300], [.0005, .0306], [.0065, .0306], [.0075, .0298], [.0075, .0284]], 24, facing(p, sub(q, p)))), pipe(all, .0232, { seg: 14 }), ...[1, -1].map(s => pipe(top.map((p, i) => { const d = unit(sub(top[Math.min(12, i + 1)], top[Math.max(0, i - 1)])), U = unit(cross([0, 1, 0], d)), V = cross(d, U); return add(p, add(mul(U, R * Math.sin(s * 1.95)), mul(V, R * Math.cos(1.95)))); }), .0021, { seg: 6 }))]), 'glossBlack', { crease: 60 });
  } else put('CARBON_DARK', both([pipe(top, R, { seg }), pipe(all, .025, { seg })]), 'glossBlack', { crease: 60 });
  return out;
}
// Pieces of one surface in several colours: every corner gets the same normal in all of them, so the light runs on over the borders.
function together(parts) {
  const at = new Map(), key = (p, i) => [0, 1, 2].map(k => Math.round(p.positions[i + k] * 1e5)).join();
  for (const p of parts) for (let t = 0; t < p.indices.length; t += 3) { const v = [0, 1, 2].map(k => { const i = 3 * p.indices[t + k]; return p.positions.slice(i, i + 3); }), g = cross(sub(v[1], v[0]), sub(v[2], v[0])); for (let k = 0; k < 3; k++) { const q = key(p, 3 * p.indices[t + k]); at.set(q, add(at.get(q) || [0, 0, 0], g)); } }
  for (const p of parts) for (let i = 0; i < p.positions.length; i += 3) { const n = unit(at.get(key(p, i))); for (let k = 0; k < 3; k++) p.normals[i + k] = n[k]; }
  return parts;
}

// ---- floor, firewall, tunnel ---------------------------------------------------------------------------------------------------------
const FLOOR = .235;
// Tunnel: z, half width at the floor, half width on top, height.
const TUNNEL = [[-.800, .200, .150, .520], [-.640, .185, .140, .475], [-.480, .170, .128, .440], [-.335, .160, .120, .424], [-.120, .150, .114, .405], [.150, .145, .110, .390], [.450, .145, .110, .378], [.760, .150, .112, .372], [.960, .155, .115, .372]];
const tunnelTop = z => { const r = TUNNEL, i = clamp(r.findIndex(q => q[0] >= z), 1, r.length - 1), t = (z - r[i - 1][0]) / (r[i][0] - r[i - 1][0]); return lerp(r[i - 1][3], r[i][3], t); };
function tub(detail) {
  const near = detail === 'near', far = detail === 'far', out = [], put = (...a) => out.push(piece(...a)), n = pick(detail, 4, 2, 1);
  // ---- metal: floor, toe board and firewall in one, tunnel, kick panels, sills ----
  const long = [[.985, FLOOR], [.40, FLOOR], [-.10, FLOOR], [-.590, FLOOR], [-.640, .252], [-.760, .420], [-.798, .500], [-.804, .660], [-.804, .832]];
  put('FLOOR', sheet(long.map(([z, y]) => [-.748, -.40, -.16, .16, .40, .748].map(x => [x, y, z])), { out: (p => [0, 1, 1]) }), CREAM);
  const arch = ([z, a, b, h]) => { const pts = [[a, FLOOR - .004], [a - .004, FLOOR + .03], [b + .020, h - .045], [b, h - .012], [b - .030, h], [0, h + .004]], half = curve(pts, n); return [...half.map(([x, y]) => [x, y, z]), ...half.slice(0, -1).reverse().map(([x, y]) => [-x, y, z])]; };
  put('TUNNEL', loft(curve(TUNNEL, pick(detail, 3, 1, 1)).map(arch), { closed: false }).facing(p => [p[0], p[1] - .25, 0]), CREAM);
  const heights = [FLOOR - .004, .30, .42, .56, .70, .78, .84, .872], hinge = y => B.doorFrontZ(clamp(y, .3, .872)) - .006, latch = y => B.doorRearZ(clamp(y, .3, .872)) + .018;
  put('KICK_PANELS', both(sheet([0, .45, .8, 1].map(k => heights.map(y => [lerp(.742, .751, k), Math.min(y, lerp(.832, .872, smooth((k - .4) * 2))), lerp(-.806, hinge(y), k)])), { out: [-1, 0, 0] })), CREAM);
  // From there the jamb turns outwards to the skin, in front of the door and behind it.
  put('DOOR_JAMBS', both([sheet(heights.map(y => [[.751, y, hinge(y)], [.800, y, hinge(y) - .002], [Math.min(.86, B.onSkin(hinge(y), Math.max(.3, y))[0] - .020), y, hinge(y) - .006]]), { out: [0, 0, 1] }), sheet(heights.map(y => [[.752, y, latch(y)], [.800, y, latch(y) + .002], [Math.min(.86, B.onSkin(latch(y), Math.max(.3, y))[0] - .020), y, latch(y) + .006]]), { out: [0, 0, -1] })]), CREAM);
  // The sill below the door.
  put('DOOR_SILLS', both(sheet([-.606, -.30, .20, .728].map(z => [[.750, FLOOR - .004, z], [.750, .288, z], [.756, .297, z], [.806, .300, z]]), { out: [-1, .6, 0] })), CREAM);

  // ---- black carpet with a bound edge, cut round the tunnel, up the toe board ----
  const mat = (x0, x1, z0, z1, up) => { const rows = up ? [[z1, FLOOR], [lerp(z1, z0, .5), FLOOR], [z0, FLOOR], [-.630, .2520], [-.752, .4230], [-.783, .4850]] : [[z1, FLOOR], [z0, FLOOR]]; return { rows, x0, x1 }; };
  const mats = [mat(.190, .640, -.575, -.02, true), mat(.180, .640, .565, .960, false)], cloth = [], bound = [];
  for (const m of mats) {
    const xs = range(pick(detail, 5, 3, 2), i => lerp(m.x0, m.x1, i / pick(detail, 4, 2, 1))), up = m.rows.map(([z, y], i) => { const a = m.rows[Math.max(0, i - 1)], b = m.rows[Math.min(m.rows.length - 1, i + 1)], t = unit([0, b[1] - a[1], b[0] - a[0]]); return [0, -t[2], t[1]]; });
    const top = m.rows.map(([z, y], i) => xs.map(x => add([x, y, z], mul(up[i], .011)))); cloth.push(sheet(top, { out: [0, 1, .3] }));
    if (!far) { const line = [...top.map(r => r[0]), ...top.at(-1).slice(1, -1), ...top.slice().reverse().map(r => r.at(-1)), ...top[0].slice(1, -1).reverse()]; bound.push(tube(line.map(p => add(p, [0, -.0050, -.0008])), .0072, { seg: near ? 8 : 4, closed: true })); }
  }
  const pads = both(cloth); out.push(carpet('CARPET', pads, detail)); if (!far) put('CARPET_EDGE', both(bound), 'cloth');
  // ---- two conduits, brake pipe and wires on the tunnel, on the passenger's side, as in the photo ----
  if (!far) {
    const lay = (x, up, r, zs) => pipe(zs.map(z => [x + (z < -.6 ? (-.6 - z) * .3 : 0), tunnelTop(z) + r + .001 + up(z), z]), r, { soft: near ? 3 : 1, seg: near ? 9 : 5 }), zero = () => 0;
    put('CONDUITS', [lay(-.076, zero, .0085, [-.780, -.60, -.42, -.24, -.06, .020]), lay(-.097, z => -.004, .0085, [-.780, -.60, -.42, -.24, -.06, .020])], CREAM);
    put('CONDUIT_CLIPS', [-.62, -.44, -.16].flatMap(z => [block(.050, .0030, .012, move(-.0865, tunnelTop(z) + .0190, z), .001)]), 'polish');
    // Loom under the dashboard, seen past the pedals.
    put('LOOM', [pipe([[.60, .600, -.70], [.42, .575, -.74], [.24, .605, -.73], [.05, .600, -.70], [-.10, .615, -.66]], .0085, { soft: near ? 4 : 1, seg: near ? 8 : 4 }), pipe([[.55, .57, -.77], [.45, .50, -.775], [.40, .42, -.770]], .0060, { soft: near ? 4 : 1, seg: near ? 6 : 4 })], 'black');
    // The lower part of the column goes through the firewall in a round plate.
    const wall = facing([.3698, .575, -.7975], [0, .04, 1]); put('COLUMN_PLATE', spin([[0, .062], [.004, .060], [.012, .044], [.024, .034], [.024, .020]], near ? 24 : 10, wall), 'black');
    const s = screws('FIREWALL', detail); for (let i = 0; i < 4; i++) { const a = (45 + 90 * i) * RAD; s.add(chain(move(.052 * Math.cos(a), .052 * Math.sin(a), .0048), wall), .0040); } for (const m of [1, -1]) for (const [y, z] of [[.33, -.72], [.55, -.72], [.55, -.62], [.33, -.62]]) s.add(facing([m * .7455, y, z], [-m, 0, 0]), .0045); out.push(...s.pieces());
  }
  return out;
}

// ---- lever, boot, switch box, pedals ---------------------------------------------------------------------------------------------------
const PIVOT = [.025, .456, -.335];
function console_(detail) {
  const near = detail === 'near', far = detail === 'far', out = [], put = (...a) => out.push(piece(...a));
  // The boot under a frame with ten bolts. The frame is wide in the middle and narrow at both ends.
  const base = facing([0, tunnelTop(-.335) + .0045, -.335], [0, 1, .085], [0, 0, -1]), outer = S.rounded([[0, .150, .02], [.098, .058, .02], [.098, -.058, .02], [0, -.150, .02], [-.098, -.058, .02], [-.098, .058, .02]], pick(detail, 4, 2, 0)), inner = S.rounded([[0, .108, .016], [.070, .042, .016], [.070, -.042, .016], [0, -.108, .016], [-.070, -.042, .016], [-.070, .042, .016]], pick(detail, 4, 2, 0));
  put('SHIFT_FRAME', slab(outer, [inner], -.006, .0040, base, { back: false, edge: near ? .0012 : 0, step: .06 }), 'black');
  const m = pick(detail, 48, 20, 8), ray = (o, a) => { let best = .01; o.forEach((p, i) => { const q = o[(i + 1) % o.length], e = [q[0] - p[0], q[1] - p[1]], d = [Math.cos(a), Math.sin(a)], k = d[0] * e[1] - d[1] * e[0]; if (Math.abs(k) < 1e-12) return; const t = (p[0] * e[1] - p[1] * e[0]) / k, u = (p[0] * d[1] - p[1] * d[0]) / k; if (t > 0 && u > -1e-6 && u < 1 + 1e-6) best = Math.max(best, t); }); return best; };
  const folds = [[0, 1, 0], [.010, .93, .1], [.018, .74, 1], [.026, .60, -1], [.034, .47, 1], [.041, .36, -.35], [.048, .27, .1], [.054, .205, 0], [.066, .185, 0]];
  put('SHIFT_BOOT', loft(folds.map(([h, k, f]) => range(m, i => { const a = i / m * TAU, r = Math.max(.0125, ray(inner, a) * k * (1 + (near ? .055 * f * Math.sin(a * 5 + h * 90) : 0))), t = smooth(1 - k); return base([r * Math.cos(a) + PIVOT[0] * t, r * Math.sin(a), h]); })), { caps: false }), SEAT);
  if (!far) { const s = screws('SHIFT', detail, 'polish'); for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * TAU, r = (ray(outer, a) + ray(inner, a)) / 2; s.add(chain(move(r * Math.cos(a), r * Math.sin(a), .0042), base), .0046); } out.push(...s.pieces()); }

  // ---- the lever: drawn round the point it turns about, because the game moves it ----
  const lever = { slot: 'GEARSHIFT', at: PIVOT }, seg = pick(detail, 12, 7, 4), stick = [[0, -.030, .004], [0, .030, 0], [0, .090, -.006], [0, .135, .004], [0, .165, .012]];
  put('SHIFT_LEVER', pipe(stick, .0062, { soft: pick(detail, 4, 2, 1), seg }), 'chrome', lever);
  put('SHIFT_NECK', spin([[.026, .0250], [.034, .0225], [.044, .0130], [.056, .0088], [.058, .0060]], pick(detail, 18, 9, 6), p => [p[0], p[2], -p[1]]), 'black', lever);
  // The grip in side view, [forward is minus z, up]: a steel core with a wooden scale on each side.
  const grip = curve([[-.004, .150], [-.012, .176], [-.013, .202], [-.007, .226], [-.004, .246], [-.013, .259], [-.012, .270], [.004, .275], [.024, .270], [.034, .256], [.034, .236], [.030, .212], [.032, .188], [.030, .164], [.018, .150]], pick(detail, 4, 2, 1)), flank = (w0, w1, line, edge) => [1, -1].map(k => slab(line, [], w0, w1, k > 0 ? ([a, b, c]) => [c, b, a] : ([a, b, c]) => [-c, b, a], { back: false, edge, step: .02 }));
  put('SHIFT_GRIP', slab(grip, [], -.0065, .0065, ([a, b, c]) => [c, b, a], { step: .02 }), 'polish', lever); put('SHIFT_SCALES', flank(.0060, .0150, inset(S.ccw(grip), .0022), near ? .0050 : .003), 'brown', lever);
  if (near) put('SHIFT_RIVETS', [1, -1].flatMap(k => [[.010, .256], [.012, .172]].map(([z, y]) => spin([[.0145, .0040], [.0156, .0036], [.0160, .0020], [.0160, 0]], 12, facing([0, y, z], [k, 0, 0])))), 'polish', lever);

  // ---- the switch box between the seats ----
  const BOX = { z: .085, l: .250, w: .118, h: .070 }, tilt = 7, bx = -.006, top = tunnelTop(BOX.z), set = chain(turn('x', tilt), move(bx, top + BOX.h / 2 + .004, BOX.z));
  put('SWITCH_BOX', block(BOX.w, BOX.h, BOX.l, set, .004, near ? 2 : 1), 'glossBlack');
  if (!far) {
    // Reading direction on its lid: the driver sits at its left rear, so the rows run across the car.
    const lid = (x, z) => { const o = set([x, BOX.h / 2, z]), up = sub(set([0, 1, 0]), set([0, 0, 0])); return facing(o, up, [0, 0, -1]); }, shine = [], black = [], frames = [], reds = [], lamps = { ledGreen: [], ledBlue: [], ledRed: [], ledAmber: [] }, text = [];
    put('SWITCH_PLATE', slab(roundRect(BOX.w - .012, BOX.l - .012, .004, near ? 3 : 1), [], 0, .0016, lid(0, 0), { back: false, step: .1 }), 'black');
    // Front row: the red push button with its collar and three toggles; then five lit rockers in two rows, a covered toggle, a dial.
    { const e = chain(move(0, 0, .0016), lid(.036, -.092)); shine.push(spin([[-.0004, .0125], [.0040, .0120], [.0040, .0090]], near ? 20 : 9, e)); reds.push(spin([[.003, .0085], [.0110, .0085], [.0130, .0118], [.0180, .0122], [.0210, .0095], [.0222, 0]], near ? 20 : 9, e)); }
    for (const x of [.006, -.017, -.040]) { const e = chain(move(0, 0, .0016), lid(x, -.092)); shine.push(spin([[-.0004, .0078], [.0030, .0074], [.0030, .0050], [.0075, .0046], [.0075, .0024]], near ? 6 : 5, e), pipe([e([0, 0, .006]), e([0, .006, .0235])], t => .0019 + .0016 * t, { seg: near ? 9 : 5 })); }
    [['ledGreen', .036, -.044], ['ledBlue', .010, -.044], ['black', -.016, -.044], ['ledBlue', -.042, -.044], ['black', .036, .012], ['ledRed', .010, .012], ['black', -.016, .012], ['ledAmber', -.042, .012]].forEach(([c, x, z]) => {
      const e = chain(move(0, 0, .0016), lid(x, z)); frames.push(slab(roundRect(.0215, .0370, .0020, near ? 2 : 1), [roundRect(.0170, .0315, .0012, 1)], 0, .0032, e, { back: false }));
      black.push(plate([[-.0150, .0010], [.0150, .0010], [.0150, .0072], [.0010, .0036], [-.0150, .0060]].map(([a, b]) => [a, b]), .0162, { place: p => e([p[2] - .0081, p[0], p[1]]) }));
      if (lamps[c]) lamps[c].push(new Shape().add(plate(roundRect(.0105, .0062, .0010, near ? 2 : 1), .0010, { place: chain(turn('x', 13.5), move(0, .0085, .0053), e) })));
    });
    { const e = chain(move(0, 0, .0016), lid(.033, .078)); shine.push(spin([[-.0004, .0175], [.0030, .0170], [.0030, .0100]], near ? 24 : 10, e)); black.push(spin([[.0025, .0135], [.0140, .0125], [.0155, .0105], [.0155, 0]], near ? 18 : 8, e)); if (near) text.push(D.stroke([[0, .003], [0, .0115]], .0018).map(chain(move(0, 0, .0161), reading(e)))); }
    // The round sign of the main switch: white with a red ring, and the red key beside it.
    { const e = chain(move(0, 0, .0016), lid(-.012, .078)); text.push(new Shape().add(spin([[.0010, .0125], [.0010, 0]], near ? 24 : 10, e))); reds.push(spin([[-.0002, .0168], [.0016, .0165], [.0016, .0122], [.0008, .0120]], near ? 24 : 10, e)); if (near) black.push(D.word('1', .0140, { weight: .2 }).map(chain(move(0, 0, .0020), reading(e)))); }
    { const e = chain(move(0, 0, .0016), lid(-.043, .078)); shine.push(slab([[-.012, -.024], [.012, -.024], [.012, .010], [.005, .024], [-.005, .024], [-.012, .010]], [circle(.0052, near ? 14 : 6).map(([a, b]) => [a, b + .006])], 0, .0030, e, { step: .1 })); }
    if (near) for (const [t, x, z] of [['FUEL', .036, -.0180], ['FAN', .010, -.0180], ['IGN', -.016, -.0180], ['LAMP', -.042, -.0180], ['H2O', .036, .0380], ['AIR', .010, .0380], ['AUX', -.016, .0380], ['HORN', -.042, .0380], ['START', .036, -.0725]]) text.push(D.word(t, .0036, { weight: .16 }).map(chain(move(0, 0, .0028), reading(lid(x, z)))));
    put('SWITCH_STEEL', shine, 'polish'); put('SWITCH_BLACK', black, 'black'); put('SWITCH_FRAMES', frames, 'trim'); put('SWITCH_KNOBS', reds, 'red'); put('SWITCH_TEXT', text, 'white');
    for (const [c, l] of Object.entries(lamps)) put('SWITCH_' + c.slice(3).toUpperCase(), l, c, { lamp: 'glow' });
    // Side brackets with bolts, the plug of the wires at the front, and a small module with a red lamp ahead of it.
    const s = screws('BOX', detail, 'polish'); for (const x of [1, -1]) { for (const z of [-.085, .085]) s.add(chain(facing([x * BOX.w / 2, -.018, z], [x, 0, 0]), set), .0046); } if (near) for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) s.add(chain(move(x * .0485, z * .1145, .0016), lid(0, 0)), .0026, true); out.push(...s.pieces());
    const mod = chain(turn('y', 12), move(.052, tunnelTop(-.105) + .018, -.105)); put('SWITCH_MODULE', block(.044, .032, .060, mod, .005, near ? 2 : 1), 'black'); put('SWITCH_MODULE_LAMP', block(.010, .0030, .008, chain(move(0, .0170, .012), mod), .0008), 'ledRed', { lamp: 'glow' });
    put('SWITCH_WIRES', [pipe([[-.030, top + .030, -.036], [-.055, top + .036, -.090], [-.074, top + .034, -.170], [-.080, top + .046, -.260]], .0062, { soft: near ? 4 : 1, seg: near ? 8 : 4 }), pipe([[.012, top + .024, -.036], [.040, top + .022, -.062], [.050, top + .026, -.080]], .0040, { soft: near ? 4 : 1, seg: near ? 7 : 4 })], 'black');
  }
  return out;
}

function pedals(detail) {
  if (detail === 'far') return [];
  const near = detail === 'near', out = [], put = (...a) => out.push(piece(...a)), rubber = [], bright = [], arms = [], badge = [], seg = near ? 10 : 6;
  for (const [i, [x, y, z]] of [[.468, .345, -.475], [.365, .348, -.476]].entries()) {
    const e = facing([x, y, z], [0, .50, .87]), w = i ? .088 : .078, h = i ? .062 : .058;
    bright.push(slab(roundRect(w, h, .012, near ? 5 : 2), [roundRect(w - .010, h - .010, .008, near ? 5 : 2)], -.012, .0025, e, { edge: near ? .0010 : 0 }));
    rubber.push(slab(roundRect(w - .0095, h - .0095, .008, near ? 5 : 2), [], -.010, -.0010, e)); 
    if (near) for (let k = -3; k <= 3; k++) { const q = k * (h - .018) / 7; for (const s of i ? [-1, 1] : [0]) rubber.push(block(i ? (w - .050) / 2 : w - .018, .0034, .0030, chain(move(s * (w / 4 + .0085), q, .0002), e), .0008)); }
    if (i) badge.push(spin([[-.002, .0190], [.0022, .0185], [.0030, .0165], [.0014, .0150], [.0014, .0080], [.0026, .0070], [.0026, 0]], near ? 28 : 10, e));
    arms.push(tube(curve([[x, y - .004, z - .012], [x + .002, y + .080, z - .055], [x + .004, y + .190, z - .125], [x + .004, y + .285, z - .165]], near ? 4 : 1), .0085, { seg, flat: [.55, 1.25] }));
  }
  // The throttle is a tall plate in a bright frame that hangs on a thin rod.
  const g = facing([.263, .351, -.523], [0, .42, .91]), tall = roundRect(.054, .150, .006, near ? 4 : 2);
  bright.push(slab(tall, [roundRect(.0445, .1405, .004, near ? 4 : 2)], -.0070, .0022, g, { edge: near ? .0010 : 0, step: .06 })); rubber.push(slab(roundRect(.0450, .1410, .004, near ? 4 : 2), [], -.0060, -.0004, g, { step: .06 })); if (near) for (let k = -5; k <= 5; k++) rubber.push(block(.036, .0040, .0028, chain(move(0, k * .0115, .0006), g), .0008));
  arms.push(pipe([[.263, .400, -.553], [.255, .470, -.62], [.250, .560, -.68], [.250, .600, -.72]], .0055, { soft: near ? 4 : 1, seg }));
  put('PEDAL_FRAMES', bright, 'polish'); put('PEDAL_PADS', rubber, 'rubber'); put('PEDAL_BADGE', badge, 'polish'); put('PEDAL_ARMS', arms, 'black');
  put('PEDAL_BOX', [block(.180, .060, .070, move(.420, .638, -.655), .006), pipe([[.318, .630, -.643], [.522, .630, -.643]], .0090, { seg })], 'black');
  // Foot rest beside the clutch.
  const f = facing([.590, .345, -.640], [0, .62, .78]); put('FOOT_REST', slab(roundRect(.075, .190, .008, near ? 4 : 1), near ? range(10, i => circle(.0085, 12).map(([a, b]) => [a + (i % 2 ? .017 : -.017), b - .072 + Math.floor(i / 2) * .036])) : [], -.002, .0020, f, { step: .06 }), 'iron');
  return out;
}

// ---- doors ---------------------------------------------------------------------------------------------------------------------------
// The panel across: height, distance from the middle of the car.
const doorX = B.spline([[.300, .772], [.420, .778], [.600, .781], [.760, .786], [.840, .792], [.870, .797]]);
function doors(detail) {
  const near = detail === 'near', far = detail === 'far', out = [], put = (name, shape, finish, more) => out.push(piece(name, both(shape), finish, more)), X = y => doorX(y)[0];
  const front = y => B.doorFrontZ(clamp(y, .3, .86)) + .012, rear = y => B.doorRearZ(clamp(y, .3, .86)) + .004;
  const line = [...range(pick(detail, 12, 6, 3), i => { const y = lerp(.306, .856, i / pick(detail, 11, 5, 2)); return [front(y), y]; }), ...range(pick(detail, 12, 6, 3), i => { const y = lerp(.856, .306, i / pick(detail, 11, 5, 2)); return [rear(y), y]; })];
  const grid = d => [range(Math.round(1.4 / d), i => -.65 + i * d), range(Math.round(.6 / d), i => .30 + i * d)], [us, vs] = grid(pick(detail, .08, .16, .5));
  put('DOOR_PANELS', bare(M.fill(line, us, vs, (z, y) => [X(y), y, z], { out: [-1, 0, 0] })), 'lead');
  // Its edge has a thickness, and a round seal runs along the opening.
  put('DOOR_EDGES', M.strip(line.map(([z, y]) => [X(y), y, z]), line.map(([z, y]) => [X(y) + .020, y, z]), p => sub(p, [p[0], .58, .05]), true), 'black');
  // The top: a padded roll that ends at the glass.
  const zs = range(pick(detail, 22, 8, 3), i => lerp(front(.86) - .006, rear(.86) + .002, i / pick(detail, 21, 7, 2))), glass = z => B.house(z, .02)[0] - .0135, half = pick(detail, 7, 4, 3);
  put('DOOR_TOPS', sheet(zs.map(z => { const g = glass(z), b = B.inner(z)[1], P = curve([[X(.846) + .001, .846], [X(.846) - .012, .853], [X(.846) - .010, .868], [lerp(X(.85), g, .45), b + .002], [g, b + .004]], half - 1); const [ix, iy] = B.inner(z), x1 = Math.max(g + .003, ix - .007); return [...P, [x1, Math.min(b + .0025, iy - .0015)], [Math.max(x1 + .006, ix + .005), iy - .008]].map(([x, y]) => [x, y, z]); }), { out: [-1, .8, 0] }), LEATHER);
  if (far) return out;
  if (near) { const seam = d => { const l = zs.map(z => [X(.846) - .0125 + d, .8575, z]); return stitches(l, [-1, .2, 0], { lift: .0020 }); }; put('DOOR_STITCHES', seam(0), THREAD); }
  // ---- pull strap, latch, winder, screws ----
  const strap = [[.838, -.0030], [.800, -.0060], [.740, -.0170], [.690, -.0190], [.650, -.0150], [.622, -.0050], [.600, -.0030]].map(([y, d]) => [X(y) + d, y, .085]); put('PULL_STRAPS', ribbon(curve(strap, near ? 4 : 1), [-1, 0, 0], .034, .0032), 'red');
  const b = screws('DOOR', detail, 'polish'), on = (z, y, lift = 0) => m => facing([m * (X(y) - lift), y, z], [-m, 0, 0]);
  for (const m of [1, -1]) { for (const y of [.830, .606]) b.add(on(.085, y, .0062)(m), .0055); for (const [z, y] of [[-.55, .34], [-.30, .33], [0, .33], [.30, .33], [.60, .34], [.655, .52], [.645, .70], [-.565, .52], [-.545, .70]]) b.add(on(z, y)(m), .0042); }
  const e = facing([X(.668), .668, .430], [-1, 0, 0]); // the inner handle: a bright shell with a lever in it
  put('DOOR_HANDLES', [slab(roundRect(.098, .046, .008, near ? 4 : 2), [], 0, .0060, e, { back: false, edge: .0020 }), tube([[.030, .004, .008], [.022, .004, .020], [-.030, .002, .024], [-.052, .001, .021]].map(e), .0060, { seg: near ? 9 : 5, flat: [1.5, .7] })], 'chrome');
  const w = facing([X(.500), .500, -.215], [-1, 0, 0]); // the winder of the window: black arm with a knob
  put('DOOR_WINDERS', [spin([[0, .024], [.006, .023], [.012, .014], [.020, .012], [.020, 0]], near ? 20 : 8, w), tube([[0, 0, .016], [.004, .040, .020], [.010, .088, .026]].map(w), t => .0070 - .0015 * t, { seg: near ? 9 : 5, flat: [1.2, .7] }), spin([[0, .0070], [.004, .0110], [.018, .0120], [.024, .0095], [.024, 0]], near ? 14 : 6, chain(move(.010, .088, .026), w))], 'black');
  put('DOOR_LOCKS', spin([[-.004, .0036], [.018, .0036], [.021, .0052], [.030, .0050], [.032, .0030], [.032, 0]], near ? 12 : 6, facing([.8060, .8780, .560], [0, 1, 0], [0, 0, -1])), 'black');
  out.push(...b.pieces());
  put('DOOR_SEALS', tube([...line.slice(0, line.length / 2).map(([z, y]) => [X(y) - .002, y, z - .0075]), ...line.slice(line.length / 2).map(([z, y]) => [X(y) - .002, y, z + .0075])], .0085, { seg: near ? 7 : 4, closed: true }), 'rubber');
  return out;
}

// ---- behind the seats ------------------------------------------------------------------------------------------------------------------
const DECK = .600, END = 1.790;
function rear(detail) {
  const near = detail === 'near', far = detail === 'far', out = [], put = (...a) => out.push(piece(...a)), n = pick(detail, 3, 2, 1);
  // The sides: straight behind the door, then in over the wheel, up to the edge of the roof lining. z, x below, x and y of the shelf's edge.
  const wall = curve([[.716, .752, .752, .760], [.860, .748, .748, .768], [.965, .706, .712, .785], [1.050, .618, .636, .800], [1.200, .592, .612, .812], [1.380, .588, .608, .816], [1.600, .588, .608, .808], [END, .588, .608, .790]], n);
  put('REAR_SIDES', both(sheet(wall.map(([z, a, b, y]) => { const i = B.inner(z), t = [i[0] - .024, i[1] + .012]; const go = 1 - smooth((z - .716) / .16), at = (x, h) => [x, h, z + go * (B.doorRearZ(clamp(h, .3, .872)) + .018 - .716)]; return [at(a, FLOOR - .004), at(a, .30), at(a, .45), at(a, .60), at(lerp(a, b, .7), y - .05), at(b + .004, y - .012), at(b + .018, y), at(lerp(b, t[0], .6), lerp(y, t[1], .45)), at(t[0], t[1])]; }), { out: [-1, .4, 0] })), CREAM);
  // Riser and deck with carpet, a hinge across, and the wall in front of the boot.
  put('REAR_RISER', sheet([[FLOOR - .004, .985], [DECK - .02, .990], [DECK, 1.000]].map(([y, z]) => range(5, i => [lerp(-.720, .720, i / 4), y, z])), { out: [0, .2, -1] }), CREAM);
  out.push(carpet('REAR_DECK', sheet([.988, 1.20, 1.50, END].map(z => range(5, i => [lerp(-.720, .720, i / 4), DECK + .006, z])), { out: [0, 1, 0] }), detail));
  const skinY = (z, x) => B.house(z, x ? B.houseX(z, Math.abs(x)) : 5)[1];
  put('REAR_BULKHEAD', sheet([[DECK, END - .004], [.80, END - .004], [.945, END - .010]].map(([y, z]) => range(13, i => { const x = lerp(-.74, .74, i / 12); return [x, y > .9 ? skinY(1.782, x) - .009 : y, z]; })), { out: [0, 0, -1] }), PANEL);
  // Behind the bulkhead a black ledge, so nobody sees the backs of the body through the last slit under the rear glass.
  put('REAR_LEDGE', sheet([1.776, 1.815, 1.856].map((z, k) => range(13, i => { const x = lerp(-.72, .72, i / 12); return [x, skinY(z, x) - [.020, .023, .026][k], z]; })), { out: [0, 1, 0] }), PANEL);
  // Inner frame of the rear glass: from under the pane to the edge of the lining, because the printed border of the pane shows only from outside.
  { const { half: H, top, low } = B.lines.rearGlass, k = pick(detail, 9, 5, 3), way = [...range(k, i => [H, lerp(low + .02, top(H) + .02, i / (k - 1)), 1, 0]), ...range(2 * k - 1, i => { const x = lerp(H - .012, 0, i / (2 * k - 2)); return [x, top(x), i ? 0 : .7, i ? -1 : -.7]; })];
    put('REAR_FRAME', both(sheet([[-.016, .0075], [.004, .0140], [.034, .0310]].map(([o, d]) => way.map(([x, z, a, b]) => { const X = Math.max(0, x + a * o), Z = z + b * o; return [X, skinY(Z, X) - d, Z]; })), { out: [-.4, -1, .3] })), PANEL); }
  // The roof lining ends behind the side window. This piece goes on to the frame of the window and lies a little nearer to the skin.
  { const cut = [[.640, 1.170], [.680, 1.1575], [.735, 1.1465], [.768, 1.1285], [.790, 1.1025], [.808, 1.0625], [.824, 1.0155], [.8365, .972], [.8365, .952], [.822, .9355], [.790, .9245], [.740, .9135], [.690, .9015], [.700, .898]], back = [[.930, B.inner(.93)[1] + .004], [.912, 1.000], [.900, 1.130], [.720, 1.180]], turnIn = (z, y) => { const p = (a, b) => B.house(a, B.houseT(a, b)), o = p(z, y), n = unit(cross(sub(p(z + .004, y), o), sub(p(z, y + .004), o))), k = n[0] > 0 ? -.0165 : .0165; return add(o, mul(n, k)); };
    const line = [...curve(cut, pick(detail, 3, 1, 1)), ...back]; put('REAR_PILLARS', both(bare(M.fill(line, lines(line, 0, pick(detail, .04, .08, .2)), lines(line, 1, pick(detail, .04, .08, .2)), turnIn, { out: [-1, 0, 0] }))), PANEL); }
  if (!far) {
    put('DECK_HINGE', [block(1.150, .0040, .030, move(0, DECK + .0080, 1.300), .001), pipe([[-.579, DECK + .0110, 1.300], [.579, DECK + .0110, 1.300]], .0042, { seg: near ? 8 : 4 })], 'alu');
    const s = screws('REAR', detail); for (let i = -5; i <= 5; i++) for (const d of [-.010, .010]) if (near) s.add(facing([i * .105, DECK + .0100, 1.300 + d], [0, 1, 0]), .0026, true); for (const m of [1, -1]) for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) s.add(facing([m * (.545 + i * .034), DECK + .0140, 1.530 + j * .040], [0, 1, 0]), .0055); out.push(...s.pieces());
    put('STAY_FEET', both(block(.092, .008, .108, move(.545, DECK + .0100, 1.530), .002)), CREAM);
    // Red pull rings that open the deck.
    put('DECK_PULLS', [.26, -.26].map(x => ribbon(curve([[x, DECK + .008, 1.060], [x, DECK + .030, 1.045], [x, DECK + .034, 1.010], [x, DECK + .010, .986], [x, DECK - .030, .981]], near ? 4 : 1), [0, 1, -.4], .028, .003)), 'red');
  }
  return out;
}
// The mirror hangs on the bar over the windscreen.
function mirrorOnTop(detail) {
  if (detail === 'far') return [];
  const near = detail === 'near', at = chain(turn('x', 12), turn('y', -16), move(.012, 1.128, -.028)), o = roundRect(.215, .056, .022, near ? 6 : 2);
  return [piece('MIRROR_SHELL', [plate(o, .022, { bevel: .007, steps: near ? 3 : 1, place: chain(turn('y', 180), at) }), pipe([[.006, 1.140, -.044], [.002, 1.165, -.062], [0, 1.186, -.078]], .0052, { seg: near ? 9 : 5 }), block(.034, .012, .030, move(0, 1.1835, -.079), .003)], 'black'), piece('MIRROR_PANE', slab(inset(S.ccw(o), .004), [], .0002, .0016, at, { back: false, step: .3 }), 'mirrorGlass')];
}

module.exports = {
  build({ detail = 'near' } = {}) {
    return [...dashboard(detail), ...steering(detail), ...seats(detail), ...cage(detail), ...tub(detail), ...console_(detail), ...pedals(detail), ...doors(detail), ...rear(detail), ...mirrorOnTop(detail)].filter(p => p.indices.length);
  },
  GAUGES
};
