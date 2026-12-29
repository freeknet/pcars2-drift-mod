// Codec for the game's sound banks (FMOD Studio, format 0x50): Audio/**/*.bank
//
//   node tools/fsb.js <file.bank>                 what is in it: events, layers, samples
//   node tools/fsb.js <file.bank> --wav <folder>  the samples as .wav files (stock sounds: never into this repository)
//
// A bank is a RIFF file, form "FEV ". Two parts matter:
//   LIST PROJ  the events: parameters, tracks, instruments, curves. Small pieces that name each other by 16-byte ids.
//   SND        all samples in one block, format FSB5. An instrument finds its sample by NUMBER (chunk "WAV "), not by name.
// SNDH says where the FSB5 block starts in the file. It must start at a multiple of 32, and it does so in every stock bank.
//
// Lists inside the pieces: 2 bytes with count * 2 + 1, then (only when there are entries) 2 bytes size of one entry, then the entries.
// Layout facts were checked on all stock banks (test-fsb.js). Names of fields follow FMOD Studio.
'use strict';
const fs = require('fs'), path = require('path');
const NONE = '0'.repeat(32);

// ---------------------------------------------------------------- RIFF tree
// A node with kids is a LIST (or the RIFF itself), a node with data is a piece. An odd size gets one filler byte, which is kept.
function readTree(buf) {
  const node = (at, end) => {
    const id = buf.toString('latin1', at, at + 4), size = buf.readUInt32LE(at + 4), stop = at + 8 + size;
    if (stop > end) throw new Error(`chunk ${id} at ${at} runs over its parent`);
    if (id !== 'LIST' && id !== 'RIFF') return [{ id, at: at + 8, data: Buffer.from(buf.subarray(at + 8, stop)), fill: size & 1 ? buf[stop] : undefined }, stop + (size & 1)];
    const n = { id, type: buf.toString('latin1', at + 8, at + 12), kids: [] };
    let p = at + 12; while (p < stop) { const [k, next] = node(p, stop); n.kids.push(k); p = next; }
    if (p !== stop) throw new Error(`chunk ${n.type} at ${at} does not end with its last kid`);
    return [n, stop];
  };
  const [root, end] = node(0, buf.length);
  if (root.id !== 'RIFF' || root.type !== 'FEV ') throw new Error('not an FMOD Studio bank');
  if (end !== buf.length) throw new Error('bytes after the RIFF');
  return root;
}
const sizeOf = n => n.kids ? 12 + n.kids.reduce((s, k) => s + sizeOf(k), 0) : 8 + n.data.length + (n.data.length & 1);
function writeTree(root) {
  const out = Buffer.alloc(sizeOf(root)); let p = 0;
  const put = n => {
    const size = sizeOf(n); out.write(n.id, p, 'latin1');
    if (n.kids) { out.writeUInt32LE(size - 8, p + 4); out.write(n.type, p + 8, 'latin1'); p += 12; n.kids.forEach(put); return; }
    out.writeUInt32LE(n.data.length, p + 4); n.data.copy(out, p + 8); p += 8 + n.data.length; if (n.data.length & 1) out[p++] = n.fill || 0;
  };
  put(root); return out;
}
const child = (n, type) => n && n.kids && n.kids.find(k => k.type === type || (!k.kids && k.id === type));
const leavesOf = n => n.kids ? n.kids.flatMap(leavesOf) : [n];

// ---------------------------------------------------------------- lists and texts inside the pieces
const guidAt = (b, o) => b.toString('hex', o, o + 16);
// FMOD writes an id for people as {00112233-4455-...}, with the first three groups turned round.
const guidText = h => { const r = s => s.match(/../g).reverse().join(''); return `{${r(h.slice(0, 8))}-${r(h.slice(8, 12))}-${r(h.slice(12, 16))}-${h.slice(16, 20)}-${h.slice(20)}}`; };
class Cursor {
  constructor(b, p = 0) { this.b = b; this.p = p; }
  u8() { return this.b[this.p++]; }
  u16() { this.p += 2; return this.b.readUInt16LE(this.p - 2); }
  u32() { this.p += 4; return this.b.readUInt32LE(this.p - 4); }
  i32() { this.p += 4; return this.b.readInt32LE(this.p - 4); }
  f() { this.p += 4; return this.b.readFloatLE(this.p - 4); }
  guid() { this.p += 16; return guidAt(this.b, this.p - 16); }
  // Counts of 0x8000 and more take four bytes.
  x16() { const lo = this.u16(); return lo & 0x8000 ? (lo & 0x7fff) + this.u16() * 0x8000 : lo; }
  list(each) { const n = this.x16() >> 1, out = []; if (!n) return out; this.entry = this.u16(); for (let i = 0; i < n; i++) out.push(each(this)); return out; }
  text() { const n = this.x16(); this.p += n; return this.b.toString('latin1', this.p - n, this.p); }
}
const x16 = n => { const b = Buffer.alloc(n < 0x8000 ? 2 : 4); if (n < 0x8000) b.writeUInt16LE(n); else { b.writeUInt16LE(0x8000 | n & 0x7fff); b.writeUInt16LE(n >>> 15, 2); } return b; };
const listOf = (size, rows) => { if (!rows.length) return x16(1); const s = Buffer.alloc(2); s.writeUInt16LE(size); return Buffer.concat([x16(rows.length * 2 + 1), s, ...rows]); };
const floats = (...v) => { const b = Buffer.alloc(4 * v.length); v.forEach((x, i) => b.writeFloatLE(x, 4 * i)); return b; };

