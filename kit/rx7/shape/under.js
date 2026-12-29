// What lies behind the paint: wheel arch liners, floor, grilles, dark walls. All black and simple, it only has to stop the eye. And the lower rear lip.
'use strict';
const S = require('./surface.js'), K = require('./kit.js'), { Part, fill, evenly } = require('./mesh.js'), { CHART } = require('./panels.js'), { sub, add, unit, cross, mix, curve, clamp } = require('./maths.js'), { spot, place } = require('../textures/sheet.js');
const dark = (name, colour = 'dark', material = 'plastic', more = {}) => new Part(name, material, { uvOf: spot(colour), ...more });

// Flat piece: `line` [[a, b], ...] closed, at(a, b) gives the point, n the way it looks.
// Long edges get points in between, or the net would not follow them.
const dense = (line, h) => line.flatMap((p, i) => { const q = line[(i + 1) % line.length], m = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / h)); return Array.from({ length: m }, (_, k) => [mix(p[0], q[0], k / m), mix(p[1], q[1], k / m)]); });
function flat(P, line, at, n, h = 0.2) { const net = fill([dense(line, h * 0.6)], h), id = net.points.map(([a, b]) => P.add(at(a, b), n)); for (const [a, b, c] of net.triangles) P.facing(id[a], id[b], id[c]); return P; }
// Wall between two lines with the same number of points; it looks towards `to`.
function wall(P, a, b, to, closed = false) {
  const n = a.length, row = (l, m) => l.map((p, i) => { const t = unit(sub(l[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], l[closed ? (i + n - 1) % n : Math.max(0, i - 1)])), d = sub(m[i], p), w = unit(cross(t, d)), s = sub(to, p); return P.add(p, w[0] * s[0] + w[1] * s[1] + w[2] * s[2] < 0 ? w.map(v => -v) : w); });
  P.strip(row(a, b), row(b, a), closed); return P;
}

// ---- wheel arches: the liner stands higher than the edge of the fender, the tyre moves up behind that edge ----
const INNER = { front: 0.425, rear: 0.585 }, FLOOR = 0.105, RAD = Math.PI / 180;
// The place on the liner (degrees from the top) where it comes down to the height y, in front of the wheel (-1) or behind it (+1).
const downTo = (w, dir, y) => { const { at: [, cy], room } = K.ARCH[w]; let lo = 60, hi = 134; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (cy + room(m * dir) * Math.cos(m * RAD) > y) lo = m; else hi = m; } return lo * dir; };
const footZ = (w, dir, y = FLOOR) => { const a = downTo(w, dir, y); return K.ARCH[w].at[0] + K.ARCH[w].room(a) * Math.sin(a * RAD); };
const SLANT = { x: 0.67, y: 0.262 }; // behind the rear wheel the liner's lower edge climbs inwards from this x, up to this height
const cutAt = x => mix(SLANT.y, FLOOR, clamp((x - INNER.rear) / (SLANT.x - INNER.rear), 0, 1));
function arches(detail) {
  const P = dark('ARCH_LINER'), step = detail === 'near' ? 6 : detail === 'mid' ? 11 : 22;
  for (const w of ['front', 'rear']) {
    const { at: [cz, cy], room } = K.ARCH[w], a0 = downTo(w, -1, FLOOR), a1 = downTo(w, 1, FLOOR), n = Math.ceil((a1 - a0) / step), x0 = INNER[w], rise = w === 'front' ? 0.014 : 0.004; // inside the fender the liner is a little higher: a steered wheel needs the room
    const cols = detail === 'far' ? 1 : 4, place = (c, i) => { const f = c / cols, end = w === 'rear' && c ? downTo(w, 1, cutAt(mix(0.87, x0, f))) : a1, a = mix(a0, end, i / n), t = a * RAD, up = c ? rise * Math.max(0, Math.cos(t)) : 0, R = room(a) + up, z = cz + R * Math.sin(t), y = cy + R * Math.cos(t), e = S.side(z, Math.min(y, 0.72)) || [0.88]; return [[mix(e[0] - 0.026, x0, f), y, z], [0, -Math.cos(t), -Math.sin(t)]]; };
    const rows = Array.from({ length: cols + 1 }, (_, c) => Array.from({ length: n + 1 }, (_, i) => place(c, i))), id = rows.map(r => r.map(([p, m]) => P.add(p, m))); for (let c = 0; c < cols; c++) P.strip(id[c], id[c + 1]);
    flat(P, rows[cols].map(([p]) => [p[2], p[1]]), (z, y) => [x0, y, z], [1, 0, 0]);
  }
  return P;
}

