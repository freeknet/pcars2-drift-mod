// Cuts one take from above to the finished video: a window follows the car over the chain of still cameras that topdown.js laid along the lap.
//   node --no-warnings film/topdown-cut.js <take> [--from s --to s] [--still s] [--lift 0.009]      writes build/film/<take>.mp4 (or .png)
// Seconds count from the start line. Needs from build/film/raw: <take>.mkv, .wav, .json, .topdown.json, and the newest runs/*-film-<take>.csv
'use strict';
const fs = require('node:fs'), path = require('node:path'), { spawn, spawnSync } = require('node:child_process');
const { once } = require('node:events'), { parseArgs } = require('node:util');
const { root, film, W, H, json, recording, at, centre, project, corners } = require('./topdown.js');
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const { matchCuts } = require('./sync.js');
const fps = 60, rate = 120, plane = W * H, bytes = plane * 3 / 2, raw = path.join(film, 'raw'); // rate: pictures a second in the take
const outW = 1920, outH = 1080, outPlane = outW * outH, HALF = 48; // HALF: half of the kept piece round the car, in pixels of the small picture
const median = array => array.slice().sort((a, b) => a - b)[Math.floor(array.length / 2)];

function ffmpeg(args, input = false) {
  const child = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args], { windowsHide: true, stdio: [input ? 'pipe' : 'ignore', input ? 'ignore' : 'pipe', 'pipe'] });
  let err = '';
  child.stderr.on('data', d => { err += d; });
  child.done = once(child, 'close').then(([code]) => { if (code) throw new Error(err.trim() || 'ffmpeg ended with ' + code); });
  child.done.catch(() => {});
  return child;
}

// Both passes count the pictures the same way, from the first one of the file.
async function* decode(file, small) {
  const size = small ? bytes / 4 : bytes;
  const child = ffmpeg(['-i', file, '-an', ...(small ? ['-vf', 'scale=1280:720:flags=area'] : []), '-fps_mode', 'passthrough', '-pix_fmt', 'yuv420p', '-f', 'rawvideo', 'pipe:1']);
  let buf = Buffer.allocUnsafe(size), used = 0;
  try {
    for await (const chunk of child.stdout) for (let i = 0; i < chunk.length;) {
      const n = chunk.copy(buf, used, i, i + size - used);
      i += n;
      used += n;
      if (used === size) { yield buf; buf = Buffer.allocUnsafe(size); used = 0; }
    }
    await child.done;
    if (used) throw new Error('incomplete picture');
  } finally { if (child.exitCode === null) child.kill(); }
}

function green(buf, w, h) {
  // A green panel has less blue and red than the tarmac. Find the densest
  // patch first, so distant trees and painted signs cannot pull the centre away.
  const n = w * h, cols = w / 2, rows = h / 2, step = w / 640;
  const bins = new Uint16Array(40 * 23), points = [];
  for (let y = 0; y < rows; y += step) for (let x = 0; x < cols; x += step) {
    const j = y * cols + x, u = buf[n + j], v = buf[n * 1.25 + j];
    if (u > 119 || v > 131 || 2 * u + v > 353 || buf[2 * (y * w + x)] < 42) continue;
    const a = x / step, b = y / step;
    bins[(b >> 3) * 40 + (a >> 3)]++;
    points.push(a, b);
  }
  let best = 0, bx, by;
  for (let i = 0; i < bins.length; i++) {
    if (!bins[i]) continue;
    const score = bins[i] + (bins[i + 1] || 0) + (bins[i + 40] || 0) + (bins[i + 41] || 0);
    if (score > best) {
      best = score;
      bx = (i % 40 + 1) * 8;
      by = (Math.floor(i / 40) + 1) * 8;
    }
  }
  if (best < 6) return null;
  let x = 0, y = 0, count = 0;
  for (let i = 0; i < points.length; i += 2) {
    if (Math.abs(points[i] - bx) > 12 || Math.abs(points[i + 1] - by) > 12) continue;
    x += points[i];
    y += points[i + 1];
    count++;
  }
  const half = 4 / step;
  return { x: 8 * x / count + half, y: 8 * y / count + half, count };
}

