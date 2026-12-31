// Makes a whole track of our own from maps/<Name>.json: ground, paint, walls, props, cones, collision, lap, start places,
// lights, cameras and menu pictures. Method, file formats and in-game tests: docs/own-map.md
//   node --no-warnings --experimental-ffi tools/map-build.js <Name> [--stage 0|A|B|C] [--keep <words>] [--out <dir>] [--list] [--stock-pictures]
// Writes only <dir>/<Name> (default build/maps/<Name>), laid out like build/tracks. With --list it also writes
// build/lists/tracklist.<Name>.add.txt, which puts the map into the game's track list at the next install. Delete that file to take it out.
//   0  only the collision is ours: the donor's track as it is, with our floor 100 m above it
//   A  our own ground to see and to drive on, nothing else    B  walls, bays, props and lights    C  the drift course as well (default)
// --keep LiveTrack,Cameras leaves the donor's own file in place of ours wherever the path holds one of the words. For finding out which
//   file the game does not like. --stock-pictures builds the ground with the donor's pictures, for the case that the game does not show ours.
//   Words that make sense: LiveTrack, Cameras, Audio, _lights, triggers
'use strict';
const fs = require('fs'), path = require('path');
const { GAME } = require('./bff.js'), T = require('./track-lib.js'), P = require('./map-physx.js'), S = require('./map-scene.js'), M = require('./mesh.js'), B = require('./track-build.js');
const { readArchive } = require('./track-course.js'), { restamp, parseHrdf, buildHrdf } = require('./vdfm.js'), { lay } = require('./map-layout.js'), { pictures, photo } = require('./map-view.js'), ART = require('./map-art.js');

const MOD = path.resolve(__dirname, '..'), PAK = 'Pakfiles/TRACKS/', SEASONS = ['SPR', 'SUM', 'AUT', 'WIN', 'SNO'], CAMERAS = 'Pakfiles/HRDFPERSISTENT.bff';
const json = f => JSON.parse(fs.readFileSync(path.join(MOD, f), 'utf8')), latin = s => Buffer.from(s, 'latin1');
// A map may add props of its own and use our own pictures ("art" under "ground", tools/map-art.js) in place of the donor's. stock: without them.
const readMap = (name, stock) => { const map = json(`maps/${name}.json`), donor = json(`maps/donors/${map.donor}.json`); if (stock) delete map.ground.art; Object.assign(donor.props, map.props); Object.assign(donor.materials, ART.kinds(map, donor)); return { map, donor }; };

// The stock materials of a kind: [{ season name or null, file, flags }]. Kinds that differ by season become one object for each,
// and every object is hidden in the seasons that are not its own. That is how the stock scenes do it.
function looks(donor, kind) {
  const k = donor.materials[kind], base = S.flags(k.flags), full = f => /\\/.test(f) ? f : donor.folder + f;
  return Object.entries(k.files).map(([when, file]) => ({ when: when === 'all' ? null : when.split(','), file: full(file), flags: base + (when === 'all' ? 0 : SEASONS.filter(s => !when.split(',').includes(s)).reduce((a, s) => a + S.FLAGS['hide' + donor.seasons[s]], 0)) }));
}

