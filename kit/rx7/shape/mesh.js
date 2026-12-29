// Turns a closed line on the skin into a panel: an even net of triangles that ends exactly on the line, with the true normals of the skin,
// and a rounded edge that folds inwards. Panels are made for the left half of the car and mirrored.
'use strict';
const { sub, add, dot, cross, unit, mix } = require('./maths.js'), { facing, uv } = require('./sheet.js');

// ---- triangles inside a flat outline: Delaunay net of the outline's points and an even grid ----
function inside(loops, x, y) { let c = false; for (const p of loops) for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }
function delaunay(pts) { // pts: [x, y]. Points are added one by one; returns triangles as index triples, counter-clockwise
  const n = pts.length; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const d = Math.max(x1 - x0, y1 - y0) * 20, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, X = new Float64Array(n + 3), Y = new Float64Array(n + 3);
  for (let i = 0; i < n; i++) { const a = Math.sin(i * 12.9898) * 43758.5453, b = Math.sin(i * 78.233) * 12543.123; X[i] = pts[i][0] + (a - Math.floor(a) - 0.5) * 2e-7; Y[i] = pts[i][1] + (b - Math.floor(b) - 0.5) * 2e-7; }
  X[n] = cx - d; Y[n] = cy - d; X[n + 1] = cx + d; Y[n + 1] = cy - d; X[n + 2] = cx; Y[n + 2] = cy + d;
  const T = [[n, n + 1, n + 2]], A = [[-1, -1, -1]], alive = [true]; let last = 0; // A[t][i]: neighbour across the edge i, i + 1
  const turn = (a, b, x, y) => (X[b] - X[a]) * (y - Y[a]) - (Y[b] - Y[a]) * (x - X[a]);
  const inCircle = (t, x, y) => { const [a, b, c] = T[t], ax = X[a] - x, ay = Y[a] - y, bx = X[b] - x, by = Y[b] - y, dx = X[c] - x, dy = Y[c] - y; return (ax * ax + ay * ay) * (bx * dy - dx * by) - (bx * bx + by * by) * (ax * dy - dx * ay) + (dx * dx + dy * dy) * (ax * by - bx * ay) > 0; };
  const cell = Math.sqrt((x1 - x0) * (y1 - y0) / n) * 4 || 1, order = [...Array(n).keys()].sort((a, b) => { const p = Math.floor((X[a] - x0) / cell), q = Math.floor((X[b] - x0) / cell); return p - q || (p & 1 ? Y[b] - Y[a] : Y[a] - Y[b]); });
  for (const i of order) {
    const x = X[i], y = Y[i]; let t = last, guard = 0; while (!alive[t]) t--; walk: for (;;) { if (guard++ > 1e5) throw new Error('lost in the net'); const v = T[t]; for (let e = 0; e < 3; e++) if (turn(v[e], v[(e + 1) % 3], x, y) < 0) { t = A[t][e]; continue walk; } break; }
    const bad = [t], isBad = new Set(bad), rim = []; for (let q = 0; q < bad.length; q++) for (let e = 0; e < 3; e++) { const m = A[bad[q]][e]; if (m >= 0 && isBad.has(m)) continue; if (m >= 0 && inCircle(m, x, y)) { bad.push(m); isBad.add(m); } else rim.push([T[bad[q]][e], T[bad[q]][(e + 1) % 3], m]); }
    const real = rim.filter(r => !isBad.has(r[2])), from = new Map(), made = []; for (const b of bad) alive[b] = false;
    for (const [a, b, m] of real) { const k = T.length; T.push([a, b, i]); A.push([m, -1, -1]); alive.push(true); made.push(k); from.set(a, k); if (m >= 0) for (let e = 0; e < 3; e++) if (T[m][e] === b && T[m][(e + 1) % 3] === a) A[m][e] = k; }
    for (const k of made) { const next = from.get(T[k][1]); A[k][1] = next; A[next][2] = k; } last = T.length - 1;
  }
  return T.filter((t, k) => alive[k] && t[0] < n && t[1] < n && t[2] < n);
}
// A point that lies close beside a long edge of the outline draws the net round that edge: the triangle there reaches over the outline, is thrown away,
// and a three-cornered hole stays open in the skin. So every edge of the outline that the net has left out is put back: the triangles it cuts
// make room for new ones on both of its sides. Where two outlines cross each other that cannot be done, and the net stays as it is.
function keepEdges(pts, triangles, ids) {
  const turn = (a, b, c) => (pts[b][0] - pts[a][0]) * (pts[c][1] - pts[a][1]) - (pts[b][1] - pts[a][1]) * (pts[c][0] - pts[a][0]), cuts = (a, b, c, d) => a !== c && a !== d && b !== c && b !== d && turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;
  const round = (a, b, c, d) => { const [p, q, r] = [a, b, c].map(i => [pts[i][0] - pts[d][0], pts[i][1] - pts[d][1]]), l = ([x, y]) => x * x + y * y; return l(p) * (q[0] * r[1] - r[0] * q[1]) - l(q) * (p[0] * r[1] - r[0] * p[1]) + l(r) * (p[0] * q[1] - q[0] * p[1]) > 0; };
  const outline = ids.flatMap(l => l.map((a, i) => [a, l[(i + 1) % l.length]])), has = new Set(triangles.flatMap(t => t.map((a, e) => a + ' ' + t[(e + 1) % 3])));
  let T = triangles; for (const [a, b] of outline) {
    if (a === b || has.has(a + ' ' + b) || has.has(b + ' ' + a) || outline.some(([c, d]) => cuts(a, b, c, d))) continue;
    const cut = new Set(T.filter(t => t.some((c, e) => cuts(a, b, c, t[(e + 1) % 3])))), next = new Map(), sides = new Set([...cut].flatMap(t => t.map((c, e) => c + ' ' + t[(e + 1) % 3]))); let simple = cut.size > 1;
    for (const t of cut) t.forEach((c, e) => { const d = t[(e + 1) % 3]; if (sides.has(d + ' ' + c)) return; if (next.has(c)) simple = false; next.set(c, d); });
    const way = (from, to) => { const l = [from]; while (l.at(-1) !== to && l.length <= next.size) l.push(next.get(l.at(-1))); return l; }, up = simple && next.has(a) && next.has(b) ? [way(a, b), way(b, a)] : []; if (!up.length || up[0].length + up[1].length - 2 !== next.size) continue;
    const made = [], fan = l => { if (l.length < 3) return; const p = l[0], q = l.at(-1); let k = 1; for (let i = 2; i < l.length - 1; i++) if (turn(p, l[k], q) <= 0 || turn(p, l[i], q) > 0 && round(p, l[k], q, l[i])) k = i; made.push([p, l[k], q]); fan(l.slice(0, k + 1)); fan(l.slice(k)); };
    up.forEach(fan); if (made.some(t => turn(...t) <= 0)) continue; T = T.filter(t => !cut.has(t)).concat(made); has.clear(); for (const t of T) t.forEach((c, e) => has.add(c + ' ' + t[(e + 1) % 3]));
  }
  return T;
}
// loops: outlines (first the outer one, then holes) as [x, y]; h: wanted size of a triangle. Returns { points, triangles, loops: indices of the outlines }.
// `fixed`: points that must be in the net, for example along a sharp edge in the skin.
function fill(loops, h, fixed = []) {
  const pts = [], ids = loops.map(l => l.map(p => pts.push(p) - 1)); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of loops[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const cell = h, key = (x, y) => Math.floor(x / cell) * 100003 + Math.floor(y / cell), grid = new Map(), put = p => { const k = key(...p); (grid.get(k) || grid.set(k, []).get(k)).push(p); };
  for (const l of loops) l.forEach((p, i) => { const q = l[(i + 1) % l.length], m = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / (h * 0.3))); for (let k = 0; k < m; k++) put([mix(p[0], q[0], k / m), mix(p[1], q[1], k / m)]); });
  const free = (x, y, r) => { const a = Math.floor(x / cell), b = Math.floor(y / cell); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of grid.get((a + i) * 100003 + b + j) || []) if ((p[0] - x) ** 2 + (p[1] - y) ** 2 < r * r) return false; return true; };
  for (const p of fixed) if (free(p[0], p[1], p[2] || h * 0.3) && inside(loops, p[0], p[1])) { pts.push([p[0], p[1]]); put(p); }
  let row = 0; for (let y = y0; y <= y1; y += h * 0.866, row++) for (let x = x0 + (row & 1) * h / 2; x <= x1; x += h) if (free(x, y, h * 0.6) && inside(loops, x, y)) pts.push([x, y]);
  const triangles = keepEdges(pts, delaunay(pts), ids).filter(([a, b, c]) => { const u = pts[a], v = pts[b], w = pts[c]; return Math.abs((v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0])) > 1e-9 && inside(loops, (u[0] + v[0] + w[0]) / 3, (u[1] + v[1] + w[1]) / 3); });
  return { points: pts, triangles, loops: ids };
}

