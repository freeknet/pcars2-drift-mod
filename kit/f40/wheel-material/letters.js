// Plain figures and capitals drawn with strokes, for sizes and numbers on ring and tyre. Our own drawing, no brand.
//   text(string)     { width, away(x, y) }  in units where a capital is 6 high and 4 wide, foot of the letters at y = 0, up is up.
//                    away() is the distance from the middle of the nearest stroke
'use strict';
const GLYPH = {
  0: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0', 1: '0.6,4.8 2,6 2,0', 2: '0,4.8 0.3,5.6 1,6 3,6 4,5 4,4.1 0,0 4,0', 3: '0,5.2 1,6 3,6 4,5 4,4.1 3,3.2 1.5,3.2|3,3.2 4,2.2 4,1 3,0 1,0 0,0.8', 4: '3.1,0 3.1,6 0,1.8 4.1,1.8',
  5: '3.8,6 0.4,6 0.2,3.3 1.2,3.7 3,3.7 4,2.7 4,1 3,0 1,0 0,0.8', 6: '3.5,6 2,5.4 0.6,3.9 0,2.2 0,1 1,0 3,0 4,1 4,2.5 3,3.5 1.2,3.5 0.1,2.6', 7: '0,6 4,6 1.5,0', 8: '1,3.2 0,4.2 0,5 1,6 3,6 4,5 4,4.2 3,3.2 1,3.2 0,2.2 0,1 1,0 3,0 4,1 4,2.2 3,3.2', 9: '0.5,0 2,0.6 3.4,2.1 4,3.8 4,5 3,6 1,6 0,5 0,3.5 1,2.5 2.8,2.5 3.9,3.4',
  A: '0,0 2,6 4,0|0.8,2.2 3.2,2.2', B: '0,0 0,6 2.9,6 3.7,5.2 3.7,4 2.9,3.2 0,3.2|2.9,3.2 4,2.3 4,0.9 3,0 0,0', C: '4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1', D: '0,0 0,6 2.6,6 4,4.6 4,1.4 2.6,0 0,0', E: '4,0 0,0 0,6 4,6|0,3.1 3.2,3.1', F: '0,0 0,6 4,6|0,3.1 3.2,3.1', G: '4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1 4,2.8 2.4,2.8', H: '0,0 0,6|4,0 4,6|0,3.1 4,3.1', I: '0.8,0 0.8,6', J: '3,6 3,1 2,0 1,0 0,1', K: '0,0 0,6|4,6 0,2.4|1.4,3.6 4,0', L: '0,6 0,0 3.6,0', M: '0,0 0,6 2.2,2.4 4.4,6 4.4,0', N: '0,0 0,6 4,0 4,6', O: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0', P: '0,0 0,6 3,6 4,5 4,3.8 3,2.8 0,2.8', R: '0,0 0,6 3,6 4,5 4,3.9 3,2.9 0,2.9|2.2,2.9 4,0', S: '4,5.1 3,6 1,6 0,5 0,4.1 1,3.2 3,3 4,2.1 4,1 3,0 1,0 0,0.9', T: '0,6 4,6|2,6 2,0', U: '0,6 0,1 1,0 3,0 4,1 4,6', V: '0,6 2,0 4,6', W: '0,6 1.2,0 2.4,4.4 3.6,0 4.8,6', X: '0,0 4,6|0,6 4,0', Y: '0,6 2,3 4,6|2,3 2,0', Z: '0,6 4,6 0,0 4,0',
  x: '0,0 3.2,3.8|0,3.8 3.2,0', '/': '0,-0.6 2.6,6.6', '.': '0.4,0.1 0.5,0.1', '-': '0.2,2.8 2.4,2.8', ' ': '', '>': '0,0.4 4,3 0,5.6 0,0.4', // '>' is a filled arrow head on tyres
};
function text(string) {
  const lines = []; let at = 0;
  for (const ch of string) { let wide = 0; for (const part of (GLYPH[ch] || '').split('|').filter(Boolean)) { const p = part.split(' ').map(q => q.split(',').map(Number)); wide = Math.max(wide, ...p.map(q => q[0])); for (let i = 1; i < p.length; i++) lines.push([p[i - 1][0] + at, p[i - 1][1], p[i][0] + at, p[i][1]]); } at += (ch === ' ' ? 1.6 : wide) + 1.7; }
  const width = Math.max(0, at - 1.7);
  return { width, away(x, y) { let best = 9; for (const [a, b, c, d] of lines) { const ex = c - a, ey = d - b, t = Math.min(1, Math.max(0, ((x - a) * ex + (y - b) * ey) / (ex * ex + ey * ey))), q = Math.hypot(x - a - t * ex, y - b - t * ey); if (q < best) best = q; } return best; } };
}
module.exports = { text };
