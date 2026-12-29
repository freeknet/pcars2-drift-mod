// Builds single cars and puts them into build/cars, without touching the other cars there. For when somebody else works on another car.
//   node tools/rebuild.js f40 [rx7 ...] [--out <copy of build/>]
// A new car, or a change of its driveline record, needs the full build: these change the shared lists. This tool then stops and changes nothing.
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const MOD = path.resolve(__dirname, '..'), fail = m => { throw new Error(m); };
const filesOf = dir => fs.readdirSync(dir, { recursive: true }).filter(f => fs.statSync(path.join(dir, f)).isFile());
// One record of a driveline list: from its RECORD line to the next one.
const record = (text, id) => { const all = text.replace(/\r/g, '').split(/^(?=RECORD )/m).find(r => new RegExp(`^\\s*name "${id}"`, 'mi').test(r)); return all && all.trim(); };

function main(argv) {
  const at = argv.indexOf('--out'), out = at < 0 ? path.join(MOD, 'build') : path.resolve(argv.splice(at, 2)[1]), done = path.join(out, 'cars'), work = path.join(out, 'rebuild'), all = fs.readdirSync(path.join(MOD, 'cars')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
  if (!argv.length) fail('usage: node tools/rebuild.js <car> [<car> ...] [--out <copy of build/>]');
  const ids = argv.map(w => { const hits = all.filter(i => i.toLowerCase().includes(w.toLowerCase())); return hits.length === 1 ? hits[0] : fail(`"${w}" fits ${hits.length ? hits.join(' and ') : 'no car'}`); });
  if (!fs.existsSync(done)) fail(`There is no ${done} yet. Do a full build first: tools/build-cars.js`);
  const mine = id => f => f.toLowerCase().split(/[\\/]/).some(p => p.startsWith(id.toLowerCase())), old = filesOf(done);
  const clear = () => fs.rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  // The builder only sees the cars it is given, so two cars with one set of event names would slip through here.
  const sounds = all.map(id => ({ id, own: JSON.parse(fs.readFileSync(path.join(MOD, 'cars', id + '.json'), 'utf8')).sound })).filter(c => c.own?.samples), twin = (a, b) => a.id !== b.id && a.own.eventNames.toLowerCase() === b.own.eventNames.toLowerCase();
  for (const a of sounds) { const b = sounds.find(c => twin(a, c)); if (b && [a.id, b.id].some(id => ids.includes(id))) fail(`${a.id} and ${b.id} both use the "eventNames" ${a.own.eventNames}. FMOD would play only one of them`); }
  clear(); fs.mkdirSync(path.join(work, 'specs'), { recursive: true });
  try {
    for (const id of ids) {
      const crd = old.find(f => path.basename(f).toLowerCase() === id.toLowerCase() + '.crd') || fail(`${id} is not in ${done} yet. A new car needs the full build: tools/build-cars.js`);
      const spec = JSON.parse(fs.readFileSync(path.join(MOD, 'cars', id + '.json'), 'utf8'));
      spec.xlastId = +fs.readFileSync(path.join(done, crd), 'latin1').match(/<prop name="XLASTID" data="(\d+)"/)[1]; // the number it has among all cars
      fs.writeFileSync(path.join(work, 'specs', id + '.json'), JSON.stringify(spec));
      if (fs.existsSync(path.join(MOD, 'cars', id))) fs.cpSync(path.join(MOD, 'cars', id), path.join(work, 'specs', id), { recursive: true });
    }
    const r = spawnSync(process.execPath, ['--no-warnings', '--experimental-ffi', path.join(__dirname, 'build-cars.js'), '--specs', path.join(work, 'specs'), '--out', work, '--sounds', path.join(out, 'sound', 'cache')], { encoding: 'utf8', maxBuffer: 2 ** 26 });
    if (r.status !== 0) fail('The build failed, build/cars is unchanged.\n' + (r.stderr || r.error || r.stdout));
    const notes = r.stdout.split('\n').filter(l => /NOTE/.test(l)); if (notes.length) fail('build/cars is unchanged. The builder says:\n' + notes.join('\n'));
    const fresh = filesOf(path.join(work, 'cars')), stray = fresh.filter(f => !ids.some(id => mine(id)(f))); if (stray.length) fail(`build/cars is unchanged: ${stray[0]} does not carry the name of its car`);
    const list = n => dir => fs.readFileSync(path.join(dir, 'lists', n + '.add.txt'), 'latin1'), rg = list('driveline');
    for (const id of ids) if (record(rg(work), id) !== record(rg(out), id)) fail(`The driveline record of ${id} has changed. That needs the full build: tools/build-cars.js`);
    let changed = 0, gone = 0;
    for (const f of old) if (ids.some(id => mine(id)(f)) && !fresh.includes(f)) { fs.rmSync(path.join(done, f)); gone++; }
    for (const f of fresh) {
      const from = path.join(work, 'cars', f), to = path.join(done, f); if (fs.existsSync(to) && fs.statSync(from).size === fs.statSync(to).size && fs.readFileSync(from).equals(fs.readFileSync(to))) continue;
      fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); changed++;
    }
    console.log(`${ids.join(', ')}: ${changed} files new or changed, ${gone} removed, ${fresh.length - changed} as before. The other cars were not touched.`);
  } finally { clear(); }
}
if (require.main === module) { try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; } }
