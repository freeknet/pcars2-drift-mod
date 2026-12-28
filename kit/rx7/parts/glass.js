// Glass of the RX-7: windscreen, side windows with the black corner behind them, rear glass in the tail lid; each with its printed black border,
// the black cowl under the windscreen and the seal along the foot of the side windows. It lies in the openings that body.js leaves.
'use strict';
const S = require('../shape/surface.js'), { panel, CHART, project } = require('../shape/panels.js'), { L, back } = require('../shape/lines.js'), { LEVEL } = require('./body.js'), { Part, evenly } = require('../shape/mesh.js'), { sub, add, cross, unit, step } = require('../shape/maths.js'), { spot } = require('../textures/sheet.js');
const DEEP = -0.0030; // the glass lies this much under the skin

// The line that runs `wide` metres (a number, or a function of the place) inside an open row of legs [[line, wide], ...] from the middle of the car back to the middle.
const REAR = ([x, , z]) => 0.032 + 0.054 * step(0.30, 0.50, x) * (1 - 0.75 * step(1.02, 1.30, z)); // black border of the rear glass: 8 to 9 cm at the front corners, 4 to 5 cm along the sides
function border(legs) {
  const out = [], of = (w, p) => typeof w === 'function' ? w(p) : w; legs.forEach(([l, wide]) => { const e = evenly(l, 0.008, false); e.forEach((p, i) => { const n = S.normal(...p), t = unit(sub(e[Math.min(e.length - 1, i + 1)], e[Math.max(0, i - 1)])); let m = cross(n, t); if (legs.inside && m[0] * (legs.inside[0] - p[0]) + m[1] * (legs.inside[1] - p[1]) + m[2] * (legs.inside[2] - p[2]) < 0) m = m.map(v => -v); if (p[0] === 0) m[0] = 0; out.push(project(add(p, m, of(wide, p)), S.field)); }); });
  const all = legs.map(([l, wide]) => [evenly(l, 0.008, false), wide]), keep = out.filter(p => all.every(([l, wide]) => l.every(q => Math.hypot(...sub(p, q)) > of(wide, q) * 0.985))); keep[0][0] = 0; keep[keep.length - 1][0] = 0;
  return keep;
}
const line = (a, b) => { const n = 24, out = []; for (let i = 0; i <= n; i++) out.push(i === 0 ? a : i === n ? b : project(add(a, sub(b, a), i / n), S.field)); return out.map(p => [0, p[1], p[2]]); }; // along the middle
// The same faces once more, looking inwards: from inside the car the border is black too.
function inwards(p, name) { const d = 0.0008; return { ...p, name, positions: p.positions.map((v, i) => v - p.normals[i] * d), normals: p.normals.map(v => -v), indices: p.indices.flatMap((_, i, a) => i % 3 ? [] : [a[i], a[i + 2], a[i + 1]]) }; }

