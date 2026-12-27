const fs=require('fs'),K=process.argv[2];let s=fs.readFileSync(K+'/make-textures.js','utf8');const r=(a,b)=>{if(!s.includes(a))throw new Error('missing '+a);s=s.replace(a,b)};
r("GOLD.diff, 255, body * (1 + 0.05 * g + 0.02 * slow)","GOLD.diff, 255, 1 + 0.05 * g");r("body * (1 + 0.06 * g + 0.015 * slow)","body * (1 + 0.06 * g)");r("put('blurDiff', x, y, GOLD.diff, a, body * (1 + 0.03 * ring))","put('blurDiff', x, y, GOLD.diff, a, 1 + 0.03 * ring)");
r("diff: [47, 45, 43], spec: [166, 161, 154]","diff: [46, 45, 43], spec: [165, 163, 158]");r("spec: [216, 217, 219]","spec: [217, 217, 218]");
fs.writeFileSync(K+'/make-textures.js',s);
