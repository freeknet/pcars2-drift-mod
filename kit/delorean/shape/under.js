// What lies behind the skin of the DeLorean: wheel arch liners, floor, dark walls, small tubs behind openings. Black and simple, it only has to
// stop the eye. Pieces for the left half; body.js mirrors them.
'use strict';
const S = require('./surface.js'), A = require('./arches.js'), stance = require('../stance.json'), { M, foot } = require('./more.js'), { Part, fill, evenly } = require('./mesh.js'), { sub, add, unit, cross, mix, curve, clamp } = require('./maths.js'), { spot } = require('../textures/sheet.js');
const dark = (name, colour = 'dark', material = 'plastic', more = {}) => new Part(name, material, { uvOf: spot(colour), ...more }), RAD = Math.PI / 180;

const dense = (line, h) => line.flatMap((p, i) => { const q = line[(i + 1) % line.length], m = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / h)); return Array.from({ length: m }, (_, k) => [mix(p[0], q[0], k / m), mix(p[1], q[1], k / m)]); });
// Flat piece: `line` [[a, b], ...] closed, at(a, b) gives the point, n the way it looks.
function flat(P, line, at, n, h = 0.2, holes = []) { const net = fill([dense(line, h * 0.6), ...holes.map(l => dense(l, h * 0.6).reverse())], h), id = net.points.map(([a, b]) => P.add(at(a, b), n)); for (const [a, b, c] of net.triangles) P.facing(id[a], id[b], id[c]); return P; }
// Wall between two lines with the same number of points; it looks towards `to` (a point, or a direction for each point if it is a function).
function wall(P, a, b, to, closed = false) {
  const n = a.length, row = (l, m) => l.map((p, i) => { const t = unit(sub(l[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], l[closed ? (i + n - 1) % n : Math.max(0, i - 1)])), d = sub(m[i], p), w = unit(cross(t, d)), s = typeof to === 'function' ? to(p) : sub(to, p); return P.add(p, w[0] * s[0] + w[1] * s[1] + w[2] * s[2] < 0 ? w.map(v => -v) : w); });
  P.strip(row(a, b), row(b, a), closed); return P;
}

