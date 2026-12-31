'use strict';
const S = require('../delorean/textures/shapes');
const L = require('../boss/letters');
const { TAU, range, lathe, move, turn, smooth, clamp, lerp } = S;
const corners = [['LF', 1, 'front'], ['RF', -1, 'front'], ['LR', 1, 'rear'], ['RR', -1, 'rear']];
const pick = (detail, near, mid, far) => ({ near, mid, far })[detail];
const tyreSkin = require('../f40/parts/wheels').tyreSkin;

// The lower strip holds the turned finishes. The square above it also holds
// the partly transparent face used when the spokes run into one another.
const bands = ['polish', 'black', 'steel', 'disc', 'edge', 'rubber'];
const finish = name => ([x, y, z]) => [
  .5 + .42 * clamp((z + .4 * x) / .38, -1, 1),
  (1536 + 84 * bands.indexOf(name) + 42 + 30 * clamp((y + .25 * x) / .38, -1, 1)) / 2048
];
const face = ([, y, z]) => [(768 + z * 2400) / 2048, (768 - y * 2400) / 2048];
const polar = (x, r, a) => [x, r * Math.cos(a), r * Math.sin(a)];
const ring = (count, radius, make, phase = 0) => range(count, i =>
  make(i).map(S.chain(move(0, radius, 0), turn('x', phase + i * 360 / count))));
const reverse = profile => profile.map(([x, r]) => [-x, r]).reverse();

function tyre(w, centre, half, detail, show, put) {
  const n = pick(detail, 112, 60, 24), R = w.radius, F = w.rimRadius + .013;
  const h = half, H = R - F, at = move(centre, 0, 0);
  const wall = [
    [h - .022, F - .017], [h - .013, F - .008], [h - .011, F + .004], [h - .004, F + .009],
    [h - .006, F + .014], [h - .004, F + .022], [h, F + .39 * H],
    [h - .001, F + .60 * H], [h - .004, R - .026], [h - .009, R - .014],
    [h - .016, R - .007]
  ];
  const side = pick(detail, wall, [0, 2, 3, 5, 6, 8, 10].map(i => wall[i]), [0, 2, 6, 10].map(i => wall[i]));
  const crown = pick(detail, [[h - .027, R - .003], [h - .044, R - .0015]], [[h - .034, R - .002]], []);
  const tread = [wall.at(-1), ...crown].reverse();
  const grooves = range(3, i => {
    const x = (i - 1) * h * .52;
    const top = R - .001 * Math.abs(i - 1);
    return [[x - .006, top], [x - .003, top - .006], [x + .003, top - .006], [x + .006, top]];
  }).flat();
  const run = [...reverse(tread), ...(detail === 'near' ? grooves : [[0, R]]), ...tread];
  const low = wall[0][1], high = wall.at(-1)[1];
  const map = lo => ([x, y, z]) => {
    const r = Math.hypot(y, z), k = (.375 + .115 * (r - lo) / (high - lo)) / r;
    return [.5 + Math.sign(x) * k * z, .5 - k * y];
  };
  put('TREAD', lathe(run, n, { place: at }), 'tread', p => [Math.atan2(p[2], p[1]) / TAU, p[0]], 48);
  if (show) put('WALL', lathe(side, n, { place: at }).flip(), 'tyre', map(low), 52);
  // The game scales each wall to its own radius. A small face hidden in the
  // hub keeps the lettering off the walls between the two tyres.
  const plain = new S.Shape().add(lathe(reverse(side), n, { place: at }).flip());
  if (!show) plain.add(lathe(side, n, { place: at }).flip());
  plain.tri([0, .01, 0], [0, .014, .001], [0, .014, -.001]);
  put('INNER_WALL', plain, 'tyre', map(.01), 52);
}

