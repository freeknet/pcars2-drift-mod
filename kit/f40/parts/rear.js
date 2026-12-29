// F40 kit, rear end: ducktail, vented bumper frame, diffuser, exhaust. Original shapes only.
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
// Polyline with a parameter k per point and mitred parallel offsets: f(k, off) -> [a, b]. first = fixed normal at the start, own = fixed normals by point.
function track(pts, ks, side = 1, first, own = []) {
  const n = pts.slice(1).map((q, i) => { const p = pts[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [side * -(q[1] - p[1]) / l, side * (q[0] - p[0]) / l]; });
  const m = pts.map((_, i) => { if (first && !i) return first; if (own[i]) return own[i]; const a = n[Math.max(0, i - 1)], b = n[Math.min(n.length - 1, i)], d = 1 + a[0] * b[0] + a[1] * b[1]; return [(a[0] + b[0]) / d, (a[1] + b[1]) / d]; });
  return (k, off = 0) => { let i = 0; while (i < pts.length - 2 && k > ks[i + 1]) i++; const t = (k - ks[i]) / (ks[i + 1] - ks[i]); return [0, 1].map(c => lerp(pts[i][c] + off * m[i][c], pts[i + 1][c] + off * m[i + 1][c], t)); };
}
const lengths = pts => pts.reduce((s, p, i) => { s.push(i ? s[i - 1] + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0); return s; }, []);
// Round the sharp bends of an open polyline, cutting back c on both sides: a bevel (n = 1) or an arc of n pieces.
const bends = (pts, c, min = 14, n = 1) => pts.flatMap((p, i) => { const a = pts[i - 1], b = pts[i + 1]; if (!a || !b) return [p]; let g = Math.abs(Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0])); g = Math.min(g, 2 * Math.PI - g); if (g < rad(min)) return [p]; const s = mix(p, a, c / Math.hypot(a[0] - p[0], a[1] - p[1])), e = mix(p, b, c / Math.hypot(b[0] - p[0], b[1] - p[1])); return Array.from({ length: n + 1 }, (_, k) => mix(mix(s, p, k / n), mix(p, e, k / n), k / n)); });
// Sheet swept along a plan-view path [x, z] with an upright profile [v, d, y] (d = outwards). Gives the map and its fold lines.
function sweep(path, profile) { const s = lengths(path), P = track(path, s, 1, undefined, path.own), Q = track(profile.map(r => [r[1], r[2]]), profile.map(r => r[0]), -1); return { s, v: profile.map(r => r[0]), M: (u, v, w) => { const [d, y] = Q(v, w), [x, z] = P(u, d); return [x, y, z]; } }; }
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
// `even` weights by angle only, for skins that are curved everywhere.
function mesh(soup, { mirror = false, crease = 50, even = false } = {}) {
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
    let n = [0, 0, 0]; for (const [r, s] of g) { const u = norm(s), w = size.get(r); n = n.map((x, c) => x + (even ? s[c] : u[c] * w)); } if (mirror && Math.abs(p[0]) < 1e-6) n[0] = 0; n = norm(n); if (!(dot(n, f.n) > 0.2)) n = f.n;
    out.indices.push(put(p, n)); }); });
  if (mirror) { const c = out.positions.length / 3, m = out.indices.length; for (let i = 0; i < c; i++) { out.positions.push(-out.positions[3 * i], out.positions[3 * i + 1], out.positions[3 * i + 2]); out.normals.push(-out.normals[3 * i], out.normals[3 * i + 1], out.normals[3 * i + 2]); out.uvs.push(out.uvs[2 * i], out.uvs[2 * i + 1]); } for (let i = 0; i < m; i += 3) out.indices.push(out.indices[i] + c, out.indices[i + 2] + c, out.indices[i + 1] + c); }
  return out;
}
// Collects meshes by part name; one material per part. opt: mirror, crease and even as in mesh(); raw = nothing to tidy up;
// tex = where the piece lies on the stock parts sheet, a name from SPOT or f(point) -> [u, v]. A part with one tex piece needs it on all.
function kit() {
  const parts = new Map(), at = { positions: 3, normals: 3, uvs: 2 };
  const put = (name, material, m, tex) => { if (!parts.has(name)) parts.set(name, { name, parent: 'body', material, positions: [], normals: [], uvs: [], indices: [] }); const p = parts.get(name), o = p.positions.length / 3; for (const k in at) for (const x of m[k]) p[k].push(x); for (const i of m.indices) p.indices.push(i + o); if (tex) p.sheet = true; };
  return { add(name, material, soup, opt = {}) { const m = mesh(opt.even || opt.raw ? soup : tidy(soup), opt); if (opt.tex) m.uvs = onSheet(m.positions, opt.tex); put(name, material, m, opt.tex); },
    put(name, material, m, { mirror = false } = {}) { put(name, material, m, true); if (mirror) put(name, material, { positions: m.positions.map((v, i) => i % 3 ? v : -v), normals: m.normals.map((v, i) => i % 3 ? v : -v), uvs: m.uvs, indices: m.indices.map((_, i) => m.indices[i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i]) }, true); }, // finished pieces, from screws()
    parts: () => [...parts.values()].map(({ sheet, ...p }) => sheet ? { ...p, streams: { uv0: p.uvs } } : p) };
}

