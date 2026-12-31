// A patch for one replay. go.js packs the camera file and leaves the measurements beside it.
'use strict';
const fs = require('node:fs'), path = require('node:path'), { parseArgs } = require('node:util');
const { cameras } = require('../tools/map-build.js');
const root = path.resolve(__dirname, '..'), film = path.join(root, 'build/film');
const yard = path.join(root, 'build/maps/Drift_Yard');
const xmlName = 'Cameras/Drift_Yard.xml';
const line = require('../maps/Drift_Yard.line.json');
const W = 2560, H = 1440, aspect = W / H;
const point = s => line.points[(s + line.length) % line.length];
const json = file => JSON.parse(fs.readFileSync(file, 'utf8'));

function recording(file) {
  const [header, ...data] = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/);
  const cols = ['t', 'x', 'z', 'lineS', 'heading'].map(k => header.split(',').indexOf(k));
  const rows = data.map(row => {
    const parts = row.split(',');
    const [t, x, z, s, heading] = cols.map(i => +parts[i]);
    if (![t, x, z, s, heading].every(Number.isFinite)) throw new Error('bad recording at ' + t);
    return { t, x, z, s, heading };
  });
  // The car starts behind the line. Only the two forward crossings bound the lap.
  const crossings = [];
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1], b = rows[i];
    if (a.s < 0 && b.s >= 0 && b.s < 10) crossings.push(a.t - a.s * (b.t - a.t) / (b.s - a.s));
  }
  if (crossings.length < 2) throw new Error('need a complete lap in ' + file);
  const [start, end] = crossings;
  for (const p of rows) {
    if (p.t < start && p.s > line.length / 2) p.s -= line.length;
    if (p.t > (start + end) / 2 && p.s < line.length / 2) p.s += line.length;
  }
  return { rows, start, end };
}

function at(rows, t) {
  let lo = 0, hi = rows.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (rows[mid].t <= t) lo = mid;
    else hi = mid;
  }
  const a = rows[lo], b = rows[hi], f = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t)));
  const mix = k => a[k] + f * (b[k] - a[k]);
  return { x: mix('x'), z: mix('z'), s: mix('s'), heading: a.heading + f * Math.atan2(Math.sin(b.heading - a.heading), Math.cos(b.heading - a.heading)) };
}

// Average the recorded path in time. A short look ahead leaves room for the next bend.
function centre(rows, t, width = 40) {
  let x = 0, z = 0;
  for (let k = -6; k <= 6; k++) {
    const p = at(rows, t + (width === 80 ? 0.06 : 0.12) + k * 0.04);
    x += p.x;
    z += p.z;
  }
  return { x: x / 13, z: z / 13 };
}

// For a turning lens, the ground is a trapezoid. Project its four corners
// before sampling so that the road keeps the same scale and direction.
function project(c, target, x, z, scale = 1, ox = 0, oy = 0) {
  const [cx, h, cz] = c.pos, sign = c.flipped ? -1 : 1;
  let u = x - (c.look?.[0] ?? cx), v = z - (c.look?.[1] ?? cz);
  if (!c.still) {
    const dx = target.x - cx, dz = target.z - cz, r = Math.hypot(dx, dz);
    const d = Math.hypot(r, h), along = (dx * u + dz * v) / r;
    const depth = (h * h + r * along) / d;
    u = (dz * u - dx * v) * h / (r * depth);
    v = (along - r) * h * h / (d * depth);
  }
  return [W / 2 + ox + sign * c.ppm * scale * u, H / 2 + oy - sign * c.ppm * scale * v];
}

function corners(c, target, p, width, scale, ox, oy) {
  const a = width / 2, b = a * H / W;
  return [[-a, b], [a, b], [-a, -b], [a, -b]].map(([dx, dz]) => project(c, target, p.x + dx, p.z + dz, scale, ox, oy));
}

function bounds(from, to) {
  const pts = Array.from({ length: to - from + 1 }, (_, i) => point(from + i));
  const limits = i => [Math.min(...pts.map(p => p[i])), Math.max(...pts.map(p => p[i]))];
  const [a, b] = limits(0), [c, d] = limits(1);
  return { x: (a + b) / 2, z: (c + d) / 2, dx: b - a, dz: d - c };
}

