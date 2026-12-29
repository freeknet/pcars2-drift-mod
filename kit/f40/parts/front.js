// F40 drift kit, front: one-piece splitter that folds up into low end plates, air dam with a wide mouth, one canard per side. Fittings: two stays with
// turnbuckles and a fence per side, wire mesh with blades, frame round the stock mouth, brake duct plate, tow strap, quick-release pins, screws.
// Original shapes. The small mesh kit at the top is exported as `kit` and shared with skirts.js, roof.js and build-kit.js.
'use strict';

// ---------- vectors ----------
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], sub = (a, b) => add(a, b, -1);
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(...a), norm = a => mul(a, 1 / (len(a) || 1)), lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// ---------- triangles to contract part ----------
const quad = (a, b, c, d) => len(sub(a, c)) <= len(sub(b, d)) ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]];
const flip = tris => tris.map(([a, b, c]) => [a, c, b]);
const mirror = tris => tris.map(([a, b, c]) => [a, c, b].map(p => [-p[0], p[1], p[2]]));
// Make a closed solid face outwards. Also right for a half solid that is open on the plane x = 0.
const solid = tris => tris.reduce((v, [a, b, c]) => v + dot(a, cross(b, c)), 0) < 0 ? flip(tris) : tris;

// Weld, weight normals by face area (flat panels stay flat, bevels shade round), split above `crease` degrees,
// and give each smooth group its own planar UVs at 1 unit per metre, u along the car where possible.
// `whole` gives all of it one set of UVs: for metal and plastic, whose texture is one plain spot. That splits fewer vertices.
function part(name, material, tris, crease = 50, whole = false) {
  const id = p => p.map(v => Math.round(v * 1e5)).join(), T = [], at = new Map();
  for (const t of tris) {
    const k = t.map(id), n = cross(sub(t[1], t[0]), sub(t[2], t[0])), area = len(n);
    if (area < 1e-9 || k[0] === k[1] || k[1] === k[2] || k[0] === k[2]) continue;
    const f = { t, k, area, n: norm(n), group: -1 };
    f.ang = t.map((p, i) => Math.acos(Math.max(-1, Math.min(1, dot(norm(sub(t[(i + 1) % 3], p)), norm(sub(t[(i + 2) % 3], p)))))));
    T.push(f); k.forEach((key, i) => { if (!at.has(key)) at.set(key, []); at.get(key).push([f, f.ang[i]]); });
  }
  const cos = Math.cos(crease * Math.PI / 180), frames = []; if (whole) { frames.push([[0.2, 0, 1], [0.5, 1, 0]]); for (const f of T) f.group = 0; }
  for (const seed of [...T].sort((a, b) => b.area - a.area)) {
    if (seed.group >= 0) continue;
    seed.group = frames.length; let sum = [0, 0, 0]; const todo = [seed];
    while (todo.length) {
      const f = todo.pop(); sum = add(sum, f.n, f.area);
      for (const key of f.k) for (const [g] of at.get(key)) if (g.group < 0 && dot(g.n, f.n) > 0.9 && dot(g.n, seed.n) > 0.64) { g.group = seed.group; todo.push(g); }
    }
    const n = norm(sum), ref = Math.abs(n[2]) < 0.8 ? [0, 0, 1] : [1, 0, 0], u = norm(add(ref, n, -dot(ref, n)));
    let v = cross(n, u); if (v[1] < -1e-6 || (Math.abs(v[1]) <= 1e-6 && v[0] < 0)) v = mul(v, -1);
    frames.push([u, v]);
  }
  const out = { name, parent: 'body', material, positions: [], normals: [], uvs: [], indices: [] }, seen = new Map();
  for (const f of T) f.t.forEach((p, i) => {
    let n = [0, 0, 0]; for (const [g, w] of at.get(f.k[i])) if (dot(g.n, f.n) > cos) n = add(n, g.n, g.area * w);
    n = norm(n); const uv = frames[f.group].map(a => dot(a, p)), key = f.k[i] + '|' + n.map(v => Math.round(v * 500)) + '|' + f.group;
    if (!seen.has(key)) { seen.set(key, out.positions.length / 3); out.positions.push(...p); out.normals.push(...n); out.uvs.push(...uv); }
    out.indices.push(seen.get(key));
  });
  return out;
}
// Exact mirror image of a finished part.
function mirrorPart(p, name) {
  const fx = a => a.map((v, i) => i % 3 ? v : -v), indices = [];
  for (let i = 0; i < p.indices.length; i += 3) indices.push(p.indices[i], p.indices[i + 2], p.indices[i + 1]);
  return { ...p, name, positions: fx(p.positions), normals: fx(p.normals), uvs: [...p.uvs], indices };
}

