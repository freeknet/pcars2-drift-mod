// Rebuilds every stock physics file and checks the result is byte-identical.
const fs = require('fs'), path = require('path'); const { parse, build, hash } = require('./shcb.js');
if (hash('SteerLockSetting') !== 0x7EC5C2B7) throw new Error('hash self-check failed');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const st = {}; let bad = 0;
for (const f of walk(path.join(__dirname, '..', 'extracted'))) { const x = path.extname(f).toLowerCase(); if (!['.cdfbin', '.edfbin', '.gdfbin', '.sdfbin', '.tbfbin', '.hdtbin'].includes(x)) continue; st[x] = st[x] || { files: 0, identical: 0 }; st[x].files++; try { const b = fs.readFileSync(f); if (build(parse(b)).equals(b)) st[x].identical++; else { bad++; console.log('differs', f); } } catch (e) { bad++; if (bad < 12) console.log(path.basename(f), e.message); } }
console.table(st); process.exitCode = bad ? 1 : 0;
