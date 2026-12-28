// Makes panels from closed lines on the skin: an even net of triangles that ends exactly on the line, with the true normals of the skin, a
// small round edge and a flange that goes in, so that the gap between two panels is a real groove.
//   panel({ name, chart, legs, holes, h, edge, ... })  returns a Part (mesh.js), left half of the car
//   material 'steel' (bare metal) or 'paint' (painted skin); both read the paint sheet. legs: [[line, kind, own distance of points], ...]. kind: 'gap' half a gap wide, round edge, flange   'lip' the same without the half gap   'arch' edge of a wheel opening
//                                    'seam' joins a neighbour without a groove   'mid' the middle of the car
'use strict';
const S = require('./surface.js'), A = require('./arches.js'), { fill, inside, evenly, Part } = require('./mesh.js'), { sub, add, dot, cross, unit, step } = require('./maths.js'), { facing } = require('./sheet.js');

// ---- charts: flat maps of a piece of skin. to(p) gives the place on the map, from(u, v, f) the point of the skin f there ----
const Y0 = 0.45, R = 0.9;
const CHART = {
  top: { to: p => [p[0], p[2]], from: (u, v, f) => S.hit([u, 1.4, v], [0, -1, 0], 1.4, f) },
  // straight in from the side below Y0, turning over the roof above it
  flank: { to: ([x, y, z]) => [z, y < Y0 ? y - Y0 : R * Math.atan2(y - Y0, x)], from: (z, v, f) => { if (v < 0) return S.hit([1.2, Y0 + v, z], [-1, 0, 0], 1.2, f); const c = Math.cos(v / R), s = Math.sin(v / R); return S.hit([1.25 * c, Y0 + 1.25 * s, z], [-c, -s, 0], 1.25, f); } },
};
// round the car along the outline: level below y0, looking more and more down above it
function ringChart(outline, y0, k) {
  const P = outline, n = P.length, N = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }), s0 = P[0][2], ds = (P[n - 1][2] - s0) / (n - 1);
  const at = s => { const t = Math.max(0, Math.min(n - 1.0001, (s - s0) / ds)), i = t | 0, q = t - i; return [P[i][0] + (P[i + 1][0] - P[i][0]) * q, P[i][1] + (P[i + 1][1] - P[i][1]) * q, N[i][0] + (N[i + 1][0] - N[i][0]) * q, N[i][1] + (N[i + 1][1] - N[i][1]) * q]; };
  return {
    to([x, y, z]) { // the normal of the outline that goes through the point
      let b = 0, best = 1e9; for (let i = 0; i < n; i++) { const d = (P[i][0] - x) ** 2 + (P[i][1] - z) ** 2; if (d < best) { best = d; b = i; } }
      let s = P[b][2]; for (let i = 0; i < 12; i++) { const [px, pz, nx, nz] = at(s), u = -(x - px) * nz + (z - pz) * nx; s += u * 0.8; if (Math.abs(u) < 1e-7) break; }
      const [px, pz, nx, nz] = at(s), d = -((x - px) * nx + (z - pz) * nz); return [s, y <= y0 ? y : Math.max(y0, (y - d * k * y0) / (1 - d * k))];
    },
    from(s, v, f) { const [px, pz, nx, nz] = at(s), m = k * Math.max(0, v - y0), l = Math.sqrt(1 + m * m), o = 0.15; return S.hit([px + nx * o, v + m * o, pz + nz * o], [-nx / l, -m / l, -nz / l], 1.2, f); },
  };
}
// The outline of the car seen from above at one height, between the middle and z = end: [x, z, length so far]. dir -1: nose, 1: tail.
function outline(y, dir, end) {
  const raw = [], c = [0, 1.45 * dir]; for (let i = 0; i <= 400; i++) { const a = i / 400 * Math.PI / 2, q = S.hit([1.4 * Math.sin(a), y, c[1] + 1.4 * Math.cos(a) * dir], [-Math.sin(a), 0, -Math.cos(a) * dir], 1.4); if (q && q[2] * dir >= end * dir) raw.push([q[0], q[2]]); }
  if (dir > 0) raw.reverse(); // both run the same way round the car, so that the chart looks outwards
  const l = [0]; for (let i = 1; i < raw.length; i++) l.push(l[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1])); const out = [], N = 220; let k = 1;
  for (let i = 0; i <= N; i++) { const s = l.at(-1) * i / N; while (k < l.length - 1 && l[k] < s) k++; const t = (s - l[k - 1]) / (l[k] - l[k - 1] || 1); out.push([raw[k - 1][0] + (raw[k][0] - raw[k - 1][0]) * t, raw[k - 1][1] + (raw[k][1] - raw[k - 1][1]) * t, s]); }
  for (let r = 0; r < 12; r++) for (let i = 1; i < N; i++) for (const c of [0, 1]) out[i][c] = (out[i - 1][c] + 2 * out[i][c] + out[i + 1][c]) / 4; return out; // rounder than the body, so that neighbouring rays never cross
}
CHART.nose = ringChart(outline(0.50, -1, -1.60), 0.545, 3); CHART.tail = ringChart(outline(0.52, 1, 1.70), 0.62, 4);

