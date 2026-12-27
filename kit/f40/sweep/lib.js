// Independent wheel sweep on the built .meb files. Wheel pose comes from solving the real suspension links (five bars per corner, spec's tie rods, spec's wheel x),
// not from an assumed steering axis. Wheel shape: signed profile (largest radius at each place along the axle) of tyre + rim + blur rim, near and far.
'use strict';
const fs = require('fs'), path = require('path'), read = require('./meb.js'), D = process.argv[2], OUT = path.join(D, 'build/kit/f40'), shcb = require(path.join(D, 'tools/shcb.js')), RAD = Math.PI / 180;
const S = JSON.parse(fs.readFileSync(path.join(D, 'kit/f40/stance.json'))), spec = JSON.parse(fs.readFileSync(path.join(D, 'cars/Drift_F40.json'))), P = JSON.parse(fs.readFileSync(path.join(D, 'kit/f40/parts.json')));
const CAMBER = { front: process.env.CAMF === undefined ? -2 : +process.env.CAMF, rear: process.env.CAMR === undefined ? -1 : +process.env.CAMR }, CASTER = 7;
const sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b) => a.map((v, i) => v + b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const rot = w => { const t = Math.hypot(...w); if (t < 1e-12) return v => v; const k = w.map(v => v / t), c = Math.cos(t), s = Math.sin(t); return v => { const d = dot(k, v) * (1 - c), x = X(k, v); return v.map((q, i) => q * c + x[i] * s + k[i] * d); }; };
function solveLin(A, b) { const n = b.length, M = A.map((r, i) => [...r, b[i]]); for (let i = 0; i < n; i++) { let p = i; for (let j = i; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; [M[i], M[p]] = [M[p], M[i]]; for (let j = 0; j < n; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let k = i; k <= n; k++) M[j][k] -= f * M[i][k]; } } return M.map((r, i) => r[n] / r[i]); }
// bars, left side, in the physics frame
const doc = shcb.parse(fs.readFileSync(path.join(D, 'extracted/PHYSICSMENU/vehicles/physics/suspension/ferrari_f40_lm.sdfbin'))), bars = []; let sec = ''; for (const it of doc.items) { if (it.kind === 3) { sec = shcb.label(it.h); if (sec === '[BAR]') bars.push({}); } else if (sec === '[BAR]') for (const f of it.fields) bars.at(-1)[shcb.label(f.h).toLowerCase()] = f.v; }
const o5 = spec.suspension['[BAR]#5']; bars[4].pos = o5.Pos; bars[4].neg = o5.nEg;
const linkF = bars.slice(0, 5).map(b => ({ a: b.pos, w: b.neg })), linkR = bars.slice(10, 15).map(b => ({ a: b.pos, w: b.neg }));
// caster: turn the two ball joints about the wheel centre (upper back, lower forward), as a setup change of link length would
function pose(link, c0, rack, dy, guess, camber, caster) { // upright moves by t and turns by w about c0; unknown w (3), t (3); 5 lengths + height
  const pre = caster ? rot([caster * RAD, 0, 0]) : v => v, L = link.map((l, i) => { const w = i < 4 && caster ? add(c0, pre(sub(l.w, c0))) : l.w; return { a: l.a, w: sub(w, c0), len: Math.hypot(...sub(l.a, w)) }; });
  let q = guess.slice(); const F = q => { const R = rot(q.slice(0, 3)); return [...L.map((l, i) => { const p = add(add(R(l.w), c0), q.slice(3)), a = i === 4 ? [l.a[0] + rack, l.a[1], l.a[2]] : l.a; return Math.hypot(...sub(p, a)) - l.len; }), q[4] - dy]; };
  for (let n = 0; n < 40; n++) { const f = F(q); if (Math.hypot(...f) < 1e-10) break; const J = f.map(() => []); for (let k = 0; k < 6; k++) { const z = q.slice(); z[k] += 1e-6; F(z).forEach((v, i) => J[i][k] = (v - f[i]) / 1e-6); } q = q.map((v, k) => v - solveLin(J, f)[k]); }
  if (Math.hypot(...F(q)) > 1e-6) return null; const R = rot(q.slice(0, 3)), cam = rot([0, 0, -camber * RAD]); return { q, axle: R(cam([1, 0, 0])), R };
}
function profile(id) { // [axial, radius] polygon -> convex hull in (axial, radius), signed
  const pts = []; for (const kind of ['TIRE_' + id, 'WHEEL_' + id, `WHEEL_${id}_BLUR`]) for (const l of ['LODA', 'LODB']) { const m = read(path.join(OUT, `DRIFT_F40_${kind}_${l}.meb`)), p = m.sec['2.0.0']; for (let i = 0; i < p.length; i += 3) pts.push([p[i], Math.hypot(p[i + 1], p[i + 2])]); }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const h = []; for (const p of pts) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) >= 0) h.pop(); h.push(p); } const lo = pts[0][0], hi = pts.at(-1)[0];
  const seg = []; for (let i = 1; i < h.length; i++) seg.push([h[i - 1], h[i]]); seg.push([[lo, 0], [lo, h[0][1]]], [[hi, h.at(-1)[1]], [hi, 0]]);
  return { inside: (s, r) => { if (s < lo || s > hi) return false; for (let i = 1; i < h.length; i++) if (s <= h[i][0]) { const t = (s - h[i - 1][0]) / (h[i][0] - h[i - 1][0] || 1e-9); return r < h[i - 1][1] + t * (h[i][1] - h[i - 1][1]); } return false; }, dist: (s, r) => { let d = 9; for (const [a, b] of seg) { const e = [b[0] - a[0], b[1] - a[1]], t = Math.max(0, Math.min(1, ((s - a[0]) * e[0] + (r - a[1]) * e[1]) / (e[0] ** 2 + e[1] ** 2 || 1))); d = Math.min(d, Math.hypot(s - a[0] - t * e[0], r - a[1] - t * e[1])); } return d; } };
}
function bodyPoints(zc, lod, step) { // left half, near the wheel, tagged by source part via the triangle's material
  const out = []; for (const f of ['KIT_FRONT', 'KIT_REAR']) { const m = read(path.join(OUT, `DRIFT_F40_${f}_${lod}.meb`)), p = m.sec['2.0.0']; for (const t of m.mats) for (let k = 0; k < t.idx.length; k += 3) { const [a, b, c] = [0, 1, 2].map(j => [...p.subarray(3 * t.idx[k + j], 3 * t.idx[k + j] + 3)]); if ([a, b, c].every(q => q[0] < 0.4 || Math.abs(q[2] - zc) > 0.7 || q[1] > 1)) continue; const u = sub(b, a), v = sub(c, a), n = Math.max(1, Math.ceil(Math.max(Math.hypot(...u), Math.hypot(...v), Math.hypot(...sub(b, c))) / step)); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) out.push([a[0] + (u[0] * i + v[0] * j) / n, a[1] + (u[1] * i + v[1] * j) / n, a[2] + (u[2] * i + v[2] * j) / n, path.win32.basename(t.path).replace('FERRARI_F40LM_', '').replace('.mtx', '')]); } } return out;
}

module.exports = { pose, linkF, linkR, profile, bodyPoints, S, add, sub, dot, RAD, CAMBER, CASTER, bars };
