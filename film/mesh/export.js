// Our own car bodies for the film: reads the part modules in kit/, never a file of the game, and writes build/film/mesh/<car>.bin and <car>.json.
//   node --no-warnings film/mesh/export.js [f40 rx7 supra eclipse delorean]        about a minute for each car, most of it is soft shade (--rough: quick and blotchy)
//   supra and eclipse are the two street cars, Tidebreaker and Static
// Of the F40 there are only our own parts: wide body, wing and wheels. The car in between belongs to the game and is not drawn.
// The .bin, little endian, places in the .json: vertices of 20 bytes [x y z int16 | piece, kind uint8 | normal as octahedron 2 x int16 | r g b shade uint8 | metal, gloss uint8 | 2 empty],
//   triangles uint32 (first what can be seen of the whole car, then what is hidden inside, then clear glass), fine lines uint32 pairs, strong edges (seen ones first) of 16 bytes [a xyz, b xyz int16 | piece, strength uint8 | 2 empty], soft shade on the floor uint8.
'use strict';
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), MOD = path.join(__dirname, '..', '..'), OUT = path.join(MOD, 'build', 'film', 'mesh');
const STEP = 10000; // positions in tenths of a millimetre: fits 3.27 m each way
const KIND = { plain: 0, paint: 1, steel: 2, carbon: 3, glass: 4, lamp: 5, tyre: 6, beam: 7, skin: 8 }; // skin: paint that takes its colour from our whole painted picture. One colour for each corner would smear the stripes
// Badges of car makers are part of the bodies, and so they count, but the film does not draw them.
const NO_LOGO = /^SHIELD_|^BANNER|^BADGE$|^REAR_NAME$|^HEADREST_BADGES$/;