// First pass: where the camera changes, where the car is, and a small piece of every picture round the car.
async function scan(file) {
  const cuts = [], bad = new Set(), marks = [], small = [], diffs = [], w = 1280, h = 720;
  let i = 0;
  for await (const buf of decode(file, true)) {
    const now = Buffer.allocUnsafe(320 * 180);
    for (let y = 0; y < 180; y++) for (let x = 0; x < 320; x++) { const k = (y * 4 + 1) * w + x * 4 + 1; now[y * 320 + x] = (buf[k] + buf[k + 1] + buf[k + w] + buf[k + w + 1] + 2) >> 2; }
    if (i) { let sum = 0; for (let k = 0; k < now.length; k++) sum += Math.abs(now[k] - small[i - 1][k]); diffs[i] = sum / now.length; }
    small.push(now);
    // Green cones can look greener than the car. While the camera stays the same the car cannot jump, so then go on the way it went before.
    const a = marks[i - 1], b = marks[i - 7]; let car = green(buf, w, h);
    if (a && diffs[i] < 1.2 && !(car && Math.hypot(car.x / 2 - a.cx, car.y / 2 - a.cy) < 15)) { const n = b && Math.hypot(a.cx - b.cx, a.cy - b.cy) < 60 ? 6 : 0; car = { x: 2 * a.cx + (n && (a.cx - b.cx) / 3), y: 2 * a.cy + (n && (a.cy - b.cy) / 3), guess: true }; }
    if (car) {
      const cx = Math.round(car.x / 2), cy = Math.round(car.y / 2), piece = Buffer.alloc(4 * HALF * HALF);
      if (cx >= HALF && cy >= HALF && cx + HALF <= w && cy + HALF <= h) {
        for (let y = 0; y < 2 * HALF; y++) buf.copy(piece, y * 2 * HALF, (cy - HALF + y) * w + cx - HALF, (cy - HALF + y) * w + cx + HALF);
        marks[i] = { frame: i, ...car, cx, cy, piece };
      }
    }
    i++;
  }
  // One tile after the other is grey ground after grey ground. That is a small step, but much larger than the moving car makes.
  for (let k = 1; k < i; k++) {
    const near = diffs.slice(Math.max(1, k - 15), k + 16), step = n => diffs[n] > 1.2 && diffs[n] > 3 * median(near);
    if (step(k) && diffs[k] === Math.max(...diffs.slice(Math.max(1, k - 8), k + 9))) cuts.push(k);
    // The first picture of a new camera is often smeared, also without the motion blur of the game. It fits neither the one before nor the one after.
    if (step(k) && step(k + 1)) bad.add(k);
  }
  return { cuts, bad, marks, small, count: i };
}

function schedule(cams, lap, { cuts, bad }) {
  const want = cams.slice(1).map(c => {
    const i = lap.rows.findIndex(p => p.s >= c.from);
    if (i < 1) throw new Error('missing metre ' + c.from);
    const a = lap.rows[i - 1], b = lap.rows[i];
    return a.t + (c.from - a.s) * (b.t - a.t) / (b.s - a.s);
  });
  const match = matchCuts(want, cuts.map(i => i / rate));
  if (match.fits < want.length) throw new Error('only ' + match.fits + ' of ' + want.length + ' camera changes found');
  const near = t => cuts.reduce((best, i) => Math.abs(i - (t + match.off) * rate) < Math.abs(best - (t + match.off) * rate) ? i : best, Infinity), line = (t, none) => Math.abs(near(t) - (t + match.off) * rate) < 0.3 * rate ? near(t) : none;
  // Before the start line the last tile is on, behind the finish the first one again.
  const starts = [line(lap.start, 0), ...want.map(near)], end = line(lap.end, Infinity);
  console.log(`${match.fits} of ${want.length} camera changes found, ${bad.size} smeared pictures left out`);
  return { starts, off: match.off, cam: i => i >= end ? 0 : i < starts[0] ? cams.length - 1 : starts.findLastIndex(n => n <= i) };
}

