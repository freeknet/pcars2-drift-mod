// Nose of the Boss 427: nose cap beside the grille with its slots, brow, lamps, grille, bumper, chin with its rods, and the bonnet with
// the scoop. First version by the shape lead: right skin and borders, plain details.
// Borders: the seam to the fenders behind the cap, the bonnet gap on both sides, body.lines.bonnetRear at the back, chin ends at the arch.
'use strict';
const { flat } = require('./panel');
module.exports = body => {
  const { S, GAP, stance, add, pair, round, uv, grid, along, capSkin, highSkin, hoodSkin, lowSkin, hem, high, highX, hood, cap, chin, cheek, seamZ, creaseY, lines: L, strip, net, turned, shifted } = body;
  const half = GAP / 2;
  return detail => {
    const g = grid(detail), step = g.far ? .12 : g.near ? .02 : .05, front = [0, 0, -1], coarse = (a, b, c) => g.far ? c : g.near ? a : b;
    // ---- cap: the outer face with two slots, and its top up to the seam and the bonnet ----
    const slot = (u0, u1, v0, v1, r) => { const n = coarse(4, 2, 1), q = []; for (const [u, v, a] of [[u1 - r * 6, v0 + r, 0], [u0 + r * 6, v0 + r, 1], [u0 + r * 6, v1 - r, 2], [u1 - r * 6, v1 - r, 3]]) for (let i = 0; i <= n; i++) { const w = (a + i / n) * Math.PI / 2; q.push([u + r * 6 * Math.cos(w), v - r * Math.sin(w)]); } return q; };
    const slots = [slot(.42, 2.22, .19, .44, .035), slot(.42, 2.22, .56, .80, .035)];
    // The lamp sits in a black bowl that is open towards the grille. Its outer half cuts a round edge into the skin, looked up from the front.
    const lampAt = [.614, .558], lampR = [.114, .098], onCap = (x, y) => { let u = 4, v = .5; for (let k = 0; k < 40; k++) { const p = cap(u, v), e = 1e-3, a = cap(u + e, v), b = cap(u, v + e), J = [(a[0] - p[0]) / e, (b[0] - p[0]) / e, (a[1] - p[1]) / e, (b[1] - p[1]) / e], D = J[0] * J[3] - J[1] * J[2], dx = x - p[0], dy = y - p[1]; u += .8 * (dx * J[3] - dy * J[1]) / D; v += .8 * (J[0] * dy - J[2] * dx) / D; } return [u, v]; };
    const nr = coarse(48, 24, 10), inU = 4.62, inX = cap(inU, .5)[0], half1 = S.range(nr / 2 + 1, i => { const a = Math.PI / 2 - i / (nr / 2) * Math.PI; return [lampAt[0] + lampR[0] * Math.cos(a), lampAt[1] + lampR[1] * Math.sin(a)]; });
    const yTop = lampAt[1] + lampR[1], yLow = lampAt[1] - lampR[1], bowlLine = [...along(x => [x, yTop], inX, lampAt[0], .03).slice(0, -1), ...half1, ...along(x => [x, yLow], lampAt[0], inX, .03).slice(1)], hole = bowlLine.map(([x, y]) => onCap(x, y));
    hole[0][0] = inU; hole[hole.length - 1][0] = inU;
    const capLine = [...along(u => [u, 0], 0, inU, coarse(.1, .3, 1)), ...hole, ...along(u => [u, 1], inU, 0, coarse(.1, .3, 1)), ...along(v => [0, v], 1, 0, coarse(.06, .2, .5)).slice(1, -1)];
    const seamSide = ([u, v]) => u < 1e-9 ? [.004, v] : [u, v]; // half a gap before the seam
    add('CAP', pair(capSkin(capLine.map(seamSide), g, { holes: slots })), 'paint', uv.front);
    const ring = (h, d, flip) => { const a = h.map(([u, v]) => cap(u, v)), n = h.map(([u, v]) => { const e = 1e-3, k = S.unit(S.cross(S.sub(cap(u + e, v), cap(u - e, v)), S.sub(cap(u, v + e), cap(u, v - e)))); return k[2] > 0 || k[0] < -.5 ? k.map(q => -q) : k; }), b = a.map((p, i) => p.map((q, k) => q - n[i][k] * d)), m = a.reduce(S.add, [0, 0, 0]).map(q => q / a.length); return { a, b, wall: strip(a, b, p => S.sub(m, p), true) }; };
    slots.forEach((h, i) => { const r = ring(h, .035); add('SLOT' + i, pair(r.wall), 'black_paint'); add('SLOT_BACK' + i, pair(flat(r.b, [.6, 0, -.8])), 'grille'); });
    const seamC = (() => { let z = -1.985; for (let k = 0; k < 9; k++) z = seamZ(creaseY(z)) - half; return z; })(), top = [...along(x => { const z = L.seamTop(x)[2] - half; return [z, highX(z, x)]; }, L.bonnetGap(L.seamTop(.546)[2])[0], .832, step), [seamC, 0]];
    top[0][1] = 4; const z0 = top.at(-1)[0], tip = -2.2768;
    add('CAP_TOP', pair(highSkin([...top, ...along(z => [z, 0], z0 + .001, tip, step).slice(0, -1), ...along(t => [tip, t], 0, 4, coarse(.5, 1, 4)), ...along(z => [z, 4], tip, top[0][0], step).slice(1, -1)], g)), 'paint', uv.top);

    // ---- brow: the bonnet and the cap turn in under their front edge ----
    const under = along(x => { const e = L.edge(x); return [e, [x, e[1] - .012, e[2] + .004], [x, e[1] - .016, e[2] + .030], [x, e[1] - .010, e[2] + .085], [x, .664, -2.085]]; }, -.60, .60, step * 1.5);
    add('BROW_UNDER', S.sheet(under, { out: [0, -1, -.4] }), 'paint', uv.front);

    // ---- bonnet ----
    const gx = z => L.bonnetGap(z)[0] - half, rear = L.bonnetRear, zc = -.624;
    const side = along(z => [gx(z), z], -2.268, rear(.648) , step), brow = along(x => [x, L.edge(x)[2]], -.534, .534, step);
    add('BONNET', hoodSkin([...brow, ...side, ...along(x => [x, rear(x)], .645, -.645, step), ...side.map(([x, z]) => [-x, z]).reverse()], g), 'paint', uv.hood);
    if (!g.far) add('BONNET_EDGE', new S.Shape().add(...pair(hem(side, (x, z) => [x, hood(z, x), z], .018, [0, 1, 0], [0, .8, -1.4])), hem(along(x => [x, rear(x)], -.645, .645, step), (x, z) => [x, hood(z, x), z], .018, [0, 1, 0], [0, .8, -1.4])), 'paint', uv.hood);
    add('BONNET_SHADE', pair(S.sheet(along(z => [[gx(z) + .022, hood(z, gx(z)) - .020, z], [gx(z) - .018, hood(z, gx(z)) - .020, z]], -2.25, -.63, step), { out: [0, 1, 0] })), 'black');
    // Scoop: low and wide, open in front, fading out before the windscreen.
    const sc = L.scoop, zs = along(z => z, sc.mouth, sc.end, coarse(.03, .08, .3)), across = coarse(24, 12, 6);
    const shell = (off) => zs.map(z => { const w = sc.half(z) - off, h = sc.high(z) - off; return S.range(across + 1, i => { const a = -1 + 2 * i / across, x = w * a, k = Math.min(1, (1 - Math.abs(a)) / .20), r = Math.sqrt(1 - (1 - k) ** 2); return [x + (1 - r) * .018 * Math.sign(a), hood(z, x) + Math.max(.0015, h * r) - .001, z]; }); });
    const outer = shell(0), inner = shell(.007).slice(0, coarse(12, 5, 2));
    add('SCOOP', new S.Shape().add(S.sheet(outer, { out: [0, 1, 0] }), S.sheet(outer.slice(-1).concat([outer.at(-1).map(([x, y, z]) => [x, hood(z, x), z + .004])]), { out: [0, .5, 1] })), 'paint', uv.black);
    add('SCOOP_INSIDE', new S.Shape().add(S.sheet(inner, { out: [0, -1, 0] }), S.sheet([outer[0], inner[0]], { out: front }), S.sheet([inner.at(-1), inner.at(-1).map(([x, , z]) => [x, hood(z, x), z])], { out: front })), 'black');
    for (const [n, k] of [['LEFT', 1], ['RIGHT', -1]]) add('HOODLOCK_' + n, S.lathe([[0, .024], [.003, .023], [.004, .018], [.004, 0]], coarse(24, 12, 6)).map(([a, b, c]) => [k * .381 + b, hood(-2.026 + c, .381 + b) + a, -2.026 + c]).facing([0, 1, 0]), 'black_paint');

    // ---- lamps ----
    const bowlZ = -2.114, // level with the skin on the outer side, a hand deep beside the grille
       lathe = (rows, n) => S.lathe(rows, n).map(([a, b, c]) => [lampAt[0] + b, lampAt[1] + c, bowlZ + .030 - a]);
    const rim = hole.map(([u, v]) => cap(u, v)), deep = rim.map(([x, y]) => { const w = x < lampAt[0] ? 0 : 1, a = Math.atan2(y - lampAt[1], x - lampAt[0]); return w ? [lampAt[0] + .094 * Math.cos(a), lampAt[1] + .094 * Math.sin(a), bowlZ + .030] : [x, y > lampAt[1] ? lampAt[1] + .094 : lampAt[1] - .094, bowlZ + .030]; });
    add('LAMP_BOWL', pair(new S.Shape().add(strip(rim, deep, p => S.sub([lampAt[0] - .05, lampAt[1], p[2]], p)), S.sheet([yLow + .004, yTop - .004].map(y => [[inX, y, bowlZ + .030], [lampAt[0], y, bowlZ + .030], [lampAt[0] + .096, y * .5 + lampAt[1] * .5, bowlZ + .030]]), { out: front }))), 'black_paint');
    add('LAMP_RING', pair(lathe([[-.004, .096], [.008, .094], [.012, .089], [.006, .084], [-.004, .083]], nr).facing([0, 0, -1])), 'chrome', S_spot('chrome'));
    add('LAMP_BACK', pair(lathe([[-.004, .084], [-.010, .05], [-.014, 0]], nr).facing(front)), 'steel');
    add('LAMP_LED', pair(new S.Shape().add(...[0, 1, 2, 3].map(i => { const a = (i + .5) * Math.PI / 2; return S.lathe([[0, .026], [.010, .024], [.014, 0]], coarse(16, 10, 6)).map(([p, b, c]) => [lampAt[0] + .042 * Math.cos(a) + b, lampAt[1] + .042 * Math.sin(a) + c, bowlZ + .040 - p]).facing(front); }))), 'lampWhite', S_spot('white'), { lamp: 'head' });
    add('LAMP_GLASS', pair(lathe([[.004, .084], [.018, .060], [.024, .030], [.026, 0]], nr).facing(front)), 'glass');

    // ---- grille: dark behind, nine thin bars, six uprights, the badge ----
    const wide = .505, gz = (x, y) => S.lerp(-2.165, -2.232, S.clamp((y - .455) / .205, 0, 1)) + .055 * (Math.abs(x) / .55) ** 2.4, xs = along(x => x, -wide, wide, coarse(.05, .12, .34));
    add('GRILLE_BACK', S.sheet([.445, .55, .66].map(y => xs.map(x => [x, y, gz(x, y) + .055])), { out: front }), 'black');
    const bars = coarse(9, 9, 5);
    add('GRILLE_BARS', new S.Shape().add(...S.range(bars, i => { const y = .472 + i * .176 / (bars - 1); return S.loft(xs.map(x => { const z = gz(x, y), r = [[.003, 0], [.0008, -.009], [-.0008, -.009], [-.003, 0], [0, .010]]; return r.map(([a, b]) => [x, y + a, z + b]); }), { caps: [true, true] }); })), 'black_paint');
    if (!g.far) add('GRILLE_UPRIGHTS', new S.Shape().add(...[-.42, -.26, -.10, .10, .26, .42].map(x => round(.005, .20, .012, x, .556, gz(x, .556) + .016, .001))), 'black');
    add('GRILLE_SIDES', pair(S.sheet(along(y => [[inX + .002, y, bowlZ + .030], [wide - .004, y, gz(wide, y) + .055]], .445, .667, .06), { out: front })), 'black_paint');
    add('GRILLE_FLOOR', S.sheet(xs.map(x => [[x, .447, gz(x, .447) + .06], [x, .447, gz(x, .447) - .015], [x, .432, gz(x, .447) - .015]]), { out: [0, 1, -.5] }), 'black_paint');
    add('BADGE', new S.Shape().add(round(.052, .098, .010, 0, .568, gz(0, .57) - .012, .003), round(.125, .020, .008, 0, .572, gz(0, .57) - .021, .003)), 'chrome', S_spot('chrome'));

    // ---- bumper: one blade, with its turned-in ends ----
    const profile = [[-.012, -1], [.010, -.96], [.024, -.72], [.032, -.30], [.034, .10], [.028, .52], [.014, .88], [-.010, 1]], ss = along(s => s, -9, 9, coarse(.12, .35, 1.2));
    const blade = off => ss.map(s => { const b = L.bumper(s), end = 1 - .55 * S.clamp((Math.abs(s) - 8.2) / .8, 0, 1); return profile.map(([d, h]) => [b.at[0] + b.out[0] * (d * end - off), b.at[1] + h * (b.half - off * .7), b.at[2] + b.out[2] * (d * end - off)]); });
    const o = blade(0), i2 = blade(.004), wayOut = p => [p[0] * .4, 0, -1];
    add('BUMPER', new S.Shape().add(S.sheet(o, { out: wayOut }), S.sheet(i2, { out: p => wayOut(p).map(v => -v) }), S.sheet([o.map(r => r[0]), i2.map(r => r[0])], { out: [0, -1, 0] }), S.sheet([o.map(r => r.at(-1)), i2.map(r => r.at(-1))], { out: [0, 1, 0] }), ...[0, o.length - 1].map(k => S.sheet([o[k], i2[k]], { out: [k ? 1 : -1, 0, .5] }))), 'chrome', S_spot('chrome'));
    // Between bumper and grille a green shelf, as wide as the car.
    add('BUMPER_SHELF', S.sheet(ss.filter(s => Math.abs(s) < 8.7).map(s => { const b = L.bumper(s), u = Math.min(.862, Math.abs(b.at[0])) * Math.sign(b.at[0]); return [[b.at[0], b.at[1] + b.half * .6, b.at[2] - b.out[2] * .008], [u * .985, .445, b.at[2] + .075], [u * .97, .46, Math.min(b.at[2] + .16, S.lerp(-1.80, -1.845, S.smooth(.60, .75, Math.abs(u))))]]; }), { out: [0, 1, 0] }), 'paint', uv.front);

    // ---- chin ----
    const cs = along(s => s, -1, 1, coarse(.018, .04, .16)), vs = coarse([0, .12, .25, .4, .55, .7, .85, 1, 1.15, 1.3, 1.5, 1.7, 1.85, 2], [0, .3, .6, 1, 1.4, 2], [0, 1, 2]);
    const faceOut = p => [p[0] * 1.8, .1, -1];
    add('CHIN', net(cs.map(s => vs.map(v => chin(s, v))), faceOut), 'paint', uv.front);
    // Its floor runs back under the engine, but at the corners it stays short, because the wheel turns there.
    // The back of the sheet can be seen past the wheel. It ends a little below the slot, whose box hides the rest.
    const vb = vs.filter(v => v > .2), sheet = cs.map(s => vb.map(v => chin(s, v)));
    add('CHIN_BACK', turned(net(shifted(sheet, faceOut, (i, j) => -.006 * Math.min(1, (2 - vb[j]) / .15) - .0006), faceOut)), 'black_paint');
    const edge = cs.map(s => chin(s, 2)), inn = edge.map(([x, y, z], i) => { const k = 1 - S.smooth(.49, .70, Math.abs(cs[i])); const c = S.unit([-x * .9, 0, 1]); return [[x, y, z], [x + c[0] * .004, y - .005, z + c[2] * .004], [x + c[0] * .010, y - .004, z + c[2] * .010], [x + c[0] * (.012 + .09 * k), y + .012 * k, z + c[2] * (.012 + .09 * k)], [x + c[0] * (.014 + .09 * k) , y + .012 * k + S.lerp(-.003, .02, k), z + c[2] * (.014 + .26 * k)]]; });
    add('CHIN_UNDER', S.sheet(inn.filter((_, i) => Math.abs(cs[i]) < .74), { out: p => [-p[0] * .9, -1.2, .9], thick: .002 }), 'black_paint');
    // The side of the chin, back to the cheek of the fender, and the cheek itself. Its back shows past the wheel, so it is a real sheet.
    const m = coarse(16, 8, 3), chinRim = [...S.range(m + 1, i => chin(S.lerp(.70, 1, i / m), 2)), ...S.range(coarse(6, 3, 1), i => chin(1, 2 - 2 * (i + 1) / coarse(6, 3, 1)))];
    add('CHIN_SIDE', pair(S.sheet(chinRim.map((p, i) => { const q = cheek(0, 1 - i / (chinRim.length - 1)); return [p, S.mix(p, q, .5), q]; }), { out: [1, -.8, .1], thick: .003 })), 'paint', uv.front);
    const cu = S.range(coarse(17, 8, 4), i => i / coarse(16, 7, 3)), cv = S.range(coarse(9, 5, 2), i => i / coarse(8, 4, 1)), cheeks = cu.map(u => cv.map(v => cheek(u, v))), outwards = [.7, -.5, -.6];
    const back = shifted(cheeks, outwards, () => -.005);
    add('CHEEK', pair(net(cheeks, outwards)), 'paint', uv.side);
    add('CHEEK_BACK', pair(new S.Shape().add(turned(net(back, outwards)), strip(cheeks.map(r => r.at(-1)), back.map(r => r.at(-1)), () => [-.4, -.4, 1]))), 'black_paint');
    // The slot between bumper and valance: a dark box behind it.
    add('CHIN_SLOT', S.sheet(cs.filter(s => Math.abs(s) < .98).map(s => { const p = chin(s, 0); return [p, [p[0] * .97, p[1] - .004, p[2] + .02], [p[0] * .95, p[1] + .01, Math.min(p[2] + .12, S.lerp(-1.80, -1.858, S.smooth(.60, .75, Math.abs(p[0]))))], [p[0] * .95, .445, Math.min(p[2] + .13, S.lerp(-1.80, -1.850, S.smooth(.60, .75, Math.abs(p[0]))))]]; }), { out: [0, .6, -.8] }), 'black');
    // ---- rods, tow ring, amber lamps ----
    const rod = (n, a, b) => add(n, pair(new S.Shape().add(S.tube([a, b], .0045, { seg: coarse(8, 5, 3) }), ...(g.far ? [] : [a, b].map(p => ball(S, p, .010, g.near ? 10 : 6))))), 'steel');
    const on = (x, v, d = .008) => { let a = 0, b = 1; for (let k = 0; k < 30; k++) { const m = (a + b) / 2; if (chin(m, v)[0] < x) a = m; else b = m; } const p = chin(a, v); return [p[0], p[1], p[2] - d]; };
    rod('ROD_OUTER', on(.645, .12, .02), on(.634, 1.88, .012)); rod('ROD_INNER', on(.093, .5, .012), on(.217, 1.88, .012));
    add('TOW_RING', S.tube(S.range(coarse(28, 14, 8), i => { const a = i / coarse(28, 14, 8) * S.TAU; return [.406 + .036 * Math.cos(a), .328 + .036 * Math.sin(a), -2.232]; }), .0065, { seg: coarse(8, 6, 4), closed: true }), 'red');
    const am = on(.700, .42, .0);
    add('AMBER', pair(S.lathe([[0, .034], [.008, .032], [.013, .020], [.015, 0]], coarse(24, 14, 8)).map(([a, b, c]) => [am[0] + b * .95 + a * .3, am[1] + c * .8, am[2] + b * .55 - a]).facing([.3, 0, -1])), 'amber', null, { lamp: 'side' });
  };
};
const { spot } = require('../delorean/textures/sheet');
const S_spot = n => spot(n);
const ball = (S, p, r, n) => S.lathe(S.range(6, i => { const a = -Math.PI / 2 + i / 5 * Math.PI; return [r * Math.sin(a), Math.max(0, r * Math.cos(a))]; }), n).map(([a, b, c]) => [p[0] + a, p[1] + b, p[2] + c]).solid();
