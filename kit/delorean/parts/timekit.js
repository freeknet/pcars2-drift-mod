// "Garage 55": our own time-machine kit for the DMC-12, as if somebody had built it in a garage in 1955. Every part and its place is our own design,
// not taken from any film car. Bare aluminium, black, steel, copper, brass, cloth cables, small blue and warm glows. Part format: kit/CONTRACT.md.
//   rear deck  the time ring (copper coil, 0.95 m) in a riveted cradle, heat sinks, capacitor cans, busbars, cables, pressure gauge
//   tail       four small nozzles in a riveted box under the rear band           roof    cooling panel, duct down the left C pillar, whip aerial
//   sides      two copper busbars on stand-offs, junction box, two cables        bonnet  plate with six louvres, two dials, two cables
//   cabin      brass time dial with a counter, knife switch and lever, small glowing coil on the shelf behind the seats
// Switching on for good: copy this file to parts/timekit.js. For the drawn pictures (dials, braid, blue glass) also add two lines, then run make-textures.js:
//   textures/sheet.js, in AREA:          timekit: [512, 1536, 1536, 512],
//   textures/make-textures.js, in DRAW:  timekit: (s, t) => require('../parts/timekit.js').draw(s, t),
// Without these two lines the kit uses plain spots of the parts sheet: dials without marks, pale instead of blue glass.
'use strict';
const S = require('../textures/shapes.js'), K = require('../shape/surface.js'), SHEET = require('../textures/sheet.js'), { spot, picture } = SHEET;
const { RAD, TAU, Shape, add, mul, sub, unit, cross, dot, lerp, smooth, clamp, range, curve, lathe, tube, loft, plate, box, circle, mirror } = S;

// ---- looks: [material, plain spot, more]. The names with a picture of their own are in CELLS ----
const LOOKS = {
  copper: ['copper', 'copper'], wire: ['copper', 'copper', { crease: 175 }], wound: ['copper', 'copper'], brass: ['chrome', 'brass'], alu: ['metal', 'alu'], steel: ['metal', 'steel', { crease: 75 }], iron: ['metal', 'iron'], black: ['plastic', 'black'], gloss: ['plastic', 'glossBlack'], dark: ['plastic', 'dark'],
  ceramic: ['plastic', 'white', { crease: 75 }], cloth: ['rubber', 'cloth', { crease: 95 }], brown: ['rubber', 'belt', { crease: 95 }], heat: ['metal', 'steel'],
  blue: ['lamp_white', 'lens', { lamp: 'glow', crease: 95 }], warm: ['lamp_amber', 'glow', { lamp: 'glow' }], fire: ['lamp_amber', 'glow', { lamp: 'brake' }], dial: ['lamp_amber', 'black', { lamp: 'glow' }],
};
const WIDE = 1536, HIGH = 512, CELLS = { time: [0, 0, 512, 512], volt: [512, 0, 256, 256], amp: [768, 0, 256, 256], gauge: [1024, 0, 256, 256], wound: [1280, 0, 256, 128], cloth: [1280, 128, 256, 128], brown: [512, 256, 256, 128], blue: [768, 256, 128, 128], copper: [896, 256, 128, 128], wire: [1024, 256, 256, 128], alu: [512, 384, 1024, 128] };
const drawn = () => !!SHEET.AREA.timekit, pic = (name, s, t) => { const [x, y, w, h] = CELLS[name]; return SHEET.place('timekit', (x + 1.5 + clamp(s, 0, 1) * (w - 3)) / WIDE, (y + 1.5 + clamp(t, 0, 1) * (h - 3)) / HIGH); };

// ---- small helpers ----
const both = s => new Shape().add(s, s.map(mirror));
const onTop = (x, z, h = 0) => { const p = K.top(x, z); return add(p, mul(K.normal(...p), h)); }, onSide = (z, y, h = 0) => { const p = K.side(z, y); return add(p, mul(K.normal(...p), h)); };
const spun = (o, a) => { const A = unit(a), U = unit(cross(Math.abs(A[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], A)), V = cross(A, U); return p => add(o, add(mul(A, p[0]), add(mul(U, p[1]), mul(V, p[2])))); };
const seat = (o, n, up = [0, 0, 1]) => { const N = unit(n), U = unit(sub(up, mul(N, dot(up, N)))), R = cross(U, N); return p => add(o, add(mul(R, p[0]), add(mul(U, p[1]), mul(N, p[2])))); }; // [across, along `up`, out of the surface]
const rivet = (o, n, r = 0.0042) => lathe([[-0.0005, r], [r * 0.45, r * 0.75], [r * 0.66, 0]], 6, { place: spun(o, n) });
let LEVEL = 0; // 0 near, 1 mid, 2 far: set by build()
const bolt = (o, n, r = 0.007) => LEVEL > 1 ? new Shape() : LEVEL ? lathe([[0, r * 1.2], [r, r * 0.8], [r, 0]], 5, { place: spun(o, n) }) : new Shape().add(lathe([[0, r * 1.5], [r * 0.25, r * 1.4], [r * 0.25, r]], 8, { place: spun(o, n) }), lathe([[r * 0.25, r], [r * 1.0, r], [r * 1.0, 0]], 6, { place: spun(o, n) }));
// A cable with its braid: every second ring turns the picture round, so that it runs on without a seam.
function cable(pts, r, q, look, steps = q(7, 3, 2)) {
  const path = curve(pts, steps), n = path.length, seg = q(12, 6, 4), dir = path.map((_, i) => unit(sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]))), s = new Shape(); let U = unit(cross(Math.abs(dir[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], dir[0]));
  const rows = path.map((p, i) => { U = unit(sub(U, mul(dir[i], dot(U, dir[i])))); const V = cross(dir[i], U); return range(seg + 1, j => { const a = j / seg * TAU; return add(p, add(mul(U, r * Math.cos(a)), mul(V, r * Math.sin(a)))); }); }), uv = (i, j) => pic(look, i % 2, j / seg), own = drawn();
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) s.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j], ...(own ? [uv(i, j), uv(i, j + 1), uv(i + 1, j + 1), uv(i + 1, j)] : [])); return s;
}
// Where a cable goes through sheet metal: a brass nut with a rubber collar. A clamp: a metal band with a foot.
const gland = (q, out, o, n, r) => { if (LEVEL > 1) return; out.brass.add(lathe([[-0.002, r * 1.75], [r * 0.45, r * 1.75], [r * 0.55, r * 1.6], [r * 0.55, r * 1.3]], q(6, 6, 5), { place: spun(o, n) })); if (q(1, 0, 0)) out.black.add(lathe([[r * 0.5, r * 1.32], [r * 1.5, r * 1.28], [r * 1.9, r * 1.02]], q(14, 8, 5), { place: spun(o, n) })); };
const clamps = (q, out, o, dir, n, r) => { if (LEVEL) return; const P = spun(o, dir), N = unit(n), side = unit(cross(N, unit(dir))); out.steel.add(lathe([[-0.007, r], [-0.007, r + 0.0025], [0.007, r + 0.0025], [0.007, r]], q(14, 8, 4), { place: P })); if (q(1, 0, 0)) { const f = add(o, add(mul(side, r + 0.011), mul(N, -r + 0.001))); out.steel.add(box(0.026, 0.014, 0.004, { place: seat(f, N, unit(dir)) })); out.iron.add(bolt(add(f, mul(N, 0.002)), N, 0.0042)); } };
// A flat plate with one round hole. outline: [a, b] anticlockwise, seen from its hole; place: [a, b, out].
function holed(outline, [ha, hb], r, thick, place, n = 24) {
  const o = S.ccw(outline), ray = t => { const c = Math.cos(t), s = Math.sin(t); let best = 9; for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length], ex = b[0] - a[0], ey = b[1] - a[1], d = c * ey - s * ex; if (Math.abs(d) < 1e-12) continue; const k = ((a[0] - ha) * ey - (a[1] - hb) * ex) / d, m = ((a[0] - ha) * s - (a[1] - hb) * c) / d; if (k > 0 && m >= -1e-6 && m <= 1 + 1e-6 && k < best) best = k; } return [ha + c * best, hb + s * best]; };
  const ts = [...range(n, i => i / n * TAU), ...o.map(p => (Math.atan2(p[1] - hb, p[0] - ha) + TAU) % TAU)].sort((a, b) => a - b), out = ts.map(ray), inn = ts.map(t => [ha + r * Math.cos(t), hb + r * Math.sin(t)]);
  return loft([out.map(p => [...p, 0]), out.map(p => [...p, thick]), inn.map(p => [...p, thick]), inn.map(p => [...p, 0])].map(l => l.map(place)), { wrap: true });
}
// A round instrument: brass rim, face with its picture, black case behind. a: towards the eye.
function dial(q, out, o, a, R, name, deep = 0.03, shell = 'black') {
  const A = unit(a), U = unit(sub([0, 1, 0], mul(A, A[1]))), W = cross(A, U), seg = q(40, 18, 8), at = (r, t, h) => add(o, add(mul(A, h), add(mul(W, r * Math.cos(t)), mul(U, r * Math.sin(t))))), P = p => add(o, add(mul(A, p[0]), add(mul(W, p[1]), mul(U, p[2])))), f = new Shape();
  out.brass.add(lathe(LEVEL > 1 ? [[-0.004, R], [0.004, R * 1.10], [0.007, R * 0.95]] : [[-0.006, R], [-0.004, R * 1.09], [0.004, R * 1.10], [0.008, R * 1.05], [0.007, R * 0.97], [0.0015, R * 0.95]], seg, { place: P })); out[shell].add(lathe(LEVEL ? [[-deep, 0], [-0.005, R * 0.96]] : [[-deep, 0], [-deep, R * 0.72], [-deep * 0.75, R * 0.88], [-0.005, R * 0.96]], q(28, 12, 6), { place: P }));
  const uv = t => pic(name, 0.5 + 0.5 * Math.cos(t), 0.5 - 0.5 * Math.sin(t)); for (let i = 0; i < seg; i++) { const s = i / seg * TAU, t = (i + 1) / seg * TAU; f.tri(at(0, 0, 0.002), at(R * 0.96, s, 0.002), at(R * 0.96, t, 0.002), ...(drawn() ? [pic(name, 0.5, 0.5), uv(s), uv(t)] : [])); } out.dial.add(f.facing(A));
}

