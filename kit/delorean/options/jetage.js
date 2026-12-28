// "Nightjar 55": our own jet-age dressing for the DMC-12, as a show car of 1955 could have looked. Everything here is our own design,
// not taken from any film car. It stands on the skin of shape/surface.js. Part format: kit/CONTRACT.md. Leave this file out for the plain road car.
//   rear deck  one turbine nacelle on a pylon, twin tail fins with bullet lamps      roof    outside sun visor with three marker lamps
//   sides      chrome spear with a teal flash, copper pipes along the sill            bonnet  centre spear with a dart, two blisters with intakes
//   cabin      valve radio on the rear shelf, compass on the dashboard
'use strict';
const S = require('../textures/shapes.js'), K = require('../shape/surface.js'), { spot } = require('../textures/sheet.js');
const { Shape, add, mul, sub, unit, cross, lerp, smooth, clamp, range, curve, lathe, tube, loft, plate, box, circle, roundRect, mirror, turn, chain, move } = S;

const LOOKS = { teal: ['metal', 'teal'], cream: ['metal', 'cream'], chrome: ['chrome', 'chrome'], polish: ['chrome', 'polish'], copper: ['copper', 'copper'], brass: ['chrome', 'brass'], alu: ['metal', 'alu'], dark: ['plastic', 'dark'], black: ['plastic', 'black'] };
const onTop = (x, z, h = 0) => { const p = K.top(x, z); return add(p, mul(K.normal(...p), h)); };
const onSide = (z, y, h = 0) => { const p = K.side(z, y); return add(p, mul(K.normal(...p), h)); };
const both = s => new Shape().add(s, s.map(mirror));

