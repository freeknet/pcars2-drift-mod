// F40 drift kit, roof: a low ram scoop, 75 mm tall, that tapers in a straight line into the engine cover, with cross slats like the F40's own rear cover.
// Original shapes only.
'use strict';
const { lerp, mirror, part, slab } = require('./front.js').kit;

const table = rows => x => { let i = 0; while (i < rows.length - 2 && x > rows[i + 1][0]) i++; const a = rows[i], b = rows[i + 1], t = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * t; };
const bend = (a, p, b, n) => Array.from({ length: n + 1 }, (_, k) => lerp(lerp(a, p, k / n), lerp(p, b, k / n), k / n)); // rounded corner at p
const toward = (p, q, r) => lerp(p, q, Math.min(0.48, r / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1)));

const ROOF = table([[-0.29, 1.056], [0, 1.091], [0.63, 1.047], [1.656, 0.811], [1.745, 0.812]]); // top of the stock roof and engine cover on the centre line
const NOSE = -0.12, TAIL = 1.60, EDGE = 0.0035; // the skin ends 3.5 mm above the stock roof
// Rows along the car. Half widths shrink in a straight line, so the driver keeps a view past the tail on both sides.
const TOP = table([[NOSE, 0.166], [TAIL, 0.034]]), BASE = table([[NOSE, 0.198], [TAIL, 0.056]]);
const HIGH = table([[NOSE, 0.058], [0.20, 0.060], [0.45, 0.056], [0.63, 0.050], [0.80, 0.042], [1.20, 0.022], [TAIL, 0.005]]), CROWN = table([[NOSE, 0.013], [0.63, 0.011], [TAIL, 0.003]]);
const FOOT = table([[-0.09, 0], [0.14, 0.022]]); // width of the flat foot, none at the mouth
const SINK = table([[0.86, 0.012], [1.10, 0.045]]); // the cockpit lining sits just under the roof, so the skirt goes deep only behind z 0.87

// Cross-section [x, y] from the ridge outwards. `flat` is the last point of the crowned top.
function section(z, far) {
  const b = ROOF(z), a = TOP(z), c = BASE(z), h = HIGH(z), n = far ? 1 : 4, C = [a, b + h], D = [c, b + EDGE], F = [c + FOOT(z), b + EDGE], rc = Math.min(0.026, 0.45 * h), x1 = a - rc, crown = x => [x, b + h + CROWN(z) * (1 - (x / a) ** 2)];
  const top = (far ? [0, 1] : [0, 0.35, 0.7, 1]).map(t => crown(x1 * t)), first = top.at(-1);
  return Object.assign([...top, ...bend(first, C, toward(C, D, rc), n).slice(1), ...bend(toward(D, C, 0.45 * h), D, toward(D, F, 0.014), n), F, [c + FOOT(z) + 0.001, b - SINK(z)]], { flat: top.length - 1 });
}
const rake = f => -0.028 - 0.092 * (1 - f); // the mouth leans back: z at height fraction f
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
  const b = ROOF(z), a = TOP(z) + grow, c = BASE(z) + grow, y = b + HIGH(z) + grow, n = far ? 1 : 5, C = [a, y], D = [c - floor * (BASE(z) - TOP(z)) / HIGH(z), b + floor], O = [0, b + floor], crown = x => [x, y + CROWN(z) * (1 - (x / a) ** 2)];
  const top = (far ? [0, 1] : [0, 0.35, 0.7, 1]).map(t => crown((a - 0.026) * t));
  return [...top, ...bend(top.at(-1), C, toward(C, D, 0.026), n).slice(1), ...bend(toward(D, C, round), D, toward(D, O, round), n), O].map(([x, h]) => ({ x, y: h, f: Math.min(1, Math.max(0, (h - b) / (HIGH(z) + CROWN(z)))) }));
}

// The same loop on the raked front edge: every point is taken at its own z.
const raked = (far, ...size) => mouth(NOSE, far, ...size).map(({ f }, i) => { const { x, y } = mouth(rake(f), far, ...size)[i]; return (dz = 0) => [x, y, rake(f) + dz]; });

const SLATS = { from: 0.70, pitch: 0.098, open: 0.054, count: 7 };
function build({ detail = 'near' } = {}) {
  const far = detail === 'far', both = t => [...t, ...mirror(t)], slots = Array.from({ length: SLATS.count }, (_, k) => [SLATS.from + k * SLATS.pitch, SLATS.from + k * SLATS.pitch + SLATS.open]);
  const zs = [...(far ? [NOSE, 0.2, 0.45, 0.63] : [NOSE, -0.06, 0, 0.06, 0.12, 0.2, 0.32, 0.45, 0.54, 0.63]), ...slots.flat(), 1.44, 1.52, TAIL, TAIL + 0.004], P = skin(zs, far), { flat } = section(0, far);
  const inSlot = j => slots.some(([a]) => Math.abs(zs[j] - a) < 1e-6), scoop = slab(P, { lo: 0.005, bevel: 0, open0: true, hole: (i, j) => i < flat && inSlot(j) });

  // Carbon frame with a rounded front edge, all the way round the mouth. Rows go from its inner loop (0) to its outer loop (1), which sinks into the roof.
  const inner = raked(far, -0.010, 0.013, 0.05), outer = raked(far, 0.004, -0.012, 0.006), rows = far ? [[0, 0.05], [0, -0.012], [1, -0.012], [1, 0.003]] : [[0, 0.05], [0, 0], [0.2, -0.010], [0.6, -0.014], [0.9, -0.010], [1, -0.004], [1, 0.003]];
  const carbon = slab(inner.map((p, i) => rows.map(([t, dz]) => lerp(p(dz), outer[i](dz), t))), { lo: 0.001, bevel: 0, open0: true });
  // Slats: every blade starts below the skin and rises towards the tail.
  if (!far) for (const [a, b] of slots) {
    const k = Math.min(1, HIGH(a) / 0.03), row = (z, w) => section(z).slice(0, flat + 1).map(([x, y], i) => [i === flat ? x + 0.003 : x, y + w * k, z]), r = [row(a - 0.004, -0.014), row((a + b) / 2, -0.004), row(b + 0.010, 0.010)];
    carbon.push(...slab(r[0].map((_, i) => r.map(q => q[i])), { lo: 0.003, bevel: 0.001, open0: true }));
  }
  // Dark duct behind the mouth, closed at the end, and a dark floor below the slats.
  const duct = [raked(far, -0.008, 0.011, 0.05).map(p => p(0.046)), ...[0.08, 0.2, 0.32].map(z => mouth(z, far, -0.012, 0.012, 0.05).map(p => [p.x, p.y, z]))];
  const dark = slab(inner.map((_, i) => [...duct.map(d => d[i]), [0, ROOF(0.33) + 0.03, 0.335]]), { lo: 0.0015, bevel: 0, open0: true });
  const floor = [0.68, 0.9, 1.15, 1.42].map(z => section(z, far).slice(0, flat + 1).map(([x, y]) => [x * 1.04, y - Math.min(0.022, 0.8 * HIGH(z)), z])); dark.push(...slab(floor[0].map((_, i) => floor.map(q => q[i])), { lo: 0.0015, bevel: 0, open0: true }));
  return [part('ROOF_SCOOP', 'paint', both(scoop)), part('ROOF_CARBON', 'carbon', both(carbon)), part('ROOF_DUCT', 'plastic', both(dark))];
}
module.exports = { build };
