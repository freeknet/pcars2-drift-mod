// The painted shell of the RX-7 with its kit: bonnet, bumpers, fenders, doors, roof and quarters, tail lid, tail panel, skirts, aprons; behind it
// wheel arch liners, floor and ducts. The smooth skin is a function (../shape/surface.js), the panel lines lie on it (../shape/lines.js) and
// ../shape/panels.js cuts it into panels with real gaps. Glass: glass.js. Lamps, wing, mirrors and small parts: lights.js and trim.js.
'use strict';
const S = require('../shape/surface.js'), { panel, backing, project, EDGE } = require('../shape/panels.js'), SCOOP = require('../shape/scoop.js'), { L, RIDGES, STRIPS, VIEW_BORDER, back, straight, side } = require('../shape/lines.js'), { spot } = require('../textures/sheet.js'), { Part, evenly } = require('../shape/mesh.js'), U = require('../shape/under.js'), { add, sub, dot, cross, unit, step } = require('../shape/maths.js'), { turned, upper } = require('../shape/windscreen.js');
const middle = (a, b, at) => Array.from({ length: 61 }, (_, i) => i && i < 60 ? at(i / 60) : i ? b : a); // line along the middle of the car
const over = (a, b) => middle(a, b, t => S.top(0, a[2] + (b[2] - a[2]) * t)), ahead = (a, b) => middle(a, b, t => S.front(0, a[1] + (b[1] - a[1]) * t)), behind = (a, b) => middle(a, b, t => S.rear(0, a[1] + (b[1] - a[1]) * t));
const LEVEL = { near: { k: 1, line: 0.013, rim: 0.013, edge: EDGE.near }, mid: { k: 1.9, line: 0.040, rim: 0.040, edge: EDGE.mid }, far: { k: 3.7, line: 0.09, rim: 0.05, edge: null } };

