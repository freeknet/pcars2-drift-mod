'use strict'; // The whole car as a list of parts for leak.js and pic.js: kit, stand-in body and wheels in their place. dir: another copy of kit/f40, to compare two states.
const D=require('path').join(__dirname,'../../..'),stance=require(D+'/kit/f40/stance.json');
exports.stance=stance;exports.load=(detail,{kit=true,stand=true,wheels=true,dir=D+'/kit/f40'}={})=>{const out=[];
 if(kit)for(const n of ['front','skirts','flares','rear','roof','wing'])for(const p of require(dir+`/parts/${n}.js`).build({stance,detail}))out.push({...p,src:'kit'});
 if(stand)for(const p of require(D+'/kit/f40/standin.js').build())out.push({...p,src:'stand'});
 if(wheels)for(const p of require(dir+'/parts/wheels.js').build({stance,detail})){const id=p.parent.slice(6),w=id[1]==='F'?stance.front:stance.rear;out.push({...p,src:'wheel',offset:[id[0]==='L'?w.centreX:-w.centreX,w.y,w.z]});}
 return out;};
