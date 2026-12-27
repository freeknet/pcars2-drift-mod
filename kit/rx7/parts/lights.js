// All lamps of the RX-7: raised pop-up headlights, black band round the tail with its round red lamps, middle brake lamp, lamps low in the rear
// bumper, repeaters on the front fenders, number plates with their lights. Part format: kit/CONTRACT.md.
// `lamp` on a part says which lamp of the car lights it (materials.json, "lights"). Lamp pictures are on our parts sheet, black where nothing shines.
// Everything is found on the skin of shape/surface.js. The body needs no holes for these pieces: they lie on it. Where it has holes, they cover them.
//   LID, EDGE    the place of the closed headlight lid on the bonnet and the outline of the tail band, for whoever cuts the holes
'use strict';
const S = require('../textures/shapes.js'), K = require('../textures/skin.js'), { spot, picture, place, paint, plainPaint } = require('../textures/sheet.js');
const { Shape, lerp, range, smooth, clamp } = S, { L } = require('../shape/lines.js');

// Left lamp first; the right one is its mirror image. Pictures with writing are never mirrored.
const both = parts => parts.flatMap(p => {
  const indices = p.indices.slice(), flip = (v, i) => i % 3 ? v : -v; for (let t = 0; t < indices.length; t += 3) [indices[t + 1], indices[t + 2]] = [indices[t + 2], indices[t + 1]];
  return [{ ...p, name: p.name + '_L' }, { ...p, name: p.name + '_R', positions: p.positions.map(flip), normals: p.normals.map(flip), indices }];
});