const project = (p, f) => { let q = p; for (let i = 0; i < 5; i++) { const d = f(...q); if (Math.abs(d) < 1e-7) break; q = add(q, S.normal(...q, 0.0015, f), -d); } return Math.abs(q[0]) < 1e-5 ? [0, q[1], q[2]] : q; };
const solve = (m1, m2, n, a, b) => { // vector in the tangent plane that lies a from the first line and b from the second
  const c = dot(m1, m2), det = 1 - c * c; if (det < 0.012) { const m = unit(add(m1, m2)); return m.map(v => v * (a + b) / 2); }
  const s = (a - b * c) / det, t = (b - a * c) / det, u = add(m1.map(v => v * s), m2, t), l = Math.hypot(...u), most = 3.2 * Math.max(Math.abs(a), Math.abs(b)); return l > most ? u.map(v => v * most / l) : u;
};
// Inside the edge of a wheel opening the fender turns in: a flat lip 14 mm wide, then up behind the skin, so that nobody sees an edge without thickness.
function underArch(e, w) {
  const which = e[2] < 0 ? 'front' : 'rear', [cz, cy] = A.ARCH[which].at, dz = e[2] - cz, dy = e[1] - cy, l = Math.hypot(dz, dy), d = [0, dy / l, dz / l], IN = [-1, 0, 0], p = add(e, IN, 0.014), q = add(add(e, IN, 0.020), d, 0.035);
  return [[p, w], [p, IN], [q, IN]];
}

