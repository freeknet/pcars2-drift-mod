// What lies behind the paint: wheel arch liners, floor, ducts of the intakes, dark walls. All black and simple, it only has to stop the eye.
'use strict';
const S = require('./surface.js'), K = require('./kit.js'), { Part, fill, evenly } = require('./mesh.js'), { LINER, CHART } = require('./panels.js'), { sub, add, unit, cross, mix, curve } = require('./maths.js'), { spot, place } = require('../textures/sheet.js');
const dark = (name, colour = 'dark', material = 'plastic', more = {}) => new Part(name, material, { uvOf: spot(colour), ...more });

// Flat piece: `line` [[a, b], ...] closed, at(a, b) gives the point, n the way it looks.
// Long edges get points in between, or the net would not follow them.
const dense = (line, h) => line.flatMap((p, i) => { const q = line[(i + 1) % line.length], m = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / h)); return Array.from({ length: m }, (_, k) => [mix(p[0], q[0], k / m), mix(p[1], q[1], k / m)]); });
function flat(P, line, at, n, h = 0.2) { const net = fill([dense(line, h * 0.6)], h), id = net.points.map(([a, b]) => P.add(at(a, b), n)); for (const [a, b, c] of net.triangles) P.facing(id[a], id[b], id[c]); return P; }
// Wall between two lines with the same number of points; it looks towards `to`.
function wall(P, a, b, to, closed = false) {
  const n = a.length, row = (l, m) => l.map((p, i) => { const t = unit(sub(l[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], l[closed ? (i + n - 1) % n : Math.max(0, i - 1)])), d = sub(m[i], p), w = unit(cross(t, d)), s = sub(to, p); return P.add(p, w[0] * s[0] + w[1] * s[1] + w[2] * s[2] < 0 ? w.map(v => -v) : w); });
  P.strip(row(a, b), row(b, a).map((id, i) => { P.N[id] = P.N[id]; return id; }), closed); return P;
}

// ---- wheel arches ----
const INNER = { front: 0.425, rear: 0.585 }, FLOOR = 0.105;
function arches(detail) {
  const P = dark('ARCH_LINER'), step = detail === 'near' ? 6 : detail === 'mid' ? 11 : 22;
  for (const w of ['front', 'rear']) {
    const { at: [cz, cy], r } = K.ARCH[w], R = a => r(a) + LINER, end = dir => { let lo = 60, hi = 140; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (cy + R(m * dir) * Math.cos(m * Math.PI / 180) > FLOOR) lo = m; else hi = m; } return lo * dir; };
    const a0 = end(-1), a1 = end(1), n = Math.ceil((a1 - a0) / step), arc = Array.from({ length: n + 1 }, (_, i) => { const a = mix(a0, a1, i / n), t = a * Math.PI / 180, z = cz + R(a) * Math.sin(t), y = cy + R(a) * Math.cos(t), e = S.side(cz + r(a) * Math.sin(t), cy + r(a) * Math.cos(t)); return { y, z, x: e[0] - 0.026, n: [0, -Math.cos(t), -Math.sin(t)] }; }), x0 = INNER[w];
    const cols = detail === 'far' ? 1 : 3, rise = w === 'front' ? 0.014 : 0.004, up = p => [p.y - p.n[1] * rise * Math.max(0, -p.n[1]), p.z - p.n[2] * rise * Math.max(0, -p.n[1])]; // inside the fender the liner is a little higher: a steered wheel needs the room
    const rows = Array.from({ length: cols + 1 }, (_, c) => arc.map(p => { const [y, z] = c ? up(p) : [p.y, p.z]; return P.add([mix(p.x, x0, c / cols), y, z], p.n); })); for (let c = 0; c < cols; c++) P.strip(rows[c], rows[c + 1]);
    flat(P, arc.map(p => up(p).reverse()), (z, y) => [x0, y, z], [1, 0, 0]);
  }
  return P;
}

