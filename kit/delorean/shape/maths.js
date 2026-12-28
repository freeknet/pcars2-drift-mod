// Small maths helpers for the DeLorean shape: smooth curves, tables, soft joins, vectors.
'use strict';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * t * (t * (6 * t - 15) + 10); }; // 0 to 1, smooth enough for clean highlights
// Second derivatives of the natural cubic spline through (x, y).
function bend(x, y) {
  const n = x.length, m = new Float64Array(n), c = new Float64Array(n), d = new Float64Array(n);
  for (let i = 1; i < n - 1; i++) {
    const a = x[i] - x[i - 1], b = x[i + 1] - x[i], p = 2 * (a + b) - a * c[i - 1], r = 6 * ((y[i + 1] - y[i]) / b - (y[i] - y[i - 1]) / a);
    c[i] = b / p; d[i] = (r - a * d[i - 1]) / p;
  }
  for (let i = n - 2; i > 0; i--) m[i] = d[i] - c[i] * m[i + 1];
  return m;
}
function find(x, v) { let a = 0, b = x.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (x[m] > v) b = m; else a = m; } return a; }
function at(x, y, m, v) { // straight on past the ends
  const n = x.length;
  if (v <= x[0]) { const h = x[1] - x[0]; return y[0] + (v - x[0]) * ((y[1] - y[0]) / h - h * m[1] / 6); }
  if (v >= x[n - 1]) { const h = x[n - 1] - x[n - 2]; return y[n - 1] + (v - x[n - 1]) * ((y[n - 1] - y[n - 2]) / h + h * m[n - 2] / 6); }
  const i = find(x, v), h = x[i + 1] - x[i], b = (v - x[i]) / h, a = 1 - b;
  return a * y[i] + b * y[i + 1] + (a * (a * a - 1) * m[i] + b * (b * b - 1) * m[i + 1]) * h * h / 6;
}
// curve([[x, y], ...]) gives a smooth function through the points.
function curve(points) {
  const x = Float64Array.from(points, p => p[0]), y = Float64Array.from(points, p => p[1]), m = bend(x, y), f = v => at(x, y, m, v);
  f.points = points; return f;
}
// fit([[x, y], ...], knots) is the smooth curve with the given knots that lies closest to measured points: it irons out reading errors.
function fit(points, knots) {
  const n = knots.length, k = Float64Array.from(knots), base = k.map ? Array.from(k, (_, j) => { const y = Float64Array.from(k, (_, i) => +(i === j)), m = bend(k, y); return v => at(k, y, m, v); }) : 0;
  const A = Array.from({ length: n }, () => new Float64Array(n + 1));
  for (const [x, y, w = 1] of points) { const b = base.map(f => f(x)); for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] += w * b[i] * b[j]; A[i][n] += w * b[i] * y; } }
  for (let i = 0; i < n; i++) A[i][i] += 1e-9;
  for (let c = 0; c < n; c++) { let p = c; for (let r = c; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; for (let r = 0; r < n; r++) if (r !== c) { const t = A[r][c] / A[c][c]; for (let q = c; q <= n; q++) A[r][q] -= t * A[c][q]; } }
  return curve(Array.from(k, (x, i) => [x, A[i][n] / A[i][i]]));
}
// table(us, vs, rows) is a smooth surface value(u, v). rows[i][j] belongs to us[i], vs[j].
function table(us, vs, rows) {
  const U = Float64Array.from(us), V = Float64Array.from(vs), nv = V.length, cols = vs.map((_, j) => { const y = Float64Array.from(rows, r => r[j]); return [y, bend(U, y)]; });
  const row = new Float64Array(nv);
  return (u, v) => { for (let j = 0; j < nv; j++) row[j] = at(U, cols[j][0], cols[j][1], u); return at(V, row, bend(V, row), v); };
}
// Soft versions of max and min. k is the width of the blend; the surface stays smooth up to its curvature.
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * h * k / 6; };
const smin = (a, b, k) => -smax(-a, -b, k);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, t) => a + (b - a) * t;
module.exports = { clamp, step, bend, at, find, curve, fit, table, smax, smin, sub, add, dot, cross, unit, mix };
// bake(fn, u0, u1, nu, v0, v1, nv) stores a smooth function of two values on a grid and reads it back fast and just as smooth.
function bake(fn, u0, u1, nu, v0, v1, nv) {
  const c = new Float64Array((nu + 2) * (nv + 2)), W = nv + 2, du = (u1 - u0) / (nu - 1), dv = (v1 - v0) / (nv - 1);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) c[(i + 1) * W + j + 1] = fn(u0 + i * du, v0 + j * dv);
  const line = (start, stride, n) => { // spline weights for one row, straight at both ends
    const g = new Float64Array(n), y = k => c[start + stride * (k + 1)]; let prev = y(0); const out = new Float64Array(n); out[0] = prev;
    for (let k = 1; k < n - 1; k++) { const p = 4 - g[k - 1]; g[k] = 1 / p; out[k] = (6 * y(k) - out[k - 1]) / p; }
    out[n - 1] = y(n - 1); for (let k = n - 2; k > 0; k--) out[k] -= g[k] * out[k + 1];
    for (let k = 0; k < n; k++) c[start + stride * (k + 1)] = out[k];
    c[start] = 2 * out[0] - out[1]; c[start + stride * (n + 1)] = 2 * out[n - 1] - out[n - 2];
  };
  for (let i = 1; i <= nu; i++) line(i * W, 1, nv);
  for (let j = 0; j < W; j++) line(j, W, nu);
  const f = (u, v) => {
    let a = clamp((u - u0) / du, 0, nu - 1.000001), b = clamp((v - v0) / dv, 0, nv - 1.000001); const i = a | 0, j = b | 0; a -= i; b -= j;
    const a2 = a * a, a3 = a2 * a, b2 = b * b, b3 = b2 * b, p0 = 1 - 3 * a + 3 * a2 - a3, p1 = 4 - 6 * a2 + 3 * a3, p2 = 1 + 3 * a + 3 * a2 - 3 * a3, q0 = 1 - 3 * b + 3 * b2 - b3, q1 = 4 - 6 * b2 + 3 * b3, q2 = 1 + 3 * b + 3 * b2 - 3 * b3; let o = i * W + j;
    const r = o => q0 * c[o] + q1 * c[o + 1] + q2 * c[o + 2] + b3 * c[o + 3];
    return (p0 * r(o) + p1 * r(o + W) + p2 * r(o + 2 * W) + a3 * r(o + 3 * W)) / 36;
  };
  return f;
}
module.exports.bake = bake;
