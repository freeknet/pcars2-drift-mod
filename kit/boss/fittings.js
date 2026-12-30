// Small tools for the tail and the glass of the Boss 427: rolled panel edges, lit nets, screws, beads of rubber.
// A lit point is [x, y, z, nx, ny, nz], as in panel.js. A surface is a function (u, v) -> [x, y, z].
'use strict';
const S = require('../delorean/textures/shapes');
const { Shape, cross, sub, unit, dot, clamp } = S;

// Lines that tail.js and glass.js share: the front edge of the boot lid, the radius of a rolled panel edge, the inner edge of the sail.
const LID_FRONT = 1.862, EDGE = .002;

const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const slerp = (a, b, t) => { const w = Math.acos(clamp(dot(a, b), -1, 1)); if (w < 1e-6) return a; const s = Math.sin(w), p = Math.sin((1 - t) * w) / s, q = Math.sin(t * w) / s; return a.map((v, i) => v * p + b[i] * q); };
// Slivers without an area carry no light and only cost triangles. The same goes for those that stand on edge to the skin they belong to.
const clean = s => { s.t = s.t.filter(([a, b, c]) => { const G = cross(sub(b, a), sub(c, a)), g = S.len(G); if ([a, b, c].every(p => p.length > 3) && Math.abs(dot(G, [a[3] + b[3] + c[3], a[4] + b[4] + c[4], a[5] + b[5] + c[5]])) < .02 * g) return false; const e = Math.max(S.len(sub(b, a)), S.len(sub(c, b)), S.len(sub(a, c))); return g > 2e-6 * e && g > 1e-10; }); return s; };
// The normal of a surface. `out`: a direction or a function of the point, on the outer side.
function normal(f, u, v, out, e = 1e-4) {
  const n = unit(cross(sub(f(u + e, v), f(u - e, v)), sub(f(u, v + e), f(u, v - e))));
  return dot(n, typeof out === 'function' ? out(f(u, v)) : out) < 0 ? n.map(x => -x) : n;
}
const lit = (p, n) => [p[0], p[1], p[2], n[0], n[1], n[2]];

// A skin over rows of lit points. The normals say which side is outside, so rows may run any way.
function weave(rows, { closed = false } = {}) {
  const s = new Shape(), n = rows[0].length;
  const tri = (a, b, c) => { const g = cross(sub(b, a), sub(c, a)); if (S.len(g) < 1e-11) return; dot(g, [a[3] + b[3] + c[3], a[4] + b[4] + c[4], a[5] + b[5] + c[5]]) < 0 ? s.tri(a, c, b) : s.tri(a, b, c); };
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < (closed ? n : n - 1); j++) {
    const k = (j + 1) % n, [a, b, c, d] = [rows[i][j], rows[i][k], rows[i + 1][k], rows[i + 1][j]];
    if (S.len(sub(a, c)) <= S.len(sub(b, d))) { tri(a, b, c); tri(a, c, d); } else { tri(a, b, d); tri(b, c, d); }
  }
  return s;
}

