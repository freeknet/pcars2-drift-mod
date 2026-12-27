// Readers for Project CARS 2 track data: .csm (collision mesh), .aiw (AI line), .gcl (track area), .env.xml (props).
'use strict';
const fs = require('fs');

// .csm: u32 version (330), then per mesh: u32 size, PhysX 3 cooked triangle mesh, u32 surface index.
function parseCsm(b) {
  const meshes = [];
  let p = 4;
  while (p + 4 <= b.length) {
    const size = b.readUInt32LE(p), m = p + 4;
    if (b.toString('latin1', m, m + 8) !== 'NXS\x01MESH') throw new Error('no cooked mesh at ' + m);
    const flags = b.readUInt32LE(m + 12), nv = b.readUInt32LE(m + 20), nt = b.readUInt32LE(m + 24);
    const verts = new Float32Array(nv * 3), tris = new Uint32Array(nt * 3);
    let q = m + 28;
    for (let i = 0; i < nv * 3; i++, q += 4) verts[i] = b.readFloatLE(q);
    const w = flags & 4 ? 1 : flags & 8 ? 2 : 4; // index width
    for (let i = 0; i < nt * 3; i++, q += w) tris[i] = b.readUIntLE(q, w);
    meshes.push({ verts, tris, surface: b.readUInt32LE(m + size) });
    p = m + size + 4;
  }
  return meshes;
}

// Surface index names, from the public Open Madness Track Tools lookup table.
const SURFACES = { 0: 'ROADS', 1: 'LOWGRIPROADS', 2: 'BUMPYROADS1', 3: 'BUMPYROADS2', 4: 'BUMPYROADS3', 5: 'MARBLES', 6: 'GRASSYBERMS', 7: 'GRASS', 8: 'GRAVEL', 9: 'BUMPYGRAVEL', 10: 'RUMBLESTRIPS', 11: 'DRAINS', 12: 'TIREWALLS', 13: 'CEMENTWALLS', 14: 'GUARDRAILS', 15: 'SAND', 16: 'BUMPYSAND', 17: 'DIRT', 18: 'BUMPYDIRT', 19: 'DIRT_ROAD', 20: 'BUMPYDIRT_ROAD', 21: 'PAVEMENT', 22: 'DIRT BANK', 23: 'WOODRAILS', 24: 'DRY VERGE', 25: 'EXITRUMBLES', 26: 'GRASSCRETE', 27: 'LONGGRASS', 28: 'SLOPEGRASS', 29: 'COBBLES', 30: 'SAND_ROAD', 31: 'BAKED_CLAY', 32: 'ASTROTURF', 33: 'SNOWHALF', 34: 'SNOWFULL', 35: 'DAMAGEDROAD1', 36: 'TRAIN_TRACKS', 37: 'BUMPYCOBBLES', 38: 'RMPMTL', 39: 'ORION_ONLY', 40: 'B1RUMBLES', 41: 'B2RUMBLES', 42: 'ROUGHSAND1', 43: 'ROUGHSAND2', 44: 'SNOWWALLS', 45: 'ICEROAD', 46: 'RUNOFFROAD', 47: 'ILLEGAL_STRIP', 48: 'PAINTCRETE_LEGAL', 49: 'PAINTCRETE_ILLEGAL', 50: 'RALLYTARMAC', 51: 'RALLY_TARMAC' };
const PAVED = new Set([0, 1, 2, 3, 4, 10, 11, 21, 25, 35, 40, 41, 46, 47, 48, 49, 50, 51]);
const WALLS = new Set([12, 13, 14, 23, 44]);

// Vertical ray casts against the collision mesh, with a 5 m grid so they stay quick.
function ground(meshes, cell = 5) {
  const grid = new Map(), T = [];
  for (const m of meshes) for (let i = 0; i < m.tris.length; i += 3) {
    const v = [0, 1, 2].map(k => { const o = m.tris[i + k] * 3; return [m.verts[o], m.verts[o + 1], m.verts[o + 2]]; });
    const id = T.push({ v, surface: m.surface }) - 1;
    const xs = v.map(a => a[0]), zs = v.map(a => a[2]);
    for (let x = Math.floor(Math.min(...xs) / cell); x <= Math.floor(Math.max(...xs) / cell); x++)
      for (let z = Math.floor(Math.min(...zs) / cell); z <= Math.floor(Math.max(...zs) / cell); z++) {
        const k = x + ',' + z; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(id);
      }
  }
  // All surfaces under or over (x, z), highest first. Each hit: { y, surface, n } with n the upward normal.
  function hits(x, z) {
    const out = [];
    for (const id of grid.get(Math.floor(x / cell) + ',' + Math.floor(z / cell)) || []) {
      const [a, b, c] = T[id].v;
      const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
      if (Math.abs(d) < 1e-9) continue;
      const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d, w = 1 - u - v;
      if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue;
      const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      const l = Math.hypot(...n) * (n[1] < 0 ? -1 : 1);
      out.push({ y: u * a[1] + v * b[1] + w * c[1], surface: T[id].surface, n: n.map(q => q / l) });
    }
    return out.sort((p, q) => q.y - p.y);
  }
  // Surface nearest to a known height, so bridges and tunnels do not confuse the answer.
  const near = (x, z, y) => hits(x, z).sort((p, q) => Math.abs(p.y - y) - Math.abs(q.y - y))[0];
  return { hits, near, triangles: T };
}

