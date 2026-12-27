// F40 kit wheels: deep-dish split-spoke rims, stretched tyres and spin-blur rims. Part format: kit/CONTRACT.md.
//   build({ stance, detail, tread, brakes })  rims and tyres, all four corners
//   buildBlur({ stance, detail, brakes })     spin-blur rims only (stock nodes *_WHEEL_xx_BLUR)
//   tyreSkin(part, stance, mode)              bones and weights for a tyre part (see kit/f40/wheels-notes.md)
//   blurTexture(size)                         RGBA pixels for the blur disc, soft spokes in the alpha channel
// tread:  'grooves' (default) has nothing that would show if the tyre mesh does not turn; 'blocks' has cut blocks.
// brakes: 'wheel' (default) clears the stock disc and caliper if they move out with the wheel;
//         'hub' is a far deeper dish, only for brakes that stay at the stock hub position.
// Every part also carries `slot`, the stock mesh it stands in for: WHEEL_LF, TIRE_LF, WHEEL_LF_BLUR, ...
// finish: 'champagne' (default) puts the spokes on a plain spot of the metal sheet, so a wheel is one material. null leaves them on the
//         stock wheel material ('rim'), which is dark grey and changes with the livery.
'use strict';
const FINISHES = require('../materials.json').materials.metal.finishes;
const TAU = Math.PI * 2, RAD = Math.PI / 180, SPOKES = 5;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), sub = (a, b) => a.map((v, i) => v - b[i]);
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const table = (rows, v) => { let k = 1; while (k < rows.length - 1 && v > rows[k][0]) k++; const [a, b] = [rows[k - 1], rows[k]], t = clamp((v - a[0]) / (b[0] - a[0]), 0, 1); return lerp(a[1], b[1], t); };
const discUV = (y, z, scale = 1) => [0.5 + z * scale, 0.5 - y * scale];

class Mesh {
  constructor() { this.p = []; this.n = []; this.t = []; this.i = []; }
  vert(p, n, uv) { this.p.push(...p); this.n.push(...n); this.t.push(...uv); return this.p.length / 3 - 1; }
  tri(a, b, c) { // winding always follows the vertex normals
    const P = k => this.p.slice(3 * k, 3 * k + 3), N = k => this.n.slice(3 * k, 3 * k + 3), g = cross(sub(P(b), P(a)), sub(P(c), P(a)));
    if (Math.hypot(...g) < 1e-10) return;
    if (dot(g, N(a)) + dot(g, N(b)) + dot(g, N(c)) >= 0) this.i.push(a, b, c); else this.i.push(a, c, b);
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  flat(pts, towards) { let n = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))); if (dot(n, towards) < 0) n = n.map(v => -v); const k = Math.abs(n[0]) > 0.6 ? p => discUV(p[1], p[2]) : p => [p[0], Math.abs(n[1]) > Math.abs(n[2]) ? p[2] : p[1]]; this.quad(...pts.map(p => this.vert(p, n, k(p)))); }
}

// Spin a profile [[x, r], ...] about the x axis. Travel towards +x gives normals away from the axis.
// `into` is a mesh, or a function(segment index) returning one. facet: flat sides, for nuts and bolts.
function lathe(into, pts, seg, { crease = 35, facet = false, at = [0, 0], phase = 0, uv } = {}) {
  const pick = typeof into === 'function' ? into : () => into, k0 = facet ? Math.cos(Math.PI / seg) : 1, rows = new Map();
  const nrm = pts.slice(1).map((q, k) => unit([-(q[1] - pts[k][1]) * k0, q[0] - pts[k][0]])), limit = Math.cos(crease * RAD);
  const normalAt = (k, j) => { const o = nrm[j === k ? k - 1 : k + 1]; return o && dot(nrm[k], o) > limit ? unit([nrm[k][0] + o[0], nrm[k][1] + o[1]]) : nrm[k]; };
  const vert = (m, j, n, a, na, planar) => { const [x, r] = pts[j], y = r * Math.cos(a), z = r * Math.sin(a), arc = a / TAU * Math.max(1, Math.round(TAU * r)); return m.vert([x, y + at[0], z + at[1]], [n[0], n[1] * Math.cos(na), n[1] * Math.sin(na)], uv ? uv(x, y, z, a, planar) : planar ? discUV(y, z) : [arc, x]); };
  for (let k = 0; k < nrm.length; k++) {
    const m = pick(k), planar = Math.abs(nrm[k][0]) > 0.7;
    if (facet) { for (let s = 0; s < seg; s++) { const a = phase + s / seg * TAU, b = phase + (s + 1) / seg * TAU, c = (a + b) / 2; m.quad(vert(m, k, nrm[k], a, c, planar), vert(m, k, nrm[k], b, c, planar), vert(m, k + 1, nrm[k], b, c, planar), vert(m, k + 1, nrm[k], a, c, planar)); } continue; }
    const row = j => { const n = normalAt(k, j), key = [j, n[0].toFixed(4), n[1].toFixed(4), planar].join(); let byMesh = rows.get(key); if (!byMesh) rows.set(key, byMesh = new Map()); if (!byMesh.has(m)) byMesh.set(m, Array.from({ length: seg + 1 }, (_, s) => vert(m, j, n, phase + s / seg * TAU, phase + s / seg * TAU, planar))); return byMesh.get(m); };
    const A = row(k), B = row(k + 1); for (let s = 0; s < seg; s++) m.quad(A[s], A[s + 1], B[s + 1], B[s]);
  }
}

