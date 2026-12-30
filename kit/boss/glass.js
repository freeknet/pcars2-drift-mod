// Glass house of the Boss 427: roof with sail, pillars, all glass with its frames, cowl, wipers, straps and clips. First version by the
// shape lead: right skin and borders, plain details.
// Borders: `house` from the foot of the sail (t 0, where the quarter of sides.js ends) up; behind it ends at z = TAIL and at the boot gap,
// where tail.js begins. In front the cowl fills what is between bonnetRear, the fender's inner edge and glassFoot.
'use strict';
const { spot } = require('../delorean/textures/sheet');
module.exports = body => {
  const { S, GAP, TAIL, add, pair, round, uv, grid, along, houseSkin, house, houseT, houseX, high, hood, roof, screen, lines: L, fill, strip, turned, hem, doorRearZ, doorFrontZ } = body;
  return detail => {
    const g = grid(detail), step = g.far ? .12 : g.near ? .02 : .05, coarse = (a, b, c) => g.far ? c : g.near ? a : b;
    // ---- side window: its outline on the house ----
    const wide = S.curve(L.window, coarse(5, 2, 1)), corner = L.window[0];
    const topEnd = L.window.findIndex(p => p[0] > -.02), upper = S.curve(L.window.slice(topEnd), coarse(5, 2, 1)); // from the front top corner back and round to the belt behind the door
    const inHouse = ([z, y]) => [z, houseT(z, y)];

    // ---- roof and sail in one piece, half by half ----
    const front = along(x => { const z = L.roofFront(x); return [z, x < 1e-6 ? 5 : houseX(z, x)]; }, 0, .640, step), rg = L.rearGlass, bg = .558;
    const glassSide = along(z => [z, houseX(z, rg.half)], rg.low, rg.top(rg.half), step), glassTop = along(x => { const z = rg.top(x); return [z, x < 1e-6 ? 5 : houseX(z, x)]; }, rg.half, 0, step);
    const zd = upper.at(-1)[0], sail = [...front, ...upper.slice(0, -1).map(inHouse), ...along(z => [z, 0], zd + .004, TAIL, step), ...along(t => [TAIL, t], 0, houseX(TAIL, bg + GAP / 2), .5).slice(1), ...along(z => [z, houseX(z, bg + GAP / 2)], TAIL, rg.low + .002, step).slice(1), ...glassSide, ...glassTop.slice(1), ...along(z => [z, 5], rg.top(0), L.roofFront(0), step).slice(1, -1)];
    add('ROOF', pair(houseSkin(sail, g)), 'paint', uv.top);
    // The inside of the roof, seen from the seats.
    const lined = [...along(x => { const z = L.roofFront(x) + .02; return [z, x < 1e-6 ? 5 : houseX(z, x)]; }, 0, .62, step), ...upper.filter(p => p[0] > .03 && p[1] > 1.15).map(([z, y]) => [z, houseT(z, y + .004)]), ...along(y => [.86 + (1.12 - y) * .1, houseT(.86 + (1.12 - y) * .1, y)], 1.12, .93, .04), ...along(z => [z, .1], .90, 1.78, .1), ...along(z => [z, houseX(z, rg.half + .01)], 1.78, rg.top(rg.half), step), ...glassTop.map(([z, t]) => [z - .01, t]), ...along(z => [z, 5], rg.top(0) - .01, L.roofFront(0) + .02, .1).slice(1, -1)];
    if (!g.far) add('ROOF_LINING', pair(turned(houseSkin(lined, { ...g, zs: along(z => z, -.2, 2, .12), house: 2 }, { off: -.022 }))), 'cream');

    const mid = [0, .9, .4];
    add('ROOF_EDGE', pair(new S.Shape().add(hem(front, house, .024, [0, 1, 0], mid), hem(glassSide, house, .016, [0, 1, 0], [.9, 1.0, 1.4]), hem(glassTop, house, .016, [0, 1, 0], [0, 1.2, .4]))), 'black_paint');
    // ---- windscreen, front pillars, clips ----
    const us = along(u => u, -1, 1, coarse(.05, .12, .34)), vs = along(v => v, 0, 1, coarse(.08, .2, .5));
    add('WINDSCREEN', S.sheet(vs.map(v => us.map(u => screen(u, v))), { out: [0, .7, -.7] }), 'glass');
    const pk = S.range(coarse(9, 5, 3), i => i / coarse(8, 4, 2)), pillar = vs.map(v => { const a = screen(1, v), y = S.lerp(.879, 1.190, v), z = S.lerp(-.424, -.020, v), t = houseT(z, y), b = house(z, t), m = S.mix(a, b, .5); return pk.map(k => S.mix(a, b, k).map((q, i) => q + [.006, .003, -.007][i] * 4 * k * (1 - k))); });
    // The last row is the roof's own edge, so pillar and roof are one skin.
    const c0 = [front.at(-1)[0], front.at(-1)[1]], c1 = inHouse(upper[0]); pillar.push(pk.map(k => house(S.lerp(c0[0], c1[0], k), S.lerp(c0[1], c1[1], k))));
    add('PILLAR', pair(S.sheet(pillar, { out: [.8, .4, -.6] })), 'paint', uv.top);
    add('PILLAR_BAR', pair(S.sheet(vs.map(v => { const a = screen(.985, v), b = screen(.90, v); return [[a[0] - .010, a[1] - .018, a[2] + .026], [b[0], b[1] - .020, b[2] + .032]]; }), { out: [0, .4, -1], thick: .003 })), 'cream');
    add('PILLAR_BACK', pair(S.sheet(pillar.map(r => [r[0], r.at(-1)]).map(([a, b]) => [[a[0] - .012, a[1] - .008, a[2] + .014], [b[0] - .016, b[1], b[2]]]), { out: [-1, 0, .5] })), 'black');
    const border = (w, off, lift) => S.sheet([0, 1, 2, 3].flatMap(k => { const n = coarse(16, 8, 3); return S.range(n, i => { const t = i / n, c = [[-1 + 2 * t, 0], [1, t], [1 - 2 * t, 1], [-1, 1 - t]][k]; return c; }); }).concat([[-1, 0]]).map(([u, v]) => { const a = screen(u, v), b = screen(u * (1 - w), .5 + (v - .5) * (1 - 2 * w)); return [a, b].map(p => [p[0], p[1] + lift * .7, p[2] - lift * .7]); }), { out: [0, .7, -.7] });
    if (!g.far) { add('WINDSCREEN_SEAL', border(.012, 0, .0012), 'black'); }
    for (const [i, x] of [.075, .235, .417].entries()) add('CLIP' + i, pair(((p, q) => round(.012, .006, .046, x, (p + q) / 2 + .004, L.roofFront(x) - .004, .002))(roof(L.roofFront(x), x), roof(L.roofFront(x), x))), 'polish');

    // ---- side glass: door pane and quarter pane, a finger behind the skin, with a thin bright frame ----
    const post = L.post, cutAt = y => S.lerp(post[1][0], post[0][0], (y - post[1][1]) / (post[0][1] - post[1][1]));
    const door = wide.filter(([z, y]) => z < cutAt(y) - .006), quarter = wide.filter(([z, y]) => z > cutAt(y) + .006), ends = [[cutAt(1.1625) , 1.1625], [cutAt(.889), .889]];
    const pane = (name, list) => add(name, pair(houseSkin(list.map(inHouse), { ...g, house: coarse(3, 2, 1) }, { off: -.010 })), 'glass');
    pane('GLASS_DOOR', [...door.filter(p => p[1] > 1.0 || p[0] < -.2), [ends[0][0] - .006, ends[0][1]], [ends[1][0] - .006, ends[1][1]]].filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 1e-4));
    pane('GLASS_QUARTER', [...quarter, [ends[1][0] + .006, ends[1][1]], [ends[0][0] + .006, ends[0][1]]]);
    const frame = wide.map(inHouse).map(([z, t]) => { const p = house(z, t), n = [.93, .36, 0]; return { p, n }; });
    add('WINDOW_EDGE', pair(strip(frame.map(f => f.p), frame.map(({ p, n }) => p.map((v, k) => v - n[k] * .014)), p => S.sub([.75, 1.02, .15], p), true)), 'black_paint');
    if (!g.far) add('WINDOW_TRIM', pair(S.tube(frame.map(({ p, n }) => p.map((v, k) => v + n[k] * .001)), .0035, { seg: coarse(6, 4, 3), closed: true })), 'polish');
    add('POST', pair(S.sheet([0, .5, 1].map(k => { const y = S.lerp(.885, 1.165, k); return [-.011, .011].map(d => { const z = cutAt(y) + d, p = house(z, houseT(z, y)); return [p[0] - .006, p[1], p[2]]; }); }), { out: [1, .3, 0], thick: .008 })), 'black_paint');

    // ---- rear glass and its two straps ----
    const rs = along(x => x, -rg.half, rg.half, coarse(.05, .14, .56)), rv = along(v => v, 0, 1, coarse(.06, .2, .5)), rear = (x, v, off = 0) => { const z = S.lerp(rg.top(x), rg.low, v); return [x, roof(z, x) + off, z + off * .27]; };
    add('GLASS_REAR', S.sheet(rv.map(v => rs.map(x => rear(x * .998, .002 + v * .996, -.003))), { out: [0, 1, .3] }), 'glass');
    if (!g.far) add('GLASS_REAR_SEAL', S.sheet([...rs.map(x => [rear(x, 0), rear(x * .975, .016)]), ...rv.slice(1).map(v => [rear(rg.half, v), rear(rg.half * .975, .016 + v * .968)]), ...rs.slice().reverse().slice(1).map(x => [rear(x, 1), rear(x * .975, .984)]), ...rv.slice().reverse().slice(1).map(v => [rear(-rg.half, v), rear(-rg.half * .975, .016 + v * .968)])], { out: [0, 1, .3] }), 'black');
    for (const [n, k] of [['LEFT', 1], ['RIGHT', -1]]) add('STRAP_' + n, S.sheet(rv.map(v => [-.012, -.010, .010, .012].map((d, i) => rear(k * .275 + d, v, i % 3 ? .006 : .001))), { out: [0, 1, .3] }), 'polish');

    // ---- cowl: from the bonnet down to the foot of the windscreen, and the corner beside it ----
    const cx = along(x => x, -1, 1, coarse(.05, .12, .34)), row = u => { const f = screen(u, 0), w = Math.abs(u), x0 = .645 * u, z0 = L.bonnetRear(x0) + .003; const a = [x0, hood(z0, x0), z0]; return [a, [a[0], a[1] - .016, a[2] + .012], [S.lerp(a[0], f[0], .7), Math.min(a[1], f[1]) - .010, S.lerp(a[2], f[2], .6)], [f[0], f[1], f[2]]]; };
    add('COWL', S.sheet(cx.map(row), { out: [0, 1, 0] }), 'black_paint');
    const side = along(z => z, L.bonnetRear(.645) + .003, -.462, coarse(.02, .04, .1)), foot = z => { let a = .3, b = 1; for (let k = 0; k < 30; k++) { const m = (a + b) / 2; if (screen(m, 0)[2] < z) a = m; else b = m; } const p = screen(a, 0); return z < -.60 ? null : p; };
    add('COWL_SIDE', pair(S.sheet(side.map(z => { const o = high(z, 4), u = S.clamp((z + .624) / .162, 0, 1), i = S.mix([.645, hood(-.624, .645), -.624], screen(1, 0), u); return [o, [i[0], Math.min(i[1], o[1] + .004), z], [i[0] - .001, i[1] - .03, z]]; }), { out: [-.3, 1, 0] })), 'paint', uv.top);
    // ---- wipers ----
    for (const [i, u, w] of [[1, .62, -.52], [2, -.12, -.50]]) { const a = screen(u, -.01), b = screen(u + w * .55, .055), c0 = screen(u + w * .04, .035), c1 = screen(u + w, .075); const up = p => [p[0], p[1] + .012, p[2] - .014]; add('WIPER' + i, new S.Shape().add(S.tube([a, up(S.mix(a, b, .3)), up(b)].map(p => [p[0], p[1] + .004, p[2]]), .0045, { seg: coarse(8, 5, 3) }), S.tube([up(c0), up(S.mix(c0, c1, .5)), up(c1)], .004, { seg: coarse(6, 4, 3) })), 'glossBlack'); }
  };
};
