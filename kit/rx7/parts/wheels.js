// RX-7 wheels: polished five-spoke rims with a deep stepped lip, stretched tyres, spin-blur rims, brakes. Part format: kit/CONTRACT.md.
//   build({ stance, detail })       rims and tyres, all four corners
//   buildBlur({ stance, detail })   spin-blur rims (stock nodes *_WHEEL_xx_BLUR)
//   buildBrakes({ stance, detail }) our own discs and lime calipers, for a donor whose own ones do not fit behind the spokes
//   tyreSkin(part, stance, mode)    the five tyre bones, see kit/f40/wheels-notes.md
//   blurTexture(size)               RGBA pixels for the blur disc
// Positions are relative to the wheel centre, the axle is x. Every part has `slot`, the stock mesh it stands in for: WHEEL_LF, TIRE_LF,
// WHEEL_LF_BLUR, DISC_LF, CALIPER_LF ... Rims are one material on our wheel sheet (textures/sheet.js), so they take their uvs as they are.
'use strict';
const S = require('../textures/shapes.js'), { spot, picture, TYRE } = require('../textures/sheet.js');
const { RAD, TAU, lerp, clamp, smooth, range, Shape } = S;
const SPOKES = 5, HALF = Math.PI / SPOKES, LUG_R = 0.0572, HUB_R = 0.0300; // lug circle 114.3 mm, edge of the open centre
const LIP_R = 0.250, STAR_R = 0.236; // outer edge of the rim, measured on photos 01, 02 and 04; half width of the star's picture
// stance.json says 0.235, the seat of the tyre. What one sees reaches further out: the lip covers the foot of the sidewall.

// ---- sizes of one outboard (+x) rim ------------------------------------------------------------------------------------
let mid = false; // middle distance: the near shapes with fewer steps
// step: how far the inner ring lies behind the outer edge. face: height of the spokes. Nothing that turns comes further in than back().
function rimSpec(w, rear) {
  const h = w.width / 2, F = LIP_R, step = rear ? 0.082 : 0.062, face = h - step + 0.004;
  const top = r => face + 0.0045 * (1 - smooth(0.066, 0.115, r)), back = r => top(r) - lerp(0.036, 0.019, smooth(0.07, 0.185, r));
  return { h, F, rear, step, face, top, back, barrel: F - 0.047 };
}

// From the tyre's outer bead round the bright lip, down the deep dark wall, over the bright inner ring and along the dark barrel to the
// inner bead: [x, radius, v]. Every one of the four pieces has its own band of 128 lines on the wheel sheet, v says where in it.
function lipProfile(g, far) {
  const { h, F, step: D } = g, d = (x, r) => [h - x, F - r], pick = mid ? 1 : far ? 2 : 0;
  const lip = [d(0.016, 0.004), d(0.0062, 0), d(0.0034, 0.0006), d(0.0016, 0.0022), d(0.0004, 0.0050), d(0, 0.0085), d(0.0005, 0.0120), d(0.0020, 0.0152), d(0.0042, 0.0178), d(0.0074, 0.0197)], // a round bead, not a flat ring: some line on it always mirrors the sky
    wall = [d(0.0095, 0.0202), d(D * 0.5, 0.0210), d(D - 0.0160, 0.0216)];
  const ring = [d(D - 0.0010, 0.0222), d(D + 0.0006, 0.0238), d(D - 0.0010, 0.0262), d(D - 0.0030, 0.0302), d(D - 0.0040, 0.0345), d(D - 0.0032, 0.0390), d(D - 0.0008, 0.0428), d(D + 0.0050, 0.0458)], barrel = [d(D + 0.0110, 0.0470), [lerp(h - D, -h, 0.6), F - 0.0464], [lerp(h - D, -h, 0.6) - 0.008, F - 0.0400], [-h + 0.022, F - 0.0350], [-h + 0.004, F - 0.010], [-h, F - 0.006], [-h, F - 0.002], [-h + 0.006, F], [-h + 0.018, F - 0.004]];
  const keep = [[lip, [0, 1, 3, 5, 7, 9], [1, 5, 9]], [wall, [0, 2], [2]], [ring, [0, 1, 3, 4, 5, 7], [4]], [barrel, [0, 1, 2, 4, 7, 8], [0, 8]]];
  return keep.flatMap(([all, ...less], k) => { const p = pick ? less[pick - 1].map(i => all[i]) : all, n = Math.max(1, p.length - 1); return p.map(([x, r], i) => [x, r, 0.125 * k + 0.012 + 0.101 * (p.length > 1 ? i / n : 0.5)]); });
}
const lip = (g, far) => { const p = lipProfile(g, far); return S.lathe(p, far ? 40 : mid ? 60 : 96, { uv: (j, t) => [0.502 + 0.496 * t, p[j][2]] }); };

