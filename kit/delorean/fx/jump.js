// Speed and slide angle of the DeLorean, from the game into the effect TimeJump.fx.
//   node --no-warnings --experimental-ffi kit/delorean/fx/jump.js           starts the game if it is closed, then watches until it closes. The desktop icon does this
//   … jump.js --watch                                                       only watches, and waits up to two minutes for the game
//   … jump.js --reload                                                      loads TimeJump.fx again into the running game, after tools/reshade.js effects
//   … jump.js --try [slide angle in degrees]                                one jump right now, without any speed, in whatever car is on the screen
// It reads the game's shared memory (Options > System > Shared Memory = "Project CARS 2") and posts key codes to the game's window (signal.js).
// What happened is written to build/fx/jump.log, because nobody sees a window.
'use strict';
const fs = require('node:fs'), path = require('node:path'), net = require('node:net'), { spawn } = require('node:child_process'), { setTimeout: wait } = require('node:timers/promises');
const T = require('../../../tools/telemetry'), { Link } = require('./signal'), CAR = require('../../../cars/Drift_DeLorean.json').vehicleName;
const MOD = path.resolve(__dirname, '../../..'), GAME = path.dirname(MOD), LOG = path.join(MOD, 'build', 'fx', 'jump.log');
const MPH = 0.44704, JUMP = Math.fround(88 * MPH), AGAIN = 84 * MPH, START = 78 * MPH, DRIVING = 2, PAUSED = [3, 4];

const lines = []; // short: the last 200 lines
function say(text) { lines.push(new Date().toISOString().slice(0, 19).replace('T', ' ') + '  ' + text); if (lines.length > 200) lines.shift(); if (process.stdout.isTTY) console.log(text); try { fs.mkdirSync(path.dirname(LOG), { recursive: true }); fs.writeFileSync(LOG, lines.join('\n') + '\n'); } catch {} }

// What the effect should show, from one reading of the game. A pause keeps everything as it is. Another car, a menu or a restart starts anew.
class Drive {
  constructor() { this.jump = 0; this.reset(); }
  reset() { this.armed = this.fired = false; this.hold = 0; this.charge = 0; this.last = null; this.gain = 0; }
  step(s, now) { // s: { state, car, speed, slip, forward }, now in ms
    if (!s || s.car !== CAR || ![DRIVING, ...PAUSED].includes(s.state) || !Number.isFinite(s.speed)) { const was = this.last; this.reset(); return was ? { off: true } : null; }
    if (s.state !== DRIVING) { const l = this.last; if (l) l.now = now; return l && { alive: false, jump: this.jump, slip: l.slip, charge: this.charge, speed: l.speed }; }
    const slip = s.speed > 5 && Number.isFinite(s.slip) ? s.slip : 0, dt = this.last ? Math.min(Math.max(now - this.last.now, 0), 100) / 1000 : 0; let fired = false;
    if (dt > 0) this.gain += ((s.speed - this.last.speed) / dt - this.gain) * (1 - Math.exp(-dt / 0.25)); // m/s², smoothed
    if (!s.forward) this.armed = false; else if (s.speed < (this.fired ? AGAIN : JUMP)) { this.armed = true; this.fired = false; }
    if (this.armed && s.speed >= JUMP) { this.armed = false; this.fired = fired = true; this.jump ^= 1; this.hold = now + 250; }
    // The arcs build up while the car gains speed. Rolling out from above 84 mph shows nothing.
    const want = now < this.hold ? 1 : this.armed && this.gain > -1 ? Math.min(1, Math.max(0, (s.speed - START) / (JUMP - START))) : 0;
    this.charge = now < this.hold ? 1 : this.charge + Math.min(4 * dt, Math.max(-4 * dt, want - this.charge));
    this.last = { now, speed: s.speed, slip }; return { alive: true, jump: this.jump, slip, charge: this.charge, speed: s.speed, fired };
  }
}
// null: the memory does not hold what we can read (older format, or the game is still starting)
function sample(buf) {
  if (T.get(buf, 'mVersion') !== 9) return null; const side = T.get(buf, 'mLocalVelocity', 0), ahead = -T.get(buf, 'mLocalVelocity', 2); // x is the left side, z points backwards
  return { state: T.get(buf, 'mGameState'), car: T.text(buf, 'mCarName'), speed: T.get(buf, 'mSpeed'), slip: Math.atan2(side, Math.abs(ahead)), forward: ahead > 0 && T.get(buf, 'mGear') >= 0 };
}

