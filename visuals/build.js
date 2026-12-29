// Makes the optional picture changes of the game itself, from this PC's own game files. N = node --no-warnings --experimental-ffi
//   N visuals/build.js                     all parts, into visuals/out
//   N visuals/build.js air wet             only these parts
//   N visuals/build.js --check             reads the finished archives again and compares
//   N visuals/build.js look mirror=0.9     with another number, see SET below. Give the same number to --check
// One small patch archive for each part, so that each can be tried and removed alone. Writes only into visuals/out.
// Into the game and out again: visuals/patch.js, which also holds the list of places. What each part does: visuals/README.md.
'use strict';
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { open } = require('../tools/bff.js'), { pack, writeArchive } = require('../tools/bff-pack.js'), bmt = require('../kit/f40/wheel-material/bmt.js'), { SLOT } = require('./patch.js');
const OUT = path.join(__dirname, 'out'), sha = b => crypto.createHash('sha256').update(b).digest('hex');

// The numbers one may want to try in the game: [value, lowest, highest]
const SET = {
  mirror: [0.75, 0.4, 0.9], // how strongly race paint mirrors. Stock 0.4, normal paint 0.9
  haze: [3500, 1000, 5000], // metres to full haze. Stock 5000, smaller is hazier
  bumps: [1, 0, 1],         // relief of the tarmac. Stock 0
};
const WORDS = require.main === module ? process.argv.slice(2) : [];
for (const w of WORDS.filter(w => w.includes('='))) { // read here, because the parts below take their numbers while this file loads
  const [k, v] = w.split('='), s = SET[k]; if (s && v && +v >= s[1] && +v <= s[2]) { s[0] = +v; continue; }
  console.error(`"${w}" does not work. Numbers to set: ${Object.entries(SET).map(([k, s]) => `${k}=${s[1]} to ${s[2]}`).join(', ')}`); process.exit(1);
}
const set = name => SET[name][0];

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
const all = (...edits) => t => edits.reduce((s, f) => f(s), t);
const block = (name, ...edits) => t => inside(t, new RegExp(`<${name}>`), new RegExp(`</${name}>`), all(...edits), name);
// Replacements are functions: in a text pattern, "$1" followed by a digit would be read as another group.
const value = (name, v) => t => swap(t, new RegExp(`(<${name} value=")[^"]*(")`), (m, a, b) => a + v + b, 1, name);
const view = (text, name, edits) => inside(text, new RegExp(`<view name="${name}">`), /<\/view>/, all(...edits), name);
const weights = v => t => swap(t, /<face_lod_weights [^>]*>/, `<face_lod_weights ${['left', 'right', 'top', 'bottom', 'front', 'back'].map(s => `${s}="${v}"`).join(' ')} />`, 1, 'face_lod_weights');
// Weather files hold curves over the height of the sun: e = degrees, 0 to 90 before noon, 90 to 180 after it. The rule gets value and height,
// and must change exactly so many points.
const curve = (name, times, rule) => block(name, t => {
  let n = 0; const out = swap(t, /(<el e="([-\d.]+)" value=")([-\d.]+)(")/g, (m, a, e, v, b) => { const now = rule(+v, +e); if (now === +v) return m; n++; return a + now.toFixed(6) + b; }, undefined, name);
  if (n !== times) throw new Error(`${name}: ${n} points changed, expected ${times}`); return out;
});
const from = (was, now) => v => v === was ? now : v; // change this one stock value, leave any other

// ---------- race paint: BMW, Escort, F40, GT86, MX-5, R34, RX-7 ----------
// The weather file lets race paint mirror at 0.4 and normal paint at 0.9. Stickers follow, up to the 0.6 they have on normal paint.
const paint = all(...['RaceCarPaint', 'RaceCarPaintMetallic'].map(kind => block(kind,
  ...['EnvMapFactorNear', 'EnvMapFactorFar'].map(n => curve(n, 1, from(0.4, set('mirror')))), ...['VinylEMapFactorNear', 'VinylEMapFactorFar'].map(n => curve(n, 1, from(0.4, Math.min(0.6, set('mirror'))))))));

