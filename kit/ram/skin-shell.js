'use strict';
const S = require('../delorean/textures/shapes');
const P = require('../boss/panel');
const { spot } = require('../delorean/textures/sheet');
const sheet = require('./sheet');

const line = (a, b, n) => S.range(n + 1, i => S.lerp(a, b, i / n));
const grid = (a, b, n) => line(a, b, n).slice(1, -1);
const pair = shape => new S.Shape().add(shape, P.mirrored(shape));
const point = p => p.slice(0, 3);
const shift = (p, d) => S.add(p, S.mul(p.slice(3), d));

// The cut edges must pick up the extra points where the net crosses a curve.
function edges(shape) {
  const boundary = new Map();
  const key = p => point(p).map(x => Math.round(x * 1e6)).join(',');
  for (const tri of shape.t) for (let i = 0; i < 3; i++) {
    const a = tri[i], b = tri[(i + 1) % 3];
    const ab = key(a) + '/' + key(b), ba = key(b) + '/' + key(a);
    if (!boundary.delete(ba)) boundary.set(ab, [a, b]);
  }
  return [...boundary.values()];
}

function shell(shape, depth, back, rim, flat = false) {
  const inner = new S.Shape();
  const offset = p => flat ? [p[0] - depth, p[1], p[2]] : shift(p, -depth);
  for (const [a, b, c] of shape.t) {
    const inside = p => [...offset(p), ...S.mul(p.slice(3), -1)];
    inner.tri(inside(a), inside(c), inside(b));
  }
  back.add(inner);
  for (const [a, b] of edges(shape)) rim.quad(point(b), point(a), offset(a), offset(b));
}

function parts() {
  const list = [];
  function put(name, shape, colour, material = 'plastic', extra = {}) {
    const uv = typeof colour === 'function' ? colour : spot(colour);
    list.push(P.part(name, material, shape, { uv, crease: 38, ...extra }));
  }
  const paint = (name, shape, uv = sheet.auto) => put(name, shape, uv, 'paint');
  return { list, put, paint };
}
module.exports = { line, grid, pair, point, shift, edges, shell, parts };
