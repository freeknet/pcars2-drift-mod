// The 1950s dressing of the DMC-12, a design of our own (PARTS.md): a teardrop scoop on the bonnet whose mouth looks like the front of a
// jukebox, copper side pipes with a chrome heat shield along the sills, and small badges of three arches. Nothing glows.
//   build({ stance, detail })
// An extra, not part of the car: the builder only takes the files in parts/. To use it: put a file parts/dressing.js with
//   module.exports = require('../options/dressing.js');
// and a file paint/dressing.js with
//   module.exports = require('../options/dressing-paint.js');
// then run paint/make.js again. To look at it first: studio.js --option dressing
// Everything stands on the skin of shape/surface.js, so it follows when that changes. Pattern of the scoop: dressing-paint.js.
'use strict';
const S = require('../textures/shapes.js'), F = require('../shape/surface.js'), { spot, free } = require('../textures/sheet.js');
const { TAU, lerp, clamp, smooth, range, Shape } = S;
const both = (name, material, shape, o) => [S.part(name + '_L', material, shape, o), S.part(name + '_R', material, shape.map(S.mirror), o)];
const pick = (d, near, mid, far) => ({ near, mid, far })[d];

// ---- the scoop -------------------------------------------------------------------------------------------------------------------
// Seen from above a teardrop: blunt in front, running out to a point before the windscreen. t = 0 at the mouth, 1 at the point.
const Z0 = -1.560, Z1 = -0.885, LEN = Z1 - Z0;
const wide = S.curve([[0, 0.168], [0.10, 0.190], [0.22, 0.203], [0.36, 0.198], [0.52, 0.172], [0.68, 0.130], [0.82, 0.082], [0.93, 0.036], [1, 0.004]], 8), tall = S.curve([[0, 0.088], [0.10, 0.0975], [0.24, 0.1010], [0.40, 0.0920], [0.56, 0.0730], [0.72, 0.0480], [0.86, 0.0230], [0.95, 0.0080], [1, 0.0015]], 8);
const read = (l, t) => { let i = 1; while (i < l.length - 1 && l[i][0] < t) i++; const [a, b] = [l[i - 1], l[i]]; return lerp(a[1], b[1], clamp((t - a[0]) / (b[0] - a[0]), 0, 1)); };
const ground = (x, z) => F.top(x, z)[1];
// A point of the shell. s runs from -1 (car's right) over 0 (top) to 1 (left). The section is an arch with a soft foot that runs out on the bonnet.
const LEAN = 0.030; // the mouth leans back by this much at its top
function shell(t, s, out = 0) {
  const w = read(wide, t) + out, h = read(tall, t) + out, a = s * Math.PI / 2, c = Math.cos(a), k = Math.sin(a), e = 2 / 2.35, x = w * Math.sign(k) * Math.abs(k) ** e, up = Math.max(0, c) ** e, z = Z0 + LEN * t + LEAN * up * (1 - t) ** 3;
  return [x, ground(x, z) - 0.005 + (h + 0.005) * up, z];
}
// Flat picture of the shell for its box on the paint sheet: along the car 1.9 times, across 1.55 times as large as life.
const across = s => 0.5 + s * 0.44, scoopUV = free('scoop', p => [clamp((p[2] - Z0) / LEN, 0, 1) * 1.36 + 0.02, across(2 / Math.PI * Math.asin(clamp(Math.sign(p[0]) * Math.min(1, Math.abs(p[0]) / Math.max(0.004, read(wide, clamp((p[2] - Z0) / LEN, 0, 1)))) ** (2.35 / 2), -1, 1)))]);
function scoop(d) {
  const nt = pick(d, 56, 24, 8), ns = pick(d, 52, 24, 8), out = [], far = d === 'far', ts = range(nt + 1, i => i / nt), ss = range(ns + 1, i => -1 + 2 * i / ns);
  const rows = ts.map(t => ss.map(s => shell(t, s)));
  out.push(S.part('SCOOP', 'paint', S.loft(rows, { closed: false }).facing([0, 1, -0.05]), { crease: 60, uv: scoopUV }));
  // Mouth: a rolled chrome frame, a dark throat and chrome arches one inside the other, joined by three upright bars.
  const arch = (k, z, n) => range(n + 1, i => { const p = shell(0, -1 + 2 * i / n), base = [0, ground(0, Z0) - 0.004, Z0]; return [p[0] * k, base[1] + (p[1] - ground(p[0], p[2]) + 0.005) * k + 0.001, lerp(Z0, p[2], k) + z]; }), n = pick(d, 40, 20, 8);
  const frame = S.tube(arch(1.0, -0.001, n), pick(d, 0.0095, 0.0095, 0.010), { seg: pick(d, 12, 8, 4), flat: [1, 0.9] }); out.push(S.part('SCOOP_FRAME', 'chrome', frame, { crease: 60, uv: spot('chrome') }));
  const throat = S.loft([arch(0.97, 0.002, n), arch(0.93, 0.060, n), arch(0.80, 0.105, n)], { closed: false }).facing(p => [-p[0], 0.80 - p[1], 0]), back = S.loft([arch(0.80, 0.105, n), arch(0.02, 0.105, n)], { closed: false }).facing([0, 0, -1]);
  const flat = 0.012, sole = S.loft([0, 0.105].map(q => [-0.17, 0.17].map(x => [x * (1 - q), ground(x, Z0 + q) + flat - 0.007, Z0 + q])), { closed: false }).facing([0, 1, 0]); out.push(S.part('SCOOP_THROAT', 'plastic', [throat, back, sole], { crease: 50, uv: spot('dark') }));
  if (!far) {
    const bars = [0.80, 0.61, 0.42, 0.23].map((k, i) => S.tube(arch(k, 0.012 + 0.004 * i, pick(d, 32, 16)), 0.0052, { seg: pick(d, 9, 6), flat: [1, 1.35] }));
    const stand = [-0.5, 0, 0.5].map(a => { const p = r => { const q = arch(r, 0.018, 48), j = Math.round(24 + a * 24 * 0.62); return q[j]; }; return S.tube([p(0.12), p(0.5), p(0.985)], 0.0036, { seg: pick(d, 8, 5) }); });
    out.push(S.part('SCOOP_BARS', 'chrome', bars, { crease: 60, uv: spot('chrome') }), S.part('SCOOP_STAYS', 'chrome', stand, { crease: 60, uv: spot('polish') }));
    // The bubble in the middle: a small cream drop with a chrome ring, like the badge.
    const m = arch(0.02, 0.014, 2)[1], put = S.chain(p => [p[2], p[1], -p[0]], S.move(0, m[1] + 0.012, m[2])); out.push(S.part('SCOOP_DROP', 'plastic', S.lathe([[-0.004, 0.0120], [0.004, 0.0112], [0.009, 0.0080], [0.011, 0.0035], [0.0113, 0]], pick(d, 24, 12)).map(put), { crease: 60, uv: spot('cream') }));
  }
  // Rubber lip round the foot: hides the joint with the steel.
  const lip = s => { const l = ts.map(t => { const p = shell(t, s, 0.0015); return [p[0], ground(p[0], p[2]) + 0.0012, p[2]]; }); return S.tube(l, 0.0042, { seg: pick(d, 7, 5, 3), flat: [1.2, 0.8], up: [0, 1, 0] }); };
  out.push(S.part('SCOOP_LIP', 'plastic', [lip(-1), lip(1)], { crease: 60, uv: spot('rubber') }));
  // Speed ribs: a spine on top and three chrome spears on each side, thick in front, running out to a needle.
  const rib = (s0, s1, t0, t1, r) => { const m = pick(d, 40, 18, 5), path = range(m + 1, i => { const u = i / m, t = lerp(t0, t1, u); return shell(t, lerp(s0, s1, u), 0.0012); }); return S.tube(path, u => r * Math.sqrt(clamp(Math.min(u / 0.035, 1), 0.05, 1)) * (0.18 + 0.82 * (1 - u) ** 0.8), { seg: pick(d, 10, 6, 3), flat: [1.25, 0.95], up: [0, 1, 0] }); };
  const list = [rib(0, 0, 0.035, 0.97, 0.0066)]; for (const k of [-1, 1]) for (const [a, b, e] of [[0.40, 0.44, 0.66], [0.56, 0.60, 0.58], [0.72, 0.76, 0.50]]) list.push(rib(k * a, k * b, 0.075 + (a - 0.40) * 0.10, e, 0.0052));
  out.push(S.part('SCOOP_RIBS', 'chrome', list, { crease: 60, uv: spot('chrome') })); return out;
}

