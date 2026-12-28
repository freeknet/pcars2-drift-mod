// The loose black and bright pieces of a DMC-12 road car: louvres over the rear window, slats of the quarter window, ribs of the slot behind
// the door, mirrors, wipers, handles, locks, exhausts, rear plate. Part format: kit/CONTRACT.md. Places: REFERENCE.md, read from road car photos.
//   build({ stance, detail })
//   EXHAUSTS     where flames and smoke come out, for tools/build-cars.js
// Everything takes its place from shape/surface.js and shape/lines.js, so it follows when the skin changes.
'use strict';
const S = require('../textures/shapes.js'), F = require('../shape/surface.js'), { L } = require('../shape/lines.js'), { spot, place, picture } = require('../textures/sheet.js');
const { TAU, lerp, clamp, smooth, range, Shape } = S;
const pick = (d, near, mid, far) => ({ near, mid, far })[d];
const both = (name, material, shape, o) => { const s = Array.isArray(shape) ? new Shape().add(shape) : shape; return [S.part(name + '_L', material, s, o), S.part(name + '_R', material, s.map(S.mirror), o)]; };
const lift = (p, d) => S.add(p, S.mul(F.normal(...p), d)), up = (x, z, d) => { const p = F.top(x, z); return lift(p, d); };
const along = (l, k, v, o) => { let i = 1; const s = Math.sign(l.at(-1)[k] - l[0][k]); while (i < l.length - 1 && (l[i][k] - v) * s < 0) i++; const [a, b] = [l[i - 1], l[i]], t = clamp((v - a[k]) / (b[k] - a[k] || 1), 0, 1); return o === undefined ? S.mix(a, b, t) : lerp(a[o], b[o], t); }; // point of a line where its coordinate k is v