function barrel(w, centre, half, detail, put) {
  const F = w.rimRadius, h = half - .008, n = pick(detail, 100, 50, 20);
  const edge = pick(detail,
    [[h - .012, F - .004], [h - .009, F + .011], [h - .005, F + .015],
      [h, F + .015], [h + .002, F + .012], [h + .002, F + .005], [h - .002, F]],
    [[h - .012, F - .004], [h - .006, F + .015], [h + .002, F + .012], [h - .002, F]],
    [[h - .009, F + .008], [h, F + .015], [h - .002, F]]);
  const wall = F - .019;
  const well = pick(detail, [[h - .012, F - .008], [h - .025, F - .012], [h - .029, wall]],
    [[h - .024, wall]], [[h - .024, wall]]);
  const profile = [...reverse(edge), ...reverse(well), ...well, ...edge];
  const outside = [[h - .012, F + .004], [0, F - .005], [-h + .012, F + .004]];
  const barrel = lathe([...profile, ...outside, profile[0]], n, { place: move(centre, 0, 0) }).solid();
  put('LIP', barrel, 'wheel', finish('polish'), 42);
}

function centre(w, dual, detail, blur, put) {
  const n = pick(detail, 100, 50, 20), near = detail === 'near', far = detail === 'far';
  const lip = w.width / 2 - .008, foot = lip - (dual ? .16 : .034);
  const hub = dual ? foot - .047 : foot + .072;
  const outer = w.rimRadius - .016, inner = .145;
  const xAt = r => lerp(hub, foot, smooth(inner, outer, r));
  const spun = (name, profile, tone, steps = n, crease = 36) =>
    put(name, lathe(profile, steps), 'wheel', finish(tone), crease);
  const disc = dual ? -.252 : -.065;
  const back = dual ? -.028 : .025;
  const bowl = far ? [[back, .078], [back, .135], [hub, .15], [hub, .075]] :
    [[back, .074], [back, .136], [hub - .013, .15], [hub - .004, .154],
      [hub, .149], [hub, .133], [hub - .006, .127], [hub - .006, .078]];
  spun('HUB', bowl, 'black');
  if (!dual) spun('HUB_BACK', [[back - .004, .071], [back, .133], [back + .009, .135]], 'steel', pick(detail, 48, 24, 12));
  if (!far) {
    spun('HUB_RING', [[hub - .005, .137], [hub + .003, .135], [hub + .004, .129]], 'polish');
    spun('BEAD', [[foot - .015, outer], [foot + .005, outer], [foot + .009, outer - .005],
      [foot + .009, outer - .017], [foot + .003, outer - .021]], 'edge');
  }
  if (dual) {
    spun('INNER_DISH', [[disc + .018, .078], [-.183, .142], [-.165, outer],
      [-.137, outer], [-.138, .146], [back, .114], [back, .079]], 'steel', pick(detail, 50, 30, 16));
  }
  const cap = dual ? lip + .013 : hub + .034;
  const tip = cap + .088;
  const capProfile = far ? [[hub - .01, .079], [cap, .075], [tip, 0]] :
    [[hub - .01, .079], [hub + .009, .081], [hub + .013, .074], [cap - .017, .074],
      [cap - .011, .078], [cap, .078], [cap + .005, .073], [cap + .015, .058], [cap + .041, .035],
      [tip - .009, .013], [tip - .002, .006], [tip, 0]];
  spun('CAP', capProfile, 'polish', pick(detail, 72, 32, 16), 42);
  if (!far) {
    spun('CAP_SEAL', [[cap - .018, .073], [cap - .017, .077], [cap - .014, .077], [cap - .013, .073]], 'black', n);
    spun('CAP_COLLAR', [[hub + .004, .080], [hub + .008, .085], [hub + .012, .084], [hub + .015, .074]], 'edge');
  }
  const seat = hub - .007;
  const point = dual ? lip + .021 : hub + .092;
  if (blur) {
    const cover = range(9, i => {
      const r = lerp(outer, inner, i / 8);
      return [xAt(r), r];
    });
    put('FAN', lathe(cover, n), 'wheel', face, 60, true);
    spun('LUG_BLUR', [[seat, .124], [point - .032, .119], [point, .103], [seat, .091]], 'edge');
    return;
  }

  // The edges of the windows are cast black. The mill cuts only the crown
  // of each spoke, leaving a narrow dark border around the polished face.
  const rows = pick(detail, [0, .08, .22, .43, .65, .84, .96, 1], [0, .25, .6, 1], [0, 1]);
  const spoke = rows.map(t => {
    const r = lerp(inner - .006, outer + .002, t);
    const x = xAt(r), width = .023 + .014 * t + .010 * (1 - t) ** 4 + .006 * t ** 5;
    const a = width / r, b = a - .006 / r;
    const edge = far ? [[x, -a], [x, a], [x - .019, a], [x - .019, -a]] :
      [[x, -b], [x, b], [x - .005, a], [x - .021, a + .012], [x - .021, -a - .012], [x - .005, -a]];
    return edge.map(([d, angle]) => polar(d, r, angle + .09 * t * (1 - t)));
  });
  const arms = new S.Shape(), pockets = new S.Shape();
  for (const arm of ring(10, 0, () => S.loft(spoke), 18)) {
    for (const tri of arm.t) {
      const target = tri.slice(0, 3).every(p => {
        const r = Math.hypot(p[1], p[2]);
        return Math.abs(p[0] - xAt(r)) < .001;
      }) ? arms : pockets;
      target.t.push(tri);
    }
  }
  put('FORGED', arms, 'wheel', face, 48);
  put('POCKETS', pockets, 'wheel', finish('black'), 28);
  const lug = far ? [[seat, .015], [point - .035, .015], [point, 0]] :
    [[seat, .017], [seat + .007, .017], [seat + .010, .014], [point - .059, .014],
      [point - .055, .016], [point - .051, .016], [point - .007, .004], [point, 0]];
  put('SPIKES', ring(10, .107, () => lathe(lug, far ? 5 : near ? 16 : 8)), 'wheel', finish('polish'), 36);
  if (!far) {
    put('HEX', ring(10, .107, () => lathe([[seat + .009, .017], [seat + .024, .017],
      [seat + .027, .014]], 6)), 'wheel', finish('edge'), 25);
    put('WASHERS', ring(10, .107, () => lathe([[seat, .021], [seat + .005, .021],
      [seat + .008, .016]], near ? 16 : 8)), 'wheel', finish('steel'));
  }
  if (near) {
    const capBolts = ring(10, .065, () => lathe([[cap + .006, .005], [cap + .017, .005], [cap + .017, 0]], 6), 18);
    put('CAP_BOLTS', capBolts, 'wheel', finish('black'));
    const recess = ring(10, .107, () => lathe([[seat - .002, .025], [seat + .004, .024],
      [seat + .006, .019]], 16));
    put('LUG_SEATS', recess, 'wheel', finish('edge'));
    const vents = ring(10, .264, () => lathe([[foot + .008, .006], [foot + .014, .006],
      [foot + .014, 0]], 8), 18);
    put('RIM_PINS', vents, 'wheel', finish('black'));
    const valve = lathe([[0, .009], [.005, .009], [.009, .005], [.034, .005],
      [.035, .006], [.046, .006], [.048, 0]], 12);
    put('VALVE', valve.map(S.chain(turn('z', -48), move(lip - .032, -outer, 0))), 'wheel', finish('steel'));
  }
}

