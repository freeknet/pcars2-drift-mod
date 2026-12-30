// Puts the DeLorean together: takes every module in kit/delorean/parts, sorts the pieces into the nodes of the car model, writes the meshes of
// all detail levels, the pictures (.dds) and parts.json, which tools/build-cars.js reads. How and why: docs/own-body.md, who owns what: PARTS.md.
//   node kit/delorean/build-body.js                    writes build/kit/delorean
//   node kit/delorean/build-body.js --placeholder      the same with the plain car at the end of this file, to prove the way into the game
//   more: --out <folder>  --pictures <folder> (looks for the .dds files there first)
// Before it: textures/make-textures.js and paint/make.js, which draw the pictures.
// A module exports build({ stance, detail }) with detail 'near', 'mid' or 'far', and if it likes buildBlur, buildBrakes, tyreSkin and EXHAUSTS.
// A piece goes by its `slot` (WHEEL_LF, TIRE_LF, WHEEL_LF_BLUR, DISC_LF, STEERINGWHEEL, INTERIOR ...) or, without one, by its module and
// material. `lamp` (head, side, tail, brake, reverse, none ...) says which lamp of the car lights it: materials.json. The donor has no CALIPER node.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..'), M = require('../../tools/mesh.js'), { dds } = require('../../tools/livery.js'), { shade } = require('../shade.js');
const CORNERS = ['LF', 'RF', 'LR', 'RR'], WHEELS = /^(WHEEL|TIRE|DISC)_(LF|RF|LR|RR)(_BLUR)?$/, SKIN = /^(steel|paint)$/;
const fail = m => { throw new Error(m); };

