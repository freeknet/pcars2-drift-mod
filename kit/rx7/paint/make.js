// Draws the RX-7's paint: the 4096 sheet and its gloss sheet. About a minute. The pictures for the menu come from menu.js.
//   node kit/rx7/paint/make.js                    all of it, into this folder
//   node kit/rx7/paint/make.js --out <folder>     into another folder
//   more: --flat (PNG only, no game files)  --half (2048 instead of 4096 for the game)  --no-body (without the real body: every view on its own)
// Writes sheet.png (for looking and for preview.js), drift_rx7_paint.dds (DXT1), drift_rx7_paint_spec.dds (DXT5, half the size).
// What is drawn: design.js. How the views meet: every pixel of the sheet asks the real body where it lies on the car. Where the body bends from one
// view into another, the drawing of the neighbour view is laid on as well, so stripes and letters run on over the edge without a cut.
'use strict';
const fs = require('fs'), path = require('path'), S = require('./sheet.js'), D = require('./design.js'), K = require('./shapes.js'), N = S.SIZE;

// ---- which neighbour drawings reach a spot of the car ------------------------------------------------------------------------------
const NAMES = Object.keys(S.VIEW), ease = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// How strongly the drawing of view v belongs on the spot p with outward direction n: 0 or 1, with a short soft edge.
// The side drawings stay on the flanks and the pillars; the drawing seen from above stays off the sills and everything below the waist.
function reach(v, p, n) {
  const f = S.VIEW[v].from, k = ease(.16, .24, n[0] * f[0] + n[1] * f[1] + n[2] * f[2]); if (!k) return 0;
  if (v === 'left' || v === 'right') return k * (p[1] > .84 ? ease(.44, .47, Math.abs(p[0])) : ease(.735, .75, Math.abs(p[0])));
  if (v === 'top') return k * ease(.5, .55, p[1]);
  return k * ease(1.72, 1.78, Math.abs(p[2])) * ease(.75, .7, p[1]);
}
// Goes over all painted triangles and gives each sheet pixel its place on the car. `beyond`: also so many pixels past the edges of each triangle.
function onSheet(parts, visit, beyond = .3) {
  for (const part of parts) {
    const { positions: P, normals: Q, uvs: U, indices: I } = part, o = part.offset || [0, 0, 0];
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [I[t], I[t + 1], I[t + 2]], X = [a, b, c].map(i => U[2 * i] * N), Y = [a, b, c].map(i => U[2 * i + 1] * N), area = (X[1] - X[0]) * (Y[2] - Y[0]) - (Y[1] - Y[0]) * (X[2] - X[0]); if (Math.abs(area) < 1e-6) continue;
      const v = S.viewAt((X[0] + X[1] + X[2]) / 3, (Y[0] + Y[1] + Y[2]) / 3); if (!v) continue;
      const spot = S.VIEW[v].at([0, 1, 2].map(k => P[3 * a + k] + o[k])); if (Math.hypot(spot[0] - X[0], spot[1] - Y[0]) > 3) continue; // a loose piece that borrows its paint from another place
      const x0 = Math.max(0, Math.floor(Math.min(...X) - .5 - beyond)), x1 = Math.min(N - 1, Math.ceil(Math.max(...X) - .5 + beyond)), y0 = Math.max(0, Math.floor(Math.min(...Y) - .5 - beyond)), y1 = Math.min(N - 1, Math.ceil(Math.max(...Y) - .5 + beyond));
      const [e0, e1, e2] = [[1, 2], [2, 0], [0, 1]].map(([i, j]) => -beyond * Math.hypot(X[j] - X[i], Y[j] - Y[i]) / Math.abs(area)); // how far past each edge
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const w0 = ((X[1] - x - .5) * (Y[2] - y - .5) - (Y[1] - y - .5) * (X[2] - x - .5)) / area, w1 = ((X[2] - x - .5) * (Y[0] - y - .5) - (Y[2] - y - .5) * (X[0] - x - .5)) / area, w2 = 1 - w0 - w1; if (w0 < e0 || w1 < e1 || w2 < e2) continue;
        const mix = (A, k) => w0 * A[3 * a + k] + w1 * A[3 * b + k] + w2 * A[3 * c + k], n = [mix(Q, 0), mix(Q, 1), mix(Q, 2)], l = Math.hypot(...n) || 1; visit(y * N + x, v, [mix(P, 0) + o[0], mix(P, 1) + o[1], mix(P, 2) + o[2]], n.map(q => q / l));
      }
    }
  }
}
// What each view can see: the outermost surface at every fourth pixel. A place behind another one gets nothing from that view.
function outermost(parts) {
  const Q = N / 4, far = Object.fromEntries(NAMES.map(v => [v, new Float32Array(Q * Q).fill(-9)]));
  for (const { positions: P, indices: I } of parts) for (let t = 0; t < I.length; t += 3) {
    const T = [0, 1, 2].map(k => P.slice(3 * I[t + k], 3 * I[t + k] + 3));
    for (const v of NAMES) {
      const { at, from: f } = S.VIEW[v], [a, b, c] = T.map(p => at(p).map(q => q / 4)), d = T.map(p => p[0] * f[0] + p[1] * f[1] + p[2] * f[2]), area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(area) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(Q - 1, Math.ceil(Math.max(a[0], b[0], c[0]))), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(Q - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const w0 = ((b[0] - x - .5) * (c[1] - y - .5) - (b[1] - y - .5) * (c[0] - x - .5)) / area, w1 = ((c[0] - x - .5) * (a[1] - y - .5) - (c[1] - y - .5) * (a[0] - x - .5)) / area, w2 = 1 - w0 - w1; if (w0 < 0 || w1 < 0 || w2 < 0) continue; const z = w0 * d[0] + w1 * d[1] + w2 * d[2], i = y * Q + x; if (z > far[v][i]) far[v][i] = z; }
    }
  }
  return (v, p) => { const f = S.VIEW[v].from, [x, y] = S.VIEW[v].at(p); return p[0] * f[0] + p[1] * f[1] + p[2] * f[2] > far[v][Math.floor(y / 4) * Q + Math.floor(x / 4)] - .025; };
}
function pick(over, [x, y]) { // soft reading between four pixels: colour, strength, gloss
  x -= .5; y -= .5; const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y; if (X < 0 || Y < 0 || X >= N - 1 || Y >= N - 1) return null; let a = 0, g = 0; const c = [0, 0, 0];
  for (const [i, j, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) { const q = (Y + j) * N + X + i, k = over.a[q] / 255 * w; if (!k) continue; a += k; g += over.gloss[q] * k; for (let m = 0; m < 3; m++) c[m] += over.rgb[3 * q + m] * k; }
  return a > .004 ? { a, c: c.map(v => v / a), g: g / a } : null;
}

// ---- shade, dirt and edge light -------------------------------------------------------------------------------------------------------
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, noise = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return (hash(a, b) * (1 - s) + hash(a + 1, b) * s) * (1 - t) + (hash(a, b + 1) * (1 - s) + hash(a + 1, b + 1) * s) * t; };
const cloud = (x, y) => noise(x, y) * .55 + noise(x * 2.1, y * 2.1) * .3 + noise(x * 4.3, y * 4.3) * .15;
// Dust low down and behind the wheels: how much of the dust colour covers the paint (0 to about 0.3). z and y in metres.
function dust(z, y) {
  const low = ease(.34, .08, y) * .2, wheel = [-1.2125, 1.2125].reduce((s, w) => { const d = z - w - .33; return s + ease(.5, .05, Math.abs(d) * (d < 0 ? 4 : 1)) * ease(.42, .12, y) * .2; }, 0);
  return (low + wheel) * (.35 + 1.1 * cloud(z * 9, y * 34));
}

