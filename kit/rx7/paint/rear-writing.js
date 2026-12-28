// The white writing on the rear glass, read from behind: the four brush characters in the middle and the model name near the upper edge.
// Paint cannot be see-through, so there is no picture on a sheet of film here: every stroke and letter is a thin shape of its own on the glass.
// The model name gets simpler letters at the middle level, which starts at 7 m, just where the chase camera follows the car: without it the line went
// out there. From 30 m on it is less than 2 pixels high and stays away.
// banner.js hands this part to the builder. at(x, z): the glass below that place, { p, n }, or null.
'use strict';
const S = require('./sheet.js'), K = require('./shapes.js'), LIFT = .003;
const BRUSH = { x: 0, z: 1.365, width: .45 }, NAME = { x: .011, z: 1.0, words: [['efini', -.066, .075, .025], ['rx7', .0125, .077, .027], ['typer', .0835, .054, .016]] }; // places and sizes measured on photos 01 and 03
const LEVEL = { near: { step: 24, round: 10, rows: 14 }, mid: { step: 60, round: 6, rows: 7 }, far: { step: 130, round: false } };

// A word as four-cornered pieces, one row below the other.
function rows(rings, count) {
  const ys = rings.flat().map(p => p[1]), top = Math.max(...ys), high = top - Math.min(...ys), out = [];
  const cross = y => rings.flatMap(r => r.flatMap((a, i) => { const b = r[(i + 1) % r.length]; return a[1] > y !== b[1] > y ? [a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])] : []; })).sort((a, b) => a - b);
  for (let i = 0; i < count; i++) {
    const y0 = top - high * i / count, y1 = top - high * (i + 1) / count, e = high / count * .04; const a = cross(y0 - e), b = cross(y1 + e), m = cross((y0 + y1) / 2), fits = k => a.length === m.length && b.length === m.length && Math.abs(a[k] - b[k]) < high * .22 && Math.abs(a[k + 1] - b[k + 1]) < high * .22;
    for (let k = 0; k + 1 < m.length; k += 2) { const [t, u] = fits(k) ? [a, b] : [m, m]; out.push([[t[k], y0], [t[k + 1], y0], [u[k + 1], y1], [u[k], y1]]); }
  }
  return out;
}

function build(ctx, at) {
  const level = LEVEL[ctx.detail] || LEVEL.near, o = { name: 'BANNER_REAR', parent: 'body', material: 'paint', positions: [], normals: [], uvs: [], indices: [] }, [bx, by, bw, bh] = S.FREE.plainWhite;
  // One flat piece in metres beside its middle, x to the reader's right, y up the glass. Behind the car the reader's right is -x.
  const piece = (place, points, triangles) => {
    const mid = at(place.x, place.z), first = o.positions.length / 3, on = mid && points.map(([x, y]) => at(place.x - x, place.z - y * mid.n[1])); if (!on || on.some(q => !q)) return; // beside the glass: leave it out
    on.forEach(({ p, n }, i) => { o.positions.push(...p.map((v, k) => v + n[k] * LIFT)); o.normals.push(...n); o.uvs.push((bx + bw * (.5 + points[i][0])) / S.SIZE, (by + bh * (.5 + points[i][1])) / S.SIZE); });
    for (const t of triangles) { const [a, b, c] = t.map(i => points[i]), turn = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(turn) < 1e-12) continue; o.indices.push(...(turn < 0 ? t : [t[0], t[2], t[1]]).map(i => first + i)); }
  };
  for (const [stroke, ...ends] of K.strokes(BRUSH.width, level.step, level.round)) {
    const n = stroke.length / 2; piece(BRUSH, stroke, Array.from({ length: n - 1 }, (_, i) => [[i, i + 1, 2 * n - 1 - i], [i + 1, 2 * n - 2 - i, 2 * n - 1 - i]]).flat());
    for (const ring of ends) piece(BRUSH, ring, ring.slice(2).map((_, i) => [0, i + 1, i + 2]));
  }
  if (level.rows) for (const [word, x, w, h] of NAME.words) for (const four of rows(K.word(word, w, h).map(r => r.map(([a, b]) => [a + x, b + (h - NAME.words[0][3]) / 2])), level.rows)) piece(NAME, four, [[0, 1, 2], [0, 2, 3]]);
  return o.indices.length ? [o] : [];
}
module.exports = { build };
