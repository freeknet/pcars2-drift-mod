// What every RAM truck of the kit is measured from. A truck is a file in trucks/ with options; this file turns the options into places,
// sizes and the surfaces of the skin. No other module may hold a number that depends on cab, bed or wheelbase: it asks here.
//   const truck = require('./truck').load('Drift_Ram3500')
// Axes as everywhere: metres, x left is plus, y up, z backwards, z 0 halfway between the axles. y 0 is the road under a truck at STOCK
// height. A lowered truck keeps these numbers: the wheels move up into the body by `drop` (truck.hub), and the game moves body and
// driver down by the same amount (GraphicalOffset in the car file). So the driver of the donor always fits the cab.
'use strict';
const fs = require('fs'), path = require('path');
const S = require('../delorean/textures/shapes'), P = require('../boss/panel');
const { lerp, smooth, clamp } = S;
const IN = .0254;

// ---- the choices ----
// Where a cab ends and its doors, seen from the front axle, because the front end is the same for all. Measured on photos of a Mega Cab
// (2019) and moved by the known wheelbases: 8 ft bed: regular 140.5, extended 160.5, crew 169.5 in; 6 ft 4 bed: crew 149.5, mega 160.5.
const CABS = {
  regular: { rear: 2.06, doors: [1.60] },
  extended: { rear: 2.57, doors: [1.68, 2.30] },   // RAM never sold it on the 2019 heavy duty. Small rear doors, as on the 1500 Quad Cab
  crew: { rear: 2.80, doors: [1.68, 2.56] },
  mega: { rear: 3.08, doors: [1.68, 2.62] }
};
const BEDS = { short: { length: 1.78 }, standard: { length: 2.05 }, long: { length: 2.58 } }; // 5 ft 7, 6 ft 4, 8 ft, outside
const WHEELBASE = { 'regular long': 140.5, 'extended long': 160.5, 'extended standard': 140.5, 'crew long': 169.5, 'crew standard': 149.5, 'mega standard': 160.5, 'crew short': 144.5 };
const DEFAULT = { year: 2019, front: 'hd2019', cab: 'crew', bed: 'standard', rear: 'single', drop: 0, engine: 'cummins67', bonnet: 'open', stacks: 2 };

