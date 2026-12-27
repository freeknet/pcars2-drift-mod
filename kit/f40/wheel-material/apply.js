// Our own satin gold for the F40 wheels, for tools/build-cars.js --gold 1 or --gold 2. See README.md. Nothing here runs by itself.
//   forBuilder(way)          all of it for one way: { way, files, mesh(name), list(buffer) }. It uses the pieces below
//   wheelMeshes(way)         Map: mesh name -> parsed mesh, the rims and blur wheels laid out for our textures
//   TEXTURES, TYRES          the game paths of our five wheel and five tyre textures, with the stock texture each one stands in for
//   files('livery')          way 1: { game path: file on disk } for the ten textures
//   files('material')        way 2: the wheel textures plus our two materials. Tyres keep the pictures of the game
//   liveryText(text)         way 1: the text of a .rcf with our textures put into every livery
//   ownMaterials(mesh)       way 2: a parsed mesh (tools/mesh.js) with the stock wheel materials exchanged for ours
//   node kit/f40/wheel-material/apply.js      writes the two materials again
'use strict';
const fs = require('fs'), path = require('path'), bmt = require('./bmt.js'), dds = require('./dds.js');
const CAR = 'vehicles\\ferrari_f40_lm\\', TEX = 'vehicles\\textures\\', STOCK = path.join(__dirname, '..', '..', '..', 'extracted', 'Ferrari_F40_LM');
const TEXTURES = ['diff', 'spec', 'nmp8888', 'blur_diff', 'blur_spec'].map(k => ({ stock: `${TEX}ferrari_f40lm_wheel_${k}.dds`, ours: `${TEX}drift_f40_wheel_${k}.dds` }));
const TYRES = ['diff', 'spec', 'nmp8888', 'blur_diff', 'blur_spec'].map(k => ({ stock: `${TEX}common_tire_${k}.dds`, ours: `${TEX}drift_f40_tire_${k}.dds` })); // every stock livery swaps these for a tyre brand; we put ours there instead
const MATERIALS = ['WHEEL', 'WHEEL_ALPHA'].map(n => ({ stock: 'FERRARI_F40LM_' + n, ours: 'DRIFT_F40_' + n }));
const disk = game => path.join(__dirname, ...game.split('\\')), lc = s => s.toLowerCase();

// A copy of the stock material in which only its name and the five texture paths are different.
const material = m => bmt.edit(fs.readFileSync(path.join(STOCK, ...CAR.split('\\'), lc(m.stock) + '.bmt')), { strings: { [m.stock]: m.ours, ...Object.fromEntries(TEXTURES.map(t => [t.stock, t.ours])) } });
const files = way => Object.fromEntries([...TEXTURES.map(t => t.ours), ...(way === 'material' ? MATERIALS.map(m => CAR + lc(m.ours) + '.bmt') : TYRES.map(t => t.ours))].map(g => [g, disk(g)]));

function liveryText(text) {
  const nl = text.includes('\r\n') ? '\r\n' : '\n', all = [...TEXTURES, ...TYRES], ours = new Set(all.map(t => lc(t.stock))); let n = 0;
  const out = text.replace(/(<CONDITION LIVERY="\d+">)([\s\S]*?)(\r?\n[ \t]*<\/CONDITION>)/g, (_, open, body, close) => {
    n++; const kept = body.split(/\r?\n/).filter(l => !ours.has(lc((l.match(/<REPLACE\s+TEXTURE="([^"]+)"/i) || [])[1] || '')));
    return open + [...kept, ...all.map(t => `\t\t<REPLACE TEXTURE="${t.stock}" NEWTEXTURE="${t.ours}" />`)].join(nl) + close;
  });
  if (!n) throw new Error('no livery conditions in this .rcf'); return out;
}
const ownMaterials = mesh => ({ ...mesh, materials: mesh.materials.map(t => { const m = MATERIALS.find(m => lc(t.path).endsWith('\\' + lc(m.stock) + '.mtx')); return m ? { ...t, path: t.path.replace(/[^\\]+$/, m.ours + '.mtx') } : t; }) });

// The rims and blur wheels of the kit once more: same shape, laid out for our textures. Made in memory, build/kit/f40 stays as it is.
function wheelMeshes(way) {
  const wheels = require('../parts/wheels.js'), stance = require('../stance.json'), M = require('../../../tools/mesh.js'), out = new Map();
  for (const [detail, lod] of [['near', 'LODA'], ['far', 'LODB']]) {
    const slots = Object.groupBy([...wheels.build({ stance, detail, finish: 'own' }), ...wheels.buildBlur({ stance, detail, finish: 'own' })].filter(p => !p.slot.startsWith('TIRE')), p => p.slot);
    for (const [slot, parts] of Object.entries(slots)) { const name = `DRIFT_F40_${slot}_${lod}`, m = M.parse(M.write(parts, { name })); out.set(name, way === 2 ? ownMaterials(m) : m); }
  }
  return out;
}
function forBuilder(way) {
  const fail = m => { throw new Error('own gold: ' + m); }; if (way !== 1 && way !== 2) fail('there is way 1 and way 2 only');
  const whole = (game, b) => { try { if (!game.endsWith('.dds')) return bmt.build(bmt.parse(b)).equals(b); const last = dds.read(b, b.readUInt32LE(28) - 1); return last.w === 1 && last.h === 1 && b.length === dds.length(b); } catch { return false; } };
  const ready = Object.entries(files(way === 2 ? 'material' : 'livery')).map(([game, file]) => {
    const make = `Make it with: node kit/f40/wheel-material/${game.endsWith('.dds') ? 'make-textures' : 'apply'}.js`; if (!fs.existsSync(file)) fail(`${path.basename(file)} is missing. ${make}`);
    const b = fs.readFileSync(file); if (!whole(game, b)) fail(`${path.basename(file)} is damaged. ${make}`); return [game, b];
  });
  let meshes; // made when the first one is asked for
  return { way, files: ready, mesh: name => (meshes ??= wheelMeshes(way)).get(name) || fail('there is no wheel called ' + name),
    list: way === 2 ? b => b : b => { // a livery without a block of its own would keep the stock wheel picture on our wheels
      const text = b.toString('latin1'), bare = [...text.matchAll(/<NAME LIVERY="(\d+)"/g)].map(m => m[1]).filter(id => !text.includes(`<CONDITION LIVERY="${id}">`)); if (bare.length) fail(`livery ${bare.join(', ')} has no block in the livery list`);
      return Buffer.from(liveryText(text), 'latin1');
    } };
}

module.exports = { TEXTURES, TYRES, MATERIALS, files, material, liveryText, ownMaterials, wheelMeshes, forBuilder };
if (require.main === module) for (const m of MATERIALS) { const f = disk(CAR + lc(m.ours) + '.bmt'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, material(m)); console.log(f); }
