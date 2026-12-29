// Baked sky shade for our own bodies, as stock cars carry it in their vertex colour: grey, bright where a point sees much sky, dark in hollows.
//   const { shade } = require('../shade.js');
//   parts = shade(parts, options)        one call on ALL parts of one detail level. Gives new parts with `streams.colour`, changes nothing else
// options, all of them optional:
//   centre: id => [x, y, z]              wheel centres. Needed as soon as parts sit on wheels, because their points are counted from there
//   hung: { at, tilt }                   where the steering wheel hangs (parts with the node STEERINGWHEEL): they are drawn flat round their own axle
//   blockers: [parts]                    more things that stand in the light but get no shade themselves
//   skin: [parts]                        the same, but only their outer side blocks: the stock body under a kit. Edges that reach a few
//                                        millimetres under it would turn black otherwise, and the seam would get a dark rim
//   full, ground, room, least            brightness of a point that sees the whole sky (250), share of light from the ground (0.2), share that
//                                        still comes from inside walls (0.07: closed stock cabins stand at 15 to 30, not at 0), darkest value (8)
//   indoor, inner: p => true, 80         parts of the cabin, and the light they get at least [game: without it bone dials were black by day]
//   note: function                       gets one line with numbers and time
//
// The rule was measured on the stock MX-5, GT86, 288 GTO and F40 LM, from normals and colours alone: an open face has
//   full * ((1 + ny) / 2 + ground * (1 - ny) / 2)        ny = how far its normal points up
// that is 250 on top, 150 on a door and 50 below. Whatever stands in the way takes its share off, and the ground under a car is dark itself.
// The rays have the same directions for every point. Rays by chance would make a big smooth door look spotted, and two parts that meet
// would get different values at the same place. So the result is also the same in every build.
'use strict';
const START = 0.003, STEP = 0.002; // metres above the surface where rays begin, and how far they move into their own face
const HIDDEN = 0.5; // a point that gets less than this share of its light may lie under a neighbour while its faces show
const SHOWS = 3e-5; // twice the area in square metres: about 4 by 4 mm. Nobody sees the shade of a smaller face, so it gets no rays of its own