// ---- the nacelle: axis along the car, falling a little to the rear. a: metres from its mouth, r: from its axis ----
const NAC = { z: 1.02, y: 1.200, tilt: 4, long: 0.98 };
const nac = p => { const q = turn('x', NAC.tilt)([p[2], p[1], p[0]]); return [q[0], q[1] + NAC.y, q[2] + NAC.z]; };
const spin = (pts, seg, o = {}) => lathe(pts, seg, { ...o, place: nac });
function nacelle(q, out) {
  const seg = q(56, 28, 12), arc = (a0, a1, n, a, r, k) => range(n + 1, i => { const t = lerp(a0, a1, i / n) * S.RAD; return [a + k * Math.cos(t), r + k * Math.sin(t)]; });
  out.chrome.add(spin([[0.13, 0.090], [0.05, 0.097], ...arc(-90, -270, q(10, 5, 2), 0.016, 0.115, 0.016).map(([a, r]) => [a, r]), [0.05, 0.1335], [0.06, 0.1325]], seg)); // round lip of the mouth
  out.teal.add(spin([[0.06, 0.131], [0.14, 0.137], [0.24, 0.139], [0.335, 0.137], [0.340, 0.128]], seg));
  const ribs = q(9, 5, 0), rib = []; for (let i = 0; i < ribs; i++) { const a = 0.345 + i * 0.145 / ribs, w = 0.145 / ribs; rib.push([a, 0.112], [a + w * 0.2, 0.137], [a + w * 0.55, 0.137], [a + w * 0.75, 0.112]); } // cooling ribs, as on an air-cooled cylinder
  out.alu.add(spin(ribs ? rib : [[0.340, 0.130], [0.495, 0.130]], seg));
  out.teal.add(spin([[0.492, 0.112], [0.495, 0.134], [0.60, 0.129], [0.70, 0.119], [0.755, 0.112]], seg));
  for (const [a, r] of [[0.150, 0.138], [0.505, 0.134], [0.690, 0.121]]) out.chrome.add(spin([[a - 0.007, r - 0.004], [a - 0.004, r + 0.004], [a + 0.004, r + 0.004], [a + 0.007, r - 0.004]], seg));
  // fan and its hub
  const blades = q(15, 11, 0); out.dark.add(spin([[0.128, 0], [0.128, 0.092]], q(24, 14, 10)).facing([0, 0, -1]));
  for (let i = 0; i < blades; i++) { const t = i / blades * S.TAU, n = q(4, 2, 1), rows = range(n + 1, k => { const r = lerp(0.028, 0.091, k / n), w = lerp(0.28, 0.17, k / n), c = t + k / n * 0.22; return [[0.088, c - w], [0.112, c + w]].map(([a, b]) => nac([a, r * Math.cos(b), r * Math.sin(b)])); }); const one = loft(rows, { closed: false }).facing([0, 0, -1]); out.polish.add(one, new Shape().add(one).flip()); }
  out.cream.add(spin([[0.018, 0], [0.022, 0.008], [0.042, 0.018], [0.075, 0.028], [0.115, 0.034]], q(24, 14, 8)));
  // nozzle: petals that lap over each other, a dark throat with a glowing ring and a cone
  const petals = q(14, 14, 0);
  for (let i = 0; i < petals; i++) { const t = i / petals * S.TAU, half = S.TAU / petals * 0.56, m = q(4, 2, 1), rows = range(q(6, 3, 1) + 1, (k, n) => { const f = k / (n - 1), a = lerp(0.752, 0.945, f), r = 0.113 - 0.030 * f * f, w = half * (1 - 0.30 * smooth(0.75, 1, f)); return range(m + 1, j => { const u = lerp(-1, 1, j / m), b = t + u * w; return nac([a, (r + 0.003 * u) * Math.cos(b), (r + 0.003 * u) * Math.sin(b)]); }); }); out.copper.add(S.sheet(rows, { out: p => sub(p, nac([p[2] - NAC.z, 0, 0])), thick: 0.0025 })); }
  if (!petals) out.copper.add(spin([[0.752, 0.113], [0.945, 0.083]], seg));
  out.dark.add(spin([[0.925, 0.0795], [0.80, 0.092], [0.80, 0]], q(28, 16, 8)));
  out.copper.add(spin([[0.80, 0.048], [0.90, 0.030], [0.955, 0.010], [0.962, 0]], q(24, 14, 6)));
  out.glow.add(spin([[0.806, 0.086], [0.812, 0.078], [0.812, 0.060], [0.806, 0.052]], q(32, 18, 8)).facing([0, 0, 1]));
  // pylon: a slim streamlined foot that ends 6 mm under the skin
  const foil = n => range(2 * n, i => { const s = i < n ? i / (n - 1) : (2 * n - 1 - i) / (n - 1), side = i < n ? 1 : -1, t = clamp(s, 0.002, 0.998); return [side * 0.034 * 2.6 * Math.sqrt(t) * (1 - t) ** 0.9, s]; }), f = foil(q(12, 7, 4));
  out.cream.add(loft([0, 0.35, 1].map(h => f.map(([x, s]) => { const z = lerp(1.16, 1.86, s), low = K.top(0, z)[1] - 0.006, high = nac([z - NAC.z, 0, 0])[1] - 0.095, k = 1 + 0.6 * (1 - h) ** 3; return [x * k, lerp(low, Math.max(low + 0.004, high), h), z]; }))));
  for (const [z, x] of [[1.30, 0.075], [1.72, 0.070]]) for (const e of [1, -1]) { const foot = onTop(e * 0.20, z, 0.004), head = nac([z - NAC.z, -0.085, e * x * 0.9]); out.chrome.add(tube([foot, head], 0.0075, { seg: q(10, 6, 4) })); const n = K.normal(...foot), u = unit(cross(n, [0, 0, 1])), w = cross(n, u), P = p => add(foot, add(mul(u, p[0]), add(mul(w, p[1]), mul(n, p[2] - 0.006)))); out.polish.add(plate(circle(0.024, q(20, 12, 6)), 0.012, { bevel: 0.003, place: P })); }
}