// ---------------------------------------------------------------- FADPCM, the codec of every stock car sound
// One frame: 140 bytes, 256 samples of one channel. Two-channel sounds take turns, frame by frame.
//   u32  8 predictor numbers of 4 bits   u32  8 step numbers of 4 bits   i16 last sample   i16 the one before
//   8 groups of 16 bytes = 32 samples of 4 bits, low half first
// The two history samples are the true ones, not the decoded ones, so errors do not travel from frame to frame. In frame 0 they are the
// END of the sound: that is what makes a loop without a click. Checked on 96,000 stock frames: decoded and stored history agree within noise, 35 dB down.
const FRAME = 140, PER_FRAME = 256, COEF = [[0, 0], [60, 0], [122, 60], [115, 52], [98, 55], [0, 0], [0, 0]];
const clamp = v => v > 32767 ? 32767 : v < -32768 ? -32768 : v;
function decodeFadpcm(data, channels, length) {
  const out = Array.from({ length: channels }, () => new Int16Array(length)), frames = Math.ceil(length / PER_FRAME);
  for (let f = 0; f < frames; f++) for (let c = 0; c < channels; c++) {
    const o = (f * channels + c) * FRAME, co = data.readUInt32LE(o), sh = data.readUInt32LE(o + 4); let h1 = data.readInt16LE(o + 8), h2 = data.readInt16LE(o + 10), n = f * PER_FRAME;
    for (let g = 0; g < 8; g++) { const [a, b] = COEF[(co >>> 4 * g & 15) % 7], shift = 22 - (sh >>> 4 * g & 15);
      for (let i = 0; i < 32; i++, n++) { const nib = data[o + 12 + 16 * g + (i >> 1)] >> 4 * (i & 1) & 15;
        const s = clamp((((nib << 28) >> shift) - h2 * b + h1 * a) >> 6); if (n < length) out[c][n] = s; h2 = h1; h1 = s; } }
  }
  return out;
}
// Tries all predictors and the likely step sizes for each group of 32 and keeps the closest.
function encodeFadpcm(channels) {
  const length = channels[0].length, frames = Math.ceil(length / PER_FRAME), nc = channels.length, out = Buffer.alloc(frames * nc * FRAME);
  channels.forEach((x, c) => { const at = n => n < 0 ? x[length + n] || 0 : n < length ? x[n] : 0;
    for (let f = 0; f < frames; f++) { const o = (f * nc + c) * FRAME; let co = 0, sh = 0, h1 = at(f * PER_FRAME - 1), h2 = at(f * PER_FRAME - 2); out.writeInt16LE(h1, o + 8); out.writeInt16LE(h2, o + 10);
      for (let g = 0; g < 8; g++) { const n0 = f * PER_FRAME + 32 * g; let best = null;
        for (let k = 0; k < 5; k++) { const [a, b] = COEF[k]; let peak = 0, p1 = h1, p2 = h2;
          for (let i = 0; i < 32; i++) { const s = at(n0 + i); peak = Math.max(peak, Math.abs(s - ((p1 * a - p2 * b) >> 6))); p2 = p1; p1 = s; }
          // nibble << 28 >> (22 - s) >> 6 is nibble * 2^s, so the step that just reaches the peak is the start.
          const guess = Math.max(0, Math.ceil(Math.log2(Math.max(1, peak) / 7.5)));
          for (let s = Math.max(0, guess - 1); s <= Math.min(12, guess + 1); s++) { let e = 0, q1 = h1, q2 = h2; const nib = new Uint8Array(32), shift = 22 - s;
            for (let i = 0; i < 32; i++) { const want = at(n0 + i), pred = q1 * a - q2 * b; let q = Math.round((want * 64 - pred) / (64 * 2 ** s)); q = q < -8 ? -8 : q > 7 ? 7 : q;
              const got = clamp((((q & 15) << 28 >> shift) + pred) >> 6); e += (want - got) ** 2; if (best && e >= best.e) break; nib[i] = q & 15; q2 = q1; q1 = got; if (i === 31) best = { e, k, s, nib, q1, q2 }; } } }
        co |= best.k << 4 * g; sh |= best.s << 4 * g; h1 = best.q1; h2 = best.q2;
        for (let i = 0; i < 32; i++) out[o + 12 + 16 * g + (i >> 1)] |= best.nib[i] << 4 * (i & 1); }
      out.writeUInt32LE(co >>> 0, o); out.writeUInt32LE(sh >>> 0, o + 4); } });
  return out;
}

