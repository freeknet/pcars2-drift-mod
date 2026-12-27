// Test for telemetry.js without the game. A second node process owns a shared memory block under a test name
// and plays a drift whose angles, times and speeds are known. Takes about 50 seconds.
//   node --no-warnings --experimental-ffi tools/test-telemetry.js
'use strict';
const fs = require('fs'), path = require('path'), { spawn, spawnSync } = require('child_process');
const T = require('./telemetry.js');
const FLAGS = ['--no-warnings', '--experimental-ffi'], TOOL = path.join(__dirname, 'telemetry.js'), RAD = Math.PI / 180;

// ---------- the synthetic drive ----------
// Axes like the stock .vdfm files: front is -z, left is +x. Yaw is positive to the left, steering positive to the right.
const WB = 2.79, R_FRONT = 0.3325, R_REAR = 0.3525, SLIP = 0.35;
const ramp = (t, t0, len, a, b) => a + (b - a) * Math.min(1, Math.max(0, (t - t0) / len));
// Each phase: seconds, and a function of the time since its start. angle in degrees, positive = nose to the right.
const lock = (side, deg) => () => ({ v: 2, angle: 0, yaw: -side * 2 * Math.tan(deg * RAD) / WB, steer: side, thr: 0.1 });
const PHASES = [
  [2.0, lock(1, 58)], [2.0, lock(-1, 55)],
  [1.0, () => ({ v: 20, angle: 1, yaw: -0.3, steer: 0.1, thr: 0.4 })],                       // gentle right turn with grip
  [1.5, () => ({ v: 25, angle: 0, yaw: 0, steer: 0, thr: 0 })],                              // coasting: wheel speed calibration
  [0.5, t => ({ v: 25, angle: ramp(t, 0, 0.5, 0, 40), yaw: -1, steer: -0.5, hb: t < 0.2 ? 1 : 0 })], // handbrake entry at 90 km/h
  [4.0, t => ({ v: 25, angle: 40 + 3 * Math.sin(4 * Math.PI * t), yaw: -0.8, steer: -1 })],  // right-hand drift on full countersteer
  [0.8, t => ({ v: 25, angle: ramp(t, 0, 0.8, 40, -35), yaw: 1.5, steer: 0.5 })],            // transition
  [3.0, () => ({ v: 25, angle: -35, yaw: 0.8, steer: 0.6 })],                                // left-hand drift
  [0.5, t => ({ v: 25, angle: ramp(t, 0, 0.5, -35, 0), yaw: 0, steer: 0 })],
  [2.0, () => ({ v: 20, angle: 0, yaw: 0, steer: 0, thr: 0 })],
  [0.3, t => ({ v: 20, angle: ramp(t, 0, 0.3, 0, 30), yaw: -1, steer: -0.5 })],              // power entry at 72 km/h
  [1.5, () => ({ v: 20, angle: 30, yaw: -0.6, steer: -0.5 })],
  [1.0, t => ({ v: 20 - 10 * t, angle: 30 + 150 * t, yaw: -2.6, steer: -1, thr: 0 })],       // spin
  [1.0, t => ({ v: 10 - 10 * t, angle: 180, yaw: 0, steer: 0, thr: 0 })],
  [0.5, () => ({ v: 0, angle: 0, yaw: 0, steer: 0, thr: 0 })],
];
const LENGTH = PHASES.reduce((s, p) => s + p[0], 0);
// Worked out by hand from the phases above. The last second before 90 degrees does not count as drift.
const D1 = 0.3125 + 4 + 0.32, D2 = 0.2133 + 3 + 0.3571, D3 = 0.15 + 0.9;
const TRUTH = {
  drifts: [3, 0], spins: [1, 0], transitions: [1, 0], entries: [2, 0], handbrakeEntries: [1, 0],
  longestDrift: [D1, 0.05], longestChain: [0.3125 + 4 + 0.8 + 3 + 0.3571, 0.05],
  timeOver15: [0.3125 + 4 + 0.2667 + 0.2133 + 3 + 0.2857 + D3, 0.1],
  avgAngle: [(27.5 * 0.3125 + 160 + 8 + 25 * 0.2133 + 105 + 22.5 * 0.3571 + 22.5 * 0.15 + 27) / (D1 + D2 + D3), 0.3], peakAngle: [43, 0.2],
  transitionTime: [0.32, 0.04], entrySpeed: [81, 0.5], rearSlip: [SLIP, 0.01], lockRight: [58, 0.2], lockLeft: [55, 0.2],
  outOfLock: [100 * 4 / (D1 + D2 + D3), 1], rearTempMax: [90, 0.2],
};
function stateAt(t) {
  for (const [len, fn] of PHASES) { if (t < len) return { hb: 0, thr: 0.9, ...fn(t) }; t -= len; }
  return { v: 0, angle: 0, yaw: 0, steer: 0, thr: 0, hb: 0 };
}