// ---- the star ----------------------------------------------------------------------------------------------------------
// Half a spoke, from the middle of the gap beside it to its own middle line. Points are [along the spoke, across it].
// The gap is a wide round valley at the hub, then a straight, slightly tapering edge out to the foot.
function halfSpoke(g, far) {
  const valley = 0.0715, w0 = 0.0212, w1 = 0.0142, r0 = 0.10, r1 = 0.199, slope = (w1 - w0) / (r1 - r0), edge = r => w0 + slope * (r - r0);
  const cos = Math.cos(HALF), sin = Math.sin(HALF), L = Math.hypot(1, slope), off = p => (p[1] - edge(p[0])) / L; // distance from the straight edge
  let lo = valley, hi = 0.3; for (let i = 0; i < 50; i++) { const c = (lo + hi) / 2; if (off([c * cos, c * sin]) > c - valley) lo = c; else hi = c; }
  const C = [lo * cos, lo * sin], R = lo - valley, a0 = HALF + Math.PI, a1 = Math.atan2(-1, slope) + TAU, nA = far ? 3 : mid ? 6 : 8, nS = far ? 1 : mid ? 2 : 4, touch = [C[0] + R * Math.cos(a1), C[1] + R * Math.sin(a1)];
  const out = [...range(nA, i => { const a = lerp(a0, a1, i / nA); return [C[0] + R * Math.cos(a), C[1] + R * Math.sin(a)]; }), ...range(nS + 1, i => { const r = lerp(touch[0], r1, i / nS); return [r, edge(r)]; })];
  const k = far ? 2 : mid ? 3 : 5, hub = a => { const r = 0.0625 + 0.0125 * smooth(HALF, 0, a); return [r * Math.cos(a), r * Math.sin(a)]; }, r00 = hub(0)[0];
  const inner = out.map((p, i) => { if (i <= k) return hub(HALF * (1 - i / k)); const t = (i - k) / (nA + 1 - k); return [t < 1 ? lerp(r00, out[nA + 1][0], t) : p[0], 0]; });
  // The foot: past the inner ring the spoke bends up along the dark wall and runs out just under the lip, as in photos 01, 02 and 05.
  // [along, half width, height above the face, angle by which its face has turned towards the axle].
  const H = g.step - 0.012, foot = (far ? [[0.2130, 0.0165, 0.0078, 38], [0.2226, 0.0200, H, 90], [0.2300, 0.0190, H, 90]] : [[0.2040, 0.0143, 0.0008, 6], [0.2088, 0.0149, 0.0030, 20], [0.2128, 0.0162, 0.0066, 38], [0.2162, 0.0180, 0.0118, 56], [0.2188, 0.0196, 0.0190, 72], [0.2206, 0.0204, 0.0280, 83], [0.2222, 0.0207, H - 0.007, 88], [0.2240, 0.0203, H - 0.0022, 90], [0.2300, 0.0190, H, 90]]).filter((_, i, a) => !mid || i % 2 || i === a.length - 1);
  return { out: [...out, ...foot.map(f => [f[0], f[1]])], inner: [...inner, ...foot.map(f => [f[0], 0])], lift: [...out.map(() => 0), ...foot.map(f => f[2])], bend: [...out.map(() => 0), ...foot.map(f => f[3] * RAD)], hub: range(k + 1, i => hub(HALF * (1 - i / k))) };
}
function star(g, far) {
  const { out, inner, lift, bend, hub } = halfSpoke(g, far), half = new Shape(), lite = mid, n = out.length, C = far ? 0.004 : 0.0046, N = out.map((p, i) => { const a = i ? out[i - 1] : [out[1][0] - 2 * 0, 0], b = out[Math.min(n - 1, i + 1)]; let t = i ? [b[0] - a[0], b[1] - a[1]] : [Math.cos(HALF - Math.PI / 2), Math.sin(HALF - Math.PI / 2)]; const l = Math.hypot(...t); t = [t[0] / l, t[1] / l]; return [t[1], -t[0]]; }); // into the metal
  const at = ([a, b], x) => [x, a, b], line = (i, d) => [out[i][0] + N[i][0] * d, Math.max(0, out[i][1] + N[i][1] * d)];
  const rung = i => { // one cut across the spoke: from the middle line over the rounded edge to the back
    const e = line(i, C), m = inner[i], c = Math.cos(bend[i]), s = Math.sin(bend[i]), mid = t => [lerp(m[0], e[0], t), lerp(m[1], e[1], t)], crown = t => 0.0016 * smooth(0.074, 0.10, m[0]) * (1 - t * t), thick = lerp(g.top(Math.hypot(...out[i])) - g.back(Math.hypot(...out[i])), 0.0125, s);
    const put = (p, deep) => [g.top(Math.hypot(...p)) * c + g.face * (1 - c) + lift[i] - deep * c, p[0] + deep * s, p[1]];
    return [...(far ? [0, 1] : lite ? [0, 0.6, 1] : [0, 0.35, 0.7, 1]).map(t => put(mid(t), m[1] ? 0 : -crown(t))), ...(far ? [] : [put(line(i, C * 0.42), C * 0.20)]), ...(far ? [] : [put(line(i, 0), C * 0.85)]), put(line(i, far ? 0 : 0.0012), thick), ...(far ? [] : [put([m[0], m[1]], thick)])];
  };
  const rows = range(n, rung); for (let i = 1; i < n; i++) for (let j = 1; j < rows[i].length; j++) half.quad(rows[i - 1][j - 1], rows[i - 1][j], rows[i][j], rows[i][j - 1]);
  const last = rows.at(-1); for (let j = 1; j < last.length - 1; j++) half.tri(last[0], last[j], last[j + 1]); half.facing([1, 0, 0]);
  let up = 0; for (const [a, b, c] of half.t) up += Math.sign(S.cross(S.sub(b, a), S.sub(c, a))[0]) * (a[0] > g.back(0.1) + 0.012 ? 1 : 0); if (up < 0) half.flip();
  const one = new Shape().add(half, half.map(p => [p[0], p[1], -p[2]]));
  // The hub between the open centre and the spokes, with a deep round hole for the wheel nut at the root of every spoke.
  const T = g.top(0), h = 0.0118, nI = far ? 2 : mid ? 6 : 8, inn = a => [HUB_R * Math.cos(a), HUB_R * Math.sin(a)], left = hub, side = far ? 1 : 3, edge = [...left, ...left.slice(0, -1).reverse().map(([a, b]) => [a, -b])]; // from +36 to -36 degrees
  const bottom = range(side, i => { const r = lerp(0.0625, HUB_R, (i + 1) / side); return [r * Math.cos(HALF), -r * Math.sin(HALF)]; }), arc = range(nI, i => inn(lerp(-HALF, HALF, (i + 1) / nI))), rise = range(side - 1, i => { const r = lerp(HUB_R, 0.0625, (i + 1) / side); return [r * Math.cos(HALF), r * Math.sin(HALF)]; });
  const loop = [...edge, ...bottom, ...arc, ...rise], ang = loop.map(p => Math.atan2(p[1], p[0] - LUG_R)), circleAt = (r, x) => ang.map(a => [x, LUG_R + r * Math.cos(a), r * Math.sin(a)]), topAt = p => at(p, g.top(Math.hypot(...p)));
  if (far) { const s = new Shape(), m = [T, LUG_R, 0]; loop.forEach((p, i) => s.tri(m, topAt(p), topAt(loop[(i + 1) % loop.length]))); one.add(s.facing([1, 0, 0])); }
  else {
    const outer = loop.map(topAt), hole = circleAt(h, T), mid = outer.map((p, i) => S.mix(p, hole[i], 0.55).map((v, k) => k ? v : lerp(p[0], T, 0.7))), s = new Shape();
    for (const [A, B] of [[outer, mid], [mid, hole]]) A.forEach((p, i) => { const j = (i + 1) % A.length; s.quad(A[i], A[j], B[j], B[i]); }); one.add(s.facing([1, 0, 0]));
    const wall = new Shape(), rings = [hole, circleAt(h - 0.0010, T - 0.0012), circleAt(h - 0.0014, T - 0.0200)]; for (let q = 1; q < rings.length; q++) rings[q].forEach((p, i) => { const j = (i + 1) % rings[q].length; wall.quad(rings[q - 1][i], rings[q - 1][j], rings[q][j], rings[q][i]); });
    one.add(wall.facing(p => [0, LUG_R - p[1], -p[2]]));
  }
  const s = new Shape(); for (let i = 0; i < SPOKES; i++) s.add(one.map(S.turn('x', i * 360 / SPOKES)));
  s.add(S.lathe(far ? [[T, HUB_R], [T - 0.010, HUB_R - 0.001]] : [[T, HUB_R], [T - 0.0007, HUB_R - 0.0009], [T - 0.0022, HUB_R - 0.0014], [T - 0.0160, HUB_R - 0.0016]], far ? 10 : mid ? 30 : 40)); // edge of the open centre
  return s;
}
// Everything small on the hub: nuts, floor of the nut holes, the black cap in its polished ring, the tyre valve.
function hubBits(g, far) {
  const T = g.top(0), turned = f => range(SPOKES, i => f.map(S.turn('x', i * 360 / SPOKES)));
  const cap = S.lathe(far ? [[T + 0.002, 0.0245], [T + 0.003, 0]] : [[T + 0.0010, 0.0236], [T + 0.0022, 0.0228], [T + 0.0032, 0.0160], [T + 0.0036, 0]], far ? 14 : 32), ring = S.lathe(far ? [[T - 0.010, HUB_R], [T + 0.002, 0.0265], [T + 0.002, 0.0240]] : [[T - 0.0150, HUB_R - 0.0016], [T - 0.0100, 0.0276], [T + 0.0008, 0.0272], [T + 0.0024, 0.0262], [T + 0.0026, 0.0246], [T + 0.0010, 0.0236]], far ? 14 : 32);
  if (far) return { cap, ring };
  const floor = turned(S.lathe([[T - 0.0195, 0.0108], [T - 0.0195, 0]], 16).map(S.move(0, LUG_R, 0)));
  const nut = turned(new Shape().add(S.loft([[T - 0.0195, 0.0079], [T - 0.0068, 0.0079], [T - 0.0052, 0.0066]].map(([x, r]) => S.circle(r, 6).map(([a, b]) => [x, a, b])), { caps: [false, true] }).facing(p => [0.2, p[1], p[2]]), S.lathe([[T - 0.0054, 0.0058], [T - 0.0030, 0.0050], [T - 0.0018, 0.0028], [T - 0.0015, 0]], 12)).map(S.move(0, LUG_R, 0)));
  const mark = range(3, i => S.box(0.0008, 0.0026, [0.026, 0.019, 0.010][i], { place: S.move(T + 0.0035, 0.0062 - 0.0062 * i, 0) })); // three plain bars on the cap
  const a = 1.42 * HALF, r = g.barrel + 0.0115, x = g.h - g.step + 0.003, valve = S.lathe([[x - 0.004, 0.0042], [x + 0.006, 0.0040], [x + 0.008, 0.0030], [x + 0.020, 0.0030], [x + 0.020, 0.0040], [x + 0.029, 0.0040], [x + 0.031, 0.0028], [x + 0.031, 0]], 10).map(S.chain(S.turn('z', -14), S.move(0.0, 0, 0))).map(p => [p[0], p[1] + r * Math.cos(a), p[2] + r * Math.sin(a)]);
  return { cap, ring, floor, nut, mark, valve };
}

