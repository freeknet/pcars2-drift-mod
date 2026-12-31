// Tests tools/tune.js and the car specs. node tools/test-tune.js [scratch folder]   a few minutes, changes nothing in cars/ or build/
'use strict';
process.removeAllListeners('warning');
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), { spawnSync } = require('child_process');
const T = require('./tune.js'), vdfm = require('./vdfm.js'), shcb = require('./shcb.js'), builder = require('./build-cars.js'), { steering } = require('./steering.js');
const MOD = path.resolve(__dirname, '..'), CARS = path.join(MOD, 'cars'), root = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'tune-test')), SPECS = path.join(root, 'specs'), OUT = path.join(root, 'out');
let good = 0; const bad = [];
const ok = (yes, what) => { if (yes) good++; else { bad.push(what); console.log('  FAILED: ' + what); } };
const near = (a, b, t) => Math.abs(a - b) <= t * Math.max(1e-6, Math.abs(b));
const files = dir => fs.readdirSync(dir, { recursive: true }).filter(f => fs.statSync(path.join(dir, f)).isFile()).sort();
const hashes = dir => Object.fromEntries(files(dir).map(f => [f, crypto.createHash('sha1').update(fs.readFileSync(path.join(dir, f))).digest('hex')]));
const node = (file, ...args) => spawnSync(process.execPath, ['--no-warnings', '--experimental-ffi', path.join(__dirname, file), ...args], { encoding: 'utf8' });
const tune = (...args) => { const r = node('tune.js', '--specs', SPECS, '--out', OUT, ...args); return { code: r.status, text: r.stdout + r.stderr }; };
const without = (process.argv[3] || '').toLowerCase().split(',').filter(Boolean); // cars somebody else has half finished: test-tune.js <scratch folder> delorean
const ids = fs.readdirSync(CARS).filter(f => f.endsWith('.json') && !without.some(w => f.toLowerCase().includes(w))).map(f => f.slice(0, -5)).sort(), specOf = id => JSON.parse(fs.readFileSync(path.join(CARS, id + '.json'), 'utf8'));
const fresh = () => { fs.rmSync(SPECS, { recursive: true, force: true }); fs.mkdirSync(SPECS, { recursive: true }); for (const id of ids) fs.copyFileSync(path.join(CARS, id + '.json'), path.join(SPECS, id + '.json')); };
const readings = spec => { const car = T.loadCar(spec), f = T.figures(car); return Object.fromEntries(Object.entries(T.KNOBS).filter(([, k]) => !k.has || k.has(car)).map(([n, k]) => [n, k.read(car, f)])); };
const before = JSON.stringify(hashes(CARS));
fs.rmSync(root, { recursive: true, force: true }); fresh();

const stockNames = fs.readFileSync(path.join(T.BOOT, 'vehicles/vehiclelist.lst'), 'latin1').split(/\r?\n/).filter(Boolean).map(l => l.split('\\').pop().replace(/\.crd$/i, ''));
console.log('Engine formula against the menu figures of the stock cars');
{
  const rows = [];
  for (const name of stockNames) {
    const car = T.loadCar({}, name), menu = vdfm.parseHrdf(fs.readFileSync(path.join(T.PERS, 'statistics', car.donor.physics.toLowerCase() + '.mrdf'))).sections[0].data;
    if (T.stockVdfm(car.donor.physics).parts.hybrid) continue; // electric motors are not in the formula
    const e = T.engineOf(car); rows.push({ name, turbo: !!car.turbo, hp: e.hp / menu.readFloatLE(0x28), Nm: e.Nm / (menu.readFloatLE(0x24) * 1.35582) });
  }
  const median = a => a.sort((x, y) => x - y)[a.length >> 1], within = (a, t) => a.filter(x => Math.abs(x - 1) <= t).length / a.length;
  for (const [what, set, share] of [['no turbo', rows.filter(r => !r.turbo), 0.95], ['turbo', rows.filter(r => r.turbo), 0.75]]) for (const k of ['Nm', 'hp']) {
    const a = set.map(r => r[k]), m = median(a), w = within(a, 0.1);
    console.log(`  ${what}, ${k}: ${a.length} cars, median ${m.toFixed(3)} of the menu figure, ${(100 * w).toFixed(0)} percent of cars within 10 percent`);
    ok(near(m, 1, 0.01) && w >= share, `formula for ${what} ${k}`);
  }
}

