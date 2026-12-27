// F40 kit, rear wing: a full-width carbon wing with a flap, one tier above the stock LM wing, carried by two swept fins in body colour.
// The F40's own wing is a hoop that grows out of its rear fenders. Ours repeats that at the width of the new body: each fin leaves the crest
// of our rear fender almost flat, sweeps up and back and leans outwards, and is the end plate of both tiers. Original shapes only.
'use strict';
const { lib } = require('./rear.js'), flares = require('./flares.js');
const { table, corners, plate, cutAt, mapped, track, lengths, loft, rivets, kit, rad, lerp, norm } = lib;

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
  const wing = (s, n, x0, open) => K.add('REAR_WING', 'carbon', loft([() => x0, (z, y) => fin.x(z, y) + 0.002].map(x => s.loop(n).map(([z, y]) => [x(z, y), y, z])), { openStart: open }), { mirror: true, crease: 40 });
  const sheet = (name, material, outline, x, t, holes = []) => K.add(name, material, mapped(plate(outline, { holes, t, bevel: soft, back: soft }), upright(x)), { mirror: true });

  // Upper tier: main blade, flap, and a gurney standing on the flap's tail.
  wing(MAIN, near ? 14 : 6, 0, true);
  wing(FLAP, near ? 10 : 4, 0, true);
  const [gz, gy] = FLAP.at(1), a = rad(30), lip = [[-0.004, -0.006], [0.0005, -0.006], [0.0005, 0.022], [-0.004, 0.022]].map(([p, q]) => [gz + p * Math.cos(a) - q * Math.sin(a), gy + p * Math.sin(a) + q * Math.cos(a)]);
  K.add('REAR_WING', 'carbon', loft([() => 0, (z, y) => fin.x(z, y) + 0.002].map(x => lip.map(([z, y]) => [x(z, y), y, z])), { openStart: true }), { mirror: true });

  // Lower tier: carries the line of the stock blade, which ends at x 0.706, out to the end plates. A clamp block hides the joint and its cap.
  wing(LOW, near ? 10 : 4, 0.690, false);
  sheet('REAR_WING', 'carbon', corners([[1.762, 1.066], [1.990, 1.082], [2.096, 1.128], [2.096, 1.186], [1.900, 1.163], [1.762, 1.134]], 0.014, near ? 3 : 1), 0.703, 0.024);

  // Fins: a slim blade, 16 mm thick, that swells into the fender at its foot, with a carbon lip turned outwards along the tail edge.
  const levels = near ? [0, 0.012, 0.028, 0.046, 0.07, 0.10, 0.13, 0.165, 0.20, 0.245, 0.29, 0.34, 0.40, 0.46, 0.53, 0.60, 0.67, 0.74, 0.79, 0.84, 0.875, 0.905, 0.93, 0.955, 0.98, 1] : [0, 0.05, 0.13, 0.25, 0.42, 0.62, 0.82, 0.92, 1], N = near ? 16 : 5;
  const thick = (s, v) => (0.008 + 0.030 * Math.exp(-v / 0.028)) * Math.min(1, Math.sqrt(s / 0.10) * 1.02) * Math.min(1, 0.35 + (1 - s) / 0.35) * (v > 0.995 ? 0.45 : 1);
  const chord = Array.from({ length: N + 1 }, (_, i) => (1 - Math.cos(Math.PI * i / N)) / 2 * 0.985 + 0.015 * i / N);
  K.add('REAR_WING_ENDS', 'paint', loft(levels.map(v => [...chord.map(s => [s, 1]), ...chord.slice(1).reverse().map(s => [s, -1])].map(([s, side]) => { const [z, y] = fin.at(v, s); return [fin.x(z, y) + side * thick(s, v), y, z]; }))), { mirror: true, crease: 60, even: true });
  const n = near ? 40 : 9, edge = Array.from({ length: n + 1 }, (_, i) => fin.at(0.03 + 0.97 * i / n, 1)), len = lengths(edge), E = track(edge, len, 1), grow = t => smooth(t / 0.55) * (1 - smooth((t - 0.86) / 0.14));
  K.add('REAR_WING', 'carbon', loft(edge.map((_, i) => { const w = 0.005 + 0.031 * grow(i / n), [z, y] = E(len[i], -0.003), [q, r] = E(len[i], 0.006), x = fin.x(z, y); return [[x - 0.004, y, z], [x + w, y, z], [x + w, r, q], [x - 0.004, r, q]]; })), { mirror: true });
  const bolt = (u, v, w) => [fin.x(u, v) + w, v, u];
  if (near) K.add('REAR_WING_FASTENERS', 'metal', rivets([[1.93, 1.322], [2.03, 1.322], [2.13, 1.342], [2.215, 1.400], [1.85, 1.104], [1.97, 1.120]], bolt, 0.0075, 0.0085), { mirror: true, crease: 75 });

  // Swan necks: one tapering plate each. It rises ahead of the stock blade's nose (z 1.773), wraps our nose and lands on the top skin.
  const over = t => 0.052 - 0.040 * (t / 0.62) ** 1.4, steps = near ? [0.0045, 0.008, 0.015, 0.03, 0.06, 0.11, 0.18, 0.27, 0.37, 0.48, 0.58, 0.62] : [0.0045, 0.03, 0.30, 0.62];
  const nose = MAIN.at(steps[0], 0.052), front = y => nose[0] - 0.82 * (nose[1] - y), heel = nose[1] - (nose[0] - 1.425) / 0.82;
  const grip = (near ? [0.61, 0.45, 0.30, 0.17] : [0.61, 0.17]).map(t => MAIN.at(t, -0.003)), gap = (near ? [0.14, 0.09, 0.05, 0.025, 0.012, 0.006, 0.003] : [0.14, 0.007]).map(t => MAIN.at(t, 0.013));
  const back = table([[0.76, 1.626], [1.10, 1.750], [gap.at(-1)[1], gap.at(-1)[0]]]), neck = [[1.425, 0.765], [1.425, heel], ...steps.map(t => MAIN.at(t, over(t))), ...grip, ...gap, [back(1.10), 1.10], [back(0.765), 0.765]];
  const r = neck.map((_, i) => i === neck.length - 2 ? 0.12 : i === 1 ? 0.012 : 0), slot = [[front(0.915) + 0.048, 0.915], [back(0.895) - 0.034, 0.895], [back(1.155) - 0.034, 1.155], [front(1.185) + 0.044, 1.185]];
  sheet('REAR_WING_NECKS', 'carbon', near ? corners(neck, r, 5) : neck, NECK - 0.006, 0.012, [corners(slot, 0.020, near ? 5 : 1)]);
  // Clamp strip under the neck's end: follows the skin from 16 to 64 per cent of the chord.
  const onSkin = (u, v, w) => { const [z, y] = MAIN.at(v, w - 0.004); return [u, y, z]; }, strip = [[-0.012, 0.16], [0.012, 0.16], [0.024, 0.21], [0.024, 0.60], [0.012, 0.64], [-0.012, 0.64], [-0.024, 0.60], [-0.024, 0.21]].map(([x, t]) => [NECK + x, t]);
  K.add('REAR_WING_NECKS', 'carbon', mapped(cutAt(plate(strip, { t: 0.009, bevel: near ? 0.002 : 0 }), 1, near ? [0.21, 0.28, 0.36, 0.44, 0.52, 0.60] : [0.36]), onSkin), { mirror: true, crease: 40 });
  // Feet: a bolted pad that follows the deck, with a plinth sunk 55 mm into it.
  const pad = [[NECK - 0.045, 1.405], [NECK + 0.045, 1.405], [NECK + 0.045, 1.690], [NECK - 0.045, 1.690]], onDeck = (u, v, w) => [u, DECK(v) - DROP * (u - NECK) + w - 0.055, v];
  K.add('REAR_WING_NECKS', 'carbon', mapped(cutAt(plate(corners(pad, 0.02, near ? 3 : 1), { t: 0.063, bevel: near ? 0.004 : 0 }), 1, FOLD), onDeck), { mirror: true });
  if (near) K.add('REAR_WING_FASTENERS', 'metal', rivets([-1, 1].flatMap(s => [1.432, 1.547, 1.662].map(z => [NECK + s * 0.027, z])), onDeck, 0.063, 0.0085), { mirror: true, crease: 75 });
  return K.parts();
}
module.exports = { build };
