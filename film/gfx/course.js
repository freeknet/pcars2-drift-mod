// The map of Drift Yard as a measured drawing, and the same drawing small in the corner with the car on it. Everything in it comes out of
// maps/Drift_Yard.line.json (the driving line) and build/film/data/Drift_Yard.json (cones, bends, paint, trees: node --no-warnings film/data.js map).
//   { mode: 'draw' }   The lot, its measures, then the line of Seven Swings drives itself, closes at `close` (3.333 s, two bars) and goes to the corner at the end.
//        back: true (dark to the end), a number (the dark ground goes away at this second: put it on the crane picture) or false (never dark, thin lines)
//        from: 0, total: length of the layer. To split the drawing over two layers: { from: 3.333, total: 6.667, back: false } goes on where the first one stopped
//        end: 'mini' (shrinks into the corner where mode 'mini' stands, from second `land`, by itself one second before the end), 'fade' or 'hold'
//             numbers: false leaves out the two counters (lower left) and the table (lower right)
//   { mode: 'mini', csv: '20261227-…', from: 14.2, accent, joined: true }   csv or file = recording made by film/data.js, from = its second at t = 0, speed as in `telemetry`, joined: no way in, after mode 'draw', end: 'hold' = no way out
// The curtain on the line is the planned slide angle: 32 degrees are 26 m high. The head of the line moves with the planned speed of every place, so it is slower in the hairpin.
(() => {
  const LIME = [198, 255, 26], WHITE = [244, 241, 234], BEAT = 25 / 60, CLOSE = 200 / 60, TALL = 26 / 32, FONT = 'Bahnschrift, "Arial Narrow", sans-serif';
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, part = (t, a, d) => clamp((t - a) / d), out = x => 1 - (1 - x) ** 4, soft = x => x * x * x * (x * (6 * x - 15) + 10), over = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
  const mix = (a, b, t) => a.map((v, i) => Math.round(lerp(v, b[i], t))), rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${clamp(a).toFixed(3)})`, hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const json = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`no ${u}: run node --no-warnings film/data.js`); return r.json(); }, place = n => n.includes('/') ? (n.startsWith('/') ? n : '/' + n) : `/build/film/data/${n.replace(/\.(csv|json)$/, '')}.json`;
  const STAND = { 2: [0.42, 25], 4: [0.5, 14], 5: [0.36, 14] }; // number of the large drawing: share of the bend, metres from the line. Elsewhere it would cover the curtain of a neighbour
  let M, L, N, when; const runs = {};

  // ---- camera: looks at x, z on the ground from `d` metres away. yaw = compass, pitch = down. cx, cy: where that place is in the picture ----
  const WIDE = { x: 0, z: -8, yaw: 0.40, pitch: 0.70, d: 1170, f: 1760, cx: 1110, cy: 410 }, NEAR = { x: 72, z: 2, yaw: 0.08, pitch: 0.80, d: 565, f: 1760, cx: 1075, cy: 510 }, AWAY = { x: 76, z: 0, yaw: -0.17, pitch: 0.86, d: 600, f: 1760, cx: 1075, cy: 530 }, MINI = { x: 96, z: 2, yaw: 0, pitch: 0.96, d: 1190, f: 1760, cx: 296, cy: 816 };
  const between = (a, b, t) => Object.fromEntries(Object.keys(a).map(k => [k, k === 'd' ? Math.exp(lerp(Math.log(a[k]), Math.log(b[k]), t)) : lerp(a[k], b[k], t)]));
  function camera(p) {
    const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), sp = Math.sin(p.pitch), cp = Math.cos(p.pitch), ex = p.x - p.d * cp * sy, ez = p.z - p.d * cp * cy, ey = p.d * sp;
    const C = (x, z, y = 0) => { const a = x - ex, b = y - ey, c = z - ez, ahead = a * sy + c * cy, k = p.f / Math.max(1, ahead * cp - b * sp); return [p.cx + k * (a * cy - c * sy), p.cy - k * (ahead * sp + b * cp), k]; }; C.flat = sp; return C;
  }
  const trace = (g, C, pts, y = 0) => pts.forEach(([x, z], i) => { const q = C(x, z, y); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); });
  const at = s => { const n = L.length, u = ((s % n) + n) % n, i = Math.floor(u), t = u - i, a = L[i], b = L[(i + 1) % n]; return { x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), h: a[2] + Math.atan2(Math.sin(b[2] - a[2]), Math.cos(b[2] - a[2])) * t, a: lerp(a[5], b[5], t) }; };

  // ---- letters ----
  function type(g, s, x, y, { size = 20, weight = 400, wide = 'condensed', gap = 0, color = WHITE, a = 1, align = 'left', cell = 0 } = {}) {
    g.font = `${weight} ${size}px ${FONT}`; g.fontStretch = wide; g.letterSpacing = `${gap}px`; g.fillStyle = rgba(color, a); g.textBaseline = 'alphabetic';
    if (cell) { g.textAlign = 'center'; [...s].forEach((c, i) => g.fillText(c, x + (i + 0.5) * cell, y)); return s.length * cell; } // digits in fixed places, so that a running number does not shake
    g.textAlign = 'left'; const w = g.measureText(s).width - gap; g.fillText(s, align === 'right' ? x - w : align === 'center' ? x - w / 2 : x, y); return w;
  }
  // Text rises out of a line at its foot
  function rise(g, k, x, y, w, h, draw) { if (k <= 0) return; g.save(); g.beginPath(); g.rect(x, y - h, w, h * 1.28); g.clip(); g.translate(0, (1 - k) * h * 1.25); draw(); g.restore(); }
  // Text painted on the ground: each letter gets the slant of its own place
  function painted(g, C, s, x, z, turn, size, a, weight = 600) {
    g.font = `${weight} 100px ${FONT}`; g.fontStretch = 'condensed'; g.letterSpacing = '0px'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = rgba(WHITE, a);
    const m = size / 100, w = [...s].map(c => g.measureText(c).width * m + size * 0.05), dx = Math.sin(turn), dz = Math.cos(turn); let u = -w.reduce((p, v) => p + v, 0) / 2;
    [...s].forEach((c, i) => { const cx = x + dx * (u + w[i] / 2), cz = z + dz * (u + w[i] / 2), o = C(cx, cz), r = C(cx + dx, cz + dz), d = C(cx + dz, cz - dx); u += w[i]; g.save(); g.transform((r[0] - o[0]) * m, (r[1] - o[1]) * m, (d[0] - o[0]) * m, (d[1] - o[1]) * m, o[0], o[1]); g.fillText(c, 0, 0); g.restore(); });
  }

  // ---- the lot ----
  function lot(g, C, T, dark, w) { // dark: 1 = on our dark ground, w: 1 = thin, over a picture
    const [X, Z] = M.size.map(v => v / 2), shade = (1 - w) * 0.9 + 0.1, corners = [[-X, -Z], [-X, Z], [X, Z], [X, -Z]];
    if (dark > 0) {
      const o = C(-X, -Z), e = C(X, Z), f = g.createLinearGradient(o[0], o[1], e[0], e[1]); f.addColorStop(0, `rgba(36,40,46,${dark * out(part(T, -0.2, 1))})`); f.addColorStop(1, `rgba(17,19,22,${dark * out(part(T, 0.1, 1))})`); g.fillStyle = f; g.beginPath(); trace(g, C, corners); g.fill();
      g.lineWidth = 1; g.strokeStyle = rgba(WHITE, 0.045 * dark * part(T, 0.1, 0.8)); g.beginPath(); for (let x = -X + 20; x < X; x += 20) trace(g, C, [[x, -Z], [x, Z]]); for (let z = -Z + 20; z < Z; z += 20) trace(g, C, [[-X, z], [X, z]]); g.stroke();
    }
    // The paint comes with a light that runs over the lot from the near corner
    const front = lerp(-60, 900, soft(part(T, -0.45, 2.0))), rows = new Map(), put = (key, draw) => { let p = rows.get(key); if (!p) rows.set(key, p = new Path2D()); draw(p); };
    const lit = (x, z) => { const d = front - Math.hypot(x + X, z + Z); return d < 0 ? 0 : Math.round((clamp(d / 40) * (0.3 + 0.7 * Math.exp(-d / 130))) * 12); };
    if (w < 1) for (const [kind, ...p] of M.paint) { const k = lit(p[0], p[1]); if (k) put(kind * 100 + k, q => { for (let i = 0; i < p.length; i += 2) { const c = C(p[i], p[i + 1]); i ? q.lineTo(c[0], c[1]) : q.moveTo(c[0], c[1]); } }); }
    for (const [key, p] of rows) { const k = (key % 100) / 12; g.lineWidth = key >= 200 ? 1 : key >= 100 ? 1.3 : 1.1; g.strokeStyle = key >= 100 && key < 200 ? rgba(LIME, 0.62 * k * (1 - w)) : rgba(WHITE, 0.62 * k * (1 - w)); g.stroke(p); }
    if (w < 1) { // what stands round and on it: trees as rings, lamps as poles of their real 15 m, sheds, vans and containers as boxes
      g.lineWidth = 1; g.beginPath(); for (const [x, z, s, tree] of M.trees) if (lit(x, z)) { const c = C(x, z), r = (tree ? 3.4 : 1.4) * s * c[2]; g.moveTo(c[0] + r, c[1]); g.ellipse(c[0], c[1], r, r * C.flat, 0, 0, 7); } g.strokeStyle = rgba(WHITE, 0.13 * shade); g.stroke();
      g.beginPath(); for (const [x, z] of M.masts) { const k = out(part(front - Math.hypot(x + X, z + Z), 0, 200)); if (k > 0) { const a = C(x, z), b = C(x, z, 15 * k); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.moveTo(b[0] + 2, b[1]); g.arc(b[0], b[1], 2, 0, 7); } } g.strokeStyle = rgba(WHITE, 0.5 * shade * (1 - w)); g.stroke();
      g.beginPath(); for (const [x, z, turn, bw, bh, bl, base] of M.boxes) { const k = out(part(front - Math.hypot(x + X, z + Z), 0, 200)); if (k <= 0) continue; const s = Math.sin(turn * Math.PI / 180), c = Math.cos(turn * Math.PI / 180), q = [[-bw, -bl], [-bw, bl], [bw, bl], [bw, -bl]].map(([a, b]) => [x + (a * c + b * s) / 2, z + (b * c - a * s) / 2]); for (const y of [base, base + bh * k]) trace(g, C, [...q, q[0]], y); for (const [a, b] of q) { const o = C(a, b, base), p = C(a, b, base + bh * k); g.moveTo(o[0], o[1]); g.lineTo(p[0], p[1]); } } g.strokeStyle = rgba(WHITE, 0.42 * shade * (1 - w)); g.stroke();
    }
    // The edge grows from the near corner both ways and closes at the far one
    const half = X * 2 + Z * 2, grow = soft(part(T, -0.42, 1.15)) * half, ways = [[[-X, -Z], [X, -Z], [X, Z]], [[-X, -Z], [-X, Z], [X, Z]]];
    for (const [y, inset, a, lw] of [[0, 0, 0.95, 2.2], [2.9, 3, 0.34, 1]]) { g.beginPath(); for (const way of ways) { let left = grow, p = way[0]; const q = [p]; for (const n of way.slice(1)) { const d = Math.hypot(n[0] - p[0], n[1] - p[1]), t = Math.min(1, left / d); q.push([lerp(p[0], n[0], t), lerp(p[1], n[1], t)]); left -= d; p = n; if (left <= 0) break; } trace(g, C, q.map(([x, z]) => [x * (1 - inset / X), z * (1 - inset / Z)]), y); } if (w > 0.05) { g.lineWidth = lw + 2.5; g.strokeStyle = `rgba(8,9,10,${0.3 * w * a})`; g.stroke(); } g.lineWidth = lw * lerp(1, 0.75, w); g.strokeStyle = rgba(WHITE, a * lerp(1, 0.55, w)); g.stroke(); }
  }

  // ---- 640 m and 420 m ----
  function measures(g, C, T, a) {
    const [X, Z] = M.size.map(v => v / 2), draw = (from, dir, side, long, t0, turn) => { // from a corner, along dir, `side` points away from the lot
      const k = out(part(T, t0, 0.95)); if (k <= 0 || a <= 0) return; const pt = (u, v) => [from[0] + dir[0] * u + side[0] * v, from[1] + dir[1] * u + side[1] * v], far = 27, len = long * k, mid = 78 * out(part(T, t0 + 0.1, 0.6));
      g.lineWidth = 1.4; g.strokeStyle = rgba(WHITE, 0.8 * a); g.beginPath(); const text = Math.min(len / 2, mid / 2 + 6);
      trace(g, C, [pt(0, 5), pt(0, 5 + (far + 1) * k)]); trace(g, C, [pt(len, 5), pt(len, 5 + (far + 1) * k)]); trace(g, C, [pt(0, far), pt(len / 2 - text, far)]); trace(g, C, [pt(len / 2 + text, far), pt(len, far)]); g.stroke();
      g.beginPath(); for (let u = 20; u < len - 1; u += 20) trace(g, C, [pt(u, 2.5), pt(u, u % 100 ? 6 : 11)]); g.strokeStyle = rgba(WHITE, 0.45 * a); g.stroke(); // a mark every 20 m, a long one every 100
      g.fillStyle = rgba(WHITE, a); for (const [u, s] of [[0, 1], [len, -1]]) { g.beginPath(); trace(g, C, [pt(u, far), pt(u + s * 13, far - 2.6), pt(u + s * 13, far + 2.6)]); g.fill(); }
      const [tx, tz] = pt(len / 2, far); painted(g, C, `${Math.round(len)} m`, tx, tz, turn, 32, a * part(T, t0 + 0.08, 0.2));
    };
    draw([-X, -Z], [1, 0], [0, -1], M.size[0], 0, Math.PI / 2); draw([-X, -Z], [0, 1], [-1, 0], M.size[1], 0.16, 0);
  }

  // ---- the line ----
  const tone = a => mix(WHITE, LIME, clamp(Math.abs(a) / 32) ** 0.7);
  function curtain(g, C, head, tall, a, hot, fill = 1) { // the planned slide angle as a wall on the line
    if (tall <= 0.01 || a <= 0.01) return; const S = Math.floor(head), H = [], G = []; for (let s = 0; s <= S; s += 2) { const p = L[Math.min(s, N - 1)], up = clamp((head - s) / 26), y = Math.abs(p[5]) * TALL * tall * over(up); G.push(C(p[0], p[1])); H.push(C(p[0], p[1], y)); }
    if (fill > 0.01) for (let i = 1; i < G.length; i++) { const v = Math.abs(L[Math.min(2 * i, N - 1)][5]) / 32; if (v < 0.02) continue; const f = g.createLinearGradient(0, H[i][1], 0, G[i][1]), near = Math.exp(-(head - 2 * i) / 45) * hot; f.addColorStop(0, rgba(LIME, a * (0.3 + 0.4 * near) * v * fill)); f.addColorStop(1, rgba(LIME, a * 0.02)); g.fillStyle = f; g.beginPath(); g.moveTo(G[i - 1][0], G[i - 1][1]); g.lineTo(H[i - 1][0], H[i - 1][1]); g.lineTo(H[i][0], H[i][1]); g.lineTo(G[i][0], G[i][1]); g.fill(); }
    g.beginPath(); for (let i = 0; i < G.length; i += 3) if (Math.abs(L[Math.min(2 * i, N - 1)][5]) > 1) { g.moveTo(G[i][0], G[i][1]); g.lineTo(H[i][0], H[i][1]); } g.lineWidth = 1; g.strokeStyle = rgba(LIME, 0.42 * a * lerp(0.35, 1, fill)); g.stroke();
    g.beginPath(); H.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.lineWidth = 1.5; g.strokeStyle = rgba(LIME, 0.9 * a); g.stroke();
  }
  function ribbon(g, C, head, { wide = 1, px = 0, a = 1, hot = 1, under = 0, color, flash = 0 }) {
    const S = Math.min(N, Math.floor(head)), pts = []; for (let s = 0; s <= S; s++) { const p = L[s % N]; pts.push(C(p[0], p[1])); } if (head < N) { const p = at(head); pts.push(C(p.x, p.z)); } if (pts.length < 2) return; g.lineJoin = 'round';
    if (under) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.lineWidth = (px || 3) + 4; g.strokeStyle = `rgba(8,9,10,${under})`; g.stroke(); }
    g.lineCap = 'butt'; for (let i = 0; i < pts.length - 1; i += 2) { const p = L[Math.min(i, N - 1)], near = Math.exp(-(head - i) / 22) * hot, j = Math.min(i + 2, pts.length - 1); g.strokeStyle = rgba(mix(color ? color(p[5]) : tone(p[5]), [255, 255, 255], clamp(near * 0.85 + flash * 0.8)), a); g.lineWidth = Math.max(1.6, lerp((1.0 + 2.1 * Math.abs(p[5]) / 32) * pts[i][2] * (1 + flash * 0.5), px, 1 - wide)); g.beginPath(); g.moveTo(pts[i][0], pts[i][1]); g.lineTo(pts[i + 1][0], pts[i + 1][1]); if (j > i + 1) g.lineTo(pts[j][0], pts[j][1]); if (pts[j + 1]) g.lineTo(lerp(pts[j][0], pts[j + 1][0], 0.12), lerp(pts[j][1], pts[j + 1][1], 0.12)); g.stroke(); }
  }
  // A car seen as an arrow head, `long` metres, nose to compass `nose`
  function wedge(g, C, x, z, nose, long, fill, edge) { const s = Math.sin(nose), c = Math.cos(nose), P = [[0, 0.7], [0.31, -0.42], [0, -0.22], [-0.31, -0.42]].map(([a, b]) => { const q = C(x + (a * c + b * s) * long, z + (b * c - a * s) * long, 0.5); return [q[0], q[1]]; }); g.beginPath(); P.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); if (edge) { g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = edge; g.stroke(); } g.fillStyle = fill; g.fill(); }
  function glow(g, x, y, r, c, a) { if (a <= 0) return; g.save(); g.globalCompositeOperation = 'lighter'; const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, rgba(c, a)); f.addColorStop(0.25, rgba(c, a * 0.35)); f.addColorStop(1, rgba(c, 0)); g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); }

  function cones(g, C, T, size, a, quiet = 0) { // each one jumps up when the head of the line goes by
    if (size <= 0.01 || a <= 0.01) return; for (const [x, z, green, born] of M.byDepth) {
      const t = T - born; if (t < 0) continue; const k = over(part(t, 0, 0.32)) * size, p = C(x, z), top = C(x, z, 5.4 * k), r = 1.35 * p[2] * Math.min(1, k), foot = 1.7 * r, c = green ? LIME : WHITE, ring = part(t, 0, 0.55);
      if (ring < 1) { const q = lerp(1, 8, out(ring)) * p[2]; g.beginPath(); g.ellipse(p[0], p[1], q, q * C.flat, 0, 0, 7); g.lineWidth = 1.4; g.strokeStyle = rgba(c, 0.65 * a * (1 - ring)); g.stroke(); }
      const lit = Math.exp(-t * 5); if (quiet) { const v = green ? 1 : lerp(1, 0.55, quiet); g.globalAlpha = v * a; }  g.fillStyle = rgba(mix(c, [255, 255, 255], lit), a * (green ? 1 : 0.92)); g.beginPath(); g.ellipse(p[0], p[1], foot, foot * C.flat, 0, 0, 7); g.fill(); g.fillStyle = `rgba(11,12,14,${0.5 * a})`; g.beginPath(); g.ellipse(p[0], p[1], foot * 0.8, foot * 0.8 * C.flat, 0, 0, 7); g.fill();
      g.fillStyle = rgba(mix(c, [255, 255, 255], lit), a); g.beginPath(); g.moveTo(top[0] - r * 0.22, top[1]); g.lineTo(top[0] + r * 0.22, top[1]); g.lineTo(p[0] + r, p[1]); g.ellipse(p[0], p[1], r, r * C.flat, 0, 0, Math.PI); g.closePath(); g.fill();
      g.fillStyle = `rgba(11,12,14,${0.34 * a})`; g.beginPath(); g.moveTo(top[0], top[1]); g.lineTo(p[0] + r, p[1]); g.ellipse(p[0], p[1], r, r * C.flat, 0, 0, Math.PI / 2); g.closePath(); g.fill(); // the side away from the light
    }
  }
  function bends(g, C, born, a, { tall = 1, size = 50, more = 1, now = 0, color = LIME, under = 0 }) {
    for (const b of M.bends) {
      const k = born(b); if (k <= 0 || a <= 0) continue; const p = at(lerp(b.mid, b.from + (b.to - b.from) * (STAND[b.n]?.[0] ?? 0.5), tall)), wide = STAND[b.n]?.[1] || 15, far = -b.way * (Math.sin(p.h) * b.way < -0.5 ? -1 : 1) * wide, back = Math.max(0, -Math.sin(p.h) * far / wide), left = Math.cos(p.h) * far < -4, K = out(k) * tall, foot = C(p.x, p.z, 26 * tall), top = C(p.x + Math.cos(p.h) * far * K, p.z - Math.sin(p.h) * far * K, 26 * tall + (12 + 12 * back) * K), on = now === b.n;
      if (tall > 0.05) { g.beginPath(); g.moveTo(foot[0], foot[1]); g.lineTo(top[0], top[1]); g.lineWidth = 1.3; g.strokeStyle = rgba(WHITE, 0.85 * a * tall); g.stroke(); }
      const inside = tall < 1 ? 13 * (1 - tall) * b.way : 0, q = inside ? C(p.x + Math.cos(p.h) * inside, p.z - Math.sin(p.h) * inside, 38 * tall) : top, x = q[0], y = q[1] - 9 * tall + (1 - tall) * size * 0.36; // in the small map the number stands inside its bend
      rise(g, out(part(k, 0.15, 0.85)), x - size * 3, y, size * 6, size * 0.8, () => { if (under) type(g, String(b.n), x + 1, y + 1.5, { size, weight: 700, color: [8, 9, 10], a: under * a, align: 'center' }); type(g, String(b.n), x, y, { size, weight: 700, color: on ? color : WHITE, a, align: 'center' }); if (more > 0.02) type(g, `R ${b.r} m`, x + size * (left ? -0.36 : 0.36), y, { size: 19, weight: 400, wide: 'semi-condensed', gap: 0.6, a: 0.82 * a * more, align: left ? 'right' : 'left' }); });
    }
  }

  // ---- mode 'draw' ----
  function big(g, value, x, y, unit, name, k, a) { // a counter: small name, large number
    rise(g, k, x - 4, y, 420, 128, () => { const s = String(value), cell = 60; type(g, name, x, y - 104, { size: 21, weight: 400, wide: 'normal', gap: 4.2, a: 0.78 * a }); const w = type(g, s, x + Math.max(0, 3 - s.length) * cell, y, { size: 118, weight: 700, a, cell }); type(g, unit, x + Math.max(3, s.length) * cell + 10, y, { size: 40, weight: 400, a: 0.85 * a }); });
  }
  function draw(g, t, dur, D) {
    const T = t + (D.from || 0), total = D.total || Math.max(dur + (D.from || 0), CLOSE), close = D.close || CLOSE, open = D.back === false ? -1 : typeof D.back === 'number' ? D.back : Infinity, w = open < 0 ? (D.from ? 1 : 0.999) : soft(part(T, open, 0.55)), dark = open < 0 ? 0 : 1 - out(part(T, open, 0.3));
    const end = D.end || 'mini', land = D.land ?? total - 1.0, go = end === 'mini' ? soft(part(T, land, 0.98)) : 0, gone = end === 'fade' ? out(part(T, total - 0.45, 0.45)) : 0, full = 1 - gone, stay = clamp(1 - go * 1.6) * full;
    const pose = between(between(WIDE, NEAR, soft(part(T, -0.35, close + 0.75))), AWAY, soft(part(T, close - 1.1, Math.max(3, total - close + 2)))), C = camera(go ? between(pose, MINI, go) : pose);
    if (dark > 0) { g.fillStyle = `rgba(11,12,14,${dark})`; g.fillRect(0, 0, 1920, 1080); const f = g.createRadialGradient(1080, 420, 60, 1080, 420, 1150); f.addColorStop(0, `rgba(60,66,74,${0.34 * dark})`); f.addColorStop(1, 'rgba(20,22,25,0)'); g.fillStyle = f; g.fillRect(0, 0, 1920, 1080); }
    g.globalAlpha = 1; if (stay > 0) { g.save(); g.globalAlpha = stay; lot(g, C, T, dark, w); measures(g, C, T, 1 - w); g.restore(); }
    const head = T >= close ? N : when.s(part(T, BEAT, close - BEAT)), run = T > BEAT, hot = T < close ? 1 : Math.exp(-(T - close) * 6), flash = T < close ? 0 : Math.exp(-(T - close) * 5), up = 1 - go;
    M.cones.forEach(c => { c[5] = c[6] * (close - BEAT) + BEAT; }); const list = M.cones.map(c => [c[0], c[1], c[2], c[5], C(c[0], c[1])[2]]).sort((a, b) => a[4] - b[4]); M.byDepth = list;
    if (run) {
      curtain(g, C, head, up, stay * lerp(1, 0.6, w), hot, 1 - w); ribbon(g, C, head, { wide: up * (1 - 0.55 * w), px: 2.4, a: full * lerp(1, 0.7, go), hot, under: Math.max(0.4 * w, 0.4 * go) * full, flash, color: go > 0.5 ? s => mix(tone(s), WHITE, part(go, 0.5, 0.5)) : null });
      if (T >= close) { // when the line has closed, a ring runs out from the start line, then a light goes round once more
        const r = part(T, close, 0.8), p = C(L[0][0], L[0][1]); if (r < 1) { g.beginPath(); const q = lerp(4, 120, out(r)) * p[2]; g.ellipse(p[0], p[1], q, q * C.flat, 0, 0, 7); g.lineWidth = 2.5 * (1 - r) + 0.5; g.strokeStyle = rgba(LIME, 0.8 * (1 - r) * stay); g.stroke(); }
      }
      g.save(); cones(g, C, T, up * lerp(1, 0.6, w), stay, w); g.restore();
      const k = b => part(T, BEAT + when.u(b.from + (b.to - b.from) * 0.15) * (close - BEAT), 0.5); bends(g, C, k, full, { tall: up, size: lerp(50, 20, go), more: clamp(1 - 2 * w) * stay, under: Math.max(w, go) * 0.6 * full });
      if (T < close + 0.3) { const p = T >= close ? { ...at(0), a: 0 } : at(head), q = C(p.x, p.z), a = T < close ? part(T, BEAT, 0.12) : 1 - part(T, close, 0.3); glow(g, q[0], q[1], 34 * q[2], LIME, 0.42 * a); glow(g, q[0], q[1], 15 * q[2], [255, 255, 255], 0.9 * a); if (T < close) wedge(g, C, p.x, p.z, p.h + p.a * Math.PI / 180, 13, rgba([255, 255, 255], a), 'rgba(11,12,14,.55)'); }
      else { const r = (T - close - 0.3) / 2.6, a = (1 - part(r, 0.8, 0.2)) * part(r, 0, 0.08) * stay; if (a > 0) { const s = when.s(clamp(r)), c = []; for (let i = 0; i <= 40; i++) { const p = at(s - i * 1.6); c.push(C(p.x, p.z)); } g.lineCap = 'round'; for (let i = 0; i < 40; i++) { g.beginPath(); g.moveTo(c[i][0], c[i][1]); g.lineTo(c[i + 1][0], c[i + 1][1]); g.lineWidth = 4 * (1 - i / 44); g.strokeStyle = rgba([255, 255, 255], a * (1 - i / 40) ** 1.5); g.stroke(); } glow(g, c[0][0], c[0][1], 40, LIME, 0.6 * a); } }
    }
    if (D.numbers !== false) {
      const away = end === 'hold' ? 1 : 1 - soft(part(T, land - 0.45, 0.45)), n = list.filter(c => T >= c[3]).length, ks = [0.3, 0.42].map(d => out(part(T, d, 0.6)) * away);
      for (const [sx, a] of [[330, ks[0]], [1660, ks[0] * (1 - w)]]) { g.save(); g.translate(sx, 960); g.scale(1.9, 1); const f = g.createRadialGradient(0, 0, 30, 0, 0, 270); f.addColorStop(0, `rgba(8,9,10,${0.8 * a})`); f.addColorStop(0.5, `rgba(8,9,10,${0.55 * a})`); f.addColorStop(1, 'rgba(8,9,10,0)'); g.fillStyle = f; g.fillRect(-270, -270, 540, 400); g.restore(); } // quiet ground behind the numbers, not under the 640 m between them
      const x = 96, y = 976; big(g, Math.floor(head * M.length / N + 1e-6), x, y, 'm', 'SEVEN SWINGS', ks[0], 1); big(g, n, x + 330, y, 'cones', 'DRIFT YARD', ks[1], 1); g.fillStyle = rgba(WHITE, 0.4 * ks[1]); g.fillRect(x + 292, y - 118 + 118 * (1 - ks[1]), 1.5, 118 * ks[1]);
      table(g, T, away * (1 - soft(part(T, open < 0 ? -1 : open - 0.15, 0.4))));
    }
  }
  function table(g, T, a) { // as on a real drawing: what it is and how to read it
    if (a <= 0) return; const rows = [['LINE', `${N} points, one every metre`], ['HEIGHT', 'planned slide angle, 0 to 32°'], ['GRID', '20 m']], x = 1470, r = 1824, y0 = 976;
    rows.forEach(([k, v], i) => { const y = y0 - (rows.length - 1 - i) * 33, q = out(part(T, 0.55 + i * 0.07, 0.6)) * a; if (q <= 0) return; g.fillStyle = rgba(WHITE, 0.32); g.fillRect(x, y - 24, (r - x) * q, 1); rise(g, q, x, y, r - x + 4, 22, () => { type(g, k, x, y, { size: 16, weight: 400, wide: 'normal', gap: 1.8, a: 0.55 }); type(g, v, r, y, { size: 19, weight: 400, wide: 'semi-condensed', gap: 0.3, a: 0.92, align: 'right' }); }); });
  }

  // ---- mode 'mini' ----
  function mini(g, t, dur, D) {
    const R = runs[D.csv || D.file], c = R.cols, last = R.n - 1, pace = D.speed || 1, f = clamp((t * pace + (D.from || 0)) * R.rate, 0, last), get = (k, u = f) => { const i = Math.floor(u), j = Math.min(last, i + 1); return lerp(c[k][i], c[k][j], u - i); }, accent = D.accent ? hex(D.accent) : LIME;
    const bye = D.end === 'hold' ? 1 : 1 - soft(part(t, dur - 0.45, 0.43)), k = (D.joined ? 1 : out(part(t, 0, 0.8))) * bye, a = clamp(bye * 4), late = D.joined ? out(part(t, 0, 0.4)) : 1, C = camera(MINI), s = ((get('s') % N) + N) % N, x = get('x'), z = get('z'), now = M.bends.find(b => s >= b.from - 6 && s <= b.to + 6)?.n || 0;
    const f0 = g.createRadialGradient(285, 850, 40, 285, 850, 330); f0.addColorStop(0, `rgba(8,9,10,${0.46 * a * k * late})`); f0.addColorStop(1, 'rgba(8,9,10,0)'); g.fillStyle = f0; g.fillRect(0, 510, 620, 570);
    g.save(); g.globalAlpha = a; // the line comes from the car both ways and closes behind it
    const pts = []; for (let i = 0; i <= N; i++) { const p = L[(i + Math.round(s)) % N]; pts.push(C(p[0], p[1])); } const half = Math.round(N / 2 * k), way = [...pts.slice(N - half, N), ...pts.slice(0, half + 1)]; g.lineJoin = 'round'; g.beginPath(); way.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.lineWidth = 6.6; g.strokeStyle = 'rgba(8,9,10,.4)'; g.stroke(); g.lineWidth = 2.4; g.strokeStyle = rgba(WHITE, 0.7); g.stroke();
    const p0 = C(L[0][0], L[0][1] - 9), p1 = C(L[0][0], L[0][1] + 9); g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.lineWidth = 2.5; g.strokeStyle = rgba(WHITE, 0.9 * k * late); g.stroke();
    bends(g, C, b => D.joined ? bye : part(t, 0.25 + b.n * 0.05, 0.5) * bye, 1, { tall: 0, size: 20, more: 0, now, color: accent[1] < 90 ? WHITE : accent, under: 0.6 });
    // Where the car really was in the last seconds: the trail is as wide and bright as it slid
    const N2 = 46; g.lineCap = 'round'; let q = null; for (let i = N2; i >= 0; i--) { const u = f - i * 4; if (u < 0) continue; const p = C(get('x', u), get('z', u)), v = clamp(Math.abs(get('slide', u)) / 32); if (q) { g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(p[0], p[1]); g.lineWidth = 2 + 4 * v; g.strokeStyle = rgba(accent, (1 - i / N2) ** 1.2 * late); g.stroke(); } q = p; }
    const e = (D.joined ? out(part(t, 0, 0.35)) : over(part(t, 0.1, 0.45))) * bye; q = C(x, z); glow(g, q[0], q[1], 34, accent, 0.55 * e); wedge(g, C, x, z, get('nose') * Math.PI / 180, 23 * e, rgba([255, 255, 255], 1), 'rgba(11,12,14,.75)');
    const y = 984, m = out(part(t, 0.2, 0.6)) * bye; rise(g, m, 92, y, 440, 32, () => { let u = 96 + type(g, 'SEVEN SWINGS', 96, y, { size: 19, weight: 400, wide: 'normal', gap: 3, a: 0.85 }) + 22; const v = String(Math.floor(s)).padStart(3, ' '); u += type(g, v, u, y, { size: 24, weight: 600, cell: 12.4 }) + 6; type(g, `/ ${M.length} m`, u, y, { size: 19, weight: 400, a: 0.7 }); }); g.restore();
  }

  Film.gfx('course', {
    async load(D) {
      const [line, map] = await Promise.all([json('/maps/Drift_Yard.line.json'), json('/build/film/data/Drift_Yard.json'), document.fonts.load('700 50px Bahnschrift')]); M = map; L = line.points; N = L.length;
      const U = [0]; for (const p of L) U.push(U.at(-1) + 1 / p[4]); const all = U[N], ease = x => 0.78 * x + 0.22 * x ** 2.6, back = y => { let a = 0, b = 1; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; ease(m) < y ? a = m : b = m; } return a; };
      when = { s: x => { const u = ease(clamp(x)) * all; let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; U[m] <= u ? a = m : b = m; } return a + (u - U[a]) / (U[b] - U[a]); }, u: s => { const i = clamp(Math.floor(s), 0, N - 1); return back(lerp(U[i], U[i + 1], clamp(s - i)) / all); } };
      // Cones far from the line (donuts, skid pad) come up last, in a wave that starts at the seventh bend. All stand when the line closes.
      const last = when.u(M.bends.at(-1).from); for (const c of M.cones) { const d = c[4]; c[6] = d < 20 ? when.u(Math.max(c[3], 2)) : lerp(last, 0.985, clamp((d - 100) / 160)); }
      if (D.mode === 'mini') { const n = D.csv || D.file; if (!n) throw new Error('course, mode mini: which recording? { csv: "20261227-…" }'); runs[n] = await json(place(n)); }
    },
    draw(g, t, dur, D) { (D.mode === 'mini' ? mini : draw)(g, t, dur, D); },
  });
})();