// ---- the time ring. In its own frame: angle a round the ring (0 = left, 90 = top), distance from the middle, w out of its rear face ----
const RING = { z: 1.46, foot: 0.060, lean: 20, R: 0.405, r: 0.055, edge: 0.070 };
const VR = [0, Math.cos(RING.lean * RAD), Math.sin(RING.lean * RAD)], WR = [0, -VR[2], VR[1]], DECK = K.normal(...K.top(0, 1.6)), MID = add(add(K.top(0, RING.z), mul(DECK, RING.foot)), mul(VR, RING.R + RING.edge + 0.008));
const rim = (a, d, w = 0) => add(MID, add(mul(WR, w), [d * Math.cos(a), d * Math.sin(a) * VR[1], d * Math.sin(a) * VR[2]])), coil = (a, f, r) => rim(a, RING.R + r * Math.cos(f), r * Math.sin(f)), outward = a => [Math.cos(a), Math.sin(a) * VR[1], Math.sin(a) * VR[2]], around = a => [-Math.sin(a), Math.cos(a) * VR[1], Math.cos(a) * VR[2]];
const deck = (x, z, h) => add([x, K.top(0, z)[1], z], mul(DECK, h)); // over the louvres, level from side to side
function timeRing(q, out) {
  const { R, r, edge } = RING, N = 16, half = Math.PI / N, gap = 2.1 * RAD, M = q(12, 9, 6), turns = 17, own = drawn();
  out.dark.add(loft(range(q(48, 32, 16), (i, n) => range(q(8, 6, 5), (j, m) => coil(i / n * TAU, j / m * TAU, r - 0.007))), { wrap: true })); // the core
  for (let k = 0; k < N; k++) {
    const mid = (2 * k + 1) * half, a0 = mid - half + gap, a1 = mid + half - gap;
    if (q(1, 0, 0)) { const rows = range(4 * turns + 1, i => range(M + 1, j => coil(lerp(a0, a1, (i / 4 + j / M) / (turns + 1)), j / M * TAU, r - 0.003 + 0.0036 * [0, 0.86, 1, 0.86][i % 4]))), s = new Shape(); for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < M; j++) s.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]); const m = 2 * turns, g = sub(rows[m][0], rim(lerp(a0, a1, 0.5), R)), t = s.t[2 * m * M]; out.wire.add(dot(cross(sub(t[1], t[0]), sub(t[2], t[0])), g) < 0 ? s.flip() : s); } // wound wire: the turns climb by one wire on their way round
    else { const n = q(0, 3, 1), s = new Shape(), P = (i, j) => coil(lerp(a0, a1, i / n), j / M * TAU, r), uv = (i, j) => pic('wound', i / n, j / M); for (let i = 0; i < n; i++) for (let j = 0; j < M; j++) s.quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), ...(own ? [uv(i, j), uv(i, j + 1), uv(i + 1, j + 1), uv(i + 1, j)] : [])); out.wound.add(s.facing(p => { const d = sub(p, MID), a = Math.atan2(dot(d, VR), d[0]); return sub(p, rim(a, R)); })); }
    if (q(1, 0, 0)) for (const a of [a0, a1]) { const e = a === a0 ? -1 : 1, P = spun(rim(a, R), mul(around(a), e)); out.gloss.add(lathe([[-0.002, r - 0.010], [-0.001, edge], [0.005, edge], [0.006, r - 0.010]], 24, { place: P })); } // black end cheeks
    // The gaps in turn: a copper jumper from coil to coil, or a clamp with an insulator that carries the blue inner ring.
    const g = 2 * k * half, G = spun(rim(g, R), around(g));
    if (LEVEL === 1) out.gloss.add(lathe([[-0.018, r - 0.010], [-0.018, edge], [0.018, edge], [0.018, r - 0.010]], 11, { place: G })); if (!LEVEL) out[k % 2 ? 'black' : 'alu'].add(lathe([[-0.0075, r - 0.009], [-0.0075, r + 0.003], [0.0075, r + 0.003], [0.0075, r - 0.009]], 22, { place: G }));
    if (k % 2) { for (const f of q([70, 110], [90], [])) out.copper.add(tube(curve([-0.036, -0.026, 0, 0.026, 0.036].map((d, i) => add(coil(g, f * RAD, r + [0.000, 0.022, 0.030, 0.022, 0.000][i]), mul(around(g), d))), q(3, 2, 1)), 0.0042, { seg: q(6, 4, 4) })); continue; }
    const base = rim(g, R - r - 0.002), P = spun(base, mul(outward(g), -1)), seg = q(16, 9, 5), shed = q(4, 2, 0), body = []; for (let i = 0; i < shed; i++) { const x = 0.011 + i * 0.041 / shed, w = 0.041 / shed; body.push([x, 0.0095], [x + w * 0.45, 0.0100], [x + w * 0.55, 0.0175], [x + w * 0.80, 0.0170], [x + w * 0.98, 0.0105]); }
    if (LEVEL) out.brass.add(lathe([[0.050, 0.0125], [0.068, 0.0115], [0.092, 0.0100], [0.095, 0]].slice(0, q(0, 4, 3)), seg, { place: P })); else out.brass.add(lathe([[0, 0.019], [0.007, 0.019], [0.009, 0.016], [0.012, 0.014], [0.012, 0]], q(6, 6, 6), { place: P }), lathe([[0.050, 0.0115], [0.052, 0.0135], [0.064, 0.0135], [0.068, 0.0110], [0.090, 0.0100], [0.094, 0.0075], [0.095, 0]], seg, { place: P }));
    out.ceramic.add(lathe(shed ? [...body, [0.052, 0.0095]] : [[0.011, 0.014], [0.052, 0.014]], seg, { place: P }));
  }
  const inner = R - r - 0.080; out.blue.add(loft(range(q(110, 48, 22), (i, n) => { const a = i / n * TAU; return range(q(10, 6, 4), (j, m) => { const f = j / m * TAU; return rim(a, inner + 0.0095 * Math.cos(f), 0.0095 * Math.sin(f)); }); }), { wrap: true })); // glass tube
}
// The cradle: a riveted channel under the lower half, two holed plates each side of the middle, two beams across the deck and four struts.
const FRONT = 1.27, REAR = 1.655, FOOT = [[0.566, FRONT], [0.612, REAR]];
function cradle(q, out) {
  const a0 = -166 * RAD, a1 = -14 * RAD, n = q(44, 20, 8), lay = RING.R + RING.edge + 0.004, W = 0.074, T = 0.004, D = 0.040, sec = [[lay + T, -W - T], [lay + T, W + T], [lay - D, W + T], [lay - D, W], [lay, W], [lay, -W], [lay - D, -W], [lay - D, -W - T]];
  out.alu.add(loft(range(n + 1, i => sec.map(([d, w]) => rim(lerp(a0, a1, i / n), d, w)))));
  for (let i = 0; i < q(27, 0, 0); i++) for (const e of [1, -1]) out.steel.add(rivet(rim(lerp(a0 + 0.04, a1 - 0.04, i / 26), lay - 0.016, e * (W + T)), mul(WR, e), 0.0046));
  // plates between channel and beams, in the plane x = const
  const y = (z, h) => deck(0, z, h), P2 = p => [p[2], p[1]]; for (const x of q([0.150, 0.270], [0.150, 0.270], [0.210])) { const v = -Math.sqrt((lay + T) ** 2 - x * x), at = w => add(MID, add(mul(VR, v), mul(WR, w))), o = [y(FRONT + 0.012, 0.046), y(REAR - 0.012, 0.046), at(W + T), at(-W - T)].map(P2), c = o.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4], [0, 0]); 
    const h = Math.min(0.045, (at(0)[1] - y(1.47, 0.046)[1]) * 0.30); out.alu.add(both(holed(o, c, Math.max(0.010, h), 0.004, p => [x + p[2], p[1], p[0]], q(24, 12, 6)))); if (q(1, 0, 0)) for (const [i, j] of [[0, 1], [1, 2], [3, 0]]) { const A = o[i], B = o[j], m = 6; for (let k = 0; k < m; k++) { const t = (k + 0.5) / m, p = [lerp(A[0], B[0], t), lerp(A[1], B[1], t)], d = Math.hypot(c[0] - p[0], c[1] - p[1]), s = 0.010 / d; out.steel.add(both(rivet([x + 0.004, lerp(p[1], c[1], s), lerp(p[0], c[0], s)], [1, 0, 0]))); } } }
  // beams: channels open to the outside, on turned feet that stand on the steel beside the louvres
  for (const [k, [fx, z]] of FOOT.entries()) { const e = k ? 1 : -1, len = fx + 0.030, s = [[0, 0.012], [0.046, 0.012], [0.046, 0.016], [0.004, 0.016], [0.004, 0.044], [0.046, 0.044], [0.046, 0.048], [0, 0.048]].map(([d, h]) => [(d - 0.023) * e, h]); out.alu.add(loft([-len, len].map(x => s.map(([d, h]) => deck(x, z + d, h)))));
    for (let i = 0; i < q(20, 0, 0); i++) { const x = lerp(-len + 0.02, len - 0.02, i / 19); out.steel.add(rivet(deck(x, z + 0.010 * e, 0.048), DECK, 0.0045)); }
    for (const sx of [1, -1]) { const foot = onTop(sx * fx, z), n0 = K.normal(...foot), top = deck(sx * fx, z, 0.013); out.steel.add(lathe([[-0.003, 0.024], [0.004, 0.024], [0.006, 0.021], [0.006, 0.012], [Math.max(0.010, S.len(sub(top, foot))), 0.012]].slice(q(0, 1, 3)), q(20, 10, 5), { place: spun(foot, n0) })); if (q(1, 1, 0)) out.iron.add(bolt(deck(sx * fx, z, 0.048), DECK, 0.010)); } }
  out.alu.add(both(loft([FRONT + 0.02, REAR - 0.02].map(z => [[0.135, 0.014], [0.165, 0.014], [0.165, 0.046], [0.135, 0.046]].map(([x, h]) => deck(x, z, h))))));
  // struts: steel tubes with a turnbuckle and forks, from the horns of the channel to the ends of the beams
  const horn = rim(-20 * RAD, lay + T), seg = q(14, 8, 5); for (const [fx, z] of FOOT) { const e = z > 1.5 ? 1 : -1, a = add(horn, add(mul(WR, e * 0.050), mul(outward(-20 * RAD), 0.016))), b = add(deck(fx - 0.030, z, 0.062), [0, 0, 0]), d = unit(sub(b, a)), l = S.len(sub(b, a)), P = spun(a, d);
    out.steel.add(both(lathe([[0, 0.0115], [l, 0.0115]], seg, { place: P }))); if (q(1, 1, 0)) { out.brass.add(both(lathe([[l * 0.42, 0.0115], [l * 0.42, 0.0175], [l * 0.45, 0.0190], [l * 0.55, 0.0190], [l * 0.58, 0.0175], [l * 0.58, 0.0115]], 6, { place: P }))); for (const [o, s] of [[a, 0], [b, 1]]) { out.alu.add(both(box(0.034, 0.040, 0.034, { bevel: q(0.005, 0, 0), place: seat(o, s ? DECK : outward(-20 * RAD), s ? [0, 0, 1] : around(-20 * RAD)) }))); out.iron.add(both(bolt(add(o, mul(WR, 0.018)), WR, 0.0065))); } } }
}

