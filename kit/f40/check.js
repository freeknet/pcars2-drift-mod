// Do the parts fit? Run by build-kit.js, or alone: node kit/f40/check.js
//   gaps()   closest distance from every body part to the real tyre and rim shape, over the whole steering and suspension travel
//   lamps()  parts that stand in front of the stock headlights, where nothing of ours may be
//   nose()   the stock splitter and bumper corner under our nose: our sheet must cover the one, no wire may end inside the other
//   screws() screws of the nose that sink into the splitter, stick out over a fang's front edge or cut into each other
//   joints() places where parts of two different modules cut into each other (most are wanted: one panel runs into the next)
'use strict';
const path = require('path'), stance = require('./stance.json'), wheels = require('./parts/wheels.js');
const MODULES = ['front', 'skirts', 'flares', 'rear', 'roof', 'wing'], RAD = Math.PI / 180;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const triangle = (p, t) => [0, 1, 2].map(k => { const i = 3 * p.indices[t + k]; return [p.positions[i], p.positions[i + 1], p.positions[i + 2]]; });
const load = detail => MODULES.flatMap(module => require(`./parts/${module}.js`).build({ stance, detail }).map(p => ({ ...p, module })));

// ---- wheel clearance ----
// Outline of tyre plus rim as planes in (distance from the wheel middle, radius): the hull of the real mesh.
function outline(corner) {
  const pts = [[0, 0]]; for (const p of wheels.build({ stance }).filter(p => p.parent === 'wheel_' + corner)) for (let i = 0; i < p.positions.length; i += 3) pts.push([Math.abs(p.positions[i]), Math.hypot(p.positions[i + 1], p.positions[i + 2])]);
  pts[0][1] = Math.max(...pts.map(p => p[1])); pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const h = [], planes = [[1, 0, pts.at(-1)[0]]];
  for (const p of pts) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) >= 0) h.pop(); h.push(p); }
  for (let i = 1; i < h.length; i++) { const dx = h[i][0] - h[i - 1][0], dy = h[i][1] - h[i - 1][1], l = Math.hypot(dx, dy); if (l > 1e-6 && dx >= 0) planes.push([-dy / l, dx / l, (dx * h[i][1] - dy * h[i][0]) / l]); }
  return planes;
}
const spin = (v, k, t) => { const c = Math.cos(t), s = Math.sin(t), d = dot(v, k) * (1 - c), x = cross(k, v); return v.map((q, i) => q * c + x[i] * s + k[i] * d); };
// Two ways to steer. 'centre': about an upright line through the wheel middle. 'kingpin': about the stock ball joints, which stay where
// they are when the wheel moves out to 0.86 (upper x 0.66, lower x 0.712, 7 degrees of caster), so the tyre also swings fore and aft.
const KINGPIN = (() => { const k = [-0.052, 0.265, 0], l = Math.hypot(...k); return { at: [0.686, 0.3425, -1.2355], axis: spin(k.map(v => v / l), [1, 0, 0], 7 * RAD) }; })();
function poses(front, model) {
  const w = front ? stance.front : stance.rear, c = [w.centreX, w.y, w.z], lock = front ? stance.maxSteerDeg : 0, out = [];
  for (let deg = -lock; deg <= lock; deg += 2) {
    const king = model === 'kingpin', axle = spin([1, 0, 0], king ? KINGPIN.axis : [0, 1, 0], -deg * RAD), at = king ? spin(sub(c, KINGPIN.at), KINGPIN.axis, -deg * RAD).map((v, i) => v + KINGPIN.at[i]) : c;
    for (const travel of [-stance.droop, -0.03, 0, 0.025, stance.bump]) out.push({ deg, travel, axle, at: [at[0], at[1] + travel, at[2]] });
  }
  return out;
}
function samples(parts, step, keep) { // points no more than `step` apart on every triangle
  const out = [];
  parts.forEach((p, id) => { for (let t = 0; t < p.indices.length; t += 3) {
    const [a, b, c] = triangle(p, t), u = sub(b, a), v = sub(c, a), n = Math.max(1, Math.ceil(Math.max(Math.hypot(...u), Math.hypot(...v), Math.hypot(...sub(b, c))) / step));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const q = a.map((x, k) => x + u[k] * i / n + v[k] * j / n); if (keep(q, p)) out.push(...q, id); }
  } });
  return out;
}
// Two exceptions. First, the black arch liners (FLARE_.._LINER) are a cover right on the stock skin, and that skin is in the way of the new wheels:
// solved with the real suspension (sweep/sweep.js), the tyre runs up to 78 mm through the stand-in's skin in front and 76 mm at the rear, at full
// bump. We cannot move the stock skin, so a cover on it cannot clear the tyre either. It goes at most about 5 mm deeper than the skin itself.
// Without the cover the same spots show body colour inside the arch. So a liner point does not count while it lies within 8 mm of the stand-in's
// skin; anywhere else the liner has to keep the same distance as every other part.
const LINER = /_LINER$/, COVER = 0.008;
let cells; const skinX = (z, y) => { // outermost x of the stand-in's painted skin at (z, y), left side; -9 where there is none
  const S = 0.04; if (!cells) { cells = new Map(); for (const p of require('./standin.js').build()) if (/^(paint_body|gap|trim)$/.test(p.material)) for (let t = 0; t < p.indices.length; t += 3) {
    const T = triangle(p, t); if (T[0][0] < 0.6 || T[0][1] > 0.9 || Math.min(...stanceZ.map(c => Math.abs(T[0][2] - c))) > 0.7) continue; const [z0, z1, y0, y1] = [2, 1].flatMap(k => [Math.min, Math.max].map(f => Math.floor(f(...T.map(v => v[k])) / S)));
    for (let a = z0; a <= z1; a++) for (let b = y0; b <= y1; b++) { const k = a + ',' + b; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(T); }
  } }
  let x = -9; for (const [A, B, C] of cells.get(Math.floor(z / S) + ',' + Math.floor(y / S)) || []) { const d = (B[1] - C[1]) * (A[2] - C[2]) + (C[2] - B[2]) * (A[1] - C[1]); if (Math.abs(d) < 1e-12) continue; const u = ((B[1] - C[1]) * (z - C[2]) + (C[2] - B[2]) * (y - C[1])) / d, v = ((C[1] - A[1]) * (z - C[2]) + (A[2] - C[2]) * (y - C[1])) / d; if (u > -0.01 && v > -0.01 && u + v < 1.01) x = Math.max(x, u * A[0] + v * B[0] + (1 - u - v) * C[0]); }
  return x;
};
const stanceZ = [stance.front.z, stance.rear.z];
const onSkin = (q, w) => { const y = q[1] - w.y, z = q[2] - w.z, k = 0.006 / Math.hypot(y, z); return q[0] - Math.max(skinX(q[2], q[1]), skinX(q[2] + z * k, q[1] + y * k)) < COVER; }; // at the edge of the opening the liner reaches up to 6 mm past the skin, to hide its cut edge
function gaps(detail = 'near') { // left side only, the kit is mirrored
  const parts = load(detail), rows = [];
  for (const [axle, model] of [['front', 'centre'], ['front', 'kingpin'], ['rear', 'centre']]) {
    const front = axle === 'front', w = stance[axle], planes = outline(front ? 'LF' : 'LR'), best = new Map(), pts = samples(parts, 0.008, (q, p) => q[0] > 0.4 && Math.abs(q[2] - w.z) < 0.62 && q[1] < 0.9 && !linerOnSkin(p.name, q, w));
    for (const { deg, travel, axle: k, at } of poses(front, model)) for (let i = 0; i < pts.length; i += 4) {
      const x = pts[i] - at[0], y = pts[i + 1] - at[1], z = pts[i + 2] - at[2], s = x * k[0] + y * k[1] + z * k[2], a = Math.abs(s); if (a > 0.3) continue;
      const r = Math.sqrt(Math.max(0, x * x + y * y + z * z - s * s)); if (r > 0.45) continue;
      let g = -9; for (const p of planes) g = Math.max(g, p[0] * a + p[1] * r - p[2]);
      const old = best.get(pts[i + 3]); if (!old || g < old.gap) best.set(pts[i + 3], { gap: g, deg, travel, at: pts.slice(i, i + 3).map(v => +v.toFixed(3)) });
    }
    for (const [id, b] of best) if (b.gap < 0.05) rows.push({ detail, axle, model, part: parts[id].name, ...b });
  }
  return [...rows, ...[...lamps(detail), ...nose(detail)].map(l => ({ detail, axle: 'lamp', model: 'view', deg: 0, travel: 0, ...l }))].sort((a, b) => a.gap - b.gap); // in this list a part before the lamps, or a stock part that comes through our nose, stops build-kit.js like a wheel that touches
}

