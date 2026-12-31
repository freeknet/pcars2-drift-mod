// Shows and changes the handling of the drift cars in plain words. Made for the test session, see docs/tuning.md.
//   node tools/tune.js                                cars, value names and symptoms
//   node tools/tune.js <car> show
//   node tools/tune.js <car> set <name> <number>      more <name>      less <name>
//   node tools/tune.js <car> "spins on entry"         one small change that fits the symptom, with the reason
//   node tools/tune.js <car> undo                     history      build
// --build after a change rebuilds that car at once. --specs <dir> and --out <dir> work on copies (used by the tests).
// Writes cars/<car>.json and cars/history/<car>.jsonl. "build" also updates the physics files of that car in build/cars.
'use strict';
process.removeAllListeners('warning'); // Node announces the experimental part that bff.js uses
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process'), { isDeepStrictEqual: same } = require('util');
const shcb = require('./shcb.js'), vdfm = require('./vdfm.js'), bff = require('./bff.js');
const MOD = path.resolve(__dirname, '..'), stockDir = p => path.join(MOD, 'extracted', p);
const PERS = stockDir('PHYSICSPERSISTENT/vehicles/physics'), MENU = stockDir('PHYSICSMENU/vehicles/physics'), BOOT = stockDir('BOOTFLOW');
const HP = 7127; // Nm x rpm / 7127 = hp
const fail = m => { throw new Error(m); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), num = (v, digits = 6) => +(+v).toPrecision(digits);

// ---- stock files, each read once ----
const cache = new Map(), once = (file, make) => { if (!cache.has(file)) cache.set(file, make(fs.readFileSync(file))); return cache.get(file); };
const textOf = file => once(file, b => b.toString('latin1'));
// { section: { name: value } }. The first value of a repeated name counts; `rows` has all of them, by lower-case name.
function flat(doc) {
  const out = { '': {} }, rows = { '': {} }; let sec = '';
  for (const it of doc.items) {
    if (it.kind === 3) { sec = shcb.label(it.h); out[sec] ??= {}; rows[sec] ??= {}; continue; }
    for (const f of it.fields || []) { const n = shcb.label(f.h), v = f.v ?? 0; out[sec][n] ??= v; (rows[sec][n.toLowerCase()] ??= []).push(v); }
  }
  return { ...out, rows };
}
const FILES = { chassis: 'chassis/*.cdfbin', engine: 'engines/*.edfbin', gearbox: 'gearbox/*.gdfbin', turbo: 'turbo/*.tbfbin' };
const readFlat = file => flat(once(file, shcb.parse));
const stockVdfm = name => once(path.join(PERS, 'vehicles', name.toLowerCase() + '.vdfm'), vdfm.parse);
function stockCar(name) {
  const line = textOf(path.join(BOOT, 'vehicles/vehiclelist.lst')).split(/\r?\n/).find(l => l.toLowerCase().endsWith(`\\${name.toLowerCase()}.crd`)) || fail(`${name} is not in the stock car list`);
  const crd = textOf(path.join(BOOT, line.replace(/\\/g, '/'))), prop = k => crd.match(new RegExp(`<prop name="${k}" data="([^"]*)"`))[1];
  return { folder: line.split('\\').at(-2).toLowerCase(), physics: prop('Vehicle Physics Model'), props: prop('Vehicle Properties') };
}
function clutchRating(group) { // the clutch part of a driveline group has its limit in its name, such as clutch_GT3_1500Nm
  const rg = textOf(path.join(PERS, 'driveline/driveline.rg')), at = rg.search(new RegExp(`^RECORDGROUP ${group}\\s*$`, 'm'));
  return at < 0 ? Infinity : +(rg.slice(at).split(/\r?\n\s*\r?\n/)[0].match(/clutch_\w*?(\d+)Nm/) || [0, Infinity])[1];
}

// The garage setups of a car (.cgp). Section 0x31 lists where each setup keeps its name. The 0xB0 bytes before it are the
// settings, each as a percentage of its range. Which byte belongs to which setting was found by matching the stock cars.
const BYTE = { RearBrake: 4, LeftCaster: 8, RightCaster: 8, FrontToeIn: 9, RearToeIn: 10, FrontAntiSway: 19, RearAntiSway: 20, FinalDrive: 49, Gear: 50, SteerRatio: 62, CGRear: 65, TractionControlSlip: 66, HandbrakePress: 96, WastegatePercentage: 164,
  Front: { Pressure: 0, Camber: 11, Spring: 21 }, Rear: { Pressure: 2, Camber: 13, Spring: 23 } };
let setupArchive;
const setups = new Map();
const setupsOf = car => { if (!setups.has(car.props)) setups.set(car.props, readSetups(car)); return setups.get(car.props); };
function readSetups(car) {
  setupArchive ??= bff.open('Pakfiles/HRDFPERSISTENT.bff');
  const file = `${car.props}.cgp`.toLowerCase(), e = setupArchive.entries.find(e => e.name.toLowerCase().split(/[\\/]/).pop() === file);
  if (!e) return [];
  const h = vdfm.parseHrdf(setupArchive.read(e)), data = h.sections[0].data, part = t => h.sections.find(s => s.type === t).data, text = part(0x30), ptr = part(0x31);
  return Array.from({ length: ptr.length / 8 }, (_, i) => { const o = Number(ptr.readBigUInt64LE(8 * i)), at = Number(data.readBigUInt64LE(o)); return { name: text.toString('latin1', at, text.indexOf(0, at)), pct: data.subarray(o - 0xB0, o) }; });
}

