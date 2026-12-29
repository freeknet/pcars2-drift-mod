// The loose outer pieces of the RX-7: rear wing, mirrors, wipers, door handles, exhaust, badges, aerial. Part format: kit/CONTRACT.md.
// Everything stands on the skin of shape/surface.js, so it follows when that shape changes. Lamps and number plates are in lights.js.
//   EXHAUSTS     where flames and smoke come out, for tools/build-cars.js
'use strict';
const S = require('../textures/shapes.js'), K = require('../textures/skin.js'), { spot, picture, place, paint, plainPaint } = require('../textures/sheet.js');
const { Shape, lerp, range, smooth, clamp } = S;
const pair = (name, material, shape, o) => [S.part(name + '_L', material, shape, o), S.part(name + '_R', material, shape.map(S.mirror), o)];

// ---- the wing: one closed loop. A lip on the edge of the hatch flows round into broad end pieces, a thin blade joins their tops ------------------
// Each row is a slice through the loop, from the middle of the lip round to the middle of the blade:
// front point [x, y, z], rear point [x, y, z], outward direction [x, y], thickness. y null: on the skin.
const LOOP = [
  [[0, null, 1.880], [0, 0.812, 2.112], [0, -1], 0.044],
  [[0.28, null, 1.845], [0.28, 0.806, 2.100], [0, -1], 0.044],
  [[0.44, null, 1.770], [0.44, 0.793, 2.078], [0, -1], 0.044],
  [[0.50, null, 1.715], [0.505, 0.7845, 2.063], [0.03, -1], 0.044],
  [[0.556, null, 1.655], [0.564, 0.784, 2.050], [0.12, -1], 0.044], // the wide round corner on the lid
  [[0.598, null, 1.612], [0.601, 0.7890, 2.040], [0.42, -0.91], 0.043],
  [[0.628, null, 1.578], [0.6250, 0.8045, 2.033], [0.72, -0.70], 0.041],
  [[0.646, 0.814, 1.574], [0.6385, 0.8260, 2.030], [0.93, -0.37], 0.040],
  [[0.650, 0.838, 1.614], [0.6430, 0.8500, 2.030], [1, 0], 0.039],
  [[0.642, 0.862, 1.678], [0.6370, 0.8720, 2.034], [1, 0.22], 0.037],
  [[0.623, 0.902, 1.752], [0.6160, 0.9050, 2.046], [1, 0.36], 0.034],
  [[0.605, 0.938, 1.825], [0.6005, 0.9360, 2.062], [1, 0.36], 0.032],
  [[0.5965, 0.955, 1.870], [0.5935, 0.9540, 2.076], [1, 0.30], 0.031],
  [[0.5900, 0.9715, 1.903], [0.5875, 0.9695, 2.085], [0.90, 0.45], 0.030], // the top of the end piece stands a little above the blade
  [[0.5765, 0.9790, 1.916], [0.5755, 0.9770, 2.089], [0.25, 0.97], 0.030],
  [[0.5580, 0.9740, 1.920], [0.5580, 0.9705, 2.089], [-0.25, 0.97], 0.030],
  [[0.5350, 0.969, 1.921], [0.5350, 0.9635, 2.088], [-0.03, 1], 0.030],
  [[0.36, 0.968, 1.922], [0.36, 0.962, 2.088], [0.01, 1], 0.031],
  [[0, 0.969, 1.924], [0, 0.963, 2.088], [0, 1], 0.031],
];
function wing(far) {
  const nc = far ? 2 : 13, keys = far ? [0, 3, 6, 8, 11, 14, 18] : null;
  const rows = LOOP.map(([f, r, n, t]) => { const l = Math.hypot(...n); return [f[0], f[1] === null ? K.top(f[0], f[2]).p[1] : f[1], f[2], ...r, n[0] / l, n[1] / l, t]; }), at = i => rows[clamp(i, 0, rows.length - 1)];
  const more = keys ? keys.map(i => rows[i]) : rows.flatMap((r, i) => { const m = [2, 2, 1, 2, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 1, 1, 2][i] || 0; return i === rows.length - 1 ? [r] : range(m, k => { const t = k / m; return r.map((v, c) => { const a = at(i - 1)[c], b = at(i + 1)[c], d = at(i + 2)[c], p = i ? (b - a) / 2 : c === 0 || c === 3 || c === 6 ? b - v : 0, q = (d - v) / 2; return (2 * t ** 3 - 3 * t * t + 1) * v + (t ** 3 - 2 * t * t + t) * p + (-2 * t ** 3 + 3 * t * t) * b + (t ** 3 - t * t) * q; }); }); });
  // One slice: the outer face from front to rear, then the inner face back again.
  const slice = r => { const f = r.slice(0, 3), b = r.slice(3, 6), l = Math.hypot(r[6], r[7]), n = [r[6] / l, r[7] / l, 0], lip = Math.max(0, -n[1]) ** 2, side = [];
    // The rear edge is a half round, the front edge a slim one: `chord` runs along the slice, `thick` is its thickness there.
    const c0 = 1 - r[8] * 0.55 / S.len(S.sub(b, f)), chord = i => far ? i : i < 8 ? c0 * [0, 0.02, 0.07, 0.17, 0.33, 0.55, 0.79, 1][i] : c0 + (1 - c0) * Math.sin((i - 7) / 5 * Math.PI / 2), thick = c => far ? r[8] * 0.6 : r[8] * lerp(0.08, 1, Math.sqrt(Math.sin(Math.PI * Math.min(0.5, c * 0.62)))) * (c > c0 ? Math.max(0.04, Math.sqrt(Math.max(0, 1 - ((c - c0) / (1 - c0)) ** 2))) : 1);
    for (let i = 0; i < nc; i++) { const c = chord(i), base = S.mix(f, b, c), sag = lip * 0.030 * Math.sin(Math.PI * c) * (1 - c * 0.45); side.push([base, sag, thick(c)]); }
    const outer = side.map(([p, s, t]) => { const q = S.add(p, S.mul(n, t / 2 + s)); const down = smooth(0.30, 0.92, -n[1]), h = down && K.top(Math.abs(q[0]), q[2]); if (h) { const gap = q[1] - h.p[1] + 0.003; q[1] -= down * (gap > 0 ? 0.05 * (1 - Math.exp(-gap / 0.05)) : gap); } return q; }), inner = side.map(([p, s, t]) => S.add(p, S.mul(n, -t / 2 + s))); return [...outer, ...inner.reverse()]; };
  const half = more.map(slice), all = [...half, ...half.slice(1, -1).reverse().map(r => r.map(([x, y, z]) => [-x, y, z]))], s = S.loft(all, { closed: true, wrap: true }), v = s.t.reduce((a, t) => a + S.dot(t[0], S.cross(t[1], t[2])), 0); if (v < 0) s.flip();
  const up = p => [p[0], p[1] + 0.067, p[2]], l = paint('left'), r = paint('right'); return S.part('WING', 'paint', s, { crease: 38, uv: (p, n) => n[0] > 0.72 && p[0] > 0 ? l(up(p), n) : n[0] < -0.72 && p[0] < 0 ? r(up(p), n) : plainPaint(p, n) });
}