function brake(dual, detail, put) {
  const x = dual ? -.252 : -.065, R = .193, n = pick(detail, 100, 48, 20);
  const near = detail === 'near', far = detail === 'far';
  const spun = (name, profile, tone) => put(name, lathe(profile, n), 'wheel', finish(tone), 30);
  const front = x + .017;
  const plate = far ? [[x - .017, .104], [x - .017, R], [front, R], [front, .104]] :
    [[x - .017, .104], [x - .017, R - .002], [x - .015, R], [x - .006, R],
      [x - .006, R - .022], [x + .006, R - .022], [x + .006, R], [front - .002, R],
      [front, R - .002], [front, .104]];
  const tracks = ([, y, z]) => [.5 + Math.atan2(z, y) / TAU, (1536 + 84 * 3 + 7 +
    70 * clamp((Math.hypot(y, z) - .104) / .089, 0, 1)) / 2048];
  put('ROTOR', lathe(plate, n), 'wheel', tracks, 32);
  spun('BELL', [[x - .019, .073], [front, .107], [front + .008, .096], [dual ? -.174 : .028, .076],
    [dual ? -.174 : .028, 0]], 'black');
  if (!far) {
    spun('SHIELD', [[x - .036, .04], [x - .036, .186], [x - .031, .19], [x - .028, .18], [x - .028, .04]], 'black');
    put('BOLTS', ring(10, .097, () => lathe([[front, .006], [front + .007, .006], [front + .007, 0]], 6)), 'wheel', finish('steel'));
  }
  if (near) {
    put('VANES', ring(36, R - .011, () => S.box(.014, .021, .0035).map(S.chain(turn('x', 22), move(x, 0, 0)))), 'wheel', finish('steel'));
    const holes = new S.Shape();
    for (const r of [.128, .153, .178]) {
      holes.add(ring(30, r, () => lathe([[front + .0035, .0035], [front + .0035, 0]], 8), (r - .128) * 150));
    }
    put('DRILLS', holes, 'wheel', finish('black'));
  }
}

