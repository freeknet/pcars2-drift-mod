// The Part III drive-in car. Coordinates in metres, +X toward the driver's door,
// +Z toward the tail. Keep the asymmetry of the hood unit and rear plumbing.
'use strict';
const S = require('../textures/shapes.js');
const { spot, place, PLAIN } = require('../textures/sheet.js');
const skin = require('../shape/surface.js');
const { L } = require('../shape/lines.js');
const { add, sub, mul, unit, mix, move, turn, chain, frame, cross, curve, loft, lathe, tube, box, Shape } = S;
const UP = [0, 1, 0], BACK = [0, 0, 1], LEFT = [1, 0, 0];

// Each assembly uses one piece per finish. Splitting by assembly keeps the same
// pieces together at all distances and lets the mesh writer group them by size.
function assembly(name, detail, slot = 'CHASSIS') {
  const near = detail === 'near', far = detail === 'far';
  const segments = near ? 16 : far ? 6 : 10;
  const pieces = new Map();
  function put(finish, shape, lamp) {
    if (!pieces.has(finish)) {
      const uv = PLAIN[finish] ? spot(finish) : undefined;
      pieces.set(finish, { shape: new Shape(), uv, lamp: lamp || (PLAIN[finish]?.[3] ? 'glow' : undefined) });
    }
    pieces.get(finish).shape.add(shape);
  }
  function block(finish, center, size, bevel = 0, rotate = p => p) {
    put(finish, box(...size, { bevel: near ? bevel : 0, place: chain(rotate, move(...center)) }));
  }
  function pipe(finish, points, radius, smooth = true) {
    const path = smooth && !far && points.length > 2 ? curve(points, near ? 4 : 2) : points;
    put(finish, tube(path, radius, { seg: near ? 10 : far ? 4 : 6 }));
  }
  function spin(finish, center, profile, axis = UP, sides = segments, phase = 0) {
    const u = unit(cross(Math.abs(axis[1]) > 0.9 ? BACK : UP, axis));
    put(finish, lathe(profile, sides, { phase, place: frame(center, axis, u) }));
  }
  function cylinder(finish, center, radius, length, axis = UP, sides = segments) {
    spin(finish, center, [[0, 0], [0, radius], [length, radius], [length, 0]], axis, sides);
  }
  function bolt(point, axis = UP, r = 0.006) {
    if (far) return;
    if (near) cylinder('steel', point, r * 1.35, 0.002, axis, 10);
    cylinder('iron', add(point, mul(axis, 0.002)), r, 0.005, axis, 6);
  }
  function picture(name, corners, normal, lamp, vertical = [0, 1]) {
    const [top, bottom] = vertical;
    const uv = [[0, bottom], [1, bottom], [1, top], [0, top]].map(pair => place(name, ...pair));
    put(name, new Shape().quad(...corners, ...uv).facing(normal), lamp);
  }
  function panel(name, x, y, z, w, h, lamp, vertical) {
    picture(name, [[x + w / 2, y - h / 2, z], [x - w / 2, y - h / 2, z],
      [x - w / 2, y + h / 2, z], [x + w / 2, y + h / 2, z]], BACK, lamp, vertical);
  }
  function skin(name, shape, at) {
    const textured = new Shape();
    for (const face of shape.t) {
      const corners = face.slice(0, 3);
      textured.tri(...corners, ...corners.map(p => place(name, ...at(p))));
    }
    put(name, textured);
  }
  function meshPanel(rows, width, depth, outward, finish = 'mesh', lamp = 'glow') {
    const screen = new Shape();
    // Share the picture by the real way along the path. By row number the holes
    // came out five times longer on a long straight than in a tight bend.
    const way = [0];
    for (let i = 1; i < rows.length; i++) {
      way.push(way[i - 1] + Math.hypot(...sub(rows[i](0, depth), rows[i - 1](0, depth))));
    }
    const uv = (i, t) => place(finish, way[i] / way.at(-1), t);
    for (let i = 1; i < rows.length; i++) {
      const from = rows[i - 1], to = rows[i];
      screen.quad(from(-width, depth), to(-width, depth), to(width, depth), from(width, depth),
        uv(i - 1, 1), uv(i, 1), uv(i, 0), uv(i - 1, 0));
    }
    put(finish, screen.facing(outward), lamp);
  }
  // As many sides as a cylinder of the same level. With fewer, the flats of a
  // tight ring sink into the corners of its tube and only dots stay in sight.
  function band(color, point, axis, radius, width = 0.009) {
    spin(color, point, [[-width / 2, radius], [width / 2, radius]], axis);
  }
  function finish(transform = p => p) {
    return Array.from(pieces, ([key, { shape, uv, lamp }]) => S.part(
      name + '_' + key.toUpperCase(), lamp ? 'lamp_white' : 'metal', shape.map(transform),
      { slot, uv, lamp, crease: 48 }
    ));
  }
  return { near, far, segments, put, block, pipe, spin, cylinder, bolt, picture, panel, skin, meshPanel, band, finish };
}

// Split aluminium bands wrap the black bumper. The top and bottom edges roll
// around the nose into the electronics boxes on the two front fenders.
function nose(detail) {
  const a = assembly('NOSE_GUARD', detail);
  const arc = [[0, -2.116], [0.24, -2.111], [0.49, -2.092], [0.69, -2.066],
    [0.758, -2.055], [0.801, -2.032], [0.822, -1.989], [0.847, -1.835], [0.867, -1.676]];
  const path = [...arc.slice(1).reverse().map(([x, z]) => [-x, z]), ...arc];
  const rows = path.map(([x, z], i) => {
    const [dx, dz] = unit(sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(0, i - 1)]));
    return (y, offset) => [x + dz * offset, y, z - dx * offset];
  });
  const band = (finish, profile) => a.put(finish, loft(rows.map(at => profile.map(p => at(...p)))));
  band('lead', [[0.427, -0.013], [0.427, 0.012], [0.518, 0.012], [0.518, -0.010]]);
  a.meshPanel(rows.map(at => (w, depth) => at(0.4725 + w, depth)), 0.0435, 0.015, [0, 0, -1]);
  for (const y of [0.427, 0.518]) {
    a.pipe('polish', rows.map(at => at(y, 0.017)), 0.011, false);
  }
  for (const i of [2, 4, 6, 10, 12, 14]) {
    const at = rows[i], axis = unit(sub(at(0, 0.02), at(0, 0)));
    const tangent = unit(sub(rows[i + 1](0, 0), rows[i - 1](0, 0)));
    for (const y of [0.427, 0.518]) {
      a.band('steel', at(y, 0.017), tangent, 0.0125, 0.012);
      const offset = y < 0.45 ? 0.014 : -0.014;
      a.pipe('steel', [at(y, 0.027), at(y + offset, 0.022), at(y + offset * 1.7, 0.016)], 0.005, false);
      a.bolt(at(y + offset * 1.7, 0.017), axis, 0.004);
    }
    if (i === 6 || i === 10 || i === 4 || i === 12) {
      a.pipe('gasket', [at(0.538, -0.018), at(0.538, 0.014), at(0.522, 0.029)], 0.012, false);
    }
  }
  for (const sign of [-1, 1]) {
    const x = sign * 0.878, n = mul(LEFT, sign);
    a.block('blueGrey', [x, 0.483, -1.721], [0.071, 0.139, 0.248], 0.008);
    a.block('lead', [x + sign * 0.037, 0.483, -1.718], [0.009, 0.115, 0.219]);
    a.block('iron', [x, 0.477, -1.88], [0.078, 0.096, 0.098]);
    a.block('alloy', [x + sign * 0.041, 0.477, -1.88], [0.007, 0.09, 0.067]);
    a.cylinder('polish', [x, 0.48, -1.921], 0.019, 0.032, mul(BACK, -1));
    a.block('blueGrey', [x, 0.56, -1.70], [0.045, 0.013, 0.055]);
    for (const dx of [-0.019, 0.019]) {
      a.block('steel', [x + dx, 0.585, -1.70], [0.004, 0.048, 0.031]);
      a.bolt([x + dx, 0.598, -1.70], mul(LEFT, Math.sign(dx)), 0.004);
    }
    for (const z of [-1.784, -1.676]) {
      a.block('alloy', [x + sign * 0.044, 0.485, z], [0.009, 0.102, z < -1.7 ? 0.056 : 0.105]);
      for (const y of [0.449, 0.521]) for (const dz of [-0.027, 0.027]) {
        a.bolt([x + sign * 0.049, y, z + dz], n, 0.004);
      }
    }
    a.cylinder('steel', [x, 0.55, -1.676], 0.025, 0.013);
    a.cylinder('iron', [x, 0.563, -1.676], 0.019, 0.025);
    a.pipe('cable', [[x, 0.586, -1.676], [x, 0.644, -1.676], [sign * 0.899, 0.623, -1.576],
      [sign * 0.918, 0.593, -1.494]], 0.014);
    for (const [i, color] of ['yellowWire', 'whiteWire', 'vermilion', 'blueWire'].entries()) {
      const dx = (i - 1.5) * 0.006;
      a.pipe(color, [[x + dx, 0.555, -1.778], [x + dx, 0.621, -1.775],
        [x + dx, 0.658, -1.709], [x + dx, 0.653, -1.653],
        [sign * 0.901 + dx, 0.615, -1.574], [sign * 0.932, 0.593 + dx, -1.494]], 0.003);
    }
    a.cylinder('blueGrey', [x, 0.55, -1.778], 0.017, 0.024);
    a.band('whiteWire', [x, 0.599, -1.778], UP, 0.013, 0.006);
    a.band('iron', [x, 0.621, -1.676], UP, 0.016, 0.011);
    // Two sockets at the front guard and the small braided jumper into the loom.
    // It starts in the pin of the upper socket and ends inside the wires' gland.
    a.cylinder('iron', [x, 0.48, -1.954], 0.015, 0.009, mul(BACK, -1));
    a.band('steel', [x, 0.48, -1.952], BACK, 0.02, 0.004);
    for (const y of [0.449, 0.506]) {
      a.cylinder('lead', [x + sign * 0.044, y, -1.882], 0.011, 0.008, n);
      a.cylinder('polish', [x + sign * 0.052, y, -1.882], 0.007, 0.003, n);
    }
    a.pipe('gasket', [[x + sign * 0.051, 0.506, -1.882], [x + sign * 0.07, 0.511, -1.879],
      [x + sign * 0.069, 0.544, -1.852], [x + sign * 0.045, 0.576, -1.806],
      [x + sign * 0.019, 0.567, -1.784], [x + sign * 0.003, 0.562, -1.778]], 0.005);
    for (const z of [-1.85, -1.731, -1.607]) {
      a.block('lead', [x, 0.411, z], [0.056, 0.021, 0.019]);
      a.bolt([x + sign * 0.028, 0.411, z], n, 0.005);
    }
    a.block('iron', [sign * 0.328, 0.304, -1.953], [0.016, 0.079, 0.193]);
    a.block('black', [sign * 0.344, 0.276, -1.975], [0.021, 0.03, 0.277]);
    a.block('lead', [sign * 0.343, 0.287, -2.11], [0.022, 0.014, 0.018]);
    for (const z of [-2.048, -1.929]) a.bolt([sign * 0.343, 0.291, z], UP, 0.005);
  }
  // The shallow tray sits below the air dam, with its own raised front lip.
  a.block('black', [0, 0.257, -1.975], [0.708, 0.014, 0.28]);
  a.block('lead', [0, 0.274, -2.111], [0.687, 0.028, 0.012]);
  a.picture('grille', [[-0.332, 0.265, -2.105], [0.332, 0.265, -2.105],
    [0.332, 0.265, -1.857], [-0.332, 0.265, -1.857]], UP);
  for (const x of [-0.247, 0, 0.247]) a.bolt([x, 0.286, -2.111], UP, 0.004);
  return a.finish();
}