// ---- rims -------------------------------------------------------------------------------------------------------
// All sizes for one outboard (+x) rim. Brake limits are the stock boxes plus 8 mm: nothing that turns may sit inboard of them.
function rimSpec(w, rear, brakes) {
  const h = w.width / 2, F = w.rimRadius, shift = brakes === 'hub' ? w.centreX - (rear ? 0.77 : 0.78) : 0;
  const cal = (rear ? 0.105 : 0.0578) - shift + 0.008, disc = (rear ? 0.0811 : 0.0384) - shift + 0.008;
  const dish = brakes === 'hub' ? (rear ? 0.165 : 0.065) : (rear ? 0.083 : 0.037);
  const ringX = h - dish, hubX = brakes === 'hub' ? (rear ? 0.022 : 0.060) : (rear ? 0.119 : 0.092);
  const barrelR = F - (rear ? 0.020 : 0.0155), ringR = barrelR - 0.024;
  return { h, F, cal, disc, ringX, hubX, barrelR, ringR, rear, hubR: 0.066 };
}

function lipAndBarrel(m, g, far) {
  const { h, F, ringX, barrelR } = g, s = (F - barrelR) / 0.020, stepX = lerp(h, ringX, 0.5);
  const lip = [[h - 0.018, F - 0.004], [h - 0.006, F], [h - 0.0015, F - 0.0008], [h, F - 0.003], [h, F - 0.007], [h - 0.002, F - 0.0092 * s], [h - 0.007, F - 0.0105 * s], [stepX + 0.002, F - 0.0125 * s], [stepX - 0.0015, F - 0.0175 * s], [ringX, barrelR]];
  // The barrel only ever widens inboard: a narrowing step would show its culled back face from behind the car.
  const mid = lerp(ringX, -h, 0.6), barrel = [[mid, barrelR + 0.0005], [mid - 0.006, barrelR + 0.0035], [-h + 0.02, barrelR + 0.005], [-h + 0.004, F - 0.009], [-h, F - 0.006], [-h, F - 0.002], [-h + 0.006, F], [-h + 0.018, F - 0.004]];
  const thin = a => a.filter((_, i) => [1, 3, 6, 9].includes(i));
  lathe(m, far ? [...thin(lip), [-h + 0.004, barrelR + 0.004], [-h, F - 0.002], [-h + 0.018, F - 0.004]] : [...lip, ...barrel], far ? 40 : 72);
}

function hubAndRing(m, g, far) {
  const { ringX, ringR, barrelR, hubX, hubR, disc } = g;
  if (far) { lathe(m, [[ringX, barrelR], [ringX, ringR], [ringX - 0.012, ringR], [ringX - 0.012, barrelR]], 40); lathe(m, [[disc, 0], [disc, hubR], [hubX + 0.003, hubR], [hubX + 0.003, 0.03]], 16); return; }
  lathe(m, [[ringX, barrelR], [ringX, ringR + 0.003], [ringX - 0.003, ringR], [ringX - 0.012, ringR], [ringX - 0.012, barrelR]], 72);
  lathe(m, [[disc, 0], [disc, hubR], [hubX, hubR], [hubX + 0.004, hubR - 0.004], [hubX + 0.004, 0.050], [hubX - 0.002, 0.045], [hubX - 0.002, 0.03]], 60);
}

