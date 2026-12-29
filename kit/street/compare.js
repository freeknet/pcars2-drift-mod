// Puts our picture of a car next to the photo of the film car, and draws the outlines of the photo over ours.
//   node --no-warnings kit/street/compare.js <supra|eclipse> side,face,back [--quick] [--only interior] [--photo pet12] [--fit "u,v=x,y,z;u,v=x,y,z"]
// The photos are not part of the mod. They lie in build/street/ref/<car>, named as in PHOTOS (README.md has the sources).
// The outlines need two points that are known in the photo (u, v in pixels) and on the car (x, y, z in metres). For the side view these are the wheel hubs.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const { views, car: load } = require('./build');
const PHOTOS = {
  supra: { side: 'pet10', face: 'pet11', back: 'pet05', front: 'bj15', left: 'pet14', rear: 'bj07', lamp: 'pet12', tail: 'pet04', wheel: 'pet15', art: 'pet16', door: 'bj06', cabin: 'bj03', driver: 'pet09', bucket: 'pet13', seats: 'pet13', nose: 'pet01', deck: 'pet07', dash: 'pet02' },
  eclipse: { side: 'pt05', face: 'pt07', back: 'pt08', front: 'pt01', left: 'pt02', rear: 'pt04', lamp: 'pt07', tail: 'pt08', wheel: 'pt05', art: 'pt01', door: 'pt10', cabin: 'pt12', driver: 'pt09', bucket: 'pt13', seats: 'pt13', nose: 'pt15', deck: 'pt14', dash: 'pt11' }
};
const HUBS = { supra: [[547, 777], [1607, 784], .88], eclipse: [[331, 522.5], [1049, 519], .86] };
const [name, list, ...rest] = process.argv.slice(2);
const has = key => rest.includes(key), get = key => has(key) ? rest[rest.indexOf(key) + 1] : null;
if (!PHOTOS[name] || !list) { console.error('Which car, and which views? See the top of this file.'); process.exit(1); }
const folder = path.join(root, 'build/street', name), photos = path.join(root, 'build/street/ref', name);
const ffmpeg = args => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args]);
const size = file => execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim().split(',').map(Number);
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => a.map(v => v / Math.hypot(...a));

execFileSync('node', ['--no-warnings', '--experimental-ffi', path.join(__dirname, 'build.js'), name, '--view', list,
  ...(has('--quick') ? ['--quick'] : []), ...(get('--only') ? ['--only', get('--only')] : [])], { stdio: ['ignore', 'ignore', 'inherit'] });
for (const view of list.split(',')) {
  const ours = path.join(folder, view + '.png'), wish = get('--photo') || PHOTOS[name][view];
  const photo = ['jpg', 'png'].map(end => path.join(photos, wish + '.' + end)).find(fs.existsSync);
  if (!photo) { console.log(view + ': there is no photo ' + wish + ' in ' + photos); continue; }
  const box = 'scale=1000:700:force_original_aspect_ratio=decrease,pad=1000:700:(ow-iw)/2:(oh-ih)/2,setsar=1,format=rgb24', pair = path.join(folder, view + '-photo.jpg');
  ffmpeg(['-i', photo, '-i', ours, '-filter_complex', `[0]${box}[a];[1]${box}[b];[a][b]hstack`, '-frames:v', '1', '-q:v', '3', pair]);
  console.log(pair);
  let points = null;
  if (get('--fit')) points = get('--fit').split(';').map(s => s.split(/[=,]/).map(Number));
  else if (view === 'side' && !get('--photo')) {
    const { wheels } = load(name).spec, [front, rear, x] = HUBS[name];
    points = [[...front, x, wheels.front.y, wheels.front.z], [...rear, x, wheels.rear.y, wheels.rear.z]];
  }
  if (!points) continue;
  const [eye, target, angle] = views[view], [W, H] = size(ours), [w, h] = size(photo);
  const f = unit(sub(target, eye)), r = unit(cross([0, 1, 0], f)), u = cross(f, r), F = W / 2 / Math.tan(angle * Math.PI / 360);
  const seen = p => { const q = sub(p, eye), z = dot(q, f); return [W / 2 + F * dot(q, r) / z, H / 2 - F * dot(q, u) / z]; };
  const [a, b] = points, A = seen(a.slice(2)), B = seen(b.slice(2)), k = Math.hypot(...sub(B, A)) / Math.hypot(b[0] - a[0], b[1] - a[1]);
  const x = Math.round((A[0] + B[0]) / 2 - k * (a[0] + b[0]) / 2), y = Math.round((A[1] + B[1]) / 2 - k * (a[1] + b[1]) / 2);
  const sw = Math.round(w * k), sh = Math.round(h * k), room = 3000, over = path.join(folder, view + '-over.jpg');
  // The photo gets a wide margin first, so that the cut-out may start outside of it.
  ffmpeg(['-i', photo, '-i', ours, '-filter_complex', `[0]scale=${sw}:${sh},edgedetect=low=0.06:high=0.16,format=gbrp,pad=${sw + 2 * room}:${sh + 2 * room}:${room}:${room},crop=${W}:${H}:${room - x}:${room - y},setsar=1[e];[1]format=gbrp,colorlevels=romax=0.75:gomax=0.75:bomax=0.75,setsar=1[o];[o][e]blend=all_mode=lighten`, '-frames:v', '1', '-q:v', '3', over]);
  console.log(over);
}
