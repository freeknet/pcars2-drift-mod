// Build and preview both cars without replacing the shared car list.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createBuilder, HUNG } = require('../delorean/build-body');
const { picture } = require('../delorean/studio');
const { MAKE, FILES } = require('../delorean/textures/make-textures');
const { turn, add } = require('../delorean/textures/shapes');
const { cell } = require('../delorean/textures/sheet');
const { dds, half } = require('../../tools/livery');
const { png } = require('../../tools/render');
const DDS = require('../f40/wheel-material/dds');
const { texture } = require('./paint');
const { wheels, textures } = require('./wheels');
const body = require('./body');
const root = path.resolve(__dirname, '../..');
const views = {
  front: [[4.7,1.35,-6.35],[0,.61,-.15],34],
  rear: [[-4.6,1.36,6.5],[0,.637,.04],34],
  side: [[10.8,.686,0],[0,.645,0],27.2],
  profile: [[-10.8,.686,0],[0,.645,0],27.2],
  nose: [[.27,1.12,-5.25],[0,.545,-1.91],43],
  deck: [[-1.03,2.2,4.4],[0,.77,1.65],53],
  cabin: [[.28,1.038,.13],[.09,.65,-.46],84],
  dash: [[-.35,1.036,.19],[.02,.71,-.56],82],
  wheel: [[2.19,.485,-1.62],[.80,.325,-1.255],49],
  seats: [[-.18,1.043,-.321],[0,.73,.323],103],
  upper: [[3.4,4.3,-4.05],[0,.72,0],51],
  face: [[0,.98,-8.2],[0,.60,-.3],19.5],
  back: [[0,1.45,8.6],[0,.62,.2],19.5],
  left: [[4.6,1.3,6.5],[0,.637,.04],34],
  lamp: [[1.55,1.0,-4.1],[.56,.50,-1.95],30],
  tail: [[1.15,.95,4.1],[.52,.56,2.1],30],
  art: [[4.6,1.0,-3.1],[.85,.58,-.1],36],
  door: [[-1.0,1.12,.22],[.42,.68,-.62],78],
  driver: [[1.22,1.13,.28],[.05,.66,-.62],78],
  bucket: [[1.3,1.12,-.62],[.30,.66,.24],62],
  menu: [[4.14,1.92,-6.3],[0,.64,0],39]
};

function car(name) {
  const supra = name === 'supra';
  const id = supra ? 'Drift_Supra' : 'Drift_Eclipse';
  const spec = require(path.join(root,'cars',id+'.json'));
  const prefix = id.toLowerCase()+'_';
  const folder = path.join(root,'build','street',name);
  const picturesDir = path.join(folder,'textures');
  const table = structuredClone(require('../delorean/materials.json'));
  table.liveries = [{name:supra?'Tidebreaker':'Static'}];
  table.farSpots.wheel = 'iron'; // both wheels are dark
  table.swaps = require('../rx7/materials.json').swaps.map((s,i)=>({...table.swaps[i],ours:s.ours}));
  delete table.textures.common_paint_fresnel;
  for(const [key,value] of Object.entries(table.textures)) table.textures[key]=value.replace('drift_delorean_',prefix);
  const stance = Object.fromEntries(Object.entries(spec.wheels).map(([end,w])=>[end,{...w,rimRadius:supra?.241:.229}]));
  const source=[{name:'body',...body(supra)},{name:'interior',...require(`./${name}/interior`)(supra)},{name:'wheels',...wheels(supra)}];
  const builder = createBuilder({prefix:prefix.toUpperCase(),table,stance,source,picturesDir,sky:true});
  return {supra,id,folder,prefix,picturesDir,builder,spec};
}

// The shared sheet of small parts. The green light of the Eclipse takes the mint of its paint.
function small(supra) {
  const images=MAKE.parts();
  if(!supra) {
    const [x,y,size]=cell('ledGreen');
    for(const [key,colour] of [['diff',[58,128,104]],['glow',[84,255,186]]]) {
      const {w,px}=images[key];
      for(let j=y;j<y+size;j++) for(let i=x;i<x+size;i++) for(let k=0;k<3;k++) px[4*(j*w+i)+k]=colour[k];
    }
  }
  return images;
}

function pictures(c) {
  const images = {paint:texture(c.supra),parts:small(c.supra),...textures(c.supra)};
  const save = (file,data)=>fs.writeFileSync(path.join(c.picturesDir,c.prefix+file+'.dds'),data);
  fs.mkdirSync(c.picturesDir,{recursive:true});
  const {diff,spec} = images.paint;
  save('paint',dds({...diff,d:diff.px},{mips:13}));
  save('paint_spec',dds(half({...spec,d:spec.px},false),{mips:12,dxt5:true,light:false}));
  for(const [sheet,files] of Object.entries(FILES)) {
    for(const [key,[suffix,format,from]] of Object.entries(files)) {
      save(sheet+'_'+suffix,DDS.write(images[sheet][key],format,{from}));
    }
  }
}

function preview(c,requested,detail,quick,out,only) {
  const parts = c.builder.pieces(c.builder.modules(false),detail).filter(p=>!p.blur&&(!only||only.split(',').includes(p.module))).map(p=>{
    const corner = p.parent.match(/^wheel_(..)/);
    if (p.node==='STEERINGWHEEL') {
      const lean = turn('x',HUNG.tilt);
      const transform=(points,f)=>{
        const out=[];
        for(let i=0;i<points.length;i+=3) out.push(...f(points.slice(i,i+3)));
        return out;
      };
      return {...p,positions:transform(p.positions,q=>add(lean(q),HUNG.at)),normals:transform(p.normals,lean)};
    }
    // A daylight view has no reversing or brake lights.
    const lamp = ['reverse','brake'].includes(p.lamp) ? 'none' : p.lamp;
    return {...p,lamp,clear:p.material==='glass',offset:corner?c.builder.centre(corner[1]):[0,0,0]};
  });
  const tex={paint:texture(c.supra),parts:small(c.supra),...textures(c.supra)};
  for(const [key,map] of Object.entries(tex)) {
    tex[key]=Object.fromEntries(Object.entries(map).map(([k,im])=>[k,{w:im.w,h:im.h,n:4,d:im.px}]));
  }
  for(const name of requested) {
    const [eye,target,angle] = views[name];
    const menu=name==='menu', width=menu?1200:quick?1000:1600, height=menu?750:quick?562:900;
    const im=picture(parts,tex,{eye,target,angle,menu,lit:!menu,width,height,quick,ss:quick?1:2});
    const dir=out||(menu?path.join(root,'cars',c.id):c.folder);
    fs.mkdirSync(dir,{recursive:true});
    const file=path.join(dir,name+'.png');
    fs.writeFileSync(file,png(im.w,im.h,im.rgb));
    console.log(c.id,name);
  }
}

if (require.main===module) {
  const args=process.argv.slice(2);
  const names = args.filter(s=>['supra','eclipse'].includes(s));
  const get = (key,otherwise)=>args.includes(key)?args[args.indexOf(key)+1]:otherwise;
  for(const name of names.length?names:['supra','eclipse']) {
    const c=car(name);
    if(args.includes('--view')) preview(c,get('--view','front').split(','),get('--detail','near'),args.includes('--quick'),get('--out'),get('--only'));
    else {
      if(!args.includes('--mesh-only')) pictures(c);
      c.builder.write(get('--out',path.dirname(path.resolve(root,c.spec.kit.parts))));
    }
  }
}
module.exports={car,preview,views};
