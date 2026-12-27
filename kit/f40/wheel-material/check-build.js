// Builds the F40 with our own gold in both ways, loose and packed, next to the normal one, and checks the finished files. Reads the game only.
//   node --no-warnings --experimental-ffi kit/f40/wheel-material/check-build.js [scratch folder outside the game]
// It has its own readers for .crd, .vhf, .rcf, .meb, .bmt and .dds. Only the archives are opened with tools/bff.js. At the end it plants faults, and each must be found.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert/strict'), { spawn } = require('child_process'), { open, GAME } = require('../../../tools/bff.js');
const MOD = path.join(__dirname, '..', '..', '..'), OUT = path.join(path.resolve(process.argv[2] || os.tmpdir()), 'drift-gold-check'), lc = s => s.toLowerCase(), F = 'vehicles\\ferrari_f40_lm\\', T = 'vehicles\\textures\\';
const KINDS = ['diff', 'spec', 'nmp8888', 'blur_diff', 'blur_spec'], OURS = KINDS.map(k => `${T}drift_f40_wheel_${k}.dds`), STOCK = KINDS.map(k => `${T}ferrari_f40lm_wheel_${k}.dds`), TYRES = KINDS.map(k => `${T}drift_f40_tire_${k}.dds`), RUBBER = KINDS.map(k => `${T}common_tire_${k}.dds`), WHEEL = /^drift_f40_wheel_(lf|rf|lr|rr)(_blur)?_lod[abc]\.meb$/;

