// Tests for tools/mesh.js. Reads the game's archives, writes nothing.
//   node --no-warnings --experimental-ffi tools/test-mesh.js          unpacked Ferraris, kit parts, material table
//   node --no-warnings --experimental-ffi tools/test-mesh.js --cars   also every mesh in every car archive
//   node --no-warnings --experimental-ffi tools/test-mesh.js --all    also every mesh in the game
'use strict';
const fs = require('fs'), path = require('path'), { Worker, isMainThread, parentPort } = require('worker_threads'), assert = require('assert');
const M = require('./mesh.js'), { open, GAME } = require('./bff.js'), ROOT = path.join(__dirname, '..');
const files = (dir, re) => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => { const p = path.join(dir, e.name); return e.isDirectory() ? (e.name === '_DriftMod' ? [] : files(p, re)) : re.test(e.name) ? [p] : []; });
const fresh = () => ({ meshes: 0, exact: 0, plain: 0, viaParts: 0, partsDiffer: {}, dirs: 0, dirsAgree: 0, bad: [] });

// One stock mesh: walk it, rebuild it, and if its positions are plain also take it through the parts writer.
function stock(buf, name, r) {
  r.meshes++;
  let m;
  try { m = M.parse(buf); if (M.build(m).equals(buf)) r.exact++; else r.bad.push(`${name}: rebuild differs`); } catch (e) { r.bad.push(`${name}: ${e.message}`); return; }
  if (!M.isPlain(m) || !m.materials.length) return; r.plain++; const differ = why => { r.partsDiffer[why] = (r.partsDiffer[why] || 0) + 1; };
  try {
    const parts = M.toParts(m), table = { folder: '', materials: Object.fromEntries(parts.map(p => [p.material, { file: p.material, streams: [], uv: { mode: 'asis' }, skin: !!m.bones }])) };
    const skin = m.bones && (p => ({ bones: m.bones, indices: p.streams.bones, weights: p.streams.weights })), again = M.parse(M.write(parts, { name: m.name, table, skin, exterior: m.exterior })); again.name = m.name;
    if (M.build(again).equals(buf)) r.viaParts++;
    else {
      const other = again.streams.find((s, i) => !m.streams[i] || !s.data.equals(m.streams[i].data)), gap = [[again, m], ...again.materials.map((t, i) => [t, m.materials[i] || t])].flatMap(([a, b]) => ['sphere', 'box'].flatMap(k => [...a[k]].map((v, i) => Math.abs(v - b[k][i]))));
      differ(again.vertexCount !== m.vertexCount ? 'vertices shared between materials or unused' : again.materials.length !== m.materials.length ? 'same material twice' : other && M.nameOf(other) === 'normal' ? 'stock normals not unit length' : other ? 'section ' + M.nameOf(other) : Math.max(...gap) < 1e-4 ? 'bounds rounding only' : 'stored bounds are not those of the vertices');
    }
    for (const p of parts) { if (!p.streams.alongV || r.dirs > 2e6) continue; const d = M.directions(p.positions, p.normals, p.uvs, p.indices); for (let i = 0; i < p.positions.length; i += 3) { const same = k => d[k][i] * p.streams[k][i] + d[k][i + 1] * p.streams[k][i + 1] + d[k][i + 2] * p.streams[k][i + 2] > 0.9; r.dirs++; if (same('alongV') && same('alongU')) r.dirsAgree++; } }
  } catch (e) { if (/face away/.test(e.message)) differ('two-sided sheet, refused by check()'); else r.bad.push(`${name}: ${e.message}`); }
}
const merge = (a, b) => { for (const k in b) if (Array.isArray(b[k])) a[k].push(...b[k]); else if (typeof b[k] === 'object') for (const j in b[k]) a[k][j] = (a[k][j] || 0) + b[k][j]; else a[k] += b[k]; return a; };
const show = (label, r) => { console.log(`${label}: ${r.meshes} meshes, ${r.exact} read to the last byte and rebuilt identical, ${r.bad.length} bad`); if (r.plain) console.log(`  plain-position: ${r.plain}, of which ${r.viaParts} also identical through toParts() and write(); others: ${JSON.stringify(r.partsDiffer)}\n  computed directions within 25 degrees of stock on ${(100 * r.dirsAgree / Math.max(1, r.dirs)).toFixed(1)}% of ${r.dirs} vertices`); r.bad.slice(0, 10).forEach(x => console.log('  ' + x)); assert.equal(r.bad.length, 0); assert.equal(r.exact, r.meshes); };

if (!isMainThread) parentPort.on('message', file => { if (!file) return parentPort.close(); const r = fresh(); try { const pak = open(file); for (const e of pak.entries) if (/\.meb$/i.test(e.name)) stock(pak.read(e), e.name, r); pak.close(); } catch (e) { if (!/no table key fits/.test(e.message)) r.bad.push(`${file}: ${e.message}`); } parentPort.postMessage(r); });
else main().catch(e => { console.error('FAILED', e.message); process.exitCode = 1; });

