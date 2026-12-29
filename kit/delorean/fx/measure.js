// Finds out how the game's camera sees the DeLorean, for the numbers at the top of TimeJump.fx. Only needed when a new version of the game or another car body changes them.
//   node --no-warnings --experimental-ffi kit/delorean/fx/measure.js shot <folder>          game running, car on the road: a picture of the depth, and speed and slide angle at that moment
//   node --no-warnings --experimental-ffi kit/delorean/fx/measure.js fit <folder> [name]    lays our own mesh of the car into each picture and prints camera and position
// The effect shows the depth while key 0x8F is down (no keyboard has it), ReShade saves the screen. ffmpeg reads the picture.
'use strict';
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process'), { setTimeout: wait } = require('node:timers/promises');
const MOD = path.resolve(__dirname, '../../..'), SHOTS = path.join(MOD, '..', 'reshade-screenshots'), DEG = 180 / Math.PI;
const pictures = () => fs.existsSync(SHOTS) ? fs.readdirSync(SHOTS).filter(f => /\.png$/i.test(f)) : [];

async function shot(folder) {
  const T = require('../../../tools/telemetry'), { gameWindow, poster, sample } = require('./jump'), m = /"pCARS2[^"]*","(\d+)"/i.exec(execFileSync('tasklist', ['/FI', 'IMAGENAME eq pCARS2*', '/FO', 'CSV', '/NH'], { encoding: 'utf8' })); if (!m) throw new Error('the game is not running');
  const post = poster(gameWindow(+m[1])), before = new Set(pictures()), map = T.openMap('$pcars2$'), buf = Buffer.alloc(T.SIZE), read = () => { if (map) for (let i = 0; i < 50 && T.readFrame(map, buf, -1) !== 'ok'; i++); return map ? sample(buf) : null; };
  post(0x8F, true); await wait(120); const s = read(); post(44, true); await wait(60); post(44, false); await wait(250); post(0x8F, false); map?.close();
  for (let i = 0; i < 40; i++) { await wait(250); const fresh = pictures().filter(f => !before.has(f)); if (!fresh.length) continue; await wait(1500); fs.mkdirSync(folder, { recursive: true }); const n = Date.now().toString(36); let k = 0; for (const f of pictures().filter(f => !before.has(f))) { fs.copyFileSync(path.join(SHOTS, f), path.join(folder, `${n}-${k++}.png`)); fs.rmSync(path.join(SHOTS, f)); } fs.writeFileSync(path.join(folder, n + '.json'), JSON.stringify(s)); return console.log(n, k, 'pictures', s && `${(s.speed * 3.6).toFixed(0)} km/h, slide ${(s.slip * DEG).toFixed(1)}°`); }
  throw new Error('ReShade saved no picture');
}