// Baked shade, as stock wheels carry it: 146 on open faces, darker on the flanks and behind the spokes. The dark wall and barrel are in the picture.
function shade(g, p) {
  const c = new Uint8Array(p.positions.length / 3 * 4), strip = p.name === 'LIP';
  for (let i = 0; i < p.positions.length; i += 3) {
    const [x, y, z] = p.positions.slice(i, i + 3), r = Math.hypot(y, z), nx = p.normals[i], behind = clamp((g.top(r) - 0.004 - x) / 0.030, 0, 1), light = strip ? 1 - 0.55 * smooth(g.h - g.step, g.h - g.step - 0.050, x) : (0.74 + 0.26 * smooth(-0.1, 0.6, r > 0.215 ? 1 : nx)) * (1 - 0.6 * behind) * (nx < -0.3 ? 0.4 : 1);
    c.set([...Array(3).fill(Math.round(146 * clamp(light, 0.08, 1))), 255], i / 3 * 4);
  }
  return c;
}

// ---- the wheel sheet -----------------------------------------------------------------------------------------------------
// Left half: the star seen from outside, wheel centre in the middle. Right, top: the four bands of the lip. Right, bottom: plain squares.
const SQUARE = { steel: 0, nut: 1, hole: 2, rubber: 3, alu: 4, cap: 5, darkChrome: 6, chrome: 7 };
const square = name => { const q = SQUARE[name], u = 0.5 + 0.125 * (q % 4) + 0.0625, v = 0.5 + 0.25 * (q >> 2) + 0.125; return p => [u + p[2] * 0.08, v - p[1] * 0.16]; };
const starUV = () => p => [(0.5 + 0.49 * p[2] / STAR_R) / 2, clamp(0.5 - 0.49 * p[1] / STAR_R, 0.002, 0.998)];
function rim(g, far) {
  const b = hubBits(g, far), out = [['LIP', lip(g, far), 30], ['STAR', star(g, far), 38, starUV(g)], ['CAP', b.cap, 40, square('cap')], ['RING', b.ring, 40, square('chrome')]];
  return far ? out : [...out, ['HOLES', b.floor, 40, square('hole')], ['NUTS', b.nut, 25, square('nut')], ['MARK', b.mark, 25, square('chrome')], ['VALVE', b.valve, 40, square('rubber')]];
}
// The rim as the eye sees it at speed: lip, hub and cap as before, the spokes melted into a soft see-through disc.
function rimBlur(g, far) {
  const b = hubBits(g, far), T = g.top(0), seg = far ? 28 : 64, inner = 0.078, F = g.face, spokes = far ? [0.186, inner] : [0.186, 0.15, 0.115, 0.095, inner], foot = far ? [[g.h - 0.016, 0.2272], [F + 0.004, 0.2080]] : [[g.h - 0.014, 0.2280], [F + 0.030, 0.2222], [F + 0.014, 0.2180], [F + 0.006, 0.2120], [F + 0.002, 0.2010]], prof = [...foot, ...spokes.map(r => [g.top(r), r])];
  const hub = S.lathe([[g.top(inner), inner], [g.top(0.066), 0.066], [T, 0.050], [T, HUB_R], [T - 0.012, HUB_R - 0.001]], seg), nuts = S.lathe([[T + 0.0002, LUG_R + 0.0108], [T + 0.0002, LUG_R - 0.0108]], seg);
  return [['LIP', lip(g, far), 30], ['HUB', hub, 38, starUV(g)], ['DISC', S.lathe(prof, seg), 38, starUV(g)], ['NUTS', nuts, 30, square('darkChrome')], ['CAP', b.cap, 40, square('cap')], ['RING', b.ring, 40, square('chrome')]];
}

