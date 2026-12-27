const fs=require('fs'),K=process.argv[2];let s=fs.readFileSync(K+'/make-textures.js','utf8');const r=(a,b)=>{if(!s.includes(a))throw new Error('missing '+a);s=s.replace(a,b)};
r("0.5 * streak(r, turn, 9, 1) + 0.32 * streak(r / 2.3, turn, 7, 2) + 0.22 * streak(r / 7, turn, 5, 3)","0.6 * streak(r / 1.2, turn, 11, 1) + 0.28 * streak(r / 2.7, turn, 9, 2) + 0.1 * streak(r / 8, turn, 5, 3)");
r("body * (1 + 0.10 * g + 0.03 * slow)","body * (1 + 0.05 * g + 0.02 * slow)");r("body * (1 + 0.075 * g + 0.02 * slow)","body * (1 + 0.06 * g + 0.015 * slow)");
fs.writeFileSync(K+'/make-textures.js',s);
s=fs.readFileSync(K+'/dds.js','utf8');
r("  let ends = [t1, t0].map(t => mean.map((v, k) => v + t * axis[k])), best = [9e9];\n","  let ends = [t1, t0].map(t => mean.map((v, k) => v + t * axis[k])), best = [9e9];\n  const shades = q => { const [a, b] = q.map(e => e.map((v, k) => v * 255 / S[k])); return [a, b, a.map((v, k) => (2 * v + b[k]) / 3), a.map((v, k) => (v + 2 * b[k]) / 3)]; };\n");
r("[a, b] = q.map(e => e.map((v, k) => v * 255 / S[k])), pal = [a, b, a.map((v, k) => (2 * v + b[k]) / 3), a.map((v, k) => (v + 2 * b[k]) / 3)];\n    let bits","pal = shades(q);\n    let bits");
r("if (err < best[0]) best = [err, pack(q[0]), pack(q[1]), bits];","if (err < best[0]) best = [err, q, bits];");
r("  out.writeUInt16LE(best[1], at); out.writeUInt16LE(best[2], at + 2); out.writeUInt32LE(best[3], at + 4);",`  // Rounding to 5 and 6 bits tints dark colours, so try each end one step up and down and keep what lies closer.
  const fit = q => { const pal = shades(q); let err = 0, bits = 0; for (let i = 0; i < 16; i++) { let m = 9e9, w = 0; for (let j = 0; j < 4; j++) { const e = (c[3 * i] - pal[j][0]) ** 2 + (c[3 * i + 1] - pal[j][1]) ** 2 + (c[3 * i + 2] - pal[j][2]) ** 2; if (e < m) { m = e; w = j; } } err += m; bits += w * 4 ** i; } return [err, q, bits]; };
  for (let k = 0; k < 6; k++) for (const d of [1, -1]) { const q = best[1].map(e => [...e]), e = q[k >> 1 & 1], j = k % 3; e[j] = clamp(e[j] + d, 0, S[j]); const f = fit(q); if (f[0] < best[0]) best = f; }
  out.writeUInt16LE(pack(best[1][0]), at); out.writeUInt16LE(pack(best[1][1]), at + 2); out.writeUInt32LE(best[2], at + 4);`);
r("e = q[k >> 1 & 1]","e = q[+(k > 2)]");
fs.writeFileSync(K+'/dds.js',s);
