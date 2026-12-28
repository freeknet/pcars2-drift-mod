// F40 kit, rear wing: a full-width carbon wing with a flap, one tier above the stock LM wing, carried by two swept fins in body colour.
// The F40's own wing is a hoop that grows out of its rear fenders. Ours repeats that at the width of the new body: each fin leaves the crest
// of our rear fender almost flat, sweeps up and back and leans outwards, and is the end plate of both tiers. Original shapes only.
'use strict';
const { lib } = require('./rear.js'), flares = require('./flares.js');
const { table, corners, inset, plate, cutAt, mapped, track, lengths, loft, kit, screws, spots, bake, rad, lerp, norm, sub, dot, cross } = lib;

const SPAN = 1.040, CANT = 0.10, NECK = 0.490;  // x of the fins at y 1.08, how far they lean out per metre upwards; x of the necks, just outside the louvred engine cover
const FOLD = [1.50, 1.60], DROP = 0.16;          // the painted deck under the feet, by z; it also falls 0.16 m per metre outwards
const DECK = table([[1.40, 0.846], [FOLD[0], 0.8285], [FOLD[1], 0.8105], [1.69, 0.796]]); // our estimate, see standin.js; the collision shape is up to 30 mm lower
const upright = x => (u, v, w) => [x + w, v, u]; // sheet drawn in (z, y), standing at x

// Downforce aerofoil with its nose at (z0, y0), tail raised by deg. at(t, off): point (z, y) at part t of the chord, off metres above
// the upper skin. loop(n): the closed outline.
function section(z0, y0, c, deg, thick, camber) {
  const cos = Math.cos(rad(deg)), sin = Math.sin(rad(deg));
  const skin = (t, s) => { const h = 5 * thick * (0.2969 * Math.sqrt(t) - 0.126 * t - 0.3516 * t * t + 0.2843 * t ** 3 - 0.1036 * t ** 4) + t * 0.0012 / c, p = 0.42, m = t < p ? camber / p ** 2 * (2 * p * t - t * t) : camber / (1 - p) ** 2 * (1 - 2 * p + 2 * p * t - t * t), Z = t * c, Y = (s * h - m) * c; return [z0 + Z * cos - Y * sin, y0 + Z * sin + Y * cos]; };
  const at = (t, off = 0) => { const p = skin(t, 1), a = skin(Math.max(0, t - 1e-4), 1), b = skin(t + 1e-4, 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] - off * (b[1] - a[1]) / l, p[1] + off * (b[0] - a[0]) / l]; };
  const loop = n => { const T = Array.from({ length: n + 1 }, (_, i) => (1 - Math.cos(Math.PI * i / n)) / 2); return [...[...T].reverse().map(t => skin(t, 1)), ...T.slice(1).map(t => skin(t, -1))]; };
  return { at, loop };
}
const MAIN = section(1.873, 1.332, 0.318, 8, 0.140, 0.095), FLAP = section(2.169, 1.390, 0.125, 30, 0.13, 0.06), LOW = section(1.785, 1.100, 0.285, 12, 0.115, 0.05);