// ---- a car: the stock files with the spec's values on top ----
const valuesFor = (spec, part, sec) => { const p = spec[part] || {}; return sec ? p[sec] || {} : { ...Object.fromEntries(Object.entries(p).filter(([, v]) => Array.isArray(v) || typeof v !== 'object')), ...p[''] }; };
function loadCar(spec, stockName) {
  const donor = stockCar(stockName || spec.donor), v = stockVdfm(donor.physics), partOf = p => spec.physicsFrom?.[p] ? stockVdfm(stockCar(spec.physicsFrom[p]).physics).parts[p] : v.parts[p];
  const car = { spec, donor, setups: setupsOf(donor), clutchRating: spec.driveline ? spec.driveline.clutchTorque || clutchRating(spec.driveline.contents) : Infinity };
  for (const [p, file] of Object.entries(FILES)) if (partOf(p)) {
    const d = car[p] = readFlat(path.join(MENU, file.replace('*', partOf(p).toLowerCase())));
    for (const sec of Object.keys(d.rows)) for (const [n, val] of Object.entries(valuesFor(spec, p, sec))) { d[sec][n] = val; d.rows[sec][n.toLowerCase()] = Array.isArray(val[0]) ? val : [val]; }
  }
  const f = o => v.data.readFloatLE(o), rear = spec.wheels?.rear || {};
  car.wheelbase = Math.abs(f(0x60) - f(0x78)); car.rearRadius = rear.radius ? rear.radius + (rear.squash || 0) : f(0x9C) / 2;
  car.tyreGrip = readFlat(path.join(PERS, 'tyres', partOf('tyre').toLowerCase() + '.hdtbin'))['REAR:'].DryLatLong[0];
  return car;
}

// A setting in a garage setup. Without a byte or a setup, the value in the file counts.
function valueOf(car, part, sec, name, setup = 0) {
  const s = car[part][sec], r = s[name + 'Range'] || s[name], pct = car.setups[setup]?.pct, end = sec.match(/^\[(Front|Rear)(Left|Right)\]$/), byte = end ? BYTE[end[1]][name] : BYTE[name];
  const setting = s[name + 'Setting'] ?? s[name.replace('Wastegate', 'WasteGate') + 'Setting'] ?? 0;
  return r[0] + r[1] * (r[2] > 0 && pct && byte !== undefined ? Math.round(pct[byte] / 100 * r[2]) : setting);
}

// ---- figures ----
const at = (rows, x, col) => { const i = rows.findIndex(r => r[0] >= x); if (i < 0) return rows.at(-1)[col]; if (!i) return rows[0][col]; const a = rows[i - 1], b = rows[i]; return a[col] + (b[col] - a[col]) * (x - a[0]) / (b[0] - a[0]); };
// Full-throttle torque = table x torqueScale x boost x air intake. Checked against the menu figures of 210 stock cars, see docs/handling.md.
//   boost: the five pressure columns of RPMBoost belong to 0, 25, 50, 75 and 100 percent of the boost setting
//   intake: the share lost is (litres x rpm / (intakes x diameter in mm squared) / 35.5) squared
function engineOf(car, setup = 0) {
  const e = car.engine[''], T = car.engine.rows[''].rpmtorque, B = car.engine.rows[''].rpmboost, k = car.spec.torqueScale || 1;
  const limiter = e.RevLimitRange[0] + e.RevLimitRange[1] * (e.RevLimitSetting || 0), boost = car.turbo && B ? clamp(valueOf(car, 'engine', '', 'WastegatePercentage', setup), 0, 1) : null;
  const bore = 1000 * (e.RestrictorSize[0] + e.RestrictorSize[1] * (e.RestrictorSetting || 0)), area = e.RestrictorNumber * bore * bore;
  const pressure = r => { if (boost === null) return 1; const c = Math.min(3, Math.floor(boost * 4)), f = boost * 4 - c; return at(B, r, 1 + c) * (1 - f) + at(B, r, 2 + c) * f; };
  const torque = r => { const t = at(T, r, 2); return t * (t > 0 ? k : 1) * (1 + (pressure(r) - 1) * 1e5 * (e.BoostTorque || 0)) * (1 - Math.min(1, (e.EngineSize * r / area / 35.5) ** 2)); };
  const out = { torque, braking: r => at(T, r, 1), limiter, boost, inertia: e.EngineInertia, litres: e.EngineSize, Nm: 0, hp: 0 };
  for (let r = 500; r <= limiter; r += 25) { const t = torque(r), p = t * r / HP; if (t > out.Nm) Object.assign(out, { Nm: t, rpmNm: r }); if (p > out.hp) Object.assign(out, { hp: p, rpmHp: r }); }
  return out;
}

