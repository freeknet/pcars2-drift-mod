// Wheels, tyres and brakes of the Boss 427. Axle is x, outside is +x, the right side gets a mirrored copy with its words turned back.
//   centre   flat dark gunmetal mesh: ten Y spokes, twenty legs. Its face is hollow: 0 at the ring, 47 mm deeper at the hub [measured in the photos]
//   rim      gloss black, bolted, a deep step and a wide lip
//   tyre     semi-slick with one net of big slanted blocks over the whole width, white TOYO and PROXES
//   brakes   drilled and vented disc on a bell, red six-piston caliper. In front it hangs on the donor's CALIPER node, behind on the body
// Sizes are those of the front wheel. The middle of the rear one is `k` times as wide. Depths x are counted from the face of the mesh ring.
// Interface of the module: NOTES.md. Pictures: textures(), one sheet for the metal and one for the side wall.
'use strict';
const S = require('../delorean/textures/shapes');
const T = require('../delorean/textures/sheet');
const { Shape, TAU, lerp, clamp, smooth, range } = S;
const pick = (detail, near, mid, far) => ({ near, mid, far })[detail];
const CORNERS = [['LF', 1, 'front'], ['RF', -1, 'front'], ['LR', 1, 'rear'], ['RR', -1, 'rear']];

// h: half of the tyre width. deep: from the lip back to the mesh. flange: the visible edge of the rim, it stands above the seat of the tyre.
const spec = (w, rear) => {
  const h = w.width / 2, deep = rear ? .114 : .064, k = rear ? 1.06 : 1;
  return { rear, h, deep, k, F: w.rimRadius, flange: w.rimRadius + .0185, face: h - deep, edge: deep - .003, R: MESH.R * k };
};

