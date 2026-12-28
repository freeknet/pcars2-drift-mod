// The white strip on the windscreen and the writing on the rear glass: ../paint/banner.js draws them, this file hands them to the builder.
// From 7 m on glass and strip are both made of a few big flat triangles, and their corners do not lie at the same places. So the bent glass came
// through the strip, mostly in its upper corners (1.7 % of it at the middle level, 11.6 % at the far one). Here the strip stands off a little more:
// 3 and 9 mm more are just enough, and where these levels show, that step is no wider than a pixel.
// The name of this file must stay behind wheels.js in the alphabet, see banner.js.
'use strict';
const { build } = require('../paint/banner.js'), MORE = { near: 0, mid: 0.004, far: 0.010 };
const lifted = (p, by) => ({ ...p, positions: p.positions.map((v, i) => v + p.normals[i] * by) });
module.exports = { build: ctx => build(ctx).map(p => p.name === 'BANNER' && MORE[ctx.detail] ? lifted(p, MORE[ctx.detail]) : p) };
