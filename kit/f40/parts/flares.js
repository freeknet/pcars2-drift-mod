// Wide over-fenders for the F40 kit (contract: kit/CONTRACT.md).
// Each fender is one smooth skin swept around the wheel arch: a flank that leans in -> a crisp crest -> a top that runs down into bonnet or
// deck -> a thin flange on the body, then a foot that goes down under the body skin. The rear flank runs on into the rear bumper, and the rear
// crest into the ducktail. A thin black liner hides the stock skin that would show inside the arch.
// Only the left side (x > 0) is modelled; the right side is its exact mirror. `node flares.js` runs the clearance and mesh checks.
'use strict';

// ---------- small vector kit ----------
const add = (a, b, s = 1) => a.map((v, k) => v + b[k] * s), sub = (a, b) => add(a, b, -1), mul = (a, s) => a.map(v => v * s);
const dot = (a, b) => a.reduce((t, v, k) => t + v * b[k], 0), len = a => Math.hypot(...a), unit = a => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t), bez = (a, b, c, t) => mix(mix(a, b, t), mix(b, c, t), t);
const mean = l => mul(l.reduce((a, b) => add(a, b)), 1 / l.length), towards = (a, b, d) => add(a, unit(sub(b, a)), d);
const around = l => l.reduce((t, p, i) => add(t, cross(p, l[(i + 1) % l.length])), [0, 0, 0]); // axis a closed outline runs round
const uniq = list => [...list].sort((a, b) => a - b).filter((v, i, l) => !i || v - l[i - 1] > 1e-6);
const table = rows => x => { let i = 0; while (i < rows.length - 2 && x > rows[i + 1][0]) i++; const [a, b] = [rows[i], rows[i + 1]]; return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))); };
const step = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, ramp = (d, e) => (d + Math.hypot(d, e)) / 2; // ramp: max(0, d) with a soft corner of size e
// Smooth curve steered by evenly spaced rows of numbers (cubic B-spline): it starts at the first row, ends at the last and has no kinks.
const spline = rows => t => {
  const n = rows.length - 1, k = Math.min(n - 1, Math.max(0, Math.floor(t))), s = Math.min(1, Math.max(0, t - k)), q = 1 - s;
  const row = i => i < 0 ? add(mul(rows[0], 2), rows[1], -1) : i > n ? add(mul(rows[n], 2), rows[n - 1], -1) : rows[i];
  return [q ** 3, 3 * s ** 3 - 6 * s * s + 4, 3 * q ** 3 - 6 * q * q + 4, s ** 3].reduce((v, w, i) => add(v, row(k - 1 + i), w / 6), rows[0].map(() => 0));
};

