// Starts the game straight into one car on one track, without anyone clicking through the menus.
//   node --no-warnings --experimental-ffi tools/go.js <car> <track> [test ...]     add --dry-run to see the steps first
//   go.js F40 yard            go.js rx7 lot --short-intro hold donut            go.js --clean     (game closed: takes everything out again)
// How (docs/game-hook.md): the game still holds its makers' own test start. "-runTest=0" makes it run one small script when the main menu
// opens. We build our own version of that script (it picks car and track by name and starts the session) and lay it over the
// original with a patch archive in a folder of its own, Pakfiles/0009. No stock file is changed, no key is sent.
//   --weather lightcloud      clear cloud heavycloud overcast lightrain rain storm thunderstorm fog heavyfog haze snow heavysnow blizzard
//   --time 18                 whole hours only, the game ignores minutes. The clock stands still. 18 in summer: low, warm sun. Older test pictures are from 16, clear
//   --date 2017-08-15         or --season spring|summer|autumn|winter
//   --livery 2                number or part of the name in the car's livery list
//   --rules keep              leaves damage and penalties as saved. Without it: no damage, no failures, no penalties
//   --session race|practice   race = the setup the makers' script uses (default), 0 opponents     --laps 50  --minutes 60   length
//   --list F40:yard,rx7:lot --stay 45      several sessions in one start, each left by itself after so many seconds of driving
//   --short-intro             plays a 9 s clip of the game instead of the 95 s intro film. Renames the film, puts it back by itself
//   --close                   asks a running game to close first (only needed when go.js did not start it)
//   --front                   brings the game to the front when it is ready (tools/front.ps1). For test series: after key tests Windows starts it behind other windows
//   --probe                   first test, no car or track: our script waits 10 s in the main menu and then makes the game close itself
//   --build-only              writes build/go/patch.bff and touches nothing in the game folder
//   --with <folder>           add the files below this folder to the patch, except the film's topdown.json
//   --keys                    the other way: works the menus of a running game with mouse and keys, only while the game is in front
// Tests named at the end are handed to tools/test-driver.js, which works the driving keys.
'use strict';
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), { execFileSync, spawn, spawnSync } = require('node:child_process');
const T = require('./telemetry.js'), { open: openArchive, GAME } = require('./bff.js'), { pack, writeArchive, fromFolder, stockName } = require('./bff-pack.js');
const MOD = path.join(__dirname, '..'), OUT = path.join(MOD, 'build', 'go'), STATE = path.join(OUT, 'state.json');
const EXE = 'pCARS2AVX.exe', SLOT = 'Pakfiles/0009', PATCH = SLOT + '/patch.bff', SCRIPTS = 'Pakfiles/Scripts/INTERNALSCRIPT.bff';
const TARGET = 'scribe_internal\\scripts\\tests\\customrace.script.object', DONOR = 'scribe_internal\\scripts\\autotest\\core\\autocustomrace.script.object';
const FILM = 'Movies/projectcars_boottrailer.bik', CLIP = 'Movies/demo_scene01.bik', KEEP = FILM + '.go-keep';
const sleep = ms => new Promise(r => setTimeout(r, ms)), sha = b => crypto.createHash('sha256').update(b).digest('hex');
const at = rel => path.join(GAME, rel), low = s => s.toLowerCase();

// ---------- names ----------
const TRACKS = ['Drift Long Beach', 'Drift Lot', 'Drift Silverstone', 'Drift Yard']; // in the order of the game's list
const STOCK_CARS = { mustang_rtr: 'Ford Mustang RTR Spec - 5D', mx5_radbul: 'Mazda MX-5 Radbul' };
function carNames() {
  const list = { ...STOCK_CARS }, dir = path.join(MOD, 'cars');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json'))) { const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); if (j.vehicleName) list[f.replace(/\.json$/, '')] = j.vehicleName; }
  return list;
}
// "=Name" is taken as it is, for every other car or track of the game. Capitals count there.
function choose(word, names, what) {
  if (word.startsWith('=')) return word.slice(1);
  const flat = s => low(s).replace(/[^a-z0-9]/g, ''), w = flat(word), all = Object.entries(names);
  const same = all.filter(([id, n]) => [flat(id), flat(id).replace(/^drift/, ''), flat(n), flat(n).replace(/^drift/, '')].includes(w)), hit = same.length ? same : all.filter(([id, n]) => (flat(id) + ' ' + flat(n)).includes(w));
  if (w && hit.length === 1) return hit[0][1];
  throw new Error(`${what} "${word}" ${hit.length > 1 ? 'fits more than one' : 'is not known'}: ${(hit.length > 1 ? hit : all).map(([id, n]) => `${id.replace(/^Drift_/, '')} (${n})`).join(', ')}. Any other: "=Exact name"`);
}

