// Lamps and grille of the DMC-12: four square headlamps in their black field, the slatted grille with the three letters, indicators in the bumper,
// side markers in the rub strips, air inlet with wire mesh, tail lamps behind their black grid, plate lights, and the name pressed into the rear bumper.
// `lamp` on a part says which lamp of the car lights it (materials.json, "lights"). Places were read from the photos, see REFERENCE.md.
'use strict';
const T = require('../textures/shapes.js'), S = require('../shape/surface.js'), { stripTop, stripHeight } = require('../shape/lines.js'), B = require('./body.js'), U = require('../shape/under.js'), { Part, evenly } = require('../shape/mesh.js'), { spot, place, picture, tailLamp, TAIL_LAMP } = require('../textures/sheet.js');
const { lerp, clamp, range, Shape } = T, pick = (d, near, mid, far) => ({ near, mid, far })[d], open = { closed: true, caps: [false, false] };
const both = (name, material, shape, o) => { const s = Array.isArray(shape) ? new Shape().add(shape) : shape; return [T.part(name + '_L', material, s, o), T.part(name + '_R', material, s.map(T.mirror), o)]; };

// Lays a shape on a curved surface: every corner goes through f. (Shape.map is for straight moves only.)
const bend = (s, f) => { const o = new Shape(); o.t = s.t.map(([a, b, c, ...uv]) => [f(a), f(b), f(c), ...uv]); return o; };

