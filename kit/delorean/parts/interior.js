// The cabin of the DMC-12 as in photos of the road car: grey leather seats with stitched channels, the big hooded instrument pod, a black centre
// stack, the high flat tunnel with gear lever and window switches, padded door skins, belts, handbrake at the sill, parcel shelf behind the seats.
//   build({ stance, detail })
// Part format: kit/CONTRACT.md. Left-hand drive: the driver sits at +x. Sizes are read from photos by eye, there is no drawing of the cabin.
// The steering wheel (pieces STEER_*) is drawn at the place and tilt where build-body.js looks for it (DRAWN there) and is hung up by it.
'use strict';
const S = require('../textures/shapes.js'), F = require('../shape/surface.js'), { L } = require('../shape/lines.js'), { spot, picture, place } = require('../textures/sheet.js');
const { TAU, lerp, clamp, smooth, range, Shape, move, turn, chain, box, plate, tube, lathe, loft, curve, sheet, roundRect, mirror } = S;
const pick = (d, near, mid, far) => ({ near, mid, far })[d];
const SEAT_X = 0.345, FLOOR = 0.228, POD_X = 0.322, TUNNEL = 0.112, WHEEL = { at: [0.320, 0.71074, -0.42361], drawn: 30, hung: -30 };
const leatherAt = (s, t) => place('leather', clamp(s, 0, 1), clamp(t, 0, 1)), carpetAt = p => place('carpet', clamp(0.5 + p[0] / 1.8, 0, 1), clamp((p[2] + 0.8) / 2.9 + (p[1] - 0.2) * 0.3, 0, 1));
const P = (name, material, shape, uv, crease = 38) => S.part(name, material, shape, { crease, uv: typeof uv === 'string' ? spot(uv) : uv });
// A surface over rows of points that carries its own places on a picture. uv(i, j) in shares of the grid.
function skin(rows, uv, out) { const s = new Shape(), m = rows.length - 1, n = rows[0].length - 1; for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) s.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j], uv(i / m, j / n), uv(i / m, (j + 1) / n), uv((i + 1) / m, (j + 1) / n), uv((i + 1) / m, j / n)); return out ? s.facing(out) : s; }
const footZ = x => { const l = L.screenFoot; let i = 1; while (i < l.length - 1 && l[i][0] < Math.abs(x)) i++; const [a, b] = [l[i - 1], l[i]]; return lerp(a[2], b[2], clamp((Math.abs(x) - a[0]) / (b[0] - a[0] || 1), 0, 1)); };

