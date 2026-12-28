// The main title. t = 0 is the drop of the music: the word is there on the first picture, cut in two by a line of light, still sideways.
// The two halves are car and tyres: the lower one hangs behind, and only when the word grips again they close to one.
//   { text, sub, accent, hold: true (already stands, no hit), stay: true (no exit) }
Film.gfx('title', {
  load: () => Film.kit || (window.Film.kitLoads ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/film/gfx/kit.js'; s.onload = ok; s.onerror = no; document.head.append(s); })),
  draw(ctx, t, dur, data, W, H) {
    const K = Film.kit, { C, E, span } = K, { text = 'DRIFT', sub = 'PROJECT CARS 2', accent = C.lime, hold: stands = false, stay = false } = data;
    const st = K.fit(text, { size: 600 }, 1350), cap = st.size * K.CAP, w = K.layout(text, st).ink, y = H / 2 + cap / 2 - 34, x0 = (W - w) / 2, tilt = Math.tan(K.rad(-5)), set = { from: 70, angle: 32, hold: 12, enter: 0.5, creep: 20, stay, stands };
    const at = s => { const m = K.slide(s, dur, set), hit = stands ? 0 : 1 - E.outX(span(s, 0, 0.42)); return { ...m, zoom: 1 + 0.06 * hit, shift: -(96 * hit + 24) * (1 - m.grip), gap: (6 + 22 * hit) * (1 - m.grip), out: Math.min(1, E.in2(m.out * 1.11)) }; };
    const now = at(t), before = at(Math.max(0, t - 1 / 60)), way = Math.abs(now.x - before.x) + Math.abs(now.shift - before.shift) + w * (now.out - before.out), cutY = y - cap * 0.4, wipe = m => x0 - 60 + (w + 420) * m.out;
    const turn = (c, m) => { c.translate(W / 2 + m.x, y); c.scale(m.zoom, m.zoom); c.translate(-W / 2 - Math.tan(K.rad(m.lean)) * cap / 2, -y); }; // turns around the middle of the letters

    K.shade(ctx, 'middle', 1150, 0.42 * (1 - now.out), W, H);
    // Where the word was a moment ago, as outlines with even more angle: a slide, caught step by step
    if (!stands && t < 0.5) for (let k = 3; k > 0; k--) { const a = (1 - E.out3(span(t, 0.03 * (3 - k), 0.32 + 0.05 * (3 - k)))) * (1 - 0.24 * k); if (a > 0.01) K.group(ctx, 'ghost', { alpha: a }, b => { turn(b, now); b.strokeStyle = b.fillStyle = C.white; K.text(b, text, x0 - k * 46 * (1 + t * 3), y, st, () => ({ lean: now.lean + k * 4 }), 2); }); }

    K.group(ctx, 'title', { shadow: 0.45, blur: 60 }, b => K.smear(b, t, way, C.white, (c, s) => { const m = at(s); for (const up of [true, false]) { const cy = cutY + (up ? -m.gap : m.gap) / 2, whole = m.grip > 0.985; if (whole && !up) return;
      c.save(); turn(c, m); if (m.out > 0) K.edge(c, wipe(m), 12, y); if (!whole) { c.beginPath(); c.moveTo(-900, cy - (W / 2 + 900) * tilt); c.lineTo(W + 900, cy + (W / 2 + 900) * tilt); c.lineTo(W + 900, up ? -900 : H + 900); c.lineTo(-900, up ? -900 : H + 900); c.closePath(); c.clip(); }
      const d = up ? 0 : m.shift; K.text(c, text, x0 + d + m.out * 260, y + d * tilt, st, () => ({ lean: m.lean })); c.restore(); } }));
    if (now.out > 0 && now.out < 1) { const x = wipe(now), k = Math.tan(K.rad(12)); K.beam(ctx, x - k * 90, y + 90, x + k * (cap + 90), y - cap - 90, 4, accent, Math.sin(Math.PI * now.out)); } // the light takes the word with it

    // The line of light: over the whole picture on the hit, then it runs once through the cut
    const lx = x => [x, cutY + (x - W / 2) * tilt], hit = stands ? 1 : E.outX(span(t, 0, 0.45)); if (hit < 1) { ctx.save(); ctx.strokeStyle = accent; ctx.lineWidth = 16 * (1 - hit) ** 1.5 + 1; ctx.globalAlpha = 1 - hit ** 3; const r = W * 0.75 * (1 - 0.5 * E.in3(span(t, 0, 0.4))); K.line(ctx, ...lx(W / 2 - r), ...lx(W / 2 + r)); ctx.restore(); }
    const run = span(t, 0.36, 0.95); if (run > 0 && run < 1) { const c = K.lerp(x0 - 300, x0 + w + 300, E.io(run)); K.beam(ctx, ...lx(c - 330), ...lx(c + 330), 5, accent, Math.sin(Math.PI * run)); }

    K.group(ctx, 'small', { shadow: 0.7, blur: 14 }, b => { const sy = y + 96, p = stands ? 1 : span(t, 0.1, 0.6), o = span(now.out, 0, 0.7), ss = { size: 32, weight: 400, track: 0.5, wide: true }, x = x0 + K.layout(sub, ss).w + 44, x1 = x0 + w, lp = E.outX(stands ? 1 : span(t, 0.2, 0.8));
      b.fillStyle = C.white; K.small(b, sub, x0, sy, ss, p, o); K.mark(b, C.white, 0.7); if (lp > 0) K.line(b, K.lerp(x, x1, E.in3(now.out)), sy - 11.5, K.lerp(x, x1, lp), sy - 11.5); b.globalAlpha = 1; });
  },
});
