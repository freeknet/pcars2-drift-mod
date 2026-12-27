const fs=require('fs');const all=[0,1,2,3,4,5].flatMap(k=>JSON.parse(fs.readFileSync('census'+k+'.json')).out);
const main=all.filter(x=>!/_livery|_cockpit/i.test(x.a));const seen=new Set();
const w=main.filter(x=>/^wheels/i.test(x.shader));console.log('wheel materials',w.length);
const h={};for(const x of w){const k=x.shader+' '+JSON.stringify(x.params)+' '+x.flags.join('|');(h[k]??=[]).push(x.a+':'+x.f.replace(/.*\\/,''));}
for(const [k,v] of Object.entries(h).sort((a,b)=>b[1].length-a[1].length))console.log(v.length,k,'\n     ',v.slice(0,6).join(' '));