// ---- side pipes --------------------------------------------------------------------------------------------------------------------
// Three stubs come out of the sill behind the front wheel and join one pipe, which ends in a turned-out tip before the rear wheel.
const PIPE = { y: 0.2465, r: 0.0235 }, sill = (z, y = PIPE.y) => F.side(z, y)[0], lane = z => sill(clamp(z, -0.76, 0.80)) + 0.0215; // middle line of the pipe, its back sits in the shadow of the sill
function pipes(d) {
  const far = d === 'far', near = d === 'near', seg = pick(d, 24, 14, 6), out = [], add = (name, material, shape, uv, crease = 45) => out.push(...both('PIPE_' + name, material, Array.isArray(shape) ? new Shape().add(shape) : shape, { crease, uv: spot(uv) }));
  const zs = range(pick(d, 30, 14, 4), (i, n) => lerp(-0.660, 0.640, i / (n - 1))), main = [[sill(-0.76) - 0.030, PIPE.y + 0.004, -0.790], [sill(-0.74) - 0.004, PIPE.y + 0.002, -0.755], [lane(-0.71) - 0.006, PIPE.y, -0.710], ...zs.map(z => [lane(z), PIPE.y, z])];
  const tail = [[lane(0.70) + 0.001, PIPE.y, 0.700], [lane(0.75) + 0.0045, PIPE.y - 0.002, 0.745], [lane(0.79) + 0.0085, PIPE.y - 0.005, 0.785]], swell = u => PIPE.r * (1 + 0.10 * smooth(0.90, 1, u)); // opens a little at the end
  add('MAIN', 'copper', S.tube([...main, ...tail], swell, { seg, caps: [true, false], up: [0, 1, 0] }), 'copper');
  // The tip: a rolled chrome collar, inside dark.
  const e = tail[2], q = S.unit(S.sub(tail[2], tail[1])), U = S.unit(S.cross([0, 1, 0], q)), V = S.cross(q, U), put = ([x, a, b]) => [0, 1, 2].map(k => e[k] + q[k] * x + U[k] * a + V[k] * b), R = PIPE.r * 1.10;
  add('TIP', 'chrome', S.lathe(far ? [[-0.030, R + 0.002], [0.006, R + 0.003], [0.004, R - 0.003]] : [[-0.040, R - 0.001], [-0.038, R + 0.0022], [-0.006, R + 0.0026], [0.002, R + 0.0042], [0.0065, R + 0.0040], [0.0085, R + 0.0016], [0.0060, R - 0.0016], [-0.004, R - 0.0030]], seg + 4).map(put), 'chrome');
  add('HOLE', 'copper', S.lathe([[-0.004, R - 0.0030], [-0.085, R - 0.0050], [-0.086, 0]], seg).map(put).facing(p => S.add(S.mul(q, 1), S.mul(S.sub(e, p), 0.5))), 'dark');
  if (far) return out;
  // Stubs with a flange on the sill.
  const stub = z => { const x = sill(z, 0.284), end = [lane(z + 0.105), PIPE.y + 0.004, z + 0.105]; return S.tube(S.curve([[x - 0.020, 0.2835, z], [x + 0.012, 0.2830, z + 0.006], [lerp(x + 0.012, end[0], 0.55) + 0.007, 0.2740, z + 0.036], [end[0] + 0.002, PIPE.y + 0.014, z + 0.072], end], near ? 6 : 3), 0.0155, { seg: pick(d, 18, 10) }); };
  const ports = [-0.655, -0.545, -0.435]; add('STUBS', 'copper', ports.map(stub), 'copper');
  const flange = z => { const x = sill(z, 0.284), n = F.normal(x, 0.284, z), W = [0, 0, 1], H = S.unit(S.cross(n, W)); return S.plate(S.rounded([[-0.034, 0, 0.012], [0, 0.0235, 0.03], [0.034, 0, 0.012], [0, -0.0235, 0.03]], near ? 5 : 2), 0.005, { bevel: 0.0012, place: S.frame([x - 0.001, 0.284, z + 0.001], W, H, n) }).solid(); };
  add('FLANGES', 'metal', ports.map(flange), 'steel', 30);
  // Heat shield: a chrome half shell over the pipe with a row of raised louvres that open to the rear.
  const G = PIPE.r + 0.0065, from = -0.255, to = 0.560, m = pick(d, 66, 22), k = pick(d, 16, 8), A0 = -0.42 * Math.PI, A1 = 0.46 * Math.PI, LOUVRES = 9; // angle 0 looks straight out, up is positive
  const end = z => Math.min(1, Math.sqrt(Math.max(0, 1 - (1 - clamp(Math.min(z - from, to - z) / 0.034, 0, 1)) ** 2))), at = (z, f, o = 0) => { const e2 = 0.72 + 0.28 * end(z), a = lerp(A0, A1, 0.5 + (f - 0.5) * e2), r = G + o; return [lane(z) + r * Math.cos(a), PIPE.y + r * Math.sin(a), z]; };
  const rows = range(m + 1, i => range(k + 1, j => at(lerp(from, to, i / m), j / k))); add('SHIELD', 'chrome', S.loft(rows, { closed: false }).facing(p => [1, (p[1] - PIPE.y) * 20, 0]), 'chrome', 50);
  const rim = S.tube([...rows[0], ...rows.slice(1).map(r => r.at(-1)), ...rows.at(-1).slice(0, -1).reverse(), ...rows.slice(1, -1).map(r => r[0]).reverse()], 0.0016, { seg: pick(d, 6, 4), closed: true }); add('SHIELD_EDGE', 'chrome', rim, 'chrome', 60);
  const scale = i => { const z0 = lerp(from + 0.055, to - 0.055, (i + 0.5) / LOUVRES) - 0.027, n = pick(d, 10, 4), w = pick(d, 12, 6), row = t => range(w + 1, j => { const u = 2 * j / w - 1, z = z0 + 0.054 * t, a = 0.16 + u * 0.56 * Math.sqrt(t), r = G + 0.0004 + 0.0095 * t ** 0.8 * Math.sqrt(Math.max(0, 1 - u * u)); return [lane(z) + r * Math.cos(a), PIPE.y + r * Math.sin(a), z]; }), flat = row(1).map((p, j) => { const a = 0.16 + (2 * j / w - 1) * 0.56; return [lane(p[2]) + (G + 0.0003) * Math.cos(a), PIPE.y + (G + 0.0003) * Math.sin(a), p[2] - 0.001]; });
    return [S.loft(range(n + 1, q => row(Math.max(0.004, q / n))), { closed: false }).facing([1, 0.2, 0]), S.loft([row(1), flat], { closed: false }).facing([0, 0, 1])]; };
  const scales = range(LOUVRES, scale); add('LOUVRES', 'chrome', scales.map(q => q[0]), 'chrome', 50); add('LOUVRE_MOUTHS', 'plastic', scales.map(q => q[1]), 'dark', 50);
  // Brackets under the sill: a strap round the pipe with a bolt. The two at the ends of the shield hold it as well.
  const strap = (z, r0) => { const n = pick(d, 18, 8), x = lane(z), s = S.loft(range(n + 1, i => { const a = lerp(-1.02 * Math.PI, 0.80 * Math.PI, i / n); return [[r0, -0.0095], [r0 + 0.0022, -0.0085], [r0 + 0.0022, 0.0085], [r0, 0.0095]].map(([r, w]) => [x + r * Math.cos(a), PIPE.y + r * Math.sin(a), z + w]); }), { closed: false }); return s.facing(p => [p[0] - x, p[1] - PIPE.y, 0]); };
  const places = [[-0.345, PIPE.r + 0.0008], [-0.205, G + 0.0010], [0.510, G + 0.0010], [0.652, PIPE.r + 0.0008]]; add('STRAPS', 'metal', places.map(([z, r]) => strap(z, r)), 'polish', 50);
  const bolt = ([z, r]) => { const x = lane(z) + (r + 0.0022) * Math.cos(0.62), y = PIPE.y + (r + 0.0022) * Math.sin(0.62), n = [Math.cos(0.62), Math.sin(0.62), 0], fr = S.frame([x, y, z], [0, 0, 1], S.cross(n, [0, 0, 1]), n); return S.loft([[0, 0.0056], [0.0042, 0.0056], [0.0052, 0.0046]].map(([h, q2]) => S.circle(q2, 6).map(([a, b]) => fr([a, b, h]))), { caps: [false, true] }).facing(p => S.sub(p, [x - n[0] * 0.01, y - n[1] * 0.01, z])); };
  add('BOLTS', 'chrome', places.map(bolt), 'steel', 25); return out;
}