// ---- pieces: which parts fly together, what the film calls them, at which of seven moments they snap in, where from (metres; x is for the left side, y up, nose at -z), turn in degrees
const WHEEL = [[/^TIRE_/, 'TYRE', 1, [0.75, 0.05, 0], [0, 0, 0], 'wheel'], [/^(DISC|CALIPER)_[LR][FR](_|$)/, 'BRAKE', 1, [0.35, 0, 0], [0, 0, 0], 'wheel'], [/^WHEEL_/, 'WHEEL', 2, [1.75, 0.12, 0], [0, 0, 0], 'wheel']];
const PIECES = {
  f40: [...WHEEL,
    [/^(SILL|SKIRT)/, 'SILL', 3, [1.5, -0.02, 0.35], [0, 14, -10], 'side'], [/^FLARE_[LR]F(_PLASTIC|_METAL|_RUBBER)?$/, 'FRONT FENDER', 4, [1.35, 0.75, -0.7], [16, 24, -16], 'side'], [/^FLARE_[LR]F/, 'FRONT ARCH', 3, [0.9, 0.2, -0.25], [0, 18, 0], 'side'],
    [/^FLARE_[LR]R(_PLASTIC|_METAL|_RUBBER)?$/, 'REAR FENDER', 5, [1.3, 0.8, 0.9], [-14, -26, -14], 'side'], [/^FLARE_[LR]R/, 'REAR ARCH', 4, [0.95, 0.2, 0.3], [0, -18, 0], 'side'],
    [/^SPLITTER|^CANARDS/, 'FRONT SPLITTER', 6, [0, -0.03, -1.75], [-7, 0, 0]], [/^(AIR_DAM|NOSE_FRAME|TOW_STRAP|FRONT_)/, 'AIR DAM', 5, [0, 0.42, -1.25], [-24, 0, 0]],
    [/^ROOF_/, 'ROOF SCOOP', 6, [0, 1.15, -0.5], [-26, 0, 0]], [/^REAR_EXHAUST/, 'EXHAUST', 6, [0, 0.1, 1.9], [0, 0, 160]], [/^REAR_DUCKTAIL/, 'DUCKTAIL', 5, [0, 0.95, 0.9], [22, 0, 0]], [/^REAR_WING_NECKS/, 'WING NECKS', 6, [0, 0.75, 0.55], [10, 0, 0]], [/^REAR_WING/, 'REAR WING', 7, [0, 1.35, 1.0], [-20, 0, 0]],
    [/^REAR_DIFFUSER|^REAR_FASTENERS/, 'DIFFUSER', 6, [0, -0.02, 1.7], [9, 0, 0]], [/^REAR_/, 'REAR BUMPER', 4, [0, 0.3, 1.15], [20, 0, 0]]],
  rx7: [...WHEEL,
    [/^(UNDERBODY|ARCH_|APRON_FLOOR|APRON_INNER|EXHAUST_PIPE)/, 'FLOOR', 1, [0, -0.04, 0.8], [0, 0, 0]], [/^CABIN_CAGE/, 'ROLL CAGE', 2, [0, 1.5, 0.5], [0, 28, 0]], [/^CABIN_(SHELL|CLOTH|STITCH|IRON|BELT)/, 'SEATS', 2, [0, 1.0, 0.1], [0, -20, 0]], [/^CABIN_|^FIREWALL/, 'DASHBOARD', 2, [0, 0.95, -1.0], [-18, 0, 0]],
    [/^(DOOR|SIDE_|WINDOW_|HANDLE|LOCK_)/, 'DOOR', 4, [1.45, 0.12, 0.15], [0, -32, 0], 'side'], [/^MIRROR/, 'MIRROR', 6, [1.1, 0.5, -0.6], [0, 60, 30], 'side'], [/^(FENDER|REPEATER|SLOT_)/, 'FRONT FENDER', 4, [1.05, 0.5, -0.95], [10, 26, -12], 'side'],
    [/^BONNET/, 'BONNET', 7, [0, 1.15, -0.85], [-34, 0, 0]], [/^(BUMPER_FRONT|NOSE|INTAKE|MOUTH|DUCT|PLATE_FRONT|TOW)/, 'FRONT BUMPER', 6, [0, 0.12, -1.7], [-16, 0, 0]], [/^(LID|LAMP|HEADLAMP)/, 'POP-UP LAMP', 6, [0.55, 0.75, -1.3], [-50, 20, 0], 'side'],
    [/^(WINDSCREEN|WIPERS|COWL)/, 'WINDSCREEN', 5, [0, 1.0, -0.75], [-22, 0, 0]], [/^WING/, 'REAR WING', 7, [0, 1.2, 0.95], [24, 0, 0]], [/^(HATCH|REAR_GLASS|AERIAL|GLASS_SILL)/, 'HATCH', 5, [0, 1.2, 0.35], [26, 0, 0]],
    [/^(BUMPER_REAR|REAR_SHELF|REFLECTOR|REVERSE|PLATE_REAR|DIFFUSER|EXHAUST|APRON)/, 'REAR BUMPER', 6, [0, 0.1, 1.6], [16, 0, 0]], [/^(TAIL|BRAKE_MIDDLE|LOCK)/, 'TAIL LAMPS', 5, [0, 0.4, 1.3], [-20, 0, 0]], [/./, 'BODY SHELL', 3, [0, 0.95, 0.2], [0, 0, 0]]],
  delorean: [...WHEEL,
    [/^(UNDERBODY|ARCH_|ENGINE_ROOF|EXHAUST)/, 'FLOOR', 1, [0, -0.04, 0.8], [0, 0, 0]], [/^FIFTY/, 'HOOD BOX', 7, [0, 1.25, -0.9], [-24, 30, 0]], [/^NOSE_GUARD/, 'NOSE GUARD', 6, [0, 0.05, -1.8], [-14, 0, 0]], [/^MR_FUSION/, 'MR. FUSION', 7, [0, 1.3, 0.75], [0, 200, 0]],
    [/^(LEFT|RIGHT)_VENT/, 'REACTOR VENT', 7, [0.75, 0.95, 1.2], [-24, 30, 0], 'side'], [/^(DECK|QUARTER_BACK|REAR_GLASS)/, 'REACTOR DECK', 6, [0, 1.35, 1.0], [30, 0, 0]], [/^ROOF_LINK/, 'ROOF LINK', 7, [0, 1.1, -0.2], [0, -60, 0]], [/^(PORT|STARBOARD)_LOOM/, 'CABLE LOOM', 6, [1.25, 0.05, 0.1], [0, 0, -22], 'side'], [/^(LEFT|RIGHT)_RAIL/, 'REAR RAIL', 6, [1.1, 0.55, 1.05], [0, -30, 0], 'side'],
    [/^(FLUX|CONSOLE)/, 'FLUX CAPACITOR', 2, [0, 1.75, 0.9], [0, 60, 0]], [/^(TIME_|OVERHEAD)/, 'TIME CIRCUITS', 2, [0, 1.55, -0.6], [-24, 0, 0]], [/^SEAT|^BELT|^BUCKLE/, 'SEATS', 2, [0, 0.95, 0.25], [0, -20, 0]],
    [/^(DOOR|HANDLE|LOCK_|TOLL|MIRROR)(?!_(SKINS|GRIPS|LEVERS|STRIPS))/, 'DOOR', 5, [1.15, 0.85, 0], [0, 0, 38], 'side'], [/^FENDER/, 'FRONT FENDER', 4, [1.15, 0.3, -0.95], [0, 26, -10], 'side'], [/^(QUARTER|SIDE_SLOT|SLOT_RIBS|SKIRT)/, 'REAR QUARTER', 3, [1.15, 0.35, 0.95], [0, -26, -8], 'side'], [/^ROOF/, 'ROOF', 4, [0, 1.45, 0], [0, 0, 0]],
    [/^(BONNET|FUEL_|GAPS_FLAP)/, 'BONNET', 5, [0, 1.05, -0.95], [-32, 0, 0]], [/^(WINDSCREEN|WIPERS|COWL)/, 'WINDSCREEN', 5, [0, 1.1, -0.6], [-20, 0, 0]], [/^(NOSE|BAND_FRONT|SPOILER|HEADLAMP|LAMP_PAN|GRILLE|BADGE|TURN|MARKER_FRONT|INLET)/, 'NOSE', 4, [0, 0.1, -1.45], [-16, 0, 0]],
    [/^(TAIL|BAND_REAR|SLOT_TUB|MARKER_REAR|PLATE|REAR_NAME)/, 'TAIL', 4, [0, 0.12, 1.5], [16, 0, 0]], [/^(GAPS|FIREWALL|GLASS_SILL|CABIN_WALL|STRIP|SILL_)/, 'FRAME', 3, [0, 0.9, 0], [0, 0, 0]], [/./, 'DASHBOARD', 2, [0, 0.95, -0.95], [-18, 0, 0]]],
};
const PLACE = { LF: 'FRONT LEFT', RF: 'FRONT RIGHT', LR: 'REAR LEFT', RR: 'REAR RIGHT' };
// The two street cars share one list. What no name tells is sorted by its place on the car (streetParts gives it the name FRONT_, REAR_ or IN_ in front).
PIECES.supra = PIECES.eclipse = [...WHEEL,
  [/^IN_.*(CAGE|TUBE|HOOP)/, 'ROLL CAGE', 2, [0, 1.5, 0.5], [0, 28, 0]], [/^IN_.*(SEAT|BUCKET|BELT|HARNESS|BUCKLE|CUSHION|BOLSTER)/, 'SEATS', 2, [0, 1.0, 0.1], [0, -20, 0]], [/^IN_REAR_/, 'BOOT', 2, [0, 1.2, 1.1], [18, 0, 0]], [/^IN_/, 'DASHBOARD', 2, [0, 0.95, -1.0], [-18, 0, 0]],
  [/UNDERPAN|TRAY|FLOOR|SILENCER|ARCH_HOUSE/, 'FLOOR', 1, [0, -0.04, 0.8], [0, 0, 0]], [/WING(?!DOW)/, 'REAR WING', 7, [0, 1.3, 1.0], [24, 0, 0]], [/MIRROR/, 'MIRROR', 6, [1.1, 0.5, -0.6], [0, 60, 30], 'side'],
  [/SPLITTER|CANARD|FIN_FRONT|STRUT_FRONT/, 'FRONT SPLITTER', 6, [0, -0.03, -1.75], [-7, 0, 0]], [/DIFFUSER|STRAKE/, 'DIFFUSER', 6, [0, -0.02, 1.7], [9, 0, 0]], [/EXHAUST|TIP_/, 'EXHAUST', 6, [0, 0.1, 1.9], [0, 0, 160]],
  [/HEADLAMP|PROJECTOR|REFLECTOR_\d|MAIN_BEAM|BEAM_|LENS/, 'HEADLAMP', 6, [0.55, 0.55, -1.4], [-40, 20, 0], 'side'], [/TAIL_(?!$)|BRAKE_/, 'TAIL LAMPS', 5, [0, 0.4, 1.3], [-20, 0, 0]], [/BONNET|HOOD|BADGE/, 'BONNET', 7, [0, 1.15, -0.85], [-34, 0, 0]],
  [/WINDSCREEN|WIPER|COWL/, 'WINDSCREEN', 5, [0, 1.0, -0.75], [-22, 0, 0]], [/HATCH|ANTENNA|AERIAL/, 'HATCH', 5, [0, 1.2, 0.35], [26, 0, 0]], [/ROOF|SCOOP/, 'ROOF', 6, [0, 1.3, 0], [0, 0, 0]], [/SKIRT|SILL/, 'SIDE SKIRT', 5, [1.4, 0, 0.2], [0, 12, -10], 'side'],
  [/GLASS|WINDOW|HANDLE|LOCK/, 'DOOR', 4, [1.45, 0.12, 0.15], [0, -32, 0], 'side'], [/^FRONT_|NOSE/, 'FRONT BUMPER', 6, [0, 0.12, -1.7], [-16, 0, 0]], [/^REAR_|^TAIL$/, 'REAR BUMPER', 6, [0, 0.1, 1.6], [16, 0, 0]], [/./, 'BODY SIDE', 3, [1.2, 0.5, 0], [0, 0, -14], 'side']];
