// Checks all pages of this repository: links between pages, headings, pictures, and file names in code quotes. Changes nothing.
//   node tools/check-links.js
'use strict';
const fs = require('fs'), path = require('path'), root = path.resolve(__dirname, '..');
const SKIP = /[\\/](extracted|build|backup|runs|node_modules|\.git|vehicles)([\\/]|$)/i, md = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (SKIP.test(p.slice(root.length))) continue; if (e.isDirectory()) walk(p); else if (/\.md$/i.test(e.name)) md.push(p); } })(root);
const slug = t => t.trim().toLowerCase().replace(/<[^>]*>/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '').replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
const strip = s => s.replace(/^```[\s\S]*?^```/gm, m => m.replace(/[^\n]/g, ''));
const anchors = f => { const seen = {}, out = new Set(); for (const l of strip(fs.readFileSync(f, 'utf8')).split('\n')) { const m = /^#{1,6}\s+(.*?)\s*#*$/.exec(l); if (!m) continue; let s = slug(m[1]); if (s in seen) s += '-' + ++seen[s]; else seen[s] = 0; out.add(s); } return out; };
let bad = 0, n = 0; const say = (f, line, t) => { bad++; console.log(`${path.relative(root, f)}:${line}  ${t}`); };
for (const f of md) {
  const text = strip(fs.readFileSync(f, 'utf8'));
  text.split('\n').forEach((l, i) => {
    const plain = l.replace(/`[^`]*`/g, m => ' '.repeat(m.length)), links = [...plain.matchAll(/\]\(([^)\s]+)\)/g), ...plain.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1]);
    for (const u of links) { if (/^(https?:|mailto:)/.test(u)) continue; n++; const [p, a] = u.split('#'), t = p ? path.resolve(path.dirname(f), decodeURIComponent(p)) : f;
      if (!fs.existsSync(t)) { say(f, i + 1, 'missing ' + u); continue; } if (a && /\.md$/i.test(t) && !anchors(t).has(a)) say(f, i + 1, 'no heading for ' + u); }
    // file names in code quotes
    for (const m of l.matchAll(/`([^`]+)`/g)) for (const w of m[1].split(/\s+/)) { const c = w.replace(/^\.\\/, '').replace(/\\/g, '/').replace(/[,;:]$/, ''); if (!/^(tools|docs|kit|cars|maps|tracks|visuals)\/[\w./-]+\.(js|md|json|png|svg|ps1|html)$/.test(c)) continue; n++;
      const t = [root, path.dirname(f), path.join(root, 'kit/f40'), path.join(root, 'kit/rx7')].some(b => fs.existsSync(path.join(b, c))); if (!t) say(f, i + 1, 'no file ' + c); }
  });
}
process.exitCode = bad ? 1 : 0; console.log(`${md.length} pages, ${n} links and file names, ${bad} problems`);