// ---------------------------------------------------------------- FSB5, the block of samples
// Head of 60 bytes: "FSB5", version 1, count, size of sample heads, size of names, size of data, codec, 4 zero bytes, flags, 24 bytes of checksum.
// One sample head is 8 bytes: bit 0 more follows, bits 1-4 rate, 5-6 channels, 7-33 start / 32, 34-63 length in samples.
// Extra pieces: a 32-bit word (bit 0 more, bits 1-24 size, 25-31 type), then the bytes.
const RATES = [4000, 8000, 11000, 11025, 16000, 22050, 24000, 32000, 44100, 48000, 96000], CHANNELS = [1, 2, 6, 8];
const CODECS = { PCM16: 2, FADPCM: 16 }, CODEC_NAME = { 1: 'PCM8', 2: 'PCM16', 3: 'PCM24', 4: 'PCM32', 5: 'float', 7: 'IMA ADPCM', 11: 'MPEG', 15: 'Vorbis', 16: 'FADPCM' };
const EXTRA = { channels: 1, rate: 2, loop: 3, comment: 4, peak: 13 };
const up = (n, a) => Math.ceil(n / a) * a;
function parseFsb(b) {
  if (b.toString('latin1', 0, 4) !== 'FSB5') throw new Error('no FSB5 block');
  const count = b.readUInt32LE(8), heads = b.readUInt32LE(12), names = b.readUInt32LE(16), size = b.readUInt32LE(20);
  const fsb = { version: b.readUInt32LE(4), codec: b.readUInt32LE(24), flags: b.readUInt32LE(32), zero: b.readUInt32LE(28), sum: Buffer.from(b.subarray(36, 60)), samples: [] };
  if (b.length !== 60 + heads + names + size) throw new Error('FSB5 sizes do not add up');
  let p = 60; const n0 = 60 + heads, d0 = n0 + names;
  for (let i = 0; i < count; i++) { const q = b.readBigUInt64LE(p); p += 8; const rate = Number(q >> 1n & 15n);
    const s = { name: '', rate: RATES[rate], channels: CHANNELS[Number(q >> 5n & 3n)], length: Number(q >> 34n), start: Number(q >> 7n & 0x7ffffffn) * 32, extra: [], bits: Number(q >> 1n & 63n) };
    for (let more = q & 1n; more;) { const w = b.readUInt32LE(p), n = w >>> 1 & 0xffffff; s.extra.push({ type: w >>> 25, data: Buffer.from(b.subarray(p + 4, p + 4 + n)) }); p += 4 + n; more = w & 1; }
    for (const x of s.extra) if (x.type === EXTRA.rate) s.rate = x.data.readUInt32LE(0); else if (x.type === EXTRA.channels) s.channels = x.data[0]; else if (x.type === EXTRA.loop) s.loop = [x.data.readUInt32LE(0), x.data.readUInt32LE(4)]; else if (x.type === EXTRA.peak) s.peak = x.data.readFloatLE(0);
    if (names) { const o = n0 + b.readUInt32LE(n0 + 4 * i); s.name = b.toString('latin1', o, b.indexOf(0, o)); }
    fsb.samples.push(s); }
  if (p !== n0) throw new Error('FSB5 sample heads do not add up');
  fsb.samples.forEach((s, i) => { s.data = Buffer.from(b.subarray(d0 + s.start, i + 1 < count ? d0 + fsb.samples[i + 1].start : b.length)); });
  return fsb;
}
function buildFsb(fsb) {
  const heads = [], data = []; let at = 0;
  for (const s of fsb.samples) { const head = Buffer.alloc(8), rate = RATES.indexOf(s.rate), ch = CHANNELS.indexOf(s.channels);
    if (at % 32) throw new Error('sample data must be filled up to 32 bytes');
    // Odd rates and channel counts live in an extra piece, and then the bits in the head say nothing. Everything else goes into the bits anew, so a changed rate counts.
    const extra = s.extra.map(x => { if (x.data.length > 0xffffff) throw new Error(`${s.name}: an extra piece of ${x.data.length} bytes is too long`); if (x.type === EXTRA.rate && x.data.readUInt32LE(0) !== s.rate) { const d = Buffer.from(x.data); d.writeUInt32LE(s.rate, 0); return { ...x, data: d }; } if (x.type === EXTRA.channels && x.data[0] !== s.channels) { const d = Buffer.from(x.data); d[0] = s.channels; return { ...x, data: d }; } return x; });
    const own = t => extra.some(x => x.type === t), low = own(EXTRA.rate) ? (s.bits ?? 0) & 15 : rate, high = own(EXTRA.channels) ? (s.bits ?? 0) >> 4 & 3 : ch; if (low < 0 || high < 0) throw new Error(`${s.name}: rate or channel count needs an extra piece`); const bits = high << 4 | low;
    head.writeBigUInt64LE(BigInt(s.length) << 34n | BigInt(at / 32) << 7n | BigInt(bits) << 1n | (extra.length ? 1n : 0n)); heads.push(head);
    extra.forEach((x, i) => { const w = Buffer.alloc(4); w.writeUInt32LE((x.type << 25 | x.data.length << 1 | (i + 1 < extra.length ? 1 : 0)) >>> 0); heads.push(w, x.data); });
    data.push(s.data); at += s.data.length; }
  let names = Buffer.alloc(0);
  if (fsb.samples.some(s => s.name)) { const table = Buffer.alloc(4 * fsb.samples.length), texts = []; let o = table.length; fsb.samples.forEach((s, i) => { table.writeUInt32LE(o, 4 * i); const t = Buffer.from(s.name + '\0', 'latin1'); texts.push(t); o += t.length; }); names = Buffer.concat([table, ...texts]); }
  const hs = heads.reduce((n, h) => n + h.length, 0); names = Buffer.concat([names, Buffer.alloc(up(60 + hs + names.length, 32) - 60 - hs - names.length)]);
  const head = Buffer.alloc(60); head.write('FSB5', 0, 'latin1'); [fsb.version, fsb.samples.length, hs, names.length, at, fsb.codec, fsb.zero, fsb.flags].forEach((v, i) => head.writeUInt32LE(v, 4 + 4 * i)); fsb.sum.copy(head, 36);
  return Buffer.concat([head, ...heads, names, ...data]);
}
// Our own sample: { name, rate, channels: [Int16Array, ...] }. The loudest point goes into the head, as in the stock files.
// A looped sound must be a multiple of 256 samples long, as all 3311 looped stock engine sounds are: a part-filled last frame would play its filler
// at every turn. For a sound that plays once, say once: true.
function makeSample({ name, rate, channels, once = false }, codec = CODECS.FADPCM) {
  const length = channels[0].length; if (!once && length % PER_FRAME) throw new Error(`${name}: ${length} samples, a loop needs a multiple of ${PER_FRAME}`); if (channels.some(c => c.length !== length)) throw new Error(`${name}: channels differ in length`);
  if (!RATES.includes(rate)) throw new Error(`${name}: rate ${rate} is not one of ${RATES}`);
  let raw; if (codec === CODECS.FADPCM) raw = encodeFadpcm(channels); else if (codec === CODECS.PCM16) { raw = Buffer.alloc(2 * length * channels.length); channels.forEach((x, c) => { for (let i = 0; i < length; i++) raw.writeInt16LE(x[i], 2 * (i * channels.length + c)); }); } else throw new Error('this tool writes PCM16 and FADPCM only');
  let peak = 0; for (const x of channels) for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(x[i]) / 32768);
  return { name, rate, channels: channels.length, length, extra: [{ type: EXTRA.peak, data: floats(peak) }], data: Buffer.concat([raw, Buffer.alloc(up(raw.length, 32) - raw.length)]) };
}
const pcmOf = (fsb, s) => { if (fsb.codec === CODECS.FADPCM) return decodeFadpcm(s.data, s.channels, s.length); if (fsb.codec !== CODECS.PCM16) throw new Error('codec ' + fsb.codec);
  return Array.from({ length: s.channels }, (_, c) => Int16Array.from({ length: s.length }, (_, i) => s.data.readInt16LE(2 * (i * s.channels + c)))); };