// The gaps between the panels: a soft dark line with a fine light one below it, along the lines of ../shape/lines.js. The gaps themselves are real,
// this is the dirt and shade that sits in them.
function seams(im) {
  const { L } = require('../shape/lines.js'), F = require('../shape/surface.js'), both = D.layer(N);
  for (const [name, line] of Object.entries(L)) if (/^(bonnet|lid|cowl|door|bumper(?!Foot)|tailSeam|skirtSeam|pillarSeam)/.test(name)) for (const side of [1, -1]) for (const v of NAMES) {
    const f = S.VIEW[v].from, { box } = S.VIEW[v]; let run = []; const draw = () => { if (run.length > 3) for (const [off, w, colour, alpha] of [[0, 14, [28, 46, 6], .1], [0, 5, [18, 30, 6], .34], [4.2, 2, [236, 250, 190], .28]]) D.fill(both, K.same(K.blade(run.map(([x, y]) => [x, y + off, w]), { step: 6 })), colour, { alpha, clip: box }); run = []; };
    for (const q of line) { const p = [q[0] * side, q[1], q[2]], n = F.normal(...p); if (n[0] * f[0] + n[1] * f[1] + n[2] * f[2] > .3) run.push(S.VIEW[v].at(p)); else draw(); } draw();
  }
  for (let i = 0; i < N * N; i++) if (both.a[i]) { const a = both.a[i] / 255; for (let k = 0; k < 3; k++) im.rgb[3 * i + k] += (both.rgb[3 * i + k] - im.rgb[3 * i + k]) * a; }
}

