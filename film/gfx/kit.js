// What the type layers share: easing, letters one by one, the slide, blur of fast moves, thin marks.
// The idea behind all of them: a word moves like the cars. It comes in sideways with too much angle, holds, and straightens at the end.
(() => {
  const C = { lime: '#C6FF1A', white: '#F4F1EA', black: '#0B0C0E', red: '#E5262B' }, FONT = 'Bahnschrift, "Arial Narrow", sans-serif';
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, k) => a + (b - a) * k, span = (t, a, b) => clamp((t - a) / (b - a)), rad = d => d * Math.PI / 180;
  const E = {
    in2: x => x * x, in3: x => x ** 3, out3: x => 1 - (1 - x) ** 3, out5: x => 1 - (1 - x) ** 5,
    outX: x => x >= 1 ? 1 : (1 - 2 ** (-10 * x)) / (1 - 2 ** -10), inX: x => 1 - E.outX(1 - x),
    io: x => x < 0.5 ? 16 * x ** 5 : 1 - (2 - 2 * x) ** 5 / 2, soft: x => x * x * (3 - 2 * x),
  };
  const spring = (t, speed, brake) => t <= 0 ? 1 : Math.exp(-brake * t) * Math.cos(speed * t); // from 1 to 0, swings past it like a car that is caught

  // ---- letters. st = { size, weight 300..700, wide (true: normal width), track (em), align }
  const font = (ctx, st, weight = st.weight || 700) => { ctx.font = `${Math.round(weight / 10) * 10} ${st.size}px ${FONT}`; ctx.fontStretch = st.wide ? 'normal' : 'condensed'; ctx.fontKerning = 'normal'; };
  const probe = document.createElement('canvas').getContext('2d'), known = new Map(), CAP = 0.714; // cap height of the font, in em
  function layout(s, st) { // widths of growing pieces, so that pairs like RX and 40 keep their kerning. All weights of the font have the same widths
    const key = `${s}|${st.size}|${st.wide}|${st.track}`; let l = known.get(key); if (l) return l;
    font(probe, st); const tr = (st.track || 0) * st.size, all = [...s], w = all.map((_, i) => probe.measureText(all.slice(0, i + 1).join('')).width), own = all.map(c => probe.measureText(c).width);
    const box = probe.measureText(s), left = -box.actualBoundingBoxLeft; // the air in front of the first letter, so that edges line up to the pixel. ink: width without the air on both sides
    l = { left, ink: box.actualBoundingBoxRight + tr * (all.length - 1) - left, w: w.length ? w.at(-1) + tr * (all.length - 1) : 0, g: all.map((c, i) => ({ c, x: w[i] - own[i] + tr * i, w: own[i] })) }; known.set(key, l); return l;
  }
  const fit = (s, st, max) => { const w = layout(s, st).w; return w > max ? { ...st, size: Math.floor(st.size * max / w) } : st; };
  // Draws s with its left edge (or right, or middle) on x and its feet on y. each(i, count) may give { dx, dy, lean, alpha, weight } for one letter
  function text(ctx, s, x, y, st, each, outline) {
    const l = layout(s, st), n = l.g.length; x -= st.align === 'right' ? l.left + l.ink : st.align === 'centre' ? l.w / 2 : l.left; ctx.save(); font(ctx, st); if (outline) { ctx.lineWidth = outline * 2; ctx.lineJoin = 'miter'; ctx.miterLimit = 3; }
    const put = f => l.g.forEach((g, i) => { if (g.c === ' ') return; const m = each ? each(i, n) : 0; if (m === null) return; const { dx = 0, dy = 0, lean = 0, alpha = 1, weight } = m || {}; if (alpha <= 0) return;
      ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x + g.x + dx, y + dy); if (lean) ctx.transform(1, 0, -Math.tan(rad(lean)), 1, 0, 0); if (weight) font(ctx, st, weight); f(g.c); ctx.restore(); });
    if (!outline) put(c => ctx.fillText(c, 0, 0)); else { put(c => ctx.strokeText(c, 0, 0)); ctx.globalCompositeOperation = 'destination-out'; put(c => ctx.fillText(c, 0, 0)); } // the letters are made of overlapping parts: only the outside of the stroke may stay
    ctx.restore(); return l;
  }
  // Small type: letters rise out of a slit one after another, and leave through its top
  function small(ctx, s, x, y, st, p, out = 0) {
    if (p <= 0 || out >= 1) return; const l = layout(s, st), h = st.size, left = x - (st.align === 'right' ? l.w : st.align === 'centre' ? l.w / 2 : 0), lag = 0.55;
    ctx.save(); ctx.beginPath(); ctx.rect(left - h, y - h * 0.86, l.w + 2 * h, h * 1.1); ctx.clip();
    text(ctx, s, x, y, st, (i, n) => { const q = E.out5(clamp(p * (1 + lag) - lag * i / n)), o = E.in3(clamp(out * (1 + lag) - lag * i / n)); return { dy: (1 - q) * h * 1.15 - o * h * 1.15, lean: (1 - q) * 26 }; }); ctx.restore();
  }

  // ---- extra canvases with the size and scale of the real one
  const bufs = {};
  function buf(ctx, key) { const c = ctx.canvas, b = bufs[key] ??= document.createElement('canvas').getContext('2d'); if (b.canvas.width !== c.width || b.canvas.height !== c.height) { b.canvas.width = c.width; b.canvas.height = c.height; } b.reset(); b.setTransform(ctx.getTransform()); return b; }
  function lay(ctx, b, { alpha = 1, mode = 'source-over', shadow = 0, blur = 30 } = {}) { ctx.save(); const k = ctx.getTransform().a; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha *= alpha; ctx.globalCompositeOperation = mode; if (shadow) { ctx.shadowColor = `rgba(6,7,9,${shadow})`; ctx.shadowBlur = blur * k; } ctx.drawImage(b.canvas, 0, 0); ctx.restore(); }
  // A camera would blur a fast word: several pictures inside one sixtieth of a second, added up. way = pixels it moves in this picture. Never looks before t = 0, so a first picture is sharp.
  // draw paints in pure white and the colour comes at the end: 255 / n added n times is white again for n = 8, 16 and 32, but other colours would come out tinted
  function smear(ctx, t, way, color, draw) {
    const n = way < 1.2 ? 1 : way < 12 ? 8 : way < 36 ? 16 : 32, sum = buf(ctx, 'sum'); if (n === 1) { sum.fillStyle = '#fff'; draw(sum, t); }
    else for (let i = 0; i < n; i++) { const one = buf(ctx, 'one'); one.fillStyle = '#fff'; draw(one, Math.max(0, t - i / n * 0.8 / 60)); lay(sum, one, { alpha: 1 / n, mode: 'lighter' }); }
    sum.setTransform(1, 0, 0, 1, 0, 0); sum.globalAlpha = 1; sum.globalCompositeOperation = 'source-in'; sum.fillStyle = color; sum.fillRect(0, 0, sum.canvas.width, sum.canvas.height); lay(ctx, sum);
  }
  // Everything of one group in one go, with one soft shadow behind it (a shadow of each letter would fall on the letter before it)
  const group = (ctx, key, opt, draw) => { const b = buf(ctx, key); draw(b); lay(ctx, b, opt); };

  // ---- the slide. Coming in is a hit, straightening starts softly. x: pixels away from the place (it still creeps a little while it holds, and is exactly there when it grips), lean: degrees, grip: 0 sideways .. 1 straight, out: 0..1 over the exit
  function slide(t, dur, { from = 420, angle = 34, hold = 11, creep = 16, enter = 0.5, gripAt, exit = 0.25, stay = false, stands = false, late = 0 } = {}) {
    const u = stands ? 9 : Math.max(0, t - late), end = dur - exit, g0 = gripAt ?? (stay ? 1e9 : Math.max(enter * 0.7, end - 0.4)), g = t - g0 - late, soft = g <= 0 ? 0 : g * g / (g + 0.07), out = stay ? 0 : span(t - late * 0.5, end, dur - late * 0.5);
    const straight = g <= 0 ? 0 : 1 - spring(soft, 9.5, 11), lean = (hold + (stands ? 0 : (angle - hold) * spring(u, 10.5, 7.5))) * (1 - straight);
    return { x: -from * (1 - E.outX(clamp(u / enter))) + creep * Math.min(0, t - Math.min(g0, dur)), lean, grip: clamp(straight), out };
  }

  // ---- thin things
  const mark = (ctx, color, alpha = 1, w = 1.5) => { ctx.strokeStyle = ctx.fillStyle = color; ctx.globalAlpha = alpha; ctx.lineWidth = w; };
  const line = (ctx, x0, y0, x1, y1) => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
  function beam(ctx, x0, y0, x1, y1, w, color, alpha = 1) { if (alpha <= 0 || w <= 0) return; const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, color + '00'); g.addColorStop(0.5, color); g.addColorStop(1, color + '00'); ctx.save(); ctx.globalAlpha *= alpha; ctx.strokeStyle = g; ctx.lineWidth = w; line(ctx, x0, y0, x1, y1); ctx.restore(); }
  // How far a word leans, measured on the word itself: plumb line, line along the letters, bow, number
  function gauge(ctx, x, y, h, lean, p, out = 0, color = C.white) {
    const q = E.out5(clamp(p)) * (1 - E.in3(out)); if (q <= 0) return; const a = rad(lean), r = h * 0.72; ctx.save(); mark(ctx, color, 0.5); line(ctx, x, y, x, y - h * q); ctx.globalAlpha = 1; line(ctx, x, y, x + Math.sin(a) * h * q, y - Math.cos(a) * h * q); line(ctx, x - 9 * q, y, x + 9 * q, y);
    ctx.beginPath(); ctx.arc(x, y, r * q, -Math.PI / 2 + Math.min(0, a), -Math.PI / 2 + Math.max(0, a)); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.fillStyle = color; small(ctx, `${Math.abs(lean).toFixed(1)}°`, x + 22 + Math.max(0, Math.tan(a) * h), y - h + 17, { size: 24, weight: 400, track: 0.06 }, clamp(p * 1.4 - 0.4), out); ctx.restore();
  }
  // Soft darkness that starts at an edge and has no end that one could see (the steps follow a curve, a plain ramp shows its edge)
  function shade(ctx, side, reach, alpha, W = 1920, H = 1080) {
    if (alpha <= 0) return; const at = { left: [0, 0, reach, 0], right: [W, 0, W - reach, 0], low: [0, H, 0, H - reach], top: [0, 0, 0, reach] }[side], corner = side === 'corner' || side === 'corner right';
    ctx.save(); if (corner) { ctx.translate(side === 'corner' ? 0 : W, H); ctx.scale(1, 0.62); } const g = corner ? ctx.createRadialGradient(0, 0, 0, 0, 0, reach) : side === 'middle' ? ctx.createRadialGradient(0, 0, 0, 0, 0, reach) : ctx.createLinearGradient(...at);
    for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, `rgba(11,12,14,${(alpha * (0.5 + 0.5 * Math.cos(Math.PI * i / 12))).toFixed(4)})`); ctx.fillStyle = g; if (side === 'middle') { ctx.translate(W / 2, H / 2); ctx.scale(1, 0.5); } corner ? ctx.fillRect(-W, -H * 2, W * 2, H * 2) : side === 'middle' ? ctx.fillRect(-W, -H * 2, W * 2, H * 4) : ctx.fillRect(0, 0, W, H); ctx.restore();
  }
  // Takes a word away along a leaning edge: keeps what lies to the right of x
  function edge(ctx, x, lean, y) { const k = Math.tan(rad(lean)); ctx.beginPath(); ctx.moveTo(x + k * (y + 200), -200); ctx.lineTo(x + k * (y - 1300), 1300); ctx.lineTo(x + 5000, 1300); ctx.lineTo(x + 5000, -200); ctx.closePath(); ctx.clip(); }
  Film.kit = { C, E, CAP, clamp, lerp, span, rad, spring, font, layout, fit, text, small, buf, lay, smear, group, slide, mark, line, beam, gauge, shade, edge };
})();
