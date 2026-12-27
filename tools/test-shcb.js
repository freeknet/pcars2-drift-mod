// Rebuilds every stock physics file and checks the result is byte-identical.
const fs = require('fs'), path = require('path'); const { parse, build, hash, setValue } = require('./shcb.js');
if (hash('SteerLockSetting') !== 0x7EC5C2B7) throw new Error('hash self-check failed');
// One-byte numbers are signed. A range starting at 130 was once stored as a byte, the game read -126, and the F40 stood on flat rear tyres.
{ const file = path.join(__dirname, '..', 'extracted'), chassis = fs.readdirSync(file, { recursive: true }).find(n => /\.cdfbin$/i.test(n)), doc = parse(fs.readFileSync(path.join(file, chassis)));
  const f = doc.items.flatMap(i => i.fields || []).find(x => x.h === hash('PressureRange'));
  for (const v of [[127, 1, 128], [130, 1, 200], [-100, 5, 255], [-129, 0.5, 256]]) {
    setValue(f, v); const back = parse(build(doc)).items.flatMap(i => i.fields || []).find(x => x.h === f.h);
    const want = v.map((x, i) => !Number.isInteger(x) ? 2 : x >= -128 && x <= 127 ? 0 : 1);
    if (String(back.v) !== String(v) || back.t.some((t, i) => t === 0 && want[i] !== 0)) throw new Error(`${v} came back as ${back.v}, types ${back.t}`);
  } }
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const st = {}; let bad = 0;
for (const f of walk(path.join(__dirname, '..', 'extracted'))) { const x = path.extname(f).toLowerCase(); if (!['.cdfbin', '.edfbin', '.gdfbin', '.sdfbin', '.tbfbin', '.hdtbin'].includes(x)) continue; st[x] = st[x] || { files: 0, identical: 0 }; st[x].files++; try { const b = fs.readFileSync(f); if (build(parse(b)).equals(b)) st[x].identical++; else { bad++; console.log('differs', f); } } catch (e) { bad++; if (bad < 12) console.log(path.basename(f), e.message); } }
console.table(st); process.exitCode = bad ? 1 : 0;
