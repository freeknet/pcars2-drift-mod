'use strict';
// Carries a few numbers into the ReShade effect TimeJump.fx. An effect file cannot read the game's shared memory, but ReShade tells it which
// keys are down, and it takes that from the messages of the game window. So every bit is a key code that Windows keeps free and no keyboard
// sends (0x88 to 0x8E, 0x97 to 0x9F). The messages go to the game's window only. Nothing is typed, and no driving key is touched.
const KEYS = { alive: [0x88], jump: [0x89], slip: [0x8A, 0x8B, 0x8C, 0x8D, 0x8E], charge: [0x97, 0x98, 0x99, 0x9A], speed: [0x9B, 0x9C, 0x9D, 0x9E, 0x9F] };
const REPEAT = 1500; // ms. ReShade lets go of a key by itself 5 s after its last message, so a dead sender cannot leave the effect hanging
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), gray = n => n ^ n >> 1;

// speed in m/s, slip in radians (positive: the nose points to the right of the way the car goes), charge 0 to 1
function bits({ alive = false, jump = 0, slip = 0, charge = 0, speed = 0 }) {
  const n = { alive: alive ? 1 : 0, jump: jump & 1, slip: gray(Math.round(clamp(slip / 0.7854, -1, 1) * 15.5 + 15.5 - 1e-6)), charge: gray(Math.round(clamp(charge, 0, 1) * 15)), speed: gray(Math.round(clamp(speed / 1.78816, 0, 31))) };
  const down = new Set(); for (const k in KEYS) KEYS[k].forEach((code, i) => { if (n[k] >> i & 1) down.add(code); });
  return down;
}
// post(code, down) sends one message. Order matters: the numbers first, then "jump", because a jump counts only with a full charge. "alive" comes last,
// so that coming back from a pause, when ReShade has let go of all keys, never looks like a new jump.
class Link {
  constructor(post) { this.post = post; this.down = new Set(); this.at = new Map(); }
  send(state, now) {
    const want = bits(state), order = [...KEYS.slip, ...KEYS.charge, ...KEYS.speed, ...KEYS.jump, ...KEYS.alive];
    for (const code of order) {
      const on = want.has(code), was = this.down.has(code);
      if (on && (!was || now - this.at.get(code) > REPEAT)) { this.post(code, true); this.down.add(code); this.at.set(code, now); }
      if (!on && was) { this.post(code, false); this.down.delete(code); }
    }
  }
  release() { for (const code of this.down) this.post(code, false); this.down.clear(); }
}
module.exports = { KEYS, REPEAT, bits, Link };