function figures(car, setup = 0) {
  const c = car.chassis, d = c['[driveline]'], g = c['[GENERAL]'], ctl = c['[CONTROLS]'], pct = car.setups[setup]?.pct, engine = engineOf(car, setup), val = (sec, n) => valueOf(car, 'chassis', sec, n, setup);
  const gb = car.gearbox.rows, down = rows => (rows || []).map(x => x[1] / x[0]).sort((a, b) => b - a), ratios = down(gb['[GEAR_RATIOS]'].ratio), finals = down(gb['[FINAL_DRIVE]'].ratio), bevel = gb['[FINAL_DRIVE]'].bevel[0];
  const pick = (list, byte, own) => list[pct ? Math.round(pct[byte] / 100 * (list.length - 1)) : own || 0], finalDrive = bevel[1] / bevel[0] * (finals.length ? pick(finals, BYTE.FinalDrive, d.FinalDriveSetting) : 1);
  const rear = val('[GENERAL]', 'CGRear'), rearLoad = g.Mass * 9.81 * rear, wheelRate = end => val(`[${end}Left]`, 'Spring') * c[`[${end}Left]`].SpringMult;
  const gears = Array.from({ length: d.ForwardGears }, (_, i) => {
    const total = pick(ratios, BYTE.Gear + i, d[`Gear${i + 1}Setting`]) * finalDrive;
    return { total, kmh: engine.limiter / 60 / total * 2 * Math.PI * car.rearRadius * 3.6, push: engine.Nm * total / car.rearRadius / rearLoad };
  });
  // Handbrake against everything that keeps the rear axle turning: tyres at the grip measured in the game (1.25) and full throttle in third.
  // 0.81: cold rear discs. Above about 1.2 it locks with the throttle held, below 1 only with the throttle shut. See docs/handling.md, section 3.
  const handbrakeNm = val('[CONTROLS]', 'HandbrakePress') * c['[RearLeft]'].BrakeTorque, handbrakeHold = 2 * 0.81 * handbrakeNm / (1.25 * rearLoad * car.rearRadius + engine.Nm * gears[2].total);
  const front = wheelRate('Front') + val('[Suspension]', 'FrontAntiSway'), all = front + wheelRate('Rear') + val('[Suspension]', 'RearAntiSway');
  return { engine, gears, bevel, mass: g.Mass, rear, rearLoad, wheelbase: car.wheelbase, yawInertia: g.inertia[1], yawIndex: g.inertia[1] / (g.Mass * car.wheelbase ** 2 * rear * (1 - rear)), frontRoll: front / all, tyreGrip: car.tyreGrip,
    lock: valueOf({ ...car, setups: [] }, 'chassis', '[CONTROLS]', 'SteerLock'), ratio: val('[CONTROLS]', 'SteerRatio'), handbrakeNm, handbrakeHold, clutchNm: d.ClutchTorque };
}

// ---- the values you can change ----
// Each one has: unit, limits, step (add a number or multiply by one), what more of it does, read(car, figures) and write(spec, car, now, want).
// The limits come from the 240 stock cars, plus a little where drift cars need it.
function put(spec, part, sec, name, value) {
  const p = spec[part] ??= {};
  if (sec) (p[sec] ??= {})[name] = value; else if (p[''] && name in p['']) p[''][name] = value; else p[name] = value;
}
const sides = (end, name) => ['Left', 'Right'].map(s => [`[${end}${s}]`, name]);
// A value the game works out as start + step x setting. The garage setups store the setting as a percentage, so the start (and for
// "times" the step too) is changed and every setup follows. `size` is how much of the file's unit one of ours is.
const ranged = (places, step, min, max, unit, more, size = 1, extra) => {
  const one = car => typeof size === 'function' ? size(car) : size;
  return { unit, min, max, step, more, ...extra, read: car => valueOf(car, 'chassis', ...places[0]) / one(car), write(spec, car, now, want) {
    for (const [sec, name] of places) {
      const [start, gap, count] = car.chassis[sec][name + 'Range'], k = want / now;
      put(spec, 'chassis', sec, name + 'Range', (step.times && now ? [start * k, gap * k, count] : [start + (want - now) * one(car), gap, count]).map(v => num(v)));
    }
  } };
};
const plain = (part, sec, name, step, min, max, unit, more, extra) => ({ unit, min, max, step, more, ...extra, read: car => car[part][sec][name] ?? 0, write: (spec, car, now, want) => put(spec, part, sec, name, num(want, 4)) });
const adjustable = (sec, name) => ({ has: car => car.chassis[sec][name + 'Range'][2] > 0 }); // the Escort and the old Mustang have a solid rear axle
const TURBOS = ['Turbo1 Inertia', 'Turbo2 Inertia'], yawPerIndex = f => f.yawInertia / f.yawIndex;

// Range = allowed wheelspin (start, step, count): 0.1 is 10 percent. The garage setups stand at 9 or 29 percent of the count, so 1.7 or 4.9 when off. SlipBase and FallOffSpeed allow more at low speed.
const TC_OFF = { SlipRange: [0.1, 0.4, 40], SlipSetting: 4, SlipBase: 6, FallOffSpeed: 56 }, TC_ON = { SlipRange: [0.01, 0.01, 99], SlipSetting: 9, SlipBase: 3, FallOffSpeed: 40 };

