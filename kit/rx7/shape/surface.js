// The skin of the RX-7 as one smooth function: field(x, y, z) is about the distance to the skin in metres, below zero inside the car.
// It is built from the curves of the line drawing (drawing.js):
//   ring   the car's outline from above, run round the car at every height (bumpers, fenders, doors). `inset` says how far it stands in.
//   lid    height of bonnet, belt line and tail deck
//   cabin  windscreen, roof and rear glass, with sides that lean in
// and joined with soft edges. Other modules ask side(), top(), front() and rear() for the point on the skin behind a point of a flat view.
'use strict';
const M = require('./maths.js'), D = require('./drawing.js'), K = require('./kit.js'), { curve, fit, table, bake, smax, smin, step, mix, unit } = M;

// ---- outline from above ----
const outline = drawn => { // smooth closed curve through the points, by length from the middle of the nose
  const half = drawn.map(([px, w]) => [w / D.S, D.rawZ(px)]), all = [...half.slice(1).reverse().map(([x, z]) => [-x, z]), ...half];
  let l = 0; const t = all.map((p, i) => l += i ? Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) : 0), zero = t[half.length - 1], s = t.map(v => v - zero);
  const knots = []; { const END = s[s.length - 1], half = [0, 0.18, 0.36, 0.5, 0.62, 0.74, 0.86, 1.0, 1.2, 1.45, 1.75, 2.1, 2.5, 2.9, 3.25, 3.55, 3.8, 4.0, 4.18, 4.34, 4.48, 4.62, 4.78, 4.96, END]; for (let i = half.length - 1; i > 0; i--) knots.push(-half[i]); knots.push(...half); }
  const X = fit(all.map((p, i) => [s[i], p[0]]), knots), Z = fit(all.map((p, i) => [s[i], p[1]]), knots), N = 1500, END = s[s.length - 1], pts = []; for (let i = -40; i <= N + 40; i++) { const q = i / N * END; pts.push([Math.abs(q) <= END ? X(q) : 0, Math.abs(q) <= END ? Z(q) : 0, q]); }
  for (let k = 1; k <= 40; k++) { const e = pts[40 + N - k], a = pts[40 + k]; pts[40 + N + k] = [-e[0], e[1], END + k / N * END]; pts[40 - k] = [-a[0], a[1], -k / N * END]; }
  return { pts, END };
};
const plan = outline(D.PLAN), planTail = outline(D.PLAN_TAIL); // the second one is the tail panel with the lamps, above the shelf
function near(x, z, plan) { // closest place on the outline: [distance, outside is above zero; length along it]
  const P = plan.pts; let best = 1e9, b = 1; for (let i = 1; i < P.length - 1; i += 4) { const d = (P[i][0] - x) ** 2 + (P[i][1] - z) ** 2; if (d < best) { best = d; b = i; } }
  best = 1e9; const c = b; for (let i = Math.max(1, c - 5); i < Math.min(P.length - 1, c + 6); i++) { const d = (P[i][0] - x) ** 2 + (P[i][1] - z) ** 2; if (d < best) { best = d; b = i; } }
  const A = P[b - 1], C = P[b + 1], tx = C[0] - A[0], tz = C[1] - A[1], l = Math.hypot(tx, tz), u = ((x - P[b][0]) * tx + (z - P[b][1]) * tz) / l;
  // sideways distance to the local parabola, so that the result has no steps
  const bend = ((A[0] - 2 * P[b][0] + C[0]) * tz - (A[1] - 2 * P[b][1] + C[1]) * tx) / l / (l / 2) ** 2, side = ((x - P[b][0]) * tz - (z - P[b][1]) * tx) / l;
  const w = u / (1 - bend * side); return [side - bend * w * w / 2, P[b][2] + w * (plan.END / 1500) / (l / 2)];
}
const spread = plan => { const X = [-0.12, 1.16, 86], Z = [-2.36, 2.44, 321], memo = new Map(), get = (x, z) => { const k = x.toFixed(4) + z.toFixed(4); if (!memo.has(k)) memo.set(k, near(x, z, plan)); return memo.get(k); }; return { d: bake((x, z) => get(x, z)[0], ...X, ...Z), s: bake((x, z) => get(x, z)[1], ...X, ...Z) }; };
const place = spread(plan), placeTail = spread(planTail), upper = curve([[0.40, -0.24], [0.43, -0.10], [0.455, 0.015], [0.49, 0.28], [0.52, 0.66], [0.55, 0.95], [0.58, 1.10], [0.62, 1.22]]), shelf = y => y < 0.41 ? 0 : y > 0.61 ? 1 : 1 - K.ramp(1 - K.ramp(upper(y), 0.05), 0.06); // it leaves 0 and reaches 1 without a kink: a kink is a hard line in the reflection
const along = px => { let b = 0, best = 1e9; const z = D.rawZ(px); for (let i = 40; i < plan.pts.length - 40; i++) { const d = Math.abs(plan.pts[i][1] - z); if (d < best) { best = d; b = i; } } return plan.pts[b][2]; }; // length along the outline at a place of the side view