// ---- dashboard ---------------------------------------------------------------------------------------------------------------------------
// Section of the padded board at a place across the car, from the foot of the screen over the roll down to the knee panel: [y, z].
function board(x) {
  const e = smooth(0.62, 0.70, Math.abs(x)), z0 = footZ(x) + 0.016, pod = x > 0.114 && x < 0.545, r = x < -0.114 ? -0.492 : x > 0.545 ? -0.530 : x < 0.114 ? -0.600 : -0.632, k = pod ? -0.540 : r; // behind the pod and the centre stack it steps back, both cover the steps. k: the knee panel below
  return [[0.778, z0], [0.776, lerp(z0, r, 0.5)], [0.770, r - 0.050], [0.762, r - 0.024], [0.744, r - 0.006], [0.718, r], [0.670, r - 0.002], ...(pod ? [[0.6335, r - 0.002], [0.6330, k - 0.016], [0.622, k - 0.003]] : [[0.640, r - 0.008], [0.622, r - 0.022], [0.614, r - 0.048]]), [0.560, k - (pod ? 0.012 : 0.060)], [0.500, k - (pod ? 0.034 : 0.080)], [0.470, k - (pod ? 0.075 : 0.120)], [0.462, k - (pod ? 0.125 : 0.170)]].map(([y, z]) => [y - 0.004 * e, z - 0.02 * e]);
}
function dashboard(d) {
  const far = d === 'far', out = [], step = far ? [0, 3, 5, 8, 11, 13] : d === 'mid' ? [0, 2, 3, 5, 6, 8, 9, 11, 13] : null, sec = x => { const b = board(x); return step ? step.map(i => b[i]) : curve(b, 2); };
  const steps = [[-0.70, -0.1141], [-0.1139, 0.1139], [0.1141, 0.5449], [0.5451, 0.70]], xs = steps.flatMap(([a, b]) => { const n = pick(d, Math.ceil((b - a) / 0.035), Math.ceil((b - a) / 0.10), 1); return range(n + 1, i => lerp(a, b, i / n)); }); out.push(P('DASH', 'interior', sheet(xs.map(x => sec(x).map(([y, z]) => [x, y, z])), { out: [0, 0.6, 0.8] }), 'trim'));
  // The instrument pod: one round hood with a deep opening, the black face lies at its bottom.
  const seg = pick(d, 7, 3, 1), W = 0.470, H = 0.168, C = 0.7155, ring = (w, h, r, z, y = C, lean = 0) => roundRect(w, h, r, seg).map(([a, b]) => [POD_X + a, y + b, z - lean * b]);
  const pod = far ? [ring(W, H, 0.04, -0.690), ring(W, H, 0.04, -0.560), ring(0.40, 0.115, 0.02, -0.560)] : [ring(W * 0.985, H * 0.94, 0.050, -0.705), ring(W, H, 0.054, -0.660), ring(W, H, 0.054, -0.578), ring(W - 0.004, H - 0.004, 0.052, -0.566), ring(W - 0.014, H - 0.013, 0.047, -0.557), ring(W - 0.030, H - 0.026, 0.041, -0.553), ring(W - 0.044, H - 0.038, 0.034, -0.556), ring(W - 0.052, H - 0.046, 0.030, -0.564)];
  out.push(P('POD', 'interior', loft(pod, { caps: [true, false] }), 'trim', 45)); const w = far ? 0.40 : W - 0.052, h = far ? 0.115 : H - 0.046, face = ring(w - 0.008, h - 0.008, 0.026, -0.606, C - 0.002, 0.10);
  if (!far) out.push(P('POD_WELL', 'interior', loft([ring(w, h, 0.030, -0.564), face], { caps: false }).facing(p => [POD_X - p[0], C - p[1], 0]), 'black'));
  const g = new Shape(); g.add(...range(face.length, i => new Shape().tri([POD_X, C - 0.002, -0.606], face[i], face[(i + 1) % face.length]))); out.push(P('GAUGES', 'interior', g.facing([0, 0, 1]), picture('gauges', p => [0.5 - (p[0] - POD_X) / (w - 0.004), 0.5 - (p[1] - C + 0.002) / (h - 0.004)])));
  // Centre stack: a black panel that leans back, in a padded frame that runs down into the tunnel.
  const top = [0.764, -0.494], low = [0.522, -0.402], at = (a, t, k = 0) => { const n = [0.9226, 0.3884]; return [a, lerp(top[0], low[0], t) + k * (1 - n[0]) * 1.2, lerp(top[1], low[1], t) + k * n[0]]; }, half = 0.096, fr = 0.024; // k: metres out of the panel towards the seats
  const wall = [[-half - fr, -0.10], [-half - fr, -0.008], [-half - fr * 0.8, 0.002], [-half - fr * 0.35, 0.004], [-half, 0]], frameRows = t => [...wall, ...wall.map(([a, k]) => [-a, k]).reverse()].map(([a, k]) => at(a, t, k)), ts = far ? [-0.04, 1.02] : [-0.055, -0.045, -0.01, 0.25, 0.5, 0.75, 1.02];
  out.push(P('STACK_FRAME', 'interior', sheet(ts.map((t, i) => frameRows(t).map(p => !far && i === 0 ? [p[0], p[1] - 0.004, p[2] - 0.05] : p)), { out: [0, 0.3, 1] }), 'trim'));
  const map = p => [0.5 - p[0] / (2 * half), clamp((top[0] - p[1]) / (top[0] - low[0]), 0, 1)]; out.push(P('STACK', 'interior', sheet([0, 1].map(t => [at(-half, t, 0.0012), at(half, t, 0.0012)]), { out: [0, 0.3, 1] }), picture('centreDash', map))); if (far) return out;
  const U = [1, 0, 0], V = S.unit([0, top[0] - low[0], top[1] - low[1]]), N = S.unit(S.cross(U, V)), on = (a, t) => S.frame(at(a, t, 0.0012), U, V, N), spin = f => q => f([q[1], q[2], q[0]]), dark = [], bars = [], knobs = [], marks = [];
  for (const s of [-1, 1]) { const f = on(s * 0.046, 0.115); dark.push(...S.roundRect(0.082, 0.046, 0.006, 3).map((p, i, a) => { const q = a[(i + 1) % a.length]; return new Shape().quad(f([p[0], p[1], 0.006]), f([q[0], q[1], 0.006]), f([q[0] * 0.92, q[1] * 0.88, 0.006]), f([p[0] * 0.92, p[1] * 0.88, 0.006])).facing(N); }), ...S.roundRect(0.082, 0.046, 0.006, 3).map((p, i, a) => { const q = a[(i + 1) % a.length]; return new Shape().quad(f([p[0], p[1], 0]), f([q[0], q[1], 0]), f([q[0], q[1], 0.006]), f([p[0], p[1], 0.006])).facing(S.sub(f(p.concat(0)), f([0, 0, 0]))); }));
    for (let i = 0; i < 5; i++) bars.push(box(0.074, 0.0028, 0.007, { place: chain(turn('x', 24), move(0, -0.0165 + i * 0.00825, 0.0035), f) })); bars.push(box(0.0040, 0.030, 0.004, { place: chain(move(0, 0, 0.0070), f) })); }
  const knob = (a, t, r, tall) => { const f = on(a, t), n = pick(d, 28, 12); knobs.push(lathe([[0, r * 1.18], [0.0025, r * 1.12], [0.0030, r], [tall - 0.002, r * 0.90], [tall, r * 0.78], [tall, 0]], n).map(spin(f)).facing(N)); marks.push(box(0.0018, r * 0.75, 0.0010, { place: chain(move(0, r * 0.42, tall + 0.0003), f) })); };
  knob(-0.078, 0.385, 0.0095, 0.014); knob(0.078, 0.385, 0.0095, 0.014); knob(0.052, 0.690, 0.0190, 0.017); knob(-0.052, 0.690, 0.0190, 0.017); knob(0, 0.835, 0.0190, 0.017);
  out.push(P('VENT_FRAMES', 'interior', dark, 'black'), P('VENT_BARS', 'interior', bars, 'glossBlack'), P('KNOBS', 'interior', knobs, 'black', 30), P('KNOB_MARKS', 'interior', marks, 'number'));
  // Round vents at both ends, the lid on the passenger's side, a dark strip under the screen where warm air comes out.
  const lid = (x0, x1, z0, z1, k) => sheet(range(7, i => lerp(z0, z1, i / 6)).map(z => [x0, x1].map(x => { const b = board(x), i = b.findIndex(q => q[1] >= z), [p, q] = [b[Math.max(0, i - 1)], b[Math.max(1, i)]]; return [x, lerp(p[0], q[0], clamp((z - p[1]) / (q[1] - p[1] || 1), 0, 1)) + k, z]; })), { out: [0, 1, 0] }), dz = footZ(0.3);
  out.push(P('DASH_LID_GAP', 'interior', lid(-0.553, -0.187, -0.673, -0.555, 0.0014), 'dark'), P('DASH_LID', 'interior', lid(-0.550, -0.190, -0.670, -0.558, 0.0030), 'trim'), P('DEFROST', 'interior', [lid(-0.46, 0.46, dz + 0.030, dz + 0.052, 0.0012)], 'dark'));
  const vents = new Shape(), vane = new Shape(); for (const x of [-0.620, 0.612]) { const f = S.frame([x, 0.690, x > 0 ? -0.531 : -0.493], [1, 0, 0], [0, 1, 0], [0, 0, 1]), n = pick(d, 28, 12); vents.add(lathe([[-0.030, 0.040], [0.004, 0.040], [0.008, 0.037], [0.006, 0.033], [-0.010, 0.031]], n).map(spin(f)).facing([0, 0, 1])); vents.add(lathe([[-0.010, 0.031], [-0.010, 0]], n).map(spin(f)).facing([0, 0, 1])); for (const y of [-0.016, 0, 0.016]) vane.add(box(2 * Math.sqrt(0.031 ** 2 - y * y) - 0.002, 0.0030, 0.010, { place: chain(turn('x', 20), move(0, y, -0.002), f) })); }
  out.push(P('SIDE_VENTS', 'interior', vents, 'black'), P('SIDE_VANES', 'interior', vane, 'glossBlack'));
  // Column cover and stalks, at the true tilt of the hung wheel. Pedals below.
  const lean = turn('x', WHEEL.hung), post = p => S.add(lean(p), WHEEL.at), cover = [[-0.055, 0.080, 0.074, 0.030], [-0.085, 0.100, 0.086, 0.034], [-0.180, 0.112, 0.092, 0.034], [-0.300, 0.112, 0.092, 0.034]].map(([z, w, h, r]) => roundRect(w, h, r, pick(d, 4, 2)).map(([a, b]) => post([a, b - 0.006, z])));
  const stalk = s => tube(curve([[s * 0.050, 0.010, -0.150], [s * 0.095, 0.016, -0.147], [s * 0.150, 0.026, -0.138]], 3).map(post), t => lerp(0.0055, 0.0085, t), { seg: pick(d, 8, 5), flat: [0.8, 1.2] });
  out.push(P('COLUMN_COVER', 'interior', loft(cover), 'black'), P('STALKS', 'interior', [stalk(1), stalk(-1)], 'glossBlack')); if (d !== 'near') return out;
  out.push(P('PEDALS', 'interior', [[0.405, 0.050, 0.060], [0.315, 0.060, 0.050], [0.220, 0.045, 0.110]].flatMap(([x, w, h]) => [box(w, h, 0.012, { bevel: 0.004, place: chain(turn('x', 35), move(x, 0.345, -0.560)) }), tube([[x, 0.350, -0.566], [x, 0.440, -0.610], [x, 0.520, -0.625]], 0.007, { seg: 6 })]), 'black')); return out;
}

