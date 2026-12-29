// Checks our ReShade presets without ReShade: every effect and setting must exist and lie inside its allowed range.
//   node visuals/check.js
//   node visuals/check.js --log "<game folder>/ReShade.log"     after the first start: which effects did not compile
// Names and ranges were read on 27 December 2026 in the public source of each effect. A newer effect can differ: ReShade then takes its own default.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const RANGE = {
  'MartysMods_LAUNCHPAD.fx': { OPTICAL_FLOW_Q: ['int', 0, 2], NORMALS_MODE: ['int', 0, 2], TEXTURED_NORMALS_INTENSITY: ['float', 0, 1], TEXTURED_NORMALS_RADIUS: ['float', 0, 1] },
  'MartysMods_MXAO.fx': { MXAO_GLOBAL_SAMPLE_QUALITY_PRESET: ['int', 0, 6], SHADING_RATE: ['int', 0, 2], MXAO_SAMPLE_RADIUS: ['float', 0.5, 10], MXAO_WORLDSPACE_ENABLE: ['bool'], MXAO_SSAO_AMOUNT: ['float', 0, 1], MXAO_FADE_DEPTH: ['float', 0, 1], MXAO_FILTER_SIZE: ['int', 0, 2] },
  'MartysMods_SMAA.fx': { EDGE_DETECTION_MODE: ['int', 0, 3], SMAA_THRESHOLD: ['float', 0.05, 0.2], SMAA_MAX_SEARCH_STEPS: ['int', 0, 112], SMAA_CORNER_ROUNDING: ['int', 0, 100] },
  'MartysMods_LOCALLAPLACIAN.fx': { STRENGTH: ['float', -1, 1], INTERP: ['int', 0, 1] },
  'Vibrance.fx': { Vibrance: ['float', -1, 1], VibranceRGBBalance: ['float3', 0, 10] },
  'LiftGammaGain.fx': { RGB_Lift: ['float3', 0, 2], RGB_Gamma: ['float3', 0, 2], RGB_Gain: ['float3', 0, 2] },
  'MartysMods_SHARPEN.fx': { SHARP_AMT: ['float', 0, 1], QUALITY: ['int', 0, 1] },
  'dh_uber_rt.fx': { fGIRenderScale: ['float', 0, 1], iRTMaxRays: ['int', 1, 6], iSmoothRadius: ['int', 0, 16], iGIFrameAccu: ['int', 1, 32], fSkyColor: ['float', 0, 1], fSaturationBoost: ['float', 0, 1], fGILightMerging: ['float', 0, 1], fGIDarkMerging: ['float', 0, 1], fGIFinalMerging: ['float', 0, 2], bRemoveAmbient: ['bool'], fAOMultiplier: ['float', 0, 5], bSSR: ['bool'], fSSRRenderScale: ['float', 0, 1], fSSRMerging: ['float', 0, 1], fDistanceFading: ['float', 0, 1], iHudBorderProtectionRadius: ['int', 1, 256], fSkyDepth: ['float', 0, 1] },
  'CinematicDOF.fx': { UseAutoFocus: ['bool'], UseMouseDrivenAutoFocus: ['bool'], AutoFocusPoint: ['float2', 0, 1], AutoFocusTransitionSpeed: ['float', 0.001, 1], FocalLength: ['float', 10, 300], FNumber: ['float', 1, 22], FarPlaneMaxBlur: ['float', 0, 8], NearPlaneMaxBlur: ['float', 0, 4], BlurQuality: ['float', 2, 30], HighlightBoost: ['float', 0, 1], PostBlurSmoothing: ['float', 0, 2] },
  'MartysMods_SOLARIS.fx': { HDR_EXPOSURE: ['float', -5, 5], HDR_WHITEPOINT: ['float', 0, 12], HDR_BLOOM_INT: ['float', 0, 1], HDR_BLOOM_RADIUS: ['float', 0, 1], HDR_BLOOM_HAZYNESS: ['float', 0, 1], BLOOM_DEPTH_MASK: ['bool'] },
  'MartysMods_FILMGRAIN.fx': { GRAIN_TYPE: ['int', 0, 1], FILM_MODE: ['int', 0, 1], GRAIN_FPS: ['int', 0, 5], GRAIN_INTENSITY_ANALOG: ['float', 0, 1], GRAIN_SIZE: ['float', 0, 1], FILM_CURVE_GAMMA: ['float', -1, 1], FILM_CURVE_TOE: ['float', -1, 1] },};
