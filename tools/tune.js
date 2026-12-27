// Shows and changes the handling of the drift cars in plain words. For the test session: docs/tuning.md.
//   node tools/tune.js                              cars, value names and symptoms
//   node tools/tune.js <car> show
//   node tools/tune.js <car> set <name> <number>    more <name>    less <name>
//   node tools/tune.js <car> "spins on entry"       one small change that fits the symptom, with the reason
//   node tools/tune.js <car> undo                   history    build
// Add --build to a change to rebuild that car at once. --specs <dir> and --out <dir> work on copies (used by the tests).
// Changes cars/<car>.json and cars/history/<car>.jsonl. A build also writes that car's files in build/cars.
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const shcb = require('./shcb.js'), vdfm = require('./vdfm.js'), bff = require('./bff.js');
const MOD = path.resolve(__dirname, '..'), FLAGS = ['--no-warnings', '--experimental-ffi'];
const PERS = path.join(MOD, 'extracted/PHYSICSPERSISTENT/vehicles/physics'), MENU = path.join(MOD, 'extracted/PHYSICSMENU/vehicles/physics'), BOOT = path.join(MOD, 'extracted/BOOTFLOW');
const fail = m => { throw new Error(m); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), num = (v, n = 3) => +(+v).toPrecision(n), HP = 7127; // Nm x rpm / 7127 = hp

// ---- stock files ----
// { section: { name: value } }. The first value of a repeated name counts; `rows` collects them all.
function flat(doc) {
  const out = { '': {} }, rows = {}; let sec = '';
  for (const it of doc.items) {
    if (it.kind === 3) { sec = shcb.label(it.h); out[sec] ??= {}; continue; }
    for (const f of it.fields || []) { const n = shcb.label(f.h), v = f.v ?? 0; if (!(n in out[sec])) out[sec][n] = v; ((rows[sec] ??= {})[n.toLowerCase()] ??= []).push(v); }
  }
  return { ...out, rows };
}
const partFile = { chassis: 'chassis/*.cdfbin', engine: 'engines/*.edfbin', gearbox: 'gearbox/*.gdfbin', turbo: 'turbo/*.tbfbin' };
const readPart = (part, name) => flat(shcb.parse(fs.readFileSync(path.join(MENU, partFile[part].replace('*', name.toLowerCase())))));
const stockVdfm = name => vdfm.parse(fs.readFileSync(path.join(PERS, 'vehicles', name.toLowerCase() + '.vdfm')));
function stockCar(name) { // folder and physics name of a listed car
  const line = fs.readFileSync(path.join(BOOT, 'vehicles/vehiclelist.lst'), 'latin1').split(/\r?\n/).find(l => l.toLowerCase().endsWith(`\\${name.toLowerCase()}.crd`)) || fail(`${name} is not in the stock car list`);
  const crd = fs.readFileSync(path.join(BOOT, line.replace(/\\/g, '/')), 'latin1'), prop = k => crd.match(new RegExp(`<prop name="${k}" data="([^"]*)"`))[1];
  return { folder: line.split('\\').at(-2).toLowerCase(), physics: prop('Vehicle Physics Model'), props: prop('Vehicle Properties') };
}

// The garage setups of a car (.cgp). Section 0x31 lists where each setup keeps its name; the 0xB0 bytes before it are the
// settings, each as a percentage of its range. BYTE says which byte belongs to which setting (docs/handling.md).
const BYTE = { RearBrake: 4, LeftCaster: 8, RightCaster: 8, FrontToeIn: 9, RearToeIn: 10, FrontAntiSway: 19, RearAntiSway: 20, FinalDrive: 49, Gear: 50, SteerRatio: 62, CGRear: 65, WastegatePercentage: 164,
  Front: { Pressure: 0, Camber: 11, Spring: 21 }, Rear: { Pressure: 2, Camber: 13, Spring: 23 } };
let setupArchive;
function setupsOf(car) {
  setupArchive ??= bff.open('Pakfiles/HRDFPERSISTENT.bff');
  const file = `${car.props}.cgp`.toLowerCase(), e = setupArchive.entries.find(e => e.name.toLowerCase().split(/[\\/]/).pop() === file);
  if (!e) return [];
  const h = vdfm.parseHrdf(setupArchive.read(e)), data = h.sections[0].data, part = t => h.sections.find(s => s.type === t).data, text = part(0x30), ptr = part(0x31);
  return Array.from({ length: ptr.length / 8 }, (_, i) => { const o = Number(ptr.readBigUInt64LE(8 * i)), at = Number(data.readBigUInt64LE(o)); return { name: text.toString('latin1', at, text.indexOf(0, at)), pct: data.subarray(o - 0xB0, o) }; });
}