// ---- wheel arches. The liner starts behind the turned-in edge of the steel and leaves the wheel room: 5 cm up, and 51 degrees of lock in front ----
const INNER = { front: 0.455, rear: 0.620 }, ROOM = { front: curve([[-130, 0.385], [-100, 0.352], [-60, 0.362], [0, 0.382], [60, 0.362], [100, 0.352], [130, 0.385]]), rear: curve([[-130, 0.400], [-100, 0.372], [-60, 0.388], [0, 0.402], [60, 0.392], [100, 0.392], [130, 0.430]]) };
const FLOOR = z => foot(z) + 0.009; // the floor follows the lower edge of sills and spoiler and stays a little above it, so it is not seen from the side
const downTo = (w, dir, y) => { const [cz, cy] = A.ARCH[w].at; let lo = 60, hi = 134; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2, R = ROOM[w](m * dir); if (cy + R * Math.cos(m * RAD) > (typeof y === 'function' ? y(cz + R * Math.sin(m * dir * RAD)) : y)) lo = m; else hi = m; } return lo * dir; };
const footZ = (w, dir, y = FLOOR) => { const a = downTo(w, dir, y); return A.ARCH[w].at[0] + ROOM[w](a) * Math.sin(a * RAD); };
function arches(detail) {
  const P = dark('ARCH_LINER'), step = detail === 'near' ? 6 : detail === 'mid' ? 11 : 22;
  for (const w of ['front', 'rear']) {
    const [cz, cy] = A.ARCH[w].at, a0 = downTo(w, -1, FLOOR), a1 = downTo(w, 1, FLOOR), n = Math.ceil((a1 - a0) / step), x0 = INNER[w], cols = detail === 'far' ? 1 : 4;
    const place = (c, i) => { const f = c / cols, a = mix(a0, a1, i / n), t = a * RAD, R = ROOM[w](a), z = cz + R * Math.sin(t), y = cy + R * Math.cos(t), e = S.side(z, clamp(y, foot(z) + 0.006, 0.70)); return [[mix(e[0] - 0.024, x0, f), y, z], [0, -Math.cos(t), -Math.sin(t)]]; };
    const rows = Array.from({ length: cols + 1 }, (_, c) => Array.from({ length: n + 1 }, (_, i) => place(c, i))), id = rows.map(r => r.map(([p, m]) => P.add(p, m))); for (let c = 0; c < cols; c++) P.strip(id[c], id[c + 1]);
    flat(P, rows[cols].map(([p]) => [p[2], p[1]]), (z, y) => [x0, y, z], [1, 0, 0]);
    // The strip between the edge of the steel and the liner: the edge is a little lower than the liner, so one would look in between.
    const edge = Array.from({ length: n + 1 }, (_, i) => { const a = mix(a0, a1, i / n), [z, y] = A.point(w, clamp(a, -128, 128)), e = S.side(z, Math.max(y, foot(z) + 0.006)); return [e[0] - 0.021, Math.max(y, FLOOR(z)), z]; });
    wall(P, edge, rows[0].map(([p]) => p), p => [0.4, cy - p[1], cz - p[2]]);
  }
  return P;
}
// ---- floor: flat from the spoiler to the rear axle, between the wheels the narrow backbone; behind the axle it is open and the engine hangs there ----
function floor(detail) {
  const P = dark('UNDERBODY', 'underbody'), h = detail === 'far' ? 0.14 : 0.06, lip = evenly(M.lipFoot, h, false).map(p => [Math.max(0, p[0] - 0.012), p[2] + 0.012]), sill = evenly(M.sillFoot, h * 2, false).map(p => [p[0] - 0.012, p[2]]), down = [0, -1, 0], F0 = footZ('front', -1), F1 = footZ('front', 1), R0 = footZ('rear', -1);
  while (lip.length > 2 && lip.at(-1)[1] > F0 - 0.004) lip.pop();
  flat(P, [...lip, [lip.at(-1)[0] + 0.002, F0], [INNER.front, F0], [INNER.front, F1], [sill[0][0], F1], ...sill, [sill.at(-1)[0], R0], [INNER.rear, R0], [INNER.rear, 0.98], [0, 0.98]], (x, z) => [x, FLOOR(z), z], down, h * 2);
  // Inner sides of the lip and the sills, from their feet up to the floor.
  if (detail !== 'far') for (const line of [M.lipFoot, M.sillFoot]) { const l = evenly(line, h * 1.5, false), front = line === M.lipFoot; wall(P, l.map(([x, y, z]) => [Math.max(0, x - 0.004), y - 0.002, z + (front && x < 0.75 ? 0.004 : 0)]), l.map(([x, , z]) => [Math.max(0, x - 0.024), FLOOR(z) + 0.001, z + (front && x < 0.75 ? 0.024 : 0)]), p => [-p[0], -0.3, -p[2]]); }
  // Behind the axle: the flat bottom rises, a dark ceiling over engine and exhaust, closed towards the back by the body itself.
  const y1 = 0.405, w = [0, 0.30, INNER.rear], a = w.map(x => P.add([x, FLOOR(0.98), 0.98], unit([0, -0.12, 0.23]))), b = w.map(x => P.add([x, y1, 1.10], unit([0, -0.12, 0.23]))); P.strip(a, b);
  const Q = dark('ENGINE_ROOF', 'dark'), end = z => S.side(z, 0.42)[0] - 0.03; flat(Q, [[0, 1.10], [INNER.rear, 1.10], [INNER.rear, footZ('rear', 1, y1)], [end(1.66), footZ('rear', 1, y1)], [end(1.80), 1.80], [end(1.88), 1.88], [0.74, 1.97], [0, 1.99]], (x, z) => [x, y1, z], down);
  return [P, Q];
}
// A hollow behind a hole in the skin: walls from the edge inwards along `dir`, and a floor. `face`: colour of the floor. Returns [walls, floor].
function tub(name, line, { depth = 0.05, dir = null, h = 0.02, wallColour = 'dark', face = 'dark', shrink = 0, start = 0.012, material = 'plastic', more = {} } = {}) {
  const l = evenly(line, h, true), n = l.length, c = l.reduce((s, p) => add(s, p, 1 / n), [0, 0, 0]), m0 = unit(l.reduce((s, p) => add(s, S.normal(...p)), [0, 0, 0])), d = dir || m0.map(v => -v);
  const a = l.map(p => add(p, S.normal(...p), -start)), b = l.map(p => add(add(p, d, depth), sub(p, c), -shrink)), mid = add(c, d, depth / 2), P = dark(name, wallColour, material, more), G = dark(name + '_FACE', face, material, more); wall(P, a, b, mid, true);
  const U = unit(cross(Math.abs(d[1]) < 0.8 ? [0, 1, 0] : [0, 0, 1], d)), V = cross(d, U), on = p => { const q = sub(p, c); return [q[0] * U[0] + q[1] * U[1] + q[2] * U[2], q[0] * V[0] + q[1] * V[1] + q[2] * V[2]]; }, flatB = b.map(on), deep = b.map(p => { const q = sub(p, c); return q[0] * d[0] + q[1] * d[1] + q[2] * d[2]; });
  const depthAt = (x, y) => { let s = 0, w = 0; flatB.forEach((p, i) => { const e = ((p[0] - x) ** 2 + (p[1] - y) ** 2 + 1e-9) ** 1.5; s += deep[i] / e; w += 1 / e; }); return s / w; };
  const net = fill([flatB], h * 2), id = net.points.map(([x, y]) => G.add(add(add(add(c, U, x), V, y), d, depthAt(x, y)), d.map(v => -v))); for (const [i, j, k] of net.triangles) G.facing(id[i], id[j], id[k]); return [P, G];
}
module.exports = { arches, floor, tub, dark, flat, wall, INNER, FLOOR, ROOM, footZ, stance };
