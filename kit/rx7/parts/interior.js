// What one sees through the glass of the RX-7: dashboard, steering wheel on the right, bucket seats with belts, roll cage, gear lever and
// hydraulic handbrake, floor, door panels, luggage floor and a dark lining under the roof. Part format: kit/CONTRACT.md.
//   build({ stance, detail, driver })   driver: 'right' (default, Japanese car) or 'left'
// Everything is inside the car, so nothing here is painted in the car's colour. The lining lies 25 mm behind the body's skin (shape/surface.js).
'use strict';
const S = require('../textures/shapes.js'), { spot, picture, place } = require('../textures/sheet.js');
const K = require('../textures/skin.js'), { L } = require('../shape/lines.js');
const { Shape, lerp, range, smooth, move, turn, chain, scale, mirror, box, loft, tube, lathe, plate, roundRect, curve, sheet } = S;
const DRIVER_X = 0.365, FLOOR = 0.215, BELT = 0.735; // middle of a seat, height of the floor, lower edge of the side windows

// Shapes are collected by [material, colour]; at the end every pair becomes one part.
function bag() {
  const all = new Map(), put = (material, colour, ...shapes) => { const k = material + ' ' + colour; if (!all.has(k)) all.set(k, []); all.get(k).push(...shapes.flat()); };
  return { put, parts: (crease = 38) => [...all].map(([k, list]) => { const [m, c] = k.split(' '); return S.part(`CABIN_${c.replace(/([A-Z])/g, '_$1').toUpperCase()}`, m, list, { crease, uv: spot(c) }); }) };
}
const strap = (path, width, up, thick = 0.003) => tube(path, 1, { section: [[-width / 2, -thick / 2], [width / 2, -thick / 2], [width / 2, thick / 2], [-width / 2, thick / 2]], up });