// ---- pop-up headlights ---------------------------------------------------------------------------------------------------
// A black box with the lamp filling its front, under a lid that is the piece of bonnet over it, turned up. The dark tub under it belongs to body.js.
// Places: corners of the lens, the box and the lid found by crossing the lines of sight of photos 02, 04 and 05 (left and right lamp), good to about 1 cm.
const LID = { x0: 0.468, x1: 0.727, front: x => -1.862 + 0.040 * smooth(0.52, 0.68, x) + 0.048 * smooth(0.67, 0.728, x), rear: x => -1.625 - 0.035 * smooth(0.57, 0.486, x), edge: [0.490, 0.754, -1.832], deg: 40 };
const LENS = { x: [0.480, 0.698], y: [0.579, 0.712], z: x => -1.826 + 0.028 * clamp((x - 0.482) / 0.214, -0.1, 1.1) }; // z: the lens looks a little outwards
// A loop with four rounded corners [x, y, z, radius], n steps in each corner and k on each side: rings with the same n and k join up.
const ring4 = (c, n, k) => { const cut = c.map((p, i) => [3, 1].map(q => { const o = c[(i + q) % 4], d = S.sub(o, p), l = S.len(d); return S.add(p, S.mul(d, Math.min(p[3], l * 0.49) / l)); })); return c.flatMap((p, i) => { const [a, b] = cut[i], next = cut[(i + 1) % 4][0]; return [...range(n + 1, j => { const t = j / n; return a.map((v, q) => (1 - t) ** 2 * v + 2 * t * (1 - t) * p[q] + t * t * b[q]); }), ...range(k, j => S.mix(b, next, (j + 1) / (k + 1)))]; }); };
function popUp(far) {
  const h0 = K.top(LID.edge[0], LID.front(LID.edge[0])).p, c = Math.cos(LID.deg * S.RAD), s = Math.sin(LID.deg * S.RAD), raise = ([x, y, z]) => [x, LID.edge[1] + (y - h0[1]) * c - (z - h0[2]) * s, LID.edge[2] + (z - h0[2]) * c + (y - h0[1]) * s];
  const nu = far ? 3 : 11, nv = far ? 3 : 10, X = u => lerp(LID.x0, LID.x1, u), on = (u, v, d = 0) => { const x = X(u), h = K.top(x, lerp(LID.front(x), LID.rear(x), v)); return K.lift(h, d); };
  const spread = i => far ? i / (nu - 1) : 0.5 - 0.5 * Math.cos(Math.PI * i / (nu - 1)), flat = range(nv, j => range(nu, i => on(spread(i), j / (nv - 1), 0.001))), up = flat.map(r => r.map(raise)), low = range(nv, j => range(nu, i => raise(on(spread(i), j / (nv - 1), -0.008))));
  // Top of the lid: its uvs are those of the closed lid, so a pattern on the bonnet goes on over it.
  const lid = sides => { const top = paint('top'), at = p => top([p[0] * sides, p[1], p[2]]), o = new Shape(); for (let j = 1; j < nv; j++) for (let i = 1; i < nu; i++) { const q = [[j - 1, i - 1], [j - 1, i], [j, i], [j, i - 1]]; o.quad(...q.map(([a, b]) => up[a][b]), ...q.map(([a, b]) => at(flat[a][b]))); } return o.facing([0, 1, 0]); };
  const ring = g => [...g[0], ...g.slice(1, -1).map(r => r.at(-1)), ...g.at(-1).slice().reverse(), ...g.slice(1, -1).map(r => r[0]).reverse()], A = ring(up), B = ring(low), edge = new Shape(); for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length; edge.quad(A[i], A[j], B[j], B[i]); } edge.facing(p => S.sub(p, up[nv >> 1][nu >> 1]));
  const below = S.loft((far ? [0, 2] : [0, 3, 6, 9]).map(j => (far ? [0, 2] : [0, 2, 4, 6, 8, 10]).map(i => low[j][i])), { closed: false }).facing([0, -1, 0]); // the lower side, seen as a thin line over the lamp
  // Front edge of the opening in the bonnet, and the height of the lid's lower side over a place.
  const line = L.lidFront.slice().sort((a, b) => a[0] - b[0]), on2 = (l, x) => { let i = 1; while (i < l.length - 1 && l[i][0] < x) i++; return S.mix(l[i - 1], l[i], clamp((x - l[i - 1][0]) / (l[i][0] - l[i - 1][0] || 1), 0, 1)); }, rim = x => on2(line, x);
  const under = (x, z) => { const w = low.map(r => on2(r, x)); if (z <= w[0][2]) return w[0][1] - 0.0008; let i = 1; while (i < w.length - 1 && w[i][2] < z) i++; return lerp(w[i - 1][1], w[i][1], clamp((z - w[i - 1][2]) / (w[i][2] - w[i - 1][2]), 0, 1)) - 0.0008; };
  const n = far ? 1 : 7, k = far ? 0 : 5, Z = LENS.z, [x0, x1] = LENS.x, floor = x => Math.max(LENS.y[0], rim(x)[1] + 0.005), y0 = Math.max(floor(x0 + 0.03), floor(0.6), floor(x1 - 0.03)), y1 = LENS.y[1];
  const glass = (g, d) => ring4([[x0 - g, y1 + g, Z(x0) + d, 0.022 + g], [x1 + g, y1 - 0.014 + g, Z(x1) + d, 0.046 + g], [x1 + g, y0 - g, Z(x1) + d, 0.044 + g], [x0 - g, y0 - g, Z(x0) + d, 0.026 + g]], n, k);
  // The box, from the lens outwards and round the corner to the back: its sides show for 3 to 6 cm before the green sides of the lid begin.
  const tuck = r => r.map(([x, y, z], i) => [x, i <= 2 * n + k + 1 && y > 0.66 ? (i >= n - 1 && i <= n + k + 2 ? under(x, z) : Math.min(y, under(x, z))) : y, z]); // the top fits under the lid
  const front = ring4([[0.4725, 0.745, -1.829, 0.008], [0.7075, 0.704, -1.797, 0.020], [0.7095, y0 - 0.012, -1.791, 0.020], [0.473, y0 - 0.012, -1.829, 0.010]], n, k), side = ring4([[0.4655, 0.738, -1.806, 0.006], [0.7225, 0.704, -1.733, 0.006], [0.7285, 0.598, -1.740, 0.006], [0.4740, 0.590, -1.764, 0.006]], n, k), back = ring4([[0.476, 0.715, -1.745, 0.006], [0.7145, 0.665, -1.670, 0.006], [0.7185, 0.560, -1.690, 0.006], [0.482, 0.560, -1.700, 0.006]], n, k);
  const box = S.loft(far ? [tuck(back), tuck(side), tuck(front), glass(0, 0.004)] : [back, side, range(front.length, i => S.mix(side[i], front[i], 0.93).map((v, q) => q === 2 ? v - 0.002 : v)), front].map(tuck).concat([glass(0.0025, -0.0010), glass(0.0008, 0.0004), glass(0, 0.0050)]), { closed: true, caps: [false, false] });
  // The chin: a black shelf from the lamp to the front edge of the opening, with a lip that covers the edge.
  const m = far ? 3 : 13, chin = S.loft(range(m, i => { const x = lerp(0.4715, 0.7125, i / (m - 1)), r = rim(x), b = [x, Math.max(y0 - 0.006, r[1] + 0.003), Math.max(Z(x) + 0.012, r[2] + 0.010)]; return [b, [x, r[1] + 0.0042, r[2] + 0.004], [x, r[1] + 0.0036, r[2] - 0.0015], [x, r[1] - 0.004, r[2] - 0.0025], [x, r[1] - 0.030, r[2] + 0.006], [x, r[1] - 0.030, b[2]]]; }), { caps: true });
  // The lamp: one smooth, gently domed glass with the reflector on it.
  const middle = [lerp(x0, x1, 0.5), (y0 + y1) / 2], dome = (q, d) => glass(0, 0).map(p => { const x = lerp(middle[0], p[0], q), y = lerp(middle[1], p[1], q); return [x, y, Z(x) + d]; }), lamp = S.loft((far ? [[1, 0.003], [0.002, -0.004]] : [[1, 0.004], [0.93, -0.0016], [0.72, -0.0050], [0.38, -0.0075], [0.002, -0.0082]]).map(([q, d]) => dome(q, d)), { closed: true, caps: [false, false] }).facing([0, 0, -1]);
  // Sides of the lid in body colour, from the box back to where the lid dives into the bonnet. The outer one reads the side view, so the pattern runs over it.
  const cheek = (u, out, start) => { const x = X(u) - out * 0.0015, steps = far ? 3 : 10, rows = []; for (let i = 0; i <= steps; i++) { const t = raise(on(u, lerp(0.02, 0.97, i / steps), -0.0025)), g = K.top(X(u), t[2]).p[1] - 0.010, z = q => Math.max(t[2], start(q)); if (z(t[1]) > t[2] + 1e-9 && i < steps && raise(on(u, lerp(0.02, 0.97, (i + 1) / steps), 0))[2] < z(t[1])) continue; rows.push([[x, Math.max(t[1], g + 0.0005), t[2]], [x, g, z(g)]]); if (t[1] < g) break; } return S.loft(rows, { closed: false }).facing([out, 0, 0]); };
  const inner = cheek(0, -1, y => lerp(-1.762, -1.806, clamp((y - 0.60) / 0.14, 0, 1))), outerSide = cheek(1, 1, () => -1.734), face = p => place('headlamp', clamp((x1 - p[0]) / (x1 - x0), 0, 1), clamp((y1 - p[1]) / (y1 - y0), 0, 1)), view = v => p => paint(v)(p);
  return [S.part('LID_L', 'paint', lid(1)), S.part('LID_R', 'paint', lid(-1).map(S.mirror)), S.part('LID_SIDE_L', 'paint', outerSide, { uv: view('left') }), S.part('LID_SIDE_R', 'paint', outerSide.map(S.mirror), { uv: view('right') }), ...both([S.part('LID_EDGE', 'paint', [edge, inner, below], { crease: 30, uv: plainPaint }), S.part('LAMP_FRAME', 'plastic', [box, chin], { crease: 40, uv: spot('black') }), S.part('HEADLAMP', 'lamp_white', lamp, { crease: 60, uv: face, lamp: 'head' })])];
}