// The harness follows the forward arch, turns underneath the sill and then
// climbs the fixed quarter panel. The corrugated silver sleeve ends at copper collars.
function harness(detail, sign) {
  const a = assembly(sign > 0 ? 'PORT_LOOM' : 'STARBOARD_LOOM', detail);
  const arch = L.archFront.filter((p, i) => i % (a.far ? 8 : 3) === 0 && p[1] > 0.39)
    .map(([x, y, z]) => [x + 0.014, y + 0.044, z + (z + 1.204) * 0.097]);
  // The end dives into the quarter panel below the rail, clear of its channel.
  const path = [[0.918, 0.593, -1.494], ...arch, [0.91, 0.382, -0.852],
    [0.898, 0.281, -0.798], [0.88, 0.226, -0.725], [0.855, 0.212, -0.614],
    [0.855, 0.212, 0.626], [0.879, 0.231, 0.755], [0.912, 0.288, 0.801],
    [0.928, 0.432, 0.814], [0.931, 0.553, 0.849], [0.913, 0.695, 0.929],
    [0.871, 0.733, 0.956], [0.821, 0.758, 0.981]];
  a.pipe('cable', path, 0.017, false);
  const wires = ['yellowWire', 'vermilion', 'blueWire', 'whiteWire', 'yellowWire', 'copperWire', 'yellowWire'];
  for (const [i, color] of wires.entries()) {
    const run = path.map(([x, y, z], index) => {
      const angle = (i - 3) * 0.22 + 0.27 * Math.sin(index * 0.45);
      return [x + 0.017 * Math.cos(angle), y + 0.017 * Math.sin(angle), z];
    });
    a.pipe(color, run, 0.0023, false);
  }
  const sleeve = [0.855, 0.212, -0.437];
  a.cylinder('alloy', sleeve, 0.026, 0.874, BACK);
  const sleeveRows = S.range(32, i => (w, h) => {
    const angle = i * S.TAU / 31;
    return [sleeve[0] + h * Math.cos(angle), sleeve[1] + h * Math.sin(angle), w];
  });
  a.meshPanel(sleeveRows, 0.437, 0.0266, p => sub(p, [sleeve[0], sleeve[1], p[2]]), 'mesh', 'none');
  for (const z of [-0.487, 0.437]) a.cylinder('copper', [0.855, 0.212, z], 0.028, 0.05, BACK);
  if (a.near) {
    const ribs = [];
    for (let i = 0; i < 87; i++) {
      const z = i * 0.010;
      ribs.push([z, 0.026], [z + 0.004, 0.0275], [z + 0.008, 0.026]);
    }
    a.spin('polish', sleeve, ribs, BACK, 12);
  }
  if (!a.far) {
    for (let i = 1; i < path.length - 1; i += a.near ? 5 : 3) {
      const point = path[i], axis = unit(sub(path[i + 1], path[i - 1]));
      a.band('whiteWire', point, axis, 0.021, 0.006);
      if (a.near) a.block('whiteWire', add(point, [0.021, 0, 0]), [0.006, 0.007, 0.007]);
      if (point[1] > 0.34) {
        const support = skin.side(point[2], point[1]);
        if (support) {
          a.pipe('iron', [support, point], 0.011);
          a.band('polish', add(point, mul(axis, 0.01)), axis, 0.022, 0.012);
        }
      }
    }
  }
  return a.finish(sign > 0 ? p => p : S.mirror);
}

// The rear bands are wide, flat channels with raised edges. The narrow upper
// braces end above the deck, leaving the bank of red coils visible through them.
function rails(detail, sign) {
  const a = assembly(sign > 0 ? 'LEFT_RAIL' : 'RIGHT_RAIL', detail);
  const rail = [[0.501, 1.173, 0.838], [0.57, 1.144, 0.845], [0.667, 1.062, 0.86],
    [0.772, 0.934, 0.875], [0.826, 0.847, 0.891], [0.852, 0.815, 0.925],
    [0.873, 0.796, 0.983], [0.888, 0.786, 1.112], [0.897, 0.782, 1.443],
    [0.898, 0.775, 1.568], [0.896, 0.754, 1.643], [0.89, 0.70, 1.70],
    [0.884, 0.619, 1.749], [0.88, 0.484, 1.793], [0.87, 0.35, 1.81],
    [0.859, 0.298, 1.815]];
  const crossSections = rail.map((p, i) => {
    const tangent = unit(sub(rail[Math.min(i + 1, rail.length - 1)], rail[Math.max(0, i - 1)]));
    const across = unit(cross(tangent, [1, 0.85, 0]));
    const normal = cross(across, tangent);
    return (w, h) => add(p, add(mul(across, w), mul(normal, h)));
  });
  const channel = (color, profile) => a.put(color, loft(crossSections.map(at => profile.map(p => at(...p)))));
  channel('iron', [[-0.055, -0.021], [0.055, -0.021], [0.055, 0.003], [-0.055, 0.003]]);
  a.meshPanel(crossSections, 0.053, 0.004, LEFT);
  for (const edge of [-0.054, 0.054]) {
    a.pipe('polish', crossSections.map(at => at(edge, 0.003)), 0.008, false);
    a.pipe('ledBlue', crossSections.map(at => at(edge * 0.72, 0.004)), 0.0025, false);
  }
  for (const i of [1, 4, 7, 8, 10, 12, 14]) {
    const at = crossSections[i];
    const normal = unit(sub(at(0, 0.01), at(0, 0)));
    for (const w of [-0.037, 0.037]) {
      a.bolt(at(w, 0.004), normal, 0.004);
      if (!a.far) a.pipe('steel', [at(w, 0.007), at(w * 1.45, 0.012), at(w * 1.72, 0.004)], 0.004, false);
    }
    if (!a.far) {
      a.pipe('alloy', [at(-0.055, 0.013), at(-0.047, 0.017), at(0.047, 0.017), at(0.055, 0.013)], 0.003, false);
      a.block('lead', at(0, 0.012), [0.013, 0.012, 0.012]);
    }
    const [x, y, z] = rail[i];
    const support = skin.side(z, Math.min(y, 0.92));
    if (support && i > 3) {
      // The tube comes in at a slant and must end inside the channel, or the rim
      // of its end stands above the mesh.
      const back = mul(unit(sub(support, rail[i])), 0.018);
      a.pipe('iron', [support, add(rail[i], back)], 0.019);
    }
  }
  a.pipe('alloy', [[0.604, 1.123, 0.85], [0.657, 1.111, 0.928], [0.709, 1.075, 1.19],
    [0.73, 1.031, 1.46], [0.726, 1.001, 1.677]], 0.019, false);
  a.cylinder('vermilion', [0.726, 1.001, 1.672], 0.019, 0.04, BACK);
  a.pipe('polish', [[0.57, 1.141, 0.869], [0.636, 1.101, 0.947], [0.688, 1.079, 1.25],
    [0.698, 1.042, 1.622], [0.713, 1.016, 1.687]], 0.011);
  a.band('iron', [0.695, 1.052, 1.48], BACK, 0.016, 0.016);
  a.band('steel', [0.731, 1.023, 1.49], BACK, 0.026, 0.026);
  a.pipe('alloy', [[0.859, 0.298, 1.815], [0.816, 0.255, 1.899], [0.66, 0.229, 1.998],
    [0.531, 0.231, 2.005]], 0.013);
  a.block('lead', [0.508, 0.245, 2.005], [0.163, 0.087, 0.085], 0.005);
  a.block('blueGrey', [0.507, 0.25, 2.05], [0.151, 0.066, 0.009]);
  for (const x of [0.449, 0.567]) for (const y of [0.229, 0.271]) a.bolt([x, y, 2.055], BACK, 0.004);
  for (const x of [0.472, 0.507, 0.542]) {
    a.cylinder('iron', [x, 0.248, 2.053], 0.01, 0.006, BACK);
    a.cylinder('alloy', [x, 0.248, 2.059], 0.006, 0.004, BACK);
    a.cylinder('dark', [x, 0.248, 2.063], 0.004, 0.001, BACK);
  }
  a.block('lead', [0.509, 0.297, 1.986], [0.084, 0.025, 0.055]);
  for (const x of [0.478, 0.539]) a.bolt([x, 0.309, 1.989], UP, 0.005);
  a.pipe('cable', [[0.518, 0.304, 1.955], [0.509, 0.327, 1.942],
    [0.452, 0.347, 1.962], [0.346, 0.345, 1.941], [0.312, 0.277, 1.97]], 0.013);
  a.pipe('cable', [[0.427, 0.24, 2.008], [0.361, 0.236, 2.008], [0.301, 0.283, 2.005],
    [0.228, 0.287, 1.966]], 0.016);
  for (const [i, color] of ['yellowWire', 'vermilion', 'blueWire'].entries()) {
    const y = 0.237 + 0.006 * i;
    a.pipe(color, [[0.425, y, 2.021], [0.358, y, 2.021], [0.298, y + 0.045, 2.02],
      [0.211, y + 0.052, 1.982]], 0.003);
  }
  for (const x of [0.358, 0.403]) a.band('alloy', [x, 0.238, 2.01], LEFT, 0.018, 0.009);
  return a.finish(sign > 0 ? p => p : S.mirror);
}

function roof(detail) {
  const a = assembly('ROOF_LINK', detail);
  for (const sign of [-1, 1]) {
    const x = sign * 0.22;
    a.block('blueGrey', [x, 1.16, 0.84], [0.366, 0.071, 0.164], 0.004);
    a.block('alloy', [x, 1.198, 0.84], [0.363, 0.006, 0.161]);
    for (const dx of [-0.16, 0.16]) for (const z of [0.776, 0.902]) a.bolt([x + dx, 1.201, z]);
    for (const z of [0.804, 0.875]) {
      a.cylinder('iron', [sign * 0.398, 1.162, z], 0.023, 0.048, mul(LEFT, sign));
      a.pipe('alloy', [[sign * 0.442, 1.162, z], [sign * 0.508, 1.163, z],
        [sign * 0.573, 1.146, 0.85]], 0.014);
    }
    a.pipe('cable', [[sign * 0.18, 1.16, 0.92], [sign * 0.16, 1.163, 0.999],
      [sign * 0.288, 1.136, 1.091], [sign * 0.419, 1.097, 1.128],
      [sign * 0.429, 1.062, 1.18]], 0.015);
  }
  a.block('lead', [0, 1.166, 0.84], [0.08, 0.086, 0.163]);
  a.block('polish', [0, 1.218, 0.842], [0.133, 0.022, 0.073]);
  a.cylinder('iron', [0, 1.229, 0.84], 0.035, 0.017);
  a.cylinder('alloy', [0, 1.246, 0.84], 0.028, 0.008);
  a.block('steel', [0, 1.245, 0.822], [0.109, 0.039, 0.121], 0.003);
  for (const x of [-0.023, 0.023]) {
    a.cylinder('polish', [x, 1.245, 0.773], 0.023, 0.064, mul(BACK, -1));
    a.cylinder('dark', [x, 1.245, 0.708], 0.019, 0.003, mul(BACK, -1));
    a.cylinder('brass', [x, 1.245, 0.704], 0.008, 0.003, mul(BACK, -1));
    a.cylinder('ledAmber', [x, 1.245, 0.701], 0.005, 0.001, mul(BACK, -1));
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x = sign * (0.095 + i * 0.039);
      a.cylinder('black', [x, 1.163, 0.757], 0.009, 0.006, mul(BACK, -1));
      a.cylinder(i === 4 ? 'ledAmber' : 'ledBlue', [x, 1.163, 0.751], 0.005, 0.002, mul(BACK, -1));
    }
  }
  for (const x of [-0.354, -0.214, -0.112, 0.112, 0.214, 0.354]) {
    for (const z of [0.796, 0.844, 0.883]) a.bolt([x, 1.201, z], UP, 0.004);
  }
  return a.finish();
}