module.exports = truck => {
  function make({ stance, detail = 'near' }, mode) {
    return corners.flatMap(([id, dir, end]) => {
      const w = stance[end], dual = end === 'rear' && truck.dims.dual;
      const out = new Map();
      const blur = mode === 'blur';
      const put = (name, shape, material, uv, crease = 34, alpha = false) => {
        const slot = (mode === 'disc' ? 'DISC_' : material === 'wheel' ? 'WHEEL_' : 'TIRE_') + id + (blur ? '_BLUR' : '');
        if (Array.isArray(shape)) shape = new S.Shape().add(shape);
        const read = dir < 0 && material === 'tyre' ? ([x, y, z]) => uv([x, y, -z]) : uv;
        const assembly = mode === 'disc' ? 'BRAKE' : material !== 'wheel' ? name :
          alpha ? 'FAN' : name.startsWith('LIP') ? name : 'CENTRE';
        const key = slot + '_' + assembly;
        const part = S.part(key, material, dir < 0 ? shape.map(S.mirror) : shape,
          { slot, parent: 'wheel_' + id, uv: read, crease, blur, alpha });
        const base = out.get(key);
        if (!base) {
          out.set(key, part);
          return;
        }
        const offset = base.positions.length / 3;
        for (const field of ['positions', 'normals', 'uvs']) base[field].push(...part[field]);
        for (const index of part.indices) base.indices.push(index + offset);
      };
      if (mode === 'disc' && truck.wheels?.style === 'forged17') require('./forged17').brake(dual, detail, put, finish);
      else if (mode === 'disc') brake(dual, detail, put);
      else {
        const half = dual ? (w.width - .03) / 4 : w.width / 2;
        for (const offset of dual ? [w.width / 2 - half, half - w.width / 2] : [0]) {
          const add = (name, ...args) => put(name + (offset < 0 ? '_IN' : ''), ...args);
          barrel(w, offset, half, detail, add);
          if (!blur) tyre(w, offset, half, detail, offset >= 0, add);
        }
        if (truck.wheels?.style === 'forged17') require('./forged17')(w, dual, detail, blur, put, finish, ring);
        else centre(w, dual, detail, blur, put);
      }
      for (const part of out.values()) {
        if (part.material === 'wheel') {
          const colour = new Uint8Array(part.positions.length / 3 * 4);
          for (let i = 0; i < colour.length; i += 4) {
            const v = Math.round(lerp(94, 158, smooth(-.12, .16, dir * part.positions[i / 4 * 3])));
            colour.set([v, v, v, 255], i);
          }
          part.streams = { colour };
        }
      }
      return [...out.values()];
    });
  }
  return { build: o => make(o, 'wheel'), buildBlur: o => make(o, 'blur'),
    buildBrakes: o => make(o, 'disc'), textures: () => textures(truck.wheels?.style === 'forged17'), tyreSkin };
};

const blank = n => ({ w: n, h: n, px: Buffer.alloc(n * n * 4) });
const byte = v => clamp(Math.round(v), 0, 255);
function pixel(im, i, value, alpha = 255, tint = 1) {
  const k = 4 * i;
  im.px[k] = byte(value * tint);
  im.px[k + 1] = byte(value * tint * 1.012);
  im.px[k + 2] = byte(value * tint * 1.035);
  im.px[k + 3] = byte(alpha);
}
function normal(im, i, dx, dy) {
  const k = i * 4;
  im.px[k] = byte(128 - dx);
  im.px[k + 1] = byte(128 - dy);
  im.px[k + 2] = im.px[k + 3] = 255;
}

