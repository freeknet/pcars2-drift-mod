// Checks tools/fsb.js against every stock sound bank. Reads the game folder, writes nothing.
//   node tools/test-fsb.js            all banks (about 5 s)
//   node tools/test-fsb.js engine     only banks whose path holds this word
'use strict';
const fs = require('fs'), path = require('path'), F = require('./fsb.js');
const AUDIO = path.join(__dirname, '..', '..', 'Audio'), word = (process.argv[2] || '').toLowerCase();
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : /^(?!drift_).*\.bank$/i.test(e.name) ? [path.join(d, e.name)] : []); // not our own, which lie there while the mod is installed
let bad = 0; const check = (ok, text) => { if (!ok) { bad++; console.log('FAILED  ' + text); } return ok; };
const again = make => { for (let i = 0; ; i++) try { return make(); } catch (e) { if (i > 7) throw e; } }; // for the same reason as the tries in part 1
const throws = (f, text) => { try { f(); } catch { return; } check(false, text); };
const ids = bank => new Set(F.leavesOf(F.child(bank.tree, 'PROJ')).filter(l => F.KINDS[l.id]).map(l => F.KINDS[l.id] + ' ' + F.guidAt(l.data, 0)));

// 1. Unchanged banks come back byte for byte, and our sorting finds every stock list already sorted. The second half is what allows new ids.
const files = walk(AUDIO).filter(f => f.toLowerCase().includes(word)); let same = 0; check(files.length > 0, 'no bank found');
// A bank that fails gets more tries: some PCs damage a few bytes while they copy (docs/sound.md), and that hits another bank each time. A mistake of ours fails always.
const twice = []; for (const f of files) { const b = fs.readFileSync(f), name = path.basename(f);
  const wrong = () => { try { const bank = F.readBank(b), a = F.writeBank(bank).equals(b); F.tidy(bank.tree); return [!a && 'changed on the way through', !F.writeTree(bank.tree).equals(b) && 'is not sorted the way we think'].filter(Boolean); } catch (e) { return [e.message]; } };
  let w = wrong(); if (w.length) twice.push(name); for (let i = 0; w.length && i < 9; i++) w = wrong(); // good only after a try without any mistake
  for (const x of w) check(false, `${name}: ${x}`); if (!w.length) same++; }
console.log(`${files.length} banks: ${same} byte for byte and sorted as expected${twice.length ? `. This PC damaged ${twice.length} of them on the first try: ${twice.join(' ')}` : ''}`);

// 2. The codec. The two history samples in each frame head are the true sound, so they tell whether we decode right.
const file = path.join(AUDIO, 'Cars', 'engine', 'Mitsubishi_Evo_IX.bank'), stock = fs.readFileSync(file), level = (s, e) => 10 * Math.log10(s / e);
{ const { fsb } = F.readBank(stock); let e = 0, p = 0; for (const s of fsb.samples) { const pcm = F.pcmOf(fsb, s); for (let c = 0; c < s.channels; c++) for (let f = 1; f * 256 < s.length; f++) { const v = pcm[c][f * 256 - 1]; e += (v - s.data.readInt16LE((f * s.channels + c) * 140 + 8)) ** 2; p += v * v; } }
  check(level(p, e) > 30, 'decoded stock sound is ' + level(p, e).toFixed(1) + ' dB over the error, expected more than 30'); console.log('stock sounds decode within', level(p, e).toFixed(1), 'dB of their own check values'); }
// A made-up engine note: a saw at a firing rate, with noise. Whole turns fit the length, so it loops.
const tone = (length, turns, seed = 1) => { let r = seed; const x = new Int16Array(length); for (let i = 0; i < length; i++) { r = r * 1103515245 + 12345 & 0x7fffffff; const p = i * turns / length % 1; x[i] = 14000 * (1 - 2 * p) * Math.exp(-3 * p) + 3000 * (r / 0x40000000 - 1); } return x; };
{ const x = tone(48128, 200), y = F.decodeFadpcm(F.encodeFadpcm([x, x]), 2, x.length); let e = 0, p = 0; for (let i = 0; i < x.length; i++) { e += (x[i] - y[1][i]) ** 2; p += x[i] ** 2; }
  check(level(p, e) > 20, 'our encoder: only ' + level(p, e).toFixed(1) + ' dB'); console.log('our encoder keeps', level(p, e).toFixed(1), 'dB on a noisy saw'); }
throws(() => F.makeSample({ name: 'x', rate: 48000, channels: [tone(1000, 4)] }), 'a loop of 1000 samples must be refused');
throws(() => F.makeSample({ name: 'x', rate: 12345, channels: [tone(1024, 4)] }), 'a rate the format does not know must be refused');