// ---- the wheel centre, measured ------------------------------------------------------------------------------------------------
// Everything is drawn flat first: s along the middle of a window (or of a spoke), w across it.
const MESH = {
  R: .190, Rin: .1808, hub: .0705, pad: .0645, pcd: .05715, step: TAU / 10, phase: Math.PI / 2,
  floor: -.080, back: -.0885, // the plate that the nuts press on, and the rear side of the hub
  slot: { half: .0115, deep: .0120 } // every second window has a milled channel to the nut beside it
};
// A smooth line through [place, value] pairs. Outside of them it stays level.
function contour(rows) {
  const n = rows.length, slope = rows.map((_, i) => { const a = rows[Math.max(0, i - 1)], b = rows[Math.min(n - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); });
  return v => {
    if (v <= rows[0][0]) return rows[0][1];
    if (v >= rows[n - 1][0]) return rows[n - 1][1];
    let i = 0; while (v > rows[i + 1][0]) i++;
    const [x, y] = rows[i], [X, Y] = rows[i + 1], d = X - x, t = (v - x) / d, u = 1 - t;
    return u * u * (1 + 2 * t) * y + t * t * (3 - 2 * t) * Y + d * t * u * (u * slope[i] - t * slope[i + 1]);
  };
}
const front = contour([[.066, -.0492], [.0705, -.0468], [.086, -.0378], [.105, -.0268], [.127, -.0157], [.150, -.0074], [.172, -.0011], [.1808, 0]]);
const rear = contour([[.066, -.0885], [.078, -.0760], [.092, -.0600], [.112, -.0480], [.135, -.0365], [.160, -.0258], [.1808, -.0190], [.190, -.0185]]);

const cart = (r, a) => [r * Math.cos(a), r * Math.sin(a)], angle = ([s, w]) => Math.atan2(w, s), radius = ([s, w]) => Math.hypot(s, w);
// A round corner at c between a and b.
function fillet(a, c, b, r, n) {
  const way = q => { const x = q[0] - c[0], y = q[1] - c[1], l = Math.hypot(x, y); return [x / l, y / l]; }, A = way(a), B = way(b), half = Math.acos(clamp(A[0] * B[0] + A[1] * B[1], -1, 1)) / 2;
  const m = way([c[0] + A[0] + B[0], c[1] + A[1] + B[1]]), o = [c[0] + m[0] * r / Math.sin(half), c[1] + m[1] * r / Math.sin(half)], t = r / Math.tan(half), P = [c[0] + A[0] * t, c[1] + A[1] * t], Q = [c[0] + B[0] * t, c[1] + B[1] * t];
  const u = Math.atan2(P[1] - o[1], P[0] - o[0]); let v = Math.atan2(Q[1] - o[1], Q[0] - o[0]) - u; v -= TAU * Math.round(v / TAU);
  return range(n + 1, i => [o[0] + r * Math.cos(u + v * i / n), o[1] + r * Math.sin(u + v * i / n)]);
}
// Where the open side lies at each point of an outline. The outlines start and end on a line of symmetry.
function openings(list) {
  const way = (p, q) => { const x = q[0] - p[0], y = q[1] - p[1], l = Math.hypot(x, y) || 1; return [y / l, -x / l]; }, n = list.length;
  return list.map((p, i) => {
    if (i === 0 && p[1] < 1e-9) return [1, 0];
    if (i === n - 1) return [-1, 0];
    const a = i ? way(list[i - 1], p) : way(p, list[1]), b = way(p, list[i + 1]), s = 1 / Math.max(.5, 1 + a[0] * b[0] + a[1] * b[1]);
    return [(a[0] + b[0]) * s, (a[1] + b[1]) * s];
  });
}
const DRAWN = new Map();
// Half of a big window and half of the small window in the fork beside it, from the hub to the ring. nut: the big window has the channel.
function windows(detail, nut) {
  const key = detail + nut; if (DRAWN.has(key)) return DRAWN.get(key);
  const c = pick(detail, { round: 4, trunk: 2, tip: 2, side: 2, corner: 3, arc: 2 }, { round: 2, trunk: 1, tip: 2, side: 1, corner: 2, arc: 1 }, { round: 1, trunk: 1, tip: 1, side: 1, corner: 1, arc: 1 });
  const { Rin } = MESH, inner = .086, wide = .0249, leg = .0064, r1 = .0145, c1 = [inner, .0187], on = [.108, .0228];
  // The big window. Its inner end is a flat bow, its sides stand almost upright.
  const lean = Math.atan2(on[1] - c1[1], on[0] - c1[0]), low = c1[1] - r1 / Math.tan((Math.PI / 2 + lean) / 2), last = Math.PI / 2 - lean, bow = a => [inner + r1 * (1 - Math.cos(a)), low + r1 * Math.sin(a)];
  const start = nut ? Math.asin((MESH.slot.half - low) / r1) : 0, ring = [Math.sqrt(Rin ** 2 - wide ** 2), wide], arc = Math.asin(wide / Rin), e1 = bow(last);
  const cornerB = fillet([.140, .0246], ring, [ring[0] + .01 * Math.sin(arc), ring[1] - .01 * Math.cos(arc)], .0085, c.corner), s3 = cornerB[0], side = contour([e1, on, [.121, .0246], [.140, .0248], s3]);
  // The small window: a drop with its tip towards the hub.
  const tip = .1210, a2 = Math.PI / 10 - arc - leg / Rin, far = cart(Rin, a2), beta = Math.atan2(far[1], far[0] - tip), r2 = .0045, mid = tip + r2 / Math.sin(beta), drop = range(c.tip + 1, i => { const a = (Math.PI / 2 - beta) * i / c.tip; return [mid - r2 * Math.cos(a), r2 * Math.sin(a)]; });
  const cornerA = fillet([tip, 0], far, [far[0] + .01 * Math.sin(a2), far[1] - .01 * Math.cos(a2)], .0072, c.corner), A = [...drop, ...range(c.side - 1, i => S.mix(drop.at(-1), cornerA[0], (i + 1) / c.side)), ...cornerA];
  const top = (p) => range(c.arc, i => cart(Rin, angle(p) * (1 - (i + 1) / c.arc)));
  A.push(...top(cornerA.at(-1)));
  // The leg ends where the small window is widest. From there on the ring begins.
  const ends = A.reduce((m, p, i) => angle(p) > angle(A[m]) + 1e-9 ? i : m, 0), first = .1205;
  const B = [...(nut || detail === 'far' ? [] : [[inner, 0]]), ...range(c.round + 1, i => bow(lerp(start, last, i / c.round)))];
  if (detail === 'far') B[0] = [inner, 0];
  const at = { hub: B.length - 1 };
  B.push(...range(c.trunk, i => { const s = lerp(e1[0], first, (i + 1) / c.trunk); return [s, side(s)]; })); at.fork = B.length - 1;
  B.push(...range(ends, i => { const s = lerp(first, s3[0], (i + 1) / ends); return [s, side(s)]; })); at.leg = B.length - 1;
  B.push(...cornerB.slice(1), ...top(cornerB.at(-1)));
  const floor = nut ? [[inner, 0], [inner, low], ...range(2, i => bow(start * (i + 1) / 2))] : [];
  const out = { A, B, at, ends, floor, nA: openings(A), nB: openings(B), trunk: c.trunk }; DRAWN.set(key, out); return out;
}
// A point of the drawing as [radius, angle], both counted from the middle of the big window.
const fromB = p => [radius(p), angle(p)], fromA = p => [radius(p), Math.PI / 10 - angle(p)];

// All spokes with hub and ring. Half of one window with half of a spoke is drawn, and that is repeated twenty times.
function centre(detail) {
  const near = detail === 'near', far = detail === 'far', bevel = far ? 0 : .0021, turns = pick(detail, 2, 1, 0), cols = pick(detail, 3, 2, 1), D = front, { R, Rin, hub, pad, pcd, slot, floor } = MESH;
  const out = { face: new Shape(), edges: new Shape(), sides: new Shape(), hub: new Shape(), slots: new Shape() }, at = (x, [r, a]) => [x, r * Math.cos(a), r * Math.sin(a)];
  const quad = (to, look, ...p) => { const s = new Shape().quad(...p); to.add(s.facing(look)); };
  for (const nut of far ? [false] : [true, false]) {
    const { A, B, at: k, ends, floor: channel, nA, nB, trunk } = windows(detail, nut), kit = { face: new Shape(), edges: new Shape(), sides: new Shape(), hub: new Shape(), slots: new Shape() };
    const inset = (p, n, d) => [p[0] - n[0] * d, p[1] - n[1] * d], iB = B.map((p, i) => fromB(inset(p, nB[i], bevel))), iA = A.map((p, i) => fromA(inset(p, nA[i], bevel)));
    if (!nut) iB[0][1] = 0;
    iB.at(-1)[1] = 0; iA[0][1] = iA.at(-1)[1] = Math.PI / 10;
    const across = (p, q) => range(cols + 1, j => S.mix(p, q, j / cols)), strip = (to, look, rows) => { for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < rows[i].length - 1; j++) quad(to, look, rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]); }, up = [1, 0, 0], flat = row => row.map(p => at(D(p[0]), p));
    // The hub: from its edge out to the bow of the window and the foot of the spoke.
    const spine = i => [lerp(.0985, A[0][0] - bevel, i / trunk), Math.PI / 10], foot = [...iB.slice(0, k.hub), ...across(iB[k.hub], spine(0))], a0 = nut ? Math.asin(slot.half / hub) : 0, a1 = foot[0][1];
    const low = foot.map(([, a]) => [hub + bevel * .6, lerp(a0, Math.PI / 10, (a - a1) / (Math.PI / 10 - a1))]);
    const hubRows = far ? [low, foot] : [low, low.map((p, i) => S.mix(p, foot[i], .5)), foot];
    strip(kit.face, up, hubRows.map(flat));
    strip(kit.face, up, range(trunk + 1, i => flat(across(iB[k.hub + i], spine(i)))));
    strip(kit.face, up, range(ends + 1, i => flat(across(iB[k.fork + i], iA[i]))));
    // The ring. Its outer edge has the same corners as the way along the windows, so nothing gapes.
    const under = [...iB.slice(k.leg + 1).reverse(), ...across(iB[k.leg], iA[ends]), ...iA.slice(ends + 1)], turnsOf = under.map(([, a]) => a), rim = r => turnsOf.map(a => [r, a]);
    strip(kit.face, up, [flat(under), flat(rim(R - bevel * .6))]);
    const out1 = p => [0, p[1], p[2]]; let row = flat(rim(R - bevel * .6));
    if (!far) { const next = rim(R).map(p => at(-bevel * .6, p)); strip(kit.edges, p => [1, p[1] * 9, p[2] * 9], [row, next]); row = next; }
    strip(kit.sides, out1, [row, rim(R).map(p => at(-.0062, p))]);
    // Rounded edge and side of every window. The wall leans a little, so that one sees it from the front.
    const wall = (list, normals, place, skip) => {
      const lines = list.map((p, i) => {
        const n = normals[i], q = place(inset(p, n, bevel)), x = D(q[0]), skin = [at(x, q)];
        for (let t = 1; t <= turns; t++) { const w = t / turns * Math.PI / 2; skin.push(at(x - bevel * (1 - Math.cos(w)), place(inset(p, n, bevel * (1 - Math.sin(w)))))); }
        const m = D(radius(p)) - slot.deep, b = rear(radius(p)), drawnIn = d => place(inset(p, n, -d));
        return { skin, wall: far ? [skin.at(-1), at(b, drawnIn(.0008))] : [skin.at(-1), at(m, drawnIn(.0003)), at(b, drawnIn(.0016))], look: at(0, place(inset(p, n, -.01))).map((v, j) => v - at(0, place(p))[j]) };
      });
      for (let i = 0; i < lines.length - 1; i++) {
        const [a, b] = [lines[i], lines[i + 1]], look = S.add(a.look, b.look);
        for (let j = 0; j < a.skin.length - 1; j++) quad(kit.edges, S.add(S.unit(look), [1, 0, 0]), a.skin[j], a.skin[j + 1], b.skin[j + 1], b.skin[j]);
        for (let j = skip ? 1 : 0; j < a.wall.length - 1; j++) quad(kit.sides, look, a.wall[j], a.wall[j + 1], b.wall[j + 1], b.wall[j]);
      }
      return lines;
    };
    const lB = wall(B, nB, fromB), lA = wall(A, nA, fromA);
    if (!far) {
      // The hollow of the hub with a pocket for every nut. low holds the corners of the face, so both meet point for point.
      const deep = D(hub) - slot.deep, round = a => { const q = pcd * Math.sin(a), n = .0136; return nut && Math.abs(q) < n ? pcd * Math.cos(a) + Math.sqrt(n * n - q * q) : 0; }, turnOf = (nut ? [0, a0 / 2] : []).concat(low.map(p => p[1])), open = turnOf.length - low.length;
      const inward = p => [0, -p[1], -p[2]], line = (x, r, from = 0) => turnOf.slice(from).map(a => at(x, [typeof r === 'function' ? r(a) : r, a]));
      const edge = line(D(hub) - bevel * .6, hub, open), base = a => Math.max(pad, round(a)), shelf = a => Math.max(hub - .0008, round(a) * .996);
      strip(kit.edges, p => [1, -p[1] * 9, -p[2] * 9], [flat(low), edge]);
      strip(kit.sides, inward, [edge, line(deep, shelf, open)]);
      strip(kit.sides, inward, [line(deep, shelf), line(lerp(deep, floor, .55), a => Math.max(lerp(hub, pad, .55), round(a))), line(floor, base)]);
      strip(kit.hub, up, [line(floor, base), line(floor, .0440)]);
      if (nut) {
        // The channel from the pocket to the window: a floor and two upright sides.
        const lip = channel.map((p, i) => { const n = i ? openings([...channel, ...B.slice(1, 3)])[i] : [1, 0], q = [p[0] + n[0] * .0003, p[1] + n[1] * .0003]; return at(D(radius(p)) - slot.deep, fromB(q)); }), gate = lB[0].wall[1]; lip[lip.length - 1] = gate;
        const home = turnOf.slice(0, open + 1).map(a => at(deep, [shelf(a), a]));
        zip(kit.slots, home, lip, up);
        for (let i = 0; i < channel.length - 1; i++) { const b = p => at(rear(radius(p)), fromB([p[0] + .0016, p[1]])), n = [0, 1, 0]; quad(kit.sides, n, lip[i], lip[i + 1], i === channel.length - 2 ? lB[0].wall[2] : b(channel[i + 1]), b(channel[i])); }
        const loop = [...hubRows.map(r => flat(r)[0]), ...lB[0].skin.slice(1), gate, home.at(-1), edge[0]], cut = S.flatCut(loop), side = new Shape(); for (const t of cut) side.tri(...t.map(i => loop[i])); kit.slots.add(side.facing([0, 0, -1]));
      }
    }
    // Mirror the half, then set it at its places round the axle.
    for (const [name, shape] of Object.entries(kit)) {
      const both = new Shape().add(shape, shape.map(([x, a, b]) => [x, a, -b])), every = far ? 1 : 2;
      for (let i = 0; i < 10; i += every) out[name].add(both.map(S.turn('x', (MESH.phase + (i + (nut || far ? 0 : 1)) * MESH.step) / S.RAD)));
    }
  }
  if (!far) out.hub.add(S.lathe([[floor - .0004, .0456], [floor + .0016, .0440], [floor + .0016, .0270]], near ? 32 : 24));
  return out;
}
// Triangles between two rows of different length that run side by side.
function zip(to, P, Q, look) {
  const s = new Shape(), t = (l, i) => i / (l.length - 1);
  for (let i = 0, j = 0; i < P.length - 1 || j < Q.length - 1;) if (j === Q.length - 1 || i < P.length - 1 && t(P, i + 1) <= t(Q, j + 1)) s.add(new Shape().tri(P[i], P[++i], Q[j]).facing(look)); else s.add(new Shape().tri(P[i], Q[j], Q[++j]).facing(look));
  to.add(s);
}

