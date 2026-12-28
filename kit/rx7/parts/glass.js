// Glass of the RX-7: windscreen, side windows with the black corner behind them, rear glass in the tail lid; each with its printed black border,
// the black cowl under the windscreen, the seal along the foot of the side windows and the one round the windscreen. It lies in the openings that
// body.js leaves. The top of the windscreen, where the white strip is, comes from here too: strip() gives those triangles to ../paint/banner.js.
'use strict';
const S = require('../shape/surface.js'), { panel, CHART, project } = require('../shape/panels.js'), { L, back } = require('../shape/lines.js'), { LEVEL } = require('./body.js'), { Part, evenly } = require('../shape/mesh.js'), { sub, add, cross, unit, step } = require('../shape/maths.js'), { spot } = require('../textures/sheet.js'), { above, cut, bends, turned, upper } = require('../shape/windscreen.js');
const DEEP = -0.0030; // the glass lies this much under the skin

// The line that runs `wide` metres (a number, or a function of the place) inside an open row of legs [[line, wide], ...] from the middle of the car back to the middle.
const REAR = ([x, , z]) => 0.032 + 0.054 * step(0.30, 0.50, x) * (1 - 0.75 * step(1.02, 1.30, z)); // black border of the rear glass: 8 to 9 cm at the front corners, 4 to 5 cm along the sides
function border(legs) {
  const out = [], of = (w, p) => typeof w === 'function' ? w(p) : w; legs.forEach(([l, wide]) => { const e = evenly(l, 0.008, false); e.forEach((p, i) => { const n = S.normal(...p), t = unit(sub(e[Math.min(e.length - 1, i + 1)], e[Math.max(0, i - 1)])); let m = cross(n, t); if (legs.inside && m[0] * (legs.inside[0] - p[0]) + m[1] * (legs.inside[1] - p[1]) + m[2] * (legs.inside[2] - p[2]) < 0) m = m.map(v => -v); if (p[0] === 0) m[0] = 0; out.push(project(add(p, m, of(wide, p)), S.field)); }); });
  const all = legs.map(([l, wide]) => [evenly(l, 0.008, false), wide]), keep = out.filter(p => all.every(([l, wide]) => l.every(q => Math.hypot(...sub(p, q)) > of(wide, q) * 0.985))); keep[0][0] = 0; keep[keep.length - 1][0] = 0;
  return soften(keep);
}
// Two offset lines meet in a sharp corner. The printed border of a real window has round ones, so each point moves towards the middle of its two
// neighbours, a few dozen times. That rounds a corner over some 2 cm and leaves long gentle lines where they are.
function soften(l) {
  let p = evenly(l, 0.005, false).filter((q, i, a) => !i || Math.hypot(...sub(q, a[i - 1])) > 1e-4);
  for (let k = 0; k < 40; k++) p = p.map((q, i) => i === 0 || i === p.length - 1 ? q : q.map((v, a) => (p[i - 1][a] + 2 * v + p[i + 1][a]) / 4));
  return p.map((q, i) => i === 0 || i === p.length - 1 ? q : project(q, S.field));
}
const line = (a, b) => { const n = 24, out = []; for (let i = 0; i <= n; i++) out.push(i === 0 ? a : i === n ? b : project(add(a, sub(b, a), i / n), S.field)); return out.map(p => [0, p[1], p[2]]); }; // along the middle
// The same faces once more, looking inwards: from inside the car the border is black too.
function inwards(p, name) { const d = 0.0008; return { ...p, name, positions: p.positions.map((v, i) => v - p.normals[i] * d), normals: p.normals.map(v => -v), indices: p.indices.flatMap((_, i, a) => i % 3 ? [] : [a[i], a[i + 2], a[i + 1]]) }; }

