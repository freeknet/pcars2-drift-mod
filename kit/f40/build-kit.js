// Puts the F40 widebody together: checks the parts against each other, writes build/kit/f40/*.meb and kit/f40/parts.json,
// and renders kit/f40/preview/final-*.png. See kit/f40/README.md.
//   node kit/f40/build-kit.js              everything
//   node kit/f40/build-kit.js --no-render  meshes and parts.json only
//   node kit/f40/build-kit.js --render     renders only
//   node kit/f40/build-kit.js --menu       cars/Drift_F40/menu.png only: the plain red car for the menu (see docs/menu-assets.md)
'use strict';
const fs = require('fs'), path = require('path'), { Worker, isMainThread, workerData } = require('worker_threads');
const ROOT = path.join(__dirname, '..', '..'), OUT = path.join(ROOT, 'build', 'kit', 'f40'), PREVIEW = path.join(__dirname, 'preview');
const stance = require('./stance.json'), wheels = require('./parts/wheels.js'), M = require('../../tools/mesh.js'), { render } = require('../../tools/render.js'), { shade } = require('../shade.js');
const BODY = ['front', 'skirts', 'flares', 'rear', 'roof', 'wing'], CORNERS = ['LF', 'RF', 'LR', 'RR'];

const centre = id => { const w = id[1] === 'F' ? stance.front : stance.rear; return [id[0] === 'L' ? w.centreX : -w.centreX, w.y, w.z]; };
const { place } = require('./livery/place.js'); // where each painted part lies on the livery sheet
const body = detail => BODY.flatMap(n => require(`./parts/${n}.js`).build({ stance, detail })).map(place);
const rolling = detail => wheels.build({ stance, detail }), blur = detail => wheels.buildBlur({ stance, detail });

// ---- preview -----------------------------------------------------------------------------------------------------
// The car under the kit is standin.js, our own rough drawing of an F40 LM, not the game's model.
// turn: the car is turned round under the fixed light, so that its tail is lit.
const VIEWS = {
  front34: { eye: [4.35, 1.55, -5.4], target: [0.05, 0.5, -0.25], fov: 27 },
  rear34: { eye: [-4.2, 1.75, 5.7], target: [-0.05, 0.62, 0.3], fov: 27, turn: true },
  side: { eye: [10, 0.95, 0], target: [0, 0.66, 0], fov: 17.5 },
  front: { eye: [0, 0.85, -9], target: [0, 0.68, 0], fov: 15.5 },
  top: { eye: [0.01, 11, -0.04], target: [0, 0, -0.04], fov: 15.5 * 1.35 },
  low: { eye: [2.45, 0.30, -4.35], target: [0.02, 0.56, -0.70], fov: 33.5 },
  behind: { eye: [0, 0.75, 9], target: [0, 0.74, 0], fov: 15.5, turn: true }, // straight behind, where the wide rear tyres show
};
// Colours close to what the stock materials in materials.json give: gold wheel centres, polished lips, mid-grey metal.
const COLOURS = { paint: [196, 20, 24], carbon: [50, 53, 60], plastic: [24, 24, 26], rim: [190, 150, 30], polish: [205, 208, 213], metal: [112, 114, 119], glow: [120, 44, 26] };

