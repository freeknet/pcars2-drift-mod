// Codec for the "ShCB" physics files: .cdfbin .edfbin .gdfbin .sdfbin .tbfbin .hdtbin
// Item marker byte: bit 7 = flag (kept as is); bits 5-6 = kind; low 5 bits = count or type.
//   kind 0 row      n unnamed values: 2-bit types packed 4 per byte, then the values
//   kind 1 field    one named value of type (low bits)
//   kind 2 group    n named values: 4-bit types packed 2 per byte, then name+value each
//   kind 3 section  a section heading, name only
// Field types: 0 signed byte (-128 to 127), 1 int32, 2 float, 4 list, 6 / 7 text (1- or 2-byte offset into the string block), 8 empty.
// Lists: count in the low nibble, then 2-bit types (0 signed byte, 1 int32, 2 float), then values.
// 128 to 255 must be stored as int32. As a byte the game reads them as negative: a tyre pressure of 130 kPa became -126.
// A name is the 32-bit Jenkins lookup2 hash of the upper-case parameter name.
// The string block at the end of the file is opaque and is copied through unchanged.
'use strict';
const fs = require('fs'), path = require('path');
const u = x => x >>> 0;
function hash(name) { const k = Buffer.from(name.toUpperCase(), 'latin1'); let a = 0x9e3779b9, b = 0x9e3779b9, c = 0, l = k.length, i = 0; const g = j => k[j] || 0;
  const mix = () => { a = u(a - b); a = u(a - c); a = u(a ^ (c >>> 13)); b = u(b - c); b = u(b - a); b = u(b ^ (a << 8)); c = u(c - a); c = u(c - b); c = u(c ^ (b >>> 13)); a = u(a - b); a = u(a - c); a = u(a ^ (c >>> 12)); b = u(b - c); b = u(b - a); b = u(b ^ (a << 16)); c = u(c - a); c = u(c - b); c = u(c ^ (b >>> 5)); a = u(a - b); a = u(a - c); a = u(a ^ (c >>> 3)); b = u(b - c); b = u(b - a); b = u(b ^ (a << 10)); c = u(c - a); c = u(c - b); c = u(c ^ (b >>> 15)); };
  while (l >= 12) { a = u(a + u(g(i) << 24 | g(i + 1) << 16 | g(i + 2) << 8 | g(i + 3))); b = u(b + u(g(i + 4) << 24 | g(i + 5) << 16 | g(i + 6) << 8 | g(i + 7))); c = u(c + u(g(i + 8) << 24 | g(i + 9) << 16 | g(i + 10) << 8 | g(i + 11))); mix(); i += 12; l -= 12; }
  c = u(c + k.length); const q = j => j < l ? k[i + j] : 0; c = u(c + u(q(8) << 8 | q(9) << 16 | q(10) << 24)); b = u(b + u(q(4) | q(5) << 8 | q(6) << 16 | q(7) << 24)); a = u(a + u(q(0) | q(1) << 8 | q(2) << 16 | q(3) << 24)); mix(); return c; }

const dictFile = path.join(__dirname, 'names.json');
const NAMES = new Map(fs.existsSync(dictFile) ? JSON.parse(fs.readFileSync(dictFile, 'utf8')).map(n => [hash(n), n]) : []);
const label = h => NAMES.get(h) || '#' + h.toString(16).padStart(8, '0');


function parse(buf) {
  if (buf.toString('latin1', 0, 4) !== 'ShCB') throw new Error('not a ShCB file');
  const blocks = buf.readUInt32LE(0xC), start = 0x10 + 12 * blocks, end = start + buf.readUInt32LE(0x14);
  const items = []; let p = start;
  const prim = t => { let v; if (t === 0) v = buf.readInt8(p++); else if (t === 1) { v = buf.readInt32LE(p); p += 4; } else if (t === 2) { v = buf.readFloatLE(p); p += 4; } else throw new Error('bad value type ' + t + ' at 0x' + p.toString(16)); return v; };
  const value = f => {
    f.at = p;
    if (f.type === 4) { const n = buf[p] & 15, nb = Math.ceil((4 + 2 * n) / 8), t = []; if (n === 15) throw new Error('long list at 0x' + p.toString(16)); for (let i = 0; i < n; i++) { const bit = 4 + 2 * i; t.push(buf[p + (bit >> 3)] >> (bit & 7) & 3); } p += nb; f.t = t; f.v = t.map(prim); }
    else if (f.type === 6) f.v = buf.readUInt8(p++);
    else if (f.type === 7) { f.v = buf.readUInt16LE(p); p += 2; }
    else if (f.type === 8) f.v = null;
    else f.v = prim(f.type);
  };
  const key = () => { const h = buf.readUInt32LE(p); p += 4; return h; };
  while (p < end) {
    const at = p, m = buf[p++], kind = m >> 5 & 3, low = m & 31, it = { at, flag: m >> 7, kind };
    if (kind === 0) { const t = []; for (let i = 0; i < low; i++) t.push(buf[p + (i >> 2)] >> (2 * (i & 3)) & 3); p += Math.ceil(low / 4); it.t = t; it.v = t.map(prim); }
    else if (kind === 3) { if (low) throw new Error('section marker ' + m.toString(16)); it.h = key(); }
    else { const t = []; if (kind === 1) t.push(low); else { for (let i = 0; i < low; i++) t.push(buf[p + (i >> 1)] >> (4 * (i & 1)) & 15); p += Math.ceil(low / 2); }
      it.fields = t.map(type => { const f = { h: key(), type }; value(f); return f; }); }
    items.push(it);
  }
  if (p !== end) throw new Error('data overran: 0x' + p.toString(16) + ' != 0x' + end.toString(16));
  return { head: Buffer.from(buf.subarray(0, start)), items, tail: Buffer.from(buf.subarray(end)), end };
}

