// Codecs for two car files: .vdfm (which physics files a car uses) with the container it shares with
// .mrdf .csdbin .cdp .cdv .cgp .vdp and most .bin files ("HRDF"), and .vhf (which meshes a car shows and where).
//   node tools/vdfm.js <file.vdfm>          print it
//   node tools/vdfm.js --test <folder>      rebuild every .vdfm below a folder and compare the bytes
//   node tools/vdfm.js --test-vhf           the same for every .vhf in the car archives, plus the rules of checkVhf
//                                           (needs node --no-warnings --experimental-ffi)
//   node tools/vdfm.js --test-csdbin        the same for the sound file (.csdbin) of every car, same flags
//
// Container: 51 02 01, section count, header padding, 2 version bytes, log2 of the alignment (4 = 16 bytes),
//   u64 hash of the file's own path, then per section { u32 size, u8 type, u8 padding, u16 0 }, then the sections.
//   0x01 data, 0x10 offsets of pointers inside data, 0x30 text block, 0x31 offsets of text pointers, 0x50 type ids.
// .vdfm: data is always 0x1A0 bytes. A part field that is missing from the 0x31 list means "not used".
'use strict';
const fs = require('fs'), path = require('path');

// ---- path hash: Jenkins lookup8 over the lower-case backslash path. Archives and HRDF headers both use it. ----
const M = (1n << 64n) - 1n;
function mix(a, b, c) {
  a = (a - b - c) & M; a ^= c >> 43n; b = (b - c - a) & M; b ^= (a << 9n) & M; c = (c - a - b) & M; c ^= b >> 8n;
  a = (a - b - c) & M; a ^= c >> 38n; b = (b - c - a) & M; b ^= (a << 23n) & M; c = (c - a - b) & M; c ^= b >> 5n;
  a = (a - b - c) & M; a ^= c >> 35n; b = (b - c - a) & M; b ^= (a << 49n) & M; c = (c - a - b) & M; c ^= b >> 11n;
  a = (a - b - c) & M; a ^= c >> 12n; b = (b - c - a) & M; b ^= (a << 18n) & M; c = (c - a - b) & M; c ^= b >> 22n;
  return [a, b, c];
}
function pathHash(name) {
  const k = Buffer.from(name.toLowerCase().replace(/\//g, '\\'), 'latin1');
  let a = 0n, b = 0n, c = 0x9E3779B97F4A7C13n, i = 0, left = k.length;
  for (; left >= 24; i += 24, left -= 24) [a, b, c] = mix((a + k.readBigUInt64BE(i)) & M, (b + k.readBigUInt64BE(i + 8)) & M, (c + k.readBigUInt64BE(i + 16)) & M);
  c = (c + BigInt(k.length)) & M;
  for (let j = 0; j < left; j++) {
    const v = BigInt(k[i + j]);
    if (j < 8) a = (a + (v << BigInt(8 * j))) & M; else if (j < 16) b = (b + (v << BigInt(8 * (j - 8)))) & M; else c = (c + (v << BigInt(8 * (j - 15)))) & M;
  }
  return mix(a, b, c)[2];
}

// ---- container ----
const isHrdf = b => b.length > 0x18 && b[0] === 0x51 && b[1] === 2 && b[2] === 1;
const padTo = (n, a) => (a - n % a) % a;

function parseHrdf(buf) {
  if (!isHrdf(buf)) throw new Error('not an HRDF file');
  const count = buf[3], sections = [];
  let p = 0x10 + 8 * count + buf[4];
  for (let i = 0; i < count; i++) {
    const o = 0x10 + 8 * i, size = buf.readUInt32LE(o), pad = buf[o + 5];
    if (p + size + pad > buf.length) throw new Error('section ' + i + ' runs past the end');
    sections.push({ type: buf[o + 4], data: Buffer.from(buf.subarray(p, p + size)) });
    p += size + pad;
  }
  if (p !== buf.length) throw new Error('trailing bytes');
  return { version: buf.readUInt16LE(5), align: 1 << buf[7], id: buf.readBigUInt64LE(8), sections };
}

function buildHrdf({ version, align, id, sections }) {
  const table = 0x10 + 8 * sections.length, head = Buffer.alloc(table + padTo(table, align));
  head.set([0x51, 2, 1, sections.length, head.length - table]);
  head.writeUInt16LE(version, 5); head[7] = Math.log2(align); head.writeBigUInt64LE(id, 8);
  const out = [head];
  sections.forEach((s, i) => {
    const pad = padTo(s.data.length, align), o = 0x10 + 8 * i;
    head.writeUInt32LE(s.data.length, o); head[o + 4] = s.type; head[o + 5] = pad;
    out.push(s.data, Buffer.alloc(pad));
  });
  return Buffer.concat(out);
}

const list64 = b => Array.from({ length: b.length / 8 }, (_, i) => Number(b.readBigUInt64LE(8 * i)));
const from64 = a => { const b = Buffer.alloc(8 * a.length); a.forEach((v, i) => b.writeBigUInt64LE(BigInt(v), 8 * i)); return b; };
const textAt = (b, o) => { const e = b.indexOf(0, o); if (o < 0 || e < 0) throw new Error('bad text offset ' + o); return b.toString('latin1', o, e); };

// The header holds the hash of the file's own path, so a renamed copy needs a new one.
function restamp(buf, oldPath, newPath) {
  if (!isHrdf(buf)) throw new Error('not an HRDF file: ' + oldPath);
  if (buf.readBigUInt64LE(8) !== pathHash(oldPath)) throw new Error('the stored path hash does not fit ' + oldPath);
  const b = Buffer.from(buf); b.writeBigUInt64LE(pathHash(newPath), 8); return b;
}

// ---- .vdfm ----
// Field offsets in the data section, in the order the texts are stored.
const PARTS = { chassis: 0x08, engine: 0x18, turbo: 0x20, gearbox: 0x30, suspension: 0x38, collision: 0x40, tyre: 0x48, hybrid: 0xB8 };
const DATA_SIZE = 0x1A0;

function parse(buf) {
  const h = parseHrdf(buf), types = h.sections.map(s => s.type).join();
  if (types !== '1,48,49,80' || h.sections[0].data.length !== DATA_SIZE) throw new Error('not a .vdfm (sections ' + types + ')');
  const data = h.sections[0].data, texts = h.sections[1].data, parts = {};
  for (const o of list64(h.sections[2].data)) {
    const part = Object.keys(PARTS).find(k => PARTS[k] === o);
    if (!part) throw new Error('unknown text field 0x' + o.toString(16));
    parts[part] = textAt(texts, Number(data.readBigUInt64LE(o)));
  }
  return { version: h.version, align: h.align, id: h.id, data, parts, tail: h.sections[3].data };
}

// The text block, pointers and pointer list are made again from `parts`; equal texts are stored once.
function build(doc) {
  const data = Buffer.from(doc.data), seen = new Map(), used = [];
  let size = 0; const texts = [];
  for (const [part, o] of Object.entries(PARTS)) {
    const t = doc.parts[part];
    if (t === undefined) { data.writeBigUInt64LE(0n, o); continue; }
    if (!seen.has(t)) { seen.set(t, size); texts.push(Buffer.from(t + '\0', 'latin1')); size += t.length + 1; }
    data.writeBigUInt64LE(BigInt(seen.get(t)), o); used.push(o);
  }
  return buildHrdf({ ...doc, sections: [{ type: 1, data }, { type: 0x30, data: Buffer.concat(texts) }, { type: 0x31, data: from64(used) }, { type: 0x50, data: doc.tail }] });
}

// How often a car pops and bangs, floats in the data section. Read from the game's code and from the 249 stock files, docs/sound.md.
const BANGS = { threshold: 0x16C, downshiftFactor: 0x170, liftSpeed: 0x174, shortestWait: 0x17C, longestWait: 0x180, downshift: 0x184, fullThrottle: 0x188, lift: 0x18C, turboDump: 0x190, loudDownshift: 0x194, loudLift: 0x198 };

// ---- .csdbin: which sounds a car uses, and how loud ----
// The data section: numbers, then the lists of numbers that fields 0x88 (gears) and 0x98 point to, then the texts in the order of
// their fields. Equal texts are stored once. The texts are made again from `texts` { field offset: text }, so they may have any length.
const SOUND_LISTS = [0x88, 0x98];
const SOUNDS = { engineBank: 0xA8, engine: 0xB0, engineInside: 0xB8, exhaust: 0xC0, exhaustInside: 0xC8, engineBank2: 0xD8, engine2: 0xE0, engineInside2: 0xE8, othersBank: 0x100, others: 0x108,
  turboBank: 0x110, turbo: 0x118, turboDump: 0x120, transmissionBank: 0x128, transmission: 0x130, gearBank: 0x148, gearUp: 0x150, gearDown: 0x158, splutterOthers: 0x168, splutter: 0x170, splutterInside: 0x178, backfireOthers: 0x180, backfire: 0x188, backfireInside: 0x190, shiftPop: 0x1D8 };
const LOUDNESS = { turbo: 0x0C, gearChange: 0x34, splutter: 0x38, backfire: 0x40, exhaustOnStab: 0x2B4 };
function parseSounds(buf) {
  const h = parseHrdf(buf), types = h.sections.map(s => s.type).join(), all = h.sections[0].data;
  if (types !== '1,16,50,51,80') throw new Error('not a .csdbin (sections ' + types + ')');
  const fields = list64(h.sections[1].data).filter(o => !SOUND_LISTS.includes(o)), at = o => Number(all.readBigUInt64LE(o)), texts = Object.fromEntries(fields.map(o => [o, textAt(all, at(o))]));
  return { ...h, data: Buffer.from(all.subarray(0, Math.min(...fields.map(at)))), lists: list64(h.sections[1].data).filter(o => SOUND_LISTS.includes(o)), texts };
}
function buildSounds(doc) {
  const data = Buffer.from(doc.data), seen = new Map(), out = [], fields = Object.keys(doc.texts).map(Number).sort((a, b) => a - b); let size = data.length;
  for (const o of fields) { const t = doc.texts[o]; if (!seen.has(t)) { seen.set(t, size); out.push(Buffer.from(t + '\0', 'latin1')); size += t.length + 1; } data.writeBigUInt64LE(BigInt(seen.get(t)), o); }
  return buildHrdf({ ...doc, sections: [{ type: 1, data: Buffer.concat([data, ...out]) }, { type: 0x10, data: from64([...doc.lists, ...fields].sort((a, b) => a - b)) }, ...doc.sections.slice(2)] });
}

// ---- .vhf: readable XML in one fixed style (four spaces per level, CRLF). Elements are { tag, at: attributes, kids }. ----
function parseVhf(buf) {
  const text = buf.toString('latin1'), root = { tag: '', at: {}, kids: [] }, open = [root], re = /<(\/?)([?\w]+)((?:\s+\w+="[^"]*")*)\s*([/?]?)>/g;
  let m, last = 0;
  while ((m = re.exec(text))) {
    if (text.slice(last, m.index).trim()) throw new Error('.vhf: unexpected text at ' + last);
    last = re.lastIndex;
    if (m[1]) { if (open.pop().tag !== m[2]) throw new Error('.vhf: wrong closing ' + m[2]); continue; }
    const e = { tag: m[2], at: Object.fromEntries([...m[3].matchAll(/(\w+)="([^"]*)"/g)].map(a => [a[1], a[2]])), kids: [] };
    open.at(-1).kids.push(e); if (!m[4]) open.push(e);
  }
  if (open.length !== 1 || text.slice(last).trim()) throw new Error('.vhf: ends in the middle');
  return root;
}
function buildVhf(root) {
  const out = [];
  const put = (e, pad) => {
    const head = `${pad}<${e.tag}${Object.entries(e.at).map(([k, v]) => ` ${k}="${v}"`).join('')}`;
    if (e.tag[0] === '?') out.push(head + '?>');
    else if (!e.kids.length) out.push(head + ' />');
    else { out.push(head + '>'); e.kids.forEach(k => put(k, pad + '    ')); out.push(`${pad}</${e.tag}>`); }
  };
  root.kids.forEach(k => put(k, ''));
  return Buffer.from(out.join('\r\n') + '\r\n', 'latin1');
}

const CORNERS = ['LF', 'RF', 'LR', 'RR'];
const nodesOf = e => e.kids.filter(k => k.tag === 'NODE');
const sceneOf = root => root.kids.find(k => k.tag === 'CAR').kids[0]; // the one HIERARCHY node: sphere, then matrix and node in turn

// What holds for all 234 stock exterior .vhf files. Returns the broken rules as sentences.
function checkVhf(root) {
  const bad = [], need = (ok, text) => { if (!ok) bad.push(text); };
  const scene = sceneOf(root), mats = scene.kids.filter(k => k.tag === 'MATRIX'), lods = nodesOf(scene), names = new Set();
  need(scene.at.type === 'HIERARCHY' && scene.kids[0].tag === 'SPHERE', 'the car does not start with a HIERARCHY node and its sphere');
  need(+scene.at.matrices === mats.length, `matrices says ${scene.at.matrices}, there are ${mats.length}`);
  need(+scene.at.subobjects === lods.length, `subobjects says ${scene.at.subobjects}, there are ${lods.length}`);
  need(mats.length === lods.length + 1 && scene.kids.length === 1 + mats.length + lods.length, 'there must be one matrix for each node, plus matrix 0');
  mats.forEach((m, i) => {
    need(+m.at.id === i, `matrix ${m.at.id} is number ${i} in the file`);
    need(m.at.parent === (i ? '0' : undefined), `matrix ${m.at.id} has parent ${m.at.parent}`);
    need(m.at.Scale === '1.000000' && Math.abs(Math.hypot(...m.at.Orientation.trim().split(/\s+/)) - 1) < 1e-3, `matrix ${m.at.id} is scaled or not a rotation`);
    need(m.at.Offset.trim().split(/\s+/).filter(v => Number.isFinite(+v)).length === 3, `matrix ${m.at.id} has a bad offset`);
  });
  for (const n of lods) {
    const name = n.at.Name, before = scene.kids[scene.kids.indexOf(n) - 1], kids = nodesOf(n), [sphere, control] = [n.kids[0], n.kids.at(-1)], say = (ok, t) => need(ok, `${name}: ${t}`);
    say(n.at.type === 'LOD' && /^[^a-z]+_LOD0$/.test(name), 'not a LOD node with an upper-case name ending in _LOD0');
    say(!names.has(name), 'name used twice'); names.add(name);
    say(before.tag === 'MATRIX' && before.at.id === n.at.MatrixNumber, 'does not follow its own matrix');
    say(sphere.tag === 'SPHERE' && control.tag === 'CONTROL' && n.kids.length === kids.length + 2, 'must hold a sphere, the levels and one CONTROL');
    say(+n.at.subobjects === kids.length, `subobjects says ${n.at.subobjects}, there are ${kids.length}`);
    say((control.at.Distances || '').trim().split(/\s+/).length === kids.length, 'needs one distance for each level');
    const same = kids[0]?.kids.find(k => k.tag === 'SPHERE');
    say(same && sphere.at.Centre === same.at.Centre && sphere.at.Radius === same.at.Radius, 'sphere differs from its first level');
    const exact = /_WHEEL_(LF|RF|LR|RR)_BLUR_/.test(name) ? 1 : /_(WHEEL|TIRE)_(LF|RF|LR|RR)_/.test(name) ? 3 : 0;
    say(exact ? kids.length === exact : kids.length >= 1 && kids.length <= 4, `has ${kids.length} levels, stock has ${exact || '1 to 4'}`);
    kids.forEach((k, i) => {
      const want = name.slice(0, -1) + 'ABCD'[i], is = (o, n) => o?.at.Name.toLowerCase() === n.toLowerCase(), meshes = k.at.type === 'DAMAGE' ? nodesOf(k) : [k];
      say(is(k, want), `level ${i + 1} is called ${k.at.Name}`);
      if (k.at.type === 'DAMAGE') say(k.at.subobjects === '2' && meshes.length === 2 && is(meshes[0], want) && is(meshes[1], want + '_dmg'), `${want} needs the mesh and its _dmg twin`);
      for (const o of meshes) {
        const [res, ball] = o.kids;
        say(o.at.type === 'OBJECT' && o.at.instances === '1' && /^\d+$/.test(o.at.userflags) && res?.tag === 'RESOURCE' && ball?.tag === 'SPHERE', `${o.at.Name} is not a complete mesh node`);
        say(o.at.MatrixNumber === n.at.MatrixNumber, `${o.at.Name} uses another matrix`);
        say((res?.at.Filename || '').split('\\').pop().toLowerCase() === o.at.Name.toLowerCase() + '.meb', `${o.at.Name} names another file`);
      }
    });
  }
  for (const c of CORNERS) for (const part of [`_WHEEL_${c}_LOD0`, `_WHEEL_${c}_BLUR_LOD0`, `_TIRE_${c}_LOD0`]) need(lods.filter(n => n.at.Name.endsWith(part)).length === 1, `there must be exactly one node ending in ${part}`);
  return bad;
}

module.exports = { PARTS, BANGS, SOUNDS, LOUDNESS, parseSounds, buildSounds, pathHash, isHrdf, parseHrdf, buildHrdf, restamp, parse, build, CORNERS, parseVhf, buildVhf, checkVhf, sceneOf, nodesOf };

if (require.main === module) {
  const [a, b] = process.argv.slice(2);
  if (a === '--test' && b) {
    let ok = 0; const bad = [];
    for (const f of fs.readdirSync(b, { recursive: true }).filter(f => /\.vdfm$/i.test(f)).sort()) {
      try { const d = fs.readFileSync(path.join(b, f)); if (!build(parse(d)).equals(d)) throw new Error('bytes differ'); ok++; } catch (e) { bad.push(f + ': ' + e.message); }
    }
    console.log(`${ok} of ${ok + bad.length} .vdfm files rebuild byte-identical`); bad.forEach(x => console.log('  ' + x));
    process.exitCode = bad.length || !ok ? 1 : 0;
  } else if (a === '--test-vhf') {
    const bff = require('./bff.js'), dir = path.join(bff.GAME, 'Pakfiles', 'Vehicles'), bad = []; let files = 0, outside = 0;
    for (const f of fs.readdirSync(dir).filter(f => /\.bff$/i.test(f) && !/_livery\./i.test(f))) {
      const pak = bff.open(path.join(dir, f));
      for (const e of pak.entries.filter(e => /\.vhf$/i.test(e.name))) {
        const d = pak.read(e), doc = parseVhf(d); files++;
        if (!buildVhf(doc).equals(d)) bad.push(e.name + ': bytes differ');
        if (!/cockpit/i.test(f)) { outside++; bad.push(...checkVhf(doc).map(x => `${e.name}: ${x}`)); } // cockpits are built in another way
      }
      pak.close();
    }
    console.log(`${files} .vhf files rebuilt, ${outside} of them exteriors checked against the rules, ${bad.length} problems`); bad.slice(0, 40).forEach(x => console.log('  ' + x));
    process.exitCode = bad.length || !files ? 1 : 0;
  } else if (a === '--test-csdbin') { // only the first archive of each car holds one
    const bff = require('./bff.js'), dir = path.join(bff.GAME, 'Pakfiles', 'Vehicles'), bad = []; let files = 0;
    for (const f of fs.readdirSync(dir).filter(f => /\.bff$/i.test(f) && !/_(livery|cockpit)\./i.test(f))) {
      const pak = bff.open(path.join(dir, f));
      for (const e of pak.entries.filter(e => /\.csdbin$/i.test(e.name))) { const d = pak.read(e); files++; if (!buildSounds(parseSounds(d)).equals(d)) bad.push(e.name + ': bytes differ'); }
      pak.close();
    }
    console.log(`${files - bad.length} of ${files} .csdbin files rebuild byte-identical`); bad.slice(0, 40).forEach(x => console.log('  ' + x));
    process.exitCode = bad.length || !files ? 1 : 0;
  } else if (a) {
    const d = parse(fs.readFileSync(a)); console.log('path hash ' + d.id.toString(16).padStart(16, '0'));
    for (const k in PARTS) console.log(k.padEnd(11) + (d.parts[k] ?? '(not used)'));
  } else console.log('usage: vdfm.js <file.vdfm> | --test <folder> | --test-vhf | --test-csdbin');
}
