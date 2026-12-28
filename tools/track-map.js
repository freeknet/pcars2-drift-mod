// Draws tracks/<name>.svg: the venue seen from above (z up the page, not mirrored), the drift line and every prop.
//   node --no-warnings --experimental-ffi tools/track-map.js Drift_Long_Beach [...]
'use strict';
const fs = require('fs'), path = require('path');
const T = require('./track-lib.js'), { MOD, readSpec, loadVenue, build } = require('./track-course.js');

const CLASS = s => T.WALLS.has(s) ? null : [10, 25, 40, 41].includes(s) ? 'kerb' : s === 46 || s === 21 ? 'runoff' : T.PAVED.has(s) ? 'road' : [8, 9, 15, 16].includes(s) ? 'gravel' : null;

function map(given, venue, course) {
  const spec = course.spec, lot = !!course.lap, m = spec.map || {}, near = m.box || (p => { const xs = p.map(c => c.x), zs = p.map(c => c.z); return [Math.min(...xs) - 45, Math.min(...zs) - 25, Math.max(...xs) + 45, Math.max(...zs) + 25]; })(course.line);
  const [x0, z0, x1, z1] = near, k = m.scale || Math.min(5, 1300 / (x1 - x0), 1900 / (z1 - z0)), W = (x1 - x0) * k, H = (z1 - z0) * k, top = 64, side = 330;
  const P = (x, z) => [+((x - x0) * k).toFixed(1), +((z1 - z) * k).toFixed(1)], inside = v => v.some(p => p[0] > x0 - 5 && p[0] < x1 + 5 && p[2] > z0 - 5 && p[2] < z1 + 5);
  // Half-pixel whole numbers keep the file small.
  const areas = { gravel: [], runoff: [], road: [], kerb: [] }; // everything else is the background
  for (const t of venue.ground.triangles) { const c = CLASS(t.surface); if (!areas[c] || !inside(t.v)) continue; const [a, b, d] = t.v.map(p => P(p[0], p[2]).map(v => Math.round(v * 2))), n = (p, q) => `${q[0] - p[0]} ${q[1] - p[1]}`; if ((b[0] - a[0]) * (d[1] - a[1]) !== (b[1] - a[1]) * (d[0] - a[0])) areas[c].push(`M${a.join(' ')}l${n(a, b)} ${n(b, d)}z`); }
  const seen = new Set(), walls = [];
  for (const [a, b, c, d] of venue.walls.segments) { if (!inside([[a, 0, b], [c, 0, d]])) continue; const s = [P(a, b).join(' '), P(c, d).join(' ')].sort().join('L'); if (!seen.has(s)) { seen.add(s); walls.push('M' + s); } }
  const o = [], text = (x, y, s, c = 't') => o.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" class="${c}">${s}</text>`);
  o.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${(W + side).toFixed(0)} ${(H + top).toFixed(0)}" font-family="Segoe UI, Arial, sans-serif">
<style>.t{font-size:13px;fill:#1c2430}.h{font-size:22px;font-weight:600;fill:#1c2430}.b{font-size:13px;font-weight:600;fill:#1c2430}.id{font-size:13px;font-weight:700;fill:#10151d;stroke:#fff;stroke-width:3.5px;paint-order:stroke}.g{stroke:#8a93a3;stroke-width:.5;stroke-dasharray:2 5}.gl{font-size:10px;fill:#5d6675}</style>
<rect width="100%" height="100%" fill="#f7f8fa"/>`);
  text(16, 28, spec.title, 'h'); text(16, 50, `On stock ${venue.stock}, ${lot ? 'lap round the lot' : 'drift line'} ${course.length} m, ${course.added.length} props added, ${course.kept.length} stock props kept, ${course.removed} removed. Grid in metres.`);
  o.push(`<svg x="0" y="${top}" width="${W.toFixed(0)}" height="${H.toFixed(0)}"><rect width="100%" height="100%" fill="#dbe7d4"/>`);
  const fill = { gravel: '#e6d8b0', runoff: '#9ba2b4', road: '#7b808a', kerb: '#e39a4c' };
  for (const c in areas) if (areas[c].length) o.push(`<path d="${areas[c].join('')}" fill="${fill[c]}" stroke="${fill[c]}" transform="scale(.5)"/>`);
  o.push(`<path d="${walls.join('')}" fill="none" stroke="#b3261e" stroke-width="1.1"/>`);
  for (const g of spec.seen || []) o.push(`<path d="M${g.corners.map(c => P(...c).join(' ')).join('L')}Z" fill="#6d4aa0" fill-opacity=".35" stroke="#6d4aa0"/>`);
  for (const g of spec.rings || []) { const [x, y] = P(...g.at); o.push(`<circle cx="${x}" cy="${y}" r="${g.r * k}" fill="none" stroke="#fff" stroke-dasharray="6 6"/>`); }
  const step = k > 3 ? 20 : 50;
  for (let x = Math.ceil(x0 / step) * step; x < x1; x += step) { const [a] = P(x, 0); o.push(`<path class="g" d="M${a} 0V${H.toFixed(0)}"/>`); text(a + 3, 11, x, 'gl'); }
  for (let z = Math.ceil(z0 / step) * step; z < z1; z += step) { const b = P(0, z)[1]; o.push(`<path class="g" d="M0 ${b}H${W.toFixed(0)}"/>`); text(3, b - 3, z, 'gl'); }
  o.push(`<path d="${venue.ai.map((w, i, A) => (i && Math.hypot(w.pos[0] - A[i - 1].pos[0], w.pos[2] - A[i - 1].pos[2]) < 30 ? 'L' : 'M') + P(w.pos[0], w.pos[2]).join(' ')).join('')}" fill="none" stroke="#2f6fde" stroke-width="1" stroke-dasharray="3 4" opacity=".75"/>`);
  for (const [i, { pos: [x, , z], ori: [, h] }] of course.places.entries()) { const [a, b] = P(x, z); o.push(`<path d="M${(-2.3 * k).toFixed(1)} ${-k}H${(1.6 * k).toFixed(1)}L${(2.3 * k).toFixed(1)} 0L${(1.6 * k).toFixed(1)} ${k}H${(-2.3 * k).toFixed(1)}Z" fill="${i ? 'none' : '#fff'}" stroke="#fff" transform="translate(${a} ${b}) rotate(${(Math.atan2(Math.cos(h), -Math.sin(h)) * 180 / Math.PI).toFixed(1)})"><title>start place ${i}</title></path>`); }
  const L = course.line.map(c => P(c.x, c.z));
  o.push(`<path d="M${L.map(p => p.join(' ')).join('L')}" fill="none" stroke="#ffd338" stroke-width="3.2" stroke-linejoin="round"/>`);
  for (let i = 40; i < L.length - 6; i += 60) { const d = course.dir(i), a = Math.atan2(-d[1], d[0]) * 180 / Math.PI; o.push(`<path d="M-5-5L6 0L-5 5Z" fill="#10151d" transform="translate(${L[i].join(' ')}) rotate(${a.toFixed(0)})"/>`); }
  const colour = Object.fromEntries(spec.groups.map(g => [g.id, { gate: '#0b7a3b', clip: '#d1007a', zone: '#5b2bd9', marker: '#0b5fa5' }[g.kind]])), r = Math.max(3, 0.6 * k);
  for (const p of course.kept) { const [x, y] = P(p.m[12], p.m[14]); o.push(`<circle cx="${x}" cy="${y}" r="${(r * 0.7).toFixed(1)}" fill="#fff" stroke="#c2410c" stroke-width="1"><title>${p.name}</title></circle>`); }
  for (const p of course.added) { const [x, y] = P(p.x, p.z); o.push(`<circle cx="${x}" cy="${y}" r="${r.toFixed(1)}" fill="${colour[p.group]}" stroke="#fff" stroke-width=".8"><title>${p.group} ${p.model} ${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}</title></circle>`); }
  for (const g of spec.groups) { // label on the side away from the drift line
    const q = course.added.filter(p => p.group === g.id), c = q[q.length >> 1];
    if (g.kind === 'marker') { const [x, y] = P(c.x, c.z); o.push(`<text x="${x}" y="${y - 14}" text-anchor="middle" class="id">${g.id}</text>`); continue; }
    const n = course.line[course.spot([c.x, c.z])], d = Math.hypot(c.x - n.x, c.z - n.z) || 1, [x, y] = P(c.x + (c.x - n.x) / d * 16 / k, c.z + (c.z - n.z) / d * 16 / k);
    o.push(`<text x="${x}" y="${(y + 4).toFixed(1)}" text-anchor="${c.x < n.x - 0.3 * d ? 'end' : c.x > n.x + 0.3 * d ? 'start' : 'middle'}" class="id">${g.id}</text>`);
  }
  o.push('</svg>');
  let y = top + 14; const X = W + 18, row = (mark, s, c) => { o.push(mark.replace('@', y - 4)); text(X + 22, y, s, c); y += 20; };
  const dot = (f, s = '#fff') => `<circle cx="${(X + 7).toFixed(0)}" cy="@" r="5" fill="${f}" stroke="${s}"/>`, dash = (c, e = '') => `<path d="M${X.toFixed(0)} @h15" stroke="${c}" stroke-width="3" ${e}/>`;
  row(dash('#ffd338'), lot ? 'lap round the lot, arrows show direction' : 'drift line, arrows show direction'); row(dash('#2f6fde', 'stroke-dasharray="3 3"'), 'stock AI line'); row(dash('#b3261e'), 'barrier');
  if (course.places.length) row(dot('#fff', '#8a93a3'), 'start places, the car stands on the filled one');
  row(dot('#0b7a3b'), 'gate'); row(dot('#d1007a'), lot ? 'inner cones' : 'inner clipping point (3 cones)'); row(dot('#5b2bd9'), lot ? 'outer cones, slalom, edge' : 'outer zone, cones on its far side'); if (spec.groups.some(g => g.kind === 'marker')) row(dot('#0b5fa5'), 'practice post'); row(dot('#fff', '#c2410c'), 'stock prop, kept'); if (spec.seen) row(dash('#6d4aa0'), 'seen, but the car drives through it');
  y += 10;
  for (const g of spec.groups) {
    const q = course.added.filter(p => p.group === g.id); text(X, y, `${g.id}  (${q.length})`, 'b'); y += 16;
    const words = g.note.split(' '); let l = ''; for (const w of [...words, null]) { if (w === null || (l + ' ' + w).length > 46) { text(X, y, l); y += 16; l = w || ''; } else l = l ? l + ' ' + w : w; }
    y += 5;
  }
  o.push('</svg>');
  const h = Math.max(H + top, y + 10); // the legend may be taller than the map
  return o.join('\n').replace(/viewBox="0 0 (\S+) \S+"/, `viewBox="0 0 $1 ${h.toFixed(0)}" width="$1" height="${h.toFixed(0)}"`);
}
module.exports = { map };

if (require.main === module) for (const name of process.argv.slice(2)) {
  const spec = readSpec(name), venue = loadVenue(spec.stock), c = build(spec, venue), file = path.join(MOD, 'tracks', name + '.svg');
  fs.writeFileSync(file, map(spec, venue, c));
  console.log(`${name}: drift line ${c.length} m, nearest barrier ${c.tight.toFixed(2)} m, narrowest ${c.narrowest.free.toFixed(1)} m at ${c.narrowest.x.toFixed(0)}, ${c.narrowest.z.toFixed(0)}, ${c.added.length} added, ${c.kept.length} kept, ${c.removed} removed, svg ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
  for (const e of c.errors) console.log('  PROBLEM ' + e);
  if (c.errors.length) process.exitCode = 1;
}
