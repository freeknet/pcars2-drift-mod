// Drift telemetry for Project CARS 2: reads the game's shared memory, records runs, reports drift metrics.
// Read-only towards the game. Writes only to _DriftMod/runs (or --out).
//   node --no-warnings --experimental-ffi tools/telemetry.js live | record <label> | report <run> | compare <a> <b> | log-scan
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const MOD = path.resolve(__dirname, '..'), GAME = path.resolve(MOD, '..'), RUNS = path.join(MOD, 'runs');
const DEG = 180 / Math.PI, KMH = 3.6;

// ---------- memory layout ----------
// Field order of SharedMemory.h version 9. u = uint, i = int, f = float, b = bool, c = char.
// Offsets follow from C alignment, so a typo here changes SIZE and the check below stops the tool.
const HEADER = `u mVersion mBuildVersionNumber mGameState mSessionState mRaceState
i mViewedParticipantIndex mNumParticipants
f mParticipantInfo[1600]
f mUnfilteredThrottle mUnfilteredBrake mUnfilteredSteering mUnfilteredClutch
c mCarName[64] mCarClassName[64]
u mLapsInEvent
c mTrackLocation[64] mTrackVariation[64]
f mTrackLength
i mNumSectors
b mLapInvalidated
f mBestLapTime mLastLapTime mCurrentTime mSplitTimeAhead mSplitTimeBehind mSplitTime mEventTimeRemaining mPersonalFastestLapTime mWorldFastestLapTime mSectorTimes[12]
u mHighestFlagColour mHighestFlagReason mPitMode mPitSchedule mCarFlags
f mOilTempCelsius mOilPressureKPa mWaterTempCelsius mWaterPressureKPa mFuelPressureKPa mFuelLevel mFuelCapacity mSpeed mRpm mMaxRPM mBrake mThrottle mClutch mSteering
i mGear mNumGears
f mOdometerKM
b mAntiLockActive
i mLastOpponentCollisionIndex
f mLastOpponentCollisionMagnitude
b mBoostActive
f mBoostAmount mOrientation[3] mLocalVelocity[3] mWorldVelocity[3] mAngularVelocity[3] mLocalAcceleration[3] mWorldAcceleration[3] mExtentsCentre[3]
u mTyreFlags[4] mTerrain[4]
f mTyreY[4] mTyreRPS[4] mTyreSlipSpeed[4] mTyreTemp[4] mTyreGrip[4] mTyreHeightAboveGround[4] mTyreLateralStiffness[4] mTyreWear[4] mBrakeDamage[4] mSuspensionDamage[4] mBrakeTempCelsius[4] mTyreTreadTemp[4] mTyreLayerTemp[4] mTyreCarcassTemp[4] mTyreRimTemp[4] mTyreInternalAirTemp[4]
u mCrashState
f mAeroDamage mEngineDamage mAmbientTemperature mTrackTemperature mRainDensity mWindSpeed mWindDirectionX mWindDirectionY mCloudBrightness
u mSequenceNumber
f mWheelLocalPositionY[4] mSuspensionTravel[4] mSuspensionVelocity[4] mAirPressure[4] mEngineSpeed mEngineTorque mWings[2] mHandBrake
f mParticipantTimes[512]
b mLapsInvalidated[64]
u mRaceStates[64] mPitModes[64]
f mOrientations[192] mSpeeds[64]
c mCarNames[4096] mCarClassNames[4096]
i mEnforcedPitStopLap
c mTranslatedTrackLocation[64] mTranslatedTrackVariation[64]
f mBrakeBias mTurboBoostPressure
c mTyreCompound[160]
u mPitSchedules[64] mHighestFlagColours[64] mHighestFlagReasons[64] mNationalities[64]
f mSnowDensity`;
const FIELD = {};
let SIZE = 0;
for (const line of HEADER.split('\n')) {
  const [type, ...names] = line.trim().split(/\s+/), w = type === 'b' || type === 'c' ? 1 : 4;
  for (const n of names) {
    const [, name, count] = /^(\w+)(?:\[(\d+)\])?$/.exec(n);
    SIZE = Math.ceil(SIZE / w) * w;
    FIELD[name] = { type, at: SIZE };
    SIZE += w * (count || 1);
  }
}
SIZE = Math.ceil(SIZE / 4) * 4;
if (SIZE !== 20576) throw new Error('layout table is wrong: ' + SIZE + ' bytes, expected 20576');

function get(buf, name, i = 0) {
  const { type, at } = FIELD[name];
  return type === 'f' ? buf.readFloatLE(at + i * 4) : type === 'u' ? buf.readUInt32LE(at + i * 4) : type === 'i' ? buf.readInt32LE(at + i * 4) : buf[at + i];
}
function text(buf, name, i = 0, len = 64) {
  const s = buf.subarray(FIELD[name].at + i * len, FIELD[name].at + (i + 1) * len), end = s.indexOf(0);
  return s.toString('utf8', 0, end < 0 ? len : end);
}
const GAME_STATE = ['exited', 'menu', 'driving', 'paused', 'in-game menu', 'restarting', 'replay', 'menu replay'];
const DRIVING = 2;

// ---------- Windows calls ----------
let win;
function windows() {
  if (win) return win;
  let ffi;
  try { ffi = require('node:ffi'); } catch { throw new Error('start node with --experimental-ffi: node --no-warnings --experimental-ffi tools/telemetry.js ...'); }
  const k = ffi.dlopen('kernel32.dll', {
    OpenFileMappingA: { return: 'pointer', arguments: ['uint32', 'int32', 'string'] },
    MapViewOfFile: { return: 'pointer', arguments: ['pointer', 'uint32', 'uint32', 'uint32', 'uint64'] },
    UnmapViewOfFile: { return: 'int32', arguments: ['pointer'] },
    CloseHandle: { return: 'int32', arguments: ['pointer'] },
    RtlMoveMemory: { return: 'void', arguments: ['buffer', 'pointer', 'uint64'] },
    Sleep: { return: 'void', arguments: ['uint32'] },
  }).functions;
  // Without this, Sleep(1) lasts about 15 ms and frames are missed.
  ffi.dlopen('winmm.dll', { timeBeginPeriod: { return: 'uint32', arguments: ['uint32'] } }).functions.timeBeginPeriod(1);
  return (win = { ffi, k });
}

