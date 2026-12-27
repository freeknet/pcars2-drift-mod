// The painted shell of the RX-7 with its kit: bonnet, bumpers, fenders, doors, roof and quarters, tail lid, tail panel, skirts, aprons; behind it
// wheel arch liners, floor and ducts. The smooth skin is a function (../shape/surface.js), the panel lines lie on it (../shape/lines.js) and
// ../shape/panels.js cuts it into panels with real gaps. Glass: glass.js. Lamps, wing, mirrors and small parts: lights.js and trim.js.
'use strict';
const S = require('../shape/surface.js'), { panel, backing, EDGE } = require('../shape/panels.js'), { L, RIDGES, back, straight, side } = require('../shape/lines.js'), { spot } = require('../textures/sheet.js'), { Part, evenly } = require('../shape/mesh.js'), U = require('../shape/under.js'), { add, step } = require('../shape/maths.js');
const middle = (a, b, at) => Array.from({ length: 61 }, (_, i) => i && i < 60 ? at(i / 60) : i ? b : a); // line along the middle of the car
const over = (a, b) => middle(a, b, t => S.top(0, a[2] + (b[2] - a[2]) * t)), ahead = (a, b) => middle(a, b, t => S.front(0, a[1] + (b[1] - a[1]) * t)), behind = (a, b) => middle(a, b, t => S.rear(0, a[1] + (b[1] - a[1]) * t));
const LEVEL = { near: { k: 1, line: 0.013, edge: EDGE.near }, mid: { k: 1.9, line: 0.040, edge: EDGE.mid }, far: { k: 3.7, line: 0.09, edge: null } };

