// Cast alloy wheels for the two street cars. Axle is x, outside is +x.
'use strict';
const S = require('../delorean/textures/shapes');
const T = require('../delorean/textures/sheet');
const { Shape, TAU, lerp, smooth } = S;
const pick = (detail, near, mid, far) => ({ near, mid, far })[detail];
const corners = [['LF', 1, 'front'], ['RF', -1, 'front'], ['LR', 1, 'rear'], ['RR', -1, 'rear']];
const band = (name, points, n) => S.lathe(points, n, { uv: (k, t) => T.wheelBand(name, t, k / (points.length - 1)) });
const spot = name => p => T.wheelSpot(name)(p[2], p[1]);
const spec = (w, supra, rear) => ({
  h: w.width / 2, F: w.rimRadius,
  face: w.width / 2 - (supra ? (rear ? .055 : .043) : .026)
});

// The Racing Hart wheel has straight, broad spokes and a stepped lip.
// The seven spokes on the Axis wheel curve into the rim close to its face.
function spoke(g, angle, count, detail) {
  const { F, face } = g;
  const rows = count === 5 ? [
    [.048,.031,.012,0],[.063,.03,.018,0],[.093,.024,.019,0],
    [F*.67,.021,.012,0],[F-.032,.023,.002,0],[F-.022,.028,0,0]
  ] : [
    [.048,.022,.008,0],[.065,.019,.012,0],[.097,.016,.012,.004],
    [F*.69,.014,.006,.007],[F-.023,.016,.003,.008],[F-.011,.021,0,.009]
  ];
  const section=[[-1,-.015],[-1,-.004],[-.87,0],[-.59,.002],[0,.0034],[.59,.002],[.87,0],[1,-.004],[1,-.015]];
  const used = detail === 'far' ? [rows[0], rows[2], rows[5]] : rows;
  return S.loft(used.map(([r, width, depth, sweep]) => section.map(([u, v]) => {
    const a = angle + (sweep + u * width) / r;
    return [face + depth + v, r * Math.cos(a), r * Math.sin(a)];
  })), { caps: true });
}

