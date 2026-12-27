// Checks bff-pack.js against the game's own archives (read only) and against our reader.
//   node --no-warnings --experimental-ffi tools/test-bff-pack.js [--all-names]
// --all-names also checks the path key of every file in every archive under Pakfiles (about 610,000, half a minute).
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const bff = require('./bff.js'), { pack, fromFolder, writeArchive, nameHash, packTime, byName } = require('./bff-pack.js');

const PAK = path.join(bff.GAME, 'Pakfiles'), HEAD = 0x130, ROW = 42;
// While the mod is installed, two archives are missing or replaced in the game folder. The installer's backup has the originals.
const SAVED = path.join(__dirname, '..', 'backup', 'archives'), saved = fs.existsSync(SAVED) ? fs.readdirSync(SAVED) : [];
const original = name => [...saved.map(d => path.join(SAVED, d, name + '.bff')), path.join(PAK, name + '.bff')].find(p => fs.existsSync(p));
const SAMPLES = ['PHYSICSBOOTFLOW', 'PHYSICSPERSISTENT', 'PHYSICSMENU', 'BOOTFLOW', 'BOOTSPLASH', 'GUIVEHICLESHAPELOGOS',
  'Vehicles/Ford_Mustang_RTR_FD', 'Vehicles/Ford_Mustang_RTR_FD_Cockpit', 'Vehicles/Ford_Mustang_RTR_FD_Livery', 'Pitstops/CommonPitstops_l'];

// A stock archive with its table decrypted. The reader decrypts any byte range handed to it as an entry.
function stock(file) {
  const pak = bff.open(file), fd = fs.openSync(file, 'r'), size = fs.fstatSync(fd).size;
  const raw = (pos, n) => { const b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, pos); return b; };
  const plain = (pos, stored) => pak.read({ name: file, type: 0, pos, stored, crc: bff.jamcrc(raw(pos, stored)) });
  const head = raw(0, HEAD), table = plain(HEAD, head.readUInt32LE(0x118));
  return { pak, size, raw, plain, head, table, close: () => { pak.close(); fs.closeSync(fd); } };
}

// Rebuild a stock archive from its unpacked files. Only two things may differ: the encryption byte,
// and the CRC column, because stock CRCs cover the encrypted bytes. The name rows use another cipher and are compared by size only.
function rebuild(name) {
  const { pak, size, raw, plain, head, table, close } = stock(original(name));
  const runPos = head.readUInt32LE(0x124), runTable = raw(runPos, head.readUInt32LE(0x128)), runs = [];
  for (let p = 16; p < runTable.length; p += 16) runs.push([runTable.readUInt32LE(p), runTable.readUInt32LE(p + 4)]);
  const files = pak.entries.map((e, i) => ({ name: e.name, data: pak.read(e), time: table.readBigUInt64LE(i * ROW + 24) }));
  const ours = pack(files, { name: path.basename(name), compress: 'oodle', sector: head.readUInt32LE(0x14), runs, keepOrder: true });

  head[0x12D] = 0;
  assert(head.equals(ours.subarray(0, HEAD)), name + ': header differs');
  assert.equal(ours.length, size, name + ': size differs');
  const rows = Buffer.from(ours.subarray(HEAD, HEAD + table.length));
  for (let p = 0; p < table.length; p += ROW) { rows.writeUInt32LE(0, p + 34); table.writeUInt32LE(0, p + 34); }
  assert(rows.equals(table), name + ': file table differs');
  assert(runTable.equals(ours.subarray(runPos, runPos + runTable.length)), name + ': run table differs');
  for (const e of pak.entries) assert(plain(e.pos, e.stored).equals(ours.subarray(e.pos, e.pos + e.stored)), name + ': stored bytes differ: ' + e.name);
  close();
  return files.length;
}

function hashNames(files) {
  let n = 0;
  for (const file of files) {
    const { pak, table, close } = stock(file);
    pak.entries.forEach((e, i) => { assert.equal(nameHash(e.name), table.readBigUInt64LE(i * ROW), file + ': ' + e.name); n++; });
    close();
  }
  return n;
}

