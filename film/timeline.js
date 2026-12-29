// The edit of the film. Every time is a place in the music: at(bar, beat). One bar = 4 beats = 100 pictures = 1.667 s.
// The clips are cut by film/cut.js from film/shots.json. What is not there yet is a grey card.
// Look at it: node --no-warnings film/render.js --sheet 48        One moment: --still 13.4        All fields: film/page/timing.js and film/page/grades.js
'use strict';
const fs = require('node:fs'), path = require('node:path');
const at = (bar, beat = 0) => (bar * 100 + beat * 25) / 60, LIME = '#C6FF1A', WHITE = '#F4F1EA', RED = '#E5262B';
const clips = [], layers = [], sound = [{ file: 'score.wav', at: 0, gain: 1 }], INFO = path.join(__dirname, '..', 'build', 'film', 'clips', 'clips.json'), info = fs.existsSync(INFO) ? JSON.parse(fs.readFileSync(INFO, 'utf8')) : {};
// hear: loudness of the clip's own sound (clips/<name>.wav, same beginning as the picture). The clips are all equally loud (-18 dB), the music is at about -12 dB, in the quiet part at -20 dB.
const clip = (bar, beat, beats, src, { hear = 0, ...o } = {}) => { const c = { src, in: 0, at: at(bar, beat), dur: at(0, beats), grade: 'day', enter: 'cut', ...o }; clips.push(c); if (hear) sound.push({ file: `clips/${src}.wav`, in: c.in, at: c.at, dur: c.dur, gain: hear, fade: 0.06 }); };
// Moves the picture to the right, so that the car stands beside the card and not under it.
const ASIDE = [[-0.12, 0], [-0.12, 0]];
// Low sun on white tyres: less light and less glow than the usual dusk, or they shine like lamps.
const DUSK = ['dusk', { exposure: 0.84, halo: 0.12, bloom: 0.05 }];
const layer = (bar, beat, beats, gfx, data = {}, o = {}) => layers.push({ gfx, at: at(bar, beat), dur: at(0, beats), data, ...o });

// 0-4  Cold open. Night, no beat yet. Key at 5.0 s, starter at 5.2, the engine catches at 6.25
clip(0, 0, 4, 'night-side', { grade: ['night', { exposure: 2.2 }], speed: 0.85, enter: 'dip', zoom: [1.1, 1.02], move: [[0.02, 0], [-0.02, 0]] });
clip(1, 0, 4, 'night-tail', { grade: 'night', speed: 0.7, zoom: [1, 1.07] });
clip(2, 0, 4, 'night-face', { grade: 'night', in: 0.14, speed: 0.85, zoom: [1.02, 1.1] });
clip(3, 0, 3, 'night-grid', { grade: ['night', { exposure: 1.6 }], in: 0.1, speed: 0.57, zoom: [1, 1.06], shake: 0.05 });
clip(3, 3, 1, 'f40-night-lamps', { grade: 'night', in: 1.2, enter: 'flash', flash: 0.35, zoom: [1.25, 1.35], shake: 0.4 });
layer(0, 2, 5, 'words', { lines: ['A PROJECT CARS 2 MOD'], place: 'centre', size: 's', shade: 0.2 });
layer(2, 0, 7, 'words', { lines: ['TAUGHT TO', 'GO SIDEWAYS'], place: 'centre', size: 'm', accent: WHITE, shade: 0.25 }, { glow: 0.12 });

// 4-8  Build: our own meshes. The layer brings its words and counts, and the last moment before the drop is black
layer(4, 0, 16, 'mesh-build', { part: 'all' }, { glow: 0.45 });

// 8-14  Drop, title, F40. The slide comes in slow and gets its real speed back while the title stands
clip(8, 0, 4, 'f40-drop', { enter: 'flash', in: 0.19, speed: [0.35, 0.95], zoom: [1.14, 1.02], ease: 'out', shake: 0.35 });
clip(9, 0, 4, 'f40-day-rear', { move: ASIDE, enter: 'whip', dir: 1, shake: 0.2, hear: 1 });
clip(10, 0, 2, 'f40-day-side', { move: ASIDE, zoom: [1, 1.03], hear: 0.8 });
clip(10, 2, 2, 'f40-day-wheel', { move: ASIDE, shake: 0.25 });
clip(11, 0, 4, 'f40-day-front', { move: ASIDE, zoom: [1, 1.05], hear: 0.8 });
clip(12, 0, 2, 'f40-day-cones', { enter: 'whip', dir: -1 });
clip(12, 2, 2, 'f40-day-top', { zoom: [1.08, 1] });
clip(13, 0, 4, 'f40-day-exit', { speed: 0.6, zoom: [1, 1.04] });
layer(8, 0, 4, 'title', { text: 'DRIFT', sub: 'PROJECT CARS 2' }, { glow: 0.3 });
layer(9, 0, 12, 'carcard', { name: 'F40', sub: 'Ferrari F40 Widebody', hp: 695, kg: 1160, facts: ['Our own wide body', 'Engine in the middle'], accent: RED, side: 'left' }, { glow: 0.12 });