// ---------- hardware ----------
// Places on the stock parts sheet (ferrari_f40lm_misc, the material called metal): plain spots, and small pictures with their radius.
const SPOT = { steel: [0.6523, 0.1895], grey: [0.5762, 0.3418], bright: [0.9746, 0.0156], dark: [0.4600, 0.5986], red: [0.939, 0.049], socket: [0.6619, 0.9550, 0.0105], blackSocket: [0.5852, 0.8966, 0.0105] };
const onSheet = (pos, tex) => { const f = typeof tex === 'function' ? tex : () => SPOT[tex], out = []; for (let i = 0; i < pos.length; i += 3) { const [u, v] = f([pos[i], pos[i + 1], pos[i + 2]]); out.push(u, v); } return out; };
// Screws at { p, n }. 'flush': countersunk in a cup washer, 17 mm across and 2 mm high. 'cap': socket head bolt on a flat washer, 10 mm high.
// Rows are [radius, height, normal outwards, normal up, spot]; a repeated row makes a sharp edge. The head's hexagon is a picture on the sheet.
const SCREWS = {
  flush: [[0.0085, -0.0004, 0.80, 0.60], [0.0070, 0.0021, 0.10, 0.99], [0.0053, 0.0010, -0.60, 0.80], null, [0.0053, 0.0010, 0, 1, 1]],
  cap: [[0.0105, -0.0006, 1, 0], [0.0105, 0.0016, 1, 0], null, [0.0105, 0.0016, 0, 1], [0.0066, 0.0016, 0, 1], null, [0.0066, 0.0016, 1, 0], [0.0066, 0.0080, 0.9, 0.44], [0.0056, 0.0092, 0.3, 0.95], null, [0.0056, 0.0092, 0, 1, 1]],
};
function screws(list, { kind = 'flush', size = 1, ring = 'steel', head = 'socket', seg = 10 } = {}) {
  const out = { positions: [], normals: [], uvs: [], indices: [] }, [hu, hv, hr] = SPOT[head];
  list.forEach(({ p, n }, id) => { const [a, b] = frame(n); let old = -1;
    for (const row of SCREWS[kind]) { if (!row) { old = -1; continue; } const [r, h, no, nu, top] = row, from = out.positions.length / 3;
      for (let k = 0; k < seg; k++) { const g = 2 * Math.PI * k / seg, c = Math.cos(g), s = Math.sin(g), d = [0, 1, 2].map(i => a[i] * c + b[i] * s), w = g + id * 1.9; for (let i = 0; i < 3; i++) out.positions.push(p[i] + size * (d[i] * r + n[i] * h)); out.normals.push(...norm([0, 1, 2].map(i => d[i] * no + n[i] * nu))); out.uvs.push(...(top ? [hu + hr * Math.cos(w), hv + hr * Math.sin(w)] : SPOT[ring])); }
      const face = (i, j, k) => { const P = [i, j, k].map(q => out.positions.slice(3 * q, 3 * q + 3)), N = out.normals.slice(3 * i, 3 * i + 3); out.indices.push(...(dot(cross(sub(P[1], P[0]), sub(P[2], P[0])), N) > 0 ? [i, j, k] : [i, k, j])); };
      if (old >= 0) for (let k = 0; k < seg; k++) { const j = (k + 1) % seg; face(old + k, old + j, from + j); face(old + k, from + j, from + k); }
      if (top) for (let k = 1; k + 1 < seg; k++) face(from, from + k, from + k + 1); old = from; } });
  return out;
}
const spots = (list, M, w0) => list.map(([u, v]) => { const p = M(u, v, w0), q = M(u, v, w0 + 0.004); return { p, n: norm(sub(q, p)) }; }); // screw places on a mapped sheet
// Woven wire behind an opening: flat ribbons with a ridge, two ways, cut off at the outline [u, v]. M is the map of the sheet, w the depth.
function wire(outline, M, w, { pitch = 0.012, width = 0.0024, lean = 38 } = {}) {
  const out = [], P = ccw(outline), n = P.length;
  for (const way of [lean, -lean]) { const d = [Math.cos(rad(way)), Math.sin(rad(way))], m = [-d[1], d[0]], of = P.map(q => q[0] * m[0] + q[1] * m[1]), end = Math.max(...of), up = way < 0 ? 0.0012 : 0;
    for (let c = Math.ceil(Math.min(...of) / pitch) * pitch; c < end; c += pitch) {
      const cuts = P.flatMap((a, i) => { const j = (i + 1) % n, s = of[i] - c, t = of[j] - c; return s * t < 0 ? [mix(a, P[j], s / (s - t))] : []; }).sort((a, b) => a[0] - b[0]);
      for (let k = 0; k + 1 < cuts.length; k += 2) { const at = (q, side, h) => [...M(q[0] + m[0] * side * width / 2, q[1] + m[1] * side * width / 2, w + up + h), 0, 0], [a, b] = [cuts[k], cuts[k + 1]], L = [at(a, -1, 0), at(a, 0, 0.0011), at(a, 1, 0)], R = [at(b, -1, 0), at(b, 0, 0.0011), at(b, 1, 0)], q = [0, 1, 2].map(i => M(a[0], a[1], w + 0.01)[i] - M(a[0], a[1], w)[i]);
        for (const i of [0, 1]) { const f = dot(cross(sub(R[i], L[i]), sub(R[i + 1], L[i])), q) > 0; if (f) quad(out, L[i], R[i], R[i + 1], L[i + 1]); else quad(out, L[i], L[i + 1], R[i + 1], R[i]); } } } }
  return out;
}
// Baked shade, as the stock panels have it in their vertex colour: how much of the open air a point sees. Everything is drawn into a grid of
// 1 cm boxes, then short rays run out from each point. Open places stay white, like the parts without a shade; only hollows get darker.
const LOWEST = { paint: 0.45, carbon: 0.22, plastic: 0.15, metal: 0.50 }, RAYS = Array.from({ length: 48 }, (_, i) => { const y = 1 - (2 * i + 1) / 48, r = Math.sqrt(1 - y * y), g = i * 2.39996; return [r * Math.cos(g), y, r * Math.sin(g)]; }), WALK = [0.012, 0.021, 0.032, 0.046, 0.064, 0.088, 0.12, 0.16, 0.21];
function bake(parts) {
  const S = 0.010, pad = 0.03, lo = [9, 9, 9], hi = [-9, -9, -9]; for (const p of parts) for (let i = 0; i < p.positions.length; i++) { const v = p.positions[i], k = i % 3; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  const o = lo.map(v => v - pad), n = hi.map((v, k) => Math.ceil((v + pad - o[k]) / S) + 1), box = new Uint8Array(n[0] * n[1] * n[2]), at = (x, y, z) => { const a = Math.floor((x - o[0]) / S), b = Math.floor((y - o[1]) / S), c = Math.floor((z - o[2]) / S); return a < 0 || b < 0 || c < 0 || a >= n[0] || b >= n[1] || c >= n[2] ? -1 : (a * n[1] + b) * n[2] + c; };
  for (const { positions: P, indices: I } of parts) for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [3 * I[t], 3 * I[t + 1], 3 * I[t + 2]], e = [0, 1, 2].map(k => P[b + k] - P[a + k]), f = [0, 1, 2].map(k => P[c + k] - P[a + k]), m = Math.max(1, Math.ceil(Math.max(Math.hypot(...e), Math.hypot(...f), Math.hypot(e[0] - f[0], e[1] - f[1], e[2] - f[2])) / 0.009)); for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) box[at(P[a] + (e[0] * i + f[0] * j) / m, P[a + 1] + (e[1] * i + f[1] * j) / m, P[a + 2] + (e[2] * i + f[2] * j) / m)] = 1; }
  return parts.map(p => { const least = LOWEST[p.material]; if (least === undefined) return p; const m = p.positions.length / 3, colour = new Uint8Array(4 * m);
    for (let i = 0; i < m; i++) { const [x, y, z] = [0, 1, 2].map(k => p.positions[3 * i + k]), [a, b, c] = [0, 1, 2].map(k => p.normals[3 * i + k]); let all = 0, open = 0;
      for (const r of RAYS) { const d = a * r[0] + b * r[1] + c * r[2]; if (d < 0.2) continue; all += d; let far = 1; for (const s of WALK) { const h = y + b * 0.012 + r[1] * s; if (h < 0) { far = 0.6; break; } const g = at(x + a * 0.012 + r[0] * s, h, z + c * 0.012 + r[2] * s); if (g >= 0 && box[g]) { far = s / 0.42; break; } } open += d * far; }
      const v = Math.round(255 * (least + (1 - least) * Math.min(1, Math.max(0, open / all - 0.08) / 0.67))); colour.set([v, v, v, 255], 4 * i); }
    return { ...p, streams: { ...p.streams, colour } }; });
}
const lib = { sub, dot, cross, norm, lerp, mix, rad, table, ccw, corners, inset, plate, slice, cutAt, mapped, outward, track, lengths, bends, sweep, fold, loft, lathe, rivets, rivet, rivetRow, rod, along, frame, mesh, kit, SPOT, screws, spots, wire, bake, seam: (a, b) => Math.abs(a[0]) < 1e-9 && Math.abs(b[0]) < 1e-9 };

