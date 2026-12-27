// F40 drift kit, sides: painted sill that swells into the rear fender, one NACA duct per side, and a carbon blade that kicks up at the rear wheel.
// Original shapes. The left side is built and the right side is its exact mirror.
'use strict';
const { add, lerp, part, mirrorPart, chamfer, loft, slab, rivet, along, gridNormals } = require('./front.js').kit, { leg } = require('./flares.js');
const RAD = Math.PI / 180, FLOOR = 0.069; // middle of the blade; its underside is 65 mm off the ground

// Stations along the car. The wheels at full lock reach z -0.874 (front) and 0.88 (rear). The front end sits inside the fender's leg.
// The sill climbs steadily towards the rear fender and covers the F40's low side intake (z 0.20 to 0.61, y up to 0.398); its own duct replaces it.
// top: panel top edge [x, y], 3 to 4 mm outside the body skin; crease: [x, y]; foot: x on the blade; edge: blade outer x; lip: [length, fold angle];
// lift: the front end rises to meet the underside of the arch leg (y 0.10), so the blade grows out of the arch instead of hanging below it.
const SILL = [
  { z: -0.815, top: [0.941, 0.338], crease: [1.032, 0.226], foot: 0.972, lift: 0.024 },
  { z: -0.70, top: [0.941, 0.332], crease: [1.020, 0.214], foot: 0.963, lift: 0.014 },
  { z: -0.50, top: [0.941, 0.325], crease: [1.006, 0.198], foot: 0.952, lift: 0 },
  { z: -0.10, top: [0.942, 0.322], crease: [0.999, 0.183], foot: 0.947, lift: 0 },
  { z: 0.12, top: [0.942, 0.336], crease: [1.008, 0.188], foot: 0.952, lift: 0 },
  { z: 0.32, top: [0.942, 0.362], crease: [1.027, 0.202], foot: 0.964, lift: 0 },
  { z: 0.52, top: [0.942, 0.396], crease: [1.056, 0.222], foot: 0.982, lift: 0 },
];
// Behind the door the sill runs on over the rear fender: its top edge follows the fender's front face up to the intake, and its crease dies away
// into the flank and ends under the carbon arch lip (z 0.827). Every point stays at least 4 mm outside the fender. y: top edge; crease; foot.
const RUN = [
  { z: 0.610, y: 0.411, crease: [1.077, 0.238], foot: 0.998 }, { z: 0.650, y: 0.417, crease: [1.086, 0.247], foot: 1.008 }, { z: 0.690, y: 0.422, crease: [1.095, 0.259], foot: 1.018 },
  { z: 0.725, y: 0.426, crease: [1.101, 0.272], foot: 1.028 }, { z: 0.755, y: 0.429, crease: [1.106, 0.285], foot: 1.038 }, { z: 0.780, y: 0.431, crease: [1.108, 0.298], foot: 1.046 },
  { z: 0.805, y: 0.433, crease: [1.106, 0.312], foot: 1.050 }, { z: 0.825, y: 0.434, crease: [1.102, 0.324], foot: 1.050 }, { z: 0.845, y: 0.435, crease: [1.098, 0.336], foot: 1.050 },
];
const BLADE = [
  { z: -0.815, foot: 0.972, edge: 1.016, lip: [0.030, 14], lift: 0.024 },
  { z: -0.70, foot: 0.963, edge: 1.026, lip: [0.032, 14], lift: 0.014 },
  { z: -0.50, foot: 0.952, edge: 1.040, lip: [0.034, 14], lift: 0 },
  { z: -0.02, foot: 0.947, edge: 1.052, lip: [0.034, 14], lift: 0 },
  { z: 0.38, foot: 0.960, edge: 1.076, lip: [0.050, 36], lift: 0 },
  { z: 0.760, foot: 1.034, edge: 1.098, lip: [0.165, 85], lift: 0 },
];
const at = (S, j, z) => { let i = 0; while (i < S.length - 2 && S[i + 1][j][2] < z) i++; return lerp(S[i][j], S[i + 1][j], (z - S[i][j][2]) / (S[i + 1][j][2] - S[i][j][2])); };
const column = (S, z) => S[0].map((_, j) => at(S, j, z));