// ---- own readers ----
function xml(text) { // strict: every tag closed in order, every attribute quoted and named once. Returns [{ tag, a, line, up }]
  const all = [], stack = []; let at = 0, line = 1; text = text.replace(/^\u00ef\u00bb\u00bf/, '');
  for (const m of text.matchAll(/<!--[^]*?-->|<\?[^]*?\?>|<[^>]*>/g)) {
    const between = text.slice(at, m.index); if (/[<>]/.test(between)) throw new Error(`stray < or > in line ${line}`); line += (text.slice(at, m.index).match(/\n/g) || []).length; at = m.index + m[0].length;
    if (/^<[!?]/.test(m[0])) { line += (m[0].match(/\n/g) || []).length; continue; }
    const close = /^<\/([\w:]+)\s*>$/.exec(m[0]); if (close) { const top = stack.pop(); if (!top || top.tag !== close[1]) throw new Error(`</${close[1]}> closes ${top ? top.tag : 'nothing'} in line ${line}`); continue; }
    const t = /^<([\w:]+)((?:\s+[\w:]+\s*=\s*"[^"<]*")*)\s*(\/?)>$/.exec(m[0]); if (!t) throw new Error(`cannot read ${m[0].slice(0, 60)} in line ${line}`);
    const a = {}; for (const [, k, v] of t[2].matchAll(/([\w:]+)\s*=\s*"([^"]*)"/g)) { if (k in a) throw new Error(`${k} twice in line ${line}`); a[k] = v; }
    const e = { tag: t[1], a, line, up: stack.at(-1) }; all.push(e); if (!t[3]) stack.push(e); line += (m[0].match(/\n/g) || []).length;
  }
  if (stack.length) throw new Error(`<${stack.at(-1).tag}> is never closed`); if (/[<>]/.test(text.slice(at))) throw new Error('the end is cut off'); return all;
}
const names = (b, ext) => [...new Set([...b.toString('latin1').matchAll(new RegExp(`[A-Za-z0-9_ .\\\\/-]+\\.${ext}(?![A-Za-z0-9])`, 'gi'))].map(m => lc(m[0]).replace(/\//g, '\\')))]; // the paths inside a binary file
function dds(b) { // the header as numbers, and whether the length fits
  if (b.length < 128 || b.toString('latin1', 0, 4) !== 'DDS ' || b.readUInt32LE(4) !== 124 || b.readUInt32LE(76) !== 32) throw new Error('not a .dds header');
  const h = b.readUInt32LE(12), w = b.readUInt32LE(16), mips = b.readUInt32LE(28), kind = b.toString('latin1', 84, 88), block = { DXT1: 8, DXT5: 16, BC5U: 16, ATI2: 16 }[kind]; if (!block) throw new Error(`kind ${JSON.stringify(kind)}`);
  let want = 128; for (let i = 0; i < mips; i++) want += Math.max(1, Math.ceil((w >> i) / 4)) * Math.max(1, Math.ceil((h >> i) / 4)) * block;
  if (want !== b.length) throw new Error(`${b.length} bytes, the header needs ${want}`); return [kind, `${w}x${h}`, `${mips} levels`, `flags ${b.readUInt32LE(8).toString(16)}`, `caps ${b.readUInt32LE(108).toString(16)}`].join(' ');
}

// ---- what the game can reach ----
const GAMEFILES = new Map(), CARS = new Set(); // everything in the archives that are always open; the names of the stock cars
const archive = (file, into) => { const a = open(file); for (const e of a.entries) into.set(lc(e.name), () => a.read(e)); return a; };
const PAK = path.join(GAME, 'Pakfiles'), stockCar = f => (/^(?!drift_|vehiclespersistent)(.+?)(_cockpit|_livery)?\.bff$/i.exec(f) || [])[1];
for (const f of ['CommonVehicleTextures.bff', 'VehicleHRLiveries.bff', 'HRDFPERSISTENT.bff', 'Vehicles/vehiclespersistent.bff', ...fs.readdirSync(path.join(PAK, 'Vehicles')).filter(f => stockCar(f) && /_livery\.bff$/i.test(f)).map(f => 'Vehicles/' + f)]) archive(path.join(PAK, f), GAMEFILES); // the livery archives of all cars are open too
for (const f of fs.readdirSync(path.join(PAK, 'Vehicles'))) if (stockCar(f)) CARS.add(lc(stockCar(f)));
function used(kinds, sizes) { // where the game itself has textures with exactly these headers. Stops when it has two of each
  const seen = new Map(kinds.map(k => [k, []])); for (const d of ['', 'Vehicles', 'TRACKS']) for (const f of fs.readdirSync(path.join(PAK, d))) {
    if ([...seen.values()].every(s => s.length > 1)) return seen; if (!/\.bff$/i.test(f) || /^(drift_|(spr|sum|aut|win|sno)_)/i.test(f)) continue; let a; try { a = open(path.join(PAK, d, f)); } catch { continue; }
    for (const e of a.entries) if (/\.dds$/i.test(e.name) && sizes.includes(e.size)) { let h; try { h = dds(a.read(e)); } catch { continue; } const at = seen.get(h), n = e.name.split('\\').pop(); if (at && at.length < 2 && !at.includes(n)) at.push(n); } a.close();
  } return seen;
}
function load(dir) { // a finished build: loose files and the car's own three archives
  const root = path.join(dir, 'cars'), loose = new Map(), arc = { main: new Map(), cockpit: new Map(), livery: new Map() };
  for (const f of fs.readdirSync(root, { recursive: true })) { const full = path.join(root, f); if (!fs.statSync(full).isFile()) continue; const m = /^pakfiles\\vehicles\\drift_f40(_cockpit|_livery)?\.bff$/i.exec(f); if (m) archive(full, arc[(m[1] || '_main').slice(1).toLowerCase()]); else loose.set(lc(f), () => fs.readFileSync(full)); }
  return { loose, arc };
}
const copyOf = w => ({ loose: new Map(w.loose), arc: { main: new Map(w.arc.main), cockpit: new Map(w.arc.cockpit), livery: new Map(w.arc.livery) } });

let KNOWN = new Map(); // header -> two textures of the game with the same one
// ---- the check: returns everything that is wrong ----
function check(w, way, packed, normal) {
  const bad = [], no = (ok, t) => { if (!ok) bad.push(t); return ok; }, tryIt = (what, f) => { try { return f(); } catch (e) { bad.push(`${what}: ${e.message}`); return null; } };
  const find = p => [w.loose, w.arc.main, w.arc.livery, GAMEFILES].map(m => m.get(lc(p))).find(Boolean), get = p => { const f = find(p); return f ? f() : null; }, text = p => { const b = get(p); if (!b) { bad.push(p + ' does not exist'); return null; } return b.toString('latin1'); };
  const count = { meshes: 0, materials: new Set(), textures: new Set(), liveries: 0 }, foreign = (p, who) => { // our folder, our and the donor's textures, or something every car shares
    const m = /^vehicles\\([^\\]+)\\(.*)$/.exec(lc(p)); if (!m) return no(!/^vehicles/.test(lc(p)), `${who}: odd path ${p}`); const file = m[2].split('\\').pop();
    if (/drift_(?!f40)/.test(p)) return no(false, `${who} points at another drift car: ${p}`); if (['ferrari_f40_lm', '_data', '_generic_materials'].includes(m[1])) return; no(m[1] === 'textures', `${who} points into the folder of another car: ${p}`);
    if (!/^(drift_f40_|ferrari_f40)/.test(file)) no(![...CARS].some(c => file.startsWith(c + '_')) && (GAMEFILES.has(lc(p)) || w.arc.main.has(lc(p))), `${who} uses a texture that is neither ours, the donor's nor shared: ${p}`);
  };
  // car -> shape file -> meshes -> materials -> textures
  const crd = text(F + 'drift_f40.crd'), prop = k => (new RegExp(`"${k}" data="([^"]*)"`).exec(crd || '') || [])[1]; no(lc(prop('Vehicle Render Model') || '') === 'drift_f40.vhf', 'the .crd does not name our .vhf');
  const vhf = tryIt('.vhf', () => xml(text(F + 'drift_f40.vhf') || '')) || [], meshes = [...new Set(vhf.filter(e => e.tag === 'RESOURCE').map(e => lc(e.a.Filename)))]; no(meshes.length > 50, 'only ' + meshes.length + ' meshes in the .vhf');
  const sheet = new Map(); // material -> its textures
  for (const m of meshes) {
    foreign(m, '.vhf'); const b = get(m), file = m.split('\\').pop(); if (!no(b, m + ' does not exist')) continue; count.meshes++; const mats = names(b, 'mtx'); no(mats.length || /_dmg\.meb$/.test(m), m + ' names no material');
    for (const t of mats) {
      foreign(t, file); const p = t.replace(/\.mtx$/, '.bmt'), stockWheel = /ferrari_f40lm_(wheel(_alpha)?|lodc)\.mtx$/.test(t), ourWheel = /drift_f40_wheel(_alpha)?\.mtx$/.test(t);
      if (WHEEL.test(file)) no(way === 1 ? stockWheel && !/lodc/.test(t) : ourWheel, `${file} uses ${t}`); else no(!stockWheel && !ourWheel, `${file} is no wheel of ours, but uses ${t}. Our textures would show on it`);
      if (sheet.has(p)) continue; const mb = get(p); if (!no(mb, `${file}: ${p} does not exist`)) { sheet.set(p, []); continue; } no(names(mb, 'fx').length === 1, p + ' has no shader'); sheet.set(p, names(mb, 'dds')); count.materials.add(p);
      for (const x of sheet.get(p)) { foreign(x, p); no(find(x), `${p}: ${x} does not exist`); count.textures.add(x); }
    }
  }
  no(meshes.filter(m => WHEEL.test(m.split('\\').pop())).length === 16, 'not 16 wheel meshes');
  for (const p of ['ferrari_f40lm_wheel', 'ferrari_f40lm_wheel_alpha', 'drift_f40_wheel', 'drift_f40_wheel_alpha'].map(n => F + n + '.bmt')) if (sheet.has(p)) { const own = /drift_/.test(p), list = sheet.get(p); no((own ? OURS : STOCK).every(x => list.includes(x)) && !(own ? STOCK : OURS).some(x => list.includes(x)), p + ' does not name the five wheel textures'); }
  // both livery lists
  for (const r of ['drift_f40.rcf', 'drift_f40_hr.rcf']) {
    const all = tryIt(r, () => xml(text(F + r) || '')); if (!all) continue; const ids = all.filter(e => e.tag === 'NAME' && e.a.LIVERY).map(e => e.a.LIVERY); no(ids.length > 3 && new Set(ids).size === ids.length, r + ': the list of liveries'); count.liveries = ids.length;
    for (const e of all.filter(e => e.tag === 'REPLACE')) {
      const [from, to] = e.a.MATERIAL ? [e.a.MATERIAL, e.a.NEWMATERIAL] : [e.a.TEXTURE, e.a.NEWTEXTURE]; if (!no(from && to && Object.keys(e.a).length === 2 && e.up && e.up.tag === 'CONDITION', `${r}: line ${e.line} is not a complete swap`)) continue;
      foreign(to, r); no(find(lc(to).replace(/\.mtx$/, '.bmt')) || /\\customliveries\\ferrari_f40_lm_livery/i.test(to), `${r}: ${lc(to)} does not exist`); // custom: painted by the player, so it need not be there
    }
    for (const id of ids) {
      const blocks = all.filter(e => e.tag === 'CONDITION' && e.a.LIVERY === id), swap = new Map(); no(blocks.length === 1, `${r}: ${blocks.length} blocks for livery ${id}`);
      for (const e of all.filter(e => e.a.TEXTURE && blocks.includes(e.up))) { const from = lc(e.a.TEXTURE); no(!swap.has(from), `${r}: livery ${id} swaps ${from} twice`); swap.set(from, lc(e.a.NEWTEXTURE || '')); }
      if (way === 1) [...STOCK, ...RUBBER].forEach((s, i) => no(swap.get(s) === [...OURS, ...TYRES][i], `${r}: livery ${id} gives the ${i < 5 ? 'wheels' : 'tyres'} ${swap.get(s) || 'the stock ' + KINDS[i % 5]}`)); else no(![...swap.values()].some(x => OURS.includes(x) || TYRES.includes(x)), r + ' names our textures, way 2 does not need that');
    }
  }
  const list = way === 1 ? [...OURS, ...TYRES] : OURS; list.forEach((p, i) => { const b = get(p); if (!no(b, p + ' does not exist')) return; const h = tryIt(p, () => dds(b)); if (!h) return; no((KNOWN.get(h) || []).length > 1, `${p}: the game has no such textures: ${h}`); no(h.split(' ')[0] === dds(get([...STOCK, ...RUBBER][i])).split(' ')[0], p + ' is of another kind than the stock one'); });
  // nothing else changed
  if (normal) {
    const wheelFile = p => WHEEL.test(p.split('\\').pop()) && p.startsWith(F), may = p => wheelFile(p) || list.includes(p) || (way === 1 ? /^vehicles\\ferrari_f40_lm\\drift_f40(_hr)?\.rcf$/.test(p) : /^vehicles\\ferrari_f40_lm\\drift_f40_wheel(_alpha)?\.bmt$/.test(p));
    for (const [a, b] of [[w.loose, normal.loose], ...Object.keys(w.arc).map(k => [w.arc[k], normal.arc[k]])]) for (const p of new Set([...a.keys(), ...b.keys()])) if (!may(p)) no(a.has(p) && b.has(p) && a.get(p)().equals(b.get(p)()), p + ' is not as in the normal build');
    const where = packed ? w.arc.livery : w.loose; for (const p of [...list, ...(way === 2 ? ['drift_f40_wheel', 'drift_f40_wheel_alpha'].map(n => F + n + '.bmt') : [])]) no(where.has(p), `${p} is not ${packed ? 'in the livery archive' : 'loose'}`);
  }
  return { bad, count: { ...count, materials: count.materials.size, textures: count.textures.size } };
}

// ---- run ----
(async () => {
  assert(!lc(OUT + path.sep).startsWith(lc(GAME + path.sep)), 'the scratch folder must be outside the game folder'); if (fs.existsSync(OUT)) assert(fs.existsSync(path.join(OUT, 'made-by-check-build.txt')), OUT + ' is not from this check'); fs.rmSync(OUT, { recursive: true, force: true });
  const specs = path.join(OUT, 'specs'), spec = JSON.parse(fs.readFileSync(path.join(MOD, 'cars/Drift_F40.json'), 'utf8')); delete spec.kit.gold; delete spec.kit.packed; fs.mkdirSync(specs, { recursive: true }); fs.writeFileSync(path.join(OUT, 'made-by-check-build.txt'), ''); fs.writeFileSync(path.join(specs, 'Drift_F40.json'), JSON.stringify(spec));
  const build = (name, ...o) => new Promise((ok, fail) => { const p = spawn(process.execPath, ['--no-warnings', '--experimental-ffi', path.join(MOD, 'tools/build-cars.js'), '--specs', specs, '--out', path.join(OUT, name), ...o]); let t = ''; for (const s of [p.stdout, p.stderr]) s.on('data', d => { t += d; }); p.on('close', c => c ? fail(new Error(`${name}: ${t}`)) : ok(t)); });
  const list = [['normal'], ['normal-packed', '--packed'], ['way-1', '--gold', '1'], ['way-2', '--gold', '2'], ['way-1-packed', '--gold', '1', '--packed'], ['way-2-packed', '--gold', '2', '--packed']]; for (let i = 0; i < list.length; i += 3) await Promise.all(list.slice(i, i + 3).map(x => build(...x))); // three at a time
  const W = Object.fromEntries(list.map(([n]) => [n, load(path.join(OUT, n))])); let failed = 0;
  const mine = [...OURS, ...TYRES].map(p => W['way-1'].loose.get(p)()); KNOWN = used([...new Set(mine.map(dds))], [...new Set(mine.map(b => b.length))]); for (const [h, at] of KNOWN) console.log(`${h}: ${at.length ? 'the same as ' + at.join(' and ') : 'NOT found in the game'}`);
  for (const [name, way, packed] of [['way-1', 1, false], ['way-2', 2, false], ['way-1-packed', 1, true], ['way-2-packed', 2, true]]) { const { bad, count: c } = check(W[name], way, packed, W[packed ? 'normal-packed' : 'normal']); failed += bad.length; console.log(`${name}: ${bad.length ? bad.length + ' WRONG\n  ' + bad.slice(0, 12).join('\n  ') : `${c.meshes} meshes, ${c.materials} materials, ${c.textures} textures and ${c.liveries} liveries in two lists, all found, nothing else changed`}`); }
  assert.equal(failed, 0, 'the finished car is wrong');
  // Planted faults
  const change = (p, f) => w => { const m = [w.loose, w.arc.livery, w.arc.main].find(m => m.has(p)); assert(m, 'nothing to break: ' + p); const b = f(Buffer.from(m.get(p)())); if (b) m.set(p, () => b); else m.delete(p); }, words = (a, b) => buf => { const t = buf.toString('latin1'); assert(a instanceof RegExp ? t.search(a) >= 0 : t.includes(a), 'nothing to break: ' + a); return Buffer.from(t.replace(a, b), 'latin1'); }, num32 = (at, v) => b => { b.writeUInt32LE(v, at); return b; };
  const rcf = F + 'drift_f40.rcf', rim = F + 'drift_f40_wheel_lf_loda.meb', faults = [
    [1, 'a texture is missing', change(OURS[1], () => null)], [1, 'a texture is cut off', change(OURS[0], b => b.subarray(0, b.length - 16))], [2, 'a texture has fewer levels than it says', change(OURS[2], num32(28, 11))], [1, 'a tyre picture is missing', change(TYRES[2], () => null)], [1, 'one livery keeps its tyre brand', change(rcf, words('drift_f40_tire_diff.dds', 'tire_pirelli_lm97_diff_00.dds'))], [1, 'a texture of another kind', change(OURS[2], b => { b.write('DXT5', 84, 'latin1'); return b; })],
    [1, 'a size no wheel texture has', change(OURS[0], b => { b = Buffer.concat([b.subarray(0, 128), Buffer.alloc(150 * 75 * 16)]); b.writeUInt32LE(300, 12); b.writeUInt32LE(600, 16); b.writeUInt32LE(1, 28); return b; })],
    [1, 'one livery keeps the stock wheels', change(rcf, words(/(<CONDITION LIVERY="99">[^]*?)<REPLACE [^>]*drift_f40_wheel_nmp8888[^>]*>/, '$1'))], [1, 'two pictures exchanged', change(rcf, words('drift_f40_wheel_diff.dds', 'drift_f40_wheel_spec.dds'))], [1, 'a tag is not closed', change(F + 'drift_f40_hr.rcf', words('</CONDITION>', ''))], [1, 'a quote is missing', change(rcf, words('LIVERY="2"', 'LIVERY="2'))],
    [1, 'a picture of another car', change(rcf, words(/drift_f40_wheel_spec\.dds/g, 'nissan_skyline_gtr_r34_wheel_spec.dds'))], [2, 'a picture of another drift car', change(F + 'drift_f40_wheel.bmt', words('drift_f40_wheel_diff.dds', 'drift_r34_wheel_diff.dds'))],
    [2, 'a material is missing', change(F + 'drift_f40_wheel_alpha.bmt', () => null)], [2, 'our material shows the stock picture', change(F + 'drift_f40_wheel.bmt', words('drift_f40_wheel_spec.dds', 'ferrari_f40lm_wheel_spec.dds'))], [2, 'a rim keeps the stock material', change(rim, words(/DRIFT_F40_WHEEL\.mtx/gi, 'FERRARI_F40LM_WHEEL.mtx'))], [1, 'a rim is missing', change(rim, () => null)],
    [1, 'the stock far-away wheel comes back', w => change(F + 'drift_f40.vhf', words('DRIFT_F40_WHEEL_LF_LODC.meb', 'FERRARI_F40LM_WHEEL_LF_LODC.meb'))(w)], [2, 'another file changed', change(F + 'drift_f40.cgp', b => { b[b.length - 1] ^= 1; return b; })], [1, 'a file too many', w => w.loose.set(T + 'extra.dds', () => Buffer.alloc(1))],
  ];
  for (const [way, what, plant] of faults) { const w = copyOf(W['way-' + way]); plant(w); const { bad } = check(w, way, false, W.normal); assert(bad.length, 'NOT FOUND: ' + what); console.log(`found: ${what} -> ${bad[0].slice(0, 130)}`); }
  assert.equal(check(copyOf(W['way-1']), 1, false, W.normal).bad.length, 0);
  console.log(`all passed, ${faults.length} of ${faults.length} planted faults found`); process.exitCode = 0; process.chdir(os.tmpdir());
  try { fs.rmSync(OUT, { recursive: true, force: true }); } catch { console.log('Still there, because its archives are open: ' + OUT + '. The next run clears it.'); }
})().catch(e => { console.error(e.message); process.exitCode = 1; });