// ---- steering wheel: 37 cm, black leather, two arms to the sides and one down, one broad pad over the hub ----------------------------------------
function steering(d) {
  const R = 0.1715, far = d === 'far', n = pick(d, 56, 28, 10), put = chain(turn('x', WHEEL.drawn), move(...WHEEL.at)), rim = tube(range(n, i => [R * Math.cos(i / n * TAU), R * Math.sin(i / n * TAU), 0]), 0.0138, { seg: pick(d, 10, 6, 4), closed: true, flat: [1.08, 0.95], up: [0, 0, 1] });
  const arm = (a, w0, w1) => loft(range(pick(d, 6, 3, 2), (i, m) => { const t = i / (m - 1), r = lerp(0.036, R - 0.004, t), w = lerp(w0, w1, smooth(0, 0.8, t)), z = -0.036 * (1 - t) ** 1.4; return roundRect(2 * w, 0.013, 0.006, far ? 1 : 2).map(([b, c]) => [r, b, z + c]); })).map(turn('z', a));
  const outline = S.ccw(S.rounded([[-0.078, 0.030, 0.018], [-0.036, 0.046, 0.030], [0.036, 0.046, 0.030], [0.078, 0.030, 0.018], [0.070, -0.022, 0.018], [0.030, -0.050, 0.026], [0.024, -0.082, 0.012], [-0.024, -0.082, 0.012], [-0.030, -0.050, 0.026], [-0.070, -0.022, 0.018]], far ? 1 : 4)), pad = plate(outline, 0.030, { bevel: far ? 0 : 0.010, steps: 3, place: move(0, 0, -0.034) });
  const out = [P('STEER_RIM', 'interior', rim.map(put), 'black', 50), P('STEER_ARMS', 'interior', [arm(0, 0.020, 0.017), arm(180, 0.020, 0.017), arm(-90, 0.022, 0.017)].map(s => s.map(put)), 'black'), P('STEER_PAD', 'interior', pad.map(put), 'dash', 40)]; if (far) return out;
  for (const [x, color] of [[-0.028, 'ledRed'], [-0.009, 'ledRed'], [0.023, 'ledGreen']]) {
    const holder = box(0.016, 0.037, 0.006, { bevel: 0.002, place: chain(move(x, 0.006, -0.003), put) });
    out.push(P('STEER_BASE_' + x, 'interior', holder, 'black'));
    const button = box(0.011, 0.022, 0.009, { bevel: 0.002, place: chain(turn('x', 19), move(x, 0.013, 0), put) });
    out.push({ ...P('STEER_BUTTON_' + x, 'interior', button, color), lamp: 'glow' });
  }
  const seam = tube([...outline, outline[0]].map(p => put([p[0] * 0.90, p[1] * 0.90, -0.0036])), 0.0009, { seg: 4 }); return d === 'near' ? [...out, P('STEER_SEAM', 'interior', seam, 'dark')] : out;
}