// ---------- rear end ----------
// The rear fender ends in the plane z = SEAM.z. The bumper and the ducktail start right there with the same cross-section, direction and
// normals, taken from flares.js, so fender and tail are one surface without a line.
const flares = require('./flares.js'), { SEAM } = flares;
const upright = x => (u, v, w) => [x + w, v, u]; // sheet drawn in (z, y), standing at x
const seam = (a, b) => Math.abs(a[0]) < 1e-9 && Math.abs(b[0]) < 1e-9;
const TOP = 0.744; // bumper and ducktail meet here without a gap; the bumper's bevelled edge is the only line
// Tail face seen from above, [x, z]: nearly flat, then one round corner (cubic) that meets the fender in the direction it comes in.
const FACE = [[0, 2.140], [0.10, 2.140], [0.30, 2.137], [0.56, 2.128], [0.72, 2.1145]];
const facePath = near => {
  const n = near ? 12 : 5, a = FACE.at(-1), d = [SEAM.half, SEAM.z], k = (flares.SHAPES.rear.width - SEAM.half) * SEAM.taper / (SEAM.z - 1.2255), b = [a[0] + 0.136, a[1] - 0.0115], c = [d[0] - 0.112 * k / Math.hypot(k, 1), d[1] + 0.112 / Math.hypot(k, 1)];
  const curve = Array.from({ length: n }, (_, i) => { const t = (i + 1) / n, q = 1 - t; return { p: [0, 1].map(j => q ** 3 * a[j] + 3 * q * q * t * b[j] + 3 * q * t * t * c[j] + t ** 3 * d[j]), v: [0, 1].map(j => q * q * (b[j] - a[j]) + 2 * q * t * (c[j] - b[j]) + t * t * (d[j] - c[j])) }; });
  // In the fender every thickness is measured straight sideways. Round the corner that turns slowly into the usual square to the surface.
  const own = [...FACE.map(() => null), ...curve.map(({ v }, i) => { const t = (i + 1) / n, l = Math.hypot(...v), T = [v[0] / l, v[1] / l], N = [-T[1], T[0]], m = t * t * (3 - 2 * t), end = Math.hypot(k, 1); return N.map((x, j) => x * lerp(1, 1 / end, m) + T[j] * k / end * m); })];
  return Object.assign([...FACE, ...curve.map(c => c.p)], { own });
};

// Closed wedge: flange on the deck, long ramp, lip, fascia that ends above the tail lights. Towards the corner the lip turns into the
// fender's shoulder: every measure below runs from its value in the middle to the fender's at the end.
function ducktail(K, stance, near) {
  const T = flares.tail(stance), path = facePath(near), s = lengths(path), P = track(path, s, 1, undefined, path.own), end = s.at(-1), run = (...rows) => table(rows);
  const lip = run([0, 0.050], [0.60, 0.046], [0.78, 0.026], [0.88, -0.004], [end - 0.06, -T.lean(T.corner)], [end, -T.lean(T.corner)]), high = run([0, 0.890], [0.35, 0.886], [0.60, 0.875], [0.72, 0.866], [0.80, 0.8595], [end - 0.06, T.corner], [end, T.corner]);
  const ease = (a, b) => u => { const t = Math.min(1, Math.max(0, (u - a) / (b - a))); return t * t * (3 - 2 * t); }, soft = ease(0.62, end - 0.05); // 0 = lip, 1 = fender shoulder
  const inner = [[0, 0, 0.7905, 1.868], [0.30, 0.300, 0.7905, 1.868], [0.66, 0.655, 0.790, 1.874], [0.80, 0.755, 0.785, 1.905], [0.90, 0.822, 0.777, 1.945], [end, T.foot[0], T.E[1] - 0.0035, T.z]], at = k => run(...inner.map(r => [r[0], r[k]])), [ix, iy, iz] = [1, 2, 3].map(at); // flange edge on the deck
  const cols = flares.COLUMNS(near), ring = u => {
    const k = soft(u), on = (d, y) => { const [x, z] = P(u, d); return [x, y, z]; }, S = on(lip(u), high(u)), E = [ix(u), iy(u) + 0.0035, iz(u)];
    const under = on(lerp(-0.016, -T.lean(0.775), k), lerp(0.820, 0.775, k)), low = on(-T.lean(TOP), TOP), away = norm([S[0] - E[0], 0, S[2] - E[2]]);
    const G = [0, 1, 2].map(i => lerp([E[0] + away[0] * 0.034, E[1] + 0.004, E[2] + away[2] * 0.034][i], T.G[i], k)), round = lerp(0.009, T.round, k), F = u === end ? T.F : mix(S, under, Math.min(0.95, round / Math.hypot(...sub(under, S))));
    const skin = flares.skin({ F, S, G, E }, round, lerp(0.10, 0.03, k)), back = on(lerp(-0.070, -0.045, k), TOP);
    return [low, under, F, ...cols.flatMap(([piece, ws]) => ws.map(skin[piece])), [E[0], E[1] - 0.034, E[2]], back];
  };
  const extra = near ? [0.20, 0.45, 0.66, 0.72, 0.76, 0.84, 0.87] : [0.70, 0.88], us = [...s, ...extra].sort((a, b) => a - b).filter((v, i, l) => !i || v - l[i - 1] > 0.006);
  K.add('REAR_DUCKTAIL', 'paint', loft(us.map(ring), { openStart: true }), { mirror: true, crease: 72, even: true });
  if (near) joint(K, [0.0038, 0.0008].map(d => ring(end - d).slice(0, -2))); // the shoulder's part of the joint with the fender
  // Rubber welt along the flange on the deck; on the fender it is welt() in flares.js.
  if (near) K.add('REAR_SEAL', 'plastic', loft(us.map(u => { const i = us.indexOf(u), [a, b] = [us[Math.max(0, i - 1)], us[Math.min(us.length - 1, i + 1)]], d = norm([iz(b) - iz(a), 0, ix(a) - ix(b)]), E = [ix(u), iy(u) + 0.0035, iz(u)]; return [[0.0032, 0.0002], [0.0012, 0.0026], [-0.0018, 0.0026], [-0.0040, 0.0004], [-0.0042, -0.0040]].map(([f, h]) => [E[0] + d[0] * f, E[1] + h, E[2] + d[2] * f]); })), { mirror: true, crease: 80, raw: true });
  // Gurney strip: a carbon angle, 12 mm high, screwed on along the lip. Towards the corner it sinks into the skin.
  const strip = Array.from({ length: near ? 15 : 7 }, (_, i) => 0.66 * i / (near ? 14 : 6)), down = ease(0.52, 0.66);
  K.add('REAR_DIFFUSER', 'carbon', loft(strip.map(u => [[-0.036, -0.0140], [-0.036, -0.0082], [-0.0150, -0.0014], [-0.0128, 0.0100 - 0.0110 * down(u)], [-0.0098, 0.0100 - 0.0110 * down(u)], [-0.0085, -0.0070 + 0.0065 * down(u)]].map(([d, h]) => { const [x, z] = P(u, lip(u) + d); return [x, high(u) + h - down(u) * 0.004, z]; })), { openStart: true }), { mirror: true, crease: 30, raw: true });
  if (near) { const row = (n, f) => Array.from({ length: n }, (_, i) => f(i)), up = norm([0, 1, 0.12]), lean = norm([0, 1, -0.32]);
    K.put('REAR_FASTENERS', 'metal', screws(row(7, i => { const u = 0.05 + 0.10 * i; return { p: [ix(u), iy(u) + 0.0052, iz(u) + 0.018], n: up }; }), { ring: 'dark' }), { mirror: true });
    K.put('REAR_FASTENERS', 'metal', screws(row(6, i => { const u = 0.05 + 0.10 * i, [x, z] = P(u, lip(u) - 0.0262); return { p: [x, high(u) - 0.0049 - down(u) * 0.004, z], n: lean }; }), { size: 0.75 }), { mirror: true }); }
}

// Joint between two painted panels: a flat black rubber line, 3 mm wide, that stands 0.6 mm proud of the paint. edges: two rows of points on the skin.
function joint(K, [A, B]) {
  const out = [], n = A.map((p, i) => { const q = A[Math.min(A.length - 1, i + 1)], r = A[Math.max(0, i - 1)], m = norm(cross(sub(q, r), sub(B[i], p))); return m[0] < 0 ? m.map(v => -v) : m; }), up = (p, i, h) => [...p.map((v, k) => v + n[i][k] * h), 0, 0], mid = A.map((p, i) => mix(p, B[i], 0.5));
  const add = (a, b, c, d, i) => { const N = cross(sub(b, a), sub(c, a)); dot(N, n[i]) > 0 ? quad(out, a, b, c, d) : quad(out, a, d, c, b); };
  for (let i = 0; i + 1 < A.length; i++) for (const [P, Q, h, k] of [[A, mid, -0.0004, 0.0008], [mid, B, 0.0008, -0.0004]]) add(up(P[i], i, h), up(Q[i], i, k), up(Q[i + 1], i + 1, k), up(P[i + 1], i + 1, h), i);
  K.add('REAR_SEAL', 'plastic', out, { mirror: true, crease: 80, raw: true });
}

