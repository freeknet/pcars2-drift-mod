// The number of the film's picture, as digits and as 13 white or black fields (the smallest number first), to test joints and jumps.
// The film itself never uses it. layers: [{ gfx: 'count', at: 0, dur: 80, data: { at: 0 } }], data.at the same as at.
Film.gfx('count', { draw(ctx, t, dur, data) { const n = Math.round((t + (data.at || 0)) * 60); ctx.fillStyle = '#000'; ctx.fillRect(60, 60, 13 * 70 + 20, 90); ctx.fillStyle = '#fff'; for (let i = 0; i < 13; i++) if (n >> i & 1) ctx.fillRect(70 + i * 70, 70, 60, 70);
  ctx.font = '600 64px Bahnschrift'; ctx.fillStyle = '#000'; ctx.fillRect(1040, 60, 200, 90); ctx.fillStyle = '#C6FF1A'; ctx.fillText(n, 1056, 128); } });