// The time between recording and video, from the place of the car in the picture. The lens of the game is exact: on the 39 joins of the first real
// take the ground fitted with a scale of 1.00000. Only the car comes out up to 1 % further from the middle, because its roof is nearer to the camera.
function shift(cams, lap, info, plan) {
  let set = info.marks.filter(m => m && !m.guess && m.frame % 8 === 0 && cams[plan.cam(m.frame)]).map(m => ({ ...m, camera: cams[plan.cam(m.frame)] })), best = { rms: Infinity };
  // The sun makes one side of the car greener than the other, so the green lies a little beside its middle, always to the same side.
  const solve = off => { const d = set.map(m => { const p = at(lap.rows, m.frame / rate - off), [x, y] = project(m.camera, p, p.x, p.z); return [W / 2 + (x - W / 2) * 1.009 - m.x, H / 2 + (y - H / 2) * 1.009 - m.y]; }), side = [0, 1].map(k => median(d.map(q => q[k]))), e = d.map(q => Math.hypot(q[0] - side[0], q[1] - side[1])); return { off, e, rms: Math.sqrt(e.reduce((s, v) => s + v * v, 0) / e.length) }; };
  best = solve(plan.off);
  for (const step of [0.02, 0.004, 0.0005]) {
    const base = best.off; for (let k = -12; k <= 12; k++) { const next = solve(base + k * step); if (next.rms < best.rms) best = next; }
    const keep = Math.max(12, 2.5 * median(best.e)); set = set.filter((_, k) => best.e[k] <= keep);
    if (set.length < 100) throw new Error('the green car was not found where it should be');
    best = solve(best.off);
  }
  console.log(`Shift ${best.off.toFixed(4)} s from ${set.length} places of the car, ${best.rms.toFixed(1)} px off in the mean`);
  return best.off;
}

