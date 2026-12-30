// Small prints for the cabin of the Boss 427: letters, figures and the horse on the steering wheel. They are flat shapes and no pictures, so
// they stay sharp right in front of the driver's eye and need no room on a paint sheet.
// Everything lies in a plane: x to the reader's right, y up, seen from +z. Nothing overlaps, so nothing can flicker.
'use strict';
const S = require('../delorean/textures/shapes');
const { Shape } = S;

// One letter is 4 wide and 6 high. Every stroke is a line of points, two figures each: across, then down. A star closes the line.
const GLYPHS = {
  0: '1030414536160501*', 1: '112026', 2: '011030414206 46', 3: '01103041423344453616 05|1333', 4: '300434*|3444|3436', 5: '40000333444536 1605', 6: '41301001051636454433 03', 7: '004016',
  8: '1030414233444536160504130201*|1333', 9: '05163645413010010213 43', A: '0602204246|0444', B: '00304142334445 3606*|0333', C: '4130100105163645', D: '003041453606*', E: '40000646|0333',
  F: '400006|0333', G: '41301001051636454323', H: '0006|4046|0343', I: '2026', K: '0006|401346|0313', L: '000646', M: '0600234046', N: '06004640', O: '1030414536160501*', P: '06003041423303', R: '06003041423303|2346',
  S: '41301001021333444536 1605', T: '0040|2026', U: '000516364540', V: '002640', W: '0016233640', X: '0046|4023|2306', Y: '002340|2326', '/': '4006', '-': '1333', ' ': ''
};
const read = text => text.split('|').filter(Boolean).map(s => { const closed = s.endsWith('*'), p = s.replace(/[ *]/g, '').match(/../g).map(q => [+q[0], 6 - q[1]]); return { p, closed }; });
const onLine = (q, a, b) => { const d = [b[0] - a[0], b[1] - a[1]], l = d[0] ** 2 + d[1] ** 2, t = S.clamp(((q[0] - a[0]) * d[0] + (q[1] - a[1]) * d[1]) / l, 0, 1); return Math.hypot(a[0] + d[0] * t - q[0], a[1] + d[1] * t - q[1]) < 1e-6; };

// A line with a width. Corners are cut at half their angle, so its pieces lie side by side. low, high: no corner sticks out beyond these heights.
function stroke(p, w, closed = false, low = -9, high = 9) {
  const n = p.length, dir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, s = new Shape();
  const edge = p.map((q, i) => {
    const a = closed || i ? dir(p[(i + n - 1) % n], q) : null, b = closed || i < n - 1 ? dir(q, p[(i + 1) % n]) : null, u = a || b, v = b || a;
    const m = [-u[1] - v[1], u[0] + v[0]], k = w / Math.max(.36, m[0] ** 2 + m[1] ** 2); return [k, -k].map(d => [q[0] + m[0] * d, S.clamp(q[1] + m[1] * d, low, high), 0]);
  });
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = edge[i], b = edge[(i + 1) % n]; s.quad(a[1], b[1], b[0], a[0]); }
  return s;
}
// A word, centred. weight: width of the strokes, as a part of the height. wide: stretches the letters.
function word(text, height, { weight = .15, wide = 1, gap = 1.5 } = {}) {
  const u = height / 6, w = 6 * weight, s = new Shape(), step = c => c === ' ' ? 2.4 : c === 'I' || c === '1' ? 3.2 : 4 + gap, all = [...text].reduce((a, c) => a + step(c), 0) - gap; let x = -all / 2;
  for (const c of text) {
    const lines = read(GLYPHS[c] ?? ''), shift = c === 'I' || c === '1' ? -1.2 : 0;
    for (const L of lines) {
      const p = L.p.map(q => q.slice());
      if (!L.closed) for (const [end, next] of [[0, 1], [p.length - 1, p.length - 2]]) { // an end that touches another stroke stops at its edge
        const q = L.p[end], hit = lines.some(M => M.p.some((a, i) => { const j = (i + 1) % M.p.length; return (M.closed || j) && !(M === L && (i === end || j === end)) && onLine(q, a, M.p[j]); }));
        if (hit) { const d = [L.p[next][0] - q[0], L.p[next][1] - q[1]], l = Math.hypot(...d); p[end] = [q[0] + d[0] / l * w * .68, q[1] + d[1] / l * w * .68]; }
      }
      s.add(stroke(p.map(([a, b]) => [(x + shift + a) * u * wide, (b - 3) * u]), w * u, L.closed, (-3 - w / 2) * u, (3 + w / 2) * u));
    }
    x += step(c);
  }
  return s;
}
// A flat area inside a line of points.
const area = outline => { const o = S.ccw(outline), s = new Shape(); for (const [a, b, c] of S.triangles(o)) s.tri([...o[a], 0], [...o[b], 0], [...o[c], 0]); return s; };
// Part of a ring, angles in degrees clockwise from the top, as on a dial.
function arc(r0, r1, from, to, n) { const at = (r, i) => { const a = (from + (to - from) * i / n) * S.RAD; return [r * Math.sin(a), r * Math.cos(a), 0]; }, s = new Shape(); for (let i = 0; i < n; i++) s.add(new Shape().quad(at(r0, i), at(r1, i), at(r1, i + 1), at(r0, i + 1)).facing([0, 0, 1])); return s; }
// A mark that points to the middle of a dial.
const tick = (angle, r0, r1, w) => { const c = Math.cos(angle * S.RAD), k = Math.sin(angle * S.RAD), at = (a, r) => [k * r + c * a, c * r - k * a, 0]; return new Shape().quad(at(-w / 2, r0), at(w / 2, r0), at(w / 2, r1), at(-w / 2, r1)); };

// A galloping horse, our own drawing, 100 wide, head to the reader's left.
const HORSE = [[-49, 7], [-50, 12], [-44, 18], [-39, 22], [-37, 28], [-33, 23], [-24, 22], [-13, 15], [0, 11], [13, 14], [20, 13], [27, 18], [36, 16], [43, 19], [50, 17], [44, 11], [36, 9], [28, 9], [24, 4], [26, -4], [35, -8], [45, -15], [49, -21], [44, -22], [34, -14], [23, -12], [26, -19], [35, -25], [38, -30], [32, -30], [21, -22], [13, -8], [3, -1], [-7, -2], [-13, -15], [-21, -20], [-26, -27], [-32, -26], [-30, -19], [-24, -14], [-18, -7], [-25, -5], [-32, -4], [-37, -8], [-39, -14], [-43, -12], [-42, -4], [-35, 1], [-27, 2], [-28, 10], [-36, 11], [-44, 5]];
const horse = width => area(S.curve(HORSE, 3, true).map(p => p.map(v => v * width / 100)));

module.exports = { word, stroke, area, arc, tick, horse, GLYPHS };