// ---- places on the wheel picture (2048 x 2048) -------------------------------------------------------------------------------
// Top left the mesh seen straight on, beside it plain squares of 256 and the cap, below four bands that run round the rim.
const SIZE = 2048, FACE = { mid: 704, px: 690, r: .200 }, SQUARES = ['mesh', 'edge', 'side', 'gloss', 'nut', 'stud', 'steel', 'chrome', 'cap', 'bolt'], BANDS = ['lip', 'well', 'barrel', 'disc'];
const square = i => [1440 + 288 * (i % 2), 16 + 280 * (i >> 1)], bandAt = i => 1440 + 150 * i;
const faceUV = k => p => [(FACE.mid + p[2] / k / FACE.r * FACE.px) / SIZE, (FACE.mid - p[1] / k / FACE.r * FACE.px) / SIZE];
const plain = name => { const [x, y] = square(SQUARES.indexOf(name)); return p => [(x + 128 + 105 * clamp((p[2] + .37 * p[0]) / .27, -1, 1)) / SIZE, (y + 128 - 105 * clamp((p[1] + .21 * p[0]) / .27, -1, 1)) / SIZE]; };
const CAP = .0200, capUV = p => { const [x, y] = square(SQUARES.indexOf('cap')); return [(x + 128 + p[2] / CAP * 124) / SIZE, (y + 128 - p[1] / CAP * 124) / SIZE]; };
// A profile spun round the axle, with a band of the picture along it. span: which part of the height of the band.
const turned = (name, points, n, { span = [0, 1], ...more } = {}) => S.lathe(points, n, { ...more, uv: (i, t) => [t, (bandAt(BANDS.indexOf(name)) + 5 + 118 * lerp(...span, i / (points.length - 1))) / SIZE] });
const around = (list, r, make) => { const s = new Shape(); for (const w of list) s.add(make(w).map(S.move(0, r, 0)).map(S.turn('x', w / S.RAD))); return s; };

// ---- the parts of a wheel ------------------------------------------------------------------------------------------------------
function rim(g, detail, blur) {
  const { h, k, R, F, flange, edge, face } = g, near = detail === 'near' && !blur, far = detail === 'far', n = pick(detail, blur ? 72 : 96, 48, 28), out = [], place = S.move(face, 0, 0), big = S.scale(1, k, k);
  const put = (name, shape, crease, uv, more = {}) => out.push({ name, shape: shape.map(place), crease, uv: typeof uv === 'string' ? plain(uv) : uv, ...more });
  // The lip: rolled edge, a narrow bright ring, a wide slope, then the wall of the well down to the step in front of the bolts.
  const e = edge, top = F - .0050, bottom = F - .0085, bolt = R + .0150, foot = R + .0215;
  const lip = far ? [[e - .012, flange - .002], [e, flange - .001], [e - .001, flange - .0045], [e - .0170, top]]
    : [[e - .0130, flange - .0015], [e - .0060, flange], [e - .0018, flange - .0002], [e, flange - .0016], [e - .0002, flange - .0034], [e - .0022, flange - .0046], ...S.curve([[e - .0030, flange - .0056], [e - .0075, flange - .0120], [e - .0125, flange - .0180], [e - .0172, top + .0006]], 1), [e - .0192, top - .0002]];
  const well = far ? [[e - .0170, top], [.0190, bottom], [-.0035, foot - .001], [-.0040, R - .004]]
    : [[e - .0192, top - .0002], [.0210, bottom + .0006], [.0178, bottom - .0012], [.0020, foot + .0008], [-.0030, foot - .0012], [-.0040, foot - .0032], [-.0040, R - .0040]];
  put('LIP', turned('lip', lip, n), 38, null); put('WELL', turned('well', well, n), 34, null);
  // Behind the mesh the barrel runs to the inner side of the car and ends in a flange of its own.
  const x1 = -h - face + .006, barrel = far ? [[-.012, R - .002], [-.030, R + .0190], [x1 + .030, R + .021], [x1, flange - .002]] : [[-.0055, R - .0035], [-.0230, R - .0030], [-.0265, R + .0080], [-.0330, R + .0185], [x1 + .060, R + .0200], [x1 + .030, F - .0080], [x1 + .004, flange - .006], [x1, flange - .001], [x1 + .008, flange]];
  put('BARREL', turned('barrel', barrel, pick(detail, 40, 32, 24)), 40, null, { dim: .45 });
  const cap = [[-.0790, .0286], [-.0755, .0284], [-.0750, .0268], [-.0640, .0268], [-.0632, .0256], [-.0612, .0256], [-.0604, .0268], [-.0535, .0267], [-.0524, .0254], [-.0524, .0226]], ring = [[-.0528, .0224], [-.0490, .0221], [-.0478, .0211], [-.0478, .0199], [-.0490, .0196]], m = pick(detail, 28, 20, 14);
  put('CAP', S.lathe(far ? [[-.079, .027], [-.0535, .0267], [-.0500, .0215]] : cap, m).map(big), 34, 'nut');
  if (!far) put('CAP_RING', S.lathe(near ? ring : ring.filter((_, i) => i !== 1), m).map(big), 40, 'chrome');
  put('CAP_MARK', S.lathe(far ? [[-.0500, .0215], [-.0495, 0]] : [[-.0488, .0198], [-.0486, 0]], m).map(big), 40, p => capUV([p[0], p[1] / k, p[2] / k]), { reads: true });
  if (blur) {
    // Nobody can count spokes at speed: one see-through dish with the curve of the mesh, and the hollow of the hub behind it.
    put('SPOKE_BLUR', S.lathe(range(9, i => { const r = lerp(MESH.R, MESH.hub, i / 8); return [front(r) - .002, r]; }), n).map(big), 60, faceUV(k), { alpha: true });
    put('HUB', S.lathe([[front(MESH.hub) - .002, MESH.hub], [MESH.floor, MESH.pad], [MESH.floor, .027]], 48).map(big), 34, faceUV(k), { dim: .85 });
    return out;
  }
  const mesh = centre(detail);
  put('SPOKES', mesh.face.map(big), 32, faceUV(k)); put('SPOKE_SIDES', mesh.sides.map(big), 34, 'side', { dim: .74 });
  if (far) { put('HUB', S.lathe([[front(MESH.hub), MESH.hub + .0013], [MESH.floor, MESH.pad], [MESH.floor, .026]], 20).map(big), 34, faceUV(k), { dim: .75 }); }
  else { put('SPOKE_EDGES', mesh.edges.map(big), 40, 'edge'); put('HUB', mesh.hub.map(big), 34, faceUV(k), { dim: .85 }); put('NUT_CHANNELS', mesh.slots.map(big), 30, faceUV(k)); }
  // Small bolts hold the lip to the mesh. Near by each has a washer and a hexagon head with a hollow in it.
  const count = 35, x = -.0040, head = () => near ? new Shape().add(S.lathe([[x - .0002, .0055], [x + .0012, .0053], [x + .0013, .0040]], 7), S.lathe([[x + .0010, .0044], [x + .0050, .0040], [x + .0052, .0025], [x + .0036, 0]], 6)) : S.lathe([[x - .0005, .0050], [x + .0040, .0042], [x + .0048, 0]], 5);
  if (!far) put('RIM_BOLTS', around(range(count, i => (i + .5) * TAU / count), bolt, head), 32, 'bolt');
  // Long open nuts. The end of the stud looks out of each.
  const f = MESH.floor, nuts = range(5, i => MESH.phase + i * TAU / 5), sleeve = near ? () => new Shape().add(S.lathe([[f - .0005, .0127], [f + .0030, .0125], [f + .0046, .0112]], 14), S.lathe([[f + .0040, .0112], [f + .0165, .0112]], 6), S.lathe([[f + .0165, .0097], [f + .0330, .0095], [f + .0352, .0082], [f + .0352, .0064], [f + .0320, .0062]], 12), S.lathe([[f + .0165, .0112], [f + .0172, .0097]], 6))
    : () => S.lathe([[f, .0122], [f + .0045, .0110], [f + .0335, .0098], [f + .0352, .0080], [f + .0350, .0060]], pick(detail, 8, 8, 5));
  put('NUTS', around(nuts, MESH.pcd, sleeve).map(big), 34, 'nut');
  if (!far) put('STUDS', around(nuts, MESH.pcd, () => S.lathe([[f + .0315, .0058], [f + .0405, .0057], [f + .0428, .0046], [f + .0438, .0026], [f + .0440, 0]], near ? 8 : 6)).map(big), 44, 'stud');
  // The valve stands just behind the slope of the lip, beside a nut.
  const stem = S.chain(S.turn('z', -32), S.move(e - .0340, bottom + .0008, 0), S.turn('x', 90)), sides = near ? 10 : 6;
  if (!far) put('VALVE', S.lathe(near ? [[-.0020, .0072], [.0030, .0066], [.0046, .0046], [.0150, .0042]] : [[-.002, .0066], [.004, .0044], [.015, .0040]], sides).map(stem), 40, 'nut');
  if (!far) put('VALVE_CAP', S.lathe(near ? [[.0146, .0034], [.0146, .0050], [.0236, .0048], [.0250, .0036], [.0250, 0]] : [[.0146, .0046], [.0250, .0040], [.0250, 0]], sides).map(stem), 40, 'steel');
  return out;
}