// Bumper: a tail face with two long slots a side, folding round the corner into the fender. Its lower edge is level in the middle,
// then rises round the corner and runs on as the edge of the fender's wheel opening; one carbon lip follows it all the way.
const NOTCH = [[0, 0.395], [0.190, 0.395], [0.250, 0.335]]; // middle opening for the exhaust, filled by the frame below
const FALL = Math.atan(Math.tan(rad(SEAM.fall)) * Math.cos(Math.atan((flares.SHAPES.rear.width - SEAM.half) * SEAM.taper / (SEAM.z - 1.2255)))); // slope of the cut edge at the seam, along the panel
const cutLine = (end, near) => { // lower edge from the middle to the seam, [u, y]: level, one round corner above the diffuser's outer fence, then a rising curve into the fender's cut edge
  const n = near ? 6 : 2, arc = (p, q, r) => Array.from({ length: n + 1 }, (_, i) => mix(mix(p, q, i / n), mix(q, r, i / n), i / n)), a = [0.725, 0.335], b = [0.775, 0.335], c = [0.830, 0.3625], d = [end, SEAM.low], k = (c[1] - b[1]) / (c[0] - b[0]), m = Math.tan(FALL), u = (d[1] - m * d[0] - c[1] + k * c[0]) / (k - m); // u: where the lines through c and d meet
  return [...arc(a, b, c), ...arc(c, [u, c[1] + k * (u - c[0])], d).slice(1)];
};
function bumper(K, stance, near) {
  const path = facePath(near), T = flares.tail(stance), own = T.rows(near), rows = [0.10, 0.14, ...(near ? [0.30, 0.40] : [0.36]), 0.42, ...own.filter(y => y < TOP - 0.004), TOP, 0.80], sw = sweep(path, rows.map(y => [y, -flares.lean(y), y])), end = sw.s.at(-1), last = u => Math.abs(u - end) < 1e-9;
  const cut = cutLine(end, near), panel = cut.map(([u, y], i) => i === cut.length - 1 ? [u, own[0]] : [u, y + 0.003]), out = [...NOTCH, ...panel, [end, TOP], [0.872, TOP], [0.858, 0.545], [0.818, 0.505], [0, 0.505]], R = [0, 0.01, 0.01, ...cut.map(() => 0), 0, 0, 0.03, 0.03, 0], shut = (a, b) => seam(a, b) || last(a[0]) && last(b[0]) || a[1] === TOP && b[1] === TOP; // no edge where it runs on into the fender and the ducktail; it starts 3 mm inside its lip
  const slot = (a, b) => [[a, 0.428], [b - 0.018, 0.428], [b, 0.478], [a + 0.018, 0.478]], slots = [slot(0.07, 0.41), slot(0.45, 0.79)];
  K.add('REAR_BUMPER', 'paint', fold(plate(near ? corners(out, R, 3) : out, { holes: near ? slots.map(h => corners(h, 0.012, 2)) : slots, t: 0.009, bevel: near ? 0.002 : 0, open: shut }), sw, (u, v, w) => sw.M(u, v, w - 0.009)), { mirror: true });
  // The carbon lip of the wheel opening runs on along the bumper's lower edge, slimmer and slimmer, into the exhaust frame.
  const line = [...cut].reverse().concat([[0.246, 0.335]]), at = lengths(line), total = at.at(-1), steps = Math.ceil(total / (near ? 0.022 : 0.07)), run = [...at, ...Array.from({ length: steps }, (_, i) => total * i / steps)].sort((a, b) => a - b).filter((s, i, l) => !i || s - l[i - 1] > 0.004 || s === total), L = track(line, at, -1), E = (s, d) => { const [p, q] = [Math.max(0, s - 0.003), Math.min(total, s + 0.003)].map(x => L(x)), l = Math.hypot(q[0] - p[0], q[1] - p[1]), t = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], w = Math.max(0, 1 - s / 0.12), turn = Math.tan(FALL) * w * w * (3 - 2 * w), b = L(s); return [b[0] + d * (t[1] - t[0] * turn), b[1] + d * (-t[0] - t[1] * turn)]; }, wide = s => lerp(0.030, 0.020, Math.min(1, s / 0.45));
  const ring = s => { const W = wide(s); return (near ? [[0, -0.011], [0, 0.004], [0.004, 0.008], [W - 0.005, 0.008], [W, 0.003], [W, -0.002], [0.006, -0.002], [0.006, -0.011]] : [[0, -0.011], [0, 0.008], [W, 0.008], [W, -0.002]]).map(([d, w]) => { const [u, v] = E(s, d); return sw.M(u, v, w); }); };
  K.add('REAR_DIFFUSER', 'carbon', loft(run.map(ring)), { mirror: true, crease: 28 });
  if (near) { const n = Math.floor((total - 0.03) / 0.075); K.put('REAR_FASTENERS', 'metal', screws(spots(Array.from({ length: n }, (_, i) => { const s = 0.0595 + 0.075 * i; return E(s, wide(s) / 2 + 0.0015); }).filter(p => p[0] > 0.29), sw.M, 0.008)), { mirror: true }); }
  if (near) { // the tail comes off in one piece: a joint to the fender, and three quarter turn fasteners beside it
    joint(K, [0.0038, 0.0008].map(d => [SEAM.low + 0.030, 0.52, 0.56, 0.60, 0.64, 0.68, 0.72, TOP].map(y => sw.M(end - d, y, 0))));
    K.put('REAR_FASTENERS', 'metal', screws(spots([0.545, 0.625, 0.705].map(y => [end - 0.026, y]), sw.M, 0), { size: 1.05, ring: 'dark' }), { mirror: true }); }
  if (near) K.add('REAR_SEAL', 'plastic', loft(run.map(s => [[wide(s) - 0.001, -0.001], [wide(s) + 0.0005, 0.0055], [wide(s) + 0.0035, 0.0042], [wide(s) + 0.0050, -0.001]].map(([d, w]) => { const [u, v] = E(s, d); return sw.M(u, v, w); }))), { mirror: true, crease: 80, raw: true }); // rubber line between lip and paint
  K.add('REAR_BUMPER', 'paint', fold(plate([[end - 0.012, SEAM.low + 0.012], [end + 0.010, SEAM.low + 0.012], [end + 0.010, TOP + 0.05], [end - 0.012, TOP + 0.05]], { t: 0.002, bevel: 0 }), sw, (u, v, w) => sw.M(u, v, w - 0.0065)), { mirror: true }); // painted strip behind the joint with the fender, in case a hair of light gets through
  const behind = (poly, d) => K.add('REAR_GRILLE', 'plastic', fold(plate(poly, { t: 0.003, bevel: 0, open: seam }), sw, (u, v, w) => sw.M(u, v, w - d)), { mirror: true });
  behind([[0, 0.412], [0.83, 0.412], [0.83, 0.492], [0, 0.492]], 0.024);                    // dark backing behind the slots
  behind([[end - 0.02, 0.147], [end + 0.02, 0.147], [end + 0.02, 0.47], [end - 0.02, 0.47]], 0.019);   // and behind the joint of the dark corner with the cover beside the wheel
  if (near) for (const h of slots) { // black edge strip and woven wire in the slots
    K.add('REAR_GRILLE', 'plastic', fold(plate(corners(h, 0.012, 3), { holes: [corners(inset(ccw(h), 0.0035), 0.009, 3)], t: 0.008, bevel: 0 }), sw, (u, v, w) => sw.M(u, v, w - 0.0105)), { mirror: true });
    K.add('REAR_HARDWARE', 'metal', wire(inset(ccw(h), 0.001), sw.M, -0.0125), { mirror: true, raw: true, crease: 80, tex: 'grey' }); }
  rainLight(K, sw, near); gills(K, sw, end, near); tow(K, sw, near);
  // Painted shelf and cheeks that close the pocket between the frame and the stock tail, round the lights.
  K.add('REAR_BUMPER', 'paint', mapped(plate([[0, 2.02], [0.845, 2.02], [0.845, 2.062], [0.79, 2.088], [0.56, 2.114], [0, 2.126]], { t: 0.004, bevel: 0, open: seam }), (u, v, w) => [u, 0.490 + w, v]), { mirror: true });
  K.add('REAR_BUMPER', 'paint', mapped(plate([[2.00, 0.494], [2.070, 0.494], [2.050, 0.748], [2.00, 0.748]], { t: 0.004, bevel: 0 }), (u, v, w) => [0.832 + 0.010 * (v - 0.494) / 0.24 + w, v, u]), { mirror: true });
  K.add('REAR_BUMPER', 'paint', mapped(plate([[0.833, 0.494], [0.880, 0.494], [0.885, 0.748], [0.843, 0.748]], { t: 0.004, bevel: 0 }), (u, v, w) => [u, v, 2.066 - 0.020 * (v - 0.494) / 0.254 - w]), { mirror: true }); // from the cheek to the frame: no dark slot beside the outer light
  // Lower valance between bumper and diffuser: one dark panel, clear of the stock body, whose box ends at z 2.090.
  behind([[0.23, 0.125], [0.796, 0.125], [0.800, 0.147], [end, 0.147], [end, 0.49], [0.80, 0.42], [0.72, 0.36], [0.23, 0.36]], 0.014); // it runs on round the corner, under the cut edge, to the cover beside the wheel
}