// ---------- shapes ----------
// Chamfer the inner corners of a 2D profile: each becomes two points, r from the corner.
const chamfer = (pts, r) => pts.flatMap((p, i) => {
  if (!i || i === pts.length - 1) return [p];
  const q = [pts[i - 1], pts[i + 1]].map(o => lerp(p, o, Math.min(0.45, r / Math.hypot(o[0] - p[0], o[1] - p[1])))); return q;
});
// Plan path [x, z] to frames: place(d, y) gives the car-space point d metres outside the path at height y.
// The last frame points straight sideways, so rear edges are square.
function frames(path) {
  const dir = path.slice(1).map((p, i) => { const dx = p[0] - path[i][0], dz = p[1] - path[i][1], l = Math.hypot(dx, dz); return [dz / l, -dx / l]; });
  return path.map((p, i) => {
    if (i === path.length - 1) return (d, y) => [p[0] + d, y, p[1]];
    let a = dir[Math.max(0, i - 1)], b = dir[Math.min(dir.length - 1, i)]; if (!i && p[0] === 0) a = [-b[0], b[1]];
    const m = [a[0] + b[0], a[1] + b[1]], k = 2 / (m[0] * m[0] + m[1] * m[1]);
    return (d, y) => [p[0] + m[0] * k * d, y, p[1] + m[1] * k * d];
  });
}
// Control sections (same number of points each) to a fine grid. Section corners are rounded over `cut` metres,
// long stretches are divided every `step` metres and bowed outwards by `crown` times their length.
function loft(cols, { cut = 0.012, step = 0.1, crown = 0, round = 1 } = {}) {
  const out = [], last = cols.length - 1, size = (a, b) => a.reduce((s, p, j) => s + len(sub(b[j], p)), 0) / a.length, mix = (a, b, t) => a.map((p, j) => lerp(p, b[j], t));
  for (let k = 0; k <= last; k++) {
    const c = cols[k];
    if (!k || k === last) out.push(c);
    else {
      const a = mix(c, cols[k - 1], Math.min(0.3, cut / size(c, cols[k - 1]))), b = mix(c, cols[k + 1], Math.min(0.3, cut / size(c, cols[k + 1])));
      out.push(a); for (let r = 1; r <= round; r++) { const t = r / (round + 1); out.push(mix(mix(a, c, t), mix(c, b, t), t)); } out.push(b);
    }
    if (k === last) break;
    const a = out[out.length - 1], b = k + 1 === last ? cols[last] : mix(cols[k + 1], c, Math.min(0.3, cut / size(c, cols[k + 1]))), L = size(a, b), n = Math.max(1, Math.round(L / step));
    for (let i = 1; i < n; i++) { const t = i / n; out.push(a.map((p, j) => { const q = lerp(p, b[j], t), dx = b[j][0] - p[0], dz = b[j][2] - p[2], w = 4 * t * (1 - t) * crown; return [q[0] + dz * w, q[1], q[2] - dx * w]; })); }
  }
  return out;
}
// Grid point normals, along cross(d/di, d/dj), stretched at folds so that an offset keeps the panel thickness.
function gridNormals(P) {
  const ni = P.length, nj = P[0].length, cell = [];
  for (let i = 0; i < ni - 1; i++) { cell.push([]); for (let j = 0; j < nj - 1; j++) cell[i].push(norm(cross(sub(P[i + 1][j + 1], P[i][j]), sub(P[i][j + 1], P[i + 1][j])))); }
  return P.map((c, i) => c.map((_, j) => {
    const near = []; for (const a of [i - 1, i]) for (const b of [j - 1, j]) if (cell[a] && cell[a][b]) near.push(cell[a][b]);
    const n = norm(near.reduce((s, v) => add(s, v))); return mul(n, 1 / Math.max(0.75, Math.min(...near.map(v => dot(v, n)))));
  }));
}
// Panel from a grid: `hi` above it, `lo` below, chamfered edges. open0 leaves the i = 0 edge open (centre line).
// `lo` may be a function (i, j), for a panel that gets thinner towards an edge. hole(i, j) cuts out cells and closes the cut with walls,
// unless walls is false: then the caller fills the cut itself.
function slab(P, { hi = 0, lo = 0.008, bevel = 0.0025, open0 = false, hole = () => false, walls = true } = {}) {
  const N = gridNormals(P), ni = P.length - 1, nj = P[0].length - 1, tris = [], depth = typeof lo === 'function' ? lo : () => lo, cut = (i, j) => Math.min(bevel, 0.35 * (hi + depth(i, j)));
  if (open0) N[0] = N[0].map(n => [0, n[1], n[2]]); // keep the open edge on the centre plane
  const inset = (i, j) => { let p = P[i][j]; if (!bevel) return p; const pull = q => { p = add(p, norm(sub(q, P[i][j])), cut(i, j)); }; if (i === ni) pull(P[i - 1][j]); if (!i && !open0) pull(P[1][j]); if (!j) pull(P[i][1]); if (j === nj) pull(P[i][j - 1]); return p; };
  const top = P.map((c, i) => c.map((_, j) => add(inset(i, j), N[i][j], hi))), bot = P.map((c, i) => c.map((_, j) => add(inset(i, j), N[i][j], -depth(i, j))));
  for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) {
    if (!hole(i, j)) { tris.push(...quad(top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]), ...quad(bot[i][j + 1], bot[i + 1][j + 1], bot[i + 1][j], bot[i][j])); continue; }
    if (!walls) continue;
    for (const [a, b, c, d, u, v] of [[i, j, i + 1, j, i, j - 1], [i + 1, j, i + 1, j + 1, i + 1, j], [i + 1, j + 1, i, j + 1, i, j + 1], [i, j + 1, i, j, i - 1, j]]) if (!hole(u, v)) tris.push(...quad(top[a][b], top[c][d], bot[c][d], bot[a][b]));
  }
  const rim = []; for (let i = 0; i <= ni; i++) rim.push([i, 0]); for (let j = 1; j <= nj; j++) rim.push([ni, j]); for (let i = ni - 1; i >= 0; i--) rim.push([i, nj]); if (!open0) for (let j = nj - 1; j >= 0; j--) rim.push([0, j]);
  const rings = [([i, j]) => bot[i][j], ...(bevel ? [([i, j]) => add(P[i][j], N[i][j], cut(i, j) - depth(i, j)), ([i, j]) => add(P[i][j], N[i][j], hi - cut(i, j))] : []), ([i, j]) => top[i][j]];
  for (let k = 0; k + 1 < rim.length; k++) for (let r = 0; r + 1 < rings.length; r++) tris.push(...quad(rings[r](rim[k]), rings[r](rim[k + 1]), rings[r + 1](rim[k + 1]), rings[r + 1](rim[k])));
  return solid(tris);
}
// The same grid as a bare skin without thickness, for places whose back nobody sees.
const sheet = P => { const tris = []; for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j + 1 < P[0].length; j++) tris.push(...quad(P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1])); return tris; };
// Turned shape on the axis p + n: rings [radius, height] listed from the bottom, outwards and up; closed where the radius is 0.
function lathe(p, n, rings, sides = 8, turn = 0) {
  n = norm(n); const a = norm(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), b = cross(n, a), tris = [];
  const at = ([r, h], k) => { const w = (k % sides + turn) / sides * 2 * Math.PI; return add(add(add(p, n, h), a, r * Math.cos(w)), b, r * Math.sin(w)); };
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < sides; k++) tris.push(...quad(at(rings[i], k), at(rings[i], k + 1), at(rings[i + 1], k + 1), at(rings[i + 1], k)));
  return tris;
}
const rod = (a, b, r, sides = 8) => { const l = len(sub(b, a)); return lathe(a, sub(b, a), [[0, 0], [r, 0], [r, l], [0, l]], sides); };
// Dome rivet, 14 mm across. The hidden underside is left open.
const rivet = ({ p, n }) => lathe(p, n, [[0.007, -0.001], [0.0055, 0.003], [0, 0.005]], 8);
// Points along grid row j (moved by v towards row j + 1), every `gap` metres, `end` metres in from both ends.
// `back` puts them on the underside of the panel, facing the other way.
function along(P, j, v, { gap = 0.15, end = 0.018, hi = 0, open0 = false, back = false } = {}) {
  const N = gridNormals(P), pts = P.map(c => lerp(c[j], c[j + 1], v)), s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + len(sub(pts[i], pts[i - 1])));
  const from = open0 ? gap / 2 : end, L = s[s.length - 1] - end - from, n = Math.max(1, Math.round(L / gap));
  return Array.from({ length: n + 1 }, (_, k) => { const d = from + L * k / n; let i = 0; while (i < s.length - 2 && s[i + 1] < d) i++; const t = (d - s[i]) / (s[i + 1] - s[i]), nn = mul(norm(lerp(lerp(N[i][j], N[i][j + 1], v), lerp(N[i + 1][j], N[i + 1][j + 1], v), t)), back ? -1 : 1); return { p: add(lerp(pts[i], pts[i + 1], t), nn, hi), n: nn }; });
}
// Rod with a hex adjuster, lock nuts and an eye bolt at both ends.
function stay(a, b, r = 0.005) {
  const d = norm(sub(b, a)), L = len(sub(b, a)), W = Math.min(0.055, L * 0.28), m = (s, w, R, turn) => lathe(add(a, d, s), d, [[0, 0], [R, 0], [R, w], [0, w]], 6, turn);
  return [...rod(a, b, r), ...m(L * 0.34, W, r * 1.9), ...m(L * 0.34 - 0.009, 0.007, r * 1.7, 0.5), ...m(L * 0.34 + W + 0.002, 0.007, r * 1.7, 0.5)];
}
// Clevis: two ears on a riveted foot, with a cross bolt. `up` is the foot normal, `side` the bolt axis.
function clevis(p, up, side, far = false) {
  up = norm(up); side = norm(add(side, up, -dot(side, up))); const f = cross(up, side), box = (c, x, y, z, bevel) => slab([[-1, -1], [-1, 1], [1, -1], [1, 1]].reduce((g, [i, j]) => { g[(i + 1) / 2].push(add(add(c, side, i * x), f, j * z)); return g; }, [[], []]), { hi: y, lo: 0, bevel: far ? 0 : bevel });
  const out = box(p, 0.016, 0.004, 0.03, 0.0015); if (far) return out;
  for (const s of [-1, 1]) out.push(...solid(lathe(add(add(p, up, 0.016), side, s * 0.0075), mul(side, s), [[0, 0], [0.011, 0], [0.011, 0.0035], [0, 0.0035]], 10)), ...box(add(p, side, s * 0.00925), 0.00175, 0.016, 0.011, 0));
  out.push(...lathe(add(add(p, up, 0.016), side, -0.016), side, [[0, 0], [0.0055, 0], [0.0055, 0.005], [0.0035, 0.005], [0.0035, 0.027], [0.0055, 0.027], [0.0055, 0.032], [0, 0.032]], 6));
  for (const s of [-1, 1]) out.push(...rivet({ p: add(add(p, up, 0.004), f, s * 0.021), n: up }));
  return out;
}