// ---- badges --------------------------------------------------------------------------------------------------------------------------
// Three arches standing on a bar with swept lines behind them, chrome on a teal bed. On both front fenders.
const BADGE = { z: -0.735, y: 0.705, size: 0.019 };
function badge(place, k, d) { // place: ([right, up, out]) -> car. k: size of the largest arch
  const n = pick(d, 16, 8), arch = r => S.tube([[-r, -0.55 * k, 0.0012], ...range(n + 1, i => { const a = Math.PI * i / n; return [-r * Math.cos(a), r * Math.sin(a), 0.0012]; }), [r, -0.55 * k, 0.0012]], 0.060 * k, { seg: pick(d, 7, 4), up: [0, 0, 1] }), bar = S.tube([[-1.32 * k, -0.62 * k, 0.0012], [1.32 * k, -0.62 * k, 0.0012]], 0.070 * k, { seg: pick(d, 7, 4), up: [0, 0, 1] });
  const wing = (y, a, b) => S.tube([[a * k, y * k, 0.0012], [b * k, (y - 0.03) * k, 0.0010]], u => 0.075 * k * (1 - 0.85 * u), { seg: pick(d, 7, 4), up: [0, 0, 1] });
  const chrome = [arch(k), arch(0.68 * k), arch(0.36 * k), bar, wing(0.42, 1.30, 3.4), wing(0.08, 1.42, 4.3), wing(-0.26, 1.42, 3.4)], bed = S.plate([...range(n + 1, i => { const a = Math.PI * i / n; return [1.14 * k * Math.cos(a), 1.14 * k * Math.sin(a)]; }), [-1.14 * k, -0.62 * k], [1.14 * k, -0.62 * k]], 0.0011);
  const bend = s => { const o = new Shape(); o.t = s.t.map(([a, b, c]) => [place(a), place(b), place(c)]); return o; }; return { chrome: bend(new Shape().add(chrome)), bed: bend(bed) };
}
function badges(d) { // the swept lines point to the rear on both sides, because the right one is a mirror picture
  if (d === 'far') return [];
  const flank = ([a, b, w]) => { const p = F.side(BADGE.z + a, BADGE.y + b); return S.add(p, S.mul(F.normal(...p), w)); }, { chrome, bed } = badge(flank, BADGE.size, d);
  const out = s => { let v = 0; for (const [a, b, c] of s.t) v += S.dot(a, S.cross(b, c)); return v < 0 ? s.flip() : s; }; // laying it on the skin may have turned it inside out
  return [...both('BADGE', 'chrome', out(chrome), { crease: 60, uv: spot('chrome') }), ...both('BADGE_BED', 'plastic', out(bed), { crease: 40, uv: spot('teal') })];
}

function build({ detail = 'near' } = {}) { return [...scoop(detail), ...pipes(detail), ...badges(detail)]; }
module.exports = { build, scoopBox: { Z0, Z1, across } };
