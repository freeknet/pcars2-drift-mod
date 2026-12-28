// Draws the DeLorean's paint sheet: bare brushed steel all over, each panel a little different, silver paint on the nose and tail pieces, dirt in the panel gaps, light dust low down. About 25 s.
//   node kit/delorean/paint/make.js                    all of it, into this folder
//   node kit/delorean/paint/make.js --out <folder>     into another folder
//   more: --flat (PNG only, no game files)
// Writes sheet.png (for looking and for preview.js --sheet), and three game pictures that share the layout of ../sheet.json:
//   drift_delorean_paint.dds        4096  colour
//   drift_delorean_paint_spec.dds   2048  mirror colour, sharpness of the mirror in alpha
//   drift_delorean_paint_metal.dds  1024  black = bare metal, white = paint (the game's "fresnel" picture)
// The dressing (paint on top of the steel) is not in here: if there is a dressing.js next to this file, its draw(sheet) runs last. See `Sheet` below.
'use strict';
const fs = require('fs'), path = require('path'), { VIEWS, SIZE: N, PX } = require('../shape/sheet.js'), BOXES = require('../sheet.json').boxes, { L } = require('../shape/lines.js'), { M } = require('../shape/more.js'), A = require('../shape/arches.js').ARCH, F = require('../shape/surface.js');
// How a skin looks. d colour, s mirror colour, g sharpness (0 to 255), metal 0 = bare metal, 255 = paint, grain = how much of the brushing shows.
// The steel numbers are those of the game's own bare metal bodies, see REFERENCE.md. All of them still have to be judged in the game.
const LOOK = {
  steel: { d: [66, 67, 68], s: [191, 191, 192], g: 66, metal: 0, grain: 1 },
  fascia: { d: [80, 81, 83], s: [176, 177, 179], g: 92, metal: 105, grain: 0 },      // silver paint on plastic: no grain on any photo. Half paint, half metal, because it has metal flakes in it
  teal: { d: [20, 100, 101], s: [245, 245, 245], g: 235, metal: 255, grain: 0 }, cream: { d: [214, 200, 166], s: [245, 245, 245], g: 235, metal: 255, grain: 0 },
  copper: { d: [104, 52, 32], s: [226, 146, 108], g: 170, metal: 0, grain: 0.3 }, chrome: { d: [40, 41, 42], s: [235, 236, 238], g: 250, metal: 0, grain: 0 },
};
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (a, b) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 16, 1911520717); return ((h ^ h >>> 15) >>> 0) / 2147483648 - 1; };

// Which way back from a pixel to the car: [first, second] coordinate in metres, as named in AXES.
const AXES = { left: ['z', 'y'], right: ['z', 'y'], top: ['x', 'z'], front: ['x', 'y'], rear: ['x', 'y'] };
const FIELD = { left: [0, 0, 3080, 875], right: [0, 875, 3080, 875], top: [0, 1750, 3080, 1365], front: [0, 3115, 1365, 875], rear: [1365, 3115, 1365, 875] };
const BACK = { left: (x, y) => [x / PX - 2.2, 1.25 - y / PX], right: (x, y) => [2.2 - x / PX, 1.25 - (y - 875) / PX], top: (x, y) => [(y - 1750) / PX - 0.975, x / PX - 2.2], front: (x, y) => [x / PX - 0.975, 1.25 - (y - 3115) / PX], rear: (x, y) => [0.975 - (x - 1365) / PX, 1.25 - (y - 3115) / PX] };

