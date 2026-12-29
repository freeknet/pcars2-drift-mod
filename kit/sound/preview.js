// Plays the samples along a recorded drive, the way the game's sound engine does, and writes a WAV to listen to without the game:
//   node kit/sound/preview.js [supra] [eclipse] [--in <folder with the car folders>] [--run <file.csv> --test <name>] [--from <s>] [--to <s>] [--out <folder>] [--only ex|in] [--made-up]
//   node --no-warnings --experimental-ffi kit/sound/preview.js supra --bank <file.bank> [--view behind|cabin]     plays a FINISHED bank, ours or a stock one, with the game's own equaliser, distortion and last limiter (heard.js)
// Same rules as in the bank: each layer loops while the revs are in its range and starts anew when they come back into it, pitch = revs / revs of the sample,
// neighbours cross-fade over the revs, on and off throttle over the load. Load comes from the torque, as the game works it out.
// Not in here, because the game plays them from its own banks: the turbo, gear whine, and the extra pops from the .vdfm (at a lift, a shift, on the limiter). Also no wind, tyres or echo.
const fs = require('fs'), path = require('path');
const { FS, gain, clamp, peak, rms, dB, readWav, writeWav } = require('./dsp.js'), { SILENT } = require('./layout.js'), MOD = path.join(__dirname, '..', '..');

// A line of points. Next to silence the loudness moves as power, so that two crossing tracks add up to an even level.
const along = (pts, x) => { if (x <= pts[0][0]) return pts[0][1] <= SILENT ? 0 : gain(pts[0][1]); for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, u] = pts[i - 1], [b, v] = pts[i], k = (x - a) / (b - a); if (u <= SILENT || v <= SILENT) return Math.sqrt((u <= SILENT ? 0 : gain(2 * u)) * (1 - k) + (v <= SILENT ? 0 : gain(2 * v)) * k); return gain(u + (v - u) * k); } return pts.at(-1)[1] <= SILENT ? 0 : gain(pts.at(-1)[1]); };

function readDrive(file, test) {
  const rows = fs.readFileSync(file, 'utf8').trim().split('\n').map(l => l.split(',')), head = rows.shift(), c = Object.fromEntries(head.map((h, i) => [h, i])), all = rows.map(r => ({ test: r[c.test], run: r[c.run], t: +r[c.t], rpm: +r[c.rpm], torque: +r[c.torque], throttle: +r[c.throttle], gear: +r[c.gear] })), top = Math.max(...all.map(r => r.torque));
  const first = all.find(r => r.test === test); if (!first) throw new Error(`no test "${test}" in ${file}, there are: ${[...new Set(all.map(r => r.test))].join(', ')}`); return { rows: all.filter(r => r.test === test && r.run === first.run), top };
}
// A drive without any recording: pull away, two gears, a slide on the limiter, lift, once more. For a PC without runs/.
function madeUp({ idle, limiter: { rpm: L } }) {
  const rows = []; let rpm = idle, t = 0; const step = 1 / 144, go = (seconds, f) => { for (const end = t + seconds; t < end; t += step) { const [target, throttle, speed] = f(t); rpm += (target - rpm) * Math.min(1, speed * step); rows.push({ t, rpm, torque: throttle > .1 ? 400 * throttle : rpm > idle * 1.2 ? -60 : 30, throttle, gear: 1 }); } };
  const pull = (seconds, up) => { for (const end = t + seconds; t < end; t += step) { rpm = Math.min(L + 20, rpm + up * step); if (rpm >= L) rpm = L + 110 * Math.sin(t * 60) ; rows.push({ t, rpm, torque: 400, throttle: 1, gear: 1 }); } };
  go(1.5, () => [idle, 0, 5]); pull(2.6, 2600); go(.18, () => [L * .72, 0, 14]); pull(2.8, 1500); go(.18, () => [L * .74, 0, 14]); pull(4.5, 900); go(1.6, () => [L * .45, 0, 1.6]); pull(3, 1900); go(2.4, () => [idle, 0, 1.6]); return { rows, top: 420 };
}

