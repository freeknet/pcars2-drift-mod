// Front end of the Eclipse: bumper with its openings and lip, wing tips, headlamps.
// The bumper is one skin. A point on it is given by s, metres along the plan line from the
// middle to the wheel arch, and v, the height. shape() below pushes the skin in and out.
'use strict';
const S = require('../../delorean/textures/shapes');
const { Shape, curve, range, sheet, mix, lerp, smooth, clamp, loft, plate, circle } = S;
const { place: spotOn } = require('../../delorean/textures/sheet');
const { sideUV, hoodUV, decal } = require('../paint');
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
// With few points the net may run across the outline of an opening, and then a piece of skin beside it would be missing.
// So the two triangles on such a line swap their diagonal until every side of the outline is a side in the net.
function keepSides(net, at, sides) {
  const turn=(i,j,k)=>{ const [a,b,c]=[at[i],at[j],at[k]]; return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]); };
  const crosses=(a,b,c,d)=>turn(a,b,c)*turn(a,b,d)<-1e-18&&turn(c,d,a)*turn(c,d,b)<-1e-18;
  const swap=(a,b,strict)=>{ // one swap on the line from a to b, false if there is none
    for (const t of net) for (let i=0; i<3; i++) {
      const p=t[i], q=t[(i+1)%3], r=t[(i+2)%3];
      if (p===a||p===b||q===a||q===b||!crosses(a,b,p,q)) continue;
      const u=net.find(o=>o!==t&&o.includes(p)&&o.includes(q)), s=u&&u.find(k=>k!==p&&k!==q);
      if (s===undefined||!crosses(r,s,p,q)||(strict&&crosses(a,b,r,s))) continue; // a quad with a dent cannot swap
      t.splice(0,3,p,s,r); u.splice(0,3,s,q,r);
      return true;
    }
    return false;
  };
  // First only swaps that take a triangle off the line, and if there is none left any other one to get on.
  for (const [a,b] of sides) for (let round=0; round<60 && !net.some(t=>t.includes(a)&&t.includes(b)); round++) if (!swap(a,b,true)&&!swap(a,b,false)) break;
  return net;
}
// firm keeps the sides of the rim as well. A coarse net needs it where the rim makes a narrow strip.
function skin({rim,holes=[],spots=[],lift,gap=.006,squeeze=1,firm=false}) {
  const rings = holes.flatMap(h=>(h.rings||[]).flatMap(d=>S.inset(S.ccw(h.path),-d)
    .filter(p=>away(p,h.path)>.85*d&&away(p,rim)<-.6*gap&&holes.every(o=>o===h||away(p,o.path)>Math.max(gap,.7*d)))));
  const wide = h => Math.max(0,...(h.rings||[]));
  const loose = spots.filter(p=>away(p,rim)<-gap&&holes.every(h=>away(p,h.path)>wide(h)+gap));
  const flat = [rim,...holes.map(h=>h.path)].flat().concat(rings,loose), on=flat.map(lift), out=new Shape();
  let first=rim.length;
  const sides=holes.flatMap(({path})=>{ const from=first; first+=path.length; return path.map((p,i)=>[from+i,from+(i+1)%path.length]); });
  if (firm) sides.push(...rim.map((p,i)=>[i,(i+1)%rim.length]));
  for (const [a,b,c] of keepSides(delaunay(flat.map(([a,b])=>[a*squeeze,b])).map(t=>[...t]),flat,sides)) {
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
// A step from 0 to 1 that starts with a soft radius over the first part k.
const bend = (t,k=.35) => { t=clamp(t,0,1); return (t<k ? t*t/(2*k) : t-k/2)/(1-k/2); };
// How far an edge with a soft radius lies under the skin, d metres away from the opening.
const soft = (d,r) => d>=r ? 0 : r-Math.sqrt(Math.max(0,r*r-(r-Math.max(0,d))**2));
// Reads a value from a list of [place, value ...] with straight lines between them.
const read = (list,at) => {
  const k=list.findIndex(p=>p[0]>=at), i=k<0 ? list.length-1 : Math.max(1,k), a=list[i-1], b=list[i];
  return mix(a,b,clamp((at-a[0])/(b[0]-a[0]),0,1));
};

// Puts a spun shape on the point o, its axis along n.
const onto = (o,n) => {
  const N=S.unit(n), U=S.unit(S.cross(Math.abs(N[1])<.9?[0,1,0]:[1,0,0],N)), V=S.cross(N,U);
  return ([a,b,c]) => o.map((v,i)=>v+N[i]*a+U[i]*b+V[i]*c);
};
// Round head with a socket on a washer. It stands on o and looks along n, r is the radius of the head.
const screw = (o,n,r=.0042,near=true) => S.lathe(near ? [[-.0010,r*1.62],[.0008,r*1.55],[.0010,r],[r*.72,r*.9],[r*.86,r*.62],[r*.86,r*.42],[r*.40,r*.38],[r*.40,.0001]] : [[-.0010,r*1.5],[.0010,r*1.4],[r*.8,r*.7],[r*.86,.0001]],near?(r<.003?8:10):6,{place:onto(o,n)});
// Six-sided bolt on a washer.
const bolt = (o,n,r=.0042) => new Shape().add([S.lathe([[-.0010,r*1.6],[.0010,r*1.4],[.0010,r*.9]],r<.0028?6:10,{place:onto(o,n)}),S.lathe([[.0008,r],[r*.8,r],[r*.95,r*.82],[r*.95,.0001]],6,{place:onto(o,n)})]);
// Woven wire in the flat: two sets of slanted wires that go over and under each other. ok says where a wire may be,
// place takes [a,b,d] onto the car, d towards the viewer. mid is the height where the wires of both sets meet.
function woven(ok,box,place,{step,lean,r,wave,mid,seg=3}) {
  const [a0,a1,b0,b1]=box, rise=step/(2*lean), out=[];
  for(const k of [-1,1]) for(let c=a0-(b1-b0)*lean+1e-4;c<a1+(b1-b0)*lean;c+=step) {
    const on=b=>[c+k*(b-mid)*lean,b], bs=range(61,i=>lerp(b0,b1,i/60)).filter(b=>ok(on(b)));
    if(bs.length<4) continue;
    const from=bs[0], to=bs.at(-1), m0=Math.ceil((from-mid)/rise+.15), m1=Math.floor((to-mid)/rise-.15);
    const list=[from,...range(Math.max(0,m1-m0+1),i=>mid+(m0+i)*rise),to];
    out.push(S.tube(list.map((b,i)=>{ const m=Math.round((b-mid)/rise), e=i===0||i===list.length-1; return place([...on(b),e?0:(m%2?-1:1)*k*wave]); }),r,{seg,caps:false}));
  }
  return out;
}
// Lowest and highest place of a closed outline at x.
const spanOf = (path,x) => {
  const ys=[];
  path.forEach((p,i)=>{ const q=path[(i+1)%path.length]; if((p[0]>x)!==(q[0]>x)) ys.push(lerp(p[1],q[1],(x-p[0])/(q[0]-p[0]))); });
  return ys.length ? [Math.min(...ys),Math.max(...ys)] : null;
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
  // The numbers come from the left half of a photo that is not quite straight, so they are spread a little.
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
  const both = path => S.ccw([...path,...path.slice().reverse().filter(p=>p[0]>1e-6).map(([s,v])=>[-s,v])]);
  const mesh = S.rounded([[0,.357,0],[.401,.354,.022],[.389,.290,.05],[.368,.2255,.014],[0,.2245,0]],5);
  const frame = S.rounded([[0,.369,0],[.415,.366,.026],[.413,.29,.05],[.405,.196,.012],[0,.190,0]],7);
  const mouth = both(mesh), lipOfMouth = both(frame);
  const hole = S.ccw(S.rounded([[.627,.399,.006],[.787,.397,.028],[.785,.336,.035],[.728,.290,.055],[.631,.270,.020]],6));
  const rimOfHole = S.ccw(S.rounded([[.540,.408,.03],[.808,.408,.030],[.815,.349,.055],[.762,.272,.075],[.650,.238,.055],[.533,.230,.030]],7));
  const tri = S.ccw(S.rounded([[.964,.172,.010],[.966,.195,.02],[1.02,.256,.05],[1.086,.300,.006],[1.088,.167,.010],[1.03,.166,.03]],5));
  const triRim = S.ccw(S.rounded([[.945,.176,.015],[.958,.206,.03],[1.02,.272,.06],[1.122,.340,.004],[1.110,.156,.014],[1.02,.155,.05]],9));
  // A rounded brow stands in front of the triangular duct, on the upper side of its edge.
  const browOf = (s,v) => {
    const a=Math.max(0,away([s,v],triRim)), above=((v-.186)*(1.122-.952)-(s-.952)*(.338-.186))/.228;
    return a>.05 ? 0 : (a<.008 ? .012+.003*Math.sin(a/.008*Math.PI/2) : .015*smooth(.040,.008,a))*smooth(-.004,.014,above)*smooth(1.128,1.09,s);
  };
  const triS = [.964,1.09];
  const MOUTH=.072;

  // Two lines run along the lip: the crease where it starts and the edge where it is widest.
  const crease = curve([[0,.184],[.30,.184],[.385,.185],[.412,.198],[.48,.199],[.56,.201],[.635,.206],[.70,.214],[.77,.231],[.837,.253],[.91,.284],[.996,.322],[1.075,.360],[1.14,.388],[1.18,.405],[1.21,.413],[1.26,.417]],4);
  const edge = curve([[0,.158],[.30,.158],[.385,.157],[.412,.143],[.52,.143],[.62,.146],[.69,.155],[.74,.172],[.80,.202],[.86,.234],[.93,.268],[1.0,.301],[1.07,.336],[1.15,.379],[1.18,.392],[1.215,.401],[1.26,.405]],4);
  // Seen from above the lip is a shelf: straight at the front, a tight corner, then a flat side as far as the wheel.
  const shelf = S.rounded([[0,-2.236,0],[.50,-2.236,.08],[.66,-2.212,.06],[.768,-2.156,.035],[.889,-1.60,0],[.93,-1.35,0],[0,-1.35,0]],8);
  const reachRows = range(216,i=>{
    const s=.40+i*.004, [,x,z]=planAt(s), [a,b]=outward(s);
    let far=.042;
    shelf.forEach((p,j)=>{ const q=shelf[(j+1)%shelf.length], dx=q[0]-p[0], dz=q[1]-p[1], d=a*dz-b*dx||1e-9;
      const t=((p[0]-x)*dz-(p[1]-z)*dx)/d, u=((p[0]-x)*b-(p[1]-z)*a)/d; if(t>0&&u>=0&&u<=1) far=t; });
    return [s,far];
  });
  const reach = s => read(reachRows,s)[1];
  const foot = s => lerp(.146,lerp(.127,.119,smooth(.5,1,s)),smooth(.365,.405,s));

  const pods = s => smooth(.372,.403,s);
  // How far the skin stands out from the plan line, and how far it goes straight back.
  function relief(s,v) {
    const c=read(crease,s)[1], e=read(edge,s)[1], f=foot(s), p=reach(s);
    const q=clamp((c-v)/(c-e),0,1), chin=.007*clamp((f+.012-v)/.012,0,1)**2;
    // The wall leans in a little towards the ground. An upright one would mirror the horizon as a wavy line.
    const low=Math.max(0,S0-v), lean=(.02*low+.12*low*low)*smooth(1.18,1.02,s);
    let d=p*bend(q,.12)-lean*(1-q)-chin;
    // Under the mouth there is a plain round bar, set back from the lip on both sides.
    const bar=-.030-Math.min(.024,.022*Math.abs((v-.170)/.024)**2.4);
    // Above it the sill of the mouth climbs to the mesh, and over the mouth the wall is as everywhere else.
    d=lerp(lerp(bar,-lean*smooth(.26,.36,v),smooth(.192,.2235,v)),d,pods(s));
    let back=0;
    const into=(rim,inner)=>{ // 0 at the edge of an opening, 1 at its inner outline
      const a=away([s,v],rim);
      return a>=0 ? 0 : -a/(Math.max(0,away([s,v],inner))-a);
    };
    back+=MOUTH*bend(into(lipOfMouth,mouth),.3);
    // From the inner side a ramp leads into the opening, the other sides are steep.
    const t=into(rimOfHole,hole), ramp=smooth(.70,.60,s);
    back+=lerp(.105,.038,smooth(.64,.775,s))*lerp(bend(t,.2),.16*t+.84*bend((t-.72)/.28,.4),ramp);
    // The skin flares out ahead of the triangular duct and falls in behind that edge.
    const u=into(triRim,tri);
    d+=browOf(s,v)*smooth(e-.002,e-.020,v);
    d-=lerp(.010,.052,clamp((s-triS[0])/(triS[1]-triS[0]),0,1))*bend(u,.3);
    return [d,back];
  }
  const memo=new Map();
  const upper = s => {
    if(!memo.has(s)) {
      const u=seamAt(s), p=planAt(s), e=evenSeam(s), l=Math.hypot(e[1]-p[1],e[3]-p[2]), rho=Math.min(.75,lerp(.034,.045,smooth(.5,.9,s))/l);
      const base=read(seam,s)[4], rim=browRise(s);
      memo.set(s,{u,p,e,l,rho,rim,base,extra:u[1]-base,run:.078+l*(1-rho)*1.02+Math.max(0,u[1]-base)*.8});
    }
    return memo.get(s);
  };
  const place = (s,v,plain) => {
    if(v<=S0) return plain ? onPlan(s,v) : onPlan(s,v,...relief(s,v));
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
  const beside = z => at(z)[4]+.0008;
  let pierced=false;
  const openings=[-1,1].flatMap(k=>[
    {path:behind,flat:p=>[p[2],p[1]],near:p=>p[0]*k>.30&&p[2]<-1.2&&(p[0]*k>beside(Math.max(nose,p[2]))-.004||p[1]<.3)},
    {path:ahead.map(([x,z])=>[k*x,z]),flat:p=>[p[0],p[2]],near:p=>p[2]<-1.4&&p[1]>.45&&Math.abs(p[0])<at(Math.max(nose,p[2]))[4]+.004}]);
  // The panels of the shell go through here before they are added. Without that the
  // straight box of the side panels stands in front of the lamps.
  shape.cut = piece => { pierced=true; return pierce(piece,openings); };

  function frontEnd(detail) {
    const level={near:0,mid:1,far:2}[detail], pick=(...v)=>v[level], near=!level;
    const across=(a,b,n)=>range(n,i=>lerp(a,b,i/n));
    const finer=(path,step,closed)=>path.flatMap((p,i)=>{
      if(!closed&&i===path.length-1) return [p];
      const q=path[(i+1)%path.length], n=Math.max(1,Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/step));
      return across(0,1,n).map(t=>mix(p,q,t));
    });
    const thinner=path=>path.filter((p,i)=>near||i%pick(1,2,3)===0||i===path.length-1);

    // ---- bumper --------------------------------------------------------------------------------------------------
    const topV=s=>S0+upper(s).run;
    const endS=v=>v<=S0 ? sRear(v) : sRear(Math.min(seamY,lift([sEnd,Math.min(v,topV(sEnd))])[1]));
    const cols=[...across(0,.366,pick(11,8,5)),...pick([.366,.373,.379,.386,.393,.400,.406],[.366,.376,.388,.400],[.372,.402]),...across(.415,.64,pick(8,6,3)),...across(.64,.80,pick(14,8,4)),...across(.80,1.19,pick(16,10,6)),1.19];
    // The skin comes in three parts that share their edges: the face below the lip, the lip
    // itself, and everything above it. The lines between them stay sharp.
    const under=s=>read(edge,s)[1], above=s=>read(crease,s)[1];
    const ends=[foot,under,above].map(f=>{ let s=1.2; for(let i=0;i<12;i++) s=sRear(f(s)); return s; });
    const lineOf=(f,end)=>[...cols,end].map(s=>[s,f(s)]);
    const litIn=(low,high)=>([s,v])=>{ const u=Math.abs(s); return [...lift([s,v]),...normal(u,clamp(v,low?low(u)+.0018:0,high?high(u)-.0018:9))]; };
    const footLine=lineOf(foot,ends[0]), underLine=lineOf(under,ends[1]), aboveLine=lineOf(above,ends[2]);
    const topS=[...across(0,.366,pick(11,8,5)),...across(.366,sEnd,pick(35,22,12)),sEnd,.28].sort((a,b)=>a-b); // the bonnet ends at .28
    const lowV=across(foot(ends[0]),under(ends[1]),pick(11,6,3)).slice(1), highV=across(above(ends[2]),topV(sEnd),pick(10,5,3)).slice(1);
    const bed=thinner(finer(frame,pick(.012,.04,.09)));
    // Points spread evenly along a path.
    const walk=(path,n,closed)=>{ const p=closed?[...path,path[0]]:path, l=[0];
      p.forEach((q,i)=>{ if(i) l.push(l[i-1]+Math.hypot(q[0]-p[i-1][0],q[1]-p[i-1][1])); });
      return range(n,i=>read(p.map((q,k)=>[l[k],...q]),l.at(-1)*i/(closed?n:n-1)).slice(1)); };
    // The walls of an opening are rows from its edge to the inner outline, so that the soft radius stays even.
    const deepRows=pick([0,.11,.22,.37,.58,.8,1],[0,.2,.5,1],[0,.5,1]);
    const walls=(path,inner)=>loft(deepRows.map(t=>path.map((p,i)=>lit(mix(p,inner[i],t)))),{closed:false});
    // Around the opening lies a collar of even strips as wide as spread says, so the light runs smoothly over its edge.
    const opening=(rimPath,innerPath,way,spread)=>{
      const path=near?finer(rimPath,.018,true):finer(rimPath,pick(.02,.04,.08),true).filter((p,i)=>i%pick(1,2,3)===0), n=path.length;
      const fine=walk(innerPath,n*6,true), d=fine.map(p=>Math.hypot(p[0]-path[0][0],p[1]-path[0][1])), from=d.indexOf(Math.min(...d));
      const inner=path.map((p,i)=>fine[(from+6*i)%fine.length]), wide=path.map(spread);
      const row=t=>path.map((p,i)=>{ const a=path[(i+n-1)%n], b=path[(i+1)%n], l=Math.hypot(b[0]-a[0],b[1]-a[1]); return [p[0]+(b[1]-a[1])/l*wide[i]*t,p[1]-(b[0]-a[0])/l*wide[i]*t]; });
      const rows=pick([0,.12,.27,.45,.7,1],[0,.35,1],[0]).map(row), closed=r=>[...r,r[0]].map(p=>lit(p));
      return {path:rows.at(-1),inner,rings:pick([.008,.019],[.012],[]),wall:[walls([...path,path[0]],[...inner,inner[0]]).facing(way),...(level<2?[loft(rows.map(closed),{closed:false}).facing(way)]:[])]};
    };
    const cuts=[opening(rimOfHole,hole,[0,0,-1],()=>.015),
      opening(triRim,tri,[1,0,0],([s,v])=>{ const m=smooth(-.004,.014,((v-.186)*.170-(s-.952)*.152)/.228); return Math.max(.004,Math.min(lerp(.010,.036,m),.62*(read(edge,s)[1]-v))); })];
    const gap=pick(.005,.010,.02), clear=pick(.022,.02,.03), forward=p=>[p[0]*.6,.2,-1];
    const face=skin({rim:[...footLine,...lowV.map(v=>[sRear(v),v]),...underLine.slice().reverse()],holes:[cuts[1]],lift:litIn(null,under),gap,squeeze:.5,firm:!near,
      spots:cols.slice(1).flatMap(s=>{ const f=foot(s), e=under(s); return [...pick([.004,.010],[.010],[]).map(d=>f+d),...pick([.2,.4,.6,.8],[.35,.7],[.5]).map(t=>lerp(f+.012,e,t))].map(v=>[s,v]); })}).facing(forward);
    const lip=loft(pick([0,.07,.2,.38,.58,.8,1],[0,.12,.5,1],[0,1]).map(t=>underLine.map((p,i)=>litIn(under,above)(mix(p,aboveLine[i],t)))),{closed:false}).facing([.6,.5,-1]);
    const halo=pick([.0035,.008,.016],[.012],[]).flatMap(d=>S.inset(finer(lipOfMouth,pick(.022,.05,.1),true),-d).filter(p=>p[0]>.004&&p[1]>above(p[0])+.004));
    const main=skin({rim:[...aboveLine,...highV.map(v=>[endS(v),v]),...topS.slice().reverse().map(s=>[s,topV(s)]),
        ...across(topV(0),frame[0][1],pick(20,10,6)).slice(1).map(v=>[0,v]),...bed],
      holes:[cuts[0]],lift:litIn(above,null),gap:pick(.003,.010,.02),squeeze:.5,firm:!near,
      spots:[...halo,...[...cols.slice(1),1.22].flatMap(s=>[...pick([.07,.18,.32,.47,.61,.74,.87],[.12,.3,.5,.7,.87],[.35,.7]).map(t=>lerp(above(s),S0,t)),
        // Close rows where the wall turns into the brow, there the light changes most.
        ...pick([-.005,.005,.010,.017,.026,.038,.054],[.012,.03],[]).map(d=>S0+d),
        S0,...pick([0,.3,.65],[0],[0]).map(t=>lerp(S0+.074,topV(s)-.088,t)),
        // and where the flat shelf bends up to the bonnet
        ...pick([.088,.078,.069,.060,.050,.034,.017],[.080,.060,.030],[.065]).map(d=>topV(s)-d).filter(v=>v>S0+.066)].map(v=>[s,v])).filter(p=>away(p,lipOfMouth)>clear)]}).facing(forward);
    // Above the inner tip the skin would cover the glass, so it is cut along the lamp, and beyond the corner of the
    // bonnet everything above the lamp goes. The cut lies a little outside the edge, under the rubber collar. Below the
    // lamp it is right at the edge, so the skin goes on a little under the glass.
    const over_=p=>p[0]>cornerX+.004&&p[1]>.54, lampCut=S.inset(lampEdge,-.0009).flatMap((p,i,all)=>{
      if(!over_(p)) return [p[1]<.53 ? mix(p,lampEdge[i],smooth(.306,.33,p[0])) : p];
      const next=all[(i+1)%all.length], x=cornerX-.0015, up=[p[0],p[1]+.04];
      return over_(next) ? [up] : [up,[x,up[1]],[x,lerp(p[1],next[1],(x-p[0])/(next[0]-p[0]))]];
    });
    const flat=pierce(new Shape().add([face,lip,main,walls(bed,walk(mesh,bed.length)).facing([0,0,-1]),...cuts.flatMap(c=>c.wall)]),
      [{path:lampCut,flat:p=>[p[0],p[1]],near:p=>p[0]<.46&&p[1]>.48}]);
    const onSide=p=>Math.abs(p[0])>.6&&(p[2]>-1.985||(p[2]>-2.12&&p[1]<.26&&!(p[4]>.3)));
    add('NOSE',new Shape(),'paint',null,shaded(new Shape().add([flat,mirrored(flat)]),artwork(onSide)));
    // Every free edge turns inwards, so the bumper has a thickness from all sides.
    const hem=[sheet(footLine.map(q=>{ const s=q[0], p=lift(q); return [p,...[[-.004,-.004],[-.012,-.006],[-.045,-.004]].map(([d,y])=>{ const [a,b]=outward(s); return [p[0]+a*d,p[1]+y,p[2]+b*d]; })]; }),{out:[0,-1,0]}),
      sheet([...lowV,...highV].map(v=>{ const p=lift([endS(v),v]); return [p,[p[0]-.009,p[1],p[2]+.001],[p[0]-.05,p[1],p[2]+.001]]; }),{out:[0,0,1]}),
      sheet(topS.filter(s=>s>=.47).map(s=>{ const p=lift([s,topV(s)]), n=normal(s,topV(s)-.002); return [p,p.map((v,i)=>v-n[i]*.012)]; }),{out:[.2,.6,-.2]}),
      // Towards the bonnet the edge folds down into the gap.
      sheet(topS.filter(s=>s<=.28).map(s=>{ const p=lift([s,topV(s)]); return [p,[p[0],p[1]-.0012,p[2]+.0010],[p[0],p[1]-.012,p[2]+.0012]]; }),{out:[0,.3,1]})];
    add('NOSE_EDGES',pair(new Shape().add(hem)),'paint',p=>onSide(p)?sideUV(p):[.5,.5],{crease:60});
    // The floor closes the bumper from below, back to the wheels.
    const floor=sheet(footLine.map(([s,v])=>{ const p=lift([s,v]), [a,b]=outward(s), q=[p[0]+a*-.04,p[1]-.003,p[2]+b*-.04]; return [q,[Math.min(q[0],.49),Math.min(q[1],.12),-1.62]]; }),{out:[0,-1,0]});
    add('NOSE_FLOOR',pair(floor),'black');
    // A wall behind the bumper, so that nobody looks into it past the wheel.
    add('NOSE_WALL',sheet([.135,.29,.415].map(y=>[-1,1].map(k=>[k*(archX(y)-.03),y,-1.645])),{out:[0,0,1]}),'black');

    // ---- wing tip ---------------------------------------------------------------------------------------------------
    const rows=pick(23,11,11), wideRow=pick(28,11,6); // with fewer rows a gap opens at the bent joint to the side panel
    // The points carry the normal of the true surface, at the rear edge that of the side panel. So the light runs on over the joint.
    const litTip=(t,u)=>{
      const h=.004, w=Math.max(u,.03), u0=w-h, u1=Math.min(1,w+h), end=t>=1; // the very edge at the bonnet bends too sharply to measure there
      const a=end ? S.sub(joinAt(w,h),joinAt(w,-h)) : S.sub(tip(t+h,w),tip(Math.max(0,t-h),w)), b=end ? S.sub(joinAt(u1),joinAt(u0)) : S.sub(tip(t,u1),tip(t,u0));
      const n=S.unit(S.cross(a,b)); return [...tip(t,u),...(n[0]<0 ? n.map(v=>-v) : n)];
    };
    // The last points go on under the side panel, beside the bonnet a little outwards, clear of the gap there.
    const wing=loft(range(rows,i=>{ const u=i/(rows-1), p=range(wideRow,j=>litTip(j/(wideRow-1),u)), q=joinAt(u,.008), n=p.at(-1).slice(3); return [...p,[...q.map((v,j)=>v-n[j]*.003+(j?0:.004*smooth(.1,0,u))),...n]]; }),{closed:false}).facing([1,.4,-.2]);
    add('WING_TIPS',new Shape(),'paint',null,shaded(new Shape().add([wing,mirrored(wing)]),three=>three.map(sideUV)));
    add('BUMPER_SEAM',pair(new Shape().add([line(across(1.028,sEnd,pick(10,6,4)).concat(sEnd).map(s=>{ const q=seamAt(s); return [q[0]+.0004,q[1],q[2]-.0002]; }),.0022,pick(5,4,3)),
      line(range(pick(9,5,3),(i,n)=>{ const q=tip(i/(n-1),0); return [q[0],q[1]+.0006,q[2]]; }),.0022,pick(5,4,3))])),'black');
    bonnetEdge(level,pick,across);
    bonnetPins(level,pick);
    kitBolts(level);

    // ---- mouth and side openings ------------------------------------------------------------------------------------------
    const deep=(s,v,d)=>{ const p=onPlan(Math.abs(s),v,0,d); return s<0?S.mirror(p):p; };
    mouthParts(level,pick,{deep,mouth});
    brakeDuct(level,pick,cuts[0]);
    archInlet(level,pick,cuts[1]);

    // ---- side marker ---------------------------------------------------------------------------------------------------------
    const lozenge=(o)=>S.inset(S.ccw(S.rounded([[-.074,-.022,.016],[-.073,.019,.020],[.072,.027,.012],[.077,.004,.03],[.045,-.027,.03],[-.05,-.028,.016]],pick(4,3,2))),o);
    const mark=sOf(2,-1.827), marker=([u,v,d])=>over(mark+u,.398+v,d);
    // A cushion: rings from the edge to the middle, each lying on the skin.
    const cushion=(o,d,h,n)=>loft([o.map(p=>marker([...p,-.001])),...range(n,i=>{ const t=Math.cos(Math.PI/2*i/(n-1)); return o.map(p=>marker([p[0]*Math.max(t,.002),p[1]*Math.max(t,.002),d+h*Math.min(1,Math.sqrt(1-t*t)*1.6)])); })],{caps:false}).facing([1,0,0]);
    add('MARKER_BEZEL',pair(cushion(lozenge(-.0025),.0016,0,pick(4,3,3))),'gasket');
    add('MARKER',pair(cushion(lozenge(.0008),.0024,.0055,pick(6,4,3))),'amber',null,{lamp:'side'});
    if(near) { // fine ribs under the skin of the lens, and the two screws that hold it
      const oval=lozenge(.0070);
      add('MARKER_RIBS',pair(new Shape().add(range(13,i=>{ const u=-.060+i*.0100, [a,b]=spanOf(oval,u); return S.tube(range(5,j=>{ const v=lerp(a,b,j/4), t=Math.min(1,Math.hypot(u/.076,v/.026)); return marker([u,v,.0024+.0055*Math.min(1,Math.sqrt(1-t*t)*1.6)+.0002]); }),.0009,{seg:4}); }))),'amber');
    }

    // ---- artwork on the nose ---------------------------------------------------------------------------------------------------
    const vAt=(s,y)=>{ let a=S0, b=topV(s); for(let i=0;i<20;i++) { const m=(a+b)/2; if(lift([s,m])[1]<y) a=m; else b=m; } return a; };
    // The rows are even in height, so that the letters keep their shape in the view from the front.
    const stamp=(name,s0,s1,y0,y1,t0,t1)=>{
      const n=pick(25,13,13), k=pick(15,8,7), out=pick(.0022,.0022,.0045), rows=range(n,i=>{ const s=lerp(s0,s1,i/(n-1)); return range(k,j=>over(s,vAt(Math.abs(s),lerp(y0,y1,j/(k-1))),out)); });
      const uv=(i,j)=>decal(name,i/(n-1),lerp(t1,t0,j/(k-1))), g=new Shape();
      for(let i=0;i<n-1;i++) for(let j=0;j<k-1;j++) g.quad(rows[i][j],rows[i][j+1],rows[i+1][j+1],rows[i+1][j],uv(i,j),uv(i,j+1),uv(i+1,j+1),uv(i+1,j));
      add(name,g.facing([0,.3,-1]),'paint');
    };
    stamp('robo',-.200,.193,.4860,.5545,.17,.82); // the cell has empty strips above and below the logo

    lamps(pick);
  }

  // Front edge of the bonnet and its gap to the nose. The large part of the bonnet is in shell.js.
  const GAP=.0045;
  function bonnetEdge(level,pick,across) {
    const open=x=>GAP*smooth(cornerX,cornerX-.02,x); // the gap closes where the lamp begins
    const front=x=>x<=cornerX ? bonnetZ(x)+open(x) : upperZ(x);
    const acrossLid=[...across(0,cornerX,pick(12,6,3)),...across(cornerX,lidEnd,pick(16,8,4)),lidEnd];
    const lidRow=x=>range(pick(11,6,3),(j,n)=>{ const z=lerp(front(x),TIP,j/(n-1)); return [x,lid(z,x),z,...lidUp(x,z)]; });
    const lidHalf=loft(acrossLid.map(lidRow),{closed:false}).facing([0,1,0]);
    add('BONNET_TIP',new Shape(),'paint',null,shaded(new Shape().add([lidHalf,mirrored(lidHalf)]),three=>three.map(hoodUV)));
    const xs=range(pick(25,13,7),(i,n)=>lerp(-cornerX,cornerX,i/(n-1))), edge=(x,dy,dz)=>{ const z=front(Math.abs(x)); return [x,lid(z,x)+dy,z+dz]; };
    add('BONNET_HEM',sheet(xs.map(x=>[edge(x,0,0),edge(x,-.0012,-.0010),edge(x,-.011,-.0012)]),{out:[0,-.2,-1]}),'paint',hoodUV);
    // Rubber lies at the bottom of the gap, with a round bead that the bonnet closes on.
    add('BONNET_GAP',sheet(xs.map(x=>{ const z=bonnetZ(Math.abs(x)); return [[x,lid(z,x)-.0088,z-.001],...(level?[]:[[x,lid(z,x)-.0066,z+GAP*.15]]),[x,lid(z,x)-.0058,z+GAP*.5],[x,lid(z,x)-.0085,z+GAP+.002]]; }),{out:[0,1,0]}),'gasket');
  }

  // Two pins hold the bonnet, each with a plate, a spring clip and a thin rope so that the clip does not get lost. Two jets
  // for the washers stand at the rear edge.
  function bonnetPins(level,pick) {
    if(level>1) return;
    const near=!level, X=.452, Z=-1.775, n=lidUp(X,Z), o=overLid(X,Z,0), at=onto(o,n), seg=pick(24,12);
    const flat=(x,z,h)=>overLid(X+x,Z+z,h);
    add('PIN_PLATES',pair(new Shape().add([S.lathe(pick([[-.001,.0240],[.0010,.0238],[.0018,.0228],[.0018,.0095],[.0008,.0088]],[[-.001,.0240],[.0018,.0230],[.0018,.0088]]),seg,{place:at}),
      ...(near?range(3,i=>{ const a=(30+120*i)*S.RAD; return screw(flat(.0168*Math.cos(a),.0168*Math.sin(a),.0018),n,.0021); }):[])])),'alu',null,{crease:30});
    add('PIN_HOLES',pair(S.lathe([[.0009,.0092],[.0009,.0001]],seg,{place:at})),'dark');
    // The pin with its cross hole, and the clip through it.
    const H=.0118, W=S.unit([.82,0,.57]), clip=(a,h,b)=>o.map((v,i)=>v+n[i]*h+W[i]*a+S.cross(n,W)[i]*b);
    add('BONNET_PINS',pair(S.lathe(pick([[.0002,.0050],[.0150,.0050],[.0170,.0044],[.0186,.0026],[.0190,.0001]],[[.0002,.0050],[.0160,.0048],[.0190,.0001]]),pick(14,8),{place:at})),'steel');
    add('PIN_CLIPS',pair(new Shape().add([S.tube([clip(-.016,H,0),clip(.026,H,0)],.0013,{seg:pick(6,3)}),
      S.tube(curve([[.026,H,0],[.0318,H,-.0030],[.0330,H,-.0078],[.0290,H,-.0112],[.0225,H,-.0095],[.0120,H,-.0078],[.0040,H,-.0066],[-.0035,H,-.0066],[-.0100,H,-.0085],[-.0160,H,-.0110]].map(([a,h,b])=>clip(a,h,b)),pick(4,1)),.0013,{seg:pick(6,3)})])),'chrome');
    if(near) {
      const end=[-.052,.030], rope=curve([[.0325,H,-.0070],[.038,.0085,-.018],[.030,.0030,-.034],[.004,.0020,-.044],[-.030,.0020,-.036]],6).map(([a,h,b])=>{ const p=clip(a,0,b); return overLid(p[0],p[2],h); });
      add('PIN_ROPES',pair(S.tube([...rope,overLid(...clip(end[0],0,-end[1]).filter((_,i)=>i!==1),.0030)],.0010,{seg:5})),'cable');
      const r=clip(end[0],0,-end[1]); add('PIN_ROPE_SCREWS',pair(screw(overLid(r[0],r[2],.0002),lidUp(r[0],r[2]),.0034)),'steel');
    }
    // Washer jets: a small wedge with two nozzles.
    const jx=.505, jz=-1.022, up=lidUp(jx,jz), jet=([a,h,b])=>overLid(jx+a,jz+b,h);
    add('WASHER_JETS',pair(loft(pick([[0,1,-.0006],[0,1,.0022],[.12,.94,.0048],[.30,.80,.0066]],[[0,1,-.0006],[0,1,.0030],[.30,.80,.0066]]).map(([,k,h])=>S.roundRect(.0165*k,.0250*k,.0060*k,pick(4,2)).map(([a,b])=>jet([a,h,b]))),{caps:[false,true]}).facing(up)),'black',null,{crease:40});
    if(near) add('WASHER_NOZZLES',pair(new Shape().add([-.0040,.0040].map(a=>S.lathe([[-.0008,.0016],[.0006,.0015],[.0006,.0007],[-.0004,.0001]],8,{place:onto(jet([a,.0050,.0098]),[a*20,.55,1])})))),'chrome');
  }

  // Everything inside the mouth: frame, woven mesh, the cooler of the turbo with its tanks and pipes, and the tow eye.
  function mouthParts(level,pick,{deep,mouth}) {
    const near=!level, far=level===2, COOL=-2.088, loop=(o,d)=>S.inset(mouth,o).map(([s,v])=>deep(s,v,MOUTH+d));
    // The skin cuts the round corners a little. A flat rim behind it closes them, the frame lies on that rim.
    add('MOUTH_EDGE',new Shape().add([loft([loop(-.0100,.0034),loop(0,.0030)],{caps:false}).facing([0,0,-1]),
      loft([mouth.map(([s,v])=>deep(s,v,MOUTH+.0030)),mouth.map(([s,v])=>{ const p=deep(s,v,0); return [p[0],p[1],-1.985]; })],{caps:false}).facing(p=>[-p[0],.29-p[1],0])]),'black');
    if(!far) add('GRILLE_FRAME',loft(pick([[-.0010,.0010],[.0006,-.0012],[.0022,-.0018],[.0070,-.0018],[.0084,-.0006],[.0088,.0070]],[[-.0010,.0010],[.0010,-.0016],[.0080,-.0014],[.0088,.0060]]).map(([o,d])=>loop(o,d)),{caps:false}).facing([0,0,-1]),'gasket',null,{crease:36});
    const inner=S.inset(mouth,.0040), ok=p=>inside(p,inner);
    if(near) {
      add('GRILLE_MESH',woven(ok,[-.40,.40,.222,.360],([s,v,d])=>deep(s,v,MOUTH+.0052-d),{step:.0136,lean:.60,r:.00135,wave:.0012,mid:.284}),'alloy');
      // Clips along the frame hold the mesh.
      const line=S.inset(mouth,.0046), l=[0]; line.forEach((p,i)=>{ if(i) l.push(l[i-1]+Math.hypot(p[0]-line[i-1][0],p[1]-line[i-1][1])); });
      const total=l.at(-1)+Math.hypot(line[0][0]-line.at(-1)[0],line[0][1]-line.at(-1)[1]);
      add('GRILLE_SCREWS',range(16,i=>{ const [,s,v]=read([...line.map((p,k)=>[l[k],...p]),[total,...line[0]]],total*(i+.5)/16), [a,b]=outward(Math.abs(s)); return screw(deep(s,v,MOUTH-.0018),[Math.sign(s)*a*.5,0,b],.0020); }),'steel');
    } else add('GRILLE_MESH',plate(mouth,.002,{place:([s,v,d])=>deep(s,v,MOUTH+.008-d)}).facing([0,0,-1]),'grille',p=>spotOn('guard',clamp(.5+p[0]/.80,0,1),clamp((.358-p[1])/.135,0,1)));

    // ---- the cooler: a core of flat tubes with folded fins between them, a cast tank at each end
    const X=.262, y0=.2185, y1=.3435, CZ=COOL+.030;
    add('COOLER',sheet([[-.45,.45].map(x=>[x,.205,-1.992]),[-.45,.45].map(x=>[x,.375,-1.992])],{out:[0,0,-1]}),'dark');
    if(far) { add('COOLER_CORE',S.box(2*X+.13,y1-y0,.05,{place:S.move(0,(y0+y1)/2,COOL+.025)}),'lead'); return; }
    const tubes=[], fins=[], rows=9, pitch=(y1-y0-.012)/rows;
    for(let i=0;i<=rows;i++) tubes.push(S.box(2*X,i===0||i===rows?.0085:.0036,.056,{bevel:near?.0008:0,place:S.move(0,y0+.006+i*pitch,COOL+.028)}));
    for(const k of [-1,1]) tubes.push(S.box(.0085,y1-y0,.058,{bevel:near?.0012:0,place:S.move(k*(X+.0030),(y0+y1)/2,COOL+.028)}));
    add('COOLER_TUBES',tubes,'alu',null,{crease:40});
    for(let i=0;i<rows;i++) { // one folded strip between two tubes, and the dark core behind it
      const a=y0+.006+i*pitch+.0018, b=a+pitch-.0036;
      if(near) { const fold=range(131,j=>[lerp(-X,X,j/130),j%2?a:b]); fins.push(sheet([-.0011,.0011].map(h=>fold.map(([x,y])=>[x,y+h,COOL+.0018])),{out:[0,0,-1]})); }
    }
    add('COOLER_CORE',new Shape().add([sheet([[-X,X].map(x=>[x,y0,COOL+.0125]),[-X,X].map(x=>[x,y1,COOL+.0125])],{out:[0,0,-1]})]),near?'dark':'grille',near?null:p=>spotOn('grille',clamp(.5+p[0],0,1),clamp((y1-p[1])/.13,0,1)));
    if(near) add('COOLER_FINS',fins,'alu',null,{crease:20});
    // The tank runs from the flat end of the core into a round pipe. A hose with two clamps joins it to the pipe of the turbo.
    const n=pick(28,14), R=.0285, cy=(y0+y1)/2+.004, unitRing=range(n,i=>i/n*S.TAU), sq=a=>{ const c=Math.cos(a), s=Math.sin(a), q=Math.max(Math.abs(c),Math.abs(s)); return [c/q,s/q]; };
    const tank=range(pick(9,5),(i,m)=>{ const t=i/(m-1), k=smooth(0,1,t), x=X+.0068+.064*t; return unitRing.map(a=>{ const [p,q]=sq(a), c=Math.cos(a), s=Math.sin(a), w=.35+.65*k; return [x,lerp((y0+y1)/2,cy,k)+lerp(lerp(q*.0615,s*.0625,.25),s*R,k*w+(1-w)*k*k),lerp(COOL+.028,CZ,k)+lerp(lerp(p*.0285,c*.0290,.25),c*R,k)]; }); });
    add('COOLER_TANKS',pair(loft(tank,{caps:false}).solid()),'alloy',null,{crease:50});
    const tube=(list,seg)=>S.lathe(list,seg,{place:([a,b,c])=>[a,cy+b,CZ+c]});
    add('COOLER_HOSES',pair(tube(pick([[.3250,R+.0006],[.3258,R+.0038],[.3370,R+.0040],[.3440,R+.0040],[.3460,R+.0058],[.3500,R+.0064],[.3540,R+.0058],[.3560,R+.0040],[.3760,R+.0038],[.3768,R+.0006]],[[.3250,R+.0006],[.3258,R+.0038],[.3500,R+.0060],[.3760,R+.0038],[.3768,R+.0006]]),n)),'navy',null,{crease:40});
    const pipe=curve([[.366,cy,CZ],[.400,cy,CZ],[.438,cy+.006,CZ+.008],[.468,cy+.026,CZ+.030],[.486,cy+.058,CZ+.055]],pick(4,2));
    add('COOLER_PIPES',pair(S.tube(pipe,R,{seg:n,caps:false})),'polish');
    add('COOLER_CLAMPS',pair(new Shape().add([.3318,.3672].flatMap(x=>[tube([[x-.0046,R+.0036],[x-.0046,R+.0054],[x+.0046,R+.0054],[x+.0046,R+.0036]],n),...(near?[S.box(.0085,.0075,.0150,{bevel:.0010,place:S.move(x,cy+.012,CZ-R-.0068)}),S.lathe([[-.012,.0021],[.012,.0021],[.012,.0036],[.016,.0036],[.016,.0001]],6,{place:onto([x,cy+.012,CZ-R-.0068],[0,1,0])})]:[])]))),'chrome',null,{crease:36});
    // Two tabs with bolts carry the core on the beam of the bumper.
    add('COOLER_TABS',[-.172,.172].flatMap(x=>[S.box(.034,.020,.0032,{bevel:.0008,place:S.move(x,y1+.006,COOL+.004)}),...(near?[bolt([x,y1+.0065,COOL+.0022],[0,0,-1],.0044)]:[])]),'steel',null,{crease:40});
    add('BUMPER_BEAM',S.box(.86,.030,.030,{bevel:.004,place:S.move(0,.3735,COOL+.034)}),'black');

    // ---- tow eye: a ring of round steel on a threaded shank that comes through the mesh
    const E=deep(.287,.2560,0), C=[E[0],E[1],E[2]+.0060], ring=pick(26,12), r=.0215;
    add('TOW_HOOK',new Shape().add([S.tube(range(ring,i=>{ const a=i/ring*S.TAU; return [C[0],C[1]+r*Math.sin(a),C[2]-r*Math.cos(a)]; }),.0058,{seg:pick(10,6),closed:true}),
      S.lathe([[0,.0052],[.004,.0078],[.0110,.0078],[.0112,.0056],[.100,.0056]],pick(12,6),{place:onto([C[0],C[1],C[2]+r+.0020],[0,0,1])})]),'steel',null,{crease:50});
    if(near) add('TOW_NUT',S.lathe([[-.0040,.0165],[-.0024,.0160],[-.0024,.0098],[.0070,.0098],[.0078,.0084],[.0078,.0050]].map(([a,b])=>[-a,b]).reverse(),6,{place:onto([C[0],C[1],E[2]+MOUTH-.0030],[0,0,1])}).facing([0,0,-1]),'chrome',null,{crease:30});
  }

  // The opening beside the mouth feeds the brake: its walls run into a plate with a round hole, a hose starts there.
  function brakeDuct(level,pick,cut) {
    const near=!level, far=level===2, edge0=cut.inner.map(p=>lift(p)), seg=pick(28,14,8), push=(p,d)=>[p[0]-.25*d,p[1],p[2]+d];
    const mean=edge0.reduce((a,p)=>S.add(a,p),[0,0,0]).map(v=>v/edge0.length), F=S.unit([.25,0,-1]), U=S.unit(S.cross([0,1,0],F)), V=S.cross(F,U), R=.0405, C=push([mean[0]+.004,mean[1]+.003,mean[2]],.052);
    const hub=([a,b,c])=>C.map((v,i)=>v+F[i]*a+U[i]*b+V[i]*c);
    const flat=p=>{ const d=S.sub(p,C), k=S.dot(d,F); return p.map((v,i)=>v-F[i]*k); }, wallEnd=edge0.map(p=>flat(p));
    const round=wallEnd.map(p=>{ const d=S.sub(p,C), t=Math.atan2(S.dot(d,V),S.dot(d,U)); return hub([0,R*Math.cos(t),R*Math.sin(t)]); });
    add('SIDE_DUCT_TUNNEL',pair(loft([edge0,edge0.map((p,i)=>mix(p,wallEnd[i],.86)),wallEnd.map((p,i)=>mix(p,round[i],.10)),round],{caps:false}).flip()),'black',null,{crease:50});
    if(far) { add('SIDE_DUCT_BACK',pair(S.lathe([[.001,R+.001],[-.004,R-.004],[-.004,.0001]],seg,{place:hub})),'dark'); return; }
    const rings=pick(4,2), wave=range(rings*5+1,i=>[.0070+i*.022/(rings*5),R-.0052+[-.0024,.0004,.0018,.0018,.0004][i%5]]).filter((q,i)=>near||i%5===0||i%5===2), open=[[.0302,R-.0042],[.0318,R-.0056],[.0302,R-.0078]];
    add('BRAKE_HOSES',pair(S.lathe([[.0010,R-.0040],...wave,...open],seg,{place:hub})),'gasket');
    add('BRAKE_HOSE_LINING',pair(S.lathe([open[2],...range(pick(25,5),i=>[.0262-i*pick(.0055,.030),R-.0104+(near?[0,.0020,0,-.0020][i%4]:0)]),[-.110,.0001]],seg,{place:hub})),'cable');
    const block=S.box(.018,.008,.008,{bevel:.0010,place:([a,b,c])=>{ const t=2.4, x=[Math.cos(t),Math.sin(t)]; return hub([.0052+c,x[0]*(R+.0012+b)-x[1]*a,x[1]*(R+.0012+b)+x[0]*a]); }});
    add('BRAKE_CLAMPS',pair(new Shape().add([S.lathe([[.0016,R-.0040],[.0018,R-.0016],[.0088,R-.0016],[.0090,R-.0040]],seg,{place:hub}),block])),'polish',null,{crease:36});
  }

  // The duct ahead of the wheel: a dark room, woven mesh in a slim frame and the screws of the frame.
  function archInlet(level,pick,cut) {
    const slot=cut.inner.map(p=>lift(p)), into=(p,d)=>[p[0]-d,p[1],p[2]], ring=S.ccw(slot.map(p=>[p[2],p[1]]));
    // x of the opening at any place in it: the plane that fits its edge best.
    const n=slot.length, m=S.mul(slot.reduce(S.add,[0,0,0]),1/n), q=slot.map(p=>S.sub(p,m)), sum=(i,j)=>q.reduce((s,p)=>s+p[i]*p[j],0), D=sum(2,2)*sum(1,1)-sum(1,2)**2;
    const kz=(sum(0,2)*sum(1,1)-sum(0,1)*sum(1,2))/D, ky=(sum(0,1)*sum(2,2)-sum(0,2)*sum(1,2))/D, at=([z,y,d])=>[m[0]+kz*(z-m[2])+ky*(y-m[1])+d,y,z];
    add('ARCH_INLET_EDGE',pair(loft([slot,slot.map(p=>into(p,level?.006:.034))],{caps:false}).flip()),'black');
    if(level) { add('ARCH_INLET',pair(loft([slot.map(p=>into(p,.004)),slot.map(p=>into(p,.005))],{caps:[false,true]}).facing([1,0,0])),'grille',p=>spotOn('guard',clamp((p[2]+1.87)/.30,0,1),clamp((.30-p[1])/.28,0,1))); return; }
    add('ARCH_INLET_BACK',pair(loft([slot.map(p=>into(p,.033)),slot.map(p=>into(p,.034))],{caps:[false,true]}).facing([1,0,0])),'dark');
    const zs=ring.map(p=>p[0]), ys=ring.map(p=>p[1]), inner=S.inset(ring,.0025);
    add('ARCH_INLET',pair(new Shape().add(woven(p=>inside(p,inner),[Math.min(...zs),Math.max(...zs),Math.min(...ys),Math.max(...ys)],([z,y,d])=>at([z,y,d-.0085]),{step:.0118,lean:.60,r:.0012,wave:.0010,mid:m[1]}))),'alloy');
    add('ARCH_INLET_FRAME',pair(loft([[-.0004,-.0060],[.0004,-.0040],[.0014,-.0034],[.0052,-.0034],[.0062,-.0042],[.0064,-.0100]].map(([o,d])=>S.inset(ring,o).map(([z,y])=>at([z,y,d]))),{caps:false}).facing([1,0,0])),'gasket',null,{crease:36});
    const line=S.inset(ring,.0034), far=(a)=>line.reduce((b,p)=>Math.hypot(p[0]-a[0],p[1]-a[1])<Math.hypot(b[0]-a[0],b[1]-a[1])?p:b);
    add('ARCH_INLET_SCREWS',pair(new Shape().add([[Math.min(...zs),Math.min(...ys)],[Math.max(...zs),Math.min(...ys)],[Math.max(...zs),lerp(Math.min(...ys),Math.max(...ys),.55)],[m[2],lerp(Math.min(...ys),Math.max(...ys),.62)],[Math.max(...zs),Math.max(...ys)]].map(a=>{ const p=far(a); return screw(at([p[0],p[1],-.0036]),[1,0,0],.0019); }))),'steel');
  }

  // Bolts of the body kit: along the wheel openings, and quarter turns that hold the floor under the nose.
  function kitBolts(level) {
    if(level) return;
    const list=[];
    for(const y of [.176,.246,.330,.402,.468]) { const s=sRear(y)-.0125, v=y<=S0?y:(()=>{ let a=S0, b=S0+upper(s).run; for(let i=0;i<20;i++) { const m=(a+b)/2; if(lift([s,m])[1]<y) a=m; else b=m; } return a; })(); list.push(screw(over(s,v,.0002),normal(s,v),.0030)); }
    add('BUMPER_BOLTS',pair(new Shape().add(list)),'steel');
    add('NOSE_FLOOR_SCREWS',pair(new Shape().add([.10,.26,.44,.62,.80,.98].map(s=>{ const p=lift([s,foot(s)]), [a,b]=outward(s); return S.lathe([[-.001,.0092],[.0014,.0086],[.0018,.0060],[.0010,.0056],[.0010,.0001]],12,{place:onto([p[0]-a*.030,p[1]-.0050,p[2]-b*.030],[0,-1,0])}); }))),'steel');
  }

  // ---- headlamps -----------------------------------------------------------------------------------------------------------------
  // Everything is placed in the view from the front, with the depth behind the glass.
  function lamps(pick) {
    const near=pick(1,0,0), far=pick(0,0,1);
    const spot=(x,y,d)=>[x,y,lampZ(x,y,d)];
    const edgeLine=S.ccw(curve(lampEdge,pick(3,2,1),true)), centre=[.56,.553];
    const ringAt=(o,d)=>S.inset(edgeLine,o).map(([x,y])=>spot(x,y,d));
    // Dark gap and rubber round the glass. At the inner tip it goes on to just behind the cut in the nose. Below the glass it
    // goes straight down to 1 mm under the skin. From far away the skin is coarse, so the rubber has to go deeper.
    const deep=pick(.0010,.0010,.0080);
    const reachOut=S.inset(edgeLine,-.0017).map((q,i)=>{ const p=edgeLine[i];
      return p[1]<.53&&p[0]>.306&&p[0]<.436 ? S.add(shelfAt(p[0],lampZ(...p)),[0,-deep,0]) : p[0]<(p[1]<.53 ? .306 : cornerX) ? S.add(noseAt(...q),[0,p[1]<.514?.0010-deep:0,.0008]) : null; });
    const from=reachOut.findIndex((p,i)=>p&&!reachOut.at(i-1)), n=edgeLine.length;
    const tipRun=range(n,i=>(from+i)%n).filter(i=>reachOut[i]);
    add('LAMP_COLLAR',pair(sheet(tipRun.map(i=>[reachOut[i],spot(...edgeLine[i],.0008)]),{out:[-1,.3,-1]})),'gasket');
    const low=edgeLine.map((p,i)=>{ const a=edgeLine.at(i-1), b=edgeLine[(i+1)%edgeLine.length], l=Math.hypot(b[0]-a[0],b[1]-a[1]); return smooth(.55,.9,(b[0]-a[0])/l); });
    const first=S.inset(edgeLine,-.0005).map(([x,y],i)=>spot(x,y-.0008*low[i],.0005+(.0024+.0026*smooth(.37,.33,x))*low[i]));
    add('HEADLAMP_SEAL',pair(loft([first,ringAt(.0012,.006),ringAt(.0055,.008),ringAt(.0070,.004)],{caps:false}).facing([.2,.3,-1])),'gasket');
    const dome=(o,d,n)=>loft(range(n,i=>{ const t=(i+.001)/(n-1+.001); return S.inset(edgeLine,o).map(p=>{ const [x,y]=mix(centre,p,t); return spot(x,y,d-.004*Math.sqrt(Math.max(0,1-t**6))); }); }),{caps:false}).facing([.2,.4,-1]);
    add('CLEAR_LENSES',pair(dome(.0062,.003,pick(6,4,3))),'glass');
    // The glass is 3 mm thick. Its ground edge shows as a bright line just inside the rubber.
    if(!far) add('LENS_EDGES',pair(loft(pick([[.0064,.0042],[.0072,.0052],[.0084,.0058],[.0088,.0072]],[[.0064,.0042],[.0088,.0066]]).map(([o,d])=>ringAt(o,d)),{caps:false}).facing([.1,.3,-1])),'canGlass',null,{crease:20});

    // ---- the case: walls, back and a bright frame along the inside of the glass
    const depth=(x)=>lerp(.030,.062,smooth(.27,.42,x))*lerp(1,.75,smooth(.70,.80,x));
    const back=(o,k)=>S.inset(edgeLine,o).map(([x,y])=>spot(x,y,depth(x)*k));
    add('HEADLAMP_PODS',pair(loft([S.inset(edgeLine,.0110).map(([x,y])=>spot(x,y,.0095)),back(.0118,.6),back(.013,1),
      ...range(pick(4,2,2),(i,n)=>S.inset(edgeLine,.013).map(p=>{ const [x,y]=mix(p,centre,(i+1)/n*.999); return spot(x,y,depth(x)); }))],{caps:false}).facing([.1,.4,-1])),'alloy');
    add('HEADLAMP_FRAME',pair(loft([[.0090,.0074],[.0096,.0066],[.0130,.0074],[.0142,.0095],[.0144,.020]].filter((r,i)=>pick(1,i!==1,i%2===0)).map(([o,d])=>ringAt(o,d)),{caps:false}).facing([.1,.3,-1])),'chrome');

    // ---- fluted panels fill the case between the chambers. Every flute is a small roof, so each side takes its own light.
    const inner=S.inset(edgeLine,.0162);
    const fluted=(x0,x1,d0,d1,pitch)=>{ // d0 at the edges, d1 how much deeper in the middle of its height
      const k=Math.max(1,Math.round((x1-x0)/pitch)), step=pick(2,1,1), xs=range(k*step+1,i=>lerp(x0,x1,i/(k*step)));
      return sheet(xs.map((x,i)=>{ const [a,b]=spanOf(inner,x)||[.55,.551], up=i%2===0&&step===2; return range(pick(5,3,2),(j,m)=>{ const t=j/(m-1); return spot(x,lerp(a,b,t),d0+(d1-d0)*4*t*(1-t)+(up?.0026:0)); }); }),{out:[0,.1,-1]});
    };
    const end=(x,d0,d1,way)=>{ const [a,b]=spanOf(inner,x); return sheet([d0,d1].map(d=>[a,b].map(y=>spot(x,y,d))),{out:[way,0,-.1]}); };
    if(!far) add('LAMP_FLUTES',pair(new Shape().add([fluted(.291,.382,.0150,.0215,.0065),fluted(.4585,.4865,.0150,.0240,.0056),fluted(.6455,.690,.0150,.0240,.0064),end(.382,.0150,.040,1),end(.4585,.0150,.040,-1),end(.4865,.0150,.040,1),end(.6455,.0150,.040,-1),end(.690,.0150,.040,1)])),'polish',null,{crease:16});

    // ---- main reflector: a deep bowl made of separate mirror fields with steps between them
    const mid=[.566,.556], main=S.ccw(S.rounded([[.489,.5195,.004],[.489,.596,.004],[.60,.6045,.02],[.640,.585,.03],[.640,.538,.03],[.622,.5195,.012]],pick(5,3,2)));
    const cell=(outline,mid,front,deep,n)=>range(n,(i)=>{ const t=1-i/(n-1); return outline.map(p=>{ const [x,y]=mix(mid,p,Math.max(t,.002)); return spot(x,y,lerp(front,deep,1-t*t)); }); });
    const share=(x,y)=>{ // 0 in the middle of the bowl, 1 at its outline
      let far=9; main.forEach((p,i)=>{ const q=main[(i+1)%main.length], ax=x-mid[0], ay=y-mid[1], ex=q[0]-p[0], ey=q[1]-p[1], d=ax*ey-ay*ex; if(Math.abs(d)<1e-12) return;
        const t=((p[0]-mid[0])*ey-(p[1]-mid[1])*ex)/d, u=((p[0]-mid[0])*ay-(p[1]-mid[1])*ax)/d; if(t>0&&u>=-1e-6&&u<=1+1e-6) far=Math.min(far,t); }); return Math.min(1,1/far); };
    const bowl=(x,y,d=0)=>{ const t=share(x,y); return spot(x,y,lerp(.016,.056,1-t*t)-d); };
    add('REFLECTOR_0',pair(loft(cell(main,mid,.016,.056,pick(7,4,3)),{caps:false}).facing([0,0,-1])),far?'lens':'polish',far?p=>spotOn('headlamp',clamp((Math.abs(p[0])-.485)/.16,0,1),clamp((.608-p[1])/.092,0,1)):null,{...(far?{lamp:'head'}:{}),crease:70});
    if(!far) {
      // The fields: x borders of the columns and shares of the height. The coated glass gives some of them a cold tint,
      // the ones below the bulb throw the light and glow with it.
      const xs=[.4915,.5040,.5170,.5305,.5445,.5590,.5735,.5880,.6025,.6160,.6275,.6370], hs=[0,.22,.42,.61,.80,1], groups={ glow:[], plain:[], tint:[] }, field=S.inset(main,.0022);
      for(let c=0;c<xs.length-1;c++) for(let r=0;r<hs.length-1;r++) {
        const x0=xs[c]+.0005, x1=xs[c+1]-.0005, k=pick(4,3), m=pick(4,2), h=pick(.0020,.0020);
        const rows=range(k,i=>{ const x=lerp(x0,x1,i/(k-1)), [a,b]=spanOf(field,x)||[.55,.551]; return range(m,j=>{ const y=lerp(lerp(a,b,hs[r])+.0004,lerp(a,b,hs[r+1])-.0004,j/(m-1)), u=2*i/(k-1)-1, v=2*j/(m-1)-1; return bowl(x,y,.0018+h*(1-u*u)*.8+h*(1-v*v)*.25); }); });
        const skirt=(a,b)=>sheet([a,a.map((p,i)=>[p[0],p[1],p[2]+.0026])],{out:b});
        const g=[sheet(rows,{out:[0,0,-1]}),...(near?[skirt(rows[0],[-1,0,0]),skirt(rows.at(-1),[1,0,0]),skirt(rows.map(q=>q[0]),[0,-1,0]),skirt(rows.map(q=>q.at(-1)),[0,1,0])]:[])];
        const kind=r<2&&c>2&&c<9-r ? 'glow' : r>1&&(c*2+r)%5<2 ? 'tint' : 'plain';
        groups[kind].push(...g);
      }
      add('REFLECTOR_FIELDS',pair(new Shape().add(groups.plain)),'chrome',null,{crease:34});
      add('REFLECTOR_COATED',pair(new Shape().add(groups.tint)),'blueGrey',null,{crease:34});
      add('REFLECTOR_GLOW',pair(new Shape().add(groups.glow)),'lens',p=>spotOn('headlamp',clamp((Math.abs(p[0])-.485)/.16,0,1),clamp((.608-p[1])/.092,0,1)),{lamp:'head',crease:34});
    }
    add('REFLECTOR_EDGE',pair(S.tube(main.map(([x,y])=>spot(x,y,.0155)),.0018,{seg:pick(6,4,3),closed:true})),'chrome');

    // ---- the bulb in the main bowl: a glass tube on its socket, and a polished cap in front that keeps the glare down
    const seg=pick(28,14,8), aim=(x,y,d)=>{ const o=spot(x,y,d); return ([a,b,c])=>[o[0]+b,o[1]+c,o[2]-a]; };
    const ball=aim(.566,.552,.030);
    add('PROJECTOR_0',pair(new Shape().add([S.lathe(pick([[-.0035,.0166],[-.0030,.0176],[0,.0182],[.0050,.0174],[.0100,.0146],[.0136,.0100],[.0156,.0050],[.0162,.0001]],[[-.0035,.0170],[.0040,.0176],[.0120,.0125],[.0162,.0001]],[[-.0035,.0176],[.0090,.0150],[.0162,.0001]]),seg,{place:ball}),
      ...(near?[90,210,330].map(t=>{ const c=Math.cos(t*S.RAD), s=Math.sin(t*S.RAD); return S.tube([[-.0010,.0172],[-.0060,.0205],[-.0135,.0215]].map(([a,r])=>ball([a,r*c,r*s])),.0011,{seg:5}); }):[S.tube([[.566,.5345,.030],[.566,.522,.022]].map(q=>spot(...q)),.0022,{seg:pick(6,4,3),caps:false})])])),'chrome');
    add('MAIN_BEAM_0',pair(new Shape().add([S.lathe([[-.0050,.0235],[-.0010,.0222],[-.0030,.0150]],seg,{place:ball})])),'white',null,{lamp:'head'});
    if(near) add('BULB_SOCKETS',pair(S.lathe([[-.0230,.0145],[-.0170,.0145],[-.0160,.0115],[-.0100,.0110],[-.0096,.0060],[-.0040,.0060]],seg,{place:ball})),'steel',null,{crease:30});

    // ---- the inner chamber: a projector in a stepped sleeve
    const F=S.unit([.10,.34,-1]), O=spot(.4215,.5535,.030), U=S.unit(S.cross([0,1,0],F)), V=S.cross(F,U), eye=([a,b,c])=>O.map((v,i)=>v+F[i]*a+U[i]*b+V[i]*c), spun=(rows,k=pick(40,18,10))=>S.lathe(rows,k,{place:eye});
    // Its flange closes the opening up to the flutes beside it.
    const slim=S.inset(edgeLine,.0165), flange=circle(1,pick(40,18,10)).map(([a,b])=>{ const x=.4215+a*.0362, [lo,hi]=spanOf(slim,x); return [x,clamp(.5535+b*.0362,lo,hi)]; });
    const ringOf=(r,a)=>circle(r,flange.length).map(([b,c])=>eye([a,-b,c]));
    add('REFLECTOR_1',pair(loft([flange.map(([x,y])=>spot(x,y,.0400)),flange.map(([x,y])=>spot(x,y,.0185)),flange.map(([x,y])=>spot(x,y,.0160)),ringOf(.0338,.0060),ringOf(.0325,.0062),ringOf(.0312,.0040)].slice(pick(0,1,2)),{caps:false}).facing([0,0,-1])),'polish',null,{crease:32});
    add('PROJECTOR_SLEEVE',pair(spun(pick([[.0040,.0312],[-.0030,.0304],[-.0030,.0288],[-.0100,.0280],[-.0100,.0264],[-.0170,.0256],[-.0170,.0238]],[[.0040,.0312],[-.0070,.0285],[-.0170,.0238]],[[.0040,.0312],[-.0170,.0238]]))),'chrome',null,{crease:30});
    add('PROJECTOR_1',pair(spun(pick([[-.0170,.0238],[-.0050,.0238],[-.0036,.0230],[-.0036,.0212],[-.0080,.0206]],[[-.0170,.0238],[-.0036,.0230],[-.0060,.0206]],[[-.0036,.0236],[-.0060,.0200]]))),'gasket',null,{crease:30});
    const lens=(t0,t1,n)=>spun(range(n,i=>{ const t=lerp(t0,t1,i/(n-1)); return [-.0080+.0150*Math.sin(t),Math.max(.0001,.0207*Math.cos(t))]; }));
    add('PROJECTOR_LENS',pair(lens(0,1.05,pick(7,4,2))),'mirrorGlass');
    add('MAIN_BEAM_1',pair(lens(1.05,Math.PI/2,pick(5,3,2))),'lens',null,{lamp:'head'});
    if(near) add('PROJECTOR_SCREWS',pair(new Shape().add([35,145,215,325].map(t=>{ const c=Math.cos(t*S.RAD), s=Math.sin(t*S.RAD); return S.lathe([[.0050,.0022],[.0074,.0020],[.0078,.0011],[.0066,.0010],[.0066,.0001]],8,{place:([a,b,q])=>eye([a,.0331*c+b,.0331*s+q])}); }))),'steel');

    // ---- turn signal at the outer end: an amber lens with upright prisms in its own bright box
    const amber=S.ccw(S.rounded([[.694,.5225,.005],[.696,.594,.008],[.712,.590,.02],[.752,.566,.04],[.784,.536,.015],[.784,.5225,.006]],pick(5,3,2)));
    if(far) add('CORNER_LENSES',pair(loft(cell(amber,[.738,.553],.018,.010,2),{caps:false}).facing([.2,.1,-1])),'amber',p=>spotOn('markerFront',clamp((Math.abs(p[0])-.685)/.105,0,1),clamp((.598-p[1])/.08,0,1)),{lamp:'side'});
    else {
      const face=S.inset(amber,.0014), xs=face.map(p=>p[0]), x0=Math.min(...xs)+.0004, x1=Math.max(...xs)-.0004, k=pick(15,7);
      const front=(x,y)=>.0130-.0034*Math.sqrt(Math.max(0,1-((x-.738)/.052)**2));
      add('CORNER_LENSES',pair(sheet(range(2*k+1,i=>{ const x=lerp(x0,x1,i/(2*k)), [a,b]=spanOf(face,x); return range(pick(5,3),(j,m)=>{ const t=j/(m-1); return spot(x,lerp(a,b,t),front(x)+(i%2?0:.0022)+.0030*(2*t-1)**4); }); }),{out:[.2,.1,-1]})),'amber',null,{crease:14});
      // Thin bars in the valleys between the prisms carry the light.
      add('INDICATOR_RIBS',pair(new Shape().add(range(k-1,i=>{ const x=lerp(x0,x1,(2*i+2)/(2*k)), [a,b]=spanOf(S.inset(amber,.0040),x)||[0,0]; return b-a<.006 ? new Shape() : S.tube([a,b].map(y=>spot(x,y,front(x)+.0010)),.0014,{seg:pick(4,3)}); }))),'ledAmber',null,{lamp:'side'});
      add('CORNER_RIMS',pair(loft([[0,.0185],[0,.0128],[.0007,.0120],[.0017,.0122],[.0017,.0150]].map(([o,d])=>S.inset(amber,o).map(([x,y])=>spot(x,y,d))),{caps:false}).facing([.1,.1,-1])),'amber');
      add('CORNER_BOXES',pair(loft([S.inset(amber,-.0016).map(([x,y])=>spot(x,y,.0150)),S.inset(amber,-.0028).map(([x,y])=>spot(x,y,.0135)),S.inset(amber,-.0040).map(([x,y])=>spot(x,y,.0150)),S.inset(amber,-.0040).map(([x,y])=>spot(x,y,.038))],{caps:false}).facing([.1,.1,-1])),'chrome',null,{crease:40});
    }
    add('CORNER_WALL',pair(loft([amber.map(([x,y])=>spot(x,y,.0175)),amber.map(([x,y])=>spot(x,y,.046))],{caps:false})),'amber');
  }

  return frontEnd;
};
Object.assign(module.exports,{ onto, screw, bolt, woven, spanOf, skin, pierce, shaded, mirrored, artwork, inside, away, soft, bend, read, fair });
