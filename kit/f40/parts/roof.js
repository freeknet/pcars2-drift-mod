// F40 drift kit, roof: one low ram scoop, about 75 mm tall, that tapers in a straight line and ends ahead of the F40's own louvred rear cover.
// Original shapes only.
'use strict';
const { lerp, mirror, part, slab } = require('./front.js').kit;

const table = rows => x => { let i = 0; while (i < rows.length - 2 && x > rows[i + 1][0]) i++; const a = rows[i], b = rows[i + 1], t = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * t; };
const bend = (a, p, b, n) => Array.from({ length: n + 1 }, (_, k) => lerp(lerp(a, p, k / n), lerp(p, b, k / n), k / n)); // rounded corner at p
const toward = (p, q, r) => lerp(p, q, Math.min(0.48, r / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1)));

// Top of the stock roof on the centre line. It is not known exactly: the cabin lining reaches y 1.082 (mesh header), the collision hull has 1.091 and
// the stand-in drawn from the menu picture 1.115. This line runs between the last two, and the scoop looks right on either: its skirt reaches down to
// the hull and the mouth floor stays above the stand-in.
const ROOF = table([[-0.29, 1.073], [-0.20, 1.088], [-0.12, 1.097], [0, 1.106], [0.10, 1.107], [0.20, 1.104], [0.40, 1.088], [0.60, 1.062], [0.70, 1.044], [0.80, 1.025]]);
const NOSE = -0.12, TAIL = 0.77, EDGE = 0.0035, SINK = 0.024, FLOOR = 0.013; // skin edge above ROOF, skirt below it, floor of the mouth above it
// Rows along the car. Half widths shrink in a straight line, so the driver keeps a view past the tail on both sides.
const TOP = table([[NOSE, 0.166], [TAIL, 0.092]]), BASE = table([[NOSE, 0.198], [TAIL, 0.112]]);
const HIGH = table([[NOSE, 0.062], [0.10, 0.061], [0.30, 0.052], [0.52, 0.032], [TAIL, 0.004]]), CROWN = table([[NOSE, 0.013], [0.30, 0.011], [TAIL, 0.003]]);
const FOOT = table([[-0.09, 0], [0.14, 0.022]]); // width of the flat foot, none at the mouth

// Cross-section [x, y] from the ridge outwards.
function section(z, far) {
  const b = ROOF(z), a = TOP(z), c = BASE(z), h = HIGH(z), n = far ? 1 : 4, C = [a, b + h], D = [c, b + EDGE], F = [c + FOOT(z), b + EDGE], rc = Math.min(0.026, 0.45 * h), x1 = a - rc, crown = x => [x, b + h + CROWN(z) * (1 - (x / a) ** 2)];
  const top = (far ? [0, 1] : [0, 0.35, 0.7, 1]).map(t => crown(x1 * t)), first = top.at(-1);
  return [...top, ...bend(first, C, toward(C, D, rc), n).slice(1), ...bend(toward(D, C, 0.45 * h), D, toward(D, F, 0.014), n), F, [c + FOOT(z) + 0.001, b - SINK]];
}
const rake = f => -0.040 - 0.072 * (1 - f); // the mouth leans back: z at height fraction f
function skin(zs, far) { // grid [across][along]
  const n = section(0, far).length;
  return Array.from({ length: n }, (_, i) => zs.map((z, j) => {
    const s0 = section(NOSE, far)[i], f = Math.min(1, Math.max(0, (s0[1] - ROOF(NOSE)) / (HIGH(NOSE) + CROWN(NOSE)))), zz = z + (rake(f) - NOSE) * Math.max(0, 1 - (z - NOSE) / 0.3), [x, y] = section(zz, far)[i];
    return j === zs.length - 1 ? [x, ROOF(zz) - 0.03, zz] : [x, y, zz]; // the last row closes the tail
  }));
}
// Loop round the mouth in one cross-section, from the ridge down to the middle of the floor: `grow` metres outside the scoop's own outline, floor at
// height `floor` over the roof, lower corners rounded over `round`. Loops of any size match point for point.
function mouth(z, far, grow, floor, round) {
  const b = ROOF(z), a = TOP(z) + grow, c = BASE(z) + grow, y = b + HIGH(z) + grow, n = far ? 1 : 7, C = [a, y], D = [c - floor * (BASE(z) - TOP(z)) / HIGH(z), b + floor], O = [0, b + floor], crown = x => [x, y + CROWN(z) * (1 - (x / a) ** 2)];
  const top = (far ? [0, 1] : [0, 0.35, 0.7, 1]).map(t => crown((a - 0.026) * t));
  return [...top, ...bend(top.at(-1), C, toward(C, D, 0.026), n).slice(1), ...bend(toward(D, C, round), D, toward(D, O, round), n), O].map(([x, h]) => ({ x, y: h, f: Math.min(1, Math.max(0, (h - b) / (HIGH(z) + CROWN(z)))) }));
}

// The same loop on the raked front edge: every point is taken at its own z.
const raked = (far, ...size) => mouth(NOSE, far, ...size).map(({ f }, i) => { const { x, y } = mouth(rake(f), far, ...size)[i]; return (dz = 0) => [x, y, rake(f) + dz]; });

function build({ detail = 'near' } = {}) {
  const far = detail === 'far', both = t => [...t, ...mirror(t)];
  const scoop = slab(skin([...(far ? [NOSE, 0.10, 0.30, 0.52] : [NOSE, -0.06, 0, 0.05, 0.10, 0.20, 0.30, 0.41, 0.52, 0.64]), TAIL, TAIL + 0.004], far), { lo: 0.005, bevel: 0, open0: true });
  // Carbon frame with a rounded front edge, all the way round the mouth. Rows go from its inner loop (0) to its outer loop (1), which sinks into the roof.
  const inner = raked(far, -0.008, FLOOR, 0.045), outer = raked(far, 0.004, -0.020, 0.035), rows = far ? [[0, 0.05], [0, -0.012], [1, -0.012], [1, 0.003]] : [[0, 0.05], [0, 0], [0.2, -0.010], [0.6, -0.014], [0.9, -0.010], [1, -0.004], [1, 0.003]];
  const carbon = slab(inner.map((p, i) => rows.map(([t, dz]) => lerp(p(dz), outer[i](dz), t))), { lo: 0.001, bevel: 0, open0: true });
  // Dark duct behind the mouth, closed at the end. Its floor climbs, so a real roof that is up to 15 mm higher than ROOF does not show through.
  const duct = [raked(far, -0.006, FLOOR - 0.002, 0.045).map(p => p(0.046)), ...[[0.02, 0.020], [0.12, 0.026], [0.24, 0.030]].map(([z, floor]) => mouth(z, far, -0.010, floor, 0.02).map(p => [p.x, p.y, z]))];
  const dark = slab(inner.map((_, i) => [...duct.map(d => d[i]), [0, ROOF(0.25) + 0.04, 0.255]]), { lo: 0.0015, bevel: 0, open0: true });
  return [part('ROOF_SCOOP', 'paint', both(scoop)), part('ROOF_CARBON', 'carbon', both(carbon), 80), part('ROOF_DUCT', 'plastic', both(dark))];
}
module.exports = { build };
