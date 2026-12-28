// Real driving data of one lap over the picture of the same lap. The slide angle leads: a protractor seen from above, with the way the car goes straight up and the car turned
// by its real angle, front wheels too. Lower right third and a band at the foot, so the middle stays free. Lower left is kept for `course` in mode 'mini'.
//   { file: '20261227-235946-film-film-rx7', from: 21.5, accent: '#C6FF1A', speed: 1 }   file = build/film/data/<file>.json made by film/data.js, from = its second at t = 0,
//   speed = seconds of the recording in one second of the film (0.5 for a clip in half time). Give `course` the same values. end: 'hold' = no way out.
// Signs as in film/data.js: + is right, seen by the driver. Needle to the right = the nose points right of the way. Bar to the right = steering to the right.
(() => {
  const LIME = [198, 255, 26], WHITE = [244, 241, 234], FONT = 'Bahnschrift, "Arial Narrow", sans-serif', RAD = Math.PI / 180, runs = {};
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, part = (t, a, d) => clamp((t - a) / d), out = x => 1 - (1 - x) ** 4, soft = x => x * x * x * (x * (6 * x - 15) + 10), over = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2;
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${clamp(a).toFixed(3)})`, hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const PIVOT = [1606, 884], R = 246, SPAN = 50, FOOT = 984; // SPAN: degrees to each side. The widest slide in the good laps is 45

  const word = c => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 < 130 ? WHITE : c; // the red of the F40 is too dark for small words on tarmac

  function type(g, s, x, y, { size = 20, weight = 400, wide = 'condensed', gap = 0, color = WHITE, a = 1, align = 'left', cell = 0 } = {}) {
    g.font = `${weight} ${size}px ${FONT}`; g.fontStretch = wide; g.letterSpacing = `${gap}px`; g.fillStyle = rgba(color, a); g.textBaseline = 'alphabetic';
    if (cell) { g.textAlign = 'center'; [...s].forEach((c, i) => g.fillText(c, x + (i + 0.5) * cell, y)); return s.length * cell; } // digits in fixed places, so that a running number does not shake
    g.textAlign = 'left'; const w = g.measureText(s).width - gap; g.fillText(s, align === 'right' ? x - w : align === 'center' ? x - w / 2 : x, y); return w;
  }
  function rise(g, k, x, y, w, h, draw) { if (k <= 0) return; g.save(); g.beginPath(); g.rect(x, y - h, w, h * 1.28); g.clip(); g.translate(0, (1 - k) * h * 1.25); draw(); g.restore(); }
  const ray = (deg, r) => [PIVOT[0] + Math.sin(deg * RAD) * r, PIVOT[1] - Math.cos(deg * RAD) * r], arc = (g, r, from, to) => { g.beginPath(); g.arc(PIVOT[0], PIVOT[1], r, (Math.min(from, to) - 90) * RAD, (Math.max(from, to) - 90) * RAD); };
  const stroke = (g, color, a, w) => { g.lineWidth = w; g.strokeStyle = rgba(color, a); g.stroke(); };

  // A car from above, 118 long, nose up. No special car: the shape only has to say where the nose is
  function car(g, slide, front, k, accent) {
    g.save(); g.translate(...PIVOT); g.rotate(slide * RAD); g.scale(k, k);
    const wheel = (x, y, turn) => { g.save(); g.translate(x, y); g.rotate(turn * RAD); g.fillStyle = turn ? rgba(accent, 1) : rgba([24, 26, 30], 1); g.beginPath(); g.roundRect(-5.5, -13, 11, 26, 3); g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(8,9,10,.7)'; g.stroke(); g.restore(); };
    for (const s of [-1, 1]) { wheel(s * 23, 35, 0); wheel(s * 23, -34, front || 0.001); }
    g.beginPath(); g.moveTo(-15, -57); g.quadraticCurveTo(0, -63, 15, -57); g.quadraticCurveTo(22, -52, 21, -30); g.lineTo(20, 0); g.quadraticCurveTo(25, 24, 23, 46); g.quadraticCurveTo(22, 56, 14, 57); g.lineTo(-14, 57); g.quadraticCurveTo(-22, 56, -23, 46); g.quadraticCurveTo(-25, 24, -20, 0); g.lineTo(-21, -30); g.quadraticCurveTo(-22, -52, -15, -57); g.closePath(); g.fillStyle = rgba(WHITE, 0.97); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 14; g.fill(); g.shadowBlur = 0;
    g.fillStyle = 'rgba(14,16,19,.92)'; g.beginPath(); g.moveTo(-16, -14); g.quadraticCurveTo(0, -22, 16, -14); g.lineTo(13, 2); g.quadraticCurveTo(0, -3, -13, 2); g.closePath(); g.fill(); g.beginPath(); g.moveTo(-12, 28); g.quadraticCurveTo(0, 32, 12, 28); g.lineTo(15, 38); g.quadraticCurveTo(0, 43, -15, 38); g.closePath(); g.fill();
    g.restore();
  }

  function protractor(g, t, bye, now, past, accent) {
    const { slide, front, want } = now, open = out(part(t, 0.05, 0.75)) * bye, side = Math.sign(slide) || 1, size = Math.abs(slide), wide = SPAN * open; if (open <= 0) return;
    // the scale opens from the middle
    arc(g, R, -wide, wide); stroke(g, WHITE, 0.62, 1.6); g.beginPath(); for (let d = -SPAN; d <= SPAN; d += 5) if (Math.abs(d) <= wide + 0.01) { const l = d % 10 ? 8 : 15, a = ray(d, R - 5), b = ray(d, R - 5 - l); g.moveTo(...a); g.lineTo(...b); } stroke(g, WHITE, 0.7, 1.5);
    for (const d of [-40, -20, 20, 40]) { const k = out(part(t, 0.25 + Math.abs(d) * 0.006, 0.45)) * bye, p = ray(d, R - 38), near = clamp(Math.abs(d - slide) / 9 - 0.3); type(g, String(Math.abs(d)), p[0], p[1] + 6, { size: 19, a: 0.75 * k * near, align: 'center' }); }
    // slid angle: the field between way and nose
    const far = Math.min(R, R * out(part(t, 0.15, 0.6))) * bye, f = g.createRadialGradient(...PIVOT, 40, ...PIVOT, R); f.addColorStop(0, rgba(accent, 0.02)); f.addColorStop(1, rgba(accent, 0.36)); g.fillStyle = f; g.beginPath(); g.moveTo(...PIVOT); g.arc(PIVOT[0], PIVOT[1], far, (Math.min(0, slide) - 90) * RAD, (Math.max(0, slide) - 90) * RAD); g.closePath(); g.fill();
    // where the needle was in the last half second
    past.forEach((d, i) => { const a = (1 - i / past.length) ** 2 * 0.3 * bye; g.beginPath(); g.moveTo(...ray(d, 95)); g.lineTo(...ray(d, far)); stroke(g, accent, a, 2); });
    // the way: straight up, always
    g.save(); g.setLineDash([7, 6]); g.beginPath(); g.moveTo(...ray(0, 66)); g.lineTo(...ray(0, 66 + (R - 72) * open)); stroke(g, WHITE, 0.85, 1.6); g.restore(); const tip = ray(0, R + 15); g.fillStyle = rgba(WHITE, open); g.beginPath(); g.moveTo(tip[0], tip[1] - 9); g.lineTo(tip[0] + 7, tip[1] + 5); g.lineTo(tip[0] - 7, tip[1] + 5); g.fill();
    const apart = clamp(size / 7 - 1), label = part(t, 0.45, 0.4) * bye; type(g, 'WAY', ray(0, 0)[0], tip[1] - 18, { size: 17, wide: 'normal', gap: 2, a: 0.9 * label * apart, align: 'center' });
    // the nose
    arc(g, R, 0, slide * out(part(t, 0.3, 0.5))); g.lineCap = 'butt'; stroke(g, accent, bye, 7); g.lineCap = 'round'; g.beginPath(); g.moveTo(...ray(slide, 60)); g.lineTo(...ray(slide, far + 4 * bye)); g.lineWidth = 7; g.strokeStyle = `rgba(8,9,10,${0.35 * bye})`; g.stroke(); stroke(g, accent, bye, 3.5);
    const e = ray(slide, far); g.save(); g.globalCompositeOperation = 'lighter'; const h = g.createRadialGradient(...e, 0, ...e, 34); h.addColorStop(0, rgba(accent, 0.75 * bye)); h.addColorStop(0.3, rgba(accent, 0.22 * bye)); h.addColorStop(1, rgba(accent, 0)); g.fillStyle = h; g.fillRect(e[0] - 34, e[1] - 34, 68, 68); g.restore(); g.fillStyle = rgba([255, 255, 255], bye); g.beginPath(); g.arc(...e, 5 * open, 0, 7); g.fill();
    const n = ray(slide, R + 30); type(g, 'NOSE', n[0] + side * 12, n[1] + 6, { size: 17, weight: 600, wide: 'normal', gap: 2, color: word(accent), a: label * apart, align: side > 0 ? 'left' : 'right' });
    // the slide that the plan of the lap wants here
    const m = ray(want, R + 7), q = [ray(want - 2.1, R + 19), ray(want + 2.1, R + 19)], pa = label * clamp(Math.abs(want) / 6); g.beginPath(); g.moveTo(...m); g.lineTo(...q[0]); g.lineTo(...q[1]); g.closePath(); g.fillStyle = rgba(WHITE, pa); g.fill(); const o = ray(want, R + 34), free = clamp((Math.abs(want - slide) - 9) / 5); type(g, 'PLAN', o[0] + Math.sign(want) * 6, o[1] + 6, { size: 15, wide: 'normal', gap: 1.6, a: 0.85 * pa * free * clamp((Math.abs(want) - 10) / 6), align: want > 0 ? 'left' : 'right' });
    car(g, slide, front, over(part(t, 0.02, 0.5)) * bye, accent);
  }

  function rows(g, t, bye, now, accent) { // steering, pedals, metres off the line: name, bar, and a word where it helps
    const x = 776, bar = 880, w = 160, mid = bar + w / 2, gap = 26, { steer, throttle, brake, off, slide } = now, counter = clamp((-Math.sign(slide) * steer - 4) / 8) * clamp((Math.abs(slide) - 8) / 4);
    const line = (i, name, draw) => { const k = out(part(t, 0.22 + i * 0.07, 0.55)) * bye, y = FOOT - (3 - i) * gap; if (k <= 0) return; g.save(); g.globalAlpha = k; g.translate((1 - k) * -26, 0); type(g, name, x, y, { size: 16, wide: 'normal', gap: 1.6, a: 0.8 }); draw(y - 6, k); g.restore(); };
    const rail = (y, k) => { g.fillStyle = rgba(WHITE, 0.26); g.fillRect(bar, y - 1, w * k, 2); }, mark = (px, y, h = 14, c = WHITE, a = 1) => { g.fillStyle = rgba(c, a); g.fillRect(px - 1.5, y - h / 2, 3, h); };
    line(0, 'STEER', (y, k) => { rail(y, k); const p = mid + clamp(steer / 100, -1, 1) * w / 2 * k, c = counter > 0.5 ? accent : WHITE; g.fillStyle = rgba(c, 1); g.fillRect(Math.min(mid, p), y - 3, Math.abs(p - mid), 6); mark(mid, y, 10, WHITE, 0.7); mark(p, y, 16, c); type(g, 'COUNTER', bar + w + 14, y + 6, { size: 16, weight: 600, wide: 'normal', gap: 1.6, color: word(accent), a: counter }); });
    line(1, 'THROTTLE', (y, k) => { rail(y, k); g.fillStyle = rgba(WHITE, 1); g.fillRect(bar, y - 3, w * k * clamp(throttle / 100), 6); });
    line(2, 'BRAKE', (y, k) => { rail(y, k); g.fillStyle = rgba(WHITE, 1); g.fillRect(bar, y - 3, w * k * clamp(brake / 100), 6); type(g, 'HANDBRAKE', bar + w + 14, y + 6, { size: 16, weight: 600, wide: 'normal', gap: 1.6, a: clamp(now.hand / 40 - 0.5) }); });
    line(3, 'LINE', (y, k) => { rail(y, k); for (let d = -3; d <= 3; d++) mark(mid + d * w / 6.6, y, d ? 7 : 14, WHITE, d ? 0.5 : 0.9); const p = mid + clamp(off, -3.3, 3.3) * w / 6.6; g.fillStyle = rgba(accent, 1); g.beginPath(); g.moveTo(p, y - 8); g.lineTo(p + 6, y); g.lineTo(p, y + 8); g.lineTo(p - 6, y); g.fill(); type(g, `${Math.abs(now.read.off).toFixed(1)} m off`, bar + w + 14, y + 6, { size: 18, a: 0.95 }); });
  }

  Film.gfx('telemetry', {
    async load(D) {
      if (!D.file) throw new Error('telemetry: which recording? { file: "20261227-…", from: 21 }'); const n = D.file, u = n.includes('/') ? (n.startsWith('/') ? n : '/' + n) : `/build/film/data/${n.replace(/\.(csv|json)$/, '')}.json`, r = await fetch(u); if (!r.ok) throw new Error(`no ${u}: run node --no-warnings film/data.js ${n}`); runs[n] = await r.json(); await document.fonts.load('700 50px Bahnschrift');
    },
    draw(g, t, dur, D) {
      const run = runs[D.file], c = run.cols, last = run.n - 1, rate = run.rate * (D.speed || 1), at = (k, u) => { const f = clamp((D.from || 0) * run.rate + u * rate, 0, last), i = Math.floor(f), j = Math.min(last, i + 1); return lerp(c[k][i], c[k][j], f - i); }, accent = D.accent ? hex(D.accent) : LIME;
      const calm = Math.floor(t * 12 + 1e-6) / 12, now = { read: { off: at('off', calm) } }; for (const k of ['slide', 'want', 'steer', 'front', 'throttle', 'brake', 'hand', 'off']) now[k] = at(k, t); // written numbers change 12 times a second: faster nobody can read them
      const byeAt = i => D.end === 'hold' ? 1 : 1 - soft(part(t, dur - 0.48 + i * 0.05, 0.41)), past = Array.from({ length: 14 }, (_, i) => at('slide', t - (i + 1) * 0.035));
      const k = out(part(t, 0, 0.5)) * byeAt(1), f = g.createRadialGradient(0, 0, 40, 0, 0, 300); f.addColorStop(0, `rgba(8,9,10,${0.7 * k})`); f.addColorStop(0.5, `rgba(8,9,10,${0.55 * k})`); f.addColorStop(1, 'rgba(8,9,10,0)');
      g.save(); g.translate(930, 960); g.scale(1.75, 1); g.fillStyle = f; g.fillRect(-300, -300, 600, 420); g.restore(); // only behind our own numbers: the small map on the left may lie below this layer
      const q = g.createRadialGradient(PIVOT[0], 850, 60, PIVOT[0], 850, 430); q.addColorStop(0, `rgba(8,9,10,${0.58 * k})`); q.addColorStop(1, 'rgba(8,9,10,0)'); g.fillStyle = q; g.fillRect(1150, 420, 770, 660);
      protractor(g, t, byeAt(1), now, past, accent); rows(g, t, byeAt(0), now, accent);
      rise(g, out(part(t, 0.18, 0.6)) * byeAt(0), 550, FOOT, 260, 106, () => { type(g, 'SPEED', 556, FOOT - 78, { size: 17, wide: 'normal', gap: 2.4, a: 0.8 }); const s = String(Math.round(at('speed', calm))).padStart(3, ' '), n = s.trim().length, w = 50; type(g, s.trim(), 552, FOOT, { size: 96, weight: 700, cell: w }); type(g, 'km/h', 552 + n * w + 9, FOOT, { size: 30, a: 0.85 }); });
      const deg = String(Math.round(Math.abs(at('slide', calm)))), cell = 92, x = 1350; // ends left of the scale, so 9 and 31 have their last digit in the same place
      rise(g, out(part(t, 0.1, 0.65)) * byeAt(0), 1100, FOOT, 300, 176, () => { type(g, 'SLIDE', x - 2 * cell + 6, FOOT - 146, { size: 19, wide: 'normal', gap: 4, a: 0.9 }); type(g, deg, x - deg.length * cell, FOOT, { size: 182, weight: 700, cell }); type(g, '°', x + 2, FOOT - 38, { size: 128, weight: 600, color: accent }); });
    },
  });
})();