// A changed rate or channel count must arrive in the written block, and an extra piece may not be longer than its 24 bits.
{ const s = F.makeSample({ name: 'x', rate: 48000, channels: [tone(1024, 4)] }), block = { version: 1, codec: 16, flags: 0, zero: 0, sum: Buffer.alloc(24), samples: [s] }, back = F.parseFsb(F.buildFsb(block)); back.samples[0].rate = 24000;
  check(F.parseFsb(F.buildFsb(back)).samples[0].rate === 24000, 'a changed rate is lost on writing'); throws(() => F.buildFsb({ ...block, samples: [{ ...s, extra: [{ type: 2, data: Buffer.alloc(2 ** 24) }] }] }), 'an extra piece of 16 MB must be refused'); }

// 3. All samples replaced, two of them with other lengths, rates and channels, in both codecs. The events must not move by one byte.
const eventsOf = bank => F.leavesOf(F.child(bank.tree, 'PROJ')).filter(l => l.id !== 'SNDH').map(l => l.id + l.data.toString('hex')).join();
const own = n => Array.from({ length: n }, (_, i) => ({ name: 'own_' + i, rate: i % 5 ? 48000 : 24000, channels: i % 3 ? [tone(256 * (4 + i), 5 + i)] : [tone(256 * (4 + i), 5), tone(256 * (4 + i), 6)] }));
for (const [name, codec] of Object.entries(F.CODECS)) {
  const bank = F.readBank(stock), before = eventsOf(bank), made = own(bank.fsb.samples.length); F.setSamples(bank, made, codec); const out = F.writeBank(bank), back = F.readBank(out);
  check(out.readUInt32LE(4) === out.length - 8, name + ': RIFF size'); check(eventsOf(back) === before, name + ': events changed');
  const at = F.child(F.child(back.tree, 'PROJ'), 'SNDH').data.readUInt32LE(4); check(at % 32 === 0 && out.toString('latin1', at, at + 4) === 'FSB5', name + ': the block does not start where SNDH says');
  check(back.fsb.samples.length === made.length && back.fsb.samples.every((s, i) => s.name === made[i].name && s.rate === made[i].rate && s.channels === made[i].channels.length && s.length === made[i].channels[0].length), name + ': sample heads');
  check(F.writeBank(back).equals(out), name + ': our own bank does not come back byte for byte');
  if (name === 'PCM16') check(back.fsb.samples.every((s, i) => F.pcmOf(back.fsb, s).every((x, c) => x.every((v, k) => v === made[i].channels[c][k]))), 'PCM16 must be exact');
}

// 4. Changes of the events, one more layer, and new ids. The free name set belongs to a car that was cut from the game: its paths are in the
// strings bank, but no bank answers to them.
{ const bank = F.readBank(stock), first = F.readEvents(bank), strings = F.readStrings(fs.readFileSync(path.join(AUDIO, 'MasterBank.strings.bank'))), pathOf = new Map(Object.entries(strings).map(([p, id]) => [id, p])), oldIds = ids(bank);
  const lim = m => m.instruments.filter(i => i.kind === 'wave' && i.sounds[0].sample.name === 'evox_ex_limiter'), on = lim(first).find(i => i.track.curves.some(c => c.layout.parameter.name === 'load' && c.curve.points.at(-1).y === 0));
  F.setRange(on, 6900, 10000); F.setInst(on, { root: 7000, volume: 3 }); F.setCurve(on.curves[0].curve, [{ x: 6900, y: 0 }, { x: 6950, y: 1 }]);
  bank.fsb.samples.push(F.makeSample({ name: 'own_pop', rate: 48000, channels: [tone(5000, 9)], once: true })); const { events: m, layer } = F.addLayer(bank, on, bank.fsb.samples.length - 1, 'test'); F.setLoop(layer, false); F.setRange(layer, 7000, 10000);
  throws(() => F.addLayer(bank, on, bank.fsb.samples.length - 1, 'test'), 'the same seed twice must be refused');
  const free = 'BMW_M3_GT', give = (id, kind) => kind === 'event' ? strings[pathOf.get(id).replace(/Mitsubishi_Evo_IX/g, free)] : null, { map } = F.renumber(bank, 'test', give);
  const out = F.writeBank(bank), back = F.readBank(out), n = F.readEvents(back), hex = F.leavesOf(F.child(back.tree, 'PROJ')).map(l => l.data.toString('hex')).join('|');
  check(F.writeBank(back).equals(out), 'changed bank does not come back byte for byte'); F.tidy(back.tree); check(F.writeBank(back).equals(out), 'changed bank is not sorted');
  check([...map.keys()].every(id => !hex.includes(id)), 'an old id is left'); check([...ids(back)].every(x => x.startsWith('mapping ') || !oldIds.has(x)), 'the new bank shares ids with the stock bank');
  check(n.events.length === m.events.length && n.events.every(e => (Object.keys(strings).find(p => strings[p] === e.id) || '').includes(free)), 'events do not answer to the free paths');
  check(n.events.every(e => e.timeline && e.input && e.master && e.params.every(Boolean) && e.layouts.every(l => l.boxes.every(b => b.inst && b.inst.track))), 'an event lost a part');
  check(n.instruments.every(i => i.kind !== 'wave' || i.sounds[0] && i.sounds[0].sample) && n.of('controller').every(c => c.curve && c.layout && n.byId.has(c.owner)), 'a layer lost its sample or a curve its owner');
  const two = lim(n).find(i => Math.abs(i.root - 7000) < 1), pop = n.instruments.find(i => i.kind === 'wave' && i.sounds[0].sample.name === 'own_pop');
  check(two && two.boxes[0].box.from === 6900 && two.curves[0].curve.points[1].x === 6950 && Math.abs(two.volume - 3) < 1e-6, 'changed limiter layer'); check(pop && pop.loops === 0 && pop.boxes[0].box.from === 7000 && pop.track.id === two.track.id && pop.curves.length === two.curves.length, 'added layer');
  console.log(`changed bank: ${n.instruments.length} instruments, ${map.size} new ids, events now ${n.events.map(e => pathOf.get(e.id).split('/').pop()).join(', ')}`); }

