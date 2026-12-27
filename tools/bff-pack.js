// Writer for Project CARS 2 .bff archives made of our own files. Always unencrypted. Reader: bff.js.
//   node tools/bff-pack.js <folder> <out.bff> [--stream] [--zlib | --oodle] [--store <regex>] [--name <text>]
// The folder is the archive root, so <folder>/vehicles/x/y.crd is stored as vehicles\x\y.crd.
// --oodle needs: node --no-warnings --experimental-ffi. Layout and proof: docs/archive-writer.md.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { jamcrc, GAME } = require('./bff.js');

const HEAD = 0x130, NAME_HEAD = 0x308, ROW = 42, NAME_ROW = 16, VERSION = 0x10400004; // version 1.1.0.4, the only one the game's header check accepts
const STREAMED = ['dds', 'bmt', 'meb', 'imb']; // file types stock car and track archives keep in runs, users after what they use
const align = (v, step) => Math.ceil(v / step) * step;
const stockName = name => name.replace(/\//g, '\\').toLowerCase();
const extOf = name => /\.([^.\\/]*)$/.exec(name)?.[1].toLowerCase() ?? '';

// Path key: Bob Jenkins' lookup8 over the lower-case path. Full 24-byte blocks are read big-endian, the rest little-endian.
const u64 = v => BigInt.asUintN(64, v);
function mix(a, b, c) {
  a = u64(a); b = u64(b); c = u64(c);
  for (const [x, y, z] of [[43n, 9n, 8n], [38n, 23n, 5n], [35n, 49n, 11n], [12n, 18n, 22n]]) {
    a = u64(a - b - c) ^ (c >> x);
    b = u64(b - c - a) ^ u64(a << y);
    c = u64(c - a - b) ^ (b >> z);
  }
  return [a, b, c];
}
function nameHash(name) {
  const k = Buffer.from(stockName(name), 'latin1'), rest = Buffer.alloc(24);
  let a = 0n, b = 0n, c = 0x9E3779B97F4A7C13n, p = 0;
  for (; k.length - p >= 24; p += 24) [a, b, c] = mix(a + k.readBigUInt64BE(p), b + k.readBigUInt64BE(p + 8), c + k.readBigUInt64BE(p + 16));
  k.copy(rest, 0, p);
  return mix(a + rest.readBigUInt64LE(0), b + rest.readBigUInt64LE(8), c + BigInt(k.length) + (rest.readBigUInt64LE(16) << 8n))[2];
}

// Time stamp, high to low: year 16 bits, month 4, day 5, hour 5, minute 6, second 6, millisecond 10, unused 12.
function packTime(d) {
  const parts = [[d.getMonth() + 1, 4n], [d.getDate(), 5n], [d.getHours(), 5n], [d.getMinutes(), 6n], [d.getSeconds(), 6n], [d.getMilliseconds(), 10n], [0, 12n]];
  return parts.reduce((v, [x, bits]) => v << bits | BigInt(x), BigInt(d.getFullYear()));
}

// Table order of the boot and physics archives: hyphens ignored, then . \ _ before digits before letters.
// The game looks files up by key, so the order is only for likeness.
const sortKey = name => stockName(name).replace(/-/g, '').replace(/[.\\_]/g, c => ({ '.': '\x01', '\\': '\x02', _: '\x03' })[c]);
const byName = (x, y) => { const a = sortKey(x.name), b = sortKey(y.name); return a < b ? -1 : a > b ? 1 : 0; };

let oodle;
function oodleCompress(data) {
  oodle ??= require('node:ffi').dlopen(path.join(GAME, 'oo2core_4_win64.dll'), {
    OodleLZ_Compress: { return: 'int64', arguments: ['int32', 'buffer', 'int64', 'buffer', 'int32', 'pointer', 'pointer', 'pointer', 'pointer', 'int64'] },
  }).functions;
  const out = Buffer.alloc(data.length + 274 * Math.ceil(data.length / 0x40000) + 64); // Oodle's stated worst case, plus a margin
  const n = Number(oodle.OodleLZ_Compress(8, data, BigInt(data.length), out, 4, 0n, 0n, 0n, 0n, 0n)); // Kraken, level Normal, as stock
  if (n <= 0) throw new Error('Oodle could not compress');
  return out.subarray(0, n);
}
const METHODS = { none: null, zlib: [1, d => zlib.deflateSync(d)], oodle: [3, oodleCompress] };

// Stored form of one file. The game unpacks a file when its stored size differs from its real size, and the type picks how.
// So a result that did not shrink must be stored raw, as in stock.
function encode(data, method) {
  if (method) { const out = method[1](data); if (out.length < data.length) return { type: method[0], bytes: out }; }
  return { type: 0, bytes: data };
}

// Build an archive in memory. files: [{ name, data, time? }], time = Date or a raw stamp.
// opts: name (archive name), compress 'none'|'zlib'|'oodle', store (regex of names never compressed),
//   stream (car and track layout: 16-byte steps plus a run table; default is the boot and physics layout),
//   keepOrder, runs [[first, count], ...] and sector override what stream chooses. Runs count rows after sorting.
function pack(files, opts = {}) {
  const { name = 'archive', compress = 'none', store, stream = false, keepOrder = false } = opts;
  if (!(compress in METHODS)) throw new Error('unknown compression: ' + compress);
  if (!files.length) throw new Error('nothing to pack');
  if (!/^[\x20-\x7e]{1,255}$/.test(name)) throw new Error('bad archive name: ' + name);
  const sector = opts.sector ?? (stream ? 16 : 2048);

  const rows = files.map(f => ({ ...f, name: stockName(f.name) })), seen = new Set();
  for (const f of rows) {
    if (!/^[\x20-\x7e]{1,255}$/.test(f.name)) throw new Error('name must be 1 to 255 plain ASCII characters: ' + f.name);
    if (/^\\|:|\\\\|(^|\\)\.\.?(\\|$)|\\$/.test(f.name)) throw new Error('name must be a plain relative path: ' + f.name);
    if (seen.has(f.name)) throw new Error('same name twice: ' + f.name);
    if (!f.data.length) throw new Error('empty file (no stock archive has one): ' + f.name);
    seen.add(f.name);
  }
  if (!keepOrder) {
    rows.sort(byName);
    const rank = f => (STREAMED.indexOf(extOf(f.name)) + STREAMED.length + 1) % (STREAMED.length + 1); // not streamed = last
    if (stream) rows.sort((x, y) => rank(x) - rank(y));
  }
  const runs = opts.runs ?? (stream ? rows.flatMap((f, i) => STREAMED.includes(extOf(f.name)) ? [[i, 1]] : []) : []);
  // The streaming loader counts files from the first row and ignores the start number, so a gap would shift every later run.
  let next = 0;
  for (const [first, count] of runs) {
    if (first !== next || !Number.isInteger(count) || count < 1 || first + count > rows.length) throw new Error(`runs must follow each other from file 0: [${first}, ${count}]`);
    next += count;
  }

  // Name table: rows of offset and time, then length-prefixed names. Stock reserves 256 bytes, doubled until the table fits.
  const tableSize = rows.length * ROW, nameBase = HEAD + tableSize + NAME_HEAD;
  const nameSize = rows.reduce((n, f) => n + NAME_ROW + 1 + f.name.length, 0);
  let reserve = 256; while (reserve < nameSize) reserve *= 2;
  const runPos = nameBase + reserve, runSize = runs.length ? 16 + 16 * runs.length : 0;
  const dataPos = align(runPos + runSize, sector), out = Buffer.alloc(dataPos), chunks = [out];

  out.write(' KAP', 0, 'latin1');
  out.writeUInt32LE(VERSION, 4);
  out.writeUInt32LE(rows.length, 8);
  out.writeBigUInt64LE(BigInt(dataPos), 0x0C);
  out.writeUInt32LE(sector, 0x14);
  out.write(name, 0x18, 'latin1');
  out.writeUInt32LE(tableSize, 0x118); // 0x11C, the CRC table size, stays 0 as in stock
  out.writeUInt32LE(NAME_HEAD + nameSize, 0x120);
  if (runs.length) { out.writeUInt32LE(runPos, 0x124); out.writeUInt32LE(runSize, 0x128); }
  // 0x12C flags = 0, 0x12D encryption = 0 (none), then two bytes of padding

  const nameHead = HEAD + tableSize;
  out.write(' TXE', nameHead, 'latin1');
  out.writeUInt32LE(nameSize, nameHead + 4);
  out.write('Phoenix_Cert.xml', nameHead + 8, 'latin1'); // the same three labels in every stock archive: config, root (empty), platform
  out.write('PC', nameHead + 0x208, 'latin1');

  let pos = dataPos, end = dataPos, text = nameBase + rows.length * NAME_ROW;
  rows.forEach((f, i) => {
    let coded;
    try { coded = encode(f.data, store && f.name.search(store) >= 0 ? null : METHODS[compress]); } catch (e) { throw new Error(f.name + ': ' + e.message); }
    const { type, bytes } = coded, time = typeof f.time === 'bigint' ? f.time : packTime(f.time ?? new Date()), row = HEAD + i * ROW;
    if (pos > end) chunks.push(Buffer.alloc(pos - end));
    chunks.push(bytes);
    out.writeBigUInt64LE(nameHash(f.name), row);
    out.writeBigUInt64LE(BigInt(pos), row + 8);
    out.writeUInt32LE(bytes.length, row + 16);
    out.writeUInt32LE(f.data.length, row + 20);
    out.writeBigUInt64LE(time, row + 24);
    out[row + 32] = type;
    out[row + 33] = 4; // the same in all 610,562 stock rows
    out.writeUInt32LE(jamcrc(bytes), row + 34);
    out.write(extOf(f.name).slice(0, 3), row + 38, 'latin1');
    out.writeBigUInt64LE(BigInt(text), nameBase + i * NAME_ROW); // from the start of the file, not of the table
    out.writeBigUInt64LE(time, nameBase + i * NAME_ROW + 8);
    out[text] = f.name.length; out.write(f.name, text + 1, 'latin1');
    text += 1 + f.name.length;
    f.pos = pos; f.end = end = pos + bytes.length;
    pos = align(end, sector);
  });
  if (end > 0x7FFFFFFF) throw new Error('archive over 2 GB: split it');

  // Run table: files next to each other that are read in one go. Each row is first, count, bytes from first to last, 0.
  if (runs.length) {
    out.write('DHSA', runPos, 'latin1');
    out.writeUInt32LE(0x10000000, runPos + 4);
    out.writeUInt32LE(runs.length, runPos + 8);
    runs.forEach(([first, count], i) => [first, count, rows[first + count - 1].end - rows[first].pos, 0].forEach((v, k) => out.writeUInt32LE(v, runPos + 16 + 16 * i + 4 * k)));
  }
  return Buffer.concat(chunks);
}

function fromFolder(root) {
  return fs.readdirSync(root, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => {
    const file = path.join(e.parentPath, e.name);
    return { name: path.relative(root, file), data: fs.readFileSync(file), time: fs.statSync(file).mtime };
  });
}

// The path as Windows stores it, so short names (PROJEC~1) and links are seen through. The last parts need not exist yet.
const realPath = p => fs.existsSync(p) || path.dirname(p) === p ? fs.realpathSync.native(p) : path.join(realPath(path.dirname(p)), path.basename(p));
const isInside = (file, dir) => (realPath(path.resolve(file)) + path.sep).toLowerCase().startsWith((realPath(path.resolve(dir)) + path.sep).toLowerCase());

// Never write into the game's own folders: installing is a separate, reversible step. Network paths can lead there too.
function writeArchive(file, data) {
  const full = path.resolve(file);
  const network = full.startsWith('\\\\') || realPath(full).startsWith('\\\\');
  if (network || (isInside(full, GAME) && !isInside(full, path.join(__dirname, '..')))) throw new Error('refusing to write into the game folder or to a network path: ' + full);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, data);
}
module.exports = { pack, fromFolder, writeArchive, nameHash, packTime, byName, stockName };

if (require.main === module) {
  const args = process.argv.slice(2), take = flag => { const i = args.indexOf(flag); return i < 0 ? undefined : args.splice(i, 2)[1]; }, has = flag => { const i = args.indexOf(flag); return i >= 0 && !!args.splice(i, 1); };
  const store = take('--store'), name = take('--name'), stream = has('--stream'), compress = has('--oodle') ? 'oodle' : has('--zlib') ? 'zlib' : 'none';
  const [folder, out] = args;
  if (!out || args.length > 2) { console.log('usage: bff-pack.js <folder> <out.bff> [--stream] [--zlib | --oodle] [--store <regex>] [--name <text>]'); process.exitCode = 2; }
  else if (isInside(out, folder)) throw new Error('put the archive outside the folder being packed, or the next run packs it too');
  else {
    const files = fromFolder(folder), data = pack(files, { name: name ?? path.basename(out).replace(/\.bff$/i, ''), stream, compress, store: store && new RegExp(store, 'i') });
    writeArchive(out, data);
    console.log(`${out}: ${files.length} files, ${data.length} bytes`);
  }
}