function build(doc) {
  const out = []; const b1 = v => out.push(Buffer.from([v]));
  const prim = (t, v) => { if (t === 0) { if (!Number.isInteger(v) || v < -128 || v > 127) throw new Error('byte out of range: ' + v); b1(v & 255); } else { const b = Buffer.alloc(4); if (t === 1) b.writeInt32LE(v); else b.writeFloatLE(v); out.push(b); } };
  const pack = (n, types, bits, lead) => { const b = Buffer.alloc(Math.ceil((lead + bits * types.length) / 8)); if (lead) b[0] = n; types.forEach((t, i) => { const o = lead + bits * i; b[o >> 3] |= t << (o & 7); }); out.push(b); };
  const key = h => { const b = Buffer.alloc(4); b.writeUInt32LE(h); out.push(b); };
  for (const it of doc.items) {
    const low = it.kind === 0 ? it.v.length : it.kind === 1 ? it.fields[0].type : it.kind === 2 ? it.fields.length : 0;
    b1(it.flag << 7 | it.kind << 5 | low);
    if (it.kind === 0) { pack(0, it.t, 2, 0); it.v.forEach((v, i) => prim(it.t[i], v)); }
    else if (it.kind === 3) key(it.h);
    else { if (it.kind === 2) pack(0, it.fields.map(f => f.type), 4, 0);
      for (const f of it.fields) { key(f.h); if (f.type === 4) { pack(f.v.length, f.t, 2, 4); f.v.forEach((v, i) => prim(f.t[i], v)); } else if (f.type === 6) b1(f.v); else if (f.type === 7) { b1(f.v & 255); b1(f.v >> 8); } else if (f.type !== 8) prim(f.type, f.v); } }
  }
  const data = Buffer.concat(out), head = Buffer.from(doc.head), delta = data.length - (doc.end - head.length);
  head.writeUInt32LE(head.readUInt32LE(8) + delta, 8); head.writeUInt32LE(data.length, 0x14);
  if (head.length > 0x1c) head.writeUInt32LE(head.readUInt32LE(0x24) + delta, 0x24);
  return Buffer.concat([head, data, doc.tail]);
}

// Set values. Keeps the stored type where the new value fits it. A byte grows to int32, anything with decimals to float.
function setValue(f, v) {
  const type = (old, x) => { if (typeof x !== 'number' || !Number.isFinite(x)) throw new Error('not a number: ' + x); return old === 2 || !Number.isInteger(x) ? 2 : old === 0 && x >= -128 && x <= 127 ? 0 : 1; };
  if (f.type === 4) { if (!Array.isArray(v) || v.length !== f.v.length) throw new Error('list length differs'); f.t = f.t.map((t, i) => type(t, v[i])); f.v = [...v]; }
  else if (f.type <= 2) { f.type = type(f.type, v); f.v = v; } else throw new Error('cannot set type ' + f.type);
}

const num = v => Number.isInteger(v) ? String(v) : String(+v.toPrecision(7));
const show = f => f.v === null ? '' : f.type >= 6 ? 'text@' + f.v : Array.isArray(f.v) ? '(' + f.v.map(num).join(', ') + ')' : num(f.v);
function toText(doc) { let sec = ''; const o = []; for (const it of doc.items) { if (it.kind === 3) { sec = label(it.h); o.push('', '[' + sec + ']'); } else if (it.kind === 0) o.push('  row ' + it.v.map(num).join('  ')); else o.push('  ' + it.fields.map(f => label(f.h) + '=' + show(f)).join('  ')); } return o.join('\n'); }
module.exports = { hash, label, NAMES, parse, build, setValue, toText };
if (require.main === module) console.log(toText(parse(fs.readFileSync(process.argv[2]))));
