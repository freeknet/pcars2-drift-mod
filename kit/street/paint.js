// Draw the paint sheet of both cars: the two side views in metres, the bonnet and the cells
// with logos. Lettering reads the right way round on both sides.
'use strict';
const { text } = require('../../tools/menu-assets');
const { Shape, clamp, range, sub, cross } = require('../delorean/textures/shapes');
const { TIDE, STATIC, GAPS, tide, crest, signal, bars, field:signalField } = require('./designs');
const N = 4096;
const sideUV = ([x,y,z]) => [(2048+Math.sign(x)*z*800)/N,((x>0?940:1930)-y*800)/N];
const hoodUV = ([x,,z]) => [(860+x*1100)/N,(2420+(-z-.69)*1020)/N];
const labels = { apr:[2072,2240,470,152], robo:[2072,2450,538,156], plate:[2072,2710,640,300],
  banner:[2072,3160,1920,205],
  emblem:[3334,2243,470,402], rear:[2750,2660,1260,210], wing:[2870,2900,1020,158],
  roof:[2100,3620,1800,376], twelve:[2750,2240,560,190], second:[2750,2440,560,100], third:[2750,2550,560,100], caliper:[24,1966,704,240], block:[744,1966,64,64], steel:[824,1966,64,64] };
// Plain names for two cells: the short dark word plate and the wide word on the nose. The old names stay for the parts that use them.
labels.word=labels.apr; labels.nose=labels.robo;
const own = supra => require(supra ? './supra/decals' : './eclipse/decals');
function cell([x,y,w,h],s,t) {
  return [(x+3+clamp(s,0,1)*(w-6))/N,(y+3+clamp(t,0,1)*(h-6))/N];
}
const decal = (name,s,t) => cell(labels[name],s,t);
const inside = (supra,name,s,t) => cell(own(supra).cells[name],s,t);
const HOOD = [65,2350,1670,3940]; // the carbon bonnet of the Eclipse
const CLOTH = supra => supra ? [2072,3120,4088,3600] : [80,3110,1660,3930]; // woven field for all other carbon parts
// The cloth under Tidebreaker's roof lies on a place of the sheet that no part of the body reads, above the doors. It is one half from the middle to the edge: z from -.05 to .83 runs to the right, x from 0 to .52 down.
const LINER = { box:[2786,802,780,340], z:[-.05,.88], x:.52 };
const liner = {
  at: (x,z) => cell(LINER.box,(z-LINER.z[0])/LINER.z[1],x/LINER.x),
  plain: [(LINER.box[0]+14)/N,(LINER.box[1]+326)/N] // a corner without weave, for all cloth that has no picture
};
function roofCloth(im,shine) {
  const [x0,y0,w,h]=LINER.box, put=(x,y,c)=>{ const o=4*(y*im.w+x); for(let i=0;i<3;i++) im.d[o+i]=c[i]; };
  for(let y=y0;y<y0+h;y++) for(let x=x0;x<x0+w;x++) { // a coarse weave in petrol grey, every thread four pixels wide, some lighter
    const i=(x-x0)>>2, j=(y-y0)>>2, over=(i+j)%2, k=grains[((over?j:i)*37+(over?0:211))&262143], edge=((over?y-y0:x-x0)&3)===0?-9:0, v=(over?14:0)+edge+(k>.86?12:k<.12?-7:0);
    put(x,y,[64+v,74+v,79+v]);
  }
  for(let y=y0+h-28;y<y0+h;y++) for(let x=x0;x<x0+28;x++) put(x,y,[70,80,85]);
  // Sewn seams: a dark fold between two rows of copper thread. One along the car, one across behind the hoop.
  const X=z=>x0+3+(z-LINER.z[0])/LINER.z[1]*(w-6), Y=x=>y0+3+x/LINER.x*(h-6), row=Math.round(Y(.25)), col=Math.round(X(.720)), cross=Math.round(X(.300));
  const line=(along,at,from,to)=>{ for(let a=from;a<to;a++) for(let d=-7;d<=7;d++) {
    const e=Math.abs(d), c=e<2?[24,28,31]:e>=5&&e<=6&&a%11<7?[196,98,42]:null;
    if(c) along?put(a,at+d,c):put(at+d,a,c);
  } };
  line(true,row,x0,x0+w); line(false,col,y0,y0+h); line(false,cross,y0,row-7);
  for(let y=y0;y<y0+h;y++) shine.d.fill(Buffer.from([32,33,34,40]),4*(y*N+x0),4*(y*N+x0+w));
}
const HEAT = [1700,2400,2040,3000]; // steel that has been hot: from the cold end (top) to the mouth of the pipe
// Woven carbon for any part. Every triangle takes its own piece of the woven field. The pattern repeats
// after 16 pixels and is only moved by whole repeats, so it runs on from triangle to triangle without a seam.
const REPEAT=16, SCALE=1100;
function woven(shape,supra) {
  const [x0,y0,x1,y1]=CLOTH(supra), out=new Shape();
  const fit=(list,lo,hi)=>{
    const a=Math.min(...list), b=Math.max(...list), want=(lo+hi-a-b)/2;
    for(const step of [Math.floor((hi-lo)/2/REPEAT)*REPEAT,REPEAT]) {
      const move=Math.round(want/step)*step;
      if(a+move>=lo+6&&b+move<=hi-6) return list.map(v=>v+move);
    }
    return null;
  };
  out.t=new Shape().add(shape).t.map(t=>{
    const p=t.slice(0,3), n=cross(sub(p[1],p[0]),sub(p[2],p[0])).map(Math.abs), k=n.indexOf(Math.max(...n));
    let u=p.map(q=>(k===0?q[2]:q[0])*SCALE), v=p.map(q=>(k===1?q[2]:q[1])*SCALE);
    // The twill looks the same with both directions swapped, so a long piece may lie either way.
    let s=fit(u,x0,x1), r=fit(v,y0,y1);
    if(!s||!r) { s=fit(v,x0,x1); r=fit(u,y0,y1); }
    if(!s||!r) { // larger than the field: a coarser weave
      const small=.9*Math.min((x1-x0)/(Math.max(...u)-Math.min(...u)),(y1-y0)/(Math.max(...v)-Math.min(...v)),1);
      s=fit(u.map(q=>q*small),x0,x1); r=fit(v.map(q=>q*small),y0,y1);
    }
    return [...p,...s.map((q,i)=>[q/N,r[i]/N])];
  });
  return out;
}
// d: metres in front of the mouth of the pipe (0) back to .16.
const heat = (s,d) => [(HEAT[0]+20+clamp(s,0,1)*(HEAT[2]-HEAT[0]-40))/N,(HEAT[3]-12-clamp(d/.16,0,1)*(HEAT[3]-HEAT[1]-24))/N];
const ink=[21,22,27];
// Colour and sharpness of the reflection: lacquer, matt film, chrome film, and the wing's own metal and plates.
const GLOSS=[62,63,66,196], SATIN=[44,45,48,110], CHROME=[98,97,102,186];
const METAL=[[133,134,132],[168,170,174,146]], CREAM=[[206,192,158],[50,48,44,225]], BLACK=[[8,8,9],[58,58,62,235]];
const blank=()=>({w:N,h:N,d:Buffer.alloc(N*N*4)});