console.log('Garage setups: in nearly every stock car one of the setups has the same value as the plain file');
{
  const cars = stockNames.map(n => T.loadCar({}, n)).filter(c => c.setups.length);
  for (const [sec, name] of [['[CONTROLS]', 'SteerRatio'], ['[CONTROLS]', 'HandbrakePress'], ['[CONTROLS]', 'TractionControlSlip'], ['[GENERAL]', 'CGRear'], ...['LeftCaster', 'RearToeIn', 'FrontAntiSway', 'RearAntiSway'].map(n => ['[Suspension]', n]), ...['[FrontLeft]', '[RearLeft]'].flatMap(s => ['Pressure', 'Camber', 'Spring'].map(n => [s, n]))]) {
    const used = cars.filter(c => c.chassis[sec][name + 'Range']?.[2] > 0 && c.chassis[sec][name + 'Setting'] > 0), step = c => { const r = c.chassis[sec][name + 'Range']; return Math.abs(r[1]) * Math.max(0.5, r[2] / 100) * 1.01; };
    const same = used.filter(c => { const plain = T.valueOf({ ...c, setups: [] }, 'chassis', sec, name); return c.setups.some((_, i) => Math.abs(T.valueOf(c, 'chassis', sec, name, i) - plain) <= step(c)); });
    ok(used.length > 40 && same.length / used.length > 0.9, `setup byte for ${sec} ${name}: ${same.length} of ${used.length}`);
  }
}

// The game drives with the car's own setting, not with the garage setup (measured with a wheel on 31 December 2026: 5.0 where the setups said 8.5).
// More than 900 degrees and a common wheel never reaches full lock, much less and the car is twitchy.
console.log('Steering wheel: own setting and garage setups agree, full lock within 900 degrees');
for (const id of ids) {
  const car = T.loadCar(specOf(id)), own = T.valueOf({ ...car, setups: [] }, 'chassis', '[CONTROLS]', 'SteerRatio'), turn = 2 * own * T.valueOf({ ...car, setups: [] }, 'chassis', '[CONTROLS]', 'SteerLock');
  ok(Math.abs(own - T.valueOf(car, 'chassis', '[CONTROLS]', 'SteerRatio')) < 0.01, `${id} steering ratio: own ${own}, first garage setup ${T.valueOf(car, 'chassis', '[CONTROLS]', 'SteerRatio')}`); ok(turn >= 800 && turn <= 900, `${id} needs ${turn.toFixed(0)} degrees of wheel from lock to lock`);
}

console.log('Roles');
{
  const all = Object.fromEntries(ids.map(id => { const car = T.loadCar(specOf(id)); return [id, car.setups.map((_, i) => T.figures(car, i))]; })), grip = (f, g) => f.gears[g].push / f.tyreGrip;
  const easy = all.Drift_MX5_Easy, rest = Object.entries(all).filter(([id]) => id !== 'Drift_MX5_Easy');
  for (const [id, [f]] of rest) { ok(grip(f, 1) > 1.3 && grip(f, 1) < 1.6 && grip(f, 2) > 0.95 && grip(f, 2) < 1.2, `${id} push in second and third`); ok(grip(easy[0], 1) < 0.8 * grip(f, 1) && grip(easy[0], 2) < 0.9 * grip(f, 2), `the easy car pushes less than ${id}`); ok(easy.every(e => e.ratio <= f.ratio && e.lock >= f.lock), `the easy car steers as quickly as ${id}`); }
  ok(easy.every(e => grip(e, 1) > 0.9), 'the easy car can still hold wheelspin in second');
  ok(easy.every(e => near(e.engine.hp, easy[0].engine.hp, 1e-6)), 'both setups of the easy car have the same power');
  for (const [id, fs_] of Object.entries(all)) for (const f of fs_) ok(f.clutchNm >= 1.1 * f.engine.Nm && f.handbrakeHold > 1.2 && f.handbrakeHold < 2, `${id} clutch and handbrake`);
  // Traction control on High allows 0.8 x slider (at most 1) + SlipBase x (1 - speed / FallOffSpeed) of wheelspin, see docs/handling.md, section 3.
  // The game compares the wheels with the car's whole speed, so in a slide of 55 degrees they already "spin" by 1 - cos 55 = 0.43 more. Measured in the game: 27 December 2026.
  for (const id of ids) { const car = T.loadCar(specOf(id)), c = car.chassis['[CONTROLS]'], [, second, third] = T.figures(car).gears.map(g => g.kmh), wheels = (slider, kmh, angle = 0) => kmh * (Math.cos(angle / 57.3) + Math.min(1, 0.8 * slider) + c.TractionControlSlipBase * Math.max(0, 1 - kmh / (1.60934 * c.TractionControlFallOffSpeed)));
    for (const i of car.setups.keys()) { const at = T.valueOf(car, 'chassis', '[CONTROLS]', 'TractionControlSlip', i); ok([10, 20].every(v => wheels(at, v) >= 5 * v) && [30, 40, 50, 60, 80, 100].every(v => wheels(at, v) >= Math.min(150, third)), `${id}, setup ${i + 1}: traction control never cuts by default`); ok([30, 50, 70, 80, 90].every(v => wheels(at, v, 55) >= Math.min(130, second)) && wheels(at, 80, 45) >= Math.min(170, third), `${id}, setup ${i + 1}: nor in a wide slide`); }
    ok(wheels(c.TractionControlSlipRange[0], 95) < 105, `${id}: at the left end of the slider traction control limits wheelspin at speed`); }
}

