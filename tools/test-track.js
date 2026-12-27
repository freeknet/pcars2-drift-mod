// Checks the track tools against the stock files, then checks what is in build/tracks: one track or both. Reads only.
//   node --no-warnings --experimental-ffi tools/test-track.js [--out <dir>]
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const bff = require('./bff.js'), T = require('./track-lib.js');
const { MOD, readSpec, readArchive, loadVenue, build } = require('./track-course.js');
const { rename, renamed, setMass, stockTrd, stockTrds } = require('./track-build.js');

const i = process.argv.indexOf('--out'), base = i > 0 ? path.resolve(process.argv[i + 1]) : path.join(MOD, 'build'), root = path.join(base, 'tracks');
let bad = 0; const ok = (what, pass, more = '') => { if (!pass) bad++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${what}${more ? ': ' + more : ''}`); };
const walk = (d, rel = '') => fs.readdirSync(path.join(d, rel), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d, rel + e.name + '/') : [rel + e.name]);
const sha = f => { const h = crypto.createHash('sha256'), fd = fs.openSync(f, 'r'), b = Buffer.alloc(2 ** 22); for (let n; (n = fs.readSync(fd, b, 0, b.length, null));) h.update(b.subarray(0, n)); fs.closeSync(fd); return h.digest('hex'); };
const props = trd => Object.fromEntries([...trd.matchAll(/<prop name="([^"]+)" data="([^"]*)"/g)].map(m => [m[1], m[2]]));

// 1. Readers and writers against stock files.
const tracks = fs.readdirSync(path.join(bff.GAME, 'Pakfiles/TRACKS')).filter(f => /_physics\.bff$/i.test(f)).map(f => f.replace(/_physics\.bff$/i, ''));
let envs = 0, same = 0, total = 0, most = 0;
for (const t of tracks) for (const d of readArchive(`Pakfiles/TRACKS/${t}_Physics.bff`, n => n.endsWith('.env.xml')).values()) {
  const s = d.toString('latin1'), p = T.parseEnv(s), n = +(s.match(/Object Array" elements="(\d+)/) || [])[1] || 0;
  if (!n) continue;
  envs++; total += n; most = Math.max(most, n); if (p.length === n && T.writeEnv(s, p) === s) same++;
}
ok('stock prop files come back byte for byte', same === envs, `${same} of ${envs}, ${total} props, at most ${most} in one track`);
const groups = T.parseGroups(fs.readFileSync(path.join(bff.GAME, 'Pakfiles/TRACKS/TRACKSHAREGROUP.GRP'))), inGroups = n => groups.names.some(x => x.toLowerCase() === (n + '.bff').toLowerCase());
ok('stock share group file reads to its end', groups.names.length > 0, `${groups.names.length} names, ${groups.pairs.length} pairs`);
const usedIds = new Map(); // track number -> stock tracks that have it, listed or not
for (const [f, d] of stockTrds()) { const k = +props(d.toString('latin1')).XLASTID; usedIds.set(k, [...usedIds.get(k) || [], f.split('/')[1]]); }

// 2. The build.
const files = walk(root), lower = new Set(files.map(f => f.toLowerCase())), list = path.join(base, 'lists/tracklist.add.txt');
const lines = fs.existsSync(list) ? fs.readFileSync(list, 'latin1').split('\r\n').filter(Boolean) : [];
ok('the build holds files', files.length > 0, files.length + ' files');
const names = lines.map(l => l.split('\\')[1]), specs = names.map(readSpec), own = specs.map(() => new Map()); // own: files the stock track has under its own name -> archive
const held = new Map(), ours = new Set(files.map(f => f.toLowerCase())); let archives = 0; // ours: already installed
for (const f of walk(path.join(bff.GAME, 'Pakfiles') + '/')) if (/\.bff$/i.test(f) && !ours.has(('Pakfiles/' + f).toLowerCase())) { const pak = bff.open('Pakfiles/' + f); archives++; for (const e of pak.entries) { const n = e.name.replace(/\\/g, '/').toLowerCase(); if (lower.has(n)) held.set(n, f); if (!/^(Vehicles|Crowds|TRACKS\/livegrass)|^BOOTFLOW/i.test(f)) specs.forEach((s, k) => { if (rename(n, s.stock, s.name)) own[k].set(n, f); }); } pak.close(); }
if (lines.length) ok(`no built path exists in any of ${archives} stock archives`, !held.size, [...held].slice(0, 5).join(' '));
// Files under the new name can only be our own from an earlier install.
const clash = files.filter(f => !names.some(n => f.includes(n)) && fs.existsSync(path.join(bff.GAME, f)) && sha(path.join(bff.GAME, f)) !== sha(path.join(root, f)));
ok('no built file would replace a different file in the game folder', !clash.length, clash.join(' '));

for (const [nr, line] of lines.entries()) {
  const [, name] = line.match(/^Tracks\\([^\\]+)\\@\1\.trd$/) || []; ok('list line ' + line, name && files.includes(`Tracks/${name}/${name}.trd`)); if (!name) continue;
  const spec = readSpec(name), read = f => fs.readFileSync(path.join(root, f)), venue = loadVenue(spec.stock), trd = read(`Tracks/${name}/${name}.trd`).toString('latin1');
  const a = props(stockTrd(spec.stock)), b = props(trd), changed = Object.keys(b).filter(k => a[k] !== b[k]);
  ok(`${name}: DLC ID is stock`, a['DLC ID'] === b['DLC ID'], JSON.stringify(b['DLC ID'] ?? '(none)'));
  const allowed = new Set(['Name', 'ScenegraphFile', 'Wrong way disabled', 'Cut track disabled', ...Object.keys(spec.trd)]);
  ok(`${name}: only the intended .trd fields differ`, changed.every(k => allowed.has(k)) && Object.keys(a).every(k => k in b), changed.join(', '));
  ok(`${name}: scene name is unique and matches the folder`, b.ScenegraphFile === name + '.sgx');
  // The game turns numbers above 214 into 213 (0x633851).
  const id = +b.XLASTID; ok(`${name}: track number ${id} is free and at most 214`, id > 0 && id <= 214 && !usedIds.has(id) && !specs.some((s, k) => k !== nr && +s.trd.XLASTID === id));
  const shown = ['TrackName', 'ShortTrackName', 'Track_Location', 'Track_Variation', 'Track Description']; // text without a translation is shown as written (0x641BF0)
  ok(`${name}: names on screen read well`, shown.every(k => /^[A-Z][A-Za-z0-9 ,]{2,62}$/.test(b[k])), shown.map(k => b[k]).join(' | '));
  ok(`${name}: no space in the names that make paths`, [b.Name, b.ScenegraphFile, b['Track Group'], b['Track Properties File']].every(v => !/\s/.test(v)) && b.Name === name);

  // Every per-name file the stock track has must exist under the new name, unchanged unless we meant to change it.
  const edited = [`Tracks/_Data/Dynamic/Physics/${name}.env.xml`, `Tracks/_Data/AIW/${name}.aiw`, `Tracks/${name}/Physics/dynamic_collisions.xml`], want = new Map();
  for (const src of new Set(own[nr].values())) for (const [n, d] of readArchive('Pakfiles/' + src, n => own[nr].get(n) === src)) { const to = rename(n, spec.stock, name); want.set(to, renamed(d, n, to)); }
  const wrong = [...want].filter(([f, d]) => !files.includes(f) || (!edited.includes(f) && !d.equals(read(f)))).map(([f]) => f);
  ok(`${name}: ${want.size} files under the stock track's name in ${new Set(own[nr].values()).size} archives, all have a copy, contents as stock except path hash, props, AI file and cone weight`, !wrong.length, wrong.join(' '));
  const text = d => d.toString('latin1').split(/\r?\n/), A = text(want.get(edited[1])), B = text(read(edited[1])), diff = B.filter((l, k) => l !== A[k]);
  ok(`${name}: AI file differs from stock in ${diff.length} line(s)`, A.length === B.length && diff.length <= 1, diff.join(' '));

  // Props.
  const env = read(edited[0]).toString('latin1'), P = T.parseEnv(env), n = +env.match(/Object Array" elements="(\d+)/)[1], fresh = P.filter(p => !venue.env.includes(p.raw));
  ok(`${name}: prop count matches the header`, n === P.length && (env.match(/<data class="EnvironmentObject"/g) || []).length === n, `${n} props, ${fresh.length} new`);
  ok(`${name}: ids and names are unique`, new Set(P.map(p => p.id)).size === n && new Set(P.map(p => p.name)).size === n);
  ok(`${name}: every model has a collision shape`, P.every(p => venue.models.has(p.model)), [...new Set(P.map(p => p.model))].join(' '));
  const donor = s => T.withParents(groups, s + '.bff').map(n => 'Pakfiles/TRACKS/' + n), reach = donor(spec.stock);
  const meshes = new Set(reach.flatMap(r => { const pak = bff.open(r), m = pak.entries.map(e => e.name.replace(/\\/g, '/').toLowerCase()); pak.close(); return m; }));
  ok(`${name}: every model has a mesh in the archives this track loads`, P.every(p => meshes.has(`tracks/_data/dynamic/${p.model.toLowerCase()}.meb`)), reach.map(r => path.basename(r)).join(' + '));
  let worst = 0, tilt = 0, det = 0;
  for (const p of fresh) { const h = venue.ground.near(p.m[12], p.m[14], p.m[13]), m = p.m; worst = Math.max(worst, h ? Math.abs(h.y - m[13]) : 99); tilt = Math.max(tilt, Math.acos(Math.min(1, m[4] * h.n[0] + m[5] * h.n[1] + m[6] * h.n[2])) * 180 / Math.PI); det = Math.max(det, Math.abs(1 - (m[0] * (m[5] * m[10] - m[6] * m[9]) - m[1] * (m[4] * m[10] - m[6] * m[8]) + m[2] * (m[4] * m[9] - m[5] * m[8])))); }
  ok(`${name}: new props stand on the collision surface`, worst < 0.005 && tilt < 0.5 && det < 1e-4, `height error at most ${(worst * 1000).toFixed(2)} mm, tilt ${tilt.toFixed(2)} degrees`);

  // The course. Lap distances are the ones the AI file stores for its waypoints, about 5 m apart.
  if (fresh.length) {
    const c = build(spec, venue), spot = p => p.raw ? [p.m[12], p.m[14]] : [p.x, p.z], aiw = read(edited[1]).toString('latin1');
    ok(`${name}: the course has no problems and the build holds its props`, !c.errors.length && P.length === c.props.length && P.every((p, k) => Math.hypot(p.m[12] - spot(c.props[k])[0], p.m[14] - spot(c.props[k])[1]) < 0.01), [`narrowest ${c.narrowest.free.toFixed(1)} m`, `nearest barrier ${c.tight.toFixed(2)} m`, ...c.errors].join(', '));
    const lap = +aiw.match(/lap_length=\(?([\d.]+)/i)[1], behind = +aiw.match(/RaceType="TimeAttack"\r?\nDistanceBehindGrid=([\d.]+)/)[1], grid = aiw.match(/GridIndex=0\r?\nPos=\(([^)]*)/)[1].split(',').map(Number);
    const along = (x, z) => venue.ai.reduce((b, w) => { const d = Math.hypot(w.pos[0] - x, w.pos[2] - z); return d < b[0] ? [d, w.score[1]] : b; }, [Infinity])[1], gate = c.added.filter(p => p.group === 'START');
    const run = ((along((gate[0].x + gate[1].x) / 2, (gate[0].z + gate[1].z) / 2) - along(grid[0], grid[2]) + behind) % lap + lap) % lap;
    ok(`${name}: time trial starts 25 to 60 m before the START gate`, run > 25 && run < 60, `about ${run.toFixed(0)} m, if counted from the first grid place`);
  }

  const weight = d => d.toString('latin1').replace(/(<Mass>)[^<]*/g, '$1'), heavy = want.get(edited[2]).toString('latin1'), now = read(edited[2]).toString('latin1'), light = fresh.length && spec.coneMass;
  ok(`${name}: ${light ? `only the new cones weigh ${spec.coneMass} kg` : 'weights are stock'}`, now === (light ? [...new Set(fresh.map(p => p.model))].reduce((x, m) => setMass(x, m, spec.coneMass), heavy) : heavy) && weight(want.get(edited[2])) === weight(read(edited[2])));

  // Archives: byte copies, or new ones that hold every file of the donor's, in order, with the track's own files swapped in.
  const G = f => 'Pakfiles/TRACKS/' + f + '.bff', seven = ['', 'SPR_', 'SUM_', 'AUT_', 'WIN_', 'SNO_'].map(x => [x + name, donor(x + spec.stock)]).concat([[name + '_Physics', donor(spec.stock + '_Physics')]]);
  ok(`${name}: all seven archives are there, and the group file does not know them`, seven.every(([f]) => files.includes(G(f)) && !inGroups(f)), `${(seven.reduce((n, [f]) => n + fs.statSync(path.join(root, G(f))).size, 0) / 2 ** 20).toFixed(0)} MB`);
  if (sha(path.join(root, G(name + '_Physics'))) === sha(path.join(bff.GAME, seven[6][1][0]))) {
    ok(`${name}: the archives are exact copies and the donor has no parent archive`, seven.every(([f, from]) => from.length === 1 && sha(path.join(root, G(f))) === sha(path.join(bff.GAME, from[0]))));
    continue;
  }
  const slash = n => n.replace(/\\/g, '/').toLowerCase(), digest = d => crypto.createHash('md5').update(d).digest('hex');
  for (const [f, from] of seven) {
    const pak = bff.open(path.join(root, G(f))), have = pak.entries.map(e => slash(e.name)), lost = [], other = [], order = [[], []], tables = []; let at = 0, swapped = 0;
    const mine = new Map(pak.entries.map(e => [slash(e.name), e]));
    for (const p of from) {
      const src = bff.open(p), runs = T.runTable(path.join(bff.GAME, p)), end = runs.reduce((n, r) => n + r[1], 0);
      src.entries.forEach((e, i) => {
        const to = rename(slash(e.name), spec.stock, name), own = to && files.includes(to), n = own ? to.toLowerCase() : slash(e.name); order[i < end ? 0 : 1].push(n); if (own) swapped++;
        if (!mine.has(n)) lost.push(n); else if (digest(pak.read(mine.get(n))) !== digest(own ? read(to) : src.read(e))) other.push(n);
      });
      tables.push(...runs.map(([first, count]) => [first + at, count])); at += end; src.close();
    }
    pak.close();
    ok(`${name}: ${f}.bff = ${from.map(p => path.basename(p, '.bff')).join(' + ')}`, !lost.length && !other.length && new Set(have).size === have.length && have.join() === order.flat().join() && JSON.stringify(T.runTable(path.join(root, G(f)))) === JSON.stringify(tables),
      [`${have.length} files, ${tables.length} runs, ${swapped} under the new name`, ...lost.slice(0, 3).map(n => 'missing ' + n), ...other.slice(0, 3).map(n => 'different ' + n)].join(', '));
  }
}
console.log(bad ? bad + ' check(s) FAILED' : 'all checks passed'); process.exitCode = bad ? 1 : 0;
