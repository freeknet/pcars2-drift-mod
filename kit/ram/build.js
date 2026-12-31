// Builds a RAM truck of the kit and draws previews. Which truck: the first word, a file in trucks/ (without it: Drift_Ram3500).
//   node --no-warnings --experimental-ffi kit/ram/build.js [Drift_Ram3500] [--mesh-only] [--out <folder>]    the kit, into build/kit/<id>
//   ... --view front,side [--quick] [--detail near|mid|far] [--only skin,cummins] [--out <folder>]           pictures, into build/ram/<id>
//   ... --check [--detail near]    counts triangles, looks for turned faces and missing names, writes nothing
//   more for pictures: --size 1600x900   --lit (lamps on)   --bare (no glass)   --clay (grey paint)   --eye x,y,z --target x,y,z --angle n (free view "free")   --steer 48 (front wheels to the left, minus is right)
// The modules stand in MODULES below. One that is missing or throws is named in one line and left out, so everybody can work before
// the others are ready. Interface and measures: SPEC.md and truck.js.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createBuilder } = require('../delorean/build-body');
const { picture } = require('../delorean/studio');
const { MAKE, FILES } = require('../delorean/textures/make-textures');
const S = require('../delorean/textures/shapes');
const { dds, half } = require('../../tools/livery');
const { png } = require('../../tools/render');
const DDS = require('../f40/wheel-material/dds');
const plain = require('../boss/plain');
const TRUCK = require('./truck');
const { turn, add } = S;
const root = path.resolve(__dirname, '../..');
const own = name => path.join(__dirname, name);

const MODULES = ['skin', 'trim', 'nose', 'bed', 'chassis', 'cummins', 'cabin', 'wheels'];

// Eye, target and opening angle across the picture. The body stands at stock height, so the road is at y = drop.
const viewsOf = t => {
  const d = t.dims, m = (d.nose + d.bumperRear) / 2, L = d.bumperRear - d.nose, near = d.front;
  return {
    front: [[5.6, 1.75, d.nose - 4.6], [0, .98, m - .9], 40], rear: [[-5.4, 1.95, d.bumperRear + 4.6], [0, 1.0, m + .9], 40],
    side: [[16, 1.15, m], [0, 1.08, m], 2 * Math.atan(L * .56 / 16) * 180 / Math.PI], profile: [[-16, 1.15, m], [0, 1.08, m], 2 * Math.atan(L * .56 / 16) * 180 / Math.PI],
    nose: [[1.7, 1.55, d.nose - 2.6], [0, .95, d.nose + .5], 46], face: [[0, 1.15, d.nose - 8], [0, 1.05, d.nose], 18.5], back: [[0, 1.4, d.bumperRear + 8], [0, 1.05, d.bumperRear], 18.5],
    tail: [[1.9, 1.7, d.bumperRear + 2.6], [0, 1.0, d.tail - .4], 46], lamp: [[2.1, 1.35, d.nose - 1.2], [.82, 1.02, d.nose + .3], 28],
    engine: [[-1.9, 2.5, near - 1.6], [-.05, 1.25, near - .25], 40], engineleft: [[1.8, 2.4, near - 1.3], [0, 1.25, near - .2], 40], bay: [[0, 3.1, near - .9], [0, 1.2, near - .15], 40],
    bed: [[-2.6, 3.0, d.tail + 1.2], [0, 1.2, (d.bedFront + d.tail) / 2], 58], stacks: [[2.6, 2.6, d.bedFront + 2.4], [0, 1.7, d.bedFront + .3], 44],
    wheel: [[3.0, .75, near - .7], [.95, .57, near], 38], wheelrear: [[3.4, .8, d.rear + 1.2], [1.05, .57, d.rear], 38], under: [[2.6, .25, .4], [0, .6, .2], 80],
    // The pod, wheel and dash in driver-view.png give a level view at the
    // eye in the cockpit file, with a focal length of about 1150 px at 1600.
    driver: [[.461, 1.536, -.278], [.461, 1.536, -1.278], 69.65],
    cabin: [[.461, 1.536, -.278], [.10, 1.18, -1.1], 84], dash: [[-.1, 1.55, -.05], [.12, 1.18, -1.05], 78], seats: [[-.25, 1.62, -.95], [0, 1.05, .1], 100], gauges: [[.462, 1.56, -.46], [.462, 1.452, -1.13], 40],
    upper: [[5.0, 6.2, -5.2], [0, .9, m], 50], top: Object.assign([[0, 16, m + .01], [0, 0, m], 14], { width: 620, height: 1400 }), left: [[5.6, 1.9, d.bumperRear + 4.4], [0, 1.0, m + .9], 40], right: [[-5.6, 1.75, d.nose - 4.6], [0, .98, m - .9], 40],
    low: [[3.6, .55, d.nose - 3.2], [0, 1.0, near + .3], 50], menu: [[5.3, 2.35, d.nose - 5.0], [0, .95, m - .35], 41]
  };
};
const PLAIN = { cabin: plain.interior, wheels: plain.wheels };

