// The drift course of a map as one closed line, made from "drift" in maps/<Name>.json. Used by tools/map-layout.js (lap, cones, paint)
// and by tools/lap.js (what to drive).
//   node tools/map-line.js <Name>          writes maps/<Name>.line.json and prints the lap: length, speed, slide, free space
//   courseLine(map)                         { points: [{ s, x, z, h, k, v, a, clean }], length, time, parts }
// Metres and seconds. x east, z north, h = compass heading in radians (0 north, clockwise). k = curvature, + turns right.
// v = wanted speed, a = wanted slide in degrees (+ = right-hand bend, nose pointing right of the way), clean = speed without sliding.
'use strict';
const fs = require('fs'), path = require('path');
const MOD = path.resolve(__dirname, '..'), RAD = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// "path": [{ "go": 120 }, { "left": 55, "by": 180 }, { "right": 30, "by": 180 } ...], radius in metres, by in degrees.
// Bends do not start at once: the curvature is averaged over `soft` metres, so that a car can swing over from one side to the other.
function shape(d, extra = {}) {
  const step = 0.5, ks = [], owner = []; let n = 0;
  d.path.forEach((p, i) => { const go = p.go !== undefined, len = go ? p.go + (extra[i] || 0) : (p.left || p.right) * p.by * RAD, c = Math.max(1, Math.round(len / step)); if (len < 0) throw new Error(`piece ${i} of the course would be ${len.toFixed(1)} m long`);
    const k = go ? 0 : (p.right ? 1 : -1) * p.by * RAD / (c * step); for (let j = 0; j < c; j++) { ks.push(k); owner.push(i); } n += c; });
  const soft = Math.round((d.soft || 16) / step / 2), sum = [0]; for (let i = 0; i < n * 3; i++) sum.push(sum[i] + ks[i % n]);
  const smooth = ks.map((_, i) => { let t = 0; for (const w of [0.5, 1]) { const r = Math.round(soft * w); t += (sum[i + n + r + 1] - sum[i + n - r]) / (2 * r + 1); } return t / 2; });
  let [x, z] = d.start.at, h = d.start.turn * RAD; const P = smooth.map((k, i) => { const p = { x, z, h: wrap(h), k, part: owner[i] }; h += k * step / 2; x += Math.sin(h) * step; z += Math.cos(h) * step; h += k * step / 2; return p; });
  return { P, step, gap: [x - d.start.at[0], z - d.start.at[1]], turn: h - d.start.turn * RAD };
}
// Makes the line meet itself: the lengths of the two straights named in "close" are worked out.
function closed(d) {
  const [a, b] = d.close, e = { [a]: 0, [b]: 0 }; let r;
  for (let n = 0; n < 40; n++) {
    r = shape(d, e); if (Math.abs(wrap(r.turn)) > 1e-6) throw new Error(`the bends add up to ${(r.turn / RAD).toFixed(1)} degrees, a closed lap needs a multiple of 360`);
    if (Math.hypot(...r.gap) < 0.12) break;
    const u = 5, A = shape(d, { ...e, [a]: e[a] + u }).gap.map((v, i) => (v - r.gap[i]) / u), B = shape(d, { ...e, [b]: e[b] + u }).gap.map((v, i) => (v - r.gap[i]) / u), D = A[0] * B[1] - A[1] * B[0]; if (Math.abs(D) < 0.05) throw new Error('the two straights in "close" run the same way, name others');
    e[a] -= (r.gap[0] * B[1] - r.gap[1] * B[0]) / D; e[b] -= (A[0] * r.gap[1] - A[1] * r.gap[0]) / D;
  }
  const { P, gap } = r, n = P.length; P.forEach((p, i) => { p.x -= gap[0] * i / n; p.z -= gap[1] * i / n; }); return { P, step: r.step, extra: e };
}
// Speed: what the tyres allow in the bend, then never more braking or pushing than the car has. Twice round, because the lap has no start.
function speeds(k, step, { side, top, up, down }) {
  const n = k.length, v = k.map(c => Math.min(top, Math.sqrt(side / Math.max(1e-6, Math.abs(c)))));
  for (let i = 0; i < 2 * n; i++) { const a = i % n, b = (i + 1) % n; v[b] = Math.min(v[b], Math.sqrt(v[a] ** 2 + 2 * step * up * Math.max(0.15, 1 - (v[a] / top) ** 2 * 0.6 - 0.5 * Math.min(1, Math.abs(k[a]) * v[a] ** 2 / side)))); }
  for (let i = 2 * n; i > 0; i--) { const b = i % n, a = (i - 1) % n; v[a] = Math.min(v[a], Math.sqrt(v[b] ** 2 + 2 * step * down)); }
  return v;
}
const around = (a, r) => { const n = a.length, m = Math.max(1, Math.round(r)), s = [0]; for (let i = 0; i < 3 * n; i++) s.push(s[i] + a[i % n]); return a.map((_, i) => (s[i + n + m + 1] - s[i + n - m]) / (2 * m + 1)); };