// ---- beside the nacelle, on the car's right: an oil drum in two straps, with a brass cap and copper lines. Rivets on the barrel ----
function oil(q, out) {
  const X = -0.355, z0 = 1.16, z1 = 1.50, r = 0.062, a = onTop(X, z0, r + 0.012), b = onTop(X, z1, r + 0.012), d = unit(sub(b, a)), n = K.normal(...K.top(X, 1.33)), w = unit(cross(n, d)), long = S.len(sub(b, a)), P = p => add(a, add(mul(d, p[0]), add(mul(n, p[1]), mul(w, p[2])))), seg = q(36, 18, 8);
  const dome = q(5, 3, 1), end = e => range(dome + 1, i => { const t = i / dome * Math.PI / 2; return e ? [long - 0.03 + 0.03 * Math.sin(t), r * Math.cos(t)] : [0.03 - 0.03 * Math.cos(t), r * Math.sin(t)]; });
  out.cream.add(lathe([...end(0), ...end(1)], seg, { place: P }));
  for (const s of [0.075, long - 0.075]) {
    out.chrome.add(lathe([[s - 0.009, r - 0.001], [s - 0.008, r + 0.003], [s + 0.008, r + 0.003], [s + 0.009, r - 0.001]], seg, { place: P }));
    out.black.add(box(0.018, 0.034, 0.100, { bevel: 0.003, place: p => P([s + p[0], p[1] - r - 0.002, p[2]]) }));
  }
  const cap = p => P([long * 0.5 + p[1], p[0], p[2]]); out.brass.add(lathe([[r - 0.004, 0.022], [r + 0.010, 0.022], [r + 0.010, 0.026], [r + 0.022, 0.026], [r + 0.026, 0.021], [r + 0.026, 0]], q(24, 12, 6), { place: cap }), box(0.044, 0.007, 0.008, { place: p => cap([r + 0.028 + p[1], p[0], p[2]]) }));
  const line = (from, to, lift, rr) => tube(curve([from, add(from, mul(d, lift)), add(S.mix(from, to, 0.55), [0, 0.030, 0.012]), add(to, [-0.03, 0.004, 0]), to], q(8, 4, 2)), rr, { seg: q(10, 6, 4) });
  out.copper.add(line(P([long - 0.004, 0.018, 0]), nac([0.56, 0.030, -0.128]), 0.05, 0.0075), line(P([0.004, 0.018, 0]), nac([0.20, 0.030, -0.134]), -0.05, 0.0075));
  for (const [s, y] of [[0.56, -0.128], [0.20, -0.134]]) out.brass.add(box(0.026, 0.026, 0.020, { bevel: 0.004, place: p => nac([s + p[0], 0.030 + p[1], y + p[2]]) }));
  for (const [s, k] of [[0.085, 0.1337], [0.320, 0.1375], [0.525, 0.1325], [0.735, 0.1145]]) for (let i = 0, c = q(28, 0, 0); i < c; i++) out.polish.add(lathe([[0, 0.0032], [0.0014, 0.0024], [0.002, 0]], 6, { place: p => { const t = i / c * S.TAU, u = k + p[0]; return nac([s + p[1], u * Math.cos(t) - p[2] * Math.sin(t), u * Math.sin(t) + p[2] * Math.cos(t)]); } }));
}