// ---------- shape tables (metres, left side) ----------
const SEAM = { z: 1.975, half: 0.965, corner: 0.858, low: 0.450, fall: 18, taper: 2.4 }; // where the rear fender runs into the bumper and the ducktail, as one surface. `corner` is the shoulder before it is rounded, the crest you see is at y 0.835; `low` the height of the cut edge there and `fall` its slope in degrees; `taper` how the tail draws in, see plan
const lean = y => 0.0235 * (ramp(y - 0.45, 0.03) / 0.35) ** 2 + 0.20 * ramp(0.42 - y, 0.012); // rear side view: leans in above y 0.45, folds under below 0.42
const DRAW = SEAM.z - 1.2255; // the tail draws in over this length, from the rear axle on
const panel = (n, u0, u1, w0, w1) => ({ kind: 'louvre', on: 'top', n, u0, u1, w0, w1 }); // a carbon insert with n blades across it, in a frame of its own
// ribs: one row per third of a u step along the fender, each steers a smooth curve.
//   z, y: the crest line in side view, before it is rounded; round: size of that rounding (small = crisp highlight)
//   flange, rise: width of the flange and height of its inner end; leave, land: how much steeper than a straight line the top leaves the crest and reaches the flange (above 0 = full, below 0 = hollow); soft: size of the last bend
const SHAPES = {
  front: {
    lip: 0.347, width: 1.054, ends: [0.10, 0.10], flankColumns: 9, bell: 0.012, // the flank swells by this much towards the arch
    plan: d => 0.022 * (d / 0.5) ** 2, lean: y => 0.016 * (Math.max(0, y - 0.45) / 0.35) ** 2 + 0.020 * (Math.max(0, 0.31 - y) / 0.21) ** 2 + 0.26 * ramp(y - 0.71, 0.025),
    ribs: [
      [-1.715, 0.100, 0.044, 0.034, 0.005, -0.2, -0.3, 0.05], [-1.716, 0.205, 0.044, 0.034, 0.005, -0.18, -0.28, 0.05], [-1.713, 0.310, 0.042, 0.034, 0.004, -0.12, -0.2, 0.05],
      [-1.695, 0.425, 0.036, 0.028, 0.002, -0.05, -0.08, 0.05], [-1.645, 0.545, 0.029, 0.024, 0.002, 0, 0, 0.05], [-1.565, 0.668, 0.023, 0.034, 0.02, 0, 0, 0.045],
      [-1.455, 0.764, 0.018, 0.044, 0.046, 0, 0, 0.04], [-1.325, 0.820, 0.016, 0.046, 0.061, -0.02, -0.04, 0.05], [-1.185, 0.840, 0.016, 0.046, 0.07, -0.04, -0.06, 0.05],
      [-1.045, 0.828, 0.017, 0.04, 0.055, -0.05, -0.08, 0.045], [-0.930, 0.766, 0.021, 0.032, 0.022, -0.05, -0.08, 0.035], [-0.862, 0.655, 0.026, 0.028, 0.004, -0.04, -0.1, 0.035],
      [-0.822, 0.545, 0.03, 0.028, 0.003, -0.04, -0.1, 0.035], [-0.802, 0.410, 0.034, 0.034, 0.005, -0.02, -0.05, 0.03], [-0.793, 0.260, 0.04, 0.034, 0.005, 0, 0, 0.03],
      [-0.790, 0.100, 0.044, 0.034, 0.005, 0, 0, 0.03],
    ],
    // how far the lip's return may reach inwards, by angle around the arch: the turning tyre sweeps close by
    inward: [[0, 0.075], [20, 0.060], [40, 0.036], [60, 0.022], [90, 0.020]],
    // flange edge: points on the body skin with the skin's direction, six per u step, read off the plain-text collision shape; the first seven are the line against the front bumper.
    // Points 6 to 10 are the exception: there the fender ends up to 50 mm sooner, where its front face dips under that shape. The real headlight reaches further
    // back than the shape shows, and in the game the old edge stood inside the lamp. LAMPS in ../check.js holds the room that must stay free. The real skin is
    // fatter than the shape there: on the game photos our fender comes out of it from x 0.90 on, so this edge is covered.
    edge: [
      [0.906, 0.1, -1.845, 0.993, 0.083, -0.086], [0.901, 0.139, -1.842, 0.974, 0.147, -0.17], [0.895, 0.178, -1.839, 0.947, 0.206, -0.246], [0.883, 0.219, -1.834, 0.917, 0.257, -0.305], [0.867, 0.272, -1.827, 0.889, 0.301, -0.345], [0.859, 0.344, -1.797, 0.796, 0.311, -0.519],
      [0.856, 0.412, -1.764, 0.546, 0.360, -0.757], [0.857, 0.474, -1.730, 0.429, 0.417, -0.801], [0.853, 0.534, -1.699, 0.369, 0.551, -0.748], [0.818, 0.576, -1.673, 0.230, 0.800, -0.554], [0.757, 0.594, -1.647, 0.257, 0.895, -0.364], [0.715, 0.609, -1.604, 0.135, 0.939, -0.318],
      [0.674, 0.629, -1.546, 0.078, 0.961, -0.265], [0.655, 0.654, -1.472, 0.065, 0.976, -0.21], [0.647, 0.666, -1.384, 0.075, 0.985, -0.155], [0.646, 0.672, -1.289, 0.091, 0.99, -0.111], [0.65, 0.679, -1.19, 0.114, 0.99, -0.077], [0.668, 0.688, -1.09, 0.15, 0.986, -0.047],
      [0.704, 0.691, -0.995, 0.24, 0.964, -0.018], [0.772, 0.687, -0.912, 0.41, 0.91, 0.01], [0.848, 0.663, -0.852, 0.66, 0.75, 0.028], [0.895, 0.620, -0.815, 0.846, 0.532, 0.03], [0.914, 0.568, -0.797, 0.946, 0.324, 0.021], [0.924, 0.508, -0.788, 0.985, 0.173, 0.011],
      [0.931, 0.444, -0.778, 0.997, 0.074, 0.004], [0.933, 0.379, -0.763, 1, 0.011, 0.001], [0.93, 0.316, -0.749, 1, -0.031, 0], [0.922, 0.256, -0.739, 0.998, -0.056, 0], [0.913, 0.2, -0.732, 0.998, -0.071, 0], [0.904, 0.149, -0.726, 0.997, -0.078, 0],
      [0.896, 0.101, -0.72, 0.997, -0.083, 0],
    ],
    foot: table([[0, 0.04], [0.7, 0.036], [0.92, 0.012], [1.5, 0.012], [1.7, 0.016], [2.7, 0.012], [3, 0.022], [3.35, 0.024], [3.6, 0.045], [4.3, 0.05], [5, 0.04]]), // depth below the skin; short beside the headlight, so that the foot stays out of the lamp too
    slant: table([[1.3, 0], [1.8, 1.2], [2.7, 1.2], [3.1, 0]]), // the foot runs inboard as it goes down, away from the tyre at full lock
    rivets: [1.68, 3.35], // the flange carries rivets and the rubber welt from here to here; further forward it lies under the stock skin, beside the headlight
    holes: [panel(5, 2.24, 2.855, 0.09, 0.68), { kind: 'vent', on: 'top', u0: 3.50, u1: 4.36, w0: 0.16, w1: 0.90, depth: [0.030, 0.024], vanes: 3, chord: [0.012, 0.014, -0.022] }],
  },
  rear: {
    lip: 0.362, width: 1.143, ends: [0.075], leave: 57, flankColumns: 16, seam: 4, // the arch line leaves the circle `leave` degrees above the hub and runs back to the bumper
    plan: d => d < 0 ? 0.038 * (d / 0.5) ** 2 : (1.143 - SEAM.half) * (d / DRAW) ** SEAM.taper, lean: (y, z) => lean(y) + 0.26 * ramp(y - 0.77, 0.05) * (1 - step((z - 1.48) / (SEAM.z - 1.48))),
    ribs: [
      [0.785, 0.075, 0.03, 0.036, 0.005, 0, 0, 0.03], [0.783, 0.190, 0.03, 0.036, 0.005, 0, 0, 0.03], [0.777, 0.300, 0.028, 0.036, 0.005, 0, 0, 0.03],
      [0.765, 0.410, 0.025, 0.036, 0.005, 0, 0, 0.03], [0.744, 0.525, 0.022, 0.036, 0.005, 0, 0, 0.03], [0.700, 0.660, 0.018, 0.036, 0.005, 0, 0, 0.03],
      [0.670, 0.738, 0.016, 0.036, 0.006, 0, 0, 0.03], [0.702, 0.776, 0.016, 0.036, 0.008, -0.06, -0.08, 0.04], [0.848, 0.843, 0.018, 0.036, 0.008, -0.12, -0.16, 0.05],
      [1.080, 0.878, 0.018, 0.036, 0.008, -0.15, -0.2, 0.06], [1.360, 0.890, 0.022, 0.034, 0.008, -0.14, -0.18, 0.05], [1.660, 0.877, 0.034, 0.026, 0.006, -0.07, -0.08, 0.04],
      [SEAM.z, SEAM.corner, 0.05, 0.014, 0.005, 0, 0, 0.03],
    ],
    inward: [[0, 0.150], [5, 0.150], [12, 0.050], [18, 0.014], [90, 0.014]],
    edge: [
      [0.906, 0.099, 0.665, 0.95, -0.311, -0.001], [0.916, 0.15, 0.655, 0.994, -0.108, -0.002], [0.921, 0.199, 0.645, 0.996, -0.093, -0.002], [0.928, 0.25, 0.635, 0.997, -0.076, -0.002], [0.934, 0.302, 0.625, 0.997, -0.074, -0.002], [0.941, 0.356, 0.616, 0.997, -0.076, -0.002],
      [0.948, 0.41, 0.605, 0.997, -0.076, -0.002], [0.951, 0.466, 0.592, 0.999, 0.02, -0.007], [0.950, 0.523, 0.579, 0.999, 0.045, -0.010], [0.947, 0.58, 0.566, 0.995, 0.099, -0.016], [0.939, 0.638, 0.553, 0.975, 0.22, -0.024], [0.922, 0.692, 0.542, 0.906, 0.422, -0.041],
      [0.896, 0.733, 0.548, 0.741, 0.669, -0.059], [0.867, 0.759, 0.580, 0.473, 0.879, -0.06], [0.848, 0.773, 0.660, 0.29, 0.955, -0.045], [0.823, 0.785, 0.770, 0.14, 0.99, -0.025], [0.808, 0.791, 0.885, 0.10, 0.995, -0.015], [0.805, 0.793, 1.000, 0.10, 0.995, -0.012],
      [0.807, 0.795, 1.11, 0.10, 0.995, -0.010], [0.817, 0.796, 1.23, 0.10, 0.995, -0.005], [0.838, 0.793, 1.36, 0.10, 0.995, 0], [0.861, 0.788, 1.505, 0.09, 0.996, 0.004], [0.873, 0.782, 1.66, 0.07, 0.998, 0.007], [0.867, 0.777, 1.825, 0.073, 0.997, 0.007],
      [0.85, 0.775, 1.975, 0.074, 0.997, 0.007],
    ],
    // On the door the flange stands 11 mm proud and ends in a square edge: a straight line that leans forward, then one round corner into the waist.
    // Lying flat on the door, it would show a wavy line wherever the real skin is a few millimetres off.
    lift: u => THIN + 0.0075 * step((u - 0.86) / 0.2) * (1 - step((u - 2.35) / 0.6)),
    foot: table([[0, 0.04], [2, 0.04], [2.6, 0.03], [4, 0.03]]), slant: () => 0, rivets: [1.05, 3.55],
    holes: [{ kind: 'mouth', on: 'top', u0: 1.09, u1: 1.76, w0: 0.10, w1: 0.86 }, panel(6, 2.36, 2.945, 0.10, 0.84)],
  },
};
// Black liner: a thin band just outside the stock skin round the wheel arch, which would otherwise show in body colour between tyre and arch lip.
// Rows run from the front leg over the top to the rear leg; each has five points (from just inside the stock edge outwards), measured from the wheel
// centre: z, y, and the skin's own x, read off standin.js. The liner lies `off` outside that skin.
const LINER = { off: 0.005,
  front: [
    [-0.312, -0.21, 0.886, -0.394, -0.21, 0.876, -0.452, -0.21, 0.867, -0.5, -0.21, 0.859, -0.504, -0.21, 0.8583],
    [-0.319, -0.15, 0.892, -0.398, -0.15, 0.883, -0.454, -0.15, 0.874, -0.5, -0.15, 0.868, -0.504, -0.15, 0.867],
    [-0.327, -0.1, 0.902, -0.403, -0.1, 0.892, -0.456, -0.1, 0.885, -0.5, -0.1, 0.878, -0.504, -0.1, 0.8773],
    [-0.333, -0.05, 0.904, -0.406, -0.05, 0.895, -0.458, -0.05, 0.887, -0.5, -0.05, 0.88, -0.504, -0.05, 0.8793],
    [-0.339, 0, 0.902, -0.422, 0, 0.891, -0.482, 0, 0.881, -0.53, 0, 0.873, -0.534, 0, 0.8723],
    [-0.334, 0.09, 0.897, -0.406, 0.109, 0.886, -0.456, 0.122, 0.877, -0.497, 0.133, 0.869, -0.5009, 0.134, 0.8682],
    [-0.302, 0.174, 0.892, -0.36, 0.208, 0.879, -0.4, 0.231, 0.868, -0.433, 0.25, 0.857, -0.4365, 0.252, 0.8552],
    [-0.244, 0.244, 0.888, -0.284, 0.284, 0.873, -0.311, 0.311, 0.855, -0.334, 0.334, 0.819, -0.3347, 0.3347, 0.8167],
    [-0.166, 0.288, 0.886, -0.188, 0.326, 0.868, -0.203, 0.352, 0.842, -0.215, 0.373, 0.805, -0.2155, 0.3739, 0.8027],
    [-0.082, 0.304, 0.888, -0.094, 0.351, 0.863, -0.103, 0.384, 0.821, -0.11, 0.41, 0.765, -0.1103, 0.411, 0.7631],
    [0, 0.312, 0.892, 0, 0.362, 0.863, 0, 0.397, 0.817, 0, 0.425, 0.758, 0, 0.426, 0.7551],
    [0.082, 0.306, 0.898, 0.095, 0.353, 0.876, 0.103, 0.385, 0.845, 0.11, 0.411, 0.803, 0.111, 0.4149, 0.7943],
    [0.163, 0.282, 0.911, 0.194, 0.337, 0.891, 0.217, 0.375, 0.862, 0.234, 0.406, 0.814, 0.2359, 0.4095, 0.8065],
    [0.239, 0.239, 0.923, 0.284, 0.284, 0.915, 0.315, 0.315, 0.904, 0.341, 0.341, 0.891, 0.3523, 0.3523, 0.8832],
    [0.299, 0.172, 0.935, 0.343, 0.198, 0.934, 0.373, 0.216, 0.932, 0.398, 0.23, 0.93, 0.4085, 0.2359, 0.9288],
    [0.325, 0.087, 0.94, 0.368, 0.099, 0.941, 0.398, 0.107, 0.941, 0.423, 0.113, 0.945, 0.4308, 0.1149, 0.945],
    [0.34, 0, 0.944, 0.384, 0, 0.944, 0.415, 0, 0.944, 0.439, 0, 0.944, 0.443, 0, 0.9442],
    [0.347, -0.05, 0.939, 0.391, -0.05, 0.936, 0.421, -0.05, 0.935, 0.445, -0.05, 0.934, 0.449, -0.05, 0.9343],
    [0.354, -0.1, 0.918, 0.395, -0.1, 0.9135, 0.423, -0.1, 0.913, 0.445, -0.1, 0.913, 0.449, -0.1, 0.9132],
    [0.358, -0.128, 0.9165, 0.397, -0.128, 0.9155, 0.424, -0.128, 0.9155, 0.445, -0.128, 0.9155, 0.449, -0.128, 0.9172],
    [0.361, -0.15, 0.908, 0.399, -0.15, 0.908, 0.424, -0.15, 0.908, 0.445, -0.15, 0.908, 0.449, -0.15, 0.9081],
    [0.368, -0.21, 0.894, 0.403, -0.21, 0.894, 0.426, -0.21, 0.895, 0.445, -0.21, 0.895, 0.449, -0.21, 0.895],
  ],
  rear: [
    [-0.413, -0.255, 0.918, -0.448, -0.255, 0.905, -0.471, -0.255, 0.904, -0.49, -0.255, 0.904, -0.502, -0.255, 0.904],
    [-0.413, -0.185, 0.918, -0.448, -0.185, 0.918, -0.471, -0.185, 0.917, -0.49, -0.185, 0.917, -0.502, -0.185, 0.92],
    [-0.403, -0.135, 0.924, -0.442, -0.135, 0.923, -0.469, -0.135, 0.923, -0.49, -0.135, 0.922, -0.502, -0.135, 0.926],
    [-0.393, -0.085, 0.945, -0.441, -0.085, 0.944, -0.473, -0.085, 0.944, -0.5, -0.085, 0.943, -0.512, -0.085, 0.946],
    [-0.385, -0.035, 0.955, -0.472, -0.035, 0.954, -0.534, -0.035, 0.953, -0.585, -0.035, 0.953, -0.597, -0.035, 0.953],
    [-0.379, 0, 0.956, -0.468, 0, 0.955, -0.533, 0, 0.955, -0.585, 0, 0.954, -0.597, 0, 0.954],
    [-0.354, 0.095, 0.952, -0.446, 0.119, 0.952, -0.512, 0.137, 0.952, -0.565, 0.151, 0.952, -0.577, 0.154, 0.952],
    [-0.314, 0.181, 0.955, -0.398, 0.23, 0.952, -0.458, 0.264, 0.947, -0.507, 0.292, 0.943, -0.517, 0.298, 0.942],
    [-0.253, 0.253, 0.952, -0.312, 0.312, 0.944, -0.355, 0.355, 0.931, -0.389, 0.389, 0.913, -0.397, 0.397, 0.909],
    [-0.172, 0.298, 0.948, -0.204, 0.354, 0.935, -0.228, 0.395, 0.916, -0.247, 0.428, 0.887, -0.253, 0.438, 0.876],
    [-0.089, 0.333, 0.942, -0.1, 0.372, 0.93, -0.108, 0.401, 0.916, -0.114, 0.425, 0.897, -0.117, 0.437, 0.888],
    [0, 0.344, 0.94, 0, 0.384, 0.926, 0, 0.414, 0.909, 0, 0.438, 0.885, 0, 0.45, 0.869],
    [0.089, 0.333, 0.944, 0.1, 0.372, 0.931, 0.108, 0.402, 0.918, 0.114, 0.427, 0.9, 0.117, 0.439, 0.891],
    [0.172, 0.298, 0.951, 0.206, 0.356, 0.938, 0.231, 0.4, 0.919, 0.251, 0.436, 0.89, 0.257, 0.446, 0.879],
    [0.244, 0.244, 0.956, 0.324, 0.324, 0.945, 0.376, 0.376, 0.926, 0.414, 0.414, 0.903, 0.421, 0.421, 0.898],
    [0.307, 0.177, 0.956, 0.35, 0.202, 0.954, 0.393, 0.227, 0.951, 0.429, 0.248, 0.948, 0.45, 0.26, 0.946],
    [0.346, 0.093, 0.954, 0.374, 0.101, 0.952, 0.402, 0.108, 0.952, 0.426, 0.115, 0.952, 0.44, 0.118, 0.952],
    [0.363, 0, 0.956, 0.383, 0, 0.956, 0.403, 0, 0.956, 0.42, 0, 0.956, 0.43, 0, 0.956],
    [0.366, -0.035, 0.957, 0.385, -0.035, 0.957, 0.404, -0.035, 0.957, 0.42, -0.035, 0.957, 0.43, -0.035, 0.957],
    [0.371, -0.085, 0.947, 0.389, -0.085, 0.947, 0.406, -0.085, 0.946, 0.421, -0.085, 0.946, 0.43, -0.085, 0.946],
    [0.376, -0.135, 0.924, 0.392, -0.135, 0.924, 0.408, -0.135, 0.923, 0.422, -0.135, 0.922, 0.43, -0.135, 0.921],
    [0.38, -0.2, 0.908, 0.395, -0.2, 0.908, 0.41, -0.2, 0.907, 0.422, -0.2, 0.907, 0.43, -0.2, 0.907],
  ],
};
// Black cover beside the open tail: from the arch liner back to the bumper it stands about 10 to 20 mm clear of the stock flank and hides it, and ends flush
// with the dark panel that runs on round the corner behind the bumper (rear.js). [y, x at the wheel end, x at the seam]
// OUT moves its front part further out, because the real body may be fatter than our stand-in; it fades to nothing at the seam.
const COVER = { from: 1.630, out: 0.010, rows: [[0.150, 0.913, 0.900], [0.180, 0.921, 0.906], [0.205, 0.929, 0.911], [0.250, 0.951, 0.920], [0.300, 0.965, 0.930], [0.360, 0.965, 0.942], [0.430, 0.963, 0.9535], [0.500, 0.962, 0.9535], [0.580, 0.959, 0.950], [0.640, 0.953, 0.943], [0.700, 0.941, 0.930], [0.745, 0.921, 0.905]] };
// Inner wheel house: matt black, closes the gap between tyre and carbon lip. The liner above lies on the stock skin as our stand-in has it, and the real
// skin stands further out in places, so there it shows. This part does not depend on the skin: it stands as close to the tyre as steering and springs
// allow, and check.js and sweep.js count all of it, without the liner's exception.
// Its cross-section starts behind the lip. The band goes on from the lip's edge, outside the tyre's side wall; in front it leans out by `proud` round the
// top, clear of the turned tyre. From its free edge the roof runs inwards to the stock skin at x = end.
// room: [angle, radius of the band's free edge, radius of the roof at each `depth`, the part of its way in]; angles in degrees round the wheel centre, 0 = straight up,
// minus = ahead. The radii are the free space round the moving tyre plus about 7 mm, solved for all three wheel models of check.js and sweep.js.
// Behind the rear wheel, past `leave`, where the lip leaves the circle, the band goes on alone and ends in a point, and the roof shrinks to a low ring
// on the liner, so that the wide tyre still shows from behind.
// Lining (front only): the turned tyre needs the whole space inside the roof, so between roof and tyre one could still look at the stock skin. A flat black sheet
// closes that window. It stands at `x`, just outside the stock skin, and reaches from the band's free edge out through the roof by `lap`. Round the top it hangs
// `dip` lower than that edge, and its inner edge is turned in by `turn`, so that nothing shows under it. Its two ends run straight down to the height `foot`. The tyre runs through it when it steers or springs up,
// as it does through the stock skin right behind: the one exception for it is in check.js.
const HOUSE = { thick: 0.002,
  front: { from: -121, to: 121, end: 0.85, depth: [0, 0.15, 0.3, 0.5, 0.75, 1], proud: 0.03, lining: { x: 0.960, lap: 0.012, dip: 0.008, turn: 0.035, foot: 0.100 },
    room: [
      [-130, 0.348, 0.37, 0.39, 0.413, 0.435, 0.453], [-120, 0.328, 0.344, 0.368, 0.394, 0.422, 0.442], [-110, 0.324, 0.324, 0.35, 0.381, 0.409, 0.431], [-100, 0.321, 0.321, 0.336, 0.366, 0.397, 0.418],
      [-90, 0.317, 0.317, 0.328, 0.36, 0.388, 0.412], [-80, 0.314, 0.314, 0.332, 0.364, 0.395, 0.418], [-70, 0.311, 0.318, 0.342, 0.373, 0.404, 0.429], [-60, 0.309, 0.327, 0.348, 0.382, 0.415, 0.435],
      [-50, 0.312, 0.33, 0.35, 0.386, 0.419, 0.445], [-40, 0.312, 0.334, 0.35, 0.39, 0.444, 0.481], [-30, 0.312, 0.335, 0.375, 0.422, 0.458, 0.454], [-20, 0.312, 0.336, 0.374, 0.403, 0.41, 0.404],
      [-10, 0.314, 0.338, 0.368, 0.384, 0.386, 0.382], [0, 0.315, 0.339, 0.36, 0.377, 0.376, 0.372], [10, 0.314, 0.339, 0.356, 0.378, 0.376, 0.374], [20, 0.312, 0.336, 0.355, 0.383, 0.387, 0.384],
      [30, 0.312, 0.334, 0.352, 0.39, 0.414, 0.404], [40, 0.313, 0.334, 0.351, 0.384, 0.418, 0.448], [50, 0.312, 0.33, 0.35, 0.381, 0.411, 0.432], [60, 0.309, 0.327, 0.346, 0.376, 0.407, 0.428],
      [70, 0.311, 0.318, 0.338, 0.372, 0.397, 0.419], [80, 0.314, 0.314, 0.33, 0.36, 0.388, 0.41], [90, 0.317, 0.317, 0.326, 0.356, 0.384, 0.404], [100, 0.321, 0.321, 0.332, 0.362, 0.388, 0.411],
      [110, 0.324, 0.324, 0.346, 0.374, 0.402, 0.424], [120, 0.328, 0.34, 0.362, 0.389, 0.414, 0.431], [130, 0.346, 0.364, 0.383, 0.404, 0.425, 0.442],
    ] },
  rear: { from: -126, to: 100, end: 0.90, depth: [0, 0.045, 0.15, 0.3, 0.5, 1], proud: -0.005, leave: 33, ring: 0.992,
    room: [
      [-130, 0.389, 0.389, 0.388, 0.39, 0.39, 0.39], [-120, 0.378, 0.38, 0.38, 0.38, 0.381, 0.383], [-110, 0.362, 0.367, 0.368, 0.369, 0.37, 0.371], [-100, 0.35, 0.35, 0.356, 0.358, 0.359, 0.361],
      [-90, 0.341, 0.341, 0.355, 0.352, 0.352, 0.354], [-80, 0.331, 0.331, 0.348, 0.359, 0.358, 0.36], [-70, 0.323, 0.323, 0.353, 0.371, 0.37, 0.37], [-60, 0.311, 0.311, 0.36, 0.382, 0.379, 0.378],
      [-50, 0.3, 0.313, 0.367, 0.388, 0.388, 0.386], [-40, 0.291, 0.319, 0.372, 0.397, 0.396, 0.395], [-30, 0.288, 0.324, 0.379, 0.403, 0.402, 0.4], [-20, 0.288, 0.328, 0.383, 0.407, 0.408, 0.404],
      [-10, 0.29, 0.33, 0.386, 0.409, 0.411, 0.408], [0, 0.29, 0.334, 0.387, 0.411, 0.412, 0.409], [10, 0.291, 0.33, 0.385, 0.409, 0.411, 0.407], [20, 0.293, 0.328, 0.383, 0.406, 0.408, 0.403],
      [30, 0.296, 0.325, 0.378, 0.403, 0.401, 0.399], [40, 0.301, 0.324, 0.373, 0.394, 0.395, 0.393], [50, 0.307, 0.322, 0.368, 0.386, 0.387, 0.384], [60, 0.314, 0.323, 0.364, 0.378, 0.376, 0.376],
      [70, 0.322, 0.322, 0.359, 0.367, 0.367, 0.368], [80, 0.331, 0.331, 0.352, 0.357, 0.358, 0.358], [90, 0.341, 0.344, 0.35, 0.352, 0.352, 0.354], [100, 0.35, 0.354, 0.356, 0.357, 0.358, 0.359],
      [110, 0.366, 0.367, 0.368, 0.368, 0.37, 0.37],
    ] },
};
const T = 0.008, THIN = 0.0035, TRIM = 0.036, RIVET_IN = 0.016; // skin thickness, flange edge, carbon strip width, rivet distance from an edge