function courseLine(map) {
  const d = map.drift; if (!d) return null; const { P, step, extra } = closed(d), k = P.map(p => p.k), n = P.length, lim = { side: 9.2, top: 24, up: 5, down: 4, clean: 7.5, angle: 32, wide: 45, ...d.limits };
  let v = speeds(k, step, lim), clean = speeds(k, step, { ...lim, side: lim.clean, top: lim.top * 0.92, up: 4.5, down: 5 });
  // Slide: full angle where the bend is tighter than `wide` metres, less in long bends, nothing on a straight. It starts before the bend.
  const want = P.map((p, i) => { const q = d.path[p.part], c = k[i]; return (q.slide ?? lim.angle) * Math.sign(c) * clamp((Math.abs(c) - 0.3 / lim.wide) / (0.55 / lim.wide), 0, 1); }), lead = Math.round((lim.early ?? 5) / step), a = around(want.map((_, i) => want[(i + lead) % n]), 5 / step);
  v = around(v, 4 / step); clean = around(clean, 4 / step);
  const points = P.map((p, i) => ({ s: i * step, x: p.x, z: p.z, h: p.h, k: p.k, v: v[i], a: a[i], clean: clean[i], part: p.part })), length = n * step, time = v.reduce((t, x) => t + step / x, 0), cleanTime = clean.reduce((t, x) => t + step / x, 0);
  return { name: d.name, points, step, length, time, cleanTime, extra };
}
// Point `s` metres after the start, `off` metres to the right of the line.
function at(line, s, off = 0) { const n = line.points.length, p = line.points[((Math.round(s / line.step) % n) + n) % n]; return { ...p, x: p.x + Math.cos(p.h) * off, z: p.z - Math.sin(p.h) * off }; }
// Where piece i of the path is: from, to and middle in metres from the start.
function piece(line, i) { const S = line.points.filter(p => p.part === i).map(p => p.s); if (!S.length) throw new Error('the course has no piece ' + i); return { from: S[0], to: S.at(-1), mid: (S[0] + S.at(-1)) / 2, len: S.length * line.step }; }

const toJson = (map, line) => { const r = (v, d) => +v.toFixed(d), every = Math.round(1 / line.step); return { about: 'Made by tools/map-line.js from maps/' + map.name + '.json, do not edit. One point every metre: [x, z, heading (radians, clockwise from north), curvature (1/m, + right), wanted speed m/s, wanted slide degrees (+ right-hand bend), speed without sliding m/s]. time, cleanTime: seconds for a lap', name: line.name, map: map.name, length: r(line.length, 2), step: 1, time: r(line.time, 1), cleanTime: r(line.cleanTime, 1), points: line.points.filter((_, i) => i % every === 0).map(p => [r(p.x, 2), r(p.z, 2), r(p.h, 4), r(p.k, 5), r(p.v, 2), r(p.a, 1), r(p.clean, 2)]) }; };
function write(map, line) { const f = path.join(MOD, `maps/${map.name}.line.json`), j = toJson(map, line); fs.writeFileSync(f, JSON.stringify(j).replace(/\],\[/g, '],\n[') + '\n'); return f; }

module.exports = { courseLine, at, piece, toJson, write, wrap, clamp, RAD };
if (require.main === module) {
  const name = process.argv[2] || 'Drift_Yard', map = JSON.parse(fs.readFileSync(path.join(MOD, `maps/${name}.json`), 'utf8')), line = courseLine(map); if (!line) { console.log(name + ' has no "drift"'); process.exit(1); }
  if (!process.argv.includes('--dry')) write(map, line);
  console.log(`${line.name}: ${line.length.toFixed(0)} m, ${line.time.toFixed(1)} s sliding, ${line.cleanTime.toFixed(1)} s clean. Straights changed by ${Object.entries(line.extra).map(([i, v]) => `${i}: ${v.toFixed(1)} m`).join(', ')}`);
  map.drift.path.forEach((p, i) => { const q = piece(line, i), S = line.points.filter(x => x.part === i), v = S.map(x => x.v * 3.6), a = S.map(x => x.a), m = at(line, q.mid); console.log(`  ${String(i).padStart(2)} ${(p.go !== undefined ? 'straight' : p.left ? `left ${p.left} m, ${p.by} deg` : `right ${p.right} m, ${p.by} deg`).padEnd(24)} ${q.from.toFixed(0).padStart(4)} to ${q.to.toFixed(0).padStart(4)} m   ${Math.min(...v).toFixed(0)} to ${Math.max(...v).toFixed(0)} km/h, slide ${Math.min(...a).toFixed(0)} to ${Math.max(...a).toFixed(0)}, middle ${m.x.toFixed(0)}/${m.z.toFixed(0)}`); });
  // Does the course come too close to itself? Only pieces far apart along the lap count.
  let near = [Infinity]; const Q = line.points.filter((_, i) => i % 4 === 0); for (const p of Q) for (const q of Q) { const ds = Math.abs(p.s - q.s), round = Math.min(ds, line.length - ds); if (round < 60) continue; const D = Math.hypot(p.x - q.x, p.z - q.z); if (D < near[0]) near = [D, p, q]; } console.log(`  closest to itself: ${near[0].toFixed(1)} m between ${near[1].s.toFixed(0)} and ${near[2].s.toFixed(0)} m`);
}