// ---------- details: screws, meshes, frames, cables ----------
// Countersunk screw in a cup washer, 17 mm across, with a hex socket. The hidden underside is left open.
const screw = ({ p, n }, r = 0.0085) => lathe(p, n, [[r, -0.0008], [0.84 * r, 0.0030], [0.36 * r, 0.0021], [0.32 * r, 0.0007], [0, 0.0007]], 8);
// Hex bolt on a round washer, for brackets.
const bolt = ({ p, n }, r = 0.0055) => [...lathe(p, n, [[1.7 * r, -0.001], [1.7 * r, 0.0012], [1.1 * r, 0.0014]], 10), ...lathe(p, n, [[r, 0.0012], [r, 0.0048], [0.8 * r, 0.006], [0, 0.006]], 6)];
// The point of a grid row j + v where the car axis `axis` (0 x, 1 y, 2 z) has the value `at`, with the outward normal; `hi` metres above the grid.
function pick(P, axis, at, j, v = 0, hi = 0) {
  const row = P.map(c => lerp(c[j], c[j + 1], v)), i = Math.max(1, row.findIndex((p, k) => k && (row[k - 1][axis] - at) * (p[axis] - at) <= 0)), t = (at - row[i - 1][axis]) / (row[i][axis] - row[i - 1][axis] || 1);
  const n = norm(cross(sub(P[i][j + 1], P[i - 1][j]), sub(P[i - 1][j + 1], P[i][j]))); return { p: add(lerp(row[i - 1], row[i], t), n, hi), n };
}
// Closed rings of equal length joined into a skin; `caps` closes both ends with a fan, for tubes and rails that end in the open.
function rings(loops, caps = false) {
  const N = loops[0].length, tris = loops.slice(1).flatMap((b, i) => b.flatMap((_, k) => quad(loops[i][k], loops[i][(k + 1) % N], b[(k + 1) % N], b[k])));
  if (caps) for (const [l, s] of [[loops[0], -1], [loops.at(-1), 1]]) { const m = mul(l.reduce((a, b) => add(a, b)), 1 / N); l.forEach((p, k) => tris.push(s > 0 ? [m, p, l[(k + 1) % N]] : [m, l[(k + 1) % N], p])); }
  return caps ? solid(tris) : tris;
}
// Turn an open skin so that most of it faces the direction d.
const face = (tris, d) => tris.reduce((s, [a, b, c]) => s + dot(cross(sub(b, a), sub(c, a)), d), 0) < 0 ? flip(tris) : tris;
// Smooth curve through points (Catmull-Rom), n steps per piece.
const curve = (pts, n) => { const g = i => pts[Math.min(pts.length - 1, Math.max(0, i))]; return [...pts.slice(1).flatMap((_, i) => Array.from({ length: n }, (_, k) => { const t = k / n, [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; return b.map((q, m) => q + 0.5 * t * (c[m] - a[m] + t * (2 * a[m] - 5 * q + 4 * c[m] - d[m] + t * (3 * (q - c[m]) + d[m] - a[m])))); })), pts.at(-1)]; };
// Section [across, up] swept along a path; the section's "up" stays as close to `up` as the path allows (a direction, or one per point).
const hoops = (pts, section, up) => pts.map((p, i) => { const d = norm(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)])), U = Array.isArray(up[0]) ? up[i] : up, s = norm(cross(d, U)), u = cross(s, d); return section.map(([a, b]) => add(add(p, s, a), u, b)); });
const sweep = (pts, section, up) => rings(hoops(pts, section, up), true);
const circle = (r, n) => Array.from({ length: n }, (_, k) => [r * Math.cos(2 * Math.PI * k / n), r * Math.sin(2 * Math.PI * k / n)]);
const tube = (pts, r, n = 5) => sweep(pts, circle(r, n), Math.abs(norm(sub(pts.at(-1), pts[0]))[1]) < 0.8 ? [0, 1, 0] : [0, 0, 1]);
// Outline of a rectangle with round corners, middle at [cx, cy], n points per corner, against the clock.
const box = (w, h, r, n = 4, [cx, cy] = [0, 0]) => [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]].flatMap(([sx, sy, a]) => Array.from({ length: n }, (_, k) => { const t = (a + 90 * k / Math.max(1, n - 1)) * Math.PI / 180; return [cx + sx * (w / 2 - r) + r * Math.cos(t), cy + sy * (h / 2 - r) + r * Math.sin(t)]; }));
// Outline moved inwards by d.
const inset = (o, d) => o.map((p, i) => { const a = o[(i + o.length - 1) % o.length], b = o[(i + 1) % o.length], t = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...t) || 1; return [p[0] - t[1] / l * d, p[1] + t[0] / l * d]; });
// Flat plate from an outline (against the clock), t thick with a chamfer b, laid out by place(u, v, height). Its underside is left open.
function pad(o, place, { t = 0.003, b = 0.0012, down = 0.001 } = {}) {
  const loops = [o.map(([u, v]) => place(u, v, -down)), o.map(([u, v]) => place(u, v, t - b)), inset(o, b).map(([u, v]) => place(u, v, t))], c = o.reduce((s, p) => [s[0] + p[0] / o.length, s[1] + p[1] / o.length], [0, 0]), m = place(...c, t);
  const tris = [...rings(loops), ...loops[2].map((p, k) => [m, p, loops[2][(k + 1) % o.length]])]; return face(tris, sub(m, place(...c, 0)));
}
// place() for pad: a flat spot at p with normal n; v points as far up as it can, u to its right as seen from outside.
const spot = ({ p, n }, up = [0, 1, 0]) => { const v = norm(add(up, n, -dot(up, n))), u = cross(v, n); return (a, b, h = 0) => add(add(add(p, u, a), v, b), n, h); };
// Diamond wire mesh on a surface at(u, v) in metres, from u0 to u1 and from v = 0 to top(u), as a finished part. Bars lean by `slope` and stand
// `pitch` apart along u. Each is a flat strip whose normals lean outwards on both sides, so it shades like a round wire. clear(p) leaves out pieces.
function lattice(name, at, [u0, u1], top, { pitch = 0.024, slope = 0.5, w = 0.0028, step = 0.09, out = [0, 0, -1], clear = () => true } = {}) {
  const part = { name, parent: 'body', material: 'metal', positions: [], normals: [], uvs: [], indices: [] }, reach = Math.max(...Array.from({ length: 41 }, (_, i) => top(u0 + (u1 - u0) * i / 40))) / slope, N = 60;
  const point = (u, v, s) => { const e = 0.002, p = at(u, v), du = sub(at(u + e, v), at(u - e, v)), dv = sub(at(u, v + e), at(u, v - e)); let n = norm(cross(du, dv)); if (dot(n, out) < 0) n = mul(n, -1); return { p: s > 0 ? p : add(p, n, -0.0006), n, x: cross(n, norm(add(du, dv, s * slope))) }; };
  for (const s of [1, -1]) for (let k = Math.ceil((u0 - reach) / pitch); k * pitch < u1 + reach; k++) {
    const c = k * pitch, v = u => s * slope * (u - c), a = Math.max(u0, s > 0 ? c : c - reach), b = Math.min(u1, s > 0 ? c + reach : c), ok = u => v(u) > -1e-9 && v(u) <= top(u) + 1e-9 && clear(at(u, v(u))), runs = []; let was = false;
    for (let i = 0; i <= N; i++) { // the pieces of the bar that lie inside, each with its exact ends
      const u = a + (b - a) * i / N, now = ok(u); if (now !== was) { let [p, q] = [i ? u - (b - a) / N : u, u]; for (let n = 0; n < 12 && i; n++) { const m = (p + q) / 2; ok(m) === was ? p = m : q = m; } now ? runs.push([q, q]) : runs.at(-1)[1] = p; }
      if (now) runs.at(-1)[1] = u; was = now;
    }
    for (const us of runs) if (us[1] - us[0] > 0.004) {
      const L = us[1] - us[0], m = Math.max(1, Math.ceil(L / step)), n0 = part.positions.length / 3;
      for (let i = 0; i <= m; i++) { const u = us[0] + L * i / m, { p, n, x } = point(u, v(u), s); for (const k of [-1, 1]) { part.positions.push(...add(p, x, k * w / 2)); part.normals.push(...norm(add(n, x, k * 0.8))); part.uvs.push(p[2] + 0.2 * p[0], p[1] + 0.5 * p[0]); } }
      for (let i = 0; i < m; i++) { const q = n0 + 2 * i, P = k => part.positions.slice(3 * k, 3 * k + 3), up = dot(cross(sub(P(q + 1), P(q)), sub(P(q + 2), P(q))), point(us[0], v(us[0]), s).n) > 0; part.indices.push(...(up ? [q, q + 1, q + 2, q + 1, q + 3, q + 2] : [q, q + 2, q + 1, q + 1, q + 2, q + 3])); }
    }
  }
  return part;
}
// Two parts of the same material as one, and a part together with its mirror image.
const join = (a, b) => ({ ...a, positions: [...a.positions, ...b.positions], normals: [...a.normals, ...b.normals], uvs: [...a.uvs, ...b.uvs], indices: [...a.indices, ...b.indices.map(i => i + a.positions.length / 3)] });
const twin = p => join(p, mirrorPart(p, p.name));
// A finished metal colour from the stock parts sheet (materials.json, metal.finishes): 'gold', 'polish', 'steel' or 'dark'. `look` is for our pictures.
function finished(p, finish) {
  const { at, size, perMetre } = require('../materials.json').materials.metal.finishes[finish], lo = [9, 9], hi = [-9, -9]; p.uvs.forEach((v, i) => { lo[i & 1] = Math.min(lo[i & 1], v); hi[i & 1] = Math.max(hi[i & 1], v); });
  const k = Math.min(perMetre, size / Math.max(hi[0] - lo[0], hi[1] - lo[1])); return { ...p, finish, look: { gold: 'rim', dark: 'carbon' }[finish] || 'metal', streams: { uv0: p.uvs.map((v, i) => at[i & 1] + k * (v - (lo[i & 1] + hi[i & 1]) / 2)) } };
}
const kit = { add, sub, mul, dot, cross, len, norm, lerp, quad, flip, mirror, solid, part, mirrorPart, chamfer, frames, loft, gridNormals, slab, sheet, lathe, rod, rivet, along, stay, clevis, screw, bolt, pick, rings, face, curve, hoops, sweep, circle, tube, box, inset, pad, spot, lattice, join, twin, finished };