// ---------- mesh builder, one per material ----------
class Mesh {
  constructor() { this.positions = []; this.normals = []; this.uvs = []; this.indices = []; }
  vert(p, n, uv) { this.positions.push(...p); this.normals.push(...n); this.uvs.push(...uv); return this.positions.length / 3 - 1; }
  at(i) { return this.positions.slice(3 * i, 3 * i + 3); }
  tri(a, b, d) { // winding follows the vertex normals
    const g = cross(sub(this.at(b), this.at(a)), sub(this.at(d), this.at(a))); if (len(g) < 1e-8) return;
    const n = [0, 1, 2].map(k => this.normals[3 * a + k] + this.normals[3 * b + k] + this.normals[3 * d + k]);
    this.indices.push(...(dot(g, n) >= 0 ? [a, b, d] : [a, d, b]));
  }
  graft({ positions, normals, uvs, indices }) { const o = this.positions.length / 3; for (const [to, from] of [[this.positions, positions], [this.normals, normals], [this.uvs, uvs]]) for (const v of from) to.push(v); for (const i of indices) this.indices.push(i + o); } // a finished piece
  band(rows) { rows.map(r => r.map(({ p, n, uv = [0, 0] }) => this.vert(p, unit(n), uv))).forEach((v, i, l) => { if (i) for (let k = 0; k + 1 < v.length; k++) this.quad(l[i - 1][k], v[k], v[k + 1], l[i - 1][k + 1]); }); } // smooth strip through rows of { p, n }
  quad(a, b, d, e) { this.tri(a, b, d); this.tri(a, d, e); }
  flat(pts, out) { // flat polygon, may have one bend inwards; `out` picks the side it faces
    let n = [0, 0, 0]; for (let i = 1; i + 1 < pts.length; i++) n = add(n, cross(sub(pts[i], pts[0]), sub(pts[i + 1], pts[0])));
    if (len(n) < 1e-9) return; n = unit(n); if (dot(n, out) < 0) n = mul(n, -1);
    const drop = [0, 1, 2].reduce((m, k) => Math.abs(n[k]) > Math.abs(n[m]) ? k : m, 0), [i, j] = [0, 1, 2].filter(k => k !== drop), ids = pts.map(p => this.vert(p, n, [p[j], p[i]]));
    const N = pts.length, fan = s => pts.slice(2).map((_, k) => [s, (s + k + 1) % N, (s + k + 2) % N]), side = ([a, b, d]) => dot(cross(sub(pts[b], pts[a]), sub(pts[d], pts[a])), n), turn = Math.sign(fan(0).reduce((t, f) => t + side(f), 0));
    const from = pts.findIndex((_, s) => fan(s).every(f => turn * side(f) > -1e-9)); // a fan from this corner stays inside the outline
    for (const f of fan(Math.max(0, from))) this.tri(...f.map(i => ids[i]));
  }
  loft(loops) { // closed loops joined with flat sides and capped ends; a bent outline is fine, because each side faces away from its own edge
    for (let i = 0; i + 1 < loops.length; i++) { const A = loops[i], B = loops[i + 1], axis = add(around(A), around(B)); A.forEach((p, k) => { const q = (k + 1) % A.length; this.flat([p, A[q], B[q], B[k]], cross(add(sub(A[q], p), sub(B[q], B[k])), axis)); }); }
    const a = loops[0], b = loops.at(-1); this.flat(a, sub(mean(a), mean(b))); this.flat(b, sub(mean(b), mean(a)));
  }
}