// .aiw: text. Waypoints carry position, sideways vector, track half widths and driving line offset.
function parseAiw(text) {
  const head = {}, lines = text.split(/\r?\n/), wps = [];
  let w = null;
  for (const l of lines) {
    const m = l.match(/^([A-Za-z_ ]+)=(.*)$/); if (!m) continue;
    const [, k, v] = m, nums = v.replace(/[()]/g, '').split(',').map(Number);
    if (k === 'wp_pos') { w = { pos: nums }; wps.push(w); }
    else if (w && /^wp|^WP/.test(k)) w[k.replace(/^wpd?_/i, '')] = nums.length > 1 ? nums : nums[0];
    else if (!w) head[k] = v;
  }
  return { head, wps, main: wps.filter(q => !q.branchID) };
}

// .env.xml: one <data class="EnvironmentObject"> per prop; row-major matrix, translation in the last row.
const PROP = /[ \t]*<data class="EnvironmentObject" id="(0x[0-9A-F]+)">\s*<prop name="Name" data="([^"]*)" \/>\s*<prop name="World Matrix" data="([^"]*)" \/>\s*<\/data>\r?\n/g;
function parseEnv(text) {
  return [...text.matchAll(PROP)].map(([raw, id, name, m]) => ({ raw, id, name, model: name.replace(/ \d+$/, ''), m: m.split(';').map(Number) }));
}

// Replace the prop list. Kept props are written back exactly as they were; new ones get a fresh id and number.
function writeEnv(text, props) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n', count = {}, used = new Set(props.map(p => p.id));
  for (const p of props) if (p.raw) count[p.model] = Math.max(count[p.model] || 0, +p.name.match(/ (\d+)$/)[1]);
  let id = 0x10000000;
  const body = props.map(p => {
    if (p.raw) return p.raw;
    do id += 0xD0; while (used.has('0x' + id.toString(16).toUpperCase()));
    count[p.model] = (count[p.model] || 0) + 1;
    const pad = ' '.repeat(16), num = v => String(+v.toPrecision(6));
    return [`${pad}<data class="EnvironmentObject" id="0x${id.toString(16).toUpperCase()}">`,
      `${pad}    <prop name="Name" data="${p.model} ${count[p.model]}" />`,
      `${pad}    <prop name="World Matrix" data="${p.m.map(num).join(';')}" />`, pad + '</data>', ''].join(eol);
  }).join('');
  const all = [...text.matchAll(PROP)], from = all[0].index, last = all.at(-1);
  return (text.slice(0, from) + body + text.slice(last.index + last[0].length))
    .replace(/(name="Environment Physics Object Array" elements=")\d+/, '$1' + props.length);
}

// TRACKSHAREGROUP.GRP: which archive pulls in which parent archive.
function parseGroups(b) {
  if (b.toString('latin1', 0, 4) !== 'BGRP') throw new Error('not a share group file');
  const n = b.readUInt32LE(8), m = b.readUInt32LE(12), names = [], pairs = [];
  let o = 16 + n;
  for (let i = 0; i < n; i++) { const e = b.indexOf(0, o); names.push(b.toString('latin1', o, e)); o = e + 1; }
  for (let i = 0; i < m; i++, o += 8) pairs.push([b.readUInt32LE(o), b.readUInt32LE(o + 4)]);
  if (o !== b.length) throw new Error('share group file has ' + (b.length - o) + ' bytes left over');
  return { version: b.readUInt32LE(4), names, pairs };
}
// An archive's own name and the names of its parents, parents first. Names the file does not know stand alone.
function withParents({ names, pairs }, archive) {
  const out = [];
  for (let k = names.findIndex(n => n.toLowerCase() === archive.toLowerCase()), p; k >= 0; k = p ? p[1] : -1) { out.unshift(names[k]); p = pairs.find(q => q[0] === k); }
  return out.length ? out : [archive];
}

// Run table of an archive: [first file, count] of files the game reads in one go.
function runTable(file) {
  const fd = fs.openSync(file, 'r'), part = (pos, n) => { const b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, pos); return b; };
  try {
    const h = part(0, 0x130), size = h.readUInt32LE(0x128); if (!size) return [];
    const t = part(h.readUInt32LE(0x124), size);
    return Array.from({ length: t.readUInt32LE(8) }, (_, i) => [t.readUInt32LE(16 + 16 * i), t.readUInt32LE(20 + 16 * i)]);
  } finally { fs.closeSync(fd); }
}

// Point on the AI line at a (fractional) waypoint. The game's x/z axes seen from above, z up the page, are not
// mirrored, so "right" is (dz, -dx) of the direction of travel.
function onLine(line, i) {
  const n = line.length, k = Math.floor(i), f = i - k, at = j => line[((j % n) + n) % n].pos;
  const a = at(k), b = at(k + 1), p = at(k - 1), q = at(k + 2);
  const dx = (b[0] - p[0]) * (1 - f) + (q[0] - a[0]) * f, dz = (b[2] - p[2]) * (1 - f) + (q[2] - a[2]) * f, l = Math.hypot(dx, dz);
  return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, z: a[2] + (b[2] - a[2]) * f, t: [dx / l, dz / l], right: [dz / l, -dx / l] };
}

// Smooth curve through control points, one point about every `step` metres.
function curve(P, step = 1) {
  const out = [];
  for (let i = 0; i + 1 < P.length; i++) {
    const [a, b, c, d] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]];
    const n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < n; k++) { const t = k / n; out.push([0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); }
  }
  out.push(P.at(-1));
  return out;
}