// ---------- writer process ----------
function createMap(name) {
  const { ffi, k } = T.windows();
  const f = ffi.dlopen('kernel32.dll', { CreateFileMappingA: { return: 'pointer', arguments: ['pointer', 'pointer', 'uint32', 'uint32', 'uint32', 'string'] } }).functions;
  const handle = f.CreateFileMappingA(0xFFFFFFFFFFFFFFFFn, null, 4, 0, T.SIZE, name); // page file backed, read/write
  const view = k.MapViewOfFile(handle, 2, 0, 0, BigInt(T.SIZE));
  if (!view) throw new Error('cannot create the test mapping');
  return { mem: ffi.toBuffer(view, T.SIZE, false), Sleep: k.Sleep };
}
const put = (b, name, v, i = 0) => { const { type, at } = T.FIELD[name]; if (type === 'f') b.writeFloatLE(v, at + i * 4); else b.writeInt32LE(v, at + i * 4); };
const putText = (b, name, s) => { b.write(s + '\0', T.FIELD[name].at, 'latin1'); };
const busy = ms => { const t = performance.now(); while (performance.now() - t < ms); };

function writeCar(b, s) {
  const a = s.angle * RAD, vz = -s.v * Math.cos(a), slide = s.thr >= 0.9 ? SLIP * s.v : 0;
  put(b, 'mSpeed', s.v); put(b, 'mLocalVelocity', s.v * Math.sin(a), 0); put(b, 'mLocalVelocity', vz, 2);
  put(b, 'mAngularVelocity', s.yaw, 1); put(b, 'mSteering', s.steer); put(b, 'mThrottle', s.thr); put(b, 'mHandBrake', s.hb); put(b, 'mGear', 3);
  for (let i = 0; i < 4; i++) { put(b, 'mTyreRPS', i < 2 ? vz / R_FRONT : -(Math.abs(vz) + slide) / R_REAR, i); put(b, 'mTyreTreadTemp', (i < 2 ? 70 : 90) + 273.15, i); }
}
function play(name) {
  const { mem, Sleep } = createMap(name); let seq = 0, n = 0;
  put(mem, 'mVersion', 9); put(mem, 'mViewedParticipantIndex', 0);
  putText(mem, 'mCarName', 'Ford Mustang RTR Spec - 5D'); putText(mem, 'mCarClassName', 'Drift'); putText(mem, 'mTrackLocation', 'Testville'); putText(mem, 'mTrackVariation', 'Pad');
  const frame = (state, fill, torn) => {
    put(mem, 'mSequenceNumber', ++seq); // odd: writing
    if (torn) { put(mem, 'mGameState', state); writeCar(mem, { v: 99, angle: 175, yaw: 9, steer: 1, thr: 1, hb: 1 }); busy(4); } // half-written garbage, left visible for several polls
    put(mem, 'mGameState', state); fill();
    put(mem, 'mSequenceNumber', ++seq);
  };
  const junk = () => writeCar(mem, { v: 60, angle: 80, yaw: 5, steer: 1, thr: 1, hb: 1 }); // must not be recorded outside driving
  let t0 = performance.now(); while (performance.now() - t0 < 3000) { frame(1, junk); Sleep(8); } // longer than the 2 seconds between two looks for the memory
  t0 = performance.now();
  for (let t; (t = (performance.now() - t0) / 1000) < LENGTH; n++) { frame(2, () => writeCar(mem, stateAt((performance.now() - t0) / 1000)), n % 10 === 5); Sleep(8); }
  t0 = performance.now(); while (performance.now() - t0 < 500) { frame(3, junk); Sleep(8); } // paused, then the process ends like a closed game
  console.log(n);
}
// Writes without a pause: every float in the block carries the frame number, so a mixed copy is easy to see.
function hammer(name) {
  const { mem } = createMap(name), words = new Float32Array(mem.buffer, mem.byteOffset, T.SIZE / 4), at = T.FIELD.mSequenceNumber.at / 4; let seq = 0;
  put(mem, 'mVersion', 9); process.stdout.write('ready\n');
  for (const t0 = performance.now(); performance.now() - t0 < 4000;) { put(mem, 'mSequenceNumber', ++seq); words.fill(seq, 0, at); words.fill(seq, at + 1); put(mem, 'mSequenceNumber', ++seq); busy(0.02); }
}
if (process.argv[2] === '--play') { play(process.argv[3]); process.exit(); }
if (process.argv[2] === '--hammer') { hammer(process.argv[3]); process.exit(); }