// Each body on this donor needs its own cache, wheel positions and texture names.
function createBuilder({ prefix: PREFIX, table: TABLE, stance, source, picturesDir, sky = false }) { // sky: bake the shade of kit/shade.js into the meshes
const FOLDER = TABLE.folder;
// ---- the materials for tools/mesh.js: names that say "as" share one material, because a mesh must not list a material twice ----
const RECIPES = { folder: FOLDER, materials: { sheet: TABLE.sheet } };
for (const [name, r] of Object.entries(TABLE.materials)) if (!r.as) RECIPES.materials[name] = r;

// ---- pieces ------------------------------------------------------------------------------------------------------------------
function modules(placeholder) {
  if (placeholder) return [BOX];
  if (source) return source;
  const dir = path.join(__dirname, 'parts'), files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort() : [];
  const list = files.map(f => ({ name: path.basename(f, '.js'), ...require(path.join(dir, f)) })).filter(m => typeof m.build === 'function');
  if (!list.length) fail('there are no modules in kit/delorean/parts. For the plain car use --placeholder');
  return list;
}
const ROOM = /interior|cabin|cockpit|seat|cage|dash/i;
function slotOf(p, module) { // where a piece belongs in the car model
  if (/^CALIPER/.test(p.slot || '')) fail(`${p.name}: this donor has no node for calipers, and a disc turns with the wheel`);
  if (p.slot) return p.slot;
  if (p.parent !== 'body') fail(`${p.name} sits on ${p.parent} but has no slot`);
  if (SKIN.test(p.material) || /^glass/.test(p.material)) return 'BODY';
  if (ROOM.test(module) || p.material === 'interior') return 'INTERIOR';
  return /^lamp/.test(p.material) || p.lamp ? 'LIGHTS' : 'CHASSIS';
}
function lightOf(p) { // uv4: [lamp number, strength] for each point, by the side of the car it is on
  const l = p.lamp ? TABLE.lights[p.lamp] || fail(`${p.name}: there is no lamp called ${p.lamp}`) : TABLE.materials[p.material]?.light || TABLE.lights.none, a = [];
  for (let i = 0; i < p.positions.length; i += 3) a.push(...(p.positions[i] < 0 ? l.right : l.left));
  return a;
}
function ready(p, module) {
  const recipe = TABLE.materials[p.material] || p.material === 'sheet' || fail(`${module}: ${p.name} has an unknown material ${p.material}`), sheet = p.material === 'sheet' || recipe.as === 'sheet';
  const material = sheet ? 'sheet' : recipe.as ? recipe.as : p.material === 'wheel' && p.alpha ? 'wheel_alpha' : p.material;
  const q = { ...p, module, colour: p.material, material, node: slotOf(p, module), streams: { ...p.streams, ...(sheet ? { uv4: lightOf(p) } : {}) } }; return p.material === 'glass_black' ? black(q) : q;
}
// Black glass is the same game material as clear glass, only at another spot of its picture. So a mesh does not have to list it twice.
const black = p => ({ ...p, material: 'glass', streams: { ...p.streams, uv0: Array.from({ length: p.positions.length / 3 }, () => TABLE.materials.glass_black.uv.at).flat() } });
// The steering wheel turns in the game, so it must be a node of its own, lying flat round its axle. The interior module draws it together with
// the seats, at the place below. It is taken out here piece by piece (a piece is everything that hangs together) and goes on the donor's
// steering matrix: that one turns, and the driver's hands are there. The old column goes too, a new one reaches from the dashboard to the wheel.
const DRAWN = { at: [0.320, 0.71074, -0.42361], tilt: 30 }, HUNG = { at: [0.320, 0.71074, -0.42361], tilt: -30 }; // the second is the matrix in the donor's .vhf. Ours is drawn at the same place
function wheelApart(all) {
  const { turn, tube, part } = require('./textures/shapes.js'), { spot } = require('./textures/sheet.js'), flat = turn('x', -DRAWN.tilt), out = []; let found = 0;
  if (all.some(p => p.node === 'STEERINGWHEEL')) return all;
  for (const p of all) {
    if (p.node !== 'INTERIOR') { out.push(p); continue; }
    const n = p.positions.length / 3, up = Array.from({ length: n }, (_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, same = new Map(), box = new Map(), pos = [];
    for (let i = 0; i < n; i++) { const q = p.positions.slice(3 * i, 3 * i + 3), k = q.map(v => Math.round(v * 1e5)).join(); if (same.has(k)) up[root(i)] = root(same.get(k)); else same.set(k, i); pos.push(flat(q.map((v, a) => v - DRAWN.at[a]))); }
    for (let i = 0; i < p.indices.length; i += 3) { up[root(p.indices[i])] = root(p.indices[i + 1]); up[root(p.indices[i + 2])] = root(p.indices[i + 1]); }
    pos.forEach(([x, y, z], i) => { const b = box.get(root(i)) || [0, 9, -9]; box.set(root(i), [Math.max(b[0], Math.hypot(x, y)), Math.min(b[1], z), Math.max(b[2], z)]); });
    const kind = i => { const [r, a, b] = box.get(root(i)); return r < 0.19 && a > -0.06 && b < 0.05 ? 'wheel' : r < 0.08 && a > -0.25 && b < 0 ? 'column' : 'room'; }, sort = { wheel: [], column: [], room: [] };
    for (let i = 0; i < p.indices.length; i += 3) sort[kind(p.indices[i])].push(...p.indices.slice(i, i + 3));
    const only = (q, ix) => { const at = new Map(), take = (a, w) => a && [...at.keys()].flatMap(i => Array.from(a.slice(w * i, w * i + w))); for (const i of ix) if (!at.has(i)) at.set(i, at.size); return { ...q, positions: take(q.positions, 3), normals: take(q.normals, 3), uvs: take(q.uvs, 2), streams: Object.fromEntries(Object.entries(q.streams || {}).map(([k, a]) => [k, take(a, a.length / n)])), indices: ix.map(i => at.get(i)) }; };
    if (sort.room.length) out.push(only(p, sort.room));
    if (sort.wheel.length) { const q = only(p, sort.wheel), turned = (a, by) => { const r = []; for (let i = 0; i < a.length; i += 3) r.push(...flat([a[i] - by[0], a[i + 1] - by[1], a[i + 2] - by[2]])); return r; }; found++; out.push({ ...q, node: 'STEERINGWHEEL', positions: turned(q.positions, DRAWN.at), normals: turned(q.normals, [0, 0, 0]) }); }
  }
  if (!found) { if (all.some(p => p.node === 'INTERIOR')) console.log('  note: no steering wheel found in the interior, so the donor\'s stays'); return all; }
  const lean = turn('x', HUNG.tilt), on = z => lean([0, 0, z]).map((v, i) => v + HUNG.at[i]);
  return [...out, ready(part('STEERING_COLUMN', 'interior', tube([on(-0.02), on(-0.34)], 0.028, { seg: 10 }), { uv: spot('black') }), 'interior')];
}
const cache = new Map();
function pieces(list, detail) { // everything the car shows at one detail level
  const key = detail + list.map(m => m.name); if (cache.has(key)) return cache.get(key);
  const out = list.flatMap(m => [m.build({ stance, detail }), ...['buildBlur', 'buildBrakes'].map(f => m[f] ? m[f]({ stance, detail }) : [])].flat().filter(p => p.indices.length).map(p => ready(p, m.name)));
  cache.set(key, wheelApart(out)); return cache.get(key);
}

// ---- nodes -------------------------------------------------------------------------------------------------------------------
// Detail of the levels A to D. The game shows the body up to 7, 30 and 61 m, wheels to 7, 12.5 and 63 m (vehicles\cars.lod). From 60 m
// to 2 km only level D of CHASSIS is there, so that one holds the whole car, wheels too.
const LEVELS = { BODY: ['near', 'mid', 'far'], CHASSIS: ['near', 'mid', 'far', 'whole'], LIGHTS: ['near', 'mid', 'far'], INTERIOR: ['near', 'mid', 'far'], WHEEL: ['near', 'mid', 'far'], TIRE: ['near', 'mid', 'far'], BLUR: ['near'], DISC: ['near', 'far'], STEERINGWHEEL: ['near', 'far'], LIGHTGLOWS: ['near'] };
const MORE = { BODY: 'PANELS', CHASSIS: 'TRIM', LIGHTS: 'LAMPS', INTERIOR: 'CABIN' }; // names of further meshes, if one is too big. No word the game knows may be in them
const kindOf = slot => slot.endsWith('_BLUR') ? 'BLUR' : slot.replace(/_(LF|RF|LR|RR|F|R)$/, '');
const centre = id => { const w = id[1] === 'F' ? stance.front : stance.rear; return [id[0] === 'L' ? w.centreX : -w.centreX, w.y, w.z]; };
const moved = (p, by) => ({ ...p, parent: 'body', positions: p.positions.map((v, i) => v + by[i % 3]) });

// Sky shade for every level, as stock cars have it in their vertex colour, before the pieces are shared out.
function shaded(list) {
  if (sky) for (const detail of ['near', 'mid', 'far']) { const all = pieces(list, detail); shade(all, { centre, hung: HUNG, indoor: p => /^(INTERIOR|STEERINGWHEEL)$/.test(p.node), note: s => console.log(`  ${detail}: ${s}`) }).forEach((p, i) => { all[i] = p; }); }
}

function whole(list) { // the car from far away: the far version of everything outside in one mesh, wheels in plain colours of the parts sheet
  const { spot } = require('./textures/sheet.js'), out = [];
  for (const p of pieces(list, 'far')) {
    if (/_BLUR$|^DISC|^STEERING/.test(p.node)) continue; // the cabin stays: its dashboard closes the gap under the windscreen
    const corner = (p.node.match(WHEELS) || [])[2], q = corner ? moved(p, centre(corner)) : p, plain = TABLE.farSpots[p.colour];
    if (!plain) { out.push(p.material === 'glass' ? black(q) : q); continue; } // there is no cabin behind the far windows, so they are dark
    const at = spot(plain), uvs = []; for (let i = 0; i < p.positions.length; i += 3) uvs.push(...at(p.positions.slice(i, i + 3)));
    out.push({ ...q, material: 'sheet', uvs, streams: { uv4: lightOf({ ...q, material: 'metal', lamp: 'none' }), ...(p.streams.colour ? { colour: p.streams.colour } : {}) } });
  }
  return out;
}

// The glow round a lit lamp: a square that always faces the camera. All four corners sit on the lamp, uvw1 holds how far each goes out,
// uv2 the lamp number and strength. Read from the stock glow meshes, except that the corners sit on the lamp: that is a guess.
// The middle of all lamps of a kind is its place. Small lamps elsewhere shine with the tail lamps, but would pull that middle onto the bumper or the wing.
const ASIDE = /SIDE_REFLECTOR|WING_LIGHT|RAIN_LIGHT|PLATE_LIGHT/;
function glows(all) {
  const out = [], S = { head: ['F', 0.78, [0.75, 0], [[1, -4], [2, -4]], -1], tail: ['R', 0.46, [0, 0], [[3, -0.7], [4, -0.7]], 1], tail2: ['R', 0.46, [0, 0], [[5, -0.35], [6, -0.35]], 1] };
  for (const [kind, [end, size, cell, lamps, z]] of Object.entries(S)) for (const side of [0, 1]) {
    const hits = all.filter(p => p.node === 'LIGHTS' && !ASIDE.test(p.name) && (p.lamp || { lamp_white: 'head', lamp_red: 'tail' }[p.colour]) === kind.replace('2', '')), lo = [9, 9, 9], hi = [-9, -9, -9];
    for (const p of hits) for (let i = 0; i < p.positions.length; i += 3) if (p.positions[i] * (side ? -1 : 1) > 0.05) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p.positions[i + k]); hi[k] = Math.max(hi[k], p.positions[i + k]); }
    if (hi[0] < lo[0]) continue;
    const c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, z < 0 ? lo[2] - 0.01 : hi[2] + 0.01], sq = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
    out.push({ name: `GLOW_${kind}_${side}`, parent: 'body', material: 'glow', node: 'LIGHTGLOWS_' + end, positions: sq.flatMap(() => c), normals: sq.flatMap(() => [0, 0, z]), uvs: sq.flatMap(([x, y]) => [cell[0] + (x > 0 ? 0.25 : 0), cell[1] + (y > 0 ? 0 : 0.5)]), indices: [0, 1, 2, 2, 3, 0],
      streams: { uvw1: sq.flatMap(([x, y]) => [x * size, y * size, 0]), uv2: sq.flatMap(() => lamps[side]) } });
  }
  return out;
}
RECIPES.materials.glow = { file: 'GENERIC_LIGHTFLARES.mtx', streams: ['uv0', 'uvw1', 'uv2'], uv: { mode: 'own' } };