// ---- seats: cushion and back as closed bodies over a line, with channels and soft side rolls ---------------------------------------------------------
// [z, y, half width, thickness, height of the side rolls]. The back goes on up into the narrow neck and the head pad.
const CUSHION = [[-0.262, 0.330, 0.200, 0.050, 0.000], [-0.268, 0.366, 0.222, 0.080, 0.004], [-0.246, 0.396, 0.234, 0.110, 0.012], [-0.200, 0.406, 0.240, 0.130, 0.022], [-0.100, 0.392, 0.244, 0.140, 0.032], [0.000, 0.372, 0.244, 0.140, 0.038], [0.100, 0.352, 0.240, 0.130, 0.040], [0.190, 0.340, 0.228, 0.110, 0.034]];
const BACK = [[0.130, 0.330, 0.200, 0.080, 0.018], [0.166, 0.380, 0.224, 0.100, 0.034], [0.200, 0.450, 0.236, 0.110, 0.044], [0.236, 0.540, 0.240, 0.112, 0.048], [0.272, 0.630, 0.236, 0.106, 0.044], [0.302, 0.705, 0.218, 0.096, 0.034], [0.322, 0.758, 0.184, 0.084, 0.020], [0.334, 0.792, 0.150, 0.074, 0.008], [0.338, 0.812, 0.138, 0.070, 0.002], [0.334, 0.832, 0.140, 0.082, 0.004], [0.334, 0.870, 0.146, 0.092, 0.010], [0.344, 0.920, 0.144, 0.090, 0.010], [0.362, 0.958, 0.128, 0.072, 0.005], [0.380, 0.976, 0.096, 0.044, 0.000]];
function pad(line, side, d, seams) { // side: +1 the cushion (its face looks up), the back's face looks forward
  const rows = d === 'far' ? line.filter((_, i) => i % 3 === 0 || i === line.length - 1) : curve(line, pick(d, 4, 1)), n = rows.length, U = pick(d, [0, 0.07, 0.125, 0.145, 0.165, 0.26, 0.38, 0.470, 0.495, 0.520, 0.60, 0.70, 0.80, 0.89, 0.955, 1], [0, 0.145, 0.32, 0.495, 0.70, 0.89, 1], [0, 0.5, 0.8, 1]), us = [...U.slice(1).map(u => -u).reverse(), ...U];
  const normal = i => { const a = rows[Math.max(0, i - 1)], b = rows[Math.min(n - 1, i + 1)], t = S.unit([0, b[1] - a[1], b[0] - a[0]]); return side > 0 ? [0, t[2], -t[1]] : [0, t[2], -t[1]]; };
  const face = rows.map(([z, y, w, thick, roll], i) => { const N = normal(i), along = i / (n - 1), fade = seams ? smooth(0, 0.06, along) * (1 - smooth(0.52, 0.60, along)) : smooth(0.05, 0.2, along) * (1 - smooth(0.9, 1, along)); return us.map(u => { const a = Math.abs(u), h = roll * smooth(0.44, 0.78, a) - (thick * 0.46) * (a > 0.80 ? 1 - Math.sqrt(Math.max(0, 1 - ((a - 0.80) / 0.20) ** 2)) : 0) + 0.006 * (1 - (a / 0.5) ** 2) * (a < 0.5 ? 1 : 0), groove = d === 'near' ? 0.0042 * fade * (Math.exp(-(((a - 0.145) / 0.012) ** 2)) + Math.exp(-(((a - 0.495) / 0.014) ** 2))) : 0; return [u * w, y + N[1] * (h - groove), z + N[2] * (h - groove)]; }); });
  const back = rows.map(([z, y, w, thick], i) => { const N = normal(i); return us.map(u => { const a = Math.abs(u), h = -thick * (0.46 + 0.54 * Math.sqrt(Math.max(0, 1 - clamp((a - 0.72) / 0.28, 0, 1) ** 2))); return [u * w, y + N[1] * h, z + N[2] * h]; }); });
  const t0 = seams ? 0.5 : 0, top = skin(face, (v, s) => leatherAt((us[0] + 0) * 0 + 0.5 + us[Math.round(s * (us.length - 1))] / 2, t0 + 0.01 + v * 0.48)), plain = new Shape(), q = us.length - 1; top.facing(p => { const i = Math.round(clamp((p[1] - rows[0][1]) / (rows[n - 1][1] - rows[0][1] || 1), 0, 1) * (n - 1)); return normal(i); });
  const shell = new Shape().add(loft(back, { closed: false }).facing(p => S.mul(normal(Math.floor(n / 2)), -1))); for (const j of [0, q]) shell.add(loft(rows.map((_, i) => [face[i][j], back[i][j]]), { closed: false }).facing([j ? 1 : -1, 0, 0])); for (const i of [0, n - 1]) shell.add(loft([face[i], back[i]], { closed: false }).facing(S.sub(rows[i].slice(0, 2).reverse().reduce((p, v, k) => { p[k + 1] = v; return p; }, [0, 0, 0]), (([z, y]) => [0, y, z])(rows[i ? n - 2 : 1])))); return { top, shell, plain };
}
function seats(d) {
  const a = pad(CUSHION, 1, d, false), b = pad(BACK, -1, d, true), one = [a.top, b.top], shell = [a.shell, b.shell], both = l => [1, -1].flatMap(s => l.map(q => q.map(move(s * SEAT_X, 0, 0)))), out = [P('SEAT_FACES', 'interior', both(one), 'leather', 60), P('SEAT_SHELLS', 'interior', both(shell), 'leather', 60)]; if (d === 'far') return out;
  const base = [box(0.36, 0.060, 0.40, { bevel: 0.012, place: move(0, 0.258, -0.03) }), ...[-1, 1].map(s => lathe([[-0.012, 0.030], [0.010, 0.030], [0.014, 0.024], [0.014, 0]], pick(d, 20, 10)).map(p => [s * (0.232 + p[0]), 0.352 + p[1], 0.180 + p[2]]).solid())];
  out.push(P('SEAT_BASES', 'interior', both(base), 'black'));
  const { letter } = require('./lights');
  const n = pick(d, 4, 2);
  const logo = [[-1.75, 'C', -1], [0, 'M', 1], [1.75, 'C', 1]].map(([x, type, sign]) => {
    const center = type === 'M' ? 0.82 : 0.72;
    const points = letter(type, n).map(([u, v]) => [x + sign * (u - center), v - 0.5]);
    return plate(points, 0.0015, { place: ([u, v, w]) => [u * 0.016, 0.895 + v * 0.016,
      0.332 + v * 0.003 + u * u * 0.0003 - w] });
  });
  out.push(P('HEADREST_BADGES', 'interior', both(logo), 'cream'));
  return out;
}