// ---- mirrors ----------------------------------------------------------------------------------------------------------------------------------
const MIRROR = [0.902, 0.851, -0.150]; // middle of the housing; its sticker is at [0.920, 0.863, -0.221]
function mirrors(far) {
  const rows = far ? 5 : 11, seg = far ? 8 : 28, yaw = -20 * S.RAD, [X, Y, Z] = MIRROR, turn = ([x, y, z]) => [X + x * Math.cos(yaw) + z * Math.sin(yaw), Y + y, Z - x * Math.sin(yaw) + z * Math.cos(yaw)];
  // Seen from behind an oval with a flat side towards the car, 0.20 wide and 0.13 high; it bulges forwards like a drop.
  // Its points lie close together where it bends most, so the corners look round.
  const bend = a => { const c = Math.cos(a), s = Math.sin(a), e = 2 / 2.7; return [Math.sign(c) * Math.abs(c) ** e * 0.098, Math.sign(s) * Math.abs(s) ** e * 0.064]; }, angles = (() => {
    const n = 1440, p = range(n + 1, i => bend((i + 0.5) / n * S.TAU)), way = i => { const a = p[(i + n - 1) % n], b = p[i % n], c = p[(i + 1) % n], u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]]; return Math.sqrt(Math.hypot(...v) * (Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])) + 1e-4)); }, sum = [0]; for (let i = 0; i < n; i++) sum.push(sum[i] + way(i));
    return range(seg, k => { const want = sum[n] * k / seg; let i = 1; while (sum[i] < want) i++; return (i - 0.5 - (sum[i] - want) / (sum[i] - sum[i - 1])) / n * S.TAU; });
  })();
  const oval = (k, z) => angles.map(a => { const c = Math.cos(a), s = Math.sin(a), e = 2 / 2.7; return turn([Math.sign(c) * Math.abs(c) ** e * 0.098 * k + (1 - k) * -0.020, Math.sign(s) * Math.abs(s) ** e * (0.064 - 0.007 * c) * k + (1 - k) * -0.006, z]); });
  const shell = S.loft(range(rows, i => { const t = i / (rows - 1) * 0.985, k = Math.sqrt(1 - t * t); return oval(k, 0.045 - 0.125 * t); }), { caps: [false, true] }), outwards = (s, o = MIRROR) => s.t.reduce((a, t) => a + S.dot(S.sub(t[0], o), S.cross(S.sub(t[1], o), S.sub(t[2], o))), 0) < 0 ? s.flip() : s; outwards(shell);
  const open = { closed: true, caps: [false, false] };
  // From behind: a broad rim in body colour, a black inner ring, and the glass 14 mm down in it, as in photos 00 and 03.
  const edge = S.loft(far ? [oval(1, 0.045), oval(0.80, 0.048)] : [oval(1, 0.045), oval(0.985, 0.0485), oval(0.94, 0.0510), oval(0.86, 0.0515), oval(0.815, 0.0500), oval(0.80, 0.0475)], open).facing([0, 0, 1]), lip = S.loft(far ? [oval(0.80, 0.048), oval(0.715, 0.036)] : [oval(0.80, 0.0475), oval(0.785, 0.0380), oval(0.775, 0.0360), oval(0.715, 0.0355)], open).facing([0, 0, 1]), glass = S.loft(far ? [oval(0.715, 0.0355), oval(0.02, 0.0370)] : [oval(0.715, 0.0355), oval(0.60, 0.0361), oval(0.36, 0.0367), oval(0.02, 0.0370)], { closed: true, caps: [false, true] }).facing([0, 0, 1]);
  // The picture of the road behind the car lies flat on the glass, s = 0 at its outer end (textures/make-textures.js).
  const view = picture('mirror', p => { const x = Math.abs(p[0]) - X, z = p[2] - Z; return [0.5 - (x * Math.cos(yaw) - z * Math.sin(yaw)) / 0.142, 0.5 - (p[1] - Y) / 0.100]; });
  // The foot: a thick arm that rises from the door and flows into the front of the housing, so that both make one drop (measured on photos 00,
  // 01, 02, 04 and 06). [middle of the cut, half its height, half its width].
  const path = [[0.776, 0.716, -0.322, 0.024, 0.017], [0.800, 0.745, -0.293, 0.024, 0.019], [0.820, 0.783, -0.262, 0.027, 0.023], [0.841, 0.822, -0.234, 0.036, 0.027], [0.860, 0.851, -0.204, 0.045, 0.029], [0.886, 0.866, -0.160, 0.040, 0.026]], keys = far ? [0, 2, 5] : range(11, i => i / 2), cutAt = t => { const i = Math.min(4, Math.floor(t)); return path[i].map((v, k) => lerp(v, path[i + 1][k], t - i)); };
  const arm = outwards(S.loft(keys.map(t => { const c = cutAt(t), d = S.sub(cutAt(Math.min(5, t + 0.5)), cutAt(Math.max(0, t - 0.5))), w = S.cross(d, [0, 1, -1]), l = Math.hypot(...w), side = w.map(v => v / l), u = S.cross(side, d), m = Math.hypot(...u); return S.circle(1, far ? 5 : 16).map(([a, b]) => c.slice(0, 3).map((v, k) => v + u[k] / m * a * c[3] + side[k] * b * c[4])); }), { closed: true, caps: true }), [0.832, 0.792, -0.243]);
  const out = [], front = side => { const v = paint(side > 0 ? 'left' : 'right'); return p => v([p[0], 1.045 + 1.22 * (p[1] - 0.876), -1.52 + 0.85 * (Math.abs(p[0]) - 0.926 + p[2] + 0.217)]); }; // the picture lies flat on the side that looks forwards and outwards; it is drawn in the empty part of the side views
  for (const side of [1, -1]) { const w = side > 0 ? '_L' : '_R', f = s => side > 0 ? s : s.map(S.mirror); out.push(S.part('MIRROR' + w, 'paint', f(shell), { crease: 50, uv: front(side) }), S.part('MIRROR_FOOT' + w, 'paint', [f(arm), f(edge)], { crease: 45, uv: plainPaint }), S.part('MIRROR_GLASS' + w, 'chrome', f(glass), { crease: 30, uv: view })); out.push(S.part('MIRROR_RIM' + w, 'plastic', f(lip), { crease: 40, uv: spot('dark') })); }
  return out;
}