function turned(p, deg) { // steer a wheel part about the upright axis through its centre
  const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180), rot = a => { const o = a.slice(); for (let i = 0; i < o.length; i += 3) { o[i] = a[i] * c + a[i + 2] * s; o[i + 2] = -a[i] * s + a[i + 2] * c; } return o; };
  return { ...p, positions: rot(p.positions), normals: rot(p.normals) };
}
const shine = p => ({ ...p, material: p.finish === 'polish' ? 'polish' : p.look || p.material }); // picture colour: lips and exhaust pipes are polished
const scene = ({ detail = 'near', steer = 0, hull = true, only } = {}) => [...(hull ? require('./standin.js').build() : []), ...(only ? only.flatMap(n => require(`./parts/${n}.js`).build({ stance, detail })) : body(detail)).map(shine), ...rolling(detail).map(shine).map(p => ({ ...(p.parent.endsWith('F') && steer ? turned(p, steer) : p), offset: centre(p.parent.slice(6)) }))];
// Floor for the pictures: the car's shadow along the light of tools/render.js and a darker patch under the car, both blurred, fading into the background far out.
function floor(parts, { eye, target, fov }) {
  const S = 0.025, NX = 256, NZ = 328, X0 = -NX * S / 2, Z0 = -NZ * S / 2, mask = () => new Float32Array(NX * NZ), sun = mask(), under = mask(), colours = {}, out = new Map();
  const cast = (m, drift, T) => { // fill the triangle's shadow; drift = how far it moves per metre of height
    const q = T.map(([x, y, z]) => [(x - drift[0] * y - X0) / S, (z - drift[1] * y - Z0) / S]), [a, b, c] = q, A = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    for (const [u, v] of q) m[(v | 0) * NX + (u | 0)] = 1; if (Math.abs(A) < 0.2) return;
    for (let v = Math.floor(Math.min(a[1], b[1], c[1])); v <= Math.max(a[1], b[1], c[1]); v++) for (let u = Math.floor(Math.min(a[0], b[0], c[0])); u <= Math.max(a[0], b[0], c[0]); u++) { const x = u + 0.5, y = v + 0.5, e = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / A, f = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / A; if (e >= 0 && f >= 0 && e + f <= 1) m[v * NX + u] = 1; }
  };
  for (const { positions: p, indices, offset: o = [0, 0, 0] } of parts) for (let t = 0; t < indices.length; t += 3) { const T = [0, 1, 2].map(k => [0, 1, 2].map(j => p[3 * indices[t + k] + j] + o[j])); cast(sun, [0.5 / 0.9, -0.45 / 0.9], T); if (T[0][1] < 0.45) cast(under, [0, 0], T); }
  const blur = (m, r, times) => { for (let k = 0; k < 2 * times; k++) { const n = mask(), d = k % 2 ? NX : 1; for (let i = 0; i < m.length; i++) { let s = 0; for (let j = -r; j <= r; j++) s += m[i + j * d] || 0; n[i] = s / (2 * r + 1); } m = n; } return m; };
  const soft = blur(sun, 3, 2), dark = blur(under, 4, 3), quad = (name, colour, x, z, s) => {
    if (!out.has(name)) { out.set(name, { name, material: name, positions: [], normals: [], indices: [] }); colours[name] = colour; } const p = out.get(name), n = p.positions.length / 3;
    p.positions.push(x, 0, z, x, 0, z + s, x + s, 0, z + s, x + s, 0, z); p.normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0); p.indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const grey = k => [150 * k, 152 * k, 156 * k], drop = (eye[1] - target[1]) / Math.hypot(eye[0] - target[0], eye[2] - target[2]), sky = Math.max(0, 0.5 - (drop - eye[1] / 60) / 2 / Math.tan(fov * Math.PI / 360)); // where the horizon lies, 0 to 1 down the picture
  const far = [205, 212, 222].map(c => (c - 60 * sky) / 0.88);
  for (let v = 0; v < NZ; v++) for (let u = 0; u < NX; u++) { const i = v * NX + u, k = Math.round(90 * (1 - 0.42 * soft[i]) * (1 - 0.62 * dark[i])); quad('floor' + k, grey(k / 90), X0 + u * S, Z0 + v * S, S); }
  for (const [s, from, to] of [[0.5, 0, 10], [2.5, 10, 60]]) for (let x = -to; x < to; x += s) for (let z = -to; z < to; z += s) {
    const cx = Math.abs(x + s / 2), cz = Math.abs(z + s / 2); if (from ? cx < from && cz < from : cx < NX * S / 2 && cz < NZ * S / 2) continue;
    const t = Math.min(1, Math.max(0, (Math.hypot(cx, cz) - 5) / 30)), k = Math.round(40 * t * (2 - t)); quad('haze' + k, grey(1).map((c, i) => c + (far[i] - c) * k / 40), x, z, s);
  }
  return { parts: [...out.values()], colours };
}
// jobs: [{ file, view, scene }]; each worker draws one picture
const draw = jobs => Promise.all(jobs.map(job => new Promise((ok, bad) => new Worker(__filename, { workerData: { kitRender: job } }).on('error', bad).on('exit', ok))));
if (!isMainThread && workerData && workerData.kitRender) {
  const { file, view: { turn, ...view }, scene: s } = workerData.kitRender, round = a => a.map((v, i) => i % 3 === 1 ? v : -v), half = p => ({ ...p, positions: round(p.positions), normals: round(p.normals), offset: p.offset && round(p.offset) });
  const car = turn ? scene(s).map(half) : scene(s); if (turn) { view.eye = round(view.eye); view.target = round(view.target); }
  const under = floor(car, view); render([...under.parts, ...car], { width: 1600, height: 900, ground: false, colours: { ...require('./standin.js').COLOURS, ...COLOURS, ...under.colours }, ...view, file });
}