// ---------- the front ----------
// One wedge from the splitter's tip to the edge of the stock mouth: the blade climbs into the bumper, the bumper is a single raked face
// (43 degrees) that dives under the mouth, and two painted fangs run down it on the F40's own pillars, between mouth and brake ducts.
const RAD = Math.PI / 180;
const FLOOR = 0.070; // middle of the splitter sheet; its underside is 5 mm lower, 65 mm off the ground

// Foot line of the bumper and outer edge of the blade in plan, station by station. Towards the fender the bumper already turns outwards, so that it
// runs into the fender's front face without a step; the blade under it goes on straight.
const DAM = [[0, -2.392], [0.40, -2.378], [0.63, -2.305], [0.81, -2.140], [0.897, -1.985], [0.940, -1.87], [0.992, -1.725]];
const BLADE = [[0, -2.505], [0.42, -2.493], [0.69, -2.415], [0.890, -2.235], [0.972, -2.06], [1.002, -1.90], [1.022, -1.618]];
const EARLY = [0, 0.004, 0.028, 0.050, 0.036, 0.012, 0]; // how far ahead the climb begins at each station, see splitter()
const LIP = [[0.03, 0], [0.03, 0], [0.034, 6], [0.050, 28], [0.092, 60], [0.135, 77], [0.170, 84]]; // length and fold angle of the outer edge

// A grid that runs outwards from the centre line, with extra columns every `gap` metres from x0 to x1 (measured along row j).
function columnsAt(P, j, x0, x1, gap) {
  const x = c => c[j][0], cut = v => { const i = P.findIndex(c => x(c) > v); return P[i].map((q, k) => lerp(P[i - 1][k], q, (v - x(P[i - 1])) / (x(P[i]) - x(P[i - 1])))); }, n = Math.round((x1 - x0) / gap);
  return [...P.filter(c => x(c) < x0 - 0.008), ...Array.from({ length: n + 1 }, (_, i) => cut(x0 + (x1 - x0) * i / n)), ...P.filter(c => x(c) > x1 + 0.008)];
}
const ease = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// One carbon sheet. It lies over the stock splitter (header box z -2.388), climbs from the blade to the foot of the bumper, and folds up
// round the corner into a tall end plate whose tail stands parallel to the arch lip.
// Between fang and end plate the stock splitter reaches further forward than the foot of our bumper. The climb begins earlier there (EARLY), or its
// edge comes up through the sheet as a dark wedge. check.js holds the line that must stay covered (COVERED).
function splitter(far) {
  const inner = frames([...DAM.slice(0, -1), [0.955, -1.66]]), cols = frames(BLADE).map((at, k) => {
    const [L, a] = LIP[k], foot = inner[k], rows = [[-0.06, 0.042], ...(far ? [[0.010, 0.041], [0.056, 0.004]] : [[-0.027, 0.042], [0.006, 0.041], [0.022, 0.029], [0.042, 0.014], [0.066, 0.004]])].map(([d, h]) => foot(d + EARLY[k] * (d < 0 ? 0 : d < 0.03 ? 1 : d < 0.05 ? 0.9 : 0.75), FLOOR + h)); if (!far) rows.push(lerp(rows.at(-1), at(0, FLOOR), 0.45).map((v, i) => i === 1 ? FLOOR + 0.001 : v)); rows.push(at(0, FLOOR)); let [d, y] = [0, FLOOR];
    for (const [l, w] of far ? [[0.026, a / 2], [L - 0.026, a * 0.98]] : [[0.013, a / 3], [0.013, a * 2 / 3], [(L - 0.026) * 0.62, a], [(L - 0.026) * 0.38, a * 0.95]]) rows.push(at(d += l * Math.cos(w * RAD), y += l * Math.sin(w * RAD)));
    return rows;
  });
  const P = loft(cols, { cut: 0.08, step: far ? 0.2 : 0.07, crown: far ? 0 : 0.014, round: far ? 1 : 4 });
  // Under each fang the sheet swells a little, so that the fang stands on one easy curve from its tip to the grille instead of on blade, ramp and shelf in turn.
  return columnsAt(P, far ? 3 : 4, FANG.x - 0.14, FANG.x + 0.12, far ? 0.065 : 0.013).map(c => c.map(([x, y, z]) => [x, footAt(x, z) + (y - footAt(x, z)) * ease(Math.abs(x - fangX(z)), 0.034, 0.125), z]));
}

// Bumper face. Per station, as [distance behind the foot line, height]: S lower edge of the painted bar, C its upper edge, I the end inside the stock nose.
const S = [[0.080, 0.183], [0.080, 0.183], [0.078, 0.182], [0.058, 0.176], [0.030, 0.150], [0.0138, 0.123], [0.012, 0.122]];
const C = [[0.126, 0.222], [0.126, 0.222], [0.124, 0.218], [0.094, 0.224], [0.064, 0.238], [0.046, 0.245], [0.040, 0.25]];
const I = [[0.165, 0.224], [0.165, 0.224], [0.170, 0.222], [0.158, 0.236], [0.135, 0.256], [0.125, 0.267], [0.100, 0.272]];
function dam(far) {
  const opt = { cut: 0.06, step: far ? 0.2 : 0.07, crown: far ? 0 : 0.01, round: far ? 1 : 3 }, bev = p => far ? p : chamfer(p, 0.009), parts = [[], []];
  frames(DAM).forEach((at, k) => {
    const put = p => at(-p[0], p[1]), [s, c, i] = [S[k], C[k], I[k]], b = k > 4 ? 0.023 : 0.030, top = [s[0] + b, s[1] + 0.008], low = [b * 0.9, FLOOR + 0.036];
    parts[0].push(bev([i, c, s, [s[0] + b + 0.030, s[1] - 0.005]]).map(put));
    parts[1].push([top, low].map(put)); // the opening under the bar: its upper and lower edge
  });
  const a = parts[0][0].length, all = loft(parts[0].map((_, k) => parts.flatMap(p => p[k])), opt);
  return { high: all.map(c => c.slice(0, a)), gap: all.map(c => c.slice(a)) };
}