// ---- wipers: parked on the foot of the windscreen, both pointing to the car's left end as on a right-hand-drive car ---------------------------------
// Each has a flat arm that narrows towards the blade, a hinge over its nut, and a blade: rubber lip, thin bow above it, two claws and a clip.
function wipers(far) {
  const raw = x => { for (let z = -0.74; z < -0.35; z += 0.002) { const a = K.top(x, z), b = K.top(x, z + 0.012); if (b.p[1] - a.p[1] > 0.0036) return z; } return -0.66; }, table = range(33, i => raw(lerp(-0.72, 0.72, i / 32))), even = table.map((_, i) => { let s = 0, w = 0; for (let k = -4; k <= 4; k++) { const j = i + k; if (j < 0 || j > 32) continue; const q = 5 - Math.abs(k); s += table[j] * q; w += q; } return s / w; });
  const foot = x => { const t = clamp((x + 0.72) / 1.44, 0, 1) * 32, i = Math.min(31, Math.floor(t)); return lerp(even[i], even[i + 1], t - i); }, on = (x, up, d) => K.lift(K.top(x, foot(x) + up), d), rubber = [], arms = [];
  for (const [from, to, pivot] of [[0.20, 0.67, 0.225], [-0.54, 0.13, -0.50]]) {
    const n = far ? 3 : 25, line = (d, a = 0, b = 1, m = n) => range(m, k => { const t = lerp(a, b, k / (m - 1)), x = lerp(from, to, t); return on(x, 0.030 + 0.022 * t, typeof d === 'function' ? d(t) : d); });
    rubber.push(S.tube(line(0.0045), 0.0040, { seg: far ? 3 : 6, flat: [0.55, 1], up: [0, 1, 0], caps: true })); if (far) continue;
    arms.push(S.tube(line(t => 0.0125 + 0.0035 * Math.sin(Math.PI * t), 0.03, 0.97), t => 0.0034 * (0.55 + 0.45 * Math.sin(Math.PI * t)), { seg: 8, caps: true })); // the bow
    for (const c of [0.22, 0.78]) arms.push(S.tube(line(t => 0.0085 + 0.0016 * Math.cos((t - c) / 0.13 * Math.PI), c - 0.13, c + 0.13, 9), 0.0030, { seg: 6, caps: true }));
    const mid = on(lerp(from, to, 0.52), 0.041, 0.0205), p = on(pivot, -0.030, 0.012), q = on(lerp(pivot, lerp(from, to, 0.52), 0.22), -0.010, 0.026), r = on(lerp(pivot, lerp(from, to, 0.52), 0.62), 0.018, 0.027), way = S.curve([p, q, r, mid], 6);
    arms.push(S.tube(way, t => lerp(0.0088, 0.0046, t), { seg: 8, flat: [1, 0.42], up: K.top(pivot, foot(pivot)).n, caps: true })); // the arm
    const spin = o => S.chain(([x, y, z]) => [z, x, y], S.move(...o)); arms.push(S.lathe([[-0.020, 0], [-0.020, 0.0170], [-0.004, 0.0165], [0.004, 0.0135], [0.009, 0.0125], [0.0115, 0.0100], [0.0115, 0]], 20, { place: spin(p) }), S.box(0.020, 0.010, 0.013, { bevel: 0.002, place: S.move(mid[0], mid[1] - 0.003, mid[2]) }));
    arms.push(S.loft([[0.0115, 0.0060], [0.0165, 0.0060], [0.0180, 0.0045]].map(([a, k]) => S.circle(k, 6).map(([y, z]) => spin(p)([a, y, z]))), { caps: [false, true] }));
  }
  return [S.part('WIPERS', 'plastic', [...rubber, ...arms], { crease: 45, uv: spot('black') })];
}