// ---- a car: the stock files with the spec's values on top ----
const specGroup = (spec, part, sec) => { const p = spec[part] || {}; return sec ? p[sec] || {} : { ...Object.fromEntries(Object.entries(p).filter(([, v]) => Array.isArray(v) || typeof v !== 'object')), ...p[''] }; };
function loadCar(spec, stockName) {
  const donor = stockCar(stockName || spec.donor), v = stockVdfm(donor.physics), partOf = (p, from) => from ? stockVdfm(stockCar(from).physics).parts[p] : v.parts[p];
  const parts = Object.fromEntries([...Object.keys(partFile), 'tyre'].map(p => [p, partOf(p, spec.physicsFrom?.[p])])), car = { spec, donor, setups: setupsOf(donor) };
  for (const p of Object.keys(partFile)) if (parts[p]) {
    const d = car[p] = readPart(p, parts[p]);
    for (const sec of Object.keys(d).filter(s => s !== 'rows')) for (const [n, val] of Object.entries(specGroup(spec, p, sec))) { d[sec][n] = val; (d.rows[sec] ??= {})[n.toLowerCase()] = Array.isArray(val[0]) ? val : [val]; }
  }
  const f = o => v.data.readFloatLE(o), w = spec.wheels || {};
  Object.assign(car, { wheelbase: Math.abs(f(0x60) - f(0x78)), width: { front: w.front?.width || f(0x88), rear: w.rear?.width || f(0x98) }, radius: { front: w.front?.radius || f(0x8C) / 2, rear: w.rear?.radius || f(0x9C) / 2 } });
  car.tyreGrip = flat(shcb.parse(fs.readFileSync(path.join(PERS, 'tyres', parts.tyre.toLowerCase() + '.hdtbin'))))['REAR:'].DryLatLong[0];
  return car;
}

// A setting in a garage setup. Without a byte (or a setup) the value in the file counts.
function valueOf(car, part, sec, name, setup = 0) {
  const s = car[part][sec], r = s[name + 'Range'] || s[name], pct = car.setups[setup]?.pct, end = sec.match(/^\[(Front|Rear)(Left|Right)\]$/), byte = end ? BYTE[end[1]][name] : BYTE[name];
  const setting = s[name + 'Setting'] ?? s[name.replace('Wastegate', 'WasteGate') + 'Setting'] ?? 0;
  return r[0] + r[1] * (r[2] > 0 && pct && byte !== undefined ? Math.round(pct[byte] / 100 * r[2]) : setting);
}

// ---- engine ----
const at = (rows, x, col) => { const i = clamp(rows.findIndex(r => r[0] >= x), 0, 1e9); if (x >= rows.at(-1)[0]) return rows.at(-1)[col]; if (!i) return rows[0][col]; const a = rows[i - 1], b = rows[i]; return a[col] + (b[col] - a[col]) * (x - a[0]) / (b[0] - a[0]); };
// Full-throttle torque. Three things count: the torque table, the boost and the air intake. docs/handling.md has the proof.
//   boost: the five pressure columns of RPMBoost belong to 0, 25, 50, 75 and 100 percent of the boost setting
//   intake: loss = (litres x rpm / (intakes x diameter in mm squared) / 35.5) squared
function engineOf(car, setup = 0) {
  const e = car.engine[''], T = car.engine.rows[''].rpmtorque, B = car.engine.rows[''].rpmboost, k = car.spec.torqueScale || 1;
  const limiter = e.RevLimitRange[0] + e.RevLimitRange[1] * (e.RevLimitSetting || 0), boost = car.turbo && B ? clamp(valueOf(car, 'engine', '', 'WastegatePercentage', setup), 0, 1) : null;
  const bore = 1000 * (e.RestrictorSize[0] + e.RestrictorSize[1] * (e.RestrictorSetting || 0)), area = e.RestrictorNumber * bore * bore;
  const pressure = r => { if (boost === null) return 1; const c = Math.min(3, Math.floor(boost * 4)), f = boost * 4 - c; return at(B, r, 1 + c) * (1 - f) + at(B, r, 2 + c) * f; };
  const torque = r => { const t = at(T, r, 2); return t * (t > 0 ? k : 1) * (1 + (pressure(r) - 1) * 1e5 * (e.BoostTorque || 0)) * (1 - Math.min(1, (e.EngineSize * r / area / 35.5) ** 2)); };
  const out = { torque, braking: r => at(T, r, 1), limiter, boost, inertia: e.EngineInertia, Nm: 0, hp: 0 };
  for (let r = 500; r <= limiter; r += 25) { const t = torque(r), p = t * r / HP; if (t > out.Nm) Object.assign(out, { Nm: t, rpmNm: r }); if (p > out.hp) Object.assign(out, { hp: p, rpmHp: r }); }
  return out;
}