// ---- twin tail fins with bullet lamps ----
function fins(q, out) {
  const n = q(26, 13, 6), m = q(7, 4, 2), ridge = z => lerp(0.572, 0.632, (z - 1.28) / 0.78), foot = z => K.top(ridge(z), Math.min(z, 1.99))[1], tall = z => 0.012 + 0.165 * smooth(1.26, 2.02, z) ** 1.15, wide = z => 0.010 + 0.014 * smooth(1.28, 1.75, z);
  const rows = range(n + 1, i => { const z = lerp(1.28, 2.055, i / n), x = ridge(z), y = foot(z), h = tall(z), w = wide(z), lean = 0.10 * h; return [...range(m + 1, j => [1, j / m]), ...range(m, j => [-1, (m - 1 - j) / m])].map(([e, t]) => [x + lean * t + e * w * (1 - t) ** 0.6 * (1 + 0.9 * (1 - t) ** 5) + (t === 1 ? 0 : e * 0.004), lerp(y - 0.016, y + h, t), z + 0.055 * t * smooth(1.5, 2.05, z)]); });
  out.teal.add(both(loft(rows)));
  const crest = range(n + 1, i => { const z = lerp(1.26, 2.055, i / n), h = tall(z); return [ridge(z) + 0.10 * h, foot(z) + h, z + 0.055 * smooth(1.5, 2.05, z)]; });
  out.chrome.add(both(tube(crest, t => 0.0045 + 0.002 * t, { seg: q(10, 6, 4) })));
  // three cream blades on the outer face
  for (let k = 0; k < q(3, 3, 1); k++) { const line = range(q(12, 6, 2) + 1, (i, c) => { const z = lerp(1.70 + 0.04 * k, 2.045, i / (c - 1)), t = 0.30 + 0.17 * k, h = tall(z); return [ridge(z) + 0.10 * h * t + wide(z) * (1 - t) ** 0.6 * (1 + 0.9 * (1 - t) ** 5) + 0.004, lerp(foot(z) - 0.016, foot(z) + h, t), z + 0.055 * t * smooth(1.5, 2.05, z)]; }); out.cream.add(both(tube(line, t => 0.0045 * Math.min(1, 6 * t + 0.1), { seg: q(8, 5, 4) }))); }
  const z = 2.055, at = [ridge(z) + 0.05 * tall(z), foot(z) + 0.52 * tall(z), z], lay = p => [at[0] + p[2], at[1] + p[1], at[2] + p[0]], seg = q(32, 16, 8);
  out.chrome.add(both(lathe([[-0.16, 0.002], [-0.12, 0.018], [-0.06, 0.031], [0.0, 0.037], [0.030, 0.038], [0.036, 0.036], [0.036, 0.030]], seg, { place: lay })));
  out.red.add(both(lathe([[0.034, 0.0305], [0.060, 0.030], [0.090, 0.0245], [0.112, 0.014], [0.121, 0.005], [0.123, 0]], seg, { place: lay })));
}

// ---- roof: a visor over the windscreen, on three brackets, with marker lamps ----
function visor(q, out) {
  const n = q(36, 18, 8), m = q(8, 4, 2), edge = x => 0.052 * (x / 0.5) ** 2, line = (x, t) => { const z = lerp(0.075, -0.125, t) + edge(x) * (0.4 + 0.6 * t) * 1.2, y = K.top(x, 0.09)[1] + 0.020 + 0.022 * t - 0.050 * t * t; return [x, y, z]; };
  out.teal.add(S.sheet(range(m + 1, i => range(n + 1, j => line(lerp(-0.485, 0.485, j / n), i / m))), { out: [0, 1, 0], thick: 0.004 }));
  for (const t of [0, 1]) out.chrome.add(tube(range(n + 1, j => { const p = line(lerp(-0.487, 0.487, j / n), t); return [p[0], p[1] - 0.002, p[2]]; }), t ? 0.0060 : 0.0045, { seg: q(10, 6, 4) }));
  for (const x of [-0.36, 0, 0.36]) {
    const top = line(x, 0.12), low = K.top(x, top[2] + 0.05); out.chrome.add(tube(curve([[top[0], top[1] - 0.002, top[2]], [x, (top[1] + low[1]) / 2, top[2] + 0.018], add(low, [0, -0.004, 0])], q(5, 3, 1)), 0.008, { seg: q(10, 6, 4), flat: [1.8, 0.7] }));
    const c = line(x * 0.92, 0.45), lay = p => [c[0] + p[2], c[1] + Math.max(-0.003, p[1]) + 0.003, c[2] + p[0]]; out.chrome.add(lathe([[-0.030, 0.0165], [-0.026, 0.020], [0.0, 0.021], [0.04, 0.016], [0.085, 0.006], [0.105, 0]], q(20, 12, 6), { place: lay })); out.amber.add(lathe([[-0.046, 0], [-0.044, 0.006], [-0.038, 0.012], [-0.030, 0.016]], q(20, 12, 6), { place: lay }));
  }
}

