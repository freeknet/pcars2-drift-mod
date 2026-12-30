// The cabin of the orange Supra: one soft black dashboard that wraps round the
// driver, blue suede seats and doors, and the bottles behind them. The donor
// turns the wheel on its own node. Everything else stays in car space, in metres.
'use strict';
const S = require('../../delorean/textures/shapes');
const { spot, place: drawn, PLAIN } = require('../../delorean/textures/sheet');
const { inside } = require('../paint');
const { TAU, Shape, range, lerp, mix, clamp, smooth, curve, circle, loft, box, tube, lathe, plate, roundRect,
  rounded, inset, turn, move, chain, mirror, sheet, part, unit, sub, add, mul, dot, cross, len, frame } = S;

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
  // A block with rounded edges. Small ones only get a chamfer round their front (w), that is all one sees of them.
  const block = (w, h, d, place, bevel = .003, steps = 1) => {
    const k = Math.min(bevel, w / 3, h / 3, d / 3); if (steps > 1 || k > .0021) return box(w, h, d, { bevel: k, steps, place });
    return plate([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], d, { bevel: k, place: p => place([p[0], p[1], p[2] - d / 2]) });
  };
  const panel = (w, h, r, depth, place, bevel = .003, corner = 3) =>
    plate(roundRect(w, h, r, corner), depth, { bevel: Math.min(depth * .6, bevel), steps: 1, place });
  const pipe = (points, radius, smoothed = false, seg = 8) => tube(smoothed ? curve(points, 4) : points, radius, { seg });
  // A frame on a surface: u runs to the left of somebody who looks at it, v up, w out of it.
  const facing = (o, out, up = [0, 1, 0]) => { const W = unit(out), U = unit(cross(up, W)); return frame(o, U, cross(W, U), W); };
  // A profile of [height, radius] spun round w of a frame.
  const spin = (profile, seg, place = p => p, options) => lathe(profile, seg, options).map(p => place([p[1], p[2], p[0]]));
  // A part of a printed picture, from [s0, t0] to [s1, t1]. s runs to the right of somebody who looks at it, so against u.
  const bit = (name, [s0, t0, s1, t1], w, h, place) => {
    const at = (s, t) => inside(true, name, lerp(s0, s1, s), lerp(t0, t1, t)), c = [[0, 0], [1, 0], [1, 1], [0, 1]];
    return new Shape().quad(...c.map(([s, t]) => [w * (.5 - s), h * (.5 - t), 0]), ...c.map(([s, t]) => at(s, t))).facing([0, 0, 1]).map(place);
  };
  const card = (name, w, h, place) => bit(name, [0, 0, 1, 1], w, h, place);
  // A button that carries its picture on top. The picture is the top itself, so nothing lies too close behind it.
  const key = (name, area, w, h, high, place, r = .0008) => {
    const ring = (k, d) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * (w / 2 - k), b * (h / 2 - k), d]);
    return { sides: loft([ring(0, -.001), ring(0, high - r), ring(r, high)], { caps: false }).map(place), top: bit(name, area, w - 2 * r, h - 2 * r, chain(move(0, 0, high), place)) };
  };
  const face = (name, r, n, place) => {
    const at = ([u, v]) => inside(true, name, .5 - u / r * .47, .5 - v / r * .47), s = new Shape(), o = circle(r, n);
    o.forEach((p, i) => { const q = o[(i + 1) % n]; s.tri([0, 0, 0], [...p, 0], [...q, 0], at([0, 0]), at(p), at(q)); });
    return s.facing([0, 0, 1]).map(place);
  };
  // A small picture laid round a rod of radius r that runs along w of the frame. long: along the rod, high: round it. It looks along v.
  const wrapped = (name, r, long, high, place, n = 4) => {
    const s = new Shape(), at = (t, z) => { const a = (t - .5) * high / r; return place([-r * Math.sin(a), r * Math.cos(a), z]); };
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; s.add(new Shape().quad(at(a, 0), at(b, 0), at(b, long), at(a, long), inside(true, name, 0, a), inside(true, name, 0, b), inside(true, name, 1, b), inside(true, name, 1, a)).facing(sub(at((a + b) / 2, 0), place([0, 0, 0])))); }
    return s;
  };
  // A round knob with ribs, so that fingers find a hold.
  const ribbed = (r, n, high, place, near, deep = .06) => near ? plate(range(n * 2, i => { const a = i * Math.PI / n, k = r * (i % 2 ? 1 : 1 - deep); return [k * Math.cos(a), k * Math.sin(a)]; }), high, { bevel: Math.min(.0012, high / 4), place }) : spin([[0, r], [high * .9, r * .98], [high, r * .9], [high, 0]], Math.max(8, n >> 1), place);
  // Sewing thread: short flat stitches a little above the surface. up gives the way out of the surface.
  function stitches(points, up, { pitch = .0105, length = .007, width = .0013, lift = .0018 } = {}) {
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

  // A plate with one opening. Outline and opening are cut by the same rays from the middle of the opening,
  // so the metal between them is a clean ring and one can look through.
  const middle = o => { let a = 0, x = 0, y = 0; o.forEach((p, i) => { const q = o[(i + 1) % o.length], k = p[0] * q[1] - q[0] * p[1]; a += k; x += (p[0] + q[0]) * k; y += (p[1] + q[1]) * k; }); return [x / a / 3, y / a / 3]; };
  const reach = (o, [cx, cy], a) => {
    const d = [Math.cos(a), Math.sin(a)]; let best = 0;
    o.forEach((p, i) => { const q = o[(i + 1) % o.length], e = [q[0] - p[0], q[1] - p[1]], k = d[0] * e[1] - d[1] * e[0]; if (Math.abs(k) < 1e-12) return; const r = [p[0] - cx, p[1] - cy], t = (r[0] * e[1] - r[1] * e[0]) / k, u = (r[0] * d[1] - r[1] * d[0]) / k; if (t > 0 && u > -1e-6 && u < 1 + 1e-6) best = Math.max(best, t); });
    return [cx + d[0] * best, cy + d[1] * best];
  };
  function holed(outer, inner, depth, place = p => p, bevel = .0007) {
    const c = middle(inner), all = [...outer, ...inner].map(p => Math.atan2(p[1] - c[1], p[0] - c[0])).sort((a, b) => a - b).filter((a, i, l) => !i || a - l[i - 1] > 1e-4);
    const O = all.map(a => reach(outer, c, a)), I = all.map(a => reach(inner, c, a)), at = (o, w) => o.map(([x, y]) => [x, y, w]);
    const rows = bevel ? [at(O, 0), at(O, depth - bevel), at(inset(O, bevel), depth), at(inset(I, -bevel), depth), at(I, depth - bevel), at(I, 0)] : [at(O, 0), at(O, depth), at(I, depth), at(I, 0)];
    return loft(rows, { wrap: true }).map(place);
  }
  // Screws. Big ones have a hexagon hole, small ones a round one, and most of them lie on a washer.
  function screws(name, detail, head = 'steel', washer = 'iron') {
    const heads = [], washers = [], sockets = [], near = detail === 'near';
    return {
      add(place, r = .0032, plain = false) {
        if (detail === 'far') return;
        const z = plain ? 0 : Math.max(.0016, r * .35); // a thinner washer would flicker on its ground
        if (!plain) washers.push(spin([[-.0008, r * 1.75], [z, r * 1.68], [z, near ? r * .8 : 0]], near ? 9 : 6, place));
        if (!near) { heads.push(spin([[z - .0003, r], [z + r * .8, r * .85], [z + r * .8, 0]], 6, place)); return; }
        if (r < .0045) { heads.push(spin([[z - .0004, r], [z + r * .75, r * .90], [z + r * .80, r * .50], [z + r * .3, 0]], 8, place)); return; }
        const ring = (k, w) => circle(k, 12).map(p => place([...p, w])), hex = (k, w) => circle(1, 12).map(([x, y], i) => place([x * k * (i % 2 ? .866 : 1), y * k * (i % 2 ? .866 : 1), w]));
        heads.push(loft([ring(r, z - .0004), ring(r * .94, z + r * .84), hex(r * .60, z + r * .92)], { caps: false }));
        sockets.push(loft([hex(r * .60, z + r * .92), hex(r * .57, z + r * .35)], { caps: [false, true] }).flip()); // seen from inside and dark, or the hexagon looks like an open ring
      },
      pieces: () => heads.length ? [piece(name + '_SCREWS', heads, head), ...washers.length ? [piece(name + '_WASHERS', washers, washer)] : [], ...sockets.length ? [piece(name + '_SOCKETS', sockets, 'dark')] : []] : []
    };
  }
  // A clip or a sleeve round a hose at p that runs along d.
  const band = (p, d, r, w = .006, seg = 9, thick = .0014) => spin([[-w / 2, r], [-w / 2, r + thick], [w / 2, r + thick], [w / 2, r]], seg, facing(p, d));
  const spring = (a, b, r, turns, wire, seg = 8) => { const F = facing(a, sub(b, a)), l = len(sub(b, a)), n = turns * seg; return tube(range(n + 1, i => { const q = i / seg * TAU; return F([r * Math.cos(q), r * Math.sin(q), l * i / n]); }), wire, { seg: 4, up: sub(b, a) }); };
  // A belt: a flat ribbon with the woven picture, with a front, a back and two edges. up is the way out of its upper side.
  function webbing(points, up, width, fine = true) {
    const way = typeof up === 'function' ? up : () => up, tile = width * 122 / 54, total = points.slice(1).reduce((l, p, i) => l + len(sub(p, points[i])), 0);
    const per = fine === true ? 4 : fine || 2, n = Math.max(1, Math.round(total / tile * per)), rows = [];
    for (let i = 0, k = 1, gone = 0; i <= n; i++) {
      const d = total * i / n; while (k < points.length - 1 && gone + len(sub(points[k], points[k - 1])) < d) gone += len(sub(points[k], points[k++ - 1]));
      const l = len(sub(points[k], points[k - 1])), p = mix(points[k - 1], points[k], clamp((d - gone) / l, 0, 1)), u = unit(way(p, k - 1)), side = mul(unit(cross(u, sub(points[k], points[k - 1]))), width / 2);
      rows.push([p, u, side]);
    }
    const s = new Shape(), at = (a, t) => inside(true, 'strap', a, t);
    rows.slice(1).forEach(([q, v, m], i) => {
      const [p, u, l] = rows[i], t = i % per / per, e = t + 1 / per, a = [sub(p, l), add(p, l), add(q, m), sub(q, m)], low = a.map((c, j) => sub(c, mul(j < 2 ? u : v, .0019))), w = [at(0, t), at(1, t), at(1, e), at(0, e)];
      s.add(new Shape().quad(...a, ...w).facing(u), new Shape().quad(...low, ...w).facing(mul(u, -1)));
      for (const [j, k, d] of [[1, 2, l], [3, 0, mul(l, -1)]]) s.add(new Shape().quad(a[j], a[k], low[k], low[j], w[j], w[k], w[k], w[j]).facing(d));
    });
    return s;
  }
  // Carpet is a small picture that repeats. The sheet holds other pictures next to it, so every triangle is cut
  // along the borders of the tiles. `to` gives the place on the cloth in metres; it also gets the middle of the triangle.
  const CLOTH = .20;
  const cut = (poly, k, v, side) => poly.flatMap((p, i) => {
    const q = poly[(i + 1) % poly.length], a = (p[k] - v) * side, b = (q[k] - v) * side, out = a >= 0 ? [p] : [];
    if (a > 0 && b < 0 || a < 0 && b > 0) out.push(mix(p, q, a / (a - b)));
    return out;
  });
  const onFloor = (p, mid) => [p[0], mid[2] < 0 ? p[2] - p[1] : p[2] + p[1]], onSide = p => [p[2], p[1] - p[0]];
  function wool(shape, to) {
    const out = new Shape();
    for (const [a, b, c] of new Shape().add(shape).t) {
      const mid = mul(add(add(a, b), c), 1 / 3);
      let list = [[a, b, c].map(p => [...p, ...to(p, mid).map(v => v / CLOTH)])];
      for (const k of [3, 4]) list = list.flatMap(poly => {
        const v = poly.map(p => p[k]), lo = Math.floor(Math.min(...v) + 1e-7), hi = Math.ceil(Math.max(...v) - 1e-7);
        return range(Math.max(1, hi - lo), i => hi - lo < 2 ? poly : cut(cut(poly, k, lo + i, 1), k, lo + i + 1, -1)).filter(p => p.length > 2);
      });
      for (const poly of list) {
        const s0 = Math.floor(Math.min(...poly.map(p => p[3])) + 1e-7), t0 = Math.floor(Math.min(...poly.map(p => p[4])) + 1e-7), uv = poly.map(p => drawn('carpet', p[3] - s0, p[4] - t0)), at = poly.map(p => p.slice(0, 3));
        for (let i = 1; i < poly.length - 1; i++) out.tri(at[0], at[i], at[i + 1], uv[0], uv[i], uv[i + 1]);
      }
    }
    return out;
  }
  // From far away the threads are too small to see, so the plain colour does the job.
  const carpet = (name, shape, detail, to, extra) => piece(name, detail === 'far' ? shape : wool(shape, to), 'carpet', extra);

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
  // Height of a skin over the place (x, z): the highest triangle there.
  const over = shape => (a, b) => {
    let best = -9; for (const [p, q, r] of shape.t) { const d = (q[0] - p[0]) * (r[2] - p[2]) - (r[0] - p[0]) * (q[2] - p[2]); if (Math.abs(d) < 1e-12) continue; const u = ((a - p[0]) * (r[2] - p[2]) - (r[0] - p[0]) * (b - p[2])) / d, v = ((q[0] - p[0]) * (b - p[2]) - (a - p[0]) * (q[2] - p[2])) / d; if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) best = Math.max(best, p[1] + u * (q[1] - p[1]) + v * (r[1] - p[1])); }
    return best;
  };

  // ---- the driver's panel: one bent surface from the door to the gear lever -----------------------------------------
  const EYE = [.30, 1.04, .13], hub = [.320, .71074, -.42361], lean = turn('x', -30), onColumn = p => add(lean(p), hub);
  const STACK = [.02, .66, -.50], stack = facing(STACK, [.532, .528, 1]);
  const at = (x, y) => p => stack(add(p, [x, y, 0])); // a place on the leaning console, measured from its middle
  // The upright part with the dials and the console that leans to the driver, with a soft corner. To the door the panel comes
  // closer: the cloth under the windscreen hangs there and would cover the fuel gauge and the left vent.
  const nearer = x => .034 * smooth(.34, .46, x) * (1 - .45 * smooth(.50, .62, x));
  const panelZ = (x, y) => {
    const a = -.640 - .268 * (y - .745) + .06 * smooth(.46, .68, x) + nearer(x), b = STACK[2] - .532 * (x - STACK[0]) - .528 * (y - STACK[1]), k = .009, m = Math.max(a, b);
    return m + k * Math.log(Math.exp((a - m) / k) + Math.exp((b - m) / k));
  };
  const onPanel = (x, y) => [x, y, panelZ(x, y)];
  const panelOut = (x, y) => unit([panelZ(x - .002, y) - panelZ(x + .002, y), panelZ(x, y - .002) - panelZ(x, y + .002), .004]);
  // Something round (radius r) mounted on the panel, turned a little to the eyes of the driver. It is moved out so far
  // that the bent panel comes through nowhere.
  const mounted = (x, y, toEye = .5, r = 0) => {
    const o = onPanel(x, y), W = unit(mix(panelOut(x, y), unit(sub(EYE, o)), toEye)); let far = 0;
    if (r) for (let i = 0; i < 4; i++) { const at = facing(add(o, mul(W, far)), W); far += Math.max(...[1, .6].flatMap(k => circle(r * k, 16)).map(([u, v]) => { const p = at([u, v, 0]), N = panelOut(p[0], p[1]); return (panelZ(p[0], p[1]) - p[2]) * N[2] / dot(N, W); })); }
    return facing(add(o, mul(W, r ? far + .002 : 0)), W);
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
  // The front of the passenger's side leans back. x and y are places in the car.
  const padFace = (x, y) => facing([x, y, -.5185 + .336 * (.72 - y)], [0, .319, .948]);

  function dashboard(detail) {
    const out = [], near = detail === 'near', far = detail === 'far', seg = pick(detail, 30, 20, 12), fix = screws('DASH', detail);
    const threads = [], grooves = [], wires = [], glassEdges = [];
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
    const nr = 2 - (far ? 1 : 0), nc = far ? 1 : 3;
    const shell = net(side, nr, nc), cover = net([...hood], nr, nc);
    // Both nets are smoothed on their own. The shared column takes the points of the longer one.
    cover[0] = shell.at(-1).slice(0, cover[0].length);
    out.push(piece('DASH_PAD', [sheet(shell, { out: [0, .7, .7] }), sheet(cover, { out: [0, 1, .3] })], VINYL, { crease: 55 }));
    // The padded roll along the hood, down the console and back to the armrest.
    const path = curve([...hoodLip.slice().reverse(), ...right.slice(1), ...rail], pick(detail, 4, 2, 1));
    out.push(piece('DASH_ROLL', tube(path, .0105, { seg: pick(detail, 8, 6, 4), up: [.25, .3, 1] }), LEATHER, { crease: 60 }));
    if (near) {
      // Two rows of thread on the roll with the seam between them, always on the side that the driver sees.
      const ahead = i => unit(sub(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)])), way = (p, i) => { const d = ahead(i), e = sub(EYE, p); return unit(sub(e, mul(d, dot(e, d)))); };
      for (const s of [-.38, .38]) threads.push(stitches(path.map((p, i) => { const w = way(p, i); return add(p, mul(unit(add(w, mul(cross(ahead(i), w), s))), .0094)); }), way));
      grooves.push(tube(path.map((p, i) => add(p, mul(way(p, i), .0099))), .0011, { seg: 3 }));
      // The seams of the passenger's side: along the front edge of the top and along the ledge over the footwell.
      for (const row of [4.75, 10.3]) {
        const j = Math.round(row * nr), line = shell.slice(0, row > 9 ? -7 : -3).map((c, i) => { const T = unit(sub(c[j + 1], c[j - 1])), A = unit(sub(shell[i + 1][j], shell[Math.max(0, i - 1)][j])), N = cross(T, A); return { p: c[j], T, N: N[1] + N[2] < 0 ? mul(N, -1) : N }; });
        for (const k of [-.0045, .0045]) threads.push(stitches(line.map(l => add(l.p, mul(l.T, k))), (p, i) => line[i].N));
        grooves.push(tube(line.map(l => l.p), .0012, { seg: 4 }));
      }
    }
    // A rubber strip at the foot of the windscreen closes the slit in front of the pad.
    const foot0 = [[0, -.678], [.10, -.675], [.20, -.667], [.30, -.654], [.40, -.635], [.50, -.612], [.55, -.598], [.60, -.582], [.665, -.562]], strip = (far ? foot0.filter((_, i) => i % 4 === 0) : foot0).map(([x, z]) => [x, .8730, z + .009]);
    out.push(piece('SCREEN_STRIP', tube([...strip.slice(1).reverse().map(mirror), ...strip], .0060, { seg: pick(detail, 8, 5, 4) }), 'rubber', { crease: 60 }));
    const blow = { frames: [], beds: [], slats: [] };
    if (!far) { // between that strip and the pad: a panel with the outlets for the air of the windscreen
      const top = [over(sheet(shell)), over(sheet(cover))], zFoot = x => along(foot0, Math.abs(x))[0] + .009, high = (x, z) => { const y = Math.max(top[0](x, z), top[1](x, z)); return y > 0 ? y : .770; }, deep = x => lerp(.032, .011, smooth(.44, .61, Math.abs(x)));
      const row = x => { const z = zFoot(x), low = [x, high(x, z + deep(x)) - lerp(.0015, .0080, smooth(.46, .60, x)), z + deep(x)], up = [x, .8690, z]; return [low, add(mix(low, up, .33), [0, .0010, .0022]), add(mix(low, up, .67), [0, .0010, .0022]), up]; };
      out.push(piece('COWL_PANEL', sheet(range(near ? 41 : 19, (i, n) => row(lerp(-.655, .655, i / (n - 1)))), { out: [0, .3, 1] }), VINYL, { crease: 60 }));
      const onCowl = (x, t) => { const r = row(x), i = Math.min(2, Math.floor(t * 3)); return mix(r[i], r[i + 1], t * 3 - i); };
      for (const x of [-.440, -.270, -.100]) {
        const n = (v => v[2] < 0 ? mul(v, -1) : v)(unit(cross(sub(onCowl(x + .004, .5), onCowl(x - .004, .5)), sub(onCowl(x, .6), onCowl(x, .4))))), U = unit(sub(onCowl(x + .06, .5), onCowl(x - .06, .5))), spot0 = frame(add(onCowl(x, .5), mul(n, .0026)), U, cross(n, U), n);
        blow.frames.push(holed(roundRect(.150, .0215, .0085, near ? 3 : 1), roundRect(.143, .0145, .0050, near ? 3 : 1), .0042, chain(move(0, 0, -.0010), spot0), near ? .0010 : 0));
        blow.beds.push(plate(roundRect(.1435, .0150, .0050, 2), .0008, { place: chain(move(0, 0, -.0012), spot0), back: false }));
        for (let i = 0; i < (near ? 15 : 7); i++) blow.slats.push(box(.0012, .0146, .0040, { place: chain(turn('y', 32), move(lerp(-.064, .064, i / (near ? 14 : 6)), 0, .0012), spot0) }));
      }
    }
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
    for (const [x, y] of [[.150, .800], [.275, .812], [.386, .812], [.500, .790], [.250, .613], [.390, .614], [.498, .620]]) fix.add(mounted(x, y, 0, .006), .0030);

    // ---- dials: a deep black tube, a printed face, a thin ring that lights it at night, a red needle and the bevelled edge of the glass ----
    const pods = [], rings = [], faces = [], backs = [], needles = [], caps = [], hubs = [], pins = [], halos = [];
    const dial = (name, place, r, angles, { white, depth = 0 } = {}) => {
      const lift = chain(move(0, 0, depth), place);
      if (white) {
        rings.push(spin(near ? [[-.0020, r * 1.12], [.0010, r * 1.15], [.0044, r * 1.15], [.0054, r * 1.12], [.0072, r * 1.10], [.0072, r * 1.05], [.0058, r * 1.03]] : [[-.0015, r * 1.13], [.004, r * 1.15], [.0065, r * 1.12], [.0068, r * 1.06], [.0058, r * 1.03]], seg, lift));
        pods.push(spin([[.0058, r * 1.031], [.0020, r * .995]], seg, lift)); // the dark wall between ring and face
      } else pods.push(spin(near ? [[-.040, r + .0122], [.0060, r + .0116], [.0128, r + .0090], [.0143, r + .0060], [.0132, r + .0040], [.0100, r + .0024], [.0018, r - .0002]] : [[-.036, r + .012], [.006, r + .0112], [.0135, r + .0072], [.0125, r + .0040], [.0018, r]], seg, lift));
      const glass = white ? [.0056, r * 1.034, r * 1.012] : [.0108, r + .0038, r + .0012];
      if (near) glassEdges.push(spin([[glass[0] - .0001, glass[1]], [glass[0] + .0008, glass[2]]], seg, lift));
      backs.push(spin([[0, r * 1.02], [0, 0]], pick(detail, 24, 16, 10), lift));
      faces.push(face(name, r * 1.01, pick(detail, 34, 20, 10), chain(move(0, 0, .002), lift)));
      if (far) return;
      halos.push(spin(near ? [[.0022, r], [.0036, r - .0002], [.0032, r - .0014]] : [[.0022, r], [.0034, r - .0012]], seg, lift));
      const w = r * .030, hand = near ? [[-w * .28, r * .85], [w * .28, r * .85], [w * .85, r * .05], [w * 1.1, -r * .12], [w * .9, -r * .27], [-w * .9, -r * .27], [-w * 1.1, -r * .12], [-w * .85, r * .05]] : [[-w * .4, r * .84], [w * .4, r * .84], [w, -r * .2], [-w, -r * .2]];
      for (const a of angles) needles.push(plate(hand, .0013, { bevel: near ? .0004 : 0, place: chain(turn('z', -a), p => [-p[0], p[1], p[2] + .0048], lift) }));
      (white ? hubs : caps).push(spin(near ? [[.0030, r * .19], [.0040, r * .165], [.0072, r * .160], [.0086, r * .115], [.0088, 0]] : [[.003, r * .17], [.0065, r * .16], [.0075, r * .12], [.0075, 0]], pick(detail, 16, 10, 6), lift));
    };
    dial('levels', mounted(.437, .734, .4, .050), .0410, [-14, -118]);
    dial('tacho', mounted(.334, .742, .4, .052), .0430, [-112]);
    dial('speed', mounted(.230, .738, .4, .052), .0430, [-122]);
    dial('volts', mounted(.520, .660, .4, .028), .0225, [-40]);
    dial('air', at(.095, .088), .0215, [18], { depth: .008 });
    // The three meters sit in moulded pods that grow out of the pad and look to the driver.
    const blends = [];
    [[-.300, 'boost', [-118]], [-.369, 'oilTemp', [78]], [-.438, 'oilPress', [70]]].forEach(([x, name, a]) => {
      const base = padFace(x, .7225), o = base([0, 0, .034]), aim = facing(o, [.36, .34, .87]);
      const foot = circle(1, pick(detail, 28, 18, 10)), row = (k, w, dx) => foot.map(([u, v]) => base([u * k - dx, v * k, w])), ring = (k, w) => foot.map(([u, v]) => aim([u * k, v * k, w]));
      blends.push(loft(near ? [row(.0455, -.002, .0095), row(.0425, .0008, .0080), row(.0385, .0035, .006), row(.0360, .0080, .0042), row(.0345, .013, .003), ring(.0322, -.010), ring(.0314, -.0030), ring(.0322, .0008)] : [row(.0445, -.002, .009), row(.0385, .003, .006), row(.0345, .012, .003), ring(.0322, -.010), ring(.0315, .002)], { caps: [false, true] }));
      dial(name, aim, .0268, a, { white: true, depth: .004 });
      if (near) for (const k of [-.0105, -.0185]) pins.push(spin([[0, .0016], [.006, .0016], [.0068, .0010], [.0068, 0]], 9, chain(move(-.0185 + (k + .0185) * .25, k + .001, .004), aim)));
    });
    // The fourth one on the windscreen pillar, with its cable down to the dash.
    const post = [.570, .861, -.519], look = facing(post, sub(EYE, post));
    dial('exhaust', look, .0285, [100], { white: true, depth: .004 });
    const socket = circle(1, pick(detail, 28, 16, 8));
    blends.push(loft([[.013, -.046, .030], [.021, -.038, .019], [.0300, -.026, .008], [.0335, -.012, 0], [.0332, .0012, 0]].map(([k, w, off]) => socket.map(([u, v]) => look([u * k + off, v * k + off * .15, w]))), { caps: [true, true] }));
    if (!far) wires.push(tube(curve([look([.004, -.026, -.020]), look([.010, -.040, -.026]), [.603, .826, -.566], [.606, .806, -.582]], near ? 4 : 2), .0028, { seg: near ? 6 : 4 }));
    out.push(piece('PILLAR_METER', blends.pop(), PLASTIC), piece('METER_PODS', blends, VINYL, { crease: 60 }));
    out.push(piece('DIAL_PODS', pods, PLASTIC), piece('DIAL_RINGS', rings, 'whiteWire'), piece('DIAL_BACKS', backs, 'white'), piece('DIAL_FACES', faces, 'paint'));
    if (!far) out.push(piece('DIAL_NEEDLES', needles, 'red', { lamp: 'glow' }), piece('DIAL_CENTRES', caps, PLASTIC), piece('METER_BUTTONS', [...hubs, ...pins], 'alloy'), piece('DIAL_HALOS', halos, 'ledCream', { lamp: 'glow' }));
    if (near) out.push(piece('DIAL_GLASS_EDGES', glassEdges, 'canGlass', { crease: 25 }));

    const bed = (w, h, r, d, place) => plate(roundRect(w, h, r, near ? 3 : 1), d, { place, back: false });
    // ---- the console, measured on the photo from the middle of the screen ----
    const vents = [...blow.frames], blades = [...blow.slats], printed = [], knobs = [], beds = [...blow.beds], metal = [];
    const button = (name, area, w, h, high, place) => { const k = key(name, area, w, h, high, place); knobs.push(k.sides); printed.push(k.top); };
    // A round vent: a deep ring, a dark well, slanted vanes behind three wide spokes, and a hub to turn it.
    const roundVent = (place, r) => {
      vents.push(spin(near ? [[-.030, r * 1.12], [.0070, r * 1.10], [.0102, r * 1.05], [.0102, r * .97], [.0068, r * .93], [.0020, r * .92]] : [[-.024, r * 1.10], [.006, r * 1.08], [.0100, r * 1.0], [.006, r * .93], [.002, r * .92]], pick(detail, 28, 20, 10), place));
      beds.push(spin([[.0022, r * .92], [.0022, 0]], pick(detail, 24, 16, 10), place));
      if (far) return;
      for (const a of [90, 210, 330]) blades.push(plate([[r * .18, -r * .085], [r * .92, -r * .12], [r * .92, r * .12], [r * .18, r * .085]], .0028, { bevel: .0008, place: chain(turn('z', a + 14), move(0, 0, .0066), place) }));
      if (near) {
        for (let i = 0; i < 18; i++) if (i % 6) blades.push(box(r * .72, .0044, .0009, { place: chain(turn('x', 48), move(r * .55, 0, .0050), turn('z', i * 20 + 104), place) }));
        blades.push(spin([[.0062, r * .56], [.0084, r * .555], [.0084, r * .515], [.0062, r * .51]], 24, place));
      }
      blades.push(spin([[.004, r * .26], [.0100, r * .25], [.0118, r * .22], [.0118, near ? r * .19 : 0]], pick(detail, 18, 10, 6), place));
      printed.push(face('turn', r * .19, near ? 16 : 8, chain(move(0, 0, .0134), place)));
      if (near) blades.push(spin([[.0100, r * .205], [.0132, r * .200]], 16, place));
    };
    roundVent(at(.028, .077), .0285);
    roundVent(mounted(.612, .712, .35, .030), .0265);
    // The climate knobs: a printed dial in a rim, a ribbed knob with a flat and a white pointer.
    const knob = (name, x, y, r) => {
      const place = at(x, y);
      printed.push(face(name, r, pick(detail, 28, 18, 8), chain(move(0, 0, .0045), place)));
      knobs.push(spin([[-.003, r * 1.08], [.0044, r * 1.06], [.0062, r * 1.02], [.0050, r * .985], [.003, r * .98]], pick(detail, 28, 18, 8), place));
      if (far) { knobs.push(spin([[.003, r * .49], [.013, r * .44], [.0155, 0]], 8, place)); return; }
      knobs.push(spin([[.0040, r * .60], [.0066, r * .58], [.0070, r * .50]], near ? 22 : 12, place), ribbed(r * .48, 16, .0125, chain(move(0, 0, .0045), place), near), block(r * .16, r * .80, .0044, chain(move(0, 0, .0182), turn('z', 62), place), .0010));
      metal.push(box(.0011, r * .30, .0008, { place: chain(move(0, r * .22, .0208), turn('z', 62), place) }));
    };
    knob('warmth', -.0205, .034, .0198);
    knob('blower', -.0415, -.0085, .0198);
    // The two rows of climate buttons: a sunken frame, a strip with the little lamps and a real key under each of them.
    for (const [name, x, y, w, edges] of [['modes', .0545, .0245, .0905, [0, .21, .50, .79, 1]], ['flaps', .0365, -.0105, .0955, [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1]]]) {
      const h = .0215, place = at(x, y);
      if (far) { beds.push(bed(w + .005, .0245, .003, .002, place)); printed.push(card(name, w, h, chain(move(0, 0, .0045), place))); continue; }
      vents.push(holed(roundRect(w + .0072, h + .0062, .0030, near ? 2 : 1), roundRect(w + .0012, h + .0006, .0008, 1), .0062, place, near ? .0009 : 0)); beds.push(bed(w + .003, h + .002, .001, .0018, place));
      printed.push(bit(name, [0, 0, 1, .25], w, h * .25, chain(move(0, h * .375, .0036), place)));
      edges.slice(1).forEach((e, i) => { const a = edges[i]; button(name, [a + .006, .265, e - .006, .985], (e - a) * w - .0012, h * .72, .0066, chain(move(w * (.5 - (a + e) / 2), -h * .13, 0), place)); });
    }
    // Cigarette lighter, the key and the small slots of the cabin sensor.
    const socketAt = (place, r) => { knobs.push(spin([[-.012, r * 1.05], [.004, r], [.005, r * .92], [.002, r * .70], [.0040, r * .62], [.0040, r * .57], [.0022, r * .56]], pick(detail, 18, 16, 8), place)); beds.push(spin([[.0022, r * .56], [.0022, 0]], pick(detail, 20, 18, 8), place)); };
    const lighter = at(.115, -.0165), lock = mounted(.178, .668, .2, .022);
    socketAt(lighter, .0195); socketAt(lock, .0215);
    if (!far) {
      knobs.push(spin([[.0022, .0098], [.0082, .0094], [.0098, .0082], [.0090, .0062], [.0086, 0]], near ? 18 : 10, lighter)); // the lighter in its socket
      metal.push(spin([[.0022, .0085], [.0052, .0082], [.0056, .0070], [.0056, 0]], near ? 16 : 10, lock));
      // The key: a blade, a drilled bow, a ring and a leather tag that hangs down.
      const flatKey = q => lock([q[2] - .0011, q[0], q[1]]);
      metal.push(plate([[-.0036, .004], [.0036, .004], [.0036, .017], [-.0036, .017]], .0022, { place: flatKey })); knobs.push(near ? holed(rounded([[-.0095, .0155, .003], [.0095, .0155, .003], [.0115, .0330, .008], [-.0115, .0330, .008]], 3), circle(.0026, 8).map(([a, b]) => [a, b + .0288]), .0042, chain(move(0, 0, -.0010), flatKey), .0008) : panel(.021, .018, .005, .0042, chain(move(0, .0245, -.0010), flatKey), .0008, 1));
      if (near) {
        metal.push(tube(circle(.0100, 16).map(([a, b]) => lock([a * .55, -.0088 + b, .0288 + a * .82])), .0007, { closed: true, seg: 4 }));
        wires.push(plate(rounded([[-.0045, .0015, .002], [.0045, .0015, .002], [.0095, -.0120, .006], [.0085, -.0420, .006], [-.0085, -.0420, .006], [-.0095, -.0120, .006]], 3), .0032, { bevel: .0009, place: chain(turn('y', 24), move(0, -.0185, .0275), lock) }));
        metal.push(spin([[.0030, .0030], [.0042, .0026], [.0042, 0]], 8, chain(move(0, -.008, 0), turn('y', 24), move(0, -.0185, .0275), lock)));
      }
      for (let i = 0; i < 3; i++) beds.push(bed(.0145, .0026, .0012, .0022, at(.137, .018 + i * .0055)));
    }
    // The screen lies deep in a frame with a thin bright edge. Under it are three blank buttons.
    const screenAt = at(.003, -.075);
    if (far) out.push(piece('DISPLAY_FRAME', panel(.164, .096, .005, .005, screenAt), 'glossBlack')); else out.push(piece('DISPLAY_FRAME', [holed(roundRect(.166, .098, .006, near ? 5 : 2), roundRect(.1520, .0840, .0030, near ? 3 : 1), .0110, screenAt, near ? .0016 : 0), panel(.156, .088, .002, .0028, screenAt, .0002, 1)], 'glossBlack'));
    out.push(piece('DISPLAY_EDGE', tube(roundRect(.1532, .0852, .0036, 3).map(([u, v]) => screenAt([u, v, .0110])), .0010, { closed: true, seg: near ? 6 : 4 }), 'polish'));
    out.push(piece('DISPLAY_GLASS', card('screen', .153, .085, chain(move(0, 0, .0062), screenAt)), 'paint'));
    if (!far) for (const u of [-.045, 0, .045]) {
      const place = at(u - .006, -.1365), w = .0355, h = .0165, ring = (k, d) => roundRect(w - 2 * k, h - 2 * k, .0025, near ? 3 : 1).map(([a, b]) => place([a, b, d]));
      beds.push(bed(.0385, .0195, .003, .0018, place));
      knobs.push(loft([ring(0, .001), ring(0, .0048), ring(.0009, .0058), ring(.0030, .0056), ring(.0050, .0048)], { caps: [false, true] }));
      if (near) metal.push(box(.0040, .0011, .0008, { place: chain(move(0, .0047, .0060), place) }));
    }
    // Under both ends of the hood sits a lens-shaped bezel: clock and hazard button on the right, warning lamps on the left.
    const pod = (x, y, tilt, w) => {
      const place = chain(turn('z', tilt), mounted(x, y, .8)), o = roundRect(w, .034, .0165, pick(detail, 6, 3, 2)), row = (k, d) => o.map(([u, v]) => place([u * (1 - k / w * 2), v * (1 - k / .017), d]));
      vents.push(loft(near ? [row(-.0045, -.018), row(-.0038, .008), row(-.0018, .0148), row(.0006, .0166), row(.0030, .0155), row(.004, .010)] : [row(-.004, -.012), row(-.003, .012), row(0, .0165), row(.003, .0155), row(.004, .010)], { caps: [true, true] }));
      return place;
    };
    const watch = pod(.080, .786, 19, .108), lamps = pod(.590, .772, -34, .108);
    printed.push(card('clock', .058, .0138, chain(move(.012, -.0035, .0125), watch)));
    if (!far) {
      button('hazard', [0, 0, 1, 1], .0180, .0132, .0070, chain(move(-.0345, -.002, .0095), watch));
      vents.push(holed(roundRect(.0225, .0175, .0030, near ? 3 : 1), roundRect(.0192, .0144, .0010, 1), .0030, chain(move(-.0345, -.002, .0095), watch), 0), holed(roundRect(.0625, .0180, .0030, near ? 3 : 1), roundRect(.0572, .0130, .0010, 1), .0042, chain(move(.012, -.0035, .0095), watch), near ? .0006 : 0));
      beds.push(bed(.060, .0050, .002, .003, chain(move(.012, .0100, .0095), watch)), bed(.074, .0050, .002, .003, chain(move(0, .0095, .0095), lamps)));
      printed.push(card('warn', .0800, .0105, chain(move(0, -.0025, .0125), lamps)));
      vents.push(holed(roundRect(.0850, .0150, .0030, near ? 3 : 1), roundRect(.0790, .0096, .0010, 1), .0044, chain(move(0, -.0025, .0095), lamps), near ? .0006 : 0));
    }
    // The left end of the panel: dimmer knob, boost timer and its small black box, both on brackets.
    const timer = mounted(.588, .659, .35, .020), relay = mounted(.580, .634, .35, .020);
    if (far) { printed.push(card('timer', .062, .0185, chain(move(0, 0, .0125), timer)), card('box', .062, .019, chain(move(0, 0, .0125), relay))); knobs.push(panel(.064, .0205, .002, .0105, timer), panel(.064, .021, .002, .0105, relay)); } else {
      for (const [name, place, h] of [['timer', timer, .0200], ['box', relay, .0205]]) {
        button(name, [0, 0, 1, 1], .0640, h, .0135, place); knobs.push(block(.0665, h + .0022, .0200, chain(move(0, 0, .0010), place), .0012));
        for (const s of [-1, 1]) { metal.push(block(.0110, .0130, .0016, chain(move(s * .0370, 0, .0030), place), .0004)); fix.add(chain(move(s * .0385, 0, .0036), place), .0024, true); }
      }
      if (near) {
        for (const a of [14, 128, 141]) metal.push(spin([[.0130, .0025], [.0152, .0024], [.0158, .0017], [.0158, 0]], 10, chain(move(.064 * (.5 - a / 150), 0, 0), timer)));
        for (const a of [66, 88, 110, 132]) { const p = chain(move(.064 * (.5 - a / 150), -.0018, .0130), relay); knobs.push(ribbed(.0036, 8, .0036, p, true, .12)); metal.push(box(.0006, .0030, .0005, { place: chain(move(0, .0016, .0040), turn('z', -24), p) })); }
      }
      for (const u of [-.012, -.004]) wires.push(tube(curve([relay([u, -.008, .004]), relay([u - .002, -.020, .010]), relay([u - .006, -.036, .004]), relay([u - .010, -.052, -.030])], near ? 4 : 2), .0016, { seg: near ? 5 : 3 }));
    }
    const dimmer = mounted(.535, .710, .3, .012);
    knobs.push(spin([[-.016, .0130], [.003, .0126], [.0050, .0112], [.0050, 0]], pick(detail, 22, 12, 8), dimmer), ribbed(.0088, 14, .0110, chain(move(0, 0, .0048), dimmer), near));
    if (near) metal.push(box(.0009, .0050, .0006, { place: chain(move(0, .0052, .0162), turn('z', 40), dimmer) }));

    // ---- the passenger side: a long smooth pad with a framed insert, two louvred vents and a rolled glove box ----
    const insertAt = (d, x = -.4015) => chain(move(0, 0, d), padFace(x, .7205));
    const seam = (points, r = .0016) => tube(points, r, { seg: near ? 5 : 3, closed: true });
    const outline = (x, w, h, r, d = .0005) => roundRect(w, h, r, near ? 6 : 2).map(([u, v]) => padFace(x, .7205)([u, v, d]));
    out.push(piece('PASSENGER_GAUGE_PANEL', panel(.262, .100, .006, .003, insertAt(0), .002, 5), VINYL));
    out.push(piece('PAD_SEAMS', [seam(outline(-.4045, .496, .117, .030)), seam(outline(-.4015, .267, .105, .008))], 'dark'));
    for (const [u, v] of [[-.122, -.041], [.122, -.041], [-.122, .041], [.122, .041]]) fix.add(chain(move(u, v, .0030), insertAt(0)), .0028);
    // A louvre: a raised frame, slats of the shape of small wings, upright vanes behind them and a tab to turn the slats.
    const louvre = (x, y, w, h, n) => {
      const place = padFace(x, y), row = (k, d) => roundRect(w - k * 2, h - k * 2, Math.max(.002, .010 - k), pick(detail, 5, 3, 1)).map(([u, v]) => place([u, v, d]));
      vents.push(loft(near ? [row(-.0045, -.002), row(-.0034, .0064), row(-.0006, .0104), row(.0022, .0101), row(.0036, .0084), row(.0042, .0022)] : [row(-.004, -.002), row(-.003, .0075), row(0, .0104), row(.003, .0090), row(.0042, .0022)], { caps: [false, false] }));
      beds.push(bed(w - .008, h - .008, .005, .0022, place));
      if (far) return;
      const wing = near ? [[-.0040, -.0004], [-.0020, -.0012], [.0020, -.0010], [.0040, 0], [.0020, .0010], [-.0020, .0012]] : [[-.0036, -.0010], [.0036, -.0010], [.0036, .0010], [-.0036, .0010]];
      for (let i = 0; i < n; i++) blades.push(loft([-1, 1].map(s => wing.map(([a, b]) => [s * (w / 2 - .0042), a, b])).map(r => r.map(chain(turn('x', 30), move(0, lerp(-h / 2 + .010, h / 2 - .010, n > 1 ? i / (n - 1) : .5), .0070), place)))));
      if (near) for (let i = 0; i < 7; i++) blades.push(box(.0011, h - .0090, .0022, { place: chain(move(lerp(-w / 2 + .010, w / 2 - .010, i / 6), 0, .0032), place) }));
      if (near && n > 2) blades.push(block(.0085, .0090, .0036, chain(move(0, 0, .0104), place), .0010));
    };
    louvre(-.2055, .7275, .070, .070, 6);
    louvre(-.590, .7110, .080, .062, 6);
    louvre(-.590, .7605, .080, .020, 2);
    if (!far) for (const [x, y] of [[-.2055, .6805], [-.590, .670]]) { // a milled wheel opens and shuts the vent
      const place = padFace(x, y);
      beds.push(bed(.030, .0075, .003, .0024, place));
      for (let i = 0; i < 7; i++) blades.push(box(.0020, .0062, .0040, { place: chain(move(-.009 + i * .0030, 0, .0032 - .0004 * Math.abs(i - 3)), place) }));
    }
    // A slot for the windscreen air and a round grille with bars on top of the pad.
    const top = facing([0, .8226, -.655], [0, 1, -.03], [0, 0, -1]);
    beds.push(bed(.50, .013, .006, .0015, chain(move(-.32, 0, 0), top)));
    if (!far) {
      vents.push(holed(roundRect(.508, .0210, .0095, near ? 4 : 2), roundRect(.498, .0120, .0050, near ? 4 : 2), .0036, chain(move(-.32, 0, 0), top), near ? .0010 : 0));
      if (near) for (let i = 0; i < 32; i++) blades.push(box(.0016, .0118, .0016, { place: chain(move(-.32 + lerp(-.240, .240, i / 31), 0, .0023), top) }));
      const round = chain(move(-.605, -.045, 0), top);
      beds.push(plate(circle(.028, 24).map(([u, v]) => [u, v * .62]), .0022, { place: round })); vents.push(tube(circle(.0295, near ? 28 : 16).map(([u, v]) => round([u, v * .62, .0015])), .0022, { closed: true, seg: 5 }));
      if (near) for (let i = -4; i <= 4; i++) { const v = i * .0036, w = .056 * Math.sqrt(Math.max(0, 1 - (v / .0177) ** 2)); if (w > .01) blades.push(box(w, .0013, .0016, { place: chain(move(0, v, .0033), round) })); }
    }
    const glove = facing([-.405, .528, -.507], [0, .05, 1]);
    const lid = range(pick(detail, 8, 5, 3), (i, n) => { const t = i / (n - 1), a = Math.PI / 2 * t; return [.022 * Math.sin(a), .020 * (1 - Math.cos(a))]; });
    out.push(piece('GLOVE_BOX', loft(lid.map(([d, k]) => roundRect(.455 - 2 * k, .122 - 2 * k, .026, near ? 7 : 3).map(([u, v]) => glove([u, v + .004 * (d / .022), d])))), VINYL, { crease: 60 }));
    grooves.push(seam(roundRect(.4605, .1275, .0285, near ? 6 : 2).map(([u, v]) => glove([u, v, .0012])), .0018));
    // The latch: a sunken cup, a flap to pull and a lock with its slot.
    const latch = chain(move(.045, .020, .0215), glove);
    if (far) out.push(piece('GLOVE_LATCH', panel(.072, .021, .006, .004, latch), 'glossBlack')); else {
      out.push(piece('GLOVE_LATCH', [holed(roundRect(.080, .030, .0085, near ? 5 : 2), roundRect(.0685, .0190, .0055, near ? 5 : 2), .0055, latch, near ? .0012 : 0), panel(.0530, .0165, .0040, .0050, chain(turn('x', -7), move(-.0060, .0008, .0008), latch), .0014)], 'glossBlack'));
      beds.push(bed(.0700, .0205, .0050, .0020, latch)); metal.push(spin([[.0010, .0062], [.0050, .0060], [.0058, .0050], [.0058, 0]], near ? 14 : 8, chain(move(.0265, 0, 0), latch)));
      if (near) beds.push(box(.0012, .0065, .0008, { place: chain(move(.0265, 0, .0061), latch) }));
    }

    // ---- steering column: a moulded shroud in two halves, two stalks with their rings and signs ----
    const ringOf = (w, h, d, dy, r) => roundRect(w, h, r, near ? 7 : 2).map(([u, v]) => onColumn([u, v + dy, d]));
    out.push(piece('STEERING_COLUMN', loft(near ? [ringOf(.084, .066, -.0935, -.002, .028), ringOf(.096, .077, -.0945, -.0025, .031), ringOf(.112, .092, -.099, -.004, .034), ringOf(.129, .104, -.110, -.0075, .036), ringOf(.140, .112, -.125, -.010, .036), ringOf(.150, .122, -.175, -.014, .036), ringOf(.150, .122, -.240, -.010, .036)] : [ringOf(.090, .072, -.094, -.002, .030), ringOf(.112, .092, -.098, -.004, .034), ringOf(.140, .112, -.125, -.010, .036), ringOf(.150, .122, -.175, -.014, .036), ringOf(.150, .122, -.240, -.010, .036)]), PLASTIC, { crease: 50 }));
    if (!far) {
      const stalks = [], marks = [], boots = [];
      for (const s of [-1, 1]) {
        grooves.push(tube([[.0425, -.0935], [.0560, -.099], [.0700, -.125], [.0750, -.175], [.0750, -.240]].map(([u, d]) => onColumn([s * (u + .0002), -.012, d])), .0012, { seg: 4 })); // where the two halves meet
        fix.add(facing(onColumn([s * .040, -.0672, -.150]), lean([0, -1, .10]), [0, 0, 1]), .0034);
        const a = onColumn([s * .056, .026, -.140]), b = onColumn([s * .150, .062, -.092]), d = unit(sub(b, a)), l = len(sub(b, a)), n = pick(detail, 16, 8, 6), W = unit(sub(sub(EYE, a), mul(d, dot(sub(EYE, a), d))));
        const stick = frame(a, cross(W, d), W, d); // v looks to the driver
        stalks.push(spin([[0, .0075], [l * .42, .0065], [l * .44, .0105], [l * .60, .0110], [l * .605, .0095], [l * .625, .0095], [l * .63, .0112], [l * .93, .0118], [l * .98, .0100], [l, .0070], [l, 0]], n, stick));
        boots.push(spin(near ? [[.004, .0150], [.007, .0148], [.0085, .0120], [.0110, .0132], [.0130, .0105], [.0155, .0114], [.0175, .0080]] : [[.004, .0150], [.0175, .0080]], n, stick));
        if (near) {
          marks.push(...[.52, .70].map(k => spin([[l * k, .0110], [l * k, .0127], [l * (k + .010), .0127], [l * (k + .010), .0110]], n, stick)));
          stalks.push(...range(14, i => box(.0016, .0014, l * .12, { place: chain(move(0, .0118, l * .905), turn('z', i * 360 / 14), stick) })));
          printed.push(wrapped(s > 0 ? 'lights' : 'wipers', .0130, .0300, .0092, chain(p => s > 0 ? [-p[0], p[1], .0300 - p[2]] : p, move(0, 0, l * .73), stick)));
        }
      }
      out.push(piece('COLUMN_STALKS', stalks, 'glossBlack'), piece('STALK_BOOTS', boots, 'rubber', { crease: 30 }));
      if (near) out.push(piece('STALK_MARKS', marks, 'number'));
    }
    out.push(piece('AIR_VENTS', vents, PLASTIC, { crease: 50 }), piece('SWITCH_BEDS', beds, 'dark'), piece('HEATER_DIALS', knobs, PLASTIC), piece('DASH_PRINT', printed, 'paint'));
    if (!far) out.push(piece('VENT_SLATS', blades, 'vent'), piece('DASH_WIRES', wires, LEATHER, { crease: 60 }), piece('PANEL_METAL', metal, 'alloy'));
    out.push(piece('DASH_GROOVES', grooves, 'dark'));
    if (near) out.push(piece('DASH_THREAD', threads, 'leather'));
    return [...out, ...fix.pieces()];
  }

  function steering(detail) {
    // The steering node is in wheel space. Its donor matrix supplies the tilt.
    const near = detail === 'near', n = pick(detail, 84, 32, 16), radius = .166, extra = { slot: 'STEERINGWHEEL' };
    const bend = (a, b) => Math.exp(-((((a - b + 3 * Math.PI) % TAU - Math.PI) / .30) ** 2));
    const thick = a => .0134 + .0022 * (bend(a, .72) + bend(a, Math.PI - .72)); // fatter where the thumbs lie
    const onRim = (a, r = radius) => [r * Math.cos(a), r * Math.sin(a), 0];
    const rim = tube(range(n, i => onRim(i * TAU / n)), t => thick(t * (n - 1) / n * TAU), { seg: pick(detail, 14, 8, 4), closed: true, up: [0, 0, 1], flat: [1.12, 1] });
    // The metal plate: three arms that run into the middle in wide curves.
    const half = [[.119, -.021], [.088, -.0235], [.056, -.035], [.034, -.060], [.0255, -.088], [.0235, -.119]];
    const top = [[-.119, .017], [-.092, .030], [-.056, .046], [0, .054], [.056, .046], [.092, .030], [.119, .017]];
    const step = pick(detail, 5, 2, 1), lower = curve(half, step), outline = [...lower.map(([x, y]) => [-x, y]), ...lower.slice().reverse(), ...curve(top, step).reverse()];
    const spokes = plate(outline.filter((p, i) => { const q = outline[(i + 1) % outline.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6; }), .005, { bevel: near ? .0013 : 0, steps: near ? 2 : 1, place: move(0, 0, -.013) });
    // Leather sleeves close the gap between the arms and the rim.
    const sleeve = (a, w) => {
      const rows = [[.112, w, .0052], [.118, w * 1.02, .0082], [.134, w * 1.08, .0098], [.150, w * 1.45, .0112], [.166, w * 2.0, .0098]];
      return loft((near ? curve(rows, 3) : rows).map(([r, b, d]) => range(pick(detail, 16, 10, 6), (i, m) => { const q = i * TAU / m; return turn('z', a)([r, b * Math.sin(q), -.0095 * smooth(.168, .125, r) + d * Math.cos(q)]); })));
    };
    const arms = [[0, .0205], [180, .0205], [270, .0255]], sleeves = arms.map(([a, w]) => sleeve(a, w));
    const ringed = (profile, n = 44) => spin(profile, pick(detail, Math.round(n * .75), 24, 12));
    // The adapter behind the wheel is covered with a ribbed rubber sleeve: a row of rounded folds.
    const folds = pick(detail, 7, 4, 1), fold = near ? [[0, .0462], [.18, .0474], [.42, .0478], [.62, .0470], [.80, .0436], [.92, .0434]] : [[0, .047], [.55, .0475], [.8, .0435]];
    const out = [piece('WHEEL_RIM', rim, LEATHER, extra), piece('WHEEL_SPOKES', spokes, 'cage', extra),
      piece('WHEEL_HUB', ringed(near ? [[-.021, .052], [-.0138, .052], [-.013, .0512], [-.013, .0366], [-.0045, .0362], [-.0010, .0352], [.0012, .0332], [.0016, .0312], [.0008, .0290], [-.003, .0278]] : [[-.021, .052], [-.013, .052], [-.013, .036], [-.004, .0355], [.001, .034], [.001, .0285], [-.003, .0270]]), 'glossBlack', extra),
      piece('HORN_BUTTON', ringed([[-.004, .0272], [.0008, .0268], [.0024, .0254], [.0036, .022], [.0046, .016], [.0051, .009], [.0053, 0]]), 'glossBlack', extra),
      piece('WHEEL_SLEEVES', sleeves, PLASTIC, { ...extra, crease: 60 }),
      piece('HUB_BOSS', ringed([[-.090, .044], ...range(folds, (i, m) => { const w = lerp(-.088, -.026, i / m), d = .062 / m; return fold.map(([t, r]) => [w + d * t, r]); }).flat(), [-.021, .046]], 20), 'rubber', { ...extra, crease: 55 })];
    if (detail === 'far') return out;
    // Six cap screws hold the plate on the adapter. Two flat rivets sit at the end of every arm.
    const fix = screws('HUB', detail, 'chrome', 'steel'), held = add => fix.pieces().forEach(p => { p.slot = 'STEERINGWHEEL'; add.push(p); });
    for (let i = 0; i < 6; i++) { const a = (i + .5) * TAU / 6; fix.add(move(.0444 * Math.sin(a), .0444 * Math.cos(a), -.0080), .0047); } // on the face of the plate, which is 5 mm thick
    held(out);
    out.push(piece('WHEEL_RIVETS', arms.flatMap(([a, w]) => [-1, 1].map(s => spin([[-.0004, .0030], [.0007, .0027], [.0012, .0014], [.0012, 0]], near ? 10 : 6, chain(move(.1070, s * w * .60, -.0080), turn('z', a))))), 'steel', extra));
    out.push(piece('HORN_RING', ringed([[.0004, .0288], [.0014, .0284], [.0016, .0276], [.0004, .0270]]), 'alloy', extra));
    out.push(piece('HORN_SIGN', [plate([[.0085, -.0118], [.0015, -.0098], [.0015, -.0066], [.0085, -.0046]], .0012, { place: move(0, 0, .0061) }),
      plate([[.0015, -.0078], [-.0085, -.0078], [-.0085, -.0116], [-.0065, -.0116], [-.0065, -.0098], [.0015, -.0098]], .0012, { place: move(0, 0, .0061) })], 'number', extra));
    // Seams: thin rings where two pieces of leather meet, and the thread on the inside of the rim.
    const seams = [];
    for (const a of [.36, 1.08, Math.PI - 1.08, Math.PI - .36, -.42, Math.PI + .42]) {
      const c = onRim(a), r = thick(a) + .0004, U = unit(c), m = near ? 18 : 8;
      seams.push(tube(range(m, i => { const q = i * TAU / m; return add(c, [U[0] * r * 1.12 * Math.cos(q), U[1] * r * 1.12 * Math.cos(q), r * Math.sin(q)]); }), .0011, { closed: true, seg: near ? 4 : 3 }));
    }
    if (near) {
      // Crossed thread over the seam of the rim, on the side that looks to the driver.
      const thread = new Shape(), away = a => [0, Math.PI, 1.5 * Math.PI].every(b => bend(a, b) < .34), inner = (a, w, h = .0012) => { const r = thick(a); return add(onRim(a, radius - r * 1.12 * Math.sqrt(1 - w * w) - h), [0, 0, w * (r + h * .5)]); }, m = 150;
      for (let i = 0; i < m; i++) { const a = i * TAU / m; if (away(a)) for (const k of [-1, 1]) thread.add(new Shape().quad(inner(a - k * .012, .30), inner(a - k * .0065, .30), inner(a + k * .012, .66), inner(a + k * .0065, .66)).facing([-Math.cos(a), -Math.sin(a), .8])); }
      out.push(piece('RIM_THREAD', thread, 'leather', extra));
      for (const [from, to] of [[.38, Math.PI - .38], [Math.PI + .40, 1.5 * Math.PI - .40], [1.5 * Math.PI + .40, TAU - .40]]) seams.push(tube(range(26, i => inner(lerp(from, to, i / 25), .48, .0001)), .0008, { seg: 4 }));
      // Each sleeve is sewn on its back and has a double line of thread where it meets the arm.
      const line = arms.flatMap(([a, w]) => [.1155, .1200].map(r => stitches(range(9, i => turn('z', a)([r, lerp(-w * .86, w * .86, i / 8), 0])).map((p, i) => { const q = Math.asin(lerp(-.86, .86, i / 8)); return add(p, [0, 0, -.0095 * smooth(.168, .125, r) + (r < .118 ? .0068 : .0084) * Math.cos(q)]); }), [0, 0, 1], { pitch: .0062, length: .0042, width: .0009, lift: .0012 })));
      out.push(piece('SLEEVE_THREAD', line, 'leather', extra));
    }
    out.push(piece('RIM_SEAMS', seams, 'dark', extra));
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
  const stationZ = (rows, z) => { const i = rows.findIndex((r, q) => q > rows.length / 3 && r[1] >= z); return i - 1 + (z - rows[i - 1][1]) / (rows[i][1] - rows[i - 1][1]); };
  const SIT = .36, both = shapes => [-SIT, SIT].flatMap(x => [].concat(shapes).map(s => s.map(move(x, 0, 0))));
  const HARNESS = [.560, .700]; // y and z of the bar behind the seats that holds the shoulder belts

  function seats(detail) {
    const near = detail === 'near', far = detail === 'far', out = [], steps = pick(detail, 4, 2, 1), HOLE = [.24, .64], LOW = 6; // the holes lie between stations 6 and 7 of the back
    const blue = pick(detail, [0, .24, .44, .64, .84, 1], [0, .24, .64, 1], [0, 1]), black = pick(detail, [.10, .28, .50, .70, .88, 1], [.18, .42, .72, 1], [.5, 1]);
    const sideBy = (dark, light) => { const c = [...dark.map(q => [1, q]).reverse(), ...light.slice(1).map(g => [0, g]).reverse()]; return [...c.map(k => [-1, ...k]), [1, 0, 0], ...c.slice().reverse().map(k => [1, ...k])]; };
    const back = curve(BACK, steps), base = curve(BASE, steps), all = sideBy(black, blue), few = near ? sideBy([.24, .60, 1], [0, .24, .44, .64, 1]) : all;
    const y6 = BACK[LOW][0], y7 = BACK[LOW + 1][0];
    const xOf = ([side, dark, k], r) => side * (dark ? lerp(r[3], r[2], k) : r[3] * k);
    // The blue middle is quilted: two lines of thread, a soft roll, two lines and so on. The lines are arcs, and the rows of the skin
    // follow them. A row: its place (y of the back, z of the cushion, or a plain station) and how full the roll is there.
    const rollsOf = (lines, pitch) => lines.flatMap((v, i) => [[v, 0], [v + .009, 0], [v + .0150, .62], [v + .026, .95], [v + pitch - .017, .95], [v + pitch - .006, .62]]);
    const BACK_LINES = [.42, .49, .56, .63, .70], BASE_LINES = [-.06, .02, .10, .18];
    const archBack = y => .025 * smooth(.34, .42, y) * smooth(.80, .71, y), archBase = z => .016 * smooth(-.10, -.06, z) * smooth(.255, .20, z);
    const backRows = near ? [[.330, 0], [.350, 0], [.372, .4], [.395, .8], [.411, .5], ...rollsOf(BACK_LINES, .070).slice(0, -2), [.752, .7], [.775, .35], [.810, 0], [y6, 0], [y6 + .028, 0], [y7 - .028, 0], [y7, 0], [.965, 0], [1.0, 0], [1.04, 0], [1.075, 0], [1.098, 0], [1.113, 0], [1.1205, 0], [1.123, 0]] : back.map(r => [r[0], 0]);
    const baseRows = near ? [...range(13, i => [i, 0, true]), [-.090, .6], [-.070, .5], ...rollsOf(BASE_LINES, .080).slice(0, -2), [.250, .4], [.262, 0]] : base.map((_, i) => [i, 0, true]);
    const backAt = ([y], u) => stationAt(back, Math.min(1.123, y + archBack(y) * (1 - u * u))), baseAt = ([v, , plain], u) => plain ? v : stationZ(base, Math.min(.262, v + archBase(v) * (1 - u * u)));
    const front = (rows, list, station, cols) => list.map(row => cols.map(c => { const u = c[1] ? 1 : c[2], s = station(row, u), r = seatRow(rows, s).r; return onSeat(rows, s, xOf(c, r), c[1] ? 0 : row[1] * .0058 * (1 - u ** 8)); }));
    const rear = (rows, list, station, cols) => list.map(row => { const s = station(row, 1), { r, n } = seatRow(rows, s); return cols.map(c => { const x = xOf(c, r) / r[2]; return add([x * r[2] * .985, r[0], r[1]], mul(n, -r[5] * (.30 + .70 * Math.sqrt(1 - x * x * .98)))); }); });
    const skin = (rows, list, station, holes) => {
      const F = front(rows, list, station, all), B = rear(rows, list, station, all), suede = new Shape(), cover = new Shape(), hull = new Shape(), m = all.length, quad = (...p) => new Shape().quad(...p);
      const cell = (l, cols, i, j) => { if (!holes || far || l[i][0] < y6 - 1e-6 || l[i + 1][0] > y7 + 1e-6) return false; const a = cols[j], b = cols[j + 1]; return !a[1] && !b[1] && a[0] * b[0] > 0 && Math.min(a[2], b[2]) >= HOLE[0] - .01 && Math.max(a[2], b[2]) <= HOLE[1] + .01; };
      const open = (i, j) => i >= 0 && i < list.length - 1 && cell(list, all, i, j);
      for (let i = 0; i < list.length - 1; i++) {
        const { n } = seatRow(rows, station(list[i], 1));
        for (let j = 0; j < m - 1; j++) {
          const f = [F[i][j], F[i][j + 1], F[i + 1][j + 1], F[i + 1][j]], b = [B[i][j], B[i][j + 1], B[i + 1][j + 1], B[i + 1][j]];
          if (!open(i, j)) { (all[j][1] && all[j][2] > 0 || all[j + 1][1] && all[j + 1][2] > 0 ? cover : suede).add(quad(...f).facing(n)); continue; }
          const mid = mul(f.reduce(add), .25); // the four walls of a hole
          for (const [k, l, di, dj] of [[0, 1, -1, 0], [1, 2, 0, 1], [2, 3, 1, 0], [3, 0, 0, -1]]) if (!open(i + di, j + dj)) cover.add(quad(f[k], f[l], b[l], b[k]).facing(sub(mid, mul(add(f[k], f[l]), .5))));
        }
        // Nobody sees the cushion from below, so it has no underside.
        for (const [j, s] of [[0, -1], [m - 1, 1]]) cover.add(quad(F[i][j], F[i + 1][j], B[i + 1][j], B[i][j]).facing([s, 0, 0]));
      }
      for (const [i, d] of [[0, [0, -1, 0]], [list.length - 1, [0, 1, 0]]]) cover.add(loft([F[i], B[i]], { closed: false }).facing(d));
      if (holes) { // the hard shell behind is one smooth sheet, so it needs fewer rows
        const l = near ? [.330, .395, .48, .56, .64, .72, .79, y6, y6 + .028, y7 - .028, y7, 1.0, 1.06, 1.098, 1.118, 1.123].map(y => [y, 0]) : list, H = rear(rows, l, station, few);
        for (let i = 0; i < l.length - 1; i++) for (let j = 0; j < few.length - 1; j++) if (!cell(l, few, i, j)) hull.add(quad(H[i][j], H[i][j + 1], H[i + 1][j + 1], H[i + 1][j]).facing([0, 0, 1]));
      }
      return { suede, cover, hull, F, B };
    };
    const rest = skin(back, backRows, backAt, true), pad = skin(base, baseRows, baseAt, false);
    out.push(piece('BUCKET_SEATS', both([rest.cover, pad.cover]), 'cloth', { crease: 62 }), piece('SEAT_INSERTS', both([rest.suede, pad.suede]), SUEDE, { crease: 62 }), piece('SEAT_SHELLS', both(rest.hull), 'shell', { crease: 62 }));
    out.push(piece('SEAT_BASE', both(box(.27, .10, .31, { place: move(0, .236, .070) })), 'dark'));
    if (far) return out;
    const rails = [], frames = [], belts = [], hard = [], pads = [], prints = [], thread = [], red = [], piping = [], ribs = [], brackets = [], grips = [], fix = screws('SEAT', detail);
    // A welt covers the seam between blue and black, a thicker one the edge between cover and shell.
    const edgeOf = (F, j, k = 0) => F.map(r => mix(r[j], r[j + Math.sign(all.length / 2 - j)], k));
    const jl = black.length, jr = all.length - 1 - black.length;
    for (const [P, from, to] of [[rest, near ? 3 : 1, near ? -4 : -3], [pad, near ? 2 : 1, near ? -2 : -1]]) for (const j of [jl - 1, jr + 1]) piping.push(tube(edgeOf(P.F, j + (j < jr ? 1 : -1)).slice(from, to).filter((_, i, l) => i % 2 === 0 || i === l.length - 1), pick(detail, .0026, .0028), { seg: near ? 4 : 3 }));
    const rimPath = [...rest.F.map((r, i) => mix(r[0], rest.B[i][0], .55)), ...rest.F.map((r, i) => mix(r.at(-1), rest.B[i].at(-1), .55)).reverse()].filter((p, i, l) => near ? i % 3 === 0 || i > l.length / 2 - 6 && i < l.length / 2 + 6 : i % 2 === 0);
    piping.push(tube(rimPath, .0052, { seg: near ? 5 : 4 }));
    // The shell is stiffened by two pressed ribs and held by two screws on each side.
    for (const s of [-1, 1]) {
      const rib = range(near ? 9 : 5, (i, n) => { const y = lerp(.44, .80, i / (n - 1)), { r, n: N } = seatRow(back, stationAt(back, y)); return add([s * .085, r[0], r[1]], mul(N, -r[5] * (.30 + .70 * Math.sqrt(1 - (.085 / r[2]) ** 2)) + .004)); });
      ribs.push(tube(rib, t => .0135 * Math.min(1, Math.sin(Math.PI * clamp(t, .02, .98)) * 2.4), { seg: 6 }));
      for (const y of [.40, .355]) { const { r, n: N } = seatRow(back, stationAt(back, y)); fix.add(facing(add([s * .130, r[0], r[1]], mul(N, -r[5] * (.30 + .70 * Math.sqrt(1 - (.130 / r[2]) ** 2)))), mul(N, -1)), .0048); }
    }

    // ---- what the seat stands on: rails on the floor, sliders, side brackets with openings, a bar to move it ----
    const bracket = rounded([[-.155, 0, .006], [.165, 0, .006], [.158, .098, .02], [.060, .076, .03], [-.060, .076, .03], [-.140, .098, .02]], 2), stand = s => frame([s * .152 - .0020, .196, .065], [0, 0, 1], [0, 1, 0], [1, 0, 0]);
    for (const s of [-1, 1]) {
      rails.push(block(.034, .012, .43, move(s * .150, .170, .06), .002)); hard.push(block(.026, .018, .40, move(s * .150, .1850, .065), .003));
      brackets.push(near ? holed(bracket, circle(1, 10).map(([x, y]) => [x * .046, y * .022 + .040]), .0045, stand(s), 0) : plate(bracket, .0045, { place: stand(s) }), block(.036, .0040, .300, move(s * .160, .1960, .065), .001));
      for (const z of [-.130, .250]) { rails.push(block(.046, .010, .034, move(s * .150, .1665, z), .002)); for (const u of [-.017, .017]) fix.add(facing([s * .150 + u, .1712, z], [0, 1, 0], [0, 0, -1]), .0042); }
      for (const z of [-.075, .205]) fix.add(facing([s * .1545, .283, z], [s, 0, 0]), .0044);
    }
    rails.push(tube(rounded([[-.140, -.105, 0], [-.140, -.180, .022], [.140, -.180, .022], [.140, -.105, 0]], near ? 4 : 2).map(([x, z]) => [x, .196 + .10 * Math.max(0, -.105 - z), z]), .0058, { seg: near ? 8 : 5 }));
    grips.push(tube([[-.055, .2035, -.180], [.055, .2035, -.180]], near ? .0092 : .0090, { seg: near ? 10 : 6 }));

    // ---- the four slots of the shoulder belts, the belts and their hardware ----
    const S6 = LOW * steps, S7 = (LOW + 1) * steps, lying = (rows, k, x, lift = 0, up = [0, 1, 0]) => facing(onSeat(rows, k, x, lift), outOfSeat(rows, k, x), up);
    const xb = y => lerp(.036, .066, smooth(.42, .86, y));
    for (const s of [-1, 1]) {
      const corner = (k, h) => { const r = back[k]; return [s * r[3] * h, r[0], .013]; };
      const ring = rounded([corner(S6, HOLE[0]), corner(S6, HOLE[1]), corner(S7, HOLE[1]), corner(S7, HOLE[0])], near ? 3 : 2);
      const path = d => ring.map(([x, y]) => onSeat(back, clamp(stationAt(back, y), 0, back.length - 1.001), x, d));
      frames.push(tube(path(.001), .0062, { closed: true, seg: near ? 6 : 5, up: [0, .23, -1], flat: [1.1, .85] }));
      // A shoulder belt comes from the bar behind the seats, through the hole, over the back to the lock on the cushion.
      const r = back[S6], H = [s * .070, y6 + .031, r[1] + .066], dir = unit(sub([s * .070, ...HARNESS], H)), N = [0, -dir[2], dir[1]].map(v => -v), C = [s * .070, ...HARNESS], Rb = .0240;
      const around = range(near ? 11 : 5, (i, n) => { const a = Math.PI * i / (n - 1); return add(C, add(mul(N, Rb * Math.cos(a)), mul(dir, Rb * Math.sin(a)))); }), high = add(H, mul(N, .0010)), tail = mix(H, C, .60);
      belts.push(webbing([high, around[0]], N, .046, near), webbing(around, p => sub(p, C), .046, near ? 11 : 7), webbing([around.at(-1), add(mix(H, C, .90), mul(N, -.0232)), add(mix(H, C, .78), mul(N, -.0165)), add(tail, mul(N, -.0050)), add(mix(H, C, .50), mul(N, -.0060)), add(mix(H, C, .44), mul(N, -.0110))], mul(N, -1), .046, near));
      const slide0 = facing(add(tail, mul(N, .0034)), N, dir); hard.push(...[-.013, 0, .013].map(v => block(.058, .0046, .0042, chain(move(0, v, 0), slide0), .0010)), ...[-1, 1].map(k => block(.0050, .0320, .0042, chain(move(k * .0275, 0, 0), slide0), .0010)));
      const lift = near ? .0095 : .0060, low = [.80, .74, .68, .62, .56, .50, .45].map(y => onSeat(back, stationAt(back, y), s * xb(y), lift));
      const run = curve([H, [s * .070, y6 + .034, r[1] + .030], [s * .069, y6 + .020, r[1] - .014], ...low, [s * .031, .404, .226], [s * .025, .3725, .190], [s * .020, .3640, .160]], near ? 3 : 2);
      belts.push(webbing(run, p => p[1] > y6 + .028 ? [0, 1, -.1] : p[1] > .42 ? [0, .25, -1] : [0, .80, -.60], .046, near));
      // The lap belt comes out of the gap between back and cushion.
      const lap = curve([[s * .150, .3480, .292], [s * .142, .3640, .262], [s * .122, .3690, .224], [s * .098, .3665, .182], [s * .070, .3640, .155], [s * .034, .3640, .147]], near ? 3 : 2);
      belts.push(webbing(lap, p => [s * .10, .92, -.30], .046, near));
      // The adjuster of the shoulder belt: a frame, a bar with a grip and the loose end of the belt that hangs out of it.
      const kA = stationAt(back, .585), sit = lying(back, kA, s * xb(.585), lift + .0016);
      if (near) hard.push(holed(roundRect(.062, .040, .006, 3), roundRect(.049, .011, .003, 2).map(([a, b]) => [a, b + .008]), .0034, sit, .0009), tube([[-.0245, .006, .0052], [.0245, .006, .0052]].map(sit), .0032, { seg: 8 }), block(.050, .0100, .0052, chain(turn('x', 16), move(0, -.0110, .0046), sit), .0014));
      else hard.push(panel(.062, .040, .006, .0044, sit, .0010, 1), block(.052, .009, .005, chain(move(0, -.006, .005), sit), .001));
      const loose = [.575, .545, .515, .490].map((y, i) => onSeat(back, stationAt(back, y), s * (xb(y) + .003 * i), lift + .0046 + .0034 * i));
      belts.push(webbing(near ? curve(loose, 2) : loose, [0, .28, -1], .044, near)); hard.push(block(.048, .0110, .0044, facing(loose[3], [0, .28, -1]), .0010));
      // The pad with the printed name: a thick cushion with a rounded edge.
      const rowsOf = range(near ? 10 : 4, (i, n) => { const y = lerp(.655, .800, i / (n - 1)), k = stationAt(back, y); return { p: onSeat(back, k, s * xb(y), lift + .0075), n: seatRow(back, k).n }; }), m = rowsOf.length - 1, across = (q, w, h) => add(add(q.p, [w, 0, 0]), mul(q.n, h));
      pads.push(loft(rowsOf.map((q, i) => { const e = near && (i === 0 || i === m) ? .0012 : 0; return (near ? [[-.0290, -.0004 - e], [-.0315, -.0010 - e], [-.0328, -.0034], [-.0322, -.0060], [.0322, -.0060], [.0328, -.0034], [.0315, -.0010 - e], [.0290, -.0004 - e]] : [[-.030, 0], [-.0325, -.006], [.0325, -.006], [.030, 0]]).map(([w, h]) => across(q, w, h)); }), { caps: [true, true] }));
      const print = new Shape(); rowsOf.slice(1).forEach((q, i) => { const o = rowsOf[i], t = [i, i + 1].map(k => k / m), w = [[t[0], 0], [t[0], 1], [t[1], 1], [t[1], 0]].map(([a, b]) => inside(true, 'pad', 1 - a, 1 - b)); print.add(new Shape().quad(across(o, -.030, .0014), across(o, .030, .0014), across(q, .030, .0014), across(q, -.030, .0014), ...w).facing([0, .2, -1])); });
      prints.push(print);
      if (near) { // white thread beside the blue middle and along the crown of the bolsters
        const line = (rows, a, b, x, n = 60) => { const pts = range(n, i => { const k = lerp(a, b, i / (n - 1)); return [k, s * x(seatRow(rows, k).r)]; }); return stitches(pts.map(([k, w]) => onSeat(rows, k, w)), (p, i) => outOfSeat(rows, pts[i][0], pts[i][1]), { pitch: .0140, length: .0092 }); };
        const at = y => stationAt(back, y);
        thread.push(line(back, at(.36), at(1.09), r => lerp(r[3], r[2], .17)), line(back, at(.36), at(1.0), r => lerp(r[3], r[2], .66)), line(back, at(.36), at(.93), r => lerp(r[3], r[2], .74)));
        thread.push(line(base, 9, base.length - 5, r => lerp(r[3], r[2], .17), 40), line(base, 13, base.length - 5, r => lerp(r[3], r[2], .66), 40), line(base, 13, base.length - 5, r => lerp(r[3], r[2], .74), 40));
        // The bolsters are made of three pieces: short seams run across them.
        const seamAcross = (rows, k) => { const pts = range(9, i => s * lerp(seatRow(rows, k).r[3] * 1.04, seatRow(rows, k).r[2] * .985, i / 8)); piping.push(tube(pts.map(w => onSeat(rows, k, w, .0002)), .0011, { seg: 3 })); };
        for (const y of [.475, .690, .885]) seamAcross(back, at(y)); seamAcross(base, stationZ(base, -.020));
      }
    }
    if (near) for (const [rows, list, station, arch] of [[back, BACK_LINES, backAt, archBack], [base, BASE_LINES, baseAt, archBase]]) for (const v of list) for (const twin of [0, .009]) {
      const pts = range(22, i => { const u = lerp(-.96, .96, i / 21), k = station([v + twin], u); return [k, u * seatRow(rows, k).r[3]]; });
      thread.push(stitches(pts.map(([a, x]) => onSeat(rows, a, x)), (p, i) => outOfSeat(rows, pts[i][0], pts[i][1]), { pitch: .0140, length: .0092, lift: .0016 }));
    }
    // The lock on the cushion: a round case with the tongues of the belts in it, a red cross to turn, and the fifth belt
    // that goes down through a slot in the cushion.
    const lock = facing([0, .3610, .146], [0, .97, -.24], [0, 0, 1]);
    hard.push(spin(near ? [[-.0070, .0305], [.0050, .0312], [.0085, .0300], [.0104, .0268], [.0108, .0230], [.0092, .0215], [.0092, 0]] : [[-.007, .031], [.004, .031], [.009, .027], [.009, 0]], near ? 24 : 14, lock));
    red.push(spin([[.0088, .0190], [.0126, .0184], [.0136, .0160], [.0136, 0]], near ? 20 : 10, lock)); for (const a of near ? [20, 110] : [20]) red.push(block(.0340, .0072, .0052, chain(turn('z', a), move(0, 0, .0152), lock), .0014));
    for (const [a, w] of [[90, .046], [-90, .046], [28, .040], [-28, .040], [180, .040]]) { const o = rounded([[-.010, .024, .002], [.010, .024, .002], [.0115, .0375, .004], [w / 2 + .002, .0425, .004], [w / 2 + .002, .0585, .003], [-w / 2 - .002, .0585, .003], [-w / 2 - .002, .0425, .004], [-.0115, .0375, .004]], 1), where = chain(turn('z', a), move(0, 0, .0028), lock); hard.push(near ? holed(o, roundRect(w - .004, .0066, .0020, 1).map(([x, y]) => [x, y + .0505]), .0028, where, 0) : plate(o, .0030, { place: where })); }
    const kc = stationZ(base, .010), slot = lying(base, kc, 0, .0010, [0, 0, 1]);
    frames.push(near ? holed(roundRect(.072, .030, .0100, 3), roundRect(.054, .0135, .0050, 2), .0056, chain(move(0, 0, .0008), slot), .0016) : panel(.072, .030, .010, .0050, slot, .001, 1)); grips.push(plate(roundRect(.056, .0150, .0050, 2), .0016, { place: slot, back: false }));
    belts.push(webbing(near ? curve([lock([0, -.050, .0030]), [0, .3585, .078], [0, .3590, .040], [0, .3600, .018], [0, .3540, .0075]], 2) : [lock([0, -.050, .0010]), [0, .3600, .040], [0, .3540, .0075]], [0, 1, -.1], .040, near));
    out.push(piece('SEAT_RAILS', both(rails), 'iron'), piece('SEAT_BRACKETS', both(brackets), 'lead'), piece('SEAT_GRIPS', both(grips), 'rubber'), piece('SEAT_RIBS', both(ribs), 'shell', { crease: 60 }), piece('SEAT_PIPING', both(piping), LEATHER, { crease: 60 }),
      piece('HARNESS_SLOTS', both(frames), 'alu', { crease: 60 }), piece('SHOULDER_HARNESSES', both(belts), 'paint', { crease: 60 }), piece('BELT_BUCKLES', both(hard), 'alu'), piece('BELT_RELEASE', both(red), 'red'),
      piece('BELT_PADS', both(pads), 'cloth', { crease: 60 }), piece('BELT_PRINTS', both(prints), 'paint', { crease: 60 }));
    if (near) out.push(piece('SEAT_SEAMS', both(thread), THREAD));
    const held = fix.pieces(); // the screws of one seat, set twice
    return [...out, ...held.map(p => twice(p))];
  }
  // A finished piece for the middle of the car, set at both seats.
  const twice = p => { const n = p.positions.length / 3, shift = x => p.positions.map((v, i) => i % 3 ? v : v + x); return { ...p, positions: [...shift(-SIT), ...shift(SIT)], normals: [...p.normals, ...p.normals], uvs: [...p.uvs, ...p.uvs], indices: [...p.indices, ...p.indices.map(i => i + n)] }; };

  // ---- doors: a leather top, a suede middle with armrest and speaker, a plain lower part with a pocket ----------------
  const DOOR = [[.16, .684], [.25, .675], [.40, .676], [.50, .681], [.60, .685], [.69, .688], [.74, .6865], [.780, .690], [.815, .6895], [.842, .693], [.858, .7015], [.868, .712], [.875, .722]];
  const doorX = (z, y) => along(DOOR, y)[0] - .020 * smooth(-.35, -.69, z) - .020 * smooth(.35, .71, z) * smooth(.87, .80, y);
  // The upper edge of a door rises to the rear. So the soft top grows with it, right up to the seal of the window.
  const belt = z => along([[-.69, .820], [-.60, .852], [-.5, .871], [-.4, .877], [-.2, .884], [0, .894], [.2, .901], [.4, .908], [.71, .915]], z)[0];
  const cardPoint = (z, y) => [doorX(z, y), y > .78 ? .78 + (y - .78) * (belt(z) - .78) / .095 : y, z];
  const INLAY = [[-.56, .425, .757], [-.40, .405, .742], [-.124, .388, .712], [.10, .385, .672], [.25, .390, .628], [.34, .405, .586], [.39, .430, .548], [.413, .456, .518], [.42, .486, .488]];
  function doors(detail) {
    const near = detail === 'near', far = detail === 'far', out = [], round = [], hard = [], dark = [], metal = [], red = [], prints = [], leather = [], rubber = [], seams = [], fix = screws('DOOR', detail);
    const ys = near ? [...DOOR.slice(0, 6).map(p => p[0]), ...curve(DOOR.slice(6), 2).map(p => p[0])] : far ? [.16, .69, .815, .858, .875] : DOOR.map(p => p[0]);
    const card3 = sheet(ys.map(y => range(pick(detail, 19, 11, 5), (i, n) => { const z = lerp(-.69, .62, i / (n - 1)); return cardPoint(z, y); })), { out: [-1, .3, 0] });
    out.push(piece('DOOR_CARDS', paired(card3), LEATHER, { crease: 60 }));
    // The suede lies on the card like a flat cushion. Its front edge gives way to the speaker panel.
    const nose = [[0, -.515], [.25, -.500], [.55, -.470], [.80, -.500], [1, -.545]], suede = (s, t, lift = 1) => {
      const z = lerp(along(nose, t)[0], .42, 1 - (1 - s) ** 1.35), [a, b] = along(INLAY, z), y = lerp(a, b, t), e = Math.min(t * (b - a), (1 - t) * (b - a), (1 - s) * .5, s * .5 + .012);
      return [doorX(z, y) - (.0022 + lift * .0065 * Math.min(1, Math.max(0, e) / .022) ** .5), y, z];
    };
    const tight = n => range(n, i => { const q = i / (n - 1); return q - Math.sin(q * TAU) / TAU * .75; }), nt = pick(detail, 13, 7, 3), ns = pick(detail, 27, 14, 7);
    out.push(piece('DOOR_INLAYS', paired(sheet(tight(nt).map(t => tight(ns).map(s => suede(s, t))), { out: [-1, 0, 0] })), SUEDE, { crease: 70 }));
    if (!far) { // a black welt runs round the suede, a rubber lip closes the slit at the window
      const rim = [...tight(ns).map(s => suede(s, 1, 0)), ...tight(nt).reverse().slice(1).map(t => suede(1, t, 0)), ...tight(ns).reverse().slice(1).map(s => suede(s, 0, 0)), ...tight(nt).slice(1, -1).map(t => suede(0, t, 0))].filter((p, i, l) => len(sub(p, l[(i + 1) % l.length])) > .009);
      leather.push(tube(rim.map(p => add(p, [-.0006, 0, 0])), .0024, { closed: true, seg: near ? 4 : 3, up: [1, 0, 0] }));
      rubber.push(tube(range(near ? 16 : 9, (i, n) => { const z = lerp(-.655, .62, i / (n - 1)); return add(cardPoint(z, .875), [-.0010, .0035, 0]); }), 1, { section: near ? [[-.0070, -.0030], [.0060, -.0030], [.0060, .0025], [0, .0056], [-.0060, .0030]] : [[-.0070, -.0030], [.0060, -.0030], [0, .0056]], up: [0, 1, 0] }));
    }
    if (near) {
      const line = range(70, i => { const z = lerp(-.53, .418, i / 69), y = along(INLAY, z)[1] + .008; return [doorX(z, y), y, z]; });
      for (const y of [.7665, .7755]) { const crown = range(60, i => { const z = lerp(-.60, .60, i / 59); return [doorX(z, y), y, z]; }); seams.push(stitches(crown, [-1, .1, 0])); }
      dark.push(tube(range(24, i => { const z = lerp(-.66, .60, i / 23); return [doorX(z, .771) - .0002, .771, z]; }), .0011, { seg: 4 }));
      out.push(piece('DOOR_THREAD', paired([stitches(line, [-1, 0, 0])]), SUEDE));
    }
    // The armrest grows out of the suede. Its top is a black leather pad, its front carries the handle.
    const ledge = [[.376, .004, .444, .470], [.358, .036, .420, .490], [.310, .058, .409, .499], [.150, .064, .402, .500], [-.050, .064, .402, .500], [-.140, .063, .402, .504],
      [-.195, .061, .402, .522], [-.310, .060, .404, .528], [-.352, .044, .412, .524], [-.385, .006, .432, .510]];
    const shelf = (near ? curve(ledge, 2) : ledge).map(([z, p, a, b]) => {
      const x = doorX(z, .45);
      return [[-.012, a], [p * .62, a], [p * .84, a + .0025], [p * .96, a + .010], [p, a + .024], [p, b - .022], [p * .97, b - .0125], [p * .88, b - .005], [p * .66, b], [-.012, b + .002]].map(([d, y]) => [x - d, y, z]);
    });
    out.push(piece('DOOR_ARMRESTS', paired(loft(shelf)), SUEDE, { crease: 62 }));
    const cushion = [[.352, .010, 0], [.335, .026, .008], [.27, .034, .014], [.05, .035, .015], [-.08, .035, .018], [-.125, .032, .030], [-.150, .024, .034], [-.166, .010, .022]];
    const padRow = ([z, h, up], n) => { const x = doorX(z, .45) - .032; return range(n, i => { const a = i * TAU / n; return [x - h * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** .7, .494 + Math.max(0, up) * (.5 + .5 * Math.sin(a)) + .004 * Math.sin(a), z]; }); };
    out.push(piece('ARMREST_PADS', paired(loft((near ? curve(cushion, 3) : cushion).map(r => padRow(r, pick(detail, 12, 10, 6))))), LEATHER, { crease: 70 }));
    if (near) for (const q of [2, 4]) { const l = curve(cushion, 6).slice(8, -9).map(r => padRow(r, 12)); seams.push(stitches(l.map(r => r[q]), (p, i) => sub(l[i][q], mix(l[i][0], l[i][6], .5)))); }
    const pull = facing([doorX(-.254, .465) - .0625, .465, -.254], [-1, 0, 0]), well = (k, d) => roundRect(.124 - 2 * k, .062 - 2 * k, .020 - k, pick(detail, 5, 3, 1)).map(([u, v]) => pull([u, v, d]));
    round.push(loft(near ? [well(-.0035, -.004), well(-.0028, .0030), well(-.0012, .0052), well(.0010, .0058), well(.0030, .0050), well(.0046, .0032), well(.0052, .0016)] : [well(-.003, -.004), well(-.002, .003), well(0, .005), well(.003, .0045), well(.005, .0018)], { caps: [true, true] }));
    if (far) hard.push(panel(.068, .019, .007, .0065, chain(move(.010, -.002, .0022), pull))); else {
      // The lever: hinged at its front end, with a hollow behind it for the fingers. The small red slide locks the door.
      const lever = chain(move(.010, -.002, 0), pull); dark.push(plate(roundRect(.080, .034, .010, near ? 5 : 2), .0032, { place: chain(move(.008, -.002, 0), pull), back: false }));
      hard.push(loft([[-.036, .0085, .0040, .0040], [-.030, .0100, .0042, .0075], [-.010, .0098, .0050, .0100], [.014, .0092, .0060, .0112], [.030, .0082, .0070, .0108], [.036, .0050, .0076, .0096]].map(([u, h, lo, hi]) => [[-h, lo], [h, lo], [h, hi - .0012], [h * .8, hi], [-h * .8, hi], [-h, hi - .0012]].map(([v, w]) => lever([-u, v, w])))));
      metal.push(spin([[.0020, .0042], [.0072, .0040], [.0080, .0030], [.0080, 0]], near ? 12 : 7, chain(move(.0400, 0, 0), lever)));
      dark.push(panel(.0135, .0260, .0030, .0026, chain(move(-.0435, .001, 0), pull), .0003, 1)); fix.add(chain(move(-.0435, -.0195, .0010), pull), .0022, true);
    }
    red.push(near ? loft([[-.0080, .0062], [-.0066, .0078], [-.0014, .0070], [0, .0058], [.0014, .0070], [.0066, .0078], [.0080, .0062]].flatMap(([v, w], i, l) => [[...[[-.006, .0014], [.006, .0014], [.006, w], [-.006, w]].map(([u, d]) => chain(move(-.0435, .001, .0012), pull)([u, v, d]))]])) : panel(.012, .016, .003, .005, chain(move(-.0435, .001, .0022), pull)));
    // Window switches on a sloping panel in front of the armrest.
    const keys = facing([doorX(-.420, .54) - .028, .540, -.424], [-.66, .72, .20], [0, .1, -1]);
    round.push(plate(roundRect(.076, .146, .014, near ? 6 : 2), .034, { bevel: .0035, steps: near ? 3 : 2, place: chain(move(0, 0, -.034), keys) }));
    // On the right door the picture must not be a mirror image, so it is turned round before the door is.
    const turned = [keys, chain(p => [-p[0], p[1], p[2]], keys, mirror)], switches = [];
    if (!far) {
      for (const v of [.030, -.012]) for (const [u, s0, s1] of [[.0155, .06, .46], [-.0155, .54, .94]]) turned.forEach((place, k) => {
        const b = key('windows', [s0, .06, s1, .94], .0265, .0290, .0052, chain(turn('x', -5), move(k ? -u : u, v, .0004), place), .0014); switches.push(b.sides); prints.push(b.top);
      });
      dark.push(...[.030, -.012].map(v => near ? holed(roundRect(.0640, .0350, .0040, 3), roundRect(.0600, .0310, .0020, 2), .0014, chain(move(0, v, .0001), keys), 0) : panel(.0640, .0350, .004, .0014, chain(move(0, v, 0), keys), .0003, 1)));
      // Only the driver has the knob for the mirrors.
      const tilt = chain(move(0, -.0515, 0), keys); switches.push(spin([[-.001, .0140], [.0022, .0136], [.0034, .0122], [.0020, .0108]], near ? 22 : 12, tilt), spin([[.0006, .0100], [.0066, .0092], [.0074, .0084]], near ? 20 : 10, tilt)); prints.push(face('tilt', .0086, near ? 20 : 10, chain(move(0, 0, .0074), tilt)));
      fix.add(chain(move(0, .0615, 0), keys), .0026, true);
    }
    // The pocket for maps low on the door: a leather front with a sewn upper edge that stands off the card.
    const deepest = z => .024 * smooth(-.505, -.40, z) * smooth(.325, .22, z), rows = pick(detail, 6, 4, 2), zs = range(pick(detail, 17, 9, 4), (i, n) => lerp(-.505, .325, i / (n - 1)));
    const topY = z => .345 - .020 * smooth(-.35, .20, z), pocket = (z, t) => { const y = lerp(.200, topY(z), t); return [doorX(z, y) - .0018 - deepest(z) * Math.sin(Math.PI / 2 * t) ** 1.2, y, z]; };
    out.push(piece('DOOR_POCKETS', paired(sheet(range(rows, j => zs.map(z => pocket(z, j / (rows - 1)))), { out: [-1, 0, 0] })), VINYL, { crease: 70 }));
    if (!far) {
      leather.push(tube(zs.map(z => pocket(z, 1)), .0042, { seg: near ? 6 : 4, up: [0, 1, 0] }));
      dark.push(sheet([zs.map(z => add(pocket(z, 1), [.0010, -.002, 0])), zs.map(z => [doorX(z, .30) - .0020, topY(z) - .045, z])], { out: [1, .3, 0] }), sheet([zs.map(z => [doorX(z, topY(z)) - .0018, topY(z) + .010, z]), zs.map(z => [doorX(z, .30) - .0022, topY(z) - .045, z])], { out: [-1, 0, 0] }));
      if (near) for (const t of [.86, .93]) seams.push(stitches(range(50, i => pocket(lerp(-.47, .29, i / 49), t)), [-1, 0, 0], { lift: .0022 }));
    }
    out.push(piece('DOOR_HANDLES', paired(hard), 'steel', { crease: 45 }), piece('DOOR_LOCKS', paired(red), 'red'), piece('HANDLE_RECESS', paired(round), PLASTIC, { crease: 55 }));
    if (far) return out;
    if (near) { // a folded road map in the driver's pocket. It ends above the foot, where the pocket gets too narrow for it.
      const sheets = [0, 1, 2].map(i => block(.0013, .112, .098, chain(turn('x', 5 - i * 2), move(doorX(-.10, .31) - .0060 - i * .0032, .322 - i * .004, -.110 - i * .003)), .0004));
      out.push(piece('POCKET_MAP', sheets, 'ivory'));
    }
    out.push(piece('WINDOW_SWITCHES', prints, 'paint'), piece('SWITCH_KEYS', [...switches.slice(0, 8), ...switches.slice(8)], PLASTIC));
    // The speaker: a ring with three screws, a wire mesh, and behind it the cone with its rubber edge.
    const cone = facing([doorX(-.296, .620) - .0112, .620, -.296], [-1, .02, 0]), seg = pick(detail, 32, 20, 10), ring = [], mesh = [];
    ring.push(spin(near ? [[-.0045, .0890], [.0020, .0886], [.0062, .0872], [.0080, .0846], [.0084, .0790], [.0078, .0740], [.0060, .0712], [.0008, .0706]] : [[-.004, .0885], [.0050, .088], [.0080, .085], [.0082, .074], [.0060, .0710], [.0010, .0705]], seg, cone));
    mesh.push(spin([[.0010, .0708], [.0010, .0650]], seg, cone)); rubber.push(spin(near ? [[.0010, .0660], [.0026, .0640], [.0034, .0610], [.0026, .0580], [.0010, .0560]] : [[.0010, .0660], [.0032, .0610], [.0010, .0560]], seg, cone));
    mesh.push(spin([[.0010, .0562], [-.0002, .0400], [-.0006, .0240]], seg, cone)); hard.length = 0; hard.push(spin([[-.0006, .0245], [.0012, .0220], [.0026, .0140], [.0030, 0]], near ? 20 : 10, cone));
    const bars = near ? 15 : 9, wire = [];
    for (let i = 0; i < bars; i++) { const u = lerp(-.066, .066, i / (bars - 1)), h = 2 * Math.sqrt(.0708 ** 2 - u * u); wire.push(box(near ? .0014 : .0022, h, .0010, { place: chain(move(u, 0, .0058), cone) }), box(h, near ? .0014 : .0022, .0010, { place: chain(move(0, u, .0066), cone) })); }
    for (const a of [30, 150, 270]) fix.add(chain(move(0, .0815, .0080), turn('z', a), cone), .0032, true);
    // A small one for the high notes in the corner under the mirror.
    const high = facing(add(cardPoint(-.585, .808), [-.0010, 0, 0]), [-1, .10, .20]);
    ring.push(spin([[-.006, .0265], [.0040, .0258], [.0068, .0238], [.0062, .0205], [.0014, .0198]], near ? 26 : 12, high)); hard.push(spin([[.0022, .0125], [.0044, .0100], [.0054, .0050], [.0056, 0]], near ? 18 : 8, high)); mesh.push(spin([[.0024, .0200], [.0022, .0120]], near ? 22 : 10, high));
    if (near) for (let i = -3; i <= 3; i++) wire.push(box(.0012, 2 * Math.sqrt(.0202 ** 2 - (i * .0055) ** 2), .0010, { place: chain(move(i * .0055, 0, .0060), high) }));
    out.push(piece('SPEAKER_BEZELS', paired(ring), 'glossBlack', { crease: 50 }), piece('DOOR_SPEAKERS', paired(mesh), 'dark', { crease: 60 }), piece('SPEAKER_CONES', paired(hard), 'lead', { crease: 60 }), piece('SPEAKER_MESH', paired(wire), 'vent'));
    // The knob of the lock at the window, and the red lamp that warns others when the door is open.
    const pin = facing(add(cardPoint(.515, .868), [-.0010, .001, 0]), [-.18, 1, 0], [0, 0, 1]);
    round.length = 0; round.push(spin([[-.002, .0068], [.0024, .0064], [.0034, .0040]], near ? 12 : 8, pin), spin([[.002, .0036], [.018, .0040], [.0215, .0034], [.0225, 0]], near ? 10 : 7, pin));
    const lamp = facing([doorX(.470, .285) - .0016, .285, .470], [-1, 0, 0]); round.push(near ? holed(roundRect(.082, .030, .0060, 4), roundRect(.072, .0205, .0030, 2), .0052, lamp, .0012) : panel(.082, .030, .006, .0018, lamp, .001, 1));
    red.length = 0; red.push(panel(.0725, .0210, .003, .0038, lamp, .0008, 2)); if (near) for (let i = -3; i <= 3; i++) red.push(box(.0024, .0180, .0010, { place: chain(move(i * .0096, 0, .0042), lamp) }));
    out.push(piece('DOOR_PINS', paired(round), PLASTIC), piece('DOOR_LAMPS', paired(red), 'rimRed'));
    // Caps over the bolts of the armrest and the clips of the card.
    for (const [z, y] of [[-.625, .300], [-.625, .520], [.565, .300], [.565, .700]]) fix.add(facing([doorX(z, y) - .0004, y, z], [-1, 0, 0]), .0052);
    out.push(piece('DOOR_WELTS', paired(leather), LEATHER, { crease: 60 }), piece('DOOR_RUBBER', paired(rubber), 'rubber', { crease: 60 }), piece('DOOR_HOLLOWS', paired(dark), 'dark'), piece('DOOR_METAL', paired(metal), 'alu'));
    if (seams.length) out.push(piece('DOOR_SEAMS', paired(seams), 'leather'));
    return [...out, ...fix.pieces().map(p => mirrored(p))];
  }
  // A finished piece of the left side together with its mirror image.
  const mirrored = p => { const n = p.positions.length / 3, flip = a => a.map((v, i) => i % 3 ? v : -v), back = []; for (let i = 0; i < p.indices.length; i += 3) back.push(p.indices[i] + n, p.indices[i + 2] + n, p.indices[i + 1] + n); return { ...p, positions: [...p.positions, ...flip(p.positions)], normals: [...p.normals, ...flip(p.normals)], uvs: [...p.uvs, ...p.uvs], indices: [...p.indices, ...back] }; };

  // ---- the long console between the seats ----------------------------------------------------------------------------
  function console_(detail) {
    const near = detail === 'near', far = detail === 'far', out = [], hard = [], dark = [], metal = [], red = [], prints = [], thread = [], fix = screws('CONSOLE', detail);
    const zs = [-.52, -.46, -.40, -.36, -.33, -.30, -.26, -.22, -.16, -.10, -.04, .02, .090], up = z => [0, 1, z < -.12 ? .145 : .115], onTop = (x, z, lift = 0) => facing([x, consoleY(z) + .0015 + lift, z], up(z), [0, 0, -1]);
    out.push(piece('CENTRE_STACK', sheet(zs.map(z => { const y = consoleY(z); return [[.1355, y - .050], [.1350, y - .024], [.1338, y - .012], [.1300, y - .005], [.1255, y - .0015], [.118, y], [.04, y + .0015], [-.05, y + .0015], [-.119, y]].map(([x, h]) => [x, h, z]); }), { out: [0, 1, 0] }), PLASTIC, { crease: 60 }));
    const wall = (x, z0, z1, a, b, d) => sheet(range(far ? 4 : 9, (i, n) => lerp(z0, z1, i / (n - 1))).map(z => [[x, a(z), z], [x + d, b, z]]), { out: [Math.sign(x), 0, 0] });
    const lowTop = z => consoleY(z) - .050, seamY = .385;
    out.push(piece('TRANSMISSION_TUNNEL', [wall(.1355, -.52, .47, z => lowTop(z) + .002, seamY, .001), sheet([-.362, -.322, -.26, -.18, -.10, 0, .08, .47].map(z => [z < -.35 ? -.1205 : -.1235, z]).map(([x, z]) => [[x, consoleY(z) + .002, z], [x - .001, seamY, z]]), { out: [-1, 0, 0] })], PLASTIC));
    // The carpet begins under the plastic, so there is no slit between the two.
    const skirt = (a, b) => sheet([-.72, -.30, .15, .60].map(z => [[a, seamY + .004, z], [b, seamY - .003, z], [b + Math.sign(b) * .010, .16, z]]), { out: [Math.sign(b), .3, 0] });
    out.push(carpet('TUNNEL_CARPET', [skirt(.1338, .1388), skirt(-.1236, -.1305),
      wall(.1385, -.72, -.45, z => .56 - Math.max(0, z + .50) * 1.7, seamY, 0), wall(-.1240, -.72, -.350, () => .43, seamY, 0)], detail, onSide));
    if (!far) for (const z of [-.44, -.10, .20, .42]) { fix.add(facing([.1362, .400, z], [1, 0, 0]), .0040); if (z > -.2) fix.add(facing([-.1246, .400, z], [-1, 0, 0]), .0040); }

    // ---- the switches of the bottles: a plate with two guarded levers, a push button and a lamp ----
    if (!far) {
      const plateAt = onTop(-.006, -.372), covers = [];
      metal.push(near ? plate(roundRect(.118, .050, .006, 4), .0026, { bevel: .0007, place: plateAt }) : panel(.118, .050, .006, .0026, plateAt, .0007, 2)); prints.push(card('arming', .0980, .0145, chain(move(0, -.0155, .0044), plateAt)));
      for (const u of [-1, 1]) for (const v of [-1, 1]) fix.add(chain(move(u * .0535, v * .0195, .0026), plateAt), .0024, true);
      const lever = (u, tip) => { const p = chain(move(u, .0060, .0026), plateAt); metal.push(spin([[0, .0062], [.0026, .0062]], 6, p), spin([[.0026, .0048], [.0062, .0046], [.0070, .0034]], near ? 12 : 7, p), spin([[.0050, .0019], [.0190, .0026], [.0215, .0024], [.0225, 0]], near ? 10 : 6, chain(turn('x', tip), p))); };
      lever(.0352, 16); lever(-.0352, -16);
      // The red cover over the first lever stands open, the second one is shut away from the hand by two cheeks.
      const cover = chain(move(.0352, .0125, .0040), plateAt), cheek = [[-.0125, 0], [.0080, 0], [.0080, .0060], [.0010, .0150], [-.0060, .0160], [-.0125, .0070]];
      covers.push(block(.0190, .0030, .0270, chain(move(0, .0050, .0130), turn('x', -12), cover), .0010)); for (const s of [-1, 1]) covers.push(plate(rounded([[0, 0, 0], [.0140, .0010, .003], [.0100, .0230, .004], [0, .0260, 0]], near ? 3 : 1), .0014, { place: q => chain(turn('x', -12), cover)([s * .0088 + q[2] - .0007, .0050 - q[0], q[1]]) }));
      for (const s of [-1, 1]) covers.push(plate(rounded(cheek.map(p => [...p, .002]), near ? 2 : 1), .0016, { place: q => chain(move(-.0352, .0060, .0026), plateAt)([s * .0098 + q[2] - .0008, q[0], q[1]]) }));
      const push = chain(move(0, .0060, .0026), plateAt); hard.push(spin([[-.0003, .0105], [.0040, .0100], [.0058, .0088], [.0040, .0074]], near ? 20 : 10, push)); red.push(spin([[.0020, .0072], [.0072, .0070], [.0082, .0058], [.0084, 0]], near ? 18 : 10, push));
      out.push(piece('SWITCH_GUARDS', covers, 'vermilion'));
    }

    // ---- shift boot in its raised oval, the short lever and its round knob ----
    const zg = -.222, gate = facing([0, consoleY(zg) + .001, zg], [0, 1, .145], [0, 0, -1]), corner = pick(detail, 8, 4, 2);
    const oval = (a, b, w, dv = 0) => roundRect(2 * a, 2 * b, a * .96, corner).map(([u, v]) => gate([u, v + dv, w]));
    // The collar rises slowly from the plate and drops steeply inside.
    out.push(piece('SHIFT_GATE', loft(near ? [oval(.078, .102, -.0015), oval(.0745, .0985, .0012), oval(.070, .094, .0032), oval(.0655, .0890, .0068), oval(.0615, .0845, .0100), oval(.0590, .0818, .0116), oval(.0570, .0796, .0118), oval(.0552, .0778, .0110), oval(.0545, .077, .0098), oval(.0525, .0746, .0005)] : [oval(.078, .102, -.0015), oval(.070, .094, .0030), oval(.0615, .0845, .0100), oval(.0575, .080, .0118), oval(.0545, .077, .0106), oval(.0520, .074, .0005)], { caps: [false, false] }), PLASTIC, { crease: 65 }));
    if (!far) metal.push(tube(roundRect(.1095, .1545, .0525, near ? 9 : 4).map(([u, v]) => gate([u, v, .0116])), .0011, { closed: true, seg: near ? 5 : 3 })); // a thin bright ring holds the leather
    if (!far) for (const [u, v] of [[-.0615, -.0800], [.0615, -.0800], [-.0615, .0800], [.0615, .0800]]) fix.add(chain(move(u, v, .0040), gate), .0030);
    const lever = [0, .020, .044], folds = pick(detail, 54, 24, 10), rise = pick(detail, 13, 6, 3);
    const bootAt = (i, q, more = 0) => { // soft leather: five or six folds that hang from the collar and die out at the frame and at the top
      const t = i / rise, w = lerp(.0045, lever[2], t ** 1.25), a = lerp(.0515, .0125, t ** .60), b = lerp(.0735, .0125, t ** .60), v0 = lever[1] * t, slack = Math.sin(Math.PI * t ** .8);
      const k = 1 + (.15 * Math.abs(Math.sin(q * 2.5 + .7 + t)) - .07 + .06 * Math.sin(q * 7 + 2 + 3 * t)) * slack + more / b; return gate([a * k * Math.cos(q), v0 + b * k * Math.sin(q), w + .0036 * slack * (1 + Math.sin(q * 5 + 1.4)) + (near ? .0022 * slack * Math.sin(t * 17 + q * 2) : 0)]);
    };
    out.push(piece('SHIFT_BOOT', loft(range(rise + 1, i => range(folds, j => bootAt(i, j * TAU / folds))), { caps: [false, true] }), VINYL, { crease: 70 }));
    if (near) for (const q of [1.57, 3.86, 5.56]) { const l = range(rise, i => bootAt(i, q, .0002)), mid = gate([0, .010, .012]); dark.push(tube(l, .0008, { seg: 3 })); for (const k of [-.075, .075]) { const e = range(rise - 1, i => bootAt(i, q + k * (1 + i * .10))); thread.push(stitches(e, p => sub(p, mid), { pitch: .0065, length: .0042, width: .0009, lift: .0012 })); } }
    const seat = facing(gate(lever), [0, 1, .20], [0, 0, -1]), ball = (h) => [h, Math.sqrt(Math.max(0, .0240 ** 2 - (h - .0300) ** 2))], seg = pick(detail, 32, 18, 8);
    const from = (a, b, n) => range(n + 1, i => ball(lerp(a, b, i / n))), raised = (h, by) => ball(h).map((v, i) => i ? v + by : v);
    out.push(piece('GEAR_KNOB', [spin([[.0100, .0118], ...from(.0115, .0330, pick(detail, 8, 4, 2))], seg, seat), spin(from(.0440, .0505, pick(detail, 3, 2, 1)), seg, seat)], 'glossBlack', { crease: 50 }),
      piece('GEAR_CAP', [spin(near ? [[-.0085, .0150], [-.0060, .0154], [-.0010, .0150], [.0010, .0138], [.0040, .0134], [.0086, .0128], [.0100, .0118]] : [[-.008, .0145], [.004, .0135], [.0100, .0118]], seg, seat), spin(near ? [raised(.0326, .0001), raised(.0332, .0009), raised(.0370, .0011), raised(.0378, .0004), raised(.0386, .0004), raised(.0394, .0011), raised(.0434, .0009), raised(.0442, .0001)] : [raised(.0330, .0006), raised(.0380, .0008), raised(.0440, .0006)], seg, seat)], 'chrome', { crease: 50 }),
      piece('GEAR_STEM', spin([[.0505, ball(.0505)[1]], [.0522, .0100], [.0532, .0086], [.0540, .0060], [.0540, 0]], seg, seat), 'glossBlack'));
    if (!far) out.push(piece('GEAR_PRINT', face('gears', .0098, near ? 24 : 10, chain(move(0, 0, .0561), seat)), 'paint'));
    if (near) { dark.push(tube(circle(.0128, 18).map(([a, b]) => gate([a, b + lever[1] * .97, lever[2] - .0010])), .0016, { closed: true, seg: 5 })); fix.add(chain(move(0, .0140, .0010), turn('x', 0), facing(seat([0, -.0140, .0045]), sub(seat([0, -1, 0]), seat([0, 0, 0])))), .0016, true); } // the strap round the boot and the small screw of the knob

    // ---- the handbrake lies along the driver's edge: bare lever behind, wrapped grip in front, button at the end ----
    const heel = [.099, .488, -.004], tip = [.099, .535, -.306], d = unit(sub(tip, heel)), l = len(sub(tip, heel)), brake = facing(heel, d), n = pick(detail, 22, 10, 6);
    out.push(piece('HANDBRAKE', spin(near ? [[l * .385, .0098], [l * .392, .0118], [l * .405, .0132], [l * .43, .0139], [l * .52, .0141], [l * .60, .0144], [l * .70, .0151], [l * .80, .0152], [l * .88, .0146], [l * .945, .0142], [l * .972, .0128], [l * .985, .0105], [l * .99, .0075]] : [[l * .385, .0098], [l * .40, .0128], [l * .43, .0138], [l * .60, .0143], [l * .80, .0150], [l * .95, .0140], [l * .985, .0105], [l * .99, .0075]], n, brake), LEATHER, { crease: 50 }));
    metal.push(spin([[l * (far ? 0 : .26), .0095], [l * .40, .0098]], n, brake));
    out.push(piece('HANDBRAKE_BUTTON', spin([[l * .985, .0062], [l * 1.03, .0062], [l * 1.04, .0048], [l * 1.042, 0]], near ? 16 : 8, brake), 'glossBlack'));
    // At its heel a rubber gaiter closes the slot in the console.
    const slope = z => { const y = consoleY(z); return y - .002; };
    hard.push(loft([[.050, .010, .002], [.040, .017, .020], [.005, .0185, .032], [-.045, .0165, .026], [-.085, .0125, .010], [-.100, .009, .001]].map(([z, w, h]) => [[-w, 0], [-w, h * .7], [-w * .84, h * .90], [-w * .6, h], [w * .6, h], [w * .84, h * .90], [w, h * .7], [w, 0]].map(([x, v]) => [.099 + x, slope(z) + v, z]))));
    if (!far) {
      const gaiter = near ? [[l * .10, .0190], [l * .125, .0142], [l * .150, .0180], [l * .175, .0134], [l * .200, .0168], [l * .225, .0126], [l * .250, .0154], [l * .275, .0118], [l * .300, .0138], [l * .315, .0100]] : [[l * .10, .0185], [l * .30, .0135], [l * .315, .0100]];
      out.push(piece('BRAKE_GAITER', spin(near ? gaiter.flatMap((p, i) => i % 2 || i === gaiter.length - 1 ? [p] : [[p[0] - l * .006, p[1] - .0006], p, [p[0] + l * .006, p[1] - .0006]]) : gaiter, n, brake), 'rubber', { crease: 60 }));
      dark.push(panel(.026, .165, .012, .0022, facing([.099, consoleY(-.185) + .0005, -.185], [0, 1, .145], [0, 0, -1]), .0003, 4));
      metal.push(spin([[l * .982, .0108], [l * .986, .0112], [l * .996, .0104], [l * .996, .0062]], n, brake));
      if (near) {
        out.push(piece('GRIP_WRAP', [.462, .945].map(k => spin([[l * k, .0149], [l * (k + .010), .0149]], n, brake)), 'dark'));
        metal.push(spring(brake([0, 0, l * .997]), brake([0, 0, l * 1.026]), .0072, 3, .0006));
        const sewn = u => range(16, i => { const k = lerp(.475, .930, i / 15), r = along([[.43, .0139], [.52, .0141], [.60, .0144], [.70, .0151], [.80, .0152], [.88, .0146], [.945, .0142]], k)[0], a = u; return brake([r * Math.sin(a), r * Math.cos(a), l * k]); }), axis = p => { const t = dot(sub(p, heel), d); return sub(p, add(heel, mul(d, t))); };
        const a0 = Math.atan2(sub(brake([1, 0, 0]), heel)[1], 1) + .55; thread.push(stitches(sewn(a0 - .13), axis, { pitch: .0070, length: .0046, width: .0010, lift: .0012 }), stitches(sewn(a0 + .13), axis, { pitch: .0070, length: .0046, width: .0010, lift: .0012 })); dark.push(tube(sewn(a0), .0008, { seg: 3 }));
      }
      // The lid of the tray behind the lever: hinge at the back, a notch for the finger at the front.
      const tray = facing([-.030, consoleY(-.066) + .001, -.066], [0, 1, .115], [0, 0, -1]);
      hard.push(near ? plate(roundRect(.088, .092, .007, 5), .0048, { bevel: .0016, steps: 2, place: tray }) : panel(.088, .092, .007, .0045, tray)); dark.push(tube(roundRect(.091, .095, .0085, 4).map(([u, v]) => tray([u, v, .0012])), .0014, { closed: true, seg: 4 }));
      hard.push(near ? holed(roundRect(.030, .0145, .0050, 4), roundRect(.0225, .0085, .0035, 3), .0060, chain(move(0, .034, .0020), tray), .0012) : panel(.018, .010, .003, .008, chain(move(0, .034, 0), tray)));
      if (near) { dark.push(plate(roundRect(.0230, .0090, .0035, 2), .0014, { place: chain(move(0, .034, .0050), tray), back: false })); for (const u of [-.024, .024]) hard.push(tube([[u - .010, -.0440, .0040], [u + .010, -.0440, .0040]].map(tray), .0030, { seg: 8 })); }
    }

    // ---- the box behind it: a padded leather cover with a welt and thread on a plain body ----
    const bs = pick(detail, 3, 2, 1);
    out.push(piece('ARMREST_PAD', box(.226, .050, .405, { bevel: .019, steps: bs, place: move(.002, .4665, .2705) }), LEATHER, { crease: 60 }));
    hard.push(box(.216, .076, .398, { bevel: .006, steps: 1, place: move(.002, .412, .2705) }));
    if (!far) {
      const catchAt = facing([.002, .4560, .0675], [0, .10, -1]);
      dark.push(tube(roundRect(.2145, .3965, .010, near ? 4 : 2).map(([u, v]) => [.002 + u, .4445, .2705 + v]), .0022, { closed: true, seg: 4 }));
      hard.push(near ? holed(roundRect(.052, .024, .006, 4), roundRect(.042, .0145, .004, 3), .0050, catchAt, .0012) : panel(.052, .024, .006, .0040, catchAt)); metal.push(panel(.0400, .0125, .0030, near ? .0040 : .0060, catchAt, .0008, 2));
      hard.push(panel(.040, .016, .004, .004, facing([.055, .4915, .096], [0, 1, .02], [0, 0, -1]))); dark.push(panel(.030, .008, .003, .0062, facing([.055, .4915, .096], [0, 1, .02], [0, 0, -1])));
      for (const x of [-.060, .064]) metal.push(tube([[x - .016, .4480, .4745], [x + .016, .4480, .4745]], .0050, { seg: near ? 9 : 5 }), block(.030, .020, .0030, move(x, .4360, .4715), .0006));
    }
    if (near) {
      const topY2 = .4915; // the flat of the cover ends 19 mm before its edge
      for (const s of [-1, 1]) { thread.push(stitches(range(30, i => [.002 + s * .086, topY2, lerp(.088, .452, i / 29)]), [0, 1, 0]), stitches(range(30, i => [.002 + s * .077, topY2, lerp(.088, .452, i / 29)]), [0, 1, 0])); dark.push(tube([[.002 + s * .0815, topY2 + .0002, .088], [.002 + s * .0815, topY2 + .0002, .452]], .0010, { seg: 4 })); }
    }
    out.push(piece('CONSOLE_PARTS', hard, PLASTIC, { crease: 50 }), piece('CONSOLE_METAL', metal, 'alu', { crease: 45 }));
    if (!far) out.push(piece('CONSOLE_GAPS', dark, 'dark'), piece('CONSOLE_PRINT', prints, 'paint'), piece('CONSOLE_BUTTONS', red, 'red'));
    if (near) out.push(piece('CONSOLE_THREAD', thread, 'leather'));
    return [...out, ...fix.pieces()];
  }

  const deckY = z => along([[.745, .495], [1.2, .520], [1.72, .560]], z)[0];
  // The board under the feet climbs to the front wall. k runs up along it from its foot, w stands off it.
  const board = facing([0, .16, -.46], [0, .25, .27], [0, .27, -.25]);
  function cabin(detail) {
    const near = detail === 'near', far = detail === 'far', out = [], fix = screws('CABIN', detail);
    // A bent pipe: straight between the corners, with a round bend in each.
    const bent = (points, r, seg = pick(detail, 14, 8, 5), bend = .09) => tube(points.flatMap((p, i) => {
      if (!i || i === points.length - 1) return [p];
      const a = add(p, mul(unit(sub(points[i - 1], p)), bend)), b = add(p, mul(unit(sub(points[i + 1], p)), bend)), n = pick(detail, 5, 4, 2);
      return range(n + 1, k => { const t = k / n; return mix(mix(a, p, t), mix(p, b, t), t); });
    }), r, { seg });
    // ---- floor, firewall and the carpet of the boot ----
    const across = (w, y, z, n = 3) => range(n, i => [lerp(-w, w, i / (n - 1)), y, z]);
    out.push(carpet('FLOOR', sheet([across(.70, .790, -.715), across(.69, .56, -.712), across(.68, .43, -.71), ...[-.46, -.20, .05, .30, .60].map(z => across(.70, .16, z)), across(.66, .20, .655), across(.655, .47, .715), across(.65, .495, .745)], { out: [0, 1, 1] }), detail, onFloor, { crease: 30 }));
    out.push(carpet('REAR_DECK', [sheet([.745, 1.0, 1.25, 1.5, 1.72].map(z => across(.458, deckY(z), z)), { out: [0, 1, 0] }), sheet([across(.61, .550, 1.72), across(.61, .74, 1.727), across(.612, .842, 1.735)], { out: [0, 0, -1] })], detail, onFloor));
    // The carpet runs from the deck over the rear wheel houses and up to the quarter windows.
    const arch = z => .325 + Math.sqrt(Math.max(0, .381 ** 2 - (z - 1.275) ** 2)), wall = [[.575, .686, .702, .714], [.70, .655, .680, .704], [.80, .645, .668, .700], [.95, .632, .652, .692], [1.25, .612, .640, .675], [1.50, .600, .628, .642], [1.735, .584, .594, .600]];
    const zs = far ? [.745, .97, 1.12, 1.275, 1.43, 1.58, 1.735] : [.745, .85, .955, 1.0, 1.05, 1.11, 1.19, 1.275, 1.36, 1.44, 1.50, 1.55, 1.595, 1.66, 1.735];
    out.push(carpet('REAR_SIDES', paired([sheet(zs.map(z => {
      const [b, c, e] = along(wall, z), y = deckY(z), t = Math.max(y, arch(z)), k = Math.min(1, (t - y) / .02);
      return [[.4575, y - .002, z], [.4575, t - .020 * k, z], [.462, t - .006 * k, z], [.476, t, z], [b, t + .004, z], [lerp(b, c, .5), Math.max(.70, t + .012), z], [c, .755, z], [e, .818, z]];
    }), { out: [-1, .6, 0] }), sheet([[.575, .16], [.655, .20], [.715, .47], [.745, .495]].map(([z, y]) => { const [b, c, e] = along(wall, z); return [[b - .006, y, z], [b, lerp(y, .755, .5), z], [c, .755, z], [e, .818, z]]; }), { out: [-1, .1, 0] })]), detail, onSide, { crease: 60 }));
    // Black trim above it: a strip under the quarter window, then the rear pillar up to the edge of the hatch.
    const hatch = z => along([[.72, .500, 1.178], [.8, .541, 1.140], [.9, .556, 1.088], [1.0, .567, 1.056], [1.1, .577, 1.022], [1.2, .586, .986], [1.3, .594, .954], [1.4, .605, .916], [1.5, .611, .892], [1.6, .615, .870], [1.735, .617, .842]], z);
    const rearPost = z => { const e = along(wall, z)[2], [x, y] = hatch(z), low = [lerp(e, x, .15) + .030 * smooth(1.4, 1.0, z), lerp(.818, y, .40), z], top = [x, y, z]; return [[e, .818, z], low, add(mix(low, top, .55), [.006, .006, 0]), top]; };
    out.push(piece('PILLAR_PANELS', paired([
      sheet([.600, .70, .85, 1.0].map(z => [[along(wall, z)[2], .818, z], [.720, .866, z], [.733, .910, z]]), { out: [-1, .4, 0] }),
      sheet((far ? [1.0, 1.3, 1.735] : [1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.735]).map(rearPost), { out: [-1, -.2, 0] }),
      sheet([[.651, 1.028, 1.0], [.612, 1.057, .896], [.580, 1.099, .823], [.548, 1.138, .74]].map(p => { const [x, y] = hatch(p[2] - .01); return [p, [x, y - .020 * smooth(1.0, .82, p[2]), p[2]]]; }), { out: [-1, -1, 0] })]), VINYL, { crease: 70 }));
    // Join the door cards to the firewall and the inner wheel tubs.
    out.push(carpet('KICK_PANELS', paired(sheet([
      [[.690, .800, -.712], [.705, .800, -.67], [.715, .800, -.59]], [[.684, .56, -.708], [.692, .56, -.64], [.702, .56, -.50]],
      [[.684, .43, -.71], [.692, .43, -.59], [.702, .43, -.47]], [[.700, .16, -.46], [.692, .16, -.43], [.702, .16, -.37]]], { out: [-1, 0, 0] })), detail, onSide));
    // Padded trim on the inner side of the windscreen pillars. The fourth meter is fixed to the left one.
    // It follows the glass 4 mm below it. A thicker or higher one would stand outside the windscreen.
    const pillar = [[.660, .788, -.678], [.637, .836, -.578], [.620, .866, -.530], [.600, .919, -.428], [.566, .990, -.290], [.526, 1.099, -.085], [.496, 1.151, .112]];
    out.push(piece('PILLAR_TRIM', paired(tube(near ? curve(pillar, 3) : pillar, .017, { seg: pick(detail, 12, 6, 4), up: [.5, -.6, .3], flat: [1.45, .8] })), VINYL, { crease: 70 }));
    const black = [], alu = [], dark = [], steel = [], thread = [], prints = [], rubber = [], iron = [], cloth = [], soft = [];
    if (!far) {
      // An edge strip over the front of the deck, a welt where carpet and trim meet, and caps on the clips of the trim.
      alu.push(loft(range(2, i => [[-.0015, .012], [.0040, .012], [.0040, -.0025], [-.0170, -.0025], [-.0170, .0010], [-.0015, .0010]].map(([y, z]) => [lerp(-.455, .455, i), .4985 + y, .7435 + z]))));
      for (const x of [-.40, -.20, 0, .20, .40]) fix.add(facing([x, .5025, .7500], [0, 1, 0], [0, 0, -1]), .0036);
      soft.push(...paired(tube(zs.map(z => [along(wall, z)[2] - .0010, .8185, z]), .0036, { seg: near ? 6 : 4 })));
      for (const s of [-1, 1]) for (const z of [1.12, 1.34, 1.56]) { const r = rearPost(z), o = mix(r[1], r[2], .5); fix.add(facing([s * (o[0] - .0008), o[1], o[2]], [-s, -.25, 0]), .0046); }
    }

    // ---- under the dash on the driver's side: mats, foot rest, pedals with their arms, axle and springs, the steering shaft ----
    if (!far) {
      // A mat lies on the floor and climbs up the board. Its binding has the blue of the seats.
      const pathOf = [-.168, -.180, -.200, -.300, -.420, -.452].map(z => [.1700, z]).concat([.022, .060, .140, .200, .222, .236].map(k => { const p = board([0, k, .0100]); return [p[1], p[2]]; })), mats = [], edges = [], n = pathOf.length;
      for (const [x, w] of [[.352, .335], [-.375, .400]]) {
        const half = i => w / 2 - [.022, .006, 0][Math.min(i, n - 1 - i, 2)], skin = pathOf.map(([y, z], i) => range(5, j => [x + half(i) * (j / 2 - 1), y, z]));
        mats.push(sheet(skin, { out: [0, 1, .5] })); edges.push(tube([...skin.map(r => r[0]), ...skin.map(r => r[4]).reverse()].map(p => add(p, [0, -.0030, 0])), .0052, { closed: true, seg: near ? 6 : 4, up: [0, .8, .6] }));
        for (const k of [-1, 1]) steel.push(spin([[-.0010, .0120], [.0022, .0112], [.0030, .0090], [.0010, .0062]], near ? 16 : 8, facing([x + k * w * .34, .1702, -.215], [0, 1, 0], [0, 0, -1])));
      }
      out.push(carpet('FLOOR_MATS', mats, detail, onFloor), piece('MAT_BINDING', edges, SUEDE, { crease: 60 }));
      const heel = facing([.300, .1702, -.372], [0, 1, 0], [0, 0, -1]); rubber.push(panel(.220, .125, .014, .0032, heel, .0010, near ? 4 : 2)); if (near) for (let i = 0; i < 9; i++) rubber.push(block(.190, .0052, .0034, chain(move(0, -.048 + i * .012, .0036), heel), .0012));
      const rest = chain(move(.566, .150, 0), board); black.push(plate(rounded([[-.036, -.105, .012], [.036, -.105, .012], [.040, .105, .012], [-.040, .105, .012]], near ? 4 : 2), .020, { bevel: .005, steps: near ? 2 : 1, place: rest })); for (let i = 0; i < 9; i++) rubber.push(block(.060, .0085, .0060, chain(move(0, -.082 + i * .0205, .0212), rest), .0016));
      const pads = [], strips = [], arms = [], AXLE = [.540, -.655], barSection = [[-.0105, -.0030], [.0105, -.0030], [.0105, .0030], [-.0105, .0030]];
      for (const [x, w, h, y, z] of [[.225, .048, .110, .305, -.522], [.325, .066, .054, .318, -.500], [.425, .056, .054, .318, -.500]]) {
        const pad = facing([x, y, z], [0, .40, .92]); arms.push(panel(w * .92, h * .92, .006, .0040, pad, .0010, near ? 3 : 1)); pads.push(plate(roundRect(w, h, .009, near ? 4 : 2), .0090, { bevel: .0028, steps: near ? 2 : 1, place: chain(move(0, 0, .0036), pad) }));
        const m = Math.round(h / .0105); for (let i = 0; i < m; i++) strips.push(block(w * .76, .0042, .0034, chain(move(0, (i - (m - 1) / 2) * h * .84 / m, .0134), pad), .0010));
        arms.push(tube(curve([[x, y + .004, z - .0030], [x, y + .024, z - .0200], [x, lerp(y, AXLE[0], .55), lerp(z, AXLE[1], .62)], [x, AXLE[0] - .030, AXLE[1] + .004], [x, AXLE[0] + .006, AXLE[1]]], near ? 5 : 2), 1, { section: barSection, up: [1, 0, 0] }));
        black.push(spin([[-.0130, .0125], [.0130, .0125]], near ? 14 : 8, facing([x, ...AXLE], [1, 0, 0]), {})); for (const s of [-1, 1]) black.push(spin([[0, .0125], [.0004, 0]], near ? 14 : 8, facing([x + s * .0130, ...AXLE], [s, 0, 0])));
        const hook = [x + .0075, .470, -.636], end = [x + .0075, .5000, -.7060]; if (near) steel.push(spring(hook, end, .0052, 8, .0011, 6)); fix.add(facing([x + .0030, .474, -.6325], [1, 0, 0]), .0040);
      }
      steel.push(tube([[.180, ...AXLE], [.470, ...AXLE]], .0062, { seg: near ? 10 : 6 }));
      iron.push(block(.300, .090, .0040, move(.325, .5350, -.7078), .001)); const cheek = rounded([[-.7070, .497, 0], [-.7070, .578, 0], [-.6640, .566, .012], [-.6400, .546, .012], [-.6440, .524, .012]], near ? 3 : 1), wide = x => q => [x + q[2], q[1], q[0]];
      for (const x of [.186, .272, .374, .462]) iron.push(plate(cheek, .0030, { place: wide(x) }));
      for (const [x, y] of [[.200, .508], [.200, .565], [.450, .508], [.450, .565]]) fix.add(facing([x, y, -.7056], [0, 0, 1]), .0048);
      for (const x of [.325, .425]) { steel.push(tube([[x - .0060, .505, -.6400], [x - .0060, .497, -.7000]], .0034, { seg: near ? 7 : 5 })); rubber.push(spin(near ? [[0, .0170], [.004, .0165], [.006, .0125], [.009, .0140], [.012, .0105], [.015, .0115], [.018, .0060]] : [[0, .0170], [.018, .0060]], near ? 14 : 7, facing([x - .0060, .497, -.7056], [0, .05, 1]))); }
      steel.push(tube(curve([[.2210, .528, -.640], [.2200, .520, -.668], [.2160, .512, -.7000], [.2150, .510, -.7100]], near ? 4 : 2), .0022, { seg: near ? 6 : 4 })); black.push(spin([[0, .0110], [.006, .0100], [.010, .0050]], near ? 12 : 6, facing([.2155, .5105, -.7056], [0, 0, 1])));
      // The shaft leaves the column, bends in a joint and goes through a rubber boot in the wall.
      const a = onColumn([0, 0, -.225]), b = [.3200, .5700, -.6640], c = [.3200, .5480, -.7080];
      iron.push(tube([a, b], .0095, { seg: near ? 12 : 7 }), tube([b, c], .0095, { seg: near ? 12 : 7 })); for (const [p, q] of [[a, b], [c, b]]) { const u = unit(sub(q, p)); iron.push(spin([[-.030, .0135], [-.014, .0140], [-.012, .0120]], near ? 14 : 8, facing(q, u))); for (const s of [-1, 1]) iron.push(block(.0045, .0150, .0200, chain(move(s * .0095, 0, -.0040), facing(q, u)), .0010)); }
      steel.push(tube([add(b, [-.0140, 0, 0]), add(b, [.0140, 0, 0])], .0042, { seg: near ? 9 : 5 })); rubber.push(spin(near ? [[0, .0300], [.004, .0290], [.008, .0210], [.012, .0230], [.016, .0170], [.021, .0180], [.025, .0110]] : [[0, .0300], [.025, .0110]], near ? 18 : 9, facing([.3200, .5470, -.7060], sub(b, c))));
      // The looms along the wall with their clips, the fuse box on the side wall and the lever for the bonnet.
      const loom = curve([[.655, .582, -.600], [.600, .580, -.672], [.500, .5905, -.692], [.300, .5930, -.698], [.180, .570, -.698], [.146, .520, -.690]], near ? 4 : 2), second = curve([[.662, .515, -.590], [.640, .490, -.670], [.560, .470, -.700], [.500, .505, -.703], [.490, .585, -.692]], near ? 4 : 2);
      rubber.push(tube(loom, .0072, { seg: near ? 6 : 5 }), tube(second, .0052, { seg: near ? 6 : 5 })); for (const [l, r] of [[loom, .0073], [second, .0053]]) for (const f of near ? [.2, .4, .6, .8] : []) { const i = Math.round(f * (l.length - 2)); alu.push(band(l[i], sub(l[i + 1], l[i]), r, .0070, 10)); }
      const fuses = facing([.6720, .480, -.585], [-1, 0, .06]); black.push(block(.084, .118, .034, chain(move(0, 0, .010), fuses), .004)); black.push(panel(.072, .092, .005, .0060, chain(move(0, .006, .0268), fuses), .002, near ? 3 : 1)); if (near) { for (let i = 0; i < 5; i++) black.push(block(.052, .0036, .0026, chain(move(0, .036 - i * .009, .0334), fuses), .0008)); black.push(block(.020, .012, .010, chain(move(0, -.046, .0290), fuses), .002)); }
      const bonnet = facing([.6050, .592, -.588], [0, .15, 1]); black.push(plate(rounded([[-.026, -.012, .005], [.026, -.012, .005], [.022, .012, .005], [-.022, .012, .005]], near ? 3 : 1), .010, { bevel: .003, place: chain(turn('x', 24), bonnet) }), block(.018, .030, .012, chain(move(0, .018, -.004), bonnet), .003)); steel.push(tube(curve([bonnet([0, .022, -.010]), [.612, .590, -.622], [.632, .560, -.680], [.640, .540, -.7100]], near ? 4 : 2), .0026, { seg: near ? 6 : 4 }));
      out.push(piece('PEDAL_PLATES', pads, 'rubber'), piece('PEDAL_ARMS', arms, 'steel'), piece('PEDAL_GRIPS', strips, 'alu'));
      // The sills: a black cover, a ribbed metal plate on it and four screws.
      const sillRow = (z, k) => [[.6050, .1610], [.6085, .1740], [.6140, .1815], [.6220, .1850], [.6800, .1865]].map(([x, y]) => [x, lerp(.1605, y, k), z]);
      black.push(...paired(sheet([sillRow(-.418, .02), sillRow(-.410, .7), sillRow(-.396, 1), sillRow(.10, 1), sillRow(.546, 1), sillRow(.560, .7), sillRow(.568, .02)], { out: [-.4, 1, 0] })));
      const step = [-.215, .275].map(z => facing([.6490, .1862, z], [-.02, 1, 0], [0, 0, -1]));
      for (const p of step) { alu.push(...paired(plate(roundRect(.044, .440, .006, near ? 4 : 2), .0026, { bevel: .0008, place: p }))); for (const u of near ? [-.0120, -.0060, 0, .0060, .0120] : [-.009, .009]) alu.push(...paired(block(.0026, .385, .0020, chain(move(u, 0, .0032), p), .0007))); for (const v of [-.208, .208]) for (const q of [p, chain(p, mirror)]) if (q === p) for (const s of [1, -1]) fix.add(facing([s * .6490, .1888, p([0, v, 0])[2]], [0, 1, 0], [0, 0, -1]), .0030, true); }
    }

    // ---- roll cage behind the seats: a black hoop, yellow braces ----
    const hoop = [[.605, .17, .665], [.612, .800, .668], [.500, 1.150, .668], [-.500, 1.150, .668], [-.612, .800, .668], [-.605, .17, .665]];
    const legs = [-1, 1].map(s => [[s * .500, 1.128, .690], [s * .535, .712, 1.33]]), bars = [[[.594, HARNESS[0], HARNESS[1]], [-.594, HARNESS[0], HARNESS[1]]], [[.492, 1.134, .684], [-.560, .580, .700]]];
    out.push(piece('CAGE_HOOP', [bent(hoop, .0205), ...legs.map(l => bent(l, .0170))], 'iron'), piece('CAGE_BARS', bars.map(l => bent(l, .0205)), 'yellow'));
    if (!far) {
      // Short sleeves where the yellow bars are clamped, each with a screw.
      const sleeves = [], n = near ? 16 : 10; for (const [p, q] of [[bars[0][0], bars[0][1]], [bars[0][1], bars[0][0]], [bars[1][0], bars[1][1]], [bars[1][1], bars[1][0]]]) { const F = facing(p, sub(q, p)); sleeves.push(spin([[-.0040, .0215], [-.0040, .0248], [.0390, .0248], [.0400, .0208]], n, F)); for (const s of [.0100, .0260]) fix.add(facing(F([0, 0, s]), [0, .35, -1]) && facing(add(F([0, 0, s]), mul(unit([0, .35, -1]), .0246)), [0, .35, -1]), .0044); }
      out.push(piece('CAGE_JOINTS', sleeves, 'yellow', { crease: 50 }));
      if (near) { // the bead of the weld lies round every joint of the black pipes
        const weld = (p, d, r) => { const F = facing(p, d); return tube(circle(r, 24).map(([a, b], i) => F([a, b, i % 2 ? .0006 : -.0006])), .0030, { closed: true, seg: 5 }); };
        for (const [p, q] of legs) { const d = sub(q, p); iron.push(weld(add(p, mul(unit(d), .006)), d, .0178)); }
      }
      // Gussets in the upper corners, boxes on the floor under the hoop, plates on the wheel houses under the braces.
      for (const s of [-1, 1]) {
        const g = rounded([[.4750, 1.1360, 0], [.3850, 1.1340, .004], [.5400, 1.0100, .004], [.5160, 1.0800, 0]].map(([x, y, r]) => [s * x, y, r]), near ? 3 : 1), at0 = q => [q[0], q[1], q[2] + .6665]; iron.push(near ? holed(S.ccw(g), circle(.0105, 14).map(([a, b]) => [s * .4735 + a, b + 1.0858]), .0030, at0, .0006) : plate(g, .0030, { place: at0 }));
        iron.push(block(.112, .078, .096, move(s * .6050, .2000, .6420), .003)); const lid0 = facing([s * .6050, .2390, .6420], [0, 1, 0], [0, 0, -1]); iron.push(panel(.124, .106, .008, .0050, lid0, .0012, near ? 3 : 1)); for (const u of [-.046, .046]) for (const v of [-.040, .040]) fix.add(chain(move(u, v, .0050), lid0), .0062);
        const foot = facing([s * .5330, .7045, 1.330], [0, 1, .06], [0, 0, -1]); iron.push(panel(.096, .088, .010, .0050, foot, .0012, near ? 4 : 1)); for (const u of [-.034, .034]) for (const v of [-.031, .031]) fix.add(chain(move(u, v, .0050), foot), .0058);
      }
      // Foam round the upper pipe where a helmet could hit it, held by ties.
      for (const s of [-1, 1]) { const F = facing([s * .110, 1.150, .668], [s, 0, 0]); rubber.push(spin([[0, .0210], [0, .0290], [.0030, .0318], [.2970, .0318], [.3000, .0290], [.3000, .0210]], near ? 16 : 10, F)); for (const w of [.030, .150, .270]) { black.push(band(F([0, 0, w]), [s, 0, 0], .0312, .0050, near ? 16 : 10, .0024)); if (near) black.push(block(.0080, .0070, .0070, move(...add(F([0, 0, w]), [0, -.0335, .0040])), .0010)); } if (near) dark.push(box(.292, .0012, .0012, { place: move(s * .260, 1.150 - .0312, .668 - .0060) })); }
    }

    // ---- mirror on the windscreen, turned to the driver ----
    const glass = facing([0, 1.071, -.168], [.36, -.05, .92]), shape = (k, w) => roundRect(.216 * k, .062 * k ** 1.5, .024 * k, near ? 6 : 2).map(([u, v]) => glass([u, v, w]));
    out.push(piece('REAR_VIEW_HOUSING', loft(near ? [shape(.40, -.0275), shape(.56, -.0262), shape(.80, -.0215), shape(.92, -.0145), shape(.97, -.0075), shape(.995, .0010), shape(1, .0050), shape(.997, .0088), shape(.982, .0108), shape(.965, .0110), shape(.952, .0085)] : [shape(.52, -.026), shape(.80, -.021), shape(.95, -.010), shape(1, .002), shape(.995, .009), shape(.965, .011), shape(.95, .0085)]), PLASTIC, { crease: 60 }),
      piece('REAR_VIEW_GLASS', plate(roundRect(.203, .0545, .0205, near ? 6 : 2), .0025, { place: chain(move(0, 0, .0085), glass) }), 'mirrorGlass'));
    if (!far) {
      // A ball in its cup, the arm, its foot glued to the inner side of the windscreen, and the little tab that dims the glass at night.
      black.push(pipe([[-.004, 1.080, -.187], [-.001, 1.108, -.180], [0, 1.1424, -.1141]], .0070, near), spin([[-.009, .0140], [.002, .0148], [.008, .0125], [.011, .0095]], near ? 18 : 10, facing([-.004, 1.078, -.1876], [.1, .93, .25])), spin([[0, 0], [0, .0190], [.0030, .0190], [.0070, .0165], [.0110, .0100], [.0110, 0]], near ? 18 : 10, facing([0, 1.1494, -.1171], [0, -.917, .399])));
      steel.push(spin([[-.0070, .0040], [-.0052, .0076], [0, .0098], [.0052, .0076], [.0070, .0040]], near ? 14 : 8, facing([-.0024, 1.0950, -.1835], [.1, .96, .25])));
      black.push(plate(rounded([[-.011, -.0420, .003], [.011, -.0420, .003], [.009, -.0290, 0], [-.009, -.0290, 0]], near ? 3 : 1), .0044, { bevel: .0012, place: chain(move(0, 0, -.0040), glass) }));
      // The drilled bracket hangs from the frame of the windscreen, as in the photo.
      const arm = facing([-.078, 1.129, -.106], [.10, -.32, .94]), row = range(5, i => [-.044 + i * .022, 0]), hole = circle(.0070, near ? 10 : 8);
      out.push(piece('MIRROR_BRACKET', row.map(([u]) => holed([[-.0114, -.012], [.0114, -.012], [.0114, .012], [-.0114, .012]].map(([a, b]) => [a + u, b]), hole.map(([a, b]) => [a + u, b]), .003, arm, 0)), 'polish'));
      for (const s of [-1, 1]) black.push(block(.010, .040, .010, chain(move(s * .0610, .0065, .0010), arm), .002)); // up to just below the glass
      // Sun visors: a soft board with a sewn edge that turns on a rod, a clip at the other end. One has a mirror, one the label.
      // They lie along the lining, which falls towards the doors and the windscreen. The feet end inside the 2 cm between lining and roof.
      for (const s of [-1, 1]) {
        const at0 = chain(turn('z', s * -6), turn('x', -6.8), move(s * .275, 1.192, .185)), below = facing(at0([0, -.0068, 0]), sub(at0([0, -1, 0]), at0([0, 0, 0])), [0, 0, 1]);
        cloth.push(box(.36, .0135, .135, { bevel: near ? .0062 : .005, steps: near ? 2 : 1, place: at0 }));
        black.push(tube([[s * .172, .0010, -.0610], [s * .200, .0010, -.0620], [s * .210, .0050, -.0630]].map(at0), .0042, { seg: near ? 9 : 5 }), block(.026, .012, .034, chain(move(s * .2120, .0080, -.0600), at0), .003), tube([[-s * .200, .0010, -.0610], [-s * .172, .0010, -.0610]].map(at0), .0034, { seg: near ? 8 : 5 }), block(.012, .018, .014, chain(move(-s * .1960, .0075, -.0610), at0), .003));
        if (near) thread.push(stitches([...roundRect(.344, .119, .008, 3), roundRect(.344, .119, .008, 3)[0]].map(([u, v]) => below([u, v, 0])), sub(below([0, 0, 1]), below([0, 0, 0])), { pitch: .0080, length: .0052, width: .0010, lift: .0014 }));
        if (s > 0) prints.push(card('visor', .080, .046, chain(move(.080, 0, .0020), below))); else { black.push(holed(roundRect(.150, .072, .008, near ? 4 : 2), roundRect(.128, .052, .004, near ? 3 : 1), .0052, below, near ? .0012 : 0)); out.push(piece('VISOR_MIRROR', plate(roundRect(.130, .054, .004, 2), .0026, { place: below }), 'mirrorGlass')); if (near) black.push(block(.030, .0060, .0030, chain(move(0, -.0310, .0060), below), .0010)); }
      }
      // The lamp in the middle of the roof with two rocker switches, and a handle over the passenger's door.
      const dome = facing([0, 1.2310, .300], [0, -1, .02], [0, 0, 1]); black.push(holed(roundRect(.128, .084, .016, near ? 5 : 2), roundRect(.106, .046, .008, near ? 4 : 1).map(([a, b]) => [a, b + .012]), .0190, dome, near ? .0035 : 0)); out.push(piece('DOME_LAMP', [plate(roundRect(.108, .048, .008, near ? 4 : 1).map(([a, b]) => [a, b + .012]), .0140, { bevel: .003, place: dome }), ...near ? range(9, i => box(.0022, .0400, .0040, { place: chain(move(-.044 + i * .011, .012, .0142), dome) })) : []], 'white'));
      for (const u of [-.026, .026]) black.push(block(.030, .0130, .0070, chain(turn('x', u > 0 ? 9 : -9), move(u, -.0250, .0200), dome), .0016));
      const grab = [[-.4710, 1.1840, .310], [-.4460, 1.1730, .324], [-.4330, 1.1630, .360], [-.4330, 1.1610, .430], [-.4460, 1.1690, .476], [-.4710, 1.1800, .492]]; black.push(tube(near ? curve(grab, 3) : grab, .0088, { seg: near ? 8 : 5, flat: [1, 1.25] })); for (const p of [grab[0], grab[5]]) black.push(block(.020, .030, .028, move(p[0] - .004, p[1] + .002, p[2]), .005, near ? 2 : 1));
      out.push(piece('ROOM_BLACK', black, PLASTIC, { crease: 45 }), piece('ROOM_ALU', alu, 'alu', { crease: 40 }), piece('ROOM_STEEL', steel, 'steel', { crease: 45 }), piece('ROOM_IRON', iron, 'iron', { crease: 45 }), piece('ROOM_RUBBER', rubber, 'rubber', { crease: 55 }), piece('ROOM_WELTS', soft, LEATHER, { crease: 60 }), piece('SUN_VISORS', cloth, 'trim', { crease: 60 }), piece('ROOM_PRINT', prints, 'paint'));
      if (near) out.push(piece('ROOM_THREAD', thread, THREAD), piece('ROOM_GAPS', dark, 'dark'));
    }
    return [...out, ...fix.pieces()];
  }

  // ---- the two gold bottles behind the seats, each in two clamps, with valve, hand wheel, gauge, magnet valve and braided hoses -----------
  function bottles(detail) {
    const near = detail === 'near', far = detail === 'far', seg = pick(detail, 30, 22, 10), gold = [], labels = [], bands = [], feet = [], brass = [], silver = [], hoses = [], wheels = [], nuts = [], rubber = [], dark = [], prints = [], fix = screws('BOTTLE', detail);
    const R = .083, L = .455, dome = near ? [[.002, 0], [.002, .030], [.010, .054], [.026, .073], [.050, R], [.350, R], [.368, .0812], [.385, .0775], [.401, .0708], [.415, .061], [.427, .0502], [.437, .038], [.445, .027], [L, .0245]] : [[0, 0], [.002, .030], [.010, .054], [.026, .073], [.050, R], [.350, R], [.385, .0775], [.415, .061], [.435, .041], [.445, .027], [L, .0245]];
    for (const s of [-1, 1]) {
      const body = facing([s * .245, .640, 1.585], [s * -.05, .40, -.915]); // u to one side of the car, v up, w along the bottle to its valve
      gold.push(spin(dome, seg, body));
      const wrap = range(pick(detail, 34, 14, 6), (i, n) => i / (n - 1)), bend = (t, w) => { const a = (t - .5) * 4.4; return body([(R + .0030) * Math.sin(a), (R + .0030) * Math.cos(a), w]); };
      for (let i = 0; i < wrap.length - 1; i++) { const [a, b] = [wrap[i], wrap[i + 1]], at = (t, w) => inside(true, 'bottle', t, w); labels.push(new Shape().quad(bend(a, .300), bend(b, .300), bend(b, .118), bend(a, .118), at(a, 0), at(b, 0), at(b, 1), at(a, 1)).facing(p => sub(p, body([0, 0, .2])))); }
      for (const w of [.082, .330]) {
        // A steel band with rolled edges on a strip of rubber.
        bands.push(spin(near ? [[w - .0110, R + .0016], [w - .0108, R + .0054], [w - .0078, R + .0044], [w + .0078, R + .0044], [w + .0108, R + .0054], [w + .0110, R + .0016]] : [[w - .011, R + .0015], [w - .011, R + .0042], [w + .011, R + .0042], [w + .011, R + .0015]], seg, body));
        if (!far) for (const e of [-1, 1]) rubber.push(spin([[w + e * .0100, R + .0024], [w + e * .0138, R + .0024], [w + e * .0140, R - .0002]].slice().sort((p, q) => p[0] - q[0]), seg, body));
        const low = body([0, -R - .003, w]), y = deckY(low[2]);
        if (far) { for (const k of [-1, 1]) feet.push(tube([body([k * .058, -.0625, w]), [low[0] + k * .070, y + .004, low[2]]], 1, { section: [[-.0012, -.010], [.0012, -.010], [.0012, .010], [-.0012, .010]], up: [0, 0, 1] })); feet.push(box(.185, .004, .026, { place: move(low[0], y + .003, low[2]) })); continue; }
        // The saddle: a sheet that is cut round to hold the bottle, with a bent foot that is bolted to the deck.
        const n = near ? 13 : 7, up = range(n, i => { const a = lerp(-1.05, 1.05, i / (n - 1)); return body([(R + .0050) * Math.sin(a), -(R + .0050) * Math.cos(a), w]); }), way = Math.sign(up[n - 1][0] - up[0][0]), down = range(n, i => [low[0] + way * lerp(-.092, .092, i / (n - 1)), y + .003, low[2]]);
        const tall = up[n >> 1][1] - down[0][1] > .060, a0 = Math.round(n * .22), a1 = n - 1 - a0, slab = d => [0, .30, .78, 1].map(t => up.map((p, i) => add(mix(p, down[i], t), [0, 0, d]))), F = slab(-.0016), B = slab(.0016), solid = new Shape();
        for (let j = 0; j < 3; j++) for (let i = 0; i < n - 1; i++) if (!(tall && j === 1 && i >= a0 && i < a1)) for (const [q, z] of [[F, -1], [B, 1]]) solid.add(new Shape().quad(q[j][i], q[j][i + 1], q[j + 1][i + 1], q[j + 1][i]).facing([0, 0, z])); // the high one has an opening
        const seamOf = (j, i, k, m, d) => solid.add(new Shape().quad(F[j][i], F[k][m], B[k][m], B[j][i]).facing(d)), side = Math.sign(up[n - 1][0] - up[0][0]);
        for (let i = 0; i < n - 1; i++) { seamOf(0, i, 0, i + 1, [0, 1, 0]); if (tall && i >= a0 && i < a1) { seamOf(1, i, 1, i + 1, [0, -1, 0]); seamOf(2, i, 2, i + 1, [0, 1, 0]); } }
        seamOf(0, 0, 3, 0, [-side, 0, 0]); seamOf(0, n - 1, 3, n - 1, [side, 0, 0]); if (tall) { seamOf(1, a0, 2, a0, [side, 0, 0]); seamOf(1, a1, 2, a1, [-side, 0, 0]); } feet.push(solid);
        const plinth = facing([low[0], y + .0010, low[2] - .0160], [0, 1, -.055], [0, 0, -1]); feet.push(panel(.196, .040, .008, .0036, plinth, .0010, near ? 3 : 1)); for (const u of [-.082, .082]) fix.add(chain(move(u, .004, .0036), plinth), .0056);
        // The clamp: two ears, a bolt with a spring, a nut.
        const lug = chain(move(0, R + .0125, w), turn('z', s * 62), body); silver.push(block(.0032, .0220, .0200, chain(move(-.0085, .0010, 0), lug), .0008), block(.0032, .0220, .0200, chain(move(.0085, .0010, 0), lug), .0008), pipe([[-.0210, .004, 0], [.0240, .004, 0]].map(lug), .0030, false, near ? 8 : 5));
        silver.push(pipe([[-.0165, .004, 0], [-.0102, .004, 0]].map(lug), .0064, false, 6), pipe([[.0205, .004, 0], [.0240, .004, 0]].map(lug), .0064, false, 6)); if (near) silver.push(spring(lug([.0102, .004, 0]), lug([.0205, .004, 0]), .0052, 4, .0009));
      }
      brass.push(spin(near ? [[L - .012, .0290], [L - .0105, .0302], [L + .0045, .0302], [L + .010, .0215], [L + .012, .0150]] : [[L - .012, .0290], [L + .006, .0290], [L + .010, .0215], [L + .012, .0150]], pick(detail, 20, 10, 6), body));
      silver.push(spin(near ? [[L + .010, .0165], [L + .014, .0172], [L + .046, .0172], [L + .050, .0140], [L + .0535, .0140], [L + .0535, .0118], [L + .060, .0118], [L + .062, .0085], [L + .070, .0085]] : [[L + .010, .0165], [L + .048, .0165], [L + .056, .0105], [L + .070, .0085]], pick(detail, 16, 10, 6), body));
      const hand = chain(move(0, 0, L + .067), body); // a hand wheel with eight hollows for the fingers
      if (near) wheels.push(plate(range(40, i => { const a = i * TAU / 40, r = .0272 + .0018 * Math.cos(8 * a); return [r * Math.cos(a), r * Math.sin(a)]; }), .0135, { bevel: .0032, steps: 2, place: hand })); else wheels.push(spin([[0, .0265], [.007, .0290], [.0135, .0265], [.0135, 0]], pick(detail, 18, 12, 6), hand));
      if (far) continue;
      brass.push(spin([[.0130, .0088], [.0162, .0086], [.0176, .0070], [.0176, 0]], 6, hand));
      // The green sign on the shoulder of the bottle.
      const sign = (t, k) => { const w = lerp(.350, .384, k), r = along(dome.filter(p => p[0] >= .05), w)[0] + .0022, a = -s * .55 + (t - .5) * .034 / R; return body([r * Math.sin(a), r * Math.cos(a), w]); }, m = near ? 4 : 2;
      for (let i = 0; i < m; i++) for (let j = 0; j < 2; j++) { const uv = (a, b) => inside(true, 'gas', a / m, 1 - b / 2); prints.push(new Shape().quad(sign(i / m, j / 2), sign((i + 1) / m, j / 2), sign((i + 1) / m, (j + 1) / 2), sign(i / m, (j + 1) / 2), uv(i, j), uv(i + 1, j), uv(i + 1, j + 1), uv(i, j + 1)).facing(p => sub(p, body([0, 0, .35])))); }
      const out0 = Math.sign(body([1, 0, 0])[0] - body([0, 0, 0])[0]) * s, spur = p => body([out0 * p[0], p[1], p[2]]), z = L + .030; // the outlet points to the outside of the car
      silver.push(pipe([[.012, 0, z], [.034, 0, z]].map(spur), .0085, false, near ? 12 : 8));
      nuts.push(pipe([[.034, 0, z], [.048, 0, z]].map(spur), .0108, false, 6)); if (near) nuts.push(pipe([[.048, 0, z], [.060, 0, z]].map(spur), .0088, false, 12));
      // On the other side sits a gauge for the pressure that looks up, and below the small nut of the safety disc.
      silver.push(pipe([[-.010, 0, z], [-.028, 0, z]].map(spur), .0062, false, near ? 10 : 6)); brass.push(pipe([[-.020, 0, z], [-.027, 0, z]].map(spur), .0092, false, 6), pipe([[0, -.012, z], [0, -.027, z]].map(spur), .0090, false, 6));
      const G = facing(spur([-.0460, .004, z]), sub(body([0, 1, .25]), body([0, 0, 0])), sub(body([0, 0, -1]), body([0, 0, 0]))), g = near ? 24 : 14;
      silver.push(spin([[-.0100, .0120], [-.0090, .0196], [.0050, .0200], [.0076, .0196], [.0080, .0182], [.0052, .0176]], g, G), spin([[-.0100, 0], [-.0100, .0120]], g, G)); prints.push(face('pressure', .0179, g, chain(move(0, 0, .0046), G)));
      const k = .0179; silver.push(plate([[-.0003, k * .76], [.0003, k * .76], [.0007, -k * .22], [-.0007, -k * .22]], .0009, { place: chain(turn('z', -34), q => [-q[0], q[1], q[2] + .0064], G) }), spin([[.0060, .0022], [.0082, .0018], [.0082, 0]], near ? 10 : 6, G));
      const e = spur([near ? .058 : .046, 0, z]), aside = unit(sub(spur([1, 0, 0]), spur([0, 0, 0])));
      // A braided loop goes down the outer side to the magnet valve on the deck. From there the line runs on to the front.
      const X = s * .372, Z = 1.180, Y = deckY(Z), end = [X, Y + .0250, Z + .0140];
      const hose = (points, r = .0062) => { const way = curve(points, near ? 5 : 3); hoses.push(tube(way, r, { seg: near ? 8 : 5 })); return way; };
      const first = hose([e, add(e, mul(aside, .018)), add(e, add(mul(aside, .056), [0, -.022, .024])), add(e, add(mul(aside, .066), [0, -.092, .070])), [lerp(e[0], X, .7) + s * .030, Y + .075, Z + .122], [X, Y + .0290, Z + .0880], add(end, [0, 0, .0200])]);
      nuts.push(pipe([add(end, [0, 0, .0240]), add(end, [0, 0, .0100])], .0104, false, 6), pipe([[X, Y + .0250, Z - .0340 + .0100], [X, Y + .0250, Z - .0340 - .0040]], .0104, false, 6)); if (near) { nuts.push(pipe([add(end, [0, .0004, .0340]), add(end, [0, 0, .0240])], .0084, false, 12)); for (const f of [.42, .70]) { const i = Math.round(f * first.length); rubber.push(band(first[i], sub(first[i + 1], first[i]), .0062, .0080, 10, .0018)); } }
      feet.push(block(.058, .0034, .074, move(X, Y + .0022, Z), .001)); silver.push(block(.030, .0320, .0480, move(X, Y + .0210, Z), .003)); for (const u of [-.022, .022]) fix.add(facing([X + u, Y + .0040, Z + .026], [0, 1, 0], [0, 0, -1]), .0040);
      const coil = facing([X, Y + .0370, Z], [0, 1, 0], [0, 0, -1]); dark.push(spin(near ? [[0, .0168], [.002, .0176], [.034, .0176], [.037, .0160], [.037, .0060]] : [[0, .0176], [.036, .0170], [.036, .0060]], near ? 22 : 10, coil)); silver.push(spin([[.0365, .0074], [.0420, .0074], [.0440, .0056], [.0440, 0]], 6, coil)); dark.push(block(.012, .010, .018, chain(move(0, .0190, .012), coil), .002));
      for (const u of [-.003, .003]) rubber.push(tube(curve([coil([u, .024, .010]), coil([u * 1.6, .036, .000]), [X + u * 2, deckY(1.09) + .006, 1.090], [X * .82 + u * 2, deckY(.95) + .0045, .950], [X * .80 + u * 2, deckY(.80) + .0045, .800], [X * .80 + u * 2, .4860, .7300]], near ? 3 : 2), .0021, { seg: near ? 4 : 3 }));
      const line = hose([[X, Y + .0250, Z - .0370], [X, Y + .0220, Z - .0700], [X * .97, deckY(1.02) + .0085, 1.020], [X * .92, deckY(.90) + .0080, .900], [X * .90, deckY(.79) + .0110, .790], [X * .90, .4920, .7300], [X * .90, .4400, .7060]], .0056);
      for (const zz of [1.020, .860]) { const i = line.findIndex(p => p[2] <= zz); silver.push(band(line[i], sub(line[i + 1], line[i]), .0056, .0110, near ? 12 : 6), block(.026, .0030, .0110, move(line[i][0] + s * .012, deckY(zz) + .0022, zz), .0008)); fix.add(facing([line[i][0] + s * .0190, deckY(zz) + .0036, zz], [0, 1, 0], [0, 0, -1]), .0034); }
    }
    const out = [piece('REAR_BOTTLES', gold, 'brass', { crease: 50 }), piece('BOTTLE_LABELS', labels, 'paint', { crease: 60 }), piece('BOTTLE_BANDS', bands, 'polish'), piece('BOTTLE_FEET', feet, 'steel'), piece('BOTTLE_COLLARS', brass, 'brass'), piece('BOTTLE_VALVES', silver, 'chrome'), piece('BOTTLE_WHEELS', wheels, 'ivory')];
    if (!far) out.push(piece('BOTTLE_NUTS', nuts, 'ledBlue'), piece('BOTTLE_LINES', hoses, 'steel', { crease: 60 }), piece('BOTTLE_RUBBER', rubber, 'rubber', { crease: 60 }), piece('MAGNET_VALVES', dark, 'lead'), piece('BOTTLE_SIGNS', prints, 'paint', { crease: 60 }));
    return [...out, ...fix.pieces()];
  }

  return { build({ detail = 'near' } = {}) {
    // From far away nobody sees these little things.
    const small = detail === 'far' ? ['DOOR_LOCKS', 'DOOR_HANDLES', 'DISPLAY_EDGE', 'GLOVE_LATCH', 'PAD_SEAMS', 'DASH_GROOVES', 'HANDBRAKE_BUTTON'] : [];
    return [dashboard, steering, seats, doors, console_, cabin, bottles].flatMap(build => build(detail)).filter(p => !small.includes(p.name));
  } };
}

module.exports = interior;
