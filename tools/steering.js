// steering.js: how far the front wheels of a car can turn before the front suspension reaches a dead point.
//   node tools/steering.js [car ...]        all cars of cars/ or the named ones. The lock comes from cars/, the rods from build/cars, so build first
// Each front wheel hangs on five rods. One of them, the tie rod, is pushed by the rack. When rods and steering arm come close
// to one line, a small rack move needs a huge wheel move: the game's solver throws the wheel and the car stops dead or jumps
// on open tarmac. Measured with the BMW and the Escort at lock 60 and the stock tie rods, in every run that came near full lock.
// "gain" says how close that is: how fast the wheel turns there, compared with straight ahead. build-cars.js refuses a car above 3 at its lock.
'use strict';
const fs = require('fs'), path = require('path'), shcb = require('./shcb.js');
const DEG = 180 / Math.PI, DIR = path.join(__dirname, '..', 'build', 'cars', 'vehicles', 'physics', 'suspension');
const sub = (a, b) => a.map((x, i) => x - b[i]), add = (a, b) => a.map((x, i) => x + b[i]), dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(...a);

// The rods in file order, five per wheel, front wheels first; the fifth is the tie rod. p = body end, w = wheel end.
function rods(text) {
  return text.split(/\[\[?BAR\]?\]/).slice(1).map(part => {
    const row = k => ((part.match(new RegExp('\\b' + k + '=\\(([^)]*)\\)')) || [])[1] || '').split(',').map(Number);
    return { p: row('Pos'), w: row('nEg') };
  });
}
const mul = (R, v) => R.map(r => dot(r, v));
const turn = (R, d) => { const a = len(d); if (a < 1e-12) return R; const k = d.map(x => x / a), c = Math.cos(a), s = Math.sin(a), T = [0, 1, 2].map(i => [0, 1, 2].map(j => (i === j ? c : 0) + k[i] * k[j] * (1 - c) + s * [[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]][i][j])); return T.map(r => [0, 1, 2].map(j => r[0] * R[0][j] + r[1] * R[1][j] + r[2] * R[2][j])); };
function solve(A, b) { // Gauss with pivots; gives the solution and the smallest pivot
  const n = b.length, M = A.map((r, i) => [...r, b[i]]); let low = Infinity;
  for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]]; low = Math.min(low, Math.abs(M[i][i])); if (low < 1e-10) return null; for (let r = i + 1; r < n; r++) { const f = M[r][i] / M[i][i]; for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c]; } }
  const x = Array(n).fill(0); for (let i = n - 1; i >= 0; i--) x[i] = (M[i][n] - dot(M[i].slice(i + 1, n), x.slice(i + 1))) / M[i][i]; return x;
}
// One wheel: rack moved by s metres, the middle of the five wheel ends kept at its height. Follows the wheel step by step from
// straight ahead and ends where no step fits any more. Keeping the real wheel centre at its height instead changes the gain of our
// cars at their lock by 0.3 at most (GT-86, 2.1 instead of 2.3), and never raises it.
function sweep(five, dir, step = 0.0005) {
  const hub = five[0].w.map((_, i) => five.reduce((s, r) => s + r.w[i], 0) / 5), arm = five.map(r => sub(r.w, hub)), L = five.map(r => len(sub(r.w, r.p)));
  let R = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], c = hub, out = [{ s: 0, deg: 0 }];
  for (let n = 1; n < 1000; n++) {
    const s = n * step * dir; let ok = false, R1 = R, c1 = c;
    for (let i = 0; i < 30; i++) {
      const P = five.map((r, k) => k === 4 ? [r.p[0] + s, r.p[1], r.p[2]] : r.p), q = arm.map(a => mul(R1, a)), d = q.map((a, k) => sub(add(c1, a), P[k])), e = d.map((v, k) => L[k] - len(v));
      const A = d.map((v, k) => { const u = v.map(x => x / len(v)); return [...u, ...cross(q[k], u)]; }), x = solve([...A, [0, 1, 0, 0, 0, 0]], [...e, hub[1] - c1[1]]);
      if (!x || Math.hypot(...x.slice(3)) > 0.5) break;
      c1 = add(c1, x.slice(0, 3)); R1 = turn(R1, x.slice(3)); if (Math.hypot(...x) < 1e-9) { ok = true; break; }
    }
    const deg = Math.atan2(R1[0][2], R1[2][2]) * DEG; if (!ok || Math.abs(deg - out.at(-1).deg) > 8) break;
    out.push({ s, deg }); R = R1; c = c1; if (Math.abs(deg) > 89) break;
  }
  return out;
}
// The rack moves both wheels: one takes the way dir = 1, the other, seen in the mirror, dir = -1. So left and right must be mirror
// images, as in all our cars. Lock = mean angle of the two.
// gain = degrees of wheel per millimetre of rack, compared with straight ahead, for the faster wheel. It runs to infinity at the dead point.
function steering(text) {
  const five = rods(text).slice(0, 5); if (five.length < 5 || five.some(r => [r.p, r.w].some(v => v.length !== 3 || !v.every(Number.isFinite)))) throw new Error('steering: the suspension file does not start with five rods for a front wheel');
  const a = sweep(five, 1), b = sweep(five, -1), n = Math.min(a.length, b.length), g0 = n > 1 ? Math.abs(a[1].deg) : 0, rows = [];
  if (!g0) return { rows, maxLock: 0, at: () => null, lockAtGain: () => 0 }; // stuck straight ahead already
  for (let i = 1; i < n; i++) rows.push({ rack: a[i].s, angles: [Math.abs(a[i].deg), Math.abs(b[i].deg)], lock: (Math.abs(a[i].deg) + Math.abs(b[i].deg)) / 2, gain: Math.max(Math.abs(a[i].deg - a[i - 1].deg), Math.abs(b[i].deg - b[i - 1].deg)) / g0 });
  return { rows, maxLock: rows.at(-1).lock, at: lock => rows.find(r => r.lock >= lock) || null, lockAtGain: g => (rows.find(r => r.gain > g) || rows.at(-1)).lock };
}
const read = file => steering(shcb.toText(shcb.parse(fs.readFileSync(file))));
module.exports = { rods, steering, read, DIR };

