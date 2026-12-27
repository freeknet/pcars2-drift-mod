// Readers for Project CARS 2 track data: .csm (collision mesh), .aiw (AI line), .gcl (track area), .env.xml (props).
'use strict';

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
function parseEnv(text) {
  return [...text.matchAll(/<data class="EnvironmentObject" id="(0x[0-9A-F]+)">\s*<prop name="Name" data="([^"]*)" \/>\s*<prop name="World Matrix" data="([^"]*)" \/>/g)]
    .map(([, id, name, m]) => ({ id, name, model: name.replace(/ \d+$/, ''), m: m.split(';').map(Number) }));
}

module.exports = { parseCsm, parseAiw, parseEnv, ground, SURFACES, PAVED, WALLS };
