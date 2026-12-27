// Checks the track tools against the stock files, then checks what is in build/tracks: some or all tracks. Reads only.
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
  const lot = !!spec.lap && a.Length !== b.Length; // a lap of its own. Not with --stock-lap or --plain
  const allowed = new Set(['Name', 'ScenegraphFile', 'Wrong way disabled', 'Cut track disabled', ...(lot ? ['Length'] : []), ...Object.keys(spec.trd)]);
  ok(`${name}: only the intended .trd fields differ`, changed.every(k => allowed.has(k)) && Object.keys(a).every(k => k in b), changed.join(', '));
  ok(`${name}: scene name is unique and matches the folder`, b.ScenegraphFile === name + '.sgx');
  // The game turns numbers above 214 into 213 (0x633851).
  const id = +b.XLASTID; ok(`${name}: track number ${id} is free and at most 214`, id > 0 && id <= 214 && !usedIds.has(id) && !specs.some((s, k) => k !== nr && +s.trd.XLASTID === id));
  const shown = ['TrackName', 'ShortTrackName', 'Track_Location', 'Track_Variation', 'Track Description']; // text without a translation is shown as written (0x641BF0)
  ok(`${name}: names on screen read well`, shown.every(k => /^[A-Z][A-Za-z0-9 ,]{2,62}$/.test(b[k])), shown.map(k => b[k]).join(' | '));
  ok(`${name}: no space in the names that make paths`, [b.Name, b.ScenegraphFile, b['Track Group'], b['Track Properties File']].every(v => !/\s/.test(v)) && b.Name === name);

  // Every per-name file the stock track has must exist under the new name, unchanged unless we meant to change it.
  const edited = [`Tracks/_Data/Dynamic/Physics/${name}.env.xml`, `Tracks/_Data/AIW/${name}.aiw`, `Tracks/${name}/Physics/dynamic_collisions.xml`, ...(lot ? [`Tracks/${name}/Physics/triggers.xml`] : [])], want = new Map();
  for (const src of new Set(own[nr].values())) for (const [n, d] of readArchive('Pakfiles/' + src, n => own[nr].get(n) === src)) { const to = rename(n, spec.stock, name); want.set(to, renamed(d, n, to)); }
  const wrong = [...want].filter(([f, d]) => !files.includes(f) || (!edited.includes(f) && !d.equals(read(f)))).map(([f]) => f);
  ok(`${name}: ${want.size} files under the stock track's name in ${new Set(own[nr].values()).size} archives, all have a copy, contents as stock except path hash, props, start places${lot ? ', lap, timing lines' : ''} and cone weight`, !wrong.length, wrong.join(' '));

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

  // The course, and the start places in the AI file.
  const stockAi = venue.aiw, ai = read(edited[1]).toString('latin1');
  if (fresh.length) {
    const c = build(spec, venue), spot = p => p.raw ? [p.m[12], p.m[14]] : [p.x, p.z];
    ok(`${name}: the course has no problems and the build holds its props`, !c.errors.length && P.length === c.props.length && P.every((p, k) => Math.hypot(p.m[12] - spot(c.props[k])[0], p.m[14] - spot(c.props[k])[1]) < 0.01), [`narrowest ${c.narrowest.free.toFixed(1)} m`, `nearest barrier ${c.tight.toFixed(2)} m`, ...c.errors].join(', '));
    // The car stands on the first place when there are no pits. Forward is (-sin h, -cos h).
    const grid = T.gridPlaces(ai), stand = grid.map(({ pos: [x, y, z], ori: [, h] }) => {
      const f = [-Math.sin(h), -Math.cos(h)], r = [f[1], -f[0]], rel = (a, b) => [(a - x) * f[0] + (b - z) * f[1], (a - x) * r[0] + (b - z) * r[1]];
      const wheels = [0, 2.4, -2.4].flatMap(u => (u ? [1.1, -1.1] : [0]).map(w => venue.ground.near(x + f[0] * u + r[0] * w, z + f[1] * u + r[1] * w, y)));
      return { x, z, f, paved: wheels.every(q => q && T.PAVED.has(q.surface) && Math.abs(q.y - y) < 0.45) && Math.abs(y - wheels[0].y - 0.05) < 0.002, wall: venue.walls.distance(x, z, y), prop: Math.min(...P.map(p => { const [a, b] = rel(p.m[12], p.m[14]); return Math.hypot(Math.max(0, Math.abs(a) - 2.4), Math.max(0, Math.abs(b) - 1)); })) };
    }), at = p => c.line.reduce((b, q, k) => Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(c.line[b].x - p.x, c.line[b].z - p.z) ? k : b, 0), one = stand[0], k0 = at(one), gate = c.added.filter(p => p.group === 'START'), k1 = at({ x: (gate[0].x + gate[1].x) / 2, z: (gate[0].z + gate[1].z) / 2 });
    const run = T.length(c.line.slice(k0, k1 + 1).map(q => [q.x, q.z])), off = Math.hypot(c.line[k0].x - one.x, c.line[k0].z - one.z), dir = c.dir(k0), turn = Math.acos(Math.min(1, one.f[0] * dir[0] + one.f[1] * dir[1])) * 180 / Math.PI;
    const [low, high] = spec.lap ? [55, 80] : [40, 60];
    ok(`${name}: the first start place is on the ${spec.lap ? 'lap' : 'drift line'}, ${low} to ${high} m before the START gate, and faces along it`, k1 > k0 && run >= low && run <= high && off < 1 && turn < 10, `${run.toFixed(0)} m before, ${off.toFixed(2)} m off the line, turned ${turn.toFixed(1)} degrees`);
    const least = key => Math.min(...stand.map(s => s[key])), apart = Math.min(...stand.flatMap((s, i) => stand.slice(0, i).map(q => Math.hypot(s.x - q.x, s.z - q.z))));
    ok(`${name}: all ${grid.length} start places are on paving, clear of barriers, props and each other`, stand.every(s => s.paved) && least('wall') >= 2 && least('prop') > 0.5 && apart > 5, `barrier ${least('wall').toFixed(1)} m or more, nearest prop ${least('prop').toFixed(1)} m from a car, cars ${apart.toFixed(1)} m apart`);

    // The rest of the AI file: no pits, exactly as stock tracks without pits have it, and a waypoint graph without loose ends.
    const part = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b)), wps = s => [...s.matchAll(/^\\\\(\d+)\r?\n((?:[^\\].*\n?)*)/gm)].map(([, n, raw]) => ({ n: +n, raw, branch: +raw.match(/branchID=\((\d+)/)[1], ptr: raw.match(/WP_PTRS=\(([^)]*)/)[1].split(',').map(Number), pos: raw.match(/wp_pos=\(([^)]*)/)[1].split(',').map(Number) }));
    const none = ['Anhalt_C_Circuit', 'Dynamik_Strecke'].map(t => [...readArchive(`Pakfiles/TRACKS/${t}_Physics.bff`, n => n.endsWith(`/${t.toLowerCase()}.aiw`)).values()][0].toString('latin1')), state = s => +s.match(/trackstate=(\d+)/)[1];
    const W = wps(ai), S = wps(stockAi), stays = w => !w.branch || w.branch === 999;
    ok(`${name}: no pits, as in stock tracks without them`, none.every(s => part(s, '[PITS]', '[Waypoint]') === part(ai, '[PITS]', '[Waypoint]') && state(s) === state(ai)) && W.every(w => stays(w) || w.branch > 1 && w.branch < 106), `trackstate ${state(ai)}, stock ${state(stockAi)}, ${S.length - W.length} pit waypoints less`);
    const slots = W.filter(w => !stays(w)), lapWps = W.filter(w => !w.branch), bare = w => w.raw.replace(/WP_PTRS=.*/, '');
    ok(`${name}: the waypoints are numbered and linked without gaps`, +ai.match(/number_waypoints=(\d+)/)[1] === W.length && W.every((w, i) => w.n === i && w.ptr.slice(0, 3).every(p => p >= -1 && p < W.length)) && lapWps.every(w => W[w.ptr[1]].ptr[0] === w.n && W[w.ptr[0]].ptr[1] === w.n), `${lapWps.length} on the lap`);
    const far = grid.map(g => { const w = slots.find(q => q.branch === 2 + g.index), back = w && W[w.ptr[0]]; return back ? Math.hypot(back.pos[0] - g.pos[0], back.pos[2] - g.pos[2]) : Infinity; }), away = spec.lap && !lot; // --stock-lap: the lap runs on the far side of the grandstand. Stock tracks reach 154 m (Besos_Rx)
    ok(`${name}: each start place has its waypoint, linked to the lap behind it`, (!away || far[0] < 154) && slots.length === grid.length && grid.every(g => { const w = slots.find(q => q.branch === 2 + g.index), back = w && W[w.ptr[0]], d = back && Math.hypot(back.pos[0] - g.pos[0], back.pos[2] - g.pos[2]); return w && Math.hypot(...w.pos.map((v, i) => v - g.pos[i])) < 0.1 && w.ptr[1] === w.n && !back.branch && back.ptr[2] === w.n && d > 25 && (away || d < 75); }), `${far[0].toFixed(0)} m for the first, at most ${Math.max(...far).toFixed(0)} m${away ? `. ${far.filter(d => d > 154).length} of them farther than on any stock track` : ''}`);
    if (lot) { // the lap and the timing lines are our own
      const n = lapWps.length, step = lapWps.map(w => Math.hypot(...w.pos.map((v, i) => v - W[w.ptr[1]].pos[i]))), lap = step.reduce((p, q) => p + q), head = k => +ai.match(new RegExp(`^${k}=([\\d.]+)`, 'm'))[1], score = lapWps.map(w => w.raw.match(/wp_score=\((\d),([\d.]+)/).slice(1).map(Number)), cuts = [head('sector_1_length'), head('sector_2_length')];
      ok(`${name}: the lap closes on the lot`, step.every(s => s > 4.5 && s < 5.5) && Math.abs(lap - head('lap_length')) < 0.1 && Math.abs(lap - +b.Length) < 1 && lapWps.every(w => { const h = venue.ground.near(w.pos[0], w.pos[2], w.pos[1]); return h && T.PAVED.has(h.surface) && Math.abs(w.pos[1] - h.y - 0.1) < 0.002; }), `${lap.toFixed(1)} m, ${n} waypoints, 0.10 m above paving`);
      ok(`${name}: distance and sector go up along the lap`, score.slice(1).every(([s, m], i) => (i ? m > score[i][1] : m === 0) && s === cuts.filter(c => m > c - 0.001).length) && score[0][0] === 2 && score[0][1] < lap && score[0][1] > score.at(-1)[1], `sectors at ${cuts.map(c => c.toFixed(0)).join(' and ')} m`);
      const tr = read(edited[3]).toString('latin1'), was = want.get(edited[3]).toString('latin1'), blank = s => s.replace(/(name="(?:Length|Relative Position|Relative Orientation)" data=")[^"]*/g, '$1'), boxes = tr.match(/<data class="ShapeDesc"[^]*?<prop name="Trigger"/g) || [];
      const seen = Object.entries(T.LINES).map(([k, crc]) => { const box = boxes.find(q => q.includes(`data="${crc}"`)), get = key => box.match(new RegExp(`name="${key}" data="([^"]*)`))[1].split(';').map(Number), at = get('Relative Position'), o = get('Relative Orientation'), m = { start: 0, sector1: cuts[0], sector2: cuts[1] }[k], i = score.findIndex(q => Math.abs(q[1] - m) < 0.01), w = lapWps[i], next = W[w.ptr[1]].pos, before = W[w.ptr[0]].pos, l = Math.hypot(next[0] - before[0], next[2] - before[2]); return Math.hypot(at[0] - w.pos[0], at[2] - w.pos[2]) < 0.01 && Math.abs(at[1] - w.pos[1]) < 3 && (o[0] * (next[0] - before[0]) + o[2] * (next[2] - before[2])) / l > 0.999 && get('Length')[0] === 12; });
      ok(`${name}: start line and both sector lines lie across the lap, the rest of triggers.xml is stock`, seen.every(Boolean) && blank(tr) === blank(was));
      const kept = s => part(s, '[Features]', '[GRID]') + part(s, '[ROLLING START]', '[TELEPORT]').replace(/BehindGrid=.*/g, '') + part(s, 'lap_length', '\\\\0').replace(/_length=.*/g, '');
      ok(`${name}: everything else in the AI file is stock`, kept(ai) === kept(stockAi) && part(ai, '[TELEPORT]', '[CLIPPING POINTS]').slice(10) === part(ai, '[GRID]', '[ROLLING START]').slice(6));
    }
    const rest = s => part(s, '[Features]', '[GRID]') + part(s, '[ROLLING START]', '[TELEPORT]') + part(s, 'times=', 'number_waypoints') + part(s, 'lap_length', '\\\\0');
    if (!lot) ok(`${name}: everything else in the AI file is stock`, rest(ai) === rest(stockAi) && W.filter(stays).map(bare).join() === S.filter(stays).map(bare).join() && part(ai, '[TELEPORT]', '[CLIPPING POINTS]').slice(10) === part(ai, '[GRID]', '[ROLLING START]').slice(6));
  } else ok(`${name}: AI file is stock`, ai === stockAi);

  const weight = d => d.toString('latin1').replace(/(<Mass>)[^<]*/g, '$1'), heavy = want.get(edited[2]).toString('latin1'), now = read(edited[2]).toString('latin1'), light = fresh.length && spec.coneMass;
  ok(`${name}: ${light ? `only the new cones weigh ${spec.coneMass} kg` : 'weights are stock'}`, now === (light ? [...new Set(fresh.map(p => p.model))].reduce((x, m) => setMass(x, m, spec.coneMass), heavy) : heavy) && weight(want.get(edited[2])) === weight(read(edited[2])));

  // Archives.
  const G = f => 'Pakfiles/TRACKS/' + f + '.bff', seven = ['', 'SPR_', 'SUM_', 'AUT_', 'WIN_', 'SNO_'].map(x => [x + name, donor(x + spec.stock)]).concat([[name + '_Physics', donor(spec.stock + '_Physics')]]);
  ok(`${name}: all seven archives are there, and the group file does not know them`, seven.every(([f]) => files.includes(G(f)) && !inGroups(f)), `${(seven.reduce((n, [f]) => n + fs.statSync(path.join(root, G(f))).size, 0) / 2 ** 20).toFixed(0)} MB`);
  ok(`${name}: the archives are exact copies and the donor has no parent archive`, seven.every(([f, from]) => from.length === 1 && sha(path.join(root, G(f))) === sha(path.join(bff.GAME, from[0]))));
}
console.log(bad ? bad + ' check(s) FAILED' : 'all checks passed'); process.exitCode = bad ? 1 : 0;