// ---- door handles: on this car they hide in the black corner behind the side window -------------------------------------------------------------
// A finger bowl with a raised rim, a curved flap over its upper part, and the lock above it (photos of a standard car).
function handles(far) {
  if (far) return []; const c = [0.734, 0.858], tilt = 12 * S.RAD, n = 40, seat = (u, v, w) => K.lift(K.hitSide(c[0] + u * Math.cos(tilt) - v * Math.sin(tilt), c[1] + u * Math.sin(tilt) + v * Math.cos(tilt)), w), out = K.hitSide(...c).n;
  const round = range(n, i => { const a = i / n * S.TAU, x = Math.cos(a), y = Math.sin(a), e = 2 / 2.5; return [Math.sign(x) * Math.abs(x) ** e * 0.0400, Math.sign(y) * Math.abs(y) ** e * 0.0265]; }), ring = (k, w) => round.map(([u, v]) => seat(u * k, v * k, w)), open = { closed: true, caps: [false, false] };
  const rim = S.loft([ring(1.06, -0.0015), ring(1.05, 0.0030), ring(1.01, 0.0046), ring(0.95, 0.0046), ring(0.91, 0.0032), ring(0.90, 0.0006)], open).facing(out), bowl = S.loft([ring(0.90, 0.0006), ring(0.45, 0.0005), ring(0, 0.0005)], open).facing(out);
  const half = [...range(25, i => { const a = lerp(-0.12, Math.PI + 0.12, i / 24), x = Math.cos(a), y = Math.sin(a), e = 2 / 2.5; return [Math.sign(x) * Math.abs(x) ** e * 0.0350, Math.max(-0.0030, Math.sign(y) * Math.abs(y) ** e * 0.0232)]; }), ...range(7, i => [lerp(-0.030, 0.030, i / 6), -0.0035 - 0.0020 * Math.sin(Math.PI * i / 6)])], flap = (k, w) => half.map(([u, v]) => seat(u * k, 0.008 + (v - 0.008) * k, w - 0.0016 * (v < 0 ? 0 : v / 0.0232)));
  const lever = S.loft([flap(1, 0.0010), flap(1, 0.0064), flap(0.95, 0.0082), flap(0.70, 0.0092), flap(0.35, 0.0095), flap(0, 0.0096)], open).facing(out);
  const h = K.hitSide(0.742, 0.912), put = S.chain(([a, y, z]) => [y, z, a], K.stand(h, 0)), lock = S.lathe([[-0.001, 0.0112], [0.0026, 0.0108], [0.0034, 0.0094], [0.0026, 0.0082]], 24, { place: put }), core = S.lathe([[0.0026, 0.0082], [0.0021, 0.0078], [0.0021, 0]], 24, { place: put }), slit = S.box(0.0016, 0.0090, 0.0010, { place: S.chain(S.move(0, 0, 0.0024), K.stand(h, 0)) });
  return [...pair('HANDLE', 'plastic', new Shape().add(lever, rim), { crease: 45, uv: spot('glossBlack') }), ...pair('HANDLE_CUP', 'plastic', new Shape().add(bowl, slit), { crease: 40, uv: spot('dark') }), ...pair('LOCK_RING', 'metal', lock, { crease: 40, uv: spot('steel') }), ...pair('LOCK_CORE', 'metal', core, { crease: 40, uv: spot('iron') })];
}