// ---- tunnel between the seats -------------------------------------------------------------------------------------------------------------------------
function tunnel(d) {
  const far = d === 'far', H = 0.524, z0 = -0.440, z1 = 0.455, sec = (w, h) => far ? [[-w, FLOOR], [-w + 0.004, h], [w - 0.004, h], [w, FLOOR]] : [[-w - 0.010, FLOOR], [-w - 0.004, 0.36], [-w, h - 0.040], [-w + 0.002, h - 0.016], [-w + 0.008, h - 0.004], [-w + 0.020, h], [0, h + 0.001], [w - 0.020, h], [w - 0.008, h - 0.004], [w - 0.002, h - 0.016], [w, h - 0.040], [w + 0.004, 0.36], [w + 0.010, FLOOR]];
  const zs = far ? [z0, z1] : range(pick(d, 13, 5), (i, n) => lerp(z0, z1, i / (n - 1))), h = z => H + 0.012 * smooth(0.05, 0.40, z), out = [P('TUNNEL', 'interior', loft(zs.map(z => sec(TUNNEL, h(z)).map(([x, y]) => [x, y, z]))), 'trim')]; if (far) return out;
  const top = (x, z, k = 0) => [x, h(z) + 0.001 + k, z], slab = (w, l, t, x, z, o = {}) => plate(roundRect(w, l, o.r || 0.008, 3), t, { bevel: Math.min(0.0025, t * 0.45), steps: 2, place: ([a, b, c]) => top(x + a, z - b, c - 0.001) });
  out.push(P('CONSOLE_PLATE', 'interior', [slab(0.158, 0.215, 0.005, 0, -0.235), slab(0.158, 0.185, 0.007, 0, 0.010)], 'black')); // round the gear lever; window switches
  // Gear lever: gaiter in folds, steel rod, round knob. Behind it four switches and an ashtray lid, then the flat lid of the tray.
  const G = [0, H + 0.006, -0.225], folds = pick(d, 5, 3), foot = [[0, 0.054], ...range(folds, i => { const t = (i + 0.5) / folds; return [[t * 0.056 - 0.003, lerp(0.050, 0.016, t)], [t * 0.056 + 0.003, lerp(0.041, 0.013, t)]]; }).flat(), [0.064, 0.011]], tip = turn('x', -10), n = pick(d, 20, 10), up = p => { const q = tip([p[1], p[0], p[2] * 0.95]); return [G[0] + q[0], G[1] + q[1], G[2] + q[2]]; };
  out.push(P('GAITER', 'interior', lathe(foot, n).map(up).facing([0, 1, 0.01]), 'black', 60), P('GEAR_ROD', 'interior', lathe([[0.058, 0.0062], [0.118, 0.0052]], 10).map(up).facing(p => [p[0] - G[0], 0, p[2] - G[2]]), 'chrome'), P('GEAR_KNOB', 'interior', lathe(range(pick(d, 11, 7), (i, m) => { const a = Math.PI * (0.12 + 0.88 * i / (m - 1)); return [0.136 - 0.0235 * Math.cos(a), 0.0235 * Math.sin(a)]; }), n).map(up).solid(), 'glossBlack', 60));
  const sw = [], fr = []; for (const x of [-0.048, 0.048]) for (const z of [-0.040, 0.012]) { fr.push(slab(0.036, 0.042, 0.0085, x, z, { r: 0.004 })); sw.push(box(0.022, 0.010, 0.030, { bevel: 0.003, place: chain(turn('x', 7), p => top(x + p[0], z + p[2], 0.0095 + p[1])) })); } out.push(P('SWITCH_FRAMES', 'interior', fr, 'dark'), P('SWITCHES', 'interior', sw, 'dash'));
  out.push(P('TUNNEL_LID_GAP', 'interior', slab(0.170, 0.285, 0.0016, 0, 0.275), 'dark'), P('TUNNEL_LID', 'interior', slab(0.166, 0.281, 0.0080, 0, 0.275, { r: 0.012 }), 'leather'), P('TUNNEL_LATCH', 'interior', slab(0.060, 0.018, 0.0110, 0, 0.158, { r: 0.004 }), 'black')); return out;
}