// ---- how far the body stands inside that outline, by height ----
const LEVELS = [0, 0.1, 0.2, 0.3, 0.38, 0.45, 0.5, 0.55, 0.62, 0.69, 0.76, 0.84];
const STATIONS = [ // [length along the outline or picture place, insets at LEVELS]
  [0, [0.05, 0.03, 0.016, 0.005, 0.0, 0.018, 0.042, 0.075, 0.13, 0.19, 0.25, 0.32]],
  [0.4, [0.05, 0.03, 0.015, 0.004, 0.0, 0.016, 0.04, 0.072, 0.125, 0.185, 0.245, 0.315]],
  [0.72, [0.05, 0.03, 0.013, 0.003, 0.0, 0.014, 0.036, 0.066, 0.12, 0.18, 0.24, 0.31]],
  ['118', [0.05, 0.03, 0.012, 0.002, 0, 0.011, 0.031, 0.06, 0.112, 0.17, 0.23, 0.30]],
  ['140', [0.05, 0.032, 0.014, 0.003, 0, 0.004, 0.016, 0.036, 0.078, 0.13, 0.19, 0.26]],
  ['165', [0.05, 0.034, 0.018, 0.006, 0, 0, 0.004, 0.012, 0.035, 0.075, 0.13, 0.20]],
  ['195', [0.05, 0.036, 0.022, 0.01, 0.003, 0, 0, 0.002, 0.014, 0.046, 0.10, 0.17]],
  ['250', [0.075, 0.056, 0.036, 0.018, 0.006, 0.001, 0, 0.002, 0.013, 0.044, 0.095, 0.165]],
  ['330', [0.078, 0.06, 0.041, 0.021, 0.008, 0.001, 0, 0.002, 0.013, 0.04, 0.09, 0.16]],
  ['420', [0.075, 0.058, 0.04, 0.021, 0.008, 0.001, 0, 0.001, 0.009, 0.032, 0.076, 0.15]],
  ['490', [0.06, 0.047, 0.033, 0.019, 0.009, 0.003, 0, 0, 0.004, 0.021, 0.058, 0.13]],
  ['546', [0.045, 0.036, 0.027, 0.018, 0.01, 0.004, 0.001, 0, 0.004, 0.02, 0.054, 0.12]],
  ['600', [0.03, 0.022, 0.015, 0.008, 0.002, 0, 0, 0.003, 0.013, 0.034, 0.07, 0.135]],
  ['640', [0.03, 0.02, 0.012, 0.005, 0, 0, 0.002, 0.008, 0.02, 0.04, 0.075, 0.13]],
  ['662', [0.03, 0.02, 0.012, 0.005, 0, 0, 0, 0.004, 0.011, 0.024, 0.05, 0.10]],
  ['676', [0.026, 0.018, 0.012, 0.005, 0, 0, 0, 0.004, 0.009, 0.014, 0.024, 0.06]],
  [-0.62, [0.028, 0.02, 0.013, 0.005, 0.001, 0, 0, 0.005, 0.009, 0.011, 0.012, 0.03]],
  [-0.3, [0.04, 0.03, 0.019, 0.008, 0.002, 0, 0, 0.006, 0.01, 0.012, 0.01, 0.02]],
  [-0.0, [0.045, 0.033, 0.021, 0.009, 0.002, 0, 0, 0.006, 0.01, 0.012, 0.01, 0.02]],
];
const inset = (() => {
  const st = STATIONS.map(([a, r], i) => [typeof a === 'string' ? along(+a) : i > 5 ? plan.END + a : a, r]), rows = [[-st[2][0], st[2][1]], [-st[1][0], st[1][1]], ...st, [2 * plan.END - st[st.length - 2][0], st[st.length - 2][1]], [2 * plan.END - st[st.length - 3][0], st[st.length - 3][1]]];
  const t = table(rows.map(r => r[0]), LEVELS, rows.map(r => r[1])); return bake(t, -0.3, plan.END + 0.3, 280, -0.05, 1.0, 71);
})();
// The corners of the photographed car are rounder than those of the drawing: outlines of our car laid over five photos stood out 4 to 5 cm there.
const hump = (a, m, b, v) => step(a, m, v) * (1 - step(m, b, v));
const corner = (s, y) => s < 2 ? 0.044 * hump(0.36, 0.77, 1.25, s) * (1 - 0.6 * step(0.52, 0.72, y)) : 0.047 * hump(plan.END - 1.2, plan.END - 0.75, plan.END - 0.32, s) * (1 - 0.68 * step(0.50, 0.60, y) + 0.22 * step(0.46, 0.27, y));
const ring = (x, y, z, more = 0) => { const s = place.s(x, z), e = 0.004, a = inset(s, y) - more + corner(s, y), slope = (inset(s, y + e) - inset(s, y - e)) / (2 * e); const w = shelf(y); return ((w < 1 ? place.d(x, z) * (1 - w) : 0) + (w > 0 ? placeTail.d(x, z) * w : 0) + a) / Math.sqrt(1 + slope * slope); };