// The sheet while it is drawn. Colours are kept as seen without the grain; the grain comes on top at the very end, where `grain` says so.
class Sheet {
  constructor() { this.d = new Uint8ClampedArray(N * N * 3); this.s = new Uint8ClampedArray(N * N * 3); this.g = new Uint8ClampedArray(N * N); this.metal = new Uint8ClampedArray(N * N); this.grain = new Float32Array(N * N); this.LOOK = LOOK; }
  // Puts a look on one pixel, a = 0 to 1.
  put(x, y, look, a = 1) { if (a <= 0) return; const i = y * N + x; for (let k = 0; k < 3; k++) { this.d[3 * i + k] += (look.d[k] - this.d[3 * i + k]) * a; this.s[3 * i + k] += (look.s[k] - this.s[3 * i + k]) * a; } this.g[i] += (look.g - this.g[i]) * a; this.metal[i] += (look.metal - this.metal[i]) * a; this.grain[i] += (look.grain - this.grain[i]) * a; }
  // Asks how(a, b) for every pixel of a view. a, b: metres in the axes of AXES. It answers null or [look, how much from 0 to 1].
  view(name, how) { const [X, Y, w, h] = FIELD[name]; for (let y = Y; y < Y + h; y++) for (let x = X; x < X + w; x++) { const q = how(...BACK[name](x + 0.5, y + 0.5)); if (q) this.put(x, y, ...q); } }
  // The same for a free box of sheet.json, 16 pixels past its edge. a, b: metres from its upper left corner.
  box(name, how) { const [X, Y, w, h] = BOXES[name].box; for (let y = Math.max(0, Y - 14); y < Math.min(N, Y + h + 14); y++) for (let x = Math.max(0, X - 14); x < Math.min(N, X + w + 14); x++) { const q = how(clamp(x + 0.5 - X, 0, w) / PX, clamp(y + 0.5 - Y, 0, h) / PX); if (q) this.put(x, y, ...q); } }
}

