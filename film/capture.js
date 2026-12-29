// Films the window of the running game: 2560x1440, 120 pictures a second (half of them for normal speed, all for slow motion), with the sound of the PC.
//   node --no-warnings film/capture.js <name> --seconds 60 [--silent] [--quality 17]     writes build/film/raw/<name>.mkv, .wav and .json (when each began)
// Only the game's own window is taken, never the desktop. It must not be minimised. Nothing is pressed or changed in the game.
'use strict';
const fs = require('node:fs'), path = require('node:path'), { parseArgs } = require('node:util'), { spawn } = require('node:child_process');
const { values: v, positionals: [name] } = parseArgs({ allowPositionals: true, options: { seconds: { type: 'string', default: '30' }, silent: { type: 'boolean' }, quality: { type: 'string', default: '17' } } });
if (!name) { console.error('which name?'); process.exit(1); }
const dir = path.join(__dirname, '..', 'build', 'film', 'raw'), at = e => path.join(dir, name + e), seconds = +v.seconds; fs.mkdirSync(dir, { recursive: true });
// The video chip turns the colours with the older of the two usual tables (measured) and marks the file wrongly, so the mark is corrected.
const ff = spawn('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'info', '-stats_period', '5', '-f', 'lavfi', '-i', "gfxcapture=window_exe='(?i)pCARS2AVX':capture_cursor=0:max_framerate=1000", '-t', String(seconds), '-fps_mode', 'cfr', '-r', '120', '-c:v', 'hevc_nvenc', '-preset', 'p5', '-tune', 'hq', '-rc', 'constqp', '-qp', v.quality, '-g', '120', '-bsf:v', 'hevc_metadata=matrix_coefficients=5:video_full_range_flag=0:colour_primaries=1:transfer_characteristics=1', at('.mkv')], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
let log = '', began; ff.stderr.on('data', d => { log += d; if (!began && /Output #0|frame=/.test(log)) began = Date.now() / 1000; });
const snd = v.silent ? null : spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'sound.ps1'), '-Out', at('.wav'), '-Seconds', String(seconds + 2)], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
let heard = ''; snd?.stdout.on('data', d => heard += d); snd?.stderr.on('data', d => heard += d);
const end = p => p ? new Promise(r => p.on('close', r)) : 0;
Promise.all([end(ff), end(snd)]).then(([code]) => {
  const m = [...log.matchAll(/frame=\s*(\d+).*?dup=(\d+) drop=(\d+)/g)].pop(), sound = parseFloat(heard) || null; fs.writeFileSync(at('.json'), JSON.stringify({ seconds, pictureBegan: began, soundBegan: sound }));
  if (code || !m && !/frame=/.test(log)) { console.error(log.slice(-900)); process.exit(1); }
  console.log(`${name}: ${m ? `${m[1]} pictures, ${m[2]} double, ${m[3]} left out` : log.match(/frame=.*/g).pop().slice(0, 120)}. ${(fs.statSync(at('.mkv')).size / 1e6).toFixed(0)} MB. Sound: ${snd ? heard.trim().slice(0, 200) : 'none'}`);
});