// ---- pictures ------------------------------------------------------------------------------------------------------------------
const blank = (w, h) => ({ w, h, px: Buffer.alloc(w * h * 4) }), byte = v => v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
function put(im, x, y, rgb, a = 255, light = 1) { const k = (y * im.w + x) * 4; im.px[k] = byte(rgb[0] * light); im.px[k + 1] = byte(rgb[1] * light); im.px[k + 2] = byte(rgb[2] * light); im.px[k + 3] = byte(a); }
const slope = (im, x, y, across, down) => put(im, x, y, [128 - across, 128 - down, 0]);
const grain = (x, y) => { let h = Math.imul(x + 19, 374761393) ^ Math.imul(y + 71, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967295; };
const cloud = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = smooth(0, 1, x - i), b = smooth(0, 1, y - j); return lerp(lerp(grain(i, j), grain(i + 1, j), a), lerp(grain(i, j + 1), grain(i + 1, j + 1), a), b); };
const close = (v, w) => 1 - smooth(w * .5, w, Math.abs(v)), blend = (a, b, t) => t <= 0 ? a : [S.mix(a[0], b[0], t), S.mix(a[1], b[1], t), lerp(a[2], b[2], t)];
// Each finish: colour, mirror colour, sharpness of the mirror.
const FINISH = {
  mesh: [[64, 60, 56], [122, 115, 106], 116], edge: [[76, 72, 67], [156, 148, 138], 150], side: [[17, 16, 16], [46, 44, 42], 92], gloss: [[8, 8, 9], [62, 63, 67], 240], nut: [[9, 9, 10], [66, 66, 70], 205], stud: [[74, 62, 48], [196, 176, 150], 190],
  steel: [[62, 62, 63], [158, 157, 156], 150], chrome: [[44, 45, 46], [214, 215, 218], 238], bolt: [[26, 26, 27], [104, 103, 102], 165], barrel: [[14, 14, 15], [46, 46, 48], 120], disc: [[34, 33, 32], [86, 84, 82], 124], ink: [[9, 9, 10], [50, 50, 52], 200]
};
// How wide the windows are open at a radius, as angles from their middles. Read from the same drawing as the metal.
const opened = (() => {
  const read = (list, at) => { const q = list.map(at).map(([r, a]) => [r, a]); return r => { let best = 0; for (let i = 0; i < q.length - 1; i++) { const [a, b] = [q[i], q[i + 1]], lo = Math.min(a[0], b[0]), hi = Math.max(a[0], b[0]); if (r < lo || r > hi || hi - lo < 1e-9) continue; best = Math.max(best, lerp(a[1], b[1], (r - a[0]) / (b[0] - a[0]))); } return best; }; };
  let kept; return r => { if (!kept) { const w = windows('near', false); kept = [read(w.B, fromB), read(w.A, p => [radius(p), angle(p)])]; } return kept.map(f => f(r)); };
})();
// The S in the cap: two bows that run into each other, thick in the middle, thin at the ends.
const MARK = [[168, 165, 158], [150, 149, 146], 190];
function capLook(u, v) {
  const r = Math.hypot(u, v), a = .0066; let on = 0;
  for (const s of [1, -1]) { // the lower bow is the upper one turned half round
    const x = u * s, y = v * s - a, t = (Math.atan2(y, x) / TAU + 1.5 - 40 / 360) % 1, w = t * 360, long = 235; // way along the bow: from its open end to the middle of the S
    const back = ((Math.atan2(y, x) / S.RAD - 25) % 360 + 360) % 360, thick = .0043 * smooth(-5, 70, back) * (back < long + 10 ? 1 : 0);
    if (thick > 0) on = Math.max(on, 1 - smooth(thick - .00016, thick + .00016, Math.abs(Math.hypot(x, y) - a)));
  }
  let f = blend(FINISH.ink, MARK, Math.max(on, smooth(.0176, .0179, r)));
  return [f, 1 - .35 * close(r - .0172, .0005)];
}
function wheelSheet() {
  const maps = Object.fromEntries(['diff', 'spec', 'nmp', 'blurDiff', 'blurSpec'].map(k => [k, blank(SIZE, SIZE)])), N = 1408, M = FACE.r / FACE.px, height = new Float32Array(N * N);
  const both = (x, y, [d, s, g], k) => { put(maps.diff, x, y, d, 255, k); put(maps.spec, x, y, s, g, k); put(maps.blurDiff, x, y, d, 255, k); put(maps.blurSpec, x, y, s, g, k); slope(maps.nmp, x, y, 0, 0); };
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) both(x, y, FINISH.side, 1);
  const share = range(1000, i => { const [b, a] = opened((i + .5) * M); return 1 - (a + b) / (Math.PI / 10); });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = (FACE.mid - y - .5) * M, b = (x + .5 - FACE.mid) * M, r = Math.hypot(a, b), w = Math.atan2(b, a), f = FINISH.mesh;
    // Turned on a lathe, then blasted: fine rings, a soft grain, and brake dust that gathers near the hub.
    const rings = .6 * grain(Math.floor(r * 3600), 5) + .4 * grain(Math.floor(r * 1300), 9) - .5, dust = smooth(.110, .074, r) * .22, k = 1 + .10 * rings + .07 * (grain(x, y) - .5) + .10 * (cloud(x / 70, y / 70) - .5) - .5 * dust;
    height[y * N + x] = .35 * rings + .25 * grain(x, y);
    put(maps.diff, x, y, S.mix(f[0], [52, 44, 36], dust), 255, k); put(maps.spec, x, y, f[1], f[2] * (1 - .3 * dust) + 26 * rings, k);
    // At speed the mesh is as dense as its metal on each circle, with ten faint fans.
    const solid = share[Math.min(999, r / M | 0)], fan = .5 + .5 * Math.cos((w - MESH.phase - MESH.step / 2) * 10), cover = r < MESH.hub || solid > .97 ? 1 : clamp(.12 + .88 * solid + .14 * (fan - .5), 0, 1);
    // The black nuts leave a dark ring in the hub.
    const nuts = r < MESH.hub ? 1 - .38 * smooth(.0125, .0060, Math.abs(r - MESH.pcd)) : 1;
    put(maps.blurDiff, x, y, f[0], 255 * cover, (.94 + .08 * fan) * nuts); put(maps.blurSpec, x, y, f[1], 105, .82 * nuts);
  }
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const k = y * N + x; slope(maps.nmp, x, y, 12 * (height[k + 1] - height[k - 1]), 12 * (height[k + N] - height[k - N])); }
  SQUARES.forEach((name, i) => {
    const [x0, y0] = square(i), mean = range(130, q => { const s = [[0, 0, 0], [0, 0, 0], 0]; for (let j = 0; j < 48; j++) { const [f, k] = capLook(q / 124 * CAP * Math.cos(j / 48 * TAU), q / 124 * CAP * Math.sin(j / 48 * TAU)); for (let c = 0; c < 3; c++) { s[0][c] += f[0][c] * k / 48; s[1][c] += f[1][c] * k / 48; } s[2] += f[2] / 48; } return s; });
    for (let y = -8; y < 264; y++) for (let x = -8; x < 264; x++) {
      const X = x0 + x, Y = y0 + y; if (Y < 0) continue;
      if (name !== 'cap') { both(X, Y, FINISH[name], 1 + (/gloss|chrome/.test(name) ? .02 : .10) * (.6 * grain(7, Y) + .4 * grain(X >> 3, Y) - .5) + .05 * (cloud(X / 30, Y / 30) - .5)); continue; }
      const u = (x + .5 - 128) / 124 * CAP, v = (128 - y - .5) / 124 * CAP; both(X, Y, ...capLook(u, v)); const m = mean[Math.min(129, Math.hypot(x - 127.5, y - 127.5) | 0)]; put(maps.blurDiff, X, Y, m[0]); put(maps.blurSpec, X, Y, m[1], m[2]); // at speed the S is a grey ring
    }
  });
  BANDS.forEach((name, i) => {
    const y0 = bandAt(i); for (let y = -8; y < 136; y++) for (let x = 0; x < SIZE; x++) {
      const t = clamp((y - 5) / 118, 0, 1), line = grain(3, y * 2 + i) - .5; let f = FINISH.gloss, k = 1;
      if (name === 'barrel') { f = FINISH.barrel; k = 1 + .2 * line; }
      if (name === 'well') k = lerp(1, .82, smooth(0, .4, t)); // it lies in the shade of the lip
      if (name === 'disc') { // where the pads run the steel is bright, with fine tracks. At both edges it is dull and a little brown
        const run = smooth(.03, .08, t) * smooth(.985, .94, t); f = blend([[40, 32, 27], [52, 45, 39], 60], FINISH.disc, run); k = 1 + run * (.22 * (.5 * grain(11, y) + .5 * grain(12, y >> 2) - .5) + .10 * (cloud(x / 160, 3) - .5)); }
      both(x, y0 + y, f, k);
    }
  });
  return maps;
}