// What fills the opening: a dark sheet, wire mesh 5 mm in front of it and two blades across. The sheet is that close so that no painted side of a fang and
// no splitter shows between the wires. Wires end in black strips along the fangs. Further out the stock bumper corner comes through the sheet. Wires and blades
// that ran into it stuck out of its paint one by one, and an upright end plate left a black triangle beside it. So the opening now ends where that corner begins:
// a slim black seal follows the line on which the paint comes out of our sheet, and wires and blades run up to it.
// SEAL is that line, [height, x], 4 mm on our side of the paint. It was read off a game photo from straight ahead: the camera was solved from 36 of our own
// screws (0.8 pixels off, under 1 mm there) and the visible edge was followed back onto our sheet. Left and right agree within 2 mm. Above 0.159 the old plate hid it.
const SEAL = [[0.100, 0.812], [0.117, 0.769], [0.126, 0.745], [0.137, 0.718], [0.148, 0.692], [0.159, 0.665], [0.172, 0.638], [0.190, 0.606]];
// Seen from the opening shot the paint ends at height 0.123 on this line. A seal of full height ran on to the splitter and stuck out below the corner as a 3 cm dark point,
// so from there down it sinks back into the opening.
const sealRise = y => ease(y, 0.117, 0.133);
const sealX = y => { let i = 1; while (i < SEAL.length - 1 && SEAL[i][0] < y) i++; const [a, b] = [SEAL[i - 1], SEAL[i]]; return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]); };
function grille(gap, far) {
  if (far) return { dark: sheet(gap) };
  const mid = gap.map(([t, l]) => lerp(l, t, 0.5)), run = [0]; for (let i = 1; i < mid.length; i++) run.push(run[i - 1] + len(sub(mid[i], mid[i - 1])));
  const at = (u, v, back = 0) => { let i = 1; while (i < run.length - 1 && run[i] < u) i++; const t = (u - run[i - 1]) / (run[i] - run[i - 1]), top = lerp(gap[i - 1][0], gap[i][0], t), low = lerp(gap[i - 1][1], gap[i][1], t), up = norm(sub(top, low)), along = norm(sub(mid[i], mid[i - 1])), n = cross(up, along); return add(add(low, up, v), n, (n[2] > 0 ? 1 : -1) * back); };
  const tall = u => { let i = 1; while (i < run.length - 1 && run[i] < u) i++; const t = (u - run[i - 1]) / (run[i] - run[i - 1]); return len(sub(lerp(gap[i - 1][0], gap[i][0], t), lerp(gap[i - 1][1], gap[i][1], t))); };
  const end = run.at(-1), us = Array.from({ length: 19 }, (_, i) => end * i / 18), wing = [[-0.013, -0.0040], [-0.011, -0.0008], [-0.002, 0.0022], [0.012, 0.0035], [-0.002, -0.0022]];
  // outside(p, side, d): p lies past the fang's flank on that side, or up to d metres inside it. Blades end inside the fang, wires in the strip beside it.
  const outside = (p, side, d) => (p[0] - FANG.x) * side > 0 && (p[0] - flank(p[1], p[2], side)[0]) * side > -d;
  // A strip that follows line(p) = 0 across the opening. `section` is its outline as [outwards, forwards] in metres. It is built from level
  // slices, because the opening leans back by 45 degrees: cut square to it, the strip's upper end came out through the painted bar.
  const strip = (line, section, n = 5, rise = () => 1) => rings(Array.from({ length: n + 1 }, (_, i) => -0.06 + i / n).map(k => { let [a, b] = [0.3, end]; for (let n = 0; n < 24; n++) { const m = (a + b) / 2; line(at(m, tall(m) * k)) < 0 ? a = m : b = m; }
    const p = at(a, tall(a) * k), q = at(a + 0.002, tall(a) * k), t = norm([q[0] - p[0], 0, q[2] - p[2]]); return section.map(([x, h]) => { const d = h > 0 ? h * rise(p[1]) : h; return [p[0] + t[0] * x + t[2] * d, p[1], p[2] + t[2] * x - t[0] * d]; }); }), true);
  const strips = [...[-1, 1].flatMap(side => strip(p => p[0] - flank(p[1], p[2], side)[0] - side * 0.002, [[-0.0035, -0.010], [0.0035, -0.010], [0.0035, 0.0048], [0.0023, 0.006], [-0.0023, 0.006], [-0.0035, 0.0048]])),
    // the seal: high enough for the front edge of the blades, then falling away outwards until it is inside the stock corner
    ...strip(p => p[0] - sealX(p[1]), [[-0.010, -0.010], [0.022, -0.010], [0.022, -0.002], [0.002, 0.0205], [-0.004, 0.022], [-0.009, 0.0212], [-0.010, 0.0198]], 24, sealRise)];
  const blades = [0.36, 0.70].flatMap(k => { const spine = u => at(u, tall(u) * k, -0.004), fine = us.filter(u => tall(u) > 0.034).flatMap(u => [u, u + end / 54, u + end / 27]);
    const [a, b] = [fine.findLast(u => outside(spine(u), -1, 0.012)), fine.find(u => outside(spine(u), 1, 0.012))]; const c = fine.findLast(u => spine(u)[0] < sealX(spine(u)[1]));
    // the seal leans, so the blade's outer end is cut along it: square ends stood out above it and fell short below
    const cut = h => { const d = norm(sub(h.at(-1).reduce((m, p) => add(m, p, 1 / wing.length), [0, 0, 0]), h.at(-2).reduce((m, p) => add(m, p, 1 / wing.length), [0, 0, 0]))); h[h.length - 1] = h.at(-1).map(p => add(p, d, (sealX(p[1]) - p[0]) / d[0])); return h; };
    return [hoops([...us.filter(u => u < a - 0.02), a].map(spine), wing, [0, 1, 0]), cut(hoops([b, ...us.filter(u => u > b + 0.02 && u < c - 0.02), c].map(spine), wing, [0, 1, 0]))].flatMap(h => rings(h, true)); });
  return { dark: face(sheet([...us, ...run.slice(1, -1)].sort((a, b) => a - b).map(u => [-0.004, tall(u) + 0.004].map(v => at(u, v, 0.007)))), [0, 0, -1]), strips, blades,
    wires: lattice('FRONT_MESH', (u, v) => at(u, v, 0.002), [0, end], tall, { step: 0.04, clear: p => p[0] < sealX(p[1]) && (Math.abs(p[0] - FANG.x) > 0.1 || outside(p, 1, -0.001) || outside(p, -1, -0.001)) }) };
}
// The dark sheet leans back, so it would mirror the sky and look like bare metal where no wires cover it. It is shaded as if it stood upright and looked a little
// at the road, like the inside of an opening.
const gloomy = p => { for (let i = 0; i < p.normals.length; i += 3) { const [x, , z] = p.normals.slice(i, i + 3), l = Math.hypot(x, z) || 1; norm([x / l, -0.3, z / l]).forEach((v, k) => { p.normals[i + k] = v; }); } return p; };

