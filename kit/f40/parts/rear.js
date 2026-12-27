// F40 kit, rear end: swan-neck wing, ducktail, vented bumper frame, diffuser, exhaust. Original shapes only.
// The small geometry toolkit at the top is exported as `lib`; roof.js uses it too.
'use strict';

// ---------- toolkit ----------
// A "soup" is a list of triangles; each triangle is three vertices [x, y, z, u, v].
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a, b, t) => a + (b - a) * t, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), rad = d => d * Math.PI / 180;
const table = rows => x => { let i = 0; while (i < rows.length - 2 && x > rows[i + 1][0]) i++; const a = rows[i], b = rows[i + 1]; return lerp(a[1], b[1], Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])))); };
const area2 = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
const ccw = p => area2(p) < 0 ? [...p].reverse() : p;

// Replace polygon corners by chamfers (n = 1) or arcs. r is one size or one per corner.
function corners(poly, r, n = 1) {
  return poly.flatMap((p, i) => {
    const a = poly[(i + poly.length - 1) % poly.length], b = poly[(i + 1) % poly.length], q = Array.isArray(r) ? r[i] : r; if (!q) return [p];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const s = mix(p, a, Math.min(0.48, q / la)), e = mix(p, b, Math.min(0.48, q / lb));
    return Array.from({ length: n + 1 }, (_, k) => { const t = k / n; return mix(mix(s, p, t), mix(p, e, t), t); });
  });
}
// Move every edge of a counter-clockwise loop inwards by d; edges for which open(a, b) is true stay put.
function inset(poly, d, open) {
  const n = poly.length, line = poly.map((a, i) => { const b = poly[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, o = open && open(a, b) ? 0 : d; return [nx, ny, nx * a[0] + ny * a[1] + o]; });
  return poly.map((p, i) => { const [a, b, c] = line[(i + n - 1) % n], [e, f, g] = line[i], det = a * f - b * e; return Math.abs(det) < 1e-4 ? [p[0] + e * (g - e * p[0] - f * p[1]), p[1] + f * (g - e * p[0] - f * p[1])] : [(c * f - b * g) / det, (a * g - c * e) / det]; });
}
// Ear clipping. outer is counter-clockwise, holes are clockwise. Returns triangles as triples of points.
function triangulate(outer, holes = []) {
  const X = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inside = (p, a, b, c) => X(a, b, p) >= -1e-12 && X(b, c, p) >= -1e-12 && X(c, a, p) >= -1e-12, same = (a, b) => a[0] === b[0] && a[1] === b[1];
  const edges = l => l.map((a, i) => [a, l[(i + 1) % l.length]]), hits = (p, q, [a, b]) => ![a, b].some(e => same(e, p) || same(e, q)) && X(p, q, a) * X(p, q, b) <= 0 && X(a, b, p) * X(a, b, q) <= 0;
  const faces = (l, i, q) => { const a = l[(i + l.length - 1) % l.length], p = l[i], c = l[(i + 1) % l.length]; return X(a, p, c) >= 0 ? X(p, q, a) > 0 && X(p, c, q) > 0 : !(X(p, q, c) >= 0 && X(p, a, q) >= 0); }; // q lies on the material side of corner i
  let P = [...outer];
  holes.forEach((h, k) => { // join each hole to the loop by the shortest link that crosses nothing
    const walls = [P, ...holes.slice(k)].flatMap(edges), link = P.flatMap((p, i) => h.map((q, m) => ({ i, m, d: Math.hypot(p[0] - q[0], p[1] - q[1]) }))).sort((a, b) => a.d - b.d).find(({ i, m }) => faces(P, i, h[m]) && faces(h, m, P[i]) && !walls.some(e => hits(P[i], h[m], e)));
    if (!link) throw new Error('hole outside the sheet near ' + h[0]);
    P = [...P.slice(0, link.i + 1), ...h.slice(link.m), ...h.slice(0, link.m + 1), ...P.slice(link.i)];
  });
  const out = [];
  while (P.length > 3) {
    let best = Infinity, at = -1;
    for (let i = 0; i < P.length; i++) { const a = P[(i + P.length - 1) % P.length], b = P[i], c = P[(i + 1) % P.length], w = X(a, b, c); if (w <= 1e-14) continue; const L = Math.hypot(a[0] - c[0], a[1] - c[1]); if (L < best && !P.some(p => !same(p, a) && !same(p, b) && !same(p, c) && inside(p, a, b, c))) { best = L; at = i; } }
    if (at < 0) { at = P.findIndex((b, i) => Math.abs(X(P[(i + P.length - 1) % P.length], b, P[(i + 1) % P.length])) <= 1e-12); if (at < 0) throw new Error('polygon crosses itself near ' + P[0]); P.splice(at, 1); continue; }
    out.push([P[(at + P.length - 1) % P.length], P[at], P[(at + 1) % P.length]]); P.splice(at, 1);
  }
  out.push(P); return out;
}
// Flat sheet with bevelled edges and holes, in its own space: (u, v) in the sheet, w = 0 at the back to t at the front.
// Edges with open(a, b) true get no wall; used on the centre line, where the mirrored half continues.
function plate(outline, { holes = [], t = 0.008, bevel = 0.0025, back = 0, open } = {}) {
  const loops = [ccw(outline), ...holes.map(h => ccw(h).reverse())], soup = [], op = open || (() => false);
  const ring = d => loops.map(l => d ? inset(l, d, op) : l), top = ring(bevel), bot = ring(back);
  for (const [a, b, c] of triangulate(top[0], top.slice(1))) soup.push([[...a, t, ...a], [...b, t, ...b], [...c, t, ...c]]);
  for (const [a, b, c] of triangulate(bot[0], bot.slice(1))) soup.push([[...a, 0, ...a], [...c, 0, ...c], [...b, 0, ...b]]);
  loops.forEach((l, k) => l.forEach((p, i) => {
    const j = (i + 1) % l.length, q = l[j]; if (op(p, q)) return;
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [(q[1] - p[1]) / len, -(q[0] - p[0]) / len];
    // Edge strips from front to back; their texture runs on outwards from the front face.
    const rows = [[top[k][i], top[k][j], t, 0], ...(bevel ? [[p, q, t - bevel, bevel * 1.41]] : []), ...(back ? [[p, q, back, t]] : []), [bot[k][i], bot[k][j], 0, t + back * 1.41]].map(([a, b, w, e]) => [[...a, w, top[k][i][0] + n[0] * e, top[k][i][1] + n[1] * e], [...b, w, top[k][j][0] + n[0] * e, top[k][j][1] + n[1] * e]]);
    for (let r = 0; r + 1 < rows.length; r++) quad(soup, rows[r + 1][0], rows[r + 1][1], rows[r][1], rows[r][0]);
  }));
  return soup;
}
const quad = (soup, a, b, c, d) => soup.push([a, b, c], [a, c, d]);
// Cut every triangle along f = 0, so that a later bend follows that line exactly.
function slice(soup, f) {
  const out = [], less = (a, b) => { for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] < b[i]; return true; };
  for (const t of soup) { const s = t.map(p => { const x = f(p); return Math.abs(x) < 1e-6 ? 0 : x; }); if (!(s.some(x => x > 0) && s.some(x => x < 0))) { out.push(t); continue; }
    const A = [], B = []; t.forEach((p, i) => { const q = t[(i + 1) % 3], a = s[i], b = s[(i + 1) % 3]; if (a >= 0) A.push(p); if (a <= 0) B.push(p); if (a * b < 0) { const m = less(p, q) ? mix(p, q, a / (a - b)) : mix(q, p, b / (b - a)); A.push(m); B.push(m); } });
    for (const g of [A, B]) for (let i = 1; i + 1 < g.length; i++) out.push([g[0], g[i], g[i + 1]]); }
  return out;
}
const cutAt = (soup, axis, list) => list.reduce((s, x) => slice(s, p => p[axis] - x), soup);
// Turn a closed soup (or a half that is open on x = 0) so that all faces point outwards.
function outward(soup) { let vol = 0; for (const [a, b, c] of soup) vol += dot(a, cross(b, c)); return vol < 0 ? soup.map(([a, b, c]) => [a, c, b]) : soup; }
const mapped = (soup, M) => outward(soup.map(t => t.map(p => [...M(p[0], p[1], p[2]), p[3], p[4]])));
// Polyline with a parameter k per point and mitred parallel offsets: f(k, off) -> [a, b]. first = fixed normal at the start.
function track(pts, ks, side = 1, first) {
  const n = pts.slice(1).map((q, i) => { const p = pts[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [side * -(q[1] - p[1]) / l, side * (q[0] - p[0]) / l]; });
  const m = pts.map((_, i) => { if (first && !i) return first; const a = n[Math.max(0, i - 1)], b = n[Math.min(n.length - 1, i)], d = 1 + a[0] * b[0] + a[1] * b[1]; return [(a[0] + b[0]) / d, (a[1] + b[1]) / d]; });
  return (k, off = 0) => { let i = 0; while (i < pts.length - 2 && k > ks[i + 1]) i++; const t = (k - ks[i]) / (ks[i + 1] - ks[i]); return [0, 1].map(c => lerp(pts[i][c] + off * m[i][c], pts[i + 1][c] + off * m[i + 1][c], t)); };
}
const lengths = pts => pts.reduce((s, p, i) => { s.push(i ? s[i - 1] + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0); return s; }, []);
// Cut sharp bends of an open polyline back by c on both sides, which gives a bevelled fold.
const bends = (pts, c, min = 14) => pts.flatMap((p, i) => { const a = pts[i - 1], b = pts[i + 1]; if (!a || !b) return [p]; let g = Math.abs(Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0])); g = Math.min(g, 2 * Math.PI - g); if (g < rad(min)) return [p]; return [mix(p, a, c / Math.hypot(a[0] - p[0], a[1] - p[1])), mix(p, b, c / Math.hypot(b[0] - p[0], b[1] - p[1]))]; });
// Sheet swept along a plan-view path [x, z] with an upright profile [v, d, y] (d = outwards). Gives the map and its fold lines.
function sweep(path, profile) { const s = lengths(path), P = track(path, s, 1), Q = track(profile.map(r => [r[1], r[2]]), profile.map(r => r[0]), -1); return { s, v: profile.map(r => r[0]), M: (u, v, w) => { const [d, y] = Q(v, w), [x, z] = P(u, d); return [x, y, z]; } }; }
const fold = (soup, sw, M = sw.M) => mapped(cutAt(cutAt(soup, 0, sw.s.slice(1, -1)), 1, sw.v.slice(1, -1)), M);
// Skin over a row of closed loops with equal point counts.
function loft(loops, { caps = true, openStart = false } = {}) {
  const soup = [], c = loops.map(l => l[0].map((_, k) => l.reduce((s, p) => s + p[k], 0) / l.length)); let U = 0;
  loops.slice(1).forEach((B, r) => { const A = loops[r], du = Math.hypot(...sub(c[r + 1], c[r])), va = lengths3([...A, A[0]]), vb = lengths3([...B, B[0]]); for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length; quad(soup, [...A[i], U, va[i]], [...A[j], U, va[i + 1]], [...B[j], U + du, vb[i + 1]], [...B[i], U + du, vb[i]]); } U += du; });
  if (caps) for (const [L, first] of [[loops[0], true], [loops.at(-1), false]]) { if (first && openStart) continue; const n = L.reduce((s, p, i) => { const q = L[(i + 1) % L.length], k = cross(sub(p, L[0]), sub(q, L[0])); return [s[0] + k[0], s[1] + k[1], s[2] + k[2]]; }, [0, 0, 0]).map(Math.abs), ax = n.indexOf(Math.max(...n)), [e, f] = [0, 1, 2].filter(k => k !== ax);
    const flat = L.map((p, i) => Object.assign([p[e], p[f]], { i })), turn = area2(flat) < 0; for (const t of triangulate(turn ? [...flat].reverse() : flat)) { const v = t.map(p => [...L[p.i], p[0], p[1]]); soup.push(turn !== first ? [v[2], v[1], v[0]] : v); } }
  return outward(soup);
}
const lengths3 = pts => pts.reduce((s, p, i) => { s.push(i ? s[i - 1] + Math.hypot(...sub(p, pts[i - 1])) : 0); return s; }, []);
// Surface of revolution. profile = [[radius, along], ...]; M places (a, b, along). half = only the a > 0 side, to be mirrored.
function lathe(profile, seg, M, half) {
  if (half) seg /= 2;
  const soup = [], L = lengths(profile), at = (i, k, disc) => { const g = half ? Math.PI * (k / seg - 0.5) : 2 * Math.PI * k / seg, [r, h] = profile[i], a = r * Math.cos(g), b = r * Math.sin(g); return [...M(a, b, h), ...(disc ? [a, b] : [g * 0.05, L[i]])]; };
  for (let i = 0; i + 1 < profile.length; i++) for (let k = 0; k < seg; k++) { const D = profile[i][1] === profile[i + 1][1], a = at(i, k, D), b = at(i, k + 1, D), c = at(i + 1, k + 1, D), d = at(i + 1, k, D); if (profile[i][0] > 0) soup.push([a, b, c]); if (profile[i + 1][0] > 0) soup.push([a, c, d]); }
  return outward(soup);
}
const frame = n => { const a = norm(cross(Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], n)); return [a, cross(n, a)]; };
const along = (p, n) => { const [a, b] = frame(n); return (x, y, h) => [0, 1, 2].map(k => p[k] + a[k] * x + b[k] * y + n[k] * h); };
// Dome rivets, 14 mm across, on mapped sheet points [u, v]; w0 = height of the sheet face.
const rivet = (p, n, r = 0.007) => lathe([[r, -0.002], [r * 0.93, r * 0.22], [r * 0.6, r * 0.55], [0, r * 0.68]], 8, along(p, n));
const rivets = (list, M, w0, r) => list.flatMap(([u, v]) => { const p = M(u, v, w0), q = M(u, v, w0 + 0.004); return rivet(p, norm(sub(q, p)), r); });
// Rivet places along a loop: inset 18 mm from the edge, about 90 mm apart. keep(u, v) can refuse a place.
function rivetRow(outline, keep = () => true, step = 0.09, d = 0.018, open) { const l = inset(ccw(outline), d, open), out = [], n = l.length; l.forEach((a, i) => { const b = l[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), c = Math.max(1, Math.round(L / step)); for (let k = 0; k < c; k++) { const p = mix(a, b, k / c); if (keep(p[0], p[1]) && !out.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < step * 0.55)) out.push(p); } }); return out; }
const rod = (a, b, r, seg) => { const n = sub(b, a), L = Math.hypot(...n); return lathe([[0, 0], [r, 0], [r, L], [0, L]], seg, along(a, norm(n))); };