// ---- the modules, and plain stand-ins for those that are not there yet ----
const said = new Set();
const say = line => { if (!said.has(line)) { said.add(line); console.log(line); } };
const why = e => String(e && e.message || e).split('\n')[0];
function find(name) { // the module itself, whatever way it is exported: a function that makes it, or the thing itself
  const file = own(name + '.js');
  if (!fs.existsSync(file)) { say(`  ${name}.js is not there yet: stand-in`); return null; }
  try {
    const m = require(file);
    return m;
  } catch (e) { say(`  ${name}.js does not load: ${why(e)}: stand-in`); return null; }
}
function moduleOf(name, truck) { // a module is a function that takes the truck and gives { build, ... }
  const m = find(name), stand = PLAIN[name] || { build: () => [] }, spare = { name, ...stand };
  if (!m) return spare;
  let made;
  try { made = typeof m === 'function' ? m(truck) : m; } catch (e) { say(`  ${name}.js does not start: ${why(e)}: left out`); return spare; }
  if (typeof made?.build !== 'function') { say(`  ${name}.js has no build(): left out`); return spare; }
  const safe = { name, ...made };
  for (const f of ['build', 'buildBlur', 'buildBrakes']) {
    const real = made[f] || stand[f];
    if (!real) continue;
    if (!made[f]) say(`  ${name}.js has no ${f}(): stand-in for that`);
    safe[f] = o => {
      try { return real.call(made, o) || []; } catch (e) { say(`  ${name}.js, ${f}: ${why(e)}: left out`); if (process.argv.includes('--trace')) console.log(e.stack); broken.add(name); return stand[f] ? stand[f](o) : []; }
    };
  }
  if (stand.tyreSkin && !made.tyreSkin) safe.tyreSkin = stand.tyreSkin;
  return safe;
}
const broken = new Set();

