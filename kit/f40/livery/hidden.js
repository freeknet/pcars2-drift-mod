// Is a graphic cut off by the body kit? Looks at the car from cameras all round it and works out, for every place of the paint sheet, on which
// surface it shows, whether a kit part stands in front of it, and which places of the sheet meet where body and kit touch.
//   survey()            the map, the same for every livery: { places, seams }
//   judge(map, im)      one line per graphic of a drawn livery (im.marks, from designs.js), and jumps(map, im) one line per seam
//                       and per small stock spot with a place of its own (spots): rib and end walls of the bonnet opening, mirrors
// A kit part counts as MARGIN metres larger than it is, because the stand-in body and the panel map are only good to a few centimetres.
//   Do not make an exception for the wing flap: from 10 degrees up the main blade hides the lower half of it, but those views are flatter than LOOK
//   and do not count, so only the margin catches it. A word there reads as cut off from the driving camera.
// - word: numbers, words and the plates behind them. The whole of it must lie on ONE surface, free of every kit part. On doors and bonnet it also keeps
//   S.AIR away from the edges of the real car, which the stand-in body does not have (S.EDGES), on the doors as much from the kit, and everywhere
//   ROOM away from paint of another colour.
// - field: stripes and colour fields. Paint that lies under a kit part does no harm if the kit part goes on with it. What the eye sees is
//   the seam, so the test looks there: the paint on both sides must be the same, within MARGIN along the car's skin.
// A kit part that stands more than NEAR away from the paint (the wing above the deck) only passes in front of it. It counts as hiding when it does
// so for more than half of the cameras.
// The car is symmetric, so only its left half is looked at. Marks and seams on the right half are mirrored.
'use strict';
const os = require('os'), { Worker, isMainThread, workerData, parentPort } = require('worker_threads'), V = require('./view.js'), S = require('./sheet.js'), D = require('./draw.js');
const STEP = .03; // share of a seam that may show a step: corners, where a few pixels of two edges meet
const MARGIN = .025, NEAR = .2, LOOK = 65, G = 512, CELL = S.SIZE / G; // one cell is about 8 mm across the car and 12 mm along it. LOOK: flattest view that counts, degrees off straight on
const ROOM = .030; // a white number closer than this to a white line reads as one shape from a distance
const RAD = Math.PI / 180, MIN = Math.cos(LOOK * RAD);
const CAMERAS = [...[2, 6, 18, 35].flatMap(up => Array.from({ length: 13 }, (_, i) => [i * 15, up])), [0, 60], [90, 60], [180, 60], [90, 85]].map(([round, up]) => { // round: 0 in front, 90 the car's left, 180 behind
  const d = 9, a = round * RAD, e = up * RAD; return { eye: [d * Math.sin(a) * Math.cos(e) + .001, .5 + d * Math.sin(e), -d * Math.cos(a) * Math.cos(e)], target: [0, .55, -.05], fov: 31, width: 800, height: 520 };
});
const trims = [...Object.values(S.TRIM), ...Object.values(S.POSTS)], inside = (r, x, y) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return (p[1] > y) !== (q[1] > y) && x < (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]) + p[0] ? !s : s; }, false); // black stock trim, which has no seam to keep either
const paintPart = p => p.material === 'paint' && p.sheet, OWN = /^(REAR_WING_ENDS|REAR_WING_FLAP|TOW_STRAP)$/; // OWN: parts with a colour of their own, no seam to keep

