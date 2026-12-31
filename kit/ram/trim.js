// The small parts on the outside of the cab: tow mirrors, the five amber lights on the roof, third brake light, aerial, wipers and the
// grille in front of the windscreen. They hang on the surfaces of truck.js, so they fit every cab.
'use strict';
const S = require('../delorean/textures/shapes'), { spot } = require('../delorean/textures/sheet'), sheet = require('./sheet');
const { roundRect, plate, tube, box, loft, curve, frame, chain, move, turn, mirror, range, lerp } = S;
const len = v => Math.hypot(...v), unit = v => v.map(c => c / len(v)), sub = (a, b) => a.map((c, i) => c - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

module.exports = truck => ({ build({ detail }) {
  const d = truck.dims, near = detail === 'near', n = near ? 5 : detail === 'mid' ? 3 : 1, seg = near ? 12 : detail === 'mid' ? 8 : 5, out = [], add = (...a) => { const s = new S.Shape(); s.add(...a); return s; };
  const put = (name, shape, tone, material = 'plastic', more) => out.push(S.part(name, material, shape, { crease: 40, uv: typeof tone === 'function' ? tone : spot(tone), ...more })), both = s => add(s, s.map(mirror));

  // ---- tow mirrors: a tall head on two arms, a flat glass above and a wide-angle glass below ----
  const z = d.front + .88, at = chain(turn('y', -7), move(1.215, 1.515, z)), rim = ([w, h, r], q) => roundRect(w, h, r, n).map(p => at([p[0], p[1], q]));
  const head = [[[.120, .270, .040], -.078], [[.165, .325, .042], -.062], [[.192, .356, .040], -.036], [[.204, .370, .036], .004], [[.206, .372, .035], .040], [[.198, .364, .032], .046], [[.190, .356, .028], .040], [[.188, .354, .027], .026]];
  put('MIRROR_HEADS', both(loft(head.map(([o, q]) => rim(o, q))).solid()), 'glossBlack');
  if (truck.mirrorCaps === 'chrome') put('CAPS', both(loft(head.slice(0, 4).map(([o, q]) => rim(o.map(v => v + .008), q - .004)))), 'chrome', 'metal');
  const pane = (w, h, y, bulge) => loft([[1, 0], [.985, .003], ...(bulge ? [[.7, .006], [.35, .008]] : [])].map(([k, q]) => roundRect(w * k, h * k, .018 * k, n).map(p => at([p[0], p[1] + y, .029 + q])))).solid();
  put('MIRROR_GLASS', both(add(pane(.176, .216, .058, false), pane(.176, .104, -.112, true))), 'mirrorGlass', 'metal');
  if (near) put('MIRROR_BAR', both(box(.180, .008, .006, { bevel: .001, place: chain(move(0, -.055, .031), at) })), 'dark');
  const foot = y => [truck.side(y, z + .02) - .012, y, z + .02], arms = [1.425, 1.49].map(y => tube([foot(y), [1.03, y + .004, z + .008], [1.135, y + .006, z - .004]], .0155, { seg, flat: [1, 1.5], up: [0, 1, 0] }));
  put('MIRROR_ARMS', both(add(...arms, plate(roundRect(.090, .150, .030, n), .020, { bevel: .005, steps: near ? 2 : 1, place: frame([truck.side(1.455, z) - .010, 1.455, z + .02], [0, 0, -1], [0, 1, 0]) }))), 'black');
  const lampAt = chain(turn('y', 180), move(.030, .085, -.070), at);
  put('MIRROR_LAMPS', both(plate(roundRect(.090, .034, .012, n), .014, { bevel: .004, steps: near ? 2 : 1, place: lampAt })), 'ledAmber', 'lamp_amber', { lamp: 'side' });

  // ---- five amber lights on the front of the roof, as every heavy duty has them ----
  const feet = [], lenses = [], glow = [];
  for (const x of [0, .155, -.155, .56, -.56]) {
    const q = d.header + .105 + .085 * (x / truck.topX) ** 2, p = [x, truck.roof(x, q), q], u = unit(sub([x + .01, truck.roof(x + .01, q), q], p)), v = unit(sub([x, truck.roof(x, q - .01), q - .01], p)), w = unit(cross(u, v)), on = frame(p, u, v, w);
    const skin = rows => loft(rows.map(([a, b, h, lean]) => roundRect(a, b, Math.min(a, b) * .42, n + 1).map(o => on([o[0], o[1] - lean, h])))).solid();
    feet.push(skin([[.104, .066, -.006, 0], [.104, .066, .003, 0], [.098, .060, .007, 0]]));
    lenses.push(skin([[.090, .052, .005, 0], [.089, .050, .014, .002], [.080, .042, .024, .005], [.060, .026, .030, .008]]));
    if (near) glow.push(...range(5, i => box(.0022, .040, .0018, { place: chain(move((i - 2) * .014, 0, .0262 - Math.abs(i - 2) * .0022), on) })));
  }
  put('ROOF_LIGHT_FEET', add(...feet), 'dark', 'rubber'); put('ROOF_LIGHTS', add(...lenses), 'ledAmber', 'lamp_amber', { lamp: 'side' });
  if (near) put('ROOF_LIGHT_RIBS', add(...glow), 'amber');

  // ---- third brake light with two white lamps for the bed, under the rear edge of the roof ----
  const y3 = 1.893, tilt = Math.atan2(truck.wall(y3 - .02) - truck.wall(y3 + .02), .04) * 180 / Math.PI, back = chain(turn('x', -tilt), move(0, y3, truck.wall(y3) - .004));
  put('BRAKE_LIGHT_FRAME', plate(roundRect(.420, .046, .014, n), .016, { bevel: .004, steps: near ? 2 : 1, place: back }), 'glossBlack');
  put('BRAKE_LIGHT', plate(roundRect(.200, .024, .006, n), .006, { bevel: .0015, place: chain(move(0, 0, .0145), back) }), 'ledRed', 'lamp_red', { lamp: 'brake' });
  put('BED_LIGHTS', both(plate(roundRect(.070, .024, .006, n), .006, { bevel: .0015, place: chain(move(.148, 0, .0145), back) })), 'lens');

  // ---- aerial, in the colour of the truck ----
  const zf = d.cabRear - .36, fin = [[-.095, 0], [.062, 0], [.070, .040], [.058, .056], [.030, .052], [-.030, .026]], side = k => fin.map(([a, b]) => [k * .017 * (1 - b / .085), truck.roof(0, zf) - .004 + b, zf + a]);
  put('AERIAL', loft([side(-1), side(-.55), side(.55), side(1)]).solid(), sheet.plain, 'paint');

  // ---- wipers, parked at the foot of the windscreen, and the grille in front of it ----
  const up = near ? .016 : .012, lift = (x, t, h = up) => { const p = truck.screen(x, t); return [p[0], p[1] + h * .82, p[2] - h * .57]; }, blades = [], sticks = [];
  for (const [from, to, pivot] of [[.70, .08, .60], [-.02, -.62, -.10]]) {
    blades.push(tube(range(near ? 9 : 4, (i, m) => lift(lerp(from, to, i / (m - 1)), .016, .010)), .0065, { seg: near ? 6 : 4, flat: [1, 1.6] }));
    const mid = (from + to) / 2; sticks.push(tube(curve([lift(pivot, -.022, .016), lift(lerp(pivot, mid, .25), -.012, .024), lift(mid, .016, .022)], near ? 4 : 2), i => lerp(.0095, .006, i), { seg: near ? 8 : 4, flat: [1, .7] }));
    if (near) sticks.push(S.lathe([[-.004, .016], [.018, .016], [.024, .010], [.024, 0]], 14, { place: chain(turn('z', 90), move(...lift(pivot, -.022, .010))) }));
  }
  put('WIPER_BLADES', add(...blades), 'rubber', 'rubber'); put('WIPER_STICKS', add(...sticks), 'black');
  return out;
} });