// Fit short boxes along the chord. The extra metre at each end gives the game
// a choice at the join, even when the car is a little off the line.
function zones(from, to) {
  const count = Math.ceil((to - from) / 19), result = [];
  for (let i = 0; i < count; i++) {
    const a = Math.round(from + (to - from) * i / count), b = Math.round(from + (to - from) * (i + 1) / count);
    const [x, z] = point(a), [u, v] = point(b), h = Math.atan2(u - x, v - z);
    const length = Math.hypot(u - x, v - z);
    result.push({ pos: [(x + u) / 2, 0, (z + v) / 2], h, half: [5, 12, length / 2 + 1.2] });
  }
  return result;
}

// Where the middle of the cut goes in real laps, sorted by the metre of the lap. The car leaves the planned line by up to 2.5 m, and a tile must hold all of it.
function paths(laps, window) {
  const bins = Array.from({ length: line.length }, () => []);
  for (const { rows, start, end } of laps) for (const p of rows) {
    if (p.t < start || p.t > end) continue;
    const c = centre(rows, p.t, window);
    bins[Math.max(0, Math.min(line.length - 1, Math.floor(p.s)))].push([c.x, c.z]);
  }
  return bins;
}

// As few tiles as possible, then the smallest reach that still needs no more of them, so that no tile is much shorter than the others.
function split(bins, reach) {
  const cover = (a, b) => {
    const all = bins.slice(a, b).flat(), [x, z] = [0, 1].map(k => all.reduce(([lo, hi], q) => [Math.min(lo, q[k]), Math.max(hi, q[k])], [Infinity, -Infinity]));
    return { x: (x[0] + x[1]) / 2, z: (z[0] + z[1]) / 2, dx: x[1] - x[0], dz: z[1] - z[0] };
  };
  const cut = f => {
    const list = [];
    for (let from = 0; from < bins.length;) {
      let to = from + 1;
      while (to < bins.length && to - from < 150) { const c = cover(from, to + 1); if (c.dx > reach[0] * f || c.dz > reach[1] * f) break; to++; }
      list.push({ from, to, ...cover(from, to) });
      from = to;
    }
    return list;
  };
  const best = cut(1).length; let f = 1; while (f > 0.5 && cut(f - 0.01).length === best) f -= 0.01;
  return cut(f);
}

function make({ mode, height, size, fov, axis, reverse, window, laps }) {
  const vertical = axis === 'vertical';
  const width = fov ? 2 * height * Math.tan(fov / 2) * (vertical ? aspect : 1) : size;
  const opening = (h, w) => 2 * Math.atan(w / (2 * h * (vertical ? aspect : 1)));
  // One lap answers all questions: [height, ground width, still, turned round, metres it stands to the south]. The wide ones measure the scale, the narrow ones are as sharp as the film.
  const probe = [[80, 144, true], [150, 72, true], [300, 72, true], [300, 60, false], [600, 60, false], [1200, 60, false], [1800, 60, false, false, 200]];
  const cams = [];
  if (mode === 'tiles') {
    const spare = 2.5, plan = split(paths(laps, window), [width - window - 2 * spare, (width - window) / aspect - 2 * spare]);
    const pitch = 89.5 * Math.PI / 180, c = Math.cos(pitch / 2), s = Math.sin(pitch / 2), q = reverse ? [0, 0, c, -s] : [c, s, 0, 0];
    const angle = +(fov || opening(height, width)).toFixed(9), ppm = (vertical ? H : W) / (2 * height * Math.tan(angle / 2)), lean = height / Math.tan(pitch) * (reverse ? -1 : 1);
    // The half degree moves the view, so the camera stands that much beside the middle of its tile.
    for (const t of plan) cams.push({ from: t.from, to: t.to, pos: [t.x, height, t.z - lean].map(n => +n.toFixed(4)), look: [t.x, t.z], still: true, flipped: !!reverse, pitch, fov: angle, ppm, quat: q.map(n => +n.toFixed(10)).join(';'), shake: 0, zones: zones(t.from, t.to) });
    return { mode, axis, width, window, length: line.length, cameras: cams };
  }
  for (let from = 0; from < line.length;) {
    const i = mode === 'probe' ? Math.floor((from + 0.5) * probe.length / line.length) : cams.length;
    const still = mode === 'tiles' || mode === 'probe' && probe[i][2];
    const h = mode === 'probe' ? probe[i][0] : height, wide = mode === 'probe' ? probe[i][1] : width;
    const flipped = mode === 'probe' ? !!probe[i][3] : reverse;
    let to = from + 1;
    const end = mode === 'probe' ? Math.round(line.length * (i + 1) / probe.length) : line.length;
    // Leave room for the wide cut, the lead and a little error in the lens.
    const spare = still ? 12 : 16;
    while (to < end && to - from < 90) {
      const { dx, dz } = bounds(from, to + 1);
      // Nothing is cut out of the probe, so a still view may hold the car nearly to its edge.
      if (mode === 'probe' ? still && (dx > wide - 14 || dz > wide / aspect - 14) : dx > width - 80 - spare || dz > (width - 80) / aspect - spare) break;
      to++;
    }
    const { x, z } = bounds(from, to);
    const stand = still ? 0 : mode === 'probe' && probe[i][4] || Math.max(80, h * 0.3);
    const pos = [x, h, z - stand];
    // The file holds w;x;y;z, +Z looks and +Y is up: so the still cameras of the stock tracks point at their road.
    // A still view loses its roll in the game, and exactly downwards it would have no upper side. Half a degree is enough for north.
    const pitch = still ? 89.5 * Math.PI / 180 : Math.atan2(h, stand), c = Math.cos(pitch / 2), s = Math.sin(pitch / 2);
    const q = flipped ? [0, 0, c, -s] : [c, s, 0, 0];
    const quat = q.map(n => +n.toFixed(10)).join(';');
    const angle = +(fov && mode !== 'probe' ? fov : opening(h, wide)).toFixed(9);
    const ppm = (vertical ? H : W) / (2 * h * Math.tan(angle / 2));
    cams.push({ from, to, pos, still, flipped, pitch, fov: angle, ppm, quat, shake: 0, zones: zones(from, to) });
    from = to;
  }
  return { mode, axis, width, length: line.length, cameras: cams };
}