const KNOBS = {
  power: { unit: 'hp', min: 200, max: (car, f) => Math.min(1200, f.engine.hp / f.engine.Nm * 0.9 * car.clutchRating), step: { times: 1.08 }, more: 'more push: holds wheelspin and angle, spins more easily', read: (car, f) => f.engine.hp,
    write(spec, car, now, want) {
      const k = want / now, Nm = figures(car).engine.Nm * k; spec.torqueScale = num((spec.torqueScale || 1) * k, 4);
      if (car.chassis['[driveline]'].ClutchTorque >= 1.2 * Nm) return;
      const clutch = Math.min(car.clutchRating, Math.ceil(1.4 * Nm / 50) * 50); // the clutch must not slip
      put(spec, 'chassis', '[driveline]', 'ClutchTorque', clutch); put(spec, 'chassis', '[driveline]', 'BaulkTorque', Math.round(1.1 * clutch));
    } },
  gearing: { unit: 'km/h in third', min: 110, max: 260, step: { times: 1.06 }, more: 'longer gears: less push, later gear changes', read: (car, f) => f.gears[2].kmh,
    write(spec, car, now, want) { // the smallest pair of tooth counts that comes within half a percent
      const [a, b] = car.gearbox.rows['[FINAL_DRIVE]'].bevel[0], ratio = b / a * now / want; let n = 9; while (Math.abs(Math.round(n * ratio) / n / ratio - 1) > 0.005) n++;
      put(spec, 'gearbox', '[FINAL_DRIVE]', 'bevel', [n, Math.round(n * ratio)]);
    } },
  'engine-braking': { unit: 'Nm at 6000 rpm', min: (car, f) => 28 * f.engine.litres, max: (car, f) => 66 * f.engine.litres, step: { times: 1.25 }, more: 'lifting off slows the rear wheels harder, so the car snaps more', read: (car, f) => -f.engine.braking(6000),
    write: (spec, car, now, want) => put(spec, 'engine', '', 'RPMTorque', car.engine.rows[''].rpmtorque.map(([rpm, brake, pull]) => [num(rpm), num(brake * want / now, 4), num(pull)])) },
  lag: { unit: 'turbo inertia', min: 5000, max: 20000, step: { times: 1.2 }, more: 'boost comes later', has: car => car.turbo, read: car => Math.max(...TURBOS.map(n => car.turbo[''][n] || 0)),
    write(spec, car, now, want) { for (const n of TURBOS) if (car.turbo[''][n]) put(spec, 'turbo', '', n, Math.round(car.turbo[''][n] * want / now)); } },
  flywheel: plain('engine', '', 'EngineInertia', { times: 1.15 }, 0.1, 0.4, 'engine inertia', 'revs rise and fall more slowly'),
  lock: ranged([['[CONTROLS]', 'SteerLock']], { add: 2 }, 40, 65, 'degrees at the front wheels', 'room to catch bigger angles'),
  ratio: ranged([['[CONTROLS]', 'SteerRatio']], { add: 0.5 }, 5.5, 14, ': 1', 'slower steering: you turn the wheel further (steering wheel only)'),
  // On a pad and keyboard the game gives only part of the lock at speed. A later start gives more of it back, see docs/handling.md, section 3.
  'fast-steering': plain('chassis', '[CONTROLS]', 'SpeedSensitiveSteeringStartSpeed', { times: 1.15 }, 2, 8, 'm/s', 'pad and keyboard: more steering angle at speed'),
  handbrake: ranged([['[CONTROLS]', 'HandbrakePress']], { times: 1.12 }, 100, 500, '% of what locks coasting wheels', 'rear wheels lock faster, also with the throttle held', car => { const f = figures(car); return f.tyreGrip * f.rearLoad / 2 * car.rearRadius / 100 / car.chassis['[RearLeft]'].BrakeTorque; }),
  'front-bar': ranged([['[Suspension]', 'FrontAntiSway']], { times: 1.12 }, 5, 200, 'N/mm', 'calmer rear, nose pushes wide sooner', 1000),
  'rear-bar': ranged([['[Suspension]', 'RearAntiSway']], { times: 1.15 }, 2, 110, 'N/mm', 'rear breaks away sooner', 1000),
  'front-springs': ranged(sides('Front', 'Spring'), { times: 1.08 }, 30, 260, 'N/mm', 'less roll, quicker nose, less front grip on bumps', 1000),
  'rear-springs': ranged(sides('Rear', 'Spring'), { times: 1.08 }, 25, 260, 'N/mm', 'rear breaks away sooner and more suddenly', 1000),
  'front-camber': ranged(sides('Front', 'Camber'), { add: 0.3 }, 0, 4.5, 'degrees leaning in', 'more front grip in a slide', -1),
  'rear-camber': ranged(sides('Rear', 'Camber'), { add: 0.2 }, 0, 3.5, 'degrees leaning in', 'less rear grip under power', -1, adjustable('[RearLeft]', 'Camber')),
  'rear-toe': ranged([['[Suspension]', 'RearToeIn']], { add: 0.1 }, -0.2, 0.8, 'degrees in', 'rear pulls straight: calmer, slides end sooner', 1, adjustable('[Suspension]', 'RearToeIn')),
  caster: ranged([['[Suspension]', 'LeftCaster'], ['[Suspension]', 'RightCaster']], { add: 0.5 }, 1, 13, 'degrees', 'front wheels turn into the slide by themselves'),
  'front-pressure': ranged(sides('Front', 'Pressure'), { add: 5 }, 100, 210, 'kPa, cold', 'usually less front grip', 1, { unsure: true }),
  'rear-pressure': ranged(sides('Rear', 'Pressure'), { add: 5 }, 100, 210, 'kPa, cold', 'usually less rear grip', 1, { unsure: true }),
  'rear-weight': ranged([['[GENERAL]', 'CGRear']], { add: 1 }, 40, 60, '% of the car', 'more traction, and more weight that swings round', 0.01),
  inertia: { unit: 'kg m2 (yaw)', min: (car, f) => 0.6 * yawPerIndex(f), max: (car, f) => 1.25 * yawPerIndex(f), step: { times: 1.05 }, more: 'car starts and stops turning more slowly', read: (car, f) => f.yawInertia,
    write(spec, car, now, want) { const i = car.chassis['[GENERAL]'].inertia; put(spec, 'chassis', '[GENERAL]', 'inertia', [num(i[0]), Math.round(want), num(i[2])]); } },
  // 1 = the game's own aid, 0 = so much wheelspin allowed that it never cuts in, even when the player's setting is High. The garage slider does not turn the aid on: its left end only limits wheelspin above about 85 km/h (docs/handling.md).
  'traction-control': { unit: '(1 on, 0 off)', min: 0, max: 1, step: { add: 1 }, more: 'the aid of the game menu works in this car', read: car => valueOf(car, 'chassis', '[CONTROLS]', 'TractionControlSlip') < 1 ? 1 : 0,
    write(spec, car, now, want) { for (const [n, v] of Object.entries(want < 0.5 ? TC_OFF : TC_ON)) put(spec, 'chassis', '[CONTROLS]', 'TractionControl' + n, v); } },
};
// Limits that hold for one car only. The F40's body kit leaves no room for more lock (docs/f40-handling.md).
const HEAVY = [300, 600, 'three tonnes press softer tyres flat, and the wheels sink into the road'];
const OWN_LIMITS = { Drift_F40: { lock: [40, 57, 'the body kit leaves no room for more'] }, Drift_Ram3500: { 'front-pressure': HEAVY, 'rear-pressure': HEAVY } };
OWN_LIMITS.Drift_Ram2026 = OWN_LIMITS.Drift_Ram3500;