// Half of a split spoke: one leg, from the hub to the bolt ring. side is +1 or -1 about the spoke's centre line.
function leg(m, g, theta, side, far) {
  const { ringR, hubX, ringX, cal, disc } = g, k = ringR / 0.211, c = Math.cos(theta), s = Math.sin(theta);
  const inner = [[0.094, 0], [0.198, 0.0185], [0.2145, 0.0195]], outer = [[0.06, 0.0290], [0.150, 0.0455], [0.198, 0.0530], [0.2145, 0.0640]]; // pairs stand close together, so the eye reads five spokes
  const radii = (far ? [0.060, 0.094, 0.113, 0.160, 0.2145] : [0.060, 0.076, 0.094, 0.103, 0.1125, 0.133, 0.155, 0.177, 0.198, 0.207, 0.2145]).map(r => r * k);
  const at = (u, x, r) => { const p = Math.sqrt(Math.max(0, r * r - u * u)), v = u * side; return [x, p * c - v * s, p * s + v * c]; };
  const rows = radii.map((r, j) => {
    const t = (r - radii[0]) / (radii.at(-1) - radii[0]), ui = table(inner, r / k) * k, uo = table(outer, r / k) * k, end = j === radii.length - 1;
    const top = end ? ringX + 0.0005 : hubX + (ringX + 0.004 - hubX) * Math.pow(t, 1.25), back = Math.max(table([[0.08, disc], [0.1125, cal]], r / k), top - 0.026), wide = uo - ui;
    const ci = Math.min(0.006, wide * 0.28), co = Math.min(0.012, wide * 0.42); // the crest sits off centre, so each leg shows two tilted planes
    const q = [[ui, back], [ui, top - ci], [ui + ci, top], [uo - co, top - 0.2 * (wide - ci - co)], [uo, top - 0.2 * (wide - ci - co) - 0.009], [uo - 0.002, back]];
    return { r, ui, pts: q.map(([u, x]) => at(u, Math.max(x, back), r)) };
  });
  const lat = [0, -s * side, c * side], want = [[0, -1], [0.7, -0.7], [1, 0], [0.7, 0.7], [0, 1]].map(([x, u]) => [x, lat[1] * u, lat[2] * u]);
  const split = radii.findIndex(r => r / k > 0.0935), foot = far ? radii.length - 1 : radii.findIndex(r => r / k > 0.1975);
  const strip = (a, b, dir, from, to) => { // smooth along the leg between two creases
    const nor = rows.map((_, j) => { const f = rows[clamp(j + 1, from, to)].pts, e = rows[clamp(j - 1, from, to)].pts, n = unit(cross(sub(f[a].map((v, i) => v + f[b][i]), e[a].map((v, i) => v + e[b][i])), sub(rows[j].pts[b], rows[j].pts[a]))); return dot(n, dir) < 0 ? n.map(v => -v) : n; });
    const uv = (p, r) => Math.abs(dir[0]) > 0.5 ? discUV(p[1], p[2]) : [r, p[0]];
    const v = rows.map((w, j) => j < from || j > to ? 0 : [a, b].map(q => m.vert(w.pts[q], nor[j], uv(w.pts[q], w.r))));
    for (let j = from; j < to; j++) m.quad(v[j][0], v[j][1], v[j + 1][1], v[j + 1][0]);
  };
  for (const [from, to] of [[0, split], [split, foot], [foot, radii.length - 1]]) if (to > from) {
    want.forEach((d, q) => { if (q || from) strip(q, q + 1, d, from, to); }); // before the split the inner walls touch, so skip them
    strip(0, 5, [-1, 0, 0], from, to);
  }
}

const bolt = (m, x, r, a, size, height) => lathe(m, [[x - 0.001, size], [x + height * 0.75, size], [x + height, size * 0.78], [x + height, 0]], 6, { facet: true, at: [r * Math.cos(a), r * Math.sin(a)], phase: a });

