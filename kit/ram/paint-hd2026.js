'use strict';
const { cell } = require('../delorean/textures/sheet');
const { MAKE } = require('../delorean/textures/make-textures');

// A fixed seed keeps the fine flecks in the same place on every build.
exports.flake = (diff, spec) => {
  let seed = 2026;
  for (let i = 0; i < diff.px.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const light = seed >>> 24;
    const fleck = light > 246 ? 8 : (light >> 6) - 2;
    for (let k = 0; k < 3; k++) {
      diff.px[i + k] += fleck;
      spec.px[i + k] += fleck * 2;
    }
  }
};

// The two trucks have separate sheets, so the leather can have a cooler tone.
exports.parts = () => {
  const sheet = MAKE.parts();
  const [x, y, size] = cell('brown');
  const leather = Buffer.from([63, 43, 35, 255]);
  const shine = Buffer.from([52, 44, 40, 81]);
  for (let row = y; row < y + size; row++) {
    const at = (row * sheet.diff.w + x) * 4;
    sheet.diff.px.fill(leather, at, at + size * 4);
    sheet.spec.px.fill(shine, at, at + size * 4);
  }
  return sheet;
};
