// Statements over the picture. The strong line comes in light and gains weight letter by letter, the front first, while it catches its slide.
//   { lines: ['TAUGHT TO', 'GO SIDEWAYS'], place: 'centre' | 'left' | 'low' | 'top' (upper left, only for size 's'), size: 'l' | 'm' | 's', accent, strong: index of the heavy line (the last) or 'all', shade: 0..1, stay }
Film.gfx('words', {
  load: () => Film.kit || (window.Film.kitLoads ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/film/gfx/kit.js'; s.onload = ok; s.onerror = no; document.head.append(s); })),
  draw(ctx, t, dur, data, W, H) {
    const K = Film.kit, { C, E, span } = K, { lines: given = [], place = 'centre', size = 'm', accent = C.lime, strong = given.length - 1, shade = 0.6, stay = false } = data, n = given.length, lines = size === 's' ? given : given.map(l => l.toUpperCase()), low = place === 'low', top = place === 'top', left = place === 'left' || top;
    const over = stay ? 0 : span(t, dur - 0.25, dur - 0.017), dark = E.soft(span(t, 0, 0.35)) * (1 - E.in2(over)) * shade; K.shade(ctx, top ? 'top' : left ? 'left' : low ? 'low' : 'middle', top ? 560 : left ? 1250 : low ? 620 : 1000, dark, W, H);

    if (size === 's') { // small and wide: a remark, not a shout
      const st = { size: 34, weight: top ? 600 : 400, track: 0.46, wide: true, align: left ? 'left' : 'centre' }, x = left ? 120 : W / 2, y0 = top ? 176 : (low ? H - 118 : H / 2 + 12) - (n - 1) * 58, wide = Math.max(...lines.map(l => K.layout(l, st).w));
      K.group(ctx, 'words', { shadow: 0.7, blur: 16 }, b => { b.fillStyle = C.white; lines.forEach((l, i) => K.small(b, l, x, y0 + i * 58, st, span(t, 0.05 + i * 0.16, 0.75 + i * 0.16), over));
        const p = E.outX(span(t, 0, 0.7)), r = wide * 0.5 * p * (1 - E.in3(over)), m = left ? x + wide / 2 : x; K.mark(b, accent, 1, 2); if (r > 0) left ? K.line(b, x, y0 - 62, x + 64 * p * (1 - E.in3(over)), y0 - 62) : K.line(b, m - 32 * p * (1 - E.in3(over)), y0 - 62, m + 32 * p * (1 - E.in3(over)), y0 - 62); });
      return;
    }
    const max = left ? 1080 : 1560, base = size === 'l' ? 270 : 150, sizes = Math.min(...lines.map(l => K.fit(l, { size: base }, max).size)), st = { size: sizes, align: 'left' }, cap = sizes * K.CAP, step = cap * 1.36, all = lines.map(l => K.layout(l, st).ink), w = Math.max(...all);
    const y0 = (low ? H - 128 : H / 2 + (cap + (n - 1) * step) / 2) - (n - 1) * step, x = left ? 150 : (W - w) / 2, tan = d => Math.tan(K.rad(d));
    lines.forEach((l, i) => {
      const heavy = strong === 'all' || strong === i, lx = left ? x : x + (w - all[i]) / 2, ly = y0 + i * step, set = { from: heavy ? 420 : 240, angle: heavy ? 36 : 22, hold: 10, enter: 0.48, creep: 14, late: i * 0.07, stay, exit: 0.25 }, m = s => K.slide(s, dur, set);
      const a = m(t), b = m(Math.max(0, t - 1 / 60)), out = s => E.in2(Math.min(1, m(s).out * 1.11)), way = Math.abs(a.x - b.x) * 1.7 + (out(t) - out(Math.max(0, t - 1 / 60))) * (all[i] + 520); if (t < set.late) return;
      K.group(ctx, 'words', { shadow: 0.5, blur: 36 }, g => K.smear(g, t, way, C.white, (c, s) => { const q = m(s), o = out(s); c.save(); if (o > 0) K.edge(c, lx - 40 + (all[i] + 520) * o, 12, ly);
        K.text(c, l, lx + q.x - tan(q.lean) * cap / 2 + 200 * o, ly, st, (j, k) => { const u = s - set.late - (k - 1 - j) * 0.009; if (u <= 0) return null; const p = K.slide(u, dur, { ...set, late: 0 }); return { lean: p.lean, dx: p.x - q.x, weight: heavy ? 300 + 400 * E.soft(span(u, 0.1, 0.42)) : 340 }; }); c.restore(); }));
      if (i === n - 1 && a.out < 1) { const p = E.outX(span(t, set.late + 0.12, set.late + 0.9)), o = E.in3(a.out), ry = ly + cap * 0.3; ctx.save(); K.mark(ctx, accent, 1, 3); if (p > 0 && o < 1) K.line(ctx, lx + all[i] * o, ry, lx + Math.max(all[i] * o, 72 * p), ry); K.mark(ctx, C.white, 0.6, 1.5); if (p > 0.05 && o < 1) K.line(ctx, lx + Math.max(84, all[i] * o), ry, lx + Math.max(84, all[i] * p), ry); ctx.restore(); }
    });
  },
});