// The crate sits just above the bonnet on a shallow incline. Here Z is measured
// from the front of the box, and Y is height above its wooden floor.
function hood(detail) {
  const a = assembly('FIFTY_FIVE', detail);
  const origin = [0, 0.747, -1.696], tilt = turn('x', -6.4);
  const mount = chain(tilt, move(...origin));
  const width = 0.49, length = 0.762, height = 0.082;
  const half = width / 2;
  a.block('brown', [0, 0.008, length / 2], [width, 0.016, length]);
  for (const z of [0.012, length - 0.012]) {
    a.block('bronze', [0, height / 2, z], [width - 0.028, height, 0.02]);
  }
  const board = (name, x, z, span, sign, axis) => {
    const w = span / 2;
    const p = (u, y) => axis === LEFT ? [x, y, z + sign * u] : [x - sign * u, y, z];
    a.picture(name, [p(-w, 0), p(w, 0), p(w, height), p(-w, height)], mul(axis, sign));
  };
  board('timber', 0, 0.001, width - 0.028, -1, BACK);
  board('timber', 0, length - 0.001, width - 0.028, 1, BACK);
  for (const x of [-0.215, -0.109, 0, 0.109, 0.215]) {
    a.bolt([x, 0.018, 0.001], mul(BACK, -1), 0.003);
  }
  for (const sign of [-1, 1]) {
    a.block('bronze', [sign * (half - 0.009), height / 2, length / 2], [0.018, height, length]);
    board('crate', sign * (half + 0.001), length / 2, length, sign, LEFT);
    for (const z of [0.133, 0.597]) {
      // The straps run taut from each buckle to the hood seam. Only the
      // hooked end meets the skin, which drops away towards the fender.
      const [u, y, v] = mount([0.735, 0, z]);
      const edge = skin.top(u, v)[1] - y + 0.003;
      const strap = [[half - 0.01, 0.063], [half + 0.022, 0.055],
        [0.32, 0.043], [0.706, edge + 0.006], [0.735, edge],
        [0.747, edge - 0.004], [0.75, edge - 0.024]].map(([x, y]) => [sign * x, y, z]);
      a.put('strap', tube(strap, 1, { section: [[-0.017, -0.002], [0.017, -0.002],
        [0.017, 0.002], [-0.017, 0.002]], up: UP }));
      a.block('brown', [sign * 0.261, 0.061, z], [0.044, 0.012, 0.046]);
      a.cylinder('steel', [sign * half, 0.062, z], 0.012, 0.017, mul(LEFT, sign));
      const tab = [[sign * 0.26, 0.069, z], [sign * 0.295, 0.063, z],
        [sign * 0.33, 0.047, z], [sign * 0.349, 0.05, z], [sign * 0.366, 0.062, z]];
      a.put('strap', tube(tab, 1, { section: [[-0.016, -0.002], [0.016, -0.002],
        [0.016, 0.002], [-0.016, 0.002]], up: UP }));
      a.block('polish', [sign * 0.275, 0.07, z], [0.023, 0.005, 0.004]);
      for (const dz of [-0.021, 0.021]) a.block('polish', [sign * 0.268, 0.068, z + dz], [0.048, 0.005, 0.005]);
      a.block('polish', [sign * 0.29, 0.064, z], [0.006, 0.012, 0.042]);
      a.bolt([sign * 0.254, 0.067, z]);
      if (a.near) {
        for (const x of [0.302, 0.315, 0.328]) {
          a.cylinder('brown', [sign * x, 0.061 - (x - 0.302) * 0.62, z], 0.0025, 0.002);
        }
        a.pipe('alloy', [[sign * 0.265, 0.071, z], [sign * 0.287, 0.069, z],
          [sign * 0.301, 0.06, z]], 0.002, false);
      }
    }
  }

  // The grey box has three ceramic insulators with exposed studs and a black
  // right-angle socket. The three small valves sit in front of the open coil.
  a.block('blueGrey', [-0.12, 0.071, 0.121], [0.185, 0.11, 0.151], 0.006);
  a.block('alloy', [-0.12, 0.127, 0.121], [0.187, 0.005, 0.153]);
  for (const x of [-0.185, -0.051]) {
    a.cylinder('blueGrey', [x, 0.077, 0.046], 0.024, 0.002, mul(BACK, -1));
    a.band('lead', [x, 0.077, 0.045], BACK, 0.024, 0.002);
  }
  for (const x of [-0.188, -0.132, -0.075]) {
    const color = x < -0.15 ? 'iron' : 'copperWire';
    a.cylinder('lead', [x, 0.129, 0.092], 0.022, 0.012);
    a.cylinder(color, [x, 0.141, 0.092], 0.011, 0.065);
    if (!a.far) {
      const profile = [];
      for (let i = 0; i < 12; i++) profile.push([i * 0.005, 0.011], [i * 0.005 + 0.002, 0.017], [i * 0.005 + 0.004, 0.011]);
      a.spin(color, [x, 0.142, 0.092], profile, UP, 10);
    }
    a.cylinder('alloy', [x, 0.205, 0.092], 0.012, 0.007);
    a.bolt([x, 0.212, 0.092], UP, 0.004);
    a.pipe('whiteWire', [[x, 0.216, 0.092], [x, 0.231, 0.105], [x + 0.04, 0.223, 0.158],
      [x + 0.068, 0.139, 0.211]], 0.0018);
  }
  a.cylinder('polish', [-0.075, 0.13, 0.158], 0.024, 0.021);
  a.pipe('black', [[-0.075, 0.15, 0.158], [-0.075, 0.175, 0.158], [-0.075, 0.183, 0.184],
    [-0.075, 0.182, 0.208]], 0.017);
  a.pipe('ivory', [[-0.075, 0.18, 0.203], [-0.077, 0.18, 0.267],
    [-0.08, 0.21, 0.339], [0.004, 0.171, 0.417]], 0.009);

  function valve(x, z, y, radius, length) {
    const base = [x, y, z];
    a.cylinder('iron', base, radius * 1.1, 0.013);
    a.cylinder('polish', [x, y + 0.013, z], radius * 1.12, 0.011);
    a.spin('canGlass', [x, y + 0.024, z], [[0, radius], [length - 0.008, radius],
      [length - 0.002, radius * 0.7], [length, 0]]);
    a.spin('chrome', [x, y + length + 0.023, z], [[-0.011, radius * 0.96],
      [-0.004, radius * 0.78], [0.001, 0]]);
    a.band('steel', [x, y + 0.031, z], UP, radius * 1.02, 0.004);
    a.pipe('copperWire', [[x, y + 0.03, z - radius], [x, y + 0.05, z - radius],
      [x + 0.009, y + 0.055, z - radius], [x + 0.009, y + 0.03, z - radius]], 0.0018);
  }
  for (const x of [0.003, 0.046, 0.089]) valve(x, 0.056, 0.016, 0.018, 0.084);
  for (const x of [0.011, 0.098]) {
    a.cylinder('black', [x, 0.016, 0.201], 0.039, 0.135);
    a.cylinder('lead', [x, 0.151, 0.201], 0.034, 0.004);
    a.band('iron', [x, 0.149, 0.201], UP, 0.04, 0.008);
  }
  for (const z of [0.082, 0.157]) {
    a.band('copper', [0.051, 0.079, z], BACK, 0.048, 0.009);
    a.cylinder('iron', [0.051, 0.079, z], 0.012, 0.01, BACK);
  }
  for (const y of [0.044, 0.114]) {
    a.block('copper', [0.051, y, 0.119], [0.074, 0.007, 0.092]);
    a.block('copper', [0.051, y, 0.119], [0.007, 0.014, 0.092]);
  }
  const coil = S.range(a.near ? 108 : 37, (i, n) => {
    const t = i / (n - 1), angle = S.TAU * 9 * t;
    return [0.051 + Math.cos(angle) * 0.035, 0.079 + Math.sin(angle) * 0.035, 0.083 + t * 0.074];
  });
  a.pipe('bronze', coil, 0.0027, false);

  // The perforated guard carries a black helical cable and four end terminals.
  a.cylinder('iron', [0.17, 0.084, 0.043], 0.044, 0.234, BACK);
  const perforations = S.range(32, i => (w, h) => {
    const angle = i / 31 * S.TAU;
    return [0.17 + h * Math.cos(angle), 0.084 - h * Math.sin(angle), 0.16 + w];
  });
  a.meshPanel(perforations, 0.117, 0.045, p => [p[0] - 0.17, p[1] - 0.084, 0], 'guard');
  for (const z of [0.043, 0.276]) a.cylinder('alloy', [0.17, 0.084, z], 0.046, 0.005, BACK);
  for (const x of [0.149, 0.19]) for (const y of [0.063, 0.105]) {
    a.cylinder('ivory', [x, y, 0.043], 0.011, 0.008, mul(BACK, -1));
    a.bolt([x, y, 0.035], mul(BACK, -1), 0.007);
  }
  for (let i = 0; i < 12; i++) {
    const angle = S.TAU * i / 12;
    a.cylinder('dark', [0.17 + 0.038 * Math.cos(angle), 0.084 + 0.038 * Math.sin(angle), 0.043],
      0.003, 0.001, mul(BACK, -1));
  }
  a.cylinder('ledAmber', [0.17, 0.084, 0.043], 0.006, 0.002, mul(BACK, -1));
  const spring = S.range(a.near ? 138 : 48, (i, n) => {
    const t = i / (n - 1), angle = S.TAU * 11 * t;
    return [0.151 + Math.cos(angle) * 0.016, 0.144 + Math.sin(angle) * 0.016, 0.052 + t * 0.169];
  });
  a.pipe('black', spring, 0.004, false);
  a.pipe('cable', [spring[0], [0.149, 0.138, 0.021], [0.149, 0.105, 0.035]], 0.003);
  a.pipe('cable', [spring.at(-1), [0.152, 0.17, 0.242],
    [0.102, 0.17, 0.318], [-0.028, 0.154, 0.442], [-0.035, 0.135, 0.515]], 0.004);
  for (const z of [0.075, 0.249]) {
    a.band('polish', [0.17, 0.084, z], BACK, 0.046, 0.008);
    a.block('steel', [0.17, 0.033, z], [0.096, 0.034, 0.013]);
    for (const x of [0.128, 0.212]) a.bolt([x, 0.05, z], UP, 0.003);
  }
  if (a.near) {
    for (const x of [0.149, 0.19]) {
      a.pipe('copperWire', [[x, 0.063, 0.031], [x, 0.044, 0.028],
        [x - 0.018, 0.029, 0.031], [x - 0.019, 0.016, 0.043]], 0.002);
    }
    a.pipe('whiteWire', [[0.19, 0.105, 0.031], [0.204, 0.121, 0.042],
      [0.21, 0.129, 0.168], [0.21, 0.098, 0.292], [0.19, 0.067, 0.325]], 0.0025);
  }

  // The tall bank of brass cans sits on the passenger side. A grey radio
  // with a dial, two cable glands and a curved elbow occupies the rear.
  a.block('lead', [-0.129, 0.051, 0.389], [0.18, 0.069, 0.335]);
  for (const x of [-0.176, -0.083]) for (const z of [0.389, 0.49]) {
    a.cylinder('brassCan', [x, 0.084, z], 0.041, 0.114);
    a.cylinder('polish', [x, 0.198, z], 0.041, 0.005);
    a.cylinder('iron', [x, 0.203, z], 0.017, 0.016);
    a.bolt([x, 0.219, z]);
    a.pipe('vermilion', [[x, 0.216, z], [x, 0.235, z - 0.026], [x + 0.04, 0.187, z - 0.051],
      [x + 0.048, 0.104, z - 0.057]], 0.005);
  }
  valve(-0.17, 0.26, 0.083, 0.02, 0.078);
  valve(-0.086, 0.258, 0.083, 0.022, 0.069);
  valve(0.166, 0.45, 0.031, 0.02, 0.102);
  valve(0.034, 0.47, 0.029, 0.019, 0.086);
  a.block('lead', [0.08, 0.043, 0.354], [0.216, 0.052, 0.121]);
  // Bulb with a brass electrode on the driver's side, and a large horizontal
  // glass valve in the middle. The filament runs between the two electrodes.
  a.cylinder('copper', [0.153, 0.118, 0.352], 0.042, 0.047, LEFT);
  a.cylinder('iron', [0.2, 0.118, 0.352], 0.031, 0.005, LEFT);
  a.cylinder('alloy', [0.204, 0.118, 0.352], 0.018, 0.011, LEFT);
  a.bolt([0.215, 0.118, 0.352], LEFT, 0.009);
  a.band('polish', [0.17, 0.118, 0.352], LEFT, 0.043, 0.006);
  a.pipe('copperWire', [[0.207, 0.12, 0.352], [0.219, 0.121, 0.375],
    [0.212, 0.079, 0.407], [0.177, 0.056, 0.431]], 0.003);
  a.band('polish', [0.197, 0.118, 0.352], LEFT, 0.044, 0.007);
  a.cylinder('bronze', [0.08, 0.118, 0.352], 0.009, 0.078, LEFT);
  a.spin('bulb', [0.082, 0.118, 0.352], [[-0.073, 0], [-0.067, 0.031], [-0.055, 0.048],
    [-0.033, 0.062], [0.001, 0.067], [0.026, 0.061], [0.041, 0.049], [0.052, 0.029],
    [0.072, 0.024]], LEFT, a.segments * 2);
  a.cylinder('alloy', [0.038, 0.09, 0.29], 0.03, 0.138, BACK);
  a.spin('canGlass', [0.038, 0.09, 0.29], [[-0.039, 0], [-0.032, 0.024], [-0.018, 0.03], [0, 0.03]], BACK);
  for (const x of [-0.154, -0.084]) {
    a.pipe('black', [[x, 0.209, 0.46], [x, 0.253, 0.451], [x + 0.012, 0.246, 0.403],
      [x + 0.025, 0.21, 0.392]], 0.009);
    a.band('vermilion', [x, 0.24, 0.451], UP, 0.013, 0.016);
  }
  a.block('blueGrey', [0.053, 0.105, 0.625], [0.327, 0.175, 0.228], 0.006);
  a.block('iron', [0.055, 0.194, 0.629], [0.321, 0.006, 0.213]);
  for (const x of [-0.083, 0.19]) {
    a.block('alloy', [x, 0.105, 0.741], [0.018, 0.155, 0.005]);
    for (const y of [0.05, 0.159]) a.bolt([x, y, 0.744], BACK, 0.004);
  }
  for (const x of [-0.04, 0.017, 0.074, 0.131]) {
    a.cylinder('iron', [x, 0.067, 0.741], 0.014, 0.008, BACK);
    a.cylinder('alloy', [x, 0.067, 0.749], 0.009, 0.005, BACK);
    a.bolt([x, 0.067, 0.754], BACK, 0.004);
  }
  for (let i = 0; i < 8; i++) {
    a.block('lead', [0.042, 0.103 + i * 0.009, 0.741], [0.19, 0.004, 0.005]);
  }
  for (const x of [-0.067, 0.152]) a.block('steel', [x, 0.13, 0.742], [0.007, 0.069, 0.004]);
  for (const x of [-0.08, 0.185]) for (const z of [0.538, 0.711]) a.bolt([x, 0.197, z]);
  a.cylinder('polish', [0.103, 0.196, 0.602], 0.043, 0.024);
  a.pipe('alloy', [[0.103, 0.212, 0.602], [0.103, 0.255, 0.602], [0.103, 0.275, 0.63],
    [0.103, 0.275, 0.655]], 0.025);
  a.pipe('cable', [[0.103, 0.275, 0.649], [0.106, 0.271, 0.725], [0.162, 0.194, 0.827],
    [0.216, 0.064, 0.88], [0.261, -0.021, 0.91]], 0.018);
  a.pipe('cable', [[0.218, 0.123, 0.586], [0.28, 0.115, 0.647], [0.32, 0.060, 0.76],
    [0.351, 0.038, 0.851], [0.263, -0.021, 0.91]], 0.015);
  a.cylinder('steel', [0.217, 0.123, 0.586], 0.024, 0.019, LEFT);
  for (const x of [0.224, 0.231]) a.band('lead', [x, 0.123, 0.586], LEFT, 0.025, 0.003);
  a.cylinder('lead', [0.217, 0.132, 0.679], 0.042, 0.006, LEFT);
  a.picture('meter', [[0.224, 0.097, 0.644], [0.224, 0.097, 0.714],
    [0.224, 0.167, 0.714], [0.224, 0.167, 0.644]], LEFT);
  for (let i = 0; i < 7; i++) {
    const z = 0.526 + i * 0.021;
    a.block('steel', [-0.05, 0.20, z], [0.085, 0.009, 0.009]);
    a.cylinder('glow', [0.027 + i * 0.023, 0.09, 0.505], 0.007, 0.011, [0, 0, -1]);
  }
  for (const [i, color] of ['whiteWire', 'black', 'brown', 'ivory', 'black'].entries()) {
    const x = -0.063 + i * 0.018;
    a.pipe(color, [[x, 0.124, 0.242], [x, 0.159, 0.263], [x, 0.216, 0.324],
      [x, 0.215, 0.426], [x, 0.18, 0.512]], 0.004);
  }
  a.pipe('steel', [[-0.032, 0.137, 0.337], [-0.021, 0.2, 0.354], [0.006, 0.24, 0.42],
    [0.079, 0.25, 0.457], [0.119, 0.171, 0.512], [0.114, 0.151, 0.53]], 0.01);
  a.cylinder('iron', [0.114, 0.151, 0.505], 0.018, 0.013, BACK);
  a.cylinder('alloy', [0.114, 0.151, 0.501], 0.014, 0.005, BACK);
  a.pipe('black', [[0.165, 0.179, 0.457], [0.147, 0.19, 0.359], [0.089, 0.205, 0.264],
    [0.074, 0.198, 0.186], [0.087, 0.156, 0.162]], 0.0045);
  a.picture('hoodVent', [[0.218, 0.068, 0.517], [0.218, 0.068, 0.732],
    [0.218, 0.183, 0.732], [0.218, 0.183, 0.517]], LEFT, 'glow');
  a.cylinder('black', [0.226, 0.132, 0.679], 0.04, 0.012, LEFT);
  a.cylinder('canGlass', [0.238, 0.132, 0.679], 0.033, 0.002, LEFT);
  a.band('polish', [0.235, 0.132, 0.679], LEFT, 0.04, 0.003);
  a.pipe('ivory', [[0.23, 0.122, 0.673], [0.252, 0.101, 0.654], [0.231, 0.064, 0.648],
    [0.196, 0.047, 0.659]], 0.004);
  for (const z of [0.522, 0.725]) {
    for (const y of [0.075, 0.177]) a.bolt([0.219, y, z], LEFT, 0.003);
  }
  for (const z of [0.526, 0.54, 0.554, 0.568, 0.582, 0.596, 0.61]) {
    a.block('polish', [0.221, 0.164, z], [0.005, 0.014, 0.007]);
  }
  for (const z of [0.602, 0.646, 0.69]) {
    a.block('iron', [0.02, 0.2, z], [0.032, 0.011, 0.016]);
    a.cylinder('alloy', [0.02, 0.206, z], 0.008, 0.004);
  }
  return a.finish(mount);
}