// ---- Filled outlines with smooth edges ----
// "x,y x,y! ..." : a closed outline through these points, "!" is a sharp corner, "/" starts the next outline.
const read = s => (Array.isArray(s)?s:s.trim().split(/\s+/).map(t=>[...t.replace('!','').split(',').map(Number),t.endsWith('!')]));
const outlines = s => s.split('/').map(read);
// Speed of a parabola through three neighbours. It keeps the curve calm where the points lie at
// uneven distances. A side much longer than the next one is meant as a straight line that runs into a bend.
function curve(points,to,closed=true) {
  const p=points.map(q=>[...to(q[0],q[1]),q[2]]), n=p.length, out=[];
  const gap=i=>Math.hypot(p[(i+1)%n][0]-p[i][0],p[(i+1)%n][1]-p[i][1])||1e-6;
  const hard=i=>p[i][2]||(!closed&&(i===0||i===n-1));
  const speed=(i,k)=>{
    const a=(i+n-1)%n,b=(i+1)%n,d=gap(a),e=gap(i);
    if(d>3*e||e>3*d) return d>e?(p[i][k]-p[a][k])/d:(p[b][k]-p[i][k])/e;
    return ((p[i][k]-p[a][k])/d*e+(p[b][k]-p[i][k])/e*d)/(d+e);
  };
  for(let i=0;i<(closed?n:n-1);i++) {
    const j=(i+1)%n,L=gap(i),steps=hard(i)&&hard(j)?1:Math.min(14,Math.max(2,Math.ceil(L/3)));
    const v=[0,1].map(k=>{
      const run=(p[j][k]-p[i][k])/L;
      const a=hard(i)?null:speed(i,k), b=hard(j)?null:speed(j,k);
      return [a??(b===null?run:(3*run-b)/2), b??(a===null?run:(3*run-a)/2)];
    });
    for(let s=0;s<steps;s++) {
      const t=s/steps,u=1-t;
      out.push([0,1].map(k=>u*u*(1+2*t)*p[i][k]+t*t*(3-2*t)*p[j][k]+L*(t*u*u*v[k][0]-t*t*u*v[k][1])));
    }
  }
  if(!closed) out.push(p[n-1].slice(0,2));
  return out;
}
// For outlines measured point by point: a straight line stays straight and only
// the corners between two pieces are eased, so nothing swings beyond the points.
function soften(points,to) {
  const p=points.map(q=>[...to(q[0],q[1]),q[2]]), n=p.length;
  return p.flatMap((q,i)=>{
    if(q[2]) return [q.slice(0,2)];
    const cut=r=>{
      const L=Math.hypot(r[0]-q[0],r[1]-q[1]),k=Math.min(.5,(r[2]?16:9)/L);
      return [q[0]+(r[0]-q[0])*k,q[1]+(r[1]-q[1])*k];
    };
    const a=cut(p[(i+n-1)%n]),b=cut(p[(i+1)%n]);
    return [0,.25,.5,.75,1].map(t=>[0,1].map(k=>(1-t)**2*a[k]+2*t*(1-t)*q[k]+t*t*b[k]));
  });
}
const area = p => p.reduce((s,[x,y],i)=>s+x*p[(i+1)%p.length][1]-y*p[(i+1)%p.length][0],0);
const turned = (p,hole) => (area(p)>0)===hole ? p.slice().reverse() : p;
const within = ([x,y],p) => p.reduce((c,[a,b],i)=>{
  const [d,e]=p[(i+1)%p.length];
  return (b>y)!==(e>y)&&x<a+(y-b)*(d-a)/(e-b)?!c:c;
},false);
// An outline inside another one cuts a hole into it.
const nested = list => list.map((p,i)=>turned(p,list.filter((q,j)=>j!==i&&within(p[0],q)).length%2===1));
// Exact share of every pixel that the outlines cover. Outlines run one way
// round and holes the other way, so pieces of a letter may overlap.
function paint(im,list,colour,strength=1) {
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(const p of list) for(const [x,y] of p) { x0=Math.min(x0,x); x1=Math.max(x1,x); y0=Math.min(y0,y); y1=Math.max(y1,y); }
  x0=Math.max(0,Math.floor(x0)); y0=Math.max(0,Math.floor(y0)); x1=Math.min(im.w,Math.ceil(x1)); y1=Math.min(im.h,Math.ceil(y1));
  const w=x1-x0,h=y1-y0;
  if(!(w>0&&h>0)) return;
  const cover=new Float32Array((w+2)*h);
  for(const p of list) for(let i=0;i<p.length;i++) {
    let [ax,ay]=p[i],[bx,by]=p[(i+1)%p.length];
    if(ay===by) continue;
    const way=ay<by?1:-1;
    if(way<0) [ax,ay,bx,by]=[bx,by,ax,ay];
    const step=(bx-ax)/(by-ay),from=Math.max(ay,y0),to=Math.min(by,y1);
    for(let row=Math.floor(from);row<to;row++) {
      const t=Math.max(from,row),b=Math.min(to,row+1),d=(b-t)*way;
      if(b<=t) continue;
      let l=ax+(t-ay)*step-x0,r=ax+(b-ay)*step-x0;
      if(l>r) [l,r]=[r,l];
      l=clamp(l,0,w); r=clamp(r,0,w);
      const o=(row-y0)*(w+2),c=Math.floor(l),e=Math.floor(r);
      if(c===e) { const m=(l+r)/2-c; cover[o+c]+=d*(1-m); cover[o+c+1]+=d*m; continue; }
      const k=d/(r-l);
      let before=0;
      for(let x=c;x<=e;x++) { // what lies right of the edge, column by column
        const u=Math.max(l,x),q=Math.min(r,x+1);
        const now=k*(Math.max(0,x-l)+(q-u)*(x+1-(u+q)/2));
        cover[o+x]+=now-before;
        before=now;
      }
      cover[o+e+1]+=d-before;
    }
  }
  const varied=typeof colour==='function';
  for(let y=0;y<h;y++) {
    let sum=0,o=4*((y+y0)*im.w+x0);
    for(let x=0;x<w;x++,o+=4) {
      sum+=cover[y*(w+2)+x];
      const a=Math.min(1,Math.abs(sum))*strength;
      if(a<.004) continue;
      const c=varied?colour(x+x0+.5,y+y0+.5):colour;
      for(let i=0;i<3;i++) im.d[o+i]=im.d[o+i]*(1-a)+c[i]*a+.5;
    }
  }
}
const fill = (im,points,colour) => paint(im,nested(typeof points[0][0]==='number'?[points]:points),colour);

