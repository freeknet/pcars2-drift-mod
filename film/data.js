// True data for the graphics `course` and `telemetry`: recordings of tools/lap.js and the map, as small JSON files a page can fetch.
//   node --no-warnings film/data.js                     the map, and the newest finished slide lap of every car
//   node --no-warnings film/data.js 20261227-2350 rx7   recordings whose name contains this (the newest one that fits), "map" = only the map
// Which second of a recording belongs to a film of its replay: film/sync.js. `from` of the graphics = second of the film minus that offset.
// Writes build/film/data/<recording>.json and build/film/data/<map>.json, and prints where the slides are, for the edit.
//
// A recording: { car, track, rate: 60, n, lock, lap: { from, to, time }, bends: [{ n, from, to, peak, at }], cols: { ... } }, value i belongs to second i / 60 of the
// recording. Angles in degrees, + = to the right, unlike the game's yaw rate:
//   speed km/h · slide = nose against the way the car really goes, + = nose right of the way · want = the planned slide · steer = share of the lock in % · front = angle of
//   the front wheels against the car · throttle, brake, hand 0 to 100 · gear · s = metres along the line · off = metres off it, + = right · x, z on the map · nose = compass
'use strict';
const fs = require('node:fs'), path = require('node:path');
const MOD = path.join(__dirname, '..'), RUNS = path.join(MOD, 'runs'), OUT = path.join(MOD, 'build', 'film', 'data'), DEG = 180 / Math.PI, RATE = 60;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), round = (v, d) => +v.toFixed(d) + 0; // + 0 turns -0 into 0
const save = (name, j) => { fs.mkdirSync(OUT, { recursive: true }); const f = path.join(OUT, name + '.json'); fs.writeFileSync(f, JSON.stringify(j)); return `${path.relative(MOD, f).replace(/\\/g, '/')} (${Math.round(fs.statSync(f).size / 1024)} KB)`; };

function read(name) {
  const [head, ...lines] = fs.readFileSync(path.join(RUNS, name + '.csv'), 'utf8').trim().split('\n'), H = head.trim().split(','); if (!H.includes('lineS')) throw new Error(`${name} has no column lineS: only recordings of tools/lap.js have it`);
  return lines.map(l => { const c = l.split(','), o = {}; H.forEach((h, i) => { o[h] = +c[i]; }); return o; });
}
// Mean of the samples round a moment, near ones count more. Looks as far ahead as back, so nothing comes later than it was.
function soft(rows, get, t, i, wide) { let sum = 0, all = 0; for (const step of [-1, 1]) for (let j = step < 0 ? i : i + 1; rows[j] && Math.abs(rows[j].t - t) < 3 * wide; j += step) { const w = Math.exp(-0.5 * ((rows[j].t - t) / wide) ** 2); sum += w * get(rows[j]); all += w; } return all ? sum / all : get(rows[i]); }

function recording(name, map) {
  const rows = read(name), about = JSON.parse(fs.readFileSync(path.join(RUNS, name + '.json'), 'utf8')), line = map.length, facts = lockOf(about.car), wheel = require('../tools/map-car.js').wheel;
  rows.forEach((r, i) => { // angles and metres without jumps, or a mean over the jump would be nonsense
    const p = rows[i - 1]; r.angle = r.speed < 2 ? 0 : Math.atan2(r.vx, -r.vz) * DEG; // as driftAngle() in tools/telemetry.js. A standing car has no direction
    r.nose = p ? p.nose + wrap(r.heading - p.heading) * DEG : (r.heading + Math.PI) * DEG; r.way = p ? p.way + ((r.lineS - p.lineS + line * 1.5) % line) - line / 2 : r.lineS > line / 2 ? r.lineS - line : r.lineS;
  });
  // [column, value, seconds of smoothing, decimals]. Keys make the pedals jump, the rest is only a little noisy.
  const COLS = [['speed', r => r.speed * 3.6, 0.05, 1], ['slide', r => r.angle, 0.045, 2], ['want', r => r.want, 0.05, 1], ['steer', r => r.steer * 100, 0.04, 1], ['front', r => wheel(r.steer) * facts, 0.04, 1], ['throttle', r => r.throttle * 100, 0.045, 0], ['brake', r => r.brake * 100, 0.045, 0], ['hand', r => r.handbrake * 100, 0.02, 0],
    ['gear', r => r.gear, 0, 0], ['s', r => r.way, 0.03, 2], ['off', r => r.off, 0.06, 2], ['x', r => r.x, 0.03, 2], ['z', r => r.z, 0.03, 2], ['nose', r => r.nose, 0.035, 2]];
  const n = Math.floor(rows.at(-1).t * RATE) + 1, cols = Object.fromEntries(COLS.map(([k]) => [k, []])), miss = {}; let i = 0;
  for (let f = 0; f < n; f++) { const t = f / RATE; while (rows[i + 1] && rows[i + 1].t <= t) i++; for (const [k, get, wide, d] of COLS) { const raw = get(rows[i]), v = wide ? soft(rows, get, t, i, wide) : raw; miss[k] = Math.max(miss[k] || 0, Math.abs(v - raw)); cols[k].push(round(v, d)); } }
  const when = s => { const f = cols.s.findIndex(v => v >= s); return f < 0 ? null : round(f / RATE, 2); }, bends = map.bends.map(b => { const from = when(b.from), to = when(b.to) ?? round((n - 1) / RATE, 2); let at = Math.round(from * RATE); for (let f = at; f <= to * RATE; f++) if (Math.abs(cols.slide[f]) > Math.abs(cols.slide[at])) at = f; return { n: b.n, from, to, peak: round(cols.slide[at], 1), at: round(at / RATE, 2) }; });
  const j = { about: 'Made by film/data.js from a recording of tools/lap.js. What the columns mean: film/data.js', car: about.car, track: about.track, line: about.line, style: about.options.style, rate: RATE, n, lock: round(facts, 1), lap: { from: when(0), to: when(line), time: about.result.laps[0] ?? null, cones: about.result.cones }, bends, cols };
  console.log(`${save(name, j)}  ${j.car}, lap ${j.lap.from} to ${j.lap.to} s, ${j.lap.time} s, ${j.lap.cones} cones`); console.log(`  slides: ${bends.map(b => `${b.n}: ${b.from}-${b.to} s, ${b.peak} at ${b.at}`).join(' | ')}`); console.log(`  most that smoothing changed: slide ${miss.slide.toFixed(1)} degrees, speed ${miss.speed.toFixed(1)} km/h, steering ${miss.steer.toFixed(1)} %, off the line ${miss.off.toFixed(2)} m`);
}
function lockOf(name) { // the most that the front wheels turn, in degrees, from our own car files
  const all = fs.readdirSync(path.join(MOD, 'cars')).filter(f => f.endsWith('.json')).map(f => [f, JSON.parse(fs.readFileSync(path.join(MOD, 'cars', f), 'utf8')).vehicleName]), two = n => n.split(' ', 2).join(' '), [f] = all.find(c => c[1] === name) || all.find(c => two(c[1]) === two(name)) || []; /* the DeLorean had another name before */ if (!f) throw new Error('no car file for ' + name); return require('../tools/map-car.js').facts(f.replace('.json', '')).lock * DEG;
}