// Fin outline: front and rear edge as [z, y], one pair per level from the fender up. The level at the foot is laid on the fender itself.
const NOSE = [[1.320, 0.862], [1.500, 0.892], [1.645, 0.972], [1.750, 1.090], [1.825, 1.230], [1.874, 1.352], [1.904, 1.435], [1.927, 1.478], [1.978, 1.500]];
const TAIL = [[1.815, 0.855], [1.890, 0.925], [1.990, 1.015], [2.105, 1.112], [2.212, 1.225], [2.280, 1.342], [2.310, 1.448], [2.304, 1.500], [2.262, 1.521]];
const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
function curve(P) { return v => { const x = Math.min(1, Math.max(0, v)) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(x)), t = x - i, [a, b, c, d] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]]; return b.map((q, k) => q + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * q + 4 * c[k] - d[k] + t * (3 * (q - c[k]) + d[k] - a[k])))); }; }
// The rear fender's top: crest(z) gives the crest's x, top(z, x) the height of the skin.
function shoulder(stance) {
  const F = flares.fender(flares.SHAPES.rear, stance.rear), rows = Array.from({ length: 61 }, (_, i) => { const u = F.seam * (0.60 + 0.40 * i / 60); return [...[0.5, 0.75].map(w => F.at(u, 'shoulder', w).p), ...[0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1].map(w => F.at(u, 'top', w).p)]; });
  const across = z => { const i = Math.max(1, rows.findIndex(r => r[2][2] > z)), [a, b] = [rows[i - 1], rows[i]]; return a.map((p, k) => { const t = (z - p[2]) / (b[k][2] - p[2]); return p.map((q, j) => lerp(q, b[k][j], t)); }); };
  return { crest: z => across(z)[1][0], top: (z, x) => { const c = across(z), i = Math.min(c.length - 1, Math.max(1, c.findIndex(p => p[0] < x))), [a, b] = [c[i - 1], c[i]]; return lerp(a[1], b[1], Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])))); } };
}
function fins(stance) { // the middle plane of the left fin: x at (z, y)
  const { crest, top } = shoulder(stance), foot = z => Math.min(1.030, crest(z) - 0.022), x = (z, y) => lerp(foot(Math.min(z, 1.90)), SPAN + CANT * (y - 1.08), smooth((y - 0.85) / 0.30));
  const A = curve(NOSE), B = curve(TAIL), base = (v, s) => [0, 1].map(k => lerp(A(v)[k], B(v)[k], s)), at = (v, s) => { const [z, y] = base(v, s), [z0, y0] = base(0, s); return [z, y + (top(z0, foot(z0)) - 0.004 - y0) * (1 - Math.min(1, v / 0.22)) ** 2]; };
  return { x, at, front: A, tail: B, foot, top };
}