// The classic NACA outline: half width along the duct, from the point at the front (0) to the lip at the rear (1).
const NACA = [[0, 0.042], [0.1, 0.084], [0.2, 0.120], [0.3, 0.156], [0.4, 0.194], [0.5, 0.236], [0.6, 0.312], [0.7, 0.390], [0.8, 0.466], [0.9, 0.498], [1, 0.5]];
const DUCT = { from: -0.10, to: 0.46, mid: 0.51, span: 0.92, depth: 0.034 }; // z range; middle and full width as parts of the sill's upper face; depth at the lip

function sill(far, stance) {
  const row = (p, z) => chamfer(p, 0.010).map(([a, b]) => [a, b, z]), face = leg(stance), out = (x, y, z, r = 0) => { const f = face(z, y) + 0.004; return (x + f + Math.hypot(x - f, r)) / 2; }; // the larger of the two, with a change-over rounded by r. Eight rows; the upper face lies between rows 4 and 5
  const S = loft([
    ...SILL.map(({ z, top: [x, y], crease: c, foot, lift }) => row([[x - 0.045, y + 0.014], [x + 0.012, y], [x + 0.016, y - 0.04], c, [foot, FLOOR + lift - 0.002]], z)),
    ...RUN.map(({ z, y, crease: [cx, cy], foot }) => { const x = out(0.954, y, z, 0.018); return row([[x - Math.min(0.057, 0.012 + Math.max(0, 0.76 - z) * 0.45), y + 0.014], [x, y], [out(0.958, y - 0.04, z, 0.018), y - 0.04], [out(cx, cy, z), cy], [out(foot, 0.075, z), FLOOR - 0.002]], z); }),
  ], { cut: 0.06, step: far ? 0.2 : 0.08, crown: far ? 0 : 0.01, round: far ? 1 : 3 });
  if (!far) { // behind the door the sill bends both ways: short even stations and a few smoothing passes keep streaks out of its highlight
    const from = S.findIndex(c => c[4][2] > 0.40), z0 = S[from][4][2], z1 = S.at(-1)[4][2], n = Math.round((z1 - z0) / 0.022), fine = Array.from({ length: n + 1 }, (_, i) => column(S, z0 + (z1 - z0) * i / n)); S.splice(from, S.length - from, ...fine);
    for (let k = 0; k < 24; k++) { const old = S.map(c => c.map(p => [...p])); for (let i = from + 1; i + 1 < S.length; i++) S[i] = old[i].map((p, j) => { const [a, b] = [old[i - 1][j], old[i + 1][j]], q = lerp(p, lerp(a, b, (p[2] - a[2]) / (b[2] - a[2])), 0.5); return [Math.max(q[0], p[2] > 0.60 ? face(p[2], q[1]) + 0.003 : 0), q[1], q[2]]; }); }
  }
  if (far) return { S };
  // Two extra rows run along the edges of the duct, so that cutting out the cells between them leaves its outline.
  const zs = NACA.map(([t]) => DUCT.from + (DUCT.to - DUCT.from) * t), keep = S.filter(c => zs.every(z => Math.abs(c[4][2] - z) > 0.012)), all = [...keep, ...zs.map(z => column(S, z))].sort((a, b) => a[4][2] - b[4][2]);
  const half = z => { const t = Math.min(1, Math.max(0, (z - DUCT.from) / (DUCT.to - DUCT.from))), i = Math.min(9, Math.floor(t * 10 + 1e-6)); return DUCT.span * (NACA[i][1] + (NACA[i + 1][1] - NACA[i][1]) * (t * 10 - i)); };
  const rows = all.map(c => [...c.slice(0, 5), ...[-1, 1].map(s => lerp(c[4], c[5], DUCT.mid + s * half(c[4][2]))), ...c.slice(5)]);
  const near = z => rows.reduce((b, c, i) => Math.abs(c[4][2] - z) < Math.abs(rows[b][4][2] - z) ? i : b, 0);
  return { S: rows, i0: near(DUCT.from), i1: near(DUCT.to) };
}
// Dark ramp behind the opening: level with the skin at the point, 34 mm deep at the lip (half that along its upper edge, which lies closest to the body), and on for 50 mm under the skin.
function duct(S, i0, i1) {
  const N = gridNormals(S), ring = (c, n, d) => [[5, 0.006], [5, d * 0.55], [6, d], [6, 0.006]].map(([j, k]) => add(c[j], n[j], -k)), out = [];
  for (let i = i0; i <= i1; i++) out.push(ring(S[i], N[i], 0.008 + (DUCT.depth - 0.008) * (S[i][4][2] - DUCT.from) / (DUCT.to - DUCT.from)));
  const back = out.at(-1).map(p => add(p, [0.004, 0.006, 0.05])); return [...out, back, back.map((_, j) => back[j < 2 ? 0 : 3])];
}
// The inner edge turns up into the floor. The outer edge has a small lip that folds up into a fin ahead of the rear wheel.
function blade(far) {
  return loft(BLADE.map(({ z, foot, edge, lip: [L, a], lift }, k) => {
    const low = FLOOR + lift, rows = [[0.86, low + 0.04], [0.86, low], ...(far ? [] : [[foot, low]]), [edge, low]]; let [x, y] = [edge, low];
    for (const [l, w] of far ? [[L * 0.6, a], [L * 0.4, a * 0.9]] : [[0.012, a / 3], [0.012, a * 2 / 3], [(L - 0.024) * 0.6, a], [(L - 0.024) * 0.4, a * 0.9]]) rows.push([x += l * Math.cos(w * RAD), y += l * Math.sin(w * RAD)]);
    return rows.map(([a, b]) => [a, b, k === BLADE.length - 1 ? 0.848 + (b - FLOOR) * 0.02 : z]); // the tail laps over the front edge of the arch lip
  }), { cut: 0.07, step: far ? 0.2 : 0.09, crown: far ? 0 : 0.008, round: far ? 1 : 3 });
}

