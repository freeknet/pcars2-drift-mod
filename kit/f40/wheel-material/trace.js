// Small ray tracer over a list of triangles, for the baked shadows (make-textures.js) and the pictures (preview.js).
//   const t = tracer(soup)     soup: Float32Array, nine numbers per triangle
//   t.first(o, d, max)         nearest triangle on the ray, or -1. Then t.t is the distance, t.u and t.v the place on it (weights of corner 2 and 3)
//   t.blocked(o, d, max)       true as soon as anything is in the way
//   soupOf(parts)              the triangles of contract parts (kit/CONTRACT.md) as such a list
'use strict';
function soupOf(parts) { const n = parts.reduce((s, p) => s + p.indices.length, 0), out = new Float32Array(3 * n); let k = 0; for (const p of parts) for (const i of p.indices) { out[k++] = p.positions[3 * i]; out[k++] = p.positions[3 * i + 1]; out[k++] = p.positions[3 * i + 2]; } return out; }

function tracer(soup) {
  const n = soup.length / 9, order = Uint32Array.from({ length: n }, (_, i) => i), mid = new Float32Array(3 * n), lo = new Float32Array(3 * n), hi = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const a = soup[9 * i + k], b = soup[9 * i + 3 + k], c = soup[9 * i + 6 + k]; lo[3 * i + k] = Math.min(a, b, c); hi[3 * i + k] = Math.max(a, b, c); mid[3 * i + k] = (lo[3 * i + k] + hi[3 * i + k]) / 2; }
  // Boxes in one list: six numbers each, then first child (or first triangle) and the number of triangles (0 for a box with children).
  const box = [], link = [], grow = (b, i) => { for (let k = 0; k < 3; k++) { if (lo[3 * i + k] < b[k]) b[k] = lo[3 * i + k]; if (hi[3 * i + k] > b[3 + k]) b[3 + k] = hi[3 * i + k]; } }, empty = () => [9e9, 9e9, 9e9, -9e9, -9e9, -9e9], area = b => { const x = b[3] - b[0], y = b[4] - b[1], z = b[5] - b[2]; return x < 0 ? 0 : x * y + y * z + z * x; };
  const make = (at, from, to) => {
    const b = empty(), c = empty(); for (let i = from; i < to; i++) { const q = order[i]; grow(b, q); for (let k = 0; k < 3; k++) { c[k] = Math.min(c[k], mid[3 * q + k]); c[3 + k] = Math.max(c[3 + k], mid[3 * q + k]); } } for (let k = 0; k < 6; k++) box[6 * at + k] = b[k];
    let best = [(to - from) * area(b), -1]; const B = 12;
    if (to - from > 4) for (let k = 0; k < 3; k++) { const w = c[3 + k] - c[k]; if (w < 1e-9) continue; const bins = Array.from({ length: B }, () => [0, empty()]); for (let i = from; i < to; i++) { const q = order[i], j = Math.min(B - 1, Math.floor((mid[3 * q + k] - c[k]) / w * B)); bins[j][0]++; grow(bins[j][1], q); }
      const join = (a, d) => [Math.min(a[0], d[0]), Math.min(a[1], d[1]), Math.min(a[2], d[2]), Math.max(a[3], d[3]), Math.max(a[4], d[4]), Math.max(a[5], d[5])], right = []; let r = empty(), m = 0; for (let j = B - 1; j > 0; j--) { r = join(r, bins[j][1]); m += bins[j][0]; right[j] = m * area(r); }
      let l = empty(), s = 0; for (let j = 0; j < B - 1; j++) { l = join(l, bins[j][1]); s += bins[j][0]; const cost = s * area(l) + right[j + 1] + area(b); if (s && s < to - from && cost < best[0]) best = [cost, k, c[k] + (j + 1) / B * w]; } }
    if (best[1] < 0) { link[2 * at] = from; link[2 * at + 1] = to - from; return; }
    let i = from, j = to - 1; while (i <= j) if (mid[3 * order[i] + best[1]] < best[2]) i++; else { const q = order[i]; order[i] = order[j]; order[j--] = q; } if (i === from || i === to) i = (from + to) >> 1;
    const child = box.length / 6; for (let k = 0; k < 12; k++) box.push(0); link.push(0, 0, 0, 0); link[2 * at] = child; link[2 * at + 1] = 0; make(child, from, i); make(child + 1, i, to);
  };
  for (let k = 0; k < 6; k++) box.push(0); link.push(0, 0); make(0, 0, n);
  const BOX = Float32Array.from(box), LINK = Uint32Array.from(link), T = new Float32Array(9 * n), stack = new Int32Array(128);
  for (let i = 0; i < n; i++) { const s = 9 * order[i]; for (let k = 0; k < 3; k++) { T[9 * i + k] = soup[s + k]; T[9 * i + 3 + k] = soup[s + 3 + k] - soup[s + k]; T[9 * i + 6 + k] = soup[s + 6 + k] - soup[s + k]; } }
  const self = { t: 0, u: 0, v: 0, first: (o, d, max = 1e9) => run(o, d, max, false), blocked: (o, d, max = 1e9) => run(o, d, max, true) >= 0 };
  function enter(at, ox, oy, oz, ix, iy, iz, max) { const b = 6 * at, x0 = (BOX[b] - ox) * ix, x1 = (BOX[b + 3] - ox) * ix, y0 = (BOX[b + 1] - oy) * iy, y1 = (BOX[b + 4] - oy) * iy, z0 = (BOX[b + 2] - oz) * iz, z1 = (BOX[b + 5] - oz) * iz, near = Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), 0), far = Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)); return near <= far && near < max ? near : -1; }
  function run(o, d, max, any) {
    const ox = o[0], oy = o[1], oz = o[2], dx = d[0] || 1e-12, dy = d[1] || 1e-12, dz = d[2] || 1e-12, ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let top = 0, found = -1; stack[top++] = 0;
    while (top) {
      const at = stack[--top], first = LINK[2 * at], count = LINK[2 * at + 1];
      if (!count) { const a = enter(first, ox, oy, oz, ix, iy, iz, max), b = enter(first + 1, ox, oy, oz, ix, iy, iz, max); if (a >= 0 && b >= 0) { if (a < b) { stack[top++] = first + 1; stack[top++] = first; } else { stack[top++] = first; stack[top++] = first + 1; } } else if (a >= 0) stack[top++] = first; else if (b >= 0) stack[top++] = first + 1; continue; }
      for (let i = first; i < first + count; i++) {
        const q = 9 * i, ax = T[q + 3], ay = T[q + 4], az = T[q + 5], bx = T[q + 6], by = T[q + 7], bz = T[q + 8], px = dy * bz - dz * by, py = dz * bx - dx * bz, pz = dx * by - dy * bx, det = ax * px + ay * py + az * pz; if (det > -1e-14 && det < 1e-14) continue;
        const f = 1 / det, sx = ox - T[q], sy = oy - T[q + 1], sz = oz - T[q + 2], u = (sx * px + sy * py + sz * pz) * f; if (u < 0 || u > 1) continue; const cx = sy * az - sz * ay, cy = sz * ax - sx * az, cz = sx * ay - sy * ax, v = (dx * cx + dy * cy + dz * cz) * f; if (v < 0 || u + v > 1) continue;
        const t = (bx * cx + by * cy + bz * cz) * f; if (t > 0 && t < max) { max = t; found = order[i]; self.t = t; self.u = u; self.v = v; if (any) return found; }
      }
    }
    return found;
  }
  return self;
}
module.exports = { tracer, soupOf };
