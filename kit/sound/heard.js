// Reads a FINISHED bank back and says how loud each car is in the game: node --no-warnings --experimental-ffi kit/sound/heard.js <file.bank> [more] [--slots] [--view behind|cabin]
//   Without --slots: loudness and loudest point over the revs, foot down and foot off, next to the two stock drift cars and the Evo IX. Ends with code 1 if one of ours is out of bounds.
//   With --slots: every sample of the bank next to the one of the donor that sat in its place.
// Everything here comes from the bank itself, not from our recipe, so it also finds a mistake on the way into the bank. preview.js plays a finished bank with the same code.
// The way of the sound through the game, read from the banks and from the exe: layers -> tracks -> inner event -> equaliser and distortion of the outer event -> its loudness -> the bus of the player's car
// (equaliser, +4 dB from 1500 Hz up) -> main bus (-3 dB, limiter at -0.5 dB with 10 ms release). Left out: the Diffuser (a faint short echo), the place in the room, and how loud the game sets the car by its menu.
const fs = require('fs'), path = require('path');
const { FS, gain, dB, clamp, peak, run, bell, shelf, biquad } = require('./dsp.js'), { SILENT } = require('./layout.js');
const F = require('../../tools/fsb.js'), AUDIO = path.join(__dirname, '..', '..', '..', 'Audio');

let names; const nameOf = id => { if (!names) names = new Map(Object.entries(F.readStrings(fs.readFileSync(path.join(AUDIO, 'MasterBank.strings.bank')))).map(([p, i]) => [i, p])); return names.get(id) || ''; };
const lineOf = (x, param, index) => { const c = x.curves.find(c => c.index === index && c.layout?.parameter.name === param); return c && c.curve.points.map(p => [p.x, p.y]); };
const at = (pts, x) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0] || 1); return pts.at(-1)[1]; };
const ENDS = { ex: ['ExhaustSound', 'Exhaust', 'ExhaustInt'], in: ['EngineSound', 'Engine', 'EngineInt'] };

// { layers, tracks, samples, outer }: the first three as render() gives them, so play() takes them. outer: what comes after the inner event, from outside and from the cabin.
function planOf(buffer) {
  const bank = F.readBank(buffer), m = F.readEvents(bank), layers = [], tracks = {}, outer = {}, event = end => m.events.find(e => nameOf(e.id).endsWith('_' + end));
  const all = e => [...new Set(e.layouts.flatMap(l => l.boxes).map(b => b.inst).filter(Boolean))];
  for (const side of ['ex', 'in']) { const inner = event(ENDS[side][0]); if (!inner) continue;
    for (const i of all(inner).filter(i => i.kind === 'wave')) { const t = i.track, { layout, box } = i.boxes[0], byRpm = layout.parameter.name === 'rpm', fades = i.curves.filter(c => c.index === 4 && c.layout?.parameter.name === 'rpm').map(c => c.curve.points), ends = p => p && [p[0].x, p.at(-1).x];
      layers.push({ nr: i.sounds[0].number, name: i.sounds[0].sample.name, side, track: t.id, from: byRpm ? box.from : 0, to: byRpm ? box.from + box.length : 1e9, rise: ends(fades.find(p => p.at(-1).y > p[0].y)), fall: ends(fades.find(p => p.at(-1).y < p[0].y)), root: i.root, follow: !!i.pitchBy, volume: i.volume, rate: i.sounds[0].sample.rate, loops: i.loops });
      tracks[side + ' ' + t.id] ||= { db: t.volume, load: lineOf(t, 'load', 0) || [[0, 0]], rpm: lineOf(t, 'rpm', 0) || [[0, 0]] }; }
    outer[side] = ENDS[side].slice(1).map(end => { const e = event(end), i = e && all(e)[0]; return e && { db: e.master.volume + i.track.volume + i.volume, far: lineOf(i.track, 'Distance', 0), cone: lineOf(i.track, 'Event Cone Angle', 0), effects: i.track.effects.filter(Boolean).map(x => ({ name: x.name || '', numbers: x.params ? floatsOf(x.params) : [], cone: x.curves.filter(c => c.layout?.parameter.name === 'Event Cone Angle').map(c => [c.index - 1000, c.curve.points.map(p => [p.x, p.y])]) })) }; }); }
  return { layers, tracks, outer, samples: bank.fsb.samples.map(s => F.pcmOf(bank.fsb, s).map(c => Float32Array.from(c, v => v / 32768))), names: bank.fsb.samples.map(s => s.name), bank };
}
// The settings of an effect: a count, then for each one its kind and a number of four bytes.
const floatsOf = b => Array.from({ length: b.readUInt32LE(0) }, (_, i) => b.readFloatLE(8 + 8 * i));

