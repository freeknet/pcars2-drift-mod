// Sides of the Boss 427: fenders behind the seam, doors, quarters, sills, both wide arches with rolled lips and wheel houses, the vent
// behind the front wheel, the scoop behind the door, handles, mirrors, marker lamps, the floor, and the double side pipes.
// Borders: in front the seam to the nose cap and the horizontal seam at y SEAM_LOW to the cheek (nose.js), behind z = TAIL, above t 4 of
// `high` (bonnet gap, cowl, belt, foot of the sail).
// Places of scoop, handle, mirror, fins and pipes were measured by sight lines of the solved cameras, mostly in photo.jpg and front34.png,
// where two pictures agreed to 1 or 2 cm.
//   up(z, t)       the skin above the crease. It is `high` with a wider shelf at the crease and no hollow above it (see there)
//   FLARE          the two arches: smooth surfaces of their own that stand on the skin with a small sharp step
'use strict';
const { flat } = require('./panel');
module.exports = body => {
  const { S, GAP, TAIL, add, pair, round, uv, grid, along, fill, strip, section, lowSkin, hem, lowAt, high, low, creaseY, crease, lines: L, doorFrontZ, doorRearZ, seamZ, sillLow, HUMP, rib } = body;
  const { lerp, mix, clamp, unit, sub, dot, cross, range } = S;
  const half = GAP / 2, SEAM_LOW = .412, PAN = .210, // PAN: height of the floor pan, 2.5 cm under the cabin's floor
    soft = t => S.smooth(0, 1, t), X = [1, 0, 0];

  // ---- the skin above the crease ----
  // In the pictures the paint above the crease mirrors the sky for 4 or 5 cm and then stays bright: it leans in from the crease on, and is
  // nowhere hollow. `high` stands upright there. So the curve is drawn again through the same points, the first one 5 mm further in, and it
  // leaves the crease leaning by LEAN. At the seam, at the inner edge and at TAIL it is `high` itself, so the neighbours still fit.
  const LEAN = [20, 34].map(a => Math.tan(a * S.RAD)), LEAST = Math.tan(17 * S.RAD), sections = new Map();
  function across(z) {
    const key = Math.round(z * 1e7); let c = sections.get(key); if (c) return c;
    const own = soft((z + 1.99) / .03) * (1 - soft((z - 2.04) / .17)); let f = null;
    if (own > 0) {
      const C = crease(z), P = [1, 2, 3, 4].map(t => high(z, t).slice(0, 2)), e = 1e-4, q = high(z, 4 - e), dy = P[0][1] - C[1], w = soft((z + 1.985) / .24);
      // Near the nose the crease has to lean more than `high` gives it, or a dent shows behind the seam.
      const a = .0055 * w, b = dy * LEAST - (C[0] - P[0][0]), shift = (a + b + Math.hypot(a - b, .001)) / 2;
      f = section([0, 1, 2, 3, 4], [C.slice(0, 2), [P[0][0] - Math.max(0, shift), P[0][1]], P[1], P[2], P[3]], [-dy * lerp(LEAN[0], LEAN[1], w), dy], [0, 1].map(k => (P[3][k] - q[k]) / e));
    }
    if (sections.size > 60000) sections.clear();
    sections.set(key, c = { own, f }); return c;
  }
  const plainUp = (z, t) => { const c = across(z), a = high(z, t); if (!c.f) return a; const b = c.f(t); return [lerp(a[0], b[0], c.own), lerp(a[1], b[1], c.own), z]; };
  // The rear edge of the scoop stands 2 cm proud, so it catches air and hides the opening from behind; the shoulder of the quarter swells with it.
  const swell = (z, y) => z < .69 || z > 1.32 || y < .706 ? 0 : .020 * soft((z - .69) / .22) * (1 - soft((z - .95) / .37)) * soft((y - .706) / .115) * (1 - soft((y - .85) / (high(z, 4)[1] - .85)));
  // Behind the rear arch the car has no crease: the photo shows one even panel from the shoulder down. tail.js goes on
  // with the same smooth curve (IRON there).
  const UNDER = .10, ABOVE = .12, ironed = new Map();
  function iron(z, y, x) {
    const w = soft((z - 1.60) / .20), c = creaseY(z); if (w <= 0 || y <= c - UNDER || y >= c + ABOVE) return x;
    const key = Math.round(z * 1e7); let q = ironed.get(key);
    if (!q) {
      const topAt = v => { let a = 0, b = 4; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (plainUp(z, m)[1] < v) a = m; else b = m; } return plainUp(z, a)[0]; }, e = .004, y0 = c - UNDER, y1 = c + ABOVE;
      if (ironed.size > 60000) ironed.clear();
      ironed.set(key, q = [low(z, y0), topAt(y1), (low(z, y0) - low(z, y0 - e)) / e, (topAt(y1 + e) - topAt(y1)) / e]);
    }
    const h = UNDER + ABOVE, u = (y - c + UNDER) / h, v = 1 - u; return lerp(x, v * v * (1 + 2 * u) * q[0] + u * u * (3 - 2 * u) * q[1] + h * u * v * (v * q[2] - u * q[3]), w);
  }
  const up = (z, t) => { const p = plainUp(z, t); return [iron(z, p[1], p[0]) + swell(z, p[1]), p[1], z]; };
  const down = (z, y) => { const p = lowAt(z, y); return [iron(z, y, p[0]), y, z]; };
  const upT = (z, y) => { let a = 0, b = 4; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (up(z, m)[1] < y) a = m; else b = m; } return (a + b) / 2; };
  const onSkin = (z, y) => y <= creaseY(z) ? down(z, y) : up(z, upT(z, y));
  const skinOut = (z, y) => { const e = 1e-3, a = sub(onSkin(z + e, y), onSkin(z - e, y)), b = sub(onSkin(z, y + e), onSkin(z, y - e)), n = unit(cross(a, b)); return n[0] < 0 ? n.map(v => -v) : n; };
  const upSkin = (outline, g, o = {}) => fill(outline, g.zs, g.t, up, { out: [1, .6, 0], ...o });

  // ---- the arches ----
  // Running mean along a line of numbers or points; both ends stay where they are.
  const calm = (list, width) => list.map((_, i) => {
    const r = Math.min(Math.round(2.5 * width), i, list.length - 1 - i); let sum = null, all = 0;
    for (let k = -r; k <= r; k++) { const w = Math.exp(-.5 * (k / width) ** 2), v = list[i + k]; all += w; sum = Array.isArray(v) ? (sum || v.map(() => 0)).map((q, n) => q + w * v[n]) : (sum || 0) + w * v; }
    return Array.isArray(sum) ? sum.map(q => q / all) : sum / all;
  });
  const steps = (rows, v) => { if (v <= rows[0][0]) return rows[0][1]; for (let i = 1; i < rows.length; i++) if (v <= rows[i][0]) return lerp(rows[i - 1][1], rows[i][1], (v - rows[i - 1][0]) / (rows[i][0] - rows[i - 1][0])); return rows.at(-1)[1]; };
  // How far the rear edge of the front arch stands off the skin, over the height: air leaves the wheel house there.
  const STAND = [[.355, 0], [.385, .011], [.41, .021], [.45, .027], [.50, .033], [.58, .039], [.62, .044], [.652, .046], [.674, .036], [.690, .014], [.704, 0]], RETURN = .013;
  const ROLL = .0065, FLANGE = .005, FIRST = 28; // radius of the rolled lip and the flange behind it, short so the tyre passes; FIRST: see `at`
  function shape(end) {
    const src = HUMP[end], n = src.length, front = end === 'front';
    // The line on the body, a little rounder than in body.js: in the pictures it runs over the wheel in one bow. The front foot stays.
    const path = src.map(h => [h.skinB[2], h.skinB[1]]), bow = calm(path, front ? 13 : 9), S0 = path.map((p, i) => { const k = front ? soft((i - 2) / 20) : 1; return onSkin(lerp(p[0], bow[i][0], k), lerp(p[1], bow[i][1], k)); });
    const lip = calm(src.map(h => h.L), 5).map(p => [p[0] - (front ? .007 * soft((p[1] - .50) / .12) : 0), p[1], p[2]]);
    const hard = calm(src.map(h => front && h.skinB[2] > -1.35 ? soft((h.skinB[2] + 1.33) / .17) : !front && h.skinB[2] > 1.35 ? soft((h.skinB[2] - 1.36) / .24) : soft((h.sharp - .05) / .45) * (front ? 1 : 1 - .55 * soft((.62 - h.skinB[1]) / .22) * (h.skinB[2] < 1.3))), 9);
    const stand = calm(src.map(h => front && h.skinB[2] > -1.1 ? steps(STAND, h.skinB[1]) : 0), 2);
    // The edge follows the skin only roughly, or the crease of the body would run on as a ridge over the arch. It never sinks into the skin.
    const want = S0.map((p, i) => p[0] + (front ? .0035 : .003) * hard[i]), even = calm(want, 8), miss = want.map((v, i) => Math.max(0, v - even[i])), wide = miss.map((_, i) => Math.max(...miss.slice(Math.max(0, i - 7), i + 8))), over = calm(wide, 4);
    // In front it simply cuts into the fender, in a clean corner without a step.
    const edge = S0.map((p, i) => lerp(p[0], even[i] + over[i], hard[i] * (front ? soft((p[2] + 1.42) / .2) : 1)) + stand[i]);
    const r = S0.map((p, i) => { const d = [p[2] - lip[i][2], p[1] - lip[i][1]], l = Math.hypot(...d); return [d[0] / l, d[1] / l, l]; });
    // The angle at which the arch leaves the body: along the skin where it grows out of it softly, else a little steeper than the straight way to the lip.
    const skinTurn = S0.map((p, i) => { const e = .004, q = onSkin(p[2] - r[i][0] * e, p[1] - r[i][1] * e); return Math.atan((q[0] - p[0]) / e); });
    const own = calm(S0.map((p, i) => Math.atan((lip[i][0] - edge[i]) / r[i][2]) + (front ? .17 : .20)), 7);
    const turn = S0.map((p, i) => lerp(skinTurn[i], own[i], hard[i]));
    // Each rib is a curve with four guide points. The two in the middle are calmed along the arch: where its line on the body turns a corner,
    // the surface must not get a ridge that runs down to the lip.
    const step = edge.map((x, i) => x - S0[i][0] < .0006 ? 0 : x - S0[i][0]), radius = step.map((h, i) => Math.min(.005, .6 * h) * (front && i < FIRST ? soft(i / FIRST) : 1));
    const spot = (i, x, q) => [x, lip[i][1] + r[i][1] * q, lip[i][2] + r[i][0] * q], leanOf = h => (front ? .10 : .25) * (h.full / .60) ** 2;
    const reach = r.map((k, i) => k[2] - radius[i] * (1 - Math.sin(turn[i]))), G0 = S0.map((p, i) => spot(i, p[0] + step[i], reach[i]));
    const G1 = calm(S0.map((p, i) => { const run = src[i].full * .60 * reach[i]; return spot(i, G0[i][0] + run * Math.sin(turn[i]), reach[i] - run * Math.cos(turn[i])); }), 11);
    const G2 = calm(S0.map((p, i) => { const far = Math.min(src[i].full * reach[i], .15), k = leanOf(src[i]); return spot(i, lip[i][0] + far * Math.sin(k), far * Math.cos(k)); }), 13);
    const bow4 = (i, v) => { const w = 1 - v, c = [w ** 3, 3 * w * w * v, 3 * w * v * v, v ** 3]; return [0, 1, 2].map(k => c[0] * G0[i][k] + c[1] * G1[i][k] + c[2] * G2[i][k] + c[3] * lip[i][k]); };
    // A point of rib i between body (v 0) and lip (v 1). The cheek of nose.js begins with exactly the first rib of body.js, so the front arch
    // starts there and loses the small difference to its own shape over the next FIRST ribs.
    const at = (i, v) => { const p = bow4(i, v); if (!front || i >= FIRST) return p; const w = 1 - soft(i / FIRST), a = rib(src[0], v), b = bow4(0, v); return p.map((q, k) => q + w * (a[k] - b[k])); };
    const leave = S0.map((_, i) => { const d = sub(at(i, .02), at(i, 0)); return clamp(Math.atan2(d[0], -(d[1] * r[i][1] + d[2] * r[i][0])), -.2, 1.45); }), arrive = S0.map((_, i) => { const d = sub(at(i, 1), at(i, .98)); return clamp(Math.atan2(-d[0], -(d[1] * r[i][1] + d[2] * r[i][0])), -.3, .9); });
    // The light comes from the finest ribs at every level, so the coarse ones shine like the fine one.
    const light = (i, v) => {
      const e = .004, a = sub(at(Math.min(n - 1, i + 1), v), at(Math.max(0, i - 1), v)), b = sub(at(i, Math.min(1, v + e)), at(i, Math.max(0, v - e))), k = unit(cross(a, b)), q = k[0] < 0 ? k.map(c => -c) : k;
      const melt = (1 - hard[i]) * Math.max(0, 1 - v / .12) ** 2; return melt > 0 ? unit(mix(q, skinOut(S0[i][2], S0[i][1]), melt)) : q;
    };
    // One whole rib as lit points. `sheet`: from the edge over the lip to the end of its flange. `foot`: from the skin up the small step to the edge.
    const line = (i, vs, curl, bend) => {
      const R = [0, r[i][1], r[i][0]], lean = arrive[i], l = at(i, 1), along0 = unit(sub(at(Math.min(n - 1, i + 1), 1), at(Math.max(0, i - 1), 1)));
      const put = (q, x) => [l[0] + x, l[1] + R[1] * q, l[2] + R[2] * q], straight = k => { const d = dot(k, along0); return unit(k.map((c, j) => c - along0[j] * d)); };
      const sheet = vs.map(v => [...at(i, v), ...light(i, v)]);
      for (let k = 1; k <= curl; k++) { const a = lerp(lean, Math.PI / 2, k / curl); sheet.push([...put(ROLL * (Math.sin(lean) - Math.sin(a)), ROLL * (Math.cos(a) - Math.cos(lean))), ...straight([Math.cos(a), -Math.sin(a) * R[1], -Math.sin(a) * R[2]])]); }
      const q0 = ROLL * (Math.sin(lean) - 1), x0 = -ROLL * Math.cos(lean); sheet.push([...put(q0, x0 - FLANGE), ...straight([0, -R[1], -R[2]])]);
      const foot = [], N0 = light(i, 0), e0 = at(i, 0), flatLight = unit([.05, R[1], R[2]]), t = leave[i], rad = radius[i];
      for (let k = 0; k <= bend; k++) { const a = lerp(t, Math.PI / 2, k / bend), q = rad * (Math.sin(a) - Math.sin(t)); foot.push([e0[0] + rad * (Math.cos(a) - Math.cos(t)), e0[1] + R[1] * q, e0[2] + R[2] * q, ...unit(mix(N0, flatLight, k / bend))]); }
      const e1 = foot.at(-1), low = Math.max(S0[i][0] - Math.min(.004, step[i]), e1[0] - RETURN); foot.push([Math.min(low, e1[0]), e1[1], e1[2], ...flatLight]);
      return { sheet, foot };
    };
    return { n, S0, lip, edge, stand, r, at, light, line, open: i => Math.max(0, step[i] - .0045 - RETURN) };
  }
  const FLARE = { front: shape('front'), rear: shape('rear') };
  // Joins rows of lit points. Pieces without size, where a step has run out, are left away.
  function weave(rows) {
    const s = new S.Shape();
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < rows[0].length - 1; j++) {
      const q = [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]], two = S.len(sub(q[0], q[2])) <= S.len(sub(q[1], q[3])) ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]];
      for (const [a, b, c] of two) { const k = cross(sub(q[b], q[a]), sub(q[c], q[a])); if (S.len(k) < 4e-9) continue; dot(k, q[a].slice(3)) + dot(k, q[b].slice(3)) + dot(k, q[c].slice(3)) < 0 ? s.tri(q[a], q[c], q[b]) : s.tri(q[a], q[b], q[c]); }
    }
    return s;
  }
  // A point given as a place, with a direction: for small round things that stand on the skin.
  const lathed = (rows, seg, o, n) => { const N = unit(n), U = unit(cross(Math.abs(N[1]) < .9 ? [0, 1, 0] : X, N)), V = cross(N, U); return S.lathe(rows, seg).map(([a, b, c]) => [0, 1, 2].map(k => o[k] + N[k] * a + U[k] * b + V[k] * c)); };

  return detail => {
    const g = grid(detail), pick = (a, b, c) => g.far ? c : g.near ? a : b, step = pick(.02, .05, .1), ribs = pick(241, 81, 41), every = 240 / (ribs - 1); // more ribs than `grid` has, for the round lip
    // The ribs of this level. The first one of the front arch lies half a gap above the horizontal seam.
    const ribsOf = end => range(ribs, k => k * every);
    const start = (() => { const [a, b] = FLARE.front.S0, u = (SEAM_LOW + half - a[1]) / (b[1] - a[1]); return u; })();
    const place = (end, i) => { const p = FLARE[end].S0; return end === 'front' && i === 0 ? mix(p[0], p[1], start) : p[i]; };
    const H = Object.fromEntries(['front', 'rear'].map(end => [end, ribsOf(end).map(i => { const p = place(end, i); return { y: p[1], z: p[2], i }; })])), cy = z => creaseY(z);
    // The line where an arch leaves the body, cut in three: below the crease in front, above it, below it behind. The crossing points belong to both.
    function split(p) {
      const first = p.findIndex(h => h.y > cy(h.z)), last = p.length - 1 - [...p].reverse().findIndex(h => h.y > cy(h.z));
      const over = (a, b) => { let u = 0, v = 1; for (let k = 0; k < 40; k++) { const m = (u + v) / 2, z = lerp(a.z, b.z, m), y = lerp(a.y, b.y, m); if (y > cy(z) === b.y > cy(b.z)) v = m; else u = m; } const z = lerp(a.z, b.z, u); return { z, y: cy(z), i: lerp(a.i, b.i, u) }; };
      const c1 = over(p[first - 1], p[first]), c2 = over(p[last], p[last + 1]);
      return { before: [...p.slice(0, first), c1], over: [c1, ...p.slice(first, last + 1), c2], after: [c2, ...p.slice(last + 1)] };
    }
    const F = split(H.front), R = split(H.rear), zy = p => [p.z, p.y], zt = p => [p.z, p.y <= cy(p.z) + 1e-9 ? 0 : upT(p.z, p.y)];
    const c1 = F.before.at(-1).z, c2 = F.after[0].z, c3 = R.before.at(-1).z, c4 = R.after[0].z;
    const creaseLow = (a, b) => along(z => [z, cy(z)], a, b, step), creaseHigh = (a, b) => along(z => [z, 0], a, b, step), innerEdge = (a, b) => along(z => [z, 4], a, b, step);
    // Gap lines of the door and the seam, `side` moves them to their own panel. On the upper skin the height is looked up.
    const lowGap = (f, a, b, side) => along(y => [f(y) + side * half, y], a, b, step), highGap = (f, side) => along(t => { let z = f(.8); for (let k = 0; k < 9; k++) z = f(up(z, t)[1]) + side * half; return [z, t]; }, 0, 4, pick(.125, .4, 1));
    const creaseAt = (f, side) => { let z = f(.70); for (let k = 0; k < 9; k++) z = f(cy(z)) + side * half; return z; };
    const seamC = (() => { let z = -1.985; for (let k = 0; k < 9; k++) z = seamZ(cy(z)) + half; return z; })();
    const df0 = creaseAt(doorFrontZ, -1), df1 = creaseAt(doorFrontZ, 1), dr0 = creaseAt(doorRearZ, -1), dr1 = creaseAt(doorRearZ, 1);
    const seamOver = x => L.seamTop(x)[2] + half, seamTop = [...along(x => { const z = seamOver(x); return [z, body.highX(z, x)]; }, L.bonnetGap(seamOver(.546))[0] + .0005, .832, step), [seamC, 0]]; // from the bonnet out to the crease
    seamTop[0][1] = 4;
    const skin = (name, geometry) => add(name, pair(geometry), 'paint', uv.side);

    // ---- fender ----
    const seamFoot = SEAM_LOW + half;
    skin('FENDER_FRONT', lowSkin([...lowGap(seamZ, seamFoot, cy(seamC), 1).slice(0, -1), ...creaseLow(seamC, c1).slice(0, -1), ...F.before.slice().reverse().map(zy)], g));
    skin('FENDER_TOP', upSkin([...seamTop, ...creaseHigh(seamC, c1).slice(1, -1), ...F.over.map(zt).slice(0, -1), ...creaseHigh(c2, df0), ...highGap(doorFrontZ, -1).slice(1), ...innerEdge(highGap(doorFrontZ, -1).at(-1)[0], seamTop[0][0]).slice(1, -1)], g));

    // ---- the low side, from the front arch to the rear one, in one piece round the door ----
    const doorLowY = L.doorLow, corner = .035, bow = (z, y, dz, dy) => range(pick(6, 4, 2), i => { const a = i / (pick(6, 4, 2) - 1) * Math.PI / 2; return [z + dz * (1 - Math.cos(a)), y + dy * (1 - Math.sin(a))]; });
    const zf = doorFrontZ(doorLowY + corner), zr = doorRearZ(doorLowY + corner);
    const doorLine = side => [...lowGap(doorRearZ, cy(side > 0 ? dr1 : dr0), doorLowY + corner, side), ...bow(zr + side * half, doorLowY - side * half, -corner, corner).slice(1), ...bow(zf - side * half, doorLowY - side * half, corner, corner).reverse().slice(0, -1), ...lowGap(doorFrontZ, doorLowY + corner, cy(side > 0 ? df0 : df1), -side)];
    // Behind the free edge of the front arch the fender runs on forwards, so the vent looks onto paint and not into a hole.
    const under = F.after.map(p => { const i = Math.round(p.i), o = FLARE.front.open(Math.min(240, i)); return [p.z - .055 * soft(o / .010), p.y]; });
    // Over the mouths of the pipes the edge of the sill is cut out: a slanted bow in front, a rounded corner behind (exhaust.jpg).
    const NOTCH = { from: .192, top: .258, to: .545, y: .2475, r: .013 }, notch = (() => {
      const n = pick(8, 4, 2), m = pick(5, 2, 1), r = NOTCH.r, rise = range(n + 1, i => { const u = i / n, z = lerp(NOTCH.from, NOTCH.top, u); return [z, lerp(sillLow(z), NOTCH.y, soft(u))]; });
      const arc = (z, y, a0, a1) => range(m + 1, i => { const a = lerp(a0, a1, i / m) * Math.PI / 2; return [z + r * Math.cos(a), y + r * Math.sin(a)]; });
      return [...rise, ...arc(NOTCH.to - r, NOTCH.y - r, 1, 0), [NOTCH.to + .004, sillLow(NOTCH.to) + .0015], [NOTCH.to + .0065, sillLow(NOTCH.to)]].map(([z, y]) => [z, Math.max(y, sillLow(z))]);
    })();
    const sillLine = [...along(z => [z, sillLow(z)], H.front.at(-1).z, notch[0][0], step).slice(0, -1), ...notch, ...along(z => [z, sillLow(z)], notch.at(-1)[0], H.rear[0].z, step).slice(1)];
    const apart = list => list.filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 1e-5);
    skin('SIDE_LOW', lowSkin(apart([...sillLine, ...R.before.slice(1).map(zy), ...creaseLow(c3, dr1).slice(1, -1), ...doorLine(1), ...creaseLow(df0, c2).slice(1, -1), ...under]), g));

    // ---- quarter, with the hole of the scoop ----
    const mouth = S.curve([[.712, .848], [.770, .857], [.850, .8645], [.900, .8695], [.919, .8645], [.927, .842], [.918, .813], [.901, .781], [.882, .751], [.865, .7295], [.846, .7165], [.822, .7195], [.790, .738], [.757, .768], [.730, .806], [.714, .832]], pick(4, 2, 1), true);
    const drTop = highGap(doorRearZ, 1), mouthT = mouth.map(([z, y]) => [z, upT(z, y)]);
    skin('QUARTER', upSkin([...creaseHigh(dr1, c3).slice(0, -1), ...R.over.map(zt).slice(0, -1), ...creaseHigh(c4, TAIL), ...along(t => [TAIL, t], 0, 4, pick(.25, .25, 1)).slice(1, -1), ...innerEdge(TAIL, drTop.at(-1)[0]), ...drTop.slice().reverse().slice(1, -1)], g, { holes: [mouthT] }));
    const lowEnd = .338;
    skin('QUARTER_TAIL', fill([...R.after.map(zy), ...along(y => [TAIL, y], lowEnd, cy(TAIL), step), ...creaseLow(TAIL, c4).slice(1, -1)], g.zs, along(y => y, lowEnd, cy(TAIL), g.far ? .18 : g.near ? .025 : .07).slice(1, -1), down, { out: X }));
    scoop();

    // ---- doors ----
    const up1 = highGap(doorFrontZ, 1), up2 = highGap(doorRearZ, -1), dl = doorLine(-1);
    skin('DOOR_LOW', lowSkin([...dl, ...creaseLow(df1, dr0).slice(1, -1)], g));
    skin('DOOR_TOP', upSkin([...creaseHigh(df1, dr0).slice(0, -1), ...up2.slice(0, -1), ...innerEdge(up2.at(-1)[0], up1.at(-1)[0]).slice(0, -1), ...up1.slice().reverse().slice(0, -1)], g));
    if (!g.far) { // turned-in edges on both sides of the gaps
      const T = [.6, .8, 0], d = .022, mid = [.9, .58, .05], flip = s => s.flip();
      add('DOOR_EDGE', pair(new S.Shape().add(hem(dl, lowAt, d, X, mid), hem(up1, up, d, T, mid), hem(up2, up, d, T, mid))), 'paint', uv.side);
      add('DOOR_FRAME', pair(new S.Shape().add(flip(hem(doorLine(1), lowAt, d, X, mid)), flip(hem(highGap(doorFrontZ, -1), up, d, T, mid)), flip(hem(highGap(doorRearZ, 1), up, d, T, mid)))), 'paint', uv.side);
      add('SEAM_EDGE', pair(new S.Shape().add(hem(lowGap(seamZ, seamFoot, cy(seamC), 1), lowAt, .015, X, [.8, .55, -1.4]), hem(seamTop, up, .015, T, [.75, .75, -1.4]), hem([[seamZ(seamFoot) + half, seamFoot], zy(H.front[0])], lowAt, .015, X, [.85, .6, -1.88]))), 'paint', uv.side);
    }
    // Dark strip behind the gaps, or the light shines through them.
    const behind = (pts, surface, w) => S.sheet(pts.map(([u, v]) => { const a = surface(u - w, v), b = surface(u + w, v); return [[a[0] - .024, a[1] - .006, a[2]], [b[0] - .024, b[1] - .006, b[2]]]; }), { out: [1, .3, 0] });
    add('GAP_SHADE', pair(new S.Shape().add(...[doorFrontZ, doorRearZ].map(f => behind(lowGap(f, doorLowY - .01, .70, 0), lowAt, .02)), ...[doorFrontZ, doorRearZ].map(f => behind(highGap(f, 0), up, .02)), S.sheet(along(z => [[low(z, .31) - .024, .315, z], [low(z, .272) - .024, .272, z]], zf, zr, step), { out: X }))), 'black');

    // ---- arches ----
    const vs = { near: [0, .02, .045, .08, .12, .17, .23, .30, .37, .44, .51, .58, .65, .72, .785, .845, .90, .95, 1], mid: [0, .04, .10, .18, .28, .39, .50, .61, .72, .82, .91, 1], far: [0, .12, .32, .55, .78, 1] }[detail] || null;
    for (const end of ['front', 'rear']) {
      const A = FLARE[end], up1st = end === 'front' ? 'FRONT' : 'REAR', list = ribsOf(end), lines = list.map(i => A.line(i, vs, pick(5, 3, 1), pick(3, 2, 1)));
      if (end === 'front') { const next = A.line(1, vs, pick(5, 3, 1), pick(3, 2, 1)); for (const k of ['sheet', 'foot']) lines[0][k] = lines[0][k].map((p, j) => { const q = mix(p, next[k][j], start); return [...q.slice(0, 3), ...unit(q.slice(3))]; }); }
      skin('HUMP_' + up1st, weave(lines.map(l => l.sheet)));
      skin('HUMP_EDGE_' + up1st, weave(lines.map(l => l.foot.slice().reverse())));
      feet(end, lines, list);
      wheelHouse(end, lines, list);
    }
    vent();
    sill();
    floor();
    pipes();
    fittings();

    // The lower ends of an arch are closed: the skin rolls under in a small bow and runs inwards to the underside of the car.
    function feet(end, lines, list) {
      const s = new S.Shape(), A = FLARE[end], n = pick(3, 2, 1);
      for (const [k, sign] of [[0, -1], [lines.length - 1, 1]]) {
        if (end === 'front' && k === 0) continue; // there the cheek goes on
        const row = lines[k].sheet.slice(0, -1), away = unit([0, -1, 0]), r = .008;
        s.add(weave([row, ...range(n, i => { const a = (i + 1) / n * Math.PI / 2; return row.map(p => { const N = p.slice(3), o = unit([N[0], 0, N[2]]), c = p.map((v, q) => q < 3 ? v - N[q] * r : v); return [...[0, 1, 2].map(q => c[q] + r * (N[q] * Math.cos(a) + away[q] * Math.sin(a))), ...unit([0, 1, 2].map(q => N[q] * Math.cos(a) + away[q] * Math.sin(a)))]; }); }), row.map(p => { const N = p.slice(3); return [Math.min(.66, p[0] - .08), p[1] - r - .004, p[2] - N[2] * r, 0, -1, 0]; })]));
      }
      add('FOOT_' + (end === 'front' ? 'FRONT' : 'REAR'), pair(s), 'paint', uv.side);
    }
    // Wheel house: from the turned lip up behind the arch, over the wheel, down to an inner wall with a stamped ring.
    function wheelHouse(end, lines, list) {
      const A = FLARE[end], few = lines.filter((_, k) => k % pick(5, 3, 2) === 0 || k === lines.length - 1), wall = end === 'front' ? .42 : .50, hub = end === 'front' ? [.33, -1.379] : [.34, 1.379];
      const rows = few.map(l => {
        const f = l.sheet.at(-1).slice(0, 3), m = l.sheet[Math.round(l.sheet.length * .45)], e = l.foot.at(-1), d = unit([0, f[1] - hub[0], f[2] - hub[1]]), out = q => [0, d[1] * q, d[2] * q];
        const p1 = [f[0] - .004, ...[1, 2].map(k => f[k] + out(.016)[k])], p2 = [m[0] - .022, m[1], m[2]], p3 = [Math.min(e[0], .90) - .070, e[1] - .004, e[2]], p4 = [.66, e[1] - .010, e[2]], p5 = [wall + .03, e[1] - .028, e[2]], p6 = [wall, ...[1, 2].map(k => e[k] - out(.055)[k])];
        for (const p of [p5, p6]) if (p[2] > -.95 && p[2] < .90) p[1] = Math.max(p[1], PAN + .004); // above the floor, not through it
        return pick([f, p1, p2, p3, p4, p5, p6], [f, p1, p2, p3, p5, p6], [f, p2, p3, p6]);
      });
      const inner = rows.map(r => r.at(-1)), mid = [wall, hub[0] + .02, hub[1]], ring = k => inner.map(p => [wall + (k < .75 ? .014 : 0), lerp(mid[1], p[1], k), lerp(mid[2], p[2], k)]);
      const s = new S.Shape().add(S.sheet(rows, { out: p => [0, hub[0] - p[1], hub[1] - p[2]] }));
      if (g.far) s.add(flat(inner, X)); else { const a = ring(.80), b = ring(.74), c = ring(.45), d = ring(.40).map(([, y, z]) => [wall, y, z]); s.add(S.sheet([inner, a, b, c, d], { out: X }), S.sheet([d, d.map(() => mid)], { out: X })); }
      add('WHEELHOUSE_' + (end === 'front' ? 'FRONT' : 'REAR'), pair(s), 'black');
    }
    // ---- vent behind the front wheel: a black throat with level slats, and two bright plates that end in a point on the fender ----
    function vent() {
      const A = FLARE.front, open = range(240, i => i).filter(i => A.stand[i] > .004), at = y => open.reduce((b, i) => Math.abs(A.S0[i][1] - y) < Math.abs(A.S0[b][1] - y) ? i : b, open[0]);
      const back = open.filter((_, k) => k % pick(2, 5, 9) === 0 || k === open.length - 1).map(i => { const p = A.S0[i], e = A.edge[i]; return [[e - .006, p[1], p[2] - .014], [p[0] + .010, p[1], p[2] - .034], [low(p[2] - .05, p[1]) - .002, p[1], p[2] - .050]]; });
      add('VENT_BACK', pair(S.sheet(back, { out: [.4, 0, 1] })), 'black');
      const plates = [[.603, .195, .0065], [.386, .100, .006]];
      if (!g.far) {
        const ys = range(pick(23, 12, 0), i => .400 + i * (g.near ? .0125 : .0250)).filter(y => y < .682 && plates.every(p => Math.abs(p[0] - y) > .005));
        add('VENT_SLATS', pair(new S.Shape().add(...ys.map(y => { const i = at(y), p = A.S0[i], a = p[0] - .004, b = A.edge[i] - .007; return b - a < .006 ? new S.Shape() : S.box(b - a, .0022, .024, { place: q => [q[0] + (a + b) / 2, q[1] + y, q[2] + p[2] - .021] }); }))), 'glossBlack');
      }
      // Each plate is a long wedge: as wide as the gap at the arch, a point 9 cm behind it.
      add('VENT_FINS', pair(new S.Shape().add(...plates.map(([y, long, thick]) => {
        const i = at(y), p = A.S0[i], z0 = p[2] - .006, n = pick(9, 5, 2), rows = range(n, k => { const u = k / (n - 1), z = lerp(z0, p[2] + long, u), s = low(z, y) - .003, w = Math.max(.0015, (Math.max(A.edge[i], p[0] + .014) + .001 - s) * (1 - u) ** .62 + .0035), h = thick * (1 - .55 * u) / 2; return [[s, y - h, z], [s + w - .0015, y - h, z], [s + w, y, z], [s + w - .0015, y + h, z], [s, y + h, z]]; });
        return S.loft(rows, { caps: [true, true] });
      }))), 'polish');
    }
    // ---- scoop: the skin turns in, a painted ramp leads down to a black throat behind the rear edge, four thin slats lie in it ----
    function scoop() {
      const IN = unit([1, .25, 0]), front = S.curve([[.712, .860], [.714, .848], [.722, .815], [.757, .768], [.790, .738], [.822, .7195], [.842, .710]], 6), startAt = y => { for (let i = 1; i < front.length; i++) if (y >= front[i][1]) return lerp(front[i - 1][0], front[i][0], clamp((front[i - 1][1] - y) / (front[i - 1][1] - front[i][1]), 0, 1)); return front.at(-1)[0]; };
      // The ramp dives only 2 cm. Behind SPLIT it ends in the black slot under the proud rear edge.
      const SPLIT = .878, bare = (z, y) => { const p = onSkin(z, y); p[0] -= swell(z, y); return p; }, depth = (z, y) => .004 + .0205 * Math.max(0, (z - startAt(y)) / (SPLIT - startAt(y))) ** 1.25;
      const n = mouth.length, O = S.ccw(mouth), into = d => S.inset(O, d), bend = pick(4, 2, 1), rows = [];
      const nose = O.map(([z, y]) => skinOut(z, y)), side = into(.001).map((p, i) => { const a = onSkin(...O[i]), b = onSkin(...p); return unit(sub(b, a)); });
      for (let k = 0; k <= bend; k++) { const a = k / bend * Math.PI / 2, q = O.map(([z, y]) => Math.min(.006, (depth(Math.min(z, SPLIT), y) + swell(z, y)) * .8)); rows.push(O.map(([z, y], i) => { const p = onSkin(z, y); return [...p.map((v, c) => v + side[i][c] * q[i] * Math.sin(a) - nose[i][c] * q[i] * (1 - Math.cos(a))), ...unit(nose[i].map((v, c) => v * Math.cos(a) + side[i][c] * Math.sin(a)))]; })); }
      // The floor under the hole. Its border is the inner line of the turned edge, with a corner set in where the slot begins.
      const under = (z, y, more = 0) => { const p = bare(z, y), d = depth(Math.min(z, SPLIT), y) + more; return p.map((v, c) => v - IN[c] * d); }, floorAt = (z, y) => under(z, y), slotAt = (z, y) => under(z, y, .034);
      const rim = into(.0045), ring = [];
      rim.forEach((p, i) => { const j = (i + 1) % n, q = rim[j], a = rows.at(-1)[i].slice(0, 3), b = rows.at(-1)[j].slice(0, 3); ring.push({ p, a }); if (p[0] < SPLIT !== q[0] < SPLIT) { const u = (SPLIT - p[0]) / (q[0] - p[0]); ring.push({ p: [SPLIT, lerp(p[1], q[1], u)], a: mix(a, b, u), cut: true }); } });
      const walls = new S.Shape(), dark = new S.Shape(), m = [.90, .81, .855];
      ring.forEach((o, i) => { const q = ring[(i + 1) % ring.length], back = (o.p[0] + q.p[0]) / 2 > SPLIT, f = back ? slotAt : floorAt; (back ? dark : walls).add(new S.Shape().quad(o.a, q.a, f(...q.p), f(...o.p)).facing(sub(m, o.a))); });
      const cuts = ring.filter(o => o.cut).map(o => o.p).sort((p, q) => p[1] - q[1]), ledge = along(y => y, cuts[0][1], cuts[1][1], pick(.012, .03, .2));
      dark.add(S.sheet(ledge.map(y => [floorAt(SPLIT, y), slotAt(SPLIT, y)]), { out: [0, 0, 1] }));
      rows.unshift(O.map(([z, y], i) => { const p = rows[0][i]; return [...[0, 1, 2].map(c => p[c] - side[i][c] * .0015 - nose[i][c] * .0008), ...p.slice(3)]; })); // a hair under the skin, so no light shows between the two
      const paintRim = weave(rows.map(r => [...r, r[0]]));
      add('SIDE_SCOOP', pair(new S.Shape().add(paintRim, walls)), 'paint', uv.side);
      const cells = pick(.012, .025, .06), zs = along(z => z, .70, .98, cells), ys = along(y => y, .70, .89, cells);
      add('SIDE_SCOOP_RAMP', pair(fill(ring.filter(o => o.cut || o.p[0] < SPLIT).map(o => o.p), zs, ys, floorAt, { out: X })), 'paint', uv.side);
      add('SIDE_SCOOP_BACK', pair(dark.add(fill(ring.filter(o => o.cut || o.p[0] > SPLIT).map(o => o.p), zs, ys, slotAt, { out: X }))), 'black');
      const rearAt = y => Math.max(...rim.map((p, i) => { const q = rim[(i + 1) % n]; return p[1] < y !== q[1] < y ? lerp(p[0], q[0], (y - p[1]) / (q[1] - p[1])) : 0; }));
      if (!g.far) add('SIDE_SCOOP_FINS', pair(new S.Shape().add(...[.752, .771, .790, .809, .828, .847].map(y => {
        const z0 = SPLIT + .001, z1 = rearAt(y) - .001; if (z1 - z0 < .008) return new S.Shape();
        const x0 = floorAt(SPLIT, y)[0] - .004, x1 = onSkin(z1, y)[0] - .013;
        return S.loft([[z0, x0], [z1, x1]].map(([z, x]) => [[x, y + .0012, z], [x, y - .0012, z], [x - .020, y - .005, z], [x - .020, y - .0026, z]]), { caps: [true, true] });
      }))), 'black_paint');
    }
    // ---- sill: rolls under the car, carries the welded flange, and is lined with a black tray over the pipes ----
    function sill() {
      const rows = sillLine.map(([z, y]) => { const x = low(z, y), w = soft((y - sillLow(z)) / .012), a = [[x, y], [x - .008, y - .0065], [x - .024, y - .0110], [x - .0255, y - .0215], [x - .0285, y - .0215], [x - .030, y - .0100], [Math.min(.735, x - .036), .2065], [.655, PAN]], b = [[x, y], [x - .004, y - .0005], [x - .008, y], [x - .010, y], [x - .012, y], [.757, y - .001], [.747, Math.min(y, .2295)], [.655, PAN]]; return a.map((p, i) => [lerp(p[0], b[i][0], w), lerp(p[1], b[i][1], w), z]); });
      // At both ends it goes on for 5 cm above the feet of the arches, without the flange, so nothing shows between them.
      const over = (row, dz) => [.0005, .05].map(d => row.map(p => [Math.min(p[0], .775 - (d > .01) * .02), Math.max(p[1], .2075), p[2] + dz * d]));
      const tail = along(z => z, H.rear.at(-1).z - .04, TAIL, step * 2).map(z => { const x = low(z, .338); return [[x, .338, z], [x - .010, .3315, z], [.48, .3285, z]]; });
      add('QUARTER_UNDER', pair(S.sheet(tail, { out: [0, -1, 0] })), 'black_paint');
      rows.unshift(...over(rows[0], -1).reverse()); rows.push(...over(rows.at(-1), 1));
      add('SILL_UNDER', pair(S.sheet(rows, { out: [0, -1, 0] })), 'black_paint');
    }
    // ---- floor: pan with tunnel and frame rails, the cross members, and the axle with its gear case ----
    function floor() {
      const f = PAN, pan = [[0, .305], [.085, .300], [.125, .285], [.150, f], [.215, f], [.222, f - .010], [.288, f - .010], [.295, f], [.655, f]], zs = pick([-.95, -.62, -.60, -.30, -.28, .05, .07, .40, .42, .74, .76, .90], [-.95, -.3, .4, .90], [-.95, .90]);
      const bead = i => pick([0, 0, .006, .006, 0, 0, .006, .006, 0, 0, .006, 0], [0, 0, 0, 0], [0, 0])[i];
      const down = new S.Shape().add(S.sheet(zs.map((z, i) => pan.map(([x, y]) => [x, y === f && x > .29 && x < .65 ? y + bead(i) : y, z])), { out: [0, -1, 0] }));
      // Between the wheel houses: in front the engine's tray, behind the space of the axle.
      down.add(S.sheet([-1.86, -1.45, -.95].map((z, i) => [[0, .175, z], [.30, .175, z], [.42, .20 + .06 * (i === 1), z]]), { out: [0, -1, 0] }));
      // The tray hangs lower than the floor: a small wall closes the step, or daylight shows through it. The pipes run into it.
      down.add(S.sheet([[0, .176, .33], [.30, .176, .33], [.42, .201, .25], [.52, .204, .25]].map(([x, a, b]) => [[x, a, -.9515], [x, b, -.9515]]), { out: [0, 0, 1] }));
      down.add(S.sheet([[.90, PAN], [.98, .30], [1.20, .44], [1.60, .44], [1.84, .34], [TAIL, .315]].map(([z, y]) => [[0, y, z], [.30, y, z], [.50, y, z]]), { out: [0, -1, 0] }));
      add('FLOOR', pair(down), 'underbody');
      if (g.far) return;
      const seg = pick(14, 8, 4), iron = new S.Shape();
      iron.add(S.tube([[0, .345, 1.379], [.30, .345, 1.379], [.60, .345, 1.379]], .038, { seg, caps: [false, true] }));
      iron.add(S.lathe([[0, .115], [.05, .110], [.085, .085], [.10, .05], [.13, .040]], seg).map(([a, b, c]) => [a, .345 + b, 1.379 + c * 1.15]).facing(p => sub(p, [0, .345, 1.379])));
      iron.add(S.box(.050, .012, 1.30, { place: S.move(.545, .262, 1.40) }));
      add('AXLE', [...pair(iron), ...[-.70, .55].map(z => S.box(.54, .024, .070, { place: S.move(0, .196, z) }))], 'iron');
      const shaft = S.tube([[0, .245, -.60], [0, .255, .20], [0, .315, 1.18]], .036, { seg }); add('DRIVESHAFT', shaft, 'steel');
    }
    // ---- side pipes: two on each side, one behind the other. Each comes across under the floor from a muffler beside the tunnel; the
    // polished tip turns a little back and its mouth is cut level with the side of the car (exhaust.jpg, photo.jpg, front34.png) ----
    function pipes() {
      const seg = pick(32, 16, 8), A = 57 * S.RAD, D = [Math.sin(A), 0, Math.cos(A)], TIP = [{ z: .310, run: .475 }, { z: .436, run: .365 }], Y = .183, RUN = .165, FACE = .84, R1 = .0450, R2 = .0325, w = .0026;
      const ringAt = (o, d, r, cutAt) => { const U = unit(cross([0, 1, 0], d)), V = cross(d, U); return range(seg, i => { const a = i / seg * S.TAU, p = [0, 1, 2].map(k => o[k] + r * (U[k] * Math.cos(a) + V[k] * Math.sin(a))); if (cutAt === undefined) return p; const t = (cutAt - p[0] - (p[2] - o[2]) * .05) / (d[0] + d[2] * .05); return p.map((v, k) => v + d[k] * t); }); };
      const tips = new S.Shape(), bands = new S.Shape(), black = new S.Shape(), tubes = new S.Shape(), open = { caps: [false, false] };
      TIP.forEach(({ z, run }) => {
        const c = [FACE, Y, z], back = s => c.map((v, k) => v - D[k] * s);
        // Outside: the slim neck with its ring, the shoulder, the straight sleeve and the rounded edge of the mouth. Inside as far as one can look.
        const neck = pick([[.148, .0335], [.1465, .0355], [.127, .0355], [.1255, .0335], [.1215, .0335], [.116, .0362], [.109, .0416], [.103, .0441], [.096, R1]], [[.148, .0350], [.124, .0350], [.112, .0400], [.098, R1]], [[.148, .035], [.10, R1]]).map(([q, r]) => ringAt(back(q), D, r));
        const mouth = pick([[.03, R1, .010], [0, R1, .0022], [0, R1 - .0005, .0006], [0, R1 - w / 2, 0], [0, R1 - w + .0005, .0006], [0, R1 - w, .0024]], [[0, R1, .0015], [0, R1 - w / 2, 0], [0, R1 - w, .0015]], [[0, R1, 0], [0, R1 - w, .001]]).map(([q, r, cut]) => ringAt(back(q), D, r, FACE - cut));
        tips.add(S.loft([...neck, ...mouth, ringAt(back(.092), D, R1 - w - .001)], open));
        black.add(S.loft([ringAt(back(.092), D, R1 - w - .001), ringAt(back(.118), D, .031), ringAt(back(.20), D, .029)], open), flat(ringAt(back(.20), D, .029), D));
        // The pipe itself: out of the neck, straight across, and forwards into the muffler.
        const P = back(.142), Q = back(.165), T = Q[2] - .030, corner = .085, n = pick(7, 4, 2), bez = (p, q, r) => range(n, i => { const u = (i + 1) / n, v = 1 - u; return [0, 1, 2].map(k => v * v * p[k] + 2 * u * v * q[k] + u * u * r[k]); });
        const X1 = Q[0] - .07, way = [P, Q, ...bez(Q, [Q[0] - .035, lerp(Y, RUN, .4), T + .004], [X1, RUN + .004, T]), [run + corner, RUN, T], ...bez([run + corner, RUN, T], [run, RUN, T], [run, RUN, T - corner]), [run, RUN, .010]];
        tubes.add(S.tube(way, u => R2, { seg, caps: [false, false] }));
        if (!g.far) { // a clamp on the straight piece, with its bolt
          const x = X1 - .045; bands.add(S.tube([[x + .030, RUN + .002, T], [x + .029, RUN + .002, T], [x - .029, RUN + .002, T], [x - .030, RUN + .002, T]], u => u < .02 || u > .98 ? R2 + .0005 : R2 + .0030, { seg }), S.box(.020, .012, .010, { bevel: .002, place: S.move(x, RUN - R2 - .006, T) }), S.tube([[x - .016, RUN - R2 - .007, T], [x + .016, RUN - R2 - .007, T]], .0032, { seg: 6 }));
        }
      });
      // Muffler: a flat oval box with rolled seams, under the floor between tunnel and sill.
      const m = pick(28, 16, 8), MX = .420, oval = (z, w, h) => range(m, i => { const a = i / m * S.TAU, c = Math.cos(a), q = Math.sin(a), k = (Math.abs(c) ** 3 + Math.abs(q) ** 3) ** (-1 / 3); return [MX + w * c * k, .152 + h * q * k, z]; });
      const can = S.loft(pick([oval(.030, .075, .030), oval(.022, .093, .036), oval(.015, .103, .0415), oval(.007, .103, .0415), oval(.005, .099, .0385), oval(-.385, .099, .0385), oval(-.387, .103, .0415), oval(-.395, .103, .0415), oval(-.402, .093, .036), oval(-.410, .075, .030)], [oval(.030, .075, .030), oval(.015, .102, .041), oval(-.395, .102, .041), oval(-.410, .075, .030)], [oval(.020, .098, .040), oval(-.40, .098, .040)]), { caps: [true, true] });
      add('MUFFLER', pair(can), 'alu');
      for (const [x, inn] of [[.475, .385], [.365, .315]]) tubes.add(S.tube(S.curve([[x, RUN - .004, -.40], [x, RUN - .004, -.50], [lerp(x, inn, .3), RUN + .002, -.62], [lerp(x, inn, .85), .172, -.78], [inn, .20, -.955]], pick(5, 2, 1)), .031, { seg, caps: [false, false] }));
      if (!g.far) {
        for (const x of [.475, .365]) bands.add(S.tube([[x, RUN - .004, -.452], [x, RUN - .004, -.418]], .0345, { seg }));
        // Hangers: a strap round the muffler on two rubber blocks under the floor.
        for (const z of [-.06, -.32]) { for (const x of [.305, .535]) black.add(round(.022, .020, .030, x, .197, z, .004)); bands.add(S.sheet([[.546, .186], [.534, .186], [.530, .140], [.500, .1085], [.340, .1085], [.310, .140], [.306, .186], [.294, .186]].map(([x, y]) => [[x, y, z - .011], [x, y, z + .011]]), { out: [0, -1, 0], thick: .002 })); }
      }
      add('EXHAUST_TIPS', pair(tips), 'polish'); add('EXHAUST_PIPES', pair(tubes), 'steel'); if (!g.far) add('EXHAUST_BANDS', pair(bands), 'polish'); add('EXHAUST_BLACK', pair(black), 'black');
    }
    // ---- handles, mirrors, marker lamps ----
    function fittings() {
      const seg = pick(20, 12, 6), stand = (z, y, d) => { const p = onSkin(z, y), n = skinOut(z, y); return p.map((v, k) => v + n[k] * d); };
      // Handle: an upright foot at the rear edge of the door with the lock in it, and a slim lever that points forward.
      const N = skinOut(.627, .80), Uz = unit(sub([0, 0, 1], N.map(v => v * N[2]))), Uy = cross(Uz, N).map(v => v * Math.sign(cross(Uz, N)[1])), foot = p => stand(.627, .800, 0).map((v, k) => v + Uz[k] * p[0] + Uy[k] * p[1] + N[k] * p[2]);
      const plate = (w, h, r, d) => S.roundRect(w, h, r, pick(4, 2, 1)).map(([a, b]) => foot([a, b, d])), solidLoft = rows => S.loft(rows, { caps: [true, true] });
      const handle = new S.Shape().add(solidLoft([plate(.034, .060, .012, -.004), plate(.034, .060, .012, .0015), plate(.031, .057, .011, .003)]), solidLoft([plate(.026, .050, .010, .002), plate(.025, .048, .010, .014), plate(.023, .044, .010, .019), plate(.018, .038, .008, .0215)]));
      const leverWay = [[-.002, .0145, .016], [-.030, .0165, .021], [-.070, .0165, .0245], [-.115, .0145, .0245], [-.155, .0115, .0205], [-.180, .0095, .0145], [-.188, .009, .011]].map(foot);
      handle.add(S.tube(S.curve(leverWay, pick(3, 2, 1)), u => u < .8 ? lerp(.0088, .0072, u / .8) : lerp(.0072, .0035, (u - .8) / .2), { seg: pick(12, 8, 5), up: N, flat: [1, .62] }));
      add('HANDLE', pair(handle), 'glossBlack');
      if (!g.far) { const o = foot([.001, -.0145, .020]); add('DOOR_LOCK', pair(new S.Shape().add(lathed([[0, .0092], [.008, .0092], [.0095, .0080], [.0095, .0062], [.0085, .0060], [.0085, 0]], seg, o, N).facing(p => sub(p, o)), S.box(.0016, .0075, .0010, { place: p => o.map((v, k) => v + Uz[k] * p[0] + Uy[k] * p[1] + N[k] * (p[2] + .0088)) }))), 'steel'); }
      // Mirror: a smooth black box, open behind with the glass set in, on a bent stalk in a socket on top of the door.
      const mn = pick(36, 18, 8), M = [.914, .930], egg = (w, h, z, e = 4.2) => range(mn, i => { const a = i / mn * S.TAU, c = Math.cos(a), q = Math.sin(a), k = (Math.abs(c) ** e + Math.abs(q) ** e) ** (-1 / e); return [M[0] + w * c * k, M[1] + h * q * k, z]; });
      add('MIRROR', pair(S.loft(pick([egg(.018, .007, -.352, 2.4), egg(.040, .016, -.349, 2.7), egg(.056, .0245, -.340, 3.1), egg(.066, .0300, -.326, 3.6), egg(.0705, .0325, -.308), egg(.0720, .0335, -.285), egg(.0720, .0335, -.268), egg(.0712, .0327, -.2645), egg(.0695, .0310, -.2635), egg(.0680, .0295, -.2650), egg(.0670, .0285, -.272)], [egg(.030, .012, -.351, 2.6), egg(.060, .027, -.336, 3.3), egg(.0715, .033, -.300), egg(.0720, .0335, -.265), egg(.0680, .0295, -.2650), egg(.0670, .0285, -.272)], [egg(.045, .020, -.348, 3), egg(.072, .0335, -.300), egg(.0720, .0335, -.265)]), { caps: [true, true] })), 'glossBlack');
      add('MIRROR_GLASS', pair(flat(egg(.0668, .0283, g.far ? -.2645 : -.2712), [0, 0, 1])), 'mirrorGlass');
      const base = onSkin(-.372, .8725), up0 = unit([.35, 1, 0]), socket = [[0, .0135], [.003, .0135], [.0045, .0115], [.016, .0105], [.019, .0085], [.019, 0]], tip = base.map((v, k) => v + up0[k] * .014);
      const stalk = new S.Shape().add(S.tube(S.curve([tip, base.map((v, k) => v + up0[k] * .030), [lerp(base[0], M[0], .55), .8935, -.345], [M[0] - .012, .8985, -.315], [M[0] - .006, .9045, -.300]], pick(5, 3, 1)), .0062, { seg: pick(12, 8, 5) }), lathed(socket, seg, base.map((v, k) => v - up0[k] * .003), up0).facing(p => sub(p, base)));
      if (!g.far) stalk.add(S.lathe([[0, .0052], [.004, .0050], [.006, .0030], [.006, 0]], pick(10, 6, 4)).map(([a, b, c]) => [M[0] + .002 + b, M[1] + .0325 + a, -.302 + c]).facing([0, 1, 0]));
      add('MIRROR_ARM', pair(stalk), 'glossBlack');
      if (!g.far) add('MIRROR_COLLAR', pair(lathed([[.0050, .0118], [.0062, .0126], [.0095, .0126], [.0107, .0110]], seg, base.map((v, k) => v - up0[k] * .003), up0).facing(p => sub(p, base))), 'polish');
      // Marker lamp: a small red-orange lens in a bright ring, and the button screw below it.
      const o = onSkin(-1.862, .505), n = skinOut(-1.862, .505);
      add('MARKER', pair(lathed(pick([[.002, .0112], [.0055, .0108], [.0085, .0090], [.0105, .0055], [.0112, 0]], [[.002, .0112], [.008, .0095], [.0112, 0]], [[0, .0125], [.010, 0]]), seg, o, n).facing(n)), 'red', null, { lamp: 'side' });
      if (!g.far) {
        const screw = onSkin(-1.868, .438), sn = skinOut(-1.868, .438);
        add('MARKER_RING', pair(new S.Shape().add(lathed([[-.001, .0140], [.0025, .0138], [.0038, .0126], [.0030, .0113], [.0010, .0112]], seg, o, n).facing(p => sub(p, o.map((v, k) => v - n[k] * .01))), lathed([[0, .0042], [.0012, .0040], [.0022, .0026], [.0024, 0]], pick(10, 6, 4), screw, sn).facing(sn))), 'steel');
      }
    }
  };
};
