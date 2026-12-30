// Builds a new drift track entry from a stock venue. Reads the game's archives, writes only under build/.
//   node --no-warnings --experimental-ffi tools/track-build.js [name ...] [--plain] [--stock-lap] [--out <dir>]
//   node --no-warnings --experimental-ffi tools/track-build.js --limits-off <Stock_Track> [--out <dir>]
//   node tools/track-build.js --list <name ...> [--out <dir>]
// Default: every track in tracks/. Each build replaces the one before, so naming one track builds only that one.
// --plain keeps the stock props, to test the new entry on its own.
// --stock-lap keeps the stock lap and timing lines on a lot ("lap" in its course) and moves only the start places, as on the other tracks.
// The archives are plain copies of the stock ones. So the donor must not share archives with other tracks (docs/track.md).
// --list builds nothing: it only sets which of the tracks already built are in the game's track list. Quick way to test one alone.
// --limits-off builds no new track, only the stock .trd with cut-track and wrong-way checks switched off.
'use strict';
const fs = require('fs'), path = require('path');
const bff = require('./bff.js'), T = require('./track-lib.js');
const { isHrdf, restamp } = require('./vdfm.js');
const { MOD, readSpec, readArchive, loadVenue, build } = require('./track-course.js');

const { GAME } = bff, TRACKS = 'Pakfiles/TRACKS', SEASONS = ['SPR_', 'SUM_', 'AUT_', 'WIN_', 'SNO_'];
const STAYS = /\.(meb|imb|bmt|dds|vhf)$/; // the scene names these by full stock path, so they stay in the stock archive
const CASE = { tracks: 'Tracks', _data: '_Data', aiw: 'AIW', dynamic: 'Dynamic', physics: 'Physics', livetrack: 'LiveTrack', track_cut: 'Track_Cut', cameras: 'Cameras', audio: 'Audio', crowds: 'Crowds', tracklights: 'TrackLights', gui: 'GUI', tracklogos: 'TrackLogos', trackphotos: 'TrackPhotos', trackmaps: 'TrackMaps', trackmaps3d: 'TrackMaps3D' };
const CAMERAS = 'Pakfiles/HRDFPERSISTENT.bff'; // grid and pre-race camera files, all 154 listed stock tracks have the four of them
const IMAGES = { 'Pakfiles/GUITRACKLOGOS.bff': /^gui\/tracklogos\//, 'Pakfiles/GUITRACKMAPS.bff': /^gui\/trackmaps(3d)?\//, 'Pakfiles/GUITRACKPHOTOS.bff': /^gui\/trackphotos\// };

// tracks/long_beach/long_beach_lights.sgb64 -> Tracks/Drift_Long_Beach/Drift_Long_Beach_lights.sgb64, or null if the name is not the track's own
function rename(file, stock, name) {
  const l = stock.toLowerCase(), parts = file.split('/'), own = new RegExp(`^${l}(?=$|\\.|_lights\\.|_extra\\.)`);
  if (STAYS.test(file) && !file.startsWith('gui/') || !parts.some(p => own.test(p))) return null;
  return parts.map(p => own.test(p) ? p.replace(own, name) : CASE[p] || p).join('/');
}

// Some binary files hold a hash of their own path, so a renamed copy needs a new one.
const renamed = (data, from, to) => isHrdf(data) ? restamp(data, from, to) : data;

function setProp(trd, key, value) {
  const re = new RegExp(`(<prop name="${key}" data=")[^"]*(")`);
  if (!re.test(trd)) throw new Error(`the .trd has no "${key}"`);
  return trd.replace(re, (_, a, b) => a + value + b);
}

// The game reads these two switches, but no stock track sets them, so they need a declaration as well.
function limitsOff(trd) {
  const eol = trd.includes('\r\n') ? '\r\n' : '\n', keys = ['Wrong way disabled', 'Cut track disabled'];
  const add = (text, after, line) => { const m = text.match(after); if (!m) throw new Error('unexpected .trd layout'); return text.replace(after, all => all + keys.map(k => m[1] + line(k) + eol).join('')); };
  trd = add(trd, /([ \t]*)<prop name="Setup group" type="String" \/>\r?\n/, k => `<prop name="${k}" type="Bool" />`);
  return add(trd, /([ \t]*)<prop name="Setup group" data="[^"]*" \/>\r?\n/, k => `<prop name="${k}" data="true" />`);
}

// Weight of one model in dynamic_collisions.xml. The game hands it to PhysX as it is (0x133A450, 0x1342AB0).
function setMass(xml, model, kg) {
  const re = new RegExp(`(<PxRigidDynamic>\\s*<Name>${model}</Name>(?:(?!</PxRigidDynamic>)[^])*?<Mass>)[^<]*`);
  if (!re.test(xml)) throw new Error('no mass for ' + model);
  return xml.replace(re, (_, a) => a + kg.toFixed(6));
}

// While the mod is installed the game's BOOTFLOW.bff is not the stock one, so the unpacked copy comes first.
let trds;
function stockTrds() {
  const dir = path.join(MOD, 'extracted/BOOTFLOW');
  return trds ||= fs.existsSync(path.join(dir, 'tracks'))
    ? new Map(fs.readdirSync(path.join(dir, 'tracks'), { recursive: true }).map(f => 'tracks/' + f.replace(/\\/g, '/')).filter(f => f.endsWith('.trd')).map(f => [f.toLowerCase(), fs.readFileSync(path.join(dir, f))]))
    : readArchive('Pakfiles/BOOTFLOW.bff', n => n.endsWith('.trd'));
}
const stockTrd = stock => { const l = stock.toLowerCase(), d = stockTrds().get(`tracks/${l}/${l}.trd`); if (!d) throw new Error('no stock track ' + stock); return d.toString('latin1'); };

function trackFiles(spec, { plain, stockLap } = {}) {
  const { name, stock } = spec, l = stock.toLowerCase(), out = new Map(), latin = s => Buffer.from(s, 'latin1');
  const onDisk = fs.readdirSync(path.join(GAME, TRACKS)), archive = n => onDisk.find(f => f.toLowerCase() === (n + '.bff').toLowerCase());
  if ([...stockTrds().keys()].some(f => f.split('/')[1] === name.toLowerCase())) throw new Error(`${name} is the name of a stock track`);
  const venue = loadVenue(stock), course = build(spec, venue);
  if (course.errors.length) throw new Error('the course has problems, see tools/track-map.js:\n  ' + course.errors.join('\n  '));

  // Per-track data under the new name.
  const scene = readArchive(`${TRACKS}/${archive(stock)}`, n => !STAYS.test(n) && rename(n, stock, name));
  const cameras = readArchive(CAMERAS, n => n.startsWith('animation/') && rename(n, stock, name));
  for (const [n, data] of [...venue.files, ...scene, ...cameras]) { const to = rename(n, stock, name); if (to) out.set(to, renamed(data, n, to)); }
  for (const [bff, want] of Object.entries(IMAGES)) for (const [n, data] of readArchive(bff, n => want.test(n) && path.posix.basename(n) === l + '.dds')) out.set(rename(n, stock, name), data);

  let trd = setProp(setProp(stockTrd(stock), 'Name', name), 'ScenegraphFile', name + '.sgx');
  for (const [k, v] of Object.entries(spec.trd)) trd = setProp(trd, k, v);
  const ownLap = !plain && !stockLap && course.lap; if (ownLap) trd = setProp(trd, 'Length', Math.round(ownLap.length));
  out.set(`Tracks/${name}/${name}.trd`, latin(limitsOff(trd)));
  if (!plain) {
    out.set(`Tracks/_Data/Dynamic/Physics/${name}.env.xml`, latin(T.writeEnv(venue.env, course.props)));
    if (spec.start) out.set(`Tracks/_Data/AIW/${name}.aiw`, latin(ownLap ? T.newLap(venue.aiw, ownLap.loop, course.places, ownLap.sectors) : T.moveStart(venue.aiw, course.places)));
    if (ownLap) { const f = `Tracks/${name}/Physics/triggers.xml`; out.set(f, latin(T.moveTriggers(out.get(f).toString('latin1'), ownLap.lines))); }
    if (spec.coneMass) {
      const f = `Tracks/${name}/Physics/dynamic_collisions.xml`;
      out.set(f, latin([...new Set(course.added.map(p => p.model))].reduce((s, m) => setMass(s, m, spec.coneMass), out.get(f).toString('latin1'))));
    }
  }

  // Archives, all opened by track name. For the scene the game looks in the share group file; a name that file does not
  // know gets its season archive and its own <name>.bff and nothing else, as stock Long_Beach does. A donor with shared
  // parents would miss those, so it is refused. That way the group file stays stock.
  const groups = T.parseGroups(fs.readFileSync(path.join(GAME, TRACKS, 'TRACKSHAREGROUP.GRP')));
  if (groups.names.some(n => n.toLowerCase() === name.toLowerCase() + '.bff')) throw new Error(name + ' is in the share group file');
  const sources = [...['', ...SEASONS].map(s => [s + name, archive(s + stock)]), [name + '_Physics', archive(stock + '_Physics')]].filter(([, f]) => f).map(([n, f]) => [n, T.withParents(groups, f).map(p => `${TRACKS}/${p}`)]);
  if (sources.length !== 7) throw new Error(`${stock} has ${sources.length} archives, expected 7: plain, five seasons, physics`);
  const shared = sources.find(([, from]) => from.length > 1); if (shared) throw new Error(`${stock} shares archives with other tracks: ${shared[1].join(', ')}. Choose a donor that has its own.`);
  for (const [n, from] of sources) out.set(`${TRACKS}/${n}.bff`, { copy: from[0] });
  return { out, course };
}

// Bring a folder in line with the plan. Copies that are already there are kept, the big archive is half a gigabyte.
// Files that are not in the plan are deleted, so the folder must be one of our own.
function writeAll(root, plan) {
  const have = fs.existsSync(root) ? fs.readdirSync(root, { recursive: true, withFileTypes: true }).filter(e => !e.isDirectory()).map(e => path.relative(root, path.join(e.parentPath, e.name)).replace(/\\/g, '/')) : [];
  const foreign = have.find(f => !/^(animation|Cameras|GUI|Pakfiles|Tracks)\//i.test(f));
  if (foreign) throw new Error(`${root} holds files that no build made, such as ${foreign}. Choose another --out folder.`);
  for (const f of have) if (!plan.has(f)) fs.rmSync(path.join(root, f));
  if (have.length) for (const e of fs.readdirSync(root, { recursive: true, withFileTypes: true }).filter(e => e.isDirectory()).map(e => path.join(e.parentPath, e.name)).sort((a, b) => b.length - a.length)) if (!fs.readdirSync(e).length) fs.rmdirSync(e);
  let bytes = 0;
  for (const [f, item] of plan) {
    const to = path.join(root, f); fs.mkdirSync(path.dirname(to), { recursive: true });
    if (Buffer.isBuffer(item)) { fs.writeFileSync(to, item); bytes += item.length; continue; }
    const from = path.join(GAME, item.copy), a = fs.statSync(from), b = fs.existsSync(to) && fs.statSync(to);
    if (!b || a.size !== b.size || Math.abs(a.mtimeMs - b.mtimeMs) > 2000) fs.copyFileSync(from, to);
    bytes += a.size;
  }
  return bytes;
}

module.exports = { rename, renamed, setProp, setMass, limitsOff, stockTrd, stockTrds, trackFiles };

function main() {
  const args = process.argv.slice(2), take = f => { const i = args.indexOf(f); return i < 0 ? null : args.splice(i, 2)[1]; }, flag = f => { const i = args.indexOf(f); return i >= 0 && !!args.splice(i, 1); };
  const outDir = take('--out'), base = outDir ? path.resolve(outDir) : path.join(MOD, 'build'), loose = take('--limits-off'), plain = flag('--plain'), stockLap = flag('--stock-lap');
  const inside = (a, b) => (path.resolve(a) + path.sep).toLowerCase().startsWith((path.resolve(b) + path.sep).toLowerCase());
  if (inside(base, GAME) && !inside(base, path.join(MOD, 'build'))) throw new Error('--out must be under _DriftMod/build or outside the game folder: a build deletes what it does not know');
  const plan = new Map(), lines = [], built = [], listOnly = flag('--list'), line = name => `Tracks\\${name}\\@${name}.trd`;
  if (listOnly) for (const name of args) {
    if (!fs.existsSync(path.join(base, 'tracks/Tracks', name, name + '.trd'))) throw new Error(name + ' is not built');
    const spec = readSpec(name); lines.push(line(spec.name)); built.push(spec);
  } else if (loose) {
    const l = loose.toLowerCase(); plan.set(`tracks/${l}/${l}.trd`, Buffer.from(limitsOff(stockTrd(loose)), 'latin1'));
  } else for (const name of args.length ? args : fs.readdirSync(path.join(MOD, 'tracks')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5))) {
    const spec = readSpec(name), { out, course } = trackFiles(spec, { plain, stockLap });
    for (const [k, v] of out) { if (plan.has(k)) throw new Error('two tracks both change ' + k); plan.set(k, v); }
    lines.push(line(spec.name)); built.push(spec);
    console.log(`${spec.name}: ${out.size} files, ${plain ? 'stock props' : `${course.props.length} props (${course.added.length} new)`}${course.lap && !plain ? stockLap ? ', stock lap' : `, own lap of ${Math.round(course.lap.length)} m` : ''}`);
  }
  if (!listOnly) console.log(`${plan.size} files, ${(writeAll(path.join(base, 'tracks'), plan) / 2 ** 20).toFixed(1)} MB in ${path.join(base, 'tracks')}`);
  fs.mkdirSync(path.join(base, 'lists'), { recursive: true });
  const list = path.join(base, 'lists', 'tracklist.add.txt');
  if (lines.length) fs.writeFileSync(list, lines.join('\r\n') + '\r\n'); else fs.rmSync(list, { force: true });
  // Force feedback: the game feels less road noise on the tracks named in this file. A copy of such a track needs a record too (docs/menu-assets.md).
  const quiet = fs.readFileSync(path.join(MOD, 'extracted/PHYSICSPERSISTENT/vehicles/physics/ffb/ffb_specialize.rg'), 'latin1'), wheel = path.join(base, 'lists', 'ffb_specialize.add.txt');
  const records = built.filter(s => new RegExp(`^RECORD ${s.stock} scanned_track\\b`, 'm').test(quiet)).map(s => `RECORD ${s.name} scanned_track\r\n\tname "${s.name}"\r\n`);
  if (records.length) fs.writeFileSync(wheel, records.join('')); else fs.rmSync(wheel, { force: true });
  console.log('in the track list: ' + (lines.join(', ') || 'no new track'));
}

if (require.main === module) try { main(); } catch (e) { console.error('track-build: ' + e.message); process.exitCode = 1; }