let lines = null;
function edges() {
  if (lines) return lines; const screen = [[L.glassFoot, 0.030], [L.screenLow, 0.026], [L.screenSide, 0.026], [L.screenTop, 0.022]], rear = [[L.glassRear, REAR]]; screen.inside = [0.1, 1, -0.35]; rear.inside = [0.05, 1.0, 1.33];
  return lines = { screen: border(screen), rear: border(rear) };
}
function build({ detail = 'near' } = {}) {
  const { k, line: step } = LEVEL[detail], h = 0.05 * Math.min(k, 3), E = edges(), out = [], one = (name, material, chart, legs, holes = [], dh = h) => out.push(...panel({ name, material, chart, legs, holes, h: dh, line: step * 1.5, edge: null, lift: DEEP }).both());
  const f = L.glassFoot[0], t = L.screenTop.at(-1), a = E.screen[0], b = E.screen.at(-1), g = L.glassRear, c = E.rear;
  one('WINDSCREEN_BORDER', 'glass_black', 'top', [[L.glassFoot, 'seam'], [L.screenLow, 'seam'], [L.screenSide, 'seam'], [L.screenTop, 'seam'], [line(t, b), 'mid'], [back(E.screen), 'seam'], [line(a, f), 'mid']]);
  one('WINDSCREEN', 'glass', 'top', [[E.screen, 'seam'], [line(b, a), 'mid']]);
  one('REAR_GLASS_BORDER', 'glass_black', 'top', [[g, 'seam'], [line(g.at(-1), c.at(-1)), 'mid'], [back(c), 'seam'], [line(c[0], g[0]), 'mid']]);
  one('REAR_GLASS', 'glass', 'top', [[c, 'seam'], [line(c.at(-1), c[0]), 'mid']]);
  const clear = [[[...L.clear, L.clear[0]], 'seam']];
  one('SIDE_BORDER', 'glass_black', 'flank', [[L.windowFoot, 'seam'], [back(L.windowTop), 'seam']], [clear]);
  one('SIDE_GLASS', 'glass', 'flank', clear);
  if (detail === 'near') out.push(...out.filter(p => p.material === 'glass_black').map(p => inwards(p, p.name.replace(/_(L|R)$/, '_IN_$1'))));
  if (detail !== 'far') {
    // Cowl: black plastic between bonnet and windscreen, a little lower, with a raised lip in front of the glass.
    out.push(...panel({ name: 'COWL', material: 'plastic', chart: 'top', legs: [[L.cowl, 'gap'], [L.screenCowl, 'gap'], [back(L.glassFoot), 'seam'], [line(L.glassFoot[0], L.cowl[0]), 'mid']], h: 0.05 * k, line: step * 1.5, edge: null, lift: -0.009, more: { uvOf: spot('black') } }).both()); if (detail === 'near') out.push(...out.slice(-2).map(p => inwards(p, p.name.replace(/_(L|R)$/, '_IN_$1'))));
    // Air inlet in the cowl: fine ribs across it, one every 12 mm.
    if (detail === 'near') { const P = new Part('COWL_RIBS', 'plastic', { uvOf: spot('trim') }), zAt = (l, x) => { let i = 1; while (i < l.length - 1 && l[i][0] < x) i++; const t = Math.min(1, Math.max(0, (x - l[i - 1][0]) / (l[i][0] - l[i - 1][0] || 1))); return l[i - 1][2] + (l[i][2] - l[i - 1][2]) * t; };
      for (let x = 0.012; x < 0.60; x += 0.012) { const a = zAt(L.cowl, x) + 0.007, b = zAt(L.glassFoot, x) - 0.007; if (b - a < 0.008) continue; const row = [[-0.0018, -0.0095, -0.7], [-0.0013, -0.0050, -0.3], [0.0013, -0.0050, 0.3], [0.0018, -0.0095, 0.7]].map(([dx, d, nx]) => [a, (a + b) / 2, b].map(z => { const p = S.top(x + dx, z), n = S.normal(...p); return P.add(add(p, n, d), unit([n[0] + nx, n[1], n[2]])); })); for (let i = 1; i < row.length; i++) P.strip(row[i - 1], row[i]); } out.push(...P.both()); }
    // Seal along the foot of the side window: a narrow bright strip on black rubber.
    const seal = new Part('WINDOW_SEAL', 'rubber', { uvOf: spot('rubber') }), strip = new Part('WINDOW_STRIP', 'metal', { uvOf: spot('alu') }), foot = evenly(L.windowFoot, step * 2, false), rows = [[], []];
    foot.forEach((p, i) => { const n = S.normal(...p), t = unit(sub(foot[Math.min(foot.length - 1, i + 1)], foot[Math.max(0, i - 1)])), up = unit(cross(t, n)), m = up[1] < 0 ? up.map(v => -v) : up, at = (u, v) => add(add(p, m, u), n, v); rows[0].push([[0.001, -0.006, 0], [0.001, 0.0006, 0.6], [0.0045, 0.0012, 1]].map(([u, v, w]) => strip.add(at(u, v), unit(add(m.map(q => q * (w - 0.8)), n, 1))))); rows[1].push([[0.0045, 0.0012], [0.0085, 0.0008], [0.0105, -0.003]].map(([u, v], j) => seal.add(at(u, v), unit(add(m.map(q => q * j * 0.7), n, 1))))); });
    for (let i = 1; i < foot.length; i++) { strip.strip(rows[0][i - 1], rows[0][i]); seal.strip(rows[1][i - 1], rows[1][i]); } out.push(...strip.both(), ...seal.both());
  }
  void CHART; return out;
}
module.exports = { build };
