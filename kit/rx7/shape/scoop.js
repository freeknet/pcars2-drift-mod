// The deep openings of the front bumper: the mouth in the middle and the scoop beside it. Each is a painted funnel. It starts on a line on the
// skin (where the bumper panel ends), rolls over a round edge and runs straight back to the black grille. Lines and depths come from points that
// photos 01, 02, 04 and 05 show together, good to about 1 cm.
'use strict';
const S = require('./surface.js'), K = require('./kit.js'), { Part, evenly } = require('./mesh.js'), { sub, add, unit, cross, dot, mix, clamp, step } = require('./maths.js');

// Corners of an opening: [x, y, radius of the corner, z (only for the grille)]. `turn` is how round the edge between skin and wall is, by side.
const HOLES = {
  // The middle one is drawn from the top middle round to the bottom middle.
  MOUTH: { open: true, front: [[0, 0.346, 0], [0.333, 0.345, 0.045], [0.349, 0.270, 0.10], [0.365, 0.122, 0.010], [0, 0.122, 0]], back: [[0, 0.317, 0, -1.938], [0.322, 0.314, 0.012, -1.926], [0.327, 0.240, 0.10, -1.902], [0.333, 0.149, 0.010, -1.875], [0, 0.149, 0, -1.886]], turn: [0.014, 0.030, 0.030, 0.003] },
  SCOOP: { open: false, front: [[0.436, 0.122, 0.012], [0.448, 0.384, 0.012], [0.709, 0.386, 0.045], [0.705, 0.250, 0.30], [0.664, 0.125, 0.050]], back: [[0.498, 0.147, 0.006, -1.826], [0.498, 0.314, 0.008, -1.822], [0.700, 0.338, 0.020, -1.800], [0.698, 0.250, 0.30, -1.800], [0.684, 0.149, 0.016, -1.802]], turn: [0.040, 0.012, 0.010, 0.010, 0.003] },
};
// A line round the corners with arcs in them. Every point knows its place t: side number plus the way along that side.
function rounded(corners, open) {
  const n = corners.length, out = [], cut = i => { const [a, b, c] = [corners[(i + n - 1) % n], corners[i], corners[(i + 1) % n]], u = unit([a[0] - b[0], a[1] - b[1], 0]), v = unit([c[0] - b[0], c[1] - b[1], 0]), la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), half = Math.acos(clamp(dot(u, v), -1, 1)) / 2, d = Math.min(b[2] / Math.tan(half), la * 0.49, lc * 0.49); return { b, u, v, d, z: s => b.length < 4 ? 0 : s < 0 ? mix(b[3], a[3], -s / la) : mix(b[3], c[3], s / lc) }; };
  for (let i = 0; i < n; i++) {
    if (open && (i === 0 || i === n - 1)) { out.push([corners[i][0], corners[i][1], corners[i][3] || 0, i]); continue; }
    const { b, u, v, d, z } = cut(i), m = 12, near = 0.12; for (let k = 0; k <= m; k++) { const s = k / m, p = (1 - s) ** 2, q = s * s; out.push([b[0] + (u[0] * p + v[0] * q) * d, b[1] + (u[1] * p + v[1] * q) * d, z((s * 2 - 1) * d * Math.abs(s * 2 - 1)), i + (s - 0.5) * 2 * near]); }
  }
  return out;
}
const dense = (line, n, open) => { const l = open ? line : [...line, [...line[0].slice(0, 3), n + line[0][3]]], out = []; for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.006)); for (let k = 0; k < m; k++) out.push([0, 1, 2, 3].map(j => mix(a[j], b[j], k / m))); } if (open) out.push(l.at(-1)); return out; };
// The lower edge follows the lip: it lies where the top of the lip starts to be level.
const onSkin = (x, y) => { const p = S.skin(x, y); return y > 0.16 ? p : S.skin(x, y - (0.122 - K.lipTop(p[2]) - 0.006) * step(0.16, 0.122, y)); };
const FRONT = {}, BACK = {}; for (const [name, h] of Object.entries(HOLES)) { FRONT[name] = dense(rounded(h.front, h.open), h.front.length, h.open).map(([x, y, , t]) => ({ p: onSkin(x, y), t })); BACK[name] = dense(rounded(h.back, h.open), h.back.length, h.open).map(([x, y, z, t]) => ({ p: [x, y, z], t })); }
const rim = name => { const l = FRONT[name].map(q => q.p); return HOLES[name].open ? l : [...l, l[0]]; }, grille = name => BACK[name].map(q => q.p);
const placeOf = (list, p) => { let b = 0, best = 1e9; list.forEach((q, i) => { const d = Math.hypot(...sub(q.p, p)); if (d < best) { best = d; b = i; } }); return list[b].t; };
const pointAt = (list, t, n, open) => { if (!open) { const t0 = list[0].t; while (t < t0) t += n; while (t >= t0 + n) t -= n; } let i = 1; while (i < list.length && list[i].t < t) i++; const a = list[i - 1], b = i < list.length ? list[i] : open ? list[i - 1] : { p: list[0].p, t: list[0].t + n }, s = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0; return a.p.map((v, k) => mix(v, b.p[k], s)); };