function play({ layers, tracks }, samples, { rows, top }, { limiter, only }) {
  const t0 = rows[0].t, N = Math.floor((rows.at(-1).t - t0) * FS), out = [new Float32Array(N), new Float32Array(N)], B = 128, max = limiter; let j = 0, load = .5;
  // A layer can sit on two tracks. Both start together, as in the game.
  const voices = layers.filter(l => samples[l.nr] && (!only || l.side === only)).map(l => ({ l, x: samples[l.nr], on: false, p: 0, g: 0 }));
  for (let s = 0; s < N; s += B) {
    const t = t0 + s / FS; while (j < rows.length - 2 && rows[j + 1].t <= t) j++; const a = rows[j], b = rows[j + 1], k = clamp((t - a.t) / Math.max(1e-6, b.t - a.t), 0, 1), mix = n => a[n] + (b[n] - a[n]) * k, rpm = mix('rpm'), want = a.load ?? .5 + .5 * clamp(rpm / max * mix('torque') / top / .95, -1, 1);
    load += (want - load) * (1 - Math.exp(-2 * Math.PI * (want > load ? 30 : 20) / 6 * B / FS));   // the unit of the game's 30 and 20 is not known; this is about 50 ms
    for (const v of voices) {
      const { l } = v, inside = rpm >= l.from && rpm < l.to; if (inside && !v.on) { v.p = 0; v.on = true; } if (!inside && v.on && v.g < 1e-4) v.on = false; if (!v.on) continue;
      const tr = tracks[l.side + ' ' + l.track], fade = (l.rise ? clamp((rpm - l.rise[0]) / (l.rise[1] - l.rise[0]), 0, 1) : 1) * (l.fall ? clamp((l.fall[1] - rpm) / (l.fall[1] - l.fall[0]), 0, 1) : 1);
      const g = inside ? fade * gain(tr.db + (l.volume || 0)) * along(tr.load, load) * along(tr.rpm, rpm) : 0, step = (l.follow === false ? 1 : rpm / l.root) * (l.rate ?? FS) / FS, n = v.x[0].length, end = Math.min(B, N - s);
      if (g > 1e-5 || v.g > 1e-5) for (let c = 0; c < 2; c++) { const x = v.x[c] || v.x[0], y = out[c]; let p = v.p; for (let i = 0; i < end; i++) { const q = Math.floor(p), f = p - q, h = v.g + (g - v.g) * i / B; y[s + i] += h * (x[q % n] * (1 - f) + x[(q + 1) % n] * f); p += step; } }
      v.p = (v.p + step * B) % n; v.g = g;
    }
  }
  return out;
}

const STEP = -12;   // dB. How loud the game sets the player's car under its last limiter is not known, so this is only a level that is good to listen to.
if (require.main === module) {
  const a = process.argv.slice(2), take = f => { const i = a.indexOf(f); return i < 0 ? null : a.splice(i, 2)[1]; }, root = take('--in') || path.join(MOD, 'build', 'sound'), run = take('--run'), test = take('--test'), from = +(take('--from') || 0), to = +(take('--to') || 1e9), out = take('--out') || root, only = take('--only'), bankFile = take('--bank'), view = take('--view') || 'behind', made = a.includes('--made-up'), cars = a.filter(x => !x.startsWith('--'));
  for (const id of cars.length ? cars : ['supra', 'eclipse']) {
    const car = JSON.parse(fs.readFileSync(path.join(__dirname, id + '.json'), 'utf8')), dir = path.join(root, id), heard = bankFile && require('./heard.js'), plan = bankFile ? heard.planOf(fs.readFileSync(bankFile)) : JSON.parse(fs.readFileSync(path.join(dir, 'layers.json'), 'utf8')), samples = plan.samples || []; if (!bankFile) for (const f of fs.readdirSync(dir).filter(f => /^\d\d-.*\.wav$/.test(f))) samples[+f.slice(0, 2)] = readWav(path.join(dir, f)).channels;
    const file = run || path.join(MOD, 'runs', car.preview.run); let drive; if (made || !fs.existsSync(file)) { if (!made) console.log(`${file} is missing, so the drive is made up`); drive = madeUp(car); } else drive = readDrive(file, test || car.preview.test);
    drive.rows = drive.rows.filter(r => r.t >= from && r.t <= Math.min(to, made ? 1e9 : car.preview.to || 1e9));
    // The recorded drives never let go of the throttle for long, so nobody would hear the pops. A made-up lift comes after them: foot off in gear, from the revs at that moment.
    if (!made && car.preview.lift) { const l = drive.rows.at(-1); for (let k = 1; k < car.preview.lift * 144; k++) { const w = k / 144; drive.rows.push({ t: l.t + w, rpm: Math.max(car.idle, l.rpm * Math.exp(-w / 3.4)), torque: -.18 * drive.top, throttle: 0, gear: l.gear }); } }
    // From a finished bank: one fixed step down for every bank, so that two cars can be compared by ear. No levelling.
    if (bankFile) { const side = s => play(plan, samples, drive, { limiter: car.limiter.rpm, only: s }), sides = only ? { [only]: side(only) } : { ex: side('ex'), in: side('in') }, before = heard.through(plan.outer, sides, view).map(c => c.map(v => v * gain(STEP))), y = heard.limit(before), name = path.join(out, `${path.basename(bankFile, '.bank')}-${id}-${view}.wav`); fs.mkdirSync(out, { recursive: true }); writeWav(name, y); console.log(`${name}: ${(y[0].length / FS).toFixed(1)} s, loudness ${heard.lufs(y).toFixed(1)} LUFS, loudest point ${dB(Math.max(...before.map(peak))).toFixed(1)} dB before the last limiter`); continue; }
    const y = play(plan, samples, drive, { limiter: car.limiter.rpm, only }), p = Math.max(...y.map(peak)), g = 1.5 / p; fs.mkdirSync(out, { recursive: true });
    // For listening the whole is lifted a little, and the tops of the loudest bangs are rounded.
    const name = path.join(out, `preview-${id}${only ? '-' + only : ''}.wav`); writeWav(name, y.map(x => x.map(v => { const u = v * g, h = Math.abs(u); return h < .7 ? u : Math.sign(u) * (.7 + .28 * Math.tanh((h - .7) / .28)); }))); console.log(`${name}: ${(y[0].length / FS).toFixed(1)} s, loudest point ${dB(p).toFixed(1)} dB before levelling, mean ${dB(rms(y[0]) * g).toFixed(1)} dB`);
  }
}
module.exports = { play, readDrive, madeUp };
