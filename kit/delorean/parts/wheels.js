// Part III steel wheels with a rolled red lip, full chrome domes and wide whitewalls.
// Part format: kit/CONTRACT.md. Sizes: stance.json.
//   build({ stance, detail })       rims and tyres, all four corners
//   buildBlur({ stance, detail })   the same domes at speed (nodes WHEEL_xx_BLUR)
//   buildBrakes({ stance, detail }) brake discs. This donor has no node for calipers, and its discs turn with the wheel, so there are none
//   tyreSkin(part, stance, mode)    the five tyre bones, see kit/f40/wheels-notes.md
// Positions are relative to the wheel centre, the axle is x, the outside is +x and gets mirrored for the right side.
'use strict';
const S = require('../textures/shapes.js'), T = require('../textures/sheet.js');
const { TAU, lerp, smooth, range, Shape } = S;
function spec(w, rear) {
  const h = w.width / 2, F = w.rimRadius;
  return { h, F, rear, face: h - (rear ? 0.047 : 0.037) };
}
const levels = { near: 0, mid: 1, far: 2 }, pick = (d, ...v) => v[levels[d]];

// ---- colours on the wheel sheet -----------------------------------------------------------------------------------------------
const spun = p => T.wheelFace(p[2], p[1]), plain = name => { const f = T.wheelSpot(name); return p => f(p[2], p[1]); }; // spun: fine rings round the axle
// Surfaces that run round the rim. The brushing follows the turn.
const band = (name, pts, seg, o = {}) => S.lathe(pts, seg, { uv: (k, t) => T.wheelBand(name, t, k / (pts.length - 1)), ...o });

// The full cap hides the slots and nuts. The spinning wheel has the same profile.
function rim(g, d) {
  const { h, F, face } = g, seg = pick(d, 96, 48, 24);
  const lip = [[h - 0.017, F + 0.004], [h - 0.008, F + 0.004], [h - 0.004, F],
    [h - 0.006, F - 0.006], [h - 0.013, F - 0.009], [h - 0.016, F - 0.014],
    [h - 0.019, F - 0.015], [h - 0.020, F - 0.020], [face + 0.003, F - 0.023],
    [face, F - 0.028], [face + 0.004, F - 0.034], [face + 0.007, F - 0.040],
    [face + 0.003, F - 0.046], [face - 0.005, F - 0.052]];
  const cap = [[face - 0.005, 0.139], [face + 0.002, 0.139], [face + 0.006, 0.138],
    [face + 0.009, 0.135], [face + 0.013, 0.132], [face + 0.023, 0.124],
    [face + 0.034, 0.105], [face + 0.044, 0.080], [face + 0.050, 0.052],
    [face + 0.053, 0.027], [face + 0.054, 0]];
  const barrel = [[face - 0.006, F - 0.022], [-h + 0.030, F - 0.022],
    [-h + 0.014, F - 0.010], [-h + 0.005, F + 0.002], [-h + 0.011, F + 0.004]];
  const out = [
    ['WELL', band('rimRed', lip, seg), 44, plain('rimRed')],
    ['CAP', S.lathe(d === 'near' ? S.curve(cap, 3) : cap, seg), 55, spun],
    ['BARREL', S.lathe(barrel, seg).facing(p => [-0.4, -p[1], -p[2]]), 40, plain('iron')],
    ['BACK', S.lathe([[face - 0.005, 0], [face - 0.005, F - 0.021]], seg), 40, plain('iron')]
  ];
  if (d !== 'far') {
    const valve = S.lathe([[0, 0.006], [0.005, 0.006], [0.008, 0.004], [0.027, 0.004], [0.028, 0.005], [0.035, 0.005], [0.035, 0]], 10);
    out.push(['VALVE', valve.map(S.chain(S.turn('z', -18), S.move(h - 0.022, F - 0.019, 0), S.turn('x', 115))), 40, plain('iron')]);
  }
  return out;
}