function wavOf(rate, channels) { const n = channels[0].length, nc = channels.length, b = Buffer.alloc(44 + 2 * n * nc); b.write('RIFF', 0); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(nc, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2 * nc, 28); b.writeUInt16LE(2 * nc, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(2 * n * nc, 40); for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) b.writeInt16LE(channels[c][i], 44 + 2 * (i * nc + c)); return b; }

// ---------------------------------------------------------------- the whole file
// { tree, format, id, fsb, slots }: tree is everything, fsb the samples (null in a bank without any).
function readBank(buf) {
  const tree = readTree(buf), proj = child(tree, 'PROJ'), snd = tree.kids.filter(k => k.id === 'SND '), sndh = child(proj, 'SNDH');
  const fmt = child(tree, 'FMT '), info = child(proj, 'BNKI'), slots = sndh.data.length ? new Cursor(sndh.data).list(c => ({ at: c.u32(), size: c.u32() })) : [];
  if (snd.length !== slots.length) throw new Error('number of sample blocks does not fit SNDH');
  const bank = { tree, format: fmt.data.readUInt32LE(0), id: guidAt(info.data, 0), fsb: null };
  // Only the music bank has more than one block. It is passed through as it is.
  if (snd.length === 1) bank.fsb = parseFsb(buf.subarray(slots[0].at, slots[0].at + slots[0].size));
  return bank;
}
function writeBank({ tree, fsb }) {
  const snd = child(tree, 'SND '), sndh = child(child(tree, 'PROJ'), 'SNDH');
  if (fsb) {
    const block = buildFsb(fsb); if (!snd || !sndh.data.length) throw new Error('this bank has no place for samples');
    // The start does not depend on what SNDH says, because SNDH keeps its size.
    const before = 12 + tree.kids.slice(0, tree.kids.indexOf(snd)).reduce((n, k) => n + sizeOf(k), 0) + 8, at = up(before, 32), row = Buffer.alloc(8);
    snd.data = Buffer.concat([Buffer.alloc(at - before), block]); row.writeUInt32LE(at, 0); row.writeUInt32LE(block.length, 4); sndh.data = listOf(8, [row]);
  }
  return writeTree(tree);
}
// The checksum in the FSB5 head is made by FMOD's own tool. We do not know its recipe, so a changed block gets the MD5 of its data: different from the stock one, so nobody takes the two for the same.
function setSamples(bank, samples, codec = CODECS.FADPCM) {
  const made = samples.map(s => s.data ? s : makeSample(s, codec));
  const sum = Buffer.concat([require('crypto').createHash('md5').update(Buffer.concat(made.map(s => s.data))).digest(), Buffer.alloc(8)]); sum.copy(sum, 16, 0, 8);
  bank.fsb = { version: 1, codec, flags: 0, zero: 0, sum, samples: made }; return bank;
}