// ---- tyres ---------------------------------------------------------------------------------------------------------------
// Half profile measured outwards along the rubber: crown, rounded shoulder, then a stretched sidewall that leans out to the wider rim.
function tyreShape(w) {
  const R = w.radius, h = w.width / 2, F = LIP_R, c = 0.76 * h, e = 0.885 * h, drop = 0.34 * (R - F), crown = 0.003, L = c + (e - c + drop) * 0.80;
  const at = s => { const a = Math.abs(s), k = Math.sign(s) || 1; if (a <= c) return [s, R - crown * (a / c) ** 2]; const f = (a - c) / (L - c) * Math.PI / 2; return [k * (c + (e - c) * Math.sin(f)), R - crown - drop * (1 - Math.cos(f))]; };
  const a = [e, R - crown - drop], b = [h - 0.006, F + 0.010], l = Math.hypot(b[0] - a[0], b[1] - a[1]), wall = (t, out = 0) => { const q = 0.003 * Math.sin(Math.PI * t) + out; return [lerp(a[0], b[0], t) + (a[1] - b[1]) / l * q, lerp(a[1], b[1], t) + (b[0] - a[0]) / l * q]; };
  return { R, F, c, L, at, wall, bead: [[h - 0.0036, F + 0.0088], [h - 0.0032, F + 0.0050], [h - 0.0075, F + 0.0012], [h - 0.014, F - 0.004]] };
}
function tyre(w, rear, far) {
  const { R, c, L, at, wall, bead } = tyreShape(w), seg = far ? 40 : mid ? 60 : 80, run = [], put = (s, d = 0) => { const p = at(s); run.push([p[0], p[1] - d]); };
  if (far) for (const s of [0, c, L]) put(s); else { // rings only: they look right whether or not the game turns the mesh
    put(0); for (const [s, hw] of rear ? [[0.030, 0.0048], [0.078, 0.0052]] : [[0.026, 0.0045], [0.068, 0.0048]]) { put(s - hw); put(s - hw + 0.0010, 0.0065); put(s + hw - 0.0010, 0.0065); put(s + hw); } for (const t of [0.05, 0.4, 0.75, 1]) put(lerp(c, L, t)); }
  const out = far ? [bead[1], bead[3]] : [wall(0.08), wall(0.11, 0.0016), wall(0.21, 0.0016), wall(0.25), wall(0.6), wall(0.86), wall(0.89, 0.0014), wall(1), ...bead.slice(1)], inn = far ? [bead[1], bead[3]] : [wall(0.5), wall(1), ...bead.slice(2)];
  const flip = a => a.map(([x, r]) => [-x, r]).reverse(), side = [...run.slice(-1), ...out], ringUV = p => [p[2], p[1]]; // sizes() below puts the real ones in
  return [['TREAD', S.lathe([...flip(run.slice(1)), ...run], seg), 40, p => [Math.atan2(p[2], p[1]) / TAU, p[0]], 'tread'], ['WALL', new Shape().add(S.lathe([...flip([run.at(-1), ...inn])], seg), S.lathe(side, seg)), 40, ringUV, 'tyre']];
}

