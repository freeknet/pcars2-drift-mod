// 3D pictures of a livery: the stand-in body plus our kit, wrapped in a sheet. For looking only, nothing here is shipped as a model.
// The stand-in is our own rough shape and the panel map was read by eye, so graphics may sit a few centimetres off here and in the game.
'use strict';
const path = require('path'), sheet = require('./sheet.js'), { COLOURS } = require('../../../tools/render.js');
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

let made; const car = () => made ||= build();
function build() { // body parts in car space
  const kit = require('../build-kit.js'), stand = require('../standin.js'), wheels = p => ({ ...p, offset: kit.centre(p.parent.replace('wheel_', '')), material: /_CENTRE$/.test(p.name) ? '_gold' : p.material });
  const body = kit.body('near'), wing = body.some(p => /WING/.test(p.name)) ? [] : require('../parts/wing.js').build({ stance: kit.stance, detail: 'near' }); // build-kit.js may not know the wing yet
  return { body: stand.build(), kit: [...body, ...wing, ...kit.rolling('near').map(wheels)], colours: { ...COLOURS, ...kit.COLOURS, ...stand.COLOURS, _gold: [186, 146, 62] } };
}
// Which part, place and direction each pixel shows. shift = [x, y] moves the picture in pixels, zoom scales it.
function scan(parts, { eye, target, fov, width, height, shift = [0, 0], zoom = 1 }, ss) {
  const W = width * ss, H = height * ss, f = norm(sub(target, eye)), r = norm(cross([0, 1, 0], f)), u = cross(f, r), s = H / 2 / Math.tan(fov * Math.PI / 360) * zoom, X = W / 2 + shift[0] * ss, Y = H / 2 + shift[1] * ss;
  const depth = new Float32Array(W * H).fill(Infinity), id = new Int16Array(W * H).fill(-1), pos = new Float32Array(W * H * 3), nrm = new Float32Array(W * H * 3), own = new Float32Array(W * H * 2).fill(-1); // own: place on the sheet, for kit parts that carry one
  parts.forEach((p, pi) => {
    const o = p.offset || [0, 0, 0], n = p.positions.length / 3, P = new Float64Array(n * 3), Q = new Float64Array(n * 3);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) P[3 * i + k] = p.positions[3 * i + k] + o[k]; const d = [P[3 * i] - eye[0], P[3 * i + 1] - eye[1], P[3 * i + 2] - eye[2]], z = dot(d, f); Q[3 * i] = X + dot(d, r) / z * s; Q[3 * i + 1] = Y - dot(d, u) / z * s; Q[3 * i + 2] = z; }
    for (let t = 0; t < p.indices.length; t += 3) {
      const a = 3 * p.indices[t], b = 3 * p.indices[t + 1], c = 3 * p.indices[t + 2], ax = Q[a], ay = Q[a + 1], bx = Q[b], by = Q[b + 1], cx = Q[c], cy = Q[c + 1], za = Q[a + 2], zb = Q[b + 2], zc = Q[c + 2];
      if (za < .05 || zb < .05 || zc < .05) continue; const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(area) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + .5, py = y + .5, w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area, w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area, w2 = 1 - w0 - w1; if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = 1 / (w0 / za + w1 / zb + w2 / zc), i = y * W + x; if (z >= depth[i]) continue; depth[i] = z; id[i] = pi; const k0 = w0 / za * z, k1 = w1 / zb * z, k2 = w2 / zc * z;
        for (let k = 0; k < 3; k++) { pos[3 * i + k] = k0 * P[a + k] + k1 * P[b + k] + k2 * P[c + k]; nrm[3 * i + k] = k0 * p.normals[a + k] + k1 * p.normals[b + k] + k2 * p.normals[c + k]; }
        if (p.sheet) for (let k = 0; k < 2; k++) own[2 * i + k] = k0 * p.sheet[a / 3 * 2 + k] + k1 * p.sheet[b / 3 * 2 + k] + k2 * p.sheet[c / 3 * 2 + k]; else own[2 * i] = -1;
      }
    }
  });
  return { W, H, id, pos, nrm, own, depth, eye, ray: i => [0, 1, 2].map(k => f[k] + r[k] * (i % W + .5 - X) / s - u[k] * ((i / W | 0) + .5 - Y) / s) };
}
const L1 = norm([.5, .9, -.45]), L2 = norm([-.7, .3, .6]);
// How bright the floor is at x, z: the car's shadow along L1 and the darkness under it, both blurred.
function floor(parts) {
  const S = .03, NX = 280, NZ = 360, mask = () => new Float32Array(NX * NZ), sun = mask(), under = mask(), at = (x, z) => [x / S + NX / 2, z / S + NZ / 2];
  const cast = (m, dx, dz, T) => {
    const [a, b, c] = T.map(([x, y, z]) => at(x - dx * y, z - dz * y)), A = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), lo = i => Math.max(0, Math.floor(Math.min(a[i], b[i], c[i]))), hi = (i, n) => Math.min(n - 1, Math.max(a[i], b[i], c[i]));
    for (let v = lo(1); v <= hi(1, NZ); v++) for (let u = lo(0); u <= hi(0, NX); u++) { const x = u + .5, y = v + .5, e = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / A, g = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / A; if (e >= 0 && g >= 0 && e + g <= 1) m[v * NX + u] = 1; }
  };
  for (const { positions: p, indices: q, offset: o = [0, 0, 0] } of parts) for (let t = 0; t < q.length; t += 3) { const T = [0, 1, 2].map(k => [0, 1, 2].map(j => p[3 * q[t + k] + j] + o[j])); cast(sun, L1[0] / L1[1], L1[2] / L1[1], T); if (T[0][1] < .4) cast(under, 0, 0, T); }
  const blur = (m, r, n) => { for (let k = 0; k < 2 * n; k++) { const o = mask(), d = k % 2 ? NX : 1; for (let i = 0; i < m.length; i++) { let s = 0; for (let j = -r; j <= r; j++) s += m[i + j * d] || 0; o[i] = s / (2 * r + 1); } m = o; } return m; }, a = blur(sun, 3, 2), b = blur(under, 4, 2);
  return (x, z) => { const [u, v] = at(x, z).map(q => q - .5), U = Math.floor(u), V = Math.floor(v); if (U < 0 || V < 0 || U >= NX - 1 || V >= NZ - 1) return 1; const mix = m => { const f = u - U, g = v - V, i = V * NX + U; return (m[i] * (1 - f) + m[i + 1] * f) * (1 - g) + (m[i + NX] * (1 - f) + m[i + NX + 1] * f) * g; }; return (1 - .45 * mix(a)) * (1 - .6 * mix(b)); };
}
// A scene is scanned once and can then be painted with any sheet.
function scene(view, { ss = 2, ground = true, kit = true } = {}) {
  const c = car(), parts = [...c.body, ...(kit ? c.kit : [])];
  const pts = []; for (const p of c.body) if (/paint|cover|glass|trim/.test(p.material)) for (let i = 0; i < p.positions.length; i += 3) { const [x, y, z] = p.positions.slice(i, i + 3); if (!(Math.abs(x) > .68 && y > .76 && z > -.55 && z < -.36) && !(Math.abs(x) > .6 && y > .83 && z > 1.45)) pts.push([x, y, z]); } // without mirrors and wing posts, which would stretch the girth
  const g = scan(parts, view, ss), find = sheet.finder(pts), uv = new Float32Array(g.W * g.H * 2).fill(-1), mat = parts.map(p => p.material), [a, b, x1, y1] = sheet.KIT_SQUARE, plain = [(a + x1) / 2, (b + y1) / 2], BASE = [-2, -2];
  // On the sheet the headlight bucket lies where the stand-in still has bonnet. In the game that spot shows only in the bucket.
  const mid = [0, 1].map(k => sheet.HEADLIGHT.reduce((s, p) => s + p[k], 0) / sheet.HEADLIGHT.length), lamp = sheet.HEADLIGHT.map(p => p.map((v, k) => mid[k] + (v - mid[k]) * 1.06)); // a little larger, or its edge shows
  const bucket = ([x, y]) => { x = x > sheet.MID ? sheet.SIZE - x : x; let s = false; lamp.forEach((p, i) => { const q = lamp[(i + 1) % lamp.length]; if ((p[1] > y) !== (q[1] > y) && x < (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]) + p[0]) s = !s; }); return s; };
  for (let i = 0; i < g.W * g.H; i++) {
    if (g.id[i] < 0) continue; const m = mat[g.id[i]], own = g.id[i] < c.body.length;
    const at = [g.pos[3 * i], g.pos[3 * i + 1], g.pos[3 * i + 2]], way = norm([g.nrm[3 * i], g.nrm[3 * i + 1], g.nrm[3 * i + 2]]);
    if (own && m === 'paint_body') { const p = find(at, way); uv.set(bucket(p) ? BASE : p, 2 * i); }
    else if (!own && m === 'paint') uv.set(g.own[2 * i] < 0 ? plain : [g.own[2 * i], g.own[2 * i + 1]], 2 * i);
    else if (own && m === 'inside') uv.set(at[2] < 0 ? [660, 280] : find(at, [0, 0, 1]), 2 * i); // the bucket under the headlight cover; at the tail the walls of the sunk light panel
    else if (own && m === 'trim' && at[1] > .95 && at[2] < .3) uv.set(find(at, [0, 1, 0]), 2 * i); // strip across the windscreen
  }
  return { ...g, uv, mat, view, ss, colours: c.colours, floor: ground && floor(parts) };
}
// Returns { w, h, d } with RGBA bytes. Without `ground` the background is see-through.
function paint(s, im) {
  const { W, H, ss } = s, w = W / ss, h = H / ss, col = new Float32Array(W * H * 4), fine = im.w / sheet.SIZE; // fine: a sheet drawn larger than the plain one
  for (let i = 0; i < W * H; i++) {
    const m = s.id[i] < 0 ? null : s.mat[s.id[i]];
    if (!m) { // sky, and a plain floor that fades into it
      if (!s.floor) continue; const d = norm(s.ray(i)), sky = [203 - 30 * d[1], 208 - 26 * d[1], 216 - 20 * d[1]]; let c = sky;
      if (d[1] < 0) { const t = -s.eye[1] / d[1], x = s.eye[0] + d[0] * t, z = s.eye[2] + d[2] * t, far = Math.min(1, Math.max(0, (Math.hypot(x, z) - 3) / 16)), k = s.floor(x, z); c = [158, 161, 166].map((v, q) => v * k + (sky[q] - v * k) * far * (2 - far)); }
      col.set([...c, 255], 4 * i); continue;
    }
    let c = m === 'gap' ? im.base.colour.map(v => v * .3) : s.colours[m] || [255, 0, 255], gloss = /tyre|tread|well|inside/.test(m) ? 0 : 200, metal = 0; // metal: 1 where open metallic paint shows
    if (s.uv[2 * i] >= 0) { const j = Math.min(im.h - 1, Math.max(0, s.uv[2 * i + 1] * fine | 0)) * im.w + Math.min(im.w - 1, Math.max(0, s.uv[2 * i] * fine | 0)); c = [im.rgb[3 * j], im.rgb[3 * j + 1], im.rgb[3 * j + 2]]; gloss = im.gloss[j]; if (im.sticker) metal = 1 - im.sticker[j]; } else if (s.uv[2 * i] < -1) { c = im.base.colour; gloss = im.base.gloss; if (im.sticker) metal = 1; }
    const V = norm([s.eye[0] - s.pos[3 * i], s.eye[1] - s.pos[3 * i + 1], s.eye[2] - s.pos[3 * i + 2]]); let N = norm([s.nrm[3 * i], s.nrm[3 * i + 1], s.nrm[3 * i + 2]]); const front = dot(N, V) >= 0; if (!front) N = [-N[0], -N[1], -N[2]];
    const half = norm([L1[0] + V[0], L1[1] + V[1], L1[2] + V[2]]), k = gloss / 255, dif = .36 + .66 * Math.max(0, dot(N, L1)) + .22 * Math.max(0, dot(N, L2));
    const sky = k * 46 * Math.max(0, N[1]) * (1 - Math.max(0, dot(N, V))) ** 2, sp = gloss ? (12 + 90 * k) * Math.max(0, dot(N, half)) ** (4 + 40 * k) : 0;
    const glow = metal && .8 * metal * Math.max(0, dot(N, half)) ** (im.metal.power / 2); // a guess at what the game makes of metallicColour: a wide glow round the highlight
    for (let q = 0; q < 3; q++) col[4 * i + q] = Math.min(255, c[q] * dif * (front ? 1 : .55) + sp + sky + (glow && glow * im.metal.colour[q])); col[4 * i + 3] = 255;
  }
  const d = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = [0, 0, 0, 0]; for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) { const q = 4 * ((y * ss + j) * W + x * ss + i); if (col[q + 3]) for (let k = 0; k < 4; k++) v[k] += col[q + k]; } const n = v[3] / 255; for (let k = 0; k < 3; k++) d[4 * (y * w + x) + k] = n ? v[k] / n : 0; d[4 * (y * w + x) + 3] = v[3] / ss / ss; }
  return { w, h, d };
}
const VIEWS = {
  front34: { eye: [4.35, 1.75, -5.4], target: [.05, .5, -.2], fov: 27, width: 1400, height: 800 },
  rear34: { eye: [4.2, 1.9, 5.7], target: [.05, .62, .3], fov: 27, width: 1400, height: 800 },
  side: { eye: [10, .95, 0], target: [0, .7, 0], fov: 17.5, width: 1400, height: 640 },
  rear: { eye: [0, 1.35, 8.6], target: [0, .72, 0], fov: 19, width: 1400, height: 800 },
  top: { eye: [.01, 9.5, -3.2], target: [0, .3, -.1], fov: 26, width: 1000, height: 1000 },
};
// Same direction as the game's own menu pictures, a little smaller because our wing is taller.
const MENU = { ...require('../standin.js').MENU_VIEW, width: 1024, height: 320, zoom: .72, shift: [0, 26] };
module.exports = { scene, paint, scan, car, VIEWS, MENU };
