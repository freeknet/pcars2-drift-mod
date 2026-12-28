// Is the shell of the RX-7 in order, and do the wheels fit under it?   node kit/rx7/shape/check.js
//   meshes()  points per part, triangle budget, broken numbers, normals of length 1, triangles that look the wrong way, uvs on the sheet
//   gaps()    closest distance from every part of body.js and glass.js to the real tyre and rim, over the whole steering and suspension travel.
//             The wheel goes its real way, on the five rods of the built car. Less than 2 mm is a fault, at every detail level.
//             "bump" in stance.json is how far up it looks. The 42 mm in front are not a stop that somebody measured: they are as far as the fender
//             is free. At 50 mm a steered tyre touches. Why the wheel should not get there: docs/own-body.md, "Not proven or not there"
//   light()   the edge of the windscreen from many sides: does light come through beside the glass or the white strip, or shine on the edge of the paint?
'use strict';
const fs = require('fs'), path = require('path'), stance = require('../stance.json'), wheels = require('../parts/wheels.js'), S = require('./surface.js'), { L } = require('./lines.js'), { evenly } = require('./mesh.js'), { add, unit } = require('./maths.js'), RAD = Math.PI / 180;
const MODULES = ['body', 'glass'], BUDGET = { near: 120000, mid: 30000, far: 6000 }, MOST = 65535, LEAST = 0.002;
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const triangle = (p, t, from = p.positions) => [0, 1, 2].map(k => { const i = 3 * p.indices[t + k]; return [from[i], from[i + 1], from[i + 2]]; });
const load = detail => MODULES.flatMap(m => require(path.join('..', 'parts', m + '.js')).build({ stance, detail }));

// ---- the meshes themselves ----
function meshes(detail) {
  const parts = load(detail), faults = [], names = new Set(); let triangles = 0, most = 0;
  for (const p of parts) {
    const n = p.positions.length / 3, bad = (what, count) => count && faults.push(`${p.name}: ${count} ${what}`); triangles += p.indices.length / 3; most = Math.max(most, n);
    if (names.has(p.name)) faults.push(p.name + ': name used twice'); names.add(p.name);
    bad('points, too many for one part', n > MOST ? n : 0); bad('broken numbers', [...p.positions, ...p.normals, ...p.uvs].filter(v => !Number.isFinite(v)).length); bad('indices without a point', p.indices.filter(i => !(i >= 0 && i < n)).length);
    if (p.normals.length !== 3 * n || p.uvs.length !== 2 * n) faults.push(p.name + ': normals or uvs do not match the points');
    let long = 0, turned = 0, flat = 0, off = 0; for (let i = 0; i < p.normals.length; i += 3) if (Math.abs(Math.hypot(p.normals[i], p.normals[i + 1], p.normals[i + 2]) - 1) > 0.002) long++;
    for (let t = 0; t < p.indices.length; t += 3) { const [a, b, c] = triangle(p, t), m = cross(sub(b, a), sub(c, a)), N = triangle(p, t, p.normals), s = dot(m, N[0]) + dot(m, N[1]) + dot(m, N[2]); if (Math.hypot(...m) < 1e-10) flat++; else if (s < 0) turned++; }
    if (p.material === 'paint') off = p.uvs.filter(v => v < 0 || v > 1).length;
    bad('normals that are not of length 1', long); bad('triangles that look the wrong way', turned); bad('triangles without area', flat); bad('uvs beside the sheet', off);
  }
  if (triangles > BUDGET[detail]) faults.push(`${triangles} triangles, more than ${BUDGET[detail]}`);
  return { detail, parts: parts.length, triangles, most, faults };
}