// The game counts the conditions in tracks/_data/weather/weatherconfig.wtc from 0. 17 is Random, which we do not offer.
const WEATHER = { clear: 0, lightcloud: 1, cloud: 2, heavycloud: 3, overcast: 4, lightrain: 5, rain: 6, storm: 7, thunderstorm: 8, snow: 9, heavysnow: 10, blizzard: 11, fog: 12, fograin: 13, heavyfog: 14, heavyfograin: 15, haze: 16 };
const SEASON = { spring: [2017, 4, 15], summer: [2017, 8, 15], autumn: [2017, 10, 15], winter: [2017, 1, 15] };
// The names a car's livery file gives, in its order. The place in that list is what the game wants (guess, from the names of the fields).
function liveryNames(car) {
  const id = Object.entries(carNames()).find(([, n]) => n === car)?.[0], dir = at('Vehicles'); if (!id) return [];
  for (const d of fs.readdirSync(dir)) { const f = path.join(dir, d, low(id) + '.rcf'); if (fs.existsSync(f)) return [...fs.readFileSync(f, 'latin1').matchAll(/<NAME\s+LIVERY="(\d+)"\s+NAME="([^"]*)"/g)].map(m => ({ number: +m[1], name: m[2] })); }
  return [];
}
function chooseLivery(word, car) {
  const list = liveryNames(car), n = Number(word), shown = list.map(l => `${l.number} = ${l.name}`).join(', ');
  if (Number.isInteger(n)) { const i = list.findIndex(l => l.number === n); if (i >= 0) return i; if (!list.length && n > 0) return n - 1; }
  const hit = Number.isInteger(n) ? [] : list.flatMap((l, i) => low(l.name).includes(low(word)) ? [i] : []); if (hit.length === 1) return hit[0];
  throw new Error(`livery "${word}" ${hit.length ? 'fits more than one' : 'is not known'} for ${car}: ${shown || 'its livery file was not found, use a number'}`);
}

// ---------- script files of the game (ShCB) ----------
// Twelve blocks behind a table of name, size, position. Proven by taking stock scripts apart and building them again, byte for byte.
const BLOCKS = [0x4c03c2d8, 0x7ccad12a, 0xd2d3e5b5, 0x237d43f6, 0x55f08dbf, 0x285a3ba4, 0xcf82fbe1, 0x04213d26, 0x5ee9a405, 0xfd633f88, 0x5f5e4159, 0x801614ad];
const TYPE = { none: 1, empty: 0, param: 3, text: 0x404, int: 0x204, float: 0x304, bool: 0x104, object: 0x705, intVar: 0x205, boolVar: 0x105, temp: 0x10002, temp2: 0x20002 };
const u32s = list => { const b = Buffer.alloc(list.length * 4); list.forEach((v, i) => b.writeUInt32LE(v >>> 0, i * 4)); return b; };
function parseScript(b) {
  if (b.toString('latin1', 0, 4) !== 'ShCB' || b.readUInt32LE(4) !== 0xdd6b5e0a || b.readUInt32LE(8) !== b.length || b.readUInt32LE(12) !== 12) throw new Error('not a script file of this game version');
  const part = BLOCKS.map((h, i) => { const o = 16 + i * 12; if (b.readUInt32LE(o) !== h) throw new Error('script blocks in another order'); return b.subarray(b.readUInt32LE(o + 8), b.readUInt32LE(o + 8) + b.readUInt32LE(o + 4)); });
  const [head, regs, , , init, states, funcs, lists, code, , strings, types] = part, h = i => head.readUInt32LE(i * 4), L = i => lists.readUInt32LE(i);
  const word = o => strings.toString('latin1', o, strings.indexOf(0, o));
  return {
    regs: Array.from({ length: h(1) }, (_, i) => { const type = regs.readUInt32LE(i * 16), raw = regs.readUInt32LE(i * 16 + 8); return { type, value: type === TYPE.text ? word(raw) : type === TYPE.float ? regs.readFloatLE(i * 16 + 8) : raw }; }),
    temps: h(4), first: { param: h(11), temp: h(12), constant: h(13), object: h(14) },
    states: Array.from({ length: h(5) }, (_, i) => ({ flag: states.readUInt32LE(i * 40), name: states.readUInt32LE(i * 40 + 4) })),
    funcs: Array.from({ length: h(6) }, (_, i) => { const f = k => funcs.readUInt32LE(i * 32 + k * 4); return { kind: f(0), event: f(1), takes: f(2), filter: Array.from({ length: f(3) }, (_, k) => L(f(4) + k * 4)), at: f(6) }; }),
    imports: Array.from({ length: h(7) }, (_, i) => L(h(16) + i * 8)), init: Buffer.from(init), code: Buffer.from(code), types: Buffer.from(types),
  };
}
function buildScript(s) {
  const handlers = s.funcs.filter(f => f.kind >= 32).length, own = s.funcs.length - handlers;
  if (own !== s.states.length || s.funcs.some((f, i) => (f.kind >= 32) !== i < handlers)) throw new Error('message handlers first, then one function for each state');
  if (s.states.some((st, i) => i && s.states[i - 1].name >= st.name)) throw new Error('states must be sorted by name');
  const chunks = [Buffer.alloc(1)]; let end = 1; const regs = Buffer.alloc(s.regs.length * 16), seen = new Map();
  s.regs.forEach((r, i) => {
    regs.writeUInt32LE(r.type, i * 16);
    if (r.type === TYPE.text) { if (!seen.has(r.value)) { seen.set(r.value, end); const t = Buffer.from(r.value + '\0', 'latin1'); chunks.push(t); end += t.length; } regs.writeUInt32LE(seen.get(r.value), i * 16 + 8); }
    else if (r.type === TYPE.float) regs.writeFloatLE(r.value, i * 16 + 8); else regs.writeUInt32LE(r.value >>> 0, i * 16 + 8);
  });
  chunks.push(Buffer.alloc(-end & 3));
  const lists = [], funcs = []; for (let i = 0; i < own; i++) lists.push(handlers + i, 0);
  for (const f of s.funcs.slice(0, handlers)) { funcs.push(f.kind, f.event, f.takes, f.filter.length, lists.length * 4, 0, f.at, 0); lists.push(...f.filter); }
  const imports = lists.length * 4; for (const f of s.funcs.slice(handlers)) funcs.push(f.kind, f.event, 0, 0, imports, 0, f.at, 0);
  for (const h of s.imports) lists.push(h, 0);
  const byState = lists.length * 4; for (let i = 0; i < own; i++) lists.push(i, 0);
  const byHandler = lists.length * 4; for (let i = 0; i < handlers; i++) lists.push(i, 0);
  const head = [0, s.regs.length, 1, 1, s.temps, own, s.funcs.length, s.imports.length, own, handlers, s.types.length / 8, s.first.param, s.first.temp, s.first.constant, s.first.object, 0, imports, 0, byState, 0, byHandler, 0];
  const parts = [u32s(head), regs, u32s([0, 0, 1, 0, 0, 0]), u32s([0, 1]), s.init, u32s(s.states.flatMap((st, i) => [st.flag, st.name, 0xffffffff, 0, 0, 1, i * 8, 0, i * 8, 0])), u32s(funcs), u32s(lists), s.code, Buffer.alloc(s.temps * 12), Buffer.concat(chunks), s.types];
  let pos = 16 + 12 * 12; const table = parts.flatMap((p, i) => { const row = [BLOCKS[i], p.length, pos]; pos += p.length; return row; });
  return Buffer.concat([Buffer.from('ShCB'), u32s([0xdd6b5e0a, pos, 12, ...table]), ...parts]);
}

// ---------- our script ----------
const LIB = { data0: 0x350f765a, log: 0x29064bbb, test: 0xb84bcff2, options: 0x2edf789c, core: 0xb8409ae3, data: 0x4f9ad455, track: 0x36bc4e2c, car: 0xf19e5f82, math: 0x3d7f3d31, game: 0x3379968b, away: 0x548a1b69 };
const EVENT = { start: 0x4815cb86, update: 0x1a6cbe34, message: 0x5c8ee1e8 }, SETUP_PHASE = 434962894, MENU_STATE = 2385024598; // the game's own messages: how far the session has come, what the main menu does
const ST = { waitPit: 0x045ce742, notFound: 0x21d9007b, begin: 0x28c36d1c, setup: 0x3804b7f1, idle: 0xbad580a4, ready: 0xd93b301b }; // names taken from the stock script
const PICK = '|Race|TrackAndVehicleSelection|', LEAVE = '|Pit|SessionOverview|ReleasePlayerFromGarage';
const NO_RULES = ['Damage', 'MechanicalFailures', 'ContactPenalty', 'TrackCuttingPenalty', 'CrashPenalty', 'SpeedPenalty', 'Flags', 'PitDriveThroughPenalties', 'RaceDirectorPenalties', 'PitLaneWhiteLinePenalty', 'PitStopErrors'];
function sessionFields(o) { // [path below |Race|, whole number], in the order they are set
  const race = o.session === 'race', on = race ? 'Race1' : 'Practice1', S = 'SessionSetup|', f = [];
  for (const n of ['Practice1', 'Practice2', 'Qualifying1', 'Qualifying2', 'Warmup', 'FormationLap', 'Race1', 'Race2']) f.push([S + n + '|Active', n === on ? 1 : 0]);
  const own = race ? [['RollingStart', 0], ['FormationLap', 0], ['DurationType', 1], ['NumLaps', o.laps]] : [['Duration', o.minutes]];
  own.push(['TimeProgression', 0], ['WeatherProgression', 0], ['WeatherSlotsInUse', 1], ['Weather1', o.weather], ['DateType', 2], ['Year', o.date[0]], ['Month', o.date[1]], ['Day', o.date[2]], ['Hour', o.time]); // DateType 2 = custom date. The day last: the game cuts it to the length of the month
  for (const [k, v] of own) f.push([`${S}${on}|${k}`, v]);
  f.push([S + 'NumOpponents', 0], [S + 'OpponentsType', 0], [S + 'OpponentSkill', 50], [S + 'GridPositions', 1]);
  if (o.rules !== 'keep') for (const k of NO_RULES) f.push(['RulesSetup|' + k, 0]);
  return f;
}
function makeScript(donor, list, o) { // list = [{ car, track, livery }]
  const consts = [], jumps = [], code = [], objects = ['data', 'root', 'test', 'options', 'track', 'car'], lib = Object.values(LIB), funcs = [], states = []; let size = 0;
  const same = (a, b) => a.type === b.type && a.value === b.value, need = c => { let i = consts.findIndex(x => same(x, c)); if (i < 0) i = consts.push(c) - 1; return { c: i }; };
  const int = v => need({ type: TYPE.int, value: v >>> 0 }), text = v => need({ type: TYPE.text, value: v }), float = v => need({ type: TYPE.float, value: v }), obj = n => ({ o: objects.indexOf(n) }), PARAM = { p: 1 }, TMP = { t: 1 }, PHASE = { v: 1 }, MENU = { v: 2 }, many = list.length > 1;
  const call = (l, method, args = [], to = null) => { code.push({ l, method, args, to }); size += 8 + 4 * args.length; };
  const label = () => { const j = { at: -1 }; jumps.push(j); return j; }, here = j => { j.at = size; }, unless = j => call('core', 28, [TMP, { j }]);
  const goTo = name => call('core', 0, [int(name)]), done = () => call('core', 26), note = t => call('log', 1, [text(t)]), wait = s => call('core', 3, [float(s)]);
  const set = (p, v) => call('data', 3, [obj('data'), text(p), typeof v === 'number' ? int(v) : v]), can = p => call('data', 4, [obj('data'), text(p)], TMP), page = p => call('data', 6, [obj('data'), text(p)], TMP), run = p => call('data', 10, [obj('data'), text(p)]);
  const func = (kind, event, body, takes = 0, filter = []) => { funcs.push({ kind, event, takes, filter, at: size }); body(); done(); }, state = (name, kind, body) => { states.push({ flag: name === ST.begin ? 1 : 2, name }); func(kind, kind === 4 ? EVENT.start : EVENT.update, body); };

  func(35, EVENT.message, () => call('core', 32, [PARAM], PHASE), 2, [int(SETUP_PHASE)]); if (many) func(35, EVENT.message, () => call('core', 32, [PARAM], MENU), 2, [int(MENU_STATE)]);
  const setup = ({ car, track, livery }, next, lost) => {
    const no = label(), missing = what => { const ok = label(); call('math', 13, [TMP, int(-1)], TMP); unless(ok); note(`go: ${what} not found`); goTo(lost); done(); here(ok); };
    if (o.probe) { can('|Race|Start'); unless(no); wait(10); page('|Options'); unless(no); run('|Options|ExitToDesktop'); goTo(ST.idle); here(no); return; } // the last two lines are what the stock test does at its end
    can('|Race|Start'); unless(no); call('track', 0, [obj('track')], TMP); unless(no); wait(o.settle);
    call('track', 3, [obj('track'), text(track)]); call('track', 5, [obj('track')], TMP); missing('track');
    call('track', 5, [obj('track')], TMP); set(PICK + 'CurrentTrackIndex', TMP); wait(0.5);
    call('car', 0, [obj('car')], TMP); unless(no);
    call('car', 3, [obj('car'), text(car)]); call('car', 5, [obj('car')], TMP); missing('car');
    call('car', 7, [obj('car')]); call('car', 5, [obj('car')], TMP); set(PICK + 'VehicleIndex', TMP);
    if (livery !== undefined) { wait(0.5); set(PICK + 'LiveryIndex', livery); }
    for (const [k, v] of sessionFields(o)) set('|Race|' + k, v);
    wait(1); call('track', 3, [obj('track'), text(track)]); call('track', 5, [obj('track')], TMP); set(PICK + 'CurrentTrackIndex', TMP); wait(1); // once more: a change of car puts another track in (seen in 3 of 3 starts with a new car)
    if (livery !== undefined) { set(PICK + 'LiveryIndex', livery); wait(0.5); } // once more as well: 1 of 7 starts kept the paint of the start before
    run('|Race|Start'); note('go: session asked for'); goTo(next); here(no);
  };
  const leave = next => { const no = label(); page('|Pit'); unless(no); can(LEAVE); unless(no); run(LEAVE); note('go: out of the garage'); goTo(next); here(no); };
  // The stock script does the same: phase 1 = do not wait for a key at the start, phase 6 = the session runs.
  const ready = (next, stay) => { const six = label(), no = label(); call('math', 13, [PHASE, int(1)], TMP); unless(six); call('game', 40, [int(0)]); here(six); call('math', 13, [PHASE, int(6)], TMP); unless(no); note('go: ready'); if (stay) wait(stay); goTo(next); here(no); };
  // States in the order of their names, as the format wants it.
  if (!many) {
    state(ST.waitPit, 8, () => leave(ST.ready)); state(ST.notFound, 8, () => {}); state(ST.begin, 4, () => { note('go: started'); goTo(ST.setup); });
    state(ST.setup, 8, () => setup(list[0], ST.waitPit, ST.notFound)); state(ST.idle, 8, () => {}); state(ST.ready, 8, () => ready(ST.idle));
  } else {
    const name = (i, k) => 0x30000000 + i * 16 + k; state(ST.begin, 4, () => { note('go: started'); goTo(name(0, 0)); });
    list.forEach((job, i) => { const last = i === list.length - 1, after = last ? ST.idle : name(i + 1, 0);
      state(name(i, 0), 8, () => setup(job, name(i, 1), after)); state(name(i, 1), 8, () => leave(name(i, 2))); state(name(i, 2), 8, () => ready(last ? ST.idle : name(i, 3), last ? 0 : o.stay)); if (last) return;
      state(name(i, 3), 8, () => { const no = label(); call('away', 4); wait(1); call('away', 6, [], TMP); unless(no); goTo(name(i, 4)); here(no); }); // leave the race, the way of the stock state "InGameMenuExitRace"
      state(name(i, 4), 8, () => { const no = label(); call('math', 13, [MENU, int(3)], TMP); unless(no); can('|Race|Start'); unless(no); wait(3); goTo(after); here(no); }); // 3 = back in the main menu
    });
    state(ST.idle, 8, () => {});
  }

  const param = 2 + jumps.length, first = { param, temp: param + 1, constant: param + 2, object: param + 2 + consts.length };
  const reg = a => a.p ? param : a.t ? first.temp : a.v ? first.object + objects.length + a.v - 1 : a.j ? 2 + jumps.indexOf(a.j) : a.o !== undefined ? first.object + a.o : first.constant + a.c;
  const encode = list => Buffer.concat(list.map(({ l, method, args, to }) => { const b = Buffer.alloc(8 + 4 * args.length); b[0] = b.length; b[1] = args.length; b.writeUInt16LE(lib.indexOf(LIB[l]), 2); b.writeUInt32LE(((to ? reg(to) : 0) << 16 | method) >>> 0, 4); args.forEach((a, i) => b.writeUInt32LE(reg(a), 8 + 4 * i)); return b; }));
  const init = encode([['data0', 0, [], 'data'], ['log', 0, [], 'root'], ['test', 0, ['root'], 'test'], ['options', 6, ['test'], 'track'], ['options', 7, ['test'], 'car']].map(([l, method, args, to]) => ({ l, method, args: args.map(obj), to: obj(to) })).concat({ l: 'core', method: 26, args: [], to: null }));
  const missingLib = lib.filter(h => !donor.imports.includes(h)); if (missingLib.length) throw new Error('the stock script does not know these libraries: ' + missingLib.map(h => h.toString(16)));
  return buildScript({
    regs: [{ type: 1, value: 0 }, { type: 0, value: 0 }, ...jumps.map(j => ({ type: TYPE.int, value: j.at })), { type: TYPE.param, value: 0 }, { type: TYPE.temp, value: 0 }, ...consts, ...objects.map(() => ({ type: TYPE.object, value: 0 })), ...(many ? [PHASE, MENU] : [PHASE]).map(() => ({ type: TYPE.intVar, value: 0 }))],
    temps: 2, first, states, funcs: funcs.map(f => ({ ...f, filter: f.filter.map(reg) })), imports: lib, init, code: encode(code), types: donor.types,
  });
}
function stockScript(name) { const a = openArchive(SCRIPTS); try { const e = a.entries.find(e => low(e.name) === name); if (!e) throw new Error(`${name} is not in ${SCRIPTS}`); return Buffer.from(a.read(e)); } finally { a.close(); } }
function makePatch(list, o) {
  const donor = stockScript(DONOR), again = buildScript(parseScript(donor)); if (!again.equals(donor)) throw new Error('the stock script does not come out the same when built again, so ours cannot be trusted');
  const script = makeScript(parseScript(donor), list, o); if (!buildScript(parseScript(script)).equals(script)) throw new Error('our script does not read back the same');
  const files = [{ name: TARGET, data: script, time: new Date() }];
  const file = path.join(OUT, 'patch.bff');
  if (o.with) {
    const root = fs.realpathSync(o.with);
    if (file.toLowerCase().startsWith(root.toLowerCase() + path.sep)) throw new Error('put --with outside the patch output');
    files.push(...fromFolder(root).filter(f => stockName(f.name) !== 'topdown.json'));
  }
  const data = pack(files, { name: 'patch' });
  writeArchive(file, data);
  writeArchive(path.join(OUT, 'customrace.script.object'), script);
  const expected = new Map(files.map(f => [stockName(f.name), f.data]));
  const a = openArchive(file);
  try {
    for (const e of a.entries) {
      if (!expected.has(e.name) || !a.read(e).equals(expected.get(e.name))) throw new Error('the patch does not read back the same: ' + e.name);
      expected.delete(e.name);
    }
    if (expected.size) throw new Error('missing in patch: ' + [...expected.keys()].join(', '));
  } finally { a.close(); }
  return data;
}

// ---------- game folder ----------
const readState = () => { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { return { ours: [] }; } }, saveState = s => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(STATE, JSON.stringify(s, null, 2)); };
function gamePid() { const m = /"pCARS2[^"]*","(\d+)"/i.exec(execFileSync('tasklist', ['/FI', 'IMAGENAME eq pCARS2*', '/FO', 'CSV', '/NH'], { encoding: 'utf8', windowsHide: true })); return m ? +m[1] : 0; }
function filmBack() { // true when the film is in its place
  if (!fs.existsSync(at(KEEP))) return true;
  if (fs.existsSync(at(FILM))) { if (fs.statSync(at(FILM)).size !== fs.statSync(at(CLIP)).size) throw new Error(`both ${FILM} and ${KEEP} are there and the first is not our clip. Look at them by hand`); try { fs.rmSync(at(FILM)); } catch { return false; } }
  fs.renameSync(at(KEEP), at(FILM)); return true;
}
function shortFilm() { if (!filmBack()) throw new Error('the intro film is in use'); fs.renameSync(at(FILM), at(KEEP)); try { fs.copyFileSync(at(CLIP), at(FILM)); } catch (e) { fs.rmSync(at(FILM), { force: true }); fs.renameSync(at(KEEP), at(FILM)); throw e; } }
const oursOnly = s => { // only files we wrote ourselves are ever replaced or removed
  if (!fs.existsSync(at(SLOT))) return; const names = fs.readdirSync(at(SLOT)), odd = names.filter(n => n !== 'patch.bff');
  if (odd.length || names.length && !s.ours.includes(sha(fs.readFileSync(at(PATCH))))) throw new Error(`${SLOT} holds something that go.js did not put there. I left it alone`);
};
function placePatch(data) { const s = readState(); oursOnly(s); s.ours = [...new Set([...s.ours, sha(data)])]; saveState(s); fs.mkdirSync(at(SLOT), { recursive: true }); fs.writeFileSync(at(PATCH), data); }
function clean() { if (gamePid()) throw new Error('close the game first'); oursOnly(readState()); if (fs.existsSync(at(SLOT))) { fs.rmSync(at(PATCH), { force: true }); fs.rmdirSync(at(SLOT)); } filmBack(); }
async function closeGame(o) {
  const pid = gamePid(); if (!pid) return;
  if (pid !== readState().pid && !o.close) throw new Error('the game is running and go.js did not start it. Close it, or add --close');
  console.log('asking the game to close'); spawnSync('taskkill', ['/PID', String(pid)], { windowsHide: true }); // no /F: the game may save first
  for (let i = 0; i < 60; i++) { await sleep(500); if (!gamePid()) return sleep(1000); }
  throw new Error('the game did not close within 30 s. Close it by hand');
}