// 14-16  Seven liveries, one slide: on every beat another car, and each goes on where the one before it was
[['32', 'Drift Red'], ['73', 'Drift White'], ['06', 'Drift Black'], ['48', 'Drift Classic'], ['9', 'Drift Violet'], ['15', 'Drift Retro'], ['27', 'Drift Metallic']].forEach(([n, sub], i) => {
  clip(14 + (i >> 2), i % 4, i === 6 ? 2 : 1, `f40-livery-${i + 1}`, { zoom: i === 6 ? [1.12, 1.17] : [1 + i * 0.02, 1.02 + i * 0.02] });
  layer(14 + (i >> 2), i % 4, 1, 'tag', { name: `#${n}`, sub, n: i + 1, of: 7, accent: n === '32' ? RED : LIME });
});
layer(15, 2, 2, 'words', { stay: true, lines: ['SEVEN LIVERIES'], place: 'low', size: 'm', accent: WHITE });

// 16-22  RX-7, dry and in the rain
clip(16, 0, 4, 'rx7-drop', { grade: ['day', { exposure: 0.98, halo: 0.14, bloom: 0.06 }], move: [[0, 0], [-0.12, 0]], enter: 'zoom', speed: [0.4, 1], zoom: [1.1, 1.02], ease: 'out', shake: 0.3 });
clip(17, 0, 4, 'rx7-day-low', { move: ASIDE, enter: 'whip', dir: -1, shake: 0.2, hear: 1 });
clip(18, 0, 2, 'rx7-rain-cone', { grade: 'clean', zoom: [1, 1.04] });
clip(18, 2, 2, 'rx7-rain-out', { grade: 'clean' });
clip(19, 0, 4, 'rx7-rain-side', { grade: 'clean', zoom: [1.04, 1], hear: 0.8 });
clip(20, 0, 4, 'rx7-day-panel', { move: ASIDE, enter: 'whip', dir: 1, speed: 0.5, zoom: [1, 1.05] });
clip(21, 0, 4, 'rx7-day-exit', { shake: 0.2, hear: 0.9 });
layer(16, 0, 8, 'carcard', { name: 'RX-7', sub: 'Mazda RX-7 FD3S', hp: 450, kg: 1180, facts: ['Our own body', 'Pop-up lights, always up'], accent: LIME, side: 'left' }, { glow: 0.12 });
layer(20, 0, 5, 'words', { lines: ['EVERY', 'PANEL IS', 'OUR OWN'], place: 'left', size: 'm', accent: LIME }, { glow: 0.12 });

// 22-28  The two street cars of our own: Tidebreaker by day, Static at dusk and at night
const COPPER = '#C9713A', MINT = '#7AE8BA';
clip(22, 0, 4, 'tide-front', { move: [[0, 0], [-0.12, 0]], enter: 'flash', flash: 0.6, zoom: [1.08, 1], ease: 'out', hear: 0.8 });
clip(23, 0, 4, 'tide-rear', { move: ASIDE, enter: 'whip', dir: 1, shake: 0.2, hear: 1 });
clip(24, 0, 2, 'tide-wheel', { move: ASIDE, shake: 0.2 });
clip(24, 2, 2, 'tide-cabin', { zoom: [1, 1.05], shake: 0.2 });
clip(25, 0, 4, 'static-side', { move: ASIDE, grade: 'dusk', enter: 'whip', dir: -1, hear: 1 });
clip(26, 0, 2, 'static-late', { move: ASIDE, grade: ['night', { exposure: 3, fill: 0.6 }], zoom: [1, 1.05], hear: 0.8 });
clip(26, 2, 2, 'static-cabin', { grade: ['night', { exposure: 1.9 }], zoom: [1, 1.05], shake: 0.2 });
clip(27, 0, 4, 'static-exit', { grade: 'dusk', speed: 0.5, zoom: [1, 1.04], leave: 'dip' });
layer(22, 1, 11, 'carcard', { name: 'TIDE', sub: 'Tidebreaker, on a Toyota Supra', hp: 540, kg: 1510, facts: ['Our own body kit and paint', 'Our own engine sound'], accent: COPPER, side: 'left' }, { glow: 0.12 });
layer(25, 0, 8, 'carcard', { name: 'STATIC', sub: 'Static, on a Mitsubishi Eclipse', hp: 342, kg: 1290, facts: ['Our own body kit and paint', 'Our own engine sound'], accent: MINT, side: 'left' }, { glow: 0.12 });

