// Looks at a finished video from above, picture by picture: does the car tremble in the window, does the ground jump at a join, is a picture smeared or shown twice?
//   node --no-warnings film/topdown-watch.js <take>         ends with 1 if something is worse than a person would see
'use strict';
const fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process'), { film } = require('./topdown.js'), { green } = require('./topdown-cut.js');
const name = process.argv[2], w = 1280, h = 720, bytes = w * h * 1.5; if (!name) { console.error('which take?'); process.exit(1); }
const median = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
// Where a piece of one picture is in the next one, to a part of a pixel. null where there is nothing to hold on to, or no good match.
function follow(a, b, x, y, half, gx, gy, reach) {
  let mean = 0, square = 0, n = 0; for (let j = -half; j < half; j += 2) for (let i = -half; i < half; i += 2) { const p = a[(y + j) * w + x + i]; mean += p; square += p * p; n++; }
  if (square / n - (mean / n) ** 2 < 50) return null; const X = x + gx, Y = y + gy; if (X - half - reach < 1 || Y - half - reach < 1 || X + half + reach > w - 2 || Y + half + reach > h - 2) return null;
  const cost = (dx, dy) => { let s = 0; for (let j = -half; j < half; j += 2) for (let i = -half; i < half; i += 2) s += (a[(y + j) * w + x + i] - b[(Y + dy + j) * w + X + dx + i]) ** 2; return s / n; };
  let best = Infinity, u = 0, v = 0; for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) { const c = cost(dx, dy); if (c < best) { best = c; u = dx; v = dy; } }
  if (Math.abs(u) === reach || Math.abs(v) === reach || best > 60) return null; const part = (lo, hi) => (lo - hi) / (2 * (lo + hi - 2 * best) || 1);
  return [gx + u + part(cost(u - 1, v), cost(u + 1, v)), gy + v + part(cost(u, v - 1), cost(u, v + 1))];
}
(async () => {
  const p = spawn('ffmpeg', ['-v', 'error', '-i', path.join(film, name + '.mp4'), '-vf', `scale=${w}:${h}:flags=area,format=yuv420p`, '-f', 'rawvideo', 'pipe:1'], { windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'] });
  let buf = Buffer.allocUnsafe(bytes), used = 0, last = null, ground = [0, 0], i = 0; const flow = [], car = [], light = [], lost = [], same = [];
  for await (const chunk of p.stdout) for (let k = 0; k < chunk.length;) { const n = chunk.copy(buf, used, k, k + bytes - used); k += n; used += n; if (used < bytes) continue;
    if (last) { const list = []; for (let y = 80; y < h - 50; y += 56) for (let x = 80; x < w - 50; x += 56) if (Math.hypot(x - w / 2, y - h / 2) > 150) { const m = follow(last, buf, x, y, 12, Math.round(ground[0]), Math.round(ground[1]), 6); if (m) list.push(m); }
      if (list.length >= 4) { ground = [median(list.map(m => m[0])), median(list.map(m => m[1]))]; flow[i] = ground; } else lost.push(i);
      const m = green(last, w, h), g = m && follow(last, buf, Math.round(m.x / 2), Math.round(m.y / 2), 18, 0, 0, 9); if (g) car[i] = g;
      let diff = 0, a = 0, c = 0; for (let k = 0; k < w * h; k += 37) { diff += Math.abs(buf[k] - last[k]); a += last[k]; c += buf[k]; } if (diff / (w * h / 37) < 0.1) same.push(i); light[i] = c / a - 1; }
    last = buf; buf = Buffer.allocUnsafe(bytes); used = 0; i++; }
  // Even driving is even flow: compare each step with the middle of its neighbours. Times 1.5: pixels of the 1920 wide picture. The first and last 40 pictures fade.
  const uneven = list => { const off = []; for (let k = 40; k < i - 40; k++) { const near = []; for (let d = -4; d <= 4; d++) if (d && list[k + d]) near.push(list[k + d]); if (list[k] && near.length >= 6) off.push({ k, e: 1.5 * Math.hypot(list[k][0] - median(near.map(f => f[0])), list[k][1] - median(near.map(f => f[1]))) }); } return off.sort((a, b) => b.e - a.e); };
  const show = (what, off) => { const rms = Math.sqrt(off.reduce((s, o) => s + o.e * o.e, 0) / off.length); console.log(`${what}: ${rms.toFixed(2)} px uneven in the mean of ${off.length} pictures, worst ${off.slice(0, 6).map(o => `${o.e.toFixed(1)} at ${(o.k / 60).toFixed(2)} s`).join(', ')}`); return rms; };
  const inside = lost.filter(k => k > 40 && k < i - 40), steps = light.map((l, k) => ({ k, l: Math.abs(l) })).filter(o => o.k > 40 && o.k < i - 40).sort((a, b) => b.l - a.l), road = show('Ground', uneven(flow)), body = show('Car', uneven(car));
  console.log(`${i} pictures, shown twice: ${same.length}. Ground lost in ${inside.length}: ${inside.slice(0, 8).map(k => (k / 60).toFixed(2)).join(' ')}. Largest step of the light: ${(100 * steps[0].l).toFixed(1)} % at ${(steps[0].k / 60).toFixed(2)} s`);
  if (same.length > 10 || inside.length > i / 50 || road > 1 || body > 3 || steps[0].l > 0.03) { console.log('NOT good enough'); process.exitCode = 1; } else console.log('Runs evenly.');
})().catch(e => { console.error(e.message); process.exitCode = 1; });