// ---- pictures: colours per module, each with a plain stand-in ----
const N = 1024;
const flat = c => { const px = Buffer.alloc(N * N * 4); px.fill(Buffer.from(c)); return { w: N, h: N, px }; };
function drawn(truck) {
  const all = { parts: null, wheel: null, tyre: null, paint: null };
  const paint = find('paint')?.(truck), wheels = find('wheels')?.(truck);
  const take = (name, f) => { try { const im = f && f(); if (im) return im; } catch (e) { say(`  ${name}: ${why(e)}: stand-in`); broken.add(name); } return null; };
  all.paint = take('paint.js, texture', paint?.texture) || { diff: flat([...truck.colours.body, 255]), spec: flat([62, 63, 66, 235]) };
  all.parts = take('paint.js, parts', paint?.parts) || MAKE.parts(); // our own parts sheet, if the painter makes one
  const t = take('wheels.js, textures', wheels?.textures) || {};
  all.wheel = t.wheel || MAKE.wheel(); all.tyre = t.tyre || MAKE.tyre();
  return all;
}
// Drawing takes seconds, so the finished sheets are kept until one of their sources changes.
function sheets({ truck, folder: HOME }) {
  const files = [...fs.readdirSync(__dirname).filter(f => /\.js$/.test(f) && ['paint.js', 'wheels.js', 'truck.js'].includes(f)).map(own), ...['make-textures.js', 'sheet.js', 'prop-art.js'].map(f => path.join(root, 'kit/delorean/textures', f)), __filename, own('trucks/' + truck.id + '.json')];
  const key = files.map(f => Math.round(fs.statSync(f).mtimeMs) % 1e9).reduce((h, v) => (h * 31 + v) % 4294967291, 7).toString(36), folder = path.join(HOME, 'cache'), file = path.join(folder, key + '.bin');
  if (fs.existsSync(file)) {
    const b = fs.readFileSync(file), size = b.readUInt32LE(0), index = JSON.parse(b.toString('utf8', 4, 4 + size)), out = {};
    for (const [sheet, name, w, h, at] of index) (out[sheet] ||= {})[name] = { w, h, px: b.subarray(4 + size + at, 4 + size + at + w * h * 4) };
    return out;
  }
  const all = drawn(truck), index = [], data = []; let at = 0;
  for (const [sheet, list] of Object.entries(all)) for (const [name, im] of Object.entries(list)) { index.push([sheet, name, im.w, im.h, at]); data.push(im.px); at += im.px.length; }
  if (broken.size) return all; // a half drawn sheet is not worth keeping
  const text = Buffer.from(JSON.stringify(index)), size = Buffer.alloc(4), temp = file + '.' + process.pid; size.writeUInt32LE(text.length);
  fs.mkdirSync(folder, { recursive: true });
  try {
    fs.writeFileSync(temp, Buffer.concat([size, text, ...data])); fs.renameSync(temp, file);
    for (const f of fs.readdirSync(folder)) if (f !== key + '.bin' && Date.now() - fs.statSync(path.join(folder, f)).mtimeMs > 600000) fs.rmSync(path.join(folder, f), { force: true });
  } catch { fs.rmSync(temp, { force: true }); } // another helper keeps the same file open: nothing is lost
  return all;
}

// ---- the car ----
// The donor's steering wheel: its matrix in the .vhf of the cockpit. The driver's hands are there.
const STEERING = { at: [.46191, 1.281553, -.71521], tilt: -20.71 };
function car(id = 'Drift_Ram3500') {
  const truck = TRUCK.load(id), d = truck.dims, HOME = path.join(root, 'build', 'ram', id), PREFIX = truck.prefix, picturesDir = path.join(HOME, 'textures');
  // The wheels are drawn where they stand in a body at stock height. write() below hands them to the game at the height of the road.
  const up = w => ({ ...w, y: w.y + truck.drop }), stance = { front: up(truck.stance.front), rear: up(truck.stance.rear) };
  const table = JSON.parse(fs.readFileSync(own('materials.json'), 'utf8').replaceAll('"@', '"' + PREFIX)); table.liveries = [{ name: truck.colours.name }];
  // Behind the dashboard and under the carpet the builder closes the cabin with black sheets. Their places fit this cab.
  const LINED = { side: .80, low: .80, high: 1.40, from: d.door + .02, to: d.cabRear - .06, floor: { x: .86, y: d.floor - .02, from: d.cowl + .10, to: d.cabRear - .05 }, wall: { x: .86, y: 1.36, z: d.cowl + .10 } };
  const source = MODULES.map(name => moduleOf(name, truck));
  const builder = createBuilder({ prefix: PREFIX.toUpperCase(), table, stance, source, picturesDir, sky: true, steering: STEERING, lined: LINED });
  return { id, truck, folder: HOME, prefix: PREFIX, picturesDir, builder, stance, table };
}
// The car file knows the wheels at the height of the road (y = tyre radius), so the matrices of wheels, tyres and discs go down by the drop.
function write(c, out) {
  c.builder.write(out); const file = path.join(out, 'parts.json'), info = JSON.parse(fs.readFileSync(file, 'utf8')); let n = 0;
  for (const p of info.nodes) if (/^(WHEEL|TIRE|DISC)_/.test(p.slot || '')) { p.offset[1] = +(p.offset[1] - c.truck.drop).toFixed(6); n++; }
  info.exhausts = info.exhausts.map(t => t.length === 3 ? [...t, 0, .05, .025] : t); // the stacks blow upwards and a little back
  if (n < 12) throw new Error('parts.json: only ' + n + ' wheel nodes found, the drop would be wrong');
  fs.writeFileSync(file, JSON.stringify(info, null, 1).replace(/\[\s+(-?[\d.e-]+,?\s+)+\]/g, s => s.replace(/\s+/g, ' ')) + '\n');
}