// ---- floor, sills, the wall behind the seats and the parcel shelf that reaches back under the louvres --------------------------------------------------------
function room(d) {
  const far = d === 'far', n = pick(d, 8, 4, 1), rows = [[0.470, -0.655], [0.300, -0.600], [0.236, -0.520], [FLOOR, -0.440], [FLOOR, 0.100], [FLOOR, 0.470]], across = z => { const o = z < -0.50 ? 0.60 : 0.66; return range(2 * n + 1, i => lerp(-o, o, i / (2 * n))); }, out = [];
  out.push(P('CARPET', 'interior', sheet(rows.map(([y, z]) => across(z).map(x => [x, y, z])), { out: [0, 1, 0.4] }), carpetAt));
  const sill = loft([-0.560, -0.30, 0.10, 0.560].map(z => [[0.590, FLOOR - 0.002], [0.598, 0.318], [0.606, 0.336], [0.622, 0.346], [0.700, 0.350], [0.700, FLOOR - 0.002]].map(([x, y]) => [x, y, z]))); out.push(P('SILLS', 'interior', [sill, sill.map(mirror)], carpetAt));
  const kick = sheet([[0.785, 0.700], [0.560, 0.692], [0.360, 0.672], [FLOOR - 0.004, 0.655]].map(([y, x]) => [-0.420, -0.520, -0.600, -0.690].map((z, i) => [x - 0.012 * i, y, z])), { out: [-1, 0, 0] }); out.push(P('FOOTWELL_SIDES', 'interior', [kick, kick.map(mirror)], 'dash')); // from the door skin forward to the wall
  const edge = z => Math.min(0.775, F.side(z, 0.812)[0] - 0.045), wall = [[FLOOR, 0.468], [0.400, 0.486], [0.620, 0.545], [0.770, 0.596], [0.792, 0.612], [0.798, 0.640]], shelf = far ? [0.640, 1.90] : [0.640, 0.80, 1.00, 1.20, 1.45, 1.70, 1.90], deep = z => 0.798 + 0.010 * smooth(0.7, 1.4, z);
  const wide = (y, z) => y > 0.76 ? edge(z) : lerp(0.68, 0.70, (y - FLOOR) / 0.55); out.push(P('REAR_WALL', 'interior', [sheet([...wall.map(([y, z]) => [y, z, wide(y, z)]), ...shelf.slice(1).map(z => [deep(z), z, edge(z)]), [0.822, 1.925, edge(1.90)], [0.868, 1.950, edge(1.90) - 0.02]].map(([y, z, w]) => range(2 * n + 1, i => [lerp(-w, w, i / (2 * n)), y, z])), { out: [0, 0.8, -0.6] })], carpetAt) /* the last two rows close the shelf against the tail */); if (far) return out;
  // Two dark round speaker covers in that wall, over the shoulders of the seats.
  const speaker = s => { const o = [s * 0.480, 0.690, 0.566], N = S.unit([0, 0.34, -0.94]), f = S.frame(o, [1, 0, 0], S.unit(S.cross(N, [1, 0, 0])), N), k = pick(d, 28, 14); return lathe([[-0.002, 0.066], [0.006, 0.064], [0.008, 0.058], [0.005, 0.054], [0.007, 0.030], [0.008, 0]], k).map(q => f([q[1], q[2], q[0]])).facing(N); }; out.push(P('SPEAKERS', 'interior', [speaker(1), speaker(-1)], 'dark'));
  // Handbrake between the driver's seat and the sill.
  const grip = curve([[0.603, 0.330, 0.060], [0.603, 0.356, -0.020], [0.603, 0.384, -0.110], [0.603, 0.392, -0.160]], pick(d, 4, 2)); out.push(P('HANDBRAKE', 'interior', [tube(grip, t => lerp(0.0090, 0.0140, smooth(0.35, 0.6, t)), { seg: pick(d, 12, 6) }), box(0.030, 0.030, 0.100, { bevel: 0.008, place: move(0.603, 0.322, 0.075) })], 'black'), P('HANDBRAKE_BUTTON', 'interior', lathe([[0, 0.0062], [0.012, 0.0058], [0.014, 0]], 10).map(q => [0.603 + q[1], 0.393 + q[2], -0.160 - q[0]]).solid(), 'chrome')); return out;
}