// A slot with too many points for one mesh becomes two or more nodes. Each of them needs all levels, or its panels would be gone a few metres
// away. So every piece goes with its name: the near level decides, the others follow.
function grouped(levels, slot) {
  const near = M.split(levels[0]); if (near.length === 1 && levels.every(l => M.split(l).length === 1)) return levels.map(l => [l]);
  // A node of nothing but small near parts would be empty further away. It gets the smallest piece that is there at every distance.
  const always = p => levels.every(l => l.some(q => q.name === p.name));
  for (const g of near) if (!g.some(always)) {
    const spare = near.filter(h => h.filter(always).length > 1).flatMap(h => h.filter(always).map(p => [h, p])).sort((a, b) => a[1].positions.length - b[1].positions.length);
    const [from, piece] = spare.find(([, p]) => M.split([...g, p]).length === 1) || []; if (piece) { from.splice(from.indexOf(piece), 1); g.push(piece); }
  }
  const home = new Map(near.flatMap((g, i) => g.map(p => [p.name, i]))), out = levels.map(l => near.map((_, i) => l.filter(p => (home.get(p.name) ?? 0) === i)));
  out.forEach((groups, d) => groups.forEach((g, i) => { if (!g.length || M.split(g).length > 1) fail(`${slot}: part ${i + 1} at level ${'ABCD'[d]} is ${g.length ? 'too big' : 'empty'}, so the pieces do not keep their names from level to level`); }));
  return out;
}
function nodes(list) { // [{ name, slot, corner, levels: [[pieces]] }]
  const near = pieces(list, 'near'), slots = [...new Set(near.map(p => p.node))], out = [];
  for (const need of ['BODY', 'CHASSIS', ...CORNERS.flatMap(c => ['WHEEL_' + c, 'TIRE_' + c, `WHEEL_${c}_BLUR`])]) if (!slots.includes(need)) fail(`there is no piece for ${need}`);
  for (const slot of slots) {
    const levels = (LEVELS[kindOf(slot)] || fail(`unknown slot ${slot}`)).map(d => d === 'whole' ? whole(list) : pieces(list, d).filter(p => p.node === slot)), split = grouped(levels, slot), n = split[0].length;
    if (levels.some(l => !l.length)) fail(`${slot} has pieces near by, but none further away`);
    for (let i = 0; i < n; i++) out.push({ name: i ? `${MORE[slot] || fail(`${slot} is too big for one mesh`)}_${i + 1}` : slot, slot: i ? null : slot, corner: (slot.match(WHEELS) || [])[2] || null, levels: split.map(s => s[i]) });
  }
  const glow = glows(near); for (const slot of ['LIGHTGLOWS_F', 'LIGHTGLOWS_R']) { const l = glow.filter(p => p.node === slot); if (l.length) out.push({ name: slot, slot, corner: null, levels: [l] }); }
  return out;
}