console.log('Steering: no car comes close to a dead point of its front suspension');
{
  // The rods as the builder makes them. "wheels" in a spec moves a whole axle, which does not change the shape.
  const quiet = Object.assign(() => {}, { warn() {} }), rodsOf = (spec, values = spec.suspension) => {
    const from = spec.physicsFrom?.suspension, physics = from ? builder.carInfo(from).ref('Vehicle Physics Model') : T.loadCar(spec).donor.physics, doc = shcb.parse(builder.read(`vehicles\\physics\\suspension\\${T.stockVdfm(physics).parts.suspension}.sdfbin`));
    if (values) builder.applyValues(doc, 'suspension', values, quiet); return steering(shcb.toText(doc));
  }, gain = (rods, lock) => rods.at(lock)?.gain ?? Infinity; // Infinity: the wheels cannot turn that far
  for (const id of ids) {
    const spec = specOf(id), car = T.loadCar(spec), f = T.figures(car), rods = rodsOf(spec), most = T.limitsOf(id, 'lock', car, f)[1];
    ok(gain(rods, f.lock) <= 3, `${id}: gain ${gain(rods, f.lock).toFixed(2)} at its lock of ${f.lock} degrees`); ok(gain(rods, most) <= 3, `${id}: gain ${gain(rods, most).toFixed(2)} at the highest lock tune.js allows, ${most} degrees`);
  }
  for (const id of ['Drift_BMW_1M', 'Drift_Escort', 'Drift_Mustang66', 'Drift_R34']) { const spec = specOf(id); ok(gain(rodsOf(spec, null), T.figures(T.loadCar(spec)).lock) > 3, `${id} with the stock tie rods is judged as bad`); }
  fs.rmSync(SPECS, { recursive: true, force: true }); fs.mkdirSync(SPECS, { recursive: true }); const stock = specOf('Drift_BMW_1M'); delete stock.suspension; fs.writeFileSync(path.join(SPECS, 'Drift_BMW_1M.json'), JSON.stringify(stock));
  const r = node('build-cars.js', '--specs', SPECS, '--out', OUT, '--check'); ok(r.status === 1 && /Drift_BMW_1M.*stop dead at full lock/.test(r.stderr), 'the builder refuses the BMW with the stock tie rods: ' + r.stderr);
}

