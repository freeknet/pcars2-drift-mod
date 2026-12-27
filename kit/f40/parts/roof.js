// F40 drift kit, roof: one low ram scoop, about 75 mm tall, that tapers in a straight line and ends over the F40's own clear engine cover.
// Mouth with vanes and mesh, a carbon base plate under the tail, an outlet with mesh and fins at its end, screws and an aerial. Original shapes only.
'use strict';
const { add, sub, mul, dot, cross, norm, lerp, mirror, part, slab, sheet, solid, lathe, along, screw, rings, face, box, inset, tube, lattice, join, twin, finished } = require('./front.js').kit;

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
    return j === zs.length - 1 ? [x, ROOF(zz) - SINK, zz] : [x, y, zz]; // the last row closes the tail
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

// ---------- fittings ----------
const SKIN = 0.005, END = 0.745; // the skin lies this far above the section; here it ends, and the outlet carries on to TAIL
// Carbon base plate under the tail, 6 mm wider than the foot. In the game the tail stands free over the clear engine cover: the plate closes it from
// below and gives it a finished edge.
function plate(far) {
  const zs = far ? [0.40, 0.766] : [0.40, 0.41, 0.49, 0.58, 0.67, 0.766], wide = z => BASE(z) + FOOT(z) + (far ? 0.0085 : 0.0065) - (!far && z < 0.405 ? 0.010 : 0);
  const rows = zs.map(z => { const w = wide(z), y = ROOF(z) + 0.0035; return (far ? [[w - 0.012, 0], [w, 0], [w, -0.030], [0, -0.031]] : [[w - 0.012, 0], [w - 0.0015, 0], [w, -0.0015], [w, -0.028], [w - 0.003, -0.0305], [0, -0.031]]).map(([x, h]) => [x, y + h, z]); });
  const front = rows[0], tris = sheet(rows), m = [0, ROOF(0.40) - 0.01, 0.40]; for (let k = 0; k + 1 < front.length; k++) tris.push([m, front[k], front[k + 1]]);
  return tris.map(t => { const c = cross(sub(t[1], t[0]), sub(t[2], t[0])), q = mul(add(add(t[0], t[1]), t[2]), 1 / 3); return dot(c, sub(q, [0, ROOF(q[2]) - 0.011, Math.max(0.41, Math.min(0.75, q[2]))])) < 0 ? [t[0], t[2], t[1]] : t; });
}
// Outlet at the tail: carbon frame, mesh, and upright fins between the two.
function outlet(far) {
  const w = 0.284, h = 0.045, cy = ROOF(TAIL) - 0.0055, o = box(w, h, far ? 0.006 : 0.009, far ? 2 : 5, [0, cy]), z0 = 0.742, z1 = TAIL + 0.006, at = (d, z) => inset(o, d).map(([x, y]) => [x, y, z]);
  const section = far ? [at(0, z0), at(0, z1), at(0.005, z1), at(0.005, 0.756)] : [at(0, z0), at(0, z1 - 0.002), at(0.0018, z1), at(0.0035, z1), at(0.005, z1 - 0.002), at(0.005, 0.756)];
  const ring = o.map((_, i) => section.map(l => l[i])), frame = solid(rings([...ring, ring[0]])), hole = section.at(-1).map(([x, y]) => [x, y, 0.757]), dark = hole.map((p, i) => [[0, cy, 0.757], p, hole[(i + 1) % hole.length]]); if (far) return { frame, dark: face(dark, [0, 0, 1]) };
  const fins = [-0.088, -0.044, 0, 0.044, 0.088].flatMap(x => slab([[z1 - 0.013, h / 2 - 0.004], [z1 - 0.0015, h / 2 - 0.004]].map(([z, r]) => [-r, r].map(y => [x, cy + y, z])), { hi: 0.0012, lo: 0.0012, bevel: 0.0006 }));
  return { frame: [...frame, ...fins], dark: face(dark, [0, 0, 1]), wires: lattice('ROOF_MESH', (u, v) => [u, cy - h / 2 + 0.005 + v, 0.762], [-w / 2 + 0.006, w / 2 - 0.006], () => h - 0.010, { pitch: 0.018, slope: 0.62, w: 0.0020, out: [0, 0, 1] }) };
}
// Mesh across the mouth, 35 mm in, and an upright carbon vane on each side in front of it.
function filler(inner) {
  const loop = inner.map(p => p(0.035)), k = loop.reduce((b, p, i) => p[0] > loop[b][0] ? i : b, 0), up = loop.slice(0, k + 1), low = loop.slice(k).toReversed();
  const on = (l, x) => { let i = 1; while (i < l.length - 1 && l[i][0] < x) i++; return lerp(l[i - 1], l[i], Math.min(1, Math.max(0, (x - l[i - 1][0]) / (l[i][0] - l[i - 1][0] || 1)))); }, tall = x => on(up, x)[1] - on(low, x)[1];
  const vane = x => { const a = on(low, x), b = on(up, x); return slab([0, 0.004, 0.033].map((d, i) => [-0.004, 0.004].map((e, j) => add(j ? b : a, [0, e, d - 0.033]))), { hi: 0.0017, lo: 0.0017, bevel: 0.0011 }); };
  return { wires: lattice('ROOF_MESH', (u, v) => { const a = on(low, u), b = on(up, u); return lerp(a, b, v / Math.max(1e-6, b[1] - a[1])); }, [0, loop[k][0] - 0.002], tall, { pitch: 0.022, slope: 0.55, w: 0.0026 }), vanes: vane(0.058) };
}
// Whip aerial on the ridge near the tail, with a rubber foot.
function aerial(far) {
  const z = 0.60, foot = [0, ROOF(z) + HIGH(z) + CROWN(z) + SKIN - 0.002, z], up = norm([0, 1, -0.10]), lean = norm([0, 0.90, 0.44]), root = add(foot, up, 0.026), tip = add(root, lean, 0.215); if (far) return tube([foot, root, tip], 0.0022, 3);
  return [...lathe(foot, up, [[0.017, 0], [0.016, 0.004], [0.008, 0.012], [0.0055, 0.024], [0.0036, 0.031], [0, 0.031]], 10), ...lathe(root, lean, [[0.0028, 0], [0.0014, 0.211], [0.0026, 0.213], [0.0026, 0.218], [0, 0.219]], 5)];
}

