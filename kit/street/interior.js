// Two fitted cabins for the 2001 street cars. The donor turns the wheel on
// its own node. Everything else stays in car space, in metres.
'use strict';
const S = require('../delorean/textures/shapes');
const { spot } = require('../delorean/textures/sheet');
const { TAU, Shape, range, lerp, curve, loft, box, tube, lathe, plate, roundRect,
  turn, move, chain, mirror, sheet, part, unit, sub } = S;

function interior(supra) {
  const paint = () => [0.5, 0.5];
  function piece(name, geometry, finish, extra = {}) {
    const material = finish === 'paint' ? 'paint' : 'interior';
    return part(name, material, geometry, {
      crease: 40, uv: finish === 'paint' ? paint : spot(finish),
      slot: 'INTERIOR', ...extra
    });
  }
  const paired = shape => [shape, shape.map(mirror)];
  const block = (w, h, d, x, y, z, bevel = 0.008) =>
    box(w, h, d, { bevel: Math.min(bevel, w / 3, h / 3, d / 3), steps: 2, place: move(x, y, z) });
  const panel = (w, h, r, depth, transform) =>
    plate(roundRect(w, h, r, 3), depth, { bevel: Math.min(depth / 3, 0.003), steps: 2, place: transform });
  const pipe = (points, radius, smooth = false) =>
    tube(smooth ? curve(points, 4) : points, radius, { seg: 10 });
  const at = [0.320, 0.71074, -0.42361];
  const lean = turn('x', -30);
  const onColumn = p => S.add(lean(p), at);
  const pick = (detail, a, b, c) => detail === 'near' ? a : detail === 'mid' ? b : c;

  function dashboard(detail) {
    const out = [];
    const cross = [
      [0.835, -0.805], [0.826, -0.735], [0.817, -0.699], [0.813, -0.626], [0.808, -0.537],
      [0.791, -0.505], [0.763, -0.504], [0.716, -0.49],
      [0.625, -0.469], [0.550, -0.514], [0.490, -0.598]
    ];
    const rows = range(pick(detail, 23, 11, 5), (i, n) => {
      const x = lerp(-0.70, 0.70, i / (n - 1));
      const edge = Math.pow(Math.abs(x) / 0.70, 5);
      return cross.map(([y, z]) => [x, y - edge * 0.016, z - edge * 0.018]);
    });
    out.push(piece('DASH_PAD', sheet(rows, { out: [0, 0.7, 0.7], thick: 0.018 }), 'dash'));
    const pod = (z, w, h, y) =>
      roundRect(w, h, h * .46, 7).map(([x, v]) => [0.32 + x, y + v, z]);
    out.push(piece('DRIVER_BINNACLE', loft([
      pod(-0.680, 0.408, 0.09, 0.804), pod(-0.570, 0.461, 0.15, 0.795),
      pod(-0.467, 0.457, 0.159, 0.78), pod(-0.443, 0.437, 0.14, 0.78),
      pod(-0.443, 0.414, 0.117, 0.78), pod(-0.488, 0.408, 0.109, 0.78)
    ], { caps: [true, false] }), 'dash'));
    out.push(piece('GAUGE_FACE', plate(roundRect(0.413, 0.114, 0.05, 6), 0.003, {
      place: move(0.32, 0.78, -0.491)
    }), 'dark'));
    const rings = [], faces = [], needles = [], ticks = [], centres = [], redline = [];
    const dial = (x, y, z, r, angle, depth = 0) => {
      const orient = p => [x + p[1], y + p[2], z + p[0]];
      const n = pick(detail, 40, 20, 10);
      rings.push(lathe([[-.003,r],[depth+.001,r],[depth+.003,r-.002],
        [depth+.003,r-.004],[depth,r-.005]],n).map(orient));
      faces.push(lathe([[depth,r-.004],[depth,0]],n).map(orient));
      if (detail === 'far') return;
      const marks = detail==='near' ? 40 : 10;
      for (let i = 0; i <= marks; i++) {
        const a = -126 + i * 252 / marks;
        const long = (i * 10) % marks === 0;
        const len = r * (long?.16:.071);
        const mark = chain(move(0,r*.86-len/2,0),turn('z',-a),move(x,y,z+depth+.001));
        ticks.push(box(long?.0014:.0007,len,.0005,{place:mark}));
      }
      if (r>.04) redline.push(lathe([[depth+.0015,r*.78],[depth+.0015,r*.86]],12,
        {from:-.63,to:.03,place:orient}));
      needles.push(box(0.0017, r * 0.68, 0.0015, {
        place: chain(move(0, r * 0.28, 0), turn('z', angle), move(x, y, z + depth + 0.003))
      }));
      centres.push(lathe([[depth+.003,.005],[depth+.005,.004],[depth+.005,0]],12).map(orient));
    };
    dial(.254,.78,-.486,.046,118);
    dial(.357,.78,-.486,.046,96);
    dial(.438,.78,-.486,.028,18);
    dial(.181,.78,-.486,.021,-35);
    if (supra) {
      out.push(piece('PASSENGER_GAUGE_PANEL', panel(.35,.107,.018,.026,
        move(-.403,.737,-.505)), 'shell'));
      for (const [x,angle] of [[-.51,28],[-.403,-30],[-.295,45]]) dial(x,.738,-.481,.034,angle,.018);
      out.push(piece('PILLAR_METER',pipe([[.667,.88,-.576],[.636,.89,-.543]],.036),'black'));
      dial(.636,.89,-.546,.034,72,.017);
    }
    out.push(piece('DIAL_RINGS', rings, 'alu'), piece('DIAL_FACES', faces, supra ? 'white' : 'screen'));
    if (detail !== 'far') {
      out.push(piece('DIAL_TICKS',ticks,supra?'dark':'number'),piece('DIAL_NEEDLES',needles,'red'),
        piece('DIAL_CENTRES',centres,'iron'),piece('REDLINE',redline,'vermilion'));
      const stalks = [-1,1].map(s=>pipe([[.32+s*.026,.712,-.453],[.32+s*.077,.709,-.465],
        [.32+s*.135,.719,-.427]],.007));
      out.push(piece('COLUMN_STALKS',stalks,'black'));
    }
    // The Supra console bends towards the driver. The Eclipse has a
    // straighter bezel with its two vents above the radio.
    const stack = ([x,y,z]) => {
      const inset = supra ? .26*x : .09*x;
      return [x,.656+y*.87+z*.49,-.451-y*.49+z*.87-inset];
    };
    out.push(piece('CENTRE_STACK',panel(.237,.341,.038,.020,stack),'shell'));
    const surround=roundRect(.226,.333,.034,7).map(([x,y])=>stack([x,y,.019]));
    out.push(piece('CONSOLE_BEZEL',tube(surround,.006,{closed:true,seg:8}),supra?'dash':'iron'));
    const radioY = supra ? .011 : -.033;
    out.push(piece('STEREO', panel(0.174, 0.046, 0.005, 0.005,
      chain(move(0, radioY, 0.021), stack)), 'black'));
    out.push(piece('RADIO_SCREEN', panel(0.095, 0.018, 0.003, 0.002,
      chain(move(0, radioY + 0.005, 0.027), stack)), 'teal'));
    const knobs = [];
    for (const x of [-.064,0,.064]) {
      knobs.push(lathe([[0, 0.014], [0.009, 0.014], [0.012, 0.011], [0.012, 0]],
        pick(detail, 18, 10, 6)).map(p => stack([x + p[1], (supra ? .074 : .023) + p[2], 0.024 + p[0]])));
    }
    out.push(piece('HEATER_DIALS', knobs, 'glossBlack'));
    if (supra) {
      const screen=chain(move(0,-.079,.021),stack);
      out.push(piece('DISPLAY_FRAME',panel(.177,.098,.009,.01,screen),'black'),
        piece('DISPLAY_GLASS',panel(.153,.078,.005,.002,chain(move(0,0,.01),screen)),'blueGrey'));
    }
    if (detail !== 'far') {
      const keys = [];
      for (let i = 0; i < 6; i++) {
        keys.push(box(0.013, 0.005, 0.003, {
          place: chain(move(-0.045 + i * 0.018, radioY - 0.015, 0.029), stack)
        }));
      }
      out.push(piece('STEREO_KEYS', keys, 'trim'));
      const switches = [], caps = [];
      const rows = supra ? [.128] : [-.117];
      for (const y of rows) for (let i = 0; i < 5; i++) {
        const x = -0.071 + i * 0.0355;
        switches.push(box(0.027, 0.019, 0.005, {
          place: chain(move(x, y, 0.023), stack)
        }));
        caps.push(box(0.018, 0.010, 0.004, {
          bevel: 0.001, place: chain(move(x, y, 0.027), stack)
        }));
      }
      out.push(piece('SWITCH_BEDS', switches, 'dark'), piece('SWITCH_CAPS', caps, 'trim'));
      if (detail === 'near') {
        // Small alternating diagonal strands give the exposed console border
        // a woven carbon finish without another texture sheet.
        const weave = new Shape();
        for (const side of [-1, 1]) for (let row = 0; row < 43; row++) {
          for (let col = 0; col < 2; col++) {
            const x = side * (0.091 + col * 0.006);
            const y = -0.146 + row * 0.0069;
            const d = (row + col) % 2 ? 1 : -1;
            const points = [[x - 0.0025, y - d * 0.002], [x - 0.0013, y - d * 0.003],
              [x + 0.0025, y + d * 0.002], [x + 0.0013, y + d * 0.003]];
            weave.quad(...points.map(([a, b]) => stack([a, b, 0.0208])));
          }
        }
        out.push(piece('CONSOLE_CARBON_WEAVE', weave.facing([0, 0.49, 0.87]), 'trim'));
      }
      const slats = [];
      const vents = [];
      const louvre = (place,w,h) => {
        vents.push(panel(w,h,.012,.009,place));
        for (let i=-2;i<=2;i++) slats.push(box(w-.012,.003,.006,{
          place:chain(move(0,i*h*.168,.011),place)
        }));
      };
      for (const x of [-.615,.615]) louvre(move(x,.735,-.519),.076,.068);
      if (supra) louvre(move(-.165,.738,-.493),.068,.077);
      else {
        for(const x of [-.05,.05]) louvre(chain(move(x,.098,.021),stack),.085,.076);
        out.push(piece('HAZARD_SWITCH', panel(.028,.014,.004,.004,chain(move(0,.097,.023),stack)),'red'));
      }
      out.push(piece('AIR_VENTS',vents,'dark'),piece('VENT_SLATS', slats, 'trim'));
      out.push(piece('GLOVE_BOX',panel(.421,.106,.026,.018,move(-.385,.594,-.498)),'shell'),
        piece('GLOVE_LATCH',block(.067,.014,.009,-.38,.62,-.477,.003),'dark'));
    }
    out.push(piece('STEERING_COLUMN', tube([onColumn([0, 0, -0.018]), onColumn([0, 0, -0.265])],
      0.027, { seg: 10 }), 'black'));
    return out;
  }

  function steering(detail) {
    // The steering node is in wheel space. Its donor matrix supplies the tilt.
    const n = pick(detail, 64, 32, 16), radius = 0.166;
    const rim = tube(range(n, i => [radius * Math.cos(i * TAU / n), radius * Math.sin(i * TAU / n), 0]),
      0.014, { seg: pick(detail, 10, 6, 4), closed: true, up: [0, 0, 1], flat: [1.15, 1] });
    const spokes = [0,180,270].map(a=>plate([
      [.024,-.025],[.042,-.023],[.124,-.018],[.154,-.022],
      [.154,.022],[.124,.018],[.042,.023],[.024,.025]
    ],.007,{bevel:.002,place:chain(move(0,0,-.012),turn('z',a))}));
    const hub = lathe([[-.021,.052],[-.011,.056],[.005,.053],[.009,.048],[.01,.023],[.011,0]],n)
      .map(([d,u,v])=>[u,v,d]);
    const cap = lathe([[.011,.026],[.015,.023],[.018,.019],[.019,0]],n).map(([d,u,v])=>[u,v,d]);
    const extra = { slot: 'STEERINGWHEEL' };
    const out = [piece('WHEEL_RIM', rim, 'black', extra),
      piece('WHEEL_SPOKES', spokes, supra ? 'alu' : 'iron', extra),
      piece('WHEEL_HUB', hub, supra?'alloy':'glossBlack', extra),
      piece('HORN_BUTTON',cap,supra?'glossBlack':'brass',extra)];
    if(detail!=='far') {
      const bolts = [], cutouts = [], seams = [];
      for (let i=0;i<6;i++) {
        const a=i*TAU/6, x=.036*Math.cos(a), y=.036*Math.sin(a);
        bolts.push(pipe([[x,y,.009],[x,y,.013]],.004));
      }
      for(const a of [0,180,270]) {
        for(const r of [.075,.106,.135]) cutouts.push(plate(S.circle(.008,12),.002,{
          place:chain(move(r,0,-.005),turn('z',a))
        }));
      }
      for (const sign of [-1,1]) {
        const line = range(15,(i,m)=>{
          const t=lerp(-.86,.86,i/(m-1));
          return [sign*.154*Math.cos(t),.154*Math.sin(t),.006];
        });
        seams.push(pipe(line,.0018));
      }
      out.push(piece('HUB_FASTENERS',bolts,'chrome',extra),
        piece('SPOKE_HOLES',cutouts,'dark',extra),
        piece('RIM_SEAMS',seams,supra?'leather':'red',extra));
    }
    return out;
  }

  function seats(detail) {
    const out = [], sides = [];
    // Cross-sections widen at the shoulders and narrow at the headrest.
    const profile = [
      [0.24, 0.32, 0.180], [0.29, 0.39, 0.205], [0.33, 0.54, 0.218],
      [0.37, 0.72, 0.220], [0.41, 0.86, 0.193], [0.44, 0.92, 0.137],
      [0.46, 1.065, 0.125], [0.48, 1.105, 0.095]
    ];
    const stations = detail === 'near' ? curve(profile, 3) : profile;
    const back = loft(stations.map(([z, y, w]) => {
      const depth = 0.055;
      return [
        [-w, y, z], [-w * 0.86, y, z - depth], [-w * 0.60, y, z - depth * 0.84],
        [0, y, z - depth * 0.64], [w * 0.60, y, z - depth * 0.84],
        [w * 0.86, y, z - depth], [w, y, z],
        [w * 0.92, y, z + depth], [0, y, z + depth * 1.3], [-w * 0.92, y, z + depth]
      ];
    }));
    const cushion = loft([
      [-0.105, 0.150, 0.030], [-0.078, 0.195, 0.055], [0.040, 0.207, 0.070],
      [0.155, 0.208, 0.065], [0.260, 0.175, 0.045]
    ].map(([z, w, h]) => [
      [-w, 0.300, z], [-w, 0.332 + h * 0.7, z], [-w * 0.72, 0.342 + h, z],
      [-w * 0.50, 0.340, z], [w * 0.50, 0.340, z],
      [w * 0.72, 0.342 + h, z], [w, 0.332 + h * 0.7, z], [w, 0.300, z]
    ]));
    for (const x of [-0.36, 0.36]) sides.push(back.map(move(x, 0, 0)), cushion.map(move(x, 0, 0)));
    out.push(piece('BUCKET_SEATS', sides, 'black'));
    if (detail === 'far') {
      const inserts = [];
      for (const x of [-0.36, 0.36]) {
        inserts.push(sheet(profile.slice(1, 6).map(([z, y, w]) =>
          [-0.55, 0.55].map(u => [x + u * w, y, z - 0.046])), { out: [0, 0, -1] }));
      }
      return [...out, piece('SEAT_INSERTS', inserts, supra ? 'blueWire' : 'trim')];
    }
    const pads = [], cushions = [], rails = [], harness = [], buckles = [], slots = [], seams = [];
    for (const x of [-0.36, 0.36]) {
      // The suede insert follows the curved face of the shell. The dark
      // shoulder and thigh bolsters remain exposed on both sides.
      const insert = stations.filter(([, y]) => y >= 0.39 && y <= (supra ? 1.065 : .92));
      const seatFront = (z,u) => z-.055*(.64+.20*Math.abs(u)/.60);
      const face = insert.map(([z, y, w]) => [-0.57, -0.32, 0, 0.32, 0.57].map(u =>
        [x + u * w, y, seatFront(z,u)-.003]));
      pads.push(sheet(face, { out: [0, 0, -1] }));
      cushions.push(sheet([
        [-0.072, 0.344, 0.095], [0.040, 0.344, 0.105], [0.155, 0.344, 0.105], [0.248, 0.344, 0.085]
      ].map(([z, y, w]) => [[x - w, y, z], [x + w, y, z]]), { out: [0, 1, 0] }));
      for (const sign of [-1, 1]) {
        seams.push(pipe(insert.map(([z, y, w]) => [x + sign * 0.55 * w, y, z - 0.055 * 0.825 - 0.004]), 0.0015));
        const slot = move(x + sign * 0.067, 0.925, 0.386);
        slots.push(panel(0.068, 0.025, 0.009, 0.005, slot));
      }
      for (const side of [-1, 1]) {
        rails.push(block(.025,.045,.40,x+side*.13,.183,.065));
        for(const z of [-.066,.204]) rails.push(block(.036,.102,.051,x+side*.13,.251,z));
        // Straps follow the seat face from shoulder slots to the lap buckle.
        const p = [[x+side*.067,.926,.389],[x+side*.068,.892,.369],[x+side*.064,.76,.327],
          [x+side*.048,.505,.264],[x+side*.043,.39,.226],[x+side*.04,.365,.145]];
        harness.push(tube(p, 1, { section: [[-0.016, -0.001], [0.016, -0.001], [0.016, 0.001], [-0.016, 0.001]], up: [0, 0, 1] }));
      }
      buckles.push(block(0.059, 0.013, 0.060, x, 0.370, 0.138));
    }
    out.push(piece('SEAT_INSERTS', pads, supra ? 'blueWire' : 'trim'),
      piece('CUSHION_INSERTS', cushions, supra ? 'blueWire' : 'trim'),
      piece('SEAT_SEAMS', seams, supra ? 'navy' : 'leather'),
      piece('HARNESS_SLOTS', slots, 'dark'), piece('SEAT_RAILS', rails, 'steel'),
      piece('SHOULDER_HARNESSES', harness, supra?'black':'red'), piece('BELT_BUCKLES', buckles, 'alu'));
    return out;
  }

  function cabin(detail) {
    const out = [];
    const floorRows = [
      [[-0.70, 0.809, -0.704], [0.70, 0.809, -0.704]],
      [[-0.69, 0.56, -0.705], [0.69, 0.56, -0.705]],
      [[-0.68, 0.43, -0.71], [0.68, 0.43, -0.71]],
      [[-0.71, 0.16, -0.46], [0.71, 0.16, -0.46]],
      [[-0.71, 0.16, 0.60], [0.71, 0.16, 0.60]],
      [[-0.66, 0.38, 1.70], [0.66, 0.38, 1.70]]
    ];
    out.push(piece('FLOOR', sheet(floorRows, { out: [0, 1, 1] }), 'carpet'));
    // Join the door cards to the firewall and the inner wheel tubs.
    const kickPanel = sheet([
      [[.69,.809,-.706],[.70,.806,-.67],[.706,.806,-.59]],
      [[.68,.56,-.705],[.68,.56,-.64],[.69,.56,-.50]],
      [[.68,.43,-.71],[.67,.43,-.59],[.69,.43,-.47]],
      [[.71,.16,-.46],[.67,.16,-.43],[.69,.16,-.37]]
    ],{out:[-1,0,0]});
    out.push(piece('KICK_PANELS', paired(kickPanel), 'carpet'));
    const door = sheet([
      [[0.695, 0.812, -0.69], [0.738, 0.805, -0.22], [0.738, 0.805, 0.34], [0.70, 0.80, 0.71]],
      [[0.689, 0.690, -0.66], [0.701, 0.690, -0.22], [0.701, 0.690, 0.34], [0.686, 0.69, 0.68]],
      [[0.665, 0.48, -0.61], [0.679, 0.48, -0.22], [0.679, 0.48, 0.34], [0.668, 0.48, 0.64]],
      [[0.68, 0.16, -0.46], [0.69, 0.16, -0.22], [0.69, 0.16, 0.34], [0.68, 0.16, 0.60]]
    ], { out: [-1, 0, 0] });
    out.push(piece('DOOR_CARDS', paired(door), 'trim'));
    out.push(piece('DOOR_CAPS', paired(pipe([[.68,.813,-.684],[.736,.81,-.2],[.736,.81,.34],[.694,.802,.706]],.016)),'black'));
    const insert = sheet([
      [[.689,.695,-.55],[.695,.695,-.19],[.695,.695,.18],[.685,.695,.56]],
      [[.668,.624,-.54],[.679,.624,-.19],[.679,.624,.18],[.671,.624,.53]],
      [[.656,.525,-.52],[.669,.525,-.19],[.669,.525,.18],[.661,.525,.49]],
      [[.652,.452,-.45],[.666,.436,-.19],[.666,.447,.18],[.656,.479,.36]]
    ], { out: [-1, 0, 0] });
    out.push(piece('DOOR_INLAYS', paired(insert), supra ? 'blueWire' : 'glossBlack'));
    const armrest = loft([[-.165,.514,.026],[-.098,.543,.04],[.083,.569,.043],[.266,.578,.022]]
      .map(([z,y,r])=>roundRect(.073,r,.011,3).map(([x,v])=>[.659+x,y+v,z])));
    out.push(piece('DOOR_ARMRESTS', paired(armrest), 'black'));
    const handle = (w,h,r,d,x) => panel(w,h,r,d,([u,v,t])=>[x-t,.524+v,-.241+u]);
    out.push(piece('HANDLE_RECESS',paired(handle(.125,.064,.016,.015,.666)),'black'));
    out.push(piece('DOOR_HANDLES',paired(handle(.076,.017,.006,.013,.652)),supra?'iron':'alu'));
    out.push(piece('DOOR_LOCKS',paired(handle(.018,.011,.003,.003,.65)),'red'));
    if (detail !== 'far') {
      const speaker = lathe([[0, 0.079], [0.010, 0.079], [0.014, 0.072], [0.014, 0.063],
        [0.010, 0.058], [0.010, 0]], pick(detail, 32, 16, 8))
        .map(p => [0.655 - p[0], (supra?.615:.438) + p[1], (supra?-.316:-.45) + p[2]]).facing([-1, 0, 0]);
      out.push(piece('DOOR_SPEAKERS', paired(speaker), 'black'));
      const bezel=lathe([[0,.084],[.013,.084],[.015,.08],[.015,.074]],pick(detail,32,16,8))
        .map(p=>[.656-p[0],(supra?.615:.438)+p[1],(supra?-.316:-.45)+p[2]]);
      out.push(piece('SPEAKER_BEZELS', paired(bezel), 'shell'));
    }
    const tunnel = loft([-0.53, -0.28, 0.15, 0.50].map((z, i) => {
      const y = [0.49, 0.46, 0.43, 0.39][i];
      return [[-0.12, 0.16, z], [-0.105, y - 0.025, z], [-0.085, y, z],
        [0.085, y, z], [0.105, y - 0.025, z], [0.12, 0.16, z]];
    }));
    out.push(piece('TRANSMISSION_TUNNEL', tunnel, 'black'));
    const boot = loft([[0.463, 0.068], [0.470, 0.064], [0.480, 0.054], [0.490, 0.050],
      [0.500, 0.040], [0.510, 0.029], [0.516, 0.018]].map(([y, w]) =>
      roundRect(w, w * 1.25, w * 0.2, 3).map(([x, z]) => [x, y, -0.22 + z])));
    const knob = lathe([[0, 0.011], [0.006, 0.018], [0.020, 0.021], [0.030, 0.017], [0.033, 0]],
      pick(detail, 24, 12, 8)).map(p => [p[1], 0.536 + p[0], -0.242 + p[2]]);
    const cap = lathe([[0, 0.013], [0.002, 0.013], [0.003, 0]], 16)
      .map(p => [p[1], 0.567 + p[0], -0.242 + p[2]]);
    out.push(piece('SHIFT_BOOT', boot, 'black'), piece('GEAR_KNOB', knob, 'glossBlack'),
      piece('GEAR_CAP', cap, 'chrome'), piece('GEAR_STEM', pipe([[0, 0.50, -0.22], [0, 0.545, -0.242]], 0.007), 'alu'));
    if (detail !== 'far') {
      const gate=lathe([[0,.082],[.007,.081],[.011,.071],[.007,.06],[.002,.058]],28)
        .map(([d,u,v])=>[u,.462+d,-.22+v]);
      out.push(piece('SHIFT_GATE',gate,'glossBlack'));
      const buttons=[];
      for(let i=0;i<3;i++) buttons.push(block(.031,.006,.018,-.042+i*.042,.455,-.107,.002));
      out.push(piece('SHIFT_SWITCHES',buttons,'iron'));
      out.push(piece('CONSOLE_SWITCHES', [-0.040, 0.040].map(x => block(0.034, 0.008, 0.037, x, 0.436, 0.11, 0.003)), 'glossBlack'),
        piece('HANDBRAKE', [pipe([[0.102, 0.415, 0.17], [0.102, 0.49, 0.01]], 0.009),
          block(0.026, 0.026, 0.10, 0.102, 0.48, 0.04, 0.008)], 'black'),
        piece('ARMREST_PAD', block(0.155, 0.032, 0.22, 0, 0.420, 0.36, 0.012), 'leather'));
      const pedals = [], grips = [];
      for (const [x, w, h] of [[0.21, 0.042, 0.090], [0.31, 0.060, 0.055], [0.41, 0.040, 0.080]]) {
        const face = chain(turn('x', 25), move(x, 0.285, -0.565));
        pedals.push(panel(w, h, 0.006, 0.008, face), pipe([[x, 0.29, -0.58], [x, 0.43, -0.63]], 0.008));
        for (let j = -1; j <= 1; j++) {
          grips.push(box(w * 0.65, 0.003, 0.002, { place: chain(move(0, j * h * 0.24, 0.009), face) }));
        }
      }
      out.push(piece('PEDAL_PLATES', pedals, 'alu'), piece('PEDAL_GRIPS', grips, 'rubber'));
      if (!supra) {
        const floor = panel(.402,.462,.026,.009,chain(turn('x',-90),move(-.375,.162,-.189)));
        const ribs = [];
        for(let i=0;i<8;i++) for(let j=0;j<10;j++) {
          const x=-.553+i*.049, z=-.384+j*.043;
          ribs.push(box(.025,.003,.005,{place:chain(turn('y',(i+j)%2?40:-40),move(x,.173,z))}));
        }
        out.push(piece('FOOTPLATE',floor,'alloy'),piece('RAISED_DIAMONDS',ribs,'polish'));
      }
    }
    // Door bars follow the roof rails, leaving the windows and sight lines open.
    const cage = [
      pipe([[0.63, 0.18, -0.57], [0.65, 0.78, -0.66], [0.49, 1.18, 0.13],
        [0.49, 1.18, 0.72], [0.64, 0.20, 0.76]], 0.020),
      pipe([[0.63, 0.28, 0.70], [0.66, 0.66, -0.49]], 0.019)
    ];
    out.push(piece('CAGE_SIDE_RAILS', cage.flatMap(paired), supra ? 'cage' : 'paint'));
    out.push(piece('CAGE_CROSSBARS', [
      pipe([[-0.49, 1.18, 0.13], [0.49, 1.18, 0.13]], 0.020),
      pipe([[-0.49, 1.18, 0.72], [0.49, 1.18, 0.72]], 0.020),
      pipe([[-0.62, 0.24, 0.78], [0.49, 1.17, 0.73]], 0.020),
      pipe([[-0.59, 0.71, 0.75], [0.59, 0.71, 0.75]], 0.018)
    ], supra ? 'cage' : 'paint'));
    if (detail!=='far') {
      const mirror = panel(.191,.061,.014,.016,move(0,1.083,-.181));
      out.push(piece('REAR_VIEW_HOUSING',mirror,'black'),
        piece('REAR_VIEW_GLASS',panel(.178,.051,.012,.003,move(0,1.083,-.165)),'mirrorGlass'),
        piece('REAR_VIEW_STALK',pipe([[0,1.104,-.181],[0,1.146,-.124],[0,1.19,-.081]],.009),'black'));
    }
    out.push(piece('REAR_DECK', sheet([
      [[-0.63, 0.40, 0.79], [0.63, 0.40, 0.79]],
      [[-0.64, 0.47, 1.23], [0.64, 0.47, 1.23]],
      [[-0.62, 0.56, 1.71], [0.62, 0.56, 1.71]]
    ], { out: [0, 1, 0] }), 'carpet'));
    if (!supra || detail !== 'far') {
      const bottles = [], straps = [], valves = [], collars = [], hoses = [];
      for (const x of supra ? [-0.13, 0.13] : [-0.23, 0.23]) {
        const zc = supra ? 1.39 : 1.24;
        const orient = p => [x + p[1], 0.57 + p[2], zc + p[0]];
        bottles.push(lathe([[-0.27, 0], [-0.27, 0.045], [-0.262, 0.060], [-0.24, 0.074],
          [-0.20, 0.076], [0.17, 0.076], [0.20, 0.074], [0.23, 0.063],
          [0.25, 0.044], [0.26, 0.025], [0.28, 0.025]], pick(detail, 24, 14, 8)).map(orient));
        for (const z of [zc - 0.14, zc + 0.12]) {
          straps.push(lathe([[-0.014, 0.078], [0.014, 0.078]], 16)
            .map(p => [x + p[1], 0.57 + p[2], z + p[0]]));
        }
        collars.push(lathe([[0.255, 0.028], [0.260, 0.031], [0.270, 0.031], [0.275, 0.026]], 16).map(orient));
        valves.push(block(0.040, 0.040, 0.042, x, 0.57, zc + 0.291));
        if (detail !== 'far') {
          valves.push(block(0.065, 0.010, 0.012, x, 0.598, zc + 0.29, 0.003));
          hoses.push(pipe([[x, 0.57, zc + 0.31], [x + 0.05, 0.54, 1.69],
            [x + 0.07, 0.48, 1.60], [x + 0.08, 0.43, 1.30]], 0.006, true));
        }
      }
      out.push(piece('REAR_BOTTLES', bottles, supra ? 'polish' : 'blueWire'), piece('BOTTLE_BANDS', straps, 'steel'),
        piece('BOTTLE_VALVES', valves, 'brass'), piece('BOTTLE_COLLARS', collars, 'chrome'));
      if (hoses.length) out.push(piece('BOTTLE_LINES', hoses, 'cable'));
    }
    if (supra && detail !== 'far') {
      const speakers = [];
      for (const x of [-0.43, 0.43]) {
        speakers.push(lathe([[0, 0.130], [0.010, 0.130], [0.014, 0.112],
          [0.010, 0.103], [0.006, 0.087], [-0.015, 0.037], [-0.008, 0]], 24)
          .map(p => [x + p[1], 0.48 + p[0], 1.34 + p[2]]));
      }
      out.push(piece('REAR_SPEAKERS', speakers, 'black'));
      const fins = [];
      for (let i = 0; i < 9; i++) {
        fins.push(block(0.43, 0.012, 0.006, 0, 0.522, 0.91 + i * 0.016, 0.002));
      }
      out.push(piece('AMPLIFIER', block(0.46, 0.045, 0.17, 0, 0.493, 0.976), 'glossBlack'),
        piece('AMPLIFIER_FINS', fins, 'alu'));
    }
    return out;
  }
  return { build({ detail = 'near' } = {}) {
    return [dashboard, steering, seats, cabin].flatMap(build => build(detail));
  } };
}

module.exports = interior;
