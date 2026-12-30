// Nose and bonnet of the Boss 427: nose cap with slots and lamps, brow, grille with what stands behind it, badge, bumper, valance and chin
// with rods, lamps and tow ring, bonnet with scoop and locks.
// Borders: the seam to the fenders behind the cap (sides.js), the bonnet gap on both sides, body.lines.bonnetRear at the back (glass.js),
// the ends of the chin and the cheek at the front arch. Cap, chin and bonnet lie on the surfaces of body.js.
// The places of lamps, slots, bars, badge, rods and hoses were measured: rays through the same spot in two to five of the photos, good to
// about 5 mm. So change them only after a look at the photos.
'use strict';
const { spot } = require('../delorean/textures/sheet');
const { flat, fill, spline } = require('./panel');
const { normal, lit, weave, onNet, stand, turnedPart, screw } = require('./fittings');
const { horse } = require('./letters');
const S = require('../delorean/textures/shapes');
const { range, lerp, clamp, smooth, mix, unit, cross, sub, dot, len, Shape } = S;

const FRONT = [0, 0, -1], UP = [0, 1, 0];
const LAMP = [.612, .556, -2.115];
// The bars of the grille lie in two planes that meet in the middle like a very flat V and lean forward at the top.
const grille = (x, y) => -2.298 - .42 * (y - .571) + .165 * Math.abs(x);
// Opening for the lamp in the skin, from under the brow round the outer side to the strip under the grille: x, y.
const OPENING = [[.600, .656], [.630, .6565], [.658, .6565], [.684, .656], [.703, .652], [.717, .642], [.7265, .624], [.7315, .600], [.7318, .570], [.728, .540], [.720, .511], [.7105, .489], [.700, .4715], [.688, .459], [.672, .4515], [.650, .449], [.625, .449], [.600, .449]];
// Beside the grille the bowl stands free and ends in the plane of the bars.
const BOWL = [[.600, .449, -2.094], [.592, .464, -2.140], [.574, .4765, -2.159], [.555, .4895, -2.168], [.535, .5145, -2.177], [.5235, .545, -2.188], [.5205, .576, -2.201], [.527, .602, -2.215], [.546, .629, -2.229], [.572, .648, -2.238], [.600, .656, -2.242]];
// The two openings behind the lamp: x, y, radius of the corner. Behind them stands a honeycomb: its z at the inner end, and how it runs outwards.
const SLOTS = [
  { edge: [[.7515, .6215, .008], [.8505, .6230, .013], [.8595, .5695, .010], [.7560, .5605, .008]], mesh: [-2.0510, .84] },
  { edge: [[.7510, .5525, .007], [.8590, .5545, .008], [.8610, .4980, .010], [.7390, .4905, .013]], mesh: [-2.022, .86] }
];
// Strip of paint between grille and bumper: z of its upper edge (y .456) and of its foot (y .428) over x.
const stripTop = spline([[-.12, -2.208], [0, -2.227], [.124, -2.207], [.289, -2.172], [.472, -2.130], [.60, -2.0935]]);
const stripLow = spline([[-.12, -2.214], [0, -2.234], [.124, -2.213], [.289, -2.176], [.472, -2.132], [.60, -2.0905]]);