const FILE_MAP_READ = 4;
function openMap(name) {
  const { ffi, k } = windows();
  const handle = k.OpenFileMappingA(FILE_MAP_READ, 0, name);
  if (!handle) return null;
  const view = k.MapViewOfFile(handle, FILE_MAP_READ, 0, 0, BigInt(SIZE)); // fails if the mapping is smaller than SIZE
  if (!view) { k.CloseHandle(handle); throw new Error(`shared memory ${name} exists but is smaller than ${SIZE} bytes: not version 9`); }
  return {
    seq: () => ffi.getUint32(view, FIELD.mSequenceNumber.at),
    copy: buf => k.RtlMoveMemory(buf, view, BigInt(SIZE)),
    close() { k.UnmapViewOfFile(view); k.CloseHandle(handle); },
  };
}

// The game makes the sequence number odd while writing and even again when done.
// A copy is good only if the number was even and did not move during the copy.
function readFrame(map, buf, lastSeq) {
  const before = map.seq();
  if (before & 1) return 'torn';
  if (before === lastSeq) return 'same';
  map.copy(buf);
  return map.seq() === before && get(buf, 'mSequenceNumber') === before ? 'ok' : 'torn';
}

// ---------- samples ----------
const WHEELS = ['FL', 'FR', 'RL', 'RR'], celsius = k => k > 0 ? k - 273.15 : 0;
const four = (prefix, fn) => WHEELS.map((w, i) => [prefix + w, b => fn(b, i)]);
const mine = (b, off) => { const i = Math.max(0, get(b, 'mViewedParticipantIndex')); return i < 64 ? b.readFloatLE(FIELD.mParticipantInfo.at + i * 100 + off) : 0; };
const COLUMNS = [
  ['seq', b => get(b, 'mSequenceNumber')], ['speed', b => get(b, 'mSpeed')],
  ['vx', b => get(b, 'mLocalVelocity', 0)], ['vy', b => get(b, 'mLocalVelocity', 1)], ['vz', b => get(b, 'mLocalVelocity', 2)],
  ['yawRate', b => get(b, 'mAngularVelocity', 1)], ['heading', b => get(b, 'mOrientation', 1)],
  ['ax', b => get(b, 'mLocalAcceleration', 0)], ['az', b => get(b, 'mLocalAcceleration', 2)],
  ['steer', b => get(b, 'mSteering')], ['steerInput', b => get(b, 'mUnfilteredSteering')],
  ['throttle', b => get(b, 'mThrottle')], ['brake', b => get(b, 'mBrake')], ['clutch', b => get(b, 'mClutch')], ['handbrake', b => get(b, 'mHandBrake')],
  ['gear', b => get(b, 'mGear')], ['rpm', b => get(b, 'mRpm')], ['torque', b => get(b, 'mEngineTorque')],
  ...four('rps', (b, i) => get(b, 'mTyreRPS', i)),
  ...four('tread', (b, i) => celsius(get(b, 'mTyreTreadTemp', i))),
  ...four('slipSpeed', (b, i) => get(b, 'mTyreSlipSpeed', i)), ...four('grip', (b, i) => get(b, 'mTyreGrip', i)),
  ...four('terrain', (b, i) => get(b, 'mTerrain', i)),
  ['x', b => mine(b, 68)], ['z', b => mine(b, 76)], ['lapDist', b => mine(b, 80)], ['crash', b => get(b, 'mCrashState')],
];
const decode = buf => Object.fromEntries(COLUMNS.map(([n, fn]) => [n, fn(buf)]));
const cell = v => Number.isInteger(v) ? v : +v.toPrecision(6);

const median = a => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// Signs and units the header file does not state are taken from the driving itself.
class Calibration {
  constructor() { this.fwdVotes = 0; this.steerVotes = 0; this.calm = 0; this.rear = []; }
  add(s) {
    if (s.gear > 0 && s.speed > 5) this.fwdVotes += Math.sign(s.vz);
    // Steering and yaw agree only with grip. Passing through zero in a transition does not count, hence the 60 calm frames.
    this.calm = Math.abs(s.vx) < 0.08 * Math.abs(s.vz) ? this.calm + 1 : 0;
    const rolling = s.speed > 1 && s.speed < 4 && s.throttle < 0.5 && s.gear > 0; // too slow to slide
    if ((this.calm > 60 || rolling) && Math.abs(s.steer) > 0.03 && Math.abs(s.yawRate) > 0.05) this.steerVotes += Math.sign(s.steer * s.yawRate);
    const coasting = s.speed > 8 && s.throttle < 0.05 && s.brake < 0.02 && s.handbrake < 0.02 && Math.abs(s.vx) < 0.05 * Math.abs(s.vz) && Math.abs(s.yawRate) < 0.1;
    if (!coasting) return;
    this.rear.push((Math.abs(s.rpsRL) + Math.abs(s.rpsRR)) / 2 / s.speed);
    if (this.rear.length > 2000) this.rear.shift();
  }
  // The stock .vdfm files put the front axle at negative z, so that is the guess until the car has moved.
  get forward() { return this.fwdVotes > 0 ? 1 : -1; }
  get steerSign() { return Math.sign(this.steerVotes); } // +1: positive steering gives positive yaw rate
  get rearRate() { const r = this.rear.length >= 20 ? median(this.rear) : 0; return r > 0 ? r : NaN; } // wheel speed units per m/s
}

// Drift angle: direction of travel seen from the car. 0 = straight, 180 = backwards.
// Positive = travel is towards +x, which is the left side in the stock .vdfm files, so the nose points right.
const driftAngle = (s, forward) => s.speed < 2 ? 0 : Math.atan2(s.vx, forward * s.vz) * DEG;
// 0 = rear wheels roll freely at any drift angle, +1 = they turn faster than that by the full car speed.
const rearSlip = (s, cal) => (((Math.abs(s.rpsRL) + Math.abs(s.rpsRR)) / 2) / cal.rearRate - Math.abs(s.vz)) / Math.max(s.speed, 2);