// ---- dashboard. Built with the driver at -x ---------------------------------------------------------------------------------
// Section [z, y] at a place across the car. The part in front of the driver rises into a hood, the middle leans towards him.
const screenFoot = x => { const l = L.glassFoot; let i = 1; while (i < l.length - 1 && l[i][0] < x) i++; const a = l[i - 1], b = l[i]; return lerp(a[2], b[2], S.clamp((x - a[0]) / (b[0] - a[0] || 1), 0, 1)); };
function dashLine(x) {
  const hood = smooth(0.23, 0.11, Math.abs(x + DRIVER_X)), mid = smooth(0.20, 0.14, Math.abs(x + 0.02)), side = smooth(0.58, 0.70, Math.abs(x));
  const foot = screenFoot(Math.abs(x)); return [[foot + 0.010, 0.764], [Math.max(foot + 0.06, -0.610), 0.732 + 0.010 * hood], [-0.440, 0.722 + 0.040 * hood], [-0.330, 0.722 + 0.050 * hood], [-0.290 + 0.02 * mid, 0.708 + 0.044 * hood], [-0.284 + 0.02 * mid - 0.050 * hood, 0.680 + 0.020 * hood], [-0.300 + 0.03 * mid - 0.050 * hood, 0.585], [-0.330 + 0.09 * mid, 0.500 + 0.004 * hood], [-0.420 + 0.18 * mid, 0.420 - 0.02 * side], [-0.560 + 0.16 * mid, 0.380]];
}
// A net of points with its own place on one of the drawn areas for each: at(i, j) gives [s, t] for row i, column j.
function drawn(rows, name, at) {
  const s = new Shape(), uv = rows.map((r, i) => r.map((_, j) => place(name, ...at(i, j).map(v => S.clamp(v, 0, 1))))); for (let i = 1; i < rows.length; i++) for (let j = 1; j < rows[i].length; j++) { const q = [[i - 1, j - 1], [i - 1, j], [i, j], [i, j - 1]]; s.quad(...q.map(([a, c]) => rows[a][c]), ...q.map(([a, c]) => uv[a][c])); }
  return s;
}
// The same for a finished shape: at(p) gives [s, t] for a point.
function withPicture(shape, name, at) { const f = picture(name, at); shape.t = shape.t.map(([a, b, c]) => [a, b, c, f(a), f(b), f(c)]); return shape; }
function dash(b, far) {
  const xs = far ? [-0.70, -0.54, -0.36, -0.20, -0.10, 0.08, 0.30, 0.70] : [-0.71, -0.66, -0.60, -0.55, -0.505, -0.47, -0.43, -0.365, -0.30, -0.26, -0.225, -0.18, -0.15, -0.10, -0.02, 0.06, 0.11, 0.14, 0.20, 0.30, 0.42, 0.56, 0.64, 0.71];
  const way = [0]; { const l = dashLine(0.40); l.slice(1).forEach((p, i) => way.push(way[i] + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]))); }
  b.put('interior', 'dash', drawn(xs.map(x => dashLine(x).map(([z, y]) => [x, y, z])), 'dashTop', (i, j) => [0.5 + xs[i] / 1.42, way[j] / 0.62]).facing([0, 0.4, 1]));
  if (far) return [];
  // Instruments under the hood, and the middle of the dashboard with vents, screen and knobs.
  const at = (cx, w, h, [z0, y0], [z1, y1]) => { const p = (s, t) => [cx + w / 2 - s * w, lerp(y1, y0, t), lerp(z1, z0, t)]; return [sheet([[p(0, 0), p(1, 0)], [p(0, 1), p(1, 1)]], { out: [0, 0.3, 1] }), q => [(cx + w / 2 - q[0]) / w, (y1 - q[1]) / (y1 - y0)]]; };
  const [g, guv] = at(-DRIVER_X, 0.330, 0, [-0.322, 0.598], [-0.327, 0.722]), [c, cuv] = at(-0.02, 0.235, 0, [-0.228, 0.508], [-0.256, 0.676]);
  b.put('interior', 'black', [-1, 1].map(s => box(0.012, 0.150, 0.075, { bevel: 0.004, place: move(-DRIVER_X + s * 0.171, 0.664, -0.305) })), box(0.355, 0.014, 0.080, { bevel: 0.005, place: move(-DRIVER_X, 0.592, -0.305) }));
  for (const x of [0.33, 0.60, -0.60]) b.put('interior', 'dark', box(0.10, 0.052, 0.012, { bevel: 0.004, place: move(x, 0.655, -0.284) })); // air vents
  for (const x of [0.33, 0.60, -0.60]) b.put('interior', 'trim', range(3, i => box(0.092, 0.005, 0.004, { place: move(x, 0.640 + 0.015 * i, -0.2765) })));
  b.put('interior', 'trim', sheet([0.18, 0.62].map(x => [[x, 0.560, -0.294], [x, 0.480, -0.336]]), { out: [0, 0.3, 1] }).map(move(0, 0, 0.008))); // glove box
  const pods = range(3, i => [-0.105 + i * 0.075, 0.752, -0.345]); // three extra gauges on top
  b.put('interior', 'black', pods.map(p => lathe([[-0.045, 0], [-0.045, 0.024], [0.006, 0.033], [0.010, 0.031], [0.004, 0.028]], 14).map(chain(turn('y', -90), turn('x', -8), move(...p)))));
  const face = pods.map(p => lathe([[0.004, 0.028], [0.004, 0]], 14).map(chain(turn('y', -90), turn('x', -8), move(...p))));
  return [S.part('CABIN_GAUGES', 'interior', g, { uv: picture('gauges', guv) }), S.part('CABIN_CENTRE', 'interior', c, { uv: picture('centreDash', cuv) }),
    ...face.map((f, i) => S.part('CABIN_POD_' + (i + 1), 'interior', f, { uv: picture('gauges', q => [0.56 + (pods[i][0] - q[0]) / 0.028 * 0.200, 0.50 - (q[1] - pods[i][1]) / 0.028 * 0.40]) }))];
}

