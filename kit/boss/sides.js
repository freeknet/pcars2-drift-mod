// Sides of the Boss 427: fenders behind the seam, doors, quarters, sills, both humps with lips and wheel houses, the vent behind the
// front wheel, the scoop behind the door, mirrors, handles, exhaust tips. First version by the shape lead: right skin, few details.
// Borders: in front the seam to the nose cap, behind z = TAIL, above t 4 of `high` (bonnet gap, cowl, belt, foot of the sail).
'use strict';
const { flat } = require('./panel');
module.exports = body => {
  const { S, GAP, TAIL, add, pair, round, uv, grid, along, lowSkin, highSkin, hem, lowAt, high, highT, highX, low, onSkin, creaseY, lines: L, doorFrontZ, doorRearZ, seamZ, sillLow, HUMP, ventRise, rib, strip } = body;
  const half = GAP / 2, cy = z => creaseY(z);

  return detail => {
    const g = grid(detail), step = g.far ? .1 : g.near ? .02 : .05, H = { front: HUMP.front.map((h, i) => ({ y: h.skinB[1], z: h.skinB[2], i })), rear: HUMP.rear.map((h, i) => ({ y: h.skinB[1], z: h.skinB[2], i })) };
    const every = Math.round(240 / (g.ribs - 1)), thin = end => H[end].filter(h => h.i % every === 0);
    // The line where a hump leaves the body, cut in three: below the crease in front, above it, below it behind. The crossing points belong to both.
    function split(end) {
      const p = thin(end), first = p.findIndex(h => h.y > cy(h.z)), last = p.length - 1 - [...p].reverse().findIndex(h => h.y > cy(h.z));
      const cross = (a, b) => { let u = 0, v = 1; for (let k = 0; k < 40; k++) { const m = (u + v) / 2, z = a.z + (b.z - a.z) * m, y = a.y + (b.y - a.y) * m; if (y > cy(z) === b.y > cy(b.z)) v = m; else u = m; } const z = a.z + (b.z - a.z) * u; return { z, y: cy(z) }; };
      const c1 = cross(p[first - 1], p[first]), c2 = cross(p[last], p[last + 1]);
      return { before: [...p.slice(0, first), c1], over: [c1, ...p.slice(first, last + 1), c2], after: [c2, ...p.slice(last + 1)] };
    }
    const F = split('front'), R = split('rear'), zy = p => [p.z, p.y], zt = p => [p.z, p.y <= cy(p.z) + 1e-9 ? 0 : highT(p.z, p.y)];
    const c1 = F.before.at(-1).z, c2 = F.after[0].z, c3 = R.before.at(-1).z, c4 = R.after[0].z;
    const creaseLow = (a, b) => along(z => [z, cy(z)], a, b, step), creaseHigh = (a, b) => along(z => [z, 0], a, b, step), innerEdge = (a, b) => along(z => [z, 4], a, b, step);
    // Gap lines of the door and the seam, `side` moves them to their own panel. On the upper skin the height is looked up.
    const lowGap = (f, a, b, side) => along(y => [f(y) + side * half, y], a, b, step), highGap = (f, side, down) => { const r = along(t => { let z = f(.8); for (let k = 0; k < 9; k++) z = f(high(z, t)[1]) + side * half; return [z, t]; }, 0, 4, g.far ? 1 : g.near ? .125 : .4); return down ? r.reverse() : r; };
    const creaseAt = (f, side) => { let z = f(.70); for (let k = 0; k < 9; k++) z = f(cy(z)) + side * half; return z; };
    const seamC = (() => { let z = -1.985; for (let k = 0; k < 9; k++) z = seamZ(cy(z)) + half; return z; })();
    const df0 = creaseAt(doorFrontZ, -1), df1 = creaseAt(doorFrontZ, 1), dr0 = creaseAt(doorRearZ, -1), dr1 = creaseAt(doorRearZ, 1);
    const seamOver = x => L.seamTop(x)[2] + half, xs0 = L.bonnetGap(seamOver(.546))[0] + .0005, seamTop = [...along(x => { const z = seamOver(x); return [z, highX(z, x)]; }, xs0, .832, step), [seamC, 0]]; // from the bonnet out to the crease
    seamTop[0][1] = 4;

    // ---- fender ----
    const paint = 'paint', skin = (name, shape) => add(name, pair(shape), paint, uv.side);
    const frontPiece = [...lowGap(seamZ, .412, cy(seamC), 1).slice(0, -1), ...creaseLow(seamC, c1).slice(0, -1), ...F.before.slice().reverse().map(zy)];
    // Behind the wheel the fender runs a little further under the free edge of the hump: air leaves there.
    const under = F.after.map((p, i) => [p.z - (i ? .034 * ventRise((p.i || 0) / 240) / .042 : 0), p.y]);
    const doorLowY = L.doorLow, corner = .035, bow = (z, y, dz, dy) => S.range(g.far ? 2 : 6, i => { const a = i / (g.far ? 1 : 5) * Math.PI / 2; return [z + dz * (1 - Math.cos(a)), y + dy * (1 - Math.sin(a))]; });
    const zf = doorFrontZ(doorLowY + corner), zr = doorRearZ(doorLowY + corner);
    const doorHole = side => [...lowGap(doorRearZ, cy(dr1), doorLowY + corner, side), ...bow(zr + side * half, doorLowY - side * half, -corner, corner).slice(1), ...bow(zf - side * half, doorLowY - side * half, corner, corner).reverse().slice(0, -1), ...lowGap(doorFrontZ, doorLowY + corner, cy(df0), -side)];
    const lowerSide = [...along(z => [z, sillLow(z)], H.front.at(-1).z, H.rear[0].z, step), ...R.before.slice(1).map(zy), ...creaseLow(c3, dr1).slice(1, -1), ...doorHole(1), ...creaseLow(df0, c2).slice(1, -1), ...under].filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 1e-6);
    skin('FENDER_FRONT', lowSkin(frontPiece, g)); skin('SIDE_LOW', lowSkin(lowerSide, g));
    const fenderTop = [...seamTop, ...creaseHigh(seamC, c1).slice(1, -1), ...F.over.map(zt).slice(0, -1), ...creaseHigh(c2, df0), ...highGap(doorFrontZ, -1).slice(1), ...innerEdge(highGap(doorFrontZ, -1).at(-1)[0], seamTop[0][0]).slice(1, -1)];
    skin('FENDER_TOP', highSkin(fenderTop, g));

    // ---- quarter, with the hole of the side scoop ----
    const mouth = S.curve([[.795, .842], [.850, .852], [.897, .856], [.908, .848], [.893, .790], [.878, .735], [.868, .722], [.850, .742], [.815, .800], [.788, .830]], g.far ? 1 : 4, true).map(([z, y]) => [z, highT(z, y)]);
    const drTop = highGap(doorRearZ, 1), quarter = [...creaseHigh(dr1, c3).slice(0, -1), ...R.over.map(zt).slice(0, -1), ...creaseHigh(c4, TAIL), ...along(t => [TAIL, t], 0, 4, g.far ? 1 : .25).slice(1, -1), ...innerEdge(TAIL, drTop.at(-1)[0]), ...drTop.reverse().slice(1, -1)];
    skin('QUARTER', highSkin(quarter, g, { holes: [mouth] }));
    const lowEnd = .338, tailPiece = [...R.after.map(zy), ...along(y => [TAIL, y], lowEnd, cy(TAIL), step), ...creaseLow(TAIL, c4).slice(1, -1)];
    skin('QUARTER_TAIL', lowSkin(tailPiece, g));
    // Scoop: a pocket with two fins
    const lip = mouth.map(([z, t]) => high(z, t)), deep = lip.map(([x, y, z]) => [x - .055, y - .004, z + .020]);
    add('SIDE_SCOOP', pair(strip(lip, deep, p => S.sub([.86, .81, .86], p), true)), 'black_paint');
    add('SIDE_SCOOP_BACK', pair(flat(deep, [1, 0, 0])), 'black');
    if (!g.far) for (const k of [.36, .70]) add('SIDE_SCOOP_FIN' + (k < .5 ? 1 : 2), pair(fin(S, lip, deep, k)), 'black_paint');

    // ---- doors ----
    const doorLowPart = [...doorHole(-1).slice().reverse(), ...creaseLow(df1, dr0).slice(1, -1).reverse()], up1 = highGap(doorFrontZ, 1), up2 = highGap(doorRearZ, -1), beltEdge = innerEdge(up1.at(-1)[0], up2.at(-1)[0]);
    const dl = [...lowGap(doorRearZ, cy(dr0), doorLowY + corner, -1), ...bow(zr - half, doorLowY + half, -corner, corner).slice(1), ...bow(zf + half, doorLowY + half, corner, corner).reverse().slice(0, -1), ...lowGap(doorFrontZ, doorLowY + corner, cy(df1), 1)];
    skin('DOOR_LOW', lowSkin([...dl, ...creaseLow(df1, dr0).slice(1, -1)], g));
    skin('DOOR_TOP', highSkin([...creaseHigh(df1, dr0).slice(0, -1), ...up2.slice(0, -1), ...beltEdge.slice().reverse().slice(0, -1), ...up1.slice().reverse().slice(0, -1)], g));
    if (!g.far) { // turned-in edges on both sides of the gap
      const X = [1, 0, 0], T = [.6, .8, 0], d = .022, mid = [.9, .58, .05];
      add('DOOR_EDGE', pair(new S.Shape().add(hem(dl, lowAt, d, X, mid), hem(up1, high, d, T, mid), hem(up2, high, d, T, mid))), paint, uv.side);
      const flip = s => s.flip();
      add('DOOR_FRAME', pair(new S.Shape().add(flip(hem(doorHole(1), lowAt, d, X, mid)), flip(hem(highGap(doorFrontZ, -1), high, d, T, mid)), flip(hem(highGap(doorRearZ, 1), high, d, T, mid)))), paint, uv.side);
      add('SEAM_EDGE', pair(new S.Shape().add(hem(lowGap(seamZ, .412, cy(seamC), 1), lowAt, .015, X, [.8, .55, -1.4]), hem(seamTop, high, .015, T, [.75, .75, -1.4]))), paint, uv.side);
    }
    // Dark strip behind the gaps, or the light shines through them.
    const behind = (pts, surface, w) => { const rows = pts.map(([u, v]) => { const a = surface(u - w, v), b = surface(u + w, v); return [[a[0] - .024, a[1] - .006, a[2]], [b[0] - .024, b[1] - .006, b[2]]]; }); return S.sheet(rows, { out: [1, .3, 0] }); };
    add('GAP_SHADE', pair(new S.Shape().add(...[-1, 1].map(k => behind(lowGap(k < 0 ? doorFrontZ : doorRearZ, doorLowY - .01, .70, 0), lowAt, .02)), ...[doorFrontZ, doorRearZ].map(f => behind(highGap(f, 0), high, .02)), S.sheet(along(z => [[low(z, .31) - .024, .315, z], [low(z, .272) - .024, .272, z]], zf, zr, step), { out: [1, 0, 0] }))), 'black');

    // ---- humps ----
    for (const end of ['front', 'rear']) {
      const hs = HUMP[end].filter((_, i) => i % every === 0), n = g.across, vs = S.range(n + 1, j => { const v = j / n; return v * (1.25 - .25 * v); });
      const rows = hs.map(h => vs.map(v => rib(h, v))), sheet = net(S, rows, hs, onSkin, ventRise);
      skin(end === 'front' ? 'HUMP_FRONT' : 'HUMP_REAR', sheet);
      const roll = [[0, 0], [-.0015, -.003], [-.005, -.005], [-.009, -.005], [-.0125, -.002], [-.0135, .003], [-.0135, .030]].filter((_, i) => !g.far || i % 3 === 0);
      const at = (h, [dx, dr]) => [h.L[0] + dx, h.L[1] + h.r[1] * dr, h.L[2] + h.r[0] * dr];
      const edge = hs.map(h => roll.map(q => at(h, q)));
      skin(end === 'front' ? 'LIP_FRONT' : 'LIP_REAR', S.sheet(edge, { out: p => { const h = near(hs, p); return S.sub([h.L[0] - .010, h.L[1] + h.r[1] * .012, h.L[2] + h.r[0] * .012], p).map(v => -v); } }));
      // The foot of a hump is closed: a small floor from its lower edge to the underside of the sill.
      const feet = new S.Shape(); for (const [h, on] of [[hs[0], end === 'rear'], [hs.at(-1), true]]) if (on) { const e = S.range(n + 1, j => rib(h, j / n)), low = h.skinB[1] - .012; const away = h === hs[0] ? [-.2, -1, -.6] : [-.2, -1, .6]; feet.add(S.sheet(e.map(p => [p, [p[0] - .012, low, p[2]], [Math.min(.70, p[0] - .1), low - .01, p[2]]]), { out: away, thick: .003 })); }
      add(end === 'front' ? 'FOOT_FRONT' : 'FOOT_REAR', pair(feet), 'black_paint');
      // Wheel house: from the turned lip up behind the hump, then across to the inside.
      const inside = hs.map(h => { const m = rib(h, .5); return [at(h, [-.0135, .030]), [m[0] - .016, m[1], m[2]], [h.skinB[0] - .060, h.skinB[1] - .004, h.skinB[2]], [.62, h.skinB[1] - .012, h.skinB[2]], [.49, h.skinB[1] - .03, h.skinB[2]]]; });
      const centre = end === 'front' ? [.6, .33, -1.379] : [.6, .33, 1.379];
      add(end === 'front' ? 'WHEELHOUSE_FRONT' : 'WHEELHOUSE_REAR', pair(new S.Shape().add(S.sheet(inside, { out: p => S.sub([p[0], centre[1], centre[2]], p) }), flat(inside.map(r => r.at(-1)), [1, 0, 0]))), 'black');
    }
    // ---- vent behind the front wheel ----
    const edge = HUMP.front.filter((h, i) => ventRise(i / 240) > .004 && i % (g.near ? 2 : 6) === 0);
    add('VENT_BACK', pair(S.sheet(edge.map(h => [[h.B[0] - .010, h.B[1], h.B[2] - .012], [h.skinB[0] - .008, h.B[1], h.B[2] - .028]]), { out: [.3, 0, 1] })), 'black');
    if (g.near) add('VENT_SLATS', pair(new S.Shape().add(...edge.filter((_, i) => i % 3 === 1).map(h => round(.040, .004, .016, h.skinB[0] + .017, h.B[1], h.B[2] - .008, .001)))), 'black_paint');
    if (!g.far) for (const [i, y] of [[1, .575], [2, .435]]) { const h = HUMP.front.filter(q => q.B[2] > -1.0).sort((a, b) => Math.abs(a.B[1] - y) - Math.abs(b.B[1] - y))[0]; add('VENT_FIN' + i, pair(S.sheet([[[h.B[0] - .012, y, h.B[2] - .02], [h.B[0] + .010, y, h.B[2] + .005]], [[low(-.80, y) + .001, y, -.80], [low(-.80, y) + .009, y, -.815]]], { out: [0, 1, 0], thick: .003 })), 'polish'); }

    // ---- sill, turned under the car ----
    add('SILL_UNDER', pair(S.sheet(along(z => [L.sill(z), [L.sill(z)[0] - .02, sillLow(z) - .012, z], [.66, .188, z]], H.front.at(-1).z, H.rear[0].z, g.far ? .5 : .1), { out: [0, -1, 0] })), 'black_paint');
    // ---- marker lamp, handle, mirror, exhaust ----
    const mk = [low(-1.862, .505), .505, -1.862], round8 = g.far ? 8 : 20;
    add('MARKER', pair(S.lathe([[0, .013], [.006, .012], [.010, .006], [.011, 0]], round8).map(([a, b, c]) => [mk[0] + a, mk[1] + b, mk[2] + c]).facing([1, 0, 0])), 'amber', null, { lamp: 'side' });
    const hx = z => high(z, highT(z, .792))[0];
    add('HANDLE', pair(new S.Shape().add(round(.022, .020, .125, hx(.60) + .020, .794, .608, .006), round(.030, .018, .022, hx(.555) + .006, .794, .556, .005), round(.030, .018, .022, hx(.66) + .006, .794, .662, .005))), 'glossBlack');
    const mn = g.far ? 8 : g.near ? 32 : 16, egg = (w, h, z) => S.range(mn, i => { const a = i / mn * S.TAU, c = Math.cos(a), q = Math.sin(a), k = (Math.abs(c) ** 3.4 + Math.abs(q) ** 3.4) ** (-1 / 3.4); return [.905 + w * c * k, .936 + h * q * k, z]; });
    add('MIRROR', pair(S.loft([egg(.020, .010, -.338), egg(.044, .022, -.328), egg(.057, .031, -.308), egg(.063, .034, -.280), egg(.063, .034, -.258), egg(.058, .030, -.256), egg(.056, .028, -.264)], { closed: true, caps: [true, true] })), 'glossBlack');
    add('MIRROR_GLASS', pair(flat(egg(.0555, .0275, -.2632), [0, 0, 1])), 'mirrorGlass');
    add('MIRROR_ARM', pair(S.tube([[.80, .876, -.36], [.83, .895, -.335], [.855, .915, -.31]], .009, { seg: g.far ? 5 : 10 })), 'glossBlack');
    for (const [i, x, y] of [[1, .838, .172], [2, .742, .176]]) {
      const out = .050, wall = .0025, n = g.far ? 10 : 32, z0 = [.05, .18, .41, .49], tip = (a, r) => S.range(n, k => { const q = k / n * S.TAU; return [x + a[0] + r * Math.cos(q), y + a[1] + r * Math.sin(q), a[2] + (a[3] || 0) * Math.cos(q)]; });
      add('EXHAUST' + i, pair(S.loft([tip([-.10, .02, z0[0]], .032), tip([-.05, .008, z0[1]], .040), tip([-.012, 0, z0[2] - .08], out), tip([0, 0, .475, -.022], out), tip([0, 0, .477, -.022], out - wall), tip([-.012, 0, z0[2] - .08], out - wall), tip([-.024, .003, .29], .036)], { closed: true, caps: [true, true] })), 'polish');
    }
  };
};
// A slanted bar across the pocket of the scoop, at the share k of its height.
function fin(S, lip, deep, k) {
  const ys = lip.map(p => p[1]), y = Math.min(...ys) + (Math.max(...ys) - Math.min(...ys)) * k, hits = [];
  lip.forEach((a, i) => { const j = (i + 1) % lip.length, b = lip[j]; if (a[1] < y !== b[1] < y) { const t = (y - a[1]) / (b[1] - a[1]); hits.push([S.mix(a, b, t), S.mix(deep[i], deep[j], t)]); } });
  if (hits.length < 2) return new S.Shape();
  const [p, q] = hits; return S.sheet([[p[0], S.mix(p[0], p[1], .8)], [q[0], S.mix(q[0], q[1], .8)]].map(r => r.map(v => [v[0] - .003, v[1], v[2]])), { out: [0, 1, 0], thick: .004 });
}
const near = (hs, p) => { let b = 9, q = hs[0]; for (const h of hs) { const d = (h.L[1] - p[1]) ** 2 + (h.L[2] - p[2]) ** 2; if (d < b) { b = d; q = h; } } return q; };
// The hump as a lit net. Where it leaves the body softly it takes over the light of the body, so no line shows.
function net(S, rows, hs, onSkin, rise) {
  const m = rows.length, n = rows[0].length, s = new S.Shape(), e = .002;
  const N = rows.map((r, i) => r.map((p, j) => {
    const a = S.sub(rows[Math.min(m - 1, i + 1)][j], rows[Math.max(0, i - 1)][j]), b = S.sub(r[Math.min(n - 1, j + 1)], r[Math.max(0, j - 1)]); let k = S.unit(S.cross(a, b)); if (k[0] < 0) k = k.map(v => -v);
    return k;
  }));
  hs.forEach((h, i) => {
    const [, y, z] = h.skinB, a = S.sub(onSkin(z + e, y), onSkin(z - e, y)), b = S.sub(onSkin(z, y + e), onSkin(z, y - e)); let k = S.unit(S.cross(a, b)); if (k[0] < 0) k = k.map(v => -v);
    const soft = Math.max(0, 1 - h.sharp * 1.6) * (h.B[0] - h.skinB[0] > 1e-4 ? 0 : 1); N[i][0] = S.unit(S.mix(N[i][0], k, soft)); if (n > 6) N[i][1] = S.unit(S.mix(N[i][1], S.mix(k, N[i][2], .5), soft * .5));
  });
  const L = rows.map((r, i) => r.map((p, j) => [...p, ...N[i][j]]));
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < n - 1; j++) for (const t of [[L[i][j], L[i + 1][j], L[i + 1][j + 1]], [L[i][j], L[i + 1][j + 1], L[i][j + 1]]]) { const g = S.cross(S.sub(t[1], t[0]), S.sub(t[2], t[0])); if (S.len(g) < 1e-12) continue; S.dot(g, t[0].slice(3)) + S.dot(g, t[1].slice(3)) < 0 ? s.tri(t[0], t[2], t[1]) : s.tri(...t); }
  return s;
}