module.exports = body => {
  const { GAP, add, pair, uv, grid, along, hoodSkin, highX, hood, chin, cheek, seamZ, creaseY, lines: L, strip, net, turned, shifted } = body;
  const ROLL = .0014, half = GAP / 2 + ROLL, // a rolled edge stands out by its radius, so the panels end that much earlier
    mirrorOne = k => p => [k * p[0], p[1], p[2]];
  // In front of the bonnet's corner the line of the cap's crest passes into the line of the brow, 1 mm higher. Both skins, the front and the top
  // of the cap, are pulled to one common line there, or a step would show. At the seam the front skin ends 3 mm inside the crease, so it is
  // pulled out to it as well.
  const zOf = x => { let a = -2.279, b = -1.95; for (let k = 0; k < 44; k++) { const m = (a + b) / 2; if (body.crease(m)[0] < x) a = m; else b = m; } return (a + b) / 2; };
  const crestAt = x => { const c = body.crease(zOf(x)), k = 1 - smooth(.555, .68, x); if (!k) return c; const e = L.edge(x); return [x, lerp(c[1], e[1], k), lerp(c[2], e[2], k)]; }, pull = q => q[0] > .69 ? sub(body.crease(q[2]), q) : sub(crestAt(q[0]), q);
  const cap = (u, v) => { const p = body.cap(u, v), a = (1 - clamp(v / .45, 0, 1)) ** 2, d = a && pull(body.cap(u, 0)); return d ? p.map((x, k) => x + d[k] * a) : p; };
  const high = (z, t) => { const p = body.high(z, t), q = body.high(z, 0), d = z < -2.15 && pull(q); if (!d) return p; const a = 1 - smooth(0, .05, len(sub(p, q))); return p.map((x, k) => x + d[k] * a); };
  const onCrest = p => p[2] < -1.95 && len(sub(p.slice(0, 3), p[0] > .69 ? body.crease(p[2]) : crestAt(p[0]))) < 4e-6;
  // The coordinates of a surface for a place seen from the front.
  const inverse = (f, u0, v0, wide) => (x, y) => {
    let u = u0, v = v0;
    for (let k = 0; k < 60; k++) {
      const p = f(u, v), dx = x - p[0], dy = y - p[1]; if (Math.hypot(dx, dy) < 2e-8) break;
      const e = 1e-4 * wide, a = f(u + e, v), b = f(u, v + e), J = [(a[0] - p[0]) / e, (b[0] - p[0]) / e, (a[1] - p[1]) / e, (b[1] - p[1]) / e], D = J[0] * J[3] - J[1] * J[2];
      u += .8 * (dx * J[3] - dy * J[1]) / D; v += .8 * (J[0] * dy - J[2] * dx) / D;
    }
    return [u, v];
  };
  const onCap = inverse(cap, 2.5, .5, 1), onChin = inverse(chin, .45, .6, .2);
  const capZ = (x, y) => cap(...onCap(x, y))[2];

  // ---- chin: the valance lies over the spoiler. Where its edge runs, v over s: along the crease, and at the corner up to the end of the bumper ----
  const edgeLine = spline([[-.2, 1], [0, 1], [.40, 1], [.60, .98], [.70, .83], [.765, .63], [.83, .38], [.90, .14], [.96, .015], [1, .003]]);
  const foldAt = s => Math.max(.003, edgeLine(Math.abs(s))[0]), lap = s => 1 - smooth(.74, .93, Math.abs(s));
  // It stands off the spoiler by the thickness of its rolled edge, and it does so only near that edge.
  const valance = (s, v) => { const p = chin(s, v), k = .0075 * lap(s) * smooth(.55, 1, v / foldAt(s)), d = unit([p[0] * .9, 0, -1]); return [p[0] + d[0] * k, p[1], p[2] + d[2] * k]; };
  const valanceOut = p => [p[0] * 1.8, .1, -1];

  return detail => {
    const g = grid(detail), coarse = (a, b, c) => g.far ? c : g.near ? a : b, step = coarse(.02, .035, .07);
    const lathe = (rows, n, place) => S.lathe(rows, n).map(place), at = ([x, y, z]) => ([a, b, c]) => [x + b, y + c, z - a]; // a profile spun round an axle that looks forward
    const capOut = [.4, 0, -1];

    // ======== nose cap ========
    const openPath = S.curve(OPENING, coarse(4, 2, 1)), dense = l => l.flatMap((p, i) => { const q = l[(i + 1) % l.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / coarse(.012, .024, .06))); return range(n, k => mix(p, q, k / n)); }), slots = SLOTS.map(o => dense(S.rounded(o.edge, coarse(5, 2, 1))).map(([x, y]) => onCap(x, y)));
    const seamC = (() => { let z = -1.985; for (let k = 0; k < 9; k++) z = seamZ(creaseY(z)) - half; return z; })(), tip = -2.2768;
    const uAt = z => { const x = body.crease(z)[0]; let a = -.2, b = 5; for (let k = 0; k < 44; k++) { const m = (a + b) / 2; if (cap(m, 0)[0] > x) a = m; else b = m; } return (a + b) / 2; };
    const sorted = list => [...new Set(list.map(v => +v.toFixed(7)))].sort((a, b) => b - a), crest0 = sorted([...along(z => z, seamC, tip, step), ...g.zs.filter(z => z < seamC && z > tip)]), foot = .656, inX = .5395;
    const crest = crest0.map(z => [uAt(z), 0]), seamSide = along(v => { const e = Math.hypot(...sub(cap(.05, v), cap(0, v))) / .05; return [half / e, v]; }, 1, 0, coarse(.06, .2, .5));
    const low = [...along(x => onCap(x, .428), .60, .76, coarse(.02, .035, .08)), ...along(k => { const a = onCap(.76, .428); return [lerp(a[0], seamSide[0][0], k), lerp(a[1], 1, k)]; }, 0, 1, coarse(.1, .2, .34)).slice(1, -1)];
    const corner = S.rounded([[inX - .004, .700], [inX, foot, .0085], [.58, foot]], coarse(5, 3, 2)).slice(1, -1), innerEnd = [cap(...crest.at(-1)).slice(0, 2), ...corner].map(([x, y], i) => i ? onCap(x, y) : crest.at(-1)), lipLine = along(x => onCap(x, foot), corner.at(-1)[0], .600, coarse(.012, .024, .05)), openUV = openPath.map(([x, y]) => onCap(x, y)), on3 = list => list.map(p => cap(p[0], p[1]));
    const capLine = [...crest.slice(1), ...innerEnd.slice(1), ...lipLine.slice(1), ...openUV.slice(1), ...low, ...seamSide];
    const capU = along(u => u, 0, 5, coarse(.1, .2, .5)), capV = along(v => v, 0, 1, coarse(.05, .1, .2)), capShape = clean(fill(capLine, capU, capV, cap, { out: capOut, holes: slots })), capRim = rimOf(cap, capLine, capU, capV, capOut), slotRims = slots.map(o => rimOf(cap, o, capU, capV, capOut, true));
    add('CAP', pair(capShape), 'paint', uv.front);
    if (!g.far) {
      add('CAP_EDGE', pair(roll(capRim, on(on3(seamSide)), { r: .0014, steps: coarse(3, 2, 1), depth: .014 })), 'paint', uv.green);
      add('LAMP_EDGE', pair(roll(capRim, (l => (p, q) => l(p, q) && !(onCrest(p) && onCrest(q)))(on(on3([...innerEnd, ...lipLine, ...openUV]), .003)), { r: .0035, steps: coarse(4, 2, 1), depth: 0, more: e => [[e[0], e[1], e[2] + .010]] })), 'paint', uv.green);
    }
    // The top of the cap, from the crest back to the seam and in to the bonnet. Along the crest it takes every corner that the cap has there.
    const crestZ = sorted([seamC, tip, ...capRim.map(e => e[0]).filter(onCrest).map(p => p[0] > .69 ? p[2] : zOf(p[0])).filter(z => z > tip && z < seamC)]);
    const back = along(x => { const z = L.seamTop(x)[2] - half; return [z, highX(z, x)]; }, L.bonnetGap(L.seamTop(.546)[2])[0], .832, step); back[0][1] = 4;
    const round = back.at(-1); back.push(...along(k => mix(round, [seamC, 0], k), 0, 1, coarse(.1, .25, .5)).slice(1, -1));
    const inner4 = along(z => [z, 4], tip, back[0][0], step), topLine = [...back, ...crestZ.map(z => [z, 0]), ...along(t => [tip, t], 0, 4, coarse(.5, 1, 4)).slice(1), ...inner4.slice(1, -1)];
    const topShape = clean(fill(topLine, g.zs, g.t, high, { out: [1, .6, 0] })), onTop = list => list.map(([z, t]) => high(z, t));
    add('CAP_TOP', pair(topShape), 'paint', uv.top);
    if (!g.far) add('CAP_TOP_EDGE', pair(roll(rimOf(high, topLine, g.zs, g.t, [1, .6, 0]), ((side, front) => (p, q) => side(p, q) || front(p) && front(q))(on(onTop([...back, [seamC, 0]]), onTop(inner4)), p => Math.abs(p[2] - high(tip, 0)[2]) < 2e-4 && p[0] < high(tip, 0)[0] + 1e-5), { r: .0014, steps: coarse(3, 2, 1), depth: .014 })), 'paint', uv.green);
    // Dark strips under the gaps, or one would look through them at the road.
    add('SEAM_SHADE', pair(new Shape().add(
      S.sheet(along(v => { const a = cap(.10, v), b = L.seam(Math.max(.41, Math.min(.664, a[1]))); return [[a[0] - .018, a[1], a[2] + .012], [b[0] - .022, a[1], b[2] + .022]]; }, 0, 1, coarse(.1, .25, .5)), { out: [1, 0, -.5] }),
      S.sheet(back.map(([z, t]) => { const a = high(z - .014, Math.min(4, t)), b = high(z + .014, Math.min(4, t)); return [a, b].map(p => [p[0] - .004, p[1] - .020, p[2]]); }), { out: UP }))), 'black');

    // ---- slots: a rolled edge, walls straight into the car, a honeycomb at the end of them ----
    SLOTS.forEach((o, i) => {
      const zAt = x => o.mesh[0] + (x - .751) * o.mesh[1] + coarse(0, .014, .010), walls = [];
      add('SLOT' + i, pair(roll(slotRims[i], () => true, { r: g.far ? .0002 : .0022, steps: coarse(3, 2, 1), depth: 0, walls, more: e => [[e[0], e[1], Math.max(zAt(e[0]), e[2] + .003)]] })), 'paint', uv.green);
      const xs = walls.map(r => r.at(-1)[0]), ys = walls.map(r => r.at(-1)[1]), box = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const plane = S.frame([(box[0] + box[1]) / 2, (box[2] + box[3]) / 2, zAt((box[0] + box[1]) / 2) - .001], unit([1, 0, o.mesh[1]]), UP, unit([o.mesh[1], 0, -1])), w = (box[1] - box[0]) * Math.hypot(1, o.mesh[1]) / 2 + coarse(.002, 0, 0), h = (box[3] - box[2]) / 2 + .002;
      if (!g.far) add('SLOT_MESH' + i, pair(honeycomb(w, h, coarse(.0085, .0170), coarse(.0013, .0026), g.near).map(plane)), 'glossBlack');
      add('SLOT_BACK' + i, pair(S.sheet([-1, 1].map(b => [-1, 1].map(a => plane([a * (w + .004), b * (h + .004), g.far ? 0 : -.016]))), { out: [.5, 0, -1] })), 'dark');
    });

    // ======== lamps ========
    // The bowl is black. Its rim follows the opening in the skin, and beside the grille it stands free in front of the bars' ends.
    const skinRim = openPath.map(([x, y]) => { const [u, v] = onCap(x, y), p = cap(u, v), n = normal(cap, u, v, capOut); return p.map((q, k) => q - n[k] * .005); });
    const loop = [...skinRim, ...S.curve(BOWL, coarse(4, 2, 1)).slice(1, -1)], turnOf = p => Math.atan2(p[1] - LAMP[1], p[0] - LAMP[0]);
    const rimAt = a => { // where the rim is in a direction seen from the middle of the lamp
      for (let i = 0; i < loop.length; i++) { const p = loop[i], q = loop[(i + 1) % loop.length], b = turnOf(p); let c = turnOf(q), d = a; if (c > b + 1) c -= S.TAU; while (d > b + 1e-9) d -= S.TAU; while (d < c - S.TAU) d += S.TAU; if (d <= b + 1e-9 && d >= c - 1e-9) { const D = [Math.cos(a), Math.sin(a)], e = [q[0] - p[0], q[1] - p[1]], w = [LAMP[0] - p[0], LAMP[1] - p[1]], t = clamp((w[0] * D[1] - w[1] * D[0]) / (e[0] * D[1] - e[1] * D[0] || 1), 0, 1); return mix(p, q, t); } }
      return loop[0];
    };
    // Beside the grille the bowl opens forward of the lamp, on the outer side the lamp stands proud of the skin and the bowl goes in behind it.
    const nr = coarse(84, 48, 24), turns = range(nr, i => i / nr * S.TAU), rim = turns.map(rimAt), neck = z => .0902 - .085 * Math.max(0, z - LAMP[2] - .012);
    const seat = turns.map((a, i) => { const h = LAMP[2] + .012, d = rim[i][2] + .034 - h, z = h + (d + Math.sqrt(d * d + 2e-4)) / 2, r = neck(z); return [LAMP[0] + r * Math.cos(a), LAMP[1] + r * Math.sin(a), z]; });
    const deep = coarse(6, 3, 2), wall = range(deep + 1, k => rim.map((p, i) => { const t = k / deep, q = seat[i], f = t ** 1.7, b = 1 - (1 - t) ** 1.7; return [lerp(p[0], q[0], f), lerp(p[1], q[1], f), lerp(p[2], q[2], b)]; }));
    const toAxle = p => [LAMP[0] - p[0], LAMP[1] - p[1], -.06], fromAxle = p => [p[0] - LAMP[0], p[1] - LAMP[1], 0];
    add('LAMP_BOWL', pair(net(wall, toAxle, { closed: true })), 'black_paint');
    if (!g.far) { // its free side has a thickness and a back
      const free = range(nr, i => i).filter(i => rim[i][0] < .600), o = free.map(i => { const p = rim[i], d = unit(fromAxle(p)); return [p[0] + d[0] * .0028, p[1] + d[1] * .0028, p[2] + .001]; });
      add('LAMP_BOWL_BACK', pair(new Shape().add(S.sheet([o, free.map((i, k) => [o[k][0], o[k][1], -2.085])], { out: p => fromAxle(p) }), strip(free.map(i => rim[i]), o, FRONT))), 'black_paint');
    }
    const lamp = at(LAMP), nl = coarse(56, 36, 20), chrome = spot('chrome');
    add('LAMP_BUCKET', pair(lathe(coarse([.0030, -.011, -.05, -.10, -.175], [.0030, -.08, -.175], [-.011, -.175]).map(a => [a, neck(LAMP[2] - a) - .0006]), nl, lamp)), 'black_paint');
    add('LAMP_RING', pair(lathe(coarse([[.0029, .0898], [.0046, .0894], [.0060, .0884], [.0066, .0870], [.0062, .0857], [.0046, .0849], [.0020, .0845]], [[.0029, .0898], [.0062, .0880], [.0058, .0854], [.0020, .0845]], [[-.011, .0900], [.006, .0875], [.001, .0838]]), nl, lamp)), 'chrome', chrome);
    add('LAMP_GLASS', pair(lathe(coarse([[.0008, .0836], [.0070, .0780], [.0108, .0680], [.0136, .0540], [.0155, .0360], [.0164, .0180], [.0166, 0]], [[.0008, .0836], [.0095, .072], [.0145, .044], [.0166, 0]], [[.0008, .0836], [.013, .05], [.0166, 0]]), nl, lamp)), 'glass');
    add('LAMP_HOUSING', pair(lathe(coarse([[.0022, .0846], [.0006, .0835], [-.004, .0815], [-.010, .0795], [-.0155, .0745], [-.0160, .0700], [-.0160, 0]], [[.0006, .0835], [-.012, .078], [-.016, .070], [-.016, 0]], [[.0006, .0835], [-.014, .074], [-.014, 0]]), nl, lamp)), 'dash');
    lampInside(lamp);

    // ======== bonnet, its front edge is the brow: folded down and back ========
    const gx = z => L.bonnetGap(z)[0] - .0046, rear = x => L.bonnetRear(x) - ROLL, crown = (x, z) => [x, hood(z, x), z], browEnd = g.near ? [.5235, .5265, .5290, .5308] : [], brow = [...browEnd.map(x => -x).reverse(), ...along(x => x, -.520, .520, step), ...browEnd]; brow.push(.532); brow.unshift(-.532);
    const zEnd = rear(.648), side = [-2.268, ...g.zs.filter(z => z > -2.262 && z < zEnd - .006), zEnd].map(z => [gx(z), z]), bonnet = [...brow.map(x => [x, L.edge(x)[2]]), ...side, ...along(x => [x, rear(x)], .645, -.645, step), ...side.map(([x, z]) => [-x, z]).reverse()];
    const hoodShape = clean(hoodSkin(bonnet, g)), browLine = on(brow.map(x => crown(x, L.edge(x)[2])));
    add('BONNET', hoodShape, 'paint', uv.hood);
    if (!g.far) add('BONNET_EDGE', roll(hoodShape, (p, q) => !browLine(p, q), { r: .0014, steps: coarse(3, 2, 1), depth: .016 }), 'paint', uv.green);
    const fold = coarse([[0, 0], [.0035, -.0014], [.0100, -.0010], [.0145, .0006], [.0168, .0042], [.0172, .0090], [.0172, .034]], [[0, 0], [.010, -.001], [.0168, .0042], [.0172, .034]], [[0, 0], [.0165, .004], [.0165, .034]]);
    const browXs = border(hoodShape).filter(e => browLine(...e)).flat().sort((a, b) => a[0] - b[0]).filter((p, i, a) => !i || p[0] - a[i - 1][0] > 1e-6);
    const short = x => 1 - .5 * (1 - Math.sqrt(1 - clamp((Math.abs(x) - .5215) / .0106, 0, 1) ** 2)); // the lower corners are round
    const browRows = litRows(browXs.map(([x, y, z]) => fold.map(([d, b]) => [x, y - d * short(x), z + b])), [0, -.6, -1]).map((r, i) => [browXs[i], ...r.slice(1)]), brow3 = weave(browRows);
    add('BROW', brow3, 'paint', uv.front);
    if (!g.far) { const walls = [], end = roll(brow3, (p, q) => p[0] > .5319 && q[0] > .5319 && Math.max(p[2], q[2]) < browXs.at(-1)[2] + .012, { r: ROLL, steps: coarse(3, 2), depth: 0, walls }), ring = walls.map(r => r.at(-1).slice(0, 3)); if (ring[0][1] < ring.at(-1)[1]) ring.reverse(); add('BROW_END', pair(end.add(flat([...ring, [ring[0][0], ring[0][1] - .001, ring.at(-1)[2]]], [1, 0, 0]))), 'paint', uv.green); }
    add('BONNET_SHADE', pair(new Shape().add(S.sheet([.6600, .6735].map(y => [[.520, y, -2.2610], [.5345, y, -2.2610], [.556, y, -2.2420]]), { out: FRONT }), S.sheet(along(z => [[gx(z) + .022, hood(z, gx(z)) - .022, z], [gx(z) - .018, hood(z, gx(z)) - .022, z]], -2.255, -.63, step), { out: UP }))), 'black');
    // Two flat round locks. They read the paint sheet of the bonnet, so the left one is red where the stripe runs over it.
    for (const [n, k] of [['LEFT', 1], ['RIGHT', -1]]) {
      const x = .382 * k, z = -2.025, N = normal((a, b) => crown(a, b), x, z, UP), o = crown(x, z), rows = coarse([[-.002, .0285], [.0012, .0282], [.0026, .0268], [.0034, .0235], [.0038, .0160], [.0040, 0]], [[-.002, .0285], [.0022, .0274], [.0038, .016], [.004, 0]], [[-.002, .0285], [.0035, .024], [.0035, 0]]);
      add('HOODLOCK_' + n, turnedPart(o, N, rows, coarse(32, 16, 8)), 'paint', uv.hood);
      if (g.near) { // a small dark slot for the key in the middle
        const put = stand(o.map((v, i) => v + N[i] * .0036), N);
        add('HOODLOCK_KEY_' + n, new Shape().add(S.box(.009, .0022, .0014, { place: put })), 'glossBlack');
      }
    }
    scoop();

    // ======== grille ========
    const bowlLeft = y => { let x = 9; for (let i = 0; i + 1 < BOWL.length; i++) { const [a, b] = [BOWL[i], BOWL[i + 1]]; if (y >= Math.min(a[1], b[1]) && y <= Math.max(a[1], b[1])) x = Math.min(x, lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1] || 1))); } return x === 9 ? .575 : x; };
    const endAt = y => Math.min(.5455, bowlLeft(y) - .005), bars = coarse(11, 11, 6), barY = range(bars, i => .479 + i * .168 / (bars - 1));
    const section = coarse([[.0017, .0005], [.0017, .016], [-.0017, .016], [-.0017, .0005], [0, -.0016]], [[.0018, 0], [.0018, .014], [-.0018, .014], [-.0018, 0]], [[.0035, 0], [0, .012], [-.0035, 0]]);
    // A bar is one straight piece on each side, cut to a mitre in the middle.
    add('GRILLE_BARS', new Shape().add(...barY.map(y => S.loft([-endAt(y), -.28, 0, .28, endAt(y)].map(x => section.map(([a, b]) => [x, y + a, grille(x, y) + b]))))), 'iron'); // black paint on black was one dark hole in the game
    const lean = (x, y0, y1, w, from, to) => S.loft([y0, y1].map(y => [[x - w, y, grille(x - w, y) + from], [x + w, y, grille(x + w, y) + from], [x + w, y, grille(x + w, y) + to], [x - w, y, grille(x - w, y) + to]]));
    if (!g.far) add('GRILLE_UPRIGHTS', pair(new Shape().add(...[.098, .197, .297, .398, .498].map(x => lean(x, .474, .652, .0008, .0040, .0080)), lean(.0275, .474, .652, .0008, .0040, .0080))), 'iron');
    // The frame round the bars: a lath on top and one below, and an upright piece where the bars end above the bowl.
    const lath = (y, h, d) => S.loft([-.5475, 0, .5475].map(x => [[x, y - h, grille(x, y - h) + .002], [x, y + h, grille(x, y + h) + .002], [x, y + h, grille(x, y + h) + d], [x, y - h, grille(x, y - h) + d]]));
    add('GRILLE_FRAME', new Shape().add(lath(.6545, .0065, .020), S.loft([-.553, 0, .553].map(x => [[x, .4685, grille(x, .4685) + .002], [x, .4735, grille(x, .4735) + .002], [x, .4735, grille(x, .4735) + .030], [x, .4685, grille(x, .4685) + .034]]))), 'black_paint');
    if (g.near) add('GRILLE_SCREWS', new Shape().add(...pair(new Shape().add(...[.079, .5150].map(x => screw([x, .6545, grille(x, .6545) + .0021], [0, -.39, -.92], .0042, 12))))), 'steel');
    behindGrille();
    badge();

    // ======== strip of paint between grille and bumper ========
    // At its ends it takes the corners and the normals of the cap, so nobody sees where one piece ends.
    const capEnd = capRim.flat().filter(p => Math.abs(p[0] - .60) < 2e-5 && p[1] < .4492 && p[1] > .4278).sort((a, b) => b[1] - a[1]).filter((p, i, a) => !i || a[i - 1][1] - p[1] > 1e-6), ts = capEnd.map(p => (.449 - p[1]) / .021);
    const sx = along(x => x, -.60, .60, coarse(.03, .06, .15)), yTop = x => lerp(.456, .449, smooth(.44, .60, Math.abs(x))), stripAt = (x, t) => { const u = Math.abs(x), k = smooth(.55, .60, u), y = lerp(yTop(x), .428, t); return [x, y, lerp(stripTop(Math.min(.6, u))[0], stripLow(Math.min(.6, u))[0], t) * (1 - k) + k * capZ(Math.max(.58, u), y) - .0056 * t * (1 - t) * (1 - k)]; };
    const stripRows = sx.map((x, i) => i === 0 || i === sx.length - 1 ? capEnd.map(p => [Math.sign(x) * p[0], p[1], p[2], Math.sign(x) * p[3], p[4], p[5]]) : ts.map(t => lit(stripAt(x, t), normal(stripAt, x, t, FRONT))));
    add('NOSE_STRIP', weave(stripRows), 'paint', uv.front);
    add('NOSE_STRIP_TOP', net(stripRows.map(([[x, y, z]]) => [[x, y, z], [x, y + .0016, z + .0016], [x, y + .0022, z + .005], [x, y + .0024, z + .045]]), p => [0, 1, -.35]), 'paint', uv.green);

    bumper();
    chinParts();

    // ---------------------------------------------------------------------------------------------------------------------------------
    // What one sees through the lens: round and square mirrors, small light chips in them, two little projectors below. The mirrors shine
    // less than the chips, so a lit lamp keeps its drawing.
    function lampInside(put) {
      const floor = -.0158, dish = (x, y, R, d, n) => S.lathe(range(5, i => { const a = i / 4; return [floor + .013 - d * (1 - (1 - a) ** 2), Math.max(0, R * (1 - a))]; }), n).map(([a, b, c]) => put([a, x + b, y + c]));
      const collar = (x, y, R, n) => S.lathe([[floor, R + .0022], [floor + .0128, R + .0020], [floor + .0142, R + .0008], [floor + .013, R]], n).map(([a, b, c]) => put([a, x + b, y + c]));
      const square = (x, y, w, h, r) => { const at = (k, a) => S.roundRect(w * k, h * k, r * k, coarse(4, 2, 1)).map(([p, q]) => put([a, x + p, y + q])); return { walls: S.loft([at(1, floor + .013), at(.86, floor + .006), at(.62, floor + .0022)], { caps: [false, false] }), floor: flat(at(.62, floor + .0022), FRONT), collar: [at(1.10, floor), at(1.08, floor + .0135), at(1, floor + .013)] }; };
      const box = (x, y, w, h, a, d) => S.box(w, h, d, { place: ([p, q, r]) => put([a + r, x + p, y + q]) }), chip = (x, y, r, a) => S.lathe([[a, r], [a + r * .55, r * .82], [a + r * .85, r * .4], [a + r * .9, 0]], coarse(20, 8, 5)).map(([c, p, q]) => put([c, x + p, y + q]));
      const facing = s => s.facing(p => FRONT), n = coarse(28, 14, 7);
      if (g.far) { // one bright cross and a ring say enough from there
        add('LAMP_LED', pair(facing(new Shape().add(dish(0, .038, .026, .009, 8), ...[-1, 1].map(k => square(k * .044, -.002, .034, .040, .006).floor)))), 'lens', null, { lamp: 'head' });
        return;
      }
      const tiles = [-1, 1].map(k => square(k * .0455, -.002, .036, .043, .007));
      add('LAMP_MIRROR', pair(new Shape().add(facing(dish(0, .0400, .0265, .0105, n)), ...tiles.flatMap(t => [t.walls.facing(p => FRONT), t.floor]), facing(dish(-.0165, -.0445, .0125, .006, coarse(18, 10))), facing(dish(.0165, -.0445, .0125, .006, coarse(18, 10))))), 'chrome', chrome);
      add('LAMP_COLLAR', pair(new Shape().add(collar(0, .0400, .0265, n), ...[-1, 1].map(k => collar(k * .0165, -.0445, .0125, coarse(18, 10))), ...tiles.map(t => S.loft(t.collar, { caps: [false, false] })))), 'polish');
      add('LAMP_LED', pair(new Shape().add(chip(0, .0400, .0180, floor + .004), ...[-1, 1].flatMap(k => [chip(k * .0455, .0084, .0100, floor + .0022), chip(k * .0455, -.0124, .0100, floor + .0022), chip(k * .0165, -.0445, .0096, floor + .0072)]))), 'lens', null, { lamp: 'head' });
      // Ribs between the mirrors and a ring round all of them: the cross that one sees in the unlit lamp.
      add('LAMP_RIBS', pair(new Shape().add(box(0, -.0085, .012, .040, floor + .006, .012), box(0, -.024, .060, .0050, floor + .005, .010), box(0, .0065, .050, .0035, floor + .005, .010), S.lathe([[floor, .0775], [floor + .0050, .0765], [floor + .0062, .0750], [floor + .0058, .0735], [floor, .0725]], coarse(56, 24)).map(([a, b, c]) => put([a, b, c])))), 'polish');
    }

    // Scoop: low and wide, sides leaning in, open in front with a rolled lip. The mouth leans back, its top stands 4 cm behind its foot.
    function scoop() {
      const topY = spline([[-1.62, .930], [-1.535, .934], [-1.39, .942], [-1.23, .945], [-1.06, .938], [-.97, .9265], [-.89, .9135], [-.84, .9075]]), end = -.845, W = .2375;
      const foot = z => lerp(.270, .255, clamp((z + 1.58) / .66, 0, 1)), rise = z => Math.max(0, topY(z)[0] - hood(z, .235)) * (1 - smooth(-.93, end, z));
      const nTop = coarse(9, 6, 3), nBend = coarse(5, 4, 2), nSide = coarse(4, 3, 2), zs = [...along(z => z, -1.545, end, coarse(.024, .044, .10)), end + .008]; // the last row dives under the bonnet, so the tail ends in a clean line
      // Half a cross section at z: from the middle over the bend to the foot. h 0..1 is the height, used for the lean of the mouth.
      const sect = (z, off) => {
        const H = z > end ? -.0025 : Math.max(.0028, rise(z) - off), // 3 mm at least: closer to the bonnet the two would flicker in the game
           F = foot(z) - off * 1.05, T = lerp(F - .004, W - off * .9, clamp(H / .05, 0, 1)), r = Math.max(.0002, Math.min(.016, H * .42)), base = hood(z, T), out = [];
        const lid = x => base + H + .0055 * (1 - (x / W) ** 2) * clamp(H / .05, 0, 1), a = [T, lid(T)], b = [F, hood(z, F) - .0015], d = unit([b[0] - a[0], b[1] - a[1], 0]);
        const P = [T - r, lid(T - r)], Q = [a[0] + d[0] * r, a[1] + d[1] * r];
        for (let i = 0; i < nTop; i++) { const x = (T - r) * i / nTop; out.push([x, lid(x)]); }
        for (let i = 0; i <= nBend; i++) { const t = i / nBend; out.push([0, 1].map(k => (1 - t) ** 2 * P[k] + 2 * t * (1 - t) * a[k] + t * t * Q[k])); }
        for (let i = 1; i <= nSide; i++) out.push(mix(Q, b, i / nSide));
        return out.map(p => [p[0], p[1], clamp((p[1] - b[1]) / Math.max(1e-6, a[1] - b[1]), 0, 1)]);
      };
      const whole = (z, off, lean) => { const h = sect(z, off), row = h.map(([x, y, t]) => [x, y, z + lean * (1 - t)]); return [...row.slice(1).reverse().map(([x, y, q]) => [-x, y, q]), ...row]; };
      const lean = z => -.040 * (1 - smooth(-1.545, -1.25, z)), outer = zs.map(z => whole(z, 0, lean(z))), T = .0095; // sheet and lip together are a finger thick
      const away = p => [p[0] * 2.4, p[1] - .82, 0], inside = p => [-p[0] * 2.4, .82 - p[1], 0];
      add('SCOOP', net(outer, p => [p[0] * .3, 1, 0]), 'paint', uv.black);
      const front = lerp(-1.545, 0, 0), bulge = coarse([[0, 0], [.0012, -.0030], [.0040, -.0046], [.0070, -.0036], [.0095, 0]], [[0, 0], [.0045, -.0045], [.0095, 0]], [[0, 0], [.0095, 0]]);
      add('SCOOP_LIP', net(bulge.map(([off, dz]) => whole(front, off, lean(front)).map(([x, y, z]) => [x, y, z + dz])), p => [0, 0, -1]), 'paint', uv.black);
      if (g.near) add('SCOOP_LIP_BACK', net([whole(front, T, lean(front)), whole(front + .012, T + .0045, lean(front + .012))], p => inside(p)), 'black_paint');
      const deep = zs.filter(z => z < -1.30), s0 = g.near ? .012 : 0, t0 = g.near ? T + .0045 : T, inner = [front + s0, ...deep.slice(1)].map(z => whole(z, t0, lean(z)));
      add('SCOOP_INSIDE', net(inner, inside), 'black');
      // In front its floor is the bonnet itself, further in a dull black plate, so that no sky shines up from the bottom of a dark hole.
      const zb = deep.at(-1), last = inner.at(-1), mid = last.length >> 1, base = last.map(([x]) => [x, hood(zb, x) - .001, zb]);
      add('SCOOP_BACK', S.sheet([last, base], { out: FRONT }), 'dark');
      const fx = z => sect(z, t0).at(-1)[0] - .0006, floorZ = [front + .006, ...deep.slice(1)];
      add('SCOOP_FLOOR', S.sheet(floorZ.map(z => [-1, -.5, 0, .5, 1].map(k => [k * fx(z), hood(z, k * fx(z)) + .0015, z])), { out: UP }), 'black');
      if (!g.far) {
        // In the lower corners of the mouth stand two flat rams with an upright front, and from the inner end of each a small wedge runs out
        // forward to the middle.
        const y = (x, z, h) => [x, hood(z, x) + h, z], a = (h, d = 0) => y(.1280, -1.6470 + d, h), b = (h, d = 0) => y(.2620, -1.6260 + d, h * .85), A = y(.1240, -1.5980, .0150), A0 = y(.1240, -1.5980, -.002), B2 = y(.2620, -1.5880, .0120), B0 = y(.2620, -1.5880, -.002), T = y(.0320, -1.7050, .0003), M = y(.1600, -1.7050, .0003);
        const bend = [[0, .0135], [.0006, .0152], [.0022, .0160]].map(([d, h]) => [a(h, d), b(h, d)]), K = mix(bend[1][0], bend[1][1], .10), K0 = mix(a(-.002), b(-.002), .22);
        const wedge = new Shape().add(S.sheet([[a(-.002), b(-.002)], ...bend, [A, B2]], { out: [0, 1, -1] }), new Shape().quad(b(-.002), bend[2][1], B2, B0).facing([1, 0, 0]), new Shape().quad(A, B2, B0, A0).facing([0, 0, 1]),
          new Shape().tri(T, M, K).facing([0, 1, -.3]), new Shape().tri(M, K0, K).facing([1, .2, -.3]), new Shape().tri(T, K, A).facing([-.3, 1, .2]), new Shape().tri(T, A, A0).facing([-1, .2, 1]));
        add('SCOOP_RAM', pair(wedge), 'paint', uv.black);
      }
    }

    // Radiator, oil cooler hoses, latch and the dark box round them. One sees them only dimly between the bars.
    function behindGrille() {
      const zr = -2.036, R = .372, y0 = .474, y1 = .652, box = (w, h, d, x, y, z, r = .003) => S.box(w, h, d, { bevel: g.near ? r : 0, place: S.move(x, y, z) });
      const roofRow = x => [((e, k) => [x, e[1] - .0166 * k, e[2] + (x === 0 ? .026 : .030)])(L.edge(Math.min(.528, Math.abs(x))), 1), [x, .663, grille(x, .661) + .022], [x, .668, -2.20 + .10 * Math.abs(x)], [x, .672, -2.02]], floorRow = x => [[x, .4690, grille(x, .469) + .030], [x, .4635, Math.max(-2.12, grille(x, .469) + .05)], [x, .4600, -2.02]];
      const xs = along(x => x, -.560, .560, coarse(.08, .14, .28));
      add('GRILLE_BOX', new Shape().add(S.sheet(xs.map(roofRow), { out: [0, -1, 0] }), S.sheet(xs.map(floorRow), { out: UP }), ...pair(S.sheet([.455, .56, .675].map(y => [[.5215, y, -2.17], [.505, y, -2.09], [.46, y, -2.022]]), { out: [-1, 0, -.3] })), S.sheet([.455, .675].map(y => [-.47, 0, .47].map(x => [x, y, -2.024])), { out: FRONT }), ...pair(S.sheet([.453, .52].map(y => [[.455, y, -2.040], [.598, y, -2.046]]), { out: FRONT }))), 'black');
      if (g.far) return;
      // The core: upright tubes with fins between them, a tank on each side, a frame above.
      const n = coarse(56, 18), core = new Shape(), wx = 2 * R / n;
      for (let i = 0; i < n; i++) { const x = -R + (i + .5) * wx, w = wx * .28; core.add(S.sheet([y0, y1].map(y => [[x - w, y, zr + .006], [x - w * .5, y, zr], [x + w * .5, y, zr], [x + w, y, zr + .006]]), { out: FRONT })); }
      add('RADIATOR_TUBES', core, 'dash');
      add('RADIATOR_FINS', S.sheet(range(coarse(45, 9), i => { const y = lerp(y0, y1, i / coarse(44, 8)); return [[-R, y, zr + (i % 2 ? .009 : .005)], [R, y, zr + (i % 2 ? .009 : .005)]]; }), { out: FRONT }), 'black');
      add('RADIATOR_FRAME', new Shape().add(...pair(box(.034, .186, .050, R + .018, .563, zr + .010, .006)), box(2 * R, .014, .034, 0, y1 + .006, zr + .006), box(2 * R, .012, .034, 0, y0 - .005, zr + .006)), 'dash');
      // Two braided hoses with their unions: a long one hangs in a bow from side to side, a short one runs beside it.
      const hose = (points, r) => { // near: two sets of threads wind round it against each other
        if (!g.near) return S.tube(S.curve(points, 4), r, { seg: 6 });
        const path = S.curve(points, 22), seg = 16, rows = path.map((p, i) => { const t = unit(sub(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)])), a = unit(cross(t, [.2, .3, -1])), b = cross(t, a); return range(seg, k => { const w = k / seg * S.TAU, q = r * (1 + .10 * Math.max(Math.cos(4 * w + i * 1.35), Math.cos(4 * w - i * 1.35)) - .05); return p.map((v, j) => v + q * (Math.cos(w) * a[j] + Math.sin(w) * b[j])); }); });
        const mids = path; return net(rows.map(r => r), (p => { let m = mids[0], d = 9; for (const c of mids) { const e = len(sub(p, c)); if (e < d) { d = e; m = c; } } return sub(p, m); }), { closed: true });
      };
      const A = [[-.345, .575, -2.092], [-.316, .527, -2.108], [-.262, .492, -2.112], [-.205, .4745, -2.114], [-.100, .4720, -2.122], [-.017, .4800, -2.126], [.060, .515, -2.118], [.130, .560, -2.104], [.176, .592, -2.090], [.228, .628, -2.070]], B2 = [[-.075, .4745, -2.150], [-.033, .490, -2.146], [.010, .540, -2.130], [.042, .582, -2.108], [.072, .624, -2.080]];
      add('HOSES', new Shape().add(hose(A, .0085), hose(B2, .0080)), 'black');
      const union = (p, d, r) => turnedPart(p, unit(d), [[0, r * .8], [.001, r * 1.25], [.013, r * 1.25], [.015, r], [.024, r], [.025, 0]], 6).facing(q => sub(q, p));
      if (g.near) add('HOSE_UNIONS', new Shape().add(union(A[0], [-.4, .9, .3], .010), union(A.at(-1), [.7, .6, .3], .010), union(B2.at(-1), [.4, .8, .4], .0095), union([.300, .600, -2.070], [0, 0, -1], .010), union([.300, .560, -2.070], [0, 0, -1], .008)), 'steel');
      // The support in front of the radiator with the bonnet latch.
      add('FRONT_SUPPORT', new Shape().add(S.tube([[-.47, .652, -2.085], [-.20, .6600, -2.105], [.20, .6600, -2.105], [.47, .652, -2.085]], .0095, { seg: coarse(8, 5) }), ...pair(S.tube([[.415, .47, -2.075], [.425, .655, -2.085]], .008, { seg: coarse(8, 5) })), box(.050, .060, .006, 0, .632, -2.125, .002), box(.012, .040, .018, .012, .615, -2.134, .002)), 'shell');
    }

    // The badge: a frame in two steps, a dark bed, a bright bar with the three colours, and the running horse in relief across it.
    function badge() {
      const W = .0465, H = .1130, tilt = Math.atan(.42), lie = S.frame([0, .5705, grille(0, .5705) - .0005], [1, 0, 0], [0, Math.cos(tilt), -Math.sin(tilt)], [0, -Math.sin(tilt), -Math.cos(tilt)]);
      const ring = (w, h, rows) => S.loft(rows.map(([i, z]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => lie([a * (w / 2 - i), b * (h / 2 - i), z]))), { caps: [false, false] }), slab = (w, h, z0, d, x = 0, r = .0006) => S.box(w, h, d, { bevel: g.near ? r : 0, place: ([a, b, c]) => lie([a + x, b, z0 + d / 2 + c]) });
      add('BADGE_FRAME', new Shape().add(ring(W, H, coarse([[0, 0], [0, .0060], [.0009, .0070], [.0030, .0070], [.0036, .0063], [.0036, .0050], [.0050, .0050], [.0050, .0058], [.0056, .0062], [.0064, .0058], [.0066, .0010]], [[0, 0], [0, .0062], [.0008, .0070], [.0036, .0070], [.0040, .0052], [.0062, .0052], [.0066, .001]], [[0, 0], [0, .007], [.006, .007], [.006, .001]]))), 'chrome', chrome);
      add('BADGE_BED', slab(W - .002, H - .002, -.004, .0060, 0, .0004), 'shell');
      add('BADGE_BAR', slab(.0218, .0765, .0018, .0038), 'alloy');
      const stripe = (x, w, name, colour) => add(name, slab(w, .0700, .0050, .0010, x, .0002), colour);
      stripe(-.0062, .0050, 'BADGE_RED', 'vermilion'); stripe(.0062, .0050, 'BADGE_BLUE', 'blueWire');
      const mark = { w: .1050, thick: .0062, from: .0080 };
      if (g.far) return;
      add('BADGE_HORSE', relief(horse({ width: mark.w, detail })[0].outer, mark.thick, coarse(.0022, .0060), p => lie([p[0] + .0040, p[1] + .001, p[2] + mark.from]), -.0050), 'polish');
      // It is held by two studs that one sees from the side.
      add('BADGE_STUDS', new Shape().add(...[-.010, .016].map(x => slab(.004, .004, .0055, .0032, x, .0003))), 'polish');
    }

    // ---- bumper: a slim blade. Its top runs back to the strip, its front leans, its foot is rolled under ----
    function bumper() {
      const green = x => { const u = Math.abs(x); return u <= .60 ? stripLow(u)[0] : capZ(Math.min(.862, u), .4295); }, ss = [...along(s => s, -8.3, 8.3, coarse(.14, .28, .7))], tail = coarse([.2, .38, .54, .68, .79, .88, .945, .98, .9985], [.4, .7, .9, .99], [.9]).map(t => 8.3 + .7 * t);
      const list = [...tail.map(s => -s).reverse(), ...ss, ...tail], face = coarse([[-.006, .985], [.006, .93], [.0155, .80], [.0235, .58], [.0295, .30], [.0328, 0], [.0336, -.30], [.0315, -.56], [.0265, -.77], [.0190, -.91], [.0090, -.985], [-.002, -1]], [[-.004, .98], [.014, .83], [.027, .42], [.0334, -.15], [.0300, -.65], [.016, -.95], [-.002, -1]], [[0, .97], [.028, .4], [.030, -.55], [0, -1]]);
      // How far the skin lies behind the rail: at the corner the nearest rib of the cap, in the middle the strip.
      const ribs = range(coarse(121, 61, 31), i => { const [x, , z] = cap(3 - 3 * i / coarse(120, 60, 30), 1.02); return [x, z]; }), gapAt = (b, u) => {
        if (u > 5.6) { let best = 9, k = 0; for (let i = 0; i + 1 < ribs.length; i++) for (const t of [0, .25, .5, .75]) { const d = [b.at[0] - lerp(ribs[i][0], ribs[i + 1][0], t), b.at[2] - lerp(ribs[i][1], ribs[i + 1][1], t)].map((v, j) => j ? v : v * Math.sign(b.at[0]) * Math.sign(b.at[0])), o = [Math.abs(b.out[0]), b.out[2]], q = [Math.abs(b.at[0]) - lerp(ribs[i][0], ribs[i + 1][0], t), d[1]], w = q[0] * o[0] + q[1] * o[1], e = Math.hypot(q[0] - o[0] * w, q[1] - o[1] * w); if (e < best) { best = e; k = w; } } return k; }
        let lo = -.02, hi = .14; for (let i = 0; i < 24; i++) { const t = (lo + hi) / 2, x = b.at[0] - b.out[0] * t, z = b.at[2] - b.out[2] * t; if (z > green(x)) hi = t; else lo = t; } return lo;
      };
      const rows = list.map(s => {
        const b = L.bumper(s), u = Math.abs(s), k = u > 8.3 ? Math.sqrt(Math.max(.003, 1 - ((u - 8.3) / .7) ** 2)) : 1, h = .030 * (1 - .30 * smooth(7.4, 9, u)) * lerp(.12, 1, k), y = b.at[1] - lerp(.008, .003, smooth(6, 9, u)), P = (d, e) => [b.at[0] + b.out[0] * d, y + e * h, b.at[2] + b.out[2] * d];
        const D = gapAt(b, u);
        const f = face.map(([d, e], i) => [Math.max(d * k + (1 - k) * -D, -D - .002 + (i < 5 ? i * .0004 : 0)), e]), a = -D - .004; // tucked a little behind the paint
        return [P(a, .955), ...(g.far ? [] : [P(lerp(a, f[0][0], .4), .985), P(lerp(a, f[0][0], .75), 1)]), ...f.map(([d, e]) => P(d, e)), P(Math.max(a, -.010), -.90)];
      });
      add('BUMPER', outward(net(rows, (m => p => sub(p, m.get(p[0].toFixed(6) + p[1].toFixed(6) + p[2].toFixed(6))))(new Map(rows.flatMap((r, i) => { const b = L.bumper(list[i]), ds = r.map(p => (p[0] - b.at[0]) * b.out[0] + (p[2] - b.at[2]) * b.out[2]), ys = r.map(p => p[1]), d = (Math.min(...ds) + Math.max(...ds)) / 2, c = [b.at[0] + b.out[0] * d, (Math.min(...ys) + Math.max(...ys)) / 2, b.at[2] + b.out[2] * d]; return r.map(p => [p[0].toFixed(6) + p[1].toFixed(6) + p[2].toFixed(6), c]); }))))), 'chrome', chrome);
      add('BUMPER_END', pair(flat(rows.at(-1), [1, 0, .3])), 'chrome', chrome);
      // Round bolt heads on the lower half, two on each side of the middle and one at the corner.
      if (!g.far) add('BUMPER_BOLTS', pair(new Shape().add(...[[2.4, -.52], [4.72, -.52], [6.55, -.50]].map(([s, e]) => { const b = L.bumper(s), y = b.at[1] - .008 + e * .030, d = .0316, n = unit([b.out[0], -.42, b.out[2]]); return turnedPart([b.at[0] + b.out[0] * (d - .0014), y, b.at[2] + b.out[2] * (d - .0014)], n, coarse([[0, .0085], [.0016, .0084], [.0034, .0074], [.0046, .0052], [.0051, .0025], [.0052, 0]], [[0, .0085], [.0032, .0074], [.0052, 0]]), coarse(16, 8)); }))), 'polish');
      if (g.far) return;
      // The small horse in its corral lies on the slope of the bumper's top, in the middle.
      const c = [0, .4288, -2.300], n = unit([0, .78, -.62]), put = stand(c, n), oval = (w, h, z) => S.roundRect(w, h, h * .42, coarse(4, 2)).map(([a, b]) => put([a, b, z]));
      add('BUMPER_EMBLEM', new Shape().add(S.loft([oval(.042, .021, -.003), oval(.042, .021, .0022), oval(.0406, .0196, .0030), oval(.0376, .0166, .0030), oval(.0366, .0156, .0018)], { caps: [false, true] })), 'polish');
      if (g.near) add('BUMPER_EMBLEM_HORSE', relief(horse({ width: .034, detail: 'mid' })[0].outer, .0016, .0016, p => put([p[0], p[1], p[2] + .0018]), 0), 'chrome', chrome);
    }

    // ---- valance, spoiler, slot, rods, amber lamps, tow ring ----
    function chinParts() {
      const cs = along(s => s, -1, 1, coarse(.0167, .025, .0625)), vs = coarse([.05, .12, .2, .3, .4, .5, .6, .7, .78, .85, .91, .96], [.08, .2, .35, .5, .65, .8, .92], [.25, .5, .75]);
      // Valance: v runs from the slot to its own rolled edge. Cut out of the surface, because the amber lamps need a hole in it.
      const skin = (s, w) => valance(s, w * foldAt(s)), hole = k => { const c = [.6790, .3370]; return S.circle(1, coarse(40, 18, 8)).map(([a, b]) => { const [s, v] = onChin(c[0] + .0365 * a, c[1] + .0225 * b); return [k * s, v / foldAt(s)]; }); };
      const outline = [...cs.map(s => [s, 0]), ...vs.map(w => [1, w]), ...cs.slice().reverse().map(s => [s, 1]), ...vs.slice().reverse().map(w => [-1, w])], holes = [hole(1), hole(-1)];
      const valanceShape = clean(fill(outline, cs.slice(1, -1), vs, skin, { out: valanceOut, holes })); add('VALANCE', valanceShape, 'paint', uv.front);
      const under = cs.filter(s => Math.abs(s) < .955).map(s => skin(s, 1));
      add('VALANCE_EDGE', roll(rimOf(skin, outline, cs.slice(1, -1), vs, valanceOut), on(under), { r: .0030, turn: 100, steps: coarse(4, 2, 1), depth: .007 }), 'paint', uv.green);
      // Upper edge: rolled into a shelf that runs back under the bumper, the bright line above the slot.
      const deepEnd = x => S.lerp(-1.80, -1.858, smooth(.60, .75, Math.abs(x))), shelfRows = cs.filter(s => Math.abs(s) < .985).map(s => {
        const p = skin(s, 0), d = unit([p[0] * .9, 0, -1]), room = clamp((deepEnd(p[0]) - p[2]) / .30, .05, 1), m = (b, y) => [p[0] - d[0] * b * room, p[1] + y * room, p[2] - d[2] * b * room];
        return { green: [p, m(.0012, .0026), m(.0040, .0044), m(.0085, .0050), m(.052, .0020)], back: [m(.052, .0020), m(.056, -.012), m(.150, -.010), m(.165, .030), m(.165, .128 / room)].map((q, i) => i < 4 ? q : [q[0], .4335, q[2]]), x: p[0] };
      });
      add('VALANCE_SHELF', net(shelfRows.map(r => r.green), p => [0, 1, -.4]), 'paint', uv.green);
      // The dark duct behind the slot, closed above by the bumper's top. Thin upright plates stand in it.
      add('CHIN_SLOT', outward(new Shape().add(net(shelfRows.map(r => r.back), p => [0, .7, -.6]), net(shelfRows.map(r => { const q = r.back.at(-1); return [q, [q[0], .4260, Math.min(q[2] - .01, q[2] - .05)], [r.x * 1.005, .4240, r.green[0][2] - .012]]; }), p => [0, -1, 0]))), 'black');
      if (!g.far) add('CHIN_RIBS', pair(new Shape().add(...[.118, .468].map(x => { const [s] = onChin(x, chin(x / 1.2, 0)[1]), p = chin(s, 0); return S.loft([.006, .030].map(b => [[x - .0013, p[1] + .001, p[2] + b], [x + .0013, p[1] + .001, p[2] + b], [x + .0013, .418, p[2] + b - .012], [x - .0013, .418, p[2] + b - .012]])); }))), 'black_paint');

      // Spoiler: starts behind the valance and runs down to the edge near the road.
      const ws = coarse([0, .02, .07, .15, .25, .36, .48, .6, .72, .84, .94, 1], [0, .06, .16, .3, .45, .6, .75, .9, 1], [0, .25, .5, .75, 1]), from = s => foldAt(s) - .06 * lap(s), sv = (s, w) => { const a = from(s); return a + (2 - a) * w; };
      const spoiler = cs.map(s => ws.map(w => chin(s, sv(s, w)))), faceOut = p => [p[0] * 1.8, .1, -1];
      add('CHIN', skinOf(spoiler, faceOut), 'paint', uv.front);
      // The back of the sheet can be seen past the wheel.
      const vb = coarse([.2, .4, .55, .7, .85, 1, 1.15, 1.3, 1.5, 1.7, 1.85, 2], [.3, .6, 1, 1.4, 2], [.5, 1, 2]), backs = cs.map(s => vb.map(v => chin(s, v)));
      add('CHIN_BACK', skinOf(shifted(backs, faceOut, (i, j) => -.0066 * Math.min(1, (2 - vb[j]) / .15) - .0006).map(r => r.map(p => p.slice(0, 3))), p => faceOut(p).map(v => -v)), 'black_paint');
      const edge = cs.map(s => chin(s, 2)), inn = edge.map(([x, y, z], i) => { const k = 1 - smooth(.49, .70, Math.abs(cs[i])); const c = unit([-x * .9, 0, 1]); return [[x, y, z], [x + c[0] * .0012, y - .0032, z + c[2] * .0012], [x + c[0] * .005, y - .0052, z + c[2] * .005], [x + c[0] * .010, y - .0045, z + c[2] * .010], [x + c[0] * (.012 + .09 * k), y + .012 * k, z + c[2] * (.012 + .09 * k)], [x + c[0] * (.014 + .09 * k), y + .012 * k + lerp(-.003, .02, k), z + c[2] * (.014 + .26 * k)]]; });
      add('CHIN_UNDER', S.sheet(inn.filter((_, i) => Math.abs(cs[i]) < .74), { out: p => [-p[0] * .9, -1.2, .9], thick: .002 }), 'black_paint');
      // Flat plate from the spoiler back to the floor that sides.js draws (it begins at z -1.86). It gets narrow there, because the tyres turn.
      const plate = inn.filter((_, i) => Math.abs(cs[i]) < .60).map(r => r.at(-1)), rearX = plate.at(-1)[0];
      add('BELLY', S.sheet(plate.map(([x, y, z]) => { const X = x / rearX * .42, end = [X, lerp(.175, .200, smooth(.28, .42, Math.abs(X))), -1.858]; return [[x, y + .002, z - .004], mix([x, y, z], end, .5), end]; }), { out: [0, -1, 0] }), 'underbody');
      // The side of the chin, back to the cheek of the fender, and the cheek itself. Its back shows past the wheel, so it is a real sheet.
      const m = coarse(16, 10, 5), k6 = coarse(6, 3, 1), chinRim = [...range(m + 1, i => chin(lerp(.70, 1, i / m), 2)), ...range(k6, i => chin(1, 2 - 2 * (i + 1) / k6))];
      add('CHIN_SIDE', pair(S.sheet(chinRim.map((p, i) => { const q = cheek(0, 1 - i / (chinRim.length - 1)); return [p, mix(p, q, .5), q]; }), { out: [1, -.8, .1], thick: .003 })), 'paint', uv.front);
      const cu = range(coarse(17, 8, 4), i => i / coarse(16, 7, 3)), cv = range(coarse(9, 5, 2), i => i / coarse(8, 4, 1)), cheeks = cu.map(u => cv.map(v => cheek(u, v))), outwards = [.7, -.5, -.6];
      const cheekBack = shifted(cheeks, outwards, () => -.005);
      add('CHEEK', pair(net(cheeks, outwards)), 'paint', uv.side);
      add('CHEEK_BACK', pair(new Shape().add(turned(net(cheekBack, outwards)), strip(cheeks.map(r => r.at(-1)), cheekBack.map(r => r.at(-1)), () => [-.4, -.4, 1]))), 'black_paint');

      // ---- amber lamps: round, looking straight ahead, in an oval hole of the slanting skin ----
      const depth = -1.952, C = [.6800, .3375, -2.0260], walls = [];
      const bowl = roll(rimOf(skin, hole(1), cs.slice(1, -1), vs, valanceOut, true), () => true, { r: g.far ? .0002 : .0030, steps: coarse(3, 2, 1), depth: 0, walls, more: e => [[e[0], e[1], Math.max(depth, e[2] + .004)]] });
      add('AMBER_BOWL', pair(bowl.add(flat(walls.map(r => r.at(-1).slice(0, 3)), FRONT))), 'black_paint');
      const amber = at(C), na = coarse(32, 16, 8);
      add('AMBER', pair(lathe(coarse([[-.050, .0230], [-.004, .0228], [.0024, .0219], [.0078, .0196], [.0122, .0156], [.0154, .0100], [.0168, .0045], [.0170, 0]], [[-.060, .0230], [-.002, .0228], [.0095, .0185], [.0170, 0]], [[-.05, .0230], [0, .0225], [.015, 0]]), na, amber)), 'amber', null, { lamp: 'side' });

      // ---- rods between valance and spoiler ----
      const end = (f, ball, s, v) => { // the stud stands on the spot of the skin that is nearest to the ball
        let best = 9; for (const h of [.05, .015, .004, .001, .0003]) for (let go = true; go;) { go = false; for (const [a, b] of [[h, 0], [-h, 0], [0, h], [0, -h]]) { const d = len(sub(f(s + a, v + b), ball)); if (d < best - 1e-9) { best = d; s += a; v += b; go = true; } } }
        const base = f(s, v); return { base, ball, n: unit(sub(ball, base)) };
      };
      const rod = (name, a, b) => add(name, pair(rodParts(a, b)), 'polish');
      const rodParts = (a, b) => { // the bright ends of a rod: stud, ball in its eye, nut
        const s = new Shape();
        for (const [p, q] of [[a, b], [b, a]]) {
          const d = unit(sub(q.ball, p.ball));
          if (!g.far) s.add(turnedPart(p.base.map((v, i) => v - p.n[i] * .002), p.n, (h => coarse([[0, .0105], [.0026, .0104], [.0032, .0066], [h - .020, .0062], [h - .0195, .0092], [h - .0125, .0092], [h - .0120, .0042], [h, .0038]], [[0, .0105], [.003, .0066], [h - .019, .0062], [h - .016, .0092], [h - .012, .0042], [h, .0038]]).filter((q, i, a) => !i || q[0] > a[i - 1][0]))(len(sub(p.ball, p.base))), coarse(10, 6)));
          s.add(S.lathe(range(coarse(7, 4, 3), i => { const t = -Math.PI / 2 + i / (coarse(7, 4, 3) - 1) * Math.PI; return [.0070 * Math.sin(t), Math.max(0, .0070 * Math.cos(t))]; }), coarse(12, 7, 4)).map(stand(p.ball, p.n)));
          if (g.far) continue;
          const eye = coarse([[-.0042, .0062], [-.0046, .0085], [-.0030, .0106], [0, .0112], [.0030, .0106], [.0046, .0085], [.0042, .0062]], [[-.0042, .0062], [-.003, .0108], [.003, .0108], [.0042, .0062]]);
          s.add(turnedPart(p.ball, unit(cross(cross(d, p.n), d)), eye, coarse(18, 10)));
          s.add(turnedPart(p.ball.map((v, i) => v + d[i] * .009), d, [[0, .0050], [.0100, .0042], [.0102, .0066], [.0162, .0066], [.0164, .0042], [.0235, .0042], [.0236, 0]], coarse(8, 6)));
        }
        return s;
      };
      const shaft = (a, b) => { const d = unit(sub(b.ball, a.ball)), k = g.far ? .004 : .028; return S.tube([a.ball.map((v, i) => v + d[i] * k), b.ball.map((v, i) => v - d[i] * k)], g.far ? .0060 : .0052, { seg: coarse(10, 6, 4) }); };
      const outerRod = [end(valance, [.6500, .3280, -2.1240], .53, .1), end(chin, [.6300, .1600, -2.0610], .525, 1.8)], innerRod = [end(valance, [.0950, .2440, -2.2140], .08, .26), end(chin, [.2130, .1480, -2.1300], .18, 1.7)];
      rod('ROD_ENDS_OUTER', ...outerRod); rod('ROD_ENDS_INNER', ...innerRod);
      add('RODS', pair(new Shape().add(shaft(...outerRod), shaft(...innerRod))), 'glossBlack');

      // ---- tow ring on the car's left, on a red eye bolt that comes out of the slot ----
      const T = [.4040, .3265, -2.2080], ringPath = range(coarse(36, 18, 9), i => { const a = i / coarse(36, 18, 9) * S.TAU; return [T[0] + .0290 * Math.cos(a), T[1] + .0290 * Math.sin(a), T[2] + .10 * .029 * Math.sin(a)]; });
      add('TOW_RING', S.tube(ringPath, .0050, { seg: coarse(10, 6, 4), closed: true }), 'vermilion');
      if (!g.far) {
        const top = [T[0], T[1] + .029, T[2] + .003];
        add('TOW_BOLT', S.tube(range(coarse(14, 8), i => { const a = -.5 * Math.PI + i / coarse(13, 7) * 1.96 * Math.PI; return [top[0], top[1] + .009 + .0105 * Math.sin(a), top[2] + .0105 * Math.cos(a)]; }), .0042, { seg: coarse(8, 5) }), 'vermilion');
        add('TOW_SHAFT', S.tube([[top[0], top[1] + .013, top[2] + .011], [top[0], top[1] + .015, top[2] + .110]], .0062, { seg: coarse(10, 6) }), 'iron');
      }
    }
  };
};