function make(options) {
  const o = { ...DEFAULT, ...options }, cab = CABS[o.cab], bed = BEDS[o.bed], inch = o.wheelbase || WHEELBASE[o.cab + ' ' + o.bed];
  if (!cab || !bed || !inch) throw new Error(`${o.id}: no measures for the cab "${o.cab}" with the bed "${o.bed}"`);
  const base = inch * IN, front = o.frontAxle ?? -base / 2, rear = front + base, dual = o.rear === 'dual';
  const w = { front: { centreX: .885, width: .285, radius: .42, rimRadius: .3048, ...o.wheels?.front }, rear: { centreX: dual ? .925 : .885, width: dual ? .56 : .305, radius: .42, rimRadius: .3048, ...o.wheels?.rear } };
  const stance = { front: { ...w.front, y: w.front.radius, z: front }, rear: { ...w.rear, y: w.rear.radius, z: rear } };
  const hub = { front: [w.front.centreX, w.front.radius + o.drop, front], rear: [w.rear.centreX, w.rear.radius + o.drop, rear] };
  const cabRear = front + cab.rear, bedFront = cabRear + .035, tail = bedFront + bed.length;
  const at = {
    base, front, rear, dual, cabRear, bedFront, tail,
    nose: front - .977,          // foremost point of the front bumper
    bumperRear: tail + .13,      // hindmost point of the rear bumper
    hoodFront: front - .832,     // middle of the front edge of the bonnet
    cowl: front + .33,           // foot of the windscreen, in the middle
    door: front + .615,          // gap between fender and front door
    doors: cab.doors.map(d => front + d), // gaps behind the front and the rear door
    header: front + 1.17,        // top of the windscreen, in the middle
    sill: .475, belt: 1.41, roof: 1.967, rail: 1.445, floor: .63, bedFloor: .93
  };

  // ---- surfaces ----
  // How far the nose stands back, by the distance from the middle.
  const plan = P.spline([[0, 0], [.3, .012], [.5, .035], [.68, .08], [.80, .135], [.90, .22], [.96, .30], [.99, .37], [1.02, .50]]);
  const back = x => plan(Math.min(1.02, Math.abs(x)))[0];
  // Half the width of the body at a height, for fender, doors, cab and bed: one surface from sill to roof.
  const wide = P.spline([[.40, .915], [.47, .952], [.56, .978], [.66, .992], [.80, 1.001], [.98, 1.006], [1.16, 1.001], [1.27, .990], [1.345, .972], [1.40, .947], [1.44, .930], [1.60, .879], [1.80, .808], [1.88, .770], [1.925, .728]]);
  const taper = z => { const d = front - .16 - z; return d <= 0 ? 0 : .032 * (d / .4) ** 2; };                 // in front of the front wheel the fender runs in
  const tuck = z => { const d = z - (tail - .30); return d <= 0 ? 0 : .018 * (d / .3) ** 2; };                 // and so does the bed at the very end
  const side = (y, z) => wide(clamp(y, .40, 1.925))[0] - taper(z) - tuck(z);
  // Fender: the side skin, rounded over the shoulder and in to the gap beside the bonnet. s is the way along the section: up to the
  // shoulder it is the height itself, after that the length round the corner.
  const crownLine = P.spline([[-.95, 1.185], [-.62, 1.232], [-.16, 1.305], [.24, 1.363], [.62, 1.402], [.9, 1.41]]), R = .075, HOOD = .80;
  const crown = z => crownLine(z - front)[0];
  const shoulder = z => crown(z) - R;
  const fender = (z, s) => {
    const s0 = shoulder(z), w0 = side(s0, z); if (s <= s0) return [side(s, z), s, z];
    const a = (s - s0) / R; if (a < Math.PI / 2 * .86) return [w0 - R * (1 - Math.cos(a)), s0 + R * Math.sin(a), z];
    const e = Math.PI / 2 * .86, d = R * (a - e); return [w0 - R * (1 - Math.cos(e)) - d * Math.sin(e), s0 + R * Math.sin(e) + d * Math.cos(e), z]; // straight on, still rising a little
  };
  const gap = (z, x = HOOD) => { let lo = shoulder(z), hi = lo + .6; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; fender(z, m)[0] > x ? lo = m : hi = m; } return lo; }; // the s where the fender reaches x
  // Bonnet: a dome in the middle with a soft edge, falling to the fender. At its front edge it rolls down to the grille.
  const middleLine = P.spline([[-.85, 1.316], [-.56, 1.374], [-.16, 1.435], [.24, 1.482], [.45, 1.50], [.6, 1.51]]), across = P.spline([[0, 1], [.25, .988], [.45, .945], [.53, .885], [.62, .73], [.80, .33], [1, 0]]);
  const hoodEdge = x => at.hoodFront + back(x);
  const hood = (x, z) => {
    const e = fender(z, gap(z))[1] + .002, m = middleLine(z - front)[0], y = e + (m - e) * across(Math.min(1, Math.abs(x) / HOOD))[0], f = clamp(1 - (z - hoodEdge(x)) / .085, 0, 1.2);
    const rise = o.bonnet === 'vented' ? require('./trim-hd2026').dome(x, z - front) : 0;
    return y + rise - .06 * f * f;
  };
  // Cab: windscreen, roof and rear wall. t runs from the foot (0) to the top (1), x across.
  const footX = .905, topX = .745;
  const screen = (x, t) => { // x in the width of the glass at that height
    const half = lerp(footX, topX, t), q = x / half, foot = [at.cowl + .215 * q * q, 1.508 - .055 * q * q], top = [at.header + .085 * q * q, 1.938 - .040 * q * q];
    return [x, lerp(foot[1], top[1], t) + .012 * Math.sin(Math.PI * t), lerp(foot[0], top[0], t) - .018 * Math.sin(Math.PI * t)];
  };
  const wall = y => cabRear - .115 * smooth(1.30, 1.95, y);
  const roof = (x, z) => { const u = clamp((z - at.header) / (wall(1.94) - at.header), 0, 1), c = 1.938 + .030 * Math.sin(Math.PI * clamp(u * .92 + .10, 0, 1)); return c - .040 * (x / topX) ** 2 - .012 * Math.max(0, (Math.abs(x) / topX) ** 6); };
  return { ...o, dims: at, stance, hub, side, fender, gap, shoulder, crown, hood, hoodEdge, screen, wall, roof, back, HOOD, footX, topX };
}
const file = id => path.join(__dirname, 'trucks', id + '.json');
const list = () => fs.readdirSync(path.join(__dirname, 'trucks')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
const load = id => make({ id, ...JSON.parse(fs.readFileSync(file(id), 'utf8')) });
module.exports = { make, load, list, CABS, BEDS, WHEELBASE };
