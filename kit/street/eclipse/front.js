// Front end of the Eclipse, design "Static": a round nose with hard electronic details. Bumper with the
// equalizer mouth, a stepped groove and brake ducts, splitter with upright fins, wing tips, bonnet edge,
// louvres in the bonnet, headlamps.
// The bumper is one skin. A point on it is given by s, metres along the plan line from the
// middle to the wheel arch, and v, the height. round() and relief() below push the skin in and out.
'use strict';
const S = require('../../delorean/textures/shapes');
const { Shape, curve, range, sheet, mix, lerp, smooth, clamp, loft, plate, circle } = S;
const { place: spotOn } = require('../../delorean/textures/sheet');
const { sideUV, hoodUV, decal, inside:cellOf } = require('../paint');
const { fuller } = require('../cabin');

// ---- skins with openings, also used by rear.js ------------------------------------------------
function inside([x,y], path) {
  let odd = false;
  for (let i=0,j=path.length-1;i<path.length;j=i++) {
    const [a,b]=path[i], [c,d]=path[j];
    if ((b>y)!==(d>y) && x<a+(y-b)*(c-a)/(d-b)) odd=!odd;
  }
  return odd;
}
// Distance to the edge of a closed outline, negative inside it.
function away(p, path) {
  let best = Infinity;
  for (let i=0,j=path.length-1;i<path.length;j=i++) {
    const [a,b]=path[j], dx=path[i][0]-a, dy=path[i][1]-b;
    const t=clamp(((p[0]-a)*dx+(p[1]-b)*dy)/(dx*dx+dy*dy||1),0,1);
    best=Math.min(best,(p[0]-a-t*dx)**2+(p[1]-b-t*dy)**2);
  }
  return Math.sqrt(best)*(inside(p,path)?-1:1);
}
// Delaunay triangles of loose points, swept from left to right.
function delaunay(points) {
  // A tiny shake, because the four corners of a square would have two answers.
  const q = points.map(([x,y],i)=>[x+2e-7*Math.sin(i*12.9898),y+2e-7*Math.sin(i*78.233)]);
  const n = q.length;
  q.push([-60,-40],[60,-40],[0,80]);
  const round = (a,b,c) => {
    const [x1,y1]=q[a], bx=q[b][0]-x1, by=q[b][1]-y1, cx=q[c][0]-x1, cy=q[c][1]-y1;
    const d=2*(bx*cy-by*cx), B=bx*bx+by*by, C=cx*cx+cy*cy, x=(cy*B-by*C)/d, y=(bx*C-cx*B)/d;
    return {v:[a,b,c],x:x+x1,y:y+y1,r:x*x+y*y};
  };
  let open=[round(n,n+1,n+2)];
  const done=[];
  for (const i of range(n,i=>i).sort((a,b)=>q[a][0]-q[b][0])) {
    const [x,y]=q[i], edges=new Map();
    open=open.filter(t=>{
      const dx=x-t.x, dy=y-t.y;
      if (dx>0 && dx*dx>t.r) { done.push(t.v); return false; }
      if (dx*dx+dy*dy>=t.r) return true;
      for (const [a,b] of [[0,1],[1,2],[2,0]].map(e=>e.map(k=>t.v[k]))) {
        if (!edges.delete(b*1e5+a)) edges.set(a*1e5+b,[a,b]);
      }
      return false;
    });
    for (const [a,b] of edges.values()) open.push(round(a,b,i));
  }
  return [...done,...open.map(t=>t.v)].filter(t=>t.every(k=>k<n));
}
// A skin in the flat: rim and holes are closed outlines, spots loose points between them,
// lift takes a flat point onto the car. Holes come with rings of points around their edge.
// squeeze makes the triangles longer along the first direction, where the skin bends less.
function skin({rim,holes=[],spots=[],lift,gap=.006,squeeze=1}) {
  const rings = holes.flatMap(h=>(h.rings||[]).flatMap(d=>S.inset(S.ccw(h.path),-d)
    .filter(p=>away(p,h.path)>.85*d&&away(p,rim)<-.6*gap&&holes.every(o=>o===h||away(p,o.path)>Math.max(gap,.7*d)))));
  const wide = h => Math.max(0,...(h.rings||[]));
  const loose = spots.filter(p=>away(p,rim)<-gap&&holes.every(h=>away(p,h.path)>wide(h)+gap));
  const flat = [rim,...holes.map(h=>h.path)].flat().concat(rings,loose), on=flat.map(lift), out=new Shape();
  for (const [a,b,c] of delaunay(flat.map(([a,b])=>[a*squeeze,b]))) {
    const [A,B,C]=[flat[a],flat[b],flat[c]], m=[(A[0]+B[0]+C[0])/3,(A[1]+B[1]+C[1])/3];
    if (Math.abs((B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]))<4e-8) continue;
    if (inside(m,rim) && !holes.some(h=>inside(m,h.path))) out.tri(on[a],on[b],on[c]);
  }
  return out;
}
const cross2 = (a,b,p) => (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
// Cuts openings out of a finished shape. flat maps a point to the plane of the outline,
// near says which points can be meant at all.
function pierce(shape, openings) {
  const work = openings.map(o=>({...o,
    box:[0,1].map(k=>[Math.min(...o.path.map(p=>p[k])),Math.max(...o.path.map(p=>p[k]))]),
    bits:S.triangles(o.path).map(t=>S.ccw(t.map(i=>o.path[i])))}));
  const split = (poly,a,b) => {
    const left=[], right=[];
    poly.forEach((p,i)=>{
      const q=poly[(i+1)%poly.length], d=cross2(a,b,p.f), e=cross2(a,b,q.f);
      if (d>=-1e-9) left.push(p);
      if (d<=1e-9) right.push(p);
      if ((d>1e-9&&e<-1e-9)||(d<-1e-9&&e>1e-9)) {
        const t=d/(d-e), m={p:mix(p.p,q.p,t),f:mix(p.f,q.f,t),t:p.t&&mix(p.t,q.t,t)};
        left.push(m); right.push(m);
      }
    });
    return [left,right];
  };
  const area = poly => poly.slice(2).reduce((s,p,i)=>s+cross2(poly[0].f,poly[i+1].f,p.f),0);
  const out = new Shape();
  for (const t of shape.t) {
    // A piece is three points and, if the shape brings them, their places in the picture.
    let parts=[t];
    for (const o of work) {
      if (!t.slice(0,3).every(o.near)) continue;
      const flat=t.slice(0,3).map(o.flat);
      if ([0,1].some(k=>flat.every(p=>p[k]<o.box[k][0])||flat.every(p=>p[k]>o.box[k][1]))) continue;
      parts=parts.flatMap(tri=>{
        let polys=[tri.slice(0,3).map((p,i)=>({p,f:o.flat(p),t:tri[3+i]}))];
        // A face seen on edge has no area to cut, so its middle decides.
        if (Math.abs(area(polys[0]))<2e-7) return inside([0,1].map(k=>polys[0].reduce((s,q)=>s+q.f[k]/3,0)),o.path) ? [] : [tri];
        for (const bit of o.bits) polys=polys.flatMap(poly=>{
          const kept=[];
          let rest=poly;
          for (let i=0;i<3&&rest.length>2;i++) {
            const [ins,outs]=split(rest,bit[i],bit[(i+1)%3]);
            if (outs.length>2&&Math.abs(area(outs))>1e-10) kept.push(outs);
            rest=ins;
          }
          return rest.length>2&&Math.abs(area(rest))>1e-10 ? kept : [poly];
        });
        return polys.flatMap(poly=>range(poly.length-2,i=>[poly[0],poly[i+1],poly[i+2]].map(q=>q.p).concat([poly[0].t,poly[i+1].t,poly[i+2].t])));
      });
    }
    for (const p of parts) out.tri(...p);
  }
  return out;
}
// Points of a skin can carry their own normal (x y z nx ny nz). Then the light follows the true
// surface and not the triangles. The result goes into add() as options, with an empty shape.
function shaded(shape, uv) {
  const out={positions:[],normals:[],uvs:[],indices:[]}, made=new Map();
  for (const t of shape.t) {
    const three=t.slice(0,3);
    if (S.len(S.cross(S.sub(t[1],t[0]),S.sub(t[2],t[0])))<1e-10) continue;
    uv(three).forEach((m,i)=>{
      const p=three[i], id=[...p.map(v=>Math.round(v*1e5)),...m.map(v=>Math.round(v*1e5))].join();
      if (!made.has(id)) {
        made.set(id,out.positions.length/3);
        out.positions.push(p[0],p[1],p[2]); out.normals.push(...S.unit(p.slice(3))); out.uvs.push(...m);
      }
      out.indices.push(made.get(id));
    });
  }
  return out;
}
const flip = ([x,y,z,a,b,c]) => [-x,y,z,-a,b,c];
const mirrored = shape => { const o=new Shape(); o.t=shape.t.map(([a,b,c])=>[flip(a),flip(c),flip(b)]); return o; };
// Plain colour at the front and rear, the artwork of the sides from there on.
const artwork = side => three => three.some(p=>!side(p)) ? three.map(()=>[.5,.5]) : three.map(sideUV);
// The artwork of the sides runs on round the nose, so its dark band along the bottom has no end. Seen from the
// front the way across the car takes the place of the way along it.
const around = three => {
  const k=Math.sign(three.reduce((a,p)=>a+p[0],0))||1, front=three.some(p=>Math.abs(p[0])<=.6||p[2]<-1.985);
  return three.map(p=>sideUV([k,p[1],front ? lerp(-2.35,-1.95,Math.abs(p[0])/.86) : p[2]]));
};
// Puts a spun shape on the point o, its axis along n.
const onto = (o,n) => {
  const N=S.unit(n), U=S.unit(S.cross(Math.abs(N[1])<.9?[0,1,0]:[1,0,0],N)), V=S.cross(N,U);
  return ([a,b,c]) => o.map((v,i)=>v+N[i]*a+U[i]*b+V[i]*c);
};
// A stay between the points a and b: a rod with an eye at both ends, lock nuts, and a hexagon in the middle that sets
// its length. axis is the way the bolts go through the eyes, pin is half the length of these bolts. level 0 is near by.
function stay(a,b,axis,r,level,pin=r*2) {
  const D=S.unit(S.sub(b,a)), L=S.len(S.sub(b,a)), at=d=>S.add(a,S.mul(D,d)), rod=[], hex=[], seg=level?5:9;
  if(level>1) return { rod:S.tube([a,b],r,{seg:3}), hex:new Shape() };
  rod.push(S.tube([at(r*2),at(L*.37+r*.4)],r,{seg}),S.tube([at(L*.63-r*.4),at(L-r*2)],r,{seg})); // it ends inside the hexagon
  hex.push(S.lathe([[-L*.13-r*.3,r],[-L*.13,r*1.75],[L*.13,r*1.75],[L*.13+r*.3,r]],6,{place:onto(at(L/2),D)}));
  for(const [p,k] of [[a,1],[b,-1]]) {
    const w=r*1.05, R=r*2.35;
    rod.push(S.lathe([[-w,.0001],[-w,R*.62],[-w*.8,R*.86],[-w*.3,R],[w*.3,R],[w*.8,R*.86],[w,R*.62],[w,.0001]],level?8:16,{place:onto(p,axis)}));
    if(level) continue;
    rod.push(S.lathe([[r*2.1,r],[r*2.2,r*1.5],[r*4.4,r*1.5],[r*4.6,r]],10,{place:onto(p,S.mul(D,k))})); // neck of the eye
    rod.push(S.lathe([[r*5.0,r],[r*5.0,r*1.65],[r*6.2,r*1.65],[r*6.2,r]],6,{place:onto(p,S.mul(D,k))})); // lock nut
    for(const e of [-1,1]) rod.push(S.lathe([[w*.9,R*.60],[pin,R*.56],[pin,.0001]],6,{place:onto(p,S.mul(axis,e))})); // bolt through it
  }
  return { rod:new Shape().add(rod), hex:new Shape().add(hex) };
}
// A flat strap along a list of points: `wide` across it, `thick` through it.
const strap = (path,across,wide,thick) => S.tube(path,1,{ up:across, section:[[-thick/2,-wide/2],[thick/2,-wide/2],[thick/2,wide/2],[-thick/2,wide/2]] });
// Mint lacquer: a place in the middle of the long mint line on the doors. It moves a little with the point.
const MINT = p => sideUV([1,.54+(p[1]-.3)*.01,-.75+p[0]*.05]);
const PINK = p => cellOf(false,'pink',.5+p[0]*.2,.5+p[1]*.2); // the fabric of the strap
// A step from 0 to 1 that starts with a soft radius over the first part k.
const bend = (t,k=.35) => { t=clamp(t,0,1); return (t<k ? t*t/(2*k) : t-k/2)/(1-k/2); };
// How far an edge with a soft radius lies under the skin, d metres away from the opening.
const soft = (d,r) => d>=r ? 0 : r-Math.sqrt(Math.max(0,r*r-(r-Math.max(0,d))**2));
// Reads a value from a list of [place, value ...] with straight lines between them.
const read = (list,at) => {
  const k=list.findIndex(p=>p[0]>=at), i=k<0 ? list.length-1 : Math.max(1,k), a=list[i-1], b=list[i];
  return mix(a,b,clamp((at-a[0])/(b[0]-a[0]),0,1));
};

// Takes the small kinks out of a line of rows [s, x, z ...] that starts in the middle of the car, and reads
// it as a curve. Without that the reflections on the big surfaces would show waves.
// turns says which columns change their sign on the other side.
function fair(list, turns, width=.03, step=.004) {
  const n=Math.round(list.at(-1)[0]/step), raw=range(n+1,i=>read(list,Math.min(i*step,list.at(-1)[0])));
  const other=p=>p.map((v,k)=>turns.includes(k)?-v:v), m=Math.ceil(2.6*width/step);
  const get=i=>i<0 ? other(raw[-i]) : i>n ? raw[n].map((v,k)=>2*v-raw[2*n-i][k]) : raw[i];
  const weight=range(2*m+1,j=>Math.exp(-(((j-m)*step/width)**2)/2)), sum=weight.reduce((a,b)=>a+b);
  const rows=raw.map((p,i)=>p.map((_,k)=>weight.reduce((v,w,j)=>v+w*get(i+j-m)[k],0)/sum));
  rows.forEach((p,i)=>{ p[0]=i ? rows[i-1][0]+Math.hypot(p[1]-rows[i-1][1],p[2]-rows[i-1][2]) : 0; });
  const at=s=>{
    s=clamp(s,0,rows.at(-1)[0]);
    let i=clamp(Math.floor(s/step),0,n-1);
    while(i>0&&rows[i][0]>s) i--;
    while(i<n-1&&rows[i+1][0]<s) i++;
    const a=rows[i], b=rows[i+1], o=i ? rows[i-1] : other(rows[1]), q=i<n-1 ? rows[i+2] : b.map((v,k)=>2*v-a[k]), l=b[0]-a[0], t=(s-a[0])/l;
    return a.map((v,k)=>{ if(!k) return s; const da=(b[k]-o[k])/(b[0]-(i?o[0]:-rows[1][0]))*l, db=(q[k]-v)/(q[0]-a[0])*l;
      return v*(2*t**3-3*t*t+1)+da*(t**3-2*t*t+t)+b[k]*(3*t*t-2*t**3)+db*(t**3-t*t); });
  };
  return {rows,at};
}

module.exports = shape => {
  const { nose, add, pair, line, at, flank, shoulder, hood, top } = shape;
  const S0=.42; // below this height the skin follows the plan line, above it rolls back
  const wheel={z:-1.255,y:.315,long:.38,high:.345}; // the opening as in shell.js
  const wide=fuller(shape);

  // ---- plan line of the bumper: x and z along s --------------------------------------------------
  const rough=[];
  curve([[-.2,-2.224],[0,-2.231],[.2,-2.224],[.41,-2.194],[.55,-2.143],[.66,-2.068],[.74,-1.977],[.79,-1.888],
    [.826,-1.80],[.861,-1.70],[.884,-1.60],[.89,-1.50]],16).slice(16)
    .forEach(([x,z],i)=>rough.push([i?rough[i-1][0]+Math.hypot(x-rough[i-1][1],z-rough[i-1][2]):0,x,z]));
  const { rows:plan, at:planAt } = fair(rough,[1]);
  const sOf = (k,v) => { const i=clamp(plan.findIndex(p=>p[k]>=v),1,plan.length-1), a=plan[i-1], b=plan[i]; return lerp(a[0],b[0],(v-a[k])/(b[k]-a[k])); };
  const outward = s => {
    const a=planAt(Math.abs(s-.012)), b=planAt(s+.012), x=s<.012 ? -a[1] : a[1], l=Math.hypot(b[1]-x,b[2]-a[2]);
    return [(b[2]-a[2])/l,-(b[1]-x)/l];
  };
  const onPlan = (s,v,d=0,back=0) => {
    const [,x,z]=planAt(s), [a,b]=outward(s);
    return [x+a*d-.12*back*Math.min(1,s/.35),v,z+b*d+back];
  };
  // The rear edge follows the wheel arch of the side panel, .008 is the flare there.
  const archZ = y => wheel.z-wheel.long*Math.sqrt(Math.max(0,1-(Math.max(0,y-wheel.y)/wheel.high)**2));
  const flare = (z,y) => .008*smooth(1.24,1,Math.hypot((z-wheel.z)/wheel.long,(Math.max(y,wheel.y)-wheel.y)/wheel.high))**2;
  // Below its middle the side panel leans in to the sill, but the bumper goes straight down.
  const archX = y => y<.40 ? .880 : lerp(.880,wide.flank(archZ(y),y)+.008,smooth(.40,.46,y));
  const sRear = y => sOf(2,archZ(y));

  // The bonnet of the body stays too high at its tip. The last part bends down to the real line.
  const TIP=-1.90, dip=clamp(hood(-2.056,0)-.570,0,.05);
  const lid = (z,x) => top(z,x)-dip*smooth(TIP,-2.05,z);

  // Which way the bonnet looks at x,z on the left half of the car, and the point h metres over it.
  const lidUp = (x,z) => { const h=.002; return S.unit([-(lid(z,x+h)-lid(z,Math.max(0,x-h)))/(h+Math.min(x,h)),1,-(lid(z+h,x)-lid(z-h,x))/(2*h)]); };
  const overLid = (x,z,h) => { const n=lidUp(x,z); return [x+n[0]*h,lid(z,x)+n[1]*h,z+n[2]*h]; };

  // ---- the lamp: its outline in the view from the front, with the depth of the edge -----------------
  // The outline was measured on one side only, so it is spread a little towards the middle.
  const spread = list => list.map(([x,...p])=>[x+.0135*clamp(1-(x-.264)/.539,0,1),...p]);
  const low = spread([[.264,.527,-2.062],[.268,.514,-2.066],[.278,.5065,-2.070],[.292,.5025,-2.072],[.322,.497,-2.069],[.372,.4945,-2.057],[.42,.4945,-2.043],
    [.50,.496,-2.015],[.557,.4985,-1.991],[.63,.503,-1.948],[.70,.508,-1.893],[.76,.511,-1.828],[.803,.5115,-1.768]]);
  const high = spread([[.264,.527],[.268,.544],[.278,.5605],[.294,.573],[.322,.5795],[.355,.587],[.389,.595],[.423,.6025],[.457,.609],[.543,.617],[.60,.6205],[.645,.6225],
    [.682,.6215],[.7177,.614],[.75,.602],[.775,.586],[.792,.565],[.801,.5425],[.803,.5115]]);
  const tipX=high[0][0], cornerX=.303;
  // Up to the corner of the bonnet the upper edge lies on the bonnet, then the wing tip follows it.
  const lampTop=[.653,-1.878];
  const onBody = (x,y) => { let a=nose, b=-1.6; for(let i=0;i<30;i++) { const m=(a+b)/2; if(lid(m,x)<y) a=m; else b=m; } return a; };
  const outerZ=[[.653,-1.878],[.69,-1.857],[.72,-1.838],[.75,-1.815],[.775,-1.790],[.792,-1.768],[.801,-1.759],[.803,-1.768]];
  const cornerZ=onBody(cornerX,read(high,cornerX)[1]);
  const upperZ = x => x<cornerX ? lerp(-2.062,cornerZ,(x-tipX)/(cornerX-tipX)) : x<=.653 ? onBody(x,read(high,x)[1]) : read(outerZ,x)[1];
  const highZ = high.map(([x,y])=>[x,y,upperZ(x)]);
  const lampZ = (x,y,d=0) => {
    const u=clamp(x,tipX+.0005,.8025), [,y0,z0]=read(low,u), [,y1,z1]=read(highZ,u), t=clamp((y-y0)/(y1-y0),-.2,1.2);
    return lerp(z0,z1,t)-.010*4*t*(1-t)*smooth(.28,.37,u)*smooth(.80,.72,u)+d;
  };
  const lampEdge = S.ccw([...low,...highZ.slice(1,-1).reverse()].map(p=>p.slice(0,2)));

  // ---- the line where the bumper ends: bonnet, inner tip and lower edge of the lamp, wing ---------------
  const bonnetZ = x => lerp(-2.066,cornerZ,(x/cornerX)**2);
  const seamY=.507;
  const browRise = s => lerp(.046,.052,smooth(.8,1.05,s));
  // Each entry is s, the point and the height of the flat part there. Under the bonnet the skin
  // climbs from that height to the point.
  const seam = range(13,i=>{ const x=cornerX*i/12, z=bonnetZ(x); return [x*.28/cornerX,x,lid(z,x),z,.490+.009*smooth(.2,cornerX,x)]; });
  const lowerS=[[.334,.331],[.383,.412],[.43,.470],[.50,.565],[.557,.647],[.63,.755],[.70,.862],[.76,.955],[.803,1.028]];
  // Next to the inner tip of the lamp the skin goes on under the lamp, a little lower than its edge, and climbs behind the glass.
  for(const [s,far,climb,down] of [[.331,.085,.083,.0012],[.352,.085,0,.0025],[.412,.05,0,.0025],[.445,.018,0,.0015]]) {
    const [,x,y,z]=read(low.slice(4).map(p=>[read(lowerS,p[0])[1],...p]),s), [,px,pz]=planAt(s), l=Math.hypot(x-px,z-pz);
    const flat=y-down+(y-down-S0-browRise(s))/l*far;
    seam.push([s,x+(x-px)/l*far,flat+climb,z+(z-pz)/l*far,flat]);
  }
  // From the corner of the bonnet to there the skin rises with the round edge of the lamp, or a pit stays open under it.
  seam[11][4]-=.0025; seam[12][4]+=.003;
  seam.splice(13,0,...[[.2,.007],[.5,.006]].map(([t,h])=>{ const q=mix(seam[12],seam[13],t); q[4]+=h; return q; }));
  for(const [x,y,z] of low.slice(6)) seam.push([read(lowerS,x)[1],x,y,z,y]);
  const wingFoot=[[.803,-1.768],[.826,-1.72],[.848,-1.665],[.866,-1.615],[archX(seamY),archZ(seamY)]];
  const sEnd=sRear(seamY);
  curve(wingFoot,4).slice(1).forEach(([x,z],i,all)=>seam.push([lerp(1.028,sEnd,(i+1)/all.length),x,seamY,z,seamY]));
  const seamAt = s => read(seam,s).slice(1,4);
  // The seam has corners. The round brow in front of it follows an even line instead.
  const evenSeam = (()=>{
    const step=.01, width=.055, value=s=>{ const q=read(seam,clamp(Math.abs(s),0,1.3)); if(s<0) q[1]=-q[1]; return q; };
    const rows=range(131,i=>{ let sum=0; const out=[0,0,0,0,0]; for(let j=-14;j<=14;j++) { const w=Math.exp(-((j*step/width)**2)/2); sum+=w; value(i*step+j*step).forEach((v,k)=>{ out[k]+=w*v; }); } return [i*step,...out.slice(1).map(v=>v/sum)]; });
    return s=>read(rows,s);
  })();

  // ---- openings, all in s and v ------------------------------------------------------------------------------
  // The mouth is an equalizer: rows of one height, each with its own length, and the skin follows their ends.
  // The lists run from the middle at the top round one half to the middle at the bottom.
  const PITCH=.027, MOUTH_LOW=.224, ROWS=[.300,.392,.455,.372,.418,.335]; // half lengths from the bottom row up
  const EDGE=.006, MOUTH_TOP=MOUTH_LOW+PITCH*ROWS.length;
  const steps = n => S.rounded([[0,MOUTH_TOP,0],...[...ROWS].reverse().flatMap((w,i)=>[0,1].map(k=>[w,MOUTH_TOP-(i+k)*PITCH,.0085])),[0,MOUTH_LOW,0]],n);
  const both = path => [...path,...path.slice(1,-1).reverse().map(([s,v])=>[-s,v])];
  const mouth = both(steps(4));
  // The duct for the brake is a soft square. Its corners are rounder than those of the mouth.
  const DUCT_EDGE=.010;
  const duct = n => S.ccw(S.rounded([[.560,.367,.050],[.738,.375,.058],[.728,.247,.058],[.566,.234,.050]],n));
  const ductLine = duct(6);
  // Between both a stepped groove takes up four rows of the mouth. From and to in s for each row, from the second row up.
  const GROOVE=[[.479,.524],[.479,.508],[.479,.531],[.443,.510]], GROOVE_LOW=MOUTH_LOW+PITCH, GROOVE_EDGE=.0035;
  const groove = n => { const y=i=>GROOVE_LOW+PITCH*i, side=j=>GROOVE.flatMap((r,i)=>[0,1].map(k=>[r[j],y(i+k),.0078]));
    return S.ccw(S.rounded([...side(1),...side(0).reverse()].filter((p,i,all)=>{ const a=all.at(i-1), b=all[(i+1)%all.length]; return a[0]!==p[0]||b[0]!==p[0]; }),n)); };
  const grooveLine = groove(4);

  // The front is one round shape like a pebble: widest at S0, and it curls under to its lower edge.
  const FOOT=.150;
  const round = (s,v) => {
    const t=Math.max(0,S0-v), c=clamp((FOOT+.032-v)/.032,0,1);
    return (-.80*t*t-.020*(1-Math.sqrt(1-.96*c*c)))*lerp(1,.30,smooth(.98,1.18,s));
  };
  // How far the skin stands out from the plan line. Every opening has a soft edge.
  const relief = (s,v) => {
    let d=round(s,v);
    if(s<.50&&v>MOUTH_LOW-.02&&v<MOUTH_TOP+.02) d-=soft(away([s,v],mouth),EDGE);
    if(s>.50&&s<.80&&v>.20) d-=soft(away([s,v],ductLine),DUCT_EDGE);
    if(s>.41&&s<.54&&v>.24&&v<.37) d-=soft(away([s,v],grooveLine),GROOVE_EDGE);
    return d;
  };
  const memo=new Map();
  const upper = s => {
    if(!memo.has(s)) {
      const u=seamAt(s), p=planAt(s), e=evenSeam(s), l=Math.hypot(e[1]-p[1],e[3]-p[2]), rho=Math.min(.56,.070/l);
      const base=read(seam,s)[4], rim=browRise(s);
      memo.set(s,{u,p,e,l,rho,rim,base,extra:u[1]-base,run:.078+l*(1-rho)*1.02+Math.max(0,u[1]-base)*.8});
    }
    return memo.get(s);
  };
  const place = (s,v,plain) => {
    if(v<=S0) return plain ? onPlan(s,v) : onPlan(s,v,relief(s,v));
    {
      const {u,p,e,l,rho,rim,base,extra,run}=upper(s), t=(v-S0)/run, k=.078/run;
      const angle=Math.min(1,t/k)*Math.PI/2, a=t<k ? 1-rho+rho*Math.cos(angle) : (1-rho)*(1-(t-k)/(1-k));
      // Behind the logo the nose is a flat steep panel under the bonnet, then it turns into the shelf.
      const w=1-Math.max(0,a*l/.047), fall=w>.25 ? w : Math.max(0,w+.25)**2;
      const k2=smooth(1-rho,.38,a), tilt=lerp(e[4],base,k2)-S0-rim;
      return [lerp(lerp(e[1],u[0],k2),p[1],a),S0+rim*Math.sin(angle)+tilt*(1-a)+extra*fall,lerp(lerp(e[3],u[2],k2),p[2],a)];
    }
  };
  const lift = ([s,v]) => {
    s=Math.abs(s);
    const q=place(s,v);
    // Near the wheel the skin runs exactly into the edge of the arch.
    const y=Math.min(q[1],seamY), last=sRear(y), w=smooth(last-.14,last,s);
    if(w>0) { const p=place(last,v,true); q[0]+=w*(archX(y)-p[0]); q[2]+=w*(archZ(y)-p[2]); }
    return q;
  };
  const normal = (s,v) => {
    const h=.0015, before=s<h ? S.mirror(lift([h-s,v])) : lift([s-h,v]), a=S.sub(lift([s+h,v]),before), b=S.sub(lift([s,v+h]),lift([s,v-h]));
    return S.unit(S.cross(b,a));
  };
  // The point of the skin in front of x,y, found step by step.
  const noseAt = (x,y) => {
    let s=.30, v=S0+.10;
    for(let i=0;i<25;i++) {
      const p=lift([s,v]), h=.001, a=lift([s+h,v]), b=lift([s,v+h]), ex=x-p[0], ey=y-p[1];
      const [ax,ay,bx,by]=[(a[0]-p[0])/h,(a[1]-p[1])/h,(b[0]-p[0])/h,(b[1]-p[1])/h], d=ax*by-ay*bx||1e-6;
      s=clamp(s+clamp((ex*by-ey*bx)/d,-.02,.02),.2,.5); v=clamp(v+clamp((ax*ey-ay*ex)/d,-.02,.02),S0,S0+upper(s).run);
    }
    return lift([s,v]);
  };
  // The point of the skin straight below or above x,z, for the part under the lamp.
  const shelfAt = (x,z) => {
    let s=.30, v=S0+.15;
    for(let i=0;i<60;i++) {
      const p=lift([s,v]), h=.0005, a=lift([s+h,v]), b=lift([s,v+h]), ex=x-p[0], ez=z-p[2];
      const [ax,az,bx,bz]=[(a[0]-p[0])/h,(a[2]-p[2])/h,(b[0]-p[0])/h,(b[2]-p[2])/h], d=ax*bz-az*bx||1e-6;
      s=clamp(s+clamp((ex*bz-ez*bx)/d,-.01,.01),.2,.6); v=clamp(v+clamp((ax*ez-az*ex)/d,-.01,.01),S0,S0+upper(s).run);
    }
    return lift([s,v]);
  };
  const lit = ([s,v]) => [...lift([s,v]),...normal(Math.abs(s),v)];
  const over = (s,v,d) => { const n=normal(Math.abs(s),v), p=lift([s,v]).map((x,i)=>x+n[i]*d); return s<0 ? S.mirror(p) : p; };

  // ---- the wing tip between lamp, bonnet and wheel --------------------------------------------------------------
  // It starts at the edge of the lamp and runs into the side panel along this line.
  const JOIN={top:-1.665, foot:archZ(seamY)};
  const panel = (z,y) => { // the side panel as shell.js builds it, with the flare at the wheel
    if(y<=wide.at(z)[2]) return [wide.flank(z,y)+flare(z,y),y,z];
    const arc=wide.shoulder(z), i=clamp(arc.findIndex(p=>p[1]>=y),1,arc.length-1);
    return mix(arc[i-1],arc[i],clamp((y-arc[i-1][1])/(arc[i][1]-arc[i-1][1]),0,1));
  };
  // u 0 at the bonnet, 1 at the seam above the bumper.
  const joinAt = (u,dz=0) => { const z=lerp(JOIN.top,JOIN.foot,u)+dz; return panel(z,lerp(at(z)[3]-.022,seamY,u)); };
  const outer = (()=>{ // the outer edge of the lamp, evenly spaced
    const pts=curve(highZ.filter(p=>p[0]>=.644).map((p,i)=>i?p:[lampTop[0],top(lampTop[1],lampTop[0]),lampTop[1]]),5), run=[0];
    pts.forEach((p,i)=>{ if(i) run.push(run[i-1]+Math.hypot(...S.sub(p,pts[i-1]))); });
    return u=>read(pts.map((p,i)=>[run[i]/run.at(-1),...p]),u).slice(1);
  })();
  const tip = (t,u) => {
    if(u<=0) { const z=lerp(lampTop[1],JOIN.top,t); return [at(z)[4],at(z)[3]-.022,z]; }
    if(u>=1) return seamAt(lerp(1.028,sEnd,t));
    const a=outer(u), b=joinAt(u), c=joinAt(u,.02), l=Math.hypot(...S.sub(b,a));
    const end=S.unit(S.sub(c,b)).map(v=>v*l), start=S.sub(b,a).map((v,i)=>v*[1.25,1,.9][i]);
    const h=[2*t**3-3*t*t+1,t**3-2*t*t+t,-2*t**3+3*t*t,t**3-t*t];
    const p=a.map((v,i)=>v*h[0]+start[i]*h[1]+b[i]*h[2]+end[i]*h[3]);
    // The first and last rows bend into the straight edges at bonnet and bumper.
    const near0=smooth(.22,0,u), near1=smooth(.30,0,1-u);
    if(near0>0) { const e=tip(t,0), f=mix(outer(0),joinAt(0),t); return p.map((v,i)=>v+(e[i]-f[i])*near0); }
    if(near1>0) { const e=tip(t,1), f=mix(outer(1),joinAt(1),t); return p.map((v,i)=>v+(e[i]-(tipEnd(t))[i])*near1); }
    return p;
  };
  const tipEnd = t => { // the curve above without the bend, right at the seam
    const a=outer(1), b=joinAt(1), c=joinAt(1,.02), l=Math.hypot(...S.sub(b,a));
    const end=S.unit(S.sub(c,b)).map(v=>v*l), start=S.sub(b,a).map((v,i)=>v*[1.25,1,.9][i]);
    const h=[2*t**3-3*t*t+1,t**3-2*t*t+t,-2*t**3+3*t*t,t**3-t*t];
    return a.map((v,i)=>v*h[0]+start[i]*h[1]+b[i]*h[2]+end[i]*h[3]);
  };

  // ---- openings of the panels behind, for shell.js ----------------------------------------------------------------
  // The straight box of the side panels ends at the wing tip, the bonnet at the lamps.
  const behind = [[nose-.3,-.1],[archZ(.1)+.0005,-.1],...range(18,i=>{ const y=lerp(wheel.y,seamY,i/17); return [archZ(y)+.0005,y]; }),
    ...range(12,i=>{ const p=joinAt(1-(i+1)/12); return [p[2],p[1]]; }),[JOIN.top,1.2],[nose-.3,1.2]];
  const lidEnd=(()=>{ let a=cornerX, b=.65; for(let i=0;i<30;i++) { const m=(a+b)/2; if(upperZ(m)<TIP) a=m; else b=m; } return a; })();
  const ahead = [[0,TIP],[lidEnd,TIP],...highZ.filter(p=>p[0]>lidEnd+.002&&p[0]<.65).map(p=>[p[0],p[2]]),[lampTop[0]+.0005,lampTop[1]],[1.2,lampTop[1]],[1.2,nose-.3],[0,nose-.3]];
  // The edge of the wing. The bonnet and the floor of the gap beside it end a little further in and stay whole.
  const beside = z => at(z)[4]-.0003;
  // The bonnet has two fields of louvres in rows of uneven length, like an equalizer that grows outwards from the middle.
  // One list for each row from the front one to the rear one, with the lengths of its louvres in millimetres.
  const VENT={x:.125,z:-1.650,pitch:.037,edge:.010,gap:.012,rows:[[104],[146,64],[66,118],[196,84],[92,148],[212,70],[76,108]]};
  const ventEnd = i => VENT.x+2*VENT.edge+VENT.rows[i].reduce((a,b)=>a+b/1000,0)+VENT.gap*(VENT.rows[i].length-1);
  // The stepped outline of a field in x and z, moved inwards by o.
  const ventLine = (o,r=0,n=0) => { const m=VENT.rows.length;
    const steps=S.inset(S.ccw([[VENT.x,VENT.z],...VENT.rows.flatMap((_,i)=>[0,1].map(k=>[ventEnd(i),VENT.z+VENT.pitch*(i+k)])),[VENT.x,VENT.z+VENT.pitch*m]]),o);
    return S.rounded(steps.map(p=>[...p,r]),n); };
  let pierced=false;
  const openings=[-1,1].flatMap(k=>[
    {path:behind,flat:p=>[p[2],p[1]],near:p=>p[0]*k>.30&&p[2]<-1.2&&(p[0]*k>beside(Math.max(nose,p[2]))||p[1]<.3)},
    {path:ventLine(.006).map(([x,z])=>[k*x,z]),flat:p=>[p[0],p[2]],near:p=>p[0]*k>-.01&&p[0]*k<.64&&p[1]>.64&&p[2]>-1.83&&p[2]<-1.20},
    {path:ahead.map(([x,z])=>[k*x,z]),flat:p=>[p[0],p[2]],near:p=>p[2]<-1.4&&p[1]>.45&&Math.abs(p[0])<at(Math.max(nose,p[2]))[4]+.004}]);
  // The panels of the shell go through here before they are added. Without that the
  // straight box of the side panels stands in front of the lamps.
  shape.cut = piece => { pierced=true; return pierce(piece,openings); };

  function frontEnd(detail) {
    const level={near:0,mid:1,far:2}[detail], pick=(...v)=>v[level], near=!level, far=level===2;
    const across=(a,b,n)=>range(n,i=>lerp(a,b,i/n)), upto=(a,b,n)=>range(n,i=>lerp(a,b,i/(n-1)));
    const finer=(path,step)=>path.flatMap((p,i)=>{
      if(i===path.length-1) return [p];
      const q=path[i+1], n=Math.max(1,Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/step));
      return across(0,1,n).map(t=>mix(p,q,t));
    });
    const half=(s,p)=>s<0?S.mirror(p):p;
    // A point at the plan line, d metres out from it and `back` metres straight back.
    const on=(s,v,d=0,back=0)=>half(s,onPlan(Math.abs(s),v,d,back));
    // The same, but measured from the skin without its openings.
    const behindSkin=(s,v,back,d=0)=>on(s,v,round(Math.abs(s),v)+d,back);
    const screw=(o,n,r=.0042,seg=pick(10,6,4))=>{ // round head with a socket, standing on o and looking along n
      const U=S.unit(S.cross(Math.abs(n[1])<.9?[0,1,0]:[1,0,0],n)), V=S.cross(n,U), place=([a,b,c])=>o.map((v,i)=>v+n[i]*a+U[i]*b+V[i]*c);
      return S.lathe(near?[[0,r*1.75],[.0021,r*1.7],[.0022,r],[.0042,r*.86],[.0045,r*.55],[.0026,r*.5],[.0026,.0001]]:[[0,r*1.5],[.0032,r],[.0034,.0001]],seg,{place});
    };

    // ---- bumper --------------------------------------------------------------------------------------------------
    const topV=s=>S0+upper(s).run;
    const vAt=(s,y)=>{ if(y<=S0) return y; let a=S0, b=topV(s); for(let i=0;i<20;i++) { const m=(a+b)/2; if(lift([s,m])[1]<y) a=m; else b=m; } return a; }; // the v at a height
    const endS=v=>v<=S0 ? sRear(v) : sRear(Math.min(seamY,lift([sEnd,Math.min(v,topV(sEnd))])[1]));
    const cols=[...across(0,.52,pick(17,10,6)),...across(.52,.80,pick(14,8,4)),...across(.80,sRear(FOOT)-.01,pick(14,8,4))];
    const topS=[...across(0,.366,pick(11,8,5)),...across(.366,sEnd,pick(35,22,12)),sEnd,.28].sort((a,b)=>a-b); // the bonnet ends at .28
    // An opening gets a collar of even strips along its edge, so the light runs smoothly over the soft radius.
    // It returns the outer line of the collar for the skin, the inner line for the walls, and the strips.
    const collar=(path,wide,closed,steps=pick([0,.10,.24,.42,.68,1],[0,.35,1],[0,1]))=>{
      const n=path.length, at=i=>closed ? path[(i+n)%n] : i<0 ? [-path[1][0],path[1][1]] : i>=n ? [-path[n-2][0],path[n-2][1]] : path[i];
      const out=path.map((p,i)=>{ const a=at(i-1), b=at(i+1), e=S.unit([p[0]-a[0],p[1]-a[1],0]), f=S.unit([b[0]-p[0],b[1]-p[1],0]), x=-e[1]-f[1], y=e[0]+f[0], k=2/Math.max(.5,x*x+y*y); return [x*k,y*k]; });
      const way=closed&&S.ccw(path)===path ? -1 : 1, row=t=>path.map((p,i)=>[p[0]+out[i][0]*wide*t*way,p[1]+out[i][1]*wide*t*way]);
      const rows=steps.map(row), ends=r=>closed?[...r,r[0]]:r;
      return {path:rows.at(-1),strips:loft(rows.map(r=>ends(r).map(p=>lit(p))),{closed:false}).facing([0,.1,-1])};
    };
    const mouthHalf=finer(steps(pick(4,2,1)),pick(.022,.045,.12)), ductPath=duct(pick(7,4,2));
    const lips=collar(mouthHalf,.0056,false), brim=collar(ductPath,.0118,true);
    const groovePath=finer([...groove(pick(3,1,1)),groove(pick(3,1,1))[0]],pick(.012,.014,.03)).slice(0,-1), ditch=far ? null : collar(groovePath,.0045,true,pick([0,.22,.55,1],[0,1]));
    const foot=[...cols,sRear(FOOT)].map(s=>[s,FOOT]);
    const clear=pick(.009,.014,.03);
    // The heights of the points above one place of the plan line. The edges in the middle and at the wheel use
    // the same ones, or the light would jump there.
    const heights=pick([.153,.157,.162,.168,.175,.183,.194,.208,.225,.245,.27,.295,.32,.345,.37,.395],[.157,.168,.183,.21,.25,.30,.35,.39],[.170,.21,.30]);
    const rowsAt=s=>[...heights,
      // Close rows where the front rolls over to the shelf below the lamps, there the light changes most,
      ...pick([0,.009,.018,.027,.037,.047,.057,.067,.078],[0,.018,.037,.057,.078],[0,.04,.078]).map(d=>S0+d),
      ...pick([.3,.65],[.5],[]).map(t=>lerp(S0+.080,topV(s)-.088,t)),
      // and where the flat shelf bends up to the bonnet.
      ...pick([.088,.078,.069,.060,.050,.034,.017],[.080,.060,.030],[.065]).map(d=>topV(s)-d).filter(v=>v>S0+.085)];
    const rearV=rowsAt(sEnd).filter(v=>v<topV(sEnd)-.004), middle=rowsAt(0).sort((a,b)=>b-a), lipTop=lips.path[0][1], lipLow=lips.path.at(-1)[1];
    const main=skin({
      rim:[...foot,...rearV.map(v=>[endS(v),v]),...topS.slice().reverse().map(s=>[s,topV(s)]),...middle.filter(v=>v>lipTop+.004).map(v=>[0,v]),
        ...lips.path,...middle.filter(v=>v<lipLow-.004).map(v=>[0,v])],
      holes:[{path:brim.path},...(ditch?[{path:ditch.path}]:[])],lift:lit,gap:pick(.005,.010,.02),squeeze:.5,
      spots:cols.slice(1).flatMap(s=>rowsAt(s).map(v=>[s,v])).filter(p=>away(p,mouth)>.0072+clear)}).facing(p=>[p[0]*.6,.2,-1]);
    // Above the inner tip the skin would cover the glass, so it is cut along the lamp, and beyond the corner of the
    // bonnet everything above the lamp goes. The cut lies a little outside the edge, under the rubber collar.
    const above=p=>p[0]>cornerX+.004&&p[1]>.54;
    // Below the lamp the cut is right at the edge, so the skin goes on a little under the glass.
    const lampCut=S.inset(lampEdge,-.0009).flatMap((p,i,all)=>{
      if(!above(p)) return [p[1]<.53 ? mix(p,lampEdge[i],smooth(.306,.33,p[0])) : p];
      const next=all[(i+1)%all.length], x=cornerX-.0015, up=[p[0],p[1]+.04];
      return above(next) ? [up] : [up,[x,up[1]],[x,lerp(p[1],next[1],(x-p[0])/(next[0]-p[0]))]];
    });
    const flat=pierce(new Shape().add([main,lips.strips,brim.strips,...(ditch?[ditch.strips]:[])]),
      [{path:lampCut,flat:p=>[p[0],p[1]],near:p=>p[0]<.46&&p[1]>.48}]);
    add('NOSE',new Shape(),'paint',null,shaded(new Shape().add([flat,mirrored(flat)]),around));
    // Every free edge turns inwards, so the bumper has a thickness from all sides.
    const hem=[sheet(foot.map(([s,v])=>{ const p=lift([s,v]), [a,b]=outward(s); return [[0,0],[-.004,-.003],[-.012,-.004],[-.05,-.002]].map(([o,y])=>[p[0]+a*o,p[1]+y,p[2]+b*o]); }),{out:[0,-1,0]}),
      sheet([FOOT,...rearV].map(v=>{ const p=lift([endS(v),v]); return [p,[p[0]-.009,p[1],p[2]-.0015],[p[0]-.05,p[1],p[2]-.0015]]; }),{out:[0,0,1]}),
      sheet(topS.filter(s=>s>=.47).map(s=>{ const p=lift([s,topV(s)]), n=normal(s,topV(s)-.002); return [p,p.map((v,i)=>v-n[i]*.012)]; }),{out:[.2,.6,-.2]}),
      // Towards the bonnet the edge folds down into the gap.
      sheet(topS.filter(s=>s<=.28).map(s=>{ const p=lift([s,topV(s)]); return [p,[p[0],p[1]-.0012,p[2]+.0010],[p[0],p[1]-.012,p[2]+.0012]]; }),{out:[0,.3,1]})];
    add('NOSE_EDGES',pair(new Shape().add(hem)),'paint',p=>around([p])[0],{crease:60});
    // The floor closes the bumper from below, back to the wheels. It drops at once below the under pan of the car.
    add('NOSE_FLOOR',pair(sheet(foot.map(([s,v])=>{ const q=on(s,v-.0025,round(s,v)-.045); return [q,[q[0]*.97,.123,q[2]+.05],[Math.min(q[0]*.97,.49),.123,-1.62]]; }),{out:[0,-1,0]})),'black');
    // A wall behind the bumper, so that nobody looks into it past the wheel.
    add('NOSE_WALL',sheet([FOOT-.001,.29,.415].map(y=>[-1,1].map(k=>[k*(archX(y)-.03),y,-1.645])),{out:[0,0,1]}),'black');

    // ---- wing tip ---------------------------------------------------------------------------------------------------
    const rows=pick(17,11,11), wideRow=pick(22,11,6); // with fewer rows a gap opens at the bent joint to the side panel
    // The points carry the normal of the true surface, at the rear edge that of the side panel. So the light runs on over the joint.
    const litTip=(t,u)=>{
      const h=.004, w=Math.max(u,.03), u0=w-h, u1=Math.min(1,w+h), end=t>=1; // the very edge at the bonnet bends too sharply to measure there
      const a=end ? S.sub(joinAt(w,h),joinAt(w,-h)) : S.sub(tip(t+h,w),tip(Math.max(0,t-h),w)), b=end ? S.sub(joinAt(u1),joinAt(u0)) : S.sub(tip(t,u1),tip(t,u0));
      const n=S.unit(S.cross(a,b)); return [...tip(t,u),...(n[0]<0 ? n.map(v=>-v) : n)];
    };
    // The last points go on under the side panel, beside the bonnet a little outwards, clear of the gap there.
    const wing=loft(range(rows,i=>{ const u=i/(rows-1), p=range(wideRow,j=>litTip(j/(wideRow-1),u)), q=joinAt(u,.008), n=p.at(-1).slice(3); return [...p,[...q.map((v,j)=>v-n[j]*.003+(j?0:.004*smooth(.1,0,u))),...n]]; }),{closed:false}).facing([1,.4,-.2]);
    add('WING_TIPS',new Shape(),'paint',null,shaded(new Shape().add([wing,mirrored(wing)]),three=>three.map(sideUV)));
    add('BUMPER_SEAM',pair(line(across(1.028,sEnd,pick(10,6,4)).concat(sEnd).map(s=>{ const q=seamAt(s); return [q[0]+.0004,q[1],q[2]-.0002]; }),.0022,pick(5,4,3))),'black');

    // A rubber ring over two buttons pulls bumper and wing together, so the bumper comes off without tools.
    if(!far) {
      const s=1.105, t=(s-1.028)/(sEnd-1.028), g=S.sub(tip(t+.02,.84),tip(t-.02,.84)), h=S.sub(tip(t,.80),tip(t,.88));
      const onNose=over(s,vAt(s,seamY-.020),0), onWing=tip(t,.84), n=S.unit(S.add(normal(s,vAt(s,seamY-.020)),S.unit(S.cross(h,g)).map((v,i,a)=>a[0]<0?-v:v)));
      const U=S.unit(S.sub(onWing,onNose)), W=S.unit(S.cross(n,U)), knob=o=>S.lathe([[-.002,.0042],[.0030,.0040],[.0048,.0072],[.0064,.0070],[.0074,.0050],[.0076,.0001]],pick(14,7),{place:([a,b,c])=>o.map((v,i)=>v+n[i]*a+U[i]*b+W[i]*c)});
      add('BUMPER_BUTTONS',pair(new Shape().add([knob(onNose),knob(onWing)])),'alu');
      const loop=[[onWing,0],[onNose,Math.PI]].flatMap(([o,turn])=>range(pick(9,5),(i,k)=>{ const a=turn-Math.PI/2+Math.PI*i/(k-1); return o.map((v,j)=>v+n[j]*.0024+(U[j]*Math.cos(a)+W[j]*Math.sin(a))*.0054); }));
      add('BUMPER_BANDS',pair(S.tube(loop,.0015,{seg:pick(6,4),closed:true})),'paint',MINT);
    }

    bonnetEdge(level,pick,across,screw);
    bonnetVents(level,pick,finer);
    // A flat bar with round ends, the same in mouth and groove: from s on, in the middle of the row at v.
    const HIGH=.0062; // half its thickness
    const section=pick([[-.0006,-.62],[-.0006,.62],[.0022,1],[.0100,1],[.0250,.52],[.0250,-.42],[.0100,-.86],[.0022,-1]],[[0,-1],[0,1],[.022,.5],[.022,-.5]],[[0,-1],[0,1]]);
    const bar=(s,long,v,deep,edge)=>{
      const n=Math.max(2,Math.round(long/pick(.03,.06,.2))+1), cut=pick([[0,.45],[.0022,.86],[.0055,1]],[[0,1]],[[0,1]]);
      const at=[...cut.map(([a,h])=>[s+a,h]),...upto(s,s+long,n).slice(1,-1).map(a=>[a,1]),...cut.map(([a,h])=>[s+long-a,h]).reverse()];
      const rows=at.map(([a,h])=>section.map(([b,y])=>behindSkin(a,v+y*h*HIGH,deep+b,-edge)));
      return far ? loft(rows,{closed:false}).facing([0,0,-1]) : loft(rows).solid();
    };
    mouthParts(level,pick,{half,upto,behindSkin,mouthHalf,bar});
    grooveParts(level,pick,{groovePath,behindSkin,bar});
    brakeDuct(level,pick,{ductPath,screw});
    splitter(level,pick,{on,across,upto,screw});
    frontStrap(level,pick,{on,screw});
    divePlanes(level,pick,{on,upto,screw});
    ventVanes(level,pick);
    skirts(level,pick,{upto,screw});

    // ---- side marker: three short bars, each in its own black tray ------------------------------------------------------
    const mark=sOf(2,-1.827), bezel=[], lens=[];
    [[.418,.092],[.3995,.066],[.381,.038]].forEach(([v0,long])=>{
      const from=mark-.050, bar=o=>S.ccw(S.roundRect(long+2*o,.0115+2*o,.0045+o,pick(4,2,1))).map(([a,b])=>[from+long/2+a,v0+b]);
      const row=(o,d)=>bar(o).map(([s,v])=>over(s,v,d));
      bezel.push(loft(pick([[.0022,-.001],[.0020,.0024],[.0010,.0032],[.0002,.0026],[.0001,.001]],[[.0022,-.001],[.0018,.0030],[.0002,.0024]],[[.0022,-.001],[.0002,.0028]]).map(([o,d])=>row(o,d)),{caps:false}).facing([1,0,0]));
      lens.push(loft([...pick([[0,.0012],[-.0004,.0040],[-.0018,.0052]],[[0,.0012],[-.0010,.0050]],[[0,.0022]]),[-.0038,.0056]].map(([o,d])=>row(o,d)),{caps:[false,true]}).facing([1,0,0]));
    });
    add('MARKER_BEZEL',pair(new Shape().add(bezel)),'gasket');
    add('MARKER',pair(new Shape().add(lens)),'amber',null,{lamp:'side'});

    // ---- artwork on the nose ---------------------------------------------------------------------------------------------------
    // The rows are even in height, so that the letters keep their shape in the view from the front.
    const stamp=(name,s0,s1,y0,y1,t0,t1)=>{
      // Every point has the normal of the skin, or the sticker would show its own reflection.
      const n=pick(25,13,7), k=pick(15,8,4), film={positions:[],normals:[],uvs:[],indices:[]};
      range(n,i=>range(k,j=>{
        const s=lerp(s0,s1,i/(n-1)), v=vAt(Math.abs(s),lerp(y0,y1,j/(k-1))), m=normal(Math.abs(s),v), a=i*k+j;
        film.positions.push(...over(s,v,pick(.0020,.0030,.0036))); film.normals.push(...(s<0 ? S.mirror(m) : m)); film.uvs.push(...decal(name,i/(n-1),lerp(t1,t0,j/(k-1))));
        if(i<n-1&&j<k-1) film.indices.push(a,a+1,a+k+1,a,a+k+1,a+k);
      }));
      add(name,new Shape(),'paint',null,film);
    };
    stamp('robo',-.200,.193,.4860,.5545,.17,.82); // the cell has empty strips above and below the word
    stamp('third',.598,.700,.3985,.4190,.08,.92); // a small sticker over the brake duct, on the car's left only

    lamps(pick);
  }

  // Front edge of the bonnet, its gap to the nose and two flush latches. The large part of the bonnet is in shell.js.
  function bonnetEdge(level,pick,across,screw) {
    const GAP=.0045, open=x=>GAP*smooth(cornerX,cornerX-.02,x); // the gap closes where the lamp begins
    const front=x=>x<=cornerX ? bonnetZ(x)+open(x) : upperZ(x);
    const acrossLid=[...across(0,cornerX,pick(12,6,3)),...across(cornerX,lidEnd,pick(16,8,4)),lidEnd];
    const lidRow=x=>range(pick(11,6,3),(j,n)=>{ const z=lerp(front(x),TIP,j/(n-1)); return [x,lid(z,x),z,...lidUp(x,z)]; });
    const lidHalf=loft(acrossLid.map(lidRow),{closed:false}).facing([0,1,0]);
    add('BONNET_TIP',new Shape(),'paint',null,shaded(new Shape().add([lidHalf,mirrored(lidHalf)]),three=>three.map(hoodUV)));
    const xs=range(pick(25,13,7),(i,n)=>lerp(-cornerX,cornerX,i/(n-1))), edge=(x,dy,dz)=>{ const z=front(Math.abs(x)); return [x,lid(z,x)+dy,z+dz]; };
    add('BONNET_HEM',sheet(xs.map(x=>[edge(x,0,0),edge(x,-.0012,-.0010),edge(x,-.011,-.0012)]),{out:[0,-.2,-1]}),'paint',hoodUV);
    // Rubber lies at the bottom of the gap.
    add('BONNET_GAP',sheet(xs.map(x=>{ const z=bonnetZ(Math.abs(x)); return [[x,lid(z,x)-.0085,z-.001],[x,lid(z,x)-.0070,z+GAP*.5],[x,lid(z,x)-.0085,z+GAP+.002]]; }),{out:[0,1,0]}),'black');
    if(level===2) return;
    // A latch is a tray in the skin with a lever along the car and a round button at its front end.
    const X=.225, Z=-1.975, n=lidUp(X,Z), U=S.unit(S.cross(n,[0,0,-1])), V=S.cross(U,n), o=[X,lid(Z,X),Z];
    const place=([a,b,c])=>{ const p=o.map((v,i)=>v+U[i]*a+V[i]*b); p[1]=lid(p[2],p[0]); return p.map((v,i)=>v+n[i]*c); };
    const plateOf=(w,h,r,cx,cy,d0,d1,bevel)=>plate(S.roundRect(w,h,r,pick(5,3,2)).map(([a,b])=>[a+cx,b+cy]),d1-d0,{bevel,steps:pick(2,1,1),back:false,place:([a,b,c])=>place([a,b,c+d0])}).facing(n);
    add('LATCHES',pair(new Shape().add([plateOf(.034,.094,.011,0,0,-.001,.0022,.0010)])),'gasket');
    add('LATCH_LEVERS',pair(new Shape().add([plateOf(.022,.058,.005,0,-.010,.002,.0052,.0012),...(level?[]:[.0400,-.0418].map(b=>screw(place([0,b,.0020]),n,.0019)))])),'lead');
    add('LATCH_BUTTONS',pair(plateOf(.016,.011,.0045,0,.0275,.002,.0046,.0010)),'paint',MINT);
  }

  // A field of louvres: a flat panel in a narrow frame, every louvre pressed up out of it and open to the rear, where hot
  // air leaves. The bonnet has a hole under the panel, a dark tray lies below it.
  function bonnetVents(level,pick,finer) {
    const near=!level, far=level===2, LIFT=.0028, HIGH=.0100, LONG=.024, LIP=.0022, { x:X, z:Z, pitch, rows }=VENT;
    const top=[], edges=[], dark=[], cuts=[];
    if(far) { // from far away each row is one step
      rows.forEach((_,i)=>{
        const xs=[0,.5,1].map(t=>lerp(X-.005,ventEnd(i)+.005,t)), z=Z+pitch*i, row=(q,h)=>xs.map(x=>overLid(x,q,h));
        // Every step reaches a little under the one in front of it, so no gap opens between them.
        top.push(sheet([row(z-.002,LIFT-.001),row(z+.028,LIFT+HIGH*.8)],{out:[0,1,0]}));
        edges.push(sheet([row(z+.028,LIFT+HIGH*.8),row(z+.031,LIFT+HIGH*.8)],{out:[0,1,0]}));
        dark.push(sheet([row(z+.031,LIFT+HIGH*.8),row(z+pitch,LIFT)],{out:[0,.3,1]}));
      });
      add('BONNET_VENT_EDGES',pair(new Shape().add(edges)),'paint',MINT);
      add('BONNET_VENTS',pair(new Shape().add(top)),'lead',null,{crease:20});
      add('BONNET_VENT_TRAY',pair(new Shape().add(dark)),'dark');
      return;
    }
    rows.forEach((list,i)=>{
      let a=X+VENT.edge;
      for(const mm of list) {
        const b=a+mm/1000, z0=Z+pitch*i+.0065, ends=pick([0,.0018,.0052,.0108,.0180],[0,.006,.018]), n=Math.max(1,Math.round((b-a-.036)/pick(.022,.06)));
        const xs=[...ends.map(d=>a+d),...range(n-1,k=>lerp(a+.018,b-.018,(k+1)/n)),...ends.map(d=>b-d).reverse()];
        // The ends are round, so a louvre closes to both sides.
        const rise=x=>{ const t=Math.min(1,(Math.min(x-a,b-x))/.018); return HIGH*Math.sqrt(Math.max(0,1-(1-t)**2)); };
        const ts=[0,pick(.42,.5),1-LIP/LONG], up=(x,t,d=0)=>overLid(x,z0+LONG*t,LIFT+rise(x)*(Math.sin(t*Math.PI/2)-d));
        top.push(loft(xs.map(x=>ts.map(t=>up(x,t))),{closed:false}).facing([0,1,0]));
        edges.push(loft(xs.map(x=>[up(x,ts.at(-1)),up(x,1),up(x,1,.17)]),{closed:false}).facing([0,1,.6]));
        // From behind one looks up under the louvre as well, so it has a dark inside.
        if(near) dark.push(loft([xs[0],xs[2],xs[xs.length>>1],xs.at(-3),b].map(x=>[up(x,1,.17),overLid(x,z0+.0015,LIFT-.0030)]),{closed:false}).facing([0,-.5,1]));
        if(near) cuts.push(S.ccw([...xs.map(x=>[x,z0]),...ts.slice(1).map(t=>[b,z0+LONG*t]),...xs.slice().reverse().map(x=>[x,z0+LONG]),...ts.slice(1).reverse().map(t=>[a,z0+LONG*t])]));
        else dark.push(loft(xs.map(x=>[up(x,1,.17),overLid(x,z0+LONG+.0010,LIFT+.0004)]),{closed:false}).facing([0,0,1]));
        a=b+VENT.gap;
      }
    });
    const line=ventLine(-.005,.0085,pick(3,1)), rim=finer([...line,line[0]],pick(.022,.05)).slice(0,-1);
    top.push(skin({rim,holes:cuts.map(path=>({path})),gap:.012,spots:near?[]:range(8*5,i=>[X+.05*(i%8+.5),Z+.052*(Math.floor(i/8)+.5)]),lift:([x,z])=>overLid(x,z,LIFT)}).facing([0,1,0]));
    add('BONNET_VENTS',pair(new Shape().add(top)),'lead',null,{crease:26});
    add('BONNET_VENT_EDGES',pair(new Shape().add(edges)),'paint',MINT,{crease:40});
    const section=pick([[-.0046,-.0008],[-.0042,.0036],[-.0024,.0050],[.0024,.0050],[.0042,.0036]],[[-.0046,-.0008],[-.0030,.0056],[.0042,.0050]]);
    const round=ventLine(-.005,.0085,pick(2,1)), path=finer([...round,round[0]],pick(.060,.080)).slice(0,-1);
    add('BONNET_VENT_FRAME',pair(loft(section.map(([o,h])=>S.inset(path,o).map(([x,z])=>overLid(x,z,h))),{caps:false}).facing([0,1,0])),'gasket',null,{crease:50});
    if(near) {
      const hole=finer([...ventLine(.0045),ventLine(.0045)[0]],.05).slice(0,-1);
      dark.push(loft([-.0008,-.045].map(h=>hole.map(([x,z])=>overLid(x,z,h))),{caps:[false,true]}).flip());
      const studs=rows.map((_,i)=>[i%2 ? ventEnd(i)-.0050 : X+.0050,Z+pitch*(i+.5)]).map(([x,z])=>{ const o=overLid(x,z,LIFT), n=lidUp(x,z), U=S.unit(S.cross(n,[0,0,1])), V=S.cross(n,U);
        return S.lathe([[-.0004,.0042],[.0016,.0036],[.0024,.0001]],8,{place:([a,b,c])=>o.map((v,j)=>v+n[j]*a+U[j]*b+V[j]*c)}); });
      add('BONNET_VENT_STUDS',pair(new Shape().add(studs)),'alu');
    }
    add('BONNET_VENT_TRAY',pair(new Shape().add(dark)),'dark');
  }

  // Everything inside the mouth: walls, bars, mesh and the cooler behind it.
  function mouthParts(level,pick,{half,upto,behindSkin,mouthHalf,bar}) {
    const near=!level, far=level===2, COOL=-2.108; // the flat front of the cooler
    const loop=both(mouthHalf), rowOf=b=>loop.map(([s,v])=>behindSkin(s,v,b,-EDGE));
    // The lip starts at the very points of the skin, or a hair-thin slit stays open between them.
    add('MOUTH_LIP',loft([loop.map(([s,v])=>half(s,lift([Math.abs(s),v]))),rowOf(.012)],{caps:false}).flip(),'paint',p=>around([p])[0]);
    add('MOUTH_WALL',loft([rowOf(.012),loop.map(([s,v])=>{ const p=behindSkin(s,v,.012,-EDGE); return [p[0],p[1],COOL]; })],{caps:false}).flip(),'black');
    // The bars, from the bottom row up. The numbers are lengths in millimetres from the car's right to its left,
    // the last length on each side is the peak, drawn in mint.
    const lengths=[[34,92,48,140,66,104,38],[52,70,164,40,118,86,60,46],[38,120,58,88,176,46,110,72,56],[44,60,132,96,54,150,40],[56,104,42,70,128,190,50,36],[36,150,64,52,96,120,42]];
    const GAP=.010, bars=[], peaks=[], rails=[];
    ROWS.forEach((w,i)=>{
      const v=MOUTH_LOW+PITCH*(i+.5), list=lengths[i], room=2*w-.012-GAP*(list.length-1), ends=list[0]+list.at(-1), middle=list.reduce((a,b)=>a+b,0)-ends;
      let s=-w+.006;
      list.forEach((mm,k)=>{
        const peak=!k||k===list.length-1, long=peak ? mm/1000 : mm/middle*(room-ends/1000);
        (peak?peaks:bars).push(bar(s,long,v,.011,EDGE));
        s+=long+GAP;
      });
      if(!far) rails.push(loft(upto(-w,w,pick(18,9,2)).map(a=>[[.0355,-.004],[.0355,.004],[.0415,.004],[.0415,-.004]].map(([b,y])=>behindSkin(a,v+y,b,-EDGE)))));
    });
    add('MOUTH_BARS',new Shape().add(bars),'lead');
    add('MOUTH_PEAKS',new Shape().add(peaks),'paint',MINT);
    if(!far) {
      // Upright ribs carry the bars. Each one stands only where the rows are long enough.
      for(const a of [.115,.262,.352]) for(const k of [-1,1]) {
        const ok=ROWS.map((w,i)=>w>a+.01?i:-1).filter(i=>i>=0), y0=MOUTH_LOW+PITCH*ok[0], y1=MOUTH_LOW+PITCH*(ok.at(-1)+1);
        rails.push(loft(upto(y0,y1,pick(7,4,2)).map(v=>[[-.0025,.030],[.0025,.030],[.0025,.046],[-.0025,.046]].map(([o,b])=>behindSkin(k*(a+o),v,b,-EDGE)))));
      }
      add('MOUTH_RIBS',rails,'gasket');
    }
    // The mesh: straight wires, each cut at the walls of the mouth.
    const inMouth=([s,v])=>{ const i=Math.floor((v-MOUTH_LOW)/PITCH); return i>=0&&i<ROWS.length&&Math.abs(s)<ROWS[i]; };
    if(near) {
      const wires=[], step=.0135;
      for(const k of [-1,1]) for(let c=-.60;c<.60;c+=step) {
        let run=[];
        const end=()=>{ if(run.length>2) wires.push(line([run[0],...(run.length>18?[mix(run[0],run.at(-1),.5)]:[]),run.at(-1)].map(([s,v])=>behindSkin(s,v,.050-k*.0007,-EDGE)),.00125,3)); run=[]; };
        for(let j=0;j<=54;j++) { const v=lerp(MOUTH_LOW+.0004,MOUTH_TOP-.0004,j/54), p=[c+k*(v-.305)*.8,v]; if(inMouth(p)) run.push(p); else end(); }
        end();
      }
      add('GRILLE_MESH',wires,'gasket');
    }
    // The cooler: a dark core with flat tubes, a tank at each end.
    const X=.375, y0=MOUTH_LOW-.01, y1=MOUTH_TOP+.01, dark=[], tubes=[];
    dark.push(sheet([[-.47,.47].map(x=>[x,y0,COOL]),[-.47,.47].map(x=>[x,y1,COOL])],{out:[0,0,-1]}));
    add('COOLER',dark,'dark',near?null:p=>spotOn('grille',clamp(.5+p[0],0,1),clamp((y1-p[1])/.19,0,1)));
    if(!far) {
      for(let y=y0+.0035;y<y1;y+=pick(.0125,.025)) tubes.push(S.box(2*X,.0052,.006,{place:S.move(0,y,COOL-.004)}));
      if(near) for(let i=0,y=y0+.0035;y<y1-.012;y+=.0125,i++) { // fins as one folded strip between two tubes
        const fold=range(126,j=>[lerp(-X,X,j/125),y+(j%2?.0030:.0095),COOL-.0022]);
        tubes.push(sheet([fold,fold.map(p=>[p[0],p[1]+.0014,p[2]])],{out:[0,0,-1]}));
      }
      for(const k of [-1,1]) tubes.push(S.box(.080,y1-y0-.004,.016,{bevel:.006,steps:pick(2,1),place:S.move(k*(X+.042),(y0+y1)/2,COOL-.004)}));
      add('COOLER_TUBES',tubes,'alu');
      coolerParts(level,pick,COOL-.007);
    }
  }

  // What stands in front of the cooler: our name sprayed on through a stencil, and a hose with clamps at each end.
  function coolerParts(level,pick,front) {
    if(level>1) return;
    // Each letter is a few strokes in a box of 1 by 1, with the small bridges of a stencil. x0, y0, x1, y1.
    const S1=[[0,.80,1,1],[0,.56,.25,.76],[0,.40,1,.56],[.75,.20,1,.36],[0,0,1,.20]], T=[[0,.80,1,1],[.37,0,.63,.76]], A=[[0,0,.25,1],[.75,0,1,1],[.29,.80,.71,1],[.29,.34,.71,.52]], I=[[.0,0,1,1]], C=[[.29,.80,1,1],[0,0,.25,1],[.29,0,1,.20]];
    const HIGH=.118, WIDE=.074, y0=.246, film=new Shape(); let x=-.283;
    for(const [strokes,w] of [[S1,WIDE],[T,WIDE],[A,WIDE],[T,WIDE],[I,.022],[C,WIDE]]) {
      for(const [a,b,c,d] of strokes) film.add(new Shape().quad(...[[a,b],[c,b],[c,d],[a,d]].map(([u,v])=>[x+u*w,y0+v*HIGH,front-.0019])).facing([0,0,-1])); // each one by itself: facing() turns the whole shape
      x+=w+.039;
    }
    add('COOLER_NAME',film,'paint',MINT);
    const hoses=[], clamps=[], seg=pick(18,8), R=.0125;
    for(const k of [-1,1]) {
      const X=k*.420, z=front-R-.0035; // it runs up in front of the tank and is held by two bands
      hoses.push(S.tube(curve([[X-k*.006,.225,z],[X,.262,z],[X,.300,z-.001],[X,.338,z],[X-k*.008,.385,z]],pick(5,2)),t=>R+(level?0:.0008*Math.sin(t*46)),{seg}));
      for(const y of [.2615,.3415]) { const at=onto([X,y,z],[0,1,0]); clamps.push(S.lathe([[-.0040,R],[-.0040,R+.0016],[.0040,R+.0016],[.0040,R]],seg,{place:at}));
        if(!level) clamps.push(S.box(.0085,.0075,.0110,{bevel:.0010,place:([a,b,c])=>[X+k*.004+c,y+b,z-R-.0030+a*.6]})); }
    }
    add('COOLER_HOSES',hoses,'teal'); add('COOLER_CLAMPS',clamps,'polish',null,{crease:40});
  }

  // A strap to pull the car out: a loop of fabric below the mouth, on the car's right, held by a plate with two screws.
  function frontStrap(level,pick,{on,screw}) {
    if(level>1) return;
    // Below its middle it hangs straight down, there the bumper falls away from it.
    const s0=-.150, W=.032, p=(a,v,d)=>on(s0+a,v,round(Math.abs(s0),Math.max(v,.186))+d);
    const line=curve([[.2045,-.004],[.2040,.0040],[.1985,.0150],[.1840,.0205],[.1640,.0212],[.1470,.0200],[.1395,.0160],[.1450,.0120],[.1620,.0118],[.1800,.0110],[.1885,.0065],[.1905,-.004]],pick(4,2));
    add('FRONT_STRAP',S.loft(line.map(([v,d],i)=>{ const a=line[Math.max(0,i-1)], b=line[Math.min(line.length-1,i+1)], l=Math.hypot(b[0]-a[0],b[1]-a[1]), n=[(b[1]-a[1])/l*.0011,-(b[0]-a[0])/l*.0011];
      return [[-W/2,1],[W/2,1],[W/2,-1],[-W/2,-1]].map(([a_,k])=>p(a_,v+n[0]*k,d+n[1]*k)); })).solid(),'paint',PINK,{crease:30});
    const out=S.unit(S.sub(p(0,.197,.01),p(0,.197,0)));
    const frame=o=>S.roundRect(.058-2*o,.026-2*o,.006,pick(4,2)).map(([a,b])=>[a,.1975+b]), hole=S.roundRect(W+.003,.0165,.0015,2).map(([a,b])=>[a,.1975+b]);
    const ringOf=(path,d)=>path.map(([a,v])=>p(a,v,d));
    // a frame in four bars round the slit, with the slit in black behind it
    const h=W/2+.0015, bars=[[-.029,-h,.1845,.2105],[h,.029,.1845,.2105],[-h,h,.2060,.2105],[-h,h,.1845,.1890]].map(([a,b,c,d])=>loft([[a,c],[b,c],[b,d],[a,d]].map(([u,v])=>[p(u,v,-.002),p(u,v,.0032)]).reduce((r,[x,y])=>[[...r[0],x],[...r[1],y]],[[],[]])).solid());
    add('FRONT_STRAP_PLATE',new Shape().add(bars),'lead',null,{crease:30});
    add('FRONT_STRAP_SLIT',new Shape().quad(...[[-h,.1885],[h,.1885],[h,.2065],[-h,.2065]].map(([a,v])=>p(a,v,.0016))).facing(out),'dark');
    if(level) return;
    add('FRONT_STRAP_SCREWS',[-.0232,.0232].map(a=>screw(p(a,.1975,.0030),out,.0028)),'alu');
    const front=v=>read(line.slice(12,22).map(([y,d])=>[-y,d]),-v)[1]+.0014, stitch=(a0,v0,a1,v1)=>{ const n=Math.max(1,Math.round(Math.hypot(a1-a0,v1-v0)/.0034)); return range(n,i=>[i/n,(i+.62)/n].map(t=>{ const v=lerp(v0,v1,t); return p(lerp(a0,a1,t),v,front(v)); })).map(q=>S.tube(q,.0006,{seg:4})); };
    const [x,a,b]=[.0115,.158,.180];
    add('FRONT_STRAP_STITCHES',new Shape().add([stitch(-x,a,x,a),stitch(-x,b,x,b),stitch(-x,a,-x,b),stitch(x,a,x,b),stitch(-x,a,x,b),stitch(x,a,-x,b)].flat()),'white');
  }

  // A small wing on each corner of the bumper, above the upright fin. It climbs to the rear, its outer edge turns up.
  function divePlanes(level,pick,{on,upto,screw}) {
    const near=!level, far=level>1, A=.862, B=1.098, T=.0036;
    const v=t=>lerp(.3080,.3560,t**1.15), reach=t=>.044*Math.sqrt(Math.max(0,1-(1-Math.min(1,t/.62))**2))*smooth(1.06,.93,t)+.006, lipUp=t=>.0135*smooth(.10,.45,t);
    const ts=pick([0,.02,.05,.10,.17,.25,.34,.44,.54,.64,.74,.83,.90,.95,1],[0,.05,.17,.34,.54,.74,.90,1],[0,.2,.6,1]), P=(t,d,y)=>{ const s=lerp(A,B,t), q=v(t)+y; return on(s,q,round(s,q)+d); };
    const rows=ts.map(t=>{ const D=reach(t), u=lipUp(t), up=D*.16; return [[-.004,0],[D-.0030,up],[D-.0022,up+u*.4],[D-.0022,up+u],[D+.0008,up+u],[D+.0010,up-T*.4],[D-.0008,up-T],[-.004,-T]].map(([d,y])=>P(t,d,y)); });
    add('DIVE_PLANES',pair(loft(rows)),'carbon',null,{crease:36});
    if(far) return;
    // Its foot is an angle on the skin, with screws. The turned up edge wears two short caps.
    const foot=upto(.05,.965,pick(12,5)).map(t=>[[-.002,-.0008],[.0125,.0004],[.0121,.0023],[.0036,.0030],[.0022,.0120],[-.002,.0122]].map(([d,y])=>P(t,d,y+Math.max(0,d)*.16)));
    add('DIVE_FEET',pair(loft(foot)),'gasket',null,{crease:36});
    const cap=(a,b)=>loft(upto(a,b,pick(6,3)).map(t=>{ const D=reach(t), h=D*.16+lipUp(t); return [[-.0040,-.0034],[-.0040,.0010],[-.0030,.0020],[.0018,.0020],[.0028,.0010],[.0028,-.0034]].map(([d,y])=>P(t,D+d,h+y)); }));
    add('DIVE_CAPS',pair(new Shape().add([cap(.44,.66),cap(.69,.76),cap(.79,.90)])),'paint',MINT,{crease:40});
    if(near) add('DIVE_SCREWS',pair(new Shape().add([.18,.42,.66,.88].map(t=>{ const o=P(t,.0024,.0078), n=S.unit(S.sub(P(t,.02,.0078),P(t,0,.0078))); return screw(o,n,.0024,8); }))),'alu');
  }

  // Vanes in the three slots behind the front wheel. They lean to the rear, the last one of each row is mint.
  function ventVanes(level,pick) {
    if(level>1) return;
    const vanes=[], last=[], place=(z,y,h)=>{ const p=panel(z,y), a=panel(z+.004,y), b=panel(z,y+.004), n=S.unit(S.cross(S.sub(b,p),S.sub(a,p))), k=n[0]<0?-1:1; return p.map((v,i)=>v+n[i]*k*h); };
    for(const [a,b,y] of [[-.932,-.800,.672],[-.900,-.800,.640],[-.868,-.800,.608]]) {
      const n=Math.round((b-a)/.0135);
      for(let i=1;i<n;i++) {
        const z=lerp(a,b,i/n), H=.0074, one=loft([-H,H].map(v=>[[.0044,.0016],[.0058,.0010],[-.0016,-.0130],[-.0030,-.0126]].map(([u,h])=>place(z+u-.0015,y+v,h)))).solid();
        (i===n-1?last:vanes).push(one);
      }
    }
    add('VENT_VANES',pair(new Shape().add(vanes)),'steel',null,{crease:30});
    add('VENT_PEAKS',pair(new Shape().add(last)),'paint',MINT,{crease:30});
  }

  // On the skirts of shell.js: a flat blade under them with an edge in steps, stays, straps over the joints and screws.
  function skirts(level,pick,{upto,screw}) {
    const near=!level, far=level>1, z0=wheel.z+wheel.long+.003, z1=1.255-.39-.003;
    // The section of the skirt as shell.js has it, from its upper edge down to the bars.
    const ends=z=>Math.max(smooth(z0+.13,z0+.02,z),smooth(z1-.13,z1-.02,z)), topY=z=>lerp(.238,.242,(z+.93)/1.86);
    const X=z=>{ const x=wide.flank(z,.46)-.0004; return lerp(x,wide.flank(z,.44),smooth(.32,.52,.44))+lerp(.010,.027,ends(z)); };
    const face=z=>{ const y=topY(z), b=wide.flank(z,y), x=X(z), m=lerp(y-.034,y-.007,ends(z)); return [[b+.005,y-.0016],[lerp(b+.005,x,.55),lerp(y,m,.42)],[x-.0035,m+.004],[x,m-.007],[x+.0006,.186],[x,.177]]; };
    // Pieces of the blade: from, to and how far each one reaches out.
    const TEETH=[[-.842,-.640,.022],[-.640,-.560,.012],[-.560,-.250,.030],[-.250,-.190,.016],[-.190,.150,.036],[.150,.215,.020],[.215,.560,.042],[.560,.620,.026],[.620,.838,.048]], Y=.1425, T=.0072;
    const cols=TEETH.flatMap(([a,b,r],i)=>upto(a,b,pick(Math.max(3,Math.round((b-a)/.05)),3,2)).map((z,k,all)=>[z,r*(i===0&&k===0?.15:i===TEETH.length-1&&k===all.length-1?.35:1)]));
    const edge=pick([[-.0014,0],[0,-.0014],[0,-T+.0014],[-.0014,-T]],[[-.0010,0],[0,-.0020],[0,-T+.0010],[-.0010,-T]],[[0,0],[0,-T]]);
    add('SKIRT_BLADES',pair(loft(cols.map(([z,r])=>[[.70,Y,z],...edge.map(([d,y])=>[X(z)+r+d,Y+y,z]),[.70,Y-T,z]]))),'carbon',null,{crease:36});
    if(far) return;
    // The longer pieces carry a mint strip on their edge, like the wing.
    add('SKIRT_BLADE_CAPS',pair(new Shape().add(TEETH.filter(t=>t[2]>.028&&t[1]<.7).map(([a,b,r])=>loft(upto(a+.004,b-.004,pick(8,3)).map(z=>pick([[-.0008,-.0060],[-.0008,-.0012],[.0022,-.0012],[.0032,-.0021],[.0032,-.0051],[.0022,-.0060]],[[-.0008,-.0060],[-.0008,-.0012],[.0032,-.0012],[.0032,-.0060]]).map(([d,y])=>[X(z)+r+d,Y+y,z])))))),'paint',MINT,{crease:40});
    const at=(z,t,h)=>{ // a place on the skirt: t runs over the corners of face(), h stands out
      const f=face(z), i=Math.min(f.length-2,Math.floor(t)), p=mix(f[i],f[i+1],t-i), l=Math.hypot(f[i+1][0]-f[i][0],f[i+1][1]-f[i][1]), n=[-(f[i+1][1]-f[i][1])/l,(f[i+1][0]-f[i][0])/l]; return [p[0]+n[0]*h,p[1]+n[1]*h,z]; };
    // Straps over the joints of the skirt.
    const JOINTS=[-.585,-.225,.120,.470], half=.0135, run=[[0,-.001],[0,.0016],...pick([[.5,.0022],[1,.0022],[1.5,.0022],[2,.0024],[2.5,.0024],[3,.0022],[4,.0022]],[[1,.0022],[2,.0024],[3,.0022],[4,.0022]]),[4.9,.0020],[4.9,-.001]];
    add('SKIRT_STRAPS',pair(new Shape().add(JOINTS.map(z=>loft([[-half,-.0010],[-half,0],[-half+.0012,.0006],[half-.0012,.0006],[half,0],[half,-.0010]].map(([u,h])=>run.map(([t,k])=>at(z+u,t,k+(k>0?h:0)))),{closed:false}).facing([1,.4,0])))),'gasket',null,{crease:40});
    // Stays between the skirt and the edge of the blade.
    const rods=[], hexes=[], pads=[];
    for(const [z,r] of [[-.420,.030],[-.020,.036],[.385,.042]]) {
      const a=[X(z)+r-.0085,Y+.0085,z], b=[X(z)+.0095,.1965,z], s=stay(a,b,[0,0,1],.0021,level,.0058); rods.push(s.rod); hexes.push(s.hex);
      for(const e of [-1,1]) { // two ears hold each eye
        pads.push(S.box(.011,.0125,.0014,{place:S.move(a[0],Y+.0058,z+e*.0032)}));
        pads.push(S.box(.0125,.0105,.0014,{place:S.move(b[0]-.0050,b[1],z+e*.0032)}));
      }
      pads.push(S.box(.016,.0020,.024,{bevel:.0006,place:S.move(a[0],Y+.0008,z)}),S.box(.0024,.022,.024,{bevel:.0006,place:S.move(X(z)+.0015,.1965,z)}));
    }
    add('SKIRT_STAYS',pair(new Shape().add(rods)),'alu',null,{crease:40});
    add('SKIRT_STAY_NUTS',pair(new Shape().add(hexes)),'polish',null,{crease:30});
    add('SKIRT_STAY_PADS',pair(new Shape().add(pads)),'black',null,{crease:30});
    if(!near) return;
    const heads=[], sunk=(z,t,h,r)=>{ const o=at(z,t,h), n=S.unit(S.sub(at(z,t,h+.01),o)); heads.push(screw(o,n,r)); };
    for(const z of JOINTS) for(const [t,u] of [[.95,-.0065],[.95,.0065],[3.55,-.0065],[3.55,.0065]]) sunk(z+u,t,.0026,.0024);
    for(let z=z0+.075;z<z1-.05;z+=.0905) if(JOINTS.every(j=>Math.abs(j-z)>.030)) sunk(z,1.05,.0002,.0034);
    for(const [a,b,r] of TEETH) if(b-a>.1) for(const t of [.14,.5,.86]) { const z=lerp(a,b,t); heads.push(screw([X(z)+r-.0095,Y-.0002,z+(Math.abs(t-.5)<.1?.024:0)],[0,1,0],.0026,8)); }
    add('SKIRT_SCREWS',pair(new Shape().add(heads)),'alu');
  }

  // The groove beside the mouth: a shallow tray with one graphite bar in each row. From far away it is a dark patch on
  // the skin with flat bars on it, because the skin has no opening there.
  function grooveParts(level,pick,{groovePath,behindSkin,bar}) {
    const far=level===2, DEEP=.0125, floor=skin({rim:groovePath,gap:.008,spots:range(15,i=>[.45+.018*(i%5+.5),.265+.034*Math.floor(i/5)]),
      lift:([s,v])=>far ? over(s,v,.0025+GROOVE_EDGE) : behindSkin(s,v,DEEP,-GROOVE_EDGE)}).facing([0,0,-1]);
    const wall=far ? [] : [loft([groovePath.map(lift),groovePath.map(([s,v])=>behindSkin(s,v,DEEP,-GROOVE_EDGE))],{caps:false}).flip()];
    add('GROOVE_TRAY',pair(new Shape().add([floor,...wall])),'black');
    add('GROOVE_BARS',pair(new Shape().add(GROOVE.map(([a,b],i)=>bar(a+.0065,b-a-.013,GROOVE_LOW+PITCH*(i+.5),far?-.0075:.0030,far?0:GROOVE_EDGE)))),'lead');
  }

  // The brake duct: a bowl that narrows to a flat plate, and the end of the hose in the middle of it.
  function brakeDuct(level,pick,{ductPath,screw}) {
    const near=!level, far=level===2, seg=pick(28,14,8), C=[.601,.303,-2.008], F=S.unit([.36,.03,-.93]);
    const U=S.unit(S.cross([0,1,0],F)), V=S.cross(F,U), hub=([a,b,c])=>C.map((v,i)=>v+F[i]*a+U[i]*b+V[i]*c), backAt=(x,y)=>C[2]-(F[0]*(x-C[0])+F[1]*(y-C[1]))/F[2];
    const rim=ductPath.map(lift), lipEnd=rim.map(p=>[p[0]-.002,p[1],p[2]+.012]);
    add('SIDE_DUCT_LIP',pair(loft([rim,lipEnd],{caps:false}).flip()),'paint',p=>around([p])[0]);
    // The walls turn over into the plate with a soft corner.
    const turnIn=.010, wall=[lipEnd,...pick([0,.3,.6,.85,1],[0,.6,1],[1]).map(t=>lipEnd.map(p=>{ const a=t*Math.PI/2, x=p[0]-.008, l=Math.hypot(C[0]-x,C[1]-p[1]), k=turnIn*(1-Math.cos(a))/l;
      const X=lerp(x,C[0],k), Y=lerp(p[1],C[1],k); return [X,Y,backAt(X,Y)-turnIn*(1-Math.sin(a))]; }))];
    const R=.040;
    wall.push(wall.at(-1).map(p=>{ const d=S.sub(p,C), t=Math.atan2(S.dot(d,V),S.dot(d,U)); return hub([0,(R-.003)*Math.cos(t),(R-.003)*Math.sin(t)]); }));
    add('SIDE_DUCT_BOWL',pair(loft(wall,{caps:false}).flip()),'black');
    if(!far) {
      // The hose has rings outside and inside, a band with a screw holds it on the plate.
      const rings=pick(4,2), wave=range(rings*5+1,i=>[.017+i*.030/(rings*5),R-.0020+[-.0026,.0006,.0020,.0020,.0006][i%5]]).filter((q,i)=>near||i%5===0||i%5===2);
      const mouthOf=[[.0495,R-.0004],[.0510,R-.0020],[.0495,R-.0042]];
      add('BRAKE_HOSES',pair(S.lathe([[.003,R-.0018],...wave,...mouthOf],seg,{place:hub})),'teal');
      add('BRAKE_HOSE_LINING',pair(S.lathe([mouthOf[2],...range(pick(25,5),i=>[.045-i*pick(.0055,.030),R-.0078+(near?[0,.0020,0,-.0020][i%4]:0)]),[-.090,.0001]],seg,{place:hub})),'cable');
      const band=S.lathe([[.0070,R-.0014],[.0072,R+.0004],[.0150,R+.0004],[.0152,R-.0014]],seg,{place:hub});
      const block=S.box(.020,.009,.009,{bevel:.0012,place:([a,b,c])=>{ const t=2.2, x=[Math.cos(t),Math.sin(t)]; return hub([.0111+c,x[0]*(R+.0040+b)-x[1]*a,x[1]*(R+.0040+b)+x[0]*a]); }});
      add('BRAKE_CLAMPS',pair(new Shape().add([band,block])),'polish');
      add('BRAKE_FLANGES',pair(new Shape().add([S.lathe([[.0008,.0505],[.0030,.0495],[.0036,R+.003],[.0036,R-.002]],seg,{place:hub}),
        ...(near?range(6,i=>{ const t=(i+.5)*Math.PI/3; return screw(hub([.0032,.0463*Math.cos(t),.0463*Math.sin(t)]),F,.0022,8); }):[])])),'lead');
    } else add('BRAKE_HOSES',pair(S.lathe([[.004,R],[.050,R],[.050,R-.006]],seg,{place:hub})),'teal');
    if(far) add('BRAKE_HOSE_LINING',pair(S.lathe([[.050,R-.005],[-.02,R-.006],[-.02,.0001]],seg,{place:hub})),'dark');
  }

  // A thin plate under the nose with an air gap above it. Its edge carries broken mint lines, and an upright fin
  // with four slots stands at each end.
  function splitter(level,pick,{on,across,upto,screw}) {
    const near=!level, far=level===2, HIGH=.1165, LOW=.1055, END=1.112;
    const reach=s=>{ const D=lerp(.006,.036,smooth(.30,.90,s)), t=clamp((s-END+.045)/.045,0,1); return lerp(-.119,D,Math.sqrt(1-t*t)); };
    const cols=[...across(0,.40,pick(9,5,3)),...across(.40,.85,pick(16,8,4)),...across(.85,END-.045,pick(8,4,2)),...pick([.045,.039,.031,.022,.014,.007,.002,0],[.045,.026,.008,0],[.045,.012,0]).map(t=>END-t)];
    const profile=pick([[-.004,0],[-.0012,-.0010],[0,-.0034],[0,-.0080],[-.0012,-.0100],[-.004,-.011]],[[-.003,0],[0,-.0030],[0,-.0080],[-.003,-.011]],[[0,0],[0,-.011]]);
    const rows=cols.map(s=>{ const D=reach(s); return [on(s,HIGH,-.12),...(far?[]:[on(s,HIGH,Math.min(-.03,D-.02))]),...profile.map(([d,y])=>on(s,HIGH+y,D+d)),on(s,LOW,-.12),on(s,HIGH,-.12)]; });
    add('SPLITTER',pair(loft(rows,{closed:false}).facing(p=>[0,p[1]>.111?1:-1,0])),'lead',null,{crease:40});
    // Whole in the middle, broken towards the ends, like a signal that fades.
    const dash=[[0,.318],[.334,.452],[.468,.548],[.566,.604],[.622,.700],[.716,.738],[.756,.826],[.846,.872],[.892,.950],[.972,.990]];
    const strip=far?[[0,.55],[.60,.95]]:dash;
    add('SPLITTER_EDGE',pair(new Shape().add(strip.map(([a,b])=>{
      // The same places as on the plate, so that the coarse strip far away never dips into it.
      const at=[a,...cols.filter(s=>s>a+.004&&s<b-.004),b];
      const body=at.map(s=>pick([[-.001,-.0024],[.0016,-.0026],[.0021,-.0034],[.0021,-.0076],[.0016,-.0084],[-.001,-.0086]],[[-.001,-.0024],[.0032,-.0030],[.0032,-.0080],[-.001,-.0086]],[[.0040,-.0020],[.0040,-.0088]]).map(([d,y])=>on(s,HIGH+y,reach(s)+d)));
      return far ? loft(body,{closed:false}).facing(p=>[p[0]*.6,0,-1]) : loft(body,{caps:true}).solid();
    }))),'paint',MINT);
    // A dark wall closes the air gap behind the edge of the bumper.
    add('SPLITTER_RISER',pair(sheet([...cols.filter(s=>s<1.08),1.10].map(s=>[on(s,HIGH-.001,-.100),on(s,FOOT+.004,round(s,FOOT)-.042)]),{out:p=>[0,0,-1]}).facing(p=>[p[0]*.7,.1,-1])),'black');
    // The fin at the end: a plate with slots, seen from the side.
    const D0=.0215, D1=.0265, lean=(s,v,d)=>on(s,v,d-.016*clamp((v-HIGH)/.18,0,1)); // it leans in with the side of the nose
    const outline=S.ccw(S.rounded([[.862,HIGH-.001,0],[.872,.186,.05],[.930,.272,.07],[1.064,.287,.034],[1.076,HIGH-.001,0]],pick(8,4,2)));
    const slots=far?[]:[[.918,.153],[.956,.178],[.932,.203],[.978,.228]].map(([a,v])=>S.ccw(S.roundRect(1.046-a,.0120,.0056,pick(4,2)).map(([x,y])=>[(a+1.046)/2+x,v+y])));
    // Short pieces along the edges, so that no triangle can cross a slot.
    const chop=(o,step)=>o.flatMap((p,i)=>{ const q=o[(i+1)%o.length], n=Math.max(1,Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/step)); return across(0,1,n).map(t=>mix(p,q,t)); });
    const rim=chop(outline,pick(.018,.03,.1)), cuts=slots.map(o=>chop(o,.0095));
    const side=d=>skin({rim,holes:cuts.map(path=>({path})),lift:([s,v])=>lean(s,v,d)});
    const wallOf=o=>loft([D0,D1].map(d=>o.map(([s,v])=>lean(s,v,d))),{caps:false});
    const plateSides=[side(D1).facing([1,0,0]),side(D0).facing([-1,0,0])];
    add('CANARDS',pair(new Shape().add([...plateSides,wallOf(rim).facing(p=>S.sub(p,lean(.98,.21,.024))),...cuts.map(o=>{ const c=o.reduce((a,p)=>[a[0]+p[0]/o.length,a[1]+p[1]/o.length],[0,0]), m=lean(...c,.024); return wallOf(o).facing(p=>S.sub(m,p)); })])),'lead',null,{crease:40});
    if(far) return;
    const tubeOf=(a,b,r,seg=pick(8,5))=>S.tube([a,b],r,{seg});
    // Two spacers tie the fin to the bumper, an angle holds it on the splitter.
    const metal=[], black=[];
    for(const [s,v] of [[.962,.2575],[1.044,.2640]]) {
      metal.push(tubeOf(lean(s,v,D0),on(s,v,round(s,v)-.001),.0048));
      metal.push(screw(lean(s,v,D1),(q=>S.unit([q[0],0,q[1]]))(outward(s)),.0042));
    }
    black.push(loft(upto(.90,1.06,pick(6,3)).map(s=>[[D1-.0014,HIGH+.018],[D1+.0008,HIGH+.018],[D1+.0024,HIGH+.0026],[reach(s)-.0045,HIGH+.0022],[reach(s)-.0045,HIGH],[D1,HIGH]].map(([d,y])=>on(s,y,d)))).solid());
    // Uprights in the air gap and two stays with eyes at the front.
    for(const s of [.17,.50,.74,.97]) black.push(loft([HIGH,FOOT+.002].map(y=>[[-.013,-.088],[.013,-.088],[.013,-.094],[-.013,-.094]].map(([a,d])=>on(s+a,y,d+(y>.13?.018:0))))).solid());
    add('SPLITTER_BRACKETS',pair(new Shape().add(black)),'gasket');
    const stay=[on(.318,HIGH+.010,-.012),on(.300,.190,round(.300,.190)+.009)], along=S.unit(S.sub(stay[1],stay[0]));
    metal.push(tubeOf(...stay,.0034),...stay.map((p,i)=>tubeOf(S.add(p,S.mul(along,i?-.018:.003)),S.add(p,S.mul(along,i?-.003:.018)),.0052,6)));
    for(const [p,d] of [[stay[0],[1,0,0]],[stay[1],[1,0,0]]]) metal.push(S.lathe([[-.0045,.0001],[-.0045,.0062],[-.0030,.0074],[.0030,.0074],[.0045,.0062],[.0045,.0001]],pick(12,6),{place:([a,b,c])=>S.add(p,[a,b,c])}));
    // Black strips against stones lie under the screws, one piece after the other.
    const guard=[[.012,.158],[.168,.268],[.336,.468],[.478,.588],[.598,.690],[.700,.790]], LIFT=.0022, soil=[];
    for(const [a,b] of guard) soil.push(loft(upto(a,b,pick(6,3)).map(s=>[[-.0270,-.0006],[-.0262,.0014],[-.0248,LIFT],[-.0072,LIFT],[-.0058,.0014],[-.0050,-.0006]].map(([d,y])=>on(s,HIGH+y,reach(s)+d)))).solid());
    add('SPLITTER_GUARD',pair(new Shape().add(soil)),'rubber',null,{crease:40});
    for(const s of [.036,.134,.188,.248,.360,.444,.500,.566,.618,.670,.720,.770]) metal.push(screw(on(s,HIGH+LIFT,reach(s)-.016),[0,1,0],.0042));
    for(const s of [.925,.985,1.04]) metal.push(screw(on(s,HIGH+.0022,D1+.0045),[0,1,0],.0024));
    add('SPLITTER_BOLTS',pair(new Shape().add(metal)),'alu');
    const eye=(s,v,n)=>loft([[0,.012],[.0035,.0105]].map(([d,r])=>circle(r,pick(12,6)).map(([a,b])=>on(s+a,v+b,round(s,v+b)+d))),{caps:[false,true]}).facing([0,0,-1]);
    add('STAY_PLATES',pair(eye(.300,.190)),'gasket');
  }

  // ---- headlamps -----------------------------------------------------------------------------------------------------------------
  // Everything is placed in the view from the front, with the depth behind the glass. A dark box holds a round
  // projector with a ring of light, three short bars in the inner tip and, further out, stairs with small square
  // lights in columns of different height. The outer columns are the indicator.
  function lamps(pick) {
    const near=pick(1,0,0), far=pick(0,0,1);
    const spot=(x,y,d)=>[x,y,lampZ(x,y,d)];
    const edgeLine=S.ccw(curve(lampEdge,pick(3,2,1),true)), centre=[.56,.553];
    const ringAt=(o,d)=>S.inset(edgeLine,o).map(([x,y])=>spot(x,y,d));
    // Dark gap and rubber round the glass. At the inner tip it goes on to just behind the cut in the nose. Below the glass it
    // goes straight down to 1 mm under the skin, so it runs out by itself where the skin meets the lamp. From far away the
    // skin is coarse and lies lower than the true surface, so the rubber has to go deeper.
    const deep=pick(.0010,.0010,.0080);
    const reachOut=S.inset(edgeLine,-.0017).map((q,i)=>{ const p=edgeLine[i];
      return p[1]<.53&&p[0]>.306&&p[0]<.436 ? S.add(shelfAt(p[0],lampZ(...p)),[0,-deep,0]) : p[0]<(p[1]<.53 ? .306 : cornerX) ? S.add(noseAt(...q),[0,p[1]<.514?.0010-deep:0,.0008]) : null; });
    const from=reachOut.findIndex((p,i)=>p&&!reachOut.at(i-1)), n=edgeLine.length;
    const tipRun=range(n,i=>(from+i)%n).filter(i=>reachOut[i]);
    add('LAMP_COLLAR',pair(sheet(tipRun.map(i=>[reachOut[i],spot(...edgeLine[i],.0008)]),{out:[-1,.3,-1]})),'gasket');
    // Below the glass the first ring starts lower and deeper, there the skin of the nose passes close in front of it.
    const low=edgeLine.map((p,i)=>{ const a=edgeLine.at(i-1), b=edgeLine[(i+1)%edgeLine.length], l=Math.hypot(b[0]-a[0],b[1]-a[1]); return smooth(.55,.9,(b[0]-a[0])/l); });
    const first=S.inset(edgeLine,-.0005).map(([x,y],i)=>spot(x,y-.0008*low[i],.0005+(.0024+.0026*smooth(.37,.33,x))*low[i]));
    add('HEADLAMP_SEAL',pair(loft([first,ringAt(.0012,.006),ringAt(.0055,.008),ringAt(.0070,.004)],{caps:false}).facing([.2,.3,-1])),'gasket');
    const dome=(o,d,n)=>loft(range(n,i=>{ const t=(i+.001)/(n-1+.001); return S.inset(edgeLine,o).map(p=>{ const [x,y]=mix(centre,p,t); return spot(x,y,d-.004*Math.sqrt(Math.max(0,1-t**6))); }); }),{caps:false}).facing([.2,.4,-1]);
    add('CLEAR_LENSES',pair(dome(.0062,.003,pick(6,4,4))),'glass');

    // ---- the box and a slim frame along the inside of the glass
    const depth=x=>lerp(.024,.066,smooth(.28,.38,x))*lerp(1,.62,smooth(.48,.52,x));
    const back=(o,k)=>S.inset(edgeLine,o).map(([x,y])=>spot(x,y,depth(x)*k));
    add('HEADLAMP_PODS',pair(loft([S.inset(edgeLine,.0110).map(([x,y])=>spot(x,y,.0136)),back(.0118,.6),back(.013,1),
      ...range(pick(4,2,2),(i,n)=>S.inset(edgeLine,.013).map(p=>{ const [x,y]=mix(p,centre,(i+1)/n*.999); return spot(x,y,depth(x)); }))],{caps:false}).facing([.1,.4,-1])),'black');
    add('HEADLAMP_FRAME',pair(loft([[.0066,.0064],[.0076,.0076],[.0118,.0092],[.0129,.0109],[.0131,.0154]].filter((r,i)=>pick(1,i!==1,i%2===0)).map(([o,d])=>ringAt(o,d)),{caps:false}).facing([.1,.3,-1])),'lead');

    // ---- stairs: every step stands upright, so its lights look straight ahead although the glass leans back
    const RISE=.0186, FIRST=.4965, WIDE=.0205, COLS=14, tread=x=>.5145+.045*(x-.49);
    const stepZ=(x,j)=>lampZ(x,tread(x)+RISE*(j+1)-.0015)+pick(.0135,.0135,.0195); // far away the glass is coarse and needs more room
    const wallLine=S.inset(edgeLine,.0118), span=x=>{ // lowest and highest place of the box at x
      const ys=[];
      wallLine.forEach((p,i)=>{ const q=wallLine[(i+1)%wallLine.length]; if((p[0]>x)!==(q[0]>x)) ys.push(lerp(p[1],q[1],(x-p[0])/(q[0]-p[0]))); });
      return ys.length ? [Math.min(...ys),Math.max(...ys)] : null;
    };
    const profile=x=>{ const [a,b]=span(x); return range(6,j=>[Math.max(a,j?tread(x)+RISE*j:a),tread(x)+RISE*(j+1)].map(y=>[x,clamp(y,a,b),stepZ(x,j)])).flat(); };
    const last=Math.max(...wallLine.map(p=>p[0]))-.0004, inner=profile(FIRST-.006);
    add('LAMP_STAIRS',pair(new Shape().add([sheet([FIRST-.006,...range(pick(COLS*2,COLS,5),(i,n)=>FIRST+WIDE*COLS*(i+.5)/n),last].map(profile),{out:[0,0,-1]}),
      sheet([inner,inner.map(([x,y])=>spot(x,y,.05))],{out:[-1,0,0]})])),'gasket',null,{crease:25});
    // Lit cells per column, the rest of the column stays dark.
    const heights=[2,3,5,3,2,4,2,1,3], cellLine=S.inset(edgeLine,.0136), groups={white:[],amber:[],off:[]};
    for(let c=0;c<COLS;c++) for(let j=0;j<5;j++) {
      const x=FIRST+WIDE*(c+.5), a=.0076, y=u=>tread(u)+RISE*(j+.5);
      if(![[-a,-a],[a,-a],[a,a],[-a,a]].every(([u,v])=>inside([x+u,y(x+u)+v],cellLine))) continue;
      const kind=c>=heights.length?'amber':j<heights[c]?'white':'off', place=([u,v,w])=>[x+u,y(x+u)+v,stepZ(x+u,j)-w];
      if(far) { if(kind!=='off') groups[kind].push(new Shape().quad(...[[-a,-a],[a,-a],[a,a],[-a,a]].map(([u,v])=>place([u,v,.0040]))).facing([0,0,-1])); continue; }
      groups[kind].push(plate(S.roundRect(2*a,2*a,.0012,1),.0036,{bevel:near?.0010:0,steps:1,back:false,place}).facing([0,0,-1]));
    }
    // A shelf of metal runs along every step, between the rows of lights.
    if(!far) {
      const shelves=range(4,j=>{
        const xs=range(pick(57,15),(i,n)=>lerp(FIRST-.004,.832,i/(n-1))).filter(x=>[-.0012,.0012].every(d=>inside([x,tread(x)+RISE*(j+1)+d],cellLine)));
        return xs.length<3 ? null : loft(xs.map(x=>[[-.0008,-.0010],[-.0008,.0040],[-.0004,.0046],[.0004,.0046],[.0008,.0040],[.0008,-.0010]].filter((r,i)=>near||i%5<2||i===4).map(([h,w])=>[x,tread(x)+RISE*(j+1)+h,stepZ(x,j)-(near||w<0?w:w-.0022)])));
      }).filter(Boolean);
      add('LAMP_STEPS',pair(new Shape().add(shelves)),'steel',null,{crease:36});
      // A thin line in mint lies on the lower inside edge of the frame, from the round lamp to the outer end.
      const trail=ringAt(.0126,.0098).map((p,i)=>[p,edgeLine[i],low[i]]), from=trail.findIndex(([,q,l],i)=>l>.9&&q[0]>.47&&!(trail.at(i-1)[2]>.9&&trail.at(i-1)[1][0]>.47)), line=[];
      for(let i=from;trail[i%trail.length][2]>.9&&trail[i%trail.length][1][0]<.80&&line.length<trail.length;i++) line.push(trail[i%trail.length][0]);
      if(line.length>2) add('LAMP_LINE',pair(S.tube(line,.0015,{seg:pick(7,4)})),'paint',MINT);
    }
    add('LED_WHITE',pair(new Shape().add(groups.white)),'white',null,{lamp:'glow'});
    add('LED_AMBER',pair(new Shape().add(groups.amber)),'amber',null,{lamp:'side'});
    if(!far) add('LED_OFF',pair(new Shape().add(groups.off)),'glossBlack');

    // ---- three bars in the inner tip, each on a dark carrier
    const carriers=[], tips=[];
    for(const [x0,x1,y] of [[.318,.384,.5190],[.301,.353,.5355],[.313,.376,.5520]]) {
      const outline=o=>S.roundRect(x1-x0+2*o,.0074+2*o,.0030+o,pick(4,2,1)).map(([a,b])=>[a+(x0+x1)/2,b+y]);
      const place=([a,b,c])=>[a,b,lampZ(a,y+.004)+.0125-c];
      carriers.push(plate(outline(.0014),.030,{back:false,place:([a,b,c])=>place([a,b,c-.030])}).facing([0,0,-1]));
      tips.push(plate(outline(0),.0024,{bevel:near?.0010:0,steps:1,back:false,place}).facing([0,0,-1]));
    }
    if(!far) add('LAMP_BAR_CARRIERS',pair(new Shape().add(carriers)),'gasket');
    add('LAMP_BARS',pair(new Shape().add(tips)),'white',null,{lamp:'glow'});

    // ---- the projector: a round barrel with a ring of light and a scale like on a volume knob
    const seg=pick(40,20,12), O=[.432,.5485,-1.977], F=S.unit([.15,.32,-1]), U=S.unit(S.cross([0,1,0],F)), V=S.cross(F,U);
    const eye=([a,b,c])=>O.map((v,i)=>v+F[i]*a+U[i]*b+V[i]*c), spun=(rows,k=seg)=>S.lathe(rows,k,{place:eye});
    add('PROJECTOR_BARREL',pair(new Shape().add([spun([[-.040,.0405],[-.0016,.0405],[0,.0399],[.0006,.0388],[.0002,.0374],[-.0026,.0368]].filter((r,i)=>pick(1,i%2===0,i===0||i===3||i===5))),
      spun([[-.0026,.0318],[-.0032,.0310],[-.0105,.0246]].filter((r,i)=>pick(1,1,i!==1)))])),'gasket',null,{crease:30});
    add('PROJECTOR_RING',pair(spun([[-.0028,.0369],[-.0008,.0362],[.0003,.0343],[-.0006,.0324],[-.0028,.0317]].filter((r,i)=>pick(1,i%2===0,i%2===0)))),'white',null,{lamp:'glow'});
    if(!far) add('PROJECTOR_BEZEL',pair(spun([[-.0125,.0247],[-.0092,.0243],[-.0086,.0236],[-.0092,.0229],[-.0130,.0224]])),'chrome');
    if(near) { // cooling fins stand round the barrel, wherever the case leaves room for them
      const room=S.inset(edgeLine,.0142), fins=range(30,i=>{ const t=i/30*2*Math.PI, c=Math.cos(t), s=Math.sin(t), at=(a,r,q)=>eye([a,r*s+q*c,r*c-q*s]);
        if(!inside(at(-.004,.0462,0).slice(0,2),room)) return null;
        return loft([[-.0220,.0400],[-.0030,.0400],[-.0030,.0444],[-.0044,.0458],[-.0220,.0458]].map(([a,r])=>[at(a,r,-.0007),at(a,r,.0007)]).reduce((r,[p,q])=>[[...r[0],p],[...r[1],q]],[[],[]])).solid(); }).filter(Boolean);
      add('PROJECTOR_FINS',pair(new Shape().add(fins)),'alu',null,{crease:30});
    }
    if(near) {
      const marks=range(13,i=>{ const t=(-135+22.5*i)*S.RAD, w=i%3?.00045:.0008, r0=.0258, r1=i%3?.0284:.0296;
        const at=(r,q)=>eye([lerp(-.0105,-.0032,(r-.0246)/(.0310-.0246))+.0028,r*Math.sin(t)+q*Math.cos(t),r*Math.cos(t)-q*Math.sin(t)]);
        return new Shape().quad(at(r0,-w),at(r0,w),at(r1,w),at(r1,-w)).facing(F); });
      add('PROJECTOR_SCALE',pair(new Shape().add(marks)),'white');
    }
    const ball=(t0,t1,n)=>spun(range(n,i=>{ const t=lerp(t0,t1,i/(n-1)); return [-.0130+.0165*Math.sin(t),Math.max(.0001,.0226*Math.cos(t))]; }));
    add('PROJECTOR_LENS',pair(ball(0,1.02,pick(7,4,2))),'mirrorGlass');
    add('MAIN_BEAM',pair(ball(1.02,Math.PI/2,pick(5,3,2))),'lens',null,{lamp:'head'});
  }

  return frontEnd;
};
Object.assign(module.exports,{ onto, stay, strap, skin, pierce, shaded, mirrored, artwork, inside, away, soft, bend, read, fair });