// ---- behind the ring on a tray: two rows of heat sinks, two cans a side, three copper bars, gauge ----
function deckGear(q, out) {
  const z0 = 1.700, z1 = 1.930, w = 0.560;
  out.alu.add(loft([[z0, 0.012], [z1, 0.012], [z1, 0.017], [z0, 0.017]].map(([z, h]) => [-w, w].map(x => deck(x, z, h))).reduce((r, l) => [r[0].concat([l[0]]), r[1].concat([l[1]])], [[], []])));
  for (const [x, z] of [[0.545, 1.72], [0.545, 1.91]]) out.steel.add(both(lathe([[0, 0.014], [S.len(sub(deck(x, z, 0.013), onTop(x, z))) , 0.012]], q(12, 8, 5), { place: spun(onTop(x, z, -0.002), DECK) })));
  for (let i = 0; i < q(34, 0, 0); i++) for (const z of [z0 + 0.010, z1 - 0.010]) out.steel.add(rivet(deck(lerp(-w + 0.012, w - 0.012, i / 33), z, 0.017), DECK));
  for (const [z, high, deep] of [[1.772, 0.112, 0.092], [1.876, 0.078, 0.086]]) for (const x of [-0.226, 0, 0.226]) {
    const P = seat(deck(x, z, 0.017), DECK), wide = 0.204, fins = q(17, 8, 3); out.black.add(box(wide, deep, 0.014, { place: p => P([p[0], p[1], p[2] + 0.007]) }));
    for (let i = 0; i < fins; i++) { const u = lerp(-wide / 2 + 0.002, wide / 2 - 0.002, i / (fins - 1)), k = i === 0 || i === fins - 1 ? 0.80 : 1; out.alu.add(box(q(0.0026, 0.0036, 0.012), deep, high * k, { place: p => P([p[0] + u, p[1], p[2] + 0.012 + high * k / 2]) })); }
    if (q(1, 0, 0)) for (const u of [-0.107, 0.107]) for (const s of [-0.028, 0.028]) out.iron.add(bolt(P([u, s, 0]), DECK, 0.004));
  }
  // capacitor cans, standing in clamp bands
  const seg = q(36, 16, 7), tops = []; for (const [x, z] of [[0.402, 1.758], [0.508, 1.758]]) { const h = 0.190, r = 0.0475, o = deck(x, z, 0.017), P = spun(o, DECK); tops.push(add(o, mul(DECK, h)));
    out.alu.add(both(lathe(LEVEL ? [[0, r], [h - 0.003, r], [h - 0.003, r - 0.006]] : [[0, r], [h - 0.012, r], [h - 0.010, r + 0.0025], [h - 0.004, r + 0.0025], [h - 0.001, r - 0.001], [h - 0.003, r - 0.005]], seg, { place: P }))); out.gloss.add(both(lathe([[h - 0.004, r - 0.004], [h - 0.004, 0]], seg, { place: P })));
    if (!q(1, 1, 0)) continue; for (const c of [0.040, 0.135]) out.black.add(both(lathe(LEVEL ? [[c - 0.010, r], [c, r + 0.003], [c + 0.010, r]] : [[c - 0.009, r], [c - 0.009, r + 0.003], [c + 0.009, r + 0.003], [c + 0.009, r]], seg, { place: P })));
    for (const u of [-0.018, 0.018]) { const t = add(tops.at(-1), [u, 0, 0]); out.ceramic.add(both(lathe([[-0.005, 0.0105], [0.007, 0.0090], [0.008, 0.0050]], q(14, 6, 5), { place: spun(t, DECK) }))); out.brass.add(both(lathe([[0.006, 0.0050], [0.024, 0.0050], [0.025, 0]], q(12, 6, 4), { place: spun(t, DECK) }))); if (q(1, 0, 0)) out.brass.add(both(lathe([[0.010, 0.0095], [0.016, 0.0095]], 6, { place: spun(t, DECK) }), both(lathe([[0.016, 0.0095], [0.016, 0]], 6, { place: spun(t, DECK) })))); } }
  // busbars: flat copper on edge, in three black posts, with straps to the ring and to the cans
  const zb = 1.690, bars = [0.150, 0.186, 0.222], flat = (x0, x1, h, z = zb) => box(x1 - x0, 0.026, 0.006, { bevel: q(0.0015, 0, 0), place: p => add(deck((x0 + x1) / 2 + p[0], z, h), add(mul(DECK, p[1]), mul(cross([1, 0, 0], DECK), p[2]))) });
  const BACK = unit(cross([1, 0, 0], DECK)), rear = BACK[2] > 0 ? BACK : mul(BACK, -1);
  bars.forEach((h, i) => out.copper.add(flat(-0.350 + 0.02 * i, 0.350 - 0.02 * i, h))); for (const x of q([-0.285, 0, 0.285], [-0.285, 0, 0.285], [-0.285, 0.285])) { out.gloss.add(box(0.030, 0.235, 0.016, { place: p => add(deck(x + p[0], zb, 0.127 + p[1]), mul(rear, p[2] - 0.012)) })); if (q(1, 1, 0)) for (const h of bars) out.brass.add(bolt(add(deck(x + 0.0, zb, h), mul(rear, 0.003)), rear, 0.0065)); }
  for (const x of [0.118, 0.176]) if (q(1, 1, 0)) for (const h of bars) out.brass.add(both(bolt(add(deck(x, zb, h), mul(rear, 0.003)), rear, 0.005)));
  const strap = (pts, wide, side) => loft(curve(pts, q(6, 3, 1)).map((p, i, l) => { const d = unit(sub(l[Math.min(l.length - 1, i + 1)], l[Math.max(0, i - 1)])), U = unit(sub(side, mul(d, dot(side, d)))), N = cross(d, U); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => add(p, add(mul(U, a * wide / 2), mul(N, b * 0.002)))); }));
  const g = -67.5 * RAD, stud = coil(g, 90 * RAD, RING.r + 0.032); out.copper.add(both(strap([deck(0.148, zb, 0.222), add(deck(0.150, zb, 0.250), mul(rear, -0.010)), add(stud, [0, -0.012, 0.018]), stud], 0.028, [1, 0, 0]))); out.brass.add(both(bolt(stud, WR, 0.008)));
  if (q(1, 1, 0)) out.copper.add(both(tube(curve([deck(0.322, zb - 0.006, 0.186), deck(0.350, zb - 0.002, 0.200), add(tops[0], [-0.018, 0.021, 0]), add(tops[0], [0.018, 0.021, 0]), add(tops[1], [-0.018, 0.021, 0])], q(5, 2, 1)), 0.0045, { seg: q(8, 5, 4) })));
  // gauge on a bent brass pipe out of the middle heat sink
  const G = add(deck(0, 1.872, 0.178), [0, 0, 0]); dial(q, out, G, [0, 0.20, 1], 0.047, 'gauge', 0.030); out.brass.add(tube(curve([deck(0, 1.824, 0.060), deck(0, 1.826, 0.140), add(G, [0, -0.004, -0.030])], q(6, 3, 2)), 0.0060, { seg: q(10, 6, 4) }), lathe([[0, 0.011], [0.014, 0.011]], 6, { place: spun(deck(0, 1.825, 0.128), DECK) }));
}
// Thick cables: from the ends of the ring's cradle over the louvres into a plate in front, and two from the bars down beside the heat sinks.
function cables(q, out) {
  const zp = 1.110, P = (x, h, z = zp) => deck(x, z, h);
  out.alu.add(both(loft([0.20, 0.42].map(x => [[zp - 0.05, 0.008], [zp + 0.05, 0.008], [zp + 0.05, 0.013], [zp - 0.05, 0.013]].map(([z, h]) => deck(x, z, h)))))); if (q(1, 0, 0)) for (const x of [0.212, 0.31, 0.408]) for (const z of [zp - 0.04, zp + 0.04]) out.steel.add(both(rivet(deck(x, z, 0.013), DECK, 0.005)));
  for (const [i, [x, a, look, r]] of [[0.262, -43, 'cloth', 0.0165], [0.358, -30, 'brown', 0.0145]].entries()) {
    const from = coil(a * RAD, -100 * RAD, RING.r + 0.004), out1 = mul(WR, -1), line = [from, add(from, mul(out1, 0.055)), add(deck(x + 0.05, 1.27, 0.115 + 0.02 * i), [0, 0, 0]), P(x, 0.085, zp + 0.045), P(x, 0.012)]; out[look].add(both(cable(line, r, q, look)));
    const s = (n => { const t = new Shape(); const o = Object.fromEntries(['brass', 'black', 'steel', 'iron'].map(k => [k, new Shape()])); n(o); return o; void t; })(o => { gland(q, o, P(x, 0.012), DECK, r); gland(q, o, coil(a * RAD, -100 * RAD, RING.r - 0.004), out1, r); const c = curve(line, 8); clamps(q, o, c[20], sub(c[21], c[19]), DECK, r); }); for (const k of Object.keys(s)) if (s[k].t.length) out[k].add(both(s[k]));
  }
  const line = [deck(0.310, 1.684, 0.150), deck(0.338, 1.660, 0.120), deck(0.345, 1.600, 0.085), deck(0.345, 1.535, 0.055), deck(0.345, 1.520, -0.010)]; out.cloth.add(both(cable(line, 0.0125, q, 'cloth')));
  // from the outer can up to the horn of the cradle: the loop that is seen beside the ring
  const top = add(deck(0.526, 1.758, 0.017 + 0.190), [0, 0.018, 0]), end = coil(2 * RAD, 60 * RAD, RING.r + 0.002); out.brown.add(both(cable([top, add(top, [0.020, 0.045, 0]), add(S.mix(top, end, 0.5), [0.055, 0.035, 0.030]), add(end, mul(WR, 0.050)), end], 0.0110, q, 'brown'))); const o = Object.fromEntries(['brass', 'black', 'steel', 'iron'].map(k => [k, new Shape()])); gland(q, o, coil(2 * RAD, 60 * RAD, RING.r - 0.005), WR, 0.011); for (const k in o) out[k].add(both(o[k]));
}