// Where each point of a wall lies on the tyre sheet: front and rear have a ring of their own there (textures/sheet.js), because they carry different
// sizes. tools/mesh.js knows one ring for all, so the walls bring their finished numbers. The third one is the side of the tyre: the letters
// read the right way round on both faces.
function sizes(p) {
  if (p.material !== 'tyre') return p; const [bead, edge] = /^TIRE_[LR]R$/.test(p.slot) ? TYRE.rear : TYRE.front, n = p.positions.length / 3, rad = range(n, i => Math.hypot(p.positions[3 * i + 1], p.positions[3 * i + 2])), lo = Math.min(...rad), hi = Math.max(...rad), uvs = [], uvw0 = [];
  rad.forEach((r, i) => { const s = p.positions[3 * i] < 0 ? -1 : 1, k = lerp(bead, edge, (r - lo) / (hi - lo)) / r; uvs.push(0.5 + s * k * p.positions[3 * i + 2], 0.5 - k * p.positions[3 * i + 1]); uvw0.push(...uvs.slice(-2), s); });
  return { ...p, uvs, streams: { ...p.streams, uvw0 } };
}

// ---- brakes ----------------------------------------------------------------------------------------------------------------
// The caliper sits behind the axle and reaches a little above it, as in the pictures. It steers with the wheel but must not spin.
function brake(g, w, far) {
  const out = g.back(0.12) - 0.010, x0 = out - (g.rear ? 0.034 : 0.038), R = 0.172, half = 0.0145, n = far ? 24 : mid ? 36 : 64, face = picture('discFace', p => [0.5 + 0.5 * p[2] / 0.176, 0.5 - 0.5 * p[1] / 0.176]);
  const disc = S.lathe(far ? [[x0 - half, R], [x0 + half, R], [x0 + half, 0.1]] : [[x0 - half, 0.10], [x0 - half, R - 0.001], [x0 - half + 0.001, R], [x0 - 0.0045, R], [x0 - 0.0040, R - 0.012], [x0 + 0.0040, R - 0.012], [x0 + 0.0045, R], [x0 + half - 0.001, R], [x0 + half, R - 0.001], [x0 + half, 0.106], [x0 + half - 0.004, 0.103]], n);
  const bell = S.lathe(far ? [[x0 + half - 0.004, 0.103], [out - 0.004, 0.080], [out - 0.004, 0]] : [[x0 + half - 0.004, 0.103], [x0 + half - 0.002, 0.092], [out - 0.008, 0.088], [out - 0.004, 0.084], [out - 0.004, 0.040], [out + 0.004, 0.036], [out + 0.004, 0]], n);
  const list = [['DISC', disc, 30, face, 'metal'], ...(far ? [] : [['DISC_BELL', bell, 30, spot('dark'), 'metal']])], back = S.lathe([[x0 - half - 0.022, 0.2005], [x0 - half - 0.022, 0]], n), xs = [x0 - 0.043, x0 + 0.036], a0 = 44 * RAD, a1 = 138 * RAD; // angles from straight up towards the tail: a long slim crescent, as in photos 04 and 05
  const sect = far ? [[xs[0], 0.128], [xs[1], 0.128], [xs[1], 0.190], [xs[0], 0.190]] : S.rounded([[xs[0], 0.126, 0.008], [xs[1] - 0.004, 0.126, 0.008], [xs[1], 0.156, 0.02], [xs[1] - 0.010, 0.191, 0.014], [xs[0] + 0.010, 0.191, 0.012], [xs[0], 0.176, 0.01]], 3), na = far ? 6 : mid ? 8 : 26;
  const body = S.loft(range(na + 1, i => { const t = i / na, a = lerp(a0, a1, t), k = Math.abs(2 * t - 1), e = far || mid ? 1 - 0.40 * smooth(0.55, 1, k) ** 1.6 : 1 - 0.13 * smooth(0.55, 0.93, k) - 0.24 * smooth(0.93, 1, k) ** 2; return sect.map(([x, r]) => { const q = 0.176 + (r - 0.176) * e; return [lerp(x0 - 0.004, x, 0.35 + 0.65 * e), q * Math.cos(a), q * Math.sin(a)]; }); }));
  list.push(['CALIPER', body, 40, spot('lime'), 'metal'], ['CALIPER_COVER', far ? back : new Shape().add(back, back.map(S.move(-0.001, 0, 0)).flip()), 30, spot('dark'), 'metal']); // a black plate closes the barrel behind the disc
  if (far) return list;
  if (!mid) return [...list, ...caliperBits(x0, half, xs, a0, a1)];
  const dots = new Shape(); for (let i = 0; i < 4; i++) { const a = lerp(a0 + 0.42, a1 - 0.42, i / 3), r = 0.153; dots.add(S.lathe([[xs[1] - 0.006, 0.0075], [xs[1] + 0.0002, 0.0070], [xs[1] + 0.0006, 0.0052], [xs[1] - 0.002, 0.0040], [xs[1] - 0.002, 0]], 12).map(S.move(0, r * Math.cos(a), r * Math.sin(a)))); }
  const pipe = S.tube([[x0 - 0.05, 0.02, 0.10], [x0 - 0.05, 0.03, 0.17], [x0 - 0.03, 0.040, 0.182], [x0 - 0.02, 0.020, 0.186]], 0.004, { seg: 6 }), pads = S.loft(range(7, i => { const a = lerp(a0 + 0.40, a1 - 0.40, i / 6); return [[x0 + half + 0.0008, 0.121], [x0 + half + 0.010, 0.121], [x0 + half + 0.010, 0.166], [x0 + half + 0.0008, 0.166]].map(([x, r]) => [x, r * Math.cos(a), r * Math.sin(a)]); }));
  return [...list, ['CALIPER_DARK', new Shape().add(dots, pads, pipe), 30, spot('iron'), 'metal']];
}