function fasteners(m, g) {
  const n = g.rear ? 40 : 35, r = (g.barrelR + g.ringR) / 2 + 0.0005;
  for (let i = 0; i < n; i++) bolt(m, g.ringX, r, (i + 0.5) / n * TAU, 0.0066, 0.0075);
  for (let i = 0; i < SPOKES; i++) bolt(m, g.hubX + 0.004, 0.0575, (i + 0.5) / SPOKES * TAU, 0.0055, 0.007);
  const a = TAU * 0.6, rv = g.barrelR - 0.0045; // tyre valve
  lathe(m, [[g.ringX, 0.0034], [g.ringX + 0.018, 0.0034], [g.ringX + 0.018, 0.0044], [g.ringX + 0.026, 0.0044], [g.ringX + 0.027, 0]], 8, { at: [rv * Math.cos(a), rv * Math.sin(a)] });
}

function centreLock(m, g, far) {
  const x = g.hubX - 0.002;
  if (far) { lathe(m, [[x, 0.036], [x + 0.034, 0.034], [x + 0.038, 0.02], [x + 0.038, 0]], 6, { facet: true }); return; }
  lathe(m, [[x, 0.044], [x + 0.006, 0.044], [x + 0.010, 0.0385], [x + 0.010, 0.030]], 36);
  lathe(m, [[x + 0.010, 0.0365], [x + 0.034, 0.0365], [x + 0.039, 0.0315], [x + 0.039, 0.0225]], 6, { facet: true });
  lathe(m, [[x + 0.039, 0.0290], [x + 0.042, 0.0275], [x + 0.042, 0.0215], [x + 0.020, 0.0205], [x + 0.020, 0]], 30);
}

function rim(g, far) {
  const lip = new Mesh(), centre = new Mesh(), nut = new Mesh(), bolts = new Mesh();
  lipAndBarrel(lip, g, far); hubAndRing(centre, g, far); centreLock(nut, g, far); if (!far) fasteners(bolts, g);
  for (let i = 0; i < SPOKES; i++) for (const side of [1, -1]) leg(centre, g, i / SPOKES * TAU, side, far);
  return [['LIP', 'metal', lip], ['CENTRE', 'rim', centre], ['NUT', 'metal', nut], ['BOLTS', 'metal', bolts]];
}

// The rim as the eye sees it at speed: round parts unchanged, spokes melted into a shallow rippled disc, bolts into a ridge.
function rimBlur(g, far) {
  const lip = new Mesh(), disc = new Mesh(), nut = new Mesh(), { ringX, ringR, barrelR, hubX, cal } = g, rMid = (barrelR + ringR) / 2;
  lipAndBarrel(lip, g, far);
  lathe(disc, far ? [[ringX, barrelR], [ringX, ringR]] : [[ringX, barrelR], [ringX, rMid + 0.007], [ringX + 0.004, rMid + 0.003], [ringX + 0.004, rMid - 0.003], [ringX, rMid - 0.007], [ringX, ringR]], far ? 40 : 72, { uv: (x, y, z) => discUV(y, z, 0.5 / barrelR) });
  lathe(disc, [[Math.max(hubX - 0.010, cal), 0], [Math.max(hubX - 0.010, cal), 0.05], [ringX - 0.012, barrelR]], far ? 20 : 48); // back of the disc
  const nr = far ? 2 : 8, na = far ? 40 : 100;
  const X = (r, a) => { const t = clamp((r - 0.045) / (ringR - 0.045), 0, 1); return lerp(hubX + 0.002, ringX, t ** 1.25) - 0.0035 * Math.sin(Math.PI * t) * (1 - Math.cos(2 * SPOKES * a)); };
  const id = []; for (let j = 0; j <= nr; j++) for (let s = 0; s <= na; s++) { const r = lerp(0.045, ringR, j / nr), a = s / na * TAU, e = 1e-3, dr = (X(Math.min(r + e, ringR), a) - X(r - e, a)) / (2 * e), da = (X(r, a + e) - X(r, a - e)) / (2 * e * r), y = Math.cos(a), z = Math.sin(a); id.push(disc.vert([X(r, a), r * y, r * z], unit([1, -dr * y + da * z, -dr * z - da * y]), discUV(r * y, r * z, 0.5 / barrelR))); }
  for (let j = 0; j < nr; j++) for (let s = 0; s < na; s++) { const q = j * (na + 1) + s; disc.quad(id[q], id[q + 1], id[q + na + 2], id[q + na + 1]); }
  const x = hubX - 0.002; lathe(nut, [[x, 0.046], [x + 0.008, 0.042], [x + 0.010, 0.035], [x + 0.036, 0.034], [x + 0.042, 0.0275], [x + 0.042, 0.0215], [x + 0.020, 0.0205], [x + 0.020, 0]], far ? 10 : 36);
  return [['LIP', 'metal', lip], ['DISC', 'rim', disc], ['NUT', 'metal', nut]];
}

