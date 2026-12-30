// Mesh tools for the skin of the Boss 427: panels cut out of a smooth surface along an outline.
// The light on a cut panel must stay the light of the whole surface, so every corner carries the normal of the surface itself:
// a lit point is [x, y, z, nx, ny, nz]. body.js `add` keeps these normals. Plain points of three numbers may stand next to them.
'use strict';
const S = require('../delorean/textures/shapes');
const { Shape, triangles, cross, sub, unit, dot } = S;

// A smooth curve through rows [t, a, b, ...]: bends evenly (natural cubic), straight on beyond both ends. Returns t => [a, b, ...].
function spline(rows) {
  const n = rows.length, T = rows.map(r => r[0]), K = rows[0].length - 1, M = [];
  for (let k = 1; k <= K; k++) {
    const a = new Float64Array(n), b = new Float64Array(n).fill(1), c = new Float64Array(n), d = new Float64Array(n), m = new Float64Array(n);
    for (let i = 1; i < n - 1; i++) {
      const h = T[i] - T[i - 1], g = T[i + 1] - T[i];
      a[i] = h; b[i] = 2 * (h + g); c[i] = g; d[i] = 6 * ((rows[i + 1][k] - rows[i][k]) / g - (rows[i][k] - rows[i - 1][k]) / h);
    }
    for (let i = 1; i < n; i++) { const w = a[i] / b[i - 1]; b[i] -= w * c[i - 1]; d[i] -= w * d[i - 1]; }
    m[n - 1] = d[n - 1] / b[n - 1];
    for (let i = n - 2; i >= 0; i--) m[i] = (d[i] - c[i] * m[i + 1]) / b[i];
    M.push(m);
  }
  const at = t => {
    let i = 0;
    if (t >= T[n - 1]) i = n - 2; else { let lo = 0, hi = n - 1; while (hi - lo > 1) { const q = (lo + hi) >> 1; if (T[q] <= t) lo = q; else hi = q; } i = lo; }
    const h = T[i + 1] - T[i], u = (t - T[i]) / h, w = 1 - u;
    return M.map((m, j) => {
      const A = rows[i][j + 1], B = rows[i + 1][j + 1];
      if (u < 0) return A + u * (B - A - h * h * (2 * m[i] + m[i + 1]) / 6);
      if (u > 1) return B + (u - 1) * (B - A + h * h * (m[i] + 2 * m[i + 1]) / 6);
      return w * A + u * B + h * h / 6 * ((w ** 3 - w) * m[i] + (u ** 3 - u) * m[i + 1]);
    });
  };
  at.from = T[0]; at.to = T[n - 1];
  return at;
}
// Points at even distances along a polyline, `n` of them, both ends kept.
function even(points, n, closed = false) {
  const p = closed ? [...points, points[0]] : points, run = [0];
  for (let i = 1; i < p.length; i++) run.push(run[i - 1] + Math.hypot(...p[i].map((v, k) => v - p[i - 1][k])));
  const all = run.at(-1), out = [], m = closed ? n : n - 1;
  for (let i = 0, j = 1; i < n; i++) {
    const s = all * i / m;
    while (j < p.length - 1 && run[j] < s) j++;
    const t = (s - run[j - 1]) / (run[j] - run[j - 1] || 1);
    out.push(p[j - 1].map((v, k) => v + (p[j][k] - v) * t));
  }
  return out;
}