// What makes a caliper look like one from near by: four piston housings, the window over the pads with its pins, the bolts that hold the halves
// together, bleed screws, the pads and the hose. On the disc: the vanes between its two faces and the bolts of the hat.
function caliperBits(x0, half, xs, a0, a1) {
  const polar = (x, r, a) => [x, r * Math.cos(a), r * Math.sin(a)], lift = (a, r) => ([x, u, v]) => [x, (r + u) * Math.cos(a) - v * Math.sin(a), (r + u) * Math.sin(a) + v * Math.cos(a)], face = xs[1], body = new Shape(), dark = new Shape(), steel = new Shape();
  const hex = (r, x, h) => new Shape().add(S.loft([[x - 0.004, r], [x + h * 0.8, r], [x + h, r * 0.86]].map(([q, k]) => S.circle(k, 6).map(([a, b]) => [q, a, b])), { caps: [false, true] }).facing(p => [0.2, p[1], p[2]]));
  for (let i = 0; i < 4; i++) { const put = lift(lerp(a0 + 0.36, a1 - 0.36, i / 3), 0.1535), r = i % 3 ? 0.0165 : 0.0150; body.add(S.lathe([[face - 0.008, r + 0.0012], [face + 0.0004, r], [face + 0.0016, r - 0.0012], [face + 0.0018, r - 0.0045], [face + 0.0006, r - 0.0052], [face + 0.0006, 0]], 20).map(put)); }
  for (const a of [a0 + 0.10, a1 - 0.10]) { steel.add(hex(0.0052, face - 0.0065, 0.0075).map(lift(a, 0.166)), hex(0.0052, face - 0.0065, 0.0075).map(lift(a, 0.140))); dark.add(S.lathe([[face - 0.0062, 0.0080], [face - 0.0050, 0.0076], [face - 0.0050, 0.0050]], 14).map(lift(a, 0.166)), S.lathe([[face - 0.0062, 0.0080], [face - 0.0050, 0.0076], [face - 0.0050, 0.0050]], 14).map(lift(a, 0.140))); }
  const w0 = a0 + 0.44, w1 = a1 - 0.44, win = (r, m) => range(12, i => { const a = lerp(w0 + m, w1 - m, i / 11); return [polar(x0 - 0.016 + m * 0.05, r, a), polar(x0 + 0.016 - m * 0.05, r, a)]; }); dark.add(S.loft(win(0.1917, 0), { closed: false }).facing(p => [0, p[1], p[2]])); // the window over the pads
  for (const t of [0.22, 0.5, 0.78]) { const a = lerp(w0, w1, t); steel.add(S.tube([polar(x0 - 0.019, 0.1930, a), polar(x0 + 0.019, 0.1930, a)], 0.0022, { seg: 8 })); }
  steel.add(S.lathe([[0, 0.0040], [0.007, 0.0040], [0.008, 0.0028], [0.014, 0.0026], [0.0145, 0]], 10).map(([x, u, v]) => { const q = lift(a0 + 0.16, 0.188)([x0 + 0.010 + u, x, v]); return q; }).solid());
  const pads = S.loft(range(9, i => { const a = lerp(a0 + 0.30, a1 - 0.30, i / 8); return [[x0 + half + 0.0008, 0.118], [x0 + half + 0.010, 0.118], [x0 + half + 0.010, 0.168], [x0 + half + 0.0008, 0.168]].map(([x, r]) => polar(x, r, a)); }));
  const hose = S.tube(S.curve([[x0 - 0.050, 0.02, 0.10], [x0 - 0.050, 0.03, 0.17], [x0 - 0.034, 0.055, 0.186], [x0 - 0.024, 0.075, 0.178]], 5), 0.0042, { seg: 8 });
  const vanes = new Shape(); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, c = Math.cos(a), s = Math.sin(a), at = (x, r, v) => [x, r * c - v * s, r * s + v * c]; vanes.quad(at(x0 - 0.0045, 0.1712, -0.0022), at(x0 - 0.0045, 0.1712, 0.0022), at(x0 + 0.0045, 0.1712, 0.0022), at(x0 + 0.0045, 0.1712, -0.0022)); } vanes.facing(p => [0, p[1], p[2]]);
  const bolts = new Shape(); for (let i = 0; i < 10; i++) bolts.add(hex(0.0044, x0 + half - 0.0035, 0.0050).map(lift((i + 0.5) / 10 * TAU, 0.0970)));
  return [['CALIPER_PISTONS', body, 30, spot('lime'), 'metal'], ['CALIPER_DARK', new Shape().add(dark, pads, hose), 30, spot('dark'), 'metal'], ['CALIPER_STEEL', steel, 30, spot('steel'), 'metal'], ['DISC_VANES', vanes, 30, spot('iron'), 'metal'], ['DISC_BOLTS', bolts, 25, spot('steel'), 'metal']];
}

