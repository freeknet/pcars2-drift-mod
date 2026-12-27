// F40 drift kit, sides: painted sill that swells into the rear fender, one NACA duct per side, and a carbon blade that kicks up at the rear wheel.
// Original shapes. The left side is built and the right side is its exact mirror.
'use strict';
const { add, lerp, part, mirrorPart, chamfer, loft, slab, rivet, along, gridNormals } = require('./front.js').kit;
const RAD = Math.PI / 180, FLOOR = 0.069; // middle of the blade; its underside is 65 mm off the ground

// Stations along the car. The wheels at full lock reach z -0.874 (front) and 0.88 (rear); the ends sit inside the fender legs.
// The sill climbs steadily towards the rear fender and covers the F40's low side intake (z 0.20 to 0.61, y up to 0.398); its own duct replaces it.
// top: panel top edge [x, y], 3 to 4 mm outside the body skin; crease: [x, y]; foot: x on the blade; edge: blade outer x; lip: [length, fold angle];
// lift: the front end rises to meet the underside of the arch leg (y 0.10), so the blade grows out of the arch instead of hanging below it.
const SILL = [
  { z: -0.815, top: [0.941, 0.338], crease: [1.010, 0.218], foot: 0.955, lift: 0.024 },
  { z: -0.70, top: [0.941, 0.332], crease: [1.008, 0.210], foot: 0.955, lift: 0.014 },
  { z: -0.50, top: [0.941, 0.325], crease: [1.003, 0.197], foot: 0.952, lift: 0 },
  { z: -0.10, top: [0.942, 0.322], crease: [0.999, 0.183], foot: 0.947, lift: 0 },
  { z: 0.12, top: [0.942, 0.336], crease: [1.002, 0.188], foot: 0.950, lift: 0 },
  { z: 0.32, top: [0.942, 0.362], crease: [1.012, 0.205], foot: 0.958, lift: 0 },
  { z: 0.52, top: [0.942, 0.396], crease: [1.032, 0.241], foot: 0.972, lift: 0 },
  { z: 0.715, top: [0.942, 0.432], crease: [1.062, 0.295], foot: 0.990, lift: 0 },
];
const BLADE = [
  { z: -0.815, foot: 0.955, edge: 0.985, lip: [0.030, 14], lift: 0.024 },
  { z: -0.70, foot: 0.955, edge: 1.014, lip: [0.032, 14], lift: 0.014 },
  { z: -0.50, foot: 0.952, edge: 1.040, lip: [0.034, 14], lift: 0 },
  { z: -0.02, foot: 0.947, edge: 1.052, lip: [0.034, 14], lift: 0 },
  { z: 0.38, foot: 0.960, edge: 1.076, lip: [0.050, 36], lift: 0 },
  { z: 0.715, foot: 0.990, edge: 1.094, lip: [0.165, 85], lift: 0 },
];
const at = (S, j, z) => { let i = 0; while (i < S.length - 2 && S[i + 1][j][2] < z) i++; return lerp(S[i][j], S[i + 1][j], (z - S[i][j][2]) / (S[i + 1][j][2] - S[i][j][2])); };
const column = (S, z) => S[0].map((_, j) => at(S, j, z));

// The classic NACA outline: half width along the duct, from the point at the front (0) to the lip at the rear (1).
const NACA = [[0, 0.042], [0.1, 0.084], [0.2, 0.120], [0.3, 0.156], [0.4, 0.194], [0.5, 0.236], [0.6, 0.312], [0.7, 0.390], [0.8, 0.466], [0.9, 0.498], [1, 0.5]];
const DUCT = { from: -0.10, to: 0.46, mid: 0.51, span: 0.92, depth: 0.034 }; // z range; middle and full width as parts of the sill's upper face; depth at the lip

function sill(far) {
  const S = loft(SILL.map(({ z, top: [x, y], crease: c, foot, lift }) => {
    const p = [[x - 0.045, y + 0.014], [x + 0.012, y], [x + 0.016, y - 0.04], c, [foot, FLOOR + lift - 0.002]];
    return chamfer(p, 0.010).map(([a, b]) => [a, b, z]); // eight rows; the upper face lies between rows 4 and 5
  }), { cut: 0.06, step: far ? 0.2 : 0.08, crown: far ? 0 : 0.01, round: far ? 1 : 3 });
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
    return rows.map(([a, b]) => [a, b, k === BLADE.length - 1 ? 0.785 + (b - FLOOR) * 0.2 : z]); // raked tail
  }), { cut: 0.07, step: far ? 0.2 : 0.09, crown: far ? 0 : 0.008, round: far ? 1 : 3 });
}

function build({ detail = 'near' } = {}) {
  const far = detail === 'far', { S, i0, i1 } = sill(far), K = blade(far), lo = (i, j) => j ? 0.008 : 0.0035; // row 0 is the edge on the body
  const L = [part('SKIRT_L', 'carbon', slab(K, { hi: 0.004, lo: 0.004, bevel: far ? 0 : 0.0025 }))];
  if (far) { // the duct is a flat dark patch just above the skin
    const patch = [0, 0.5, 0.8, 1].map(t => { const c = column(S, DUCT.from + (DUCT.to - DUCT.from) * t), h = DUCT.span * NACA[t * 10][1]; return [-1, 1].map(s => add(lerp(c[4], c[5], DUCT.mid + s * h), [0.003, 0.002, 0])); });
    L.push(part('SILL_L', 'paint', slab(S, { lo, bevel: 0 })), part('SILL_VENT_L', 'plastic', slab(patch, { lo: 0.002, bevel: 0 })));
  } else {
    L.push(part('SILL_L', 'paint', slab(S, { lo, hole: (i, j) => j === 5 && i >= i0 && i < i1 })), part('SILL_VENT_L', 'plastic', slab(duct(S, i0, i1), { lo: 0.0015, bevel: 0 })));
    L.push(part('SKIRT_HARDWARE_L', 'metal', along(S, 2, 0.45).flatMap(rivet), 56));
  }
  return [...L, ...L.map(p => mirrorPart(p, p.name.replace(/_L$/, '_R')))];
}
module.exports = { build };
