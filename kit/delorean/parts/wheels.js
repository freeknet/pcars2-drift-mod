// DeLorean wheels: plain steel wheels as on a car of the 1950s, painted black, with a chrome trim ring, a smooth chrome cap and whitewall tyres.
// Our own design. Part format: kit/CONTRACT.md. Sizes: stance.json.
//   build({ stance, detail })       rims and tyres, all four corners
//   buildBlur({ stance, detail })   the same rims at speed: the slots melt into a soft band (nodes WHEEL_xx_BLUR)
//   buildBrakes({ stance, detail }) brake discs. This donor has no node for calipers, and its discs turn with the wheel, so there are none
//   tyreSkin(part, stance, mode)    the five tyre bones, see kit/f40/wheels-notes.md
// Positions are relative to the wheel centre, the axle is x, the outside is +x and gets mirrored for the right side.
'use strict';
const S = require('../textures/shapes.js'), T = require('../textures/sheet.js');
const { RAD, TAU, lerp, clamp, smooth, range, Shape } = S;
const SLOTS = 12, SLOT = { r: 0.1505, tall: 0.0085, half: 8.6 * RAD }, CAP = 0.0980; // slots in the steel, radius of the chrome cap
const PAINT = 'black'; // colour of the steel: a name that is both a band and a square of the wheel sheet (black, steel, cream). The spinning picture has its own: HUB in make-textures.js

// ---- sizes of one rim ----------------------------------------------------------------------------------------------------------
// The painted disc sits deeper in the rear wheels. `face` is the height of its crest, all other heights hang on it.
function spec(w, rear) {
  const h = w.width / 2, F = w.rimRadius, face = h - (rear ? 0.058 : 0.038);
  const disc = S.curve([[0.1735, -0.0240], [0.1700, -0.0215], [0.1655, -0.0125], [0.1600, -0.0050], [0.1505, -0.0004], [0.1400, 0.0000], [0.1280, -0.0024], [0.1160, -0.0068], [0.1050, -0.0098], [0.0940, -0.0105]].map(([r, x]) => [r, face + x]), 8);
  const at = r => { let i = 1; while (i < disc.length - 1 && disc[i][0] > r) i++; const [a, b] = [disc[i - 1], disc[i]]; return lerp(a[1], b[1], clamp((r - a[0]) / (b[0] - a[0]), 0, 1)); };
  return { h, F, rear, face, at };
}
const levels = { near: 0, mid: 1, far: 2 }, pick = (d, ...v) => v[levels[d]];

// ---- colours on the wheel sheet -----------------------------------------------------------------------------------------------
const spun = p => T.wheelFace(p[2], p[1]), plain = name => { const f = T.wheelSpot(name); return p => f(p[2], p[1]); }; // spun: fine rings round the axle
// Surfaces that run round the rim. The brushing follows the turn.
const band = (name, pts, seg, o = {}) => S.lathe(pts, seg, { uv: (k, t) => T.wheelBand(name, t, k / (pts.length - 1)), ...o });

// ---- the rim ------------------------------------------------------------------------------------------------------------------
// The chrome ring that covers the edge of the rim: a rolled lip, a hollow, a step.
const trimRing = ({ h, F }, d) => pick(d, S.curve([[-0.0190, 0.0035], [-0.0110, 0.0048], [-0.0060, 0.0036], [-0.0042, 0.0000], [-0.0052, -0.0042], [-0.0085, -0.0078], [-0.0125, -0.0100]], 3).concat(S.curve([[-0.0120, -0.0118], [-0.0135, -0.0150], [-0.0185, -0.0192], [-0.0245, -0.0218], [-0.0290, -0.0232]], 3), [[-0.0300, -0.0250], [-0.0290, -0.0268], [-0.0310, -0.0275]]),
  [[-0.0190, 0.0035], [-0.0060, 0.0036], [-0.0042, 0], [-0.0085, -0.0078], [-0.0120, -0.0118], [-0.0185, -0.0192], [-0.0300, -0.0250], [-0.0310, -0.0275]], [[-0.0190, 0.0035], [-0.0042, 0], [-0.0310, -0.0275]]).map(([x, r]) => [h + x, F + r]);