// ---------- waiting and polling ----------
function gameRunning() {
  try { return /pCARS2/i.test(execFileSync('tasklist', ['/FI', 'IMAGENAME eq pCARS2*', '/FO', 'CSV', '/NH'], { encoding: 'utf8', windowsHide: true })); } catch { return false; }
}
function whyNoMap(name) {
  if (!gameRunning()) return 'the game is not running. Start it yourself, this window picks it up';
  return pc1Shared() ? 'the game shares Project CARS 1 data. Set Options > System > Shared Memory to "Project CARS 2"'
    : `the game runs but ${name} is missing. Set Options > System > Shared Memory to "Project CARS 2"`;
}
function pc1Shared() { const { k } = windows(), h = k.OpenFileMappingA(FILE_MAP_READ, 0, '$pcars$'); if (h) k.CloseHandle(h); return !!h; }

const tty = process.stdout.isTTY;
let shown = '';
function status(line) {
  if (tty) { const w = (process.stdout.columns || 120) - 1; process.stdout.write('\r' + line.slice(0, w).padEnd(w)); }
  else if (line !== shown) console.log(line);
  shown = line;
}
const say = line => { if (tty && shown) process.stdout.write('\n'); shown = ''; console.log(line); };

// Calls onFrame(buf, stats) for each good new frame and onIdle(reason) while there is none.
// Ends on Enter, Ctrl+C, --seconds, or when the game goes away after onFrame has seen it.
async function watch({ map: name = '$pcars2$', seconds }, onFrame, onIdle) {
  const { k } = windows(), buf = Buffer.alloc(SIZE), stats = { frames: 0, torn: 0, missed: 0 };
  let stop = false, map = null, lastSeq = -1, lastGood = Date.now(), nextOpen = 0, end = Infinity, seen = false;
  const quit = () => { stop = true; };
  process.once('SIGINT', quit); process.stdin.once('data', quit);
  try {
    for (let n = 1; !stop && Date.now() < end; n++) {
      if (n % 8 === 0) await new Promise(setImmediate); // lets Enter and Ctrl+C through
      if (!map) {
        if (Date.now() < nextOpen) { k.Sleep(5); continue; }
        map = openMap(name);
        if (!map) {
          if (seen) return { ...stats, ended: 'the game closed' };
          onIdle('Waiting: ' + whyNoMap(name)); nextOpen = Date.now() + 2000; continue;
        }
        lastGood = Date.now();
      }
      const r = readFrame(map, buf, lastSeq), now = Date.now();
      if (r === 'ok') {
        const version = get(buf, 'mVersion'), seq = get(buf, 'mSequenceNumber');
        if (version !== 9) throw new Error(`shared memory version is ${version}, this tool knows version 9 only`);
        if (lastSeq >= 0 && seq > lastSeq) stats.missed += (seq - lastSeq) / 2 - 1;
        if (!seen && seconds) end = now + seconds * 1000;
        seen = true; lastSeq = seq; lastGood = now; stats.frames++;
        if (onFrame(buf, stats) === false) end = 0;
      } else if (r === 'torn') stats.torn++;
      if (now - lastGood > 2000) {
        if (seen && !gameRunning()) return { ...stats, ended: 'the game closed' }; // another tool may keep the dead memory open
        // Our own handle keeps the memory alive after the game has gone, so let go and look again.
        map.close(); map = null; nextOpen = 0; onIdle('Shared memory is not changing (loading, or the game has stopped)');
        k.Sleep(50); lastGood = now;
        continue;
      }
      k.Sleep(1);
    }
    return { ...stats, ended: stop ? 'stopped by you' : 'time is up' };
  } finally { if (map) map.close(); process.removeListener('SIGINT', quit); process.stdin.removeListener('data', quit); process.stdin.pause(); }
}

// ---------- live ----------
const signed = (v, d = 0) => (v >= 0 ? '+' : '-') + Math.abs(v).toFixed(d);
function readout(s, cal, stats) {
  const slip = Number.isFinite(cal.rearRate) ? signed(rearSlip(s, cal), 2) : 'n/a ';
  const t = w => s['tread' + w].toFixed(0);
  return `ok, torn ${stats.torn}  angle ${signed(driftAngle(s, cal.forward), 1).padStart(6)}  ${(s.speed * KMH).toFixed(0).padStart(3)} km/h  yaw ${signed(s.yawRate * DEG).padStart(4)}/s  steer ${signed(s.steer * 100).padStart(4)}%  thr ${(s.throttle * 100).toFixed(0).padStart(3)}%  hb ${(s.handbrake * 100).toFixed(0).padStart(3)}%  g${s.gear}  slip ${slip}  tyres ${t('FL')} ${t('FR')}|${t('RL')} ${t('RR')} C`;
}
async function live(opt) {
  const cal = new Calibration(); let next = 0;
  console.log('Live readout. Enter or Ctrl+C stops. "slip" appears after 1 second of coasting straight above 30 km/h.');
  const r = await watch(opt, (buf, stats) => {
    const state = get(buf, 'mGameState'), s = decode(buf);
    if (state === DRIVING) cal.add(s);
    if (Date.now() < next) return;
    next = Date.now() + (tty ? 100 : 500);
    status(state === DRIVING ? readout(s, cal, stats) : `Connected: ${GAME_STATE[state] || state}, no car on track`);
  }, status);
  say(`Ended: ${r.ended}. Frames ${r.frames}, missed ${r.missed}, torn reads dropped ${r.torn}.`);
}