// Close the cabin around the custom dashboard. The cockpit camera looks
// through the windscreen opening, and the inner skin faces back into the car.
function lining(near) {
  const { spot } = require('./textures/sheet.js'), at = spot('black'), T = 0.006, o = { name: 'LINING', parent: 'body', material: 'sheet', colour: 'interior', node: 'BODY', positions: [], normals: [], uvs: [], indices: [], streams: {} };
  for (const p of near.filter(p => SKIN.test(p.colour))) {
    const now = new Map(), P = p.positions, N = p.normals, take = i => { if (!now.has(i)) { now.set(i, o.positions.length / 3); const q = [0, 1, 2].map(k => P[3 * i + k] - N[3 * i + k] * T); o.positions.push(...q); o.normals.push(-N[3 * i], -N[3 * i + 1], -N[3 * i + 2]); o.uvs.push(...at(q)); } return now.get(i); };
    // Rolled panel edges are rounder than T: moved inwards their small triangles would turn over, so those stay away.
    const turned = v => { const q = v.map(i => [0, 1, 2].map(k => P[3 * i + k] - N[3 * i + k] * T)), n = cross(sub(q[1], q[0]), sub(q[2], q[0])), m = [0, 1, 2].map(k => N[3 * v[0] + k] + N[3 * v[1] + k] + N[3 * v[2] + k]); return dot(n, m) <= 1e-9; };
    for (let i = 0; i < p.indices.length; i += 3) { const v = p.indices.slice(i, i + 3), mid = k => (P[3 * v[0] + k] + P[3 * v[1] + k] + P[3 * v[2] + k]) / 3; if (!turned(v) && mid(1) > (Math.abs(mid(0)) > 0.6 ? 0.45 : 0.84) && mid(2) > -0.64 && mid(2) < 1.70) o.indices.push(...[v[0], v[2], v[1]].map(take)); }
  }
  // A dark plate just above the road, in case the donor's floor went away with its chassis part. If the floor is there, it hides the plate.
  const k = o.positions.length / 3; for (const [x, z] of [[-0.72, -0.8], [0.72, -0.8], [0.72, 1.1], [-0.72, 1.1]]) { o.positions.push(x, 0.13, z); o.normals.push(0, 1, 0); o.uvs.push(...at([x, 0.13, z])); } o.indices.push(k, k + 2, k + 1, k, k + 3, k + 2);
  // And a wall behind the dashboard. Without it one sees the road under the passenger's side [game]. Its normal points to the rear, at the driver.
  const w = o.positions.length / 3; for (const [x, y] of [[-0.72, 0.13], [0.72, 0.13], [0.72, 0.76], [-0.72, 0.76]]) { o.positions.push(x, y, -0.79); o.normals.push(0, 0, 1); o.uvs.push(...at([x, y, -0.79])); } o.indices.push(w, w + 1, w + 2, w, w + 2, w + 3);
  return o.indices.length ? [{ ...o, streams: { uv4: lightOf({ ...o, material: 'interior', lamp: 'none' }) } }] : [];
}
function cockpit(list) {
  const near = pieces(list, 'near');
  const exterior = near.filter(p => ['BODY', 'LIGHTS', 'CHASSIS'].includes(p.node));
  const panels = exterior.filter(p => !/^glass/.test(p.material))
    .map(p => p.material === 'paint' ? { ...p, material: 'paint_inside' } : p);
  const lined = lining(exterior), inside = M.split([...panels, ...(sky ? shade(lined, { blockers: near, centre, hung: HUNG, indoor: () => true }) : lined)]).map((parts, i) => ({
    name: (i ? 'PANELS_' + (i + 1) : 'BODY') + '_CPIT', slot: i ? null : 'BODY', parts: parts.map(indoors)
  }));
  const room = near.filter(p => p.node === 'INTERIOR');
  if (room.length) {
    // The donor's INTERIOR1 slot owns the stationary cabin. Keep the steering
    // matrix for the driver's hands and the simulated steering rotation.
    const sections = M.split(room);
    for (const [i, parts] of sections.entries()) {
      inside.push({ name: i ? 'CABIN_' + (i + 1) + '_CPIT' : 'INTERIOR1_CPIT',
        slot: i ? null : 'INTERIOR1', parts: parts.map(indoors) });
    }
    inside.push({ name: 'STEERINGWHEEL_CPIT', slot: 'STEERINGWHEEL',
      parts: near.filter(p => p.node === 'STEERINGWHEEL').map(indoors) });
  }
  return inside;
}
// The lamp material shows nothing at all in the cockpit view [game]: it has the BROKEN_LIGHT switch, which hides a lamp by a picture. The
// donor's dashboard material has the same pictures and lamp numbers without that switch. The outside paint shows nothing there either [game]:
// painted parts of the cabin need the paint for the cockpit, like the panels one sees from the seat.
function indoors(p) { return p.material === 'sheet' || p.material === 'paint' ? { ...p, material: p.material + '_inside' } : p; }
RECIPES.materials.sheet_inside = { ...TABLE.sheet, file: 'FERRARI_288GTO_COCKPIT_GLOW.mtx' };
RECIPES.materials.paint_inside = { ...TABLE.materials.paint, file: 'FERRARI_288GTO_PAINT_CPIT.mtx' };