// ---- louvres ------------------------------------------------------------------------------------------------------------------------
// A black frame lies in the field between roof and tail. A broad board in front, three slats, then the engine cover with two grilles and a
// raised rear edge. Rear edges of board and slats: read on two photos, z 1.13, 1.34, 1.53, 1.73.
const SLATS = [[1.215, 1.337], [1.410, 1.531], [1.606, 1.729]], RAIL = 0.026;
const side = z => along(L.deckSide, 2, z, 0), front = x => along(L.deckFront, 0, Math.abs(x), 2), rear = x => along(L.deck, 0, Math.abs(x), 2);
function louvres(d) {
  const nx = pick(d, 24, 12, 4), out = [], put = (name, shape, colour = 'black', crease = 40, material = 'plastic') => out.push(S.part(name, material, shape, { crease, uv: colour === 'black' ? grain : spot(colour) }));
  const grain = p => place('louvre', clamp(0.5 + p[0] / 1.4, 0, 1), clamp((p[2] - 0.86) / 1.2, 0, 1)), xs = z => range(nx + 1, i => lerp(-1, 1, i / nx) * (side(z) - RAIL * 0.6));
  // A board across the car: section given as [z, height over the skin], closed. End pieces reach under the rails.
  const board = (pts, bow = () => 0) => { const mid = pts.reduce((s, p) => s + p[0], 0) / pts.length, X = xs(mid); return S.loft(X.map(x => pts.map(([z, h]) => up(x, z + bow(x), h))), { closed: true, caps: true }); };
  const slat = ([a, b]) => board(d === 'far' ? [[a, -0.012], [b, 0.002], [b, -0.012]] : [[a, -0.0180], [a + 0.004, -0.0125], [a + 0.030, -0.0060], [lerp(a, b, 0.5), -0.0020], [b - 0.022, 0.0012], [b - 0.004, 0.0014], [b, -0.0014], [b - 0.001, -0.0120], [b - 0.005, -0.0125], [b - 0.007, -0.0065], [lerp(a, b, 0.5), -0.0110], [a + 0.026, -0.0160], [a + 0.004, -0.0230]]);
  put('LOUVRE_SLATS', SLATS.map(slat));
  const top = S.loft(range(nx + 1, i => { const u = lerp(-1, 1, i / nx), e = side(0.97) * u, z0 = Math.max(front(e), 0.882) + 0.004; return [[z0, -0.010], [z0, 0.0010], [z0 + 0.006, 0.0022], [1.06, 0.0020], [1.120, 0.0018], [1.129, -0.0010], [1.127, -0.0135], [1.120, -0.0135]].map(([z, h]) => up(clamp(u * side(clamp(z, 0.934, 1.99)), -9, 9), z, h)); }), { closed: true, caps: true }); put('LOUVRE_FRONT', top);
  // Side rails: a flat bar along the edge that stands a little above the steel.
  const zs = range(pick(d, 30, 12, 4), (i, n) => lerp(0.940, 1.985, i / (n - 1))), rail = S.loft(zs.map(z => { const x = side(z); return [[x - RAIL, -0.022], [x - RAIL, 0.0030], [x - RAIL + 0.003, 0.0052], [x - 0.0045, 0.0060], [x - 0.0012, 0.0046], [x - 0.0004, 0.0010], [x - 0.0004, -0.022]].map(([a, h]) => up(a, z, h)); }), { closed: true, caps: true }); out.push(...both('LOUVRE_RAIL', 'plastic', rail, { crease: 40, uv: grain }));
  // The engine cover: frame round two grilles, a rib between them, and the rear edge that rises like a small spoiler.
  const C0 = 1.792, C1 = 1.990, G = [1.822, 1.918], gx = x => Math.min(0.468, side(G[1]) - 0.105), sheet = (x0, x1, z0, z1, h0, h1, n = nx) => S.loft(range(n + 1, i => { const u = i / n; return [0, 0.5, 1].map(v => { const z = lerp(z0, z1, v), x = lerp(typeof x0 === 'function' ? x0(z) : x0, typeof x1 === 'function' ? x1(z) : x1, u); return up(x, z, lerp(h0, h1, v)); }); }), { closed: false }).facing([0, 1, 0]);
  const edge = z => side(z) - RAIL * 0.6, H = -0.0060; put('ENGINE_COVER', [sheet(z => -edge(z), edge, C0, G[0], H - 0.003, H), sheet(z => -edge(z), edge, G[1], 1.944, H, H), sheet(() => gx(), edge, G[0], G[1], H, H, 4), sheet(z => -edge(z), () => -gx(), G[0], G[1], H, H, 4), sheet(-0.016, 0.016, G[0], G[1], H, H, 2),
    S.loft(xs(1.80).map(x => [up(x, C0, H - 0.003), up(x, C0 + 0.001, H - 0.030)]), { closed: false }).facing([0, 0, -1])]);
  const spoiler = S.loft(range(nx + 1, i => { const x = lerp(-1, 1, i / nx) * (edge(1.96)), z1 = rear(x) - 0.001; return [[1.942, H - 0.001], [1.950, H + 0.0015], [z1 - 0.026, 0.0062], [z1 - 0.010, 0.0095], [z1 - 0.003, 0.0088], [z1, 0.0050], [z1 - 0.002, -0.0180], [z1 - 0.012, -0.0200]].map(([z, h]) => up(x, z, h)); }), { closed: true, caps: true }); put('ENGINE_COVER_EDGE', spoiler);
  if (d === 'far') { put('GRILLE_TRAY', sheet(() => -gx(), () => gx(), G[0], G[1], H - 0.012, H - 0.012), 'dark'); return out; }
  // Grilles: thin bars across the car over a dark tray, held by lengthwise strips.
  const bars = new Shape(), n = pick(d, 9, 5); for (const s of [1, -1]) { for (let i = 0; i < n; i++) { const z = lerp(G[0], G[1], (i + 0.5) / n); bars.add(S.loft(range(7, k => { const x = s * lerp(0.016, gx(), k / 6); return [[z - 0.0021, H - 0.0085], [z - 0.0021, H - 0.0014], [z + 0.0021, H - 0.0014], [z + 0.0021, H - 0.0085]].map(([q, h]) => up(x, q, h)); }), { closed: true, caps: false })); } for (const f of [0.34, 0.67]) bars.add(S.loft([G[0], G[1]].map(z => [[-0.0016, -0.009], [-0.0016, -0.0022], [0.0016, -0.0022], [0.0016, -0.009]].map(([a, h]) => up(s * lerp(0.016, gx(), f) + a, z, H + h))), { closed: true, caps: false })); }
  put('GRILLE_BARS', bars); put('GRILLE_TRAY', sheet(() => -gx(), () => gx(), G[0], G[1], H - 0.024, H - 0.024), 'dark');
  const lipAt = [[-gx(), G[0]], [gx(), G[0]], [gx(), G[1]], [-gx(), G[1]]], well = new Shape(); lipAt.forEach((a, i) => { const b = lipAt[(i + 1) % 4], m = 12; for (let k = 0; k < m; k++) { const p = [lerp(a[0], b[0], k / m), lerp(a[1], b[1], k / m)], q = [lerp(a[0], b[0], (k + 1) / m), lerp(a[1], b[1], (k + 1) / m)]; well.quad(up(...p, H), up(...q, H), up(...q, H - 0.024), up(...p, H - 0.024)); } }); put('GRILLE_WELL', well.facing(p => [-p[0], 0, 1.87 - p[2]]), 'dark');
  // The rib under the slats and a hinge plate at the top, seen through the gaps.
  const rib = S.loft(range(pick(d, 16, 8), (i, m) => { const z = lerp(1.08, 1.800, i / (m - 1)); return [[-0.011, -0.0350], [-0.011, -0.0165], [0.011, -0.0165], [0.011, -0.0350]].map(([x, h]) => up(x, z, h)); }), { closed: true, caps: true }); put('LOUVRE_RIB', rib, 'black');
  const lock = S.lathe([[0, 0.0125], [0.0025, 0.0120], [0.0032, 0.0095], [0.0022, 0.0080], [0.0022, 0]], pick(d, 20, 10)), q = up(0, 1.931, H), nn = F.normal(...F.top(0, 1.931)), fr = S.frame(q, [1, 0, 0], S.cross(nn, [1, 0, 0]), nn); put('COVER_LOCK', lock.map(p => fr([p[1], p[2], p[0]])).solid(), 'steel', 40, 'metal'); return out;
}