// ---- exhaust: one big round tip low on the car's right -------------------------------------------------------------------------------------------
// Place of the opening: measured on photos 00, 01b and 03 together, they agree to about a pixel. It ends 3 cm behind the edge of the apron.
const TIP = [-0.511, 0.215, 2.135], EXHAUSTS = [[TIP[0], TIP[1], TIP[2] + 0.015]];
function exhaust(far) { // photos: a dark hole from behind, from the side a short dull bronze tip on a black pipe
  const lift = S.chain(S.turn('x', -5), S.move(...TIP)), seg = far ? 10 : 36, along = ([a, y, z]) => lift([y * 0.93, z * 0.93, a]); // the lathe's axis points straight back; 107 mm across (photos: 98 to 110)
  const skin = S.lathe(far ? [[-0.070, 0.036], [0, 0.0575]] : [[-0.074, 0.036], [-0.070, 0.047], [-0.060, 0.0520], [-0.018, 0.0550], [-0.006, 0.0575], [0.0015, 0.0575], [0.0032, 0.0558], [0.0010, 0.0535], [-0.010, 0.0525]], seg), inside = S.lathe(far ? [[0, 0.056], [-0.05, 0]] : [[-0.010, 0.0525], [-0.16, 0.0510], [-0.165, 0]], seg);
  const heat = p => { const a = Math.atan2(p[1] - TIP[1], p[0] - TIP[0]); return place('heat', 0.5 + 0.5 * Math.sin(a), clamp((TIP[2] + 0.005 - p[2]) / 0.09, 0, 1)); }, pipe = S.tube([[TIP[0], TIP[1] - 0.020, 1.790], [TIP[0] + 0.02, TIP[1] - 0.010, 1.66], [TIP[0] + 0.18, TIP[1], 1.50], [-0.10, 0.205, 1.30], [-0.06, 0.190, 0.90]], 0.028, { seg: far ? 5 : 10, caps: true });
  const can = S.lathe(far ? [[1.42, 0.02], [1.44, 0.058], [1.74, 0.058], [1.76, 0.03]] : [[1.42, 0], [1.42, 0.045], [1.44, 0.058], [1.72, 0.058], [1.74, 0.045], [1.76, 0.030]], far ? 6 : 20, { place: ([a, y, z]) => [TIP[0] + 0.012 + y * 1.4, 0.234 + z * 0.9, a + 0.02] });
  const neck = S.lathe([[-0.34, 0.036], [-0.066, 0.036]], far ? 6 : 16).map(along);
  const sleeve = S.lathe([[-0.050, 0.0512], [-0.034, 0.0440], [-0.030, 0.0425], [-0.034, 0.0408], [-0.120, 0.0400]], 30);
  return [...(far ? [] : [S.part('EXHAUST_SLEEVE', 'metal', sleeve.map(along).facing(p => [0, 0, 1]), { crease: 40, uv: spot('iron') })]), S.part('EXHAUST_TIP', 'metal', skin.map(along), { crease: 40, uv: heat }), S.part('EXHAUST_INSIDE', 'metal', inside.map(along), { crease: 40, uv: spot('dark') }), S.part('EXHAUST_PIPE', 'metal', far ? [can, neck] : [pipe, can, neck], { crease: 40, uv: spot('iron') })];
}