// ---- tyres ------------------------------------------------------------------------------------------------------
// Half profile measured outwards along the rubber: crown, rounded shoulder, then a sidewall that leans out to a wider rim.
function tyreShape(w) {
  const R = w.radius, h = w.width / 2, F = w.rimRadius, c = 0.755 * h, e = 0.885 * h, drop = 0.36 * (R - F), crown = 0.003, len = c + (e - c + drop) * 0.80;
  const point = s => { const a = Math.abs(s), k = Math.sign(s) || 1; if (a <= c) return { x: s, r: R - crown * (a / c) ** 2 }; const f = (a - c) / (len - c) * Math.PI / 2; return { x: k * (c + (e - c) * Math.sin(f)), r: R - crown - drop * (1 - Math.cos(f)) }; };
  const at = s => { const p = point(s), d = 1e-4, a = point(s - d), b = point(s + d), n = unit([-(b.r - a.r), b.x - a.x]); return { ...p, n }; };
  const wall0 = [e, R - crown - drop], wall1 = [h - 0.006, F + 0.013]; // lean of the stretched sidewall
  const wall = (t, out = 0) => { const n = unit([wall0[1] - wall1[1], wall1[0] - wall0[0]]); const bulge = 0.0025 * Math.sin(Math.PI * t) + out; return [lerp(wall0[0], wall1[0], t) + n[0] * bulge, lerp(wall0[1], wall1[1], t) + n[1] * bulge]; };
  return { R, h, F, c, len, at, wall, bead: [[h - 0.0035, F + 0.0115], [h - 0.0035, F + 0.0065], [h - 0.008, F + 0.0015], [h - 0.014, F - 0.004]] };
}

function tyre(w, rear, far, tread) {
  const g = tyreShape(w), { c, len, at, wall, bead, R } = g, side = new Mesh(), top = new Mesh(), seg = far ? 44 : 64, blocks = tread === 'blocks' && !far;
  const grooves = rear ? [[0.024, 0.0055], [0.073, 0.0065], [0.122, 0.0055]] : [[0.021, 0.005], [0.071, 0.006]], deep = 0.008;
  const run = []; // half of the tread, from the centre line outwards
  if (far) for (const s of [0, c * 0.6, c, lerp(c, len, 0.5), len]) run.push([at(s).x, at(s).r]);
  else {
    const put = (s, d = 0) => { const p = at(s); run.push([p.x - p.n[0] * d, p.r - p.n[1] * d]); };
    put(0); if (blocks) { for (const s of [0.35 * c, 0.7 * c, c]) put(s, deep); run[0][1] -= deep; }
    else for (const [s, hw] of grooves) { put(s - hw - 0.0005); put(s - hw + 0.0012, deep); put(s + hw - 0.0012, deep); put(s + hw + 0.0005); }
    for (const t of blocks ? [0.2, 0.4, 0.6] : [0, 0.2, 0.4, 0.6, 0.8]) put(lerp(c, len, t), blocks ? deep * (1 - t) : 0);
    put(len);
  }
  const plain = [0.3, 0.7, 1].map(t => wall(t)), ringed = [[0.08], [0.11, 0.0022], [0.17, 0.0022], [0.20], [0.30], [0.34, 0.0026], [0.41, 0.0026], [0.425, 0.0012], [0.45, 0.0012], [0.465, 0.0026], [0.55, 0.0026], [0.565, 0.0012], [0.59, 0.0012], [0.605, 0.0026], [0.68, 0.0026], [0.72], [0.90], [1]].map(q => wall(...q));
  const neg = a => a.map(([x, r]) => [-x, r]).reverse(), out = [...(far ? [wall(0.5), wall(1)] : ringed), ...(far ? [bead[1], bead[3]] : bead)], inn = [...(far ? [wall(1)] : plain), ...(far ? [bead[3]] : bead)];
  const all = [...neg(inn), ...neg(run.slice(1)), ...run, ...out], first = inn.length, last = all.length - out.length - 1;
  lathe(k => k >= first && k < last ? top : side, all, seg, { crease: 40, uv: (x, y, z, a) => { const r = Math.hypot(y, z), n = Math.abs(x) >= g.at(len).x - 1e-6; return n ? discUV(y, z, 0.49 / R) : [0.5 + x, a / TAU * Math.round(TAU * R)]; } });
  if (blocks) cutBlocks(top, side, g, rear);
  return [['TREAD', 'tread', top], ['WALL', 'tyre', side]];
}