function build({ stance = require('../stance.json'), detail = 'near' } = {}) {
  const far = detail === 'far', { S, i0, i1 } = sill(far, stance), K = blade(far), lo = (i, j) => j ? 0.008 : 0.0035; // row 0 is the edge on the body
  const L = [part('SKIRT_L', 'carbon', slab(K, { hi: 0.004, lo: 0.004, bevel: far ? 0 : 0.0025 }))];
  // Dark bulkhead across the sill's open rear end, which would show body colour from behind.
  const end = S.at(-1).slice(1), cap = slab([end.map(p => [1.0, p[1], 0.8465]), end.map(p => [Math.max(1.002, p[0] - 0.0015), p[1], 0.8465])], { hi: 0.001, lo: 0.001, bevel: 0 });
  if (far) { // the duct is a flat dark patch just above the skin
    const patch = [0, 0.5, 0.8, 1].map(t => { const c = column(S, DUCT.from + (DUCT.to - DUCT.from) * t), h = DUCT.span * NACA[t * 10][1]; return [-1, 1].map(s => add(lerp(c[4], c[5], DUCT.mid + s * h), [0.003, 0.002, 0])); });
    L.push(part('SILL_L', 'paint', slab(S, { lo, bevel: 0 })), part('SILL_VENT_L', 'plastic', [...slab(patch, { lo: 0.002, bevel: 0 }), ...cap]));
  } else {
    L.push(part('SILL_L', 'paint', slab(S, { lo, hole: (i, j) => j === 5 && i >= i0 && i < i1 })), part('SILL_VENT_L', 'plastic', [...slab(duct(S, i0, i1), { lo: 0.0015, bevel: 0 }), ...cap]));
    L.push(part('SKIRT_HARDWARE_L', 'metal', along(S.filter(c => c[0][2] < 0.62), 2, 0.45).flatMap(rivet), 56));
  }
  return [...L, ...L.map(p => mirrorPart(p, p.name.replace(/_L$/, '_R')))];
}
module.exports = { build };
