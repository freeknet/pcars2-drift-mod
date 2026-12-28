// Places on the body's skin, for the pieces that lie on it. Every function returns { p, n }: the point and the outward direction there.
// The skin is the smooth function of shape/surface.js, so a piece fits again by itself when that shape is changed.
'use strict';
const F = require('../shape/surface.js');
const at = p => p && { p, n: F.normal(...p) };
const top = (x, z) => at(F.top(x, z)), rear = (x, y) => at(F.rear(x, y)), front = (x, y) => at(F.front(x, y)), side = (z, y, left = 1) => at(F.side(z, y, left));
// Round the tail and round the nose: `deg` is the angle seen from above from a point inside the car, 0 is straight back (or straight ahead), + is the car's left.
const round = (zc, dir) => (deg, y) => { const a = deg * Math.PI / 180, d = [Math.sin(a), 0, dir * Math.cos(a)]; return at(F.hit([d[0] * 1.7, y, zc + d[2] * 1.7], [-d[0], 0, -d[2]], 1.7)); };
const tail = round(1.40, 1), nose = round(-1.40, -1);
// The angle at which the tail (or nose) reaches a given distance from the middle.
const angle = (f, x, y) => { let lo = 0, hi = 89; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2, h = f(m, y); if (h && h.p[0] < Math.abs(x)) lo = m; else hi = m; } return Math.sign(x) * (lo + hi) / 2; };
// Straight in from the side at any height, the glass too; straight in from the front.
const hitSide = (z, y) => at(F.hit([1.6, y, z], [-1, 0, 0], 1.6)), hitFront = (x, y) => at(F.hit([x, y, -2.6], [0, 0, 1], 1.4));
const lift = ({ p, n }, d) => [p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d]; // the point moved outwards by d
module.exports = { hitSide, hitFront, top, rear, front, side, tail, nose, angle, lift, field: F.field, normal: F.normal };
// A thin piece lying on the skin: `rows` of places [{ p, n }], lifted by d, with an edge that goes down into the skin on all four sides.
const S = require('./shapes.js');
function laid(rows, d = 0.003, { sink = 0.004, edge = true, bulge } = {}) {
  const m = rows.length, n = rows[0].length, up = rows.map((r, i) => r.map((h, j) => lift(h, d + (bulge ? bulge(i / (m - 1), j / (n - 1)) : 0)))), s = S.loft(up, { closed: false }).facing(rows[m >> 1][n >> 1].n); if (!edge) return s;
  const ring = g => [...g[0], ...g.slice(1, -1).map(r => r[n - 1]), ...g[m - 1].slice().reverse(), ...g.slice(1, -1).map(r => r[0]).reverse()], A = ring(up), B = ring(rows.map(r => r.map(h => lift(h, -sink)))), side = new S.Shape(), mid = rows[m >> 1][n >> 1].p;
  for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length; side.quad(A[i], A[j], B[j], B[i]); } return s.add(side.facing(p => S.sub(p, mid)));
}
// Axes standing on a place of the skin: u to the side, v up along the skin, w outwards. For small things with their own shape.
const stand = (h, d = 0, up = [0, 1, 0]) => { const V = S.unit(S.sub(up, S.mul(h.n, S.dot(up, h.n)))); return S.frame(lift(h, d), S.unit(S.cross(V, h.n)), V, h.n); };
Object.assign(module.exports, { laid, stand });