function roundTrip(tmp) {
  const root = path.join(tmp, 'in'), noise = Buffer.from(Array.from({ length: 5000 }, (_, i) => Math.imul(i + 1, 2654435761) >>> 24));
  const input = { 'Vehicles/New_Car/New_Car.CRD': Buffer.from('<x/>'.repeat(900)), 'vehicles/new_car/body.meb': noise, 'vehicles/new_car/body.bmt': Buffer.from('m'.repeat(2048)),
    'vehicles/textures/body_diff.dds': Buffer.alloc(70000, 7), 'text/one.txt': Buffer.from('1'), 'text/noextension': Buffer.from('plain') };
  for (const [name, data] of Object.entries(input)) { fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true }); fs.writeFileSync(path.join(root, name), data); }
  for (const compress of ['none', 'zlib', 'oodle']) for (const stream of [false, true]) {
    const file = path.join(tmp, compress + stream + '.bff');
    writeArchive(file, pack(fromFolder(root), { name: 'test', compress, stream }));
    const pak = bff.open(file), got = Object.fromEntries(pak.entries.map(e => [e.name, pak.read(e)]));
    assert.equal(pak.entries.length, Object.keys(input).length);
    for (const [name, data] of Object.entries(input)) assert(data.equals(got[name.toLowerCase().replace(/\//g, '\\')]), compress + ': ' + name);
    for (const e of pak.entries) assert(e.type === 0 ? e.stored === e.size : e.stored < e.size, 'stored size must tell raw and compressed apart: ' + e.name);
    assert.equal(pak.entries.some(e => e.type > 0), compress !== 'none');
    if (stream) assert.deepEqual(pak.entries.slice(0, 3).map(e => e.name.split('.').pop()), ['dds', 'bmt', 'meb']);
    pak.close();
  }
}

function refusals() {
  const one = Buffer.from('1'), bad = (files, opts, why) => assert.throws(() => pack(files, opts), why);
  bad([], {}, /nothing to pack/);
  bad([{ name: 'a.txt', data: Buffer.alloc(0) }], {}, /empty file/);
  bad([{ name: 'a/B.txt', data: one }, { name: 'A\\b.TXT', data: one }], {}, /same name twice/);
  bad([{ name: 'x'.repeat(256), data: one }], {}, /1 to 255/);
  bad([{ name: 'caf\u00e9.txt', data: one }], {}, /plain ASCII/);
  bad([{ name: '..\\a.txt', data: one }], {}, /relative path/);
  bad([{ name: 'a\\b\\', data: one }], {}, /relative path/);
  bad([{ name: 'a.txt', data: one }], { compress: 'lzx' }, /unknown compression/);
  const three = ['a', 'b', 'c'].map(n => ({ name: n + '.dds', data: one }));
  for (const runs of [[[1, 2]], [[0, 2], [1, 2]], [[0, 4]], [[0, 0]]]) bad(three, { stream: true, runs }, /runs must follow/);
  // Writing is switched off here, so a broken guard cannot touch the game folder.
  const { mkdirSync, writeFileSync } = fs; fs.mkdirSync = fs.writeFileSync = () => {};
  try {
    const target = path.join(PAK, '0000', 'patch.bff'), short = path.join(path.dirname(bff.GAME), 'PROJEC~1');
    const spellings = [target, target.toUpperCase(), '\\\\?\\' + target, '\\\\localhost\\' + target.replace(':', '$'), path.join(work, '..', '..', '..', '..', 'Pakfiles', 'x.bff')];
    if (fs.existsSync(short) && fs.realpathSync.native(short) === fs.realpathSync.native(bff.GAME)) spellings.push(path.join(short, 'Pakfiles', 'x.bff'));
    for (const file of spellings) assert.throws(() => writeArchive(file, one), /refusing/, file);
  } finally { Object.assign(fs, { mkdirSync, writeFileSync }); }
}

// A "never compress" pattern must hold for every file, also when it has the g flag.
function storeOption() {
  const files = ['a', 'b', 'c', 'd'].map(n => ({ name: n + '.dds', data: Buffer.alloc(500, 7) })), out = pack(files, { compress: 'zlib', store: /dds/g });
  files.forEach((_, i) => assert.equal(out[HEAD + i * ROW + 32], 0));
}

const work = path.join(__dirname, '..', 'build', 'tests', 'patch-test'); // temporary files go here and are removed at the end
fs.mkdirSync(work, { recursive: true });
const tmp = fs.mkdtempSync(path.join(work, 'tmp-'));
try {
  refusals(); storeOption(); console.log('refusals and options: ok');
  assert.equal(packTime(new Date(2018, 2, 12, 9, 8, 7, 6)), 0x7E2n << 48n | 3n << 44n | 12n << 39n | 9n << 34n | 8n << 28n | 7n << 22n | 6n << 12n);
  roundTrip(tmp); console.log('write then read back, 6 variants: ok');
  for (const name of ['PHYSICSMENU', 'PHYSICSPERSISTENT']) {
    const pak = bff.open(original(name)); // these two are one sorted list in stock
    pak.entries.forEach((e, i) => assert(!i || byName(pak.entries[i - 1], e) <= 0, 'order: ' + e.name)); pak.close();
  }
  console.log('table order equals PHYSICSMENU and PHYSICSPERSISTENT: ok');
  let total = 0; for (const name of SAMPLES) total += rebuild(name);
  console.log(`rebuilt ${SAMPLES.length} stock archives (${total} files): identical except the encryption byte and the CRC column`);
  const all = process.argv.includes('--all-names');
  const files = all ? fs.readdirSync(PAK, { recursive: true }).filter(f => /\.bff$/i.test(f)).map(f => path.join(PAK, f)) : SAMPLES.map(original);
  console.log(`path keys: ${hashNames(files)} stock names in ${files.length} archives, all equal`);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
