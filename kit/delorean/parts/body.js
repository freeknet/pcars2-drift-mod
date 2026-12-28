// The body of the DMC-12: bare steel panels with real gaps, silver nose and tail pieces, black bumper bands, sills, spoiler and rub strips, and behind them
// arch liners, floor and dark strips. The skin is a function (../shape/surface.js), the lines on it are in ../shape/lines.js and ../shape/more.js,
// ../shape/panels.js cuts the panels. Glass: glass.js. Lamps and grille: lights.js. Louvres, mirrors and other loose pieces: trim.js.
'use strict';
const S = require('../shape/surface.js'), { panel, backing, EDGE, CHART } = require('../shape/panels.js'), { L, stripTop, stripHeight, back, ends } = require('../shape/lines.js'), { M, cut, over, ahead, behind, bonnetSkin } = require('../shape/more.js'), { Part, evenly } = require('../shape/mesh.js'), U = require('../shape/under.js'), { spot } = require('../textures/sheet.js'), { add, sub, dot, cross, unit, mix } = require('../shape/maths.js');
const LEVEL = { near: { k: 1, line: 0.010, edge: EDGE.near }, mid: { k: 2.0, line: 0.032, edge: EDGE.mid }, far: { k: 4.2, line: 0.085, edge: null } };
const F = L.lampField, T = L.tailField, black = { uvOf: spot('black') };
// The lamp fields are open to the middle of the car, so nose and tail go round them like a C: [from the middle outwards and back to the middle].
const open = l => { let a = l.slice(0, -1); const on = p => p[0] < 1e-6, i = a.findIndex((p, k) => on(p) && !on(a[(k + 1) % a.length])); a = [...a.slice(i), ...a.slice(0, i)]; a = a.slice(0, a.findIndex((p, k) => k > 0 && on(p)) + 1); return a[0][1] > a.at(-1)[1] ? a.reverse() : a; }; // the upper edge comes last
const lampC = open(F), tailC = open(T);
const roofCut = L.roofJoint[0], seamTop = M.tailSeam[0], nT = M.bandFrontTop.at(-1), nL = M.bandFrontLow.at(-1), rT = M.bandRearTop.at(-1), rL = M.bandRearLow.at(-1);