const limitsOf = (id, name, car, f) => OWN_LIMITS[id]?.[name] || ['min', 'max'].map(k => { const v = KNOBS[name][k]; return typeof v === 'function' ? v(car, f) : v; });
const show = v => String(+(Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 20 ? v.toFixed(1) : v.toFixed(2)));

// build-cars.js compares the engine file it made with its own numbers at 7 digits. A few torque scales, 0.9259 on the F40 for
// example, land between two of those numbers and the car is refused. Such a scale moves by a millionth until it fits.
function settleScale(spec) {
  if (!spec.torqueScale) return;
  const car = loadCar(spec), pulls = [...car.engine.rows[''].rpmtorque.map(r => r[2]), car.engine[''].TorqueAverage || 0].filter(v => v > 0);
  while (pulls.some(v => num(v * spec.torqueScale, 7) !== num(Math.fround(v * spec.torqueScale), 7))) spec.torqueScale = num(spec.torqueScale * (1 + 1e-6), 8);
}

// Changes one value in a copy of the spec. `how` is { set: number } or { dir: 1 or -1 }. Returns { stuck: reason } if nothing can change.
function change(spec, name, how) {
  const k = KNOBS[name], car = loadCar(spec), f = figures(car), next = structuredClone(spec);
  if (k.has && !k.has(car)) return { stuck: `${spec.id} has no ${name}` };
  const now = k.read(car, f), [min, max, why] = limitsOf(spec.id, name, car, f), because = why ? ', ' + why : '';
  let want = /camber/.test(name) ? Math.abs(how.set) : how.set; // the garage shows camber with a minus
  if (how.dir) {
    const full = k.step.add ? now + how.dir * k.step.add : now ? now * k.step.times ** how.dir : how.dir * 2 * min;
    want = how.dir > 0 ? Math.min(full, max) : Math.max(full, min);
    if ((want - now) * how.dir < 0.2 * Math.abs(full - now)) return { stuck: `${name} is at its limit, ${show(now)} ${k.unit}`.trim() + (how.dir > 0 ? because : '') };
  } else if (!(want >= min - 1e-9 && want <= max + 1e-9)) fail(`${name} may be ${show(min)} to ${show(max)} ${k.unit}`.trim() + because);
  if (Math.abs(want - now) < 1e-9) return { stuck: `${name} is ${show(now)} already` };
  k.write(next, car, now, want); settleScale(next);
  if (same(next, spec)) return { stuck: `${name} is ${show(now)} already` };
  const after = loadCar(next);
  return { spec: next, name, from: now, to: k.read(after, figures(after)), unit: k.unit };
}