if (require.main === module) {
  const T = require('./tune.js'), dir = path.join(__dirname, '..', 'cars'), args = process.argv.slice(2), at = args.indexOf('--build');
  // --build <folder> looks at a scratch build. It ends with code 1 when a car is not built, cannot reach its lock or passes a gain of 3, the builder's own limit.
  const built = at < 0 ? DIR : path.join(path.resolve(args.splice(at, 2)[1]), 'cars/vehicles/physics/suspension'), want = args.map(s => s.toLowerCase()); let seen = 0, bad = 0;
  console.log('car                 lock   wheel angles there    gain there   lock where the gain passes 2 / 3 / 5   last lock it can reach');
  for (const f of fs.readdirSync(dir).filter(f => /^Drift_.*\.json$/.test(f) && (!want.length || want.some(w => f.toLowerCase().includes(w))))) {
    const s = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), c = T.loadCar(s).chassis['[CONTROLS]'], lock = c.SteerLockRange[0] + c.SteerLockRange[1] * (c.SteerLockSetting || 0);
    const file = path.join(built, f.replace('.json', '.sdfbin').toLowerCase()); seen++; if (!fs.existsSync(file)) { bad++; console.log(`${f.replace('.json', '').padEnd(18)} is not in ${path.relative(path.join(__dirname, '..'), built)} yet`); continue; }
    const l = read(file), a = l.at(lock); if (!a || a.gain > 3) bad++; const n = (v, d = 1) => v.toFixed(d);
    console.log(`${f.replace('.json', '').padEnd(18)} ${n(lock).padStart(5)}   ${(a ? a.angles.map(v => n(v)).join(' / ') : 'cannot be reached').padEnd(20)} ${(a ? n(a.gain, 2) : '-').padStart(8)}   ${[2, 3, 5].map(g => n(l.lockAtGain(g))).join(' / ').padStart(24)}   ${n(l.maxLock).padStart(20)}`);
  }
  if (!seen) console.log(`No car fits "${want.join(' ')}"`);
  process.exitCode = bad || !seen ? 1 : 0;
}