const LONG = { to: p => [p[2], p[0]], from: (u, v, f) => CHART.top.from(v, u, f) }; // seen from above, first coordinate along the car: the points on the creases then stand side by side
// name: chart, size of the triangles, outline, holes. How the kinds of edge look: panels.js.
const PANELS = {
  BONNET: { chart: LONG, h: 0.024, field: bonnetSkin, ridges: M.crease, ridgeStep: 0.016, rows: true, legs: () => [[L.bonnetNose, 'gap'], [L.bonnetSide, 'gap'], [back(L.cowl), 'lip'], [over(L.cowl[0], L.bonnetNose[0]), 'mid']] },
  FENDER: { chart: 'flank', h: 0.015, legs: () => [[L.bonnetSide, 'gap'], [M.cap, 'lip'], [L.doorFront, 'gap'], [back(L.sillFront), 'gap'], [back(L.archFront), 'arch'], [back(M.fenderFoot), 'gap'], [back(M.noseSeam), 'gap']] },
  DOOR: { chart: 'flank', h: 0.015, line: 0.008, legs: () => [[L.doorFront, 'gap'], [L.doorFoot, 'gap'], [back(L.doorRear), 'gap'], [back(L.roofRear), 'gap'], [back(L.roofSide), 'gap'], [cut(L.screenTop, L.roofSide[0], L.screenTop.at(-1)), 'lip'], [back(L.screenSide), 'lip']], holes: () => [[[L.doorWindow, 'lip']], [[M.handle, 'lip', 0.006]]] },
  ROOF: { chart: 'top', h: 0.022, legs: () => [[cut(L.screenTop, L.screenTop[0], L.roofSide[0]), 'lip'], [L.roofSide, 'gap'], [cut(L.roofRear, L.roofRear[0], roofCut), 'gap'], [L.roofJoint, 'gap'], [back(L.deckFront), 'lip'], [over(L.deckFront[0], L.screenTop[0]), 'mid']] },
  QUARTER: { chart: 'flank', h: 0.015, legs: () => [[cut(L.roofRear, roofCut, L.roofRear.at(-1)), 'gap'], [L.doorRear, 'gap'], [L.sillRear, 'gap'], [L.archRear, 'arch'], [M.quarterFoot, 'gap'], [back(M.tailSeam), 'gap'], [cut(L.deckSide, seamTop, L.deckSide.at(-1)), 'lip'], [back(L.roofJoint), 'gap']], holes: () => [[[L.slot, 'lip', 0.007]], [[L.quarterWindow, 'lip']]] },
  NOSE: { material: 'paint', chart: 'noseFan', h: 0.017, deep: 0.0055, legs: () => [[L.bonnetNose, 'gap'], [cut(M.noseSeam, M.noseSeam[0], nT, false), 'gap'], [back(M.bandFrontTop), 'gap'], [ahead(M.bandFrontTop[0], lampC[0]), 'mid'], [lampC, 'lip'], [ahead(lampC.at(-1), L.bonnetNose[0]), 'mid']] },
  NOSE_STRIP: { material: 'paint', chart: 'noseFan', h: 0.014, legs: () => [[M.bandFrontLow, 'gap'], [cut(M.noseSeam, nL, M.noseSeam.at(-1), false), 'gap'], [back(M.stripFrontLow), 'lip'], [ahead(M.stripFrontLow[0], M.bandFrontLow[0]), 'mid']] },
  TAIL: { material: 'paint', chart: 'tailFan', h: 0.017, ridges: M.tailBends, ridgeStep: 0.011, legs: () => [[L.deck, 'lip'], [cut(L.deckSide, L.deckSide[0], seamTop), 'lip'], [cut(M.tailSeam, seamTop, rT, false), 'gap'], [back(M.bandRearTop), 'gap'], [behind(M.bandRearTop[0], tailC[0]), 'mid'], [tailC, 'lip'], [behind(tailC.at(-1), L.deck[0]), 'mid']] },
  TAIL_APRON: { material: 'paint', chart: 'tailFan', h: 0.017, deep: 0.007, legs: () => [[M.bandRearLow, 'gap'], [cut(M.tailSeam, rL, M.tailSeam.at(-1), false), 'gap'], [back(M.apron), 'lip'], [behind(M.apron[0], M.bandRearLow[0]), 'mid']], holes: detail => detail === 'far' ? [] : M.slots.map(l => [[l, 'lip', 0.005]]) },
  // ---- black plastic ----
  BAND_FRONT: { material: 'plastic', more: black, chart: 'nose', h: 0.022, legs: () => [[M.bandFrontTop, 'gap'], [cut(M.noseSeam, nT, nL, false), 'gap'], [back(M.bandFrontLow), 'gap'], [ahead(M.bandFrontLow[0], M.bandFrontTop[0]), 'mid']], holes: detail => detail === 'far' ? [] : [[[M.turn, 'lip', 0.007]]] },
  BAND_REAR: { material: 'plastic', more: black, chart: 'tail', h: 0.022, legs: () => [[M.bandRearTop, 'gap'], [cut(M.tailSeam, rT, rL, false), 'gap'], [back(M.bandRearLow), 'gap'], [behind(M.bandRearLow[0], M.bandRearTop[0]), 'mid']] },
  SPOILER: { material: 'plastic', more: black, chart: 'lipFan', h: 0.024, legs: () => [[M.stripFrontLow, 'seam'], [M.fenderFoot, 'gap'], [back(M.archLip), 'lip'], [back(M.lipFoot), 'lip'], [ahead(M.lipFoot[0], mouthC[0]), 'mid'], [mouthC, 'lip'], [ahead(mouthC.at(-1), M.stripFrontLow[0]), 'mid']] },
  SILL: { material: 'plastic', more: black, chart: 'flank', h: 0.030, legs: () => [[L.sillFront, 'gap'], [L.doorFoot, 'gap'], [L.sillRear, 'gap'], [M.archSillRear, 'lip'], [back(M.sillFoot), 'lip'], [back(M.archSillFront), 'lip']] },
  SKIRT: { material: 'plastic', more: black, chart: 'flank', h: 0.022, legs: () => [[M.quarterFoot, 'gap'], [M.skirtEnd, 'lip'], [back(M.skirtFoot), 'lip'], [back(M.archSkirt), 'lip']] },
};
const mouthC = open(M.mouth);

