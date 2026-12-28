// Gives all our cars the game's normal traction control back, or takes it out again. Out is how the mod is built.
//   node tools/traction.js on|off|status        or double-click traction-control.cmd
// It changes four numbers in the chassis files of build/cars and runs the installer. The files in cars/ stay as they are, so the next
// full build has it off again. For one car alone, and to keep it: node tools/tune.js <car> set traction-control on
// --build <folder> works on another build folder and does not install (used for checking).
'use strict';
process.removeAllListeners('warning'); // Node announces the experimental part that the installer uses
const fs = require('fs'), path = require('path'), { spawnSync, execFileSync } = require('child_process');
const shcb = require('./shcb.js'), { TC_ON, TC_OFF } = require('./tune.js');
const MOD = path.resolve(__dirname, '..'), GAME = path.resolve(MOD, '..'), CHASSIS = 'vehicles/physics/chassis';

const fieldsOf = doc => Object.fromEntries(Object.keys(TC_ON).map(n => {
  const h = shcb.hash('TractionControl' + n), hits = doc.items.flatMap(i => i.fields || []).filter(f => f.h === h);
  if (hits.length !== 1) throw new Error(`TractionControl${n} is there ${hits.length} times`); return [n, hits[0]];
}));
const same = (f, v) => [].concat(f.v).every((x, i) => Math.abs(x - [].concat(v)[i]) < 1e-6);
function stateOf(file) {
  if (!fs.existsSync(file)) return 'not there';
  const f = fieldsOf(shcb.parse(fs.readFileSync(file))), is = set => Object.entries(set).every(([n, v]) => same(f[n], v));
  return is(TC_ON) ? 'on' : is(TC_OFF) ? 'off' : 'own numbers';
}

function main(argv) {
  const at = argv.indexOf('--build'), other = at >= 0 ? argv.splice(at, 2)[1] : null, [want = 'status'] = argv;
  if (!['on', 'off', 'status'].includes(want) || argv.length > 1) throw new Error('usage: node tools/traction.js on|off|status');
  const dir = path.join(other ? path.resolve(other) : path.join(MOD, 'build'), 'cars', CHASSIS), names = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => /^drift_.*\.cdfbin$/i.test(f)) : [];
  if (!names.length) throw new Error(`No built cars in ${dir}. Build them first: docs/README.md`);
  if (want === 'status') { for (const n of names) console.log(`${path.parse(n).name.padEnd(18)} in the game: ${stateOf(path.join(GAME, CHASSIS, n)).padEnd(12)} in the build: ${stateOf(path.join(dir, n))}`); return; }
  if (!other && /^"pcars2(avx)?\.exe"/im.test(execFileSync('tasklist', ['/FO', 'CSV', '/NH'], { encoding: 'latin1', maxBuffer: 2 ** 26 }))) throw new Error('Project CARS 2 is running. Close it first, then do this again.');
  // Everything is worked out before the first file is written, so a fault leaves all cars as they were.
  const jobs = names.map(n => { const file = path.join(dir, n), doc = shcb.parse(fs.readFileSync(file)), f = fieldsOf(doc); for (const [k, v] of Object.entries(want === 'on' ? TC_ON : TC_OFF)) shcb.setValue(f[k], v); return { file, bytes: shcb.build(doc) }; });
  for (const j of jobs) fs.writeFileSync(j.file, j.bytes);
  console.log(`Traction control ${want} in ${jobs.length} cars.`);
  if (other) return;
  const manifest = path.join(MOD, 'backup/manifest.json'), now = fs.existsSync(manifest) ? JSON.parse(fs.readFileSync(manifest, 'utf8')) : null;
  if (now?.state !== 'installed' || now.stage === 'A1') return console.log('The cars are not installed, so nothing changed in the game. Install them with install.cmd.');
  const r = spawnSync(process.execPath, [path.join(__dirname, 'install.js'), 'install', '--stage', now.stage], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('The installer stopped, see above. If it says it took everything back, the mod is out now: solve what it names, then run install.cmd and choose 3.');
  console.log(want === 'on' ? 'Traction control works again, as strongly as the game\'s own setting says: Options, Driving Aids, Low or High.' : 'Traction control is off again, whatever the game\'s menu says.');
}
module.exports = { stateOf };
if (require.main === module) { try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; } }