// Fang: an upright painted knife from the blade to the top of the mouth. Its front edge is one hollow curve through foot, bow and head
// [z, height]; it grows wider backwards and stands on the body between mouth and brake duct.
const FANG = { x: 0.495, toe: 0.020, foot: [-2.470, 0.076], bow: [-2.312, 0.160], head: [-2.200, 0.342], half: 0.030 };
const fangX = z => FANG.x - FANG.toe * (1 - (z - FANG.foot[0]) / 0.28); // its middle line leans inwards towards the tip
const footAt = (x, z) => { const back = DAM[1][1] + (DAM[2][1] - DAM[1][1]) * (x - DAM[1][0]) / (DAM[2][0] - DAM[1][0]) - 0.010, s = (z - FANG.foot[0]) / (back - FANG.foot[0]); return FLOOR + 0.042 * Math.min(1, Math.max(0, s)) ** 1.25; }; // the curve it stands on
function fangRow(y) { // cross-section at height y: six points round the front, from the inner back corner to the outer one
  const { x, toe, foot, bow, head, half } = FANG, a = foot[1] - 2 * bow[1] + head[1], b = bow[1] - foot[1], t = (Math.sqrt(b * b + a * (y - foot[1])) - b) / a, z = lerp(lerp(foot, bow, t), lerp(bow, head, t), t)[0], back = -2.150 - 0.08 * (1 - t), at = (w, zz) => [x - toe * (1 - (zz - foot[0]) / (back - foot[0])) + w, y, zz];
  const e = 0.0035, L = 0.7 * (back - z); return [at(-half, back), at(-half * 0.92, z + L), at(-e, z + 0.002), at(e, z + 0.002), at(half * 0.92, z + L), at(half, back)];
}
const flank = (y, z, side) => { const r = fangRow(y), l = side > 0 ? r.slice(3) : [r[2], r[1], r[0]], i = Math.max(1, l.findIndex(p => p[2] > z)); return lerp(l[i - 1], l[i], (z - l[i - 1][2]) / (l[i][2] - l[i - 1][2])); }; // point on its side, 1 outer, -1 inner
function fang(far) {
  const n = far ? 6 : 14, rows = Array.from({ length: n + 1 }, (_, i) => fangRow(FANG.foot[1] + (FANG.head[1] - FANG.foot[1]) * i / n));
  const tris = []; for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) tris.push(...quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]));
  for (const [r, s] of [[rows[0], 1], [rows[n], -1]]) for (let j = 1; j < 5; j++) tris.push(s > 0 ? [r[0], r[j + 1], r[j]] : [r[0], r[j], r[j + 1]]);
  for (let i = 0; i < n; i++) tris.push(...quad(rows[i][5], rows[i][0], rows[i + 1][0], rows[i + 1][5]));
  return solid(tris);
}

// Canard rows: z, height, inner x (inside the nose), width, end fin height. Kept under y 0.37, below the clear headlight covers, and
// behind the F40's own brake duct (x 0.58 to 0.75).
const CANARD = [[-2.12, 0.266, 0.796, 0.016, 0.004], [-1.98, 0.267, 0.81, 0.152, 0.034], [-1.84, 0.281, 0.83, 0.196, 0.066], [-1.69, 0.304, 0.845, 0.210, 0.086]];
function canard(far) {
  const opt = { cut: 0.05, step: far ? 0.2 : 0.07, crown: far ? 0 : 0.01, round: far ? 0 : 2 };
  const blade = loft(CANARD.map(([z, y, xi, w]) => (far ? [0, 1] : [0, 0.5, 1]).map(t => [xi + w * t, y + w * 0.09 * t * t, z])), opt);
  // the fin starts a little below the blade, leans out, and ends in a raked tail
  const fin = loft(CANARD.map(([z, y, xi, w, h], i) => (far ? [0, 1] : [0, 0.5, 1]).map(t => [xi + w - 0.004 + h * t * 0.2, y + w * 0.09 - h * 0.24 + h * 1.24 * t, z + (i === 3 ? 0.045 * (t - 0.1) : 0)])), opt);
  // near version only: a strip folded inwards along the fin's upper edge and a small lip across the blade's tail
  const fold = far ? [] : fin.map((c, i) => { const t = i / (fin.length - 1), w = 0.016 * Math.min(1, 2.5 * t), top = c.at(-1); return [add(top, [0.0005, 0, 0]), add(top, [-w * 0.5, w * 0.10, 0]), add(top, [-w, w * 0.12, 0])]; });
  const tail = far ? [] : blade.at(-1).map(p => [add(p, [0, -0.002, -0.004]), add(p, [0, 0.007, -0.002]), add(p, [0, 0.016, 0.003])]);
  return { blade, fin, fold, tail };
}

// ---------- fittings on the front ----------
const only = (list, test) => list.filter(({ p }) => test(p)), nearFang = p => Math.abs(p[0] - FANG.x) < 0.052;
// Bracket: riveted foot with two ears and a cross bolt. n is the foot's normal, side the bolt's axis.
function bracket(p, n, side, rivets = true) {
  side = norm(add(side, n, -dot(side, n))); const at = spot({ p, n }, cross(n, side)), ear = [[-0.011, 0], [0.011, 0], [0.0095, 0.013], [0.0055, 0.0225], [-0.0055, 0.0225], [-0.0095, 0.013]], tris = pad(box(0.022, 0.050, 0.006, 3), at, { t: 0.003, b: 0.001 });
  for (const s of [-1, 1]) tris.push(...rings([s * 0.0062, s * 0.0092].map(x => ear.map(([v, h]) => at(x, v, h))), true), ...(rivets ? rivet({ p: at(0, s * 0.0185, 0.003), n }) : []));
  return [...tris, ...lathe(add(add(p, n, 0.0145), side, -0.0135), side, [[0, 0], [0.0052, 0], [0.0052, 0.0043], [0.003, 0.0043], [0.003, 0.0227], [0.0052, 0.0227], [0.0052, 0.027], [0, 0.027]], 6)];
}
// Stay with a turnbuckle between two spots: brackets, rod ends, rod and lock nuts in steel, the hexagon in the middle in gold.
// sunk: the upper bracket lies inside the stock bumper corner. Its rivets are left out, one of them stuck out of the paint as a lone dark dot.
function turnbuckle(A, B, far, sunk) {
  const a = add(A.p, A.n, 0.0145), b = add(B.p, B.n, 0.0145), d = norm(sub(b, a)), L = len(sub(b, a)); if (far) return { steel: rod(a, b, 0.0045, 5), gold: [] };
  const m = L / 2 - 0.027, eye = (c, n) => lathe(add(c, norm(cross(d, n)), -0.005), cross(d, n), [[0, 0], [0.0078, 0], [0.0095, 0.002], [0.0095, 0.008], [0.0078, 0.010], [0, 0.010]], 8), hex = (s, w, r) => lathe(add(a, d, s), d, [[0, 0], [0.75 * r, 0], [r, 0.12 * r + 0.0015], [r, w - 0.12 * r - 0.0015], [0.75 * r, w], [0, w]], 6);
  return { steel: [...rod(a, b, 0.004), ...eye(a, A.n), ...eye(b, B.n), ...bracket(A.p, A.n, cross(d, A.n)), ...bracket(B.p, B.n, cross(d, B.n), !sunk), ...hex(m - 0.0065, 0.005, 0.0068), ...hex(m + 0.0555, 0.005, 0.0068)], gold: hex(m, 0.054, 0.0082) };
}
// Quick-release pin: oval plate, post and spring clip, with a thin wire that hangs down the panel to a rivet. path: spots on the panel for the wire.
function pin(at, path) {
  const n = norm(sub(at(0, 0, 1), at(0, 0, 0))), c = (u, v) => at(u, v, 0.0085), end = path.at(-1);
  const clip = curve([c(-0.023, -0.0035), c(-0.004, -0.0012), c(0.012, -0.0045), c(0.022, -0.006), c(0.0265, 0), c(0.022, 0.006), c(0.012, 0.0045), c(0, 0.0062), c(-0.010, 0.005), c(-0.019, 0.009)], 2), wire = curve([c(0.0265, 0), ...path.slice(0, -1).map(q => add(q.p, q.n, 0.0022)), add(end.p, end.n, 0.004)], 3);
  return { steel: [...pad(box(0.042, 0.025, 0.0124, 5), at, { t: 0.0025, b: 0.001 }), ...lathe(at(0, 0, 0.002), n, [[0.0045, 0], [0.0045, 0.0105], [0.003, 0.013], [0, 0.013]], 8), ...tube(clip, 0.0013, 4), ...tube(wire, 0.0011, 3)], end };
}
// Plain arrow, 0.8 mm thick, pointing along +u of at().
const arrow = (at, k = 1) => pad([[0.030, 0], [0.006, 0.019], [0.006, 0.0085], [-0.026, 0.0085], [-0.026, -0.0085], [0.006, -0.0085], [0.006, -0.019]].map(p => p.map(v => v * k)), at, { t: 0.0012, b: 0.0004, down: 0.0004 });