// The painted funnel. `line`: distance of points round the edge, the same as for the bumper panel, so that both share their points there.
function funnel(name, line, project, detail) {
  const { open, turn, front } = HOLES[name], n = front.length, l = evenly(rim(name), line, false); if (!open) l.pop(); const N = l.length, P = new Part('NOSE_' + name, 'paint', { view: 'front' });
  const [arc, wall] = { near: [6, 5], mid: [2, 1], far: [0, 1] }[detail], mid = l.reduce((s, p) => add(s, p, 1 / N), [0, 0, 0]); if (open) mid[0] = 0;
  const side = i => open ? Math.min(N - 1, Math.max(0, i)) : (i + N) % N, sharp = front.map((b, i) => { const a = front[(i + n - 1) % n], c = front[(i + 1) % n], u = unit([a[0] - b[0], a[1] - b[1], 0]), v = unit([c[0] - b[0], c[1] - b[1], 0]); return dot(u, v) > -0.9; }), round = t => { const a = Math.floor(((t % n) + n) % n), s = t - Math.floor(t), r = turn[open ? clamp(a, 0, n - 2) : a], free = open && (a === 0 ? s < 0.5 : a >= n - 2 && s > 0.5); const near = s < 0.5 ? sharp[a] : sharp[(a + 1) % n]; return !near || a > n - 2 && open || free ? r : mix(Math.min(r, 0.004), r, step(0.03, 0.36, Math.min(s, 1 - s))); }; // the roll is tight in the corners
  const into = (q, i) => unit(cross(S.normalOf(project(q)), sub(l[side(i + 1)], l[side(i - 1)]))), way = Math.sign(l.reduce((s, q, i) => s + Math.sign(dot(into(q, i), sub(mid, q))), 0)); // the same way round for the whole edge
  const ribs = l.map((q, i) => { const p = project(q), t = placeOf(FRONT[name], q), m = S.normalOf(p), w = sub(l[side(i + 1)], l[side(i - 1)]); let T = into(q, i).map(v => v * way); if (open && (i === 0 || i === N - 1)) { T[0] = 0; m[0] = 0; T = unit(T); }
    const B = pointAt(BACK[name], t, n, open), r = arc ? Math.max(0.002, round(t) * (Math.abs(w[1]) > Math.abs(w[0]) ? step(0.12, 0.16, q[1]) : 1)) : 0, c = add(p, T, r), e = add(c, unit(sub(B, c)), r), out = [p]; if (open && (i === 0 || i === N - 1)) for (const o of [B, c, e, p]) o[0] = 0;
    for (let k = 1; k <= arc; k++) { const s = k / arc; out.push([0, 1, 2].map(j => (1 - s) ** 2 * p[j] + 2 * s * (1 - s) * c[j] + s * s * e[j])); } for (let k = 1; k <= wall; k++) out.push(add(arc ? e : p, sub(B, arc ? e : p), k / wall)); return { row: out, n: m }; });
  const id = ribs.map(({ row, n }, i) => { let last = n; return row.map((p, j) => { if (!j && arc) return P.add(p, n); const a = ribs[side(i + 1)].row[j], b = ribs[side(i - 1)].row[j], c = row[Math.min(row.length - 1, j + 1)], d = row[Math.max(0, j - 1)]; let v = unit(cross(sub(a, b), sub(c, d))); if (dot(v, arc ? last : [mid[0] - p[0], mid[1] - p[1], -0.12]) < 0) v = v.map(q => -q); last = v; if (open && (i === 0 || i === N - 1)) { v[0] = 0; v = unit(v); } return P.add(p, v); }); });
  for (let i = 0; i < (open ? N - 1 : N); i++) for (let j = 1; j < id[0].length; j++) { const a = id[i], b = id[(i + 1) % N]; P.facing(a[j - 1], b[j - 1], b[j]); P.facing(a[j - 1], b[j], a[j]); }
  return P;
}
module.exports = { HOLES, rim, grille, funnel };