// ---- assembly ----------------------------------------------------------------------------------------------------------------
const CORNERS = [['LF', 1, false], ['RF', -1, false], ['LR', 1, true], ['RR', -1, true]];
function corners(stance, make) { // left and right share one shape
  const half = [false, true].map(rear => make(rimSpec(rear ? stance.rear : stance.front, rear), rear ? stance.rear : stance.front, rear)), flip = a => a.map((v, i) => i % 3 ? v : -v);
  return CORNERS.flatMap(([id, dir, rear]) => half[+rear].map(p => {
    const slot = p.slot.replace('xx', id), q = { ...p, name: `${slot}_${p.name}`, slot, parent: 'wheel_' + id }; if (dir > 0) return q;
    const ix = p.indices.slice(); for (let t = 0; t < ix.length; t += 3) [ix[t + 1], ix[t + 2]] = [ix[t + 2], ix[t + 1]]; return { ...q, positions: flip(p.positions), normals: flip(p.normals), indices: ix };
  }));
}
const make = (slot, g, list) => list.map(([label, shape, crease, uv, material = 'wheel']) => { const p = S.part(label, material, shape, { crease, uv, slot }); if (material === 'wheel') p.streams = { colour: shade(g, p) }; return p; });
function build({ stance, detail = 'near' }) { mid = detail === 'mid'; const far = detail === 'far'; return corners(stance, (g, w, rear) => [...make('WHEEL_xx', g, rim(g, far)), ...make('TIRE_xx', g, tyre(w, rear, far))]).map(sizes); }
function buildBlur({ stance, detail = 'near' }) { mid = detail === 'mid'; return corners(stance, g => make('WHEEL_xx_BLUR', g, rimBlur(g, detail === 'far')).map(p => ({ ...p, blur: true, ...(p.name === 'DISC' ? { alpha: true } : {}) }))); }
function buildBrakes({ stance, detail = 'near' }) { mid = detail === 'mid'; return corners(stance, (g, w) => brake(g, w, detail === 'far').flatMap(q => make(q[0].startsWith('DISC') ? 'DISC_xx' : 'CALIPER_xx', g, [q]))); }