// ---------- checks ----------
let bad = 0;
const check = (name, ok, detail = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); };
const near = (name, got, [want, tol]) => check(name, Math.abs(got - want) <= tol, `got ${+got.toFixed(3)}, truth ${+want.toFixed(3)} +/- ${tol}`);
const start = (...args) => { const p = spawn(process.execPath, [...FLAGS, ...args], { stdio: ['pipe', 'pipe', 'inherit'] }); p.text = ''; p.stdout.on('data', d => { p.text += d; }); p.done = new Promise(r => p.on('close', r)); return p; };
const wait = ms => new Promise(r => setTimeout(r, ms));

// Rows as the analysis sees them, made from a list of [seconds, state function], for cases the live drive does not cover.
function rowsOf(phases, dt = 0.01) {
  const rows = []; let t0 = 0;
  for (const [len, fn] of phases) {
    for (let t = 0; t < len - 1e-9; t += dt) {
      const s = { v: 20, yaw: -1, steer: -0.5, thr: 0.9, hb: 0, gear: 3, ...fn(t) }, vz = -s.v * Math.cos(s.angle * RAD), rps = vz / R_REAR;
      rows.push({ t: t0 + t, speed: s.v, vx: s.v * Math.sin(s.angle * RAD), vz, yawRate: s.yaw, steer: s.steer, throttle: s.thr, brake: 0, handbrake: s.hb, gear: s.gear, rpsFL: rps, rpsFR: rps, rpsRL: rps, rpsRR: rps, treadRL: 80, treadRR: 80 });
    }
    t0 += len;
  }
  return rows;
}
const metricsOf = phases => T.analyse({ rows: rowsOf(phases) }).metrics;
const straight = [1, () => ({ angle: 0 })];