// ---- pictures ----------------------------------------------------------------------------------------------------------------
// Looks for the .dds files our painters made. For the box car a missing one is drawn here in plain colours.
const PLACES = picturesDir ? [picturesDir] : [path.join(__dirname, 'paint'), path.join(__dirname, 'paint', 'dds'), path.join(__dirname, 'textures', 'dds')];
function plain(name) {
  const L = require('./textures/sheet.js'), W = 256, one = rgba => { const d = Buffer.alloc(W * W * 4); for (let i = 0; i < W * W; i++) d.set(rgba, 4 * i); return { w: W, h: W, d }; };
  if (/paint_metal/.test(name)) return dds(one([0, 0, 0, 255]), { mips: 9 }); // black: bare metal
  if (/paint_spec/.test(name)) return dds(one([191, 191, 192, 66]), { mips: 9, dxt5: true });
  if (/paint/.test(name)) return dds(one([70, 71, 72, 255]), { mips: 9 });
  if (/parts_(diff|spec|glow)/.test(name)) { // the plain squares of the parts sheet, at an eighth of the size
    const k = name.match(/parts_(\w+)/)[1], im = one([0, 0, 0, 255]), q = L.CELL * W / L.SIZE;
    for (const n of L.NAMES) { const [d, s, g] = L.PLAIN[n], c = k === 'diff' ? [...d, 255] : k === 'spec' ? [...s, g] : n === 'white' ? [255, 250, 235, 255] : n === 'red' ? [255, 20, 10, 255] : [0, 0, 0, 255], [x, y] = L.cell(n).map(v => v * W / L.SIZE); for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) im.d.set(c, 4 * ((y + j) * W + x + i)); }
    return dds(im, { mips: 9, dxt5: true, light: false });
  }
  return null;
}
function pictures(placeholder) { // [{ stock, ours, file or data }]
  const out = [], missing = [];
  for (const [stock, wish] of Object.entries(TABLE.textures)) {
    if (stock === 'note' || placeholder && /_cockpit_/.test(stock)) continue; // the box car keeps the donor's dashboard
    const maybe = wish.endsWith('?'), ours = wish.replace(/\?$/, ''), from = `vehicles\\textures\\${stock}.dds`;
    if (ours.startsWith('stock:')) { out.push({ stock: from, ours: `vehicles\\textures\\${ours.slice(6)}.dds` }); continue; }
    const file = PLACES.map(d => path.join(d, ours + '.dds')).find(f => fs.existsSync(f)), data = file ? fs.readFileSync(file) : placeholder ? plain(ours) : null;
    if (data) out.push({ stock: from, ours: `vehicles\\textures\\${ours}.dds`, file: ours + '.dds', data }); else if (!maybe && !placeholder) missing.push(ours + '.dds');
  }
  if (missing.length) fail(`missing pictures: ${[...new Set(missing)].join(', ')}. They are searched in ${PLACES.map(p => path.relative(ROOT, p)).join(', ')}`);
  return out;
}