// ---- floor: flat under the car, higher behind the rear axle, a dark wall under the rear bumper ----
function floor(L, detail) {
  const P = dark('UNDERBODY', 'underbody'), h = detail === 'far' ? 0.12 : 0.05, lip = evenly(L.lipFoot, h, false).map(p => [Math.max(0, p[0] - 0.02), p[2] + 0.02]), skirt = evenly(L.skirtFoot, h * 2, false).map(p => [p[0] - 0.015, p[2]]), down = [0, -1, 0], F0 = footZ('front', -1), F1 = footZ('front', 1), R0 = footZ('rear', -1);
  while (lip.length > 2 && lip.at(-1)[1] > F0 - 0.004) lip.pop();
  const front = [...lip, [lip.at(-1)[0] + 0.004, F0], [INNER.front, F0], [INNER.front, F1], [skirt[0][0], F1], ...skirt, [skirt.at(-1)[0], R0], [INNER.rear, R0], [INNER.rear, 0.98], [0, 0.98]];
  flat(P, front, (x, z) => [x, FLOOR, z], down); const y1 = SLANT.y, back = [[0, 1.13], [INNER.rear, 1.13], [INNER.rear, footZ('rear', 1, y1)], ...[4.30, 4.38, 4.46, 4.54].map(s => { const p = CHART.tail.from(s, y1 + 0.012, S.field), n = S.normal(...p); return [p[0] - 0.03 * n[0], p[2] - 0.03 * n[2]]; }), [0.66, 1.98], [0, 1.98]]; // 3 cm inside the skin
  flat(P, back, (x, z) => [x, y1, z], down);
  const a = [0, 0.3, INNER.rear].map(x => P.add([x, FLOOR, 0.98], unit([0, -0.15, 0.157]))), b = [0, 0.3, INNER.rear].map(x => P.add([x, y1, 1.13], unit([0, -0.15, 0.157]))); P.strip(a, b);
  // Inner sides of lip and skirt: from their feet up to the floor, seen only from below.
  if (detail !== 'far') for (const line of [L.lipFoot, L.skirtFoot]) {
    const l = evenly(line, h * 1.5, false).filter(p => p[2] < -1.665 || p[2] > -1), nose = z => z < -1.5, foot = l.map(([x, y, z]) => [Math.max(0, x - 0.004), y + 0.003, z + (nose(z) ? 0.004 : 0)]), top = l.map(([x, , z]) => [Math.max(0, x - 0.035), FLOOR + 0.001, z + (nose(z) ? 0.028 : 0)]); wall(P, foot, top, [0, -0.6, 0]);
  }
  // Behind the lower rear lip it is dark.
  const w = [0.17, 0.32, 0.45, 0.61], at = y => w.map((x, i) => P.add([x, y ? 0.30 : [0.25, 0.20, 0.19, 0.23][i], 1.985], [0, 0, 1])); P.strip(at(1), at(0)); return P;
}
// The flat grey underside of the apron, from its sharp ridge down to the corner behind the tyre: from behind one looks up at it.
function apronFloor(L, detail) {
  const P = dark('APRON_FLOOR', 'trim'), out = evenly(L.apronFoot, detail === 'far' ? 0.12 : 0.04, false).map(p => [p[0] - 0.0015, p[2] - (p[2] > 2.02 ? 0.0015 : 0)]), tip = out.at(-1), low = [SLANT.x, out[0][1]], y = z => K.APRON.foot(z) + 0.0008, n = unit([0, -1, (y(2.0) - y(1.6)) / 0.4]);
  flat(P, [...out, low], (x, z) => [x, y(z), z], n, 0.12); const edge = [0, 0.33, 0.66, 1].map(t => [mix(low[0], tip[0], t), mix(low[1], tip[1], t)]);
  return [P, wall(dark('APRON_INNER'), edge.map(([x, z]) => [x, y(z), z]), edge.map(([x, z], i) => [x, SLANT.y, z - 0.02 * i]), [0, 0.2, 1.8])];
}