function build({ detail = 'near' } = {}) {
  const far = detail === 'far', both = t => [...t, ...mirror(t)], P = skin([...(far ? [NOSE, 0.10, 0.30, 0.52] : [NOSE, -0.06, 0, 0.05, 0.10, 0.20, 0.30, 0.41, 0.52, 0.64]), END, END + 0.002], far);
  const scoop = slab(P, { lo: SKIN, bevel: 0, open0: true });
  // Carbon frame with a rounded front edge, all the way round the mouth. Rows go from its inner loop (0) to its outer loop (1), which sinks into the roof.
  const inner = raked(far, -0.008, FLOOR, 0.045), outer = raked(far, 0.004, -0.020, 0.035), rows = far ? [[0, 0.05], [0, -0.012], [1, -0.012], [1, 0.003]] : [[0, 0.05], [0, 0], [0.2, -0.010], [0.6, -0.014], [0.9, -0.010], [1, -0.004], [1, 0.003]];
  const carbon = slab(inner.map((p, i) => rows.map(([t, dz]) => lerp(p(dz), outer[i](dz), t))), { lo: 0.001, bevel: 0, open0: true });
  // Dark duct behind the mouth, closed at the end. Its floor climbs, so a real roof up to about 10 mm higher than ROOF does not show through.
  const duct = [raked(far, -0.006, FLOOR - 0.002, 0.045).map(p => p(0.046)), ...[[0.02, 0.020], [0.12, 0.026], [0.24, 0.030]].map(([z, floor]) => mouth(z, far, -0.010, floor, 0.02).map(p => [p.x, p.y, z]))];
  const dark = slab(inner.map((_, i) => [...duct.map(d => d[i]), [0, ROOF(0.25) + 0.04, 0.255]]), { lo: 0.0015, bevel: 0, open0: true }), tail = outlet(far), fill = far ? { vanes: [] } : filler(inner);
  const out = [part('ROOF_SCOOP', 'paint', both(scoop)), join(part('ROOF_CARBON', 'carbon', both(carbon), 80), part('ROOF_CARBON', 'carbon', [...both([...plate(far), ...fill.vanes]), ...tail.frame], 40)), join(part('ROOF_DUCT', 'plastic', both(dark)), part('ROOF_DUCT', 'plastic', [...tail.dark, ...aerial(far)], 60, true))];
  if (far) return out;
  // Screws: a row over the mouth behind the frame, and one down the middle of each foot.
  const lift = ({ p, n }) => ({ p: add(p, n, -SKIN), n: mul(n, -1) }), foot = z => { const y = ROOF(z) + EDGE + SKIN, s = (ROOF(z + 0.02) - ROOF(z - 0.02)) / 0.04; return { p: [BASE(z) + FOOT(z) * 0.55, y, z], n: norm([0, 1, -s]) }; };
  const top = along(P, 0, 0.42, { gap: 0.060, open0: true, end: 0.05 }).map(lift), screws = [...top, ...[0.17, 0.26, 0.35, 0.44, 0.53, 0.62, 0.71].map(foot)];
  return [...out, part('ROOF_HARDWARE', 'metal', both(screws.flatMap(q => screw(q, 0.0072))), 75, true), finished(join(twin(fill.wires), tail.wires), 'dark')];
}
module.exports = { build };