// Black rubber round the sides and the top of the windscreen, as in photo 01. It reaches from the glass over the groove onto the paint. In the open
// groove the round edge of the roof caught the sun, and there it was, a thin line of light beside the white strip; from some sides one even looked
// through to the road. Its points stand beside those of the paint's edge, so it covers the groove from everywhere, also where few points make corners.
// Each row: metres from the line outwards, metres over the skin, how far the normal leans out.
const RUBBER = { near: [[-0.0042, -0.0034, -1], [-0.0034, -0.0006, -0.8], [-0.0008, 0.0009, 0], [0.0040, 0.0010, 0.2], [0.0060, -0.0006, 1]], mid: [[-0.0045, -0.0036, -1], [-0.0015, 0.0012, 0], [0.0068, -0.0004, 0.6]], far: [[-0.0080, -0.0040, -0.8], [-0.0010, 0.0022, 0], [0.0095, -0.0006, 0.3]] };
function screenSeal(detail, step) {
  const P = new Part('SCREEN_SEAL', 'rubber', { uvOf: spot('rubber') }), l = [[L.screenLow, 'seam', step], ...upper(step, 'seam')].flatMap(([q, , h], i) => evenly(q, h, false).slice(i ? 1 : 0)), rows = RUBBER[detail];
  const net = l.map((p, i) => { const n = S.normal(...p), t = unit(sub(l[Math.min(l.length - 1, i + 1)], l[Math.max(0, i - 1)])); let m = unit(cross(n, t)); if (m[0] * (p[0] - 0.1) + m[1] * (p[1] - 1) + m[2] * (p[2] + 0.35) < 0) m = m.map(v => -v); if (p[0] === 0) m[0] = n[0] = 0;
    return rows.map(([u, v, lean]) => P.add(add(add(p, m, u), n, v), unit(add(n, m, lean)))); });
  for (let i = 1; i < net.length; i++) P.strip(net[i - 1], net[i]); return P.both();
}