// What is left of closed lines (outlines one way round, holes the other way) on one side of the line "coordinate k = v".
function half(loops, k, v, above) {
  const side = p => { const d = p[k] - v; return (Math.abs(d) < 1e-9 ? 1e-9 : d) * (above ? 1 : -1); }, out = [], chains = [];
  for (const poly of loops) {
    const n = poly.length, mine = []; let now = null, any = false, all = true;
    for (let i = 0; i < n; i++) {
      const a = poly[i], b = poly[(i + 1) % n], da = side(a), db = side(b);
      if (da > 0) { any = true; if (!now) { now = { pts: [] }; mine.push(now); } now.pts.push(a); } else all = false;
      if (da > 0 !== db > 0) {
        const t = da / (da - db), q = a.map((x, j) => x + (b[j] - x) * t); q[k] = v;
        if (da > 0) { now.pts.push(q); now.end = q; now = null; } else { now = { pts: [q], start: q }; mine.push(now); }
      }
    }
    if (all) { out.push(poly); continue; }
    if (!any) continue;
    // The walk began inside a piece: its first and last part belong together.
    if (now && !now.end && mine[0] !== now) { const f = mine.shift(); now.pts.push(...f.pts); now.end = f.end; }
    chains.push(...mine);
  }
  // Along the cut the pieces lie between the first and second crossing, the third and fourth, and so on.
  const j = 1 - k, ends = chains.flatMap(c => [{ c, at: c.start[j], start: true }, { c, at: c.end[j] }]).sort((p, q) => p.at - q.at), mate = new Map();
  for (let i = 0; i + 1 < ends.length; i += 2) { mate.set(ends[i], ends[i + 1]); mate.set(ends[i + 1], ends[i]); }
  const used = new Set();
  for (const c of chains) {
    if (used.has(c)) continue;
    const loop = []; let q = c;
    while (q && !used.has(q)) { used.add(q); loop.push(...q.pts); const next = mate.get(ends.find(e => e.c === q && !e.start)); q = next && next.start ? next.c : null; }
    if (loop.length > 2) out.push(loop);
  }
  return out;
}
const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const within = (q, p) => { let c = false; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if (a[1] > q[1] !== b[1] > q[1] && q[0] < (b[0] - a[0]) * (q[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }); return c; };
// A hole that lies whole inside one cell is joined to the line round it.
function whole(loops) {
  const outer = loops.filter(p => area(p) > 0);
  for (const h of loops) if (area(h) < 0) { const i = outer.findIndex(p => within(h[0], p)); if (i >= 0) outer[i] = bridge(outer[i], h); }
  return outer;
}
const tidy = poly => poly.filter((p, i) => { const q = poly[(i + poly.length - 1) % poly.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 2e-6; });

// Fills an outline [[u, v], ...] with a net of the lines us and vs and lifts it onto a surface: at(u, v) gives the point.
// All points of the outline stay corners of the mesh, so two panels that share a piece of outline meet exactly.
//   out: direction, or function of the point, that says which side is the outside      off: moves the skin along its normal (minus is inwards)
//   holes: outlines that are left open
function fill(outline, us, vs, at, { out, off = 0, holes = [], e = 1e-4 } = {}) {
  const seen = new Map(), shape = new Shape();
  const lit = ([u, v]) => {
    const key = Math.round(u * 1e7) + ',' + Math.round(v * 1e7); let p = seen.get(key);
    if (!p) {
      const o = at(u, v), a = sub(at(u + e, v), at(u - e, v)), b = sub(at(u, v + e), at(u, v - e)); let n = unit(cross(a, b));
      if (dot(n, typeof out === 'function' ? out(o) : out) < 0) n = n.map(x => -x);
      seen.set(key, p = [o[0] + n[0] * off, o[1] + n[1] * off, o[2] + n[2] * off, ...n]);
    }
    return p;
  };
  const loops = [S.ccw(outline), ...holes.map(h => S.ccw(h).slice().reverse())];
  const cutBy = (list, k, lines) => { // pieces between neighbouring lines
    const res = []; let rest = list;
    for (const v of lines) { res.push(half(rest, k, v, false)); rest = half(rest, k, v, true); }
    res.push(rest); return res;
  };
  for (const strip of cutBy(loops, 0, us)) {
    if (!strip.length) continue;
    for (const cell of cutBy(strip, 1, vs)) for (const piece of whole(cell)) {
      const p = tidy(piece); if (p.length < 3) continue;
      const q = p.map(lit);
      for (const [a, b, c] of p.length === 4 && convex(p) ? short(q) : triangles(p)) {
        const g = cross(sub(q[b], q[a]), sub(q[c], q[a]));
        dot(g, q[a].slice(3)) + dot(g, q[b].slice(3)) + dot(g, q[c].slice(3)) < 0 ? shape.tri(q[a], q[c], q[b]) : shape.tri(q[a], q[b], q[c]);
      }
    }
  }
  return shape;
}
const convex = p => { let s = 0; for (let i = 0; i < 4; i++) { const a = p[i], b = p[(i + 1) % 4], c = p[(i + 2) % 4], k = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); if (Math.abs(k) < 1e-12) return false; if (s && Math.sign(k) !== s) return false; s = Math.sign(k); } return true; };
const short = q => S.len(sub(q[0], q[2])) <= S.len(sub(q[1], q[3])) ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]];
// Joins a hole to the outline with a cut of no width, so one closed line runs round both.
function bridge(outer, hole) {
  const h = S.ccw(hole).slice().reverse(), o = S.ccw(outer); let best = [9, 0, 0];
  o.forEach((p, i) => h.forEach((q, j) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < best[0]) best = [d, i, j]; }));
  const [, i, j] = best;
  return [...o.slice(0, i + 1), ...h.slice(j), ...h.slice(0, j + 1), ...o.slice(i)];
}
// A lit skin over rows of points of one surface; normals come from the net itself.
function net(rows, out, { closed = false } = {}) {
  const m = rows.length, n = rows[0].length, s = new Shape(), side = typeof out === 'function' ? out : () => out;
  const N = rows.map((r, i) => r.map((p, j) => {
    const a = sub(rows[Math.min(m - 1, i + 1)][j], rows[Math.max(0, i - 1)][j]), b = closed ? sub(r[(j + 1) % n], r[(j + n - 1) % n]) : sub(r[Math.min(n - 1, j + 1)], r[Math.max(0, j - 1)]), k = unit(cross(a, b));
    return dot(k, side(p)) < 0 ? k.map(x => -x) : k;
  }));
  const L = rows.map((r, i) => r.map((p, j) => [p[0], p[1], p[2], ...N[i][j]]));
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < (closed ? n : n - 1); j++) {
    const q = [L[i][j], L[i][(j + 1) % n], L[i + 1][(j + 1) % n], L[i + 1][j]];
    for (const [a, b, c] of short(q)) { const g = cross(sub(q[b], q[a]), sub(q[c], q[a])); if (S.len(g) < 1e-12) continue; dot(g, q[a].slice(3)) + dot(g, q[c].slice(3)) < 0 ? s.tri(q[a], q[c], q[b]) : s.tri(q[a], q[b], q[c]); }
  }
  return s;
}
// The points of a net moved along its normals; far(row, column) says how far (minus is inwards).
function shifted(rows, out, far) {
  const m = rows.length, n = rows[0].length, side = typeof out === 'function' ? out : () => out;
  return rows.map((r, i) => r.map((p, j) => { let k = unit(cross(sub(rows[Math.min(m - 1, i + 1)][j], rows[Math.max(0, i - 1)][j]), sub(r[Math.min(n - 1, j + 1)], r[Math.max(0, j - 1)]))); if (dot(k, side(p)) < 0) k = k.map(x => -x); const d = far(i, j); return p.map((v, q) => v + k[q] * d); }));
}
// The same skin seen from its other side.
const turned = shape => { const o = new Shape(), n = p => p.length > 3 ? [p[0], p[1], p[2], -p[3], -p[4], -p[5]] : p; o.t = shape.t.map(([a, b, c, p, q, r]) => [n(a), n(c), n(b), p, r, q]); return o; };
// The strip of an edge: between a line and the same line moved. Hard edges, so no normals of the skin.
function strip(a, b, out, closed = false) {
  const s = new Shape(), n = a.length, P = p => p.slice(0, 3);
  for (let i = 0; i < (closed ? n : n - 1); i++) { const j = (i + 1) % n, e = new Shape().quad(P(a[i]), P(a[j]), P(b[j]), P(b[i])); s.add(e.facing(typeof out === 'function' ? out(P(a[i])) : out)); }
  return s;
}
// Fills a nearly flat closed line of points in space.
function flat(ring, out) {
  const mid = ring.reduce(S.add, [0, 0, 0]).map(v => v / ring.length), s = new Shape();
  ring.forEach((p, i) => { s.add(new Shape().tri(mid, p, ring[(i + 1) % ring.length]).facing(out)); });
  return s;
}
const mirrorPoint = p => p.length > 3 ? [-p[0], p[1], p[2], -p[3], p[4], p[5]] : [-p[0], p[1], p[2]];
const mirrored = shape => { const o = new Shape(); o.t = (Array.isArray(shape) ? new Shape().add(shape) : shape).t.map(([a, b, c, p, q, r]) => [mirrorPoint(a), mirrorPoint(c), mirrorPoint(b), p, r, q]); return o; };