// The game's equaliser "4Q": low shelf, two bells, high shelf [code]. A curve moves a setting as a share of its range, for the gains -24 to 12 dB.
const four = ([g1, f1, g2, f2, g3, f3, g4, f4, q2, q3]) => [shelf(f1, g1, false), bell(f2, q2, g2), bell(f3, q3, g3), shelf(f4, g4)].filter((_, i) => [g1, g2, g3, g4][i]);
// FMOD's distortion [code, the same formula as in its handbook]: small sounds come up, loud ones are pressed. It never makes a hard edge.
const press = level => { const k = 2 * level / (1 - level); return x => (1 + k) * x / (1 + k * Math.abs(x)); };
const GROUP = [0, 120, 0, 350, 4, 1500, 4, 4000, 1, 2];   // the bus of the player's car, in MasterBank.bank

// Two channels from play() for each side -> what reaches the main limiter. view: 'behind' is the usual camera some metres behind the car, 'cabin' the driver's seat.
function through(outer, sides, view = 'behind') {
  const inside = view === 'cabin', out = [0, 1].map(() => new Float32Array(Object.values(sides)[0][0].length)), angle = { ex: 0, in: 180 }, metres = { ex: 5.5, in: 8 };
  for (const [side, x] of Object.entries(sides)) { const o = outer[side]?.[inside ? 1 : 0]; if (!o) continue;
    const g = gain(o.db + (inside ? 0 : (o.far ? at(o.far, metres[side]) : 0) + (o.cone ? at(o.cone, angle[side]) : 0)));
    x.forEach((c, k) => { const chain = o.effects.flatMap(e => { const n = [...e.numbers]; if (!inside) for (const [i, pts] of e.cone) if (e.name.includes('4Q') && i % 2 === 0 && i < 8) n[i] = -24 + 36 * at(pts, angle[side]); return e.name.includes('4Q') ? four(n) : e.name.includes('Distortion') ? [press(n[0])] : []; }); run(c, ...chain).forEach((v, i) => { out[k][i] += v * g; }); }); }
  return out.map(c => run(c, ...four(GROUP)).map(v => v * gain(-3)));
}
// The limiter at the very end: nothing passes -0.5 dB, and it lets go within 10 ms. The game's own one is FMOD's; this one does the same job a little ahead of the peak.
function limit(channels) { const top = gain(-.5), n = channels[0].length, need = new Float32Array(n), ahead = 48; for (let i = 0; i < n; i++) need[i] = Math.min(1, top / Math.max(1e-9, ...channels.map(c => Math.abs(c[i]))));
  const g = new Float32Array(n), back = Math.exp(-1 / (.010 / 3 * FS)); let v = 1; for (let i = 0; i < n; i++) { let low = 1; for (let k = i; k < Math.min(n, i + ahead); k++) if (need[k] < low) low = need[k]; v = low < v ? low : 1 - (1 - v) * back; if (v > low) v = low; g[i] = v; } return channels.map(c => c.map((x, i) => x * g[i])); }

// Loudness as the ear weighs it (ITU BS.1770), in LUFS.
const weigh = () => [biquad(1.53512485958697, -2.69169618940638, 1.19839281085285, 1, -1.69065929318241, .73248077421585), biquad(1, -2, 1, 1, -1.99004745483398, .99007225036621)];
const lufs = (channels, a = 0) => { let s = 0; for (const c of channels) { const y = run(c, ...weigh()); for (let i = a; i < y.length; i++) s += y[i] * y[i] / (y.length - a); } return -.691 + 10 * Math.log10(s + 1e-12); };
// The engine held at one speed, load 1 = foot down, 0 = foot off.
function steady(plan, rpm, load, view, seconds = 2.6) {
  const { play } = require('./preview.js'), rows = [{ t: 0 }, { t: seconds + .1 }].map(r => ({ ...r, rpm, load })), side = s => play(plan, plan.samples, { rows, top: 1 }, { limiter: 1, only: s }), sides = { ex: side('ex'), in: side('in') }, a = FS * .4 | 0, y = through(plan.outer, sides, view), one = s => through(plan.outer, { [s]: sides[s] }, view);
  return { all: lufs(y, a), ex: lufs(one('ex'), a), in: lufs(one('in'), a), peak: dB(Math.max(...y.map(c => peak(c.subarray(a))))) };
}