// ---------- air: small lens rings, soft glow, haze and light shafts at low sun ----------
const air = all(
  curve('SunLensFlareGlobalIntensityScaler', 6, v => v / 4), // the large coloured rings lay over the car
  ...['HDRBloomFactor', 'CPHDRBloomFactor'].flatMap(n => [0, 1, 2, 3].map(i => t => block(`${n}_${i}`, s => swap(s, /value="([\d.]+)"/g, (m, v) => `value="${(v * 0.6).toFixed(6)}"`, undefined, n))(t))), // CP = seen from inside the car
  curve('FogMaxDistance', 1, from(5000, set('haze'))), ...['FogMaxEffect', 'FogMaxAwayEffect'].map(n => curve(n, 4, from(0.3, 0.4))), // 0.3 stands only at 5 and 10 degrees, noon has 0.4 already
  curve('GodrayExposure', 4, v => v === 0.025 ? 0.045 : v === 0.055 ? 0.08 : v));

// ---------- tone: our own colour table ----------
// The game lays a table of 32 x 32 x 32 colours over the finished picture. The stock one adds 20 % contrast and takes 9 % of the colour, and
// leaves the road brown and the sky green-blue. We name the mildest stock table and put our own content over it: if the game ever ignores the
// picture, the mild stock table is still there. The tone curve of the game (HDRInsomniac) stays: README.md says why.
const TABLE = 'cont10_desat0_colcube';
const cube = block('ColourCubeTexture', t => swap(t, /value="cont\d+_desat\d+_colcube"/g, m => /cont0_/.test(m) ? m : `value="${TABLE}"`, undefined, 'colour table')); // cont0 is the night
// In and out on the screen, 0 to 255: a soft foot for depth, and white that does not burn out
const TONE = [[0, 0], [8, 6], [20, 16], [40, 34], [67, 64], [112, 118], [160, 171], [213, 217], [240, 238], [255, 251]];
const slopes = TONE.slice(1).map((p, i) => (p[1] - TONE[i][1]) / (p[0] - TONE[i][0])), bend = TONE.map((p, i) => i === 0 ? slopes[0] : i === slopes.length ? slopes[i - 1] : 2 * slopes[i - 1] * slopes[i] / (slopes[i - 1] + slopes[i])); // harmonic mean: the curve never dips
function tone(x) {
  let i = 0; while (i < TONE.length - 2 && x > TONE[i + 1][0]) i++; const [a, b] = [TONE[i], TONE[i + 1]], h = b[0] - a[0], t = (x - a[0]) / h, u = 1 - t;
  return (1 + 2 * t) * u * u * a[1] + t * u * u * h * bend[i] + t * t * (3 - 2 * t) * b[1] - t * t * u * h * bend[i + 1];
}
const ramp = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, band = (a, b, c, d, x) => ramp(a, b, x) * (1 - ramp(c, d, x));
function grade(rgb) { // 0 to 1 in and out
  let v = rgb.map(x => tone(x * 255)); const [r, g, b] = v, hi = Math.max(r, g, b), lo = Math.min(r, g, b), gap = hi - lo, l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const hue = !gap ? 0 : (hi === r ? 60 * (g - b) / gap + 360 : hi === g ? 120 + 60 * (b - r) / gap : 240 + 60 * (r - g) / gap) % 360, full = hi ? gap / hi : 0;
  const road = 0.7 * band(8, 20, 42, 58, hue) * (1 - ramp(0.42, 0.66, full)) * (1 - ramp(120, 190, l)), keep = 0.97 * (1 - road); // dull brown turns grey. Gold wheels have more colour, a sunset is brighter: both stay
  v = v.map(x => l + (x - l) * keep);
  v[1] -= 0.15 * band(165, 180, 200, 215, hue) * ramp(0.05, 0.2, full) * gap * keep; // a clear sky is blue, not turquoise: 9 degrees of hue
  const shade = 3 * band(6, 30, 60, 130, l); v[0] -= 0.6 * shade; v[2] += shade; // shade outdoors is lit by the sky
  return v.map(x => Math.min(1, Math.max(0, x / 255)));
}
// 1024 x 32 pixels in ten bits for each colour: red along x, green along y, a new square for each step of blue. Read from the stock table that changes nothing.
function table(stock) {
  if (stock.length !== 148 + 4 * 32 ** 3 || stock.readUInt32LE(16) !== 1024 || stock.readUInt32LE(12) !== 32 || stock.readUInt32LE(128) !== 24) throw new Error('the colour table is not the kind of picture we know');
  const out = Buffer.from(stock);
  for (let b = 0; b < 32; b++) for (let g = 0; g < 32; g++) for (let r = 0; r < 32; r++) { const [x, y, z] = grade([r / 31, g / 31, b / 31]).map(v => Math.round(v * 1023)); out.writeUInt32LE((3 << 30 | z << 20 | y << 10 | x) >>> 0, 148 + 4 * (g * 1024 + b * 32 + r)); }
  return out;
}

