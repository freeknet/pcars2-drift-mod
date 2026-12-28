// The openings over the wheels and how the side swells out to their edge. Angle in degrees round the wheel: 0 = top, + towards the tail.
//   edge: radius of the opening   out: how far out the edge stands, x in metres   wide: how far the swelling runs into the side
// Radius and stand were fitted to edge points read off four photos (front) and two photos (rear): 1 to 4 mm on average, 8 mm at worst.
'use strict';
const { curve, step, clamp } = require('./maths.js'), stance = require('../stance.json');
const ARCH = {
  front: { at: [stance.front.z, 0.300], edge: curve([[-130, 0.390], [-105, 0.354], [-90, 0.338], [-60, 0.335], [-30, 0.331], [0, 0.327], [30, 0.326], [60, 0.325], [90, 0.325], [105, 0.334], [130, 0.370]]),
    out: curve([[-110, 0.821], [-80, 0.856], [-40, 0.893], [0, 0.907], [40, 0.908], [80, 0.875], [110, 0.834]]), wide: 0.100 },
  rear: { at: [stance.rear.z, 0.325], edge: curve([[-130, 0.380], [-105, 0.352], [-90, 0.356], [-60, 0.361], [-30, 0.363], [0, 0.364], [30, 0.370], [60, 0.375], [90, 0.381], [105, 0.399], [130, 0.440]]),
    out: curve([[-110, 0.870], [-80, 0.898], [-40, 0.908], [0, 0.914], [40, 0.911], [80, 0.884], [110, 0.847]]), wide: 0.115 },
};
let base = null, on = true; // base(z, y): the plain side of surface.js, fetched on first use because the two files need each other
const plainSide = () => base || (base = require('./surface.js').half);
function swell(x, y, z) { // metres outwards
  if (!on || y < 0.12) return 0; const A = z < 0 ? ARCH.front : ARCH.rear, dz = z - A.at[0], dy = y - A.at[1], l = Math.hypot(dz, dy); if (l > 0.60 || l < 0.05) return 0;
  const a = clamp(Math.atan2(dz, dy) * 180 / Math.PI, -110, 110), r = A.edge(a), need = Math.max(0, A.out(a) - plainSide()(z, y)); // pulled towards the edge, never past it
  return need * (1 - step(r + 0.012, r + A.wide, l)) * step(0.45, 0.62, x);
}
const off = f => { const was = on; on = false; try { return f(); } finally { on = was; } };
// Point [z, y] on the edge of an opening, and the angle at which the edge reaches a height.
const point = (which, a) => { const A = ARCH[which], t = a * Math.PI / 180, r = A.edge(a); return [A.at[0] + r * Math.sin(t), A.at[1] + r * Math.cos(t)]; };
const angleAt = (which, y, dir) => { let lo = 0, hi = 130; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (point(which, m * dir)[1] > y) lo = m; else hi = m; } return lo * dir; };
module.exports = { ARCH, swell, off, point, angleAt };