// Upright fence on the splitter ahead of the folded end: a painted strake, like the fangs, on a carbon foot that is bolted down.
const FENCE = [[0.846, 0.004, -2.2293], [0.858, 0.016, -2.2164], [0.878, 0.030, -2.1913], [0.902, 0.041, -2.1532], [0.926, 0.049, -2.1069], [0.946, 0.054, -2.0676], [0.958, 0.056, -2.0411]]; // x, height, z
// The spot of the splitter at x, z. The rows of its grid move when the climb does, so what stands on it is placed by metres: by row, the strake's foot sank into the sheet.
const onSheet = (sp, x, z) => { let j = 1, a = pick(sp, 0, x, 1), b; for (; j < sp[0].length - 2; j++, a = b) { b = pick(sp, 0, x, j + 1); if (a.p[2] >= z && b.p[2] <= z) return pick(sp, 0, x, j, (z - a.p[2]) / (b.p[2] - a.p[2])); } throw new Error(`the splitter has no spot at ${x} ${z}`); };
function fence(sp, far) {
  const rows = far ? FENCE.filter((_, i) => i % 2 === 0) : FENCE, foot = rows.map(([x, , z]) => onSheet(sp, x, z)), UP = [0, 1, 0], side = foot.map((_, i) => norm(cross(UP, sub(foot[Math.min(i + 1, foot.length - 1)].p, foot[Math.max(0, i - 1)].p)))); // it stands upright, also where the sheet slopes
  const wall = foot.map(({ p }, i) => (far ? [0, 1] : [0, 0.5, 1]).map(t => { const q = add(p, UP, 0.003 + rows[i][1] * t); return add([q[0], q[1], q[2] + 0.026 * t * (i / (rows.length - 1)) ** 3], side[i], -0.005 * t * t); })); if (far) return { paint: slab(wall, { hi: 0.002, lo: 0.002, bevel: 0 }), carbon: [], screws: [] };
  const beside = (at, s, d, h) => { const q = add(at.p, s, d), r = onSheet(sp, q[0], q[2]); return { p: add(r.p, r.n, h), n: r.n }; };
  const base = foot.slice(1).map((at, i) => [-0.021, -0.010, 0, 0.010, 0.021].map(d => beside(at, side[i + 1], d, 0.0062).p));
  return { paint: slab(wall, { hi: 0.002, lo: 0.002, bevel: 0.001 }), carbon: slab(base, { hi: 0.0012, lo: 0.0012, bevel: 0.0008 }), screws: [0.872, 0.910, 0.944].flatMap(x => { const k = rows.findIndex(v => v[0] > x), [a, b] = [rows[k - 1], rows[k]], at = onSheet(sp, x, lerp(a, b, (x - a[0]) / (b[0] - a[0]))[2]); return [-0.0125, 0.0125].map(d => beside(at, side[k], d, 0.0074)); }) };
}
// Tow strap: a flat webbing loop bolted to the bar under the mouth, long enough to lie on the splitter.
function strap(high, sp, x, far) {
  const { p, n } = pick(high, 0, x, far ? 0 : 2, 0.5), rows = sp[0].map((_, j) => pick(sp, 0, x, Math.min(j, sp[0].length - 2), j === sp[0].length - 1 ? 1 : 0).p), W = 0.017, T = 0.0021;
  const floor = z => { let i = 1; while (i < rows.length - 1 && rows[i][2] > z) i++; return lerp(rows[i - 1], rows[i], (z - rows[i - 1][2]) / (rows[i][2] - rows[i - 1][2]))[1] + 0.005; }, on = (z, h, dx) => [x + dx, floor(z) + h, z], hang = (d, h, dx) => { const q = add(add(p, n, h), norm([0, -0.65, -0.76]), d); return [q[0] + dx, q[1], q[2]]; };
  const line = curve([hang(far ? -0.002 : -0.020, 0.0035, 0), hang(0.016, 0.0035, 0), hang(0.055, 0.004, 0.002), on(-2.372, 0.010, 0.006), on(-2.408, 0.0035, 0.010), on(-2.445, 0.0040, 0.014), on(-2.459, 0.0085, 0.0155), on(-2.447, 0.0135, 0.0145), on(-2.408, 0.0120, 0.009), on(-2.366, 0.030, 0.004), hang(0.050, 0.017, 0.001), hang(0.016, 0.0082, 0), hang(far ? -0.002 : -0.020, 0.0082, 0)], far ? 1 : 3);
  const ups = line.map((_, i) => cross([1, 0, 0], norm(sub(line[Math.min(i + 1, line.length - 1)], line[Math.max(0, i - 1)])))), at = spot({ p: add(p, n, 0.0095), n });
  return { band: sweep(line, [[-W, -T], [W, -T], [W, T], [-W, T]], ups), at: p, steel: far ? [] : [...pad(box(0.046, 0.022, 0.005, 3), at, { t: 0.003, b: 0.001, down: 0.0095 }), ...[-0.013, 0.013].flatMap(u => bolt({ p: at(u, 0, 0.003), n }, 0.0048))] };
}
// Frame round the stock mouth: a carbon rail from fang to fang, 12 mm proud of the nose and 40 mm deep, so it also fits a nose that is a little
// further in or out than we think. Wire mesh sits 10 mm behind its front edge.
const noseZ = x => -2.270 + 0.165 * x * x, MOUTH = { x: 0.449, low: 0.2285, high: 0.334, r: 0.030 };
function mouth(far) {
  const { x, low, high, r } = MOUTH, N = far ? 2 : 6, corner = (cy, a) => Array.from({ length: N }, (_, i) => { const t = (a + 90 * i / (N - 1)) * RAD; return [x - r + r * Math.cos(t), cy + r * Math.sin(t)]; });
  const xs = (far ? [0, 0.22] : [0, 0.07, 0.14, 0.21, 0.28, 0.35]), path = [...xs.map(v => [v, low]), ...corner(low + r, -90), ...corner(high - r, 0), ...xs.toReversed().map(v => [v, high])];
  const section = far ? [[-0.008, 0.040], [-0.008, -0.012], [0.008, -0.012], [0.008, 0.040]] : [[-0.0075, 0.040], [-0.0075, -0.0075], [-0.0055, -0.0108], [-0.002, -0.012], [0.002, -0.012], [0.0055, -0.0108], [0.0075, -0.0075], [0.0075, 0.040]];
  const loops = path.map(([a, b], i) => { const [p, q] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]], t = norm([q[0] - p[0], q[1] - p[1], 0]); return section.map(([o, d]) => [a + (a ? t[1] * o : 0), b - t[0] * o, noseZ(a) + d]); });
  // a dark border behind the wire covers the painted edge of the stock mouth
  const rim = path.map(([a, b]) => [[0, 0], [1, 1]].map(([k]) => { const mx = Math.max(0, a - (x - r)) / r, y = b - (low + high) / 2; return [a - k * 0.036 * mx, b - k * Math.sign(y) * 0.011 * (1 - mx * mx), noseZ(a) - 0.003]; }));
  return { frame: solid(rings(loops)), rim: face(sheet(rim), [0, 0, -1]), wires: far ? null : lattice('FRONT_MESH', (u, v) => [u, low + v, noseZ(u) - 0.0065], [0, x], () => high - low, { clear: ([a, b]) => Math.hypot(Math.max(0, a - x + r), Math.max(0, Math.abs(b - (low + high) / 2) - (high - low) / 2 + r)) < r }) };
}