function look(view) { // -> places { surface: [cells seen, of these with a kit part on it, with one further off in front] }, seams [part, body x, y, kit x, y, z, height]
  const { kit } = V.car(), body = V.scene(view, { ss: 1, ground: false, kit: false }), paint = kit.filter(paintPart), rest = kit.filter(p => !paintPart(p)), W = view.width, H = view.height, N = W * H;
  const P = V.scan(paint, view, 1), R = V.scan(rest, view, 1), places = {}, seams = new Map(), px = 2 * Math.tan(view.fov / 2 * RAD) / H; // size of a pixel 1 m away
  const front = i => Math.min(P.depth[i], R.depth[i]);
  const mark = (name, u, v, on, off) => { const x = Math.floor(u / CELL), y = Math.floor(v / CELL); if (x < 0 || y < 0 || x >= G || y >= G) return; const o = places[name] ||= [0, 1, 2].map(() => new Uint16Array(G * G)), c = y * G + x; o[0][c]++; if (on) o[1][c]++; else if (off) o[2][c]++; };
  const facing = (g, i) => { let d = 0, n = 0, e = 0; for (let k = 0; k < 3; k++) { const w = view.eye[k] - g.pos[3 * i + k], q = g.nrm[3 * i + k]; d += w * q; n += q * q; e += w * w; } return d / Math.sqrt(n * e || 1); };
  const near = (i, z, test) => { const r = Math.max(1, Math.round(MARGIN / px / z)), X = i % W, Y = i / W | 0; for (let y = Math.max(0, Y - r); y <= Math.min(H - 1, Y + r); y++) for (let x = Math.max(0, X - r); x <= Math.min(W - 1, X + r); x++) if ((x - X) ** 2 + (y - Y) ** 2 <= r * r && test(y * W + x)) return true; return false; };
  // Is the paint hidden at pixel j less than MARGIN away from the paint at pixel i, along the skin? Seen flat, 25 mm on the screen are a lot more on the car.
  const close = (g, i, j) => Math.hypot(g.pos[3 * i] - g.pos[3 * j], g.pos[3 * i + 1] - g.pos[3 * j + 1], g.pos[3 * i + 2] - g.pos[3 * j + 2]) < MARGIN + .003;
  const bodyPaint = i => body.id[i] >= 0 && body.mat[body.id[i]] === 'paint_body' && body.uv[2 * i] >= 0;
  const shows = i => front(i) < body.depth[i] ? (P.depth[i] < R.depth[i] ? paint[P.id[i]].name : '-') : bodyPaint(i) ? 'body' : ''; // '-': a kit part without paint
  for (let i = 0; i < N; i++) {
    const z = body.depth[i], q = P.depth[i], id = P.id[i];
    if (bodyPaint(i) && body.pos[3 * i] >= 0 && facing(body, i) >= MIN) mark('body', body.uv[2 * i], body.uv[2 * i + 1], near(i, z, j => { const k = front(j); return k < body.depth[j] - .003 && k > z - NEAR && k < z + MARGIN && (!bodyPaint(j) || close(body, i, j)); }), front(i) < z - NEAR);
    // On the kit: another kit part or the body in front, or the part's own edge within the margin.
    if (id >= 0 && P.pos[3 * i] >= 0 && q < z + .003 && facing(P, i) >= MIN) mark(paint[id].name, P.own[2 * i], P.own[2 * i + 1], near(i, q, j => { const k = Math.min(R.depth[j], body.depth[j]); return P.id[j] !== id && P.depth[j] > q - NEAR || k < P.depth[j] - .0005 && k > q - NEAR && k < q + MARGIN && (P.id[j] !== id || close(P, i, j)); }), R.depth[i] < q - NEAR);
    // Seams: from body paint to the next painted kit part, across the welt or edge between them.
    if (shows(i) !== 'body' || body.pos[3 * i] < 0 || facing(body, i) < MIN) continue;
    for (const step of [1, -1, W, -W]) for (let n = 1, j = i + step; n * px * z < .045 && j >= 0 && j < N; n++, j += step) {
      const s = shows(j); if (s === '-') continue; if (!s || s === 'body') break;
      const far = Math.hypot(...[0, 1, 2].map(k => P.pos[3 * j + k] - body.pos[3 * i + k])); if (far < .06 && !OWN.test(s) && !trims.some(r => inside(r, Math.min(body.uv[2 * i], S.SIZE - body.uv[2 * i]), body.uv[2 * i + 1])) && facing(P, j) >= MIN) { const row = [s, ...[body.uv[2 * i], body.uv[2 * i + 1], P.own[2 * j], P.own[2 * j + 1]].map(Math.round), +body.pos[3 * i + 2].toFixed(2), +body.pos[3 * i + 1].toFixed(2)]; seams.set(s + row.slice(1, 5).map(v => v >> 2), row); }
      break;
    }
  }
  return { places, seams: [...seams.values()] };
}

