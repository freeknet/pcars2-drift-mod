// Draws the tyre smoke of a sliding car without the game, so that numbers can be compared before a test drive.
//   node --no-warnings --experimental-ffi visuals/fx/preview.js --out <folder> [--stock] [--times 0.5,1.5,3,6] [--speed 14] [--slip 12] [--cams chase,side,top]
// It plays our recipe (or the stock files with --stock) for both rear wheels of a car on a circle of 16 m. Writes <cam>.png: the times side by side.
// Only a sketch: light, size on the screen and the exact moment of birth differ in the game. What it is good for: how much, how big, how long, how even.
'use strict';
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), { parseArgs } = require('node:util');
const { open } = require('../../tools/bff.js'), dds = require('../../kit/f40/wheel-material/dds.js'), B = require('./build.js');

// ---------- the particle file ----------
const NUM = s => s.trim().split(/\s+/).map(Number);
function parse(text) {
  const h = text.replace(/<!--[\s\S]*?-->/g, ''), block = n => (new RegExp(`<${n}>([\\s\\S]*?)</${n}>`).exec(h) || [])[1] || '';
  const attrs = t => Object.fromEntries([...t.matchAll(/([\w]+)\s*=\s*"([^"]*)"/g)].map(m => [m[1], m[2]])), tag = (s, n, i = 0) => { const m = [...s.matchAll(new RegExp(`<${n}(?=[\\s/>])[^>]*>`, 'g'))][i]; return m ? attrs(m[0]) : null; };
  const em = block('EMITTERPARAMS'), p = block('PARTICLEPARAMS'), env = {}, sc = {};
  for (const m of h.matchAll(/<ENVELOPE\s+Name\s*=\s*"([^"]+)">([\s\S]*?)<\/ENVELOPE>/g)) env[m[1]] = [...m[2].matchAll(/<KNOT[^>]*>/g)].map(k => { const a = attrs(k[0]); return [+a.Timestamp, NUM(a.Value)]; });
  for (const m of h.matchAll(/<PARAMSCALER\s+Name\s*=\s*"([^"]+)">([\s\S]*?)<\/PARAMSCALER>/g)) sc[m[1]] = { input: tag(m[2], 'INPUT').Factor, t: tag(m[2], 'THRESHOLDS'), s: tag(m[2], 'SCALE'), child: (tag(m[2], 'PARAMSCALER') || {}).Child };
  const V = block('VELOCITY'), Z = block('SIZE');
  return { max: +tag(h, 'MAXPARTICLES').Max, shape: tag(em, 'EMITTYPE').Mode, geom: tag(em, 'GEOM') || {}, at: NUM(tag(em, 'TRANSFORM').Position), freq: tag(em, 'EMITFREQ'), flags: tag(p, 'FLAGS'), life: tag(p, 'LIFE'), gravity: +tag(p, 'GRAVITY').Value, drag: tag(p, 'DRAG'),
    v: ['XAXIS', 'YAXIS', 'ZAXIS'].map(a => tag(V, a)), speed: tag(V, 'SPEED'), colour: tag(p, 'COLOUR'), size: ['WIDTH', 'HEIGHT', 'WIDTHSPEED', 'HEIGHTSPEED'].map(a => tag(Z, a)), angle: tag(block('ROTATION'), 'ANGLE'), spin: tag(block('ROTATION'), 'SPEED'), loop: tag(p, 'LOOPPERIOD'), loopEnv: (tag(p, 'LOOPFREQ') || {}).Envelope, env, sc, chase: /Flag="ChasecamOnly"/.test(h) };
}
const curve = (k, t, i = 0) => { if (!k) return 1; if (t <= k[0][0]) return k[0][1][i]; for (let n = 1; n < k.length; n++) if (t <= k[n][0]) { const f = (t - k[n - 1][0]) / (k[n][0] - k[n - 1][0]); return k[n - 1][1][i] * (1 - f) + k[n][1][i] * f; } return k.at(-1)[1][i]; };
const scaler = (sys, name, input) => { const s = sys.sc[name]; if (!s || /^null$/i.test(name)) return 1; const x = input[s.input] ?? 1, a = +s.t.Start, b = +s.t.End, f = b === a ? +(x > a) : Math.min(1, Math.max(0, (x - a) / (b - a))); return (+s.s.StartMul * (1 - f) + +s.s.EndMul * f) * (s.child ? scaler(sys, s.child, input) : 1); };

// ---------- the drive ----------
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32, between = (a, w = '') => { const v = +a.Min + (+a.Max - +a.Min) * rnd(); return /true/i.test(a.RandomSign || '') && rnd() < 0.5 ? -v : v; };
const R = 16, WIND = [0.5, 0, 0.25];
function car(t, speed) { const a = t * speed / R, x = R * Math.cos(a), z = R * Math.sin(a), dir = a + Math.PI / 2, nose = dir + 0.75; return { x, z, dir, nose, vx: speed * Math.cos(dir), vz: speed * Math.sin(dir) }; }
const place = (c, side, back, up) => { const f = [Math.cos(c.nose), Math.sin(c.nose)], r = [-f[1], f[0]]; return [c.x - f[0] * back + r[0] * side, up, c.z - f[1] * back + r[1] * side]; };
function play(sys, end, { speed, slip }) {
  const all = [], dt = 1 / 120;
  for (const side of [-0.8, 0.8]) {
    let list = [], due = 0, last = null;
    for (let t = 0; t < end; t += dt) {
      const c = car(t, speed), local = /true/i.test(sys.flags.LocalSpace || ''), input = { MiscFactor5: t, WheelSlippage: slip, EmitterSpeed: speed, CustomSpeed2: speed, CustomSpeed1: speed * Math.sin(0.75), CustomSpeed3: speed * Math.cos(0.75), MiscFactor2: side, MiscFactor1: 6, NumParticles: list.length, Timer: t };
      const spot = place(c, side + sys.at[0], 1.25 + sys.at[2], sys.at[1] + (sys.shape === 'POINT' ? 0.05 : 0)); due += dt * +sys.freq.Max; const gap = +sys.flags.MaxParticleSpacing || 0;
      if (last && gap && Math.hypot(spot[0] - last[0], spot[2] - last[2]) >= gap) due = Math.max(due, 1);
      for (; due >= 1; due--) {
        last = spot; if (list.length >= sys.max) list.shift();
        const g = sys.geom.Radius ? [0, 0, 0].map(() => (rnd() * 2 - 1) * +sys.geom.Radius * 0.7) : [0, 0, 0]; let v = sys.v.map((a, i) => between(a) * (i === 0 ? scaler(sys, a.ParamScaler, input) : scaler(sys, a.ParamScaler, input)));
        if (/true/i.test(sys.speed.Override)) { const n = Math.hypot(...v) || 1, s = between(sys.speed); v = v.map(x => x / n * s); }
        const k = +sys.flags.ApplyEmitterVelocity || 0; if (local) v = [0, v[1], 0]; else { v[0] += k * c.vx; v[2] += k * c.vz; }
        const c4 = NUM(sys.colour.Min), d4 = NUM(sys.colour.Max), f = rnd(), sz = scaler(sys, sys.size[0].ParamScaler, input);
        list.push({ p: spot.map((x, i) => x + g[i]), side, local, v, age: 0, life: between(sys.life) * scaler(sys, sys.life.ParamScaler, input), w: between(sys.size[0]) * sz, h: between(sys.size[1]) * sz, ws: between(sys.size[2]), hs: between(sys.size[3]), rgb: c4.slice(0, 3), a: (c4[3] + (d4[3] - c4[3]) * f) * scaler(sys, sys.colour.ParamScalerA, input), turn: between(sys.angle) * Math.PI / 180, spin: between(sys.spin) * Math.PI / 180, frame: rnd(), rate: 1 / between(sys.loop) });
      }
      for (const q of list) {
        q.age += dt; const u = q.age / q.life; if (u >= 1) continue; const sp = Math.hypot(...q.v), slow = sp > 1e-4 ? Math.max(0, 1 - dt * (+sys.drag.Quadratic * sp + +sys.drag.Linear + +sys.drag.Constant / sp)) : 1;
        for (let i = 0; i < 3; i++) { q.v[i] *= slow; q.p[i] += (q.v[i] + (q.local ? 0 : WIND[i] * Math.min(1, q.age))) * dt; } q.v[1] -= sys.gravity * 9.81 * dt; if (q.local) { const s = place(c, side, 1.25, 0.1); q.p[0] = s[0]; q.p[2] = s[2]; }
        q.w += q.ws * curve(sys.env[sys.size[2].Envelope], u) * dt; q.h += q.hs * curve(sys.env[sys.size[3].Envelope], u) * dt; q.turn += q.spin * dt; q.frame += q.rate * curve(sys.env[sys.loopEnv], u) * dt; q.now = q.a * curve(sys.env[sys.colour.Envelope], u, 3); q.tint = q.rgb.map((x, i) => x * curve(sys.env[sys.colour.Envelope], u, i));
      }
      list = list.filter(q => q.age < q.life);
    }
    all.push(...list);
  }
  return all;
}

// ---------- the picture ----------
const W = 640, H = 400;
function view(cam, t, speed) {
  const c = car(t, speed), eye = cam === 'top' ? [c.x - 4, 16, c.z - 9] : cam === 'side' ? [c.x + 11, 1.3, c.z + 6] : [c.x - Math.cos(c.dir) * 7.5, 2.1, c.z - Math.sin(c.dir) * 7.5], to = [c.x - (cam === 'chase' ? 0 : Math.cos(c.dir) * 2.5), 0.8, c.z - (cam === 'chase' ? 0 : Math.sin(c.dir) * 2.5)];
  let f = to.map((x, i) => x - eye[i]); const n = Math.hypot(...f); f = f.map(x => x / n); const r = [-f[2], 0, f[0]], m = Math.hypot(r[0], r[2]); r[0] /= m; r[2] /= m; const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]; if (u[1] < 0) u.forEach((x, i) => u[i] = -x);
  return { eye, f, r, u, k: W * 0.8, c };
}
const at = (V, p) => { const d = p.map((x, i) => x - V.eye[i]), z = d[0] * V.f[0] + d[1] * V.f[1] + d[2] * V.f[2]; return [W / 2 + V.k * (d[0] * V.r[0] + d[2] * V.r[2]) / z, H / 2 - V.k * (d[0] * V.u[0] + d[1] * V.u[1] + d[2] * V.u[2]) / z, z]; };
function ground(V) {
  const px = new Float32Array(W * H * 3), depth = new Float32Array(W * H).fill(1e9), co = Math.cos(V.c.nose), si = Math.sin(V.c.nose);
  const boxes = [[-2.2, 2.2, 0.18, 0.75, -0.95, 0.95, [150, 22, 20]], [-1.3, 0.7, 0.75, 1.22, -0.7, 0.7, [26, 28, 32]], ...[-1.25, 1.25].flatMap(a => [-0.85, 0.85].map(s => [a - 0.32, a + 0.32, 0, 0.64, s - 0.14, s + 0.14, [16, 16, 17]]))];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = (x - W / 2) / V.k, b = (H / 2 - y) / V.k, d = [0, 1, 2].map(i => V.f[i] + a * V.r[i] + b * V.u[i]), i = y * W + x; let c = d[1] > 0.16 ? [150, 176, 196] : d[1] > 0 ? [38 + 14 * Math.sin(x * 0.7) * Math.sin(x * 0.13 + y), 50, 34] : null;
    if (!c) { const z = -V.eye[1] / d[1], X = V.eye[0] + d[0] * z, Z = V.eye[2] + d[2] * z, g = 78 + 9 * Math.sin(X * 91.7 + Z * 47.3) * Math.sin(Z * 83.1 - X * 13.9); c = [g, g * 0.97, g * 0.93]; depth[i] = z; }
    const o = [(V.eye[0] - V.c.x) * co + (V.eye[2] - V.c.z) * si, V.eye[1], -(V.eye[0] - V.c.x) * si + (V.eye[2] - V.c.z) * co], q = [d[0] * co + d[2] * si, d[1], -d[0] * si + d[2] * co];
    for (const [x0, x1, y0, y1, z0, z1, col] of boxes) { let n = 0, m = 1e9, ax = 0; [[x0, x1], [y0, y1], [z0, z1]].forEach(([l, h], k) => { let s = (l - o[k]) / q[k], e = (h - o[k]) / q[k]; if (s > e) [s, e] = [e, s]; if (s > n) { n = s; ax = k; } m = Math.min(m, e); }); if (n < m && n > 0 && n < depth[i]) { depth[i] = n; c = col.map(v => v * [0.8, 1.25, 0.95][ax]); } }
    px.set(c, i * 3);
  }
  return { px, depth };
}
function smoke(scene, V, list, tex) {
  const N = 8, F = tex.w / N, order = list.filter(q => q.now > 0.003).map(q => [q, at(V, q.p)]).filter(([, s]) => s[2] > 0.6).sort((a, b) => b[1][2] - a[1][2]);
  for (const [q, [sx, sy, z]] of order) {
    const hw = V.k * q.w / z / 2, hh = V.k * q.h / z / 2, fr = ((q.frame % 1) + 1) % 1 * 64, f0 = Math.floor(fr) % 64, f1 = (f0 + 1) % 64, mix = fr - Math.floor(fr), co = Math.cos(q.turn), si = Math.sin(q.turn);
    for (let y = Math.max(0, Math.ceil(sy - hh)); y < Math.min(H, sy + hh); y++) for (let x = Math.max(0, Math.ceil(sx - hw)); x < Math.min(W, sx + hw); x++) {
      const i = y * W + x, room = scene.depth[i] - z; if (room < -0.3) continue; const a0 = (x - sx) / hw, b0 = (y - sy) / hh, a = a0 * co - b0 * si, b = a0 * si + b0 * co; if (Math.abs(a) >= 1 || Math.abs(b) >= 1) continue;
      const U = Math.min(F - 1, (a + 1) / 2 * F | 0), Y = Math.min(F - 1, (b + 1) / 2 * F | 0), p0 = 4 * (((f0 >> 3) * F + Y) * tex.w + (f0 & 7) * F + U), p1 = 4 * (((f1 >> 3) * F + Y) * tex.w + (f1 & 7) * F + U), t = tex.px;
      const A = Math.min(1, (t[p0 + 3] * (1 - mix) + t[p1 + 3] * mix) / 255 * q.now) * Math.min(1, (room + 0.3) / 0.6); if (A < 0.002) continue;
      for (let k = 0; k < 3; k++) { const c = (t[p0 + k] * (1 - mix) + t[p1 + k] * mix) * q.tint[k] * 1.12; scene.px[3 * i + k] += (c - scene.px[3 * i + k]) * A; }
    }
  }
  return order.length;
}
function png(w, h, rgb) { const raw = Buffer.alloc(h * (w * 3 + 1)); for (let y = 0; y < h; y++) rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4); d.copy(b, 8); b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + d.length)), 8 + d.length); return b; }, i = Buffer.alloc(13); i.writeUInt32BE(w, 0); i.writeUInt32BE(h, 4); i[8] = 8; i[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', i), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]); }

function main() {
  const text = { type: 'string' }, { values: v } = parseArgs({ options: { out: text, stock: { type: 'boolean' }, times: { ...text, default: '0.5,1.5,3,6' }, speed: { ...text, default: '14' }, slip: { ...text, default: '12' }, cams: { ...text, default: 'chase,side' } } });
  if (!v.out) throw new Error('--out <folder>'); fs.mkdirSync(v.out, { recursive: true });
  const a = open('Pakfiles/IGPHASEFX.bff'), stock = n => Buffer.from(a.read(a.entries.find(e => e.name.toLowerCase() === 'effects\\particles\\' + n))), mine = v.stock ? [] : B.files(false), find = n => mine.find(f => f.name.toLowerCase() === 'effects\\particles\\' + n)?.data ?? stock(n);
  const names = v.stock ? ['tyre_smoke_cloud', 'tyre_smoke_local'] : require('./recipe.js').preview ?? ['tyre_smoke_cloud', 'tyre_smoke_local'], systems = names.map(n => [n, parse(find(`systems\\${n}.psx`).toString('latin1'))]);
  const own = !v.stock && Object.keys(require('./recipe.js').textures).find(n => /anim/i.test(n)); let tex = dds.read(find('textures\\' + (own || 'tyresmokeanim.dds').toLowerCase()), own ? 2 : 0); a.close();
  const times = v.times.split(',').map(Number), cams = v.cams.split(','), sheets = Object.fromEntries(cams.map(c => [c, Buffer.alloc(W * times.length * H * 3)]));
  times.forEach((t, n) => {
    seed = 7; const o = { speed: +v.speed, slip: +v.slip }, lists = systems.map(([name, s]) => [name, s, play(s, t, o)]);
    for (const cam of cams) { const V = view(cam, t, o.speed), scene = ground(V); let shown = 0; for (const [, s, l] of lists) if (!s.chase || cam === 'chase') shown += smoke(scene, V, l, tex); for (let y = 0; y < H; y++) for (let x = 0; x < W * 3; x++) sheets[cam][(y * W * times.length + n * W) * 3 + x] = Math.max(0, Math.min(255, scene.px[y * W * 3 + x])); if (cam === cams[0]) console.log(`${t} s: ` + lists.map(([n, , l]) => `${n} ${l.length}`).join(', ')); }
  });
  for (const cam of cams) { const f = path.join(v.out, (v.stock ? 'stock-' : 'ours-') + cam + '.png'); fs.writeFileSync(f, png(W * times.length, H, sheets[cam])); console.log(f); }
}
if (require.main === module) try { main(); } catch (e) { console.error(e.stack); process.exitCode = 1; }