function build({ stance = require('../stance.json'), detail = 'near' } = {}) {
  const near = detail !== 'far', K = kit(), soft = near ? 0.003 : 0, fin = fins(stance);
  const wing = (s, n, x0, open, name = 'REAR_WING', material = 'carbon') => K.add(name, material, loft([() => x0, (z, y) => fin.x(z, y) + 0.002].map(x => s.loop(n).map(([z, y]) => [x(z, y), y, z])), { openStart: open }), { mirror: true, crease: 40 });
  const sheet = (name, material, outline, x, t, holes = []) => K.add(name, material, mapped(plate(outline, { holes, t, bevel: soft, back: soft }), upright(x)), { mirror: true });

  // Upper tier: main blade, flap, and a gurney standing on the flap's tail.
  wing(MAIN, near ? 14 : 6, 0, true);
  wing(FLAP, near ? 10 : 4, 0, true, 'REAR_WING_FLAP', 'paint'); // painted: its underside faces the driving camera and carries the livery's word
  const [gz, gy] = FLAP.at(1), a = rad(30), stand = (p, q) => [gz + p * Math.cos(a) - q * Math.sin(a), gy + p * Math.sin(a) + q * Math.cos(a)], lip = [[-0.004, -0.006], [0.0005, -0.006], [0.0005, 0.022], [-0.004, 0.022]].map(([p, q]) => [gz + p * Math.cos(a) - q * Math.sin(a), gy + p * Math.sin(a) + q * Math.cos(a)]);
  K.add('REAR_WING', 'carbon', loft([() => 0, (z, y) => fin.x(z, y) + 0.002].map(x => lip.map(([z, y]) => [x(z, y), y, z])), { openStart: true }), { mirror: true });

  // Lower tier: carries the line of the stock blade, which ends at x 0.706, out to the end plates. A clamp block hides the joint and its cap.
  wing(LOW, near ? 10 : 4, 0.690, false);
  sheet('REAR_WING', 'carbon', corners([[1.762, 1.066], [1.990, 1.082], [2.096, 1.128], [2.096, 1.186], [1.900, 1.163], [1.762, 1.134]], 0.014, near ? 3 : 1), 0.703, 0.024);

  // Fins: a slim blade, 16 mm thick, that swells into the fender at its foot, with a carbon lip turned outwards along the tail edge.
  // Three slots go right through between the two tiers. [v from, to, s from, to]: height up the fin and place along its chord.
  const cuts = [[0.462, 0.481, 0.27, 0.80], [0.500, 0.519, 0.25, 0.78], [0.538, 0.557, 0.23, 0.76]], merge = (list, more, gap) => [...list.filter(a => !more.some(b => Math.abs(a - b) < gap)), ...more].sort((a, b) => a - b);
  const levels = merge(near ? [0, 0.012, 0.028, 0.046, 0.07, 0.10, 0.13, 0.165, 0.20, 0.245, 0.29, 0.34, 0.40, 0.46, 0.53, 0.60, 0.67, 0.74, 0.79, 0.84, 0.875, 0.905, 0.93, 0.955, 0.98, 1] : [0, 0.05, 0.13, 0.25, 0.42, 0.62, 0.82, 0.92, 1], cuts.flatMap(c => c.slice(0, 2)), 0.012), N = near ? 16 : 5;
  const thick = (s, v) => (0.008 + 0.030 * Math.exp(-v / 0.028)) * Math.min(1, Math.sqrt(s / 0.10) * 1.02) * Math.min(1, 0.35 + (1 - s) / 0.35) * (v > 0.995 ? 0.45 : 1);
  const chord = merge(Array.from({ length: N + 1 }, (_, i) => (1 - Math.cos(Math.PI * i / N)) / 2 * 0.985 + 0.015 * i / N), near ? [0.23, 0.25, 0.27, 0.76, 0.78, 0.80] : [0.25, 0.78], near ? 0.03 : 0.12);
  const skin = (s, side, v) => { const [z, y] = fin.at(v, s); return [fin.x(z, y) + side * thick(s, v), y, z]; }, loop = [...chord.map(s => [s, 1]), ...chord.slice(1).reverse().map(s => [s, -1])], C = loop.length;
  const hole = (v, s) => cuts.some(([a, b, c, d]) => v > a && v < b && s > c - 0.021 && s < d + 0.021 && (near ? s > c && s < d : s > 0.25 && s < 0.78)), open = k => { const r = Math.floor(k / 2 / C), i = Math.floor(k / 2) % C; return r + 1 < levels.length && hole((levels[r] + levels[r + 1]) / 2, (loop[i][0] + loop[(i + 1) % C][0]) / 2); };
  const walls = cuts.flatMap(([v0, v1, c, d]) => { const [s0, s1] = near ? [c, d] : [0.25, 0.78], ss = chord.filter(s => s >= s0 && s <= s1), mid = skin((s0 + s1) / 2, 0, (v0 + v1) / 2), out = [], wall = (v, s, w, t) => { const q = [skin(s, 1, v), skin(t, 1, w), skin(t, -1, w), skin(s, -1, v)].map(p => [...p, 0, 0]), n = cross(sub(q[1], q[0]), sub(q[2], q[0])), a = dot(n, sub(mid, q[0])) > 0 ? q : [...q].reverse(); out.push([a[0], a[1], a[2]], [a[0], a[2], a[3]]); };
    for (let i = 0; i + 1 < ss.length; i++) for (const v of [v0, v1]) wall(v, ss[i], v, ss[i + 1]); for (const s of [s0, s1]) wall(v0, s, v1, s); return out; });
  K.add('REAR_WING_ENDS', 'paint', [...loft(levels.map(v => loop.map(([s, side]) => skin(s, side, v)))).filter((_, k) => !open(k)), ...walls], { mirror: true, crease: 60, even: true });
  const n = near ? 40 : 9, edge = Array.from({ length: n + 1 }, (_, i) => fin.at(0.03 + 0.97 * i / n, 1)), len = lengths(edge), E = track(edge, len, 1), grow = t => smooth(t / 0.55) * (1 - smooth((t - 0.86) / 0.14));
  K.add('REAR_WING', 'carbon', loft(edge.map((_, i) => { const w = 0.005 + 0.031 * grow(i / n), [z, y] = E(len[i], -0.003), [q, r] = E(len[i], 0.006), x = fin.x(z, y); return [[x - 0.004, y, z], [x + w, y, z], [x + w, r, q], [x - 0.004, r, q]]; })), { mirror: true });
  hardware(K, (u, v, w) => [fin.x(u, v) + w, v, u], near);

  // Swan necks: one tapering plate each. It rises ahead of the stock blade's nose (z 1.773), wraps our nose and lands on the top skin.
  const over = t => 0.052 - 0.040 * (t / 0.62) ** 1.4, steps = near ? [0.0045, 0.008, 0.015, 0.03, 0.06, 0.11, 0.18, 0.27, 0.37, 0.48, 0.58, 0.62] : [0.0045, 0.03, 0.30, 0.62];
  const nose = MAIN.at(steps[0], 0.052), front = y => nose[0] - 0.82 * (nose[1] - y), heel = nose[1] - (nose[0] - 1.425) / 0.82;
  const grip = (near ? [0.61, 0.45, 0.30, 0.17] : [0.61, 0.17]).map(t => MAIN.at(t, -0.003)), gap = (near ? [0.14, 0.09, 0.05, 0.025, 0.012, 0.006, 0.003] : [0.14, 0.007]).map(t => MAIN.at(t, 0.013));
  const back = table([[0.76, 1.626], [1.10, 1.750], [gap.at(-1)[1], gap.at(-1)[0]]]), neck = [[1.425, 0.765], [1.425, heel], ...steps.map(t => MAIN.at(t, over(t))), ...grip, ...gap, [back(1.10), 1.10], [back(0.765), 0.765]];
  const metal = (soup, M, tex) => K.add('REAR_WING_PLATES', 'metal', mapped(soup, M), { mirror: true, crease: 40, tex });
  const r = neck.map((_, i) => i === neck.length - 2 ? 0.12 : i === 1 ? 0.012 : 0), slot = [[front(0.915) + 0.048, 0.915], [back(0.895) - 0.034, 0.895], [back(1.155) - 0.034, 1.155], [front(1.185) + 0.044, 1.185]];
  const outline = near ? corners(neck, r, 5) : neck;
  sheet('REAR_WING_NECKS', 'carbon', outline, NECK - 0.006, 0.012, [corners(slot, 0.020, near ? 5 : 1)]);
  if (near) { // the plate is a thin web: a flange stands out on both sides along its front and rear edge and round the opening
    const flange = (edge, side) => { const at = track(edge, edge.map((_, i) => i), side), n = edge.length; K.add('REAR_WING_NECKS', 'carbon', loft(edge.map((_, i) => { const [a, b] = [0.0006, -0.0075].map(d => at(i, d)), w = lerp(0.0062, 0.0100, Math.min(1, i / 3, (n - 1 - i) / 3)); return [[NECK - w, a[1], a[0]], [NECK + w, a[1], a[0]], [NECK + w, b[1], b[0]], [NECK - w, b[1], b[0]]]; })), { mirror: true, crease: 30, raw: true }); };
    const under = outline.findIndex((p, i) => i > 20 && p[1] < 1.3) - 1; flange(outline.slice(0, 19), -1); flange(outline.slice(under), -1); // both ends vanish at the main blade
    K.add('REAR_WING_NECKS', 'carbon', mapped(plate(corners(inset(lib.ccw(slot), -0.007), 0.024, 5), { holes: [corners(slot, 0.020, 5)], t: 0.019, bevel: 0.0008, back: 0.0008 }), upright(NECK - 0.0095)), { mirror: true });
  }
  // Clamp strip under the neck's end: follows the skin from 16 to 64 per cent of the chord.
  const onSkin = (u, v, w) => { const [z, y] = MAIN.at(v, w - 0.004); return [u, y, z]; }, strip = [[-0.012, 0.16], [0.012, 0.16], [0.024, 0.21], [0.024, 0.60], [0.012, 0.64], [-0.012, 0.64], [-0.024, 0.60], [-0.024, 0.21]].map(([x, t]) => [NECK + x, t]);
  K.add('REAR_WING_NECKS', 'carbon', mapped(cutAt(plate(strip, { t: 0.009, bevel: near ? 0.002 : 0 }), 1, near ? [0.21, 0.28, 0.36, 0.44, 0.52, 0.60] : [0.36]), onSkin), { mirror: true, crease: 40 });
  if (near) K.put('REAR_WING_FASTENERS', 'metal', screws(spots([0.235, 0.345, 0.455, 0.565].flatMap(t => [-1, 1].map(d => [NECK + d * 0.0165, t])), onSkin, 0.009), { size: 0.72 }), { mirror: true });
  // Feet: a bolted pad that follows the deck, with a plinth sunk 55 mm into it.
  const pad = [[NECK - 0.045, 1.405], [NECK + 0.045, 1.405], [NECK + 0.045, 1.690], [NECK - 0.045, 1.690]], onDeck = (u, v, w) => [u, DECK(v) - DROP * (u - NECK) + w - 0.055, v];
  K.add('REAR_WING_NECKS', 'carbon', mapped(cutAt(plate(corners(pad, 0.02, near ? 3 : 1), { t: 0.063, bevel: near ? 0.004 : 0 }), 1, FOLD), onDeck), { mirror: true });
  if (near) {
    K.put('REAR_WING_FASTENERS', 'metal', screws(spots([-1, 1].flatMap(s => [1.432, 1.547, 1.662].map(z => [NECK + s * 0.030, z])), onDeck, 0.063), { kind: 'cap', ring: 'steel', head: 'blackSocket', size: 0.95 }), { mirror: true });
    for (const z of [1.490, 1.604]) for (const s of [-1, 1]) K.add('REAR_WING_NECKS', 'carbon', loft([z - 0.003, z + 0.003].map(q => [onDeck(NECK, q, 0.060), onDeck(NECK + s * 0.038, q, 0.060), onDeck(NECK + s * 0.038, q, 0.066), onDeck(NECK + s * 0.006, q, 0.112), onDeck(NECK, q, 0.112)])), { mirror: true, crease: 30, raw: true }); // gussets
    // Links across the slot between blade and flap, and the strip that holds our lower blade to the stock one.
    for (const x of [0.245, 0.735]) sheet('REAR_WING_NECKS', 'carbon', corners([MAIN.at(0.72, -0.004), MAIN.at(0.74, 0.007), MAIN.at(0.97, 0.013), FLAP.at(0.10, 0.012), FLAP.at(0.36, 0.009), FLAP.at(0.44, -0.004), FLAP.at(0.14, -0.004), MAIN.at(0.95, -0.003)], [0, 0.006, 0.01, 0.01, 0.006, 0, 0, 0], 3), x - 0.003, 0.006);
    metal(plate(corners([[1.785, 1.086], [2.075, 1.132], [2.075, 1.166], [1.785, 1.120]], 0.008, 3), { t: 0.004, bevel: 0.001 }), upright(0.7262), 'dark');
    K.put('REAR_WING_FASTENERS', 'metal', screws([1.805, 1.880, 1.980, 2.055].map(z => ({ p: [0.7302, 1.103 + (z - 1.785) * 0.1586, z], n: [1, 0, 0] })), { kind: 'cap', size: 0.85 }), { mirror: true });
    K.put('REAR_WING_FASTENERS', 'metal', screws(spots(Array.from({ length: 8 }, (_, i) => [0.065 + 0.135 * i, 0.80]), (u, v, w) => { const [z, y] = FLAP.at(v, w); return [u, y, z]; }, 0), { size: 0.62 }), { mirror: true }); // through the gurney's foot
    // Bare metal strip on the gurney's rear face, the edge that is nearest to the driving camera, with a bolt every 12 cm.
    metal(mapped(plate([[0, 0.0035], [0.997, 0.0035], [0.997, 0.0205], [0, 0.0205]], { t: 0.0022, bevel: 0.0005, open: lib.seam }), (u, v, w) => { const [z, y] = stand(0.0003 + w, v); return [u, y, z]; }), (u, v, w) => [u, v, w], 'steel');
    K.put('REAR_WING_FASTENERS', 'metal', screws(Array.from({ length: 8 }, (_, i) => { const [z, y] = stand(0.0025, 0.012); return { p: [0.075 + 0.12 * i, y, z], n: [0, Math.sin(a), Math.cos(a)] }; }), { kind: 'cap', size: 0.55 }), { mirror: true });
  }
  return near ? bake(K.parts()) : K.parts();
}
// What holds the blades, on the outer side of each fin: a doubler plate per tier, and for the flap a toothed-out quadrant with a row of holes that sets its angle.
function hardware(K, M, near) {
  const bar = (a, b, h) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], at = (p, k, s) => [p[0] + k * h * t[0] - s * h * t[1], p[1] + k * h * t[1] + s * h * t[0]]; return corners([at(a, -1, -1), at(b, 1, -1), at(b, 1, 1), at(a, -1, 1)], h * (near ? 0.9 : 0.5), near ? 4 : 1); }, round = near ? 0.0014 : 0;
  const add = (soup, tex, at = 0.0045) => K.add('REAR_WING_PLATES', 'metal', mapped(soup, (u, v, w) => M(u, v, w + at)), { mirror: true, tex }), put = (list, w, opt) => K.put('REAR_WING_FASTENERS', 'metal', screws(spots(list, M, w), opt), { mirror: true }), row = (a, b, n) => Array.from({ length: n }, (_, i) => [0, 1].map(k => lerp(a[k], b[k], i / (n - 1))));
  for (const [a, b, h, n] of [[[1.912, 1.324], [2.112, 1.352], 0.0165, 4], [[1.842, 1.106], [1.982, 1.128], 0.0150, 3]]) { add(plate(bar(a, b, h), { t: 0.0065, bevel: round }), 'dark'); if (near) put(row(a, b, n), 0.0110, { kind: 'cap' }); }
  const P = [2.176, 1.397], on = (r, g) => [P[0] + r * Math.cos(rad(g)), P[1] + r * Math.sin(rad(g))], holes = [8, 19, 30, 41, 52, 63].map(g => on(0.077, g)), ring = (c, r, n) => Array.from({ length: n }, (_, i) => [c[0] + r * Math.cos(2 * Math.PI * i / n), c[1] + r * Math.sin(2 * Math.PI * i / n)]);
  add(plate([...Array.from({ length: near ? 11 : 4 }, (_, i, n = near ? 10 : 3) => on(0.090, -4 + 79 * i / n)), on(0.076, 82), on(0.020, 135), on(0.021, 170), on(0.021, 205), on(0.020, 240), on(0.076, -11)], { holes: near ? holes.map(c => ring(c, 0.0044, 8)) : [], t: 0.0065, bevel: round }), 'steel'); if (!near) return;
  put([P], 0.0110, { kind: 'cap', size: 1.15 }); put([holes[2]], 0.0110, { kind: 'cap', size: 0.72, ring: 'dark', head: 'blackSocket' });
}
module.exports = { build };
