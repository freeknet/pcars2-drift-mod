// The skin of the DMC-12 as one function: field(x, y, z) is about the distance to the skin in metres, below zero inside the car.
// The car is a wedge of nearly flat faces, so the skin is the overlap of a few of them, joined with small soft edges:
//   side    three faces one over the other, half width by height: half(y, z)
//   roofs   bonnet, windscreen, roof with louvre slope: height by place: lid(x, z)
//   nose, tail   how far the ends reach: noseAt(x, y), tailAt(x, y). They carry the ledges over the bumper bands
// and the wheel arches swell out of the side. All numbers are in data.js.
// Ask it for places:   side(z, y)  top(x, z)  front(x, y)  rear(x, y)  give the point of the skin [x, y, z] straight behind a flat view, or null
//                      normal(x, y, z)   section(z)  the outline of a cut across the car, half of it, from the sill over the roof to the middle
'use strict';
const M = require('./maths.js'), D = require('./data.js'), A = require('./arches.js'), { curve, bake, smax, smin, step, mix, clamp, unit } = M;

// A line through points without the swings a spline makes at corners: straight pieces, corners rounded over `r`.
function bent(points, r) {
  const f = v => { let i = 1; while (i < points.length - 1 && v > points[i][0]) i++; const [a, b] = [points[i - 1], points[i]]; return a[1] + (v - a[0]) * (b[1] - a[1]) / (b[0] - a[0]); };
  const W = [0.0625, 0.25, 0.375, 0.25, 0.0625]; return v => { let s = 0; for (let i = -2; i <= 2; i++) s += W[i + 2] * (f(v + i * r / 2) * 0.5 + 0.25 * (f(v + (i + 0.5) * r / 2) + f(v + (i - 0.5) * r / 2))); return s; };
}
// ---- side ----
const upper = curve(D.UPPER), middle = curve(D.MIDDLE), sill = curve(D.SILL), strip = curve(D.STRIP), belt = curve(D.BELT), roofEdge = curve(D.ROOF);
const ramp = (t, k) => t < -k ? 0 : t > k ? t : (t + k) ** 2 / (4 * k), barrel = (y, y0, y1, h) => { const t = (y - y0) / (y1 - y0); return t > 0 && t < 1 ? 4 * h * t * (1 - t) : 0; };
const half = bake((z, y) => { // half width of the plain side, without arches: three straight faces, their two corners rounded over 14 and 25 mm
  const Y = D.STRIP_Y(z), s = strip(z), b = belt(z), m0 = (s - sill(z)) / (Y - D.SILL_Y), m1 = (b - s) / (D.BELT_Y - Y), m2 = (roofEdge(z) - b) / (D.ROOF_Y - D.BELT_Y);
  const v = s + m0 * (y - Y) + (m1 - m0) * ramp(y - Y, 0.014) + (m2 - m1) * ramp(y - D.BELT_Y, 0.025);
  // The faces bulge by a few millimetres, as pressed sheet does. Windows and pillars above the belt are part of a cylinder and stand out much more (solved from two photos). Under the steel the black sill rolls in.
  return v + barrel(y, D.SILL_Y, Y, 0.003) + barrel(y, Y, D.BELT_Y, middle(z)) + barrel(y, 0.80, 1.10, upper(z)) - 0.030 * step(0.315, 0.12, y) * step(-1.75, -1.5, z) * step(1.75, 1.5, z);
}, -2.4, 2.4, 385, 0, 1.25, 251);

// ---- bonnet, windscreen, roof, louvre slope ----
const bonnet = curve(D.BONNET), screen = curve(D.SCREEN), over = curve(D.TOP), bow = curve(D.BOW_SCREEN), cRoof = curve(D.CROWN.roof), cTail = curve(D.CROWN.tail);
const hood = (x, z) => bonnet(z) - x * x * (0.034 + 0.020 * step(-1.95, -0.70, z)) * (1 + 0.25 * x * x), glass = (x, z) => screen(clamp(z - bow(x), -1.0, 0.03)) - 0.010 * (x / 0.55) ** 2 * step(-0.5, 0, z) + Math.max(0, z - bow(x) - 0.03) * 0.34;
const cover = (x, z) => over(z) - mix(cRoof(x), cTail(x), step(0.75, 1.55, z));
const lid = bake((z, x) => { const a = Math.abs(x); return smax(hood(a, z), z < -1.1 ? -9 : smin(glass(a, z), cover(a, z), 0.030), z < -1.1 ? 1e-6 : 0.012); }, -2.4, 2.4, 481, -0.1, 1.1, 81);