// ---------- the arch opening by length: point [z, y] and outward direction ----------
// Front fender: leg, half circle, leg. Rear fender: leg, circle, then one easy curve (cubic) that leaves the circle behind the wheel and runs back to the bumper.
function opening({ lip: R, ends: [y0, y1], leave }, { z: zc, y: yc }) {
  const front = yc - y0, arc = (leave ? 180 - leave : 180) * Math.PI / 180 * R;
  const round = s => { if (s < front) return { p: [zc - R, y0 + s], r: [-1, 0] }; const g = (s - front) / R, r = [-Math.cos(g), Math.sin(g)]; return { p: [zc + r[0] * R, yc + r[1] * R], r }; };
  if (!leave) { const total = front + arc + yc - y1; return { front, total, at: s => s > front + arc ? { p: [zc + R, yc - (s - front - arc)], r: [1, 0] } : round(s) }; }
  const from = round(front + arc), e = SEAM.fall * Math.PI / 180, to = [SEAM.z, SEAM.low], d0 = [from.r[1], -from.r[0]], d1 = [Math.cos(e), -Math.sin(e)], h = len(sub(to, from.p)) * 0.36, C = [from.p, add(from.p, d0, h), add(to, d1, -h), to];
  const N = 400, pts = Array.from({ length: N + 1 }, (_, i) => { const t = i / N, q = 1 - t; return [0, 1].map(k => q ** 3 * C[0][k] + 3 * q * q * t * C[1][k] + 3 * q * t * t * C[2][k] + t ** 3 * C[3][k]); }), run = [0]; for (let i = 1; i <= N; i++) run.push(run[i - 1] + len(sub(pts[i], pts[i - 1])));
  const start = front + arc, total = start + run[N]; return { front, total, tail: start, at: s => {
    if (s <= start) return round(s);
    let i = 1; while (i < N && run[i] < s - start) i++; const t = i < N ? unit(sub(pts[i], pts[i - 1])) : d1; return { p: mix(pts[i - 1], pts[i], Math.min(1, (s - start - run[i - 1]) / (run[i] - run[i - 1]))), r: add([-t[1], t[0]], t, -Math.tan(e) * step(1 - (total - s) / 0.12)) }; // the cut turns until it lies in the plane of the seam
  } };
}

// ---------- fender surface: u runs along the crest line, w runs across each of the pieces below ----------
function fender(shape, wheel) {
  const { ribs, lip: R, edge: A } = shape, zc = wheel.z, yc = wheel.y, seam = shape.seam ?? (ribs.length - 1) / 3, path = opening(shape, wheel);
  const curve = spline(ribs), rib = u => curve(u * 3), crest = u => rib(u).slice(0, 2);
  const line = u => { // smooth curve through the edge points
    const x = Math.min(A.length - 1, u * 6), i = Math.min(A.length - 2, Math.floor(x)), t = x - i, [a, b, c, d] = [A[Math.max(0, i - 1)], A[i], A[i + 1], A[Math.min(A.length - 1, i + 2)]];
    const v = b.map((q, k) => q + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * q + 4 * c[k] - d[k] + t * (3 * (q - c[k]) + d[k] - a[k])))); return { a: v.slice(0, 3), n: unit(v.slice(3)) };
  };
  const X = (z, y) => { const d = y > yc ? Math.hypot(z - zc, y - yc) : Math.abs(z - zc); return shape.width - shape.plan(z - zc) - shape.lean(y, z) - (shape.bell ?? 0) * step((d - R - 0.034) / 0.12); };
  const on = ([z, y]) => [X(z, y), y, z], flankN = (z, y) => { const e = 1e-4; return unit([1, -(X(z, y + e) - X(z, y - e)) / (2 * e), -(X(z + e, y) - X(z - e, y)) / (2 * e)]); };
  const top = path.tail && { s: path.front + Math.PI / 2 * R, z1: rib(seam)[0] }; if (top) { top.k = R / (rib(seam * 0.75)[1] - yc) * (top.z1 - zc); top.q = path.total - top.s - top.k; }
  const lipAt = q => { // where the flank starts for the crest point q: straight out from the wheel centre above the hub, level below it. Behind the axle the tail stretches this evenly along the opening, up to the seam
    if (top && q[0] > zc) { const t = (q[0] - zc) / (top.z1 - zc); return path.at(top.s + top.k * t + top.q * t * t); }
    const dz = q[0] - zc, dy = q[1] - yc, l = Math.hypot(dz, dy), r = dy <= 0 ? [Math.sign(dz), 0] : [dz / l, dy / l]; return { p: [zc + r[0] * R, dy <= 0 ? q[1] : yc + r[1] * R], r };
  };
  const memo = new Map(), section = u => {
    const key = u.toFixed(7); if (memo.has(key)) return memo.get(key);
    let s; {
      const e = 1e-4, [z, y, round, flange, rise, leave, land, soft] = rib(u), t = unit(mix(unit(sub(crest(Math.min(seam, u + e)), crest(Math.max(0, u - e)))), [1, 0], shape.seam ? step((u - seam + 0.4) / 0.4) : 0)), q = add([z, y], [t[1], -t[0]], round), { a, n } = line(u), S = on([z, y]), E = add(a, n, shape.lift ? shape.lift(u) : THIN), w = sub(S, E), d = shape.foot(u);
      const across = unit(add(w, n, -dot(w, n))), G = add(add(E, across, flange), n, rise), foot = add(add(a, n, -d), across, -d * shape.slant(u));
      s = { q, L: lipAt(q), n, across, foot, slant: shape.slant(u), G, ...skin({ F: on(q), S, G, E }, round, soft, { up: n, leave, land }) };
    }
    memo.set(key, s); return s;
  };
  // Point and normal: piece 'flank' (lip to shoulder), 'shoulder', 'top', 'fillet' or 'flange', w from 0 to 1 across it.
  const point = (u, piece, w) => { const s = section(u); return piece === 'flank' ? on(mix(add(s.L.p, s.L.r, 0.003), s.q, w)) : s[piece](w); };
  const at = (u, piece, w) => {
    const p = point(u, piece, w); if (piece === 'flank') return { p, n: flankN(p[2], p[1]) };
    const e = 2e-3, du = sub(point(Math.min(seam, u + e), piece, w), point(Math.max(0, u - e), piece, w)), dw = sub(point(u, piece, Math.min(1, w + 0.02)), point(u, piece, Math.max(0, w - 0.02))); return { p, n: unit(cross(dw, du)) };
  };
  return { path, seam, crest, X, on, flankN, section, at, zc, yc, R };
}
// The cross-section above the flank, shared with the ducktail: F flank end, S sharp crest, G foot of the top, E flange edge.
// The top is a straight line from S to G, unless `leave` and `land` (slopes against that line, `up` is outwards) bow it.
function skin({ F, S, G, E }, round, soft = 0.03, { up = [0, 1, 0], leave = 0, land = 0 } = {}) {
  const L = len(sub(G, S)), d = unit(sub(G, S)), v = unit(add(up, d, -dot(up, d))), out = unit(add(d, v, leave)), back = unit(add(mul(d, -1), v, land));
  const a = add(S, out, Math.min(round, 0.55 * L)), b = add(G, back, Math.min(soft, 0.35 * L)), c = towards(G, E, Math.min(0.02, 0.6 * len(sub(E, G)))), k = len(sub(b, a)) / 3, p = add(a, out, k), q = add(b, back, k);
  return { S, E, shoulder: w => bez(F, S, a, w), top: w => mix(bez(a, p, q, w), bez(p, q, b, w), w), fillet: w => bez(b, G, c, w), flange: w => mix(c, E, w) };
}
const COLUMNS = near => near ? [['shoulder', [1, 2, 3, 4, 5, 6].map(k => k / 6)], ['top', [1 / 3, 2 / 3, 1]], ['fillet', [0.5, 1]], ['flange', [1]]] : [['shoulder', [0.5, 1]], ['top', [1]], ['fillet', [1]], ['flange', [1]]];
const FENDER_COLUMNS = near => near ? [['shoulder', [1, 2, 3, 4, 5, 6].map(k => k / 6)], ['top', [1, 2, 3, 4, 5, 6].map(k => k / 6)], ['fillet', [1 / 3, 2 / 3, 1]], ['flange', [1]]] : [['shoulder', [0.5, 1]], ['top', [0.5, 1]], ['fillet', [1]], ['flange', [1]]];
// Where to cut the fender along u: closer together where the crest line bends. One step is at most `dist` metres or `bend` degrees.
function stations(F, dist, bend, extra = []) {
  const N = 1500, us = [0, F.seam, ...extra], cost = [0]; let old = null;
  for (let i = 1; i <= N; i++) { const [u0, u1] = [i - 1, i].map(k => F.seam * k / N), d = sub(F.crest(u1), F.crest(u0)), a = Math.atan2(d[1], d[0]), turn = old === null ? 0 : Math.abs(Math.atan2(Math.sin(a - old), Math.cos(a - old))); old = a; cost.push(cost[i - 1] + len(d) / dist + turn * 180 / Math.PI / bend); }
  const n = Math.ceil(cost[N]); for (let k = 1, i = 0; k < n; k++) { while (cost[i] < cost[N] * k / n) i++; us.push(F.seam * i / N); }
  return uniq(us).filter((u, i, l) => !i || extra.includes(u) || u === F.seam || (u - l[i - 1] > 0.012 && !extra.some(e => Math.abs(e - u) < 0.012)));
}