function rim(g, detail, count, blur = false) {
  const { h, F, face } = g, n = pick(detail, 96, 48, 24);
  const lip = count===5 ? [[h-.012,F+.003],[h-.006,F+.003],[h-.002,F],
    [h-.002,F-.006],[h-.006,F-.009],[h-.014,F-.012],[h-.017,F-.015],
    [face+.014,F-.016],[face+.011,F-.019],[face+.009,F-.025],[face-.003,F-.028]] :
    [[h-.012,F+.003],[h-.006,F+.003],[h-.003,F],[h-.004,F-.004],
      [h-.008,F-.007],[h-.014,F-.008],[face+.006,F-.01],[face-.004,F-.015]];
  const barrel = [[face - 0.003, F - 0.027], [-h + 0.026, F - 0.027],
    [-h + 0.011, F - 0.011], [-h + 0.005, F + 0.002], [-h + 0.013, F + 0.003]];
  const hub = [[face + 0.014, 0.059], [face + 0.019, 0.056], [face + 0.020, 0.050],
    [face + 0.020, 0.032], [face + 0.023, 0.029], [face + 0.024, 0.026], [face + 0.024, 0]];
  const faceUV = p => T.wheelFace(p[2] * 0.2 / F, p[1] * 0.2 / F);
  const parts = [['LIP', band('chrome', lip, n), 42, spot('chrome')],
    ['BARREL', S.lathe(barrel, n), 40, spot('iron')],
    ['HUB', S.lathe(hub, n).facing([1, 0, 0]), 50, faceUV]];
  if (blur) {
    const disc = [[face+.013,.057],[face+.008,F-(count===5?.028:.014)]];
    parts.push(['SPOKE_BLUR', S.lathe(disc, n).facing([1, 0, 0]), 45, faceUV]);
    return parts;
  }
  const spokes = new Shape();
  for (let i = 0; i < count; i++) spokes.add(spoke(g, TAU*i/count, count, detail));
  parts.push(['SPOKES', spokes, 38, faceUV]);
  if (detail !== 'far') {
    const bolts = new Shape(), seats = new Shape();
    for (let i = 0; i < 5; i++) {
      const a = TAU * i / 5 + Math.PI / 2, y = 0.044 * Math.cos(a), z = 0.044 * Math.sin(a);
      bolts.add(S.lathe([[face + 0.020, 0.007], [face + 0.027, 0.007], [face + 0.029, 0.005], [face + 0.029, 0]], 6).map(S.move(0, y, z)));
      seats.add(S.lathe([[face + 0.019, 0.010], [face + 0.021, 0.010], [face + 0.021, 0.007]], 16).map(S.move(0, y, z)));
    }
    parts.push(['NUTS', bolts, 34, spot('chrome')], ['SEATS', seats, 35, spot('dark')]);
    if(count===5) {
      const screws = new Shape(), sockets = new Shape();
      const number=detail==='near'?36:18;
      for(let i=0;i<number;i++) {
        const a=TAU*i/number, y=(F-.021)*Math.cos(a), z=(F-.021)*Math.sin(a);
        const at=S.move(0,y,z);
        sockets.add(S.lathe([[face+.011,.0054],[face+.012,.0054],[face+.012,0]],10).map(at));
        screws.add(S.lathe([[face+.012,.0038],[face+.015,.0038],[face+.016,.0025],[face+.016,0]],6).map(at));
      }
      parts.push(['RIM_POCKETS',sockets,30,spot('iron')],['RIM_BOLTS',screws,30,spot('chrome')]);
    }
    const capRing = S.lathe([[face + 0.0245, 0.025], [face + 0.025, 0.024], [face + 0.025, 0.021]], n);
    const centre = S.lathe([[face+.025,.021],[face+.026,.019],[face+.027,.008],[face+.027,0]],n);
    parts.push(['CAP_RING',capRing,40,spot('dark')],['CAP_FACE',centre,42,count===5?spot('chrome'):spot('dark')]);
    const mark = new Shape();
    for (let i=0;i<3;i++) {
      const a=TAU*i/3;
      mark.add(S.plate([[-.009,0],[.003,.002],[.015,0],[.003,-.002]],.001,{
        place:([u,v,d])=>[face+.028+d,u*Math.cos(a)-v*Math.sin(a),u*Math.sin(a)+v*Math.cos(a)]
      }));
    }
    parts.push(['CAP_MARK',mark,32,count===5?spot('iron'):spot('cream')]);
    const valve = S.lathe([[0, 0.005], [0.008, 0.004], [0.021, 0.004], [0.024, 0.005], [0.024, 0]], 10)
      .map(S.chain(S.turn('z', -18), S.move(h - 0.021, F - 0.020, 0), S.turn('x', 130)));
    parts.push(['VALVE', valve, 40, spot('iron')]);
  }
  return parts;
}

