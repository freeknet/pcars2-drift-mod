'use strict';
const S = require('../delorean/textures/shapes');
const P = require('../boss/panel');
const L = require('../boss/letters');
const sheet = require('./sheet');
const { line, grid, pair, point, shift, edges, shell, parts } = require('./skin-shell');
const { Shape, lerp, smooth, roundRect, rounded, inset } = S;

module.exports = truck => ({
  build({ detail }) {
    const { dims: d, side, hood, hoodEdge, screen, roof, wall, fender, shoulder, gap } = truck;
    const { front: f, door, doors, cabRear, sill, belt } = d;
    const { list, put, paint } = parts();
    const pick = (near, mid, far) => ({ near, mid, far })[detail];
    const steps = pick(6, 3, 2), fine = detail === 'near';
    const up = [0, 1, 0], left = [1, 0, 0], aft = [0, 0, 1], forward = [0, 0, -1];
    const inner = new Shape(), returns = new Shape(), seals = new Shape();
    const black = new Shape(), glass = new Shape(), print = new Shape();
    const both = (name, shape, uv) => paint(name, pair(shape), uv);
    const panel = (shape, depth = .015, flat = false) => {
      shell(shape, depth, inner, returns, flat);
      return shape;
    };
    const width = (y, z) => {
      const rise = smooth(f - .44, door, z);
      const crease = 1.143 + .017 * rise;
      const ridge = .009 * Math.exp(-Math.abs(y - crease) / .025);
      const hollow = .013 * Math.exp(-(((y - .685) / .095) ** 2));
      return side(y, z) + (ridge - hollow) * smooth(f - .54, f - .24, z) * (1 - smooth(1.22, 1.31, y));
    };
    const face = (z, y) => [width(y, z), y, z];
    const sideGrid = (a, b) => grid(a, b, Math.ceil((b - a) / pick(.032, .061, .14)));
    const heights = [
      ...grid(sill, .82, pick(15, 8, 4)), .82, .96, 1.07, 1.113, 1.134, 1.145,
      ...line(1.151, 1.169, pick(6, 3, 1)), 1.173, 1.192, 1.22, 1.27, 1.32, 1.36, 1.39
    ];
    const arch = line(0, Math.PI, pick(80, 48, 24)).map(a => [f - .52 * Math.cos(a), .57 + .53 * Math.sin(a)]);
    const archLine = [...arch, [f + .52, sill]];
    const start = f - .557, end = door - .0025;
    const shoulderZ = line(start, end, pick(42, 22, 10));
    const outline = [[start, .835], [f - .52, .817], ...archLine, [end, sill],
      ...shoulderZ.slice().reverse().map(z => [z, shoulder(z)])];
    const wing = P.fill(outline, shoulderZ.slice(1, -1), heights, face, { out: left });
    both('FRONT_WING', panel(wing, .014, true));

    // The lip sits on the edge of the opening so the tyre has the full arch.
    const lip = (r, depth) => {
      const p = arch.map(([z, y]) => {
        const v = z + (z - f) * r / .52, h = y + (y - .57) * r / .53;
        return [width(h, v) + depth, h, v];
      });
      const noseY = .817 + .018 * r / .047;
      return [[width(noseY, f - .52 - r) + depth, noseY, f - .52 - r], ...p,
        [width(sill, f + .52 + r) + depth, sill, f + .52 + r]];
    };
    const flare = detail === 'far' ? [[.047, -.006], [.047, .004], [.024, .023], [.009, .025], [0, .016], [0, -.014], [.047, -.006]] : [[.047, -.006], [.047, .004], [.041, .013], [.024, .023], [.009, .025],
      [.003, .022], [0, .016], [0, -.014], [.047, -.006]];
    const flareRows = flare.map(p => lip(...p));
    const moulding = S.loft(flareRows, { closed: false });
    moulding.facing(p => [p[0] - width(p[1], p[2]) - .006, (p[1] - .57) * .08, (p[2] - f) * .08]);
    both('ARCH_FLARE', moulding);
    if (detail !== 'far') {
      const seal = S.loft([[.051, -.002], [.049, .004], [.046, .005]].map(p => lip(...p)), { closed: false });
      seals.add(seal.facing(left));
    }
    black.add(P.strip(lip(0, -.014), lip(0, -.108), p => [0, .57 - p[1], f - p[2]]));
    for (const i of [0, -1]) {
      const points = flare.slice(0, -1).map(p => lip(...p).at(i));
      black.add(P.flat(points, [0, -1, 0]));
    }

    // The shoulder turns into the bonnet seam and sweeps round the lamp.
    const crown = shoulderZ.map(z => {
      const a = shoulder(z), b = gap(z, .8025);
      return line(0, 1, pick(18, 10, 6)).map(t => {
        const x = fender(z, lerp(a, b, t))[0];
        const v = z - (start - hoodEdge(x)) * smooth(0, 1, t) * (1 - smooth(start, start + .32, z));
        const p = fender(v, lerp(shoulder(v), gap(v, .8025), t));
        p[0] += width(p[1], v) - side(p[1], v);
        return p;
      });
    });
    const shoulderSkin = P.net(crown, [1, 1, 0]);
    // The first row shares the door's slope. The short arc alone would
    // give it a much flatter normal and leave a bright step at the seam.
    const blended = new Set();
    for (const tri of shoulderSkin.t) for (const p of tri.slice(0, 3)) {
      if (blended.has(p)) continue;
      blended.add(p);
      const [x, y, z] = p;
      const t = smooth(0, .045, y - shoulder(z));
      if (t === 1) continue;
      const slope = S.unit([.002, width(y-.001,z)-width(y+.001,z), width(y,z-.001)-width(y,z+.001)]);
      p.splice(3, 3, ...S.unit(S.mix(slope, p.slice(3), t)));
    }
    both('WING_CROWN', panel(shoulderSkin, .012));
    const frontEdge = crown[0];
    const brow = frontEdge.map(([x, y, z]) => [x, y - .009, z - .006]);
    const browEnd = brow.map(([x, y, z]) => [x, y - .024, z - .01]);
    const gasket = browEnd.map(([x, y, z]) => [x - .009, y - .039, z - .022]);
    seals.add(S.sheet([browEnd, gasket], { out: forward }));
    both('LAMP_BROW', new Shape().add(S.sheet([frontEdge, brow], { out: forward }),
      S.sheet([brow, browEnd], { out: forward })));
    const seam = crown.map(r => r.at(-1));
    seals.add(S.sheet([seam.map(([x, y, z]) => [x + .007, y - .012, z]),
      seam.map(([x, y, z]) => [x - .03, y - .012, z])], { out: up }));

    const doorEnd = z => z === door ? 1.407 : belt;
    const sillRows = line(door, cabRear - .091, pick(48, 24, 12)).map(z => {
      const x = width(sill, z);
      return [[x - .01, sill, z], [x - .012, sill - .014, z],
        [x - .027, sill - .021, z], [x - .106, sill - .021, z],
        [x - .127, sill + .018, z], [x - .127, d.floor, z]];
    });
    const sillSkin = S.sheet(sillRows, { out: [0, -1, 0] });
    both('SILL_RETURN', sillSkin, sheet.plain);
    const handles = new Shape(), sockets = new Shape(), locks = new Shape(), badges = new Shape(), plaques = new Shape();
    const doorskin = new Shape();
    const lower = [door, ...doors, cabRear - .091];
    for (let i = 1; i < lower.length; i++) {
      const a = lower[i - 1], b = lower[i], leftEdge = a + .0025, rightEdge = b - (i === lower.length - 1 ? 0 : .0025);
      const top = doorEnd(a);
      const cut = rounded([[leftEdge, sill, .016], [rightEdge, sill, i === lower.length - 1 ? 0 : .019], [rightEdge, belt, i === lower.length - 1 ? 0 : .006],
        [leftEdge, top, .006]], steps);
      const zLines = sideGrid(leftEdge, rightEdge);
      if (i < lower.length - 1) {
        const z = b - .184, y = 1.289;
        const recess = roundRect(.222, .094, .042, steps).map(([u, v]) => [z + u, y + v]);
        const hole = inset(recess, .008);
        const well = P.fill(hole, zLines, heights, face, { out: left, off: -.018 });
        sockets.add(well);
        const bowl = [[recess, 0], [inset(recess, .004), -.003], [hole, -.018]];
        sockets.add(S.loft(bowl.map(([loop, dx]) => loop.map(([v, h]) => [width(h, v) + dx, h, v])),
          { caps: false }).facing(left));
        doorskin.add(panel(P.fill(cut, zLines, heights, face, { out: left, holes: [recess] }), .015, true));
        const grip = (u, v, w) => [width(y + v, z + u) + w, y + v, z + u];
        const profile = [[-.102, .022, .003], [-.091, .026, .017], [-.075, .022, .032],
          [-.057, .019, .038], [.040, .017, .036], [.063, .019, .030], [.069, .021, .009]];
        handles.add(S.loft(profile.map(([u, r, w]) => S.circle(1, pick(20, 12, 6)).map(([p, q]) =>
          grip(u, p * r, w + q * r * .65)))));
        for (const u of [-.089, .086]) {
          const place = ([p, q, w]) => grip(u + p, q, w);
          handles.add(S.plate(roundRect(.040, .056, .014, steps), .022, { bevel: .006, steps: fine ? 2 : 1, place }));
        }
        if (i === 1) {
          const place = ([w, p, q]) => grip(.086 + q, p, .022 + w);
          locks.add(S.lathe([[0, .012], [.003, .012], [.004, .010], [.004, 0]], pick(24, 12, 8), { place }));
          black.add(S.box(.003, .012, .003, { place: ([p, q, w]) => place([w + .005, p, q]) }));
        }
      } else {
        doorskin.add(panel(P.fill(cut, zLines, heights, face, { out: left }), .015, true));
      }
      const edge = line(sill, belt + .009, pick(22, 14, 8));
      seals.add(S.sheet([-.018, .018].map(k => edge.map(y => [width(y, a) - .012, y, a + k])), { out: left }));
    }
    both('DOOR_SKINS', doorskin);
    const bridge = line(door, cabRear - .091, pick(50, 25, 10)).map(z =>
      [[width(belt - .024, z) - .012, belt - .024, z], [width(belt + .016, z) - .012, belt + .016, z]]);
    seals.add(P.net(bridge, left));
    both('PULL_HANDLES', handles, sheet.plain);
    put('HANDLE_WELLS', pair(sockets), 'glossBlack');
    put('LOCKS', pair(locks), 'steel', 'metal');

    if (truck.front === 'hd2026') require('./trim-hd2026')({ truck, detail, width, put });
    else for (const sign of [1, -1]) {
      const badge = (words, z, y, h, wide) => {
        const glyphs = L.text(words, { height: h, wide, detail: fine ? 'mid' : 'far', bold: .88, round: fine ? 1 : 0 });
        const place = ([u, v, w]) => [sign * (width(y + v, z + sign * u) + w + .0035), y + v, z + sign * u];
        badges.add(L.solid(glyphs, .005, { bevel: fine ? .0006 : 0, place }));
      };
      const mount = (z, y, w, h) => {
        const place = ([u, v, t]) => [sign * (width(y + v, z + u) + t), y + v, z + u];
        plaques.add(S.plate(roundRect(w, h, .006, steps), .0035, { bevel: .001, place }));
      };
      mount(door + .166, 1.043, .194, .075);
      badge('3500', door + .166, 1.055, .043, 1.12);
      if (detail === 'far') continue;
      badge('HEAVY DUTY', door + .166, 1.017, .018, 1.1);
      mount(door + .077, .873, .095, .074);
      badge('CUMMINS', door + .077, .889, .015, .85);
      badge('TURBO', door + .077, .871, .012, .91);
      badge('DIESEL', door + .077, .853, .012, .91);
    }
    put('SIDE_LETTERS', badges, 'polish', 'metal');
    put('BADGE_MOUNTS', plaques, 'glossBlack');

    const bonnet = new Shape(), roll = new Shape(), trim = new Shape(), screws = new Shape();
    const x0 = -.60, x1 = .40, z0 = f - .60, z1 = f + .12, r = .095;
    const opening = roundRect(x1 - x0, z1 - z0, r, pick(16, 9, 5)).map(([x, z]) => [(x0 + x1) / 2 + x, (z0 + z1) / 2 + z]);
    const open = truck.bonnet === 'open';
    const top = (x, z) => [x, hood(x, z), z];
    const half = truck.HOOD - .0025, rear = d.cowl - .055;
    const xs = truck.bonnet === 'vented' ? require('./trim-hd2026').bonnetRows(half, detail) :
      line(-half, half, pick(64, 36, 18));
    const nose = xs.map(x => [x, hoodEdge(x)]);
    const vs = [...grid(f - .828, f - .69, pick(12, 6, 3)), ...grid(f - .69, rear, pick(44, 20, 9))];
    const cut = [...nose, [half, rear], [-half, rear]];
    const hoodSheet = P.fill(cut, xs.slice(1, -1), vs, top, { out: up, holes: open ? [opening] : [] });
    bonnet.add(hoodSheet);
    for (const [a, b] of edges(hoodSheet)) {
      const inside = p => p[0] >= x0 - .001 && p[0] <= x1 + .001 && p[2] >= z0 - .001 && p[2] <= z1 + .001;
      const hole = open && inside(a) && inside(b);
      const depth = hole ? .025 : .015;
      const down = p => [p[0], p[1] - depth, p[2]];
      roll.quad(point(b), point(a), down(a), down(b));
      if (hole) black.quad(down(b), down(a), S.add(down(a), [0, -.025, 0]), S.add(down(b), [0, -.025, 0]));
    }
    const under = new Shape();
    const low = p => [p[0], p[1] - .015, p[2], ...S.mul(p.slice(3), -1)];
    for (const [a, b, c] of hoodSheet.t) under.tri(low(a), low(c), low(b));
    if (open) {
      const ring = (w, h) => inset(opening, -w).map(([x, z]) => [x, hood(x, z) + h, z]);
      const section = [[.034, -.003], [.034, .004], [.029, .010], [.008, .012], [.002, .008], [0, 0]];
      trim.add(S.loft(section.map(p => ring(...p)), { closed: true, caps: false }).facing(up));
      for (const [x, z] of P.even(inset(opening, -.018), pick(32, 20, 8), true)) {
        const n = S.unit([hood(x - .001, z) - hood(x + .001, z), .002,
          hood(x, z - .001) - hood(x, z + .001)]);
        const across = S.unit(S.cross(n, aft));
        const place = S.frame([x, hood(x, z) + .011, z], n, across);
        screws.add(S.lathe([[0, .006], [.003, .006], [.004, .005], [.004, 0]], pick(12, 8, 5), { place }));
        if (fine) {
          const slot = S.chain(S.move(.004, 0, 0), place);
          black.add(S.box(.001, .008, .0015, { place: slot }));
        }
      }
    }
    paint('BONNET', bonnet, sheet.top);
    if (truck.bonnet === 'vented') require('./trim-hd2026').vent(truck, detail, put);
    put('BONNET_RETURN', [roll, under], 'underbody');
    put('CUTOUT_RING', trim, 'glossBlack');
    put('RING_BOLTS', screws, 'steel', 'metal');

    // The glass and its black print share one edge, so the cabin stays open to the view.
    const glazing = (loop, us, vs, at, out, border, depth) => {
      const pane = inset(loop, border);
      const surface = P.fill(pane, us, vs, at, { out });
      glass.add(surface);
      const bands = P.fill(loop, us, vs, at, { out, holes: [pane] });
      print.add(bands);
      const edge = loop.map(([a, b]) => at(a, b));
      const near = edge.map(p => S.add(p, S.mul(out, depth)));
      const far = edge.map(p => S.add(p, S.mul(out, -.009)));
      seals.add(S.loft([far, edge, near], { caps: false }).facing(out));
      const bead = inset(loop, .005).map(([a, b]) => S.add(at(a, b), S.mul(out, depth - .002)));
      black.add(S.loft([near, bead], { caps: false }).facing(out));
      for (const [p, q] of edges(surface)) {
        const a = shift(p, -.005), b = shift(q, -.005);
        returns.quad(point(q), point(p), a, b);
      }
    };
    const screenAt = (u, t) => screen(u * lerp(truck.footX, truck.topX, t), t);
    const wind = roundRect(1.92, .94, .073, steps).map(([u, v]) => [u, v + .5]);
    const windU = grid(-1, 1, pick(40, 22, 12)), windV = grid(0, 1, pick(21, 12, 7));
    const frame = P.fill([[-1, 0], [1, 0], [1, 1], [-1, 1]], windU, windV, screenAt,
      { out: forward, holes: [wind] });
    paint('SCREEN_FRAME', panel(frame));
    glazing(wind, windU, windV, screenAt, forward, .026, .006);

    const roofBack = wall(1.94) - .035;
    const span = line(-1, 1, pick(40, 22, 12));
    const roofNet = line(0, 1, pick(32, 16, 8)).map(t => span.map(u => {
      const [x, y, z] = screenAt(u, 1);
      const v = lerp(z, roofBack, t);
      return [x, lerp(y, roof(x, v), smooth(0, .14, t)), v];
    }));
    paint('ROOF', panel(P.net(roofNet, up)), sheet.top);
    const topY = roof(truck.topX, roofBack);
    const roofRail = roofNet.map(row => row.at(-1));
    const rail = roofRail.map(([x, y, z]) => [[x, y, z], [x + .014, y - .008, z],
      [side(1.866, z), 1.866, z], [side(1.85, z), 1.85, z]]);
    both('ROOF_EDGE', panel(P.net(rail, [1, 1, 0])));
    const edge = line(0, 1, pick(21, 12, 7)).map(t => screenAt(1, t));
    const column = edge.map(([x, y, z]) => {
      const v = Math.min(y, 1.85), u = z + .035 * (1 - smooth(1.85, 1.898, y));
      return [[x, y, z], [lerp(x, side(v, z), .6), lerp(y, v, .6), lerp(z, u, .6)],
        [side(v, u), v, u]];
    });
    both('A_POST', panel(P.net(column, [1, 0, -1])));
    const startLine = column.map(row => [row[2][2], row[2][1]]).filter(([, y]) => y < 1.85);
    const cabEdge = cabRear - .091;
    const rearEdge = y => lerp(cabEdge, roofBack, smooth(belt, 1.85, y));
    const rearRows = [...line(belt, 1.45, pick(10, 5, 2)).slice(0, -1),
      ...line(1.45, 1.85, pick(20, 11, 5))];
    const foot = edge[0];
    const support = span.map(u => {
      const [x, y, z] = screenAt(u, 0);
      const v = Math.min(Math.abs(x), half) * Math.sign(x);
      const edgeY = hood(v, rear);
      return [[x, y - .013, z + .006], [x, y - .034, z + .012],
        [v, edgeY - .031, rear - .007]];
    });
    inner.add(S.sheet(support, { out: up }));
    // The rubber foot sits on the rolled top, inside the outer edge.
    const corner = line(foot[2] + .012, end, pick(8, 4, 2)).map(z => {
      const t = (z - foot[2] - .012) / (end - foot[2] - .012);
      const x = lerp(foot[0], width(1.407, end), t);
      const base = fender(z, gap(z, x));
      const top = [lerp(foot[0], width(1.45, end), t), lerp(foot[1], 1.45, t), z];
      return [S.add(base, [0, -.004, 0]), S.add(base, [0, .003, 0]), top];
    });
    put('COWL_ENDS', pair(S.sheet(corner, { out: left, thick: .006 })), 'black');
    const post = [[door + .003, belt], [door + .003, 1.45], ...startLine.slice(1),
      [edge.at(-1)[2], 1.85], ...rearRows.slice().reverse().map(y => [rearEdge(y), y])];
    const windowGrid = sideGrid(door, cabEdge), windowRows = grid(belt, 1.85, pick(15, 8, 5));
    const sideWindows = [];
    for (let i = 0; i < doors.length; i++) {
      const a = i ? doors[i - 1] + .060 : door + .055, b = doors[i] - .060;
      const lead = i ? a : edge.at(-1)[2] + .088;
      const loop = rounded([[a, 1.422, .040], [b, 1.422, .028], [b, 1.829, .043],
        [lead, 1.829, .046]], steps);
      sideWindows.push(loop);
      glazing(loop, windowGrid, windowRows, face, left, .014, .007);
      const beltSeal = line(a - .025, b + .025, pick(24, 14, 6)).map(z => [width(1.417, z), 1.417, z]);
      seals.add(S.tube(beltSeal, .009, { seg: pick(10, 6, 4), up: up }));
    }
    const upper = P.fill(post, windowGrid, windowRows, face, { out: left, holes: sideWindows });
    both('CAB_SIDES', panel(upper, .015, true));
    const doorFrame = new Shape();
    for (const z of doors) {
      const cut = line(belt, 1.843, pick(16, 8, 5)).map(y =>
        [-.006, -.0025, .0025, .006].map(d => [width(y, z + d) + (Math.abs(d) < .005 ? .005 : .002), y, z + d]));
      doorFrame.add(P.net(cut, left));
    }
    put('DOOR_FRAME_SEAMS', pair(doorFrame), 'dark');
    const pillarTrim = new Shape();
    for (const z of doors.slice(0, -1)) {
      const edge = line(1.428, 1.827, pick(18, 10, 5));
      for (const sign of [-1, 1]) {
        const stripe = edge.map(y => [.003, .009, .039, .054].map(d =>
          [width(y, z) + (d === .054 ? .002 : .005), y, z + sign * d]));
        pillarTrim.add(P.net(stripe, left));
      }
    }
    put('PILLAR_TRIM', pair(pillarTrim), 'glossBlack');
    const rearAt = (x, y) => [x, y, wall(y)];
    const backU = grid(-.75, .75, pick(34, 20, 10)), backV = grid(sill, topY, pick(28, 15, 8));
    const rearGlass = roundRect(1.10, .42, .046, steps).map(([x, y]) => [x, y + 1.63]);
    const rearOutline = [[-.75, sill], [.75, sill], [.75, topY], [-.75, topY]];
    paint('BACK_WALL', panel(P.fill(rearOutline, backU, backV, rearAt, { out: aft, holes: [rearGlass] })));
    glazing(rearGlass, backU, backV, rearAt, aft, .022, .006);
    for (const x of [-.165, .165]) {
      const rail = line(1.43, 1.83, pick(14, 8, 4)).map(y => [x, y, wall(y) + .003]);
      black.add(S.tube(rail, .014, { seg: pick(12, 8, 6), up: [1, 0, 0], flat: [.6, 1] }));
    }
    // A narrow band of light crosses the turn at the belt. Keep short
    // triangles on both sides of it, with a whole row on the join.
    const cornerRows = [...line(sill, 1.27, pick(24, 14, 7)).slice(0, -1),
      ...line(1.27, 1.345, pick(16, 8, 3)).slice(0, -1),
      ...line(1.345, belt, pick(16, 8, 3)).slice(0, -1),
      ...rearRows];
    const arc = line(0, Math.PI / 2, pick(24, 12, 5));
    const sideSteps = pick(5, 3, 1);
    const radiusAt = y => Math.min(width(y, rearEdge(y)) - .75, wall(y) - rearEdge(y), .063) * .94;
    const rearCorner = cornerRows.map(y => {
      const z = rearEdge(y), x = width(y, z), back = wall(y);
      const radius = radiusAt(y);
      const turn = arc.map(a => [x - radius * (1 - Math.cos(a)), y, back - radius * (1 - Math.sin(a))]);
      const sideRun = line(z, back - radius, sideSteps).slice(0, -1);
      const rearRun = line(x - radius, .75, pick(6, 3, 1)).slice(1);
      return [...sideRun.map(v => [x, y, v]), ...turn, ...rearRun.map(v => [v, y, back])];
    });
    // The rows either side of the belt are different widths. Use the
    // tangent of the round itself so the light follows the same curve.
    const cornerSkin = P.net(rearCorner, [1, 0, 1]);
    const normals = new Map();
    for (const row of rearCorner) {
      const y = row[0][1];
      const slope = fn => (fn(y + .001) - fn(y - .001)) / .002;
      const dx = slope(h => width(h, rearEdge(h))), dz = slope(wall), dr = slope(radiusAt);
      for (const [i, p] of row.entries()) {
        const a = arc[S.clamp(i - sideSteps, 0, arc.length - 1)], c = Math.cos(a), s = Math.sin(a);
        const dy = -dx * c - dz * s + dr * (c + s - 1);
        normals.set(p.join(), S.unit([c, dy, s]));
      }
    }
    for (const tri of cornerSkin.t) for (const p of tri.slice(0, 3))
      p.splice(3, 3, ...normals.get(point(p).join()));
    // Inwards along the surface, not sideways: a sideways lining lies in the plane of the back wall and shows through it.
    both('CAB_CORNERS', panel(cornerSkin, .015));
    const cap = roofNet.at(-1).map(([x, y, z]) => {
      const h = y - topY;
      return [[x, y, z], [x, topY + h * .95, z + .014],
        [x, topY + h * .62, z + .028], [x * .75 / truck.topX, topY, wall(topY)]];
    });
    // The roof edge and the last row of the cab corner meet at different angles.
    const last = rearCorner.at(-1);
    const topCorner = rail.at(-1).map((p, i) => last.map((q, j) => {
      const u = j / (last.length - 1), t = i / 3;
      const b = cap.at(-1)[i];
      const bend = S.sub(q, S.mix(last[0], last.at(-1), u));
      return S.add(S.mix(p, b, u), S.mul(bend, t));
    }));
    const close = topCorner.at(-1).map((p, i) => [p, last[i]]);
    const roofCorner = new Shape().add(S.sheet(topCorner, { out: [1, 1, 1] }),
      S.sheet(close, { out: [1, 0, 1] }));
    both('ROOF_CORNERS', roofCorner);
    paint('REAR_HEADER', panel(P.net(cap, [0, 1, 1])));
    put('WINDOWS', glass, 'black', 'glass');
    put('GLASS_PRINT', print, 'black', 'glass_black');
    put('CAB_LINING', inner, 'underbody');
    put('PANEL_EDGES', returns, 'black');
    put('WEATHERSTRIPS', seals, 'rubber', 'rubber');
    put('CAB_TRIM', black, 'glossBlack');
    return list;
  }
});