// ---- sides: spear, teal flash, copper pipes ----
const SPEAR = S.curve([[-1.80, 0.674], [-1.20, 0.712], [-0.50, 0.750], [0.45, 0.768], [0.78, 0.752], [0.95, 0.722], [1.12, 0.732], [1.50, 0.757], [1.95, 0.762]], 8), spearY = z => { let i = 1; while (i < SPEAR.length - 1 && SPEAR[i][0] < z) i++; const [a, b] = [SPEAR[i - 1], SPEAR[i]]; return lerp(a[1], b[1], (z - a[0]) / (b[0] - a[0])); };
function sides(q, out) {
  const n = q(120, 50, 12), bar = (z0, z1, y, w, h, k = n) => { const rows = range(k + 1, i => { const t = i / k, z = lerp(z0, z1, t), f = Math.min(1, 0.12 + 9 * t, 0.12 + 7 * (1 - t)); return [[-1, -0.35], [-0.72, 0.62], [0, 1], [0.72, 0.62], [1, -0.35]].map(([a, b]) => onSide(z, y(z) + a * w * f, b * h * f)); }); return loft(rows); };
  out.chrome.add(both(bar(-1.80, 1.95, spearY, 0.0105, 0.0085)));
  // the flash under the spear: wide on the door, pointed at the ends, cut at the front door joint
  const depth = z => 0.052 * smooth(-1.72, -0.75, z) * (1 - smooth(0.05, 0.74, z)) + 0.002, low = z => spearY(z) - 0.007 - depth(z);
  for (const [a, b] of [[-1.72, -0.672], [-0.655, 0.74]]) { const k = q(40, 18, 6), c = q(4, 2, 1); out.teal.add(both(S.sheet(range(k + 1, i => { const z = lerp(a, b, i / k); return range(c + 1, j => onSide(z, lerp(spearY(z), low(z), j / c), 0.0022)); }), { out: [1, 0, 0] }))); out.chrome.add(both(bar(a, b, low, 0.0035, 0.0045, q(60, 26, 8)))); }
  // three pipes leave the fender behind the front wheel and join one long pipe along the sill
  const X = 0.922, Y = 0.262, seg = q(14, 8, 5);
  for (let i = 0; i < 3; i++) { const z = -0.80 + 0.085 * i, y = 0.455 - 0.012 * i, s = K.side(z, y); out.copper.add(both(tube(curve([[s[0] - 0.02, y, z], [s[0] + 0.018, y - 0.008, z + 0.012], [s[0] + 0.034, y - 0.06, z + 0.045], [X + 0.012, Y + 0.05, z + 0.12], [X, Y + 0.008, z + 0.22]], q(6, 3, 2)), 0.0165, { seg }))); const o = onSide(z, y, -0.002), N = K.normal(...o), U = unit(cross([0, 0, 1], N)), W = cross(N, U), P = p => add(o, add(mul(U, p[0]), add(mul(W, p[1]), mul(N, p[2])))); out.chrome.add(both(plate(circle(0.029, q(24, 12, 6)), 0.007, { bevel: 0.003, place: P }))); }
  out.copper.add(both(tube([[X, Y, -0.66], [X, Y, -0.60], [X, Y, 0.62], [X + 0.006, Y - 0.002, 0.72], [X + 0.024, Y - 0.006, 0.80]], 0.030, { seg: q(24, 12, 6), caps: [true, false] })));
  out.dark.add(both(tube([[X + 0.026, Y - 0.006, 0.802], [X + 0.004, Y - 0.002, 0.70]], 0.0265, { seg: q(20, 10, 6), caps: [false, true] }).flip()));
  const slots = q(15, 9, 0), shield = (z0, z1) => { const r = 0.0375, a = range(q(9, 5, 3), (i, c) => lerp(-62, 62, i / (c - 1)) * S.RAD); return S.sheet([z0, z1].map(z => a.map(t => [X + r * Math.cos(t), Y + r * Math.sin(t), z])), { out: [1, 0, 0], thick: 0.002 }); };
  out.chrome.add(both(shield(-0.42, 0.56)));
  for (let i = 0; i < slots; i++) out.dark.add(both(plate(roundRect(0.012, 0.030, 0.0055, 2), 0.0012, { place: p => [X + 0.0372 + p[2], Y + p[1], lerp(-0.38, 0.52, i / (slots - 1)) + p[0]] })));
  for (const z of [-0.50, 0.10, 0.60]) out.polish.add(both(tube([[0.862, Y + 0.022, z], [X, Y + 0.036, z], [X + 0.039, Y, z], [X, Y - 0.036, z], [0.862, Y - 0.02, z]], 0.004, { seg: q(6, 4, 4), flat: [1, 2.4] })));
  // portholes on the front fender
  for (let i = 0; i < 3; i++) { const z = -0.86 + 0.066 * i, o = onSide(z, 0.640, 0), N = K.normal(...o), U = unit(cross([0, 0, 1], N)), W = cross(N, U), P = p => add(o, add(mul(U, p[1]), add(mul(W, p[2]), mul(N, p[0])))); out.chrome.add(both(lathe([[-0.002, 0.0225], [0.005, 0.021], [0.006, 0.018], [0.0015, 0.0145]], q(28, 14, 8), { place: P }))); out.dark.add(both(lathe([[0.0016, 0.0150], [0.0016, 0]], q(20, 12, 8), { place: P }))); }
}