// Sheet layout matches the DeLorean wheel and tyre materials. The blurred
// face uses the angular average of the cast spokes at each radius.
const blank = (w, h) => ({ w, h, px: Buffer.alloc(w * h * 4) });
const byte = v => Math.max(0, Math.min(255, Math.round(v)));
function put(im, x, y, rgb, a = 255) {
  const k = (y * im.w + x) * 4;
  im.px[k] = byte(rgb[0]); im.px[k + 1] = byte(rgb[1]); im.px[k + 2] = byte(rgb[2]); im.px[k + 3] = byte(a);
}
const grain = (x, y) => {
  let h = Math.imul(x + 19, 374761393) ^ Math.imul(y + 71, 668265263);
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return ((h ^ h >>> 16) >>> 0) / 4294967295;
};
function wheelSheet(supra) {
  const maps = Object.fromEntries(['diff', 'spec', 'nmp', 'blurDiff', 'blurSpec'].map(k => [k, blank(2048, 1024)]));
  const count = supra ? 5 : 7;
  for (let y = 0; y < 1024; y++) for (let x = 0; x < 2048; x++) {
    let diffuse, spec, shine, blurred, blurSpec;
    if (x < 1024) {
      const dx = (x + 0.5 - 512) / 505, dy = (y + 0.5 - 512) / 505;
      const r = Math.hypot(dx, dy), angle = Math.atan2(dy, dx);
      const turned = 0.55 * Math.sin(r * 1880) + 0.45 * Math.sin(r * 640 + Math.sin(r * 97));
      const k = 1 + 0.045 * turned + 0.025 * (grain(x, y) - 0.5);
      diffuse = [107, 110, 115].map(v => v * k); spec = [186, 188, 193].map(v => v * k); shine = 184;
      const spoke = r > 0.27 && r < 0.91 ? 0.5 + 0.5 * Math.cos(count * angle * 2) * 0.04 : 0.5;
      blurred = diffuse.map(v => v * (0.87 + 0.16 * spoke));
      blurSpec = spec.map(v => v * (0.88 + 0.16 * spoke));
    } else {
      const i = y < 512 ? Math.floor(y / 128) : 4 + Math.floor((y - 512) / 256) * 4 + Math.floor((x - 1024) / 256);
      const names = y < 512 ? T.WHEEL.bands : T.WHEEL.squares;
      const [d, s, g] = T.PLAIN[names[y < 512 ? i : i - 4]];
      const brushed = 1 + (y < 512 ? 0.025 * Math.sin(y * 1.7) : 0.01 * (grain(x, y) - 0.5));
      diffuse = d.map(v => v * brushed); spec = s; shine = g; blurred = diffuse; blurSpec = spec;
    }
    put(maps.diff, x, y, diffuse); put(maps.spec, x, y, spec, shine); put(maps.nmp, x, y, [128, 128, 0]);
    put(maps.blurDiff, x, y, blurred); put(maps.blurSpec, x, y, blurSpec, shine);
  }
  return maps;
}

// Raised lettering is laid around the sidewall in the same mould as the ribs.
const glyph = {
  A: [14, 17, 17, 31, 17, 17, 17], D: [30, 17, 17, 17, 17, 17, 30],
  I: [31, 4, 4, 4, 4, 4, 31], L: [16, 16, 16, 16, 16, 16, 31],
  R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30],
  P: [30, 17, 17, 30, 16, 16, 16], O: [14, 17, 17, 17, 17, 17, 14],
  T: [31, 4, 4, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
  1: [4, 12, 4, 4, 4, 4, 14], 8: [14, 17, 17, 14, 17, 17, 14],
};
function tyreSheet(supra) {
  const N = 1024, diff = blank(N, N), spec = blank(N, N), nmp = blank(N, N), height = new Float32Array(N * N);
  const words = ['RADIAL SPORT', supra ? 'ZR 19' : 'ZR 18'];
  // Nineteen uses a compact size mark in the Supra's original wheel set.
  glyph['9'] = [14, 17, 17, 15, 1, 1, 14];
  function lettering(r, angle) {
    for (let i = 0; i < words.length; i++) {
      const word = words[i], centre = i ? Math.PI / 2 : -Math.PI / 2, radius = 0.434;
      const pitch = 0.048, position = (angle - centre + Math.PI * 3) % TAU - Math.PI;
      const c = position / pitch + word.length / 2, index = Math.floor(c), col = Math.floor((c - index) * 6);
      const row = Math.floor((radius + 0.009 - r) / 0.018 * 7);
      if (index < 0 || index >= word.length || col > 4 || row < 0 || row > 6) continue;
      const bits = glyph[word[index]];
      if (bits && (bits[row] & (1 << (4 - col)))) return 1;
    }
    return 0;
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = x + 0.5 - N / 2, dy = y + 0.5 - N / 2, r = Math.hypot(dx, dy) / N, angle = Math.atan2(dy, dx);
    const rib = r > 0.470 && r < 0.486 && (angle / TAU * 180 % 1 + 1) % 1 < 0.42 ? 0.5 : 0;
    const rings = [0.384, 0.396, 0.459, 0.466].reduce((v, q) => Math.max(v, 0.65 * (1 - smooth(0.0005, 0.0017, Math.abs(r - q)))), 0);
    height[y * N + x] = Math.max(rib, rings, lettering(r, angle) * 0.7);
  }
  const at = (x, y) => height[Math.max(0, Math.min(N - 1, y)) * N + Math.max(0, Math.min(N - 1, x))];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const h = at(x, y), v = 20 + 3 * grain(x, y) + 9 * h;
    put(diff, x, y, [v, v, v + 1]); put(spec, x, y, [25 + 10 * h, 25 + 10 * h, 26 + 10 * h], 33);
    put(nmp, x, y, [128 - 48 * (at(x + 1, y) - at(x - 1, y)), 128 - 48 * (at(x, y + 1) - at(x, y - 1)), 0]);
  }
  return { diff, spec, nmp };
}
function textures(supra) { return { wheel: wheelSheet(supra), tyre: tyreSheet(supra) }; }
module.exports = { wheels, textures };

