// Glass house of the Boss 427: roof with sail and drip rail, pillars, all glass with rubber and trim, cowl with its grille, wipers, clips,
// straps and the perforated strips behind the windscreen.
// Borders: `house` from the foot of the sail (t 0, where the quarter of sides.js ends) up; behind it ends at z = TAIL and at the front gap of
// the boot lid, where tail.js begins. In front the cowl fills what is between bonnetRear, the fender's inner edge and glassFoot.
// Every pane is one closed field: clear glass and its black printed border share their corners, and both lie under a bead of rubber.
'use strict';
const { spot } = require('../delorean/textures/sheet');
const F = require('./fittings');
module.exports = body => {
  const { S, GAP, TAIL, add: put, pair, round, uv, grid, along, houseSkin, house, houseT, houseX, high, hood, roof, screen, lines: L, fill, even, turned } = body;
  const add = (name, geometry, ...rest) => put(name, F.clean(new S.Shape().add(geometry)), ...rest);
  const { lit, weave, rolled, onNet, screw, bead, stand, turnedPart, plus, LID_FRONT, EDGE } = F, { lerp, clamp, mix, unit, dot, sub, Shape } = S;
  const chrome = spot('chrome'), RG = L.rearGlass, XG = L.bootGap + GAP / 2 + EDGE, OUT = [.5, 1, 0], UP = [0, 1, 0];
  const inHouse = ([z, y]) => [z, houseT(z, y)], houseN = (z, t) => F.normal(house, z, t, OUT, 1e-3);
  const TOP = L.window.findIndex(p => p[0] > -.02); // the front upper corner of the side window: before it the pillar, behind it the roof
  // The opening of the rear glass seen from above, x and z, with round corners.
  const glassZ = x => RG.top(x) , LOWZ = RG.low;
  const screenN = (u, v) => F.normal(screen, u, v, [0, .7, -.7], 1e-3);

  return detail => {
    const g = grid(detail), coarse = (a, b, c) => g.far ? c : g.near ? a : b, step = coarse(.02, .05, .12), shape = (...s) => new Shape().add(...s.flat());
    const ts = S.range(5 * g.house - 1, i => (i + 1) / g.house);

    // ---- outlines ----
    const wide = S.curve(L.window, coarse(5, 2, 1)), nTop = TOP * coarse(5, 2, 1), upper = wide.slice(nTop), fore = wide.slice(0, nTop + 1);
    const front = along(x => { const z = L.roofFront(x); return [z, x < 1e-6 ? 5 : houseX(z, x)]; }, 0, .640, step);
    const corner = (n, x0, z0, x1, z1, x2, z2) => S.range(n + 1, i => { const t = i / n, q = 1 - t; return [q * q * x0 + 2 * q * t * x1 + t * t * x2, q * q * z0 + 2 * q * t * z1 + t * t * z2]; });
    const cn = coarse(7, 3, 1), H = RG.half, r1 = .045, r0 = .026;
    // Half of the opening, from the middle of its lower edge round to the middle of its upper edge.
    const open = [...along(x => [x, LOWZ], 0, H - r0, step).slice(0, -1), ...corner(cn, H - r0, LOWZ, H, LOWZ, H, LOWZ - r0), ...along(z => [H, z], LOWZ - r0, glassZ(H) + r1, step).slice(1, -1), ...corner(cn, H, glassZ(H) + r1, H, glassZ(H), H - r1, glassZ(H - r1)), ...along(x => [x, glassZ(x)], H - r1, 0, step).slice(1)];
    const onRoof = ([x, z]) => [z, x < 1e-6 ? 5 : houseX(z, x)];

    // ---- roof, sail and the strip between rear glass and lid: one skin, half by half ----
    const zd = upper.at(-1)[0], LF = LID_FRONT - GAP / 2 - EDGE;
    const line = [...front, ...upper.slice(0, -1).map(inHouse), ...along(z => [z, 0], zd + .004, TAIL, step), ...along(t => [TAIL, t], 0, houseX(TAIL, XG), .5).slice(1), ...along(z => [z, houseX(z, XG)], TAIL, LF, step).slice(1), ...along(x => onRoof([x, LF]), XG, 0, step).slice(1), ...open.map(onRoof), ...along(z => [z, 5], glassZ(0), L.roofFront(0), step).slice(1, -1)];
    const sail = onNet(line, g.zs, ts);
    const roofSkin = houseSkin(sail, g); add('ROOF', pair(roofSkin), 'paint', uv.top);
    // Its edges are rolled over: at the windscreen, round the side window, round the rear glass and along the lid.
    const hn = coarse(2, 2, 1), onLine = poly => { const f = p => poly.some((a, i) => { const b = poly[i + 1]; return b && Math.abs(Math.hypot(p[0] - a[0], p[1] - a[1]) + Math.hypot(p[0] - b[0], p[1] - b[1]) - Math.hypot(a[0] - b[0], a[1] - b[1])) < 1e-7; }); return (p, q) => f(p) && f(q); };
    const gap = [...along(z => [z, houseX(z, XG)], TAIL, LF, step), ...along(x => onRoof([x, LF]), XG, 0, step).slice(1)];
    add('ROOF_EDGE', pair(shape(rolled(house, sail, { out: OUT, r: .003, depth: p => Math.max(.007, p[1] - screen(p[0] / .643, 1)[1] - .0085), steps: hn, keep: onLine(front) }), rolled(house, sail, { out: OUT, r: .003, depth: .006, steps: hn, keep: onLine(upper.slice(0, -1).map(inHouse)) }), rolled(house, sail, { out: OUT, r: .0025, depth: .008, steps: hn, keep: onLine(open.map(onRoof)) }), rolled(house, sail, { out: OUT, depth: .012, steps: hn, keep: onLine(gap) }))), 'paint', uv.top);
    // Under the skin of the quarter the sail goes on for a finger's breadth, so that no light falls through the joint.
    add('ROOF_TONGUE', pair(weave(along(z => [0, 1].map(k => { const p = high(z, 4 - .35 * k), n = F.normal(high, z, 3.9 - .35 * k, [1, .6, 0], 1e-3); return lit(plus(p, n, -.0014), n); }), zd - .01, TAIL, step))), 'paint', uv.top);

    // The inside of the roof, seen from the seats.
    const lined = [...along(x => { const z = L.roofFront(x) + .02; return [z, x < 1e-6 ? 5 : houseX(z, x)]; }, 0, .62, step), ...upper.filter(p => p[0] > .03 && p[1] > 1.15).map(([z, y]) => [z, houseT(z, y + .012)]), ...along(y => [.86 + (1.12 - y) * .1, houseT(.86 + (1.12 - y) * .1, y)], 1.12, .93, .04), ...along(z => [z, .1], .90, 1.78, .1), ...along(z => [z, houseX(z, H + .01)], 1.78, glassZ(H) + r1, step), ...open.slice(open.findIndex(p => p[1] < glassZ(H) + r1 - 1e-6)).map(([x, z]) => onRoof([x + (x > H - .05 ? .008 : 0), z - .010])), ...along(z => [z, 5], glassZ(0) - .01, L.roofFront(0) + .02, .1).slice(1, -1)];
    if (!g.far) add('ROOF_LINING', pair(turned(houseSkin(lined, { ...g, zs: along(z => z, -.2, 2, .08), house: 3 }, { off: -.022 }))), 'black');

    windscreen(); pillars(); sideGlass(); rearGlass(); cowl(); wipers();

    // ---- windscreen: clear field, black border, bead, three clips ----
    function windscreen() {
      const side = v => 1 - lerp(.020, .058, v), v0 = .035, v1 = .940, cu = coarse(5, 3, 1);
      const inner = [...along(v => [side(v), v], v0 + .06, v1 - .05, coarse(.08, .2, .5)), ...corner(cu, side(v1 - .05), v1 - .05, side(v1), v1, side(v1) - .045, v1).slice(1), ...along(u => [u, v1], side(v1) - .045, -side(v1) + .045, coarse(.05, .12, .34)).slice(1), ...corner(cu, -side(v1) + .045, v1, -side(v1), v1, -side(v1 - .05), v1 - .05).slice(1), ...along(v => [-side(v), v], v1 - .05, v0 + .06, coarse(.08, .2, .5)).slice(1), ...corner(cu, -side(v0 + .06), v0 + .06, -side(v0), v0, -side(v0) + .05, v0).slice(1), ...along(u => [u, v0], -side(v0) + .05, side(v0) - .05, coarse(.05, .12, .34)).slice(1), ...corner(cu, side(v0) - .05, v0, side(v0), v0, side(v0 + .06), v0 + .06).slice(1, -1)];
      const us = along(u => u, -1, 1, coarse(.05, .12, .34)).slice(1, -1), vs = along(v => v, 0, 1, coarse(.08, .2, .5)).slice(1, -1), o = { out: [0, .7, -.7] };
      const rim = [...along(u => [u, 0], -1, 1, coarse(.05, .12, .34)), ...along(v => [1, v], 0, 1, coarse(.08, .2, .5)).slice(1), ...along(u => [u, 1], 1, -1, coarse(.05, .12, .34)).slice(1), ...along(v => [-1, v], 1, 0, coarse(.08, .2, .5)).slice(1, -1)];
      if (g.far) { add('WINDSCREEN', fill(rim, us, vs, screen, o), 'glass'); return; }
      add('WINDSCREEN', fill(inner, us, vs, screen, o), 'glass');
      add('WINDSCREEN_BORDER', fill(rim, us, vs, screen, { ...o, holes: [inner] }), 'glass_black');
      // The print shows from outside only. Without a back of its own the driver sees a strip of sky above the cage.
      const behind = (u, v) => { const p = screen(u, v), n = screenN(clamp(u, -.99, .99), clamp(v, .01, .99)); return p.map((c, i) => c - .003 * n[i]); };
      add('WINDSCREEN_BACK', fill(rim, us, vs, behind, { out: [0, -.7, .7], holes: [inner] }), 'black');
      const path = rim.map(([u, v]) => [u * .996, v]), P = path.map(([u, v]) => screen(u, v)), N = path.map(([u, v]) => screenN(clamp(u, -.99, .99), clamp(v, .01, .99)));
      add('WINDSCREEN_SEAL', bead(P, N, .0115, .0028, { seg: coarse(8, 5, 3), closed: true, sink: 1 }), 'rubber');
      // The roof stands up to two centimetres above the glass towards its corners. Black rubber closes the step.
      const closing = S.sheet(along(x => x, -.640, .640, step).map(x => { const z = L.roofFront(Math.abs(x)), a = roof(z, x), b = screen(x / .643, 1); return [[x, a - .0100, z - .0036], [b[0], Math.min(b[1], a - .010) - .004, Math.min(b[2], z) - .0030]]; }), { out: [0, 0, -1] });
      add('WINDSCREEN_FRAME', closing, 'rubber'); add('WINDSCREEN_FRAME_BACK', turned(closing), 'rubber');
      const clips = shape(), pins = shape();
      for (const x of [0, .412, -.412]) {
        // A tab of bent metal: it lies on the roof, steps down over the edge and holds the glass.
        const zf = L.roofFront(x), u = x / .643, hold = d => { const v = 1 - d / .30, p = screen(u * (1 + .19 * (1 - v)), v), n = screenN(u, clamp(v, .01, .99)); return { p, n }; }, on = d => { const z = zf + d; return { p: [x, roof(z, x), z], n: F.normal((a, b) => [a, roof(b, a), b], x, z, UP) }; };
        const way = [[on(.023), .0004], [on(.017), .0010], [on(.008), .0012], [on(.0005), .0014], [hold(.006), .0042], [hold(.014), .0036], [hold(.026), .0034], [hold(.034), .0034]], hw = [.0045, .0078, .0085, .0085, .0085, .0085, .0080, .0048];
        clips.add(S.loft(way.map(([{ p, n }, d], i) => { const c = plus(p, n, d), w = hw[i]; return [[-w, 0], [-w, .0018], [-w + .0012, .0028], [w - .0012, .0028], [w, .0018], [w, 0]].map(([a, h]) => [c[0] + a, c[1] + n[1] * h, c[2] + n[2] * h]); }), { closed: true, caps: [true, true] }));
        const s = on(.0135); pins.add(screw(plus(s.p, s.n, .0036), s.n, .0036, coarse(12, 7, 5)));
      }
      add('CLIPS', clips, 'polish'); add('CLIP_SCREWS', pins, 'steel');
    }

    // ---- front pillars, drip rail, the strip with holes behind the glass ----
    function pillars() {
      const n = coarse(26, 8, 2), edge = even(fore, n + 1), k = coarse(8, 4, 2), vOf = y => clamp((y - fore[0][1]) / (fore.at(-1)[1] - fore[0][1]), 0, 1);
      // From the edge of the windscreen to the edge of the side window. The last row is the roof's own edge, so pillar and roof are one skin.
      const c0 = front.at(-1), c1 = inHouse(fore.at(-1)), rows = edge.slice(0, -1).map(([z, y]) => { const v = vOf(y), a = screen(1, v), b = house(z, houseT(z, y)); return S.range(k + 1, j => mix(a, b, j / k).map((q, i) => q + [.006, .003, -.007][i] * 4 * (j / k) * (1 - j / k))); });
      rows.push(S.range(k + 1, j => house(lerp(c0[0], c1[0], j / k), lerp(c0[1], c1[1], j / k))));
      const m = rows.length, N = rows.map((r, i) => r.map((p, j) => { const q = unit(S.cross(sub(rows[Math.min(m - 1, i + 1)][j], rows[Math.max(0, i - 1)][j]), sub(r[Math.min(k, j + 1)], r[Math.max(0, j - 1)]))), w = dot(q, [.8, .4, -.6]) < 0 ? q.map(v => -v) : q, h = houseN(lerp(c0[0], c1[0], j / k), lerp(c0[1], c1[1], j / k)); return F.slerp(w, h, S.smooth(.80, 1, i / (m - 1))); }));
      const skin = rows.map((r, i) => r.map((p, j) => lit(p, N[i][j])));
      const foot = skin[0].map(p => lit([p[0], p[1] - .024, p[2] + .004], p.slice(3))), under = skin.at(-1).map((p, j) => { const q = house(lerp(c0[0], c1[0], j / k) + .010, lerp(c0[1], c1[1], j / k)); return lit(plus(q, p.slice(3), -.0014), p.slice(3)); }), last = skin.at(-1).map(p => lit(plus(p, p.slice(3), -.0014), p.slice(3)));
      const pillarSkin = weave([foot, ...skin]); add('PILLAR', pair(shape(pillarSkin, weave([last, under]))), 'paint', uv.top);
      // Both long edges are rolled over like those of the roof.
      const side = (j, dir) => weave(skin.map((r, i) => { const p = r[j], nn = N[i][j], t = unit(sub(rows[Math.min(m - 1, i + 1)][j], rows[Math.max(0, i - 1)][j])), T0 = unit(S.cross(t, nn)), T = dot(T0, sub(r[j], r[j ? j - 1 : 1])) < 0 ? T0.map(v => -v) : T0; const o = S.range(hn + 1, q => { const a = Math.PI / 2 * q / hn, c = Math.cos(a), s = Math.sin(a); return lit(p.slice(0, 3).map((v, h) => v + .003 * ((c - 1) * nn[h] + s * T[h])), nn.map((v, h) => v * c + T[h] * s)); }); o.push(lit(plus(o.at(-1), nn, -dir), T)); return o; }));
      add('PILLAR_EDGE', pair(shape(side(0, .005), side(k, .006))), 'paint', uv.top);
      // Drip rail: from the foot of the pillar over the side window to the sail.
      const at = rows.slice(0, -1).map((r, i) => { const w = S.len(sub(r[0], r[k])), j = clamp(1 - .019 / w, 0, 1) * k, a = Math.floor(j); return { p: mix(r[a], r[a + 1], j - a), n: N[i][k - 1] }; });
      const over = upper.filter(([z, y]) => z > .005 && y > 1.05).map(([z, y], i, all) => { const a = all[Math.max(0, i - 1)], b = all[Math.min(all.length - 1, i + 1)], t = Math.hypot(b[0] - a[0], b[1] - a[1]), q = [z - (b[1] - a[1]) / t * .019, y + (b[0] - a[0]) / t * .019], h = houseT(...q); return { p: house(q[0], h), n: houseN(q[0], h) }; });
      // Where pillar and roof meet, the rail runs in a soft bend. Each of its points is then dropped on the skin that is really drawn.
      const tris = [...roofSkin.t.filter(([a]) => a[2] < 1 && a[0] > .5), ...pillarSkin.t], drop = (p, n) => { let best = p, far = .02; for (const [a, b, c] of tris) { if (Math.abs(a[2] - p[2]) > .25) continue; const e = sub(b, a), f = sub(c, a), k = S.cross(e, f), d = dot(k, n); if (Math.abs(d) < 1e-12) continue; const t = dot(k, sub(a, p)) / d; if (Math.abs(t) > Math.abs(far)) continue; const q = sub(plus(p, n, t), a), m = dot(k, k), u = dot(S.cross(q, f), k) / m, v = dot(S.cross(e, q), k) / m; if (u >= -1e-6 && v >= -1e-6 && u + v <= 1.000001) { far = t; best = plus(p, n, t); } } return best; };
      let rail = even([...at, ...over].map(o => [...o.p, ...o.n]), 121); for (let k = 0; k < 12; k++) rail = rail.map((q, i, a) => i && i < 120 ? q.map((v, j) => (a[i - 1][j] + 2 * v + a[i + 1][j]) / 4) : q);
      const run = even(rail, coarse(90, 26, 6)).map(q => { const n = unit(q.slice(3)); return [...drop(q.slice(0, 3), n), ...n]; }), ends = t => .0062 * S.smooth(0, .03, t) * S.smooth(1, .93, t) + .0004;
      add('DRIP_RAIL', pair(bead(run.map(p => p.slice(0, 3)), run.map(p => unit(p.slice(3))), .0085, ends, { seg: coarse(8, 5, 3), sink: .5 })), 'paint', uv.top);
      if (g.far) return;
      // Behind the skin: a black cover towards the cabin.
      add('PILLAR_BACK', pair(S.sheet(skin.map((r, i) => [0, Math.round(k / 2), k].map(j => plus(r[j], N[i][j], j === 0 ? -.012 : -.018))), { out: [-1, -.3, .7] })), 'black');
      // The strip: light metal with round holes, wide at its foot, three centimetres behind the glass. The holes stand nearer to its inner edge.
      const barU = (w, v) => lerp(lerp(.810, .840, v), lerp(.978, .966, v), w), bar = d => (w, v) => { const u = barU(w, v), p = screen(u, v), q = screenN(.9, clamp(v, .02, .98)); return plus(p, q, d); };
      const vBar = [.015, .975], hn2 = coarse(14, 8, 4), holes = S.range(8, i => { const v = lerp(.115, .915, i / 7), r = lerp(.0135, .0070, i / 7), c = [lerp(.40, .52, v), v], wU = S.len(sub(bar(0)(1, v), bar(0)(0, v))), wV = S.len(sub(bar(0)(.5, v + .01), bar(0)(.5, v - .01))) / .02; return S.range(hn2, j => { const a = (j + .5) / hn2 * S.TAU; return [c[0] + r * Math.cos(a) / wU, c[1] + r * Math.sin(a) / wV]; }); });
      const vb = along(v => v, vBar[0], vBar[1], coarse(.05, .12, .5)), barLine = [...vb.map(v => [1, v]), [.5, vBar[1]], ...vb.slice().reverse().map(v => [0, v]), [.5, vBar[0]]];
      const face = (d, out) => fill(barLine, [.25, .5, .75], vb.slice(1, -1), bar(d), { out, holes }), ringed = (list, inwards) => { const s = shape(), m2 = list.length, mid = list.reduce((a, p) => [a[0] + p[0] / m2, a[1] + p[1] / m2], [0, 0]); list.forEach((p, i) => { const q = list[(i + 1) % m2], e = new Shape().quad(bar(-.028)(...p), bar(-.028)(...q), bar(-.0315)(...q), bar(-.0315)(...p)), c = bar(-.03)(...mid), h = mix(bar(-.03)(...p), bar(-.03)(...q), .5); s.add(e.facing(sub(inwards ? c : h, inwards ? h : c))); }); return s; };
      add('PILLAR_BAR', pair(shape(face(-.028, [0, .7, -.7]), face(-.0315, [0, -.7, .7]), ringed(barLine, false), ...holes.map(h => ringed(h, true)))), 'cream');
    }

    // ---- side window: rubber, bright line, door glass, post, quarter glass ----
    function sideGlass() {
      // Below, the opening ends at the belt, the upper edge of the door.
      const belt = z => L.belt(z)[1], ring = S.ccw([...wide, ...along(z => [z, belt(z) + .0004], .60, -.38, coarse(.04, .10, .33))]), W = ring.map(p => { const [z, y] = p; return y < .935 && z < .82 ? .55 : z < -.02 && y < 1.19 ? .8 : 1.35; });
      const soft = W.map((_, i) => { let s = 0; const n = W.length, r = coarse(6, 2, 1); for (let k = -r; k <= r; k++) s += W[(i + k + n) % n]; return s / (2 * r + 1); });
      // A point of the opening, moved d towards its middle and set h deep under the skin.
      const inn = [0, 1].map(d => S.inset(ring, .010 * d)), P = (i, d, h) => { const a = inn[0][i], b = inn[1][i], k = d / .010, q = [lerp(a[0], b[0], k), lerp(a[1], b[1], k)], t = houseT(...q), n = houseN(q[0], Math.max(.02, t)); const p = plus(house(q[0], t), n, -h); p[1] += Math.min(0, q[1] - belt(q[0])); return { p, n }; };
      const band = prof => prof.map(([d, h]) => ring.map((_, i) => P(i, d < 0 ? d : d * (soft[i]), h).p));
      const loops = band(g.far ? [[-.001, .006], [.016, .009]] : [[-.0035, .0095], [-.0012, .0066], [.0016, .0050], [.0060, .0044], [.0110, .0046], [.0148, .0060], [.0160, .0085], [.0160, .0145]]);
      const outw = p => [.93, .36, 0];
      add('WINDOW_SEAL', pair(S.loft(loops, { closed: true, caps: [false, false] }).facing(outw)), 'rubber');
      if (!g.far) {
        // A bright strip lies on the upper edge of the door, from the pillar to the post, and covers the joint between paint and rubber.
        const line = along(z => z, -.418, .662, coarse(.03, .09, .36)).map(z => { const y = z > .60 ? lerp(belt(.60), .8888, (z - .60) / .062) : belt(z), t = houseT(z, y), n = houseN(z, .03); return { p: plus(house(z, t), n, -.0022), n: unit([n[0] * .45, 1, n[2]]) }; });
        add('WINDOW_TRIM', pair(bead(line.map(o => o.p), line.map(o => o.n), .0088, u => .0030 * S.smooth(0, .012, u) * S.smooth(1, .985, u) + .0003, { seg: coarse(8, 5, 3), sink: 1.2 })), 'chrome', chrome);
        const inside = band([[.0160, .0145], [.0100, .0190], [-.0120, .0215], [-.0300, .0205]]); add('WINDOW_INNER', pair(S.loft(inside, { closed: true, caps: [false, false] }).facing([-1, -.2, 0])), 'black');
      }
      // The panes lie under the rubber. Between them stands the bright post.
      const post = L.post, cutAt = y => lerp(post[1][0], post[0][0], (y - post[1][1]) / (post[0][1] - post[1][1])), pane = S.inset(ring, .0055), DEEP = .0105;
      const clip = (poly, keep) => { const out = []; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], da = keep * (cutAt(a[1]) - a[0]), db = keep * (cutAt(b[1]) - b[0]); if (da >= 0) out.push(a); if (da >= 0 !== db >= 0) out.push(mix(a, b, da / (da - db))); }); return out; };
      for (const [name, k] of [['GLASS_DOOR', 1], ['GLASS_QUARTER', -1]]) add(name, pair(houseSkin(clip(pane, k).map(inHouse), { ...g, house: coarse(3, 2, 1) }, { off: -DEEP })), 'glass');
      const ys = along(y => y, .892, 1.158, coarse(.03, .09, .27)), prof = g.far ? [[-.012, .006], [.012, .006]] : [[-.0185, .0105], [-.0180, .0068], [-.0125, .0062], [-.0118, .0036], [-.0100, .0022], [-.0050, .0012], [0, .0008], [.0050, .0012], [.0100, .0022], [.0118, .0036], [.0125, .0062], [.0180, .0068], [.0185, .0105]];
      const col = list => S.sheet(ys.map(y => list.map(([d, h]) => { const z = cutAt(y) + d, t = houseT(z, y), n = houseN(z, Math.max(.02, t)); return plus(house(z, t), n, -h); })), { out: [1, .3, 0] });
      if (g.far) add('POST', pair(col(prof)), 'polish'); else { add('POST', pair(col(prof.slice(2, -2))), 'polish'); add('POST_RUBBER', pair(shape(col(prof.slice(0, 3)), col(prof.slice(-3)))), 'rubber'); add('POST_BACK', pair(S.sheet(ys.map(y => [-.018, 0, .018].map(d => { const z = cutAt(y) + d, t = houseT(z, y), n = houseN(z, Math.max(.02, t)); return plus(house(z, t), n, -.0125 - (d ? 0 : .006)); })), { out: [-1, -.3, 0] })), 'black'); }
    }

    // ---- rear glass with its two bright straps ----
    function rearGlass() {
      const at = off => (x, z) => [x, roof(z, x) + off, z + off * .27], out = [0, 1, .3], xs = along(x => x, -H, H, coarse(.05, .14, .56)).slice(1, -1), zs = along(z => z, .94, 1.82, coarse(.05, .16, .45)).slice(1, -1);
      const whole = half => [...half, ...half.slice(1, -1).reverse().map(([x, z]) => [-x, z])], grow = (half, dx, dl, dt) => half.map(([x, z]) => { const k = clamp((z - glassZ(x)) / (LOWZ - glassZ(x)), 0, 1); return [x * (1 + dx / H), z + lerp(-dt, dl, k)]; });
      const rim = whole(grow(open, .003, .003, .003)), sight = whole(grow(open, -.030, -.046, -.024));
      add('GLASS_REAR', fill(sight, xs, zs, at(-.004), { out }), 'glass');
      add('GLASS_REAR_BORDER', fill(rim, xs, zs, at(-.004), { out, holes: [sight] }), 'glass_black');
      const path = whole(grow(open, -.003, -.003, -.003));
      if (!g.far) add('GLASS_REAR_SEAL', bead(path.map(p => at(-.0036)(...p)), path.map(p => F.normal((u, v) => [u, roof(v, u), v], p[0], p[1], UP)), .0095, .0030, { seg: coarse(8, 5, 3), closed: true, sink: 1 }), 'rubber');
      for (const [n, k] of [['LEFT', 1], ['RIGHT', -1]]) {
        const x = k * .275, z0 = glassZ(x) - .024, z1 = LOWZ + .026, w = .0115, zr = along(z => z, z0, z1, coarse(.035, .12, .15)), tip = coarse([[.0002, .30], [.002, .60], [.006, .88], [.0115, 1]], [[.0002, .4], [.008, 1]], [[0, 1]]);
        const stops = [...tip.map(([d, s]) => [z0 + d, s]), ...zr.slice(1, -1).map(z => [z, 1]), ...tip.slice().reverse().map(([d, s]) => [z1 - d, s])];
        add('STRAP_' + n, S.loft(stops.map(([z, s]) => [[-w * s, .0006], [-w * s, .0038], [-w * s * .82, .0050], [w * s * .82, .0050], [w * s, .0038], [w * s, .0006]].map(([d, h]) => [x + d, roof(z, x) + h, z + h * .27])), { closed: true, caps: [true, true] }), 'polish');
        if (!g.far) add('STRAP_SCREWS_' + n, shape(...[z0 + .0115, z1 - .0115].map(z => screw([x, roof(z, x) + .0050, z + .0013], F.normal((u, v) => [u, roof(v, u), v], x, z, UP), .0042, coarse(12, 7, 5)))), 'steel');
      }
    }

    // ---- cowl: from the bonnet down to the foot of the windscreen, with the slots of the air intake, and the corner beside it ----
    function cowl() {
      // The bonnet has a step on each side of the raised middle; there the points lie close, so that the cowl follows it.
      const jump = g.far ? [] : [.330, .337, .344, .351, .358, .365].map(x => x / .645), cx = [...along(x => x, -1, 1, coarse(.05, .12, .34)).filter(u => jump.every(j => Math.abs(Math.abs(u) - j) > .008)), ...jump, ...jump.map(u => -u)].sort((a, b) => a - b), bon = u => { const x = .645 * u, z = L.bonnetRear(x) + .003; return [x, hood(z, x), z]; }, at = (u, w) => { const a = bon(u), f = screen(u, 0), y0 = a[1] - .010, p = [lerp(a[0], f[0], w), lerp(y0, f[1] - .002, w) - .006 * Math.sin(Math.PI * w), lerp(a[2] + .004, f[2] + .001, w)]; return p; };
      const ws = coarse([.2, .4, .6, .8], [.5], []), edge = [...cx.map(u => [u, 0]), ...ws.map(w => [1, w]), ...cx.slice().reverse().map(u => [u, 1]), ...ws.slice().reverse().map(w => [-1, w])], slots = [];
      const seats = [.10, -.715]; // the two wipers come through here
      if (g.near) for (let i = -42; i <= 42; i++) { const u = i * .0195; if (Math.abs(u) > .80 || Math.abs(Math.abs(u) - .539) < .036 || seats.some(s => Math.abs(u - s) < .040)) continue; slots.push(onNet(S.roundRect(.0088, .54, .0040, 1).map(([a, b]) => [u + a, .47 + b]), cx, ws)); }
      if (g.near) { add('COWL', fill(edge, cx.slice(1, -1), ws, at, { out: UP, holes: slots }), 'black_paint'); add('COWL_SLOTS', shape(...slots.map(h => { const c = h.reduce((a, p) => [a[0] + p[0] / h.length, a[1] + p[1] / h.length], [0, 0]), m = at(...c), s = shape(); h.forEach((p, i) => { const a = at(...p), b = at(...h[(i + 1) % h.length]), e = mix(a, b, .5); s.quad(a, b, [b[0], b[1] - .010, b[2]], [a[0], a[1] - .010, a[2]]); const l = new Shape(); l.t = s.t.splice(-2); s.add(l.facing(sub(m, e))); }); return s; })), 'black'); }
      else add('COWL', fill(edge, cx.slice(1, -1), ws, at, { out: UP }), 'black_paint');
      // Below the slots it is dark, and the gap behind the bonnet has a floor.
      if (!g.far) add('COWL_FLOOR', shape(S.sheet(cx.map(u => [.02, .98].map(w => { const p = at(u, w); return [p[0], p[1] - .010, p[2]]; })), { out: UP }), S.sheet(cx.map(u => { const a = bon(u), b = at(u, 0); return [[a[0], a[1] - .030, a[2] - .016], [b[0], b[1] - .020, b[2] + .001]]; }), { out: UP }), S.sheet(cx.map(u => { const b = at(u, 0); return [[b[0], b[1], b[2]], [b[0], b[1] - .021, b[2]]]; }), { out: [0, 0, -1] })), 'dark');
      const side = along(z => z, L.bonnetRear(.645) + .003, -.462, coarse(.02, .04, .1));
      const sides = side.map(z => { const o = high(z, 4), u = clamp((z + .624) / .162, 0, 1), i = mix([.645, hood(-.624, .645), -.624], screen(1, 0), u); return [o, [i[0], Math.min(i[1], o[1] + .004), z], [i[0] - .001, i[1] - .03, z]]; }), [o0, i0, low0] = sides[0];
      add('COWL_SIDE', pair(shape(S.sheet(sides, { out: [-.3, 1, 0] }), new Shape().quad(o0, i0, low0, [o0[0], low0[1], o0[2]]).facing([0, 0, -1]))), 'paint', uv.top);
    }

    // ---- wipers: post, arm, blade with its bridge. Both lie at the foot of the glass and point to the car's right ----
    function wipers() {
      const metal = shape(), rubber = shape(), seg = coarse(14, 8, 4), on = (u, v, h) => plus(screen(u, v), screenN(u, clamp(v, .02, .98)), h);
      for (const [u0, u1] of [[.715, .02], [-.10, -.79]]) {
        const base = screen(u0, 0), foot = [base[0], base[1] - .008, base[2] - .030], N = unit([0, .93, -.36]), hub = plus(foot, N, .016), um = lerp(u0, u1, .62), end = on(um, .118, .0165);
        metal.add(turnedPart(plus(foot, N, -.006), N, [[0, .0115], [.010, .0110], [.0115, .0082], [.022, .0080], [.025, .0062], [.0255, 0]], seg));
        // The arm: a thick head at the post, then a flat bar that rises over the glass.
        const d = unit(sub(end, hub)), path = [plus(hub, d, -.008), plus(hub, d, .010), plus(hub, d, .045), plus(mix(hub, end, .35), N, .006), plus(mix(hub, end, .70), N, .004), end], size = [[.0070, .0050], [.0085, .0062], [.0068, .0052], [.0044, .0024], [.0038, .0020], [.0034, .0018]];
        metal.add(S.loft(path.map((p, i) => { const t = unit(sub(path[Math.min(5, i + 1)], path[Math.max(0, i - 1)])), W = unit(S.cross(N, t)), V = S.cross(t, W), [w, h] = size[i]; return [[-1, -.5], [-1, .5], [-.55, 1], [.55, 1], [1, .5], [1, -.5], [.55, -1], [-.55, -1]].map(([a, b]) => [0, 1, 2].map(k => p[k] + W[k] * w * a + V[k] * h * b)); }), { closed: true, caps: [true, true] }));
        // The blade follows the glass; a bridge with claws holds it.
        const us = along(u => u, um + .30, um - .30, coarse(.05, .12, .3)), low = us.map(u => on(u, .110, .0010)), up = us.map(u => on(u, .118, .0085)), n = us.length;
        rubber.add(S.loft(us.map((_, i) => { const a = low[i], b = up[i], w = [0, .0022, .0022]; return [a, plus(mix(a, b, .5), w, .5), plus(b, w), plus(b, w, -1), plus(mix(a, b, .5), w, -.5)]; }), { closed: true, caps: [true, true] }));
        if (g.far) continue;
        const bridge = along(k => k, -1, 1, coarse(.125, .34, 1)).map(k => { const u = um + .285 * k, h = .0095 + .0065 * (1 - k * k); return { a: on(u, .119, h), w: lerp(.0042, .0026, Math.abs(k)) }; });
        metal.add(S.loft(bridge.map(({ a, w }) => [[-w, 0], [-w, .0022], [w, .0022], [w, 0]].map(([p, q]) => [a[0], a[1] + p * .64 + q * .77, a[2] + p * .77 - q * .64])), { closed: true, caps: [true, true] }));
        for (const k of [-.98, -.5, .5, .98]) metal.add(round(.006, .0085, .010, ...on(um + .285 * k, .117, .0095), .0015));
      }
      add('WIPER_METAL', metal, 'alu'); add('WIPER_RUBBER', rubber, 'black');
    }
  };
};
