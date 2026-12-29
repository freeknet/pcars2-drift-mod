// Gives every painted kit part its own place on the livery sheet, so that graphics run from the body on across fenders, sills and scoop.
//
// The idea: a kit part takes the paint of the stock panel it covers. That piece of the sheet is hidden on the real body, and the map is
// flat in side view (sheet.js: door and flank go by height and length only), so a stripe on the door meets itself on the fender.
//                    Two pieces of the front fender lie elsewhere, because stock parts in the bonnet opening use their place too (sheet.js: MOVED)
//   fenders, sills   door map up to CUT, flank map behind it, as on the stock car. Over the crest the door map turns into the bonnet map, which it
//                    has reached at the fender's inner edge, so a stripe can also cross from the fender to the bonnet or the shoulder.
//   nose             bumper map, by the way round the nose
//   roof scoop       bonnet map from above
//   tail             the frame round the lights goes on with the fender's heights, so a stripe on the fender wraps round the tail. The top of
//                    the ducktail goes on with the deck, its rear face has a field of its own on the hidden stock bumper (TAIL_BAR)
//   wing fins        outer side: the empty upper corners of the sheet (FIN). Inner side: one plain field below the corner (FIN_IN)
//   wing flap        underside: a field on the empty windscreen area, for a word (FLAP). Upper side: one plain row of it
//   everything else  the plain square in the middle (KIT_SQUARE)
// tools/mesh.js takes the result as ready-made UV sections. `sheet` holds the same places in sheet pixels, for the pictures and the checks.
'use strict';
const S = require('./sheet.js');

const CUT = p => p[2] + .7 * p[1] - 1.44; // below 0: door map. The stock seam lies 36 mm further back, where the sheet has a black trim block
const half = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const mirror = (k, [x, y]) => [k > 0 ? x : S.SIZE - x, y];
// How far a point on a fender has come from the crest (0) to the inner edge (1). Edges in metres from the middle of the car, by z.
const line = rows => z => { let i = 0; while (i < rows.length - 2 && z > rows[i + 1][0]) i++; const [a, b] = [rows[i], rows[i + 1]]; return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (z - a[0]) / (b[0] - a[0]))); };
// `shift`: the skin beside the fender slopes, so there the sheet runs that much ahead of the plain view from above.
const FRONT = { shift: -.02, crest: () => .985, edge: line([[-1.95, .81], [-1.8, .78], [-1.65, .67], [-1.5, .631], [-1.2, .636], [-1.1, .65], [-1, .708], [-.9, .794], [-.8, .856]]) };
const REAR = { shift: .07, crest: line([[.5, .86], [.6, .93], [.7, 1.0], [.8, 1.05]]), edge: line([[.5, .846], [.7, .819], [.85, .803], [1.1, .804]]) };
const inward = (p, n, { crest, edge }) => half((n[1] - .2) / .35) * half((crest(p[2]) - Math.abs(p[0])) / (crest(p[2]) - edge(p[2])));
// The rear crest lies beside the foot of the stock wing post, which is black on the sheet from 0.78 m up. So heights there are squeezed in under it.
const underPost = y => y < .70 ? y : .70 + .06 * (1 - Math.exp(-(y - .70) / .06));

const side = p => p[0] < 0 ? -1 : 1;
const door = fender => (p, n) => {
  const k = side(p), a = S.maps.door(k, p[2], p[1]), b = S.maps.bonnet(p[0] + k * fender.shift, p[2])[0], w = inward(p, n, fender);
  const x = a[0] + (b - a[0]) * w, lamp = 556 + Math.max(0, a[1] - 372) * 4; // the bucket under the headlight cover, black on some sheets, starts at 566
  return [k > 0 ? Math.min(x, lamp) : Math.max(x, S.SIZE - lamp), a[1]];
};
// The two pieces of the front fender that moved. Above 0 inside the piece. The two are far apart, so the rest is what lies outside both.
const piece = m => p => Math.min(m.below - p[1], p[2] - m.from, m.to - p[2], Math.abs(p[0]) - m.beyond);
const moved = m => (p, n) => { const k = side(p), [x, y] = door(FRONT)(p, n), [u, v] = S.moved(m, [k > 0 ? x : S.SIZE - x, y]); return mirror(k, [u, v]); };
const flank = p => S.maps.flank(side(p), p[2], underPost(p[1]));
const tail = k => p => S.maps.flank(k, Math.min(2.05, p[2]), underPost(p[1]));
const plain = p => [S.MID + p[0] * 100, S.SIZE * .715 + (p[1] - p[2]) * 20];
const inside = (v, [a, b]) => Math.min(b, Math.max(a, v));
// One zone per rule: `keep` cuts the part along a surface (keep >= 0 stays), `face` picks triangles by their normal, `map` places them.
const RULES = [
  [/^FLARE_[LR]F$/, [{ keep: p => -Math.max(...S.MOVED.map(m => piece(m)(p))), map: door(FRONT) }, ...S.MOVED.map(m => ({ keep: piece(m), map: moved(m) }))]],
  [/^FLARE_[LR]R$/, [{ keep: p => -CUT(p), map: door(REAR) }, { keep: CUT, map: flank }]],
  [/^SILL_[LR]$/, [{ map: p => S.maps.door(side(p), p[2], p[1]) }]],
  [/^AIR_DAM$/, [{ map: p => S.maps.bumper(side(p) * S.round(Math.abs(p[0]), p[2]), p[1]) }]],
  [/^ROOF_SCOOP$/, [{ map: p => S.maps.bonnet(p[0], p[2]) }]],
  [/^REAR_BUMPER$/, [{ keep: p => p[0], map: tail(1) }, { keep: p => -p[0], map: tail(-1) }]],
  [/^REAR_DUCKTAIL$/, [{ face: (p, n) => n[2] > .35, map: p => S.tailBar(p[0], p[1]) }, { face: (p, n) => n[2] <= .35, keep: p => .8 - Math.abs(p[0]), map: p => S.maps.bonnet(p[0], Math.min(1.95, p[2])) }, { face: (p, n) => n[2] <= .35, keep: p => p[0] - .8, map: tail(1) }, { face: (p, n) => n[2] <= .35, keep: p => -p[0] - .8, map: tail(-1) }]],
  [/^REAR_WING_ENDS$/, [{ face: (p, n) => n[0] * side(p) > -.15, map: p => S.fin(side(p), p[2], p[1]) }, { face: (p, n) => n[0] * side(p) <= -.15, map: p => mirror(side(p), [inside(S.FIN_IN[0] + 20 + (p[2] - 1.3) * 90, [S.FIN_IN[0] + 16, S.FIN_IN[2] - 16]), inside(S.FIN_IN[3] - 16 - (p[1] - .8) * 50, [S.FIN_IN[1] + 16, S.FIN_IN[3] - 16])]) }]],
  [/^REAR_WING_FLAP$/, [{ face: (p, n) => .5 * n[2] - .866 * n[1] > -.05, map: p => S.flap(p[0], ((p[2] - 2.169) * .866 + (p[1] - 1.390) * .5) / .125) }, { face: (p, n) => .5 * n[2] - .866 * n[1] <= -.05, map: p => [S.flap(p[0], 0)[0], S.FLAP_TOP] }]],
  [/^TOW_STRAP$/, [{ map: p => mirror(1, [S.STRAP[0] + 24 + p[0] * 8, S.STRAP[1] + 24 - p[1] * 40]) }]],
  [/./, [{ map: plain }]],
];