function archives(list) {
  return new Promise(done => { const total = fresh(); let next = 0, live = Math.min(6, list.length); for (let i = live; i > 0; i--) { const w = new Worker(__filename), give = () => w.postMessage(list[next++] || null); w.on('message', r => { merge(total, r); give(); }); w.on('exit', () => { if (!--live) done(total); }); give(); } });
}

async function main() {
  const loose = fresh(); for (const f of files(path.join(ROOT, 'extracted'), /\.meb$/i)) stock(fs.readFileSync(f), path.basename(f), loose); show('unpacked Ferraris and shared effects', loose);
  if (process.argv.includes('--cars') || process.argv.includes('--all')) { const all = files(GAME, /\.bff$/i), cars = all.filter(f => /[\\/]vehicles[\\/]/i.test(f)); show('every car archive', await archives(cars)); if (process.argv.includes('--all')) show('every other archive', await archives(all.filter(f => !cars.includes(f)))); }
  ours(); kit(); table(); console.log('all passed');
}

// Our own shapes: what we write is what we read back.
function ours() {
  const part = (material, o) => ({ name: 'T', parent: 'body', material, positions: [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], normals: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], uvs: [0, 1, 1, 1, 1, 0, 0, 0], indices: [0, 1, 2, 0, 2, 3], ...o });
  const m = M.parse(M.write([part('paint'), part('carbon'), part('paint')], { name: 'test_loda' })), near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
  assert.equal(m.name, 'TEST_LODA'); assert.equal(m.vertexCount, 12); assert.deepEqual(m.materials.map(t => t.indices.length), [12, 6]); assert(near([...m.box], [0, 0, 0, 1, 1, 0]) && near([...m.sphere], [0.5, 0.5, 0, Math.SQRT1_2]));
  assert.deepEqual(m.streams.map(M.nameOf), ['position', 'colour', 'normal', 'alongV', 'alongU', 'uv0', 'uv2', 'body', 'uv4']); // the stock body panel layout
  assert(near([...M.read(m, 'alongU').slice(0, 3)], [1, 0, 0]) && near([...M.read(m, 'alongV').slice(0, 3)], [0, -1, 0]));
  const back = M.toParts(m); assert.deepEqual(back[1].positions, part('carbon').positions); assert.deepEqual(back[1].indices, part('carbon').indices); assert.deepEqual([...back[0].normals.slice(0, 3)], [0, 0, 1]);
  const twin = M.parse(M.write([part('paint')], { name: 'test_loda', damage: true })); assert.equal(twin.materials.length, 0); assert.equal(twin.vertexCount, 4);
  const fails = (re, f) => assert.throws(f, re), w = (p, o) => () => M.write([p], { name: 'x', ...o });
  fails(/faces? away/, w(part('paint', { indices: [0, 2, 1, 0, 3, 2] }))); fails(/past the vertices/, w(part('paint', { indices: [0, 1, 9] }))); fails(/not a number/, w(part('paint', { uvs: [NaN, 0, 0, 0, 0, 0, 0, 0] }))); fails(/no material/, w(part('chrome'))); fails(/needs bones/, w(part('tyre'))); fails(/protected/, () => M.toParts(M.parse(fs.readFileSync(path.join(ROOT, 'extracted/Ferrari_F40_LM/vehicles/ferrari_f40_lm/ferrari_f40lm_disc_lf_lodb.meb')))));
  console.log('own shapes: layout, bounds, directions, twin and refusals as expected');
}

