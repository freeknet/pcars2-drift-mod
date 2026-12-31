// Which sample sounds when. One table for the bank maker and for preview.js, so that both play the same thing.
// The 26 places are those of the stock bank Mitsubishi_Evo_IX, by sample number: "ex" is the exhaust (one channel), "in" the engine bay (two channels).
// The revs at which the layers change are our own and follow the idle speed and the limiter of each car.
const SILENT = -42;   // the game takes this fader position as silence

// at: revs the sample is made for (the game changes the pitch by revs / at).   load: how hard the engine works in it.   s: length in seconds.   db: loudness (RMS) of the finished sample.
// Our samples swing more than the pressed-flat stock ones, so they are quieter on file, and the bank plays them louder: play (whole track) and trim (one layer), both in dB in the car file.
// Those numbers were set with heard.js, so that each step is about 1 to 4 dB louder than the stock drift cars at the same revs.
function layout(car) {
  const L = car.limiter.rpm, idle = car.idle, [a, b] = car.limiter.fade, r = (x, step = 10) => Math.round(x / step) * step;
  // Places where one layer hands over to the next: [starts to fade, is gone].
  const on = [[r(idle * 1.45), r(idle * 1.45) + 550], [2750, 3350], [4050, 4750], [r(L * .765), r(L * .765) + 650], [a, b]], off = [[r(idle * 1.3), r(idle * 1.3) + 500], [2650, 3350], [3950, 4750], [r(L * .755), r(L * .755) + 700], [a, b]];
  const steps = ['idle', 'verylow', 'low', 'mid', 'high'], onAt = [car.limiter.onIdle || 1650, 2700, 3900, r(L * .74), r(L * .93)], offAt = [idle, 2500, 3700, r(L * .71), r(L * .90)];
  if (car.engine.diesel) {
    // The diesel reaches its limit before the petrol cars even fade into their middle layer.
    on.splice(0, 4, [1030, 1270], [1570, 1880], [2310, 2660], [3070, 3390]);
    off.splice(0, 4, [940, 1200], [1500, 1850], [2260, 2630], [3030, 3380]);
    onAt.splice(0, 5, 920, 1380, 2070, 2820, 3530);
    offAt.splice(0, 5, idle, 1320, 2010, 2790, 3500);
  }
  const nr = { ex: { on: [24, 6, 12, 2, 20], off: [22, 10, 8, 3, 13], limiter: 15 }, in: { on: [14, 5, 11, 23, 16], off: [19, 17, 21, 18, 0], limiter: 25 } };
  const stock = { on: ['onidle', 'onverylow', 'onlow', 'onmid', 'onhigh'], off: ['idle', 'offverylow', 'offlow', 'offmid', 'offhigh'] };
  const seconds = { on: [4.6, 4.2, 4.4, 5, 5.4], off: [5.2, 4.6, 4.6, 5, 5.2] };
  // The new layer is up a little before the old one starts to go. With both at half in the middle the sound would sink by 3 dB at each step if the game fades in a straight line, and we do not know its curve. This way it is off by 1.4 dB at most, whatever the curve is.
  const later = ([p, q], k) => Math.round(p + (q - p) * k);
  const layers = [], add = x => layers.push(x);
  for (const side of ['ex', 'in']) {
    for (const [track, at, hand, load] of [['on', onAt, on, 1], ['off', offAt, off, 0]]) steps.forEach((step, i) => add({
      nr: nr[side][track][i], name: `${side}_${stock[track][i]}`, side, track, kind: 'engine', step, at: at[i], load: track === 'on' ? [.35, .75, .9, 1, 1][i] : load, s: seconds[track][i], db: car.loud[side][track][i], volume: car.trim[side][track][i],
      from: i ? hand[i - 1][0] : 0, to: hand[i][1], rise: i ? [hand[i - 1][0], later(hand[i - 1], .8)] : null, fall: i < 4 ? [later(hand[i], .2), hand[i][1]] : hand[i] }));
    // volume: extra dB for this layer alone. The samples of the limiter are full of bangs and cannot be made louder themselves, but the limiter must be the loudest thing the car does.
    // The limiter sits on both tracks, as in the stock bank: at the end of a lift the revs are still up there.
    // It starts to run, still silent, long before its fade. So each time the car reaches the limiter the loop is at another place, and the first bangs are never the same row.
    for (const track of ['on', 'off']) add({ nr: nr[side].limiter, name: `${side}_limiter`, side, track, kind: 'limiter', at: L, load: 1, s: 8, volume: car.limiter.volume[side], from: r(L * .72), to: 10000, rise: [a, b], fall: null });
  }
  // Extra layers. follow: false means that the game leaves the pitch alone.
  add({ nr: 9, name: 'ex_offhighrumble', side: 'ex', track: 'burble', kind: 'burble', at: 0, follow: false, s: 7, db: -21, from: 2000, to: L + 50 });
  add({ nr: 4, name: 'ex_drone', side: 'ex', track: 'drone', kind: 'drone', at: 1800, s: 4, db: -16, from: 0, to: 9982 });
  add({ nr: 7, name: 'in_shake', side: 'in', track: 'shake', kind: 'shake', at: 0, follow: false, s: 5, db: -20, from: 0, to: 10000 });
  add({ nr: 1, name: 'in_sub', side: 'in', track: 'sub', kind: 'sub', at: 4000, s: 3, db: -14, from: 500, to: 10002 });
  // The pops must open at a small negative load: closed throttle is only about 100 Nm against 450 to 620 Nm of pull [measured in runs/], which gives a load of 0.43 to 0.48. The stock bank opens this layer below 0.4.
  // Loudness of each track in dB over load and revs. The extra layers must be silent on the limiter, or they would fill the gaps between the bangs.
  const close = rows => { const last = rows.filter(q => q[0] < a - 60).at(-1)[1]; return [...rows.filter(q => q[0] < a - 60), [a - 60, last], [b, SILENT]]; };
  const tracks = {
    'ex on': { db: car.play.ex, load: [[.5, SILENT], [.8, 0]], rpm: [[0, -2], [3350, -1], [6750, 0]] }, 'ex off': { db: car.play.ex, load: [[.5, 0], [.8, SILENT]], rpm: [[0, -1], [3350, 0], [6750, 0]] },
    'in on': { db: car.play.in, load: [[.5, SILENT], [.8, 0]], rpm: [[0, 0], [10000, 0]] }, 'in off': { db: car.play.in, load: [[.5, 0], [.8, SILENT]], rpm: [[0, 0], [10000, 0]] },
    'ex burble': { db: car.play.burble, load: [[.46, 0], [.495, SILENT]], rpm: close([[2150, SILENT], [2900, -1.5], [4800, 3.5], [L - 500, 3.5]]) },
    'ex drone': { db: car.play.drone, load: [[.25, -15], [.5, SILENT], [.75, 0], [1, 0]], rpm: close([[0, SILENT], [985, -22], [1400, -8], [3000, -3], [L - 1200, -4]]) },
    'in shake': { db: car.play.shake, load: [[0, -22], [.5, SILENT], [.65, 0]], rpm: close([[0, SILENT], [1000, -22], [1600, -6], [3000, -9], [5000, -3], [L - 400, 0]]) },
    'in sub': { db: car.play.sub, load: [[0, -6], [.2, -8], [.5, -18], [.7, 0]], rpm: close([[750, SILENT], [1200, -5], [4300, -2], [L - 300, 0]]) },
  };
  if (car.engine.diesel) {
    tracks['ex burble'].rpm = close([[1600, SILENT], [2100, -6], [2800, 0]]);
    tracks['ex drone'].rpm = close([[0, SILENT], [985, -22], [1400, -8], [3000, -3]]);
    tracks['in sub'].rpm = close([[750, SILENT], [1200, -5], [3000, -2]]);
  }
  return { layers, tracks };
}
module.exports = { layout, SILENT };