// ---------- the player's save ----------
// Seen on 27 December 2026: after many starts and stops the game came up with a fresh, empty player profile and wrote that over the
// old one. So every start first copies the save to build/go/saves (the newest 8 are kept), and says so if the game has started afresh.
function saveDir() {
  const docs = execFileSync('powershell', ['-NoProfile', '-Command', "[Console]::OutputEncoding=[Text.Encoding]::UTF8; [Environment]::GetFolderPath('MyDocuments')"], { encoding: 'utf8', windowsHide: true }).trim(), root = path.join(docs, 'Project CARS 2', 'savegame');
  if (!fs.existsSync(root)) return null; const all = fs.readdirSync(root, { recursive: true }).filter(f => /(^|[\\/])default\.sav$/.test(f)).map(f => path.dirname(path.join(root, f)));
  return all.sort((a, b) => fs.statSync(path.join(b, 'default.sav')).mtimeMs - fs.statSync(path.join(a, 'default.sav')).mtimeMs)[0] ?? null;
}
function keepSave(dir = saveDir(), keep = 8) {
  if (!dir) return null; const root = path.join(OUT, 'saves'), to = path.join(root, new Date().toISOString().replace(/[:.]/g, '-')); fs.mkdirSync(to, { recursive: true });
  for (const f of fs.readdirSync(dir).filter(f => /^default.*\.sav$/.test(f))) fs.copyFileSync(path.join(dir, f), path.join(to, f));
  for (const old of fs.readdirSync(root).sort().slice(0, -keep)) fs.rmSync(path.join(root, old), { recursive: true });
  return { dir, to, size: controls(dir) };
}
const controls = dir => { try { return fs.statSync(path.join(dir, 'default.controllersettings.v1.03.sav')).size; } catch { return 0; } }; // this file changes its size when the game starts afresh
function checkSave(kept) {
  if (!kept || controls(kept.dir) === kept.size) return;
  console.log(`!! The game may have started with an empty player profile (its controls file was ${kept.size} bytes, now ${controls(kept.dir)}).\n   The save from before the start is in ${kept.to}. Close the game and copy it back to ${kept.dir}\n   During a test with tools/profile.js: close the game, then "node tools/profile.js again"`);
}

