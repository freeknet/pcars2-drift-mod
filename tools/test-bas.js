// Tests tools/bas.js on the built cars: node tools/test-bas.js   1 s, needs build/cars, writes nothing
// A car with wheel places of its own must have no wheel bones left, or the game draws its wheels on the axles of the stock car.
'use strict';
const fs = require('fs'), path = require('path'), B = require('./bas.js');
const MOD = path.join(__dirname, '..'), DIR = path.join(MOD, 'build', 'cars', 'vehicles'); let good = 0, bad = 0, own = 0, freed = 0;
const ok = (yes, what) => { if (yes) good++; else { bad++; console.log('  FAILED: ' + what); } };
const files = fs.readdirSync(DIR, { recursive: true }).filter(f => /_chassis\.bas$/i.test(f));
for (const id of fs.readdirSync(path.join(MOD, 'cars')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5))) {
  const file = files.find(f => path.basename(f).toLowerCase() === id.toLowerCase() + '_chassis.bas'), spec = JSON.parse(fs.readFileSync(path.join(MOD, 'cars', id + '.json')));
  ok(file, id + ' has a skeleton file'); if (!file || !spec.wheels) continue;
  const b = fs.readFileSync(path.join(DIR, file)), text = b.toString('latin1'); own++; if (/_LF_UNUSD/.test(text)) freed++;
  ok(B.freeWheels(b) === null, id + ' has wheel places of its own and no wheel bones');
  if (/_LF_UNUSD/.test(text)) { // put the bones back: the tool must find all four and change nothing else
    const stock = Buffer.from(text.replace(/_UNUSD/g, '_WHEEL'), 'latin1'), again = B.freeWheels(stock); ok(again && again.equals(b), id + ': four names changed, the rest is as before');
  }
}
ok(freed > 0, 'at least one car had wheel bones');
console.log(`${own} cars have wheel places of their own, ${freed} of them had wheel bones. ${good} checks passed, ${bad} failed`); process.exitCode = bad ? 1 : 0;