// 5. The banks of our cars, with test tones in place of the engine sound, so that it takes seconds and needs no recordings. The cars are those
// with "sound" and "samples" in cars/. No stock bank may answer to their event names, or FMOD refuses the second one and a car stays silent.
{ const strings = F.readStrings(fs.readFileSync(path.join(AUDIO, 'MasterBank.strings.bank'))), dir = path.join(__dirname, '..', 'cars'), engine = path.join(AUDIO, 'Cars', 'engine'), used = new Map(), taken = new Map();
  const cars = fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))).filter(c => c.sound?.samples);
  if (cars.length) for (const f of walk(AUDIO)) { const b = F.readBank(fs.readFileSync(f)); if (F.child(b.tree, 'PROJ')) for (const e of F.readEvents(b).events) taken.set(e.id, path.basename(f)); }
  const { layout } = cars.length ? require('../kit/sound/layout.js') : {};
  for (const { id, sound: o } of cars) {
    const recipe = JSON.parse(fs.readFileSync(path.join(__dirname, '..', o.samples), 'utf8')), plan = layout(recipe), kit = { ...plan, samples: F.testTones(plan.layers) }, read = p => fs.readFileSync(path.join(engine, p + '.bank')), main = read(o.donorBank);
    check(!used.has(o.eventNames), `${id} and ${used.get(o.eventNames)} use the same event names`); used.set(o.eventNames, id);
    for (const [name, stock] of [[o.bank, main], [o.bank + '_AI', read(`AI/${o.donorBank}_AI`)]]) {
      const { data, events } = again(() => F.ownBank({ stock, main, name, kit, strings, donor: o.donorBank, events: o.eventNames })), back = F.readBank(data), m = F.readEvents(back), was = ids(F.readBank(stock));
      for (const p of events) check(!taken.has(strings[p]), `${name}: ${taken.get(strings[p])} already answers to ${p}`);
      check([...ids(back)].every(x => x.startsWith('mapping ') || !was.has(x)), name + ' shares ids with the stock bank'); check(back.fsb.samples.every(s => s.name.startsWith('tone_')), name + ' still holds a stock sample');
      const lim = m.instruments.filter(i => i.kind === 'wave' && /limiter/.test(i.sounds[0].sample.name)), [a, b] = recipe.limiter.fade;
      check(lim.length === (name === o.bank ? 4 : 2) && lim.every(i => i.boxes[0].box.from <= a && i.boxes[0].box.from + i.boxes[0].box.length >= 10000 && i.curves.some(c => c.curve.points[0].x === a && c.curve.points[1].x === b && c.curve.points[1].y === 1)), name + ': the limiter sound is not where the recipe wants it');
      const rest = m.instruments.filter(i => i.kind === 'wave' && !lim.includes(i)), quiet = i => i.boxes[0].box.from + i.boxes[0].box.length <= b + 0.01 || i.track.curves.some(c => c.layout?.parameter.name === 'rpm' && c.curve.points.at(-1).x <= b && c.curve.points.at(-1).y <= -41);
      check(rest.every(quiet), name + ': a steady sound goes on under the limiter: ' + rest.filter(i => !quiet(i)).map(i => i.sounds[0].sample.name).join(' '));
      // The loudest settings in stock engine banks. FMOD Studio itself stops at 10.
      const layerTop = Math.max(...m.instruments.map(i => i.volume)), trackTop = Math.max(...m.instruments.map(i => i.track.volume)); check(layerTop <= 9 && trackTop <= 7.5, `${name}: a layer at ${layerTop} dB or a track at ${trackTop} dB, stock banks stop at 9 and 7.5`);
      console.log(`${name}: ${back.fsb.samples.length} samples, ${(data.length / 1e6).toFixed(1)} MB with test tones, answers to ${o.eventNames}, limiter sound from ${a} to ${b} rpm`);
    }
  } }
console.log(bad ? bad + ' checks failed' : 'all good'); process.exitCode = bad ? 1 : 0;
