// Test driver: drives fixed tests in the running game, so that two versions of a car can be compared.
// It reads speed, angle and wheels from the shared memory and works the driving keys from that. Every move starts
// at an exact speed, every run starts from the same place (session restart), every test is done several times.
//   node --no-warnings --experimental-ffi tools/test-driver.js <test[,test]> [--runs 3] [--speed 70] [--side right] [--label name]
//   tests: straight handbrake power flick hold donut brake steer      also: "keys <name>.." or "keys w:500 look:300:0" (held 500 ms, camera turned; for photo mode) and "restart" for single steps
// Needs: Options > Controls > Type "Keyboard", Shared Memory "Project CARS 2", a session on track, the game window in front.
//   node tools/test-driver.js jolts <recording.csv ...>      no game needed: where did the car stop dead in these recordings?
// It lets go of all keys and stops at once when another window comes to the front, or at Ctrl+C. Whatever was driven until then is
// saved: runs/<time>-<label>.csv and .json. A run that was cut off is in the .csv too, and "stopped" in the .json says which one.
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
let user, gamePid, cancelled = false; const held = new Set();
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
  inject(b);
}
function inject(b) { if (user.SendInput(1, b, 40) !== 1) throw new Error('Windows did not take a key'); } // 0 = refused, for example while the PC is locked
// Mouse movement in steps, with a mouse button held if wanted (photo mode turns its camera that way).
async function drag(dx, dy, button = '') {
  const put = (x, y, flags) => { const b = Buffer.alloc(40); b.writeInt32LE(x, 8); b.writeInt32LE(y, 12); b.writeUInt32LE(flags, 20); inject(b); }, B = { right: [8, 16], left: [2, 4], middle: [32, 64] }[button];
  if (![dx, dy].every(v => Math.abs(v) < 20000)) throw new Error('look: two numbers of pixels are needed');
  checkFront();
  if (B) { mouseUp = () => put(0, 0, B[1]); put(0, 0, B[0]); await sleep(80); }
  const n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 8) || 1; for (let i = 0; i < n; i++) { checkFront(); put(Math.round(dx * (i + 1) / n) - Math.round(dx * i / n), Math.round(dy * (i + 1) / n) - Math.round(dy * i / n), 1); await sleep(12); }
  await sleep(80); releaseMouse();
}
let mouseUp = null; // set while a mouse button is held
function releaseMouse() { const up = mouseUp; mouseUp = null; if (up) up(); }
function checkFront() { if (cancelled) throw new Error('Ctrl+C'); if (!inFront()) throw new Error('the game is not in front, stopped'); }
function press(name, on) { if (on === held.has(name)) return; if (on && cancelled) throw new Error('Ctrl+C'); if (on && !inFront()) throw new Error('the game is not in front, stopped'); send(name, on); on ? held.add(name) : held.delete(name); }
// Tries every key, also when one fails. A key that could not be let go stays on the list for the next try.
const releaseAll = () => { try { releaseMouse(); } catch {} for (const k of [...held]) try { send(k, false); held.delete(k); } catch (e) { console.error(`could not let go of ${k}: ${e.message}`); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function tap(name, ms = 90) { // looks 20 times a second whether the game is still in front
  press(name, true); const end = performance.now() + ms;
  try { for (let left; (left = end - performance.now()) > 0;) { await sleep(Math.min(50, left)); checkFront(); } } finally { press(name, false); }
}

// The game moves its steering and pedals slowly while a key is held. So the keys are used like a servo:
// hold the key until the game's own value has reached the wanted one.
function wanted({ steer = 0, throttle = 0, brake = 0, hb = 0 }, s, near = 0.06) { // which keys should be down now
  const d = steer - s.steerInput;
  return { right: steer >= 0.97 || d > near, left: steer <= -0.97 || d < -near && steer < 0.97, up: throttle > 0.97 || s.throttle < throttle - 0.05, down: brake > 0.97 || s.brake < brake - 0.05, hb: hb > 0.5 };
}
function apply(c, s, near) { const w = Object.entries(wanted(c, s, near)); for (const [k, on] of w) if (!on) press(k, false); for (const [k, on] of w) if (on) press(k, true); } // let go first, so left and right are never down together

// ---------- reading ----------
class Car {
  constructor() { this.map = T.openMap('$pcars2$'); if (!this.map) throw new Error('no shared memory: Options > System > Shared Memory = Project CARS 2'); this.buf = Buffer.alloc(SIZE); this.seq = -1; }
  async next(ms = 1500) { // the next good frame
    const { k } = T.windows(), end = Date.now() + ms; await new Promise(setImmediate); // lets Ctrl+C through, also when every frame comes at once
    for (let n = 1; Date.now() < end; n++) {
      const r = T.readFrame(this.map, this.buf, this.seq);
      if (r === 'ok') { this.seq = get(this.buf, 'mSequenceNumber'); const s = decode(this.buf); s.t = performance.now() / 1000; s.state = get(this.buf, 'mGameState'); s.angle = T.driftAngle(s, -1); s.roll = get(this.buf, 'mOrientation', 2) * DEG; s.yaw = s.yawRate * DEG; s.kmh = s.speed * 3.6; return s; }
      if (n % 5 === 0) await new Promise(setImmediate); k.Sleep(1);
    }
    return null;
  }
  state() { const { k } = T.windows(); for (let i = 0; i < 50 && T.readFrame(this.map, this.buf, -1) !== 'ok'; i++) k.Sleep(1); return get(this.buf, 'mGameState'); } // reads again if the game was writing
}
async function until(car, ok, ms, what) { const end = Date.now() + ms; while (Date.now() < end) { if (ok(car.state())) return; await sleep(100); } throw new Error('waited too long for ' + what + ', state ' + T.GAME_STATE[car.state()]); }

// Back to the start place: pause menu, second line, yes, then Start on the grid page.
async function restart(car) {
  releaseAll();
  if (car.state() === DRIVING) { await tap('esc'); await sleep(900); await tap('down'); await sleep(350); await tap('enter'); await sleep(1100); await tap('enter'); await sleep(5200); }
  for (let i = 0; i < 6 && car.state() !== DRIVING; i++) { await tap('enter'); await sleep(1500); }
  await until(car, st => st === DRIVING, 4000, 'driving');
  let still = 0; for (let i = 0; i < 900 && still < 60; i++) { const s = await car.next(); if (!s) throw new Error('no data'); still = s.speed < 0.15 ? still + 1 : 0; }
  if (still < 60) throw new Error('the car does not stand still after the restart');
}

// ---------- driving ----------
// Keeps the car on the line it had at the start: heading first, then the distance to the line.
function keepLine(s, m) {
  const ex = s.x - m.x0, ez = s.z - m.z0, off = ex * Math.cos(m.h0) - ez * Math.sin(m.h0); // + = left of the line
  const want = clamp(off * 0.035, -0.12, 0.12), err = want - wrap(s.heading - m.h0);          // heading grows to the right, like steer. With the sign the other way round a car that left the line was steered into a spin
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
    result: r => ({ to60kmh: r.time(s => s.kmh >= 60), to60mph: r.time(s => s.kmh >= 96.56), to100kmh: r.time(s => s.kmh >= 100), rearSlipMax: r.max(slip) }) },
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
// Fills run.all with every sample as it goes, so that nothing is lost when a run is cut off.
const RUNUP = 40, STUCK = 8; // seconds: longest run, and longest time on the run-up without getting any faster
async function drive(car, test, o, run) {
  await restart(car);
  const s0 = await car.next(); if (!s0) throw new Error('the game gives no data');
  const m = { x0: s0.x, z0: s0.z, h0: s0.heading, side: o.side === 'left' ? -1 : 1, speed: o.speed }, all = run.all, rows = [];
  const goal = test.runup ? 0 : test.low ? 12 : o.speed; let s = s0, t0 = null, best = 0, bestAt = s0.t;
  const slow = why => new Error(`the car did not reach ${goal} km/h: ${why}. Fastest ${best.toFixed(0)} km/h, now at ${s.x.toFixed(1)}/${s.z.toFixed(1)}. Is the way free, or is --speed too high for this place?`);
  for (const end = Date.now() + RUNUP * 1000; t0 !== null || Date.now() < end;) { // the limit is for the run-up only, every test ends by itself
    s = await car.next(); if (!s) throw new Error('the game gives no data'); if (cancelled) throw new Error('Ctrl+C');
    if (s.state !== DRIVING) throw new Error('left the track: ' + T.GAME_STATE[s.state]);
    if (!inFront()) throw new Error('the game is not in front, stopped');
    let c; if (s.kmh > best + 1) { best = s.kmh; bestAt = s.t; }
    if (t0 === null && s.kmh < goal && s.t - bestAt > STUCK) throw slow(`no faster for ${STUCK} seconds`);
    if (t0 === null && s.kmh < goal) c = { throttle: rear(s) > s.speed + 4 || Math.abs(s.angle) > 6 && s.kmh > 15 ? 0.3 : 1, steer: keepLine(s, m) }; // spinning rear wheels or a slide on the run-up: less throttle
    else { if (t0 === null) { t0 = s.t; m.h1 = s.heading; m.start = { kmh: s.kmh, gear: s.gear, x: s.x, z: s.z }; } s.dt = s.t - t0; c = test.move(s, m, s.dt); rows.push(s); if (!c) { all.push(s); break; } }
    all.push(s); apply(c, s);
  }
  if (t0 === null) { releaseAll(); throw slow(`not in ${RUNUP} seconds`); }
  Object.assign(run, { rows, m, res: test.result(new Result(rows, m)), crash: rows.some(r => r.crash > 0), start: m.start, jolts: jolts(all) }); // done: from here on nothing can take it away
  for (let i = 0; i < 240 && s && s.speed > 1; i++) { checkFront(); apply(stopCar(s), s); s = await car.next(); }
  releaseAll();
}
// Where the car lost more than 1.2 m/s between two samples, and more than 2.4 g, off the brakes. Tyres cannot do that, so it is a wall,
// a cone, or a throw of the front suspension (tools/steering.js). Losses within a second of each other count as one.
function jolts(all) {
  const out = []; let last = null, at = -9;
  for (const s of all) {
    const ms = last ? (s.t - last.t) * 1000 : 0;
    if (ms > 0 && ms < 200 && last.speed - s.speed > Math.max(1.2, 0.024 * ms) && !(s.brake > 0.05 || last.brake > 0.05)) {
      if (s.t - at > 1) out.push({ t: s.t - all[0].t, dt: s.dt, x: last.x, z: last.z, steer: last.steer, angle: last.angle, from: last.speed * 3.6, to: s.speed * 3.6, ms, crash: s.crash });
      else out.at(-1).to = Math.min(out.at(-1).to, s.speed * 3.6);
      at = s.t;
    }
    last = s;
  }
  return out;
}
const joltLine = (j, i) => `  run ${i}: !! stopped dead at ${j.x.toFixed(1)}/${j.z.toFixed(1)}, steer ${j.steer.toFixed(2)}   (${j.from.toFixed(0)} to ${j.to.toFixed(0)} km/h${Number.isFinite(j.angle) ? `, slide ${j.angle.toFixed(0)} degrees` : ''}, ${Number.isFinite(j.dt) ? `${j.dt.toFixed(2)} s into the test` : `${j.t.toFixed(1)} s after the start`})`;
const tellJolts = (list, i, most = 4) => { for (const j of list.slice(0, most)) console.log(joltLine(j, i)); if (list.length > most) console.log(`  run ${i}: and ${list.length - most} more`); };
const f2 = v => Number.isFinite(v) ? (Math.abs(v) >= 20 ? v.toFixed(0) : v.toFixed(2)) : 'never';
function table(name, runs) {
  console.log(`\n${name}: ${TESTS[name].text}. Started at ${runs.map(r => r.start.kmh.toFixed(1) + ' km/h in gear ' + r.start.gear).join(', ')}${runs.some(r => r.crash) ? '   !! touched something' : ''}`);
  const out = {};
  for (const k of Object.keys(runs[0].res)) { const v = runs.map(r => r.res[k]), g = v.filter(Number.isFinite), mean = g.reduce((a, b) => a + b, 0) / g.length; out[k] = { mean, runs: v }; console.log(`  ${k.padEnd(12)} ${f2(mean).padStart(6)}   (${v.map(f2).join(', ')})`); }
  runs.forEach((r, i) => tellJolts(r.jolts, i + 1));
  return out;
}
// The jolts of finished recordings: files of this tool (test and run in the first columns) or of telemetry.js.
function joltsOf(file) {
  const [head, ...lines] = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/), cols = head.split(','), runs = new Map(); let found = 0;
  for (const l of lines) { const v = l.split(','), s = Object.fromEntries(cols.map((c, i) => [c, c === 'test' ? v[i] : v[i] === '' ? NaN : +v[i]])), key = s.test ? `${s.test} ${s.run}` : 'drive'; if (!runs.has(key)) runs.set(key, []); runs.get(key).push(s); }
  console.log(`\n${path.basename(file)}, ${runs.size} run${runs.size > 1 ? 's' : ''}`);
  for (const [key, all] of runs) { const j = jolts(all); found += j.length; tellJolts(j, key); }
  if (!found) console.log(runs.size ? '  never stopped dead' : '  empty, no samples in it');
}
const OPTIONS = { runs: v => Number.isInteger(v) && v > 0, speed: v => v >= 15 && v <= 250, side: v => ['left', 'right'].includes(v), label: v => v !== undefined };
async function main() {
  const a = process.argv.slice(2), o = { runs: 3, speed: 70, side: 'right', label: 'test' }, names = [];
  if (a[0] === 'jolts') { if (!a[1]) throw new Error('name one or more recordings: jolts runs/<name>.csv'); return a.slice(1).forEach(joltsOf); }
  for (let i = 0; i < a.length; i++) a[i].startsWith('--') ? (o[a[i].slice(2)] = isNaN(a[i + 1]) ? a[i + 1] : +a[i + 1], i++) : names.push(...a[i].split(','));
  for (const k of Object.keys(o)) if (!OPTIONS[k] || !OPTIONS[k](o[k])) throw new Error(`--${k} ${o[k] ?? ''}: options are --runs <number> --speed <15 to 250 km/h> --side <left|right> --label <name>`);
  open(); const car = new Car();
  try {
    if (!inFront()) throw new Error('bring the game to the front first');
    if (names[0] === 'keys') { for (const n of names.slice(1)) { const [k, ms, dy] = n.split(':'); if (k === 'look') { await drag(+ms, +dy || 0, 'right'); await sleep(250); continue; } if (k === 'wait') { await sleep(+ms); continue; } if (!KEY[k]) throw new Error('unknown key ' + k); await tap(k, +ms || 90); await sleep(ms ? 200 : 500); } return console.log('state', T.GAME_STATE[car.state()]); }
    if (names[0] === 'restart') { await restart(car); return console.log('ready, state', T.GAME_STATE[car.state()]); }
    const bad = names.filter(n => !TESTS[n]); if (bad.length || !names.length) throw new Error('tests: ' + Object.keys(TESTS).join(' ')); if (new Set(names).size < names.length) throw new Error('each test once, use --runs for more');
    const name = T.text(car.buf, 'mCarName') || (car.state(), T.text(car.buf, 'mCarName')), root = path.join(T.RUNS, `${T.stamp(new Date())}-${T.tidy(String(o.label))}`), sum = { car: name, track: T.text(car.buf, 'mTrackLocation'), options: o, started: new Date().toISOString(), tests: {} };
    let base = root; for (let i = 2; fs.existsSync(base + '.csv'); i++) base = `${root}~${i}`;
    fs.mkdirSync(T.RUNS, { recursive: true }); const lines = ['test,run,' + 't,' + COLUMNS.map(c => c[0]).join(',') + ',angle,roll,dt'];
    console.log(`${name} on ${sum.track}, ${o.runs} runs each`);
    try {
      for (const n of names) {
        const done = [];
        try {
          for (let i = 1; i <= o.runs; i++) {
            const r = { all: [] };
            try { await drive(car, TESTS[n], o, r); } catch (e) { releaseAll(); sum.stopped = { test: n, run: i, finished: !!r.res, why: e.message }; throw new Error(`${n}, run ${i}: ${e.message}`); } finally {
              if (r.res) done.push(r);
              for (const s of r.all) lines.push([n, i, cell(s.t - r.all[0].t), ...COLUMNS.map(c => cell(s[c[0]])), cell(s.angle), cell(s.roll), s.dt === undefined ? '' : cell(s.dt)].join(','));
              if (!r.res) { const j = jolts(r.all); tellJolts(j, i); if (j.length) sum.stopped.jolts = j; }
            }
          }
        } finally { if (done.length) { sum.tests[n] = table(n, done); if (done.some(r => r.jolts.length)) (sum.jolts ??= {})[n] = done.map(r => r.jolts); } }
      }
    } finally { if (!sum.car) { car.state(); sum.car = T.text(car.buf, 'mCarName'); sum.track = T.text(car.buf, 'mTrackLocation'); } // the names can be empty at the start
      fs.writeFileSync(base + '.csv', lines.join('\n') + '\n'); fs.writeFileSync(base + '.json', JSON.stringify(sum, null, 2)); console.log(`\nSaved ${path.relative(process.cwd(), base)}.csv`); }
  } finally { releaseAll(); }
}
module.exports = { TESTS, Result, keepLine, holdSlide, jolts, open, Car, restart, wanted, apply, tap, sleep, releaseAll, inFront, DRIVING, stopped: () => cancelled }; // the second half is for tools/lap.js
// Ctrl+C or a closed window: keys up at once, then the run ends with an error and is saved. A second Ctrl+C ends the program on the spot.
const cancel = () => { releaseAll(); if (cancelled) process.exit(1); cancelled = true; };
const guard = () => { for (const s of ['SIGINT', 'SIGBREAK', 'SIGHUP']) process.on(s, cancel); process.on('exit', () => { try { releaseAll(); } catch {} }); };
module.exports.guard = guard;
if (require.main === module) { guard(); main().catch(e => { try { releaseAll(); } catch {} console.log('Stopped: ' + e.message); process.exitCode = 1; }); }
