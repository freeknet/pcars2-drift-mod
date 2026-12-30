// Paint sheet of the Boss 427, 4096 x 4096. First version: olive green, black bonnet panel, no lettering yet.
// texture() -> { diff, spec }. In diff the alpha is the lacquer (255 lacquer, 0 bare metal), in spec the alpha is the gloss.
'use strict';
const { SIZE: N, AREA, pixel } = require('./sheet');
const B = require('./body');
// Colour and shine. The renderer's sun makes the green about a sixth lighter than it stands here.
const GREEN = [[104, 133, 61], [62, 63, 60, 200]], BLACK = [[11, 11, 12], [58, 58, 62, 235]];

function texture() {
  const diff = { w: N, h: N, px: Buffer.alloc(N * N * 4) }, spec = { w: N, h: N, px: Buffer.alloc(N * N * 4) };
  diff.px.fill(Buffer.from([...GREEN[0], 255])); spec.px.fill(Buffer.from(GREEN[1]));
  const put = (x, y, [c, s]) => { const i = 4 * (y * N + x); diff.px.set(c, i); spec.px.set(s, i); };
  const fill = (outline, look) => { // columns and rows, even-odd rule
    const ys = outline.map(p => p[1]), from = Math.max(0, Math.floor(Math.min(...ys))), to = Math.min(N - 1, Math.ceil(Math.max(...ys)));
    for (let y = from; y <= to; y++) {
      const hits = [];
      outline.forEach((a, i) => { const b = outline[(i + 1) % outline.length]; if (a[1] <= y + .5 !== b[1] <= y + .5) hits.push(a[0] + (b[0] - a[0]) * (y + .5 - a[1]) / (b[1] - a[1])); });
      hits.sort((a, b) => a - b);
      for (let k = 0; k + 1 < hits.length; k += 2) for (let x = Math.max(0, Math.round(hits[k])); x < Math.min(N, Math.round(hits[k + 1])); x++) put(x, y, look);
    }
  };
  const k = AREA.black; fill([[k.x, k.y], [k.x + k.w, k.y], [k.x + k.w, k.y + k.h], [k.x, k.y + k.h]], BLACK);
  const half = B.lines.bonnetPanel;
  fill([...half, ...half.slice().reverse().map(([x, y, z]) => [-x, y, z])].map(p => pixel('hood', p)), BLACK);
  return { diff, spec };
}
module.exports = { texture, GREEN, BLACK };
