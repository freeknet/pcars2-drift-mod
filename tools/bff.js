// Reader for Project CARS 2 .bff archives. Never writes to the archives.
// Format and key table follow the open-source PCarsTools project (MIT, github.com/Nenkai/PCarsTools).
// Decompression uses the Oodle DLL that ships with the game. Run node with --experimental-ffi.
'use strict';
const fs = require('fs'), path = require('path');
const GAME = path.resolve(__dirname, '..', '..');
const RAW_KEYS = JSON.parse(fs.readFileSync(path.join(__dirname, 'pc2-format.json'), 'utf8')).tableKeys;

const X = [0xAC, 0xC7, 0x91], wrap = v => v > 2 ? 0 : v;
const unmask = k => { k = [...k]; let t = 0, i; for (i = 0; i + 1 < k.length; i += 2) { const a = X[t] ^ k[i]; t = wrap(t + 1); const b = X[t] ^ k[i + 1]; t = wrap(t + 1); k[i] = b; k[i + 1] = a; } for (; i < k.length; i++) { k[i] ^= X[t]; t = wrap(t + 1); } return k; };
const KEYS = RAW_KEYS.map(unmask);
function rc4(key, inp) { const s = new Uint8Array(256); for (let i = 0; i < 256; i++) s[i] = i; let j = 0; for (let i = 0; i < 256; i++) { j = (j + s[i] + key[i % key.length]) & 255; const x = s[i]; s[i] = s[j]; s[j] = x; } const o = Buffer.alloc(inp.length); let a = 0; j = 0; for (let n = 0; n < inp.length; n++) { a = (a + 1) & 255; const x = s[a]; j = (j + x) & 255; const y = s[j]; s[a] = y; s[j] = x; o[n] = inp[n] ^ s[(x + y) & 255]; } return o; }

const rl = (v, n) => { n &= 31; return n ? ((v << n) | (v >>> (32 - n))) >>> 0 : v >>> 0; }, rr = (v, n) => rl(v, (32 - (n & 31)) & 31);
const NK = JSON.parse(fs.readFileSync(path.join(__dirname, 'pc2-format.json'), 'utf8')).nameKey;
const S = new Uint32Array(64);
{ const t = new Uint32Array(44); NK.forEach((c, y) => { t[y * 4] = c >>> 8 & 255; t[y * 4 + 1] = c >>> 24; t[y * 4 + 2] = c & 255; t[y * 4 + 3] = c >>> 16 & 255; }); S[0] = 0xB7E15163; for (let x = 1; x < 64; x++) S[x] = S[x - 1] + 0x9E3779B9; let a = 0, b = 0, i = 0, j = 0; for (let x = 1; x <= 192; x++) { a = rl((S[i] + a + b) >>> 0, 3); S[i] = a; let kr = t[j]; if (x <= 44) kr = (kr ^ ((0xAEB3F79A >>> ((j % 4) * 8)) & 255)) >>> 0; b = rl((kr + a + b) >>> 0, (a + b) & 31); t[j] = b; i = (i + 1) % 64; j = (j + 1) % 44; } }
function names(buf) { const n = buf.length & ~15, o = Buffer.from(buf); for (let p = 0; p < n; p += 16) { let k0 = o.readUInt32LE(p), k1 = o.readUInt32LE(p + 4), k2 = o.readUInt32LE(p + 8), k3 = o.readUInt32LE(p + 12); k2 = (k2 - S[63]) >>> 0; k0 = (k0 - S[62]) >>> 0; for (let i = 30; i >= 1; i--) { const kr = k3; k3 = k2; k2 = k1; k1 = k0; k0 = kr; const a = rl(Math.imul(k3, ((k3 << 1) + 1) >>> 0) >>> 0, 2), b = rl(Math.imul(k1, ((k1 << 1) + 1) >>> 0) >>> 0, 2); k2 = (rr((k2 - S[2 * i + 1]) >>> 0, b) ^ a) >>> 0; k0 = (rr((k0 - S[2 * i]) >>> 0, a) ^ b) >>> 0; } k3 = (k3 - S[1]) >>> 0; k1 = (k1 - S[0]) >>> 0; o.writeUInt32LE(k0, p); o.writeUInt32LE(k1, p + 4); o.writeUInt32LE(k2, p + 8); o.writeUInt32LE(k3, p + 12); } return o; }