// ---------- car facts for the run header ----------
const same = (a, b) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
function* filesUnder(dir, depth = 9) {
  let list; try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of list) { const p = path.join(dir, e.name); if (e.isDirectory()) { if (depth) yield* filesUnder(p, depth - 1); } else yield p; }
}
function findSpec(carName) {
  let files; try { files = fs.readdirSync(path.join(MOD, 'cars')).filter(f => f.endsWith('.json')); } catch { return null; }
  for (const f of files) {
    try {
      const raw = fs.readFileSync(path.join(MOD, 'cars', f)), spec = JSON.parse(raw);
      if (same(spec.vehicleName, carName) || same(spec.id, carName)) return { file: 'cars/' + f, sha1: crypto.createHash('sha1').update(raw).digest('hex'), spec };
    } catch { /* a half-written spec is not our problem */ }
  }
  return null;
}
// Name, file and wheelbase of every car. Wheelbase in metres from the .vdfm: front-left z at 0x90, rear-left z at 0xA8.
// The loose files in the game folder come first, because with the mod installed those are what the game loads.
// Read once, before the drive starts: it takes 0.1 s or more, and frames would be lost meanwhile.
let cars;
function carIndex() {
  if (cars) return cars;
  cars = [];
  const plain = s => s.replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const prop = (xml, n) => plain((new RegExp(`<prop name="${n}" data="([^"]*)"`).exec(xml) || [])[1] || '');
  for (const [boot, phys] of [[GAME, GAME], [path.join(MOD, 'extracted/BOOTFLOW'), path.join(MOD, 'extracted/PHYSICSPERSISTENT')]]) for (const f of filesUnder(path.join(boot, 'vehicles'), 1)) {
    if (!/\.crd$/i.test(f)) continue;
    const xml = fs.readFileSync(f, 'latin1'), v = path.join(phys, 'vehicles/physics/vehicles', prop(xml, 'Vehicle Physics Model') + '.vdfm');
    if (!fs.existsSync(v)) continue;
    const b = fs.readFileSync(v), wb = b.length < 0xAC ? 0 : b.readFloatLE(0xA8) - b.readFloatLE(0x90);
    if (wb > 1.5 && wb < 5) cars.push({ name: prop(xml, 'Vehicle Name'), file: path.basename(f, path.extname(f)), wheelbase: +wb.toFixed(3) });
  }
  return cars;
}
function wheelbase(carName, donor) {
  const car = carIndex().find(c => same(c.name, carName)) || carIndex().find(c => same(c.file, donor));
  return car ? car.wheelbase : null;
}

// ---------- record ----------
const stamp = d => d.getFullYear() + [d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('') + '-' + [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join('');
function runHeader(buf, label, note) {
  const car = text(buf, 'mCarName'), found = findSpec(car);
  return {
    label, note: note || '', started: new Date().toISOString(), car, carClass: text(buf, 'mCarClassName'),
    track: text(buf, 'mTrackLocation'), layout: text(buf, 'mTrackVariation'), trackLength: cell(get(buf, 'mTrackLength')),
    gameBuild: get(buf, 'mBuildVersionNumber'), gears: get(buf, 'mNumGears'), maxRpm: cell(get(buf, 'mMaxRPM')),
    settings: { // rounded, so that compare does not report a drop of fuel as a changed setting
      tyres: WHEELS.map((_, i) => text(buf, 'mTyreCompound', i, 40)), brakeBias: +get(buf, 'mBrakeBias').toFixed(3),
      ambientC: Math.round(get(buf, 'mAmbientTemperature')), trackC: Math.round(get(buf, 'mTrackTemperature')), rain: +get(buf, 'mRainDensity').toFixed(1),
      fuelLitres: Math.round(get(buf, 'mFuelLevel') * get(buf, 'mFuelCapacity')),
    },
    wheelbase: wheelbase(car, found && found.spec.donor), carSpec: found,
  };
}
const tidy = label => label.replace(/[^\w.-]+/g, '_'); // labels become file names
async function record(label, opt) {
  if (!label) throw new Error('usage: record <label> [--note "..."] [--seconds n]');
  label = tidy(label);
  const dir = path.resolve(opt.out || RUNS); fs.mkdirSync(dir, { recursive: true });
  const cal = new Calibration(), files = [];
  let run = null, next = 0, latest = null, r;
  const flush = () => { if (run && run.lines.length) { fs.writeSync(run.fd, run.lines.join('\n') + '\n'); run.lines = []; } };
  const finish = (ended, stats) => {
    if (!run) return;
    flush(); fs.closeSync(run.fd);
    Object.assign(run.head, { ended, rows: run.rows, seconds: +(run.last).toFixed(2), framesMissed: stats.missed - run.missed0, tornDropped: stats.torn - run.torn0 });
    fs.writeFileSync(run.base + '.json', JSON.stringify(run.head, null, 2));
    say(`Saved ${run.base}.csv (${run.rows} samples, ${run.last.toFixed(1)} s, ${run.head.tornDropped} torn reads dropped, ${run.head.framesMissed} frames missed)`);
    run = null;
  };
  carIndex();
  console.log(`Recording "${label}" as soon as you drive. Enter or Ctrl+C stops and saves.`);
  try { r = await watch({ ...opt, seconds: 0 }, (buf, stats) => {
    latest = stats; const at = performance.now(); // before anything slow, so that the times fit the samples
    const state = get(buf, 'mGameState');
    if (state !== DRIVING) { if (Date.now() > next) { next = Date.now() + 500; status(`${run ? 'Recording is on hold' : 'Connected'}: ${GAME_STATE[state] || state}`); } return; }
    const id = text(buf, 'mCarName') + '|' + text(buf, 'mTrackLocation') + '|' + text(buf, 'mTrackVariation');
    if (run && run.id !== id) finish('car or track changed', stats);
    if (!run) {
      let base = path.join(dir, `${stamp(new Date())}-${label}`); for (let i = 2; fs.existsSync(base + '.csv'); i++) base = base.replace(/(~\d+)?$/, '~' + i);
      const head = runHeader(buf, label, opt.note);
      run = { id, base, head, fd: fs.openSync(base + '.csv', 'wx'), lines: ['t,' + COLUMNS.map(c => c[0]).join(',')], rows: 0, last: 0, t0: at, torn0: stats.torn, missed0: stats.missed };
      files.push(base + '.csv');
      fs.writeFileSync(base + '.json', JSON.stringify(head, null, 2)); // written now so a killed recording is still usable
      say(`Car "${head.car}", track "${head.track} ${head.layout}", wheelbase ${head.wheelbase || 'unknown'}, spec ${head.carSpec ? head.carSpec.file : 'none (stock car)'}`);
    }
    const s = decode(buf); cal.add(s);
    run.last = (at - run.t0) / 1000; run.rows++;
    run.lines.push(run.last.toFixed(4) + ',' + COLUMNS.map(([n]) => cell(s[n])).join(','));
    if (run.lines.length >= 100) flush();
    if (Date.now() > next) { next = Date.now() + (tty ? 200 : 5000); status(`REC ${run.last.toFixed(0)}s  ` + readout(s, cal, stats)); }
    if (opt.seconds && run.last >= +opt.seconds) return false; // counted from the first driven sample
  }, status); } catch (e) { finish('error: ' + e.message, latest); throw e; } // what was driven until then is kept
  finish(r.ended, r);
  if (!files.length) say(`Nothing recorded: ${r.ended} before the car was on track.`);
  return files;
}

// ---------- analysis ----------
// A drift starts at 15 degrees above 8 m/s: slower than that, a car on full lock shows 15 degrees without sliding.
const START = 15, HOLD = 10, START_SPEED = 8, HOLD_SPEED = 5, MIN_TIME = 0.5, LINK = 1.5, GAP = 0.25;

function loadRun(csv) {
  const [head, ...lines] = fs.readFileSync(csv, 'utf8').trim().split(/\r?\n/), names = head.split(',');
  let meta = {}; try { meta = JSON.parse(fs.readFileSync(csv.replace(/\.csv$/i, '.json'), 'utf8')); } catch { /* the CSV is enough for a report */ }
  const rows = [];
  for (const l of lines) { const v = l.split(','); if (v.length === names.length) rows.push(Object.fromEntries(names.map((n, i) => [n, +v[i]]))); }
  return { csv, meta, rows };
}

// A spin goes past 90 degrees and then reaches 120 or stops there. Coming back from less than 120 is a backwards entry.
function findSpins(rows) {
  const spins = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (r.gap || rows[i - 1].abs >= 90 || r.abs < 90 || r.speed < 4 || r.gear < 0) continue;
    let j = i, peak = 0;
    const going = () => j < rows.length && !(j > i && rows[j].gap) && rows[j].speed >= 2;
    while (going() && rows[j].abs >= 90) peak = Math.max(peak, rows[j++].abs);
    const stopped = j < rows.length && !rows[j].gap && rows[j].speed < 2;
    if (peak >= 120 || stopped) {
      while (going() && rows[j].abs > 20) j++;
      const prev = spins[spins.length - 1];
      if (prev && r.t - prev.t1 < LINK) { prev.end = j; prev.t1 = rows[j - 1].t; } else spins.push({ start: i, end: j, t0: r.t, t1: rows[j - 1].t });
    }
    i = j;
  }
  return spins;
}

function findDrifts(rows, spins) {
  const drifts = []; let d = null, k = 0;
  const close = (i, spun) => {
    if (d) {
      d.end = i; d.spun = spun;
      if (spun) while (d.end > d.start && rows[d.end - 1].t > rows[i - 1].t - 1) d.end--; // the last second before a spin is not control
      if (d.end > d.start && rows[d.end - 1].t - rows[d.start].t >= MIN_TIME) { d.t0 = rows[d.start].t; d.t1 = rows[d.end - 1].t; drifts.push(d); }
    }
    d = null;
  };
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (k < spins.length && i === spins[k].start) { close(i, true); i = spins[k++].end - 1; continue; }
    if (r.gap) close(i, false);
    if (d && (r.abs < HOLD || r.speed < HOLD_SPEED || Math.sign(r.angle) !== d.side)) close(i, false);
    if (!d && r.abs >= START && r.speed >= START_SPEED && r.gear >= 0) d = { start: i, side: Math.sign(r.angle) };
  }
  close(rows.length, false);
  return drifts;
}

