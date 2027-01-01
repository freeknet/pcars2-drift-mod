// Builds add-on cars from cars/*.json: whole copies of the donor's three archives under the new name, plus a few new files.
// The recipe and its reasons are in docs/car-cloning.md.
//   node --no-warnings --experimental-ffi tools/build-cars.js [--specs <dir>] [--out <dir>] [--sounds <folder for finished banks>] [--check] [--packed] [--loose] [--gold <1|2>]
// --packed puts body kit files into the car's own livery archive. Without it they are loose files.
// --loose is an experiment: the donor's files loose instead of archives. By the game's code such a car never finishes loading.
// --gold (or "gold" in the spec) gives our own gold wheels instead of the plain stock gold, in one of two ways (kit/f40/wheel-material/README.md).
// Way 1 works in the game and is in the normal build, because the F40's spec asks for it. Way 2 was never tried. All other files, and all other cars, stay the same.
// A car with "sound" gets an engine sound of its own: new sound banks in <out>/cars/audio/cars/engine (docs/sound.md). Finished banks are kept in build/sound/cache.
// Every spec is checked and prepared in memory first; the output folder is only touched when all of them are good.
// The check includes the front suspension: a car whose wheels come close to a dead point at full lock is refused (tools/steering.js).
// Reads the stock archives, writes <out>/cars and the two lists <out>/lists/{vehiclelist,driveline}.add.txt.
'use strict';
const fs = require('fs'), path = require('path');
const bff = require('./bff.js'), shcb = require('./shcb.js'), vdfm = require('./vdfm.js'), bas = require('./bas.js'), mesh = require('./mesh.js'), fsb = require('./fsb.js'), { pack, packTime } = require('./bff-pack.js');

const MOD = path.resolve(__dirname, '..'), PHYS = 'vehicles\\physics\\';
const lc = s => s.toLowerCase(), base = p => p.slice(p.lastIndexOf('\\') + 1);
const fail = m => { throw new Error(m); };
const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);