// ---- side: slats at the rear end of the quarter window, ribs in the slot behind the door --------------------------------------------------
function slats(d) {
  const far = d === 'far', nh = pick(d, 12, 6, 3), Q = L.quarterWindow, yAt = z => { const ys = Q.filter(p => Math.abs(p[2] - z) < 0.010).map(p => p[1]), m = (Math.min(...ys) + Math.max(...ys)) / 2; return [Math.min(...ys.filter(y => y < m)), Math.max(...ys.filter(y => y >= m))]; };
  // The ends of the slats stay inside the rounded corners of the window: the shorter of two measures counts.
  const slat = (z, bend) => { const [a0, b0] = yAt(z), [a1, b1] = yAt(Math.min(z + 0.016, 1.800)), a = Math.max(a0, a1), b = Math.min(b0, b1); return S.loft(range(nh + 1, i => { const v = i / nh, y = lerp(a + 0.003, b - 0.003, v), c = z - bend * (1 - (2 * v - 1) ** 2) + 0.006; return [[c - 0.0150, -0.0190], [c + 0.0060, 0.0024], [c + 0.0092, 0.0030], [c + 0.0100, 0.0012], [c - 0.0110, -0.0200]].map(([q, h]) => lift(F.side(q, y), h)); }), { closed: true, caps: true }); };
  const out = both('QUARTER_SLATS', 'plastic', (far ? [1.722, 1.778] : [1.700, 1.7255, 1.751, 1.7765]).map(z => slat(z, 0.006)), { crease: 45, uv: spot('black') });
  // The slot is a long upright opening that leans with the pillar; its two ribs run along it. zOf gives its front and rear edge at a height.
  const G = L.slot, zOf = y => { const zs = G.filter(p => Math.abs(p[1] - y) < 0.008).map(p => p[2]), m = (Math.min(...zs) + Math.max(...zs)) / 2; return [Math.max(...zs.filter(z => z <= m)), Math.min(...zs.filter(z => z > m))]; }, y0 = 0.8285, y1 = 1.0775, n = pick(d, 26, 12, 4);
  const rib = (f, w, h) => S.loft(range(n + 1, i => { const y = lerp(y0, y1, i / n), [a, b] = zOf(clamp(y, 0.834, 1.074)), c = lerp(a, b, f); return [[c - w, -0.0230], [c - w, h - 0.002], [c - w * 0.6, h], [c + w * 0.6, h], [c + w, h - 0.002], [c + w, -0.0230]].map(([z, o]) => lift(F.side(z, y), o)); }), { closed: true, caps: true });
  return [...out, ...both('SLOT_RIBS', 'plastic', [rib(0.355, 0.0068, -0.0012), rib(0.665, 0.0068, -0.0012)], { crease: 40, uv: spot('black') })];
}

