// The white strip across the top of the windscreen: a thin skin that lies on the glass, painted from its own box on the paint sheet.
// A part module like the ones in kit/rx7/parts. To use it, kit/rx7/parts/banner.js holds one line: module.exports = require('../paint/banner.js');
// It asks the windscreen of parts/glass.js where it is, so it fits again by itself when the glass changes. Without glass it lies on the body's skin.
'use strict';
const fs = require('fs'), path = require('path'), S = require('./sheet.js'), GLASS = path.join(__dirname, '../parts/glass.js'), HIGH = .15, LIFT = .003, INSIDE = -.006;

function glassOf(ctx, name = /^WINDSCREEN/, zone = z => z < .3) { // triangles of a window, seen from outside, its printed black border included
  if (!fs.existsSync(GLASS)) return [];
  const out = []; for (const p of require(GLASS).build(ctx)) { if (!name.test(p.name)) continue; const P = p.positions, N = p.normals;
    for (let t = 0; t < p.indices.length; t += 3) { const v = p.indices.slice(t, t + 3), pos = v.map(i => [P[3 * i], P[3 * i + 1], P[3 * i + 2]]), n = v.map(i => [N[3 * i], N[3 * i + 1], N[3 * i + 2]]), mid = k => (pos[0][k] + pos[1][k] + pos[2][k]) / 3; if (n[0][1] > .15 && zone(mid(2)) && mid(1) > .75) out.push({ pos, n }); } }
  return out;
}
// Straight down onto the glass at x, z: the point and the outward direction, or null beside the glass.
function finder(tris) {
  if (!tris.length) { const F = require('../shape/surface.js'); return (x, z) => { if (z > -.008 + .12 * x * x || Math.abs(x) > .545 - .35 * z) return null; const p = F.top(x, z); return p && { p, n: F.normal(...p) }; }; }
  return (x, z) => { let best = null; for (const { pos: [a, b, c], n } of tris) {
    if (x < Math.min(a[0], b[0], c[0]) || x > Math.max(a[0], b[0], c[0]) || z < Math.min(a[2], b[2], c[2]) || z > Math.max(a[2], b[2], c[2])) continue;
    const d = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]); if (Math.abs(d) < 1e-12) continue; const u = ((b[0] - x) * (c[2] - z) - (b[2] - z) * (c[0] - x)) / d, v = ((c[0] - x) * (a[2] - z) - (c[2] - z) * (a[0] - x)) / d, w = 1 - u - v; if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue;
    const m = (A, B, C) => [0, 1, 2].map(k => u * A[k] + v * B[k] + w * C[k]), p = m(a, b, c); if (!best || p[1] > best.p[1]) { const q = m(...n), l = Math.hypot(...q) || 1; best = { p, n: q.map(e => e / l) }; } } return best; };
}

function strip(ctx) {
  // In the thin cracks between two panels of glass the nearest neighbour helps out.
  const on = finder(glassOf(ctx)), at = (x, z) => { const q = on(x, z); if (q) return q; for (const g of [.003, .006]) for (const [a, b] of [[g, 0], [-g, 0], [0, g], [0, -g]]) { const s = on(x + a, z + b); if (s) return { p: [x, s.p[1] + (s.n[0] * a + s.n[2] * b) / s.n[1], z], n: s.n }; } return null; };
  const cols = ctx.detail === 'near' ? 48 : ctx.detail === 'mid' ? 20 : 12, rows = ctx.detail === 'near' ? 8 : ctx.detail === 'mid' ? 4 : 2, closer = t => Math.sign(t) * (1 - (1 - Math.abs(t)) ** 1.7); // columns stand closer at the ends, where the glass bends
  const roof = x => { let z = .3; while (z > -.4 && !at(x, z)) z -= .002; return z - .006; }; // where the glass ends at the top, or at its round corner
  // The lower edge comes first: in photos 01, 02 and 04 it runs almost straight across, .15 m down the glass in the middle. The writing goes along it. The white above goes on up to the roof, also where the roof line is not as straight as in the photos.
  let low0 = roof(0); for (let run = 0; run < HIGH; low0 -= .002) { const p = at(0, low0).p, q = at(0, low0 - .002).p; run += Math.hypot(q[1] - p[1], q[2] - p[2]); }
  const low = x => low0 + .09 * x * x; let half = .75; while (half > .3 && !(at(half, low(half)) && roof(half) >= low(half))) half -= .002; half -= .008;
  const columns = Array.from({ length: cols + 1 }, (_, c) => { const x = half * closer(c / cols * 2 - 1), from = low(x), to = Math.max(from, roof(x)); let up = 0, last = null;
    return Array.from({ length: rows + 1 }, (_, r) => { const s = at(x, from + (to - from) * r / rows); if (last) up += Math.hypot(s.p[1] - last[1], s.p[2] - last[2]); last = s.p; return { ...s, d: Math.max(0, HIGH - up), x }; }).reverse(); });
  const lines = Array.from({ length: rows + 1 }, (_, r) => columns.map(c => c[r]));
  return [['BANNER', 'banner', LIFT, 1], ['BANNER_IN', 'bannerInside', INSIDE, -1]].map(([name, box, lift, way]) => {
    const [bx, by, bw, bh] = S.FREE[box], o = { name, parent: 'body', material: 'paint', positions: [], normals: [], uvs: [], indices: [] };
    for (const l of lines) for (const { p, n, x, d } of l) { o.positions.push(...p.map((v, k) => v + n[k] * lift)); o.normals.push(...n.map(v => v * way)); o.uvs.push((bx + bw * Math.max(.002, Math.min(.998, .5 + x / WIDE))) / S.SIZE, (by + bh * (.02 + .96 * d / HIGH)) / S.SIZE); }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = r * (cols + 1) + c, b = a + 1, e = a + cols + 1, f = e + 1; o.indices.push(...(way > 0 ? [a, b, e, b, f, e] : [a, e, b, b, e, f])); }
    return o;
  });
}
const WIDE = S.FREE.banner[2] / S.BANNER_SCALE; // width of the box in metres
const build = ctx => [...strip(ctx), ...require('./rear-writing.js').build(ctx, finder(glassOf(ctx, /^REAR_GLASS/, () => true)))];
module.exports = { build };