let user; // the few window calls
function calls() {
  const P = 'pointer', U = 'uint32', I = 'int32';
  return user ??= T.windows().ffi.dlopen('user32.dll', { FindWindowExW: { return: P, arguments: [P, P, P, P] }, GetWindowThreadProcessId: { return: U, arguments: [P, 'buffer'] }, IsWindow: { return: I, arguments: [P] }, IsWindowVisible: { return: I, arguments: [P] },
    GetClientRect: { return: I, arguments: [P, 'buffer'] }, PostMessageW: { return: I, arguments: [P, U, 'uint64', 'int64'] },
    GetForegroundWindow: { return: P, arguments: [] }, AttachThreadInput: { return: I, arguments: [U, U, I] }, SetForegroundWindow: { return: I, arguments: [P] }, BringWindowToTop: { return: I, arguments: [P] } }).functions;
}
// Windows puts a program in front only when the user started it directly. With the icon this program is in between, so it hands the place on: once, right after the start.
async function toFront(win) {
  const u = calls(), id = (thread => () => thread ??= T.windows().ffi.dlopen('kernel32.dll', { GetCurrentThreadId: { return: 'uint32', arguments: [] } }).functions.GetCurrentThreadId())(), b = Buffer.alloc(4);
  for (let i = 0; i < 6 && u.GetForegroundWindow() !== win; i++) { const other = u.GetForegroundWindow(), thread = other ? u.GetWindowThreadProcessId(other, b) : 0, joined = thread && u.AttachThreadInput(id(), thread, 1); u.BringWindowToTop(win); u.SetForegroundWindow(win); if (joined) u.AttachThreadInput(id(), thread, 0); await wait(300); }
}
function gamePid() { const m = /"pCARS2[^"]*","(\d+)"/i.exec(require('node:child_process').execFileSync('tasklist', ['/FI', 'IMAGENAME eq pCARS2*', '/FO', 'CSV', '/NH'], { encoding: 'utf8', windowsHide: true })); return m ? +m[1] : 0; }
function gameWindow(pid) { // the largest one: that is where the game draws
  const u = calls(), b = Buffer.alloc(4), r = Buffer.alloc(16); let h = null, best = null, area = 0;
  for (let i = 0; i < 5000 && (h = u.FindWindowExW(null, h, null, null)); i++) { u.GetWindowThreadProcessId(h, b); if (b.readUInt32LE(0) !== pid || !u.IsWindowVisible(h) || !u.GetClientRect(h, r)) continue; const a = r.readInt32LE(8) * r.readInt32LE(12); if (a > area) { area = a; best = h; } }
  return best;
}
const poster = win => (code, down) => calls().PostMessageW(win, down ? 0x100 : 0x101, BigInt(code), down ? 1n : 0xC0000001n);

async function waitForGame(ms) { for (const end = Date.now() + ms; Date.now() < end; await wait(700)) { const pid = gamePid(), win = pid && gameWindow(pid); if (win) return { pid, win }; } return null; }

async function watch(patience, started) {
  let game = await waitForGame(patience), map = null, last = -1, fresh = 0, look = 0, hint = 0, told = false; if (!game) return say('the game did not start'); if (started) await toFront(game.win);
  let link = new Link(poster(game.win)); const drive = new Drive(), buf = Buffer.alloc(T.SIZE), since = Date.now(); say('watching the game');
  try {
    while (true) {
      const now = performance.now();
      if (now > look) { // once a second: is the window still there?
        look = now + 1000; if (!calls().IsWindow(game.win)) { map?.close(); map = null; const again = await waitForGame(gamePid() ? 30000 : 3000); if (!again) return say('the game has closed'); game = again; link = new Link(poster(game.win)); drive.reset(); }
        if (!map) { try { map = T.openMap('$pcars2$'); } catch (e) { say(e.message); } last = -1; fresh = now; if (map) say('shared memory is there'); }
        if (map && T.get(buf, 'mVersion') === 9) hint = 0; else if (!hint) hint = now; else if (!told && now - hint > 120000) { told = true; say('No speed from the game. The jump needs Options > System > Shared Memory = "Project CARS 2".'); }
      }
      if (map && T.readFrame(map, buf, last) === 'ok') {
        last = T.get(buf, 'mSequenceNumber'); fresh = now; const s = drive.step(sample(buf), now); if (s?.off) link.release(); else if (s) link.send(s, now);
        if (s?.fired) say(`88 mph, slide angle ${(s.slip * 57.3).toFixed(0)}°`);
      } else if (map && now - fresh > 1500 && drive.last) link.send({ ...drive.step({ state: 3, car: CAR, speed: 0 }, now), alive: false }, now); // the game writes nothing while it stands still in a menu
      await wait(map ? (drive.last ? 4 : 50) : 250);
    }
  } finally { try { link.release(); } catch {} map?.close(); }
}

async function show(degrees) { // the whole run-up in 1.5 s, then the jump
  const game = await waitForGame(1000); if (!game) throw new Error('the game is not running'); const link = new Link(poster(game.win)), slip = degrees / 57.3, t0 = performance.now(); let t;
  try { while ((t = (performance.now() - t0) / 1000) < 6) { link.send({ alive: true, jump: t > 1.5 ? 1 : 0, slip, charge: t < 1.5 ? t / 1.5 : t < 1.8 ? 1 : 0, speed: 39 + t * 2 }, t * 1000); await wait(4); } } finally { link.release(); }
}

async function main() {
  const [option, value] = process.argv.slice(2); if (option === '--try') return show(Number(value) || 0);
  if (option === '--reload') { const g = await waitForGame(1000); if (!g) throw new Error('the game is not running'); const post = poster(g.win); post(58, true); await wait(100); return post(58, false); } if (option && option !== '--watch') throw new Error('--watch, --reload, --try [degrees] or nothing');
  const start = !option && !gamePid(); if (start) await new Promise((yes, no) => { const p = spawn(path.join(GAME, 'pCARS2AVX.exe'), ['-windowed', '-borderless'], { cwd: GAME, stdio: 'ignore', detached: true }); p.once('error', no); p.once('spawn', () => { p.unref(); yes(); }); });
  const lock = net.createServer(); const first = await new Promise(yes => { lock.once('error', () => yes(false)); lock.listen('\\\\.\\pipe\\pcars2-drift-jump', () => yes(true)); }); if (!first) return; // someone watches already
  try { await watch(120000, start); } finally { lock.close(); }
}
module.exports = { Drive, sample, gameWindow, poster, CAR };
if (require.main === module) main().catch(e => { say('Stopped: ' + e.message); console.error(e.message); process.exitCode = 1; });