// Size of the wobble that is left after taking out a 1 second moving average, in degrees RMS.
function wobble(rows, drifts) {
  let sum = 0, n = 0;
  for (const d of drifts) {
    let a = d.start, b = d.start, acc = 0;
    for (let i = d.start; i < d.end; i++) {
      while (b < d.end && rows[b].t <= rows[i].t + 0.5) acc += rows[b++].abs;
      while (rows[a].t < rows[i].t - 0.5) acc -= rows[a++].abs;
      if (rows[i].t - d.t0 < 0.5 || d.t1 - rows[i].t < 0.5) continue;
      sum += (rows[i].abs - acc / (b - a)) ** 2; n++;
    }
  }
  return n ? Math.sqrt(sum / n) : NaN;
}

function analyse({ rows, meta = {} }, opt = {}) {
  if (rows.length < 10) throw new Error('fewer than 10 samples, nothing to report');
  if (rows.some((r, i) => i && r.t < rows[i - 1].t)) throw new Error('the time starts again inside this file: it holds several runs of test-driver.js, whose results are in its .json');
  const cal = new Calibration(); rows.forEach(r => cal.add(r));
  rows.forEach((r, i) => {
    r.angle = driftAngle(r, cal.forward); r.abs = Math.abs(r.angle);
    r.dt = i ? r.t - rows[i - 1].t : 0; r.gap = i > 0 && r.dt > GAP; if (r.gap) r.dt = 0; // a gap is a pause or a reset
  });
  const spins = findSpins(rows), drifts = findDrifts(rows, spins), m = {};
  const inDrift = drifts.flatMap(d => rows.slice(d.start, d.end)), time = inDrift.reduce((s, r) => s + r.dt, 0);
  const mean = fn => time ? inDrift.reduce((s, r) => s + fn(r) * r.dt, 0) / time : NaN;
  const gapBetween = (a, b) => rows.slice(a, b + 1).some(r => r.gap) || spins.some(s => s.start >= a && s.start <= b);

  const switches = [], entries = [], chains = [];
  drifts.forEach((d, i) => {
    const p = drifts[i - 1], linked = p && !p.spun && d.t0 - p.t1 <= LINK && !gapBetween(p.end, d.start);
    if (linked) {
      chains[chains.length - 1].t1 = d.t1;
      let last = p.end - 1; while (last > p.start && rows[last].abs < START) last--;
      if (p.side !== d.side) switches.push(d.t0 - rows[last].t);
    } else {
      chains.push({ t0: d.t0, t1: d.t1 });
      const hb = rows.some(r => r.t >= d.t0 - 1.5 && r.t <= d.t0 + 0.3 && r.handbrake > 0.2);
      entries.push({ speed: rows[d.start].speed * KMH, hb });
    }
  });
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
  const max = a => a.reduce((x, y) => Math.max(x, y), -Infinity);

  m.longestDrift = drifts.length ? max(drifts.map(d => d.t1 - d.t0)) : 0;
  m.longestChain = chains.length ? max(chains.map(c => c.t1 - c.t0)) : 0;
  m.timeOver15 = inDrift.reduce((s, r) => s + (r.abs >= START ? r.dt : 0), 0);
  m.drifts = drifts.length; m.spins = spins.length;
  m.avgAngle = mean(r => r.abs); m.peakAngle = inDrift.length ? max(inDrift.map(r => r.abs)) : NaN;
  m.wobble = wobble(rows, drifts);
  m.transitions = switches.length; m.transitionTime = avg(switches);
  m.entries = entries.length; m.entrySpeed = avg(entries.map(e => e.speed)); m.handbrakeEntries = entries.filter(e => e.hb).length;
  m.driftSpeed = mean(r => r.speed * KMH); m.driftYaw = mean(r => Math.abs(r.yawRate) * DEG); m.driftThrottle = mean(r => r.throttle * 100);
  const counter = r => cal.steerSign && r.steer * cal.steerSign * r.yawRate < 0;
  m.counterSteer = cal.steerSign ? mean(r => counter(r) ? 100 * Math.abs(r.steer) : 0) : NaN;
  m.outOfLock = cal.steerSign ? 100 * mean(r => counter(r) && Math.abs(r.steer) >= 0.98 ? 1 : 0) : NaN;
  m.rearSlip = Number.isFinite(cal.rearRate) && inDrift.length ? median(inDrift.map(r => rearSlip(r, cal))) : NaN;
  m.rearTempMax = max(rows.map(r => (r.treadRL + r.treadRR) / 2));

  // Steering lock from the turning circle: tan(lock) = wheelbase * yaw rate / forward speed.
  const wb = +opt.wheelbase || meta.wheelbase || NaN;
  for (const [key, side] of [['lockRight', 1], ['lockLeft', -1]]) {
    const v = rows.filter(r => Math.abs(r.vz) > 0.8 && Math.abs(r.vz) < 4 && r.steer * side >= 0.97 && r.handbrake < 0.05 && r.throttle < 0.5).map(r => Math.atan(wb * Math.abs(r.yawRate) / Math.abs(r.vz)) * DEG);
    m[key] = v.length >= 20 ? median(v) : NaN;
  }
  const live = p => rows.some(r => WHEELS.some(w => r[p + w] !== rows[0][p + w]));
  return { metrics: m, drifts, spins, cal, wheelbase: wb, live: { slipSpeed: live('slipSpeed'), grip: live('grip') } };
}

