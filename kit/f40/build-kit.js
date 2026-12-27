// Puts the F40 widebody together: checks the parts against each other, writes build/kit/f40/*.meb and kit/f40/parts.json,
// and renders kit/f40/preview/final-*.png. See kit/f40/README.md.
//   node kit/f40/build-kit.js              everything
//   node kit/f40/build-kit.js --no-render  meshes and parts.json only
//   node kit/f40/build-kit.js --render     renders only
'use strict';
const fs = require('fs'), path = require('path'), { Worker, isMainThread, workerData } = require('worker_threads');
const ROOT = path.join(__dirname, '..', '..'), OUT = path.join(ROOT, 'build', 'kit', 'f40'), PREVIEW = path.join(__dirname, 'preview');
const stance = require('./stance.json'), wheels = require('./parts/wheels.js'), M = require('../../tools/mesh.js'), { render } = require('../../tools/render.js');
const BODY = ['front', 'skirts', 'flares', 'rear', 'roof', 'wing'], CORNERS = ['LF', 'RF', 'LR', 'RR'];

const centre = id => { const w = id[1] === 'F' ? stance.front : stance.rear; return [id[0] === 'L' ? w.centreX : -w.centreX, w.y, w.z]; };
const body = detail => BODY.flatMap(n => require(`./parts/${n}.js`).build({ stance, detail }));
const rolling = detail => wheels.build({ stance, detail }), blur = detail => wheels.buildBlur({ stance, detail });

// ---- preview -----------------------------------------------------------------------------------------------------
// The car under the kit is standin.js, our own rough drawing of an F40 LM, not the game's model.
const VIEWS = {
  front34: { eye: [4.35, 1.55, -5.4], target: [0.05, 0.5, -0.25], fov: 27 },
  rear34: { eye: [4.2, 1.75, 5.7], target: [0.05, 0.62, 0.3], fov: 27 },
  side: { eye: [10, 0.95, 0], target: [0, 0.66, 0], fov: 17.5 },
  front: { eye: [0, 0.85, -9], target: [0, 0.68, 0], fov: 15.5 },
  top: { eye: [0.01, 11, -0.04], target: [0, 0, -0.04], fov: 15.5 * 1.35 },
  low: { eye: [3.05, 0.34, -5.35], target: [0.12, 0.60, -0.35], fov: 29 },
};
// Colours close to what the stock materials in materials.json give: gold wheel centres, polished lips, mid-grey metal.
const COLOURS = { paint: [196, 20, 24], carbon: [50, 53, 60], plastic: [24, 24, 26], rim: [190, 150, 30], polish: [205, 208, 213], metal: [112, 114, 119], glow: [120, 44, 26] };

function turned(p, deg) { // steer a wheel part about the upright axis through its centre
  const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180), rot = a => { const o = a.slice(); for (let i = 0; i < o.length; i += 3) { o[i] = a[i] * c + a[i + 2] * s; o[i + 2] = -a[i] * s + a[i + 2] * c; } return o; };
  return { ...p, positions: rot(p.positions), normals: rot(p.normals) };
}
const scene = ({ detail = 'near', steer = 0, hull = true, only } = {}) => [...(hull ? require('./standin.js').build() : []), ...(only ? only.flatMap(n => require(`./parts/${n}.js`).build({ stance, detail })) : body(detail)), ...rolling(detail).map(p => ({ ...p, material: p.finish === 'polish' ? 'polish' : p.look || p.material })).map(p => ({ ...(p.parent.endsWith('F') && steer ? turned(p, steer) : p), offset: centre(p.parent.slice(6)) }))];
// jobs: [{ file, view, scene }]; each worker draws one picture
const draw = jobs => Promise.all(jobs.map(job => new Promise((ok, bad) => new Worker(__filename, { workerData: { kitRender: job } }).on('error', bad).on('exit', ok))));
if (!isMainThread && workerData && workerData.kitRender) { const { file, view, scene: s } = workerData.kitRender; render(scene(s), { width: 1600, height: 900, colours: { ...require('./standin.js').COLOURS, ...COLOURS }, ...view, file }); }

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

module.exports = { ROOT, OUT, stance, body, rolling, blur, centre, scene, draw, meshes, write, fit, VIEWS, COLOURS };
if (isMainThread && require.main === module) (async () => {
  const has = a => process.argv.includes(a);
  if (!has('--render')) { fit(); write(); }
  if (!has('--no-render')) { await draw(Object.entries(VIEWS).map(([n, view]) => ({ file: path.join(PREVIEW, `final-${n}.png`), view }))); console.log('pictures in', PREVIEW); }
})().catch(e => { console.error(e.message); process.exitCode = 1; });
