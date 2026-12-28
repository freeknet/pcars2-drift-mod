// The painted part of the 1950s dressing, a pattern of our own: a cream spear along fenders and doors with a chrome edge and a teal line
// under it, and the two-tone scoop. paint/make.js calls draw(sheet) last, if it is switched on (see dressing.js). How a LOOK is made: the head of make.js.
'use strict';
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, PX = 700, line = 1.1 / PX;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const cover = d => clamp(0.5 - d / line); // share of a pixel inside a shape, d = distance to its edge, negative inside

// ---- the spear on the side: blunt behind the front wheel, a slow swing over the door, a needle before the rear wheel ----
const FROM = -0.835, TO = 0.985;
const middle = z => { const t = (z - FROM) / (TO - FROM); return 0.655 + 0.018 * t + 0.014 * Math.sin(Math.PI * t); }, half = z => { const t = clamp((z - FROM) / (TO - FROM)); return 0.0300 * Math.sqrt(clamp(t / 0.045)) * (1 - t) ** 0.85; };
function spear(L, z, y) { // looks from the outside in: chrome edge, cream, and a teal line that leaves the spear below
  const h = half(z), m = middle(z), t = (z - FROM) / (TO - FROM), end = Math.max(FROM - z, z - TO), d = Math.max(Math.abs(y - m) - h, end), out = [];
  const low = m - h - 0.0125 - 0.004 * t, w = 0.0032 * (1 - smooth(0.80, 1.0, t)) * smooth(0.03, 0.10, t), teal = Math.max(Math.abs(y - low) - w, end); if (w > 0.0003) out.push([L.teal, cover(teal)]);
  out.push([L.chrome, cover(d - 0.0036)], [L.cream, cover(d)]); return out;
}
// Several looks on one pixel: the last one lies on top. The sheet takes one look and one amount, so they are mixed here first.
function stack(list) {
  let look = null, all = 0; for (const [l, a] of list) { if (a <= 0) continue; if (!look) { look = l; all = a; continue; } const sum = a + all * (1 - a), k = a / sum, m = (p, q) => p.map((v, i) => v + (q[i] - v) * k); look = { d: m(look.d, l.d), s: m(look.s, l.s), g: look.g + (l.g - look.g) * k, metal: look.metal + (l.metal - look.metal) * k, grain: look.grain + (l.grain - look.grain) * k }; all = sum; }
  return look ? [look, all] : null;
}

// ---- the scoop, laid flat: a runs from the mouth to the point (0 to 1.4), b across (middle 0.5). Teal, with a cream flash low on each side ----
function scoop(L, a, b) {
  const t = clamp((a - 0.02) / 1.36), s = Math.abs(b - 0.5) / 0.44, low = 0.86 + 0.02 * t, wide = 0.085 * Math.sqrt(clamp(t / 0.05)) * (1 - t) ** 0.6, d = (Math.abs(s - low) - wide) * 0.44;
  return stack([[L.teal, 1], [L.chrome, cover((d - 0.0050) / 1.6)], [L.cream, cover(d / 1.6)]]);
}
exports.draw = sheet => {
  const L = { ...sheet.LOOK, chrome: { ...sheet.LOOK.chrome } };
  for (const v of ['left', 'right']) sheet.view(v, (z, y) => z < FROM - 0.02 || z > TO + 0.02 || y < 0.60 || y > 0.72 ? null : stack(spear(L, z, y)));
  sheet.box('scoop', (a, b) => scoop(L, a, b));
};
