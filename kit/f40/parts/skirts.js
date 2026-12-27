// F40 drift kit, sides: riveted sill panel with gills, folded carbon skirt, winglets and struts that link the flares.
// Original shapes. The left side is built and the right side is its exact mirror.
'use strict';
const { add, sub, norm, lerp, part, mirrorPart, chamfer, loft, slab, lathe, rod, rivet, along, gridNormals } = require('./front.js').kit;
const RAD = Math.PI / 180;

// Stations along the car. The wheels at full lock reach z -0.874 (front) and 0.88 (rear); the ends sit inside the flare legs.
// top: panel top edge [body x there, y]; crease: [x, y]; foot: x on the skirt; edge: skirt outer x; lip: [length, fold angle]
const ST = [
  { z: -0.815, top: [0.938, 0.375], crease: [1.02, 0.29], foot: 0.965, edge: 1.046, lip: [0.15, 84] },
  { z: -0.52, top: [0.934, 0.332], crease: [1.0, 0.208], foot: 0.95, edge: 1.046, lip: [0.055, 42] },
  { z: -0.02, top: [0.933, 0.305], crease: [0.99, 0.166], foot: 0.945, edge: 1.052, lip: [0.036, 18] },
  { z: 0.38, top: [0.935, 0.325], crease: [1.008, 0.196], foot: 0.958, edge: 1.076, lip: [0.055, 40] },
  { z: 0.715, top: [0.943, 0.40], crease: [1.055, 0.3], foot: 0.99, edge: 1.116, lip: [0.18, 85] },
];
const GILLS = [-0.45, -0.03]; // z range of the vent in the upper sill face

function sill(far) {
  return loft(ST.map(({ z, top: [x, y], crease: c, foot }) => {
    const p = [[x - 0.045, y + 0.014], [x + 0.012, y], [x + 0.016, y - 0.04], c, [foot, 0.058]]; let q = far ? p : chamfer(p, 0.009);
    if (!far) q = [...q.slice(0, 5), lerp(q[4], q[5], 0.16), lerp(q[4], q[5], 0.86), ...q.slice(5)]; // rows 5 and 6 frame the gills
    return q.map(([a, b]) => [a, b, z]);
  }), { cut: 0.035, step: far ? 0.2 : 0.08, crown: far ? 0 : 0.01, round: far ? 1 : 2 });
}
// The inner edge turns up into the floor, the outer edge folds up into a fin at both ends.
function skirt(far) {
  return loft(ST.map(({ z, foot, edge, lip: [L, a] }, k) => {
    const Y = 0.06, rows = far ? [[0.845, Y + 0.05], [0.845, Y], [edge, Y]] : [[0.845, Y + 0.05], [0.845, Y], [foot, Y], [edge, Y]], end = k === 4 ? 0.8 : z; let [x, y] = [edge, Y];
    for (const [l, w] of far ? [[L * 0.6, a], [L * 0.4, a * 0.8]] : [[0.01, a / 3], [0.01, a * 2 / 3], [(L - 0.02) * 0.6, a], [(L - 0.02) * 0.4, a * 0.8]]) rows.push([x += l * Math.cos(w * RAD), y += l * Math.sin(w * RAD)]);
    return rows.map(([a, b]) => [a, b, end]);
  }), { cut: 0.035, step: far ? 0.2 : 0.09, crown: far ? 0 : 0.008, round: far ? 1 : 2 });
}
// Overlapping gill plates across the vent, evenly spaced: front edge tucked in, rear edge lifted, lower end swept back.
function gills(S, i0, i1) {
  const N = gridNormals(S), n = 7, za = S[i0][5][2], zb = S[i1][5][2], pitch = (zb - za) / (n + 0.45), out = [];
  const at = (z, j) => { let i = i0; while (i < i1 - 1 && S[i + 1][j][2] < z) i++; const t = (z - S[i][j][2]) / (S[i + 1][j][2] - S[i][j][2]); return [lerp(S[i][j], S[i + 1][j], t), lerp(N[i][j], N[i + 1][j], t)]; };
  for (let k = 0; k < n; k++) out.push(...slab([0, 0.5, 1].map(u => [5, 6].map(j => {
    const [p, m] = at(Math.min(zb, Math.max(za, za + pitch * (k + u * 0.92 + (j === 6 ? 0.45 : 0)))), j); return add(add(p, m, -0.009 + 0.021 * u), [0, j === 5 ? 0.004 : -0.004, 0]);
  })), { hi: 0.002, lo: 0.002, bevel: 0.0008 }));
  return out;
}
// Winglet rows: z, height, inner x, width, end fin height.
const REAR = [[0.27, 0.196, 0.965, 0.04, 0.012], [0.42, 0.203, 0.97, 0.135, 0.04], [0.6, 0.23, 0.98, 0.155, 0.085], [0.77, 0.285, 1.03, 0.110, 0.125]];
const FRONT = [[-0.795, 0.25, 0.98, 0.088, 0.1], [-0.66, 0.212, 0.965, 0.098, 0.055], [-0.47, 0.186, 0.955, 0.04, 0.012]];
function winglet(rows, far, tail) {
  const opt = { cut: 0.03, step: far ? 0.2 : 0.07, crown: far ? 0 : 0.01, round: far ? 0 : 1 };
  const blade = loft(rows.map(([z, y, x, w]) => (far ? [0, 1] : [0, 0.5, 1]).map(t => [x + w * t, y + w * 0.08 * t * t, z])), opt);
  const fin = loft(rows.map(([z, y, x, w, h], i) => (far ? [0, 1] : [0, 0.5, 1]).map(t => [x + w - 0.004 + h * t * 0.15, y + w * 0.08 - h * 0.24 + h * 1.24 * t, z + (i === tail ? (i ? 1 : -1) * 0.045 * (t - 0.25) : 0)])), opt);
  return { blade, fin };
}
// Short strut from the skirt edge to the sill crease, with a foot and a hex nut at each end.
function strut(z, S, K, far) {
  const pick = (P, j, zz) => { let i = 0; while (i < P.length - 2 && P[i + 1][j][2] < zz) i++; const a = P[i][j], b = P[i + 1][j]; return lerp(a, b, (zz - a[2]) / (b[2] - a[2])); };
  const a = add(pick(K, far ? 2 : 3, z), [-0.014, 0.004, 0]), b = add(pick(S, far ? 3 : 7, z + 0.03), [-0.003, -0.03, 0]), d = norm(sub(b, a)), out = rod(add(a, d, -0.004), add(b, d, 0.012), 0.004, far ? 3 : 8);
  if (!far) out.push(...lathe(a, [0, 1, 0], [[0, -0.002], [0.012, -0.002], [0.012, 0.0025], [0.0085, 0.0025], [0.0085, 0.009], [0, 0.009]], 6), ...lathe(add(a, d, 0.02), d, [[0, 0], [0.0068, 0], [0.0068, 0.008], [0, 0.008]], 6), ...lathe(b, [1, 0, 0], [[0, -0.02], [0.011, -0.02], [0.011, 0.004], [0.007, 0.007], [0, 0.007]], 8));
  return out;
}