// The moment each picture really shows. The game draws about 144 pictures a second and the take keeps 120, so they are up to 7 ms early or late, and
// at 20 m/s the car would tremble by 6 pixels in the window. The ground stands still in a tile, so the way of the car between two pictures is the time between them.
function pace(cams, lap, info, plan, off, given) {
  const moves = [], S = 2 * HALF, ppm = i => cams[plan.cam(i)].ppm / 2;
  let before = null;
  for (let i = 1; i < info.count; i++) {
    const b = info.marks[i], t = i / rate - off; if (!b || info.bad.has(i) || t < lap.start - 0.5 || t > lap.end + 0.5) continue;
    const c = cams[plan.cam(i)], where = at(lap.rows, t), [ex, ey] = project(c, where, where.x, where.z); if (Math.hypot(ex - b.x, ey - b.y) > 60) continue; // something else that is green
    const a = before; before = b; if (!a || i - a.frame > 6) continue;
    const p = at(lap.rows, t - 0.02), q = at(lap.rows, t + 0.02), v = [(q.x - p.x) / 0.04, (q.z - p.z) / 0.04], speed = Math.hypot(...v); if (speed < 4) continue;
    const car = at(lap.rows, t), sin = -Math.sin(car.heading), cos = -Math.cos(car.heading), points = []; // only the car itself, not its shadow, the smoke and the ground
    for (let y = 12; y < S - 12; y += 2) for (let x = 12; x < S - 12; x += 2) { const mx = (x - HALF) / ppm(i), mz = (HALF - y) / ppm(i); if (Math.abs(mx * sin + mz * cos) < 2.1 && Math.abs(mx * cos - mz * sin) < 0.9) points.push(y * S + x); }
    const cost = (dx, dy) => { let sum = 0; for (const k of points) sum += (a.piece[k] - b.piece[k + dy * S + dx]) ** 2; return sum; };
    const [fx, fy] = project(cams[plan.cam(a.frame)], null, ...Object.values(at(lap.rows, a.frame / rate - off)).slice(0, 2)), mx0 = Math.round((ex - fx) / 2 - b.cx + a.cx), my0 = Math.round((ey - fy) / 2 - b.cy + a.cy); // where the car should be by now
    let best = Infinity, dx = 0, dy = 0; for (let y = my0 - 8; y <= my0 + 8; y++) for (let x = mx0 - 8; x <= mx0 + 8; x++) if (Math.max(Math.abs(x), Math.abs(y)) < 12) { const c = cost(x, y); if (c < best) { best = c; dx = x; dy = y; } }
    const part = (lo, hi) => Math.max(-0.5, Math.min(0.5, (lo - hi) / (2 * (lo + hi - 2 * best) || 1)));
    const from = [a.cx, a.cy], to = [b.cx + dx + part(cost(dx - 1, dy), cost(dx + 1, dy)), b.cy + dy + part(cost(dx, dy - 1), cost(dx, dy + 1))];
    const A = cams[plan.cam(a.frame)], B = c, place = (q, [x, y]) => [(x - W / 4) / (q.ppm / 2), -(y - H / 4) / (q.ppm / 2)], g = place(A, from), h = place(B, to);
    moves.push({ i, gap: (i - a.frame) / rate, v, speed, join: A !== B, own: [h[0] - g[0], h[1] - g[1]], tile: [B.look[0] - A.look[0], B.look[1] - A.look[1]] });
  }
  // How much further out the car appears: at a join its place in both tiles must be the same place on the ground. Only across the way it drives,
  // because the game may need some milliseconds more for a new camera, and along the way that would look the same.
  let top = 0, low = 0; for (const m of moves) if (m.join) { const across = q => (q[0] * m.v[1] - q[1] * m.v[0]) / m.speed; top += across(m.own) * across(m.tile); low += across(m.own) ** 2; }
  const lift = given ?? Math.max(0, Math.min(0.02, -low / top - 1)); // tile + own / (1 + lift) = way of the car
  const times = Float64Array.from({ length: info.count }, (_, i) => i / rate - off), sums = new Float64Array(info.count); let sum = 0, last = 0;
  for (const m of moves) { const way = [0, 1].map(k => m.tile[k] + m.own[k] / (1 + lift)); m.dt = (way[0] * m.v[0] + way[1] * m.v[1]) / m.speed ** 2; }
  // Between two pictures of the take lie one, two or three whole pictures of the game: 7, 14 or 21 ms at 144 a second. So the measured time can be rounded, and its noise is gone.
  let one = median(moves.filter(m => m.gap < 1.5 / rate).map(m => m.dt)); const whole = m => Math.max(0, Math.round(m.dt / one));
  one = moves.reduce((n, m) => n + m.gap, 0) / moves.reduce((n, m) => n + whole(m), 0);
  const clear = moves.filter(m => Math.abs(m.dt / one - whole(m)) < 0.25).length / moves.length, round = clear > 0.85;
  for (const m of moves) { for (; last < m.i; last++) sums[last] = sum; sum += (round ? whole(m) * one : Math.max(m.gap - 0.02, Math.min(m.gap + 0.02, m.dt))) - m.gap; }
  for (; last < info.count; last++) sums[last] = sum;
  // The sum drifts slowly, and only the quick part is the unevenness of the pictures.
  let square = 0, n = 0; for (let i = 0; i < info.count; i++) { let mean = 0, c = 0; for (let k = Math.max(0, i - 22); k <= Math.min(info.count - 1, i + 22); k++) { mean += sums[k]; c++; } const e = Math.max(-0.012, Math.min(0.012, sums[i] - mean / c)); times[i] += e; square += e * e; n++; }
  console.log(`The game drew ${(1 / one).toFixed(1)} pictures a second, ${(100 * clear).toFixed(0)} % of the steps fit that${round ? '' : ', so they are not rounded'}`);
  console.log(`Pictures ${(1000 * Math.sqrt(square / n)).toFixed(1)} ms early or late in the mean, put right. The car appears ${(100 * lift).toFixed(2)} % further out than the ground`);
  return { times, lift };
}

