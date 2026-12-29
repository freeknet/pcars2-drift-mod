// Makes panels from closed lines on the skin: an even net of triangles that ends exactly on the line, with the true normals of the skin, a
// small round edge and a flange that goes in, so that the gap between two panels is a real groove.
//   panel({ name, chart, legs, holes, h, edge, ... })  returns a Part (mesh.js), left half of the car
//   legs: [[line, kind, own distance of points], ...]. kind: 'gap' half a gap wide, round edge, flange   'lip' the same without the half gap   'arch' edge of a wheel opening
//                                    'seam' joins a neighbour without a groove   'mid' the middle of the car
//   ridges: lines on the skin that get points of their own, for sharp bends (`line.apart`: how near they may come to a point that is there already)
//   strips: [{ line, d: [...], leg, only }, ...]. Rows of points beside a line, d apart from it on the map (a function (s, v) gives the place itself), each
//           point next to one of the line. Where the skin bends along a seam, only such rows in step give a straight reflection; `leg`: it is a leg of this panel, `only`: (s, v) => where on the map
'use strict';
const S = require('./surface.js'), D = require('./drawing.js'), K = require('./kit.js'), { fill, inside, evenly, Part } = require('./mesh.js'), { sub, add, dot, cross, unit, step } = require('./maths.js'), { facing } = require('./sheet.js');

// ---- charts: flat maps of a piece of skin. to(p) gives the place on the map, from(u, v, f) the point of the skin f there ----
const Y0 = 0.45, R = 0.9;
const CHART = {
  top: { to: p => [p[0], p[2]], from: (u, v, f) => S.hit([u, 1.4, v], [0, -1, 0], 1.4, f) },
  // straight in from the side below Y0, turning over the roof above it
  flank: { to: ([x, y, z]) => [z, y < Y0 ? y - Y0 : R * Math.atan2(y - Y0, x)], from: (z, v, f) => { if (v < 0) return S.hit([1.2, Y0 + v, z], [-1, 0, 0], 1.2, f); const c = Math.cos(v / R), s = Math.sin(v / R); return S.hit([1.25 * c, Y0 + 1.25 * s, z], [-c, -s, 0], 1.25, f); } },
};
// round the car along the outline: level below y0, looking more and more down above it
function ringChart(outline, y0, k) {
  const P = outline.pts.map(([x, z, s]) => [x, D.mapZ(z), s]), n = P.length, N = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }), s0 = P[0][2], ds = (P[n - 1][2] - s0) / (n - 1);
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
CHART.nose = ringChart(S.plan, 0.43, 2.2); CHART.tail = ringChart(S.plan, 0.43, 2.2); CHART.lamps = ringChart(S.planTail, 0.62, 5);

const project = (p, f) => { let q = p; for (let i = 0; i < 5; i++) { const d = f(...q); if (Math.abs(d) < 1e-7) break; q = add(q, S.normal(...q, 0.0015, f), -d); } return Math.abs(q[0]) < 1e-5 ? [0, q[1], q[2]] : q; };
const solve = (m1, m2, n, a, b) => { // vector in the tangent plane that lies a from the first line and b from the second
  const c = dot(m1, m2), det = 1 - c * c; if (det < 0.012) { const m = unit(add(m1, m2)); return m.map(v => v * (a + b) / 2); }
  const s = (a - b * c) / det, t = (b - a * c) / det, u = add(m1.map(v => v * s), m2, t), l = Math.hypot(...u), most = 3.2 * Math.max(Math.abs(a), Math.abs(b)); return l > most ? u.map(v => v * most / l) : u;
};
// Inside the edge of a wheel opening the fender goes on: low down in front of and behind the wheel first 4 cm inwards, in paint (photos 01, 03 and 04),
// then outwards behind the skin to the liner. The rear side of the front opening has no such inner wall: a steered wheel would touch it.
// Over the wheel the lip is rolled flat, as drifters do it: 3 mm thick instead of 8. That is room for a steered tyre, and nobody sees it.
const aroundWheel = p => { const { at: [cz, cy] } = K.ARCH[p[2] < 0 ? 'front' : 'rear']; return Math.atan2(p[2] - cz, p[1] - cy) * 180 / Math.PI; }, full = p => step(38, 55, Math.abs(aroundWheel(p))); // full: 0 over the wheel, 1 where the lip has its full thickness
function underArch(e, w) {
  const which = e[2] < 0 ? 'front' : 'rear', { at: [cz, cy], room } = K.ARCH[which], dz = e[2] - cz, dy = e[1] - cy, l = Math.hypot(dz, dy), a = aroundWheel(e), wall = which === 'front' && a > 0 ? 0 : step(48, 80, Math.abs(a)), deep = 0.001 + 0.004 * full(e) + 0.038 * wall, d = unit([0, dy / l * step(0.09, 0.24, e[1]), dz / l]), more = Math.max(0.010, room(a) + 0.004 - l), IN = [-1, 0, 0], p = add(e, IN, deep), out = [[p, w], [p, IN]];
  for (const t of [0.35, 0.7, 1]) { const q = add(p, d, more * t), skin = S.side(q[2], q[1]); out.push([[Math.min(p[0], skin ? skin[0] - 0.007 : p[0]) - (t === 1 ? 0.024 * (1 - wall) : 0), q[1], q[2]], IN]); }
  return out;
}