// ---- figures ----
function figures(car, setup = 0) {
  const c = car.chassis, d = c['[driveline]'], g = c['[GENERAL]'], pct = car.setups[setup]?.pct, engine = engineOf(car, setup), val = (sec, n) => valueOf(car, 'chassis', sec, n, setup);
  const gb = car.gearbox.rows, down = rows => (rows || []).map(x => x[1] / x[0]).sort((a, b) => b - a), ratios = down(gb['[GEAR_RATIOS]'].ratio), finals = down(gb['[FINAL_DRIVE]']?.ratio), bevel = gb['[FINAL_DRIVE]']?.bevel?.[0] || [1, 1];
  const pickAt = (list, byte, own) => list[pct ? Math.round(pct[byte] / 100 * (list.length - 1)) : own || 0], finalDrive = bevel[1] / bevel[0] * (finals.length ? pickAt(finals, BYTE.FinalDrive, d.FinalDriveSetting) : 1);
  const rear = val('[GENERAL]', 'CGRear'), radius = car.radius.rear, rearLoad = g.Mass * 9.81 * rear, wheelRate = end => val(`[${end}Left]`, 'Spring') * c[`[${end}Left]`].SpringMult;
  const gears = Array.from({ length: d.ForwardGears }, (_, i) => {
    const total = pickAt(ratios, BYTE.Gear + i, d[`Gear${i + 1}Setting`]) * finalDrive;
    return { total, kmh: engine.limiter / 60 / total * 2 * Math.PI * radius * 3.6, push: engine.Nm * total / radius / rearLoad };
  });
  const front = wheelRate('Front') + val('[Suspension]', 'FrontAntiSway'), all = front + wheelRate('Rear') + val('[Suspension]', 'RearAntiSway'), hb = c['[CONTROLS]'], lever = c['[RearLeft]'].BrakeTorque;
  return { engine, gears, finalDrive, bevel, mass: g.Mass, yawInertia: g.inertia[1], rear, rearLoad, wheelbase: car.wheelbase, yawIndex: g.inertia[1] / (g.Mass * car.wheelbase ** 2 * rear * (1 - rear)), frontRoll: front / all, tyreGrip: car.tyreGrip,
    lock: hb.SteerLockRange[0] + hb.SteerLockRange[1] * (hb.SteerLockSetting || 0), ratio: val('[CONTROLS]', 'SteerRatio'), handbrakeNm: valueOf(car, 'chassis', '[CONTROLS]', 'HandbrakePress', setup) * lever, clutchNm: d.ClutchTorque };
}