function pieceOf(car, part) { // left and right, or the four corners, fly on their own
  const [, label, step, from, turn, split] = PIECES[car].find(r => r[0].test(part.name)), name = part.name, corner = split === 'wheel' && /_(LF|RF|LR|RR)(_|$)/.exec(name)[1], left = corner ? corner[0] === 'L' : /^(LEFT|PORT)_|_L(_|$)|_L[FR](_|$)/.test(name), s = split && !left ? -1 : 1;
  return { key: label + (corner || (split ? (left ? 'L' : 'R') : '')), label: label + (corner ? ', ' + PLACE[corner] : split ? (left ? ', LEFT' : ', RIGHT') : ''), step, from: [from[0] * s, from[1], from[2]], turn: [turn[0], turn[1] * s, turn[2] * s], ...(corner ? { wheel: corner } : {}) };
}

// ---- the parts with their colours: { colour(i) gives r g b, metal, gloss of a corner }
const GREY = v => [v, v, v], STREET = ['supra', 'eclipse'];
function partsOf(car) {
  if (car === 'f40') {
    const kit = require('../../kit/f40/build-kit.js'), FIN = { gold: [[196, 146, 44], 1, 0.70], polish: [[214, 216, 220], 1, 0.92], barrel: [GREY(118), 1, 0.55], steel: [GREY(150), 1, 0.62], nut: [[168, 30, 26], 0.4, 0.7], dark: [GREY(20), 0, 0.35], weight: [GREY(120), 1, 0.4], paint: [[200, 16, 20], 0, 0.9] };
    const MAT = { paint: ['paint', [205, 12, 18], 0, 1], carbon: ['carbon', [26, 27, 30], 0.35, 0.86], plastic: ['plain', GREY(13), 0, 0.42], metal: ['plain', GREY(140), 1, 0.6], glow: ['lamp', [255, 40, 22], 0, 0.7], tyre: ['tyre', GREY(17), 0, 0.3], tread: ['tyre', GREY(14), 0, 0.15] };
    return [...kit.body('near'), ...kit.rolling('near').map(p => ({ ...p, offset: kit.centre(p.parent.slice(6)) }))].map(p => { const f = p.finish || p.look, m = MAT[p.material], c = f && FIN[f] ? ['plain', ...FIN[f]] : m; if (!c) throw new Error(`${p.name}: no colour for ${p.material}`); return { ...p, kind: c[0], colour: () => c.slice(1) }; });
  }
  if (STREET.includes(car)) return streetParts(car);
  const dir = path.join(MOD, 'kit', car), studio = require(path.join(dir, 'studio.js')), tex = studio.sheets(dir), seen = new Set(), D = [], S = [];
  const lift = car === 'delorean' ? (s => Math.max(s.front.radius - s.front.y, s.rear.radius - s.rear.y))(require(path.join(dir, 'stance.json'))) : 0; // stands on the floor like in its studio
  const pick = (im, u, v, o) => { const x = Math.min(im.w - 1, Math.max(0, u * im.w | 0)), y = Math.min(im.h - 1, Math.max(0, v * im.h | 0)), i = (y * im.w + x) * im.n; for (let k = 0; k < 4; k++) o[k] = im.d[i + k]; return o; };
  const FIX = { paint: car === 'rx7' ? ['paint', [172, 232, 14], 0, 1] : ['steel', [158, 162, 168], 1, 0.62], steel: ['steel', [166, 169, 174], 1, 0.60], glass_black: ['paint', GREY(5), 0, 1], glass: ['glass', [16, 20, 21], 0, 1], tread: ['tyre', GREY(14), 0, 0.15], carbon: ['carbon', [26, 27, 30], 0.35, 0.86] };
  return studio.load(dir, 'near').filter(p => { const k = [p.name, p.material, p.positions.length, p.positions[0], p.positions[1], p.positions[2]].join(); return !seen.has(k) && seen.add(k); }).map(p => { // the studio's list has the strip on the windscreen twice
    const f = FIX[p.material], lamp = /^lamp_/.test(p.material), sheet = p.material === 'wheel' ? tex.wheel : p.material === 'tyre' ? tex.tyre : tex.parts, offset = (p.offset || [0, 0, 0]).map((v, k) => v + (k === 1 ? lift : 0));
    if (/^HEADLAMP_([LR]|BULB)/.test(p.name)) return { ...p, offset, kind: 'beam', colour: () => [[255, 238, 212], 0, 1] };
    if (f) return { ...p, offset, kind: f[0], colour: () => f.slice(1) };
    return { ...p, offset, kind: lamp ? 'lamp' : p.material === 'tyre' ? 'tyre' : 'plain', colour: i => { // from our own drawn pictures: a colour and a mirror colour. The stronger one says what the thing is made of
      const u = p.uvs[2 * i], v = p.uvs[2 * i + 1]; pick(sheet.diff, u, v, D); pick(sheet.spec, u, v, S);
      const d = D[0] + D[1] + D[2], s = S[0] + S[1] + S[2], metal = p.material === 'tyre' ? 0 : Math.max(0, Math.min(1, (s - d * 0.8) / 200)); return [[0, 1, 2].map(k => D[k] + (S[k] - D[k]) * metal), metal, S[3] / 255]; } };
  });
}