// ---- writing -----------------------------------------------------------------------------------------------------------------
function write(out, { placeholder = false } = {}) {
  const list = modules(placeholder), skin = list.find(m => m.tyreSkin)?.tyreSkin || fail('no module exports tyreSkin'), made = [], round = a => Array.from(a, v => +v.toFixed(6));
  shaded(list);
  const files = new Map(); // written at the very end, so a build that fails leaves the last good one alone
  const mesh = (name, parts, tyre) => {
    const data = M.write(parts, { name, table: RECIPES, skin: tyre ? p => skin(p, stance, 'rigid') : null }), m = M.parse(data); files.set(name + '.meb', data);
    const f = { file: name + '.meb', vertices: m.vertexCount, triangles: m.materials.reduce((n, t) => n + t.indices.length / 3, 0), box: round(m.box), materials: m.materials.map(t => t.path.split('\\').pop()) };
    console.log(f.file.padEnd(34), String(f.vertices).padStart(6), 'vertices', String(f.triangles).padStart(6), 'triangles ', f.materials.map(t => t.replace(/^FERRARI_288GTO_|^GENERIC_|\.mtx$/g, '')).join(' ')); return f;
  };
  for (const n of nodes(list)) made.push({ part: PREFIX + n.name, slot: n.slot, corner: n.corner, offset: n.corner ? centre(n.corner) : [0, 0, 0], files: n.levels.map((parts, i) => ({ lod: 'LOD' + 'ABCD'[i], ...mesh(`${PREFIX}${n.name}_LOD${'ABCD'[i]}`, parts, n.name.startsWith('TIRE')) })) });
  const inside = cockpit(list).map(n => ({ part: PREFIX + n.name, slot: n.slot, ...mesh(PREFIX + n.name, n.parts) }));
  const textures = pictures(placeholder).map(({ data, ...t }) => { if (data) files.set(t.file, data); return t; }), slots = new Set(made.map(n => n.slot));
  // Stock parts that stay, as long as we have none of our own: they sit inside the car or behind the wheels. Everything else of the donor goes.
  const keep = ['STEERINGWHEEL', 'INTERIOR', ...CORNERS.map(c => 'DISC_' + c)].filter(s => !slots.has(s)), keepInside = placeholder
    ? ['STEERINGWHEEL', 'GEARSHIFT', 'INTERIOR1', 'INTERIOR2', 'INTANIM', 'GAUGEGLASS',
      ...['SPEED', 'TACHO', 'OILP', 'OILT', 'WATER', 'BOOST', 'FUEL'].map(n => 'NEEDLE_' + n)]
    : [];
  const info = { note: 'Generated by the body builder. Read by tools/build-cars.js, see docs/own-body.md.', wholeCar: true, placeholder, folder: FOLDER, nodes: made, keep, cockpit: { nodes: inside, keep: keepInside, needed: ['BODY', 'STEERINGWHEEL', 'INTERIOR1'] }, textures, materials: TABLE.swaps, liveries: TABLE.liveries || [{ name: placeholder ? 'Plain car' : 'Steel' }], exhausts: list.flatMap(m => m.EXHAUSTS || []) };
  files.set('parts.json', JSON.stringify(info, null, 1).replace(/\[\s+(-?[\d.e-]+,?\s+)+\]/g, s => s.replace(/\s+/g, ' ')) + '\n');
  fs.rmSync(out, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); fs.mkdirSync(out, { recursive: true }); for (const [n, data] of files) fs.writeFileSync(path.join(out, n), data);
  console.log(`${made.length} nodes, ${made.reduce((n, m) => n + m.files.length, 0) + inside.length} meshes, ${textures.filter(t => t.file).length} pictures in ${out}`); return info;
}

// ---- the plain car: the real outline of shape/surface.js in one net, with windows, lamps, wheels. It proves the way into the game before the parts are ready ----
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };

