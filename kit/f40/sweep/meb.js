// Independent .meb reader (does not use tools/mesh.js). Written from docs/mesh-format.md only.
// Sections of type 20 (protected positions) are skipped by length; only their type is reported.
'use strict';
const fs = require('fs');
const SIZE = { 0: 4, 1: 8, 2: 12, 3: 16, 4: 4, 5: 4, 20: 12 };
module.exports = function read(file, { headerOnly = false } = {}) {
  const b = fs.readFileSync(file), v = new DataView(b.buffer, b.byteOffset, b.length); let p = 0;
  const u32 = () => { const x = v.getUint32(p, true); p += 4; return x; }, f = n => Array.from({ length: n }, () => { const x = v.getFloat32(p, true); p += 4; return x; });
  const pad = () => { while (p % 4) if (b[p++]) throw new Error('nonzero pad'); }, str = () => { let s = ''; while (b[p]) s += String.fromCharCode(b[p++]); p++; return s; };
  const m = { file, flags: [...b.subarray(0, 8)] }; p = 8; m.name = str(); pad();
  m.nv = u32(); const ns = u32(), nm = u32(); m.sphere = f(4); m.box = f(6);
  if (m.flags[4]) { const n = u32(), size = u32(), end = p + size; m.boneNames = Array.from({ length: n }, str); pad(); if (p !== end) throw new Error('bone block'); m.boneMat = m.boneNames.map(() => f(12)); }
  m.keys = []; m.sec = {};
  for (let i = 0; i < ns; i++) { const t = u32(), us = u32(), ix = u32(), k = [t, us, ix].join('.'); if (!(t in SIZE)) throw new Error('type ' + t); m.keys.push(k); const n = SIZE[t] * m.nv; if (p + n > b.length) throw new Error('short section');
    if (t !== 20 && !headerOnly) { if (t < 4) { const a = new Float32Array(n / 4); for (let j = 0; j < a.length; j++) a[j] = v.getFloat32(p + 4 * j, true); m.sec[k] = a; } else m.sec[k] = Uint8Array.from(b.subarray(p, p + n)); } p += n; }
  m.mats = [];
  for (let i = 0; i < nm; i++) { const t = { path: str() }; pad(); t.zero = u32(); const nt = u32(); if (m.flags[4]) { const n = u32(); t.bones = Array.from({ length: n }, () => { const x = v.getUint16(p, true); p += 2; return x; }); pad(); }
    t.idx = new Uint16Array(3 * nt); for (let j = 0; j < 3 * nt; j++) { t.idx[j] = v.getUint16(p, true); p += 2; } pad(); t.min = v.getUint16(p, true); t.max = v.getUint16(p + 2, true); p += 4; t.sphere = f(4); t.box = f(6); m.mats.push(t); }
  m.left = b.length - p; return m;
};
