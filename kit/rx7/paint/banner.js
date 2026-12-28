// The white strip across the top of the windscreen, painted from its own box on the paint sheet, and the writing on the rear glass.
// A part module like the ones in kit/rx7/parts; ../parts/windscreen-strip.js hands it to the builder.
// The strip is the top of the windscreen itself: parts/glass.js leaves that piece of glass out and gives it to this file. It used to be a skin of its own,
// 3 to 13 mm over the glass and 6 to 8 mm short of the glass' edge, and beside it one saw a line of light and the glass that came through.
'use strict';
const S = require('./sheet.js'), { HIGH, up, cut } = require('../shape/windscreen.js'), GLASS = require('../parts/glass.js');
const WIDE = S.FREE.banner[2] / S.BANNER_SCALE; // width of the box in metres
const OVER = 0.006; // so far over the box the drawing goes on in plain white, see PAD in design.js
function glassOf(ctx, name) { // triangles of a window, seen from outside, its printed black border included
  const out = []; for (const p of GLASS.build(ctx)) { if (!name.test(p.name)) continue; const P = p.positions, N = p.normals;
    for (let t = 0; t < p.indices.length; t += 3) { const v = p.indices.slice(t, t + 3), pos = v.map(i => [P[3 * i], P[3 * i + 1], P[3 * i + 2]]), n = v.map(i => [N[3 * i], N[3 * i + 1], N[3 * i + 2]]), mid = k => (pos[0][k] + pos[1][k] + pos[2][k]) / 3; if (n[0][1] > .15 && mid(1) > .75) out.push({ pos, n }); } }
  return out;
}
// Straight down onto the glass at x, z: the point and the outward direction, or null beside the glass.
function finder(tris) {
  return (x, z) => { let best = null; for (const { pos: [a, b, c], n } of tris) {
    if (x < Math.min(a[0], b[0], c[0]) || x > Math.max(a[0], b[0], c[0]) || z < Math.min(a[2], b[2], c[2]) || z > Math.max(a[2], b[2], c[2])) continue;
    const d = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]); if (Math.abs(d) < 1e-12) continue; const u = ((b[0] - x) * (c[2] - z) - (b[2] - z) * (c[0] - x)) / d, v = ((c[0] - x) * (a[2] - z) - (c[2] - z) * (a[0] - x)) / d, w = 1 - u - v; if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue;
    const m = (A, B, C) => [0, 1, 2].map(k => u * A[k] + v * B[k] + w * C[k]), p = m(a, b, c); if (!best || p[1] > best.p[1]) { const q = m(...n), l = Math.hypot(...q) || 1; best = { p, n: q.map(e => e / l) }; } } return best; };
}

function strip(ctx) {
  // The writing keeps its height all the way across: it goes by the way up from the lower edge. Over the drawing the strip is plain white up to the
  // roof, 6 cm of it in the upper corners. Cut there, so that no triangle has to be both, or the letters beside the cut would be pulled along.
  const list = GLASS.strip(ctx).flatMap(p => { const [writing, plain] = cut(p, q => up(q[0], q[2]) - HIGH - OVER); return [[writing, false], [plain, true]]; });
  return [['BANNER', 'banner', 1], ['BANNER_IN', 'bannerInside', -1]].map(([name, box, way]) => { // what one sees from outside, and the dark side towards the driver, 0.8 mm under it
    const [bx, by, bw, bh] = S.FREE[box], o = { name, parent: 'body', material: 'paint', positions: [], normals: [], uvs: [], indices: [] }, seen = new Map();
    for (const [{ positions: P, normals: N, indices: I }, plain] of list) for (let t = 0; t < I.length; t += 3) for (const i of way > 0 ? [I[t], I[t + 1], I[t + 2]] : [I[t], I[t + 2], I[t + 1]]) {
      const p = P.slice(3 * i, 3 * i + 3), key = plain + p.map(v => Math.round(v * 1e6)).join(); if (!seen.has(key)) {
        const n = N.slice(3 * i, 3 * i + 3), d = HIGH - up(p[0], p[2]), v = plain ? -OVER + (d + OVER) * .01 : d; seen.set(key, o.positions.length / 3); // the plain part keeps a trace of the way up: the game needs to find a direction for its shading
        o.positions.push(...p.map((e, k) => e - (way > 0 ? 0 : n[k] * .0008))); o.normals.push(...n.map(e => e * way)); o.uvs.push((bx + bw * (.5 + p[0] / WIDE)) / S.SIZE, (by + bh * (.02 + .96 * v / HIGH)) / S.SIZE); }
      o.indices.push(seen.get(key)); }
    return o;
  });
}
const build = ctx => [...strip(ctx), ...require('./rear-writing.js').build(ctx, finder(glassOf(ctx, /^REAR_GLASS/)))];
module.exports = { build };
