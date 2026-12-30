// Tail of the Boss 427: everything behind z = TAIL on the sides and behind the rear glass on top: corner of the quarter, boot lid, rear
// panel with lamps, spoiler, bumper, valance, plate. First version by the shape lead: right skin and borders, plain details.
// Borders: the quarter of sides.js and the sail of glass.js end at z = TAIL, body.high(TAIL, t), body.low(TAIL, y), body.house(TAIL, t).
'use strict';
const { spot } = require('../delorean/textures/sheet');
const { flat } = require('./panel');
module.exports = body => {
  const { S, GAP, TAIL, add, pair, round, uv, grid, along, high, house, houseX, low, creaseY, tailZ, lines: L, strip, fill, roof, net } = body;
  return detail => {
    const g = grid(detail), step = g.far ? .12 : g.near ? .025 : .06, coarse = (a, b, c) => g.far ? c : g.near ? a : b, back = [0, 0, 1], chrome = spot('chrome');
    const bg = L.bootGap, tb = houseX(TAIL, bg + GAP / 2);
    // ---- corner: from the end of the quarter round to the rear panel. One closed run of points, from the lower edge over the top to the boot gap. ----
    const cyt = creaseY(TAIL), run = [...along(y => ({ p: [low(TAIL, y), y, TAIL] }), .338, cyt - .0005, step), ...along(t => ({ p: high(TAIL, t) }), 0, 4, coarse(.12, .5, 1)).slice(0, -1), ...along(t => ({ p: house(TAIL, t) }), 0, tb, coarse(.12, .5, 1))].map(o => o.p);
    const inset = ([x, y]) => [x - .040 * S.clamp((x - bg) / .16, 0, 1), y - .022 * S.smooth(.80, .885, y)], arcs = coarse([0, .12, .25, .4, .55, .7, .85, 1], [0, .3, .65, 1], [0, 1]);
    const roundOff = run.map((p, i) => { const [x, y] = inset(p), z = tailZ(x, y) , a = p, c = [x, y, z], k = [p[0], p[1], z - .004]; return arcs.map(t => { const q = t * t * 1, w = 1 - t; return [0, 1, 2].map(j => w * w * a[j] + 2 * w * t * k[j] + q * c[j]); }); });
    add('CORNER', pair(net(roundOff, p => [p[0] > .7 ? .8 : .1, p[1] > .85 ? .8 : 0, .6])), 'paint', uv.rear);
    // ---- the rear face outside the boot lid: from the corner to the lamps, and under the lid ----
    const lidLow = .785, low0 = .338, ring = roundOff.map(r => r.at(-1)), grew = ring.map(([x, y]) => [x, y]);
    const lamp = { x0: .398, x1: .756, y0: .541, y1: .768, r: .030 }, box = (x0, x1, y0, y1, r, n = coarse(6, 3, 1)) => S.roundRect(x1 - x0, y1 - y0, r, n).map(([x, y]) => [x + (x0 + x1) / 2, y + (y0 + y1) / 2]);
    const hole = box(lamp.x0, lamp.x1, lamp.y0, lamp.y1, lamp.r), xl = along(x => x, -.80, .80, coarse(.05, .16, .4)), yl = along(y => y, .36, .90, coarse(.03, .09, .27));
    const faceAt = (x, y) => [x, y, tailZ(x, y)], half = [...grew, [bg + GAP / 2, lidLow - GAP / 2], ...along(x => [x, lidLow - GAP / 2], bg, 0, step), ...along(y => [0, y], lidLow - GAP / 2 - .02, low0, step)];
    const tidy = half.filter((p, i) => i === 0 || Math.hypot(p[0] - half[i - 1][0], p[1] - half[i - 1][1]) > 1e-5);
    add('PANEL', pair(fill(tidy, xl, yl, faceAt, { out: back, holes: [hole] })), 'paint', uv.rear);

    // ---- boot lid: deck, rounded edge, rear face ----
    const zs = along(z => z, L.rearGlass.low + .004, TAIL, coarse(.03, .1, .25)), lx = along(x => x, -(bg - GAP / 2), bg - GAP / 2, coarse(.05, .14, .56)), edgeY = x => roof(TAIL, x);
    const rows = [...zs.map(z => lx.map(x => [x, roof(z, x), z])), ...[.35, .7, 1].map(t => lx.map(x => { const y0 = edgeY(x), y1 = y0 - .026, z1 = tailZ(x, y1), w = 1 - t; return [x, w * w * y0 + 2 * w * t * (y0 - .004) + t * t * y1, w * w * TAIL + 2 * w * t * z1 + t * t * z1]; })), ...along(k => k, 0, 1, coarse(.2, .5, 1)).slice(1).map(k => lx.map(x => { const y = S.lerp(edgeY(x) - .026, lidLow + GAP / 2, k); return [x, y, tailZ(x, y)]; }))];
    add('BOOTLID', net(rows, p => [0, 1, p[2] > TAIL ? 1.6 : .1]), 'paint', p => p[2] > TAIL + .002 ? uv.rear(p) : uv.top(p));
    const sideEdge = k => rows.map(r => k > 0 ? r.at(-1) : r[0]), inwards = p => [p[0], p[1] - .02, p[2] - .012];
    add('BOOTLID_EDGE', new S.Shape().add(...[1, -1].map(k => S.sheet([sideEdge(k), sideEdge(k).map(inwards)], { out: [k, 0, 0] })), S.sheet([rows.at(-1), rows.at(-1).map(([x, y, z]) => [x, y, z - .02])], { out: [0, -1, 0] }), S.sheet([rows[0], rows[0].map(([x, y, z]) => [x, y - .02, z])], { out: [0, 0, -1] })), 'paint', uv.rear);
    add('BOOT_SHADE', new S.Shape().add(S.sheet([lidLow + .02, lidLow - .02].map(y => lx.map(x => [x * 1.03, y, tailZ(x, y) - .022])), { out: back }), ...pair(S.sheet(rows.map(r => { const p = r.at(-1); return [[p[0] - .015, p[1] - .018, p[2] - .018], [p[0] + .022, p[1] - .018, p[2] - .018]]; }), { out: [0, 1, .5] }))), 'black');

    // ---- lamps: black frame, three upright lenses ----
    const rim = hole.map(([x, y]) => faceAt(x, y)), mid = [(lamp.x0 + lamp.x1) / 2, (lamp.y0 + lamp.y1) / 2], shrink = (d, dz) => hole.map(([x, y]) => [x - Math.sign(x - mid[0]) * d, y - Math.sign(y - mid[1]) * d, tailZ(x, y) + dz]);
    const out1 = shrink(.001, .010), in1 = shrink(.016, .012), in2 = shrink(.020, -.012);
    add('LAMP_FRAME', pair(new S.Shape().add(strip(rim, out1, p => [p[0] - mid[0], p[1] - mid[1], 0], true), strip(out1, in1, back, true), strip(in1, in2, p => [mid[0] - p[0], mid[1] - p[1], .4], true), flat(in2, back))), 'black_paint');
    for (const i of [0, 1, 2]) { const w = .088, x = mid[0] + (i - 1) * .1035, l = box(x - w / 2, x + w / 2, lamp.y0 + .028, lamp.y1 - .028, .012), at = (d, dz) => l.map(([a, b]) => [a - Math.sign(a - x) * d, b - Math.sign(b - mid[1]) * d, 2.322 + dz]); add('LAMP' + i, pair(new S.Shape().add(strip(at(0, -.020), at(0, .004), p => [p[0] - x, p[1] - mid[1], 0], true), strip(at(0, .004), at(.006, .010), back, true), flat(at(.006, .010), back))), 'red', null, { lamp: 'tail' }); }
    // ---- cap and lock ----
    const disc = (name, x, y, rows, look, n = coarse(32, 18, 8), map, o) => add(name, S.lathe(rows, n).map(([a, b, c]) => [x + b, y + c, tailZ(x, y) + a]).facing(back), look, map, o);
    disc('CAP_ROUND', 0, .659, [[0, .052], [.010, .052], [.014, .046], [.012, .040], [.012, 0]], 'glossBlack'); disc('BOOT_LOCK', 0, .748, [[0, .015], [.006, .014], [.008, .010], [.006, 0]], 'steel');

    // ---- spoiler: three pieces, standing on the edge of the lid ----
    const sp = L.spoiler, blade = (x0, x1, name) => {
      const n = coarse(40, 14, 3), xs = S.range(n + 1, i => S.lerp(x0, x1, i / n)), sec = x => { const u = Math.abs(x) / sp.half, end = Math.max(0, (Math.abs(x) - sp.half + .055) / .055), z = sp.z - .020 * u ** 6, top = sp.high - .008 * u ** 2 - .034 * (1 - Math.sqrt(1 - end ** 3)), low = sp.low - .048 * S.smooth(.88, 1.0, u); return [[low, 0], [S.lerp(low, top, .35), .006], [S.lerp(low, top, .7), .018], [top, .034], [top - .001, .030], [S.lerp(low, top, .7), .012], [S.lerp(low, top, .35), 0], [low, -.006]].map(([y, d]) => [x, y, z + d]); };
      add(name, S.loft(xs.map(sec), { closed: true, caps: [true, true] }), 'black_paint');
    };
    blade(-sp.gap + .003, sp.gap - .003, 'SPOILER'); blade(sp.gap + .003, sp.half, 'SPOILER_LEFT'); blade(-sp.half, -sp.gap - .003, 'SPOILER_RIGHT');
    if (!g.far) add('SPOILER_STAYS', pair(S.tube([[.50, roof(1.93, .50), 1.93], [.50, .975, sp.z + .02]], .006, { seg: 8 })), 'polish');

    // ---- bumper ----
    const profile = [[-.020, -1], [.006, -.98], [.022, -.80], [.026, -.45], [.030, -.05], [.040, .10], [.044, .30], [.038, .70], [.018, .96], [-.018, 1]], ss = along(s => s, -7, 7, coarse(.1, .3, 1));
    const bl = off => ss.map(s => { const b = L.rearBumper(s); return profile.map(([d, h]) => [b.at[0] + b.out[0] * (d - off), b.at[1] + h * (b.half - off * .7), b.at[2] - .040 + b.out[2] * (d - off)]); }), o = bl(0), i2 = bl(.004), way = p => [p[0] * .6, 0, 1];
    add('BUMPER_REAR', new S.Shape().add(S.sheet(o, { out: way }), S.sheet(i2, { out: p => way(p).map(v => -v) }), S.sheet([o.map(r => r[0]), i2.map(r => r[0])], { out: [0, -1, 0] }), S.sheet([o.map(r => r.at(-1)), i2.map(r => r.at(-1))], { out: [0, 1, 0] }), ...[0, o.length - 1].map(k => S.sheet([o[k], i2[k]], { out: [k ? 1 : -1, 0, -.5] }))), 'chrome', chrome);

    // ---- under the bumper: the panel turns under the car; reverse lamps, tow ring, plate, thin bar ----
    const bottom = roundOff[0].concat(along(x => [x, low0, tailZ(x, low0)], ring[0][0], 0, step).slice(1));
    add('VALANCE_UNDER', pair(S.sheet(bottom.map(p => [p, [p[0] * .985, p[1] - .006, p[2] - .008], [p[0] * .93, .335, p[2] - .12]]), { out: [0, -1, 0] })), 'black_paint');
    for (const [n, k] of [['LEFT', 1], ['RIGHT', -1]]) {
      const z = 2.318, w = (r, look, name, o2, map) => add(name + n, S.lathe(r, coarse(28, 16, 8)).map(([a, b, c]) => [k * .627 + b, .367 + c, z + a]).facing(back), look, map, o2);
      w([[-.02, .050], [.030, .050], [.036, .046], [.030, .042], [.014, .040]], 'steel', 'REVERSE_RING_'); w([[.016, .041], [.030, .034], [.037, .016], [.038, 0]], 'white', 'REVERSE_', { lamp: 'reverse' });
    }
    add('TOW_RING_REAR', S.tube(S.range(coarse(28, 14, 8), i => { const a = i / coarse(28, 14, 8) * S.TAU; return [-.50 + .034 * Math.cos(a), .362 + .034 * Math.sin(a), 2.352]; }), .0065, { seg: coarse(8, 6, 4), closed: true }), 'red');
    add('PLATE', round(.305, .153, .006, 0, .400, 2.372, .002), 'glossBlack');
    add('PLATE_HOLDER', round(.20, .10, .040, 0, .400, 2.349, .004), 'black');
    add('REAR_BAR', round(.75, .012, .014, .08, .318, 2.352, .003), 'polish');
    add('REAR_BAR_STAYS', new S.Shape().add(...[.40, -.20].map(x => round(.014, .040, .030, x, .335, 2.335, .002))), 'black');
  };
};