// ---------- the parts ----------
const WEATHER = 'Pakfiles/WEATHERDATA.bff', CLEAR = 'tracks\\_data\\weather\\default_clear.wtc', wtc = (name, edit) => [`tracks\\_data\\weather\\${name}.wtc`, WEATHER, edit]; // every weather starts with default_clear
const TONES = [...['med_cloud', 'hazy', 'overcast'].map(n => wtc(n, cube)), [`tracks\\_data\\weather\\textures\\colourcubes\\${TABLE}.dds`, 'Pakfiles/WEATHERTEXTURES.bff', table]];
// Wet ground. A puddle mirrors 0.2 by day in stock, 0.3 to 0.5 at night. The water level stays, because it may be the grip.
const full = n => curve('FullPuddleReflectionFactor', n, v => v < 0.3 ? 0.45 : 0.7), least = n => curve('MinPuddleReflectionFactor', n, v => Math.max(v, 0.2));
const PARTS = {
  paint: [[CLEAR, WEATHER, paint]],
  tone: [[CLEAR, WEATHER, cube], ...TONES],
  air: [[CLEAR, WEATHER, air]],
  look: [[CLEAR, WEATHER, all(paint, cube, air)], ...TONES], // the three above in one, because two archives with the same file would hide each other
  // The road of Drift Yard is the one of the stock kart track Chesterfield, so that track changes too. Both numbers stand like this on other stock roads.
  tarmac: [['tracks\\chesterfield\\road_main_new_generic_lt.bmt', 'Pakfiles/TRACKS/SUM_chesterfield.bff', b => bmt.edit(b, { params: { broadNormalStrength: set('bumps'), globalSpecularFactor: 1 } })]],
  wet: [
    wtc('rain', all(curve('MaxPuddlesSize', 1, from(0.25, 0.4)), block('WetSurface', block('Road', least(8), full(10)), block('Kerbs', least(2), full(6))))),
    wtc('storm', all(curve('MaxPuddlesSize', 1, from(0.35, 0.45)), block('WetSurface', block('Road', least(8), full(10))))), // storm comes after rain and has numbers of its own
  ],
  // What the car paint mirrors. Stock draws the world for it only 100 m far, with the coarse models, and renews 3 or 4 of the 6 sides per frame.
  reflections: [
    ['render\\viewsettings.xml', 'Pakfiles/IGPHASEACTIVATE.bff', t => {
      t = view(t, 'outsideEnvmap', [value('range', '400.0'), value('lod_scale', '1.5'), value('lod_offset', '5.0'), weights('1.0')]);
      for (const wet of ['wetreflecttrack', 'wetreflectcars']) t = view(t, wet, [value('lod_scale', '1.0'), value('lod_offset', '5.0')]); // wet ground: same distance, finer models
      return t;
    }],
    ['cameras\\cameraconfig.xml', 'Pakfiles/IGPHASEACTIVATE.bff', t => swap(t, /(name="EnvMapUpdatesPerFrame" data=")[34](")/g, (m, a, b) => a + '6' + b, 48, 'EnvMapUpdatesPerFrame')], // all six sides, every frame
    ['tracks\\_data\\tracks.cul', 'Pakfiles/IGPHASEACTIVATE.bff', t => inside(t, /<ENVMAP>/, /<\/ENVMAP>/, s => swap(s, /SIZE="6\.0"/, 'SIZE="2.0"', 1, 'ENVMAP size'), 'ENVMAP')], // smaller things may show too
  ],
};

const read = (archive, name) => { const a = open(archive); try { const e = a.entries.find(e => e.name.toLowerCase() === name); if (!e) throw new Error(`${name} is not in ${archive}`); return Buffer.from(a.read(e)); } finally { a.close(); } };
const patchFile = part => path.join(OUT, part, 'Pakfiles', SLOT[part], 'patch.bff'), isText = name => /\.(wtc|xml|cul)$/.test(name);
// latin1 keeps every byte we do not touch, whatever the encoding of the file is.
const made = part => PARTS[part].map(([name, archive, edit]) => { const stock = read(archive, name), data = isText(name) ? Buffer.from(edit(stock.toString('latin1')), 'latin1') : edit(stock); return { name, archive, stock, data }; });

