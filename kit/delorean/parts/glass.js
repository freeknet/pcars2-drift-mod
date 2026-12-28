// Glass of the DMC-12: windscreen, the fixed door glass with the small window that opens, quarter windows, each with its black border; the black
// triangle under the mirror, the cowl under the windscreen, and the dark glass that shows between the louvres. It lies in the openings that body.js leaves.
'use strict';
const S = require('../shape/surface.js'), { panel, project } = require('../shape/panels.js'), { L, back } = require('../shape/lines.js'), { M } = require('../shape/more.js'), { LEVEL } = require('./body.js'), { Part, evenly } = require('../shape/mesh.js'), { sub, add, cross, dot, unit, step } = require('../shape/maths.js'), { spot } = require('../textures/sheet.js'), U = require('../shape/under.js');
const DEEP = -0.0040; // the glass lies this much under the skin

// The line that runs `wide` metres (a number, or a function of the place) inside a row of legs [[line, wide], ...], on the skin. `to`: a point on the inner side.
function border(legs, to, closed = false) {
  const all = legs.map(([l, w]) => [evenly(l, 0.006, false), typeof w === 'function' ? w : () => w]), out = [];
  for (const [e, w] of all) e.forEach((p, i) => { const n = S.normal(...p), t = unit(sub(e[Math.min(e.length - 1, i + 1)], e[Math.max(0, i - 1)])); let m = cross(n, t); if (dot(m, sub(to, p)) < 0) m = m.map(v => -v); if (p[0] === 0) m[0] = 0; out.push(project(add(p, m, w(p)), S.field)); });
  const keep = out.filter(p => all.every(([l, w]) => l.every(q => Math.hypot(...sub(p, q)) > w(q) * 0.985)));
  if (closed) keep.push(keep[0]); else { keep[0][0] = 0; keep[keep.length - 1][0] = 0; } return keep;
}
const onSkin = (a, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => i === 0 ? a : i === n ? b : project(add(a, sub(b, a), i / n), S.field)), middle = (a, b) => onSkin(a, b).map(p => [0, p[1], p[2]]);
// The same faces once more, looking inwards: from inside the car the border is black too.
const inwards = p => ({ ...p, name: p.name.replace(/_(L|R)$/, '_IN_$1'), positions: p.positions.map((v, i) => v - p.normals[i] * 0.0008), normals: p.normals.map(v => -v), indices: p.indices.flatMap((_, i, a) => i % 3 ? [] : [a[i], a[i + 2], a[i + 1]]) });

let lines = null;
function edges() {
  if (lines) return lines; const W = L.doorWindow, Q = L.quarterWindow;
  const screen = border([[L.screenFoot, 0.030], [L.screenSide, 0.034], [back(L.screenTop), p => 0.040 + 0.012 * step(0.45, 0.1, p[0])]], [0, 1.0, -0.38]), door = border([[W, p => p[1] < 0.83 ? 0.013 : 0.016]], S.side(0.15, 0.93), true), quarter = border([[Q, 0.016]], S.side(1.25, 0.90), true);
  // Rear edge of the black triangle in the front corner of the door glass, read from photo 32: from the pillar at y 0.885 down to the belt at z -0.345.
  const near = (y, z) => W.reduce((b, p) => (p[1] - y) ** 2 + (p[2] - z) ** 2 < (b[1] - y) ** 2 + (b[2] - z) ** 2 ? p : b), up = near(0.880, -0.385), low = near(0.785, -0.345), i = W.indexOf(up), j = W.indexOf(low), ring = W.slice(0, -1), n = ring.length, walk = (a, b) => { const o = []; for (let k = a; ; k = (k + 1) % n) { o.push(ring[k]); if (k === b) return o; } };
  const one = walk(i % n, j % n), two = walk(j % n, i % n), front = one.length < two.length ? one : back(two); // up the pillar to the corner to the belt
  return lines = { screen, door, quarter, triangle: [front, onSkin(front.at(-1), front[0])] };
}
// A rubber profile along a closed line on the skin: `pts` [[across, height], ...] from one side to the other.
function profile(P, line, h, pts, closed = true) {
  const l = evenly(line, h, closed), n = l.length, at = i => l[closed ? (i + n) % n : Math.min(n - 1, Math.max(0, i))];
  const rows = l.map((p, i) => { const o = S.normal(...p), t = unit(sub(at(i + 1), at(i - 1))), m = unit(cross(o, t)); return pts.map(([a, b], k) => { const [a0, b0] = pts[Math.max(0, k - 1)], [a1, b1] = pts[Math.min(pts.length - 1, k + 1)], u = unit([-(b1 - b0), a1 - a0, 0]); return P.add(add(add(p, m, a), o, b), unit(add(m.map(v => v * u[0]), o, u[1]))); }); });
  for (let i = closed ? 0 : 1; i < n; i++) P.strip(rows[(i + n - 1) % n], rows[i]); return P;
}