// Rain light between the inner slots: a carbon housing, a sunk red lens and two rows of diodes. It lights with the brakes.
function rainLight(K, sw, near) {
  const box = (w, h) => [[-w, 0.4535 - h], [w, 0.4535 - h], [w, 0.4535 + h], [-w, 0.4535 + h]], M = (u, v, w) => sw.M(u, v, w - 0.001), lamp = [0.626, 0.081];
  K.add('REAR_DIFFUSER', 'carbon', mapped(plate(near ? corners(box(0.060, 0.0225), 0.009, 4) : box(0.060, 0.0225), { holes: [near ? corners(box(0.043, 0.0135), 0.005, 3) : box(0.043, 0.0135)], t: 0.0085, bevel: near ? 0.0018 : 0 }), M));
  const glow = (soup, tex) => K.add('REAR_RAINLIGHT', 'glow', soup, { crease: 60, raw: true, tex }); glow(mapped(plate(box(0.0435, 0.014), { t: 0.002, bevel: 0 }), (u, v, w) => M(u, v, w + 0.0012)), ([x, y]) => [0.83 + x * 3, 0.209 - (y - 0.4535) * 0.6]);
  if (!near) return;
  for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const [q] = spots([[-0.036 + 0.009 * i, 0.4470 + 0.013 * r]], M, 0.0030); glow(lathe([[0.0036, -0.0005], [0.0030, 0.0018], [0, 0.0030]], 8, along(q.p, q.n)), ([x, y]) => [lamp[0] + (x - q.p[0]) * 8, lamp[1] + (y - q.p[1]) * 8]); }
  K.put('REAR_FASTENERS', 'metal', screws(spots([[-0.0515, 0.4535], [0.0515, 0.4535]], M, 0.0085), { size: 0.7 }));
}
// Three carbon gills on the dark corner behind the tyre. They start on the cover beside the wheel (flares.js) and run round the corner to the fence.
function gills(K, sw, end, near) {
  const from = 0.28, zs = near ? [0, 0.12, 0.3, 0.5, 0.7, 0.88, 1] : [0, 0.5, 1], us = near ? 11 : 5;
  for (const y of [0.205, 0.262, 0.319]) {
    const side = h => zs.map(t => { const k = lerp(from, 1, t); return flares.coverAt(y + h, k); }), back = (h, w) => Array.from({ length: us }, (_, i) => { const u = lerp(end - 0.035, 0.800, i / (us - 1)); return sw.M(u, y + h, w); });
    const ring = [[-0.003, 0.0075], [0.013, 0.0012], [0.013, -0.0012], [-0.003, -0.0040]].map(([w, h]) => { const a = side(h), b = back(h, w - 0.011), grow = zs.map(t => Math.min(1, 0.1 + t / 0.35)); return [...a.map((p, i) => { const q = a[Math.min(a.length - 1, i + 1)], r = a[Math.max(0, i - 1)], n = norm([q[2] - r[2], 0, r[0] - q[0]]), d = w > 0 ? w * grow[i] : w; return [p[0] + n[0] * d, p[1], p[2] + n[2] * d]; }), ...b]; });
    K.add('REAR_GILLS', 'carbon', loft(ring[0].map((_, i) => ring.map(l => l[i]))), { mirror: true, crease: 28, raw: true });
  }
}
// Tow eye on the right, cut from one plate and screwed to a foot on the dark panel.
function tow(K, sw, near) {
  const X = -0.505, Y = 0.3005, Z = 2.212, R = 0.0265, n = near ? 18 : 8, eye = [[2.108, Y - 0.013], ...Array.from({ length: n + 1 }, (_, i) => { const g = rad(-150 + 300 * i / n); return [Z + R * Math.cos(g), Y + R * Math.sin(g)]; }), [2.108, Y + 0.013]];
  K.add('REAR_TOW', 'metal', mapped(plate(eye, { holes: [Array.from({ length: near ? 16 : 6 }, (_, i) => [Z + 0.0165 * Math.cos(i * 2 * Math.PI / (near ? 16 : 6)), Y + 0.0165 * Math.sin(i * 2 * Math.PI / (near ? 16 : 6))])], t: 0.012, bevel: near ? 0.0022 : 0, back: near ? 0.0022 : 0 }), (u, v, w) => [X + w - 0.006, v, u]), { crease: 40, tex: 'red' });
  if (!near) return; const M = (u, v, w) => { const [x, y, z] = sw.M(-u, v, w - 0.0115); return [-x, y, z]; };
  K.add('REAR_HARDWARE', 'metal', mapped(plate(corners([[X - 0.034, 0.278], [X + 0.034, 0.278], [X + 0.034, 0.323], [X - 0.034, 0.323]], 0.008, 3), { t: 0.005, bevel: 0.0012 }), M), { tex: 'steel' });
  K.put('REAR_FASTENERS', 'metal', screws([-0.022, 0.022].map(d => ({ p: M(X + d, Y, 0.005), n: [0, 0, 1] })), { kind: 'cap', size: 0.8, ring: 'dark', head: 'blackSocket' }));
}