async function survey() {
  const n = Math.min(3, os.cpus().length), places = {}, seams = new Map();
  await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, bad) => {
    const w = new Worker(__filename, { workerData: { hidden: CAMERAS.map((_, i) => i).filter(i => i % n === k) } });
    w.on('message', part => { for (const [s, a] of Object.entries(part.places)) { const o = places[s] ||= a.map(() => new Uint16Array(G * G)); a.forEach((v, q) => v.forEach((c, i) => { o[q][i] += c; })); } for (const r of part.seams) seams.set(r[0] + r.slice(1, 5).map(v => v >> 2), r); });
    w.on('error', bad); w.on('exit', ok);
  })));
  for (const o of Object.values(places)) pinholes(o);
  return { places, seams: [...seams.values()] };
}
// Where a surface is only seen flat, single cells fall between the cameras' pixels. A cell that was never seen but has at least 5 seen neighbours
// takes over the worst of them, so it counts as free only if all of them are.
function pinholes(o) {
  const was = o[0].slice(), worst = (i, j) => (o[1][i] + o[2][i]) / was[i] > (o[1][j] + o[2][j]) / was[j] ? i : j;
  for (let y = 1; y < G - 1; y++) for (let x = 1; x < G - 1; x++) { const i = y * G + x; if (was[i]) continue; const by = [-G - 1, -G, -G + 1, -1, 1, G - 1, G, G + 1].map(d => i + d).filter(j => was[j]); if (by.length > 4) { const j = by.reduce(worst); for (const a of o) a[i] = a[j]; } }
}
if (!isMainThread && workerData?.hidden) for (const i of workerData.hidden) parentPort.postMessage(look(CAMERAS[i]));

