// The livery of the RX-7, drawn from pattern.js and shapes.js. All places and sizes are metres, measured on the photos in build/rx7-ref.
// draw() gives { base, gloss, over }: the plain colours, and everything drawn on top with its own strength, so that make.js can carry
// a drawing from one view on to the next where the body bends.
'use strict';
const { cover } = require('../../f40/livery/draw.js'), S = require('./sheet.js'), P = require('./pattern.js'), K = require('./shapes.js');
const LIME = [150, 204, 8], GREEN = [5, 128, 22], WHITE = [238, 240, 240], INK = [20, 19, 23], SILVER = [230, 232, 240], PALE = [226, 246, 204], RED = [206, 14, 26];
const GLOSS = { paint: 235, sticker: 215, silver: 200 }; // how sharp the mirror is, 0 to 255

// The mark on the mirrors is drawn on an empty place of the side views. The housings in parts/trim.js look there (drawnAt in ../sheet.json).
const MIRROR = [-1.52, 1.045];

// The place whose nearest point of the cowl's front edge (../shape/lines.js) is d away and that lies at x on the left half: [z, x].
function byCowl(x, d, otherwise) {
  let edge; try { edge = require('../shape/lines.js').L.cowl; } catch { return otherwise; } let best = otherwise, miss = .02;
  for (let i = 1; edge && i < edge.length; i++) { const [a, b] = [edge[i - 1], edge[i]], l = Math.hypot(b[0] - a[0], b[2] - a[2]); if (l < 1e-9) continue; const n = [(b[2] - a[2]) / l, -(b[0] - a[0]) / l], s = n[1] > 0 ? -1 : 1, q = [b[2] + n[1] * d * s, b[0] + n[0] * d * s]; if (Math.abs(q[1] - x) < miss) { miss = Math.abs(q[1] - x); best = q; } }
  return best;
}

// ---- the two layers ---------------------------------------------------------------------------------------------------------------
function layer(size) { return { size, rgb: new Uint8ClampedArray(size * size * 3), a: new Uint8ClampedArray(size * size), gloss: new Uint8ClampedArray(size * size).fill(GLOSS.paint) }; }
function fill(o, rings, colour, { alpha = 1, gloss = GLOSS.paint, clip } = {}) {
  const c = cover(o.size, o.size, rings), [x0, y0, x1, y1] = clip || [0, 0, o.size, o.size];
  for (let y = Math.max(0, y0 - c.y0); y < Math.min(c.h, y1 - c.y0); y++) for (let x = Math.max(0, x0 - c.x0); x < Math.min(c.w, x1 - c.x0); x++) {
    const k = Math.min(1, c.a[y * c.w + x]) * alpha; if (k <= 0) continue; const i = (c.y0 + y) * o.size + c.x0 + x, was = o.a[i] / 255, now = k + was * (1 - k), m = k / now;
    for (let q = 0; q < 3; q++) o.rgb[3 * i + q] += (colour[q] - o.rgb[3 * i + q]) * m; o.gloss[i] += (gloss - o.gloss[i]) * m; o.a[i] = now * 255;
  }
}