// Exhaust: three straight-cut pipes with rolled lips side by side, in a deep carbon frame. The frame cuts 8 mm into the bumper all round
// the opening, so nothing shows between them, stands 30 mm proud, and its legs run down into the diffuser.
function exhaust(K, near) {
  const y = EXHAUSTS[0][1], path = bends([...NOTCH, [0.238, 0.080]], 0.028, 14, near ? 5 : 1), P = track(path, path.map((_, i) => i), -1);
  const lip = v => 2.170 + (0.395 - v) * 0.12, back = 2.100; // [distance into the opening, z] round the frame's section
  const ring = i => [[-0.008, 0], [-0.008, -0.005], [-0.003, 1], [0.010, 1], [0.015, -0.005], [0.032, 0.008], [0.032, 0]].map(([d, w]) => { const [a, b] = P(i, d), z = w === 1 ? lip(b) : w < 0 ? lip(b) + w : back + w; return [i ? a : 0, i === path.length - 1 ? TUNNEL(z) + 0.004 : b, z]; }); // the legs end inside the diffuser
  K.add('REAR_DIFFUSER', 'carbon', loft(path.map((_, i) => ring(i)), { openStart: true }), { mirror: true, crease: 44 });
  // Behind the pipes: a dimpled heat shield, scorched round the outer pipes. Dimples and scorch mark are a picture on the parts sheet.
  K.add('REAR_HARDWARE', 'metal', mapped(plate([[0, TUNNEL(back) + 0.004], [0.225, TUNNEL(back) + 0.004], [0.235, 0.330], [0.180, 0.385], [0, 0.385]], { t: 0.004, bevel: 0, open: seam }), (u, v, w) => [u, v, back + 0.002 + w]), { mirror: true, tex: ([x, h]) => [0.6245 + 0.51 * Math.abs(x), Math.min(0.466, 0.425 + (y - h) * (h > y ? 0.42 : 0.25))] });
  const R = 0.060, B = 0.0075, seg = near ? 32 : 10;
  const pipe = ([x, , z1], half) => { const at = (a, b, h) => [x + a, y + b, h], arc = near ? 6 : 2;
    const bead = Array.from({ length: arc + 1 }, (_, k) => { const g = Math.PI * (k / arc - 0.18) / 0.82 * 0.82; return [R - 0.001 + B * Math.cos(g), z1 - B + B * Math.sin(g)]; });
    const tube = p => { const s = z1 - p[2], g = Math.abs(Math.atan2(p[1] - y, p[0] - x)) / Math.PI; return [HEAT(s), 0.478 + 0.054 * g]; }; // bare steel with a blue and bronze ring near the mouth, as on the stock pipes
    K.add('REAR_EXHAUST', 'metal', lathe([[R, back], [R, z1 - 0.095], ...(near ? [0.056, 0.044, 0.030] : [0.044]).map(s => [R, z1 - s]), [R, z1 - 2 * B - 0.004]], seg, at, half), { mirror: true, crease: 40, tex: tube, raw: true });
    K.add('REAR_EXHAUST', 'metal', lathe([[R, z1 - 2 * B - 0.004], ...bead, [R - 0.0085, z1 - 0.034]], seg, at, half), { mirror: true, crease: 40, tex: 'bright' }); // rolled mouth
    if (near) { // a second pipe inside with a gap round it, a ring clamp with its bolt and a weld
      K.add('REAR_EXHAUST', 'metal', lathe([[R - 0.0085, z1 - 0.034], [0.0480, z1 - 0.036], [0.0480, z1 - 0.0205], [0.0468, z1 - 0.0195], [0.0455, z1 - 0.0205], [0.0455, z1 - 0.055]], 24, at, half), { mirror: true, crease: 50, tex: 'steel' });
      K.add('REAR_EXHAUST', 'metal', lathe([[R, back + 0.010], [R + 0.0085, back + 0.0135], [R + 0.0100, back + 0.0175], [R + 0.0100, back + 0.0235], [R + 0.0085, back + 0.0275], [R, back + 0.031]], seg, at, half), { mirror: true, crease: 50, tex: 'steel' });
      K.add('REAR_EXHAUST', 'metal', weld(R, back + 0.048, at, half), { mirror: true, crease: 80, tex: 'steel', raw: true });
      if (!half) bolt(x, true); else bolt(0, false); }
    K.add('REAR_GRILLE', 'plastic', lathe([[near ? 0.0455 : R - 0.0085, z1 - (near ? 0.055 : 0.034)], [near ? 0.044 : R - 0.010, back + 0.034], [0.030, back + 0.030]], seg, at, half), { mirror: true, crease: 40 }); // soot
    // The glow is the round spot on the lights sheet, laid flat over the disc like a photo. The disc is a shallow cone, and lathe() winds the picture round
    // a cone by angle: in the game that looked like a cut pie. tex sees the mirrored pipe too, at -x.
    K.add('REAR_EXHAUST_GLOW', 'glow', lathe([[0.031, back + 0.030], [0, back + 0.026]], near ? 16 : 8, at, half), { mirror: true, crease: 60, tex: ([a, b]) => [GLOW[0] + (x ? Math.abs(a) - x : a) * GLOW[2], GLOW[1] - (b - y) * GLOW[2]] }); };
  const bolt = (x, mirror) => { const m = [x, y + R + 0.0150, back + 0.0205], put = soup => K.add('REAR_EXHAUST', 'metal', soup, { mirror, crease: 40, tex: 'bright', raw: true }); // the clamp's bolt goes through two lugs
    put(lathe([[0, -0.016], [0.0070, -0.016], [0.0070, -0.0105], [0.0036, -0.0105], [0.0036, 0.0105], [0.0066, 0.0105], [0.0066, 0.0155], [0.0036, 0.0155], [0.0036, 0.020], [0, 0.020]], 6, along(m, [1, 0, 0])));
    for (const s of [-1, 1]) put(mapped(plate([[-0.0065, -0.012], [0.0065, -0.012], [0.0065, 0.003], [0.0035, 0.0065], [-0.0035, 0.0065], [-0.0065, 0.003]], { t: 0.0035, bevel: 0, back: 0 }), (u, v, w) => [m[0] + s * 0.0088 + w - 0.00175, m[1] + v, m[2] + u])); };
  pipe(EXHAUSTS[2], true); pipe(EXHAUSTS[0]);
  if (!near) return;
  // Hangers: a steel saddle welded into the valley between two pipes, a rubber block and a stud up to the frame.
  const mid = EXHAUSTS[0][0] / 2, r = R + 0.0005, on = (c, g) => [c + r * Math.cos(rad(g)), y + r * Math.sin(rad(g))], arc = [66, 56, 46, 36, 26], poly = [...arc.map(g => on(0, g)), ...[...arc].reverse().map(g => on(2 * mid, 180 - g)), [mid + 0.016, y + 0.080], [mid - 0.016, y + 0.080]], hz = 2.163;
  K.add('REAR_HARDWARE', 'metal', mapped(plate(poly, { holes: [Array.from({ length: 10 }, (_, i) => [mid + 0.0075 * Math.cos(i * Math.PI / 5), y + 0.054 + 0.0075 * Math.sin(i * Math.PI / 5)])], t: 0.004, bevel: 0.0008 }), (u, v, w) => [u, v, hz + w]), { mirror: true, tex: 'steel' });
  K.add('REAR_GRILLE', 'plastic', lathe([[0, 0.078], [0.011, 0.078], [0.012, 0.081], [0.010, 0.089], [0.012, 0.097], [0.011, 0.100], [0, 0.100]], 12, (a, b, h) => [mid + a, y + h, hz + 0.002 + b]), { mirror: true, crease: 50 });
  K.add('REAR_HARDWARE', 'metal', lathe([[0.0042, 0.099], [0.0042, 0.132]], 8, (a, b, h) => [mid + a, y + h, hz + 0.002 + b]), { mirror: true, crease: 50, tex: 'bright', raw: true });
  K.put('REAR_FASTENERS', 'metal', screws([[0.030, 0.368], [0.166, 0.368], [0.212, 0.322], [0.212, 0.200]].map(([a, b]) => ({ p: [a, b, back + 0.006], n: [0, 0, 1] })), { size: 0.8 }), { mirror: true });
  K.put('REAR_FASTENERS', 'metal', screws([[1, 0.45], [4, 0.1], [path.length - 6, 0.2], [path.length - 1, -0.45], [path.length - 1, -1.35]].map(([k, t]) => { const i = Math.min(path.length - 2, k), [a, b] = P(i, 0.0035), [c, d] = P(i + 1, 0.0035), q = k > i ? 1 + t * 0.42 : t, [u, v] = [lerp(a, c, q), lerp(b, d, q)]; return { p: [u, v, lip(v)], n: norm([0, 0.12, 1]) }; }), { size: 0.62 }), { mirror: true }); // on the front face of the frame
}
const GLOW = [0.624, 0.076, 1.7]; // middle of that spot on the lights sheet, and sheet per metre: the disc's edge then stays 14 % inside the spot
const HEAT = table([[0.018, 0.9915], [0.030, 0.9840], [0.044, 0.9745], [0.056, 0.9665], [0.095, 0.9500], [0.190, 0.8600]]); // distance from the mouth -> place along the stock pipe picture
function weld(R, z, at, half) { // a row of overlapping beads round a pipe
  const n = half ? 28 : 56, ring = k => { const g = (half ? Math.PI * (k / n - 0.5) : 2 * Math.PI * k / n), fat = k % 2 ? 1 : 0.62, slip = k % 2 ? 0.0006 : -0.0006; return [[R - 0.0005, -0.0042], [R + 0.0026 * fat, -0.0012], [R + 0.0026 * fat, 0.0012], [R - 0.0005, 0.0042]].map(([r, h]) => [...at(r * Math.cos(g), r * Math.sin(g), z + h + slip), 0, 0]); }, out = [];
  for (let k = 0; k < n; k++) { const a = ring(k), b = ring(half ? k + 1 : (k + 1) % n); for (let i = 0; i < 3; i++) quad(out, a[i], b[i], b[i + 1], a[i + 1]); } return out;
}

