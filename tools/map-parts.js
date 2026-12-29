// Shapes for maps of our own: ground, painted lines and texts, walls, fences, kerbs, boxes. Used by tools/map-build.js.
// Metres, y up. On a drawing seen from above x points right and z up the page. A turn is in degrees, clockwise on that
// drawing, 0 = up the page (+z), 90 = right (+x).
//   new Shapes(kinds)   kinds: per material name the picture sizes, see maps/donors/*.json
//     .sheets()         visible pieces, one per material and square of the map
//     .solids           what a car can touch: [{ positions, indices, surface }]
'use strict';
const RAD = Math.PI / 180, SURFACE = { ROADS: 0, GRASS: 7, RUMBLESTRIPS: 10, CEMENTWALLS: 13, GUARDRAILS: 14, PAVEMENT: 21 };
const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const heading = turn => [Math.sin(turn * RAD), Math.cos(turn * RAD)]; // [x, z]
// from the space of a thing (x right, z ahead) to the map
const place = (at, turn = 0) => { const [s, c] = heading(turn); return ([x, z]) => [at[0] + x * c + z * s, at[1] - x * s + z * c]; };
const cross = (a, b, c) => { const e = [0, 1, 2].map(i => b[i] - a[i]), f = [0, 1, 2].map(i => c[i] - a[i]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n) || 1; return n.map(v => v / l); };
// Picture place of a point on level ground. rule: { scale: pictures per metre, from: picture place of 0,0 } or { fixed }.
// Whole pictures are taken off near `mid`, so that the numbers stay small and exact, as in stock.
const flatUv = ({ scale, from, fixed }, p, mid) => fixed || p.map((v, i) => from ? from[i] + v * scale[i] : v * scale[i] - Math.round(mid[i] * scale[i]));
const arc = (at, radius, from, to, step = 3) => { const n = Math.max(2, Math.ceil(Math.abs(to - from) * RAD * radius / step)); return Array.from({ length: n + 1 }, (_, i) => { const [x, z] = heading(from + (to - from) * i / n); return [at[0] + radius * x, at[1] + radius * z]; }); };
// soft random hills between -1 and 1, for worn tarmac
function noise(seed) {
  const at = (x, z) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 974711) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 2147483648 - 1; }, soft = t => t * t * (3 - 2 * t);
  const one = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = soft(x - i), v = soft(z - j); return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
  return (x, z, size) => (one(x / size, z / size) + 0.5 * one(x / size * 2.1 + 7, z / size * 2.1) + 0.25 * one(x / size * 4.3, z / size * 4.3 + 3)) / 1.75;
}

// Letters as strokes on a field 4 wide and 6 high.
const FONT = Object.fromEntries(`0:00,40,46,06,00 1:15,26,20 2:06,46,43,03,00,40 3:06,46,40,00;13,43 4:06,03,43;46,40 5:46,06,03,43,40,00 6:46,06,00,40,43,03 7:06,46,20 8:00,40,46,06,00;03,43 9:43,03,06,46,40,00
A:00,06,46,40;03,43 B:00,06,36,45,44,33,03;33,42,41,30,00 C:46,06,00,40 D:00,06,36,45,41,30,00 E:46,06,00,40;03,33 F:46,06,00;03,33 G:46,06,00,40,43,23 H:00,06;40,46;03,43 I:20,26 J:46,40,00,02 K:00,06;46,03,40 L:06,00,40 M:00,06,23,46,40 N:00,06,40,46
O:00,40,46,06,00 P:00,06,46,43,03 Q:00,40,46,06,00;22,40 R:00,06,46,43,03;13,40 S:46,06,03,43,40,00 T:06,46;26,20 U:06,00,40,46 V:06,20,46 W:06,10,23,30,46 X:00,46;06,40 Y:06,23,46;23,20 Z:06,46,00,40`
  .split(/\s+/).map(s => [s[0], s.slice(2).split(';').map(l => l.split(',').map(p => [+p[0], +p[1]]))]));