function load(file) { // depth 0 to 1, or null when this is an ordinary picture
  const [w, h] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim().split(',').map(Number), b = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', file, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 28 });
  const d = new Float64Array(w * h); for (let i = 0; i < w * h; i++) d[i] = (b[3 * i] * 65536 + b[3 * i + 1] * 256 + b[3 * i + 2]) / 16777215;
  let jumps = 0; for (let i = 1; i < 4000; i++) { const at = Math.floor(h * 0.92) * w + Math.floor(w / 2) - 2000 + i; if (Math.abs(d[at] - d[at - 1]) > 0.004) jumps++; } return jumps > 400 ? null : { w, h, d };
}
const CELL = 0.03, LOW = [-1.8, -0.3, -3.0], N = [120, 74, 200]; // the box round the car, in car axes of the effect: x right, y up from the road, z forward
function field() { // distance to the nearest point of the car, on a grid
  const B = require('../build-body.js'), list = B.modules(false), pts = []; let ground = 9; const add = (a, b, c) => { const n = Math.max(1, Math.ceil(Math.max(...[0, 1, 2].map(k => Math.max(Math.abs(a[k] - b[k]), Math.abs(a[k] - c[k])))) / CELL * 1.4)); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n; pts.push([0, 1, 2].map(k => a[k] * (1 - u - v) + b[k] * u + c[k] * v)); } };
  for (const p of B.pieces(list, 'mid')) { if (/GLOW/.test(p.name) || /_BLUR/.test(p.node || '')) continue; const w = /^(WHEEL|TIRE|DISC)_(LF|RF|LR|RR)/.exec(p.node || ''), q = w ? B.moved(p, B.centre(w[2])) : p, at = i => [-q.positions[3 * i], q.positions[3 * i + 1], -q.positions[3 * i + 2]]; if (w) for (let i = 1; i < q.positions.length; i += 3) ground = Math.min(ground, q.positions[i]); for (let i = 0; i < p.indices.length; i += 3) add(at(p.indices[i]), at(p.indices[i + 1]), at(p.indices[i + 2])); }
  const f = new Float32Array(N[0] * N[1] * N[2]).fill(1e6), id = (x, y, z) => x + N[0] * (y + N[1] * z); for (const p of pts) { const c = [p[0] - LOW[0], p[1] - ground - LOW[1], p[2] - LOW[2]].map(v => Math.floor(v / CELL)); if (c.every((v, k) => v >= 0 && v < N[k])) f[id(...c)] = 0; }
  const R = [], range = [-1, 0, 1]; for (const x of range) for (const y of range) for (const z of range) if (z < 0 || (z === 0 && (y < 0 || (y === 0 && x < 0)))) R.push([x, y, z, Math.hypot(x, y, z) * CELL]);
  for (const s of [1, -1]) for (let z = s > 0 ? 0 : N[2] - 1; z >= 0 && z < N[2]; z += s) for (let y = s > 0 ? 0 : N[1] - 1; y >= 0 && y < N[1]; y += s) for (let x = s > 0 ? 0 : N[0] - 1; x >= 0 && x < N[0]; x += s) { let best = f[id(x, y, z)]; for (const [a, b, c, w] of R) { const X = x + a * s, Y = y + b * s, Z = z + c * s; if (X >= 0 && Y >= 0 && Z >= 0 && X < N[0] && Y < N[1] && Z < N[2]) best = Math.min(best, f[id(X, Y, Z)] + w); } f[id(x, y, z)] = best; }
  console.log(`car: ${pts.length} points, road at y ${ground.toFixed(3)}`); return p => { const c = p.map((v, k) => Math.floor((v - LOW[k]) / CELL)); return c.every((v, k) => v >= 0 && v < N[k]) ? f[id(...c)] : 9; };
}
// The road is flat and fills the edges of the picture, so 1 - depth grows evenly from the horizon down: that line gives height and tilt of the camera for
// any lens. Without it the fit can settle on a car of half the size. Left to find for each picture: camera sideways x, distance z, turn. Far is nearly endless.
function points({ w, h, d }) { const px = []; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 60000 && px.length < 1600; i++) { const u = 0.22 + 0.56 * rnd(), v = 0.40 + 0.56 * rnd(), q = d[Math.floor(v * h) * w + Math.floor(u * w)]; if (q < 1 && q > 0) px.push([(u * 2 - 1) * w / h, 1 - 2 * v, q]); } return px; }
function road({ w, h, d }) { let n = 0, sx = 0, sy = 0, xx = 0, xy = 0; for (const u of [0.03, 0.06, 0.94, 0.97]) for (let v = 0.56; v < 0.98; v += 0.01) { const y = Math.floor(v * h), Y = 1 - d[y * w + Math.floor(u * w)], X = 2 * (y + 0.5) / h - 1; n++; sx += X; sy += Y; xx += X * X; xy += X * Y; } const k = (n * xy - sx * sy) / (n * xx - sx * sx); return { k, top: sx / n - sy / n / k }; } // slope, and where the horizon is
function pose(px, r, dist, tan, Y, start) {
  const pitch = Math.atan(-r.top * tan), near = r.k * Y / tan / Math.cos(pitch), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cost = p => { const [X, Z, yaw] = p, cy = Math.cos(yaw), sy = Math.sin(yaw); let sum = 0, n = 0;
    for (const [a, b, q] of px) { const z = near / (1 - q); if (z > 14) continue; const x = a * tan * z, y0 = b * tan * z, y = Y + y0 * cp - z * sp, f = z * cp + y0 * sp; if (y < 0.05) { n++; continue; } n++; sum += Math.min(dist([X + x * cy + f * sy, y, Z + f * cy - x * sy]), 0.3); }
    return n < 60 ? 9 : sum / n; };
  let list = []; if (start) list = [start]; else { for (let D = 3.5; D < 8.6; D += 0.5) for (let yaw = -0.6; yaw < 0.61; yaw += 0.1) for (const side of [-0.6, 0, 0.6]) { const p = [-Math.sin(yaw) * D + side * Math.cos(yaw), -Math.cos(yaw) * D - side * Math.sin(yaw), yaw]; list.push([...p, cost(p)]); } list = list.sort((a, b) => a[3] - b[3]).slice(0, 4).map(p => p.slice(0, 3)); }
  let best = null; for (const s of list) { const r = simplex(cost, s, start ? [0.05, 0.08, 0.02] : [0.2, 0.3, 0.06], start ? 70 : 110); if (!best || r.c < best.c) best = r; } return { ...best, near, pitch };
}
function simplex(cost, p, step, turns) {
  const S = [[...p]]; step.forEach((v, i) => { const q = [...p]; q[i] += v; S.push(q); }); const F = S.map(cost);
  for (let it = 0; it < turns; it++) { const o = F.map((_, i) => i).sort((a, b) => F[a] - F[b]), L = o[0], H = o.at(-1), mid = p.map((_, i) => o.slice(0, -1).reduce((s, j) => s + S[j][i], 0) / p.length), go = t => mid.map((m, i) => m + t * (S[H][i] - m)), a = go(-1), fa = cost(a); if (F[H] - F[L] < 1e-7) break;
    if (fa < F[L]) { const b = go(-2), fb = cost(b); [S[H], F[H]] = fb < fa ? [b, fb] : [a, fa]; } else if (fa < F[o.at(-2)]) [S[H], F[H]] = [a, fa]; else { const b = go(0.5), fb = cost(b); if (fb < F[H]) [S[H], F[H]] = [b, fb]; else for (const j of o.slice(1)) { S[j] = S[j].map((v, i) => (v + S[L][i]) / 2); F[j] = cost(S[j]); } } }
  const i = F.indexOf(Math.min(...F)); return { p: S[i], c: F[i] };
}
function fits(folder, only) { // one lens for all pictures
  const dist = field(), set = []; for (const f of fs.readdirSync(folder).filter(f => f.endsWith('.png') && (!only || f.includes(only)))) { const img = load(path.join(folder, f)); if (img) { const j = path.join(folder, f.replace(/-\d+\.png$/, '.json')); set.push({ f, px: points(img), r: road(img), s: fs.existsSync(j) ? JSON.parse(fs.readFileSync(j, 'utf8')) : null }); } }
  if (!set.length) throw new Error('no depth picture in ' + folder);
  let best = null; for (const tan of [0.26, 0.32, 0.38, 0.45, 0.53, 0.62]) for (const Y of [1.1, 1.3, 1.5, 1.7, 1.9, 2.2]) { const r = set.map(x => pose(x.px.slice(0, 350), x.r, dist, tan, Y)), c = r.reduce((a, x) => a + x.c, 0) / r.length; if (!best || c < best.c) best = { c, tan, Y, p: r.map(x => x.p) }; }
  set.forEach((x, i) => x.p = best.p[i]);
  const all = ([tan, Y]) => tan < 0.15 || tan > 1.2 || Y < 0.5 || Y > 4 ? 9 : set.reduce((a, x) => { const r = pose(x.px, x.r, dist, tan, Y, x.p); if (r.c < (x.c ?? 9)) { x.c = r.c; x.p = r.p; } return a + r.c; }, 0) / set.length;
  const r = simplex(all, [best.tan, best.Y], [0.03, 0.08], 45), [tan, Y] = r.p; console.log(`tan ${tan.toFixed(4)}, mean distance ${(r.c * 1000).toFixed(1)} mm`);
  for (const x of set) { const q = pose(x.px, x.r, dist, tan, Y, x.p), [X, Z, yaw] = q.p; console.log(`${x.f}: near ${q.near.toFixed(4)}, camera ${X.toFixed(2)} right, ${Y.toFixed(2)} up, ${(-Z).toFixed(2)} behind, car turned ${(-yaw * DEG).toFixed(1)}° to the right, looks down ${(q.pitch * DEG).toFixed(2)}°, ${(q.c * 1000).toFixed(1)} mm${x.s ? `, slide angle ${(x.s.slip * DEG).toFixed(1)}°, ${(x.s.speed * 3.6).toFixed(0)} km/h` : ''}`); }
}
module.exports = { shot };
const [what, folder, name] = require.main === module ? process.argv.slice(2) : [];
if (require.main !== module); else if (what === 'shot' && folder) shot(path.resolve(folder)).catch(e => { console.log('Stopped: ' + e.message); process.exitCode = 1; }); else if (what === 'fit' && folder) fits(path.resolve(folder), name); else { console.log('shot <folder> or fit <folder> [name]'); process.exitCode = 1; }