// A raised pad between rows s0..s1 and angles a0..a1 on the surface S(s) -> { x, r, n }. lean shears it into a V pattern.
function pad(m, S, s0, s1, a0, a1, lean, up, down, nt, na, uv) {
  const P = (t, u, d) => { const s = lerp(s0, s1, t), q = S(s), a = lerp(a0, a1, u) + lean * (Math.abs(s) - Math.abs(s0)), r = q.r + q.n[1] * d; return { p: [q.x + q.n[0] * d, r * Math.cos(a), r * Math.sin(a)], n: [q.n[0], q.n[1] * Math.cos(a), q.n[1] * Math.sin(a)], a }; };
  const id = []; for (let i = 0; i <= nt; i++) for (let j = 0; j <= na; j++) { const v = P(i / nt, j / na, up); id.push(m.vert(v.p, v.n, uv(v.p, v.a))); }
  for (let i = 0; i < nt; i++) for (let j = 0; j < na; j++) { const k = i * (na + 1) + j; m.quad(id[k], id[k + 1], id[k + na + 2], id[k + na + 1]); }
  const mid = P(0.5, 0.5, down).p, wallQ = (A, B) => { const f = [P(...A, up).p, P(...B, up).p, P(...B, down).p, P(...A, down).p]; m.flat(f, sub(f[0].map((v, i) => (v + f[1][i]) / 2), mid)); };
  for (let j = 0; j < na; j++) for (const t of [0, 1]) wallQ([t, j / na], [t, (j + 1) / na]);
  for (let i = 0; i < nt; i++) for (const u of [0, 1]) wallQ([i / nt, u], [(i + 1) / nt, u]);
}

function cutBlocks(top, side, g, rear) {
  const n = rear ? 36 : 32, pitch = TAU / n, deep = 0.0065, uv = (p, a) => [0.5 + p[0], a / TAU * Math.round(TAU * g.R)];
  const cols = rear ? [[0.024, 0.066, 0.86, 2.2], [0.075, 0.120, 0.84, 2.2]] : [[0.022, 0.070, 0.86, 2.4]], edge = rear ? 0.129 : 0.079;
  lathe(top, [[-0.0155, g.R - 0.0065], [-0.0145, g.at(0.0145).r], [0, g.R], [0.0145, g.at(0.0145).r], [0.0155, g.R - 0.0065]], 68, { uv: (x, y, z, a) => uv([x], a) });
  for (let i = 0; i < n; i++) for (const k of [1, -1]) {
    cols.forEach(([a, b, fill, lean], q) => { const o = (i + q * 0.45) * pitch; pad(top, g.at, k * a, k * b, o, o + pitch * fill, lean, 0, -deep, 1, 2, uv); });
    const o = (i + 0.7) * pitch; pad(top, g.at, k * edge, k * (g.len - 0.004), o, o + pitch * 0.89, 0.8, 0, -deep, 4, 2, uv);
  }
  const wall = s => { const [x, r] = g.wall(s), [x1, r1] = g.wall(s + 1e-3), n = unit([-(r1 - r), x1 - x]); return { x, r, n }; }, wuv = p => discUV(p[1], p[2], 0.49 / g.R);
  for (let i = 0; i < 60; i++) { const o = i / 60 * TAU; pad(side, wall, 0.76, 0.87, o, o + 0.05, 0.3, 0.0022, 0, 1, 1, wuv); }
}