console.log('Every value of every car, one step and all the way');
const FOLLOW = { power: f => f.engine.hp, gearing: f => f.gears[2].kmh, lock: f => f.lock, ratio: f => f.ratio, handbrake: f => f.handbrakeNm, 'front-bar': f => f.frontRoll, 'rear-bar': f => -f.frontRoll, 'rear-weight': f => f.rear, inertia: f => f.yawInertia };
for (const id of ids) {
  const spec = specOf(id), start = readings(spec); ok(T.toText(spec) + '\n' === fs.readFileSync(path.join(CARS, id + '.json'), 'utf8'), `${id}: the file is written back unchanged`);
  for (const name of Object.keys(start)) for (const dir of [1, -1]) {
    const c = T.change(spec, name, { dir }), what = `${id} ${dir > 0 ? 'more' : 'less'} ${name}`; if (c.stuck) continue;
    const now = readings(c.spec), slack = name === 'gearing' ? 0.006 : 1e-3;
    ok((now[name] - start[name]) * dir > 0 && near(now[name], c.to, 1e-9), what + ' goes the right way');
    // Only that value moves. Weight and tyre load change what locks the wheels; weight and yaw inertia limits belong together.
    for (const other of Object.keys(start)) if (other !== name && !(other === 'handbrake' && name === 'rear-weight')) ok(near(now[other], start[other], 1e-5), `${what} leaves ${other} alone`);
    const a = T.loadCar(spec), b = T.loadCar(c.spec), [low, high] = T.limitsOf(id, name, a, T.figures(a));
    for (const i of FOLLOW[name] ? a.setups.keys() : []) { const d = (FOLLOW[name](T.figures(b, i)) - FOLLOW[name](T.figures(a, i))) * dir; ok(d > 0 || d === 0 && name === 'rear-bar', `${what}: garage setup ${i + 1} follows`); } // a setup may have no rear bar at all
    let s = c.spec, last = now[name], n = 0; for (let m; n < 80 && !(m = T.change(s, name, { dir })).stuck; n++) { s = m.spec; last = m.to; }
    ok(n < 80 && last >= low - slack * Math.abs(low) - 1e-6 && last <= high * (1 + slack) + 1e-6, `${what} stops at its limit (${last}, ${low} to ${high})`);
  }
}

console.log('The builder accepts every value at its limits, and power in small steps');
for (const dir of [1, -1]) for (let n = 1; n <= 4; n++) { // some torque scales used to be refused, 0.9259 on the F40 and the R34 for example
  fresh();
  for (const id of ids) { let s = specOf(id); for (let i = 0; i < n; i++) s = T.change(s, 'power', { dir }).spec || s; s = T.change(s, 'engine-braking', { dir }).spec || s; fs.writeFileSync(path.join(SPECS, id + '.json'), T.toText(s) + '\n'); }
  const r = node('build-cars.js', '--specs', SPECS, '--out', OUT, '--check'); ok(r.status === 0, `builder check, power changed ${n} times: ` + r.stderr);
}
for (const dir of [1, -1]) {
  fresh();
  for (const id of ids) { let s = specOf(id); for (const name of Object.keys(T.KNOBS)) for (let i = 0, c; i < 80 && !(c = T.change(s, name, { dir })).stuck; i++) s = c.spec; fs.writeFileSync(path.join(SPECS, id + '.json'), T.toText(s) + '\n'); }
  const r = node('build-cars.js', '--specs', SPECS, '--out', OUT, '--check'); ok(r.status === 0 && r.stdout.includes(`${ids.length} car(s)`), 'builder check: ' + r.stderr);
}

console.log('Symptoms');
for (const s of T.SYMPTOMS) for (const t of s.say) ok(T.findSymptom(t) === s, `"${t}" is understood`);
for (const [said, first] of [['the car spins when I lift off the throttle', 'engine-braking'], ['wont hold the angle', 'power'], ['It straightens much too fast', 'rear-toe'], ['too snappy on lift off', 'engine-braking'], ['it understeers a lot', 'front-bar'], ['not enough lock', 'lock'], ['handbrake does nothing', 'handbrake'], ['the car wont break loose', 'traction-control'], ['steering dies at speed', 'fast-steering']]) ok(T.findSymptom(said)?.fix[0][1] === first, `"${said}" is understood`);
for (const said of ['', 'spins', 'banana', 'the car']) ok(T.findSymptom(said) === null, `"${said}" is not guessed`);
for (const s of T.SYMPTOMS) for (const [dir, name, why] of s.fix) ok(T.KNOBS[name] && ['more', 'less'].includes(dir) && why.endsWith('.'), `fix for "${s.say[0]}"`);