function pictures(c) {
  const images = sheets(c), save = (file, data) => fs.writeFileSync(path.join(c.picturesDir, c.prefix + file + '.dds'), data);
  fs.mkdirSync(c.picturesDir, { recursive: true });
  const { diff, spec } = images.paint;
  save('paint', dds({ ...diff, d: diff.px }, { mips: Math.log2(diff.w) + 1 }));
  save('paint_spec', dds(half({ ...spec, d: spec.px }, false), { mips: Math.log2(spec.w), dxt5: true, light: false }));
  for (const [sheet, files] of Object.entries(FILES)) for (const [key, [suffix, format, from]] of Object.entries(files)) save(sheet + '_' + suffix, DDS.write(images[sheet][key], format, { from }));
}

// The game turns a front wheel about the ball joints of the donor's axle, and these stand this far inside the middle of the tyre. So a
// steered wheel also moves to and fro in its arch, 4 cm at full lock.
const AXIS = .06;
// The pieces of one level the way the picture maker wants them: wheels at their places, the steering wheel on its axle.
function shown(c, detail, only) {
  const lean = turn('x', STEERING.tilt);
  const transform = (points, f) => { const out = []; for (let i = 0; i < points.length; i += 3) out.push(...f(points.slice(i, i + 3))); return out; };
  return c.builder.pieces(c.builder.modules(false), detail).filter(p => !p.blur && (!only || only.split(',').includes(p.module))).map(p => {
    const corner = p.parent.match(/^wheel_(..)/);
    if (p.at) { const tip = turn('x', p.tilt || 0); return { ...p, positions: transform(p.positions, q => add(tip(q), p.at)), normals: transform(p.normals, tip) }; } // a needle or the gear lever
    if (p.node === 'STEERINGWHEEL') return { ...p, positions: transform(p.positions, q => add(lean(q), STEERING.at)), normals: transform(p.normals, lean) };
    const lamp = ['reverse', 'brake'].includes(p.lamp) ? 'none' : p.lamp; // a daylight view has no reversing or brake lights
    return { ...p, lamp, clear: p.material === 'glass' && p.colour !== 'glass_black', material: p.colour === 'glass_black' ? 'glass_black' : p.material, offset: corner ? c.builder.centre(corner[1]) : [0, 0, 0] };
  });
}
function preview(c, requested, { detail = 'near', quick = false, out, only, size, lit = false, bare = false, clay = false, free, steer } = {}) {
  const parts = shown(c, detail, only).filter(p => !bare || !/^glass/.test(p.material)), all = { ...viewsOf(c.truck), ...(free ? { free } : {}) }, tex = {};
  for (const [key, map] of Object.entries(sheets(c))) tex[key] = Object.fromEntries(Object.entries(map).map(([k, im]) => [k, { w: im.w, h: im.h, n: 4, d: im.px }]));
  for (const name of requested) {
    const look = all[name];
    if (!look) { console.log(`  no view ${name}. There are: ${Object.keys(all).join(' ')}`); continue; }
    const [eye, target, angle] = look, menu = name === 'menu';
    let [width, height] = size || (look.width ? [look.width, look.height] : menu ? [1200, 750] : quick ? [1000, 562] : [1600, 900]);
    // --steer shows what the game does. A camera with a steered wheel comes from a photo, where the middle of the wheel was measured, so there it turns about that.
    const deg = steer ?? (look.steer ? -look.steer : 0), swing = turn('y', -deg), arm = steer === undefined ? 0 : AXIS;
    const now = !deg ? parts : parts.map(p => { const m = p.parent.match(/^wheel_(L|R)F/); if (!m) return p; const by = m[1] === 'L' ? arm : -arm, spin = (list, d) => { const out = []; for (let i = 0; i < list.length; i += 3) { const q = swing([list[i] + d, list[i + 1], list[i + 2]]); out.push(q[0] - d, q[1], q[2]); } return out; }; return { ...p, positions: spin(p.positions, by), normals: spin(p.normals, 0) }; });
    const im = picture(now, tex, { eye, target, angle, roll: look.roll || 0, menu, clay, lit, width, height, quick, ss: quick ? 1 : 2 });
    const dir = out || (menu ? path.join(root, 'cars', c.id) : c.folder), file = path.join(dir, name + '.png');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, png(im.w, im.h, im.rgb));
    console.log(path.relative(root, file));
  }
}

