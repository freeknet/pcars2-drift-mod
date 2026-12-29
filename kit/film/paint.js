// Draw the paint sheet of both cars: the two side views in metres, the bonnet and the cells
// with logos. Lettering reads the right way round on both sides.
'use strict';
const { text } = require('../../tools/menu-assets');
const { clamp, range } = require('../delorean/textures/shapes');
const { gladiator, swoosh, LOGOS, BONNET, ROOF } = require('./gladiator');
const N = 4096;
const sideUV = ([x,y,z]) => [(2048+Math.sign(x)*z*800)/N,((x>0?940:1930)-y*800)/N];
const hoodUV = ([x,,z]) => [(860+x*1100)/N,(2420+(-z-.69)*1020)/N];
const labels = { apr:[2072,2240,470,152], robo:[2072,2450,538,156], plate:[2072,2710,640,300],
  banner:[2072,3160,1920,205],
  emblem:[3334,2243,470,402], rear:[2750,2660,1260,210], wing:[2870,2900,1020,158],
  roof:[2100,3620,1800,376], twelve:[2750,2240,560,190], second:[2750,2440,560,100], third:[2750,2550,560,100] };
const own = supra => require(supra ? './supra/decals' : './eclipse/decals');
function cell([x,y,w,h],s,t) {
  return [(x+3+clamp(s,0,1)*(w-6))/N,(y+3+clamp(t,0,1)*(h-6))/N];
}
const decal = (name,s,t) => cell(labels[name],s,t);
const inside = (supra,name,s,t) => cell(own(supra).cells[name],s,t);
const HOOD = [65,2350,1670,3940]; // the carbon bonnet of the Eclipse
const white=[232,238,242], ink=[21,22,27], red=[202,20,38];
const orange=[230,84,4], green=[48,180,8];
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
  5:[.74,'1,1 0,1 0,.56 1,.56o 1,0o 0,0o 0,.22'], 7:[.7,'#0,1 1,1 .36,0'],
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
// Draw a logo. to(a,b) places its box, 0,0 top left and 1,1 bottom right.
function mark(im,name,to,colour,ground) {
  const { box:[x0,y0,x1,y1],parts }=LOGOS[name];
  const at=(x,y)=>to((x-x0)/(x1-x0),(y-y0)/(y1-y0));
  for(const part of parts) {
    const [kind,data,box,style]=typeof part==='string'?['shape',part]:part;
    const list=kind==='words'?words(data,box,style).map(p=>p.map(q=>at(...q))):kind==='brush'?[brush(data).map(q=>at(...q))]:outlines(data).map(p=>curve(p,at));
    // Letters come with their holes turned already. A mirrored place would turn them back.
    paint(im,kind==='words'?list:nested(list),kind==='cut'||kind==='inner'?ground:colour);
  }
}

// Work on one side of the car. The photographs show the left side, so its
// measures are turned round for the right side, but lettering is not.
// A scale below zero says that the photograph shows the right side.
function trace(im,left,{ hub,scale,at },colour) {
  const side=left?1:-1, size=Math.abs(scale), readable=left||scale<0;
  const logo=(name,[x0,y0,x1,y1],tone,rise=0)=>{ // rise: how far it climbs towards the tail
    const { to }=api.trace([0,0],1), mid=(x0+x1)/2;
    mark(im,name,(a,b)=>{ const u=readable?x0+a*(x1-x0):x1-a*(x1-x0); return to(u,y0+b*(y1-y0)-rise*(u-mid)); },tone,colour);
  };
  const api={
    left, colour, logo,
    trace([ox,oy],k,bend=curve) {
      const to=(u,v)=>{
        const a=ox+u/k-hub[0], z=at[0]+a*scale, y=at[1]+(hub[1]+a*hub[2]-oy-v/k)*size;
        return [2048+z*800*side,(left?940:1930)-y*800];
      };
      const from=(x,y)=>{
        const a=((x-2048)*side/800-at[0])/scale, h=((left?940:1930)-y)/800;
        return [(a+hub[0]-ox)*k,(hub[1]+a*hub[2]-(h-at[1])/size-oy)*k];
      };
      const tone=c=>typeof c==='function'?(x,y)=>c(...from(x,y)):c;
      const shape=(s,c)=>paint(im,nested(outlines(s).map(p=>bend(p,to))),tone(c));
      const dot=(x,y,a,b,c)=>shape(range(12,i=>[x+a*Math.cos(i*Math.PI/6),y+b*Math.sin(i*Math.PI/6)]).map(p=>p.join()).join(' '),c);
      return { shape, dot, to };
    }
  };
  return api;
}
// The side photographs: the hub of the front wheel with the slope from hub to hub, metres per
// pixel, and where that hub is on the car. The last one shows the right side itself.
const SUPRA = { hub:[547,777,7/1060],scale:2.55/1060,at:[-1.275,.325] };
const ECLIPSE = { hub:[331,522.5,-3.5/718],scale:2.51/718,at:[-1.255,.315] };
const ECLIPSE_RIGHT = { hub:[985.7,498.6,5.7/685],scale:-2.51/685,at:[-1.255,.315] };