// ---- lines in space ----
const length = (p, closed) => { let l = 0; for (let i = closed ? 0 : 1; i < p.length; i++) l += Math.hypot(...sub(p[i], p[(i - 1 + p.length) % p.length])); return l; };
function evenly(p, h, closed = true) { // the same line with points h apart, corners sharper than 35 degrees kept
  const n = p.length, stop = []; for (let i = 0; i < n; i++) { if (!closed && (i === 0 || i === n - 1)) { stop.push(i); continue; } const a = unit(sub(p[i], p[(i - 1 + n) % n])), b = unit(sub(p[(i + 1) % n], p[i])); if (dot(a, b) < 0.82) stop.push(i); }
  if (!stop.length) stop.push(0); const out = [], legs = closed ? stop.length : stop.length - 1;
  for (let s = 0; s < legs; s++) {
    const a = stop[s]; let b = stop[(s + 1) % stop.length]; if (closed && b <= a) b += n; const leg = []; for (let i = a; i <= b; i++) leg.push(p[i % n]);
    const l = length(leg), m = Math.max(1, Math.round(l / h)); let i = 1, run = 0; for (let k = 0; k < m; k++) { const want = l * k / m; while (i < leg.length - 1 && run + Math.hypot(...sub(leg[i], leg[i - 1])) < want) { run += Math.hypot(...sub(leg[i], leg[i - 1])); i++; } const d = Math.hypot(...sub(leg[i], leg[i - 1])) || 1; out.push(add(leg[i - 1], sub(leg[i], leg[i - 1]), Math.min(1, (want - run) / d))); }
  }
  if (!closed) out.push(p[n - 1]); return out;
}