// ---------------------------------------------------------------- the events
// Pieces that carry an id at their start, and what they are.
const KINDS = { EVTB: 'event', TLNB: 'timeline', PMLB: 'layout', PRMB: 'parameter', CTRL: 'controller', CURV: 'curve', 'MAP ': 'mapping', WAIB: 'wave', EVIB: 'event instrument', EFIB: 'effect instrument', MUIB: 'multi', 'WAV ': 'sound', IBSB: 'input bus', GBSB: 'track', MBSB: 'master', BEFB: 'effect', PEFB: 'plugin', SEFB: 'send' };
// Places of the numbers in INST, the common part of every instrument (123 bytes).
const INST = { volume: 16, pitch: 20, loops: 24, chance: 33, root: 69, seek: 73, voices: 77, pitchAtMin: 119 };
// Numbers of properties that curves move. Effects count from 1000.
const PROP = { track: { 0: 'volume', 1: 'pitch' } };
function readEvents(bank) {
  // A parameter and its layout share one id, and so do a controller and its curve. So the kind is part of the key; byId holds only the others.
  const byId = new Map(), every = [], proj = child(bank.tree, 'PROJ'), sounds = bank.fsb ? bank.fsb.samples : [];
  const visit = n => { for (const k of n.kids || []) { if (k.kids) { visit(k); continue; } if (!KINDS[k.id]) continue; const x = { id: guidAt(k.data, 0), kind: KINDS[k.id], node: k, group: n }; every.push(x); if (!['layout', 'parameter', 'controller', 'curve', 'mapping'].includes(x.kind)) byId.set(x.id, x); } };
  visit(proj); const of = kind => every.filter(x => x.kind === kind), named = kind => { const m = new Map(of(kind).map(x => [x.id, x])); return id => m.get(id); };
  const parameter = named('parameter'), layout = named('layout'), curve = named('curve');
  for (const c of of('curve')) { const r = new Cursor(c.node.data, 32); c.points = r.list(q => ({ x: q.f(), y: q.f(), shape: q.f(), type: q.u32() })); }
  for (const m of of('mapping')) { const r = new Cursor(m.node.data, 16); m.points = r.list(q => ({ x: q.f(), y: q.f() })); }
  for (const l of of('layout')) { const r = new Cursor(l.node.data, 16); l.parameter = parameter(r.guid()); l.event = r.guid(); l.boxes = r.list(q => ({ instrument: q.guid(), from: q.f(), length: q.f() })); }
  for (const p of of('parameter')) { const r = new Cursor(p.node.data, 17); p.type = r.u32(); p.name = r.text(); [p.min, p.max, p.start, p.velocity, p.seek] = [r.f(), r.f(), r.f(), r.f(), r.f()]; }
  for (const c of of('controller')) { const r = new Cursor(c.node.data, 16); c.owner = r.guid(); c.layout = layout(r.guid()); c.curve = curve(r.guid()); c.index = r.i32(); }
  for (const w of of('sound')) { const r = new Cursor(w.node.data, 18); w.block = r.i32(); w.number = r.i32(); w.mode = r.u32(); w.sample = sounds[w.number]; }
  for (const t of [...of('track'), ...of('input bus'), ...of('master')]) { const r = new Cursor(t.node.data, 18); t.out = r.guid(); const b = new Cursor(child(t.group, 'BUS ').data, 5); t.effects = [...b.list(q => q.guid()), ...b.list(q => q.guid())].map(id => byId.get(id)); b.u16(); t.bus = b.b; t.volumeAt = b.p; t.volume = b.f(); t.pitch = b.f(); }
  for (const p of of('plugin')) { const r = new Cursor(p.node.data, 24); p.name = r.text().replace(/\0+$/, ''); p.params = child(p.group, 'PMEF').data; }
  for (const e of of('effect')) { e.dsp = e.node.data.readUInt32LE(20); e.params = child(e.group, 'PMEF').data; }
  const insts = [...of('wave'), ...of('multi'), ...of('event instrument'), ...of('effect instrument')];
  for (const i of insts) { const b = child(i.group, 'INST').data; i.inst = b; for (const [k, o] of Object.entries(INST)) i[k] = k === 'loops' || k === 'voices' ? b.readInt32LE(o) : b.readFloatLE(o); i.pitchBy = parameter(guidAt(b, 53)); i.track = byId.get(guidAt(b, 83));
    if (i.kind !== 'multi') { i.target = byId.get(guidAt(i.node.data, 16)); if (i.kind === 'wave') i.sounds = [i.target]; } }
  for (const m of of('multi')) { const r = new Cursor(child(m.group, 'PLST').data, 8); m.list = r.list(q => ({ id: q.guid(), weight: q.f() })); m.sounds = m.list.map(x => (byId.get(x.id) || {}).target); m.list.forEach(x => { const k = byId.get(x.id); if (k) k.parent = m; }); }
  for (const x of every) { x.curves = []; x.modulators = []; }
  for (const c of of('controller')) { const o = byId.get(c.owner); if (o) o.curves.push(c); }
  for (const m of leavesOf(proj).filter(k => k.id === 'MODU')) { const r = new Cursor(m.data, 16), o = byId.get(r.guid()); if (o) o.modulators.push({ index: r.i32(), type: ['adsr', 'random', 'envelope', 'lfo'][r.i32()], node: m }); }
  for (const l of of('layout')) for (const b of l.boxes) { b.inst = byId.get(b.instrument); if (b.inst) (b.inst.boxes ||= []).push({ layout: l, box: b }); }
  const events = of('event').map(e => { const r = new Cursor(e.node.data, 32), timeline = r.guid(), input = r.guid(), master = r.guid(), voices = r.i32(); r.p += 9; const params = r.list(q => q.guid());
    return Object.assign(e, { timeline: byId.get(timeline), input: byId.get(input), master: byId.get(master), voices, layouts: of('layout').filter(l => l.event === e.id), params: params.map(parameter) }); });
  for (const e of events) { const r = new Cursor(e.timeline.node.data, 32), box = q => ({ instrument: q.guid(), from: q.u32(), length: q.u32() }); e.timed = [...r.list(box), ...r.list(box)]; for (const b of e.timed) { b.inst = byId.get(b.instrument); if (b.inst) (b.inst.boxes ||= []).push({ layout: null, box: b }); } }
  return { events, byId, instruments: insts, sounds: of('sound'), of };
}