// Tidebreaker and Static: everything their builder makes for the near view, with the colours of our own pictures
function streetParts(name) {
  const { car } = require('../../kit/street/build.js'), { texture } = require('../../kit/street/paint.js'), { textures } = require('../../kit/street/wheels.js'), { MAKE } = require('../../kit/delorean/textures/make-textures.js'), { HUNG } = require('../../kit/delorean/build-body.js'), { turn, add } = require('../../kit/delorean/textures/shapes.js');
  const c = car(name), b = c.builder, tex = { paint: texture(c.supra), parts: MAKE.parts(), ...textures(c.supra) }, lean = turn('x', HUNG.tilt), D = [], S = [], each = (a, f) => { const o = []; for (let i = 0; i < a.length; i += 3) o.push(...f([a[i], a[i + 1], a[i + 2]])); return o; };
  const pick = (im, u, v, o) => { const x = Math.min(im.w - 1, Math.max(0, u * im.w | 0)), y = Math.min(im.h - 1, Math.max(0, v * im.h | 0)), i = (y * im.w + x) * 4; for (let k = 0; k < 4; k++) o[k] = im.px[i + k]; return o; };
  const out = b.pieces(b.modules(false), 'near').filter(p => !p.blur && p.material !== 'wheel_alpha').map(p => { const corner = /^wheel_(..)/.exec(p.parent), hung = p.node === 'STEERINGWHEEL'; let min = Infinity, max = -Infinity; for (let i = 2; i < p.positions.length; i += 3) { min = Math.min(min, p.positions[i]); max = Math.max(max, p.positions[i]); }
    const mid = (min + max) / 2, zone = corner ? '' : p.module === 'interior' ? 'IN_' + (mid > 0.75 ? 'REAR_' : '') : max - min > 2 ? '' : mid < -1.45 ? 'FRONT_' : mid > 1.45 ? 'REAR_' : '';
    return { ...p, name: zone + (corner ? p.name : p.name.replace(/^WHEEL_/, 'ARCH_')), positions: hung ? each(p.positions, q => add(lean(q), HUNG.at)) : p.positions, normals: hung ? each(p.normals, lean) : p.normals, offset: corner ? b.centre(corner[1]) : [0, 0, 0] }; });
  // A piece that flies in from both sides is cut in two between the triangles
  const cut = p => { const rule = PIECES[name].find(r => r[0].test(p.name)); if (rule[5] !== 'side') return [p]; return [['_L', 1], ['_R', -1]].map(([end, s]) => { const I = [], map = new Map(), pos = [], nor = [], uvs = []; for (let t = 0; t < p.indices.length; t += 3) { const q = [0, 1, 2].map(k => p.indices[t + k]), x = q.reduce((a, i) => a + p.positions[3 * i], 0); if ((x >= 0 ? 1 : -1) !== s) continue;
    for (const i of q) { let j = map.get(i); if (j === undefined) { map.set(i, j = map.size); for (let k = 0; k < 3; k++) { pos.push(p.positions[3 * i + k]); nor.push(p.normals[3 * i + k]); } uvs.push(p.uvs[2 * i], p.uvs[2 * i + 1]); } I.push(j); } } return { ...p, name: p.name.replace(/_[LR]$/, '') + end, indices: I, positions: pos, normals: nor, uvs }; }).filter(q => q.indices.length); };
  return out.flatMap(cut).map(p => {
    if (p.material === 'glass') return { ...p, kind: 'glass', colour: () => [[16, 20, 21], 0, 1] }; if (p.material === 'tread') return { ...p, kind: 'tyre', colour: () => [GREY(14), 0, 0.15] }; if (p.lamp === 'head') return { ...p, kind: 'beam', colour: () => [[255, 238, 212], 0, 1] };
    const sheet = { paint: tex.paint, wheel: tex.wheel, tyre: tex.tyre }[p.material] || tex.parts, at = p.material === 'paint', kind = at ? 'skin' : p.material === 'tyre' ? 'tyre' : ['side', 'tail', 'brake', 'glow'].includes(p.lamp) ? 'lamp' : 'plain';
    return { ...p, kind, ...(at ? { skin: sheet.diff } : {}), colour: i => { const u = p.uvs[2 * i], v = p.uvs[2 * i + 1]; pick(sheet.diff, u, v, D); if (at) return [D.slice(0, 3), 0, 1]; pick(sheet.spec, u, v, S); const d = D[0] + D[1] + D[2], s = S[0] + S[1] + S[2], metal = p.material === 'tyre' ? 0 : Math.max(0, Math.min(1, (s - d * 0.8) / 200)); return [[0, 1, 2].map(k => D[k] + (S[k] - D[k]) * metal), metal, S[3] / 255]; } };
  });
}

