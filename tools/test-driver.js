// Test driver: drives fixed tests in the running game, so that two versions of a car can be compared.
// It reads speed, angle and wheels from the shared memory and works the driving keys from that. Every move starts
// at an exact speed, every run starts from the same place (session restart), every test is done several times.
//   node --no-warnings --experimental-ffi tools/test-driver.js <test[,test]> [--runs 3] [--speed 70] [--side right] [--label name]
//   tests: straight handbrake power flick hold donut brake steer      also: "keys <name>.." or "keys w:500 look:300:0" (held 500 ms, camera turned; for photo mode) and "restart" for single steps
// Needs: Options > Controls > Type "Keyboard", Shared Memory "Project CARS 2", a session on track, the game window in front.
// It lets go of all keys and stops at once when another window comes to the front. Writes runs/<time>-<label>.csv and .json.
'use strict';
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const T = require('./telemetry.js');
const { SIZE, get, decode, COLUMNS, cell } = T, DEG = 180 / Math.PI, DRIVING = 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// ---------- keys ----------
// Scan codes of the game's own keyboard layout. e = extended key (arrows).
const KEY = { up: [0x48, 1], down: [0x50, 1], left: [0x4B, 1], right: [0x4D, 1], hb: [0x36, 0], enter: [0x1C, 0], esc: [0x01, 0], tc: [0x25, 0], c: [0x2E, 0], f: [0x21, 0],
  w: [0x11, 0], a: [0x1E, 0], s: [0x1F, 0], d: [0x20, 0], q: [0x10, 0], e: [0x12, 0], z: [0x2C, 0], x: [0x2D, 0], h: [0x23, 0], y: [0x15, 0], v: [0x2F, 0], space: [0x39, 0], tab: [0x0F, 0],
  np1: [0x4F, 0], np2: [0x50, 0], np3: [0x51, 0], np4: [0x4B, 0], np5: [0x4C, 0], np6: [0x4D, 0], np7: [0x47, 0], np8: [0x48, 0], np9: [0x49, 0], np0: [0x52, 0], home: [0x47, 1], end: [0x4F, 1], ins: [0x52, 1], del: [0x53, 1], pgup: [0x49, 1], pgdn: [0x51, 1] };
