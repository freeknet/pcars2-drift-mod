// The end, on black. The word slides in once more, holds its angle, and then straightens for good: 0.0 degrees, and the cut in the letters closes.
//   { accent, lines, notes, stay }   everything stands after 1.9 s. Better with stay: true or 5 s, there is a lot to read
Film.gfx('endcard', {
  load: () => Film.kit || (window.Film.kitLoads ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/film/gfx/kit.js'; s.onload = ok; s.onerror = no; document.head.append(s); })),
  draw(ctx, t, dur, data, W, H) {
    const K = Film.kit, { C, E, span, lerp } = K, { accent = C.lime, title = 'DRIFT', sub = 'for Project CARS 2', facts = ['ELEVEN CARS', 'FOUR TRACKS', 'ONE MAP FROM NOTHING'], notes = ['All driving filmed in the game', 'Private tech demo'], stay = false } = data;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const st = K.fit(title, { size: 460 }, 1080), cap = st.size * K.CAP, w = K.layout(title, st).ink, x0 = (W - w) / 2, y = 560, tilt = Math.tan(K.rad(-5)), set = { from: 900, angle: 36, hold: 12, enter: 0.6, creep: 26, stay: true, gripAt: 0.85 }, o = stay ? 0 : span(t, dur - 0.25, dur - 0.02);
    const at = s => { const m = K.slide(s, dur, { ...set, stay: false, exit: 0.001 }), hit = 1 - E.outX(span(s, 0, 0.55)); return { ...m, shift: -(200 * hit + 22) * (1 - m.grip), gap: (5 + 20 * hit) * (1 - m.grip) }; }, now = at(t), b4 = at(Math.max(0, t - 1 / 60)), way = Math.abs(now.x - b4.x) + Math.abs(now.shift - b4.shift), cutY = y - cap * 0.4;

    // The two tracks that the word leaves on the black, wide apart like the wheels of an axle
    const seen = E.outX(span(t, 0.02, 0.9)); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W * seen, H); ctx.clip(); for (const [d, a] of [[0, 0.13], [46, 0.1]]) { ctx.beginPath(); ctx.moveTo(-40, H - 70 + d); ctx.bezierCurveTo(420, H - 60 + d, 700, y + 190 + d * 0.6, x0 + w * 0.55, y + 42 + d * 0.4); const g = ctx.createLinearGradient(0, 0, x0 + w * 0.6, 0); g.addColorStop(0, `rgba(244,241,234,${a * (1 - E.in2(o))})`); g.addColorStop(1, 'rgba(244,241,234,0)'); ctx.strokeStyle = g; ctx.lineWidth = 9; ctx.stroke(); } ctx.restore();

    ctx.save(); ctx.beginPath(); if (o > 0) { const k = 1 - E.in2(o), rise = W / 2 * tilt, up = (cap * 0.6 + 100) * k, down = (cap * 0.4 + 80) * k; ctx.moveTo(0, cutY - rise - up); ctx.lineTo(W, cutY + rise - up); ctx.lineTo(W, cutY + rise + down); ctx.lineTo(0, cutY - rise + down); ctx.clip(); } // leaves by closing on the cut it had, at the angle of the cut
    K.smear(ctx, t, way, C.white, (c, s) => { const m = at(s); for (const up of [true, false]) { const cy = cutY + (up ? -m.gap : m.gap) / 2, whole = m.grip > 0.985; if (whole && !up) return; c.save(); if (!whole) { c.beginPath(); c.moveTo(-900, cy - (W / 2 + 900) * tilt); c.lineTo(W + 900, cy + (W / 2 + 900) * tilt); c.lineTo(W + 900, up ? -900 : H + 900); c.lineTo(-900, up ? -900 : H + 900); c.closePath(); c.clip(); }
      const d = up ? 0 : m.shift; K.text(c, title, x0 + m.x + d - Math.tan(K.rad(m.lean)) * cap / 2, y + d * tilt, st, () => ({ lean: m.lean })); c.restore(); } }); ctx.restore();
    const lx = x => [x, cutY + (x - W / 2) * tilt], run = span(t, 0.6, 1.2); if (run > 0 && run < 1) { const c = lerp(x0 - 300, x0 + w + 300, E.io(run)); K.beam(ctx, ...lx(c - 360), ...lx(c + 360), 5, accent, Math.sin(Math.PI * run)); }
    if (o > 0 && o < 1) { const r = w * 0.75 * (1 - E.in3(o) * 0.8); K.beam(ctx, ...lx(W / 2 - r), ...lx(W / 2 + r), 5, accent, E.out3(o)); }

    ctx.fillStyle = C.white; const outs = i => span(o, 0, 0.55 + i * 0.1); K.small(ctx, sub, x0, y + 88, { size: 50, weight: 400, track: 0.01, wide: true }, span(t, 0.42, 0.95), outs(3)); K.gauge(ctx, x0 + w + 70, y, cap * 0.5, now.lean, span(t, 0.25, 0.7), o);
    const fs = { size: 25, weight: 400, track: 0.24, wide: true }, ry = y + 176; const rp = E.outX(span(t, 0.8, 1.5)), ro = E.in3(o); K.mark(ctx, C.white, 0.3, 1.5); if (rp > ro) K.line(ctx, x0 + w * ro, ry, x0 + w * rp, ry); ctx.globalAlpha = 1;
    let fx = x0; const ws = facts.map(f => K.layout(f, fs).ink), air = (w - ws.reduce((a, b) => a + b, 0)) / Math.max(1, facts.length - 1); facts.forEach((f, i) => { K.small(ctx, f, fx, ry + 62, fs, span(t, 0.92 + i * 0.1, 1.4 + i * 0.1), outs(2)); fx += ws[i] + air; });
    ctx.globalAlpha = 0.62; notes.forEach((s, i) => K.small(ctx, s, i ? x0 + w : x0, H - 104, { size: 25, weight: 300, track: 0.05, wide: true, align: i ? 'right' : 'left' }, span(t, 1.25 + i * 0.12, 1.75 + i * 0.12), outs(1))); ctx.globalAlpha = 1;
  },
});
