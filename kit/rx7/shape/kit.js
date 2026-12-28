// What the body kit adds to the stock shape: metres outwards (+) or inwards (-) at a place of the skin, in car metres.
// Read off the photos: points seen on two to four of them at once (edges of arches, lip, scoops, skirt and apron).
'use strict';
const { step, curve, mix, clamp } = require('./maths.js'), stance = require('../stance.json');
const bump = (a, b, c, d, v) => step(a, b, v) * (1 - step(c, d, v)); // 0, up between a and b, 1, down between c and d, 0
const ramp = (t, w) => t <= -w ? 0 : t >= w ? t : (t + w) ** 2 / (4 * w); // 0, then straight up, with a round start

// ---- front bumper: a brow stands out over the mouth; under it the face leans back, and it draws in towards the outer scoop. Mouth and scoops: scoop.js ----
const brow = (x, y) => 0.018 * bump(0.335, 0.392, 0.41, 0.56, y) * (1 - 0.45 * step(0.55, 0.75, x));
const lean = (x, y) => (0.012 * (1 - step(0.44, 0.58, x)) + mix(0.050, 0.016, clamp((y - 0.15) / 0.2, 0, 1)) * bump(0.52, 0.66, 0.68, 0.775, x)) * step(0.385, 0.33, y);
const cheek = (x, y, z) => 0.012 * step(0.72, 0.79, x) * step(-1.70, -1.80, z) * step(0.47, 0.36, y);
// The lip: thin in front, over the last 25 cm it climbs and leans outwards down to its foot; it ends in an upright cut at the wheel, 3 cm outside the body.
const lipTop = curve([[-2.1, 0.110], [-2.0, 0.109], [-1.93, 0.108], [-1.88, 0.111], [-1.82, 0.122], [-1.75, 0.139], [-1.68, 0.150], [-1.62, 0.155], [-1.5, 0.158]]);
const lipOut = curve([[-2.1, 0.028], [-1.99, 0.030], [-1.93, 0.042], [-1.87, 0.049], [-1.8, 0.044], [-1.72, 0.036], [-1.66, 0.027], [-1.62, 0.024], [-1.5, 0.024]]);
const lipLean = curve([[-2.1, 0], [-1.95, 0.002], [-1.85, 0.007], [-1.75, 0.010], [-1.68, 0.006], [-1.62, 0.005], [-1.5, 0.005]]);
const lip = (y, z) => lipOut(z) * step(lipTop(z) + 0.011, lipTop(z) - 0.007, y) + lipLean(z) * clamp((lipTop(z) - y) / 0.07, 0, 1.4);
const nose = (x, y, z) => brow(x, y) - lean(x, y) * step(lipTop(z) - 0.007, lipTop(z) + 0.011, y) + cheek(x, y, z) + (y < 0.2 ? lip(y, z) : 0);
// ---- skirt ----
const kick = y => step(0.216, 0.096, y), skirtOut = curve([[-1.0, 0.052], [-0.85, 0.050], [-0.5, 0.050], [0, 0.056], [0.5, 0.062], [0.9, 0.060]]);
const skirt = (y, z) => y > 0.22 ? 0 : skirtOut(z) * kick(y) * bump(-1.02, -0.98, 0.95, 1.05, z);
// ---- apron behind the rear wheel: a flat side that runs back to z 2.01 like a fin and is cut off flat there, in front of the round end of the
// bumper. At y 0.236 it folds and flares out to a sharp ridge, which falls in one straight line from the exhaust cut-out to the corner behind the
// tyre (photos 00, 01, 03 and 06, points of both sides solved together, good to about 1 cm) ----
const apronFoot = curve([[1.45, 0.089], [1.59, 0.106], [2.045, 0.207], [2.2, 0.209]]), FOLD = 0.236;
const flare = (y, z) => ramp((FOLD - y) / (FOLD - Math.min(0.215, apronFoot(z))), 0.16);
const fin = z => { const u = clamp((z - 1.82) / 0.19, 0, 1.2); return 0.022 * u * u; };
const ridgeOut = curve([[1.60, 0], [1.62, 0.006], [1.64, 0.026], [1.66, 0.043], [1.68, 0.0455], [1.72, 0.0405], [1.78, 0.034], [1.85, 0.035], [1.90, 0.037], [1.97, 0.036], [2.05, 0.030]]); // keeps the ridge straight
const APRON = {
  foot: apronFoot, fold: FOLD, joint: { x: 0.615, low: 0.207, mid: 0.238, top: 0.270 }, // the end of the apron at the cut-out, where the lower lip goes on
  side: (y, z) => z < 1.55 || y > 0.55 ? 0 : (fin(z) - mix(0.022, 0.012, step(1.8, 2.05, z)) * step(0.36, FOLD, y) * step(1.60, 1.67, z)) * step(0.52, 0.36, y) + ridgeOut(z) * flare(y, z), // how far the side moves out
  end: y => 2.012 + 0.2 * clamp(0.37 - y, 0, 0.134),                         // z of the flat rear face
  rear: (y, z) => z - APRON.end(y) - 0.010 * flare(y, z),                                  // above zero behind it
  // How softly side and rear face meet, and how softly the rear face runs into the round bumper: on the photos one flows into the other, only the
  // flared foot keeps a clear corner.
  edge: y => mix(0.020, 0.060, step(0.20, 0.31, y)), valley: (y, z) => 0.0001 + mix(0.034, 0.060, step(0.24, 0.33, y)) * step(0.52, 0.37, y) * step(1.84, 2.00, z),
};
// ---- rear bumper: the shallow field for the number plate, and the round belly that rolls in to its lower edge ----
const plate = (x, y, z) => z < 1.9 ? 0 : -0.016 * step(0.192, 0.176, x) * bump(0.20, 0.215, 0.432, 0.448, y);
const bellyFoot = curve([[0, 0.253], [0.12, 0.254], [0.22, 0.257], [0.30, 0.262], [0.40, 0.272], [0.488, 0.279], [0.56, 0.277], [0.615, 0.270], [0.72, 0.266]]), rolled = curve([[0, 0.050], [0.17, 0.060], [0.27, 0.110], [0.40, 0.112], [0.49, 0.107], [0.56, 0.095], [0.615, 0.078], [0.68, 0.050], [0.76, 0.020]]);
const belly = (x, y, z) => { const u = clamp((0.345 - y) / (0.345 - bellyFoot(Math.min(x, 0.72))), 0, 1.12); return z < 1.85 || !u ? 0 : -rolled(Math.min(x, 0.78)) * u ** 2.4 * step(1.85, 1.98, z); };
// ---- the fender's lower half opens towards the door and leaves a dark slot ----
const SLOT = { z: y => mix(-0.541, -0.556, clamp((y - 0.25) / 0.2, 0, 1)), low: 0.236, top: 0.462 };
const vent = (y, z) => z < -0.95 || z > -0.5 ? 0 : 0.034 * step(-0.93, -0.55, z) * step(SLOT.top + 0.006, SLOT.top - 0.022, y) * step(SLOT.low - 0.010, SLOT.low + 0.022, y);
// Where these shapes bend sharply: [height at the start, height at the end] of each step, by z. The net of triangles gets lines there.
const RIM = { brow: () => [0.415, 0.335], lip: z => [lipTop(z) + 0.011, lipTop(z) - 0.007], ventTop: () => [SLOT.top + 0.006, SLOT.top - 0.022], ventFoot: () => [SLOT.low + 0.022, SLOT.low - 0.010] };
const out = (x, y, z, open = true) => z < -1.3 ? nose(x, y, z) : y > 0.5 ? 0 : skirt(y, z) + plate(x, y, z) + (open ? vent(y, z) : 0);

