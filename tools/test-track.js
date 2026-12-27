// Checks the track tools against the stock files, then checks what is in build/tracks. Reads only.
//   node --no-warnings --experimental-ffi tools/test-track.js [--out <dir>]
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const bff = require('./bff.js'), T = require('./track-lib.js');
const { MOD, readSpec, readArchive, loadVenue } = require('./track-course.js');
const { rename, renamed, stockTrd, stockTrds } = require('./track-build.js');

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
const grpFile = path.join(bff.GAME, 'Pakfiles/TRACKS/TRACKSHAREGROUP.GRP'), grp = fs.readFileSync(grpFile), stockG = T.parseGroups(grp);
ok('stock share group file comes back byte for byte', T.buildGroups(stockG).equals(grp), `${stockG.names.length} names, ${stockG.pairs.length} pairs`);

// 2. The build.
const files = walk(root), lower = new Set(files.map(f => f.toLowerCase())), list = path.join(base, 'lists/tracklist.add.txt');
const lines = fs.existsSync(list) ? fs.readFileSync(list, 'latin1').split('\r\n').filter(Boolean) : [];
ok('the build holds files', files.length > 0, files.length + ' files');
const names = lines.map(l => l.split('\\')[1]), specs = names.map(readSpec), own = specs.map(() => new Map()); // own: files the stock track has under its own name -> archive
const held = new Map(); let archives = 0;
for (const f of walk(path.join(bff.GAME, 'Pakfiles') + '/')) if (/\.bff$/i.test(f)) { const pak = bff.open('Pakfiles/' + f); archives++; for (const e of pak.entries) { const n = e.name.replace(/\\/g, '/').toLowerCase(); if (lower.has(n)) held.set(n, f); if (!/^(Vehicles|Crowds|TRACKS\/livegrass|TRACKS\/Drift_)|^BOOTFLOW/i.test(f)) specs.forEach((s, k) => { if (rename(n, s.stock, s.name)) own[k].set(n, f); }); } pak.close(); }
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
  ok(`${name}: XLASTID ${b.XLASTID} is free`, ![...stockTrds().values()].some(d => props(d.toString('latin1')).XLASTID === b.XLASTID));

  // Every per-name file the stock track has must exist under the new name, unchanged unless we meant to change it.
  const edited = [`Tracks/_Data/Dynamic/Physics/${name}.env.xml`, `Tracks/_Data/AIW/${name}.aiw`], want = new Map(), sceneBff = `Pakfiles/TRACKS/${spec.stock}.bff`;
  for (const src of new Set(own[nr].values())) for (const [n, d] of readArchive('Pakfiles/' + src, n => own[nr].get(n) === src)) { const to = rename(n, spec.stock, name); want.set(to, renamed(d, n, to)); }
  const wrong = [...want].filter(([f, d]) => !files.includes(f) || (!edited.includes(f) && !d.equals(read(f)))).map(([f]) => f);
  ok(`${name}: ${want.size} files under the stock track's name in ${new Set(own[nr].values()).size} archives, all have a copy, contents as stock except path hash, props and AI file`, !wrong.length, wrong.join(' '));
  const text = d => d.toString('latin1').split(/\r?\n/), A = text(want.get(edited[1])), B = text(read(edited[1])), diff = B.filter((l, k) => l !== A[k]);
  ok(`${name}: AI file differs from stock in ${diff.length} line(s)`, A.length === B.length && diff.length <= 1, diff.join(' '));

  // Props.
  const env = read(edited[0]).toString('latin1'), P = T.parseEnv(env), n = +env.match(/Object Array" elements="(\d+)/)[1], fresh = P.filter(p => !venue.env.includes(p.raw));
  ok(`${name}: prop count matches the header`, n === P.length && (env.match(/<data class="EnvironmentObject"/g) || []).length === n, `${n} props, ${fresh.length} new`);
  ok(`${name}: ids and names are unique`, new Set(P.map(p => p.id)).size === n && new Set(P.map(p => p.name)).size === n);
  ok(`${name}: every model has a collision shape`, P.every(p => venue.models.has(p.model)), [...new Set(P.map(p => p.model))].join(' '));
  const reach = [sceneBff], key = x => stockG.names.findIndex(q => q.toLowerCase() === x.toLowerCase());
  for (let k = key(spec.stock + '.bff'), q; k >= 0 && (q = stockG.pairs.find(p => p[0] === k)); k = q[1]) reach.push('Pakfiles/TRACKS/' + stockG.names[q[1]]);
  const meshes = new Set(reach.flatMap(r => { const pak = bff.open(r), m = pak.entries.map(e => e.name.replace(/\\/g, '/').toLowerCase()); pak.close(); return m; }));
  ok(`${name}: every model has a mesh in the archives this track loads`, P.every(p => meshes.has(`tracks/_data/dynamic/${p.model.toLowerCase()}.meb`)), reach.map(r => path.basename(r)).join(' + '));
  let worst = 0, tilt = 0, det = 0;
  for (const p of fresh) { const h = venue.ground.near(p.m[12], p.m[14], p.m[13]), m = p.m; worst = Math.max(worst, h ? Math.abs(h.y - m[13]) : 99); tilt = Math.max(tilt, Math.acos(Math.min(1, m[4] * h.n[0] + m[5] * h.n[1] + m[6] * h.n[2])) * 180 / Math.PI); det = Math.max(det, Math.abs(1 - (m[0] * (m[5] * m[10] - m[6] * m[9]) - m[1] * (m[4] * m[10] - m[6] * m[8]) + m[2] * (m[4] * m[9] - m[5] * m[8])))); }
  ok(`${name}: new props stand on the collision surface`, worst < 0.005 && tilt < 0.5 && det < 1e-4, `height error at most ${(worst * 1000).toFixed(2)} mm, tilt ${tilt.toFixed(2)} degrees`);

  // Archives.
  const G = files.includes('Pakfiles/TRACKS/TRACKSHAREGROUP.GRP') && T.parseGroups(read('Pakfiles/TRACKS/TRACKSHAREGROUP.GRP'));
  const copies = files.filter(f => f.startsWith('Pakfiles/TRACKS/') && f.includes(name) && f.endsWith('.bff')), pairs = copies.map(f => [f, path.join(bff.GAME, 'Pakfiles/TRACKS', path.basename(f).replace(name, spec.stock))]);
  ok(`${name}: ${copies.length} archive copies equal stock`, pairs.every(([f, s]) => sha(path.join(root, f)) === sha(s)), copies.map(f => path.basename(f)).join(' '));
  if (G) ok(`${name}: share group file keeps every stock entry first`, stockG.names.every((x, k) => x === G.names[k]) && stockG.pairs.every((x, k) => x.join() === G.pairs[k].join()), G.pairs.slice(stockG.pairs.length).map(([k, v]) => `${G.names[k]} -> ${G.names[v]}`).join(', '));
  else ok(`${name}: scene archive has its own copy`, files.includes(`Pakfiles/TRACKS/${name}.bff`) && !stockG.names.some(x => x.toLowerCase() === (spec.stock + '.bff').toLowerCase()));
}
console.log(bad ? bad + ' check(s) FAILED' : 'all checks passed'); process.exitCode = bad ? 1 : 0;