// The lens of the game darkens the corners, and its automatic exposure starts anew with every camera. Both would show as a step at each join.
// The same ground is in the last picture of one tile and the first of the next, at two places of the lens: from many such pairs follow the
// darkening (a curve over the distance from the middle) and the step of every join. The step is spread over the time round the join.
function light(cams, info, plan) {
  const rows = [], joins = [], far = (x, y) => ((x - W / 2) ** 2 + (y - H / 2) ** 2) / (W / 2) ** 2, cell = W / 320;
  for (let k = 1; k < cams.length; k++) {
    const f = plan.starts[k], good = (n, d) => { while (info.bad.has(n)) n += d; return info.small[n]; }, a = good(f - 1, -1), b = good(f, 1), A = cams[k - 1], B = cams[k], list = [];
    if (!a || !b) continue;
    for (let y = 4; y < 176; y += 2) for (let x = 4; x < 316; x += 2) {
      const u = (x + 0.5) * cell, v = (y + 0.5) * cell, k1 = A.ppm;
      const gx = A.look[0] + (u - W / 2) / k1, gz = A.look[1] - (v - H / 2) / k1, [u2, v2] = project(B, null, gx, gz);
      if (u2 < 32 || v2 < 32 || u2 > W - 32 || v2 > H - 32) continue;
      const at4 = (img, px, py) => { const c = px / cell - 0.5, d = py / cell - 0.5, i = Math.floor(c), j = Math.floor(d), m = j * 320 + i, e = c - i, g = d - j; return (img[m] * (1 - e) + img[m + 1] * e) * (1 - g) + (img[m + 320] * (1 - e) + img[m + 321] * e) * g - 16; };
      const p = at4(a, u, v), q = at4(b, u2, v2); if (p < 20 || q < 20 || p > 130 || q > 130) continue;
      list.push([Math.log(q / p), far(u, v), far(u2, v2)]);
    }
    if (list.length < 300) continue;
    joins.push({ k, f, list }); }
  // Turn about: the curve from all pairs, each join with its own step, without the pairs that hold the car, smoke or a painted line.
  let c = [0, 0, 0]; const curve = d => c[0] * d + c[1] * d * d + c[2] * d ** 3;
  for (const j of joins) j.step = median(j.list.map(l => l[0]));
  for (let round = 0; round < 12; round++) {
    const M = Array.from({ length: 3 }, () => [0, 0, 0, 0]);
    for (const j of joins) for (const [e, d1, d2] of j.list) {
      const rest = e - j.step - curve(d2) + curve(d1); if (Math.abs(rest) > (round < 3 ? 0.2 : 0.06)) continue;
      const row = [d2 - d1, d2 ** 2 - d1 ** 2, d2 ** 3 - d1 ** 3], y = e - j.step;
      for (let m = 0; m < 3; m++) { for (let n = 0; n < 3; n++) M[m][n] += row[m] * row[n]; M[m][3] += row[m] * y; }
    }
    for (let m = 0; m < 3; m++) { M[m][m] += 1e-3; for (let n = 0; n < 3; n++) if (n !== m) { const t = M[n][m] / M[m][m]; for (let o = m; o < 4; o++) M[n][o] -= t * M[m][o]; } }
    c = M.map((row, m) => row[3] / row[m]);
    for (const j of joins) j.step = median(j.list.map(([e, d1, d2]) => e - curve(d2) + curve(d1)));
  }
  const errors = joins.flatMap(j => j.list.map(([e, d1, d2]) => Math.abs(e - j.step - curve(d2) + curve(d1))));
  console.log(`Light: ${joins.length} joins, corners at ${(100 * Math.exp(curve(1.31))).toFixed(0)} % of the middle, steps up to ${(100 * Math.max(...joins.map(j => Math.abs(j.step)))).toFixed(1)} %, left over ${(100 * median(errors)).toFixed(2)} %`);
  const lens = new Float32Array(W * H / 16); // one value for 4 x 4 pixels
  for (let y = 0; y < H / 4; y++) for (let x = 0; x < W / 4; x++) lens[y * W / 4 + x] = Math.exp(-curve(far(x * 4 + 2, y * 4 + 2)));
  const gain = i => { // half of a step before the join, half after it, each let go within 0.45 s or half the tile
    let g = 0;
    for (const [n, j] of joins.entries()) {
      const before = Math.min(54, (j.f - (plan.starts[j.k - 1] ?? 0)) / 2), after = Math.min(54, ((plan.starts[j.k + 1] ?? j.f + 120) - j.f) / 2), d = i - j.f;
      if (d < 0 && -d <= before) g += j.step / 2 * (1 + (d + 1) / before); else if (d >= 0 && d < after) g -= j.step / 2 * (1 - d / after);
    }
    return Math.exp(g);
  };
  return { lens, gain };
}

