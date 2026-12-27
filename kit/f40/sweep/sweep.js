// Tyre and rim room in the kit with the car's real suspension links solved: every steering angle, droop and bump.
//   node kit/f40/sweep/sweep.js [project folder]     all four cases at once; exit code 1 if anything comes nearer than LIMIT mm (5)
// Run node kit/f40/build-kit.js first: tyres and rims are read from build/kit/f40, the other parts from kit/f40/parts (or the folder in KIT).
// The black arch liners lie on the stock skin; their points on that skin do not count, as in check.js (reason there).
// They are listed in brackets with the room they have, which is negative: there the tyre runs through the stock skin and its cover alike.
// Settings come from the environment: ONLY=front:near for one case, STEP, CAMF and CAST for camber and caster.
'use strict';
if (!process.env.ONLY) {
  const { spawn } = require('child_process'); let bad = 0;
  const run = only => new Promise(done => { let out = ''; const c = spawn(process.execPath, [__filename, process.argv[2] || require('path').join(__dirname, '../../..')], { env: { ...process.env, ONLY: only } }); c.stdout.on('data', d => out += d); c.stderr.on('data', d => out += d); c.on('close', code => { if (code) bad++; done(out); }); });
  Promise.all(['front:near', 'front:far', 'rear:near', 'rear:far'].map(run)).then(all => { console.log(all.join('').trimEnd()); console.log(bad ? 'TOO CLOSE or failed: ' + bad + ' of 4 cases' : 'room OK'); process.exit(bad ? 1 : 0); });
  return;
}
const LIMIT = +(process.env.LIMIT || 5), [ONLYAXLE, ONLYDETAIL] = process.env.ONLY.split(':');
const path = require('path'), fs = require('fs'), L = require('./lib.js'), read = require('./meb.js'), D = process.argv[2], { pose, linkF, linkR, S, add, sub, dot, RAD } = L, CAST = process.env.CAST === undefined ? 7 : +process.env.CAST;
const { linerOnSkin } = require('../check.js');
const OUT = path.join(D, 'build/kit/f40'), MODS = ['front', 'skirts', 'flares', 'rear', 'roof', 'wing'], STEP = +(process.env.STEP || 0.005), KDIR = process.env.KIT || path.join(D, 'kit/f40/parts');
function planes(id) { // hull planes of the true profile (axial, radius), all four meshes and the blur rims
  const pts = []; for (const kind of ['TIRE_' + id, 'WHEEL_' + id, `WHEEL_${id}_BLUR`]) for (const l of ['LODA', 'LODB']) { const p = read(path.join(OUT, `DRIFT_F40_${kind}_${l}.meb`)).sec['2.0.0']; for (let i = 0; i < p.length; i += 3) pts.push([p[i], Math.hypot(p[i + 1], p[i + 2])]); }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const h = []; for (const p of pts) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) >= 0) h.pop(); h.push(p); }
  const o = [[-1, 0, -pts[0][0]], [1, 0, pts.at(-1)[0]]]; for (let i = 1; i < h.length; i++) { const dx = h[i][0] - h[i - 1][0], dy = h[i][1] - h[i - 1][1], l = Math.hypot(dx, dy); if (l > 1e-7) o.push([-dy / l, dx / l, (dx * h[i][1] - dy * h[i][0]) / l]); } return o; }
for (const axle of [ONLYAXLE]) {
  const front = axle === 'front', w = S[axle], link = front ? linkF : linkR, c0 = front ? [0.78, -0.025, -1.225] : [0.77, -0.04, 1.225], up = w.y - c0[1], P = planes(front ? 'LF' : 'LR'), poses = [];
  for (const dy of [-0.06, -0.045, -0.03, -0.015, 0, 0.0125, 0.025, 0.0375, 0.05]) for (const dir of front ? [1, -1] : [1]) { let q = [0, 0, 0, 0, dy, 0]; for (let rack = 0; rack < 0.16; rack += 0.0015) { const r = pose(link, c0, dir * rack, dy, q, L.CAMBER[axle], front ? CAST : 0); if (!r) break; q = r.q; const steer = Math.atan2(r.axle[2], r.axle[0]) / RAD; if (Math.abs(steer) > (steer > 0 ? 60.1 : 55)) break; const at = add(add(r.R([w.centreX - c0[0], 0, 0]), c0), r.q.slice(3)); poses.push({ dy, steer, axle: r.axle, at: [at[0], at[1] + up, at[2] - 0.0005] }); if (!front) break; } }
  for (const detail of [ONLYDETAIL]) { const best = new Map(); const pts = [];
    for (const m of MODS) for (const p of require(path.join(KDIR, m + '.js')).build({ stance: S, detail })) for (let k = 0; k < p.indices.length; k += 3) { const [a, b, c] = [0, 1, 2].map(j => p.positions.slice(3 * p.indices[k + j], 3 * p.indices[k + j] + 3)); if ([a, b, c].every(q => q[0] < 0.45) || [a, b, c].every(q => q[2] < w.z - 0.62) || [a, b, c].every(q => q[2] > w.z + 0.62) || [a, b, c].every(q => q[1] > 0.95)) continue;
      const u = sub(b, a), v = sub(c, a), n = Math.max(1, Math.ceil(Math.max(Math.hypot(...u), Math.hypot(...v), Math.hypot(...sub(b, c))) / STEP)); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const q = [a[0] + (u[0] * i + v[0] * j) / n, a[1] + (u[1] * i + v[1] * j) / n, a[2] + (u[2] * i + v[2] * j) / n, p.name]; if (linerOnSkin(p.name, q, w)) q[3] = `(${p.name} on stock skin)`; pts.push(q); } }
    for (const q of pts) for (const p of poses) { const x = q[0] - p.at[0], y = q[1] - p.at[1], z = q[2] - p.at[2], s = x * p.axle[0] + y * p.axle[1] + z * p.axle[2]; if (s > 0.25 || s < -0.25) continue; const r2 = x * x + y * y + z * z - s * s; if (r2 > 0.15) continue; const r = Math.sqrt(Math.max(0, r2)); let g = -9; for (const h of P) { const e = h[0] * s + h[1] * r - h[2]; if (e > g) g = e; if (g > 0.03) break; } if (g > 0.03) continue; const key = q[3] + (q[0] < 0.75 ? ' x<.75' : q[2] > w.z ? ' behind' : ' ahead'), o = best.get(key); if (!o || g < o.g) best.set(key, { g, q, p }); }
    const lim = f => f(...poses.map(p => p.steer)).toFixed(1); console.log(`${axle} ${detail}: ${poses.length} poses (steer ${lim(Math.min)}..${lim(Math.max)}), ${pts.length} points`);
    const counted = [...best].filter(([k]) => !k.startsWith('(')); if (!counted.length || Math.min(...counted.map(([, b]) => b.g * 1000)) < LIMIT) process.exitCode = 1;
    for (const [k, b] of [...best].sort((a, b) => a[1].g - b[1].g).slice(0, 9)) console.log('  ', k.padEnd(40), (b.g * 1000).toFixed(1).padStart(6), 'mm at', b.q.slice(0, 3).map(v => v.toFixed(3)).join(' '), `steer ${b.p.steer.toFixed(0)} travel ${(b.p.dy * 1000).toFixed(0)}`); }
}
