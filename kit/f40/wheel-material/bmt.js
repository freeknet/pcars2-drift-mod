// Reader and writer for compiled materials (.bmt). The game's own shaders are not touched, only their settings.
//   parse(buf) / build(m)        exact file structure
//   view(m)                      { name, shader, textures, params, flags } for reading
//   edit(buf, { strings, params }) strings: { old: new }, params: { name: value }. Returns a new Buffer. The value has the kind the setting has:
//                                a number, a list of numbers (metallicColour has four), or true and false for a switch (raceCarPaint)
//   node bmt.js <file.bmt> ...   prints a summary
// Layout, little-endian: "BLMY", 7, file size, 0; seven 16-byte entries (tag, size, offset, 0); then the seven sections.
//   HEAD  counts: elements, attributes, lookups, numbers, strings, booleans, links
//   ELMT  28 bytes each: name hash, first attribute, attribute count, child count, first child,
//         next brother, next of the same name (the last three -1 if none)
//   ATTR  20 bytes each: name hash, type (0 number, 1 boolean, 2 text), place, count, next
//   COLL  16 bytes each: name lookups. NUMB floats. BOOL one bit each. STRS texts, each ended and padded with zeros to 4
'use strict';
const TAGS = ['HEAD', 'ELMT', 'ATTR', 'COLL', 'NUMB', 'BOOL', 'STRS'];

function parse(b) {
  if (b.toString('latin1', 0, 4) !== 'BLMY' || b.readUInt32LE(4) !== 7 || b.readUInt32LE(8) !== b.length) throw new Error('not a .bmt');
  const part = {}; let end = 128;
  TAGS.forEach((tag, i) => { const p = 16 + 16 * i, size = b.readUInt32LE(p + 4), at = b.readUInt32LE(p + 8); if (b.toString('latin1', p, p + 4) !== tag || at !== end) throw new Error('unexpected section ' + i); part[tag] = b.subarray(at, end = at + size); });
  const strings = [], places = new Map(); for (let p = 0; p < part.STRS.length;) { const e = part.STRS.indexOf(0, p); places.set(p, strings.length); strings.push(part.STRS.toString('latin1', p, e)); p = e + 4 - (e & 3); }
  const attributes = []; for (let p = 0; p < part.ATTR.length; p += 20) {
    const [hash, type, place, count, next] = [0, 4, 8, 12, 16].map(o => part.ATTR.readUInt32LE(p + o)); if (type > 2 || type === 2 && !places.has(place)) throw new Error('unknown attribute');
    attributes.push({ hash, type, place: type === 2 ? places.get(place) : place, count, next });
  }
  const numbers = Array.from({ length: part.NUMB.length / 4 }, (_, i) => part.NUMB.readFloatLE(4 * i));
  return { counts: Array.from({ length: 7 }, (_, i) => part.HEAD.readUInt32LE(4 * i)), elements: part.ELMT, attributes, lookups: part.COLL, numbers, booleans: part.BOOL, strings };
}

function build(m) {
  const u32 = a => Buffer.from(Uint32Array.from(a).buffer), places = []; let at = 0;
  const texts = m.strings.map(s => { const n = Buffer.byteLength(s, 'latin1'), b = Buffer.alloc(n + 4 - (n & 3)); b.write(s, 'latin1'); places.push(at); at += b.length; return b; });
  const counts = [...m.counts]; counts[3] = m.numbers.length; counts[4] = m.strings.length;
  const body = [u32(counts), m.elements, u32(m.attributes.flatMap(a => [a.hash, a.type, a.type === 2 ? places[a.place] : a.place, a.count, a.next])), m.lookups, Buffer.from(Float32Array.from(m.numbers).buffer), m.booleans, Buffer.concat(texts)];
  const size = body.reduce((n, b) => n + b.length, 128), head = Buffer.alloc(128); head.write('BLMY'); head.writeUInt32LE(7, 4); head.writeUInt32LE(size, 8); at = 128;
  body.forEach((b, i) => { head.write(TAGS[i], 16 + 16 * i); head.writeUInt32LE(b.length, 20 + 16 * i); head.writeUInt32LE(at, 24 + 16 * i); at += b.length; });
  return Buffer.concat([head, ...body]);
}

// A setting is an element with a type text (EPT_...) and a name. Its value is on a child element.
function settings(m) {
  const at = (i, k) => m.elements.readUInt32LE(28 * i + 4 * k), own = i => m.attributes.slice(at(i, 1), at(i, 1) + at(i, 2)), text = a => a.type === 2 ? m.strings[a.place] : '', out = [];
  for (let i = 0; i < m.elements.length / 28; i++) {
    const kind = own(i).find(a => /^EPT_/.test(text(a))), values = []; if (!kind) continue;
    for (let k = at(i, 4); k !== 0xFFFFFFFF; k = at(k, 5)) values.push(...own(k).filter(a => !/^ET_/.test(text(a))));
    out.push({ name: text(own(i).find(a => a !== kind)), kind: text(kind), value: values[0] });
  }
  return out;
}
const bit = (m, i) => m.booleans[i >> 3] >> (i & 7) & 1;
function view(m) {
  const textures = {}, params = {};
  for (const { name, kind, value: a } of settings(m)) if (kind === 'EPT_TEXTURE') textures[name] = m.strings[a.place]; else params[name] = a.type === 1 ? !!bit(m, a.place) : a.count > 1 ? m.numbers.slice(a.place, a.place + a.count) : +m.numbers[a.place].toFixed(5);
  const s = m.strings, fx = s.findIndex(t => /\.fx$/i.test(t));
  return { name: s[fx - 1], shader: s[fx].replace(/.*\\/, ''), textures, params, flags: s.filter(t => /^(USE_|ENV_|DIRT_|DUST_|NORMAL_|SPECULAR_|MATTE|EBF_|BROKEN)/.test(t)) };
}

function edit(buf, { strings = {}, params = {} }) {
  const m = parse(buf), all = settings(m);
  for (const [from, to] of Object.entries(strings)) { const i = m.strings.findIndex(s => s.toLowerCase() === from.toLowerCase()); if (i < 0) throw new Error('no text ' + from); m.strings[i] = to; }
  for (const [name, v] of Object.entries(params)) {
    const a = all.find(s => s.name === name && s.kind !== 'EPT_TEXTURE')?.value, list = Array.isArray(v) ? v : [v]; if (!a) throw new Error('no setting called ' + name);
    if (a.type === 1) { // in place: in none of 3,357 stock materials do two settings share a switch
      if (typeof v !== 'boolean') throw new Error(name + ' is a switch, it takes true or false');
      m.booleans = Buffer.from(m.booleans); const at = a.place >> 3, bit = 1 << (a.place & 7); m.booleans[at] = v ? m.booleans[at] | bit : m.booleans[at] & ~bit; continue;
    }
    if (a.type !== 0 || list.length !== a.count || !list.every(Number.isFinite)) throw new Error(`${name} takes ${a.count === 1 ? 'a number' : a.count + ' numbers'}`);
    a.place = m.numbers.length; m.numbers.push(...list); // new numbers, because settings share equal ones
  }
  return build(m);
}

module.exports = { parse, build, view, edit };
if (require.main === module) for (const f of process.argv.slice(2)) console.log(f.replace(/.*[\\/]/, ''), view(parse(require('fs').readFileSync(f))));