// Cuts, copies vertices where two zones meet, and adds `sheet` and the UV sections. Any other section (vertex colour) is carried along.
function place(part) {
  if (part.material !== 'paint') return part;
  const zones = RULES.find(([re]) => re.test(part.name))[1], n0 = part.positions.length / 3, extra = Object.entries(part.streams || {}).filter(([k]) => !/^uv/.test(k)).map(([k, a]) => [k, a, a.length / n0]);
  const src = i => [...part.positions.slice(3 * i, 3 * i + 3), ...part.normals.slice(3 * i, 3 * i + 3), ...part.uvs.slice(2 * i, 2 * i + 2), ...extra.flatMap(([, a, m]) => Array.from(a.slice(m * i, m * i + m)))];
  const verts = Array.from({ length: n0 }, (_, i) => src(i)), out = { positions: [], normals: [], uvs: [], indices: [], sheet: [] }, more = extra.map(() => []);
  const put = (v, map) => { const l = Math.hypot(v[3], v[4], v[5]) || 1, n = [v[3] / l, v[4] / l, v[5] / l], at = map(v.slice(0, 3), n); out.positions.push(v[0], v[1], v[2]); out.normals.push(...n); out.uvs.push(v[6], v[7]); out.sheet.push(...at); let o = 8; extra.forEach(([k, , m], i) => { for (let q = 0; q < m; q++) more[i].push(k === 'colour' ? Math.round(v[o + q]) : v[o + q]); o += m; }); return out.positions.length / 3 - 1; };
  for (const { keep, face, map } of zones) {
    const at = new Map(), cuts = new Map(), get = i => { if (!at.has(i)) at.set(i, put(verts[i], map)); return at.get(i); };
    const cut = (a, b) => { const k = a < b ? a + ',' + b : b + ',' + a; if (!cuts.has(k)) { const [i, j] = a < b ? [a, b] : [b, a], f = keep(verts[i]), g = keep(verts[j]), t = f / (f - g); cuts.set(k, put(verts[i].map((q, m) => q + (verts[j][m] - q) * t), map)); } return cuts.get(k); };
    for (let t = 0; t < part.indices.length; t += 3) {
      const T = [part.indices[t], part.indices[t + 1], part.indices[t + 2]];
      if (face) { const m = [0, 1, 2].map(k => T.reduce((s, i) => s + verts[i][3 + k], 0) / 3); if (!face(verts[T[0]], m)) continue; }
      if (!keep || T.every(i => keep(verts[i]) >= 0)) { out.indices.push(...T.map(get)); continue; }
      if (T.every(i => keep(verts[i]) <= 0)) continue;
      const poly = T.flatMap((a, k) => { const b = T[(k + 1) % 3], p = keep(verts[a]), q = keep(verts[b]); return [...(p >= 0 ? [get(a)] : []), ...(p > 0 && q < 0 || p < 0 && q > 0 ? [cut(a, b)] : [])]; });
      for (let k = 1; k + 1 < poly.length; k++) if (new Set([poly[0], poly[k], poly[k + 1]]).size === 3) out.indices.push(poly[0], poly[k], poly[k + 1]);
    }
  }
  const uv = out.sheet.map(v => v / S.SIZE), streams = { uv0: uv, uv2: uv, uv4: uv }; extra.forEach(([k], i) => { streams[k] = k === 'colour' ? Uint8Array.from(more[i]) : more[i]; });
  return { ...part, ...out, streams };
}
module.exports = { place, CUT };