const flankRows = (columns, near) => { const n = near ? columns : Math.ceil(columns * 0.6); return [...Array(n + 1).keys()].map(k => (k / n) ** 1.3); };
// ---------- the painted shell, its dark underside and all visible edges ----------
function shell(paint, under, F, us, holes, near, flankColumns) {
  const inHoles = piece => holes.filter(h => h.on === piece).flatMap(h => [h.w0, h.w1]);
  const cols = [['flank', flankRows(flankColumns, near)], ...FENDER_COLUMNS(near)].flatMap(([piece, ws]) => {
    const must = inHoles(piece), all = uniq([...ws.filter(w => !must.some(m => Math.abs(m - w) < 0.05)), ...must]);
    return all.map((w, k) => ({ piece, w, inner: !near || must.includes(w) || w === 0 || w === 1 || (piece === 'flank' && k % 3 === 0) || w === 0.5 })); // the near underside uses fewer columns; the far skin is too coarse for that, it would show through
  });
  const J = cols.length - 1, jf = cols.findIndex(c => c.piece === 'flank' && c.w === 1), lo = cols.findIndex(c => c.piece === 'fillet' && c.w === 1), N = us.length - 1;
  let run = 0; const rows = us.map((u, i) => {
    const row = cols.map(c => { const q = F.at(u, c.piece, c.w); q.back = add(q.p, q.n, -T); return q; }); return Object.assign(row, { s: F.section(u) });
  });
  rows.forEach((r, i) => { if (i) run += len(sub(r[jf].p, rows[i - 1][jf].p)); r.run = run; let v = 0; r.forEach((q, j) => { if (j) v += len(sub(q.p, r[j - 1].p)); q.uv = [run, v]; }); });
  const openIn = list => (i, a, b) => { if (i < 0 || i >= N || a < 0 || b > J || cols[a].piece !== cols[b].piece && cols[a].w !== 1) return false; const u = (us[i] + us[i + 1]) / 2, w = ((cols[a].piece === cols[b].piece ? cols[a].w : 0) + cols[b].w) / 2; return list.some(h => h.on === cols[b].piece && u > h.u0 && u < h.u1 && w > h.w0 && w < h.w1); };
  const open = openIn(holes), through = openIn(holes.filter(h => h.kind !== 'louvre')); // under louvres the inner skin stays closed as a dark floor
  const outer = rows.map(r => r.map(q => paint.vert(q.p, q.n, q.uv))), js = [...cols.keys()].filter(j => cols[j].inner && j <= lo), inner = rows.map(r => js.map(j => under.vert(r[j].back, mul(r[j].n, -1), r[j].uv)));
  for (let i = 0; i < N; i++) {
    const A = rows[i], B = rows[i + 1];
    for (let j = 0; j < J; j++) if (!open(i, j, j + 1)) paint.quad(outer[i][j], outer[i + 1][j], outer[i + 1][j + 1], outer[i][j + 1]);
    js.forEach((j, k) => { const b = js[k + 1]; if (b !== undefined && !through(i, j, b)) under.quad(inner[i][k], inner[i + 1][k], inner[i + 1][k + 1], inner[i][k + 1]); });
    const lip = [A[0].p, B[0].p, B[0].back, A[0].back]; paint.flat(lip, sub([1, F.yc, F.zc], lip[0]));
    { // the flange edge and its foot
      const down = r => unit(add(mul(r.s.across, -1), r.s.n, r.s.slant)), v = [[A, A[J].p, 0], [A, A.s.foot, 1], [B, B[J].p, 0], [B, B.s.foot, 1]].map(([r, p, k]) => paint.vert(p, down(r), [r.run, k * len(sub(r[J].p, r.s.foot))])); paint.quad(v[0], v[2], v[3], v[1]);
      under.flat([A[lo].back, B[lo].back, B.s.foot, A.s.foot], mul(A.s.n, -1));
    }
    for (let j = 0; j < J; j++) if (open(i, j, j + 1)) { // hole rims show the panel thickness
      const m = mean([A[j].p, A[j + 1].p, B[j].p, B[j + 1].p]), rim = (p, q) => { const f = [p.p, q.p, q.back, p.back]; paint.flat(f, sub(m, f[0])); };
      if (!open(i - 1, j, j + 1)) rim(A[j], A[j + 1]); if (!open(i + 1, j, j + 1)) rim(B[j], B[j + 1]); if (!open(i, j - 1, j)) rim(A[j], B[j]); if (!open(i, j + 1, j + 2)) rim(A[j + 1], B[j + 1]);
    }
  }
  const cap = (r, a, b, out) => { for (let j = a; j < Math.min(b, lo); j++) paint.flat([r[j].p, r[j + 1].p, r[j + 1].back, r[j].back], out); if (b > lo) paint.flat([r[lo].p, r[J].p, r.s.foot, r[lo].back], out); };
  cap(rows[0], 0, J, [0, -1, 0]); cap(rows[N], 0, J, F.path.tail ? [0, 0, 1] : [0, -1, 0]);
}