// ---- rub strips: black rubber, 22 mm high and 11 mm thick, with a slanted upper face, a flat front and closed ends ----
// [start, end, lean of the start, lean of the end]: z at half height, and metres of z per metre of height. At the wheels the upper edge is the longer one,
// at the door the ends follow the gap.
const PIECES = { FRONT_1: [-1.834, -1.7945, 0, 0], FRONT_2: [-1.5785, -1.4865, 0, 0.74], FENDER: [-0.9405, -0.5700, -0.74, -0.31], DOOR_1: [-0.5640, 0.3265, -0.31, 0], DOOR_2: [0.3295, 0.4565, 0, 0], DOOR_3: [0.4595, 0.5890, 0, 0.75], QUARTER: [0.5970, 0.8940, 0.75, 0.78], REAR_1: [1.5240, 1.6640, -0.60, 0], REAR_2: [1.8865, 1.9205, 0, 0] };
const SECTION = [[0, -0.006, [0, 1]], [0, 0.0035, [0, 1]], [-0.0012, 0.0060, [0.5, 0.9]], [-0.0050, 0.0098, [1, 0.55]], [-0.0070, 0.0110, [1, 0.12]], [-0.0187, 0.0106, [1, -0.05]], [-0.0210, 0.0090, [0.7, -0.7]], [-0.0220, 0.0060, [0.1, -1]], [-0.0220, -0.006, [0, -1]]]; // [below the upper edge, out of the skin, normal: outwards and up]
function strip(P, z0, z1, { h = 0.03, out = 1, lean = [0, 0], section = SECTION } = {}) {
  const n = Math.max(1, Math.ceil((z1 - z0) / h)), e = 0.0025, zs = [z0, z0 + e, ...Array.from({ length: n - 1 }, (_, i) => mix(z0, z1, (i + 1) / n)), z1 - e, z1], last = zs.length - 1;
  const rows = zs.map((z, i) => { const edge = i === 0 || i === last ? 0.78 : 1, high = stripHeight(z), slant = mix(...lean, (z - z0) / (z1 - z0)); return section.map(([dy, d, [a, b]]) => { const y = stripTop(z) + dy * high / 0.022, zz = z + slant * (dy + 0.011), p = S.side(zz, y), o = S.normal(...p); return [add(p, o, d > 0 ? d * edge * out : d), unit([a * o[0], a * o[1] + b, a * o[2] + (i === 0 ? -0.8 : i === last ? 0.8 : 0)])]; }); });
  const id = rows.map(r => r.map(([p, m]) => P.add(p, m))); for (let i = 0; i < last; i++) P.strip(id[i], id[i + 1]);
  for (const [i, s] of [[0, -1], [last, 1]]) { const c = rows[i].map(([p]) => P.add(p, [0, 0, s])); for (let k = 1; k < c.length - 1; k++) P.facing(c[0], c[k], c[k + 1]); }
  return P;
}
function strips(detail) {
  const h = { near: 0.03, mid: 0.12, far: 0.5 }[detail], section = detail === 'near' ? SECTION : detail === 'mid' ? SECTION.filter((_, i) => [0, 1, 3, 4, 5, 7, 8].includes(i)) : SECTION.filter((_, i) => [0, 3, 5, 8].includes(i)), P = new Part('STRIP', 'rubber', { uvOf: spot('black') });
  for (const [a, b, ...lean] of Object.values(PIECES)) strip(P, a, b, { h, section, lean });
  return P;
}

// ---- recess for the fingers under the strip: a shallow steel bowl ----
function handle(h) {
  const P = new Part('HANDLE_BOWL', 'steel', { view: 'left' }), l = evenly(M.handle, h, true), c = l.reduce((s, p) => add(s, p, 1 / l.length), [0, 0, 0]), rows = [[1, 0.0025], [0.985, 0.010], [0.93, 0.018], [0.80, 0.0235], [0.55, 0.025], [0, 0.025]].map(([q, d]) => l.map(p => { const k = add(c, sub(p, c), q); return add(k, S.normal(...k), -d); }));
  const id = rows.map((r, i) => r.map((p, j) => { const n = l.length, u = sub(r[(j + 1) % n], r[(j + n - 1) % n]), v = i < rows.length - 1 ? sub(rows[i + 1][j], p) : sub(p, rows[i - 1][j]); let m = unit(cross(u, v)); if (!m.some(Boolean)) m = S.normal(...p); if (dot(m, sub(add(c, S.normal(...c), 0.02), p)) < 0) m = m.map(x => -x); return P.add(p, i === rows.length - 1 ? S.normal(...c) : m); }));
  for (let i = 1; i < id.length; i++) P.strip(id[i - 1], id[i], true); return P;
}