// ---- bonnet, belt line, tail deck ----
const ACROSS = [0, 0.2, 0.42, 0.52, 0.62, 0.7, 0.78, 0.86, 0.95];
const LID = [ // [z, height in the middle, difference from it at ACROSS]
  [-2.15, 0.25, [0, 0, 0, 0, -0.004, -0.015, -0.04, -0.09, -0.16]],
  [-2.05, 0.355, [0, 0, 0, 0, -0.004, -0.015, -0.04, -0.09, -0.16]],
  [-1.96, 0.436, [0, 0, 0.001, 0.001, -0.002, -0.014, -0.042, -0.092, -0.16]],
  [-1.84, 0.523, [0, 0, 0.002, 0.003, 0, -0.012, -0.043, -0.093, -0.16]],
  [-1.7, 0.594, [0, 0, 0, 0.001, 0.003, -0.004, -0.032, -0.08, -0.15]],
  [-1.5, 0.654, [0, -0.001, -0.006, -0.006, 0.002, 0.003, -0.018, -0.062, -0.13]],
  [-1.3, 0.697, [0, -0.002, -0.011, -0.012, 0.003, 0.010, -0.004, -0.043, -0.11]],
  [-1.1, 0.714, [0, -0.002, -0.014, -0.019, -0.003, 0.009, -0.002, -0.04, -0.105]],
  [-0.9, 0.729, [0, -0.002, -0.013, -0.023, -0.014, -0.004, -0.012, -0.045, -0.1]],
  [-0.72, 0.747, [0, -0.002, -0.011, -0.021, -0.021, -0.014, -0.022, -0.05, -0.1]],
  [-0.33, 0.762, [0, 0, 0, -0.001, -0.003, -0.008, -0.026, -0.065, -0.12]],
  [0.05, 0.772, [0, 0, 0, 0, -0.002, -0.008, -0.03, -0.07, -0.125]],
  [0.45, 0.79, [0, 0, 0, 0, -0.002, -0.007, -0.03, -0.07, -0.125]],
  [0.85, 0.806, [0, 0, 0, 0, -0.001, -0.004, -0.022, -0.06, -0.115]],
  [1.2, 0.815, [0, 0, 0, -0.001, -0.002, -0.005, -0.02, -0.055, -0.11]],
  [1.5, 0.823, [0, 0, -0.001, -0.003, -0.011, -0.025, -0.05, -0.092, -0.15]],
  [1.72, 0.824, [0, -0.001, -0.009, -0.02, -0.038, -0.06, -0.092, -0.14, -0.2]],
  [1.95, 0.806, [0, -0.004, -0.022, -0.036, -0.058, -0.082, -0.12, -0.17, -0.23]],
  [2.2, 0.77, [0, -0.005, -0.03, -0.047, -0.07, -0.096, -0.135, -0.19, -0.25]],
];
const lid = (() => { const xs = [...ACROSS.slice(1, 4).reverse().map(x => -x), ...ACROSS], t = table(LID.map(r => r[0]), xs, LID.map(([, h, d]) => [...d.slice(1, 4).reverse(), ...d].map(v => h + v))); return bake(t, -2.3, 2.4, 189, -0.1, 1.1, 49); })();
const up = (h, a, b, y) => { const e = 0.004, p = (h(a + e, b) - h(a - e, b)) / (2 * e), q = (h(a, b + e) - h(a, b - e)) / (2 * e); return (y - h(a, b)) / Math.sqrt(1 + p * p + q * q); };

