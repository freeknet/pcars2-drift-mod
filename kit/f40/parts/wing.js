// F40 kit, rear wing: a full-width carbon wing with a flap, one tier above the stock LM wing and joined to it by the end plates.
// The stock wing is a black blade on body-coloured uprights. Ours repeats that: black blades, end plates in body colour that lean
// back at the same angle as the stock uprights. Original shapes only.
'use strict';
const { lib } = require('./rear.js');
const { table, corners, plate, cutAt, mapped, track, lengths, loft, rivets, kit, rad } = lib;

const SPAN = 1.030, NECK = 0.490;                // x of the end plates' inner face, and of the necks: just outside the louvred engine cover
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

function build({ detail = 'near' } = {}) {
  const near = detail !== 'far', K = kit(), soft = near ? 0.003 : 0, fine = near ? 8 : 2;
  const wing = (s, n, x0, open) => K.add('REAR_WING', 'carbon', loft([x0, SPAN + 0.004].map(x => s.loop(n).map(([z, y]) => [x, y, z])), { openStart: open }), { mirror: true, crease: 40 });
  const sheet = (name, material, outline, x, t, holes = []) => K.add(name, material, mapped(plate(outline, { holes, t, bevel: soft, back: soft }), upright(x)), { mirror: true });

  // Upper tier: main blade, flap, and a gurney standing on the flap's tail.
  wing(MAIN, near ? 14 : 6, 0, true);
  wing(FLAP, near ? 10 : 4, 0, true);
  const [gz, gy] = FLAP.at(1), a = rad(30), lip = [[-0.004, -0.006], [0.0005, -0.006], [0.0005, 0.022], [-0.004, 0.022]].map(([p, q]) => [gz + p * Math.cos(a) - q * Math.sin(a), gy + p * Math.sin(a) + q * Math.cos(a)]);
  K.add('REAR_WING', 'carbon', loft([0, SPAN + 0.004].map(x => lip.map(([z, y]) => [x, y, z])), { openStart: true }), { mirror: true });

  // Lower tier: carries the line of the stock blade, which ends at x 0.706, out to the end plates. A clamp block hides the joint and its cap.
  wing(LOW, near ? 10 : 4, 0.690, false);
  sheet('REAR_WING', 'carbon', corners([[1.762, 1.066], [1.990, 1.082], [2.096, 1.128], [2.096, 1.186], [1.900, 1.163], [1.762, 1.134]], 0.014, near ? 3 : 1), 0.703, 0.024);

  // End plates in body colour, with a carbon lip turned outwards along the tail edge.
  const ends = corners([[1.745, 1.065], [2.055, 1.065], [2.292, 1.268], [2.307, 1.497], [1.895, 1.450]], [0.03, 0.08, 0.10, 0.035, 0.05], fine);
  sheet('REAR_WING_ENDS', 'paint', ends, SPAN, 0.010);
  const edge = ends.slice(fine + 1, 3 * (fine + 1) + (fine >> 1)), s = lengths(edge), E = track(edge, s, 1), n = near ? 26 : 7, grow = table([[0, 0], [0.45, 1], [0.93, 1], [1, 0]]);
  K.add('REAR_WING', 'carbon', loft(Array.from({ length: n + 1 }, (_, i) => { const k = s.at(-1) * i / n, x = SPAN + 0.009 + 0.026 * grow(i / n), [z, y] = E(k), [q, r] = E(k, 0.005); return [[SPAN + 0.006, y, z], [x, y, z], [x, r, q], [SPAN + 0.006, r, q]]; })), { mirror: true });
  if (near) K.add('REAR_WING_FASTENERS', 'metal', rivets([[1.92, 1.322], [2.03, 1.322], [2.14, 1.346], [2.225, 1.410], [1.84, 1.104], [1.97, 1.120]], upright(SPAN), 0.010, 0.0085), { mirror: true, crease: 75 });

  // Swan necks: one tapering plate each. It rises ahead of the stock blade's nose (z 1.773), wraps our nose and lands on the top skin.
  const over = t => 0.052 - 0.040 * (t / 0.62) ** 1.4, steps = near ? [0.0045, 0.008, 0.015, 0.03, 0.06, 0.11, 0.18, 0.27, 0.37, 0.48, 0.58, 0.62] : [0.0045, 0.03, 0.30, 0.62];
  const nose = MAIN.at(steps[0], 0.052), front = y => nose[0] - 0.82 * (nose[1] - y), heel = nose[1] - (nose[0] - 1.425) / 0.82;
  const grip = (near ? [0.61, 0.45, 0.30, 0.17] : [0.61, 0.17]).map(t => MAIN.at(t, -0.003)), gap = (near ? [0.14, 0.09, 0.05, 0.025, 0.012, 0.006, 0.003] : [0.14, 0.007]).map(t => MAIN.at(t, 0.013));
  const back = table([[0.76, 1.626], [1.10, 1.750], [gap.at(-1)[1], gap.at(-1)[0]]]), neck = [[1.425, 0.765], [1.425, heel], ...steps.map(t => MAIN.at(t, over(t))), ...grip, ...gap, [back(1.10), 1.10], [back(0.765), 0.765]];
  const r = neck.map((_, i) => i === neck.length - 2 ? 0.12 : i === 1 ? 0.012 : 0), slot = [[front(0.915) + 0.048, 0.915], [back(0.895) - 0.034, 0.895], [back(1.155) - 0.034, 1.155], [front(1.185) + 0.044, 1.185]];
  sheet('REAR_WING_NECKS', 'metal', near ? corners(neck, r, 5) : neck, NECK - 0.006, 0.012, [corners(slot, 0.020, near ? 5 : 1)]);
  // Clamp strip under the neck's end: follows the skin from 16 to 64 per cent of the chord.
  const onSkin = (u, v, w) => { const [z, y] = MAIN.at(v, w - 0.004); return [u, y, z]; }, strip = [[-0.012, 0.16], [0.012, 0.16], [0.024, 0.21], [0.024, 0.60], [0.012, 0.64], [-0.012, 0.64], [-0.024, 0.60], [-0.024, 0.21]].map(([x, t]) => [NECK + x, t]);
  K.add('REAR_WING_NECKS', 'metal', mapped(cutAt(plate(strip, { t: 0.009, bevel: near ? 0.002 : 0 }), 1, near ? [0.21, 0.28, 0.36, 0.44, 0.52, 0.60] : [0.36]), onSkin), { mirror: true, crease: 40 });
  // Feet: a bolted pad that follows the deck, with a plinth sunk 55 mm into it.
  const pad = [[NECK - 0.045, 1.405], [NECK + 0.045, 1.405], [NECK + 0.045, 1.690], [NECK - 0.045, 1.690]], onDeck = (u, v, w) => [u, DECK(v) - DROP * (u - NECK) + w - 0.055, v];
  K.add('REAR_WING_NECKS', 'metal', mapped(cutAt(plate(corners(pad, 0.02, near ? 3 : 1), { t: 0.063, bevel: near ? 0.004 : 0 }), 1, FOLD), onDeck), { mirror: true });
  if (near) K.add('REAR_WING_FASTENERS', 'metal', rivets([-1, 1].flatMap(s => [1.432, 1.547, 1.662].map(z => [NECK + s * 0.027, z])), onDeck, 0.063, 0.0085), { mirror: true, crease: 75 });
  return K.parts();
}
module.exports = { build };
