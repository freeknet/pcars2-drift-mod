// Stand-in: three rings per wheel. The wheel builder replaces this file.
// build, buildBlur and buildBrakes get { stance, detail } and give parts. stance.front and stance.rear hold centreX, y, z, radius, width and
// rimRadius. Parts of a wheel are drawn round the middle of the wheel, axle along x, outer side at +x on the left and at -x on the right.
//   build         slots WHEEL_LF ... and TIRE_LF ... with parent wheel_LF ..., and red calipers of the rear axle: parent body, in car space, no slot
//   buildBlur     slots WHEEL_LF_BLUR ...
//   buildBrakes   slots DISC_LF ..., and CALIPER_LF, CALIPER_RF for the front calipers: they steer with the wheel and do not turn
//   tyreSkin      bones of the tyre, as in the other cars
// textures() may give { wheel: { diff, spec, nmp, blurDiff, blurSpec }, tyre: { diff, spec, nmp } } like kit/film/wheels.js.
'use strict';
module.exports = { ...require('./plain').wheels };