// ---------- what the game says ----------
class Watch {
  constructor() { this.buf = Buffer.alloc(T.SIZE); this.map = null; }
  now() {
    this.map ??= T.openMap('$pcars2$'); if (!this.map) return null; for (let i = 0; i < 20 && T.readFrame(this.map, this.buf, -1) !== 'ok'; i++);
    return { game: T.get(this.buf, 'mGameState'), session: T.get(this.buf, 'mSessionState'), car: T.text(this.buf, 'mCarName'), track: T.text(this.buf, 'mTrackLocation'), layout: T.text(this.buf, 'mTrackVariation'), rain: T.get(this.buf, 'mRainDensity'), clouds: T.get(this.buf, 'mCloudBrightness'), snow: T.get(this.buf, 'mSnowDensity'), air: T.get(this.buf, 'mAmbientTemperature'), ground: T.get(this.buf, 'mTrackTemperature') };
  }
  close() { this.map?.close(); this.map = null; }
}
const inSession = s => !!s && s.game >= 2 && s.game <= 5 && !!s.car && !!s.track;
function rightPlace(s, car, track) { // null = right, otherwise what is wrong
  if (low(s.car) !== low(car)) return `the car is "${s.car}", wanted "${car}"`;
  const full = `${s.track} ${s.layout}`.trim(); return low(full).includes(low(track)) || low(track).includes(low(s.track)) ? null : `the track is "${full}", wanted "${track}"`;
}
async function waitForSession(car, track, limit, w, alive = () => !!gamePid()) {
  const t0 = Date.now(), secs = () => ((Date.now() - t0) / 1000).toFixed(0).padStart(4) + ' s  '; let last = '', since = 0, looked = 0, seenMap = false;
  for (;;) {
    const s = w.now(), line = s ? `${T.GAME_STATE[s.game] ?? s.game}${s.car ? ', ' + s.car : ''}${s.track ? ', ' + s.track : ''}` : 'no data yet'; seenMap ||= !!s;
    if (line !== last) { console.log(secs() + line); last = line; since = Date.now(); }
    if (inSession(s) && Date.now() - since > 2000) { const bad = rightPlace(s, car, track); if (bad) throw new Error('a session is open, but ' + bad); return (Date.now() - t0) / 1000; }
    if (Date.now() - t0 > looked + 10000) { looked = Date.now() - t0; if (!alive()) throw new Error('the game is not running any more. A script it does not accept makes it close: run go.js --clean and tell what was tried'); }
    if (Date.now() - t0 > limit * 1000) throw new Error(`no session after ${limit} s, last seen: ${last}. ` + (!seenMap ? 'No shared memory: Options > System > Shared Memory = Project CARS 2.' : 'If the main menu is open: the script did not run, or it did not find the car or track.'));
    await sleep(250);
  }
}