// A list of flat pieces, each with its own corners, so that every edge is sharp.
class Flat {
  constructor(name, material, uv, more = {}) { Object.assign(this, { name, material, parent: 'body', positions: [], normals: [], uvs: [], indices: [], ...more }); Object.defineProperty(this, 'uv', { value: uv }); }
  face(points, out) { // `out` is a direction the outer side roughly looks to
    let n = unit(cross(sub(points[1], points[0]), sub(points[2], points[0]))); if (dot(n, out) < 0) { points = [...points].reverse(); n = n.map(v => -v); }
    const k = this.positions.length / 3; for (const p of points) { this.positions.push(...p); this.normals.push(...n); this.uvs.push(...this.uv(p, n)); }
    for (let i = 2; i < points.length; i++) this.indices.push(k, k + i - 1, k + i);
  }
}
function plainCar({ detail = 'near' }) {
  const S = require('./shape/surface.js'), A = require('./shape/arches.js').ARCH, { L } = require('./shape/lines.js'), { inside } = require('./shape/mesh.js'), { VIEWS, SIZE, facing } = require('./shape/sheet.js'), { spot } = require('./textures/sheet.js');
  const pane = (l, a, b) => { const o = l.map(p => [p[a], p[b]]); return (u, v) => inside([o], u, v); }, screen = pane([...L.screenFoot, ...L.screenSide, ...L.screenTop.slice().reverse()], 0, 2), door = pane(L.doorWindow, 2, 1), quarter = pane(L.quarterWindow, 2, 1), deck = pane([[0, 0, 0.88], ...L.deckFront, ...L.deckSide.slice().reverse(), [0, 0, 1.985]], 0, 2), tail = pane(L.tailField, 0, 1);
  const kinds = { steel: ['SKIN', 'steel'], glass: ['PANES', 'glass', {}, p => [p[2], p[1]]], black: ['LOWER', 'plastic', {}, spot('black')], head: ['LAMPS_F', 'lamp_white', { lamp: 'head' }, spot('white')], tail: ['LAMPS_R', 'lamp_red', { lamp: 'tail' }, spot('red')] }, out = {}, maps = {};
  const kindOf = ([x, y, z], n) => { // what a small face of the skin is
    x = Math.abs(x); if (n[1] > 0.3 && z < 0.05 && screen(x, z)) return 'glass'; if (x > 0.5 && n[0] * n[0] > 0.2 && (door(z, y) || quarter(z, y))) return 'glass'; if (n[1] > 0.3 && deck(x, z)) return 'black';
    if (y < 0.315 || y < 0.40 && z > 1.6 || y < 0.42 && z < -1.86) return 'black'; if (z < -1.84 && n[2] < -0.3 && y < 0.533 && y > 0.40 || z > 1.93 && y > 0.434 && y < 0.606) return 'black'; if (z < -1.9 && y > 0.553 && y < 0.664 && x < 0.74) return x > 0.385 ? 'head' : 'black'; return z > 2.0 && tail(x, y) ? x > 0.28 ? 'tail' : 'black' : 'steel'; };
  const put = (kind, p, n, m) => { // one corner of a face; corners are shared inside a kind
    const [name, material, more, uv] = kinds[kind], o = out[kind] ||= { name, material, parent: 'body', positions: [], normals: [], uvs: [], indices: [], ...more }, view = uv ? '' : facing(m, m[3]), key = kind + view + p.map(v => v.toFixed(4)).join(), map = maps[kind] ||= new Map();
    if (!map.has(key)) { map.set(key, o.positions.length / 3); o.positions.push(...p); o.normals.push(...n); o.uvs.push(...(uv ? uv(p) : VIEWS[view](...p).map(v => v / SIZE))); } return map.get(key); };
  const openAt = q => ['front', 'rear'].some(k => { const o = A[k], dz = q[2] - o.at[0], dy = q[1] - o.at[1]; return Math.abs(q[0]) > 0.6 && Math.hypot(dz, dy) < o.edge(Math.max(-130, Math.min(130, Math.atan2(dz, dy) * 180 / Math.PI))); });
  const what = (p, n) => openAt(p) ? 'open' : kindOf(p, n), deep = { near: 3, mid: 1, far: 0 }[detail];
  const face = (c, n, depth) => { // three corners with their normals. A face on a border between two kinds is cut in four, so that the border gets fine
    const [a, b, d] = c, g = cross(sub(b, a), sub(d, a)), m = [0, 1, 2].map(k => n[0][k] + n[1][k] + n[2][k]), mid = [0, 1, 2].map(k => (a[k] + b[k] + d[k]) / 3); if (Math.hypot(...g) < 1e-11) return;
    if (depth && new Set([...c.map((p, i) => what(p, n[i])), what(mid, unit(m))]).size > 1) { const M = [[0, 1], [1, 2], [2, 0]].map(([i, j]) => { const u = unit(n[i].map((v, k) => v + n[j][k])), p = c[i].map((v, k) => (v + c[j][k]) / 2); return [S.hit(p.map((v, k) => v + 0.02 * u[k]), u.map(v => -v), 0.05) || p, u]; });
      return [[0, 0, 2], [1, 1, 0], [2, 2, 1]].forEach(([i, x, y]) => face([c[i], M[x][0], M[y][0]], [n[i], M[x][1], M[y][1]], depth - 1)) || face(M.map(q => q[0]), M.map(q => q[1]), depth - 1); }
    const kind = what(mid, unit(m)); if (kind === 'open') return; m.push(mid[1] < 0.27); const v = c.map((p, i) => put(kind, p, n[i], m)); out[kind].indices.push(...(dot(g, m) >= 0 ? v : [v[0], v[2], v[1]])); };
  const net = (rows, cols, at) => { const P = [], N = []; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const q = at(i / rows, j / cols); P.push(q); N.push(q && S.normal(...q)); }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const c = [i * (cols + 1) + j, i * (cols + 1) + j + 1, (i + 1) * (cols + 1) + j + 1, (i + 1) * (cols + 1) + j]; for (const t of [[c[0], c[1], c[2]], [c[0], c[2], c[3]]]) {
      if (t.some(k => !P[k])) continue; const [a, b, d] = t.map(k => P[k]); if (Math.max(Math.hypot(...sub(a, b)), Math.hypot(...sub(b, d)), Math.hypot(...sub(d, a))) < 0.16) face([a, b, d], t.map(k => N[k]), deep); } } };
  const [n, m] = { near: [170, 56], mid: [90, 34], far: [50, 20] }[detail];
  for (const s of [1, -1]) { net(n, m, (i, j) => { const a = -0.34 + (Math.PI / 2 + 0.34) * j, z = -2.03 + 4.09 * i; return S.hit([s * 1.3 * Math.cos(a), 0.45 + 1.3 * Math.sin(a), z], [-s * Math.cos(a), -Math.sin(a), 0], 1.3); }); // round the car
    for (const [o, d] of [[-2.4, 1], [2.4, -1]]) net(m >> 1, m, (i, j) => S.hit([s * 0.80 * i, (o < 0 ? 0.22 : 0.36) + (o < 0 ? 0.47 : 0.54) * j, o], [0, 0, d], 0.60)); } // nose and tail
  const under = new Flat('UNDER', 'plastic', spot('underbody')); for (const [w, a, b] of [[0.60, -1.80, -1.56], [0.80, -0.86, 0.82], [0.62, 1.60, 1.75], [0.55, -1.56, -0.86], [0.55, 0.82, 1.60]]) under.face([[w, 0.225, a], [w, 0.225, b], [-w, 0.225, b], [-w, 0.225, a]], [0, -1, 0]);
  return [...Object.values(out), under, ...boxWheels(detail, '')];
}