const STOCK = ['Toyota_GT86_Bunny', 'Ford_Mustang_RTRX', 'Mitsubishi_Evo_IX'], stockFile = n => path.join(AUDIO, 'Cars', 'engine', n + '.bank');
if (require.main === module) {
  const a = process.argv.slice(2), take = f => { const i = a.indexOf(f); return i < 0 ? null : a.splice(i, 2)[1]; }, view = take('--view'), slots = a.includes('--slots'), files = a.filter(x => !x.startsWith('--')), bad = [];
  if (!files.length) { console.log('node --no-warnings --experimental-ffi kit/sound/heard.js <file.bank> [more] [--slots] [--view behind|cabin]'); process.exit(1); }
  if (slots) for (const f of files) {
    const own = planOf(fs.readFileSync(f)), old = planOf(fs.readFileSync(stockFile('Mitsubishi_Evo_IX'))), r1 = v => (v < -99 ? '-' : v.toFixed(1)).padStart(6), row = (p, i) => { const s = p.samples[i], l = p.layers.find(l => l.nr === i), e = p.bank.fsb.samples[i]; return { l, e, text: `${String(s.length)}ch ${e.rate} ${(e.length / e.rate).toFixed(2).padStart(5)} s ${r1(lufs(s.length > 1 ? s : [s[0], s[0]]))} ${r1(dB(Math.max(...s.map(peak))))} ${l ? `${Math.round(l.from)}-${l.to > 1e8 ? 'all' : Math.round(l.to)}`.padStart(11) : '          -'} ${(l?.follow ? Math.round(l.root) : '-').toString().padStart(5)}` }; };
    console.log(`\n${path.basename(f)}\nnr place                 ours: channels, rate, length, LUFS, loudest point dB, revs, made for   | donor`);
    own.names.forEach((n, i) => { const x = row(own, i), y = row(old, i), say = (ok, t) => { if (!ok) bad.push(`${n}: ${t}`); }; console.log(`${String(i).padStart(2)} ${old.names[i].padEnd(22)} ${x.text}   | ${y.text}`);
      say(x.e.rate === y.e.rate && x.e.channels === y.e.channels, 'other rate or channel count than the donor'); say(x.e.length % 256 === 0, 'length is no multiple of 256'); say(x.l && x.l.loops === y.l.loops && x.l.follow === y.l.follow, 'loop or pitch does not work like the donor\'s'); say(Math.max(...own.samples[i].map(peak)) < .9995, 'touches full scale'); });
  } else for (const v of view ? [view] : ['behind', 'cabin']) for (const load of [1, 0]) {
    const revs = [1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000, 7600], cell = r => `${r.all.toFixed(1).padStart(6)}/${r.peak.toFixed(0).padStart(2)}`, table = [];
    console.log(`\n${v === 'behind' ? 'camera behind the car' : 'in the cabin'}, foot ${load ? 'down' : 'off'}: loudness LUFS / loudest point dB\n${''.padEnd(22)}${revs.map(r => String(r).padStart(9)).join('')}`);
    for (const f of [...STOCK.map(stockFile), ...files]) { const p = planOf(fs.readFileSync(f)), row = revs.map(r => steady(p, r, load, v)); table.push({ f, row }); console.log(path.basename(f, '.bank').padEnd(22) + row.map(cell).join('')); if (a.includes('--parts')) for (const s of ['ex', 'in']) console.log(('   ' + s).padEnd(22) + row.map(r => `${r[s].toFixed(1).padStart(6)}   `).join('')); }
    const mean = revs.map((_, i) => table.slice(0, 3).reduce((s, t) => s + t.row[i].all, 0) / 3); console.log('mean of the three'.padEnd(22) + mean.map(x => `${x.toFixed(1).padStart(6)}   `).join(''));
    for (const t of table.slice(3)) { console.log(('   against it').padEnd(22) + t.row.map((r, i) => `${(r.all - mean[i]).toFixed(1).padStart(6)}   `).join('')); t.row.forEach((r, i) => { const d = r.all - mean[i], [lo, hi] = load ? [-1.5, 5] : [-6, 5]; if (revs[i] >= 1500 && (d < lo || d > hi)) bad.push(`${path.basename(t.f)} ${v}, foot ${load ? 'down' : 'off'}, ${revs[i]} rpm: ${d.toFixed(1)} dB against the stock cars`); }); }
  }
  console.log(bad.length ? '\nOut of bounds:\n  ' + bad.join('\n  ') : '\nAll within bounds.'); process.exitCode = bad.length ? 1 : 0;
}
module.exports = { planOf, through, limit, lufs, steady, stockFile };