// ---- soft shade: how much of the room above each corner sees when the car is whole
function depthFrom(parts, d, size, half) { // depth picture of the whole car from far away in direction d
  const f = d.map(v => -v), up = Math.abs(f[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; let r = cross(up, f); const l = Math.hypot(...r); r = r.map(v => v / l); const u = cross(f, r), z = new Float32Array(size * size).fill(1e9), k = size / 2 / half;
  for (const p of parts) {
    if (p.kind === 'glass') continue; const P = p.P, n = P.length / 3, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), I = p.indices;
    for (let i = 0; i < n; i++) { const a = P[3 * i], b = P[3 * i + 1] - 0.6, c = P[3 * i + 2]; X[i] = size / 2 + (a * r[0] + b * r[1] + c * r[2]) * k - 0.5; Y[i] = size / 2 - (a * u[0] + b * u[1] + c * u[2]) * k - 0.5; Z[i] = a * f[0] + b * f[1] + c * f[2]; }
    for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2], ax = X[a], ay = Y[a], bx = X[b], by = Y[b], cx = X[c], cy = Y[c], area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(area) < 1e-9) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), x1 = Math.min(size - 1, Math.floor(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))), y1 = Math.min(size - 1, Math.floor(Math.max(ay, by, cy)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const w0 = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area, w1 = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area, w2 = 1 - w0 - w1; if (w0 < 0 || w1 < 0 || w2 < 0) continue; const q = w0 * Z[a] + w1 * Z[b] + w2 * Z[c], i = y * size + x; if (q < z[i]) z[i] = q; } }
  }
  return (a, b, c, bias) => { b -= 0.6; const x = Math.round(size / 2 + (a * r[0] + b * r[1] + c * r[2]) * k - 0.5), y = Math.round(size / 2 - (a * u[0] + b * u[1] + c * u[2]) * k - 0.5); return x < 0 || y < 0 || x >= size || y >= size || a * f[0] + b * f[1] + c * f[2] - bias < z[y * size + x]; };
}
const FLOOR = { w: 96, h: 160, x: 2.4, z: 4 }; // corners of the shade on the floor: from -x to x and from -z to z
function shade(parts, rough) {
  const n = rough ? 14 : 72, size = rough ? 500 : 900, floor = new Float32Array(FLOOR.w * FLOOR.h); let all = 0; for (const p of parts) { p.see = new Float32Array(p.P.length / 3); p.most = new Float32Array(p.P.length / 3); }
  for (let i = 0; i < n; i++) { const y = -0.2 + 1.18 * (i + 0.5) / n, a = i * 2.39996, l = Math.sqrt(1 - y * y), d = [l * Math.cos(a), y, l * Math.sin(a)], free = depthFrom(parts, d, size, 3.1);
    for (const p of parts) for (let v = 0; v < p.see.length; v++) { const w = p.N[3 * v] * d[0] + p.N[3 * v + 1] * d[1] + p.N[3 * v + 2] * d[2]; if (w <= 0) continue; p.most[v] += w; if (free(p.P[3 * v] + p.N[3 * v] * 0.007, p.P[3 * v + 1] + p.N[3 * v + 1] * 0.007, p.P[3 * v + 2] + p.N[3 * v + 2] * 0.007, 0.007)) p.see[v] += w; }
    if (y > 0) { all += y; for (let j = 0; j < FLOOR.h; j++) for (let k = 0; k < FLOOR.w; k++) if (free((k / (FLOOR.w - 1) * 2 - 1) * FLOOR.x, 0.002, (j / (FLOOR.h - 1) * 2 - 1) * FLOOR.z, 0.004)) floor[j * FLOOR.w + k] += y; } }
  for (const p of parts) p.ao = p.see.map((v, i) => p.most[i] > 0.6 ? v / p.most[i] : 0.15); return Buffer.from(floor.map(v => 255 * v / all));
}

