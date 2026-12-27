// Puts the F40 widebody together: checks the parts against each other, writes build/kit/f40/*.meb and kit/f40/parts.json,
// and renders kit/f40/preview/final-*.png. See kit/f40/README.md.
//   node kit/f40/build-kit.js              everything
//   node kit/f40/build-kit.js --no-render  meshes and parts.json only
//   node kit/f40/build-kit.js --render     renders only
'use strict';
const fs = require('fs'), path = require('path'), { Worker, isMainThread, workerData } = require('worker_threads');
const ROOT = path.join(__dirname, '..', '..'), OUT = path.join(ROOT, 'build', 'kit', 'f40'), PREVIEW = path.join(__dirname, 'preview');
const HULL = path.join(ROOT, 'extracted', 'Ferrari_F40_LM', 'vehicles', 'physics', 'collision', 'ferrari_f40_lm.xml');
const stance = require('./stance.json'), wheels = require('./parts/wheels.js'), M = require('../../tools/mesh.js'), { render } = require('../../tools/render.js'), { part } = require('./parts/front.js').kit;
const BODY = ['front', 'skirts', 'flares', 'rear', 'roof'], CORNERS = ['LF', 'RF', 'LR', 'RR'];

const centre = id => { const w = id[1] === 'F' ? stance.front : stance.rear; return [id[0] === 'L' ? w.centreX : -w.centreX, w.y, w.z]; };
const body = detail => BODY.flatMap(n => require(`./parts/${n}.js`).build({ stance, detail }));
const rolling = detail => wheels.build({ stance, detail }), blur = detail => wheels.buildBlur({ stance, detail });

// ---- preview -----------------------------------------------------------------------------------------------------
const VIEWS = {
  front34: { eye: [4.35, 1.55, -5.4], target: [0.05, 0.5, -0.25], fov: 27 },
  rear34: { eye: [4.2, 1.75, 5.7], target: [0.05, 0.62, 0.3], fov: 27 },
  side: { eye: [10, 0.95, 0], target: [0, 0.66, 0], fov: 17.5 },
  front: { eye: [0, 0.85, -9], target: [0, 0.68, 0], fov: 15.5 },
  top: { eye: [0.01, 11, -0.04], target: [0, 0, -0.04], fov: 15.5 * 1.35 },
};
// Colours close to what the stock materials in materials.json give: champagne rims, mid-grey metal.
const COLOURS = { paint: [196, 22, 26], carbon: [50, 53, 60], plastic: [24, 24, 26], rim: [170, 157, 126], metal: [112, 114, 119], hull: [134, 135, 138], stockwing: [100, 101, 104], well: [20, 20, 21] };

