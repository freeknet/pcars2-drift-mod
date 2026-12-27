// What the car builder needs for our own wheel textures (materials.json, wheels.finish "own"). See README.md. Nothing here runs by itself.
//   TEXTURES                 the five game paths of our textures, with the stock texture each one stands in for
//   files('livery')          way 1: { game path: file on disk } for the five textures
//   files('material')        way 2: the same plus our two materials
//   liveryText(text)         way 1: the text of a .rcf with our textures put into every livery
//   ownMaterials(mesh)       way 2: a parsed mesh (tools/mesh.js) with the stock wheel materials exchanged for ours
//   node kit/f40/wheel-material/apply.js      writes the two materials again
'use strict';
const fs = require('fs'), path = require('path'), bmt = require('./bmt.js');
const CAR = 'vehicles\\ferrari_f40_lm\\', TEX = 'vehicles\\textures\\', STOCK = path.join(__dirname, '..', '..', '..', 'extracted', 'Ferrari_F40_LM');
const TEXTURES = ['diff', 'spec', 'nmp8888', 'blur_diff', 'blur_spec'].map(k => ({ stock: `${TEX}ferrari_f40lm_wheel_${k}.dds`, ours: `${TEX}drift_f40_wheel_${k}.dds` }));
const MATERIALS = ['WHEEL', 'WHEEL_ALPHA'].map(n => ({ stock: 'FERRARI_F40LM_' + n, ours: 'DRIFT_F40_' + n }));
const disk = game => path.join(__dirname, ...game.split('\\')), lc = s => s.toLowerCase();

// A copy of the stock material in which only its name and the five texture paths are different.
const material = m => bmt.edit(fs.readFileSync(path.join(STOCK, ...CAR.split('\\'), lc(m.stock) + '.bmt')), { strings: { [m.stock]: m.ours, ...Object.fromEntries(TEXTURES.map(t => [t.stock, t.ours])) } });
const files = way => Object.fromEntries([...TEXTURES.map(t => t.ours), ...(way === 'material' ? MATERIALS.map(m => CAR + lc(m.ours) + '.bmt') : [])].map(g => [g, disk(g)]));

function liveryText(text) {
  const nl = text.includes('\r\n') ? '\r\n' : '\n', wheel = new Set(TEXTURES.map(t => lc(t.stock))); let n = 0;
  const out = text.replace(/(<CONDITION LIVERY="\d+">)([\s\S]*?)(\r?\n[ \t]*<\/CONDITION>)/g, (_, open, body, close) => {
    n++; const kept = body.split(/\r?\n/).filter(l => !wheel.has(lc((l.match(/<REPLACE\s+TEXTURE="([^"]+)"/i) || [])[1] || '')));
    return open + [...kept, ...TEXTURES.map(t => `\t\t<REPLACE TEXTURE="${t.stock}" NEWTEXTURE="${t.ours}" />`)].join(nl) + close;
  });
  if (!n) throw new Error('no livery conditions in this .rcf'); return out;
}
const ownMaterials = mesh => ({ ...mesh, materials: mesh.materials.map(t => { const m = MATERIALS.find(m => lc(t.path).endsWith('\\' + lc(m.stock) + '.mtx')); return m ? { ...t, path: t.path.replace(/[^\\]+$/, m.ours + '.mtx') } : t; }) });

module.exports = { TEXTURES, MATERIALS, files, material, liveryText, ownMaterials };
if (require.main === module) for (const m of MATERIALS) { const f = disk(CAR + lc(m.ours) + '.bmt'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, material(m)); console.log(f); }
