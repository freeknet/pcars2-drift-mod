// Installs the built drift mod into Project CARS 2 and takes it out again. See docs/install.md.
//   node tools/install.js [install|uninstall|status] [--stage A1|cars|all] [--dry-run] [--game <path>]
// Order matters: loose files are written first and the archives are switched last (undo does the reverse),
// so the game sees either its own archives or the complete mod for all but a moment.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { execFileSync, spawnSync } = require('child_process');
const bff = require('./bff.js');

const MOD = path.resolve(__dirname, '..');
const BOOT = 'Pakfiles/BOOTFLOW.bff', PHYS = 'Pakfiles/PHYSICSPERSISTENT.bff', SPLASH = 'Pakfiles/BOOTSPLASH.bff';
const LISTS = { vehiclelist: 'vehicles/vehiclelist.lst', driveline: 'vehicles/physics/driveline/driveline.rg', tracklist: 'tracks/_data/tracklist.lst', ffb_specialize: 'vehicles/physics/ffb/ffb_specialize.rg' };
const RECORDS = { driveline: 'l_driveline', ffb_specialize: 'scanned_track' }; // the two lists made of RECORD blocks, and the kind we may add
const BACKFIRE = /^vehicles\/_data\/effects\/backfire\/[^/]*\.bmt$/i; // the bootfiles recipe leaves these out
const ROOTS = new Set(['animation', 'audio', 'cameras', 'championships', 'characters', 'effects', 'gui', 'pakfiles', 'properties', 'render', 'text', 'textureoverrides', 'tracks', 'vehicles']);
const FORBIDDEN = /\.(exe|dll|cdx|ini|cmd|bat|ps1)$/i;
// The archives without which a new car or track never finishes loading (docs/loader-notes.md). Track files are named after their key.
const NEEDS = {
  crd: n => ['', '_Cockpit'].map(s => `Pakfiles/Vehicles/${n}${s}.bff`),
  trd: n => ['', 'SPR_', 'SUM_', 'AUT_', 'WIN_', 'SNO_'].map(s => `Pakfiles/TRACKS/${s}${n}.bff`).concat(`Pakfiles/TRACKS/${n}_Physics.bff`),
};
const TMP = '.driftmod-tmp', SPARE = 512 * 2 ** 20, SAVES = 'Project CARS 2';

// ---- small helpers ----
const mb = n => (n / 2 ** 20).toFixed(1) + ' MB';
const stampNow = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 19).replace(/:/g, '').replace('T', '_');
const sha = data => crypto.createHash('sha256').update(data).digest('hex');
function shaFile(file) {
  const h = crypto.createHash('sha256'), fd = retry(() => fs.openSync(file, 'r')), buf = Buffer.alloc(2 ** 20);
  try { for (let n; (n = fs.readSync(fd, buf, 0, buf.length, null));) h.update(buf.subarray(0, n)); } finally { fs.closeSync(fd); }
  return h.digest('hex');
}
const shaIf = file => fs.existsSync(file) ? (fs.statSync(file).isFile() ? shaFile(file) : 'not a file') : null;

