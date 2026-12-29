// The cabin of Tidebreaker: the dashboard of the production car that wraps round the driver, stripped and trimmed for
// the race track. Charcoal suede against glare, carbon plates, copper thread and bone-coloured dials. One shape comes back
// everywhere: a blade that climbs slowly and falls steeply, like a breaking wave.
// The donor turns the wheel on its own node. Everything else stays in car space, in metres.
'use strict';
const S = require('../../delorean/textures/shapes');
const { spot, place: drawn } = require('../../delorean/textures/sheet');
const { inside, woven } = require('../paint');
const { PANEL, HIDE, DISPLAY, SEGMENTS, ON } = require('./decals');
const { TAU, Shape, range, lerp, mix, clamp, smooth, curve, circle, loft, box, tube, lathe, plate, roundRect,
  rounded, inset, ccw, turn, move, chain, mirror, sheet, part, unit, sub, add, mul, dot, cross, len, frame } = S;

// Finishes that more than one piece shares.
const VINYL = 'dash', PLASTIC = 'black', THREAD = 'amber', CAGE = 'whiteWire';
// Lacquer comes from the paint sheet: the colour of the car, and two plain corners of our own cells.
const LACQUER = { petrol: () => [.5, .5], copperPaint: () => inside(true, 'pull', .03, .08), bonePaint: () => inside(true, 'bone', .5, .5) };

