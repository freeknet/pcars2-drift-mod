// Plain stand-ins with the right size, for the time when a module is missing or does not work: a car body without details, a cabin of
// boxes, wheels of three rings. build.js takes them by itself. They also show the interface of each module in the shortest way.
'use strict';
const S = require('../delorean/textures/shapes');
const { spot } = require('../delorean/textures/sheet');

const mirrored = s => [s, s.map(S.mirror)];
// A plain car of the right size. Stations: z, half width, shoulder, middle of the skin.
const PLAIN_BODY = {
  EXHAUSTS: [[.80, .17, .62], [-.80, .17, .62]],
  build({ detail }) {
    const n = detail === 'far' ? 4 : 8, out = [];
    const rows = S.curve([[-2.33, .74, .60, .66], [-2.0, .90, .74, .80], [-1.379, .99, .80, .86], [-.55, .90, .84, .90], [.6, .91, .85, .89], [1.379, 1.02, .86, .92], [2.0, .96, .86, .93], [2.435, .86, .80, .84]], n);
    const ring = ([z, w, h, c]) => [[w - .10, .17, z], [w, .40, z], [w, h - .14, z], [w - .05, h, z], [w * .5, c, z], [0, c + .004, z], [-w * .5, c, z], [.05 - w, h, z], [-w, h - .14, z], [-w, .40, z], [.10 - w, .17, z]];
    const put = (name, material, shape, uv, more) => out.push(S.part(name, material, shape, { crease: 40, ...(uv ? { uv } : {}), ...more }));
    put('PLAIN_SKIN', 'paint', S.loft(rows.map(ring)).solid(), () => [.5, .5]);
    const side = [[.66, .87, -.42], [.60, 1.18, .0], [.58, 1.21, .30], [.60, 1.13, 1.0], [.64, .93, 1.78]], roof = side.map(([x, y, z]) => [[x, y, z], [x * .6, y + .03, z - .03], [0, y + .036, z - .05], [-x * .6, y + .03, z - .03], [-x, y, z]]);
    put('PLAIN_SCREEN', 'glass', S.sheet(roof.slice(0, 2), { out: [0, 1, -1] }), p => [p[0], p[2]]);
    put('PLAIN_ROOF', 'paint', S.sheet(roof.slice(1, 4), { out: [0, 1, 0] }), () => [.5, .5]);
    put('PLAIN_REAR_GLASS', 'glass', S.sheet(roof.slice(3), { out: [0, 1, 1] }), p => [p[0], p[2]]);
    put('PLAIN_SIDE_GLASS', 'glass', mirrored(S.sheet([side, side.map(([x, , z]) => [x + .10, .86, z])], { out: [1, 0, 0] })), p => [p[2], p[1]]);
    put('PLAIN_LAMPS', 'lamp_white', mirrored(S.lathe([[0, .09], [.01, .085], [.02, 0]], 20).map(([a, b, c]) => [.64 + b, .60 + c, -2.33 - a]).facing([0, 0, -1])), spot('white'), { lamp: 'head' });
    put('PLAIN_TAILS', 'lamp_red', mirrored(S.box(.30, .12, .02, { place: S.move(.55, .68, 2.44) })), spot('red'), { lamp: 'tail' });
    put('PLAIN_FLOOR', 'plastic', S.box(1.5, .02, 3.6, { place: S.move(0, .16, 0) }), spot('black'));
    return out;
  }
};
const PLAIN_ROOM = {
  build() {
    const make = (name, shape, tone, more) => S.part(name, 'interior', shape, { uv: spot(tone), crease: 40, slot: 'INTERIOR', ...more });
    return [
      make('PLAIN_DASH', S.box(1.24, .20, .26, { bevel: .02, steps: 2, place: S.move(0, .74, -.48) }), 'black'),
      make('PLAIN_SEATS', mirrored(new S.Shape().add(S.box(.48, .14, .50, { bevel: .03, steps: 2, place: S.move(.37, .36, .34) }), S.box(.48, .60, .12, { bevel: .03, steps: 2, place: S.move(.37, .70, .62) }))), 'leather'),
      make('PLAIN_WHEEL', S.lathe([[0, .165], [.014, .178], [0, .191], [-.014, .178], [0, .165]], 40).map(([a, b, c]) => [b, c, a]).solid(), 'black', { slot: 'STEERINGWHEEL' }),
      make('PLAIN_SPOKES', S.box(.35, .03, .006), 'steel', { slot: 'STEERINGWHEEL' }),
      // The game moves these two by itself. They are drawn round the point they turn about, and `at` says where that is.
      make('PLAIN_LEVER', S.box(.03, .26, .03, { place: S.move(0, .13, 0) }), 'steel', { slot: 'GEARSHIFT', at: [0, .40, -.20] }),
      make('PLAIN_NEEDLE', S.box(.006, .05, .003, { place: p => S.turn('z', 143)(S.move(0, .02, 0)(p)) }), 'red', { slot: 'NEEDLE_TACH', at: [.44, .80, -.345], tilt: -12 })
    ];
  }
};
const CORNERS = [['LF', 1, 'front'], ['RF', -1, 'front'], ['LR', 1, 'rear'], ['RR', -1, 'rear']];
function plainWheels() {
  const all = (stance, slot, list) => CORNERS.flatMap(([id, dir, end]) => list(stance[end]).map(([name, material, profile, uv, more]) =>
    S.part(`${slot.replace('xx', id)}_${name}`, material, S.lathe(profile, 40).map(p => [dir * p[0], p[1], p[2]]), { uv, crease: 30, slot: slot.replace('xx', id), parent: 'wheel_' + id, ...more })));
  const rim = w => [['FACE', 'metal', [[w.width / 2 - .06, w.rimRadius], [w.width / 2 - .06, 0]], spot('steel')], ['BARREL', 'metal', [[w.width / 2, w.rimRadius + .012], [w.width / 2, w.rimRadius], [-w.width / 2, w.rimRadius]], spot('black')]];
  const round = w => p => { const r = Math.hypot(p[1], p[2]) || 1e-6, k = (.375 + .115 * (r - w.rimRadius) / (w.radius - w.rimRadius)) / r; return [.5 + (p[0] < 0 ? -1 : 1) * k * p[2], .5 - k * p[1]]; };
  const tyre = w => { const h = w.width / 2, R = w.radius, F = w.rimRadius; return [['TREAD', 'tread', [[.02 - h, R - .008], [.05 - h, R], [h - .05, R], [h - .02, R - .008]], p => [Math.atan2(p[2], p[1]) / S.TAU, p[0]]], ['WALL', 'tyre', [[h - .02, R - .008], [h, (R + F) / 2], [h - .01, F]], round(w)], ['WALL_INNER', 'tyre', [[.01 - h, F], [-h, (R + F) / 2], [.02 - h, R - .008]], round(w)]]; };
  return {
    build: ({ stance }) => [...all(stance, 'WHEEL_xx', rim), ...all(stance, 'TIRE_xx', tyre)],
    buildBlur: ({ stance }) => all(stance, 'WHEEL_xx_BLUR', rim).map(p => ({ ...p, blur: true })),
    buildBrakes: ({ stance }) => all(stance, 'DISC_xx', w => [['DISC', 'metal', [[.0, .165], [.02, .165], [.02, 0]], spot('iron')]]),
    tyreSkin: (...a) => require('../f40/parts/wheels').tyreSkin(...a)
  };
}

module.exports = { body: PLAIN_BODY, interior: PLAIN_ROOM, wheels: plainWheels() };