// Diffuser: one tunnel a side under a ramp that ends in a small upturned lip. The trailing edge follows the tail in plan, so the corners
// tuck in. Four fins a side fan out from upright beside the exhaust to the slant of the bumper's lower corner; the last one is the fence.
// Drawn at full length; squeeze() shortens it towards the outside.
const RISE = (h, z1, p) => z => 0.063 + h * Math.max(0, (z - 1.92) / (z1 - 1.92)) ** p, TUNNEL = RISE(0.098, 2.25, 1.3); // height of the ramp along the car; TUNNEL is the middle one
const side_ = RISE(0.190, 2.325, 1.25); // the outer ramp, as in diffuser()
const FOOT = 2.262; // the stays stand on the ramp here (z before squeeze())
const FINS = [[0.262, 0], [0.436, 8], [0.610, 17], [0.784, 26.4]]; // x at y 0.25, degrees out of upright
function diffuser(K, near) {
  const Z0 = 1.86, Z1 = 2.325, side = RISE(0.190, Z1, 1.25);
  const reach = table([[0.236, Z1], [0.424, 2.312], [0.612, 2.285], [0.80, 2.240]]), squeeze = (x, z) => Z0 + (z - Z0) * (reach(x) - Z0) / (Z1 - Z0), at = ([x, a], y) => x + (0.25 - y) * Math.tan(rad(a));
  const edge = { bevel: near ? 0.002 : 0, back: near ? 0.002 : 0 }, add = (soup, M) => K.add('REAR_DIFFUSER', 'carbon', mapped(soup, M), { mirror: true, crease: 40 });
  const ramp = (x0, x1, z1, f, lip, open) => { // x1 may lean: [x, degrees]
    const n = near ? 10 : 4, zs = [Z0, ...Array.from({ length: n + 1 }, (_, i) => lerp(1.92, z1, i / n))], ks = [...zs, z1 + lip], P = track([...zs.map(z => [z, f(z)]), [z1 + 0.3 * lip, f(z1) + 0.95 * lip]], ks, 1);
    const wide = at(x1, 0.2) - x0, metres = soup => soup.map(t => t.map(p => [p[0], p[1], p[2], p[3] * wide, p[4]])); // u runs from 0 to 1, the weave needs metres
    add(metres(cutAt(cutAt(plate([[0, Z0], [1, Z0], [1, z1 + lip], [0, z1 + lip]], { t: 0.008, bevel: 0, back: 0, open }), 1, ks.slice(1, -1)), 0, open ? [] : [1 / 3, 2 / 3])), (u, v, w) => { const [z, y] = P(v, w), x = lerp(x0, at(x1, y), u); return [x, y, open ? z : squeeze(x, z)]; });
  };
  ramp(0, FINS[0], 2.25, TUNNEL, 0.012, (a, b) => seam(a, b)); ramp(FINS[0][0], FINS[3], Z1, side, 0.020);
  const fin = [[1.90, 0.056], [2.20, 0.056], [2.304, 0.092], [2.338, 0.268], [2.318, 0.274], [2.20, side(2.20) + 0.016], [2.06, side(2.06) + 0.014], [1.95, 0.080]];
  const outer = [[1.835, 0.056], [2.20, 0.056], [2.306, 0.092], [2.356, 0.312], [2.322, 0.322], [2.20, 0.290], [2.06, 0.225], [1.96, 0.170], [1.875, 0.112]];
  const lay = (f, t) => (u, v, w) => { const x = at(f, v); return [x + w - t / 2, v, squeeze(x, u)]; }, stand = (poly, r, f, t, holes = []) => add(plate(near ? corners(poly, r, 3) : poly, { t, holes, ...edge }), lay(f, t));
  for (const f of FINS.slice(0, 3)) stand(fin, [0.03, 0.03, 0.014, 0.008, 0.008, 0.03, 0, 0], f, 0.008);
  // The fence has three slots that lean back like its tail edge, and a raised border on its outer side.
  const slots = [0, 1, 2].map(i => { const a = 2.128 + 0.050 * i, b = 0.094 + 0.006 * i, h = 0.074 + 0.012 * i; return [[a, b], [a + 0.020, b], [a + 0.020 + h * 0.22, b + h], [a + h * 0.22, b + h]]; }), cutOut = near ? slots.map(q => corners(q, 0.008, 3)) : [], T = 0.010;
  stand(outer, [0.02, 0.03, 0.014, 0.010, 0.012, 0.03, 0.03, 0.02, 0.02], FINS[3], T, cutOut);
  if (near) {
    const edgeLine = corners(outer, [0.02, 0.03, 0.014, 0.010, 0.012, 0.03, 0.03, 0.02, 0.02], 3), M = lay(FINS[3], T);
    add(plate(inset(ccw(edgeLine), 0.0005), { holes: [inset(ccw(edgeLine), 0.011)], t: 0.0035, bevel: 0.0012 }), (u, v, w) => M(u, v, w + T - 0.001));
    K.put('REAR_FASTENERS', 'metal', screws(spots([[1.965, 0.105], [2.050, 0.158], [2.130, 0.206], [2.210, 0.246], [2.285, 0.283]], M, T)), { mirror: true }); // along the joint with the ramp
    FINS.forEach((f, i) => { // folded foot of each fin under the ramp, and a steel skid shoe on its lower edge
      const side = i === 3 ? -1 : 1, zs = [1.955, 2.00, 2.05, 2.10, 2.15, 2.20, 2.25, 2.29], foot = zs.map(z => { const y0 = RISE(0.190, Z1, 1.25)(z), x0 = at(f, y0), P = (d, h) => { const x = x0 + side * d; return [x, y0 + h, squeeze(x, z)]; }; return [P(-0.002, 0.001), P(-0.002, -0.0095), P(0.0055, -0.0035), P(0.021, -0.0028), P(0.021, 0.001)]; });
      add([0, 1].map(() => loft(foot))[0], (u, v, w) => [u, v, w]);
      K.put('REAR_FASTENERS', 'metal', screws([2.02, 2.11, 2.20, 2.275].map(z => { const y0 = side_(z), x = at(f, y0) + side * 0.0145; return { p: [x, y0 - 0.0031, squeeze(x, z)], n: norm([0, -1, 0.45]) }; }), { size: 0.7 }), { mirror: true });
      const t = i === 3 ? T : 0.008, wide = t + 0.006, S = (u, v, w) => { const x = at(f, v); return [x + w - wide / 2, v, squeeze(x, u)]; }, shoe = i === 3 ? [[1.880, 0.056], [2.196, 0.056], [2.180, 0.076], [1.900, 0.076]] : [[1.950, 0.056], [2.186, 0.056], [2.172, 0.074], [1.968, 0.074]];
      K.add('REAR_HARDWARE', 'metal', mapped(plate(corners(shoe, 0.004, 2), { t: wide, bevel: 0.0014, back: 0.0014 }), S), { mirror: true, tex: 'steel' });
      K.put('REAR_FASTENERS', 'metal', screws([0.14, 0.5, 0.86].map(k => { const u = lerp(shoe[3][0], shoe[2][0], k), q = S(u, 0.066, wide); return { p: q, n: norm([1, Math.tan(rad(f[1])), 0]) }; }), { size: 0.62, ring: 'dark' }), { mirror: true });
    });
  }
  for (const x of [0.350, 0.668]) stay(K, [x, 0.312, 2.118], [x, side_(FOOT) + 0.0245, squeeze(x, FOOT)], near);
  add(plate([[0.80, 1.635], [0.918, 1.635], [0.928, 1.650], [0.928, 1.84], [0.914, 1.965], [0.892, 2.005], [0.82, 2.045], [0.80, 2.045]], { t: 0.008, bevel: near ? 0.002 : 0 }), (u, v, w) => [u, 0.143 + w, v]); // floor edge under the black flank, from the tyre to the fence
}

