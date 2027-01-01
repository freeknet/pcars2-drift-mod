// The skeleton of a car: anims/<car>_chassis.bas. In cars with bones named ..._WHEEL the game draws the wheels at those bones, and the stock suspension animation
// (VehicleAnims.bab) keeps them on the axles of the stock car, whatever the .vhf and the .vdfm say. Cars without such bones get their wheels from the physics.
// So a car with wheel places of its own must lose the wheel bones.   node tools/bas.js <file>   lists the bones with "WHEEL" in the name
'use strict';
const WHEEL = /_(LF|RF|LR|RR)_WHEEL(?=[^A-Za-z0-9_]|$)/g;
// The names keep their length, so nothing else in the file moves. Returns null for a car without wheel bones.
function freeWheels(file) {
  let n = 0; const text = file.toString('latin1').replace(WHEEL, (_, corner) => { n++; return `_${corner}_UNUSD`; });
  if (!n) return null;
  if (n !== 4) throw new Error(`the skeleton has ${n} wheel bones, not 4`);
  return Buffer.from(text, 'latin1');
}
module.exports = { freeWheels, WHEEL };
if (require.main === module) console.log(require('fs').readFileSync(process.argv[2]).toString('latin1').match(/bone_[A-Za-z0-9_\-]*(WHEEL|UNUSD)[A-Za-z0-9_]*/g) || 'no wheel bones');