const place = p => Math.round(p[0] * 1e5) + ',' + Math.round(p[1] * 1e5) + ',' + Math.round(p[2] * 1e5);
// Removes points that lie inside a flat area or on a straight fold. Cutting leaves many of these, and they spoil the shading.
function tidy(soup) {
  const ids = new Map(), pos = [], id = p => { const k = place(p); if (!ids.has(k)) { ids.set(k, pos.length); pos.push(p); } return ids.get(k); };
  const normal = v => cross(sub(pos[v[1]], pos[v[0]]), sub(pos[v[2]], pos[v[0]])), at = [];
  const F = soup.map(t => ({ v: t.map(id), uv: t.map(p => [p[3], p[4]]) })).filter(f => new Set(f.v).size === 3); F.forEach(f => { f.n = norm(normal(f.v)); f.v.forEach(v => (at[v] ||= new Set()).add(f)); });
  const around = v => { const m = new Map(); for (const f of at[v]) for (const w of f.v) if (w !== v) { if (!m.has(w)) m.set(w, []); m.get(w).push(f); } return m; };
  for (let pass = 0, moved = true; moved && pass < 12; pass++) { moved = false;
    for (let v = 0; v < pos.length; v++) { if (!at[v] || !at[v].size) continue;
      const nb = around(v), sharp = [...nb].filter(([, fs]) => fs.length !== 2 || dot(fs[0].n, fs[1].n) < 0.999985).map(e => e[0]); let to;
      if (!sharp.length) to = [...nb.keys()]; else if (sharp.length === 2 && dot(norm(sub(pos[sharp[0]], pos[v])), norm(sub(pos[sharp[1]], pos[v]))) < -0.999999) to = sharp; else continue;
      const far = w => Math.hypot(...sub(pos[w], pos[v])), hit = to.sort((a, b) => far(a) - far(b)).find(w => { const near = around(w); if ([...nb.keys()].filter(k => near.has(k)).length !== nb.get(w).length) return false; return [...at[v]].every(f => { if (f.v.includes(w)) return true; const c = normal(f.v.map(k => k === v ? w : k)), l = Math.hypot(...c); return l > 1e-9 && dot(c, f.n) > 0.99998 * l; }); });
      if (hit === undefined) continue; moved = true;
      const uv = [...at[v]].filter(f => f.v.includes(hit)).map(f => [f.n, f.uv[f.v.indexOf(hit)]]);
      for (const f of [...at[v]]) { if (f.v.includes(hit)) { f.v.forEach(w => at[w].delete(f)); f.dead = true; continue; } const k = f.v.indexOf(v); f.v[k] = hit; f.uv[k] = uv.reduce((a, b) => dot(b[0], f.n) > dot(a[0], f.n) ? b : a)[1]; at[hit].add(f); }
      at[v].clear(); } }
  return F.filter(f => !f.dead).map(f => f.v.map((v, k) => [pos[v][0], pos[v][1], pos[v][2], ...f.uv[k]]));
}
// Soup -> indexed mesh. Normals are averaged over faces that meet at less than `crease` degrees, weighted by the size of the
// flat area each belongs to: big planes stay flat and the narrow bevels between them shade as a rounded edge.
function mesh(soup, { mirror = false, crease = 50 } = {}) {
  const flip = t => [t[0], t[2], t[1]].map(p => [-p[0], p[1], p[2], p[3], p[4]]);
  const own = soup.filter(([a, b, c]) => Math.hypot(...cross(sub(b, a), sub(c, a))) > 1e-10), all = mirror ? [...own, ...own.map(flip)] : own;
  const ids = new Map(), id = p => { const k = place(p); if (!ids.has(k)) ids.set(k, ids.size); return ids.get(k); };
  const F = all.map(t => { const c = cross(sub(t[1], t[0]), sub(t[2], t[0])); return { t, v: t.map(id), n: norm(c), a: Math.hypot(...c) / 2 }; });
  const up = F.map((_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, edge = new Map(), at = Array.from({ length: ids.size }, () => []);
  F.forEach((f, i) => f.v.forEach((a, k) => { at[a].push(i); const b = f.v[(k + 1) % 3], e = a < b ? a + ':' + b : b + ':' + a; if (!edge.has(e)) edge.set(e, []); for (const j of edge.get(e)) if (dot(F[j].n, f.n) > 0.9996) up[root(i)] = root(j); edge.get(e).push(i); }));
  const size = new Map(); F.forEach((f, i) => size.set(root(i), (size.get(root(i)) || 0) + f.a));
  const cos = Math.cos(rad(crease)), out = { positions: [], normals: [], uvs: [], indices: [] }, seen = new Map();
  const put = (p, n) => { const k = [...p.map(x => x.toFixed(6)), ...n.map(x => x.toFixed(4))].join(); if (!seen.has(k)) { seen.set(k, out.positions.length / 3); out.positions.push(p[0], p[1], p[2]); out.normals.push(...n); out.uvs.push(p[3], p[4]); } return seen.get(k); };
  own.forEach((t, i) => { const f = F[i]; t.forEach((p, k) => {
    const g = new Map(); for (const j of at[f.v[k]]) if (dot(F[j].n, f.n) >= cos) { const r = root(j), s = g.get(r) || [0, 0, 0], q = F[j], m = q.v.indexOf(f.v[k]), e = norm(sub(q.t[(m + 1) % 3], q.t[m])), h = norm(sub(q.t[(m + 2) % 3], q.t[m])), w = Math.acos(Math.max(-1, Math.min(1, dot(e, h)))); g.set(r, s.map((x, c) => x + q.n[c] * w)); }
    let n = [0, 0, 0]; for (const [r, s] of g) { const u = norm(s), w = size.get(r); n = n.map((x, c) => x + u[c] * w); } if (mirror && Math.abs(p[0]) < 1e-6) n[0] = 0; n = norm(n); if (!(dot(n, f.n) > 0.2)) n = f.n;
    out.indices.push(put(p, n)); }); });
  if (mirror) { const c = out.positions.length / 3, m = out.indices.length; for (let i = 0; i < c; i++) { out.positions.push(-out.positions[3 * i], out.positions[3 * i + 1], out.positions[3 * i + 2]); out.normals.push(-out.normals[3 * i], out.normals[3 * i + 1], out.normals[3 * i + 2]); out.uvs.push(out.uvs[2 * i], out.uvs[2 * i + 1]); } for (let i = 0; i < m; i += 3) out.indices.push(out.indices[i] + c, out.indices[i + 2] + c, out.indices[i + 1] + c); }
  return out;
}
// Collects meshes by part name; one material per part.
function kit() {
  const parts = new Map();
  return { add(name, material, soup, opt) { const m = mesh(tidy(soup), opt); if (!parts.has(name)) parts.set(name, { name, parent: 'body', material, positions: [], normals: [], uvs: [], indices: [] }); const p = parts.get(name), o = p.positions.length / 3; for (const k of ['positions', 'normals', 'uvs']) for (const x of m[k]) p[k].push(x); for (const i of m.indices) p.indices.push(i + o); }, parts: () => [...parts.values()] };
}
const lib = { sub, dot, cross, norm, lerp, mix, rad, table, corners, inset, plate, slice, cutAt, mapped, outward, track, lengths, bends, sweep, fold, loft, lathe, rivets, rivet, rivetRow, rod, along, mesh, kit };

// ---------- rear end ----------
const DECK = table([[0.63, 1.046], [1.656, 0.811], [1.745, 0.812], [2.035, 0.776], [2.09, 0.774]]); // top of the stock engine cover and tail

// Downforce aerofoil in the (z, y) plane: nose at (z0, y0), chord c, tail raised by deg. Camber points down.
function foil(x, z0, y0, c, deg, n, thick = 0.115, camber = 0.085) {
  const pt = (t, s) => { const h = 5 * thick * (0.2969 * Math.sqrt(t) - 0.126 * t - 0.3516 * t * t + 0.2843 * t ** 3 - 0.1036 * t ** 4) + t * 0.0012 / c, p = 0.42, m = t < p ? camber / p ** 2 * (2 * p * t - t * t) : camber / (1 - p) ** 2 * (1 - 2 * p + 2 * p * t - t * t), a = rad(deg), Z = t * c, Y = (s * h - m) * c; return [x, y0 + Z * Math.sin(a) + Y * Math.cos(a), z0 + Z * Math.cos(a) - Y * Math.sin(a)]; };
  const T = Array.from({ length: n + 1 }, (_, i) => (1 - Math.cos(Math.PI * i / n)) / 2);
  return [...[...T].reverse().map(t => pt(t, 1)), ...T.slice(1).map(t => pt(t, -1))];
}
const upright = x => (u, v, w) => [x + w, v, u]; // sheet drawn in (z, y), standing at x

// Upper element of a two-tier wing; the lower tier is the stock wing.
function wing(K, near) {
  const st = near ? [0, 0.14, 0.28, 0.42, 0.56, 0.70, 0.84, 0.971] : [0, 0.34, 0.68, 0.971], n = near ? 13 : 5;
  const tip = x => (x / 0.971) ** 2, mainAt = x => foil(x, 1.885 + 0.035 * tip(x), 1.392 + 0.012 * tip(x), 0.335 - 0.035 * tip(x), 7 + 5 * tip(x), n);
  const flapAt = x => foil(x, 2.202, 1.452 + 0.016 * tip(x), 0.125, 30 + 4 * tip(x), n, 0.12, 0.06);
  K.add('REAR_WING', 'carbon', loft(st.map(mainAt), { openStart: true }), { mirror: true, crease: 40 });
  K.add('REAR_WING', 'carbon', loft(st.map(flapAt), { openStart: true }), { mirror: true, crease: 40 });
  // Gurney: a thin strip standing on the flap's tail, square to it.
  const g = x => { const [, y, z] = flapAt(x)[0], a = rad(30 + 4 * tip(x)), e = [Math.cos(a), Math.sin(a)], up = [-e[1], e[0]]; return [[-0.004, -0.006], [0.0005, -0.006], [0.0005, 0.018], [-0.004, 0.018]].map(([p, q]) => [x, y + p * e[1] + q * up[1], z + p * e[0] + q * up[0]]); };
  K.add('REAR_WING', 'carbon', loft(st.map(g), { openStart: true }), { mirror: true });

  // Lower tier: short outer wings that carry the line of the stock blade (which stays on the car) out to our end plates.
  const low = x => foil(x, 1.785 + 0.03 * (x - 0.70), 1.100, 0.285, 12, near ? 9 : 4, 0.11, 0.05), clamp = [[1.765, 1.070], [1.990, 1.085], [2.095, 1.135], [2.100, 1.190], [2.060, 1.195], [1.880, 1.160], [1.765, 1.130]];
  K.add('REAR_WING', 'carbon', loft([0.69, 0.968].map(low)), { mirror: true, crease: 40 });
  K.add('REAR_WING_MOUNTS', 'metal', mapped(plate(near ? corners(clamp, 0.012) : clamp, { t: 0.006, bevel: near ? 0.0015 : 0 }), upright(0.722)), { mirror: true });

  // End plates join both tiers: raked nose, stepped tail, foot turned inwards, pressure slots at the front.
  const ep = [[1.715, 1.515], [1.728, 1.200], [1.775, 1.050], [2.095, 1.050], [2.155, 1.105], [2.135, 1.127], [2.198, 1.170], [2.178, 1.192], [2.241, 1.235], [2.221, 1.257], [2.300, 1.312], [2.395, 1.405], [2.425, 1.620], [2.385, 1.645], [1.765, 1.570]];
  const slot = (z, y) => [[z, y], [z + 0.115, y + 0.012], [z + 0.135, y + 0.026], [z + 0.02, y + 0.014]];
  const holes = [slot(1.80, 1.51), slot(1.815, 1.478), slot(1.83, 1.446)];
  K.add('REAR_WING', 'carbon', mapped(plate(near ? corners(ep, [0.014, 0.03, 0.03, 0.012, 0.006, 0.004, 0.006, 0.004, 0.006, 0.004, 0.03, 0.016, 0.014, 0.014, 0.014]) : ep, { holes: near ? holes : [], t: 0.009, bevel: near ? 0.003 : 0, back: near ? 0.003 : 0 }), upright(0.966)), { mirror: true });
  const foot = [[0.912, 1.825], [0.968, 1.780], [0.968, 2.090], [0.912, 2.070]];
  K.add('REAR_WING', 'carbon', mapped(plate(foot, { t: 0.007, bevel: near ? 0.002 : 0 }), (u, v, w) => [u, 1.049 + w, v]), { mirror: true });
  if (near) K.add('REAR_FASTENERS', 'metal', rivets([[1.95, 1.402], [2.05, 1.415], [2.15, 1.437], [2.235, 1.478], [2.285, 1.512], [1.835, 1.104], [1.925, 1.114], [2.015, 1.138]], upright(0.966), 0.009, 0.0085), { mirror: true, crease: 75 });

  // Swan necks: 10 mm plates that rise ahead of the stock blade (z 1.77), pass over our nose and land on the top skin.
  const X = 0.34, neck = [[1.405, 0.825], [1.405, 0.89], [1.485, 0.985], [1.535, 1.18], [1.585, 1.37], [1.665, 1.525], [1.80, 1.603], [1.95, 1.598], [2.045, 1.535], [2.066, 1.455], [2.125, 1.434], [2.125, 1.414], [1.915, 1.385], [1.915, 1.405], [1.985, 1.44], [1.975, 1.49], [1.91, 1.522], [1.82, 1.518], [1.752, 1.44], [1.703, 1.30], [1.668, 1.13], [1.668, 0.96], [1.72, 0.875], [1.72, 0.765]];
  const rN = [0, 0, 0.05, 0.09, 0.09, 0.07, 0.07, 0.05, 0.035, 0.02, 0.006, 0, 0, 0.006, 0.02, 0.025, 0.035, 0.035, 0.06, 0.07, 0.08, 0.05, 0, 0];
  const cut = [[[1.50, 0.90], [1.625, 0.885], [1.625, 0.955], [1.53, 0.985]], [[1.545, 1.03], [1.63, 1.005], [1.632, 1.12], [1.578, 1.145]], [[1.587, 1.19], [1.64, 1.17], [1.665, 1.30], [1.624, 1.325]], [[1.633, 1.365], [1.675, 1.345], [1.71, 1.43], [1.69, 1.475]], [[1.728, 1.515], [1.750, 1.485], [1.815, 1.543], [1.925, 1.543], [1.945, 1.562], [1.80, 1.574]]];
  K.add('REAR_WING_MOUNTS', 'metal', mapped(plate(near ? corners(neck, rN, 3) : neck, { holes: near ? cut.map(h => corners(h, 0.014, 2)) : [], t: 0.010, bevel: near ? 0.0025 : 0, back: near ? 0.0025 : 0 }), upright(X - 0.005)), { mirror: true });
  // Feet: a riveted pad that follows the deck, on a plinth sunk 45 mm into it.
  const pad = [[X - 0.062, 1.43], [X - 0.045, 1.405], [X + 0.045, 1.405], [X + 0.062, 1.43], [X + 0.062, 1.70], [X + 0.045, 1.725], [X - 0.045, 1.725], [X - 0.062, 1.70]], onDeck = (u, v, w) => [u, DECK(v) + w - 0.045, v];
  const sheet = plate(pad, { t: 0.054, bevel: near ? 0.004 : 0 }); K.add('REAR_WING_MOUNTS', 'metal', mapped(slice(sheet, p => p[1] - 1.656), onDeck), { mirror: true });
  if (near) K.add('REAR_FASTENERS', 'metal', rivets([-1, 1].flatMap(s => [1.44, 1.52, 1.61, 1.69].map(z => [X + s * 0.04, z])), onDeck, 0.054, 0.009), { mirror: true, crease: 75 });
}

function ducktail(K, near) {
  // Closed wedge: riveted flange on the deck, kicked lip, fascia that ends above the tail lights.
  const path = [[0, 2.052], [0.10, 2.052], [0.30, 2.050], [0.60, 2.044], [0.795, 2.030], [0.925, 1.930], [0.945, 1.700]], s = lengths(path), P = track(path, s, 1), kick = table([[0, 1], [s[3], 1], [s[4], 0.85], [s[5], 0.42], [s[6], 0.10]]), dip = table([[s[5], 0], [s[6], 0.022]]);
  const sec = [[-0.145, 0.762], [-0.145, 0.800], [-0.138, 0.806], [-0.030, 0.801], [-0.018, 0.804], [0.112, 0.866], [0.120, 0.867], [0.127, 0.861], [0.127, 0.853], [0.052, 0.792], [0.046, 0.780], [0.038, 0.722], [0.030, 0.714], [-0.02, 0.714], [-0.02, 0.762]];
  const at = near ? [0, 0.10, 0.30, 0.45, 0.60, 0.70, s[4] - 0.012, s[4] + 0.012, 0.88, s[5] - 0.012, s[5] + 0.012, 1.04, 1.12, s[6] - 0.004] : [0, 0.60, s[4], s[5], s[6]];
  const ring = (u, k = 0) => sec.map(([d, y]) => { const Y = y > 0.806 ? 0.806 + (y - 0.806) * kick(u) : y < 0.79 && d > 0 ? 0.785 + (y - 0.785) * Math.max(0.8, kick(u)) : y, D = d > 0.055 ? 0.052 + (d - 0.052) * kick(u) : d, [x, z] = P(u, lerp(D, 0, k)); return [x, lerp(Y - (Y > 0.78 ? dip(u) : 0), 0.765, k), z]; });
  const loops = at.map(u => ring(u)); if (near) loops.push(ring(s[6], 0.06));
  K.add('REAR_DUCKTAIL', 'paint', loft(loops, { openStart: true }), { mirror: true, crease: 50 });
  if (near) { const pts = []; for (let x = 0.045; x < 0.68; x += 0.09) pts.push([x, 0]); K.add('REAR_FASTENERS', 'metal', rivets(pts, (u, v, w) => { const [x, z] = P(u, -0.122); return [x, 0.8052 + w, z]; }, 0), { mirror: true, crease: 75 }); }
}

// Bumper frame: a crowned tail face that folds round the corners and ends inside the rear fender's tail.
const FACE = [[0, 2.140], [0.10, 2.140], [0.30, 2.137], [0.56, 2.128], [0.790, 2.118], [0.940, 2.010], [0.952, 1.840]];
const LEAN = [[0.10, -0.034, 0.10], [0.335, -0.014, 0.335], [0.409, -0.002, 0.409], [0.421, 0, 0.421], [0.505, -0.005, 0.505], [0.737, -0.020, 0.737], [0.749, -0.026, 0.747], [0.87, -0.145, 0.772]];
const seam = (a, b) => Math.abs(a[0]) < 1e-9 && Math.abs(b[0]) < 1e-9;
function bumper(K, near) {
  const sw = sweep(near ? bends(FACE, 0.009) : FACE, near ? LEAN : LEAN.filter((_, i) => ![2, 6].includes(i))), end = sw.s.at(-1); // folds at s = 0.79 and 0.97, front edge at s = 1.14
  const out = [[0, 0.395], [0.165, 0.395], [0.215, 0.335], [0.765, 0.335], [0.850, 0.165], [0.970, 0.140], [end, 0.140], [end, 0.865], [0.93, 0.865], [0.885, 0.79], [0.856, 0.70], [0.846, 0.535], [0.816, 0.505], [0, 0.505]];
  const R = [0, 0.012, 0.012, 0.02, 0.025, 0.02, 0, 0, 0.015, 0.02, 0.02, 0.02, 0.02, 0];
  const beam = (a, b) => [[a, 0.434], [b - 0.016, 0.434], [b, 0.484], [a + 0.016, 0.484]], outlet = [[0.880, 0.245], [0.952, 0.225], [0.952, 0.622], [0.892, 0.642], [0.880, 0.575]];
  const vents = [beam(0.07, 0.29), beam(0.33, 0.55), beam(0.59, 0.79), outlet];
  K.add('REAR_BUMPER', 'paint', fold(plate(near ? corners(out, R) : out, { holes: near ? vents.map(h => corners(h, 0.008)) : vents, t: 0.009, bevel: near ? 0.003 : 0, open: seam }), sw), { mirror: true });
  if (near) K.add('REAR_FASTENERS', 'metal', rivets(rivetRow(out, (u, v) => u > 0.02 && u < 0.985 && v < 0.735 && !(v > 0.42 && u < 0.80) && !(u > 0.13 && u < 0.23), 0.09, 0.018, seam), sw.M, 0.009), { mirror: true, crease: 75 });
  // Dark backing behind the openings, and louvre blades across the corner outlet.
  const behind = (poly, d) => K.add('REAR_GRILLE', 'plastic', fold(plate(poly, { t: 0.003, bevel: 0, open: seam }), sw, (u, v, w) => sw.M(u, v, w - d)), { mirror: true });
  behind([[0, 0.415], [0.83, 0.415], [0.83, 0.492], [0, 0.492]], 0.040); behind([[0.868, 0.21], [0.963, 0.19], [0.963, 0.655], [0.872, 0.655]], 0.017);
  if (near) for (let i = 0; i < 7; i++) { const y = 0.258 + i * 0.053; K.add('REAR_BLADES', 'carbon', mapped(plate([[0.874, 0], [0.958, 0], [0.958, 0.034], [0.874, 0.034]], { t: 0.005, bevel: 0.0015 }), (u, v, w) => sw.M(u, y + w - v * 0.65, v - 0.020)), { mirror: true }); }
  // Shelf and cheeks that close the pocket between the frame and the stock tail, round the lights.
  K.add('REAR_GRILLE', 'plastic', mapped(plate([[0, 2.02], [0.845, 2.02], [0.845, 2.098], [0.56, 2.118], [0, 2.130]], { t: 0.004, bevel: 0, open: seam }), (u, v, w) => [u, 0.492 + w, v]), { mirror: true });
  K.add('REAR_GRILLE', 'plastic', mapped(plate([[2.00, 0.494], [2.080, 0.494], [2.058, 0.735], [2.00, 0.735]], { t: 0.004, bevel: 0 }), (u, v, w) => [0.832 + 0.010 * (v - 0.494) / 0.24 + w, v, u]), { mirror: true });
  // Lower valance between bumper and diffuser: dark panel with three slats a side.
  K.add('REAR_GRILLE', 'plastic', mapped(plate([[0.20, 0.085], [0.80, 0.085], [0.80, 0.36], [0.20, 0.36]], { t: 0.004, bevel: 0 }), (u, v, w) => [u, v, 2.062 + w]), { mirror: true });
  for (const y of near ? [0.205, 0.25, 0.295] : [0.25]) K.add('REAR_BLADES', 'carbon', mapped(plate([[0.237, 0], [0.80, 0], [0.80, 0.055], [0.237, 0.055]], { t: 0.005, bevel: near ? 0.0015 : 0 }), (u, v, w) => [u, y + w - v * 0.42, 2.060 + v]), { mirror: true });
}

function exhaust(K, near) {
  const shield = [[0, 0.115], [0.234, 0.115], [0.250, 0.335], [0.200, 0.425], [0, 0.425]], flat = (u, v, w) => [u, v, 2.094 + w];
  K.add('REAR_EXHAUST', 'metal', mapped(plate(shield, { t: 0.005, bevel: near ? 0.0015 : 0, open: seam }), flat), { mirror: true });
  if (near) K.add('REAR_FASTENERS', 'metal', rivets([[0.222, 0.15], [0.226, 0.235], [0.231, 0.32], [0.075, 0.355], [0.155, 0.355], [0.075, 0.165], [0.155, 0.165]], flat, 0.005), { mirror: true, crease: 75 });
  // Three slash-cut tips with a rolled lip and a clamp ring, over the stock outlets.
  const R = 0.052, y = 0.265, seg = near ? 24 : 8;
  const tip = (x, z1, half) => { const cut = (a, b, h) => [x + a, y + b, h > 2.17 ? h + b * 0.55 : h];
    const skin = near ? [[R - 0.006, 2.06], [R - 0.006, 2.108], [R + 0.004, 2.110], [R + 0.004, 2.126], [R - 0.003, 2.130], [R, z1 - 0.012], [R + 0.0035, z1 - 0.006], [R + 0.003, z1], [R - 0.001, z1 + 0.002], [R - 0.005, z1 - 0.004], [R - 0.006, 2.17], [R - 0.006, 2.130]] : [[R, 2.08], [R + 0.002, z1], [R - 0.005, z1], [R - 0.006, 2.130]];
    const wall = lathe(skin, seg, cut, half), core = lathe([[R - 0.005, 2.140], [R - 0.012, 2.134], [0, 2.128]], seg, cut, half);
    return [wall, core]; };
  const [w0, c0] = tip(0, 2.300, true), [w1, c1] = tip(0.120, 2.265);
  for (const w of [w0, w1]) K.add('REAR_EXHAUST', 'metal', w, { mirror: true, crease: 62 });
  for (const c of [c0, c1]) K.add('REAR_EXHAUST_GLOW', 'glow', c, { mirror: true, crease: 60 });
}

function diffuser(K, near) {
  const Z0 = 1.80, side = z => z < 1.94 ? 0.063 : 0.063 + 0.265 * ((z - 1.94) / 0.45) ** 1.4, mid = z => z < 1.94 ? 0.063 : 0.063 + 0.105 * ((z - 1.94) / 0.38) ** 1.3;
  const ramp = (x0, x1, z1, f, open) => { const n = near ? 12 : 4, zs = [Z0, ...Array.from({ length: n + 1 }, (_, i) => lerp(1.94, z1, i / n))], P = track(zs.map(z => [z, f(z)]), zs, 1); const s = cutAt(plate([[x0, Z0], [x1, Z0], [x1, z1], [x0, z1]], { t: 0.008, bevel: near ? 0.002 : 0, back: near ? 0.002 : 0, open }), 1, zs.slice(1, -1)); return mapped(s, (u, v, w) => { const [z, y] = P(v, w); return [u, y, z]; }); };
  K.add('REAR_DIFFUSER', 'carbon', ramp(0, 0.236, 2.32, mid, seam), { mirror: true, crease: 40 });
  K.add('REAR_DIFFUSER', 'carbon', ramp(0.236, 0.80, 2.39, side), { mirror: true, crease: 40 });
  const yT = side(2.39); K.add('REAR_DIFFUSER', 'carbon', mapped(plate([[0.24, 0], [0.80, 0], [0.80, 0.026], [0.24, 0.026]], { t: 0.004, bevel: near ? 0.001 : 0 }), (u, v, w) => [u, yT + v, 2.388 + w - v * 0.3]), { mirror: true });
  // Tall fins. They pass through the ramp and end in a hooked tail behind it.
  const fin = (top, tail) => [[1.90, 0.054], [2.20, 0.054], [2.40, 0.150], [tail, top], [tail - 0.045, top + 0.012], [2.20, side(2.20) + 0.012], [2.10, side(2.10) + 0.010], [1.98, 0.080]];
  for (const [x, top, tail] of [[0.236, 0.375, 2.445], [0.425, 0.385, 2.455], [0.612, 0.395, 2.465]]) K.add('REAR_DIFFUSER', 'carbon', mapped(plate(near ? corners(fin(top, tail), [0.03, 0.05, 0.04, 0.006, 0.006, 0.03, 0, 0]) : fin(top, tail), { t: 0.007, bevel: near ? 0.002 : 0, back: near ? 0.002 : 0 }), upright(x - 0.0035)), { mirror: true });
  const endp = [[1.86, 0.054], [2.20, 0.054], [2.44, 0.170], [2.50, 0.415], [2.455, 0.432], [2.33, 0.345], [2.13, 0.315], [2.02, 0.20], [1.88, 0.12]];
  K.add('REAR_DIFFUSER', 'carbon', mapped(plate(near ? corners(endp, [0.02, 0.05, 0.05, 0.008, 0.008, 0.03, 0.03, 0.02, 0.02]) : endp, { t: 0.009, bevel: near ? 0.003 : 0, back: near ? 0.003 : 0 }), upright(0.797)), { mirror: true });
  if (near) K.add('REAR_FASTENERS', 'metal', rivets([[2.06, 0.135], [2.15, 0.19], [2.24, 0.245], [2.33, 0.305]], upright(0.797), 0.009), { mirror: true, crease: 75 });
  const floor = [[0.80, 1.86], [0.962, 1.86], [0.944, 2.004], [0.80, 2.130]]; K.add('REAR_DIFFUSER', 'carbon', mapped(plate(floor, { t: 0.008, bevel: near ? 0.002 : 0 }), (u, v, w) => [u, 0.150 + w, v]), { mirror: true });
  // Stays from the bumper beam to the diffuser roof.
  const seg = near ? 8 : 4; for (const x of [0.33, 0.70]) { const a = [x, 0.375, 2.10], b = [x, side(2.33) + 0.016, 2.325]; K.add('REAR_WING_MOUNTS', 'metal', rod(a, b, 0.005, seg), { mirror: true, crease: 60 }); if (near) for (const t of [0.12, 0.90]) K.add('REAR_WING_MOUNTS', 'metal', rod(mix(a, b, t), mix(a, b, t + 0.10), 0.009, 6), { mirror: true, crease: 30 }); }
}

function build({ detail = 'near' } = {}) { const near = detail !== 'far', K = kit(); wing(K, near); ducktail(K, near); bumper(K, near); exhaust(K, near); diffuser(K, near); return K.parts(); }
// Mouths of the three tips, for the "Exhaust Position" entries of the car's .crd (stock: x 0 and +-0.09, y 0.26, z 2.04).
const EXHAUSTS = [[0.120, 0.265, 2.265], [-0.120, 0.265, 2.265], [0, 0.265, 2.300]];
module.exports = { build, lib, EXHAUSTS };