// ---- the values you can change ----
// "shift" moves the whole range, "scale" stretches it. Both reach every garage setup, because a setup stores a percentage of
// the range. min and max come from the 240 stock cars. `text` is what more of it does.
const ends = (end, n) => [`[${end}Left]`, `[${end}Right]`].map(sec => [sec, n]);
const ranged = (how, places, step, min, max, unit, text, extra) => ({ how, places, step, min, max, unit, text, ...extra });
const KNOBS = {
  power: { how: 'torque', step: 1.08, min: 200, max: 1200, unit: 'hp', text: 'more push, holds wheelspin and angle more easily, spins more easily' },
  gearing: { how: 'bevel', step: 1.06, min: 110, max: 260, unit: 'km/h, top speed in third', text: 'longer gears: less push, later gear changes' },
  lag: { how: 'turbo', step: 1.2, min: 4000, max: 20000, unit: 'turbo inertia', text: 'boost builds later' },
  flywheel: { how: 'plain', part: 'engine', sec: '', name: 'EngineInertia', step: 1.15, min: 0.1, max: 0.4, unit: 'engine inertia', text: 'revs rise and fall more slowly: softer on and off the throttle' },
  lock: ranged('shift', [['[CONTROLS]', 'SteerLock']], 2, 40, 65, 'degrees at the front wheels', 'more room to catch big angles'),
  ratio: ranged('shift', [['[CONTROLS]', 'SteerRatio']], 0.5, 5.5, 14, ': 1', 'slower steering, more turning of the wheel'),
  handbrake: ranged('scale', [['[CONTROLS]', 'HandbrakePress']], 1.12, 20, 200, '% of the pull that locks the wheels', 'rear wheels lock faster', { handbrake: true }),
  'front-bar': ranged('scale', ends('', '') && [['[Suspension]', 'FrontAntiSway']], 1.12, 10, 200, 'kN/m', 'calmer rear, nose pushes wide sooner', { unitSize: 1000 }),
  'rear-bar': ranged('scale', [['[Suspension]', 'RearAntiSway']], 1.15, 2, 110, 'kN/m', 'rear breaks away sooner', { unitSize: 1000 }),
  'front-springs': ranged('scale', ends('Front', 'Spring'), 1.08, 30, 260, 'kN/m', 'less roll, quicker nose, less front grip on bumps', { unitSize: 1000 }),
  'rear-springs': ranged('scale', ends('Rear', 'Spring'), 1.08, 25, 260, 'kN/m', 'rear breaks away sooner and more suddenly', { unitSize: 1000 }),
  'front-camber': ranged('shift', ends('Front', 'Camber'), 0.3, -4.5, 0, 'degrees', 'towards 0: less front grip in a slide, nose washes wide'),
  'rear-camber': ranged('shift', ends('Rear', 'Camber'), 0.2, -3.5, 0, 'degrees', 'towards 0: more rear grip under power'),
  'rear-toe': ranged('shift', [['[Suspension]', 'RearToeIn']], 0.1, -0.2, 0.8, 'degrees in', 'rear pulls straight: calmer, slides end sooner'),
  caster: ranged('shift', [['[Suspension]', 'LeftCaster'], ['[Suspension]', 'RightCaster']], 0.5, 1, 13, 'degrees', 'front wheels turn into the slide by themselves more strongly'),
  'front-pressure': ranged('shift', ends('Front', 'Pressure'), 5, 110, 210, 'kPa, cold', 'usually less front grip', { unsure: true }),
  'rear-pressure': ranged('shift', ends('Rear', 'Pressure'), 5, 110, 210, 'kPa, cold', 'usually less rear grip, slides start and hold more easily', { unsure: true }),
  'rear-weight': ranged('shift', [['[GENERAL]', 'CGRear']], 0.01, 0.4, 0.6, '% of the weight on the rear', 'more traction, swings round more', { unitSize: 0.01 }),
  inertia: { how: 'inertia', step: 1.05, min: 0.6, max: 1.25, unit: 'kg m2, yaw', text: 'car starts and stops turning more slowly' },
  'yaw-damping': { how: 'plain', part: 'chassis', sec: '[GENERAL]', name: 'YawDampening', step: 0.01, min: 0, max: 0.03, unit: '', text: 'meant to calm rotation. Nobody has shown that the game uses it', unsure: true },
};
KNOBS['front-bar'].places = [['[Suspension]', 'FrontAntiSway']];
// Limits of a single car. F40: the body kit leaves no room for more lock (docs/f40-handling.md).
const OWN_LIMITS = { Drift_F40: { lock: [40, 57] } };