// ---- the band round the tail ---------------------------------------------------------------------------------------------------
// Edges of the black band by the angle round the tail: a slim strip in the middle, deep fields at the lamps, a round end on the fender.
// Points read off photo 03 and checked against photo 06: [angle round the tail in degrees, y].
const EDGE = { low: [[0, 0.708], [8, 0.706], [16.5, 0.702], [23, 0.697], [26, 0.689], [28, 0.665], [30, 0.632], [32.8, 0.606], [37, 0.599], [43, 0.597], [48.5, 0.598], [52.4, 0.602], [54.6, 0.609], [55.9, 0.622], [56.5, 0.644]], top: [[0, 0.7755], [16.5, 0.772], [26, 0.763], [36.5, 0.754], [43, 0.747], [48.4, 0.737], [52.0, 0.718], [54.4, 0.694], [55.9, 0.668], [56.5, 0.644]] }, END = 56.5; // the outer end is blunt, about 9 cm high (photos 00 and 03)
const EDGES = Object.fromEntries(Object.entries(EDGE).map(([k, v]) => [k, S.curve(v, 8)]));
const bandEdge = deg => ['low', 'top'].map(k => { const l = EDGES[k], a = clamp(Math.abs(deg), 0, END); let i = 1; while (i < l.length - 1 && l[i][0] < a) i++; return lerp(l[i - 1][1], l[i][1], clamp((a - l[i - 1][0]) / (l[i][0] - l[i - 1][0] || 1), 0, 1)); });
function tailBand(far) {
  const degs = far ? [END - 0.4, 54.6, 50, 42, 32, 27, 12] : [56.46, 56.3, 56.0, 55.5, 54.8, 53.8, 52.2, 50, 48, 45.5, 43, 40, 37, 34.5, 32.5, 31, 30, 29, 28, 27, 26, 24.5, 22.5, 19, 15, 10, 5], all = [...degs, 0, ...degs.slice().reverse().map(v => -v)], nr = far ? 2 : 8;
  const up = j => far ? j : 1 - (1 - j / (nr - 1)) ** 1.7; // closer together at the upper edge, where the tail bends
  const column = d => { const [lo, hi] = bandEdge(d); return range(nr, j => K.tail(d, lerp(lo, hi, up(j)))); }, band = K.laid(all.map(column), 0.0030);
  // Behind the smoked glass the lamp fields shine dark red.
  const from = 27.4, field = K.laid(range(far ? 3 : 14, i => { const d = lerp(from, END - 2.5, i / (far ? 2 : 13)), [lo, hi] = bandEdge(d); return range(nr, j => K.tail(d, lerp(lo + 0.005, hi - 0.005, up(j)))); }), 0.0042, { edge: false });
  const fieldUV = p => { const deg = Math.atan2(p[0], p[2] - 1.40) / S.RAD; return place('tailField', clamp((deg - from) / (END - 2.5 - from), 0, 1), clamp((0.755 - p[1]) / 0.160, 0, 1)); };
  // Two round lamps on each side, slightly proud of the glass and nearly touching.
  const lamps = [0.456, 0.556].map((x, i) => { const h = K.tail(K.angle(K.tail, x, 0.668), 0.668), put = K.stand(h, 0.0030), spin = S.chain(p => [p[2], p[1], p[0]], put), R = 0.0490, lens = S.lathe(far ? [[0.004, R], [0.009, 0]] : [[-0.003, R], [0.0025, R], [0.0055, R - 0.0035], [0.0085, 0.030], [0.0105, 0.015], [0.0110, 0]], far ? 10 : 36);
    lens.t = lens.t.map(t => [...t.slice(0, 3), ...t.slice(0, 3).map(p => place('tailOut', 0.5 + 0.5 * p[2] / R, 0.5 - 0.5 * p[1] / R))]); void i; return lens.map(spin); });
  const mid = K.laid(range(far ? 3 : 9, i => { const d = lerp(11.6, -11.6, i / (far ? 2 : 8)); return range(2, j => K.tail(d, 0.7405 + (j - 0.5) * 0.021)); }), 0.0050), midUV = p => place('centreBrake', clamp((0.148 - p[0]) / 0.296, 0, 1), clamp((0.751 - p[1]) / 0.021, 0, 1));
  return [S.part('TAIL_BAND', 'plastic', band, { crease: 40, uv: spot('smoke') }), ...both([S.part('TAIL_FIELD', 'lamp_red', field, { crease: 50, uv: fieldUV, lamp: 'tail' }), S.part('TAIL_LAMPS', 'lamp_red', lamps, { crease: 50, lamp: 'tail' })]), S.part('BRAKE_MIDDLE', 'lamp_red', mid, { crease: 30, uv: midUV, lamp: 'middle' })];
}

