// Small shape tools for the loose pieces of the DeLorean: wheels, lights, trim and interior. Axes and winding as in kit/CONTRACT.md.
// A Shape is a list of triangles given as corner points. part() turns it into a contract part: equal points are joined and
// edges flatter than `crease` degrees are smoothed. cross(b - a, c - a) points out of the material.
'use strict';
const RAD = Math.PI / 180, TAU = Math.PI * 2;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]), unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a, b, t) => a + (b - a) * t, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i, n));

class Shape {
  constructor() { this.t = []; } // [a, b, c, uv of a, uv of b, uv of c]; the uvs are optional
  tri(a, b, c, ua, ub, uc) { this.t.push([a, b, c, ua, ub, uc]); return this; }
  quad(a, b, c, d, ua, ub, uc, ud) { // cut along the shorter diagonal
    if (len(sub(a, c)) <= len(sub(b, d))) this.tri(a, b, c, ua, ub, uc).tri(a, c, d, ua, uc, ud); else this.tri(a, b, d, ua, ub, ud).tri(b, c, d, ub, uc, ud); return this;
  }
  add(...shapes) { for (const s of shapes.flat()) for (const t of s.t) this.t.push(t); return this; }
  flip() { this.t = this.t.map(([a, b, c, ua, ub, uc]) => [a, c, b, ua, uc, ub]); return this; }
  map(f) { const o = f([0, 0, 0]), [x, y, z] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(e => sub(f(e), o)), s = new Shape(); s.t = this.t.map(([a, b, c, ...uv]) => [f(a), f(b), f(c), ...uv]); return dot(cross(x, y), z) < 0 ? s.flip() : s; } // moved copy; a mirroring keeps its outside
  solid() { let v = 0; for (const [a, b, c] of this.t) v += dot(a, cross(b, c)); return v < 0 ? this.flip() : this; } // closed shapes: make the outside the outside
  facing(d) { let v = 0; for (const [a, b, c] of this.t) v += dot(cross(sub(b, a), sub(c, a)), typeof d === 'function' ? d(mul(add(add(a, b), c), 1 / 3)) : d); return v < 0 ? this.flip() : this; } // open sheets
}

// ---- moving things ---------------------------------------------------------------------------------------------------
const move = (x, y, z) => p => [p[0] + x, p[1] + y, p[2] + z], scale = (x, y, z) => p => [p[0] * x, p[1] * y, p[2] * z], mirror = p => [-p[0], p[1], p[2]];
const turn = (axis, deg) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD), [i, j] = { x: [1, 2], y: [2, 0], z: [0, 1] }[axis]; return p => { const q = p.slice(); q[i] = p[i] * c - p[j] * s; q[j] = p[i] * s + p[j] * c; return q; }; };
const chain = (...f) => p => f.reduce((q, g) => g(q), p); // first one first
// Maps [u, v, w] to o + u * U + v * V + w * W, W is made from U and V if it is left out.
const frame = (o, U, V, W) => { W = W || unit(cross(U, V)); return p => [0, 1, 2].map(k => o[k] + p[0] * U[k] + p[1] * V[k] + p[2] * W[k]); };