console.log('Commands');
fresh();
{
  const file = path.join(SPECS, 'Drift_F40.json'), text = () => fs.readFileSync(file, 'utf8'), first = text();
  ok(tune().text.includes('Drift_F40') && tune('f40').text.includes('front-bar'), 'help and show'); ok(text() === first && !fs.existsSync(path.join(SPECS, 'history')), 'show changes nothing');
  for (const args of [['f40', 'set', 'lock', '60'], ['f40', 'set', 'power', '5000'], ['f40', 'set', 'power'], ['f40', 'set', 'power', 'lots'], ['f40', 'more', 'magic'], ['f40', 'constructor'], ['f40', 'more', 'constructor'], ['drift', 'show'], ['volvo', 'show'], ['f40', 'undo'], ['f40', 'build']]) ok(tune(...args).code === 1 && text() === first, 'refused: ' + args.join(' '));
  const steps = [['set', 'ratio', '7'], ['more', 'power'], ['less', 'engine-braking'], ['set', 'gearing', '170'], ['less', 'lag'], ['set', 'front-camber', '-3'], ['spins on entry'], ['less', 'inertia'], ['set', 'traction-control', 'on'], ["won't break loose"], ['handbrake too weak']], seen = [first];
  for (const s of steps) { const r = tune('f40', ...s); ok(r.code === 0 && text() !== seen.at(-1), s.join(' ')); seen.push(text()); }
  ok(near(readings(JSON.parse(text()))['front-camber'], 3, 1e-6), 'camber may be typed with a minus');
  ok(readings(JSON.parse(text()))['traction-control'] === 0 && readings(JSON.parse(seen.at(-3)))['traction-control'] === 1, "traction control: on, and off again after \"won't break loose\"");
  for (const s of [...steps].reverse()) { seen.pop(); tune('f40', 'undo'); ok(text() === seen.at(-1), 'undo ' + s.join(' ')); }
  ok(text() === first && tune('f40', 'undo').code === 1, 'undo ends at the first file, byte for byte');
  ok(tune('f40', 'history').text.trim().split('\n').length === 2 * steps.length, 'history shows changes and undos');
  tune('f40', 'more', 'power'); fs.writeFileSync(file, text().replace(/"torqueScale": [\d.]+/, '"torqueScale": 1.5')); const edited = text();
  ok(tune('f40', 'undo').code === 1 && text() === edited, 'undo refuses when the value was edited by hand'); fs.writeFileSync(file, text().replace('"torqueScale": 1.5', '"torqueScale": 1.08'));
  fs.writeFileSync(file, text().replace('"shortName": "F40 Drift"', '"shortName": "My F40"')); ok(tune('f40', 'undo').code === 0 && text() === first.replace('"shortName": "F40 Drift"', '"shortName": "My F40"'), 'undo keeps other edits');
}

console.log('Building one car');
fresh();
{
  for (const id of ids) if (!['Drift_R34', 'Drift_Escort'].includes(id)) fs.rmSync(path.join(SPECS, id + '.json'));
  ok(node('build-cars.js', '--specs', SPECS, '--out', OUT).status === 0, 'full build of two cars');
  for (const f of files(OUT).filter(f => /drift_r34\.(rcf|crd)$/.test(f))) fs.appendFileSync(path.join(OUT, f), ' '); // as if another tool had added a livery
  const a = hashes(OUT); ok(/up to date/.test(tune('r34', 'build').text), 'a build without a change writes nothing');
  const r = tune('r34', 'more', 'power', '--build'), b = hashes(OUT), changed = Object.keys({ ...a, ...b }).filter(f => a[f] !== b[f]).map(f => path.basename(f));
  ok(r.code === 0 && String(changed.sort()) === 'drift_r34.edfbin,drift_r34.mrdf', 'more power changes the engine and the menu figure only: ' + changed);
  tune('r34', 'more', 'rear-toe', '--build'); tune('r34', 'undo'); tune('r34', 'undo', '--build');
  ok(JSON.stringify(hashes(OUT)) === JSON.stringify(a), 'undo and build bring back the first files, the other car and the lists are untouched');
  const file = path.join(SPECS, 'Drift_R34.json'); fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('"SteerLockRange"', '"SteerLokRange"'));
  ok(tune('r34', 'build').code === 1 && JSON.stringify(hashes(OUT)) === JSON.stringify(a), 'a bad spec does not touch the build');
}
fs.rmSync(root, { recursive: true, force: true });
ok(JSON.stringify(hashes(CARS)) === before, 'cars/ was not changed by the test');
console.log(`\n${good} checks passed, ${bad.length} failed`); process.exitCode = bad.length ? 1 : 0;
