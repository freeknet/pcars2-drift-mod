// Makes the film from film/timeline.js.
//   node --no-warnings film/render.js                              the whole film: build/film/film.mp4
//     --from 13.3 --to 20      only this part (seconds): build/film/film-part.mp4, with its sound
//     --scale 0.5              small and quicker, for a look (--draft: the same with a quick encoder)
//     --still 13.4[,20,31.5]   one picture or several, --out x.png or x.jpg
//     --sheet 24               so many pictures over the film (or over --from/--to) on one sheet
//     --check                  only reads the timeline and says what is missing or wrong
//     --timeline file.js  --out file  --workers 3  --mbit 45  --encoder nvenc or x264  --silent
// While somebody films the game (a file in build/film/raw grows) it stands still, because it takes pictures away from the recording. --no-wait switches that off.
// Several browsers work side by side, each on one bar of the music at a time. All pictures go in their order into one encoder: there are no joints in the file.
'use strict';
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { parseArgs } = require('node:util'), { spawn, execFileSync } = require('node:child_process');
const { serve, browser, MOD } = require('./lib/browser.js'), T = require('./page/timing.js'), BUILD = path.join(MOD, 'build', 'film'), CLIPS = path.join(BUILD, 'clips'), KEEP = path.join(BUILD, 'tmp');
// Programs started from here get the same low priority, so the game and the owner come first.
try { os.setPriority(process.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch {}

// A browser often still holds its folder while it closes, so what is left of older runs goes now.
try { for (const d of fs.readdirSync(KEEP)) if (d.startsWith('browser-') && Date.now() - fs.statSync(path.join(KEEP, d)).mtimeMs > 3 * 3600e3) fs.rmSync(path.join(KEEP, d), { recursive: true, force: true }); } catch {}

// A recording cannot be done again as easily as a render, so the render gives way. Looked at each second, also in the middle of the work.
const RAW = process.env.FILM_RAW || path.join(BUILD, 'raw'); let sizes = new Map(), filming = false;
const watch = () => { let grows = false; const now = new Map(); try { for (const f of fs.readdirSync(RAW)) if (f.endsWith('.mkv')) { const n = fs.statSync(path.join(RAW, f)).size; now.set(f, n); if (sizes.size && n > (sizes.get(f) ?? 0)) grows = true; } } catch {} sizes = now; if (grows && !filming) console.log('somebody films the game: waiting'); if (!grows && filming) console.log('going on'); filming = grows; };
const quiet = async () => { while (filming) await new Promise(r => setTimeout(r, 500)); };

// ---- What is in an mp4: for each picture its place, size and number. The file may be cut without a new encode; pictures before its beginning do not count.
function boxes(b, from, to) { const out = []; for (let p = from; p + 8 <= to;) { let n = b.readUInt32BE(p), h = 8; if (n === 1) { n = Number(b.readBigUInt64BE(p + 8)); h = 16; } else if (n === 0) n = to - p; if (n < h) break; out.push({ type: b.toString('latin1', p + 4, p + 8), a: p + h, z: Math.min(p + n, to), n }); p += n; } return out; }
function index(file) {
  const fd = fs.openSync(file, 'r'), size = fs.fstatSync(fd).size, head = Buffer.alloc(16); let moov; try { for (let p = 0; p + 8 <= size;) { fs.readSync(fd, head, 0, 16, p); let n = head.readUInt32BE(0), h = 8; if (n === 1) { n = Number(head.readBigUInt64BE(8)); h = 16; } else if (n === 0) n = size - p; if (n < h) break; if (head.toString('latin1', 4, 8) === 'moov') { moov = Buffer.alloc(n - h); fs.readSync(fd, moov, 0, n - h, p + h); break; } p += n; } } finally { fs.closeSync(fd); }
  if (!moov) return null; const b = moov, kid = (x, ...names) => names.reduce((q, n) => q && boxes(b, q.a, q.z).find(k => k.type === n), x), top = { a: 0, z: b.length }, u32 = p => b.readUInt32BE(p);
  if (kid(top, 'mvex')) return null; const track = boxes(b, 0, b.length).filter(k => k.type === 'trak').find(t => { const h = kid(t, 'mdia', 'hdlr'); return b.toString('latin1', h.a + 8, h.a + 12) === 'vide'; }); if (!track) return null;
  const mdhd = kid(track, 'mdia', 'mdhd'), scale = u32(mdhd.a + (b[mdhd.a] ? 20 : 12)), stbl = kid(track, 'mdia', 'minf', 'stbl'), t = n => kid(stbl, n), stsd = t('stsd'), entry = boxes(b, stsd.a + 8, stsd.z)[0], extra = boxes(b, entry.a + 78, entry.z), conf = extra.find(k => /^(avcC|hvcC)$/.test(k.type)), colr = extra.find(k => k.type === 'colr');
  if (!conf) return null; const c = b.subarray(conf.a, conf.z), hex = v => v.toString(16).padStart(2, '0'); let codec = entry.type + '.' + hex(c[1]) + hex(c[2]) + hex(c[3]);
  if (conf.type === 'hvcC') { let r = c.readUInt32BE(2), f = 0; for (let i = 0; i < 32; i++) { f = (f << 1 | r & 1) >>> 0; r >>>= 1; } const flags = [...c.subarray(6, 12)]; while (flags.length && !flags.at(-1)) flags.pop(); codec = `${entry.type}.${['', 'A', 'B', 'C'][c[1] >> 6]}${c[1] & 31}.${f.toString(16)}.${c[1] & 32 ? 'H' : 'L'}${c[12]}${flags.map(v => '.' + v.toString(16)).join('')}`; }
  const stsz = t('stsz'), one = u32(stsz.a + 4), n = u32(stsz.a + 8), sizes = Array.from({ length: n }, (_, i) => one || u32(stsz.a + 12 + i * 4)), stco = t('stco') || t('co64'), wide = stco.type === 'co64', chunks = Array.from({ length: u32(stco.a + 4) }, (_, i) => wide ? Number(b.readBigUInt64BE(stco.a + 8 + i * 8)) : u32(stco.a + 8 + i * 4));
  const stsc = t('stsc'), runs = Array.from({ length: u32(stsc.a + 4) }, (_, i) => [u32(stsc.a + 8 + i * 12) - 1, u32(stsc.a + 12 + i * 12)]), offs = []; for (let k = 0, r = 0, s = 0; k < chunks.length; k++) { if (runs[r + 1]?.[0] === k) r++; for (let j = 0, p = chunks[k]; j < runs[r][1] && s < n; j++, s++) { offs.push(p); p += sizes[s]; } }
  const stts = t('stts'), dts = []; for (let i = 0, at = 0, m = u32(stts.a + 4); i < m; i++) { const count = u32(stts.a + 8 + i * 8), d = u32(stts.a + 12 + i * 8); for (let j = 0; j < count; j++, at += d) dts.push(at); }
  const ctts = t('ctts'), cts = dts.slice(); if (ctts) for (let i = 0, s = 0, m = u32(ctts.a + 4); i < m; i++) { const count = u32(ctts.a + 8 + i * 8), d = b.readInt32BE(ctts.a + 12 + i * 8); for (let j = 0; j < count; j++) cts[s++] += d; }
  const sorted = cts.slice().sort((x, y) => x - y), fps = Math.round(scale * (n - 1) / (sorted.at(-1) - sorted[0])), step = scale / fps, even = n > 1 && fps % 60 === 0 && sorted.every((v, i) => Math.abs(v - sorted[0] - i * step) < step * 0.3), elst = kid(track, 'edts', 'elst'); if (!even) return { uneven: true };
  let skip = 0; if (elst) { const long = b[elst.a], m = u32(elst.a + 4); for (let i = 0; i < m; i++) { const p = elst.a + 8 + i * (long ? 20 : 12), from = long ? Number(b.readBigInt64BE(p + 8)) : b.readInt32BE(p + 4); if (from >= 0) { skip = sorted.filter(v => v < from - step * 0.3).length; break; } } }
  const rank = new Map(sorted.map((v, i) => [v, i])), order = cts.map(v => rank.get(v) - skip), stss = t('stss'), keys = stss ? Array.from({ length: u32(stss.a + 4) }, (_, i) => u32(stss.a + 8 + i * 4) - 1) : sizes.map((_, i) => i);
  const name = { 1: 'bt709', 5: 'bt470bg', 6: 'smpte170m' }, color = colr && b.toString('latin1', colr.a, colr.a + 4) === 'nclx' && name[b.readUInt16BE(colr.a + 8)] ? { primaries: name[b.readUInt16BE(colr.a + 4)] || 'bt709', transfer: 'bt709', matrix: name[b.readUInt16BE(colr.a + 8)], fullRange: !!(b[colr.a + 10] & 128) } : undefined;
  return { codec, w: b.readUInt16BE(entry.a + 24), h: b.readUInt16BE(entry.a + 26), head: c.toString('base64'), color, offs, sizes, order, keys, frames: n - skip, fps };
}
const known = new Map();
function clip(src) { // { file, index } or null. A file with uneven times, or one the browser cannot read, is copied once into an even one
  if (known.has(src)) return known.get(src); let file = path.join(CLIPS, src + '.mp4'), r = null;
  if (fs.existsSync(file)) { let i = null; try { i = index(file); } catch {} if (!i || i.uneven) { const s = fs.statSync(file), even = path.join(KEEP, `even-${src.replace(/[^\w-]/g, '_')}-${s.size}-${Math.round(s.mtimeMs)}.mp4`); fs.mkdirSync(KEEP, { recursive: true });
    if (!fs.existsSync(even)) { console.log(`${src}: the pictures do not come at an even 60 or 120 a second, making a copy that does`); execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', file, '-an', '-vf', 'fps=60', '-c:v', 'h264_nvenc', '-preset', 'p5', '-rc', 'constqp', '-qp', '14', '-g', '60', '-pix_fmt', 'yuv420p', even + '.part.mp4'], { windowsHide: true }); fs.renameSync(even + '.part.mp4', even); } file = even; i = index(file); } r = { file, index: i }; }
  // Half given colour marks are common, and then the browser takes the wrong table: so it is always told which one
  if (r && !r.index.color) { const [m, range] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=color_space,color_range', '-of', 'default=nw=1:nk=1', r.file], { windowsHide: true }).toString().split(/\s+/).sort((a, b) => /^(tv|pc)$/.test(a) - /^(tv|pc)$/.test(b)); r.index.color = { primaries: 'bt709', transfer: 'bt709', matrix: /170m|470bg/.test(m) ? 'smpte170m' : 'bt709', fullRange: range === 'pc' }; }
  known.set(src, r); return r;
}

// ---- Sound: every piece is cut and set by samples, then added up and held below -1 dB.
function sound(tl, from, to) {
  const RATE = 48000, seconds = (to - from) / 60, inputs = [], parts = [], missing = [];
  for (const s of tl.sound) { const f = [path.join(BUILD, s.file), path.join(MOD, s.file)].find(f => fs.existsSync(f)); if (!f) { missing.push(s.file); continue; }
    const cut = Math.max(0, from / 60 - s.at), at = Math.max(0, s.at - from / 60), a = Math.round(((s.in || 0) + cut) * RATE), left = Math.min(s.dur ? s.dur - cut : Infinity, seconds - at); if (left <= 0) continue;
    const n = Math.round(left * RATE), fade = s.fade || 0, k = inputs.length, whole = s.dur || Infinity, chain = [`aresample=${RATE}`, 'aformat=sample_fmts=fltp:channel_layouts=stereo', `atrim=start_sample=${a}:end_sample=${a + n}`, 'asetpts=PTS-STARTPTS', `volume=${s.gain ?? 1}`];
    if (fade && !cut) chain.push(`afade=t=in:d=${fade}:curve=qsin`); if (fade && whole < Infinity && cut + left >= whole - 1e-6) chain.push(`afade=t=out:st=${Math.max(0, left - fade)}:d=${fade}:curve=qsin`); chain.push(`adelay=${Math.round(at * RATE)}S:all=1`);
    inputs.push('-i', f); parts.push(`[${k / 2 + 1}:a]${chain.join(',')}[s${k / 2}]`); }
  if (!parts.length) return { missing, inputs: [], filter: null };
  return { missing, inputs, filter: `${parts.join(';')};${parts.map((_, i) => `[s${i}]`).join('')}amix=inputs=${parts.length}:normalize=0:duration=longest,alimiter=limit=0.891:attack=2:release=60:level=0:latency=1,apad,atrim=end_sample=${Math.round(seconds * RATE)}[sound]` };
}

async function main() {
  const { values: v } = parseArgs({ options: { from: { type: 'string' }, to: { type: 'string' }, scale: { type: 'string', default: '1' }, workers: { type: 'string', default: '3' }, still: { type: 'string' }, sheet: { type: 'string' }, out: { type: 'string' }, timeline: { type: 'string' }, mbit: { type: 'string', default: '45' }, encoder: { type: 'string', default: 'nvenc' }, draft: { type: 'boolean' }, silent: { type: 'boolean' }, 'no-wait': { type: 'boolean' }, check: { type: 'boolean' } } });
  const began = Date.now(), tl = require(path.resolve(v.timeline || path.join(__dirname, 'timeline.js'))), total = T.frame(tl.length), sec = s => s.toFixed(2); tl.layers ??= []; tl.sound ??= []; if (tl.fps !== 60) throw new Error('only 60 pictures a second');
  const from = v.from ? T.frame(+v.from) : 0, to = v.to ? Math.min(total, T.frame(+v.to)) : total, scale = +v.scale, look = v.still || v.sheet; if (!(to > from) || !(scale > 0 && scale <= 1)) throw new Error('nothing to do: look at --from, --to and --scale');
  const problems = T.check(tl), touched = l => T.end(l) > from && T.start(l) < to, absent = new Set();
  for (const c of tl.clips) { if (look ? !v.check && !(v.sheet || v.still.split(',').some(t => T.frame(+t) >= T.start(c) && T.frame(+t) < T.end(c))) : !touched(c)) continue; const k = clip(c.src); if (!k) absent.add(c.src); else { const a = T.place(c, T.start(c)) * k.index.fps / 60, z = T.picture(c, T.end(c) - 1, k.index.fps); if (a < -0.5 || z > k.index.frames - 1) problems.push(`clip ${c.src} at ${sec(c.at)}: wants pictures ${Math.round(a)} to ${z}, the file has ${k.index.frames}. The last one stands still`); } }
  problems.forEach(p => console.log('timeline:', p)); if (absent.size) console.log(`clips that are not there yet (grey cards): ${[...absent].join(', ')}`);
  if (v.check) return;
  if (!v['no-wait']) { watch(); await new Promise(r => setTimeout(r, 1200)); watch(); setInterval(watch, 1000).unref(); await quiet(); }

  const pictures = new Map(), wake = [], notes = new Set(), files = new Map(); let broken, came = Date.now(); const body = (req, f) => { const parts = []; req.on('data', d => parts.push(d)); req.on('end', () => f(parts)); };
  const s = await serve((req, res, url) => {
    const q = url.searchParams, json = o => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); return true; };
    if (url.pathname === '/timeline') return json(tl);
    if (url.pathname === '/index') { try { const c = clip(q.get('src')); if (!c) { res.writeHead(404); res.end(); return true; } return json(c.index); } catch (e) { return json({ error: e.message }); } }
    if (url.pathname === '/bytes') { fs.createReadStream(clip(q.get('src')).file, { start: +q.get('a'), end: +q.get('b') - 1, highWaterMark: 1 << 20 }).on('error', () => res.destroy()).pipe(res); return true; }
    if (url.pathname === '/out') { body(req, async p => { pictures.set(+q.get('n'), p); came = Date.now(); wake.splice(0).forEach(f => f()); await quiet(); came = Date.now(); res.end(); wake.splice(0).forEach(f => f()); }); return true; }
    if (url.pathname === '/file') { body(req, p => { fs.writeFileSync(files.get(q.get('name')), Buffer.concat(p)); res.end(); }); return true; }
    if (url.pathname === '/note') { body(req, p => { const t = Buffer.concat(p).toString(), key = t.replace(/ at [\d.]+:/, ''); if (!notes.has(key)) { notes.add(key); console.log(t); } res.end(); }); return true; }
  });
  const crew = [], hire = async () => { const b = await browser({ width: 640, height: 360 }); crew.push(b); await b.go(s.url + 'film/page/index.html'); const i = await b.run(`R.init(${scale})`); return { b, ...i }; };
  try {
    if (look) { const { b } = await hire(), base = path.resolve(v.out || path.join(BUILD, v.sheet ? 'sheet.jpg' : 'still.png')); fs.mkdirSync(path.dirname(base), { recursive: true });
      if (v.sheet) { const n = +v.sheet, list = Array.from({ length: n }, (_, i) => from + Math.floor((i + 0.5) * (to - from) / n)); files.set('sheet.jpg', base); await b.run(`R.sheet(${JSON.stringify(list)}, 'sheet.jpg')`); console.log(base); }
      else { const times = v.still.split(',').map(Number); for (const t of times) { const f = times.length > 1 ? base.replace(/(\.\w+)$/, `-${sec(t)}$1`) : base, name = path.basename(f); files.set(name, f); await b.run(`R.still(${Math.min(T.frame(t), total - 1)}, ${JSON.stringify(name)})`); console.log(f); } }
      console.log(`${((Date.now() - began) / 1000).toFixed(1)} s`); return; }

    // One bar of the music for each piece of work. Browsers may run ahead of the encoder only as far as the memory allows.
    const whole = from === 0 && to === total, out = path.resolve(v.out || path.join(BUILD, `film${whole ? '' : '-part'}${scale < 1 ? '-small' : ''}.mp4`)), PIECE = 100, first = await hire(), { W, H } = first, workers = Math.min(+v.workers, Math.ceil((to - from) / PIECE)); fs.mkdirSync(path.dirname(out), { recursive: true });
    const snd = v.silent ? { inputs: [], missing: [], filter: null } : sound(tl, from, to); if (snd.missing.length) console.log(`sound that is not there yet: ${[...new Set(snd.missing)].join(', ')}`);
    const rate = +v.mbit * (scale ** 1.5), color = ['-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'], quick = v.draft || scale < 1;
    const code = v.encoder === 'x264' ? ['-c:v', 'libx264', '-preset', quick ? 'veryfast' : 'slow', '-crf', '14', '-aq-mode', '3', '-maxrate', '60M', '-bufsize', '60M', '-threads', '6'] : ['-c:v', 'h264_nvenc', '-preset', quick ? 'p3' : 'p6', '-tune', 'hq', '-rc', 'vbr', '-b:v', `${rate}M`, '-maxrate', `${Math.min(60, rate * 1.33)}M`, '-bufsize', `${Math.min(60, rate * 1.33)}M`, ...(quick ? [] : ['-multipass', 'qres', '-rc-lookahead', '32', '-spatial-aq', '1', '-temporal-aq', '1', '-aq-strength', '6'])];
    const part = out.replace(/(\.\w+)$/, '.part$1'), args = ['-y', '-hide_banner', '-v', 'error', ...color, '-f', 'rawvideo', '-pix_fmt', 'nv12', '-s', `${W}x${H}`, '-r', '60', '-i', 'pipe:0', ...snd.inputs, ...(snd.filter ? ['-filter_complex', snd.filter] : []), '-map', '0:v', ...(snd.filter ? ['-map', '[sound]', '-c:a', 'aac', '-b:a', '320k'] : []),
      '-pix_fmt', 'yuv420p', ...code, '-profile:v', 'high', '-level:v', '4.2', '-g', '120', '-bf', '2', ...color, '-bsf:v', 'h264_metadata=video_full_range_flag=0:colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1', '-movflags', '+faststart', '-metadata', 'title=DRIFT', part];
    if (v.encoder !== 'x264') args.splice(args.lastIndexOf('-pix_fmt'), 2); // the video chip takes nv12 as it is
    const ff = spawn('ffmpeg', args, { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] }); let log = '', head = from; ff.stderr.on('data', d => log += d); ff.stdin.on('error', () => {}); const done = new Promise((ok, no) => ff.on('close', c => c ? no(broken = new Error('ffmpeg: ' + log.slice(-1500))) : ok())); done.catch(() => wake.splice(0).forEach(f => f()));
    const nap = () => new Promise(r => { const t = setTimeout(r, 1000); wake.push(() => { clearTimeout(t); r(); }); });
    const writer = (async () => { let told = Date.now(); while (head < to) { const p = pictures.get(head); if (broken) throw broken; if (!p) { if (filming) came = Date.now(); if (Date.now() - came > 120000) throw new Error(`picture ${head} does not come: a browser has stopped`); await nap(); continue; } pictures.delete(head); const size = p.reduce((a, d) => a + d.length, 0); if (size !== W * H * 1.5) throw new Error(`picture ${head} has ${size} bytes`);
      for (const d of p) if (!ff.stdin.write(d)) await Promise.race([new Promise(r => ff.stdin.once('drain', r)), done]); head++; wake.splice(0).forEach(f => f()); const k = (head - from) / (to - from); if (Date.now() - told > 10000 && k > 0.03) { told = Date.now(); const t = (told - began) / 1000; console.log(`${Math.round(k * 100)} %, ${sec(head / 60)} s of the film, about ${Math.round(t / k - t)} s left`); } } ff.stdin.end(); await done; })();
    let next = from; const work = async w => { for (;;) { if (broken || next >= to) return; const a = next, z = Math.min(to, (Math.floor(a / PIECE) + 1) * PIECE); next = z; while (a - head > PIECE * workers && !broken) await nap(); if (broken) return; await w.b.run(`R.job(${a}, ${z})`); } };
    const run = p => p.catch(e => { broken ??= e; wake.splice(0).forEach(f => f()); throw e; }), all = [run(writer), run(work(first)), ...Array.from({ length: workers - 1 }, () => run(hire().then(work)))];
    try { await Promise.all(all); } catch (e) { ff.kill(); await Promise.race([done.catch(() => {}), new Promise(r => setTimeout(r, 3000))]); fs.rmSync(part, { force: true }); throw e; }
    let file = out; try { fs.renameSync(part, out); } catch { file = part; console.log(`${out} is open in another program, so the new film has another name`); } const time = (Date.now() - began) / 1000, mb = fs.statSync(file).size / 1e6; console.log(`${file}\n${to - from} pictures, ${W}x${H}, ${mb.toFixed(0)} MB (${(mb * 8 * 60 / (to - from)).toFixed(0)} Mbit/s), ${time.toFixed(0)} s, ${((to - from) / time).toFixed(0)} pictures a second`); const bad = [...notes].filter(t => t.startsWith('!')); if (bad.length) { console.log(`The film is finished, but with ${bad.length} fault(s) in layers, see above`); process.exitCode = 1; }
  } finally { await Promise.all(crew.map(b => Promise.race([b.close(), new Promise(r => setTimeout(r, 3000))]))); s.close(); } // a browser may be gone before it has answered
}
if (require.main === module) main().then(() => process.exit(process.exitCode), e => { console.error(e.message); process.exit(1); });
module.exports = { index };