const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// Convex solid from corner points: every plane through three corners that has all others on one side.
function convex(pts, material = 'hull') {
  const p = { name: 'HULL', parent: 'body', material, positions: [], normals: [], indices: [] };
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) for (let k = j + 1; k < pts.length; k++) {
    let n = cross(sub(pts[j], pts[i]), sub(pts[k], pts[i])); const l = Math.hypot(...n); if (l < 1e-7) continue; n = n.map(v => v / l);
    const d = pts.map(q => dot(n, sub(q, pts[i]))), up = d.some(v => v > 1e-4), down = d.some(v => v < -1e-4); if (up && down) continue; if (up) n = n.map(v => -v);
    for (const v of up ? [i, k, j] : [i, j, k]) { p.indices.push(p.indices.length); p.positions.push(...pts[v]); p.normals.push(...n); }
  }
  return p;
}
// Shade the flat facets softly, so the stand-in stays quiet behind the kit.
const smooth = p => { const tris = []; for (let i = 0; i < p.indices.length; i += 3) tris.push([0, 1, 2].map(k => p.positions.slice(3 * (i + k), 3 * (i + k) + 3))); return part(p.name, p.material, tris, 38); };
const hullPoints = () => fs.readFileSync(HULL, 'utf8').split('class="ShapeDesc"').slice(1).map(s => [...s.matchAll(/name="Vertex" data="([^"]+)"/g)].map(m => m[1].split(';').map(Number)));
// The stand-in body. The collision file fills the stock rear wing in as one solid block (second shape); here it is drawn as a thin
// blade and two side plates through the same corner points, so our wing mounts can be seen.
function standIn() {
  const [a, , c, d] = hullPoints(), side = k => convex([[0.871, 0.78, 1.652], [0.849, 0.774, 2.035], [0.706, 1.157, 2.081], [0.706, 1.091, 1.773]].flatMap(([x, y, z]) => [[k * x, y, z], [k * (x - 0.02), y, z]]));
  const blade = convex([-0.706, 0.706].flatMap(x => [[x, 1.091, 1.773], [x, 1.150, 2.081], [x, 1.112, 1.773], [x, 1.173, 2.040]]), 'stockwing');
  // Dark rings where the stock wheel openings must be. The collision shape has none, so size and place are assumed (stock tyre plus 30 mm).
  const well = (x, y, z, r) => { const p = { name: 'WELL', parent: 'body', material: 'well', positions: [], normals: [], indices: [] }; for (let i = 0; i <= 48; i++) for (const q of [0.4 * r, r]) { const t = i / 24 * Math.PI; p.positions.push(x, Math.max(0.09, y + q * Math.cos(t)), z + q * Math.sin(t)); p.normals.push(Math.sign(x), 0, 0); } for (let i = 0; i < 96; i += 2) p.indices.push(i, i + 1, i + 3, i, i + 3, i + 2); return p; };
  const wells = [1, -1].flatMap(k => [well(k * 0.948, 0.31, -1.2255, 0.34), well(k * 0.955, 0.345, 1.2255, 0.375)]);
  return [a, c, d].map(p => smooth(convex(p))).concat(blade, smooth(side(1)), smooth(side(-1)), wells);
}
function turned(p, deg) { // steer a wheel part about the upright axis through its centre
  const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180), rot = a => { const o = a.slice(); for (let i = 0; i < o.length; i += 3) { o[i] = a[i] * c + a[i + 2] * s; o[i + 2] = -a[i] * s + a[i + 2] * c; } return o; };
  return { ...p, positions: rot(p.positions), normals: rot(p.normals) };
}
const scene = ({ detail = 'near', steer = 0, hull = true, only } = {}) => [...(hull ? standIn() : []), ...(only ? only.flatMap(n => require(`./parts/${n}.js`).build({ stance, detail })) : body(detail)), ...rolling(detail).map(p => ({ ...p, material: p.look || p.material })).map(p => ({ ...(p.parent.endsWith('F') && steer ? turned(p, steer) : p), offset: centre(p.parent.slice(6)) }))];
// jobs: [{ file, view, scene }]; each worker draws one picture
const draw = jobs => Promise.all(jobs.map(job => new Promise((ok, bad) => new Worker(__filename, { workerData: { kitRender: job } }).on('error', bad).on('exit', ok))));
if (!isMainThread && workerData && workerData.kitRender) { const { file, view, scene: s } = workerData.kitRender; render(scene(s), { width: 1600, height: 900, colours: COLOURS, ...view, file }); }