const T = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const jamcrc = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return c >>> 0; };

let oodle;
function oodleDecompress(src, size) {
  if (!oodle) {
    const ffi = require('node:ffi');
    oodle = ffi.dlopen(path.join(GAME, 'oo2core_4_win64.dll'), {
      OodleLZ_Decompress: { return: 'int64', arguments: ['buffer', 'int64', 'buffer', 'int64', 'int32', 'int32', 'int32', 'pointer', 'int64', 'pointer', 'pointer', 'pointer', 'int64', 'int32'] },
    }).functions;
  }
  const dst = Buffer.alloc(size + 64); // small tail, some decoders write past the end
  const n = Number(oodle.OodleLZ_Decompress(src, BigInt(src.length), dst, BigInt(size), 1, 0, 0, 0n, 0n, 0n, 0n, 0n, 0n, 3));
  if (n !== size) throw new Error(`Oodle returned ${n}, expected ${size}`);
  return dst.subarray(0, size);
}

function open(file) {
  const fd = fs.openSync(path.isAbsolute(file) ? file : path.join(GAME, file), 'r');
  const h = Buffer.alloc(0x130); fs.readSync(fd, h, 0, 0x130, 0);
  if (h.toString('latin1', 0, 4) !== ' KAP') throw new Error('not a BFF: ' + file);
  const n = h.readUInt32LE(8), tl = h.readUInt32LE(0x118), el = h.readUInt32LE(0x120), enc = h[0x12D];
  let tb = Buffer.alloc(tl); fs.readSync(fd, tb, 0, tl, 0x130);
  let key = null;
  if (enc) { for (const k of KEYS) { const t = rc4(k, tb); if (t.readUInt32LE(12) === 0 && t[32] < 5 && t.readUInt32LE(16) > 0) { key = k; tb = t; break; } } if (!key) throw new Error('no table key fits ' + file); }
  const base = 0x130 + tl + 0x308;
  let eb = Buffer.alloc((el - 0x308 + 15) & ~15); fs.readSync(fd, eb, 0, eb.length, base);
  if (enc) eb = names(eb);
  const entries = [];
  for (let i = 0; i < n; i++) {
    const p = i * 42, no = Number(eb.readBigUInt64LE(i * 16)) - base;
    entries.push({ name: eb.toString('latin1', no + 1, no + 1 + eb[no]), pos: Number(tb.readBigUInt64LE(p + 8)), stored: tb.readUInt32LE(p + 16), size: tb.readUInt32LE(p + 20), type: tb[p + 32], crc: tb.readUInt32LE(p + 34) });
  }
  return {
    file, entries, close: () => fs.closeSync(fd),
    read(e) {
      const raw = Buffer.alloc(e.stored); fs.readSync(fd, raw, 0, e.stored, e.pos);
      if (jamcrc(raw) !== e.crc) throw new Error('CRC mismatch: ' + e.name);
      const d = key ? rc4(key, raw) : raw;
      if (e.type === 0) return d;
      if (e.type === 1) return require('zlib').inflateSync(d);
      return oodleDecompress(d, e.size);
    },
  };
}
module.exports = { open, jamcrc, GAME };

if (require.main === module) {
  const [cmd, file, a, b] = process.argv.slice(2);
  const pak = open(file);
  if (cmd === 'list') { const re = new RegExp(a || '.', 'i'); for (const e of pak.entries) if (re.test(e.name)) console.log(e.name, e.size, 'type' + e.type); }
  else if (cmd === 'extract') {
    const out = path.resolve(a), re = new RegExp(b || '.', 'i'); let ok = 0; const bad = [];
    for (const e of pak.entries) {
      if (!re.test(e.name)) continue;
      const dest = path.resolve(out, e.name.replace(/\\/g, '/'));
      if (!dest.startsWith(out + path.sep)) { bad.push(e.name + ': path escapes output folder'); continue; }
      try { const d = pak.read(e); if (d.length !== e.size) throw new Error('size ' + d.length + ' != ' + e.size); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, d); ok++; } catch (err) { bad.push(e.name + ': ' + err.message); }
    }
    console.log(`${file}: extracted ${ok}, failed ${bad.length}`); bad.slice(0, 20).forEach(x => console.log('  ' + x)); if (bad.length) process.exitCode = 1;
  } else console.log('usage: bff.js list <bff> [regex] | extract <bff> <outdir> [regex]');
}