function write(out, data) {
  const file = path.resolve(out, xmlName);
  const rel = path.relative(root, file);
  if (rel.startsWith('..') || path.isAbsolute(rel) || file === path.join(yard, xmlName)) throw new Error('use a separate folder inside the mod');
  const template = fs.readFileSync(path.join(yard, xmlName), 'latin1');
  const xml = cameras(template, [0, 0], data.cameras);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, xml, 'latin1');
  fs.writeFileSync(path.join(out, 'topdown.json'), JSON.stringify(data, null, 2) + '\n');
}

function main() {
  const text = { type: 'string' };
  const { values: v } = parseArgs({ options: { mode: text, height: text, size: text, fov: text, out: text, axis: text, window: text, csv: { ...text, multiple: true }, reverse: { type: 'boolean' } } });
  const mode = v.mode, height = +(v.height ?? (mode === 'follow' ? 600 : 140)), size = +(v.size ?? (mode === 'tiles' ? 84 : 144)), window = +(v.window ?? 48);
  if (mode === 'tiles' && !v.csv) throw new Error('--csv <recording of a lap with this car>, once or several times: the tiles are laid along real laps');
  const axis = v.axis ?? 'vertical', fov = v.fov === undefined ? null : +v.fov;
  if (!v.out || !['tiles', 'follow', 'probe'].includes(mode)) throw new Error('use --mode tiles|follow|probe --out <folder>');
  if (!['vertical', 'horizontal'].includes(axis)) throw new Error('--axis vertical or horizontal');
  if (!(height >= (mode === 'follow' ? 150 : 40) && height <= 600)) throw new Error('height in metres, 40 to 600 (follow 150 to 600)');
  if (!(size > 0) || v.fov !== undefined && !(fov > 0 && fov < Math.PI) || v.size && v.fov) throw new Error('give the width in metres with --size or the opening in radians with --fov');
  const data = make({ mode, height, size, fov, axis, reverse: !!v.reverse, window, laps: (v.csv || []).map(recording) });
  if (mode !== 'tiles' && data.width < 112 || data.width > 400) throw new Error('use a ground width of 112 to 400 m');
  write(v.out, data);
  console.log(`${mode}: ${data.cameras.length} cameras, ${data.width.toFixed(2)} m wide, ${data.cameras[0].ppm.toFixed(2)} px/m`);
  if (mode === 'probe') for (const c of data.cameras) {
    if (data.cameras.some(p => p.to === c.from && p.pos[1] === c.pos[1] && p.still === c.still)) continue;
    const end = data.cameras.filter(p => p.pos[1] === c.pos[1] && p.still === c.still && p.flipped === c.flipped).at(-1).to;
    console.log(`${c.from}-${end} m: ${c.still ? 'still' : 'follow'} at ${c.pos[1]} m, FOV ${c.fov}, ${c.ppm.toFixed(1)} px/m${c.flipped ? ', reversed' : ''}`);
  }
}

module.exports = { root, film, yard, xmlName, W, H, line, json, at, recording, centre, project, corners, make, write };
if (require.main === module) try { main(); } catch (e) { console.error(e.message); process.exitCode = 1; }
