// Makes the optional picture changes of the game itself: better reflections, and a more neutral colour base.
//   node --no-warnings --experimental-ffi visuals/build.js            both parts, into visuals/out
//   node --no-warnings --experimental-ffi visuals/build.js --check    reads the finished archives again and compares
// Reads the owner's own stock archives, changes a few numbers and packs the result as small patch archives, one per part,
// so that each can be tried and removed alone. Writes only into visuals/out. Installing is a separate step: visuals/README.md.
'use strict';
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { open } = require('../tools/bff.js'), { pack, writeArchive } = require('../tools/bff-pack.js');
const OUT = path.join(__dirname, 'out'), sha = b => crypto.createHash('sha256').update(b).digest('hex');

// ---------- small text edits ----------
// Every edit must hit exactly as often as expected. If a game file looks different one day, the script stops instead of guessing.
function swap(text, find, put, times, what) {
  let n = 0; const out = text.replace(find, (...a) => { n++; return typeof put === 'function' ? put(...a) : put; });
  if (times === undefined ? n === 0 : n !== times) throw new Error(`${what}: found ${n} times, expected ${times ?? 'at least once'}`);
  return out;
}
// Change inside one block only: from the first match of `from` to the next match of `to`.
function inside(text, from, to, edit, what) {
  const a = text.search(from), rest = a < 0 ? -1 : text.slice(a).search(to);
  if (a < 0 || rest < 0) throw new Error(`${what}: block not found`);
  return text.slice(0, a) + edit(text.slice(a, a + rest)) + text.slice(a + rest);
}
// Replacements are functions: in a text pattern, "$1" followed by a digit would be read as another group.
const value = (name, v) => t => swap(t, new RegExp(`(<${name} value=")[^"]*(")`), (m, a, b) => a + v + b, 1, name);
const view = (text, name, edits) => inside(text, new RegExp(`<view name="${name}">`), /<\/view>/, t => edits.reduce((s, f) => f(s), t), name);
const weights = v => t => swap(t, /<face_lod_weights [^>]*>/, `<face_lod_weights ${['left', 'right', 'top', 'bottom', 'front', 'back'].map(s => `${s}="${v}"`).join(' ')} />`, 1, 'face_lod_weights');

const cube = name => text => inside(text, /<ColourCubeTexture>/, /<\/ColourCubeTexture>/, t => swap(t, /value="cont\d+_desat\d+_colcube"/g, m => /cont0_/.test(m) ? m : `value="${name}"`, undefined, 'colour cube'), 'ColourCubeTexture');
const bloom = k => text => [0, 1, 2, 3].reduce((s, i) => inside(s, new RegExp(`<HDRBloomFactor_${i}>`), new RegExp(`</HDRBloomFactor_${i}>`),
  t => swap(t, /value="([\d.]+)"/g, (m, v) => `value="${(v * k).toFixed(6)}"`, undefined, 'bloom'), `HDRBloomFactor_${i}`), text);

// ---------- the two parts ----------
const PARTS = {
  // What the car paint mirrors. Stock draws the world for it only 100 m far, with the coarse models, and renews 3 or 4 of the 6 sides per frame.
  reflections: { slot: '0004', files: [
    ['render\\viewsettings.xml', 'Pakfiles/IGPHASEACTIVATE.bff', t => {
      t = view(t, 'outsideEnvmap', [value('range', '400.0'), value('lod_scale', '1.5'), value('lod_offset', '5.0'), weights('1.0')]);
      for (const wet of ['wetreflecttrack', 'wetreflectcars']) t = view(t, wet, [value('lod_scale', '1.0'), value('lod_offset', '5.0')]); // wet ground: same distance, finer models
      return t;
    }],
    ['cameras\\cameraconfig.xml', 'Pakfiles/IGPHASEACTIVATE.bff', t => swap(t, /(name="EnvMapUpdatesPerFrame" data=")[34](")/g, (m, a, b) => a + '6' + b, 48, 'EnvMapUpdatesPerFrame')], // all six sides, every frame
    ['tracks\\_data\\tracks.cul', 'Pakfiles/IGPHASEACTIVATE.bff', t => inside(t, /<ENVMAP>/, /<\/ENVMAP>/, s => swap(s, /SIZE="6\.0"/, 'SIZE="2.0"', 1, 'ENVMAP size'), 'ENVMAP')], // smaller things may show too
  ] },
  // The game lays a colour table over the finished picture: 20 % more contrast and 9 % less colour on a clear day. We take the mild one of the same set.
  colour: { slot: '0003', files: [
    ['tracks\\_data\\weather\\default_clear.wtc', 'Pakfiles/WEATHERDATA.bff', t => bloom(0.6)(cube('cont10_desat0_colcube')(t))],
    ['tracks\\_data\\weather\\med_cloud.wtc', 'Pakfiles/WEATHERDATA.bff', cube('cont10_desat0_colcube')],
    ['tracks\\_data\\weather\\hazy.wtc', 'Pakfiles/WEATHERDATA.bff', cube('cont10_desat5_colcube')],
    ['tracks\\_data\\weather\\overcast.wtc', 'Pakfiles/WEATHERDATA.bff', cube('cont15_desat0_colcube')],
  ] },
};