const cache = new Map();
function build({ detail = 'near' } = {}) {
  if (cache.has(detail)) return cache.get(detail);
  const { k, line: ls } = LEVEL[detail], h = 0.055 * Math.min(k, 3), E = edges(), out = [], near = detail === 'near', far = detail === 'far', st = Math.max(0.014, ls * 1.3), s = 'seam';
  const one = (name, material, chart, legs, holes = [], lift = DEEP) => out.push(...panel({ name, material, chart, legs, holes, h, line: st, edge: null, lift, more: material === 'plastic' ? { uvOf: spot('black') } : {} }).both());
  const f = L.screenFoot[0], t = L.screenTop[0], a = E.screen[0], b = E.screen.at(-1);
  one('WINDSCREEN_BORDER', 'glass_black', 'top', [[L.screenFoot, s], [L.screenSide, s], [back(L.screenTop), s], [middle(t, b), 'mid'], [back(E.screen), s], [middle(a, f), 'mid']]);
  one('WINDSCREEN', 'glass', 'top', [[E.screen, s], [middle(b, a), 'mid']]);
  one('DOOR_BORDER', 'glass_black', 'flank', [[L.doorWindow, s]], [[[E.door, s]]]); one('DOOR_GLASS', 'glass', 'flank', [[E.door, s]]);
  // The rear quarter openings expose the electrical hardware on the time machine.
  one('QUARTER_BORDER', 'glass_black', 'flank', [[L.quarterWindow, s]], [[[E.quarter, s]]]);
  one('QUARTER_BACK', 'plastic', 'flank', [[E.quarter, s]], [], -0.142);
  if (near) out.push(...out.filter(p => p.material === 'glass_black').map(inwards));
  // Dark glass under the louvres, 40 mm down, with a black wall round it.
  one('REAR_GLASS', 'glass_black', 'top', [[L.deckFront, s], [back(L.deckSide), s], [back(L.deck), s], [middle(L.deck[0], L.deckFront[0]), 'mid']], [], -0.040);
  if (!far) { const P = U.dark('DECK_WALL', 'black'), l = evenly([...L.deckFront, ...back(L.deckSide).slice(1), ...back(L.deck).slice(1)], 0.03 * k, false), at = d => l.map(p => add(p, S.normal(...p), d)); U.wall(P, at(-0.012), at(-0.043), [0, 1.0, 1.45]); out.push(...P.both()); }
  one('MIRROR_BASE', 'plastic', 'flank', E.triangle.map(l => [l, s]), [], -0.0012);
  if (!far) {
    // Frame of the window that opens: flat black rubber, 17 mm wide, standing 2 mm over the glass. Seen from inside too.
    const F = profile(new Part('TOLL_FRAME', 'rubber', { uvOf: spot('black') }), M.toll, near ? 0.012 : 0.03, near ? [[-0.0085, -0.0050], [-0.0085, -0.0022], [-0.0075, -0.0012], [0.0075, -0.0012], [0.0085, -0.0022], [0.0085, -0.0050]] : [[-0.0085, -0.0050], [-0.0070, -0.0012], [0.0070, -0.0012], [0.0085, -0.0050]]); out.push(...F.both()); if (near) out.push(...F.both().map(inwards));
    // Cowl: black plastic between bonnet and windscreen, a little lower.
    one('COWL', 'plastic', 'top', [[L.cowl, s], [M.cap, s], [back(L.screenFoot), s], [middle(L.screenFoot[0], L.cowl[0]), 'mid']], [], -0.0085);
  }
  cache.set(detail, out); return out;
}
module.exports = { build, edges, profile };
