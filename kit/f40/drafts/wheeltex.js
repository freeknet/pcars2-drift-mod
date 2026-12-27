const fs=require('fs'),path=require('path'),D='C:/Users/ADUPU/OneDrive/Desktop/Project CARS 2 Spirit of Le Mans/_DriftMod/';
const {open}=require(D+'tools/bff.js'),dds=require('../../mesh/dds.js');
const all=[0,1,2,3,4,5].flatMap(k=>JSON.parse(fs.readFileSync('census'+k+'.json')).out).filter(x=>!/_livery|_cockpit/i.test(x.a)&&x.shader==='wheels.fx'&&!/disc/i.test(x.f)&&!/disc/i.test(x.textures.diffuseTexture));
const [,,k,n]=process.argv.map(Number),cars=[...new Set(all.map(x=>x.a))].filter((_,i)=>i%n===k);
const med=a=>{a.sort((x,y)=>x-y);return a[a.length>>1]};
for(const c of cars){let p;try{p=open('Pakfiles/Vehicles/'+c+'.bff')}catch{continue}const get=t=>{const e=p.entries.find(e=>e.name.toLowerCase()===t.toLowerCase());return e&&dds(p.read(e),256)};const done=new Set();
 for(const m of all.filter(x=>x.a===c)){if(done.has(m.textures.diffuseTexture))continue;done.add(m.textures.diffuseTexture);let d,s;try{d=get(m.textures.diffuseTexture);s=get(m.textures.specularTexture)}catch(e){continue}if(!d||!s)continue;
  const gold=[],chrome=[];let used=0;for(let y=0;y<256;y+=1)for(let x=0;x<256;x+=1){const P=(t)=>{const q=4*(Math.floor(y*t.h/256)*t.w+Math.floor(x*t.w/256));return t.rgba.subarray(q,q+4)};const a=P(d),b=P(s);if(Math.max(b[0],b[1],b[2])<40)continue;used++;const mx=Math.max(b[0],b[1],b[2]),mn=Math.min(b[0],b[1],b[2]);
   if(b[0]>=b[1]&&b[1]>b[2]&&(mx-mn)/mx>.25&&(b[1]-mn)/(mx-mn)>.35&&(b[1]-mn)/(mx-mn)<.9&&mx>110)gold.push([...a,...b]);
   if(mn>200&&mx-mn<20&&Math.max(a[0],a[1],a[2])<170)chrome.push([...a,...b]);}
  const show=l=>l.length/used>.08?`${(100*l.length/used).toFixed(0)}% `+[0,1,2,3,4,5,6,7].map(i=>med(l.map(q=>q[i]))).join(',').replace(/^((?:\d+,){3})\d+,/,'d $1 s '):'';const g=show(gold),h=show(chrome);if(g||h)console.log(c,path.win32.basename(m.textures.diffuseTexture),d.fcc,s.fcc,d.w,'emap',m.params.globalEMapFactor,g&&'GOLD '+g,h&&'BRIGHT '+h);}p.close();}