// ---- tail: a riveted box under the rear band with four nozzles ----
function tail(q, out) {
  const w = 0.400, z = 2.086; out.alu.add(loft([-w, w].map(x => [[2.066, 0.429], [z, 0.422], [z, 0.346], [2.070, 0.338], [1.985, 0.338], [2.040, 0.429]].map(([a, b]) => [x, b, a])))); 
  for (let i = 0; i < q(27, 0, 0); i++) for (const y of [0.415, 0.353]) out.steel.add(rivet([lerp(-w + 0.012, w - 0.012, i / 26), y, z], [0, 0, 1], 0.0042));
  const seg = q(24, 12, 6); for (const x of [0.098, 0.292]) { const y = 0.384, P = p => [x + p[1], y + p[2], z + p[0]];
    out.black.add(both(lathe(LEVEL ? [[0.004, 0.0445], [0.008, 0.030]] : [[0, 0.0445], [0.006, 0.0445], [0.008, 0.042], [0.008, 0.030]], seg, { place: P }))); if (q(1, 0, 0)) for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU; out.iron.add(both(bolt([x + 0.0378 * Math.cos(a), y + 0.0378 * Math.sin(a), z + 0.008], [0, 0, 1], 0.0032))); }
    out.heat.add(both(lathe(LEVEL ? [[0.006, 0.0285], [0.040, 0.0262], [0.085, 0.0335], [0.084, 0.0315], [0.034, 0.0225]].filter((_, i) => LEVEL < 2 || i !== 1) : [[0.006, 0.0285], [0.020, 0.0255], [0.040, 0.0262], [0.066, 0.0300], [0.084, 0.0335], [0.086, 0.0325], [0.084, 0.0312], [0.060, 0.0265], [0.034, 0.0225], [0.022, 0.0225]], seg, { place: P })));
    for (let i = 0; i < q(3, 2, 0); i++) out.copper.add(both(tube(range(q(18, 10, 6), (k, n) => { const a = k / n * TAU, s = 0.0300 + 0.0008 * i * i; return P([0.018 + 0.0085 * i, s * Math.cos(a), s * Math.sin(a)]); }), 0.0038, { seg: q(6, 3, 3), closed: true, up: [0, 0, 1] })));
    out.warm.add(both(lathe([[0.020, 0.0224], [0.036, 0.0226]], seg, { place: P }).flip())); out.iron.add(both(lathe([[0.018, 0.0226], [0.018, 0.010]], seg, { place: P }))); out.fire.add(both(lathe([[0.017, 0.0135], [0.021, 0.0115], [0.024, 0]], seg, { place: P }))); }
}