// ---- a black grille across an opening. `line` is its outline in space; inside, the depth is taken from the points round about ----
function grille(name, line, { h = 0.025, mid = 0, more = 0 } = {}) {
  const l = evenly(line, h, false), G = new Part(name, 'plastic', { uvOf: p => place('grille', Math.min(1, Math.abs(p[0] - mid * Math.sign(p[0])) / 0.42 + more), clamp((0.37 - p[1]) / 0.42, 0, 1)) });
  const deep = (x, y) => { let s = 0, w = 0; for (const p of l) { const d = ((p[0] - x) ** 2 + (p[1] - y) ** 2) ** 1.5; if (d < 1e-12) return p[2]; s += p[2] / d; w += 1 / d; } return s / w; };
  const out = l.map(p => [p[0], p[1]]); if (Math.hypot(...sub(l[0], l.at(-1))) < 1e-6) out.pop(); return flat(G, out, (x, y) => [x, y, deep(x, y)], [0, 0, -1], 0.08);
}
// ---- a tub: from a hole in the skin straight down, with a floor. The pop-up lamps stand in it ----
function tub(name, line, { depth = 0.05, dir = [0, -1, 0], h = 0.025, face = 'dark' }) {
  const l = evenly(line, h, true), n = l.length, c = line.reduce((s, p) => add(s, p, 1 / line.length), [0, 0, 0]);
  const a = l.map((p, i) => { const m = S.normal(...p), t = unit(sub(l[(i + 1) % n], l[(i + n - 1) % n])), q = unit(cross(m, t)), o = sub(p, c), s = q[0] * o[0] + q[1] * o[1] + q[2] * o[2] < 0 ? -1 : 1; return add(add(p, q, 0.0015 * s), m, -0.011); }), b = l.map(p => add(p, dir, depth)); // the wall starts behind the flange of the hole
  const P = dark(name), G = dark(name + '_FACE', face); wall(P, a, b, c.map((v, i) => v + dir[i] * depth / 2), true);
  flat(G, b.map(p => [p[0], p[2]]), (x, z) => { let y = 0, best = 1e9; for (const p of b) { const d = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (d < best) { best = d; y = p[1]; } } return [x, y, z]; }, [0, 1, 0], h * 1.2); return [P, G];
}