// Sheet-metal exhaust towers. Each has a swept-back upper surface, a deep
// black throat, two columns of four ports and projecting horizontal vanes.
function vents(detail, sign) {
  const a = assembly(sign > 0 ? 'LEFT_VENT' : 'RIGHT_VENT', detail);
  const mid = 0.451, half = 0.169, mouth = 2.111;
  const outline = [[1.573, 0.998], [1.586, 1.125], [mouth, 1.292],
    [mouth, 0.845], [1.923, 0.85], [1.8, 0.928]];
  for (const x of [mid - half, mid + half]) {
    const wall = S.plate(outline, 0.012, { place: ([z, y, w]) => [x + w - 0.006, y, z] });
    a.skin('ventSkin', wall, ([x, y, z]) => [(z - 1.573) / (mouth - 1.573), (y - 0.845) / 0.447]);
    for (const z of [1.62, 1.742, 1.854, 1.978, 2.08]) {
      const axis = mul(LEFT, Math.sign(x - mid));
      a.bolt([x + axis[0] * 0.006, 1.106 + (z - 1.57) * 0.307, z], axis, 0.0045);
    }
    a.block('lead', [x, 0.851, 2.038], [0.017, 0.025, 0.135]);
  }
  const roof = [[1.582, 1.127], [mouth, 1.295], [mouth, 1.281], [1.582, 1.115]];
  a.skin('ventSkin', loft([mid - half, mid + half].map(x => roof.map(([z, y]) => [x, y, z]))),
    ([x, y, z]) => [(z - 1.582) / (mouth - 1.582), (x - mid + half) / (2 * half)]);
  // The tail panel of the car reaches z 2.046 in here, so the lower back block
  // ends behind it and the light strips stand in front of both blocks.
  a.block('dark', [mid, 0.928, 2.0265], [0.33, 0.137, 0.048]);
  a.block('dark', [mid, 1.048, 1.995], [0.329, 0.37, 0.055]);
  for (const x of [mid - 0.129, mid + 0.129]) {
    a.block('iron', [x, 1.048, 2.037], [0.026, 0.37, 0.034]);
    a.block('ledBlue', [x, 1.048, 2.055], [0.009, 0.36, 0.004]);
    for (let i = 0; i < 4; i++) {
      const y = 0.902 + i * 0.11;
      a.block('lead', [x, y, 2.059], [0.033, 0.011, 0.014]);
      a.bolt([x, y, 2.066], BACK, 0.003);
    }
  }
  // The top of the divider follows the slope and stays within the roof sheet.
  a.put('vent', S.plate([[2.03, 0.846], [2.11, 0.846], [2.11, 1.288], [2.03, 1.262]], 0.013,
    { place: ([z, y, w]) => [mid + w - 0.0065, y, z] }));
  a.block('vent', [mid, 0.849, 2.019], [0.34, 0.012, 0.183]);
  for (let i = 1; i < 4; i++) {
    const y = 0.846 + i * 0.111;
    a.block('vent', [mid, y, 2.113], [0.355, 0.009, 0.195], 0.001, turn('x', 7));
    a.block('lead', [mid, y + 0.013, 2.206], [0.354, 0.009, 0.006]);
  }
  for (const x of [mid - half, mid + half]) {
    a.block('vent', [x, 0.781, 2.052], [0.014, 0.14, 0.083]);
    a.bolt([x, 0.797, 2.094], BACK, 0.005);
    a.block('iron', [x, 0.855, 2.097], [0.025, 0.029, 0.023]);
  }
  a.block('iron', [mid, 0.819, 2.054], [0.325, 0.061, 0.074]);
  a.block('vent', [mid, 0.849, 2.099], [0.341, 0.016, 0.095]);
  a.block('dark', [mid, 0.819, 2.095], [0.309, 0.058, 0.01]);
  for (const x of [mid - 0.1, mid, mid + 0.1]) {
    a.block('vent', [x, 0.819, 2.109], [0.009, 0.062, 0.032]);
  }
  for (const x of [mid - 0.145, mid - 0.052, mid + 0.052, mid + 0.145]) {
    a.block('ledBlue', [x, 0.822, 2.103], [0.034, 0.008, 0.003]);
  }
  for (const z of [1.658, 1.847]) {
    a.block('iron', [mid, 0.978, z], [0.316, 0.091, 0.089]);
    for (const x of [mid - 0.134, mid + 0.134]) a.bolt([x, 1.024, z]);
  }
  a.block('lead', [mid, 1.05, 1.544], [0.315, 0.104, 0.133], 0.003);
  a.block('alloy', [mid, 1.105, 1.549], [0.315, 0.008, 0.103]);
  for (const x of [0.325, 0.576]) for (const z of [1.518, 1.582]) a.bolt([x, 1.11, z]);
  a.pipe('alloy', [[0.645, 1.003, 1.194], [0.641, 1.057, 1.493], [0.649, 1.082, 1.762],
    [0.646, 1.087, 1.866], [0.62, 1.052, 1.928], [0.61, 1.034, 1.93]], 0.012);
  a.cylinder('steel', [0.621, 1.05, 1.928], 0.018, 0.012, LEFT);
  a.pipe('cable', [[0.29, 1.08, 1.445], [0.212, 1.016, 1.504], [0.24, 1.017, 1.7],
    [0.273, 1.069, 1.841], [0.302, 1.062, 1.852]], 0.016);
  a.cylinder('lead', [0.282, 1.062, 1.852], 0.023, 0.017, mul(LEFT, -1));
  a.band('polish', [0.264, 1.062, 1.852], LEFT, 0.021, 0.008);
  return a.finish(sign > 0 ? p => p : S.mirror);
}

