// Builds the two one-file test archives described in README.md, from this install's own files.
//   node --no-warnings --experimental-ffi build/tests/patch-test/make.js
'use strict';
const path = require('path'), tools = path.join(__dirname, '..', '..', '..', 'tools');
const bff = require(path.join(tools, 'bff.js')), shcb = require(path.join(tools, 'shcb.js')), { pack, writeArchive } = require(path.join(tools, 'bff-pack.js'));

const TIME = new Date(2026, 11, 26); // fixed, so a rebuild gives the same bytes
function stockFile(archive, name) {
  const pak = bff.open(archive), entry = pak.entries.find(e => e.name === name);
  if (!entry) throw new Error(name + ' is not in ' + archive);
  const data = pak.read(entry); pak.close(); return data;
}
function save(folder, name, data) {
  const archive = pack([{ name, data, time: TIME }], { name: 'patch' }), file = path.join(__dirname, folder, 'patch.bff');
  writeArchive(file, archive);
  const pak = bff.open(file), back = pak.read(pak.entries[0]); pak.close();
  if (pak.entries.length !== 1 || pak.entries[0].name !== name || !back.equals(data)) throw new Error('read-back failed: ' + file);
  console.log(`${path.relative(process.cwd(), file)}: ${archive.length} bytes, holds ${name}`);
}

// Menu test: the sheet of panels and icons, every pixel pink, transparency kept. 32-bit pixels after a 128-byte header.
const SHEET = 'gui\\aries_frontend000.dds', sheet = stockFile('Pakfiles/BOOTFLOW.bff', SHEET);
if (sheet.readUInt32LE(88) !== 32 || sheet.length !== 128 + sheet.readUInt32LE(12) * sheet.readUInt32LE(16) * 4) throw new Error('unexpected image format');
for (let p = 128; p < sheet.length; p += 4) { sheet[p] = 255; sheet[p + 1] = 0; sheet[p + 2] = 255; }
save('1-menu/Pakfiles/0000', SHEET, sheet);

// Gearbox test: every selectable gear of the Mustang RTR Spec-5D becomes 6:1. The final drive is untouched.
const BOX = 'vehicles\\physics\\gearbox\\ford_mustang_rtr_fd.gdfbin', original = stockFile('Pakfiles/PHYSICSMENU.bff', BOX), box = shcb.parse(original);
let section = '', changed = 0;
for (const item of box.items) {
  if (item.kind === 3) section = shcb.label(item.h);
  else if (section === '[GEAR_RATIOS]') for (const f of item.fields) if (shcb.label(f.h) === 'Ratio') { shcb.setValue(f, [10, 60]); changed++; }
}
const edited = shcb.build(box);
if (changed !== 35 || edited.length !== original.length) throw new Error('unexpected gearbox file');
save('2-gearbox/Pakfiles/0000', BOX, edited);