// ---- arches: the sides of the fenders move out until the edge of the opening covers the tyre ----
// r: the edge by the angle round the wheel, 0 = top, + towards the tail: [degrees, radius], measured on photos 00, 01, 02, 04 and 06. The top hides
// the upper edge of the tyre. Two exceptions. Behind the front wheel the photos show 0.28 to 0.30, but a wheel at full lock needs the values below. And
// the top of the front edge stands 6 mm higher and 9 mm further out than on the photos: a steered wheel that springs in came through the fender there.
// room: the liner inside the fender, higher than the edge: the tyre moves up behind the fender. out: how far out the edge stands. wide: how fast the flare ends.
const ARCH = {
  front: { at: [stance.front.z, stance.front.y],
    r: curve([[-135, 0.560], [-120, 0.477], [-110, 0.441], [-101, 0.424], [-92, 0.410], [-83, 0.398], [-74, 0.390], [-65, 0.383], [-55, 0.377], [-45, 0.368], [-34, 0.354], [-22, 0.3410], [-10, 0.3338], [0, 0.3313], [10, 0.3306], [20, 0.3315], [32, 0.3345], [45, 0.338], [60, 0.343], [75, 0.346], [90, 0.348], [105, 0.358], [120, 0.378], [135, 0.41]]),
    room: curve([[-135, 0.560], [-105, 0.440], [-90, 0.415], [-60, 0.396], [-30, 0.386], [0, 0.382], [30, 0.386], [60, 0.392], [85, 0.396], [105, 0.404], [135, 0.436]]),
    out: curve([[-180, 0.902], [-105, 0.902], [-92, 0.903], [-85, 0.904], [-60, 0.908], [-30, 0.918], [0, 0.922], [30, 0.919], [60, 0.910], [90, 0.905], [120, 0.900], [180, 0.898]]), wide: curve([[-180, 0.17], [-105, 0.17], [-70, 0.22], [0, 0.275], [70, 0.275], [105, 0.175], [180, 0.175]]) },
  rear: { at: [stance.rear.z, stance.rear.y],
    r: curve([[-135, 0.500], [-120, 0.433], [-111, 0.404], [-103, 0.386], [-95, 0.373], [-86, 0.364], [-74, 0.358], [-62, 0.353], [-51, 0.347], [-40, 0.337], [-27, 0.319], [-14, 0.301], [-3, 0.2935], [8, 0.2935], [18, 0.300], [28, 0.308], [40, 0.319], [52, 0.331], [64, 0.342], [76, 0.353], [87, 0.363], [98, 0.378], [105, 0.393], [114, 0.420], [120, 0.441], [135, 0.510]]),
    room: curve([[-135, 0.500], [-120, 0.436], [-105, 0.402], [-85, 0.390], [-60, 0.388], [-30, 0.389], [0, 0.390], [30, 0.391], [60, 0.393], [85, 0.400], [105, 0.419], [120, 0.445], [135, 0.510]]),
    out: curve([[-180, 0.901], [-120, 0.901], [-90, 0.906], [-60, 0.914], [-30, 0.921], [0, 0.923], [30, 0.921], [60, 0.914], [90, 0.904], [120, 0.893], [180, 0.892]]), wide: curve([[-180, 0.175], [-105, 0.175], [-70, 0.275], [0, 0.275], [45, 0.24], [80, 0.11], [105, 0.085], [180, 0.085]]) },
};
// swell(which, stock) makes the function that says how far a point moves out; stock(z, y) is the x of the skin without flares and without the lip.
function swell(which, stock) {
  const { at: [cz, cy], r, out, wide } = ARCH[which], rows = []; for (let a = -180; a <= 180; a += 7.5) { const q = clamp(a, -128, 128), t = q * Math.PI / 180, R = r(q), x = stock(cz + R * Math.sin(t), cy + R * Math.cos(t)); rows.push([a, Math.max(0, out(q) - x)]); }
  const amount = curve(rows);
  return (x, y, z) => { const dz = z - cz, dy = y - cy, l = Math.hypot(dz, dy); if (l > 0.70 || x < 0.5) return 0; const a = Math.atan2(dz, dy) * 180 / Math.PI, r0 = Math.max(which === 'rear' ? mix(0.375, 0.35, step(35, 75, a)) : 0.375, r(clamp(a, -128, 128)) + 0.004); return Math.max(0, amount(a)) * (1 - step(r0, r0 + wide(a), l)) * step(0.52, 0.86, x) * step(0.05, 0.25, l); };
}
module.exports = { ramp, out, lip, vent, skirt, belly, APRON, bellyFoot, lipTop, RIM, ARCH, SLOT, swell };