// Plain wheels: a ring of rubber, and a disc with five dark holes so that one can see it turn.
function boxWheels(detail, blur) {
  const { spot } = require('./textures/sheet.js');
  const seg = detail === 'far' ? 20 : 40, out = [];
  for (const [id, s, w] of [['LF', 1, stance.front], ['RF', -1, stance.front], ['LR', 1, stance.rear], ['RR', -1, stance.rear]]) {
    const more = slot => ({ parent: 'wheel_' + id, slot }), h = w.width / 2, R = w.radius, F = w.rimRadius, ring = (r, x, i) => { const a = i / seg * 2 * Math.PI; return [s * x, r * Math.cos(a), r * Math.sin(a)]; };
    const rim = new Flat(`RIM_${id}${blur}`, 'sheet', spot('polish'), more(`WHEEL_${id}${blur}`)), dark = new Flat(`HOLES_${id}${blur}`, 'sheet', spot('black'), more(`WHEEL_${id}${blur}`)), wall = new Flat('WALL_' + id, 'tyre', p => [p[2], p[1]], more('TIRE_' + id)), tread = new Flat('TREAD_' + id, 'tread', p => [p[2], p[1]], more('TIRE_' + id));
    for (let i = 0; i < seg; i++) {
      const j = i + 1, q = (r1, x1, r2, x2) => [ring(r1, x1, i), ring(r1, x1, j), ring(r2, x2, j), ring(r2, x2, i)], up = ring(1, 0, i + 0.5);
      rim.face([[s * (h - 0.05), 0, 0], ring(F - 0.03, h - 0.05, i), ring(F - 0.03, h - 0.05, j)], [s, 0, 0]); rim.face(q(F - 0.03, h - 0.05, F, h), [s, 0, 0]); rim.face(q(F, h, F, -h), up.map(v => -v)); rim.face([[-s * h, 0, 0], ring(F, -h, i), ring(F, -h, j)], [-s, 0, 0]);
      if (!blur && i % (seg / 5) < seg / 10) dark.face(q(0.07, h - 0.048, F - 0.05, h - 0.048), [s, 0, 0]);
      if (!blur) { wall.face(q(F, h, R - 0.01, h - 0.02), [s, 0, 0]); wall.face(q(F, -h, R - 0.01, 0.02 - h), [-s, 0, 0]); tread.face(q(R - 0.01, h - 0.02, R, h - 0.05), up); tread.face(q(R, h - 0.05, R, 0.05 - h), up); tread.face(q(R, 0.05 - h, R - 0.01, 0.02 - h), up); }
    }
    out.push(...(blur ? [rim] : [rim, dark, wall, tread]));
  }
  return out;
}
const BOX = { name: 'box', build: plainCar, buildBlur: ({ detail }) => boxWheels(detail, '_BLUR'), tyreSkin: (...a) => require('../f40/parts/wheels.js').tyreSkin(...a), EXHAUSTS: [[0.507, 0.366, 2.05], [-0.507, 0.366, 2.05]] };

return { HUNG, plainCar, boxWheels, modules, lining, pieces, nodes, cockpit, whole, write, stance, centre, moved, RECIPES, PLACES };
}
const delorean = createBuilder({ prefix: 'DRIFT_DELOREAN_', table: require('./materials.json'), stance: require('./stance.json') });
module.exports = { ...delorean, createBuilder };
if (require.main === module) {
  const { write, PLACES } = delorean;
  const argv = process.argv.slice(2), folder = n => { const i = argv.indexOf(n); return i < 0 ? null : path.resolve(argv[i + 1]); }, out = folder('--out') || path.join(ROOT, 'build', 'kit', 'delorean'); if (folder('--pictures')) PLACES.unshift(folder('--pictures'));
  try {
    write(out, { placeholder: argv.includes('--placeholder') });
  } catch (e) { console.error('DeLorean build failed: ' + e.message); process.exitCode = 1; }
}