// A contract part out of a shape whose points may carry normals. Points without one get theirs from the faces round them, like S.part does.
function part(name, material, shape, { crease = 48, uv = p => [p[0], p[2]], parent = 'body', ...rest } = {}) {
  const all = Array.isArray(shape) ? new Shape().add(shape) : shape, lit = new Shape(), bare = new Shape();
  for (const t of all.t) (t[0].length > 3 && t[1].length > 3 && t[2].length > 3 ? lit : bare).t.push(t);
  if (bare.t.length) for (const t of bare.t) for (let i = 0; i < 3; i++) if (t[i].length > 3) t[i] = t[i].slice(0, 3);
  const out = bare.t.length ? S.part(name, material, bare, { crease, uv, parent, ...rest }) : { name, parent, material, positions: [], normals: [], uvs: [], indices: [], ...rest };
  const made = new Map();
  for (const t of lit.t) {
    const g = cross(sub(t[1], t[0]), sub(t[2], t[0])); if (!(S.len(g) > 1e-11)) continue; const f = unit(g);
    for (let i = 0; i < 3; i++) {
      const p = t[i], T = t[3 + i] || uv(p.slice(0, 3), f), key = p.map((v, k) => Math.round(v * (k < 3 ? 1e6 : 400))).join() + '|' + T.map(v => Math.round(v * 1e5)); let v = made.get(key);
      if (v === undefined) { made.set(key, v = out.positions.length / 3); out.positions.push(p[0], p[1], p[2]); out.normals.push(...unit(p.slice(3, 6))); out.uvs.push(...T); }
      out.indices.push(v);
    }
  }
  return out;
}
module.exports = { spline, even, half, fill, net, strip, bridge, flat, turned, shifted, mirrorPoint, mirrored, part };