const drop = ({ h, F, at }, d) => pick(d, [[h - 0.0290, F - 0.0240], [h - 0.0330, F - 0.0252], [lerp(h - 0.0330, at(0.1735), 0.5), F - 0.0262], [at(0.1735) + 0.0020, F - 0.0265], [at(0.1735) - 0.0002, 0.1728]], [[h - 0.0290, F - 0.0240], [at(0.1735), 0.1732]], [[h - 0.0290, F - 0.0240], [at(0.1735), 0.1732]]); // painted well between trim ring and disc

// The painted disc between two circles, with the slots cut through it. Works on a flat map [angle, radius]; the profile gives the height.
function slotted(g, d, r0, r1) {
  const n = SLOTS, half = Math.PI / n, K = pick(d, 12, 6), V = pick(d, 6, 3), P = ([a, r], deep = 0) => [g.at(r) - deep, r * Math.cos(a), r * Math.sin(a)], s = new Shape();
  // Edge of one field, and the slot in its middle sampled at the same places, so that rings of quads join the two.
  const field = [...range(K, i => [lerp(-half, half, i / K), r1]), ...range(V, i => [half, lerp(r1, r0, i / V)]), ...range(K, i => [lerp(half, -half, i / K), r0]), ...range(V, i => [-half, lerp(r0, r1, i / V)])];
  // Going round the slot: the long edges get the points of the field's long edges plus an eighth of a turn at both ends, the ends the rest.
  const slot = grow => { const R = SLOT.tall + grow, L = SLOT.half * SLOT.r - SLOT.tall, q = Math.round(K / 4), at = (a, x) => [(x + R * Math.sin(a)) / SLOT.r, SLOT.r + R * Math.cos(a)], E = Math.PI / 4;
    const long = i => i <= q ? at(-E * (1 - i / q), -L) : i >= K - q ? at(E * (1 - (K - i) / q), L) : [lerp(-L, L, (i - q) / (K - 2 * q)) / SLOT.r, SLOT.r + R], other = ([a, r]) => [-a, 2 * SLOT.r - r];
    const half = [...range(K, long), ...range(V, i => at(E + 2 * E * i / V, L))]; return [...half, ...half.map(other)]; };
  const ring = (A, B, da, db, to) => A.forEach((p, i) => { const j = (i + 1) % A.length; to.quad(P(A[i], da[0]), P(A[j], da[0]), P(B[j], db[0]), P(B[i], db[0])); });
  const steps = d === 'near' ? [[0.0075, 0], [0.0048, 0.0002], [0.0030, 0.0011], [0.0012, 0.0036], [0, 0.0068], [0, 0.0105]] : [[0.0045, 0], [0.0010, 0.0036], [0, 0.0095]]; // the metal is pressed in round each slot
  let last = field, deep = 0; const mids = d === 'near' ? 2 : 1; const first = slot(steps[0][0]); for (let m = 1; m <= mids; m++) { const next = field.map((p, i) => S.mix(p, first[i], m / mids)); ring(last, next, [deep], [deep], s); last = next; }
  steps.slice(1).forEach(([grow, down]) => { const next = slot(grow); ring(last, next, [deep], [down], s); last = next; deep = down; });
  s.facing([1, 0, 0]); const all = new Shape(); for (let i = 0; i < n; i++) all.add(s.map(S.turn('x', i / n * 360))); return all;
}
function rim(g, d) {
  const seg = pick(d, 96, 48, 18), out = [], put = (label, shape, uv, crease = 40) => out.push([label, shape, crease, uv]), ring = (a, b, n) => range(n + 1, i => { const r = lerp(a, b, i / n); return [g.at(r), r]; });
  put('TRIM_RING', band('chrome', trimRing(g, d), seg)); put('WELL', band(PAINT, drop(g, d), seg));
  if (d === 'far') { put('DISC_INNER', S.lathe([[g.at(0.1735), 0.1735], [g.at(0.150), 0.150], [g.at(CAP), CAP - 0.002]], seg), plain(PAINT)); put('CAP', S.lathe([[g.at(CAP), CAP], [g.face + 0.012, 0.084], [g.face + 0.026, 0.034], [g.face + 0.030, 0]], seg), spun); return out; }
  const R0 = 0.1330, R1 = 0.1660, n = SLOTS * pick(d, 12, 6), phase = Math.PI / SLOTS; // the rings beside the slotted field share its points
  put('DISC_OUTER', S.lathe(ring(0.1735, R1, pick(d, 4, 2)), n, { phase }), plain(PAINT)); put('DISC_SLOTS', slotted(g, d, R0, R1), plain(PAINT)); put('DISC_INNER', S.lathe(ring(R0, 0.1235, pick(d, 4, 2)), n, { phase }), plain(PAINT));
  put('DISC_MIDDLE', S.lathe(ring(0.1235, CAP - 0.004, pick(d, 6, 3)), n, { phase }), plain(PAINT));
  // Behind: the dark inner side of the disc, the barrel and the inner edge of the rim.
  const b = g.F - 0.0265, far = -g.h; put('BARREL', S.lathe([[g.at(0.1735) - 0.004, b], [far + 0.040, b], [far + 0.030, b + 0.006], [far + 0.012, b + 0.010], [far + 0.006, g.F - 0.004], [far + 0.004, g.F + 0.002], [far + 0.010, g.F + 0.003]], pick(d, 64, 32)).facing(p => [-0.4, -p[1], -p[2]]), plain('iron'));
  put('BACK', S.lathe(range(6, i => { const r = lerp(0.030, b, i / 5); return [g.at(Math.max(r, 0.094)) - 0.0125, r]; }), pick(d, 64, 32)).facing([-1, 0, 0]), plain('iron'));
  // Air valve with a chrome cap, standing in the well.
  const a = Math.PI / SLOTS, vr = b - 0.0085; put('VALVE', S.lathe([[0, 0.0044], [0.010, 0.0042], [0.012, 0.0032], [0.022, 0.0032], [0.022, 0.0042], [0.031, 0.0042], [0.033, 0.0030], [0.033, 0]], pick(d, 12, 8)).map(S.turn('z', -8)).map(p => [p[0] + g.at(0.1735) - 0.004, p[1] + vr * Math.cos(a), p[2] + vr * Math.sin(a)]), plain('chrome'));
  return [...out, ...cap(g, d)];
}