// ---- stock files: name in lower case with backslashes -> function that returns the bytes ----
// BOOTFLOW and PHYSICSPERSISTENT come from extracted/, because the installer takes those two archives away.
const stock = new Map();
for (const dir of ['BOOTFLOW', 'PHYSICSPERSISTENT', 'PHYSICSMENU', 'PHYSICSBOOTFLOW']) {
  const root = path.join(MOD, 'extracted', dir);
  if (!fs.existsSync(root)) { console.error(`extracted/${dir} is missing. Make it with: tools/bff.js extract Pakfiles/${dir}.bff extracted/${dir}`); process.exit(1); }
  for (const e of fs.readdirSync(root, { recursive: true, withFileTypes: true })) if (e.isFile()) {
    const file = path.join(e.parentPath, e.name);
    stock.set(lc(path.relative(root, file).replace(/\//g, '\\')), () => fs.readFileSync(file));
  }
}
function addArchive(file) {
  const pak = bff.open(file), names = [];
  for (const e of pak.entries) { const n = lc(e.name.replace(/\//g, '\\')); names.push(n); if (!stock.has(n)) stock.set(n, () => pak.read(e)); }
  return { pak, names, read: i => pak.read(pak.entries[i]) };
}
const alwaysOpen = new Set(['HRDFPERSISTENT', 'GUIVEHICLEIMAGES', 'Vehicles/vehiclespersistent'].flatMap(a => addArchive(`Pakfiles/${a}.bff`).names));
const read = p => (stock.get(lc(p)) || fail('stock file not found: ' + p))();
const text = p => read(p).toString('latin1');

// ---- what stock says about cars, classes, driveline groups and tyres ----
const prop = (crd, name) => (crd.match(new RegExp(`<prop name="${name}" data="([^"]*)"`)) || [])[1];
const allCrds = [...stock.keys()].filter(p => p.endsWith('.crd')).map(p => ({ path: p, text: text(p) }));
const listed = new Map(text('vehicles\\vehiclelist.lst').split(/\r?\n/).filter(Boolean).map(l => [lc(base(l)).replace('.crd', ''), l]));
const usedIds = new Set(allCrds.map(c => +prop(c.text, 'XLASTID')));
const makers = new Set(allCrds.map(c => prop(c.text, 'VehicleManufacturer')));
const classes = new Map(); // class -> its grid groupings
for (const c of allCrds) { const k = prop(c.text, 'Vehicle Class'), g = prop(c.text, 'Grid Grouping'); if (!classes.has(k)) classes.set(k, new Set()); if (g) classes.get(k).add(g); }
const rg = text(PHYS + 'driveline\\driveline.rg');
const rgNames = new Set([...rg.matchAll(/^(?:RECORD|RECORDGROUP|TEMPLATE)\s+(\S+)/gm)].map(m => m[1].toUpperCase()));
const rgCars = new Map([...rg.matchAll(/^RECORD\s+\S+\s+l_driveline\s+name\s+"([^"]+)"\s+contents\s+(\S+)/gm)].map(m => [lc(m[1]), m[2]]));
const rgKeys = new Set([...rg.matchAll(/^\s+(dl:\w+)\s/gm)].map(m => m[1]));
const tyres = new Set([...text(PHYS + 'tyres\\tyreshd.xml').matchAll(/label="([^"]+)\.hdtbin"/gi)].map(m => lc(m[1])));

const PART_FILE = { chassis: ['chassis\\', '.cdfbin'], engine: ['engines\\', '.edfbin'], gearbox: ['gearbox\\', '.gdfbin'], suspension: ['suspension\\', '.sdfbin'], turbo: ['turbo\\', '.tbfbin'], hybrid: ['turbo\\', '.bbfbin'] };
const EDITABLE = ['chassis', 'engine', 'gearbox', 'suspension', 'turbo'];
const partFile = (part, name) => PHYS + PART_FILE[part].join(lc(name));
const vdfmOf = name => vdfm.parse(read(PHYS + `vehicles\\${name}.vdfm`));
function carInfo(name) {
  const line = listed.get(lc(name)) || fail(`"${name}" is not in the stock vehicle list`);
  const crd = text(line), ref = k => prop(crd, k) || fail(`${line} has no "${k}"`);
  return { name: base(line).slice(0, -4), dir: lc(line).slice(0, line.lastIndexOf('\\') + 1), listDir: line.slice(0, line.lastIndexOf('\\') + 1), crd, line, ref };
}

// ---- physics values ----
const num = v => Number.isInteger(v) ? String(v) : String(+v.toPrecision(6));
const show = f => f.v === null ? '0' : Array.isArray(f.v) ? '(' + f.v.map(num).join(', ') + ')' : f.type >= 6 ? 'text' : num(f.v);
const nameHash = n => /^#[0-9a-f]{8}$/.test(n) ? parseInt(n.slice(1), 16) : shcb.hash(n);

// Finds name or name#2 (the second one with that name) in a list of { h }.
function pick(list, key, what, known) {
  const m = key.match(/^(.+)#(\d{1,3})$/), h = nameHash(m ? m[1] : key), hits = list.filter(x => x.h === h);
  if (!hits.length) fail(`unknown ${what} "${key}"${known ? '. Known: ' + known() : ''}`);
  if (m) return [hits[m[2] - 1] || fail(`there are only ${hits.length} of ${what} "${m[1]}"`)];
  return hits;
}
function setField(f, v) {
  if (f.type === 6 || f.type === 7) fail('is text and cannot be set');
  if (f.type === 4) { if (typeof v === 'number' && f.v.length === 1) v = [v]; if (!Array.isArray(v) || v.length !== f.v.length) fail(`needs a list of ${f.v.length} numbers`); }
  else if (typeof v !== 'number') fail('needs one number');
  if ([].concat(v).some(x => typeof x !== 'number' || !Number.isFinite(Math.fround(x)))) fail('needs numbers that fit a 32-bit float');
  if (f.type === 4) shcb.setValue(f, v);
  else if (v === 0) { f.type = 8; f.v = null; } // stock files store every single zero as "empty"
  else if (f.type === 8) { f.type = !Number.isInteger(v) || Math.abs(v) >= 2 ** 31 ? 2 : v >= -128 && v < 128 ? 0 : 1; f.v = v; }
  else shcb.setValue(f, v);
}
function sectionsOf(doc) {
  const out = [{ h: -1, fields: [] }]; // files such as .edfbin start without a section
  for (const it of doc.items) if (it.kind === 3) out.push({ h: it.h, fields: [] }); else out.at(-1).fields.push(...(it.fields || []));
  return out;
}
const oneField = (doc, name) => sectionsOf(doc).flatMap(s => s.fields).find(f => f.h === shcb.hash(name));

function applyValues(doc, part, values, log) {
  const sections = sectionsOf(doc), loose = {}, groups = [];
  for (const [k, v] of Object.entries(values)) if (isObject(v)) groups.push([k, v]); else loose[k] = v;
  if (Object.keys(loose).length) groups.unshift(['', loose]);
  for (const [sec, params] of groups) {
    const found = sec === '' ? [sections[0]] : pick(sections, sec, `section in ${part}`, () => sections.slice(1).map(s => shcb.label(s.h)).join(' '));
    if (found.length > 1) fail(`${part}: section "${sec}" exists ${found.length} times. Write "${sec}#1" to "${sec}#${found.length}"`);
    for (const [name, v] of Object.entries(params)) {
      const where = [part, sec, name].filter(Boolean).join(' ');
      if (name === 'WheelDrive') { setDrive(doc, v, log); continue; }
      const fields = pick(found[0].fields, name, `parameter in ${part} ${sec}`), many = fields.length > 1;
      if (many && !(Array.isArray(v) && v.length === fields.length && v.every(Array.isArray))) fail(`${where} exists ${fields.length} times. Write "${name}#1" to "${name}#${fields.length}", or a list with ${fields.length} lists`);
      fields.forEach((f, i) => {
        const old = show(f), label = where + (many ? '#' + (i + 1) : '');
        try { setField(f, many ? v[i] : v); } catch (e) { fail(`${label} ${e.message}`); }
        log(label, old, show(f));
      });
    }
    for (const name of Object.keys(params)) { // an index past its range is most likely a slip
      const range = /Setting$/.test(name) && found[0].fields.find(f => f.h === shcb.hash(name.replace(/Setting$/, 'Range')));
      if (range && Array.isArray(range.v) && (params[name] < 0 || params[name] > range.v[2])) log.warn(`${[part, sec, name].filter(Boolean).join(' ')} ${params[name]} is outside its range of 0 to ${range.v[2]} steps`);
    }
  }
}

// WheelDrive is a word in the text block, which is encrypted with the same byte stream in every file. Knowing the old
// word is enough to swap it for another of the same length. The old word is found by comparing with the stock cars whose
// drive type driveline.rg names; a few of those are labelled wrongly in stock, so the majority decides.
const WORD = { RWD: 'REAR', AWD: 'FOUR', FWD: 'FRONT' };
let votes;
function driveVotes() {
  votes = new Map();
  for (const p of stock.keys()) if (p.startsWith(PHYS + 'vehicles\\') && p.endsWith('.vdfm')) {
    const word = WORD[(rgCars.get(base(p).slice(0, -5)) || '').split('_')[0]], file = word && partFile('chassis', vdfm.parse(read(p)).parts.chassis || '');
    if (!word || !stock.has(file)) continue;
    const d = shcb.parse(read(file)), f = oneField(d, 'WheelDrive');
    if (f) [...Buffer.from(word)].forEach((c, i) => { const at = f.v + i, x = (d.tail[at] ^ c) & 0xDF; if (!votes.has(at)) votes.set(at, {}); votes.get(at)[x] = (votes.get(at)[x] || 0) + 1; });
  }
}
function driveWord(doc) {
  if (!votes) driveVotes();
  const f = oneField(doc, 'WheelDrive') || fail('the chassis has no WheelDrive'), end = doc.tail.length - 1;
  for (const word of Object.values(WORD)) {
    const fits = [...Buffer.from(word)].every((c, i) => { const v = votes.get(f.v + i); return v && +Object.keys(v).sort((a, b) => v[b] - v[a])[0] === ((doc.tail[f.v + i] ^ c) & 0xDF); });
    if (fits && f.v + word.length <= end) return { word, at: f.v };
  }
  return fail('cannot read WheelDrive in this chassis file');
}
function setDrive(doc, to, log) {
  if (!Object.values(WORD).includes(to)) fail('WheelDrive must be "REAR", "FOUR" or "FRONT"');
  const { word, at } = driveWord(doc);
  if (word.length !== to.length) fail(`WheelDrive cannot be changed from ${word} to ${to} (different length)`);
  for (let i = 0; i < to.length; i++) doc.tail[at + i] ^= word.charCodeAt(i) ^ to.charCodeAt(i);
  log('chassis [driveline] WheelDrive', word, to);
}

function scaleTorque(doc, k, log) {
  const rows = sectionsOf(doc)[0].fields.filter(f => f.h === shcb.hash('RPMTorque')), peak = () => Math.max(...rows.map(f => f.v[2]));
  if (!rows.length) fail('the engine has no RPMTorque table');
  const old = peak();
  // Third column = full throttle. The second is engine braking and stays, as does the negative row past the limiter.
  for (const f of rows) if (f.v[2] > 0) setField(f, [f.v[0], f.v[1], Math.fround(f.v[2] * k)]); // the file holds 32-bit numbers
  log('engine RPMTorque full-throttle peak', num(old), num(peak()));
  const avg = oneField(doc, 'TorqueAverage');
  if (avg && avg.v) { const o = show(avg); setField(avg, Math.fround(avg.v * k)); log('engine TorqueAverage', o, show(avg)); }
}

// Wheels: the .vdfm holds x y z for each wheel at 0x58, then width and diameter for each at 0x88, in the order front left,
// front right, rear left, rear right. The hinges of the suspension file name the four wheel bodies in the same order.
const AXLES = { front: [0, 1], rear: [2, 3] }, LIMITS = { z: [0.9, 2.3], centreX: [0.4, 1.2], y: [0.15, 0.6], width: [0.1, 0.6], radius: [0.2, 0.5], squash: [0, 0.05] };
// The game presses the tyre flat in the physics, but draws it round, so a heavy car stands with its tyres in the road. `squash` makes the tyre
// of the physics larger than the drawn one by that much. Measured with mTyreHeightAboveGround.
const tyreRadius = w => w.radius + (w.squash || 0);
function checkWheels(wheels) {
  for (const [axle, w] of Object.entries(wheels)) {
    if (!AXLES[axle] || !isObject(w)) fail(`wheels: unknown axle "${axle}"`);
    for (const [k, v] of Object.entries(w)) if (!LIMITS[k]) fail(`wheels ${axle}: unknown value "${k}"`); else if (!((k === 'z' && axle === 'front' ? -v : v) >= LIMITS[k][0] && Math.abs(v) <= LIMITS[k][1])) fail(`wheels ${axle} ${k} must be ${LIMITS[k].join(' to ')} m${k === 'z' && axle === 'front' ? ', with a minus in front' : ''}`);
  }
}
// Another wheelbase: hubs, wheels and both ends of every link of one axle move by the same distance, so the suspension keeps its shape.
function moveAxle(all, of, axle, from, to, log) {
  const by = to - from, near = v => Math.abs(v[2] - from) < 0.5; let n = 0;
  for (const s of all) for (const name of ['Pos', 'nEg']) { const f = of(s, name); if (!f || f.type !== 4 || f.v.length !== 3 || !near(f.v)) continue; setField(f, [f.v[0], f.v[1], Math.fround(f.v[2] + by)]); n++; }
  log(`suspension ${axle} axle, z of ${n} points`, num(from), num(to));
}
// Some donors draw their wheels at the bones of a skeleton, on their own axles. That put the wheels of our trucks 42 cm too far forward: docs/own-body.md
function freeWheels(file, log) { const b = bas.freeWheels(file); if (b) log('wheels are drawn', 'at the bones of the skeleton', 'where the physics has them'); return b || file; }
function setWheels(data, suspension, wheels, log) {
  const all = sectionsOf(suspension), of = (s, n) => s.fields.find(f => f.h === shcb.hash(n));
  const bodies = all.filter(s => s.h === shcb.hash('[Body]')), hinges = all.filter(s => s.h === shcb.hash('[JOINT&HINGE]'));
  if (hinges.length !== 4) fail('wheels: the suspension file does not have four wheel hinges');
  for (const [axle, w] of Object.entries(wheels)) for (const i of AXLES[axle]) {
    const side = i % 2 ? 'right' : 'left', sign = i % 2 ? -1 : 1, at = 0x58 + 12 * i, size = 0x88 + 8 * i;
    const setF = (o, v, what) => { log(`wheel ${axle} ${side} ${what}`, num(data.readFloatLE(o)), num(v)); data.writeFloatLE(v, o); };
    if (w.width) setF(size, w.width, 'width');
    if (w.squash && !w.radius) fail(`wheels ${axle}: squash needs a radius`);
    if (w.radius) setF(size + 4, 2 * tyreRadius(w), 'diameter');
    if (w.y) setF(at + 4, w.y, 'height');
    if (w.z && !(i % 2)) moveAxle(all, of, axle, data.readFloatLE(at + 8), w.z, log);
    if (w.z) setF(at + 8, w.z, 'z');
    if (!w.centreX) continue;
    const hub = bodies.filter(b => of(b, 'Name')?.v === of(hinges[i], 'posbody').v), pos = hub.length === 1 && of(hub[0], 'Pos');
    if (!pos || pos.v[0] * sign <= 0 || data.readFloatLE(at) * sign <= 0) fail('wheels: cannot tell which suspension body is the ' + axle + ' ' + side + ' wheel');
    setF(at, sign * w.centreX, 'x');
    const old = show(pos); setField(pos, [sign * w.centreX, pos.v[1], pos.v[2]]); log(`suspension ${axle} ${side} wheel body`, old, show(pos));
  }
}

// ---- body kit: our own meshes, added to a copy of the donor's .vhf. The kit is described by a parts.json, see kit/f40/README.md ----
// Names the game gives a meaning to (component tables at 0x1CEC7C0 and 0x230A670, the distances in vehicles\cars.lod, damage
// and upgrade parts). A body part of ours with one of them would be hidden, animated or switched at the wrong distance.
const SPECIAL = /WHEEL|TIRE|DISC|CALIPER|FENDER|SUSPENSION|WIPER|WINDOW|POPUP|_WING|EARLYZ|NEEDLE|CHASSIS|INTERIOR|SHADOW|DOOR|STEERING|LIGHT|BONNET|BOOT|BUMPER|HOOD|TRUNK|_KIT.._/i;
const el = (tag, at, kids = []) => ({ tag, at, kids }), f6 = a => Array.from(a, v => (Math.abs(v) < 5e-7 ? 0 : +v).toFixed(6)).join(' ');
const vec = s => s.trim().split(/\s+/).map(Number), offsetOf = m => vec(m.at.Offset);

// Our own gold for the wheels, if the spec or --gold asks for it. It lives next to the parts.json of the kit.
const goldFile = k => path.join(path.dirname(path.resolve(MOD, k.parts)), 'wheel-material', 'apply.js');
function goldFor(k) {
  if (!k || !k.gold) return null;
  if (!fs.existsSync(goldFile(k))) fail('kit: this kit has no gold of our own');
  return require(goldFile(k)).forBuilder(k.gold);
}
const isRim = n => n.replaces && !/_TIRE_/.test(n.part);

function readKit(k, gold) {
  const file = path.resolve(MOD, k.parts);
  if (!fs.existsSync(file)) fail(`kit: ${k.parts} is missing. Run the kit build first`);
  const kit = JSON.parse(fs.readFileSync(file, 'utf8')), all = kit.nodes.map(n => n.part);
  for (const p of k.only || []) if (!all.includes(p)) fail(`kit: there is no part "${p}". Known: ${all.join(' ')}`);
  const nodes = kit.nodes.filter(n => !k.only || k.only.includes(n.part)), folder = path.resolve(MOD, kit.source);
  if (!nodes.length) fail('kit: no parts');
  for (const n of nodes) n.levels = n.files.map((f, i) => {
    const m = mesh.parse(fs.readFileSync(path.join(folder, f.file)));
    if (f.lod !== 'LOD' + 'ABCD'[i] || f.file !== `${n.part}_${f.lod}.meb` || m.name !== f.file.slice(0, -4)) fail(`kit: ${f.file} is not named after its part and level`);
    if (!mesh.isPlain(m)) fail(`kit: ${f.file} has no plain positions, so it is not one of our own meshes`);
    if (m.vertexCount !== f.vertices) fail(`kit: ${f.file} and ${k.parts} are not from the same kit build. Build the kit again`);
    if (!isRim(n)) return m;
    if (!gold) { if (m.materials.some(t => /_WHEEL(_ALPHA)?\.mtx$/i.test(t.path))) fail(`kit: ${f.file} is laid out for our own gold. Set wheels.finish in materials.json to "stock" and build the kit again. For the gold use --gold`); return m; }
    const own = gold.mesh(m.name), shape = x => JSON.stringify([x.vertexCount, [...x.box], [...x.sphere], x.materials.reduce((s, t) => s + t.indices.length, 0)]);
    if (shape(own) !== shape(m)) fail(`kit: ${f.file} is not from today's wheels.js. Build the kit again`);
    return own;
  });
  if (gold && !nodes.some(isRim)) fail('kit: the gold is for the wheels, and this kit has none');
  return { nodes, folder: kit.folder, extra: new Set(gold ? gold.files.map(([p]) => lc(p)) : []) };
}

// Puts the kit into a .vhf. Returns the new .vhf, its meshes and, for each corner with a new wheel, where its rim, tyre and blur wheel sit. `has` tells whether the game can find a path.
function fitKit(kit, buf, has, log) {
  const doc = vdfm.parseVhf(buf), scene = vdfm.sceneOf(doc), lods = () => vdfm.nodesOf(scene), meshes = new Map(), ours = new Set(), moved = {}, wheels = {}, radius = new Map(), known = p => has(p) || kit.extra.has(lc(p));
  const matrixOf = n => scene.kids[scene.kids.indexOf(n) - 1], kind = name => (name.match(/_(WHEEL|TIRE)_(LF|RF|LR|RR)(_BLUR)?_LOD0$/) || [])[0]; // the game finds wheels by this part of the name
  const levelsOf = n => vdfm.nodesOf(n).map(k => k.at.type === 'DAMAGE' ? vdfm.nodesOf(k)[0] : k);
  const body = lods().find(n => /_BODY_LOD0$/.test(n.at.Name)) || fail('kit: this car has no _BODY_LOD0 node to copy the settings from');
  // Every level the stock node has gets filled. The loader takes each level's furthest distance from vehicles\cars.lod (0xCDD3B0):
  // 12.5 m for the second one of a wheel, 63 m for the third. A wheel with two levels would likely vanish at 12.5 m. So our far
  // mesh is used again for the levels we lack.
  const makeLod = (n, id, like) => {
    const kids = levelsOf(like).map((stockMesh, i) => {
      const name = `${n.part}_LOD${'ABCD'[i]}`, m = { ...(n.levels[i] || n.levels.at(-1)), name }, file = `${kit.folder}${name}.meb`;
      for (const t of m.materials) if (!known(t.path.replace(/\.mtx$/i, '.bmt'))) fail(`kit: ${name} uses ${t.path}, which this car does not have`);
      if (has(file)) fail(`kit: ${file} exists in stock, and the stock file would win`);
      meshes.set(lc(file), mesh.build(m));
      const sphere = () => el('SPHERE', { Centre: f6([...m.sphere.slice(0, 3), 1]), Radius: f6([m.sphere[3]]) });
      return el('NODE', { type: 'OBJECT', Name: name, MatrixNumber: id, instances: '1', userflags: stockMesh.at.userflags }, [el('RESOURCE', { Filename: file }), sphere()]);
    });
    const lod = el('NODE', { type: 'LOD', Name: n.part + '_LOD0', MatrixNumber: id, subobjects: String(kids.length) }, [structuredClone(kids[0].kids[1]), ...kids, el('CONTROL', { Distances: '0 '.repeat(kids.length) })]);
    ours.add(lod); return lod;
  };
  for (const n of kit.nodes) {
    const place = { Offset: f6(n.matrix.offset), Orientation: f6(n.matrix.orientation), Scale: f6([n.matrix.scale]), parent: String(n.matrix.parent) };
    if (n.replaces) {
      const old = lods().find(k => k.at.Name === n.replaces) || fail(`kit: this car has no ${n.replaces}`), m = matrixOf(old), corner = n.parent.replace('wheel_', '');
      if (+m.at.id !== n.matrix.id || !vdfm.CORNERS.includes(corner)) fail(`kit: ${n.part} was made for another .vhf (matrix ${n.matrix.id}, here ${m.at.id})`);
      if (!kind(n.replaces) || kind(n.part + '_LOD0') !== kind(n.replaces)) fail(`kit: ${n.part} cannot stand in for ${n.replaces}`);
      if (/_TIRE_/.test(n.part)) radius.set(n.part + '_LOD0', n.levels[0].box[4]);
      const from = offsetOf(m); moved[corner] ??= n.matrix.offset.map((v, i) => Math.round(1e4 * (v - from[i])) / 1e4);
      scene.kids[scene.kids.indexOf(old)] = makeLod(n, m.at.id, old); Object.assign(m.at, place);
      log('model ' + n.replaces, f6(from), `${n.part} at ${place.Offset}`);
    } else {
      if (SPECIAL.test(n.part + '_LOD0')) fail(`kit: "${n.part}" holds a word the game gives a meaning to. Choose another name`);
      const id = String(lods().length + 1);
      scene.kids.push(el('MATRIX', { id, ...place }), makeLod(n, id, body));
      log('model ' + n.part, 'none', 'matrix ' + id);
    }
  }
  // Discs and calipers go out with the wheels, as they sit on the wheel centre in stock.
  for (const n of lods()) {
    const by = moved[(n.at.Name.match(/_(?:DISC|CALIPER)_(LF|RF|LR|RR)_LOD0$/) || [])[1]], m = matrixOf(n);
    if (by) { const old = m.at.Offset; m.at.Offset = f6(offsetOf(m).map((v, i) => v + by[i])); log('model ' + n.at.Name, old, m.at.Offset); }
  }
  for (const c in moved) wheels[c] = lods().filter(n => (kind(n.at.Name) || '').includes(`_${c}_`)).map(n => ({ name: n.at.Name, offset: offsetOf(matrixOf(n)), radius: radius.get(n.at.Name) }));
  scene.at.matrices = String(lods().length + 1); scene.at.subobjects = String(lods().length);
  // The sphere round the whole car must hold our parts too.
  const ball = scene.kids[0].at, far = n => Math.hypot(...offsetOf(matrixOf(n)).map((v, i) => v + vec(n.kids[0].at.Centre)[i] - vec(ball.Centre)[i])) + +n.kids[0].at.Radius;
  const reach = f6([Math.max(+ball.Radius, ...[...ours].map(far))]);
  log('model sphere radius', ball.Radius, reach); ball.Radius = reach;
  const bad = vdfm.checkVhf(doc), walk = e => { if (e.tag === 'RESOURCE' && !has(e.at.Filename) && !meshes.has(lc(e.at.Filename))) bad.push(`${e.at.Filename} is nowhere`); e.kids.forEach(walk); };
  walk(doc); if (bad.length) fail('kit: the new .vhf is wrong: ' + bad.join('; '));
  return { vhf: vdfm.buildVhf(doc), meshes, wheels };
}

// The wheels are placed twice: by the .vhf for the eye, by the .vdfm for the physics. Both must say the same, for every part of a new wheel.
function checkStance(data, wheels, spec = {}) {
  for (const [corner, parts] of Object.entries(wheels)) for (const w of parts) {
    const i = vdfm.CORNERS.indexOf(corner), real = [0, 1, 2].map(k => data.readFloatLE(0x58 + 12 * i + 4 * k)), radius = data.readFloatLE(0x8C + 8 * i) / 2 - (spec[i < 2 ? 'front' : 'rear']?.squash || 0);
    if (real.some((v, k) => Math.abs(v - w.offset[k]) > 0.01) || Math.abs(radius - (w.radius ?? radius)) > 0.01) fail(`kit: ${w.name} sits at ${f6(w.offset)}${w.radius ? ` with radius ${w.radius.toFixed(3)}` : ''}, but the physics has ${f6(real)} and ${radius.toFixed(3)}. Set "wheels" to fit the kit, and swap rim, tyre and blur wheel together`);
  }
}

// Exhaust positions for the .crd from the EXHAUSTS list of a kit part file. The point the flame aims at keeps its distance.
function exhaustProps(file, crd) {
  const full = path.resolve(MOD, file), tips = fs.existsSync(full) && require(full).EXHAUSTS, at = (k, i) => (prop(crd, `Exhaust ${k} ${i + 1}`) || fail(`kit: the donor .crd has no exhaust ${i + 1}`)).split(';').map(Number);
  if (!Array.isArray(tips) || !tips.length || tips.some(t => t.length !== 3 || !t.every(Number.isFinite))) fail(`kit: ${file} has no EXHAUSTS list`);
  const props = { 'Number of Exhausts': tips.length }, put = a => a.map(v => v.toFixed(3)).join(';');
  tips.forEach((t, i) => { const from = at('Position', i), to = at('Target Position', i); props[`Exhaust Position ${i + 1}`] = put(t); props[`Exhaust Target Position ${i + 1}`] = put(t.map((v, k) => v + to[k] - from[k])); });
  return props;
}

// ---- a whole car of our own on the donor's chassis (a kit whose parts.json says "wholeCar"). Reasons and proof: docs/own-body.md ----
// Every node of the donor's model is either replaced by ours, kept because it sits inside the car, or left out. Nothing of its outside stays.
const PLACES = /^(Shadow (Width|Length|Offset (Right|Forward))|Engine Heat Position \d|Blown Engine Smoke Position|(Left|Right) Mirror Pos|AABB(Min|Max)|Vehicle Year|Exhaust (Smoke|Backfire) .*)$/;
const CUSTOM = '99', bodyFail = m => fail('own body: ' + m); // 99 is the custom livery
function readBody(k) {
  const file = path.resolve(MOD, k.parts); if (!fs.existsSync(file)) fail(`kit: ${k.parts} is missing. Run the kit build first`);
  const info = JSON.parse(fs.readFileSync(file, 'utf8')); if (!info.wholeCar) return null;
  const load = (name, f) => {
    const m = mesh.parse(fs.readFileSync(path.join(path.dirname(file), f.file)));
    if (f.file !== name + '.meb' || m.name !== name) bodyFail(`${f.file} is not named after its part`);
    if (!mesh.isPlain(m)) bodyFail(`${f.file} has no plain positions, so it is not one of our own meshes`);
    if (m.vertexCount !== f.vertices) bodyFail(`${f.file} and parts.json are not from the same build`);
    return m;
  };
  for (const n of k.leaveOut || []) if (!info.nodes.some(o => (o.slot || o.part) === n)) fail(`kit: leaveOut names "${n}", but the kit has no such part`);
  info.nodes = info.nodes.filter(n => !(k.leaveOut || []).includes(n.slot || n.part));
  for (const n of [...info.nodes, ...info.cockpit.nodes]) if (!n.slot && SPECIAL.test(n.part.replace(/_CPIT$/, ''))) bodyFail(`"${n.part}" holds a word the game gives a meaning to`);
  for (const n of info.nodes) n.levels = n.files.map((f, i) => f.lod === 'LOD' + 'ABCD'[i] ? load(`${n.part}_${f.lod}`, f) : bodyFail(`${n.part}: the levels must be LODA, LODB ... in order`));
  for (const n of info.cockpit.nodes) n.levels = [load(n.part, n)];
  info.pictures = new Map(info.textures.filter(t => t.file).map(t => [lc(t.ours), fs.readFileSync(path.join(path.dirname(file), t.file))]));
  for (const [p, b] of info.pictures) if (b.toString('latin1', 0, 4) !== 'DDS ') bodyFail(`${p} is not a .dds file`);
  return info;
}

// Changes one of the donor's models, outside or cockpit. `ours` are our nodes, `keep` the plain names of the stock nodes that stay, `at` our wheel centres.
function swapNodes(buf, { ours, keep, at = {}, folder, tail, needed }, has, log) {
  const doc = vdfm.parseVhf(buf), scene = vdfm.sceneOf(doc), names = vdfm.nodesOf(scene).map(n => n.at.Name), meshes = new Map(), out = [];
  const prefix = names.reduce((a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(0, i); }), plain = n => n.slice(prefix.length).replace(tail, '');
  const flags = n => n.at.type === 'OBJECT' ? [n.at.userflags] : n.at.type === 'DAMAGE' ? flags(vdfm.nodesOf(n)[0]) : vdfm.nodesOf(n).flatMap(flags), slots = names.map(plain);
  const object = (name, m, flag) => { const file = `${folder}${name}.meb`; meshes.set(lc(file), m); return el('NODE', { type: 'OBJECT', Name: name, MatrixNumber: '', instances: '1', userflags: flag }, [el('RESOURCE', { Filename: file }), el('SPHERE', { Centre: f6([...m.sphere.slice(0, 3), 1]), Radius: f6([m.sphere[3]]) })]); };
  const make = (n, like) => {
    const f = flags(like); if (!n.files) return object(n.part, n.levels[0], f[0]); // the cockpit has no levels
    const kids = n.levels.map((m, i) => object(`${n.part}_LOD${'ABCD'[i]}`, m, f[i] ?? f.at(-1)));
    return el('NODE', { type: 'LOD', Name: n.part + '_LOD0', MatrixNumber: '', subobjects: String(kids.length) }, [structuredClone(kids[0].kids[1]), ...kids, el('CONTROL', { Distances: '0 '.repeat(kids.length) })]);
  };
  const missing = [...needed.filter(s => !ours.some(n => n.slot === s) && !(keep.includes(s) && slots.includes(s))), ...ours.map(n => n.slot).filter(s => s && !slots.includes(s))];
  if (missing.length) bodyFail(`the donor or our parts have no ${missing.join(', ')}`);
  const nodes = vdfm.nodesOf(scene), body = nodes[slots.indexOf('BODY')], place = (offset, orientation) => ({ Offset: f6(offset || [0, 0, 0]), Orientation: f6(orientation || [0, 0, 0, 1]) }); // a needle leans with its dial
  nodes.forEach((node, i) => {
    const m = structuredClone(scene.kids[scene.kids.indexOf(node) - 1]), n = ours.find(n => n.slot === slots[i]), by = at[(slots[i].match(/^(?:DISC|CALIPER)_(..)$/) || [])[1]];
    if (n) { if (n.slot !== 'STEERINGWHEEL') Object.assign(m.at, place(n.offset, n.orientation)); log('model ' + node.at.Name, 'stock', n.part); out.push([m, make(n, node)]); }
    else if (keep.includes(slots[i])) { if (by) { const was = m.at.Offset; m.at.Offset = f6(by); log('model ' + node.at.Name, was, m.at.Offset); } out.push([m, node]); }
    else log('model ' + node.at.Name, 'stock', 'left out');
  });
  for (const n of ours.filter(n => !n.slot)) { log('model ' + n.part, 'none', 'added'); out.push([el('MATRIX', { id: '', ...place(), Scale: '1.000000', parent: '0' }), make(n, body)]); }
  const number = (n, id) => { n.at.MatrixNumber = id; vdfm.nodesOf(n).forEach(k => number(k, id)); };
  out.forEach(([m, n], i) => { m.at.id = String(i + 1); number(n, m.at.id); });
  scene.kids = [scene.kids[0], scene.kids[1], ...out.flat()]; scene.at.matrices = String(out.length + 1); scene.at.subobjects = String(out.length);
  const ball = scene.kids[0].at, reach = ([m, n]) => { const s = n.kids.find(k => k.tag === 'SPHERE').at; return Math.hypot(...vec(m.at.Offset).map((v, i) => v + vec(s.Centre)[i] - vec(ball.Centre)[i])) + +s.Radius; };
  ball.Radius = f6([Math.max(+ball.Radius, ...out.filter(([, n]) => ours.some(o => n.at.Name.startsWith(o.part))).map(reach))]); // the sphere round the car holds our parts too
  const bad = tail.test('X_LOD0') ? vdfm.checkVhf(doc) : [], walk = e => { if (e.tag === 'RESOURCE' && !has(e.at.Filename) && !meshes.has(lc(e.at.Filename))) bad.push(`${e.at.Filename} is nowhere`); e.kids.forEach(walk); }; walk(doc);
  for (const [p, m] of meshes) { if (has(p)) bad.push(`${p} exists in stock, and the stock file would win`); for (const t of m.materials) if (!has(t.path.replace(/\.mtx$/i, '.bmt'))) bad.push(`${m.name} uses ${t.path}, which this car does not have`); }
  if (bad.length) bodyFail('the new model is wrong: ' + bad.join('; '));
  return { vhf: vdfm.buildVhf(doc), meshes: new Map([...meshes].map(([p, m]) => [p, mesh.build(m)])) };
}
function fitBody(body, buf, has, log) {
  const at = Object.fromEntries(body.nodes.filter(n => n.corner && n.slot === 'WHEEL_' + n.corner).map(n => [n.corner, n.offset]));
  const made = swapNodes(buf, { ours: body.nodes, keep: body.keep, at, folder: body.folder, tail: /_LOD0$/, needed: ['BODY', 'CHASSIS', 'STEERINGWHEEL', ...vdfm.CORNERS.flatMap(c => ['WHEEL_' + c, 'TIRE_' + c, `WHEEL_${c}_BLUR`])] }, has, log);
  const wheels = Object.fromEntries(vdfm.CORNERS.map(c => [c, body.nodes.filter(n => n.corner === c).map(n => ({ name: n.part, offset: n.offset, radius: n.slot === 'TIRE_' + c ? n.levels[0].box[4] : undefined }))]));
  return { ...made, wheels };
}

// Our pictures and, unless the spec says "stockCockpit", our own cockpit model with the file that names it. The cockpit archive stays the donor's.
function bodyFiles(body, s, donor, dir, has, log) {
  const files = [...body.pictures]; if (s.kit.stockCockpit) return { files };
  const settings = donor.ref('Cockpit properties'), h = vdfm.parseHrdf(read(dir + settings)), d = h.sections[0].data, all = lc(d.toString('latin1')), name = (all.match(/[\w ]+\.vhf\0/) || bodyFail(`${settings} names no .vhf`))[0], at = all.indexOf(name), to = s.id + '_Cockpit.vhf';
  if (all.indexOf('.vhf', at + name.length) >= 0 || to.length >= name.length) bodyFail(`cannot write ${to} into ${settings}: there is room for ${name.length - 1} letters`);
  d.fill(0, at, at + name.length); d.write(to, at, 'latin1'); log('cockpit model', name.slice(0, -1), to);
  const stockModel = dir + name.slice(0, -1), made = swapNodes(renameCar(read(stockModel), name.slice(0, -5), s.id + '_Cockpit'), { ours: body.cockpit.nodes, keep: body.cockpit.keep, folder: body.folder, tail: /_CPIT$/, needed: body.cockpit.needed || ['BODY', 'STEERINGWHEEL', 'INTERIOR'] }, has, log);
  // The file may name the node of the gear lever in its first field (64 stock cars do, and all of them have that node). Our own lever has another name. Cars without one stay as they are: they run in the game this way.
  const texts = h.sections.find(x => x.type === 0x10), at0 = texts ? Array.from({ length: texts.data.length / 8 }, (_, i) => texts.data.readBigUInt64LE(8 * i)) : [], lever = body.cockpit.nodes.find(n => n.slot === 'GEARSHIFT');
  if (lever && at0.includes(0n)) {
    d.writeBigUInt64LE(BigInt(d.length), 0); h.sections[0].data = Buffer.concat([d, Buffer.from(lever.part + '\0', 'latin1')]);
    log('cockpit gear lever', 'stock', lever.part);
  }
  return { files: [...files, [dir + lc(to), made.vhf], ...made.meshes], from: dir + settings, settings: vdfm.buildHrdf(h) };
}

// The donor's livery list with our liveries and pictures only. Ours take over the donor's numbers, in order.
const bodyNumbers = (body, list) => { const first = +([...list.matchAll(/<NAME LIVERY="(\d+)"/g)].map(m => m[1]).find(n => n !== CUSTOM) || 51); return body.liveries.map((l, i) => String(first + i)); };
function bodyLiveries(body, buf) {
  let list = buf.toString('latin1'); const nl = list.includes('\r\n') ? '\r\n' : '\n', ids = bodyNumbers(body, list), blocks = /[ \t]*<CONDITION LIVERY\s*=\s*"\d+">[\s\S]*?<\/CONDITION>[ \t]*(\r?\n)*/g;
  const once = (re, f) => { if ((list.match(new RegExp(re.source, 'g')) || []).length !== 1) bodyFail('the livery list has not exactly one ' + re.source); list = list.replace(re, f); };
  once(/(<INPUT NAME="LIVERY" OPTIONS=")\d+"/, (_, a) => `${a}${ids.length}"`);
  once(/(<NAMES INPUT\s*=\s*"LIVERY">)([\s\S]*?)(\r?\n[ \t]*<\/NAMES>)/, (_, a, old, z) => a + [...body.liveries.map((l, i) => [ids[i], l.name.replace(/[<>&"]/g, '')]), ...(old.includes(`"${CUSTOM}"`) ? [[CUSTOM, 'Custom Livery']] : [])].map(([n, name]) => `${nl}\t\t<NAME LIVERY="${n}" NAME="${name}" />`).join('') + z);
  const at = list.search(blocks); if (at < 0) bodyFail('the livery list has no livery blocks');
  const swaps = l => (body.materials || []).map(m => `\t\t<REPLACE MATERIAL="${m.stock}" NEWMATERIAL="${m.ours}" />${nl}`).join('') + body.textures.map(t => `\t\t<REPLACE TEXTURE="${t.stock}" NEWTEXTURE="${l.paint && /\\common_paint\.dds$/i.test(t.stock) ? `vehicles\\textures\\${l.paint}.dds` : t.ours}" />${nl}`).join('');
  const block = (n, l) => `\t<CONDITION LIVERY="${n}">${nl}${swaps(l)}\t</CONDITION>${nl}${nl}`;
  return Buffer.from(list.slice(0, at) + body.liveries.map((l, i) => block(ids[i], l)).join('') + block(CUSTOM, body.liveries[0]) + list.slice(at).replace(blocks, ''), 'latin1');
}
// A body may have more pipes than its donor (the RAM has two stacks on a truck with one pipe). The .crd then needs more lines, in the
// list of names at its top and in the values, in the order of the stock cars: all positions first, then all targets.
const pipesOf = crd => (crd.match(/<prop name="Exhaust Position \d+" data=/g) || []).length;
function morePipes(crd, want) {
  for (let n = pipesOf(crd) + 1; n <= want; n++) for (const k of ['Position', 'Target Position']) for (const what of ['type', 'data']) {
    const line = new RegExp(`[ \\t]*<prop name="Exhaust ${k} ${n - 1}" ${what}="[^"]*" />\\r?\\n`);
    if (!line.test(crd)) bodyFail(`the donor .crd has no place for exhaust ${n}`);
    crd = crd.replace(line, l => l + l.replace(`${k} ${n - 1}"`, `${k} ${n}"`));
  }
  return crd;
}
// An exhaust is [x, y, z], or six numbers: the last three say where it blows, for pipes that do not look back.
function bodyExhausts(body, crd) { // the donor's pipes may point anywhere, so the aim is set anew: straight back, a little down
  const tips = body.exhausts, count = pipesOf(crd), put = a => a.map(v => v.toFixed(3)).join(';'), props = { 'Number of Exhausts': tips.length };
  if (!tips.length || tips.length > count || tips.some(t => ![3, 6].includes(t.length) || !t.every(Number.isFinite))) bodyFail(`the car needs 1 to ${count} exhausts, each with x, y and z`);
  tips.forEach((t, i) => { props[`Exhaust Position ${i + 1}`] = put(t.slice(0, 3)); props[`Exhaust Target Position ${i + 1}`] = put([0, 1, 2].map(k => t[k] + (t.length === 6 ? t.slice(3) : [0, -0.003, 0.055])[k])); });
  return props;
}

// ---- our own sound (docs/sound.md) ----
// Two things: a new engine bank made from our samples, and choices in two small files of the car. The .csdbin names the banks and events
// (it starts as the one of "soundFrom", or of the donor), the .vdfm says how often the car pops and bangs.
const OWN_BANK = ['samples', 'bank', 'donorBank', 'eventNames', 'testTones'], FAMILIES = ['turbo', 'transmission', 'gearChange', 'backfire', 'splutter'], SOUND_KEYS = [...OWN_BANK, ...FAMILIES, 'shiftPop', 'loudness', 'bangs'];
const BANGS = Object.keys(vdfm.BANGS).filter(k => !k.endsWith('Wait')), CHANCES = ['downshift', 'fullThrottle', 'lift', 'turboDump', 'loudDownshift', 'loudLift'], SOUND_KIT = path.join(MOD, 'kit', 'sound'), AUDIO = path.join(bff.GAME, 'Audio');
let known; const soundPaths = () => known ||= fsb.readStrings(fs.readFileSync(path.join(AUDIO, 'MasterBank.strings.bank')));
function checkSound(s) {
  const o = s.sound, bad = m => fail('sound: ' + m), numbers = (k, names, max) => { if (!isObject(o[k])) bad(`"${k}" must be an object`); for (const [n, v] of Object.entries(o[k])) if (!names.includes(n)) bad(`${k}: unknown value "${n}". Known: ${names.join(' ')}`); else if (n !== 'wait' && !(Number.isFinite(v) && v >= 0 && v <= max(n))) bad(`${k}: "${n}" must be a number, 0 to ${max(n)}`); };
  for (const k of Object.keys(o)) if (!SOUND_KEYS.includes(k)) bad(`unknown key "${k}". Known: ${SOUND_KEYS.join(' ')}`);
  for (const k of [...OWN_BANK.slice(1, 4), ...FAMILIES]) if (o[k] === undefined ? o.samples && !FAMILIES.includes(k) : !/^\w+$/.test(o[k])) bad(`"${k}" must be a name of letters, digits and _`);
  if (o.samples === undefined) for (const k of OWN_BANK) if (o[k] !== undefined) bad(`"${k}" only makes sense with "samples"`);
  if (o.samples !== undefined) {
    if (!/^kit\/sound\/\w+\.json$/.test(o.samples) || !fs.existsSync(path.join(MOD, o.samples))) bad(`"samples": ${o.samples} is not a file kit/sound/<car>.json`);
    // rebuild.js finds the files of a car by its name, and the installer never replaces a stock file.
    if (!lc(o.bank).startsWith(lc(s.id))) bad(`"bank" must start with ${s.id}`);
    if (Object.keys(soundPaths()).some(p => lc(p) === 'bank:/' + lc(o.bank))) bad(`"${o.bank}" is a stock bank`);
    // Two banks under one event name, and FMOD plays only one of them: next to that stock car one of the two would be silent.
    if (fs.existsSync(path.join(AUDIO, 'Cars', 'engine', o.eventNames + '.bank'))) bad(`"eventNames" ${o.eventNames} belongs to a car of the game that has its own bank. Free names: docs/sound.md`);
    if (o.testTones !== undefined && typeof o.testTones !== 'boolean') bad('"testTones" must be true or false');
  }
  if (o.loudness) numbers('loudness', Object.keys(vdfm.LOUDNESS), () => 3);
  if (o.bangs) { numbers('bangs', [...BANGS, 'wait'], n => CHANCES.includes(n) ? 1 : 20); const w = o.bangs.wait; if (w !== undefined && !(Array.isArray(w) && w.length === 2 && w[0] >= 0.02 && w[1] >= w[0] && w[1] <= 10)) bad('bangs: "wait" must be the shortest and the longest wait in seconds, 0.02 at least'); }
  if (o.shiftPop !== undefined && typeof o.shiftPop !== 'boolean') bad('"shiftPop" must be true or false');
}

// Both banks of a car: the one for the driver, and the smaller one the game plays for cars of other people. Making the samples takes a while,
// so finished banks are kept, under a name that changes with everything that goes in. --check writes nothing, so without a finished bank it only tries the layers, with test tones.
const LIMITER_SWING = 136; // rpm the revs fall below the limit while the limiter works: 136 at most in the Supra, 62 in the Eclipse [measured, runs/]
let keepBanks = true, bankCache = path.join(MOD, 'build', 'sound', 'cache'); // main() sets both. A build with --out keeps its own banks, so that a trial never throws away those of the real build
// The PC this was made on damages numbers now and then: 16 bytes in a row turn to zero while they are copied [measured, 28 December 2026]. In a minute of
// calculating that hits a few samples, and each would be a click nobody can explain. So everything here is made until two results are the same.
const md5 = list => { const h = require('crypto').createHash('md5'); for (const b of list) h.update(b); return h.digest('hex'); };
function agreed(what, make, print, first = []) {
  const seen = new Set(first.map(print)); if (first.length > 1 && seen.size < first.length) return first[0];
  for (let i = 0; i < 8; i++) { let r; try { r = make(); } catch (e) { if (i === 7) throw e; continue; } const p = print(r); if (seen.has(p)) return r; seen.add(p); }
  fail(`sound: ${what} comes out different every time. Is something wrong with this PC?`);
}
function samplesOf(engine, car, log) {
  const print = s => md5(s.channels), [one, two] = [engine.render(car), engine.render(car)], odd = one.samples.filter((s, i) => print(s) !== print(two.samples[i]));
  if (odd.length) log.say(`sound: ${odd.length} of ${one.samples.length} samples came out damaged on this PC and were made again: ${odd.map(s => s.name).join(' ')}`);
  return { ...one, samples: one.samples.map((s, i) => { const name = one.layers.find(l => l.nr === i).name; return agreed(s.name, () => engine.render(car, { only: name }).samples[i], print, [s, two.samples[i]]); }) };
}
function soundBanks(o, log) {
  const stockOf = p => { const f = path.join(AUDIO, 'Cars', 'engine', p + '.bank'); return fs.existsSync(f) ? fs.readFileSync(f) : fail(`sound: ${p}.bank is missing in the game folder`); }, stock = stockOf(o.donorBank), others = stockOf(`AI/${o.donorBank}_AI`);
  // render() mixes in recordings from build/sound/ref where they exist, so they count too, and so do the numbers of the events.
  const own = f => /\.js$/.test(f) && !/^(check|heard|preview)\.js$/.test(f) || f === path.basename(o.samples), /* those three only listen */ ref = path.join(MOD, 'build', 'sound', 'ref'), recordings = fs.existsSync(ref) ? fs.readdirSync(ref).sort().map(f => f + ' ' + md5([fs.readFileSync(path.join(ref, f))])) : [], events = Object.entries(soundPaths()).filter(([n]) => n.includes(o.eventNames) || n.includes(o.donorBank));
  const h = require('crypto').createHash('md5'); /* on the PC this was made on, SHA-256 comes out wrong now and then, and a good bank would be thrown away */ for (const b of [JSON.stringify([OWN_BANK.map(k => o[k]), recordings, events], (k, v) => typeof v === 'bigint' ? String(v) : v), stock, others, fs.readFileSync(path.join(__dirname, 'fsb.js')), ...fs.readdirSync(SOUND_KIT).filter(own).sort().map(f => fs.readFileSync(path.join(SOUND_KIT, f)))]) h.update(b).update('|');
  // A finished bank is called <bank>-<what went in>-<what came out>.bank, so a damaged one is seen and made again. Both the own folder and that of the real build are asked.
  const stem = lc(o.bank) + '-', keys = [o.bank, o.bank + '_AI'].map(n => stem + h.copy().update(n).digest('hex').slice(0, 16) + '-'), nameFor = (i, b) => keys[i] + md5([b]).slice(0, 16) + '.bank';
  const find = i => { for (const dir of new Set([bankCache, path.join(MOD, 'build', 'sound', 'cache')])) for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) if (f.startsWith(keys[i])) for (let t = 0; t < 3; t++) { const b = fs.readFileSync(path.join(dir, f)); if (nameFor(i, b) === f) return b; } return null; };
  const ready = keys.map((_, i) => find(i)); if (ready.every(Boolean)) return ready;
  const engine = require(path.join(SOUND_KIT, 'engine.js')), car = path.basename(o.samples, '.json'), plan = () => require(path.join(SOUND_KIT, 'layout.js')).layout(engine.carOf(car));
  const kit = o.testTones || !keepBanks ? { ...plan(), samples: fsb.testTones(plan().layers) } : samplesOf(engine, car, log);
  const all = { main: stock, strings: soundPaths(), donor: o.donorBank, events: o.eventNames }, make = () => { const once = { ...all, kit: { ...kit } }; return [fsb.ownBank({ ...once, name: o.bank, stock }), fsb.ownBank({ ...once, name: o.bank + '_AI', stock: others })].map(b => b.data); }, banks = agreed(o.bank, make, md5);
  if (keepBanks) { const names = banks.map((b, i) => nameFor(i, b)); fs.mkdirSync(bankCache, { recursive: true }); banks.forEach((b, i) => { const to = path.join(bankCache, names[i]); fs.writeFileSync(to + '.new', b); fs.renameSync(to + '.new', to); }); for (const f of fs.readdirSync(bankCache)) if (f.startsWith(stem) && !names.includes(f)) fs.rmSync(path.join(bankCache, f), { force: true }); }
  return banks;
}

// Writes the choices into the .csdbin. Every bank must be in the game folder and every event in its list of names, so that a slip does not end in silence.
function setSounds(buf, o, log) {
  const doc = vdfm.parseSounds(buf), F = vdfm.SOUNDS, bank = p => fs.existsSync(path.join(bff.GAME, p + '.bank')) ? p : fail(`sound: ${p}.bank is missing in the game folder`);
  const put = (k, text) => { const name = 'event:/' + text.replace(/^event:\/|^\w+\//, ''); if (!text.startsWith('Audio/') && !soundPaths()[name] && !name.endsWith('_Splutter_AI')) fail('sound: the game has no event ' + name); log('sound ' + k, doc.texts[F[k]] || 'none', text); doc.texts[F[k]] = text; }; // the stock list lacks the AI splutters, though stock cars use them
  if (o.samples) {
    const n = `event:/Car/${o.eventNames}/${o.eventNames}_`, own = { engineBank: 'Audio/Cars/engine/' + o.bank, engine: n + 'Engine', engineInside: n + 'EngineInt' };
    for (const [k, v] of Object.entries({ ...own, exhaust: n + 'Exhaust', exhaustInside: n + 'ExhaustInt', othersBank: `Audio/Cars/engine/AI/${o.bank}_AI`, others: `event:/Car/AI/${o.eventNames}_Engine_AI` })) put(k, v);
    for (const [k, v] of Object.entries(own)) if (doc.texts[F[k + '2']]) put(k + '2', v); // most cars name the engine twice
  }
  if (o.turbo) { put('turboBank', bank('Audio/Cars/Turbo/' + o.turbo)); const p = `${o.turbo}/Car/Turbo/${o.turbo}/${o.turbo}`; put('turbo', p); put('turboDump', p + '_Dumps'); }
  if (o.transmission) { put('transmissionBank', bank('Audio/Cars/Transmission/Transmission_' + o.transmission)); put('transmission', `Transmission_${o.transmission}/Car/Transmission/${o.transmission}`); }
  if (o.gearChange) { put('gearBank', bank('Audio/Cars/GearChange/GearChange_' + o.gearChange)); for (const d of ['Up', 'Down']) put('gear' + d, `GearChange_${o.gearChange}/Car/GearChange/${o.gearChange}_Gear${d}`); }
  for (const [k, W] of [['backfire', 'Backfire'], ['splutter', 'Splutter']]) if (o[k]) for (const [end, tail] of [['Others', 'AI'], ['', 'Ext'], ['Inside', 'Int']]) put(k + end, `Exhaust/Car/Exhaust/${W}/${o[k]}_${W}_${tail}`);
  if (o.shiftPop) put('shiftPop', 'event:/Car/Exhaust/Pop/Shift_Pop'); else if (o.shiftPop === false && doc.texts[F.shiftPop]) { log('sound shiftPop', doc.texts[F.shiftPop], 'none'); delete doc.texts[F.shiftPop]; doc.data.writeBigUInt64LE(0n, F.shiftPop); }
  for (const [k, v] of Object.entries(o.loudness || {})) { log('sound loudness ' + k, num(doc.data.readFloatLE(vdfm.LOUDNESS[k])), v); doc.data.writeFloatLE(v, vdfm.LOUDNESS[k]); }
  return vdfm.buildSounds(doc);
}
function setBangs(data, { wait, ...rest }, log) {
  const set = (k, v) => { log('bangs ' + k, num(data.readFloatLE(vdfm.BANGS[k])), v); data.writeFloatLE(v, vdfm.BANGS[k]); };
  for (const [k, v] of Object.entries(rest)) set(k, v); if (wait) { set('shortestWait', wait[0]); set('longestWait', wait[1]); }
}

// ---- one car ----
const REQUIRED = ['id', 'vehicleName', 'shortName', 'model', 'donor', 'vehicleClass', 'vehicleGroup', 'driveline'];
const KEYS = new Set([...REQUIRED, ...EDITABLE, 'manufacturer', 'tyre', 'physicsFrom', 'soundFrom', 'sound', 'torqueScale', 'menuPower', 'menuTopSpeed', 'menuSixty', 'wheels', 'ownModel', 'kit', 'liveries', 'crd', 'xlastId', 'menu', 'notes']); // "menu" is for tools/menu-assets.js

function checkSpec(s, file) {
  if (!isObject(s)) fail('the spec must be one JSON object');
  for (const k of Object.keys(s)) if (!KEYS.has(k)) fail(`unknown key "${k}"`);
  for (const k of REQUIRED) if (s[k] === undefined) fail(`"${k}" is missing`);
  for (const k of REQUIRED.slice(0, -1)) if (typeof s[k] !== 'string' || !s[k].trim() || /[^\x20-\x7e]/.test(s[k])) fail(`"${k}" must be plain ASCII text`);
  if (!/^[A-Za-z0-9_]{1,31}$/.test(s.id)) fail('"id" may hold letters, digits and _ only, 31 at most');
  if (s.manufacturer !== undefined && !makers.has(s.manufacturer)) fail('"manufacturer" must name an existing manufacturer');
  if (file !== s.id + '.json') fail(`the file name must be ${s.id}.json`);
  if ([...stock.keys()].some(p => base(p).split('.')[0] === lc(s.id)) || listed.has(lc(s.id)) || allCrds.some(c => lc(prop(c.text, 'Name')) === lc(s.id))) fail(`"${s.id}" is a stock name`);
  for (const k of [...EDITABLE, 'tyre', 'physicsFrom', 'driveline', 'wheels', 'kit', 'crd', 'sound']) if (s[k] !== undefined && !isObject(s[k])) fail(`"${k}" must be an object`);
  for (const k of ['ownModel', 'liveries']) if (s[k] !== undefined && typeof s[k] !== 'boolean') fail(`"${k}" must be true or false`);
  if (s.kit) {
    for (const k of Object.keys(s.kit)) if (!['parts', 'only', 'exhausts', 'packed', 'gold', 'stockCockpit', 'leaveOut', 'optional', 'bonnetCamera'].includes(k)) fail(`kit: unknown key "${k}"`);
    if (typeof s.kit.parts !== 'string') fail('kit: "parts" must be the path of a parts.json');
    if (s.kit.only !== undefined && !(Array.isArray(s.kit.only) && s.kit.only.length)) fail('kit: "only" must be a list of part names');
    if (s.kit.exhausts !== undefined && typeof s.kit.exhausts !== 'string') fail('kit: "exhausts" must be the path of a part file');
    if (s.kit.packed !== undefined && typeof s.kit.packed !== 'boolean') fail('kit: "packed" must be true or false');
    if (s.kit.stockCockpit !== undefined && typeof s.kit.stockCockpit !== 'boolean') fail('kit: "stockCockpit" must be true or false');
    if (s.kit.bonnetCamera !== undefined && !(Array.isArray(s.kit.bonnetCamera) && s.kit.bonnetCamera.length === 3 && s.kit.bonnetCamera.every(v => Number.isFinite(v) && Math.abs(v) < 3))) fail('kit: "bonnetCamera" must be x, y and z in metres');
    if (s.kit.leaveOut !== undefined && !Array.isArray(s.kit.leaveOut)) fail('kit: "leaveOut" must be a list of node names');
    if (s.kit.gold !== undefined && ![1, 2].includes(s.kit.gold)) fail('kit: "gold" must be 1 or 2, the way to make it');
  }
  if (s.soundFrom !== undefined && !listed.has(lc(s.soundFrom))) fail(`"soundFrom": "${s.soundFrom}" is not in the stock vehicle list`);
  if (s.sound) checkSound(s);
  if (s.torqueScale !== undefined && !(s.torqueScale > 0 && s.torqueScale <= 10)) fail('"torqueScale" must be above 0 and at most 10');
  if (s.menuPower !== undefined && !(s.menuPower > 0 && s.menuPower <= 3000)) fail('"menuPower" is horsepower: above 0 and at most 3000');
  if (s.menuTopSpeed !== undefined && !(s.menuTopSpeed > 0 && s.menuTopSpeed <= 400)) fail('"menuTopSpeed" is mph: above 0 and at most 400');
  if (s.menuSixty !== undefined && !(s.menuSixty > 0 && s.menuSixty <= 60)) fail('"menuSixty" is seconds from 0 to 60 mph: above 0 and at most 60');
  if (s.tyre && Object.keys(s.tyre).length) fail('"tyre" values need a new tyre file, and the game only loads tyres listed in tyreshd.xml, which stays in a stock archive. Use physicsFrom.tyre to take another stock tyre');
  if (s.wheels) checkWheels(s.wheels);
  for (const k of Object.keys(s.crd || {})) if (!PLACES.test(k)) fail(`crd: "${k}" cannot be set here, only places and sizes of the body`);
  const d = s.driveline;
  if (![...rgCars.values()].includes(d.contents)) fail(`driveline contents "${d.contents}" is not used by any stock car`);
  if (d.clutchTorque !== undefined && !(d.clutchTorque >= 300 && d.clutchTorque <= 8000)) fail('driveline "clutchTorque" must be 300 to 8000 Nm'); // 8000: the strongest clutch in a stock group
  for (const [k, v] of Object.entries(d)) if (k !== 'contents' && k !== 'clutchTorque' && !(rgKeys.has(k) && Number.isFinite(v))) fail(`driveline "${k}" is not a known number field (${[...rgKeys].join(', ')})`);
}

// The strongest clutch of a stock drift car holds 1500 Nm. With "clutchTorque" the car gets a copy of its driveline group with a clutch
// of its own. The torque stands in the names, so that rebuild.js sees a change.
function ownClutch(id, contents, torque) {
  const lines = rg.split(/\r?\n/), block = head => { const at = lines.findIndex(l => l.trim() === head || l.startsWith(head + ' ')), out = []; for (let i = at + 1; at >= 0 && /^\s+\S/.test(lines[i] || ''); i++) out.push(lines[i].trimEnd()); return out; };
  const parts = block('RECORDGROUP ' + contents), old = parts.find(l => /^clutch_\w*\d+Nm$/.test(l.trim())), values = old ? block('RECORD ' + old.trim()) : [], tail = `${id.toUpperCase()}_${torque}Nm`, group = 'DRIFTMOD_GROUP_' + tail, clutch = 'DRIFTMOD_CLUTCH_' + tail;
  if (!values.some(l => /^\s*clutch:torque\s/.test(l))) fail(`driveline: ${contents} has no clutch with a torque in its name`);
  return { group, text: [`RECORDGROUP ${group}`, ...parts.map(l => l === old ? '\t' + clutch : l), '', `RECORD ${clutch} l_clutch`, ...values.map(l => l.replace(/(clutch:torque\s+).*/, '$1' + torque))].join('\r\n') };
}

const escapeXml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function setProps(crd, props, log) {
  for (const [name, value] of Object.entries(props)) {
    const re = new RegExp(`(<prop name="${name}" data=")([^"]*)(")`, 'g'), hits = [...crd.matchAll(re)];
    if (hits.length !== 1) fail(`the donor .crd has ${hits.length} "${name}" values`);
    log('crd ' + name, hits[0][2], value);
    crd = crd.replace(re, (_, a, b, c) => a + escapeXml(String(value)) + c);
  }
  return crd;
}
const renameCar = (buf, from, to) => {
  const t = buf.toString('latin1'), re = /(<CAR\b[^>]*?\bName=")([^"]*)(")/;
  if (lc((t.match(re) || [])[2] || '') !== lc(from)) fail(`the render model is not named ${from}`);
  return Buffer.from(t.replace(re, `$1${to}$3`), 'latin1');
};

// Top speed (m/s) and seconds from 0 to 60 mph for the menu card: a straight run on paper with the car's own engine, gears,
// weight, tyres and drag. The numbers in ESTIMATE were picked to fit the menu figures of the 234 stock cars. Half of them come
// out within about 5 % for top speed and 10 % for 0 to 60, see docs/car-cloning.md.
const ESTIMATE = { drivetrain: 0.9, rolling: 0.015, grip: 0.65, launch: 0.5, gearChange: 0.1, reaction: 0.4, spinning: 1.05 }, G = 9.81, MPH = 0.44704;
function paceOf(s) {
  const tune = require('./tune.js'), car = tune.loadCar(s), { engine, gears, mass, rear } = tune.figures(car), c = car.chassis, body = c['[BODYAERO]'] || {}, r = car.rearRadius, E = ESTIMATE;
  const now = (o, n) => { const x = o[n + 'Range']; return x ? x[0] + x[1] * (o[n + 'Setting'] || 0) : 0; };
  let drag = (body.BodyDragBase?.[0] || 0) + now(body, 'Radiator') * (body.RadiatorDrag?.[0] || 0) + now(body, 'BrakeDuct') * (body.BrakeDuctDrag?.[0] || 0); // N at 1 m/s
  for (const [sec, n] of [['[FRONTWING]', 'FW'], ['[FRONTWING2]', 'FW2'], ['[REARWING]', 'RW'], ['[REARWING2]', 'RW2']]) { const d = c[sec]?.[n + 'DragParams'], x = d && now(c[sec], n); if (d) drag += d[0] + d[1] * x + d[2] * x * x; }
  const rpm = (v, g) => v / r * g.total * 60 / (2 * Math.PI), resist = v => drag * v * v + E.rolling * mass * G;
  const push = (v, g) => rpm(v, g) > engine.limiter ? 0 : engine.torque(Math.max(rpm(v, g), E.launch * engine.limiter)) * g.total / r * E.drivetrain; // the clutch slips below half revs
  let top = 0; for (let v = 10; v < 180; v += 0.1) if (gears.some(g => push(v, g) >= resist(v))) top = v;
  const drive = s.driveline.contents.split('_')[0], shift = c['[GENERAL]'].CGHeight / car.wheelbase / G; // weight that moves to the rear, per m/s2
  let v = 0, a = 0, gear = 0, sixty = E.reaction;
  for (const dt = 0.005; v < 60 * MPH && sixty < 60; sixty += dt) {
    while (gear < gears.length - 1 && rpm(v, gears[gear]) > engine.limiter) { gear++; sixty += (c['[driveline]'].UpshiftDelay || 0) + E.gearChange; }
    const load = drive === 'AWD' ? 1 : drive === 'FWD' ? 1 - rear - shift * a : rear + shift * a; // share of the weight on the driven wheels
    a = (Math.min(push(v, gears[gear]), E.grip * car.tyreGrip * mass * G * load) - resist(v)) / (mass * E.spinning); v += a * dt;
  }
  if (!(top > 0 && sixty < 60)) fail('the estimate for the menu figures does not reach 60 mph. Set "menuTopSpeed" and "menuSixty"');
  return { top: Math.round(top / MPH) * MPH, sixty: Math.round(sixty * 10) / 10 };
}

// Near a dead point of the front suspension a small steering move throws the wheel and the car stops dead. Clean in the game up
// to 2.8 times the wheel movement of straight ahead (easy MX-5), broken from 3.8 on (BMW with the stock tie rods). Nothing was
// measured in between, so 3 is a careful choice. The cure is a "suspension" block with other tie rod ends, as in the BMW's spec.
const MAX_STEER_GAIN = 3;
function checkSteering(docs, log) {
  const text = shcb.toText(docs.chassis), num1 = k => (text.match(new RegExp('\\b' + k + '=\\(?([-\\d., ]+)')) || ['', ''])[1].split(',').map(Number);
  const [from, step] = num1('SteerLockRange'), lock = from + (step || 0) * (num1('SteerLockSetting')[0] || 0); if (!(lock > 0)) fail('steering: cannot read the lock');
  const row = require('./steering.js').steering(shcb.toText(docs.suspension)).at(lock);
  if (!row) fail(`steering: the front suspension cannot turn the wheels to ${lock} degrees, see tools/steering.js`);
  if (row.gain > MAX_STEER_GAIN) fail(`steering: at ${lock} degrees the wheels move ${row.gain.toFixed(1)} times as fast as straight ahead (at most ${MAX_STEER_GAIN}), the car would stop dead at full lock. Move the tie rods or lower the lock, see tools/steering.js`);
  log('steering, wheel movement at full lock', 'straight ahead 1', row.gain.toFixed(2));
}

function prepare(s, xlastId, packed) {
  const lines = [], warnings = [], files = new Map();
  const log = (what, from, to) => { if (String(from) !== String(to)) lines.push(`  ${what}: ${from} -> ${to}`); };
  log.warn = m => warnings.push(m); log.say = m => lines.push('  ' + m);
  const { id } = s, donor = carInfo(s.donor), N = lc(donor.name), dir = donor.dir, body = s.kit ? readBody(s.kit) : null, gold = body ? null : goldFor(s.kit); // body: a whole car of our own

  // Every renamed file goes through here. HRDF files carry the hash of their own path, so they get a new one.
  const add = (dst, buf) => {
    dst = lc(dst); if (stock.has(dst) || files.has(dst)) fail('would write the same file twice or replace a stock file: ' + dst);
    files.set(dst, buf);
  };
  const put = (src, dst, change = b => b) => {
    const buf = change(read(src));
    add(dst, vdfm.isHrdf(buf) ? vdfm.restamp(buf, src, dst) : buf);
  };
  const putIf = (src, dst, change) => { if (stock.has(lc(src))) put(src, dst, change); else lines.push(`  (the donor has no ${base(src)})`); };

  for (const suffix of ['', '_Cockpit', '_Livery']) {
    const a = addArchive(`Pakfiles/Vehicles/${donor.name}${suffix}.bff`);
    donor.archives = [...donor.archives || [], { ...a, suffix }];
  }

  // Vehicle description
  const cls = classes.get(s.vehicleClass);
  if (!cls) log.warn(`no stock car is in class "${s.vehicleClass}"`);
  const grouping = cls && cls.size === 1 ? [...cls][0] : prop(donor.crd, 'Grid Grouping');
  const dlc = donor.crd.match(/.*"DLC ID" data.*/g) || [];
  const base = body?.exhausts?.length ? morePipes(donor.crd, Math.min(3, body.exhausts.length)) : donor.crd;
  const crd = setProps(base, {
    'Name': id, 'Vehicle Name': s.vehicleName, 'ShortVehicleName': s.shortName, 'XLASTID': xlastId, 'VehicleModel': s.model,
    ...(s.manufacturer ? { VehicleManufacturer: s.manufacturer } : {}),
    'Vehicle Physics Model': id, 'Vehicle Properties': id, ...(s.ownModel || s.kit ? { 'Vehicle Render Model': id + '.vhf' } : {}), ...(s.kit?.exhausts ? exhaustProps(s.kit.exhausts, donor.crd) : {}), ...(body ? bodyExhausts(body, base) : {}), ...(body && !s.kit.stockCockpit ? { 'Cockpit properties': id + '_Cockpit.bin' } : {}), ...(s.crd || {}),
    ...(grouping ? { 'Grid Grouping': grouping } : {}), 'Vehicle Class': s.vehicleClass, 'Vehicle Group': s.vehicleGroup,
  }, log);
  if (String(crd.match(/.*"DLC ID" data.*/g) || []) !== String(dlc)) fail('the DLC ID changed');
  put(donor.line, `${dir}${id}.crd`, () => Buffer.from(crd, 'latin1'));
  lines.push(`  crd DLC ID: ${prop(donor.crd, 'DLC ID') ? `"${prop(donor.crd, 'DLC ID')}", kept` : 'none, kept'}`);

  // Physics
  const physics = donor.ref('Vehicle Physics Model'), doc = vdfmOf(physics), from = {};
  for (const [part, car] of Object.entries(s.physicsFrom || {})) {
    if (!(part in PART_FILE) && part !== 'tyre') fail(`physicsFrom: unknown part "${part}"`);
    const other = vdfmOf(carInfo(car).ref('Vehicle Physics Model')).parts[part] || fail(`physicsFrom: ${car} has no ${part}`);
    log('physics ' + part, doc.parts[part] ?? 'none', other); doc.parts[part] = other; from[part] = car;
  }
  if (from.engine && !from.turbo && doc.parts.turbo) log.warn(`the engine comes from ${from.engine} but the donor's turbo stays`);
  if (!tyres.has(lc(doc.parts.tyre))) fail(`tyre "${doc.parts.tyre}" is not in tyreshd.xml`);
  const docs = {};
  // The chassis always needs the new name: driveline.rg finds its record by it. Collision and hybrid files keep the donor's
  // name and come from the copied archive.
  for (const part of Object.keys(PART_FILE)) {
    const name = doc.parts[part], values = s[part];
    if (!name) { if (values && Object.keys(values).length) fail(`${part}: this car has none`); continue; }
    if (part === 'hybrid') { if (from.hybrid) { put(partFile(part, name), partFile(part, id)); doc.parts[part] = id; } continue; }
    const d = docs[part] = shcb.parse(read(partFile(part, name)));
    if (values) applyValues(d, part, values, log);
    if (part === 'suspension' && s.wheels) setWheels(doc.data, d, s.wheels, log);
    if (part === 'engine' && s.torqueScale) scaleTorque(d, s.torqueScale, log);
    const drive = WORD[s.driveline.contents.split('_')[0]];
    if (part === 'chassis' && !(values?.['[driveline]']?.WheelDrive) && driveWord(d).word !== drive) setDrive(d, drive, log);
    const built = shcb.build(d);
    if (shcb.toText(shcb.parse(built)) !== shcb.toText(d)) fail(`${part}: the rebuilt file reads back differently`);
    put(partFile(part, name), partFile(part, id), () => built); doc.parts[part] = id;
  }
  if (docs.suspension && docs.chassis) checkSteering(docs, log);
  if (s.torqueScale && !docs.engine) fail('torqueScale: this car has no engine file');
  if (s.wheels && !docs.suspension) fail('wheels: this car has no suspension file');
  if (s.sound?.bangs) setBangs(doc.data, s.sound.bangs, log);
  put(`${PHYS}vehicles\\${physics}.vdfm`, `${PHYS}vehicles\\${id}.vdfm`, () => vdfm.build(doc));

  // Menu figures: top speed, 0 to 60 mph, weight, torque, power, driven wheels (0 rear, 1 all, 2 front)
  put(`${PHYS}statistics\\${physics}.mrdf`, `${PHYS}statistics\\${id}.mrdf`, buf => {
    const h = vdfm.parseHrdf(buf), d = h.sections[0].data, k = s.torqueScale || 1;
    const setF = (o, v, what) => { log('menu ' + what, num(d.readFloatLE(o)), num(Math.fround(v))); d.writeFloatLE(v, o); };
    const mass = part => oneField(part, 'Mass')?.v || 0, oldMass = mass(shcb.parse(read(partFile('chassis', from.chassis ? vdfmOf(carInfo(from.chassis).ref('Vehicle Physics Model')).parts.chassis : vdfmOf(physics).parts.chassis))));
    const pace = s.menuTopSpeed && s.menuSixty ? {} : paceOf(s), top = s.menuTopSpeed ? s.menuTopSpeed * MPH : pace.top;
    log('menu top speed mph', Math.round(d.readFloatLE(0) / MPH), Math.round(top / MPH)); d.writeFloatLE(top, 0);
    setF(0x04, s.menuSixty || pace.sixty, 'seconds to 60 mph');
    setF(0x1C, d.readFloatLE(0x1C) + mass(docs.chassis) - oldMass, 'weight kg');
    setF(0x24, d.readFloatLE(0x24) * k, 'torque lb-ft'); setF(0x28, s.menuPower || d.readFloatLE(0x28) * k, 'power hp'); // menuPower: for a car whose torque curve changed shape
    const drive = Object.keys(WORD).indexOf(s.driveline.contents.split('_')[0]);
    log('menu driven wheels', d.readUInt32LE(0x2C), drive); d.writeUInt32LE(drive, 0x2C);
    return vdfm.buildHrdf(h);
  });

  // Setup, sounds, liveries and animation go by the car's name. Cockpit, driver and render model stay the donor's, unless a kit brings its own.
  put(`${dir}${donor.ref('Vehicle Properties')}.cgp`, `${dir}${id}.cgp`, !s.kit?.bonnetCamera ? undefined : buf => { // holds the outside cameras too: x, y, z of the bonnet camera at 0x5C [game]
    const h = vdfm.parseHrdf(buf), d = h.sections[0].data, was = [0, 4, 8].map(o => d.readFloatLE(0x5C + o)); if (was[0] !== 0 || !(was[1] > 0.5 && was[1] < 1.6) || Math.abs(was[2]) > 2) fail(`the .cgp has no bonnet camera where it should be: ${was}`);
    s.kit.bonnetCamera.forEach((v, i) => d.writeFloatLE(v, 0x5C + 4 * i)); log('bonnet camera', was.map(num).join(' '), s.kit.bonnetCamera.join(' ')); return vdfm.buildHrdf(h);
  });
  const own = s.liveries === false ? null : require('./livery.js').forCar(id); // our own liveries, null for every car but Drift_F40
  const liveries = hr => b => { if (body) return bodyLiveries(body, b); if (own) b = own.list(b, hr); return gold ? gold.list(b) : b; };
  const sounds = b => s.sound ? setSounds(b, s.sound, log) : b;
  if (s.soundFrom) { // this file names the sound banks of a car, and those are always on disk
    const other = carInfo(s.soundFrom), from = `${other.dir}${lc(other.name)}.csdbin`;
    if (!stock.has(from)) addArchive(`Pakfiles/Vehicles/${other.name}.bff`);
    const bank = (read(from).toString('latin1').match(/Audio\/Cars\/engine\/[\w-]+/) || fail(`soundFrom: no engine sound in ${from}`))[0];
    if (!fs.existsSync(path.join(bff.GAME, bank + '.bank'))) fail(`soundFrom: ${bank}.bank is missing in the game folder`);
    log('sound', N, lc(other.name)); put(from, `${dir}${id}.csdbin`, sounds);
  } else (s.sound ? put : putIf)(`${dir}${N}.csdbin`, `${dir}${id}.csdbin`, sounds);
  if (s.sound?.samples) { // our own banks are loose files, like the stock ones
    const banks = soundBanks(s.sound, log); [s.sound.bank, `ai\\${s.sound.bank}_AI`].forEach((n, i) => add(`audio\\cars\\engine\\${n}.bank`, banks[i]));
    lines.push(`  sound banks: ${banks.map(b => (b.length / 2 ** 20).toFixed(1) + ' MB').join(' and ')}, from ${s.sound.testTones ? 'TEST TONES' : s.sound.samples}`);
    const rpm = k => oneField(docs.engine, k), range = docs.engine && rpm('RevLimitRange')?.v, limit = range && range[0] + range[1] * (rpm('RevLimitSetting')?.v || 0), full = JSON.parse(fs.readFileSync(path.join(MOD, s.sound.samples), 'utf8')).limiter?.fade?.[1];
    if (limit && !(full <= limit - LIMITER_SWING && full > limit - 600)) log.warn(`the limiter sound is full from ${full} rpm, but the engine is held at ${limit}. Set "fade" in ${s.sound.samples} a little below ${limit - LIMITER_SWING}, or the sound flutters or stays away`);
  }
  for (const x of ['.rcf', '_hr.rcf']) putIf(`${dir}${N}${x}`, `${dir}${id}${x}`, liveries(x === '_hr.rcf'));
  if (own) for (const [p, data] of own.files) add(p, data);
  for (const x of ['_chassis.bas', '_cockpit.bas']) putIf(`${dir}anims\\${N}${x}`, `${dir}anims\\${id}${x}`, x === '_chassis.bas' && s.wheels ? b => freeWheels(b, log) : undefined);
  // Without a .bml, because the game reads that first and would ignore parts added to the .vhf.
  const model = donor.ref('Vehicle Render Model').replace(/\.vhf$/i, '');
  let livery = null;
  if (s.kit) {
    const open = new Set(donor.archives.flatMap(a => a.names)), has = p => open.has(lc(p)) || alwaysOpen.has(lc(p));
    const kit = body || readKit(s.kit, gold), { vhf, meshes, wheels } = (body ? fitBody : fitKit)(kit, renameCar(read(`${dir}${model}.vhf`), model, id), has, log);
    checkStance(doc.data, wheels, s.wheels);
    const left = vdfm.CORNERS.filter((c, i) => s.wheels?.[i < 2 ? 'front' : 'rear'] && !wheels[c]);
    if (left.length) log.warn('the physics moves the wheels, but the kit has none to show there: ' + left.join(' '));
    const parts = [[`${dir}${id}.vhf`, vhf], ...meshes, ...(gold ? gold.files.map(([p, data]) => [lc(p), data]) : [])];
    if (body) { const more = bodyFiles(body, s, donor, dir, has, log); parts.push(...more.files); if (more.settings) put(more.from, `${dir}${id}_Cockpit.bin`, () => more.settings); }
    for (const p of kit.extra || body.pictures.keys()) if (has(p)) fail(`kit: ${p} exists in stock, and the stock file would win`);
    if (!packed && !s.kit.packed) for (const [p, data] of parts) add(p, data);
    else { // our own livery archive in place of the copy. The donor's livery files come from the donor's archive, which is open from the start
      if (prop(donor.crd, 'DLC ID')) fail('kit: a donor with a DLC ID cannot have a packed kit, its livery archive is not opened at start');
      for (const [p] of parts) if (stock.has(lc(p))) fail('would replace a stock file: ' + p);
      livery = pack(parts.map(([name, data]) => ({ name, data, time: packTime(new Date(2026, 0, 1)) })), { name: lc(id) + '_livery', stream: true });
    }
    lines.push(`  kit: ${kit.nodes.length} parts, ${meshes.size} meshes, ${(parts.reduce((n, [, d]) => n + d.length, 0) / 2 ** 20).toFixed(1)} MB, ${livery ? 'packed into ' + lc(id) + '_livery.bff' : 'loose'}`);
    if (gold) lines.push(`  wheels: our own brushed gold, way ${gold.way} (${gold.way === 1 ? 'our textures through the livery lists' : 'our own materials'})`);
  } else if (s.ownModel) put(`${dir}${model}.vhf`, `${dir}${id}.vhf`, b => renameCar(b, model, id));
  const images = `gui\\vehicleimages\\vehicleimages_${N}\\${N}_livery_`, found = [...stock.keys()].filter(p => p.startsWith(images));
  if (!found.length) log.warn('no menu images found');
  const shown = body ? bodyNumbers(body, text(`${dir}${N}.rcf`)) : own?.numbers; // our own liveries bring their own pictures
  for (const p of found) if (!shown || shown.includes((p.match(/_livery_(\d+)/) || [])[1])) put(p, p.replaceAll(N, lc(id)));

  // For --loose: the donor's files under their own paths, so references inside meshes and materials still work.
  const copies = donor.archives.flatMap(a => a.names.map((path, i) => ({ path, get: () => a.read(i) })));

  const record = 'DRIFTMOD_' + id.toUpperCase();
  if (rgNames.has(record) || rgCars.has(lc(id))) fail('the driveline record name exists already');
  const strong = s.driveline.clutchTorque ? ownClutch(id, s.driveline.contents, s.driveline.clutchTorque) : null;
  const driveline = [`RECORD ${record} l_driveline`, `\tname "${id.toUpperCase()}"`, `\tcontents ${strong ? strong.group : s.driveline.contents}`, ...Object.entries(s.driveline).filter(([k]) => k !== 'contents' && k !== 'clutchTorque').map(([k, v]) => `\t${k}\t${v}`), ...(strong ? ['', strong.text] : [])].join('\r\n');
  log('driveline contents', rgCars.get(lc(physics)) || 'none', s.driveline.contents);
  return { id, donor, lines, warnings, files, livery, copies, driveline, listLine: `${donor.listDir}${id}.crd` };
}

// A free number picked by name, so that adding a car rarely moves another one's number.
// 254 at most: one routine (0x63386F) turns every number above 255 into 255, its value for "no car".
const LAST_ID = 254;
function assignIds(specs) {
  const free = Array.from({ length: LAST_ID }, (_, i) => i + 1).filter(n => !usedIds.has(n)), taken = new Map();
  const take = (s, n) => { if (taken.has(n)) fail(`${s.id}: xlastId ${n} is also used by ${taken.get(n)}`); taken.set(n, s.id); s.xlast = n; };
  for (const s of specs) if (s.spec.xlastId !== undefined) { const n = s.spec.xlastId; if (!Number.isInteger(n) || n < 1 || n > LAST_ID || usedIds.has(n)) fail(`${s.id}: xlastId ${n} is not a free number up to ${LAST_ID}`); take(s, n); }
  for (const s of specs) if (s.xlast === undefined) {
    const left = free.filter(n => !taken.has(n)); if (!left.length) fail('no free XLASTID left');
    let i = Number(vdfm.pathHash(s.id) % BigInt(free.length)); while (taken.has(free[i])) i = (i + 1) % free.length;
    take(s, free[i]);
  }
}

function main(argv) {
  const opt = { specs: path.join(MOD, 'cars'), out: path.join(MOD, 'build'), check: false, packed: false, loose: false, gold: 0 };
  for (let i = 0; i < argv.length; i++) {
    if (['--check', '--packed', '--loose'].includes(argv[i])) opt[argv[i].slice(2)] = true;
    else if (['--specs', '--out', '--sounds'].includes(argv[i]) && argv[i + 1]) opt[argv[i].slice(2)] = path.resolve(argv[++i]);
    else if (argv[i] === '--gold' && /^[12]$/.test(argv[i + 1])) opt.gold = +argv[++i];
    else fail('usage: build-cars.js [--specs <dir>] [--out <dir>] [--sounds <folder for finished banks>] [--check] [--packed] [--loose] [--gold <1|2>]');
  }
  if (opt.packed && opt.loose) fail('--packed and --loose do not go together');
  keepBanks = !opt.check; bankCache = opt.sounds || path.join(opt.out, 'sound', 'cache');
  const inside = (p, dir) => { const r = path.relative(dir, p); return r === '' || !r.startsWith('..') && !path.isAbsolute(r); };
  if (inside(opt.out, bff.GAME) && !inside(opt.out, MOD) || opt.out === MOD) fail('--out must not be the game folder');
  const names = fs.existsSync(opt.specs) ? fs.readdirSync(opt.specs).filter(f => f.endsWith('.json')).sort() : [];
  if (!names.length) fail('no car specs in ' + opt.specs);

  const problems = [], specs = [], cars = [];
  const attempt = (file, fn) => { try { fn(); } catch (e) { problems.push(`${file}: ${e.message}`); } };
  for (const f of names) attempt(f, () => {
    const spec = JSON.parse(fs.readFileSync(path.join(opt.specs, f), 'utf8')); checkSpec(spec, f);
    if (spec.kit && spec.kit.optional === true && !fs.existsSync(path.resolve(MOD, spec.kit.parts))) { console.log(`\nNOTE: ${spec.id} is LEFT OUT: ${spec.kit.parts} is missing. Run its kit build first.`); return; }
    if (specs.some(o => lc(o.id) === lc(spec.id))) fail('this id is used twice');
    const same = spec.sound?.samples && specs.find(o => o.spec.sound?.samples && lc(o.spec.sound.eventNames) === lc(spec.sound.eventNames)); if (same) fail(`sound: "eventNames" ${spec.sound.eventNames} is already used by ${same.id}. With two banks under one name FMOD plays only one of them`);
    specs.push({ id: spec.id, file: f, spec });
  });
  if (opt.gold && !problems.length) attempt('--gold', () => { const fit = specs.map(s => s.spec.kit).filter(k => k && fs.existsSync(goldFile(k))); if (!fit.length) fail('no car here has a kit with our own gold'); for (const k of fit) k.gold = opt.gold; });
  attempt('ids', () => assignIds(specs));
  if (!problems.length) for (const s of specs) attempt(s.file, () => cars.push(prepare(s.spec, s.xlast, opt.packed)));
  if (problems.length) { console.error('Nothing was written.\n' + problems.map(p => '  ' + p).join('\n')); process.exitCode = 1; return; }

  const all = new Map();
  for (const c of cars) for (const p of c.files.keys()) { if (all.has(p)) fail(`${c.id} and ${all.get(p)} would both write ${p}`); all.set(p, c.id); }
  const root = path.join(opt.out, 'cars'), lists = path.join(opt.out, 'lists'), written = new Map();
  if (!opt.check) {
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    for (const l of ['vehiclelist', 'driveline']) fs.rmSync(path.join(lists, l + '.add.txt'), { force: true, maxRetries: 10, retryDelay: 100 });
  }
  const write = (p, data) => { const f = path.join(root, ...p.split('\\')); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); };
  let total = 0;
  for (const c of cars) {
    let size = 0, shared = 0;
    for (const [p, data] of c.files) { if (!opt.check) write(p, data); size += data.length; }
    if (!opt.loose) for (const { pak, suffix } of c.donor.archives) { // the game opens Pakfiles/Vehicles/<car name><suffix>.bff
      const data = suffix === '_Livery' && c.livery || fs.readFileSync(path.join(bff.GAME, pak.file)); size += data.length;
      if (!opt.check) write(`pakfiles\\vehicles\\${lc(c.id + suffix)}.bff`, data);
    } else for (const { path: p, get } of c.copies) {
      const data = get(), old = written.get(p);
      if (old) { shared++; if (!old.equals(data)) c.warnings.push(`${p} differs between donor archives; the first one was kept`); continue; }
      written.set(p, data); size += data.length; if (!opt.check) write(p, data);
    }
    total += size;
    console.log(`\n${c.id} (from ${c.donor.name})\n${c.lines.join('\n')}`);
    const copied = !opt.loose ? (c.livery ? '2 archives copied, 1 made' : '3 archives copied') : `${c.copies.length - shared} copied, ${shared} duplicates skipped`;
    console.log(`  files: ${c.files.size} new, ${copied}, ${(size / 2 ** 20).toFixed(1)} MB`);
    c.warnings.forEach(w => console.log('  WARNING: ' + w));
  }
  if (!opt.check) {
    fs.mkdirSync(lists, { recursive: true });
    fs.writeFileSync(path.join(lists, 'vehiclelist.add.txt'), cars.map(c => c.listLine + '\r\n').join(''));
    fs.writeFileSync(path.join(lists, 'driveline.add.txt'), cars.map(c => c.driveline + '\r\n').join('\r\n'));
  }
  console.log(`\n${cars.length} car(s), ${(total / 2 ** 20).toFixed(1)} MB ${opt.check ? 'checked, nothing written' : 'written to ' + opt.out}`);
}

if (require.main === module) { try { main(process.argv.slice(2)); } catch (e) { console.error('Build failed: ' + e.message); process.exitCode = 1; } }
module.exports = { applyValues, setField, driveWord, setDrive, carInfo, read, stock };