const PANELS = {
  BONNET: { chart: 'top', h: 0.026, legs: () => [[L.bonnetNose, 'gap'], [L.lidInner, 'gap'], [L.bonnetSide, 'gap'], [back(L.cowl), 'gap'], [over(L.cowl[0], L.bonnetNose[0]), 'mid']] },
  FENDER_FRONT: { chart: 'flank', h: 0.023, ridges: RIDGES.fender, legs: () => [[L.bonnetSide, 'gap'], [L.screenCowl, 'gap'], [L.screenLow, 'gap'], [L.pillarSeam, 'gap'], [L.doorUpper, 'gap'], [L.slotTop, 'seam'], [L.slotEdge, 'lip'], [L.slotFoot, 'seam'], [L.doorLower, 'gap'], [L.skirtSeam, 'gap'], [back(L.archFender), 'arch'], [back(L.fenderFoot), 'gap'], [back(L.bumperFender), 'gap'], [back(L.lidOuter), 'gap']] },
  DOOR: { chart: 'flank', h: 0.03, field: S.closed, legs: () => [[L.windowFoot, 'gap'], [back(L.doorFoot), 'gap'], [back(L.doorFront), 'gap']] },
  SHELL: { chart: 'flank', h: 0.028, legs: (rim, line) => [[L.pillarSeam, 'gap'], [L.windowTop, 'gap'], [back(L.doorFoot), 'gap'], [L.skirtSeam, 'gap'], [L.archSkirt, 'arch'], [L.skirtFoot, 'lip'], [L.archRear, 'arch'], [back(L.apronSeam), 'gap'], [back(L.tailCorner), 'gap'], [back(L.tailSeam), 'gap'], [back(L.lidFrontEdge), 'gap'], [over(L.lidFrontEdge[0], L.screenTop.at(-1)), 'mid'], ...turned(upper(line, 'gap'))] },
  APRON: { chart: 'tail', h: 0.022, deep: 0.006, ridges: RIDGES.apron, strips: STRIPS.apron, rows: true, legs: () => [[L.apronSeam, 'gap'], [L.archApron, 'arch'], [L.apronFoot, 'lip'], [L.apronShelf, 'seam'], [L.apronEnd, 'lip'], [back(L.bellyCrease), 'seam'], [back(L.tailCrease), 'seam']] },
  HATCH: { chart: 'top', h: 0.024, legs: () => [[L.lidFrontEdge, 'gap'], [L.lidRearEdge, 'gap'], [over(L.lidRearEdge.at(-1), L.glassRear.at(-1)), 'mid'], [back(L.glassRear), 'gap'], [over(L.glassRear[0], L.lidFrontEdge[0]), 'mid']] },
  TAIL_PANEL: { chart: 'lamps', h: 0.026, strips: STRIPS.tail, far: (x, y, z) => S.field(x, y, z) + 0.026 * step(0.60, 0.625, y) * step(0.772, 0.755, y) * step(0.76, 0.72, x), // from far away the lamps are coarse, so the skin behind them steps back
    holes: (rim, detail) => detail === 'far' ? [] : [[[require('./lights.js').WINDOW(), 'seam', detail === 'mid' ? 0.013 : undefined]]], // for the lamp housings
    legs: () => [[L.lidRearEdge, 'gap'], [behind(L.lidRearEdge.at(-1), L.shelf[0]), 'mid'], [L.shelf, 'seam'], [back(L.tailCorner), 'gap'], [back(L.tailSeam), 'gap']] },
  BUMPER_REAR: { chart: 'tail', h: 0.022, ridges: RIDGES.bumper, strips: STRIPS.bumper, legs: () => [[L.shelf, 'seam'], [L.tailCrease, 'seam'], [L.bellyCrease, 'seam'], [L.bumperFoot, 'lip'], [behind(L.bumperFoot.at(-1), L.shelf[0]), 'mid']] },
  BUMPER_FRONT: { chart: 'nose', h: 0.018, ridges: RIDGES.nose, rows: true, legs: rim => [[L.bonnetNose, 'gap'], [back(L.lidFront), 'gap'], [L.bumperFender, 'gap'], [L.fenderFoot, 'gap'], [back(L.archBumper), 'arch'], [back(L.lipFoot), 'lip'], [ahead(L.lipFoot[0], L.mouth.at(-1)), 'mid'], [back(L.mouth), 'seam', rim], [ahead(L.mouth[0], L.bonnetNose[0]), 'mid']], holes: rim => [[[L.scoop, 'seam', rim]]] },
};
// Dark lining a little behind the paint round the cabin: through the glass nobody sees the outside skin from behind.
const reversed = (p, name, d = 0) => ({ ...p, name, positions: p.positions.map((v, i) => v - p.normals[i] * d), normals: p.normals.map(v => -v), indices: p.indices.flatMap((_, i, a) => i % 3 ? [] : [a[i], a[i + 2], a[i + 1]]) });
function lining(k) {
  const doorTop = L.windowTop.at(-1), deckEnd = L.lidFrontEdge.at(-1), low = side([[-0.34, 0.66], [0.2, 0.68], [0.79, 0.72]]), roof = over(L.lidFrontEdge[0], L.screenTop.at(-1)), out = [], s = 'seam';
  const one = (name, chart, legs, lift = -0.0175) => out.push(...panel({ name, material: 'plastic', chart, h: 0.055 * k, line: 0.035 * k, edge: null, lift, more: { uvOf: spot('dark') }, legs }).both().map(p => reversed(p, p.name)));
  one('SHELL_IN', 'flank', [[L.windowTop, s], [straight(doorTop, deckEnd), s], [back(L.lidFrontEdge), s], [roof, 'mid'], [back(L.screenTop), s], [back(L.screenSide), s], [L.pillarSeam, s]]);
  one('DOOR_IN', 'flank', [[L.windowFoot, s], [straight(L.windowFoot.at(-1), low.at(-1)), s], [back(low), s], [straight(low[0], L.windowFoot[0]), s]]);
  // A dark wall from the foot of the windscreen down behind the dashboard: nobody looks past it to the inside of the nose.
  const wall = new Part('FIREWALL', 'plastic', { uvOf: spot('dark') }), foot = evenly([...L.glassFoot, ...L.screenLow.slice(1)], 0.05 * k, false).map(p => [0, 0.3].map(d => wall.add([p[0] * 0.992, p[1] - 0.001 - d, p[2] + 0.005], [0, 0, 1])));
  for (let i = 1; i < foot.length; i++) wall.strip(foot[i], foot[i - 1]); out.push(...wall.both());
  // Between this lining and the glass: a narrow dark strip, so that nobody inside sees the painted edges of the openings.
  const sill = new Part('GLASS_SILL', 'plastic', { uvOf: spot('dark') });
  for (const [lines, c] of [[[L.glassRear], [0.05, 1, 1.33]], [[L.screenSide, L.screenTop], [0.1, 1, -0.35]], [[L.windowTop], [0.75, 0.9, 0.2]], [[L.windowFoot], [0.75, 1.1, 0.2]]]) {
    const l = evenly([lines[0][0], ...lines.flatMap(q => q.slice(1))], 0.03 * k, false), a = [], b = [];
    l.forEach((p, i) => { const n = S.normal(...p), t = sub(l[Math.min(l.length - 1, i + 1)], l[Math.max(0, i - 1)]); let m = unit(cross(n, t)); if (dot(m, sub(c, p)) < 0) m = m.map(v => -v); if (p[0] === 0) m[0] = n[0] = 0; const face = unit(add(m, n, -1)); a.push(sill.add(add(add(p, m, 0.010), n, -0.0045), face)); b.push(sill.add(add(add(p, m, -0.003), n, -0.0185), face)); });
    sill.strip(a, b);
  }
  out.push(...sill.both());
  for (const [name, of] of [['HATCH_IN', PANELS.HATCH], ['TAIL_IN', PANELS.TAIL_PANEL]]) one(name, of.chart, of.legs().map(([l, kind]) => [l, kind === 'mid' ? kind : s]), name === 'TAIL_IN' ? -0.030 : undefined); return out; // deeper behind the tail: its few big triangles cut across the hollow over the bumper
}
const cache = new Map();
function shell(detail) {
  if (cache.has(detail)) return cache.get(detail);
  const { k, line, rim, edge } = LEVEL[detail], out = [];
  for (const [name, p] of Object.entries(PANELS)) {
    const bends = p.ridges || [], ridges = detail === 'near' ? bends : detail === 'mid' ? [...bends, ...(name === 'SHELL' ? RIDGES.skirt : []), ...(VIEW_BORDER[name] ? [VIEW_BORDER[name]] : [])] : name === 'BUMPER_FRONT' ? [bends[3], bends[8], bends[10]] : name === 'SHELL' ? [RIDGES.skirt[0], RIDGES.skirt[2]] : name === 'APRON' ? [bends[0], STRIPS.apron[1].line] : [];
    const make = holes => panel({ name, chart: p.chart, h: p.h * k, line, edge, field: detail === 'far' && p.far || p.field, ridges, strips: detail === 'far' ? [] : p.strips, rows: p.rows, deep: p.deep, ridgeStep: { near: p.h * 0.62, mid: p.h, far: 0.07 }[detail], round: detail === 'far' ? 0.012 : 0.0015, legs: p.legs(rim, line), holes }), holes = p.holes ? p.holes(rim, detail) : [];
    if (name === 'SHELL' && detail !== 'far') out.push(make([[[L.fuelFlap, 'gap']]]).export(1), make([]).export(-1), panel({ name: 'FUEL_FLAP', chart: 'flank', h: 0.03 * k, line: line * 0.8, edge, legs: [[L.fuelFlap, 'gap']] }).export(1), backing(U.dark('GAPS_FLAP'), L.fuelFlap, { h: 0.02 * k }).export(1)); // the flap is on the left only
    else out.push(...make(holes).both());
  }
  for (const inside of detail === 'far' ? [false] : [false, true]) out.push(U.shelf('left', detail, inside).export(1), U.shelf('right', detail, inside).export(-1));
  if (detail !== 'far') { // dark strips behind the gaps, and the piece of body behind the slot
    const gaps = U.dark('GAPS'); for (const l of [L.bonnetNose, L.bonnetSide, L.bumperFender, L.fenderFoot, L.pillarSeam, L.doorUpper, L.doorLower, L.doorFoot, L.skirtSeam, L.lidFrontEdge, L.lidRearEdge, L.tailSeam, L.tailCorner, L.apronSeam, L.windowTop, L.windowFoot]) backing(gaps, l, { h: detail === 'near' ? 0.03 : 0.07 });
    const open = U.dark('GAPS_LAMP'); backing(open, L.doorSlot, { field: S.closed }); for (const l of [L.lidInner, L.lidOuter, L.lidFront]) backing(open, l, { h: detail === 'near' ? 0.02 : 0.07 }); out.push(...gaps.both(), ...open.both()); // black round the open headlights
  }
  out.push(...slot(detail === 'far' ? 0.06 : 0.018)); const arches = U.arches(detail).both(); out.push(...arches, ...U.floor(L, detail).both(), ...U.apronFloor(L, detail).flatMap(p => p.both()));
  if (detail !== 'far') out.push(...arches.map(p => reversed(p, p.name.replace('LINER', 'BACK'), 0.002)), ...lining(detail === 'near' ? 1 : 2));
  for (const name of ['MOUTH', 'SCOOP']) out.push(...SCOOP.funnel(name, rim, p => project(p, S.field), detail).both()); // the two deep openings of the front bumper, with their grilles
  const h = detail === 'far' ? 0.05 : 0.025; out.push(...U.grille('INTAKE_FACE', L.intake, { h }).both(), ...U.grille('INTAKE_SIDE_FACE', L.sideIntake, { h, mid: 0.6, more: 0.2 }).both());
  const lid = evenly([...L.lidInner.slice(0, -1), ...L.lidOuter.slice(0, -1), ...L.lidFront.slice(0, -1)], detail === 'near' ? 0.02 : 0.05); out.push(...U.tub('LAMP_TUB', lid, { h: detail === 'near' ? 0.025 : 0.07 }).flatMap(p => p.both()));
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
  if (h < 0.03) { const F = U.dark('SLOT_FINS', 'black'), ys = door.map(p => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), at = y => { let b = door[0]; for (const p of door) if (Math.abs(p[1] - y) < Math.abs(b[1] - y)) b = p; return Math.min(b[2] - 0.0045 - 0.004, edge(y) + 0.014); }; // slanting fins across the opening
    for (let y = y0 + 0.022; y < y1 - 0.016; y += 0.021) { const a = edge(y) - 0.012, b = at(y) + 0.002, row = (dy, d, n) => [a, (a + b) / 2, b].map(z => F.add(skin(z, y + dy, d), n)); F.strip(row(-0.0014, -0.0040, [1, 0, 0]), row(0.0014, -0.0036, [1, 0, 0])); F.strip(row(0.0014, -0.0036, [0.5, 0.8660254, 0]), row(0.0085, -0.0136, [0.5, 0.8660254, 0])); }
    return [...P.both(), ...B.both(), ...F.both()]; }
  return [...P.both(), ...B.both()];
}
const unitOf = (a, b) => { const c = add(a, b), l = Math.hypot(...c); return c.map(v => v / l); };
function build({ detail = 'near' } = {}) { return shell(detail); }
module.exports = { build, PANELS, LEVEL };
