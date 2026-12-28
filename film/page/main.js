// Puts the pictures of the film together with WebGL 2. film/render.js calls R.init, then R.job, R.still or R.sheet.
//   clip -> scene (camera, linear light) -> glow -> grade -> move (whip, zoom) -> layers -> finish (light, corners, grain, bars) -> encoder or picture
'use strict';
const R = (() => {
  const T = window.Timing, note = s => fetch('/note', { method: 'POST', body: s }).catch(() => {}), tick = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
  let tl, W, H, S, gl, view, P = {}, paint, flat; const targets = {};

  // ---- WebGL, as little as needed
  function program(name) {
    const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, p = gl.createProgram(), parts = [make(gl.VERTEX_SHADER, Shaders.vertex), make(gl.FRAGMENT_SHADER, Shaders[name])]; parts.forEach(s => gl.attachShader(p, s)); gl.linkProgram(p); return { p, parts, name };
  }
  function ready({ p, parts, name }) { // asked only when it is needed: until then the programs are made side by side, which takes 1 instead of 3 seconds
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`shader ${name}: ${gl.getShaderInfoLog(parts[1]) || gl.getProgramInfoLog(p)}`);
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS), unit = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), at = gl.getUniformLocation(p, a.name); u[a.name.replace('[0]', '')] = a.type === gl.SAMPLER_2D ? { at, unit: unit++ } : { at, set: { [gl.FLOAT]: 'uniform1f', [gl.INT]: 'uniform1i', [gl.FLOAT_VEC2]: 'uniform2fv', [gl.FLOAT_VEC3]: 'uniform3fv', [gl.FLOAT_VEC4]: 'uniform4fv', [gl.INT_VEC2]: 'uniform2iv' }[a.type] }; }
    return { p, u };
  }
  function texture(w, h, inner, wrap) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (w) gl.texStorage2D(gl.TEXTURE_2D, 1, inner, w, h); for (const [k, v] of [['MIN_FILTER', gl.LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', wrap || gl.CLAMP_TO_EDGE], ['WRAP_T', wrap || gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], v); return t; }
  const target = (name, w = W, h = H, inner = gl.RGBA16F, wrap) => targets[name] ??= (() => { const tex = texture(w, h, inner, wrap), fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); return { tex, fbo, w, h }; })();
  function pass(name, to, values) { // values: textures, numbers, lists. Names the shader does not use are left out
    const { p, u } = P[name].u ? P[name] : P[name] = ready(P[name]); gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fbo : null); gl.viewport(0, 0, to ? to.w : view.width, to ? to.h : view.height); if (u.turn) gl.uniform1f(u.turn.at, to ? 0 : 1);
    for (const [k, v] of Object.entries(values)) { const e = u[k]; if (!e || v == null) continue; if (e.set) gl[e.set](e.at, v); else { gl.activeTexture(gl.TEXTURE0 + e.unit); gl.bindTexture(gl.TEXTURE_2D, v.tex || v); gl.uniform1i(e.at, e.unit); } }
    gl.drawArrays(gl.TRIANGLES, 0, 3); return to;
  }
  // Light of a picture, spread: near (a few points around) and wide (a sixth of the picture)
  function spread(from, key, look) {
    const size = k => [Math.max(2, W >> k), Math.max(2, H >> k)], lv = k => target(key + k, ...size(k), gl.R11F_G11F_B10F), px = t => [1 / t.w, 1 / t.h], N = 6; pass('bright', lv(1), { A: from, px: [1 / W, 1 / H], from: look.from || 0, layer: look.layer ? 1 : 0 });
    for (let k = 2; k <= N; k++) pass('down', lv(k), { A: lv(k - 1), px: px(lv(k - 1)) });
    const near = pass('up', target(key + 'near', ...size(2), gl.R11F_G11F_B10F), { A: lv(3), B: lv(2), px: px(lv(3)), keep: 0.65 }); let wide = lv(N);
    for (let k = N - 1; k >= 2; k--) wide = pass('up', target(key + 'w' + k, ...size(k), gl.R11F_G11F_B10F), { A: wide, B: lv(k), px: px(wide), keep: 0.72 });
    return { near, wide };
  }

  // ---- clips. Every place where a clip is used has a reader of its own, so that two of them can stand in different places of one file
  const readers = new Map();
  async function reader(c) { if (!readers.has(c)) { const r = Clip.open(c.src); r.catch(() => {}); readers.set(c, r.then(clip => clip && { clip, tex: new Map() })); } return readers.get(c); }
  function forget(n) { for (const [c, r] of readers) if (T.end(c) + 2 < n || T.start(c) > n + 400) { readers.delete(c); r.then(q => { if (q) { q.clip.done(); q.tex.forEach(t => gl.deleteTexture(t)); } }, () => {}); } }
  async function picture(q, i) { // texture of picture i. The last two are kept: slow motion needs the same ones many times
    i = Math.min(Math.max(i, 0), q.clip.frames - 1); if (q.tex.has(i)) return q.tex.get(i);
    const f = await q.clip.get(i), many = S < 0.75; let t; if (q.tex.size > 1) { const [k] = q.tex.keys(); t = q.tex.get(k); q.tex.delete(k); gl.bindTexture(gl.TEXTURE_2D, t); } else { t = texture(0); if (many) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, f); if (many) gl.generateMipmap(gl.TEXTURE_2D); q.tex.set(i, t); return t;
  }
  let pair; function between(q, A, B, i, part) { // the picture between two others, see S.way
    const w = q.clip.i.w, h = q.clip.i.h, W2 = w >> 1, H2 = h >> 1, LV = 6, key = w + 'x' + h, small = k => [Math.max(4, W2 >> k), Math.max(4, H2 >> k)], cell = k => small(k).map(v => 1 / v);
    const grey = (n, from) => { const t = targets['grey' + n + key] ??= (() => { const tex = gl.createTexture(), fbo = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, LV + 1, gl.R16F, W2, H2); for (const [k, v] of [['MIN_FILTER', gl.LINEAR_MIPMAP_NEAREST], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], v); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); return { tex, fbo, w: W2, h: H2 }; })();
      pass('grey', t, { A: from }); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.generateMipmap(gl.TEXTURE_2D); return t; };
    let a, b; const at = (name, part) => { let way = null; for (let k = LV; k >= 0; k--) { const [x, y] = small(k), raw = pass('way', target('way' + k + key, x, y), { A: a, B: b, C: way || a, first: way ? 0 : 1, level: k, part, px: cell(k) }); way = pass('calm', target('calm' + k + key, x, y), { C: raw, px: cell(k) }); }
      return pass('calm', target(name + key, W2, H2), { C: way, px: cell(0).map(v => v * 3) }); };
    if (pair?.q !== q || pair.i !== i) { a = grey('A', A); b = grey('B', B); pair = { q, i, a, b }; pair.VA = at('VA', 0); pair.VB = at('VB', 1); } ({ a, b } = pair); // these stay the same for all new pictures between the same two
    return pass('between', target('between' + key, w, h, gl.RGBA8), { A, B, V: at('V', part), VA: pair.VA, VB: pair.VB, part, px: [1 / w, 1 / h], cell: cell(0) });
  }
  function card(c, n) { // stands in for a clip that is not there yet: its name, how it moves, and what is wanted
    const x = flat.getContext('2d'), w = flat.width, h = flat.height, t = n / T.FPS - c.at, g = x.createLinearGradient(0, 0, 0, h); x.reset(); g.addColorStop(0, '#4a4d50'); g.addColorStop(1, '#2c2e31'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(244,241,234,.09)'; x.lineWidth = 1.5; x.beginPath(); for (let i = -12; i < 30; i++) { const a = (i * 64 + T.place(c, n) * 5) % (42 * 64) - 700; x.moveTo(a, h); x.lineTo(a + 420, 0); } x.stroke(); x.strokeRect(40, 40, w - 80, h - 80);
    x.fillStyle = '#F4F1EA'; x.textAlign = 'center'; x.font = '600 76px Bahnschrift, sans-serif'; x.fillText(c.src, w / 2, h / 2 + 6); x.font = '300 24px Bahnschrift, sans-serif'; x.fillStyle = 'rgba(244,241,234,.7)';
    x.fillText(`${c.dur.toFixed(2)} s${T.slow(c) ? `, speed ${c.speed}` : ''}   picture ${T.picture(c, n)}   ${c.enter || 'cut'}`, w / 2, h / 2 + 58); if (c.note) x.fillText(c.note, w / 2, h / 2 + 96); x.fillStyle = 'rgba(244,241,234,.5)'; x.fillRect(w / 2 - 200, h / 2 + 130, 400 * T.clamp(t / c.dur), 2); return flat;
  }
  const cards = {};
  const look = c => { const [name, own] = Array.isArray(c?.grade) ? c.grade : [c?.grade || (c ? 'day' : 'clean')], g = Grades[name]; if (!g) throw new Error(`there is no look "${name}"`); return own ? { ...g, ...own } : g; };
  async function shot(c, n, name) { // one clip, graded
    const cam = T.camera(c, n), q = await reader(c), g = q ? look(c) : Grades.clean; let A, B, part = 0, w, h;
    if (q) { const fps = q.clip.i.fps, at = T.place(c, n) * fps / 60; w = q.clip.i.w; h = q.clip.i.h; if (T.slow(c)) { const i = Math.floor(at + 1e-4); part = T.clamp(at - i); if (part < 0.004) part = 0; A = await picture(q, i); if (part) B = await picture(q, i + 1); if (part && c.slow !== 'blend') { A = between(q, A, B, i, part); part = 0; } } else A = await picture(q, T.picture(c, n, fps)); }
    else { const t = cards.tex ??= texture(0); card(c, n); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, flat); A = t; w = flat.width; h = flat.height; }
    const film = W / H, own = w / h, cover = own > film ? [film / own, 1] : [1, own / film], foot = w * cover[0] / (W * cam.zoom);
    const scene = pass('scene', target('scene'), { A, B: B || A, part, size: [w, h], cover, cam: [cam.x, cam.y, cam.zoom, cam.roll], aspect: film, foot: Math.max(1, foot), many: q && S < 0.75 ? 1 : 0, fringe: g.fringe / (960 * 0.66) });
    const { near, wide } = spread(scene, 'g', g); return pass('grade', target(name, W, H, gl.RGBA16F, gl.MIRRORED_REPEAT), { ...g, A: scene, NEAR: near, WIDE: wide });
  }

  // ---- layers. Each use gets a run of its script of its own: what one keeps for itself does not get into the other
  const scripts = new Map(), layers = new Map();
  const script = name => { if (!scripts.has(name)) scripts.set(name, (async () => { for (const dir of ['gfx', 'mesh', 'page']) { const r = await fetch(`/film/${dir}/${name}.js`); if (r.ok) return { file: `/film/${dir}/${name}.js`, code: await r.text() }; } note(`layer "${name}" is not there, left out`); return null; })()); return scripts.get(name); };
  function layer(l) { const key = l.gfx + JSON.stringify(l.data || {}); if (!layers.has(key)) layers.set(key, (async () => {
    const s = await script(l.gfx); if (!s) return null; const own = Object.create(window.Film, { layers: { value: {} }, gfx: { value(n, o) { this.layers[n] = o; } } });
    try { new Function('Film', s.code + `\n//# sourceURL=${s.file}`)(own); const o = own.layers[l.gfx] || window.Film.layers[l.gfx]; if (!o) throw new Error(`the file does not call Film.gfx('${l.gfx}')`); await o.load?.(l.data || {}); return o; } catch (e) { note(`! layer "${l.gfx}" does not work: ${e.stack || e}`); return null; } })()); return layers.get(key); }
  const inside = (l, n) => n >= T.start(l) && n < T.end(l);

  // ---- one picture. The result lies in the target "film"
  async function draw(n) {
    const p = T.plan(tl, n), g = look(p.now); let pic = p.now ? await shot(p.now, n, 'new') : null;
    if (p.samples) { const old = p.old ? await shot(p.old, n, 'old') : null; if (!old) { gl.bindFramebuffer(gl.FRAMEBUFFER, target('old', W, H, gl.RGBA16F, gl.MIRRORED_REPEAT).fbo); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); } pic = pass('move', target('moved'), { A: pic, B: targets.old, salt: n, at: new Float32Array(p.samples.flatMap(q => [q.x, q.z, q.old, 0])) }); }
    if (!pic) { pic = target('none'); gl.bindFramebuffer(gl.FRAMEBUFFER, pic.fbo); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    if (p.flash) pic = pass('flash', target('lit'), { A: pic, flash: p.flash, aspect: W / H });
    let k = 0; for (const l of tl.layers) if (inside(l, n)) {
      const o = await layer(l); if (!o) continue; paint.reset(); paint.setTransform(S, 0, 0, S, 0, 0);
      try { o.draw(paint, Math.max(0, n / T.FPS - l.at), l.dur, l.data || {}, 1920, 1080); } catch (e) { note(`! layer "${l.gfx}" at ${(n / T.FPS).toFixed(2)}: ${e.stack || e}`); continue; }
      const t = cards.paint ??= texture(0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, paint.canvas);
      const s = l.glow ? spread(t, 'l', { layer: 1 }) : null; pic = pass('layer', target('layer' + (k ^= 1)), { A: pic, B: t, NEAR: s?.near || t, WIDE: s?.wide || t, glow: l.glow || 0, add: l.blend === 'add' ? 1 : 0 });
    }
    // New grain for every second picture: at 60 a second it would only be a grey haze for the eye
    return pass('finish', target('film'), { A: pic, light: p.light, corner: g.corner, grain: g.grain, bars: T.bars(tl, n), aspect: W / H, size: [W, H], salt: (n >> 1) * 5 + 11 });
  }

  // ---- out: the graphics card packs the picture for the encoder and hands it over some pictures later, so that nobody waits for the other
  const ring = [];
  async function fetchPacked(slot) { for (;;) { const s = gl.clientWaitSync(slot.sync, gl.SYNC_FLUSH_COMMANDS_BIT, 0); if (s === gl.ALREADY_SIGNALED || s === gl.CONDITION_SATISFIED) break; await tick(); } gl.deleteSync(slot.sync); const out = new Uint8Array(W * H * 1.5); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, slot.buf); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, out); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); return out; }
  async function job(from, to) {
    await prepare(from, to); const sends = new Set(), flying = []; const land = async () => { const s = flying.shift(), data = await fetchPacked(s); ring.push(s); while (sends.size >= 5) await Promise.race(sends); const p = fetch(`/out?n=${s.n}`, { method: 'POST', body: data }).then(r => { sends.delete(p); if (!r.ok) throw new Error('the picture was not taken'); }); sends.add(p); };
    for (let n = from; n < to; n++) {
      await draw(n); const yuv = pass('pack', target('pack', W / 4, H * 1.5, gl.RGBA8), { A: targets.film, size: [W, H], salt: n * 7 + 3 }); const s = ring.pop() || { buf: gl.createBuffer(), fresh: true };
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, s.buf); if (s.fresh) { gl.bufferData(gl.PIXEL_PACK_BUFFER, W * H * 1.5, gl.STREAM_READ); s.fresh = false; } gl.bindFramebuffer(gl.FRAMEBUFFER, yuv.fbo); gl.readPixels(0, 0, yuv.w, yuv.h, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      s.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); s.n = n; flying.push(s); if (flying.length > 3) await land();
    }
    while (flying.length) await land(); await Promise.all(sends);
  }
  async function prepare(from, to) { forget(from); await Promise.all([...tl.clips.filter(c => T.start(c) < to && T.end(c) > from).map(reader), ...tl.layers.filter(l => T.start(l) < to && T.end(l) > from).map(layer)]); await document.fonts.ready; }
  const send = (canvas, name) => new Promise((ok, no) => canvas.toBlob(b => fetch('/file?name=' + encodeURIComponent(name), { method: 'POST', body: b }).then(ok, no), name.endsWith('.png') ? 'image/png' : 'image/jpeg', 0.93));
  async function still(n, name) { await prepare(n, n + 1); await draw(n); pass('copy', null, { A: targets.film }); await send(view, name); }
  async function sheet(list, name) { // small pictures side by side, each with its time and what plays there
    const cols = Math.min(6, Math.ceil(Math.sqrt(list.length))), w = Math.min(480, Math.floor(2880 / cols)), h = Math.round(w * H / W), row = h + 34, c = Object.assign(document.createElement('canvas'), { width: cols * (w + 8) + 8, height: Math.ceil(list.length / cols) * row + 8 }), x = c.getContext('2d'); x.fillStyle = '#111214'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high';
    for (const [i, n] of list.entries()) { await prepare(n, n + 1); await draw(n); pass('copy', null, { A: targets.film }); const X = 8 + i % cols * (w + 8), Y = 8 + Math.floor(i / cols) * row; x.drawImage(view, X, Y, w, h); x.font = '600 15px Bahnschrift'; x.fillStyle = '#F4F1EA'; const time = (n / T.FPS).toFixed(2); x.fillText(time, X + 2, Y + h + 18); const a = x.measureText(time).width; x.font = '300 13px Bahnschrift'; x.fillStyle = '#9b9a95'; x.fillText([T.top(tl, n)?.src, ...tl.layers.filter(l => inside(l, n)).map(l => l.gfx)].filter(Boolean).join('  '), X + a + 12, Y + h + 18, w - a - 14); }
    await send(c, name);
  }

  async function init(scale) {
    tl = await (await fetch('/timeline')).json(); S = scale; W = Math.round(tl.size[0] * S / 4) * 4; H = Math.round(tl.size[1] * S / 2) * 2; view = Object.assign(document.createElement('canvas'), { width: W, height: H });
    gl = view.getContext('webgl2', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('no WebGL 2 with float pictures'); gl.getExtension('OES_texture_float_linear'); gl.getExtension('KHR_parallel_shader_compile'); for (const name of Object.keys(Shaders)) if (name !== 'vertex') P[name] = program(name);
    paint = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d'); flat = Object.assign(document.createElement('canvas'), { width: 1280, height: 720 }); gl.pixelStorei(gl.PACK_ALIGNMENT, 1);
    const info = gl.getExtension('WEBGL_debug_renderer_info'); return { W, H, card: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '' };
  }
  return { init, job, still, sheet, draw };
})();