// ---------- add-on pieces ----------
const TAIL = { width: table([[0, TRIM], [0.2, TRIM], [1, 0.030]]), inward: table([[0, 0.014], [0.08, 0.014], [0.3, 0.045], [0.6, 0.030], [1, 0.011]]) }; // the lip behind the wheel, by the share of its way from the circle to the seam: it slims down, and turns in deeper where the tyre leaves room
function archLip(m, rubber, F, shape, near) { // carbon strip wrapping the opening, with a return that runs inwards as deep as the turning tyre allows
  const line = F.path, tail = line.tail ?? Infinity, way = s => (s - tail) / (line.total - tail), N = Math.round(line.total / (near ? 0.035 : 0.09)), inward = table(shape.inward), loops = Array.from({ length: N + 1 }, (_, i) => {
    const s = line.total * i / N, { p, r } = line.at(s), W = s > tail ? TAIL.width(way(s)) : TRIM, at = (d, x) => { const q = F.on(add(p, r, d)); q[0] += x; return q; }, deep = -(s > tail ? TAIL.inward(way(s)) : inward(Math.atan2(Math.max(0, p[1] - F.yc), Math.abs(p[0] - F.zc)) * 180 / Math.PI));
    return near ? [at(0, deep), at(0, 0.004), at(0.004, 0.008), at(W - 0.005, 0.008), at(W, 0.003), at(W, -0.002), at(0.006, -0.002), at(0.006, deep)] : [at(0, deep), at(0, 0.008), at(W, 0.008), at(W, -0.002)];
  }), n = loops[0].length;
  for (let k = 0; k < n; k++) { // smooth along the arch, hard edges across the section
    const q = (k + 1) % n; let run = 0, prev = null;
    loops.forEach((l, i) => {
      const along = sub(loops[Math.min(N, i + 1)][k], loops[Math.max(0, i - 1)][k]), across = sub(l[q], l[k]), away = line.at(line.total * i / N).r, outward = [0, away[1], away[0]];
      const hint = near && k === 5 ? [-1, 0, 0] : near && k === 6 ? outward : sub(mean([l[k], l[q]]), mean(l)); let nn = unit(cross(along, across)); if (dot(nn, hint) < 0) nn = mul(nn, -1);
      if (i) run += len(sub(l[k], loops[i - 1][k])); const v = [m.vert(l[k], nn, [run, 0]), m.vert(l[q], nn, [run, len(across)])]; if (prev) m.quad(prev[0], v[0], v[1], prev[1]); prev = v;
    });
  }
  if (near) rubber.band(loops.map((_, i) => { const s = line.total * i / N, { p, r } = line.at(s), W = s > tail ? TAIL.width(way(s)) : TRIM, out = [0, r[1], r[0]]; return [[-0.001, -0.001, -1, 0], [0.0005, 0.0055, -0.4, 1], [0.0035, 0.0042, 0.7, 0.7], [0.0050, -0.001, 1, 0.1]].map(([d, x, a, b]) => { const q = F.on(add(p, r, W + d)); q[0] += x; return { p: q, n: add([b, 0, 0], out, a) }; }); })); // rubber line between lip and paint
  for (const l of [loops[0], loops.at(-1)]) for (const f of near ? [[6, 7, 0, 1], [6, 1, 2, 3, 4, 5]] : [[0, 1, 2, 3]]) m.flat(f.map(i => l[i]), [0, -1, 0]);
}
function screwRow(gap, from, to, at) { // evenly spaced along the curve at(x), x from..to -> { p, n }
  const N = 600, pts = Array.from({ length: N + 1 }, (_, i) => at(from + (to - from) * i / N)), acc = [0]; for (let i = 1; i <= N; i++) acc.push(acc[i - 1] + len(sub(pts[i].p, pts[i - 1].p)));
  const total = acc[N] - 2 * RIVET_IN, n = Math.round(total / gap); let j = 0; return Array.from({ length: n + 1 }, (_, k) => { while (j < N && acc[j] < RIVET_IN + total * k / n) j++; return pts[j]; });
}
function welt(m, F, us) { // rubber welt along the edge of the flange, where the fender lies on the body
  m.band(us.map(u => { const { p, n } = F.at(u, 'flange', 1), c = F.section(u).across; return [[0.0032, 0.0002, 0.7, 0.5], [0.0012, 0.0026, 0.4, 1], [-0.0018, 0.0026, -0.4, 1], [-0.0040, 0.0004, -1, 0.3], [-0.0042, -0.0040, -1, 0]].map(([a, b, na, nb]) => ({ p: add(add(p, c, a), n, b), n: add(mul(c, na), n, nb) })); }));
}
const lift = (F, h) => (u, w, up = 0) => { const q = F.at(u, h.on, w); return add(q.p, q.n, up); };
const blades = h => Array.from({ length: h.n }, (_, i) => ({ ...h, u0: h.u0 + (h.u1 - h.u0) * i / h.n, u1: h.u0 + (h.u1 - h.u0) * (i + 1) / h.n }));
function louvre(m, F, h, near) { // one blade: its front edge lies deep under the blade before it, its rear edge stands 5 mm proud and leaves a dark gap
  const P = lift(F, h), w0 = h.w0 - 0.01, w1 = h.w1 + 0.01, prof = near ? [[0, -0.0062], [0.22, -0.0050], [0.50, -0.0010], [0.80, 0.0030], [1.10, 0.0052]] : [[0, 0.001], [1.02, 0.007]], spans = near ? 4 : 1, at = (f, w, up) => P(h.u0 + (h.u1 - h.u0) * f, w, up);
  if (!near) { m.loft([w0, w1].map(w => [...prof.map(([f, up]) => at(f, w, up)), ...prof.toReversed().map(([f, up]) => at(f, w, up - 0.003))])); return; }
  const rows = Array.from({ length: spans + 1 }, (_, i) => w0 + (w1 - w0) * i / spans), up = w => prof.map(([f, h_], k) => { const [p, q] = [prof[Math.max(0, k - 1)], prof[Math.min(prof.length - 1, k + 1)]].map(([g, u]) => at(g, w, u)), n = F.at(h.u0 + (h.u1 - h.u0) * Math.min(1, f), h.on, w).n, d = unit(sub(q, p)); return { p: at(f, w, h_), n: add(n, d, -dot(n, d)), uv: [len(sub(at(0, w, 0), at(1, w, 0))) * f, w * 0.25] }; });
  m.band(rows.map(up)); // smooth upper side
  for (let i = 0; i < spans; i++) { const [a, b] = [rows[i], rows[i + 1]], e = [at(1.10, a, 0.0052), at(1.10, b, 0.0052), at(1.10, b, 0.0028), at(1.10, a, 0.0028)]; m.flat(e, sub(at(1.4, a, 0), at(0.6, a, 0))); m.flat([e[3], e[2], at(0.5, b, -0.0036), at(0.5, a, -0.0036)], mul(F.at(h.u1, h.on, a).n, -1)); } // rear edge and the lower side behind it
  const t = (w1 - w0) * 0.012; for (const k of [0, 1, 2, 3]) { const w = w0 + (w1 - w0) * k / 3 + (k ? k === 3 ? -t : 0 : t); m.loft([w - t, w + t].map(v => [at(0.42, v, -0.0065), at(0.72, v, 0.001), at(1.05, v, 0.0040), at(1.05, v, -0.0065)])); } // ribs that carry it
}
function bezel(m, metal, F, h) { // frame round the insert, screwed on: a flat rim over the paint, then a raised lip as high as the blades that also lines the cut edge
  const P = lift(F, h), W = len(sub(P(h.u0, h.w0), P(h.u0, h.w1))) / (h.w1 - h.w0), L = len(sub(P(h.u0, 0.4), P(h.u1, 0.4))) / (h.u1 - h.u0), n = 8, k = 3, corner = [[h.u0, h.w0, -1, -1], [h.u1, h.w0, 1, -1], [h.u1, h.w1, 1, 1], [h.u0, h.w1, -1, 1]];
  const ring = corner.flatMap(([u, w, a, b], i) => { const [u1, w1, a1, b1] = corner[(i + 1) % 4], N = i % 2 ? k : n; return Array.from({ length: N }, (_, j) => { const t = j / N, near_ = d => [u + (u1 - u) * t + (a + (a1 - a) * t) * d / L, w + (w1 - w) * t + (b + (b1 - b) * t) * d / W]; return near_; }); });
  const prof = [[0.0165, -0.0015], [0.0155, 0.0020], [0.0035, 0.0024], [0.0014, 0.0060], [-0.0012, 0.0060], [-0.0012, -0.0075]], at = ring.map(q => ({ l: prof.map(([d, up]) => P(...q(d), up)), n: F.at(...(([u, w]) => [u, h.on, w])(q(0))).n }));
  at.forEach(({ l, n: up }, i) => { const b = at[(i + 1) % at.length].l, out = unit(sub(l[1], l[2])); for (let k = 0; k + 1 < prof.length; k++) { const [d, e] = [prof[k + 1][0] - prof[k][0], prof[k + 1][1] - prof[k][1]]; m.flat([l[k], b[k], b[k + 1], l[k + 1]], add(mul(out, e), up, -d)); } });
  const spots = [0, n / 2, n, n + k, n + k + n / 2, 2 * n + k].map(i => { const [u, w] = ring[i](0.0095); return { p: P(u, w, 0.0022), n: F.at(u, h.on, w).n }; }); metal.graft(hardware().screws(spots, { size: 0.68 }));
}
function gauze(metal, F, h, up, inside) { // woven wire across an opening, `up` over the skin
  const { wire, mesh, SPOT } = hardware(), P = lift(F, h), W = len(sub(P(h.u0, h.w0), P(h.u0, h.w1))), L = len(sub(P(h.u0, 0.5), P(h.u1, 0.5))), M = (a, b, w) => P(h.u0 + (h.u1 - h.u0) * a / L, h.w0 + (h.w1 - h.w0) * b / W, w), m = mesh(wire([[-inside, -inside], [L + inside, -inside], [L + inside, W + inside], [-inside, W + inside]], M, up), { crease: 80 });
  metal.graft({ ...m, uvs: m.uvs.map((_, i) => SPOT.grey[i & 1]) });
}
const hardware = () => require('./rear.js').lib; // screws, wire and baked shade; asked for late, because rear.js needs this file first
function slotFloor(m, F, h) { // the dark underside of the skin looks down only, so each blade gets a floor that looks up
  const P = lift(F, h), n = 6; for (let i = 0; i < n; i++) { const [a, b] = [i, i + 1].map(k => h.w0 + (h.w1 - h.w0) * k / n); m.flat([P(h.u0, a, -T), P(h.u1, a, -T), P(h.u1, b, -T), P(h.u0, b, -T)], F.at((h.u0 + h.u1) / 2, h.on, (a + b) / 2).n); }
}
const corners = (F, h) => [h.u0, ...Array.from({ length: Math.ceil(F.seam) }, (_, i) => i).filter(i => i > h.u0 && i < h.u1), h.u1];
function grille(m, F, h, { vanes, chord, near }) { // slim carbon frame with vanes that run from the surface inwards along `chord`
  const P = lift(F, h), W = len(sub(P(h.u0, h.w0), P(h.u0, h.w1))) / (h.w1 - h.w0), e = 0.007 / W, us = uniq([...corners(F, h), ...Array.from({ length: near ? 7 : 3 }, (_, i) => h.u0 + (h.u1 - h.u0) * i / (near ? 6 : 2))]), v = 0.007 * (h.u1 - h.u0) / len(sub(P(h.u0, 0.5), P(h.u1, 0.5)));
  const bar = (from, to, inU, inW) => m.loft([from, to].map(([u, w]) => [P(u, w, -T), P(u, w, 0.004), P(u + inU, w + inW, 0.004), P(u + inU, w + inW, -T)]));
  for (let i = 0; i + 1 < us.length; i++) { bar([us[i], h.w0], [us[i + 1], h.w0], 0, e); bar([us[i], h.w1], [us[i + 1], h.w1], 0, -e); }
  bar([h.u0, h.w0], [h.u0, h.w1], v, 0); bar([h.u1, h.w0], [h.u1, h.w1], -v, 0);
  const N = 240, path = Array.from({ length: N + 1 }, (_, i) => { const u = h.u0 + (h.u1 - h.u0) * i / N; return { u, p: P(u, 0.5) }; }); path.forEach((a, i) => { a.s = i ? path[i - 1].s + len(sub(a.p, path[i - 1].p)) : 0; });
  const uAt = f => path.find(a => a.s >= f * path[N].s).u, t = 0.004;
  for (let k = 1; k <= vanes; k++) m.loft([h.w0 + e / 2, h.w1 - e / 2].map(w => { const u = uAt(k / (vanes + 1)), p = P(u, w, 0.002), q = add(p, chord, h.depth ? (deep(h, w) - 0.006) / 0.040 : 1); return near ? [add(p, [0, t * 0.6, 0]), add(mix(p, q, 0.5), [0, t, 0]), add(q, [0, 0.001, 0]), add(q, [0, -0.001, 0]), add(mix(p, q, 0.5), [0, -t, 0]), add(p, [0, -t * 0.6, 0])] : [add(p, [0, t, 0]), q, add(p, [0, -t, 0])]; }));
}
const deep = (h, w) => { const [a, b] = h.depth; return a + (b - a) * (w - h.w0) / (h.w1 - h.w0); }; // a vent is shallower at its rear edge, where the fender closes in on the body
function tray(m, F, h) { // dark box behind a vent, so that it reads as an opening and hides the stock body
  const us = uniq([...corners(F, h), ...[1, 2, 3].map(k => h.u0 + (h.u1 - h.u0) * k / 4)]), L = lift(F, h), P = (u, w, d) => L(u, w, -d), mid = P((h.u0 + h.u1) / 2, (h.w0 + h.w1) / 2, (T + deep(h, (h.w0 + h.w1) / 2)) / 2);
  const wall = (a, b) => { const f = [P(...a, T), P(...b, T), P(...b, deep(h, b[1])), P(...a, deep(h, a[1]))]; const o = sub(mean(f), mid); m.flat(f, mul(o, -1)); m.flat(f, o); }; // both sides, the arch side is seen past the tyre
  for (let i = 0; i + 1 < us.length; i++) { const [a, b] = [us[i], us[i + 1]], floor = [[a, h.w0], [b, h.w0], [b, h.w1], [a, h.w1]].map(([u, w]) => P(u, w, deep(h, w))), up = F.at((a + b) / 2, h.on, 0.5).n; m.flat(floor, up); m.flat(floor.map(p => add(p, up, -0.003)), mul(up, -1)); for (const w of [h.w0, h.w1]) wall([a, w], [b, w]); }
  for (const u of [h.u0, h.u1]) wall([u, h.w0], [u, h.w1]);
}
function duct(m, F, h) { // dark box behind the intake mouth; both sides, the arch side is seen past the tyre
  const P = lift(F, h), ring = [[h.u0, h.w0], [h.u0, h.w1], [h.u1, h.w1], [h.u1, h.w0]].map(([u, w]) => P(u, w, -T)), mid = mean(ring), back = ring.map(p => { const q = add(mix(p, mid, 0.15), [0, 0, 0.11]); q[2] = Math.min(q[2], 0.83); return q; }); // stays 50 mm ahead of the tyre
  ring.forEach((p, i) => { const q = (i + 1) % 4, f = [p, ring[q], back[q], back[i]]; m.flat(f, sub(mid, p)); m.flat(f.map(v => add(v, unit(sub(v, mid)), 0.003)), sub(p, mid)); });
  m.flat(back, [0, 0, -1]); m.flat(back.map(p => add(p, [0, 0, 0.003])), [0, 0, 1]);
}