// ---- assembly ---------------------------------------------------------------------------------------------------
const CORNERS = [['LF', 1, false], ['RF', -1, false], ['LR', 1, true], ['RR', -1, true]];
function toPart(slot, parent, dir, [label, material, m]) {
  const flip = a => a.map((v, i) => i % 3 ? v : v * dir), indices = [];
  for (let t = 0; t < m.i.length; t += 3) indices.push(...(dir > 0 ? m.i.slice(t, t + 3) : [m.i[t], m.i[t + 2], m.i[t + 1]]));
  return { name: `${slot}_${label}`, slot, parent, material, positions: flip(m.p), normals: flip(m.n), uvs: m.t.slice(), indices };
}
// Same rule as a 'patch' in tools/mesh.js: the part's own UVs, shrunk into a small square of the sheet. `look` is for previews only.
function spot(uvs, { at, size, perMetre }) {
  const range = k => { let lo = Infinity, hi = -Infinity; for (let i = k; i < uvs.length; i += 2) { lo = Math.min(lo, uvs[i]); hi = Math.max(hi, uvs[i]); } return [(lo + hi) / 2, hi - lo]; }, r = [range(0), range(1)], k = Math.min(perMetre, size / Math.max(r[0][1], r[1][1], 1e-9));
  return uvs.map((v, i) => at[i & 1] + k * (v - r[i & 1][0]));
}
const finished = (parts, finish) => finish ? parts.map(p => p.material === 'rim' ? { ...p, material: 'metal', look: 'rim', streams: { uv0: spot(p.uvs, FINISHES[finish]) } } : p) : parts;
const corners = (stance, make) => CORNERS.flatMap(([id, dir, rear]) => make(rear ? stance.rear : stance.front, rear).flatMap(([slot, list]) => list.filter(q => q[2].i.length).map(q => toPart(slot.replace('xx', id), 'wheel_' + id, dir, q))));

const build = ({ stance, detail = 'near', tread = 'grooves', brakes = 'wheel', finish = 'champagne' }) => finished(corners(stance, (w, rear) => [['WHEEL_xx', rim(rimSpec(w, rear, brakes), detail === 'far')], ['TIRE_xx', tyre(w, rear, detail === 'far', tread)]]), finish);
const buildBlur = ({ stance, detail = 'near', brakes = 'wheel', finish = 'champagne' }) => finished(corners(stance, (w, rear) => [['WHEEL_xx_BLUR', rimBlur(rimSpec(w, rear, brakes), detail === 'far')]]), finish);

// Bones in the stock order, in car space, and four bone indices and weights per vertex.
// mode 'rigid': everything follows the wheel. mode 'contact': only rubber near the ground hands over to the ground bones.
function tyreSkin(part, stance, mode = 'rigid') {
  const id = part.parent.slice(6), dir = id[0] === 'L' ? 1 : -1, w = id[1] === 'R' ? stance.rear : stance.front, X = w.centreX * dir, low = w.y - w.rimRadius, half = w.width / 2 - 0.004;
  const bones = [['CARCASS', [X, w.y, w.z]], ['RIM', [X, low, w.z]], ['ROAD', [X, 0, w.z]], ['SIDEWALL_LEFT', [X + half, low / 2, w.z]], ['SIDEWALL_RIGHT', [X - half, low / 2, w.z]]].map(([n, position]) => ({ name: `bone_TIRE_${id}_${n}`, position }));
  const indices = [], weights = [];
  for (let i = 0; i < part.positions.length; i += 3) {
    const [x, y, z] = part.positions.slice(i, i + 3), r = Math.hypot(y, z), down = mode === 'contact' ? smooth(Math.cos(48 * RAD), 1, -y / r) : 0;
    const road = smooth(lerp(w.rimRadius, w.radius, 0.45), w.radius - 0.004, r), bead = 1 - smooth(w.rimRadius + 0.004, lerp(w.rimRadius, w.radius, 0.45), r);
    indices.push(0, 1, 2, x >= 0 ? 3 : 4); weights.push(1 - down, down * bead, down * road, down * (1 - bead - road));
  }
  return { bones, indices, weights };
}

// Soft spoke fans for the blur disc. Alpha is solid at the hub and bolt ring and thins out between the spokes.
function blurTexture(size = 256, rgb = [205, 170, 90]) {
  const px = Buffer.alloc(size * size * 4);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = (i + 0.5) / size * 2 - 1, v = 1 - (j + 0.5) / size * 2, r = Math.hypot(u, v), fan = 0.5 + 0.5 * Math.cos(2 * SPOKES * Math.atan2(u, v));
    const solid = Math.max(1 - smooth(0.24, 0.42, r), smooth(0.84, 0.90, r)), a = r > 1 ? 1 : Math.max(solid, 0.34 + 0.30 * fan * fan), lit = 0.72 + 0.28 * Math.max(solid, fan);
    rgb.forEach((c, k) => { px[(j * size + i) * 4 + k] = c * lit; }); px[(j * size + i) * 4 + 3] = 255 * a;
  }
  return px;
}
module.exports = { build, buildBlur, tyreSkin, blurTexture };