// ---- the headlights ----
// Room that must stay free before the two round lamps of each side, [from, to] in metres, x on both sides of the car. The stand-in has no lamp glass and its lamps
// sit elsewhere, so this is measured on game photos: the camera was solved from 21 points of our own kit (2 pixels off), the big lamp then stands at x 0.74, y 0.47
// with a radius of 0.08. The front edge of the fender once ended at x 0.80 inside it and showed in body colour.
const LAMPS = [{ x: [0.50, 0.84], y: [0.37, 0.53], z: [-2.30, -1.70] }, { x: [0.50, 0.80], y: [0.53, 0.56], z: [-2.30, -1.70] }]; // the second box is the top of the lamps
function lamps(detail = 'near') { // [{ part, gap, at }], gap: how deep the part stands in the box, below zero. Both sides
  const parts = load(detail), best = new Map(), pts = samples(parts, 0.004, q => q[1] > 0.36 && q[2] < -1.69 && Math.abs(q[0]) > 0.49);
  for (let i = 0; i < pts.length; i += 4) for (const b of LAMPS) {
    const q = [Math.abs(pts[i]), pts[i + 1], pts[i + 2]], g = -Math.min(...['x', 'y', 'z'].flatMap((k, j) => [q[j] - b[k][0], b[k][1] - q[j]])), old = best.get(pts[i + 3]);
    if (g < 0 && (!old || g < old.gap)) best.set(pts[i + 3], { gap: g, at: pts.slice(i, i + 3).map(v => +v.toFixed(3)) });
  }
  return [...best].map(([id, b]) => ({ part: parts[id].name, ...b }));
}