// One .meb for each sheet and season material, and its object in the scene.
function meshes(name, donor, plan, out) {
  const objects = [], count = {};
  for (const shapes of [plan.near, plan.far]) for (const p of shapes.sheets()) {
    const id = `${p.kind[0].toUpperCase() + p.kind.slice(1)}_${String(count[p.kind] = (count[p.kind] || 0) + 1).padStart(2, '0')}`, recipe = donor.materials[p.kind], n = p.positions.length / 3;
    const colour = new Uint8Array(4 * n).fill(255), tint = p.kind === 'tarmac' && plan.map.ground.tint || [1, 1, 1]; p.grey.forEach((g, i) => { for (const k of [0, 1, 2]) colour[4 * i + k] = Math.min(255, Math.round(g * tint[2 - k])); }); p.alpha.forEach((a, i) => { colour[4 * i + 3] = Math.round(a); }); // stored blue first
    const extra = Object.fromEntries(recipe.streams.filter(s => /^uv[1-9]$/.test(s)).map(s => [s, p.uv[s] || p.uv.uv0]));
    for (const look of looks(donor, p.kind)) {
      const mesh = id + (look.when ? '_' + look.when[0].toLowerCase() : ''), rel = `Tracks/${name}/${mesh}.meb`;
      const data = M.write([{ name: mesh, parent: 'body', material: 'm', positions: p.positions, normals: p.normals, uvs: p.uv.uv0, indices: p.indices, streams: { colour, ...extra } }], { name: mesh, table: { folder: '', materials: { m: { file: look.file, uv: {}, streams: recipe.streams } } } });
      out.set(rel, data); const m = M.parse(data), box = [[...m.box].slice(0, 3), [...m.box].slice(3)];
      objects.push(S.object(mesh, { file: rel.replace(/\//g, '\\'), sphere: [...m.sphere], box: [box[0].map(v => v - 0.05), box[1].map(v => v + 0.05)] }, {}, look.flags));
    }
  }
  return objects;
}

// Stock props and lamps at their new places. The record with the most levels of detail is the one to copy.
function props(donor, scene, lights, plan) {
  const size = o => JSON.stringify(o.node).split('"OBJECT"').length, found = {}, objects = [], lamps = [];
  const find = what => found[what] ||= (() => { const p = donor.props[what], all = scene.objects.filter(o => p.name ? o.node.name === p.name : (o.vhf || '').toLowerCase().endsWith('\\' + p.vhf)); if (!all.length) throw new Error('the donor scene has no ' + what); return all.sort((a, b) => size(b) - size(a))[0]; })();
  for (const p of plan.props) {
    const turn = S.turnY(p.turn * Math.PI / 180); objects.push(S.move(find(p.what), { pos: p.at, turn, scale: p.size, parent: -1 }));
    for (const l of donor.props[p.what].lights || []) {
      const like = lights.objects.find(o => l.like.every((v, i) => Math.abs(o.node.values[i] - v) < 0.01)); if (!like) throw new Error('the donor has no light at ' + l.like);
      const base = p.at[1], at = S.spin(turn, l.at).map((v, i) => v + (i === 1 ? base : p.at[i])), aim = like.node.values.slice(3, 6), flat = Math.hypot(aim[0], aim[2]), out = Math.sign(l.at[2]);
      const lamp = structuredClone(like); lamp.node.values.splice(3, 3, 0, aim[1], out * flat); lamps.push(S.move(lamp, { pos: at, turn })); // shines away from its own arm
    }
  }
  return { objects, lamps };
}

// Rain, puddles and rubber live on a grid of small cells. Sizes and factors as in the stock files, at most 250,000 cells.
function liveTrack(donor, from, to, [w, l]) {
  const h = parseHrdf(donor), cell = Math.sqrt(w * l / 249000), W = Math.ceil(w / cell), H = Math.ceil(l / cell), fine = cell / Math.SQRT2, fw = Math.floor(w / fine), fh = Math.floor(l / fine), n = W * H;
  const d = Buffer.alloc(0x70 + ((6 * n + 3) & ~3) + 4 * (H + 1)), rows = d.length - 4 * (H + 1), u = (o, ...v) => v.forEach((x, i) => d.writeUInt32LE(x, o + 4 * i)), f = (o, ...v) => v.forEach((x, i) => d.writeFloatLE(x, o + 4 * i));
  u(0, 3, 47); f(8, -w / 2, -l / 2, w / 2, l / 2); u(0x18, W, H, n + 1); f(0x24, cell); u(0x28, n); f(0x2C, fine, 1 / fine, 0.1734 / fine / fine); u(0x38, fw * fh, fw, fh, fw * fh); f(0x48, 0.12); u(0x4C, 0, n); u(0x58, 0x70); u(0x60, H + 1); u(0x68, rows);
  for (let y = 0, o = 0x70; y < H; y++) { u(rows + 4 * y, y * W); for (let x = 0; x < W; x++, o += 6) { d.writeUInt16LE(x, o); d[o + 2] = 255; d[o + 5] = 2; } } u(rows + 4 * H, n);
  h.sections[0].data = d; return restamp(buildHrdf(h), from, to);
}

// Cameras for replays: the film cameras of the map (plan.cams), or else nine plain ones, one over each ninth of the lot. Dimensions are HALF sizes. The game looks for the point where the lap leaves
// an area and hangs while loading if the whole lap lies inside one (seen 27 December 2026, call 0x4C43F0 for ever). The donor's first camera gives all other settings.
// The upper side of a camera points along its negative y axis: so it is in 4,209 of the 4,269 stock cameras. A plain turn by `a` showed the replay upside down.
// This is that turn and half a turn about the line of sight.
const turned = a => `${Math.sin(a / 2).toFixed(6)};0;${Math.cos(a / 2).toFixed(6)};0`;
function cameras(xml, [w, l], films) {
  const eol = xml.includes('\r\n') ? '\r\n' : '\n', block = k => { const a = xml.indexOf(`<data class="${k}"`), b = xml.indexOf('</data>', a) + 7; return xml.slice(a, b); }, cam = block('CTrackingCamData'), area = block('COBBArea'), put = (s, k, v) => s.replace(new RegExp(`(name="${k}" data=")[^"]*`), (_, a) => a + v), list = [], areas = [], id = (k, i) => `id="0x${(0x20000000 + k * 0x1000 + i * 0x100).toString(16).toUpperCase()}"`, n4 = v => +v.toFixed(4);
  for (const [i, c] of (films || []).entries()) {
    const a = c.look, set = { Name: `TrackingCam${String(i + 1).padStart(3, '0')}`, Pos: c.pos.map(n4).join(';'), QuatOri: c.quat ?? turned(a), FOV: c.quat ? c.fov : n4(c.fov), FOVMin: c.quat ? c.fov : n4(c.zoom ? c.zoom[0] : c.fov), FOVMax: c.quat ? c.fov : n4(c.zoom ? c.zoom[1] : c.fov), ZoomSpeed: 0.6, FOVDelay: 0, NearZ: c.near || 0.5, FarZ: 2500, ShakeMagnitude: c.shake ?? 0.1,
      bAutoZoom: !!c.zoom, bStaticDirection: c.still ?? false }; // static: true is for fixed cameras (all VR cameras of the game), false for those that turn with the car (880 of about 1000)
    let x = cam.replace(/id="[^"]*"/, id(1, i)); for (const [k, v] of Object.entries(set)) x = put(x, k, v);
    const numbers = c.zones.map((z, k) => { const s = Math.sin(z.h), q = Math.cos(z.h); areas.push(put(put(put(area.replace(/id="[^"]*"/, id(films.length > 48 ? 64 : 4, areas.length)), 'Name', `CamZone${String(i + 1).padStart(3, '0')}${'abcdefghi'[k]}`), 'XForm', [n4(q), 0, n4(-s), 0, 0, 1, 0, 0, n4(s), 0, n4(q), 0, ...z.pos.map(n4), 1].join(';')), 'Dimensions', z.half.map(n4).join(';'))); return `areaIndex${k + 1}="${areas.length - 1}"`; });
    list.push(x.replace(/<prop name="ActiveAreas"[^]*?<\/prop>/, s => s.replace(/elements="\d+"/, `elements="${numbers.length}"`).replace(/<funcpropdata[^>]*>/, `<funcpropdata ${numbers.join(' ')} />`)));
  }
  for (let i = 0; i < 9 && !films; i++) {
    const x = (i % 3 - 1) * w / 3, z = (Math.floor(i / 3) - 1) * l / 3, ex = x + (x < 0 ? -1 : 1) * w / 7, ez = z + (z < 0 ? -1 : 1) * l / 7, a = Math.atan2(x - ex, z - ez);
    let c = cam.replace(/id="[^"]*"/, id(1, i)); c = put(put(put(c, 'Name', `TrackingCam00${i + 1}`), 'Pos', `${+ex.toFixed(2)};6;${+ez.toFixed(2)}`), 'QuatOri', turned(a));
    list.push(c.replace(/<prop name="ActiveAreas"[^]*?<\/prop>/, s => s.replace(/elements="\d+"/, 'elements="1"').replace(/<funcpropdata[^>]*>/, `<funcpropdata areaIndex1="${i}" />`)));
    areas.push(put(put(put(area.replace(/id="[^"]*"/, id(2, i)), 'Name', `Lot_${i + 1}`), 'XForm', `1;0;0;0;0;1;0;0;0;0;1;0;${+x.toFixed(2)};5;${+z.toFixed(2)};1`), 'Dimensions', `${+(w / 6).toFixed(2)};30;${+(l / 6).toFixed(2)}`));
  }
  const fill = (s, name, items) => { const a = s.indexOf(`<prop name="${name}" elements="`), first = s.indexOf('<data class', a), last = s.lastIndexOf('</data>', name === 'Areas' ? s.lastIndexOf('</data>') - 1 : s.indexOf('<prop name="Splines" elements=', a)) + 7; if (a < 0 || first < a || last < first) throw new Error('unexpected camera file'); return (s.slice(0, first) + items.join(eol + ' '.repeat(16)) + s.slice(last)).replace(new RegExp(`(name="${name}" elements=")\\d+`), (_, q) => q + items.length); };
  return fill(fill(xml, 'Areas', areas), 'Trackside Cams', list);
}

function trd(map, donor, plan, own) {
  let t = B.stockTrd(map.donor).replace(/[ \t]*<prop name="Vehicle Filter"[^\n]*\n/g, ''); // the donor is for karts only
  const set = (k, v) => { t = B.setProp(t, k, v); }, up = own ? 5 : 105;
  set('Name', map.name); set('ScenegraphFile', map.name + '.sgx'); set('Track Type', 'Circuit'); for (const [k, v] of Object.entries(map.trd)) set(k, v);
  set('Length', Math.round(plan.lap)); for (const k of ['StaticEnvMapLocation', 'StaticConvolveEnvMapLocation']) set(k, `0.0; ${up}.0; 0.0; 1.0`);
  if (plan.stage >= 'B') { set('Allowed TimeOfDay', 'All'); if (map.ownGroup) set('Track Group', map.ownGroup); }
  return latin(B.limitsOff(t));
}

function build(name, stage, keep = [], plain = false) {
  const { map, donor } = readMap(name, plain), stock = map.donor, l = stock.toLowerCase(), own = stage !== '0', out = new Map(), lift = own ? 0 : 100;
  const plan = lay(map, donor, own ? stage : 'A'), group = T.parseGroups(fs.readFileSync(path.join(GAME, PAK, 'TRACKSHAREGROUP.GRP')));
  if ([...B.stockTrds().keys()].some(f => f.split('/')[1] === name.toLowerCase())) throw new Error(`${name} is the name of a stock track`);
  // 1. The donor's own small files under the new name, as a start.
  const physics = readArchive(`${PAK}${stock}_Physics.bff`, () => true), scene = readArchive(`${PAK}${stock}.bff`, n => !/\.(meb|imb|bmt|dds|vhf)$/.test(n) && B.rename(n, stock, name)), cams = readArchive(CAMERAS, n => n.startsWith('animation/') && B.rename(n, stock, name));
  for (const [n, data] of [...physics, ...scene, ...cams]) { const to = B.rename(n, stock, name); if (to) out.set(to, B.renamed(data, n, to)); }
  const put = (f, data) => { if (!out.has(f)) throw new Error('the donor has no ' + f); if (!keep.some(k => f.includes(k))) out.set(f, data); }, text = f => out.get(f).toString('latin1'), low = f => { const x = `tracks/${f}`; const d = physics.get(x) || scene.get(x); if (!d) throw new Error('the donor has no ' + x); return d; };
  // 2. What the wheels feel.
  const solids = new Map(); for (const s of plan.near.solids) { const g = solids.get(s.surface) || { surface: s.surface, positions: [], indices: [] }, first = g.positions.length / 3; solids.set(s.surface, g); s.positions.forEach((v, i) => g.positions.push(i % 3 === 1 ? v + lift : v)); s.indices.forEach(i => g.indices.push(i + first)); }
  put(`Tracks/${name}/Physics/${name}.csm`, P.writeCsm([...solids.values()]));
  const high = p => ({ ...p, pos: [p.pos[0], p.pos[1] + lift, p.pos[2]] });
  put(`Tracks/_Data/AIW/${name}.aiw`, latin(T.newLap(low(`_data/aiw/${l}.aiw`).toString('latin1'), plan.loop.map(high), plan.places.map(high), plan.sectors)));
  put(`Tracks/${name}/Physics/triggers.xml`, latin(T.moveTriggers(text(`Tracks/${name}/Physics/triggers.xml`), Object.fromEntries(Object.entries(plan.lines).map(([k, v]) => [k, high(v)])))));
  put(`Tracks/_Data/LiveTrack/${name}.mrdf`, liveTrack(low(`_data/livetrack/${l}.mrdf`), `tracks/_data/livetrack/${l}.mrdf`, `Tracks/_Data/LiveTrack/${name}.mrdf`, map.size));
  // 3. What is seen and what stands about.
  if (own) {
    const main = S.read(low(`${l}/${l}.sgb64`)), lights = S.read(low(`${l}/${l}_lights.sgb64`)), ours = meshes(name, donor, plan, out), { objects, lamps } = props(donor, main, lights, plan);
    put(`Tracks/${name}/${name}.sgb64`, S.write(S.arrange([...ours, ...objects])));
    put(`Tracks/${name}/${name}_lights.sgb64`, S.write(S.arrange(lamps.length ? lamps : [S.move(lights.objects[0], { pos: [0, 30, 0] })]))); // a light file is never empty in stock
    put(`Cameras/${name}.xml`, latin(cameras(text(`Cameras/${name}.xml`), map.size, plan.cams)));
    put(`Tracks/_Data/Audio/${name}.lsd`, latin(text(`Tracks/_Data/Audio/${name}.lsd`).replace(/(<prop name="SoundName" data="[^"]*(?:crowd|tannoy)[^"]*" \/>(?:(?!name="Volume")[^])*name="Volume" data=")[^"]*/g, (_, a) => a + '0'))); // nobody is here
  }
  const cones = [...plan.cones]; if (!cones.length) for (const x of [-1, 1]) cones.push({ model: donor.cones.green, at: [8, 0, -100 + 20 * x], turn: 0 }); // at least a gate at the start line
  const env = `Tracks/_Data/Dynamic/Physics/${name}.env.xml`, heavy = `Tracks/${name}/Physics/dynamic_collisions.xml`;
  put(env, latin(T.writeEnv(text(env), cones.map(c => { const a = c.turn * Math.PI / 180, s = Math.sin(a), k = Math.cos(a); return { model: c.model, m: [k, 0, -s, 0, 0, 1, 0, 0, s, 0, k, 0, c.at[0], c.at[1] + lift, c.at[2], 1] }; }))));
  put(heavy, latin([...new Set(cones.map(c => c.model))].reduce((s, m) => B.setMass(s, m, map.coneMass), text(heavy))));
  out.set(`Tracks/${name}/${name}.trd`, trd(map, donor, plan, own));
  // 4. The donor's archives under the new name: they hold every stock material, picture and prop we use.
  if (group.names.some(n => [name, stock].some(x => n.toLowerCase() === x.toLowerCase() + '.bff'))) throw new Error('the donor shares archives with other tracks, or the name is taken');
  for (const [a, b] of [['', ''], ...SEASONS.map(s => [s + '_', '']), ['', '_Physics']]) { const from = `${PAK}${a}${stock}${b}.bff`; if (!fs.existsSync(path.join(GAME, from))) throw new Error('no ' + from); out.set(`${PAK}${a}${name}${b}.bff`, { copy: from }); }
  // 5. Our own pictures and materials.
  if (own && ART.own(map)) { const art = ART.pack(map, console.log); out.set(art.file, art.data); }
  return { map, donor, plan, out };
}

// Writes the plan. The folder belongs to this tool alone, so files of an earlier build that are no longer needed go.
function writeAll(root, plan) {
  const walk = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]) : [], have = walk(root).map(f => path.relative(root, f).replace(/\\/g, '/'));
  const foreign = have.find(f => !/^(animation|Cameras|GUI|Pakfiles|Tracks)\//.test(f)); if (foreign) throw new Error(`${root} holds ${foreign}, which no build made. Choose another --out`);
  for (const f of have) if (!plan.has(f)) fs.rmSync(path.join(root, f));
  let bytes = 0;
  for (const [f, item] of plan) {
    const to = path.join(root, f); fs.mkdirSync(path.dirname(to), { recursive: true });
    if (Buffer.isBuffer(item)) { fs.writeFileSync(to, item); bytes += item.length; continue; }
    const from = path.join(GAME, item.copy), a = fs.statSync(from), b = fs.existsSync(to) && fs.statSync(to); bytes += a.size;
    if (!b || a.size !== b.size || Math.abs(a.mtimeMs - b.mtimeMs) > 2000) fs.copyFileSync(from, to);
  }
  return bytes;
}

function main() {
  const args = process.argv.slice(2), has = f => { const i = args.indexOf(f); return i >= 0 && !!args.splice(i, 1); }, listed = has('--list'), plain = has('--stock-pictures'), take = (f, other) => { const i = args.indexOf(f); return i < 0 ? other : args.splice(i, 2)[1]; }, stage = String(take('--stage', 'C')).toUpperCase(), keep = take('--keep', '').split(',').filter(Boolean), base = path.resolve(take('--out', path.join(MOD, 'build/maps'))), [name] = args;
  if (!name || args.length > 1 || !'0ABC'.includes(stage) || stage.length !== 1) throw new Error('usage: map-build.js <Name> [--stage 0|A|B|C] [--keep <words>] [--out <dir>] [--list] [--stock-pictures]');
  const inside = (a, b) => (path.resolve(a) + path.sep).toLowerCase().startsWith((path.resolve(b) + path.sep).toLowerCase()); if (inside(base, GAME) && !inside(base, path.join(MOD, 'build/maps'))) throw new Error('--out must be build/maps or outside the game folder');
  const { map, plan, out } = build(name, stage, keep, plain); for (const [f, data] of pictures(map, plan)) out.set(f, data);
  if (stage >= 'B' && map.ownGroup) out.set(`GUI/TrackPhotos/${map.ownGroup}.dds`, photo(name, f => out.get(f), map));
  const bytes = writeAll(path.join(base, name), out);
  const lists = inside(base, path.join(MOD, 'build/maps')) ? path.join(MOD, 'build/lists') : path.join(base, 'lists'), list = path.join(lists, `tracklist.${name}.add.txt`); if (listed) { fs.mkdirSync(path.dirname(list), { recursive: true }); fs.writeFileSync(list, `Tracks\\${name}\\@${name}.trd\r\n`); }
  console.log(`${map.title}: stage ${stage}${keep.length ? ', donor files kept: ' + keep.join(', ') : ''}, ${out.size} files, ${(bytes / 2 ** 20).toFixed(1)} MB in ${path.join(base, name)}`);
  if (stage !== '0') console.log(`lot ${map.size.join(' x ')} m, lap ${Math.round(plan.lap)} m, ${plan.props.length} props, ${plan.cones.length} cones, ${[...out.keys()].filter(f => f.endsWith('.meb')).length} meshes of our own`);
  if (base.toLowerCase() === path.join(MOD, 'build/maps').toLowerCase()) console.log(fs.existsSync(list) ? 'in the track list' : 'not in the track list yet: add --list');
}
module.exports = { readMap, build, looks, cameras };
if (require.main === module) try { main(); } catch (e) { console.error('map-build: ' + e.message); process.exitCode = 1; }