// ---------------------------------------------------------------- changes
const setCurve = (curve, points) => { curve.points = points.map(p => ({ shape: 0, type: 0, ...p })); curve.node.data = Buffer.concat([curve.node.data.subarray(0, 32), listOf(16, curve.points.map(p => { const b = Buffer.concat([floats(p.x, p.y, p.shape), Buffer.alloc(4)]); b.writeUInt32LE(p.type, 12); return b; }))]); };
const setBoxes = layout => { layout.boxes.sort((a, b) => a.instrument < b.instrument ? -1 : 1); layout.node.data = Buffer.concat([layout.node.data.subarray(0, 48), listOf(24, layout.boxes.map(b => Buffer.concat([Buffer.from(b.instrument, 'hex'), floats(b.from, b.length)])))]); };
const setInst = (inst, values) => { for (const [k, v] of Object.entries(values)) { if (!(k in INST)) throw new Error('no such number: ' + k); if (k === 'loops' || k === 'voices') inst.inst.writeInt32LE(v, INST[k]); else inst.inst.writeFloatLE(v, INST[k]); inst[k] = v; } };
// Looped or once. In all 8,000 stock instruments the byte and the count change together.
const setLoop = (inst, on) => { inst.inst[28] = on ? 1 : 0; setInst(inst, { loops: on ? -1 : 0 }); };
// Where an instrument sounds. Boxes on the rpm sheet: { from, length } in rpm.
const setRange = (inst, from, to) => { const { layout, box } = inst.boxes[0]; if (!layout) throw new Error('this instrument sits on the timeline'); box.from = from; box.length = to - from; setBoxes(layout); };
const setTrack = (inst, track) => { Buffer.from(track.id, 'hex').copy(inst.inst, 83); inst.track = track; };
const setVolume = (track, dB) => { track.bus.writeFloatLE(dB, track.volumeAt); track.volume = dB; };
const setSound = (sound, number) => { sound.node.data.writeInt32LE(number, 22); };
// An id made from a word: the same input always gives the same bank. The two marked digits say "random id", as in most stock ids.
const newId = (seed, id) => { const h = require('crypto').createHash('md5').update(seed + ' ' + id).digest(); h[7] = h[7] & 15 | 0x40; h[8] = h[8] & 63 | 0x80; return h.toString('hex'); };
// One more layer: a copy of a stock layer with its curves, on the same sheet and track, for sample number `number`. Returns the events read anew.
// The bank gets new pieces with new ids, and every list keeps its count and its order.
function addLayer(bank, like, number, seed) {
  const fresh = id => newId('layer ' + seed + number, id);
  if (like.kind !== 'wave' || !like.boxes || !like.boxes[0].layout || like.modulators.length) throw new Error('copy a plain sample layer from a parameter sheet');
  const copy = n => n.kids ? { ...n, kids: n.kids.map(copy) } : { ...n, data: Buffer.from(n.data) }, proj = child(bank.tree, 'PROJ');
  const map = new Map([[like.id, fresh(like.id)], [like.target.id, fresh(like.target.id + number)], ...like.curves.map(c => [c.id, fresh(c.id)])]);
  const taken = new Set(leavesOf(proj).filter(k => KINDS[k.id]).map(k => guidAt(k.data, 0))); for (const id of map.values()) if (taken.has(id)) throw new Error('this seed was used before, take another one for each layer');
  const swap = n => { for (const k of leavesOf(n)) for (let o = 0; o + 16 <= k.data.length; o++) { const to = map.get(guidAt(k.data, o)); if (to) { Buffer.from(to, 'hex').copy(k.data, o); o += 15; } } return n; };
  const add = (type, node) => { const list = child(proj, type), count = child(list, 'LCNT').data; list.kids.push(swap(copy(node))); count.writeUInt32LE(count.readUInt32LE(0) + 1); return list.kids.at(-1); };
  add('WAIS', like.group); add('WAVS', like.target.node).data.writeInt32LE(number, 22);
  for (const c of like.curves) { add('CTRS', c.node); add('CRVS', c.curve.node); const list = child(c.layout.group, 'CTRO'), row = Buffer.from(map.get(c.id), 'hex'); list.data = listOf(16, [...new Cursor(list.data).list(q => Buffer.from(q.guid(), 'hex')), row]); }
  const { layout, box } = like.boxes[0]; layout.boxes.push({ ...box, instrument: map.get(like.id) }); setBoxes(layout); tidy(proj);
  const events = readEvents(bank); return { events, layer: events.byId.get(map.get(like.id)) };
}
const setParam = (param, { min = param.min, max = param.max, start = param.start }) => { floats(min, max, start).copy(param.node.data, 23 + param.name.length); Object.assign(param, { min, max, start }); };
// Gives every piece of this bank a new id and changes every mention of it, so that it can be loaded next to the stock bank it was made from.
// Ids that belong to other banks (the mixer in MasterBank) stay, because the bank must still find those. Mappings stay as well: 411 stock banks
// share one of them. give(id, kind) may name the new id, for events that must answer to a path of the strings bank (readStrings).
function renumber(bank, seed, give = () => null, keep = (id, kind) => kind === 'mapping') {
  const map = new Map(), proj = child(bank.tree, 'PROJ'), leaves = leavesOf(proj).filter(k => k.id !== 'STDT');
  const make = (id, kind) => { if (id === NONE || map.has(id) || keep(id, kind)) return; map.set(id, give(id, kind) || newId('bank ' + seed, id)); };
  make(bank.id, 'bank'); for (const k of leaves) if (KINDS[k.id]) make(guidAt(k.data, 0), KINDS[k.id]); else if (k.id === 'MODU') make(guidAt(k.data, 0), 'modulator');
  // The plugin blocks hold megabytes of sound data, not ids. Everything else is searched byte by byte: 16 random bytes do not turn up by chance.
  const heads = new Map(); for (const id of map.keys()) heads.set(id.slice(0, 8), true); let hits = 0;
  if (new Set(map.values()).size !== map.size || [...map.values()].some(id => map.has(id))) throw new Error('a new id is already taken');
  for (const k of leaves) { if (k.id === 'PMEF') continue; const b = k.data; for (let o = 0; o + 16 <= b.length; o++) { if (!heads.has(b.toString('hex', o, o + 4))) continue; const to = map.get(guidAt(b, o)); if (to) { Buffer.from(to, 'hex').copy(b, o); hits++; o += 15; } } }
  bank.id = map.get(bank.id) || bank.id; tidy(proj); return { map, hits };
}
// Every stock list of ids is sorted by the bytes of the id, probably because FMOD searches it by halves. So a bank with new ids is sorted again:
// the pieces in their LIST, and the lists inside a piece. Effects of a track and playlists are in playing order and stay.
const idOf = n => { const k = n.kids ? n.kids.find(x => !x.kids && KINDS[x.id]) : KINDS[n.id] || n.id === 'MODU' ? n : null; return k ? guidAt(k.data, 0) : null; };
const INNER = { PROP: 24, CTRO: 0, PMLB: 48, EVTB: 93, TLNB: 32 };
function sortRows(b, at) {
  const c = new Cursor(b, at), n = c.x16() >> 1; if (!n) return c.p;
  const size = c.u16(), rows = Array.from({ length: n }, (_, i) => Buffer.from(b.subarray(c.p + i * size, c.p + (i + 1) * size))); rows.sort((x, y) => x.compare(y, 0, 16, 0, 16)).forEach((r, i) => r.copy(b, c.p + i * size)); return c.p + n * size;
}
function tidy(n) {
  if (!n.kids) { if (n.id in INNER) { const end = sortRows(n.data, INNER[n.id]); if (n.id === 'TLNB') sortRows(n.data, end); } return; }
  const count = n.kids.filter(k => k.id === 'LCNT'), rest = n.kids.filter(k => k.id !== 'LCNT'), ids = new Map(rest.map(k => [k, idOf(k)]));
  if (count.length && rest.length > 1 && rest.every(k => ids.get(k))) n.kids = [...count, ...rest.sort((a, b) => ids.get(a) < ids.get(b) ? -1 : 1)];
  n.kids.forEach(tidy);
}