// ---- the nose ----
// Two things of the stock car lie right under our nose, and the stand-in has neither. Both were read off one game photo from straight ahead, with the camera solved
// from 36 of our own screws (0.8 pixels off, under 1 mm there). Left and right agree within 2 mm.
// COVERED: behind this line [x, z] our splitter must lie above y 0.108, or the stock splitter comes up through it. It once did, by up to 21 mm, as a dark wedge.
// PAINT: on this line [height, x] the stock bumper corner comes out of the black sheet in our opening. Wires that go on past it stick out of its paint.
const COVERED = { y: 0.108, line: [[0.40, -2.378], [0.428, -2.370], [0.469, -2.358], [0.508, -2.350], [0.549, -2.343], [0.611, -2.329], [0.655, -2.314], [0.678, -2.304], [0.702, -2.291], [0.728, -2.272], [0.756, -2.250], [0.788, -2.220], [0.807, -2.188]] };
const PAINT = [[0.117, 0.773], [0.126, 0.749], [0.137, 0.7225], [0.141, 0.7125], [0.1535, 0.686], [0.159, 0.669]];
function nose(detail = 'near') { // like lamps(): only what is wrong, gap below zero. 2 mm of air are asked for
  const parts = load(detail).filter(p => p.module === 'front'), out = [], sheet = parts.find(p => p.name === 'SPLITTER');
  const top = (x, z) => { let y = -1; for (let t = 0; t < sheet.indices.length; t += 3) { const [a, b, c] = triangle(sheet, t), d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(d) < 1e-12) continue; const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d; if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6) y = Math.max(y, u * a[1] + v * b[1] + (1 - u - v) * c[1]); } return y; };
  for (const [x, z] of COVERED.line) for (const back of [-0.004, 0.01, 0.03]) { const y = top(x, z + back), gap = y - COVERED.y - 0.002; if (gap < 0) out.push({ part: 'SPLITTER', gap, at: [x, +y.toFixed(3), +(z + back).toFixed(3)] }); }
  for (const p of parts.filter(p => p.name === 'FRONT_MESH')) for (let i = 0; i < p.positions.length; i += 3) { const [x, y, z] = p.positions.slice(i, i + 3); if (y < PAINT[0][0] || y > PAINT.at(-1)[0] || x < 0.6) continue; const k = PAINT.findIndex(q => q[0] >= y) || 1, [a, b] = [PAINT[k - 1], PAINT[k]], gap = a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]) - x - 0.002; if (gap < 0) out.push({ part: p.name, gap, at: [x, y, z].map(v => +v.toFixed(3)) }); }
  const worst = new Map(); for (const o of out) if (!worst.has(o.part) || o.gap < worst.get(o.part).gap) worst.set(o.part, o); return [...worst.values()];
}

