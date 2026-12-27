// misc: every flat patch whose spec or diff is gold-ish, by hue bins, any size >= 0.008
const fs=require('fs'),D='C:/Users/ADUPU/OneDrive/Desktop/Project CARS 2 Spirit of Le Mans/_DriftMod/',dds=require('../../mesh/dds.js');
const T=D+'extracted/Ferrari_F40_LM/vehicles/textures/ferrari_f40lm_';const [d,s,n]=['misc_diff','misc_spec','misc_nmp8888'].map(k=>dds(fs.readFileSync(T+k+'.dds'),2048));
console.log('nmp header',fs.readFileSync(T+'misc_nmp8888.dds').toString('latin1',84,88),n.fcc,n.w);
const at=(t,u,v)=>{const q=4*(Math.floor(v*t.h)*t.w+Math.floor(u*t.w));return t.rgba.subarray(q,q+4)};
const stat=(t,u,v,sz)=>{const a=[0,0,0,0],lo=[255,255,255,255],hi=[0,0,0,0];let c=0;for(let j=-sz/2;j<=sz/2;j+=1/1024)for(let i=-sz/2;i<=sz/2;i+=1/1024){const p=at(t,u+i,v+j);c++;for(let k=0;k<4;k++){a[k]+=p[k];lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);}}return{a:a.map(x=>Math.round(x/c)),r:Math.max(...[0,1,2,3].map(k=>hi[k]-lo[k]))}};
console.log('champagne now',JSON.stringify([d,s,n].map(t=>stat(t,.4902,.7617,.028))));console.log('grey now',JSON.stringify([d,s,n].map(t=>stat(t,.5762,.3418,.018))));
const out=[];for(let v=.006;v<.994;v+=1/512)for(let u=.006;u<.994;u+=1/512){const sz=.0098,S=at(s,u,v),Q=at(d,u,v);const sat=(S[0]-S[2])/Math.max(1,S[0]);if(S[0]<120||sat<.2||S[1]<S[2]+8||(S[1]-S[2])/(S[0]-S[2])<.3||S[1]>S[0]||Q[0]<Q[2])continue;const a=stat(d,u,v,sz),b=stat(s,u,v,sz);if(a.r>34||b.r>40)continue;out.push({u:+u.toFixed(4),v:+v.toFixed(4),d:a.a,s:b.a,r:a.r+b.r});}
out.sort((a,b)=>a.r-b.r);const keep=[];for(const o of out)if(!keep.some(k=>Math.hypot(k.u-o.u,k.v-o.v)<.025))keep.push(o);for(const o of keep.slice(0,60))console.log(o.u,o.v,'diff',o.d.slice(0,3).join(','),'spec',o.s.join(','),'range',o.r,'nmp',stat(n,o.u,o.v,.0098).a.slice(0,2).join(','));