// ---- lines: strong where a surface ends or bends hard, fine for all other sides of triangles
function linesOf(p) {
  const n = p.P.length / 3, near = new Map(), id = new Uint32Array(n), T = 20000, I = p.indices;
  for (let i = 0; i < n; i++) { const k = (Math.round(p.P[3 * i] * T) + 70000) * 140001 * 60000 + (Math.round(p.P[3 * i + 2] * T) + 70000) * 60000 + Math.round(p.P[3 * i + 1] * T) + 5000; let j = near.get(k); if (j === undefined) near.set(k, j = i); id[i] = j; }
  const edges = new Map(), strong = [], fine = [];
  for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], u = [0, 1, 2].map(k => p.P[b + k] - p.P[a + k]), v = [0, 1, 2].map(k => p.P[c + k] - p.P[a + k]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m); if (l < 1e-12) continue; m[0] /= l; m[1] /= l; m[2] /= l;
    for (const [x, y] of [[t, t + 1], [t + 1, t + 2], [t + 2, t]]) { let i = id[I[x]], j = id[I[y]]; if (i === j) continue; if (i > j) [i, j] = [j, i]; const k = i * 1048576 + j, e = edges.get(k); if (e) { e.count++; e.dot = Math.min(e.dot, Math.abs(e.m[0] * m[0] + e.m[1] * m[1] + e.m[2] * m[2])); if (e.m[0] * m[0] + e.m[1] * m[1] + e.m[2] * m[2] < -0.98) e.back = true; } else edges.set(k, { i, j, m, count: 1, dot: 1 }); } }
  let area = 0, long = 0; for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], u = [0, 1, 2].map(k => p.P[b + k] - p.P[a + k]), v = [0, 1, 2].map(k => p.P[c + k] - p.P[a + k]); area += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; }
  const half = /_[LR]$/.test(p.name);
  for (const e of edges.values()) { const a = 3 * e.i, b = 3 * e.j, len = Math.hypot(p.P[a] - p.P[b], p.P[a + 1] - p.P[b + 1], p.P[a + 2] - p.P[b + 2]); if (len < 0.0012) continue;
    if (half && Math.abs(p.P[a]) < 6e-4 && Math.abs(p.P[b]) < 6e-4) { continue; } // the seam where the drawn left half meets its mirror image is not an edge of the car
    const open = e.count === 1 || (e.count === 2 && e.back); if (open || e.dot < 0.88) { strong.push(e.i, e.j, open ? 255 : Math.min(255, 90 + (0.88 - e.dot) * 260), len); long += len; } else if (len > 0.004) fine.push(e.i, e.j); }
  return { strong, fine, thin: Math.max(0.10, Math.min(1, (55 / (long / area)) ** 0.75)) }; // a grille or a row of bolts has so many edges that they would melt into a white patch
}