// fill() leaves needles along curved outlines, thinner than a hair and some of them folded back. They would confuse the search for free edges.
function clean(shape, least = 1e-5) { shape.t = shape.t.filter(([a, b, c]) => len(cross(sub(b, a), sub(c, a))) > least * Math.max(len(sub(a, b)), len(sub(b, c)), len(sub(c, a)))); return shape; }
// Where rows of a net run together at an end, a few tiny faces fold over. Without them nothing is missing, with them there are dark specks.
function outward(shape) { shape.t = shape.t.filter(([a, b, c]) => { const g = cross(sub(b, a), sub(c, a)); return [a, b, c].reduce((s, p) => s + dot(g, p.slice(3, 6)), 0) > -.05 * len(g); }); return shape; }
// The free edges of a skin, each in the direction of its triangle: the skin lies to its left. Points keep their normals.
function border(shape) {
  const key = p => p[0].toFixed(6) + ',' + p[1].toFixed(6) + ',' + p[2].toFixed(6), seen = new Map();
  for (const t of shape.t) for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3], x = key(a), y = key(b); if (x === y) continue; const back = y + '|' + x; if (seen.has(back)) seen.delete(back); else seen.set(x + '|' + y, [a, b]); }
  return [...seen.values()];
}
// The same for a piece cut out of a surface by fill(): its outline with every corner that fill() makes, in order. This is safer than the search.
function rimOf(f, outline, us, vs, out, hole = false) {
  let o = onNet(S.ccw(outline), us, vs).filter((p, i, a) => { const q = a[(i + a.length - 1) % a.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-7; });
  const [u, v] = o[0], e = 1e-4, P = f(u, v), left = dot(cross(sub(f(u + e, v), P), sub(f(u, v + e), P)), normal(f, u, v, out)) > 0; if (left === hole) o = o.slice().reverse();
  const L = o.map(p => lit(f(p[0], p[1]), normal(f, p[0], p[1], out))); return L.map((p, i) => [p, L[(i + 1) % L.length]]);
}
// Says whether an edge lies on one of the given lines. The last argument may say how near is near enough.
const on = (...lines) => { const near = typeof lines.at(-1) === 'number' ? lines.pop() : .0012, to = p => { let d = 9; for (const l of lines) for (let i = 0; i + 1 < l.length; i++) { const e = sub(l[i + 1], l[i]), w = sub(p, l[i]), t = clamp(dot(w, e) / (dot(e, e) || 1), 0, 1); d = Math.min(d, len([0, 1, 2].map(k => w[k] - e[k] * t))); } return d; }; return (p, q) => to(p) < near && to(q) < near && to(mix(p.slice(0, 3), q.slice(0, 3), .5)) < near; };
// The rolled edge of a panel, laid along its free edges, so both have the very same corners and no light falls through between them.
//   edges: from border() or rimOf(), or a skin, keep(p, q): which of them get an edge
//   r: radius, turn: degrees, depth: how far it then goes straight on, more(last point): further points, walls: gets the rows, in order
function roll(source, keep, { r = .0014, turn = 90, steps = 3, depth = .012, more, walls } = {}) {
  const key = p => p[0].toFixed(6) + ',' + p[1].toFixed(6) + ',' + p[2].toFixed(6), edges = (Array.isArray(source) ? source : border(source)).filter(e => keep(...e)), from = new Map(edges.map(e => [key(e[0]), e])), to = new Map(edges.map(e => [key(e[1]), e])), rows = new Map(), s = new Shape();
  const way = ([a, b], N) => unit(cross(sub(b.slice(0, 3), a.slice(0, 3)), N));
  const row = p => { // a very short edge beside a long one has no direction to trust
    const k = key(p); if (rows.has(k)) return rows.get(k);
    const N = p.slice(3), size = e => len(sub(e[0].slice(0, 3), e[1].slice(0, 3))), side = [to.get(k), from.get(k)].filter(Boolean), T = side.filter(e => size(e) > .08 * Math.max(...side.map(size))).map(e => way(e, N)); let m = T[0]; if (T.length > 1) { m = unit([0, 1, 2].map(i => T[0][i] + T[1][i])); const c = Math.max(.5, dot(m, T[0])); m = m.map(v => v / c); }
    const one = unit(m), out = range(steps + 1, i => { const a = turn * S.RAD * i / steps, c = Math.cos(a), q = Math.sin(a); return lit([0, 1, 2].map(j => p[j] + r * ((c - 1) * N[j] + q * m[j])), unit(N.map((v, j) => c * v + q * one[j]))); });
    if (depth) { const a = turn * S.RAD, e = out.at(-1); out.push(lit([0, 1, 2].map(j => e[j] + depth * (Math.cos(a) * m[j] - Math.sin(a) * N[j])), e.slice(3))); }
    if (more) for (const q of more(out.at(-1))) out.push(lit(q, out.at(-1).slice(3)));
    rows.set(k, out); return out;
  };
  for (const [a, b] of edges) s.add(weave([row(a), row(b)]));
  if (walls && edges.length) { let e = edges.find(q => !to.has(key(q[0]))) || edges[0]; for (let i = 0; i < edges.length && e; i++) { walls.push(row(e[0])); const q = from.get(key(e[1])); if (!q && i + 1 < edges.length + 1) walls.push(row(e[1])); e = q; } }
  return s;
}
// The points of a net of rows with their normals. The whole net has one outer side; `out`, a direction or a function of the point, says which.
function litRows(rows, out) {
  const m = rows.length, n = rows[0].length, at = (i, j) => rows[clamp(i, 0, m - 1)][clamp(j, 0, n - 1)]; let vote = 0;
  const N = rows.map((r, i) => r.map((p, j) => { const v = cross(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, j + 1), at(i, j - 1))); vote += dot(v, typeof out === 'function' ? out(p) : out); return unit(v); }));
  return rows.map((r, i) => r.map((p, j) => lit(p, vote < 0 ? N[i][j].map(v => -v) : N[i][j])));
}
const skinOf = (rows, out) => weave(litRows(rows, out));
// Six-sided cells side by side in a plane, w and h are half the size. thick: the walls get a depth.
function honeycomb(w, h, pitch, wall, thick) {
  const s = new Shape(), R = pitch / Math.sqrt(3), r = R - wall / Math.sqrt(3), rows = Math.ceil(h / (1.5 * R)) + 1, cols = Math.ceil(w / pitch) + 1;
  const hexagon = (x, y, q, z) => range(6, i => { const a = (i + .5) * Math.PI / 3; return [x + q * Math.cos(a), y + q * Math.sin(a), z]; });
  for (let j = -rows; j <= rows; j++) for (let i = -cols; i <= cols; i++) {
    const x = (i + (j & 1 ? .5 : 0)) * pitch, y = j * 1.5 * R; if (Math.abs(x) > w + pitch * .3 || Math.abs(y) > h + R * .45) continue;
    const a = hexagon(x, y, R, 0), b = hexagon(x, y, r, 0), c = hexagon(x, y, r, -.007);
    for (let k = 0; k < 6; k++) { const n = (k + 1) % 6; s.quad(a[k], a[n], b[n], b[k]); if (thick) s.add(new Shape().quad(b[k], b[n], c[n], c[k]).facing(p => [x - p[0], y - p[1], 0])); }
  }
  return s;
}
// A flat outline raised to a body: high in the middle of its limbs, round towards the edge. foot: how far its edge goes down behind.
function relief(outline, height, cell, place, foot) {
  const o = S.ccw(outline), n = o.length, limb = height * 1.15;
  const far = (x, y) => { let d = 9; for (let i = 0; i < n; i++) { const a = o[i], b = o[(i + 1) % n], e = [b[0] - a[0], b[1] - a[1]], t = clamp(((x - a[0]) * e[0] + (y - a[1]) * e[1]) / (e[0] ** 2 + e[1] ** 2 || 1), 0, 1); d = Math.min(d, Math.hypot(a[0] + e[0] * t - x, a[1] + e[1] * t - y)); } return d; };
  const lines = k => { const v = o.map(p => p[k]), a = Math.min(...v), b = Math.max(...v), m = Math.ceil((b - a) / cell); return range(m - 1, i => a + (i + 1) * (b - a) / m); };
  const skin = fill(o, lines(0), lines(1), (x, y) => { const d = clamp(far(x, y) / limb, 0, 1); return [x, y, height * (.25 * clamp(d * 9, 0, 1) + .75 * Math.sqrt(1 - (1 - d) ** 2))]; }, { out: [0, 0, 1], e: cell * .2 });
  const O = place([0, 0, 0]), way = v => unit(sub(place(v), O)), swap = dot(cross(way([1, 0, 0]), way([0, 1, 0])), way([0, 0, 1])) < 0, all = new Shape();
  const put = p => p.length > 3 ? lit(place(p), way(p.slice(3))) : place(p);
  for (const [a, b, c] of skin.t) swap ? all.tri(put(a), put(c), put(b)) : all.tri(put(a), put(b), put(c));
  if (foot < 0) for (let i = 0; i < n; i++) { const a = o[i], b = o[(i + 1) % n]; all.add(new Shape().quad([...a, 0], [...b, 0], [...b, foot], [...a, foot]).facing([b[1] - a[1], a[0] - b[0], 0]).map(place)); }
  return all;
}