const PANELS = {
  BONNET: { chart: 'top', h: 0.026, legs: () => [[L.bonnetNose, 'gap'], [L.lidInner, 'gap'], [L.bonnetSide, 'gap'], [back(L.cowl), 'gap'], [over(L.cowl[0], L.bonnetNose[0]), 'mid']] },
  FENDER_FRONT: { chart: 'flank', h: 0.023, ridges: RIDGES.fender, legs: () => [[L.bonnetSide, 'gap'], [L.screenCowl, 'gap'], [L.screenLow, 'gap'], [L.pillarSeam, 'gap'], [L.doorUpper, 'gap'], [L.slotTop, 'seam'], [L.slotEdge, 'lip'], [L.slotFoot, 'seam'], [L.doorLower, 'gap'], [L.skirtSeam, 'gap'], [back(L.archFender), 'arch'], [back(L.bumperFenderLow), 'gap'], [back(L.bumperFender), 'gap'], [back(L.lidOuter), 'gap']] },
  DOOR: { chart: 'flank', h: 0.03, field: S.closed, legs: () => [[L.windowFoot, 'gap'], [back(L.doorFoot), 'gap'], [back(L.doorFront), 'gap']] },
  SHELL: { chart: 'flank', h: 0.028, legs: () => [[L.pillarSeam, 'gap'], [L.windowTop, 'gap'], [back(L.doorFoot), 'gap'], [L.skirtSeam, 'gap'], [L.archSkirt, 'arch'], [L.skirtFoot, 'lip'], [L.archRear, 'arch'], [back(L.apronSeam), 'gap'], [back(L.tailCorner), 'gap'], [back(L.tailSeam), 'gap'], [back(L.lidFrontEdge), 'gap'], [over(L.lidFrontEdge[0], L.screenTop.at(-1)), 'mid'], [back(L.screenTop), 'gap'], [back(L.screenSide), 'gap']] },
  APRON: { chart: 'tail', h: 0.022, ridges: RIDGES.apron, rows: true, legs: () => [[L.apronSeam, 'gap'], [L.archApron, 'arch'], [L.apronFoot, 'lip'], [L.apronShelf, 'seam'], [L.apronEnd, 'lip'], [back(L.bumperTurn), 'gap'], [back(L.bumperRear), 'gap']] },
  HATCH: { chart: 'top', h: 0.024, legs: () => [[L.lidFrontEdge, 'gap'], [L.lidRearEdge, 'gap'], [over(L.lidRearEdge.at(-1), L.glassRear.at(-1)), 'mid'], [back(L.glassRear), 'gap'], [over(L.glassRear[0], L.lidFrontEdge[0]), 'mid']] },
  TAIL_PANEL: { chart: 'lamps', h: 0.026, far: (x, y, z) => S.field(x, y, z) + 0.014 * step(0.60, 0.625, y) * step(0.772, 0.755, y) * step(0.76, 0.72, x), // from far away the lamps are coarse, so the skin behind them steps back
    legs: () => [[L.lidRearEdge, 'gap'], [behind(L.lidRearEdge.at(-1), L.shelf[0]), 'mid'], [L.shelf, 'gap'], [back(L.tailCorner), 'gap'], [back(L.tailSeam), 'gap']] },
  BUMPER_REAR: { chart: 'tail', h: 0.022, ridges: RIDGES.bumper, legs: () => [[L.shelf, 'gap'], [L.bumperRear, 'gap'], [L.bumperTurn, 'gap'], [L.bumperFoot, 'lip'], [behind(L.bumperFoot.at(-1), L.shelf[0]), 'mid']] },
  BUMPER_FRONT: { chart: 'nose', h: 0.018, ridges: RIDGES.nose, legs: () => [[L.bonnetNose, 'gap'], [back(L.lidFront), 'gap'], [L.bumperFender, 'gap'], [L.bumperFenderLow, 'gap'], [back(L.archBumper), 'arch'], [back(L.lipFoot), 'lip'], [ahead(L.lipFoot[0], L.intake.at(-1)), 'mid'], [back(L.intake), 'lip'], [ahead(L.intake[0], L.bonnetNose[0]), 'mid']], holes: () => [[[[...L.sideIntake, L.sideIntake[0]], 'lip']]] },
};
// Dark lining a little behind the paint round the cabin: through the glass nobody sees the outside skin from behind.
const reversed = (p, name, d = 0) => ({ ...p, name, positions: p.positions.map((v, i) => v - p.normals[i] * d), normals: p.normals.map(v => -v), indices: p.indices.flatMap((_, i, a) => i % 3 ? [] : [a[i], a[i + 2], a[i + 1]]) });
function lining(k) {
  const doorTop = L.windowTop.at(-1), deckEnd = L.lidFrontEdge.at(-1), low = side([[-0.34, 0.66], [0.2, 0.68], [0.79, 0.72]]), roof = over(L.lidFrontEdge[0], L.screenTop.at(-1)), out = [], s = 'seam';
  const one = (name, chart, legs) => out.push(...panel({ name, material: 'plastic', chart, h: 0.055 * k, line: 0.035 * k, edge: null, lift: -0.0175, more: { uvOf: spot('dark') }, legs }).both().map(p => reversed(p, p.name)));
  one('SHELL_IN', 'flank', [[L.windowTop, s], [straight(doorTop, deckEnd), s], [back(L.lidFrontEdge), s], [roof, 'mid'], [back(L.screenTop), s], [back(L.screenSide), s], [L.pillarSeam, s]]);
  one('DOOR_IN', 'flank', [[L.windowFoot, s], [straight(L.windowFoot.at(-1), low.at(-1)), s], [back(low), s], [straight(low[0], L.windowFoot[0]), s]]);
  // A dark wall from the foot of the windscreen down behind the dashboard: nobody looks past it to the inside of the nose.
  const wall = new Part('FIREWALL', 'plastic', { uvOf: spot('dark') }), foot = evenly([...L.glassFoot, ...L.screenLow.slice(1)], 0.05 * k, false).map(p => [0, 0.3].map(d => wall.add([p[0], p[1] - 0.001 - d, p[2]], [0, 0, 1])));
  for (let i = 1; i < foot.length; i++) wall.strip(foot[i], foot[i - 1]); out.push(...wall.both());
  for (const [name, of] of [['HATCH_IN', PANELS.HATCH], ['TAIL_IN', PANELS.TAIL_PANEL]]) one(name, of.chart, of.legs().map(([l, kind]) => [l, kind === 'mid' ? kind : s])); return out;
}
const cache = new Map();
function shell(detail) {
  if (cache.has(detail)) return cache.get(detail);
  const { k, line, edge } = LEVEL[detail], out = [];
  for (const [name, p] of Object.entries(PANELS)) {
    const bends = p.ridges || [], ridges = detail === 'near' ? bends : detail === 'mid' ? [...bends, ...(name === 'SHELL' ? RIDGES.skirt : [])] : name === 'BUMPER_FRONT' ? [bends[0], bends[4], bends[5], bends[9]] : name === 'SHELL' ? [RIDGES.skirt[0], RIDGES.skirt[2]] : name === 'APRON' ? [bends[0], bends[6]] : [];
    const make = holes => panel({ name, chart: p.chart, h: p.h * k, line, edge, field: detail === 'far' && p.far || p.field, ridges, rows: p.rows, ridgeStep: { near: p.h * 0.62, mid: p.h, far: 0.07 }[detail], legs: p.legs(), holes }), holes = p.holes ? p.holes() : [];
    if (name === 'SHELL' && detail !== 'far') out.push(make([[[L.fuelFlap, 'gap']]]).export(1), make([]).export(-1), panel({ name: 'FUEL_FLAP', chart: 'flank', h: 0.03 * k, line: line * 0.8, edge, legs: [[L.fuelFlap, 'gap']] }).export(1), backing(U.dark('GAPS_FLAP'), L.fuelFlap, { h: 0.02 * k }).export(1)); // the flap is on the left only
    else out.push(...make(holes).both());
  }
  out.push(U.shelf('left', detail).export(1), U.shelf('right', detail).export(-1));
  if (detail !== 'far') { // dark strips behind the gaps, and the piece of body behind the slot
    const gaps = U.dark('GAPS'); for (const l of [L.bonnetNose, L.lidInner, L.lidOuter, L.lidFront, L.bonnetSide, L.bumperFender, L.bumperFenderLow, L.pillarSeam, L.doorUpper, L.doorLower, L.doorFoot, L.skirtSeam, L.lidFrontEdge, L.lidRearEdge, L.tailSeam, L.tailCorner, L.shelf, L.bumperRear, L.bumperTurn, L.apronSeam, L.windowTop, L.windowFoot]) backing(gaps, l, { h: detail === 'near' ? 0.03 : 0.07, half: l === L.bumperTurn ? 0.005 : 0.011 });
    backing(gaps, L.doorSlot, { field: S.closed }); out.push(...gaps.both());
  }
  out.push(...slot(detail === 'far' ? 0.06 : 0.018)); const arches = U.arches(detail).both(); out.push(...arches, ...U.floor(L, detail).both());
  if (detail !== 'far') out.push(...arches.map(p => reversed(p, p.name.replace('LINER', 'BACK'), 0.002)), ...lining(detail === 'near' ? 1 : 2));
  const h = detail === 'far' ? 0.09 : 0.025; out.push(...U.duct('INTAKE', L.intake, { closed: false, depth: 0.05, h }).flatMap(p => p.both()), ...U.duct('INTAKE_SIDE', L.sideIntake, { depth: 0.03, h }).flatMap(p => p.both()));
  const lid = evenly([...L.lidInner.slice(0, -1), ...L.lidOuter.slice(0, -1), ...L.lidFront.slice(0, -1)], detail === 'near' ? 0.02 : 0.05); out.push(...U.duct('LAMP_TUB', lid, { dir: [0, -1, 0], depth: 0.05, face: 'dark', h: detail === 'near' ? 0.025 : 0.07 }).flatMap(p => p.both()));
  cache.set(detail, out); return out;
}
// Behind the open end of the fender: a painted strip next to the door, black further in.
function slot(h) {
  const P = new Part('SLOT_STRIP', 'paint'), B = U.dark('SLOT_DARK'), rows = [], black = [], skin = (z, y, d) => { const p = S.hit([1.15, y, z], [-1, 0, 0], 1.2, S.closed); return add(p, S.normal(...p, 0.0015, S.closed), d); };
  const door = evenly(L.doorSlot, h, false), edge = y => { let b = L.slotEdge[0]; for (const p of L.slotEdge) if (Math.abs(p[1] - y) < Math.abs(b[1] - y)) b = p; return b[2]; };
  door.forEach(q => { const y = q[1], z1 = q[2] - 0.0045, z0 = Math.min(z1 - 0.004, edge(y) + 0.014), N = z => { const p = skin(z, y, 0); return S.normal(...p, 0.0015, S.closed); };
    rows.push([P.add(skin(z1 + 0.002, y, -0.012), [0, 0, 1]), P.add(skin(z1 + 0.002, y, -0.003), unitOf(N(z1), [0, 0, 1])), P.add(skin(z1, y, 0), N(z1)), P.add(skin(z0, y, 0), N(z0)), P.add(skin(z0 - 0.002, y, -0.003), unitOf(N(z0), [0, 0, -1])), P.add(skin(z0 - 0.002, y, -0.020), [0, 0, -1])]);
    black.push([B.add(skin(z0 + 0.004, y, -0.014), [1, 0, 0]), B.add(skin(edge(y) - 0.045, y, -0.014), [1, 0, 0])]); });
  for (let i = 1; i < rows.length; i++) { P.strip(rows[i - 1], rows[i]); B.strip(black[i - 1], black[i]); }
  return [...P.both(), ...B.both()];
}
const unitOf = (a, b) => { const c = add(a, b), l = Math.hypot(...c); return c.map(v => v / l); };
function build({ detail = 'near' } = {}) { return shell(detail); }
module.exports = { build, PANELS, LEVEL };
