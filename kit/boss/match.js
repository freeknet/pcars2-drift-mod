// Compares the car with the pictures of the real one, seen by the same cameras (camera.json):
//   node --no-warnings kit/boss/match.js [--view photo,front34,rear34] [--full] [--out <folder>]    render, picture and both laid over each other
//   ... --lines     only the curves of body.js drawn over the picture (1 s, good while a shape is being looked for)
//   ... --edge      our outline drawn on the picture, and in numbers how far the outline of the car is from the points traced in it (outline.json)
// Pictures lie in build/boss-ref and never go into git. ffmpeg must be there, it opens them.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { png } = require('../../tools/render');
const S = require('../delorean/textures/shapes');
const root = path.resolve(__dirname, '../..'), REF = path.join(root, 'build', 'boss-ref');
const cameras = JSON.parse(fs.readFileSync(path.join(__dirname, 'camera.json'), 'utf8'));

function photo(c) {
  const px = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(REF, c.picture), '-vf', `scale=${c.width}:${c.height}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 28 });
  return { w: c.width, h: c.height, rgb: px };
}
// The same camera as in kit/delorean/studio.js.
function lens(c) {
  const f = S.unit(S.sub(c.target, c.eye)); let r = S.unit(S.cross([0, 1, 0], f)), u = S.cross(f, r); const a = Math.cos(c.roll || 0), b = Math.sin(c.roll || 0), R = r;
  r = r.map((v, i) => v * a + u[i] * b); u = u.map((v, i) => v * a - R[i] * b);
  const F = c.width / 2 / Math.tan(c.angle * Math.PI / 360);
  return p => { const d = S.sub(p, c.eye), z = S.dot(d, f); return [c.width / 2 + F * S.dot(d, r) / z, c.height / 2 - F * S.dot(d, u) / z, z]; };
}
function draw(im, see, points, colour, closed = false) {
  const q = points.map(see); if (closed) q.push(q[0]);
  for (let i = 1; i < q.length; i++) {
    const [a, b] = [q[i - 1], q[i]], n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))) || 1; if (!(a[2] > .1 && b[2] > .1) || n > 4000) continue;
    for (let k = 0; k <= n; k++) { const x = Math.round(a[0] + (b[0] - a[0]) * k / n), y = Math.round(a[1] + (b[1] - a[1]) * k / n); if (x >= 0 && y >= 0 && x < im.w && y < im.h) colour.forEach((v, j) => { im.rgb[3 * (y * im.w + x) + j] = v; }); }
  }
}
// All big curves of the body, for one side of the car.
function curves(side) {
  const B = require('./body'), L = B.lines, r = (n, from, to, f) => S.range(n, i => f(from + (to - from) * i / (n - 1))), out = [], put = (c, ...l) => l.forEach(p => out.push([p.map(q => [q[0] * side, q[1], q[2]]), c]));
  const red = [255, 40, 40], yellow = [255, 230, 0], blue = [60, 200, 255], pink = [255, 90, 255], white = [255, 255, 255];
  put(yellow, r(80, -1.95, 2.3, L.crease), r(40, 0, .84, L.edge), r(60, -2.25, -.624, L.bonnetGap), r(60, -.47, .62, L.belt), r(30, .30, .885, L.doorFront), r(30, .30, .885, L.doorRear), r(60, -.9, .8, L.sill), r(20, .293, .293, y => [0, 0, 0]).slice(0, 0),
    r(20, .42, .664, L.seam), r(20, .541, .845, x => [x, B.top(L.seamTop(x)[2], x), L.seamTop(x)[2]]), r(20, 0, .64, x => [x, B.hood(L.bonnetRear(x), x), L.bonnetRear(x)]));
  put(blue, L.window.map(([z, y]) => B.house(z, B.houseT(z, y))), L.post.map(([z, y]) => B.house(z, B.houseT(z, y))), r(20, 0, 1, L.glassFoot), r(20, 0, 1, L.glassTop), r(20, 0, 1, L.glassSide));
  put(blue, r(20, 0, .556, x => [x, B.roof(L.rearGlass.top(x), x), L.rearGlass.top(x)]), r(20, 1.032, 1.8, z => [.556, B.roof(z, .556), z]), r(10, 0, .556, x => [x, B.roof(1.8, x), 1.8]));
  put(white, r(80, -.18, 2.3, z => [0, B.roof(z, 0), z]), r(30, .55, 2.3, z => B.high(z, 4)), r(40, 0, .643, x => [x, B.roof(L.roofFront(x), x), L.roofFront(x)]));
  put(red, L.lip.front, L.lip.rear); put(pink, L.hump.front, L.hump.rear, L.ventEdge, ...[.25, .5, .75].flatMap(v => ['front', 'rear'].map(e => r(60, 0, 1, s => B.arch(e, s, v)))));
  put(red, r(40, 0, 1, L.chinTop), r(40, 0, 1, L.chinCrease), r(40, 0, 1, L.chinLow));
  for (const k of [-1, 1]) put(white, r(40, 0, 9, s => { const b = L.bumper(s); return [b.at[0], b.at[1] + k * b.half, b.at[2]]; }), r(40, 0, 7, s => { const b = L.rearBumper(s); return [b.at[0], b.at[1] + k * b.half, b.at[2]]; }));
  for (const v of [0, 1]) put(blue, r(30, 0, 5, u => B.cap(u, v)));
  put(blue, r(20, 0, .8, x => [x, .785, B.tailZ(x, .785)]), r(20, 0, .8, x => [x, .545, B.tailZ(x, .545)]), r(20, .36, .88, y => [B.onSkin(B.TAIL, y)[0], y, B.TAIL]));
  put(red, L.bonnetPanel.map(([x, , z]) => [x, B.hood(z, x), z]));
  put(red, ...['front', 'rear'].map(e => { const w = B.stance[e]; return S.range(61, i => [w.centreX + w.width / 2, w.y + w.radius * Math.sin(i / 60 * S.TAU), w.z + w.radius * Math.cos(i / 60 * S.TAU)]); }));
  return out;
}

// Pieces of the car with the front wheels turned as in the picture. They turn about an axle that stands ARM further in, as in build.js, so a
// turned wheel also moves to and fro. The photo shows that: its front wheel stands 5 cm further forward than one that only turns.
const ARM = .117;
function steered(c, degrees) {
  const a = degrees * Math.PI / 180, C = Math.cos(a), N = Math.sin(a), move = (l, d) => { for (let i = 0; i < l.length; i += 3) { const x = l[i] + d, z = l[i + 2]; l[i] = x * C + z * N - d; l[i + 2] = z * C - x * N; } return l; };
  const real = c.builder.pieces.bind(c.builder);
  return { ...c, builder: { ...c.builder, centre: c.builder.centre.bind(c.builder), modules: c.builder.modules.bind(c.builder), pieces: (...q) => real(...q).map(p => /^wheel_.F/.test(p.parent) ? { ...p, positions: move([...p.positions], p.parent[6] === 'L' ? ARM : -ARM), normals: move([...p.normals], 0) } : p) } };
}
// Which pixels the car covers, and what lies on its border.
function mask(parts, see, w, h) {
  const m = new Uint8Array(w * h);
  for (const p of parts) {
    const o = p.offset || [0, 0, 0], P = p.positions, Q = []; for (let i = 0; i < P.length; i += 3) Q.push(see([P[i] + o[0], P[i + 1] + o[1], P[i + 2] + o[2]]));
    for (let i = 0; i < p.indices.length; i += 3) {
      const [a, b, c] = [Q[p.indices[i]], Q[p.indices[i + 1]], Q[p.indices[i + 2]]], D = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(D) < 1e-9) continue;
      for (let y = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]))); y <= Math.min(h - 1, Math.max(a[1], b[1], c[1])); y++) for (let x = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]))); x <= Math.min(w - 1, Math.max(a[0], b[0], c[0])); x++) {
        const u = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / D, v = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / D; if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) m[y * w + x] = 1;
      }
    }
  }
  return m;
}
function compare(name, c, m) { // traced points of the real outline against the border of ours
  const file = path.join(__dirname, 'outline.json'); if (!fs.existsSync(file)) return;
  const all = JSON.parse(fs.readFileSync(file, 'utf8'))[name]; if (!all) return;
  const { width: w, height: h } = c, border = []; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (m[y * w + x] && !(m[y * w + x - 1] && m[y * w + x + 1] && m[(y - 1) * w + x] && m[(y + 1) * w + x])) border.push([x, y]);
  for (const [part, points] of Object.entries(all)) {
    const line = S.curve(points, 6), miss = line.map(([x, y]) => { let b = 1e9, q; for (const [X, Y] of border) { const d = (X - x) ** 2 + (Y - y) ** 2; if (d < b) { b = d; q = [X, Y]; } } const inside = m[Math.round(y) * w + Math.round(x)]; return Math.sqrt(b) * (inside ? 1 : -1); });
    const mean = miss.reduce((a, b) => a + b, 0) / miss.length; console.log(`  ${name} ${part.padEnd(14)} mean ${mean.toFixed(1)} px, worst ${miss.reduce((a, b) => Math.abs(b) > Math.abs(a) ? b : a, 0).toFixed(1)} px (plus: our car reaches too far)`);
  }
}

if (require.main === module) {
  const args = process.argv.slice(2), has = k => args.includes(k), get = (k, d) => has(k) ? args[args.indexOf(k) + 1] : d;
  const out = path.resolve(get('--out', path.join(REF, 'work', 'match'))), names = get('--view', 'photo,front34,rear34').split(','); fs.mkdirSync(out, { recursive: true });
  for (const name of names) {
    const c = cameras[name], pic = photo(c), see = lens(c);
    if (has('--lines')) {
      const im = { ...pic, rgb: Buffer.from(pic.rgb) }; for (const side of [1, -1]) if (!has('--near') || side === Math.sign(c.eye[0])) for (const [p, colour] of curves(side)) draw(im, see, p, colour);
      fs.writeFileSync(path.join(out, name + '-lines.png'), png(im.w, im.h, im.rgb)); console.log(path.relative(root, path.join(out, name + '-lines.png'))); continue;
    }
    const K = require('./build'), plain = K.car(), car = steered(plain, c.steer || 0);
    const parts = car.builder.pieces(car.builder.modules(false), 'mid').filter(p => !p.blur).map(p => ({ ...p, offset: /^wheel_/.test(p.parent) ? car.builder.centre(p.parent.slice(6)) : [0, 0, 0] })), m = mask(parts, see, c.width, c.height);
    compare(name, c, m);
    if (has('--edge')) { // our outline in red on the picture
      const { w, h } = pic, im = { w, h, rgb: Buffer.from(pic.rgb) }; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (m[y * w + x] && !(m[y * w + x - 1] && m[y * w + x + 1] && m[(y - 1) * w + x] && m[(y + 1) * w + x])) im.rgb.set([255, 30, 30], 3 * (y * w + x));
      fs.writeFileSync(path.join(out, name + '-edge.png'), png(w, h, im.rgb)); console.log(path.relative(root, path.join(out, name + '-edge.png'))); continue;
    }
    K.preview(plain, [name], { quick: !has('--full'), steer: c.steer ? -c.steer : undefined, out, detail: get('--detail', 'near'), clay: has('--clay') });
    const ours = path.join(out, name + '.png'), real = path.join(REF, c.picture), over = path.join(out, name + '-over.png');
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', ours, '-i', real, '-filter_complex', `[1]scale=${c.width}:${c.height},format=rgb24,split[p][q];[0]scale=${c.width}:${c.height},format=rgb24,split[r][s];[p][r]blend=all_mode=average[m];[q][s][m]${c.width > 1.6 * c.height ? 'v' : 'h'}stack=3`, over]);
    console.log(path.relative(root, over));
  }
}
module.exports = { lens, curves, mask, photo, draw };