// ---- diffuser: a black panel that rises to the rear between the two halves of the lower lip, with five upright fins ---------------------------------
function diffuser(far) {
  if (far) return []; const y = z => 0.150 + 0.118 * smooth(1.55, 2.13, z), zs = range(9, i => lerp(1.62, 2.105, i / 8)), xs = [-0.205, -0.10, 0, 0.10, 0.205], panel = S.loft(zs.map(z => xs.map(x => [x, y(z) + 0.012, z])), { closed: false }).facing([0, -1, 0.2]), rear = S.loft([0, 0.034].map(d => xs.map(x => [x, y(2.105) + 0.012 + d, 2.105 - d * 0.3])), { closed: false }).facing([0, 0, 1]);
  const fin = x => S.loft(zs.map((z, i) => { const low = y(z) - 0.030 * smooth(0, 0.35, i / 8) + 0.010 * smooth(0.8, 1, i / 8), top = y(z) + 0.013; return [[x - 0.0022, top, z], [x - 0.0022, low + 0.002, z], [x, low, z], [x + 0.0022, low + 0.002, z], [x + 0.0022, top, z]]; }), { closed: true, caps: true });
  return [S.part('DIFFUSER', 'plastic', [panel, rear], { crease: 40, uv: spot('underbody') }), S.part('DIFFUSER_FINS', 'plastic', [-0.16, -0.08, 0, 0.08, 0.16].map(fin), { crease: 40, uv: spot('black') })];
}