// ---- roof: cooling panel between the doors, duct, aerial ----
function roof(q, out) {
  const z0 = 0.085, z1 = 0.655, W = 0.126, n = q(12, 4, 2), strip = (x0, x1, h0, h1, a = z0, b = z1) => loft(range(n + 1, i => { const z = lerp(a, b, i / n); return [[x0, h0], [x1, h0], [x1, h1], [x0, h1]].map(([x, h]) => onTop(x, z, h)); }));
  out.alu.add(strip(-W, W, -0.002, 0.004)); const ribs = q(13, 7, 4); for (let i = 0; i < ribs; i++) { const x = lerp(-0.100, 0.100, i / (ribs - 1)); out[i % 2 ? 'alu' : 'black'].add(strip(x - 0.0022, x + 0.0022, 0.003, 0.022, z0 + 0.045, z1 - 0.045)); }
  for (const z of [z0 + 0.026, z1 - 0.026]) out.copper.add(tube([-0.108, 0.108].map(x => onTop(x, z, 0.014)), 0.0105, { seg: q(14, 8, 5) })); if (q(1, 0, 0)) for (let i = 0; i < 16; i++) for (const e of [1, -1]) out.steel.add(rivet(onTop(e * 0.117, lerp(z0 + 0.012, z1 - 0.012, i / 15), 0.004), [0, 1, 0], 0.0045));
  // duct: ribbed hose of sheet metal, half sunk, in straps, into a small box above the ring's front beam
  const way = curve([[0.085, 0.632], [0.088, 0.725], [0.150, 0.800], [0.330, 0.838], [0.468, 0.885], [0.532, 0.985], [0.550, 1.160]], q(16, 7, 3)).map(([x, z]) => onTop(x, z, 0.013)), fine = way.length; out.steel.add(loft(way.map((p, i) => { const d = unit(sub(way[Math.min(fine - 1, i + 1)], way[Math.max(0, i - 1)])), N = K.normal(...p), U = cross(N, d), r = 0.0225 + (q(1, 0, 0) && i % 2 ? 0.0028 : 0); return range(q(10, 6, 4), (j, m) => { const a = j / m * TAU; return add(p, add(mul(U, r * Math.cos(a)), mul(N, r * Math.sin(a)))); }); })));
  if (q(1, 0, 0)) for (const t of [0.22, 0.46, 0.68, 0.88]) { const i = Math.round(t * (fine - 1)), p = way[i], d = sub(way[Math.min(fine - 1, i + 1)], way[i - 1]); out.alu.add(lathe([[-0.009, 0.0250], [-0.009, 0.0275], [0.009, 0.0275], [0.009, 0.0250]], q(20, 10, 5), { place: spun(p, d) })); const s = unit(cross(K.normal(...p), d)); if (q(1, 0, 0)) for (const e of [1, -1]) { const f = K.top(p[0] + s[0] * e * 0.036, p[2] + s[2] * e * 0.036); if (f) out.alu.add(box(0.022, 0.020, 0.004, { place: seat(add(f, [0, 0.001, 0]), K.normal(...f), s) })), out.steel.add(rivet(add(f, [0, 0.003, 0]), K.normal(...f), 0.0050)); } }
  const e = onTop(0.551, 1.185), E = seat(e, K.normal(...e)); out.alu.add(box(0.070, 0.066, 0.050, { bevel: q(0.005, 0.003, 0), place: p => E([p[0], p[1], p[2] + 0.022]) })); if (q(1, 0, 0)) for (const a of [-0.027, 0.027]) for (const b of [-0.025, 0.025]) out.steel.add(rivet(E([a, b, 0.047]), K.normal(...e)));
  const A = onTop(-0.405, 0.815), D = unit([-0.06, 1, 0.26]), P = spun(A, D); out.black.add(lathe([[-0.004, 0.021], [0.006, 0.020], [0.016, 0.012], [0.018, 0.007]], q(20, 12, 6), { place: P })); out.brass.add(lathe([[0.016, 0.0075], [0.030, 0.0075], [0.032, 0.0045], [0.034, 0]], 6, { place: P })); out.steel.add(tube([add(A, mul(D, 0.030)), add(A, mul(D, 0.36))], t => lerp(0.0024, 0.0013, t), { seg: q(6, 5, 3) }));
  if (q(1, 0, 0)) out.steel.add(tube(range(57, i => { const a = i / 9.33 * TAU; return P([0.034 + 0.040 * i / 56, 0.0062 * Math.cos(a), 0.0062 * Math.sin(a)]); }), 0.0012, { seg: 3 })); const b = q(10, 6, 4); out.brass.add(lathe(range(b + 1, i => [0.366 - 0.0085 * Math.cos(Math.PI * i / b), 0.0085 * Math.sin(Math.PI * i / b)]), q(16, 10, 6), { place: P }));
}

// ---- sides: busbars along the sill, junction box before the rear wheel, two cables up to the quarter window ----
function sides(q, out) {
  const z0 = -0.700, z1 = 0.660, n = q(14, 5, 2), X = (z, y) => Math.max(K.side(z, y)[0], K.side(z, 0.25)[0]) + 0.030, posts = q(7, 5, 3);
  for (const y of [0.284, 0.242]) { out.copper.add(both(loft(range(n + 1, i => { const z = lerp(z0, z1, i / n), x = X(z, y); return [[-0.003, -0.013], [0.003, -0.013], [0.003, 0.013], [-0.003, 0.013]].map(([a, b]) => [x + a, y + b, z]); }))));
    for (let i = 0; i < posts; i++) { const z = lerp(z0 + 0.05, z1 - 0.05, i / (posts - 1)), s = K.side(z, y)[0], x = X(z, y) - 0.003, l = x - s + 0.003, P = p => [s - 0.003 + p[0], y + p[1], z + p[2]], body = [[0, 0.013]]; for (let k = 0; k < q(2, 1, 0); k++) { const a = l * (0.1 + 0.42 * k), w = l * 0.42; body.push([a, 0.0100], [a + w * 0.45, 0.0160], [a + w * 0.95, 0.0100]); } body.push([l, 0.0095]); out.ceramic.add(both(lathe(body, q(12, 6, 4), { place: P }))); if (q(1, 0, 0)) out.brass.add(both(bolt([x + 0.006, y, z], [1, 0, 0], 0.0062))); } }
  const o = onSide(0.755, 0.398), N = K.normal(...o), P = seat(o, N, [0, 1, 0]), wide = 0.112, high = 0.132, deep = 0.034, B = p => P([p[0], p[1], p[2] + deep / 2 - 0.004]); out.alu.add(both(box(wide, high, deep, { bevel: q(0.007, 0.005, 0), steps: q(2, 1, 1), place: B })));
  const lid = deep - 0.004; if (q(1, 1, 0)) { out.black.add(both(plate(S.roundRect(wide - 0.018, high - 0.018, 0.006, q(3, 1, 1)), 0.0025, { place: p => P([p[0], p[1], p[2] + lid]) }))); out.brass.add(both(lathe([[0, 0.012], [0.004, 0.012], [0.005, 0.009], [0.011, 0.0085], [0.012, 0.007], [0.012, 0]], q(18, 9, 5), { place: spun(P([0, -0.030, lid + 0.002]), N) }))); }
  if (q(1, 0, 0)) for (const a of [-0.041, 0.041]) for (const b of [-0.051, 0.051]) out.steel.add(both(bolt(P([a, b, lid + 0.002]), N, 0.0045)));
  if (q(1, 1, 0)) for (const i of range(q(3, 2, 0), i => i)) out.warm.add(both(lathe([[0, 0.0060], [0.003, 0.0050], [0.0045, 0]], q(12, 6, 4), { place: spun(P([-0.022 + 0.022 * i, 0.028, lid + 0.002]), N) })));
  for (const y of [0.284, 0.242]) out.copper.add(both(loft(curve([[z1 - 0.004, y, X(z1, y)], [0.690, y + 0.012, X(0.66, y) + 0.001], [0.722, 0.338, 0.902 + (y < 0.26 ? 0.008 : 0)], [0.735, 0.350, 0.902 + (y < 0.26 ? 0.008 : 0)]], q(5, 2, 1)).map(([z, b, x]) => [[-0.003, -0.010], [0.003, -0.010], [0.003, 0.010], [-0.003, 0.010]].map(([u, v]) => [x + u, b + v * 0.8, z + v * 0.6])))));
  for (const [dz, look, end] of [[-0.024, 'cloth', [0.948, 0.800]], [0.024, 'brown', [1.000, 0.797]]]) { const r = 0.0095, a = P([-dz, high / 2, 0.014]), z = 0.755 + dz, pts = [a, add(a, [0.002, 0.030, 0.002]), onSide(z + 0.012, 0.560, 0.024), onSide(z + 0.040, 0.640, 0.024), onSide(lerp(z, end[0], 0.70), 0.725, 0.012), onSide(end[0], end[1] - 0.022, 0.012), onSide(end[0] + 0.004, end[1], -0.004)], s = Object.fromEntries(['brass', 'black', 'steel', 'iron'].map(k => [k, new Shape()]));
    out[look].add(both(cable(pts, r, q, look))); gland(q, s, a, [0, 1, 0], r); const e = onSide(end[0] + 0.003, end[1] - 0.002); gland(q, s, e, add(K.normal(...e), [0, -1.3, 0]), r); const c = curve(pts, 8); for (const i of [31, 40]) clamps(q, s, c[i], sub(c[i + 1], c[i - 1]), K.normal(...c[i]), r); for (const k in s) out[k].add(both(s[k])); }
}

