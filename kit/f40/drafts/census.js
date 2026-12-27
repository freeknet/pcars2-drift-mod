// every .bmt in every archive: rebuild check, and a view of each
const fs=require('fs'),path=require('path'),D='C:/Users/ADUPU/OneDrive/Desktop/Project CARS 2 Spirit of Le Mans/_DriftMod/';
const {open,GAME}=require(D+'tools/bff.js'),B=require(D+'kit/f40/wheel-material/bmt.js');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):/\.bff$/i.test(e.name)?[path.join(d,e.name)]:[]);
const [,,k,n]=process.argv.map(Number),files=walk(path.join(GAME,'Pakfiles')).filter((_,i)=>i%n===k),out=[],r={archives:0,bmt:0,same:0,bad:[],unread:[]};
for(const f of files){let p;try{p=open(f)}catch(e){r.unread.push(path.basename(f)+' '+e.message.slice(0,40));continue}r.archives++;for(const e of p.entries){if(!/\.bmt$/i.test(e.name))continue;r.bmt++;let b;try{b=p.read(e);const m=B.parse(b);if(B.build(m).equals(b))r.same++;else r.bad.push(e.name+' differs');const v=B.view(m);if(/[\\/]vehicles[\\/]/i.test(f)||/vehicles/i.test(e.name))out.push({a:path.basename(f,'.bff'),f:e.name,...v})}catch(x){r.bad.push(path.basename(f)+' '+e.name+' '+x.message)}}p.close()}
fs.writeFileSync('census'+k+'.json',JSON.stringify({r,out}));console.log(k,r.archives,r.bmt,r.same,r.bad.length,r.bad.slice(0,8),r.unread);