// ---- behind the steel ----
const reversed = (p, name, d = 0) => ({ ...p, name, positions: p.positions.map((v, i) => v - p.normals[i] * d), normals: p.normals.map(v => -v), indices: p.indices.flatMap((_, i, a) => i % 3 ? [] : [a[i], a[i + 2], a[i + 1]]) });
// Dark lining behind roof, pillars and doors: through the glass nobody sees the steel from its inner side.
function lining(k) {
  const out = [], s = 'seam', opt = { material: 'plastic', h: 0.05 * k, line: 0.03 * k, edge: null, lift: -0.0175, more: { uvOf: spot('dash') } }, one = (name, chart, legs, holes = []) => out.push(...panel({ name, chart, legs, holes, ...opt }).both().map(p => reversed(p, p.name)));
  const low = S.side(-0.61, 0.70), belt = Array.from({ length: 40 }, (_, i) => S.side(mix(-0.61, 0.90, i / 39), 0.70)), rear = Array.from({ length: 30 }, (_, i) => S.side(mix(0.90, 1.88, i / 29), 0.70));
  const post = cut(L.doorFront, L.doorFront[0], low);
  one('CABIN_WALL', 'flank', [[L.screenSide, s], [cut(L.screenTop, L.roofSide[0], L.screenTop.at(-1)).slice().reverse(), s], [L.roofSide, s], [L.roofRear.filter(p => p[0] <= roofCut[0] + 1e-9), s], [ends(L.roofJoint, L.roofRear.filter(p => p[0] <= roofCut[0] + 1e-9).at(-1)), s], [back(L.deckSide).filter(p => p[2] < 1.88), s], [[back(L.deckSide).filter(p => p[2] < 1.88).at(-1), S.side(1.88, 0.80), rear.at(-1)], s], [[...rear].reverse(), s], [[...belt].reverse(), s], [back(ends(post, null, belt[0])), s]], [[[L.doorWindow, s]], [[L.slot, s]], [[L.quarterWindow, s]]]);
  one('ROOF_IN', 'top', [[cut(L.screenTop, L.screenTop[0], L.roofSide[0]), s], [L.roofSide, s], [cut(L.roofRear, L.roofRear[0], roofCut), s], [L.roofJoint, s], [back(L.deckFront), s], [over(L.deckFront[0], L.screenTop[0]), 'mid']]);
  // A dark wall from the foot of the windscreen down behind the dashboard.
  const wall = U.dark('FIREWALL'), foot = evenly(L.screenFoot, 0.05 * k, false).map(p => [0, 0.13, 0.42].map((d, i) => wall.add([p[0] * (i ? 0.985 : 0.995), p[1] - 0.006 - d, p[2] + 0.004 + (i ? 0.02 : 0)], [0, 0, 1]))); for (let i = 1; i < foot.length; i++) wall.strip(foot[i], foot[i - 1]); out.push(...wall.both());
  return out;
}
// The narrow dark strip between the edge of an opening and the lining behind it, so that nobody sees the back of a steel edge from inside.
function sills(k) {
  const P = U.dark('GLASS_SILL', 'black');
  for (const [lines, c, closed] of [[[L.doorWindow], [0.70, 0.93, 0.25], true], [[L.quarterWindow], [0.70, 0.90, 1.35], true], [[back(L.screenFoot), L.screenSide, back(L.screenTop)], [0, 1.0, -0.35], false]]) {
    const l = evenly([lines[0][0], ...lines.flatMap(q => q.slice(1))], 0.02 * k, closed), n = l.length, a = [], b = []; if (closed && Math.hypot(...sub(l[0], l.at(-1))) < 1e-6) l.pop();
    l.forEach((p, i) => { const m = S.normal(...p), t = sub(l[closed ? (i + 1) % l.length : Math.min(n - 1, i + 1)], l[closed ? (i + l.length - 1) % l.length : Math.max(0, i - 1)]); let q = unit(cross(m, t)); if (dot(q, sub(c, p)) < 0) q = q.map(v => -v); if (p[0] === 0) q[0] = m[0] = 0; const face = unit(add(q, m, -1)); a.push(P.add(add(add(p, q, 0.012), m, -0.0055), face)); b.push(P.add(add(add(p, q, -0.004), m, -0.0190), face)); });
    P.strip(a, b, closed);
  }
  return P;
}