// ---- lamps low in the rear bumper: a long red drop with the white reversing lamp in its inner end, no rim ----------------------------
// Upper edge nearly straight, the lower one sweeps up to the slim outer end (photos 00, 03 and 06). t runs from the inner end outwards.
function rearLow(far) {
  const y = 0.404, a0 = K.angle(K.tail, 0.411, y), a1 = K.angle(K.tail, 0.647, y), cap = (t, a) => t >= a ? 1 : Math.sqrt(1 - (1 - t / a) ** 2);
  const drop = (n, across, lift, { from = 0, to = 1, first, last, hi, lo, bulge = 0 }) => K.laid(range(n, i => { const q = far ? i / (n - 1) : 0.5 - 0.5 * Math.cos(Math.PI * i / (n - 1)), e = Math.max(0.06, cap(q, first) * cap(1 - q, last)), t = lerp(from, to, q), top = hi(t), low = lo(t), m = (top + low) / 2, h = (top - low) / 2 * e; return range(across, j => K.tail(lerp(a0, a1, t), y + m + h * (2 * j / (across - 1) - 1))); }), lift, { bulge: (i, j) => bulge * (1 - (2 * j - 1) ** 2) });
  const red = drop(far ? 5 : 33, far ? 2 : 6, 0.0045, { first: 0.09, last: 0.05, hi: t => 0.030 - 0.007 * t, lo: t => -0.031 + 0.020 * smooth(0.25, 1.1, t), bulge: far ? 0 : 0.0030 }), white = drop(far ? 3 : 15, far ? 2 : 4, 0.0080, { from: 0.075, to: 0.415, first: 0.09, last: 0.17, hi: () => 0.0190, lo: t => -0.0205 + 0.009 * smooth(0.26, 0.415, t) });
  const uv = (name, x0, x1, h) => p => place(name, clamp((x1 - p[0]) / (x1 - x0), 0, 1), clamp((y + h - p[1]) / (2 * h), 0, 1)), bolt = K.tail(lerp(a0, a1, 0.925), y + 0.008);
  return both([S.part('REFLECTOR', 'lamp_red', red, { crease: 50, uv: uv('reflector', 0.405, 0.652, 0.035), lamp: 'tail' }), S.part('REVERSE_LAMP', 'lamp_white', white, { crease: 40, uv: uv('reverse', 0.420, 0.520, 0.022), lamp: 'reverse' }), ...(far ? [] : [S.part('REFLECTOR_BOLT', 'plastic', S.lathe([[0.0040, 0.0045], [0.0088, 0.0042], [0.0088, 0]], 12, { place: S.chain(([a, u, v]) => [u, v, a], K.stand(bolt, 0)) }), { crease: 40, uv: spot('dark') })])]);
}