async function waitForEnd(limit, w) { // of a list: the session has to go before the next one can come
  const t0 = Date.now(); while (inSession(w.now())) { if (Date.now() - t0 > limit * 1000) throw new Error(`the session was not left within ${limit} s`); if (!gamePid()) throw new Error('the game is not running any more'); await sleep(500); }
}
const WET = [5, 6, 7, 8, 13, 15], WHITE = [9, 10, 11];
function weatherLine(s, o) {
  const n = v => Number.isFinite(v) ? v.toFixed(2) : '?', wet = s.rain > 0.02, white = s.snow > 0.02, odd = !WHITE.includes(o.weather) && (wet !== WET.includes(o.weather) || white);
  return `weather: rain ${n(s.rain)}, snow ${n(s.snow)}, cloud brightness ${n(s.clouds)}, air ${n(s.air)} C, ground ${n(s.ground)} C${odd ? '   !! does not fit the weather asked for' : ''}`;
}

// ---------- mouse and keys (only with --keys) ----------
// Every click is checked: the game must be in front, and the picture must change afterwards. Whatever happens, nothing stays pressed.
const FRAME = [1456, 819]; // the picture in which the places below were measured
const PLACE = { testing: [642, 670], carPage: [414, 408], trackPage: [728, 408], start: [727, 713], trackOk: [728, 685], carOk: [726, 699], group: [440, 154], drift: [164, 230] };
const CARPLACE = { 'BMW 1 Series M Drift': [325, 220], 'Ford Escort Mk1 Drift': [502, 220], 'Ferrari F40 Widebody Drift': [325, 310], 'Toyota GT-86 Rocket Bunny Drift': [502, 310], 'Ford Mustang 2+2 Fastback Drift': [325, 401], 'Ford Mustang RTR Spec - 5D': [502, 401], 'Mazda MX-5 Radbul Drift Easy': [325, 491], 'Mazda MX-5 Radbul': [502, 491], 'Nissan Skyline R34 Drift': [325, 583], 'Mazda RX-7 FD3S Drift': [502, 583] };
const SCAN = { up: [0x48, 1], down: [0x50, 1], enter: [0x1C, 0], esc: [0x01, 0] };
function windowsHands() { // the real thing; the tests use a stand-in with the same functions
  const { ffi } = T.windows(), pid = gamePid(); if (!pid) throw new Error('the game is not running'); const P = 'pointer', I = 'int32', U = 'uint32', B = 'buffer';
  const u = ffi.dlopen('user32.dll', { SendInput: { return: U, arguments: [U, B, I] }, GetForegroundWindow: { return: P, arguments: [] }, GetWindowThreadProcessId: { return: U, arguments: [P, B] }, GetClientRect: { return: I, arguments: [P, B] }, ClientToScreen: { return: I, arguments: [P, B] }, GetSystemMetrics: { return: I, arguments: [I] }, GetDC: { return: P, arguments: [P] }, ReleaseDC: { return: I, arguments: [P, P] } }).functions;
  const g = ffi.dlopen('gdi32.dll', { GetPixel: { return: U, arguments: [P, I, I] } }).functions;
  const inFront = () => { const b = Buffer.alloc(4), h = u.GetForegroundWindow(); if (!h) return false; u.GetWindowThreadProcessId(h, b); return b.readUInt32LE(0) === pid; };
  const box = () => { const h = u.GetForegroundWindow(), r = Buffer.alloc(16), p = Buffer.alloc(8); u.GetClientRect(h, r); u.ClientToScreen(h, p); return { x: p.readInt32LE(0), y: p.readInt32LE(4), w: r.readInt32LE(8), h: r.readInt32LE(12) }; };
  const input = fill => { const b = Buffer.alloc(40); fill(b); if (u.SendInput(1, b, 40) !== 1) throw new Error('Windows did not take the input'); };
  return {
    inFront, box, key: (name, down) => input(b => { const [scan, ext] = SCAN[name]; b.writeUInt32LE(1, 0); b.writeUInt16LE(scan, 10); b.writeUInt32LE(8 | ext | (down ? 0 : 2), 12); }),
    move: (x, y) => input(b => { b.writeInt32LE(Math.round(x * 65535 / (u.GetSystemMetrics(0) - 1)), 8); b.writeInt32LE(Math.round(y * 65535 / (u.GetSystemMetrics(1) - 1)), 12); b.writeUInt32LE(0x8001, 20); }), button: down => input(b => b.writeUInt32LE(down ? 2 : 4, 20)),
    look: () => { const r = box(), dc = u.GetDC(0n), out = []; try { for (let y = 1; y < 6; y++) for (let x = 1; x < 8; x++) out.push(g.GetPixel(dc, Math.round(r.x + r.w * x / 8), Math.round(r.y + r.h * y / 6))); } finally { u.ReleaseDC(0n, dc); } return out; },
  };
}
class Hands {
  constructor(io, wait = sleep) { this.io = io; this.wait = wait; this.down = new Set(); this.stop = false; }
  guard() { if (this.stop) throw new Error('stopped'); if (!this.io.inFront()) throw new Error('the game is not in front, stopped'); }
  release() { for (const k of [...this.down]) { this.down.delete(k); try { k === 'mouse' ? this.io.button(false) : this.io.key(k, false); } catch { /* the others still have to go up */ } } }
  async hold(what, ms) { this.guard(); this.down.add(what); what === 'mouse' ? this.io.button(true) : this.io.key(what, true); await this.wait(ms); this.down.delete(what); what === 'mouse' ? this.io.button(false) : this.io.key(what, false); }
  async tap(key, after = 400) { await this.hold(key, 90); await this.wait(after); }
  static changed(a, b) { let n = 0; a.forEach((v, i) => { const w = b[i]; if (Math.abs((v & 255) - (w & 255)) + Math.abs((v >> 8 & 255) - (w >> 8 & 255)) + Math.abs((v >> 16 & 255) - (w >> 16 & 255)) > 40) n++; }); return n; }
  // need = how many of the 35 looked-at points must change; 0 = a small change that these points can miss
  async click(place, what, need = 0) {
    this.guard(); const r = this.io.box(), x = r.x + place[0] * r.w / FRAME[0], y = r.y + place[1] * r.h / FRAME[1];
    this.io.move(x - 12, y - 8); await this.wait(300); this.guard(); const before = this.io.look(); this.io.move(x, y); await this.wait(300); await this.hold('mouse', 150);
    if (!need) return this.wait(700);
    if (before.every(v => v === 0 || v === 0xffffffff)) throw new Error('the screen cannot be read, so the clicks cannot be checked');
    for (let i = 0; i < 20; i++) { await this.wait(300); this.guard(); if (Hands.changed(before, this.io.look()) >= need) return this.wait(900); }
    throw new Error(`nothing changed after the click on ${what}`);
  }
}
async function menuWay(car, track, o, watch, hands, log = console.log) {
  const step = async (text, f) => { log('  ' + text); await f(); }, h = hands, s0 = watch.now(); if (!s0) throw new Error('no shared memory: Options > System > Shared Memory = Project CARS 2');
  if (!CARPLACE[car]) throw new Error(`the place of "${car}" on the car page is not known`); if (!TRACKS.includes(track)) throw new Error('with --keys only the drift tracks: ' + TRACKS.join(', '));
  const from = TRACKS.indexOf(o.from ?? s0.track); if (from < 0) throw new Error(`the list starts at the last track and that is "${s0.track}". Name the drift track that is chosen now with --from "Drift Yard"`);
  h.guard();
  if (inSession(s0)) await step('leave the session', async () => { if (s0.game === 2) await h.tap('esc', 1500); await h.tap('up', 400); await h.tap('enter', 1500); await h.tap('enter', 1500); for (let i = 0; watch.now().game !== 1; i++) { if (i > 100) throw new Error('the session did not close'); await h.wait(300); h.guard(); } await h.wait(4000); });
  await step('Private Testing', () => h.click(PLACE.testing, 'Private Testing', 6));
  await step('Vehicle Select', () => h.click(PLACE.carPage, 'Vehicle Select', 6)); await step('group by class, class Drift', async () => { if (o.group) await h.click(PLACE.group, 'the grouping'); await h.click(PLACE.drift, 'class Drift'); });
  await step(car, () => h.click(CARPLACE[car], car)); await step('SELECT', () => h.click(PLACE.carOk, 'SELECT', 6));
  await step('Track Select', () => h.click(PLACE.trackPage, 'Track Select', 6)); const n = TRACKS.indexOf(track) - from;
  await step(`${track}: ${Math.abs(n)} x ${n < 0 ? 'up' : 'down'}`, async () => { for (let i = 0; i < Math.abs(n); i++) await h.tap(n < 0 ? 'up' : 'down', 450); }); await step('SELECT', () => h.click(PLACE.trackOk, 'SELECT', 6));
  await step('START', () => h.click(PLACE.start, 'START', 6));
}