// ---------------------------------------------------------------- a bank of our own for one car
// The donor is a layered bank such as Mitsubishi_Evo_IX: every note is a plain sample in a slot, so all of them can be ours. Its slots, by
// short name: "ex_onhigh" is evox_ex_onhigh. ex = the exhaust event, in = the engine event, on and off = throttle. What each slot does: docs/sound.md.
const slotOf = name => name.toLowerCase().replace(/^evox_/, '').replace(/_\d+$/, '');
const same = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-3);
// `kit` is what render() of kit/sound/engine.js gives: samples in the order of the donor's own (channels: one Int16Array each), layers (which
// sample sounds at which revs) and tracks (loudness over load and revs). Every layer and track of the donor gets those numbers, none keeps its own.
function arrange(bank, slots, kit) {
  const m = readEvents(bank), slot = i => slotOf(i.sounds[0].sample.name), done = new Set();
  const by = (x, name) => x.curves.filter(c => c.layout.parameter.name === name), rising = p => p.at(-1).y > p[0].y;
  // A stock line may be bent. The bend stays where our points sit at the same places: on and off throttle cross over load with a bend, a straight line would leave a hole of 20 dB between them.
  const line = (c, rows) => { const old = c.curve.points, bent = same(old.map(p => p.x), rows.map(r => r[0])); setCurve(c.curve, rows.map(([x, y], i) => ({ x, y, ...(bent ? { shape: old[i].shape, type: old[i].type } : {}) }))); };
  for (const inst of m.instruments.filter(i => i.kind === 'wave')) {
    const name = slot(inst), load = by(inst.track, 'load').find(c => c.index === 0), on = load && rising(load.curve.points), all = kit.layers.filter(l => slots[l.nr].name === name), l = all.length > 1 ? all.find(l => l.track === (on ? 'on' : 'off')) : all[0], t = l && kit.tracks[l.side + ' ' + l.track];
    if (!l || !t) throw new Error(`${name}: no layer or no track for it`);
    if ((l.follow === false) !== !inst.pitchBy) throw new Error(`${name}: the donor's layer ${inst.pitchBy ? 'follows' : 'does not follow'} the revs, ours says otherwise`);
    setRange(inst, l.from, l.to); setInst(inst, { volume: l.volume || 0, ...(inst.pitchBy ? { root: l.root || l.at } : {}) });
    for (const [want, up] of [[l.rise, true], [l.fall, false]]) { const c = by(inst, 'rpm').find(c => c.index === 4 && rising(c.curve.points) === up); if (!want !== !c || c && c.curve.points.length !== 2) throw new Error(`${name}: its ${up ? 'first' : 'last'} fade does not fit the donor's`); if (c) setCurve(c.curve, c.curve.points.map((p, i) => ({ ...p, x: want[i] }))); }
    if (done.has(inst.track)) continue; done.add(inst.track); setVolume(inst.track, t.db);
    for (const k of ['load', 'rpm']) { const c = by(inst.track, k).find(c => c.index === 0), flat = t[k].every(r => r[1] === 0); if (c) line(c, t[k]); else if (!flat) throw new Error(`${name}: its track has no volume line over ${k}`); }
  }
}

// The whole way from a stock bank to ours: { stock: bytes, main: bytes of the donor's main bank (it gives the order of the samples), name, kit,
// strings (readStrings), donor, events }. donor and events are names inside event paths. FMOD finds an event by the id that the strings bank has
// for its path, and that bank is a stock file. So ours answers to the paths of a car that was cut from the game: the strings bank still knows
// those, and no bank answers to them.
function ownBank({ stock, main = stock, name, kit, strings, donor, events }) {
  const bank = readBank(stock), slots = readBank(main).fsb.samples.map(s => ({ name: slotOf(s.name), channels: s.channels })), path = new Map(Object.entries(strings).map(([p, id]) => [id, p])), old = new Set(leavesOf(child(bank.tree, 'PROJ')).filter(k => KINDS[k.id] && k.id !== 'MAP ').map(k => guidAt(k.data, 0)));
  if (kit.samples.length !== slots.length) throw new Error(`${kit.samples.length} samples, the donor bank has ${slots.length}`);
  kit.samples = kit.samples.map((s, i) => { // encoded once, for both banks of a car
    if (s.data) return s; if (s.channels.length !== slots[i].channels) throw new Error(`${s.name}: ${s.channels.length} channels, ${slots[i].name} has ${slots[i].channels}`);
    if (s.channels.some(c => c.every(v => v === 0))) throw new Error(s.name + ' is silent'); return makeSample(s); });
  arrange(bank, slots, kit); setSamples(bank, bank.fsb.samples.map(s => kit.samples[slots.findIndex(x => x.name === slotOf(s.name))]));
  const want = [], give = (id, kind) => { if (kind !== 'event') return null; const from = path.get(id) || '?', to = from.replaceAll(donor, events); if (to === from || !strings[to]) throw new Error(`${name}: the strings bank has no event for ${from} under the name ${events}`); want.push(to); return strings[to]; };
  renumber(bank, name, give); const out = writeBank(bank), back = readBank(out), m = readEvents(back), hex = leavesOf(child(back.tree, 'PROJ')).filter(k => k.id !== 'PMEF').map(k => k.data.toString('hex')).join('|');
  const sick = !writeBank(back).equals(out) || !want.every(p => m.events.some(e => e.id === strings[p])) || m.instruments.some(i => i.kind === 'wave' && !(i.sounds[0] && i.sounds[0].sample)) || m.of('controller').some(c => !c.curve || !c.layout || !m.byId.has(c.owner)) || [...old].some(id => hex.includes(id));
  if (sick) throw new Error(name + ': the new bank does not read back as it should'); return { data: out, events: want };
}
// Something plain to hear in every layer, to try the way into the game without a real engine sound: a saw at three firings per turn, chopped 12 times a second on the limiter.
function testTones(layers) {
  const out = []; for (const l of layers) { const rpm = l.at || 1800, n = 256 * 375, turns = Math.round(rpm / 60 * n / 48000), loud = l.track === 'on' ? 9000 : 3000; // 2 s and whole turns, so it loops
    const x = Int16Array.from({ length: n }, (_, i) => { const p = 3 * i * turns / n % 1; return l.kind === 'limiter' && 24 * i / n % 1 > 0.55 ? 0 : loud * (1 - 2 * p) * Math.exp(-2 * p); }); out[l.nr] ||= { name: 'tone_' + l.name, rate: 48000, channels: l.side === 'in' && l.kind !== 'sub' && l.kind !== 'shake' ? [x, x] : [x] }; }
  return out;
}