// ---- repeaters on the front fenders -------------------------------------------------------------------------------------------------
function repeaters(far) { // smooth deep orange ovals, 80 x 38 mm
  const h = K.side(-0.766, 0.543), put = K.stand(h, 0), n = far ? 6 : 32, rows = far ? [[1, 0], [0.75, 0.007]] : [[1, -0.0020], [1, 0.0016], [0.975, 0.0042], [0.88, 0.0068], [0.66, 0.0092], [0.35, 0.0106]];
  const lens = S.loft(rows.map(([k, w]) => S.circle(1, n).map(([x, y]) => [x * 0.0400 * k, y * 0.0190 * k, w])), { caps: [false, true] }); lens.t = lens.t.map(t => [...t.slice(0, 3), ...t.slice(0, 3).map(p => place('sideLamp', 0.5 + p[0] / 0.082, 0.5 - p[1] / 0.040))]);
  return both([S.part('REPEATER', 'lamp_amber', lens.map(put), { crease: 50, lamp: 'side' })]);
}

// ---- number plates --------------------------------------------------------------------------------------------------------------------
// A white plate in a slim black frame with a strip under it, one picture of 332 x 180 mm (plateArt in textures/make-textures.js). The front of the
// box is the picture itself, nothing lies behind it. Looks towards `dir` (-1 ahead, 1 behind). The middle of its face lies at `z`.
function numberPlate(name, y, dir, lean, [wide, high], z, far) {
  const deep = dir < 0 ? 0.095 : 0.070, put = S.chain(S.scale(wide, high, 1), S.turn('x', dir * lean), dir < 0 ? p => [p[0], p[1], -p[2]] : p => p, S.move(0, y, z));
  const o = k => S.ccw(S.roundRect(0.332 - 2 * k, 0.180 - 2 * k, 0.008 - k, far ? 1 : 4)).map(p => [p[0], p[1]]), at = (k, w) => o(k).map(p => [...p, w]), body = S.loft(far ? [at(0, -0.010), at(0, 0)] : [at(0, -0.010), at(0, -0.0015), at(0.0015, 0)], { caps: [true, false] }), face = new Shape();
  const uv = p => place(dir < 0 ? 'plateFront' : 'plateRear', 0.5 - (dir < 0 ? -p[0] : p[0]) / 0.332, 0.5 - p[1] / 0.180), front = at(far ? 0 : 0.0015, 0); for (const t of S.triangles(front)) face.tri(...t.map(i => front[i]), ...t.map(i => uv(front[i]))); face.facing([0, 0, 1]);
  const holder = S.box(0.130, 0.070, deep, { place: S.chain(S.move(0, 0.010, -0.008 - deep / 2), put) }); // reaches back into the bumper, so the plate does not float
  const list = [S.part(name, 'plastic', face.map(put), {}), S.part(name + '_FRAME', 'plastic', far ? body.map(put) : [body.map(put), holder], { crease: 40, uv: spot('black') })]; if (far || dir < 0) return list;
  // Two flat lamps lie on the upper edge of the frame; a warm strip shows on their front and their lower side.
  const both2 = f => [-0.080, 0.080].map(f), cases = both2(x => S.box(0.062, 0.0075, 0.018, { bevel: 0.002, place: S.chain(S.move(x, 0.0850, 0.0088), put) })), glow = both2(x => S.box(0.054, 0.0050, 0.016, { place: S.chain(S.move(x, 0.0833, 0.0106), put) }));
  return [...list, S.part(name + '_LIGHT_CASES', 'plastic', cases, { crease: 40, uv: spot('black') }), S.part(name + '_LIGHTS', 'lamp_white', glow, { uv: p => place('fogLens', clamp(0.5 + p[0] * 2, 0, 1), 0.5), lamp: 'side' })];
}