// ---- mirrors ------------------------------------------------------------------------------------------------------------------------------------
// A foot on the black triangle in the window corner, an arm that runs outwards and back, and a square housing with soft edges. Housing size: guessed.
const MIRROR = { at: [0.905, 0.862, -0.372], w: 0.180, h: 0.100, deep: 0.082 };
function mirrors(d) {
  const { at, w, h, deep } = MIRROR, seg = pick(d, 6, 3, 1), yaw = S.turn('y', -9), put = p => S.add(yaw(p), at), face = (k, z, dx = 0) => S.roundRect(w * k, h * lerp(1, k, 0.85), 0.020 * Math.min(1, k), seg).map(([x, y]) => put([x + dx, y, z])); // z grows to the rear, where the glass is
  const rows = pick(d, 9, 5, 3), shell = S.loft([...range(rows, i => { const t = i / (rows - 1), k = 1 - 0.30 * (1 - Math.sqrt(1 - (1 - t) ** 2 * 0.98)); return face(k, lerp(-deep, 0, t), 0.012 * (1 - t) ** 2); }), face(0.975, 0.0040)], { caps: [true, false] });
  const inner = S.loft([face(0.975, 0.0040), face(0.915, 0.0042), face(0.900, -0.0060)], { caps: false }).facing([0, 0, 1]), glass = S.plate(S.roundRect(w * 0.9, h * 0.985, 0.018, seg), 0.002, { back: false, place: p => put([p[0], p[1], p[2] - 0.0065]) });
  const foot = F.side(-0.430, 0.822), n = F.normal(...foot), a = [[S.add(foot, S.mul(n, -0.006)), 0.034, 0.052], [S.add(foot, S.mul(n, 0.010)), 0.030, 0.048], [[lerp(foot[0], at[0], 0.42), 0.826, -0.424], 0.022, 0.036], [put([-0.066, -0.016, -0.056]), 0.022, 0.030], [put([-0.040, -0.008, -0.056]), 0.018, 0.024]]; // it ends inside the housing, well in front of the glass
  const path = S.curve(a.map(q => [...q[0], q[1], q[2]]), pick(d, 5, 3, 1)), arm = S.loft(path.map((q, i) => { const e = path[Math.min(path.length - 1, i + 1)], b = path[Math.max(0, i - 1)], t = S.unit([e[0] - b[0], e[1] - b[1], e[2] - b[2]]), U = S.unit(S.cross(t, [0, 0, 1])), V = S.unit(S.cross(U, t)); return S.roundRect(2 * q[3], 2 * q[4], Math.min(q[3], q[4]) * 0.55, pick(d, 4, 2, 1)).map(([x, y]) => [0, 1, 2].map(k => q[k] + U[k] * x * 0.72 + V[k] * y)); }), { caps: true });
  return [...both('MIRROR', 'plastic', shell, { crease: 45, uv: spot('black') }), ...both('MIRROR_ARM', 'plastic', arm, { crease: 45, uv: spot('black') }), ...both('MIRROR_FRAME', 'plastic', inner, { crease: 30, uv: spot('dark') }), ...both('MIRROR_GLASS', 'chrome', glass, { crease: 30, uv: spot('mirrorGlass') })];
}