// ---- bonnet: flush plate with louvres, two dials for the driver, two cables ----
function bonnet(q, out) {
  const z0 = -1.500, z1 = -1.010, W = 0.232, n = q(10, 4, 2), m = q(8, 4, 2);
  out.alu.add(loft(range(n + 1, i => { const z = lerp(z0, z1, i / n); return [...range(m + 1, j => onTop(lerp(-W, W, j / m), z, 0.0045)), ...range(m + 1, j => onTop(lerp(W, -W, j / m), z, -0.002))]; })));
  if (q(1, 0, 0)) { for (let i = 0; i < 17; i++) for (const e of [1, -1]) out.steel.add(rivet(onTop(e * (W - 0.010), lerp(z0 + 0.012, z1 - 0.012, i / 16), 0.0045), [0, 1, 0])); for (let i = 1; i < 15; i++) for (const z of [z0 + 0.012, z1 - 0.012]) out.steel.add(rivet(onTop(lerp(-W + 0.010, W - 0.010, i / 15), z, 0.0045), [0, 1, 0])); }
  for (const x of [0.108]) for (const zc of [-1.395, -1.265, -1.135]) { const w = 0.080, d = 0.036, a = q(12, 5, 2), b = q(6, 2, 1), h = (u, v) => 0.0045 + 0.0175 * Math.sqrt(Math.max(0, 1 - u ** 4)) * smooth(0, 1, v); out.alu.add(both(S.sheet(range(b + 1, i => range(a + 1, j => { const u = lerp(-1, 1, j / a), v = i / b; return onTop(x + u * w, zc + lerp(-d, d, v), h(u, v)); })), { out: [0, 1, -0.3] }))); // pressed louvres, open to the rear
    const u = range(a + 1, j => lerp(-1, 1, j / a)); out.dark.add(both(S.sheet([0, 1].map(k => u.map(t => onTop(x + t * w, zc + d - 0.003, k ? h(t, 0.98) : 0.003))), { out: [0, 0, 1] }))); }
  const eye = [0.337, 0.942, 0]; for (const [x, name] of [[0.188, 'volt'], [0.284, 'amp']]) { const g = K.top(x, -0.930), o = [x, g[1] + 0.043, -0.930]; dial(q, out, o, sub(eye, o), 0.0335, name, 0.050, 'alu'); }
  const c = onTop(0.236, -0.950), C = seat(c, K.normal(...c)); out.alu.add(box(0.176, 0.070, 0.006, { bevel: q(0.002, 0, 0), place: C })); if (q(1, 1, 0)) for (const x of [-0.048, 0.048]) out.black.add(box(0.026, 0.026, 0.020, { place: p => C([p[0] + x, p[1] + 0.006, p[2] + 0.010]) })); if (q(1, 0, 0)) for (const a of [-0.080, 0.080]) for (const b of [-0.027, 0.027]) out.steel.add(rivet(C([a, b, 0.003]), K.normal(...c)));
  if (q(1, 1, 0)) out.cloth.add(cable([onTop(0.150, -1.045, 0.004), onTop(0.158, -1.015, 0.014), onTop(0.222, -0.995, 0.012), onTop(0.236, -0.960, 0.010)], 0.0055, q, 'cloth', q(4, 2, 1)));
  const r = 0.0085, pts = [onTop(0.205, -1.485, 0.002), onTop(0.232, -1.520, 0.014), onTop(0.330, -1.590, 0.011), onTop(0.470, -1.680, 0.011), onTop(0.585, -1.770, 0.012), onTop(0.612, -1.800, -0.003)], s = Object.fromEntries(['brass', 'black', 'steel', 'iron'].map(k => [k, new Shape()])); out.cloth.add(both(cable(pts, r, q, 'cloth')));
  gland(q, s, onTop(0.207, -1.487, 0.004), [0.35, 1, -0.4], r); gland(q, s, onTop(0.611, -1.799), [-0.35, 1, 0.4], r); const l = curve(pts, 8); for (const i of [17, 28]) clamps(q, s, l[i], sub(l[i + 1], l[i - 1]), K.normal(...l[i]), r); for (const k in s) out[k].add(both(s[k]));
}

// ---- cabin ----
function cabin(q, out) {
  const o = [0, 0.829, -0.482], eye = [0.337, 0.942, 0], a = sub(eye, o); a[0] *= 0.6; dial(q, out, o, a, 0.064, 'time', 0.026); out.brass.add(box(0.050, 0.010, 0.040, { bevel: q(0.003, 0, 0), place: p => add([0, 0.779, -0.516], p) })); out.black.add(box(0.022, 0.030, 0.012, { place: p => add([0, 0.790, -0.510], p) }));
  // knife switch in front of the gear lever: two copper blades in brass jaws, half open
  const T = 0.529, Z = -0.335; out.gloss.add(box(0.108, 0.018, 0.096, { bevel: q(0.004, 0, 0), place: p => add([0, T + 0.009, Z], p) })); const top = T + 0.018, th = 38 * RAD, tip = (x, d) => [x, top + 0.016 + d * Math.cos(th), Z + 0.030 - d * Math.sin(th)];
  for (const x of [-0.026, 0.026]) { out.copper.add(box(0.0045, 0.094, 0.015, { place: p => { const [x0, y0, z0] = tip(x, 0.045 + p[1]); return [x0 + p[0], y0 + p[2] * Math.sin(th), z0 + p[2] * Math.cos(th)]; } })); if (LEVEL < 2) for (const e of [-1, 1]) for (const z of [Z + 0.030, Z - 0.032]) out.brass.add(box(0.003, 0.026, 0.017, { place: p => add([x + e * 0.0045, top + 0.012, z], p) })); if (q(1, 1, 0)) for (const z of [Z + 0.043, Z - 0.043]) out.brass.add(bolt([x, top, z], [0, 1, 0], 0.0055)); }
  out.gloss.add(tube([tip(-0.040, 0.086), tip(0.040, 0.086)], 0.0065, { seg: q(12, 8, 5) })); out.black.add(lathe([[0, 0.0050], [0.012, 0.0060], [0.034, 0.0100], [0.046, 0.0085], [0.050, 0]], q(18, 10, 6), { place: spun(tip(0, 0.090), sub(tip(0, 1), tip(0, 0))) }));
  // lever in a brass quadrant on the passenger's side of the tunnel
  const L = [-0.066, 0.526, -0.088]; out.brass.add(plate(range(q(20, 10, 6) + 1, (i, n) => { const t = i / (n - 1) * Math.PI; return [0.050 * Math.cos(t), 0.050 * Math.sin(t)]; }), 0.004, { place: p => [L[0] - 0.008 + p[2], L[1] + p[1], L[2] + p[0]] })); const D = unit([0, 1, -0.42]); out.steel.add(tube([add(L, [0, 0.008, 0]), add(L, mul(D, 0.140))], 0.0045, { seg: q(10, 6, 4) })); const k = q(10, 6, 4); out.black.add(lathe(range(k + 1, i => [0.150 - 0.0155 * Math.cos(Math.PI * i / k), 0.0155 * Math.sin(Math.PI * i / k)]), q(18, 10, 6), { place: spun(L, D) })); if (q(1, 1, 0)) out.iron.add(bolt([L[0] + 0.001, L[1] + 0.010, L[2]], [1, 0, 0], 0.0060));
  // small coil on the shelf behind the seats: a glass tube with blue light in a coil of copper pipe
  const C = [0, 0.862, 0.690], turns = 9, half = 0.120, steps = q(16, 7, 0); out.black.add(box(0.330, 0.012, 0.090, { bevel: q(0.004, 0, 0), place: p => add([0, 0.803, C[2]], p) })); out.blue.add(lathe([[-half - 0.010, 0.021], [half + 0.010, 0.021]], q(22, 12, 6), { place: p => add(C, p) }));
  out.copper.add(steps ? tube(range(turns * steps + 1, i => { const t = i / (turns * steps), f = t * turns * TAU; return add(C, [lerp(-half, half, t), 0.034 * Math.cos(f), 0.034 * Math.sin(f)]); }), 0.0058, { seg: q(7, 4, 4) }) : lathe([[-0.02, 0.036], [0.02, 0.036]], 6, { place: p => add(C, p) }));
  for (const e of [1, -1]) { out.brass.add(lathe(LEVEL ? [[0.126, 0.026], [0.147, 0.027], [0.148, 0]] : [[0.126, 0], [0.126, 0.026], [0.128, 0.028], [0.146, 0.028], [0.149, 0.025], [0.149, 0]], q(22, 12, 6), { place: p => [C[0] + e * p[0], C[1] + p[1], C[2] + p[2]] })); out.ceramic.add(lathe(LEVEL ? [[0, 0.016], [0.032, 0.010]] : [[0, 0.016], [0.006, 0.016], [0.010, 0.011], [0.016, 0.016], [0.022, 0.011], [0.032, 0.010]], q(16, 10, 5), { place: spun([e * 0.137, 0.808, C[2]], [0, 1, 0]) })); }
}

