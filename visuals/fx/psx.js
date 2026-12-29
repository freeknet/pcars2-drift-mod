// Small editor for the game's particle texts (.psx, .edx). It changes numbers in the stock text and leaves everything else alone.
//   edit(buffer, t => t.set('LIFE', { Min: '6', Max: '9' }, 3).envelope('ColourFade', [[0, 1], [1, 0]]).scaler('Name', {...}))
// Every change must find its place, otherwise it throws: a silent miss would only show up in the game.
'use strict';
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Comments stay as they are: a commented <SYSTEM> must not count as one.
const hide = s => s.replace(/<!--[\s\S]*?-->/g, m => ' '.repeat(m.length));

class Text {
  constructor(s) { this.s = s; }
  tags(name, from = 0, to = this.s.length) { const h = hide(this.s), re = new RegExp(`<${esc(name)}(?=[\\s/>])[^>]*>`, 'g'), out = []; re.lastIndex = from; for (let m; (m = re.exec(h)) && m.index < to;) out.push([m.index, m.index + m[0].length]); return out; }
  write([a, b], attrs) {
    let tag = this.s.slice(a, b);
    for (const [k, v] of Object.entries(attrs)) {
      const re = new RegExp(`(\\s${esc(k)}\\s*=\\s*")[^"]*(")`);
      tag = re.test(tag) ? tag.replace(re, (m, x, y) => x + v + y) : tag.replace(/\s*(\/?>)$/, (m, end) => ` ${k}="${v}" ${end}`);
    }
    this.s = this.s.slice(0, a) + tag + this.s.slice(b); return this;
  }
  // nth: which of the tags of this name, counted from 0. In a .psx, LIFE 0 to 2 belong to the emitter and LIFE 3 or the one after PARTICLEPARAMS to the particle, so say within.
  set(name, attrs, nth = 0, within) {
    let from = 0, to = this.s.length;
    if (within) { const h = hide(this.s); from = h.search(new RegExp(`<${esc(within)}(?=[\\s>])`)); to = from < 0 ? -1 : h.indexOf(`</${within}>`, from); if (from < 0 || to < 0) throw new Error(`no block ${within}`); }
    const t = this.tags(name, from, to)[nth]; if (!t) throw new Error(`no ${name} number ${nth}${within ? ' in ' + within : ''}`);
    return this.write(t, attrs);
  }
  each(name, attrs) { const n = this.tags(name).length; if (!n) throw new Error('no ' + name); for (let i = 0; i < n; i++) this.set(name, attrs, i); return this; }
  // Whole block <TAG Name="x"> ... </TAG>, replaced or added before the end of the file.
  block(tag, name, text) {
    const h = hide(this.s), a = h.search(new RegExp(`<${tag}\\s+Name\\s*=\\s*"${esc(name)}"[^>]*>`)), b = a < 0 ? -1 : h.indexOf(`</${tag}>`, a);
    if (a >= 0 && b < 0) throw new Error(`${tag} ${name} has no end`);
    if (a < 0) { const e = this.s.lastIndexOf('</PARTICLESYSTEM>'); if (e < 0) throw new Error('no end of the system'); this.s = this.s.slice(0, e) + text + '\r\n' + this.s.slice(e); } else this.s = this.s.slice(0, a) + text + this.s.slice(b + tag.length + 3);
    return this;
  }
  // knots: [[time 0..1, value], ...]. One number, or four for a colour.
  envelope(name, knots) {
    const colour = Array.isArray(knots[0][1]); if (knots.some(([t], i) => t < 0 || t > 1 || i && t <= knots[i - 1][0])) throw new Error(name + ': times must grow from 0 to 1');
    return this.block('ENVELOPE', name, [`<ENVELOPE Name="${name}">`, `\t\t<TYPE Mode="${colour ? 'RGBA' : 'Monochrome'}"${colour ? ' Normalised="TRUE"' : ''} />`, ...knots.map(([t, v]) => `\t\t<KNOT Timestamp="${t}" Value="${[v].flat().join(' ')}" />`), '\t</ENVELOPE>'].join('\r\n'));
  }
  scaler(name, { input, cut = ['None', 'None'], from, to, a, b, child, combine }) {
    return this.block('PARAMSCALER', name, [`<PARAMSCALER Name="${name}">`, `\t\t<INPUT Factor="${input}" />`, `\t\t<CUTOFFS Start="${cut[0]}" End="${cut[1]}" />`, `\t\t<THRESHOLDS Start="${from}" End="${to}" />`, `\t\t<SCALE StartMul="${a}" EndMul="${b}" MulEnvelope="NULL" />`, ...(child ? [`\t\t<PARAMSCALER Child="${child}" />`] : []), ...(combine ? [`\t\t<COMBINE ThresholdsRequirement="${combine}"/>`] : []), '\t</PARAMSCALER>'].join('\r\n'));
  }
  replace(find, put) { if (this.s.split(find).length !== 2) throw new Error(`"${find.slice(0, 60)}" is there ${this.s.split(find).length - 1} times, not once`); this.s = this.s.split(find).join(put); return this; }
}
function missing(text) {
  const h = hide(text), have = k => new Set([...h.matchAll(new RegExp(`<${k}\\s+Name\\s*=\\s*"([^"]+)"`, 'g'))].map(m => m[1])), E = have('ENVELOPE'), S = have('PARAMSCALER');
  if (!/<PARTICLESYSTEM/.test(h)) return new Set();
  return new Set([...h.matchAll(/\s((?:Mul)?Envelope|ParamScalerA?|Child)="([^"]*)"/g)].filter(([, k, v]) => v && !/^null$/i.test(v) && !(/envelope/i.test(k) ? E : S).has(v)).map(([, k, v]) => `${k} "${v}"`));
}
function edit(buffer, change) {
  const t = new Text(buffer.toString('latin1')), was = t.s; change(t); if (t.s === was) throw new Error('nothing was changed');
  // Every scaler and envelope that is used must exist in the file. Some stock files miss one of their own, that is none of our business.
  const before = missing(was), lost = [...missing(t.s)].filter(x => !before.has(x)); if (lost.length) throw new Error('used but not there: ' + lost.join(', '));
  return Buffer.from(t.s, 'latin1');
}
module.exports = { edit, Text };