function steering(b, far) { // a round 33 cm wheel with three dark spokes, in the middle a horn button
  const R = 0.163, put = chain(turn('x', 24), move(-DRIVER_X, 0.700, -0.115)), ring = range(far ? 8 : 36, (i, n) => [R * Math.cos(i / n * S.TAU), R * Math.sin(i / n * S.TAU), 0]);
  b.put('interior', 'dash', new Shape().add(tube(ring, 0.0145, { seg: far ? 3 : 8, closed: true, flat: [1.1, 0.95], up: [0, 0, 1] })).map(put)); if (far) return [];
  b.put('interior', 'black', [90, 210, 330].map(a => loft([[0.030, 0.030], [0.075, 0.021], [0.120, 0.019], [0.158, 0.024]].map(([r, w]) => [[r, -w, 0.004], [r, w, 0.004], [r, w, -0.002], [r, -w, -0.002]].map(p => [p[0], p[1], p[2] + 0.028 * (r - 0.158) / 0.13]))).map(chain(turn('z', a + 180), put))), lathe([[0, 0.046], [0.012, 0.044], [0.026, 0.036], [0.030, 0.029]], 20).map(chain(turn('y', -90), move(0, 0, -0.030), put)), lathe([[-0.20, 0.028], [0.0, 0.030], [0, 0]], 12).map(chain(turn('y', -90), move(0, 0, -0.030), put)), box(0.10, 0.075, 0.12, { bevel: 0.02, steps: 2 }).map(chain(move(0, 0, -0.16), put)));
  b.put('interior', 'black', lathe([[-0.230, 0], [-0.230, 0.036], [-0.040, 0.036], [-0.034, 0.050], [-0.002, 0.050], [0.002, 0.046]], 16).map(chain(turn('y', -90), put))); // steering column
  const horn = lathe([[0.000, 0.0285], [0.006, 0.026], [0.008, 0.018], [0.008, 0]], 18).map(chain(turn('y', -90), put));
  const undo = p => turn('x', -24)([p[0] + DRIVER_X, p[1] - 0.700, p[2] + 0.115]); return [S.part('CABIN_HORN', 'interior', horn, { uv: picture('steer', p => { const q = undo(p); return [0.5 - q[0] / 0.062, 0.5 - q[1] / 0.062]; }) })];
}