// ---- tyres ---------------------------------------------------------------------------------------------------------------------
// Half a section, from the middle of the tread outwards: a flat crown, a square old-fashioned shoulder, then a round wall down to the trim ring.
function tyreLine(w) {
  const R = w.radius, h = w.width / 2, F = w.rimRadius, H = R - F;
  const wall = S.curve([[h - 0.0135, R - 0.0125], [h - 0.0075, R - 0.0200], [h - 0.0018, R - 0.35 * H], [h + 0.0002, R - 0.50 * H], [h - 0.0006, R - 0.66 * H], [h - 0.0036, R - 0.82 * H], [h - 0.0085, R - 0.93 * H], [h - 0.0145, F + 0.0022]], 3);
  return { R, h, F, wall, shoulder: [[h - 0.0340, R - 0.0018], [h - 0.0240, R - 0.0050], [h - 0.0175, R - 0.0090]] };
}
function tyre(w, rear, d) {
  const { R, h, F, wall, shoulder } = tyreLine(w), seg = pick(d, 80, 40, 18), flip = a => a.map(([x, r]) => [-x, r]).reverse(), run = [[0, R]], grooves = rear ? [0.022, 0.056] : [0.018, 0.047], crown = x => R - 0.0018 * (x / (h - 0.034)) ** 2;
  if (d !== 'far') for (const x of grooves) run.push([x - 0.0042, crown(x)], [x - 0.0030, crown(x) - 0.0065], [x + 0.0030, crown(x) - 0.0065], [x + 0.0042, crown(x)]); // grooves run round: they look right whether or not the game turns the mesh
  run.push(...(d === 'far' ? shoulder.slice(0, 1) : shoulder), wall[0]);
  // The picture is a circle, stretched from the smallest to the largest radius of the part (tools/mesh.js, "sidewall"). So the white band
  // sits by itself. Only the outer wall is white: the inner one carries a hidden sliver near the axle, which moves its white band behind the rim.
  const ridge = q => { if (d !== 'near') return q; const hi = wall[0][1], lo = wall.at(-1)[1], at = f => lerp(lo, hi, (f - 0.375) / 0.115), [a, b] = T.WHITEWALL.map(at), o = []; q.forEach((p, i) => { o.push(p); const n = q[i + 1]; if (!n) return; for (const [r, k] of [[b + 0.0030, 0], [b + 0.0018, 0.0011], [b + 0.0004, 0.0011], [b - 0.0006, 0.0003], [a + 0.0006, 0.0003], [a - 0.0004, 0.0010], [a - 0.0016, 0.0010], [a - 0.0026, 0]]) if (r < p[1] && r > n[1]) { const t = (p[1] - r) / (p[1] - n[1]); o.push([lerp(p[0], n[0], t) + k, r]); } }); return o; };
  const out = d === 'far' ? [wall[0], wall[9], wall.at(-1)] : d === 'mid' ? wall.filter((_, i) => i % 3 === 0) : ridge(wall), inn = d === 'near' ? wall.filter((_, i) => i % 3 === 0) : [wall[0], wall[9], wall.at(-1)];
  const map = (lo, hi) => p => { const r = Math.hypot(p[1], p[2]) || 1e-6, k = (0.375 + 0.115 * (r - lo) / (hi - lo)) / r, s = p[0] < 0 ? -1 : 1; return [0.5 + s * k * p[2], 0.5 - k * p[1]]; }, low = wall.at(-1)[1], high = wall[0][1], hide = 0.012;
  const sliver = new Shape().tri([-0.020, hide, 0], [-0.020, hide + 0.004, 0.0005], [-0.020, hide + 0.004, -0.0005]).facing([-1, 0, 0]);
  return [['TREAD', S.lathe([...flip(run.slice(1)), ...run], seg), 40, p => [Math.atan2(p[2], p[1]) / TAU, p[0]], 'tread'], ['WALL', S.lathe(out, seg), 40, map(low, high), 'tyre'], ['WALL_INNER', new Shape().add(S.lathe(flip(inn), seg), sliver), 40, map(hide, high), 'tyre']];
}

