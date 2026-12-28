// The edge of the windscreen, where the white strip lies on it, and the knife that cuts the glass along the lower edge of the strip. The strip is
// made of the very triangles of the glass (parts/glass.js leaves them out there, paint/banner.js paints them). So the two share their edge at
// every detail level: nothing floats, nothing flickers, and no light comes through between them.
'use strict';
const S = require('./surface.js'), { L } = require('./lines.js'), { evenly } = require('./mesh.js'), { sub, unit } = require('./maths.js');

// An open line as legs for panel(). Where it bends its points lie close together, or a round corner would show its few straight pieces.
function bends(l, wide, tight, kind = 'seam') {
  const p = evenly(l, 0.003, false), n = p.length, at = (i, d) => p[Math.max(0, Math.min(n - 1, i + d))], close = p.map((q, i) => { const a = unit(sub(q, at(i, -3))), b = unit(sub(at(i, 3), q)); return i > 0 && i < n - 1 && Math.hypot(...sub(b, a)) > 0.075; }); // rounder than 12 cm
  const near = close.map((_, i) => close.slice(Math.max(0, i - 2), i + 3).some(Boolean)), legs = []; let from = 0;
  for (let i = 1; i < n; i++) if (i === n - 1 || near[i] !== near[i - 1]) { if (i - from > 1 || i === n - 1) { legs.push([p.slice(from, i + 1), kind, near[i - 1] ? tight : wide]); from = i; } }
  return legs;
}
const turned = legs => legs.map(([l, ...more]) => [l.slice().reverse(), ...more]).reverse(); // the same legs the other way round
// The upper edge of the windscreen, from the door up and across to the middle of the car. The paint, the glass and the rubber between them all take
// their points from here. Each with its own, the glass ended up to 3 mm short of the paint in the round corners.
const upper = (line, kind) => { const tight = { 0.013: 0.0065, 0.04: 0.02 }[line] || line; return [...bends(L.screenSide, line, tight, kind), ...bends(L.screenTop, line, tight, kind)]; };

const HIGH = 0.15; // height of the drawing on the paint sheet, in metres along the glass
// The lower edge: in photos 01, 02 and 04 it runs almost straight across, 15 cm down the glass in the middle.
let low0 = null;
function low(x) {
  if (low0 === null) { let run = 0, p = S.top(0, L.screenTop.at(-1)[2]); while (run < HIGH + 0.001) { const q = S.top(0, p[2] - 0.0002); run += Math.hypot(q[1] - p[1], q[2] - p[2]); p = q; } low0 = p[2]; }
  return low0 + 0.09 * x * x;
}
// The way along the glass from the lower edge up to a point, at the same distance from the middle of the car.
function up(x, z) { const a = low(x), n = 8; let run = 0, p = S.top(Math.abs(x), a); for (let i = 1; i <= n; i++) { const q = S.top(Math.abs(x), a + (z - a) * i / n); run += Math.hypot(q[1] - p[1], q[2] - p[2]); p = q; } return z < a ? -run : run; }
const above = p => p[2] - low(p[0]); // more than 0: in the strip

// Cuts a part along the line where side(point) is 0. Returns the piece with less than 0 and the piece with more. Both get the same new points.
function cut(part, side) {
  const { positions: P, normals: N, uvs: U, indices: I } = part, n = P.length / 3, at = (a, i, w) => Array.from(a.slice(w * i, w * i + w)), s = Array.from({ length: n }, (_, i) => side(at(P, i, 3))), made = new Map();
  const pieces = [0, 1].map(() => ({ ...part, positions: [], normals: [], uvs: [], indices: [] })), seen = [new Map(), new Map()];
  const between = (a, b) => { // the point on an edge where the line crosses it; always worked out from the same end, so that both triangles beside the edge get the same one
    if (a > b) [a, b] = [b, a]; const key = a + ' ' + b; if (made.has(key)) return made.get(key);
    const p = at(P, a, 3), q = at(P, b, 3), mix = (u, v, t) => u.map((e, k) => e + (v[k] - e) * t); let t0 = 0, t1 = 1; for (let i = 0; i < 40; i++) { const t = (t0 + t1) / 2; if (side(mix(p, q, t)) > 0 === s[a] > 0) t0 = t; else t1 = t; }
    const t = (t0 + t1) / 2, m = mix(at(N, a, 3), at(N, b, 3), t), l = Math.hypot(...m), v = { key, p: mix(p, q, t), n: m.map(e => e / l), u: mix(at(U, a, 2), at(U, b, 2), t) }; made.set(key, v); return v;
  };
  const put = (k, v) => { const o = pieces[k], key = typeof v === 'number' ? v : v.key; if (!seen[k].has(key)) { seen[k].set(key, o.positions.length / 3); if (typeof v === 'number') { o.positions.push(...at(P, v, 3)); o.normals.push(...at(N, v, 3)); o.uvs.push(...at(U, v, 2)); } else { o.positions.push(...v.p); o.normals.push(...v.n); o.uvs.push(...v.u); } } return seen[k].get(key); };
  for (let t = 0; t < I.length; t += 3) {
    const v = [I[t], I[t + 1], I[t + 2]], ring = [[], []];
    v.forEach((a, e) => { const b = v[(e + 1) % 3]; if (s[a] <= 0) ring[0].push(a); if (s[a] >= 0) ring[1].push(a); if (s[a] * s[b] < 0) { const c = between(a, b); ring[0].push(c); ring[1].push(c); } });
    ring.forEach((r, k) => { if (r.length < 3 || r.every(a => typeof a === 'number' && s[a] === 0) && k) return; for (let i = 2; i < r.length; i++) pieces[k].indices.push(put(k, r[0]), put(k, r[i - 1]), put(k, r[i])); });
  }
  return pieces;
}
module.exports = { HIGH, low, up, above, cut, bends, turned, upper };