// ---- wheel clearance ----
// Outline of tyre plus rim as planes in (distance from the wheel middle, radius): the hull of the real mesh.
function outline(corner) {
  const pts = [[0, 0]]; for (const p of wheels.build({ stance, detail: 'near' }).filter(p => p.parent === 'wheel_' + corner)) for (let i = 0; i < p.positions.length; i += 3) pts.push([Math.abs(p.positions[i]), Math.hypot(p.positions[i + 1], p.positions[i + 2])]);
  if (pts.length < 100) throw new Error('no wheel mesh for ' + corner); pts[0][1] = Math.max(...pts.map(p => p[1])); pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const h = [], planes = [[1, 0, pts.at(-1)[0]]];
  for (const p of pts) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) >= 0) h.pop(); h.push(p); }
  for (let i = 1; i < h.length; i++) { const dx = h[i][0] - h[i - 1][0], dy = h[i][1] - h[i - 1][1], l = Math.hypot(dx, dy); if (l > 1e-6 && dx >= 0) planes.push([-dy / l, dx / l, (dx * h[i][1] - dy * h[i][0]) / l]); }
  return planes;
}
const spin = (v, k, t) => { const c = Math.cos(t), s = Math.sin(t), d = dot(v, k) * (1 - c), x = cross(k, v); return v.map((q, i) => q * c + x[i] * s + k[i] * d); };
// The way a wheel goes when it steers and springs: the rods of the finished car keep their length, the rack moves the tie rod, and the hub is lifted
// step by step. Without a build of the car: straight up, and round an upright line through its middle. That is tighter than the real thing.
const RODS = path.join(__dirname, '../../../build/cars/vehicles/physics/suspension/drift_rx7.sdfbin'), real = fs.existsSync(RODS);
const turn = (R, d) => { const a = Math.hypot(...d); if (a < 1e-12) return R; const k = d.map(v => v / a), col = [0, 1, 2].map(j => spin(R.map(r => r[j]), k, a)); return [0, 1, 2].map(i => col.map(c => c[i])); };
function solve(A, b) { const n = b.length, M = A.map((r, i) => [...r, b[i]]); for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]]; for (let r = 0; r < n; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c]; } } return M.map((r, i) => r[n] / r[i]); }
function hanging(axle) { // (rack, lift) => { c: middle of the wheel, R: how it is turned }
  const { rods } = require('../../../tools/steering.js'), shcb = require('../../../tools/shcb.js'), w = stance[axle], first = axle === 'front' ? 0 : 10, hub = [w.centreX, 0, w.z], five = rods(shcb.toText(shcb.parse(fs.readFileSync(RODS)))).slice(first, first + 5), arm = five.map(r => sub(r.w, hub)), long = five.map(r => Math.hypot(...sub(r.w, r.p))), start = { c: hub, R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], rack: 0, lift: 0 };
  const settle = (st, rack, lift) => { let { c, R } = st; for (let i = 0; i < 30; i++) { const q = arm.map(a => R.map(r => dot(r, a))), d = q.map((a, k) => sub(add(c, a), k === 4 ? add(five[k].p, [rack, 0, 0]) : five[k].p)), x = solve([...d.map((v, k) => { const u = unit(v); return [...u, ...cross(q[k], u)]; }), [0, 1, 0, 0, 0, 0]], [...d.map((v, k) => long[k] - Math.hypot(...v)), lift - c[1]]); c = add(c, x.slice(0, 3)); R = turn(R, x.slice(3)); if (Math.hypot(...x) < 1e-9) break; } return { c, R, rack, lift }; };
  return { start, to(from, rack, lift) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(rack - from.rack) / 0.001, Math.abs(lift - from.lift) / 0.005))); let st = from; for (let i = 1; i <= n; i++) st = settle(st, from.rack + (rack - from.rack) * i / n, from.lift + (lift - from.lift) * i / n); return st; } };
}
function poses(axle) {
  const w = stance[axle], front = axle === 'front', lifts = [-stance.droop, -0.03, 0, 0.01, 0.02, 0.03, 0.04, stance.bump[axle]].filter((v, i, l) => l.indexOf(v) === i && v <= stance.bump[axle]), most = front ? stance.maxSteerDeg + 3 : 0, out = []; // left and right wheel differ: at lock 55 one stands at 57.4 degrees
  if (!real) { for (let deg = -most; deg <= most; deg += front ? 4 : 1) for (const travel of lifts) out.push({ deg, travel, axle: spin([1, 0, 0], [0, 1, 0], deg * RAD), at: [w.centreX, w.y + travel, w.z] }); return out; }
  const h = hanging(axle), all = [h.start]; if (front) for (const way of [1, -1]) for (let st = h.start; ;) { st = h.to(st, st.rack + way * 0.004, 0); if (Math.abs(Math.asin(st.R[2][0])) / RAD > most) break; all.push(st); }
  for (const st of all) for (const travel of lifts) { const p = h.to(st, st.rack, travel); out.push({ deg: Math.round(Math.asin(-st.R[2][0]) / RAD), travel, axle: p.R.map(r => r[0]), at: add(p.c, [0, w.y, 0]) }); } return out;
}
function samples(parts, step, keep) { // points no more than `step` apart on every triangle
  const out = []; parts.forEach((p, id) => { for (let t = 0; t < p.indices.length; t += 3) {
    const [a, b, c] = triangle(p, t); if (!keep(a) && !keep(b) && !keep(c) && !keep(a.map((v, i) => (v + b[i] + c[i]) / 3))) continue;
    const u = sub(b, a), v = sub(c, a), n = Math.max(1, Math.ceil(Math.max(Math.hypot(...u), Math.hypot(...v), Math.hypot(...sub(b, c))) / step));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const q = a.map((x, k) => x + u[k] * i / n + v[k] * j / n); if (keep(q)) out.push(...q, id); }
  } }); return out;
}
function gaps(detail = 'near') { // left side only, the body is the same on the right. The closest place of every part
  const parts = load(detail).filter(p => !/_R$/.test(p.name)), rows = [];
  for (const axle of ['front', 'rear']) {
    const w = stance[axle], planes = outline(axle === 'front' ? 'LF' : 'LR'), best = new Map(), pts = samples(parts, 0.008, q => q[0] > 0.35 && Math.abs(q[2] - w.z) < 0.6 && q[1] < 0.85);
    for (const { deg, travel, axle: k, at } of poses(axle)) for (let i = 0; i < pts.length; i += 4) {
      const x = pts[i] - at[0], y = pts[i + 1] - at[1], z = pts[i + 2] - at[2], s = x * k[0] + y * k[1] + z * k[2], a = Math.abs(s); if (a > 0.3) continue;
      const r2 = x * x + y * y + z * z - s * s; if (r2 > 0.2) continue; const r = Math.sqrt(Math.max(0, r2)); let g = -9; for (const p of planes) { const e = p[0] * a + p[1] * r - p[2]; if (e > g) g = e; }
      const old = best.get(pts[i + 3]); if (!old || g < old.gap) best.set(pts[i + 3], { gap: g, deg, travel, at: pts.slice(i, i + 3).map(v => +v.toFixed(3)) });
    }
    for (const [id, b] of best) if (b.gap < 0.05) rows.push({ axle, part: parts[id].name, ...b });
  }
  return rows.sort((a, b) => a.gap - b.gap);
}

