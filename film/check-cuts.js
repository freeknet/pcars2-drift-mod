// Finds camera changes in the finished film that are not a cut of timeline.js: a replay camera that jumps in shortly before a cut is easy to miss by eye.
//   node --no-warnings film/check-cuts.js [film.mp4]
// Always listed and right: the fast pieces of the build scene (6.6 to 13.2 s), the replay cameras in the long lap (55.0, 57.4 and 59.1 s) and the hit of the end card (76.6 s).
'use strict';
const path = require('node:path'), { spawnSync } = require('node:child_process'), cuts = require('./timeline.js').clips.map(c => Math.round(c.at * 60));
const film = process.argv[2] || path.join(__dirname, '..', 'build', 'film', 'film.mp4');
const r = spawnSync('ffmpeg', ['-v', 'error', '-i', film, '-vf', 'scale=320:-2,tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-', '-f', 'null', '-'], { maxBuffer: 1e9, windowsHide: true });
const v = [...String(r.stdout).matchAll(/YAVG=([\d.]+)/g)].map(m => +m[1]); if (!v.length) { console.error('No pictures in ' + film); process.exit(1); }
let found = 0;
for (let i = 6; i < v.length - 6; i++) { // a jump: far more change than in the pictures around it
  const usual = [...v.slice(i - 5, i - 1), ...v.slice(i + 2, i + 6)].sort((a, b) => a - b)[4]; if (v[i] <= 6 || v[i] <= usual * 2.6 || v[i] < v[i - 1] || v[i] < v[i + 1]) continue;
  const away = cuts.map(c => i - c).sort((a, b) => Math.abs(a) - Math.abs(b))[0]; if (Math.abs(away) > 1) { found++; console.log(`${(i / 60).toFixed(2)} s  ${away > 0 ? away + ' pictures after' : -away + ' pictures before'} a cut`); }
}
console.log(`${v.length + 1} pictures, ${found} jumps that are no cut of the timeline`);