function reactor(detail) {
  const a = assembly('MR_FUSION', detail);
  const origin = [0, 1.035, 1.364];
  // Only the underside follows the deck. The housing, cup and lid share
  // the car's vertical axis, with a level flange above the tapered adapter.
  const skirt = lathe([[-0.049, 0.211], [-0.004, 0.211], [0.008, 0.192],
    [0.013, 0.175], [0.03, 0.175], [0.05, 0.147], [0.05, 0]], a.segments * 2,
    { place: frame([0, 0, 0], UP, LEFT) });
  a.put('iron', skirt.map(([x, y, z]) => [x, y < -0.01 ? y - z * Math.tan(9 * Math.PI / 180) : y, z]));
  a.cylinder('alloy', [0, 0.012, 0], 0.181, 0.009);
  a.band('polish', [0, 0.01, 0], UP, 0.187, 0.006);
  for (let i = 0; i < 8; i++) {
    const angle = i * S.TAU / 8;
    a.bolt([0.187 * Math.cos(angle), 0.007, 0.187 * Math.sin(angle)], UP, 0.005);
  }
  a.cylinder('black', [0, 0.029, 0], 0.153, 0.148);
  for (const y of [0.045, 0.162]) a.band('lead', [0, y, 0], UP, 0.168, 0.012);
  for (let i = 0; i < (a.far ? 12 : 32); i++) {
    const angle = i * (a.far ? 30 : 11.25);
    const rot = turn('y', angle);
    a.block('lead', rot([0, 0.106, 0.155]), [0.008, 0.135, 0.023], 0.002, rot);
    if (a.near) a.block('steel', rot([0, 0.106, 0.167]), [0.003, 0.119, 0.001], 0, rot);
  }
  a.block('iron', [0, 0.081, 0.149], [0.155, 0.119, 0.041], 0.006);
  a.block('alloy', [0, 0.081, 0.169], [0.145, 0.11, 0.007], 0.003);
  for (const x of [-0.054, 0.054]) for (const y of [0.042, 0.12]) {
    a.cylinder(x < 0 ? 'navy' : 'rimRed', [x, y, 0.172], 0.011, 0.003, BACK);
    a.bolt([x, y, 0.175], BACK, 0.006);
  }
  a.cylinder('iron', [0, 0.081, 0.168], 0.029, 0.021, BACK);
  a.cylinder('lead', [0, 0.081, 0.189], 0.024, 0.008, BACK);
  a.cylinder('dark', [0, 0.081, 0.195], 0.021, 0.004, BACK);
  a.pipe('cable', [[0, 0.081, 0.198], [0, 0.089, 0.236], [0.025, 0.077, 0.266],
    [0.132, 0.013, 0.286], [0.17, -0.016, 0.315], [0.17, -0.062, 0.315]], 0.019);
  a.cylinder('iron', [0.17, -0.087, 0.315], 0.031, 0.035);
  a.band('alloy', [0.17, -0.048, 0.315], UP, 0.024, 0.012);
  a.band('polish', [0, 0.085, 0.216], BACK, 0.024, 0.014);
  a.block('alloy', [0.15, 0.106, -0.014], [0.024, 0.105, 0.11], 0.004);
  a.cylinder('lead', [0.158, 0.106, -0.014], 0.03, 0.023, LEFT);
  a.pipe('cable', [[0.18, 0.106, -0.014], [0.207, 0.112, 0.002], [0.231, 0.069, 0.032],
    [0.247, -0.009, 0.061]], 0.017);
  a.block('vermilion', [-0.146, 0.145, 0.068], [0.031, 0.111, 0.042], 0.003);
  a.bolt([-0.16, 0.165, 0.09], BACK, 0.009);
  a.block('lead', [-0.146, 0.106, 0.067], [0.038, 0.045, 0.05], 0.003);
  a.cylinder('iron', [-0.145, 0.118, 0.092], 0.013, 0.013, BACK);
  a.cylinder('polish', [-0.145, 0.118, 0.105], 0.008, 0.005, BACK);
  a.block('vermilion', [-0.146, 0.192, 0.068], [0.049, 0.029, 0.05], 0.004);
  a.cylinder('steel', [-0.172, 0.16, 0.068], 0.012, 0.012, mul(LEFT, -1));
  a.block('vermilion', [-0.186, 0.16, 0.068], [0.008, 0.033, 0.019], 0.003, turn('x', 34));
  a.cylinder('polish', [-0.172, 0.129, 0.047], 0.006, 0.045, BACK);
  for (const z of [0.043, 0.084]) {
    a.cylinder('iron', [-0.169, 0.093, z], 0.009, 0.013, mul(LEFT, -1));
    a.band('polish', [-0.182, 0.093, z], LEFT, 0.009, 0.003);
  }
  a.spin('enamel', [0, 0, 0], [[0.17, 0.162], [0.185, 0.162], [0.219, 0.133],
    [0.23, 0.083], [0.249, 0.079], [0.257, 0.076], [0.264, 0.085],
    [0.528, 0.085], [0.535, 0.083], [0.537, 0.079], [0.537, 0]], UP, a.segments * 2);
  for (let i = 0; i < 8; i++) {
    const rot = turn('y', 45 * i);
    a.block('enamel', rot([0, 0.204, 0.125]), [0.012, 0.045, 0.06], 0.003, rot);
  }
  a.spin('enamel', [0, 0, 0], [[0.532, 0.08], [0.537, 0.083],
    [0.544, 0.082], [0.546, 0.078], [0.546, 0]], UP, a.segments * 2);
  a.spin('gasket', [0, 0, 0], [[0.533, 0.084], [0.536, 0.084]], UP, a.segments * 2);
  a.spin('gasket', [0, 0, 0], [[0.26, 0.08], [0.263, 0.084]], UP, a.segments * 2);
  // Smoked removable cup in the curved notch of the white housing.
  const window = [[0.272, 0.024], [0.278, 0.055], [0.294, 0.078],
    [0.335, 0.077], [0.364, 0.068], [0.387, 0.045], [0.407, 0.018]];
  const rows = window.map(([y, w]) => S.range(13, i => {
    const angle = (i / 12 - 0.5) * 2.35 * w / 0.079;
    return [0.087 * Math.sin(angle), y, 0.087 * Math.cos(angle)];
  }));
  a.put('canGlass', S.sheet(rows, { out: BACK }));
  a.pipe('iron', rows[0], 0.002, false);
  a.pipe('iron', rows.map(row => row[0]), 0.002, false);
  a.pipe('iron', rows.map(row => row.at(-1)), 0.002, false);
  a.pipe('iron', rows.at(-1), 0.0025, false);
  for (const col of [2, 10]) {
    a.pipe('steel', rows.slice(1, -1).map(row => add(row[col], [0, 0, 0.0015])), 0.001, false);
  }
  a.cylinder('enamel', [0, 0.42, -0.084], 0.013, 0.012, mul(BACK, -1));
  a.band('lead', [0, 0.42, -0.094], BACK, 0.013, 0.002);
  for (let i = 0; i < 12; i++) {
    const angle = S.TAU * i / 12;
    a.block('lead', [0.012 * Math.cos(angle), 0.42 + 0.012 * Math.sin(angle), -0.096],
      [0.001, 0.003, 0.001], 0, turn('z', 30 * i));
  }
  for (const sign of [-1, 1]) {
    const face = sign * 0.085;
    for (const [y, z] of [[0.423, 0.026], [0.423, -0.025], [0.32, -0.017]]) {
      a.cylinder('iron', [face * 0.962, y, z], 0.004, 0.005, mul(LEFT, sign));
    }
    const label = (u, y) => [sign * 0.086 * Math.cos(u), y, sign * 0.086 * Math.sin(u)];
    const decal = new Shape();
    for (let i = 0; i < 12; i++) {
      const u = i / 12, v = (i + 1) / 12;
      const point = (s, y) => label((s - 0.5) * 1.66, y);
      const uv = (s, t) => place('reactor', s, t);
      decal.quad(point(u, 0.446), point(v, 0.446), point(v, 0.48), point(u, 0.48),
        uv(u, 1), uv(v, 1), uv(v, 0), uv(u, 0));
    }
    a.put('reactor', decal.facing(mul(LEFT, sign)));
    a.cylinder('steel', [face, 0.505, 0], 0.021, 0.004, mul(LEFT, sign));
    a.cylinder('iron', [face + sign * 0.004, 0.505, 0], 0.017, 0.002, mul(LEFT, sign));
    a.band('polish', [face + sign * 0.006, 0.505, 0], LEFT, 0.019, 0.003);
    for (const dy of [-0.009, -0.003, 0.003, 0.009]) {
      a.block('polish', [face + sign * 0.006, 0.505 + dy, 0], [0.002, 0.002, 0.022]);
    }
  }
  return a.finish(move(...origin));
}