const read = (archive, name) => { const a = open(archive); try { const e = a.entries.find(e => e.name.toLowerCase() === name); if (!e) throw new Error(`${name} is not in ${archive}`); return Buffer.from(a.read(e)); } finally { a.close(); } };
const patchFile = part => path.join(OUT, part, 'Pakfiles', PARTS[part].slot, 'patch.bff');
// latin1 keeps every byte we do not touch, whatever the encoding of the file is.
const made = part => PARTS[part].files.map(([name, archive, edit]) => { const stock = read(archive, name), data = Buffer.from(edit(stock.toString('latin1')), 'latin1'); return { name, archive, stock, data }; });

function changes(a, b) {
  const x = a.toString('latin1').split(/\r?\n/), y = b.toString('latin1').split(/\r?\n/);
  if (x.length !== y.length) throw new Error('an edit changed the number of lines');
  return x.flatMap((l, i) => l === y[i] ? [] : [`${i + 1}: ${l.trim()}  ->  ${y[i].trim()}`]);
}
function build() {
  for (const part of Object.keys(PARTS)) {
    const list = made(part), data = pack(list.map(f => ({ name: f.name, data: f.data, time: new Date(2026, 11, 27) })), { name: 'patch' });
    writeArchive(patchFile(part), data);
    const report = list.map(f => `${f.name}   (stock: ${f.archive})\n` + changes(f.stock, f.data).map(s => '  ' + s).join('\n')).join('\n\n');
    fs.writeFileSync(path.join(OUT, part, 'changes.txt'), report + '\n');
    console.log(`${part.padEnd(12)} Pakfiles/${PARTS[part].slot}/patch.bff  ${data.length} bytes  ${list.length} files  ${list.reduce((n, f) => n + changes(f.stock, f.data).length, 0)} lines changed\n             sha256 ${sha(data)}`);
  }
}
function check() {
  for (const part of Object.keys(PARTS)) {
    const list = made(part), a = open(patchFile(part)); let bad = 0;
    try {
      if (a.entries.length !== list.length) bad++;
      for (const f of list) {
        const e = a.entries.find(e => e.name.toLowerCase() === f.name); if (!e || !Buffer.from(a.read(e)).equals(f.data)) { bad++; console.log('  differs: ' + f.name); }
        if (/\$\d/.test(f.data.toString('latin1')) && !/\$\d/.test(f.stock.toString('latin1'))) { bad++; console.log('  broken replacement: ' + f.name); }
        const count = s => (s.toString('latin1').match(/<[A-Za-z_]/g) || []).length; if (count(f.stock) !== count(f.data)) { bad++; console.log('  tags differ: ' + f.name); }
      }
    } finally { a.close(); }
    console.log(`${part.padEnd(12)} ${bad ? 'NOT ok' : 'ok'}   sha256 ${sha(fs.readFileSync(patchFile(part)))}`); if (bad) process.exitCode = 1;
  }
}
process.argv.includes('--check') ? check() : build();