// Edge settings of the detail levels: half a gap, radius of its round edge, radius of a free edge and of the rolled edge over a wheel, depth of the
// flange, steps round the edge.
const EDGE = { near: { gap: 0.0019, r: 0.0023, free: 0.0032, arch: 0.0020, deep: 0.016, steps: 2 }, mid: { gap: 0.0019, r: 0.0026, free: 0.0035, arch: 0.0020, deep: 0.014, steps: 1 }, far: null };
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
// Walls inside the wheel openings take the paint of the edge they start at: seen straight from the front or the rear they would share a place
// on the sheet with the bumpers. The side of the apron belongs to the side view up to its flat rear end, and above that end over the valley and onto the
// round bumper: with two changes of view there, a stripe would break in the valley.
const sideways = (m, points) => { const z = points.reduce((s, p) => s + p[2], 0) / 3, y = points.reduce((s, p) => s + p[1], 0) / 3, x = Math.abs(points[0][0]), v = facing(m, y < 0.27); return x > 0.6 && (v === 'rear' && (z < 1.98 && y < 0.6 || z < 2.06 && y > 0.28 && y < 0.5 && Math.abs(m[0]) > 0.5 * Math.hypot(...m)) || v === 'front' && z > -0.95) ? 'left' : null; };
function panel({ name, material = 'paint', chart, legs, holes = [], h = 0.024, line = 0.012, edge = EDGE.near, field = S.field, lift = 0, deep = 0, more = {}, part = null, stretch = 1.5, round = 0.0015, ridges = [], ridgeStep = h * 0.62, rows = false, strips = [] }) {
  const C = typeof chart === 'string' ? CHART[chart] : chart, f = lift ? (x, y, z) => field(x, y, z) - lift : field, P = part || new Part(name, material, material === 'paint' ? { view: sideways, ...more } : more), loops = [], rims = [], place = new Map();
  for (const [li, list] of [legs, ...holes].entries()) {
    // Points of the loop with the kind of the leg that starts at each of them.
    let pts = [], kind = []; for (const [l, k, own] of list) { const e = evenly(l, own || (k === 'mid' ? line * 0.6 : line), false); for (let i = 0; i < e.length - 1; i++) { pts.push(e[i]); kind.push(k); } }
    { const p = [], q = []; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; if (Math.hypot(...sub(a, b)) > 1e-5) { p.push(a); q.push(kind[i]); } }); pts = p; kind = q; }
    const flat = pts.map(C.to), n = pts.length; let area = 0; flat.forEach((p, i) => { const q = flat[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }); if ((area > 0) === (li > 0)) { pts.reverse(); kind.reverse(); kind.push(kind.shift()); }
    const N = pts.map(p => S.normal(...p, 0.0015, f)), t = pts.map((p, i) => unit(sub(pts[(i + 1) % n], p))); let vote = 0; const map = pts.map(C.to);
    pts.forEach((p, i) => { if (i % 5) return; const m = cross(N[i], t[i]), a = C.to(add(p, m, 0.002)), d = [a[0] - map[i][0], a[1] - map[i][1]], q = map[(i + 1) % n], e = [q[0] - map[i][0], q[1] - map[i][1]]; vote += Math.sign(e[0] * d[1] - e[1] * d[0]); });
    const way = vote > 0 ? 1 : -1, rim = [];
    for (let i = 0; i < n; i++) { // where the flat part of the panel ends
      const free = edge && edge.arch + (edge.free - edge.arch) * full(pts[i]), wide = k => !edge ? 0 : k === 'gap' ? edge.gap + edge.r : k === 'arch' ? free : k === 'lip' ? edge.free : 0, has = k => +(wide(k) > 0);
      const j = (i + n - 1) % n, k1 = kind[j], k2 = kind[i], m1 = unit(cross(N[i], t[j])).map(v => v * way), m2 = unit(cross(N[i], t[i])).map(v => v * way), move = wide(k1) || wide(k2);
      // Where a gap meets the middle of the car the corner goes straight along the middle.
      const corner = of => { const a = of(k1), b = of(k2); if (Math.abs(pts[i][0]) < 1e-5 && (k1 === 'mid') !== (k2 === 'mid')) { const m = k1 === 'mid' ? m2 : m1, u = unit([0, m[1], m[2]]); return u.map(v => v * (a + b) / dot(m, u)); } return solve(m1, m2, N[i], a, b); };
      const q = project(move ? add(pts[i], corner(wide)) : pts[i], f), out = move ? corner(has).map(v => -v) : null;
      const m = S.normal(...q, round, f); if (q[0] === 0) m[0] = 0; rim.push({ q, n: m, out, kind: k2, before: k1, free, id: P.add(q, m) });
    }
    loops.push(rim.map(r => C.to(r.q))); rims.push(rim);
  }
  // ---- the net ----
  const beside = strips.flatMap(({ line: l, d, leg = true, only = () => true }) => {
    const m = evenly(l, leg ? line : ridgeStep, false).map(C.to), out = m.map((p, i) => { const a = m[Math.max(0, i - 1)], b = m[Math.min(m.length - 1, i + 1)], q = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / q, (a[0] - b[0]) / q]; }), k = m.length >> 1, way = !leg || inside(loops, m[k][0] + out[k][0] * 0.004, m[k][1] + out[k][1] * 0.004) ? 1 : -1;
    return d.flatMap((w, j) => m.map((p, i) => typeof w === 'function' ? w(...p) : [p[0] + out[i][0] * w * way, p[1] + out[i][1] * w * way]).filter(p => p && only(...p)).map(p => [...p, 0.0045]));
  });
  const fixed = [...beside, ...ridges.flatMap(l => (rows ? inRows(l.map(C.to), ridgeStep) : evenly(l, ridgeStep, false).map(C.to)).map(p => [...p, l.apart || ridgeStep * (rows ? 0.2 : 0.32)]))], net = fill(loops, h, fixed), ids = new Array(net.points.length), lines = net.loops.flat(), flat = net.points.slice(); rims.flat().forEach((r, i) => ids[lines[i]] = r.id);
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
    const rows = (r, kind) => { const key = kind + r.id; if (place.has(key)) return place.get(key); const { q, n, out } = r, w = unit(out), list = [r.id], R = kind === 'gap' ? edge.r : kind === 'arch' ? r.free : edge.free, c = add(q, n, -R);
      for (let s = 1; s <= edge.steps; s++) { const a = s / edge.steps * Math.PI / 2, m = add(n.map(v => v * Math.cos(a)), w, Math.sin(a)), mm = m; list.push(P.add(add(add(c, n, R * Math.cos(a)), out, R * Math.sin(a)), unit(mm))); }
      const e = add(c, out, R); if (r.stop) { place.set(key, list); return list; }
      if (kind === 'arch') for (const [p, m] of underArch(e, w)) list.push(P.add(p, m));
      else list.push(P.add(add(e, n, -(r.kind === 'arch' || r.before === 'arch' ? 0.005 : deep || edge.deep)), w)); place.set(key, list); return list; }; // at a wheel opening the wall behind the skin is only 5 mm deep, a deeper flange would stand out of it as a spike
    for (let i = 0; i < rim.length; i++) { const a = rim[i], b = rim[(i + 1) % rim.length], k = a.kind; if (k !== 'gap' && k !== 'lip' && k !== 'arch' || !a.out || !b.out) continue; const A = rows(a, k), B = rows(b, k); for (let s = 1; s < A.length; s++) { const v = [A[s - 1], B[s - 1], B[s], A[s]], like = k === 'gap' && s <= edge.steps ? [a.id, b.id] : null; P.facing(v[0], v[1], v[2], like); P.facing(v[0], v[2], v[3], like); } } // a round edge takes its paint from the view of the panel, or its triangles change views one by one and the gap looks like a saw
  }
  return P;
}
// A dark strip behind a gap, so that light does not shine through between the flanges.
function backing(P, line, { h = 0.03, deep = 0.013, half = 0.011, field = S.field } = {}) {
  const l = evenly(line, h, false), a = [], b = []; l.forEach((p, i) => { const n = S.normal(...p, 0.0015, field), t = unit(sub(l[Math.min(l.length - 1, i + 1)], l[Math.max(0, i - 1)])), m = unit(cross(n, t)), c = add(p, n, -deep); a.push(P.add(add(c, m, half), n)); b.push(P.add(add(c, m, -half), n)); });
  P.strip(a, b); return P;
}
module.exports = { panel, backing, project, CHART, EDGE, ringChart, inside };