const cache = new Map();
function shell(detail) {
  if (cache.has(detail)) return cache.get(detail);
  const { k, line, edge } = LEVEL[detail], near = detail === 'near', out = [], kn = near ? 1 : 2.2;
  for (const [name, p] of Object.entries(PANELS)) {
    const make = holes => panel({ name, material: p.material, chart: p.chart, h: p.h * k, line: near && p.line || line, edge, field: detail === 'far' ? undefined : p.field, more: p.more, ridges: near && p.ridges || [], ridgeStep: p.ridgeStep, rows: p.rows, deep: near && p.deep || 0, round: detail === 'far' ? 0.010 : 0.0015, legs: p.legs(), holes }), holes = p.holes ? p.holes(detail) : [], own = detail === 'far' && name === 'DOOR' ? [holes[0]] : holes;
    if (name === 'BONNET' && detail !== 'far') out.push(make([[[M.flap, 'gap', 0.012 * k]]]).export(1), make([]).export(-1), panel({ name: 'FUEL_FLAP', chart: 'top', h: 0.024 * k, line: 0.012 * k, edge, legs: [[M.flap, 'gap']] }).export(1), backing(U.dark('GAPS_FLAP'), M.flap, { h: 0.02 * k }).export(1)); // the flap is on the left only
    else out.push(...make(own).both());
  }
  if (detail !== 'far') { // dark strips behind the gaps
    const gaps = U.dark('GAPS'); for (const l of [L.bonnetNose, L.bonnetSide, L.doorFront, L.doorFoot, L.doorRear, L.roofRear, L.roofSide, L.roofJoint, L.sillFront, L.sillRear, M.noseSeam, M.tailSeam, M.fenderFoot, M.quarterFoot, M.bandFrontTop, M.bandFrontLow, M.stripFrontLow, M.bandRearTop, M.bandRearLow]) backing(gaps, l, { h: near ? 0.02 : 0.07 });
    out.push(...gaps.both(), ...handle(near ? 0.007 : 0.02).both());
    for (const p of U.tub('TURN_TUB', M.turn, { depth: 0.045, dir: [0, 0, 1], h: 0.02 * kn, wallColour: 'black', face: 'black' })) out.push(...p.both());
    M.slots.forEach((l, i) => { for (const p of U.tub('SLOT_TUB_' + (i + 1), l, { depth: 0.030, dir: [0, 0, -1], h: 0.012 * kn, start: 0.010 })) out.push(...p.both()); });
    for (const p of U.tub('SIDE_SLOT', L.slot, { depth: 0.040, h: 0.02 * kn, wallColour: 'black', face: 'dark' })) out.push(...p.both());
    // Behind the rear axle there is no floor: dark inner faces, so that nobody looks out through the tail from below.
    for (const name of ['QUARTER', 'TAIL_APRON', 'BAND_REAR', 'SKIRT']) { const p = PANELS[name]; out.push(...panel({ name: name + '_INSIDE', material: 'plastic', chart: p.chart, h: 0.06 * kn, line: 0.035 * kn, edge: null, lift: -0.008, more: { uvOf: spot('dark') }, legs: p.legs(), holes: p.holes ? p.holes(detail) : [] }).both().map(q => reversed(q, q.name))); }
    out.push(...lining(near ? 1 : 2), ...sills(near ? 1 : 2.5).both());
  }
  out.push(...strips(detail).both()); const liner = U.arches(detail).both(); out.push(...liner, ...U.floor(detail).flatMap(p => p.both())); if (detail !== 'far') out.push(...liner.map(p => reversed(p, p.name.replace('LINER', 'BACK'), 0.002)));
  cache.set(detail, out); return out;
}
function build({ detail = 'near' } = {}) { return shell(detail); }
module.exports = { build, PANELS, LEVEL, strip, SECTION, lampC, tailC, mouthC };