// Edge settings of the detail levels: half a gap, radius of its round edge, radius of a free edge, depth of the flange, steps round the edge.
const EDGE = { near: { gap: 0.0019, r: 0.0023, free: 0.0032, deep: 0.016, steps: 2 }, mid: { gap: 0.0019, r: 0.0026, free: 0.0035, deep: 0.014, steps: 1 }, far: null };
// Points along a ridge at fixed places of the chart, so that neighbouring ridges get their points in step and no dent comes between them.
function inRows(l, step, shift = 0) {
  if (l[0][0] > l.at(-1)[0]) l = l.slice().reverse();
  const out = [l[0]], end = l.at(-1);
  for (let n = Math.ceil(l[0][0] / step - shift), i = 1; ; n++) {
    const s = (n + shift) * step; if (s > end[0] - step * 0.4) break; if (s < l[0][0] + step * 0.4) continue;
    while (i < l.length - 1 && l[i][0] < s) i++;
    const [a, b] = [l[i - 1], l[i]], t = (s - a[0]) / (b[0] - a[0] || 1); out.push([s, a[1] + (b[1] - a[1]) * t]);
  }
  return [...out, end];
}
// Edges and walls that look straight forwards or backwards in the middle of the side take their picture from the side view: seen from the front they
// would share a place on the sheet with the bumpers.
const sideways = (m, points) => { const z = points.reduce((s, p) => s + p[2], 0) / 3, y = points.reduce((s, p) => s + p[1], 0) / 3, x = Math.abs(points[0][0]), v = facing(m, y < 0.27); return x > 0.5 && (v === 'rear' && z < 1.90 || v === 'front' && z > -1.80) ? 'left' : null; };
function panel({ name, material = 'steel', chart, legs, holes = [], h = 0.024, line = 0.012, edge = EDGE.near, field = S.field, lift = 0, deep = 0, more = {}, part = null, stretch = 1.5, round = 0.0015, ridges = [], ridgeStep = h * 0.62, rows = false }) {
  const C = typeof chart === 'string' ? CHART[chart] : chart, f = lift ? (x, y, z) => field(x, y, z) - lift : field, P = part || new Part(name, material, /^(steel|paint)$/.test(material) ? { view: sideways, ...more } : more), loops = [], rims = [], place = new Map();
  for (const [li, list] of [legs, ...holes].entries()) {
    // Points of the loop with the kind of the leg that starts at each of them.
    let pts = [], kind = []; for (const [l, k, own] of list) { const e = evenly(l, own || (k === 'mid' ? line * 0.6 : line), false); for (let i = 0; i < e.length - 1; i++) { pts.push(e[i]); kind.push(k); } }
    { const p = [], q = []; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; if (Math.hypot(...sub(a, b)) > 1e-5) { p.push(a); q.push(kind[i]); } }); pts = p; kind = q; }
    const flat = pts.map(C.to), n = pts.length; let area = 0; flat.forEach((p, i) => { const q = flat[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }); if ((area > 0) === (li > 0)) { pts.reverse(); kind.reverse(); kind.push(kind.shift()); }
    const N = pts.map(p => S.normal(...p, 0.0015, f)), t = pts.map((p, i) => unit(sub(pts[(i + 1) % n], p))); let vote = 0; const map = pts.map(C.to);
    pts.forEach((p, i) => { if (i % 5) return; const m = cross(N[i], t[i]), a = C.to(add(p, m, 0.002)), d = [a[0] - map[i][0], a[1] - map[i][1]], q = map[(i + 1) % n], e = [q[0] - map[i][0], q[1] - map[i][1]]; vote += Math.sign(e[0] * d[1] - e[1] * d[0]); });
    const way = vote > 0 ? 1 : -1, wide = k => edge && k === 'gap' ? edge.gap + edge.r : edge && (k === 'lip' || k === 'arch') ? edge.free : 0, has = k => +(wide(k) > 0), rim = [];
    for (let i = 0; i < n; i++) { // where the flat part of the panel ends
      const j = (i + n - 1) % n, k1 = kind[j], k2 = kind[i], m1 = unit(cross(N[i], t[j])).map(v => v * way), m2 = unit(cross(N[i], t[i])).map(v => v * way), move = wide(k1) || wide(k2);
      // Where a gap meets the middle of the car the corner goes straight along the middle.
      const corner = of => { const a = of(k1), b = of(k2); if (Math.abs(pts[i][0]) < 1e-5 && (k1 === 'mid') !== (k2 === 'mid')) { const m = k1 === 'mid' ? m2 : m1, u = unit([0, m[1], m[2]]); return u.map(v => v * (a + b) / dot(m, u)); } return solve(m1, m2, N[i], a, b); };
      const q = project(move ? add(pts[i], corner(wide)) : pts[i], f), out = move ? corner(has).map(v => -v) : null;
      const m = S.normal(...q, round, f); if (q[0] === 0) m[0] = 0; rim.push({ q, n: m, out, kind: k2, before: k1, id: P.add(q, m) });
    }
    loops.push(rim.map(r => C.to(r.q))); rims.push(rim);
  }
  // ---- the net ----
  const fixed = ridges.flatMap(l => (rows ? inRows(l.map(C.to), ridgeStep) : evenly(l, ridgeStep, false).map(C.to)).map(p => [...p, ridgeStep * (rows ? 0.2 : 0.32)])), net = fill(loops, h, fixed), ids = new Array(net.points.length), lines = net.loops.flat(), flat = net.points.slice(); rims.flat().forEach((r, i) => ids[lines[i]] = r.id);
  const put = (u, v) => { const p = C.from(u, v, f); if (!p) return -1; if (Math.abs(p[0]) < 1e-5) p[0] = 0; const n = S.normal(...p, round, f); return P.add(p, n); };
  for (let i = 0; i < flat.length; i++) if (ids[i] === undefined) ids[i] = put(...flat[i]);
  let T = net.triangles.filter(t => t.every(i => ids[i] >= 0)); const long = h * stretch, far = (a, b) => Math.hypot(...sub(P.P[ids[a]], P.P[ids[b]]));
  for (let pass = 0; pass < 5; pass++) { // edges that the map made too long are halved
    const count = new Map(), key = (a, b) => a < b ? a * 1e6 + b : b * 1e6 + a; for (const t of T) for (let e = 0; e < 3; e++) { const k = key(t[e], t[(e + 1) % 3]); count.set(k, (count.get(k) || 0) + 1); }
    const cut = new Map(); for (const t of T) for (let e = 0; e < 3; e++) { const a = t[e], b = t[(e + 1) % 3], k = key(a, b); if (count.get(k) === 2 && !cut.has(k) && far(a, b) > long) { const u = (flat[a][0] + flat[b][0]) / 2, v = (flat[a][1] + flat[b][1]) / 2, id = put(u, v); if (id < 0) continue; flat.push([u, v]); ids.push(id); cut.set(k, flat.length - 1); } }
    if (!cut.size) break; const next = [];
    for (const [a, b, c] of T) { const ab = cut.get(key(a, b)), bc = cut.get(key(b, c)), ca = cut.get(key(c, a)), m = +(ab !== undefined) + +(bc !== undefined) + +(ca !== undefined);
      if (!m) next.push([a, b, c]); else if (m === 3) next.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
      else { const r = ab !== undefined && ca === undefined || m === 1 && ab !== undefined ? [a, b, c, ab, bc] : bc !== undefined && (ab === undefined) ? [b, c, a, bc, ca] : [c, a, b, ca, ab]; const [x, y, z, xy, yz] = r; if (yz === undefined) next.push([x, xy, z], [xy, y, z]); else if (far(x, yz) < far(xy, z)) next.push([xy, y, yz], [x, xy, yz], [x, yz, z]); else next.push([xy, y, yz], [x, xy, z], [xy, yz, z]); } }
    T = next;
  }
  for (const [a, b, c] of T) P.facing(ids[a], ids[b], ids[c]);
  // ---- round edges and flanges ----
  if (edge) for (const rim of rims) {
    const rows = (r, kind) => { const key = kind + r.id; if (place.has(key)) return place.get(key); const { q, n, out } = r, w = unit(out), list = [r.id], R = kind === 'gap' ? edge.r : edge.free, c = add(q, n, -R);
      for (let s = 1; s <= edge.steps; s++) { const a = s / edge.steps * Math.PI / 2, m = add(n.map(v => v * Math.cos(a)), w, Math.sin(a)), mm = m; list.push(P.add(add(add(c, n, R * Math.cos(a)), out, R * Math.sin(a)), unit(mm))); }
      const e = add(c, out, R); if (r.stop) { place.set(key, list); return list; }
      if (kind === 'arch') for (const [p, m] of underArch(e, w)) list.push(P.add(p, m));
      else list.push(P.add(add(e, n, -(deep || edge.deep)), w)); place.set(key, list); return list; };
    for (let i = 0; i < rim.length; i++) { const a = rim[i], b = rim[(i + 1) % rim.length], k = a.kind; if (k !== 'gap' && k !== 'lip' && k !== 'arch' || !a.out || !b.out) continue; const A = rows(a, k), B = rows(b, k); for (let s = 1; s < A.length; s++) { const v = [A[s - 1], B[s - 1], B[s], A[s]]; P.facing(v[0], v[1], v[2]); P.facing(v[0], v[2], v[3]); } }
  }
  return P;
}
// A dark strip behind a gap, so that light does not shine through between the flanges.
function backing(P, line, { h = 0.03, deep = 0.013, half = 0.011, field = S.field } = {}) {
  const l = evenly(line, h, false), a = [], b = []; l.forEach((p, i) => { const n = S.normal(...p, 0.0015, field), t = unit(sub(l[Math.min(l.length - 1, i + 1)], l[Math.max(0, i - 1)])), m = unit(cross(n, t)), c = add(p, n, -deep); a.push(P.add(add(c, m, half), n)); b.push(P.add(add(c, m, -half), n)); });
  P.strip(a, b); return P;
}
module.exports = { panel, backing, project, CHART, EDGE, ringChart, outline, inside };