// key, label, unit, digits, better: +1 higher, -1 lower, 0 depends on taste
const METRICS = [
  ['longestDrift', 'Longest drift, one direction', 's', 2, 1], ['longestChain', 'Longest linked drift', 's', 2, 1],
  ['timeOver15', 'Time over 15 degrees', 's', 1, 1], ['drifts', 'Drifts', '', 0, 0], ['spins', 'Spins', '', 0, -1],
  ['avgAngle', 'Average angle in drift', 'deg', 1, 0], ['peakAngle', 'Peak angle held', 'deg', 1, 0], ['wobble', 'Angle wobble (lower = steadier)', 'deg', 2, -1],
  ['transitions', 'Transitions', '', 0, 1], ['transitionTime', 'Transition time, 15 to 15', 's', 2, 0],
  ['entries', 'Entries', '', 0, 0], ['entrySpeed', 'Entry speed', 'km/h', 1, 0], ['handbrakeEntries', 'Entries with handbrake', '', 0, 0],
  ['driftSpeed', 'Average speed in drift', 'km/h', 1, 0], ['driftYaw', 'Average yaw rate in drift', 'deg/s', 1, 0], ['driftThrottle', 'Average throttle in drift', '%', 0, 0],
  ['counterSteer', 'Average countersteer', '% of lock', 0, 0], ['outOfLock', 'Drift time on full countersteer', '%', 1, -1],
  ['rearSlip', 'Rear slip ratio in drift', '', 2, 0], ['rearTempMax', 'Hottest rear tread', 'C', 0, 0],
  ['lockRight', 'Measured steering lock, right', 'deg', 1, 0], ['lockLeft', 'Measured steering lock, left', 'deg', 1, 0],
];
const show = (v, d) => Number.isFinite(v) ? v.toFixed(d) : 'n/a';

function report(csv, opt) {
  const run = loadRun(csv), a = analyse(run, opt), { meta } = run, c = a.cal;
  console.log(`${path.basename(csv)}\nCar ${meta.car || '?'}, track ${meta.track || '?'} ${meta.layout || ''}, ${run.rows.length} samples, ${run.rows[run.rows.length - 1].t.toFixed(1)} s, torn reads dropped ${meta.tornDropped ?? '?'}`);
  if (meta.note) console.log('Note: ' + meta.note);
  if (meta.carSpec) console.log(`Spec ${meta.carSpec.file} sha1 ${meta.carSpec.sha1.slice(0, 10)}`);
  console.log();
  for (const [key, label, unit, d] of METRICS) console.log(`  ${label.padEnd(34)} ${show(a.metrics[key], d).padStart(8)} ${unit}`);
  if (a.drifts.length) {
    console.log('\n  Drift  start s  length s  average  peak  entry km/h');
    a.drifts.forEach((x, i) => {
      const r = run.rows.slice(x.start, x.end), abs = r.map(q => q.abs);
      console.log(`  ${String(i + 1).padStart(5)}  ${x.t0.toFixed(1).padStart(7)}  ${(x.t1 - x.t0).toFixed(2).padStart(8)}  ${(abs.reduce((p, q) => p + q, 0) / abs.length).toFixed(1).padStart(7)}  ${abs.reduce((p, q) => Math.max(p, q)).toFixed(0).padStart(4)}  ${(r[0].speed * KMH).toFixed(0).padStart(10)}${x.spun ? '  ended in a spin' : ''}`);
    });
  }
  const radius = 1 / c.rearRate, unit = radius > 0.2 && radius < 0.6 ? 'radians' : radius / 2 / Math.PI > 0.2 && radius / 2 / Math.PI < 0.6 ? 'turns' : 'unknown units';
  console.log(`\nCalibration from this run`);
  console.log(`  forward is ${c.forward > 0 ? '+z' : '-z'}, positive steering gives ${c.steerSign > 0 ? 'positive' : c.steerSign < 0 ? 'negative' : 'unknown'} yaw rate`);
  console.log(Number.isFinite(c.rearRate) ? `  wheel speed is in ${unit} per second, rear tyre radius ${(unit === 'turns' ? radius / 2 / Math.PI : radius).toFixed(3)} m` : '  rear slip needs 1 second of coasting straight above 30 km/h (no throttle, no brake)');
  console.log(`  the game's own slip speed field is ${a.live.slipSpeed ? 'live' : 'constant'}, its grip field is ${a.live.grip ? 'live' : 'constant'}`);
  if (!Number.isFinite(a.wheelbase)) console.log('  steering lock needs the wheelbase: add --wheelbase <metres>');
  else if (!Number.isFinite(a.metrics.lockRight) && !Number.isFinite(a.metrics.lockLeft)) console.log('  steering lock needs a slow circle on full lock, 3 to 14 km/h, light throttle');
}