(async () => {
  console.log('-- layout');
  // Worked out from the text of the public SharedMemory.h, not from the tool's table: the synthetic writer uses that table too, so it cannot notice a wrong one.
  const HEADER = { mVersion: 0, mGameState: 8, mViewedParticipantIndex: 20, mParticipantInfo: 28, mUnfilteredSteering: 6436, mCarName: 6444, mCarClassName: 6508, mTrackLocation: 6576, mTrackVariation: 6640, mTrackLength: 6704,
    mFuelLevel: 6840, mFuelCapacity: 6844, mSpeed: 6848, mRpm: 6852, mMaxRPM: 6856, mBrake: 6860, mThrottle: 6864, mClutch: 6868, mSteering: 6872, mGear: 6876, mNumGears: 6880, mOrientation: 6908, mLocalVelocity: 6920, mAngularVelocity: 6944, mLocalAcceleration: 6956,
    mTerrain: 7008, mTyreRPS: 7040, mTyreSlipSpeed: 7056, mTyreGrip: 7088, mTyreTreadTemp: 7200, mCrashState: 7280, mAmbientTemperature: 7292, mTrackTemperature: 7296, mRainDensity: 7300, mSequenceNumber: 7320, mEngineTorque: 7392, mHandBrake: 7404, mBrakeBias: 19380, mTyreCompound: 19388 };
  const off = Object.keys(HEADER).filter(n => T.FIELD[n].at !== HEADER[n]);
  check('offsets equal the public header', !off.length, off.join(', ') || Object.keys(HEADER).length + ' fields');

  console.log('-- reading rules');
  const fake = (seqs, inCopy) => ({ seq: () => seqs.shift(), copy: b => b.writeUInt32LE(inCopy, T.FIELD.mSequenceNumber.at) }), buf = Buffer.alloc(T.SIZE);
  check('odd number is torn', T.readFrame(fake([7, 7], 7), buf, 4) === 'torn');
  check('number moving during the copy is torn', T.readFrame(fake([8, 10], 8), buf, 4) === 'torn');
  check('unchanged number is not a new frame', T.readFrame(fake([4, 4], 4), buf, 4) === 'same');
  check('steady even number is good', T.readFrame(fake([8, 8], 8), buf, 4) === 'ok');

  console.log('-- metrics on made-up rows');
  near('wobble of 3 degrees at 2 Hz', metricsOf([straight, [10, t => ({ angle: 40 + 3 * Math.sin(4 * Math.PI * t) })], straight]).wobble, [3 / Math.SQRT2, 0.03]);
  near('steady drift has no wobble', metricsOf([straight, [5, () => ({ angle: 40 })], straight]).wobble, [0, 0.001]);
  let m = metricsOf([straight, [1, t => ({ angle: 105 * t })], [1, t => ({ angle: 105 - 65 * t })], [2, () => ({ angle: 40 })], straight]);
  check('backwards entry to 105 degrees that comes back is a drift, not a spin', m.spins === 0 && m.drifts === 1 && m.peakAngle > 104, `spins ${m.spins}, drifts ${m.drifts}`);
  m = metricsOf([straight, [1, t => ({ angle: 95 * t })], [1, t => ({ angle: 95, v: 20 - 20 * t })], straight]);
  check('stopping past 90 degrees is a spin', m.spins === 1, `spins ${m.spins}`);
  m = metricsOf([straight, [4, t => ({ angle: ((t * 360 + 180) % 360) - 180 })], straight]);
  check('several turns in a row are one spin', m.spins === 1, `spins ${m.spins}`);
  m = metricsOf([straight, [5, () => ({ angle: 41, v: 2, steer: 1 })], straight]);
  check('tight slow turn is not a drift', m.drifts === 0, `drifts ${m.drifts}`);
  m = metricsOf([straight, [3, () => ({ angle: 180, v: 6, gear: -1 })], straight]);
  check('reversing is not a spin', m.spins === 0 && m.drifts === 0, `spins ${m.spins}, drifts ${m.drifts}`);
  const cut = rowsOf([straight, [4, () => ({ angle: 40 })], straight]).filter(r => r.t < 2 || r.t > 3);
  m = T.analyse({ rows: cut }).metrics;
  check('a pause splits a drift and adds no time', m.drifts === 2 && Math.abs(m.timeOver15 - 3) < 0.05, `drifts ${m.drifts}, over 15: ${m.timeOver15.toFixed(2)} s`);
  // Same drive with mirrored axes and other wheel speed units: the numbers must not depend on the game's conventions.
  const flip = rowsOf([straight, [1, () => ({ angle: 0, thr: 0, yaw: 0 })], [1, () => ({ angle: 1, steer: 0.2 })], [3, () => ({ angle: 40, steer: -1 })], straight]);
  const plain = T.analyse({ rows: flip.map(r => ({ ...r })) }).metrics;
  const mirror = T.analyse({ rows: flip.map(r => ({ ...r, vx: -r.vx, vz: -r.vz, yawRate: -r.yawRate, rpsFL: r.rpsFL / 6.2832, rpsFR: r.rpsFR / 6.2832, rpsRL: r.rpsRL / 6.2832, rpsRR: r.rpsRR / 6.2832 })) }).metrics;
  check('result does not depend on axis signs or wheel speed units', Object.keys(plain).every(k => Object.is(plain[k], mirror[k]) || Math.abs(plain[k] - mirror[k]) < 1e-3) && plain.outOfLock > 99, `full countersteer ${plain.outOfLock.toFixed(0)}% / ${mirror.outOfLock.toFixed(0)}%`);

  console.log('-- wheelbase from the car files');
  near('by car name', T.wheelbase("Ford Mustang '66 RTR TransAm"), [2.743, 0.05]);
  near('new car through its donor', T.wheelbase('Not a stock name', 'Nissan_Skyline_R34_SMSR'), [2.665, 0.01]);

  console.log('-- two processes, writer never pauses');
  const hName = 'pc2telemetry_hammer_' + process.pid, h = start(__filename, '--hammer', hName);
  while (!h.text.includes('ready')) await wait(20);
  const map = T.openMap(hName), n = { ok: 0, torn: 0, same: 0 }; let mixed = 0, blindMixed = 0, last = -1;
  const whole = b => { const w = new Float32Array(b.buffer, b.byteOffset, T.SIZE / 4), at = T.FIELD.mSequenceNumber.at / 4; for (let i = 1; i < w.length; i++) if (i !== at && w[i] !== w[1]) return false; return true; };
  for (const t0 = Date.now(); Date.now() - t0 < 2000;) {
    const r = T.readFrame(map, buf, last); n[r]++;
    if (r === 'ok') { last = T.get(buf, 'mSequenceNumber'); if (!whole(buf)) mixed++; }
    map.copy(buf); if (!whole(buf)) blindMixed++;
  }
  map.close();
  check('no mixed frame was accepted', n.ok > 100 && mixed === 0, `accepted ${n.ok}, rejected ${n.torn}, mixed among accepted ${mixed}`);
  check('without the check mixed frames would get in', blindMixed > 0, `${blindMixed} mixed copies when reading blindly`);
  await h.done;

  console.log(`-- full recording, ${LENGTH.toFixed(0)} seconds`);
  const out = path.join(__dirname, '..', 'runs', 'selftest-' + process.pid), name = 'pc2telemetry_test_' + process.pid;
  const rec = start(TOOL, 'record', 'synthetic', '--map', name, '--out', out, '--note', 'self test');
  for (let i = 0; i < 100 && !rec.text.includes('Waiting: '); i++) await wait(100); // the process list can take a while on a busy PC
  check('waits with a clear message while there is no shared memory', /Waiting: the game/.test(rec.text), JSON.stringify(rec.text.trim().split('\n').pop()));
  const player = start(__filename, '--play', name);
  await player.done; await rec.done;
  check('ends by itself when the writer goes away', /Saved .*synthetic\.csv/.test(rec.text));
  const csvs = fs.readdirSync(out).filter(f => f.endsWith('.csv')); check('one run file', csvs.length === 1, csvs.join(', '));
  const run = T.loadRun(path.join(out, csvs[0])), frames = +player.text.trim();
  check('header has car, track, note and wheelbase', run.meta.car === 'Ford Mustang RTR Spec - 5D' && run.meta.track === 'Testville' && run.meta.note === 'self test' && run.meta.wheelbase === WB, `wheelbase ${run.meta.wheelbase}`);
  check('torn frames were met and dropped', run.meta.tornDropped > 0 && !run.rows.some(r => r.speed > 30), `${run.meta.tornDropped} torn reads, fastest sample ${Math.max(...run.rows.map(r => r.speed))} m/s (garbage was 60 and 99)`);
  check('almost every frame was caught', run.rows.length > frames * 0.95, `${run.rows.length} of ${frames} frames`);
  const res = T.analyse(run);
  for (const [k, truth] of Object.entries(TRUTH)) near(k, res.metrics[k], truth);
  check('signs found from the drive', res.cal.forward === -1 && res.cal.steerSign === -1);
  // The angle of every single sample against the script. The clock offset between the two processes is fitted first.
  const err = off => { const e = run.rows.map(r => { const s = stateAt(r.t + off); return s.v < 3 || r.speed < 3 ? 0 : Math.abs(s.angle * RAD - Math.atan2(r.vx, -r.vz)) / RAD; }).sort((a, b) => a - b); return e[Math.floor(e.length * 0.99)]; };
  let best = 0; for (let o = -0.05; o <= 0.05; o += 0.001) if (err(o) < err(best)) best = o;
  check('drift angle of single samples', err(best) < 1, `99% are within ${err(best).toFixed(2)} degrees`);

  console.log('-- commands');
  const cli = (...a) => { const r = spawnSync(process.execPath, [...FLAGS, TOOL, ...a, '--out', out], { encoding: 'utf8' }); return r.stdout + r.stderr; };
  const rep = cli('report', 'synthetic'); check('report', /Longest drift/.test(rep) && /ended in a spin/.test(rep) && /radians per second, rear tyre radius 0\.35/.test(rep)); console.log(rep.replace(/^/gm, '     '));
  // Second and third run: copies with another angle, to see what compare says.
  const copy = (label, stampNo, k, spec) => {
    const lines = fs.readFileSync(run.csv, 'utf8').trim().split('\n'), h = lines[0].split(','), ix = h.indexOf('vx'), iz = h.indexOf('vz');
    const body = lines.slice(1).map(l => { const v = l.split(','), a = Math.atan2(+v[ix], -v[iz]), s = Math.hypot(v[ix], v[iz]), q = Math.abs(a) < 1.2 ? a * k : a; v[ix] = s * Math.sin(q); v[iz] = -s * Math.cos(q); return v.join(','); });
    const base = path.join(out, `20260101-00000${stampNo}-${label}`); fs.writeFileSync(base + '.csv', [lines[0], ...body].join('\n')); fs.writeFileSync(base + '.json', JSON.stringify({ ...run.meta, label, carSpec: { spec } }));
  };
  [1, 1.01, 0.99].forEach((k, i) => copy('stock', i, k, { chassis: { '[CONTROLS]': { SteerLockRange: [60, 0, 0] } } }));
  [1.2, 1.21, 1.19].forEach((k, i) => copy('mod', i + 3, k, { chassis: { '[CONTROLS]': { SteerLockRange: [65, 0, 0] } } }));
  const cmp = cli('compare', 'stock', 'mod'); console.log(cmp.replace(/^/gm, '     '));
  check('compare shows the changed setting', /SteerLockRange: \[60,0,0\] -> \[65,0,0\]/.test(cmp));
  check('compare tells a real change from spread', /Average angle in drift .*real change/.test(cmp) && /Transitions .*no change/.test(cmp));
  const lv = start(TOOL, 'live', '--map', name, '--seconds', '6'), p2 = start(__filename, '--play', name); await lv.done; p2.kill();
  const lines = lv.text.split('\n').filter(l => l.startsWith('ok, torn')), line = d => new RegExp(`^ok, torn \\d+  angle +\\+0\\.0 +7 km/h .*steer ${d}100%.*hb +0%.*g3.*tyres 70 70\\|90 90 C`);
  check('live line, right then left lock', lines.some(l => line('\\+').test(l)) && lines.slice(lines.findIndex(l => line('\\+').test(l))).some(l => line('-').test(l)), '\n     ' + lines[0] + '\n     ' + lines.at(-1));
  const rs = start(TOOL, 'record', 'stop', '--map', name, '--out', out), p3 = start(__filename, '--play', name); for (let i = 0; i < 150 && !rs.text.includes('REC '); i++) await wait(100); await wait(1000); rs.stdin.write('\n'); await rs.done; p3.kill();
  check('Enter stops and saves', /stopped by you/.test(JSON.stringify(T.loadRun(path.join(out, fs.readdirSync(out).find(f => f.endsWith('-stop.csv')))).meta)));

  console.log('-- log-scan');
  const logs = path.join(out, 'logs'); fs.mkdirSync(logs); fs.writeFileSync(path.join(logs, 'old.log'), 'before\n'); fs.writeFileSync(path.join(logs, 'same.log'), 'same\n');
  const list = [{ dir: logs, depth: 2, want: /\.(log|dmp)$/ }];
  T.logScan({ out, mark: true }, list);
  fs.writeFileSync(path.join(logs, 'old.log'), 'after the crash\nsecond line\n'); fs.writeFileSync(path.join(logs, 'MWLDumpFnl.dmp'), fakeDump());
  const hits = T.logScan({ out }, list), by = n => hits.find(x => x.file.endsWith(n)) || { lines: [] };
  check('finds the new and the changed file only', hits.length === 2 && by('.dmp').isNew === true && by('old.log').isNew === false);
  check('shows first lines', by('old.log').lines[0] === 'after the crash');
  check('reads the crash address from a dump', by('.dmp').lines.join(' ') === 'exception 0xC0000005 (access violation, write at 0x10) in pCARS2AVX.exe at offset 0x3B2A50', by('.dmp').lines.join(' '));

  fs.rmSync(out, { recursive: true, force: true });
  console.log(bad ? `\n${bad} checks failed` : '\nall checks passed'); process.exitCode = bad ? 1 : 0;
})();

function fakeDump() {
  const b = Buffer.alloc(1024), base = 0x140000000n, name = 'C:\\game\\pCARS2AVX.exe';
  b.write('MDMP'); b.writeUInt32LE(2, 8); b.writeUInt32LE(32, 12);
  b.writeUInt32LE(4, 32); b.writeUInt32LE(112, 36); b.writeUInt32LE(100, 40); b.writeUInt32LE(6, 44); b.writeUInt32LE(168, 48); b.writeUInt32LE(300, 52);
  b.writeUInt32LE(1, 100); b.writeBigUInt64LE(base, 104); b.writeUInt32LE(0x2700000, 112); b.writeUInt32LE(600, 124);
  b.writeUInt32LE(0xC0000005, 308); b.writeBigUInt64LE(base + 0x3B2A50n, 324); b.writeBigUInt64LE(1n, 340); b.writeBigUInt64LE(0x10n, 348);
  b.writeUInt32LE(name.length * 2, 600); b.write(name, 604, 'utf16le');
  return b;
}
