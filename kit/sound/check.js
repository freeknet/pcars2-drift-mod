// Measures the finished samples and says what is out of bounds: node kit/sound/check.js [supra] [eclipse] [--in <folder with the car folders>] [--table] [--some, when only a part of the samples was made]
// Nobody can hear with numbers, but numbers find an organ (every cycle the same), a hiss without an engine, a step at the seam, or a limiter without gaps.
const fs = require('fs'), path = require('path');
const { FS, TAU, dB, rms, peak, power, run, runLoop, low, readWav, readLoop } = require('./dsp.js'), { octaves } = require('./engine.js');

// Strength of notes at multiples of the revs, in dB against the firing order, with a narrow window round each (the revs drift a little).
function orders(x, rpm, list) { const size = 32768, p = new Float64Array(size / 2); let n = 0; for (let s = 0; s + size <= x.length || !n; s += size / 2) { const q = power(x, s, size); for (let k = 0; k < p.length; k++) p[k] += q[k]; n++; } const df = FS / size; return list.map(o => { const c = o * rpm / 60 / df, w = Math.max(3, c * .005); let s = 1e-12; for (let k = Math.floor(c - w); k <= c + w; k++) s += p[k] || 0; return 10 * Math.log10(s); }); }
// How alike two neighbouring cycles are (1 = the same), and how much their loudness differs.
function cycles(x, rpm) { const T = FS * 120 / rpm, n = Math.floor(x.length / T) - 1, e = []; let c = 0; for (let i = 0; i < n; i++) { let best = -1; for (let s = -Math.round(T * .012); s <= T * .012; s += 2) { const a = Math.round(i * T), b = Math.round((i + 1) * T) + s; let xy = 0, xx = 0, yy = 0; for (let k = 0; k < T; k += 2) { const u = x[a + k], v = x[(b + k + x.length) % x.length]; xy += u * v; xx += u * u; yy += v * v; } best = Math.max(best, xy / Math.sqrt(xx * yy + 1e-12)); } c += best; e.push(dB(rms(x, Math.round(i * T), Math.round((i + 1) * T)))); } const m = e.reduce((a, b) => a + b, 0) / n; return { alike: c / n, sway: Math.sqrt(e.reduce((s, v) => s + (v - m) ** 2, 0) / n) }; }
// The step from the last to the first sample, against the sharp steps inside the sound (one in a thousand is sharper). A valve tick may sit right at the seam, so the usual step is no measure.
const seam = x => { const d = new Float32Array(x.length - 1); for (let i = 1; i < x.length; i++) d[i - 1] = Math.abs(x[i] - x[i - 1]); return Math.abs(x[0] - x.at(-1)) / (d.sort()[Math.floor(d.length * .999)] + 1e-9); };
// Limiter: level every 2 ms, smoothed over 10 ms; bangs and gaps with 4 dB between them.
function bounce(x) {
  const h = FS / 500, n = Math.floor(x.length / h), e = Array.from({ length: n }, (_, i) => rms(x, i * h, i * h + h) ** 2), s = e.map((_, i) => { let q = 0; for (let j = -2; j <= 2; j++) q += e[(i + j + n) % n]; return 10 * Math.log10(q / 5 + 1e-9); });
  const tops = [], dips = []; let up = true, m = { v: s[0], i: 0 }; s.forEach((v, i) => { if (up) { if (v > m.v) m = { v, i }; else if (m.v - v > 4) { tops.push(m); up = false; m = { v, i }; } } else if (v < m.v) m = { v, i }; else if (v - m.v > 4) { dips.push(m); up = true; m = { v, i }; } });
  const gaps = tops.slice(1).map((t, i) => (t.i - tops[i].i) * 2), mean = a => a.reduce((p, q) => p + q, 0) / a.length, sd = a => Math.sqrt(mean(a.map(v => (v - mean(a)) ** 2))), loud = tops.filter(t => t.v > mean(tops.map(q => q.v)));
  return { perSecond: tops.length / (x.length / FS), loudPerSecond: loud.length / (x.length / FS), top: mean(tops.map(t => t.v)), topSd: sd(tops.map(t => t.v)), dip: mean(tops.map(t => t.v)) - mean(dips.map(t => t.v)), gap: mean(gaps), gapSd: sd(gaps) / mean(gaps) };
}
// Limiter: do the bangs stand free? How far the loudest hundredth of all 2 ms pieces lies above the middle one, and how far the sound has fallen 10 ms after a bang.
// Real ones: 14 to 21 dB and 9 dB (launch limiter 369797, anti-lag 797835). A tone that is only switched on and off: 6 to 9 dB and 5 dB.
function free(x) {
  const h = FS / 500, n = Math.floor(x.length / h), e = Array.from({ length: n }, (_, i) => dB(rms(x, i * h, i * h + h))), s = [...e].sort((a, b) => a - b), tops = e.map((_, i) => i).filter(i => i > 15 && i < n - 10 && [1, 2, 3, 4, 5, 6, 7, 8].every(k => e[i - k] < e[i] && e[i + k] <= e[i]) && e[i] - Math.min(...e.slice(i - 15, i)) > 6);
  return { stand: s[Math.floor(n * .99)] - s[n >> 1], fall: tops.reduce((a, i) => a + e[i] - e[i + 5], 0) / tops.length };
}
// How much the main note swells and sinks inside a loop, in dB between the lowest and the highest twentieth. The angle comes from the revs alone, so a slow drift of the revs does no harm.
function swell(x, rpm, main) { const w = FS / 5, v = []; for (let a = 0; a + w <= x.length; a += w / 4) { let re = 0, im = 0; for (let i = 0; i < w; i++) { const h = 1 - Math.cos(TAU * i / w), p = TAU * main * rpm / 60 * i / FS; re += h * x[a + i] * Math.cos(p); im += h * x[a + i] * Math.sin(p); } v.push(dB(Math.hypot(re, im))); } v.sort((a, b) => a - b); return v[Math.floor(v.length * .95)] - v[Math.floor(v.length * .05)]; }
if (require.main === module) {
  const a = process.argv.slice(2), take = f => { const i = a.indexOf(f); return i < 0 ? null : a.splice(i, 2)[1]; }, root = take('--in') || path.join(__dirname, '..', '..', 'build', 'sound'), table = a.includes('--table'), some = a.includes('--some'), bad = []; let seenAll = 0;
  for (const id of a.filter(x => !x.startsWith('--')).length ? a.filter(x => !x.startsWith('--')) : ['supra', 'eclipse', 'cummins']) {
    const dir = path.join(root, id), { layers, notes } = JSON.parse(fs.readFileSync(path.join(dir, 'layers.json'), 'utf8')), main = id === 'eclipse' ? 2 : 3, halves = main === 3 ? [1.5, 4.5, 7.5] : [1, 1.5, 2.5, 3, 5], seen = new Set();
    console.log(`\n${id.padEnd(20)} rms  crest alike sway seam | half order ${table ? '| ' + (main === 3 ? '.5 1 1.5 2 2.5 3 4.5 6 7.5 9 12 15 18' : '.5 1 1.5 2 2.5 3 4 5 6 8 10 12 16') + ' ' : ''}| swell | octaves 31 to 16k`);
    if (id === 'cummins' && !some) {
      const rate = notes.ex_limiter.cuts.length / layers.find(l => l.name === 'ex_limiter').s;
      if (rate < 10 || rate > 12) bad.push(`cummins: ${rate} fuel cuts a second`);
      for (const side of ['ex', 'in']) for (const track of ['on', 'off']) {
        const steps = layers.filter(l => l.side === side && l.track === track);
        if (steps.length !== 6 || steps.some((l, i) => i && l.at <= steps[i - 1].at))
          bad.push(`cummins ${side} ${track}: missing or crossed layers`);
        for (let rpm = 700; rpm <= 4100; rpm++) {
          if (!steps.some(l => rpm >= l.from && rpm < l.to && (!l.rise || rpm > l.rise[0]) && (!l.fall || rpm < l.fall[1]))) {
            bad.push(`cummins ${side} ${track}: gap at ${rpm} rpm`);
            break;
          }
        }
      }
    }
    for (const l of layers) {
      if (seen.has(l.nr)) continue; seen.add(l.nr); const file = fs.readdirSync(dir).find(f => f.startsWith(String(l.nr).padStart(2, '0') + '-')); if (!file) { if (!some) bad.push(`${id} ${l.name}: the sample is missing`); continue; } seenAll++; const all = readWav(path.join(dir, file)).channels, x = all[0], say = (ok, text) => { if (!ok) bad.push(`${id} ${l.name}: ${text}`); }, r = dB(rms(x)), crest = dB(peak(x)) - r, s = Math.max(...all.map(seam)), o = octaves(x).map(v => v.toFixed(0).padStart(4)).join('');
      if (x.length % 256) say(false, 'length is not a multiple of 256'); say(s < 1.5, `step at the seam (${s.toFixed(1)} times the sharpest steps inside)`);
      if (l.kind === 'engine') { const list = main === 3 ? [.5, 1, 1.5, 2, 2.5, 3, 4.5, 6, 7.5, 9, 12, 15, 18] : [.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16], q = orders(x, l.root, list), ref = q[list.indexOf(main)], half = Math.max(...halves.map(h => q[list.indexOf(h)] - ref)), c = cycles(x, l.root), on = l.track === 'on', w = swell(x, l.root, main);
        console.log(`${l.name.padEnd(16)}${String(l.at).padStart(5)} ${r.toFixed(1).padStart(5)} ${crest.toFixed(1).padStart(5)} ${c.alike.toFixed(2)} ${c.sway.toFixed(2)} ${s.toFixed(1).padStart(4)} | ${half.toFixed(0).padStart(4)} ${table ? '| ' + q.map(v => (v - ref).toFixed(0)).join(' ') + ' ' : ''}| ${w.toFixed(1).padStart(4)} |${o}`);
        if (on && l.at > 1500) say(w < 9, `the main note swells and sinks by ${w.toFixed(0)} dB, like a flanger`);
        say(c.alike < .975, `cycles are too alike, like an organ (${c.alike.toFixed(3)})`); say(c.alike > (on ? .45 : .2), `hardly any engine in the noise (${c.alike.toFixed(2)})`); say(half > -22, `no growl, half orders only ${half.toFixed(0)} dB`); say(half < 4, `half orders louder than the firing order (${half.toFixed(0)} dB)`); say(crest > 5.5, `pressed flat, crest ${crest.toFixed(1)} dB`); }
      else if (l.kind === 'limiter') { const b = bounce(x), f = free(x); console.log(`${l.name.padEnd(16)}${String(l.at).padStart(5)} ${r.toFixed(1).padStart(5)} ${crest.toFixed(1).padStart(5)}  tops ${b.perSecond.toFixed(1)}/s, loud ones ${b.loudPerSecond.toFixed(1)}/s, their level ±${b.topSd.toFixed(1)} dB, gaps ${b.dip.toFixed(1)} dB deep, ${b.gap.toFixed(0)} ms ± ${(100 * b.gapSd).toFixed(0)}%, bangs stand ${f.stand.toFixed(0)} dB free and fall ${f.fall.toFixed(0)} dB in 10 ms |${o}`);
        if (l.side === 'ex') { say(f.stand > 13, `bangs stand only ${f.stand.toFixed(0)} dB above the rest`); say(f.fall > 7, `bangs fall only ${f.fall.toFixed(0)} dB in 10 ms`); say(b.dip > 12, `gaps only ${b.dip.toFixed(1)} dB deep`); say(b.gapSd > .25, 'rhythm too even'); say(b.topSd > 2, 'bangs too alike'); say(crest > 9, `bangs do not stand out, crest ${crest.toFixed(1)} dB`); say(b.loudPerSecond > 5 && b.loudPerSecond < 16, `${b.loudPerSecond.toFixed(1)} loud bangs a second`); } }
      else console.log(`${l.name.padEnd(16)}      ${r.toFixed(1).padStart(5)} ${crest.toFixed(1).padStart(5)}           ${s.toFixed(1).padStart(4)} |${o}`);
    }
  }
  if (!seenAll) bad.push('no sample found, nothing was checked');
  console.log(bad.length ? '\nOut of bounds:\n  ' + bad.join('\n  ') : '\nAll within bounds.'); process.exitCode = bad.length ? 1 : 0;
}
module.exports = { orders, cycles, seam, bounce, free, swell };
