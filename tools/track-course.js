// Turns a course file (tracks/<name>.json) into real prop positions on the stock venue's own surface, and checks them.
'use strict';
const fs = require('fs'), path = require('path');
const bff = require('./bff.js'), T = require('./track-lib.js');

const MOD = path.resolve(__dirname, '..');
const readSpec = name => {
  const file = path.join(MOD, 'tracks', name + '.json');
  if (!fs.existsSync(file)) throw new Error(`no course tracks/${name}.json`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
};

// All files of an archive that pass the filter, by lower-case forward-slash name.
function readArchive(rel, want) {
  const pak = bff.open(rel), out = new Map();
  try { for (const e of pak.entries) { const n = e.name.replace(/\\/g, '/'); if (want(n.toLowerCase())) out.set(n.toLowerCase(), pak.read(e)); } } finally { pak.close(); }
  return out;
}

function loadVenue(stock) {
  const l = stock.toLowerCase(), files = readArchive(`Pakfiles/TRACKS/${stock}_Physics.bff`, () => true);
  const get = n => { if (!files.has(n)) throw new Error(`${stock}: no ${n}`); return files.get(n); };
  const meshes = T.parseCsm(get(`tracks/${l}/physics/${l}.csm`));
  const env = get(`tracks/_data/dynamic/physics/${l}.env.xml`).toString('latin1');
  const collisions = get(`tracks/${l}/physics/dynamic_collisions.xml`).toString('latin1');
  const models = new Set([...collisions.matchAll(/<PxRigidDynamic>\s*<Name>([^<]+)/g)].map(m => m[1]));
  const aiw = get(`tracks/_data/aiw/${l}.aiw`).toString('latin1');
  const v = { stock, files, meshes, env, props: T.parseEnv(env), models, aiw, ai: T.parseAiw(aiw).main, ground: T.ground(meshes), walls: T.barriers(meshes) };
  // Distance from a point to where the paving ends or a barrier stands, looking along (dx, dz).
  v.edge = (x, z, y, d, max = 30) => {
    for (let s = 0.25; s <= max; s += 0.25) {
      const q = [x + d[0] * s, z + d[1] * s], h = v.ground.near(q[0], q[1], y);
      if (!h || !T.PAVED.has(h.surface) || Math.abs(h.y - y) > 1.5 || v.walls.blocked([x + d[0] * (s - 0.25), z + d[1] * (s - 0.25)], q, y)) return s - 0.25;
      y = h.y;
    }
    return max;
  };
  return v;
}

// A course may have axes of its own: `frame` = { at: [x, z], turn }, degrees from the x axis. Its points are then metres along and
// across the lot. `arc` and `row` are short ways to write the points of a group. Returns the course in the game's x and z.
const DEG = Math.PI / 180;
function inWorld(spec) {
  if (!spec.frame) return spec;
  const { at: [x, z], turn } = spec.frame, c = Math.cos(turn * DEG), s = Math.sin(turn * DEG), W = ([a, b]) => [x + a * c - b * s, z + a * s + b * c], P = v => Array.isArray(v) ? W(v) : v;
  const arc = ({ at, r, from, to, n }) => Array.from({ length: n }, (_, i) => (from + (to - from) * i / (n - 1)) * DEG).map(t => [at[0] + r * Math.cos(t), at[1] + r * Math.sin(t)]);
  const row = ({ from: [a, b], to: [d, e], n }) => Array.from({ length: n }, (_, i) => [a + (d - a) * i / (n - 1), b + (e - b) * i / (n - 1)]);
  return { ...spec, frame: undefined, line: spec.line.flatMap(p => Array.isArray(p) ? [W(p)] : arc(p.arc).map(W)),
    groups: spec.groups.map(g => { const q = { ...g }; for (const k of ['gate', 'near', 'from', 'to']) if (k in g) q[k] = P(g[k]); if (g.points || g.arc || g.row) q.points = (g.points || (g.arc ? arc(g.arc) : row(g.row))).map(W); return q; }),
    rings: (spec.rings || []).map(g => ({ ...g, at: W(g.at) })), seen: (spec.seen || []).map(g => ({ ...g, corners: g.corners.map(W) })) };
}

function build(given, venue) {
  const spec = inWorld(given);
  const { ai, ground, walls, edge } = venue, lineY = (x, z) => ai.reduce((b, w) => { const d = (w.pos[0] - x) ** 2 + (w.pos[2] - z) ** 2; return d < b[0] ? [d, w.pos[1]] : b; }, [Infinity, 0])[1];

  // 1. The drift line: fixed points, or stretches of the AI line pulled towards the middle of the road.
  const pts = [], onRoad = (i, mid, w = 9) => { const a = T.onLine(ai, i), R = Math.min(w, edge(a.x, a.z, a.y, a.right)), L = Math.min(w, edge(a.x, a.z, a.y, a.right.map(v => -v))), o = (R - L) / 2 * mid; return [a.x + a.right[0] * o, a.z + a.right[1] * o]; };
  for (const p of spec.line) if (Array.isArray(p)) pts.push(p); else for (let i = p.wps[0]; i <= p.wps[1]; i += p.step || 4) pts.push(onRoad(i, p.mid ?? 0.6, p.max));
  const line = T.curve(spec.lap ? [...pts, pts[0]] : pts, 1).slice(0, spec.lap ? -1 : undefined).map(([x, z]) => { const h = ground.near(x, z, lineY(x, z)); return { x, z, y: h ? h.y : NaN, surface: h && h.surface }; });
  const dir = i => { const a = line[Math.max(0, i - 2)], b = line[Math.min(line.length - 1, i + 2)], l = Math.hypot(b.x - a.x, b.z - a.z); return [(b.x - a.x) / l, (b.z - a.z) / l]; };
  const spot = p => { const q = Array.isArray(p) ? p : (a => [a.x, a.z])(T.onLine(ai, p.wp)); let best = 0; line.forEach((c, i) => { if (Math.hypot(c.x - q[0], c.z - q[1]) < Math.hypot(line[best].x - q[0], line[best].z - q[1])) best = i; }); return best; };

  // 2. Props. side + gap measures from the drift line; side + inset measures back from the edge
  // of the road, and side + verge outwards from it, so the full width of a narrow road stays free.
  const errors = [], added = [];
  const beside = (i, side, g) => {
    const t = dir(i), s = side === 'right' ? 1 : -1, d = [t[1] * s, -t[0] * s], c = line[i];
    const off = g.gap ?? edge(c.x, c.z, c.y, d) - (g.inset ?? -g.verge);
    return [c.x + d[0] * off, c.z + d[1] * off];
  };
  for (const g of spec.groups) {
    let P = [];
    if (g.points) P = g.points;
    else if (g.gate) for (const side of ['left', 'right']) P.push(beside(spot(g.gate), side, g));
    else if (g.from) { const a = spot(g.from), b = spot(g.to), row = []; for (let i = a; i <= b; i++) row.push(beside(i, g.side, g)); P = T.spaced(row, g.step || 5); }
    else { const c = spot(g.near); P = [-1, 0, 1].map(k => beside(c + k * 2, g.side, g)); } // clipping point: three cones, 2 m apart
    if (!venue.models.has(g.model || spec.cone)) errors.push(`${g.id}: ${venue.stock} has no model ${g.model || spec.cone}`);
    P.forEach(([x, z]) => {
      const h = ground.near(x, z, lineY(x, z));
      let near = 0; line.forEach((c, i) => { if (Math.hypot(c.x - x, c.z - z) < Math.hypot(line[near].x - x, line[near].z - z)) near = i; });
      const c = line[near], gap = Math.hypot(c.x - x, c.z - z), name = `${g.id} at ${x.toFixed(1)}, ${z.toFixed(1)}`;
      if (!h) return errors.push(name + ': no ground');
      const wall = walls.distance(x, z, h.y);
      if (g.verge ? h.surface !== 7 : !T.PAVED.has(h.surface)) errors.push(`${name}: on ${T.SURFACES[h.surface]}, not on ${g.verge ? 'grass' : 'paving'}`);
      if (h.n[1] < 0.9) errors.push(name + ': slope too steep');
      if (gap < 30 && walls.blocked([x, z], [c.x, c.z], h.y)) errors.push(name + ': behind a barrier');
      if (wall < 0.35) errors.push(`${name}: ${wall.toFixed(2)} m from a barrier`);
      if (gap < 1.5) errors.push(`${name}: only ${gap.toFixed(2)} m from the drift line`);
      const t = dir(near), f = [t[0], -(h.n[0] * t[0] + h.n[2] * t[1]) / h.n[1], t[1]], fl = Math.hypot(...f), F = f.map(v => v / fl), U = h.n; // forward along the line, up along the surface
      const X = [U[1] * F[2] - U[2] * F[1], U[2] * F[0] - U[0] * F[2], U[0] * F[1] - U[1] * F[0]];
      added.push({ group: g.id, model: g.model || spec.cone, x, y: h.y, z, surface: h.surface, gap, wall, m: [...X, 0, ...U, 0, ...F, 0, x, h.y, z, 1] });
    });
  }
  const gone = p => (spec.remove || []).some(r => new RegExp(r.model).test(p.model) && (!r.box || (p.m[12] >= r.box[0] && p.m[12] <= r.box[2] && p.m[14] >= r.box[1] && p.m[14] <= r.box[3])));
  const kept = venue.props.filter(p => !gone(p)), props = [...kept, ...added], at = p => p.raw ? [p.m[12], p.m[14]] : [p.x, p.z];
  added.forEach((a, i) => { for (const b of [...kept, ...added.slice(0, i)]) { const q = at(b), d = Math.hypot(a.x - q[0], a.z - q[1]); if (d < 0.6) errors.push(`${a.group}: two props ${d.toFixed(2)} m apart at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}`); } });
  for (const k of kept) { const d = Math.min(...line.map(c => Math.hypot(c.x - k.m[12], c.z - k.m[14]))); if (d < 1.5) errors.push(`stock prop ${k.name} stands ${d.toFixed(2)} m from the drift line`); }

  // 3. The drift line itself.
  let tight = Infinity; const off = line.filter(c => !T.PAVED.has(c.surface)).length;
  for (const c of line) if (c.y === c.y) tight = Math.min(tight, walls.distance(c.x, c.z, c.y));
  if (off) errors.push(`the drift line leaves the paving for ${off} m`);
  if (tight < 3) errors.push(`the drift line comes within ${tight.toFixed(2)} m of a barrier`);
  // Free width across the line, up to 10 m each way: the road alone, and with every prop. Props may narrow it to 7.5 m, not further.
  const spots = props.map(at), width = line.map((c, i) => {
    const t = dir(i), half = s => {
      const d = [t[1] * s, -t[0] * s], road = edge(c.x, c.z, c.y, d, 10);
      return [road, spots.reduce((m, [x, z]) => { x -= c.x; z -= c.z; const out = x * d[0] + z * d[1]; return out > 0 && Math.abs(x * t[0] + z * t[1]) < 1.5 ? Math.min(m, out) : m; }, road)];
    }, [R, L] = [half(1), half(-1)];
    return { x: c.x, z: c.z, road: R[0] + L[0], free: R[1] + L[1] };
  }).sort((a, b) => a.free - b.free), pinch = width.find(w => w.free < Math.min(7.5, w.road));
  if (pinch) errors.push(`props leave only ${pinch.free.toFixed(1)} m at ${pinch.x.toFixed(0)}, ${pinch.z.toFixed(0)}`);
  const radius = line.map((_, i) => { const a = line[Math.max(0, i - 6)], b = line[i], c = line[Math.min(line.length - 1, i + 6)], A = Math.hypot(b.x - a.x, b.z - a.z), B = Math.hypot(c.x - b.x, c.z - b.z), C = Math.hypot(c.x - a.x, c.z - a.z), s = (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x); return Math.abs(s) < 1e-6 ? Infinity : -A * B * C / (2 * s); }); // positive = right

  // 4. Start places. The first one is on the drift line, spec.start metres before the START gate, the others stand behind it in
  // two rows, along the drift line and before that along the road. A place that does not fit moves further back.
  const places = [];
  if (spec.start) {
    const gate = spec.groups.find(g => g.id === 'START'), near = ai.reduce((b, w, i) => Math.hypot(w.pos[0] - line[0].x, w.pos[2] - line[0].z) < Math.hypot(ai[b].pos[0] - line[0].x, ai[b].pos[2] - line[0].z) ? i : b, 0);
    const road = [], to = spot(gate.gate) + 1; if (spec.lap) road.push(...line.slice(to + 5).map(c => [c.x, c.z])); else for (let i = near - 100; i < near - 1; i += 3) road.push(onRoad(i, 1));
    const way = T.spaced(T.curve([...road, ...line.slice(0, to).map(c => [c.x, c.z])], 1), 0.5), step = T.length(way) / (way.length - 1), from = way.length - 1 - Math.round(spec.start / step);
    const n = T.gridPlaces(venue.aiw).length, stands = props.map(at);
    for (let k = 0, i = from; k < n && i > 8; i--) {
      const a = way[i - 6], b = way[i + 6], l = Math.hypot(b[0] - a[0], b[1] - a[1]), f = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], r = [f[1], -f[0]], y0 = lineY(...way[i]);
      const [R, L] = [edge(...way[i], y0, r, 10), edge(...way[i], y0, r.map(v => -v), 10)], side = k ? (R - L) / 2 + (k % 2 ? 1 : -1) * Math.min(3.2, (R + L) / 2 - 2) : 0;
      const x = way[i][0] + r[0] * side, z = way[i][1] + r[1] * side, h = ground.near(x, z, y0), up = d => -(h.n[0] * d[0] + h.n[2] * d[1]) / h.n[1];
      const why = !h || [-2.4, 2.4].some(u => [-1.1, 1.1].some(w => { const c = ground.near(x + f[0] * u + r[0] * w, z + f[1] * u + r[1] * w, h.y); return !c || !T.PAVED.has(c.surface) || Math.abs(c.y - h.y) > 0.4; })) ? 'is not on paving'
        : walls.distance(x, z, h.y) < 2 ? 'is next to a barrier' : stands.some(([px, pz]) => Math.abs((px - x) * f[0] + (pz - z) * f[1]) < 3.5 && Math.abs((px - x) * r[0] + (pz - z) * r[1]) < 1.6) ? 'stands on a prop'
        : places.some(q => Math.hypot(q.pos[0] - x, q.pos[2] - z) < 5.2) ? 'is next to another one' : null;
      if (why && k) continue;
      if (why) errors.push('the first start place ' + why);
      places.push({ pos: [x, h.y + 0.05, z], ori: [Math.atan(up(f)), Math.atan2(-f[0], -f[1]), -Math.atan(up(r))] });
      i -= Math.round((k++ ? 4.5 : 7.5) / step) - 1;
    }
    if (places.length < n) errors.push(`room for only ${places.length} of ${n} start places`);
  }
  // 5. A lap round the lot, where the course asks for one: the whole line, with the start line at the START gate. The road reaches 5 m to each side.
  let lap = null;
  if (spec.lap) {
    const g = spot(spec.groups.find(q => q.id === 'START').gate), loop = [...line.slice(g), ...line.slice(0, g)].map(c => [c.x, c.z]), P = T.spaced([...loop, loop[0]], 5).slice(0, -1), n = P.length, part = T.length([...P, P[0]]) / n;
    const point = i => {
      const [x, z] = P[(i + n) % n], [a, b] = [P[(i + n - 1) % n], P[(i + 1) % n]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dir = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], r = [dir[1], -dir[0]], h = ground.near(x, z, lineY(x, z)), up = -(h.n[0] * r[0] + h.n[2] * r[1]) / h.n[1], k = Math.hypot(1, up);
      return { pos: [x, h.y, z], dir, right: [r[0] / k, up / k, r[1] / k], road: [5, 5], free: [r.map(v => -v), r].map(d => edge(x, z, h.y, d)) };
    };
    const mark = f => { const i = Math.round(n * f), p = point(i); return { point: i + 1, pos: [p.pos[0], p.pos[1] + 2, p.pos[2]], dir: p.dir, length: 12 }; }, [start, sector1, sector2] = [0, spec.lap[0], spec.lap[1]].map(mark);
    lap = { loop: Array.from({ length: n }, (_, i) => point(i - 1)), sectors: [sector1.point, sector2.point], lines: { start, sector1, sector2 }, length: part * n };
  }
  return { spec, lap, line, dir, spot, radius, places, added, kept, props, removed: venue.props.length - kept.length, errors, tight, narrowest: width[0], length: T.spaced(line.map(c => [c.x, c.z]), 1).length - 1 };
}

module.exports = { MOD, readSpec, readArchive, loadVenue, build };