let lines = null;
function edges() {
  if (lines) return lines; const screen = [[L.glassFoot, 0.030], [L.screenLow, 0.026], [L.screenSide, 0.026], [L.screenTop, 0.022]], rear = [[L.glassRear, REAR]]; screen.inside = [0.1, 1, -0.35]; rear.inside = [0.05, 1.0, 1.33];
  return lines = { screen: border(screen), rear: border(rear) };
}
function windows({ detail = 'near' } = {}, only = false) {
  const { k, line: step } = LEVEL[detail], tight = { near: 0.006, mid: 0.018 }[detail] || step * 1.5, soft = l => bends(l, step * 1.5, tight), h = 0.05 * Math.min(k, 3), E = edges(), out = [], one = (name, material, chart, legs, holes = [], dh = h) => out.push(...panel({ name, material, chart, legs, holes, h: dh, line: step * 1.5, edge: null, lift: DEEP }).both());
  const f = L.glassFoot[0], t = L.screenTop.at(-1), a = E.screen[0], b = E.screen.at(-1), g = L.glassRear, c = E.rear;
  one('WINDSCREEN_BORDER', 'glass_black', 'top', [[L.glassFoot, 'seam'], [L.screenLow, 'seam', step], ...upper(step, 'seam'), [line(t, b), 'mid'], ...turned(soft(E.screen)), [line(a, f), 'mid']]);
  one('WINDSCREEN', 'glass', 'top', [...soft(E.screen), [line(b, a), 'mid']]);
  const top = []; out.forEach((p, i) => { const [glass, white] = cut(p, above); out[i] = glass; top.push(white); }); if (only) return top; // under the white strip there is no glass
  one('REAR_GLASS_BORDER', 'glass_black', 'top', [[g, 'seam'], [line(g.at(-1), c.at(-1)), 'mid'], ...turned(soft(c)), [line(c[0], g[0]), 'mid']]);
  one('REAR_GLASS', 'glass', 'top', [...soft(c), [line(c.at(-1), c[0]), 'mid']]);
  const clear = soft([...L.clear, L.clear[0]]);
  one('SIDE_BORDER', 'glass_black', 'flank', [[L.windowFoot, 'seam'], [back(L.windowTop), 'seam']], [clear]);
  one('SIDE_GLASS', 'glass', 'flank', clear);
  if (detail === 'near') out.push(...out.filter(p => p.material === 'glass_black').map(p => inwards(p, p.name.replace(/_(L|R)$/, '_IN_$1'))));
  out.push(...screenSeal(detail, step));
  if (detail !== 'far') {
    // Cowl: black plastic between bonnet and windscreen, a little lower, with a raised lip in front of the glass.
    out.push(...panel({ name: 'COWL', material: 'plastic', chart: 'top', legs: [[L.cowl, 'gap'], [L.screenCowl, 'gap'], [back(L.glassFoot), 'seam'], [line(L.glassFoot[0], L.cowl[0]), 'mid']], h: 0.05 * k, line: step * 1.5, edge: null, lift: -0.009, more: { uvOf: spot('black') } }).both()); if (detail === 'near') out.push(...out.slice(-2).map(p => inwards(p, p.name.replace(/_(L|R)$/, '_IN_$1'))));
    // The cowl lies 6 mm lower than the glass. A narrow black step closes the way between them, or one looks through it at the roll cage.
    const step6 = new Part('COWL_STEP', 'glass_black'), low = evenly(L.glassFoot, step * 1.5, false).map((p, i, l) => { const n = S.normal(...p), t = unit(sub(l[Math.min(l.length - 1, i + 1)], l[Math.max(0, i - 1)])), m = unit(cross(n, t)), w = m[2] > 0 ? m.map(v => -v) : m; return [DEEP + 0.0004, -0.0105].map(d => step6.add(add(p, n, d), w)); });
    for (let i = 1; i < low.length; i++) step6.strip(low[i - 1], low[i]); out.push(...step6.both());
    // Air inlet in the cowl: fine ribs across it, one every 12 mm.
    if (detail === 'near') { const P = new Part('COWL_RIBS', 'plastic', { uvOf: spot('trim') }), zAt = (l, x) => { let i = 1; while (i < l.length - 1 && l[i][0] < x) i++; const t = Math.min(1, Math.max(0, (x - l[i - 1][0]) / (l[i][0] - l[i - 1][0] || 1))); return l[i - 1][2] + (l[i][2] - l[i - 1][2]) * t; };
      for (let x = 0.012; x < 0.60; x += 0.012) { const a = zAt(L.cowl, x) + 0.007, b = zAt(L.glassFoot, x) - 0.007; if (b - a < 0.008) continue; const row = [[-0.0018, -0.0095, -0.7], [-0.0013, -0.0050, -0.3], [0.0013, -0.0050, 0.3], [0.0018, -0.0095, 0.7]].map(([dx, d, nx]) => [a, (a + b) / 2, b].map(z => { const p = S.top(x + dx, z), n = S.normal(...p); return P.add(add(p, n, d), unit([n[0] + nx, n[1], n[2]])); })); for (let i = 1; i < row.length; i++) P.strip(row[i - 1], row[i]); } out.push(...P.both()); }
    // Seal along the foot of the side window: a narrow bright strip on black rubber. Both ends are rounded off: over the last centimetre the strip
    // gets narrower and sinks into the skin. A cut end would show that it is hollow.
    const seal = new Part('WINDOW_SEAL', 'rubber', { uvOf: spot('rubber') }), strip = new Part('WINDOW_STRIP', 'metal', { uvOf: spot('alu') }), END = detail === 'near' ? [0, 0.0006, 0.002, 0.0045, 0.0075, 0.010] : [0, 0.003, 0.010], foot = [], rows = [[], []];
    { const all = bends(L.windowFoot, step * 2, detail === 'near' ? 0.007 : 0.02).flatMap(([l, , h], i) => evenly(l, h, false).slice(i ? 1 : 0)), far = q => Math.min(Math.hypot(...sub(q, all[0])), Math.hypot(...sub(q, all.at(-1)))), tip = l => END.map(s => { let i = 1, run = 0; while (i < l.length - 1 && run + Math.hypot(...sub(l[i], l[i - 1])) < s) { run += Math.hypot(...sub(l[i], l[i - 1])); i++; } const d = sub(l[i], l[i - 1]); return add(l[i - 1], d, (s - run) / Math.hypot(...d)); });
      foot.push(...tip(all), ...all.filter(q => far(q) > 0.012), ...tip(back(all)).reverse()); }
    foot.forEach((p, i) => { const n = S.normal(...p), t = unit(sub(foot[Math.min(foot.length - 1, i + 1)], foot[Math.max(0, i - 1)])), up = unit(cross(t, n)), m = up[1] < 0 ? up.map(v => -v) : up, end = Math.min(Math.hypot(...sub(p, foot[0])), Math.hypot(...sub(p, foot.at(-1)))), full = Math.sqrt(1 - (1 - Math.min(1, end / 0.010)) ** 2), out = (i < foot.length / 2 ? -1 : 1) * 1.6 * (1 - full), at = (u, v) => add(add(p, m, 0.0056 + (u - 0.0056) * full), n, v < -0.002 ? v : -0.0035 + (v + 0.0035) * full), lean = v => unit(add(v, t, out)); rows[0].push([[0.001, -0.006, 0], [0.001, 0.0006, 0.6], [0.0045, 0.0012, 1]].map(([u, v, w]) => strip.add(at(u, v), lean(add(m.map(q => q * (w - 0.8)), n, 1))))); rows[1].push([[0.0045, 0.0012], [0.0085, 0.0008], [0.0105, -0.003]].map(([u, v], j) => seal.add(at(u, v), lean(add(m.map(q => q * j * 0.7), n, 1))))); });
    for (let i = 1; i < foot.length; i++) { strip.strip(rows[0][i - 1], rows[0][i]); seal.strip(rows[1][i - 1], rows[1][i]); } out.push(...strip.both(), ...seal.both());
  }
  void CHART; return out;
}
module.exports = { build: ctx => windows(ctx), strip: ctx => windows(ctx, true) };