// ---------------------------------------------------------------- names of events
// MasterBank.strings.bank turns a path ("event:/Car/...") into an id: a tree of text pieces, read from the leaf up. { path: id }
function readStrings(buf) {
  const d = child(child(readTree(buf), 'PROJ'), 'STDT').data, c = new Cursor(d); if (c.u32() !== 1) throw new Error('unknown kind of string table');
  const nodes = c.list(q => (q.p += 8, q.b.readUInt32LE(q.p - 8) & 0xffffff)), ids = c.list(q => q.guid()), size = c.x16(), text = d.subarray(c.p, c.p += size), END = 0xffffff;
  const row = () => Array.from({ length: c.x16() }, () => (c.p += 3, d.readUIntLE(c.p - 3, 3))), leaf = row(), up = row(), out = {};
  ids.forEach((id, i) => { let s = ''; for (let k = leaf[i]; k !== END; k = up[k]) if (nodes[k] !== END) s = text.toString('latin1', nodes[k], text.indexOf(0, nodes[k])) + s; out[s] = id; }); return out;
}

// ---------------------------------------------------------------- for people
const r3 = x => +x.toFixed(3);
function describe(bank, names = {}) {
  const loud = s => { if (!Object.values(CODECS).includes(bank.fsb.codec)) return ''; const pcm = pcmOf(bank.fsb, s); let e = 0; for (const x of pcm) for (const v of x) e += v * v; return `, loudness ${(10 * Math.log10(e / (s.length * s.channels * 2 ** 30) + 1e-9)).toFixed(1)} dB`; };
  const m = readEvents(bank), path = new Map(Object.entries(names).map(([p, id]) => [id, p])), out = [], line = (n, s) => out.push('  '.repeat(n) + s);
  const curve = c => `${c.layout ? c.layout.parameter.name : '?'} ${c.curve.points.map(p => r3(p.x) + ':' + r3(p.y)).join(' ')}`, called = i => i.sounds ? i.sounds.map(s => s && s.sample ? s.sample.name : '?').join(' + ') : i.target.kind === 'event' ? 'event ' + (path.get(i.target.id) || guidText(i.target.id)) : i.target.name || i.target.kind;
  if (bank.fsb) { line(0, `${bank.fsb.samples.length} samples, ${CODEC_NAME[bank.fsb.codec]}`); bank.fsb.samples.forEach((s, i) => line(1, `${i} ${s.name}  ${(s.length / s.rate).toFixed(2)} s, ${s.rate} Hz, ${s.channels} channel${s.channels > 1 ? 's' : ''}, peak ${s.peak === undefined ? '?' : s.peak.toFixed(2)}${loud(s)}`)); }
  for (const e of m.events) {
    line(0, path.get(e.id) || guidText(e.id)); line(1, 'parameters: ' + e.params.map(p => `${p.name} ${p.min} to ${p.max}`).join(', '));
    const all = [...new Set([...e.layouts.flatMap(l => l.boxes), ...e.timed].map(b => b.inst).filter(Boolean))], tracks = [...new Set(all.map(i => i.track))];
    for (const t of tracks) { line(1, `track ${t ? r3(t.volume) + ' dB' : '?'}${t && t.effects.length ? ', ' + t.effects.map(x => x ? (x.name || 'effect ' + x.dsp).trim() : '?').join(', ') : ''}`); if (t) for (const c of t.curves) line(2, `${PROP.track[c.index] || c.index} by ${curve(c)}`);
      for (const i of all.filter(i => i.track === t).sort((a, b) => a.boxes[0].box.from - b.boxes[0].box.from)) { const { layout, box } = i.boxes[0]; line(2, `${called(i)}: ${layout ? layout.parameter.name : 'time'} ${r3(box.from)} to ${r3(box.from + box.length)}, ${i.loops ? 'loop' : 'once'}${i.pitchBy ? `, recorded at ${i.pitchBy.name} ${r3(i.root)}${i.pitchAtMin ? ' (pitch at 0: ' + r3(i.pitchAtMin) + ')' : ''}` : ''}${i.volume ? `, ${r3(i.volume)} dB` : ''}${i.pitch ? `, ${r3(i.pitch)} semitones` : ''}`); if (i.kind !== 'event instrument') for (const c of i.curves) line(3, `${{ 0: 'volume', 1: 'pitch', 4: 'fade' }[c.index] || c.index} by ${curve(c)}`); } }
  }
  return out.join('\n');
}
module.exports = { readTree, writeTree, leavesOf, child, readBank, writeBank, parseFsb, buildFsb, makeSample, setSamples, pcmOf, wavOf, decodeFadpcm, encodeFadpcm, readEvents, setCurve, setBoxes, setInst, setLoop, setRange, setTrack, setVolume, setSound, setParam, slotOf, ownBank, testTones, addLayer, renumber, tidy, readStrings, describe, guidAt, guidText, Cursor, listOf, CODECS, CODEC_NAME, RATES, KINDS, NONE };
if (require.main === module) {
  const [file, ...rest] = process.argv.slice(2); if (!file) { console.log('node tools/fsb.js <file.bank> [--wav <folder>]'); process.exit(1); }
  const bank = readBank(fs.readFileSync(file)), strings = path.join(__dirname, '..', '..', 'Audio', 'MasterBank.strings.bank');
  if (rest[0] === '--wav') { if (!rest[1]) throw new Error('--wav needs a folder'); const dir = path.resolve(rest[1]), repo = path.join(__dirname, '..'); if (!path.relative(repo, dir).startsWith('..')) throw new Error('stock sounds do not belong into this repository'); fs.mkdirSync(dir, { recursive: true }); for (const s of bank.fsb.samples) fs.writeFileSync(path.join(dir, s.name.replace(/[^\w.-]/g, '_') + '.wav'), wavOf(s.rate, pcmOf(bank.fsb, s))); console.log(bank.fsb.samples.length + ' files'); }
  else console.log(describe(bank, fs.existsSync(strings) ? readStrings(fs.readFileSync(strings)) : {}));
}