// Directions spread evenly over the upper half (side 1) or the lower half (side -1) of a ball.
const fan = (n, side) => Array.from({ length: n }, (_, i) => { const y = (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [r * Math.cos(a), side * y, r * Math.sin(a)]; });
const UP = fan(128, 1), DOWN = fan(40, -1); // the ground counts only a fifth, so fewer rays do

const isClear = p => /^glass$/.test(p.colour || p.material); // clear windows let the light into the cabin. Black glass does not
const isLamp = p => p.material === 'glow' || !!p.lamp && p.lamp !== 'none'; // a lit lamp must not be dimmed. The lamps of the F40 LM and the GTO's tail lamps stand near white as well
const onWheel = p => /^wheel_/.test(p.parent || '');

function placed(p, { centre, hung }) { // the part where it really stands in the car
  const move = (a, g) => { const o = new Float64Array(a.length); for (let i = 0; i < a.length; i += 3) { const q = g([a[i], a[i + 1], a[i + 2]]); o[i] = q[0]; o[i + 1] = q[1]; o[i + 2] = q[2]; } return o; };
  if (hung && p.node === 'STEERINGWHEEL') {
    const c = Math.cos(hung.tilt * Math.PI / 180), s = Math.sin(hung.tilt * Math.PI / 180), lean = ([x, y, z]) => [x, y * c - z * s, y * s + z * c];
    return { positions: move(p.positions, q => lean(q).map((v, k) => v + hung.at[k])), normals: move(p.normals, lean), indices: p.indices };
  }
  if (!onWheel(p)) return p;
  if (!centre) throw new Error(`${p.name} sits on a wheel, so shade() needs the wheel centres`);
  const c = centre(p.parent.slice(6)); return { positions: move(p.positions, q => [q[0] + c[0], q[1] + c[1], q[2] + c[2]]), normals: p.normals, indices: p.indices };
}

// What stands in the light: blocked(o, d, k) says whether anything is in the way from o in direction d. `solid` blocks from both sides, `skin`
// only from outside. k numbers the direction: the triangle that stood in the way of the last point mostly stands in the way of the next one too,
// so it is asked first. A tree of boxes of its own instead of the one in f40/wheel-material/trace.js: its lists have their full size from the
// start, and they are checked. In the other one a single number got lost once, in a way we could not repeat, and the build ran without end.
function wall(solid, skin) {
  const list = [...solid, ...skin], n = list.reduce((m, p) => m + p.indices.length / 3, 0); if (!n) return () => false;
  const S = new Float32Array(9 * n), outer = new Uint8Array(n), order = Uint32Array.from({ length: n }, (_, i) => i), lo = new Float32Array(3 * n), hi = new Float32Array(3 * n), mid = new Float32Array(3 * n); let w = 0;
  list.forEach((p, j) => { for (let t = 0; t < p.indices.length; t += 3) { outer[w / 9] = j < solid.length ? 0 : 1; for (let e = 0; e < 3; e++) for (let a = 0; a < 3; a++) S[w++] = p.positions[3 * p.indices[t + e] + a]; } });
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) { const x = S[9 * i + a], y = S[9 * i + 3 + a], z = S[9 * i + 6 + a]; lo[3 * i + a] = Math.min(x, y, z); hi[3 * i + a] = Math.max(x, y, z); mid[3 * i + a] = (lo[3 * i + a] + hi[3 * i + a]) / 2; }

  // Six numbers per box. LINK: first child (or first triangle), then the number of triangles, 0 for a box with children. Cut where the boxes get smallest.
  const BOX = new Float32Array(12 * n), LINK = new Uint32Array(4 * n), CUTS = 12; let used = 1, deep = 0;
  const empty = () => [9e9, 9e9, 9e9, -9e9, -9e9, -9e9], grow = (b, i) => { for (let a = 0; a < 3; a++) { if (lo[3 * i + a] < b[a]) b[a] = lo[3 * i + a]; if (hi[3 * i + a] > b[3 + a]) b[3 + a] = hi[3 * i + a]; } }, join = (b, c) => { for (let a = 0; a < 3; a++) { if (c[a] < b[a]) b[a] = c[a]; if (c[3 + a] > b[3 + a]) b[3 + a] = c[3 + a]; } };
  const area = b => { const x = b[3] - b[0], y = b[4] - b[1], z = b[5] - b[2]; return x < 0 ? 0 : x * y + y * z + z * x; };
  const make = (at, first, end, level) => {
    const b = empty(), c = empty(), m = end - first; for (let i = first; i < end; i++) { const q = 3 * order[i]; grow(b, order[i]); for (let a = 0; a < 3; a++) { c[a] = Math.min(c[a], mid[q + a]); c[3 + a] = Math.max(c[3 + a], mid[q + a]); } }
    for (let a = 0; a < 6; a++) BOX[6 * at + a] = b[a]; deep = Math.max(deep, level); let best = m * area(b), axis = -1, cut = 0;
    if (m > 4) for (let a = 0; a < 3; a++) {
      const wide = c[3 + a] - c[a]; if (wide < 1e-9) continue; const bins = Array.from({ length: CUTS }, empty), count = new Uint32Array(CUTS), right = new Float64Array(CUTS);
      for (let i = first; i < end; i++) { const j = Math.min(CUTS - 1, Math.floor((mid[3 * order[i] + a] - c[a]) / wide * CUTS)); count[j]++; grow(bins[j], order[i]); }
      let r = empty(), k = 0; for (let j = CUTS - 1; j > 0; j--) { join(r, bins[j]); k += count[j]; right[j] = k * area(r); }
      r = empty(); k = 0; for (let j = 0; j < CUTS - 1; j++) { join(r, bins[j]); k += count[j]; const cost = k * area(r) + right[j + 1] + area(b); if (k && k < m && cost < best) { best = cost; axis = a; cut = c[a] + (j + 1) / CUTS * wide; } }
    }
    if (axis < 0) { LINK[2 * at] = first; LINK[2 * at + 1] = m; return; }
    let i = first, j = end - 1; while (i <= j) if (mid[3 * order[i] + axis] < cut) i++; else { const q = order[i]; order[i] = order[j]; order[j--] = q; } if (i === first || i === end) i = (first + end) >> 1;
    const child = used; used += 2; LINK[2 * at] = child; make(child, first, i, level + 1); make(child + 1, i, end, level + 1);
  };
  make(0, 0, n, 1);
  let next = 0, whole = true; const walk = at => { const f = LINK[2 * at], m = LINK[2 * at + 1]; if (m) { whole &&= f === next; next += m; return; } if (f <= at || f + 1 >= used) { whole = false; return; } walk(f); walk(f + 1); }; walk(0); // every triangle once, no way back up
  if (!whole || next !== n) throw new Error('shade: the search tree is broken, build again');

  const T = new Float32Array(9 * n), stack = new Int32Array(deep + 2), last = new Int32Array(UP.length + DOWN.length).fill(-1);
  for (let i = 0; i < n; i++) { const q = 9 * order[i]; for (let a = 0; a < 3; a++) { T[9 * i + a] = S[q + a]; T[9 * i + 3 + a] = S[q + 3 + a] - S[q + a]; T[9 * i + 6 + a] = S[q + 6 + a] - S[q + a]; } }
  const hit = (i, ox, oy, oz, dx, dy, dz) => {
    const q = 9 * i, ax = T[q + 3], ay = T[q + 4], az = T[q + 5], bx = T[q + 6], by = T[q + 7], bz = T[q + 8], px = dy * bz - dz * by, py = dz * bx - dx * bz, pz = dx * by - dy * bx, det = ax * px + ay * py + az * pz;
    if (det < 1e-14 && (det > -1e-14 || outer[order[i]])) return false; // det is above 0 when the ray meets the outer side
    const f = 1 / det, sx = ox - T[q], sy = oy - T[q + 1], sz = oz - T[q + 2], u = (sx * px + sy * py + sz * pz) * f; if (u < 0 || u > 1) return false;
    const cx = sy * az - sz * ay, cy = sz * ax - sx * az, cz = sx * ay - sy * ax, v = (dx * cx + dy * cy + dz * cz) * f; return v >= 0 && u + v <= 1 && (bx * cx + by * cy + bz * cz) * f > 0;
  };
  const enter = (at, ox, oy, oz, ix, iy, iz) => { const b = 6 * at, x0 = (BOX[b] - ox) * ix, x1 = (BOX[b + 3] - ox) * ix, y0 = (BOX[b + 1] - oy) * iy, y1 = (BOX[b + 4] - oy) * iy, z0 = (BOX[b + 2] - oz) * iz, z1 = (BOX[b + 5] - oz) * iz, near = Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), 0); return near <= Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)) ? near : -1; };
  return (o, d, k) => {
    const ox = o[0], oy = o[1], oz = o[2], dx = d[0] || 1e-12, dy = d[1] || 1e-12, dz = d[2] || 1e-12; if (last[k] >= 0 && hit(last[k], ox, oy, oz, dx, dy, dz)) return true;
    const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let top = 1; stack[0] = 0;
    while (top) {
      const at = stack[--top], first = LINK[2 * at], m = LINK[2 * at + 1];
      if (m) { for (let i = first; i < first + m; i++) if (hit(i, ox, oy, oz, dx, dy, dz)) { last[k] = i; return true; } continue; }
      const a = enter(first, ox, oy, oz, ix, iy, iz), b = enter(first + 1, ox, oy, oz, ix, iy, iz); if (a >= 0 && b >= 0) { stack[top++] = a < b ? first + 1 : first; stack[top++] = a < b ? first : first + 1; } else if (a >= 0) stack[top++] = first; else if (b >= 0) stack[top++] = first + 1;
    }
    return false;
  };
}