// ---- letters of the side wall --------------------------------------------------------------------------------------------------
// Each wide letter is 1 high and `w` wide. The value is the distance to its edge, below 0 inside.
const box = (x, y, x0, y0, x1, y1, r = 0) => { const a = Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + r, b = Math.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + r; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - r; };
const poly = (x, y, p) => { let d = 9, s = 1; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], ex = p[j][0] - a, ey = p[j][1] - b, wx = x - a, wy = y - b, t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1); d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t)); if ((b > y) !== (p[j][1] > y) && x < ex * (y - b) / ey + a) s = -s; } return s * d; };
const LETTER = {
  T: [1.36, (x, y) => Math.min(box(x, y, 0, .66, 1.36, 1, .03), box(x, y, .46, 0, .90, .9, .03))],
  O: [1.52, (x, y) => Math.max(box(x, y, 0, 0, 1.52, 1, .40), -box(x, y, .52, .33, 1.00, .67, .10))],
  Y: [1.52, (x, y) => poly(x, y, [[0, 1], [.54, 1], [.76, .66], [.98, 1], [1.52, 1], [.98, .37], [.98, 0], [.54, 0], [.54, .37]])],
  P: [1.42, (x, y) => Math.max(Math.min(box(x, y, 0, 0, .46, 1, .03), box(x, y, 0, .26, .9, 1, .03), box(x, y, .3, .26, 1.42, 1, .32)), -box(x, y, .46, .53, .98, .74, .07))],
  R: [1.50, (x, y) => Math.max(Math.min(box(x, y, 0, 0, .46, 1, .03), box(x, y, 0, .28, .9, 1, .03), box(x, y, .3, .28, 1.42, 1, .32), poly(x, y, [[.52, .36], [1.04, .36], [1.50, 0], [.92, 0]])), -box(x, y, .46, .54, .98, .75, .07))],
  X: [1.52, (x, y) => poly(x, y, [[0, 1], [.56, 1], [.76, .72], [.96, 1], [1.52, 1], [1.05, .5], [1.52, 0], [.96, 0], [.76, .28], [.56, 0], [0, 0], [.47, .5]])],
  E: [1.32, (x, y) => Math.min(box(x, y, 0, 0, .46, 1, .03), box(x, y, 0, .73, 1.32, 1, .03), box(x, y, 0, .38, 1.24, .62, .03), box(x, y, 0, 0, 1.32, .27, .03))],
  S: [1.42, (x, y) => Math.min(Math.max(box(x, y, 0, .37, 1.42, 1, .28), -box(x, y, .46, .63, 1.8, .74, .04)), Math.max(box(x, y, 0, 0, 1.42, .63, .28), -box(x, y, -.4, .26, .96, .37, .04)))],
  8: [1.36, (x, y) => Math.max(Math.min(box(x, y, 0, 0, 1.36, .60, .27), box(x, y, .06, .40, 1.30, 1, .27)), -box(x, y, .46, .21, .90, .36, .06), -box(x, y, .46, .65, .90, .78, .06))],
  ' ': [.7, () => 9]
};
// Fine print as strokes on a grid four wide and six high.
const STROKES = {
  A: '0,0 2,6 4,0|1,2 3,2', B: '0,0 0,6 3,6 4,5 3,3 0,3|3,3 4,1.5 3,0 0,0', D: '0,0 0,6 2.5,6 4,4.5 4,1.5 2.5,0 0,0', E: '4,0 0,0 0,6 4,6|0,3 3,3', G: '4,5 3,6 1,6 0,5 0,1 1,0 4,0 4,3 2.4,3', I: '2,0 2,6', K: '0,0 0,6|4,6 0,2.4|1.4,3.6 4,0', L: '0,6 0,0 4,0', M: '0,0 0,6 2,3 4,6 4,0', N: '0,0 0,6 4,0 4,6',
  O: '1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0', P: '0,0 0,6 3,6 4,5 4,4 3,3 0,3', R: '0,0 0,6 3,6 4,5 4,4 3,3 0,3|2,3 4,0', S: '0,.8 1,0 3,0 4,1 4,2 3,3 1,3 0,4 0,5 1,6 3,6 4,5.2', T: '0,6 4,6|2,6 2,0', U: '0,6 0,1 1,0 3,0 4,1 4,6', W: '0,6 1,0 2,4 3,0 4,6', X: '0,0 4,6|0,6 4,0', Z: '0,6 4,6 0,0 4,0',
  0: '1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0', 1: '1,5 2,6 2,0', 2: '0,5 1,6 3,6 4,5 4,4 0,0 4,0', 3: '0,6 4,6 2,3.5 4,2 4,1 3,0 1,0 0,1', 6: '4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1 4,2.4 3,3.4 0,3.4', 8: '1,3 0,4 0,5 1,6 3,6 4,5 4,4 3,3 1,3 0,2 0,1 1,0 3,0 4,1 4,2 3,3'
};
const LINES = Object.fromEntries(Object.entries(STROKES).map(([k, s]) => [k, s.split('|').flatMap(t => { const p = t.split(' ').map(q => q.split(',').map(Number)); return p.slice(1).map((q, i) => [...p[i], ...q]); })]));
const pen = (letter, u, v) => { let best = 9; for (const [a, b, c, d] of LINES[letter] || []) { const x = c - a, y = d - b, t = clamp(((u - a) * x + (v - b) * y) / (x * x + y * y), 0, 1); best = Math.min(best, Math.hypot(u - a - t * x, v - b - t * y)); } return best; };
// The wall is a circle in the picture: the bead at .375, the edge of the tread at .49 of its width. The game lays it on by itself and turns it on
// the right side, so words read on both. As on the real tyre both big words run the same way round, with their heads to the road. The first
// stands a little past the top, as in the photos.
const WALL = { bead: .375, edge: .49, tilt: .42 };
function tyreSheet() {
  const N = 2048, diff = blank(N, N), spec = blank(N, N), nmp = blank(N, N), height = new Float32Array(N * N), tone = new Float32Array(N * N), rough = new Float32Array(N * N);
  // [word, middle as an angle in the picture, foot and height in parts of its width, space between letters, white]
  const words = [['TOYO', -Math.PI / 2, .4015, .0535, .16, 1], ['PROXES', Math.PI / 2, .4015, .0535, .16, 1], ['PROXES R888R', .06, .4170, .0225, .20, 0], ['TOYO', Math.PI - .10, .4140, .0285, .18, 0]].map(([word, mid, foot, high, gap, white]) => {
    const step = [...word].map(c => LETTER[c][0] + gap), long = step.reduce((a, b) => a + b) - gap, r = foot + high / 2; let x = -long / 2; const at = step.map(s => { const from = x; x += s; return from; }); return { word, mid: mid + WALL.tilt, foot, high, white, at, half: long / 2 * high / r, r };
  });
  const print = [['RADIAL TUBELESS', -Math.PI / 2, .3905, .0070], ['MAX LOAD 800 KG', 0, .3905, .0070], ['TREADWEAR 100', Math.PI / 2, .3905, .0070], ['MADE IN 2026', Math.PI, .3905, .0070]].map(([w, m, ...q]) => [w, m + WALL.tilt, ...q]);
  const around = (w, m) => (w - m + 5 * Math.PI) % TAU - Math.PI;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = x + .5 - N / 2, dy = y + .5 - N / 2, r = Math.hypot(dx, dy) / N; if (r < .368 || r > .497) continue;
    const w = Math.atan2(dy, dx), k = y * N + x, turn = w / TAU + .5; let h = 0, ink = 0, room = 1;
    for (const q of words) {
      const off = around(w, q.mid), v = (r - q.foot) / q.high, u = off * q.r / q.high; room = Math.min(room, smooth(.012, .05, Math.abs(off) - q.half)); if (v < -.15 || v > 1.15 || Math.abs(off) > q.half + .02) continue;
      for (let i = 0; i < q.word.length; i++) { const l = LETTER[q.word[i]], a = u - q.at[i]; if (a < -.1 || a > l[0] + .1) continue; const d = l[1](a, v) * q.high * N; h = Math.max(h, (q.white ? 1 : .75) * (1 - smooth(-2.2, 1.2, d))); if (q.white) ink = Math.max(ink, clamp(.2 - d, 0, 1)); }
    }
    for (const [word, mid, foot, high] of print) {
      const v = (r - foot) / high * 6; if (v < -1 || v > 7) continue; const u = around(w, mid) * foot / (high / 6) / 5.6 + word.length / 2, i = Math.floor(u); if (i >= 0 && i < word.length) h = Math.max(h, .6 * (1 - smooth(.35, .75, pen(word[i], (u - i) * 5.6 - .8, v))));
    }
    // Rings beside the guard of the rim and at the shoulder. Between the words lies a field of fine ribs.
    const line = (at, wide) => 1 - smooth(wide * .5, wide, Math.abs(r - at));
    h = Math.max(h, .6 * line(.3872, .0009), .5 * line(.3998, .0008), .5 * line(.4572, .0008), .6 * line(.4602, .0009), .5 * line(.4632, .0008));
    if (room > 0) h = Math.max(h, .5 * room * smooth(.4030, .4045, r) * smooth(.4550, .4535, r) * (.5 + .5 * Math.sin((turn * 620 + (r - .43) * 260) * TAU)));
    // The shoulder is scrubbed: grey, rough, with fine tears round the tyre.
    const worn = smooth(.4655, .4800, r); rough[k] = worn * (.45 + .55 * cloud(turn * 900, r * 900)); height[k] = h + worn * .7 * (grain(x, y) - .5) + .10 * (cloud(x / 3, y / 3) - .5); tone[k] = ink;
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = y * N + x, h = clamp(height[k], 0, 1), e = rough[k], soil = .20 * cloud(x / 80 + 9, y / 80) * (1 - .6 * h), v = 25 + 3 * (grain(x, y) - .5) + 5 * (cloud(x / 40, y / 40) - .5) + 14 * h + 14 * e, c = S.mix([v * 1.02, v, v * .98], [60, 53, 44], soil);
    const rub = .93 + .07 * smooth(.10, .32, cloud(x / 8 + 40, y / 8)), light = .93 + .09 * cloud(x / 11, y / 11), p = tone[k] * rub;
    put(diff, x, y, S.mix(c, [226, 222, 211].map(q => q * light), p)); const l = 34 + 12 * h - 12 * e - 10 * soil; put(spec, x, y, [l, l, l], 50 + 12 * h - 26 * e - 14 * soil);
    if (x && y && x < N - 1 && y < N - 1) slope(nmp, x, y, 44 * (height[k + 1] - height[k - 1]), 44 * (height[k + N] - height[k - N])); else slope(nmp, x, y, 0, 0);
  }
  return { diff, spec, nmp };
}
const textures = () => ({ wheel: wheelSheet(), tyre: tyreSheet() });