// ---- parts ----
// Collects triangles with a normal and a paint view for each point. `view` null: every triangle takes the view it faces most.
class Part {
  constructor(name, material, { view = null, uvOf = null, ...more } = {}) { this.name = name; this.material = material; this.more = more; this.view = view; this.uvOf = uvOf; this.P = []; this.N = []; this.T = []; }
  add(p, n) { this.P.push(p); this.N.push(n); return this.P.length - 1; }
  tri(a, b, c) { this.T.push([a, b, c]); }
  quad(a, b, c, d) { this.T.push([a, b, c], [a, c, d]); }
  // Strip between two rows of points. The outside is where the first row's normal looks; the winding follows it.
  strip(a, b, closed) { const n = a.length; for (let i = 0; i < (closed ? n : n - 1); i++) { const j = (i + 1) % n; for (const t of [[a[i], a[j], b[j]], [a[i], b[j], b[i]]]) this.facing(...t); } }
  // `like`: points whose normals choose the view of the paint sheet, in place of the triangle's own (see panels.js, round edges).
  facing(a, b, c, like) { const { P, N } = this, m = cross(sub(P[b], P[a]), sub(P[c], P[a])); if (Math.hypot(...m) < 1e-10) return; const s = dot(m, add(add(N[a], N[b]), N[c])); const t = s >= 0 ? [a, b, c] : [a, c, b]; if (like) t.like = like; this.T.push(t); }
  export(side = 1) { // side -1: the mirrored copy for the right half
    const o = { name: this.name + (side > 0 ? '_L' : '_R'), parent: 'body', material: this.material, positions: [], normals: [], uvs: [], indices: [], ...this.more }, seen = new Map(), { P, N } = this;
    for (const t of this.T) {
      let v = 0; if (this.material === 'paint') { const low = t.reduce((q, a) => q + P[a][1], 0) / 3 < 0.27, m = [0, 1, 2].map(k => (t.like || t).reduce((q, a) => q + N[a][k], 0) * (k ? 1 : side)); v = typeof this.view === 'function' ? this.view(m, t.map(a => P[a])) || facing(m, low) : this.view || facing(m, low); if (v === 'left' && side < 0) v = 'right'; }
      const r = t.map(a => { const key = v ? v + a : a; let i = seen.get(key); if (i === undefined) { i = o.positions.length / 3; seen.set(key, i); const p = P[a], q = [p[0] * side, p[1], p[2]]; o.positions.push(...q); o.normals.push(N[a][0] * side, N[a][1], N[a][2]); o.uvs.push(...(v ? uv(v, ...q) : this.uvOf ? this.uvOf(q) : [q[2], q[1]])); } return i; });
      o.indices.push(...(side > 0 ? r : [r[0], r[2], r[1]]));
    }
    return o;
  }
  both() { return this.T.length ? [this.export(1), this.export(-1)] : []; }
}
module.exports = { fill, inside, evenly, length, Part };