// The map as a drawing: every painted line, box, lamp, tree and cone, as tools/map-layout.js puts them up. The shape maker is listened to while it works, so nothing is typed here.
function drawing(name = 'Drift_Yard') {
  const { Shapes } = require('../tools/map-parts.js'), P = Shapes.prototype, Way = require('../tools/map-line.js'), paint = [], boxes = [], keep = { line: P.line, box: P.box, island: P.island }, r1 = v => round(v, 1);
  P.line = function (kind, points, width, o = {}) { if (!o.dash && (kind === 'white' || kind === 'yellow')) paint.push([kind === 'yellow' ? 1 : 0, ...(o.closed ? [...points, points[0]] : points).flatMap(p => p.map(r1))]); return keep.line.call(this, kind, points, width, o); };
  P.box = function (kind, at, turn, size, o = {}) { boxes.push([...at, turn, ...size, o.base || 0].map(r1)); return keep.box.call(this, kind, at, turn, size, o); };
  P.island = function (a, b, at, turn, size) { const [s, c] = [Math.sin(turn / DEG), Math.cos(turn / DEG)], [w, l] = size.map(v => v / 2); paint.push([2, ...[[-w, -l], [-w, l], [w, l], [w, -l], [-w, -l]].flatMap(([x, z]) => [at[0] + x * c + z * s, at[1] - x * s + z * c].map(r1))]); return keep.island.apply(this, arguments); };
  let L, map, donor; try { ({ map, donor } = require('../tools/map-build.js').readMap(name)); L = require('../tools/map-layout.js').lay(map, donor, 'C'); } finally { Object.assign(P, keep); }
  const line = JSON.parse(fs.readFileSync(path.join(MOD, `maps/${name}.line.json`), 'utf8')), pts = line.points; let n = 0;
  const bends = map.drift.path.flatMap((p, i) => { if (p.go !== undefined) return []; const q = Way.piece(L.line, i); return [{ n: ++n, way: p.right ? 1 : -1, r: p.left || p.right, by: p.by, from: q.from, to: q.to, mid: q.mid }]; });
  const cones = L.cones.map(c => { const [x, , z] = c.at; let s = 0, d = Infinity; pts.forEach((p, i) => { const e = Math.hypot(p[0] - x, p[1] - z); if (e < d) { d = e; s = i; } }); return [round(x, 2), round(z, 2), c.model === donor.cones.green ? 1 : 0, s, r1(d)]; });
  const trees = L.props.filter(p => donor.props[p.what].tree).map(p => [r1(p.at[0]), r1(p.at[2]), round(p.size, 2), p.what.startsWith('bush') ? 0 : 1]), masts = L.props.filter(p => p.what === 'mast').map(p => [r1(p.at[0]), r1(p.at[2])]);
  const j = { about: 'Made by film/data.js from maps/' + name + '.json through tools/map-layout.js. Metres, x east, z north', name: 'Drift Yard', course: line.name, size: map.size, wall: map.scene.find(i => i.wall).wall, length: line.length, bends, cones, paint, boxes, trees, masts };
  console.log(`${save(name, j)}  ${j.course}, ${j.length} m, ${bends.length} bends, ${cones.length} cones, ${paint.length} painted lines`); return j;
}

if (require.main === module) {
  const ask = process.argv.slice(2), map = drawing(), info = f => JSON.parse(fs.readFileSync(path.join(RUNS, f + '.json'), 'utf8')), all = fs.readdirSync(RUNS).filter(f => f.endsWith('.csv')).map(f => f.slice(0, -4)).filter(f => fs.existsSync(path.join(RUNS, f + '.json'))).sort().reverse();
  const names = ask.length ? ask.filter(a => a !== 'map').map(a => { const f = all.find(f => f.includes(a)); if (!f) throw new Error('no recording with ' + a); return f; })
    : (seen => all.filter(f => { const j = info(f); if (j.line !== map.course || !j.result?.finished || j.options.style !== 'drift' || seen.has(j.car) || !fs.readFileSync(path.join(RUNS, f + '.csv'), 'latin1').slice(0, 900).includes('lineS')) return false; return seen.add(j.car); }))(new Set());
  for (const f of names) recording(f, map);
}
module.exports = { recording, drawing };