// ---- door skins: padded upper part, a deep arm rest with a grip, a pocket below --------------------------------------------------------------------------------
function doors(d) {
  const nz = pick(d, 28, 12, 4), at = (l, y) => { let i = 1; while (i < l.length - 1 && l[i][1] > y) i++; const [a, b] = [l[i - 1], l[i]]; return lerp(a[2], b[2], clamp((y - a[1]) / (b[1] - a[1] || 1), 0, 1)); }; // the door gets narrower towards the sill
  const rowsY = [[0.782, 0.695], [0.776, 0.684], [0.760, 0.679], [0.700, 0.676], [0.655, 0.674], [0.628, 0.662], [0.612, 0.640], [0.596, 0.630], [0.572, 0.628], [0.552, 0.636], [0.538, 0.656], [0.520, 0.670], [0.470, 0.676], [0.380, 0.684], [0.345, 0.696]], rows = d === 'near' ? curve(rowsY, 2) : d === 'mid' ? rowsY.filter((_, i) => i % 2 === 0) : rowsY.filter((_, i) => [0, 4, 7, 11, 14].includes(i));
  const door = rows.map(([y, x]) => { const a = at(L.doorFront, y) + 0.050, b = at(L.doorRear, y) - 0.050; return range(nz + 1, i => { const t = i / nz, z = lerp(a, b, t), arm = smooth(0.10, 0.26, t) * (1 - smooth(0.86, 0.98, t)), flat = y > 0.66 || y < 0.52 ? x : lerp(0.675, x, arm), end = 0.020 * (smooth(0.05, 0, t) + smooth(0.95, 1, t)); return [Math.min(0.698, flat + end), y, z]; }); }), skinned = sheet(door, { out: [-1, 0, 0] }), pair = s => [s, s.map(mirror)], out = [P('DOOR_SKINS', 'interior', pair(skinned), 'trim', 50)]; if (d === 'far') return out;
  const slot = (w, h, t, y, z, x) => plate(roundRect(w, h, h * 0.45, 4), t, { bevel: Math.min(0.002, t * 0.4), steps: 2, place: ([a, b, c]) => [x - c, y + b, z + a] }); out.push(P('DOOR_GRIPS', 'interior', pair(new Shape().add(slot(0.150, 0.026, 0.002, 0.586, 0.020, 0.6300))), 'dark'), P('DOOR_LEVERS', 'interior', pair(new Shape().add(slot(0.074, 0.018, 0.010, 0.700, -0.270, 0.6775))), 'black'), P('DOOR_STRIPS', 'interior', pair(new Shape().add(slot(0.520, 0.012, 0.003, 0.742, 0.060, 0.6795))), 'dark')); return out;
}