// ---- bonnet: spear with a dart, two blisters ----
function bonnet(q, out) {
  const n = q(40, 18, 6), w = z => 0.004 + 0.011 * smooth(-0.86, -1.78, z);
  out.chrome.add(loft(range(n + 1, i => { const z = lerp(-1.86, -0.86, i / n); return [[-1, -0.003], [-0.6, 0.006], [0, 0.009], [0.6, 0.006], [1, -0.003]].map(([a, h]) => onTop(a * w(z), z, h)); })));
  const at = onTop(0, -1.72, 0.030), lay = p => [at[0] + p[2], at[1] + p[1] + 0.055 * p[0], at[2] + p[0]];
  out.chrome.add(lathe([[-0.135, 0], [-0.128, 0.004], [-0.09, 0.0105], [-0.02, 0.0145], [0.06, 0.011], [0.125, 0.006], [0.130, 0]], q(24, 12, 6), { place: lay }), tube([lay([0.02, -0.006, 0]), add(onTop(0, -1.69), [0, -0.003, 0])], 0.006, { seg: q(8, 6, 4), flat: [0.7, 2.6] }));
  for (const e of [1, -1]) out.chrome.add(loft([[0, 0.0045], [0.5, 0.0032], [1, 0.001]].map(([t, h]) => { const a = lerp(-0.045, 0.105, t), b = lerp(0.075, 0.150, t), x = e * lerp(0.010, 0.088, t), y = 0.030 * t * t; return [[a, 0], [(a + b) / 2, h], [b, 0], [(a + b) / 2, -h]].map(([s, v]) => lay([s, y + v, x])); })));
  // blisters: a mouth with a chrome ring in front, then a drop that runs out into the bonnet
  const X = 0.34, z0 = -1.50, z1 = -0.90, m = q(16, 8, 4), k = q(22, 11, 5), high = t => 0.050 * (1 - smooth(0.12, 1, t) ** 1.25) + 0.0005, wide = t => 0.088 * (1 - 0.72 * smooth(0.2, 1, t));
  const ring = (t, grow = 1, dz = 0) => range(m + 1, j => { const a = Math.PI * j / m, x = X + wide(t) * grow * Math.cos(a), z = lerp(z0, z1, t) + dz; return onTop(x, z, Math.max(-0.002, high(t) * grow * Math.sin(a) ** 0.72 - 0.002)); });
  out.teal.add(both(S.sheet(range(k + 1, i => ring(i / k)), { out: [0, 1, 0] })));
  out.chrome.add(both(tube(ring(0), 0.0065, { seg: q(10, 6, 4) })));
  const back = ring(0, 0.96, 0.030); out.dark.add(both(new Shape().add(...range(m, j => new Shape().tri(back[j], back[j + 1], onTop(X, z0 + 0.03, 0)))).facing([0, 0, -1])));
  for (let i = 0; i < q(4, 3, 1); i++) { const h = 0.009 + 0.0095 * i * 4 / q(4, 3, 1), r = 0.084 * Math.sqrt(Math.max(0.05, 1 - (h / 0.052) ** 2.4)); out.polish.add(both(tube([onTop(X - r, z0 + 0.010, h), onTop(X, z0 + 0.010, h), onTop(X + r, z0 + 0.010, h)], 0.0022, { seg: q(6, 4, 4) }))); }
}