function draw() {
  const over = layer(S.SIZE), px = S.SCALE;
  // ---- places ----------------------------------------------------------------------------------------------------------------------
  // Each view turns [a, b] in metres into sheet pixels. side = [z, y], top = [z, x], front and rear = [x, y].
  const point = { left: ([z, y]) => [0, y, z], right: ([z, y]) => [0, y, z], top: ([z, x]) => [x, 0, z], front: ([x, y]) => [x, y, 0], rear: ([x, y]) => [x, y, 0] };
  const put = (view, rings, colour, o = {}) => { const V = S.VIEW[view]; fill(over, rings.map(r => r.map(p => V.at(point[view](p)))), colour, { clip: V.box, ...o }); };
  // A sign with its middle at `at`, drawn in metres with x to the reader's right and y up. It always reads the right way round.
  // turn in degrees, anticlockwise for the reader. On the bonnet and roof the reader stands in front of the car: his right is +x, his up is +z.
  const sign = (view, at, rings, colour, { turn = 0, ...o } = {}) => {
    const V = S.VIEW[view], [cx, cy] = V.at(point[view](at)), t = turn * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
    fill(over, rings.map(r => r.map(([x, y]) => { const u = x * c - y * s, v = x * s + y * c; return view === 'top' ? [cx + v * px, cy + u * px] : [cx + u * px, cy - v * px]; })), colour, { clip: V.box, gloss: GLOSS.sticker, ...o });
  };
  const word = (view, at, name, w, h, colour, { edge = 0, edgeColour = WHITE, ...o } = {}) => { const r = K.word(name, w, h); if (edge) { sign(view, at, K.rim(r, edge), edgeColour, o); sign(view, at, r.map(q => q), edgeColour, o); } sign(view, at, r, colour, o); };
  const both = f => { f('left', 1); f('right', -1); }; // signs of the two sides: same place, never mirrored

  // ---- pattern: flames first, light lines on top, mirrored to the other half ------------------------------------------------------------
  const HALF = { side: [['left', p => p], ['right', p => p]], top: [['top', p => p], ['top', p => [p[0], -p[1], ...p.slice(2)]]], rear: [['rear', p => [-p[0], ...p.slice(1)]], ['rear', p => p]], front: [['front', p => p], ['front', p => [-p[0], ...p.slice(1)]]] };
  for (const [name, half] of Object.entries(HALF)) for (const [view, side] of half) {
    for (const [, kind, list] of P[name].flames) put(view, K.same(kind === 'blade' ? K.blade(list.map(side)) : K.outline(list.map(side))), GREEN);
    for (const [width, white, list] of P[name].lines) put(view, K.same(K.line(list.map(side), width)), PALE, { alpha: white });
  }
  // The feather in the middle of the roof
  for (const s of [1, -1]) for (const list of [[[.01, .038, .004], [.062, .083, .017], [.14, .103, .026], [.234, .083, .027], [.31, .045, .02], [.395, .016, .013], [.567, .004, .011], [.8, .002, 0]], [[.254, .112, .004], [.338, .07, .015], [.414, .046, .017], [.452, .064, .013], [.482, .128, 0]]])
    {
    put('top', K.same(K.blade(list.map(([z, x, w]) => [z, x * s, w]))), PALE, { alpha: .4 }); // a pale ground with fine lines on it
    for (const t of [-.42, -.14, .14, .42]) put('top', K.same(K.line(K.beside(list, t).map(([z, x]) => [z, x * s]), .0032)), PALE, { alpha: .8 });
  }

  // ---- sides --------------------------------------------------------------------------------------------------------------------------
  both((v, s) => {
    sign(v, [-.355, .626], K.box(.109, .072), WHITE); sign(v, [-.355, .626], K.disc(.0215), RED); // flag
    word(v, [-.361, .458], 'ten', .152, .16, INK, { edge: .0085 });
    sign(v, [.133, .465], K.brush(.672), SILVER, { gloss: GLOSS.silver }); word(v, [.08, .348], 'tenka', .32, .0115, SILVER, { alpha: .75 });
    trefoil(v, [.709, .3085], .108, .82); word(v, [.709, .263], 'adidas', .106, .019, INK, { edge: .0035 });
    // names on the sill, in the same places on both sides
    for (const [name, z, w, h, e] of [['recaro', -.634, .226, .037, .004], ['ngk', -.35, .114, .03, .0045], ['piaa', -.074, .17, .029, .0045], ['takata', .247, .27, .037, .0038], ['rays', .592, .187, .038, .0045]]) word(v, [z, .138], name, w, h, INK, { edge: e });
    // rear fender: the big name runs down a little towards the tail
    const down = -1.8 * s, at = (d, u) => { const t = down * Math.PI / 180; return [1.36 + s * (d * Math.cos(t) - u * Math.sin(t)), .686 + d * Math.sin(t) + u * Math.cos(t)]; };
    hunters((x, y) => at(x, y), v, 1, down);
    sign(v, [1.795, .354], K.box(.236, .08), [33, 31, 35], { turn: -1.5 * s }); word(v, [1.795, .355], 'stance', .21, .055, WHITE, { turn: -1.5 * s });
    modelName(v, s); // model name on the fender
    nitro(v, [-.733, .344]);
    trefoil(v, [MIRROR[0], MIRROR[1] - .006], .078, .66); word(v, [MIRROR[0], MIRROR[1] - .038], 'adidas', .079, .015, INK, { edge: .0028 });
    const row = u => 1.885 + s * (u - .077); word(v, [row(.0435), .945], 'end', .087, .031, WHITE); word(v, [row(.0585), .905], 'field', .117, .03, WHITE); sign(v, [row(.1405), .905], K.box(.03, .029), WHITE); for (const i of [-1, 0, 1]) sign(v, [row(.1405 + i * .009), .905], K.box(.002, .029), LIME); // two rows that begin at the same place for the reader. The wing's end pieces read this spot (parts/trim.js)
    sign(v, [.905, .883], K.box(v === 'left' ? .113 : .126, .05, v === 'left' ? .002 : -.005), INK); word(v, [.905, .892], 'dude', .072, .0155, WHITE); word(v, [.905, .873], 'wipes', .072, .0155, WHITE); // on the pillar
  });
  // SPEEDHUNTERS: two words with white behind and between the letters, thin white all round. A small pale tag lies over the last two letters of the
  // first word, worn so far that the letters show through and only a green dot of it is left. place: metres beside the middle -> place on the view.
  function hunters(place, v, k, turn) {
    const put = (x, y, rings, colour, alpha = 1) => sign(v, place(x * k, y * k), scale(rings, k), colour, { alpha, turn }), words = [['speed', -.204, .272], ['hunters', .132, .391]], edge = Math.max(.0045, .0028 / k);
    for (const [name, x, w] of words) { const r = K.word(name, w, .06); put(x, 0, K.rim(r, edge), WHITE); put(x, 0, K.box(w - .05, .05, .005).map(q => q.map(([a, b]) => [a + .004, b])), WHITE); }
    for (const [name, x, w] of words) put(x, 0, K.word(name, w, .06), INK);
    const bit = (x, y, w, h, colour, alpha) => put(-.114 + x, y, K.box(w, h, .1 * h), colour, alpha);
    for (let i = 0; i < 6; i++) bit(0, 0, .112 - i * .006, .037 - i * .0034, [226, 230, 234], .23);
    put(-.119, -.001, K.word('nfs', .058, .019), [120, 124, 134], .35); bit(-.036, .001, .012, .006, INK, .5); bit(.046, .004, .005, .018, [110, 106, 122], .5); bit(.012, -.017, .06, .003, [110, 98, 116], .4);
    bit(.0265, .0015, .0125, .0165, [168, 232, 142], .85); bit(.0265, .0015, .004, .011, [58, 120, 52], .75);
  }
  function modelName(v, s) { for (const [name, z, y, w, h] of [['efini', .1255, .7105, .125, .035], ['rx7', -.01, .711, .128, .038], ['typer', -.1385, .7045, .11, .025]]) word(v, [-.898 - s * z, y], name, w, h, WHITE); } // reads forwards on both sides
  function trefoil(v, [z, y], size, flat = 1) { const low = r => r.map(q => q.map(([a, b]) => [a, b * flat])), cut = low(K.trefoilCuts()), leaves = K.same(scale(low(K.trefoil()), size)); sign(v, [z, y], K.rim(leaves, size * .04), WHITE); sign(v, [z, y], leaves, INK); for (const c of cut) sign(v, [z, y], scale([c], size), SILVER); }
  function scale(rings, k) { return rings.map(r => r.map(([x, y]) => [x * k, y * k])); }
  function nitro(v, at) { // a loop of two arrows, a word and a plus
    const w = K.shift(K.word('nitro', .1, .0295), .0225, 0), plus = [...K.box(.026, .0085), ...K.box(.0085, .026)].map(r => r.map(([x, y]) => [x + .088, y])), tip = [[[-.112, 0], [-.088, .014], [-.088, -.014]], [[-.026, 0], [-.05, .014], [-.05, -.014]]], loop = [...K.blade([[-.094, -.002, .008], [-.078, .012, .009], [-.058, .011, .008]], { step: .002 }), ...K.blade([[-.044, .002, .008], [-.06, -.012, .009], [-.08, -.011, .008]], { step: .002 })];
    const all = [...w, ...K.same([...plus, ...tip, ...loop])]; sign(v, at, K.rim(all, .007), WHITE); sign(v, at, all, WHITE); sign(v, at, all, INK);
  }

  // ---- bonnet, read from the front -------------------------------------------------------------------------------------------------------
  word('top', [-1.05, 0], 'tenbig', .206, .222, INK, { edge: .0125 }); sign('top', [-1.296, 0], K.brush(.645), WHITE);
  word('top', [-1.503, .0], 'ngk', .174, .05, INK, { edge: .0055 }); word('top', [-1.614, 0], 'rays', .172, .037, INK, { edge: .0045 });
  hunters((x, y) => [-1.738 + y * .96, .0063 + x], 'top', .825, 0);
  word('top', [-1.848, 0], 'recaro', .24, .036, INK, { edge: .0036 });
  { // two warning signs by the windscreen, left only: a round one and a blue triangle, about 8 cm in front of the black cowl
    const round = byCowl(.588, .084, [-.80, .585]), three = byCowl(.65, .08, [-.765, .645]);
    for (const [r, c] of [[.035, RED], [.029, WHITE]]) sign('top', round, K.disc(r), c); sign('top', round, K.box(.044, .012), [226, 96, 104], { turn: 58 }); sign('top', round, K.box(.026, .007), [226, 96, 104], { turn: 30 });
    sign('top', three, [[[-.055, .002], [.01, .042], [.043, -.041]]], [38, 20, 170]); sign('top', three, K.box(.014, .062), [222, 40, 120], { turn: 78 });
  }
  for (const s of [1, -1]) { // beside the headlights: a red arrow that points outwards to a small grey key
    const p = (x, z) => [z, x * s], grey = [92, 120, 122]; put('top', K.same(K.blade([[...p(.505, -1.548), .004], [...p(.538, -1.536), .009]])), RED, { gloss: GLOSS.sticker }); put('top', K.outline([p(.533, -1.549), p(.561, -1.526), p(.535, -1.527)].map(q => [...q, 1])), RED, { gloss: GLOSS.sticker });
    put('top', K.same(K.blade([[...p(.58, -1.52), .008], [...p(.622, -1.513), .012]])), grey, { gloss: GLOSS.sticker }); put('top', K.disc(.019).map(r => r.map(([a, b]) => [-1.51 + a, (.64 + b) * s])), grey, { gloss: GLOSS.sticker }); put('top', K.disc(.008).map(r => r.map(([a, b]) => [-1.51 + a, (.642 + b) * s])), [150, 176, 150], { gloss: GLOSS.sticker });
  }

  // ---- front -------------------------------------------------------------------------------------------------------------------------------
  sign('front', [-.004, .446], K.logo(.22, .029), WHITE);
  hunters((x, y) => [-.004 + x, .367 + y * .92], 'front', .43, 0);
  for (const s of [1, -1]) sign('front', [.3 * s, .434], scale(K.star(5, .2), .036), WHITE, { turn: 8 * s });
  both((v, s) => street(v, [-1.796, .306], s)); // KMN STREET sits on the corner, drawn on the side view

  // ---- rear --------------------------------------------------------------------------------------------------------------------------------
  word('rear', [.262, .6425], 'end', .068, .024, WHITE); word('rear', [.248, .609], 'field', .096, .024, WHITE); sign('rear', [.183, .609], K.box(.024, .023), WHITE); for (const i of [-1, 0, 1]) sign('rear', [.183 + i * .007, .609], K.box(.0016, .023), LIME);
  word('rear', [-.288, .645], 'rx7rear', .116, .021, INK); sign('rear', [-.323, .6225], K.box(.068, .014), INK); word('rear', [-.323, .6225], 'typerear', .05, .008, RED);
  // The maker's shields front and rear are real pieces, see parts/trim.js.
  for (const s of [1, -1]) word('rear', [.495 * s, .506], 'recarobig', .225, .029, INK, { edge: .0035, edgeColour: [236, 220, 224], turn: 5 * s });
  street('rear', [.292, .381], 0); sign('rear', [-.312, .381], K.box(.127, .069), INK); word('rear', [-.312, .393], 'dude', .078, .0165, WHITE); word('rear', [-.312, .369], 'wipes', .078, .0165, WHITE);
  function street(v, at) { const p = (x, y) => v === 'left' ? [at[0] + x, at[1] + y] : [at[0] - x, at[1] + y]; sign(v, p(0, .017), K.box(.112, .056), INK); word(v, p(0, .017), 'kmn', .098, .044, WHITE); word(v, p(0, -.031), 'street', .106, .026, INK, { edge: .004 }); }

  // ---- free boxes ----------------------------------------------------------------------------------------------------------------------------
  banner(); fill(over, [[[0, 3994], [120, 3994], [120, 4096], [0, 4096]]], [172, 175, 178]); // corner: colour of the donor's roll cage, the same silver as our own
  free('plainWhite', WHITE, GLOSS.sticker); // for the writing on the rear glass
  function free(name, colour, gloss = GLOSS.paint, [l, t, r, b] = [0, 0, 0, 0]) { const [x, y, w, h] = S.FREE[name]; fill(over, [[[x - l, y - t], [x + w + r, y - t], [x + w + r, y + h + b], [x - l, y + h + b]]], colour, { gloss }); }
  function inBox(name, x, y, k) { const [bx, by] = S.FREE[name]; return (rings, colour, o) => fill(over, rings.map(r => r.map(([a, b]) => [bx + x + a * k, by + y - b * k])), colour, { gloss: GLOSS.sticker, clip: [bx, by, bx + S.FREE[name][2], by + S.FREE[name][3]], ...o }); }
  function banner() { // strip across the windscreen, read from the front: ink mountain with a red sun, the brush writing, the maker's name
    // The colour goes on round the two boxes, by so many pixels to the left, above, to the right and below. The strip reaches 3 pixels over its box, and from
    // far off or from the side the game takes one point out of 8 by 8 pixels: with the green of the sheet beside it, the strip got a light green rim.
    const PAD = { banner: [12, 12, 12, 8], bannerInside: [12, 8, 12, 12] };
    for (const box of ['banner', 'bannerInside']) { // the second is what the driver sees of it: the same, darker. From behind it reads backwards by itself
      const dim = c => box === 'banner' ? c : c.map(v => v * .34 + 6), [, , w, h] = S.FREE[box], at = (x, y) => { const f = inBox(box, w / 2 + x * S.BANNER_SCALE, h / 2 - y * S.BANNER_SCALE, S.BANNER_SCALE); return (r, c, o) => f(r, dim(c), o); };
      free(box, dim([240, 241, 243]), GLOSS.sticker, PAD[box]); const m = at(-.33, 0);
      m(K.outline([[-.1, -.03, 1], [-.055, -.008], [-.014, .036, 1], [.014, .036, 1], [.05, -.004], [.09, -.026, 1], [.02, -.02], [-.04, -.026]]), [120, 122, 130], { alpha: .35 }); // wash
      for (const [list, a] of [[[[-.016, .034, .01], [-.034, .012, .012], [-.066, -.012, .006], [-.1, -.028, 0]], .75], [[[-.004, .037, .016], [-.01, .016, .014], [-.028, -.008, .006], [-.04, -.024, 0]], .9], [[[.006, .037, .018], [.014, .014, .022], [.02, -.01, .016], [.016, -.034, 0]], 1], [[[.016, .035, .012], [.034, .014, .014], [.058, -.01, .01], [.088, -.027, 0]], 1], [[[-.02, .008, .004], [-.03, -.014, .005], [-.05, -.026, 0]], .5]]) m(K.same(K.blade(list, { step: .003 })), INK, { alpha: a });
      at(-.25, .001)(K.disc(.0255), RED); at(.02, .004)(K.brush(.425), INK); at(.377, 0)(K.logo(.236, .04), INK);
    }
  }
  return { over, base: { colour: LIME, gloss: GLOSS.paint } };
}
module.exports = { draw, fill, layer, LIME, GREEN, WHITE, INK, GLOSS };