// ---- outlines in the plane ---------------------------------------------------------------------------------------------
const circle = (r, n, phase = 0) => range(n, i => [r * Math.cos(phase + i / n * TAU), r * Math.sin(phase + i / n * TAU)]);
const roundRect = (w, h, r, n = 4) => { const c = [[w / 2 - r, h / 2 - r, 0], [r - w / 2, h / 2 - r, 1], [r - w / 2, r - h / 2, 2], [w / 2 - r, r - h / 2, 3]]; return c.flatMap(([x, y, q]) => range(n + 1, i => { const a = (q + i / n) * Math.PI / 2; return [x + r * Math.cos(a), y + r * Math.sin(a)]; })); };
const area2 = o => o.reduce((s, p, i) => { const q = o[(i + 1) % o.length]; return s + p[0] * q[1] - p[1] * q[0]; }, 0);
const ccw = o => area2(o) < 0 ? o.slice().reverse() : o;
// The outline moved inwards by d (it has to run anticlockwise).
function inset(o, d) {
  const n = o.length; return o.map((p, i) => {
    const a = o[(i + n - 1) % n], b = o[(i + 1) % n], e = [p[0] - a[0], p[1] - a[1]], f = [b[0] - p[0], b[1] - p[1]], le = Math.hypot(...e) || 1, lf = Math.hypot(...f) || 1;
    const m = [-e[1] / le, e[0] / le], k = [-f[1] / lf, f[0] / lf], s = [m[0] + k[0], m[1] + k[1]], q = 2 / Math.max(0.5, s[0] ** 2 + s[1] ** 2); return [p[0] + s[0] * d * q, p[1] + s[1] * d * q];
  });
}
// Rounds the corners of a polygon given as [x, y, radius].
function rounded(pts, n = 4) {
  return pts.flatMap(([x, y, r], i) => {
    const N = pts.length, a = pts[(i + N - 1) % N], b = pts[(i + 1) % N], d = q => { const v = [q[0] - x, q[1] - y], l = Math.hypot(...v); return [v[0] / l, v[1] / l, l]; }; if (!r || !n) return [[x, y]];
    const A = d(a), B = d(b), ra = Math.min(r, A[2] * 0.49), rb = Math.min(r, B[2] * 0.49), P = [x + A[0] * ra, y + A[1] * ra], Q = [x + B[0] * rb, y + B[1] * rb];
    return range(n + 1, k => { const t = k / n; return [0, 1].map(c => (1 - t) ** 2 * P[c] + 2 * t * (1 - t) * [x, y][c] + t * t * Q[c]); });
  });
}
// A smooth curve through points of any dimension, `n` steps between two of them.
function curve(pts, n = 6, closed = false) {
  const N = pts.length, at = i => closed ? pts[(i + N) % N] : i < 0 ? pts[0].map((v, k) => 2 * v - pts[1][k]) : i >= N ? pts[N - 1].map((v, k) => 2 * v - pts[N - 2][k]) : pts[i], out = [];
  for (let i = 0; i < (closed ? N : N - 1); i++) for (let j = 0; j < n; j++) { const t = j / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; out.push(b.map((v, k) => 0.5 * (2 * v + (c[k] - a[k]) * t + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * t * t + (3 * v - a[k] - 3 * c[k] + d[k]) * t ** 3))); }
  return closed ? out : [...out, pts[N - 1].slice()];
}
// Cuts a flat outline into triangles (corner numbers), also when it is not convex.
function triangles(o) {
  const id = o.map((_, i) => i), out = [], s = Math.sign(area2(o)) || 1, turnOf = (a, b, c) => s * ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  while (id.length > 3) {
    let best = -1, score = -1; const n = id.length;
    for (let i = 0; i < n; i++) {
      const a = o[id[(i + n - 1) % n]], b = o[id[i]], c = o[id[(i + 1) % n]], k = turnOf(a, b, c); if (k <= 1e-14) continue;
      if (id.some(q => { const p = o[q]; return p !== a && p !== b && p !== c && turnOf(a, b, p) >= -1e-13 && turnOf(b, c, p) >= -1e-13 && turnOf(c, a, p) >= -1e-13; })) continue;
      const l = Math.max(Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(c[0] - b[0], c[1] - b[1]), Math.hypot(a[0] - c[0], a[1] - c[1])), q = k / (l * l); if (q > score) { score = q; best = i; }
    }
    if (best < 0) best = 0; out.push([id[(best + n - 1) % n], id[best], id[(best + 1) % n]]); id.splice(best, 1);
  }
  out.push(id.slice()); return s > 0 ? out : out.map(([a, b, c]) => [a, c, b]);
}

