'use strict';
const { SIZE, PER, AREA, pixel } = require('./sheet');
const { clamp, smooth } = require('../delorean/textures/shapes');

module.exports = truck => ({
  // The bed can use this on its upright outer skin. The plain spot stays clear.
  tailgate([x, y]) {
    return [.5 + x / 7, (AREA.plain.y + 6 + 54 * clamp((truck.dims.rail - y) / .7, 0, 1)) / SIZE];
  },
  texture() {
    const { body, accent } = truck.colours;
    const { front, bedFront, tail } = truck.dims;
    const make = rgba => ({ w: SIZE, h: SIZE, px: Buffer.alloc(SIZE * SIZE * 4, Buffer.from(rgba)) });
    const diff = make([...body, 255]), spec = make([68, 69, 72, 249]);
    const satin = body.map(v => Math.min(255, v + 9));

    // A pixel straddling a pin line gets just the fraction covered by the ink.
    function band(column, a, b, colour, shine) {
      for (let y = Math.floor(a); y < b; y++) {
        const amount = Math.min(b, y + 1) - Math.max(a, y);
        const i = (y * SIZE + column) * 4;
        for (let k = 0; k < 3; k++) {
          diff.px[i + k] = Math.round(diff.px[i + k] * (1 - amount) + colour[k] * amount);
          spec.px[i + k] = Math.round(spec.px[i + k] * (1 - amount) + shine[k] * amount);
        }
        spec.px[i + 3] = Math.round(spec.px[i + 3] * (1 - amount) + shine[3] * amount);
      }
    }
    const stripe = (x, a, b) => band(x, a, b, satin, [47, 48, 50, 110]);
    const pin = (x, a, b) => band(x, a, b, accent, [61, 49, 50, 208]);
    const centre = pixel.top([0, 0, 0])[1];
    for (let x = 0; x < SIZE; x++) {
      const z = (x + .5 - pixel.top([0, 0, 0])[0]) / PER;
      for (const sign of [-1, 1]) {
        const a = centre + sign * .026 * PER, b = centre + sign * .264 * PER;
        stripe(x, Math.min(a, b), Math.max(a, b));
      }
      // The top of the plain field takes the tailgate, with x across the sheet.
      const across = Math.abs((x + .5 - SIZE / 2) / PER);
      if (across >= .026 && across <= .264) stripe(x, AREA.plain.y, SIZE - 164);
      const run = z - front;
      const end = (z - bedFront) / (tail - bedFront);
      const high = 1.205 + .045 * smooth(-.56, .6, run) + .055 * smooth(0, 1, end);
      const width = .017 + .114 * smooth(-.57, .72, run) - .068 * smooth(.02, 1, end);
      const start = clamp((run + .57) / .14, 0, 1) * (1 - smooth(.88, .96, end));
      if (!start || end > .96) continue;
      for (const side of ['left', 'right']) {
        const top = pixel[side]([0, high, z])[1];
        const bottom = top + width * PER * start;
        const cut = (z - bedFront - .54 * (tail - bedFront)) * PER;
        let first = top;
        for (let j = 0; j < 6; j++) {
          const gap = top + (cut - j * 55) * .94;
          const next = clamp(gap, first, bottom);
          if (next > first) stripe(x, first, next);
          first = clamp(gap + 6 + 3 * j, next, bottom);
        }
        if (first < bottom) stripe(x, first, bottom);
        pin(x, bottom + 3 * start, bottom + 3 * start + .006 * PER * start);
      }
    }
    return { diff, spec };
  }
});