// ---- cabin: radio on the shelf behind the seats, compass on the dashboard ----
function cabin(q, out) {
  const c = [0, 0.700, 0.780], P = p => [c[0] + p[0], c[1] + p[1], c[2] - p[2]], face = 0.062, seg = q(24, 12, 6), knob = (x, y, r, d) => lathe([[0, r], [d * 0.7, r * 0.94], [d, r * 0.75], [d, 0]], seg, { place: p => P([x + p[1], y + p[2], face + p[0]]) });
  out.room.push(['RADIO_CASE', 'teal', box(0.40, 0.170, 0.120, { bevel: 0.018, steps: q(4, 2, 1), place: P })]);
  const brass = new Shape(), cream = new Shape(), glow = new Shape(), dark = new Shape();
  dark.add(plate(roundRect(0.150, 0.110, 0.012, q(4, 2, 1)), 0.0015, { place: p => P([p[0] - 0.105, p[1] + 0.005, p[2] + face - 0.002]) }));
  for (let i = 0; i < q(9, 5, 2); i++) brass.add(box(0.148, 0.0045, 0.005, { place: p => P([p[0] - 0.105, p[1] - 0.042 + i * 0.094 / (q(9, 5, 2) - 1), p[2] + face]) }));
  const ringAt = (x, y) => p => P([x + p[1], y + p[2], face + p[0]]); brass.add(lathe([[-0.004, 0.049], [0.004, 0.047], [0.004, 0.042], [0, 0.041]], seg, { place: ringAt(0.100, 0.018) })); glow.add(lathe([[0.0005, 0.042], [0.0005, 0]], seg, { place: ringAt(0.100, 0.018) }));
  brass.add(box(0.003, 0.036, 0.002, { place: p => { const r = turn('z', -35)([p[0], p[1] + 0.016, p[2]]); return P([0.100 + r[0], 0.018 + r[1], r[2] + face + 0.003]); } }));
  for (const x of [0.030, 0.100, 0.170]) cream.add(knob(x, -0.056, 0.013, 0.018)); 
  // compass
  const D = [0, 0.800, -0.560], up = p => [D[0] + p[1], D[1] + p[0], D[2] + p[2]]; out.room.push(['COMPASS_FOOT', 'chrome', lathe([[-0.004, 0.034], [0.004, 0.034], [0.012, 0.028], [0.016, 0.0265]], seg, { place: up })], ['COMPASS_BALL', 'cream', lathe([[0.014, 0.0265], [0.026, 0.0255], [0.036, 0.0195], [0.042, 0.010], [0.044, 0]], seg, { place: up })]);
  out.room.push(['RADIO_BRASS', 'brass', brass], ['RADIO_KNOBS', 'cream', cream], ['RADIO_CLOTH', 'dark', dark], ['RADIO_DIAL', 'glow', glow]);
}

function build({ detail = 'near' } = {}) {
  const level = ['near', 'mid', 'far'].indexOf(detail), q = (...v) => v[Math.max(0, level)], names = [...Object.keys(LOOKS), 'glow', 'red', 'amber'], sets = { JET_DECK: (q, out) => { nacelle(q, out); oil(q, out); }, JET_FINS: fins, JET_VISOR: visor, JET_SIDES: sides, JET_BONNET: bonnet }, parts = [];
  const finish = (name, look, shape, more = {}) => {
    if (look === 'glow') return S.part(name, 'lamp_amber', shape, { uv: spot('glow'), lamp: 'glow', ...more });
    if (look === 'red') return S.part(name, 'lamp_red', shape, { uv: spot('red'), lamp: 'brake', ...more });
    if (look === 'amber') return S.part(name, 'lamp_amber', shape, { uv: spot('amber'), lamp: 'side', ...more });
    return S.part(name, LOOKS[look][0], shape, { uv: spot(LOOKS[look][1]), ...more });
  };
  for (const [set, make] of Object.entries(sets)) { const out = Object.fromEntries(names.map(n => [n, new Shape()])); make(q, out); for (const n of names) if (out[n].t.length) parts.push(finish(`${set}_${n.toUpperCase()}`, n, out[n])); }
  const inside = { room: [] }; cabin(q, inside); for (const [name, look, shape] of inside.room) parts.push(finish(name, look, shape, { slot: 'INTERIOR' }));
  return parts;
}
module.exports = { build };