function write(car, rough) {
  const t0 = Date.now(), all = partsOf(car), pieces = new Map(), count = { parts: all.length, triangles: 0, corners: 0 }, list = []; let drawn = 0;
  for (const p of all) { const q = pieceOf(car, p); if (!pieces.has(q.key)) { pieces.set(q.key, { ...q, id: pieces.size, parts: 0, triangles: 0, corners: 0, min: [9, 9, 9], max: [-9, -9, -9] }); } const g = pieces.get(q.key), tri = p.indices.length / 3, n = p.positions.length / 3;
    g.parts++; g.triangles += tri; g.corners += n; count.triangles += tri; count.corners += n; if (NO_LOGO.test(p.name)) continue; drawn += tri;
    const o = p.offset || [0, 0, 0], P = Float64Array.from(p.positions, (v, i) => v + o[i % 3]); for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < g.min[k]) g.min[k] = P[i]; if (P[i] > g.max[k]) g.max[k] = P[i]; } list.push({ ...p, P, N: p.normals, piece: g }); }
  if (pieces.size > 64) throw new Error('more than 64 pieces'); const floor = shade(list, rough); console.log(car, 'shade', ((Date.now() - t0) / 1000).toFixed(1), 's');
  const nv = list.reduce((a, p) => a + p.P.length / 3, 0), V = Buffer.alloc(nv * 20), tris = [], inside = [], clear = [], fine = [], strong = [], strongIn = []; let base = 0; const q16 = v => Math.max(-32767, Math.min(32767, Math.round(v))), u8 = v => Math.max(0, Math.min(255, Math.round(v)));
  for (const p of list) { const n = p.P.length / 3;
    for (let i = 0; i < n; i++) { const o = (base + i) * 20; for (let k = 0; k < 3; k++) V.writeInt16LE(q16(p.P[3 * i + k] * STEP), o + 2 * k); V[o + 6] = p.piece.id; V[o + 7] = KIND[p.kind];
      let [x, y, z] = [p.N[3 * i], p.N[3 * i + 1], p.N[3 * i + 2]]; const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= s; y /= s; z /= s; if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)]; V.writeInt16LE(q16(x * 32767), o + 8); V.writeInt16LE(q16(y * 32767), o + 10);
      const [c, metal, gloss] = p.colour(i); for (let k = 0; k < 3; k++) V[o + 12 + k] = u8(c[k]); V[o + 15] = u8(p.ao[i] * 255); V[o + 16] = u8(metal * 255); V[o + 17] = u8(gloss * 255); if (p.skin) { V.writeUInt16LE(Math.max(0, Math.min(65535, Math.round(p.uvs[2 * i] * 65535))), o + 16); V.writeUInt16LE(Math.max(0, Math.min(65535, Math.round(p.uvs[2 * i + 1] * 65535))), o + 18); } }
    const seen = i => p.ao[i] > 0.02; for (let t = 0; t < p.indices.length; t += 3) { const q = p.indices.slice(t, t + 3); (p.kind === 'glass' ? clear : q.some(seen) ? tris : inside).push(...Array.from(q, i => base + i)); } const l = linesOf(p); for (const i of l.fine) fine.push(base + i);
    for (let i = 0; i < l.strong.length; i += 4) { const b = Buffer.alloc(16); for (let k = 0; k < 3; k++) { b.writeInt16LE(q16(p.P[3 * l.strong[i] + k] * STEP), 2 * k); b.writeInt16LE(q16(p.P[3 * l.strong[i + 1] + k] * STEP), 6 + 2 * k); } b[12] = p.piece.id; b[13] = l.strong[i + 2] * l.thin * Math.min(1, 0.35 + l.strong[i + 3] / 0.02); (seen(l.strong[i]) || seen(l.strong[i + 1]) ? strong : strongIn).push(b); } base += n; }
  const files = [V, Buffer.from(Uint32Array.from(tris.concat(inside, clear)).buffer), Buffer.from(Uint32Array.from(fine).buffer), Buffer.concat([...strong, ...strongIn]), floor], at = files.reduce((a, b) => [...a, a.at(-1) + b.length], [0]), stance = STREET.includes(car) ? require('../../kit/street/build.js').car(car).builder.stance : require(`../../kit/${car}/stance.json`);
  const skin = (list.find(p => p.skin) || {}).skin; fs.mkdirSync(OUT, { recursive: true }); if (skin) fs.writeFileSync(path.join(OUT, car + '.skin'), skin.px); fs.writeFileSync(path.join(OUT, car + '.bin'), Buffer.concat(files));
  const r = v => +v.toFixed(4), info = { note: 'Written by film/mesh/export.js. count: everything in the near version of our own body, without anything twice. Badges are counted, not drawn.', car, count, drawn, step: STEP, wheelbase: r(stance.rear.z - stance.front.z), vertices: { at: at[0], count: nv }, triangles: { at: at[1], seen: tris.length, solid: tris.length + inside.length, clear: clear.length }, fine: { at: at[2], count: fine.length }, strong: { at: at[3], seen: strong.length, count: strong.length + strongIn.length }, floor: { at: at[4], ...FLOOR }, ...(skin ? { skin: { w: skin.w, h: skin.h } } : {}),
    pieces: [...pieces.values()].map(({ key, id, min, max, ...g }) => ({ ...g, centre: min.map((v, k) => r((v + max[k]) / 2)), size: min.map((v, k) => r(max[k] - v)) })) };
  fs.writeFileSync(path.join(OUT, car + '.json'), JSON.stringify(info, null, 1).replace(/\[\s+(-?[\d.]+,?\s+)+\]/g, s => s.replace(/\s+/g, ' ')) + '\n');
  console.log(car, JSON.stringify(count), 'drawn', drawn, 'triangles,', inside.length / 3, 'of them never seen,', strong.length + strongIn.length, 'strong and', fine.length / 2, 'fine lines,', pieces.size, 'pieces,', (at.at(-1) / 1e6).toFixed(1), 'MB,', ((Date.now() - t0) / 1000).toFixed(1), 's');
}
module.exports = { partsOf, pieceOf, PIECES };
if (require.main === module) { try { os.setPriority(process.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch {} const names = process.argv.slice(2).filter(a => !a.startsWith('--')); for (const car of names.length ? names : ['f40', 'rx7', 'supra', 'eclipse']) write(car, process.argv.includes('--rough')); }