// ---- tyres ---------------------------------------------------------------------------------------------------------------------
// The tread is one net from shoulder to shoulder. Its lines follow the slanted grooves, so every groove is cut deep and has straight sides.
// RISE: how far a groove has run round the tyre after so many metres from the outer shoulder. Read from wheel.jpg.
const PITCH = 22, RISE = contour([[0, 0], [.040, .0120], [.078, .0285], [.110, .0400], [.143, .0560], [.158, .0660], [.172, .0790], [.205, .1050], [.285, .1500]]);
function tyre(g, w, detail, dir) {
  const R = w.radius, h = g.h, E = g.flange, H = R - E, near = detail === 'near', far = detail === 'far', n = pick(detail, 84, 44, 28), nIn = pick(detail, 48, 32, 28), long = (h - .015) / .1425;
  // Square shoulder, a nearly flat wall, a guard that stands out beside the rim, then the bead behind the flange.
  const wall = [[h - .0135, R - .0052], [h - .0072, R - .0108], [h - .0034, R - .0190], [h - .0014, R - .0290], [h - .0004, R - H * .50], [h - .0004, E + H * .34], [h - .0014, E + H * .245], [h + .0004, E + H * .215], [h + .0010, E + H * .165], [h - .0004, E + H * .110], [h - .0040, E + H * .060], [h - .0085, E + H * .022], [h - .0135, E - .0040]];
  const crown = x => R - .0016 * (x / (h - .0215)) ** 2, low = wall.at(-1)[1], high = wall[0][1], hide = .012;
  const map = lo => p => { const r = Math.hypot(p[1], p[2]) || 1e-6, k = (WALL.bead + (WALL.edge - WALL.bead) * (r - lo) / (high - lo)) / r; return [.5 + (p[0] < 0 ? -1 : 1) * k * p[2], .5 - k * p[1]]; };
  const round = p => [Math.atan2(p[2], p[1]) / TAU, p[0]], flip = a => a.map(([x, r]) => [-x, r]).reverse(), inner = pick(detail, [0, 1, 2, 4, 6, 8, 10, 12], [0, 1, 4, 8, 12], [0, 2, 12]).map(i => wall[i]);
  // The game stretches the picture from the smallest to the largest radius of a piece. A hidden sliver at the axle keeps the words off the inner wall.
  const sliver = new Shape().tri([-.02, hide, 0], [-.02, hide + .004, .0005], [-.02, hide + .004, -.0005]).facing([-1, 0, 0]), tread = new Shape(), side = new Shape();
  const give = () => [{ name: 'TREAD', shape: tread, crease: 40, uv: round, material: 'tread' }, { name: 'WALL', shape: side, crease: 46, uv: map(low), material: 'tyre', reads: true }, { name: 'WALL_INNER', shape: new Shape().add(S.lathe(flip(inner), nIn), sliver), crease: 40, uv: map(hide), material: 'tyre', reads: true }];
  if (far) { const run = [[0, R], [h - .040, crown(h - .04)], wall[0]]; tread.add(S.lathe([...flip(run.slice(1)), ...run], n)); side.add(S.lathe([0, 2, 5, 8, 12].map(i => wall[i]), n)); return give(); }
  // A row: [x, radius, depth of the slanted grooves, half of their width]. The ring groove lies towards the inner side.
  const at = (x, d, half = .0043, drop = 0) => [x, crown(x) - drop, d, half], q = v => v * long, G = q(-.062), last = [-(h - .0150), R - .0042, 0, .0030];
  const rows = near ? [[...wall[2], 0, .0030], [...wall[1], .0040, .0036], [...wall[0], .0056, .0042], at(h - .0215, .0064), at(q(.096), .0068), at(q(.056), .0068), at(q(.018), .0066), at(q(-.010), .0054, .0036), at(q(-.030), 0, .0016),
    at(G + .0056, 0, .002), at(G + .0040, 0, .002, .0068), at(G - .0040, 0, .002, .0068), at(G - .0056, 0, .002), at(G - .0190, .0054, .0036), at(q(-.108), .0058), at(-(h - .0215), .0050), last]
    : [[...wall[2], 0, .0030], [...wall[0], .0056, .0042], at(h - .0215, .0064), at(q(.064), .0068), at(q(.010), .0060), at(q(-.028), 0, .0016), at(G + .0056, 0, .002), at(G + .0040, 0, .002, .0068), at(G - .0040, 0, .002, .0068), at(G - .0056, 0, .002), at(G - .0190, .0054, .0036), last];
  const step = TAU / PITCH, parts = near ? 3 : 1, split = rows.findIndex(r => Math.abs(r[1] - high) < 1e-9);
  const lines = rows.map(([x, r, d, half], i) => {
    const a = rows[Math.max(0, i - 1)], b = rows[Math.min(rows.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ring = r < crown(x) - .003 && Math.abs(x - G) < .005, down = ring ? [0, -1] : [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], sunk = down[1] > 0 ? [-down[0], -down[1]] : down;
    const from = -dir * RISE((h - .015 - x) / long) * long / R, list = [];
    for (let i = 0; i < PITCH; i++) {
      const mid = from + i * step, put = (a, deep) => list.push([a, [x + sunk[0] * deep, (r + sunk[1] * deep) * Math.cos(a), (r + sunk[1] * deep) * Math.sin(a)]]);
      put(mid - half / R, 0); put(mid - half * .66 / R, d); put(mid + half * .66 / R, d); put(mid + half / R, 0);
      for (let j = 1; j < parts; j++) put(lerp(mid + half / R, mid + step - half / R, j / parts), 0);
    }
    return list;
  });
  const look = p => { const e = p[0] / h; return [e ** 7, p[1] / R, p[2] / R]; };
  for (let i = 0; i < lines.length - 1; i++) {
    const s = new Shape(), a = lines[i], b = lines[i + 1], m = a.length; for (let j = 0; j < m; j++) s.quad(a[j][1], a[(j + 1) % m][1], b[(j + 1) % m][1], b[j][1]);
    (i < split ? side : tread).add(s.facing(p => [i < split ? .7 * R : 0, p[1], p[2]]));
  }
  belt(side, lines[0], wall[near ? 3 : 4], n, look); belt(tread, lines.at(-1), [-wall[0][0], wall[0][1]], nIn, look);
  side.add(S.lathe(wall.slice(near ? 3 : 4).filter((_, i) => near || i % 2 === 0 || i === 7), n));
  return give();
}
// Closes the gap between a ring of points at uneven angles and the even ring of a turned piece.
function belt(to, ring, [x, r], n, look) {
  const step = TAU / n, m = ring.length, k0 = Math.round(ring[0][0] / step), P = range(m + 1, i => [ring[i % m][0] + (i === m ? TAU : 0), ring[i % m][1]]), Q = range(n + 1, i => { const a = (k0 + i) * step, e = ((k0 + i) % n + n) % n * step; return [a, [x, r * Math.cos(e), r * Math.sin(e)]]; }), s = new Shape();
  for (let i = 0, j = 0; i < m || j < n;) if (j === n || i < m && P[i][0] + P[i + 1][0] < Q[j][0] + Q[j + 1][0]) s.tri(P[i][1], P[++i][1], Q[j][1]); else s.tri(P[i][1], Q[j][1], Q[++j][1]);
  for (const t of s.t) to.add(Object.assign(new Shape(), { t: [t] }).facing(look));
}

// ---- brakes ----------------------------------------------------------------------------------------------------------------------
// R: outer radius, q: where the pads begin, x: middle of the disc, t: half of its thickness. The bell ends just behind the hub of the wheel.
const discOf = ({ rear, face }) => ({ R: rear ? .170 : .178, q: rear ? .1150 : .1195, x: face - .1075, t: .016, top: face + MESH.back - .0012 });
function brake(g, detail) {
  const { R, q, x, t, top } = discOf(g), near = detail === 'near', skin = x + t, out = [], put = (name, shape, crease, uv, more = {}) => out.push({ name, shape, crease, uv, material: 'metal', dim: .62, ...more }), reach = g.R + .0195; // the game knows only two levels of a disc, near and far
  const v = r => (bandAt(3) + 5 + 118 * clamp((r - q) / (R - q), 0, 1)) / SIZE;
  // Closed to the middle: the mesh has no rear faces, so nobody may look into it from the inner side.
  const plate = near ? [[x - .034, reach], [x - .034, reach - .012], [x - .029, reach - .017], [x - .029, R * .86], [x - .036, R * .82], [x - .036, 0]] : [[x - .034, reach], [x - .034, 0]], shield = S.lathe(plate, near ? 20 : 18); shield.add(shield.map(S.move(-.003, 0, 0)).flip());
  put('SHIELD', shield, 30, T.spot('black'), { dim: .5 });
  if (!near) {
    const n = detail === 'far' ? 20 : 32; put('DISC', S.lathe([[x - t, R - .01], [x - t, R], [skin, R], [skin, q - .006]], n, { uv: (i, a) => [a, v([R, R, R, q][i])] }), 30, null, { material: 'wheel' });
    put('BELL', S.lathe([[skin - .0005, q], [top - .004, q * .84], [top, q * .74], [top, .030]], n), 34, T.spot('black')); return out;
  }
  // The face in cells, two rows of them, each with one drilled hole. Their sides lean, so the holes stand in curved lines.
  const count = 36, step = TAU / count, r0 = q + .0045, r2 = R - .0045, r1 = (r0 + r2) / 2, face = new Shape(), holes = new Shape(), lean = r => (r - q) / (R - q) * 1.5;
  const at = (r, u, i, d = 0) => { const a = (i + u + lean(r)) * step; return [skin - d, r * Math.cos(a), r * Math.sin(a)]; }, uv = (r, u, i) => [.02 + .96 * (i + u) / count, v(r)];
  const flat = (...l) => { const s = new Shape(), [a, b, c] = l.map(([r, u, i]) => at(r, u, i)); s.tri(a, b, c, ...l.map(p => uv(...p))); face.add(s.facing([1, 0, 0])); };
  for (let i = 0; i < count; i++) {
    for (const [a, b] of [[q, r0], [r2, R - .0012]]) for (const u of [0, .5]) { flat([a, u, i], [a, u + .5, i], [b, u + .5, i]); flat([a, u, i], [b, u + .5, i], [b, u, i]); }
    for (const [a, b] of [[r0, r1], [r1, r2]]) {
      const m = (a + b) / 2, size = .0039, cell = [[a, 0, i], [a, .5, i], [a, 1, i], [b, 1, i], [b, .5, i], [b, 0, i]], hole = [-150, -90, -30, 30, 90, 150].map(w => { const r = m + size * Math.sin(w * S.RAD), along = size * Math.cos(w * S.RAD); return [r, .5 + along / m / step + lean(m) - lean(r), i]; });
      for (let j = 0; j < 6; j++) { const k = (j + 1) % 6; flat(cell[j], cell[k], hole[k]); flat(cell[j], hole[k], hole[j]); const mid = at(m, .5, i); holes.add(new Shape().quad(at(...hole[j]), at(...hole[k]), at(...hole[k], .010), at(...hole[j], .010)).facing(p => S.sub([p[0], mid[1], mid[2]], p))); }
    }
  }
  put('DISC', face, 30, null, { material: 'wheel' }); put('HOLES', holes, 62, T.spot('dark'));
  // Two plates with air between them, and vanes in the gap that lean back.
  const gap = .0060, body = new Shape().add(S.lathe([[x + gap, R - .0004], [skin - .0010, R], [skin, R - .0012]], count * 2), S.lathe([[x - t, R - .040], [x - t, R], [x - gap, R], [x - gap, R - .026]], 40), S.lathe([[x + .0035, R - .010], [x + .0035, q - .004]], 24));
  const vane = () => { const w = .0013, l = [[R - .0235, 0], [R - .0012, .0066]], P = (a, k, e) => [a, l[k][0], l[k][1] + e * w], [a, b] = [x - gap - .0005, x + gap + .0005]; return new Shape().add(...[-1, 1].map(e => new Shape().quad(P(a, 0, e), P(b, 0, e), P(b, 1, e), P(a, 1, e)).facing([0, 0, e])), new Shape().quad(P(a, 1, -1), P(b, 1, -1), P(b, 1, 1), P(a, 1, 1)).facing([0, 1, 0])); };
  put('DISC_BODY', body, 30, T.spot('iron')); put('VANES', around(range(24, i => i * TAU / 24), 0, vane), 30, T.spot('iron'));
  // The bell: a black plate with a scalloped edge between the bolts that carry the disc.
  const nuts = 10, ways = range(nuts * 4, i => i * TAU / nuts / 4), wave = a => q - .0040 + .0042 * Math.cos(a * nuts), ring = (d, r) => ways.map(a => { const e = typeof r === 'function' ? r(a) : r; return [d, e * Math.cos(a), e * Math.sin(a)]; });
  const bell = S.loft([ring(skin - .006, a => wave(a) + .0006), ring(skin + .0018, wave), ring(skin + .0020, q - .0165)], { caps: false }).facing(p => [1, p[1] * 5, p[2] * 5]);
  bell.add(S.lathe([[skin + .0020, q - .0165], [skin - .0030, q - .0205], [top - .0010, .0780], [top, .0740], [top, .0300]], nuts * 4)); put('BELL', bell, 34, T.spot('black'));
  put('BELL_BOLTS', around(range(nuts, i => i * TAU / nuts), q - .0066, () => S.lathe([[skin + .0012, .0056], [skin + .0036, .0054], [skin + .0036, .0040], [skin + .0070, .0036], [skin + .0070, 0]], 6)), 30, T.spot('iron'));
  return out;
}
// A red caliper: six pistons in front, four behind. Drawn as [along the disc, away from the axle, out], the middle of the caliper straight up, and
// then turned to its place: in front above and behind the axle, as in the photos.
// The rear one belongs to the body and the wheel moves up and down against it. Beside the axle that hardly changes its distance to disc and
// rim. In the game the car stands about 3 cm lower on its wheels than here, so it sits a little higher than the axle.
function caliper(g, detail) {
  const { R, x, t } = discOf(g), near = detail === 'near', skin = x + t, k = R / .178, long = g.rear ? 27 : 35, out = [], front = skin + .0235, deep = x - .0335;
  const put = (name, tone, shape, crease = 32) => out.push({ name, tone, crease, shape: shape.map(([a, b, c]) => [c, b, -a]) }), polar = (a, r) => [k * r * Math.sin(a * S.RAD), k * r * Math.cos(a * S.RAD)], e = long / 35;
  // Outline from one end over the inner bow to the other end and back over the rim side.
  const edge = [[-35, .150, .008], [-32.5, .1300, .008], [-24, .1235, .020], [-12, .1205, .030], [0, .1195, .030], [12, .1205, .030], [24, .1235, .020], [32.5, .1300, .008], [35, .150, .008], [32, .1790, .010], [24, .1930, .014], [12, .1975, .030], [0, .1985, .030], [-12, .1975, .030], [-24, .1930, .014], [-32, .1790, .010]];
  const o = S.ccw(S.rounded(edge.map(([a, r, c]) => [...polar(a * e, r), c * k * e * e]), near ? 1 : 0)), row = (d, y) => (d ? S.inset(o, d) : o).map(([a, b]) => [a, b, y]);
  put('CALIPER', 'red', S.loft(near ? [row(.0010, deep), row(0, deep + .001), row(0, x - .0060), row(.0016, x - .0045), row(.0016, x + .0045), row(0, x + .0060), row(0, front - .0050), row(.0014, front - .0016), row(.0050, front)] : [row(0, deep), row(0, front - .003), row(.003, front)]), 30);
  // The pads and their steel plates look out on the inner side.
  const fan = (r, a, b) => range(5, i => polar(lerp(a, b, i / 4), r)), pad = (y0, y1, from, to, a) => S.loft([skin + y0, skin + y1].map(y => S.ccw([...fan(from, -a, a), ...fan(to, a, -a)]).map(p => [...p, y])));
  if (near) { put('PAD_PLATES', 'steel', pad(.0052, .0092, .1165 + .009 * (1 - k), .140, 26 * e), 30); put('PADS', 'dark', pad(.0004, .0060, .1210, .139, 25 * e), 30); }
  if (!near) return out;
  const post = (rows, n, a, r) => { const [u, v] = polar(a * e, r); return S.lathe(rows, n).map(([c, p, q]) => [p + u, q + v, front + c]); }, pistons = g.rear ? [-15, 15] : [-20, 0, 20];
  put('CALIPER_PISTONS', 'red', new Shape().add(...pistons.map((a, i) => { const s = k * (g.rear ? .0215 : [.0215, .0200, .0185][i]); return post([[-.0010, s], [.0016, s - .0002], [.0030, s - .0018], [.0032, s - .0060], [.0018, s - .0068], [.0018, 0]], 20, a, .1585); })), 34);
  put('CALIPER_PLUGS', 'steel', new Shape().add(...pistons.map(a => post([[.0016, .0052], [.0032, .0050], [.0032, .0030], [.0020, .0028], [.0020, 0]], 8, a, .1585))), 30);
  // Bolts hold the halves together. Ribs between the pistons cool them.
  const ends = [-30.5, 30.5].flatMap(a => [[a, .1440], [a * .95, .1720]]).concat(pistons.slice(1).flatMap((b, i) => [[(b + pistons[i]) / 2, .1300], [(b + pistons[i]) / 2, .1870]]));
  put('CALIPER_BOLTS', 'steel', new Shape().add(...ends.map(([a, r]) => new Shape().add(post([[-.0008, .0064], [.0014, .0061], [.0016, .0048]], 8, a, r), post([[.0012, .0050], [.0056, .0047], [.0060, .0028], [.0034, .0026], [.0034, 0]], 6, a, r)))), 30);
  put('CALIPER_RIBS', 'red', new Shape().add(...pistons.slice(1).flatMap((b, i) => [-1.9, 1.9].map(d => { const a = (b + pistons[i]) / 2 + d, [u, v] = polar(a * e, .1585); return S.box(.0026, .034 * k, .0040, { bevel: .0008 }).map(S.chain(S.turn('z', -a * e), S.move(u, v, front + .0010))); }))), 30);
  // Two bleed nipples at the upper end, and a steel line round the lower end that joins both halves.
  const top = polar(35.5 * e, .1660), nipple = y => S.lathe([[-.003, .0042], [.0035, .0042], [.0036, .0030], [.0075, .0028], [.0076, .0038], [.0130, .0036], [.0140, .0024], [.0140, 0]], 8).map(([c, a, b]) => [top[0] + c * .94, top[1] + a + c * .1, y + b]);
  put('CALIPER_NIPPLES', 'brass', new Shape().add(nipple(front - .012), nipple(deep + .012)));
  const way = [[-33.2, .1560, front - .010], [-36.2, .1560, front - .010], [-37.4, .1580, front - .015], [-37.6, .1600, x], [-37.4, .1580, deep + .012], [-36.2, .1560, deep + .008], [-33.2, .1560, deep + .008]].map(([a, r, y]) => [...polar(a * e, r), y]);
  put('CALIPER_LINE', 'steel', S.tube(S.curve(way, 3), .0022, { seg: 6 }), 60);
  put('CALIPER_UNIONS', 'brass', new Shape().add(...[[0, 1], [6, 5]].map(([a, b]) => S.tube([way[a], S.mix(way[a], way[b], .75)], .0042, { seg: 6 }))), 30);
  const [hu, hv] = polar(-18 * e, .1890); put('BRAKE_HOSE', 'rubber', S.tube(S.curve([[hu, hv - .008, deep + .004], [hu, hv - .008, deep - .010], [hu + .010, hv - .016, deep - .020], [hu + .030, hv - .050, deep - .026]], 3), .0046, { seg: 7 }), 60);
  return out;
}

// ---- assembly --------------------------------------------------------------------------------------------------------------------
// Baked shade, as stock wheels carry it: 146 on open faces, darker down in the wheel.
function shade(g, dim, p) {
  const colour = new Uint8Array(p.positions.length / 3 * 4);
  for (let i = 0; i < p.positions.length; i += 3) { const v = byte(146 * dim * lerp(.62, 1, smooth(g.face - .090, g.face - .004, p.positions[i]))); colour.set([v, v, v, 255], i / 3 * 4); }
  return colour;
}
const made = new Map(); // the builder asks for the same wheel many times
function shapes(key, w, isRear, list, dir) {
  const id = JSON.stringify([key, w, dir]); if (made.has(id)) return made.get(id);
  const g = spec(w, isRear), parts = list(g, w, dir).map(({ name, shape, crease, uv, material = 'wheel', reads, dim = 1, alpha }) => {
    // The right side is the mirror of the left one, but words have to be read there too, so they are laid on the other way round.
    const see = uv && reads && dir < 0 ? p => uv([p[0], p[1], -p[2]]) : uv, p = S.part(name, material, shape, { crease, ...(see ? { uv: see } : {}) });
    if (!/^(tyre|tread)$/.test(material)) p.streams = { colour: shade(g, dim, p) };
    if (alpha) p.alpha = true;
    if (dir < 0) {
      for (let i = 0; i < p.positions.length; i += 3) { p.positions[i] = -p.positions[i]; p.normals[i] = -p.normals[i]; }
      for (let i = 0; i < p.indices.length; i += 3) [p.indices[i + 1], p.indices[i + 2]] = [p.indices[i + 2], p.indices[i + 1]];
    }
    return p;
  });
  made.set(id, parts); return parts;
}
const corners = (stance, key, slot, list, only) => CORNERS.filter(c => !only || only === c[2]).flatMap(([id, dir, end]) => shapes(key, stance[end], end === 'rear', list, dir).map(p => {
  const s = (typeof slot === 'function' ? slot(p.name) : slot).replace('xx', id); return { ...p, name: `${s}_${p.name}`, slot: s, parent: `wheel_${id}` };
}));
const SEAT = { front: 55, rear: -78 }; // where the caliper sits, in degrees from the top, plus is to the rear
const hung = (g, detail) => caliper(g, detail).map(({ tone, shape, ...p }) => ({ ...p, shape: shape.map(S.turn('x', SEAT[g.rear ? 'rear' : 'front'])), uv: T.spot(tone), material: 'metal', dim: .85 }));

function build({ stance, detail = 'near' }) {
  const all = corners(stance, 'wheel ' + detail, n => /^(TREAD|WALL)/.test(n) ? 'TIRE_xx' : 'WHEEL_xx', (g, w, dir) => [...rim(g, detail), ...tyre(g, w, detail, dir)]);
  if (detail === 'far') return all;
  // The rear calipers hang on the body.
  const { centreX, y, z } = stance.rear;
  return [...all, ...[1, -1].flatMap(dir => shapes('rear caliper ' + detail, stance.rear, true, g => hung(g, detail), dir).map(({ streams, ...p }) => ({ ...p, name: 'REAR_' + p.name + (dir > 0 ? '_L' : '_R'), parent: 'body', positions: p.positions.map((v, i) => v + [dir * centreX, y, z][i % 3]) })))];
}
const buildBlur = ({ stance, detail = 'near' }) => corners(stance, 'blur ' + detail, 'WHEEL_xx_BLUR', g => rim(g, detail, true)).map(p => ({ ...p, blur: true }));
const buildBrakes = ({ stance, detail = 'near' }) => [...corners(stance, 'disc ' + detail, 'DISC_xx', g => brake(g, detail)), ...corners(stance, 'caliper ' + detail, 'CALIPER_xx', g => hung(g, detail), 'front')];
const tyreSkin = (...a) => require('../f40/parts/wheels').tyreSkin(...a);
module.exports = { build, buildBlur, buildBrakes, tyreSkin, textures };