// t: the moment to show, seen: the moment the picture of the take really shows. The window and with it the ground go by t, so they run evenly.
function picture(lap, camera, t, seen, width) {
  const p = centre(lap.rows, t, width), target = at(lap.rows, t), quad = corners(camera, target, p, width, 1, 0, 0);
  if (quad.some(([x, y]) => x < 1 || y < 1 || x > W - 1 || y > H - 1)) throw new Error('the window leaves the picture at ' + (t - lap.start).toFixed(3) + ' s');
  return { quad, p, camera, width, target, seen: at(lap.rows, seen) };
}

// Sample at pixel centres, also in the half-size colour planes. A window moved by whole pixels would make the road shake.
function crop(src, view, shine, gain) {
  const out = Buffer.allocUnsafe(outPlane * 1.5), [[x0, y0], [x1], [, y2]] = view.quad;
  for (const k of [0, 1, 2]) {
    const size = k ? 2 : 1, from = plane * (k ? 1 + (k - 1) / 4 : 0), to = outPlane * (k ? 1 + (k - 1) / 4 : 0), w = outW / size, h = outH / size, stride = W / size, zero = k ? 128 : 16;
    const dx = (x1 - x0) / w / size, dy = (y2 - y0) / h / size, index = new Int32Array(w), weight = new Int32Array(w);
    for (let x = 0; x < w; x++) { const u = x0 / size + (x + 0.5) * dx - 0.5; index[x] = Math.floor(u); weight[x] = Math.round((u - index[x]) * 256); }
    for (let y = 0; y < h; y++) {
      const v = y0 / size + (y + 0.5) * dy - 0.5, j = Math.floor(v), lens = (j * size >> 2) * (W / 4), row = from + j * stride, b = Math.round((v - j) * 256), line = to + y * w;
      for (let x = 0; x < w; x++) {
        const m = row + index[x], a = weight[x], top = src[m] * 256 + (src[m + 1] - src[m]) * a, bottom = src[m + stride] * 256 + (src[m + stride + 1] - src[m + stride]) * a;
        // Black (16) and grey (128) stay where they are, all else is made lighter by the same share.
        const n = zero + ((top * (256 - b) + bottom * b) / 65536 - zero) * gain * shine.lens[lens + (index[x] * size >> 2)] + 0.5;
        out[line + x] = n < 0 ? 0 : n > 255 ? 255 : n;
      }
    }
  }
  return out;
}

// A camera sees the roof of a car beside its middle further out than the wheels. At a join the car goes from one side of the picture to the other,
// so it would twitch by some pixels. It is also some milliseconds ahead of the window or behind it. Inside its outline the picture is therefore taken
// from where the car is seen: then it stands where it belongs.
function upright(frame, out, view, lift, shine, gain) {
  const { quad, p, seen, target: car } = view, [su, sv] = project(view.camera, seen, seen.x, seen.z), [cu, cv] = project(view.camera, car, car.x, car.z);
  const du = (su - W / 2) * (1 + lift) + W / 2 - cu, dv = (sv - H / 2) * (1 + lift) + H / 2 - cv;
  const px = outW / view.width, mu = (quad[1][0] - quad[0][0]) / outW, mv = (quad[2][1] - quad[0][1]) / outH, sin = -Math.sin(car.heading), cos = -Math.cos(car.heading);
  const cx = outW / 2 + (car.x - p.x) * px, cy = outH / 2 - (car.z - p.z) * px, reach = Math.ceil(3.4 * px);
  for (const k of [0, 1, 2]) {
    const size = k ? 2 : 1, from = plane * (k ? 1 + (k - 1) / 4 : 0), to = outPlane * (k ? 1 + (k - 1) / 4 : 0), stride = W / size, w = outW / size, zero = k ? 128 : 16;
    for (let y = Math.max(0, Math.floor((cy - reach) / size)); y < Math.min(outH, cy + reach) / size; y++) for (let x = Math.max(0, Math.floor((cx - reach) / size)); x < Math.min(outW, cx + reach) / size; x++) {
      const ox = (x + 0.5) * size, oy = (y + 0.5) * size, mx = (ox - cx) / px, mz = (cy - oy) / px;
      const along = Math.abs(mx * sin + mz * cos), side = Math.abs(mx * cos - mz * sin), edge = Math.max(along - 2.45, side - 1.05);
      if (edge >= 0.5) continue; const share = edge <= 0 ? 1 : 1 - edge / 0.5;
      const u = (quad[0][0] + ox * mu + du * share) / size - 0.5, v = (quad[0][1] + oy * mv + dv * share) / size - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, m = from + j * stride + i;
      const value = (frame[m] * (1 - a) + frame[m + 1] * a) * (1 - b) + (frame[m + stride] * (1 - a) + frame[m + stride + 1] * a) * b;
      out[to + y * w + x] = Math.max(0, Math.min(255, zero + (value - zero) * gain * shine.lens[(j * size >> 2) * (W / 4) + (i * size >> 2)] + 0.5));
    }
  }
}