// ---- screws of the nose ----
// Their places follow the grid of the sheet they stand on. When the splitter's climb was moved, the grid moved under them: four stuck out over the front edge of the fangs, and
// the feet of the strakes sank into the sheet with their screws. No other check saw it. Left half, near level only: far away they are plain dots.
function screws() {
  const parts = load('near').filter(p => p.module === 'front'), metal = parts.find(p => p.name === 'FRONT_HARDWARE'), up = new Map(), key = p => p.map(v => Math.round(v * 2e4)).join(), root = k => { while (up.get(k) !== k) k = up.get(k); return k; }, all = [], out = [];
  for (let t = 0; t < metal.indices.length; t += 3) { const T = triangle(metal, t), K = T.map(key); if (T[0][0] < -0.02) continue; for (const k of K) if (!up.has(k)) up.set(k, k); up.set(root(K[1]), root(K[0])); up.set(root(K[2]), root(K[0])); all.push([K[0], T]); }
  const groups = new Map(); for (const [k, T] of all) { const r = root(k); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(T); }
  const unit = v => v.map(x => x / (Math.hypot(...v) || 1)), list = [...groups.values()].map(Ts => { const v = Ts.flat(), lo = [0, 1, 2].map(k => Math.min(...v.map(q => q[k]))), hi = [0, 1, 2].map(k => Math.max(...v.map(q => q[k]))); // a screw is open below, so its triangles add up to its axis
    return { v, at: lo.map((x, k) => (x + hi[k]) / 2), size: Math.max(...sub(hi, lo)) > 0.018 ? 1 : Math.max(...v.map(p => Math.max(...v.map(q => Math.hypot(...sub(p, q)))))), axis: unit(Ts.map(([a, b, c]) => cross(sub(b, a), sub(c, a))).reduce((a, b) => a.map((x, k) => x + b[k]))) }; }).filter(s => s.size > 0.0165 && s.size < 0.0175);
  const skin = parts.find(p => p.name === 'SPLITTER'), floor = []; for (let t = 0; t < skin.indices.length; t += 3) { const T = triangle(skin, t), n = unit(cross(sub(T[1], T[0]), sub(T[2], T[0]))); if (n[1] > 0.3) floor.push([T, n]); }
  const above = p => { let best = 9; for (const [T, n] of floor) { const h = dot(sub(p, T[0]), n); if (Math.abs(h) < Math.abs(best) && [0, 1, 2].every(k => dot(cross(sub(T[(k + 1) % 3], T[k]), sub(sub(p, T[k]), n.map(x => x * h))), n) >= -1e-9)) best = h; } return best; };
  const dam = parts.find(p => p.name === 'AIR_DAM'), fang = []; for (let t = 0; t < dam.indices.length; t += 3) { const T = triangle(dam, t); if (T.every(q => Math.abs(q[0] - 0.485) <= 0.06)) fang.push(T); }
  const edge = y => { let z = 9; for (const T of fang) { for (let k = 0; k < 3; k++) { const [a, b] = [T[k], T[(k + 1) % 3]]; if (a[1] !== b[1] && (a[1] - y) * (b[1] - y) <= 0) z = Math.min(z, a[2] + (b[2] - a[2]) * (y - a[1]) / (b[1] - a[1])); } } return z; };
  const say = (why, s, gap) => out.push({ part: why, gap, at: s.at.map(v => +v.toFixed(3)) });
  for (const s of list) {
    if (s.axis[1] > 0.6) { const h = above(s.at); if (h < 0) say('sunk into the splitter', s, h); }
    else if (Math.abs(s.axis[0]) > 0.6 && Math.abs(s.at[0] - 0.485) < 0.04 && s.at[1] < 0.18) { const gap = Math.min(...s.v.map(p => p[2] - edge(p[1]))) - 0.001; if (gap < 0) say('over the front edge of a fang', s, gap); }
    for (const o of list) if (o !== s && dot(o.axis, s.axis) > 0.7) { const gap = Math.hypot(...sub(o.at, s.at)) - 0.018; if (gap < 0) say('into the next screw', s, gap); }
  }
  return { count: list.length, faults: out };
}

