// What the body kit adds to the stock shape: metres outwards (+) or inwards (-) at a place of the skin, in car metres.
// Read off the photos: points seen on two or three of them at once (feet of lip, skirt and apron, edges of the intakes).
'use strict';
const { step, curve, mix, clamp } = require('./maths.js'), stance = require('../stance.json');
const bump = (a, b, c, d, v) => step(a, b, v) * (1 - step(c, d, v)); // 0, up between a and b, 1, down between c and d, 0

// ---- front bumper: under the brow (y 0.385) the face steps back, over the lip it comes out again; the side intakes start as a slope ----
const brow = (x, y) => step(0.390, 0.354, y) * step(0.106, 0.138, y);
const pocket = (x, y) => 0.050 * step(0.425, 0.60, x) * step(0.755, 0.62, x) * step(0.374, 0.350, y) * step(0.106, 0.138, y);
const lipTop = curve([[-2.1, 0.110], [-2.0, 0.108], [-1.93, 0.104], [-1.88, 0.108], [-1.82, 0.124], [-1.75, 0.144], [-1.66, 0.156], [-1.5, 0.162]]); // the edge of the lip rises towards the wheel
const lipOut = curve([[-2.1, 0.026], [-1.99, 0.028], [-1.93, 0.042], [-1.87, 0.050], [-1.8, 0.052], [-1.7, 0.050], [-1.6, 0.050], [-1.45, 0.050]]);
const nose = (x, y, z) => -(0.054 * (1 - step(0.56, 0.78, x)) * brow(x, y)) - pocket(x, y) + lipOut(z) * step(lipTop(z) + 0.013, lipTop(z) - 0.009, y);
// ---- skirt ----
const kick = y => step(0.216, 0.096, y), skirtOut = curve([[-1.0, 0.052], [-0.85, 0.050], [-0.5, 0.050], [0, 0.056], [0.5, 0.062], [0.9, 0.060]]);
const skirt = (y, z) => y > 0.22 ? 0 : skirtOut(z) * kick(y) * bump(-1.02, -0.98, 0.95, 1.05, z);
// ---- apron behind the rear wheel: its foot climbs towards the tail ----
const APRON = [[1.45, 0.092], [1.582, 0.100], [1.718, 0.127], [1.852, 0.158], [1.949, 0.186], [2.045, 0.209], [2.12, 0.215]], apronFoot = curve(APRON);
const apron = (y, z) => z < 1.3 ? 0 : mix(0.030, 0.034, step(1.75, 2.05, z)) * step(0.246, Math.min(0.205, apronFoot(z) + 0.012), y) * step(1.35, 1.5, z);
// ---- rear bumper: the shallow field for the number plate ----
const plate = (x, y, z) => z < 1.9 ? 0 : -0.016 * step(0.192, 0.176, x) * bump(0.20, 0.215, 0.432, 0.448, y);
// ---- the fender's lower half opens towards the door and leaves a dark slot ----
const SLOT = { z: y => mix(-0.541, -0.556, clamp((y - 0.25) / 0.2, 0, 1)), low: 0.236, top: 0.462 };
const vent = (y, z) => z < -0.95 || z > -0.5 ? 0 : 0.034 * step(-0.93, -0.55, z) * step(SLOT.top + 0.006, SLOT.top - 0.022, y) * step(SLOT.low - 0.010, SLOT.low + 0.022, y);
// Where these shapes bend sharply: [height at the start, height at the end] of each step, by z. The net of triangles gets lines there.
const RIM = { brow: () => [0.390, 0.354], lip: z => [mix(lipTop(z) + 0.013, 0.138, step(-1.74, -1.83, z)), lipTop(z) - 0.009], ventTop: () => [SLOT.top + 0.006, SLOT.top - 0.022], ventFoot: () => [SLOT.low + 0.022, SLOT.low - 0.010], apron: z => [0.246, Math.min(0.205, apronFoot(z) + 0.012)] };
const out = (x, y, z, open = true) => z < -1.3 ? nose(x, y, z) : y > 0.5 ? 0 : skirt(y, z) + apron(y, z) + plate(x, y, z) + (open ? vent(y, z) : 0);

// ---- arches: the sides of the fenders move out until the edge of the opening covers the tyre ----
// The edge is given by the angle round the wheel, 0 = top, + towards the tail: [degrees, radius] and [degrees, how far out the edge stands].
const ARCH = {
  front: { at: [stance.front.z, stance.front.y], r: curve([[-135, 0.40], [-105, 0.376], [-85, 0.367], [-60, 0.363], [-30, 0.358], [0, 0.356], [30, 0.360], [60, 0.366], [85, 0.370], [105, 0.378], [135, 0.41]]) },
  rear: { at: [stance.rear.z, stance.rear.y], r: curve([[-135, 0.40], [-105, 0.374], [-85, 0.364], [-60, 0.359], [-30, 0.353], [0, 0.352], [30, 0.356], [60, 0.364], [85, 0.374], [105, 0.390], [135, 0.45]]) },
};
// Below the axle the edge runs nearly straight down to the foot of skirt and apron, as in photos 00 and 03.
const EDGE = curve([[-180, 0.903], [-120, 0.903], [-90, 0.905], [-60, 0.908], [0, 0.912], [60, 0.908], [90, 0.905], [120, 0.900], [180, 0.898]]);
// swell(which, stock) makes the function that says how far a point moves out; stock(z, y) is the x of the skin without flares.
function swell(which, stock) {
  const { at: [cz, cy], r } = ARCH[which], rows = []; for (let a = -180; a <= 180; a += 7.5) { const q = clamp(a, -128, 128), t = q * Math.PI / 180, R = r(q), x = stock(cz + R * Math.sin(t), cy + R * Math.cos(t)); rows.push([a, Math.max(0, EDGE(q) - x)]); }
  const amount = curve(rows);
  return (x, y, z) => { const dz = z - cz, dy = y - cy, l = Math.hypot(dz, dy); if (l > 0.66 || x < 0.5) return 0; const a = Math.atan2(dz, dy) * 180 / Math.PI; return Math.max(0, amount(a)) * (1 - step(0.375, mix(0.65, 0.55, step(70, 105, Math.abs(a))), l)) * step(0.52, 0.86, x) * step(0.05, 0.25, l); };
}
module.exports = { out, vent, skirt, apron, apronFoot, lipTop, RIM,  ARCH, SLOT, swell };