function liner(m, rows, zc, yc) { // one skin that looks outwards, with its inner edge turned in by 30 mm so that the stock edge stays dark from below too
  const row = (i, k) => rows[Math.min(rows.length - 1, Math.max(0, i))][k], cut = 2, G = Array.from({ length: (rows.length - 1) * cut + 1 }, (_, s) => { // a smooth curve through the rows
    const i = Math.floor(s / cut), t = s / cut - i, r = rows[0].map((_, k) => { const [a, b, c, d] = [-1, 0, 1, 2].map(o => row(i + o, k)); return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); });
    const p = [0, 3, 6, 9, 12].map(k => [r[k + 2] + LINER.off, yc + r[k + 1], zc + r[k]]); return [add(p[0], [-0.030 - LINER.off, 0, 0]), ...p];
  });
  const n = (i, j) => { const at = (a, b) => G[Math.min(G.length - 1, Math.max(0, a))][Math.min(5, Math.max(1, b))]; const v = unit(cross(sub(at(i, j + 1), at(i, j - 1)), sub(at(i + 1, j), at(i - 1, j)))); return v[0] < 0 ? mul(v, -1) : v; };
  const V = G.map((r, i) => r.map((p, j) => j ? m.vert(p, n(i, j), [p[2], p[1]]) : null));
  for (let i = 0; i + 1 < G.length; i++) { for (let j = 1; j < 5; j++) m.quad(V[i][j], V[i + 1][j], V[i + 1][j + 1], V[i][j + 1]); const f = [G[i][0], G[i + 1][0], G[i + 1][1], G[i][1]]; m.flat(f, [0, yc - f[0][1], zc - f[0][2]]); }
}

function house(m, sheet, F, H, near) {
  const { zc, yc, R } = F, curve = spline(H.room.map(r => r.slice(1))), room = g => curve((g - H.room[0][0]) / 10), split = H.leave ?? H.to, n = Math.round((H.to - H.from) / (near ? 5 : 9));
  const skinOf = (rows, side, to = m) => to.band(rows.map((r, i) => r.map((p, k) => { // smooth skin through rows of points; side(i) says which way it looks
    const along = sub(rows[Math.min(rows.length - 1, i + 1)][k], rows[Math.max(0, i - 1)][k]), n = unit(cross(sub(r[Math.min(r.length - 1, k + 1)], r[Math.max(0, k - 1)]), along)); return { p, n: dot(n, side(i)) < 0 ? mul(n, -1) : n, uv: [p[2], p[1]] };
  })));
  const cuts = uniq([split, ...Array.from({ length: n + 1 }, (_, i) => H.from + (H.to - H.from) * i / n).filter(g => Math.abs(g - split) > 1.5)]).map(g => {
    const a = g * Math.PI / 180, dir = [Math.sin(a), Math.cos(a)], edge = Math.abs(g) > 90 ? R / Math.abs(dir[0]) : R, at = (r, x) => [x, yc + dir[1] * r, zc + dir[0] * r], X = r => F.X(zc + dir[0] * r, yc + dir[1] * r);
    const off = H.proud > 0 ? (H.proud + 0.002) * (1 - step((Math.abs(g) - 12) / 58)) - 0.002 : H.proud, r = room(g), shut = g > split ? step((g - 60) / (H.to - 60)) : 0, r0 = r[0], r1 = Math.max(r0 + 0.001, edge + 0.003 + (r0 - edge - 0.002) * shut);
    const face = (near ? [0, 0.4, 0.75, 1] : [0, 1]).map(t => at(r1 + (r0 - r1) * t, X(edge) + (H.proud > 0 ? off * t ** 1.5 : off))), x0 = face.at(-1)[0] - HOUSE.thick;
    const s = H.lining, rs = s && [r[0] - s.dip * (1 - step((Math.abs(g) - 40) / 30)), table(H.depth.map((t, k) => [x0 + (H.end - x0) * t, r[k]]).toReversed())(s.x) + s.lap];
    return { g, out: [0, dir[1], dir[0]], face, sheet: s && [at(rs[0], s.x - s.turn), at(rs[0], s.x), at(rs[1], s.x)], roof: H.depth.map((t, k) => at(r[k], x0 + (H.end - x0) * t)), ring: [0, 1].map(t => at(r[3], H.ring + (H.end - H.ring) * t)) };
  });
  const box = cuts.filter(c => c.g <= split), tail = cuts.filter(c => c.g >= split), inwards = l => i => mul(l[i].out, -1), outwards = l => i => l[i].out, back = c => c.face.map(p => add(p, [-HOUSE.thick, 0, 0]));
  skinOf(cuts.map(c => c.face), () => [1, 0, 0]); skinOf(cuts.map(c => [c.face.at(-1), back(c).at(-1)]), inwards(cuts)); skinOf(box.map(c => c.roof), inwards(box));
  if (H.lining) { const foot = c => ({ out: c.out, sheet: c.sheet.map(([x, y, z]) => [x, Math.min(y, H.lining.foot), z]) }), rows = [foot(cuts[0]), ...cuts, foot(cuts.at(-1))]; skinOf(rows.map(c => c.sheet.slice(1)), () => [1, 0, 0], sheet); skinOf(rows.map(c => c.sheet.slice(0, 2)), inwards(rows), sheet); }
  if (H.leave) { // both sides show where the arch is open
    const end = box.slice(near ? -5 : -3), low = cuts.filter(c => c.g > split - 8), up = c => c.ring.map(p => add(p, c.out, HOUSE.thick));
    skinOf(end.map(c => c.roof), outwards(end)); skinOf(tail.map(back), () => [-1, 0, 0]); skinOf(tail.map(c => [c.face[0], back(c)[0]]), outwards(tail));
    skinOf(low.map(c => c.ring), inwards(low)); skinOf(low.map(up), outwards(low)); skinOf(low.map(c => [c.ring[0], up(c)[0]]), () => [1, 0, 0]);
  }
}

const coverX = (r, t) => r[1] + (r[2] - r[1]) * step(t) + (SHAPES.rear.width - SEAM.half) * SEAM.taper / DRAW * (SEAM.z - COVER.from) * t * t * (1 - t) + COVER.out * (1 - step(Math.max(0, (t - 0.35) / 0.65)));
const coverAt = (y, t) => { const r = COVER.rows, i = Math.min(r.length - 2, Math.max(0, r.findIndex(q => q[0] > y) - 1)), k = (y - r[i][0]) / (r[i + 1][0] - r[i][0]); return [coverX(r[i], t) * (1 - k) + coverX(r[i + 1], t) * k, y, COVER.from + (SEAM.z - COVER.from) * t]; }; // a point on it, for the gills in rear.js
function cover(m, near) { // one smooth skin that looks outwards, its front, top and bottom edges turned in; at the seam it runs in the direction of the bumper's corner
  const zs = near ? [0, 0.15, 0.3, 0.45, 0.6, 0.7, 0.8, 0.9, 1] : [0, 0.33, 0.66, 1], rows = COVER.rows, x = coverX, at = (i, t) => { const r = rows[Math.min(rows.length - 1, Math.max(0, i))]; return [x(r, t), r[0], COVER.from + (SEAM.z - COVER.from) * t]; };
  const V = zs.map(t => rows.map((_, i) => { const p = at(i, t), up = sub(at(i + 1, t), at(i - 1, t)), v = unit(cross(up, sub(at(i, t + 0.02), at(i, t - 0.02)))); return m.vert(p, v[0] < 0 ? mul(v, -1) : v, [p[2], p[1]]); }));
  const turn = (a, b, d, out) => m.flat([a, b, add(b, d), add(a, d)], out);
  for (let k = 0; k + 1 < zs.length; k++) { for (let i = 0; i + 1 < rows.length; i++) m.quad(V[k][i], V[k + 1][i], V[k + 1][i + 1], V[k][i + 1]); const [a, b] = [zs[k], zs[k + 1]]; turn(at(0, a), at(0, b), [-0.06, 0, 0], [0, -1, 0]); turn(at(rows.length, a), at(rows.length, b), [-0.04, 0, 0], [0, 1, 0]); }
  for (let i = 0; i + 1 < rows.length; i++) turn(at(i, 0), at(i + 1, 0), [-0.03 - COVER.out, 0, 0], [0, 0, -1]);
}

