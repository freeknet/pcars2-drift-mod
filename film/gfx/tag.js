// A label for fast cuts. The name stands readable on its first picture and only settles after that.
//   { name, sub, n, of, accent, stay }   n of of: one bar for each, the lit one moves on from tag to tag, and the bars stay while tags follow each other
Film.gfx('tag', {
  load: () => Film.kit || (window.Film.kitLoads ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/film/gfx/kit.js'; s.onload = ok; s.onerror = no; document.head.append(s); })),
  draw(ctx, t, dur, data, W, H) {
    const K = Film.kit, { C, E, span, lerp } = K, { sub = '', n = 0, of = 0, accent = C.lime, stay = false } = data, name = (data.name || '').toUpperCase(), x = 104, y = H - 128, row = of > 1, first = !row || n <= 1, last = !row || n >= of;
    const exit = Math.min(0.25, dur * 0.22), over = stay ? 0 : span(t, dur - exit, dur - 0.012), st = K.fit(name, { size: 128 }, 980), cap = st.size * K.CAP, set = { from: 58, angle: 23, hold: 9, enter: 0.22, creep: 40, exit, stay, gripAt: stay ? undefined : dur - exit - 0.05 }, m = s => K.slide(s, dur, set);
    const come = first ? E.out3(span(t, -0.03, 0.12)) : 1, go = last ? E.in2(over) : 0; K.shade(ctx, 'corner', 1250, 0.85 * come * (1 - go), W, H); // starts a little open: the first picture must be readable already

    const gone = s => stay ? 0 : E.in2(span(s, dur - exit, dur - 0.012)), b4 = Math.max(0, t - 1 / 60), w = K.layout(name, st).ink, way = Math.abs(m(t).x - m(b4).x) + (gone(t) - gone(b4)) * w * 0.6;
    K.group(ctx, 'name', { shadow: 0.55, blur: 30 }, g => K.smear(g, t, way, C.white, (c, s) => { const q = m(s), o = gone(s); c.save(); if (o > 0) K.edge(c, x - 50 + (w + 200) * o, 12, y); K.text(c, name, x + q.x + 90 * o, y, st, () => ({ lean: q.lean })); c.restore(); }));
    K.group(ctx, 'small', { shadow: 0.7, blur: 14 }, g => { g.fillStyle = C.white; const o = over;
      if (sub) K.small(g, sub, x + 2, y - cap - 30, { size: 27, weight: 400, track: 0.22, wide: true }, first ? 0.55 + t / 0.25 : 1, o * (last ? 1 : 0));
      const by = y + 44, bw = 440, on = E.out5(span(t, 0, 0.16)); if (!row) { K.mark(g, accent, 1, 4); const p = lerp(0.35, 1, on); if (o < 1) K.line(g, x + 120 * E.in3(o), by, x + 120 * p, by); return; }
      const sw = (bw - (of - 1) * 8) / of; for (let i = 0; i < of; i++) { const a = x + i * (sw + 8), p = first ? E.out5(span(t, i * 0.012 - 0.04, 0.12 + i * 0.012)) : 1, z = last ? E.in3(span(o, i * 0.03, 0.8 + i * 0.03)) : 0; if (p <= z) continue; K.mark(g, C.white, 0.4, 4); K.line(g, a + sw * z, by, a + sw * p, by);
        if (i === n - 1) { K.mark(g, accent, 1, 6); K.line(g, a + sw * z, by, a + sw * lerp(0.3, 1, on), by); } } g.globalAlpha = 1; g.fillStyle = C.white; K.text(g, `${n} / ${of}`, x + bw + 26, by + 9, { size: 25, weight: 400, track: 0.08, wide: true }, () => ({ alpha: 1 - go })); });
  },
});
