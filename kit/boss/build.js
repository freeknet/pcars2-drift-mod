// The green widebody 1970 Mustang (SPEC.md). Builds the kit and draws previews:
//   node --no-warnings --experimental-ffi kit/boss/build.js [--mesh-only] [--out <folder>]                 the kit, into build/kit/boss
//   ... --view front,photo [--quick] [--detail near|mid|far] [--only body,wheels] [--out <folder>]          pictures, into build/boss-car
//   ... --check [--detail near]    counts triangles, looks for holes, turned faces and missing names, writes nothing
//   more for pictures: --size 1600x900   --lit (lamps on)   --bare (no glass)   --clay (grey paint)   --eye x,y,z --target x,y,z --angle n (free view "free")   --steer 48 (front wheels to the left, minus is right)
// The modules are body.js, wheels.js, interior.js and paint.js in this folder. One that is missing or throws is named in one
// line and replaced by a plain stand-in, so everybody can work before the others are ready. Interface: NOTES.md.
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
const plain = require('./plain');
const { turn, add } = S;
const root = path.resolve(__dirname, '../..');
const HOME = path.join(root, 'build', 'boss-car');
const PREFIX = 'drift_boss427_';
const own = name => path.join(__dirname, name);

// Eye, target and opening angle across the picture. The car is 4.76 m long, z -2.33 to 2.44, and 1.245 m high.
const views = {
  front: [[5.0, 1.42, -6.8], [0, .60, -.10], 34],
  rear: [[-4.95, 1.45, 7.0], [0, .62, .12], 34],
  side: [[11.6, .72, .05], [0, .62, .05], 27.2],
  profile: [[-11.6, .72, .05], [0, .62, .05], 27.2],
  nose: [[.27, 1.15, -5.6], [0, .55, -2.0], 43],
  deck: [[-1.1, 2.3, 4.8], [0, .80, 1.75], 53],
  cabin: [[.361, 1.096, .342], [.10, .70, -.50], 84], // the eye is the game's own, see NOTES.md
  dash: [[-.35, 1.05, .30], [.02, .74, -.50], 82],
  wheel: [[2.3, .48, -1.75], [.84, .325, -1.379], 49],
  wheelrear: [[2.3, .48, 1.75], [.86, .345, 1.379], 49],
  seats: [[-.18, 1.06, -.32], [0, .73, .45], 103],
  upper: [[3.6, 4.6, -4.3], [0, .72, .05], 51],
  top: Object.assign([[0, 11.5, .06], [0, 0, .05], 13], { width: 620, height: 1240 }),
  face: [[0, .98, -8.6], [0, .60, -.3], 19.5],
  back: [[0, 1.45, 9.1], [0, .62, .2], 19.5],
  left: [[4.95, 1.45, 7.0], [0, .62, .12], 34],
  right: [[-5.0, 1.42, -6.8], [0, .60, -.10], 34],
  lamp: [[1.65, 1.05, -4.3], [.62, .60, -2.2], 30],
  tail: [[1.25, 1.0, 4.5], [.52, .66, 2.3], 30],
  chin: [[1.9, .42, -4.0], [.35, .30, -2.2], 38],
  art: [[4.9, 1.0, -3.0], [.88, .56, -.35], 30],
  pipes: [[2.6, .42, 2.2], [.80, .22, .50], 34],
  scoop: [[1.1, 1.75, -3.4], [0, .92, -1.3], 42],
  spoiler: [[-2.2, 1.55, 4.2], [0, .98, 2.1], 40],
  door: [[-1.0, 1.12, .30], [.46, .70, -.40], 78],
  driver: [[1.3, 1.15, .40], [.05, .66, -.50], 78],
  bucket: [[1.35, 1.14, -.50], [.35, .66, .35], 62],
  menu: [[4.45, 2.02, -6.75], [0, .62, .03], 38]
};
// The shape lead found where the photographer stood. The file holds eye, target, angle (across the picture, degrees), width, height,
// and roll if the picture hangs. Further cameras can lie next to them under a name of their own.
function cameras() {
  const file = own('camera.json');
  if (!fs.existsSync(file)) return {};
  const c = JSON.parse(fs.readFileSync(file, 'utf8')), out = {};
  const as = v => Object.assign([v.eye, v.target, v.angle], { width: v.width, height: v.height, roll: v.roll, steer: v.steer });
  if (c.eye) out.photo = as(c);
  for (const [name, v] of Object.entries(c)) if (v && v.eye) out[name] = as(v);
  return out;
}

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
function moduleOf(name, stand) {
  const m = find(name), spare = { name, ...stand };
  if (!m) return spare;
  let made;
  try { made = typeof m === 'function' ? m() : typeof m[name] === 'function' ? m[name]() : m; } catch (e) { say(`  ${name}.js does not start: ${why(e)}: stand-in`); return spare; }
  if (typeof made?.build !== 'function') { say(`  ${name}.js has no build(): stand-in`); return spare; }
  const safe = { name, ...made };
  for (const f of ['build', 'buildBlur', 'buildBrakes']) {
    const real = made[f] || stand[f];
    if (!real) continue;
    if (!made[f]) say(`  ${name}.js has no ${f}(): stand-in for that`);
    safe[f] = o => {
      try { return real.call(made, o) || []; } catch (e) { say(`  ${name}.js, ${f}: ${why(e)}: stand-in`); broken.add(name); return stand[f] ? stand[f](o) : []; }
    };
  }
  if (stand.tyreSkin && !made.tyreSkin) safe.tyreSkin = stand.tyreSkin;
  return safe;
}
const broken = new Set();

