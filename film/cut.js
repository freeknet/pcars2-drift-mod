// Cuts the pieces the film needs out of the raw takes: right colours, 60 pictures a second, H.264 with short groups so that every picture is found quickly.
//   node --no-warnings film/cut.js film/shots.json [only this name ...]
// shots.json: { "f40-a": { "take": "f40-l1", "metre": 455 or "from": 21.3, "long": 3, "slow": true, "sound": true } }
//   metre: where the car is on the lap when the piece begins (film/sync.js finds the second). slow keeps all 120 pictures of a second, for slow motion in the film.
//   The game does not draw 60 different pictures in every second. Where more than 2 % of a piece are the same picture twice, those are worked out new from their neighbours, or the film would judder.
//   crop [x, y, width, height], as parts of the picture: only this part, for takes filmed while driving, where the game's display is in the picture.
//   early: so many seconds before that place. sound: also writes build/film/clips/<name>.wav, the game's own sound for the same moment, all pieces brought to the same loudness (-18 dB in the mean)
'use strict';
const fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process'), { sync } = require('./sync.js');
const MOD = path.join(__dirname, '..'), RAW = path.join(MOD, 'build', 'film', 'raw'), OUT = path.join(MOD, 'build', 'film', 'clips'), KEEP = path.join(MOD, 'build', 'film', 'sync.json');
const [list, ...only] = process.argv.slice(2), shots = JSON.parse(fs.readFileSync(list, 'utf8')), known = fs.existsSync(KEEP) ? JSON.parse(fs.readFileSync(KEEP, 'utf8')) : {}; fs.mkdirSync(OUT, { recursive: true });
const run = a => new Promise((ok, no) => { const p = spawn('ffmpeg', ['-y', '-hide_banner', '-v', 'error', ...a], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] }); let e = ''; p.stderr.on('data', d => e += d); p.on('close', c => c ? no(new Error(e.slice(-400))) : ok()); });
const ENCODE = ['-c:v', 'h264_nvenc', '-preset', 'p6', '-rc', 'constqp', '-qp', '14', '-g', '15', '-bf', '0'];
const doubles = file => new Promise((ok, no) => { const p = spawn('ffmpeg', ['-v', 'error', '-i', file, '-vf', 'scale=640:-2,tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-', '-f', 'null', '-'], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }); let o = ''; p.stdout.on('data', d => o += d); p.on('error', no);
  p.on('close', () => { const v = [...o.matchAll(/YAVG=([\d.]+)/g)].slice(1).map(m => +m[1]); ok(v.filter(x => x < 0.045).length / Math.max(1, v.length)); }); });
const loud = (file, from, long) => new Promise(ok => { const p = spawn('ffmpeg', ['-hide_banner', '-ss', from.toFixed(3), '-t', String(long), '-i', file, '-af', 'volumedetect', '-f', 'null', '-'], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] }); let e = ''; p.stderr.on('data', d => e += d); p.on('close', () => ok(+(e.match(/mean_volume: (-?[\d.]+)/) || [0, -18])[1])); });
async function even(file, fps) { const part = await doubles(file); if (part <= 0.02) return part; const next = file.replace(/\.mp4$/, '.even.mp4');
  await run(['-i', file, '-vf', `mpdecimate=max=4:hi=300:lo=120:frac=0.2,minterpolate=fps=${fps}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=fdiff`, ...ENCODE, next]); fs.renameSync(next, file); return part; }
function start(shot) { // the second in the take
  if (shot.from !== undefined) return shot.from; const csv = fs.readdirSync(path.join(MOD, 'runs')).filter(f => f.endsWith(`-film-${shot.take}.csv`)).sort().pop(); if (!csv) throw new Error('no recording for ' + shot.take);
  const file = path.join(MOD, 'runs', csv); known[shot.take] ??= (() => { const r = sync(path.join(RAW, shot.take + '.mkv'), file); if (r.fits < r.of * 0.6) console.log(`${shot.take}: only ${r.fits} of ${r.of} camera changes fit, look at it`); return { off: r.off, csv }; })();
  const { when, lapTimes } = require('./sync.js'), t = when(lapTimes(file), shot.metre); if (t === null) throw new Error(`the car was never at metre ${shot.metre}`); return t + known[shot.take].off;
}
(async () => {
  const names = Object.keys(shots).filter(n => !only.length || only.includes(n)), info = {}; let i = 0;
  const work = async () => { while (i < names.length) { const n = names[i++], s = shots[n], from = Math.max(0, start(s) - (s.early || 0)), long = s.long || 3, src = path.join(RAW, s.take + '.mkv');
    await run(['-ss', from.toFixed(3), '-t', (long + 0.1).toFixed(3), '-i', src, '-an', '-vf', `setparams=colorspace=bt470bg:range=tv,fps=${s.slow ? 120 : 60}:round=near,${s.crop ? `crop=${['iw*' + s.crop[2], 'ih*' + s.crop[3], 'iw*' + s.crop[0], 'ih*' + s.crop[1]].join(':')},` : ''}scale=in_color_matrix=bt601:in_range=tv:out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv`, ...ENCODE, path.join(OUT, n + '.mp4')]); const part = await even(path.join(OUT, n + '.mp4'), s.slow ? 120 : 60);
    if (s.sound) { const j = JSON.parse(fs.readFileSync(path.join(RAW, s.take + '.json'), 'utf8')); await run(['-ss', Math.max(0, from + (j.pictureBegan - j.soundBegan)).toFixed(3), '-t', String(long + 0.1), '-i', path.join(RAW, s.take + '.wav'), '-af', `volume=${Math.min(26, -18 - await loud(path.join(RAW, s.take + '.wav'), Math.max(0, from + (j.pictureBegan - j.soundBegan)), long)).toFixed(1)}dB,alimiter=limit=0.8:attack=2:release=80:level=0`, '-c:a', 'pcm_s24le', path.join(OUT, n + '.wav')]); }
    info[n] = { ...s, from: +from.toFixed(3), recording: known[s.take] ? { csv: known[s.take].csv, from: +(from - known[s.take].off).toFixed(3) } : null }; console.log(`${n}: ${s.take} from ${from.toFixed(2)} s${part > 0.02 ? `, ${Math.round(part * 100)} % doubled, repaired` : ''}`); } };
  await Promise.all(Array.from({ length: 6 }, work)); const at = path.join(OUT, 'clips.json'), all = fs.existsSync(at) ? JSON.parse(fs.readFileSync(at, 'utf8')) : {}; fs.writeFileSync(at, JSON.stringify({ ...all, ...info }, null, 1)); fs.writeFileSync(KEEP, JSON.stringify(known, null, 1));
})().catch(e => { console.error(e.message); process.exitCode = 1; });
