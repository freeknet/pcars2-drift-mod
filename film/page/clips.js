// Pictures of a clip by number, straight from the graphics card's own decoder (WebCodecs). film/render.js gives the list of
// pictures in the file (/index) and the bytes (/bytes), so the number of a picture is known for sure and nothing depends on a player's clock.
'use strict';
class Clip {
  static async open(src) { const r = await fetch('/index?src=' + encodeURIComponent(src)); if (r.status === 404) return null; const i = await r.json(); if (i.error) throw new Error(`${src}: ${i.error}`); return new Clip(src, i); }
  constructor(src, i) {
    Object.assign(this, { src, i, frames: i.order.length, got: new Map(), want: 0, fed: 0, data: new Map(), wake: [] });
    this.config = { codec: i.codec, codedWidth: i.w, codedHeight: i.h, description: Uint8Array.from(atob(i.head), c => c.charCodeAt(0)), hardwareAcceleration: 'prefer-hardware', ...(i.color ? { colorSpace: i.color } : {}) };
    this.pos = new Int32Array(i.order.length); i.order.forEach((shown, k) => this.pos[shown] = k); // place in the file of each picture
  }
  poke() { const w = this.wake; this.wake = []; w.forEach(f => f()); }
  reset(key) {
    this.done(); this.fed = key; this.ended = false;
    this.dec = new VideoDecoder({ output: f => { const n = f.timestamp; if (n < this.want) f.close(); else { this.got.get(n)?.close(); this.got.set(n, f); } this.poke(); }, error: e => { this.bad = e; this.poke(); } });
    this.dec.ondequeue = () => this.poke(); this.dec.configure(this.config);
  }
  done() { try { this.dec?.close(); } catch {} this.dec = null; for (const f of this.got.values()) f.close(); this.got.clear(); }
  // Bytes come in pieces of 32 pictures: one request for each picture would cost more than the decoding
  async bytes(k) { const b = k >> 5; if (!this.data.has(b)) { for (const old of this.data.keys()) if (old < b - 1 || old > b + 2) this.data.delete(old); this.data.set(b, (async () => { const { offs, sizes } = this.i, a = b << 5, z = Math.min(a + 32, offs.length); let lo = Infinity, hi = 0; for (let j = a; j < z; j++) { lo = Math.min(lo, offs[j]); hi = Math.max(hi, offs[j] + sizes[j]); }
      const r = await fetch(`/bytes?src=${encodeURIComponent(this.src)}&a=${lo}&b=${hi}`); if (!r.ok) throw new Error('cannot read ' + this.src); return { lo, buf: await r.arrayBuffer() }; })()); }
    const { lo, buf } = await this.data.get(b); return new Uint8Array(buf, this.i.offs[k] - lo, this.i.sizes[k]); }

  // The picture with this number. In order it is quick, a jump starts again at the key picture before it.
  async get(n) {
    n = Math.min(Math.max(n, 0), this.frames - 1); const { order, keys } = this.i, last = order.length; this.want = n;
    for (const [k, f] of this.got) if (k < n) { f.close(); this.got.delete(k); }
    if (this.got.has(n)) return this.got.get(n);
    let key = 0; for (const k of keys) if (order[k] <= n && k <= this.pos[n]) key = k; // a jump pays off only if it saves pictures
    if (!this.dec || this.dec.state !== 'configured' || this.ended || this.seen > n || key > this.fed) this.reset(key);
    this.seen = n;
    for (let idle = 0; !this.got.has(n);) {
      if (this.bad) throw new Error(`${this.src}: ${this.bad.message}`);
      // Some pictures ahead keep the decoder busy, too many would use up its few places for finished pictures
      if (this.fed < last && (this.fed <= this.pos[n] + 6 + idle) && this.dec.decodeQueueSize < 12) { const k = this.fed++, d = await this.bytes(k); this.dec.decode(new EncodedVideoChunk({ type: keys.includes(k) ? 'key' : 'delta', timestamp: order[k], duration: 1, data: d })); continue; }
      if (this.fed >= last && !this.ended) { this.ended = true; this.dec.flush().then(() => this.poke(), () => {}); }
      else if (this.dec.decodeQueueSize === 0 && this.fed < last) idle++; // it holds pictures back until it has seen more of them
      let timer; await Promise.race([new Promise(r => this.wake.push(r)), new Promise((r, no) => timer = setTimeout(() => this.fed < last ? r() : no(new Error(`${this.src}: picture ${n} does not come out of the decoder`)), this.fed < last ? 4 : 8000))]); clearTimeout(timer);
    }
    return this.got.get(n);
  }
}