// Exposed rear deck, including the black tanks, braided hoses, terminal
// blocks and three red ignition coils on each outer bank.
function machinery(detail) {
  const a = assembly('DECK', detail);
  a.block('black', [0, 0.964, 1.464], [1.05, 0.054, 1.033], 0.009, turn('x', 9));
  for (const sign of [-1, 1]) {
    const x = sign * 0.268;
    a.block('lead', [x, 0.996, 1.413], [0.104, 0.072, 0.213], 0.004, turn('x', 9));
    a.block('alloy', [x, 1.035, 1.413], [0.098, 0.007, 0.206], 0, turn('x', 9));
    for (const z of [1.325, 1.503]) {
      for (const dx of [-0.039, 0.039]) a.bolt([x + dx, 1.039 - (z - 1.413) * 0.158, z], UP, 0.004);
    }
    for (let i = 0; i < 6; i++) {
      const z = 1.345 + i * 0.026;
      a.block('iron', [x, 1.041 - (z - 1.413) * 0.158, z], [0.062, 0.006, 0.014]);
    }
    for (let i = 0; i < 4; i++) {
      const z = 1.36 + i * 0.032;
      a.cylinder('lead', [x + sign * 0.047, 1.014, z], 0.011, 0.017, mul(LEFT, sign));
      a.pipe(['cable', 'yellowWire', 'vermilion', 'blueWire'][i],
        [[x + sign * 0.06, 1.014, z], [x + sign * 0.081, 1.022, z],
          [x + sign * 0.119, 1.04, z + 0.021], [x + sign * 0.18, 1.015, z + 0.049]], 0.005);
    }
  }
  a.block('lead', [0, 0.26, 1.99], [0.715, 0.07, 0.07]);
  for (const x of [-0.27, 0.27]) {
    a.band('alloy', [x, 0.26, 2.012], LEFT, 0.036, 0.015);
    a.block('black', [x, 0.284, 1.989], [0.042, 0.085, 0.069]);
  }
  for (const x of [-0.214, 0.214]) {
    a.block('iron', [x, 1.037, 1.243], [0.118, 0.147, 0.16]);
    a.block('alloy', [x, 1.118, 1.243], [0.11, 0.013, 0.142]);
    a.cylinder('steel', [x, 1.116, 1.243], 0.048, 0.033);
    a.pipe('polish', [[x, 1.149, 1.243], [x, 1.188, 1.243],
      [x * 0.78, 1.223, 1.24], [x * 0.63, 1.222, 1.24]], 0.026);
    a.band('lead', [x * 0.64, 1.223, 1.24], LEFT, 0.029, 0.016);
    a.band('polish', [x, 1.144, 1.243], UP, 0.05, 0.011);
    for (const dx of [-0.045, 0.045]) for (const dz of [-0.064, 0.064]) {
      a.bolt([x + dx, 1.125, 1.243 + dz], UP, 0.004);
    }
    const sign = Math.sign(x), axis = mul(LEFT, sign);
    a.cylinder('iron', [x + sign * 0.059, 1.056, 1.243], 0.038, 0.011, axis);
    a.cylinder('polish', [x + sign * 0.07, 1.056, 1.243], 0.019, 0.023, axis);
    a.pipe('heatShield', [[x + sign * 0.093, 1.056, 1.243], [x + sign * 0.154, 1.037, 1.242],
      [x + sign * 0.177, 1.016, 1.293], [x + sign * 0.178, 1.016, 1.389]], 0.025);
    a.cylinder('lead', [x + sign * 0.178, 1.016, 1.37], 0.031, 0.018, BACK);
    a.cylinder('polish', [x + sign * 0.178, 1.016, 1.389], 0.027, 0.013, BACK);
  }
  a.cylinder('heatShield', [-0.144, 1.222, 1.24], 0.025, 0.288, LEFT);
  for (const x of [-0.128, -0.098, 0.098, 0.128]) a.band('polish', [x, 1.222, 1.24], LEFT, 0.026, 0.007);
  a.band('rimRed', [-0.082, 1.222, 1.24], LEFT, 0.0255, 0.021);
  for (const x of [-0.061, 0.061]) a.band('ledBlue', [x, 1.222, 1.24], LEFT, 0.026, 0.006);
  a.block('steel', [0, 1.149, 1.207], [0.197, 0.038, 0.101], 0.003);
  for (const x of [-0.048, 0.048]) {
    for (let i = 0; i < 9; i++) a.block('polish', [x - 0.033 + i * 0.008, 1.184, 1.207], [0.003, 0.031, 0.076]);
  }
  for (const sign of [-1, 1]) {
    const x = sign * 0.49;
    const tray = [[0.636, 0.83, 0.98], [0.711, 0.83, 1.184], [0.746, 0.83, 1.418],
      [0.752, 0.83, 1.703]];
    const points = tray.map(([x, y, z]) => [x * sign, y, z]);
    a.put('lead', loft(points.map(([x, y, z]) => [[x, y, z], [x, y + 0.018, z],
      [x - 0.248 * sign, y + 0.018, z], [x - 0.248 * sign, y, z]])));
    a.pipe('iron', points.map(([x, y, z]) => [x, y + 0.018, z]), 0.012, false);
    for (const z of [1.05, 1.242, 1.435, 1.618]) {
      a.block('gasket', [sign * 0.661, 0.868, z], [0.116, 0.054, 0.048]);
    }
    a.block('iron', [x, 1.035, 1.245], [0.18, 0.108, 0.527], 0.01, turn('x', 9));
    if (sign < 0) {
      for (let i = 0; i < 3; i++) {
        const x = -0.691 - i * 0.009;
        const point = [x, 0.982 - i * 0.039, 1.109];
        const axis = unit([-0.06, -0.062, 1]);
        a.cylinder('olive', point, 0.022, 0.47, axis);
        a.cylinder('blueWire', point, 0.024, 0.018, axis);
        a.cylinder('steel', add(point, mul(axis, 0.46)), 0.024, 0.023, axis);
        for (const d of [0.078, 0.368]) a.band('iron', add(point, mul(axis, d)), axis, 0.024, 0.016);
        for (const d of [0.032, 0.448]) a.band('ledCream', add(point, mul(axis, d)), axis, 0.0225, 0.005);
        a.pipe('cable', [add(point, mul(axis, 0.482)), [x - 0.036, 0.933 - i * 0.038, 1.603],
          [-0.68, 0.891, 1.637]], 0.006);
      }
      a.block('alloy', [-0.672, 0.885, 1.618], [0.136, 0.088, 0.108], 0.006);
      a.pipe('copperWire', [[-0.393, 1.095, 1.064], [-0.43, 1.133, 1.174],
        [-0.399, 1.086, 1.32], [-0.353, 1.068, 1.465]], 0.023);
    } else {
      for (let i = 0; i < 5; i++) {
        const x = 0.421 + i * 0.038;
        a.pipe('polish', [[x, 1.003, 1.429], [x, 1.037, 1.47], [x, 1.023, 1.587], [x, 0.998, 1.737]], 0.013);
      }
      a.block('lead', [0.632, 0.873, 1.594], [0.171, 0.045, 0.228]);
      for (const z of [1.509, 1.585, 1.672]) a.block('alloy', [0.651, 0.904, z], [0.169, 0.012, 0.017]);
      for (const x of [0.593, 0.619, 0.644, 0.669, 0.694, 0.719]) {
        a.cylinder('polish', [x, 0.902, 1.487], 0.009, 0.215, BACK);
      }
    }
    for (const [i, z] of (sign > 0 ? [1.062, 1.215, 1.368] : []).entries()) {
      a.block('lead', [0.633, 0.898, z], [0.09, 0.04, 0.107]);
      a.cylinder('black', [0.654, 0.877, z], 0.04, 0.04);
      a.cylinder('rimRed', [0.654, 0.917, z], 0.032, 0.077);
      a.band('alloy', [0.654, 0.968, z], UP, 0.033, 0.012);
      a.cylinder('iron', [0.654, 0.994, z], 0.018, 0.018);
      a.cylinder('vermilion', [0.654, 0.987, z], 0.034, 0.011);
      a.cylinder('alloy', [0.654, 1.012, z], 0.014, 0.01);
      a.band('ledRed', [0.654, 0.986, z], UP, 0.0325, 0.004);
      a.bolt([0.654, 1.022, z]);
      a.pipe('cable', [[0.654, 1.022, z], [0.644, 1.055, z + 0.009],
        [0.591, 1.059, z + 0.015], [0.545, 1.084, z + 0.024]], 0.009);
      a.pipe('polish', [[0.669, 0.963, z], [0.709, 0.958, z], [0.722, 0.913, z + 0.018],
        [0.677, 0.878, z + 0.032], [0.594, 0.871, z + 0.031]], 0.011);
      a.cylinder('steel', [0.686, 0.962, z], 0.015, 0.021, LEFT);
      a.block('iron', [0.693, 0.868, z + 0.03], [0.055, 0.035, 0.041]);
      a.bolt([0.708, 0.885, z + 0.032], UP, 0.005);
      a.pipe('blueWire', [[0.633, 0.944, z], [0.597, 0.95, z], [0.552, 0.941, z - 0.01],
        [0.484, 0.969, z - 0.042]], 0.014);
      a.block('alloy', [0.561, 1.055 - i * 0.016, z], [0.076, 0.038, 0.078]);
      a.bolt([0.558, 1.075 - i * 0.016, z], UP, 0.005);
    }
    a.block('blueGrey', [sign * 0.311, 1.091, 1.138], [0.139, 0.105, 0.287], 0.008);
    a.block('alloy', [sign * 0.311, 1.146, 1.138], [0.139, 0.006, 0.287]);
    for (let i = 0; i < 7; i++) {
      const z = 1.02 + i * 0.039;
      a.block('black', [sign * 0.302, 1.151, z], [0.077, 0.008, 0.016]);
      a.bolt([sign * 0.356, 1.15, z], UP, 0.004);
    }
    a.pipe('heatShield', [[sign * 0.169, 1.148, 1.12], [sign * 0.221, 1.154, 1.224],
      [sign * 0.255, 1.137, 1.34], [sign * 0.211, 1.094, 1.465],
      [sign * 0.21, 1.018, 1.583], [sign * 0.291, 1.007, 1.637], [sign * 0.309, 0.988, 1.656]], 0.034);
    a.cylinder('iron', [sign * 0.309, 0.936, 1.656], 0.042, 0.065);
    a.band('polish', [sign * 0.309, 0.998, 1.656], UP, 0.043, 0.012);
    a.pipe('steel', [[sign * 0.631, 1.036, 0.96], [sign * 0.66, 1.075, 1.126],
      [sign * 0.654, 1.016, 1.293], [sign * 0.623, 1.002, 1.478],
      [sign * 0.565, 1.017, 1.532]], 0.017);
    a.cylinder('black', [sign * 0.135, 0.967, 1.613], 0.092, 0.294, BACK);
    for (const z of [1.65, 1.852]) a.cylinder('steel', [sign * 0.135, 0.967, z], 0.095, 0.02, BACK);
    a.cylinder('lead', [sign * 0.135, 0.967, 1.899], 0.082, 0.028, BACK);
    a.pipe('polish', [[sign * 0.16, 0.971, 1.927], [sign * 0.156, 0.997, 1.986],
      [sign * 0.212, 0.94, 2.026], [sign * 0.275, 0.885, 2.016]], 0.018);
    for (const [i, color] of ['yellow', 'purple', 'vermilion', 'navy', 'cable'].entries()) {
      const dx = (i - 2) * 0.012;
      a.pipe(color, [[sign * (0.329 + dx), 1.13, 0.994], [sign * (0.233 + dx), 1.163, 1.05],
        [sign * (0.137 + dx), 1.162, 1.178], [sign * (0.163 + dx), 1.153, 1.234],
        [sign * (0.18 + dx), 1.104, 1.311]], 0.006);
    }
  }
  a.block('lead', [0, 1.096, 1.094], [0.327, 0.104, 0.227], 0.01);
  a.block('alloy', [0, 1.149, 1.094], [0.313, 0.008, 0.197]);
  for (const x of [-0.13, 0.13]) for (const z of [1.018, 1.171]) a.bolt([x, 1.153, z]);
  for (let i = 0; i < 8; i++) {
    a.block('iron', [0, 1.153, 1.023 + i * 0.02], [0.168, 0.009, 0.008]);
  }
  a.block('iron', [0, 0.91, 2.011], [0.501, 0.042, 0.167]);
  a.block('lead', [0, 0.885, 2.092], [0.524, 0.051, 0.029]);
  for (const x of [-0.222, 0.222]) {
    a.bolt([x, 0.886, 2.108], BACK, 0.006);
    a.block('alloy', [x, 0.915, 2.076], [0.031, 0.013, 0.046]);
  }
  a.pipe('cable', [[0.095, 1.137, 1.41], [0.231, 1.256, 1.442], [0.29, 1.159, 1.553],
    [0.253, 1.078, 1.702], [0.151, 1.055, 1.715]], 0.02);
  a.cylinder('steel', [0.151, 1.053, 1.715], 0.031, 0.041, mul(UP, -1));
  return a.finish();
}