function wheelSheet(plain) {
  const n = 2048, diff = blank(n), spec = blank(n), nmp = blank(n), blurDiff = blank(n), blurSpec = blank(n);
  const tones = [plain ? [76, 173, 195] : [48, 222, 245], [9, 48, 215], [61, 142, 164], [44, 101, 136], [38, 183, 221], [18, 33, 64]];
  for (let y = 0; y < n; y++) {
    const b = clamp(Math.floor((y - 1536) / 84), 0, 5);
    for (let x = 0; x < n; x++) {
      const i = y * n + x, r = Math.hypot(x - 767.5, y - 767.5) / 2400;
      const front = y < 1536;
      const [d, s, g] = tones[front ? 0 : b];
      const line = front ? r * 7400 : y * 1.47;
      const grain = 1 + .023 * Math.sin(line) + .011 * Math.cos(line * 1.67);
      const fan = Math.cos(10 * Math.atan2(x - 768, 768 - y));
      const cover = front ? 255 * clamp(.46 + .13 * fan + .35 * smooth(.25, .29, r), 0, 1) : 255;
      pixel(diff, i, d, 255, grain);
      pixel(spec, i, s, g, grain);
      pixel(blurDiff, i, d, cover, front ? .9 + .07 * fan : grain);
      pixel(blurSpec, i, s, front ? 130 : g);
      normal(nmp, i, 0, 2 * Math.sin(line));
    }
  }
  return { diff, spec, nmp, blurDiff, blurSpec };
}

// Lay the type on a strip first so the same letter outlines can follow the
// bead without stretching the ends of the word.
function tyreSheet(plain) {
  const n = 2048, diff = blank(n), spec = blank(n), nmp = blank(n);
  const ink = new Uint8Array(n * n), height = new Float32Array(n * n);
  function word(text, angle, size, radius, white) {
    const glyphs = L.text(text, { height: size, wide: 1.23, bold: 1.24, gap: .15 });
    for (const glyph of glyphs) {
      const { points, triangles } = L.cutFlat(glyph.outer, glyph.holes);
      const bends = points.map(([x, y]) => {
        const a = angle + (x - .17 * y) / radius;
        return [.5 * n + (radius + y) * Math.sin(a), .5 * n - (radius + y) * Math.cos(a)];
      });
      for (const tri of triangles) {
        const [a, b, c] = tri.map(j => bends[j]);
        const left = Math.floor(Math.min(a[0], b[0], c[0])), right = Math.ceil(Math.max(a[0], b[0], c[0]));
        const top = Math.floor(Math.min(a[1], b[1], c[1])), bottom = Math.ceil(Math.max(a[1], b[1], c[1]));
        for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
          const side = (p, q) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
          const u = side(a, b), v = side(b, c), w = side(c, a);
          if (Math.min(u, v, w) >= 0 || Math.max(u, v, w) <= 0) ink[y * n + x] = white ? 255 : 27;
        }
      }
    }
  }
  if (plain) word('LT235/80R17', .27, 40, 878, false);
  else {
    word('DRAGLINE HD', .27, 102, 878, true);
    word('DRAGLINE HD', Math.PI + .27, 102, 878, true);
  }
  word('RADIAL TUBELESS', 1.83, 28, 864, false);
  word('LOAD RANGE E', 4.97, 28, 864, false);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, r = Math.hypot(x - 1024, y - 1024), a = Math.atan2(y - 1024, x - 1024);
    const lip = Math.min(Math.abs(r - 790), Math.abs(r - 803), Math.abs(r - 812), Math.abs(r - 944), Math.abs(r - 953), Math.abs(r - 967));
    const rib = .5 + .5 * Math.sin(420 * a + .28 * r);
    const relief = Math.max(ink[i] ? 1 : 0, .6 * smooth(3, 0, lip), .24 * rib * smooth(819, 833, r) * smooth(942, 930, r));
    height[i] = relief;
    pixel(diff, i, ink[i] === 255 ? 236 : 23 + relief * 16 + smooth(968, 1010, r) * 10);
    pixel(spec, i, 33 + 12 * relief, 62);
  }
  for (let i = n; i < n * (n - 1); i++) normal(nmp, i, 58 * (height[i + 1] - height[i - 1]), 58 * (height[i + n] - height[i - n]));
  return { diff, spec, nmp };
}
function textures(plain) {
  return { wheel: wheelSheet(plain), tyre: tyreSheet(plain) };
}