// The edge of a panel, rolled over and turned into the car. Without it a panel ends like cut paper; with it the edge catches a line of light.
//   outline: the closed outline of the panel in the coordinates of the surface, the same one that was given to fill()
//   keep(p, q): says for a piece of the outline from p to q whether it gets an edge
//   r: radius, turn: how far it turns in degrees, depth: how far it then goes straight on (a number or a function of the point), hole: the outline is that of an opening
function rolled(f, outline, { out, r = EDGE, turn = 90, steps = 3, depth = .012, keep = () => true, hole = false } = {}) {
  let o = S.ccw(outline).filter((p, i, a) => { const q = a[(i + a.length - 1) % a.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6; }); if (hole) o = o.slice().reverse();
  const n = o.length, on = o.map((p, i) => keep(p, o[(i + 1) % n])), P = o.map(p => f(p[0], p[1])), s = new Shape();
  const N = o.map(p => normal(f, p[0], p[1], out));
  const way = i => { // away from the panel, along the skin, square to the edge
    const a = (i + n - 1) % n, b = (i + 1) % n, dirs = []; if (on[a] || !on[i]) dirs.push([a, i]); if (on[i] || !on[a]) dirs.push([i, b]);
    const T = dirs.map(([p, q]) => { const t = unit(sub(P[q], P[p])), k = unit(cross(t, N[i])); const d = [o[q][0] - o[p][0], o[q][1] - o[p][1]], l = Math.hypot(...d), e = 2e-4, w = sub(f(o[i][0] + d[1] / l * e, o[i][1] - d[0] / l * e), P[i]); return dot(k, w) < 0 ? k.map(x => -x) : k; });
    if (T.length === 1) return T[0]; const m = unit(plus(T[0], T[1])), c = Math.max(.70, dot(m, T[0])); return m.map(x => x / c);
  };
  const row = i => {
    const T = way(i), one = unit(T), B = P[i], out = [];
    for (let k = 0; k <= steps; k++) { const a = turn * S.RAD * k / steps, c = Math.cos(a), q = Math.sin(a); out.push(lit(B.map((v, j) => v + r * ((c - 1) * N[i][j] + q * T[j])), unit(N[i].map((v, j) => c * v + q * one[j])))); }
    const deep = typeof depth === 'function' ? depth(B) : depth;
    if (deep) { const a = turn * S.RAD, e = out.at(-1), g = N[i].map((v, j) => -Math.sin(a) * v + Math.cos(a) * T[j]); out.push(lit(plus(e, g, deep), e.slice(3))); }
    return out;
  };
  const rows = []; let last = null;
  for (let i = 0; i < n; i++) if (on[i]) { const j = (i + 1) % n, A = last === i ? rows.at(-1) : row(i), B = row(j); s.add(weave([A, B])); rows.push(A, B); last = j; }
  return s;
}

// Adds the points where an outline crosses the net lines us and vs. fill() cuts there anyway; with these points the edge that is laid along
// the outline has the very same corners, and no light falls through between the two.
function onNet(outline, us, vs) {
  const out = [], n = outline.length;
  for (let i = 0; i < n; i++) {
    const a = outline[i], b = outline[(i + 1) % n], ts = [];
    for (const [k, list] of [[0, us], [1, vs]]) for (const v of list) { const t = (v - a[k]) / (b[k] - a[k]); if (t > 1e-6 && t < 1 - 1e-6) ts.push([t, k, v]); }
    out.push(a); for (const [t, k, v] of ts.sort((p, q) => p[0] - q[0])) { const q = a.map((x, j) => x + (b[j] - x) * t); q[k] = v; out.push(q); }
  }
  return out;
}

// Turns a shape drawn round the origin (x across, y up, z out) so that it stands on a point and looks along n.
function stand(o, n, up = [0, 1, 0]) {
  const W = unit(n), U0 = cross(up, W), U = unit(S.len(U0) < .05 ? cross([0, 0, 1], W) : U0), V = cross(W, U);
  return p => [0, 1, 2].map(k => o[k] + p[0] * U[k] + p[1] * V[k] + p[2] * W[k]);
}
// A round part out of a profile [[height, radius], ...], from its foot to its middle.
const turnedPart = (o, n, profile, seg) => S.lathe(profile, seg).map(([a, b, c]) => [b, c, a]).map(stand(o, n));
// A round-head screw with a washer and a hollow in its head.
const screw = (o, n, r, seg = 12) => turnedPart(o, n, seg < 8 ? [[0, r], [.55 * r, .7 * r], [.6 * r, 0]] : [[0, 1.55 * r], [.22 * r, 1.5 * r], [.24 * r, r], [.6 * r, .95 * r], [.85 * r, .68 * r], [.86 * r, .42 * r], [.45 * r, .38 * r], [.45 * r, 0]], seg);
// A hexagon nut or bolt head.
const hex = (o, n, r, h) => { const c = S.circle(r, 6); return S.plate(c, h, { bevel: h * .2, steps: 1, place: stand(o, n) }); };
// A flat bead along a line of points: an oval of rubber or metal, `wide` across and `high` off the skin. n(i) is the normal of the skin there.
// `high` may be a function of the way along (0 to 1), so that a bead can run out flat.
function bead(points, normals, wide, high, { seg = 6, closed = false, sink = .3 } = {}) {
  const n = points.length, rows = points.map((p, i) => {
    const a = points[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = points[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], t = unit(sub(b, a)), N = normals[i], W = unit(cross(N, t));
    const tall = typeof high === 'function' ? high(i / (n - 1)) : high;
    return S.range(seg, k => { const w = k / seg * S.TAU, c = Math.cos(w), q = Math.sin(w), x = c * wide / 2, y = q * tall; return lit(p.map((v, j) => v + W[j] * x + N[j] * (y < 0 ? y * sink : y)), unit(W.map((v, j) => v * c / wide * 2 + N[j] * q / tall))); });
  });
  if (closed) rows.push(rows[0]);
  return weave(rows, { closed: true });
}

module.exports = { LID_FRONT, EDGE, plus, clean, slerp, normal, lit, weave, rolled, onNet, stand, turnedPart, screw, hex, bead };