// The three instruments are separate aluminium boxes. The lower two step
// towards the seats to follow the slope of the DMC centre console.
function instruments(detail) {
  const a = assembly('TIME_CONTROLS', detail, 'INTERIOR');
  const rows = [[0.737, -0.395], [0.674, -0.369], [0.611, -0.343]];
  for (const [i, [y, z]] of rows.entries()) {
    a.block('alloy', [0, y, z - 0.052], [0.251, 0.061, 0.104], 0.002);
    a.panel('timeCircuits', 0, y, z + 0.001, 0.248, 0.059, 'glow', [i / 3, (i + 1) / 3]);
    for (const x of [-0.125, 0.125]) {
      const axis = mul(LEFT, Math.sign(x));
      for (const dz of [-0.08, -0.02]) a.bolt([x, y, z + dz], axis, 0.0025);
    }
    a.block('lead', [0, y - 0.031, z - 0.047], [0.246, 0.003, 0.088]);
  }
  a.block('lead', [0, 0.683, -0.471], [0.256, 0.19, 0.037]);
  a.block('black', [0, 0.799, -0.447], [0.248, 0.052, 0.11], 0.004);
  a.block('iron', [0, 0.799, -0.389], [0.15, 0.047, 0.007]);
  a.block('dark', [0, 0.802, -0.385], [0.106, 0.021, 0.003]);
  a.block('screen', [0, 0.815, -0.384], [0.087, 0.006, 0.002]);
  a.block('ivory', [0.016, 0.815, -0.383], [0.002, 0.006, 0.001]);
  for (const y of [0.797, 0.805]) a.block('steel', [0.001, y, -0.383], [0.075, 0.001, 0.002]);
  for (const x of [-0.037, 0.039]) a.block('steel', [x, 0.801, -0.383], [0.001, 0.009, 0.002]);
  a.cylinder('polish', [0.006, 0.784, -0.385], 0.004, 0.008, BACK);
  for (const x of [-0.097, 0.097]) {
    a.cylinder('polish', [x, 0.8, -0.389], 0.018, 0.01, BACK);
    a.cylinder('black', [x, 0.8, -0.379], 0.015, 0.019, BACK);
    a.band('steel', [x, 0.8, -0.372], BACK, 0.016, 0.009);
    a.block('enamel', [x * 0.59, 0.797, -0.382], [0.007, 0.012, 0.006]);
    if (a.near) {
      for (let i = 0; i < 24; i++) {
        const angle = S.TAU * i / 24;
        a.block('lead', [x + Math.cos(angle) * 0.015, 0.8 + Math.sin(angle) * 0.015, -0.366],
          [0.002, 0.002, 0.009]);
      }
    }
  }
  a.block('alloy', [0.02, 0.834, -0.45], [0.147, 0.014, 0.096]);
  for (let i = 0; i < 12; i++) {
    a.block('steel', [-0.04 + i * 0.01, 0.85, -0.449], [0.004, 0.019, 0.085]);
  }
  a.spin('glossBlack', [-0.083, 0.826, -0.421], [[0, 0.021], [0.014, 0.019],
    [0.021, 0.013], [0.024, 0]]);
  a.band('polish', [-0.083, 0.827, -0.421], UP, 0.022, 0.003);
  for (let i = 0; i < 36; i++) {
    const angle = S.TAU * i / 36;
    const height = i % 3 ? 0.003 : 0.006;
    a.block('ivory', [-0.083 + 0.021 * Math.cos(angle), 0.83 + height / 2,
      -0.421 + 0.021 * Math.sin(angle)], [0.001, height, 0.001]);
  }
  a.block('enamel', [0.158, 0.836, -0.611], [0.116, 0.056, 0.081], 0.003);
  a.panel('speed', 0.158, 0.836, -0.569, 0.104, 0.048, 'glow');
  for (const x of [0.326, 0.441]) {
    a.block('black', [x, 0.817, -0.63], [0.109, 0.031, 0.099], 0.003);
    for (const y of [0.813, 0.821]) a.block('lead', [x, y, -0.579], [0.087, 0.003, 0.004]);
    a.cylinder('ledRed', [x - 0.039, 0.817, -0.577], 0.004, 0.002, BACK);
    a.cylinder('ledGreen', [x + 0.038, 0.817, -0.577], 0.003, 0.002, BACK);
    a.block('iron', [x, 0.798, -0.63], [0.113, 0.008, 0.1]);
    for (const dx of [-0.045, 0.045]) {
      a.bolt([x + dx, 0.832, -0.593], UP, 0.003);
      a.cylinder('lead', [x + dx, 0.818, -0.681], 0.006, 0.008, BACK);
    }
    a.block('lead', [x, 0.833, -0.634], [0.092, 0.002, 0.069]);
    a.pipe('vermilion', [[x - 0.046, 0.818, -0.681], [x - 0.048, 0.83, -0.71],
      [x - 0.056, 0.826, -0.716], [x - 0.069, 0.791, -0.687]], 0.002);
  }

  // Telephone-style keypad on its olive housing below the time circuits.
  a.block('paleGreen', [0.052, 0.518, -0.37], [0.104, 0.12, 0.087], 0.004);
  a.block('ivory', [0.052, 0.518, -0.325], [0.079, 0.095, 0.006]);
  for (let i = 0; i < 12; i++) {
    const x = 0.052 + (1 - i % 3) * 0.024;
    const y = 0.553 - Math.floor(i / 3) * 0.023;
    a.block('ivory', [x, y, -0.318], [0.019, 0.019, 0.012], 0.001);
    if (a.near) {
      const u = i % 3 / 3, v = Math.floor(i / 3) / 4;
      const corners = [[x + 0.009, y - 0.009, -0.311], [x - 0.009, y - 0.009, -0.311],
        [x - 0.009, y + 0.009, -0.311], [x + 0.009, y + 0.009, -0.311]];
      const uv = [[u, v + 0.25], [u + 1 / 3, v + 0.25], [u + 1 / 3, v], [u, v]].map(p => place('keypad', ...p));
      a.put('keypad', new Shape().quad(...corners, ...uv).facing(BACK));
    }
  }
  function tag(index, x, y, z, width, height) {
    const u = index / 4 + 0.004, v = (index + 1) / 4 - 0.004;
    const corners = [[x + width / 2, y - height / 2, z], [x - width / 2, y - height / 2, z],
      [x - width / 2, y + height / 2, z], [x + width / 2, y + height / 2, z]];
    const uv = [[u, 0.96], [v, 0.96], [v, 0.04], [u, 0.04]].map(p => place('instruments', ...p));
    a.put('instruments', new Shape().quad(...corners, ...uv).facing(BACK));
  }
  // The passenger side has two circular meters and the square chamber gauge.
  a.block('alloy', [-0.393, 0.815, -0.573], [0.469, 0.111, 0.097]);
  for (const [i, x] of [-0.23, -0.334].entries()) {
    a.cylinder('black', [x, 0.815, -0.525], 0.047, 0.017, BACK);
    a.cylinder('polish', [x, 0.815, -0.51], 0.039, 0.004, BACK);
    const face = new Shape();
    const rim = S.circle(0.038, a.segments * 2);
    for (const [i, [u, v]] of rim.entries()) {
      const [r, s] = rim[(i + 1) % rim.length];
      const uv = (x, y) => place('meter', 0.5 - x / 0.076, 0.5 - y / 0.076);
      face.tri([x, 0.815, -0.505], [x + u, 0.815 + v, -0.505],
        [x + r, 0.815 + s, -0.505], uv(0, 0), uv(u, v), uv(r, s));
    }
    a.put('meter', face.facing(BACK));
    a.band('black', [x, 0.815, -0.506], BACK, 0.043, 0.01);
    a.band('lead', [x, 0.815, -0.505], BACK, 0.039, 0.006);
    tag(i, x, 0.801, -0.503, 0.053, 0.024);
    a.cylinder('iron', [x, 0.784, -0.505], 0.004, 0.004, BACK);
    for (const angle of [0, 2 * Math.PI / 3, 4 * Math.PI / 3]) {
      a.bolt([x + 0.043 * Math.sin(angle), 0.815 + 0.043 * Math.cos(angle), -0.5], BACK, 0.002);
    }
  }
  a.block('black', [-0.469, 0.815, -0.511], [0.118, 0.106, 0.032], 0.004);
  a.block('ivory', [-0.469, 0.826, -0.494], [0.092, 0.063, 0.003]);
  tag(3, -0.469, 0.821, -0.491, 0.052, 0.014);
  tag(2, -0.469, 0.792, -0.486, 0.104, 0.015);
  a.block('rimRed', [-0.495, 0.852, -0.491], [0.032, 0.008, 0.002]);
  for (const x of [-0.506, -0.469, -0.432]) {
    for (const dx of [-0.003, 0, 0.003]) a.block('lead', [x + dx, 0.774, -0.493], [0.001, 0.017, 0.006]);
    a.bolt([x, 0.782, -0.492], BACK, 0.003);
  }
  for (let i = 0; i < 13; i++) {
    const angle = (i - 6) * 0.15;
    const point = r => [-0.469 + Math.sin(angle) * r, 0.802 + Math.cos(angle) * r, -0.49];
    a.pipe('black', [point(0.036), point(0.044)], 0.001);
  }
  a.pipe('rimRed', [[-0.469, 0.802, -0.488], [-0.495, 0.833, -0.488]], 0.0016);
  a.block('lead', [-0.469, 0.789, -0.491], [0.094, 0.016, 0.005]);
  for (let i = 0; i < 5; i++) {
    const x = -0.532 - i * 0.022;
    a.block('black', [x, 0.84, -0.508], [0.021, 0.045, 0.038], 0.002, turn('x', 20));
    for (const y of [0.831, 0.849]) {
      a.block(i < 3 ? 'ledCream' : 'ledRed', [x, y, -0.488 + (y - 0.84) * 0.36],
        [0.017, 0.016, 0.004], 0.001, turn('x', 20));
    }
  }

  const harness = ['vermilion', 'whiteWire', 'yellowWire', 'blueWire', 'cable', 'copperWire'];
  for (const [i, color] of harness.entries()) {
    const dx = (i - 2.5) * 0.007;
    a.pipe(color, [[-0.125, 0.764, -0.426 + dx], [-0.148, 0.686, -0.404 + dx],
      [-0.14, 0.587, -0.345 + dx], [-0.134, 0.539, -0.259 + dx],
      [-0.132, 0.541, -0.041 + dx], [-0.131, 0.548, 0.129 + dx]], 0.0037);
    a.pipe(color, [[-0.05, 0.851, -0.448 + dx], [0.068, 0.864, -0.522 + dx],
      [0.085, 0.825, -0.589 + dx], [0.112, 0.805, -0.646 + dx],
      [0.264, 0.805, -0.684 + dx], [0.53, 0.816, -0.671 + dx],
      [0.62, 0.737, -0.583 + dx]], 0.003);
    a.pipe(color, [[-0.547 + dx, 0.832, -0.542], [-0.584 + dx, 0.815, -0.531],
      [-0.618 + dx, 0.749, -0.496], [-0.632 + dx, 0.642, -0.477],
      [-0.642 + dx, 0.501, -0.508], [-0.576 + dx, 0.39, -0.641],
      [-0.544 + dx, 0.391, -0.725]], 0.004);
  }
  a.block('iron', [-0.54, 0.395, -0.725], [0.089, 0.076, 0.052], 0.004);
  a.block('alloy', [-0.54, 0.395, -0.698], [0.077, 0.047, 0.004]);
  for (const x of [-0.57, -0.51]) a.bolt([x, 0.408, -0.696], BACK, 0.004);
  for (const [y, z] of [[0.706, -0.483], [0.584, -0.481]]) {
    a.block('whiteWire', [-0.628, y, z], [0.052, 0.006, 0.013]);
  }
  a.pipe('cable', [[0.132, 0.524, 0.334], [0.132, 0.535, 0.095],
    [0.131, 0.537, -0.14], [0.13, 0.561, -0.336], [0.111, 0.617, -0.403]], 0.016);
  if (a.near) {
    const ribs = [];
    for (let i = 0; i < 85; i++) {
      const z = 0.005 * i;
      ribs.push([z, 0.016], [z + 0.002, 0.0175], [z + 0.004, 0.016]);
    }
    a.spin('polish', [0.132, 0.545, -0.254], ribs, unit([0.001, -0.04, 1]), 12);
  }
  a.band('yellow', [0.132, 0.538, -0.009], BACK, 0.018, 0.018);
  a.band('purple', [0.132, 0.535, 0.066], BACK, 0.018, 0.015);
  for (const z of [-0.268, -0.148, -0.056, 0.101]) {
    a.band('steel', [0.132, 0.538, z], BACK, 0.017, 0.013);
    a.block('whiteWire', [-0.133, 0.544, z - 0.011], [0.013, 0.009, 0.046]);
  }
  return a.finish();
}

function consoleBox(detail) {
  const a = assembly('CONSOLE', detail, 'INTERIOR');
  a.block('alloy', [0, 0.612, 0.246], [0.196, 0.153, 0.341], 0.004);
  a.block('enamel', [-0.101, 0.607, 0.204], [0.007, 0.131, 0.242]);
  a.block('lead', [0, 0.685, 0.254], [0.198, 0.013, 0.32]);
  a.block('iron', [0, 0.709, 0.18], [0.159, 0.036, 0.123]);
  a.block('polish', [0, 0.77, 0.132], [0.16, 0.126, 0.011], 0.003);
  a.block('lead', [0, 0.77, 0.228], [0.16, 0.126, 0.011], 0.003);
  for (const x of [-0.072, 0.072]) {
    for (const z of [0.142, 0.218]) {
      a.block('alloy', [x, 0.775, z], [0.012, 0.115, 0.017]);
    }
    a.block('steel', [x, 0.833, 0.18], [0.014, 0.006, 0.107]);
    for (const z of [0.14, 0.22]) a.bolt([x, 0.836, z], UP, 0.004);
  }
  for (const x of [-0.037, 0, 0.037]) {
    a.cylinder('polish', [x, 0.728, 0.18], 0.015, 0.015);
    a.cylinder('ledAmber', [x, 0.743, 0.18], 0.009, 0.061);
    a.cylinder('copper', [x, 0.804, 0.18], 0.012, 0.013);
    a.pipe('cable', [[x, 0.816, 0.18], [x, 0.821, 0.209], [x, 0.802, 0.23]], 0.003);
    a.pipe('blueWire', [[x, 0.74, 0.181], [x, 0.742, 0.2], [x + 0.015, 0.762, 0.216],
      [x + 0.015, 0.781, 0.221]], 0.002);
    a.band('polish', [x, 0.797, 0.18], UP, 0.011, 0.006);
  }
  a.block('canGlass', [0, 0.833, 0.18], [0.139, 0.004, 0.085]);
  a.cylinder('steel', [0, 0.768, 0.127], 0.026, 0.026, mul(BACK, -1));
  a.cylinder('black', [0, 0.768, 0.101], 0.016, 0.037, mul(BACK, -1));
  a.block('black', [0, 0.768, 0.069], [0.017, 0.157, 0.019], 0.003, turn('z', -23));
  a.cylinder('polish', [0, 0.768, 0.06], 0.011, 0.006, mul(BACK, -1));
  a.cylinder('black', [0, 0.768, 0.054], 0.008, 0.003, mul(BACK, -1));
  a.block('rimRed', [0, 0.698, 0.162], [0.15, 0.004, 0.018]);
  // Outside the foot of the red lamp, standing on the lid of the console.
  for (const x of [-0.079, 0.079]) {
    a.cylinder('lead', [x, 0.691, 0.264], 0.014, 0.016);
    a.cylinder('polish', [x, 0.707, 0.264], 0.008, 0.004);
    a.cylinder('black', [x, 0.711, 0.264], 0.006, 0.009);
  }
  for (const x of [-0.091, 0.091]) {
    const axis = mul(LEFT, Math.sign(x));
    a.block('lead', [x, 0.606, 0.244], [0.019, 0.139, 0.329]);
    for (const y of [0.557, 0.646]) {
      for (const z of [0.101, 0.387]) a.bolt([x, y, z], axis, 0.004);
    }
  }
  for (const [i, color] of ['ledRed', 'ledGreen'].entries()) {
    const z = 0.269 + i * 0.049;
    a.cylinder('polish', [0.041, 0.69, z], 0.022, 0.011);
    a.cylinder(color, [0.041, 0.701, z], 0.015, 0.02);
    a.band('steel', [0.041, 0.714, z], UP, 0.016, 0.005);
  }
  for (const x of [-0.058, -0.025, 0.009]) a.bolt([x, 0.694, 0.293], UP, 0.006);
  for (const [i, color] of ['ledRed', 'ledAmber', 'ledGreen', 'ledRed', 'ledCream'].entries()) {
    const z = 0.118 + i * 0.044;
    a.cylinder('iron', [-0.103, 0.632, z], 0.01, 0.006, mul(LEFT, -1));
    a.cylinder(color, [-0.109, 0.632, z], 0.007, 0.005, mul(LEFT, -1));
    a.bolt([-0.104, 0.593, z], mul(LEFT, -1), 0.006);
  }
  for (const [i, color] of ['yellowWire', 'vermilion', 'whiteWire', 'blueWire', 'cable'].entries()) {
    const y = 0.552 + i * 0.007;
    a.pipe(color, [[-0.103, y, 0.112], [-0.115, y, 0.142], [-0.117, y, 0.178],
      [-0.104, y, 0.213]], 0.0035);
  }
  // The passenger seat touches the console from z 0.22, so the wires go back in
  // before it. A grommet at both ends hides the cuts.
  a.block('whiteWire', [-0.117, 0.566, 0.18], [0.012, 0.041, 0.008]);
  for (const z of [0.115, 0.209]) a.block('gasket', [-0.106, 0.566, z], [0.008, 0.041, 0.014]);
  a.block('bronze', [0, 0.62, 0.458], [0.22, 0.164, 0.114], 0.004);
  a.block('dark', [0, 0.618, 0.401], [0.202, 0.14, 0.01]);
  a.block('lead', [0, 0.695, 0.456], [0.211, 0.007, 0.107]);
  a.picture('mesh', [[-0.101, 0.699, 0.412], [0.101, 0.699, 0.412],
    [0.101, 0.699, 0.503], [-0.101, 0.699, 0.503]], UP);
  return a.finish();
}

