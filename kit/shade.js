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
//   note: function                       gets one line with numbers and time
//
// The rule was measured on the stock MX-5, GT86, 288 GTO and F40 LM, from normals and colours alone: an open face has
//   full * ((1 + ny) / 2 + ground * (1 - ny) / 2)        ny = how far its normal points up
// that is 250 on top, 150 on a door and 50 below. Whatever stands in the way takes its share off, and the ground under a car is dark itself.
// The rays have the same directions for every point. Rays by chance would make a big smooth door look spotted, and two parts that meet
// would get different values at the same place. So the result is also the same in every build.
'use strict';
const { tracer, soupOf } = require('./f40/wheel-material/trace.js');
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

// What stands in the light. `solid` blocks from both sides, `skin` only from outside.
function wall(solid, skin) {
  const a = solid.length ? tracer(soupOf(solid)) : null, soup = soupOf(skin), b = skin.length ? tracer(soup) : null, q = [0, 0, 0];
  const front = (t, d) => { const s = 9 * t, e = k => soup[s + 3 + k] - soup[s + k], f = k => soup[s + 6 + k] - soup[s + k]; return (e(1) * f(2) - e(2) * f(1)) * d[0] + (e(2) * f(0) - e(0) * f(2)) * d[1] + (e(0) * f(1) - e(1) * f(0)) * d[2] < 0; };
  return (o, d) => {
    if (a && a.blocked(o, d)) return true; if (!b) return false;
    q[0] = o[0]; q[1] = o[1]; q[2] = o[2];
    for (let k = 0; k < 12; k++) { const t = b.first(q, d); if (t < 0) return false; if (front(t, d)) return true; const s = b.t + 1e-4; q[0] += d[0] * s; q[1] += d[1] * s; q[2] += d[2] * s; }
    return false;
  };
}

// How much sky the road sees round the car, on a net of 10 cm. Under the car it is dark, and that dark is what the floor and the sills get back.
function road(blocked) {
  const S = 0.1, X = 25, Z = 40, w = 2 * X + 1, h = 2 * Z + 1, g = new Float32Array(w * h), o = [0, 0.001, 0]; let all = 0; for (const d of UP) all += d[1];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { o[0] = (i - X) * S; o[2] = (j - Z) * S; let open = 0; for (const d of UP) if (!blocked(o, d)) open += d[1]; g[j * w + i] = open / all; }
  return (x, z) => { const a = x / S + X, b = z / S + Z; if (a < 0 || b < 0 || a >= w - 1 || b >= h - 1) return 1; const i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * w + i; return (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + w] * (1 - u) + g[k + w + 1] * u) * v; };
}

function shade(parts, { blockers = [], skin = [], full = 250, ground = 0.2, room = 0.07, least = 8, note, ...where } = {}) {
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
    const share = (fanned, bright) => { let all = 0, open = 0; for (const d of fanned) { const w = a * d[0] + b * d[1] + c * d[2]; if (w <= 0) continue; all += w; rays++; if (!blocked(o, d)) open += bright ? w * bright(d) : w; } return all ? open / all : 0; };
    const sky = (1 + b) / 2 * share(UP), back = b < 0.95 && o[1] > 0 ? ground * (1 - b) / 2 * share(DOWN, d => light(o[0] - d[0] * o[1] / d[1], o[2] - d[2] * o[1] / d[1])) : 0, most = (1 + b) / 2 + ground * (1 - b) / 2;
    seen = (sky + back) / most; return sky + back + room * (1 - seen);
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
  return parts.map((p, k) => { if (!wanted[k]) return p; const at = home[k], colour = new Uint8Array(4 * at.length); at.forEach((s, i) => { const v = value[s]; colour[4 * i] = colour[4 * i + 1] = colour[4 * i + 2] = v; colour[4 * i + 3] = 255; }); return { ...p, streams: { ...p.streams, colour } }; });
}
module.exports = { shade };
