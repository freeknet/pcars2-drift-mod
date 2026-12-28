// Packs our tyre smoke and tyre marks as one small patch archive: visuals/out/smoke/Pakfiles/0005/patch.bff
//   node --no-warnings --experimental-ffi visuals/fx/build.js                pictures from build/fx, numbers from recipe.js
//   node --no-warnings --experimental-ffi visuals/fx/build.js --check        reads the finished archive again and compares
//   node --no-warnings --experimental-ffi visuals/fx/build.js --probe        stock numbers, but red smoke and red marks: shows whether the game takes our files at all
//   node --no-warnings --experimental-ffi visuals/fx/build.js --text <dir>   also writes the changed text files there, for reading
// The game's own files are read from this PC and changed here, so none of them is in git. In and out of the game: visuals/patch.js.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const { open } = require('../../tools/bff.js'), { pack, writeArchive } = require('../../tools/bff-pack.js');
const bmt = require('../../kit/f40/wheel-material/bmt.js'), dds = require('../../kit/f40/wheel-material/dds.js');
const X = require('./psx.js'), RECIPE = require('./recipe.js');
const MOD = path.join(__dirname, '..', '..'), ART = path.join(MOD, 'build', 'fx'), OUT = path.join(MOD, 'visuals', 'out', 'smoke', 'Pakfiles', '0005', 'patch.bff');
const STOCK = 'Pakfiles/IGPHASEFX.bff', LIMITS = 'Pakfiles/HRDFPERSISTENT.bff', ROOT = 'effects\\particles\\';

function stockReader(from = STOCK) {
  const a = open(from), byName = new Map(a.entries.map(e => [e.name.toLowerCase(), e]));
  return { read: n => { const e = byName.get((ROOT + n).toLowerCase()); if (!e) throw new Error(`${n} is not in ${from}`); return Buffer.from(a.read(e)); }, close: () => a.close() };
}
// From which slip on a tyre smokes and marks: three numbers at 0x20 of a small file. They count for every car on every track.
function limits({ spin, angle, side }) {
  const from = stockReader(LIMITS); let data; try { data = from.read('effectstweaking.bin'); } finally { from.close(); }
  const was = [0x20, 0x24, 0x28].map(o => data.readFloatLE(o)); if (data.length !== 48 || was.join() !== '20,20,15') throw new Error(`effectstweaking.bin is not the file we know: ${data.length} bytes, ${was}`);
  [spin, angle, side].forEach((v, i) => { if (!(v > 0 && v <= 20)) throw new Error(`slip limit ${v} makes no sense`); data.writeFloatLE(v, 0x20 + 4 * i); }); return data;
}
const art = f => { const p = path.join(ART, f); if (!fs.existsSync(p)) throw new Error(`build/fx/${f} is missing. Run the picture makers first: visuals/fx/README.md`); return fs.readFileSync(p); };
const plain = (w, h, c) => { const px = Buffer.alloc(w * h * 4); for (let i = 0; i < px.length; i++) px[i] = c[i & 3]; return { w, h, px }; };

function files(probe) {
  const stock = stockReader(), out = [];
  const add = (name, data) => out.push({ name: ROOT + name, data: Buffer.isBuffer(data) ? data : Buffer.from(data, 'latin1') });
  try {
    if (probe) {
      for (const s of ['tyre_smoke_cloud', 'tyre_smoke_local', 'tyresmokeplayerstm']) add(`systems\\${s}.psx`, X.edit(stock.read(`systems\\${s}.psx`), t => t.each('COLOUR', { Min: '1 0 0 1', Max: '1 0 0 1' })));
      add('textures\\skidtarmac.dds', dds.write(plain(128, 128, [255, 0, 0, 255]), 'DXT5'));
      return out;
    }
    for (const [name, change] of Object.entries(RECIPE.systems)) add(`systems\\${name}.psx`, X.edit(stock.read(`systems\\${name}.psx`), change));
    if (RECIPE.slip) add('effectstweaking.bin', limits(RECIPE.slip));
    if (RECIPE.definitions) add('effectdefinitions.edx', X.edit(stock.read('effectdefinitions.edx'), RECIPE.definitions));
    for (const [name, change] of Object.entries(RECIPE.materials)) {
      const data = bmt.edit(stock.read(`materials\\${name}.bmt`), change), was = bmt.view(bmt.parse(stock.read(`materials\\${name}.bmt`))), now = bmt.view(bmt.parse(data));
      if (JSON.stringify(was) === JSON.stringify(now)) throw new Error(`${name}: the recipe changes nothing`);
      add(`materials\\${name}.bmt`, data);
    }
    for (const [name, file] of Object.entries(RECIPE.textures)) add(`textures\\${name}`, art(file));
  } finally { stock.close(); }
  return out;
}

function main(args) {
  const probe = args.includes('--probe'), list = files(probe), text = args.indexOf('--text');
  if (args.includes('--check')) {
    const a = open(OUT); let bad = a.entries.length === list.length ? 0 : 1;
    try { for (const f of list) { const e = a.entries.find(e => e.name.toLowerCase() === f.name.toLowerCase()); if (!e || !Buffer.from(a.read(e)).equals(f.data)) { bad++; console.log('differs: ' + f.name); } } } finally { a.close(); }
    console.log(bad ? 'NOT ok' : `ok, ${list.length} files`); if (bad) process.exitCode = 1; return;
  }
  if (text >= 0) for (const f of list.filter(f => /\.(psx|edx)$/.test(f.name))) { fs.mkdirSync(args[text + 1], { recursive: true }); fs.writeFileSync(path.join(args[text + 1], path.basename(f.name.replace(/\\/g, '/'))), f.data); }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  writeArchive(OUT, pack(list.map(f => ({ ...f, time: new Date(2026, 11, 28) })), { name: 'patch' }));
  console.log(`${probe ? 'PROBE, red' : 'smoke and marks'}: ${list.length} files, ${(fs.statSync(OUT).size / 1e6).toFixed(1)} MB`); for (const f of list) console.log('  ' + f.name + '  ' + f.data.length);
}
module.exports = { files };
if (require.main === module) try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