// ---- pictures: colours per module, each with a plain stand-in ----
const N = 1024;
const flat = c => { const px = Buffer.alloc(N * N * 4); px.fill(Buffer.from(c)); return { w: N, h: N, px }; };
function drawn() {
  const all = { parts: null, wheel: null, tyre: null, paint: null };
  const paint = find('paint'), wheels = find('wheels');
  const take = (name, f) => { try { const im = f && f(); if (im) return im; } catch (e) { say(`  ${name}: ${why(e)}: stand-in`); broken.add(name); } return null; };
  all.paint = take('paint.js, texture', paint?.texture) || { diff: flat([112, 145, 66, 255]), spec: flat([62, 63, 66, 196]) };
  all.parts = take('paint.js, parts', paint?.parts) || MAKE.parts(); // our own parts sheet, if the painter makes one
  const t = take('wheels.js, textures', wheels?.textures) || {};
  all.wheel = t.wheel || MAKE.wheel(); all.tyre = t.tyre || MAKE.tyre();
  return all;
}
// Drawing takes seconds, so the finished sheets are kept until one of their sources changes.
function sheets() {
  const files = [...fs.readdirSync(__dirname).filter(f => /\.js$/.test(f) && f !== 'build.js' && !/^(body|interior)\.js$/.test(f)).map(own), ...['make-textures.js', 'sheet.js', 'prop-art.js'].map(f => path.join(root, 'kit/delorean/textures', f)), __filename];
  const key = files.map(f => Math.round(fs.statSync(f).mtimeMs) % 1e9).reduce((h, v) => (h * 31 + v) % 4294967291, 7).toString(36), folder = path.join(HOME, 'cache'), file = path.join(folder, key + '.bin');
  if (fs.existsSync(file)) {
    const b = fs.readFileSync(file), size = b.readUInt32LE(0), index = JSON.parse(b.toString('utf8', 4, 4 + size)), out = {};
    for (const [sheet, name, w, h, at] of index) (out[sheet] ||= {})[name] = { w, h, px: b.subarray(4 + size + at, 4 + size + at + w * h * 4) };
    return out;
  }
  const all = drawn(), index = [], data = []; let at = 0;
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
const DEFAULT = { front: { centreX: .80, y: .323, z: -1.379, radius: .323, width: .315, rimRadius: .2286 }, rear: { centreX: .81, y: .345, z: 1.379, radius: .345, width: .345, rimRadius: .2413 } };
// The car file has the last word about the wheels, because the physics uses it. Before it is there, the shape lead's stance counts.
function wheelPlaces() {
  const spec = path.join(root, 'cars', 'Drift_Boss427.json'), lead = own('stance.json'), out = structuredClone(DEFAULT);
  for (const file of [lead, spec]) if (fs.existsSync(file)) {
    const j = JSON.parse(fs.readFileSync(file, 'utf8')), w = j.wheels || j;
    for (const end of ['front', 'rear']) for (const k of Object.keys(DEFAULT.front)) if (typeof w[end]?.[k] === 'number') out[end][k] = w[end][k];
  }
  return out;
}
// The donor's steering wheel: its matrix in the .vhf of the outside. The driver's hands are there.
const STEERING = { at: [.369814, .830375, -.107482], tilt: -20 };
// Behind the dashboard and under the carpet the builder closes the cabin with black sheets. Their places fit this body.
const LINED = { side: .58, low: .40, high: .855, from: -.62, to: 1.80, floor: { x: .74, y: .135, from: -.86, to: 1.05 }, wall: { x: .74, y: .84, z: -.84 } };
function car() {
  const stance = wheelPlaces(), picturesDir = path.join(HOME, 'textures');
  const table = JSON.parse(fs.readFileSync(fs.existsSync(own('materials.json')) ? own('materials.json') : path.join(root, 'kit/delorean/materials.json'), 'utf8'));
  const source = ['body', 'interior', 'wheels'].map(name => moduleOf(name, plain[name]));
  const builder = createBuilder({ prefix: PREFIX.toUpperCase(), table, stance, source, picturesDir, sky: true, steering: STEERING, lined: LINED });
  return { id: 'Drift_Boss427', folder: HOME, prefix: PREFIX, picturesDir, builder, stance, table };
}

function pictures(c) {
  const images = sheets(), save = (file, data) => fs.writeFileSync(path.join(c.picturesDir, c.prefix + file + '.dds'), data);
  fs.mkdirSync(c.picturesDir, { recursive: true });
  const { diff, spec } = images.paint;
  save('paint', dds({ ...diff, d: diff.px }, { mips: Math.log2(diff.w) + 1 }));
  save('paint_spec', dds(half({ ...spec, d: spec.px }, false), { mips: Math.log2(spec.w), dxt5: true, light: false }));
  for (const [sheet, files] of Object.entries(FILES)) for (const [key, [suffix, format, from]] of Object.entries(files)) save(sheet + '_' + suffix, DDS.write(images[sheet][key], format, { from }));
}

// The game turns a front wheel about the ball joints of the donor's axle, and these stand this far inside the middle of the tyre. So a
// steered wheel also moves to and fro in its arch, 9 cm at full lock.
const AXIS = .117;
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
  const parts = shown(c, detail, only).filter(p => !bare || !/^glass/.test(p.material)), all = { ...views, ...cameras(), ...(free ? { free } : {}) }, tex = {};
  for (const [key, map] of Object.entries(sheets())) tex[key] = Object.fromEntries(Object.entries(map).map(([k, im]) => [k, { w: im.w, h: im.h, n: 4, d: im.px }]));
  for (const name of requested) {
    const look = all[name];
    if (!look) { console.log(`  no view ${name}${name === 'photo' ? ' yet, kit/boss/camera.json is missing' : `. There are: ${Object.keys(all).join(' ')}`}`); continue; }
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
  const c = car(), num = s => s.split(',').map(Number), out = get('--out') && path.resolve(get('--out'));
  if (has('--check')) check(c, get('--detail', 'near,mid,far').split(','));
  else if (has('--view') || has('--eye')) preview(c, get('--view', 'free').split(','), { detail: get('--detail', 'near'), quick: has('--quick'), out, only: get('--only'), lit: has('--lit'), bare: has('--bare'), steer: has('--steer') ? +get('--steer') : undefined, clay: has('--clay'), size: get('--size') && num(get('--size').replace('x', ',')), free: has('--eye') && [num(get('--eye')), num(get('--target', '0,.6,0')), +get('--angle', 30)] });
  else {
    if (!has('--mesh-only')) pictures(c);
    c.builder.write(out || path.join(root, 'build', 'kit', 'boss'));
  }
}
module.exports = { car, preview, views, check, STEERING };