// How much sky the road sees round the car, on a net of 10 cm. Under the car it is dark, and that dark is what the floor and the sills get back.
function road(blocked) {
  const S = 0.1, X = 25, Z = 40, w = 2 * X + 1, h = 2 * Z + 1, g = new Float32Array(w * h), o = [0, 0.001, 0]; let all = 0; for (const d of UP) all += d[1];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { o[0] = (i - X) * S; o[2] = (j - Z) * S; let open = 0; for (let k = 0; k < UP.length; k++) if (!blocked(o, UP[k], k)) open += UP[k][1]; g[j * w + i] = open / all; }
  return (x, z) => { const a = x / S + X, b = z / S + Z; if (a < 0 || b < 0 || a >= w - 1 || b >= h - 1) return 1; const i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * w + i; return (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + w] * (1 - u) + g[k + w + 1] * u) * v; };
}

function shade(parts, { blockers = [], skin = [], full = 250, ground = 0.2, room = 0.07, least = 8, indoor = () => false, inner = 80, note, ...where } = {}) {
  const t0 = Date.now(), spun = p => /_BLUR$/.test(p.slot || p.node || ''); // the blurred wheel stands at the same place as the sharp one
  const real = parts.map(p => placed(p, where)), solid = parts.map((p, i) => isClear(p) || spun(p) ? null : real[i]).filter(Boolean);
  const blocked = wall([...solid, ...blockers.filter(p => !isClear(p)).map(p => placed(p, where))], skin.map(p => placed(p, where))), light = road(blocked);
  const wanted = parts.map(p => !(isClear(p) || isLamp(p) || onWheel(p)));

  // Points at the same place with the same normal share one value, also across parts. So a cut in the picture or between two parts does not show.
  const ids = new Map(), spots = [], faces = [], home = parts.map((p, k) => {
    if (!wanted[k]) return null; const { positions: P, normals: N, indices: I } = real[k], n = P.length / 3, at = new Uint32Array(n);
    for (let i = 0; i < n; i++) {
      const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2], l = Math.hypot(N[3 * i], N[3 * i + 1], N[3 * i + 2]) || 1, a = N[3 * i] / l, b = N[3 * i + 1] / l, c = N[3 * i + 2] / l;
      const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)},${Math.round(a * 50)},${Math.round(b * 50)},${Math.round(c * 50)}`; let s = ids.get(key);
      if (s === undefined) { ids.set(key, s = spots.length); spots.push({ x, y, z, a, b, c, u: 0, v: 0, w: 0, faces: [] }); } at[i] = s;
    }
    // The way from each point into the middle of its faces. In a corner the ray would otherwise start inside the wall next to it.
    for (let t = 0; t < I.length; t += 3) { const [i, j, m] = [I[t], I[t + 1], I[t + 2]], g = k => P[3 * j + k] - P[3 * i + k], h = k => P[3 * m + k] - P[3 * i + k], size = Math.hypot(g(1) * h(2) - g(2) * h(1), g(2) * h(0) - g(0) * h(2), g(0) * h(1) - g(1) * h(0)); if (size > SHOWS) { for (const q of [i, j, m]) spots[at[q]].faces.push(faces.length); faces.push({ size, at: [at[i], at[j], at[m]], value: -1 }); } }
    for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const i = I[t + e], j = I[t + (e + 1) % 3], m = I[t + (e + 2) % 3], s = spots[at[i]]; s.u += P[3 * j] + P[3 * m] - 2 * P[3 * i]; s.v += P[3 * j + 1] + P[3 * m + 1] - 2 * P[3 * i + 1]; s.w += P[3 * j + 2] + P[3 * m + 2] - 2 * P[3 * i + 2]; }
    return at;
  });

  // The light at one place with one normal, as a share of full. Afterwards `seen` holds how much of it was free.
  const o = [0, 0, 0]; let rays = 0, seen = 0;
  const lit = (x, y, z, a, b, c) => {
    o[0] = x + a * START; o[1] = y + b * START; o[2] = z + c * START;
    const share = (fanned, k, bright) => { let all = 0, open = 0; for (const d of fanned) { const n = k++, w = a * d[0] + b * d[1] + c * d[2]; if (w <= 0) continue; all += w; rays++; if (!blocked(o, d, n)) open += bright ? w * bright(d) : w; } return all ? open / all : 0; };
    const sky = (1 + b) / 2 * share(UP, 0), back = b < 0.95 && o[1] > 0 ? ground * (1 - b) / 2 * share(DOWN, UP.length, d => light(o[0] - d[0] * o[1] / d[1], o[2] - d[2] * o[1] / d[1])) : 0, most = (1 + b) / 2 + ground * (1 - b) / 2;
    seen = most > 0 ? (sky + back) / most : 0; /* a face straight down over black ground gets no light from outside */ return sky + back + room * (1 - seen);
  };
  const middle = f => { // the light in the middle of a face, asked only once
    if (f.value >= 0) return f.value; const q = f.at.map(i => spots[i]), m = k => (q[0][k] + q[1][k] + q[2][k]) / 3, a = m('a'), b = m('b'), c = m('c'), l = Math.hypot(a, b, c) || 1; return f.value = lit(m('x'), m('y'), m('z'), a / l, b / l, c / l);
  };
  const value = spots.map(s => {
    const l = Math.hypot(s.u, s.v, s.w), move = l > 0 ? Math.min(STEP, l / 12) / l : 0; // a twelfth: never out of a tiny face
    let v = lit(s.x + s.u * move, s.y + s.v * move, s.z + s.w * move, s.a, s.b, s.c);
    if (seen < HIDDEN && s.faces.length) { // without this, dark teeth run from covered corners over the open part of the face
      const big = s.faces.map(i => faces[i]).sort((p, q) => q.size - p.size).slice(0, 3); let sum = 0, all = 0; for (const f of big) { sum += f.size * middle(f); all += f.size; } v = Math.max(v, sum / all);
    }
    return Math.max(least, Math.round(full * v));
  });
  if (note) note(`shade: ${spots.length} points, ${(rays / 1e6).toFixed(1)} million rays, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  return parts.map((p, k) => { if (!wanted[k]) return p; const at = home[k], colour = new Uint8Array(4 * at.length); const dim = indoor(p) ? inner : 0; at.forEach((s, i) => { const v = Math.round(value[s] + dim * (1 - value[s] / full)); colour[4 * i] = colour[4 * i + 1] = colour[4 * i + 2] = v; colour[4 * i + 3] = 255; }); return { ...p, streams: { ...p.streams, colour } }; });
}
module.exports = { shade };