// The real kit: every part goes into a mesh and comes back.
function kit() {
  const stance = JSON.parse(fs.readFileSync(path.join(ROOT, 'kit/f40/stance.json'))), dir = path.join(ROOT, 'kit/f40/parts'); let n = 0, tris = 0; if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js'))) for (const detail of ['near', 'far']) {
    const mod = require(path.join(dir, f)); if (!mod.build) continue; const parts = mod.build({ stance, detail }), tyre = p => /^(tyre|tread)$/.test(p.material);
    const sets = [...M.split(parts.filter(p => !tyre(p))).map(p => [p, null]), ...['LF', 'RF', 'LR', 'RR'].flatMap(c => ['rigid', 'contact'].map(mode => [parts.filter(p => tyre(p) && p.parent === 'wheel_' + c), p => mod.tyreSkin(p, stance, mode)]))].filter(s => s[0].length);
    for (const [list, skin] of sets) {
      const buf = M.write(list, { name: 'kit_test', skin }), m = M.parse(buf); assert(M.build(m).equals(buf)); n += list.length; tris += m.materials.reduce((s, t) => s + t.indices.length / 3, 0);
      assert.equal(m.materials.reduce((s, t) => s + t.indices.length, 0), list.reduce((s, p) => s + p.indices.length, 0));
      for (const back of M.toParts(m)) { const src = list.filter(p => m.materials.find(t => t.path === back.material && t.path.endsWith(M.loadTable().materials[p.material].file))), want = src.flatMap(p => p.indices.flatMap(i => p.positions.slice(3 * i, 3 * i + 3))), got = back.indices.flatMap(i => back.positions.slice(3 * i, 3 * i + 3)); assert(want.every((v, i) => Math.abs(v - got[i]) < 1e-5), f + ': positions moved'); }
      for (const s of m.streams) if (s.type <= 3) for (let i = 0; i < s.data.length; i += 4) assert(Number.isFinite(s.data.readFloatLE(i)));
      if (skin) { // tyre rules: weights add to 1 biggest first, tread runs once round without a smear, no face mixes the two walls
        const w = M.read(m, 'weights'), uv = M.read(m, 'uvw0'); for (let i = 0; i < w.length; i += 4) assert(Math.abs(w[i] + w[i + 1] + w[i + 2] + w[i + 3] - 1) < 1e-5 && w[i] >= w[i + 1] && w[i + 1] >= w[i + 2] && w[i + 2] >= w[i + 3]);
        for (const t of m.materials) for (let k = 0; k < t.indices.length; k += 3) { const [a, b, c] = t.indices.subarray(k, k + 3); assert(uv[3 * a + 2] === uv[3 * b + 2] && uv[3 * b + 2] === uv[3 * c + 2], f + ': a face mixes both walls'); if (/TREAD/.test(t.path)) assert((uv[3 * b] - uv[3 * a]) * (uv[3 * c + 1] - uv[3 * a + 1]) - (uv[3 * c] - uv[3 * a]) * (uv[3 * b + 1] - uv[3 * a + 1]) <= 1e-9 /* same handedness as stock */ && Math.max(uv[3 * a], uv[3 * b], uv[3 * c]) - Math.min(uv[3 * a], uv[3 * b], uv[3 * c]) < 1, f + ': tread smear'); }
      }
    }
  }
  console.log(`kit parts: ${n} written and read back, ${tris} triangles, positions kept, tyre rules met`);
}

// The material table against the stock files.
function table() {
  const t = M.loadTable(), base = path.join(ROOT, 'extracted/Ferrari_F40_LM'), stockUse = {};
  for (const f of files(base, /\.meb$/i)) { const m = M.parse(fs.readFileSync(f)); for (const q of m.materials) (stockUse[q.path.toLowerCase()] ??= []).push(new Set(m.streams.map(s => s.type === 20 ? 'position' : M.nameOf(s)))); }
  for (const [name, r] of Object.entries(t.materials)) {
    const file = path.join(base, (t.folder + r.file).replace(/\\/g, '/').toLowerCase().replace(/\.mtx$/, '.bmt')); assert(fs.existsSync(file), `${name}: ${file} missing`); assert(fs.readFileSync(file, 'latin1').toLowerCase().includes('shaders\\' + r.shader + '\0'), `${name}: shader is not ${r.shader}`);
    const uses = stockUse[(t.folder + r.file).toLowerCase()], ours = new Set(['position', 'colour', 'normal', ...r.streams]); assert(uses, `${name}: no stock mesh uses it`);
    assert(uses.some(u => [...u].every(s => ours.has(s))), `${name}: every stock mesh with this material has more sections than ours`);
    if (r.uv.at) for (const a of r.uv.at) assert(a - r.uv.size / 2 >= 0 && a + r.uv.size / 2 <= 1);
  }
  // The paint square must be one colour on every livery sheet (DXT1: compare whole 4x4 blocks).
  const p = t.materials.paint.uv, seen = []; for (const f of files(path.join(ROOT, 'extracted/Ferrari_F40_LM_Livery'), /livery0\d\.dds$/i)) {
    const b = fs.readFileSync(f), w = b.readUInt32LE(16), h = b.readUInt32LE(12); assert.equal(b.toString('latin1', 84, 88), 'DXT1'); const blocks = new Set();
    for (let y = Math.floor((p.at[1] - p.size / 2) * h / 4); y <= (p.at[1] + p.size / 2) * h / 4; y++) for (let x = Math.floor((p.at[0] - p.size / 2) * w / 4); x <= (p.at[0] + p.size / 2) * w / 4; x++) blocks.add(b.toString('hex', 128 + 8 * (y * (w >> 2) + x), 136 + 8 * (y * (w >> 2) + x)));
    assert.equal(blocks.size, 1, path.basename(f) + ': paint square is not one colour'); seen.push([...blocks][0].slice(0, 8));
  }
  console.log(`material table: ${Object.keys(t.materials).length} materials exist with the stated shader and enough sections; paint square is one colour on ${seen.length} liveries`);
}