// A run is named by its path or by its label. A label stands for every run that carries it.
function pickRuns(arg, dir) {
  if (/\.csv$/i.test(arg) && fs.existsSync(arg)) return [arg];
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.csv')).sort() : [];
  const hit = files.filter(f => f === arg || f === arg + '.csv' || f.replace(/^\d{8}-\d{6}-/, '').replace(/(~\d+)?\.csv$/, '') === tidy(arg));
  if (!hit.length) throw new Error(`no run "${arg}" in ${dir}. Have: ${files.join(', ') || 'none'}`);
  return hit.map(f => path.join(dir, f));
}
const flat = (o, p = '') => o && typeof o === 'object' && !Array.isArray(o) ? Object.entries(o).flatMap(([k, v]) => flat(v, p ? p + '.' + k : k)) : [[p, JSON.stringify(o)]];

function compare(argA, argB, opt) {
  const dir = path.resolve(opt.out || RUNS), load = arg => pickRuns(arg, dir).map(f => { const run = loadRun(f); return { ...run, m: analyse(run, opt).metrics }; });
  const A = load(argA), B = load(argB), result = {};
  console.log(`A: ${argA} (${A.length} run${A.length > 1 ? 's' : ''}, ${A[0].meta.car || '?'})\nB: ${argB} (${B.length} run${B.length > 1 ? 's' : ''}, ${B[0].meta.car || '?'})\n`);
  const spec = r => new Map(flat({ car: r.meta.car, track: r.meta.track, layout: r.meta.layout, settings: r.meta.settings, spec: r.meta.carSpec && r.meta.carSpec.spec }));
  const sa = spec(A[0]), sb = spec(B[0]), diff = [...new Set([...sa.keys(), ...sb.keys()])].filter(k => sa.get(k) !== sb.get(k) && !/notes$/.test(k));
  console.log(diff.length ? 'Settings that differ:' : 'Settings: no difference recorded.');
  diff.slice(0, 40).forEach(k => console.log(`  ${k}: ${sa.get(k) ?? '-'} -> ${sb.get(k) ?? '-'}`));
  const stat = (g, key) => { const v = g.map(r => r.m[key]).filter(Number.isFinite); return { n: v.length, mean: v.length ? v.reduce((x, y) => x + y, 0) / v.length : NaN, spread: v.length > 1 ? Math.max(...v) - Math.min(...v) : NaN }; };
  console.log(`\n  ${''.padEnd(34)} ${'A'.padStart(8)} ${'B'.padStart(8)} ${'change'.padStart(8)}`);
  for (const [key, label, unit, d, better] of METRICS) {
    const a = stat(A, key), b = stat(B, key), delta = b.mean - a.mean;
    let verdict = '';
    if (Number.isFinite(delta)) {
      const noise = Math.max(a.spread, b.spread);
      if (Math.abs(delta) < 0.5 / 10 ** d) verdict = 'no change';
      else if (!Number.isFinite(noise)) verdict = 'spread unknown';
      else if (Math.abs(delta) <= noise) verdict = `within run-to-run spread (${noise.toFixed(d)})`;
      else verdict = better ? (delta * better > 0 ? 'BETTER' : 'WORSE') : 'real change';
    }
    result[key] = { a: a.mean, b: b.mean, verdict };
    console.log(`  ${label.padEnd(34)} ${show(a.mean, d).padStart(8)} ${show(b.mean, d).padStart(8)} ${(Number.isFinite(delta) ? signed(delta, d) : 'n/a').padStart(8)} ${unit.padEnd(9)} ${verdict}`);
  }
  if (A.length < 3 || B.length < 3) console.log('\nRecord 3 runs with the same label on each side before you trust a difference.');
  return result;
}

