// Do the tyres have room? Turns and lifts them through their whole travel and measures the way to every corner of the body mesh.
//   node --no-warnings kit/boss/clear.js        prints the tightest places, ends with code 1 if a tyre touches
// The tyre counts as a rounded drum of the size in stance.json. It turns about an axle that stands ARM further in than its middle (AXIS in
// build.js), so at full lock it also moves 9 cm to and fro.
'use strict';
const stance = require('./stance.json');
const B = require('./body');
const ARM = .117;

function measure(parts, end, steers, lifts) {
  const w = stance[end], R = w.radius, half = w.width / 2, r = .028, seen = new Map();
  for (const p of parts) {
    const P = p.positions, pts = [];
    for (let i = 0; i < P.length; i += 3) if (P[i] > .30 && Math.abs(P[i + 2] - w.z) < .75 && P[i + 1] < 1.0) pts.push([P[i] - w.centreX, P[i + 1] - w.y, P[i + 2] - w.z]);
    for (const s of steers) { const c = Math.cos(s * Math.PI / 180), n = Math.sin(s * Math.PI / 180); for (const l of lifts) for (const [x, y, z] of pts) {
      const X = x + ARM, a = Math.abs(X * c - z * n - ARM), d = Math.hypot(y - l, X * n + z * c), u = a - (half - r), v = d - (R - r), gap = Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - r, old = seen.get(p.name);
      if (!old || gap < old.gap) seen.set(p.name, { gap, steer: s, lift: l, at: [x + w.centreX, y + w.y, z + w.z] });
    } }
  }
  return [...seen].map(([name, v]) => ({ end, name, ...v })).sort((a, b) => a.gap - b.gap);
}
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
function check() {
  const parts = B.build({ detail: 'near' });
  return [...measure(parts, 'front', steps(-stance.maxSteerDeg, stance.maxSteerDeg, 20), steps(-stance.droop, stance.bump, 6)).slice(0, 5), ...measure(parts, 'rear', [0], steps(-stance.droop, stance.bumpRear, 11)).slice(0, 5)];
}
if (require.main === module) {
  let bad = 0;
  for (const r of check()) { if (r.gap < 0) bad++; console.log(`${r.end.padEnd(6)}${r.name.padEnd(18)}${(r.gap * 1000).toFixed(0).padStart(5)} mm   steering ${r.steer.toFixed(0)}, wheel ${(r.lift * 1000).toFixed(0)} mm up, at ${r.at.map(v => v.toFixed(3)).join(' ')}`); }
  console.log(bad ? 'a tyre touches the body' : 'all tyres have room'); process.exitCode = bad ? 1 : 0;
}
module.exports = { check, measure };