function tyre(w, rear, detail) {
  const R = w.radius, h = w.width / 2, F = w.rimRadius, H = R - F, n = pick(detail, 80, 40, 18);
  const wall = S.curve([[h - 0.016, R - 0.010], [h - 0.007, R - 0.020], [h, R - H * 0.34],
    [h + 0.001, R - H * 0.52], [h - 0.001, R - H * 0.71], [h - 0.005, R - H * 0.87], [h - 0.014, F + 0.002]], 3);
  const run = [[0, R]], grooves = rear ? [0.023, 0.058] : [0.018, 0.047];
  if (detail !== 'far') for (const x of grooves) {
    const r = R - 0.0015 * (x / (h - 0.025)) ** 2;
    run.push([x - 0.0038, r], [x - 0.0025, r - 0.0045], [x + 0.0025, r - 0.0045], [x + 0.0038, r]);
  }
  run.push([h - 0.031, R - 0.002], [h - 0.022, R - 0.005], wall[0]);
  const reverse = a => a.map(([x, r]) => [-x, r]).reverse();
  const outer = detail === 'near' ? wall : wall.filter((_, i) => i % (detail === 'mid' ? 3 : 9) === 0);
  const low = wall.at(-1)[1], high = wall[0][1];
  const map = (lo, hi) => p => {
    const r = Math.hypot(p[1], p[2]) || 1e-6, k = (0.375 + 0.115 * (r - lo) / (hi - lo)) / r;
    return [0.5 + (p[0] < 0 ? -1 : 1) * k * p[2], 0.5 - k * p[1]];
  };
  const inner = detail === 'near' ? wall.filter((_, i) => i % 3 === 0) : [wall[0], wall[9], wall.at(-1)];
  const sliver = new Shape().tri([-0.02, 0.012, 0], [-0.02, 0.016, 0.0005], [-0.02, 0.016, -0.0005]).facing([-1, 0, 0]);
  return [['TREAD', S.lathe([...reverse(run.slice(1)), ...run], n), 40, p => [Math.atan2(p[2], p[1]) / TAU, p[0]], 'tread'],
    ['WALL', S.lathe(outer, n), 40, map(low, high), 'tyre'],
    ['WALL_INNER', new Shape().add(S.lathe(reverse(inner), n), sliver), 40, map(0.012, high), 'tyre']];
}