// ---------- log-scan ----------
function documents() {
  try {
    const out = execFileSync('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders', '/v', 'Personal'], { encoding: 'utf8', windowsHide: true });
    return /REG_\w+\s+(.+?)\s*$/m.exec(out)[1].replace(/%(\w+)%/g, (_, v) => process.env[v] || '');
  } catch { return path.join(os.homedir(), 'Documents'); }
}
const LOGLIKE = /\.(dmp|mdmp|log|txt|csv|wer|htm|html)$|dump|crash|bugsplat|trace/i;
const OURS = /pcars2|project ?cars|bugsplat|mwl|livetrace|dbgsession/i; // %TEMP% and the Windows folders hold other programs' files too
function places() {
  const local = process.env.LOCALAPPDATA || '', wer = path.join(process.env.ProgramData || '', 'Microsoft/Windows/WER');
  return [
    { dir: GAME, depth: 5, want: LOGLIKE, skip: MOD },
    { dir: path.join(documents(), 'Project CARS 2'), depth: 5, want: LOGLIKE },
    { dir: os.tmpdir(), depth: 2, want: OURS },
    { dir: path.join(local, 'CrashDumps'), depth: 0, want: OURS },
    { dir: path.join(local, 'Microsoft/Windows/WER/ReportArchive'), depth: 1, want: OURS },
    { dir: path.join(wer, 'ReportArchive'), depth: 1, want: OURS }, { dir: path.join(wer, 'ReportQueue'), depth: 1, want: OURS },
  ];
}
function scan(list) {
  const found = {};
  const walk = (p, dir, depth) => {
    let items; try { items = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of items) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) { if (depth && full !== p.skip) walk(p, full, depth - 1); } else if (p.want.test(path.relative(p.dir, full))) {
        try { const s = fs.statSync(full); found[full] = { size: s.size, mtime: s.mtimeMs }; } catch { /* gone again */ }
      }
    }
  };
  for (const p of list) walk(p, p.dir, p.depth);
  return found;
}
// Reads the exception and the module it happened in from a Windows minidump.
function minidump(b) {
  const streams = {}; for (let i = 0, p = b.readUInt32LE(12); i < b.readUInt32LE(8); i++, p += 12) streams[b.readUInt32LE(p)] = b.readUInt32LE(p + 8);
  if (!streams[6]) return ['minidump without an exception record'];
  const e = streams[6], code = b.readUInt32LE(e + 8), addr = b.readBigUInt64LE(e + 24), out = [`exception 0x${code.toString(16).toUpperCase()}${code === 0xC0000005 ? ' (access violation, ' + ({ 0: 'read', 1: 'write', 8: 'execute' }[b.readUInt32LE(e + 40)] || 'access') + ' at 0x' + b.readBigUInt64LE(e + 48).toString(16) + ')' : ''}`];
  const m = streams[4];
  for (let i = 0, p = m + 4; m && i < b.readUInt32LE(m); i++, p += 108) {
    const base = b.readBigUInt64LE(p); if (addr < base || addr >= base + BigInt(b.readUInt32LE(p + 8))) continue;
    const n = b.readUInt32LE(p + 20), name = b.toString('utf16le', n + 4, n + 4 + b.readUInt32LE(n));
    out.push(`in ${name.split('\\').pop()} at offset 0x${(addr - base).toString(16).toUpperCase()}`);
  }
  return out;
}
function peek(file, size) {
  const fd = fs.openSync(file, 'r');
  try {
    const b = Buffer.alloc(Math.min(size, 64)); fs.readSync(fd, b, 0, b.length, 0);
    if (b.toString('latin1', 0, 4) === 'MDMP') {
      if (size > 512 * 2 ** 20) return ['minidump, too large to read here'];
      const all = Buffer.alloc(size); fs.readSync(fd, all, 0, size, 0);
      try { return minidump(all); } catch { return ['damaged minidump']; }
    }
    const head = Buffer.alloc(Math.min(size, 8192)); fs.readSync(fd, head, 0, head.length, 0);
    const s = head[0] === 0xFF && head[1] === 0xFE ? head.toString('utf16le', 2) : head.toString('utf8');
    if (/[\0\x01-\x08]/.test(s)) return ['binary file'];
    const lines = s.split(/\r?\n/).filter(l => l.trim());
    // Windows error reports carry the useful part further down.
    const wer = lines.filter(l => /^(AppName|EventType|Sig\[\d\]\.(Name|Value)|DynamicSig)/.test(l));
    return (wer.length ? wer.slice(0, 20) : lines.slice(0, 5)).map(l => l.slice(0, 160));
  } finally { fs.closeSync(fd); }
}
function logScan(opt, list = places()) {
  const markFile = path.join(path.resolve(opt.out || RUNS), 'log-mark.json'), now = scan(list);
  if (opt.mark) {
    fs.mkdirSync(path.dirname(markFile), { recursive: true });
    fs.writeFileSync(markFile, JSON.stringify({ time: Date.now(), files: now }));
    console.log(`Marked ${Object.keys(now).length} existing files. After the test run log-scan again to see what is new.`);
    return [];
  }
  let old = null; if (!opt.since) try { old = JSON.parse(fs.readFileSync(markFile, 'utf8')); } catch { /* no mark yet */ }
  const minutes = +opt.since || 120, limit = Date.now() - minutes * 60000;
  const hits = Object.entries(now).filter(([f, s]) => old ? !old.files[f] || old.files[f].size !== s.size || old.files[f].mtime !== s.mtime : s.mtime > limit)
    .map(([file, s]) => ({ file, ...s, isNew: old ? !old.files[file] : undefined })).sort((a, b) => b.mtime - a.mtime);
  console.log(old ? `Compared with the mark from ${new Date(old.time).toLocaleString()}` : `Files changed in the last ${minutes} minutes (run "log-scan --mark" before a test for an exact list)`);
  for (const p of list) console.log(`  looked in ${p.dir}${fs.existsSync(p.dir) ? '' : ' (does not exist)'}`);
  console.log(hits.length ? '' : '\nNothing new. The game wrote no dump or log there.');
  for (const h of hits) {
    console.log(`${h.isNew === false ? 'CHANGED' : 'NEW    '} ${new Date(h.mtime).toLocaleString()}  ${h.size} bytes  ${h.file}`);
    try { h.lines = peek(h.file, h.size); } catch (e) { h.lines = ['cannot read: ' + e.code]; }
    h.lines.forEach(l => console.log('          ' + l));
  }
  return hits;
}

// ---------- command line ----------
function parseArgs(argv) {
  const opt = {}, words = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--mark') opt.mark = true;
    else if (argv[i].startsWith('--')) { if (argv[i + 1] === undefined) throw new Error(argv[i] + ' needs a value'); opt[argv[i].slice(2)] = argv[++i]; } else words.push(argv[i]);
  }
  return { opt, words };
}
const USAGE = `node --no-warnings --experimental-ffi tools/telemetry.js <command>
  live                         one-line readout while you drive
  record <label>               save a run to runs/<time>-<label>.csv and .json   [--note "text"] [--seconds n]
  report <run>                 drift numbers of one run                          [--wheelbase metres]
  compare <a> <b>              two runs side by side; a label stands for all its runs
  log-scan --mark              remember the dumps and logs that exist now
  log-scan                     list what is new since then                       [--since minutes]
  <run> is a .csv path or a label. --out <dir> uses another run folder.`;
async function main() {
  const { opt, words: [cmd, a, b] } = parseArgs(process.argv.slice(2));
  if (cmd === 'live') await live(opt);
  else if (cmd === 'record') await record(a, opt);
  else if (cmd === 'report' && a) for (const f of pickRuns(a, path.resolve(opt.out || RUNS))) report(f, opt);
  else if (cmd === 'compare' && a && b) compare(a, b, opt);
  else if (cmd === 'log-scan') logScan(opt);
  else { console.log(USAGE); process.exitCode = 1; }
}
module.exports = { FIELD, SIZE, GAME_STATE, COLUMNS, RUNS, get, text, decode, driftAngle, cell, tidy, stamp, gameRunning, windows, openMap, readFrame, Calibration, analyse, loadRun, compare, logScan, wheelbase };
if (require.main === module) main().catch(e => { say('Error: ' + e.message); process.exitCode = 1; });
