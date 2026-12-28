// Thin marks at the edge and the running time code of the film. Should be felt more than seen.
//   { label, code, from, alpha, stay }   code: a number is the second of the film at t = 0 (then the time runs from there), a text is shown as it is beside the time. from: the same second, when code is a text
Film.gfx('frame', {
  load: () => Film.kit || (window.Film.kitLoads ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/film/gfx/kit.js'; s.onload = ok; s.onerror = no; document.head.append(s); })),
  draw(ctx, t, dur, data, W, H) {
    const K = Film.kit, { C, E, span } = K, { label = '', code, alpha = 0.62, stay = false } = data, from = typeof code === 'number' ? code : data.from || 0, note = typeof code === 'string' ? code : '', mx = 48, my = 42;
    const p = E.out5(span(t, 0, 0.6)), o = stay ? 0 : span(t, dur - 0.25, dur - 0.02), k = p * (1 - E.in3(o)); if (k <= 0) return;
    const pic = Math.round((from + t) * 60), two = v => String(v).padStart(2, '0'), time = [Math.floor(pic / 3600), Math.floor(pic / 60) % 60, pic % 60].map(two), st = { size: 17, weight: 400, track: 0.16, wide: true };
    K.group(ctx, 'frame', { alpha, shadow: 0.55, blur: 6 }, g => { K.mark(g, C.white, 1, 1.5);
      for (const [cx, cy, sx, sy] of [[mx, my, 1, 1], [W - mx, my, -1, 1], [mx, H - my, 1, -1], [W - mx, H - my, -1, -1]]) { K.line(g, cx - sx * 0.75, cy, cx + sx * 22 * k, cy); K.line(g, cx, cy, cx, cy + sy * 22 * k); }
      K.line(g, W / 2 - 9 * k, my, W / 2 + 9 * k, my); K.line(g, W / 2 - 9 * k, H - my, W / 2 + 9 * k, H - my); K.line(g, mx, H / 2 - 9 * k, mx, H / 2 + 9 * k); K.line(g, W - mx, H / 2 - 9 * k, W - mx, H / 2 + 9 * k);
      if (label) K.small(g, label, mx + 40, my + 13, st, span(t, 0.1, 0.8), o); if (note) K.small(g, note, W - mx - 40, my + 13, { ...st, align: 'right' }, span(t, 0.15, 0.85), o);
      // Fixed cells: numbers that change 60 times a second must not push each other around
      const cell = 13, gap = 7, right = W - mx - 40; let x = right - 6 * cell - 2 * gap; g.beginPath(); g.rect(x - 9, H - my - 17 * k, 200, 24); g.clip(); time.forEach(v => { [...v].forEach(d => { K.text(g, d, x, H - my + 1, { ...st, track: 0, align: 'centre' }); x += cell; }); x += gap; }); });
  },
});