// ---- seat: one shell bent along a line from the front of the cushion to the top of the back ------------------------------------
// Each row: [z, y, half width, height of the side walls].
const SEAT = [[-0.175, 0.385, 0.205, 0.040], [-0.120, 0.372, 0.222, 0.075], [-0.020, 0.345, 0.232, 0.105], [0.080, 0.325, 0.238, 0.125], [0.150, 0.330, 0.240, 0.140], [0.200, 0.375, 0.240, 0.150], [0.235, 0.450, 0.242, 0.145], [0.275, 0.560, 0.252, 0.130], [0.310, 0.665, 0.262, 0.115], [0.335, 0.745, 0.250, 0.105], [0.350, 0.800, 0.200, 0.100], [0.362, 0.850, 0.160, 0.095], [0.374, 0.900, 0.146, 0.075], [0.384, 0.940, 0.115, 0.040]];
// Two rows for one, on a smooth line through the given ones: the outline of the shell stands against the light and must not have corners.
const finer = r => r.flatMap((p, i) => { const q = k => r[Math.max(0, Math.min(r.length - 1, i + k))]; return i === r.length - 1 ? [p] : [p, p.map((v, k) => (9 * (v + q(1)[k]) - q(-1)[k] - q(2)[k]) / 16)]; });
function seat(b, x, far) {
  const rows = far ? [0, 2, 4, 6, 8, 11, 13].map(i => SEAT[i]) : finer(SEAT), n = rows.length, put = p => [p[0] + x, p[1], p[2]], dir = i => { const a = rows[Math.max(0, i - 1)], c = rows[Math.min(n - 1, i + 1)], d = [c[0] - a[0], c[1] - a[1]], l = Math.hypot(...d); return [-d[1] / l, d[0] / l]; }; // out of the seat, towards the driver
  const line = far ? [[-1, 1], [-0.7, 0.1], [0.7, 0.1], [1, 1]] : [[-1, 1], [-0.97, 0.72], [-0.86, 0.36], [-0.66, 0.10], [-0.34, 0.012], [0, 0], [0.34, 0.012], [0.66, 0.10], [0.86, 0.36], [0.97, 0.72], [1, 1]];
  const point = (i, u, h, d = 0, w = 0) => { const [z, y, hw, wall] = rows[i], [nz, ny] = dir(i), q = h * wall - d; return [u * (hw + w), y + ny * -q * -1, z + nz * q]; };
  const inner = range(n, i => line.map(([u, h]) => point(i, u, h))), outer = range(n, i => line.map(([u, h]) => point(i, u, h * 0.985, h > 0.9 ? 0 : 0.030, h > 0.9 ? 0.012 : 0.022)));
  // The cover of the seat is one drawn picture, the back of the shell is woven carbon. Both follow the seat, so nothing gets stretched.
  const way = [0]; rows.slice(1).forEach((r, i) => way.push(way[i] + Math.hypot(r[0] - rows[i][0], r[1] - rows[i][1]))); const long = i => way[i] / way[n - 1], round = [0]; line.slice(1).forEach((_, j) => round.push(round[j] + Math.hypot(...S.sub(outer[n >> 1][j + 1], outer[n >> 1][j]))));
  const face = drawn(inner, 'seat', (i, j) => [0.5 + 0.5 * line[j][0], long(i)]), back = drawn(outer, 'carbon', (i, j) => [round[j] / round.at(-1), long(i)]); face.facing(p => [x * 0 - p[0] * 0.2, 0.55 - p[1] + 0.25, 0.02 - p[2]]); back.facing(p => [p[0] * 0.2, p[1] - 0.80, p[2] - 0.02]);
  const edge = new Shape(), rim = g => [...g.map(r => r[0]), ...g.at(-1).slice(1), ...g.slice(0, -1).reverse().map(r => r.at(-1)), ...g[0].slice(1, -1).reverse()], A = rim(inner), B = rim(outer); for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length; edge.quad(A[i], A[j], B[j], B[i]); }
  const mid = [0, 0.6, 0.1]; edge.facing(p => S.sub(p, [0, 0.52, 0.16])); b.put('interior', 'cloth', face.map(put)); b.put('carbon', 'shell', back.map(put)); b.put('interior', 'shell', edge.map(put)); if (far) return;
  // Raised cushions, holes for the belts, rails on the floor.
  const pad = (from, to, w, up) => { const i0 = 2 * from, i1 = 2 * to, U = [-1, -0.86, 0, 0.86, 1], g = range(i1 - i0 + 1, k => { const i = i0 + k, e = Math.sin(Math.PI / 2 * Math.min(1, k / 2, (i1 - i0 - k) / 2)); return U.map((u, j) => { const p = point(i, u * w * (rows[i][2] > 0.2 ? 1 : 0.9), 0.012), [nz, ny] = dir(i), q = up * e * (j % 4 ? 1 : 0); return [p[0], p[1] + ny * q, p[2] + nz * q]; }); }); const s = drawn(g, 'seat', (k, j) => [0.5 + 0.5 * U[j] * w, long(i0 + k)]).facing(p => [0, 0.80 - p[1], 0.02 - p[2]]); b.put('interior', 'cloth', s.map(put)); };
  pad(0, 4, 0.60, 0.020); pad(5, 9, 0.60, 0.020); pad(11, 13, 0.60, 0.016);
  for (const s of [-1, 1]) { const q = move(s * 0.082, 0.786, 0.3465); b.put('interior', 'dark', plate(roundRect(0.070, 0.030, 0.012, 3), 0.002, { place: chain(p => [p[0], p[1], -p[2]], turn('x', -12), q, put) })); b.put('interior', 'stitch', tube(curve(range(n, i => point(i, s, 1, -0.0015)), 3), 0.0028, { seg: 6 }).map(put)); } // piping along the edge of the shell
  b.put('interior', 'iron', [-1, 1].map(s => box(0.030, 0.060, 0.40, { place: move(s * 0.19 + x, FLOOR + 0.030, 0.03) })));
}
function belts(b, x) { // two shoulder straps, two lap straps, a round buckle. The third number of a shoulder strap must not lie along any part of its way, or the strap turns over there
  const put = p => [p[0] + x, p[1], p[2]], red = [];
  for (const s of [-1, 1]) red.push(strap(curve([[s * 0.062, 0.782, 0.7095], [s * 0.062, 0.812, 0.7110], [s * 0.063, 0.8215, 0.6920], [s * 0.068, 0.815, 0.60], [s * 0.076, 0.806, 0.46], [s * 0.080, 0.802, 0.40], [s * 0.081, 0.786, 0.338], [s * 0.078, 0.720, 0.302], [s * 0.066, 0.600, 0.246], [s * 0.044, 0.480, 0.196], [s * 0.018, 0.408, 0.160]], 2), 0.050, [0, 0.974, 0.225]), strap(curve([[s * 0.236, 0.440, 0.215], [s * 0.190, 0.392, 0.170], [s * 0.110, 0.386, 0.120], [s * 0.022, 0.396, 0.128]], 2), 0.046, [0, 0.8, -0.6]));
  b.put('interior', 'beltGreen', red.map(q => q.map(put))); b.put('interior', 'alu', lathe([[0, 0.028], [0.012, 0.026], [0.014, 0.020], [0.014, 0]], 12).map(chain(turn('z', 90), turn('x', -55), move(0, 0.398, 0.138), put)), [-1, 1].map(s => box(0.058, 0.026, 0.008, { bevel: 0.002, place: chain(turn('x', -20), move(s * 0.070, 0.640, 0.256), put) })));
}

