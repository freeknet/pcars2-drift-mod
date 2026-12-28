// Is the shell of the RX-7 in order, and do the wheels fit under it?   node kit/rx7/shape/check.js [--gaps near|mid|far]
//   meshes()  points per part, triangle budget, broken numbers, normals of length 1, triangles that look the wrong way, uvs on the sheet
//   gaps()    closest distance from every part of body.js and glass.js to the real tyre and rim, over the whole steering and suspension travel
//   lift()    how far a steered front wheel can move up before the tyre meets the edge of the fender. The openings are as low as on the photos and
//             hide the top of the tyre, so a wheel at full lock cannot use the whole travel there; everywhere else a touch is a fault
'use strict';
const path = require('path'), stance = require('../stance.json'), wheels = require('../parts/wheels.js'), RAD = Math.PI / 180;
const MODULES = ['body', 'glass'], BUDGET = { near: 120000, mid: 30000, far: 6000 }, MOST = 65535;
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
// Two ways to steer. 'centre': about an upright line through the wheel middle. 'kingpin': about a leaning line 60 mm inside of it, 7 degrees
// of caster and 11 degrees of lean. These three numbers are a guess at a normal car, not the donor's: with it the tyre also swings fore and aft.
const KING = { in: 0.060, axis: spin([-Math.sin(11 * RAD), Math.cos(11 * RAD), 0], [1, 0, 0], 7 * RAD) };
function poses(front, model) {
  const w = front ? stance.front : stance.rear, c = [w.centreX, w.y, w.z], at0 = [w.centreX - KING.in, w.y, w.z], lock = front ? stance.maxSteerDeg : 0, out = [];
  for (let deg = -lock; deg <= lock; deg += 5) {
    const king = model === 'kingpin', axle = spin([1, 0, 0], king ? KING.axis : [0, 1, 0], -deg * RAD), at = king ? spin(sub(c, at0), KING.axis, -deg * RAD).map((v, i) => v + at0[i]) : c;
    for (const travel of [-stance.droop, 0, 0.025, stance.bump]) out.push({ deg, travel, axle, at: [at[0], at[1] + travel, at[2]] });
  }
  return out;
}
function samples(parts, step, keep) { // points no more than `step` apart on every triangle
  const out = []; parts.forEach((p, id) => { for (let t = 0; t < p.indices.length; t += 3) {
    const [a, b, c] = triangle(p, t); if (!keep(a) && !keep(b) && !keep(c) && !keep(a.map((v, i) => (v + b[i] + c[i]) / 3))) continue;
    const u = sub(b, a), v = sub(c, a), n = Math.max(1, Math.ceil(Math.max(Math.hypot(...u), Math.hypot(...v), Math.hypot(...sub(b, c))) / step));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const q = a.map((x, k) => x + u[k] * i / n + v[k] * j / n); if (keep(q)) out.push(...q, id); }
  } }); return out;
}
const LOW = p => p.axle === 'front' && Math.abs(p.deg) >= 15 && p.travel > 0.02; // here the tyre may meet the edge of the front fender
function gaps(detail = 'near') { // left side only, the body is the same on the right
  const parts = load(detail).filter(p => !/_R$/.test(p.name)), rows = [];
  for (const [axle, model] of [['front', 'centre'], ['front', 'kingpin'], ['rear', 'centre']]) {
    const front = axle === 'front', w = stance[axle], planes = outline(front ? 'LF' : 'LR'), best = new Map(), pts = samples(parts, 0.012, q => q[0] > 0.35 && Math.abs(q[2] - w.z) < 0.6 && q[1] < 0.85);
    for (const { deg, travel, axle: k, at } of poses(front, model)) for (let i = 0; i < pts.length; i += 4) {
      const x = pts[i] - at[0], y = pts[i + 1] - at[1], z = pts[i + 2] - at[2], s = x * k[0] + y * k[1] + z * k[2], a = Math.abs(s); if (a > 0.3) continue;
      const r = Math.sqrt(Math.max(0, x * x + y * y + z * z - s * s)); if (r > 0.45) continue; let g = -9; for (const p of planes) g = Math.max(g, p[0] * a + p[1] * r - p[2]);
      const old = best.get(pts[i + 3]); if (!old || g < old.gap) best.set(pts[i + 3], { gap: g, deg, travel, at: pts.slice(i, i + 3).map(v => +v.toFixed(3)) });
    }
    for (const [id, b] of best) if (b.gap < 0.05) rows.push({ axle, model, part: parts[id].name, ...b });
  }
  return rows.sort((a, b) => a.gap - b.gap);
}
function lift(detail = 'near') { // [[steering angle, free upward travel in metres, guide model], ...]
  const w = stance.front, parts = load(detail).filter(p => /^FENDER_FRONT_L/.test(p.name)), planes = outline('LF'), pts = samples(parts, 0.008, q => q[1] > w.y && Math.abs(q[2] - w.z) < 0.5), rows = [];
  for (const model of ['centre', 'kingpin']) for (const pose of poses(true, model).filter(p => p.travel === 0)) {
    let free = 1; for (let travel = 0; travel <= stance.bump + 1e-9 && free === 1; travel += 0.0025) for (let i = 0; i < pts.length; i += 4) {
      const v = [pts[i] - pose.at[0], pts[i + 1] - pose.at[1] - travel, pts[i + 2] - pose.at[2]], s = dot(v, pose.axle), a = Math.abs(s), r = Math.sqrt(Math.max(0, dot(v, v) - s * s)); let g = -9; for (const p of planes) g = Math.max(g, p[0] * a + p[1] * r - p[2]); if (g < 0) { free = travel; break; }
    }
    rows.push([pose.deg, free, model]);
  }
  return rows;
}
module.exports = { meshes, gaps, lift };
if (require.main === module) {
  const i = process.argv.indexOf('--gaps'); let faults = 0;
  for (const d of ['near', 'mid', 'far']) { const m = meshes(d); faults += m.faults.length; console.log(`${d.padEnd(5)}${m.parts} parts, ${m.triangles} triangles of ${BUDGET[d]}, most points in one part ${m.most}`); for (const f of m.faults) console.log('   FAULT ' + f); }
  for (const g of gaps(i > 0 ? process.argv[i + 1] : 'near')) console.log(`${g.axle.padEnd(6)}${g.model.padEnd(8)} ${g.part.padEnd(18)}${(g.gap * 1000).toFixed(1).padStart(7)} mm  steer ${g.deg} travel ${g.travel} at ${g.at.join(' ')}${g.gap >= 0 ? '' : LOW(g) && /^FENDER_FRONT/.test(g.part) ? '  <- low arch, see below' : (faults++, '  <- CUTS')}`);
  for (const model of ['centre', 'kingpin']) console.log(`free upward travel of the front wheel in cm, guide "${model}": ` + lift().filter(r => r[2] === model && r[0] % 10 === 0 || r[2] === model && Math.abs(r[0]) === stance.maxSteerDeg).map(([d, t]) => `${d}: ${t === 1 ? 'all' : (t * 100).toFixed(1)}`).join('  '));
  if (faults) process.exitCode = 1;
}
