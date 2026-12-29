// Name and numbers of a hero car, in the outer third of the picture, so that the car stays free.
//   { name: 'F40', sub: 'FERRARI F40 WIDEBODY', hp: 695, kg: 1160 or 'about 570', facts: ['…'], accent, side: 'left' | 'right', stay }
// The small scales under the numbers are true: one tick for each of the eleven cars, the long one is this car.
(() => {
  const HP = [380, 450, 695, 570, 540, 342, 644, 714, 703, 283, 459], KG = [1310, 1180, 1160, 1290, 1510, 1290, 1555, 1373, 1455, 850, 1397]; // tables in README.md
  Film.gfx('carcard', {
    load: () => Film.kit || (window.Film.kitLoads ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/film/gfx/kit.js'; s.onload = ok; s.onerror = no; document.head.append(s); })),
    draw(ctx, t, dur, data, W, H) {
      const K = Film.kit, { C, E, span, lerp } = K, { hp, kg, facts = [], accent = C.lime, side = 'left', stay = false } = data, name = (data.name || '').toUpperCase(), sub = (data.sub || '').toUpperCase(), right = side === 'right', x = right ? W - 96 - 520 : 104, wide = 520;
      const out = (late = 0) => stay ? 0 : span(t, dur - 0.25 + late, dur - 0.09 + late), fade = E.soft(span(t, 0, 0.3)) * (1 - E.in2(stay ? 0 : span(t, dur - 0.22, dur - 0.017)));
      K.shade(ctx, side, 860, 0.5 * fade, W, H); K.shade(ctx, right ? 'corner right' : 'corner', 1240, 0.72 * fade, W, H); // most of it low in the corner, so that the sky stays clean

      const foot = H - 104, fy = i => foot - (facts.length - 1 - i) * 42, ny = foot - facts.length * 42 - 70, rule = ny - 124, st = K.fit(name, { size: 290 }, wide), cap = st.size * K.CAP, by = rule - 40;
      // The name: on the left from outside of the picture, on the right out of an unseen edge, so that it never crosses the car
      const set = { from: right ? 380 : 520, angle: 34, hold: 11, enter: 0.55, creep: 10, stay, exit: 0.25 }, m = s => K.slide(s, dur, set), w = K.layout(name, st).ink, gone = s => E.in2(stay ? 0 : span(s, dur - 0.25, dur - 0.03)), b4 = Math.max(0, t - 1 / 60), way = Math.abs(m(t).x - m(b4).x) * 1.7 + (gone(t) - gone(b4)) * w;
      K.group(ctx, 'name', { shadow: 0.5, blur: 40 }, g => K.smear(g, t, way, C.white, (c, s) => { const q = m(s), o = gone(s); c.save(); if (o > 0 || right) K.edge(c, x - 60 + (w + 330) * o, 12, by);
        K.text(c, name, x + q.x + 130 * o - Math.tan(K.rad(q.lean)) * cap * 0.12, by, st, (j, n) => { const u = s - (n - 1 - j) * 0.012; if (u <= 0) return null; const p = K.slide(u, dur, set); return { lean: p.lean, dx: p.x - q.x }; }); c.restore(); }));

      K.group(ctx, 'small', { shadow: 0.75, blur: 16 }, g => {
        g.fillStyle = C.white; const ss = K.fit(sub, { size: 25, weight: 400, track: 0.24, wide: true }, wide - 48); K.small(g, sub, x + 46, by - cap - 40, ss, span(t, 0.18, 0.75), out(0.02));
        const line = (p, o, y, x0, x1, color, al, lw) => { K.mark(g, color, al, lw); if (p > E.in3(o)) K.line(g, lerp(x0, x1, E.in3(o)), y, lerp(x0, x1, p), y); g.globalAlpha = 1; };
        line(E.outX(span(t, 0.12, 0.6)), out(), by - cap - 49, x, x + 30, accent, 1, 4); line(E.outX(span(t, 0.16, 0.9)), out(0.03), rule, x, x + wide, C.white, 0.55, 1.5);
        // Two numbers that roll like a counter, the last digit longest
        [[hp, 'HP', HP, 250, 750], [kg, 'KG', KG, 800, 1600]].forEach(([value, unit, all, lo, hi], i) => { if (value == null) return;
          const s = String(value), num = +(s.match(/\d[\d.,]*/)?.[0] || '0').replace(/[.,]/g, ''), before = s.replace(/[~\d.,].*/, '').trim().toUpperCase() || (s.includes('~') ? 'ABOUT' : ''), digits = num.toLocaleString('en-US'), t0 = 0.24 + i * 0.12, cx = x + i * 262, ds = { size: 108 }, dc = ds.size * K.CAP, l = K.layout(digits, ds), o = out(0.03 + i * 0.03), leave = E.in3(o) * dc * 1.3;
          const T = j => 0.42 + 0.07 * j, spin = j => 5 + 4 * j; g.save(); g.beginPath(); g.rect(cx - 20, ny - dc - 8, 300, dc + 23); g.clip();
          const speed = Math.max(...l.g.map((_, j) => { const f = u => E.outX(span(u, t0, t0 + T(j))); return (f(t) - f(b4)) * spin(j) * dc * 1.35; }));
          if (t > t0) K.smear(g, t, speed, C.white, (c, u) => { K.font(c, ds); l.g.forEach((d, j) => { const come = 1 - E.out5(span(u, t0, t0 + 0.3)), base = ny + come * dc * 1.4 - leave; if (d.c === ',') { c.fillText(',', cx - l.left + d.x, base); return; }
            const v = +d.c + spin(j) * (1 - E.outX(span(u, t0, t0 + T(j)))), f = Math.floor(v), k = v - f, step = dc * 1.35; for (const [n, dy] of [[f, k], [f + 1, k - 1]]) { const ch = String(n % 10), cw = K.layout(ch, ds); c.fillText(ch, cx - l.left + d.x + (d.w - cw.w) / 2, base + dy * step); } }); }); g.restore();
          g.fillStyle = C.white; const us = { size: 25, weight: 400, track: 0.14, wide: true }; K.small(g, unit, cx + l.w + 14, ny, us, span(t, t0 + 0.2, t0 + 0.65), o); if (before) K.small(g, before, cx + 2, ny - dc - 14, { ...us, size: 18 }, span(t, t0 + 0.25, t0 + 0.7), o);
          const sc = 212, sy = ny + 36, pos = v => cx + sc * K.clamp((v - lo) / (hi - lo)); all.forEach(v => { const p = E.out5(span(t, t0 + 0.1 + 0.3 * (v - lo) / (hi - lo), t0 + 0.45 + 0.3 * (v - lo) / (hi - lo))) * (1 - E.in3(o)); K.mark(g, C.white, 0.6, 1.5); if (p > 0) K.line(g, pos(v), sy, pos(v), sy - 9 * p); });
          const mp = lerp(cx, pos(num), E.outX(span(t, t0, t0 + 0.75))), mh = 16 * (1 - E.in3(o)) * E.out3(span(t, t0, t0 + 0.2)); K.mark(g, C.white, 0.35, 1.5); const sp = E.outX(span(t, t0, t0 + 0.7)) * (1 - E.in3(o)); if (sp > 0) K.line(g, cx, sy, cx + sc * sp, sy); K.mark(g, accent, 1, 4); if (mh > 0) K.line(g, mp, sy + 1, mp, sy + 1 - mh); g.globalAlpha = 1; });
        // Facts, one after another, all of them stay
        const t1 = 0.75, gap = Math.min(0.5, Math.max(0.12, (dur - t1 - 1.3) / Math.max(1, facts.length))); facts.forEach((f, i) => { const s = t1 + i * gap, o = out(0.02 * (facts.length - i)); g.fillStyle = C.white; K.small(g, f, x + 32, fy(i), K.fit(f, { size: 29, weight: 400, track: 0.02 }, wide - 32), span(t, s + 0.04, s + 0.5), o); line(E.outX(span(t, s, s + 0.4)), o, fy(i) - 10, x, x + 18, accent, 1, 3); });
      });
    },
  });
})();