function interior() {
  function piece(name, geometry, finish, extra = {}) {
    const painted = finish === 'paint' || LACQUER[finish];
    return part(name, painted ? 'paint' : 'interior', geometry, {
      crease: 40, uv: LACQUER[finish] || (painted ? LACQUER.petrol : spot(finish === 'suede' ? 'carpet' : finish)), slot: 'INTERIOR', ...extra
    });
  }
  const paired = shape => [].concat(shape).flatMap(s => [s, s.map(mirror)]);
  const pick = (detail, a, b, c) => detail === 'near' ? a : detail === 'mid' ? b : c;
  const block = (w, h, d, place, bevel = .003, steps = 1) => box(w, h, d, { bevel: Math.min(bevel, w / 3, h / 3, d / 3), steps, place });
  const panel = (w, h, r, depth, place, bevel = .003, corner = 3) =>
    plate(roundRect(w, h, r, corner), depth, { bevel: Math.min(depth * .6, bevel), steps: 1, place });
  // A frame on a surface: u runs to the left of somebody who looks at it, v up, w out of it.
  const facing = (o, out, up = [0, 1, 0]) => { const W = unit(out), U = unit(cross(up, W)); return frame(o, U, cross(W, U), W); };
  const by = (x, y, z = 0) => move(x, y, z);
  // A frame whose front (w) looks along `out`, whose u runs along `side` as well as it can.
  const along2 = (o, out, side) => { const W = unit(out), U = unit(sub(side, mul(W, dot(side, W)))); return frame(o, U, cross(W, U), W); };
  // Height of a skin over the place (a, b): the highest triangle there. axis 1 looks from above (x, z), axis 2 from the seats (x, y).
  const over = (shape, axis) => { const c = axis === 1 ? 2 : 1; return (a, b) => {
    let best = -9; for (const [p, q, r] of shape.t) { const d = (q[0] - p[0]) * (r[c] - p[c]) - (r[0] - p[0]) * (q[c] - p[c]); if (Math.abs(d) < 1e-12) continue; const u = ((a - p[0]) * (r[c] - p[c]) - (r[0] - p[0]) * (b - p[c])) / d, v = ((q[0] - p[0]) * (b - p[c]) - (a - p[0]) * (q[c] - p[c])) / d; if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) best = Math.max(best, p[axis] + u * (q[axis] - p[axis]) + v * (r[axis] - p[axis])); }
    return best; }; };
  // A lit number out of straight bars. lay puts one bar: middle across, middle down, width, height.
  const digit = (list, lay, x, y, w, h, thick, n) => { for (const c of ON[n]) { const [a, b, flat] = SEGMENTS[+c]; list.push(lay(x + a * (w - thick[0]), y + b * (h - thick[1]), flat ? w - thick[0] : thick[0], flat ? thick[1] : h / 2 - thick[1])); } };
  // A profile of [height, radius] spun round w of a frame.
  const spin = (profile, seg, place = p => p, options) => lathe(profile, seg, options).map(p => place([p[1], p[2], p[0]]));
  // A printed picture. s runs to the right of somebody who looks at it, so against u.
  const card = (name, w, h, place) => {
    const at = (s, t) => inside(true, name, s, t), c = [[0, 0], [1, 0], [1, 1], [0, 1]];
    return new Shape().quad(...c.map(([s, t]) => [w * (.5 - s), h * (.5 - t), 0]), ...c.map(([s, t]) => at(s, t))).facing([0, 0, 1]).map(place);
  };
  // A sticker or a small plate: the picture on top, its edge in the colour of the border. It stands t off the surface, so nothing flickers.
  const sticker = (name, w, h, place, t = .0020) => {
    const s = card(name, w, h, by(0, 0, t)), c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * w / 2, b * h / 2]), uv = inside(true, name, .01, .02);
    c.forEach((p, i) => { const q = c[(i + 1) % 4]; s.add(new Shape().quad([...p, 0], [...q, 0], [...q, t], [...p, t], uv, uv, uv, uv).facing([p[0] + q[0], p[1] + q[1], 0])); });
    return s.map(place);
  };
  // The same for both sides of the car: the right one is turned round first, so its words are not a mirror image.
  const stickers = (name, w, h, place) => [sticker(name, w, h, place), sticker(name, w, h, chain(p => [-p[0], p[1], p[2]], place, mirror))];
  const face = (name, r, n, place) => {
    const at = ([u, v]) => inside(true, name, .5 - u / r * .47, .5 - v / r * .47), s = new Shape(), o = circle(r, n);
    o.forEach((p, i) => { const q = o[(i + 1) % n]; s.tri([0, 0, 0], [...p, 0], [...q, 0], at([0, 0]), at(p), at(q)); });
    return s.facing([0, 0, 1]).map(place);
  };

  // Suede is a small picture that repeats. The sheet holds other pictures next to it, so every triangle is cut
  // along the borders of the tiles. `to` gives the place on the cloth in metres; it also gets the middle of the triangle.
  const CLOTH = .20;
  const cut = (poly, k, v, side) => poly.flatMap((p, i) => {
    const q = poly[(i + 1) % poly.length], a = (p[k] - v) * side, b = (q[k] - v) * side, out = a >= 0 ? [p] : [];
    if (a > 0 && b < 0 || a < 0 && b > 0) out.push(mix(p, q, a / (a - b)));
    return out;
  });
  function suede(shape, to) {
    const out = new Shape();
    for (const [a, b, c] of (Array.isArray(shape) ? new Shape().add(shape) : shape).t) {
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
  // From far away the threads of the carbon are too small to see, so the plain dark gloss does the job.
  const carbon = (name, shape, detail, extra) => detail === 'far' ? piece(name, shape, 'shell', extra) : piece(name, woven(shape, true), 'paint', extra);
  // Bone leather with fine holes, as a skin over rows of points. The holes repeat every few pixels, so each field of the net
  // may take any part of the picture as long as it is moved by whole repeats: the rows run on without a seam.
  function leather(net) {
    const { metres, cols, rows } = HIDE, s = new Shape(), fit = (l, n) => { const k = Math.round((n - Math.min(...l) - Math.max(...l)) / 2); return l.map(v => clamp((v + k) / n, 0, 1)); };
    const sums = l => { let t = 0; return l.map((p, i) => t += i ? len(sub(p, l[i - 1])) / metres : 0); }, across = net.map(sums), down = sums(net.map(r => r[1]));
    for (let i = 0; i < net.length - 1; i++) for (let j = 0; j < net[0].length - 1; j++) {
      const q = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]], u = fit(q.map(([a, b]) => across[a][b]), cols), v = fit(q.map(([a]) => down[a]), rows);
      s.quad(...q.map(([a, b]) => net[a][b]), ...u.map((x, k) => inside(true, 'hide', x, v[k])));
    }
    return s;
  }

  // Sewing thread: short flat stitches a little above the surface. up gives the way out of the surface.
  function stitches(points, up, { pitch = .0085, length = .0056, width = .0016, lift = .0014 } = {}) {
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
  // A belt: a flat ribbon with the woven picture. up is the way out of its upper side.
  function webbing(points, up, width, fine = true) {
    const way = typeof up === 'function' ? up : () => up, tile = width * 96 / 54, at = (s, t) => inside(true, 'strap', s, (7 + 96 * t) / 110);
    const total = points.slice(1).reduce((l, p, i) => l + len(sub(p, points[i])), 0), per = fine ? 5 : 2, n = Math.max(1, Math.round(total / tile * per)), rows = [];
    for (let i = 0, k = 1, gone = 0; i <= n; i++) {
      const d = total * i / n; while (k < points.length - 1 && gone + len(sub(points[k], points[k - 1])) < d) gone += len(sub(points[k], points[k++ - 1]));
      const l = len(sub(points[k], points[k - 1])), f = clamp((d - gone) / l, 0, 1), p = mix(points[k - 1], points[k], f), u = unit(way(p, k - 1 + f)), side = mul(unit(cross(u, sub(points[k], points[k - 1]))), width / 2);
      rows.push([p, u, side]);
    }
    const s = new Shape();
    rows.slice(1).forEach(([q, v, m], i) => {
      const [p, u, l] = rows[i], t = [i % per / per, i % per / per + 1 / per], a = [sub(p, l), add(p, l), add(q, m), sub(q, m)], low = a.map((c, j) => sub(c, mul(j < 2 ? u : v, .0017))), w = [at(0, t[0]), at(1, t[0]), at(1, t[1]), at(0, t[1])];
      s.add(new Shape().quad(...a, ...w).facing(u), new Shape().quad(...low, ...w).facing(mul(u, -1)));
      for (const [j, k, d] of [[1, 2, l], [3, 0, mul(l, -1)]]) s.add(new Shape().quad(a[j], a[k], low[k], low[j], w[j], w[k], w[k], w[j]).facing(d));
    });
    return s;
  }

  // A plate with one opening. Outline and opening are cut by the same rays from the middle of the opening,
  // so the metal between them is a clean ring and light comes through.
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
  // The frame of a printed plate. The picture itself closes the opening, so there is no second face behind it.
  const surround = (w, h, more, r, depth, place, corner, bevel = 0, up = 0) => {
    const q = [[-w / 2, up - h / 2], [w / 2, up - h / 2], [w / 2, up + h / 2], [-w / 2, up + h / 2]];
    return holed(roundRect(w + 2 * more, h + 2 * more + 2 * Math.abs(up), r, corner), q, depth, place, bevel);
  };
  // A plate full of round holes, made of equal squares. The squares share their edges, so nothing shows between them.
  function drilled(w, h, nx, ny, r, depth, place, seg = 8) {
    const s = new Shape(), a = w / nx, b = h / ny, square = [[-a / 2, -b / 2], [a / 2, -b / 2], [a / 2, b / 2], [-a / 2, b / 2]], hole = circle(r, seg, Math.PI / seg);
    const angles = [...square, ...hole].map(p => Math.atan2(p[1], p[0])).sort((p, q) => p - q).filter((p, i, l) => !i || p - l[i - 1] > 1e-4), O = angles.map(q => reach(square, [0, 0], q)), I = angles.map(q => reach(hole, [0, 0], q)), n = angles.length;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const at = ([x, y], z) => [x + (i - (nx - 1) / 2) * a, y + (j - (ny - 1) / 2) * b, z], c = at([0, 0], 0);
      for (let k = 0; k < n; k++) {
        const m = (k + 1) % n; s.quad(at(O[k], depth), at(O[m], depth), at(I[m], depth), at(I[k], depth));
        s.add(new Shape().quad(at(I[k], depth), at(I[m], depth), at(I[m], 0), at(I[k], 0)).facing(sub(c, at(I[k], 0))));
      }
    }
    s.add(loft([0, depth].map(z => [[-w / 2, -h / 2, z], [w / 2, -h / 2, z], [w / 2, h / 2, z], [-w / 2, h / 2, z]]), { caps: false }));
    return s.map(place);
  }
  // Cap screws on washers. Heads and washers have two finishes, so each goes to its own list.
  function screws(name, detail, head = 'steel', washer = 'copper') {
    const heads = [], washers = [], near = detail === 'near', n = near ? 7 : 5;
    return {
      add(place, r = .0032, plain = false) {
        if (detail === 'far') return;
        const z = plain ? 0 : r * .38, h = z + r * .85;
        if (!plain) washers.push(spin([[-.0008, r * 1.8], [z, r * 1.7], [z, near ? r * .8 : 0]], n + 2, place));
        heads.push(spin(near ? [[z - .0003, r], [h - r * .12, r * .97], [h, r * .55], [z + r * .3, r * .48], [z + r * .3, 0]] : [[z, r], [h, r * .9], [h, 0]], n, place));
      },
      pieces: () => heads.length ? [piece(name + '_SCREWS', heads, head), ...washers.length ? [piece(name + '_WASHERS', washers, washer)] : []] : []
    };
  }
  // The blade of the design as an outline in a box of 1 by 1: it climbs to the right of the viewer and falls steeply.
  const BLADE = [[-.50, -.44, .10], [.36, -.50, .10], [.50, .12, .10], [.41, .50, .07], [-.46, -.02, .12]];
  const blade = (w, h, n = 3, flip = 1) => ccw(rounded(BLADE.map(([x, y, r]) => [-x * w * flip, y * h, r * Math.min(w, h)]), n));
  // Three wave crests, our mark, as thin solid plates one above the other.
  const CREST = [[0, 0], [.62, 1], [.74, .45], [1, .25], [.72, -.12], [.58, .40]];
  const crests = (size, thick, place) => range(3, i => plate(CREST.map(([x, y]) => [-size * (.82 * x - .42 - .05 * i), size * (.34 * y + .14 - .24 * i)]), thick, { place, back: false }));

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
    [.015, .784], [.06, .808], [.12, .820], [.19, .824], [.29, .826], [.40, .826], [.52, .820], [.615, .787], [.655, .742], [.672, .690]];
  const sill = [[-.124, .499], [-.112, .515], [-.10, .5196], [.12, .5196], [.135, .530], [.15, .56], [.175, .585], [.22, .597],
    [.35, .600], [.50, .605], [.58, .617], [.64, .650], [.672, .689]];
  const consoleY = z => along([[-.52, .530], [-.36, .5205], [-.30, .507], [-.22, .494], [-.10, .478], [0, .468], [.08, .464], [.50, .462]], z)[0];
  // The front of the passenger's side leans back. x and y are places in the car.
  const padFace = (x, y) => facing([x, y, -.5185 + .336 * (.72 - y)], [0, .319, .948]);

  function dashboard(detail) {
    const out = [], near = detail === 'near', far = detail === 'far', seg = pick(detail, 28, 18, 10);
    const threads = [], grooves = [], leads = [], cables = [], cowl = { vents: [], beds: [], trim: [], vanes: [] }, fix = screws('DASH', detail);
    // The soft shell. Column by column from the windscreen backwards and down. The last column is the edge
    // of the console, where the shell of the hood begins with the same points, so that the light runs on.
    const front = [[.775, -.805], [.808, -.765], [.817, -.70], [.821, -.64], [.818, -.59], [.808, -.556], [.795, -.540], [.778, -.538], [.72, -.5185], [.665, -.500],
      [.645, -.478], [.620, -.470], [.600, -.484], [.588, -.512], [.50, -.512], [.42, -.53], [.40, -.60]];
    const edge = [[.070, .775, -.805], [.065, .808, -.765], [.058, .817, -.70], [.048, .826, -.64], [.032, .815, -.588], ...right.slice(0, 1), ...right.slice(1, 9), right[9], [-.127, .47, -.318], [-.130, .395, -.345]];
    const plain = (x, drop = 0) => front.map(([y, z]) => [x, y - drop, z - drop]);
    const side = [plain(-.70, .028), plain(-.665, .006), ...[-.52, -.36, -.24, -.155].map(x => plain(x)), ...[.38, .74].map(f => plain(-.155).map((p, i) => mix(p, edge[i], f))), edge];
    const feet = [.070, .10, .15, .21, .30, .40, .51, .60, .66, .70];
    const hood = hoodLip.map(([x, y, z], i) => i ? [[feet[i], .775 - .020 * smooth(.6, .7, feet[i]), -.805], [feet[i], .806 - .020 * smooth(.6, .7, feet[i]), -.765], [lerp(feet[i], x, .15), .816 - .008 * smooth(.6, .7, feet[i]), -.70],
      [lerp(feet[i], x, .45), .816 + (y - .816) * .47, -.64], [lerp(feet[i], x, .8), .816 + (y - .816) * .93, -.59], [x, y, z]] : edge.slice(0, 6));
    const nr = pick(detail, 3, 2, 1), nc = pick(detail, 3, 3, 1), overTop = p => [p[0], p[2] - p[1]];
    const shell = net(side, nr, nc), cover = net([...hood], nr, nc);
    // Both nets are smoothed on their own. The shared column takes the points of the longer one.
    cover[0] = shell.at(-1).slice(0, cover[0].length);
    out.push(piece('DASH_PAD', suede([sheet(shell, { out: [0, .7, .7] }), sheet(cover, { out: [0, 1, .3] })], overTop), 'suede', { crease: 55 }));
    // The padded roll along the hood, down the console and back to the tunnel.
    const path = curve([...hoodLip.slice().reverse(), ...right.slice(1), ...rail], pick(detail, 3, 2, 1));
    out.push(piece('DASH_ROLL', suede(tube(path, .0105, { seg: pick(detail, 10, 6, 4), up: [.25, .3, 1] }), p => [p[0] - p[2], p[1]]), 'suede', { crease: 60 }));
    if (near) {
      // Two rows of thread on the roll always lie on the side that the driver sees.
      const way = (p, i) => { const d = unit(sub(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)])), e = sub(EYE, p); return unit(sub(e, mul(d, dot(e, d)))); };
      for (const s of [-.40, .40]) threads.push(stitches(path.map((p, i) => { const d = unit(sub(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)])), w = way(p, i); return add(p, mul(unit(add(w, mul(cross(d, w), s))), .0094)); }), way));
      grooves.push(tube(path.map((p, i) => add(p, mul(way(p, i), .0099))), .0010, { seg: 4 }));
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
    // Between that strip and the pad: a suede panel with outlets for the air of the windscreen, and a seam along its foot.
    if (!far) {
      const yOver = [over(sheet(shell), 1), over(sheet(cover), 1)], zFoot = x => along(foot0, Math.abs(x))[0] + .009, high = (x, z) => { const y = Math.max(yOver[0](x, z), yOver[1](x, z)); return y > 0 ? y : .770; }, deep = x => lerp(.032, .011, smooth(.44, .61, Math.abs(x))); // at both ends the strip is narrow, there the pad falls away soon
      const ends = range(near ? 45 : 19, (i, n) => lerp(-.655, .655, i / (n - 1))), row = x => { const z = zFoot(x), low = [x, high(x, z + deep(x)) - lerp(.0015, .0080, smooth(.46, .60, x)), z + deep(x)], top = [x, .8690, z]; return [low, add(mix(low, top, .33), [0, .0010, .0022]), add(mix(low, top, .67), [0, .0010, .0022]), top]; }, skin = ends.map(row);
      out.push(piece('COWL_PANEL', suede(sheet(skin, { out: [0, .3, 1] }), p => [p[0], p[1] - p[2]]), 'suede', { crease: 60 }));
      if (near) {
        const onCowl = (x, t) => { const r = row(x), i = Math.min(2, Math.floor(t * 3)); return mix(r[i], r[i + 1], t * 3 - i); }, cowlOut = x => { const a = sub(onCowl(x + .004, .5), onCowl(x - .004, .5)), b = sub(onCowl(x, .6), onCowl(x, .4)), n = unit(cross(a, b)); return n[2] < 0 ? mul(n, -1) : n; };
        for (const t of [.13, .22]) threads.push(stitches(range(110, i => onCowl(lerp(-.648, .165, i / 109), t)), p => cowlOut(p[0]), { lift: .0016 }));
        grooves.push(tube(range(40, i => onCowl(lerp(-.648, .165, i / 39), .175)), .0011, { seg: 4 }));
        for (const x of [-.095, -.290, -.485]) {
          const n = cowlOut(x), at = along2(add(onCowl(x, .615), mul(n, .0026)), n, sub(onCowl(x + .06, .6), onCowl(x - .06, .6))), o = blade(.158, .0215, 3), ring = (k, d) => inset(o, k).map(([u, v]) => at([u, v, d]));
          cowl.vents.push(loft([ring(-.0040, -.0060), ring(-.0034, .0022), ring(-.0018, .0036), ring(0, .0030), ring(.0010, -.0010)], { caps: false })); cowl.beds.push(plate(inset(o, .0006), .0008, { place: chain(by(0, 0, -.0016), at), back: false }));
          cowl.trim.push(tube(inset(o, -.0036).map(([u, v]) => at([u, v, .0030])), .0007, { closed: true, seg: 3 }));
          const inner = inset(o, .0008); for (let i = 0; i < 15; i++) { // slanted blades from edge to edge
            const u = lerp(-.070, .070, i / 14), at0 = v => u - (v) * .45, hit = inner.flatMap((p, k) => { const q = inner[(k + 1) % inner.length], a = p[0] - at0(p[1]), b = q[0] - at0(q[1]); return (a > 0) !== (b > 0) ? [mix(p, q, a / (a - b))] : []; }); if (hit.length < 2) continue;
            const [a, b] = [hit[0], hit[1]], d = unit([b[0] - a[0], b[1] - a[1], 0]), l = Math.hypot(b[0] - a[0], b[1] - a[1]); cowl.vanes.push(box(l, .0034, .0011, { place: chain(turn('x', 58), frame([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, .0008], d, [-d[1], d[0], 0], [0, 0, 1]), at) }));
          }
        }
      }
    }
    // The hard inner side of the hood runs from the lip back to the panel.
    const lip = curve(hoodLip, pick(detail, 4, 2, 1)), brow = lip.map(([x, y, z]) => {
      const top = onPanel(x, along(ceiling, x)[0]);
      return [[x, y - .003, z], mix([x, y - .010, z], top, .4), top];
    });
    out.push(piece('DRIVER_BINNACLE', suede(sheet(brow, { out: [0, -1, .2] }), p => [p[0], p[2]]), 'suede'));
    const xs = [...range(9, i => lerp(-.124, -.098, i / 8)), ...range(pick(detail, 34, 16, 6), (i, n) => lerp(-.085, .60, i / (n - 1))), .62, .64, .655, .665, .672];
    const steps = pick(detail, 8, 6, 2);
    out.push(carbon('GAUGE_FACE', sheet(xs.map(x => range(steps + 1, i => onPanel(x, lerp(along(sill, x)[0], along(ceiling, x)[0], i / steps)))), { out: [0, 0, 1] }), detail));
    // Below the panel the dash goes back to the firewall, so nobody looks behind it.
    const under = xs.filter(x => x > .13).map(x => { const p = onPanel(x, along(sill, x)[0]); return [p, add(p, [0, -.012, -.012]), [p[0], .585, -.70]]; });
    out.push(piece('DASH_UNDERSIDE', sheet(under, { out: [0, -1, .3] }), 'dark'));
    for (const [x, y] of [[.150, .612], [.165, .806], [.505, .800], [.648, .668], [.500, .622], [.250, .612], [.390, .614]]) fix.add(mounted(x, y, 0, .006), .0030);

    // ---- dials: a deep black tube, a bone face, a copper needle and a thin ring that lights the face at night ----
    const tubes = [], lips = [], faces = [], needles = [], caps = [], tips = [], halos = [];
    const dial = (name, place, r, angle, { deep = 1, copper = false, wall = .0105 } = {}) => {
      const d = .0145 * deep;
      tubes.push(spin([[-.014, r + wall], [d * .55, r + wall * .93], [d * .93, r + .0055 + (wall - .0055) * .46], [d, r + .0055], [d * .93, r + .0036], [.0024, r - .0002]], seg, place));
      if (copper) lips.push(spin([[d * .97, r + .0072], [d + .0012, r + .0066], [d + .0014, r + .0052], [d * .97, r + .0044]], seg, place));
      faces.push(face(name, r * 1.01, pick(detail, 32, 18, 10), chain(by(0, 0, .0018), place)));
      if (far) return;
      halos.push(spin([[.0021, r], [.0034, r - .0004], [.0030, r - .0016]], seg, place));
      const w = r * .034, long = [[-w * .22, r * .84], [w * .22, r * .84], [w * .8, 0], [w, -r * .26], [-w, -r * .26], [-w * .8, 0]];
      needles.push(plate(long, .0013, { bevel: near ? .0004 : 0, place: chain(turn('z', -angle), p => [-p[0], p[1], p[2]], by(0, 0, .0052), place) }));
      caps.push(spin([[.0018, r * .15], [.0074, r * .145], [.0084, r * .11], [.0084, r * .05]], pick(detail, 18, 10, 6), place));
      tips.push(spin([[.0083, r * .056], [.0090, r * .046], [.0090, 0]], pick(detail, 10, 6, 6), place));
    };
    // All of them tell the same moment: the car stands, the engine idles at 1000 and is warm, so the pipe has no pressure.
    dial('water', mounted(.4465, .7165, .45, .050), .0375, 27, { deep: .9 });
    dial('tacho', mounted(.334, .7475, .45, .064), .0520, -101, { copper: true });
    dial('speed', mounted(.2215, .7165, .45, .050), .0375, -130, { deep: .9 });
    // Two more in a pod of their own beside the hood. It grows out of the passenger's front and looks to the driver,
    // and it ends below the edge of the dash, so the road stays free.
    const foot = padFace(-.214, .7345), centre = foot([0, 0, .040]), aim = facing(centre, mix([0, .319, .948], unit(sub(EYE, centre)), .62));
    const pill = (R, d = .0415) => roundRect(2 * (d + R), 2 * R, R - 1e-4, pick(detail, 9, 5, 2)), ring = (place, R, w, d) => pill(R, d).map(([u, v]) => place([u, v, w]));
    out.push(piece('GAUGE_POD', loft([ring(foot, .054, -.006, .047), ring(foot, .0475, .001, .044), ring(foot, .0445, .010), ring(aim, .0425, -.012), ring(aim, .0420, .006), ring(aim, .0408, .0095), ring(aim, .0385, .0105), ring(aim, .0365, .0085), ring(aim, .0360, -.002)], { caps: [false, true] }), 'lead', { crease: 50 }));
    dial('boost', chain(by(-.0415, 0, -.001), aim), .0315, -96, { deep: .55, wall: .0062 });
    dial('oil', chain(by(.0415, 0, -.001), aim), .0315, -58, { deep: .55, wall: .0062 });
    if (near) for (const v of [-.032, .032]) fix.add(chain(by(0, v, .0098), aim), .0019, true); // the dials fill the ends of the pod, there is no face for a screw
    lips.push(tube(ring(aim, .0412, .0092), .0010, { closed: true, seg: 4 }));

    // ---- the slim display on the column. What shines is solid and lies on the printed glass ----
    const slim = (u, v, w) => chain(by(u, v, w), onColumn), W = .118, H = .0241, glass = slim(0, .0690, -.1114);
    const hard = [], dark = [], soft = [], metal = [], copper = [], printed = [], warm = [], bars = [], lens = [[], [], []];
    const shell0 = slim(0, .0720, -.1280); hard.push(surround(W, H, .0055, .0065, .0166, shell0, near ? 5 : 2, near ? .0010 : 0, -.0030), panel(W + .011, H + .017, .0065, .0020, shell0, 0, near ? 5 : 2));
    out.push(piece('COLUMN_DISPLAY', card('display', W, H, glass), 'paint'));
    if (!far) {
      const lay = (s, t, w, h) => new Shape().quad(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [W * (.5 - s - a * w / 2), H * (.5 - t - b * h / 2), .0018])).facing([0, 0, 1]).map(glass);
      const D = DISPLAY, step = (D.to - D.from) / D.bars, lit = 3;
      for (let i = 0; i < lit; i++) (i < 15 ? warm : bars).push(lay(D.from + (i + .5) * step, (D.top + D.foot) / 2, step * .68, D.foot - D.top));
      const [gs, gt, gw, gh] = D.gear, thick = .22; // the gear: N, two posts and a slanted bar
      for (const k of [-.5, .5]) warm.push(lay(gs + k * gw * (1 - thick), gt, gw * thick, gh));
      const flat = (s, t) => glass([W * (.5 - s), H * (.5 - t), .0018]), g0 = gs - gw * .5, g1 = gs + gw * .5; warm.push(new Shape().quad(flat(g0 + gw * .16, gt - gh / 2), flat(g0 + gw * .40, gt - gh / 2), flat(g1 - gw * .16, gt + gh / 2), flat(g1 - gw * .40, gt + gh / 2)).facing(sub(glass([0, 0, 1]), glass([0, 0, 0]))));
      const [dw, dh, dt] = D.digit; for (const [name, list] of Object.entries(D.numbers)) for (const [x, n] of list) digit(name === 'lap' ? bars : warm, lay, x, dt, dw, dh, [.0078, .040], n);
      for (const [x, y] of D.dots) bars.push(lay(x, y, .0085, .042));
      range(7, i => lens[i < 3 ? 0 : i < 5 ? 1 : 2].push(spin([[-.001, .0027], [.0010, .0024], [.0018, .0013], [.0019, 0]], near ? 10 : 6, slim((3 - i) * .0125, .0852, -.1120)))); // lamps that say when to shift: dark while the engine idles
      for (const s of [-1, 1]) {
        metal.push(tube([onColumn([s * .038, .034, -.150]), onColumn([s * .038, .052, -.146]), onColumn([s * .038, .060, -.126])], 1, { section: [[-.008, -.0012], [.008, -.0012], [.008, .0012], [-.008, .0012]], up: [0, 1, .2] }));
        copper.push(spin([[-.001, .0032], [.0014, .0030], [.0018, .0022], [.0018, 0]], near ? 12 : 6, slim(s * .0560, .0852, -.1120)));
      }
    }

    // ---- the console ----
    const vents = [], vanes = [], beds = [], bone = [], guards = [];
    // An air vent in the shape of the blade: a raised frame, a dark hollow and tilted vanes that end at the frame.
    const airBlade = (place, w, h, flip = 1, n = 4) => {
      const o = blade(w, h, pick(detail, 5, 3, 1), flip), row = (k, d) => inset(o, k).map(([u, v]) => place([u, v, d]));
      vents.push(loft([row(-.0045, -.003), row(-.004, .0060), row(-.0025, .0085), row(-.0005, .0090), row(.0008, .0075), row(.0012, .0012)], { caps: [false, false] }));
      beds.push(plate(inset(o, .0008), .0024, { place, back: false }));
      if (far) return;
      const inner = inset(o, .0010), [lo, hi] = [Math.min(...inner.map(p => p[1])), Math.max(...inner.map(p => p[1]))];
      for (let i = 0; i < n; i++) {
        const v = lerp(lo, hi, (i + .62) / (n + .25)), cross = inner.flatMap((p, k) => { const q = inner[(k + 1) % inner.length]; return (p[1] > v) !== (q[1] > v) ? [p[0] + (v - p[1]) * (q[0] - p[0]) / (q[1] - p[1])] : []; }), a = Math.min(...cross), b = Math.max(...cross);
        const tilt = chain(turn('x', 28), by((a + b) / 2, v, .0046), place); vanes.push(box(b - a, h * .17, .0018, { place: tilt })); if (near) metal.push(box(b - a - .001, .0011, .0011, { place: chain(by(0, h * .085, .0006), tilt) }));
      }
      const mid = (hi + lo) / 2; vanes.push(box(.0040, h * .26, .0062, { bevel: near ? .001 : 0, place: chain(by(0, mid - h * .06, .0060), place) }));
      if (near) { copper.push(tube(inset(o, -.0021).map(([u, v]) => place([u, v, .0089])), .0007, { closed: true, seg: 3 })); const e = o.reduce((m, p) => p[0] * flip < m[0] * flip ? p : m); copper.push(spin([[-.0030, .0050], [-.0022, .0058], [.0022, .0058], [.0030, .0050]], 14, chain(turn('y', 90), by(e[0] * .80, (lo + hi) / 2 * .5 + e[1] * .5, .0048), place))); }
    };
    airBlade(at(.052, .072), .108, .046);
    airBlade(mounted(.612, .714, .30, .034), .086, .044, -1);
    airBlade(chain(by(0, 0, .002), padFace(-.608, .7215)), .076, .054);

    // The switch plate: carbon behind, a printed satin plate on it, four guarded switches, six plain ones and the starter.
    const Pw = .162, Ph = .1066, deck = at(.004, -.0715), spotOn = (s, t) => chain(by(Pw * (.5 - s), Ph * (.5 - t), .0062), deck);
    hard.push(surround(Pw, Ph, .0036, .0085, .0062, deck, near ? 4 : 1, near ? .0010 : 0));
    printed.push(card('panel', Pw, Ph, chain(by(0, 0, .0062), deck)));
    if (!far) {
      const nut = near ? 6 : 4, round = pick(detail, 12, 7, 6);
      const toggle = (place, up, tip) => {
        metal.push(spin([[-.0004, .0064], [.0022, .0064], [.0028, .0054], [.0028, .0036]], 6, place), spin([[.0028, .0040], [.0062, .0038], [.0066, .0030], [.0052, .0018]], round, place));
        const stick = chain(turn('x', up ? -17 : 17), by(0, 0, .0045), place);
        metal.push(spin([[0, .0016], [.0130, .0023]], round, stick)); tip.push(spin([[.0130, .0025], [.0190, .0030], [.0212, .0024], [.0218, 0]], round, stick));
      };
      // The guard is a bent cover on a hinge. Open, it stands up behind the lever.
      const guard = (place, open) => {
        const profile = [[-.0175, .0030], [-.0165, .0135], [-.0040, .0230], [.0100, .0230], [.0190, .0150], [.0190, .0050]], wall = .0012, half = .0092;
        const swing = open ? chain(p => [p[0], p[1] + .0185, p[2] - .003], turn('x', 105), p => [p[0], p[1] - .0185, p[2] + .003]) : p => p;
        const put = chain(p => [p[0], -p[1], p[2]], swing, p => [p[0], -p[1], p[2]], place), rowAt = u => profile.map(([v, w]) => put([u, v, w]));
        const skin = sheet([rowAt(-half), rowAt(half)]).facing(p => sub(p, put([0, 0, .004]))); guards.push(skin, new Shape().add(skin).map(p => p).flip());
        for (const s of [-1, 1]) for (const f of [half, half - wall]) guards.push(plate(profile, wall, { place: p => put([s * (half - wall + p[2] * 1), p[0], p[1]]) }));
        metal.push(tube([place([-.0105, .0185, .003]), place([.0105, .0185, .003])], .0016, { seg: nut }));
      };
      PANEL.guards.forEach(([s, t], i) => { const place = spotOn(s, t), open = i === 1 || i === 3; hard.push(panel(.0230, .0420, .002, .0026, chain(by(0, 0, -.0004), place), .0006, 1)); if (open) toggle(chain(by(0, 0, .0022), place), true, bone); guard(place, open); });
      PANEL.toggles.forEach(([s, t], i) => toggle(spotOn(s, t), i % 3 !== 1, i === 5 ? guards : bone));
      const start = spotOn(...PANEL.start);
      copper.push(spin([[-.0006, .0136], [.0042, .0134], [.0058, .0124], [.0058, .0106], [.0030, .0100]], pick(detail, 26, 14, 8), start));
      bars.push(spin([[.0030, .0101], [.0040, .0092], [.0036, .0086]], pick(detail, 26, 14, 8), start));
      hard.push(spin([[.0020, .0088], [.0072, .0086], [.0082, .0074], [.0076, .0050], [.0074, 0]], pick(detail, 24, 12, 8), start));
      for (const [s, t] of [[.018, .025], [.982, .025], [.018, .975], [.982, .975]]) fix.add(spotOn(s, t), .0023, true);

      // Over it the knob for the brake balance and the main switch with its key.
      const bias = at(-.0165, .0185), cutoff = at(.0375, .0185), R = .0215;
      hard.push(spin([[-.004, R + .0024], [.0032, R + .0020], [.0042, R + .0004], [.0020, R - .0004]], pick(detail, 30, 16, 8), bias), spin([[-.004, .0186], [.0032, .0182], [.0040, .0168], [.0020, .0162]], pick(detail, 26, 14, 8), cutoff));
      printed.push(face('bias', R, pick(detail, 30, 16, 8), chain(by(0, 0, .0026), bias)), face('cut', .0166, pick(detail, 26, 14, 8), chain(by(0, 0, .0026), cutoff)));
      const grip = n => range(n * 2, i => { const a = i / n / 2 * TAU, r = i % 2 ? .0106 : .0118; return [r * Math.cos(a), r * Math.sin(a)]; });
      copper.push(plate(grip(near ? 14 : 6), .0125, { bevel: .0012, place: chain(by(0, 0, .0030), bias) })); hard.push(spin([[.0168, .0080], [.0177, .0072], [.0177, 0]], round, bias));
      bone.push(box(.0016, .0080, .0008, { place: chain(by(0, .0058, .0181), turn('z', 34), bias) }));
      metal.push(spin([[.0024, .0072], [.0062, .0070], [.0070, .0060], [.0070, 0]], round, cutoff));
      guards.push(plate(rounded([[-.0046, -.0130, .003], [.0046, -.0130, .003], [.0030, .0010, .002], [.0030, .0120, .002], [-.0030, .0120, .002], [-.0030, .0010, .002]], near ? 3 : 1), .0060, { bevel: .001, place: chain(by(0, 0, .0070), turn('z', 78), cutoff) }));
      printed.push(sticker('spark', .0225, .0150, at(.0790, .0190)), sticker('yard', .0460, .0145, at(.0060, -.1385)));

      // Three keys for the display at the left of the wheel.
      const keys = mounted(.5400, .6560, .35, .034);
      hard.push(surround(.0565, .0468, .0022, .005, .0056, keys, 3, near ? .0008 : 0)); printed.push(card('left', .0565, .0468, chain(by(0, 0, .0056), keys)));
      [[.193, copper], [.5, bone], [.807, hard]].forEach(([s, list]) => { const k = chain(by(.0565 * (.5 - s), .0010, .0056), keys); metal.push(spin([[-.0004, .0074], [.0026, .0072], [.0032, .0062], [.0018, .0058]], round, k)); list.push(spin([[.0010, .0057], [.0046, .0055], [.0054, .0046], [.0050, 0]], round, k)); });
    }

    if (near) {
      // What the driver has to keep in mind: the limits of the engine on a plate, a note by hand on a strip of tape, three waves at the end of the panel.
      const plateAt = mounted(.1480, .7480, .25, .026); printed.push(sticker('limits', .0500, .0247, plateAt, .0016)); for (const u of [-.0232, .0232]) fix.add(chain(by(u, .0101, .0016), plateAt), .0013, true);
      printed.push(sticker('tape', .0700, .0077, chain(turn('z', -3), mounted(.2050, .6290, 0, .030)), .0006));
      const wave0 = mounted(.5480, .7760, 0, .034); range(5, i => [bone, copper, metal, copper, bone][i].push(plate(ccw(CREST.map(([x, y]) => [(.0290 - i * .0140) - x * (.0110 + i * .0006), (y - .4) * (.0070 + i * .0011)])), .0012, { place: wave0, back: false })));
      // Two warning lamps in copper rings beside them. They are dark: nothing is wrong.
      for (const [x, y, tone] of [[.4880, .6420, 1], [.4670, .6400, 2]]) { const q = mounted(x, y, .3, .010); copper.push(spin([[-.0010, .0082], [.0028, .0080], [.0036, .0070], [.0030, .0058]], 16, q)); lens[tone].push(spin([[.0020, .0058], [.0042, .0050], [.0056, .0030], [.0060, 0]], 14, q)); }
      // The radio stands in a holder between the hood and the two dials: a hand set with a short aerial and a cable in a spiral.
      const zOver = over(sheet(shell), 2), mid = [-.0855, .7400], z0 = Math.max(...[-.026, 0, .026].flatMap(a => [-.040, 0, .036].map(b => zOver(mid[0] + a, mid[1] + b) + b * .336))), foot1 = [mid[0], mid[1], z0], out1 = unit(mix([0, .319, .948], unit(sub(EYE, foot1)), .45)), set = chain(turn('z', -9), facing(add(foot1, mul(out1, .0060)), out1)), bw = .0480, bh = .0820;
      metal.push(plate(rounded([[-.0190, -.0440, .004], [.0190, -.0440, .004], [.0190, .0100, .004], [-.0190, .0100, .004]], 3), .0120, { place: chain(by(0, 0, -.0130), set) }));
      for (const u of [-1, 1]) metal.push(box(.0022, .0240, .0230, { bevel: .0006, place: chain(by(u * (bw / 2 + .0012), -.0270, .0100), set) })); metal.push(box(bw + .0046, .0024, .0230, { bevel: .0006, place: chain(by(0, -bh / 2 - .0014, .0100), set) }));
      leads.push(block(bw, bh, .0230, chain(by(0, 0, .0125), set), .0050, 2)); hard.push(surround(.0400, .0470, .0014, .0040, .0016, chain(by(0, -.0110, .0236), set), 3, .0006)); printed.push(card('radio', .0400, .0470, chain(by(0, -.0110, .0252), set)));
      const lay = (x, y, w, h) => new Shape().quad(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [.0400 * (.5 - x - a * w / 2), .0470 * (.5 - y - b * h / 2) - .0110, .0258])).facing([0, 0, 1]).map(set);
      digit(warm, lay, .500, .300, .110, .180, [.026, .024], 0); digit(warm, lay, .650, .300, .110, .180, [.026, .024], 7); for (const i of [0, 1, 2]) bars.push(lay(.780 + i * .040, .370 - i * .020, .022, .040 + i * .040));
      for (const [u, list] of [[-.0130, copper], [0, bone], [.0130, hard]]) list.push(panel(.0100, .0056, .0020, .0030, chain(by(u, .0205, .0230), set), .0010, 2));
      copper.push(plate(range(28, i => { const a = i * Math.PI / 14, r = i % 2 ? .0060 : .0068; return [r * Math.cos(a), r * Math.sin(a)]; }), .0100, { bevel: .0010, place: p => set([p[0] - .0120, .0405 + p[2], .0120 - p[1]]) }));
      hard.push(spin([[.0400, .0062], [.0480, .0058], [.0510, .0044], [.0760, .0036], [.0780, .0028], [.0780, 0]], 10, p => set([p[0] + .0125, p[2], .0120 - p[1]]))); copper.push(spin([[.0485, .0060], [.0510, .0060]], 10, p => set([p[0] + .0125, p[2], .0120 - p[1]])));
      copper.push(box(.0030, .0220, .0100, { bevel: .0012, place: chain(by(bw / 2 + .0008, .0080, .0125), set) })); // the key to talk
      const plug = set([-.0130, -bh / 2 - .0040, .0130]), goal = [-.1330, .6420, z0 + .0420], sag = curve([plug, add(plug, [-.004, -.020, .006]), mix(plug, goal, .55).map((v, i) => v + [0, -.016, .012][i]), goal], 5), coil = [], turns = 17; let side0 = [1, 0, 0];
      range(turns * 7 + 1, i => { const t = i / (turns * 7) * (sag.length - 1), k = Math.min(sag.length - 2, Math.floor(t)), p = mix(sag[k], sag[k + 1], t - k), d = unit(sub(sag[k + 1], sag[k])); side0 = unit(sub(side0, mul(d, dot(side0, d)))); const up2 = cross(d, side0), a = i / 7 * TAU, r = .0040 * smooth(0, .06, i / turns / 7) * smooth(1, .94, i / turns / 7); coil.push(add(p, add(mul(side0, r * Math.cos(a)), mul(up2, r * Math.sin(a))))); });
      cables.push(tube(coil, .0011, { seg: 4 }), spin([[-.0040, .0052], [.0060, .0050], [.0100, .0026]], 10, facing(plug, sub(sag[1], sag[0])))); copper.push(spin([[-.0100, .0050], [-.0020, .0050], [.0010, .0030]], 10, facing(goal, sub(sag.at(-2), goal))));
    }

    // ---- the passenger's front: suede with one carbon blade and the name plate ----
    const blank = blade(.285, .092, pick(detail, 6, 3, 1)), wing = padFace(-.424, .7225), at3 = (k, d) => inset(blank, k).map(([u, v]) => wing([u, v, d]));
    out.push(carbon('PASSENGER_BLADE', loft([at3(-.001, -.004), at3(0, .0030), at3(.0010, .0042)], { caps: [false, true] }), detail));
    copper.push(tube(at3(-.0016, .0012), .0014, { closed: true, seg: near ? 5 : 3 }));
    const plaque = chain(by(-.030, -.012, .0044), wing);
    printed.push(card('plaque', .150, .035, chain(by(0, 0, .0024), plaque))); metal.push(surround(.150, .035, .0015, .003, .0024, plaque, near ? 3 : 1));
    if (!far) for (const [u, v] of [[.128, -.026], [-.060, -.0385], [-.118, .026], [.066, -.002]]) fix.add(chain(by(u, v, .0040), wing), .0028);

    // The glove box is gone. In its place hangs the engine computer: a finned case with two plugs and their looms.
    const box0 = facing([-.400, .540, -.507], [0, .05, 1]);
    out.push(piece('COMPUTER', [block(.170, .078, .034, chain(by(0, 0, .015), box0), .004), ...far ? [] : range(9, i => block(.0036, .070, .012, chain(by(-.066 + i * .0165, 0, .037), box0), .0012))], 'lead'));
    if (!far) {
      for (const s of [-1, 1]) { metal.push(panel(.018, .050, .004, .003, chain(by(s * .093, 0, 0), box0), .0008)); for (const v of [-.016, .016]) fix.add(chain(by(s * .094, v, .003), box0), .0026); }
      const loom = [];
      for (const [u, r, end, tag] of [[-.045, .0075, -.4320, 'plugA'], [.040, .0060, -.3580, 'plugB']]) {
        // A plug with a locking lever, a boot and a loom that leaves the cabin through a rubber ring in the board (see footwell).
        hard.push(block(.038, .020, .020, chain(by(u, -.046, .016), box0), .002));
        const way = curve([box0([u, -.052, .016]), box0([lerp(u, end + .400, .25), -.078, .020]), box0([lerp(u, end + .400, .8), -.108, .000]), [end, .3985, -.530], [end, .3850, -.590], [end, .3820, -.640], add(board([end, .2960, .0050]), [0, 0, 0])], near ? 4 : 2);
        loom.push(tube(way, r, { seg: pick(detail, 8, 5, 4) }));
        if (near) {
          for (const k of [4, 9]) copper.push(band(way[k], sub(way[k + 1], way[k - 1]), r + .0001, .0058, 10));
          const cuff = Math.min(r + .0040, .0100); // it stays behind the letter on the plug
          loom.push(spin([[-.0010, cuff], [.0080, cuff - .0004], [.0100, r + .0012], [.0150, r + .0008]], 10, facing(box0([u, -.0555, .016]), sub(way[1], way[0]))));
          copper.push(box(.0420, .0036, .0030, { bevel: .0008, place: chain(by(u, -.0415, .0275), box0) }), ...[-1, 1].map(k => box(.0026, .0130, .0160, { bevel: .0006, place: chain(by(u + k * .0204, -.0445, .0200), box0) }))); printed.push(sticker(tag, .0150, .0118, chain(by(u, -.0500, .0260), box0), .0006));
        }
      }
      // Its name plate lies on the fins.
      printed.push(sticker('ecu', .1000, .0328, chain(by(0, .0020, .0432), box0), .0016)); if (near) for (const [a, b] of [[-.0465, -.0125], [.0465, -.0125], [-.0465, .0165], [.0465, .0165]]) fix.add(chain(by(a, b, .0448), box0), .0017, true);
      // The fuse box beside it: an open tray with two rows of coloured fuses and a list under it.
      const fuses = facing([-.222, .556, -.5105], [0, .05, 1]), tones = [bone, guards, metal, copper];
      hard.push(surround(.086, .054, .004, .006, .0130, fuses, near ? 3 : 1, near ? .0010 : 0)); dark.push(panel(.090, .058, .004, .0030, fuses, 0, 1));
      for (let i = 0; i < 7; i++) for (const j of [0, 1]) { const f = chain(by(-.0345 + i * .0115, -.0125 + j * .0250, .0075), fuses); tones[(i * 3 + j * 2) % 4].push(box(.0068, .0165, .0090, { bevel: near ? .0010 : 0, place: f })); if (near) dark.push(box(.0036, .0070, .0006, { place: chain(by(0, 0, .0047), f) })); }
      if (near) { printed.push(sticker('fuses', .0860, .0140, chain(by(0, -.0405, .0010), fuses), .0012)); for (const u of [-.050, .050]) { metal.push(panel(.0120, .0200, .0030, .0024, chain(by(u, 0, 0), fuses), .0006, 2)); fix.add(chain(by(u * 1.04, 0, .0024), fuses), .0022, true); } }
      const lead1 = curve([fuses([-.030, -.0480, .0010]), fuses([-.033, -.0580, .0080]), [-.262, .4720, -.5000], [-.288, .4480, -.5020], [-.316, .4260, -.5080], [-.342, .4000, -.5300], [-.3560, .3860, -.5850]], near ? 4 : 2); loom.push(tube(lead1, .0042, { seg: pick(detail, 7, 5, 4) }));
      if (near) for (const k of [7, 14]) copper.push(band(lead1[k], sub(lead1[k + 1], lead1[k - 1]), .0043, .0050, 8));
      out.push(piece('LOOMS', loom, 'rubber', { crease: 60 }));
    }

    // ---- the steering column: a cover and two blade-shaped levers. The shaft that runs on to the front wheels is in footwell() ----
    const ringOf = (w, h, d, dy, r) => roundRect(w, h, r, near ? 5 : 2).map(([u, v]) => onColumn([u, v + dy, d]));
    out.push(piece('STEERING_COLUMN', loft([ringOf(.074, .062, -.1090, 0, .026), ringOf(.094, .080, -.1125, -.002, .030), ringOf(.114, .096, -.132, -.008, .030), ringOf(.122, .106, -.180, -.012, .030), ringOf(.122, .106, -.250, -.010, .030)]), VINYL, { crease: 50 }));
    if (!far) {
      const levers = [];
      for (const s of [-1, 1]) {
        const a = onColumn([s * .050, .010, -.142]), b = onColumn([s * .146, .040, -.104]), d = unit(sub(b, a)), l = len(sub(b, a)), n = unit(cross(lean([0, 0, 1]), d)), blank = (k, w) => rounded([[0, -.0055, 0], [.55 * l, -.0050, .02], [.94 * l, -.0085, .003], [l, .0010, .003], [.90 * l, .0095, .003], [.50 * l, .0050, .02], [0, .0055, 0]].map(([x, y, r]) => [x, y * k, r]), near ? 3 : 1), lay = frame(a, d, n, cross(d, n));
        levers.push(plate(blank(1), .0062, { bevel: .0016, steps: near ? 2 : 1, place: chain(by(0, 0, -.0031), lay) }));
        if (near) copper.push(plate([[.72 * l, -.0030], [.90 * l, -.0042], [.94 * l, .0008], [.88 * l, .0052], [.70 * l, .0022]], .0092, { place: chain(by(0, 0, -.0046), lay) }));
      }
      out.push(piece('COLUMN_STALKS', levers, 'lead'));
      fix.add(chain(by(0, -.0375, -.1120), onColumn), .0028);
      metal.push(spin([[-.114, .0190], [-.082, .0190], [-.082, 0]], near ? 14 : 8, onColumn)); // the shaft ends inside the hub of the wheel
    }

    out.push(piece('DIAL_TUBES', tubes, PLASTIC, { crease: 45 }), piece('DIAL_FACES', faces, 'paint'), piece('COPPER_TRIM', [...copper, ...lips], 'copper', { crease: 45 }));
    out.push(piece('AIR_VENTS', vents, PLASTIC, { crease: 50 }), piece('SWITCH_BEDS', [...beds, ...dark], 'dark'), piece('SWITCH_PLATES', hard, PLASTIC), piece('DASH_PRINT', printed, 'paint'), piece('PANEL_METAL', metal, 'alloy', { crease: 45 }));
    if (!far) out.push(piece('DIAL_HALOS', halos, 'ledCream', { lamp: 'glow' }), piece('DIAL_NEEDLES', needles, 'ledAmber', { lamp: 'glow' }), piece('DIAL_CENTRES', caps, PLASTIC), piece('DIAL_TIPS', tips, 'copper'), piece('VENT_VANES', vanes, 'lead'),
      piece('DISPLAY_LIGHTS', warm, 'ledCream', { lamp: 'glow' }), piece('DISPLAY_BARS', bars, 'ledAmber', { lamp: 'glow' }), ...['canGlass', 'bronze', 'rimRed'].map((tone, i) => piece('SHIFT_LAMPS_' + 'ABC'[i], lens[i], tone)), piece('SWITCH_TIPS', bone, 'bonePaint', { crease: 50 }), piece('SWITCH_GUARDS', guards, 'copperPaint', { crease: 30 }));
    if (near) out.push(piece('DASH_THREAD', threads, THREAD), piece('DASH_GROOVES', grooves, 'dark'), piece('RADIO_CASE', leads, 'lead', { crease: 50 }), piece('RADIO_CABLE', cables, 'gasket', { crease: 60 }), piece('COWL_VENTS', cowl.vents, PLASTIC, { crease: 50 }), piece('COWL_BEDS', cowl.beds, 'dark'), piece('COWL_TRIM', cowl.trim, 'copper', { crease: 60 }), piece('COWL_VANES', cowl.vanes, 'lead'));
    return [...out, ...fix.pieces()];
  }

  function steering(detail) {
    // The steering node is in wheel space. Its donor matrix supplies the tilt.
    const near = detail === 'near', n = pick(detail, 72, 32, 16), radius = .166, extra = { slot: 'STEERINGWHEEL' };
    const bend = (a, b) => Math.exp(-((((a - b + 3 * Math.PI) % TAU - Math.PI) / .30) ** 2));
    const thick = a => .0134 + .0020 * (bend(a, .62) + bend(a, Math.PI - .62)); // fatter where the thumbs lie
    const onRim = (a, r = radius) => [r * Math.cos(a), r * Math.sin(a), 0];
    // The cloth is laid round the rim. The angle is counted from the middle of each triangle, so nothing jumps at half past eight.
    const round = (a, m) => { while (a - m > Math.PI) a -= TAU; while (a - m < -Math.PI) a += TAU; return a; };
    const wrap = (p, m) => { const f = q => [Math.atan2(q[1], q[0]), Math.atan2(q[2], Math.hypot(q[0], q[1]) - radius)], a = f(p), b = f(m); return [round(a[0], b[0]) * radius, round(a[1], b[1]) * .0145]; };
    const ringTube = (from, to, m, more = 0, closed = false) => tube(range(closed ? m : m + 1, i => onRim(lerp(from, to, i / m))), t => thick(lerp(from, to, closed ? t * (m - 1) / m : t)) + more, { seg: pick(detail, 14, 8, 4), closed, up: [0, 0, 1], flat: [1.12, 1] });
    const out = [piece('WHEEL_RIM', suede(ringTube(0, TAU, n, 0, true), wrap), 'suede', { ...extra, crease: 60 })];
    // A bone band on top shows where straight ahead is, copper rings hold the ends of the suede.
    out.push(piece('WHEEL_MARK', ringTube(Math.PI / 2 - .055, Math.PI / 2 + .055, near ? 4 : 2, .0016), 'ivory', { ...extra, crease: 60 }));
    // Three arms, each a blade with an opening, on one round middle plate.
    const step = near ? 4 : 2, z = by(0, 0, -.0130), side = flip => chain(p => [p[0] * flip, p[1], p[2]], z);
    const arm = rounded([[.036, -.026, 0], [.090, -.019, .02], [.150, -.0125, 0], [.151, .0135, 0], [.112, .0165, .02], [.070, .0135, .02], [.036, .024, 0]], step), slot = rounded([[.060, -.0125, .004], [.122, -.0060, .003], [.124, .0075, .003], [.094, .0062, .02], [.062, .0060, .004]], step);
    const low = rounded([[-.022, -.034, 0], [-.0135, -.150, 0], [.0135, -.150, 0], [.022, -.034, 0]], step), window = rounded([[-.0105, -.062, .004], [-.0065, -.124, .003], [.0065, -.124, .003], [.0105, -.062, .004]], step);
    const spokes = [holed(arm, slot, .005, side(1), near ? .0010 : 0), holed(arm, slot, .005, side(-1), near ? .0010 : 0), holed(low, window, .005, z, near ? .0010 : 0), plate(circle(.0455, pick(detail, 40, 20, 12)), .0072, { bevel: near ? .0010 : 0, place: z })];
    out.push(piece('WHEEL_SPOKES', spokes, 'lead', extra));
    // The cutter leaves bright metal round the openings.
    if (near) out.push(piece('WHEEL_EDGES', [[slot, side(1)], [slot, side(-1)], [window, z]].map(([o, place]) => { const c = ccw(o); return loft([[-.0015, .0052], [-.0006, .0056], [.0004, .0040]].map(([k, d]) => inset(c, k).map(([x, y]) => place([x, y, d]))), { caps: false }).facing([0, 0, 1]); }), 'alu', { ...extra, crease: 30 }));
    // Leather sleeves close the gap between the arms and the rim.
    const sleeve = (a, w) => {
      const rows = [[.134, w, .0050], [.138, w * 1.10, .0078], [.147, w * 1.35, .0100], [.156, w * 1.75, .0112], [.166, w * 2.1, .0098]];
      return loft((near ? curve(rows, 2) : rows).map(([r, b, d]) => range(pick(detail, 14, 10, 6), (i, m) => { const q = i * TAU / m; return turn('z', a)([r, b * Math.sin(q), -.0100 * smooth(.168, .132, r) + d * Math.cos(q)]); })));
    };
    out.push(piece('WHEEL_SLEEVES', [sleeve(0, .0155), sleeve(180, .0155), sleeve(270, .0155)], 'gasket', { ...extra, crease: 60 }));
    const ringed = (profile, m = 40) => spin(profile, pick(detail, m, 24, 12));
    // The quick release behind it: a turned hub and the copper ring that one pulls to take the wheel off.
    out.push(piece('HUB_BOSS', ringed([[-.0885, .030], [-.0860, .034], [-.0720, .034], [-.0700, .043], [-.0640, .0445], [-.0615, .0425], [-.0430, .0425], [-.0410, .036], [-.0300, .036], [-.0270, .043], [-.0130, .044]], 30), 'iron', extra),
      piece('HUB_RING', plate(range(pick(detail, 48, 24, 12), (i, m) => { const a = i * TAU / m, r = i % 2 ? .0462 : .0474; return [r * Math.cos(a), r * Math.sin(a)]; }), .0140, { bevel: near ? .0015 : 0, place: by(0, 0, -.0600) }), 'copper', extra),
      piece('WHEEL_HUB', ringed([[-.0078, .0335], [-.0030, .0330], [.0005, .0310], [.0010, .0285], [-.0015, .0268]]), PLASTIC, extra),
      piece('HORN_BUTTON', ringed([[-.0020, .0266], [.0018, .0256], [.0034, .0225], [.0040, .014], [.0040, 0]]), 'glossBlack', extra));
    if (detail === 'far') return out;
    const [bone, copper, foam] = crests(.034, .0019, by(0, .0005, .0040));
    out.push(piece('HORN_CREST', bone, 'ivory', extra), piece('HORN_CREST_LOW', copper, 'copper', extra), piece('HORN_CREST_FOOT', foam, 'teal', extra));
    out.push(piece('HUB_FASTENERS', range(6, i => { const a = (i + .5) * TAU / 6; return spin([[-.0080, .0047], [-.0048, .0044], [-.0036, .0034], [-.0036, .0022], [-.0056, .0020], [-.0056, 0]], near ? 10 : 8, by(.0393 * Math.sin(a), .0393 * Math.cos(a), .0014)); }), 'copper', extra));
    // Four buttons under the thumbs, on small round shoulders of the arms.
    const pods = [], keys = { ivory: [], amber: [], teal: [], red: [] };
    [[.0640, .0245, 'ivory'], [.0840, .0215, 'amber'], [-.0640, .0245, 'teal'], [-.0840, .0215, 'red']].forEach(([x, y, tone]) => {
      const p = by(x, y, -.0080); pods.push(spin([[-.0052, .0102], [.0020, .0100], [.0034, .0088], [.0034, .0068], [.0016, .0064]], near ? 18 : 10, p)); keys[tone].push(spin([[.0010, .0063], [.0052, .0061], [.0062, .0050], [.0058, 0]], near ? 14 : 8, p));
    });
    out.push(piece('WHEEL_KEY_RINGS', pods, PLASTIC, extra), ...Object.entries(keys).map(([tone, list]) => piece('WHEEL_KEY_' + tone.toUpperCase(), list, tone, extra)));
    // Seams: thin rings where two pieces of suede meet, and the crossed thread on the inside of the rim.
    const seams = [];
    for (const a of [Math.PI / 2 - .058, Math.PI / 2 + .058, .30, Math.PI - .30, -.30, Math.PI + .30, 1.5 * Math.PI - .26, 1.5 * Math.PI + .26]) {
      const c = onRim(a), r = thick(a) + .0004, U = unit(c), m = near ? 14 : 8;
      seams.push(tube(range(m, i => { const q = i * TAU / m; return add(c, [U[0] * r * 1.12 * Math.cos(q), U[1] * r * 1.12 * Math.cos(q), r * Math.sin(q)]); }), .0010, { closed: true, seg: 3 }));
    }
    out.push(piece('RIM_SEAMS', seams, 'copper', extra));
    if (near) {
      const thread = new Shape(), inner = (a, w) => { const r = thick(a); return add(onRim(a, radius - r * 1.12 * Math.sqrt(1 - w * w) - .0010), [0, 0, w * r]); }, m = 120;
      for (let i = 0; i < m; i++) { const a = i * TAU / m; if ([0, Math.PI, 1.5 * Math.PI].some(b => bend(a, b) > .42) || Math.abs(a - Math.PI / 2) < .075) continue; for (const k of [-1, 1]) thread.add(new Shape().quad(inner(a - k * .011, .26), inner(a - k * .005, .26), inner(a + k * .011, .64), inner(a + k * .005, .64)).facing([-Math.cos(a), -Math.sin(a), .8])); }
      out.push(piece('RIM_THREAD', thread, THREAD, extra));
    }
    return out;
  }

  // ---- seats: one shell that runs from the thighs to the head, with loose cushions in it --------------------------------
  // Along the middle of the skin: y, z, half width, half width of the middle cushion, height of the bolsters, thickness behind.
  const SEAT = [[.302, -.166, .184, .128, .004, .012], [.338, -.150, .196, .130, .018, .030], [.352, -.108, .203, .130, .034, .046], [.350, -.030, .209, .128, .050, .056], [.341, .060, .213, .125, .062, .060],
    [.331, .140, .214, .123, .072, .060], [.336, .200, .213, .122, .078, .058], [.364, .243, .211, .121, .079, .054], [.412, .268, .209, .120, .079, .050], [.480, .288, .209, .119, .078, .048],
    [.560, .309, .212, .119, .078, .047], [.640, .330, .216, .122, .075, .046], [.715, .349, .217, .130, .064, .045], [.785, .366, .212, .140, .050, .044], [.848, .381, .194, .136, .042, .043],
    [.902, .394, .172, .116, .046, .042], [.955, .406, .166, .102, .064, .040], [1.015, .420, .163, .098, .070, .037], [1.066, .433, .150, .092, .056, .032], [1.102, .443, .124, .080, .030, .025], [1.122, .450, .094, .034, .013, .016], [1.130, .454, .060, .003, .004, .008]];
  const SPINE = (() => { // the same line in short steps, each with its distance from the front and the direction of the skin
    const p = curve(SEAT, 8), out = []; let d = 0;
    p.forEach((r, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)]; if (i) d += Math.hypot(r[0] - p[i - 1][0], r[1] - p[i - 1][1]); const l = Math.hypot(b[0] - a[0], b[1] - a[1]); out.push([d, ...r, (b[1] - a[1]) / l, -(b[0] - a[0]) / l]); });
    return out;
  })();
  const LONG = SPINE.at(-1)[0], spine = d => along(SPINE, clamp(d, 0, LONG)), distanceAt = (k, v) => { const i = SPINE.findIndex(r => (k === 1 ? r[1] > v && r[2] > .25 : r[2] > v)); return SPINE[i][0]; };
  // Height of the cushions over the spine: a shallow middle, a seam and a round bolster.
  const rise = (r, x) => { const a = Math.abs(x), [, , W, C, B] = r; if (a <= C) return .005 + .008 * (a / C) ** 2; const q = (a - C) / (W - C); return .009 + B * (q < .60 ? Math.sin(Math.PI / 2 * q / .60) ** 1.35 : 1 - .30 * ((q - .60) / .40) ** 2); };
  const onSeat = (d, x, lift = 0) => { const r = spine(d); return [x, ...[0, 1].map(k => r[k] + r[6 + k] * (rise(r, x) + lift))]; };
  const seatOut = (d, x) => { const h = .004, g = unit(cross(sub(onSeat(d, x + h), onSeat(d, x - h)), sub(onSeat(d + h, x), onSeat(d - h, x)))), r = spine(d); return g[1] * r[6] + g[2] * r[7] < 0 ? mul(g, -1) : g; };
  // The same across the front end, where the cushion rolls over the rim of the shell: `back` counts from the edge, so it is below zero in front of it.
  const onLip = (x, back, lift) => { const r = spine(0), h = rise(r, x) + lift; return [x, r[0] - r[7] * back + r[6] * h, r[1] + r[6] * back + r[7] * h]; };
  const SIT = .36, both = shapes => [-SIT, SIT].flatMap(x => [].concat(shapes).map(s => s.map(by(x, 0, 0))));
  const BAR = [.800, .668]; // y and z of the cage bar that holds the shoulder belts

  function seats(detail) {
    const near = detail === 'near', far = detail === 'far', out = [], onCloth = p => [p[0], p[1] + p[2]], fix = screws('SEAT', detail);
    // The middle: rows of quilting in the shape of breaking waves. The rows of the mesh follow the seams.
    const pitch = .038, crest = [0, .25, .5, .72, .86], us = pick(detail, range(11, i => Math.floor(i / 5) + (crest[i % 5] ?? 0)), [0, .4, .72, 1, 1.4, 1.72, 2], [0, 1, 2]);
    const saw = u => { const f = u >= 2 ? 0 : u % 1; return f < .72 ? f / .72 : (1 - f) / .28; };
    const start = .018, end = LONG - .006, neck = distanceAt(1, .885), fade = d => smooth(start, start + .05, d) * smooth(neck + .02, neck - .03, d);
    const phases = near ? [0, .16, .50, .84] : [0, .5], waves = Math.round((neck - start) / pitch), rows = [];
    if (far) for (const d of [...range(9, i => lerp(start, neck, i / 9)), ...range(4, i => lerp(neck, end, i / 3))]) rows.push([d, 0]);
    else { for (let i = 0; i < waves; i++) for (const f of phases) rows.push([start + (i + f) * (neck - start) / waves, f]); for (const d of range(near ? 14 : 7, (i, n) => lerp(neck, end, i / (n - 1)))) rows.push([d, 0]); }
    const shoulder = distanceAt(1, .826), quilt = (d, f, u) => { const w = fade(d) * smooth(.026, .050, Math.abs(d - shoulder)), // flat round the slots of the shoulder belts
      D = d - w * .021 * saw(u); return onSeat(clamp(D, 0, LONG), (u - 1) * spine(D)[3], w * (.0082 * Math.sin(Math.PI * f) ** .7 - .0022)); };
    const upward = p => p[1] > .40 ? [0, .25, -1] : [0, 1, -.2];
    const roll = (xs, steps) => (near ? steps : far ? [] : steps.filter((_, i) => i % 2)).map(([back, lift]) => xs.map(x => onLip(x, back, lift)));
    out.push(piece('SEAT_PADS', both(suede(sheet([...roll(us.map(u => (u - 1) * spine(0)[3]), [[-.0004, -.0170], [-.0050, -.0110], [-.0062, -.0050], [-.0030, .0002], [.0060, .0010]]), ...rows.map(([d, f]) => us.map(u => quilt(d, f, u)))]).facing(p => p[2] < -.160 ? [0, .7, -.8] : upward(p)), onCloth)), 'suede', { crease: 70 }));
    // Bone bolsters on both sides, then the charcoal shell: its rim shows its thickness, its back is one smooth skin.
    const ds = far ? range(13, i => lerp(0, LONG, i / 12)) : curve(range(pick(detail, 23, 13, 0), (i, n) => [LONG * i / (n - 1)]), 2).map(p => p[0]);
    const qs = pick(detail, [0, .07, .22, .38, .54, .70, .86, 1], [0, .15, .35, .6, .8, 1], [0, .6, 1]), sideOf = s => (far ? sheet : leather)([...roll(qs.map(q => s * lerp(spine(0)[3] - .010, spine(0)[2] - .003, q)), [[-.0004, -.0165], [-.0050, -.0105], [-.0060, -.0045], [-.0030, .0003]]), ...ds.map(d => qs.map(q => { const r = spine(d); return q ? onSeat(d, s * lerp(r[3], r[2] - .003, q), .0008) : onSeat(d, s * Math.max(.0015, r[3] - .010), -.0085); /* tucked under the cushion */ }))]).facing(p => p[2] < -.160 ? [0, .7, -.8] : [-s * .4, ...upward(p).slice(1)]);
    out.push(piece('SEAT_BOLSTERS', both([sideOf(-1), sideOf(1)]), far ? 'bonePaint' : 'paint', { crease: 62 }));
    // The rim is fine, the back may be coarser: the weave of the carbon cuts it into small pieces anyway.
    const shellRow = (d, part) => {
      const r = spine(d), [, , W, C, B, T] = r, h = rise(r, W), P = (x, n) => [x, r[0] + r[6] * n, r[1] + r[7] * n];
      const half = pick(detail, [[W - .008, h - .006], [W - .0025, h + .0022], [W + .0015, h + .0040], [W + .0060, h + .0022], [W + .0072, h - .006], [W + .0040, h * .35 - T * .30], [W - .010, -T * .72], [W * .80, -T * .95], [C * .62, -T - .002], [C * .50, -T - .0065], [C * .30, -T - .0075]], [[W - .008, h - .006], [W, h + .0036], [W + .0070, h - .004], [W - .004, -T * .60], [W * .78, -T], [C * .5, -T - .004]], [[W - .006, h - .004], [W + .006, h], [W * .85, -T]]);
      if (part) return [-1, 1].map(s => half.slice(0, pick(detail, 5, 3, 2)).map(([x, n]) => P(s * x, n)));
      const rest = half.slice(pick(detail, 4, 2, 1)); return [...rest.map(([x, n]) => P(x - .0006, n)), ...rest.slice().reverse().map(([x, n]) => P(.0006 - x, n))];
    };
    const rims = ds.map(d => shellRow(d, true)), outside = ds.filter((d, i) => far || i % 2 === 0 || i === ds.length - 1).map(d => shellRow(d)), hull = sheet(outside).facing((p) => p[1] > .40 ? [0, 0, 1] : [0, -1, 0]);
    for (const [row, d] of [[outside[0], [0, -.6, -.8]], [outside.at(-1), [0, 1, 0]]]) { const m = row.length, q = []; for (let i = 0; i < m / 2 - 1; i++) q.push(new Shape().quad(row[i], row[i + 1], row[m - 2 - i], row[m - 1 - i])); hull.add(new Shape().add(q).facing(d)); }
    out.push(piece('SEAT_RIMS', both([0, 1].map(k => sheet(rims.map(r => r[k])).facing((p) => upward(p)))), 'lead', { crease: 60 }));
    out.push(carbon('SEAT_SHELLS', both(hull), detail, { crease: 55 }));
    out.push(piece('SEAT_BASE', both([-.150, .150].map(x => box(.030, .024, .42, { bevel: near ? .003 : 0, place: by(x, .176, .050) }))), 'iron'));
    const chestX = k => lerp(.066, .040, smooth(.05, .32, -k)); // the shoulder belts come closer together on their way down
    if (far) { // from outside the belts are the brightest thing in the car, so they stay as plain stripes
      const stripe = s => sheet([0, -.08, -.18, -.28, -.35].map(k => [-.024, .024].map(w => onSeat(shoulder + k, s * chestX(k) + w, .012)))).facing([0, .2, -1]);
      return [...out, piece('HARNESS_BELTS', both([stripe(-1), stripe(1)]), 'copperPaint')];
    }

    // Side brackets with round openings carry the shell.
    const bracket = rounded([[-.150, 0, .006], [.170, 0, .006], [.150, .118, .02], [.060, .092, .03], [-.060, .092, .03], [-.128, .126, .02]], near ? 4 : 2), stand = s => frame([s * .176 - .0025, .186, .060], [0, 0, 1], [0, 1, 0], [1, 0, 0]);
    out.push(piece('SEAT_BRACKETS', both([-1, 1].flatMap(s => [holed(bracket, circle(.030, near ? 12 : 8).map(([x, y]) => [x * 1.7, y + .048]), .005, stand(s)), box(.046, .005, .300, { place: by(s * .160, .1895, .062) })])), 'alu'));
    for (const c of [-SIT, SIT]) for (const s of [-1, 1]) for (const [z, y] of [[-.070, .290], [.200, .284]]) fix.add(facing([c + s * .1787, y, z], [s, 0, 0]), .0046);
    const slots = [], holes = [], belts = [], metal = [], thread = [], piping = [], pads = [], prints = [];
    const lying = (d, x, lift = 0) => facing(onSeat(d, x, lift), seatOut(d, x), d < .30 ? [0, 0, 1] : [0, 1, 0]);
    // A slot for a belt: a dark opening with a thick rounded frame.
    // On the cushions the frame is bent with the leather. d and x give its middle, w runs across the seat and h along it.
    const sideways = (d, x, u) => { const n = 6; for (let i = 0; i < n; i++) { const e = .0005, a = onSeat(d, x + e), b = onSeat(d, x - e); x += u / n * 2 * e / len(sub(a, b)); } return x; }, onSkin = (d, x, lift) => add(onSeat(d, x), mul(seatOut(d, x), lift));
    const bentSlot = (d, x, w, h) => {
      const at = (o, lift) => o.map(([u, v]) => onSkin(d + v, sideways(d + v, x, u), lift)), O = roundRect(w + .018, h + .018, .009, near ? 3 : 1), I = roundRect(w, h, .005, near ? 3 : 1);
      slots.push(loft([at(O, -.0015), at(O, .0030), at(inset(O, .0018), .0050), at(inset(I, -.0016), .0050), at(I, .0030), at(I, -.0010)], { caps: false }).facing(seatOut(d, x)));
      holes.push(sheet([-1, 0, 1].map(j => [-1, -.33, .33, 1].map(i => onSkin(d + j * (h / 2 + .001), sideways(d + j * h / 2, x, i * (w / 2 + .001)), .0012)))).facing(seatOut(d, x)));
    };
    const slot = (place, w, h, fine = near) => { slots.push(holed(roundRect(w + .018, h + .018, .009, 2), roundRect(w, h, .005, 2), .0062, chain(by(0, 0, -.001), place), fine ? .0016 : 0)); holes.push(panel(w + .004, h + .004, .004, .0030, place, .0002, 1)); };
    const lap = [0, .392, .118], buckle = facing(lap, [0, .86, -.50], [0, 0, 1]), hip = distanceAt(2, .175), front = distanceAt(2, -.062);
    for (const s of [-1, 1]) {
      bentSlot(shoulder, s * .066, .054, .017);
      const back = spine(shoulder), behind = [s * .066, back[0] - back[6] * (back[5] + .006), back[1] - back[7] * (back[5] + .006)]; slot(facing(behind, [0, -.22, 1]), .054, .017, false);
      // The shoulder belt: round the cage bar, through the shell, over the chest to the lock.
      const loop = range(near ? 9 : 5, (i, n) => { const a = lerp(-.60, .78, i / (n - 1)) * Math.PI; return [s * .066, BAR[0] + .0215 * Math.sin(a + 1.9), BAR[1] + .0215 * Math.cos(a + 1.9)]; });
      belts.push(webbing(loop, p => [0, p[1] - BAR[0], p[2] - BAR[1]], .050, near), webbing([[s * .066, BAR[0] + .0205, BAR[1] - .004], mix([s * .066, BAR[0] + .0205, BAR[1] - .004], behind, .5), add(behind, [0, 0, .001])], [0, 1, .1], .050, near));
      metal.push(...[-.013, 0, .013].map(k => { const p = mix([s * .066, BAR[0] + .0205, BAR[1] - .004], behind, .30); return box(.060, .0035, .0045, { place: by(p[0], p[1] + .0030, p[2] + k) }); }));
      // It comes out of the opening, climbs over the lower lip of the frame and lies on the cushion from there on.
      const chest = [[.0040, .0016], [-.0030, .0070], [-.0120, .0098], [-.0230, .0108], [-.050, .0115], [-.100, .0115], [-.150, .0115], [-.200, .0115], [-.250, .0115], [-.300, .0115], [-.340, .0115]].map(([k, lift]) => onSeat(shoulder + k, s * chestX(k), lift)), run = curve([...chest, [s * .034, .428, .200], [s * .026, .402, .150]], near ? 4 : 2);
      belts.push(webbing(run, p => p[1] > .46 ? [0, .22, -1] : [0, .75, -.70], .050, near));
      // A printed pad on it, with a thick edge.
      const padRows = range(near ? 9 : 4, (i, n) => { const k = lerp(-.045, -.215, i / (n - 1)), d = shoulder + k; return { p: onSeat(d, s * chestX(k), .0185), n: seatOut(d, 0) }; });
      const across = (r, w, h) => add(add(r.p, [w, 0, 0]), mul(r.n, h)), m = padRows.length - 1;
      // The print is the front of the pad. Only the edge and the back are cloth.
      const cloth = padRows.map(r => [[-.031, .0014], [-.0345, -.0006], [-.034, -.0070], [.034, -.0070], [.0345, -.0006], [.031, .0014]].map(([w, h]) => across(r, w, h)));
      pads.push(sheet(cloth).facing(p => sub(p, mix(padRows[0].p, padRows[m].p, .5))));
      for (const [k, d] of [[0, 1], [m, -1]]) pads.push(sheet([cloth[k].slice(0, 3), cloth[k].slice(3).reverse()]).facing([0, d, 0]));
      const print = new Shape(); padRows.slice(1).forEach((r, i) => { const q = padRows[i], t = [i / m, (i + 1) / m], w = [[t[0], 0], [t[0], 1], [t[1], 1], [t[1], 0]].map(([a, b]) => inside(true, 'pad', a, 1 - b)); print.add(new Shape().quad(across(q, -.031, .0014), across(q, .031, .0014), across(r, .031, .0014), across(r, -.031, .0014), ...w).facing([0, .2, -1])); }); prints.push(print);
      // Slide of the shoulder belt under the pad.
      const slide = lying(shoulder - .262, s * .049, .0135); metal.push(holed(roundRect(.062, .036, .005, 2), roundRect(.050, .010, .003, 2).map(([x, y]) => [x, y + .006]), .0032, slide, near ? .0008 : 0), box(.052, .0060, .0050, { place: chain(by(0, -.0065, .0040), slide) }));
      // The lap belt comes out of a slot in the bolster and hangs down to the lock.
      const W = spine(hip), side = s * lerp(W[3], W[2], .33), mouth = (u, lift) => onSkin(hip, sideways(hip, side, u), lift); bentSlot(hip, side, .016, .050);
      const lapRun = curve([mouth(s * .0030, .0020), mouth(s * -.0050, .0085), mouth(s * -.0120, .0145), [s * .108, .3915, .1500], [s * .070, .392, .128], [s * .036, .392, .119]], near ? 4 : 2); const T0 = unit(sub(onSeat(hip + .01, side), onSeat(hip - .01, side))); // the width of the belt keeps to the slot first and turns slowly to the lock
      belts.push(webbing(lapRun, (p, i) => { const j = Math.floor(i), ahead = q => unit(sub(lapRun[Math.min(lapRun.length - 1, q + 1)], lapRun[Math.max(0, q - 1)])), d = mix(ahead(j), ahead(Math.min(lapRun.length - 1, j + 1)), i - j); return mul(unit(cross(d, mix(T0, [0, .38, .92], smooth(.140, .060, Math.abs(p[0]))))), s); }, .046, near));
      metal.push(plate(rounded([[-.019, -.014, .004], [.024, -.009, .003], [.024, .009, .003], [-.019, .014, .004]], 2), .0026, { place: chain(turn('z', s > 0 ? 8 : 172), by(s * .034, .003, -.001), buckle) }), plate(rounded([[-.012, -.012, .003], [.012, -.012, .003], [.010, .020, .003], [-.010, .020, .003]], 2), .0026, { place: chain(turn('z', s * -34), by(s * .017, .030, -.001), buckle) }));
    }
    // Outside, the lap belt goes down to an eye in the floor.
    const floorEnds = [-1, 1].flatMap(s => [webbing([[s * (SIT + .2220), .328, .196], [s * (SIT + .2250), .205, .262]], [s, 0, 0], .046, near), webbing([[s * (SIT + .2250), .205, .262], [s * (SIT + .2250), .190, .270]], [s, 0, 0], .030, near)]);
    for (const s of [-1, 1]) fix.add(facing([s * (SIT + .2250), .186, .272], [s, 0, 0]), .0070);
    const strap = curve([[0, .386, .092], [0, .372, .040], ...[.030, .013].map(k => onSeat(front + k, 0, .0098)), onSeat(front + .003, 0, .0068), onSeat(front - .003, 0, .0016)], near ? 4 : 2); belts.push(webbing(strap, [0, 1, -.1], .044, near)); bentSlot(front, 0, .048, .015);
    // The lock: a flat drum with a turning grip of three blades.
    metal.push(spin([[-.004, .0290], [.0070, .0290], [.0092, .0265], [.0092, .0200], [.0068, .0190], [.0068, 0]], pick(detail, 26, 14, 0), buckle));
    const grip = range(3, i => plate(rounded([[-.0055, .002, 0], [.0055, .002, 0], [.0085, .0215, .004], [-.0020, .0245, .003]], near ? 3 : 1), .0062, { bevel: .0012, place: chain(turn('z', i * 120), by(0, 0, .0090), buckle) }));
    out.push(piece('BELT_LOCK', both([...grip, spin([[.0088, .0115], [.0160, .0110], [.0172, .0090], [.0172, 0]], pick(detail, 16, 10, 0), buckle)]), 'copper'));
    // Copper piping in the seam beside the cushion, thread along the crown of the bolsters and along every wave.
    for (const s of [-1, 1]) {
      const line = (f, lift, from = .008, to = LONG - .0001) => range(near ? 42 : 24, (i, n) => { const d = lerp(from, to, i / (n - 1)); return onSeat(d, s * f(spine(d)), lift); });
      const c0 = s * spine(0)[3], seamRow = line(r => r[3], .0026), [, topY, topZ] = seamRow.at(-1); piping.push(tube([onLip(c0, -.0046, -.0120), onLip(c0, -.0060, -.0050), onLip(c0, -.0032, .0014), ...seamRow, [s * .0008, topY, topZ]], .0030, { seg: near ? 5 : 4 }));
      if (near) thread.push(stitches(line(r => lerp(r[3], r[2], .56), 0, .03, LONG - .05), (p, i) => { const d = lerp(.03, LONG - .05, i / 41); return seatOut(d, s * lerp(spine(d)[3], spine(d)[2], .56)); }, { pitch: .011, length: .0072 }));
    }
    if (near) for (let i = 2; i < waves - 1; i++) { const d = start + i * (neck - start) / waves; if (Math.abs(d - shoulder) < .030) continue; const pts = range(17, k => quilt(d, 0, clamp(k / 8, .03, 1.97))); thread.push(stitches(pts, () => seatOut(d, 0), { pitch: .0135, length: .0086, lift: .0012 })); }
    const badge = lying(distanceAt(1, .972), 0, .0070); prints.push(sticker('tag', .100, .0265, badge, .0034));
    const spineAt = d => { const r = spine(d); return facing([0, r[0] - r[6] * (r[5] + .0080), r[1] - r[7] * (r[5] + .0080)], [0, r[6] * -1, -r[7]]); };
    const number = [sticker('seven', .105, .050, spineAt(distanceAt(1, .955)), .0026)];
    out.push(piece('HARNESS_SLOTS', both(slots), 'black', { crease: 50 }), piece('SLOT_HOLES', both(holes), 'dark'), piece('HARNESS_BELTS', [...both(belts), ...floorEnds], 'paint', { crease: 60 }), piece('BELT_PADS', both(pads), 'cloth', { crease: 50 }), piece('BELT_PRINTS', both([...prints, ...number]), 'paint', { crease: 60 }),
      piece('BELT_METAL', both(metal), 'alu'), piece('SEAT_PIPING', both(piping), 'copperPaint', { crease: 60 }));
    if (near) out.push(piece('SEAT_THREAD', both(thread), THREAD));
    return [...out, ...fix.pieces()];
  }

  // ---- doors: a carbon card, a suede pad over it and a copper strap to pull them shut -----------------------------------
  const DOOR = [[.16, .684], [.25, .675], [.40, .676], [.50, .681], [.60, .685], [.69, .688], [.74, .6865], [.780, .690], [.815, .6895], [.842, .693], [.858, .7015], [.868, .712], [.875, .722]];
  const doorX = (z, y) => along(DOOR, y)[0] - .020 * smooth(-.35, -.69, z) - .020 * smooth(.35, .71, z) * smooth(.87, .80, y);
  // The upper edge of a door rises to the rear. So the soft top grows with it, right up to the seal of the window.
  const belt = z => along([[-.69, .820], [-.60, .852], [-.5, .871], [-.4, .877], [-.2, .884], [0, .894], [.2, .901], [.4, .908], [.71, .915]], z)[0];
  const cardPoint = (z, y) => [doorX(z, y), y > .78 ? .78 + (y - .78) * (belt(z) - .78) / .095 : y, z];
  // Inner side of the side window at its lower end: place along the car, x, height.
  const PANE = [[-.545, .731, .868], [-.50, .741, .872], [-.47, .756, .876], [-.35, .759, .880], [-.20, .761, .884], [0, .764, .888], [.20, .766, .892], [.40, .765, .896], [.62, .762, .905]];
  // The line between carbon and suede is the wave again: slowly up to the rear, then steeply down.
  const WAVE = curve([[-.66, .640], [-.50, .652], [-.30, .676], [-.10, .708], [.08, .742], [.20, .764], [.255, .768], [.290, .745], [.325, .700], [.365, .676], [.44, .672], [.60, .680]], 4), wave = z => along(WAVE, z)[0];
  // The heights of the points of a door card.
  const doorYs = detail => detail === 'near' ? [...DOOR.slice(0, 6).map(p => p[0]), ...curve(DOOR.slice(6), 2).map(p => p[0])] : detail === 'far' ? [.16, .69, .815, .858, .875] : DOOR.map(p => p[0]);
  function doors(detail) {
    const near = detail === 'near', far = detail === 'far', out = [], fix = screws('DOOR', detail);
    const ys = doorYs(detail);
    out.push(piece('DOOR_CARDS', paired(sheet(ys.map(y => range(pick(detail, 15, 11, 5), (i, n) => { const z = lerp(-.69, .62, i / (n - 1)), p = cardPoint(z, y); return y > .2 && y < .84 ? [p[0] + .005, p[1], p[2]] : p; })), { out: [-1, .3, 0] })), VINYL, { crease: 60 }));
    // The rear edge of the door. Without it one could look from behind between the card and the side of the car.
    out.push(piece('DOOR_ENDS', paired(sheet(ys.map(y => { const p = cardPoint(.62, y), w = along([[.16, .018], [.40, .045], [.69, .045], [.80, .045], [.858, .038], [.875, .028]], y)[0]; return [[p[0] + (y > .2 && y < .84 ? .005 : 0), p[1], .62], [p[0] + w, p[1], .626]]; }), { out: [0, 0, 1] })), VINYL));
    // The rubber lip that wipes the window closes the slit between the door and the glass.
    out.push(piece('DOOR_SEALS', paired(sheet(range(pick(detail, 15, 11, 5), (i, n) => { const z = lerp(-.545, .62, i / (n - 1)), a = cardPoint(z, .875), [x, y] = along(PANE, z); return [[a[0] + .002, a[1] - .004, z], [lerp(a[0], x, .45), lerp(a[1], y, .4) + .004, z], [x - .017, y + .0095, z], [x - .0085, y + .0085, z]]; }), { out: [0, 1, 0] })), 'rubber', { crease: 60 }));
    // A flat skin on the door, thick in the middle and closed at its edges. low and high are its lower and upper line.
    // All skins and the copper line share their columns. They lie close where the wave turns, so nothing opens at its crest.
    const columns = [...range(pick(detail, 12, 8, 4), (i, n) => lerp(-.6228, .06, i / (n - 1))), ...WAVE.map(p => p[0]).filter((z, i) => z > .07 && z < .45 && (near || i % (far ? 4 : 2) === 0)), .500, .5578].sort((a, b) => a - b).filter((z, i, l) => !i || z - l[i - 1] > .0005);
    const onDoor = (z0, z1, low, high, thick, soft, ts0, laid) => {
      const zs = [z0, ...columns, z1], ts = [0, ...ts0, 1];
      const rows = zs.map((z, i) => ts.map((t, j) => {
        const a = low(z), b = high(z), rim = i === 0 || i === zs.length - 1 || j === 0 || j === ts.length - 1, y = j === 0 ? a : j === ts.length - 1 ? b : lerp(a + soft, b - soft, t), p = cardPoint(z, y), k = thick(t, (z - z0) / (z1 - z0));
        return [p[0] + (rim ? .0062 : -k), p[1], p[2]]; // the card behind lies 5 mm deeper
      }));
      if (laid) for (const row of rows) row.reduce((way, p, j) => { way += j ? len(sub(p, row[j - 1])) : p[1]; laid.set(spotOf(p), way); return way; }, 0);
      return sheet(rows, { out: [-1, 0, 0] });
    };
    // The cloth is laid over the pad, so its grain runs on at the same size where the pad lies flat at its edges.
    const laid = new Map(), spotOf = p => [Math.abs(p[0]), p[1], p[2]].map(v => Math.round(v * 1e6)).join(), toCloth = p => [p[2], laid.get(spotOf(p))];
    out.push(carbon('DOOR_CARBON', paired(onDoor(-.625, .560, () => .205, z => wave(z) - .0035, () => .0042, .0022, pick(detail, [0, .35, .7, 1], [0, .5, 1], [0, 1]))), detail));
    // The soft upper half has two folds pressed into it. They climb and fall with the wave below them.
    const FOLDS = [.335, .68], soft = t => .0060 + .0085 * Math.sin(Math.PI * clamp(t, .04, .96)) ** .6 - (near ? .0062 * FOLDS.reduce((s, g) => s + Math.exp(-(((t - g) / .022) ** 2)), 0) : 0);
    out.push(piece('DOOR_PADS', paired(suede(onDoor(-.625, .560, z => wave(z) + .0035, () => .846, soft, .0040, pick(detail, [0, .10, .21, .30, .335, .37, .46, .56, .645, .68, .715, .80, .91, 1], [0, .15, .32, .5, .68, .85, 1], [0, .5, 1]), laid), toCloth)), 'suede', { crease: 65 }));
    const seam = columns.map(z => { const y = wave(z); return [doorX(z, y) - .0040, y, z]; });
    out.push(piece('DOOR_WAVES', paired(tube(seam, .0036, { seg: pick(detail, 6, 4, 3), up: [-1, 0, 0], flat: [1.1, .8] })), 'copper', { crease: 60 }));
    if (far) return out;
    // The strap bows out into the cabin, so a hand fits behind it. A copper plate with two screws holds each end.
    const [za, zb, ys2] = [-.285, .075, .585], hang = range(near ? 13 : 7, (i, n) => { const t = i / (n - 1), z = lerp(za, zb, t); return [doorX(z, ys2) - .0060 - .040 * Math.sin(Math.PI * t) ** .75, ys2 - .012 * Math.sin(Math.PI * t), z]; });
    out.push(piece('DOOR_STRAPS', paired(webbing(hang, (p, i) => { const k = clamp(Math.round(i), 1, hang.length - 2), d = sub(hang[k + 1], hang[k - 1]); return [-d[2], 0, d[0]]; }, .042, near)), 'paint', { crease: 60 }));
    const plates = [], cups = [], levers = [], thread = [], labels = [], dark = [];
    // Things on the door follow its slope, or their corners would sink in.
    const wall = (z, y, d) => { const h = .02, n = unit([-1, (doorX(z, y + h) - doorX(z, y - h)) / h / 2, (doorX(z + h, y) - doorX(z - h, y)) / h / 2]); return facing(add([doorX(z, y), y, z], mul(n, d)), n); };
    for (const z of [za, zb]) { const p = wall(z, ys2, .0076); plates.push(plate(rounded([[-.017, -.027, .006], [.017, -.027, .006], [.017, .027, .006], [-.017, .027, .006]], near ? 4 : 2), .0030, { bevel: near ? .0008 : 0, place: p })); for (const v of [-.015, .015]) for (const s of [0, 1]) fix.add(s ? chain(by(0, v, .0030), p, mirror) : chain(by(0, v, .0030), p), .0040, true); }
    // The latch: a small cup with a copper lever, in the shape of the blade.
    const latch = wall(-.435, .592, .0040), cup = blade(.112, .052, near ? 5 : 2, -1), ringAt = (k, d) => inset(cup, k).map(([u, v]) => latch([u, v, d]));
    cups.push(loft([ringAt(-.004, -.002), ringAt(-.003, .0040), ringAt(0, .0060), ringAt(.0025, .0050), ringAt(.0035, .0010)], { caps: false })); dark.push(plate(inset(cup, .0030), .0026, { place: latch, back: false }));
    levers.push(plate(rounded([[-.036, -.010, .004], [.030, -.011, .004], [.034, .002, .004], [-.034, .004, .003]], near ? 4 : 1), .0050, { bevel: .0014, place: chain(turn('y', -9), by(0, 0, .0040), latch) }));
    // Quarter-turn fasteners hold the carbon all round.
    for (const [z, y] of [[-.590, .232], [-.350, .232], [-.100, .232], [.150, .232], [.400, .232], [.530, .240], [-.595, .612], [-.10, .676], [.225, .730], [.530, .646], [.530, .44], [-.600, .42]]) { const p = wall(z, y, .0048); fix.add(p, .0036); fix.add(chain(p, mirror), .0036); }
    if (near) {
      for (const [at, k] of [[z => wave(z) + .0165, .0095], [z => wave(z) + .0235, .0108]]) { const line = range(90, i => { const z = lerp(-.60, .535, i / 89), y = at(z); return [doorX(z, y) - k, y, z]; }); thread.push(stitches(line, [-1, .1, 0], { lift: .0022 })); }
      // One row of thread runs along the upper side of each fold.
      for (const g of FOLDS) { const t = g + .047; thread.push(stitches(range(60, i => { const z = lerp(-.60, .535, i / 59), a = wave(z) + .0075, y = lerp(a, .842, t); return [cardPoint(z, y)[0] - soft(t), cardPoint(z, y)[1], z]; }), [-1, .1, 0], { lift: .0012, pitch: .0125, length: .0082 })); }
      out.push(piece('DOOR_THREAD', paired(thread), THREAD));
    }
    labels.push(...stickers('door', .120, .042, wall(.405, .300, .0040)), ...stickers('yard', .076, .024, wall(-.330, .300, .0040)));
    out.push(piece('DOOR_PLATES', paired([...plates, ...levers]), 'copper'), piece('DOOR_LATCHES', paired(cups), PLASTIC, { crease: 55 }), piece('DOOR_HOLLOWS', paired(dark), 'dark'), piece('DOOR_LABELS', labels, 'paint'));
    return [...out, ...fix.pieces()];
  }

  // ---- the tunnel between the seats: carbon on top, a tall lever and a hydraulic handbrake -------------------------------
  function console_(detail) {
    const near = detail === 'near', far = detail === 'far', out = [], fix = screws('CONSOLE', detail), alloy = [], black = [], copper = [], lead = [], prints = [], dark = [];
    const zs = [-.52, -.46, -.40, -.36, -.33, -.30, -.26, -.22, -.16, -.10, -.04, .02, .09, .20, .32, .44, .475];
    out.push(carbon('CENTRE_STACK', sheet(zs.map(z => { const y = consoleY(z); return [[.1355, y - .050], [.1345, y - .016], [.1300, y - .005], [.120, y], [.04, y + .0015], [-.05, y + .0015], [-.105, y], [-.119, y - .003], [-.1235, y - .012]].map(([x, h]) => [x, h, z]); }), { out: [0, 1, 0] }), detail, { crease: 60 }));
    const wall = (x, z0, z1, a, b, d) => sheet(range(far ? 4 : 9, (i, n) => lerp(z0, z1, i / (n - 1))).map(z => [[x, a(z), z], [x + d, b, z]]), { out: [Math.sign(x), 0, 0] });
    const lowTop = z => consoleY(z) - .050, seamY = .385;
    out.push(piece('TRANSMISSION_TUNNEL', [wall(.1330, -.52, .475, z => lowTop(z) + .007, seamY, .0035), sheet([-.362, -.322, -.26, -.18, -.10, 0, .08, .475].map(z => [z < -.35 ? -.1205 : -.1235, z]).map(([x, z]) => [[x, consoleY(z) - .010, z], [x - .001, seamY, z]]), { out: [-1, 0, 0] }),
      sheet([[.1355, -.1235].map(x => [x, consoleY(.475) - .004, .475]), [.1365, -.1245].map(x => [x, seamY, .490])], { out: [0, 0, 1] })], PLASTIC));
    // Under the cover the steel of the tunnel shows the colour of the car. It begins under the plastic, so there is no slit.
    const skirt = (a, b) => sheet([-.72, -.30, .15, .66].map(z => [[a, seamY + .004, z], [b, seamY - .003, z], [b + Math.sign(b) * .010, .16, z]]), { out: [Math.sign(b), .3, 0] });
    out.push(piece('TUNNEL_STEEL', [skirt(.1338, .1388), skirt(-.1236, -.1305), sheet([.470, .66].map(z => [[.1390, seamY - .002, z], [0, seamY + .006, z], [-.1307, seamY - .002, z]]), { out: [0, 1, 0] }),
      wall(.1385, -.72, -.45, () => .56, seamY, 0), wall(-.1240, -.72, -.350, () => .43, seamY, 0)], 'petrol', { crease: 30 }));
    // Pads for the knees on both sides of the tunnel, sewn round the edge.
    if (near) {
      const knees = [], seam = [];
      for (const [x, lift, top] of [[.1366, 1, z => lowTop(z) - .0050], [-.1246, -1, z => consoleY(z) - .0360]]) {
        const o = facing([x, .430, -.325], [lift, 0, 0]), k = Math.sign(o([1, 0, 0])[2] - o([0, 0, 0])[2]), lay = ([z, y, r]) => [k * (z + .325), y - .430, r], line = ccw(rounded([[-.436, .3930, .012], [-.205, .3930, .012], [-.205, top(-.205), .010], [-.300, top(-.300), .02], [-.360, top(-.360), .02], [-.436, top(-.436), .012]].map(lay), 3));
        knees.push(suede(plate(line, .0090, { bevel: .0035, steps: 2, place: o, back: false }), p => [p[2], p[1]])); seam.push(stitches([...inset(line, .0085), inset(line, .0085)[0]].map(([u, v]) => o([u, v, .0090])), [lift, 0, 0], { lift: .0006 }));
      }
      out.push(piece('KNEE_PADS', knees, 'suede', { crease: 50 }), piece('KNEE_THREAD', seam, THREAD));
    }
    for (const z of [-.02, .13, .29, .445]) for (const x of [-.106, .1185]) fix.add(facing([x, consoleY(z) + .0006, z], [0, 1, .02], [0, 0, -1]), .0032);

    // ---- the lever: a tower of two cheeks with a slot, a tall rod and a round copper knob ----
    const zg = -.226, base = facing([-.004, consoleY(zg) + .001, zg], [0, 1, .118], [0, 0, -1]), step = pick(detail, 5, 2, 1);
    black.push(plate(rounded([[-.046, -.082, .012], [.046, -.082, .012], [.046, .072, .012], [.030, .088, .012], [-.030, .088, .012], [-.046, .072, .012]], step), .0060, { bevel: .0016, place: base }));
    for (const [u, v] of [[-.036, -.070], [.036, -.070], [-.036, .062], [.036, .062]]) fix.add(chain(by(u, v, .0060), base), .0040);
    // Cheeks seen from the side: high at the front, a round opening for light weight.
    const cheek = rounded([[-.056, 0, 0], [.056, 0, 0], [.040, .030, .012], [.018, .066, .010], [-.014, .070, .010], [-.034, .034, .012]], step), eye = circle(.0125, pick(detail, 18, 10, 6)).map(([x, y]) => [x + .006, y + .024]);
    const pivot = p => base([p[0], p[1], p[2] + .0058]);
    for (const s of [-1, 1]) alloy.push(holed(cheek, eye, .0050, p => pivot([s * .0170 + (p[2] - .0025), p[0], p[1]]), near ? .0009 : 0));
    const rodFoot = pivot([0, .001, .052]), knob = [.012, .706, -.190], up = unit(sub(knob, rodFoot)), rod = facing(rodFoot, up, [0, 0, -1]), high = len(sub(knob, rodFoot)), seg = pick(detail, 16, 10, 6);
    alloy.push(tube([pivot([-.027, .001, .052]), pivot([.027, .001, .052])], .0062, { seg }));
    if (!far) for (const s of [-1, 1]) fix.add(facing(pivot([s * .0268, .001, .052]), sub(pivot([s, 0, 0]), pivot([0, 0, 0]))), .0042);
    black.push(spin([[-.034, .0052], [-.030, .0085], [.016, .0095], [.022, .0078], [high * .50, .0070], [high * .80, .0060], [high - .026, .0058]], seg, rod));
    // A dark boot closes the slot between the cheeks: three soft folds.
    if (!far) dark.push(loft([[.0125, .046, .004], [.0140, .036, .016], [.0105, .030, .021], [.0125, .024, .030], [.0095, .019, .034], [.0105, .014, .042], [.0085, .0095, .047]].map(([a, b, w]) => circle(1, near ? 16 : 8).map(([x, y]) => pivot([a * x, b * y + .001, w])))));
    alloy.push(spin([[high * .52, .0105], [high * .53, .0115], [high * .56, .0115], [high * .57, .0105]], seg, rod), spin([[high - .031, .0100], [high - .029, .0112], [high - .021, .0112], [high - .0195, .0095]], seg, rod));
    if (!far) { // the finger pull for reverse and its cable
      const pull = high * .545; black.push(plate(rounded([[-.0065, 0, .002], [.0065, 0, .002], [.0085, .030, .004], [-.0085, .030, .004]], near ? 3 : 1), .0040, { bevel: .001, place: chain(turn('x', 78), by(0, .010, pull + .004), rod) }));
      dark.push(tube(curve([rod([.0120, .002, pull]), rod([.0165, .003, pull * .55]), rod([.0120, .008, .018]), pivot([.013, .030, .012])], near ? 5 : 2), .0021, { seg: 5 }));
    }
    const R = .0235, ball = range(pick(detail, 11, 7, 4), (i, n) => { const a = lerp(-1.05, 1.22, i / (n - 1)); return [high + R * Math.sin(a), R * Math.cos(a)]; });
    copper.push(spin([[high - .0215, .0088], ...ball, [high + R * .952, R * .32]], pick(detail, 34, 18, 9), rod));
    out.push(piece('GEAR_PRINT', face('knob', .0090, pick(detail, 22, 12, 6), chain(by(0, 0, high + R * .948), rod)), 'paint'));
    if (near) copper.push(...[-.35, -.15].map(a => spin([[high + R * Math.sin(a - .05), R * Math.cos(a - .05) + .0006], [high + R * Math.sin(a), R * Math.cos(a) + .0011], [high + R * Math.sin(a + .05), R * Math.cos(a + .05) + .0006]], 34, rod)));
    if (!far) prints.push(sticker('arrows', .056, .0272, facing([.0840, consoleY(-.250) + .0014, -.2500], [0, 1, .118], [0, 0, -1])));
    // The rod that goes to the gearbox disappears in a collar under the dash.
    if (!far) { const a = pivot([0, .050, .016]), b = [-.004, .5385, -.372]; alloy.push(tube([a, b], .0050, { seg: near ? 10 : 6 }), spin([[-.010, .0085], [.010, .0085]], 6, facing(mix(a, b, .22), sub(b, a)))); black.push(spin([[-.010, .0125], [.006, .0120], [.012, .0085], [.012, .0050]], near ? 16 : 8, facing(mix(a, b, .90), sub(a, b)))); }

    // ---- the handbrake: a flat bar with openings, a turned grip, and the cylinder that it presses ----
    const zh = -.018, floor = facing([.0880, consoleY(zh) + .001, zh], [0, 1, .09], [0, 0, -1]), side = s => p => floor([s * .0135 + (p[2] - .0022), p[0], p[1]]);
    black.push(plate(roundRect(.044, .176, .007, step), .0055, { bevel: .0014, place: chain(by(0, -.022, 0), floor) }));
    for (const v of [-.098, .055]) for (const u of [-.014, .014]) fix.add(chain(by(u, v, .0055), floor), .0036);
    const yoke = rounded([[-.050, .004, 0], [.034, .004, 0], [.026, .036, .010], [-.014, .042, .010], [-.050, .022, .008]], step), hollow = rounded([[-.036, .010, .004], [.004, .010, .004], [-.002, .028, .006], [-.034, .017, .004]], step);
    for (const s of [-1, 1]) lead.push(holed(yoke, hollow, .0044, side(s), near ? .0008 : 0));
    const foot = floor([0, .012, .030]), top = [.0930, .7260, -.0980], way = unit(sub(top, foot)), arm = facing(foot, way, [1, 0, 0]), l = len(sub(top, foot)), n = pick(detail, 16, 10, 6);
    // arm: u to the rear or front of the car, v across it, w along the lever.
    const bar = [[-.0105, -.020], [.0105, -.020], [.0095, l * .30], [.0075, l * .52], [-.0075, l * .52], [-.0095, l * .30]], openAt = [[.055, .0055, .013], [.095, .0048, .011], [.128, .0040, .009]], lever = p => arm([p[0], p[2] - .003, p[1]]);
    if (far) alloy.push(plate(bar, .006, { place: lever })); else {
      // One piece of bar for each opening, end to end.
      const cuts = [-.020, .036, .076, .112, l * .52], width = v => along([[-.020, .0105], [l * .30, .0095], [l * .52, .0075]], v)[0];
      const piece4 = (a, b) => [[-width(a), a], [width(a), a], [width(b), b], [-width(b), b]];
      alloy.push(plate(piece4(cuts[0], cuts[1]), .006, { place: lever })); openAt.forEach(([v, a, b], i) => { alloy.push(holed(piece4(cuts[i + 1], cuts[i + 2]), circle(1, near ? 14 : 8).map(([x, y]) => [x * a, v + y * b]), .006, lever, 0)); });
    }
    const g0 = l * .50, g1 = l - .006, grooves = near ? range(7, i => { const w = lerp(g0 + .020, g1 - .016, i / 6); return [[w - .0040, .0138], [w - .0022, .0122], [w + .0014, .0138]]; }).flat() : [[g0 + .02, .0138], [g1 - .016, .0138]];
    out.push(piece('HANDBRAKE_GRIP', spin([[g0 - .004, .0070], [g0, .0112], [g0 + .010, .0138], ...grooves, [g1 - .006, .0138], [g1, .0128]], n, arm), 'lead', { crease: 70 }));
    copper.push(spin([[g1 - .0004, .0130], [g1 + .004, .0126], [g1 + .0070, .0098], [g1 + .0075, 0]], n, arm), spin([[g0 - .0065, .0098], [g0 - .0055, .0108], [g0 - .0015, .0108], [g0 - .0005, .0098]], n, arm));
    if (!far) {
      fix.add(facing(floor([.0160, .012, .030]), sub(floor([1, 0, 0]), floor([0, 0, 0]))), .0050); fix.add(facing(floor([-.0160, .012, .030]), sub(floor([-1, 0, 0]), floor([0, 0, 0]))), .0050);
      // Cylinder, rubber boot, push rod, a hose with copper joints and the small bottle for the fluid.
      const axis = floor([0, -.026, .022]), back = floor([0, -.100, .020]), press = facing(axis, sub(back, axis)), m = near ? 16 : 8;
      alloy.push(spin([[-.030, .0030], [-.006, .0030]], 8, press)); black.push(spin(near ? [[-.008, .0050], [-.005, .0092], [-.002, .0070], [.001, .0104], [.004, .0078], [.007, .0112], [.010, .0100]] : [[-.008, .0050], [.010, .0110]], m, press));
      lead.push(spin([[.008, .0118], [.012, .0128], [.058, .0128], [.062, .0112], [.066, .0112], [.066, 0]], m, press)); copper.push(spin([[.0655, .0062], [.0740, .0062], [.0740, 0]], 6, press));
      const tail = press([0, 0, .070]), hose = curve([tail, add(tail, [.002, .000, .030]), add(tail, [-.012, -.010, .070]), [.030, consoleY(.18) + .008, .180], [.012, consoleY(.22) + .003, .222], [.010, consoleY(.24) - .010, .240]], near ? 5 : 2);
      out.push(piece('BRAKE_HOSE', tube(hose, .0042, { seg: near ? 8 : 5 }), 'steel', { crease: 60 })); black.push(spin([[-.006, .0110], [.002, .0110], [.004, .0062]], m, facing([.010, consoleY(.238), .238], [0, 1, 0], [0, 0, -1])));
      const bottle = facing([.0480, consoleY(.052) + .001, .052], [0, 1, .02], [0, 0, -1]); out.push(piece('FLUID_BOTTLE', spin([[0, 0], [0, .0150], [.030, .0160], [.036, .0150], [.038, .0110]], near ? 18 : 10, bottle), 'whiteWire')); black.push(spin([[.0375, .0140], [.0480, .0140], [.0495, .0125], [.0495, 0]], near ? 18 : 10, bottle)); alloy.push(spin([[.012, .0166], [.012, .0172], [.020, .0174], [.020, .0168]], near ? 18 : 10, bottle));
      dark.push(tube(curve([bottle([0, 0, .004]), bottle([-.020, .006, .004]), press([0, .013, .040])], near ? 4 : 2), .0028, { seg: 5 }));
    }
    // A pull handle for the fire system and a small tray behind it, both in reach of the belted driver.
    if (!far) {
      const pull = facing([-.062, consoleY(-.035) + .001, -.035], [0, 1, .09], [0, 0, -1]); black.push(panel(.056, .066, .006, .0050, pull, .0014, near ? 4 : 2)); prints.push(sticker('pull', .046, .0132, chain(by(0, -.0205, .0046), pull)));
      const tee = near ? 12 : 7, red = [tube([[-.019, .010, .030], [.019, .010, .030]].map(pull), .0056, { seg: tee }), spin([[.004, .0048], [.026, .0040]], tee, chain(by(0, .010, 0), pull))]; out.push(piece('FIRE_PULL', red, 'red')); alloy.push(spin([[.0046, .0090], [.0076, .0088], [.0084, .0070], [.0084, .0046]], tee, chain(by(0, .010, 0), pull)));
      const tray = facing([-.010, consoleY(.355) + .001, .355], [0, 1, 0], [0, 0, -1]), rim = (k, w) => roundRect(.150 - 2 * k, .130 - 2 * k, .014 - k, near ? 4 : 2).map(([u, v]) => tray([u, v, w]));
      black.push(loft([rim(-.001, -.001), rim(0, .0110), rim(.0015, .0125), rim(.0030, .0110), rim(.0040, .0022)], { caps: false })); dark.push(plate(roundRect(.144, .124, .011, near ? 4 : 2), .0028, { place: tray, back: false })); prints.push(sticker('seven', .066, .0315, chain(by(.002, 0, .0026), tray)));
    }
    out.push(piece('LEVER_KNOBS', copper, 'copper', { crease: 45 }), piece('LEVER_METAL', alloy, 'cage', { crease: 38 }), piece('LEVER_YOKES', lead, 'lead', { crease: 38 }), piece('CONSOLE_PARTS', black, PLASTIC, { crease: 45 }));
    if (!far) out.push(piece('CONSOLE_BOOTS', dark, 'dark', { crease: 60 }), piece('CONSOLE_PRINT', prints, 'paint'));
    return [...out, ...fix.pieces()];
  }

  // ---- the bare shell of the car: painted steel with pressed beads, floor plates, pedals, extinguisher -------------------
  const deckY = z => along([[.745, .495], [1.2, .520], [1.72, .560]], z)[0];
  const FLOOR = [[.660, -.7150, .790], [.655, -.7120, .56], [.68, -.71, .43], [.692, -.46, .16], [.692, -.20, .16], [.692, .05, .16], [.692, .30, .16], [.692, .60, .16], [.66, .655, .20], [.655, .715, .47], [.65, .745, .495]];
  // The flange behind the rear window: x, then z and height of its front edge and its height at the wall.
  const FLANGE = [[0, 1.632, .967, .959], [.15, 1.622, .968, .958], [.30, 1.575, .973, .954], [.40, 1.575, .967, .949], [.50, 1.565, .961, .941], [.56, 1.520, .960, .934], [.60, 1.520, .952, .929], [.672, 1.520, .929, .914]];
  // The board under the feet climbs to the front wall. k runs up along it from its foot, w stands off it.
  const board = facing([0, .16, -.46], [0, .25, .27], [0, .27, -.25]);
  function room(detail) {
    const near = detail === 'near', far = detail === 'far', out = [], fix = screws('ROOM', detail), petrol = [];
    const alu = [], sole = [], black = [], dark = [], copper = [], steel = [], prints = [];
    const across = (w, y, z, n = 3) => range(n, i => [lerp(-w, w, i / (n - 1)), y, z]);
    petrol.push(sheet(FLOOR.map(([w, z, y]) => across(w, y, z)), { out: [0, 1, 1] }));
    petrol.push(sheet([.745, 1.0, 1.25, 1.5, 1.72].map(z => across(.458, deckY(z), z)), { out: [0, 1, 0] }), sheet([across(.61, .550, 1.72), across(.61, .74, 1.727), across(.603, .818, 1.735)], { out: [0, 0, -1] }));
    // The skin of the car has no inside. So the wall goes on up to it, and a flange runs from there to the edge of the rear window.
    const wide = (far ? [.672, .56, .30, 0] : [.672, .60, .56, .50, .40, .30, .15, 0]).flatMap(x => x ? [x, -x] : [0]).sort((a, b) => a - b), rim = (x, k) => { const [z, a, b] = along(FLANGE, Math.abs(x)); return [x, lerp(a, b, k), lerp(z, 1.735, k)]; };
    petrol.push(sheet([wide.map(x => [x * .65 / .672, .818, 1.735]), wide.map(x => rim(x, 1))], { out: [0, 0, -1] }), sheet([0, .5, 1].map(k => wide.map(x => rim(x, k))), { out: [0, -1, 0] }));
    if (!far) {
      const down = (x, z) => facing([x, .16, z], [0, 1, 0], [0, 0, -1]);
      for (const x of [-.56, -.44, -.32, -.20]) petrol.push(bead(detail, down(x, .04), .30));
      for (const x of [-.46, -.26, .26, .46]) petrol.push(bead(detail, down(x, .40), .24));
      for (const x of [-.30, -.15, 0, .15, .30]) petrol.push(bead(detail, facing([x, deckY(1.02), 1.02], [0, 1, -.055], [0, 0, 1]), .36));
      for (const x of [-.20, 0, .20]) petrol.push(bead(detail, facing([x, deckY(1.50), 1.50], [0, 1, -.08], [0, 0, 1]), .24));
      for (const x of [-.40, -.20, 0, .20, .40]) petrol.push(bead(detail, facing([x, .335, .685], [0, -.22, -1]), .20, .02));
    }
    // The steel runs from the deck over the rear wheel houses and up to the quarter windows.
    const arch = z => .325 + Math.sqrt(Math.max(0, .381 ** 2 - (z - 1.275) ** 2)), wall = [[.575, .686, .702, .714], [.70, .655, .680, .704], [.80, .645, .668, .700], [.95, .632, .652, .692], [1.25, .612, .640, .675], [1.50, .600, .628, .642], [1.735, .584, .594, .600]];
    const zs = far ? [.745, .97, 1.12, 1.275, 1.43, 1.58, 1.735] : [.745, .85, .955, 1.0, 1.05, 1.11, 1.19, 1.275, 1.36, 1.44, 1.50, 1.55, 1.595, 1.66, 1.735];
    petrol.push(...paired([sheet(zs.map(z => {
      const [b, c, e] = along(wall, z), y = deckY(z), t = Math.max(y, arch(z)), k = Math.min(1, (t - y) / .02);
      return [[.4575, y - .002, z], [.4575, t - .020 * k, z], [.462, t - .006 * k, z], [.476, t, z], [b, z === .745 ? t : t + .004, z], [lerp(b, c, .5), Math.max(.70, t + .012), z], [c, .755, z], [e, .818, z]];
    }), { out: [-1, .6, 0] }), sheet([[.575, .16], [.655, .20], [.715, .47], [.745, .495]].map(([z, y]) => { const [b, c, e] = along(wall, z); return [[b - .002, y - .002 - .018 * smooth(.60, .72, z), z], [b, z === .745 ? y : y + .004, z], [lerp(b, c, .5), .70, z], [c, .755, z], [e, .818, z]]; }), { out: [-1, .1, 0] })]));
    out.push(piece('BARE_STEEL', petrol, 'petrol', { crease: 38 }));
    // Soft trim above it: a sill under the quarter window. Behind the window it ends under the lining of the pillar.
    const SILL = [[.60, .757, .911], [.80, .756, .919], [.90, .746, .928], [.93, .737, .940], [.96, .727, .955], [1.0, .717, .945], [1.1, .715, .932], [1.2, .712, .932], [1.3, .705, .932], [1.4, .700, .932], [1.47, .692, .931], [1.52, .672, .929], [1.735, .672, .914]];
    out.push(piece('PILLAR_PANELS', paired(sheet((far ? [.60, .90, 1.0, 1.3, 1.52, 1.735] : [.60, .70, .80, .90, .93, .96, 1.0, 1.1, 1.2, 1.3, 1.4, 1.47, 1.52, 1.62, 1.735]).map(z => {
      const e = along(wall, z)[2], [x, y] = along(SILL, z); return [[e, .818, z], [lerp(e, x, .55), lerp(.818, y, .30), z], [lerp(e, x, .90), lerp(.818, y, .68), z], [x, y, z]];
    }), { out: [-1, .4, 0] })), VINYL, { crease: 70 }));
    // The gap between the door card and the front wall.
    const post = doorYs(detail).filter(y => y >= .40).map(y => { const p = cardPoint(-.69, y); return [[.650, p[1], -.718], [p[0] + (y < .84 ? .007 : .002), p[1], -.688]]; });
    out.push(piece('KICK_PANELS', paired(sheet([...post, post.at(-1).map(p => [p[0], .835, p[2]])], { out: [-1, 0, .3] })), VINYL));
    // Padded trim on the inner side of the windscreen pillars. The cage runs along it.
    const pillar = [[.698, .824, -.590], [.683, .867, -.525], [.670, .905, -.450], [.654, .943, -.380], [.625, .986, -.300], [.606, 1.028, -.220], [.578, 1.074, -.140], [.549, 1.113, -.060], [.532, 1.139, .020], [.520, 1.152, .110]];
    out.push(piece('PILLAR_TRIM', paired(suede(tube(near ? curve(pillar, 2) : far ? pillar.filter((_, i) => i % 3 === 0) : pillar, .013, { seg: pick(detail, 12, 8, 4), up: [.42, .85, -.25], flat: [3.1, 1] }), p => [p[0] - p[1], p[2]])), 'suede', { crease: 70 }));

    // ---- floor plates and pedals ----
    const plateOn = (x, w, k0, k1) => plate(roundRect(w, k1 - k0, .016, near ? 4 : 2), .0040, { bevel: near ? .0010 : 0, place: chain(by(x, (k0 + k1) / 2, .0020), board) });
    if (!far) {
      for (const [x, w] of [[.375, .420], [-.385, .420]]) {
        sole.push(plateOn(x, w, .030, .245)); const flat = facing([x, .1620, -.290], [0, 1, 0], [0, 0, -1]); sole.push(plate(roundRect(w, .300, .016, near ? 4 : 2), .0040, { bevel: near ? .0010 : 0, place: flat }));
        for (const u of [-1, 1]) { for (const v of [-.130, .130]) fix.add(chain(by(u * (w / 2 - .018), v, .0040), flat), .0040); fix.add(chain(by(x + u * (w / 2 - .018), .225, .0060), board), .0040); }
        if (x > 0) for (let i = 0; i < 6; i++) dark.push(panel(.300, .0075, .0035, .0022, chain(by(0, -.105 + i * .040, .0040), flat), .0008, near ? 3 : 1)); // rough strips for the heels
      }
    }

    // ---- the extinguisher lies across the board on the passenger's side ----
    const R = .0545, L = .330, lying = chain(p => [p[2] - .385 + (L / 2 - .02) * -1, p[1] + .135, p[0] * -1 + R + .022], board); // spun along the car's width, its valve to the driver
    const m = pick(detail, 30, 16, 8);
    // The round ends: from the cylinder at x inwards to the radius `to`, seen from the end.
    const dome = (x, deep, to) => range(pick(detail, 8, 5, 3), (i, n) => { const end = Math.acos(to / R), a = end * (1 - i / (n - 1)); return [x + deep * Math.sin(a) / Math.sin(end), R * Math.cos(a)]; });
    out.push(piece('EXTINGUISHER', spin([[-.006, 0], [-.006, .030], ...dome(.026, -.026, .040), ...dome(L - .070, .056, .0200).reverse(), [L - .006, .0200], [L - .006, 0]], m, lying), 'bonePaint', { crease: 50 }));
    if (!far) {
      const wrap = range(near ? 21 : 9, (i, n) => i / (n - 1)), around = (t, w) => { const a = (t - .5) * 2.7; return lying([-(R + .0024) * Math.cos(a), -(R + .0024) * Math.sin(a), w]); }, label = new Shape();
      wrap.slice(1).forEach((b, i) => { const a = wrap[i], uv = (t, w) => inside(true, 'fire', w, t); label.add(new Shape().quad(around(a, .232), around(a, .072), around(b, .072), around(b, .232), uv(a, 0), uv(a, 1), uv(b, 1), uv(b, 0)).facing(p => sub(p, lying([0, 0, .15])))); }); prints.push(label);
      for (const w of [.052, .250]) { copper.push(spin([[w - .010, R + .0002], [w - .010, R + .0024], [w + .010, R + .0024], [w + .010, R + .0002]], m, lying)); black.push(box(.030, .046, .024, { bevel: near ? .003 : 0, place: chain(p => [p[2] - .385 - L / 2 + .02 + w, p[1] + .135, p[0] * -1 + .012], board) })); const clasp = chain(p => [R + .0040 - p[2] * -1, p[1], p[0] + w], p => [-p[0], p[1], p[2]], lying); steel.push(box(.018, .030, .0060, { bevel: near ? .0015 : 0, place: clasp })); }
      black.push(plate(roundRect(.300, .070, .010, near ? 4 : 2), .0045, { place: chain(by(-.385, .135, .0055), board) }));
      steel.push(spin([[L - .007, .0135], [L + .012, .0135], [L + .014, .0100], [L + .026, .0100]], near ? 14 : 7, lying)); // valve, two grips and the red pin
      const grip = (y0, y1, w0, w1) => tube([lying([-.004, y0, w0]), lying([-.012, (y0 + y1) / 2, w1]), lying([-.014, y1, w1])], 1, { section: [[-.009, -.0018], [.009, -.0018], [.009, .0018], [-.009, .0018]], up: [0, .68, .73] });
      black.push(grip(-.010, .085, L + .014, L + .018), grip(-.010, .080, L + .026, L + .040), spin([[0, .0085], [.012, .0085], [.014, .0070], [.014, 0]], near ? 12 : 6, chain(p => [p[2] * -1 - .010, p[0], p[1] + L + .006], lying)));
      out.push(piece('PULL_PIN', [tube([lying([-.026, .012, L + .021]), lying([.018, .012, L + .021])], .0016, { seg: 5 }), tube(circle(.0095, near ? 14 : 8).map(([a, b]) => lying([-.034 + a, .012, L + .021 + b])), .0013, { closed: true, seg: 5 })], 'red'));
      black.push(tube(curve([lying([.006, -.012, L + .008]), lying([.002, -.052, L + .012]), lying([-.022, -.066, L - .040]), lying([-.018, -.066, L - .150])], near ? 5 : 2), near ? .0062 : .0062, { seg: near ? 8 : 5 }));
    }

    // ---- the back: a battery in its box, a fuel cell under two copper straps, their lines, nothing else ----
    // Where a line leaves the back it goes down through a rubber ring in the floor.
    const dive = x => { black.push(spin([[-.002, .0125], [.0045, .0115], [.0055, .0085], [.0030, .0050]], near ? 12 : 6, facing([x, deckY(.79), .790], [0, 1, -.055]))); return [[x, deckY(.88) + .007, .880], [x, deckY(.815) + .009, .815], [x, deckY(.79) + .001, .790], [x, deckY(.785) - .030, .786]]; };
    if (!far) {
      const tray = facing([-.250, deckY(1.33) + .001, 1.33], [0, 1, -.06], [0, 0, -1]), bx = (w, h, d, u, v, z, r) => block(w, h, d, chain(by(u, v, z), tray), near ? r : 0);
      black.push(bx(.262, .182, .012, 0, 0, .006, .003), bx(.236, .156, .120, 0, 0, .070, .008), bx(.246, .166, .030, 0, 0, .143, .006)); for (const u of [.032, .056, .080, .104]) dark.push(panel(.012, .110, .005, .0022, chain(by(u, 0, .158), tray), .0004, 2));
      copper.push(tube([[0, -.0860, .010], [0, -.0860, .1610], [0, .0860, .1610], [0, .0860, .010]].map(tray), 1, { section: [[-.0012, -.012], [.0012, -.012], [.0012, .012], [-.0012, .012]], up: [1, 0, 0] })); prints.push(sticker('spark', .060, .040, chain(by(-.082, 0, .1575), tray)));
      for (const u of [-1, 1]) for (const v of [-1, 1]) fix.add(chain(by(u * .120, v * .080, .012), tray), .0045);
      for (const [u, list, end] of [[.090, dark, [.060, .30]], [.062, copper, [.030, .34]]]) list.push(tube(curve([tray([u, .080, .110]), tray([u, .115, .105]), tray([u + .02, .140, .040]), tray([u + end[0], .200, .010]), ...dive(-.150 + end[0])], near ? 5 : 2), .0058, { seg: near ? 7 : 4 }));
    }

    if (!far) {
      const cell = facing([.232, deckY(1.15) + .001, 1.15], [0, 1, -.055], [0, 0, -1]), bent = [[-.0012, -.012], [.0012, -.012], [.0012, .012], [-.0012, .012]];
      black.push(block(.352, .282, .012, chain(by(0, 0, .006), cell), near ? .003 : 0)); sole.push(block(.322, .252, .150, chain(by(0, 0, .087), cell), .014, near ? 2 : 1));
      for (const u of [-.118, .118]) { copper.push(tube([[u, -.1290, .010], [u, -.1290, .1640], [u, .1290, .1640], [u, .1290, .010]].map(cell), 1, { section: bent, up: [1, 0, 0] })); for (const v of [-.1360, .1360]) fix.add(chain(by(u, v, .012), cell), .0042); }
      // The lid with its ring of bolts, the filler cap with a milled edge and two joints for the lines.
      alu.push(plate(roundRect(.168, .136, .022, near ? 4 : 2), .0040, { bevel: near ? .0010 : 0, place: chain(by(0, 0, .1615), cell) }));
      for (const [u, v] of [[-.074, -.058], [0, -.060], [.074, -.058], [.075, 0], [.074, .058], [0, .060], [-.074, .058], [-.075, 0]]) fix.add(chain(by(u, v, .1655), cell), .0030);
      const cap = chain(by(.026, -.004, .1650), cell), k = near ? 16 : 7; steel.push(spin([[0, .0340], [.008, .0320], [.014, .0320]], pick(detail, 22, 12, 0), cap));
      copper.push(plate(range(k * 2, i => { const a = i * Math.PI / k, r = i % 2 ? .0345 : .0368; return [r * Math.cos(a), r * Math.sin(a)]; }), .0150, { bevel: .0016, place: chain(by(0, 0, .0120), cap) })); black.push(box(.0480, .0085, .0090, { bevel: near ? .002 : 0, place: chain(turn('z', 24), by(0, 0, .0310), cap) }));
      for (const [v, end] of [[.026, 0], [-.030, 1]]) {
        const joint = chain(by(-.046, v, .1650), cell); copper.push(spin([[0, .0080], [.0090, .0080], [.0090, .0060], [.0190, .0058], [.0190, 0]], near ? 8 : 6, joint));
        steel.push(tube(curve([joint([0, 0, .016]), joint([0, .004, .040]), cell([-.062 - .014 * end, .112, .200]), cell([-.070 - .018 * end, .152, .150]), cell([-.074 - .018 * end, .168, .070]), cell([-.084 - .018 * end, .190, .010]), ...dive(.118 - .022 * end)], near ? 5 : 2), .0052, { seg: near ? 7 : 4 }));
      }
      prints.push(sticker('plaque', .150, .035, facing(cell([.030, .1260, .108]), sub(cell([0, 1, 0]), cell([0, 0, 0])))), sticker('cell', .0900, .0387, facing(cell([.030, .1260, .058]), sub(cell([0, 1, 0]), cell([0, 0, 0])))));
    }

    // ---- a wide flat mirror on the cage bar, turned to the driver ----
    const glass = facing([0, 1.066, -.152], [.36, -.03, .92]), shape = (o, w) => o.map(([u, v]) => glass([u, v, w])), long = rounded([[-.146, -.022, .012], [.146, -.030, .012], [.150, .026, .014], [-.142, .030, .014]], near ? 6 : 2);
    out.push(piece('REAR_VIEW_HOUSING', loft([shape(long.map(([u, v]) => [u * .84, v * .32]), -.021), shape(inset(long, .007), -.016), shape(inset(long, .002), -.008), shape(long, .002), shape(inset(long, .0008), .0085), shape(inset(long, .0030), .0100), shape(inset(long, .0040), .0070)]), 'shell', { crease: 60 }),
      piece('REAR_VIEW_GLASS', plate(inset(long, .0036), .0016, { place: chain(by(0, 0, .0070), glass) }), 'mirrorGlass'));
    // Two rods leave the upper edge of its housing and run back over the glass to the bar above the windscreen.
    if (!far) for (const u of [-.070, .070]) {
      const a = glass([u, .026, -.0085]), b = [a[0] + (u > 0 ? -.010 : .010), 1.1130, .004], upward = sub(glass([0, 1, 0]), glass([0, 0, 0]));
      black.push(tube(near ? curve([a, add(a, [0, .014, .010]), b], 4) : [a, add(a, [0, .014, .010]), b], .0052, { seg: near ? 8 : 5 }), spin([[-.004, .0092], [.0040, .0092], [.0070, .0066]], near ? 12 : 6, facing(a, upward)));
    }

    out.push(...far ? [] : [piece('FLOOR_PLATES', sole, 'lead'), piece('ROOM_ALU', alu, 'alu', { crease: 40 }), piece('ROOM_BLACK', black, PLASTIC, { crease: 45 }), piece('ROOM_DARK', dark, 'dark', { crease: 60 }), piece('ROOM_COPPER', copper, 'copper', { crease: 45 }), piece('ROOM_STEEL', steel, 'steel', { crease: 45 }), piece('ROOM_PRINT', prints, 'paint', { crease: 60 })]);
    return [...out, ...fix.pieces()];
  }

  // ---- the front wall under the dash: pressed steel, the pedal box, bottles and lines of the brakes, looms, the line of the fire system ----
  // Beads pressed into sheet metal make it stiff: low rounded ridges with soft ends. They run along v of the frame `place`.
  const bead = (detail, place, long, w = .017, h = .0055, soft = .03) => {
    const n = detail === 'near' ? 7 : 4, a = Math.min(.45, soft / long / 2), rows = [[-.5, .0], [-.5 + a * .4, .55], [-.5 + a, 1], [.5 - a, 1], [.5 - a * .4, .55], [.5, 0]].map(([t, k]) => range(n, i => { const q = Math.PI * i / (n - 1); return place([-w * Math.max(.08, k) * Math.cos(q), long * t, h * k * Math.sin(q) - .0006]); }));
    return sheet(rows).facing(sub(place([0, 0, 1]), place([0, 0, 0])));
  };
  // A mat of shiny foil against heat, sewn in small squares. The tops of the squares catch the light one by one.
  const foil = (place, w, h, nu, nv, high = .0045) => sheet(range(2 * nv + 1, j => range(2 * nu + 1, i => place([w * (i / 2 / nu - .5), h * (j / 2 / nv - .5), i % 2 && j % 2 ? high : i % 2 || j % 2 ? high * .34 : .0004])))).facing(sub(place([0, 0, 1]), place([0, 0, 0])));
  // A small picture laid round something round. r: radius, w: length along the bend, h: height, both in metres. The middle looks along w of the frame.
  const wrapped = (name, r, w, h, place, n = 5) => {
    const s = new Shape(), at = (t, v) => { const a = (t - .5) * w / r; return place([-r * Math.sin(a), v, r * Math.cos(a)]); };
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; s.add(new Shape().quad(at(a, h / 2), at(a, -h / 2), at(b, -h / 2), at(b, h / 2), inside(true, name, a, 0), inside(true, name, a, 1), inside(true, name, b, 1), inside(true, name, b, 0)).facing(sub(at((a + b) / 2, 0), place([0, 0, 0])))); }
    return s;
  };
  // A band round a hose or a tube at p that runs along d.
  const band = (p, d, r, w = .006, seg = 9, thick = .0014) => spin([[-w / 2, r], [-w / 2, r + thick], [w / 2, r + thick], [w / 2, r]], seg, facing(p, d));
  const spring = (a, b, r, turns, wire, seg = 9) => { const F = facing(a, sub(b, a)), l = len(sub(b, a)), n = turns * seg; return tube(range(n + 1, i => { const q = i / seg * TAU; return F([r * Math.cos(q), r * Math.sin(q), l * i / n]); }), wire, { seg: 4, up: sub(b, a) }); };
  const wallZ = y => -.710 - .0154 * (y - .43), onWall = (x, y, w = 0) => facing([x, y, wallZ(y) + w], [0, .0154, 1]);
  function footwell(detail) {
    if (detail === 'far') return [];
    const near = detail === 'near', out = [], fix = screws('FOOT', detail), petrol = [], alu = [], steel = [], black = [], lead = [], copper = [], foils = [], sealer = [], rubber = [], bone = [], fluid = [], red = [], prints = [], wires = { teal: [], amber: [], ivory: [] };
    const m = near ? 14 : 8, k = near ? 10 : 6;
    // ---- pressed sheet and its joints ----
    const flat = (x, y) => chain(turn('z', 90), onWall(x, y));
    if (near) {
      for (const y of [.449, .477, .505, .533, .561]) petrol.push(bead(detail, flat(.5635, y), .158, .0092, .0052, .022));
      petrol.push(...[.4500, .4800].map(y => bead(detail, flat(.163, y), .040, .0092, .0045, .018)));
      // The board under the feet, seen between the plate on it and the wall: spot welds along the joint, foil against the heat of the engine.
      const weld = (x, y) => petrol.push(spin([[-.0004, .0050], [.0012, .0042], [.0015, 0]], 7, onWall(x, y)));
      for (let i = 0; i < 9; i++) { weld(.494 + i * .0175, .4365); weld(-.150 - i * .058, .4365); }
      const smear = (points, r) => sealer.push(tube(points.flatMap((p, i) => i ? range(9, j => mix(points[i - 1], p, (j + 1) / 9)) : [p]), t => r * (1 + .22 * Math.sin(t * 61) + .16 * Math.sin(t * 143)), { seg: 5 }));
      smear([[.150, .4300, -.7085], [.400, .4300, -.7085], [.646, .4300, -.7085]], .0042); smear([[-.134, .4300, -.7085], [-.400, .4300, -.7085], [-.646, .4300, -.7085]], .0042);
      smear([[.6530, .432, -.7090], [.6530, .585, -.7110]], .0036); smear([[.1398, .432, -.7085], [.1398, .560, -.7105]], .0036);
    }
    const heat = (u, w, nu) => { const at = chain(by(u, .307, .0012), board); foils.push(foil(at, w, .094, near ? nu : nu >> 2, near ? 5 : 1)); if (near) { const e = roundRect(w + .002, .096, .003, 1).map(([a, b]) => at([a, b, .0004])); foils.push(tube(e, .0016, { closed: true, seg: 4 })); for (let i = 0; i <= 5; i++) for (const v of [-.040, .040]) copper.push(spin([[.0010, .0052], [.0046, .0046], [.0058, .0026], [.0060, 0]], 8, chain(by((i / 5 - .5) * (w - .030), v, 0), at))); } };
    heat(.3975, .490, 24); heat(-.3950, .500, 24);
    if (near) { // the same foil on the side of the tunnel, where the pipe of the turbo passes
      const at = facing([.1402, .468, -.598], [1, 0, 0]); foils.push(foil(at, .190, .130, 9, 6)); foils.push(tube(roundRect(.192, .132, .003, 1).map(([a, b]) => at([a, b, .0004])), .0016, { closed: true, seg: 4 }));
      for (const u of [-.080, 0, .080]) for (const v of [-.054, .054]) copper.push(spin([[.0010, .0052], [.0046, .0046], [.0058, .0026], [.0060, 0]], 8, chain(by(u, v, 0), at)));
    }

    // ---- pedal box: a plate on the wall, cheeks with openings and one shaft for three pedals ----
    const base = (x, y, w = 0) => onWall(x, y, .0045 + w), BOX = [.331, .490], axle = [.545, -.640];
    alu.push(plate(roundRect(.300, .110, .010, near ? 4 : 1), .0050, { bevel: near ? .0012 : 0, place: onWall(...BOX, -.0005), back: false }));
    if (near) for (const [u, v] of [[-.139, .044], [-.139, -.043], [-.069, .046], [.046, .046], [.139, .044], [.139, -.043]]) fix.add(base(BOX[0] + u, BOX[1] + v), .0034);
    const cheek = [[-.7060, .503, .003], [-.6600, .508, .02], [-.6240, .528, .010], [-.6215, .556, .008], [-.6480, .572, .010], [-.7060, .578, .003]], side = x => p => [x + p[2], p[1], p[0]];
    for (const x of near ? [.1840, .2700, .3890, .4720] : [.1840, .4720]) {
      const o = ccw(rounded(cheek, near ? 3 : 1)), hole = circle(.0165, near ? 14 : 8).map(([a, b]) => [a - .6800, b + .5415]);
      lead.push(holed(o, hole, .0050, side(x - .0025), near ? .0008 : 0));
      if (near) { copper.push(spin([[.0025, .0135], [.0062, .0130], [.0070, .0110], [.0070, 0]], m, facing([x, ...axle], [x > .3 ? 1 : -1, 0, 0]))); lead.push(box(.020, .076, .0042, { bevel: .0010, place: base(x + (x > .3 ? .0115 : -.0115), .5400, .0020) })); for (const y of [.5130, .5660]) fix.add(base(x + (x > .3 ? .0130 : -.0130), y, .0040), .0028, true); }
    }
    steel.push(tube([[.1800, ...axle], [.4760, ...axle]], .0070, { seg: k }));
    const armAt = [], pedals = [[.226, .272, .052, .114, 3, 6, 22], [.330, .300, .068, .062, 4, 3, 24], [.430, .300, .064, .062, 4, 3, 24]];
    for (const [x, y, w, h, nx, ny, tilt] of pedals) {
      const pedal = chain(turn('x', tilt), by(x, y, -.560)), edge = roundRect(w + .010, h + .010, .009, near ? 4 : 2);
      alu.push(near ? drilled(w, h, nx, ny, Math.min(w / nx, h / ny) * .33, .0045, pedal) : panel(w, h, .002, .0045, pedal, .001, 1));
      alu.push(holed(edge, [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], .0070, chain(by(0, 0, -.001), pedal), near ? .0012 : 0)); black.push(panel(w - .004, h - .004, .002, .0008, chain(by(0, 0, -.0030), pedal), .0002, 1));
      // The arm is thicker at the shaft. A round boss with a copper bush carries it.
      const up = pedal([0, h * .10, -.004]), way = near ? curve([up, add(up, [0, .040, -.030]), [x, .430, -.632], [x, ...axle]], 3) : [up, [x, .430, -.632], [x, ...axle]], sec = [[-.0040, -.010], [.0040, -.010], [.0040, .010], [-.0040, .010]];
      steel.push(tube(way, t => lerp(.92, 1.25, t), { section: sec, up: [0, .3, 1] }), spin([[-.0110, .0135], [-.0095, .0150], [.0095, .0150], [.0110, .0135]], m, facing([x, ...axle], [1, 0, 0])));
      if (near) { copper.push(...[-1, 1].map(s => spin([[.0108, .0110], [.0135, .0105], [.0135, .0068]], m, facing([x, ...axle], [s, 0, 0])))); fix.add(chain(by(0, h * .02, .0040), pedal), .0030, true); }
      armAt.push(way);
    }
    // Three cylinders push through the wall: two for the brakes, joined by a bar for the balance, and one for the clutch.
    const rodY = .456, cylinder = x => {
      const c = base(x, rodY); alu.push(plate(rounded([[-.0225, -.0055, .005], [-.0100, -.0145, .006], [.0100, -.0145, .006], [.0225, -.0055, .005], [.0225, .0055, .005], [.0100, .0145, .006], [-.0100, .0145, .006], [-.0225, .0055, .005]], near ? 2 : 0), .0042, { bevel: near ? .0008 : 0, place: c, back: false }));
      if (near) for (const u of [-.0170, .0170]) fix.add(chain(by(u, 0, .0042), c), .0026, true);
      lead.push(spin([[.0040, .0125], [.0070, .0125], [.0085, .0108], [.0340, .0108], [.0355, .0124], [.0395, .0124], [.0400, .0100]], m, c));
      rubber.push(spin(near ? [[.0395, .0096], [.0425, .0114], [.0455, .0088], [.0485, .0106], [.0515, .0080], [.0545, .0096], [.0575, .0070], [.0590, .0040]] : [[.0395, .0100], [.0590, .0050]], m, c));
      steel.push(spin([[.0570, .0028], [.0780, .0028]], 6, c)); if (near) copper.push(spin([[.0610, .0054], [.0650, .0054], [.0650, .0026]], 6, c));
      return c;
    };
    for (const x of [.304, .356, .430]) cylinder(x);
    const clevis = x => { const p = base(x, rodY, .0725); for (const s of [-1, 1]) alu.push(box(.0026, .0130, .0200, { bevel: near ? .0005 : 0, place: chain(by(s * .0068, 0, .0040), p) })); alu.push(box(.0162, .0110, .0050, { place: chain(by(0, 0, -.0072), p) })); steel.push(tube([p([-.0105, 0, .0070]), p([.0105, 0, .0070])], .0026, { seg: 6 })); };
    clevis(.430); clevis(.226);
    steel.push(tube([[.2860, rodY, -.6335], [.3740, rodY, -.6335]], .0040, { seg: 6 }), ...[.304, .356].map(x => spin([[-.0062, .0068], [.0062, .0068]], 6, facing([x, rodY, -.6335], [1, 0, 0])))); copper.push(...[.2880, .3190, .3410, .3720].map(x => spin([[-.0022, .0072], [.0022, .0072]], 8, facing([x, rodY, -.6335], [1, 0, 0]))));
    if (near) { // the throttle has a cable with an adjuster and a spring that pulls the pedal back
      const c = base(.226, rodY); copper.push(spin([[0, .0085], [.0060, .0085], [.0060, .0055], [.0160, .0052], [.0170, .0030]], 6, c)); steel.push(tube([c([0, 0, .0150]), c([0, 0, .0700])], .0014, { seg: 4 }));
      copper.push(spring([.2380, .486, -.7040], [.2330, .484, -.6370], .0062, 8, .0011, 8)); steel.push(tube([[.2380, .486, -.7080], [.2380, .486, -.7020]], .0022, { seg: 5 }), tube([[.2255, .484, -.6345], [.2350, .484, -.6345]], .0020, { seg: 5 }));
    }

    // ---- the column: out of its cover comes a shaft with a joint, then it leaves through a rubber boot ----
    const J = onColumn([0, 0, -.2850]), end = [.312, .5210, wallZ(.521) + .003], down = unit(sub(end, J)), upper = facing(J, unit(sub(onColumn([0, 0, 0]), J)), [1, 0, 0]), lower = facing(J, down, [1, 0, 0]);
    steel.push(tube([onColumn([0, 0, -.2350]), upper([0, 0, .0140])], .0090, { seg: k }), tube([lower([0, 0, .0140]), end], .0090, { seg: k }));
    if (near) {
      for (const [f, q] of [[upper, 0], [lower, 90]]) { const g = chain(turn('z', q), f); lead.push(spin([[.0120, .0135], [.0135, .0145], [.0250, .0145], [.0265, .0120], [.0265, .0088]], m, g)); for (const s of [-1, 1]) lead.push(plate(rounded([[-.0075, -.0080, .006], [.0075, -.0080, .006], [.0110, .0160, .002], [-.0110, .0160, .002]], 3), .0040, { bevel: .0008, place: p => g([s * (.0095 + p[2]), p[0], p[1]]) })); copper.push(...[-1, 1].map(s => spin([[.0132, .0046], [.0148, .0040], [.0148, 0]], 8, facing(g([0, 0, 0]), sub(g([s, 0, 0]), g([0, 0, 0])))))); steel.push(tube([g([-.0125, 0, 0]), g([.0125, 0, 0])], .0034, { seg: 6 })); }
      fix.add(facing(upper([.0145, 0, .0195]), sub(upper([1, 0, 0]), upper([0, 0, 0]))), .0028, true);
    } else lead.push(spin([[-.016, .0150], [.016, .0150]], k, upper));
    const boot = base(end[0], end[1]); rubber.push(spin(near ? [[0, .0235], [.0030, .0230], [.0040, .0190], [.0080, .0205], [.0105, .0160], [.0140, .0175], [.0165, .0130], [.0200, .0142], [.0230, .0104], [.0270, .0112], [.0275, .0085]] : [[0, .0235], [.0040, .0210], [.0270, .0100]], near ? 16 : 8, chain(p => [p[0] + p[2] * .13, p[1] + p[2] * 1.10, p[2]], boot))); if (near) copper.push(band(mix(J, end, .60), down, .0108, .0050, 12));

    // ---- three bottles for the fluid of the brakes and the clutch on a rail, with their hoses ----
    if (near) {
      const railY = .5250; alu.push(plate(roundRect(.126, .0210, .004, 3), .0030, { bevel: .0008, place: onWall(.5600, railY, .0110) })); for (const x of [.5065, .6135]) { lead.push(spin([[0, .0070], [.0112, .0070]], 8, onWall(x, railY))); fix.add(onWall(x, railY, .0140), .0030); }
      [[.5240, 'fluidC', .430], [.5600, 'fluidF', .356], [.5960, 'fluidR', .304]].forEach(([x, label, to], i) => {
        const b = facing([x, .4880, -.6790], [0, 1, 0], [0, 0, -1]), z = -.6790;
        fluid.push(spin([[.0002, .0060], [0, .0125], [.0018, .0152], [.0040, .0160], [.0265, .0160]], 16, b)); bone.push(spin([[.0265, .0160], [.0440, .0160], [.0470, .0148], [.0480, .0120]], 16, b));
        black.push(spin([[.0262, .0162], [.0268, .0164], [.0274, .0162]], 16, b), plate(range(32, j => { const a = j * Math.PI / 16, r = j % 2 ? .0166 : .0178; return [r * Math.cos(a), r * Math.sin(a)]; }), .0110, { bevel: .0014, place: chain(by(0, 0, .0475), b) })); copper.push(spin([[.0584, .0060], [.0594, .0052], [.0594, 0]], 10, b));
        prints.push(wrapped(label, .01625, .0250, .0110, facing([x, .4990, z], [-.30, 0, 1]), 5));
        steel.push(band([x, railY, z], [0, 1, 0], .0161, .0070, 16, .0010)); alu.push(box(.0100, .0070, .0070, { place: by(x, railY, z - .0195) }));
        copper.push(spin([[0, .0046], [-.0060, .0046], [-.0060, .0030]].reverse(), 6, b));
        const low = [.4660, .4500, .4385][i], stop = to + .0118, deep = [-.6800, -.6880, -.6900][i], path = curve([[x, .4840, z], [x, .4740, z], [x - .012, low + .002, mix([z], [deep], .7)[0]], [Math.max(to + .046, x - .060), low, deep], [to + .030, low + .002, deep], [to + .017, rodY - .002, -.6865], [stop - .004, rodY, -.6865]], 5);
        rubber.push(tube(path, .0036, { seg: 6 })); copper.push(band([x, .4785, z], [0, 1, 0], .0037, .0036, 8), band([stop + .0035, rodY, -.6865], [1, 0, 0], .0037, .0036, 8));
      });
      // Two clamps hold the hoses together where they pass the pedal box.
      for (const [x, y, z] of [[.4900, .4665, -.6806], [.4900, .4500, -.6880], [.4900, .4385, -.6900]]) alu.push(band([x, y, z], [1, .02, 0], .0037, .0070, 8));
      alu.push(box(.0070, .0400, .0022, { bevel: .0006, place: by(.4900, .4530, -.6990) }), ...[[.4665, -.6900], [.4500, -.6950], [.4385, -.6965]].map(([y, z]) => box(.0070, .0026, .0140, { place: by(.4900, y - .0030, z) }))); fix.add(onWall(.4900, .4760, .0110), .0024, true); lead.push(spin([[0, .0050], [.0110, .0050]], 7, onWall(.4900, .4760)));
    }

    // ---- looms: they leave the car through rubber rings, and clips hold them ----
    const ring = (at, r) => { rubber.push(spin([[-.0010, r + .0085], [.0030, r + .0080], [.0045, r + .0062], [.0045, r + .0044], [.0085, r + .0036], [.0100, r + .0020], [.0095, r - .0002]], near ? 14 : 8, at)); };
    const clip = (p, d, r, foot, n) => { if (near) { alu.push(band(p, d, r, .0080, 10)); const s = unit(sub(foot, p)); alu.push(tube([add(p, mul(s, r)), add(foot, mul(s, -.0010))], 1, { section: [[-.0040, -.0009], [.0040, -.0009], [.0040, .0009], [-.0040, .0009]], up: n })); } };
    if (near) {
      const loom = curve([[.6330, .5560, -.6840], [.6330, .5300, -.6950], [.6330, .5000, -.6965], [.6310, .4740, -.6950], [.6300, .4620, -.7000], [.6300, .4600, -.7130]], 4); rubber.push(tube(loom, .0062, { seg: 8 })); ring(onWall(.6300, .4600), .0062);
      copper.push(band([.6330, .5540, -.6848], [0, .92, .38], .0063, .0070, 8)); clip([.6330, .5130, -.6962], [0, 1, 0], .0063, [.6330, .5130, -.7100], [0, 1, 0]);
      [['teal', -.0030, 0], ['amber', .0030, .0010], ['ivory', 0, -.0030]].forEach(([tone, a, b], i) => wires[tone].push(tube(curve([[.6330 + a, .5520, -.6856 + b], [.6330 + a * 1.4, .5680, -.6780 + b], [.6280 + a * 3 - i * .004, .5960, -.6620 + b * 2], [.6200 + a * 2, .6800, -.6480 + b]], 3), .0019, { seg: 5 })));
    }
    // On the other side the two thick looms of the engine computer go through the board.
    for (const [x, r, k0] of [[-.4320, .0075, .2960], [-.3580, .0060, .2960]]) { ring(chain(by(x, k0, .0040), board), r); }

    // ---- the fire system: a steel line from the bottle to both sides, with a nozzle at each end ----
    const run = .2500, up = .0105, line = [[.4600, run, up], [.1420, run, up]].map(board), other = [[-.1300, run, up], [-.6000, run, up]].map(board);
    steel.push(tube(line, .0032, { seg: near ? 7 : 4 }), tube(other, .0032, { seg: near ? 7 : 4 }));
    if (near) {
      for (const u of [.4300, .2800, .1650, -.1700, -.3300, -.5700]) { const p = board([u, run, up]); copper.push(band(p, [1, 0, 0], .0033, .0070, 8)); copper.push(box(.0070, .0100, .0016, { place: chain(by(u, run + .0072, up - .0065), board) }), box(.0070, .0016, .0070, { place: chain(by(u, run + .0036, up - .0035), board) })); }
      const nozzle = (u, s) => { const p = board([u, run, up]), aim = unit([-s * .35, .75, .60]); red.push(spin([[-.0100, .0078], [.0100, .0078]], 6, facing(p, [1, 0, 0])), spin([[.0040, .0050], [.0140, .0050], [.0155, .0092], [.0230, .0084], [.0240, .0066], [.0215, .0050], [.0215, 0]], 12, facing(p, aim))); };
      nozzle(.4650, 1); nozzle(-.6050, -1);
      const T = board([-.2350, run, up]); red.push(spin([[-.0130, .0075], [.0130, .0075]], 6, facing(T, [1, 0, 0])), spin([[0, .0062], [.0130, .0062]], 6, facing(T, sub(board([0, -1, 0]), board([0, 0, 0])))));
      steel.push(tube(curve([board([-.2350, run - .0120, up]), board([-.2350, run - .0350, up + .010]), board([-.2220, .1850, .0560]), board([-.2070, .1550, .0720])], 5), .0032, { seg: 7 }));
      copper.push(...[[.1445, 1], [-.1320, -1]].map(([x, s]) => spin([[-.0040, .0095], [.0050, .0095], [.0050, .0058], [.0120, .0056], [.0120, .0030]], 6, facing([x, ...board([0, run, up]).slice(1)], [s, 0, 0]))));
    }
    // ---- a rest for the left foot: a plate with openings, copper bars against slipping and our mark ----
    const rest = chain(turn('x', -1), by(.560, .1500, .0300), board);
    alu.push(near ? holed(roundRect(.072, .180, .012, 4), rounded([[-.022, .044, .005], [.022, .050, .005], [.022, .066, .005], [-.022, .060, .005]], 3), .0050, rest, .0012) : plate(roundRect(.072, .180, .012, 2), .0050, { place: rest }));
    for (const v of [-.066, -.046, -.026, -.006, .014]) copper.push(panel(.054, .0068, .0030, .0032, chain(by(0, v, .0048), rest), .0010, 2));
    black.push(...[-.070, .074].map(v => box(.044, .016, .034, { place: chain(by(0, v, -.0165), rest) })));
    if (near) { prints.push(sticker('tag', .054, .0143, chain(by(0, .0335, .0050), rest), .0008)); for (const [u, v] of [[-.028, .082], [.028, .082], [-.028, -.082], [.028, -.082]]) fix.add(chain(by(u, v, .0050), rest), .0026, true); }

    out.push(piece('FOOT_ALU', alu, 'alu', { crease: 40 }), piece('FOOT_STEEL', steel, 'steel', { crease: 45 }), piece('FOOT_BLACK', black, PLASTIC, { crease: 45 }), piece('FOOT_LEAD', lead, 'lead', { crease: 42 }), piece('FOOT_COPPER', copper, 'copper', { crease: 45 }), piece('FOOT_RUBBER', rubber, 'gasket', { crease: 60 }), piece('FOOT_FOIL', foils, 'heatShield', { crease: 20 }));
    if (near) out.push(piece('FOOT_BEADS', petrol, 'petrol', { crease: 50 }), piece('FOOT_SEALER', sealer, 'blueGrey', { crease: 70 }), piece('FLUID_TANKS', bone, 'whiteWire', { crease: 50 }), piece('FLUID_LEVEL', fluid, 'yellowWire', { crease: 50 }), piece('FIRE_NOZZLES', red, 'red', { crease: 45 }), piece('FOOT_PRINT', prints, 'paint'), ...Object.entries(wires).map(([tone, list]) => piece('FOOT_WIRES_' + tone.toUpperCase(), list, tone, { crease: 60 })));
    return [...out, ...fix.pieces()];
  }

  // ---- the roll cage: thin tubes along pillars and roof, plates in the corners, pads near the heads ----------------------
  function cage(detail) {
    const near = detail === 'near', far = detail === 'far', out = [], bars = [], plates = [], welds = [], pads = [], ties = [], cable = [], clips = [], fix = screws('CAGE', detail), r = .0175, seg = pick(detail, 14, 8, 5);
    // A bent pipe: straight between the corners, with a round bend in each.
    const corners = (points, bend) => points.flatMap((p, i) => {
      if (!i || i === points.length - 1) return [p];
      const a = add(p, mul(unit(sub(points[i - 1], p)), bend)), b = add(p, mul(unit(sub(points[i + 1], p)), bend)), n = pick(detail, 6, 4, 2);
      return range(n + 1, k => { const t = k / n; return mix(mix(a, p, t), mix(p, b, t), t); });
    }), bent = (points, bend = .09, radius = r) => tube(corners(points, bend), radius, { seg });
    const mirrored = p => [-p[0], p[1], p[2]], twice = pts => [pts, pts.map(mirrored)];
    // Seen from the driver's eye the front tube lies exactly on the pillar, so it hides nothing of the road.
    const FRONT = [[.640, .165, -.425], [.641, .640, -.470], [.655, .862, -.489], [.504, 1.125, .004], [.460, 1.149, .640]], HOOP = [[.605, .165, .665], [.612, .800, .668], [.500, 1.150, .668], [-.500, 1.150, .668], [-.612, .800, .668], [-.605, .165, .665]];
    for (const pts of twice(FRONT)) bars.push(bent(pts, .075));
    bars.push(bent(HOOP, .09, .0195), bent([FRONT[3], mirrored(FRONT[3])].map(p => add(p, [0, -.002, .010])), 0)); // main hoop and the bar over the windscreen
    const spine0 = BAR; bars.push(tube([[.606, spine0[0], spine0[1]], [-.606, spine0[0], spine0[1]]], r, { seg }), tube([[-.520, 1.090, .668], [.598, .330, .665]], r, { seg })); // belts hang on the first one
    const side = [[.6365, .470, -.458], [.640, .500, .060], [.609, .560, .660]]; for (const pts of twice(side)) bars.push(bent(pts, .16));
    const STAY = [[.4844, 1.1286, .668], [.535, .712, 1.300]]; for (const pts of twice(STAY)) bars.push(bent(pts, 0)); // from the middle of the bend of the hoop
    bars.push(tube([[.500, .905, .985], [-.500, .905, .985]], r, { seg }));
    out.push(piece('CAGE_BARS', bars, CAGE, { crease: 50 }));
    // The cross bar in the back joins the towers of the rear springs: copper, with a plate at both ends.
    const TOWER = [.520, .742, 1.300], brace = [[.512, .7230, 1.330], [.470, .790, 1.330], [-.470, .790, 1.330], [-.512, .7230, 1.330]];
    out.push(piece('TOWER_BRACE', [bent(brace, .05, .0150), ...far ? [] : [-1, 1].map(s => spin([[-.0010, .0205], [.0030, .0200], [.0055, .0160], [.0065, .0148]], near ? 14 : 8, facing([s * .5120, .7240, 1.330], [0, 1, 0], [0, 0, -1])))], 'copper', { crease: 50 }));
    if (far) return out;

    // Welds: a slightly thicker ring where one tube ends on another.
    const weld = (p, d, w = r) => welds.push(spin([[-.004, w], [.000, w + .0029], [.009, w]], pick(detail, 13, 9, 0), facing(p, d)));
    for (const s of [-1, 1]) { weld([s * .585, BAR[0], BAR[1]], [-s, 0, 0]); { const way = unit(sub(STAY[1], STAY[0])), p = add(STAY[0], mul(way, .0265)); weld([s * p[0], p[1], p[2]], [s * way[0], way[1], way[2]]); } weld([s * .498, 1.122, .014], [-s, 0, 0]); weld([s * .6385, .4712, -.436], [0, .06, 1]); weld([s * .6100, .558, .640], [s * .05, -.1, -1]); weld([s * .495, .905, .985], [-s, 0, 0]); }
    weld([-.4935, 1.0720, .668], [1, -.68, 0]); weld([.585, .339, .665], [-1, .68, 0]);
    // Corner plates with a round opening. Three points of the corner and its middle opening, both sides alike.
    const gusset = (o, a, b, la, lb, hole = .010) => {
      const U = unit(a), N = unit(cross(U, b)), V = cross(N, U), dir = [dot(unit(b), U), dot(unit(b), V)], p = frame(add(o, mul(N, -.0014)), U, V, N), tri = rounded([[0, 0, .004], [la, 0, .006], [dir[0] * lb, dir[1] * lb, .006]], near ? 3 : 1), c = [(la + dir[0] * lb) * .30, dir[1] * lb * .30];
      return holed(ccw(tri), circle(hole, near ? 14 : 8).map(([x, y]) => [x + c[0], y + c[1]]), .0028, p, 0);
    };
    for (const m of [p => p, mirrored]) {
      plates.push(gusset(m([.504, 1.124, .010]), m([-1, 0, 0]), m([.55, -.96, -1.80]), .085, .105)); // header and front pillar
      plates.push(gusset(m([.460, 1.145, .655]), m([.04, -.005, -1]), m([-1, 0, .02]), .090, .090)); // roof bar and hoop
      plates.push(gusset(m([.606, .800, .668]), m([-1, 0, 0]), m([-.02, -1, 0]), .080, .080)); plates.push(gusset(m([.6365, .474, -.452]), m([0, 1, -.05]), m([.01, .05, 1]), .085, .095));
      const foot = facing(m([.640, .1605, -.425]), [0, 1, 0], [0, 0, -1]), foot2 = facing(m([.605, .1605, .600]), [0, 1, 0], [0, 0, -1]);
      plates.push(panel(.080, .100, .008, .0050, foot, .001, near ? 3 : 1)); for (const u of [-.029, .029]) for (const v of [-.039, .039]) fix.add(chain(by(u, v, .0050), foot), .0042);
      plates.push(panel(.080, .060, .008, .0050, foot2, .001, near ? 3 : 1)); for (const u of [-.027, .027]) fix.add(chain(by(u, .008, .0050), foot2), .0042);
      const tower = facing(m([TOWER[0], TOWER[1] - .024, TOWER[2]]), [0, 1, 0], [0, 0, -1]); plates.push(panel(.098, .098, .024, .0060, tower, .0014, near ? 5 : 2)); for (const a of [0, 120, 240]) { const q = turn('z', a)([0, .036, .0060]); fix.add(chain(by(...q), tower), .0052); }
    }
    out.push(piece('CAGE_PLATES', plates, CAGE), piece('CAGE_WELDS', welds, CAGE, { crease: 60 }));
    // Foam near the driver's head and at the elbows, closed with copper ties.
    const foam = (a, b, w = .0270) => { const d = unit(sub(b, a)), l = len(sub(b, a)), p = facing(a, d); pads.push(spin([[-.004, r + .0005], [0, w - .003], [.004, w], [l - .004, w], [l, w - .003], [l + .004, r + .0005]], pick(detail, 14, 8, 0), p)); for (const k of [.12, .50, .88]) ties.push(spin([[l * k - .0026, w - .0004], [l * k - .0018, w + .0018], [l * k + .0018, w + .0018], [l * k + .0026, w - .0004]], pick(detail, 14, 8, 0), p)); };
    for (const pts of [FRONT, FRONT.map(mirrored)]) foam(mix(pts[3], pts[4], .16), mix(pts[3], pts[4], .82));
    for (const pts of twice(side)) foam(mix(pts[1], pts[2], .32), mix(pts[1], pts[2], .78), .0245);
    // The cable of the lamps comes out of the padded edge of the dash and climbs the front tube on the side of the seats, held by copper clamps.
    if (near) for (const m of [p => p, mirrored]) {
      const all = corners([FRONT[1], FRONT[2], mix(FRONT[2], FRONT[3], .5), FRONT[3], mix(FRONT[3], FRONT[4], .2)].map(m), .075), step = all.map((p, i) => i ? len(sub(p, all[i - 1])) : 0), run = step.map((_, i) => step.slice(0, i + 1).reduce((a, b) => a + b, 0)), total = run.at(-1);
      const seat = t => { const i = Math.min(all.length - 1, Math.max(1, run.findIndex(l => l >= t * total - 1e-9))), p = mix(all[i - 1], all[i], clamp((t * total - run[i - 1]) / Math.max(1e-9, step[i]), 0, 1)), d = unit(sub(all[i], all[i - 1])), e = sub([m([.12, 0, 0])[0], 1.0, .22], p); return { p, d, n: unit(sub(e, mul(d, dot(e, d)))) }; };
      const on = t => { const q = seat(t); return add(q.p, mul(q.n, r + .0034)); };
      const out0 = m([1, 0, 0])[0] > 0 ? [[.663, .703, -.526], [.638, .692, -.507], [.6215, .700, -.480]] : [[.663, .692, -.522], [.638, .681, -.503], [.6215, .690, -.478]]; // on the right it stays clear of the vent
      cable.push(tube([...curve([...out0.map(m), on(.105)], 3), ...range(22, i => on(lerp(.14, .97, i / 21)))], .0030, { seg: 5 }));
      for (const t of [.155, .34, .56, .77]) { const q = seat(t), flat = (w, r0, r1, c, k) => clips.push(spin([[-w, r0], [-w * .8, r1], [w * .8, r1], [w, r0]], k, facing(c, q.d))); flat(.0042, r + .0002, r + .0016, q.p, 14); flat(.0042, .0032, .0044, on(t), 8); }
    }
    if (near) out.push(piece('CAGE_CABLE', cable, 'gasket', { crease: 60 }), piece('CAGE_CLIPS', clips, 'copper', { crease: 40 }));
    foam([.300, BAR[0], BAR[1]], [.090, BAR[0], BAR[1]].map((v, i) => i ? v : .092), .0238);
    out.push(piece('CAGE_PADS', pads, 'cloth', { crease: 50 }), piece('CAGE_TIES', ties, 'copperPaint'));
    return [...out, ...fix.pieces()];
  }

  return { build: ({ detail = 'near' } = {}) => [dashboard, steering, seats, doors, console_, room, footwell, cage].flatMap(build => build(detail)) };
}
module.exports = interior;