// ---- wire mesh in front of the cooler: flat wires crossing each other in the mouth and in the lower part of the side intakes -------------------------
function meshes(far) {
  if (far) return []; const { L } = require('../shape/lines.js'), out = [];
  for (const [name, line, pitch, wide, top] of [['MOUTH_MESH', L.intake, 0.0200, 0.0030, 9], ['INTAKE_MESH', L.sideIntake, 0.0165, 0.0026, null]]) {
    const o = line.slice(); if (S.len(S.sub(o[0], o.at(-1))) < 1e-6) o.pop(); const deep = (x, y) => { let s = 0, w = 0; for (const p of o) { const d = ((p[0] - x) ** 2 + (p[1] - y) ** 2 + 1e-7) ** 1.5; s += p[2] / d; w += 1 / d; } return s / w; }, ys = o.map(p => p[1]), lim = top || lerp(Math.min(...ys), Math.max(...ys), 0.40), s = new Shape();
    for (const dir of [1, -1]) for (let c = -1.2; c < 1.6; c += pitch * Math.SQRT2) { // the wire y = c + dir * x, cut where it crosses the outline
      const hit = o.flatMap((p, i) => { const q = o[(i + 1) % o.length], a = p[1] - dir * p[0] - c, b = q[1] - dir * q[0] - c; return (a > 0) !== (b > 0) ? [lerp(p[0], q[0], a / (a - b))] : []; }).sort((a, b) => a - b);
      for (let k = 0; k + 1 < hit.length; k += 2) { let [a, b] = [hit[k], hit[k + 1]]; if (top === null) { const e = (lim - c) / dir; if (dir > 0) b = Math.min(b, e); else a = Math.max(a, e); } if (b - a < 0.003) continue; const m = Math.max(1, Math.ceil((b - a) / 0.05)), h = wide / 2 * Math.SQRT1_2, rows = range(m + 1, i => { const x = lerp(a, b, i / m), y = c + dir * x, z = deep(x, y) - 0.0100 - (dir > 0 ? 0.0012 : 0); return [[x - h, y + dir * h, z], [x, y, z - 0.0011], [x + h, y - dir * h, z]]; }); s.add(S.loft(rows, { closed: false }).facing([0, 0, -1])); }
    }
    out.push(...pair(name, 'metal', s, { crease: 50, uv: spot('black') }));
  }
  return out;
}