// ---- brakes ----------------------------------------------------------------------------------------------------------------------
// A solid disc with its hat. One sees it through the slots and from behind the car.
function brake(g, d) {
  const x = g.face - 0.052, R = 0.134, t = 0.0055, n = pick(d, 56, 36, 14), face = T.picture('discFace', p => [0.5 + 0.5 * p[2] / 0.136, 0.5 - 0.5 * p[1] / 0.136]);
  const disc = S.lathe(d === 'far' ? [[x - t, R], [x + t, R], [x + t, 0.075]] : [[x - t, 0.030], [x - t, R - 0.001], [x - t + 0.001, R], [x + t - 0.001, R], [x + t, R - 0.001], [x + t, 0.080]], n); if (d === 'far') return [['DISC', disc, 30, face, 'metal']];
  const hat = S.lathe([[x + t, 0.081], [x + t + 0.020, 0.078], [x + t + 0.024, 0.074], [x + t + 0.024, 0]], n), hub = S.lathe([[x - t, 0.042], [x - t - 0.030, 0.038], [x - t - 0.034, 0.030], [x - t - 0.034, 0]].reverse(), 24).facing(p => [-0.3, p[1], p[2]]);
  const plate = S.lathe([[x - t - 0.014, 0.1690], [x - t - 0.016, 0.1600], [x - t - 0.016, 0]], n), shield = new Shape().add(plate, plate.map(S.move(-0.001, 0, 0)).flip()); // a dark plate behind the disc, or one would look out through the upper slots
  return [['DISC', disc, 30, face, 'metal'], ['DISC_HAT', new Shape().add(hat, hub), 30, T.spot('iron'), 'metal'], ['DISC_SHIELD', shield, 30, T.spot('dark'), 'metal']];
}

// ---- assembly --------------------------------------------------------------------------------------------------------------------
// Baked shade, as stock wheels carry it (146 on open faces): darker deep in the well and behind the disc.
function shade(g, p) {
  const c = new Uint8Array(p.positions.length / 3 * 4);
  for (let i = 0; i < p.positions.length; i += 3) {
    const x = p.positions[i], nx = p.normals[i];
    const shade = /BACK|BARREL/.test(p.name) ? 0.35 : 0.7 + 0.3 * smooth(g.face, g.h, x);
    const value = Math.round(146 * shade * (0.86 + 0.14 * smooth(-0.2, 0.6, nx)));
    c.set([value, value, value, 255], i / 3 * 4);
  }
  return c;
}
const CORNERS = [['LF', 1, 'front'], ['RF', -1, 'front'], ['LR', 1, 'rear'], ['RR', -1, 'rear']];
function corners(stance, slot, list) { // left and right share one shape
  const made = Object.fromEntries(['front', 'rear'].map(k => { const g = spec(stance[k], k === 'rear'); return [k, list(g, stance[k], k === 'rear').map(([label, shape, crease, uv, material = 'wheel']) => { const p = S.part(label, material, shape, { crease, uv }); if (material === 'wheel') p.streams = { colour: shade(g, p) }; return p; })]; }));
  return CORNERS.flatMap(([id, dir, k]) => made[k].map(p => { const s = (typeof slot === 'function' ? slot(p.name) : slot).replace('xx', id), q = { ...p, name: `${s}_${p.name}`, slot: s, parent: 'wheel_' + id }; if (dir > 0) return q;
    const ix = p.indices.slice(), flip = a => a.map((v, i) => i % 3 ? v : -v); for (let t = 0; t < ix.length; t += 3) [ix[t + 1], ix[t + 2]] = [ix[t + 2], ix[t + 1]]; return { ...q, positions: flip(p.positions), normals: flip(p.normals), indices: ix }; }));
}
const build = ({ stance, detail = 'near' }) => corners(stance, n => /^(TREAD|WALL)/.test(n) ? 'TIRE_xx' : 'WHEEL_xx', (g, w, rear) => [...rim(g, detail), ...tyre(w, rear, detail)]);
const buildBlur = ({ stance, detail = 'near' }) => corners(stance, 'WHEEL_xx_BLUR', g => rim(g, detail)).map(p => ({ ...p, blur: true }));
const buildBrakes = ({ stance, detail = 'near' }) => corners(stance, 'DISC_xx', g => brake(g, detail));
const tyreSkin = (...a) => require('../../f40/parts/wheels.js').tyreSkin(...a); // same bones and rules as the F40's tyres
module.exports = { build, buildBlur, buildBrakes, tyreSkin, spec };
