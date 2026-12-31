'use strict';
const S = require('../delorean/textures/shapes');
const { spot } = require('../delorean/textures/sheet');
const letters = require('../boss/letters');
const { add, sub, mul, unit, mix, len, range, frame, move, turn, chain, circle, TAU } = S;
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
const right = [-1, 0, 0], front = [0, 0, -1];
const offset = (p, axis, distance) => add(p, mul(axis, distance));
const polar = a => [Math.cos(a), Math.sin(a), 0];

// Short straight ends leave room for a boot or a flange on each bend.
function bends(points, radius, steps) {
  const path = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i], a = sub(points[i - 1], p), b = sub(points[i + 1], p);
    const cut = Math.min(radius, len(a) * .47, len(b) * .47);
    const start = offset(p, unit(a), cut), end = offset(p, unit(b), cut);
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      path.push(mix(mix(start, p, t), mix(p, end, t), t));
    }
  }
  return [...path, points.at(-1)];
}

module.exports = truck => {
  const f = truck.dims.front;
  const CLEAR = [
    { name: 'S480 compressor', x: [-.55, -.25], z: [f - .515, f - .30], y: 1.52 },
    { name: 'Air box', x: [-.50, -.30], z: [f - .593, f - .48], y: 1.458 },
    { name: 'Cold pipe', x: [-.36, -.15], z: [f - .44, f - .15], y: 1.52 },
    { name: 'Turbine blanket', x: [-.55, -.26], z: [f - .24, f - .13], y: 1.50 },
    { name: 'Downpipe', x: [-.54, -.33], z: [f - .13, f + .12], y: 1.435 }
  ];

  function build({ detail }) {
    const near = detail === 'near', far = detail === 'far';
    const lod = (a, b, c) => near ? a : far ? c : b;
    const bins = new Map();
    let group;
    function put(colour, shape, material = 'metal') {
      // A change in finish must not move a piece to a different mesh at a distance.
      const name = 'RAM_' + group + (material === 'glass' ? '_WINDOW' : '');
      if (!bins.has(name)) bins.set(name, { material, shape: new S.Shape() });
      const uv = spot(colour);
      const combined = bins.get(name).shape;
      for (const [a, b, c] of shape.t) combined.tri(a, b, c, uv(a), uv(b), uv(c));
    }
    function box(colour, p, size, bevel = 0, angle = 0) {
      const place = chain(turn('z', angle), move(...p));
      put(colour, S.box(...size, { bevel: near && !['BAY', 'BLOCK', 'FUEL'].includes(group) ? bevel : 0, place }));
    }
    function panel(colour, p, w, d, h, r, bevel = .003) {
      const outline = S.roundRect(w, d, r, lod(4, 2, 1));
      put(colour, S.plate(outline, h, { bevel: far ? 0 : bevel, place: frame(p, X, front, Y) }));
    }
    function spin(colour, p, axis, profile, n = lod(32, 14, 8)) {
      const u = Math.abs(axis[1]) > .9 ? X : unit(S.cross(Y, axis));
      const place = frame(p, axis, u);
      put(colour, S.lathe([...profile, profile[0]], n, { place }).solid());
    }
    function disc(colour, p, axis, radius, depth, n, edge = 0) {
      const end = !near || !edge ? [[depth, radius]] : [[depth - edge, radius], [depth, radius - edge]];
      const sides = Math.min(n || 32, lod(32, 12, 6));
      const place = frame(p, axis, Math.abs(axis[1]) > .9 ? X : unit(S.cross(Y, axis)));
      const rows = [[0, radius], ...end].map(([z, r]) => circle(r, sides).map(([u, v]) => place([z, u, v])));
      put(colour, S.loft(rows));
    }
    function band(colour, p, axis, r, width, wall = .004, n) {
      const h = width / 2;
      spin(colour, p, axis, [[-h, r - wall], [-h, r], [h, r], [h, r - wall]], n);
    }
    function pipe(colour, points, radius, bend = .05, n = lod(14, 8, 5), steps = lod(4, 2, 1)) {
      const path = points.length > 2 && (!far || radius >= .03) ? bends(points, bend, steps) : points;
      put(colour, S.tube(path, radius, { seg: n }));
    }
    function bolt(p, axis, r = .008, colour = 'steel') {
      if (far || (!near && ['BAY', 'MANIFOLD', 'BLOCK', 'FUEL'].includes(group))) return;
      const washer = near && !['BAY', 'BLOCK', 'MANIFOLD', 'FUEL'].includes(group);
      if (washer) disc('lead', p, axis, r * 1.35, .003, 12);
      const base = offset(p, axis, washer ? .002 : 0);
      disc(colour, base, axis, r, r, 6, r * .18);
    }
    function bolts(p, axis, r, count, size = .006) {
      if (far) return;
      const u = Math.abs(axis[1]) > .9 ? X : unit(S.cross(Y, axis));
      const v = S.cross(axis, u);
      for (let i = 0; i < count; i++) {
        const a = TAU * (i + .5) / count;
        bolt(add(p, add(mul(u, r * Math.cos(a)), mul(v, r * Math.sin(a)))), axis, size);
      }
    }
    function clamp(p, axis, r, vBand = false, side = Y) {
      if (far) return;
      const w = vBand ? .022 : .013;
      band('polish', p, axis, r + .004, w, .006, lod(24, 14, 8));
      if (near) {
        for (const sign of [-1, 1]) {
          band('steel', offset(p, axis, sign * w * .4), axis, r + .007, .004, .005, 24);
        }
      }
      if (!near) return;
      const tangent = S.cross(axis, side);
      const seat = offset(p, side, r + .006);
      const stud = offset(seat, side, .006);
      for (const sign of [-1, 1]) {
        const ear = offset(seat, tangent, sign * .012);
        disc('steel', offset(ear, axis, -w / 2), axis, .008, w, 10);
      }
      disc('polish', offset(stud, tangent, -.021), tangent, .004, .048, 8);
      bolt(offset(stud, tangent, .015), tangent, .007, 'polish');
    }
    function boot(p, axis, r, length, side = Y) {
      if (far) {
        disc('rubber', offset(p, axis, -length / 2), axis, r + .006, length, 6);
        return;
      }
      const h = length / 2;
      spin('rubber', p, axis, [[-h, r - .003], [-h, r + .005], [-h * .4, r + .005],
        [0, r + .009], [h * .4, r + .005], [h, r + .005], [h, r - .003]], lod(24, 14, 8));
      for (const sign of [-1, 1]) clamp(offset(p, axis, sign * (h - .014)), axis, r + .005, false, side);
    }
    function braid(points, r) {
      pipe('lead', points, r, .035, lod(10, 6, 5));
      if (!near) return;
      const path = bends(points, .035, 4);
      const lengths = [0];
      for (let i = 1; i < path.length; i++) {
        lengths.push(lengths[i - 1] + len(sub(path[i], path[i - 1])));
      }
      const count = Math.ceil(lengths.at(-1) / .005);
      let k = 1;
      const wire = range(count + 1, i => {
        const d = lengths.at(-1) * i / count;
        while (k < path.length - 1 && lengths[k] < d) k++;
        return mix(path[k - 1], path[k], (d - lengths[k - 1]) / (lengths[k] - lengths[k - 1]));
      });
      const rings = [];
      let u = X;
      for (let i = 0; i < wire.length; i++) {
        const tangent = unit(sub(wire[Math.min(i + 1, count)], wire[Math.max(0, i - 1)]));
        u = unit(sub(u, mul(tangent, S.dot(u, tangent))));
        const v = S.cross(tangent, u);
        rings.push([u, v]);
      }
      for (const sign of [-1, 1]) {
        const strand = wire.map((q, i) => {
          const a = sign * i * .82;
          const [u, v] = rings[i];
          return add(q, mul(add(mul(u, Math.cos(a)), mul(v, Math.sin(a))), r));
        });
        put('alloy', S.tube(strand, .0014, { seg: 4 }));
      }
    }

    // The scroll grows towards the outlet. Its inner edge follows the diffuser.
    function scroll(p, angle, direction, scale, hot) {
      const n = lod(44, 22, 12), sides = lod(14, 8, 6);
      const radius = t => scale * (.015 + .032 * Math.sqrt(t));
      const section = (t, a) => {
        const r = radius(t), centre = offset(p, polar(a), .054 * scale + r);
        return circle(r, sides).map(([u, v]) => add(offset(centre, polar(a), u), mul(Z, v * .96)));
      };
      const rows = range(n + 1, i => {
        const t = i / n;
        return section(t, angle - direction * (1 - t) * TAU * .90);
      });
      const tangent = mul(polar(angle + Math.PI / 2), direction);
      const outlet = offset(p, polar(angle), .101 * scale);
      rows.push(rows.at(-1).map(q => offset(q, tangent, .062 * scale)));
      put(hot ? 'iron' : 'polish', S.loft(rows));
      if (hot && !far) {
        const blanket = rows.slice(0, -1).map((row, i) => {
          const a = angle - direction * (1 - i / n) * TAU * .90;
          const centre = offset(p, polar(a), .054 * scale + radius(i / n));
          return row.map(q => offset(q, unit(sub(q, centre)), .006));
        });
        put('cloth', S.loft(blanket));
        if (near) {
          for (const j of [2, 8]) {
            put('heatShield', S.tube(blanket.map(row => row[j]), .002, { seg: 5 }));
          }
        }
      }
      return offset(outlet, tangent, .057 * scale);
    }

    function wheel(p, scale) {
      const point = (z, radius) => [z * scale, radius * scale];
      spin('alloy', p, Z, [[-.068, 0], [-.068, .009], [-.061, .012], [-.031, .020],
        [-.015, .031], [-.005, .045], [0, .057], [0, 0]].map(q => point(...q)), lod(40, 22, 10));
      disc('polish', offset(p, front, .067 * scale), front, .008 * scale, .011 * scale, 6, .002);
      if (far) return;
      for (let i = 0; i < 14; i++) {
        const short = i % 2;
        const rows = range(lod(9, 5, 2), (j, n) => {
          const t = (short ? .34 : 0) + (1 - (short ? .34 : 0)) * j / (n - 1);
          const a = i * TAU / 14 + .92 * t * t;
          const root = .009 + .046 * t * t;
          const tip = .039 + .015 * t * t;
          const z = -.062 + .063 * t;
          const edge = z - .008 + .012 * t * t;
          return [[root, z, -.0014], [tip, edge, -.0008], [tip, edge, .0008], [root, z, .0014]]
            .map(([r, h, w]) => add(p, mul(add(add(mul(polar(a), r), mul(polar(a + Math.PI / 2), w)), mul(Z, h)), scale)));
        });
        put('alloy', S.loft(rows));
      }
    }

    function turbo(big) {
      group = big ? 'S480' : 'S363';
      const s = big ? 1 : .74;
      const p = big ? [-.40, 1.36, -.36] : [-.34, 1.16, .035];
      const at = z => offset(p, Z, z * s);
      const profile = points => points.map(([z, r]) => [z * s, r * s]);
      const outlet = scroll(p, big ? Math.PI / 2 : Math.PI, -1, s, false);
      if (far) {
        disc('alloy', at(-.065), Z, .074 * s, .116 * s, 8);
        disc('iron', at(.05), Z, .051 * s, .096 * s);
        disc('iron', at(.13), Z, .072 * s, .144 * s);
        const inlet = scroll(at(.175), big ? Math.PI : 0, big ? 1 : -1, s * .89, true);
        spin('chrome', p, Z, profile([[-.155, .075], [-.15, .081], [-.09, .057],
          [-.044, .065], [-.044, .041], [-.15, .041]]));
        return { outlet, inlet, shaft: at(.274) };
      }
      spin('alloy', p, Z, profile([[-.045, .043], [-.042, .064], [-.026, .077],
        [.024, .077], [.042, .068], [.046, .059], [.046, .029], [-.045, .029]]));
      spin('chrome', p, Z, profile([[-.155, .070], [-.153, .078], [-.147, .081],
        [-.138, .080], [-.132, .069], [-.110, .059], [-.090, .057], [-.074, .062],
        [-.046, .065], [-.038, .057], [-.038, .043], [-.093, .041], [-.119, .044],
        [-.139, .052], [-.151, .064]]), lod(48, 28, 12));
      band('iron', at(-.09), Z, .060 * s, .009, .005);
      wheel(at(-.025), s);
      disc('lead', at(-.021), Z, .059 * s, .018 * s);
      disc('steel', at(.037), Z, .082 * s, .014 * s);
      if (!far) {
        band('chrome', at(.041), Z, .084 * s, .007, .005);
        for (let i = 0; i < 8; i++) {
          const a = i * TAU / 8;
          const rib = offset(at(.029), polar(a), .06 * s);
          box('alloy', rib, [.034 * s, .009, .03 * s], 0, a / S.RAD);
        }
      }
      bolts(at(.051), Z, .072 * s, 8);
      spin('iron', p, Z, profile([[.05, 0], [.05, .054], [.067, .053], [.074, .039],
        [.107, .039], [.12, .052], [.134, .058], [.134, 0]]));
      clamp(at(.126), Z, .057 * s, true, X);
      const turbine = at(.175);
      const inlet = scroll(turbine, big ? Math.PI : 0, big ? 1 : -1, s * .89, true);
      disc('iron', at(.13), Z, .075 * s, .085 * s);
      spin('iron', p, Z, profile([[.21, 0], [.21, .077], [.224, .068], [.24, .060],
        [.256, .060], [.26, .067], [.274, .067], [.274, 0]]));
      clamp(at(.263), Z, .067 * s, true, X);
      const oil = offset(at(.092), Y, .038 * s);
      if (near) {
        for (const z of [.071, .112]) band('polish', at(z), Z, .043 * s, .006, .005, 24);
        for (const sign of [-1, 1]) {
          const boss = offset(at(.095), X, sign * .038 * s);
          disc('lead', boss, mul(X, sign), .017, .012, 12);
          bolt(offset(boss, X, sign * .012), mul(X, sign), .009, 'brass');
        }
      }
      disc('brass', oil, Y, .012, .016, 6);
      disc('polish', offset(oil, Y, .016), Y, .009, .014, 8);
      braid([offset(oil, Y, .026), offset(oil, Y, .065), add(oil, [.089, .055, .02]),
        [-.146, 1.155, oil[2]], [-.155, .92, oil[2]]], .007);
      disc('steel', [-.155, .92, oil[2]], Y, .014, .018, 6);
      pipe('rubber', [offset(at(.094), Y, -.034), offset(at(.094), Y, -.185),
        [-.202, .805, at(.094)[2]]], .016);
      return { outlet, inlet, shaft: at(.274) };
    }

    function airBox() {
      group = 'FILTER';
      const centre = [-.40, 1.36, -.549];
      const face = offset(centre, front, .03);
      const window = [offset(face, Z, .004), offset(face, Z, .008)];
      put('chrome', S.tube(window, .084, { seg: lod(32, 16, 8) }), 'glass');
      if (far) {
        band('shell', offset(centre, Z, .01), Z, .096, .08, .017);
        band('polish', face, Z, .098, .012, .019);
        pipe('shell', [[-.4, 1.27, -.535], [-.4, 1.215, -.535], [-.47, 1.128, -.498]], .045);
        disc('red', [-.47, 1.128, -.498], Z, .08, .186);
        box('lead', [-.476, 1.015, -.342], [.115, .061, .072]);
        box('steel', [-.482, .969, -.339], [.156, .032, .08]);
        return;
      }
      spin('shell', centre, Z, [[-.03, .082], [-.03, .094], [-.021, .096], [.05, .096],
        [.057, .084], [.057, .074], [.046, .074], [.043, .085], [-.03, .085]]);
      band('polish', face, Z, .098, .012, .016);
      bolts(offset(face, front, .006), front, .090, 8, .0045);
      band('black', offset(centre, Z, .052), Z, .084, .014, .014);
      band('rubber', offset(centre, Z, .057), Z, .083, .016, .009);
      
      const neck = [-.447, 1.158, -.535];
      pipe('shell', [[-.4, 1.267, -.535], [-.4, 1.215, -.535], neck, [-.47, 1.128, -.498]], .045);
      const base = [-.47, 1.128, -.498];
      const end = offset(base, Z, .174);
      disc('rubber', offset(base, front, .022), Z, .072, .038, 24, .006);
      disc('rubber', end, Z, .087, .015, 24, .005);
      disc('strap', base, Z, .069, .18, lod(28, 16, 8));
      if (!far) {
        const n = lod(56, 28, 10);
        const pleats = (p, r) => range(n * 2, i => offset(p, polar(i * Math.PI / n), r - (i % 2) * .009));
        put('red', S.loft([pleats(base, .077), pleats(end, .086)]));
        clamp(offset(base, Z, .003), Z, .074, false, right);
      }
      box('lead', [-.476, 1.015, -.342], [.115, .061, .072]);
      box('steel', [-.482, .969, -.339], [.156, .032, .08]);
      bolt([-.445, .986, -.336], Y);
    }

    function plumbing(big, small) {
      group = 'COLD';
      const cold = [big.outlet, [-.205, 1.461, -.36], [-.205, 1.38, -.36],
        [-.205, 1.31, -.26], [-.34, 1.16, -.19], [-.34, 1.16, -.066]];
      pipe('red', cold, .042, .09, lod(24, 14, 8));
      boot([-.311, 1.461, -.36], X, .046, .068, front);
      boot([-.34, 1.16, -.123], Z, .046, .082, right);
      group = 'HOT';
      const hot = [small.outlet, [-.415, .99, .035], [-.415, .965, -.071], [-.32, .98, -.195],
        [-.32, 1.03, -.435], [-.465, 1.03, -.574], [-.465, 1.03, -.747]];
      pipe('red', hot, .037, .09, lod(20, 12, 8));
      boot([-.415, 1.084, .035], Y, .037, .066, right);
      boot([-.465, 1.03, -.638], Z, .037, .078, Y);
      group = 'CROSSOVER';
      const cross = [small.shaft, [-.34, 1.16, .345], [-.435, 1.102, .345],
        [-.546, 1.094, .24], [-.546, 1.094, -.165], [-.49, 1.16, -.185], big.inlet];
      pipe('iron', cross, .047, .095, lod(20, 12, 7));
      clamp([-.49, 1.237, -.185], Y, .047, true, right);
      group = 'DOWNPIPE';
      const down = [big.shaft, [-.4, 1.36, .045], [-.46, 1.30, .122], [-.49, 1.13, .211],
        [-.44, .902, .36], [-.44, .69, .58], [-.44, .59, .72]];
      pipe('steel', down, .0635, .10, lod(24, 14, 8));
      if (near) {
        for (const z of [-.065, .007]) {
          const seam = [-.4, 1.36, z];
          const beads = range(48, i => offset(seam, polar(i * TAU / 48), .064));
          put('polish', S.tube(beads, .0025, { seg: 6, closed: true }));
        }
      }
      if (!far) {
        for (const [z, colour, width] of [[-.058, 'bronze', .010], [-.046, 'purple', .010],
          [-.029, 'navy', .018], [-.008, 'blueGrey', .018]]) {
          band(colour, [-.4, 1.36, z], Z, .065, width, .003, lod(32, 14, 8));
        }
      }
      group = 'GATE';
      const gate = [-.54, 1.165, .02];
      pipe('iron', [[-.546, 1.094, .02], gate], .025);
      disc('iron', gate, Y, .038, .045, 20, .007);
      clamp(offset(gate, Y, .006), Y, .038, true, right);
      pipe('steel', [[-.516, 1.188, .02], [-.45, 1.205, .02], [-.434, 1.312, .05]], .025);
      disc('polish', offset(gate, Y, .042), Y, .043, .016, 24, .004);
      disc('red', offset(gate, Y, .058), Y, .039, .043, 24, .008);
      band('alloy', offset(gate, Y, .063), Y, .042, .008);
      bolts(offset(gate, Y, .101), Y, .029, 6, .004);
      disc('brass', offset(gate, Y, .10), Y, .009, .017, 8);
      pipe('cable', [[-.54, 1.28, .02], [-.56, 1.316, .02], [-.569, 1.29, -.122],
        [-.568, 1.28, -.282], [-.508, 1.306, -.306], [-.484, 1.34, -.35]], .005);
    }

    function block() {
      group = 'BLOCK';
      box('iron', [0, .884, .05], [.43, .33, 1.06], .016);
      box('lead', [0, .61, .05], [.384, .247, .9], .022);
      box('iron', [0, .464, .205], [.364, .126, .555], .018);
      box('steel', [0, .74, .05], [.45, .024, 1.045]);
      box('lead', [0, 1.093, .05], [.39, .15, 1.02], .012);
      box('iron', [0, 1.166, .05], [.366, .024, 1.01]);
      for (const side of [-1, 1]) {
        for (let i = 0; !far && i < 6; i++) {
          const z = -.323 + i * .148;
          box('iron', [side * .211, .89, z], [.036, .285, .081], .008);
          bolt([side * .227, .92, z], mul(X, side));
          box('steel', [side * .208, .677, z], [.038, .05, .062]);
        }
        box('lead', [side * .285, .661, .006], [.156, .06, .16]);
        box('rubber', [side * .332, .612, .006], [.08, .055, .13]);
      }
      group = 'COVER';
      if (!far) panel('rubber', [0, 1.167, .052], .318, .96, .026, .05);
      panel('shell', [0, 1.19, .052], .302, .942, .076, .05, .012);
      if (!far) panel('lead', [0, 1.261, .054], .223, .805, .015, .04, .005);
      panel('glossBlack', [0, far ? 1.265 : 1.275, .054], .208, .789, far ? .022 : .012, .037, .004);
      for (const sign of [-1, 1]) {
        box('polish', [sign * .091, 1.288, .05], [.005, .006, .69]);
        box('red', [sign * .079, 1.288, .05], [.009, .005, .69]);
        for (let i = 0; !far && i < 7; i++) {
          const z = -.38 + i * .144;
          disc('lead', [sign * .132, 1.264, z], Y, .015, .008, 12);
          bolt([sign * .132, 1.272, z], Y, .008, 'polish');
        }
      }
      if (!far) {
        const glyphs = letters.text('CUMMINS', { height: .064, gap: .16, detail });
        const place = frame([0, 1.286, .034], Z, right, Y);
        put('alloy', letters.solid(glyphs, .014, { bevel: .0014, place, back: true }));
      }
      const cap = [0, 1.285, -.30];
      disc('rubber', cap, Y, .045, .014, 32, .004);
      if (near) {
        for (let i = 0; i < 24; i++) {
          const p = offset(cap, [Math.cos(i * TAU / 24), 0, Math.sin(i * TAU / 24)], .044);
          disc('shell', p, Y, .003, .012, 6);
        }
      }
      disc('yellow', offset(cap, Y, .013), Y, .032, .004, 24);
      if (near) {
        const can = [[-.016, -.009], [.008, -.009], [.008, -.004], [.023, .007],
          [.023, .011], [.008, .003], [.008, .006], [-.016, .006]];
        put('black', S.plate(can, .004, { place: frame([0, 1.301, -.30], X, front, Y) }));
        box('black', [-.005, 1.303, -.309], [.007, .004, .008]);
        box('black', [-.005, 1.303, -.313], [.015, .004, .004]);
        box('black', [-.017, 1.303, -.30], [.006, .004, .024]);
        box('black', [-.01, 1.303, -.289], [.017, .004, .004]);
      } else {
        box('black', [0, 1.303, -.30], [.047, .004, .011]);
      }
      group = 'MANIFOLD';
      for (let i = 0; i < 6; i++) {
        const z = -.323 + i * .148;
        box('iron', [-.19, 1.095, z], [.022, .094, .102], .006);
        for (const side of [-1, 1]) bolt([-.201, 1.095 + side * .035, z + side * .032], right);
        pipe('iron', [[-.19, 1.094, z], [-.223, 1.094, z], [-.248, 1.047, z]], .032);
      }
      pipe('iron', [[-.248, 1.047, -.323], [-.248, 1.047, .417]], .046);
      box('iron', [-.268, 1.073, .165], [.116, .034, .144], .006);
      box('steel', [-.268, 1.094, .165], [.129, .012, .147]);
      for (const x of [-.319, -.218]) for (const z of [.108, .222]) bolt([x, 1.1, z], Y);
      pipe('iron', [[-.273, 1.083, .165], [-.273, 1.144, .165]], .034);
      box('lead', [-.25, 1.014, -.204], [.079, .187, .075]);
      box('steel', [-.323, 1.153, -.204], [.22, .032, .084]);
      box('iron', [-.397, 1.209, -.204], [.085, .1, .072]);
      for (const x of [-.246, -.409]) bolt([x, 1.169, -.232], Y);
      if (!far) {
        for (const z of [-.235, -.175]) {
          const web = [[-.389, 1.166], [-.39, 1.223], [-.306, 1.166]];
          put('iron', S.plate(web, .009, { place: move(0, 0, z) }));
        }
      }
    }

    function fuel() {
      group = 'FUEL';
      const rail = [.282, 1.133, -.356];
      disc('steel', rail, Z, .019, .805, lod(18, 12, 6));
      for (const z of far ? [] : [-.361, .449]) {
        disc('lead', [.282, 1.133, z], Z, .024, .018, 8);
      }
      for (let i = 0; i < 6; i++) {
        const z = -.323 + i * .148;
        const feed = [.282, 1.148, z];
        const injector = [.186, 1.136, z];
        box('iron', [.222, 1.092, z], [.095, .083, .043], .006);
        if (!far) {
          disc('steel', feed, Y, .013, .029, 6);
          disc('alloy', injector, Y, .014, .039, 6);
          for (const p of [feed, injector]) {
            disc('polish', offset(p, Y, .021), Y, .010, .017, 6);
            disc('lead', offset(p, Y, .035), Y, .008, .012, 8);
          }
        }
        if (far) {
          pipe('alloy', [feed, [.282, 1.252, z], [.186, 1.252, z], injector], .006, .03, 4);
          continue;
        }
        pipe('alloy', [offset(feed, Y, .034), [.282, 1.236, z], [.259, 1.258, z + .016],
          [.201, 1.258, z + .016], [.186, 1.232, z], offset(injector, Y, .031)], .005, .03, lod(10, 6, 4), lod(4, 2, 1));
        if (near) {
          for (const x of [.19, .282]) band('brass', [x, 1.213, z], Y, .007, .007, .004, 8);
        }
      }
      for (const z of far ? [] : [-.24, .20, .395]) {
        box('lead', [.252, 1.111, z], [.083, .062, .027]);
        bolt([.287, 1.141, z], Y);
      }
      box('iron', [.24, .951, -.353], [.127, .18, .174], .014);
      disc('steel', [.28, .962, -.444], Z, .067, .085);
      bolts([.28, .962, -.444], front, .053, 5);
      pipe('steel', [[.286, 1.014, -.402], [.322, 1.042, -.406], [.32, 1.14, -.391],
        [.282, 1.133, -.354]], .007, .025);
      for (const z of [.34, .49]) {
        const p = [.399, .89, z];
        disc('shell', p, Y, .054, .194, lod(24, 12, 8), .009);
        disc('steel', offset(p, Y, .179), Y, .059, .032);
        if (!far) {
          band('polish', offset(p, Y, .17), Y, .057, .012);
          band('iron', offset(p, Y, .023), Y, .057, .011);
        }
        disc('brass', offset(p, Y, .21), Y, .013, .018, 6);
        box('lead', [.321, 1.069, z], [.16, .043, .065]);
        box('iron', [.245, 1.053, z], [.064, .086, .067]);
        bolt([.354, 1.09, z], Y);
        pipe('rubber', [offset(p, Y, .217), [.399, 1.14, z], [.347, 1.16, z], [.328, 1.082, z]], .011);
      }
      pipe('cable', [[.329, 1.085, .49], [.329, 1.05, .24], [.334, 1.02, -.35], [.288, 1.01, -.401]], .012);
      group = 'HORN';
      const base = [.259, 1.101, .04];
      box('iron', [.209, 1.096, .04], [.05, .096, .122], .008);
      box('alloy', base, [.093, .099, .128], .012);
      for (const z of [-.009, .089]) for (const y of [1.07, 1.134]) bolt([.306, y, z], X);
      pipe('alloy', [[.276, 1.106, .04], [.36, 1.102, .04], [.403, 1.15, .04],
        [.403, 1.237, -.018], [.403, 1.237, -.11]], .048, .064, lod(24, 12, 8));
      pipe('red', [[.403, 1.237, -.087], [.403, 1.237, -.29], [.39, 1.202, -.46],
        [.461, 1.056, -.54], [.466, 1.03, -.747]], .042, .11, lod(24, 14, 8));
      boot([.403, 1.237, -.129], Z, .048, .088, X);
      boot([.466, 1.03, -.634], Z, .042, .078, X);
      disc('brass', [.401, 1.268, -.064], Y, .011, .036, 6);
      pipe('cable', [[.401, 1.303, -.064], [.433, 1.303, -.064], [.453, 1.266, .12],
        [.422, 1.194, .35], [.422, 1.18, .62]], .006);
    }

    function drive() {
      group = 'DRIVE';
      box('iron', [0, .935, -.477], [.402, .387, .063], .014);
      const pulley = (x, y, radius, colour) => {
        const p = [x, y, -.511];
        disc('lead', p, front, radius, .033, lod(32, 16, 8));
        if (!far) disc(colour, offset(p, front, .031), front, radius * .85, .012, lod(28, 16, 8), .005);
        if (!far) disc('steel', offset(p, front, .04), front, radius * .35, .013, 12);
        bolt(offset(p, front, .05), front, radius * .15);
      };
      pulley(0, .8, .109, 'iron');
      pulley(-.178, .94, .047, 'steel');
      pulley(.213, 1.044, .052, 'iron');
      pulley(.19, .856, .057, 'steel');
      pulley(0, 1.025, .076, 'steel');
      box('iron', [.159, 1.014, -.422], [.128, .129, .161], .01);
      const alt = [.213, 1.044, -.497];
      disc('alloy', alt, Z, .09, .154, 24, .009);
      if (!far) disc('iron', offset(alt, Z, .027), Z, .092, .076);
      if (!far) {
        for (let i = 0; i < 14; i++) {
          const angle = 360 * i / 14;
          const position = offset(alt, polar(angle * S.RAD), .091);
          box('alloy', offset(position, Z, .064), [.013, .024, .084], 0, angle);
        }
        band('copper', offset(alt, Z, .061), Z, .094, .026);
      }
      disc('lead', [.19, .856, -.502], Z, .071, .124);
      const belt = [[-.225, .94], [-.095, .745], [-.04, .696], [.046, .704], [.228, .81],
        [.249, .855], [.264, 1.069], [.21, 1.097], [.02, 1.102], [-.056, 1.082], [-.222, .964]];
      put('belt', S.loft(belt.map(([x, y], i) => {
        const p = [x, y, -.529];
        const d = unit(sub([...belt[(i + 1) % belt.length], 0], [...belt[(i + belt.length - 1) % belt.length], 0]));
        const normal = S.cross(d, Z);
        return [[-.004, -.012], [.004, -.012], [.004, .012], [-.004, .012]]
          .map(([k, z]) => offset(offset(p, normal, k), Z, z));
      }), { wrap: true }));
      group = 'FAN';
      const hub = [0, 1.025, -.598];
      disc('iron', hub, Z, .065, .071);
      disc('steel', hub, front, far ? .245 : .092, .022, 24, .005);
      bolts(offset(hub, front, .022), front, .071, 6);
      for (let i = 0; !far && i < 9; i++) {
        const rows = range(lod(6, 4, 2), (j, n) => {
          const t = j / (n - 1);
          const r = .079 + .172 * t;
          const a = i * TAU / 9 + t * .34;
          const w = .023 + .013 * t;
          return [[-w, -.014], [w, .014], [w, .019], [-w, -.009]]
            .map(([u, v]) => add(hub, add(offset(mul(polar(a), r), polar(a + Math.PI / 2), u), mul(Z, v))));
        });
        put('black', S.loft(rows));
      }
      spin('shell', hub, Z, [[-.058, .263], [-.058, .30], [-.026, .285], [.032, .285],
        [.037, .274], [.037, .263]], lod(48, 24, 12));
      for (const sign of [-1, 1]) {
        box('shell', [sign * .316, .96, -.647], [.125, .494, .041], .007);
        box('lead', [sign * .373, .95, -.688], [.065, .578, .086], .009);
        if (!far) box('iron', [sign * .403, .94, -.719], [.017, .563, .116]);
        for (const y of [.746, 1.19]) bolt([sign * .37, y, -.642], Z);
      }
      group = 'COOLER';
      for (const [z, colour] of far ? [[-.726, 'alloy']] : [[-.682, 'iron'], [-.75, 'alloy']]) {
        box('grille', [0, .948, z], [.693, .485, far ? .106 : .052]);
        for (const y of [.69, 1.20]) box(colour, [0, y, z], [.761, .05, .057], .006);
        for (const sign of [-1, 1]) {
          box(colour, [sign * .365, .948, z], [.043, .502, .057], .009);
        }
        if (!far) {
          const count = lod(40, 18, 6);
          for (let i = 0; i < count; i++) {
            box('steel', [0, .715 + .46 * i / count, z - .027], [.69, .004, .008]);
          }
        }
      }
      for (const sign of [-1, 1]) {
        const x = sign * .465;
        const port = [x, 1.03, -.749];
        box('alloy', [sign * .417, .947, -.752], [.118, .50, .056], .009);
        disc('alloy', port, Z, .049, .076);
        if (!far) band('polish', offset(port, Z, .071), Z, .052, .009, .005);
        if (near) {
          for (const y of [.78, .965, 1.127]) {
            box('steel', [sign * .409, y, -.72], [.08, .012, .009]);
          }
        }
      }
      box('lead', [0, 1.225, -.69], [1.17, .027, .10], .006);
      for (const sign of [-1, 1]) {
        box('iron', [sign * .55, 1.164, -.69], [.066, .114, .115]);
        bolt([sign * .55, 1.237, -.674], Y);
      }
      disc('steel', [.244, 1.232, -.68], Y, .034, .024);
      disc('black', [.244, 1.25, -.68], Y, .041, .012, 20, .004);
      if (near) {
        box('steel', [.244, 1.262, -.68], [.083, .006, .027], .002);
        box('yellow', [.244, 1.266, -.68], [.042, .004, .016]);
      }
      pipe('rubber', [[.178, 1.126, -.468], [.182, 1.174, -.536], [.149, 1.169, -.612],
        [.109, 1.169, -.666]], .024);
      pipe('rubber', [[-.116, .765, -.477], [-.145, .742, -.526], [-.184, .741, -.661]], .029);
    }

    function bay() {
      group = 'BAY';
      // The pipe drops through the open foot of the firewall.
      box('shell', [0, 1.048, .626], [1.43, .678, .032], .012);
      box('shell', [.167, .631, .626], [1.096, .156, .032]);
      box('shell', [-.619, .631, .626], [.192, .156, .032]);
      box('lead', [0, 1.369, .561], [1.432, .052, .145], .009);
      box('rubber', [0, 1.396, .518], [1.426, .018, .019]);
      for (const sign of [-1, 1]) {
        const x = sign * .63;
        box('shell', [x, .711, -.052], [.173, .56, 1.24], .015);
        box('lead', [x, .996, -.052], [.177, .038, 1.266], .008);
        box('shell', [sign * .694, 1.103, -.035], [.052, .23, 1.26], .008);
        box('lead', [sign * .668, 1.216, -.025], [.105, .025, 1.21], .005);
        box('iron', [sign * .653, 1.26, .525], [.095, .085, .148], .011);
        for (const z of far ? [] : [-.565, -.133, .26, .56]) {
          bolt([sign * .686, 1.227, z], Y);
          box('lead', [sign * .588, 1.10, z], [.095, .185, .033]);
        }
        box('iron', [sign * .625, .89, -.51], [.159, .087, .24]);
        box('shell', [sign * .585, .914, -.51], [.234, .074, .249]);
        box('black', [sign * .605, .977, -.51], [.194, .106, .24], .01);
        box('lead', [sign * .605, 1.024, -.51], [.201, .033, .245], .006);
        box('iron', [sign * .59, 1.046, -.51], [.047, .013, .263], .004);
        for (const s of far ? [] : [-1, 1]) {
          const p = [sign * .636, 1.036, -.51 + s * .086];
          disc(s === 1 ? 'red' : 'rubber', p, Y, .029, .017, 16);
          disc('steel', offset(p, Y, .015), Y, .015, .013, 8);
          if (near) {
            band('polish', offset(p, Y, .012), Y, .031, .009, .005, 14);
            bolt(offset(p, Y, .028), Y, .009);
          }
          pipe(s === 1 ? 'red' : 'cable', [offset(p, Y, .018), [sign * .664, 1.082, p[2]],
            [sign * .676, 1.08, -.324], [sign * .66, 1.064, -.17], [sign * .668, 1.068, .606]], .011);
        }
        for (const z of far ? [] : [-.637, -.383]) {
          disc('steel', [sign * .59, .939, z], Y, .006, .121, 6);
          bolt([sign * .59, 1.052, z], Y);
        }
      }
      box('lead', [.573, 1.068, -.066], [.148, .084, .236], .008);
      box('iron', [.575, 1.022, -.066], [.131, .022, .228]);
      box('shell', [.574, 1.127, -.066], [.145, .053, .225], .006);
      for (const z of far ? [] : [-.14, .014]) box('iron', [.562, 1.153, z], [.043, .014, .025]);
      box('cream', [.576, 1.084, .308], [.173, .134, .252], .016);
      box('ivory', [.572, 1.166, .307], [.161, .049, .241], .012);
      disc('black', [.572, 1.19, .265], Y, .038, .026, 20, .005);
      disc('yellow', [.572, 1.216, .265], Y, .021, .004, 16);
      box('lead', [-.622, 1.065, .394], [.151, .13, .22], .015);
      box('ivory', [-.624, 1.153, .394], [.143, .067, .213], .011);
      disc('black', [-.60, 1.183, .391], Y, .035, .021, 18, .004);
      disc('blueWire', [-.60, 1.204, .391], Y, .024, .004, 18);
      pipe('rubber', [[-.6, 1.01, .346], [-.602, .955, .34], [-.61, .935, .241], [-.625, .942, -.26]], .013);
      pipe('rubber', [[.526, 1.08, .252], [.502, 1.08, .198], [.479, 1.08, .01],
        [.498, 1.113, -.38], [.487, 1.148, -.51], [.447, 1.159, -.575], [.37, 1.151, -.661]], .016);
      group = 'BRAKE';
      const booster = [.407, 1.28, .616];
      disc('shell', booster, front, .131, .125, 32, .014);
      if (!far) band('steel', offset(booster, front, .063), Z, .136, .012, .006);
      disc('iron', offset(booster, front, .106), front, .062, .078);
      disc('alloy', offset(booster, front, .15), front, .031, .161);
      box('ivory', [.407, 1.346, .368], [.094, .079, .143], .009);
      disc('black', [.407, 1.384, .36], Y, .035, .024, 20, .005);
      if (!far) {
        box('steel', [.407, 1.28, .432], [.128, .086, .018]);
        for (const sign of [-1, 1]) bolt([.407 + sign * .047, 1.28, .423], front);
      }
      for (const z of [.322, .397]) {
        pipe('steel', [[.42, 1.257, z], [.478, 1.257, z], [.49, 1.198, z],
          [.49, .96, z], [.327, .834, .608]], .005, .038, 6);
      }
      group = 'LOOM';
      for (const sign of [-1, 1]) {
        const x = sign * .18;
        const path = [[x, 1.209, .613], [x, 1.213, .545], [x, 1.187, .43],
          [x, 1.19, .24], [x, 1.188, -.228], [x, 1.154, -.445]];
        pipe('cable', path, .012, .04, lod(12, 8, 6));
        if (!far) {
          for (let i = 0; i < 6; i++) {
            const z = -.323 + i * .148;
            box('black', [x, 1.189, z], [.038, .032, .033]);
            box('lead', [sign * .162, 1.19, z], [.019, .026, .017]);
            if (near) box('yellowWire', [x, 1.204, z], [.016, .004, .01]);
          }
        }
        pipe('rubber', [[sign * .611, 1.061, .613], [sign * .518, 1.061, .569],
          [sign * .205, 1.056, .558], [sign * .189, 1.047, .457]], .014);
      }
      for (const z of [.467, .57]) {
        const x = z === .467 ? .074 : .111;
        pipe('rubber', [[x, 1.331, .617], [x, 1.332, z], [x, 1.331, .405],
          [x, 1.347, .301], [x + .075, 1.351, .267], [x + .137, 1.315, .298],
          [x + .135, 1.248, .433], [x + .117, 1.146, .504], [x + .117, 1.114, .469]], .015, .059);
        if (!far) {
          disc('steel', [x, 1.331, .579], Z, .02, .034, 12);
          disc('iron', [x + .117, 1.114, .469], Y, .019, .028, 12);
        }
      }
      box('lead', [.089, 1.34, .356], [.083, .043, .018], .004);
      bolt([.093, 1.36, .355], Y);
    }

    if (truck.bonnet !== 'open') return require('./chassis-hd2026').engine(truck, detail);
    block();
    const big = turbo(true), small = turbo(false);
    airBox();
    plumbing(big, small);
    fuel();
    drive();
    bay();
    return Array.from(bins, ([name, { shape, material }]) =>
      S.part(name, material, shape.map(move(0, 0, f)), { crease: 38 }));
  }

  return { build, CLEAR };
};