// ---- solids ----------------------------------------------------------------------------------------------------------
// Skin over rows of points, all of equal length. closed: a row is a loop. caps: [first, last] row filled in, or true for both.
function loft(rows, { closed = true, caps = [true, true], wrap = false } = {}) {
  if (caps === true) caps = [true, true]; const s = new Shape(), n = rows[0].length, m = rows.length;
  for (let i = 0; i < (wrap ? m : m - 1); i++) { const A = rows[i], B = rows[(i + 1) % m]; for (let j = 0; j < (closed ? n : n - 1); j++) s.quad(A[j], A[(j + 1) % n], B[(j + 1) % n], B[j]); }
  if (closed && !wrap) [[0, true], [m - 1, false]].forEach(([k, back], e) => { if (caps[e]) for (const [a, b, c] of flatCut(rows[k])) back ? s.tri(rows[k][a], rows[k][c], rows[k][b]) : s.tri(rows[k][a], rows[k][b], rows[k][c]); });
  if (closed) { const mid = rows.map(r => mul(r.reduce(add, [0, 0, 0]), 1 / n)), whole = wrap || (caps[0] && caps[1]); if (whole) return s.solid(); let v = 0; for (let i = 0; i < m - 1; i++) for (let j = 0; j < n; j++) { const a = rows[i][j], g = cross(sub(rows[i][(j + 1) % n], a), sub(rows[i + 1][j], a)); v += dot(g, sub(a, mid[i])); } return v < 0 ? s.flip() : s; }
  return s;
}
function flatCut(row) { // triangles of a nearly flat loop in space, running the same way round as the loop
  let N = [0, 0, 0]; for (let i = 0; i < row.length; i++) N = add(N, cross(row[i], row[(i + 1) % row.length])); N = unit(N);
  const U = unit(cross(Math.abs(N[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], N)), V = cross(N, U); return triangles(row.map(p => [dot(p, U), dot(p, V)]));
}
// An outline pulled out from w = 0 to w = depth. The front edge is rounded by `bevel`, `back` closes the far side.
function plate(outline, depth, { bevel = 0, steps = 1, back = true, place = p => p } = {}) {
  const o = ccw(outline), rows = [o.map(p => [p[0], p[1], 0])];
  for (let i = 0; i <= (bevel ? steps : 0); i++) { const a = bevel ? i / steps * Math.PI / 2 : 0, q = bevel ? inset(o, bevel * (1 - Math.cos(a))) : o; rows.push(q.map(p => [p[0], p[1], depth - bevel * (1 - Math.sin(a))])); }
  const s = loft(rows, { caps: [true, true] }); if (!back) { const n = triangles(o).length; s.t.splice(s.t.length - 2 * n, n); } return s.map(place);
}
const box = (w, h, d, { bevel = 0, steps = 1, place = p => p } = {}) => { // centred, all edges rounded alike
  if (!bevel) return plate([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], d, { place: p => place([p[0], p[1], p[2] - d / 2]) });
  const rows = []; for (const e of [-1, 1]) for (let i = 0; i <= steps; i++) { const a = (e < 0 ? i : steps - i) / steps * Math.PI / 2, k = bevel * (1 - Math.sin(a)); rows.push(roundRect(w - 2 * k, h - 2 * k, Math.max(1e-4, bevel * 1.0001 - k), steps + 1).map(p => [p[0], p[1], e * (d / 2 - bevel * (1 - Math.cos(a)))])); }
  return loft(rows).map(place);
};
// A profile [[x, r], ...] spun round the x axis. Going towards +x the outside faces away from the axis.
function lathe(pts, seg, { place = p => p, phase = 0, from = 0, to = TAU, uv } = {}) {
  const s = new Shape(), P = (k, i) => { const a = phase + lerp(from, to, i / seg); return [pts[k][0], pts[k][1] * Math.cos(a), pts[k][1] * Math.sin(a)]; }, U = uv && ((k, i) => uv(k, i / seg));
  for (let k = 0; k < pts.length - 1; k++) for (let i = 0; i < seg; i++) { const q = [[k, i], [k, i + 1], [k + 1, i + 1], [k + 1, i]]; s.quad(...q.map(a => P(...a)), ...(uv ? q.map(a => U(...a)) : [])); }
  return place === undefined ? s : s.map(place);
}
// A pipe along a path. r: number, or a function of the way along (0 to 1). flat: [across, up] squeezes the section; up: which way "up" is.
function tube(path, r, { seg = 8, caps = [true, true], flat = [1, 1], up, closed = false, section } = {}) {
  const n = path.length, dir = path.map((_, i) => unit(sub(path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], path[closed ? (i + n - 1) % n : Math.max(0, i - 1)])));
  let U = unit(cross(up || (Math.abs(dir[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]), dir[0])); const sect = section || circle(1, seg);
  const rows = path.map((p, i) => { U = unit(up ? cross(up, dir[i]) : sub(U, mul(dir[i], dot(U, dir[i])))); const V = cross(dir[i], U), k = typeof r === 'function' ? r(i / (n - 1)) : r; return sect.map(([a, b]) => add(p, add(mul(U, a * k * flat[0]), mul(V, b * k * flat[1])))); });
  return loft(rows, { caps, wrap: closed });
}
// A sheet over a grid of points, seen from the side `out` points to. thick: gives it a second side and edges.
function sheet(rows, { out, thick = 0 } = {}) {
  const s = loft(rows, { closed: false }); if (out) s.facing(out); if (!thick) return s;
  const n = gridNormals(rows), sign = dot(cross(sub(s.t[0][1], s.t[0][0]), sub(s.t[0][2], s.t[0][0])), n[0][0]) < 0 ? 1 : -1, low = rows.map((r, i) => r.map((p, j) => add(p, mul(n[i][j], sign * thick))));
  const under = loft(low, { closed: false }).facing(p => 0); under.t = []; const ring = g => [...g[0], ...g.slice(1, -1).map(r => r.at(-1)), ...g.at(-1).slice().reverse(), ...g.slice(1, -1).map(r => r[0]).reverse()], a = ring(rows), b = ring(low);
  for (const t of loft(low, { closed: false }).t) under.t.push(t); const all = new Shape().add(s), back = under; if (dot(cross(sub(back.t[0][1], back.t[0][0]), sub(back.t[0][2], back.t[0][0])), cross(sub(s.t[0][1], s.t[0][0]), sub(s.t[0][2], s.t[0][0]))) > 0) back.flip();
  all.add(back); const mid = mul(a.reduce(add, [0, 0, 0]), 1 / a.length); for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length, e = new Shape().quad(a[i], a[j], b[j], b[i]); all.add(e.facing(sub(a[i], mid))); } return all;
}
function gridNormals(rows) { const m = rows.length, n = rows[0].length; return rows.map((r, i) => r.map((_, j) => unit(cross(sub(rows[Math.min(m - 1, i + 1)][j], rows[Math.max(0, i - 1)][j]), sub(r[Math.min(n - 1, j + 1)], r[Math.max(0, j - 1)]))))); }