// ---- Letters ----
// Every letter is a middle line in a box from 0,0 (bottom left) to 1,1. A flat
// pen of any width and height follows it, so one set gives thin, bold and wide
// styles. $ is an S for heavy letters. "o" rounds a corner, "@" closes the line, "|" lifts the pen, "#" cuts
// the ends straight at the sides. The number is the width of the letter.
const CAPS = {
  A:[.86,'0,0 .5,1 1,0|.2,.27 .8,.27'], B:[.76,'@0,0 1,0o 1,.53o 0,.53|@0,.53 .95,.53o .95,1o 0,1'],
  C:[.78,'1,.72 1,1o 0,1o 0,0o 1,0o 1,.28'], D:[.8,'@0,0 1,0o 1,1o 0,1'],
  E:[.68,'1,1 0,1 0,0 1,0|0,.52 .9,.52'], F:[.64,'1,1 0,1 0,0|0,.5 .88,.5'],
  G:[.82,'1,.74 1,1o 0,1o 0,0o 1,0o 1,.46 .56,.46'], H:[.8,'0,0 0,1|1,0 1,1|0,.52 1,.52'],
  I:[0,'.5,0 .5,1'], J:[.64,'1,1 1,0o 0,0o 0,.32'], K:[.82,'0,0 0,1|1,1 .08,.36|.34,.58 1,0'],
  L:[.64,'0,1 0,0 1,0'], M:[.98,'0,0 0,1 .5,.1 1,1 1,0'], N:[.8,'0,0 0,1 1,0 1,1'],
  O:[.82,'@0,0o 1,0o 1,1o 0,1o'], P:[.74,'0,0 0,1 1,1o 1,.42o 0,.42'],
  Q:[.82,'@0,0o 1,0o 1,1o 0,1o|.6,.28 1.02,-.03'], R:[.78,'0,0 0,1 .96,1o .96,.46o 0,.46|.5,.46 1,0'],
  $:[.74,'1,1 0,1o 0,.52o 1,.52o 1,0o 0,0'], S:[.74,'1,.76 1,1o 0,1o 0,.52o 1,.52o 1,0o 0,0o 0,.24'], T:[.72,'.5,0 .5,1|0,1 1,1'],
  U:[.8,'0,1 0,0o 1,0o 1,1'], Є:[.62,'1,1 0,1o 0,0o 1,0|0,.5 .9,.5'], Э:[.62,'0,1 1,1o 1,0o 0,0|1,.5 .1,.5'], V:[.84,'0,1 .5,0 1,1'], W:[1.18,'0,1 .26,0 .5,.88 .74,0 1,1'],
  X:[.84,'0,0 1,1|0,1 1,0'], Y:[.82,'0,1 .5,.4 1,1|.5,0 .5,.46'], Z:[.72,'#0,1 1,1 0,0 1,0'],
  0:[.76,'@0,0o 1,0o 1,1o 0,1o'], 1:[.4,'0,.78 .55,1 .55,0'], 2:[.74,'0,.74 0,1o 1,1o 1,.54o 0,.4o 0,0 1,0'],
  3:[.74,'0,.8 0,1o 1,1o 1,.53o .35,.53|.35,.53 1,.53o 1,0o 0,0o 0,.2'], 4:[.8,'.72,0 .72,1 0,.28 1,.28'],
  5:[.74,'1,1 0,1 0,.56 1,.56o 1,0o 0,0o 0,.22'], 6:[.74,'1,.80 1,1o 0,1o 0,0o 1,0o 1,.55o 0,.55'], 7:[.7,'#0,1 1,1 .36,0'],
  8:[.76,'@0,.53o 1,.53o 1,1o 0,1o|@0,0o 1,0o 1,.53o 0,.53o'], 9:[.74,'0,.20 0,0o 1,0o 1,1o 0,1o 0,.45o 1,.45'], '/':[.46,'0,0 1,1'],
  ':':[0,'.5,.16 .5,.17|.5,.7 .5,.71'], '.':[0,'.5,0 .5,.01'], '-':[.4,'0,.45 1,.45'], '&':[.8,'1,0 .1,.8o .4,1o .7,.8o 0,.4o 0,0o .8,0o 1,.4']
};
// Small letters live in the lower part of the box, A stands for the top of a tall one.
const SMALL = {
  a:[.8,'0,.8 0,1o 1,1o 1,0|1,.56 0,.56o 0,0o 1,0'], b:[.86,'@0,0o 1,0o 1,1o 0,1o|0,0 0,A'],
  c:[.8,'1,.72 1,1o 0,1o 0,0o 1,0o 1,.28'], d:[.86,'@1,0o 0,0o 0,1o 1,1o|1,0 1,A'],
  e:[.84,'0,.5 1,.5 1,1o 0,1o 0,0o 1,0o 1,.26'], g:[.84,'@1,0o 0,0o 0,1o 1,1o|1,1 1,-.42o 0,-.42o 0,-.3'],
  h:[.8,'0,0 0,A|0,.6 0,1o 1,1o 1,0'], i:[0,'.5,0 .5,1|.5,A .5,B'], k:[.82,'0,0 0,A|1,1 .1,.4|.36,.6 1,0'],
  l:[0,'.5,0 .5,A'], m:[1.24,'0,0 0,1|0,.6 0,1o .5,1o .5,0|.5,.6 .5,1o 1,1o 1,0'], n:[.8,'0,0 0,1|0,.6 0,1o 1,1o 1,0'],
  o:[.86,'@0,0o 1,0o 1,1o 0,1o'], p:[.86,'@0,0o 1,0o 1,1o 0,1o|0,1 0,-.42'], q:[.84,'@1,0o 0,0o 0,1o 1,1o|1,1 1,-.42'],
  r:[.56,'0,0 0,1|0,.45 0,1o 1,1'], s:[.76,'1,.78 1,1o 0,1o 0,.52o 1,.52o 1,0o 0,0o 0,.22'],
  t:[.5,'.25,A .25,0o 1,0|0,1 1,1'], u:[.8,'0,1 0,0o 1,0|1,0 1,1'], v:[.8,'0,1 .5,0 1,1'], x:[.8,'0,0 1,1|0,1 1,0'],
  y:[.8,'0,1 .52,0|1,1 .3,-.42'], w:[1.1,'0,1 .26,0 .5,.88 .74,0 1,1'], z:[.7,'#0,1 1,1 0,0 1,0'], f:[.5,'.3,0 .3,A 1,A|0,1 .9,1']
};
// One pen line as an outline. a and b are half the width and height of the pen.
function pen(points,closed,a,b,cut) {
  const p=points.filter((q,i)=>!i||Math.hypot(q[0]-points[i-1][0],q[1]-points[i-1][1])>1e-6), n=p.length;
  if(closed&&Math.hypot(p[0][0]-p[n-1][0],p[0][1]-p[n-1][1])<1e-6) return pen(p.slice(0,-1),true,a,b,cut);
  const dir=(q,r)=>{const l=Math.hypot(r[0]-q[0],r[1]-q[1]);return [(r[0]-q[0])/l,(r[1]-q[1])/l];};
  const d=p.map((q,i)=>i<n-1?dir(q,p[i+1]):closed?dir(q,p[0]):null);
  if(!closed) {
    d[n-1]=d[n-2];
    for(const [i,way] of [[0,-1],[n-1,1]]) { // square ends, a slanted line is cut level later
      const [x,y]=d[i],slope=Math.min(Math.abs(x),Math.abs(y))>.05;
      const reach=slope?(p[i][2]?4*(a+b):0):Math.hypot(a*x,b*y);
      p[i]=[p[i][0]+way*x*reach,p[i][1]+way*y*reach];
    }
  }
  const side=s=>p.map((q,i)=>{
    const u=closed?d[(i+n-1)%n]:i?d[i-1]:d[0],v=d[i];
    const off=([x,y])=>[s*a*a*-y/Math.hypot(a*y,b*x),s*b*b*x/Math.hypot(a*y,b*x)];
    const m=off(u),k=off(v),turn=u[0]*v[1]-u[1]*v[0];
    if(Math.abs(turn)<.02) return [q[0]+(m[0]+k[0])/2,q[1]+(m[1]+k[1])/2];
    const t=((k[0]-m[0])*v[1]-(k[1]-m[1])*v[0])/turn;
    return [q[0]+m[0]+u[0]*t,q[1]+m[1]+u[1]*t];
  });
  const list=closed?[turned(side(1),false),turned(side(-1),true)]:[turned([...side(1),...side(-1).reverse()],false)];
  if(closed&&Math.abs(area(list[0]))<Math.abs(area(list[1]))) list.reverse().forEach((q,i)=>{list[i]=turned(q,i===1);});
  return cut?list.map(q=>clip(q,cut)):list;
}
function clip(p,[x0,y0,x1,y1]) {
  for(const [k,limit,s] of [[0,x0,1],[0,x1,-1],[1,y0,1],[1,y1,-1]]) {
    if(!Number.isFinite(limit)) continue;
    p=p.flatMap((q,i)=>{
      const r=p[(i+1)%p.length],u=(q[k]-limit)*s,v=(r[k]-limit)*s,out=u>=0?[q]:[];
      if((u>=0)!==(v>=0)) out.push(q.map((c,j)=>c+(r[j]-c)*u/(u-v)));
      return out;
    });
  }
  return p;
}
const lettersOf = new Map();
function letter(c,{ w=.2,h=.2,round=1,wide=1,small=.74 }) {
  const key=[c,w,h,round,wide,small].join();
  if(lettersOf.has(key)) return lettersOf.get(key);
  const low=SMALL[c],[width,lines]=low||CAPS[c.toUpperCase()]||CAPS['-'];
  const W=width?Math.max(width*wide,w*1.5):w, H=low?small:1, tall=(1-h)/(H-h);
  const at=(x,y)=>[w/2+x*(W-w),h/2+y*(H-h)];
  const out=[];
  for(let line of lines.split('|')) {
    const closed=line[0]==='@',square=line[0]==='#';
    if(closed||square) line=line.slice(1);
    const raw=line.split(' ').map(t=>{
      const [x,y]=t.replace('o','').split(',');
      const v=y==='A'?tall:y==='B'?tall-.02:+y;
      return {at:at(+x,v),soft:t.endsWith('o'),flat:v===0||v===1||y==='A'};
    });
    const path=[],n=raw.length;
    raw.forEach((q,i)=>{
      if(!q.soft) { path.push([...q.at,q.flat]); return; }
      const arm=r=>{ // how far the arc reaches towards the neighbour
        const L=Math.hypot(r.at[0]-q.at[0],r.at[1]-q.at[1]);
        const k=round*(r.soft?.5:L<.36*H?1:.72);
        return [0,1].map(j=>(r.at[j]-q.at[j])*k);
      };
      const u=arm(raw[(i+n-1)%n]),v=arm(raw[(i+1)%n]);
      for(let s=0;s<=10;s++) {
        const t=s*Math.PI/20,a=1-Math.sin(t),b=1-Math.cos(t);
        path.push([0,1].map(j=>q.at[j]+u[j]*a+v[j]*b));
      }
    });
    const ys=raw.map(q=>q.at[1]);
    out.push(...pen(path,closed,w/2,h/2,[square?0:-Infinity,Math.min(...ys)-h/2,square?W:Infinity,Math.max(...ys)+h/2]));
  }
  const made={out,W};
  lettersOf.set(key,made);
  return made;
}
// Lay out a line of text: outlines with the baseline at y 0 and capitals 1 high.
const CLOSE = { AV:.12,AT:.1,TA:.1,VA:.12,AY:.12,YA:.12,LT:.1,LY:.12,TO:.03,YO:.05,OY:.05,To:.12,AW:.1,WA:.1,PA:.08,FA:.08,RT:.03,DY:.05,BY:.04 };
function typeset(words,style={}) {
  const { gap=.1,space=.34,slant=0 }=style;
  let x=0;
  const list=[];
  [...words].forEach((c,i)=>{
    if(c===' ') { x+=space; return; }
    const { out,W }=letter(c,style);
    x-=(CLOSE[words[i-1]+c]||0)*(style.wide||1);
    const left=x;
    for(const p of out) list.push(p.map(([a,b])=>[a+left+b*slant,b]));
    x+=W+gap;
  });
  return { list,width:x-gap };
}