// ---- which places are nose or tail piece -------------------------------------------------------------------------------------------
const table = (points, a, b) => { const p = points.map(q => [q[a], q[b]]).sort((u, v) => u[0] - v[0]); return v => { if (v <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (v <= p[i][0]) return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * (v - p[i - 1][0]) / Math.max(1e-6, p[i][0] - p[i - 1][0]); return p.at(-1)[1]; }; };
const upper = (l, y) => l.filter(q => q[1] >= y), noseSide = table(M.noseSeam.filter(q => q[0] > 0.76), 1, 2), tailSide = table(M.tailSeam.filter(q => q[0] > 0.655), 1, 2);
const noseTop = table([...L.bonnetNose, ...upper(L.noseSeam, 0.66)], 0, 2), tailTop = table([...L.deck, ...L.tailSeam.filter(q => q[1] > 0.895)], 0, 2);

function base(sheet) {
  sheet.d.fill(0); const line = 1 / PX, step = d => clamp(0.5 + d / line); // a border one pixel wide
  for (let i = 0; i < N * N; i++) sheet.put(i % N, i / N | 0, LOOK.steel);
  for (const v of ['left', 'right']) sheet.view(v, (z, y) => { const k = Math.max(step(noseSide(y) - z), step(z - tailSide(y))); return k > 0 ? [LOOK.fascia, k] : null; });
  sheet.view('top', (x, z) => { const a = Math.abs(x), k = Math.max(step(noseTop(a) - z), step(z - tailTop(a))); return k > 0 ? [LOOK.fascia, k] : null; });
  for (const v of ['front', 'rear']) sheet.view(v, () => [LOOK.fascia, 1]);
  for (const [name, look] of [['plainFascia', 'fascia'], ['plainTeal', 'teal'], ['plainCream', 'cream'], ['plainCopper', 'copper'], ['scoop', 'teal'], ['stripes', 'cream']]) sheet.box(name, () => [LOOK[look], 1]);
}
// Every steel panel was brushed on its own, so no two are quite the same grey. Numbers: how bright, compared with the fender. The right side has its own set.
const TONE = { fender: [1, 0.985], door: [1.035, 1.02], quarter: [0.965, 0.98], bonnet: [1.02, 1.02], roof: [0.975, 0.975], flap: [0.985, 0.985] };
const doorA = table(L.doorFront.filter(q => q[1] < 0.80), 1, 2), doorB = table(L.doorRear.filter(q => q[1] > 0.30 && q[1] < 1.08), 1, 2), bonnetX = table(L.bonnetSide, 2, 0), roofX = table(L.roofSide, 2, 0), roofZ = table([...L.roofRear], 0, 2), jointX = table(L.roofJoint, 2, 0);
function tones(sheet) {
  const mul = (i, k) => { for (let j = 0; j < 3; j++) { sheet.d[3 * i + j] *= k; sheet.s[3 * i + j] *= k; } };
  const paintOver = (view, of) => { const [X, Y, w, h] = FIELD[view]; for (let y = Y; y < Y + h; y++) for (let x = X; x < X + w; x++) { const i = y * N + x; if (sheet.grain[i] < 0.5) continue; const k = of(...BACK[view](x + 0.5, y + 0.5)); if (k !== 1) mul(i, k); } };
  for (const [n, view] of ['left', 'right'].entries()) paintOver(view, (z, y) => TONE[z < doorA(y) ? 'fender' : z < doorB(y) ? 'door' : 'quarter'][n]);
  const inFlap = (x, z) => x > 0.345 && x < 0.485 && z > -0.970 && z < -0.797;
  paintOver('top', (x, z) => { const a = Math.abs(x), n = x < 0 ? 1 : 0; return z < -0.72 && a < bonnetX(z) ? (inFlap(x, z) ? TONE.flap[0] : TONE.bonnet[0]) : z < -0.60 ? TONE.fender[n] : z < 0.035 || z < roofZ(a) && a > roofX(z) ? TONE.door[n] : z < 0.92 && a < (z < 0.70 ? roofX(z) : jointX(z)) ? TONE.roof[0] : TONE.quarter[n]; });
}
// Light road dust low on the sides: strongest at the lower edge and behind the wheels, thrown up in an uneven cloud, with a few pale runs from rain.
const DUST = [112, 107, 99];
function dust(sheet) {
  const cloud = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), h = (p, q) => hash(p + s * 131, q + s * 977); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
  const behind = (z, y, [cz, cy]) => { const dz = z - cz, r = Math.hypot(dz, y - cy); return dz < 0.15 ? 0 : soft(0.95, 0.36, r) * soft(0.15, 0.32, dz); };
  const lay = (i, a) => { a = clamp(a, 0, 0.30); if (a < 0.004) return; for (let k = 0; k < 3; k++) { sheet.d[3 * i + k] += (DUST[k] - sheet.d[3 * i + k]) * a; sheet.s[3 * i + k] *= 1 - 0.75 * a; } sheet.g[i] *= 1 - 0.55 * a; };
  for (const [n, view] of ['left', 'right'].entries()) { const [X, Y, w, h] = FIELD[view]; for (let y = Y; y < Y + h; y++) for (let x = X; x < X + w; x++) { const [z, q] = BACK[view](x + 0.5, y + 0.5); if (q > 0.80) continue;
    const c = 0.5 + 0.16 * cloud(z * 6, q * 8, 1 + n) + 0.12 * cloud(z * 31, q * 37, 3 + n) + 0.22 * cloud(z * 260, q * 260, 5 + n), run = 0.05 * soft(0.55, 0.95, cloud(z * 85, q * 2.5, 7 + n)) * soft(0.60, 0.40, q); lay(y * N + x, (0.15 * soft(0.56, 0.28, q) ** 1.6 + 0.15 * (behind(z, q, A.front.at) + behind(z, q, A.rear.at)) * soft(0.74, 0.34, q) ** 1.4) * (0.55 + 0.9 * c) - run); } }
  for (const view of ['front', 'rear']) { const [X, Y, w, h] = FIELD[view]; for (let y = Y; y < Y + h; y++) for (let x = X; x < X + w; x++) { const [a, q] = BACK[view](x + 0.5, y + 0.5); if (q > 0.62) continue; const c = 0.5 + 0.16 * cloud(a * 7, q * 9, 11) + 0.24 * cloud(a * 240, q * 240, 13); lay(y * N + x, 0.15 * soft(0.60, 0.32, q) * (0.55 + 0.9 * c)); } }
}
// Dirt and shade in the panel gaps: a soft dark line beside every joint, on each view that sees it.
function seams(sheet) {
  const FROM = { left: [1, 0, 0], right: [-1, 0, 0], top: [0, 1, 0], front: [0, 0, -1], rear: [0, 0, 1] }, dark = new Float32Array(N * N), R = 9;
  const lines = [...Object.entries(L).filter(([n]) => /^(bonnet|cowl|door(?!Window)|roof|sill)/.test(n)).map(q => q[1]), M.noseSeam, M.tailSeam, M.flap];
  for (const l of lines) for (const m of l === M.flap ? [1] : [1, -1]) for (let i = 1; i < l.length; i++) for (let k = 0; k < 4; k++) {
    const p = [0, 1, 2].map(j => l[i - 1][j] + (l[i][j] - l[i - 1][j]) * k / 4), q = [p[0] * m, p[1], p[2]], n = F.normal(...q);
    for (const [v, f] of Object.entries(FROM)) { if (n[0] * f[0] + n[1] * f[1] + n[2] * f[2] < 0.3) continue; const [X, Y] = VIEWS[v](...q); for (let y = Math.max(0, Math.floor(Y - R)); y <= Math.min(N - 1, Y + R); y++) for (let x = Math.max(0, Math.floor(X - R)); x <= Math.min(N - 1, X + R); x++) { const d = Math.hypot(x + 0.5 - X, y + 0.5 - Y), a = 0.30 * soft(3.2, 1.2, d) + 0.10 * soft(R, 2, d); if (a > dark[y * N + x]) dark[y * N + x] = a; } }
  }
  for (let i = 0; i < N * N; i++) if (dark[i]) { const a = 1 - dark[i]; for (let k = 0; k < 3; k++) { sheet.d[3 * i + k] *= a; sheet.s[3 * i + k] *= a; } }
}
// The brushing: scratches along the car, that is along x on every view of this sheet. Each line of pixels has its own strength, which slowly changes on
// its way, and there are single longer and brighter scratches. A slow cloud makes the large faces a little uneven, as on the photos.
function brush(sheet) {
  const smooth = (x, s, y) => { const i = Math.floor(x), t = x - i, k = t * t * (3 - 2 * t); return hash(i + s, y) * (1 - k) + hash(i + 1 + s, y) * k; };
  for (let y = 0; y < N; y++) { const shift = hash(y, 77) * 40, wide = y / 3 | 0; for (let x = 0; x < N; x++) {
    const i = y * N + x, g = sheet.grain[i]; if (g < 0.01) continue; const u = x + shift;
    const v = 0.50 * smooth(u / 46, 0, y) + 0.32 * smooth(u / 210, 900, y) + 0.30 * smooth(u / 380, 1800, wide), c = 0.5 * smooth(x / 420, 2700, y / 60 | 0) * (1 - (y / 60 % 1)) + 0.5 * smooth(x / 420, 2700, (y / 60 | 0) + 1) * (y / 60 % 1), a = 1 + g * (0.085 * v + 0.045 * c), b = 1 + g * (0.065 * v + 0.045 * c);
    for (let k = 0; k < 3; k++) { sheet.d[3 * i + k] *= a; sheet.s[3 * i + k] *= b; } sheet.g[i] *= 1 + g * 0.10 * c; } }
}
function make({ log = () => {} } = {}) {
  const sheet = new Sheet(); base(sheet); log('steel and silver'); tones(sheet); seams(sheet); log('panels and gaps'); dust(sheet); log('dust');
  const more = path.join(__dirname, 'dressing.js'); if (fs.existsSync(more)) { require(more).draw(sheet); log('dressing'); }
  brush(sheet); log('brushing'); return sheet;
}
module.exports = { make, Sheet, LOOK, AXES };
if (require.main === module) {
  const has = n => process.argv.includes('--' + n), at = process.argv.indexOf('--out'), out = at < 0 ? __dirname : path.resolve(process.argv[at + 1]), t0 = Date.now(), log = s => console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s  ${s}`);
  const { png } = require('../../../tools/render.js'), { dds, half } = require('../../../tools/livery.js'), im = make({ log }), rgba = (rgb, a) => { const d = Buffer.alloc(N * N * 4); for (let i = 0; i < N * N; i++) { d[4 * i] = rgb[3 * i]; d[4 * i + 1] = rgb[3 * i + 1]; d[4 * i + 2] = rgb[3 * i + 2]; d[4 * i + 3] = a ? a[i] : 255; } return { w: N, h: N, d }; };
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'sheet.png'), png(N, N, Buffer.from(im.d.buffer))); log('sheet.png');
  if (!has('flat')) {
    fs.writeFileSync(path.join(out, 'drift_delorean_paint.dds'), dds(rgba(im.d), { mips: 13 })); log('colour');
    fs.writeFileSync(path.join(out, 'drift_delorean_paint_spec.dds'), dds(half(rgba(im.s, im.g), false), { mips: 12, dxt5: true, light: false })); log('shine');
    const grey = Buffer.alloc(N * N * 4, 255); for (let i = 0; i < N * N; i++) grey.fill(im.metal[i], 4 * i, 4 * i + 3); fs.writeFileSync(path.join(out, 'drift_delorean_paint_metal.dds'), dds(half(half({ w: N, h: N, d: grey }, false), false), { mips: 11, light: false })); log('metal');
  }
}