// ---- meshes ------------------------------------------------------------------------------------------------------
// Everything is called DRIFT_F40_..., because a file in a stock archive wins over a loose file of the same name.
// The game finds wheel meshes by the pieces _WHEEL_LF_LOD, _TIRE_LF and _WHEEL_LF_BLUR in their names, so those stay.
const LODS = [['near', 'LODA'], ['far', 'LODB']], round = a => Array.from(a, v => +v.toFixed(6));
const STOCK = { WHEEL_LF: 4, TIRE_LF: 5, TIRE_LR: 6, WHEEL_LR: 11, WHEEL_LF_BLUR: 14, WHEEL_LR_BLUR: 15, TIRE_RF: 17, TIRE_RR: 18, WHEEL_RF_BLUR: 19, WHEEL_RF: 20, WHEEL_RR_BLUR: 21, WHEEL_RR: 22 }; // matrix ids in ferrari_f40_lm.vhf
function meshes(detail) { // [{ part, parent, slot, parts, skin }]
  const all = body(detail), wheel = rolling(detail), spun = blur(detail), front = p => !/^(REAR|ROOF|FLARE_.R)/.test(p.name), out = [];
  for (const [name, set] of [['KIT_FRONT', all.filter(front)], ['KIT_REAR', all.filter(p => !front(p))]]) M.split(set).forEach((parts, i) => out.push({ part: name + (i ? '_' + (i + 1) : ''), parent: 'body', parts }));
  for (const c of CORNERS) for (const slot of ['WHEEL_' + c, 'TIRE_' + c, `WHEEL_${c}_BLUR`]) out.push({ part: slot, parent: 'wheel_' + c, slot, parts: (slot.endsWith('BLUR') ? spun : wheel).filter(p => p.slot === slot), skin: slot.startsWith('TIRE') ? p => wheels.tyreSkin(p, stance, 'rigid') : null });
  return out;
}
function write() {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const nodes = new Map(); let next = 30; // stock ids run from 0 to 29
  for (const [detail, lod] of LODS) for (const m of meshes(detail)) {
    const name = `DRIFT_F40_${m.part}_${lod}`, file = name + '.meb', data = M.write(m.parts, { name, skin: m.skin }); fs.writeFileSync(path.join(OUT, file), data);
    const back = M.parse(fs.readFileSync(path.join(OUT, file))), offset = m.slot ? centre(m.slot.split('_')[1]) : [0, 0, 0]; if (back.name !== name) throw new Error(`${file} does not read back`);
    if (!nodes.has(m.part)) nodes.set(m.part, { part: 'DRIFT_F40_' + m.part, parent: m.parent, replaces: m.slot ? `FERRARI_F40LM_${m.slot}_LOD0` : null, matrix: { id: m.slot ? STOCK[m.slot] : next++, offset, orientation: [0, 0, 0, 1], scale: 1, parent: 0 }, files: [] });
    nodes.get(m.part).files.push({ lod, file, vertices: back.vertexCount, triangles: back.materials.reduce((a, t) => a + t.indices.length / 3, 0), material: back.materials.map(t => t.path), bounds: { min: round(back.box.slice(0, 3)), max: round(back.box.slice(3)), centre: round(back.sphere.slice(0, 3)), radius: round(back.sphere.slice(3))[0] }, holds: m.parts.map(p => p.name) });
  }
  const list = [...nodes.values()]; for (const n of list) if (n.files.length !== LODS.length) throw new Error(`${n.part} has no far version`);
  const text = JSON.stringify({ note: 'Written by build-kit.js, do not edit. One entry is one LOD node for ferrari_f40_lm.vhf, see README.md. Bounds are in the space of the node: car space for the body, wheel centre for wheels.', source: 'build/kit/f40', folder: 'vehicles\\Ferrari_F40_LM\\', nodes: list }, null, 1).replace(/\[\s+(-?[\d.e-]+,?\s+)+\]/g, s => s.replace(/\s+/g, ' '));
  fs.writeFileSync(path.join(__dirname, 'parts.json'), text + '\n');
  for (const n of list) for (const f of n.files) console.log(f.file.padEnd(34), String(f.vertices).padStart(6), 'vertices', String(f.triangles).padStart(6), 'triangles', f.material.length, 'materials');
  return list;
}
// ---- fit ---------------------------------------------------------------------------------------------------------
// Steering about the wheel centre must leave 5 mm everywhere. With the stock ball joints the fender's foot, which lies under the stock
// body skin (x below 0.75), may be touched at full lock and full bump; anything further out may not.
function fit() {
  const { gaps, joints } = require('./check.js'); let bad = 0;
  for (const [detail] of LODS) {
    for (const g of gaps(detail).filter(g => g.gap < 0.02)) { const hidden = g.model === 'kingpin' && g.at[0] < 0.75, wrong = g.gap < (g.model === 'kingpin' ? 0 : 0.005) && !hidden; if (wrong) bad++; console.log(wrong ? 'TOUCHES' : hidden && g.gap < 0 ? 'hidden ' : 'ok     ', detail.padEnd(5), `${g.axle}, ${g.model}`.padEnd(15), g.part.padEnd(18), (g.gap * 1000).toFixed(1).padStart(6), 'mm at steer', g.deg, 'travel', g.travel, 'point', g.at.join(' ')); }
    const cut = joints(detail), rivets = cut.filter(j => /_METAL/.test(j.parts)); bad += rivets.length; console.log(`${detail}: ${cut.length} joints between panels of different modules, ${rivets.length} with a rivet in the way`, rivets.map(j => j.parts).join('; '));
  }
  if (bad) throw new Error(`${bad} parts do not fit`);
}

module.exports = { ROOT, OUT, stance, body, rolling, blur, centre, scene, draw, meshes, write, fit, VIEWS, COLOURS, standIn, hullPoints };
if (isMainThread && require.main === module) (async () => {
  const has = a => process.argv.includes(a);
  if (!has('--render')) { fit(); write(); }
  if (!has('--no-render')) { await draw(Object.entries(VIEWS).map(([n, view]) => ({ file: path.join(PREVIEW, `final-${n}.png`), view }))); console.log('pictures in', PREVIEW); }
})().catch(e => { console.error(e.message); process.exitCode = 1; });