function make({ body = true, log = () => {} } = {}) {
  const { over, base } = D.draw(); log('drawn');
  const rgb = new Uint8ClampedArray(N * N * 3), gloss = new Uint8ClampedArray(N * N), done = new Uint8Array(N * N);
  const put = (i, layers) => { let c = base.colour, g = base.gloss; for (const [q, k] of layers) { if (!q) continue; const a = q.a * k; c = c.map((v, m) => v + (q.c[m] - v) * a); g += (q.g - g) * a; } for (let k = 0; k < 3; k++) rgb[3 * i + k] = c[k]; gloss[i] = g; };
  for (let i = 0; i < N * N; i++) { const a = over.a[i] / 255; for (let k = 0; k < 3; k++) rgb[3 * i + k] = base.colour[k] + (over.rgb[3 * i + k] - base.colour[k]) * a; gloss[i] = base.gloss + (over.gloss[i] - base.gloss) * a; }
  // Only the body itself: mirrors, wing ends and lids borrow their paint from the views as it is drawn there.
  const parts = body ? require('../parts/body.js').build({ stance: require('../stance.json'), detail: 'near' }).filter(p => p.material === 'paint' && p.uvs && p.uvs.length) : []; if (body && !parts.length) throw new Error('no painted parts in kit/rx7/parts/body.js (use --no-body)');
  const seen = outermost(parts), spot = (i, v, p, n) => {
    done[i] = 1; const others = NAMES.filter(w => w !== v).map(w => [w, reach(w, p, n)]).filter(([w, k]) => k > 0 && seen(w, p)); if (!others.length) return;
    const own = { a: over.a[i] / 255, c: [over.rgb[3 * i], over.rgb[3 * i + 1], over.rgb[3 * i + 2]], g: over.gloss[i] }, more = others.map(([w, k]) => [pick(over, S.VIEW[w].at(p)), k]).filter(([q]) => q); if (more.length) put(i, [...more, [own, 1]]);
  };
  // Folded edges and inner walls share their pixels with the surface above them. The outermost one decides.
  const near = new Float32Array(N * N).fill(-9), depth = (v, p) => { const f = S.VIEW[v].from; return p[0] * f[0] + p[1] * f[1] + p[2] * f[2]; }; onSheet(parts, (i, v, p) => { const d = depth(v, p); if (d > near[i]) near[i] = d; });
  onSheet(parts, (i, v, p, n) => { if (depth(v, p) > near[i] - .0015) spot(i, v, p, n); }); log(`${parts.length} painted parts laid on the sheet, ${(done.reduce((s, v) => s + v, 0) / N / N * 100).toFixed(1)} % of it in use`);
  // The same a little past the edges, so that small mip levels do not pick up something else there.
  for (const far of [4, 14]) { const before = done.slice(); onSheet(parts, (i, v, p, n) => { if (before[i]) return; const d = depth(v, p); if (d < near[i]) return; near[i] = d; spot(i, v, p, n); }, far); }
  if (body && fs.existsSync(path.join(__dirname, '../shape/lines.js'))) seams({ rgb });
  // Low down: a little darker towards the ground, then dust on top of paint and stickers. Dust also takes the shine away. Only on the four upright views.
  for (const v of ['left', 'right', 'front', 'rear']) { const [x0, y0, x1] = S.VIEW[v].box, yFrom = y0 + Math.round((1.25 - .5) * S.SCALE);
    for (let y = yFrom; y < y0 + 875; y++) for (let x = x0; x < x1; x++) { const up = 1.25 - (y - y0 + .5) / S.SCALE, z = v === 'left' ? (x + .5) / S.SCALE - 2.2 : v === 'right' ? 2.2 - (x + .5) / S.SCALE : 9 + x / S.SCALE, k = dust(z, up), dark = 1 - .1 * ease(.5, .1, up), i = y * N + x; [118, 108, 84].forEach((d, m) => { rgb[3 * i + m] = (rgb[3 * i + m] + (d - rgb[3 * i + m]) * k) * dark; }); gloss[i] *= 1 - 1.1 * k; } }
  return { rgb, gloss, parts };
}

// ---- files ------------------------------------------------------------------------------------------------------------------------------
const rgba = ({ rgb, gloss }, spec) => { const d = Buffer.alloc(N * N * 4); for (let i = 0; i < N * N; i++) { if (spec) { d.fill(Math.round(208 + 47 * (gloss[i] - 15) / 240), 4 * i, 4 * i + 3); d[4 * i + 3] = gloss[i]; } else { d[4 * i] = rgb[3 * i]; d[4 * i + 1] = rgb[3 * i + 1]; d[4 * i + 2] = rgb[3 * i + 2]; d[4 * i + 3] = 255; } } return { w: N, h: N, d }; };
module.exports = { make, onSheet, reach, rgba };
if (require.main === module) {
  const has = n => process.argv.includes('--' + n), at = process.argv.indexOf('--out'), out = at < 0 ? __dirname : path.resolve(process.argv[at + 1]), t0 = Date.now(), log = s => console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s  ${s}`);
  const { png } = require('../../../tools/render.js'), { dds, half } = require('../../../tools/livery.js'), im = make({ body: !has('no-body'), log }); fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'sheet.png'), png(N, N, Buffer.from(im.rgb.buffer))); log('sheet.png');
  if (!has('flat')) { fs.writeFileSync(path.join(out, 'drift_rx7_paint.dds'), has('half') ? dds(half(rgba(im)), { mips: 12 }) : dds(rgba(im), { mips: 13 })); log('drift_rx7_paint.dds'); fs.writeFileSync(path.join(out, 'drift_rx7_paint_spec.dds'), dds(half(rgba(im, true), false), { mips: 12, dxt5: true, light: false })); log('drift_rx7_paint_spec.dds'); }
}