// ---- contract parts ----------------------------------------------------------------------------------------------------
// uv: (point, normal of the face) -> [u, v], for triangles that bring none of their own.
function part(name, material, shape, { crease = 35, uv = p => [p[0], p[2]], parent = 'body', ...rest } = {}) {
  const limit = Math.cos(crease * RAD), at = new Map(), made = new Map(), out = { name, parent, material, positions: [], normals: [], uvs: [], indices: [], ...rest }, faces = [], key = p => `${Math.round(p[0] * 1e6)},${Math.round(p[1] * 1e6)},${Math.round(p[2] * 1e6)}`;
  for (const t of (Array.isArray(shape) ? new Shape().add(shape) : shape).t) {
    const g = cross(sub(t[1], t[0]), sub(t[2], t[0])), l = len(g); if (!(l > 1e-10)) continue; const f = { t, n: mul(g, 1 / l), k: [key(t[0]), key(t[1]), key(t[2])] }; if (f.k[0] === f.k[1] || f.k[1] === f.k[2] || f.k[0] === f.k[2]) continue; faces.push(f);
    for (let i = 0; i < 3; i++) { const e = unit(sub(t[(i + 1) % 3], t[i])), h = unit(sub(t[(i + 2) % 3], t[i])), w = Math.acos(clamp(dot(e, h), -1, 1)); if (!at.has(f.k[i])) at.set(f.k[i], []); at.get(f.k[i]).push([f.n, w]); }
  }
  for (const f of faces) for (let i = 0; i < 3; i++) {
    const n = [0, 0, 0]; for (const [q, w] of at.get(f.k[i])) if (dot(q, f.n) > limit) { n[0] += q[0] * w; n[1] += q[1] * w; n[2] += q[2] * w; }
    const N = unit(n), T = f.t[3 + i] || uv(f.t[i], f.n), id = `${f.k[i]}|${N.map(v => Math.round(v * 400))}|${T.map(v => Math.round(v * 1e5))}`; let v = made.get(id);
    if (v === undefined) { made.set(id, v = out.positions.length / 3); out.positions.push(...f.t[i]); out.normals.push(...N); out.uvs.push(...T); } out.indices.push(v);
  }
  return out;
}
const count = parts => parts.reduce((s, p) => s + p.indices.length / 3, 0);