// ---- meshes ------------------------------------------------------------------------------------------------------
// Everything is called DRIFT_F40_..., because a file in a stock archive wins over a loose file of the same name.
// The game finds wheel meshes by the pieces _WHEEL_LF_LOD, _TIRE_LF and _WHEEL_LF_BLUR in their names, so those stay.
const LODS = [['near', 'LODA'], ['far', 'LODB']], round = a => Array.from(a, v => +v.toFixed(6));
const STOCK = { WHEEL_LF: 4, TIRE_LF: 5, TIRE_LR: 6, WHEEL_LR: 11, WHEEL_LF_BLUR: 14, WHEEL_LR_BLUR: 15, TIRE_RF: 17, TIRE_RR: 18, WHEEL_RF_BLUR: 19, WHEEL_RF: 20, WHEEL_RR_BLUR: 21, WHEEL_RR: 22 }; // matrix ids in ferrari_f40_lm.vhf
// Sky shade in the vertex colour (kit/shade.js). The game's F40 has it, so white kit parts looked brighter than the body they sit on. The stand-in
// is the body here: only its outer side blocks, because our edges reach under the skin. 241 is what the stock F40 LM has on its open roof.
// This replaces the finer shade that some parts bring along (bake() in rear.js): that one knew only the kit itself and left open sides at 255.
const FULL = 241, shaded = detail => shade(body(detail), { skin: require('./standin.js').build(), blockers: rolling(detail), centre, full: FULL, note: s => console.log(`${detail}: ${s}`) });
function meshes(detail) { // [{ part, parent, slot, parts, skin }]
  const all = shaded(detail), wheel = rolling(detail), spun = blur(detail), group = p => /^REAR/.test(p.name) ? 'KIT_REAR' : /^FLARE/.test(p.name) ? 'KIT_FLARES' : 'KIT_FRONT', out = []; // front, sills and roof in one mesh, tail and wing in one, the four fenders in one: each stays below 57,000 vertices
  for (const name of ['KIT_FRONT', 'KIT_REAR', 'KIT_FLARES']) M.split(all.filter(p => group(p) === name)).forEach((parts, i) => out.push({ part: name + (i ? '_' + (i + 1) : ''), parent: 'body', parts }));
  for (const c of CORNERS) for (const slot of ['WHEEL_' + c, 'TIRE_' + c, `WHEEL_${c}_BLUR`]) out.push({ part: slot, parent: 'wheel_' + c, slot, parts: (slot.endsWith('BLUR') ? spun : wheel).filter(p => p.slot === slot), skin: slot.startsWith('TIRE') ? p => wheels.tyreSkin(p, stance, 'rigid') : null });
  return out;
}
function write() {
  const levels = LODS.map(([detail, lod]) => [lod, meshes(detail)]); // first the slow part: the last good build stays until this one is ready
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const nodes = new Map(); let next = 30; // stock ids run from 0 to 29
  for (const [lod, list] of levels) for (const m of list) {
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
// Steering about the wheel centre must leave 5 mm everywhere, steering about the stock ball joints 2 mm. No rivet may sit half inside another panel.
function fit() {
  const { gaps, joints } = require('./check.js'); let bad = 0;
  for (const [detail] of LODS) {
    for (const g of gaps(detail).filter(g => g.gap < 0.02)) { const wrong = g.gap < (g.model === 'kingpin' ? 0.002 : 0.005); if (wrong) bad++; console.log(wrong ? 'TOO NEAR' : 'ok      ', detail.padEnd(5), `${g.axle}, ${g.model}`.padEnd(15), g.part.padEnd(18), (g.gap * 1000).toFixed(1).padStart(6), 'mm at steer', g.deg, 'travel', g.travel, 'point', g.at.join(' ')); }
    const cut = joints(detail), rivets = cut.filter(j => /_METAL|_HARDWARE|_FASTENERS/.test(j.parts)); bad += rivets.length; console.log(`${detail}: ${cut.length} joints between panels of different modules, ${rivets.length} with a rivet in the way`, rivets.map(j => j.parts).join('; '));
  }
  if (bad) throw new Error(`${bad} parts do not fit`);
}

module.exports = { ROOT, OUT, stance, body, shaded, rolling, blur, centre, scene, draw, meshes, write, fit, VIEWS, COLOURS };
if (isMainThread && require.main === module) (async () => {
  const has = a => process.argv.includes(a);
  if (has('--menu')) { // same camera as the game's menu pictures, opened up so that our wing has free space round it; no floor, no shadow
    const file = path.join(ROOT, 'cars', 'Drift_F40', 'menu.png'), { COLOURS: base, MENU_VIEW } = require('./standin.js'); fs.mkdirSync(path.dirname(file), { recursive: true });
    render(scene(), { ...MENU_VIEW, fov: 23, width: 2080, height: 800, ground: false, colours: { ...base, ...COLOURS }, file }); return console.log(file);
  }
  if (!has('--render')) { fit(); write(); }
  if (!has('--no-render')) { await draw(Object.entries(VIEWS).map(([n, view]) => ({ file: path.join(PREVIEW, `final-${n}.png`), view }))); console.log('pictures in', PREVIEW); }
})().catch(e => { console.error(e.message); process.exitCode = 1; });