// ---- floor: flat under the car, higher behind the rear axle, a dark wall under the rear bumper ----
function floor(L, detail) {
  const P = dark('UNDERBODY', 'underbody'), h = detail === 'far' ? 0.12 : 0.05, lip = evenly(L.lipFoot, h, false).map(p => [Math.max(0, p[0] - 0.02), p[2] + 0.02]), skirt = evenly(L.skirtFoot, h * 2, false).map(p => [p[0] - 0.015, p[2]]), f = K.ARCH.front.at[0], r = K.ARCH.rear.at[0], down = [0, -1, 0];
  const front = [...lip, [lip.at(-1)[0], f - 0.353], [INNER.front, f - 0.353], [INNER.front, f + 0.353], [skirt[0][0], f + 0.353], ...skirt, [skirt.at(-1)[0], r - 0.345], [INNER.rear, r - 0.345], [INNER.rear, 0.98], [0, 0.98]];
  flat(P, front, (x, z) => [x, FLOOR, z], down); const y1 = 0.262, back = [[0, 1.13], [INNER.rear, 1.13], [INNER.rear, r + 0.345], ...[4.23, 4.33, 4.43, 4.53, 4.63, 4.70, 4.77, 4.86, 5.0, 5.2, 5.4].map(s => { const p = CHART.tail.from(s, y1, S.field), n = S.normal(...p); return [p[0] - 0.03 * n[0], p[2] - 0.03 * n[2]]; }), [0, 2.15]]; // 3 cm inside the skin
  flat(P, back, (x, z) => [x, y1, z], down); const n = unit([0, -0.15, 0.157]).map(v => -v); void n;
  const a = [0, 0.3, INNER.rear].map(x => P.add([x, FLOOR, 0.98], unit([0, -0.15, 0.157]))), b = [0, 0.3, INNER.rear].map(x => P.add([x, y1, 1.13], unit([0, -0.15, 0.157]))); P.strip(a, b);
  // Inner sides of lip, skirt and apron: from their feet up to the floor, seen only from below.
  if (detail !== 'far') for (const [line, y, to] of [[L.lipFoot, FLOOR, 0.035], [L.skirtFoot, FLOOR, 0.035], [L.apronFoot, y1, 0.08]]) {
    const l = evenly(line, h * 1.5, false), foot = l.map(([x, yy, z]) => [Math.max(0, x - 0.004), yy + 0.003, z + (z < -1.5 ? 0.004 : z > 1.9 ? -0.004 : 0)]), top = l.map(([x, , z]) => [Math.max(0, x - to), y + 0.001, z + (z < -1.5 ? to * 0.8 : z > 1.9 ? -to : 0)]); wall(P, foot, top, [0, -0.6, 0]);
  }
  const w = [0.17, 0.4, 0.55, 0.65], up = w.map(x => P.add([x, 0.30, 2.045 - 0.10 * Math.max(0, x - 0.4)], [0, 0, 1])), lo = w.map((x, i) => P.add([x, [0.262, 0.196, 0.215, 0.215][i], 2.045 - 0.10 * Math.max(0, x - 0.4)], [0, 0, 1])); P.strip(up, lo);
  return P;
}

// ---- a duct: from a hole in the skin straight in, closed by a grille ----
function duct(name, line, { depth = 0.09, shrink = 0.94, closed = true, dir = [0, 0, 1], h = 0.025, face = 'grille' }) {
  const l = evenly(line, h, closed), c = line.reduce((s, p) => add(s, p, 1 / line.length), [0, 0, 0]); if (!closed) c[0] = 0;
  // The wall starts behind the flange of the hole.
  const a = l.map((p, i) => { const n = S.normal(...p), t = unit(sub(l[closed ? (i + 1) % l.length : Math.min(l.length - 1, i + 1)], l[closed ? (i + l.length - 1) % l.length : Math.max(0, i - 1)])), m = unit(cross(n, t)), o = sub(p, c), s = m[0] * o[0] + m[1] * o[1] + m[2] * o[2] < 0 ? -1 : 1, q = add(add(p, m, 0.0015 * s), n, -0.011); return closed ? q : [Math.max(0, q[0]), q[1], q[2]]; }), zb = Math.max(...l.map(p => p[2])) + depth, b = l.map(p => dir[2] ? [c[0] + (p[0] - c[0]) * shrink, c[1] + (p[1] - c[1]) * shrink, zb] : add(p, dir, depth));
  const P = dark(name), mid = c.map((v, i) => v + dir[i] * depth / 2); wall(P, a, b, mid, closed); if (!closed) for (const id of [0, l.length - 1]) { P.N[id][0] = 0; P.N[id + l.length][0] = 0; }
  const G = new Part(name + '_FACE', 'plastic', { uvOf: face === 'grille' ? p => place('grille', Math.min(1, Math.abs(p[0] - (closed ? c[0] * Math.sign(p[0]) : 0)) / 0.42 + (closed ? 0.2 : 0)), Math.min(1, Math.max(0, (0.37 - p[1]) / 0.42))) : spot(face) });
  if (dir[2]) flat(G, b.map(p => [p[0], p[1]]), (x, y) => [x, y, zb], [0, 0, -1]); else flat(G, b.map(p => [p[0], p[2]]), (x, z) => { let y = 1e9, best = 1e9; for (const p of b) { const d = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (d < best) { best = d; y = p[1]; } } return [x, y, z]; }, [0, 1, 0], h * 1.2);
  return [P, G];
}