// ---- symptoms: how people say it, then the changes to try, best first. The next one is used when the first is at its limit. ----
const SYMPTOMS = [
  { say: ['spins on entry', 'rotates too much on the handbrake', 'oversteers on turn-in'], fix: [['more', 'front-bar', 'A stiffer front bar takes a little bite from the nose, so the car swings round less when you throw it in.'], ['less', 'handbrake', 'A softer handbrake slows the rear wheels less suddenly.']] },
  { say: ['spins on throttle', 'spins when the power comes on', 'too much power', 'too much wheelspin'], fix: [['less', 'power', 'With less torque the rear tyres are not pushed so far past their grip.'], ['less', 'rear-camber', 'A rear tyre that stands straighter grips better under power.']] },
  { say: ['too snappy on lift-off', 'spins on lift-off', 'snaps when I lift the throttle'], fix: [['less', 'engine-braking', 'With less engine braking the rear wheels are not slowed so hard when you lift, so they keep more sideways grip.'], ['more', 'inertia', 'More yaw inertia makes the snap slower.']] },
  { say: ["won't hold angle", 'slide dies', 'drift ends too early', 'not enough power'], fix: [['more', 'power', 'A slide lives on wheelspin. A little more torque keeps the rear wheels spinning.'], ['less', 'gearing', 'Shorter gears turn the same engine into more push.']] },
  { say: ['straightens too fast', 'pulls straight', 'rear grips too soon'], fix: [['less', 'rear-toe', 'Toe-in at the rear steers the car straight. With less of it the slide runs longer.'], ['more', 'power', 'More wheelspin keeps the rear loose.']] },
  { say: ['snaps back the other way', 'fishtails', 'tank slapper', 'hard to catch'], fix: [['more', 'fast-steering', 'With more steering angle at speed you can catch a bigger swing.'], ['more', 'inertia', 'More yaw inertia makes the swing slower, so there is more time to react.'], ['less', 'ratio', 'For a steering wheel: quicker steering lets you straighten the front wheels in time.']] },
  { say: ['swings too fast', 'rotates too fast', 'too nervous', 'too twitchy in a slide'], fix: [['more', 'inertia', 'With more yaw inertia every rotation builds more slowly.'], ['less', 'rear-bar', 'A softer rear bar lets the rear tyres let go more gently.']] },
  { say: ['transitions too slow', 'lazy to change direction', 'feels heavy'], fix: [['less', 'inertia', 'With less yaw inertia the car swings from one side to the other sooner.'], ['more', 'fast-steering', 'More steering angle at speed starts the change of direction sooner.']] },
  { say: ['runs out of steering', 'not enough steering lock', 'spins at big angle'], fix: [['more', 'lock', 'With more lock you can countersteer a bigger angle.'], ['less', 'power', 'The lock is at its limit. With less push the car asks for less angle.']] },
  { say: ['understeers', 'nose washes wide', 'pushes wide', "won't turn in"], fix: [['less', 'front-bar', 'A softer front bar gives the front tyres more bite.'], ['more', 'front-camber', 'More lean keeps the front tyre flatter on the road at full lock.']] },
  { say: ["won't break loose", 'too much rear grip', 'hard to start a slide'], fix: [['less', 'traction-control', 'Traction control shuts the throttle as soon as the rear wheels spin.'], ['more', 'rear-bar', 'A stiffer rear bar overloads the outer rear tyre sooner.'], ['more', 'power', 'More torque breaks the rear tyres loose.'], ['less', 'gearing', 'Shorter gears turn the same engine into more push.']] },
  { say: ['handbrake too weak', 'handbrake does nothing', 'handbrake locks too late'], fix: [['more', 'handbrake', 'More pressure at the rear wheels locks them sooner, also against the engine.']] },
  { say: ['throttle cuts out in a slide', 'engine loses power when the wheels spin'], fix: [['less', 'traction-control', 'Traction control shuts the throttle as soon as the rear wheels spin.']] },
  { say: ['steering dies at speed', 'feels dead on the pad'], fix: [['more', 'fast-steering', 'The game takes steering angle away at speed. A later start gives more of it back.']] },
  { say: ['handbrake too strong', 'handbrake too sudden'], fix: [['less', 'handbrake', 'Less pressure at the rear wheels makes the grab gentler.']] },
  { say: ['hits the limiter', 'revs out in third', 'gears too short'], fix: [['more', 'gearing', 'Longer gears leave more revs in hand.']] },
  { say: ['bogs down', 'revs drop', 'gears too long'], fix: [['less', 'gearing', 'Shorter gears keep the engine in its strong range.'], ['more', 'power', 'More torque pulls the engine back up.']] },
  { say: ['power comes late', 'turbo lag'], fix: [['less', 'lag', 'A lighter turbo spins up sooner. Full boost stays the same.'], ['less', 'gearing', 'Shorter gears keep the revs, and the boost, up.']] },
  { say: ['revs jump up and down', 'throttle too sharp'], fix: [['more', 'flywheel', 'A heavier flywheel smooths the revs.']] },
  { say: ['nervous on the straight', 'wanders on the straight'], fix: [['more', 'rear-toe', 'More toe-in at the rear keeps the car straight.'], ['less', 'fast-steering', 'With less steering angle at speed, small movements of the stick matter less.'], ['more', 'ratio', 'For a steering wheel: small movements of your hands matter less.']] },
  { say: ['steering too slow', "can't countersteer fast enough"], fix: [['more', 'fast-steering', 'On a pad this gives more steering angle at speed.'], ['less', 'ratio', 'For a steering wheel: the front wheels turn further for the same movement of your hands.']] },
  { say: ['steering too quick', 'steering too twitchy'], fix: [['less', 'fast-steering', 'On a pad this takes steering angle away at speed.'], ['more', 'ratio', 'For a steering wheel: the front wheels turn less for the same movement of your hands.']] },
  { say: ['rolls too much', 'wallows'], fix: [['more', 'front-springs', 'Stiffer front springs hold the body up and keep the rear calm.']] },
];
const FILLER = new Set('it its the car when i on my is a an to too and of in at much very really'.split(' '));
const words = t => new Set(t.toLowerCase().replace(/['’]/g, '').split(/[^a-z]+/).filter(w => w && !FILLER.has(w)));
const alike = text => SYMPTOMS.flatMap(s => s.say).filter(t => [...words(t)].some(w => words(text).has(w)));
function findSymptom(text) { // the best match by shared words, or null if nothing fits or two fit equally well
  const want = words(text), score = say => { const w = words(say); return [...w].filter(x => want.has(x)).length / Math.max(w.size, want.size, 1); };
  const [a, b] = SYMPTOMS.map(s => ({ s, p: Math.max(...s.say.map(score)) })).sort((x, y) => y.p - x.p);
  return a.p >= 0.5 && a.p > b.p ? a.s : null;
}

// ---- files: the spec in the style it has, and one line of history for each change ----
function toText(v, pad = '') {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  const list = Array.isArray(v), items = list ? v.map(x => toText(x, pad + '  ')) : Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${toText(x, pad + '  ')}`), [open, close] = list ? '[]' : '{}';
  if (!items.length || list && v.every(x => typeof x !== 'object')) return open + items.join(', ') + close;
  return `${open}\n${items.map(t => `${pad}  ${t}`).join(',\n')}\n${pad}${close}`;
}
const specFile = (o, id) => path.join(o.specs, id + '.json'), historyFile = (o, id) => path.join(o.specs, 'history', id + '.jsonl');
const readSpec = (o, id) => JSON.parse(fs.readFileSync(specFile(o, id), 'utf8'));
const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
function diff(a, b, where = []) { // every place where two specs differ: [path, old, new], null for "not there"
  if (isObject(a) && isObject(b)) return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap(k => diff(a[k], b[k], [...where, k]));
  return same(a, b) ? [] : [[where, a ?? null, b ?? null]];
}
const readHistory = (o, id) => fs.existsSync(historyFile(o, id)) ? fs.readFileSync(historyFile(o, id), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
function save(o, id, spec, entry) {
  fs.writeFileSync(specFile(o, id), toText(spec) + '\n');
  fs.mkdirSync(path.dirname(historyFile(o, id)), { recursive: true });
  fs.appendFileSync(historyFile(o, id), JSON.stringify({ time: new Date().toISOString(), ...entry }) + '\n');
}
const openChanges = history => history.reduce((open, e) => e.undo ? open.slice(0, -1) : [...open, e], []); // changes not undone yet

function undo(o, id) {
  const last = openChanges(readHistory(o, id)).at(-1) || fail('nothing to undo'), spec = readSpec(o, id);
  for (const [where, old, now] of last.set) {
    const name = where.at(-1), holder = where.slice(0, -1).reduce((v, k) => v?.[k], spec);
    if (!same(holder?.[name] ?? null, now)) fail(`${where.join(' ')} was changed by something else after "${last.what}". Nothing was undone. Its old value was ${JSON.stringify(old)}`);
    if (old === null) delete holder[name]; else holder[name] = old;
  }
  save(o, id, spec, { undo: last.what });
  return last.what;
}

// ---- rebuild one car ----
// build-cars.js builds everything in a folder of specs and clears its output first. So one spec goes to a work folder of its own,
// and only physics files that differ are copied to build/cars. Pictures, liveries and models stay as the full build left them,
// because other tools may have added to them. The car keeps the number that it has in the last full build.
function build(o, id) {
  const full = 'node --no-warnings --experimental-ffi tools/build-cars.js', spec = readSpec(o, id), done = path.join(o.out, 'cars'), work = path.join(o.out, 'tune');
  const crd = path.join(done, 'vehicles', stockCar(spec.donor).folder, id.toLowerCase() + '.crd');
  if (!fs.existsSync(crd)) fail(`${id} is not in ${done} yet. Do a full build first: ${full}`);
  delete spec.kit; // no part of the physics, and a tuning build should not depend on it
  spec.xlastId = +fs.readFileSync(crd, 'latin1').match(/<prop name="XLASTID" data="(\d+)"/)[1];
  const clear = () => fs.rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); // another program may hold a file for a moment
  clear(); fs.mkdirSync(path.join(work, 'specs'), { recursive: true });
  try {
    fs.writeFileSync(path.join(work, 'specs', id + '.json'), toText(spec));
    const r = spawnSync(process.execPath, ['--no-warnings', '--experimental-ffi', path.join(__dirname, 'build-cars.js'), '--specs', path.join(work, 'specs'), '--out', work], { encoding: 'utf8' });
    if (r.status !== 0) fail('the build failed, build/cars is unchanged.\n' + (r.stderr || r.error || r.stdout));
    const root = path.join(work, 'cars'), files = fs.readdirSync(path.join(root, 'vehicles', 'physics'), { recursive: true }).map(f => path.join('vehicles', 'physics', f)).filter(f => fs.statSync(path.join(root, f)).isFile());
    if (files.some(f => !fs.existsSync(path.join(done, f)))) fail(`the last full build of ${id} has other files. Do a full build: ${full}`);
    const changed = files.filter(f => !fs.readFileSync(path.join(root, f)).equals(fs.readFileSync(path.join(done, f))));
    for (const f of changed) fs.copyFileSync(path.join(root, f), path.join(done, f));
    return changed;
  } finally { clear(); }
}

// ---- what you see ----
const table = rows => { const w = rows[0].map((_, i) => Math.max(...rows.map(r => r[i].length))); return rows.map(r => '  ' + r.map((t, i) => t.padEnd(w[i])).join('  ').trimEnd()).join('\n'); };
function showCar(o, id) {
  const spec = readSpec(o, id), car = loadCar(spec), f = figures(car), e = f.engine;
  const rows = [['name', 'now', 'allowed', 'more of it means'], ...Object.entries(KNOBS).filter(([, k]) => !k.has || k.has(car)).map(([name, k]) => { const [min, max] = limitsOf(id, name, car, f); return [name, `${show(k.read(car, f))} ${k.unit}`.trim(), `${show(min)} to ${show(max)}`, k.more + (k.unsure ? ' (not proven)' : '')]; })];
  console.log(`${id}: ${spec.vehicleName}${car.setups.length ? `. Values of the garage setup "${car.setups[0].name}"` : ''}\n\n${table(rows)}\n`);
  console.log(`  Engine: ${show(e.Nm)} Nm at ${e.rpmNm} rpm, ${show(e.hp)} hp at ${e.rpmHp} rpm, limiter ${show(e.limiter)} rpm. Clutch ${show(f.clutchNm)} Nm.\n`);
  console.log(table([['gear', ...f.gears.map((_, i) => String(i + 1))], ['top speed, km/h', ...f.gears.map(g => g.kmh.toFixed(0))], ['push', ...f.gears.map(g => (g.push / f.tyreGrip).toFixed(2))]]));
  console.log(`  Push above about 1: full throttle can keep the rear wheels spinning in that gear.\n  Handbrake ${show(f.handbrakeHold)}: above about 1.2 it locks the rear wheels with the throttle held in third, below 1 only with the throttle shut.`);
}
function help(o) {
  console.log(`Usage: node tools/tune.js <car> show | set <name> <number> | more <name> | less <name> | "<symptom>" | undo | history | build\nAdd --build to rebuild the car right after a change.\nTo try something without touching cars/ and build/: --specs <folder with copies of the car files> --out <copy of build/>.\n\nCars: ${carIds(o).join(' ')} (a part of the name is enough)\n\nNames: ${Object.keys(KNOBS).join(' ')}\n\nSymptoms:\n${SYMPTOMS.map(s => '  ' + s.say.join(' | ')).join('\n')}`);
}
const carIds = o => fs.readdirSync(o.specs).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort();
function pickCar(o, text) {
  const ids = carIds(o), t = text.toLowerCase(), hits = ids.filter(i => i.toLowerCase() === t), some = hits.length ? hits : ids.filter(i => i.toLowerCase().includes(t));
  return some.length === 1 ? some[0] : fail(`${some.length ? `"${text}" fits ${some.join(' and ')}` : `there is no car "${text}"`}. Cars: ${ids.join(' ')}`);
}

function main(argv) {
  const o = { specs: path.join(MOD, 'cars'), out: path.join(MOD, 'build'), build: false }, args = [];
  for (let i = 0; i < argv.length; i++) if (argv[i] === '--build') o.build = true; else if (['--specs', '--out'].includes(argv[i])) o[argv[i].slice(2)] = path.resolve(argv[++i] || fail('a folder is missing')); else args.push(argv[i]);
  if (!args.length) return help(o);
  const id = pickCar(o, args[0]), short = id.replace('Drift_', '').toLowerCase(), [cmd = 'show', name, value] = args.slice(1);
  const knob = () => Object.hasOwn(KNOBS, name) ? name : fail(`there is no value "${name || ''}". Names: ${Object.keys(KNOBS).join(' ')}`);
  const rebuild = () => { const n = build(o, id).length; console.log(n ? `Built: ${n} ${n > 1 ? 'files' : 'file'} of ${id} updated. Close the game, run install.cmd with the same choice as last time, start the game.` : `${id} was up to date.`); };
  const finish = () => o.build ? rebuild() : console.log(`To build it: node tools/tune.js ${short} build`);
  const commit = (c, what, why) => {
    const spec = readSpec(o, id), text = `${what}: from ${show(c.from)} to ${show(c.to)} ${c.unit}`.trim();
    save(o, id, c.spec, { what: text, ...(why && { why }), set: diff(spec, c.spec) });
    console.log(`${id}, ${text}`); if (why) console.log(why);
  };
  if (cmd === 'show') return showCar(o, id);
  if (cmd === 'build') return rebuild();
  if (cmd === 'undo') { console.log(`${id}, undone: ${undo(o, id)}`); return finish(); }
  if (cmd === 'history') { const h = readHistory(o, id); return console.log(h.length ? h.map(e => `${new Date(e.time).toLocaleString('sv')}  ${e.undo ? 'undone: ' + e.undo : e.what}`).join('\n') : `No changes to ${id} yet`); }
  if (['set', 'more', 'less'].includes(cmd)) {
    const text = String({ on: 1, off: 0 }[value] ?? value ?? '').replace(',', '.').replace(/%$/, ''), to = cmd === 'set' && (text.trim() && Number.isFinite(+text) ? +text : fail(`write a number: set ${knob()} <number>`));
    const c = change(readSpec(o, id), knob(), cmd === 'set' ? { set: to } : { dir: cmd === 'more' ? 1 : -1 });
    if (c.stuck) return console.log(`Nothing changed: ${c.stuck}`);
    commit(c, `${cmd} ${name}`); return finish();
  }
  const said = args.slice(1).join(' '), s = findSymptom(said) || fail(`"${said}" ${alike(said).length ? 'can mean several things' : 'is not known'}. Say it like one of these:\n${(alike(said).length ? alike(said) : SYMPTOMS.map(s => s.say[0])).map(t => '  ' + t).join('\n')}`);
  const spec = readSpec(o, id);
  for (const [i, [dir, n, why]] of s.fix.entries()) {
    const c = change(spec, n, { dir: dir === 'more' ? 1 : -1 }); if (c.stuck) continue;
    commit(c, `${dir} ${n}`, why); finish();
    const other = s.fix[i + 1]; if (other) console.log(`Still there after a test drive? Say it again, or try: node tools/tune.js ${short} ${other[0]} ${other[1]}`);
    return;
  }
  console.log(`Nothing changed: what helps against "${s.say[0]}" is at its limit on ${id}. Try a garage setting such as the tyre compound.`);
}

module.exports = { KNOBS, SYMPTOMS, TC_ON, TC_OFF, loadCar, engineOf, figures, valueOf, change, findSymptom, limitsOf, diff, toText, stockVdfm, PERS, BOOT };
if (require.main === module) { try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; } }