// ---- roll cage --------------------------------------------------------------------------------------------------------------------
function cage(b, far) {
  const r = 0.0195, seg = far ? 3 : 16, n = far ? 1 : 7, pipe = pts => tube(pts.length > 2 ? curve(pts, n) : pts, r, { seg, caps: [false, false] }), both = p => [pipe(p), pipe(p.map(mirror))], Z = 0.690;
  const hoop = [[0.640, FLOOR, Z], [0.655, 0.55, Z], [0.640, 0.74, Z + 0.004], [0.575, 0.930, Z + 0.006], [0.495, 1.035, Z + 0.006], [0.380, 1.073, Z + 0.006], [0.2, 1.083, Z + 0.006]];
  const list = [pipe([...hoop, ...hoop.slice().reverse().map(mirror)]), pipe([[0.648, 0.800, Z], [-0.648, 0.800, Z]]), pipe([[0.520, 0.995, Z + 0.004], [-0.625, FLOOR + 0.10, Z]]), pipe([[0.440, 1.062, 0.075], [-0.440, 1.062, 0.075]])];
  list.push(...both([[0.500, 1.032, Z], [0.485, 1.058, 0.40], [0.462, 1.062, 0.10], [0.500, 1.000, -0.04], [0.600, 0.800, -0.40], [0.655, 0.650, -0.60]]), ...both([[0.655, 0.650, -0.60], [0.660, FLOOR, -0.62]]), ...both([[0.500, 1.030, Z + 0.02], [0.500, 0.800, 1.22], [0.480, 0.600, 1.52]]), ...both([[0.672, 0.520, Z], [0.682, 0.340, -0.60]]), ...both([[0.672, 0.300, Z], [0.682, 0.500, -0.60]]), pipe([[0.490, 1.010, Z + 0.05], [-0.480, 0.630, 1.48]]));
  b.put('interior', 'cage', list);
  if (!far) b.put('interior', 'cage', [[0.640, FLOOR, Z], [-0.640, FLOOR, Z], [0.480, 0.605, 1.52], [-0.480, 0.605, 1.52]].map(([x, y, z]) => box(0.11, 0.008, 0.11, { place: move(x, y + 0.004, z) })));
}

