// Builds build/cars and build/lists with the Drift F40 at one test step. The other drift cars stay as they are.
//   node --no-warnings --experimental-ffi build/tests/f40-steps/make.js <1|2|3|4> [--packed] [--stock-handling] [--gold <1|2>]
// --packed puts the body kit into the car's own livery archive. --stock-handling gives step 1 the donor's physics, unchanged.
// --gold gives the wheels of step 3 or 4 our own brushed gold, in one of two ways (kit/f40/wheel-material/README.md).
// Each step is made from cars/Drift_F40.json and the kit as they are now. Step 4 is the normal build.
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const MOD = path.resolve(__dirname, '../../..'), specs = path.join(__dirname, 'specs');
const [first, ...options] = process.argv.slice(2), step = +first, g = options.indexOf('--gold'), gold = g < 0 ? 0 : +options.splice(g, 2)[1], packed = options.includes('--packed'), stock = options.includes('--stock-handling');
const unknown = options.find(o => !['--packed', '--stock-handling'].includes(o));
if (![1, 2, 3, 4].includes(step) || unknown || stock && step !== 1 || g >= 0 && (step < 3 || ![1, 2].includes(gold))) {
  console.log((unknown ? `Unknown option ${unknown}. ` : stock ? '--stock-handling is for step 1 only. ' : g >= 0 ? '--gold is for steps 3 and 4 and needs a 1 or a 2 after it. ' : '') + 'Usage: <1|2|3|4> [--packed], or 1 --stock-handling, or <3|4> --gold <1|2>. Nothing was built.'); process.exit(1);
}

const spec = JSON.parse(fs.readFileSync(path.join(MOD, 'cars', 'Drift_F40.json'), 'utf8'));
const nodes = JSON.parse(fs.readFileSync(path.join(MOD, spec.kit.parts), 'utf8')).nodes, bodies = nodes.filter(n => n.parent === 'body');
const front = bodies.find(n => /FRONT/.test(n.part)) || bodies[0], wheels = nodes.filter(n => n.replaces);
if (step === 1) delete spec.kit;
if (step === 2) spec.kit.only = [front.part];
if (step === 3) spec.kit.only = [front, ...wheels].map(n => n.part);
if (step < 4) { spec.liveries = false; if (spec.kit) { delete spec.kit.exhausts; delete spec.kit.gold; } }
if (gold) spec.kit.gold = gold;
if (step < 3) delete spec.wheels; // the physics keeps the stock wheel position as long as the stock wheels are shown
if (stock) {
  for (const k of ['chassis', 'engine', 'gearbox', 'suspension', 'turbo', 'tyre', 'physicsFrom', 'torqueScale', 'menuPower']) delete spec[k];
  const lists = fs.readFileSync(path.join(MOD, 'extracted/PHYSICSPERSISTENT/vehicles/physics/driveline/driveline.rg'), 'latin1'); // the donor's own drivetrain type
  spec.driveline = { contents: lists.match(new RegExp(`name\\s+"${spec.donor}"\\s+contents\\s+(\\S+)`, 'i'))[1], 'dl:minhz': 3000 };
}

fs.rmSync(specs, { recursive: true, force: true }); fs.mkdirSync(specs);
for (const f of fs.readdirSync(path.join(MOD, 'cars'))) if (f.endsWith('.json') && f !== 'Drift_F40.json') fs.copyFileSync(path.join(MOD, 'cars', f), path.join(specs, f));
fs.writeFileSync(path.join(specs, 'Drift_F40.json'), JSON.stringify(spec, null, 2));
const r = spawnSync(process.execPath, ['--no-warnings', '--experimental-ffi', path.join(MOD, 'tools', 'build-cars.js'), '--specs', specs, ...(packed ? ['--packed'] : [])], { encoding: 'utf8' });
fs.rmSync(specs, { recursive: true, force: true });
if (r.status !== 0) { console.error(`${r.stderr || r.stdout || r.error}\nStep ${step} was NOT built. Do not install now, build/cars does not hold this step.`); process.exit(1); }
const text = r.stdout, at = text.indexOf('Drift_F40 (from'), own = text.slice(at, text.indexOf('\n\n', at)), kit = /kit: .*/.exec(own), rims = /wheels: our own.*/.exec(own);
console.log(`Step ${step} is built${stock ? ', with the stock car\'s handling' : ''}.`);
console.log(`Drift F40: ${kit ? kit[0] : 'stock looks, no kit'}`);
if (rims) console.log(rims[0][0].toUpperCase() + rims[0].slice(1));
if (spec.kit) console.log('Parts: ' + (spec.kit.only || nodes.map(n => n.part)).join(', '));
console.log('\nNow run install.cmd in the _DriftMod folder and choose 2 (cars).');