function brake(g, detail) {
  const x = g.face - 0.054, R = g.F * 0.73, n = pick(detail, 72, 36, 16);
  const faceUV = T.picture('discFace', p => [0.5 + p[2] / (2 * R), 0.5 - p[1] / (2 * R)]);
  const disc = S.lathe([[x - 0.008, 0.05], [x - 0.008, R - 0.001], [x - 0.006, R], [x + 0.006, R], [x + 0.008, R - 0.002], [x + 0.008, R * 0.48]], n);
  const parts = [['DISC', disc, 38, faceUV, 'metal']];
  if (detail === 'far') return parts;
  const hat = S.lathe([[x + 0.008, R * 0.48], [x + 0.020, R * 0.46], [x + 0.022, 0.035], [x + 0.022, 0]], n);
  const shield = S.lathe([[x - 0.018, R * 1.02], [x - 0.021, R * 0.94], [x - 0.021, 0]], n);
  parts.push(['HAT', hat, 42, T.spot('iron'), 'metal'], ['SHIELD', shield, 40, T.spot('dark'), 'metal']);
  if (detail === 'near') {
    const holes = new Shape();
    for (let i = 0; i < 24; i++) for (const f of [0.73, 0.89]) {
      const a = TAU * (i + (f === 0.73 ? 0.28 : 0)) / 24, y = R * f * Math.cos(a), z = R * f * Math.sin(a);
      holes.add(S.lathe([[x + 0.0084, 0.0028], [x + 0.0084, 0]], 8).facing([1, 0, 0]).map(S.move(0, y, z)));
    }
    parts.push(['DRILLING', holes, 30, T.spot('dark'), 'metal']);
  }
  return parts;
}

function wheels(supra) {
  const count = supra ? 5 : 7;
  function assemble(stance, slot, detail, list) {
    const made = Object.fromEntries(['front', 'rear'].map(k => {
      const g = spec(stance[k],supra,k==='rear');
      return [k, list(g, stance[k], k === 'rear').map(([label, shape, crease, uv, material = 'wheel']) => {
        const p = S.part(label, material, shape, { crease, uv });
        if (material === 'wheel') {
          const colours = new Uint8Array(p.positions.length / 3 * 4);
          for (let i = 0; i < p.positions.length; i += 3) {
            const shade = /BARREL/.test(label) ? 0.42 : 0.72 + 0.28 * smooth(g.face - 0.02, g.h, p.positions[i]);
            const v = Math.round(146 * shade);
            colours.set([v, v, v, 255], i / 3 * 4);
          }
          p.streams = { colour: colours };
        }
        return p;
      })];
    }));
    return corners.flatMap(([id, dir, k]) => made[k].map(p => {
      const s = (typeof slot === 'function' ? slot(p.name) : slot).replace('xx', id);
      const q = { ...p, name: `${s}_${p.name}`, slot: s, parent: `wheel_${id}` };
      if (dir > 0) return q;
      const flip = a => a.map((v, i) => i % 3 ? v : -v), indices = p.indices.slice();
      for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
      return { ...q, positions: flip(p.positions), normals: flip(p.normals), indices };
    }));
  }
  const build = ({ stance, detail = 'near' }) => assemble(stance, n => /^(TREAD|WALL)/.test(n) ? 'TIRE_xx' : 'WHEEL_xx', detail,
    (g, w, rear) => [...rim(g, detail, count), ...tyre(w, rear, detail)]);
  const buildBlur = ({ stance, detail = 'near' }) => assemble(stance, 'WHEEL_xx_BLUR', detail, g => rim(g, detail, count, true)).map(p => ({ ...p, blur: true }));
  const buildBrakes = ({ stance, detail = 'near' }) => assemble(stance, 'DISC_xx', detail, g => brake(g, detail));
  const tyreSkin = (...args) => require('../f40/parts/wheels').tyreSkin(...args);
  return { build, buildBlur, buildBrakes, tyreSkin, spec };
}