// ---- wipers: parked at the foot of the windscreen, both blades point to the car's right ----------------------------------------------------------
function wipers(d) {
  const far = d === 'far', foot = x => along(L.screenFoot, 0, Math.abs(x), 2), on = (x, dz, h) => up(x, foot(x) + dz, h), rubber = [], metal = [];
  for (const [pivot, from, to] of [[0.470, 0.300, -0.170], [-0.085, -0.235, -0.690]]) { // pivot, inner and outer end of the blade
    const n = pick(d, 22, 9, 3), blade = (h, a = 0, b = 1, m = n) => range(m, k => { const t = lerp(a, b, k / (m - 1)), x = lerp(from, to, t); return on(x, 0.026 + 0.016 * t, typeof h === 'function' ? h(t) : h); });
    rubber.push(S.tube(blade(0.0042), 0.0040, { seg: pick(d, 6, 4, 3), flat: [0.55, 1], up: [0, 1, 0] })); if (far) continue;
    metal.push(S.tube(blade(t => 0.0120 + 0.0040 * Math.sin(Math.PI * t), 0.04, 0.96), t => 0.0033 * (0.6 + 0.4 * Math.sin(Math.PI * t)), { seg: pick(d, 7, 4) })); for (const c of [0.2, 0.8]) metal.push(S.tube(blade(t => 0.0080 + 0.0016 * Math.cos((t - c) / 0.14 * Math.PI), c - 0.14, c + 0.14, 7), 0.0028, { seg: pick(d, 6, 3) }));
    const mid = on(lerp(from, to, 0.5), 0.034, 0.0200), p = on(pivot, -0.012, 0.010), way = S.curve([p, on(lerp(pivot, lerp(from, to, 0.5), 0.25), 0.002, 0.021), on(lerp(pivot, lerp(from, to, 0.5), 0.65), 0.020, 0.024), mid], pick(d, 6, 3)), N = F.normal(...F.top(pivot, foot(pivot)));
    metal.push(S.tube(way, t => lerp(0.0090, 0.0044, t), { seg: pick(d, 8, 4), flat: [1, 0.45], up: N })); const X = S.unit(S.cross(N, [0, 0, 1])), fr = S.frame(p, X, S.cross(N, X), N);
    metal.push(S.lathe([[-0.016, 0.0165], [-0.003, 0.0160], [0.004, 0.0130], [0.009, 0.0115], [0.0112, 0.0090], [0.0112, 0]], pick(d, 18, 8)).map(q => fr([q[1], q[2], q[0]])).solid());
  }
  return [S.part('WIPERS', 'plastic', [...rubber, ...metal], { crease: 45, uv: spot('black') })];
}

// ---- door handle in the recess under the strip, door lock -------------------------------------------------------------------------------------------
function handles(d) {
  if (d === 'far') return []; const z0 = 0.349, z1 = 0.442, n = pick(d, 14, 7), flap = S.loft(range(n + 1, i => { const u = 0.5 - 0.5 * Math.cos(Math.PI * i / n), z = lerp(z0, z1, u), e = Math.min(1, Math.sqrt(clamp(1 - (1 - Math.min(u, 1 - u) / 0.10) ** 2 * (Math.min(u, 1 - u) < 0.10 ? 1 : 0), 0.02, 1))), y = 0.5700; return [[y + 0.0130 * e, -0.0080], [y + 0.0130 * e, 0.0016], [y + 0.0060 * e, 0.0040], [y - 0.0050 * e, 0.0042], [y - 0.0095 * e, 0.0022], [y - 0.0090 * e, -0.0040], [y, -0.0080]].map(([q, h]) => lift(F.side(z, q), h)); }), { closed: true, caps: true });
  const p = F.side(0.607, 0.722), N = F.normal(...p), X = S.unit(S.cross([0, 1, 0], N)), fr = S.frame(p, X, S.cross(N, X), N), spin = q => fr([q[1], q[2], q[0]]), s = pick(d, 28, 14), ring = S.lathe([[-0.002, 0.0152], [0.0020, 0.0148], [0.0032, 0.0132], [0.0030, 0.0112], [0.0012, 0.0104]], s).map(spin), core = S.lathe([[0.0012, 0.0104], [0.0018, 0.0098], [0.0018, 0]], s).map(spin), out = q => q.facing(N);
  const slit = S.box(0.0018, 0.0110, 0.0008, { place: S.chain(S.move(0, 0, 0.0021), fr) }); return [...both('HANDLE', 'plastic', flap, { crease: 40, uv: spot('glossBlack') }), ...both('LOCK_RING', 'chrome', out(ring), { crease: 45, uv: spot('chrome') }), ...both('LOCK_CORE', 'metal', out(core), { crease: 30, uv: spot('steel') }), ...both('LOCK_SLIT', 'plastic', slit, { crease: 30, uv: spot('dark') })];
}