const TECHNIQUES = {
  'MartysMods_LAUNCHPAD.fx': 'MartysMods_Launchpad', 'MartysMods_MXAO.fx': 'MartysMods_MXAO', 'MartysMods_SMAA.fx': 'MartysMods_AntiAliasing', 'MartysMods_SOLARIS.fx': 'MartysMods_SOLARIS',
  'MartysMods_SHARPEN.fx': 'MartyMods_Sharpen', 'MartysMods_FILMGRAIN.fx': 'MartyMods_FilmGrain', // these two really are written without the first s
  'MartysMods_LOCALLAPLACIAN.fx': 'MartysMods_LocalLaplacian', 'dh_uber_rt.fx': 'DH_UBER_RT', 'CinematicDOF.fx': 'CinematicDOF',
  'LiftGammaGain.fx': 'LiftGammaGain', 'Vibrance.fx': 'Vibrance', 'DisplayDepth.fx': 'DisplayDepth',
  'TimeJump.fx': 'TimeJump', // our own, kit/delorean/fx
};
const DEFINES = ['MXAO_AO_TYPE', 'MXAO_USE_LAUNCHPAD_NORMALS', 'USE_MARTY_LAUNCHPAD_MOTION'];

function check(file) {
  const bad = [], names = {}, seen = new Set(); let section = '', count = 0;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    if (!line || line.startsWith(';')) continue;
    const head = line.match(/^\[(.+)\]$/); if (head) { section = head[1]; if (!RANGE[section]) bad.push('unknown effect ' + section); continue; }
    const at = line.indexOf('='), key = line.slice(0, at), value = line.slice(at + 1);
    if (seen.has(section + key)) bad.push(`${section} ${key} is there twice`); seen.add(section + key);
    if (!section) { names[key] = value; continue; }
    if (key === 'PreprocessorDefinitions') { for (const d of value.split(',')) if (!DEFINES.includes(d.split('=')[0])) bad.push('unknown define ' + d); continue; }
    const r = RANGE[section]?.[key]; count++; if (!r) { bad.push(`${section} has no ${key}`); continue; }
    const v = value.split(',').map(Number), size = +(r[0].match(/^float(\d)$/)?.[1] ?? 1);
    if (v.length !== size || v.some(Number.isNaN)) bad.push(`${key}: ${size} number(s) expected`);
    if (r[0] === 'bool' && ![0, 1].includes(v[0]) || r[0] === 'int' && !Number.isInteger(v[0])) bad.push(`${key}: wrong kind of number`);
    if (r.length === 3 && v.some(x => x < r[1] || x > r[2])) bad.push(`${key} = ${value} is outside ${r[1]} to ${r[2]}`);
  }
  const list = k => (names[k] || '').split(',').filter(Boolean), good = t => { const [a, b] = t.split('@'); return TECHNIQUES[b] === a; };
  for (const t of [...list('Techniques'), ...list('TechniqueSorting')]) if (!good(t)) bad.push('unknown technique ' + t);
  for (const t of list('Techniques')) if (!list('TechniqueSorting').includes(t)) bad.push('not in the order list: ' + t);
  for (const k of Object.keys(names)) if (k.startsWith('Key') && !good(k.slice(3))) bad.push('key for an unknown technique: ' + k);
  if (!list('Techniques')[0]?.includes('Launchpad')) bad.push('Launchpad must run first, others read what it makes');
  console.log(`${path.basename(file).padEnd(16)} ${bad.length ? 'NOT ok' : 'ok'}, ${count} settings, ${list('Techniques').length} effects on\n${bad.map(b => '  ' + b + '\n').join('')}`.trimEnd());
  return bad.length;
}
function log(file) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const loud = lines.filter(l => /ERROR|Failed/i.test(l)); console.log(lines.slice(0, 1).join('')); console.log(loud.length ? loud.slice(0, 40).join('\n') : 'no errors in the log'); return loud.length;
}
// Each preset key needs a preset that is there, in the same order
function keys() {
  const dir = path.join(__dirname, 'reshade'), text = fs.readFileSync(path.join(dir, 'ReShade-additions.ini'), 'utf8'), line = k => (text.match(new RegExp(`^${k}=(.*)$`, 'm'))?.[1] ?? '').split(',');
  const paths = line('PresetShortcutPaths').map(p => p.replace(/^\.\\/, '')), bad = paths.filter(p => !fs.existsSync(path.join(dir, p))).map(p => 'no preset ' + p); if (line('PresetShortcutKeys').length !== 4 * paths.length) bad.push('PresetShortcutKeys: four numbers for each preset expected');
  for (const p of LOOKS) if (!paths.includes(p)) bad.push('no key for ' + p);
  console.log(`${'keys'.padEnd(16)} ${bad.length ? 'NOT ok' : 'ok'}, ${paths.length} presets${bad.map(b => '\n  ' + b).join('')}`); return bad.length;
}
const LOOKS = ['Drift-Drive.ini', 'Drift-Photo.ini', 'Drift-Max.ini'], i = process.argv.indexOf('--log');
process.exitCode = (i > 0 ? log(process.argv[i + 1]) : LOOKS.reduce((n, f) => n + check(path.join(__dirname, 'reshade', f)), keys())) ? 1 : 0;