// ---- parts cutting into each other ----
function pierce(p, q, [a, b, c]) { // where the segment p-q goes through the triangle
  const d = sub(q, p), e = sub(b, a), f = sub(c, a), h = cross(d, f), det = dot(e, h); if (Math.abs(det) < 1e-14) return null;
  const s = sub(p, a), u = dot(s, h) / det, k = cross(s, e), v = dot(d, k) / det, t = dot(f, k) / det; return u < 0 || v < 0 || u + v > 1 || t < 0 || t > 1 ? null : p.map((x, i) => x + d[i] * t);
}
function joints(detail = 'near') { // left half only
  const all = [], cells = new Map(), done = new Set(), found = new Map(), S = 0.04;
  for (const p of load(detail)) for (let t = 0; t < p.indices.length; t += 3) { const T = triangle(p, t), lo = [0, 1, 2].map(k => Math.min(T[0][k], T[1][k], T[2][k])), hi = [0, 1, 2].map(k => Math.max(T[0][k], T[1][k], T[2][k])); if (hi[0] >= -0.01) all.push({ p, T, lo, hi }); }
  all.forEach((t, i) => { const [a, b] = [t.lo, t.hi].map(v => v.map(x => Math.floor(x / S))); for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) { const k = `${x},${y},${z}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); } });
  for (const cell of cells.values()) for (const i of cell) for (const j of cell) {
    const A = all[i], B = all[j]; if (j <= i || A.p.module === B.p.module || [0, 1, 2].some(k => A.lo[k] > B.hi[k] || B.lo[k] > A.hi[k]) || done.has(i * 1e6 + j)) continue; done.add(i * 1e6 + j);
    const pts = [0, 1, 2].flatMap(e => [pierce(A.T[e], A.T[(e + 1) % 3], B.T), pierce(B.T[e], B.T[(e + 1) % 3], A.T)]).filter(Boolean); if (!pts.length) continue;
    const key = [A.p.name, B.p.name].sort().join(' + '), r = found.get(key) || { parts: key, cuts: 0, lo: [9, 9, 9], hi: [-9, -9, -9] }; found.set(key, r); r.cuts++; for (const q of pts) q.forEach((v, k) => { r.lo[k] = Math.min(r.lo[k], v); r.hi[k] = Math.max(r.hi[k], v); });
  }
  return [...found.values()].sort((a, b) => b.cuts - a.cuts);
}
// Second, the front lining (FLARE_.F_LINING): a flat black sheet that hides the stock skin between wheel house and tyre. In the game that skin stands about 5 cm
// further out than in the stand-in, so the first exception does not fit it. The wheel house already ends where the tyre's room ends, so whatever closes the window
// inside it is in the path of the turned tyre, just like the stock skin right behind the sheet. Only this part is excused, in front, and only between these two
// planes: if the sheet moves further out than x 0.961, or its turned edge further in than 0.924, it counts like every other part.
const LINING = { part: /^FLARE_[LR]F_LINING$/, from: 0.924, to: 0.961 }, onSheet = q => Math.abs(q[0]) >= LINING.from && Math.abs(q[0]) <= LINING.to;
const linerOnSkin = (name, q, w) => LINER.test(name) && onSkin(q, w) || LINING.part.test(name) && onSheet(q); // also used by sweep/sweep.js
module.exports = { gaps, joints, lamps, nose, screws, linerOnSkin };
if (require.main === module) for (const detail of ['near', 'far']) {
  const before = lamps(detail); console.log(detail.padEnd(5), 'lamps ', before.length ? 'IN FRONT OF THE HEADLIGHTS: ' + before.map(l => `${l.part} at ${l.at.join(' ')}`).join('; ') : 'free, no part stands in front of them'); if (before.length) process.exitCode = 1;
  const through = nose(detail); console.log(detail.padEnd(5), 'nose  ', through.length ? 'STOCK PARTS COME THROUGH: ' + through.map(l => `${l.part} ${(l.gap * 1000).toFixed(1)} mm at ${l.at.join(' ')}`).join('; ') : 'closed, no stock part comes through our splitter or opening'); if (through.length) process.exitCode = 1;
  if (detail === 'near') { const { count, faults } = screws(); console.log(detail.padEnd(5), 'screws', faults.length ? 'WRONG: ' + faults.map(l => `${l.part} ${(l.gap * 1000).toFixed(1)} mm at ${l.at.join(' ')}`).join('; ') : `all ${count} on the nose lie free`); if (faults.length || count < 30) process.exitCode = 1; }
  for (const g of gaps(detail)) console.log(detail.padEnd(5), g.axle.padEnd(6), g.model.padEnd(8), g.part.padEnd(20), (g.gap * 1000).toFixed(1).padStart(6), 'mm  steer', g.deg, 'travel', g.travel, 'at', g.at.join(' '));
  for (const j of joints(detail)) console.log(detail.padEnd(5), 'joint ', j.parts.padEnd(44), String(j.cuts).padStart(4), j.lo.map(v => v.toFixed(3)).join(' '), '..', j.hi.map(v => v.toFixed(3)).join(' '));
}