function stillPng(out, file) {
  const { png } = require('../tools/render.js');
  const rgb = Buffer.allocUnsafe(outPlane * 3);
  const clip = n => Math.max(0, Math.min(255, Math.round(n)));
  for (let y = 0; y < outH; y++) for (let x = 0; x < outW; x++) {
    const i = y * outW + x, j = (y >> 1) * outW / 2 + (x >> 1);
    const l = (out[i] - 16) * 1.164, u = out[outPlane + j] - 128, v = out[outPlane * 1.25 + j] - 128;
    rgb[3 * i] = clip(l + 1.596 * v);
    rgb[3 * i + 1] = clip(l - 0.392 * u - 0.813 * v);
    rgb[3 * i + 2] = clip(l + 2.017 * u);
  }
  fs.writeFileSync(file, png(outW, outH, rgb));
}

function encoder(file, take, start, count) {
  const length = count / fps, fade = Math.min(0.6, length / 3), end = length - fade;
  const args = ['-y', '-f', 'rawvideo', '-pix_fmt', 'yuv420p', '-s', '1920x1080', '-r', '60', '-i', 'pipe:0'];
  if (fs.existsSync(take + '.wav')) {
    const { pictureBegan, soundBegan } = json(take + '.json');
    if (!pictureBegan || !soundBegan) throw new Error('missing sound timing');
    const sound = start / fps + pictureBegan - soundBegan;
    const delay = Math.round(Math.max(0, -sound) * 48000);
    // From this height the game is about 14 dB quieter than beside the track. Brought to the same loudness as the other takes, see cut.js.
    const heard = spawnSync('ffmpeg', ['-hide_banner', '-ss', String(Math.max(0, sound)), '-t', String(length), '-i', take + '.wav', '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8', windowsHide: true });
    const louder = Math.min(26, -18 - +(heard.stderr.match(/mean_volume: (-?[\d.]+)/) || [0, -18])[1]).toFixed(1);
    args.push('-ss', String(Math.max(0, sound)), '-i', take + '.wav', '-map', '0:v', '-map', '1:a',
      '-af', `adelay=${delay}S:all=1,apad,atrim=duration=${length},volume=${louder}dB,alimiter=limit=0.8:attack=2:release=80:level=0,afade=t=in:d=${fade},afade=t=out:st=${end}:d=${fade}`,
      '-c:a', 'aac', '-b:a', '192k');
  } else throw new Error('missing game sound');
  const test = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=s=1920x1080:r=60', '-frames:v', '1', '-c:v', 'h264_nvenc', '-f', 'null', '-'], { windowsHide: true });
  if (test.error) throw test.error;
  const codec = test.status === 0 ? ['-c:v', 'h264_nvenc', '-preset', 'p5', '-rc', 'constqp', '-qp', '16'] : ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17'];
  const filter = 'setparams=colorspace=bt470bg:range=tv,scale=in_color_matrix=bt601:in_range=tv:out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv';
  return ffmpeg([...args, '-vf', filter + `,fade=t=in:d=${fade},fade=t=out:st=${end}:d=${fade}`, ...codec,
    '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-t', String(length), '-movflags', '+faststart', file], true);
}