let user, gamePid; const held = new Set();
function open() {
  const { ffi } = T.windows();
  user = ffi.dlopen('user32.dll', {
    SendInput: { return: 'uint32', arguments: ['uint32', 'buffer', 'int32'] }, GetForegroundWindow: { return: 'pointer', arguments: [] },
    GetWindowThreadProcessId: { return: 'uint32', arguments: ['pointer', 'buffer'] },
  }).functions;
  const m = /"pCARS2[^"]*","(\d+)"/i.exec(execFileSync('tasklist', ['/FI', 'IMAGENAME eq pCARS2*', '/FO', 'CSV', '/NH'], { encoding: 'utf8', windowsHide: true }));
  if (!m) throw new Error('the game is not running'); gamePid = +m[1];
}
let lastFront = 0; // for a moment Windows may name no front window at all
const inFront = () => { const b = Buffer.alloc(4), h = user.GetForegroundWindow(); if (!h) return Date.now() - lastFront < 250; user.GetWindowThreadProcessId(h, b); const yes = b.readUInt32LE(0) === gamePid; if (yes) lastFront = Date.now(); return yes; };
function send(name, down) {
  const [scan, e] = KEY[name], b = Buffer.alloc(40);
  b.writeUInt32LE(1, 0); b.writeUInt16LE(scan, 10); b.writeUInt32LE(8 | (e ? 1 : 0) | (down ? 0 : 2), 12); // 8 = scan code, 2 = key up
  user.SendInput(1, b, 40);
}
// Mouse movement in steps, with a mouse button held if wanted (photo mode turns its camera that way).
async function drag(dx, dy, button = '') {
  const put = (x, y, flags) => { const b = Buffer.alloc(40); b.writeInt32LE(x, 8); b.writeInt32LE(y, 12); b.writeUInt32LE(flags, 20); user.SendInput(1, b, 40); }, B = { right: [8, 16], left: [2, 4], middle: [32, 64] }[button];
  if (!inFront()) throw new Error('the game is not in front, stopped');
  if (B) { put(0, 0, B[0]); await sleep(80); }
  const n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 8) || 1; for (let i = 0; i < n; i++) { put(Math.round(dx * (i + 1) / n) - Math.round(dx * i / n), Math.round(dy * (i + 1) / n) - Math.round(dy * i / n), 1); await sleep(12); }
  if (B) { await sleep(80); put(0, 0, B[1]); }
}
function press(name, on) { if (on === held.has(name)) return; if (on && !inFront()) throw new Error('the game is not in front, stopped'); send(name, on); on ? held.add(name) : held.delete(name); }
const releaseAll = () => { for (const k of [...held]) { send(k, false); held.delete(k); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function tap(name, ms = 90) { press(name, true); await sleep(ms); press(name, false); }

// The game moves its steering and pedals slowly while a key is held. So the keys are used like a servo:
// hold the key until the game's own value has reached the wanted one.
function apply({ steer = 0, throttle = 0, brake = 0, hb = 0 }, s) {
  const d = steer - s.steerInput, near = 0.06;
  press('right', steer >= 0.97 || d > near); press('left', steer <= -0.97 || d < -near && steer < 0.97);
  press('up', throttle > 0.97 || s.throttle < throttle - 0.05); press('down', brake > 0.97 || s.brake < brake - 0.05); press('hb', hb > 0.5);
}

// ---------- reading ----------
class Car {
  constructor() { this.map = T.openMap('$pcars2$'); if (!this.map) throw new Error('no shared memory: Options > System > Shared Memory = Project CARS 2'); this.buf = Buffer.alloc(SIZE); this.seq = -1; }
  async next(ms = 1500) { // the next good frame
    const { k } = T.windows(), end = Date.now() + ms;
    for (let n = 1; Date.now() < end; n++) {
      const r = T.readFrame(this.map, this.buf, this.seq);
      if (r === 'ok') { this.seq = get(this.buf, 'mSequenceNumber'); const s = decode(this.buf); s.t = performance.now() / 1000; s.state = get(this.buf, 'mGameState'); s.angle = T.driftAngle(s, -1); s.roll = get(this.buf, 'mOrientation', 2) * DEG; s.yaw = s.yawRate * DEG; s.kmh = s.speed * 3.6; return s; }
      if (n % 5 === 0) await new Promise(setImmediate); k.Sleep(1);
    }
    return null;
  }
  state() { this.map.copy(this.buf); return get(this.buf, 'mGameState'); }
}
async function until(car, ok, ms, what) { const end = Date.now() + ms; while (Date.now() < end) { if (ok(car.state())) return; await sleep(100); } throw new Error('waited too long for ' + what + ', state ' + T.GAME_STATE[car.state()]); }

// Back to the start place: pause menu, second line, yes, then Start on the grid page.
async function restart(car) {
  releaseAll();
  if (car.state() === DRIVING) { await tap('esc'); await sleep(900); await tap('down'); await sleep(350); await tap('enter'); await sleep(1100); await tap('enter'); await sleep(5200); }
  for (let i = 0; i < 6 && car.state() !== DRIVING; i++) { await tap('enter'); await sleep(1500); }
  await until(car, st => st === DRIVING, 4000, 'driving');
  let still = 0; for (let i = 0; i < 900 && still < 60; i++) { const s = await car.next(); if (!s) throw new Error('no data'); still = s.speed < 0.15 ? still + 1 : 0; }
}

// ---------- driving ----------
// Keeps the car on the line it had at the start: heading first, then the distance to the line.
function keepLine(s, m) {
  const ex = s.x - m.x0, ez = s.z - m.z0, off = ex * Math.cos(m.h0) - ez * Math.sin(m.h0); // + = left of the line
  const want = clamp(off * 0.035, -0.12, 0.12), err = wrap(s.heading - m.h0) + want;          // heading grows to the left
  return clamp(err * 2.2 + s.yawRate * 0.12, -0.6, 0.6);
}
const rear = s => (Math.abs(s.rpsRL) + Math.abs(s.rpsRR)) / 2 * 0.335, turned = (s, m) => Math.abs(wrap(s.heading - m.h1)) * DEG;
const stopCar = s => ({ brake: 1, steer: 0 });
// Holds a slide: front wheels point where the car is going, plus a correction towards the wanted angle.
function holdSlide(s, m, target, speed) {
  const a = s.angle * m.side, rate = -s.yaw * m.side;                          // + = nose into the bend
  const u = (-a * 0.9 + (target - a) * 0.9 - (rate - 45) * 0.28) / 45;
  return { steer: clamp(u, -1, 1) * m.side, throttle: a > target + 18 ? 0.35 : s.kmh > speed + 8 ? 0.45 : 1 };
}
const slip = s => (rear(s) - Math.abs(s.vz)) / Math.max(s.speed, 2);
// Each test: run-up to o.speed, then move(s, m, dt) gives the pedals until it returns null. dt = seconds since the move began.
const TESTS = {
  straight: { text: 'full throttle in a straight line', runup: 1, move: (s, m, dt) => dt > 9 || s.kmh > 125 ? null : { throttle: 1, steer: keepLine(s, m) },
    result: r => ({ to60: r.time(s => s.kmh >= 60), to100: r.time(s => s.kmh >= 100), rearSlipMax: r.max(slip) }) },
  handbrake: { text: 'handbrake and full steering together', move: (s, m, dt) => dt > 2.2 || turned(s, m) > 120 || s.kmh < 12 ? null : { hb: 1, steer: m.side },
    result: r => ({ rearLocked: r.time(s => rear(s) < 0.1 * s.speed), slide30: r.time(s => Math.abs(s.angle) >= 30), slide60: r.time(s => Math.abs(s.angle) >= 60), yawMax: r.max(s => Math.abs(s.yaw)), steerAt03: r.at(0.3, s => Math.abs(s.steer)), kmhAt1: r.at(1, s => s.kmh) }) },
  power: { text: 'full throttle and full steering, no handbrake', move: (s, m, dt) => dt > 4 || Math.abs(s.angle) > 70 ? null : { throttle: 1, steer: m.side },
    result: r => ({ slide15: r.time(s => Math.abs(s.angle) >= 15), slide45: r.time(s => Math.abs(s.angle) >= 45), yawMax: r.max(s => Math.abs(s.yaw)), rearSlipMax: r.max(slip), steerAt05: r.at(0.5, s => Math.abs(s.steer)) }) },
  flick: { text: 'steer away, then into the bend with full throttle', move: (s, m, dt) => dt > 4 || Math.abs(s.angle) > 70 && dt > 0.6 ? null : dt < 0.45 ? { steer: -m.side } : { steer: m.side, throttle: dt > 0.75 ? 1 : 0 },
    result: r => ({ slide15: r.time((s, t) => t > 0.45 && Math.abs(s.angle) >= 15), slide45: r.time((s, t) => t > 0.45 && Math.abs(s.angle) >= 45), yawMax: r.max(s => Math.abs(s.yaw)) }) },
  hold: { text: 'handbrake entry, then hold a slide of 35 degrees', move: (s, m, dt) => dt > 12 || dt > 1.5 && s.kmh < 8 ? null : !m.in && Math.abs(s.angle) < 22 && dt < 2 ? { hb: 1, steer: m.side } : (m.in = 1, holdSlide(s, m, 35, m.speed)),
    result: r => ({ inSlide: r.share(s => s.angle * r.m.side > 12 && s.angle * r.m.side < 65), held: r.longest(s => s.angle * r.m.side > 12 && s.angle * r.m.side < 65), spun: r.has(s => Math.abs(s.angle) > 100) ? 1 : 0, meanKmh: r.mean(s => s.kmh), meanAngle: r.mean(s => Math.abs(s.angle)) }) },
  donut: { text: 'full steering and full throttle from walking pace', low: 1, move: (s, m, dt) => dt > 9 ? null : { steer: m.side, throttle: 1 },
    result: r => ({ slide30: r.time(s => Math.abs(s.angle) >= 30), yawMean: r.mean((s, t) => t > 4 ? Math.abs(s.yaw) : NaN), kmhMean: r.mean((s, t) => t > 4 ? s.kmh : NaN) }) },
  brake: { text: 'full brakes in a straight line', move: (s, m, dt) => dt > 6 || s.kmh < 3 ? null : { brake: 1, steer: keepLine(s, m) }, result: r => ({ toStop: r.time(s => s.kmh < 5), frontLocked: r.share(s => Math.abs(s.rpsFL) * 0.31 < 0.2 * s.speed) }) },
  steer: { text: 'full steering, no pedals: how much lock the game gives', move: (s, m, dt) => dt > 1.4 ? null : { steer: m.side }, result: r => ({ steerAt05: r.at(0.5, s => Math.abs(s.steer)), steerAt1: r.at(1, s => Math.abs(s.steer)), yawMax: r.max(s => Math.abs(s.yaw)) }) },
};
class Result {
  constructor(rows, m) { this.rows = rows; this.m = m; }
  time(ok) { const s = this.rows.find(s => ok(s, s.dt)); return s ? s.dt : NaN; }
  at(t, f) { const s = this.rows.find(s => s.dt >= t); return s ? f(s) : NaN; }
  max(f) { return Math.max(...this.rows.map(s => f(s, s.dt))); }
  mean(f) { const a = this.rows.map(s => f(s, s.dt)).filter(Number.isFinite); return a.reduce((x, y) => x + y, 0) / a.length; }
  has(ok) { return this.rows.some(s => ok(s, s.dt)); }
  share(ok) { return this.rows.filter(s => ok(s, s.dt)).length / this.rows.length; }
  longest(ok) { let best = 0, from = null; for (const s of this.rows) { if (ok(s, s.dt)) { from ??= s.dt; best = Math.max(best, s.dt - from); } else from = null; } return best; }
}
async function drive(car, test, o) {
  await restart(car);
  const s0 = await car.next(), m = { x0: s0.x, z0: s0.z, h0: s0.heading, side: o.side === 'left' ? -1 : 1, speed: o.speed }, all = [], rows = [];
  const goal = test.runup ? 0 : test.low ? 12 : o.speed; let s = s0, t0 = null;
  for (const end = Date.now() + 40000; Date.now() < end;) {
    s = await car.next(); if (!s) throw new Error('the game gives no data');
    if (s.state !== DRIVING) throw new Error('left the track: ' + T.GAME_STATE[s.state]);
    if (!inFront()) throw new Error('the game is not in front, stopped');
    let c;
    if (t0 === null && s.kmh < goal) c = { throttle: Math.abs(s.angle) > 6 && s.kmh > 15 ? 0.35 : 1, steer: keepLine(s, m) }; // a car that breaks away on the run-up gets less throttle
    else { if (t0 === null) { t0 = s.t; m.h1 = s.heading; m.start = { kmh: s.kmh, gear: s.gear, x: s.x, z: s.z }; } s.dt = s.t - t0; c = test.move(s, m, s.dt); if (!c) break; rows.push(s); }
    all.push(s); apply(c, s);
  }
  for (let i = 0; i < 240 && s.speed > 1; i++) { apply(stopCar(s), s); s = await car.next(); if (!s) break; }
  releaseAll(); if (t0 === null) throw new Error(`the car did not reach ${goal} km/h`);
  return { all, rows, m, res: test.result(new Result(rows, m)), crash: rows.some(r => r.crash > 0), start: m.start };
}
const f2 = v => Number.isFinite(v) ? (Math.abs(v) >= 20 ? v.toFixed(0) : v.toFixed(2)) : 'never';
function table(name, runs) {
  console.log(`\n${name}: ${TESTS[name].text}. Started at ${runs.map(r => r.start.kmh.toFixed(1) + ' km/h in gear ' + r.start.gear).join(', ')}${runs.some(r => r.crash) ? '   !! touched something' : ''}`);
  const out = {};
  for (const k of Object.keys(runs[0].res)) { const v = runs.map(r => r.res[k]), g = v.filter(Number.isFinite), mean = g.reduce((a, b) => a + b, 0) / g.length; out[k] = { mean, runs: v }; console.log(`  ${k.padEnd(12)} ${f2(mean).padStart(6)}   (${v.map(f2).join(', ')})`); }
  return out;
}
async function main() {
  const a = process.argv.slice(2), o = { runs: 3, speed: 70, side: 'right', label: 'test' }, names = [];
  for (let i = 0; i < a.length; i++) a[i].startsWith('--') ? (o[a[i].slice(2)] = isNaN(a[i + 1]) ? a[i + 1] : +a[i + 1], i++) : names.push(...a[i].split(','));
  open(); const car = new Car();
  try {
    if (!inFront()) throw new Error('bring the game to the front first');
    if (names[0] === 'keys') { for (const n of names.slice(1)) { const [k, ms, dy] = n.split(':'); if (k === 'look') { await drag(+ms, +dy || 0, 'right'); await sleep(250); continue; } if (k === 'wait') { await sleep(+ms); continue; } if (!KEY[k]) throw new Error('unknown key ' + k); await tap(k, +ms || 90); await sleep(ms ? 200 : 500); } return console.log('state', T.GAME_STATE[car.state()]); }
    if (names[0] === 'restart') { await restart(car); return console.log('ready, state', T.GAME_STATE[car.state()]); }
    const bad = names.filter(n => !TESTS[n]); if (bad.length || !names.length) throw new Error('tests: ' + Object.keys(TESTS).join(' '));
    const name = T.text(car.buf, 'mCarName') || (car.state(), T.text(car.buf, 'mCarName')), base = path.join(T.RUNS, `${T.stamp(new Date())}-${T.tidy(String(o.label))}`), sum = { car: name, track: T.text(car.buf, 'mTrackLocation'), options: o, started: new Date().toISOString(), tests: {} };
    fs.mkdirSync(T.RUNS, { recursive: true }); const lines = ['test,run,' + 't,' + COLUMNS.map(c => c[0]).join(',') + ',angle,roll,dt'];
    console.log(`${name} on ${sum.track}, ${o.runs} runs each`);
    try {
      for (const n of names) {
        const runs = [];
        for (let i = 1; i <= o.runs; i++) { const r = await drive(car, TESTS[n], o); runs.push(r); const z = r.all[0].t; for (const s of r.all) lines.push([n, i, cell(s.t - z), ...COLUMNS.map(c => cell(s[c[0]])), cell(s.angle), cell(s.roll), s.dt === undefined ? '' : cell(s.dt)].join(',')); }
        sum.tests[n] = table(n, runs);
      }
    } finally { fs.writeFileSync(base + '.csv', lines.join('\n') + '\n'); fs.writeFileSync(base + '.json', JSON.stringify(sum, null, 2)); console.log(`\nSaved ${path.relative(process.cwd(), base)}.csv`); }
  } finally { releaseAll(); }
}
module.exports = { TESTS, Result, keepLine, holdSlide };
if (require.main === module) { process.on('SIGINT', () => { releaseAll(); process.exit(1); }); main().catch(e => { try { releaseAll(); } catch {} console.log('Stopped: ' + e.message); process.exitCode = 1; }); }