// ---- floor, tunnel, doors, luggage floor ---------------------------------------------------------------------------------------------
function tub(b, far) {
  const row = (z, y, w, tunnel) => [[-w, y + 0.10, z], [-w + 0.05, y, z], [-0.16, y, z], [-0.115, y + tunnel * 0.85, z], [-0.08, y + tunnel, z], [0.08, y + tunnel, z], [0.115, y + tunnel * 0.85, z], [0.16, y, z], [w - 0.05, y, z], [w, y + 0.10, z]];
  const rows = [row(-0.86, 0.50, 0.66, 0.02), row(-0.74, 0.30, 0.69, 0.16), row(-0.60, FLOOR, 0.70, 0.19), row(0.10, FLOOR, 0.70, 0.185), row(0.52, FLOOR, 0.70, 0.17), row(0.74, FLOOR + 0.03, 0.69, 0.14), row(0.80, 0.42, 0.68, 0.03), row(0.86, 0.590, 0.67, 0.0)];
  b.put('interior', 'carpet', loft(far ? [0, 2, 5, 6, 7].map(i => [0, 1, 3, 6, 8, 9].map(j => rows[i][j])) : rows, { closed: false }).facing([0, 1, 0]));
  // Luggage floor under the big rear window, with the two storage lids and the spring towers.
  const half = z => z < 1.2 ? 0.66 : lerp(0.66, 0.52, smooth(1.2, 1.72, z)), zs = far ? [0.84, 1.25, 1.72] : [0.84, 0.95, 1.10, 1.25, 1.40, 1.56, 1.72];
  b.put('interior', 'carpet', loft(zs.map(z => (far ? [-1, -0.9, 0.9, 1] : [-1, -0.9, 0, 0.9, 1]).map(u => [u * half(z), 0.592 + (Math.abs(u) === 1 ? 0.09 : 0) - 0.01 * smooth(1.4, 1.7, z), z])), { closed: false }).facing([0, 1, 0]));
  if (far) return;
  b.put('interior', 'trim', [-1, 1].map(s => box(0.36, 0.016, 0.24, { bevel: 0.006, place: move(s * 0.235, 0.600, 1.000) })), box(0.86, 0.010, 0.36, { bevel: 0.004, place: move(0, 0.594, 1.36) }));
  b.put('interior', 'cage', tube([[-0.46, 0.700, 1.225], [0.46, 0.700, 1.225]], 0.016, { seg: 16 }), [-1, 1].map(s => lathe([[0, 0.085], [0.010, 0.084], [0.012, 0.080], [0.014, 0.030], [0.022, 0.026], [0.022, 0]], 28).map(chain(turn('z', 90), move(s * 0.50, 0.690, 1.225))))); // strut bar
  b.put('interior', 'carpet', [-1, 1].map(s => lathe([[-0.11, 0.125], [0, 0.105], [0, 0]], 28).map(chain(turn('z', 90), move(s * 0.50, 0.690, 1.225)))));
}
const foot = z => { if (z < -0.373) { const p = K.hitSide(z, 0.768).p; return [p[0] - 0.018, p[1]]; } const l = L.windowFoot; let i = 1; while (i < l.length - 1 && l[i][2] < z) i++; return S.mix(l[i - 1], l[i], S.clamp((z - l[i - 1][2]) / (l[i][2] - l[i - 1][2] || 1), 0, 1)); }; // lower edge of the side window
function doors(b, far) {
  const zs = far ? [-0.70, 0, 0.84] : [-0.70, -0.52, -0.25, 0.05, 0.35, 0.62, 0.84], line = z => { const w = 0.735 - 0.012 * smooth(-0.3, -0.7, z) - 0.02 * smooth(0.5, 0.84, z); return [[w - 0.045, FLOOR + 0.02], [w - 0.030, 0.36], [w - 0.034, 0.50], [w - 0.012, 0.56], [w - 0.018, 0.68], [w - 0.004, BELT], [foot(z)[0] - 0.008, foot(z)[1] - 0.004]]; };
  const side = sheet(zs.map(z => line(z).map(([x, y]) => [x, y, z])), { out: [-1, 0, 0] }); b.put('interior', 'trim', side, side.map(mirror)); if (far) return; const outside = side.map(p => p).flip(); b.put('interior', 'trim', outside, outside.map(mirror)); // its upper edge also shows through the side windows
  const arm = loft([[-0.32, 0.6], [-0.26, 1], [0.10, 1], [0.18, 0.5]].map(([z, k]) => roundRect(0.055 * k, 0.045 * k, 0.012 * k, 2).map(p => [0.692 + p[0], 0.515 + p[1], z]))), insert = sheet([-0.40, -0.1, 0.2, 0.44].map(z => [[0.7175, 0.578, z], [0.7125, 0.660, z]]), { out: [-1, 0, 0] });
  const pull = box(0.012, 0.022, 0.085, { bevel: 0.004, place: move(0.712, 0.610, -0.42) }); b.put('interior', 'dash', arm, arm.map(mirror)); b.put('interior', 'clothRed', insert, insert.map(mirror)); b.put('interior', 'alu', pull, pull.map(mirror));
}
function levers(b) { // gear lever in its boot, hydraulic handbrake, three pedals, extinguisher at the passenger's feet
  const top = FLOOR + 0.185; b.put('interior', 'cloth', lathe([[0, 0.062], [0.02, 0.050], [0.055, 0.022], [0.075, 0.014]], 12).map(chain(turn('z', 90), move(-0.01, top, 0.02)))); b.put('interior', 'dash', box(0.17, 0.016, 0.36, { bevel: 0.006, place: move(-0.005, top + 0.006, 0.06) }));
  b.put('interior', 'polish', tube([[-0.01, top + 0.06, 0.02], [-0.018, top + 0.165, 0.035]], 0.0065, { seg: 6 })); b.put('interior', 'black', lathe(range(8, i => { const a = Math.PI * (i / 7); return [-0.024 * Math.cos(a), 0.023 * Math.sin(a) + 1e-5]; }), 12).map(chain(turn('z', 90), move(-0.019, top + 0.185, 0.037))));
  b.put('interior', 'alu', tube([[-0.060, top + 0.01, -0.10], [-0.062, top + 0.20, -0.075], [-0.062, top + 0.24, -0.070]], 0.009, { seg: 8 }), box(0.035, 0.04, 0.13, { bevel: 0.004, place: move(-0.060, top + 0.025, -0.12) })); b.put('interior', 'clothRed', tube([[-0.0605, top + 0.150, -0.082], [-0.062, top + 0.262, -0.067]], 0.0155, { seg: 8 }));
  const steel = [[-0.255, 0.085, 0.055], [-0.365, 0.075, 0.055], [-0.470, 0.075, 0.055]].map(([x, h, w]) => S.part('CABIN_PEDAL', 'interior', box(w, h, 0.010, { place: chain(turn('x', -25), move(x, 0.335, -0.640)) }), { uv: picture('pedals', p => [0.5 + (p[0] - x) / 0.07 * 0.4, 0.5 - (p[1] - 0.335) / 0.1]) }));
  b.put('interior', 'red', lathe([[-0.17, 0], [-0.17, 0.045], [0.13, 0.050], [0.155, 0.035], [0.165, 0.015]], 14).map(chain(turn('z', 0), move(0.36, FLOOR + 0.075, -0.36)))); b.put('interior', 'black', box(0.05, 0.03, 0.03, { place: move(0.54, FLOOR + 0.075, -0.36) }));
  return steel.map((p, i) => ({ ...p, name: 'CABIN_PEDAL_' + (i + 1) }));
}
// Lining behind the painted parts round the windows: roof, windscreen pillars, rear pillars, the sides over the luggage floor.
// Without it one would look out through the bodywork, which has no inner side.
function lining(b, far) {
  const n = far ? 4 : 10, deep = 0.025, sink = p => { const q = [Math.abs(p[0]), p[1], p[2]], m = K.normal(...q), r = K.lift({ p: q, n: m }, -deep - K.field(...q)); return [Math.sign(p[0] || 1) * r[0], r[1], r[2]]; };
  const along = (l, a, b, k = n) => range(k, i => { const t = lerp(a, b, i / (k - 1)) * (l.length - 1), j = Math.min(l.length - 2, Math.floor(t)); return S.mix(l[j], l[j + 1], t - j); }), where = (l, f) => { let best = 0; l.forEach((p, i) => { if (f(p) < f(l[best])) best = i; }); return best / (l.length - 1); };
  const inside = s => s.facing(p => S.sub([0, 0.80, p[2] * 0.6 + 0.12], p)), both = s => far ? s : new Shape().add(s, s.map(p => p).flip()), put = (colour, s) => b.put('interior', colour, both(inside(s))), two = (colour, s) => { const d = both(inside(s)); b.put('interior', colour, d, d.map(mirror)); }; // two-sided: through the big rear window one also sees the upper side
  const W = L.windowTop, front = where(W, p => Math.abs(p[2] - 0.02)), back = where(W, p => Math.abs(p[2] - 0.70)), rail = along(W, front, back, far ? 4 : 9);
  put('cloth', loft(rail.map((p, i) => { const t = i / (rail.length - 1), z = lerp(0.045, 0.880, t), m = far ? 5 : 9; return range(m, j => { const u = 1 - 2 * j / (m - 1), x = u * p[0], e = Math.abs(u) ** 6, q = K.top(Math.min(Math.abs(x), 0.60), lerp(z, p[2], e)); return sink(e > 0.99 ? [x, p[1], p[2]] : [x, q.p[1], q.p[2]]); }); }), { closed: false }));
  const strip = (A, B, colour, m = far ? 2 : 4) => two(colour, loft(A.map((p, i) => range(m, j => sink(S.mix(p, B[i], j / (m - 1))))), { closed: false }));
  const G = L.glassRear, screen = [...L.screenLow, ...L.screenSide.slice(1)], top = where(G, p => Math.hypot(p[0] - 0.50, p[2] - 0.93)), low = where(G, p => Math.hypot(p[0] - 0.55, p[2] - 1.45));
  strip(along(W, 0, front), along(screen, 0.10, 1), 'trim'); strip(along(W, back, 1), along(G, top, low), 'trim');
  // The wheel arches stand up into the luggage room: a cover 12 mm over the liner of the shell (under.js), then the sides, up to the glass.
  const { INNER } = require('../shape/under.js'), A = [0.32, 1.2125], R = 0.390, m = far ? 4 : 13, turns = range(m, i => lerp(-48, 48, i / (m - 1)) * S.RAD), bow = (x, r = R) => turns.map(a => [x, A[0] + r * Math.cos(a), A[1] + r * Math.sin(a)]);
  two('carpet', loft([bow(0.74), ...(far ? [] : [bow(INNER.rear - 0.004)]), bow(INNER.rear - 0.012, R - 0.010), bow(INNER.rear - 0.012, 0.300)], { closed: false }));
  const zs = far ? [0.80, 1.25, 1.74] : [0.80, 0.90, 1.05, 1.20, 1.35, 1.50, 1.62, 1.74], edge = z => z < 1.2 ? 0.64 : lerp(0.64, 0.51, smooth(1.2, 1.72, z)); const sides = loft(zs.map(z => { const h = K.top(0.62, z), y = Math.min(0.86, h.p[1]), a = sink(h.p); return [a, sink(K.side(z, Math.min(y - 0.05, 0.76)).p).map((v, k) => k ? v : Math.min(v, 0.72)), [edge(z), 0.590, z]]; }), { closed: false }); two('trim', sides);
  // The wall behind the luggage floor. It reaches the side linings and goes up to the skin under the rear window.
  const z = 1.739, h = sink(K.top(0.62, z).p), w = sink(K.side(z, Math.min(Math.min(0.86, K.top(0.62, z).p[1]) - 0.05, 0.76)).p), up = x => sink(K.top(x, z).p), row = r => [...r.map(mirror).reverse(), ...r];
  put('carpet', sheet([row([[0.25, 0.575, z], [edge(z), 0.575, z], [w[0], Math.min(w[1], 0.72), z]]), row([up(0.25), up(0.48), h])], { out: [0, 0, -1] }));
}
// The mirror under the roof shows the road behind, without the green flank that is on the same picture.
function mirrorInside(b) { b.put('interior', 'black', plate(roundRect(0.220, 0.056, 0.018, 3), 0.024, { bevel: 0.008, steps: 2, place: chain(p => [p[0], p[1], -p[2]], turn('x', 12), move(0, 1.040, -0.045)) }), tube([[0, 1.060, -0.065], [0, 1.100, -0.050]], 0.006, { seg: 6 })); b.put('interior', 'mirrorGlass', withPicture(plate(roundRect(0.206, 0.044, 0.014, 3), 0.001, { place: chain(turn('x', 12), move(0, 1.040, -0.0445)) }), 'mirror', p => [0.32 - p[0] / 0.206 * 0.56, 0.42 - (p[1] - 1.040) / 0.044 * 0.60])); }

function build({ stance, detail = 'near', driver = 'right' } = {}) {
  const far = detail === 'far', b = bag(), own = [...dash(b, far), ...steering(b, far)]; tub(b, far); doors(b, far); lining(b, far); cage(b, far); for (const s of [-1, 1]) { seat(b, s * DRIVER_X, far); if (!far) belts(b, s * DRIVER_X); }
  if (!far) { own.push(...levers(b)); mirrorInside(b); }
  const parts = [...b.parts(), ...own]; if (driver === 'right') return parts;
  return parts.map(p => { const ix = p.indices.slice(); for (let t = 0; t < ix.length; t += 3) [ix[t + 1], ix[t + 2]] = [ix[t + 2], ix[t + 1]]; return { ...p, positions: p.positions.map((v, i) => i % 3 ? v : -v), normals: p.normals.map((v, i) => i % 3 ? v : -v), indices: ix }; }); // instruments and screen come out mirrored on a left-hand car
}
module.exports = { build };
