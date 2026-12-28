// What happens at picture n: which clip, which of its pictures, where the camera is, what the transition does.
// Used by the page and by film/render.js, so that both always agree. Pure functions of the time, no Math.random.
'use strict';
(X => {
  const FPS = 60, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), frame = s => Math.round(s * FPS + 1e-6);
  X.FPS = FPS; X.clamp = clamp; X.frame = frame;
  X.start = c => frame(c.at); X.end = c => frame(c.at + c.dur);
  const on = (c, n) => n >= X.start(c) && n < X.end(c);

  // Place in the clip in pictures, not rounded. speed: [1, 0.3] changes evenly from the first to the second value over the clip.
  X.place = (c, n) => { const t = n / FPS - c.at, [a, b] = Array.isArray(c.speed) ? c.speed : [c.speed ?? 1, c.speed ?? 1]; return ((c.in ?? 0) + (a === b ? t * a : t < 0 ? t * a : t > c.dur ? (a + b) / 2 * c.dur + (t - c.dur) * b : t * a + (b - a) * t * t / (2 * c.dur))) * FPS; };
  X.slow = c => (Array.isArray(c.speed) ? Math.min(...c.speed) : c.speed ?? 1) < 1;
  // The picture as the contract asks: rounded. The small number keeps halves from falling to both sides when the sum is not quite exact.
  // A clip with 120 pictures a second gives real slow motion down to half speed.
  X.picture = (c, n, fps = 60) => Math.max(0, Math.round(X.place(c, n) * fps / 60 + 1e-6));

  // Smooth noise: random values at whole numbers, joined by a curve without corners in speed or acceleration.
  const rnd = (i, seed) => { let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(seed + 1, 0xc2b2ae35); h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); h = Math.imul(h ^ h >>> 12, 0x297a2d39); return ((h ^ h >>> 15) >>> 0) / 2147483648 - 1; };
  const noise = X.noise = (t, seed) => { const i = Math.floor(t), f = t - i, u = f * f * f * (f * (f * 6 - 15) + 10); return rnd(i, seed) * (1 - u) + rnd(i + 1, seed) * u; };
  const seedOf = s => { let h = 7; for (const c of String(s)) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return h & 0xffff; };

  // Shake like a hand or a car mount: a slow sway and a quick tremble. shake 1 is a lot: about 1.3 % of the width.
  const SHAKE = 0.013, SETTLE = 0.14;
  const ease = { none: u => u, out: u => 1 - (1 - u) ** 4, both: u => u < 0.5 ? 8 * u ** 4 : 1 - 8 * (1 - u) ** 4 };
  X.camera = (c, n) => {
    const t = n / FPS - c.at, u = (ease[c.ease] || ease.none)(clamp(t / c.dur)), pair = (v, d) => v == null ? [d, d] : Array.isArray(v) ? v : [v, v];
    const z = pair(c.zoom, 1), m = c.move ? (Array.isArray(c.move[0]) ? c.move : [c.move, c.move]) : [[0, 0], [0, 0]], s = c.shake || 0, seed = seedOf(c.src) + X.start(c);
    // Zoom goes by equal ratios, otherwise a push in looks slower and slower.
    let zoom = z[0] * (z[1] / z[0]) ** u, x = m[0][0] + (m[1][0] - m[0][0]) * u, y = m[0][1] + (m[1][1] - m[0][1]) * u, roll = c.roll || 0;
    if (s) { const w = (f, k) => noise(t * f, seed + k); x += s * SHAKE * (0.62 * w(1.7, 1) + 0.26 * w(5.3, 2) + 0.12 * w(13, 3)); y += s * SHAKE * 1.3 * (0.55 * w(2.1, 4) + 0.29 * w(6.1, 5) + 0.16 * w(14.5, 6)); roll += s * 0.009 * (0.7 * w(1.3, 7) + 0.3 * w(4.7, 8)); }
    // Move and shake need spare picture at the edge. Where the zoom does not give enough, it is raised by one amount for the whole clip, so it does not breathe.
    const spare = k => (1 + 2 * (Math.abs(c.roll || 0) + s * 0.009)) / (1 - 2 * Math.max(Math.abs(m[k][0]) + s * SHAKE, Math.abs(m[k][1]) + s * SHAKE * 1.3)) / Math.max(1, z[k]);
    return { x, y, zoom: Math.max(1, zoom) * Math.max(1, spare(0), spare(1)), roll };
  };

  // Moving transitions. s = seconds from the cut. The old clip speeds up until the cut, the new one starts at the same speed and settles.
  const PRE = 0.1, WHIP = 0.27, ZOOM = 0.36, DIP = [0.22, 0.42];
  const before = { whip: (s, d) => ({ x: d * 0.9 * clamp(1 + s / PRE) ** 3 }), zoom: s => ({ z: Math.exp(0.8 * clamp(1 + s / PRE) ** 3) }) };
  const after = { whip: (s, d) => { const u = clamp(s / WHIP), v = s - WHIP * 0.72; return { x: -d * 1.82 * (1 - u) ** 4 + (v > 0 ? d * 0.0045 * Math.sin(v / SETTLE * Math.PI) * Math.exp(-v / 0.07) : 0) }; }, zoom: s => ({ z: Math.exp(0.42 * (1 - clamp(s / ZOOM)) ** 4) }) }; // the new clip comes from too close, so no edge is ever seen
  const LONG = Math.max(WHIP + 0.3, ZOOM);

  // Top clip at n: the higher track, and in one track the one that began last.
  X.top = (tl, n) => tl.clips.filter(c => on(c, n)).sort((a, b) => (b.track || 0) - (a.track || 0) || b.at - a.at)[0] || null;
  X.SAMPLES = 48;
  X.plan = (tl, n) => {
    const now = X.top(tl, n), n0 = now ? X.start(now) : 0, fresh = now && X.top(tl, n - 1) !== now && n === n0;
    const next = tl.clips.filter(c => X.start(c) > n && X.start(c) - n <= Math.ceil(DIP[0] * FPS) + 1 && (c.track || 0) >= (now?.track || 0)).sort((a, b) => a.at - b.at || (b.track || 0) - (a.track || 0))[0] || null;
    const old = fresh && n > 0 && after[now.enter] ? X.top(tl, n - 1) : null, p = { now, old, samples: null, flash: 0, light: 1 };
    const inn = now && after[now.enter] && n - n0 < LONG * FPS ? now : null, out = next && before[next.enter] && X.start(next) - n <= PRE * FPS + 1 ? next : null;
    if (inn || out) { // the shutter is open for the whole picture, a quarter of it before the time of the picture: so the first picture shows both clips
      const S = p.samples = []; let still = true;
      for (let i = 0; i <= X.SAMPLES; i++) { const t = n - 0.25 + i / X.SAMPLES, was = inn && t < n0, q = { x: 0, z: 1, old: was ? 1 : 0 }, add = m => { q.x += m.x || 0; q.z *= m.z || 1; };
        if (was) add(before[inn.enter]((t - n0) / FPS, inn.dir || 1)); else { if (inn) add(after[inn.enter]((t - n0) / FPS, inn.dir || 1)); if (out) add(before[out.enter]((t - X.start(out)) / FPS, out.dir || 1)); }
        if (was || Math.abs(q.x) > 1e-5 || Math.abs(q.z - 1) > 1e-5) still = false; S.push(q); }
      if (still) p.samples = null;
    }
    if (now?.enter === 'flash') p.flash = Math.exp(-(n - n0) / 3.4) * (now.flash ?? 1);
    if (p.flash < 0.004) p.flash = 0;
    // Dip closes and opens like an iris: light is taken away, so bright things stay longest.
    if (now?.enter === 'dip') p.light *= clamp((n - n0 + 1) / (DIP[1] * FPS)) ** 2.2;
    const stop = next?.enter === 'dip' ? X.start(next) : now?.leave === 'dip' ? X.end(now) : 0; if (stop && now) p.light *= clamp((stop - n - 1) / (DIP[0] * FPS)) ** 2.2;
    return p;
  };

  // Black bars: 2.39, or a list of { at, dur, ratio, open } where the bars open within `open` seconds at the end.
  X.bars = (tl, n) => { const b = tl.bars; if (!b) return 0; const [w, h] = tl.size, part = r => Math.max(0, (1 - w / h / r) / 2); if (typeof b === 'number') return part(b);
    const t = n / FPS, e = b.find(e => n >= frame(e.at) && n < frame(e.at + e.dur + (e.open || 0))); if (!e) return 0; return part(e.ratio) * (t > e.at + e.dur ? (1 - clamp((t - e.at - e.dur) / e.open)) ** 4 : 1); };

  // Mistakes in a timeline that would only show up in the finished film.
  const CLIP = 'src in at dur speed zoom move shake roll grade enter track slow ease dir leave flash note'.split(' '), LAYER = 'gfx at dur data glow blend note'.split(' '), SOUND = 'file in at dur gain fade note'.split(' ');
  X.check = tl => {
    const out = [], say = (k, i, o, s) => out.push(`${k} ${i} (${o.src || o.gfx || o.file} at ${(+o.at || 0).toFixed(2)}): ${s}`), pairs = [['clip', tl.clips, CLIP], ['layer', tl.layers, LAYER], ['sound', tl.sound, SOUND]];
    for (const [k, list, names] of pairs) list.forEach((o, i) => { for (const f of Object.keys(o)) if (!names.includes(f)) say(k, i, o, `unknown field "${f}"`); if (!(o.at >= 0) || (k !== 'sound' && !(o.dur > 0))) say(k, i, o, 'at or dur is missing'); if (k !== 'sound' && X.end(o) > frame(tl.length)) say(k, i, o, 'goes past the end of the film'); });
    tl.clips.forEach((c, i) => { if (!['cut', 'whip', 'flash', 'dip', 'zoom', undefined].includes(c.enter)) say('clip', i, c, `unknown enter "${c.enter}"`);
      const twin = tl.clips.findIndex((d, j) => j < i && (d.track || 0) === (c.track || 0) && X.start(d) < X.end(c) && X.start(c) < X.end(d)); if (twin >= 0) say('clip', i, c, `lies over clip ${twin} on the same track`); });
    return out;
  };
})(typeof module === 'object' ? module.exports : window.Timing = {});