// Moving the window is the slow part, so several threads share the pictures. They come back in the order in which they were asked for.
function team(size, lens) {
  const all = Array.from({ length: size }, () => { const w = new Worker(__filename, { workerData: { lens } }), open = []; w.on('message', img => open.shift().done(Buffer.from(img.buffer, img.byteOffset, img.length))); w.on('error', e => { for (const o of open.splice(0)) o.fail(e); }); return { w, open }; });
  let n = 0;
  return { run: job => new Promise((done, fail) => { const t = all[n++ % size]; t.open.push({ done, fail }); t.w.postMessage(job, [job.frame.buffer]); }), stop: () => Promise.all(all.map(t => t.w.terminate())) };
}
function work({ frame, view, lift, gain }) {
  const src = Buffer.from(frame.buffer, frame.byteOffset, frame.length), img = crop(src, view, workerData, gain);
  upright(src, img, view, lift, workerData, gain);
  parentPort.postMessage(img, [img.buffer]);
}

async function main() {
  const text = { type: 'string' }, { values: v, positionals: [name] } = parseArgs({ allowPositionals: true, options: { from: text, to: text, still: text, lift: text } });
  if (!name || !/^[\w-]+$/.test(name)) throw new Error('use topdown-cut.js <take> [--from s --to s] [--still s]');
  const take = path.join(raw, name), file = take + '.mkv', runs = path.join(root, 'runs'), csv = fs.readdirSync(runs).filter(f => f.endsWith('-film-' + name + '.csv')).sort().at(-1);
  if (!csv) throw new Error('no recording of the lap for ' + name);
  const { cameras: cams, window } = json(take + '.topdown.json'), lap = recording(path.join(runs, csv)), begin = Date.now();
  const info = await scan(file), plan = schedule(cams, lap, info), off = shift(cams, lap, info, plan), { times, lift } = pace(cams, lap, info, plan, off, v.lift === undefined ? undefined : +v.lift), shine = light(cams, info, plan);
  const length = lap.end - lap.start, first = Math.max(lap.start + +(v.still ?? v.from ?? 0), times[0]), end = v.still !== undefined ? first + 0.5 / fps : lap.start + +(v.to ?? length);
  if (!(first < end && end <= lap.end + 1e-6 && times.at(-1) > end)) throw new Error('choose seconds within the ' + length.toFixed(2) + ' s of the lap');
  // For each picture of the film the one of the take that shows the nearest moment.
  const count = Math.ceil((end - first) * fps), want = [];
  for (let j = 0; j < count; j++) {
    const t = first + j / fps, near = Math.round((t + off) * rate); let best = -1;
    for (let i = Math.max(0, near - 6); i <= Math.min(times.length - 1, near + 6); i++) if (!info.bad.has(i) && (best < 0 || Math.abs(times[i] - t) < Math.abs(times[best] - t))) best = i;
    want.push(Math.max(best, want[j - 1] ?? 0)); // never back in time
  }
  const out = path.join(film, name + (v.still !== undefined ? '.png' : '.mp4')), enc = v.still === undefined ? encoder(out, take, (first + off) * fps, count) : null, size = enc ? 4 : 1, crew = team(size, shine.lens), queue = [];
  const put = async () => { const img = await queue.shift(); if (!enc) stillPng(img, out); else if (!enc.stdin.write(img)) await once(enc.stdin, 'drain'); };
  try {
    let i = -1, j = 0, twice = 0, late = 0;
    for await (const frame of decode(file, false)) {
      for (i++; want[j] === i; j++) {
        const t = first + j / fps, again = want[j + 1] === i; if (again) twice++; late += (times[i] - t) ** 2;
        queue.push(crew.run({ frame: again ? new Uint8Array(frame) : frame, view: picture(lap, cams[plan.cam(i)], t, times[i], window), lift, gain: shine.gain(i) })); if (queue.length > 2 * size) await put();
      }
      if (j === count) break;
    }
    if (j !== count) throw new Error('the take is too short');
    while (queue.length) await put();
    if (enc) { enc.stdin.end(); await enc.done; }
    console.log(`${path.relative(root, out)}: ${count} pictures, ${twice} of them twice, ${(1000 * Math.sqrt(late / count)).toFixed(1)} ms beside the wanted moment in the mean, ${((Date.now() - begin) / 1000).toFixed(0)} s`);
  } finally { await crew.stop(); if (enc && enc.exitCode === null) enc.kill(); }
}
if (!isMainThread) parentPort.on('message', work);
else if (require.main === module) main().catch(e => { console.error(e.message); process.exitCode = 1; });
module.exports = { green, scan, schedule, shift, pace, light, picture, crop, upright };