// ---- the chrome cap: a plain dome that sits on the steel with a rolled edge, one step round a flat middle ----------------------------------
const domeLine = [[0.0980, -0.0105], [0.0987, -0.0072], [0.0974, -0.0036], [0.0938, -0.0020], [0.0915, -0.0002], [0.0895, 0.0042], [0.0840, 0.0098], [0.0750, 0.0152], [0.0630, 0.0198], [0.0500, 0.0230], [0.0400, 0.0246]];
const topLine = [[0.0400, 0.0246], [0.0385, 0.0256], [0.0372, 0.0272], [0.0350, 0.0281], [0.0270, 0.0291], [0.0150, 0.0298], [0.0060, 0.0300], [0, 0.0300]];
function cap(g, d) {
  const turned = (line, n) => S.lathe(S.curve(line, n).map(([r, x]) => [g.face + x, r]), pick(d, 72, 36)); return [['CAP', turned(domeLine, pick(d, 3, 1)), 50, spun], ['CAP_TOP', turned(topLine, pick(d, 2, 1)), 45, spun]];
}

// ---- at speed ------------------------------------------------------------------------------------------------------------------
function rimBlur(g, d) {
  const seg = pick(d, 72, 48, 24), ring = (a, b, n) => range(n + 1, i => { const r = lerp(a, b, i / n); return [g.at(r), r]; }), all = rim(g, d).filter(q => !/DISC_|VALVE|^DISC/.test(q[0]));
  const in0 = SLOT.r - SLOT.tall - 0.003, in1 = SLOT.r + SLOT.tall + 0.003;
  all.push(['DISC_OUTER', S.lathe(ring(0.1735, in1, 3), seg), 40, plain(PAINT)], ['DISC_INNER', S.lathe(ring(in0, CAP - 0.004, 5), seg), 40, plain(PAINT)], ['HAZE', S.lathe(ring(in1, in0, 3), seg), 40, spun]); return all;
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
// Baked shade, as stock wheels carry it (146 on open faces): darker deep in the well, behind the disc and in the slots.
function shade(g, p) {
  const c = new Uint8Array(p.positions.length / 3 * 4);
  for (let i = 0; i < p.positions.length; i += 3) { const [x, y, z] = p.positions.slice(i, i + 3), r = Math.hypot(y, z), nx = p.normals[i], back = /BACK|BARREL/.test(p.name) ? 0.35 : 1, slot = /SLOTS/.test(p.name) ? 1 - 0.55 * smooth(0.0012, 0.0080, g.at(r) - x) : 1, well = /WELL|OUTER|TRIM/.test(p.name) ? 1 - 0.42 * smooth(g.h - 0.026, g.at(0.1735), x) : 1;
    c.set([...Array(3).fill(Math.round(146 * clamp(back * slot * well * (0.86 + 0.14 * smooth(-0.2, 0.6, nx)), 0.08, 1))), 255], i / 3 * 4); }
  return c;
}
const CORNERS = [['LF', 1, 'front'], ['RF', -1, 'front'], ['LR', 1, 'rear'], ['RR', -1, 'rear']];
function corners(stance, slot, list) { // left and right share one shape
  const made = Object.fromEntries(['front', 'rear'].map(k => { const g = spec(stance[k], k === 'rear'); return [k, list(g, stance[k], k === 'rear').map(([label, shape, crease, uv, material = 'wheel']) => { const p = S.part(label, material, shape, { crease, uv }); if (material === 'wheel') p.streams = { colour: shade(g, p) }; return p; })]; }));
  return CORNERS.flatMap(([id, dir, k]) => made[k].map(p => { const s = (typeof slot === 'function' ? slot(p.name) : slot).replace('xx', id), q = { ...p, name: `${s}_${p.name}`, slot: s, parent: 'wheel_' + id }; if (dir > 0) return q;
    const ix = p.indices.slice(), flip = a => a.map((v, i) => i % 3 ? v : -v); for (let t = 0; t < ix.length; t += 3) [ix[t + 1], ix[t + 2]] = [ix[t + 2], ix[t + 1]]; return { ...q, positions: flip(p.positions), normals: flip(p.normals), indices: ix }; }));
}
const build = ({ stance, detail = 'near' }) => corners(stance, n => /^(TREAD|WALL)/.test(n) ? 'TIRE_xx' : 'WHEEL_xx', (g, w, rear) => [...rim(g, detail), ...tyre(w, rear, detail)]);
const buildBlur = ({ stance, detail = 'near' }) => corners(stance, 'WHEEL_xx_BLUR', g => rimBlur(g, detail)).map(p => ({ ...p, blur: true, ...(/_HAZE$/.test(p.name) ? { alpha: true } : {}) }));
const buildBrakes = ({ stance, detail = 'near' }) => corners(stance, 'DISC_xx', g => brake(g, detail));
const tyreSkin = (...a) => require('../../f40/parts/wheels.js').tyreSkin(...a); // same bones and rules as the F40's tyres
module.exports = { build, buildBlur, buildBrakes, tyreSkin, spec, SLOT };