// ---- cabin ----
const ridge = fit([[-1.1, 0.51], [-0.95, 0.6], [-0.8, 0.688], ...D.side(D.CABIN), [1.83, 0.778], [1.94, 0.70], [2.08, 0.56], [2.25, 0.4]], [-1.1, -0.8, -0.6, -0.4, -0.22, -0.1, 0, 0.1, 0.24, 0.42, 0.62, 0.82, 1.0, 1.2, 1.45, 1.7, 1.86, 2.04, 2.25]); // height in the middle
const sweepFront = curve([[-0.14, 0.012], [0, 0], [0.14, 0.012], [0.31, 0.042], [0.445, 0.084], [0.547, 0.128], [0.614, 0.166], [0.668, 0.21], [0.72, 0.265], [0.8, 0.37], [0.9, 0.52]]), sweepTop = curve([[-0.14, 0.002], [0, 0], [0.14, 0.002], [0.27, 0.012], [0.41, 0.037], [0.5, 0.064], [0.56, 0.085], [0.65, 0.12], [0.8, 0.18], [0.9, 0.22]]); // the windscreen bends back towards its sides: at its foot, at its top
const sweepBack = curve([[-0.14, 0.012], [0, 0], [0.14, 0.012], [0.277, 0.047], [0.378, 0.1], [0.43, 0.138], [0.479, 0.184], [0.526, 0.243], [0.567, 0.312], [0.61, 0.41], [0.66, 0.55], [0.72, 0.74], [0.9, 1.3]]);   // the rear glass bends forward towards its sides
const crown = curve([[-0.28, 0.008], [-0.14, 0.0045], [0, 0], [0.14, 0.0045], [0.28, 0.008], [0.4, 0.002], [0.5, -0.014], [0.6, -0.042], [0.75, -0.11], [0.9, -0.2]]); // two shallow humps in the roof
const roof = bake((z, x) => {
  const f = 1 - step(-0.45, 0.35, z), b = step(0.35, 1.0, z), t = step(-0.72, 0.05, z), over = step(-0.05, 0.25, z) * (1 - step(0.75, 1.15, z));
  return ridge(z - f * mix(sweepFront(x), sweepTop(x), t) + b * sweepBack(x)) + over * crown(x) + (1 - over) * Math.min(0, 0);
}, -2.3, 2.4, 236, -0.1, 0.95, 85);
const leanIn = curve([[0.6, 0.79], [0.7, 0.763], [0.76, 0.741], [0.81, 0.72], [0.871, 0.694], [0.925, 0.668], [0.98, 0.64], [1.033, 0.607], [1.0866, 0.57], [1.14, 0.528], [1.2, 0.475], [1.3, 0.38]]); // half width of the cabin by height, at its widest place
const flank = bake((z, y) => leanIn(y) - 0.026 * (1 - step(0.45, 0.85, z)) * M.clamp((y - 0.75) / 0.33, 0, 1.6), -1.2, 2.3, 60, 0.55, 1.3, 40);
const cabin = (x, y, z) => { const e = 0.004, k = (flank(z, y + e) - flank(z, y - e)) / (2 * e); return smax(up(roof, z, x, y), (x - flank(z, y)) / Math.sqrt(1 + k * k), 0.09); };