// Set words into a box. The letters grow wider or narrower, their lines keep their weight.
function words(string,[x0,top,x1,foot],style) {
  const high=foot-top, want=(x1-x0)/high-(style.slant||0);
  const one=typeset(string,style).width, two=typeset(string,{ ...style,wide:1.5 }).width;
  const { list,width }=typeset(string,{ ...style,wide:Math.max(.4,two>one?1+.5*(want-one)/(two-one):1) });
  const across=(x1-x0)/(width+(style.slant||0));
  return list.map(p=>p.map(([x,y])=>[x0+x*across,foot-y*high]));
}
// Words along an arch: { z, y, f, b, c } is an opening, its middle and the way to the edge ahead, behind and above. The foot of the
// letters stands u metres outside of it, place says where their middle is: 0 ahead of the wheel, .5 on top, 1 behind.
function archWords(string,{ z,y,f,b,c },u,place,high,style,left) {
  const { list,width }=typeset(string,style), long=width*high, way=[0], dots=range(241,i=>{
    const a=Math.PI*i/240, r=a<Math.PI/2?f:b, l=Math.hypot(Math.cos(a)/r,Math.sin(a)/c), out=[-Math.cos(a)/r/l,Math.sin(a)/c/l];
    return { p:[z-r*Math.cos(a)+out[0]*u,y+c*Math.sin(a)+out[1]*u],out };
  });
  dots.forEach((d,i)=>{ if(i) way.push(way[i-1]+Math.hypot(d.p[0]-dots[i-1].p[0],d.p[1]-dots[i-1].p[1])); });
  const from=way[Math.round(place*240)]-long/2;
  return list.map(p=>p.map(([x,h])=>{
    const s=clamp(from+(left?x*high:long-x*high),0,way.at(-1)-1e-6), i=Math.max(1,way.findIndex(l=>l>=s)), t=(s-way[i-1])/(way[i]-way[i-1]), A=dots[i-1], B=dots[i];
    return [0,1].map(k=>A.p[k]+(B.p[k]-A.p[k])*t+(A.out[k]+(B.out[k]-A.out[k])*t)*h*high);
  }));
}
// A brush line: "x,y,width ..." with round ends.
function brush(s) {
  const p=s.trim().split(/\s+/).map(t=>t.split(',').map(Number)), n=p.length, line=[];
  for(let i=0;i<n-1;i++) for(let j=0;j<8||(i===n-2&&j===8);j++) {
    const [a,b,c,d]=[p[Math.max(0,i-1)],p[i],p[i+1],p[Math.min(n-1,i+2)]],t=j/8;
    line.push([0,1,2].map(k=>b[k]+t/2*(c[k]-a[k]+t*(2*a[k]-5*b[k]+4*c[k]-d[k]+t*(3*(b[k]-c[k])+d[k]-a[k])))));
  }
  const m=line.length, turn=line.map((q,i)=>{ const a=line[Math.max(0,i-1)],b=line[Math.min(m-1,i+1)]; return Math.atan2(b[1]-a[1],b[0]-a[0]); });
  const rim=(i,angle)=>[line[i][0]+Math.cos(turn[i]+angle)*line[i][2]/2,line[i][1]+Math.sin(turn[i]+angle)*line[i][2]/2];
  const cap=(i,from)=>range(5,k=>rim(i,from+(k+1)*Math.PI/6));
  return [...line.map((q,i)=>rim(i,-Math.PI/2)),...cap(m-1,-Math.PI/2),...line.map((q,i)=>rim(m-1-i,Math.PI/2)),...cap(0,Math.PI/2)];
}
// Fine twill like woven carbon: diagonal ribs, each thread a little rounded.
function weave(im,[x0,y0,x1,y1]) {
  for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++) {
    const over=((x>>2)+(y>>2)&3)<2, t=((over?y:x)&3)/3;
    const v=(over?33:18)+5*(1-Math.abs(2*t-1));
    const o=4*(y*im.w+x);
    im.d[o]=v; im.d[o+1]=v+2; im.d[o+2]=v+4;
  }
}
// The number plate: a dark field, a copper line and our own words.
function plate(im,[x,y,w,h]) {
  const box=(a,b,c,d,colour)=>fill(im,[[x+a*w,y+b*h],[x+c*w,y+b*h],[x+c*w,y+d*h],[x+a*w,y+d*h]],colour);
  box(0,0,1,1,TIDE.deep); box(.05,.80,.95,.86,TIDE.copper);
  paint(im,words('EBB TIDE',[x+.08*w,y+.24*h,x+.92*w,y+.68*h],{ round:.6 }),TIDE.bone);
}
// Dark film is matt, silver film is chrome. Both are free of colour, the lacquer is not.
function finish(im,shine) {
  const matt=Buffer.from(SATIN), chrome=Buffer.from(CHROME);
  for(let o=0;o<im.d.length;o+=4) {
    const r=im.d[o],g=im.d[o+1],b=im.d[o+2];
    if(Math.max(r,g,b)-Math.min(r,g,b)>24) continue;
    if(r<60) matt.copy(shine.d,o);
    else if(r<222) chrome.copy(shine.d,o);
  }
}
// ---- what makes a flat colour look like lacquer ----
// Two tables of chance that repeat after 512 pixels: single grains, and soft spots 8 pixels wide.
const CHANCE=512, grains=new Float32Array(CHANCE*CHANCE), spots=new Float32Array(CHANCE*CHANCE);
{
  let seed=90210;
  const next=()=>{ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return ((seed>>>8)^(seed>>>19))/16777216; };
  for(let i=0;i<grains.length;i++) grains[i]=next()%1;
  const n=CHANCE/8, coarse=Float32Array.from({ length:n*n },()=>next()%1), ease=t=>t*t*(3-2*t);
  for(let y=0;y<CHANCE;y++) for(let x=0;x<CHANCE;x++) {
    const i=x>>3, j=y>>3, a=ease((x&7)/8), b=ease((y&7)/8), at=(p,q)=>coarse[(q%n)*n+p%n];
    spots[y*CHANCE+x]=(at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b;
  }
}
const grainAt=(x,y)=>grains[(y&511)*CHANCE+(x&511)], spotAt=(x,y)=>spots[(y&511)*CHANCE+(x&511)];
const smooth=(a,b,v)=>{ const t=clamp((v-a)/(b-a),0,1); return t*t*(3-2*t); };
// Shade along lines: the dirt and the shadow that sit at the edge of a panel. shade: one byte for each pixel of the sheet.
function shadeAlong(shade,points,wide,strength,[x0,y0,x1,y1]=[0,0,N,N]) {
  for(let i=1;i<points.length;i++) {
    const [a,b]=points[i-1], [c,d]=points[i], X=c-a, Y=d-b, l=X*X+Y*Y||1e-9;
    const u0=Math.max(x0,Math.floor(Math.min(a,c)-wide)), u1=Math.min(x1-1,Math.ceil(Math.max(a,c)+wide)), v0=Math.max(y0,Math.floor(Math.min(b,d)-wide)), v1=Math.min(y1-1,Math.ceil(Math.max(b,d)+wide));
    for(let y=v0;y<=v1;y++) for(let x=u0;x<=u1;x++) {
      const t=clamp(((x+.5-a)*X+(y+.5-b)*Y)/l,0,1), e=Math.hypot(x+.5-a-t*X,y+.5-b-t*Y)/wide;
      if(e<1) { const v=255*strength*(1-e)**1.4, o=y*N+x; if(v>shade[o]) shade[o]=v; }
    }
  }
}
// Metal flake, a trace of orange peel, darker edges and road dust, only on lacquer. box: the part of the sheet.
// flake(x, y): how strong the grain is there, 0 to 1. dust(x, y): 0 to 1. On average the colour stays as it was, so
// the grain is gone a few metres away and nothing sparkles.
const DUST=[118,108,92];
function lacquer(diff,shine,shade,[x0,y0,x1,y1],{ flake=()=>1,dust=()=>0,tint }) {
  const D=diff.d, S=shine.d;
  for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++) {
    const o=4*(y*N+x);
    if(S[o]!==GLOSS[0]||S[o+3]!==GLOSS[3]) continue; // film, metal and plates have a finish of their own
    const r=D[o],g=D[o+1],b=D[o+2], light=Math.max(r,g,b), f=flake(x,y)*smooth(170,96,light), dark=1-shade[y*N+x]/255, d=dust(x,y);
    const n=grainAt(x,y), m=grainAt(x*7+131,y*5+77), k=(1+f*(.17*(n-.5)-.012)+(m>.972?f*.42:0)*n)*dark;
    const glint=m>.972?f*n*.10:0;
    for(let i=0;i<3;i++) { const v=(D[o+i]+(tint[i]-D[o+i])*glint)*k; D[o+i]=clamp(v+(DUST[i]-v)*d+.5,0,255); }
    // The mirror picture is half as large, so its grains are two pixels wide. The peel is a slow swell in it.
    const N2=grainAt((x>>1)+211,(y>>1)+37), swell=spotAt(x,y)-.5, q=1+.13*swell+f*(N2>.93?.34:0)-f*.024, w=(1-.55*d)*(.55+.45*dark);
    for(let i=0;i<3;i++) S[o+i]=clamp(S[o+i]*q*w+.5,0,255);
    S[o+3]=clamp(S[o+3]+14*swell-120*d-60*(1-dark)+.5,0,255);
  }
}
function texture(supra) {
  const tones=supra?TIDE:STATIC, colour=tones.base, diff=blank(), shine=blank();
  diff.d.fill(Buffer.from([...colour,255]));
  shine.d.fill(Buffer.from(GLOSS));
  const draw=(points,c)=>fill(diff,points,c);
  for(const left of [true,false]) {
    const to=([z,y])=>[2048+(left?1:-1)*z*800,(left?940:1930)-y*800];
    (supra?tide:signal)({
      fill:(points,c)=>draw(points.map(to),c),
      words:(string,[z0,y0,z1,y1],c,style)=>{ const [a,b]=[to([z0,y1]),to([z1,y0])]; paint(diff,words(string,[Math.min(a[0],b[0]),a[1],Math.max(a[0],b[0]),b[1]],style),c); },
      arc:(string,arch,u,place,high,c,style)=>paint(diff,archWords(string,arch,u,place,high,style,left).map(p=>p.map(to)),c),
      left
    });
  }
  if(!supra) { weave(diff,HOOD); bars(draw,[960,2685,1330,3125],11,5); }
  else {
    weave(diff,CLOTH(supra));
    const [x,y,w,h]=labels.roof, over=([z,x])=>[860+x*1100,2420+(-z-.69)*1020], up=([z,px])=>[x+3+(.5+px/1.30)*(w-6),y+3+(z+.05)/.88*(h-6)];
    const inCell=q=>[clamp(q[0],x+4,x+w-4),clamp(q[1],y+4,y+h-4)];
    crest((points,c)=>draw(points.map(over),c),false);
    crest((points,c)=>draw(points.map(q=>inCell(up(q))),c),true);
  }
  finish(diff,shine);
  const field=([x0,y0,x1,y1],each)=>{ for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++) each(4*(y*N+x),x,y); };
  if(supra) {
    field(CLOTH(supra),o=>{ for(let i=0;i<4;i++) shine.d[o+i]=GLOSS[i]; }); // clear lacquer over the weave
    // Heat colours of steel: bare metal, straw, bronze, violet, blue and a grey blue at the mouth.
    const tones=[[0,[128,126,122]],[.18,[134,128,112]],[.36,[150,122,72]],[.52,[132,80,58]],[.66,[92,56,104]],[.80,[44,62,132]],[.92,[62,96,136]],[1,[96,108,120]]];
    field(HEAT,(o,x,y)=>{
      const t=(y-HEAT[1])/(HEAT[3]-HEAT[1]), i=Math.max(1,tones.findIndex(q=>q[0]>=t)), [a,c]=tones[i-1], [b,d]=tones[i], k=(t-a)/(b-a);
      for(let j=0;j<3;j++) diff.d[o+j]=c[j]+(d[j]-c[j])*k+.5;
      for(let j=0;j<4;j++) shine.d[o+j]=METAL[1][j];
    });
  }
  // Words in the middle of their cell. coat is the reflection of the part the cell lies on.
  const label=(name,ground,string,tone,long,{ room=.9,coat,style={} }={})=>{
    const [x,y,w,h]=labels[name], wide=Math.min(w*room,h*.7*long), high=wide/long;
    draw([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],ground);
    if(coat) for(let row=y;row<y+h;row++) shine.d.fill(Buffer.from(coat),4*(row*N+x),4*(row*N+x+w));
    if(string) paint(diff,words(string,[x+(w-wide)/2,y+(h-high)/2,x+(w+wide)/2,y+(h+high)/2],style),tone);
  };
  if(supra) {
    label('emblem',colour);
    const [x,y,w,h]=labels.emblem; // three crests, one above the other
    [TIDE.bone,TIDE.copper,TIDE.foam].forEach((c,i)=>{ const b=y+h*(.42+.2*i); draw([[x+w*.14,b],[x+w*.62,b-h*.26],[x+w*.70,b-h*.10],[x+w*.88,b-h*.06],[x+w*.66,b+h*.03],[x+w*.57,b-h*.10]],c); });
    label('twelve',colour,'TIDE',TIDE.bone,3.4);
    label('rear',colour,'TIDE',TIDE.bone,3);
    label('apr',BLACK[0],'TIDE',TIDE.copper,3,{ coat:BLACK[1] });
    plate(diff,labels.plate);
  } else {
    label('robo',colour,'STATIC',STATIC.mint,4.6);
    label('rear',colour,'STATIC',STATIC.mint,5.6);
    label('second',colour,'DRIFT YARD',STATIC.pink,7);
    label('third',colour,'SIGNAL',STATIC.pink,5);
    label('apr',STATIC.deep,'STATIC',STATIC.mint,4,{ coat:GLOSS });
    label('banner',ink,'STATIC',STATIC.mint,9);
    label('roof',colour);
    const [x,y,w,h]=labels.roof; signalField((points,c)=>draw(points.map(([a,z])=>[x+3+(.5+a/.847)*(w-6),y+3+(z-.147)/.526*(h-6)]),c),{ wide:.80,from:.175,to:.630,mast:[0,.500,.032,.034] }); // free under the antenna
  }
  // The brake calipers: their colour, their bolts, and the plate with the word. Nothing shades them in the game, so all of it is a little darker.
  const dim=c=>c.map(v=>v*.68);
  label('block',dim(supra?TIDE.copper:[104,206,164]),'',null,1,{ coat:[44,45,47,150] }); label('steel',dim(METAL[0]),'',null,1,{ coat:[128,130,134,140] });
  if(supra) label('caliper',TIDE.deep,'TIDE',dim(TIDE.bone),3.6,{ coat:GLOSS }); else label('caliper',STATIC.deep,'STATIC',dim(STATIC.mint),4.6,{ coat:GLOSS });
  label('wing',METAL[0],'SEVEN SWINGS',ink,9,{ coat:METAL[1] });
  // The skin of the lacquer. It stays away from the edges of the pictures that go on past their end, and from all
  // places that are read as one plain colour.
  {
    const shade=new Uint8Array(N*N), gaps=GAPS[supra?'supra':'eclipse'], flakeTint=supra?[70,150,160]:[170,96,190];
    const roofAt=supra?([z,a])=>[labels.roof[0]+3+(.5+a/1.30)*(labels.roof[2]-6),labels.roof[1]+3+(z+.05)/.88*(labels.roof[3]-6)]:([z,a])=>[labels.roof[0]+3+(.5+a/.847)*(labels.roof[2]-6),labels.roof[1]+3+(z-.147)/.526*(labels.roof[3]-6)];
    const [rx,ry,rw,rh]=labels.roof, roofBox=[rx,ry,rx+rw,ry+rh];
    for(const line of gaps.top) for(const k of [1,-1]) shadeAlong(shade,line.map(([z,a])=>roofAt([z,a*k])),9,.42,roofBox);
    for(const left of [true,false]) {
      const to=([z,y])=>[2048+(left?1:-1)*z*800,(left?940:1930)-y*800], box=left?[0,0,N,941]:[0,941,N,1931];
      for(const line of gaps.side) shadeAlong(shade,line.map(to),9,.46,box);
      if(!left&&gaps.fuel) {
        const { z,y,r,w,h }=gaps.fuel, ring=r?range(33,i=>[z+r*Math.cos(i*Math.PI/16),y+r*Math.sin(i*Math.PI/16)]):[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([a,b])=>[z+a*w/2,y+b*h/2]);
        shadeAlong(shade,ring.map(to),9,.42,box);
      }
      const way=left?1:-1, zero=left?940:1930;
      // The dust that the wheels throw up: behind them, low down, in streaks that run up and to the rear.
      const dust=(x,py)=>{
        const y=(zero-py-.5)/800;
        if(y>.56) return 0;
        const z=way*(x+.5-2048)/800, front=z>-1.3?smooth(-.18,-.92,z):0, rear=z>1.25?smooth(supra?2.6:1.95,1.62,z):0; // on Static the bumper changes to one plain colour at 1.968
        const low=.42*smooth(.31,.16,y), cast=Math.max(front,rear)*smooth(.56,.18,y);
        const u=Math.round(x-way*py*.55), streak=.4*spotAt(u,(py>>1)+300)+.6*spotAt(x+77,py), speck=grainAt(x+300,py+90);
        return .20*Math.max(low,cast)*(.42+.30*streak+.55*speck*speck+(speck>.985?.9:0));
      };
      // On the shoulders and at both ends the picture is stretched, so the grain fades out there.
      const flake=(x,py)=>{ const y=(zero-py-.5)/800, z=way*(x+.5-2048)/800; return smooth(.86,.72,y)*(supra||z<0?smooth(2.12,1.90,Math.abs(z)):smooth(1.95,1.78,z)); };
      lacquer(diff,shine,shade,box,{ flake,dust,tint:flakeTint });
    }
    if(supra) {
      for(const k of [1,-1]) shadeAlong(shade,gaps.bonnet.map(([z,a])=>hoodUV([a*k,0,z]).map(v=>v*N)),8,.40);
      shadeAlong(shade,range(17,i=>{ const t=i/8-1; return hoodUV([t*.72,0,-.722+.137*t*t]).map(v=>v*N); }),8,.40);
      lacquer(diff,shine,shade,[24,2400,1698,4000],{ tint:flakeTint });
    }
    const edge=(x,y)=>smooth(4,26,Math.min(x-rx,rx+rw-x,y-ry,ry+rh-y));
    lacquer(diff,shine,shade,roofBox,{ flake:edge,tint:flakeTint });
  }
  if(supra) roofCloth(diff,shine);
  own(supra).draw({ fill:draw, text:(...line)=>text(diff,...line),
    coat:(...q)=>{ const [x,y,w,h,c]=Array.isArray(q[0])?[...q[0],q[1]]:q; for(let row=y;row<y+h;row++) shine.d.fill(Buffer.from(c),4*(row*N+x),4*(row*N+x+w)); } });
  return { diff:{w:N,h:N,px:diff.d},spec:{w:N,h:N,px:shine.d} };
}
module.exports = { texture, liner, sideUV, hoodUV, decal, inside, woven, heat, words, typeset, paint };
