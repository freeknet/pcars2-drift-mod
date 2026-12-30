// Where everything lies on the paint sheet of the Boss 427 (4096 x 4096 pixels), for body parts and painter alike.
//   uv.side(p)    left or right side by the sign of x, each with an area of its own, so lettering reads correctly on both
//   uv.hood(p)    bonnet from above, read from in front of the car      uv.top(p)   roof, sail and deck from above, read the same way
//   uv.front(p)   nose and chin from the front                         uv.rear(p)  tail from behind
//   uv.green()    a plain green spot      uv.black()  a plain glossy black spot
//   pixel(area, p) -> [column, row]       point(area, column, row) -> the two coordinates of the car that belong to a pixel (the third is 0)
//   Areas: left, right, hood, top, front, rear, green, black
'use strict';
const SIZE = 4096;
// u and v say which way the car runs along columns and rows: axis, sign, and the value at the corner of the area.
const AREA = {
  left: { x: 0, y: 0, w: 4096, h: 760, s: 840, u: [2, 1, -2.42], v: [1, -1, .985] },
  right: { x: 0, y: 760, w: 4096, h: 760, s: 840, u: [2, -1, 2.45], v: [1, -1, .985] },
  hood: { x: 0, y: 1520, w: 1230, h: 1620, s: 840, u: [0, 1, -.73], v: [2, -1, -.50] },
  front: { x: 1230, y: 1520, w: 1530, h: 640, s: 820, u: [0, 1, -.93], v: [1, -1, .80] },
  rear: { x: 1230, y: 2160, w: 1530, h: 640, s: 820, u: [0, -1, .93], v: [1, -1, 1.02] },
  top: { x: 2760, y: 1520, w: 1336, h: 2060, s: 740, u: [0, 1, -.90], v: [2, -1, 2.48] },
  green: { x: 0, y: 3200, w: 400, h: 400 },
  black: { x: 400, y: 3200, w: 400, h: 400 }
};
function pixel(area, p) {
  const a = typeof area === 'string' ? AREA[area] : area;
  if (!a.s) return [a.x + a.w / 2, a.y + a.h / 2];
  const f = ([k, sign, from]) => (p[k] - from) * sign * a.s;
  // A point beyond the area stays on its border, or it would read a neighbour's paint.
  return [Math.min(a.x + a.w - 3, Math.max(a.x + 3, a.x + f(a.u))), Math.min(a.y + a.h - 3, Math.max(a.y + 3, a.y + f(a.v)))];
}
function point(area, column, row) {
  const a = AREA[area], p = [0, 0, 0];
  p[a.u[0]] = a.u[2] + a.u[1] * (column - a.x) / a.s; p[a.v[0]] = a.v[2] + a.v[1] * (row - a.y) / a.s;
  return p;
}
const on = area => p => pixel(area, p).map(v => v / SIZE);
const uv = { left: on('left'), right: on('right'), hood: on('hood'), top: on('top'), front: on('front'), rear: on('rear'), green: on('green'), black: on('black') };
uv.side = p => p[0] < 0 ? uv.right(p) : uv.left(p);
module.exports = { SIZE, AREA, pixel, point, uv };