function changes({ name, stock, data }) {
  if (/\.bmt$/.test(name)) { const [a, b] = [stock, data].map(d => bmt.view(bmt.parse(d))); return Object.keys(b.params).filter(k => a.params[k] !== b.params[k]).map(k => `${k}: ${a.params[k]}  ->  ${b.params[k]}`); }
  if (/\.dds$/.test(name)) return [['grey 20', 20, 20, 20], ['grey 40', 40, 40, 40], ['grey 112', 112, 112, 112], ['grey 240', 240, 240, 240], ['brown road', 93, 80, 68], ['sky', 100, 170, 190], ['red paint', 180, 30, 30]].map(([n, ...c]) => `${n}: ${c.join(' ')}  ->  ${grade(c.map(v => v / 255)).map(v => Math.round(v * 255)).join(' ')}`);
  const x = stock.toString('latin1').split(/\r?\n/), y = data.toString('latin1').split(/\r?\n/);
  if (x.length !== y.length) throw new Error('an edit changed the number of lines');
  let last = ''; return x.flatMap((l, i) => { const tag = l.match(/^\s*<([A-Za-z_]\w*)>\s*$/); if (tag) last = tag[1]; return l === y[i] ? [] : [`${i + 1}: ${last && /<el /.test(l) ? last + ' ' : ''}${l.trim()}  ->  ${y[i].trim()}`]; });
}
function build(parts) {
  for (const part of parts) {
    const list = made(part), data = pack(list.map(f => ({ name: f.name, data: f.data, time: new Date(2026, 11, 28) })), { name: 'patch' }), rows = list.map(changes);
    fs.mkdirSync(path.dirname(patchFile(part)), { recursive: true }); writeArchive(patchFile(part), data);
    fs.writeFileSync(path.join(OUT, part, 'changes.txt'), list.map((f, i) => `${f.name}   (stock: ${f.archive})\n` + rows[i].map(s => '  ' + s).join('\n')).join('\n\n') + '\n');
    console.log(`${part.padEnd(12)} Pakfiles/${SLOT[part]}/patch.bff  ${data.length} bytes  ${list.length} file${list.length > 1 ? 's' : ''}  ${rows.flat().length} changes\n             sha256 ${sha(data)}`);
  }
}
function check(parts) {
  for (const part of parts) {
    if (!fs.existsSync(patchFile(part))) { console.log(`${part.padEnd(12)} NOT ok, not built yet`); process.exitCode = 1; continue; }
    const list = made(part), a = open(patchFile(part)); let bad = 0; const no = t => { bad++; console.log('  ' + t); };
    try {
      if (a.entries.length !== list.length) no('wrong number of files');
      for (const f of list) {
        const e = a.entries.find(e => e.name.toLowerCase() === f.name); if (!e || !Buffer.from(a.read(e)).equals(f.data)) no('differs: ' + f.name);
        if (f.stock.equals(f.data)) no('changes nothing: ' + f.name);
        if (!isText(f.name)) continue;
        if (/\$\d/.test(f.data.toString('latin1')) && !/\$\d/.test(f.stock.toString('latin1'))) no('broken replacement: ' + f.name);
        const count = s => (s.toString('latin1').match(/<[A-Za-z_]/g) || []).length; if (count(f.stock) !== count(f.data)) no('tags differ: ' + f.name);
      }
      if (part === 'tone' || part === 'look') { // the table: darker stays darker, and a grey keeps no more than a breath of blue
        let last = [-1, -1, -1]; for (let i = 0; i <= 255; i++) { const v = grade([i / 255, i / 255, i / 255]).map(x => x * 255); if (v.some((x, k) => x < last[k])) no(`the colour table turns back at grey ${i}`); if (Math.max(...v) - Math.min(...v) > 5) no(`the colour table tints grey ${i}`); last = v; }
      }
    } finally { a.close(); }
    console.log(`${part.padEnd(12)} ${bad ? 'NOT ok' : 'ok'}   sha256 ${sha(fs.readFileSync(patchFile(part)))}`); if (bad) process.exitCode = 1;
  }
}
module.exports = { grade, PARTS };
if (require.main === module) try {
  const parts = WORDS.filter(w => PARTS[w]), odd = WORDS.find(w => !PARTS[w] && w !== '--check' && !w.includes('=')); if (odd) throw new Error(`"${odd}" is no part: ${Object.keys(PARTS).join(', ')}`);
  (WORDS.includes('--check') ? check : build)(parts.length ? parts : Object.keys(PARTS));
} catch (e) { console.error(e.message); process.exitCode = 1; }