// ---- counting and simple checks, because our renderer hides holes and turned faces ----
function check(c, details) {
  const LIMIT = { near: 640000, mid: 240000, far: 70000 }; let bad = 0;
  const note = s => { bad++; if (bad < 60) console.log('  ' + s); };
  const names = {};
  for (const detail of details) {
    const parts = c.builder.pieces(c.builder.modules(false), detail), by = {}; let sum = 0;
    names[detail] = new Set(parts.map(p => p.node + ' ' + p.name));
    for (const p of parts) {
      const n = p.indices.length / 3; sum += p.blur ? 0 : n; by[p.module] = (by[p.module] || 0) + (p.blur ? 0 : n);
      let turned = 0, small = 0, broken = 0; const P = p.positions, M = p.normals;
      for (const v of P) if (!Number.isFinite(v)) broken++;
      for (const v of p.uvs) if (!Number.isFinite(v)) broken++;
      for (let i = 0; i < p.indices.length; i += 3) {
        const [a, b, d] = [0, 1, 2].map(k => 3 * p.indices[i + k]), at = k => [P[k], P[k + 1], P[k + 2]], g = S.cross(S.sub(at(b), at(a)), S.sub(at(d), at(a))), l = S.len(g);
        if (l < 1e-10) { small++; continue; }
        if ((g[0] * (M[a] + M[b] + M[d]) + g[1] * (M[a + 1] + M[b + 1] + M[d + 1]) + g[2] * (M[a + 2] + M[b + 2] + M[d + 2])) / l < -.05) turned++;
      }
      if (broken) note(`${detail} ${p.name}: ${broken} numbers that are none`);
      if (turned) note(`${detail} ${p.name}: ${turned} faces look against their own normals`);
      if (small > n * .02 && small > 4) note(`${detail} ${p.name}: ${small} of ${n} triangles without any area`);
    }
    if (sum > LIMIT[detail]) note(`${detail}: ${sum} triangles, more than ${LIMIT[detail]}`);
    console.log(`${detail.padEnd(5)}${String(sum).padStart(8)} triangles   ${Object.entries(by).map(([k, v]) => `${k} ${v}`).join('   ')}`);
  }
  if (names.near) for (const d of details) for (const n of names[d]) if (d !== 'near' && !names.near.has(n)) note(`${d}: ${n} does not exist near by`);
  console.log(bad ? `${bad} things to look at` : 'nothing to complain about');
  return bad;
}

if (require.main === module) {
  const args = process.argv.slice(2), has = key => args.includes(key), get = (key, otherwise) => has(key) ? args[args.indexOf(key) + 1] : otherwise;
  const c = car(args[0] && !args[0].startsWith('--') ? args[0] : undefined), num = s => s.split(',').map(Number), out = get('--out') && path.resolve(get('--out'));
  if (has('--check')) check(c, get('--detail', 'near,mid,far').split(','));
  else if (has('--view') || has('--eye')) preview(c, get('--view', 'free').split(','), { detail: get('--detail', 'near'), quick: has('--quick'), out, only: get('--only'), lit: has('--lit'), bare: has('--bare'), steer: has('--steer') ? +get('--steer') : undefined, clay: has('--clay'), size: get('--size') && num(get('--size').replace('x', ',')), free: has('--eye') && [num(get('--eye')), num(get('--target', '0,1,0')), +get('--angle', 30)] });
  else {
    if (!has('--mesh-only')) pictures(c);
    write(c, out || path.join(root, 'build', 'kit', c.id.toLowerCase()));
  }
}
module.exports = { car, preview, write, viewsOf, check, STEERING };
