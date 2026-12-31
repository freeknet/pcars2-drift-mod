// Films one take: starts the game in the car, a script drives, then the replay is filmed from its beginning through the cameras of the track.
//   node --no-warnings --experimental-ffi film/take.js <name of the take>      with the options in film/takes.json
//   ... film/take.js all                                                        all of them, one after the other (about 3 minutes each)
//   ... film/take.js <new name> --car F40 --track yard --seconds 48 --time 18   one of your own. More options go to tools/go.js: --livery 2 --weather rain
// takes.json: car, track, seconds, time (whole hour), livery, weather, and drive: lap (default) = a sliding lap with tools/lap.js,
//   opening = the short film before the start instead of a replay, any other word = that test of tools/test-driver.js
// Before: tools/profile.js test, and film/Drift-Film.ini as the picture preset of ReShade. After: tools/profile.js restore. See film/README.md
'use strict';
const fs = require('node:fs'), path = require('node:path'), { spawn } = require('node:child_process'), { parseArgs } = require('node:util');
const MOD = path.join(__dirname, '..'), LIST = JSON.parse(fs.readFileSync(path.join(__dirname, 'takes.json'), 'utf8')), wait = s => new Promise(r => setTimeout(r, s * 1000));
const run = (file, args, show) => new Promise((ok, no) => { let out = ''; const p = spawn(process.execPath, ['--no-warnings', '--experimental-ffi', path.join(MOD, file), ...args.map(String)], { cwd: MOD, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const s of [p.stdout, p.stderr]) s.on('data', d => out += d); p.on('error', no); p.on('close', c => { const lines = out.split(/\r?\n/).filter(l => show?.test(l)); if (lines.length) console.log(lines.map(l => '  ' + l.trim()).join('\n')); c ? no(new Error(`${file} ended with ${c}: ${out.trim().slice(-300)}`)) : ok(out); }); });
async function take(name, t) {
  // Keep the exact lens and positions even if the next take reuses the folder.
  if (t.with && fs.existsSync(path.join(t.with, 'topdown.json'))) {
    const raw = path.join(MOD, 'build/film/raw');
    fs.mkdirSync(raw, { recursive: true });
    fs.copyFileSync(path.join(t.with, 'topdown.json'), path.join(raw, name + '.topdown.json'));
  }
  console.log(`${name}: ${t.car} on ${t.track}`); const start = [t.car, t.track, '--close', '--front', '--short-intro', '--limit', 100, ...['time', 'livery', 'weather', 'with'].flatMap(k => t[k] === undefined ? [] : ['--' + k, t[k]])];
  if (t.drive === 'opening') { const game = run('tools/go.js', start, /ready|error/i); await wait(t.wait ?? 21); await run('film/capture.js', [name, '--seconds', t.seconds], /pictures/); await game; return; }
  await run('tools/go.js', start, /ready|error/i); await wait(8);
  const lap = !t.drive || t.drive === 'lap'; if (lap) await run('tools/lap.js', ['--style', 'drift', '--countdown', 1, '--label', 'film-' + name], /Lap time|Cones|Stopped/); else await run('tools/test-driver.js', [t.drive, '--runs', 1, '--label', 'film-' + name], /Saved|!!/);
  // The pause menu. After a finished lap the replay is the third line, in a running session the fourth. y hides the bar of the replay.
  // All keys in one go: a program of its own for each key lost up to ten seconds of the replay on a busy PC.
  await wait(1.5); await run('tools/test-driver.js', ['keys', 'esc:150', 'wait:1000', ...Array(lap ? 2 : 3).fill(['down:200', 'wait:300']).flat(), 'enter:200', 'wait:1300', 'y:200']);
  await run('film/capture.js', [name, '--seconds', t.seconds], /pictures/);
}
(async () => {
  const text = { type: 'string' }, { values: v, positionals: [name] } = parseArgs({ allowPositionals: true, options: { car: text, track: text, seconds: text, time: text, livery: text, weather: text, with: text, drive: text } });
  if (!name) { console.log('Takes: ' + Object.keys(LIST).join(', ')); return; } const own = Object.keys(v).length > 0, names = name === 'all' ? Object.keys(LIST) : [name];
  for (const n of names) { const t = { ...LIST[n], ...(own ? v : {}) }; if (!t.car) throw new Error(`no take ${n} in film/takes.json, and no --car`); await take(n, { track: 'yard', seconds: 48, ...t }); }
})().catch(e => { console.error(e.message); process.exitCode = 1; });
