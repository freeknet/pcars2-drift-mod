// What we change in the game's tyre smoke and tyre marks. build.js applies it to the stock files, preview.js draws it.
// Stock smoke needs 6 seconds of sliding to reach its full strength, and a puff is 20 % solid at most. Slides here last 2 to 9 seconds,
// so one hardly saw any. Real tyre smoke is there within half a second, is thick at the tyre, then grows, thins and hangs.
'use strict';

// The body of the smoke: puffs left behind along the way of the rear wheels.
const cloud = t => t
  .set('MAXPARTICLES', { Min: '480', Max: '480', MaxSortable: '500' })
  .set('GEOM', { Radius: '0.22' })
  .set('TRANSFORM', { Position: '0.0 0.2 0.85' }) // low and behind the tyre: closer in, the F40 fills with smoke and it shows through the open tail
  .set('EMITFREQ', { Min: '24', Max: '24' }) // puffs a second for a burnout on the spot; the game's particle density setting takes up to 5 of 6 away. When the car moves, the spacing counts
  .set('FLAGS', { MaxParticleSpacing: '0.38', ApplyEmitterVelocity: '0.22', LimitFill: 'false' }, 0, 'PARTICLEPARAMS') // LimitFill hides puffs that overlap by 65 %, so thick smoke went thin right behind the car
  .set('LIFE', { Min: '4.5', Max: '8.5', ParamScaler: 'SlipScalesLife' }, 0, 'PARTICLEPARAMS')
  .set('GRAVITY', { Value: '-0.012' })
  .set('DRAG', { Quadratic: '0.15', Linear: '1.1', Constant: '0.0' })
  .set('XAXIS', { Min: '0.0', Max: '1.0', RandomSign: 'true' }).set('YAXIS', { Min: '0.25', Max: '1.1' }).set('ZAXIS', { Min: '0.0', Max: '1.0', RandomSign: 'true' })
  .set('SPEED', { Override: 'true', Min: '0.35', Max: '1.3' }, 0, 'VELOCITY')
  .set('COLOUR', { Min: '0.86 0.87 0.89 0.34', Max: '0.93 0.94 0.95 0.5', ParamScalerA: 'SlipScalesAlpha' })
  .set('WIDTH', { Min: '0.5', Max: '0.8', ParamScaler: 'SlipScalesSize' }).set('HEIGHT', { Min: '0.45', Max: '0.7', ParamScaler: 'SlipScalesSize' })
  .set('WIDTHSPEED', { Min: '1.8', Max: '2.8' }).set('HEIGHTSPEED', { Min: '1.4', Max: '2.1' })
  .set('ANGLE', { Min: '-25', Max: '25' }).set('SPEED', { Min: '1', Max: '7', RandomSign: 'true' }, 0, 'ROTATION')
  .set('LOOPPERIOD', { Min: '7.0', Max: '11.0' })
  // Thick at first, then thinner as the same smoke fills more and more air, and a little blue once one looks through it (measured in photos).
  .envelope('ColourFade', [[0, [1, 1, 1, 0.45]], [0.03, [1, 1, 1, 1]], [0.1, [1, 1, 1, 0.88]], [0.22, [0.98, 0.99, 1, 0.56]], [0.5, [0.92, 0.96, 1, 0.22]], [0.75, [0.88, 0.94, 1, 0.09]], [1, [0.88, 0.94, 1, 0]]])
  .envelope('WidthSpeedFade', [[0, 1], [0.12, 0.62], [0.4, 0.28], [1, 0.12]]).envelope('HeightSpeedFade', [[0, 1], [0.12, 0.6], [0.4, 0.25], [1, 0.1]])
  .envelope('AnimSpeedFade', [[0, 1], [0.2, 0.7], [1, 0.3]])
  .scaler('SlipScalesAlpha', { input: 'WheelSlippage', from: 3, to: 12, a: 0.12, b: 1, child: 'StartScalesAlpha' })
  .scaler('StartScalesAlpha', { input: 'MiscFactor5', from: 0, to: 0.8, a: 0.25, b: 1 })
  .scaler('SlipScalesSize', { input: 'WheelSlippage', from: 3, to: 12, a: 0.55, b: 1 })
  .scaler('SlipScalesLife', { input: 'WheelSlippage', from: 3, to: 12, a: 0.45, b: 1 });

// The blast that boils out right at the tyre and hides the lower half of the wheel. It moves with the car.
const local = t => t
  .set('GRAVITY', { Value: '-0.2' })
  .set('WIDTH', { Min: '0.5', Max: '0.85' }).set('HEIGHT', { Min: '0.4', Max: '0.7' }) // stock: up to 2.5 m wide at birth, that stood in front of the whole car
  .set('WIDTHSPEED', { Min: '3.0', Max: '4.0' }).set('HEIGHTSPEED', { Min: '2.4', Max: '3.2' })
  .each('COLOUR', { Min: '0.86 0.87 0.89 0.2', Max: '0.93 0.94 0.95 0.3', ParamScalerA: 'TimeEmittingScalesAlpha' })
  .set('ANGLE', { Min: '-180', Max: '180' })
  .scaler('TimeEmittingScalesAlpha', { input: 'MiscFactor5', from: 0, to: 0.7, a: 0.15, b: 1, child: 'SlipScalesAlpha' })
  .scaler('SlipScalesAlpha', { input: 'WheelSlippage', from: 3, to: 12, a: 0.1, b: 1 });

const light = { strings: { 'Effects\\Particles\\Textures\\polished\\tyre_smoke_stat_n.dds': 'Effects\\Particles\\Textures\\drift_smoke_n.dds' } };

module.exports = {
  // When a tyre smokes and marks. spin: wheelspin in m/s at 20 m/s and faster. angle: slide of the car in degrees, and side: sideways slip in m/s, both needed.
  // Stock 20, 20, 15: at 73 km/h only a slide of more than 48 degrees smoked, below 54 km/h none at all.
  slip: { spin: 8, angle: 10, side: 4 },
  systems: { tyre_smoke_cloud: cloud, tyre_smoke_local: local },
  // The smoke picture takes the place of the game's own by name. The picture for its light lies in another archive, so the materials point to ours.
  materials: { tyresmokefadetopoint: light, tyresmokefadetopoint_small: light },
  textures: { 'skidtarmac.dds': 'drift_mark.dds', 'tyresmokeanim.dds': 'drift_smoke_anim.dds', 'drift_smoke_n.dds': 'drift_smoke_n.dds' }, // mark-art.js, smoke-art.js
  preview: ['tyre_smoke_cloud', 'tyre_smoke_local'],
};