// OneDrive and virus scanners hold files for a moment, so give each change a few tries.
function retry(fn) {
  for (let i = 0; ; i++) {
    try { return fn(); } catch (e) {
      if (!['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
      if (i >= 8) { e.message += '\nAnother program may have this file open. Close it and run this again.'; throw e; }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50 * (i + 1));
    }
  }
}
const unlink = file => retry(() => fs.rmSync(file, { force: true }));
// Windows refuses to rename over a read-only file, so that flag is cleared first.
const move = (from, to) => retry(() => { if (fs.existsSync(to)) fs.chmodSync(to, 0o666); fs.renameSync(from, to); });

// Write to a temporary name, flush, check the hash, then rename. The real name never holds half a file.
function place(ctx, dest, item) {
  const tmp = dest + TMP;
  ctx.step('write ' + dest);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  try {
    unlink(tmp); // left by a crash, and perhaps read-only
    retry(() => item.data ? fs.writeFileSync(tmp, item.data) : fs.copyFileSync(item.src, tmp));
    fs.chmodSync(tmp, 0o666); // a copy of a read-only file could not be flushed
    const fd = retry(() => fs.openSync(tmp, 'r+'));
    try { ctx.flush(fd); } finally { fs.closeSync(fd); }
    if (shaFile(tmp) !== item.sha) throw new Error('the copy does not match its source: ' + dest);
    ctx.step('rename ' + dest);
    move(tmp, dest);
  } catch (e) { unlink(tmp); throw e; }
}
const placeJson = (ctx, dest, obj) => { const data = Buffer.from(JSON.stringify(obj, null, 1)); place(ctx, dest, { data, sha: sha(data) }); };
function readJson(file) { // null: missing or damaged. A file that is only held open must not count as damaged.
  try { return JSON.parse(retry(() => fs.readFileSync(file, 'utf8'))); } catch (e) { if (e.code && e.code !== 'ENOENT') throw e; return null; }
}

// The manifest is what makes an undo possible, so there are two of it.
const saveManifest = (ctx, man) => { for (const file of ctx.manifests) placeJson(ctx, file, man); };
function readManifest(ctx) {
  const found = ctx.manifests.filter(f => fs.existsSync(f));
  for (const file of found) {
    const m = readJson(file);
    if (!m || !m.state || !m.files || !Array.isArray(m.dirs) || ![BOOT, PHYS].every(a => m.archives && m.archives[a] && m.archives[a].stock)) continue;
    if (file !== ctx.manifests[0]) ctx.log('NOTE: backup/manifest.json is missing or damaged. Using its copy.');
    return m;
  }
  if (found.length) throw new Error(`the list of installed files is damaged: ${found.join(', ')}\n${archiveHelp(ctx) || 'Both archives are in place. Delete the damaged files to go on.'}`);
  return null;
}
const readLeftovers = ctx => ({ files: [], dirs: [], ...readJson(ctx.leftovers) });

// For when there is no manifest: are the two archives in place, and if not, where are good copies?
function archiveHelp(ctx) {
  const splash = shaIf(ctx.at(SPLASH)), off = [BOOT, PHYS].filter(a => [null, splash].includes(shaIf(ctx.at(a))));
  if (!off.length) return '';
  const dir = path.join(ctx.store, 'archives'), sets = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
  const copies = off.flatMap(a => sets.map(h => path.join(dir, h, path.basename(a))).filter(f => (shaIf(f) || '').startsWith(path.basename(path.dirname(f)))));
  return `${off.join(' and ')} ${off.length > 1 ? 'are' : 'is'} missing or replaced. ${copies.length ? `Good copies, to put back into Pakfiles by hand:\n  ${copies.join('\n  ')}` : 'There is no copy in the backup folder. If that folder was deleted, look for it in the Recycle Bin and in the one on the OneDrive website. If not, is another mod\'s bootfiles pack installed?'}\nSee "Restore by hand" in docs/install.md.`;
}

function walk(root, rel = '') {
  const out = [];
  for (const e of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
    const r = rel ? rel + '/' + e.name : e.name;
    const kind = e.isSymbolicLink() ? fs.lstatSync(path.join(root, r)) : e; // OneDrive items can look like links here
    if (kind.isDirectory()) out.push(...walk(root, r));
    else if (kind.isFile()) out.push(r);
    else throw new Error('links are not supported: ' + path.join(root, r));
  }
  return out;
}

// ---- context ----
function context(o = {}) {
  const game = path.resolve(o.game || path.dirname(MOD));
  // One backup set per game folder, so a backup of one copy can never be restored into another.
  const own = game.toLowerCase() === path.dirname(MOD).toLowerCase();
  const store = own ? path.join(MOD, 'backup') : path.join(MOD, 'backup', 'other-' + sha(game.toLowerCase()).slice(0, 8));
  return {
    game, store, build: path.join(MOD, 'build'), docs: o.docs, stage: o.stage || 'all',
    dryRun: !!o.dryRun, replaceEdited: !!o.replaceEdited, restoreSaves: !!o.restoreSaves,
    log: o.log || console.log, step: o.step || (() => {}), processes: o.processes || listProcesses, free: o.free || freeBytes, flush: o.flush || fs.fsyncSync,
    at: rel => path.join(game, rel), manifests: ['manifest.json', 'manifest.copy.json'].map(f => path.join(store, f)), leftovers: path.join(store, 'leftovers.json'),
  };
}
const listProcesses = () => execFileSync('tasklist', ['/FO', 'CSV', '/NH'], { encoding: 'latin1', maxBuffer: 2 ** 26 });
const freeBytes = dir => { const s = fs.statfsSync(dir); return s.bavail * s.bsize; };
const gameRunning = ctx => /^"pcars2(avx)?\.exe"/im.test(ctx.processes());

function documentsFolder(ctx) {
  const dir = ctx.docs || execFileSync('powershell', ['-NoProfile', '-Command',
    "[Console]::OutputEncoding=[Text.Encoding]::UTF8; [Environment]::GetFolderPath('MyDocuments')"], { encoding: 'utf8' }).trim();
  if (!dir || !fs.existsSync(dir)) throw new Error('Windows did not give a Documents folder. Name it with --docs <path>.');
  return dir;
}

function checkGameFolder(ctx, needed = ['pCARS2.exe']) {
  for (const f of needed) if (!fs.existsSync(ctx.at(f))) throw new Error(`"${ctx.game}" is not a Project CARS 2 folder (no ${f}).`);
}

// Hold a lock while changing things. A lock left by a dead process is ignored.
function locked(ctx, fn) {
  if (gameRunning(ctx)) throw new Error('Project CARS 2 is running. Close it first.');
  const lock = path.join(ctx.store, 'installer.lock');
  fs.mkdirSync(ctx.store, { recursive: true });
  const pid = fs.existsSync(lock) && Number(fs.readFileSync(lock, 'utf8'));
  let alive = false;
  if (pid && pid !== process.pid) try { process.kill(pid, 0); alive = true; } catch (e) { alive = e.code === 'EPERM'; }
  if (alive) throw new Error(`Another installer is running (process ${pid}). If that is wrong, delete ${lock}`);
  fs.writeFileSync(lock, String(process.pid));
  try { return fn(); } finally { unlink(lock); }
}

// ---- working out what to install (reads only) ----
function readArchives(sources, files) {
  for (const a of [BOOT, PHYS]) {
    const pak = bff.open(sources[a]);
    try {
      for (const e of pak.entries) {
        const rel = e.name.replace(/\\/g, '/');
        if (BACKFIRE.test(rel)) continue;
        if (!/^[^/:]+(\/[^/:]+)+$/.test(rel) || rel.split('/').includes('..')) throw new Error(`unexpected path in ${a}: ${rel}`);
        const data = pak.read(e);
        if (data.length !== e.size) throw new Error(`wrong size in ${a}: ${rel}`);
        files.set(rel.toLowerCase(), { path: rel, from: 'bootfiles', data, size: data.length, sha: sha(data) });
      }
    } finally { pak.close(); }
  }
  for (const rel of Object.values(LISTS)) if (!files.has(rel)) throw new Error(`the archives do not hold ${rel}, so they are not the stock ones. Is another mod's bootfiles pack installed?`);
}

// build/cars and build/tracks are laid out like the game folder, optionally with one folder per mod in between.
// build/menu/cars and build/menu/tracks hold made-up menu pictures that replace the donor's pictures in those two.
function readBuild(ctx, part, files) {
  const root = path.join(ctx.build, part), replaced = [];
  for (const r of walk(root)) {
    const parts = r.split('/'), i = parts.findIndex((p, n) => n < 2 && ROOTS.has(p.toLowerCase()));
    if (i < 0 || i === parts.length - 1) throw new Error(`build/${part}/${r} is not inside a game folder such as vehicles or tracks.`);
    const rel = parts.slice(i).join('/'), key = rel.toLowerCase(), old = files.get(key);
    if (FORBIDDEN.test(rel)) throw new Error(`build/${part}/${r}: this file type is never installed.`);
    if (Object.values(LISTS).includes(key)) throw new Error(`build/${part}/${r}: lists are changed through build/lists/*.add.txt only.`);
    if (old && old.from !== 'bootfiles' && !part.startsWith('menu/')) throw new Error(`two build files want the same place: ${rel}`);
    if (old && old.from === 'bootfiles') replaced.push(rel);
    const src = path.join(root, r);
    files.set(key, { path: rel, from: part, src, size: fs.statSync(src).size, sha: shaFile(src) });
  }
  return replaced;
}

const records = (text, type) => [...text.matchAll(new RegExp(`^RECORD\\s+(\\S+)\\s+${type}\\s+name\\s+"([^"]+)"`, 'gim'))];

function mergeList(kind, stock, add, files) {
  add = add.replace(/^\uFEFF/, '').replace(/\r?\n/g, '\r\n').trim();
  if (/[^\x20-\x7e\t\r\n]/.test(add)) throw new Error(`${kind}: only plain ASCII text is allowed.`);
  const type = RECORDS[kind];
  if (type) {
    const old = records(stock, type), end = stock.search(/^END\s*$/m);
    if (end < 0) throw new Error(`${path.basename(LISTS[kind])} has no END line.`);
    if (!add) return stock;
    const fresh = records(add, type), extra = kind === 'driveline' ? [...add.matchAll(/^RECORD(?:GROUP)?\s+(DRIFTMOD_(?:GROUP|CLUTCH)_\w+)(?:\s+l_clutch)?\s*$/gm)].map(m => m[1]) : []; // a car may bring its own clutch
    for (const n of extra) if (new RegExp(`^RECORD(?:GROUP)?\\s+${n}\\b`, 'mi').test(stock) || extra.filter(x => x === n).length > 1) throw new Error(`${kind}: "${n}" exists already.`);
    if (/^END\s*$/m.test(add) || !fresh.length || fresh.length + extra.length !== (add.match(/^RECORD(GROUP)?\b/gm) || []).length) throw new Error(`${kind}: expected only ${type} RECORD blocks, without END.`);
    for (const part of [1, 2]) { // record id, then car or track name
      const known = new Set(old.map(m => m[part].toUpperCase()));
      for (const m of fresh) {
        if (known.has(m[part].toUpperCase())) throw new Error(`${kind}: "${m[part]}" exists already. A repeated name is reported to crash the game.`);
        known.add(m[part].toUpperCase());
      }
    }
    return stock.slice(0, end) + add + '\r\n\r\n' + stock.slice(end);
  }
  const known = new Set(stock.toLowerCase().split('\r\n'));
  const ext = kind === 'vehiclelist' ? 'crd' : 'trd', top = kind === 'vehiclelist' ? 'vehicles' : 'tracks';
  for (const line of add.split('\r\n').map(s => s.trim()).filter(Boolean)) {
    if (!new RegExp(`^${top}\\\\[^\\\\]+\\\\[^\\\\]+\\.${ext}$`, 'i').test(line)) throw new Error(`${kind}: this line does not look like ${top}\\Folder\\Name.${ext}: ${line}`);
    if (known.has(line.toLowerCase())) throw new Error(`${kind}: listed twice: ${line}`);
    const target = files.get(line.replace(/\\@?/g, '/').toLowerCase()); // track lines carry an @ that the file name lacks
    if (!target || target.from === 'bootfiles') throw new Error(`${kind}: the listed file is not in the build: ${line}`);
    known.add(line.toLowerCase());
    stock += (stock.endsWith('\n') ? '' : '\r\n') + line + '\r\n';
  }
  return stock;
}

function mergeLists(ctx, files) {
  const dir = path.join(ctx.build, 'lists'), done = [];
  if (!fs.existsSync(dir)) throw new Error('build/lists is missing. Run the build first.');
  for (const name of fs.readdirSync(dir).filter(n => /\.add\.txt$/i.test(n)).sort()) {
    const kind = Object.keys(LISTS).find(k => name.toLowerCase().startsWith(k));
    if (!kind) throw new Error(`build/lists/${name}: the name must start with ${Object.keys(LISTS).join(', ')}.`);
    if (['tracklist', 'ffb_specialize'].includes(kind) && ctx.stage !== 'all') continue;
    const f = files.get(LISTS[kind]);
    const data = Buffer.from(mergeList(kind, f.data.toString('latin1'), fs.readFileSync(path.join(dir, name), 'utf8'), files), 'latin1');
    files.set(LISTS[kind], { ...f, from: 'merged list', data, size: data.length, sha: sha(data) });
    done.push(name);
  }
  return done;
}

const backupOf = (ctx, archive, hash) => path.join(ctx.store, 'archives', hash.slice(0, 12), path.basename(archive));

function prepare(ctx, old) {
  if (!['A1', 'cars', 'all'].includes(ctx.stage)) throw new Error('--stage must be A1, cars or all.');
  const archives = {}, sources = {}, files = new Map();
  for (const a of [BOOT, PHYS]) {
    const live = shaIf(ctx.at(a));
    if (old) {
      archives[a] = { ...old.archives[a] };
      sources[a] = backupOf(ctx, a, old.archives[a].stock);
      if (shaIf(sources[a]) !== old.archives[a].stock) throw new Error(`the backup of ${a} is missing or damaged: ${sources[a]}`);
      if (live && ![old.archives[a].stock, old.archives[a].installed].includes(live)) throw new Error(`${a} was changed by something else since the last install. Run uninstall first.`);
    } else {
      if (!live) throw new Error(archiveHelp(ctx));
      const s = fs.statSync(ctx.at(a));
      archives[a] = { action: a === BOOT ? 'replaced' : 'removed', stock: live, size: s.size, readOnly: !(s.mode & 0o200) };
      sources[a] = ctx.at(a);
    }
  }
  bff.open(ctx.at(SPLASH)).close(); // must at least be a readable archive
  archives[BOOT].installed = shaFile(ctx.at(SPLASH));
  archives[PHYS].installed = null;

  readArchives(sources, files);
  const has = p => fs.existsSync(path.join(ctx.build, p));
  const parts = { A1: [], cars: ['cars'], all: ['cars', 'tracks', 'maps'] }[ctx.stage].filter(has).flatMap(p => [p, 'menu/' + p]).filter(has);
  if (ctx.stage !== 'A1' && !parts.length) throw new Error('build/ holds nothing to install. Run the build first.');
  const replacedStock = parts.flatMap(p => readBuild(ctx, p, files));
  const lists = parts.length ? mergeLists(ctx, files) : [];
  const listed = [LISTS.vehiclelist, LISTS.tracklist].map(l => files.get(l).data.toString('latin1').toLowerCase()).join('\r\n').replace(/\\@?/g, '/').split('\r\n');
  const bare = [], unlisted = [];
  for (const [key, f] of files) {
    const [, name, ext] = /([^/]+)\.(crd|trd)$/i.exec(f.path) || [];
    if (!name || f.from === 'bootfiles' || replacedStock.includes(f.path)) continue;
    if (!listed.includes(key)) { unlisted.push(f.path); continue; }
    const missing = NEEDS[ext.toLowerCase()](name).filter(p => !files.has(p.toLowerCase()) && !fs.existsSync(ctx.at(p)));
    if (missing.length) bare.push(`${name} (${missing.map(p => path.basename(p)).join(', ')})`);
  }
  // The sound file of a car names its sound banks, which lie loose under Audio/Cars. One of ours from the last build does not count: it is taken away now.
  const silent = [], going = new Set(Object.keys(old ? old.files : {}).map(p => p.toLowerCase()).filter(k => !files.has(k)));
  for (const [key, f] of files) if (/\.csdbin$/.test(key) && f.src) {
    const missing = [...new Set(fs.readFileSync(f.src, 'latin1').match(/Audio\/Cars\/[\w/-]+/g))].map(p => p + '.bank').filter(p => !files.has(p.toLowerCase()) && (going.has(p.toLowerCase()) || !fs.existsSync(ctx.at(p))));
    if (missing.length) silent.push(`${path.basename(f.path)} (${missing.join(', ')})`);
  }

  // Compare with what is on disk now.
  const left = readLeftovers(ctx);
  const mine = new Set([...Object.keys(old ? old.files : {}), ...left.files].map(s => s.toLowerCase()));
  const oldSha = new Map(Object.entries(old ? old.files : {}).map(([p, f]) => [p.toLowerCase(), f.sha]));
  const kept = [], blocked = [], edited = [], dirs = new Map();
  for (const [key, f] of files) {
    const live = shaIf(ctx.at(f.path));
    f.write = live !== f.sha;
    if (live === null) continue;
    if (mine.has(key)) { if (f.write && !(oldSha.get(key) || []).includes(live)) edited.push(f.path); }
    else if (f.write) blocked.push(f.path);
    else { kept.push(f.path); files.delete(key); } // the game ships the same file loose: leave it and do not claim it
  }
  if (blocked.length) throw new Error(`these files are not ours and would be overwritten:\n  ${blocked.slice(0, 20).join('\n  ')}`);
  const obsolete = [];
  for (const [p, f] of Object.entries(old ? old.files : {})) {
    if (files.has(p.toLowerCase())) continue;
    const live = shaIf(ctx.at(p));
    if (live !== null) (f.sha.includes(live) ? obsolete : edited).push(p);
  }
  for (const d of [...(old ? old.dirs : []), ...left.dirs]) dirs.set(d.toLowerCase(), d);
  for (const f of files.values()) for (let d = path.posix.dirname(f.path); d !== '.' && !dirs.has(d.toLowerCase()) && !fs.existsSync(ctx.at(d)); d = path.posix.dirname(d)) dirs.set(d.toLowerCase(), d);

  const saves = old ? null : findSaves(ctx);
  const need = [...files.values()].reduce((n, f) => n + (f.write ? f.size : 0), 0) + fs.statSync(ctx.at(SPLASH)).size
    + (old ? 0 : archives[BOOT].size + archives[PHYS].size) + (saves ? saves.size : 0);
  return { archives, files, kept, edited, obsolete, dirs: [...dirs.values()], replacedStock, lists, bare, silent, unlisted, saves, need, left };
}

function report(ctx, job, old) {
  const all = [...job.files.values()], count = {};
  for (const f of all) count[f.from] = (count[f.from] || 0) + 1;
  ctx.log(`Game folder:  ${ctx.game}`);
  ctx.log(`Stage:        ${ctx.stage}${old ? ` (stage ${old.stage} is installed now)` : ''}`);
  ctx.log(`Loose files:  ${all.length} (${Object.entries(count).map(([k, n]) => `${n} ${k}`).join(', ')}), ${all.filter(f => f.write).length} to write, ${job.obsolete.length} to remove`);
  ctx.log(`Left alone:   ${job.kept.length} stock loose files that are already the same`);
  ctx.log(`Archives:     BOOTFLOW.bff becomes a copy of BOOTSPLASH.bff, PHYSICSPERSISTENT.bff is removed`);
  if (job.lists.length) ctx.log(`Merged lists: ${job.lists.join(', ')}`);
  if (job.replacedStock.length) ctx.log(`NOTE: the build changes stock data in ${job.replacedStock.length} file(s): ${job.replacedStock.slice(0, 10).join(', ')}`);
  if (job.bare.length) ctx.log(`NOTE: archives are missing for ${job.bare.join(', ')}. By docs/loader-notes.md such a car or track never finishes loading.`);
  if (job.silent.length) ctx.log(`NOTE: sound banks are missing for ${job.silent.join(', ')}. That part of the car would be silent.`);
  if (job.unlisted.length) ctx.log(`NOTE: in the build but in no list, so the game will not show it: ${job.unlisted.join(', ')}. Is that build unfinished?`);
  if (ctx.stage === 'all' && !fs.existsSync(path.join(ctx.build, 'tracks'))) ctx.log('NOTE: build/tracks does not exist, so no tracks are included.');
  if (!old) ctx.log(job.saves ? `Saved games:  ${job.saves.dir} (${mb(job.saves.size)})` : `NOTE: no saved-game folder "${SAVES}" was found in Documents, so there is nothing to back up there.`);
  ctx.log(`Disk space:   ${mb(job.need)} needed plus ${mb(SPARE)} spare, ${mb(ctx.free(ctx.game))} free`);
  for (const f of ctx.dryRun ? all.filter(f => f.from !== 'bootfiles') : []) ctx.log(`  ${f.write ? 'write' : 'same '} ${f.path}`);
}

// ---- saved games ----
function findSaves(ctx) {
  const dir = path.join(documentsFolder(ctx), SAVES);
  if (!fs.existsSync(dir)) return null;
  const files = walk(dir);
  return { dir, files, size: files.reduce((n, f) => n + fs.statSync(path.join(dir, f)).size, 0) };
}
const hashAll = (dir, files) => Object.fromEntries(files.map(f => [f, shaFile(path.join(dir, f))]));
const saveBackups = ctx => { const d = path.join(ctx.store, 'saves'); return fs.existsSync(d) ? fs.readdirSync(d).filter(n => n.endsWith('.json')).map(n => n.slice(0, -5)).sort() : []; };

// Each set is <stamp>/ plus <stamp>.json, written last: no json means the copy never finished.
function backupSaves(ctx, saves, suffix = '') {
  const root = path.join(ctx.store, 'saves'), hashes = hashAll(saves.dir, saves.files);
  for (const n of saveBackups(ctx)) {
    const b = readJson(path.join(root, n + '.json')) || {};
    const same = JSON.stringify(b.files) === JSON.stringify(hashes) && Object.entries(hashes).every(([f, h]) => shaIf(path.join(root, n, f)) === h);
    if (same) return n;
  }
  let name = stampNow() + suffix;
  for (let i = 2; fs.existsSync(path.join(root, name)); i++) name = `${stampNow()}-${i}${suffix}`;
  for (const [f, h] of Object.entries(hashes)) place(ctx, path.join(root, name, f), { src: path.join(saves.dir, f), sha: h });
  placeJson(ctx, path.join(root, name + '.json'), { source: saves.dir, files: hashes });
  return name;
}

function restoreSaves(ctx, name) {
  name = name || saveBackups(ctx).filter(n => !n.endsWith('-before-restore')).pop();
  if (!name) throw new Error('there is no saved-game backup to restore.');
  const root = path.join(ctx.store, 'saves', name), { files: want } = readJson(root + '.json') || {};
  if (!want) throw new Error(`the saved-game backup has no readable ${root}.json. Nothing was restored.`);
  for (const [f, h] of Object.entries(want)) if (shaIf(path.join(root, f)) !== h) throw new Error(`the saved-game backup is damaged (${f}). Nothing was restored.`);
  const now = findSaves(ctx), dir = path.join(documentsFolder(ctx), SAVES);
  if (now) ctx.log(`Your current saved games were copied first: ${path.join(ctx.store, 'saves', backupSaves(ctx, now, '-before-restore'))}`);
  for (const [f, h] of Object.entries(want)) if (shaIf(path.join(dir, f)) !== h) place(ctx, path.join(dir, f), { src: path.join(root, f), sha: h });
  for (const f of now ? now.files : []) if (!(f in want)) unlink(path.join(dir, f)); // safe: just copied and checked above
  ctx.log(`Saved games restored from ${root}`);
}

// ---- install ----
function moveAside(ctx, rels, stamp) {
  for (const rel of rels) {
    const dest = path.join(ctx.store, 'edited', stamp, rel);
    place(ctx, dest, { src: ctx.at(rel), sha: shaFile(ctx.at(rel)) }); // copy, not rename: the backup may be on another drive
    unlink(ctx.at(rel));
    ctx.log(`Moved a changed file to ${dest}`);
  }
}

function install(ctx) {
  checkGameFolder(ctx, ['pCARS2.exe', SPLASH]);
  let old = readManifest(ctx);
  if (ctx.dryRun) {
    if (old && old.state !== 'installed') throw new Error('an earlier run was interrupted. Run uninstall first; it puts the game back to stock.');
    const job = prepare(ctx, old);
    report(ctx, job, old);
    if (gameRunning(ctx)) ctx.log('NOTE: the game is running. A real install would stop here.');
    if (job.edited.length) ctx.log(`NOTE: files changed since the last install, a real install would stop here:\n  ${job.edited.join('\n  ')}`);
    return ctx.log('Dry run: nothing was changed.');
  }
  locked(ctx, () => {
    if (old && old.state !== 'installed') {
      ctx.log('An earlier run was interrupted. Putting the game back to stock first.');
      undo(ctx, old); old = null;
    }
    const job = prepare(ctx, old), stamp = stampNow();
    report(ctx, job, old);
    if (job.edited.length && !ctx.replaceEdited) throw new Error(`these installed files were changed by hand:\n  ${job.edited.slice(0, 20).join('\n  ')}\nUse --replace-edited to move them to the backup folder and carry on.`);
    for (const d of [ctx.game, ctx.store]) if (ctx.free(d) < job.need + SPARE) throw new Error(`not enough free disk space: ${mb(job.need + SPARE)} wanted, ${mb(ctx.free(d))} free.`);

    ctx.log('Working. A first install can take a minute or two...');
    if (!old) {
      for (const a of [BOOT, PHYS]) {
        const dest = backupOf(ctx, a, job.archives[a].stock), item = { src: ctx.at(a), sha: job.archives[a].stock };
        if (shaIf(dest) !== item.sha) place(ctx, dest, item); // the folder name is the hash, so a good copy is never replaced
      }
    }
    const saves = old ? old.saves : job.saves && backupSaves(ctx, job.saves);

    const man = { version: 1, state: 'installing', stage: ctx.stage, date: new Date().toISOString(), archives: job.archives, saves, kept: job.kept, dirs: job.dirs, files: {} };
    for (const [p, f] of Object.entries(old ? old.files : {})) if (!job.files.has(p.toLowerCase())) man.files[p] = f;
    const before = new Map(Object.entries(old ? old.files : {}).map(([p, f]) => [p.toLowerCase(), f.sha]));
    for (const [key, f] of job.files) man.files[f.path] = { from: f.from, size: f.size, sha: [...new Set([f.sha, ...(before.get(key) || [])])] };
    placeJson(ctx, ctx.manifests[0], man); // from here on the manifest is enough to undo everything
    try {
      placeJson(ctx, ctx.manifests[1], man);
      moveAside(ctx, job.edited, stamp);
      for (const p of job.obsolete) { ctx.step('delete ' + p); unlink(ctx.at(p)); }
      for (const f of job.files.values()) if (f.write) place(ctx, ctx.at(f.path), f);
      if (shaIf(ctx.at(BOOT)) !== job.archives[BOOT].installed) place(ctx, ctx.at(BOOT), { src: ctx.at(SPLASH), sha: job.archives[BOOT].installed });
      ctx.step('delete ' + PHYS);
      unlink(ctx.at(PHYS));

      man.files = Object.fromEntries([...job.files.values()].map(f => [f.path, { from: f.from, size: f.size, sha: [f.sha] }]));
      const wanted = new Set([...job.files.values()].flatMap(f => { const d = f.path.toLowerCase().split('/'); return d.map((_, i) => d.slice(0, i).join('/')); }));
      removeEmpty(ctx, man.dirs.filter(d => !wanted.has(d.toLowerCase())));
      man.dirs = man.dirs.filter(d => fs.existsSync(ctx.at(d)));
      man.state = 'installed';
      const c = check(ctx, man);
      if (c.bad) throw new Error('the final check found differences: ' + [...c.changed, ...c.missing, ...c.archives].slice(0, 10).join(', '));
      saveManifest(ctx, man);
    } catch (err) {
      ctx.log(`FAILED: ${err.message}\nPutting the game back to stock.`);
      man.state = 'installing';
      try { undo(ctx, man); } catch (e) { throw new Error(`${err.message}\nThe automatic undo also failed: ${e.message}\nRun uninstall.cmd before you start the game.`); }
      throw new Error(`${err.message}\nThe game is back to stock.`);
    }
    const now = new Set(Object.keys(man.files).map(s => s.toLowerCase()));
    saveLeftovers(ctx, job.left.files.filter(p => !now.has(p.toLowerCase())), []);
    ctx.log(`Installed and checked: ${Object.keys(man.files).length} loose files. Backup: ${ctx.store}\nTo undo everything: uninstall.cmd`);
  });
}

// ---- uninstall and undo ----
function removeEmpty(ctx, dirs) {
  const stay = [];
  for (const d of [...dirs].sort((a, b) => b.length - a.length)) { // children first
    if (!fs.existsSync(ctx.at(d))) continue;
    if (fs.readdirSync(ctx.at(d)).length) { stay.push(d); continue; }
    ctx.step('remove folder ' + d);
    retry(() => fs.rmdirSync(ctx.at(d)));
  }
  return stay;
}
function saveLeftovers(ctx, files, dirs) {
  files = files.filter(p => fs.existsSync(ctx.at(p)));
  if (files.length || dirs.length) placeJson(ctx, ctx.leftovers, { files, dirs }); else unlink(ctx.leftovers);
}

// Puts the stock archives back and removes our files. Safe to repeat after an interruption.
function undo(ctx, man) {
  const stock = Object.entries(man.archives), changed = [];
  for (const [a, info] of stock) {
    if (shaIf(ctx.at(a)) !== info.stock && shaIf(backupOf(ctx, a, info.stock)) !== info.stock) throw new Error(`the backup of ${a} is missing or damaged: ${backupOf(ctx, a, info.stock)}\nNothing was removed.`);
  }
  if (man.state === 'installed') saveManifest(ctx, { ...man, state: 'uninstalling' });
  for (const [a, info] of stock) {
    const live = shaIf(ctx.at(a));
    unlink(ctx.at(a) + TMP);
    if (live !== info.stock) {
      if (live && live !== info.installed) moveAside(ctx, [a], stampNow());
      place(ctx, ctx.at(a), { src: backupOf(ctx, a, info.stock), sha: info.stock });
    }
    if (info.readOnly) fs.chmodSync(ctx.at(a), 0o444);
  }
  for (const [p, f] of Object.entries(man.files)) {
    unlink(ctx.at(p) + TMP);
    const live = shaIf(ctx.at(p));
    if (live === null) continue;
    if (!f.sha.includes(live)) { changed.push(p); continue; }
    ctx.step('delete ' + p);
    unlink(ctx.at(p));
  }
  const dirs = removeEmpty(ctx, man.dirs), left = readLeftovers(ctx);
  for (const [a, info] of stock) if (shaIf(ctx.at(a)) !== info.stock) throw new Error(`${a} does not match its original hash after the restore.`);
  saveLeftovers(ctx, [...new Set([...left.files, ...changed])], dirs);
  unlink(ctx.manifests[1]);
  if (fs.existsSync(ctx.manifests[0])) move(ctx.manifests[0], path.join(ctx.store, 'manifest.removed.json'));
  if (changed.length) ctx.log(`Left in place because they were changed after the install:\n  ${changed.join('\n  ')}`);
  const other = dirs.filter(d => !changed.some(p => p.toLowerCase().startsWith(d.toLowerCase() + '/')));
  if (other.length) ctx.log(`Folders left because they hold other files:\n  ${other.join('\n  ')}`);
}

function uninstall(ctx) {
  checkGameFolder(ctx);
  const man = readManifest(ctx), help = man ? '' : archiveHelp(ctx);
  if (help) throw new Error(`there is no list of installed files, so nothing can be removed.\n${help}`);
  if (ctx.dryRun) {
    if (!man) return ctx.log('Nothing is installed.');
    const c = check(ctx, man);
    return ctx.log(`Would restore both archives and remove ${c.ok} files.${c.changed.length ? `\nWould leave these changed files:\n  ${c.changed.join('\n  ')}` : ''}\nDry run: nothing was changed.`);
  }
  locked(ctx, () => {
    if (man) {
      try { undo(ctx, man); } catch (e) {
        const now = readManifest(ctx);
        e.half = !!now && now.state !== 'installed'; // session.js has its own words for this
        throw e;
      }
      ctx.log('Uninstalled. BOOTFLOW.bff and PHYSICSPERSISTENT.bff match their original hashes.');
    } else {
      const left = readLeftovers(ctx);
      saveLeftovers(ctx, left.files, removeEmpty(ctx, left.dirs));
      ctx.log('Nothing is installed.');
    }
    if (ctx.restoreSaves) restoreSaves(ctx, man && man.saves);
    else if (man && man.saves) ctx.log('Saved games were not touched. To go back to the ones from before the install: uninstall.cmd --restore-saves');
  });
}

// ---- status ----
function check(ctx, man) {
  const r = { ok: 0, changed: [], missing: [], archives: [] };
  for (const [p, f] of Object.entries(man.files)) {
    const live = shaIf(ctx.at(p));
    if (live === null) r.missing.push(p); else if (f.sha.includes(live)) r.ok++; else r.changed.push(p);
  }
  for (const [a, info] of Object.entries(man.archives)) if (shaIf(ctx.at(a)) !== info.installed) r.archives.push(a);
  r.bad = r.changed.length + r.missing.length + r.archives.length;
  return r;
}

function status(ctx) {
  checkGameFolder(ctx);
  const man = readManifest(ctx), left = readLeftovers(ctx);
  ctx.log(`Game folder:  ${ctx.game}${gameRunning(ctx) ? '  (the game is running)' : ''}`);
  if (!man) ctx.log(`Not installed. ${archiveHelp(ctx)}`.trim());
  else if (man.state !== 'installed') ctx.log(`INTERRUPTED while ${man.state}. Run uninstall.cmd to put the game back to stock.`);
  else {
    const c = check(ctx, man);
    ctx.log(`Installed:    stage ${man.stage}, ${new Date(man.date).toLocaleString()}`);
    ctx.log(`Loose files:  ${c.ok} good, ${c.changed.length} changed, ${c.missing.length} missing`);
    for (const p of [...c.changed, ...c.missing].slice(0, 20)) ctx.log('  ' + p);
    ctx.log(`Archives:     ${c.archives.length ? 'NOT as installed: ' + c.archives.join(', ') : 'as installed'}`);
  }
  if (man) for (const [a, info] of Object.entries(man.archives)) ctx.log(`Backup:       ${path.basename(a)} ${shaIf(backupOf(ctx, a, info.stock)) === info.stock ? 'good' : 'MISSING OR DAMAGED'}`);
  ctx.log(`Saved games:  ${saveBackups(ctx).length} backup(s)`);
  if (left.files.length) ctx.log(`Changed files left from an earlier install:\n  ${left.files.join('\n  ')}`);
}

const run = (command, options) => ({ install, uninstall, status })[command](context(options));
module.exports = { run, mergeList };

if (require.main === module) {
  if (!process.execArgv.includes('--experimental-ffi')) { // bff.js needs it to call the game's Oodle DLL
    const r = spawnSync(process.execPath, ['--no-warnings', '--experimental-ffi', __filename, ...process.argv.slice(2)], { stdio: 'inherit' });
    process.exit(r.status === null ? 1 : r.status);
  }
  try {
    const { values: v, positionals: [command = 'install', ...rest] } = require('util').parseArgs({
      allowPositionals: true,
      options: { stage: { type: 'string' }, game: { type: 'string' }, docs: { type: 'string' }, 'dry-run': { type: 'boolean' }, 'replace-edited': { type: 'boolean' }, 'restore-saves': { type: 'boolean' } },
    });
    if (rest.length || !['install', 'uninstall', 'status'].includes(command)) throw new Error('usage: install.js [install|uninstall|status] [--stage A1|cars|all] [--dry-run] [--game <path>] [--docs <path>] [--replace-edited] [--restore-saves]');
    run(command, { stage: v.stage, game: v.game, docs: v.docs, dryRun: v['dry-run'], replaceEdited: v['replace-edited'], restoreSaves: v['restore-saves'] });
  } catch (e) { console.error('ERROR: ' + e.message + (e.half ? '\nThe game is only half put back. Do not start it yet. Close other programs, then run uninstall.cmd again.' : '')); process.exitCode = 1; }
}