// ---- nose and tail ----
const noseLine = bent(D.NOSE, 0.007), tailLine = bent(D.TAIL, 0.009), bowNose = curve(D.BOW_NOSE), bowTail = curve(D.BOW_TAIL);
const noseAt = (x, y) => noseLine(y) + bowNose(Math.abs(x)), tailAt = (x, y) => tailLine(y) - bowTail(Math.abs(x));

const floor = curve(D.FLOOR);
const slope = (f, a, b) => { const e = 0.003, p = (f(a + e, b) - f(a - e, b)) / (2 * e), q = (f(a, b + e) - f(a, b - e)) / (2 * e); return Math.sqrt(1 + p * p + q * q); };
const EDGE = z => 0.020 + 0.012 * step(-0.9, -1.4, z); // how soft the edge between top and side is: the front fenders are rounder than the roof
function field(x, y, z) {
  x = Math.abs(x);
  const s = (x - half(z, y) - A.swell(x, y, z)) / Math.min(2.0, slope(half, z, y)), t = (y - lid(z, x)) / slope(lid, z, x);
  let f = smax(s, t, EDGE(z));
  // Nose and tail have ledges, where the skin runs nearly along z. The corner is rounded in true metres first, then the value is made smaller there, so that rays do not jump over a ledge.
  const end = (at, d, k) => { const g = smax(f, d / Math.sqrt(1 + ((at(x + 0.003, y) - at(x - 0.003, y)) / 0.006) ** 2), k), q = clamp((d - f) / 0.02 + 0.5, 0, 1); f = g / mix(1, Math.min(4, slope(at, x, y)), q * q * (3 - 2 * q)); };
  if (z < -1.3) end(noseAt, noseAt(x, y) - z, 0.030); // the corners of the bumper are round
  if (z > 1.5) end(tailAt, z - tailAt(x, y), 0.018);
  return smax(f, floor(z) - y, 0.010);
}
const plain = (x, y, z) => { const k = A.off(() => field(x, y, z)); return k; }; // the skin without the swelling of the arches
function normal(x, y, z, e = 0.0015, f = field) { return unit([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]); }
// First point of the skin on a line from outside: start o, direction d (length 1), or null.
function hit(o, d, max = 3, f = field) {
  const at = t => f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); let t = 0, a = at(0); if (a < 0) return null;
  while (t < max) {
    const h = Math.max(0.003, a * 0.5), b = at(t + h);
    if (b <= 0) { let lo = t, hi = t + h, u = a, v = b; for (let i = 0; i < 40 && hi - lo > 1e-7; i++) { const m = i % 3 === 2 ? (lo + hi) / 2 : lo + (hi - lo) * u / (u - v), w = at(m); if (Math.abs(w) < 1e-8) { lo = hi = m; break; } if (w > 0) { lo = m; u = w; } else { hi = m; v = w; } } t = (lo + hi) / 2; return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]; }
    t += h; a = b;
  }
  return null;
}
const side = (z, y, left = 1) => hit([1.15 * left, y, z], [-left, 0, 0], 1.15), top = (x, z) => hit([x, 1.4, z], [0, -1, 0], 1.4), front = (x, y) => hit([x, y, -2.4], [0, 0, 1], 3), rear = (x, y) => hit([x, y, 2.4], [0, 0, -1], 3);
// Half of a cut across the car at z: [[x, y], ...] from the lower edge of the side up and over to the middle.
const section = (z, n = 48, low = 0.24) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI / 2 * i / n, cy = 0.45, p = i === 0 ? side(z, low) : hit([1.3 * Math.cos(a), cy + 1.3 * Math.sin(a), z], [-Math.cos(a), -Math.sin(a), 0], 1.3); return p && [p[0], p[1]]; }).filter(Boolean);
module.exports = { field, plain, normal, hit, side, top, front, rear, section, half, lid, noseAt, tailAt, floor, hood, glass, cover, DATA: D };