// ---- exhausts and rear plate --------------------------------------------------------------------------------------------------------------------------
const TIP = [0.507, 0.366, 2.030], EXHAUSTS = [[0.507, 0.366, 2.05], [-0.507, 0.366, 2.05]];
function exhausts(d) { // plain round steel pipes under the rear band, a little tinted by the heat
  const seg = pick(d, 28, 14, 6), put = ([x, a, b]) => [TIP[0] + a, TIP[1] + b, TIP[2] + x], R = 0.0325, far = d === 'far';
  const pipe = S.tube(S.curve([[0.330, 0.345, 1.560], [0.420, 0.352, 1.640], [0.492, 0.362, 1.760], [0.507, 0.366, 1.880], [0.507, 0.366, 1.960]], pick(d, 5, 3, 1)), 0.0270, { seg, caps: true }), tip = S.lathe(far ? [[-0.090, R - 0.004], [0.018, R], [0.018, R - 0.004]] : [[-0.092, 0.0262], [-0.088, R - 0.0020], [-0.080, R - 0.0004], [0.0150, R], [0.0188, R - 0.0010], [0.0200, R - 0.0026], [0.0186, R - 0.0040], [0.0100, R - 0.0046]], seg).map(put), hole = S.lathe([[0.0100, R - 0.0046], [-0.110, R - 0.0060], [-0.111, 0]], seg).map(put).facing(p => S.sub([TIP[0], TIP[1], p[2] + 0.02], p));
  const heat = p => { const a = Math.atan2(p[1] - TIP[1], p[0] - TIP[0]); return place('heat', clamp((TIP[2] + 0.02 - p[2]) / 0.115, 0, 1), 0.5 + 0.45 * Math.sin(a)); };
  return [...both('EXHAUST_PIPE', 'metal', pipe, { crease: 40, uv: spot('iron') }), ...both('EXHAUST_TIP', 'metal', tip, { crease: 40, uv: heat }), ...both('EXHAUST_HOLE', 'metal', hole, { crease: 40, uv: spot('dark') })];
}
function plate(d) { // a plate without writing: white with a black line, in a thin chrome frame between the tail lamps
  const w = 0.355, h = 0.118, c = F.rear(0, 0.752), N = F.normal(...c), U = [1, 0, 0], V = S.unit(S.cross(N, U)), sign = V[1] < 0 ? -1 : 1, at = S.frame(S.add(c, S.mul(N, 0.004)), U, S.mul(V, sign), N), seg = pick(d, 5, 3, 1), turned = p => at([-p[0], p[1], p[2]]), D = p => { const q = S.sub(p, c); return [S.dot(q, U), S.dot(q, S.mul(V, sign))]; };
  const face = S.plate(S.roundRect(w - 0.006, h - 0.006, 0.006, seg), 0.0030, { place: turned }), rim = (k, z) => S.roundRect(w - k, h - k, 0.0095 - k / 2, seg).map(([x, y]) => turned([x, y, z])), frame = S.loft([rim(-0.006, -0.012), rim(-0.006, 0.0040), rim(-0.002, 0.0062), rim(0.006, 0.0060), rim(0.0085, 0.0028)], { caps: false }).facing(N), out = [S.part('PLATE', 'metal', face, { crease: 30, uv: picture('plateRear', p => { const [a, b] = D(p); return [0.5 - a / w, 0.5 - b / h]; }) })];
  if (d !== 'far') out.push(S.part('PLATE_FRAME', 'chrome', frame, { crease: 40, uv: spot('chrome') })); return out;
}

function build({ detail = 'near' } = {}) { return [louvres, slats, mirrors, wipers, handles, exhausts, plate].flatMap(f => f(detail)); }
module.exports = { build, EXHAUSTS, MIRROR };