// ---- laying things on another surface -------------------------------------------------------------------------------------
// Finds where a ray meets a set of parts. Triangles are sorted into cells, so thousands of rays are quick.
class Skin {
  constructor(parts, cell = 0.08) {
    this.c = cell; this.cells = new Map(); this.tri = [];
    for (const p of parts) for (let t = 0; t < p.indices.length; t += 3) {
      const v = [0, 1, 2].map(k => { const i = 3 * p.indices[t + k]; return [p.positions[i], p.positions[i + 1], p.positions[i + 2]]; }), id = this.tri.push({ v, part: p }) - 1, lo = [0, 1, 2].map(k => Math.floor(Math.min(v[0][k], v[1][k], v[2][k]) / cell)), hi = [0, 1, 2].map(k => Math.floor(Math.max(v[0][k], v[1][k], v[2][k]) / cell));
      for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const k = (x + 200) * 160000 + (y + 200) * 400 + z + 200; let a = this.cells.get(k); if (!a) this.cells.set(k, a = []); a.push(id); }
    }
  }
  // The nearest hit in front of `from` along `dir`: { d, p, n, part }, or null. ok(hit) can refuse hits.
  hit(from, dir, { far = 6, ok } = {}) {
    const D = unit(dir), seen = new Set(), step = this.c * 0.5; let best = null;
    for (let s = 0; s <= far; s += step) {
      const q = [0, 1, 2].map(k => Math.floor((from[k] + D[k] * s) / this.c));
      for (let x = q[0] - 1; x <= q[0] + 1; x++) for (let y = q[1] - 1; y <= q[1] + 1; y++) for (let z = q[2] - 1; z <= q[2] + 1; z++) {
        const k = (x + 200) * 160000 + (y + 200) * 400 + z + 200; if (seen.has(k)) continue; seen.add(k); const a = this.cells.get(k); if (!a) continue;
        for (const id of a) { const { v, part: P } = this.tri[id], e = sub(v[1], v[0]), f = sub(v[2], v[0]), h = cross(D, f), det = dot(e, h); if (Math.abs(det) < 1e-14) continue; const w = sub(from, v[0]), a1 = dot(w, h) / det; if (a1 < -1e-6 || a1 > 1 + 1e-6) continue; const g = cross(w, e), b1 = dot(D, g) / det; if (b1 < -1e-6 || a1 + b1 > 1 + 1e-6) continue; const d = dot(f, g) / det; if (d < 1e-6 || d > far || best && d >= best.d) continue; const n = unit(cross(e, f)), hit = { d, p: add(from, mul(D, d)), n, part: P }; if (!ok || ok(hit)) best = hit; }
      }
      if (best && best.d < s - 2 * this.c) break;
    }
    return best;
  }
}

module.exports = { RAD, TAU, add, sub, mul, dot, cross, len, unit, lerp, mix, clamp, smooth, range, Shape, move, scale, mirror, turn, chain, frame, circle, roundRect, ccw, inset, rounded, curve, triangles, flatCut, loft, plate, box, lathe, tube, sheet, gridNormals, part, count, Skin };