// ---- the lower rear lip: a shelf that hangs under the bumper and leaves dark openings above it. The right side goes round the exhaust ----
const SHELF = { // [upper edge x, y, lower edge x, y] seen from behind, from the apron to the middle
  left: [[0.632, 0.245, 0.632, 0.213], [0.56, 0.242, 0.56, 0.2055], [0.48, 0.236, 0.47, 0.195], [0.40, 0.231, 0.39, 0.187], [0.345, 0.2285, 0.335, 0.181], [0.316, 0.232, 0.298, 0.180], [0.295, 0.244, 0.266, 0.191], [0.275, 0.259, 0.236, 0.214], [0.255, 0.274, 0.208, 0.243], [0.24, 0.288, 0.188, 0.27]],
  right: [[0.632, 0.246, 0.632, 0.213], [0.607, 0.236, 0.612, 0.204], [0.590, 0.215, 0.586, 0.184], [0.572, 0.187, 0.560, 0.161], [0.540, 0.163, 0.535, 0.145], [0.490, 0.156, 0.492, 0.139], [0.446, 0.173, 0.443, 0.154], [0.412, 0.203, 0.408, 0.171], [0.385, 0.221, 0.384, 0.176], [0.35, 0.2275, 0.345, 0.1775], [0.312, 0.230, 0.302, 0.180], [0.275, 0.241, 0.264, 0.193], [0.24, 0.259, 0.227, 0.222], [0.215, 0.276, 0.197, 0.25], [0.20, 0.289, 0.18, 0.272]],
};
function shelf(which, detail) { // returned on the car's left; the right one is mirrored by the caller
  const T = SHELF[which], f = [0, 1, 2, 3].map(k => curve(T.map((r, i) => [i, r[k]]))), per = detail === 'near' ? 5 : detail === 'mid' ? 2 : 1, n = (T.length - 1) * per, P = new Part('REAR_SHELF_' + which.toUpperCase(), 'paint'), r = detail === 'far' ? 0 : 0.004;
  const rows = Array.from({ length: n + 1 }, (_, i) => { const t = i / per, [xu, yu, xl, yl] = f.map(g => g(t)), U = S.rear(xu, yu), B = S.rear(xl, yl), like = Math.max(0, 1 - t / 0.8), at = q => { const x = mix(xu, xl, q), y = mix(yu, yl, q), z = mix(U[2], B[2], q); return [x, y, like ? mix(z, S.rear(x, y)[2], like) : z]; }, // starts with the shape of the apron
      e = r / Math.max(0.012, Math.hypot(xu - xl, yu - yl));
    const top = [U[0], U[1], U[2] - r], low = [B[0], B[1], B[2] - r]; return [[top[0], top[1] + 0.006, top[2] - 0.10], top, ...(r ? [at(e), at(0.27)] : []), at(0.5), ...(r ? [at(0.73), at(1 - e)] : []), low, [low[0], low[1] + 0.02, low[2] - 0.13]]; });
  const m = rows[0].length, id = rows.map((row, i) => row.map((p, j) => { const a = rows[Math.min(n, i + 1)][j], b = rows[Math.max(0, i - 1)][j], c = row[Math.min(m - 1, j + 1)], d = row[Math.max(0, j - 1)]; const w = unit(cross(sub(a, b), sub(c, d))); return P.add(p, w); }));
  const s = P.N[id[0][m >> 1]][2] < 0 ? -1 : 1; if (s < 0) P.N = P.N.map(v => v.map(q => -q)); for (let i = 0; i < n; i++) P.strip(id[i], id[i + 1]); return P;
}
module.exports = { arches, floor, duct, shelf, dark, flat, wall, INNER, FLOOR };