class Shapes {
  constructor(kinds, square = 120) { Object.assign(this, { kinds, square, parts: new Map(), solids: [] }); }

  // A piece of mesh. uv: { uv0: [...], uv1: [...] }, grey: brightness of each vertex, 0 to 255. alpha: how much it covers, also 0 to 255.
  add(kind, positions, normals, uv, indices, grey, alpha) {
    if (!this.kinds[kind]) throw new Error('no material called ' + kind);
    let lo = [Infinity, Infinity], hi = [-Infinity, -Infinity]; for (let i = 0; i < positions.length; i += 3) for (const k of [0, 1]) { const v = positions[i + 2 * k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
    const [a, b] = [0, 1].map(k => Math.floor((lo[k] + hi[k]) / 2 / (this.kinds[kind].square || this.square))); let n = 0, key;
    do key = `${kind} ${a} ${b} ${n++}`; while (this.parts.get(key)?.positions.length / 3 + positions.length / 3 > 60000);
    if (!this.parts.has(key)) this.parts.set(key, { kind, positions: [], normals: [], uv: {}, grey: [], alpha: [], indices: [] });
    const p = this.parts.get(key), first = p.positions.length / 3; const into = (to, from) => { for (const v of from) to.push(v); };
    into(p.positions, positions); into(p.normals, normals); into(p.indices, indices.map(i => i + first)); into(p.grey, grey || new Array(positions.length / 3).fill(255)); into(p.alpha, alpha || new Array(positions.length / 3).fill(255));
    for (const [k, v] of Object.entries(uv)) into(p.uv[k] ||= [], v);
  }
  sheets() { return [...this.parts.values()]; }
  solid(surface, positions, indices) { this.solids.push({ surface, positions, indices }); }

  // Four corners, clockwise seen from the side that shows. uv: four [u, v].
  quad(kind, corners, uv, solid) {
    const n = cross(corners[0], corners[1], corners[2]), at = corners.flat(), faces = [0, 1, 2, 0, 2, 3];
    if (kind) this.add(kind, at, [n, n, n, n].flat(), { uv0: uv.flat(), uv1: uv.flat(), uv2: uv.flat() }, faces);
    if (solid !== undefined) this.solid(solid, at, faces);
  }

  // Ground from x0,z0 to x1,z1 as squares of `step`. y: a height or a function of x, z. grey(x, z) gives the brightness.
  ground(kind, [x0, z0, x1, z1], y, step, grey = () => 255) {
    const high = typeof y === 'function' ? y : () => y, slope = (x, z) => { const a = high(x - 1, z) - high(x + 1, z), b = high(x, z - 1) - high(x, z + 1), l = Math.hypot(a, 2, b); return [a / l, 2 / l, b / l]; };
    const k = this.kinds[kind], S = this.square, cut = (a, b) => { const c = [a]; for (let v = Math.floor(a / S + 1e-6) * S + S; v < b - 1e-6; v += S) c.push(v); return [...c, b]; };
    const X = cut(x0, x1), Z = cut(z0, z1);
    for (let i = 1; i < X.length; i++) for (let j = 1; j < Z.length; j++) {
      const w = X[i] - X[i - 1], h = Z[j] - Z[j - 1], nx = Math.max(1, Math.round(w / step)), nz = Math.max(1, Math.round(h / step)), at = [], up = [], g = [], uv = Object.fromEntries(Object.keys(k.planar).map(u => [u, []])), faces = [];
      for (let b = 0; b <= nz; b++) for (let a = 0; a <= nx; a++) {
        const x = X[i - 1] + w * a / nx, z = Z[j - 1] + h * b / nz; at.push(x, high(x, z), z); up.push(...slope(x, z)); g.push(Math.round(Math.min(255, Math.max(0, grey(x, z)))));
        for (const u of Object.keys(uv)) uv[u].push(...flatUv(k.planar[u], [x, z], [(X[i - 1] + X[i]) / 2, (Z[j - 1] + Z[j]) / 2]));
        if (a < nx && b < nz) { const p = b * (nx + 1) + a; faces.push(p, p + nx + 1, p + nx + 2, p, p + nx + 2, p + 1); }
      }
      this.add(kind, at, up, uv, faces, g);
    }
  }
  floor(surface, [x0, z0, x1, z1], y, step) {
    const nx = Math.max(1, Math.round((x1 - x0) / step)), nz = Math.max(1, Math.round((z1 - z0) / step)), at = [], faces = [];
    for (let b = 0; b <= nz; b++) for (let a = 0; a <= nx; a++) { at.push(x0 + (x1 - x0) * a / nx, y, z0 + (z1 - z0) * b / nz); if (a < nx && b < nz) { const p = b * (nx + 1) + a; faces.push(p, p + nx + 1, p + nx + 2, p, p + nx + 2, p + 1); } }
    this.solid(surface, at, faces);
  }

  // A painted line `width` metres wide along [x, z] points. The picture is a whole line with frayed edges, so the strip is
  // wider than the paint. dash: [painted, gap] in metres.
  line(kind, points, width, { y, dash, closed, grey, alpha, from = points[0][0] * 0.37 + points[0][1] * 0.61, long, half: part } = {}) { // grey: one brightness. alpha: one number for each point. from, long: where in the picture it begins (somewhere else for each line, or all dashes would be worn in the same places), metres for each picture. half: other left and right end of the picture
    from -= Math.floor(from); const k = this.kinds[kind], [u0, u1, seen] = [...part || k.strip.slice(0, 2), k.strip[2]], metres = long || k.strip[3]; y = y ?? k.above;
    if (closed && (points[0][0] !== points.at(-1)[0] || points[0][1] !== points.at(-1)[1])) points = [...points, points[0]];
    if (dash) { for (const run of dashes(points, ...dash)) this.line(kind, run, width, { y }); return; }
    const half = width / seen / 2, n = points.length, dir = i => { const [a, b] = [points[i], points[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    const at = [], uv = [], faces = []; let far = from * metres;
    for (let i = 0; i < n; i++) {
      const ring = closed && (i === 0 || i === n - 1), a = ring ? dir(n - 2) : i ? dir(i - 1) : dir(0), b = ring ? dir(0) : i < n - 1 ? dir(i) : a, m = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(...m) || 1, right = [m[1] / l, -m[0] / l], wide = half / Math.max(0.5, right[0] * a[1] - right[1] * a[0]);
      if (i) far += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
      at.push(points[i][0] - right[0] * wide, y, points[i][1] - right[1] * wide, points[i][0] + right[0] * wide, y, points[i][1] + right[1] * wide); uv.push(u0, far / metres, u1, far / metres);
      if (i) { const p = 2 * i - 2; faces.push(p, p + 2, p + 3, p, p + 3, p + 1); }
    }
    this.add(kind, at, Array.from(at, (_, i) => i % 3 === 1 ? 1 : 0), { uv0: uv, uv1: k.blend ? uv.map((v, i) => i % 2 ? v * k.blend : (v - u0) / (u1 - u0)) : uv }, faces, grey && new Array(2 * n).fill(grey), alpha && alpha.flatMap(a => [a, a]));
  }
  // A painted area with straight edges: corners clockwise, no dents. Uses the solid middle of the line picture.
  area(kind, points, { y } = {}) {
    const k = this.kinds[kind], [a, b] = k.solid, xs = points.map(p => p[0]), lo = Math.min(...xs), most = Math.max(...xs) - lo || 1, wide = k.field || most;
    if (k.field && most > wide * 1.001) { // that part of the picture is only so many metres wide, so a broad area is cut into strips
      for (let x = lo; x < lo + most - 1e-3; x += wide) { let P = points; for (const [side, at] of [[1, x], [-1, x + wide]]) P = P.flatMap((p, i) => { const q = P[(i + 1) % P.length], d = side * (p[0] - at), e = side * (q[0] - at), cut = [at, p[1] + (q[1] - p[1]) * d / (d - e)]; return d >= 0 ? e >= 0 ? [p] : [p, cut] : e > 0 ? [cut] : []; }); P = P.filter((p, i) => Math.hypot(p[0] - P[(i + 1) % P.length][0], p[1] - P[(i + 1) % P.length][1]) > 1e-3); if (P.length > 2) this.area(kind, P, { y }); } return;
    }
    const height = y ?? k.above, uv = points.flatMap(([x, z]) => [a + (b - a) * (x - lo) / wide, z / k.strip[3]]), faces = [];
    for (let i = 2; i < points.length; i++) faces.push(0, i - 1, i);
    this.add(kind, points.flatMap(([x, z]) => [x, height, z]), points.flatMap(() => [0, 1, 0]), { uv0: uv, uv1: uv }, faces);
  }
  // One picture lying on the ground, [width, length] in metres. cell: which field of a picture with k.cells by k.cells fields.
  decal(kind, at, turn, [w, l], cell, { y, grey, alpha } = {}) {
    const k = this.kinds[kind], put = place(at, turn), n = k.cells, a = (cell % n + 0.004) / n, b = (Math.floor(cell / n) + 0.004) / n, s = 0.992 / n, C = [[-1, -1], [-1, 1], [1, 1], [1, -1]], P = C.map(([x, z]) => put([x * w / 2, z * l / 2])), uv = C.flatMap(([x, z]) => [a + s * (x + 1) / 2, b + s * (z + 1) / 2]);
    this.add(kind, P.flatMap(([x, z]) => [x, y ?? k.above, z]), C.flatMap(() => [0, 1, 0]), { uv0: uv, uv1: uv }, [0, 1, 2, 0, 2, 3], grey && C.map(() => grey), alpha && C.map(() => alpha));
  }
  // Text `size` metres high, centred on `at`, to be read when looking along `turn`. stretch: times longer, so that a driver can read it.
  text(kind, words, at, turn, size, width = size / 9, stretch = 1) {
    const s = size / 6, step = 5.6 * s, put = place(at, turn), from = -(words.length * step - 1.6 * s) / 2;
    [...words.toUpperCase()].forEach((c, i) => { if (c === ' ') return; if (!FONT[c]) throw new Error('no letter ' + c); for (const l of FONT[c]) { const ring = l.length > 3 && l[0].join() === l.at(-1).join(); this.line(kind, l.map(([x, z]) => put([from + i * step + x * s, (z - 3) * s * stretch])), width, { closed: ring }); } });
  }
  arrow(kind, at, turn, length = 4, width = 0.18) {
    const put = place(at, turn), h = length / 2, head = length * 0.35; this.line(kind, [put([0, -h]), put([0, h - head])], width);
    this.area(kind, [put([-head * 0.45, h - head]), put([0, h]), put([head * 0.45, h - head])]);
  }

  // kind null = only to touch, not to see.
  // A shape `profile` = [[x, y], ...] drawn along points on the ground, x to the right of the way. A solid one must be closed at the bottom.
  along(kind, points, profile, { closed = false, base = 0, surface } = {}) {
    const k = this.kinds[kind] || { tile: [1, 1] }, n = points.length, ends = [], dirs = Array.from({ length: closed ? n : n - 1 }, (_, i) => { const [a, b] = [points[i], points[(i + 1) % n]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l]; });
    for (let i = 0; i < n; i++) { // cut corners on the slant
      const a = dirs[i - 1] || (closed ? dirs[n - 1] : dirs[0]), b = dirs[i] || (closed ? dirs[0] : a), m = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(...m), right = [m[1] / l, -m[0] / l], wide = 1 / Math.max(0.3, right[0] * a[1] - right[1] * a[0]);
      ends.push(profile.map(([x, y]) => [points[i][0] + right[0] * wide * x, base + y, points[i][1] + right[1] * wide * x]));
    }
    const [wide, high] = k.tile, tall = Math.max(...profile.map(p => p[1])), low = [0]; for (let j = 1; j < profile.length; j++) low.push(low.at(-1) + Math.hypot(profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]));
    let far = 0; dirs.forEach(([, , len], i) => {
      const A = ends[i], B = ends[(i + 1) % n], pieces = Math.max(1, Math.ceil(len / 30)), mix = (p, q, t) => p.map((v, c) => v + (q[c] - v) * t);
      for (let s = 0; s < pieces; s++) for (let j = 1; j < profile.length; j++) {
        const [t0, t1] = [s / pieces, (s + 1) / pieces], c = [mix(A[j - 1], B[j - 1], t0), mix(A[j - 1], B[j - 1], t1), mix(A[j], B[j], t1), mix(A[j], B[j], t0)], U = [t0, t1].map(t => (far + t * len) / wide), V = high ? [low[j - 1] / high, low[j] / high] : [1 - profile[j - 1][1] / tall, 1 - profile[j][1] / tall], off = Math.floor(U[0]);
        this.quad(kind, c, [[U[0] - off, V[0]], [U[1] - off, V[0]], [U[1] - off, V[1]], [U[0] - off, V[1]]], surface);
      }
      far += len;
    });
  }
  // Invisible wall: closed box shape along the points.
  barrier(points, thick, height, { closed = true, base = 0, surface = SURFACE.CEMENTWALLS } = {}) {
    const h = thick / 2; this.along(null, points, [[-h, 0], [-h, height], [h, height], [h, 0]], { closed, base, surface });
  }
  // Upright box: size [x, y, z], uv for sides and top as [u0, v0, u1, v1] of the picture.
  box(kind, at, turn, size, { base = 0, faces, surface } = {}) {
    const put = place(at, turn), [w, h, d] = size.map((v, i) => i === 1 ? v : v / 2), P = (x, y, z) => { const [a, b] = put([x, z]); return [a, base + y, b]; }, f = faces || { side: [0, 0, 1, 1], end: [0, 0, 1, 1], top: [0, 0, 1, 1] };
    const uv = ([a, b, c, e]) => [[a, e], [a, b], [c, b], [c, e]];
    const side = (p, q, r) => this.quad(kind, [P(p[0], 0, p[1]), P(p[0], h, p[1]), P(q[0], h, q[1]), P(q[0], 0, q[1])], uv(r), surface);
    side([w, -d], [w, d], f.side); side([-w, d], [-w, -d], f.side); side([w, d], [-w, d], f.end); side([-w, -d], [w, -d], f.back || f.end);
    this.quad(kind, [P(-w, h, -d), P(-w, h, d), P(w, h, d), P(w, h, -d)], uv(f.top), surface);
  }
  // Wheel standing upright, its axle across `turn`. face, tread: places in the picture [left, top, right, bottom].
  wheel(kind, at, turn, [x, y, z], radius, wide, face, tread) {
    const put = place(at, turn), n = 16, P = (s, a, r = radius) => { const [u, v] = put([x + s * wide / 2, z + r * Math.sin(a)]); return [u, y + r * Math.cos(a), v]; }, F = (a, r) => [(face[0] + face[2]) / 2 + (face[2] - face[0]) / 2 * r * Math.sin(a), (face[1] + face[3]) / 2 - (face[3] - face[1]) / 2 * r * Math.cos(a)];
    for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n, b = 2 * Math.PI * (i + 1) / n, [u0, v0, u1, v1] = tread; this.quad(kind, [P(-1, a), P(-1, b), P(1, b), P(1, a)], [[u0, v0], [u0, v1], [u1, v1], [u1, v0]]); for (const s of [-1, 1]) this.quad(kind, s > 0 ? [P(1, a), P(1, b), P(1, b, 0.01), P(1, a, 0.01)] : [P(-1, b), P(-1, a), P(-1, a, 0.01), P(-1, b, 0.01)], s > 0 ? [F(a, 1), F(b, 1), F(b, 0.02), F(a, 0.02)] : [F(b, 1), F(a, 1), F(a, 0.02), F(b, 0.02)]); }
  }
  post(at, radius, height, surface = SURFACE.CEMENTWALLS) { // touch only, the lamp itself is a stock model
    const n = 8, ring = Array.from({ length: n }, (_, i) => heading(360 * i / n)), P = (i, y) => [at[0] + radius * ring[i % n][0], y, at[1] + radius * ring[i % n][1]];
    for (let i = 0; i < n; i++) this.quad(null, [P(i + 1, 0), P(i + 1, height), P(i, height), P(i, 0)], [], surface);
  }
  // Kerbed island with rounded ends: a concrete rim and something else inside.
  island(rim, inside, at, turn, [w, l], { high = 0.12, broad = 0.2, corner = 1, surface = SURFACE.PAVEMENT } = {}) {
    const put = place(at, turn), round = (hw, hl, r) => [[1, 1, 0], [1, -1, 90], [-1, -1, 180], [-1, 1, 270]].flatMap(([sx, sz, a]) => arc([sx * (hw - r), sz * (hl - r)], r, a, a + 90, r * 0.4)).map(put);
    const outer = round(w / 2, l / 2, corner), inner = round(w / 2 - broad, l / 2 - broad, corner - broad), n = outer.length, V = (p, y) => [p[0], y, p[1]];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, m = Math.hypot(outer[j][0] - outer[i][0], outer[j][1] - outer[i][1]) / 2;
      if (m < 1e-6) continue;
      this.quad(rim, [V(outer[j], 0), V(outer[j], high), V(outer[i], high), V(outer[i], 0)], [[m, 0.6], [m, 0.5], [0, 0.5], [0, 0.6]], surface);
      this.quad(rim, [V(outer[i], high), V(outer[j], high), V(inner[j], high), V(inner[i], high)], [[0, 0.3], [m, 0.3], [m, 0.45], [0, 0.45]], surface);
    }
    const uv = Object.fromEntries(Object.entries(this.kinds[inside].planar).map(([u, r]) => [u, inner.flatMap(p => flatUv(r, p, at))])), faces = [];
    for (let i = 2; i < n; i++) faces.push(0, i - 1, i);
    const flat = inner.flatMap(p => V(p, high - 0.02)); this.add(inside, flat, inner.flatMap(() => [0, 1, 0]), uv, faces); this.solid(surface, inner.flatMap(p => V(p, high)), faces);
  }
}

function dashes(points, on, off) { // cuts a way into pieces. Points closer than 5 cm are left out: on a bend they turn a triangle over
  const out = []; let run = [points[0]], left = on, draw = true;
  for (let i = 1; i < points.length; i++) {
    let [a, b] = [points[i - 1], points[i]], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (len > left) { const t = left / len; a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; if (draw) { run.push(a); out.push(run); } len -= left; draw = !draw; run = [a]; left = draw ? on : off; }
    left -= len; if (draw) run.push(b);
  }
  if (draw && run.length > 1) out.push(run); return out.filter(r => r.slice(1).every((p, i) => Math.hypot(p[0] - r[i][0], p[1] - r[i][1]) > 0.05) || r.length > 2).map(r => r.filter((p, i) => !i || Math.hypot(p[0] - r[i - 1][0], p[1] - r[i - 1][1]) > 0.05)).filter(r => r.length > 1);
}

module.exports = { Shapes, SURFACE, random, noise, heading, place, arc, dashes, FONT };