// ---- belts, inner mirror, sun visors -----------------------------------------------------------------------------------------------------------------------------
function rest(d) {
  if (d === 'far') return []; const strap = (path, w, up) => tube(curve(path, pick(d, 4, 2)), 1, { section: [[-w / 2, -0.0008], [w / 2, -0.0008], [w / 2, 0.0008], [-w / 2, 0.0008]], up }), out = [], pair = s => [s, s.map(mirror)];
  // Not in use: from the roller at the sill straight up to the guide on the pillar. The buckle stands beside the tunnel.
  out.push(P('BELTS', 'interior', pair(strap([[0.655, 0.330, 0.470], [0.655, 0.560, 0.520], [0.638, 0.800, 0.560], [0.612, 0.905, 0.585]], 0.046, [1, 0, 0])), 'belt'));
  out.push(P('BELT_GUIDES', 'interior', pair(new Shape().add(box(0.014, 0.034, 0.068, { bevel: 0.005, place: move(0.608, 0.915, 0.588) }), box(0.050, 0.070, 0.080, { bevel: 0.008, place: move(0.655, 0.330, 0.470) }))), 'black'), P('BUCKLES', 'interior', pair(new Shape().add(box(0.018, 0.066, 0.036, { bevel: 0.004, place: chain(turn('x', 16), move(TUNNEL + 0.020, 0.440, 0.120)) }))), 'black'), P('BUCKLE_BUTTONS', 'interior', pair(new Shape().add(box(0.011, 0.004, 0.022, { bevel: 0.001, place: chain(move(0, 0.0335, 0), turn('x', 16), move(TUNNEL + 0.020, 0.440, 0.120)) }))), 'red'));
  const M = [0, 1.005, -0.190], look = chain(turn('y', 14), turn('x', 6), move(...M)), body = [[-0.022, 0.55], [-0.016, 0.86], [-0.004, 1], [0.004, 1]].map(([z, k]) => roundRect(0.236 * lerp(k, 1, 0.5), 0.058 * k, 0.022 * k, pick(d, 5, 2)).map(([a, b]) => look([a, b, z]))); out.push(P('INNER_MIRROR', 'interior', [loft(body), tube([[0, 1.012, -0.205], [0, 1.036, -0.196], [0, F.top(0, -0.185)[1] - 0.012, -0.185]], 0.0065, { seg: 8 })], 'black'), P('INNER_MIRROR_GLASS', 'chrome', plate(roundRect(0.224, 0.048, 0.018, pick(d, 5, 2)), 0.0008, { place: chain(move(0, 0, 0.0038), look) }), 'mirrorGlass'));
  const visor = plate(roundRect(0.340, 0.120, 0.020, pick(d, 4, 2)), 0.014, { bevel: 0.005, steps: 2, place: chain(p => [p[0], -p[2], -p[1]], turn('x', -6), move(0.300, F.top(0.300, 0.125)[1] - 0.050, 0.125)) }); out.push(P('VISORS', 'interior', pair(visor), 'trim')); return out;
}

function build({ detail = 'near' } = {}) { return [dashboard, steering, seats, tunnel, room, doors, rest].flatMap(f => f(detail)).map(p => ({ ...p, slot: 'INTERIOR' })); }
module.exports = { build, WHEEL };
