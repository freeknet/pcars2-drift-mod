// Finds which second of a filmed replay belongs to which metre of the lap: the replay changes its camera where the zones of the map begin,
// and runs/*.csv says when the car was there. Prints the offset, and with --metre the second in the video for places on the lap.
//   node --no-warnings film/sync.js <video name in build/film/raw> <csv> [--metre 480,500]
'use strict';
const fs = require('node:fs'), path = require('node:path'), { spawnSync } = require('node:child_process'), MOD = path.join(__dirname, '..');
function lapTimes(csv) { const [head, ...rows] = fs.readFileSync(csv, 'utf8').trim().split(/\r?\n/), h = head.split(','), t = h.indexOf('t'), s = h.indexOf('lineS'), v = h.indexOf('speed'); return rows.map(r => r.split(',')).map(r => ({ t: +r[t], s: +r[s], v: +r[v] })); }
function when(rows, metre) { const go = rows.findIndex(r => r.v > 1 && r.s < 30); for (let i = Math.max(1, go); i < rows.length; i++) if (rows[i - 1].s < metre && rows[i].s >= metre && rows[i].s - rows[i - 1].s < 20) return rows[i].t; return null; }
function cuts(video) { const r = spawnSync('ffmpeg', ['-hide_banner', '-i', video, '-vf', "fps=60,scale=320:-2,select='gt(scene,0.18)',showinfo", '-f', 'null', '-'], { encoding: 'utf8', windowsHide: true, maxBuffer: 1 << 28 }); return [...r.stderr.matchAll(/pts_time:([\d.]+)/g)].map(m => +m[1]); }
function sync(video, csv) {
  const rows = lapTimes(csv), cams = JSON.parse(fs.readFileSync(path.join(MOD, 'maps', 'Drift_Yard.json'), 'utf8')).cameras.filter(c => c.metre), want = cams.map(c => when(rows, c.from)).filter(t => t !== null), seen = cuts(video);
  const best = matchCuts(want, seen);
  return { ...best, of: want.length, seen, rows, at: m => { const t = when(rows, m); return t === null ? null : t + best.off; } };
}
function matchCuts(want, seen) {
  let best = { fits: -1 };
  for (const a of want) for (const b of seen) { const off = b - a, near = want.map(t => Math.min(...seen.map(c => Math.abs(c - off - t)))), good = near.filter(d => d < 0.25), fits = good.length, err = good.reduce((x, d) => x + d, 0) / fits; if (fits > best.fits || fits === best.fits && err < best.err) best = { off, fits, err }; }
  return best;
}
module.exports = { sync, lapTimes, when, matchCuts };
if (require.main === module) { const [v, c, , m] = process.argv.slice(2), r = sync(path.join(MOD, 'build', 'film', 'raw', v + '.mkv'), c); console.log(`${v}: second of the video = second of the recording ${r.off >= 0 ? '+' : ''}${r.off.toFixed(2)}. ${r.fits} of ${r.of} camera changes fit, ${(r.err * 1000).toFixed(0)} ms off in the mean`); if (m) for (const x of m.split(',')) console.log(`metre ${x}: ${r.at(+x)?.toFixed(2)} s`); }