// ---- small things ---------------------------------------------------------------------------------------------------------------------------------
// The efini shield: a silver outline with round corners on a slim black edge, two waves across it make the rotor. Body colour shows between them,
// as in photos 00 and 03. R is half its width. Every point is laid on the skin itself, because the nose is round.
function shield(h, R) {
  const stand = K.stand(h, 0), on = p => { let q = stand([p[0], p[1], 0]); for (let i = 0; i < 4; i++) q = S.add(q, S.mul(K.normal(...q), -K.field(...q))); return S.add(q, S.mul(K.normal(...q), p[2])); }, flat = { closed: true, caps: [false, false] };
  const fine = l => l.flatMap((p, i) => { const q = l[(i + 1) % l.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.006)); return range(n, k => [lerp(p[0], q[0], k / n), lerp(p[1], q[1], k / n)]); });
  const line = fine(S.ccw(S.rounded([[-R, R * 0.64, R * 0.42], [-R * 0.58, -R * 0.36, R * 0.9], [0, -R * 0.86, R * 0.55], [R * 0.58, -R * 0.36, R * 0.9], [R, R * 0.64, R * 0.42]], 5))), ring = (d, w) => S.inset(line, d).map(p => [...p, w]);
  const band = S.loft([ring(0, -0.002), ring(0, 0.0014), ring(0.0010, 0.0024), ring(0.0036, 0.0024), ring(0.0046, 0.0014), ring(0.0046, -0.002)], flat).facing([0, 0, 1]), dark = S.loft([ring(-0.0014, -0.002), ring(-0.0014, 0.0007), ring(0.0060, 0.0007), ring(0.0060, -0.002)], flat).facing([0, 0, 1]);
  const wave = (pts, half) => { const c = S.curve(pts.map(p => p.map(v => v * R)), 6), rows = c.map((p, i) => { const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; return [[-1, -0.002], [-1, 0.0012], [-0.5, 0.0022], [0.5, 0.0022], [1, 0.0012], [1, -0.002]].map(([k, w]) => [p[0] + n[0] * half * k, p[1] + n[1] * half * k, w]); }); return S.loft(rows, { closed: false }).facing([0, 0, 1]); };
  const mark = [wave([[0.80, 0.42], [0.42, 0.34], [0.08, 0.08], [-0.28, -0.02], [-0.68, 0.12]], 0.0029), wave([[0.40, -0.34], [0.14, -0.22], [-0.06, 0.02], [-0.18, 0.28], [-0.36, 0.52]], 0.0026)];
  return [S.part('', 'chrome', placeAll(new Shape().add(band, ...mark), on), { crease: 45, uv: spot('chrome') }), S.part('_EDGE', 'plastic', placeAll(dark, on), { crease: 40, uv: spot('glossBlack') })];
}
const placeAll = (shape, f) => { const s = new Shape(); s.t = shape.t.map(([a, b, c]) => [f(a), f(b), f(c)]); return s; }; // like map(), for a bent place
function badges(far) {
  if (far) return []; const named = (name, list) => list.map(p => ({ ...p, name: name + p.name })), dot = (h, r) => S.lathe([[0.0008, r], [0.0030, r * 0.92], [0.0016, r * 0.6], [0.0016, 0]], 14, { place: S.chain(([a, y, z]) => [y, z, a], K.stand(h, 0)) });
  return [...named('SHIELD_FRONT', shield(K.hitFront(0, 0.527), 0.038)), ...named('SHIELD_REAR', shield(K.rear(0, 0.657), 0.038)), S.part('LOCK', 'metal', [dot(K.rear(0, 0.589), 0.0085)], { crease: 40, uv: spot('iron') }), S.part('TOW_HOLE', 'plastic', [dot(K.hitFront(0.004, 0.487), 0.0080)], { crease: 40, uv: spot('dark') })];
}
// The aerial: a small black foot with a very short stub on the rear fender of the right side.
function aerial(far) { const h = K.top(0.698, 1.785), base = [-h.p[0], h.p[1], h.p[2]]; return far ? [] : [S.part('AERIAL', 'rubber', S.lathe([[-0.004, 0.0165], [0.004, 0.0155], [0.010, 0.0085], [0.014, 0.0060], [0.022, 0.0050], [0.025, 0.0030], [0.026, 0]], 14, { place: S.chain(([a, y, z]) => [y, a, z], S.turn('x', 14), S.move(...base)) }), { crease: 40, uv: spot('rubber') })]; }

function build({ stance, detail = 'near' } = {}) {
  const far = detail === 'far'; void stance;
  return [wing(far), ...mirrors(far), ...wipers(far), ...handles(far), ...exhaust(far), ...diffuser(far), ...meshes(far), ...badges(far), ...aerial(far)];
}
module.exports = { build, EXHAUSTS, LOOP, MIRROR };