// Fine twill like woven carbon: diagonal ribs, each thread a little rounded.
function weave(im,[x0,y0,x1,y1]) {
  for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++) {
    const over=((x>>2)+(y>>2)&3)<2, t=((over?y:x)&3)/3;
    const v=(over?27:21)+4*(1-Math.abs(2*t-1));
    const o=4*(y*im.w+x);
    im.d[o]=v; im.d[o+1]=v+2; im.d[o+2]=v+4;
  }
}
// The black plate with two red bands on the left and tall narrow letters.
function plate(im,[x,y,w,h]) {
  const at=(a,b)=>[x+a*w,y+b*h];
  const box=(a,b,c,d,colour)=>fill(im,[at(a,b),at(c,b),at(c,d),at(a,d)],colour);
  const say=(s,a,c)=>paint(im,words(s,[...at(a,.29),...at(c,.79)],{ w:.13,h:.1,gap:.16,round:.6 }),white);
  box(0,0,1,1,[20,21,26]);
  for(const a of [.09,.17]) { box(a,0,a+.06,.4,[176,20,42]); box(a,.62,a+.06,1,[176,20,42]); }
  say('EST',.31,.62);
  say('7',.69,.775);
  fill(im,[at(.845,.29),at(.87,.29),at(.87,.79),at(.835,.79),at(.835,.4),at(.8,.44),at(.8,.37)],white);
}
// Dark film is matt and the silver of the flying figure is chrome film. Both are free of colour, the lacquer is not.
function finish(im,shine) {
  const matt=Buffer.from(SATIN), chrome=Buffer.from(CHROME);
  for(let o=0;o<im.d.length;o+=4) {
    const r=im.d[o],g=im.d[o+1],b=im.d[o+2];
    if(Math.max(r,g,b)-Math.min(r,g,b)>24) continue;
    if(r<60) matt.copy(shine.d,o);
    else if(r<222) chrome.copy(shine.d,o);
  }
}
function texture(supra) {
  const colour=supra?orange:green, diff=blank(), shine=blank();
  diff.d.fill(Buffer.from([...colour,255]));
  shine.d.fill(Buffer.from(GLOSS));
  if(supra) for(const left of [true,false]) gladiator(trace(diff,left,SUPRA,colour),soften);
  else {
    swoosh(trace(diff,true,ECLIPSE,colour));
    swoosh(trace(diff,false,ECLIPSE,colour),trace(diff,false,ECLIPSE_RIGHT,colour));
    weave(diff,HOOD);
    for(const s of BONNET) paint(diff,nested(outlines(s).map(p=>curve(p,(x,y)=>[x,y]))),white);
  }
  finish(diff,shine);
  // A logo in the middle of its cell, as large as the margin allows. long is its width over its
  // height, inner the colour inside its edge, coat the reflection of the part the cell lies on.
  const label=(name,ground,logo,tone,long,{ inner=ground,room=.94,coat }={})=>{
    const [x,y,w,h]=labels[name], wide=Math.min(w*room,h*room*long), high=wide/long;
    fill(diff,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]],ground);
    if(coat) for(let row=y;row<y+h;row++) shine.d.fill(Buffer.from(coat),4*(row*N+x),4*(row*N+x+w));
    if(logo) mark(diff,logo,(a,b)=>[x+w/2+(a-.5)*wide,y+h/2+(b-.5)*high],tone,inner);
  };
  if(supra) {
    label('emblem',colour,'sword',ink,1.17);
    label('twelve',colour,'twelve',ink,3.2,{ inner:[92,89,91] });
    label('rear',colour,'roadboy',ink,3.15);
    label('apr',BLACK[0],'apr',[158,161,170],2.04,{ coat:BLACK[1] });
    plate(diff,labels.plate);
  } else {
    label('robo',colour,'robocar',red,5.6);
    label('rear',colour,'robocar',red,5.6);
    label('second',colour,'greddy',red,6.3,{ room:.84 });
    label('third',colour,'exclusive',red,5.3,{ room:.86 });
    label('apr',CREAM[0],'apr',[104,122,134],2.04,{ coat:CREAM[1] });
    label('banner',ink,'title',white,14,{ room:.97 });
    label('roof',colour);
    const [x,y,w,h]=labels.roof; // millimetres on the roof: from the middle, and back from the windscreen
    for(const s of ROOF) for(const side of [-1,1])
      paint(diff,nested(outlines(s).map(p=>curve(p,(a,b)=>[x+w*(.5+side*a/847),y+h*(b-147)/526]))),[0,108,200]);
  }
  label('wing',METAL[0],'aprline',ink,10,{ coat:METAL[1] });
  own(supra).draw({ fill:(points,c)=>fill(diff,points,c), text:(...line)=>text(diff,...line) });
  return { diff:{w:N,h:N,px:diff.d},spec:{w:N,h:N,px:shine.d} };
}
module.exports = { texture, sideUV, hoodUV, decal, inside };