// The turning spokes for the see-through blur disc, wheel centre in the middle, r = 1 is 0.2408 m. Five soft fans over a light haze.
function blurTexture(size = 256, rgb = [206, 207, 209]) {
  const px = Buffer.alloc(size * size * 4);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = (i + 0.5) / size * 2 - 1, v = 1 - (j + 0.5) / size * 2, r = Math.hypot(u, v) * STAR_R / 0.98, fan = (0.5 + 0.5 * Math.cos(SPOKES * Math.atan2(u, v))) ** 1.6, wide = clamp(0.030 / Math.max(r, 0.05), 0, 0.6), solid = 1 - smooth(0.078, 0.096, r);
    rgb.forEach((c, k) => { px[(j * size + i) * 4 + k] = c * (0.8 + 0.2 * Math.max(solid, fan)); }); px[(j * size + i) * 4 + 3] = 255 * clamp(Math.max(solid, 0.16 + wide * 0.45 + 0.34 * fan), 0, 1);
  }
  return px;
}
const tyreSkin = (part, stance, ...more) => { const wide = w => ({ ...w, rimRadius: LIP_R }); return require('../../f40/parts/wheels.js').tyreSkin(part, { ...stance, front: wide(stance.front), rear: wide(stance.rear) }, ...more); }; // same bones and rules as the F40's tyres

module.exports = { build, buildBlur, buildBrakes, tyreSkin, blurTexture, rimSpec, SQUARE, SPOKES };
