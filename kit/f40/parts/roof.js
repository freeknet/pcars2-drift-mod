// F40 kit, roof: ram scoop that runs into a louvred spine down the engine cover. Original shapes only.
'use strict';
const { lib } = require('./rear.js');
const { table, corners, plate, slice, cutAt, mapped, track, rivets, kit } = lib;

const ROOF = table([[-0.29, 1.056], [0, 1.091], [0.63, 1.047], [1.656, 0.811], [1.745, 0.812]]); // top of the stock roof and engine cover on the centre line
// Cross-section by z: half width at the top, height, half width at the base, height of the centre ridge.
// Behind the roof edge the spine pinches in quickly, to leave the driver a view past it on both sides.
const ROWS = [[-0.12, 0.205, 0.112, 0.240, 0.012], [0.22, 0.200, 0.126, 0.236, 0.012], [0.55, 0.152, 0.1195, 0.194, 0.012], [0.63, 0.124, 0.1100, 0.164, 0.011], [0.77, 0.069, 0.0950, 0.100, 0.009], [1.10, 0.058, 0.0660, 0.085, 0.008], [1.62, 0.042, 0.0480, 0.064, 0.007]];
const [TOP, HIGH, BASE, RIDGE] = [1, 2, 3, 4].map(k => table(ROWS.map(r => [r[0], r[k]]))), LIFT = 0.004;
const SINK = table([[0.86, 0.012], [1.10, 0.045]]); // the cockpit lining sits just under the roof, so the skirt goes deep only behind z = 0.87
// The skin is one sheet, folded across: ridge, top, bevel, side wall, riveted flange, and a skirt that sinks into the roof.
const U = [0, 0.190, 0.202, 0.325, 0.337, 0.375, 0.383, 0.428];
function M(u, z, w) {
  const b = ROOF(z) + LIFT, t = b + HIGH(z), a = TOP(z), c = BASE(z), r = RIDGE(z);
  const pts = [[0, t + r], [a - 0.009, t], [a, t - 0.009], [c - 0.004, b + 0.009], [c + 0.006, b], [c + 0.038, b], [c + 0.043, b - 0.005], [c + 0.044, b - SINK(z)]];
  const [x, y] = track(pts, U, 1, [0, 1])(u, w); return [x, y, z];
}
const seam = (a, b) => Math.abs(a[0]) < 1e-9 && Math.abs(b[0]) < 1e-9;
const wrap = (soup, map = M) => mapped(cutAt(cutAt(soup, 0, U.slice(1, -1)), 1, [0, 0.86, ...ROWS.slice(1, -1).map(r => r[0])]), map); // cut on every fold line, then fold