function flux(detail) {
  const a = assembly('FLUX', detail, 'INTERIOR');
  a.block('alloy', [0, 0.897, 0.602], [0.263, 0.319, 0.128], 0.006);
  const trim = S.roundRect(0.194, 0.222, 0.042, a.near ? 8 : 3);
  a.put('gasket', tube(trim.map(([x, y]) => [x, 0.893 + y, 0.513]), 0.012,
    { closed: true, seg: a.near ? 12 : 6 }));
  a.put('black', S.plate(trim, 0.006, { place: ([x, y, z]) => [x, 0.893 + y, 0.528 + z] }));
  a.block('lead', [0, 0.894, 0.535], [0.219, 0.249, 0.008]);
  const center = [0, 0.895, 0.512];
  for (const [x, y] of [[0, 0.804], [-0.071, 0.969], [0.071, 0.969]]) {
    const tip = [x, y, 0.512], dir = unit(sub(center, tip));
    a.cylinder('bronze', [x, y, 0.528], 0.021, 0.023, mul(BACK, -1));
    a.cylinder('polish', tip, 0.013, 0.016, dir);
    a.pipe('polish', [add(tip, mul(dir, 0.016)), center], 0.009);
    for (let i = 1; i <= 5; i++) {
      a.cylinder('ledCream', mix(tip, center, i / 6), 0.010, 0.008, dir);
    }
    const turn = x === 0 ? -1 : Math.sign(x);
    a.pipe('yellowWire', [[x, y, 0.507], [x + turn * 0.018, y - 0.014, 0.501],
      [turn * 0.084, y - 0.029, 0.501], [turn * 0.086, y - 0.035, 0.531]], 0.003);
    a.cylinder('copperWire', [x, y, 0.516], 0.014, 0.011, mul(BACK, -1));
    a.cylinder('polish', [x, y, 0.504], 0.014, 0.003, mul(BACK, -1));
    a.bolt([x, y, 0.501], mul(BACK, -1), 0.005);
  }
  a.cylinder('polish', [0, 0.895, 0.527], 0.016, 0.02, mul(BACK, -1));
  a.cylinder('iron', [0, 0.895, 0.507], 0.01, 0.003, mul(BACK, -1));
  a.cylinder('ledCream', [0, 0.895, 0.504], 0.005, 0.001, mul(BACK, -1));
  for (const x of [-0.115, 0.115]) for (const y of [0.758, 1.036]) a.bolt([x, y, 0.53], mul(BACK, -1));
  a.picture('warning', [[-0.091, 1.015, 0.536], [0.091, 1.015, 0.536],
    [0.091, 1.045, 0.536], [-0.091, 1.045, 0.536]], mul(BACK, -1));
  a.picture('fluxLabel', [[-0.07, 0.83, 0.492], [0.07, 0.83, 0.492],
    [0.07, 0.845, 0.492], [-0.07, 0.845, 0.492]], mul(BACK, -1));
  for (const y of [0.814, 0.976]) {
    a.block('iron', [0.127, y, 0.554], [0.018, 0.034, 0.029]);
    a.cylinder('polish', [0.133, y - 0.02, 0.54], 0.007, 0.038);
  }
  for (const sign of [-1, 1]) {
    const x = sign * 0.454;
    a.block('alloy', [x, 0.909, 0.631], [0.222, 0.329, 0.125]);
    a.block(sign > 0 ? 'steel' : 'iron', [x, 0.912, 0.566], [0.187, 0.26, 0.009]);
    a.block('lead', [sign * 0.242, 0.905, 0.629], [0.142, 0.304, 0.123]);
    for (const dx of [-0.095, 0.095]) for (const y of [0.768, 1.05]) a.bolt([x + dx, y, 0.566], mul(BACK, -1));
    for (const dx of [-0.062, 0.062]) a.block('polish', [sign * 0.242 + dx, 0.915, 0.565], [0.012, 0.254, 0.02]);
    if (!a.far && sign > 0) {
      // The rectangular monitor behind the driver has a grid of indicator bulbs.
      for (let i = 0; i < 17; i++) for (let j = 0; j < 9; j++) {
        const color = i > 15 ? 'ledRed' : i > 10 ? 'ledAmber' : 'ledGreen';
        a.cylinder(color, [x + (j - 4) * 0.016, 0.788 + i * 0.014, 0.56], 0.005, 0.006, mul(BACK, -1), 6);
      }
    }
    if (sign < 0) {
      for (const dx of [-0.063, 0, 0.063]) {
        a.block('lead', [x + dx, 0.917, 0.551], [0.047, 0.196, 0.021]);
        for (let i = 0; i < 5; i++) {
          const y = 0.84 + 0.036 * i;
        a.cylinder('copper', [x + dx, y, 0.54], 0.015, 0.017, mul(BACK, -1));
          a.cylinder('alloy', [x + dx, y, 0.523], 0.011, 0.009, mul(BACK, -1));
        if (i === 4) a.cylinder('ledBlue', [x + dx, y, 0.514], 0.009, 0.005, mul(BACK, -1));
        }
        a.pipe('navy', [[x + dx, 0.99, 0.523], [x + dx + 0.025, 0.949, 0.513],
          [x + dx + 0.02, 0.859, 0.502], [x - 0.011, 0.789, 0.526]], 0.006);
      }
    }
    for (const [i, color] of ['blueWire', 'whiteWire', 'yellowWire', 'vermilion', 'black'].entries()) {
      const y = 1.012 + i * 0.009;
      a.pipe(color, [[sign * 0.098, y, 0.567], [sign * 0.223, y, 0.55],
        [sign * 0.311, y - 0.053, 0.537], [sign * 0.302, y - 0.163, 0.531],
        [sign * 0.267, y - 0.197, 0.553]], 0.004);
    }
    for (let i = 0; i < 4; i++) {
      const x = sign * (0.197 + i * 0.029);
      a.cylinder('steel', [x, 1.034, 0.606], 0.012, 0.044);
      a.cylinder('polish', [x, 1.078, 0.606], 0.012, 0.003);
    }
    a.pipe('navy', [[sign * 0.169, 1.069, 0.619], [sign * 0.177, 1.078, 0.556],
      [sign * 0.184, 1.051, 0.505], [sign * 0.184, 1.011, 0.505]], 0.014);
    a.cylinder('blueWire', [sign * 0.184, 1.011, 0.505], 0.018, 0.018);
    a.cylinder('rimRed', [sign * 0.184, 0.979, 0.505], 0.02, 0.032, UP, 6);
    a.cylinder('heatShield', [sign * 0.184, 0.792, 0.505], 0.014, 0.187);
    a.cylinder('alloy', [sign * 0.184, 0.766, 0.505], 0.021, 0.028);
    a.pipe('polish', [[sign * 0.184, 0.77, 0.505], [sign * 0.174, 0.75, 0.505],
      [sign * 0.163, 0.731, 0.549], [sign * 0.163, 0.722, 0.619]], 0.019);
    for (const x of [0.21, 0.275]) {
      a.block('dark', [sign * x, 0.905, 0.551], [0.028, 0.209, 0.018]);
      for (let i = 0; i < 10; i++) {
        const y = 0.82 + 0.019 * i;
        a.cylinder('polish', [sign * x, y, 0.542], 0.006, 0.006, mul(BACK, -1));
        a.pipe(i % 2 ? 'copperWire' : 'yellowWire', [[sign * x, y, 0.537],
          [sign * (x + 0.017), y + 0.005, 0.54], [sign * (x + 0.018), y + 0.008, 0.568]], 0.002);
      }
    }
  }
  return a.finish();
}

function overhead(detail) {
  const a = assembly('OVERHEAD', detail, 'INTERIOR');
  a.block('lead', [0, 1.082, 0.286], [0.242, 0.053, 0.682], 0.005);
  for (const x of [-0.121, 0.121]) {
    a.block('alloy', [x, 1.066, 0.289], [0.009, 0.045, 0.671]);
    a.pipe('gasket', [[x, 1.093, -0.048], [x, 1.091, 0.283], [x, 1.101, 0.613]], 0.008);
  }
  for (const [row, z] of [0.003, 0.227, 0.445].entries()) {
    a.block('alloy', [0, 1.045, z], [0.232, 0.013, 0.179]);
    for (const x of [-0.105, 0.105]) for (const dz of [-0.075, 0.075]) {
      a.bolt([x, 1.039, z + dz], mul(UP, -1), 0.004);
    }
    const lamps = ['ledCream', 'ledCream', 'ledRed', 'ledRed', 'ledAmber', 'ledGreen', 'ledRed', 'ledCream'];
    for (const [i, color] of lamps.entries()) {
      const x = (i - 3.5) * 0.026;
      for (const dz of [-0.035, 0.035]) {
        const point = [x, 1.036, z + dz];
        if (i === 4 || i === 5 || (row === 1 && i === 3)) {
          a.cylinder('lead', point, 0.012, 0.011, mul(UP, -1));
          a.cylinder('polish', [x, 1.026, z + dz], 0.011, 0.004, mul(UP, -1));
          a.spin(color, [x, 1.022, z + dz], [[0, 0.009], [0.006, 0.008], [0.009, 0.005],
            [0.01, 0]], mul(UP, -1));
        } else {
          a.block('black', point, [0.024, 0.012, 0.032]);
          a.block(color, [x, 1.025, z + dz], [0.02, 0.012, 0.028], 0.003);
        }
      }
    }
    for (const x of [-0.051, 0, 0.051]) {
      a.cylinder('iron', [x, 1.039, z], 0.008, 0.008, mul(UP, -1));
      a.cylinder('polish', [x, 1.031, z], 0.003, 0.012, mul(UP, -1));
    }
  }
  for (const x of [-0.084, 0.084]) {
    a.pipe('black', [[x, 1.057, 0.586], [x, 1.046, 0.649], [x * 1.74, 1.027, 0.693]], 0.009);
    a.block('steel', [x, 1.04, 0.578], [0.04, 0.031, 0.045]);
  }
  // The loom and terminal junctions are visible between the ceiling panels.
  for (const sign of [-1, 1]) {
    for (const [i, color] of ['blueWire', 'yellowWire', 'copperWire'].entries()) {
      const x = sign * (0.129 + 0.006 * i);
      a.pipe(color, [[x, 1.058, -0.02], [x, 1.049, 0.198], [x, 1.051, 0.337],
        [x, 1.063, 0.518], [x * 1.38, 1.05, 0.616]], 0.003);
    }
    // The first clamp covers the cut ends, the last one sits in front of the cage bar.
    for (const [y, z] of [[1.057, -0.023], [1.055, 0.099], [1.055, 0.314], [1.061, 0.505]]) {
      a.block('steel', [sign * 0.131, y, z], [0.028, 0.015, 0.014]);
      a.bolt([sign * 0.121, y - 0.008, z], mul(UP, -1), 0.003);
    }
  }
  // The junction box hangs in the gap between the first two switch panels.
  // It is flat, so that it does not hide the lamps behind it.
  a.block('lead', [0, 1.034, 0.115], [0.106, 0.047, 0.057], 0.004);
  a.block('iron', [0, 1.0255, 0.086], [0.095, 0.025, 0.006]);
  for (const x of [-0.033, 0.033]) {
    a.cylinder('polish', [x, 1.0255, 0.083], 0.011, 0.007, mul(BACK, -1));
    a.cylinder('black', [x, 1.0255, 0.076], 0.009, 0.008, mul(BACK, -1));
    a.cylinder('ledAmber', [x * 0.36, 1.0255, 0.083], 0.0035, 0.003, mul(BACK, -1));
  }
  // The stunt car's tubular cage runs along the inner edge of the door aperture.
  for (const sign of [-1, 1]) {
    const bar = [[0.592, 0.281, 0.423], [0.628, 0.891, 0.587], [0.538, 1.025, 0.553],
      [0.403, 1.071, 0.522], [0.366, 1.074, 0.266], [0.383, 1.053, 0.022],
      [0.477, 0.983, -0.204], [0.651, 0.852, -0.381], [0.70, 0.588, -0.453]];
    a.pipe('cage', bar.map(([x, y, z]) => [x * sign, y, z]), 0.019);
    a.pipe('cage', [[0, 1.061, 0.555], [sign * 0.25, 1.069, 0.531],
      [sign * 0.461, 1.058, 0.501]], 0.019);
  }
  return a.finish();
}

function build({ detail = 'near' } = {}) {
  const parts = [nose(detail), hood(detail), roof(detail), reactor(detail), machinery(detail),
    instruments(detail), consoleBox(detail), flux(detail), overhead(detail)];
  for (const side of [1, -1]) parts.push(harness(detail, side), rails(detail, side), vents(detail, side));
  return parts.flat();
}

module.exports = { build };
