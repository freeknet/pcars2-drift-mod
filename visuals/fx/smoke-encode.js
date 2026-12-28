// Packs a big picture into DXT5 with all its smaller levels, on several processor cores at once. One core alone needs far longer for a 4096 sheet.
// The picture is cut into flat strips. Each strip makes its own levels with kit/f40/wheel-material/dds.js, and the levels are put together again.
'use strict';
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads'), os = require('node:os'), path = require('node:path');
const dds = require(path.join(__dirname, '..', '..', 'kit', 'f40', 'wheel-material', 'dds.js'));

if (!isMainThread && workerData?.smokeStrip) { // one strip in, its finished file out
  const { w, h, px } = workerData.smokeStrip; const b = dds.write({ w, h, px: Buffer.from(px) }, 'DXT5'); parentPort.postMessage(b);
}
async function encode(img, strips = 8) {
  const { w, h, px } = img, tall = h / strips; if (h % strips || Math.log2(tall) % 1) throw new Error('the strips must have a power of two as height');
  const parts = new Array(strips); let next = 0;
  await Promise.all(Array.from({ length: Math.max(2, os.cpus().length - 2) }, async () => { while (next < strips) { const i = next++; const part = new Uint8Array(px.subarray(i * tall * w * 4, (i + 1) * tall * w * 4)); parts[i] = await new Promise((ok, no) => { const t = new Worker(__filename, { workerData: { smokeStrip: { w, h: tall, px: part } } }); t.on('message', b => ok(Buffer.from(b))); t.on('error', no); }); } }));
  // Below a strip height of 4 pixels a block would reach over two strips, so the last few levels come from the whole picture.
  let small = img, levels = []; const whole = []; for (let l = 0; ; l++) { whole.push(small); if (small.w === 1 && small.h === 1) break; small = dds.half(small); }
  let at = 128; for (let l = 0; l < whole.length; l++) { const H = tall >> l, bytes = Math.max(1, (w >> l) + 3 >> 2) * Math.max(1, H + 3 >> 2) * 16; if (H < 4) { levels.push(dds.write(whole[l], 'DXT5').subarray(128)); break; } levels.push(...parts.map(p => p.subarray(at, at + bytes))); at += bytes; }
  const head = Buffer.from(dds.write({ w: 4, h: 4, px: Buffer.alloc(64) }, 'DXT5').subarray(0, 128)); head.writeUInt32LE(h, 12); head.writeUInt32LE(w, 16); head.writeUInt32LE(w * h, 20); head.writeUInt32LE(whole.length, 28);
  const out = Buffer.concat([head, ...levels]); if (out.length !== dds.length(out)) throw new Error('the texture has the wrong length'); return out;
}
module.exports = { encode };
