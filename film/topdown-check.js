// Check the file that the game will read, including the overlaps on both sides of a cut.
'use strict';
const fs = require('node:fs'), path = require('node:path'), { parseArgs } = require('node:util');
const { parseAiw } = require('../tools/track-lib.js');
const { yard, xmlName, W, H, line, json, recording, at, centre, corners } = require('./topdown.js');

function read(dir) {
  const data = json(path.join(dir, 'topdown.json'));
  const xml = fs.readFileSync(path.join(dir, xmlName), 'latin1');
  const blocks = name => [...xml.matchAll(new RegExp('<data class="' + name + '"[^]*?</data>', 'g'))].map(m => m[0]);
  const prop = (s, key) => {
    const value = s.match(new RegExp('name="' + key + '" data="([^"]*)"'));
    if (!value) throw new Error('missing ' + key);
    return value[1];
  };
  const numbers = (s, key, n) => {
    const a = prop(s, key).split(';').map(Number);
    if (a.length !== n || !a.every(Number.isFinite)) throw new Error('bad ' + key);
    return a;
  };
  const areas = blocks('COBBArea').map(s => {
    const m = numbers(s, 'XForm', 16), half = numbers(s, 'Dimensions', 3);
    if (half.some(v => v <= 0)) throw new Error('bad half sizes for ' + prop(s, 'Name'));
    return { m, half };
  });
  const cams = blocks('CTrackingCamData').map((s, i) => {
    const name = prop(s, 'Name'), pos = numbers(s, 'Pos', 3), q = numbers(s, 'QuatOri', 4);
    const still = prop(s, 'bStaticDirection') === 'true', fov = numbers(s, 'FOV', 1)[0];
    const ids = [...s.matchAll(/areaIndex\d+="(\d+)"/g)].map(m => +m[1]);
    if (!ids.length || ids.length > 9 || ids.some(k => !areas[k]) || !s.includes('name="ActiveAreas" elements="' + ids.length + '"')) throw new Error(name + ' has bad zone references');
    const c = data.cameras[i];
    if (!c || c.still !== still || c.pos.some((v, k) => Math.abs(v - pos[k]) > 0.00005) || c.fov !== fov || prop(s, 'bAutoZoom') !== 'false') throw new Error(name + ' differs from topdown.json');
    const [w, x, y, z] = q, sign = c.flipped ? -1 : 1;
    if (Math.abs(Math.hypot(...q) - 1) > 1e-7) throw new Error(name + ' is not a unit quaternion');
    const forward = [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)];
    const up = [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)], { pitch } = c;
    if (still && pitch < 89 * Math.PI / 180) throw new Error(name + ' leans too far');
    if (Math.hypot(forward[0], forward[1] + Math.sin(pitch), forward[2] - sign * Math.cos(pitch)) > 1e-7) throw new Error(name + (still ? ' does not look straight down' : ' has the wrong starting tilt'));
    if (Math.hypot(up[0], up[1] - Math.cos(pitch), up[2] - sign * Math.sin(pitch)) > 1e-7) throw new Error(name + ' has the wrong way up');
    const ppm = (data.axis === 'vertical' ? H : W) / (2 * pos[1] * Math.tan(fov / 2));
    if (!(Math.abs(ppm - c.ppm) < 1e-6)) throw new Error(name + ' has the wrong scale');
    return { ...c, name, pos, ids };
  });
  if (!cams.length || cams.length !== data.cameras.length || cams.at(-1).to !== line.length ||
    cams.some((c, i) => c.from !== (cams[i - 1]?.to ?? 0) || c.to <= c.from)) throw new Error('camera list does not cover the lap');
  for (const [key, n] of [['Areas', areas.length], ['Trackside Cams', cams.length]]) {
    if (!xml.includes('name="' + key + '" elements="' + n + '"')) throw new Error('wrong count for ' + key);
  }
  return { cams, areas, window: data.window || 40 };
}

function inside({ m, half }, x, y, z) {
  const dx = x - m[12], dy = y - m[13], dz = z - m[14];
  return half.every((h, k) => Math.abs(dx * m[4 * k] + dy * m[4 * k + 1] + dz * m[4 * k + 2]) <= h);
}

function check(dir, csv) {
  const { cams, areas, window } = read(dir);
  const lap = parseAiw(fs.readFileSync(path.join(yard, 'Tracks/_Data/AIW/Drift_Yard.aiw'), 'latin1')).main;
  const whole = areas.map(() => true);
  let count = 0, two = 0, margin = Infinity, wide = Infinity;
  function active(x, y, z, label) {
    const hits = areas.map((a, i) => {
      const hit = inside(a, x, y, z);
      whole[i] &&= hit;
      return hit;
    });
    const on = cams.filter(c => c.ids.some(i => hits[i]));
    if (!on.length || on.length > 2) throw new Error(label + ' has ' + on.length + ' cameras');
    if (on.length === 2) two++;
    count++;
    return on;
  }
  for (const [i, q] of lap.entries()) {
    const a = q.pos, b = lap[(i + 1) % lap.length].pos;
    for (let k = 0; k < 20; k++) active(...a.map((v, j) => v + (b[j] - v) * k / 20), 'AIW point ' + i + ' +' + k / 20);
  }
  if (whole.includes(true)) throw new Error('zone ' + whole.indexOf(true) + ' holds the whole lap');
  for (const [i, p] of line.points.entries()) active(p[0], 0, p[1], 'metre ' + i);
  const { rows, start, end } = recording(csv);
  for (const p of rows) {
    if (p.t < start || p.t > end) continue;
    const on = active(p.x, 0, p.z, 'recording at ' + p.t + ' s');
    for (const c of on) {
      const edge = width => Math.min(...corners(c, p, centre(rows, p.t, width), width).map(([u, v]) => Math.min(u, v, W - u, H - v)));
      const room = edge(window);
      if (!(room > 1)) throw new Error(c.name + ' crop leaves the picture at ' + p.t + ' s by ' + (-room).toFixed(1) + ' px');
      margin = Math.min(margin, room);
      if (window === 40) wide = Math.min(wide, edge(80));
    }
  }
  console.log(`${dir}: ${cams.length} cameras, ${areas.length} zones, ${count} points, ${two} with two cameras. Smallest margin ${margin.toFixed(1)} px${window === 40 ? `, wide ${wide.toFixed(1)} px` : ""}.`);
  if (wide <= 1) throw new Error('wide crop leaves the picture');
}

if (require.main === module) try {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { csv: { type: 'string' }, out: { type: 'string' } } });
  const dir = values.out || positionals.shift(), csv = values.csv || positionals.shift();
  if (!dir || !csv) throw new Error('use topdown-check.js <folder> <recording.csv>');
  check(dir, csv);
} catch (e) { console.error('FAIL ' + e.message); process.exitCode = 1; }
module.exports = { check, read };