// 28-32  Breakdown: the map draws itself, then the crane camera comes out from under it
clip(30, 0, 8, 'map-crane', { speed: 0.74, zoom: [1.06, 1] });
layer(28, 0, 16, 'course', { mode: 'draw', back: at(2), land: at(2, 3) }, { glow: 0.35 });
layer(28, 2, 5, 'words', { lines: ['OUR OWN MAP'], place: 'top', size: 's', shade: 0 });

// 32-36  The script drives: one long slide, uncut, with the data of the same lap
const rec = info['f40-lap']?.recording, LAP = { file: rec ? rec.csv.replace('.csv', '') : '20261228-005759-film-f40-l1', from: rec ? rec.from : 20 };
clip(32, 0, 16, 'f40-lap', { grade: ['day', { exposure: 1.0, halo: 0.18, bloom: 0.07 }], zoom: [1, 1.04], hear: 1 });
layer(32, 0, 16, 'telemetry', { ...LAP, accent: RED }, { glow: 0.2 });
layer(32, 0, 16, 'course', { mode: 'mini', ...LAP, accent: RED, joined: true });
layer(32, 1, 12, 'words', { lines: ['A SCRIPT DRIVES THIS LAP', '44.36 S. NO CONE TOUCHED.'], place: 'top', size: 's', shade: 0.6 });

// 36-42  Everything: ten cars, the four of our own a little faster, then the four tracks, each with a real slide. Two cuts in each bar
const YARD = 'Drift Yard';
[['bmw-a', 'BMW 1M', '644 hp', 'flash'], ['gt86-a', 'GT-86', '714 hp', 'whip', 'dusk'], ['r34-a', 'Skyline R34', '703 hp', 'cut', ['dusk', { exposure: 2.0, fill: 0.8, sat: 0.75 }]], ['escort-a', 'Escort Mk1', '283 hp', 'whip'], ['mustang-a', 'Mustang 1966', '459 hp', 'cut'], ['mx5-a', 'MX-5', '380 hp', 'zoom'], ['f40-b', 'F40', '695 hp', 'cut'], ['rx7-b', 'RX-7', '450 hp', 'whip', 'clean'], ['tide-b', 'Tidebreaker', '540 hp', 'cut'], ['static-b', 'Static', '342 hp', 'whip', 'dusk']].forEach(([src, name, sub, enter, grade = 'day'], i) => {
  const beat = i < 6 ? i * 2 : 12 + (i - 6) * 1.5, long = i < 6 ? 2 : 1.5; clip(36, beat, long, src, { enter, grade, dir: i % 4 === 1 ? 1 : -1, zoom: [1, 1.03], shake: 0.25 }); layer(36, beat, long, 'tag', { name, sub, n: i + 1, of: 10, accent: name === 'F40' ? RED : LIME }); });
[['yard-b', 'Drift Yard', 'whip', 2, 1], ['lot-a', 'Drift Lot', 'cut', 3, 1], ['silver-a', 'Drift Silverstone', 'whip', 4, 2, [1.8, 1.9]], ['beach-a', 'Drift Long Beach', 'zoom', 6, 2]].forEach(([src, name, enter, beat, long, zoom = [1, 1.04]], i) => { clip(40, beat, long, src, { enter, zoom, dir: -1, shake: 0.3 }); layer(40, beat, long, 'tag', { name, sub: '', n: i + 1, of: 4, accent: LIME }); });

// 42-46  Finale: three long slides, no words
clip(42, 0, 8, 'finale-f40', { hear: 0, grade: 'dusk', enter: 'flash', speed: [0.4, 1], zoom: [1.1, 1], ease: 'out', shake: 0.25 });
clip(44, 0, 4, 'finale-tide', { enter: 'whip', dir: 1, grade: 'dusk', zoom: [1, 1.04], hear: 0.7 });
clip(45, 0, 4, 'finale-rx7', { grade: 'dusk', enter: 'whip', dir: -1, speed: [1, 0.4], zoom: [1, 1.06] });

// 46-48  End card. The hit is on its first picture
layer(46, 0, 8, 'endcard', { stay: true }, { glow: 0.2 });

// Thin marks and the time code, only while there are real pictures
for (const [a, z] of [[9, 28], [36, 46]]) layer(a, 0, (z - a) * 4, 'frame', { label: 'DRIFT', code: at(a), alpha: 0.42 });

// Wide picture for the cold open. The bars open on the beat where the build begins.
module.exports = { fps: 60, size: [1920, 1080], length: 80, bars: [{ at: 0, dur: at(4), ratio: 2.39, open: 0.35 }], clips, layers, sound };