// Each symptom: how people say it, then the changes to try, best first. The next one is used when the first is at its limit.
const SYMPTOMS = [
  { say: ['spins on entry', 'rotates too much on handbrake', 'oversteers on turn in'], fix: [['more', 'front-bar', 'A stiffer front bar takes a little bite from the nose, so the car swings round less when you throw it in.'], ['less', 'handbrake', 'A softer handbrake slows the rear wheels less suddenly.']] },
  { say: ['spins on throttle', 'spins when power comes on', 'too much power', 'too much wheelspin'], fix: [['less', 'power', 'Less torque means the rear tyres are not pushed so far past their grip.'], ['more', 'gearing', 'Longer gears turn the same engine into less push.']] },
  { say: ['too snappy on lift-off', 'spins on lift-off', 'snaps when I lift the throttle'], fix: [['more', 'flywheel', 'A heavier flywheel lets the revs fall more slowly, so the rear wheels are not braked so suddenly.'], ['more', 'rear-toe', 'More toe-in at the rear steadies it when the weight moves forward.']] },
  { say: ["won't hold angle", 'slide dies', 'drift ends too early', 'not enough power'], fix: [['more', 'power', 'A slide lives on wheelspin. A little more torque keeps the rear wheels spinning.'], ['less', 'gearing', 'Shorter gears turn the same engine into more push.']] },
  { say: ['straightens too fast', 'pulls straight', 'rear grips too soon'], fix: [['less', 'rear-toe', 'Toe-in at the rear steers the car straight. Less of it lets the slide run longer.'], ['more', 'rear-pressure', 'Harder rear tyres usually grip a little less.']] },
  { say: ['snaps back the other way', 'fish-tails', 'tank slapper', 'hard to catch'], fix: [['less', 'ratio', 'Quicker steering lets you straighten the front wheels in time.'], ['more', 'inertia', 'More yaw inertia makes the swing slower, so there is more time to react.']] },
  { say: ['swings too fast', 'rotates too fast', 'too nervous', 'too twitchy in a slide'], fix: [['more', 'inertia', 'More yaw inertia makes every rotation build more slowly.'], ['less', 'rear-bar', 'A softer rear bar lets the rear tyres let go more gently.']] },
  { say: ['transitions too slow', 'lazy to change direction', 'feels heavy'], fix: [['less', 'inertia', 'Less yaw inertia lets the car swing from one side to the other sooner.'], ['less', 'ratio', 'Quicker steering starts the change of direction sooner.']] },
  { say: ['runs out of steering', 'not enough steering lock', 'spins at big angle'], fix: [['more', 'lock', 'More steering lock lets you countersteer a bigger angle.'], ['less', 'power', 'The lock is at its limit. With less push the car asks for less angle.']] },
  { say: ['understeers', 'nose washes wide', 'pushes wide', "won't turn in"], fix: [['less', 'front-bar', 'A softer front bar gives the front tyres more bite.'], ['less', 'front-camber', 'More negative camber keeps the front tyre flatter at full lock.']] },
  { say: ["won't break loose", 'too much rear grip', 'hard to start a slide'], fix: [['more', 'rear-bar', 'A stiffer rear bar overloads the outer rear tyre sooner.'], ['more', 'rear-pressure', 'Harder rear tyres usually grip a little less.']] },
  { say: ['handbrake too weak', 'handbrake does nothing'], fix: [['more', 'handbrake', 'More pressure at the rear wheels locks them sooner.']] },
  { say: ['handbrake too strong', 'handbrake too sudden'], fix: [['less', 'handbrake', 'Less pressure at the rear wheels makes the grab gentler.']] },
  { say: ['hits the limiter', 'revs out in third', 'gears too short'], fix: [['more', 'gearing', 'Longer gears leave more revs in hand.']] },
  { say: ['bogs down', 'revs drop', 'gears too long'], fix: [['less', 'gearing', 'Shorter gears keep the engine in its strong range.'], ['more', 'power', 'More torque pulls the engine back up.']] },
  { say: ['power comes late', 'turbo lag'], fix: [['less', 'lag', 'A lighter turbo spins up sooner. Full boost stays the same.'], ['less', 'gearing', 'Shorter gears keep the engine on boost.']] },
  { say: ['nervous on the straight', 'wanders on the straight'], fix: [['more', 'rear-toe', 'More toe-in at the rear keeps the car straight.'], ['more', 'ratio', 'Slower steering makes small movements of your hands matter less.']] },
  { say: ['steering too slow', "can't countersteer fast enough"], fix: [['less', 'ratio', 'A lower ratio turns the front wheels further for the same movement of your hands.']] },
  { say: ['steering too quick', 'steering too twitchy'], fix: [['more', 'ratio', 'A higher ratio turns the front wheels less for the same movement of your hands.']] },
  { say: ['rolls too much', 'bounces', 'wallows'], fix: [['more', 'front-springs', 'Stiffer front springs hold the body up and keep the rear calm.']] },
];
const words = t => t.toLowerCase().replace(/['’]/g, '').replace(/[^a-z]+/g, ' ').split(' ').filter(w => w && !/^(it|its|the|car|when|i|on|my|is|a|too|to|and|of|in|much|very)$/.test(w));
function findSymptom(text) {
  const want = new Set(words(text)), score = say => { const w = words(say), hit = w.filter(x => want.has(x)).length; return hit / Math.max(w.length, want.size); };
  const ranked = SYMPTOMS.map(s => ({ s, p: Math.max(...s.say.map(score)) })).sort((a, b) => b.p - a.p);
  return ranked[0].p >= 0.5 && ranked[0].p > ranked[1].p ? ranked[0].s : null;
}

module.exports = { KNOBS, SYMPTOMS, OWN_LIMITS, HP, FLAGS, loadCar, engineOf, figures, valueOf, findSymptom, setupsOf, stockCar, flat };