// ---- front ----------------------------------------------------------------------------------------------------------------------------
// The four lamps stand nearly upright: 5 to 6 cm behind the edge of the ledge below them, their upper edges flush with the edge above.
const RIM = [[0, -2.004], [0.30, -1.9935], [0.385, -1.9865], [0.553, -1.9695], [0.732, -1.9395], [0.80, -1.927]], rimZ = x => { let i = 1; while (i < RIM.length - 1 && RIM[i][0] < x) i++; const [a, b] = [RIM[i - 1], RIM[i]]; return lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0])); };
const lampZ = (x, y) => rimZ(Math.abs(x)) - 0.137 * (0.660 - y), LAMPS = [[0.385, 0.546], [0.560, 0.732]], LOW = 0.556, TOP = 0.658;
const skinZ = (x, y) => (S.front(x, y) || [0, 0, -1.94])[2];
function headlamps(d) {
  const far = d === 'far', out = [], bowls = [], rims = [], panes = [], n = pick(d, 5, 2, 1);
  for (const [a, b] of LAMPS) {
    const cx = (a + b) / 2, cy = (LOW + TOP) / 2, w = b - a, h = TOP - LOW, ring = (q, dz) => T.roundRect(w - 2 * q, h - 2 * q, Math.max(0.003, 0.013 - q), n).map(([x, y]) => [cx + x, cy + y, lampZ(cx + x, cy + y) + dz]);
    const dome = (q, dz, k) => ring(q, 0).map(p => { const x = lerp(cx, p[0], k), y = lerp(cy, p[1], k); return [x, y, lampZ(x, y) + dz]; });
    if (far) { bowls.push(T.loft([ring(0.004, 0), dome(0.004, -0.002, 0.01)], open).facing([0, 0, -1])); rims.push(T.loft([ring(0, 0.03), ring(0, -0.001), ring(0.004, 0)], open).facing(p => [p[0] - cx, p[1] - cy, -0.02])); continue; }
    // Thin bright bezel with a black step round it, the picture of bowl and ribs a little behind, and a clear ribbed glass in front.
    rims.push(T.loft([ring(0.0012, 0.012), ring(0.0012, -0.0004), ring(0.0020, -0.0016), ring(0.0036, -0.0019), ring(0.0046, -0.0010), ring(0.0048, 0.006)], open).facing(p => [p[0] - cx, p[1] - cy, -0.03]));
    bowls.push(T.loft([1, 0.5].map(k => dome(0.0046, 0.0045, k)), { closed: true, caps: [false, true] }).facing([0, 0, -1]));
    if (d === 'near') { const nx = 61, ny = 7, x0 = a + 0.0050, x1 = b - 0.0050, y0 = LOW + 0.0050, y1 = TOP - 0.0050; panes.push(T.sheet(range(ny, j => range(nx, i => { const u = i / (nx - 1), v = j / (ny - 1), x = lerp(x0, x1, u), y = lerp(y0, y1, v), e = Math.min(1, 14 * Math.min(u, 1 - u, 2 * v, 2 - 2 * v)), rib = 0.0007 * Math.cos(u * 15 * 2 * Math.PI); return [x, y, lampZ(x, y) + 0.0010 - e * (0.0030 + 0.0020 * (1 - (2 * u - 1) ** 2) * (1 - (2 * v - 1) ** 2) + rib)]; })), { out: [0, 0, -1] })); }
  }
  const at = p => { const x = Math.abs(p[0]), [a, b] = x > 0.553 ? LAMPS[1] : LAMPS[0]; return place('headlamp', clamp((b - x) / (b - a), 0, 1), clamp((TOP - p[1]) / (TOP - LOW), 0, 1)); };
  out.push(...both('HEADLAMP', 'lamp_white', bowls, { crease: 60, uv: at, lamp: 'head' }), ...both('HEADLAMP_RIM', 'chrome', rims, { crease: 40, uv: spot('polish') }));
  if (panes.length) out.push(...both('HEADLAMP_GLASS', 'glass', panes, { crease: 75, uv: p => [p[0], p[1]] }));
  return out;
}
// A place beside a point of an opening's edge: a metres towards the middle of the opening, b metres below the skin.
const inside = (l, mid) => (p, i) => { const n = S.normal(...p), t = T.unit(T.sub(l[Math.min(l.length - 1, i + 1)], l[Math.max(0, i - 1)])); let q = T.unit(T.cross(n, t)); if (T.dot(q, T.sub(mid, p)) < 0) q = T.mul(q, -1); return (a, b) => { const r = T.add(T.add(p, T.mul(q, a)), T.mul(n, -b)); INWARD.set(r, q); return r; }; }, INWARD = new Map();
function field(d) { // the black box behind lamps and grille
  const nx = pick(d, 24, 12, 6), ys = [0.5360, 0.56, 0.60, 0.64, 0.655, 0.6640], P = new Part('LAMP_PAN', 'plastic', { uvOf: spot('dark') });
  const panZ = (x, y) => Math.max(lampZ(x, y) + 0.008, skinZ(x, clamp(y, 0.553, 0.664)) + (y > 0.65 || x > 0.70 ? 0.018 : 0.03)), rows = ys.map(y => range(nx + 1, i => { const x = lerp(0, 0.748, i / nx); return P.add([x, y, panZ(x, y)], [0, 0, -1]); }));
  for (let j = 1; j < rows.length; j++) P.strip(rows[j - 1], rows[j]);
  // Walls: a black liner over the turned-in edge of the nose, then on to the back.
  const l = evenly(B.lampC, pick(d, 0.015, 0.05, 0.12), false), inward = inside(l, [0.35, 0.607, -2.0]), a = l.map((p, i) => inward(p, i)(0.0010, 0.0026)), b = l.map((p, i) => inward(p, i)(0.0012, 0.0095)), c = b.map(p => [p[0], p[1], Math.max(p[2] + 0.002, panZ(p[0], p[1]) + 0.004)]); c.forEach((p, i) => INWARD.set(p, INWARD.get(b[i]))); if (d !== 'far') U.wall(P, a, b, p => INWARD.get(p)); U.wall(P, b, c, p => INWARD.get(p));
  return P.both();
}
// Eleven black slats, one over the other, right behind the skin. They end in the open beside the inner lamps, so their ends show as steps.
const HALF = 0.3735, SLATS = 11;
function grille(d) {
  if (d === 'far') return [T.part('GRILLE', 'plastic', T.sheet(range(3, j => range(9, i => { const x = lerp(-HALF, HALF, i / 8), y = lerp(0.557, 0.661, j / 2); return [x, y, skinZ(x, y) + 0.004]; })), { out: [0, 0, -1] }), { crease: 60, uv: spot('grille') })];
  const nx = pick(d, 20, 8), pitch = (0.6625 - 0.5545) / SLATS, slats = [], cut = d === 'near' ? [[-0.0040, 0.030], [-0.0040, 0.0030], [-0.0034, 0.0014], [-0.0020, 0.0004], [0.0004, 0], [0.0020, 0.0008], [0.0030, 0.0030], [0.0040, 0.030]] : [[-0.0040, 0.030], [-0.0036, 0.0014], [0.0008, 0], [0.0040, 0.030]];
  for (let k = 0; k < SLATS; k++) { const y = 0.5545 + pitch * (k + 0.5); slats.push(T.loft(range(nx + 1, i => { const x = lerp(-HALF, HALF, i / nx), z = Math.min(skinZ(x, clamp(y, 0.5585, 0.657)) + 0.0035, lampZ(Math.abs(x), y) - 0.004); return cut.map(([dy, dz]) => [x, y + dy, z + dz]); }), { closed: true, caps: true }).solid()); }
  const back = T.sheet(range(3, j => range(9, i => { const x = lerp(-HALF, HALF, i / 8), y = lerp(0.552, 0.664, j / 2); return [x, y, skinZ(x, clamp(y, 0.5585, 0.657)) + 0.020]; })), { out: [0, 0, -1] }), ends = [-1, 1].map(s => T.loft([[0.552], [0.664]].map(([y]) => [0.019, 0.05].map(dz => [s * (HALF - 0.004), y, skinZ(HALF, clamp(y, 0.5585, 0.657)) + dz])), { closed: false }).facing([s, 0, 0]));
  return [T.part('GRILLE', 'plastic', slats, { crease: 50, uv: spot('black') }), T.part('GRILLE_BACK', 'plastic', [back, ...ends], { crease: 40, uv: spot('dark') })];
}
// The three letters: square blocks with round slots. The first is the last one turned over. Outlines in units of the letter height, from the lower left corner.
const arc = (cx, cy, r, a0, a1, n) => range(n + 1, i => { const a = lerp(a0, a1, i / n) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
function letter(kind, n) {
  const r = 0.17, corner = (x, y, a, q = r) => arc(x, y, q, a, a + 90, n);
  if (kind === 'C') { const w = 1.44; return [...corner(r, r, 180), ...corner(w - 0.07, 0.07, 270, 0.07), [w, 0.31], ...arc(0.58, 0.49, 0.18, 270, 90, n * 2), [w, 0.67], ...corner(w - 0.07, 0.93, 0, 0.07), ...corner(r, 1 - r, 90)]; }
  const w = 1.64, leg = 0.40, s = (w - 3 * leg) / 2; return [[0, 0], [leg, 0], ...arc(leg + s / 2, 0.52, s / 2, 180, 0, n * 2), [leg + s, 0], [2 * leg + s, 0], ...arc(2 * leg + 1.5 * s, 0.52, s / 2, 180, 0, n * 2), [w - leg, 0], [w, 0], ...corner(w - r, 1 - r, 0), ...corner(r, 1 - r, 90)];
}
function badge(d) {
  const h = 0.0355, y0 = 0.5905, n = pick(d, 4, 2, 1), C = letter('C', n), Mm = letter('M', n), wC = 1.44, wM = 1.64, gap = 0.23, x0 = -(2 * wC + wM + 2 * gap) / 2, shapes = [[C.map(([x, y]) => [x0 + wC - x, y]), 0], [Mm.map(([x, y]) => [x0 + wC + gap + x, y]), 0], [C.map(([x, y]) => [x0 + wC + 2 * gap + wM + x, y]), 0]];
  // Read from the front, the first letter stands on the car's right.
  const at = ([a, b, w]) => { const x = a * h, y = y0 + b * h; return [x, y, skinZ(0, 0.6) + (skinZ(x, 0.6) - skinZ(0, 0.6)) + 0.0085 * (y - 0.6) / 0.06 + 0.0030 - w]; };
  return [T.part('BADGE', 'chrome', shapes.map(([o]) => bend(T.plate(o, 0.0055, { back: false }), at).facing([0, 0, -1])), { crease: 40, uv: spot('alu') })];
}
// Indicator: a ribbed amber lens in the outer part of its recess (parts/body.js makes the tray), 1 cm behind the bumper.
function indicators(d) {
  const [x0, x1, y0, y1] = [0.542, 0.6375, 0.4470, 0.5010], z = (x, y, q) => skinZ(x, 0.47) + 0.011 + q, nx = pick(d, 9, 4, 1);
  const face = T.sheet([y0, y0 + 0.003, y1 - 0.003, y1].map((y, j) => range(nx + 1, i => { const x = lerp(x0, x1, i / nx); return [x, y, z(x, y, j === 0 || j === 3 ? 0.002 : 0)]; })), { out: [0, 0, -1] }), ring = q => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => [x, y, z(x, y, q)]);
  const out = both('TURN_LENS', 'lamp_amber', d === 'far' ? face : [face, T.loft([ring(0.002), ring(0.032)], open).facing(p => [p[0] - 0.59, p[1] - 0.474, 0])], { crease: 40, uv: picture('turnLens', p => [(x1 - Math.abs(p[0])) / (x1 - x0), (y1 - p[1]) / (y1 - y0)]), lamp: 'side' }); return out;
}
// Markers in the rub strips: the same section as the strip, a little flatter. The rear ones shine with the tail lamps but have a lamp name of their
// own, because build-body.js puts the glow in the middle of everything called tail, and the markers pulled it off the lamps.
function markers(d) {
  const section = d === 'near' ? B.SECTION : B.SECTION.filter((_, i) => [0, 3, 5, 8].includes(i)), one = (name, material, area, lamp, a, b) => { const P = new Part(name, material, { uvOf: p => place(area, clamp((p[2] - a) / (b - a), 0, 1), clamp((stripTop(p[2]) - p[1] + 0.0005) / (stripHeight(p[2]) + 0.001), 0, 1)), lamp }); return B.strip(P, a, b, { h: pick(d, 0.03, 0.12, 0.3), section, out: 0.92 }).both(); };
  return [...one('MARKER_FRONT', 'lamp_amber', 'markerFront', 'side', -1.7925, -1.5805), ...one('MARKER_REAR', 'lamp_red', 'markerRear', 'marker', 1.6660, 1.8845)];
}
function inlet(d) { // wire mesh 3 cm behind the opening in the spoiler, with black walls to it; far away a larger mesh close behind it and no walls
  const z = x => skinZ(x, 0.30) + (d === 'far' ? 0.010 : 0.032), nx = pick(d, 8, 4, 2), o = d === 'far' ? 0.03 : 0, mesh = T.sheet([0.255 - o / 2, 0.357 + o / 2].map(y => range(nx + 1, i => { const x = lerp(0, 0.508 + o, i / nx); return [x, y, z(x)]; })), { out: [0, 0, -1] }), out = both('INLET_MESH', 'plastic', mesh, { uv: picture('grille', p => [Math.min(1, Math.abs(p[0]) / 0.508), clamp((0.357 - p[1]) / 0.102, 0, 1)]) });
  if (d === 'far') return out; const P = new Part('INLET_WALL', 'plastic', { uvOf: spot('black') }), l = evenly(B.mouthC, 0.03, false), inward = inside(l, [0.2, 0.306, -1.89]), a = l.map((p, i) => inward(p, i)(0.0008, 0.0036)); U.wall(P, a, a.map(p => [p[0], p[1], z(p[0]) + 0.001]), p => [0.2 - p[0], 0.306 - p[1], 0]); return [...out, ...P.both()];
}

// ---- tail -----------------------------------------------------------------------------------------------------------------------------
const REF = S.rear(0, 0.69)[2], back = (x, y, q = 0) => [x, y, S.rear(0, clamp(y, 0.62, 0.86))[2] + S.rear(clamp(Math.abs(x), 0, 0.75), 0.69)[2] - REF - q], SPLIT = 0.2735, OUT = [0, 0.11, 1];
// The part of an outline inside a box (cut along one side after the other).
function clip(o, [x0, x1, y0, y1]) { for (const [k, v, s] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) { const n = []; o.forEach((p, i) => { const q = o[(i + 1) % o.length], a = (p[k] - v) * s, b = (q[k] - v) * s; if (a >= 0) n.push(p); if (a * b < 0) n.push(T.mix(p, q, a / (a - b))); }); o = n; if (!o.length) return o; } return o; }
const clean = o => { let l = o.filter((p, i) => Math.hypot(...T.sub([...p, 0], [...o[(i + 1) % o.length], 0])) > 0.0012); l = l.filter((p, i) => { const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length]; return Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) > 2e-7; }); return l; };
let windows = null;
function tailWindows() { // [outline, kind, column] of each window. The outermost ones follow the slanted end of the frame.
  if (windows) return windows; const field = T.ccw(clean(B.tailC.map(p => [p[0], p[1]]))), room = T.inset(field, 0.0125), out = [];
  TAIL_LAMP.columns.forEach(([a, b, kind], c) => TAIL_LAMP.rows.forEach(([top, low]) => { const o = clean(clip(room, [a, c === 5 ? 0.80 : b, low, top])); if (o.length > 2 && Math.abs(o.reduce((s, p, i) => { const q = o[(i + 1) % o.length]; return s + p[0] * q[1] - p[1] * q[0]; }, 0)) > 1.6e-4) out.push([T.ccw(o), kind, c]); }));
  return windows = { list: out, field };
}
const flatPart = (name, material, more) => new Part(name, material, more);
function tail(d) {
  const far = d === 'far', { list, field } = tailWindows(), out = [], h = pick(d, 0.05, 0.10, 0.25), F = flatPart('TAIL_FRAME', 'plastic', { uvOf: spot('black') }), at = q => (x, y) => back(x, y, q);
  const lens = { red: flatPart('TAIL_RED', 'lamp_red', { uvOf: tailLamp, lamp: 'tail' }), brake: flatPart('TAIL_BRAKE', 'lamp_red', { uvOf: tailLamp, lamp: 'brake' }), clear: flatPart('TAIL_CLEAR', 'lamp_white', { uvOf: tailLamp, lamp: 'reverse' }), amber: flatPart('TAIL_AMBER', 'lamp_amber', { uvOf: tailLamp, lamp: 'none' }) }, kindOf = (kind, c) => kind === 'red' && c === 2 ? 'brake' : kind;
  for (const [o, kind, c] of list) U.flat(lens[kindOf(kind, c)], o, at(far ? 0.003 : 0.0100), T.unit(OUT), 0.08);
  U.flat(F, T.ccw(clean(clip(field, [SPLIT + 0.0010, 0.80, 0.6, 0.9]))), at(0.0050), T.unit(OUT), h, far ? [] : list.map(([o]) => o));
  U.flat(F, T.ccw(clean(clip(field, [0, SPLIT - 0.0010, 0.6, 0.9]))), at(0.0075), T.unit(OUT), h);
  if (!far) {
    const edge = (o, a, b) => U.wall(F, o.map(p => back(p[0], p[1], a)), o.map(p => back(p[0], p[1], b)), p => { const c = o.reduce((s, q) => [s[0] + q[0] / o.length, s[1] + q[1] / o.length], [0, 0]); return [c[0] - p[0], c[1] - p[1], 0]; }, true);
    for (const [o] of list) edge(o, 0.0050, 0.0108);
    U.flat(F, clean(field.map(p => p)), at(0.0165), T.unit(OUT), 0.12); // dark ground behind the joint between lamp and middle panel
    // Middle panel: raised squares in three rows, as wide as the lamp's windows. Screws along the edges of the lamp frame.
    const tiles = []; for (const [a, b] of [[0.0025, 0.0830], [0.0900, 0.1720], [0.1790, 0.2640]]) for (const [top, low] of TAIL_LAMP.rows) tiles.push(bend(T.plate([[a, low], [b, low], [b, top], [a, top]], 0.0030, { bevel: 0.0008, back: false }), ([x, y, w]) => back(x, y, 0.0080 - w)).facing([0, 0, 1])); out.push(...both('TAIL_TILES', 'plastic', tiles, { crease: 30, uv: spot('black') }));
    if (d === 'near') { const screws = []; for (const x of [0.300, 0.420, 0.520, 0.640]) for (const y of [0.8290, 0.6745]) screws.push(bend(T.lathe([[0, 0.0034], [0.0012, 0.0030], [0.0017, 0.0018], [0.0012, 0]], 10), ([w, a, b]) => back(x + a, y + b, 0.0050 - w)).facing([0, 0, 1])); out.push(...both('TAIL_SCREWS', 'plastic', screws, { crease: 40, uv: spot('shell') })); }
  }
  // Two lights hanging over the number plate.
  const lampBox = T.loft([[0.848, -0.004], [0.848, 0.022], [0.838, 0.024], [0.828, 0.017], [0.826, -0.004]].map(([y, w]) => [0.104, 0.159].map(x => back(x, y, -w))), { closed: false }).facing([0, 0, 1]), ends = [0.104, 0.159].map((x, i) => { const s = new Shape(), q = [[0.848, -0.004], [0.848, 0.022], [0.838, 0.024], [0.828, 0.017], [0.826, -0.004]].map(([y, w]) => back(x, y, -w)); for (let k = 1; k < 4; k++) s.tri(q[0], q[k], q[k + 1]); return s.facing([i ? 1 : -1, 0, 0]); });
  out.push(...both('PLATE_LIGHT_CASE', 'plastic', [lampBox, ...ends], { crease: 30, uv: spot('black') }), ...both('PLATE_LIGHT', 'lamp_white', T.sheet([[0.8268, 0.001], [0.8270, 0.014]].map(([y, w]) => [0.108, 0.155].map(x => back(x, y - 0.0008, -w))), { out: [0, -1, 0] }), { uv: picture('plateLight', p => [(Math.abs(p[0]) - 0.108) / 0.047, 0.5]), lamp: 'side' }));
  for (const P of [F, ...Object.values(lens)]) out.push(...P.both()); return out;
}
// The name pressed into the rear bumper: a shallow frame with block letters, black on black. Our own letters in the manner of the badge.
function name(d) {
  if (d !== 'near') return []; const h = 0.0330, y0 = 0.5140, X0 = 0.733, at = ([x, y, w]) => { const p = S.rear(X0 - x, y), n = S.normal(...p); return T.add(p, T.mul(n, w)); }, n = 3, r = 0.16, w = 1.24, s = 0.31, shapes = [], R = (x0, y0, x1, y1, q = r) => { const k = [q].flat(), [a, b, c, e] = k.length > 1 ? k : [q, q, q, q]; return [...arc(x0 + a, y0 + a, a, 180, 270, n), ...arc(x1 - b, y0 + b, b, 270, 360, n), ...arc(x1 - c, y1 - c, c, 0, 90, n), ...arc(x0 + e, y1 - e, e, 90, 180, n)]; };
  // Each letter: rounded bars laid together (corner radii: lower left, lower right, upper right, upper left).
  const G = { D: [R(0, 0, w, s, [0.05, r, 0.01, 0.05]), R(w - 0.38, 0, w, 1, [0.01, r, r, 0.01]), R(0, 1 - s, w, 1, [0.05, 0.01, r, 0.05])], e: [R(0, 0, 0.36, 1, [r, 0.01, 0.01, r]), R(0, 0, w, 0.27, [r, 0.05, 0.05, 0.01]), R(0, 0.40, w, 0.62, [0.01, 0.05, 0.01, 0.01]), R(0, 0.77, w, 1, [0.01, 0.01, r, r]), R(w - 0.34, 0.40, w, 1, [0.01, 0.05, r, 0.01])], L: [R(0, 0, 0.42, 1, [r, 0.01, 0.05, r]), R(0, 0, w, s, [r, 0.05, 0.05, 0.01])], o: [R(0, 0, 0.36, 1, [r, 0.01, 0.01, r]), R(w - 0.36, 0, w, 1, [0.01, r, r, 0.01]), R(0, 0, w, s, [r, r, 0.01, 0.01]), R(0, 1 - s, w, 1, [0.01, 0.01, r, r])], r: [R(0, 0, 0.42, 1, [0.05, 0.05, 0.01, r]), R(0, 1 - s, w * 0.9, 1, [0.01, 0.05, r, r])], a: [R(w - 0.36, 0, w, 1, [0.01, 0.05, r, 0.01]), R(0, 0, w, 0.24, [r, 0.05, 0.01, 0.01]), R(0, 0, 0.34, 0.60, [r, 0.01, 0.01, r]), R(0, 0.38, w, 0.60, [0.01, 0.01, 0.01, r]), R(0, 0.75, w, 1, [0.05, 0.01, r, 0.05])], n: [R(0, 0, 0.40, 1, [0.05, 0.05, 0.01, r]), R(w - 0.40, 0, w, 1, [0.05, 0.05, r, 0.01]), R(0, 1 - s, w, 1, [0.01, 0.01, r, r])] };
  let x = 0; for (const c of 'DeLorean') { for (const o of G[c]) shapes.push(bend(T.plate(o, 0.0011, { back: false }), ([a, b, z]) => at([x + a * h, y0 + b * h, z + 0.0002])).facing([0, 0, 1])); x += (c === 'r' ? 0.9 * w : w) * h + (c === 'e' && x < 0.1 ? 0.012 : 0.0065); }
  const W = x - 0.0065, line = (a, b, q) => bend(T.plate([[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]], q, { back: false }), at).facing([0, 0, 1]), m = 0.010, t = 0.0022, frame = [line([-m, y0 - m], [W + m, y0 - m + t], 0.0008), line([-m, y0 + h + m - t], [W + m, y0 + h + m], 0.0008), line([-m, y0 - m], [-m + t, y0 + h + m], 0.0008), line([W + m - t, y0 - m], [W + m, y0 + h + m], 0.0008)];
  return [T.part('REAR_NAME', 'plastic', [...shapes, ...frame], { crease: 30, uv: spot('shell') })];
}

const cache = new Map();
function build({ detail = 'near' } = {}) { if (!cache.has(detail)) cache.set(detail, [...headlamps(detail), ...field(detail), ...grille(detail), ...badge(detail), ...indicators(detail), ...markers(detail), ...inlet(detail), ...tail(detail), ...name(detail)]); return cache.get(detail); }
module.exports = { build, tailWindows, letter };