// ---------- assembly ----------
function buildLeft(end, stance, near) {
  const shape = SHAPES[end], holes = shape.holes.filter(h => near || h.kind !== 'louvre'), // the far version lays its louvres on a closed skin
     F = fender(shape, stance[end]), M = { paint: new Mesh(), plastic: new Mesh(), carbon: new Mesh(), metal: new Mesh(), liner: new Mesh(), house: new Mesh(), lining: new Mesh(), rubber: new Mesh() };
  const us = stations(F, near ? 0.045 : 0.13, near ? 7 : 24, holes.flatMap(h => [h.u0, h.u1])); shell(M.paint, M.plastic, F, us, holes, near, shape.flankColumns);
  archLip(M.carbon, M.rubber, F, shape, near); liner(M.liner, LINER[end], F.zc, F.yc); if (F.path.tail) cover(M.liner, near); house(M.house, M.lining, F, HOUSE[end], near);
  for (const h of shape.holes) {
    if (h.kind === 'mouth') { duct(M.plastic, F, h); grille(M.carbon, F, h, { vanes: 2, chord: [0, 0.018, 0.07], near }); if (near) gauze(M.metal, F, h, -0.030, -0.001); }
    if (h.kind === 'louvre') { for (const b of blades(h)) { louvre(M.carbon, F, b, near); if (near) slotFloor(M.plastic, F, b); } if (near) bezel(M.carbon, M.metal, F, h); }
    if (h.kind === 'vent') { tray(M.plastic, F, h); grille(M.carbon, F, h, { ...h, near }); if (near) gauze(M.metal, F, h, -0.0205, -0.001); }
  }
  if (near) {
    const { screws, bake } = hardware(), [a, b] = shape.rivets, edge = us.filter(u => u >= a - 0.1 && (F.path.tail || u <= b + 0.1)); welt(M.rubber, F, edge);
    M.metal.graft(screws(screwRow(0.10, a, b, u => { const s = F.section(u); return F.at(u, 'flange', Math.max(0, 1 - 0.0145 / len(sub(s.E, s.flange(0))))); }), { ring: 'dark', size: 0.9 }));
    const line = F.path; M.metal.graft(screws(screwRow(0.075, 0, line.total, s => { const { p, r } = line.at(s), [z, y] = add(p, r, 0.0185), q = F.on([z, y]); q[0] += 0.008; return { p: q, n: F.flankN(z, y) }; })));
    const list = Object.entries(M).filter(([, m]) => m.indices.length), look = k => /liner|lining|house|rubber/.test(k) ? 'plastic' : k;
    bake(list.map(([k, m]) => ({ ...m, material: look(k) }))).forEach((p, i) => { list[i][1].streams = { ...(p.material === 'metal' ? { uv0: p.uvs } : {}), colour: p.streams.colour }; });
  }
  return M;
}
const mirror = a => a.map((v, i) => i % 3 ? v : -v), reverse = a => a.map((_, i) => a[i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i]);
function build({ stance, detail = 'near' }) {
  return [['front', 'F'], ['rear', 'R']].flatMap(([end, tag]) => Object.entries(buildLeft(end, stance, detail !== 'far')).filter(([, m]) => m.indices.length).flatMap(([material, { positions, normals, uvs, indices, streams }]) => {
    const name = side => `FLARE_${side}${tag}${material === 'paint' ? '' : '_' + material.toUpperCase()}`;
    const look = /liner|lining|house|rubber/.test(material) ? 'plastic' : material, more = streams ? { streams } : {}; return [{ name: name('L'), parent: 'body', material: look, positions, normals, uvs, indices, ...more }, { name: name('R'), parent: 'body', material: look, positions: mirror(positions), normals: mirror(normals), uvs: [...uvs], indices: reverse(indices), ...more }];
  }));
}
// For rear.js: the seam plane, the side lean, and the fender's last cross-section, so that bumper and ducktail start exactly where it ends.
const tail = stance => {
  const F = fender(SHAPES.rear, stance.rear), { S, E, G, foot, q } = F.section(F.seam), points = [['shoulder', 13], ['top', 13], ['fillet', 5], ['flange', 2]].flatMap(([piece, n]) => Array.from({ length: n }, (_, i) => F.at(F.seam, piece, i / (n - 1))));
  return { ...SEAM, lean, round: SHAPES.rear.ribs.at(-1)[2], S, E, G, foot, F: F.on(q), points, flank: y => ({ p: F.on([SEAM.z, y]), n: F.flankN(SEAM.z, y) }), rows: near => flankRows(SHAPES.rear.flankColumns, near).map(w => F.at(F.seam, 'flank', w).p[1]) }; // points and flank(y): place and normal along that cross-section; rows: heights of the flank's own vertices there
};
// For skirts.js: how far out the rear fender's front leg reaches at (z, y), so that the sill can run onto it.
const leg = stance => { const F = fender(SHAPES.rear, stance.rear); return (z, y) => {
  let a = 0, b = 1.6; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; F.crest(m)[1] < y ? a = m : b = m; }
  const pts = [['flange', [1, 0]], ['fillet', [0.75, 0.5, 0.25]], ['top', [1, 0.8, 0.6, 0.4, 0.2, 0]], ['shoulder', [0.875, 0.75, 0.625, 0.5, 0.375, 0.25, 0.125, 0]]].flatMap(([p, ws]) => ws.map(w => F.at(a, p, w).p));
  const i = pts.findIndex(p => p[2] > z); return i < 0 ? F.X(z, y) : i ? mix(pts[i - 1], pts[i], (z - pts[i - 1][2]) / (pts[i][2] - pts[i - 1][2]))[0] : pts[0][0];
}; };
module.exports = { build, leg, SHAPES, SEAM, lean, fender, skin, COLUMNS, LINER, HOUSE, tail, coverAt };
// ---------- checks: node kit/f40/parts/flares.js ----------
// Smallest gap to the wheel through steer and travel comes from ../check.js, which uses the real tyre and rim shape. The arch is cut close to
// the rounded tyre shoulder on purpose: a square-edged cylinder of the full rim width would overlap the front carbon lip by 8 mm.
function* samples({ positions: p, indices }, step) {
  for (let t = 0; t < indices.length; t += 3) { const [a, b, d] = [0, 1, 2].map(k => p.slice(3 * indices[t + k], 3 * indices[t + k] + 3)), n = Math.max(1, Math.ceil(Math.max(len(sub(a, b)), len(sub(b, d)), len(sub(d, a))) / step)); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) yield add(add(a, sub(b, a), i / n), sub(d, a), j / n); }
}
function check(stance) {
  const near = build({ stance }), far = build({ stance, detail: 'far' }), tris = l => l.reduce((t, p) => t + p.indices.length / 3, 0), fail = [];
  const { gaps } = require('../check.js'), found = [...gaps('near'), ...gaps('far')].filter(g => g.model === 'centre' && g.part.startsWith('FLARE')).sort((a, b) => a.gap - b.gap);
  for (const [end, tag] of [['front', 'LF'], ['rear', 'LR']]) {
    const w = stance[end], hw = w.width / 2, pts = near.concat(far).filter(p => p.name.startsWith('FLARE_' + tag)).flatMap(p => [...samples(p, 0.006)]), best = found.find(g => g.axle === end); let cover = 9;
    for (let z = w.z - w.radius; z <= w.z + w.radius; z += 0.01) cover = Math.min(cover, Math.max(...pts.filter(q => Math.abs(q[2] - z) < 0.006).map(q => q[0])) - w.centreX - hw);
    console.log(`${end}: smallest gap ${(best.gap * 1000).toFixed(1)} mm (steer ${best.deg}, travel ${(best.travel * 1000).toFixed(0)} mm, at ${best.at}); fender reaches ${(cover * 1000).toFixed(0)} mm or more past the tyre in plan`);
    if (best.gap < 0.005) fail.push(end + ' wheel touches'); if (cover < 0) fail.push(end + ' tyre not covered');
  }
  for (const p of [...near, ...far]) {
    const at = (l, i) => l.slice(3 * i, 3 * i + 3), n = p.positions.length / 3; let low = 9, bad = 0;
    if (n > 65535 || p.uvs.length !== 2 * n || p.normals.length !== 3 * n || [...p.positions, ...p.normals, ...p.uvs].some(v => !Number.isFinite(v))) fail.push(p.name + ' arrays');
    for (let i = 0; i < n; i++) { low = Math.min(low, p.positions[3 * i + 1]); if (Math.abs(len(at(p.normals, i)) - 1) > 1e-3) bad++; }
    for (let t = 0; t < p.indices.length; t += 3) { const [a, b, d] = p.indices.slice(t, t + 3), g = cross(sub(at(p.positions, b), at(p.positions, a)), sub(at(p.positions, d), at(p.positions, a))); if ([a, b, d].some(i => dot(g, at(p.normals, i)) <= 0)) bad++; }
    if (low < 0.05) fail.push(p.name + ' below y 0.05'); if (bad) fail.push(`${p.name} has ${bad} bad normals or windings`);
  }
  console.log(`triangles: near ${tris(near)}, far ${tris(far)} (${(100 * tris(far) / tris(near)).toFixed(0)}%)`); console.log(fail.length ? 'FAIL\n' + fail.join('\n') : 'all checks passed'); process.exitCode = fail.length ? 1 : 0;
}
if (require.main === module) check(require('../stance.json'));