function build({ detail = 'near' } = {}) {
  const far = detail === 'far', bv = b => far ? 0 : b, S = sill(far), K = skirt(far), wings = [winglet(REAR, far, 3), winglet(FRONT, far, 0)];
  const carbon = slab(K, { hi: 0.004, lo: 0.004, bevel: bv(0.0025) });
  for (const w of wings) carbon.push(...slab(w.blade, { hi: 0.004, lo: 0.004, bevel: bv(0.0025) }), ...slab(w.fin, { hi: 0.003, lo: 0.003, bevel: bv(0.0015) }));

  const find = z => S.reduce((b, c, i) => Math.abs(c[4][2] - z) < Math.abs(S[b][4][2] - z) ? i : b, 0), [i0, i1] = GILLS.map(find);
  const metal = [-0.3, 0.02, 0.3].flatMap(z => strut(z, S, K, far)), L = [];
  if (far) L.push(part('SILL_L', 'paint', slab(S, { bevel: 0 })), part('SILL_VENT_L', 'plastic', slab([-0.44, -0.24, -0.04].map(z => { let i = 0; while (S[i + 1][2][2] < z) i++; const t = (z - S[i][2][2]) / (S[i + 1][2][2] - S[i][2][2]), c = S[i].map((p, j) => lerp(p, S[i + 1][j], t)); return [0.22, 0.8].map(v => add(lerp(c[2], c[3], v), [0.003, 0.001, 0])); }), { lo: 0.002, bevel: 0 })));
  else {
    const back = S.slice(i0, i1 + 1).map((c, k) => { const N = gridNormals(S)[i0 + k]; return [4, 7].map(j => add(c[Math.min(j, 7)], N[j], -0.013)); });
    L.push(part('SILL_L', 'paint', slab(S, { hole: (i, j) => j === 5 && i >= i0 && i < i1 })), part('SILL_VENT_L', 'plastic', slab(back, { lo: 0.002, bevel: 0 })));
    carbon.push(...gills(S, i0, i1));
    metal.push(...[along(S, 2, 0.45), along(K, 2, 0.2, { hi: 0.004 }), ...wings.map(w => along(w.fin, 0, 0.55, { hi: 0.003, back: true, end: 0.06 }))].flat().flatMap(rivet));
  }
  L.push(part('SKIRT_L', 'carbon', carbon), part('SKIRT_HARDWARE_L', 'metal', metal, 56));
  return [...L, ...L.map(p => mirrorPart(p, p.name.replace(/_L$/, '_R')))];
}
module.exports = { build };