// Bare sheet metal: the picture is laid on from above, from the side or from behind, whichever way the face looks. HOME: middle of the group.
const HOME = { RING: MID, CRADLE: MID, DECK: [0, 1, 1.8], CABLES: [0, 1.1, 1.1], TAIL: [0, 0.38, 2.05], ROOF: [0, 1.12, 0.5], SIDES: [0.9, 0.4, 0.755], BONNET: [0, 0.78, -1.2], CABIN: [0, 0.8, -0.4] };
const sheetMetal = h => (p, n) => Math.abs(n[1]) > 0.7 ? pic('alu', 0.5 + (p[0] - h[0]) / 1.9, 0.5 + (p[2] - h[2]) / 0.95) : pic('alu', 0.5 + (Math.abs(n[0]) > 0.7 ? p[2] - h[2] + 0.1 * p[0] : p[0]) / 1.9, 0.5 + (p[1] - h[1]) / 0.95);
let near = null; // names of the pieces: a level that leaves one out gets a grain of it inside the ring's core, so that every level has the same names
const FLAT = { blue: 4, copper: 4, wire: 2.4 }; // looks laid on straight from the side they are seen from: metres across the picture
const SETS = { RING: timeRing, CRADLE: cradle, DECK: deckGear, CABLES: cables, TAIL: tail, ROOF: roof, SIDES: sides, BONNET: bonnet, CABIN: cabin };
function build({ detail = 'near' } = {}) {
  const level = LEVEL = Math.max(0, ['near', 'mid', 'far'].indexOf(detail)), q = (...v) => v[level], parts = [], names = Object.keys(LOOKS);
  const heat = picture('heat', p => [clamp((2.172 - p[2]) / 0.086, 0, 1), 0.3]);
  for (const [set, make] of Object.entries(SETS)) { const out = Object.fromEntries(names.map(n => [n, new Shape()])); make(q, out); if (out.wound.t.length) { out.wire.add(out.wound); out.wound = new Shape(); } // same piece name on all levels
    for (const n of names) { if (!out[n].t.length) continue; const [material, plain, more] = LOOKS[n], uv = n === 'heat' ? heat : n === 'alu' && drawn() ? sheetMetal(HOME[set]) : FLAT[n] && drawn() ? p => pic(n, 0.5 + p[0] / FLAT[n], 0.5 + (p[1] - 1 + 0.5 * p[2]) / FLAT[n]) : spot(plain); parts.push(S.part(`TIME_${set}_${n.toUpperCase()}`, material, out[n], { uv, ...more, ...(set === 'CABIN' ? { slot: 'INTERIOR' } : {}) })); } }
  if (!level) near = parts.map(p => [p.name, p.material, p.lamp, p.slot]); else { if (!near) { build({}); LEVEL = level; } for (const [name, material, lamp, slot] of near) if (!parts.some(p => p.name === name)) parts.push(S.part(name, material, box(0.004, 0.004, 0.002, { place: p => add(slot ? [0, 0.812, 0.690] : MID, add(p, slot ? [0, 0, 0] : [RING.R, 0, 0])) }), { uv: spot('dark'), ...(lamp ? { lamp } : {}), ...(slot ? { slot } : {}) })); }
  return parts;
}