// ---- the outer ducts of the front bumper ------------------------------------------------------------------------------------------------
// Fine black slats in the upper part of each side intake, clear of its edge all round (photo 05). The photos show no turn lamp here, so there is
// none. L.sideIntake is the line round the black grille. When the body has a deep scoop (L.scoop) the grille lies at its end and the slats stand
// just in front of it; with the older flat nose they go 26 mm in.
function ducts() {
  const O = L.sideIntake, slats = new Shape(), ys = O.map(p => p[1]), [y0, y1] = [Math.min(...ys), Math.max(...ys)], deep = L.scoop ? -0.010 : 0.026, squeeze = L.scoop ? 1 : 0.94, clear = L.scoop ? 0.007 : 0.004, mid = (y0 + y1) / 2;
  const span = y => { const xs = O.flatMap((p, i) => { const q = O[(i + 1) % O.length]; return (p[1] > y) !== (q[1] > y) ? [lerp(p[0], q[0], (y - p[1]) / (q[1] - p[1]))] : []; }); return [Math.min(...xs), Math.max(...xs)]; };
  const inner = []; for (let y = lerp(y0, y1, 0.40); y < y1 - 0.012; y += 0.0115) { const [a, b] = span(mid + (y - mid) / squeeze), c = (a + b) / 2, h = (b - a) / 2 * squeeze - clear; if (h < 0.02) continue; const z = x => K.front(x, y).p[2] + deep; inner.push([c - h, y, z(c - h)]);
    slats.add(S.loft(range(7, i => { const x = c + h * (i / 3 - 1), w = z(x); return [[x, y - 0.0016, w], [x, y - 0.0002, w + 0.0004], [x, y + 0.0014, w + 0.009], [x, y, w + 0.009]]; }), { caps: [true, true] })); }
  slats.add(S.loft([inner[0], inner.at(-1)].map(([x, y, z], i) => { y += i ? 0.003 : -0.003; return [[x + 0.004, y, z - 0.001], [x + 0.010, y, z - 0.001], [x + 0.010, y, z + 0.009], [x + 0.004, y, z + 0.009]]; }), { caps: [true, true] })); // the post that carries them
  return both([S.part('DUCT_SLATS', 'plastic', slats, { crease: 40, uv: spot('black') })]);
}

function build({ stance, detail = 'near' } = {}) {
  const far = detail === 'far';
  return [...popUp(far), ...tailBand(far), ...rearLow(far), ...repeaters(far), ...(far ? [] : ducts()), ...numberPlate('PLATE_FRONT', 0.257, -1, -12, [1.015, 0.96], -2.055, far), ...numberPlate('PLATE_REAR', 0.338, 1, 6, [0.985, 0.985], 2.221, far)];
}
module.exports = { build, LID, EDGE, bandEdge };