// ---- the lower rear lip: a slanted strip that hangs under the bumper and leaves a dark opening above it. Its lower edge stands about 10 cm further
// back than the upper one. The right side goes round the exhaust. Points from photos 00, 03 and 06, solved together ----
const J = K.APRON.joint, joint = [...S.rear(J.x, J.mid), ...S.rear(J.x, J.low)];
const SHELF = { // [upper edge x, y, z, lower edge x, y, z] from the apron to the end near the middle
  left: [joint, [0.565, 0.236, 2.034, 0.565, 0.202, 2.075], [0.48, 0.234, 2.031, 0.475, 0.1935, 2.108], [0.40, 0.232, 2.031, 0.39, 0.187, 2.137], [0.345, 0.230, 2.035, 0.335, 0.182, 2.153], [0.312, 0.234, 2.040, 0.300, 0.183, 2.158], [0.290, 0.243, 2.045, 0.268, 0.200, 2.157], [0.272, 0.255, 2.050, 0.235, 0.229, 2.153], [0.255, 0.270, 2.055, 0.210, 0.256, 2.149], [0.245, 0.285, 2.060, 0.188, 0.279, 2.143]],
  right: [joint, [0.602, 0.229, 2.034, 0.602, 0.205, 2.063], [0.588, 0.214, 2.037, 0.584, 0.196, 2.072], [0.572, 0.189, 2.046, 0.562, 0.170, 2.083], [0.545, 0.168, 2.060, 0.538, 0.152, 2.095], [0.505, 0.160, 2.070, 0.503, 0.146, 2.106], [0.462, 0.172, 2.060, 0.458, 0.156, 2.119], [0.425, 0.197, 2.045, 0.422, 0.176, 2.132], [0.385, 0.220, 2.032, 0.388, 0.1855, 2.145], [0.345, 0.2235, 2.029, 0.345, 0.184, 2.156], [0.309, 0.226, 2.030, 0.307, 0.184, 2.161], [0.275, 0.237, 2.034, 0.262, 0.198, 2.159], [0.245, 0.254, 2.042, 0.226, 0.227, 2.155], [0.225, 0.270, 2.050, 0.200, 0.252, 2.149], [0.210, 0.285, 2.055, 0.182, 0.275, 2.143]],
};
function shelf(which, detail, inside = false) { // returned on the car's left; the right one is mirrored by the caller. `inside`: its dark back, which one sees beside the exhaust
  const T = SHELF[which], f = Array.from({ length: 6 }, (_, k) => curve(T.map((r, i) => [i, r[k]]))), per = detail === 'near' ? 5 : detail === 'mid' ? 2 : 1, n = (T.length - 1) * per, P = inside ? dark('REAR_SHELF_IN_' + which.toUpperCase()) : new Part('REAR_SHELF_' + which.toUpperCase(), 'paint', { view: 'rear' }), r = detail === 'far' ? 0 : 0.005;
  const rows = Array.from({ length: n + 1 }, (_, i) => { const t = i / per, v = f.map(g => g(t)), U = v.slice(0, 3), B = v.slice(3), d = sub(B, U), w = unit(d), bow = 0.05 * Math.hypot(...d) * Math.min(1, t), out = unit([0, d[2], -d[1]]), at = q => add(add(U, d, q), out, bow * 4 * q * (1 - q)), back = add(add(B, w, -r), out, -r); // a little bowed, and round along the lower edge
    const deep = clamp((U[1] + w[1] * r - B[1] - 0.003) / Math.max(0.2, out[1]), 0.004, 0.030), front = add(add(U, w, r), out, -deep), end = add(back, w, -Math.min(0.03, 0.5 * Math.hypot(...d))); if (inside) return [add(front, w, 0.0012), add(add(U, w, 0.0012), out, -0.0012), end]; // from the front wall to where the paint ends
    return [front, U, at(0.25), at(0.5), at(0.75), ...(r ? [add(B, w, -r), add(add(B, w, -r * 0.3), out, -r * 0.3)] : [B]), r ? back : add(B, out, -0.004), end]; });
  const m = rows[0].length, id = rows.map((row, i) => row.map((p, j) => { const a = rows[Math.min(n, i + 1)][j], b = rows[Math.max(0, i - 1)][j], c = row[Math.min(m - 1, j + 1)], d = row[Math.max(0, j - 1)]; return P.add(p, unit(cross(sub(a, b), sub(c, d)))); }));
  if (inside || P.N[id[0][m >> 1]][2] < 0) P.N = P.N.map(v => v.map(q => -q)); for (let i = 0; i < n; i++) P.strip(id[i], id[i + 1]); return P;
}
module.exports = { arches, floor, apronFloor, grille, tub, shelf, dark, flat, wall, INNER, FLOOR };