// Brake duct: a carbon plate over the stock inlet, with a polished ring and a dark ribbed hose behind it. The plate follows the nose, which bends
// back here; it covers the shallow inner end of the stock inlet, and the hose goes in where that is deep.
const DUCT = { c: [0.662, 0.265, -2.124], t: [0.834, 0, 0.551], n: [0.551, 0, -0.834], hole: 0.036, size: [0.208, 0.088], proud: 0.010 };
function brakeDuct(far) {
  const { c, t, n, hole, size: [w, h], proud } = DUCT, bow = u => 0.010 * (1 - (u / 0.1) ** 2), at = (u, v, k) => [0, 1, 2].map(i => c[i] + t[i] * u + (i === 1 ? v : 0) + n[i] * (k + bow(u)));
  const o = box(w, h, 0.014, far ? 2 : 6), base = bow(hole), round = (r, d) => o.map((_, i) => { const a = (i + 0.5) / o.length * 2 * Math.PI; return add(add(add(c, t, hole + r * Math.cos(a)), [0, 1, 0], r * Math.sin(a)), n, d + base); });
  const plate = far ? [o.map(([u, v]) => at(u, v, -0.022)), o.map(([u, v]) => at(u, v, proud)), round(0.034, proud)] : [o.map(([u, v]) => at(u, v, -0.022)), o.map(([u, v]) => at(u, v, proud - 0.002)), inset(o, 0.002).map(([u, v]) => at(u, v, proud)), round(0.040, proud), round(0.040, proud - 0.004)];
  const ring = far ? [] : [[0.0415, 0.009], [0.0408, 0.0130], [0.0385, 0.0148], [0.0355, 0.0130], [0.034, 0.002]].map(([r, d]) => round(r, d)), hose = [[0.034, 0.003], ...(far ? [] : [[0.030, -0.012]]), [0.0335, -0.030], [0.0002, -0.030]].map(([r, d]) => round(r, d));
  // the plate's skirt runs all the way round, so its triangles are turned one by one
  const mid = at(0, 0, 0), skirt = rings(plate.slice(0, 2)).map(q => { const m = mul(add(add(q[0], q[1]), q[2]), 1 / 3), out = sub(m, mid); return dot(cross(sub(q[1], q[0]), sub(q[2], q[0])), add(out, n, -dot(out, n))) < 0 ? [q[0], q[2], q[1]] : q; });
  const wires = far ? null : lattice('FRONT_MESH', (u, v) => at(u, v - 0.034, -0.006), [hole - 0.034, hole + 0.034], () => 0.068, { pitch: 0.017, slope: 0.6, w: 0.0022, out: n, clear: p => { const q = sub(p, at(hole, 0, 0)); return Math.hypot(dot(q, t), q[1]) < 0.0335; } });
  const screws = far ? [] : [[-0.086, 0.032], [-0.086, -0.032], [-0.030, 0.032], [-0.030, -0.032], [0.087, 0.032], [0.087, -0.032]].map(([u, v]) => ({ p: at(u, v, proud), n: norm(add(n, t, 0.2 * u / 0.1)) }));
  return { plate: [...skirt, ...face(rings(plate.slice(1)), n)], ring: far ? [] : face(rings(ring), n), hose: face(rings(hose), n), wires, screws };
}

function build({ detail = 'near' } = {}) {
  const far = detail === 'far', both = t => [...t, ...mirror(t)], d = dam(far), c = canard(far), sp = splitter(far), g = grille(d.gap, far), m = mouth(far), duct = brakeDuct(far);
  const steel = [], gold = [], screws = [], black = [], carbon = [];
  // three bolts a side hold each fang, in a line 15 mm above its foot
  for (const z of [-2.378, -2.350, -2.322]) for (const side of [1, -1]) { const y = footAt(FANG.x, z) + 0.020, o = flank(y, z, side), n = mul(norm(cross(sub(flank(y + 0.005, z, side), o), sub(flank(y, z + 0.005, side), o))), side); screws.push({ p: o, n }); }
  const bar = (x, v) => pick(d.high, 0, x, far ? 0 : 2, v), floor = (x, j, v = 0) => { const q = pick(sp, 0, x, j, v); return { p: add(q.p, q.n, 0.005), n: q.n }; };
  const fences = fence(sp, far), tow = strap(d.high, sp, 0.372, far); carbon.push(...fences.carbon); screws.push(...fences.screws);
  const stays = [[0.690, 0.640], [0.800, 0.745]].map(([a, b]) => [far ? floor(a, 2, 0) : floor(a, 5, 0.4), bar(b, 0.62)]);
  for (const [a, b] of stays) { const s = turnbuckle(a, b, far, b.p[0] > 0.70); steel.push(...s.steel); gold.push(...s.gold); }
  if (!far) {
    // evenly spaced rows of screws: along the top of the bar, along the splitter's front edge, up its folded end and along the canard's fin
    const taken = [...stays.flat(), ...fences.screws].map(q => q.p).concat([tow.at]), free = (p, room = 0.034) => !nearFang(p) && taken.every(q => len(sub(p, q)) > room);
    screws.push(...only(along(d.high, 2, 0.16, { gap: 0.13, open0: true }), p => p[2] < -2.04 && free(p)), ...only(along(sp, 6, 0.55, { gap: 0.13, open0: true, hi: 0.005 }), p => p[2] < -2.15 && free(p, 0.045)));
    screws.push(...along(sp, 10, 0.72, { gap: 0.10, end: 0.02, hi: -0.005, back: true }).map(({ p, n }) => ({ p: add(p, n, 0.010), n })).filter(({ p }) => p[2] > -2.12), ...duct.screws);
    const out = along(c.fin, 0, 0.62, { gap: 0.10, end: 0.03 }), sign = out[0].n[0] > 0 ? 1 : -1; screws.push(...out.slice(1).map(({ p, n }) => ({ p: add(p, n, 0.003 * sign), n: mul(n, sign) })));
    const at = x => spot(pick(d.high, 0, x, 2, 0.60), [0, 1, 0]); // pins that hold the nose on, and an arrow to the tow strap
    for (const x of [0.838, 0.893]) { const q = pin(at(x), [[-0.027, 0.78], [-0.012, 0.93], [0.012, 0.90], [0.026, 0.62], [0.029, 0.40]].map(([dx, v]) => pick(d.high, 0, x + dx, 2, v))); steel.push(...q.steel); screws.push({ p: add(q.end.p, q.end.n, 0.0005), n: q.end.n }); }
    black.push(...arrow((u, v, h) => { const q = spot(pick(d.high, 0, 0.305, 2, 0.55)); return q(-u, v, h); }, 0.75));
  }
  const canards = part('CANARDS_L', 'carbon', [...slab(c.blade, { hi: 0.004, lo: 0.004, bevel: far ? 0 : 0.0025 }), ...slab(c.fin, { hi: 0.003, lo: 0.003, bevel: far ? 0 : 0.0015 }), ...(far ? [] : [...slab(c.fold, { hi: 0.0015, lo: 0.0015, bevel: 0 }), ...slab(c.tail, { hi: 0.0015, lo: 0.0015, bevel: 0.0008 })])]);
  const out = [
    part('SPLITTER', 'carbon', both(slab(sp, { hi: 0.005, lo: 0.005, open0: true, bevel: far ? 0 : 0.003 }))),
    join(part('AIR_DAM', 'paint', both(slab(d.high, { lo: (i, j) => j ? 0.008 : 0.0035, open0: true, bevel: far ? 0 : 0.0025 })), 75), part('AIR_DAM', 'paint', both(fang(far)), 30)),
    join(gloomy(part('AIR_DAM_GRILLE', 'plastic', both(g.dark), 40, true)), part('AIR_DAM_GRILLE', 'plastic', [...both([...(g.blades || []), ...(g.strips || []), ...m.rim, ...duct.hose]), ...black], 40, true)),
    part('NOSE_FRAME', 'carbon', both([...m.frame, ...duct.plate, ...carbon]), 40),
    part('TOW_STRAP', 'paint', [...tow.band, ...both(fences.paint)], 50, true),
    canards, mirrorPart(canards, 'CANARDS_R'),
    join(part('FRONT_HARDWARE', 'metal', [...both(steel), ...tow.steel], 58, true), part('FRONT_HARDWARE', 'metal', both(screws.flatMap(q => far ? lathe(q.p, q.n, [[0.007, -0.001], [0, 0.005]], 5) : screw(q))), 75, true)),
  ];
  if (!far) out.push(finished(part('FRONT_GOLD', 'metal', both(gold), 30, true), 'gold'), finished(twin(join(join(g.wires, m.wires), duct.wires)), 'dark'), finished(part('FRONT_RINGS', 'metal', both(duct.ring), 60, true), 'polish'));
  return out;
}
module.exports = { build, kit };