// Adjustable stay from the tail down to the diffuser: rod ends with a bolt in a fork at both ends, lock nuts and a hexagon in the middle.
function stay(K, a, b, near) {
  const n = norm(sub(b, a)), L = Math.hypot(...sub(b, a)), put = (soup, tex, crease = 40) => K.add('REAR_HARDWARE', 'metal', soup, { mirror: true, raw: true, tex, crease });
  if (!near) return put(lathe([[0.0060, 0], [0.0060, L]], 4, along(a, n)), 'steel');
  put(lathe([[0.0036, 0.004], [0.0036, 0.024], [0.0075, 0.024], [0.0075, 0.031], [0.0050, 0.031], [0.0050, L * 0.36], [0.0072, L * 0.36 + 0.002], [0.0072, L * 0.64 - 0.002], [0.0050, L * 0.64], [0.0050, L - 0.031], [0.0075, L - 0.031], [0.0075, L - 0.024], [0.0036, L - 0.024], [0.0036, L - 0.004]], 8, along(a, n)), 'steel');
  for (const [p, end] of [[a, [0, 0, -1]], [b, [0, -1, 0]]]) { const cross_ = (r, h, seg, tex) => put(lathe([[0, -h], [r, -h], [r, h], [0, h]], seg, (u, v, w) => [p[0] + w, p[1] + u, p[2] + v]), tex);
    cross_(0.0085, 0.0040, 12, 'bright'); cross_(0.0036, 0.0125, 8, 'dark');
    for (const s of [-1, 1]) { const w0 = p[0] + s * 0.0065, out = end[2] ? [[-0.022, -0.012], [-0.022, 0.012], [0.004, 0.009], [0.010, 0], [0.004, -0.009]] : [[-0.013, side_(FOOT - 0.013) + 0.004 - p[1]], [0.013, side_(FOOT + 0.013) + 0.004 - p[1]], [0.009, 0.004], [0, 0.010], [-0.009, 0.004]]; put(mapped(plate(out, { t: 0.0025, bevel: 0 }), (u, v, w) => [w0 + (w - 0.00125), p[1] + v, p[2] + u]), 'dark'); } }
}

// The bumper's skin round the corner takes the normals of the curve it is folded from, so that no fold shows in the reflections.
function rounded(p, near, only) {
  const path = facePath(near), n = path.length, normals = [...p.normals], own = i => { const m = path.own[i], t = tangent(i); return m ? -m[0] * t[1] + m[1] * t[0] : 1; }, tangent = i => { const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  for (let i = 0; i < p.positions.length; i += 3) {
    const side = Math.sign(p.positions[i]), x = side * p.positions[i], y = p.positions[i + 1], z = p.positions[i + 2], d = flares.lean(y); if (x < 0.72) continue;
    let best = [9]; for (let k = FACE.length - 1; k + 1 < n; k++) { const [a, b] = [path[k], path[k + 1]], ab = [b[0] - a[0], b[1] - a[1]], t = Math.min(1, Math.max(0, ((x - a[0]) * ab[0] + (z - a[1]) * ab[1]) / (ab[0] ** 2 + ab[1] ** 2))), off = Math.hypot(a[0] + ab[0] * t - x, a[1] + ab[1] * t - z); if (off < best[0]) best = [off, k, t]; }
    const g = lerp(own(best[1]), own(best[1] + 1), best[2]); if (only && !only(p.positions, i) || Math.abs(best[0] - d * g) > 0.003) continue; // the inner side and the edges keep theirs
    const t = norm([...mix(tangent(best[1]), tangent(best[1] + 1), best[2]), 0]), s = (flares.lean(y + 1e-3) - flares.lean(y - 1e-3)) / 2e-3, v = norm([-t[1], s * g, t[0]]), old = [side * normals[i], normals[i + 1], normals[i + 2]];
    if (dot(v, old) > 0.9) for (let k = 0; k < 3; k++) normals[i + k] = v[k] * (k ? 1 : side);
  }
  return { ...p, normals };
}
// Along the seam the tail takes the fender's own normals, so that light runs across without a line.
function joined(p, T) {
  const on = [...T.points, ...Array.from({ length: 41 }, (_, i) => T.flank(SEAM.low + (T.F[1] - SEAM.low) * i / 40))], normals = [...p.normals];
  for (let i = 0; i < p.positions.length; i += 3) { if (Math.abs(p.positions[i + 2] - SEAM.z) > 1e-5) continue; const side = Math.sign(p.positions[i]), q = [side * p.positions[i], p.positions[i + 1], p.positions[i + 2]], best = on.reduce((a, b) => Math.hypot(...sub(b.p, q)) < Math.hypot(...sub(a.p, q)) ? b : a);
    const n = [side * normals[i], normals[i + 1], normals[i + 2]]; if (Math.hypot(...sub(best.p, q)) < 0.011 && dot(n, best.n) > 0.65) for (let k = 0; k < 3; k++) normals[i + k] = best.n[k] * (k ? 1 : side); }
  return { ...p, normals };
}

// Mouths of the three pipes, for the "Exhaust Position" entries of the car's .crd (stock: x 0 and +-0.09, y 0.26, z 2.04).
const EXHAUSTS = [[0.142, 0.265, 2.262], [-0.142, 0.265, 2.262], [0, 0.265, 2.290]];
function build({ stance, detail = 'near' } = {}) {
  const near = detail !== 'far', K = kit(), T = flares.tail(stance); ducktail(K, stance, near); bumper(K, stance, near); exhaust(K, near); diffuser(K, near);
  const dress = { REAR_EXHAUST: p => ({ ...p, finish: 'polish' }), REAR_TOW: p => ({ ...p, look: 'paint' }), // finish and look: colours for the pictures of build-kit.js
    REAR_RAINLIGHT: p => ({ ...p, streams: { ...p.streams, uv4: p.positions.filter((_, i) => i % 3 === 0).flatMap(x => [x < 0 ? 10 : 9, -0.5]) } }), // lights 9 and 10: the brake lights
    REAR_BUMPER: p => joined(rounded(p, near), T), REAR_DUCKTAIL: p => joined(rounded(p, near, (at, i) => Math.abs(at[i + 1] - TOP) < 1e-5), T) };
  const parts = K.parts().map(p => dress[p.name] ? dress[p.name](p) : p); return near ? bake(parts) : parts;
}
module.exports = { build, lib, EXHAUSTS };
