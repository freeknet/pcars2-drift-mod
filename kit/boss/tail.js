// Tail of the Boss 427: everything behind z = TAIL on the sides and behind LID_FRONT on top: ends of the quarters, boot lid, hollow rear
// panel with lamps, cap and lock, spoiler, bumper, valance, plate, underside. Sizes were measured in rear34.png with its solved camera.
// Borders: the quarter of sides.js and the sail of glass.js end at z = TAIL, body.high(TAIL, t), body.low(TAIL, y), body.house(TAIL, t).
// How it is built: a rim runs round the car's end (FACE). The green panel with the lamps lies DEEP behind it, under the lip of the lid.
'use strict';
const { spot } = require('../delorean/textures/sheet');
const F = require('./fittings');
const letters = require('./letters');
module.exports = body => {
  const { S, GAP, TAIL, add: put, pair, round, uv, grid, along, low, high, house, houseX, roof, creaseY, lines: L, strip, fill, spline, even } = body;
  const add = (name, geometry, ...rest) => put(name, F.clean(new S.Shape().add(geometry)), ...rest);
  const { lit, weave, rolled, onNet, screw, bead, stand, turnedPart, LID_FRONT, EDGE } = F, { lerp, clamp, mix, unit, dot, sub, Shape } = S;
  const back = [0, 0, 1], chrome = spot('chrome');
  const BG = L.bootGap, XG = BG + GAP / 2 + EDGE, XL = BG - GAP / 2 - EDGE; // edge of the quarter and of the lid, before they roll over
  const LOW = .338, LIP = .782, SHELF = .500, DEEP = .032;                  // lower edge of the car, lip of the lid, top of the valance, depth of the panel
  // The lid and the ends of the quarters lean forward towards their top. There the sky shows in them, while the panel below stays dark.
  const tailZ = (x, y) => { const d = Math.max(0, y - .785); return body.tailZ(x, y) - .22 * d * d / (d + .02); };
  const panelZ = (x, y) => tailZ(x, y) - DEEP, flatZ = x => body.tailZ(x, .80);   // flatZ: the same without the hollow in the middle

  // ---- how the skin turns round the end of the car ----
  // The whole section of the car at z: q 0..1 from the lower edge to the crease, 1..2 over the shoulder, 2..3 over the sail to the gap of the lid.
  const plain = (q, z) => q <= 1 ? [low(z, lerp(LOW, creaseY(z), q)), lerp(LOW, creaseY(z), q), z] : high(z, 4 * (q - 1));
  // sides.js smooths the crease away behind the rear arch, as in the photo, and lets it come back before TAIL. When it leaves it out up to
  // TAIL, set IRON to 1: then the same smooth curve goes on here. The two must change together, or the skins part at TAIL.
  const IRON = 0, UNDER = .10, ABOVE = .12, ironed = new Map();
  function iron([x, y, z]) {
    const c = creaseY(z), u = (y - c + UNDER) / (UNDER + ABOVE), v = 1 - u; if (!IRON || u <= 0 || v <= 0) return [x, y, z];
    let q = ironed.get(z);
    if (!q) {
      const topAt = h => { let a = 1, b = 2; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (plain(m, z)[1] < h) a = m; else b = m; } return plain(a, z)[0]; }, e = .004, y0 = c - UNDER, y1 = c + ABOVE;
      ironed.set(z, q = [low(z, y0), topAt(y1), (low(z, y0) - low(z, y0 - e)) / e, (topAt(y1 + e) - topAt(y1)) / e]);
    }
    return [v * v * (1 + 2 * u) * q[0] + u * u * (3 - 2 * u) * q[1] + (UNDER + ABOVE) * u * v * (v * q[2] - u * q[3]), y, z];
  }
  const contour = (q, z) => q <= 2 ? iron(plain(q, z)) : house(z, (q - 2) * houseX(z, XG));
  const END = 2.30, table = S.range(601, i => contour(i / 200, END)), way = table.reduce((a, p, i) => { a.push(i ? a[i - 1] + Math.hypot(p[0] - table[i - 1][0], p[1] - table[i - 1][1]) : 0); return a; }, []);
  const qAt = s => { let i = way.findIndex(v => v >= s); if (i <= 0) return i < 0 ? 3 : 0; return (i - 1 + (s - way[i - 1]) / (way[i] - way[i - 1])) / 200; }, sAt = q => { const i = Math.min(599, Math.floor(q * 200)); return lerp(way[i], way[i + 1], q * 200 - i); };
  // Its direction outwards, taken over a centimetre and a half, so that the small shelf at the crease does not kink the rounding.
  const outward = q => { const s = sAt(q), a = qAt(Math.max(0, s - .014)), b = qAt(Math.min(way.at(-1), s + .014)), A = contour(a, END), B = contour(b, END), n = unit([B[1] - A[1], A[0] - B[0], 0]), d = sub(contour(q, END + .01), contour(q, END - .01)); return unit([n[0], n[1], -(n[0] * d[0] + n[1] * d[1]) / d[2]]); };
  const faceN = (x, y) => F.normal((u, v) => [u, v, tailZ(u, v)], x, y, back);
  // One line of the rounding: from the skin at TAIL to the flat end. skin(z): point, N: its direction out, true0: its light at TAIL.
  function turnEnd(skin, N, true0, r, skinSteps, steps) {
    let z = 2.30, C, f;
    for (let k = 0; k < 12; k++) { const Q = skin(z); C = Q.map((v, i) => v - r * N[i]); f = faceN(C[0], C[1]); z += tailZ(C[0] + r * f[0], C[1] + r * f[1]) - (C[2] + r * f[2]); }
    const line = S.range(skinSteps + 1, k => { const zz = lerp(TAIL, z, k / skinSteps); return lit(skin(zz), F.slerp(true0, N, k / skinSteps)); });
    for (let k = 1; k <= steps; k++) { const n = F.slerp(N, f, k / steps); line.push(lit(C.map((v, i) => v + r * n[i]), n)); }
    return line;
  }
  const radius = q => lerp(.0135, .019, S.smooth(1.0, 1.6, q)) - .004 * S.smooth(2.2, 3, q);

  return detail => {
    const g = grid(detail), coarse = (a, b, c) => g.far ? c : g.near ? a : b, step = coarse(.02, .05, .12), O = [0, .62, 1.6];
    const shape = (...s) => new Shape().add(...s.flat());
    // ---- end of the quarter ----
    const total = way.at(-1), sc = sAt(1), qs = [...along(s => s, 0, sc, coarse(.009, .05, .16)).map(s => [qAt(s), -1]), ...along(s => s, sc, total, coarse(.008, .035, .10)).map(s => [qAt(s), 1])];
    qs[0][0] = 0; qs.at(-1)[0] = 3;
    const e = 1e-3, kink = qs.findIndex(q => q[1] > 0); qs[kink - 1][0] = qs[kink][0] = 1;
    const light = ([q, side]) => { const [a, b] = side < 0 ? [Math.max(0, q - e), Math.min(1, q + e)] : [Math.max(1, q - e), Math.min(3, q + e)], n = unit(S.cross(sub(contour(b, TAIL), contour(a, TAIL)), sub(contour(q, TAIL + e), contour(q, TAIL - e)))); return n[0] * .8 + n[1] * .5 < 0 ? n.map(v => -v) : n; };
    const ends = qs.map(o => turnEnd(z => contour(o[0], z), outward(o[0]), light(o), radius(o[0]), coarse(2, 1, 1), coarse(9, 3, 1)));
    // On the side it reads the paint of the flank, so that the stripe of the quarter runs on round the corner.
    const wrap = (p, f) => f[2] > .75 || p[2] > 2.33 ? uv.rear(p) : f[1] > .62 ? uv.top(p) : uv.side(p);
    // A tongue goes on a centimetre under the skin of the quarter and of the sail, so that no light falls through the joint.
    const tongue = ends.map(r => { const n = r[0].slice(3); return [[.0012, -.012], [.0012, .003]].map(([d, z]) => lit([r[0][0] - n[0] * d, r[0][1] - n[1] * d, TAIL + z], n)); });
    add('CORNER', pair(shape(...[ends, tongue].flatMap(r => [weave(r.slice(0, kink)), weave(r.slice(kink))]))), 'paint', wrap);

    // ---- the rim round the end: from the rounding inwards to the edge of the hollow, and the valance under the bumper ----
    const outer = ends.filter((_, i) => i !== kink).map(r => r.at(-1).slice(0, 2)), xg = outer.at(-1)[0], sag = x => outer[0][1] - .011 * (1 - (Math.abs(x) / outer[0][0]) ** 4);
    // The edge of the hollow, from the middle of the valance round the lamp to the gap of the lid.
    const E = [[0, SHELF], ...S.rounded([[0, SHELF, 0], [.822, SHELF, .035], [.812, .600, .06], [.7965, .655, .05], [.784, .705, .06], [.785, LIP - .001, .030], [xg, LIP - .001, 0]], coarse(6, 3, 1)).slice(1)];
    const evenE = even(E, coarse(70, 24, 12)); evenE[0] = E[0]; evenE[evenE.length - 1] = E.at(-1);
    const faceAt = (x, y) => [x, y, tailZ(x, y)], xs = along(x => x, 0, .84, coarse(.03, .09, .3)).slice(1, -1), ys = along(y => y, .30, .90, coarse(.025, .07, .2));
    const dense = onNet(evenE, xs, ys); dense.length -= dense.length - 1 - dense.findIndex(p => p === evenE.at(-1)); // the line is open, the way back to its start is left out
    const rimLine = [...outer, ...along(y => [xg, y], outer.at(-1)[1], LIP - .001, coarse(.03, .06, .2)).slice(1, -1), ...dense.slice().reverse(), ...along(x => [x, sag(x)], 0, outer[0][0], coarse(.03, .10, .4)).slice(0, -1)];
    add('FACE', pair(fill(rimLine, xs, ys, faceAt, { out: back })), 'paint', uv.rear);
    // From the rim a small rounding and a slanting wall lead down to the panel.
    const round0 = .0045, reach = g.far ? 0 : g.near ? .008 : .014, // the direction comes from points a little further off, because some lie almost on each other
      far = (i, k) => { let j = i; while (dense[j + k] && (j === i || Math.hypot(dense[j][0] - dense[i][0], dense[j][1] - dense[i][1]) < reach)) j += k; return dense[j]; };
    const wallN = dense.map((p, i) => { const a = far(i, -1), b = far(i, 1), t = Math.hypot(b[0] - a[0], b[1] - a[1]); return i === 0 ? [0, 1] : [-(b[1] - a[1]) / t, (b[0] - a[0]) / t]; });
    const slant = dense.map(p => lerp(.004, .011, S.smooth(.730, .762, p[0]) * S.smooth(.776, .752, p[1]))), wall = dense.map(([x, y], i) => {
      const m = wallN[i], z = tailZ(x, y), n = coarse(3, 1, 1), w = slant[i], out = S.range(n + 1, k => { const a = Math.PI / 2 * k / n, c = Math.cos(a), q = Math.sin(a); return lit([x + m[0] * round0 * q, y + m[1] * round0 * q, z - round0 * (1 - c)], [m[0] * q, m[1] * q, c]); });
      const P = [x + m[0] * (round0 + w), y + m[1] * (round0 + w)], end = [P[0], P[1], panelZ(...P) - .0015], h = Math.hypot(w, DEEP), nn = [m[0] * DEEP / h, m[1] * DEEP / h, w / h];
      out.push(lit(end, nn)); return out;
    });
    add('FACE_WALL', pair(weave(wall)), 'paint', uv.rear);
    // The gap beside the lid: the quarter rolls over there too.
    const inQ = (q, w) => { const z = lerp(TAIL, 2.30, w); return contour(q, z); };
    add('FACE_GAP', pair(shape(gapEdge(ends.at(-1), 1), rolled(faceAt, rimLine, { out: back, depth: .012, steps: coarse(3, 2, 1), keep: (p, q) => Math.abs(p[0] - xg) < 1e-6 && Math.abs(q[0] - xg) < 1e-6 }))), 'paint', uv.rear);
    // The edge along a line of lit points that runs beside the gap; side +1: the car lies to the left of the gap.
    function gapEdge(line, side) {
      const n = coarse(3, 2, 1); return weave(line.map(p => { const N = p.slice(3), T = unit(sub([-side, 0, 0], N.map(v => v * -side * N[0]))), out = S.range(n + 1, k => { const a = Math.PI / 2 * k / n, c = Math.cos(a), q = Math.sin(a); return lit([0, 1, 2].map(j => p[j] + EDGE * ((c - 1) * N[j] + q * T[j])), N.map((v, j) => v * c + T[j] * q)); }); const l = out.at(-1); out.push(lit(F.plus(l, N, -.012), T)); return out; }));
    }

    // ---- the green panel, a little hollow ----
    const foot = wall.map((r, i) => [r.at(-1)[0] - (i ? wallN[i][0] * .003 : 0), r.at(-1)[1] - wallN[i][1] * .003]), // the panel goes on a little under the wall
       topY = LIP + .012, frame = LAMP(coarse(6, 3, 1));
    const panelLine = [...foot, [foot.at(-1)[0], topY], ...along(x => [x, topY], foot.at(-1)[0], 0, coarse(.05, .15, .3)).slice(1), ...along(y => [0, y], topY, foot[0][1], coarse(.025, .07, .2)).slice(1, -1)];
    add('PANEL', pair(fill(panelLine, xs, along(y => y, .46, .80, coarse(.017, .055, .17)), (x, y) => [x, y, panelZ(x, y)], { out: back, holes: [frame.at(.003)] })), 'paint', uv.rear);

    // ---- boot lid: one surface from the front gap over the rounding down to the lip. x across; w < 0 deck, 0..1 rounding, > 1 the rear face in metres ----
    const kept = new Map(), lidLine = x => { const k = Math.round(x * 1e6); let r = kept.get(k); if (!r) { const N = F.normal((u, v) => [u, roof(v, u), v], x, END, [0, 1, .3]), R = radius(3); let z = END, C, f; for (let j = 0; j < 12; j++) { C = [x, roof(z, x), z].map((v, i) => v - R * N[i]); f = faceN(C[0], C[1]); z += tailZ(C[0] + R * f[0], C[1] + R * f[1]) - (C[2] + R * f[2]); } kept.set(k, r = { z, C, f, N, R, y: C[1] + R * f[1], x: C[0] + R * f[0] }); } return r; };
    const lid = (x, w) => { const r = lidLine(x); if (w <= 0) return [x, roof(r.z + w, x), r.z + w]; if (w <= 1) { const n = F.slerp(r.N, r.f, w); return r.C.map((v, i) => v + r.R * n[i]); } const y = r.y - (w - 1); return [r.x, y, tailZ(r.x, y)]; };
    const lx = along(x => x, -XL, XL, coarse(.028, .1, .56)), wx = [...along(w => w, -.44, 0, coarse(.028, .10, .22)), ...S.range(coarse(7, 3, 1), k => (k + 1) / coarse(7, 3, 1)), ...along(w => w, 1, 1.12, coarse(.022, .05, .12)).slice(1, -1)];
    const frontW = x => LID_FRONT + GAP / 2 + EDGE - lidLine(x).z, lipW = x => 1 + lidLine(x).y - LIP, sideW = [...along(k => k, 0, 1, coarse(.06, .2, .5)).map(k => lerp(frontW(XL), 0, k)), ...S.range(coarse(7, 3, 1), k => (k + 1) / coarse(7, 3, 1)), ...along(k => k, 1, lipW(XL), coarse(.02, .05, .1)).slice(1, -1)];
    const lidEdge = onNet([...lx.slice(0, -1).map(x => [x, frontW(x)]), ...sideW.map(w => [XL, w]), ...lx.slice().reverse().map(x => [x, lipW(x)]), ...sideW.slice(1).reverse().map(w => [-XL, w])], lx, wx);
    const lidOut = p => [0, 1, p[2] > 2.28 ? 1.6 : .1], byLid = (p, f) => f[2] > .7 ? uv.rear(p) : uv.top(p);
    add('BOOTLID', fill(lidEdge, lx, wx, lid, { out: lidOut }), 'paint', byLid);
    const lip = (p, q) => p[1] > 1.02 && q[1] > 1.02 && Math.abs(p[0] - q[0]) > 1e-6;
    add('BOOTLID_EDGE', shape(rolled(lid, lidEdge, { out: lidOut, depth: .011, steps: coarse(3, 2, 1), keep: (p, q) => !lip(p, q) }), rolled(lid, lidEdge, { out: lidOut, r: .004, depth: DEEP - .0065, steps: coarse(4, 2, 1), keep: lip })), 'paint', byLid);
    // Under the gaps lies a black gutter, or the inside of the car would show through.
    if (!g.far) {
      const gutter = sideW.map(w => { const p = lid(XL, w), n = F.normal(lid, XL - 1e-3, w, lidOut); return [-.012, .020].map(d => [p[0] + d - n[0] * .015, p[1] - n[1] * .015, p[2] - n[2] * .015]); });
      add('BOOT_SHADE', shape(pair(S.sheet(gutter, { out: p => [0, 1, p[2] > 2.28 ? 1.6 : .1] })), S.sheet([-.014, .016].map(d => lx.map(x => [x, roof(LID_FRONT + d, x) - .015, LID_FRONT + d])), { out: [0, 1, 0] })), 'black');
    }

    // ---- lamps ----
    lamps();
    function lamps() {
      const n = coarse(6, 3, 1), z = (x, d) => flatZ(x) - DEEP + d, loop = (e, d) => frame.at(e).map(([x, y]) => [x, y, z(x, d)]);
      // The frame: a raised black rim, a step inside it, and a plate with the three openings.
      const steps = g.far ? [[0, -.012], [0, .014], [.016, .008]] : [[0, -.014], [0, .0105], [.0012, .0132], [.0036, .0146], [.0085, .0146], [.0110, .0132], [.0118, .0085], [.0150, .0080], [.0162, .0066], [.0170, .0046]];
      add('LAMP_FRAME', pair(S.loft(steps.map(q => loop(...q)), { closed: true, caps: [false, false] }).facing(p => [0, 0, 1])), 'black_paint');
      const open = LENS.map(x => frame.lens(x, 0, n)), inner = frame.at(.0158), d0 = g.far ? .008 : .0060; // the plate goes on a little under the frame
      add('LAMP_PLATE', pair(fill(inner, along(x => x, .40, .76, coarse(.03, .09, .4)), along(y => y, .54, .78, coarse(.03, .08, .3)), (x, y) => [x, y, z(x, d0)], { out: back, holes: open })), 'black_paint');
      if (!g.far) add('LAMP_WELL', pair(shape(...open.map((o, i) => { const c = [LENS[i], frame.y]; return weave([[0, 0], [.0006, -.0012], [.0014, -.0018], [.0016, -.012]].map(([e, d], k) => o.map(([x, y]) => { const s = S.unit([c[0] - x, c[1] - y, 0]), p = frame.pull([x, y], c, e); return lit([p[0], p[1], z(x, d0 + d)], k < 1 ? [0, 0, 1] : k < 2 ? unit([s[0], s[1], .8]) : [s[0], s[1], .1]); })), { closed: true }); }))), 'black_paint');
      // One lens: a red block with a rounded edge, upright ribs in its face, and a field of bright points that belongs to the brake lamp.
      LENS.forEach((cx, i) => {
        const w = frame.w, h = frame.h, r = .013, top = d0 - .0008, red = shape(), at = (x, y, d) => [cx + x, frame.y + y, z(cx + x, d)], ring = (e, d) => S.roundRect(w - 2 * e, h - 2 * e, Math.max(.002, r - e), n).map(([x, y]) => at(x, y, d));
        if (g.far) red.add(S.loft([ring(.001, -.010), ring(.001, top)], { caps: [false, true] }).facing(back));
        else {
          const edge = [[.0016, -.012], [.0016, top - .0030], [.0024, top - .0008], [.0042, top], [.0062, top - .0002], [.0072, top - .0022], [.0076, top - .0050]];
          red.add(S.loft(edge.map(q => ring(...q)), { caps: [false, false] }).facing(back));
          // The ribs stand in a shallow tray inside the edge.
          const iw = w / 2 - .0068, ih = h / 2 - .0068, ribs = coarse(12, 6, 1), per = coarse(6, 2, 1), cols = S.range(ribs * per + 1, k => { const x = lerp(-iw, iw, k / (ribs * per)), u = (k % per) / per; return [x, top - .0022 + .0011 * Math.sin(Math.PI * u)]; });
          const cut = x => { const d = Math.abs(x) - (iw - .0058); return d > 0 ? ih - .0058 + Math.sqrt(Math.max(0, .0058 ** 2 - d * d)) : ih; };
          red.add(S.sheet([-1, -.34, .34, 1].map(v => cols.map(([x, d]) => at(x, v * cut(x), d))), { out: back }));
        }
        add('LAMP' + i, pair(red), 'red', null, { lamp: 'tail' });
        if (g.near) {
          const dots = shape(), nx = 4, ny = 15, seg = 6;
          for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) { const x = lerp(-.0215, .0215, a / (nx - 1)), y = lerp(-.058, .058, b / (ny - 1)), c = at(x, y, top + .0004), rr = .0042, foot = S.range(seg, k => { const t = (k + .5) / seg * S.TAU; return at(x + rr * Math.cos(t), y + rr * Math.sin(t) * .86, top - .0024); }), mid = S.range(seg, k => { const t = (k + .5) / seg * S.TAU; return at(x + rr * .6 * Math.cos(t), y + rr * .6 * Math.sin(t) * .86, top - .0004); }); dots.add(S.loft([foot, mid], { caps: [false, true] }).facing(back)); }
          add('LAMP_POINTS' + i, pair(dots), 'ledRed', null, { lamp: 'brake' });
        } else if (!g.far) add('LAMP_POINTS' + i, pair(S.box(.047, .122, .003, { place: p => at(p[0], p[1], top - .0004 + p[2]) })), 'ledRed', null, { lamp: 'brake' });
      });
    }

    // ---- cap with the horse, lock ----
    const disc = (name, x, y, profile, look, seg = coarse(48, 20, 8)) => add(name, turnedPart([x, y, panelZ(x, y)], back, profile, seg), look);
    disc('CAP_ROUND', 0, .657, g.far ? [[0, .054], [.013, .052], [.013, 0]] : [[-.002, .054], [.0085, .054], [.0115, .0530], [.0130, .0505], [.0130, .0455], [.0118, .0445], [.0118, .0435], [.0132, .0425], [.0136, .0400], [.0126, .0380], [.0126, 0]], 'glossBlack');
    if (!g.far) {
      add('CAP_HORSE', letters.solid(letters.horse({ width: .083, detail }), .0020, { bevel: .0004, place: S.frame([0, .657, panelZ(0, .657) + .0126], [-1, 0, 0], [0, 1, 0], [0, 0, 1]) }), 'vermilion');
      add('CAP_RING', S.lathe([[.0131, .0492], [.0137, .0488], [.0137, .0472], [.0131, .0468]], coarse(48, 20, 8)).map(([a, b, c]) => [b, .657 + c, panelZ(0, .657) + a]).facing(back), 'steel');
      if (g.near) add('BOOT_LOCK_SLOT', round(.0030, .0095, .0012, 0, .749, panelZ(0, .749) + .0078, .0004), 'dark');
    }
    disc('BOOT_LOCK', 0, .749, g.far ? [[0, .015], [.007, .010], [.007, 0]] : [[-.002, .0160], [.0030, .0158], [.0045, .0142], [.0045, .0120], [.0062, .0114], [.0075, .0100], [.0075, 0]], 'polish', coarse(24, 12, 6));

    spoiler(); bumper(); under();

    // ---- spoiler: three pieces. A black blade leans back from the deck; below its rear edge a flat flange with tabs is screwed to the lid ----
    function spoiler() {
      const R = (x, y) => tailZ(x, y), H = .5515, h2 = u => (u / H) ** 2;
      // Outer piece, from the gap round the shoulder to its tip: upper edge, lower edge of the blade, lower edge of the flange.
      const topC = [[.5655, .9970], [.650, .9925], [.710, .9880], [.748, .9815], [.775, .9705], [.795, .9535], [.808, .9300], [.8145, .902], [.8160, .870], [.8135, .842], [.8085, .8235]];
      const lowC = [[.5655, .9255], [.640, .9235], [.695, .9190], [.733, .9115], [.757, .9020], [.775, .8900], [.788, .8760], [.797, .8610], [.803, .8460], [.8065, .8325], [.8075, .8225]];
      const flaC = [[.5610, .8810], [.630, .8800], [.690, .8780], [.735, .8730], [.760, .8640], [.775, .8530], [.786, .8400], [.795, .8290], [.8045, .8215]];
      const n = coarse(44, 14, 4), smooth = p => even(S.curve(p, 8), n + 1), T = smooth(topC), K = smooth(lowC);
      const nearest = a => p => { let b = [9]; for (let i = 0; i + 1 < a.length; i++) { const u = [a[i + 1][0] - a[i][0], a[i + 1][1] - a[i][1]], t = clamp(((p[0] - a[i][0]) * u[0] + (p[1] - a[i][1]) * u[1]) / (u[0] ** 2 + u[1] ** 2), 0, 1), q = mix(a[i], a[i + 1], t), d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < b[0]) b = [d, q]; } return b[1]; };
      const atSkin = nearest(S.range(201, i => contour(1 + i / 100, 2.262))), atEnd = nearest(ends.slice(kink).map(r => r.at(-1))), bendy = coarse(5, 3, 2), turns = bendy;
      // Where the blade stands on the skin: 5 cm before its rear edge, at the tip only a finger's breadth.
      const footOf = (p, r, fold) => { const a = atSkin(p), b = atEnd(p), z = r - lerp(.050, .012, S.smooth(.45, 1, fold)), q = mix(a, b, clamp((z - 2.262) / (b[2] - 2.262), 0, 1) ** 2); return [q[0] - .0015, q[1] - .0015, z]; };
      // One section: foot on the deck, front face hollow like a ski jump, upper edge, rear face, lower edge, and back under to the flange.
      const section = (t, k, a, fold) => {
        const r = R(...k), zt = r + .052 - .028 * fold, zk = r + .046 - .028 * fold, inner = d => mix(t, k, d / .075), front = S.range(bendy, i => { const u = (i + 1) / (bendy + 1), s = Math.sin(Math.PI * u) / .075; return [lerp(a[0], t[0], u) + (k[0] - t[0]) * .013 * s, lerp(a[1], t[1], u) + (k[1] - t[1]) * .013 * s, lerp(a[2], zt - .005, u) + .012 * s * Math.hypot(k[0] - t[0], k[1] - t[1])]; });
        const u0 = mix(k, t, .10), k0 = mix(k, t, -.04);
        // Underneath it goes back to the foot, always a sheet's thickness behind the hollow of the front face.
        const m = Math.hypot(k[0] - t[0], k[1] - t[1]), way = [(k[0] - t[0]) / m, (k[1] - t[1]) / m], drop = p => (p[0] - t[0]) * way[0] + (p[1] - t[1]) * way[1], face = [a, ...front, [...t, zt]];
        const behind = (p, w) => { const j = Math.max(0, face.findIndex((q, h) => h && q[2] >= p[2]) - 1), f = mix(face[j], face[j + 1], clamp((p[2] - face[j][2]) / (face[j + 1][2] - face[j][2]), 0, 1)), d = Math.max(0, drop(f) + w - drop(p)); return [p[0] + way[0] * d, p[1] + way[1] * d, p[2]]; };
        const last = behind([...k0, r + .0010], .0036), under = S.range(turns, i => { const z = Math.min(face[turns - i][2], last[2] - .0015 * (i + 1)), p = mix(last, a, (last[2] - z) / (last[2] - a[2])); return behind(p, .0040); });
        return [a, ...front, [...inner(.0012), zt - .0052], [...t, zt - .0035], [...t, zt - .0012], [...inner(.0016), zt], [...mix(t, k, .35), lerp(zt, zk, .35) - .0012], [...mix(t, k, .70), lerp(zt, zk, .70) - .0014], [...mix(t, k, .975), zk], [...k, zk - .0014], [...k, zk - .0034], behind([...u0, r + .0085], .0030), behind([...k0, r + .0085], .0034), last, ...under];
      };
      // The faces of a blade are smoothed one by one and meet in clear edges; its two ends are closed.
      const J = bendy + 1, faces = [[0, J], [J, J + 3], [J + 3, J + 6], [J + 6, J + 8], [J + 8, J + 10], [J + 10, J + 11], [J + 11, J + 12 + turns]];
      const wing = (name, rows) => {
        const mid = rows.map(r => r.reduce((a, p) => a.map((v, k) => v + p[k] / r.length), [0, 0, 0])), s = shape(), m = rows.length;
        // All sections run the same way round, so one sign holds for the whole blade. The volume it closes in tells which.
        const loops = rows.map(r => [...r, r[0]]), light = (a, b, i, j) => { const u = sub(loops[Math.min(m - 1, i + 1)][j], loops[Math.max(0, i - 1)][j]), v = sub(loops[i][Math.min(b, j + 1)], loops[i][Math.max(a, j - 1)]); return unit(S.cross(u, v)); };
        let volume = 0; for (let i = 0; i + 1 < m; i++) for (let j = 0; j + 1 < loops[i].length; j++) { const [a, b, c, d] = [loops[i][j], loops[i + 1][j], loops[i + 1][j + 1], loops[i][j + 1]].map(p => sub(p, mid[m >> 1])); volume += dot(a, S.cross(b, c)) + dot(a, S.cross(c, d)); }
        const sign = Math.sign(volume);
        for (const [a, b] of faces) s.add(weave(loops.map((r, i) => S.range(b - a + 1, j => lit(r[a + j], light(a, b, i, a + j).map(q => q * sign))))));
        for (const [i, k] of [[0, 1], [m - 1, m - 2]]) { const c = new Shape(); for (const [a, b, d] of S.flatCut(rows[i])) c.tri(rows[i][a], rows[i][b], rows[i][d]); s.add(c.facing(sub(mid[i], mid[k]))); }
        add(name, s, 'black_paint');
      };
      const cx = along(x => x, -H, H, coarse(.028, .1, .56)), topY = x => 1.0010 - .0035 * h2(x), lowY = x => .9340 - .0080 * h2(x), flaY = x => .8895 - .0080 * h2(x);
      const deck = (x, z) => [x, roof(z, x) - .0015, z];
      wing('SPOILER', cx.map(x => section([x, topY(x)], [x, lowY(x)], deck(x, R(x, .9) - .050), 0)));
      for (const [name, k] of [['SPOILER_LEFT', 1], ['SPOILER_RIGHT', -1]]) {
        // The nearest place on the skin jumps from line to line of it; smoothed, the blade shines without waves.
        let feet = K.map((q, i) => footOf(q, R(...q), i / n));
        for (let k = coarse(6, 2, 0); k--;) feet = feet.map((p, i) => i && i < n ? p.map((v, j) => (feet[i - 1][j] + 2 * v + feet[i + 1][j]) / 4) : p);
        const rows = T.map((t, i) => section(t, K[i], feet[i], S.smooth(.45, 1, i / n)));
        wing(name, rows.map(r => r.map(([x, y, z]) => [x * k, y, z])));
      }
      // Flange: a plate a hand's breadth lower, with three tabs on the lid and a round of small screws.
      const lift = .0072, on = (x, y) => [x, y, R(x, y) + lift], tab = c => { const o = []; const put = (x, y) => o.push([c + x, y]); const b = flaY(c); for (const [x, y] of [[.0340, 0], [.0270, -.0015], [.0215, -.0065], [.0185, -.0130], [.0170, -.0215]]) put(x, b + y); for (let i = 1; i < coarse(8, 4, 2); i++) { const a = Math.PI * i / coarse(8, 4, 2); put(.0170 * Math.cos(a), b - .0225 - .0170 * Math.sin(a)); } for (const [x, y] of [[-.0170, -.0215], [-.0185, -.0130], [-.0215, -.0065], [-.0270, -.0015], [-.0340, 0]]) put(x, b + y); return o; };
      const tabs = g.far ? [] : [.392, 0, -.392], r0 = .010, HF = .5490, line = [];
      let rest = along(x => x, HF - r0, -HF + r0, coarse(.03, .1, .55));
      for (const t of tabs) { line.push(...rest.filter(x => x > t + .038).map(x => [x, flaY(x)]), ...tab(t)); rest = rest.filter(x => x < t - .038); }
      line.push(...rest.map(x => [x, flaY(x)]));
      const turnC = (x, k) => S.range(coarse(4, 2, 1), i => { const a = Math.PI / 2 * (i + (k > 0 ? 0 : 1)) / coarse(4, 2, 1); return k > 0 ? [HF - r0 + r0 * Math.cos(a), flaY(HF) + r0 - r0 * Math.sin(a)] : [-HF + r0 - r0 * Math.sin(a), flaY(HF) + r0 - r0 * Math.cos(a)]; });
      const upper = along(x => [x, lowY(x) - .0068], -HF, HF, coarse(.05, .15, .6)), flange = [...upper, ...turnC(HF, 1), ...line, ...turnC(HF, -1)];
      const nf = coarse(26, 10, 4), lowF = even(S.curve(flaC, 8), nf + 1), vx = along(x => x, -HF, HF, coarse(.04, .14, .6)), vy = [.878, .905], plate = (name, o0, gx, k = 1) => { const o = onNet(o0, gx, vy); const f = k > 0 ? on : (x, y) => { const p = on(-x, y); return [x, p[1], p[2]]; }; add(name, shape(fill(o, gx, vy, f, { out: back }), ...(g.near ? [fill(o, gx, [], (x, y) => { const p = f(x, y); return [p[0], p[1], p[2] - .0030]; }, { out: [0, 0, -1] })] : []), rolled(f, o, { out: back, r: .0012, depth: .009, steps: coarse(2, 1, 1), keep: (p, q) => Math.abs(p[0]) < .5505 ? Math.max(p[1], q[1]) < lowY(p[0]) - .0080 : Math.abs(p[0]) + Math.abs(q[0]) < 1.1225 || [p, q].every(a => lowF.some((b, i) => i < nf && Math.abs(Math.hypot(Math.abs(a[0]) - b[0], a[1] - b[1]) + Math.hypot(lowF[i + 1][0] - Math.abs(a[0]), lowF[i + 1][1] - a[1]) - Math.hypot(lowF[i + 1][0] - b[0], lowF[i + 1][1] - b[1])) < 1e-6)) })), 'black_paint'); };
      plate('SPOILER_FLANGE', flange, vx);
      const upF = even(S.curve(lowC, 8), nf + 1).map((p, i) => mix(p, lowF[i], .17)), side = [...lowF, ...upF.slice(0, -1).reverse()], sideR = side.map(([x, y]) => [-x, y]);
      const gx = along(x => x, .56, .81, coarse(.03, .09, .3));
      plate('SPOILER_FLANGE_LEFT', side, gx); plate('SPOILER_FLANGE_RIGHT', sideR, gx.map(x => -x).reverse());
      if (g.far) return;
      // Screws: big ones through the blade where the struts hold it, one in each tab, small ones along the flange.
      const seg = coarse(12, 6, 4), bolts = shape(), rear = (x, y) => { const X = Math.abs(x), t = X > .556 ? topC[0][1] - .004 : topY(x), k = X > .556 ? .9245 : lowY(x), u = (t - y) / (t - k), r = R(x, k); return [x, y, lerp(r + .052, r + .046, u) - .0012]; };
      for (const x of [.613, .492, 0, -.492, -.613]) bolts.add(screw(rear(x, .9770), unit([0, .09, 1]), .0062, seg));
      for (const t of tabs) bolts.add(screw(on(t, flaY(t) - .0205), back, .0060, seg));
      add('SPOILER_SCREWS', bolts, 'steel');
      if (g.near) { const small = shape(); for (const k of [1, -1]) for (const [x, y] of [[.580, .8925], [.632, .8918], [.685, .8895], [.732, .8850], [.7905, .8440]]) small.add(screw([k * x, y, on(x, y)[2]], back, .0030, 7)); for (const x of [.52, .30, .20, .10, -.10, -.20, -.30, -.52]) small.add(screw(on(x, .9080), back, .0028, 7)); add('SPOILER_SCREWS_SMALL', small, 'steel'); }
      // Struts from the deck to the front of the blade, with ball ends.
      const rods = shape(), balls = shape(), feet = shape(), rs = coarse(10, 6, 4);
      for (const [x, fx, fz] of [[.613, .634, 2.020], [.492, .502, 1.995], [0, 0, 1.985], [-.492, -.502, 1.995], [-.613, -.634, 2.020]]) {
        const p = rear(x, .9700), a = [x, .9700, p[2] - .0135], N = F.normal((u, v) => [u, roof(v, u), v], fx, fz, [0, 1, 0]), f = [fx, roof(fz, fx), fz], b = F.plus(f, N, .0125), d = unit(sub(b, a)), A = F.plus(a, d, .012), B = F.plus(b, d, -.012);
        rods.add(S.tube([A, F.plus(A, d, .03), F.plus(B, d, -.03), B], .0042, { seg: rs }));
        if (g.near) for (const [q, k] of [[A, 1], [B, -1]]) rods.add(F.hex(F.plus(q, d, k * .004), d.map(v => v * k), .0066, .010));
        for (const q of [a, b]) balls.add(S.tube([F.plus(q, d, -.0078), F.plus(q, d, -.004), F.plus(q, d, .004), F.plus(q, d, .0078)], t => t < .2 || t > .8 ? .0045 : .0082, { seg: coarse(10, 6, 4) }));
        feet.add(turnedPart(F.plus(f, N, -.001), N, [[0, .0135], [.0032, .0130], [.0036, .0062], [.0115, .0050], [.0115, 0]], coarse(16, 8, 4)));
        balls.add(S.tube([a, [x, .9715, p[2] - .001]], .0040, { seg: 6 }));
      }
      add('SPOILER_STAYS', rods, 'polish'); add('SPOILER_BALLS', balls, 'polish'); add('SPOILER_FEET', feet, 'steel');
    }

    // ---- chrome bumper: across s -7 .. 7, height h -1 .. 1. Its face leans back above a soft edge, so the upper half mirrors the sky ----
    function bumper() {
      const D = spline([[-1, .0100], [-.92, .0190], [-.75, .0270], [-.45, .0325], [-.12, .0378], [.06, .0422], [.18, .0438], [.28, .0425], [.45, .0350], [.70, .0225], [.90, .0110], [1, .0040]]);
      // Round the corner it flattens, so that its ends lie outside the paint of the quarter. At the ends the upper edge rises: it stays high on the side of the car and round the corner.
      const upper = s => .034 * S.smooth(3.2, 4.9, Math.abs(s)) - .038 * S.smooth(4.7, 7.6, Math.abs(s));
      // The line of the bumper is a table; averaged over a short way round the corner it gives a chrome without waves.
      const soft = [1, 6, 15, 20, 15, 6, 1], rail = s => { const e = lerp(.02, .16, S.smooth(3, 5, Math.abs(s))), o = { at: [0, 0, 0], out: [0, 0, 0], half: 0 }; soft.forEach((w, i) => { const b = L.rearBumper(clamp(s + (i - 3) * e, -7, 7)); for (let k = 0; k < 3; k++) { o.at[k] += b.at[k] * w / 64; o.out[k] += b.out[k] * w / 64; } o.half += b.half * w / 64; }); o.out = unit(o.out); return o; };
      const at = (s, h) => { const b = rail(s), d = (D(h)[0] - .040) * lerp(1, .13, S.smooth(4.4, 6.2, Math.abs(s))); return [b.at[0] + b.out[0] * d, b.at[1] + h * b.half + Math.max(0, h) * upper(s), b.at[2] + b.out[2] * d]; }, out = p => [p[0] * .9, .2, 1];
      // Its lower edge steps up round the plate and rises towards the ends.
      const sx = x => x / .30, plateCut = [[sx(.182), -1], [sx(.172), -.93], [sx(.1665), -.80], [sx(.1665), -.42], [sx(.162), -.29], [sx(.150), -.22]], low0 = s => -1 + 1.45 * S.smooth(5.25, 7.05, Math.abs(s)) ** 1.6;
      const right = along(s => [s, low0(s)], sx(.182), 6.78, coarse(.12, .4, 1)).slice(1), half = [...plateCut.slice().reverse(), ...right], bend = (a, b, c) => S.range(coarse(6, 3, 1), (i, n) => { const t = (i + 1) / (n + 1); return mix(mix(a, b, t), mix(b, c, t), t); }), kx = low0(6.78), tip = [...bend([6.78, kx], [7, kx + .11], [7, .60]), [7, .60], [7, .76], ...bend([7, .76], [7, 1], [6.80, 1])], topR = along(s => [s, 1], 6.80, -6.80, coarse(.12, .4, 1));
      const line = [...half.slice().reverse().map(([s, h]) => [-s, h]), ...half, ...tip, ...topR, ...tip.slice().reverse().map(([s, h]) => [-s, h])];
      const ss = along(s => s, -7, 7, coarse(.14, .35, 1.4)), hs = coarse(S.range(13, i => -1 + (i + 1) / 7), [-.7, -.3, .05, .18, .35, .7], [.18]);
      const o = onNet(line, ss, hs), skin = fill(o, ss, hs, at, { out }), edge = rolled(at, o, { out, r: .0030, turn: 150, steps: coarse(4, 3, 1), depth: .010 });
      add('BUMPER_REAR', shape(skin, edge), 'chrome', chrome);
      // Its hollow back is black, seen from below and through the slot above.
      const inner = along(s => s, -6.8, 6.8, coarse(.2, .5, 2)), low1 = s => Math.abs(s) < sx(.19) ? -.12 : low0(s) + .10, inset = [...inner.map(s => [s, low1(s)]), ...inner.slice().reverse().map(s => [s, .90])], rearAt = (s, h) => { const p = at(s, h), b = L.rearBumper(s); return [p[0] - b.out[0] * .0055, p[1], p[2] - b.out[2] * .0055]; };
      if (!g.far) add('BUMPER_BACK', fill(inset, ss.filter((_, i) => i % 2 === 0), hs.filter((_, i) => i % 2 === 0), rearAt, { out: p => out(p).map(v => -v) }), 'black');
      if (g.far) return;
      const bolts = shape(), N = (s, h) => F.normal(at, s, h, out);
      for (const k of [-1, 1]) for (const h of [.70, -.52]) { const s = k * 2; bolts.add(turnedPart(at(s, h), N(s, h), [[-.001, .0125], [.0012, .0125], [.0040, .0112], [.0066, .0075], [.0076, 0]], coarse(16, 8, 4))); }
      add('BUMPER_BOLTS', bolts, 'polish');
      add('BUMPER_BRACKETS', shape(...[-.55, .55, -.24, .24].map(x => round(.034, .060, .052, x, .485, tailZ(x, .485) + .022, .003))), 'black');
    }

    // ---- under the bumper: rolled lower edge, reversing lamps, tow ring, plate, bright tray, floor ----
    function under() {
      const bottom = [...ends[0].slice().map(p => [p[0], p[1], p[2]]), ...along(x => [x, sag(x), tailZ(x, sag(x))], outer[0][0], 0, coarse(.03, .10, .4)).slice(1)], N = bottom.map((p, i) => { const a = bottom[Math.max(0, i - 1)], b = bottom[Math.min(bottom.length - 1, i + 1)], t = unit(sub(b, a)); const n = unit([-t[2], 0, t[0]]); return n[2] + n[0] * .5 < 0 ? n.map(v => -v) : n; });
      const roll = bottom.map((p, i) => [0, .5, 1].slice(0, g.far ? 2 : 3).map(k => k * Math.PI / 2 * (g.far ? 2 : 1)).map(a => { const c = Math.cos(a), q = Math.sin(a), r = .005; return lit([p[0] - N[i][0] * r * (1 - c), p[1] - r * q, p[2] - N[i][2] * r * (1 - c)], [N[i][0] * c, -q, N[i][2] * c]); }));
      add('VALANCE_LIP', pair(weave(roll)), 'paint', uv.rear);
      add('VALANCE_UNDER', pair(weave(roll.map((r, i) => { const p = r.at(-1), n = N[i]; return [p, [p[0] - n[0] * .020, p[1], p[2] - n[2] * .020], [p[0] - n[0] * .021, p[1] + .030, p[2] - n[2] * .021]].map((q, k) => lit(q, k < 2 ? [0, -1, 0] : [-n[0], 0, -n[2]])); }))), 'black_paint');
      // The floor of sides.js ends at TAIL. From there a black plate goes up to the lip, so nobody looks into the empty boot.
      add('REAR_FLOOR', pair(S.sheet(roll.map((r, i) => { const p = r.at(-1), n = N[i], x = p[0] - n[0] * .018; return [[x, p[1] + .003, p[2] - n[2] * .018], [x, lerp(.3140, .3276 + (x - .48) * .0095, S.smooth(.47, .48, x)), TAIL - .006]]; }), { out: [0, -1, 0] })), 'black');
      if (!g.far) {
        add('TANK', S.box(.86, .115, .43, { bevel: .028, steps: coarse(4, 2, 1), place: S.move(0, .322, 2.010) }), 'black');
        add('TANK_STRAPS', shape(...[-.22, .22].map(x => { const ring = d => S.roundRect(.430 + 2 * d, .115 + 2 * d, .028 + d, coarse(3, 2, 1)); return S.loft([[-.015, -.002], [-.015, .003], [.015, .003], [.015, -.002]].map(([dx, d]) => ring(d).map(([z, y]) => [x + dx, .322 + y, 2.010 + z])), { closed: true, caps: [false, false] }).facing(p => [0, p[1] - .322, p[2] - 2.010]); })), 'steel');
        for (const [n, k] of [['LEFT', 1], ['RIGHT', -1]]) add('FRAME_RAIL_' + n, round(.055, .060, .62, k * .545, .355, 1.99, .006), 'black');
      }
      // Reversing lamps: a bright bucket that hangs from the valance, a bezel, and a clear lens with rings.
      for (const [n, k] of [['LEFT', 1], ['RIGHT', -1]]) {
        const c = [k * .625, .374, 2.300], seg = coarse(36, 16, 8), part = (name, profile, look, map, o) => add(name + n, turnedPart(c, back, profile, seg), look, map, o);
        part('REVERSE_RING_', g.far ? [[0, .046], [.050, .050], [.050, .040]] : [[-.012, .020], [-.008, .034], [.012, .0440], [.040, .0465], [.043, .0500], [.049, .0515], [.055, .0505], [.058, .0475], [.057, .0445], [.050, .0425], [.046, .0420]], 'chrome', chrome);
        part('REVERSE_', g.far ? [[.049, .041], [.056, 0]] : [[.046, .0425], [.051, .0415], [.0535, .0385], [.0540, .0360], [.0525, .0345], [.0550, .0320], [.0560, .0290], [.0545, .0275], [.0575, .0240], [.0585, .0200], [.0570, .0185], [.0600, .0150], [.0610, .0080], [.0612, 0]], 'lens', null, { lamp: 'reverse' });
        if (!g.far) add('REVERSE_HOLDER_' + n, round(.030, .055, .030, c[0], .405, 2.306, .004), 'black');
        if (g.near) add('REVERSE_SCREWS_' + n, shape(...[60, 180, 300].map(a => screw([c[0] + .0475 * Math.cos(a * S.RAD), c[1] + .0475 * Math.sin(a * S.RAD), c[2] + .0560], back, .0024, 7))), 'steel');
      }
      // Tow ring on the car's right, with its lug and bolt.
      const rn = coarse(36, 16, 8), tx = -.500, ty = .352, tz = 2.350;
      add('TOW_RING_REAR', shape(S.tube(S.range(rn, i => { const a = i / rn * S.TAU; return [tx + .0285 * Math.cos(a), ty + .0285 * Math.sin(a), tz]; }), .0058, { seg: coarse(10, 6, 4), closed: true }), round(.022, .030, .010, tx, ty + .040, tz, .003)), 'vermilion');
      if (!g.far) { add('TOW_LUG', round(.030, .034, .030, tx, ty + .050, tz - .020, .004), 'black'); add('TOW_BOLT', F.hex([tx, ty + .042, tz + .005], back, .0065, .005), 'steel'); }
      // Plate: black, a raised rim, yellow raised letters, four screws.
      const py = .4085, pz = 2.3425, w = .305, h = .152;
      if (!g.far) add('PLATE_HOLDER', round(.250, .110, .014, 0, py, pz - .010, .003), 'black');
      add('PLATE', shape(S.plate(S.roundRect(w, h, .010, coarse(5, 3, 1)), .0022, { place: S.move(0, py, pz - .0011) })), 'glossBlack');
      if (!g.far) {
        const on = S.frame([0, py, pz + .0011], [-1, 0, 0], [0, 1, 0], [0, 0, 1]), rim = S.roundRect(w - .009, h - .009, .008, coarse(5, 3, 1)), rin = S.roundRect(w - .014, h - .014, .006, coarse(5, 3, 1));
        add('PLATE_RIM', letters.solid([{ outer: S.ccw(rim), holes: [S.ccw(rin).slice().reverse()] }], .0010, { place: on }), 'yellow');
        const words = (text, height, y, o) => letters.solid(letters.text(text, { height, detail, ...o }), .0014, { bevel: g.near ? .0004 : 0, place: p => on([p[0], p[1] + y, p[2]]) });
        add('PLATE_TEXT', words('BOSS 427', .066, -.006, { wide: .56, bold: .84, gap: .12, space: .26 }), 'yellow');
        if (g.near) add('PLATE_SCREWS', shape(...[[-.115, .061], [.115, .061], [-.115, -.061], [.115, -.061]].map(([x, y]) => screw([x, py + y, pz + .0011], back, .0042, 10))), 'steel');
        // Two small lamps under the edge of the bumper shine down on it.
        for (const [n, k] of [['LEFT', 1], ['RIGHT', -1]]) { add('PLATE_LAMP_' + n, round(.036, .014, .024, k * .082, .4865, 2.3680, .003), 'polish'); add('PLATE_LIGHT_' + n, round(.026, .004, .014, k * .082, .4785, 2.3690, .0015), 'lens', null, { lamp: 'tail' }); }
      }
      // The bright tray: its rear edge is the thin line under the plate. On the real car it does not lie in the middle.
      const tray = [[.470, .3225, 2.352], [-.280, .3225, 2.352], [-.420, .286, 2.120], [.640, .286, 2.120]];
      add('REAR_TRAY', S.sheet([[tray[0], mix(tray[0], tray[1], .5), tray[1]], [tray[3], mix(tray[3], tray[2], .5), tray[2]]], { out: [0, -1, 0], thick: .003 }), 'alu');
      add('REAR_BAR', round(.750, .0125, .0050, .095, .3285, 2.3545, .0012), 'polish');
      if (!g.far) add('REAR_BAR_STAYS', shape(...[.38, .095, -.19].map(x => round(.020, .008, .030, x, .3285, 2.3400, .002))), 'black');
    }
  };

  // The openings of a lamp: outer frame and three lenses, measured in rear34.png.
  function LAMP(n) {
    const X0 = .409, X1 = .743, Y0 = .5495, Y1 = .7655, R = .030, cx = (X0 + X1) / 2, y = (Y0 + Y1) / 2, w = .0875, h = .166;
    const box = (cx, cy, w, h, r) => S.roundRect(w, h, r, n).map(([a, b]) => [cx + a, cy + b]);
    return { y, w, h, at: e => box(cx, y, X1 - X0 - 2 * e, Y1 - Y0 - 2 * e, Math.max(.004, R - e)), lens: (x, e) => box(x, y, w - 2 * e, h - 2 * e, .0135 - e), pull: ([a, b], c, e) => [a - Math.sign(a - c[0]) * e, b - Math.sign(b - c[1]) * e] };
  }
};
const LENS = [.6795, .5760, .4725];