// ---------- command ----------
function readArgs(argv) {
  const o = { session: 'race', laps: 50, minutes: 60, settle: 3, weather: 'lightcloud', time: 18, season: 'summer', stay: 45 }, words = [], flags = { 'dry-run': 'dry', 'build-only': 'buildOnly', 'short-intro': 'shortIntro', close: 'close', clean: 'clean', keys: 'keys', 'send-input': 'keys', group: 'group', probe: 'probe', front: 'front' };
  for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (!a.startsWith('--')) { words.push(a); continue; } const k = a.slice(2); if (flags[k]) { o[flags[k]] = true; continue; } if (!['session', 'laps', 'minutes', 'settle', 'weather', 'time', 'date', 'season', 'livery', 'rules', 'list', 'stay', 'from', 'limit', 'runs', 'speed', 'side', 'with'].includes(k) || argv[i + 1] === undefined) throw new Error('unknown or empty option ' + a); const v = argv[++i]; o[k] = ['session', 'from', 'side', 'weather', 'date', 'season', 'livery', 'rules', 'list', 'time', 'with'].includes(k) ? v : +v; if (k === 'with' && (!v || v.startsWith('--'))) throw new Error('--with needs a folder'); if (Number.isNaN(o[k])) throw new Error(a + ' needs a number'); }
  if (o.with && o.keys) throw new Error('--with needs the patch, so leave --keys away');
  if (!['race', 'practice'].includes(o.session)) throw new Error('--session is race or practice'); const num = low(String(o.weather)).replace(/[^a-z0-9]/g, ''); o.weather = WEATHER[num] ?? (/^\d+$/.test(num) && Object.values(WEATHER).includes(+num) ? +num : NaN); if (Number.isNaN(o.weather)) throw new Error('--weather is one of ' + Object.keys(WEATHER).join(', '));
  if (!/^\d{1,2}(:00)?$/.test(o.time) || parseInt(o.time, 10) > 23) throw new Error('--time is a whole hour from 0 to 23. The game ignores minutes here'); o.time = parseInt(o.time, 10);
  if (o.date) { const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(o.date), d = m && new Date(Date.UTC(+m[1], m[2] - 1, +m[3])); if (!m || d.getUTCMonth() !== m[2] - 1 || d.getUTCDate() !== +m[3] || +m[1] < 1970 || +m[1] > 2099) throw new Error('--date is a day like 2017-08-15, from 1970 to 2099'); o.date = m.slice(1).map(Number); } else if (!(o.date = SEASON[o.season])) throw new Error('--season is one of ' + Object.keys(SEASON).join(', '));
  if (![undefined, 'keep'].includes(o.rules)) throw new Error('--rules can only be keep'); if (!(o.stay >= 5 && o.stay <= 3600)) throw new Error('--stay is 5 to 3600 seconds');
  for (const k of ['laps', 'minutes']) if (o[k] !== undefined && !(Number.isInteger(o[k]) && o[k] >= 0 && o[k] < 1000)) throw new Error(`--${k} is a whole number below 1000`);
  return { o, words };
}
function steps(car, track, tests, o) { // text and expected seconds. In the game on 27 December 2026, with the short film: ready after 22 s. Menu after about 13 s (probe: closed after 23 s, less its 10 s wait). m = measured before, r = length of the film file, g = guess
  const end = tests.length ? [[`tools/test-driver.js ${tests.join(',')} (works the driving keys)`, 'its own time']] : [];
  if (o.keys) return [['check: game running, in front, shared memory on', '1 g'], ['leave the open session, if there is one', '8 g'], ['Private Testing, Vehicle Select, class Drift, ' + car + ', SELECT', '12 g'], ['Track Select, ' + track + ', SELECT, START', '9 g'], ['wait until car and track are right in the shared memory', '15 to 30 g'], ...end];
  return [['build our script and the patch archive, read both back', '1 m'], ['close the game, if go.js started it (another one: only with --close)', '0 to 10 g'], [`put the archive in ${PATCH}`, '0 m'], ...(o.shortIntro ? [[`play ${path.basename(CLIP)} as intro, the film waits as ${path.basename(KEEP)}`, '0 g']] : []),
    [`start ${EXE} -windowed -borderless -runTest=0`, '4 g'], ['intro runs to its end by itself, no key', o.shortIntro ? '9 r' : '95 r'], ['main menu opens, our script picks ' + track + ' and ' + car, '3 g'], [`${o.session} session loads, car leaves the garage`, '4 g'], ['check car and track in the shared memory' + (o.shortIntro ? ', put the film back' : ''), '2 m'], ...end];
}
function toFront() { console.log(spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'front.ps1')], { encoding: 'utf8' }).stdout.trim()); }
async function probe(o) {
  const data = makePatch([{ car: '-', track: '-' }], o); if (o.dry || o.buildOnly) return console.log(`probe script built, ${data.length} bytes, in build/go. Real run: start, intro (${o.shortIntro ? 9 : 95} s), main menu, 10 s later the game closes itself.`);
  await closeGame(o); placePatch(data); if (o.shortIntro) shortFilm(); else filmBack(); const t0 = Date.now(), secs = () => ((Date.now() - t0) / 1000).toFixed(0);
  const game = spawn(at(EXE), ['-windowed', '-borderless', '-runTest=0'], { cwd: GAME, stdio: 'ignore' }); let code; game.once('exit', (c, sig) => { code = c ?? sig; }); await new Promise((ok, no) => { game.once('spawn', ok); game.once('error', no); }); saveState({ ...readState(), pid: game.pid, car: '', track: 'probe' });
  const watch = new Watch(), limit = o.limit ?? (o.shortIntro ? 120 : 200); let last = '';
  try { while (code === undefined && Date.now() - t0 < limit * 1000) { const s = watch.now(), line = s ? String(T.GAME_STATE[s.game] ?? s.game) : 'no data yet'; if (line !== last) console.log(`${secs().padStart(4)} s  ${last = line}`); await sleep(250); } } finally { watch.close(); game.unref(); if (!filmBack()) console.log('the intro film is still in use. It goes back with: go.js --clean'); }
  if (code === undefined) throw new Error(`the game is still open after ${limit} s: our script did not run. It stays open, close it yourself, then go.js --clean`);
  console.log(`the game closed after ${secs()} s with code ${code}. ${code === 0 ? 'If the main menu was there for about 10 s before, our script runs and the way without keys works.' : 'That is not a normal end: probably a script the game did not accept.'}`);
}
async function main(again = false) {
  const { o, words } = readArgs(process.argv.slice(2));
  if (o.clean) { clean(); return console.log('The game folder is as it was before go.js.'); }
  if (o.probe) return probe(o);
  const cars = carNames(), known = Object.fromEntries(TRACKS.map(t => [t, t])), job = (c, t, livery) => { const car = choose(c, cars, 'car'); return { car, track: choose(t, known, 'track'), livery: livery === undefined ? undefined : chooseLivery(livery, car) }; };
  if (!o.list && words.length < 2) throw new Error(`usage: go.js <car> <track> [test ...] [--dry-run]\ncars: ${Object.keys(cars).map(k => k.replace(/^Drift_/, '')).join(', ')}\ntracks: ${TRACKS.join(', ')}`);
  const list = o.list ? o.list.split(',').map(e => { const [c, t, l] = e.split(':'); if (!c || !t) throw new Error('--list is car:track or car:track:livery, with commas between'); return job(c, t, l ?? o.livery); }) : [job(words[0], words[1], o.livery)];
  const tests = (o.list ? words : words.slice(2)).flatMap(t => t.split(',')), odd = tests.filter(t => !require('./test-driver.js').TESTS[t]); if (odd.length) throw new Error('unknown test ' + odd.join(', ')); if (o.keys && list.length > 1) throw new Error('--list works without --keys only');
  const named = (map, v) => Object.keys(map).find(k => String(map[k]) === String(v)) ?? v, two = n => String(n).padStart(2, '0');
  for (const j of list) console.log(`${j.car} on ${j.track}${j.livery === undefined ? '' : `, livery ${liveryNames(j.car)[j.livery]?.name ?? j.livery + 1}`}`);
  console.log(o.keys ? 'through the menus with mouse and keys, weather and date stay as they are' : `without any key, ${named(WEATHER, o.weather)}, ${o.date[0]}-${two(o.date[1])}-${two(o.date[2])} ${two(o.time)}:00${list.length > 1 ? `, each ${o.stay} s` : ''}`);
  if (o.dry) {
    steps(list[0].car, list[0].track, tests, o).forEach(([t, s], i) => console.log(`${String(i + 1).padStart(3)}. ${t.padEnd(92)} ${s.replace(/ ([mrg])$/, (_, k) => ' s, ' + { m: 'measured', r: 'length of the film', g: 'guess' }[k])}`)); if (list.length > 1) console.log(`     then ${list.length - 1} more, each: ${o.stay} s driving, back to the menu, 3 s, next one`);
    if (!o.keys) console.log(`\nTest build: patch.bff ${makePatch(list, o).length} bytes, in build/go. Nothing was sent, started or put into the game folder.`); return;
  }
  const drive = () => { if (!tests.length) return; const extra = ['runs', 'speed', 'side'].flatMap(k => o[k] === undefined ? [] : ['--' + k, String(o[k])]), r = spawnSync(process.execPath, ['--no-warnings', '--experimental-ffi', path.join(__dirname, 'test-driver.js'), tests.join(','), ...extra], { stdio: 'inherit' }); if (r.status) throw new Error('the driving test ended with an error, see above'); };
  const watch = new Watch(), { car, track } = list[0];
  if (o.keys) {
    const hands = new Hands(windowsHands()), off = () => { hands.stop = true; hands.release(); }; for (const s of ['SIGINT', 'SIGBREAK', 'SIGHUP']) process.on(s, () => { off(); process.exit(1); }); process.on('exit', off);
    try { await menuWay(car, track, o, watch, hands); const took = await waitForSession(car, track, o.limit ?? 90, watch); console.log(`ready after ${took.toFixed(0)} s`); } finally { hands.release(); watch.close(); }
    return drive();
  }
  const data = makePatch(list, o); if (o.buildOnly) return console.log(`wrote ${path.join(OUT, 'patch.bff')}, ${data.length} bytes`);
  await closeGame(o); const kept = keepSave(); placePatch(data); if (o.shortIntro) shortFilm(); else filmBack();
  const game = spawn(at(EXE), ['-windowed', '-borderless', '-runTest=0'], { cwd: GAME, detached: true, stdio: 'ignore' }); await new Promise((ok, no) => { game.once('spawn', ok); game.once('error', no); }); game.unref(); saveState({ ...readState(), pid: game.pid, list });
  try {
    for (const [i, j] of list.entries()) {
      if (i) await waitForEnd(o.stay + 60, watch);
      const took = await waitForSession(j.car, j.track, i ? 120 : o.limit ?? (o.shortIntro ? 180 : 270), watch); if (!i) filmBack();
      console.log(`ready after ${took.toFixed(0)} s${list.length > 1 ? `, ${i + 1} of ${list.length}` : ''}\n${weatherLine(watch.now(), o)}`); if (o.front) toFront(); drive();
    }
  } catch (e) { // seen in 2 of 11 starts: the game keeps the track of an earlier session
    if (again || !/a session is open, but the/.test(e.message)) throw e; console.log(e.message + '. Starting once more'); watch.close(); return main(true);
  } finally { watch.close(); checkSave(kept); if (!filmBack()) console.log('the intro film is still in use. It goes back with: go.js --clean'); }
  console.log('When the game is closed again, "go.js --clean" takes our file out.');
}
module.exports = { parseScript, buildScript, makeScript, makePatch, stockScript, choose, carNames, sessionFields, placePatch, clean, shortFilm, filmBack, Hands, menuWay, waitForSession, rightPlace, chooseLivery, liveryNames, weatherLine, WEATHER, steps, readArgs, TRACKS, PLACE, SCRIPTS, windowsHands };
if (require.main === module) main().then(() => process.exit(process.exitCode ?? 0), e => { console.error('go.js: ' + e.message); process.exit(1); });
