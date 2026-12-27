const fs=require('fs'),D='C:/Users/ADUPU/OneDrive/Desktop/Project CARS 2 Spirit of Le Mans/_DriftMod/',dds=require('../../mesh/dds.js'),{png}=require(D+'tools/render.js');
const T=D+'extracted/Ferrari_F40_LM/vehicles/textures/ferrari_f40lm_';const t=['misc_diff','misc_spec'].map(n=>dds(fs.readFileSync(T+n+'.dds'),2048));
// crop: lower part, enlarged, diff over spec
const [,,u0,v0,u1,v1,out]=process.argv,W=1000,H=Math.round(W*(v1-v0)/(u1-u0)),o=Buffer.alloc(W*H*2*3);t.forEach((s,n)=>{for(let y=0;y<H;y++)for(let x=0;x<W;x++){const X=Math.floor((+u0+(u1-u0)*x/W)*s.w),Y=Math.floor((+v0+(v1-v0)*y/H)*s.h),q=4*(Y*s.w+X);for(let k=0;k<3;k++)o[3*((y+n*H)*W+x)+k]=s.rgba[q+k];}});fs.writeFileSync(out,png(W,H*2,o));