const cells = rings => { // the graphic on the grid. If it lies on the right half, mirrored onto the left
  const all = rings.flat(), right = all.length && all.reduce((s, p) => s + p[0], 0) / all.length > S.MID + 1, c = D.cover(G, G, rings.map(r => r.map(([x, y]) => [(right ? S.SIZE - x : x) / CELL, y / CELL]))), out = new Set();
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) if (c.a[y * c.w + x] > .5) { const X = c.x0 + x; out.add((c.y0 + y) * G + (X >= G / 2 ? G - 1 - X : X)); } // over the middle line: folded, both halves look the same
  return [...out];
};
// 4 of 100: single pixels on an edge.
const free = (o, i) => o[0][i] && o[1][i] <= o[0][i] * .04 && o[2][i] <= o[0][i] * .5;
// Seams where the paint changes: a colour on one side that is not found within MARGIN on the other side. 13 x 8 pixels are 25 mm on the sheet.
function jumping(im, [, ax, ay, bx, by]) {
  const at = (x, y) => { const j = 3 * (Math.min(im.h - 1, Math.max(0, y)) * im.w + Math.min(im.w - 1, Math.max(0, x))); return [im.rgb[j], im.rgb[j + 1], im.rgb[j + 2]]; };
  const like = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 90, found = (c, x, y) => { for (let v = -8; v <= 8; v += 2) for (let u = -13; u <= 13; u++) if (like(c, at(x + u, y + v))) return true; return false; };
  return !found(at(ax, ay), bx, by) || !found(at(bx, by), ax, ay);
}
// Small stock parts with a place of their own where the designs paint something else: the rib and the end walls of the bonnet opening, the mirrors, and the edge behind the rear side window. Each must
// have the one colour it should have, and no kit part may use the place, near or far. Otherwise the whole spot counts as a step. The same shape as jumps().
let taken; const boxes = { rib: S.RIB.box, 'end wall': S.WALL.box, 'window edge': S.RECESS.box, mirror: S.MIRROR };
// The new places of the two fender pieces that made room (MOVED): only the front fender may use them, and each of its triangles there must lie inside as a whole,
// because the paint is copied into the box and not beside it. A thin lip that stuck out was black on #06 instead of lime.
// The wing fins lie right beside them. Once the fender's inner lip was moved along with the strip, landed on the fins and had their paint.
const homes = { ...Object.fromEntries(S.MOVED.map(m => [m.name, m.box])), 'wing fin outside': S.FIN, 'wing fin inside': S.FIN_IN }, owner = name => /^wing fin/.test(name) ? /^REAR_WING_ENDS$/ : /^FLARE_[LR]F$/;
const whole = (p, name, T, [x0, y0, x1, y1]) => owner(name).test(p.name) && T.every(([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
const users = () => taken ||= Object.fromEntries(Object.entries({ ...boxes, ...homes }).map(([name, box]) => [name, [...new Set(['near', 'far'].flatMap(detail => require('../build-kit.js').body(detail)).filter(paintPart).filter(p => {
  const [x0, y0, x1, y1] = box;
  for (let t = 0; t < p.indices.length; t += 3) { // does a triangle reach into the box, on either half of the sheet? Cut it to the box, side by side
    let T = [0, 1, 2].map(k => { const i = p.indices[t + k]; return [p.sheet[2 * i], p.sheet[2 * i + 1]]; }); if (T.some(q => q[0] > S.MID + 1)) T = T.map(([x, y]) => [S.SIZE - x, y]);
    if (homes[name] && whole(p, name, T, box) || /^wing fin/.test(name) && S.MOVED.some(m => whole(p, m.name, T, m.box))) continue; // the strip's place is a corner of the fin's field that the fin leaves empty
    for (const d of [q => q[0] - x0, q => x1 - q[0], q => q[1] - y0, q => y1 - q[1]]) T = T.flatMap((a, k) => { const b = T[(k + 1) % T.length], u = d(a), v = d(b); return [...(u > 0 ? [a] : []), ...(u > 0 !== v > 0 ? [a.map((q, i) => q + (b[i] - q) * u / (u - v))] : [])]; });
    if (T.length > 2) return true;
  }
  return false;
}).map(p => p.name))]]));
function spots(im) {
  const room = Object.keys(homes).map(name => ({ name: `${name}${users()[name].length ? ', in the way: ' + users()[name].join(' and ') : ''}`, share: users()[name].length ? 1 : 0, all: 1, bad: users()[name].map(p => [p]) }));
  return [...room, ...Object.entries(boxes).flatMap(([name, [x0, y0, x1, y1]]) => ['left', 'right'].map(side => {
    const at = (x, y) => y * im.w + (side === 'left' ? x : S.SIZE - 1 - x), like = { rib: S.RIB, 'end wall': S.WALL, 'window edge': S.RECESS }[name]?.like, i = like && at(...like), want = like ? [...im.rgb.slice(3 * i, 3 * i + 3), im.gloss[i]] : [...im.base.colour, im.base.gloss], bad = [], by = users()[name]; let all = 0;
    for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const j = at(x, y); all++; if (by.length || [0, 1, 2].some(k => Math.abs(im.rgb[3 * j + k] - want[k]) > 2) || Math.abs(im.gloss[j] - want[3]) > 2) bad.push([name, x, y]); }
    return { name: `${name}, ${side}${by.length ? ', used by ' + by.join(' and ') : ''}`, share: bad.length / all, all, bad };
  }))];
}
// Both sides of the car, one line per kit part: how much of its seam with the body jumps, and where.
function jumps(map, im) {
  const out = {};
  for (const r of map.seams) for (const side of ['left', 'right']) { const o = out[r[0].replace(/_[LR]([FR]?)$/, '_$1').replace(/_$/, '') + ', ' + side] ||= { all: 0, bad: [] }, q = side === 'left' ? r : [r[0], S.SIZE - 1 - r[1], r[2], S.SIZE - 1 - r[3], r[4]]; o.all++; if (jumping(im, q)) o.bad.push(r); }
  return [...Object.entries(out).map(([name, { all, bad }]) => ({ name, share: bad.length / all, all, bad })), ...spots(im)];
}
// How near a word comes to the edges of the real car: { air: metres, to: name of the edge, door }. {} on a panel without such edges.
function edges(rings) {
  const all = rings.flat(); if (!all.length) return {}; const mid = [0, 1].map(k => (Math.min(...all.map(p => p[k])) + Math.max(...all.map(p => p[k]))) / 2), out = { air: 9 };
  for (const { area: [x0, y0, x1, y1], sides, metres, lines } of S.EDGES) for (const turn of sides ? [false, true] : [false]) {
    const x = turn ? S.SIZE - mid[0] : mid[0]; if (x < x0 || x > x1 || mid[1] < y0 || mid[1] > y1) continue;
    const word = rings.map(r => r.map(([u, v]) => metres([turn ? S.SIZE - u : u, v]))), closed = word.map(r => [...r, r[0]]), least = (pts, r) => { let d = 9; for (const p of pts) for (let i = 1; i < r.length; i++) d = Math.min(d, apart(p, r[i - 1], r[i])); return d; };
    for (const [name, r] of Object.entries(lines)) { const loop = r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1], d = loop && word.flat().some(p => inside(r, ...p)) ? 0 : Math.min(least(word.flat(), r), ...closed.map(c => least(r, c))); if (d < out.air) Object.assign(out, { air: d, to: name }); }
    out.door = !!sides; return out;
  }
  return {};
}
const apart = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))); return Math.hypot(a[0] + x * t - p[0], a[1] + y * t - p[1]); }; // from a point to a line
// The cells round one cell that lie within the rest of S.AIR. MARGIN is in the map already. A cell counts as kit here if the kit covers it for more than
// half of the cameras: this is the distance on the skin. From flat angles the fender hides more, and there the MARGIN rule above decides alone. On the door 1 m is 530 pixels across and 335 along.
const ROUND = [-2, -1, 0, 1, 2].flatMap(x => [-1, 0, 1].map(y => [x, y])).filter(([x, y]) => Math.hypot(x / 530, y / 335) * CELL < S.AIR - MARGIN + .0005).map(([x, y]) => y * G + x);
function judge(map, im) {
  return im.marks.map(({ name, kind, rings, beside }) => {
    const all = cells(rings), row = { name, kind, cells: all.length }, surfaces = Object.entries(map.places);
    if (kind === 'word') { // the surface that shows most of it. 3 of 100 cells may fall between two pixels of the cameras
      const best = surfaces.map(([s, o]) => ({ s, seen: all.filter(i => o[0][i]).length, free: all.filter(i => free(o, i)).length })).sort((a, b) => b.free - a.free)[0];
      row.on = best.s; row.hidden = all.length ? (best.seen - best.free + Math.max(0, all.length * .97 - best.seen)) / all.length : 1; row.why = [];
      if (row.hidden > .01) row.why.push(`is cut off, ${(row.hidden * 100).toFixed(1)} % lie under or within ${MARGIN * 1000} mm of a kit part`);
      if (best.s === 'body') Object.assign(row, edges(rings)); if (row.air < S.AIR) row.why.push(`comes within ${Math.floor(row.air * 1000)} mm of ${row.to}, ${S.AIR * 1000} must stay free`);
      if (row.door) { const o = map.places.body, near = all.filter(i => ROUND.some(d => o[1][i + d] > o[0][i + d] * .5)).length / all.length; if (near > .01) row.why.push(`has a kit part within ${S.AIR * 1000} mm along ${(near * 100).toFixed(1)} % of it`); }
      if (beside) row.why.push(`has paint of another colour within ${ROOM * 1000} mm`); row.ok = !row.why.length;
    } else { // for the list only: the part of the visible sheet under it that no surface shows freely. The seams decide.
      const seen = all.filter(i => surfaces.some(([, o]) => o[0][i])); row.on = surfaces.filter(([, o]) => seen.filter(i => o[0][i] > o[1][i]).length > seen.length * .02).map(([s]) => s).join('+'); row.hidden = seen.length ? seen.filter(i => !surfaces.some(([, o]) => o[0][i] > o[1][i] + o[2][i])).length / seen.length : 0; row.ok = true;
    }
    return row;
  });
}
module.exports = { survey, judge, jumps, spots, free, STEP, MARGIN, ROOM, G, CELL };