const soft = z => mix(mix(0.03, 0.012, step(-0.55, -0.3, z)), 0.15, step(0.5, 1.15, z)) - 0.06 * step(1.4, 1.7, z); // how softly the cabin grows out of the body: sharp at the windscreen and doors, flowing at the rear fender
const edge = z => 0.12 - 0.07 * step(1.6, 2.0, z) + 0.02 * step(-1.7, -2.0, z);
const back = M.curve(Array.from({ length: 97 }, (_, i) => { const z = -2.4 + i * 0.05; return [z, D.unmapZ(z)]; }));
let flares = null; // set at the end of this file
// `open` false: the fender without its open rear end, for the piece of body behind the slot.
function body(x, y, z, open, more = 0) {
  if (y < 0.6) more += K.out(x, y, z, open); z = back(z); y = D.unmapY(y, z); // from the car to the drawing, where all the curves above live
  const r = ring(x, y, z, more), low = smax(r, up(lid, z, x, y), edge(z)), cab = cabin(x, y, z), below = r + 0.2 - 0.6 * step(0.56, 0.74, y); // under the belt line the cabin must not reach through the skin
  return smin(low, Math.max(cab, below), soft(z));
}
function field(x, y, z, open = true) {
  x = Math.abs(x); let wide = 0; if (x > 0.5 && flares) wide = z < -0.5 ? flares[0](x, y, z) : z > 0.5 ? flares[1](x, y, z) : 0;
  if (z < 1.5 || y > 0.54) return body(x - wide, y, z, open);
  // The apron behind the rear wheel: the side moved out and cut off flat behind. The round end of the bumper stands out of that flat face.
  const round = bumper(x, y, z, open); if (x < 0.5) return round;
  const fin = Math.max(smax(body(x - wide - K.APRON.side(y, z), y, z, open), K.APRON.rear(y, z), K.APRON.edge(y)), 0.59 - x);
  return smin(fin, round, K.APRON.valley(y, z)); // higher up and further forward both are the same skin, and a soft join would swell it
}
const bumper = (x, y, z, open = true) => body(x, y, z, open, K.belly(x, y, z)) + 0.05 * step(2.008, 1.93, z) * step(0.55, 0.65, x) * step(0.40, 0.30, y); // the rear bumper alone, with its round end
const closed = (x, y, z) => field(x, y, z, false);
function normal(x, y, z, e = 0.0015, f = field) { return unit([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]); }
// First point of the skin on a line from outside: start o, direction d (length 1), or null.
function hit(o, d, max = 3, f = field) {
  const at = t => f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); let t = 0, a = at(0); if (a < 0) return null;
  while (t < max) {
    const h = Math.max(0.004, a * 0.6), b = at(t + h);
    if (b <= 0) { let lo = t, hi = t + h, u = a, v = b; for (let i = 0; i < 40 && hi - lo > 1e-7; i++) { let m = i % 3 === 2 ? (lo + hi) / 2 : lo + (hi - lo) * u / (u - v); const w = at(m); if (Math.abs(w) < 1e-8) { lo = hi = m; break; } if (w > 0) { lo = m; u = w; } else { hi = m; v = w; } } t = (lo + hi) / 2; return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]; }
    t += h; a = b;
  }
  return null;
}
const side = (z, y, left = 1) => hit([1.15 * left, y, z], [-left, 0, 0], 1.2), top = (x, z) => hit([x, 1.4, z], [0, -1, 0], 1.4), skin = (x, y) => hit([x, y, -2.4], [0, 0, 1], 3), rear = (x, y) => hit([x, y, 2.5], [0, 0, -1], 3);
{ const stock = (z, y) => (side(z, y) || [0.85])[0] - (z < -1.5 && y < 0.2 ? K.lip(y, z) : 0); flares = [K.swell('front', stock), K.swell('rear', stock)]; }
// Straight in from the front. Inside the outer scoop of the bumper that is the black grille at its end.
const front = (x, y) => x > 0.498 && x < 0.700 && y > 0.147 && y < 0.314 + 0.024 * (x - 0.498) / 0.202 ? [x, y, -1.824 + 0.024 * (x - 0.498) / 0.202] : skin(x, y);
module.exports = { field, closed, bumper, normal, normalOf: p => normal(...p), hit, side, top, front, skin, rear, plan, planTail, place, inset, lid, roof, flank, ring, cabin, along, LEVELS };