// ---- our pictures: (s, t) in the area `timekit` of the parts sheet, t = 0 on top. Gives { d colour, s mirror colour, g sharpness, e light } ----
const mixed = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), look = (name, e = [0, 0, 0]) => { const [d, s, g] = SHEET.PLAIN[name]; return { d, s, g, e }; }, over = (a, b, t) => t <= 0 ? a : ({ d: mixed(a.d, b.d, t), s: mixed(a.s, b.s, t), g: lerp(a.g, b.g, t), e: mixed(a.e, b.e, t) });
const oval = (cx, cy, rx, ry, n = 18) => range(n + 1, i => [cx + rx * Math.sin(i / n * TAU), cy + ry * Math.cos(i / n * TAU)]), SIX = [[0.50, 0.95], [0.25, 0.85], [0.06, 0.50], [0.02, 0.25], [0.15, 0.03], [0.35, 0], [0.55, 0.12], [0.58, 0.35], [0.42, 0.55], [0.20, 0.53], [0.04, 0.35]];
const DIGIT = { 0: oval(0.3, 0.5, 0.28, 0.5), 1: [[0.12, 0.80], [0.33, 1], [0.33, 0]], 2: curve([[0.03, 0.78], [0.12, 0.95], [0.30, 1], [0.50, 0.92], [0.55, 0.72], [0.42, 0.48], [0, 0]], 4).concat([[0.6, 0]]), 3: curve([[0.03, 0.90], [0.30, 1], [0.54, 0.84], [0.48, 0.62], [0.26, 0.54], [0.50, 0.46], [0.58, 0.24], [0.42, 0.03], [0.20, 0], [0, 0.12]], 4), 4: [[0.45, 0], [0.45, 1], [0, 0.30], [0.60, 0.30]], 5: [[0.55, 1], [0.10, 1], ...curve([[0.05, 0.55], [0.30, 0.62], [0.55, 0.48], [0.58, 0.25], [0.42, 0.03], [0.20, 0], [0, 0.10]], 4)], 6: curve(SIX, 4), 7: [[0, 1], [0.6, 1], [0.2, 0]], 8: [...oval(0.3, 0.77, 0.23, 0.23), ...oval(0.3, 0.27, 0.28, 0.27)], 9: curve(SIX.map(([x, y]) => [0.6 - x, 1 - y]), 4) };
const stroke = (list, x, y) => { let best = 9; for (let i = 1; i < list.length; i++) { const [a, b] = [list[i - 1], list[i]], ex = b[0] - a[0], ey = b[1] - a[1], k = clamp(((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1), 0, 1); best = Math.min(best, Math.hypot(x - a[0] - k * ex, y - a[1] - k * ey)); } return best; };
// Distance to a number, in units of its height; x, y from its middle, y up.
const number = (word, x, y) => { const w = word.length * 0.82 - 0.22, u = x + w / 2, v = y + 0.5; if (u < -0.2 || u > w + 0.2 || v < -0.2 || v > 1.2) return 9; let best = 9; for (let i = 0; i < word.length; i++) best = Math.min(best, stroke(DIGIT[word[i]], u - i * 0.82, v)); return best; };
const LIGHT = [150, 128, 92], needle = (x, y, turn, from, to, w) => { const a = turn * RAD, f = x * Math.sin(a) + y * Math.cos(a), g = Math.abs(x * Math.cos(a) - y * Math.sin(a)); return Math.max(g - w * (1 - 0.6 * clamp((f - from) / (to - from), 0, 1)), from - f, f - to); }; // turn: degrees clockwise from the top
function meter(x, y, px, { face, ink, end, value, labels, red }) { // half size 1
  const on = d => clamp(0.5 - d / px, 0, 1), r = Math.hypot(x, y), a = Math.atan2(x, y) / RAD, lit = face === 'black' ? LIGHT : [0, 0, 0]; let l = look(face, face === 'black' ? [0, 0, 0] : [92, 84, 66]); if (face !== 'black') l = { ...l, d: l.d.map(v => v * (0.90 - 0.10 * r)) }; const k = clamp((a + 130) / 260, 0, 1);
  l = over(l, look('red', [120, 14, 8]), on(Math.max(Math.abs(r - 0.80) - 0.035, (1 - red - k) * 3, Math.abs(a) - 130))); l = over(l, look(ink, lit), on(Math.max(Math.abs(r - 0.86) - 0.012, (Math.abs(a) - 130.5) / 60)));
  const n = 40, i = Math.round(k * n), at = (-130 + 260 * i / n) * RAD, main = i % 8 === 0; l = over(l, look(ink, lit), on(Math.max(Math.abs(x * Math.cos(at) - y * Math.sin(at)) - (main ? 0.018 : 0.009), Math.abs(r - (main ? 0.78 : 0.82)) - (main ? 0.08 : 0.04))));
  labels.forEach((w, j) => { const b = (-130 + 260 * j / (labels.length - 1)) * RAD; l = over(l, look(ink, lit), on((number(w, (x - 0.55 * Math.sin(b)) / 0.19, (y - 0.55 * Math.cos(b)) / 0.19) - 0.075) * 0.19)); });
  l = over(l, look(end, end === 'red' ? [190, 40, 16] : [0, 0, 0]), on(needle(x, y, -130 + 260 * value, -0.20, 0.74, 0.035))); return over(l, look('brass'), on(r - 0.085));
}
const PAINT = {
  time(x, y, px) { // brass face: a century on its scale with a red mark on 55, in the middle four number wheels
    const on = d => clamp(0.5 - d / px, 0, 1), r = Math.hypot(x, y), a = (Math.atan2(x, y) / TAU + 1) % 1, ink = look('dark'), n = Math.round(a * 100), at = n / 100 * TAU, main = n % 10 === 0; let l = look('brass', [70, 46, 16]); l = { ...l, d: l.d.map(v => v * (0.92 + 0.10 * Math.sin(r * 190))), g: 150 };
    l = over(l, ink, on(Math.abs(r - 0.925) - 0.006)); l = over(l, ink, on(Math.max(Math.abs(x * Math.cos(at) - y * Math.sin(at)) - (main ? 0.012 : 0.0055), Math.abs(r - (main ? 0.86 : 0.885)) - (main ? 0.065 : 0.035))));
    for (let i = 0; i < 10; i++) { const b = i / 10 * TAU, h = 0.135; l = over(l, ink, on((number(i + '0', (x - 0.67 * Math.sin(b)) / h, (y - 0.67 * Math.cos(b)) / h) - 0.085) * h)); }
    l = over(l, look('red', [210, 30, 12]), on(needle(x, y, 0.55 * 360, 0.44, 0.93, 0.040))); l = over(l, ink, on(Math.abs(r - 0.47) - 0.005));
    const w = Math.abs(x) - 0.375, v = Math.abs(y) - 0.140, d = Math.max(w, v); l = over(l, look('brass', [90, 60, 22]), on(d - 0.035)); l = over(l, look('dark'), on(d)); // the window
    const i = Math.floor((x + 0.36) / 0.18), u = x + 0.36 - 0.18 * i - 0.09; if (i >= 0 && i < 4) { const bend = Math.sqrt(Math.max(0, 1 - (y / 0.145) ** 2)); l = over(l, { d: [26, 26, 27].map(q => q * (0.4 + 1.0 * bend)), s: [40, 40, 42], g: 120, e: [10, 7, 3] }, on(Math.max(Math.abs(u) - 0.081, Math.abs(y) - 0.13))); l = over(l, look('number', [235, 190, 120]), on((number('1955'[i], u / 0.165, y / 0.165) - 0.075) * 0.165)); } return l;
  },
  volt: (x, y, px) => meter(x, y, px, { face: 'black', ink: 'number', end: 'red', value: 0.62, labels: ['0', '2', '4', '6', '8', '10'], red: 0.2 }), amp: (x, y, px) => meter(x, y, px, { face: 'black', ink: 'number', end: 'red', value: 0.38, labels: ['0', '30', '60', '90'], red: 0.12 }),
  gauge: (x, y, px) => meter(x, y, px, { face: 'white', ink: 'dark', end: 'dark', value: 0.71, labels: ['0', '1', '2', '3', '4'], red: 0.25 }),
  wound(x) { const f = ((x + 1) / 2 * 12) % 1, k = Math.sqrt(Math.max(0, 1 - (2 * f - 1) ** 2)), c = look('copper'); return { ...c, d: c.d.map(v => v * (0.30 + 0.75 * k)), s: c.s.map(v => v * (0.22 + 0.72 * k)) }; },
  braid(x, y, d, tracer) { const a = (x + 1) * 5, b = (y + 1) * 5, u = Math.floor(a + b), v = Math.floor(a - b), up = (u + v) & 1, f = up ? (a + b) % 1 : ((a - b) % 1 + 1) % 1, k = 0.45 + 0.75 * Math.sin(Math.PI * f), t = up && (u % 5 + 5) % 5 === 0; return { d: (t ? tracer : d).map(q => q * k), s: [16, 15, 14], g: 14, e: [0, 0, 0] }; },
  cloth: (x, y) => PAINT.braid(x, y, [38, 38, 41], [132, 126, 116]), brown: (x, y) => PAINT.braid(x, y, [92, 58, 34], [40, 30, 24]),
  copper(x, y) { const n = 0.5 + 0.25 * Math.sin(x * 5 + 3 * Math.sin(y * 4)) + 0.25 * Math.sin(y * 9 + 2 * Math.sin(x * 7)); return { d: mixed([78, 38, 21], [108, 55, 31], n), s: mixed([138, 80, 53], [214, 138, 98], n), g: 135 + 50 * n, e: [0, 0, 0] }; }, // copper that has been handled: brown shades in it
  wire(x, y) { const c = PAINT.copper(x, y); return { ...c, d: c.d.map(v => v * 0.90), s: c.s.map(v => v * 0.94), g: 165 }; },
  alu(x, y) { // bare aluminium that has been filed, bent and touched: fine lines, clouds, some darker marks
    const h = v => { const q = Math.sin(v * 127.1) * 43758.5453; return q - Math.floor(q); }, line = h(Math.floor((y + 1) * 62) + 3) - 0.5, c = Math.sin(x * 9 + 2.3 * Math.sin(y * 3.1 + 1)) * Math.sin(y * 4.7 + 1.9 * Math.sin(x * 6.3)), dirt = clamp(Math.sin(x * 23 + 3 * Math.sin(y * 5)) * Math.sin(y * 7 + 2 * Math.sin(x * 15)) - 0.45, 0, 1), k = 1 + 0.10 * line + 0.09 * c - 0.45 * dirt;
    return { d: [84, 86, 89].map(v => v * k), s: [160, 162, 166].map(v => v * (1 + 0.10 * line + 0.10 * c - 0.40 * dirt)), g: 92 + 34 * c - 30 * dirt, e: [0, 0, 0] }; },
  blue: () => ({ d: [126, 196, 255], s: [70, 96, 128], g: 215, e: [96, 176, 255] }),
};
function draw(s, t) { const X = s * WIDE, Y = t * HIGH; for (const [name, [x, y, w, h]] of Object.entries(CELLS)) if (X >= x && X < x + w && Y >= y && Y < y + h) return PAINT[name](clamp((X - x - 1.5) / (w - 3), 0, 1) * 2 - 1, 1 - 2 * clamp((Y - y - 1.5) / (h - 3), 0, 1), 3 / Math.min(w, h)); return look('black'); }

module.exports = { build, draw, AREA: [512, 1536, 1536, 512] };