function build({ detail = 'near' } = {}) {
  const near = detail !== 'far', K = kit(), bev = near ? 0.0025 : 0, end = 1.60;
  // Skin. The mouth is raked: the side walls reach further forward than the top lip.
  const lip = [[0, -0.045], [0.190, -0.020], [0.325, -0.092]], out = [...lip, [0.350, -0.112], [0.383, -0.095], [0.428, -0.075], [0.428, end - 0.02], [0.383, end], [0, end]];
  const vent = i => { const z = 0.700 + i * 0.082; return [[0.026, z], [0.168, z + 0.052], [0.168, z + 0.084], [0.026, z + 0.032]]; }, gill = i => { const z = 0.34 + i * 0.066; return [[0.222, z], [0.308, z - 0.040], [0.308, z - 0.012], [0.222, z + 0.028]]; };
  const vents = Array.from({ length: near ? 10 : 5 }, (_, i) => vent(near ? i : 2 * i + 0.5)), gills = near ? [0, 1, 2, 3].map(gill) : [];
  K.add('ROOF_SCOOP', 'paint', wrap(plate(out, { holes: near ? [...vents, ...gills].map(h => corners(h, 0.006)) : vents, t: 0.008, bevel: bev, open: seam })), { mirror: true });
  // Carbon trim round the mouth.
  const trim = [...lip.map(([u, z]) => [u, z - 0.004]), [0.325, -0.050], [0.190, 0.022], [0, -0.003]];
  K.add('ROOF_CARBON', 'carbon', wrap(plate(trim, { t: 0.0045, bevel: near ? 0.0015 : 0, open: seam }), (u, v, w) => M(u, v, w + 0.0075)), { mirror: true });
  // Floor of the mouth: a chin sunk into the roof.
  const chin = [[0, -0.165], [0.150, -0.155], [0.268, -0.118], [0.262, -0.100], [0.232, -0.080], [0.232, 0.12], [0, 0.12]];
  K.add('ROOF_CARBON', 'carbon', mapped(slice(plate(chin, { t: 0.022, bevel: near ? 0.004 : 0, open: seam }), p => p[1]), (u, v, w) => [u, ROOF(v) + w - 0.012, v]), { mirror: true });
  // Dark duct: lining behind the mouth, a ramp that closes it, and backing behind all louvres.
  const dark = (poly, d) => K.add('ROOF_DUCT', 'plastic', wrap(plate(poly, { t: 0.002, bevel: 0, open: seam }), (u, v, w) => M(u, v, w - d)), { mirror: true });
  dark([[0, -0.030], [0.190, -0.006], [0.325, -0.078], [0.325, 0.30], [0, 0.30]], 0.0025);
  K.add('ROOF_DUCT', 'plastic', mapped(plate([[0, 0], [1, 0], [1, 1], [0, 1]], { t: 0.01, bevel: 0, open: seam }), (u, v, w) => { const z = 0.06 + v * 0.22 + w; return [u * (v > 0.5 ? TOP(z) - 0.004 : BASE(z) - 0.004), ROOF(z) + 0.006 + v * (HIGH(z) - 0.004), z]; }), { mirror: true });
  dark([[0, 0.23], [0.318, 0.23], [0.318, end - 0.02], [0, end - 0.02]], 0.024);
  K.add('ROOF_DUCT', 'plastic', mapped(plate([[0, 0], [1, 0], [0.62, 1], [0, 1.12]], { t: 0.004, bevel: 0, open: seam }), (u, v, w) => [u * (BASE(end) - 0.004), ROOF(end) - 0.01 + v * (HIGH(end) + 0.010), end - 0.016 + w]), { mirror: true });
  if (!near) return K.parts();
  // Two vanes in the mouth.
  const z1 = 0.17, vane = [[-0.080, ROOF(-0.08) - 0.005], [z1, ROOF(z1)], [z1, ROOF(z1) + HIGH(z1)], [-0.028, ROOF(-0.028) + HIGH(-0.028) + 0.004]];
  for (const x of [0.066]) K.add('ROOF_CARBON', 'carbon', mapped(plate(vane, { t: 0.006, bevel: 0.002, back: 0.002 }), (u, v, w) => [x + w - 0.003, v, u]), { mirror: true });
  // Louvre blades: each rises towards the tail and stands a little proud of the skin.
  vents.forEach(([[u0, z0], [u1, z2]]) => K.add('ROOF_CARBON', 'carbon', wrapBlade(u0, z0, u1, z2), { mirror: true }));
  const row = []; for (let z = -0.075; z < end - 0.02; z += 0.09) row.push([0.357, z]);
  K.add('ROOF_FASTENERS', 'metal', rivets(row, M, 0.008), { mirror: true, crease: 75 });
  K.add('ROOF_FASTENERS', 'metal', rivets([[0.035, -0.024], [0.105, -0.015], [0.172, -0.006], [0.235, -0.027], [0.292, -0.058]], M, 0.012, 0.0055), { mirror: true, crease: 75 });
  K.add('ROOF_FASTENERS', 'metal', rivets([[0.05, -0.145], [0.14, -0.137], [0.225, -0.113]], (u, v, w) => [u, ROOF(v) + w - 0.012, v], 0.022), { mirror: true, crease: 75 });
  return K.parts();
}
function wrapBlade(u0, z0, u1, z1) { return mapped(plate([[u0 - 0.004, 0], [u1 + 0.004, 0], [u1 + 0.004, 0.036], [u0 - 0.004, 0.036]], { t: 0.003, bevel: 0.001 }), (u, v, w) => M(u, z0 + (u - u0) / (u1 - u0) * (z1 - z0) + v * 0.95 - 0.002, w - 0.012 + v * 0.62)); }
module.exports = { build };