// ---- the edge of the windscreen ----
// From 54 places round the car rays go to a narrow band along the edge, 14 mm to each side of the line. The game does not draw faces from behind, so a
// ray does not see them either. Counted: rays that find nothing between two that find something (light comes through), and rays that end on the
// round edge of the paint, which shines in the sun.
function light(detail) {
  const line = [L.screenLow, L.screenSide, L.screenTop].flatMap((q, i) => evenly(q, 0.017, false).slice(i ? 1 : 0)), seam = [L.screenLow[0], L.pillarSeam[0], L.pillarSeam.at(-1)], count = { rays: 0, open: 0, edge: 0 };
  const edge = line.map((p, i) => { const n = S.normal(...p), m = unit(cross(n, unit(sub(line[Math.min(line.length - 1, i + 1)], line[Math.max(0, i - 1)])))); return { p, n, m: dot(m, sub(p, [0.1, 1, -0.35])) < 0 ? m.map(v => -v) : m, near: [] }; }).filter(e => seam.every(s => Math.hypot(...sub(e.p, s)) > 0.03)); // the cowl and the seam between fender and pillar have edges of their own
  const parts = [...load(detail), ...require('../paint/banner.js').build({ stance, detail })];
  for (const part of parts) for (let t = 0; t < part.indices.length; t += 3) { const v = triangle(part, t), T = { v, part, n: triangle(part, t, part.normals), a: sub(v[1], v[0]), b: sub(v[2], v[0]) }, lo = [0, 1, 2].map(k => Math.min(v[0][k], v[1][k], v[2][k]) - 0.1), hi = [0, 1, 2].map(k => Math.max(v[0][k], v[1][k], v[2][k]) + 0.1); for (const e of edge) if (e.p.every((q, k) => q > lo[k] && q < hi[k])) e.near.push(T); }
  for (const up of [3, 15, 40]) for (let round = 0; round < 360; round += 20) {
    const far = { near: 3, mid: 12, far: 40 }[detail], eye = [far * Math.cos(up * RAD) * Math.sin(round * RAD), 1 + far * Math.sin(up * RAD), -0.2 - far * Math.cos(up * RAD) * Math.cos(round * RAD)];
    for (const { p, n, m, near } of edge) { if (dot(unit(sub(eye, p)), n) < 0.07) continue; let open = 0, seen = false;
      for (let u = -0.014; u < 0.0141; u += 0.001) {
        const q = add(p, m, u), d = unit(sub(q, eye)), o = add(q, d, -0.05); let best = null, first = 9; count.rays++;
        for (const T of near) { const h = cross(d, T.b), det = dot(T.a, h); if (det < 1e-14) continue; const s = sub(o, T.v[0]), a = dot(s, h) / det; if (a < -1e-7 || a > 1 + 1e-7) continue; const c = cross(s, T.a), b = dot(d, c) / det; if (b < -1e-7 || a + b > 1 + 1e-7) continue; const t = dot(T.b, c) / det; if (t > 0 && t < first) { first = t; best = { T, w: [1 - a - b, a, b] }; } }
        if (!best) { if (seen) open++; continue; } count.open += open; open = 0; seen = true;
        if (best.T.part.material === 'paint' && !/^BANNER/.test(best.T.part.name) && dot(unit([0, 1, 2].map(k => best.T.n.reduce((r, N, i) => r + N[k] * best.w[i], 0))), n) < 0.8) count.edge++;
      } }
  }
  return count;
}
module.exports = { meshes, gaps, light };
if (require.main === module) {
  let faults = 0; const mm = v => (v * 1000).toFixed(1);
  for (const d of ['near', 'mid', 'far']) { const m = meshes(d); faults += m.faults.length; console.log(`${d.padEnd(5)}${m.parts} parts, ${m.triangles} triangles of ${BUDGET[d]}, most points in one part ${m.most}`); for (const f of m.faults) console.log('   FAULT ' + f); }
  console.log(`Wheels: steering ${stance.maxSteerDeg} degrees, up to ${mm(stance.bump.front)} mm of upward travel in front and ${mm(stance.bump.rear)} mm behind, ${real ? 'on the rods of the built car' : 'straight up, because the car is not built yet: this is too strict'}`);
  for (const d of ['near', 'mid', 'far']) for (const g of gaps(d)) { const bad = g.gap < LEAST; if (bad && real) faults++; if (bad || d === 'near') console.log(`${d.padEnd(5)}${g.axle.padEnd(6)}${g.part.padEnd(18)}${mm(g.gap).padStart(7)} mm  steer ${g.deg} travel ${g.travel} at ${g.at.join(' ')}${bad ? '  <- FAULT, less than 2 mm' : ''}`); }
  for (const d of ['near', 'mid', 'far']) { const l = light(d), bad = l.open + l.edge > l.rays / 10000; faults += bad; console.log(`Edge of the windscreen, ${d}: ${l.rays} rays, ${l.open} go through, ${l.edge} end on the edge of the paint${bad ? '  <- FAULT' : ''}`); }
  if (faults) process.exitCode = 1;
}
