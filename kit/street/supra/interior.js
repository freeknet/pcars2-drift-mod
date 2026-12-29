// The cabin of the orange Supra: one soft black dashboard that wraps round the
// driver, blue suede seats and doors, and the bottles behind them. The donor
// turns the wheel on its own node. Everything else stays in car space, in metres.
'use strict';
const S = require('../../delorean/textures/shapes');
const { spot, place: drawn, PLAIN } = require('../../delorean/textures/sheet');
const { inside } = require('../paint');
const { TAU, Shape, range, lerp, mix, clamp, smooth, curve, circle, loft, box, tube, lathe, plate, roundRect,
  rounded, turn, move, chain, mirror, sheet, part, unit, sub, add, mul, cross, len, frame } = S;

// Finishes that more than one piece shares.
// The seats of the film car are royal blue. The shared sheet has no such colour yet: as soon as it gets a 'suede', that is used.
const SUEDE = PLAIN.suede ? 'suede' : 'blueWire', VINYL = 'dash', LEATHER = 'gasket', PLASTIC = 'black', THREAD = 'whiteWire';

function interior() {
  function piece(name, geometry, finish, extra = {}) {
    return part(name, finish === 'paint' ? 'paint' : 'interior', geometry, {
      crease: 40, uv: finish === 'paint' ? () => inside(true, 'box', .5, .1) : spot(finish), slot: 'INTERIOR', ...extra
    });
  }
  const paired = shape => [].concat(shape).flatMap(s => [s, s.map(mirror)]);
  const pick = (detail, a, b, c) => detail === 'near' ? a : detail === 'mid' ? b : c;
  const block = (w, h, d, x, y, z, bevel = .008, steps = 2) =>
    box(w, h, d, { bevel: Math.min(bevel, w / 3, h / 3, d / 3), steps, place: move(x, y, z) });
  const panel = (w, h, r, depth, place, bevel = .003, corner = 3) =>
    plate(roundRect(w, h, r, corner), depth, { bevel: Math.min(depth * .6, bevel), steps: 1, place });
  const pipe = (points, radius, smoothed = false, seg = 10) => tube(smoothed ? curve(points, 4) : points, radius, { seg });
  // A frame on a surface: u runs to the left of somebody who looks at it, v up, w out of it.
  const facing = (o, out, up = [0, 1, 0]) => { const W = unit(out), U = unit(cross(up, W)); return frame(o, U, cross(W, U), W); };
  // A profile of [height, radius] spun round w of a frame.
  const spin = (profile, seg, place = p => p, options) => lathe(profile, seg, options).map(p => place([p[1], p[2], p[0]]));
  // A printed picture. s runs to the right of somebody who looks at it, so against u.
  const card = (name, w, h, place) => {
    const at = (s, t) => inside(true, name, s, t), c = [[0, 0], [1, 0], [1, 1], [0, 1]];
    return new Shape().quad(...c.map(([s, t]) => [w * (.5 - s), h * (.5 - t), 0]), ...c.map(([s, t]) => at(s, t))).facing([0, 0, 1]).map(place);
  };
  const face = (name, r, n, place) => {
    const at = ([u, v]) => inside(true, name, .5 - u / r * .47, .5 - v / r * .47), s = new Shape(), o = circle(r, n);
    o.forEach((p, i) => { const q = o[(i + 1) % n]; s.tri([0, 0, 0], [...p, 0], [...q, 0], at([0, 0]), at(p), at(q)); });
    return s.facing([0, 0, 1]).map(place);
  };
  // Sewing thread: short flat stitches a little above the surface. up gives the way out of the surface.
  function stitches(points, up, { pitch = .009, length = .006, width = .0013, lift = .0018 } = {}) {
    const s = new Shape(), way = typeof up === 'function' ? up : () => up;
    let gone = 0, next = pitch / 2;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], l = len(sub(b, a)), d = unit(sub(b, a));
      for (; next <= gone + l; next += pitch) {
        const c = add(a, mul(d, next - gone)), n = unit(way(c, i)), side = mul(unit(cross(d, n)), width / 2), half = mul(d, length / 2), o = add(c, mul(n, lift));
        s.add(new Shape().quad(sub(sub(o, half), side), sub(add(o, half), side), add(add(o, half), side), add(sub(o, half), side)).facing(n));
      }
      gone += l;
    }
    return s;
  }
  // A height or a width that changes along the car: straight between the points of a table.
  const along = (table, at) => {
    const i = table.findIndex(p => p[0] >= at);
    if (i <= 0) return (i ? table.at(-1) : table[0]).slice(1);
    const a = table[i - 1], b = table[i];
    return mix(a.slice(1), b.slice(1), (at - a[0]) / (b[0] - a[0]));
  };
  // A smooth skin through a net of points: every column gets nr steps between two points, nc between two columns.
  const net = (cols, nr, nc) => {
    const fine = cols.map(c => curve(c, nr)), rows = fine[0].map((_, i) => curve(fine.map(c => c[i]), nc));
    return rows[0].map((_, j) => rows.map(r => r[j]));
  };

  // ---- the driver's panel: one bent surface from the door to the gear lever -----------------------------------------
  const EYE = [.30, 1.04, .13], hub = [.320, .71074, -.42361], lean = turn('x', -30), onColumn = p => add(lean(p), hub);
  const STACK = [.02, .66, -.50], stack = facing(STACK, [.532, .528, 1]);
  const at = (x, y) => p => stack(add(p, [x, y, 0])); // a place on the leaning console, measured from its middle
  const panelZ = (x, y) => { // the upright part with the dials and the console that leans to the driver, with a soft corner
    const a = -.640 - .268 * (y - .745) + .06 * smooth(.46, .68, x), b = STACK[2] - .532 * (x - STACK[0]) - .528 * (y - STACK[1]), k = .009, m = Math.max(a, b);
    return m + k * Math.log(Math.exp((a - m) / k) + Math.exp((b - m) / k));
  };
  const onPanel = (x, y) => [x, y, panelZ(x, y)];
  const panelOut = (x, y) => unit([panelZ(x - .002, y) - panelZ(x + .002, y), panelZ(x, y - .002) - panelZ(x, y + .002), .004]);
  // Something round (radius r) mounted on the panel, turned a little to the eyes of the driver. It is moved out so far
  // that the bent panel comes through nowhere.
  const mounted = (x, y, toEye = .5, r = 0) => {
    const o = onPanel(x, y), W = unit(mix(panelOut(x, y), unit(sub(EYE, o)), toEye)), at = facing(o, W);
    const high = r ? Math.max(...circle(r, 16).map(([u, v]) => { const p = at([u, v, 0]); return (panelZ(p[0], p[1]) - p[2]) * W[2]; })) : 0;
    return facing(add(o, mul(W, r ? high + .002 : 0)), W);
  };
  const right = [ // the padded edge from the end of the hood down to the gear lever
    [.015, .788, -.553], [-.003, .769, -.541], [-.020, .748, -.527], [-.055, .692, -.478], [-.085, .636, -.431],
    [-.098, .603, -.407], [-.107, .575, -.387], [-.114, .552, -.372], [-.120, .527, -.355], [-.124, .516, -.325]];
  const hoodLip = [ // the front edge of the hood, from the right to the door
    right[0], [.060, .822, -.558], [.120, .845, -.556], [.190, .857, -.555], [.290, .863, -.553], [.400, .863, -.553],
    [.520, .848, -.553], [.615, .805, -.548], [.660, .748, -.535], [.672, .690, -.520]];
  const rail = [[-.122, .505, -.26], [-.120, .488, -.15], [-.118, .475, -.03], [-.117, .471, .073]];
  const ceiling = [[-.124, .500], [-.120, .527], [-.114, .552], [-.107, .575], [-.098, .603], [-.085, .636], [-.055, .692], [-.020, .748],
    [.015, .784], [.06, .808], [.12, .825], [.19, .835], [.29, .839], [.40, .839], [.52, .825], [.615, .787], [.655, .742], [.672, .690]];
  const sill = [[-.124, .499], [-.112, .515], [-.10, .5196], [.12, .5196], [.135, .530], [.15, .56], [.175, .585], [.22, .597],
    [.35, .600], [.50, .605], [.58, .617], [.64, .650], [.672, .689]];
  const consoleY = z => along([[-.52, .530], [-.36, .5205], [-.30, .507], [-.22, .494], [-.10, .478], [0, .468], [.08, .464]], z)[0];

  function dashboard(detail) {
    const out = [], near = detail === 'near', far = detail === 'far', seg = pick(detail, 28, 22, 12);
    // The soft shell. Column by column from the windscreen backwards and down. The last column is the edge
    // of the console, where the shell of the hood begins with the same points, so that the light runs on.
    const front = [[.775, -.805], [.808, -.765], [.817, -.70], [.821, -.64], [.818, -.59], [.808, -.556], [.795, -.540], [.778, -.538], [.72, -.5185], [.665, -.500],
      [.645, -.478], [.620, -.470], [.600, -.484], [.588, -.512], [.50, -.512], [.42, -.53], [.40, -.60]];
    const edge = [[.070, .775, -.805], [.065, .808, -.765], [.058, .817, -.70], [.048, .826, -.64], [.032, .815, -.588], ...right.slice(0, 1), ...right.slice(1, 9), right[9], [-.127, .47, -.318], [-.130, .395, -.345]];
    const flat = (x, drop = 0) => front.map(([y, z]) => [x, y - drop, z - drop]);
    const side = [flat(-.70, .028), flat(-.665, .006), ...[-.52, -.36, -.24, -.155].map(x => flat(x)), ...[.38, .74].map(f => flat(-.155).map((p, i) => mix(p, edge[i], f))), edge];
    const feet = [.070, .10, .15, .21, .30, .40, .51, .60, .66, .70];
    const hood = hoodLip.map(([x, y, z], i) => i ? [[feet[i], .775 - .020 * smooth(.6, .7, feet[i]), -.805], [feet[i], .806 - .020 * smooth(.6, .7, feet[i]), -.765], [lerp(feet[i], x, .15), .816 - .008 * smooth(.6, .7, feet[i]), -.70],
      [lerp(feet[i], x, .45), .816 + (y - .816) * .47, -.64], [lerp(feet[i], x, .8), .816 + (y - .816) * .93, -.59], [x, y, z]] : edge.slice(0, 6));
    const nr = pick(detail, 3, 2, 1), nc = pick(detail, 3, 3, 1);
    const shell = net(side, nr, nc), cover = net([...hood], nr, nc);
    // Both nets are smoothed on their own. The shared column takes the points of the longer one.
    cover[0] = shell.at(-1).slice(0, cover[0].length);
    out.push(piece('DASH_PAD', [sheet(shell, { out: [0, .7, .7] }), sheet(cover, { out: [0, 1, .3] })], VINYL, { crease: 55 }));
    // The padded roll along the hood, down the console and back to the armrest.
    const path = curve([...hoodLip.slice().reverse(), ...right.slice(1), ...rail], pick(detail, 3, 2, 1));
    out.push(piece('DASH_ROLL', tube(path, .0105, { seg: pick(detail, 8, 6, 4), up: [.25, .3, 1] }), LEATHER, { crease: 60 }));
    // The hard inner side of the hood runs from the lip back to the panel.
    const lip = curve(hoodLip, pick(detail, 4, 2, 1)), brow = lip.map(([x, y, z]) => {
      const top = onPanel(x, along(ceiling, x)[0]);
      return [[x, y - .003, z], mix([x, y - .010, z], top, .4), top];
    });
    out.push(piece('DRIVER_BINNACLE', sheet(brow, { out: [0, -1, .2] }), PLASTIC));
    const xs = [...range(9, i => lerp(-.124, -.098, i / 8)), ...range(pick(detail, 34, 16, 6), (i, n) => lerp(-.085, .60, i / (n - 1))), .62, .64, .655, .665, .672];
    const steps = pick(detail, 8, 6, 2);
    out.push(piece('GAUGE_FACE', sheet(xs.map(x => range(steps + 1, i => onPanel(x, lerp(along(sill, x)[0], along(ceiling, x)[0], i / steps)))), { out: [0, 0, 1] }), PLASTIC));
    // Below the panel the dash goes back to the firewall, so nobody looks behind it.
    const under = xs.filter(x => x > .13).map(x => { const p = onPanel(x, along(sill, x)[0]); return [p, add(p, [0, -.012, -.012]), [p[0], .585, -.70]]; });
    out.push(piece('DASH_UNDERSIDE', sheet(under, { out: [0, -1, .3] }), 'dark'));

    // ---- dials: a black funnel, a printed face, a red needle ----
    const pods = [], rings = [], faces = [], backs = [], needles = [], caps = [], hubs = [], pins = [];
    const needle = (place, r, angle, w) => {
      needles.push(plate([[-w * .4, r * .84], [w * .4, r * .84], [w, -r * .2], [-w, -r * .2]], .0012, { place: chain(turn('z', -angle), p => [-p[0], p[1], p[2]], place) }));
    };
    const dial = (name, place, r, angles, { white, depth = 0 } = {}) => {
      const lift = chain(move(0, 0, depth), place);
      if (white) rings.push(spin([[-.0015, r * 1.13], [.004, r * 1.15], [.0065, r * 1.12], [.0065, r * 1.05], [.0025, r * 1.0]], seg, lift));
      else pods.push(spin([[-.014, r + .012], [.006, r + .0105], [.0125, r + .0075], [.0135, r + .0055], [.0125, r + .0035], [.0015, r]], seg, lift));
      backs.push(spin([[0, r * 1.02], [0, 0]], pick(detail, 24, 16, 10), lift));
      faces.push(face(name, r * 1.01, pick(detail, 32, 20, 10), chain(move(0, 0, .002), lift)));
      if (far) return;
      for (const a of angles) needle(chain(move(0, 0, .0045), lift), r, a, r * .028);
      (white ? hubs : caps).push(spin([[.003, r * .17], [.0065, r * .16], [.0075, r * .12], [.0075, 0]], pick(detail, 16, 10, 6), lift));
    };
    dial('levels', mounted(.437, .734, .4, .050), .0410, [-14, -118]);
    dial('tacho', mounted(.334, .742, .4, .052), .0430, [-112]);
    dial('speed', mounted(.230, .738, .4, .052), .0430, [-122]);
    dial('volts', mounted(.520, .660, .4, .028), .0225, [-40]);
    dial('air', at(.095, .088), .0215, [18], { depth: .008 });
    // The three meters sit in moulded pods that grow out of the pad and look to the driver.
    const padFace = (x, y) => facing([x, y, -.5185 + .336 * (.72 - y)], [0, .319, .948]);
    const blends = [];
    [[-.300, 'boost', [-118]], [-.369, 'oilTemp', [78]], [-.438, 'oilPress', [70]]].forEach(([x, name, a]) => {
      const base = padFace(x, .7225), o = base([0, 0, .034]), aim = facing(o, [.36, .34, .87]);
      const foot = circle(1, pick(detail, 28, 18, 10)), row = (k, w, dx) => foot.map(([u, v]) => base([u * k - dx, v * k, w])), ring = (k, w) => foot.map(([u, v]) => aim([u * k, v * k, w]));
      blends.push(loft([row(.0445, -.002, .009), row(.0385, .003, .006), row(.0345, .012, .003), ring(.0322, -.010), ring(.0315, .002)], { caps: [false, true] }));
      dial(name, aim, .0268, a, { white: true, depth: .004 });
      if (near) for (const k of [-.0105, -.0185]) pins.push(spin([[0, .0016], [.006, .0016], [.0068, 0]], 8, chain(move(-.0185 + (k + .0185) * .25, k + .001, .004), aim)));
    });
    // The fourth one on the windscreen pillar.
    const post = [.577, .881, -.541], look = facing(post, sub(EYE, post));
    dial('exhaust', look, .0285, [100], { white: true, depth: .004 });
    const socket = circle(1, pick(detail, 24, 16, 8));
    blends.push(loft([[.016, -.062, .056], [.024, -.050, .036], [.0315, -.032, .014], [.0335, -.012, 0], [.0332, .0012, 0]].map(([k, w, off]) => socket.map(([u, v]) => look([u * k + off, v * k + off * .15, w]))), { caps: [true, true] }));
    out.push(piece('PILLAR_METER', blends.pop(), PLASTIC), piece('METER_PODS', blends, VINYL, { crease: 60 }));
    out.push(piece('DIAL_PODS', pods, PLASTIC), piece('DIAL_RINGS', rings, 'whiteWire'), piece('DIAL_BACKS', backs, 'white'), piece('DIAL_FACES', faces, 'paint'));
    if (!far) out.push(piece('DIAL_NEEDLES', needles, 'red', { lamp: 'glow' }), piece('DIAL_CENTRES', caps, PLASTIC));
    if (!far) out.push(piece('METER_BUTTONS', [...hubs, ...pins], 'alloy'));

    const bed = (w, h, r, d, place) => plate(roundRect(w, h, r, near ? 3 : 1), d, { place, back: false });
    // ---- the console, measured on the photo from the middle of the screen ----
    const vents = [], blades = [], printed = [], knobs = [], beds = [], metal = [];
    const roundVent = (place, r) => { // a ring, a dark well, three wide spokes and a thin inner ring
      vents.push(spin([[-.004, r * 1.10], [.005, r * 1.08], [.007, r * 1.0], [.005, r * .92], [.002, r * .9]], pick(detail, 26, 20, 10), place));
      beds.push(spin([[.0022, r * .92], [.0022, 0]], pick(detail, 24, 16, 10), place));
      if (far) return;
      for (const a of [90, 210, 330]) blades.push(plate([[r * .18, -r * .085], [r * .9, -r * .13], [r * .9, r * .13], [r * .18, r * .085]], .0035, { bevel: .001, place: chain(turn('z', a + 14), move(0, 0, .0045), place) }));
      if (near) { blades.push(spin([[.004, r * .55], [.006, r * .55], [.006, r * .50], [.004, r * .50]], 24, place)); for (let i = 0; i < 9; i++) if (i % 3) blades.push(box(r * .36, .0012, .002, { place: chain(move(r * .72, 0, .005), turn('z', i * 40 + 104), place) })); }
      blades.push(spin([[.004, r * .24], [.010, r * .22], [.011, r * .18], [.011, 0]], pick(detail, 16, 10, 6), place));
      printed.push(face('turn', r * .175, near ? 14 : 8, chain(move(0, 0, .013), place)));
    };
    roundVent(at(.028, .077), .0285);
    roundVent(mounted(.612, .712, .35, .028), .0265);
    const knob = (name, x, y, r) => {
      const place = at(x, y);
      printed.push(face(name, r, pick(detail, 28, 18, 8), chain(move(0, 0, .0045), place)));
      knobs.push(spin([[-.003, r * 1.07], [.004, r * 1.05], [.0055, r * 1.01], [.003, r * .98]], pick(detail, 24, 18, 8), place),
        spin([[.003, r * .49], [.013, r * .44], [.0155, r * .40], [.0155, 0]], pick(detail, 18, 14, 8), place));
      if (near) metal.push(box(.0012, r * .24, .001, { place: chain(move(0, r * .27, .0162), turn('z', 62), place) }));
    };
    knob('warmth', -.0205, .034, .0198);
    knob('blower', -.0415, -.0085, .0198);
    for (const [name, x, y, w] of [['modes', .0545, .0245, .0905], ['flaps', .0365, -.0105, .0955]]) {
      beds.push(bed(w + .005, .0245, .003, .002, at(x, y)));
      printed.push(card(name, w, .0215, chain(move(0, 0, .0045), at(x, y))));
    }
    // Cigarette lighter, the key and the small slots of the cabin sensor.
    const socketAt = (place, r) => { knobs.push(spin([[-.004, r * 1.05], [.004, r], [.005, r * .92], [.002, r * .70], [.0040, r * .62], [.0040, r * .57], [.0022, r * .56]], pick(detail, 20, 18, 8), place)); beds.push(spin([[.0022, r * .56], [.0022, 0]], pick(detail, 20, 18, 8), place)); };
    socketAt(at(.115, -.0165), .0195);
    socketAt(mounted(.178, .668, .2, .022), .0215);
    if (!far) {
      metal.push(plate(roundRect(.0035, .013, .0015, 2), .003, { place: chain(move(0, 0, .002), mounted(.178, .668, .2, .022)) }));
      for (let i = 0; i < 3; i++) beds.push(bed(.0145, .0026, .0012, .0022, at(.137, .018 + i * .0055)));
    }
    // The screen with its thin bright edge, and three blank buttons under it.
    out.push(piece('DISPLAY_FRAME', [panel(.160, .092, .005, .006, at(.003, -.075)), panel(.150, .003, .001, .007, at(.003, -.075))], 'glossBlack'));
    out.push(piece('DISPLAY_EDGE', tube(roundRect(.158, .090, .005, 3).map(([u, v]) => at(.003, -.075)([u, v, .006])), .0011, { closed: true, seg: 4 }), 'polish'));
    out.push(piece('DISPLAY_GLASS', card('screen', .153, .085, chain(move(0, 0, .0085), at(.003, -.075))), 'paint'));
    if (!far) for (const u of [-.045, 0, .045]) {
      beds.push(bed(.0375, .0185, .003, .0018, at(u - .006, -.1365)));
      knobs.push(panel(.0355, .0165, .0025, .0045, at(u - .006, -.1365)));
    }
    // Under both ends of the hood sits a lens-shaped bezel: clock and hazard button on the right, warning lamps on the left.
    const pod = (x, y, tilt, w) => {
      const place = chain(turn('z', tilt), mounted(x, y, .8)), o = roundRect(w, .034, .0165, pick(detail, 5, 4, 2)), row = (k, d) => o.map(([u, v]) => place([u * (1 - k / w * 2), v * (1 - k / .017), d]));
      vents.push(loft([row(-.004, -.012), row(-.003, .012), row(0, .0165), row(.003, .0155), row(.004, .010)], { caps: [true, true] }));
      return place;
    };
    const watch = pod(.080, .786, 19, .108), lamps = pod(.590, .772, -34, .108);
    printed.push(card('clock', .058, .0138, chain(move(.012, -.0035, .0125), watch)));
    if (!far) {
      printed.push(card('hazard', .017, .0125, chain(move(-.0345, -.002, .0175), watch)));
      knobs.push(panel(.0205, .0155, .003, .006, chain(move(-.0345, -.002, .0095), watch)));
      beds.push(bed(.060, .0065, .003, .003, chain(move(.012, .0085, .0095), watch)), bed(.074, .0065, .003, .003, chain(move(0, .008, .0095), lamps)), bed(.080, .010, .003, .003, chain(move(0, -.0045, .0095), lamps)));
    }
    // The left end of the panel: dimmer knob, boost timer and its small black box.
    printed.push(card('timer', .062, .0185, chain(move(0, 0, .0125), mounted(.588, .659, .35))), card('box', .062, .019, chain(move(0, 0, .0125), mounted(.580, .634, .35))));
    knobs.push(panel(.064, .0205, .002, .0105, mounted(.588, .659, .35)), panel(.064, .021, .002, .0105, mounted(.580, .634, .35)));
    knobs.push(spin([[-.003, .0125], [.004, .012], [.006, .0085], [.014, .008], [.0155, .006], [.0155, 0]], pick(detail, 20, 12, 8), mounted(.535, .710, .3)));

    // ---- the passenger side: a long smooth pad with a framed insert, two louvred vents and a rolled glove box ----
    const insert = (x, w, h, r, d, finish) => panel(w, h, r, d, padFace(x, .7205), .002, 5);
    const seam = (points, r = .0016) => tube(points, r, { seg: near ? 4 : 3, closed: true });
    const outline = (x, w, h, r, d = .0005) => roundRect(w, h, r, near ? 6 : 2).map(([u, v]) => padFace(x, .7205)([u, v, d]));
    out.push(piece('PASSENGER_GAUGE_PANEL', insert(-.4015, .262, .100, .006, .003), VINYL));
    out.push(piece('PAD_SEAMS', [seam(outline(-.4045, .496, .117, .030)), seam(outline(-.4015, .267, .105, .008))], 'dark'));
    const louvre = (x, y, w, h, n) => {
      const place = padFace(x, y), row = (k, d) => roundRect(w - k * 2, h - k * 2, Math.max(.002, .010 - k), pick(detail, 4, 3, 1)).map(([u, v]) => place([u, v, d]));
      vents.push(loft([row(-.004, -.002), row(-.003, .0045), row(0, .0065), row(.003, .0055), row(.0045, .0022)], { caps: [false, false] }));
      beds.push(bed(w - .008, h - .008, .005, .0022, place));
      if (!far) for (let i = 0; i < n; i++) blades.push(box(w - .010, .0062, .0030, { place: chain(turn('x', 24), move(0, lerp(-h / 2 + .012, h / 2 - .012, i / (n - 1)), .0062), place) }));
    };
    louvre(-.2055, .7275, .070, .070, 5);
    louvre(-.590, .7110, .080, .062, 5);
    louvre(-.590, .7605, .080, .020, 2);
    if (!far) for (const [x, y] of [[-.2055, .6835], [-.590, .674]]) {
      const place = padFace(x, y);
      beds.push(bed(.030, .0075, .003, .0024, place));
      for (let i = 0; i < 5; i++) blades.push(box(.0030, .0088, .004, { place: chain(move(-.009 + i * .0045, 0, .0035), place) }));
    }
    // A slot for the windscreen air and a round grille on top of the pad.
    const top = facing([0, .8226, -.655], [0, 1, -.03], [0, 0, -1]);
    beds.push(bed(.50, .013, .006, .0015, chain(move(-.32, 0, 0), top)));
    if (!far) { beds.push(plate(circle(.028, 24).map(([u, v]) => [u, v * .62]), .0022, { place: chain(move(-.605, -.045, 0), top) })); vents.push(tube(circle(.0295, 24).map(([u, v]) => chain(move(-.605, -.045, .0015), top)([u, v * .62, 0])), .0022, { closed: true, seg: 5 })); }
    const glove = facing([-.405, .528, -.507], [0, .05, 1]);
    const lid = range(pick(detail, 7, 5, 3), (i, n) => { const t = i / (n - 1), a = Math.PI / 2 * t; return [.022 * Math.sin(a), .020 * (1 - Math.cos(a))]; });
    out.push(piece('GLOVE_BOX', loft(lid.map(([d, k]) => roundRect(.455 - 2 * k, .122 - 2 * k, .026, near ? 6 : 3).map(([u, v]) => glove([u, v + .004 * (d / .022), d])))), VINYL, { crease: 60 }));
    out.push(piece('GLOVE_LATCH', panel(.072, .021, .006, .004, chain(move(.045, .020, .0215), glove)), 'glossBlack'));
    out.push(piece('AIR_VENTS', vents, PLASTIC, { crease: 50 }), piece('SWITCH_BEDS', beds, 'dark'), piece('HEATER_DIALS', knobs, PLASTIC), piece('DASH_PRINT', printed, 'paint'));
    if (!far) out.push(piece('VENT_SLATS', blades, 'dash'));
    if (metal.length) out.push(piece('PANEL_METAL', metal, 'alloy'));

    // ---- steering column: a moulded shroud, two stalks with their rings ----
    const ringOf = (w, h, d, dy, r) => roundRect(w, h, r, near ? 5 : 2).map(([u, v]) => onColumn([u, v + dy, d]));
    out.push(piece('STEERING_COLUMN', loft([ringOf(.090, .072, -.094, -.002, .030), ringOf(.112, .092, -.098, -.004, .034), ringOf(.140, .112, -.125, -.010, .036), ringOf(.150, .122, -.175, -.014, .036), ringOf(.150, .122, -.240, -.010, .036)]), PLASTIC, { crease: 50 }));
    if (!far) {
      const stalks = [], marks = [];
      for (const s of [-1, 1]) {
        const a = onColumn([s * .056, .026, -.140]), b = onColumn([s * .150, .062, -.092]), d = unit(sub(b, a)), l = len(sub(b, a)), n = pick(detail, 14, 8, 6);
        const stick = facing(a, d);
        stalks.push(spin([[0, .0075], [l * .42, .0065], [l * .44, .0105], [l * .60, .0110], [l * .605, .0095], [l * .625, .0095], [l * .63, .0112], [l * .93, .0118], [l * .98, .0100], [l, .0070], [l, 0]], n, stick));
        if (near) marks.push(...[.52, .70].map(k => spin([[l * k, .0110], [l * k, .0130], [l * (k + .013), .0130], [l * (k + .013), .0110]], n, stick)));
      }
      out.push(piece('COLUMN_STALKS', stalks, 'glossBlack'));
      if (near) out.push(piece('STALK_MARKS', marks, 'number'));
    }
    return out;
  }

  function steering(detail) {
    // The steering node is in wheel space. Its donor matrix supplies the tilt.
    const near = detail === 'near', n = pick(detail, 72, 32, 16), radius = .166, extra = { slot: 'STEERINGWHEEL' };
    const bend = (a, b) => Math.exp(-((((a - b + 3 * Math.PI) % TAU - Math.PI) / .30) ** 2));
    const thick = a => .0134 + .0022 * (bend(a, .72) + bend(a, Math.PI - .72)); // fatter where the thumbs lie
    const onRim = (a, r = radius) => [r * Math.cos(a), r * Math.sin(a), 0];
    const rim = tube(range(n, i => onRim(i * TAU / n)), t => thick(t * (n - 1) / n * TAU), { seg: pick(detail, 14, 8, 4), closed: true, up: [0, 0, 1], flat: [1.12, 1] });
    // The metal plate: three arms that run into the middle in wide curves.
    const half = [[.119, -.021], [.088, -.0235], [.056, -.035], [.034, -.060], [.0255, -.088], [.0235, -.119]];
    const top = [[-.119, .017], [-.092, .030], [-.056, .046], [0, .054], [.056, .046], [.092, .030], [.119, .017]];
    const step = pick(detail, 4, 2, 1), lower = curve(half, step), outline = [...lower.map(([x, y]) => [-x, y]), ...lower.slice().reverse(), ...curve(top, step).reverse()];
    const spokes = plate(outline.filter((p, i) => { const q = outline[(i + 1) % outline.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6; }), .005, { bevel: near ? .0012 : 0, steps: 1, place: move(0, 0, -.013) });
    // Leather sleeves close the gap between the arms and the rim.
    const sleeve = (a, w) => {
      const rows = [[.112, w, .0052], [.118, w * 1.02, .0082], [.134, w * 1.08, .0098], [.150, w * 1.45, .0112], [.166, w * 2.0, .0098]];
      return loft((near ? curve(rows, 2) : rows).map(([r, b, d]) => range(pick(detail, 14, 10, 6), (i, m) => { const q = i * TAU / m; return turn('z', a)([r, b * Math.sin(q), -.0095 * smooth(.168, .125, r) + d * Math.cos(q)]); })));
    };
    const sleeves = [sleeve(0, .0205), sleeve(180, .0205), sleeve(270, .0255)];
    const ringed = (profile, n = 40) => spin(profile, pick(detail, n, 24, 12));
    const out = [piece('WHEEL_RIM', rim, LEATHER, extra), piece('WHEEL_SPOKES', spokes, 'cage', extra),
      piece('WHEEL_HUB', ringed([[-.021, .052], [-.013, .052], [-.013, .036], [-.004, .0355], [.001, .034], [.001, .0285], [-.003, .0270]]), 'glossBlack', extra),
      piece('HORN_BUTTON', ringed([[-.003, .0272], [.0015, .0262], [.0035, .022], [.0048, .013], [.0052, 0]]), 'glossBlack', extra),
      piece('WHEEL_SLEEVES', sleeves, PLASTIC, { ...extra, crease: 60 }),
      // The adapter behind the wheel is covered with a ribbed rubber sleeve.
      piece('HUB_BOSS', ringed([[-.090, .044], ...range(pick(detail, 7, 4, 1), (i, m) => { const w = lerp(-.088, -.026, i / m), d = .062 / m; return [[w, .047], [w + d * .55, .0475], [w + d * .8, .0435]]; }).flat(), [-.021, .046]], 22), 'rubber', extra)];
    if (detail === 'far') return out;
    const bolts = range(6, i => { const a = (i + .5) * TAU / 6; return spin([[-.0085, .0052], [-.0056, .0049], [-.0043, .0036], [-.0042, .0024], [-.0058, .0021], [-.0058, 0]], near ? 10 : 8, move(.0432 * Math.sin(a), .0432 * Math.cos(a), 0)); });
    out.push(piece('HUB_FASTENERS', bolts, 'chrome', extra));
    out.push(piece('HORN_SIGN', [plate([[.0085, -.0118], [.0015, -.0098], [.0015, -.0066], [.0085, -.0046]], .0012, { place: move(0, 0, .0061) }),
      plate([[.0015, -.0078], [-.0085, -.0078], [-.0085, -.0116], [-.0065, -.0116], [-.0065, -.0098], [.0015, -.0098]], .0012, { place: move(0, 0, .0061) })], 'number', extra));
    // Seams: thin rings where two pieces of leather meet, and the thread on the inside of the rim.
    const seams = [];
    for (const a of [.36, 1.08, Math.PI - 1.08, Math.PI - .36, -.42, Math.PI + .42]) {
      const c = onRim(a), r = thick(a) + .0004, U = unit(c), m = near ? 14 : 8;
      seams.push(tube(range(m, i => { const q = i * TAU / m; return add(c, [U[0] * r * 1.12 * Math.cos(q), U[1] * r * 1.12 * Math.cos(q), r * Math.sin(q)]); }), .0011, { closed: true, seg: 3 }));
    }
    out.push(piece('RIM_SEAMS', seams, 'dark', extra));
    if (near) {
      const thread = new Shape(), inner = (a, w) => { const r = thick(a); return add(onRim(a, radius - r * 1.12 * Math.sqrt(1 - w * w) - .0014), [0, 0, w * r]); };
      for (let i = 0; i < 132; i++) { const a = i * TAU / 132; if ([0, Math.PI, 1.5 * Math.PI].some(b => bend(a, b) > .30)) continue; thread.add(new Shape().quad(inner(a - .008, .30), inner(a - .003, .30), inner(a + .008, .62), inner(a + .003, .62)).facing([-Math.cos(a), -Math.sin(a), .8])); }
      out.push(piece('RIM_THREAD', thread, 'leather', extra));
    }
    return out;
  }

  // ---- seats: a soft skin over cross-sections along the back and the cushion -----------------------------------------
  // y, z of the middle, half width, half width of the blue middle, height of the bolsters, thickness.
  const BACK = [[.330, .236, .186, .092, .040, .052], [.420, .264, .206, .096, .062, .062], [.520, .294, .214, .102, .070, .066], [.620, .322, .211, .110, .066, .066],
    [.700, .344, .210, .122, .054, .062], [.770, .361, .213, .150, .044, .058], [.845, .379, .204, .168, .032, .050], [.930, .399, .164, .138, .022, .044],
    [1.000, .416, .134, .116, .014, .045], [1.060, .431, .117, .103, .009, .045], [1.098, .441, .092, .081, .005, .038], [1.118, .447, .052, .044, .002, .024], [1.123, .449, .016, .012, 0, .010]];
  const BASE = [[.250, -.126, .152, .100, .004, .02], [.292, -.149, .172, .116, .010, .04], [.328, -.144, .188, .126, .022, .06], [.350, -.110, .200, .130, .038, .07],
    [.354, -.045, .208, .132, .052, .08], [.348, .050, .211, .132, .062, .09], [.341, .140, .211, .128, .064, .09], [.337, .205, .206, .122, .054, .09], [.334, .262, .194, .112, .042, .08]];
  const puff = (x, [, , W, blue, b]) => { // how far the skin stands out: a shallow middle, round bolsters at both sides
    const c = blue / W, a = Math.min(1, Math.abs(x)); if (a <= c) return b * .12 * (a / c) ** 3;
    const q = (a - c) / (1 - c); return b * (.12 * (1 - q) + .95 * Math.sin(Math.PI * (q * .92 + .0001)) ** .72);
  };
  const seatRow = (rows, s) => { const i = clamp(Math.floor(s), 0, rows.length - 2), r = mix(rows[i], rows[i + 1], s - i), d = unit([0, rows[i + 1][0] - rows[i][0], rows[i + 1][1] - rows[i][1]]); return { r, n: [0, d[2], -d[1]] }; };
  // The point on the skin at station s, x metres from the middle of the seat.
  const onSeat = (rows, s, x, lift = 0) => { const { r, n } = seatRow(rows, s); return add([x, r[0], r[1]], mul(n, puff(x / r[2], r) + lift)); };
  const outOfSeat = (rows, s, x) => { const h = .004, g = unit(cross(sub(onSeat(rows, s, x + h), onSeat(rows, s, x - h)), sub(onSeat(rows, s + .05, x), onSeat(rows, s - .05, x)))), { n } = seatRow(rows, s); return g[1] * n[1] + g[2] * n[2] < 0 ? mul(g, -1) : g; };
  const stationAt = (rows, y) => { const i = Math.max(1, rows.findIndex(r => r[0] >= y)); return i - 1 + (y - rows[i - 1][0]) / (rows[i][0] - rows[i - 1][0]); };

  function seats(detail) {
    const near = detail === 'near', far = detail === 'far', out = [], steps = pick(detail, 2, 2, 1), HOLE = [.24, .64], LOW = 6; // the holes lie between stations 6 and 7 of the back
    const blue = pick(detail, [0, .24, .44, .64, .84, 1], [0, .24, .64, 1], [0, 1]), black = pick(detail, [.11, .30, .54, .79, .93, 1], [.18, .42, .72, 1], [.5, 1]);
    const back = curve(BACK, steps), base = curve(BASE, pick(detail, 2, 2, 1)), columns = [...black.map(q => [1, q]).reverse(), ...blue.slice(1).map(g => [0, g]).reverse()], all = [...columns.map(c => [-1, ...c]), [1, 0, 0], ...columns.slice().reverse().map(c => [1, ...c])];
    const xOf = ([side, dark, k], r) => side * (dark ? lerp(r[3], r[2], k) : r[3] * k);
    const skin = (rows, holes) => {
      const F = rows.map((r, i) => { const { n } = seatRow(rows, i); return all.map(c => { const x = xOf(c, r); return add([x, r[0], r[1]], mul(n, puff(x / r[2], r))); }); });
      const B = rows.map((r, i) => { const { n } = seatRow(rows, i); return all.map(c => { const x = xOf(c, r) / r[2]; return add([x * r[2] * .985, r[0], r[1]], mul(n, -r[5] * (.30 + .70 * Math.sqrt(1 - x * x * .98)))); }); });
      const suede = new Shape(), cover = new Shape(), m = all.length, face = (...p) => new Shape().quad(...p);
      const open = (i, j) => { if (!holes || far || i < LOW * steps || i >= (LOW + 1) * steps) return false; const a = all[j], b = all[j + 1]; return !a[1] && !b[1] && a[0] * b[0] > 0 && Math.min(a[2], b[2]) >= HOLE[0] - .01 && Math.max(a[2], b[2]) <= HOLE[1] + .01; };
      for (let i = 0; i < rows.length - 1; i++) {
        const { n } = seatRow(rows, i);
        for (let j = 0; j < m - 1; j++) {
          const f = [F[i][j], F[i][j + 1], F[i + 1][j + 1], F[i + 1][j]], b = [B[i][j], B[i][j + 1], B[i + 1][j + 1], B[i + 1][j]];
          if (!open(i, j)) { (all[j][1] && all[j][2] > 0 || all[j + 1][1] && all[j + 1][2] > 0 ? cover : suede).add(face(...f).facing(n)); if (holes) cover.add(face(...b).facing(mul(n, -1))); continue; }
          const mid = mul(f.reduce(add), .25); // the four walls of a hole
          for (const [k, l, di, dj] of [[0, 1, -1, 0], [1, 2, 0, 1], [2, 3, 1, 0], [3, 0, 0, -1]]) if (!open(i + di, j + dj)) cover.add(face(f[k], f[l], b[l], b[k]).facing(sub(mid, mul(add(f[k], f[l]), .5))));
        }
        // Nobody sees the cushion from below, so it has no underside.
        for (const [j, s] of [[0, -1], [m - 1, 1]]) cover.add(face(F[i][j], F[i + 1][j], B[i + 1][j], B[i][j]).facing([s, 0, 0]));
      }
      for (const [i, d] of [[0, [0, -1, 0]], [rows.length - 1, [0, 1, 0]]]) cover.add(loft([F[i], B[i]], { closed: false }).facing(d));
      return { suede, cover };
    };
    const rest = skin(back, true), pad = skin(base, false), both = shapes => [-.36, .36].flatMap(x => shapes.map(s => s.map(move(x, 0, 0))));
    out.push(piece('BUCKET_SEATS', both([rest.cover, pad.cover]), 'cloth', { crease: 62 }), piece('SEAT_INSERTS', both([rest.suede, pad.suede]), SUEDE, { crease: 62 }));
    // The seat stands on a plain base with two rails.
    const base2 = [box(.33, .11, .33, { place: move(0, .232, .075) })];
    out.push(piece('SEAT_BASE', both(base2), 'dark'));
    if (far) return out;
    const rails = [], frames = [], belts = [], hard = [], pads = [], thread = [], red = [];
    for (const x of [-.14, .14]) rails.push(box(.024, .030, .42, { place: move(x, .180, .06) }));
    rails.push(pipe([[-.13, .222, -.128], [-.12, .222, -.160], [.12, .222, -.160], [.13, .222, -.128]], .006, false, 6));
    const S6 = LOW * steps, S7 = (LOW + 1) * steps, y6 = back[S6][0], y7 = back[S7][0];
    for (const s of [-1, 1]) {
      const corner = (k, h) => { const r = back[k]; return [s * r[3] * h, r[0], .013]; };
      const ring = rounded([corner(S6, HOLE[0]), corner(S6, HOLE[1]), corner(S7, HOLE[1]), corner(S7, HOLE[0])], near ? 3 : 2);
      const path = d => ring.map(([x, y]) => onSeat(back, clamp(stationAt(back, y), 0, back.length - 1.001), x, d));
      frames.push(tube(path(.001), .0062, { closed: true, seg: near ? 7 : 5, up: [0, .23, -1], flat: [1.1, .85] }));
      // Shoulder belts come through the holes, follow the back and meet in the buckle on the lap.
      const xb = y => lerp(.036, .066, smooth(.42, .86, y)), low = [.80, .74, .66, .58, .50, .44].map(y => onSeat(back, stationAt(back, y), s * xb(y), .0055));
      const r = back[S6], through = [[s * .070, y6 + .034, r[1] + .100], [s * .070, y6 + .030, r[1] + .034], [s * .069, y6 + .020, r[1] - .016]];
      const strap = (points, w) => tube(points, 1, { section: [[-w / 2, -.0011], [w / 2, -.0011], [w / 2, .0011], [-w / 2, .0011]], up: [0, .55, -.83] });
      const run = curve([...through, ...low, [s * .030, .392, .205], [s * .022, .378, .178]], 2);
      belts.push(strap(run, .046));
      const lap = curve([[s * .206, .345, .285], [s * .204, .402, .243], [s * .170, .413, .214], [s * .110, .374, .186], [s * .040, .372, .166]], near ? 4 : 2);
      belts.push(tube(lap, 1, { section: [[-.023, -.0011], [.023, -.0011], [.023, .0011], [-.023, .0011]], up: [0, .95, -.3] }));
      // A slide on each shoulder belt, and the pad with the printed name.
      const slide = onSeat(back, stationAt(back, .575), s * xb(.575), .008), sit = seatRow(back, stationAt(back, .575)).n;
      hard.push(plate(roundRect(.060, .034, .005, 2), .004, { bevel: .001, place: facing(slide, sit) }));
      hard.push(box(.052, .008, .005, { bevel: .0015, steps: 1, place: chain(move(0, 0, .005), facing(slide, sit)) }));
      const cells = range(near ? 7 : 3, (i, n) => { const t = i / (n - 1), y = lerp(.655, .800, t), k = stationAt(back, y), m = s * xb(y); return [-.030, .030].map(d => onSeat(back, k, m, .0125).map((v, a) => a ? v : v + d)); });
      const cloth = new Shape(); cells.slice(1).forEach((row, i) => { const t = [i, i + 1].map(k => k / (cells.length - 1)), q = [cells[i][0], cells[i][1], row[1], row[0]], w = [[t[0], 0], [t[0], 1], [t[1], 1], [t[1], 0]].map(([a, b]) => inside(true, 'pad', 1 - a, 1 - b)); cloth.add(new Shape().quad(...q, ...w).facing([0, .2, -1])); });
      pads.push(cloth);
      const under = cells.map(row => row.map(p => add(p, [0, -.001, .0095])));
      hard.push(box(.010, .018, .010, { place: move(s * .200, .352, .276) }));
      belts.push(loft(cells.map((row, i) => [add(row[0], [-.001, 0, .0018]), add(row[1], [.001, 0, .0018]), add(under[i][1], [.003, 0, 0]), add(under[i][0], [-.003, 0, 0])])));
      if (near) { // white thread beside the blue middle and along the crown of the bolsters
        const line = (rows, a, b, x, n = 60) => { const pts = range(n, i => { const k = lerp(a, b, i / (n - 1)); return [k, s * x(seatRow(rows, k).r)]; }); return stitches(pts.map(([k, w]) => onSeat(rows, k, w)), (p, i) => outOfSeat(rows, pts[i][0], pts[i][1]), { pitch: .0165, length: .0106 }); };
        thread.push(line(back, 1, back.length - 6, r => lerp(r[3], r[2], .17)), line(back, 1, stationAt(back, 1.0), r => lerp(r[3], r[2], .66)), line(back, 1, stationAt(back, .93), r => lerp(r[3], r[2], .74)));
        thread.push(line(base, 5, base.length - 3, r => lerp(r[3], r[2], .17), 30), line(base, 7, base.length - 3, r => lerp(r[3], r[2], .66), 30));
      }
    }
    if (near) for (const [rows, list] of [[back, [.42, .49, .56, .63, .70]], [base, null]]) for (const at of list || [-.06, .02, .10, .18]) for (const twin of [0, .009]) {
      const k = list ? stationAt(rows, at + twin) : (() => { const i = rows.findIndex((r, q) => q > 6 && r[1] >= at + twin); return i - 1 + (at + twin - rows[i - 1][1]) / (rows[i][1] - rows[i - 1][1]); })();
      const w = seatRow(rows, k).r[3] * .97, pts = range(20, i => { const u = lerp(-1, 1, i / 19); return [k + (list ? .55 : .35) * (1 - u * u), u * w]; });
      thread.push(stitches(pts.map(([a, x]) => onSeat(rows, a, x)), (p, i) => outOfSeat(rows, pts[i][0], pts[i][1]), { pitch: .0165, length: .0106 }));
    }
    const lock = facing([0, .382, .166], [0, .93, -.36], [0, 0, 1]);
    hard.push(spin([[-.008, .031], [.004, .031], [.008, .027], [.009, .016], [.007, .015]], near ? 24 : 14, lock));
    red.push(spin([[.006, .0155], [.011, .0145], [.012, 0]], near ? 16 : 10, lock));
    out.push(piece('SEAT_RAILS', both(rails), 'iron'), piece('HARNESS_SLOTS', both(frames), 'alu', { crease: 60 }), piece('SHOULDER_HARNESSES', both(belts), 'belt', { crease: 60 }),
      piece('BELT_BUCKLES', both(hard), 'alu'), piece('BELT_RELEASE', both(red), 'red'), piece('BELT_PADS', both(pads), 'paint', { crease: 60 }));
    if (near) out.push(piece('SEAT_SEAMS', both(thread), THREAD));
    return out;
  }

  // ---- doors: a leather top, a suede middle with armrest and speaker, a plain lower part -----------------------------
  const DOOR = [[.16, .684], [.25, .675], [.40, .676], [.50, .681], [.60, .685], [.69, .688], [.74, .6865], [.780, .690], [.815, .6895], [.842, .693], [.858, .7015], [.868, .712], [.875, .722]];
  const doorX = (z, y) => along(DOOR, y)[0] - .020 * smooth(-.35, -.69, z) - .020 * smooth(.35, .71, z) * smooth(.87, .80, y);
  // The upper edge of a door rises to the rear. So the soft top grows with it, right up to the seal of the window.
  const belt = z => along([[-.69, .820], [-.60, .852], [-.5, .871], [-.4, .877], [-.2, .884], [0, .894], [.2, .901], [.4, .908], [.71, .915]], z)[0];
  const cardPoint = (z, y) => [doorX(z, y), y > .78 ? .78 + (y - .78) * (belt(z) - .78) / .095 : y, z];
  const INLAY = [[-.56, .425, .757], [-.40, .405, .742], [-.124, .388, .712], [.10, .385, .672], [.25, .390, .628], [.34, .405, .586], [.39, .430, .548], [.413, .456, .518], [.42, .486, .488]];
  function doors(detail) {
    const near = detail === 'near', far = detail === 'far', out = [], round = [], hard = [], dark = [], metal = [], red = [], prints = [];
    const ys = near ? [...DOOR.slice(0, 6).map(p => p[0]), ...curve(DOOR.slice(6), 2).map(p => p[0])] : far ? [.16, .69, .815, .858, .875] : DOOR.map(p => p[0]);
    const card3 = sheet(ys.map(y => range(pick(detail, 15, 11, 5), (i, n) => { const z = lerp(-.69, .62, i / (n - 1)); return cardPoint(z, y); })), { out: [-1, .3, 0] });
    out.push(piece('DOOR_CARDS', paired(card3), LEATHER, { crease: 60 }));
    // The suede lies on the card like a flat cushion. Its front edge gives way to the speaker panel.
    const nose = [[0, -.515], [.25, -.500], [.55, -.470], [.80, -.500], [1, -.545]], suede = (s, t, lift = 1) => {
      const z = lerp(along(nose, t)[0], .42, 1 - (1 - s) ** 1.35), [a, b] = along(INLAY, z), y = lerp(a, b, t), e = Math.min(t * (b - a), (1 - t) * (b - a), (1 - s) * .5, s * .5 + .012);
      return [doorX(z, y) - (.0022 + lift * .0065 * Math.min(1, Math.max(0, e) / .022) ** .5), y, z];
    };
    const tight = n => range(n, i => { const q = i / (n - 1); return q - Math.sin(q * TAU) / TAU * .75; });
    out.push(piece('DOOR_INLAYS', paired(sheet(tight(pick(detail, 11, 7, 3)).map(t => tight(pick(detail, 25, 14, 7)).map(s => suede(s, t))), { out: [-1, 0, 0] })), SUEDE, { crease: 70 }));
    if (near) {
      const line = range(70, i => { const z = lerp(-.53, .418, i / 69), y = along(INLAY, z)[1] + .008; return [doorX(z, y), y, z]; });
      const crown = range(60, i => { const z = lerp(-.60, .60, i / 59); return [doorX(z, .772), .772, z]; });
      out.push(piece('DOOR_THREAD', paired([stitches(line, [-1, 0, 0])]), SUEDE), piece('DOOR_SEAMS', paired([stitches(crown, [-1, .1, 0])]), 'leather'));
    }
    // The armrest grows out of the suede. Its top is a black leather pad, its front carries the handle.
    const ledge = [[.376, .004, .444, .470], [.358, .036, .420, .490], [.310, .058, .409, .499], [.150, .064, .402, .500], [-.050, .064, .402, .500], [-.140, .063, .402, .504],
      [-.195, .061, .402, .522], [-.310, .060, .404, .528], [-.352, .044, .412, .524], [-.385, .006, .432, .510]];
    const shelf = (near ? curve(ledge, 2) : ledge).map(([z, p, a, b]) => {
      const x = doorX(z, .45);
      return [[-.012, a], [p * .62, a], [p * .90, a + .006], [p, a + .024], [p, b - .022], [p * .92, b - .007], [p * .66, b], [-.012, b + .002]].map(([d, y]) => [x - d, y, z]);
    });
    out.push(piece('DOOR_ARMRESTS', paired(loft(shelf)), SUEDE, { crease: 62 }));
    const cushion = [[.352, .010, 0], [.335, .026, .008], [.27, .034, .014], [.05, .035, .015], [-.08, .035, .018], [-.125, .032, .030], [-.150, .024, .034], [-.166, .010, .022]];
    out.push(piece('ARMREST_PADS', paired(loft((near ? curve(cushion, 2) : cushion).map(([z, h, up]) => {
      const x = doorX(z, .45) - .032;
      return range(pick(detail, 12, 10, 6), (i, n) => { const a = i * TAU / n; return [x - h * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** .7, .494 + Math.max(0, up) * (.5 + .5 * Math.sin(a)) + .004 * Math.sin(a), z]; });
    }))), LEATHER, { crease: 70 }));
    const pull = facing([doorX(-.254, .465) - .0625, .465, -.254], [-1, 0, 0]), well = (k, d) => roundRect(.124 - 2 * k, .062 - 2 * k, .020 - k, pick(detail, 5, 3, 1)).map(([u, v]) => pull([u, v, d]));
    round.push(loft([well(-.003, -.004), well(-.002, .003), well(0, .005), well(.003, .0045), well(.005, .0012)], { caps: [true, true] }));
    hard.push(panel(.068, .019, .007, .0065, chain(move(.010, -.002, .0022), pull)));
    red.push(panel(.012, .016, .003, .005, chain(move(-.042, .001, .0022), pull)));
    // Window switches on a sloping panel in front of the armrest.
    const keys = facing([doorX(-.420, .54) - .028, .540, -.424], [-.66, .72, .20], [0, .1, -1]);
    round.push(plate(roundRect(.076, .146, .014, near ? 5 : 2), .034, { bevel: .003, steps: 2, place: chain(move(0, 0, -.034), keys) }));
    // On the right door the picture must not be a mirror image, so it is turned round before the door is.
    if (!far) for (const v of [.030, -.012]) prints.push(card('windows', .060, .030, chain(move(0, v, .0025), keys)), card('windows', .060, .030, chain(p => [-p[0], p[1] + v, p[2] + .0025], keys, mirror)));
    out.push(piece('DOOR_HANDLES', paired(hard), 'iron'), piece('DOOR_LOCKS', paired(red), 'red'), piece('HANDLE_RECESS', paired(round), PLASTIC, { crease: 55 }));
    if (far) return out;
    out.push(piece('WINDOW_SWITCHES', prints, 'paint'));
    const cone = facing([doorX(-.296, .620) - .0112, .620, -.296], [-1, .02, 0]), seg = pick(detail, 34, 20, 10), mesh = [], ring = [];
    ring.push(spin([[-.004, .0885], [.003, .088], [.006, .085], [.0065, .074], [.004, .0705], [.0015, .070]], seg, cone));
    mesh.push(spin([[.0018, .0705], [.0040, .040], [.0048, 0]], seg, cone));
    if (near) for (const a of [30, 150, 270]) metal.push(spin([[.006, .0032], [.0078, .0026], [.0078, 0]], 8, chain(move(0, .0795, 0), turn('z', a), cone)));
    out.push(piece('SPEAKER_BEZELS', paired(ring), 'glossBlack', { crease: 50 }),
      piece('DOOR_SPEAKERS', paired(mesh), PLASTIC, { uv: p => drawn('grille', clamp(.5 + (p[2] + .296) * 3.3, 0, 1), clamp(.5 - (p[1] - .620) * 6.6, 0, 1)) }));
    if (near) out.push(piece('SPEAKER_SCREWS', paired(metal), 'steel'));
    return out;
  }

  // ---- the long console between the seats ----------------------------------------------------------------------------
  function console_(detail) {
    const near = detail === 'near', far = detail === 'far', out = [], hard = [], dark = [];
    const zs = [-.52, -.46, -.40, -.36, -.33, -.30, -.26, -.22, -.16, -.10, -.04, .02, .090];
    out.push(piece('CENTRE_STACK', sheet(zs.map(z => { const y = consoleY(z); return [[.1355, y - .050], [.1345, y - .016], [.1300, y - .005], [.120, y], [.04, y + .0015], [-.05, y + .0015], [-.119, y]].map(([x, h]) => [x, h, z]); }), { out: [0, 1, 0] }), PLASTIC, { crease: 60 }));
    const wall = (x, z0, z1, a, b, d) => sheet(range(far ? 4 : 9, (i, n) => lerp(z0, z1, i / (n - 1))).map(z => [[x, a(z), z], [x + d, b, z]]), { out: [Math.sign(x), 0, 0] });
    const lowTop = z => consoleY(z) - .050, seamY = .385;
    out.push(piece('TRANSMISSION_TUNNEL', [wall(.1355, -.52, .47, z => lowTop(z) + .002, seamY, .001), sheet([-.362, -.322, -.26, -.18, -.10, 0, .08, .47].map(z => [z < -.35 ? -.1205 : -.1235, z]).map(([x, z]) => [[x, consoleY(z) + .002, z], [x - .001, seamY, z]]), { out: [-1, 0, 0] })], PLASTIC));
    // The carpet begins under the plastic, so there is no slit between the two.
    const skirt = (a, b) => sheet([-.72, -.30, .15, .60].map(z => [[a, seamY + .004, z], [b, seamY - .003, z], [b + Math.sign(b) * .010, .16, z]]), { out: [Math.sign(b), .3, 0] });
    out.push(piece('TUNNEL_CARPET', [skirt(.1338, .1388), skirt(-.1236, -.1305),
      wall(.1385, -.72, -.45, () => .56, seamY, 0), wall(-.1240, -.72, -.350, () => .43, seamY, 0)], 'carpet'));
    // Shift boot in its raised oval, the short lever and its round knob.
    const zg = -.222, gate = facing([0, consoleY(zg) + .001, zg], [0, 1, .145], [0, 0, -1]), corner = pick(detail, 7, 4, 2);
    const oval = (a, b, w, dv = 0) => roundRect(2 * a, 2 * b, a * .96, corner).map(([u, v]) => gate([u, v + dv, w]));
    // The collar rises slowly from the plate and drops steeply inside.
    out.push(piece('SHIFT_GATE', loft([oval(.078, .102, -.0015), oval(.070, .094, .0030), oval(.0615, .0845, .0100), oval(.0575, .080, .0118), oval(.0545, .077, .0106), oval(.0520, .074, .0005)], { caps: [false, false] }), PLASTIC, { crease: 65 }));
    const lever = [0, .020, .044], folds = pick(detail, 44, 24, 10), rise = pick(detail, 9, 6, 3);
    out.push(piece('SHIFT_BOOT', loft(range(rise + 1, i => {
      // Soft leather: five or six folds that hang from the collar and die out at the frame and at the top.
      const t = i / rise, w = lerp(.002, lever[2], t ** 1.25), a = lerp(.0515, .0125, t ** .60), b = lerp(.0735, .0125, t ** .60), v0 = lever[1] * t, slack = Math.sin(Math.PI * t ** .8);
      return range(folds, j => { const q = j * TAU / folds, k = 1 + (.13 * Math.abs(Math.sin(q * 2.5 + .7 + t)) - .06 + .06 * Math.sin(q * 7 + 2 + 3 * t)) * slack; return gate([a * k * Math.cos(q), v0 + b * k * Math.sin(q), w + .006 * slack * Math.sin(q * 5 + 1.4)]); });
    }), { caps: [false, true] }), VINYL, { crease: 70 }));
    const seat = facing(gate(lever), [0, 1, .20], [0, 0, -1]), ball = (h) => [h, Math.sqrt(Math.max(0, .0240 ** 2 - (h - .0300) ** 2))], seg = pick(detail, 32, 18, 8);
    const from = (a, b, n) => range(n + 1, i => ball(lerp(a, b, i / n)));
    out.push(piece('GEAR_KNOB', [spin([[.0100, .0118], ...from(.0115, .0330, pick(detail, 6, 4, 2))], seg, seat), spin(from(.0440, .0505, pick(detail, 3, 2, 1)), seg, seat)], 'glossBlack', { crease: 50 }),
      piece('GEAR_CAP', [spin([[-.008, .0145], [.004, .0135], [.0100, .0118]], seg, seat), spin([ball(.0330).map((v, i) => i ? v + .0006 : v), ball(.0380).map((v, i) => i ? v + .0008 : v), ball(.0440).map((v, i) => i ? v + .0006 : v)], seg, seat)], 'chrome', { crease: 50 }),
      piece('GEAR_STEM', spin([[.0505, ball(.0505)[1]], [.0528, .0085], [.0540, 0]], seg, seat), 'glossBlack'));
    if (!far) out.push(piece('GEAR_PRINT', face('gears', .0098, near ? 20 : 10, chain(move(0, 0, .0561), seat)), 'paint'));
    // The handbrake lies along the driver's edge: bare lever behind, wrapped grip in front, button at the end.
    const heel = [.099, .488, -.004], tip = [.099, .535, -.306], d = unit(sub(tip, heel)), l = len(sub(tip, heel)), brake = facing(heel, d), n = pick(detail, 18, 10, 6);
    out.push(piece('HANDBRAKE', [spin([[0, .0095], [l * .40, .0098]], n, brake), spin([[l * .385, .0098], [l * .40, .0128], [l * .43, .0138], [l * .60, .0143], [l * .80, .0150], [l * .95, .0140], [l * .985, .0105], [l * .99, .0075]], n, brake)], LEATHER, { crease: 50 }));
    out.push(piece('HANDBRAKE_BUTTON', spin([[l * .985, .0062], [l * 1.03, .0062], [l * 1.04, .0048], [l * 1.042, 0]], near ? 14 : 8, brake), 'glossBlack'));
    hard.push(loft([[.050, .010, .002], [.040, .017, .020], [.005, .0185, .032], [-.045, .0165, .026], [-.085, .0125, .010], [-.100, .009, .001]].map(([z, w, h]) => { const y = consoleY(z); return [[-w, 0], [-w, h * .7], [-w * .6, h], [w * .6, h], [w, h * .7], [w, 0]].map(([x, v]) => [.099 + x, y - .002 + v, z]); })));
    if (!far) {
      dark.push(panel(.026, .165, .012, .0022, facing([.099, consoleY(-.185) + .0005, -.185], [0, 1, .145], [0, 0, -1]), .0003, 4));
      if (near) out.push(piece('GRIP_WRAP', [.462, .945].map(k => spin([[l * k, .0149], [l * (k + .010), .0149]], n, brake)), 'dark'));
      const lid = facing([-.030, consoleY(-.066) + .001, -.066], [0, 1, .115], [0, 0, -1]);
      hard.push(panel(.088, .092, .007, .0045, lid)); dark.push(tube(roundRect(.091, .095, .0085, 4).map(([u, v]) => lid([u, v, .0012])), .0014, { closed: true, seg: 4 }));
      hard.push(panel(.018, .010, .003, .008, chain(move(0, .034, 0), lid)));
    }
    // The box behind it: a padded leather cover on a plain body, with a seam and a latch.
    const bs = pick(detail, 4, 2, 1);
    out.push(piece('ARMREST_PAD', box(.226, .050, .405, { bevel: .019, steps: bs, place: move(.002, .4665, .2705) }), LEATHER, { crease: 60 }));
    hard.push(box(.216, .076, .398, { bevel: .006, steps: 1, place: move(.002, .412, .2705) }));
    if (!far) { hard.push(panel(.040, .016, .004, .004, facing([.055, .4915, .096], [0, 1, .02], [0, 0, -1]))); dark.push(panel(.030, .008, .003, .0062, facing([.055, .4915, .096], [0, 1, .02], [0, 0, -1]))); }
    if (near) out.push(piece('ARMREST_SEAMS', [-1, 1].map(s => stitches(range(30, i => [.002 + s * .086, .4915, lerp(.088, .452, i / 29)]), [0, 1, 0])), 'trim'));
    out.push(piece('CONSOLE_PARTS', hard, PLASTIC, { crease: 50 }));
    if (dark.length) out.push(piece('CONSOLE_GAPS', dark, 'dark'));
    return out;
  }

  function cabin(detail) {
    const near = detail === 'near', far = detail === 'far', out = [];
    // A bent pipe: straight between the corners, with a round bend in each.
    const bent = (points, r, seg = pick(detail, 14, 8, 5), bend = .09) => tube(points.flatMap((p, i) => {
      if (!i || i === points.length - 1) return [p];
      const a = add(p, mul(unit(sub(points[i - 1], p)), bend)), b = add(p, mul(unit(sub(points[i + 1], p)), bend)), n = pick(detail, 5, 4, 2);
      return range(n + 1, k => { const t = k / n; return mix(mix(a, p, t), mix(p, b, t), t); });
    }), r, { seg });
    // ---- floor, firewall and the carpet of the boot ----
    const across = (w, y, z, n = 3) => range(n, i => [lerp(-w, w, i / (n - 1)), y, z]);
    out.push(piece('FLOOR', sheet([across(.70, .790, -.715), across(.69, .56, -.712), across(.68, .43, -.71), ...[-.46, -.20, .05, .30, .60].map(z => across(.70, .16, z)), across(.66, .20, .655), across(.655, .47, .715), across(.65, .495, .745)], { out: [0, 1, 1] }), 'carpet', { crease: 30 }));
    const deck = z => along([[.745, .495], [1.2, .520], [1.72, .560]], z)[0];
    out.push(piece('REAR_DECK', [sheet([.745, 1.0, 1.25, 1.5, 1.72].map(z => across(.458, deck(z), z)), { out: [0, 1, 0] }), sheet([across(.61, .550, 1.72), across(.61, .74, 1.727), across(.612, .842, 1.735)], { out: [0, 0, -1] })], 'carpet'));
    // The carpet runs from the deck over the rear wheel houses and up to the quarter windows.
    const arch = z => .325 + Math.sqrt(Math.max(0, .381 ** 2 - (z - 1.275) ** 2)), wall = [[.575, .686, .702, .714], [.70, .655, .680, .704], [.80, .645, .668, .700], [.95, .632, .652, .692], [1.25, .612, .640, .675], [1.50, .600, .628, .642], [1.735, .584, .594, .600]];
    const zs = far ? [.745, .97, 1.12, 1.275, 1.43, 1.58, 1.735] : [.745, .85, .955, 1.0, 1.05, 1.11, 1.19, 1.275, 1.36, 1.44, 1.50, 1.55, 1.595, 1.66, 1.735];
    out.push(piece('REAR_SIDES', paired([sheet(zs.map(z => {
      const [b, c, e] = along(wall, z), y = deck(z), t = Math.max(y, arch(z)), k = Math.min(1, (t - y) / .02);
      return [[.4575, y - .002, z], [.4575, t - .020 * k, z], [.462, t - .006 * k, z], [.476, t, z], [b, t + .004, z], [lerp(b, c, .5), Math.max(.70, t + .012), z], [c, .755, z], [e, .818, z]];
    }), { out: [-1, .6, 0] }), sheet([[.575, .16], [.655, .20], [.715, .47], [.745, .495]].map(([z, y]) => { const [b, c, e] = along(wall, z); return [[b - .006, y, z], [b, lerp(y, .755, .5), z], [c, .755, z], [e, .818, z]]; }), { out: [-1, .1, 0] })]), 'carpet', { crease: 60 }));
    // Black trim above it: a strip under the quarter window, then the rear pillar up to the edge of the hatch.
    const hatch = z => along([[.72, .500, 1.178], [.8, .541, 1.140], [.9, .556, 1.088], [1.0, .567, 1.056], [1.1, .577, 1.022], [1.2, .586, .986], [1.3, .594, .954], [1.4, .605, .916], [1.5, .611, .892], [1.6, .615, .870], [1.735, .617, .842]], z);
    out.push(piece('PILLAR_PANELS', paired([
      sheet([.600, .70, .85, 1.0].map(z => [[along(wall, z)[2], .818, z], [.720, .866, z], [.733, .910, z]]), { out: [-1, .4, 0] }),
      sheet((far ? [1.0, 1.3, 1.735] : [1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.735]).map(z => {
        const e = along(wall, z)[2], [x, y] = hatch(z), low = [lerp(e, x, .15) + .030 * smooth(1.4, 1.0, z), lerp(.818, y, .40), z], top = [x, y, z];
        return [[e, .818, z], low, add(mix(low, top, .55), [.006, .006, 0]), top];
      }), { out: [-1, -.2, 0] }),
      sheet([[.651, 1.034, 1.0], [.612, 1.086, .896], [.580, 1.136, .823], [.548, 1.178, .74]].map(p => [p, [...hatch(p[2] - .01), p[2]]]), { out: [-1, -1, 0] })]), VINYL, { crease: 70 }));
    // Join the door cards to the firewall and the inner wheel tubs.
    out.push(piece('KICK_PANELS', paired(sheet([
      [[.69, .800, -.712], [.70, .800, -.67], [.703, .800, -.59]], [[.68, .56, -.708], [.68, .56, -.64], [.69, .56, -.50]],
      [[.68, .43, -.71], [.67, .43, -.59], [.69, .43, -.47]], [[.70, .16, -.46], [.67, .16, -.43], [.69, .16, -.37]]], { out: [-1, 0, 0] })), 'carpet'));
    // Padded trim on the inner side of the windscreen pillars. The fourth meter is fixed to the left one.
    const pillar = [[.666, .795, -.678], [.640, .880, -.578], [.607, .955, -.428], [.575, 1.024, -.290], [.531, 1.105, -.085], [.496, 1.156, .112]];
    out.push(piece('PILLAR_TRIM', paired(tube(near ? curve(pillar, 3) : pillar, .021, { seg: pick(detail, 10, 6, 4), up: [.5, -.6, .3], flat: [1.45, .8] })), VINYL, { crease: 70 }));

    // ---- pedals ----
    if (!far) {
      const plates = [], arms = [], ribs = [];
      for (const [x, w, h] of [[.225, .048, .105], [.325, .064, .052], [.425, .054, .052]]) {
        const pedal = chain(turn('x', 25), move(x, .285, -.565));
        plates.push(panel(w, h, .008, .010, pedal)); arms.push(pipe([[x, .29, -.576], [x, .40, -.63], [x, .54, -.66]], .007, near, 6));
        for (let j = -2; j <= 2; j++) ribs.push(box(w * .74, .0035, .003, { place: chain(move(0, j * h * .17, .0112), pedal) }));
      }
      plates.push(panel(.070, .200, .012, .012, chain(turn('x', -52), move(.560, .265, -.560))));
      out.push(piece('PEDAL_PLATES', plates, 'rubber'), piece('PEDAL_ARMS', arms, 'steel'), piece('PEDAL_GRIPS', ribs, 'alu'));
      out.push(piece('FLOOR_MATS', [-.375, .375].map(x => plate(roundRect(.40, .50, .05, 4), .010, { bevel: .004, place: chain(turn('x', -90), move(x, .162, -.17)) })), 'cloth'));
    }

    // ---- roll cage behind the seats: a black hoop, yellow braces ----
    const hoop = [[.605, .17, .665], [.612, .800, .668], [.500, 1.150, .668], [-.500, 1.150, .668], [-.612, .800, .668], [-.605, .17, .665]];
    out.push(piece('CAGE_HOOP', [bent(hoop, .0205), ...[-1, 1].map(s => bent([[s * .500, 1.128, .690], [s * .535, .712, 1.33]], .0170))], 'iron'));
    out.push(piece('CAGE_BARS', [bent([[.594, .560, .700], [-.594, .560, .700]], .0205), bent([[.492, 1.134, .684], [-.560, .580, .700]], .0205)], 'yellow'));
    if (near) out.push(piece('CAGE_JOINTS', [[.594, .560, .700, 1, 0], [-.594, .560, .700, -1, 0], [.470, 1.122, .6845, .88, .46]].map(([x, y, z, a, b]) => spin([[-.020, .0225], [-.006, .0240], [.010, .0265]], 14, facing([x, y, z], [a, b, 0]))), 'yellow'));

    // ---- mirror on the windscreen, turned to the driver ----
    const glass = facing([0, 1.078, -.172], [.36, -.05, .92]), shape = (k, w) => roundRect(.216 * k, .062 * k ** 1.5, .024 * k, near ? 6 : 2).map(([u, v]) => glass([u, v, w]));
    out.push(piece('REAR_VIEW_HOUSING', loft([shape(.52, -.026), shape(.80, -.021), shape(.95, -.010), shape(1, .002), shape(.995, .009), shape(.965, .011), shape(.95, .0085)]), PLASTIC, { crease: 60 }),
      piece('REAR_VIEW_GLASS', plate(roundRect(.203, .0545, .0205, near ? 6 : 2), .0025, { place: chain(move(0, 0, .0085), glass) }), 'mirrorGlass'));
    if (!far) {
      out.push(piece('REAR_VIEW_STALK', [pipe([[-.004, 1.087, -.191], [0, 1.114, -.166], [0, 1.146, -.124]], .0075, near), spin([[-.009, .013], [.004, .014], [.010, .010], [.010, 0]], 14, facing([-.004, 1.085, -.190], [0, .4, .9]))], PLASTIC));
      // The drilled bracket hangs from the frame of the windscreen, as in the photo.
      const arm = facing([-.060, 1.139, -.118], [.10, -.32, .94]), row = range(5, i => [-.044 + i * .022, 0]);
      out.push(piece('MIRROR_BRACKET', plate(roundRect(.114, .024, .010, 4), .003, { bevel: .0008, place: arm }), 'polish'), piece('BRACKET_HOLES', row.map(([u, v]) => plate(circle(.0075, 12), .0012, { place: chain(move(u, v, .0038), arm) })), 'dark'));
      out.push(piece('SUN_VISORS', [-.275, .275].map(x => box(.36, .013, .135, { bevel: .005, steps: 1, place: chain(turn('x', -4), move(x, 1.193, .185)) })), 'cloth'));
    }
    return out;
  }

  // ---- the two gold bottles behind the seats, each in two clamps, with valve, hand wheel and braided hose ----------------
  function bottles(detail) {
    const near = detail === 'near', far = detail === 'far', seg = pick(detail, 26, 20, 10), gold = [], labels = [], bands = [], feet = [], brass = [], silver = [], hoses = [], wheels = [], nuts = [];
    const R = .083, L = .455;
    for (const s of [-1, 1]) {
      const body = facing([s * .245, .640, 1.585], [s * -.05, .40, -.915]); // u to the right of the car, v up, w along the bottle to its valve
      gold.push(spin([[0, 0], [.002, .030], [.010, .054], [.026, .073], [.050, R], [.350, R], [.385, .0775], [.415, .061], [.435, .041], [.445, .027], [L, .0245]], seg, body));
      const wrap = range(pick(detail, 26, 14, 6), (i, n) => i / (n - 1)), bend = (t, w) => { const a = (t - .5) * 4.4; return body([(R + .0030) * Math.sin(a), (R + .0030) * Math.cos(a), w]); };
      for (let i = 0; i < wrap.length - 1; i++) { const [a, b] = [wrap[i], wrap[i + 1]], at = (t, w) => inside(true, 'bottle', t, w); labels.push(new Shape().quad(bend(a, .300), bend(b, .300), bend(b, .118), bend(a, .118), at(a, 0), at(b, 0), at(b, 1), at(a, 1)).facing(p => sub(p, body([0, 0, .2])))); }
      for (const w of [.082, .330]) {
        bands.push(spin([[w - .011, R + .0015], [w - .011, R + .0042], [w + .011, R + .0042], [w + .011, R + .0015]], seg, body));
        const low = body([0, -R - .003, w]), y = along([[.745, .495], [1.2, .520], [1.72, .560]], low[2])[0];
        for (const k of [-1, 1]) feet.push(tube([body([k * .058, -.0625, w]), [low[0] + k * .070, y + .004, low[2]]], 1, { section: [[-.0012, -.010], [.0012, -.010], [.0012, .010], [-.0012, .010]], up: [0, 0, 1] }));
        feet.push(box(.185, .004, .026, { place: move(low[0], y + .003, low[2]) }));
        if (!far) { const lug = chain(move(0, R + .012, w), turn('z', s * 62), body); silver.push(box(.004, .020, .020, { place: chain(move(-.007, 0, 0), lug) }), box(.004, .020, .020, { place: chain(move(.007, 0, 0), lug) }), pipe([[-.016, .004, 0], [.016, .004, 0]].map(lug), .0035, false, 6)); }
      }
      brass.push(spin([[L - .012, .0290], [L + .006, .0290], [L + .010, .0215], [L + .012, .0150]], pick(detail, 16, 10, 6), body));
      silver.push(spin([[L + .010, .0145], [L + .052, .0145], [L + .056, .0095], [L + .070, .0085]], pick(detail, 16, 10, 6), body));
      wheels.push(spin([[L + .066, .010], [L + .068, .0265], [L + .075, .0290], [L + .083, .0265], [L + .086, .012], [L + .084, 0]], pick(detail, 18, 10, 6), body));
      if (far) continue;
      const spur = p => body([s * p[0], p[1], p[2]]), z = L + .030; // the outlet points to the outside of the car
      silver.push(pipe([[-.012, 0, z], [-.034, 0, z]].map(spur), .0085, false, 8));
      nuts.push(pipe([[-.034, 0, z], [-.050, 0, z]].map(spur), .0102, false, 6));
      silver.push(pipe([[.010, 0, z], [.028, 0, z]].map(spur), .0075, false, 8));
      const e = spur([-.050, 0, z]);
      // A short braided loop, down the outer side to a joint on the floor.
      const end = [s * .345, .530, 1.34];
      hoses.push(tube(curve([e, add(e, [s * .034, .008, .002]), add(e, [s * .070, -.030, .040]), add(e, [s * .078, -.110, .100]), add(end, [s * .004, .040, -.012]), end], near ? 5 : 3), .0062, { seg: near ? 6 : 5 }));
      nuts.push(box(.030, .026, .030, { bevel: .004, place: move(end[0], end[1] - .002, end[2]) }));
    }
    const out = [piece('REAR_BOTTLES', gold, 'brass', { crease: 50 }), piece('BOTTLE_LABELS', labels, 'paint', { crease: 60 }), piece('BOTTLE_BANDS', bands, 'polish'), piece('BOTTLE_FEET', feet, 'steel'), piece('BOTTLE_COLLARS', brass, 'brass'), piece('BOTTLE_VALVES', silver, 'chrome'), piece('BOTTLE_WHEELS', wheels, 'ivory')];
    if (!far) out.push(piece('BOTTLE_NUTS', nuts, 'ledBlue'), piece('BOTTLE_LINES', hoses, 'steel'));
    return out;
  }

  return { build({ detail = 'near' } = {}) {
    // From far away nobody sees these little things.
    const small = detail === 'far' ? ['DOOR_LOCKS', 'DOOR_HANDLES', 'DISPLAY_EDGE', 'GLOVE_LATCH', 'PAD_SEAMS', 'HANDBRAKE_BUTTON', 'BELT_RELEASE'] : [];
    return [dashboard, steering, seats, doors, console_, cabin, bottles].flatMap(build => build(detail)).filter(p => !small.includes(p.name));
  } };
}

module.exports = interior;