// Points along a polyline, evenly spaced, ends included.
function spaced(P, step) {
  const len = [0]; for (let i = 1; i < P.length; i++) len.push(len[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const n = Math.max(1, Math.round(len.at(-1) / step)), out = [];
  for (let k = 0, i = 1; k <= n; k++) {
    const s = len.at(-1) * k / n; while (i < P.length - 1 && len[i] < s) i++;
    const f = (s - len[i - 1]) / (len[i] - len[i - 1] || 1); out.push([0, 1].map(j => P[i - 1][j] + (P[i][j] - P[i - 1][j]) * f));
  }
  return out;
}

// Solid barriers near a height, as plan-view segments. blocked(a, b, y) tells whether one stands between two points.
function barriers(meshes, cell = 10) {
  const grid = new Map(), S = [];
  for (const m of meshes) if (WALLS.has(m.surface)) for (let i = 0; i < m.tris.length; i += 3) {
    const v = [0, 1, 2].map(k => { const o = m.tris[i + k] * 3; return [m.verts[o], m.verts[o + 1], m.verts[o + 2]]; });
    const y = v.map(p => p[1]), lo = Math.min(...y), hi = Math.max(...y);
    for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
      if (Math.hypot(v[a][0] - v[b][0], v[a][2] - v[b][2]) < 0.01) continue;
      const id = S.push([v[a][0], v[a][2], v[b][0], v[b][2], lo, hi]) - 1;
      const n = Math.ceil(Math.hypot(v[a][0] - v[b][0], v[a][2] - v[b][2]) / (cell / 2));
      for (let k = 0; k <= n; k++) { const key = Math.floor((v[a][0] + (v[b][0] - v[a][0]) * k / n) / cell) + ',' + Math.floor((v[a][2] + (v[b][2] - v[a][2]) * k / n) / cell); if (!grid.has(key)) grid.set(key, new Set()); grid.get(key).add(id); }
    }
  }
  const near = (x, z, r, y) => { const s = new Set(), q = Math.ceil(r / cell); for (let i = -q; i <= q; i++) for (let j = -q; j <= q; j++) for (const id of grid.get((Math.floor(x / cell) + i) + ',' + (Math.floor(z / cell) + j)) || []) if (S[id][5] > y + 0.25 && S[id][4] < y + 1.5) s.add(id); return [...s].map(id => S[id]); };
  const distance = (x, z, y, max = 20) => near(x, z, max, y).reduce((best, [a, b, c, d]) => { const u = c - a, w = d - b, t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * w) / (u * u + w * w))); return Math.min(best, Math.hypot(x - a - u * t, z - b - w * t)); }, max);
  const side = (ax, az, bx, bz, px, pz) => Math.sign((bx - ax) * (pz - az) - (bz - az) * (px - ax));
  const blocked = (p, q, y) => near((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.hypot(p[0] - q[0], p[1] - q[1]) / 2 + 1, y).some(([a, b, c, d]) => side(p[0], p[1], q[0], q[1], a, b) !== side(p[0], p[1], q[0], q[1], c, d) && side(a, b, c, d, p[0], p[1]) !== side(a, b, c, d, q[0], q[1]));
  return { blocked, distance, segments: S };
}

module.exports = { parseCsm, parseAiw, parseEnv, writeEnv, parseGroups, withParents, runTable, ground, barriers, onLine, curve, spaced, SURFACES, PAVED, WALLS };
