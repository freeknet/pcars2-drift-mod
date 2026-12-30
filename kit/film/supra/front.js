// Front end of the Supra: bumper with its openings, nose panel, headlamps and bonnet vents.
// The bumper is one skin. A point on it is given by s, metres along the plan line from the
// middle to the wheel arch, and v, the height. depth() pushes the skin in and out.
'use strict';
const S = require('../../delorean/textures/shapes');
const { Shape, Skin, curve, range, sheet, mix, lerp, smooth, clamp, loft, plate, roundRect, circle } = S;
const { place: spotOn } = require('../../delorean/textures/sheet');
const { sideUV, decal } = require('../paint');

// ---- skins with openings, also used by rear.js ----------------------------------------------
const TURN = Math.PI*2;
const mid3 = (a,b,c) => [(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3];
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
function triangles(points) {
  // A tiny shake, because four corners of a square would have two answers.
  const q = points.map(([x,y],i)=>[x+2e-7*Math.sin(i*12.9898),y+2e-7*Math.sin(i*78.233)]);
  const n = q.length;
  q.push([-60,-40],[60,-40],[0,80]);
  const round = (a,b,c) => {
    const [x1,y1]=q[a],[x2,y2]=q[b],[x3,y3]=q[c];
    const bx=x2-x1,by=y2-y1,cx=x3-x1,cy=y3-y1,d=2*(bx*cy-by*cx);
    const x=(cy*(bx*bx+by*by)-by*(cx*cx+cy*cy))/d, y=(bx*(cx*cx+cy*cy)-cx*(bx*bx+by*by))/d;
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
// A skin in the flat: rim and holes are closed outlines, spots loose points between them.
// lift takes a flat point onto the car. rings are the distances of the rows round a hole: they
// go round it as clean bands, because the light shows every stray edge on a soft radius.
function skin({rim,holes=[],spots=[],lift,gap=.006}) {
  const out=new Shape();
  const collars = holes.map(({path,rings=[]})=>{
    const rows=[S.ccw(path),...rings.map(d=>S.inset(S.ccw(path),-d))], lifted=rows.map(row=>row.map(lift)), n=path.length;
    for (let k=0;k<rings.length;k++) for (let i=0;i<n;i++) {
      const j=(i+1)%n, [a,b,c,d]=[lifted[k][i],lifted[k][j],lifted[k+1][j],lifted[k+1][i]];
      out.tri(a,c,b); out.tri(a,d,c);
    }
    return rows.at(-1);
  });
  const loose = spots.filter(p=>away(p,rim)<-gap&&collars.every(h=>away(p,h)>gap));
  const flat = [rim,...collars].flat().concat(loose), on=flat.map(lift);
  for (const [a,b,c] of triangles(flat)) {
    const [A,B,C]=[flat[a],flat[b],flat[c]], m=mid3(A,B,C);
    const area=Math.abs((B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]));
    if (area<4e-8 || !inside(m,rim) || collars.some(h=>inside(m,h))) continue;
    out.tri(on[a],on[b],on[c]);
  }
  return out;
}
const cross2 = (a,b,p) => (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
// Cuts openings out of a finished shape. flat maps a point to the plane of the outline,
// near says which points can be meant at all. Corners that bring a uv keep it.
function pierce(shape, openings) {
  const work = openings.map(o=>({...o,
    box:[0,1].map(k=>[Math.min(...o.path.map(p=>p[k])),Math.max(...o.path.map(p=>p[k]))]),
    bits:S.triangles(o.path).map(t=>S.ccw(t.map(i=>o.path[i])))}));
  const split = (poly,a,b) => {
    const left=[],right=[];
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
    let parts=[t.slice(0,3).map((p,i)=>({p,t:t[3+i]}))];
    for (const o of work) {
      if (!t.slice(0,3).every(o.near)) continue;
      const flat=t.slice(0,3).map(o.flat);
      if ([0,1].some(k=>flat.every(p=>p[k]<o.box[k][0])||flat.every(p=>p[k]>o.box[k][1]))) continue;
      parts=parts.flatMap(tri=>{
        let polys=[tri.map(q=>({...q,f:o.flat(q.p)}))];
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
        return polys.flatMap(poly=>range(poly.length-2,i=>[poly[0],poly[i+1],poly[i+2]]));
      });
    }
    for (const q of parts) out.tri(...q.map(c=>c.p),...(q[0].t?q.map(c=>c.t):[]));
  }
  return out;
}
// More points on the long pieces of an outline.
const finer = (path,step,closed) => path.flatMap((p,i)=>{
  if (!closed&&i===path.length-1) return [p];
  const q=path[(i+1)%path.length], n=Math.max(1,Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/step));
  return range(n,k=>mix(p,q,k/n));
});
// Points of a skin can carry their own normal (x y z nx ny nz). Then the light follows the true
// surface and not the triangles. The result goes into add() as options, with an empty shape.
const flip = ([x,y,z,a,b,c]) => [-x,y,z,-a,b,c];
function shaded(shape, uv, ...more) {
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
  for (const p of more) {
    const n=out.positions.length/3;
    for (const k of ['positions','normals','uvs']) out[k].push(...p[k]);
    out.indices.push(...p.indices.map(i=>i+n));
  }
  return out;
}
const mirrored = shape => { const o=new Shape(); o.t=shape.t.map(([a,b,c])=>[flip(a),flip(c),flip(b)]); return o; };
// Plain colour near the middle of the car, the artwork of the sides from there on.
// The limit is a distance from the middle, or a function that gives it for each height.
const artwork = limit => three => three.some(([x,y])=>Math.abs(x)<(limit.call?limit(y):limit)) ? three.map(()=>[.5,.5]) : three.map(sideUV);
const coat = (shapes,limit) => { const o=new Shape().add(shapes); o.t=o.t.map(t=>[...t.slice(0,3),...artwork(limit)(t.slice(0,3))]); return o; };
// How far an edge with a soft radius lies under the skin, d metres away from the opening.
const soft = (d,r) => d>=r ? 0 : r-Math.sqrt(Math.max(0,r*r-(r-Math.max(0,d))**2));

// ---- small hardware for both ends of the car --------------------------------------------------
// A place on a surface with its own directions: u, v along it and w away from it.
const seat = (o,n,up=[0,1,0]) => { const u=S.unit(S.cross(Math.abs(S.dot(up,n))>.95?[0,0,1]:up,n)); return S.frame(o,u,S.cross(n,u),n); };
const spin = (points,n,place) => S.lathe(points,n,{place:([w,u,v])=>place([u,v,w])});
// Screw with a round head and a socket, on a washer.
const screw = (place,r=.004) => spin([[-.0006,r*1.8],[.0009,r*1.7],[.0010,r],[r*.55,r*.97],[r*.85,r*.72],[r*.85,r*.45],[r*.40,r*.42],[r*.40,.0001]],8,place);
// Bolt with six sides, on a washer.
const hexHead = (place,r=.005) => new Shape().add(spin([[-.0006,r*1.6],[.0011,r*1.55],[.0011,.0001]],12,place),spin([[.0011,r],[r*.95,r],[r*1.15,r*.84],[r*1.15,.0001]],6,place));
// Wires that run over and under each other, cut at a closed outline. put(point, height) brings them
// onto the car. Give the piece a crease of 130, then three sides look like a round wire.
function woven(path, step, r, put, {tilt=.62,seg=3}={}) {
  const lo=[0,1].map(k=>Math.min(...path.map(p=>p[k]))), hi=[0,1].map(k=>Math.max(...path.map(p=>p[k])));
  const up=tilt*step/2, rows=Math.ceil((hi[1]-lo[1])/up), lean=Math.ceil(rows/2)+1, n=Math.ceil((hi[0]-lo[0])/step)+1, wires=[];
  for (const k of [-1,1]) for (let c=-lean;c<=n+lean;c++) {
    const at=m=>[lo[0]+c*step+k*m*step/2,lo[1]+(m-.5)*up], cut=(a,b)=>{ for (let i=0;i<7;i++) { const m=mix(a,b,.5); if (inside(m,path)) a=m; else b=m; } return a; };
    let run=[];
    for (let m=0;m<=rows+1;m++) {
      if (inside(at(m),path)) { if (!run.length&&m) run.push([cut(at(m),at(m-1)),0]); run.push([at(m),k*(m%2?-1:1)]); continue; }
      if (run.length) { run.push([cut(at(m-1),at(m)),0]); if (run.length>2) wires.push(S.tube(run.map(([p,h])=>put(p,h*r)),r,{seg,caps:[false,false]})); run=[]; }
    }
  }
  return new Shape().add(wires);
}

module.exports = shape => {
  const { nose, add, pair, line, ring, at, flank, shoulder, hood, top } = shape;

  // ---- the plan line of the bumper: x and z along s, with the direction that points outwards --
  const brow = .52;
  const plan = [];
  curve([[-.2,-2.232],[0,-2.243],[.2,-2.232],[.4,-2.198],[.55,-2.158],[.66,-2.121],[.75,-2.076],
    [.82,-2.018],[.86,-1.95],[.877,-1.87],[.883,-1.78],[.886,-1.66],[.886,-1.5]],24).slice(24)
    .forEach(([x,z],i)=>plan.push([i?plan[i-1][0]+Math.hypot(x-plan[i-1][1],z-plan[i-1][2]):0,x,z]));
  const find = (k,v) => {
    const i=clamp(plan.findIndex(p=>p[k]>=v),1,plan.length-1), a=plan[i-1], b=plan[i];
    return mix(a,b,(v-a[k])/(b[k]-a[k]));
  };
  const slope = s => {
    const a=find(0,Math.max(0,s-.012)), b=find(0,s+.012), l=Math.hypot(b[1]-a[1],b[2]-a[2]);
    return s<1e-6 ? [0,-1] : [(b[2]-a[2])/l,-(b[1]-a[1])/l];
  };
  // True as soon as shell.js has cut the openings of this file out of its panels.
  let pierced = false;
  const out = (s,v,d=0) => {
    const [,x,z]=find(0,s), [a,b]=slope(s);
    // The front corner of an uncut body needs more room behind the bumper.
    if (!pierced) d+=.034*smooth(.68,.80,s)*smooth(.98,.85,s);
    return [x+a*d,v,z+b*d];
  };
  const sx = x => find(1,x)[0], sz = z => find(2,z)[0];
  // The rear edge follows the wheel arch.
  const arch = curve([[.10,-1.690],[.141,-1.691],[.271,-1.694],[.377,-1.672],[.488,-1.629],[.589,-1.561],[.64,-1.52]],8);
  const rear = v => { const i=clamp(arch.findIndex(p=>p[0]>=v),1,arch.length-1); return sz(lerp(arch[i-1][1],arch[i][1],(v-arch[i-1][0])/(arch[i][0]-arch[i-1][0]))); };

  // ---- the line where the bumper meets bonnet and wings -------------------------------------
  const seamHeight = z => lerp(.565,.589,clamp((z+2.03)/.47,0,1));
  const bodyX = (z,y) => {
    if (y<=at(z)[2]) return flank(z,y);
    let a=0,b=flank(z,at(z)[2]);
    for (let i=0;i<24;i++) { const m=(a+b)/2; if (top(z,m)>y) a=m; else b=m; }
    return a;
  };
  const corner = bodyX(nose,.565);
  const seam = [...range(16,(i,n)=>{ const x=corner*i/n; return [x,hood(nose,x),nose]; }),
    ...range(40,(i,n)=>{ const z=lerp(nose,-1.52,(i/(n-1))**1.3), y=seamHeight(z); return [bodyX(z,y),y,z]; })];
  const run=[0];
  seam.forEach((p,i)=>{ if(i) run.push(run[i-1]+Math.hypot(...S.sub(p,seam[i-1]))); });
  const seamAt = u => { const i=clamp(run.findIndex(r=>r>=u),1,run.length-1); return mix(seam[i-1],seam[i],(u-run[i-1])/(run[i]-run[i-1])); };
  const seamBy = (k,v) => { const i=clamp(seam.findIndex(p=>p[k]>=v&&(k===0||p[2]>nose+.001)),1,seam.length-1); return lerp(run[i-1],run[i],clamp((v-seam[i-1][k])/(seam[i][k]-seam[i-1][k]),0,1)); };
  const s1=sx(.5), s2=sz(-1.93), u1=seamBy(0,.5), u2=seamBy(2,-1.93);
  const upper = s => seamAt(s<=s1 ? seamBy(0,find(0,s)[1]) : s>=s2 ? seamBy(2,find(0,s)[2]) : lerp(u1,u2,(s-s1)/(s2-s1)));
  // The way down over the body at the seam, so that the nose goes on without a bend.
  const downhill = ([x,y,z]) => {
    if (y<=at(z)[2]+.004) return [0,-1,0];
    const gx=(top(z,x+.004)-top(z,Math.max(0,x-.004)))/.008, gz=(top(Math.max(nose,z)+.008,x)-top(Math.max(nose,z),x))/.008;
    return S.unit([-gx,-(gx*gx+gz*gz),-gz]);
  };
  const height = new Map();
  const rise = s => { if(!height.has(s)) { const a=out(s,brow), b=upper(s); height.set(s,Math.hypot(...S.sub(b,a))*1.04); } return height.get(s); };

  // ---- openings, all in s and v ---------------------------------------------------------------
  const both = path => S.ccw([...path,...path.slice().reverse().filter(p=>p[0]>0).map(([s,v])=>[-s,v])]);
  const mesh = S.rounded([[0,.430,0],[.386,.436,.012],[.380,.366,.05],[.345,.288,.045],[0,.284,0]],5);
  const crest = S.rounded([[0,.502,0],[.452,.502,.035],[.452,.33,.1],[.405,.212,.07],[0,.212,0]],8);
  const mouth = both(mesh), frame = both(crest);
  const duct = S.rounded([[.683,.488,.014],[.905,.495,.022],[.918,.453,.03],[.872,.368,.012],[.682,.364,.01],[.674,.404,.03]],5);
  const slot = S.rounded([[.507,.315,.012],[.81,.329,.03],[.848,.319,.016],[.800,.283,.05],[.68,.260,.05],[.512,.249,.012]],5);
  const fog = {s:.572,v:.415,r:.066};
  const fogHole = circle(fog.r,28).map(([a,b])=>[fog.s+a,fog.v+b]);
  const port = circle(1,20).map(([a,b])=>[.832+.044*a+.004*b,.213+.024*b]);
  const inlet = S.rounded([[-1.848,.392,.02],[-1.838,.43,.03],[-1.808,.448,.02],[-1.745,.449,.012],[-1.757,.39,.03],[-1.759,.329,.012],[-1.832,.323,.016],[-1.846,.352,.02]].map(([z,v,r])=>[sz(z),v,r]),4);
  const holes = [[duct,.013],[slot,.013],[fogHole,.012],[port,.012],[inlet,.013]];

  const MOUTH = .122; // depth of the wire mesh behind the plan line
  // The lower edge climbs a little from the wheel arch to the front corner.
  const foot = s => s<.9 ? lerp(.166,.176,smooth(.5,.9,s)) : lerp(.176,.143,(s-.9)/.32);
  // The crease above the chin: straight under the mouth, dipping below the slots.
  const ridge = [[0,.290],[.44,.290],[.52,.238],[.70,.248],[.80,.268],[.88,.295],[.96,.310],[1.3,.304]];
  const crease = s => { const k=clamp(ridge.findIndex(p=>p[0]>s),1,ridge.length-1); return lerp(ridge[k-1][1],ridge[k][1],smooth(ridge[k-1][0],ridge[k][0],s)); };

  // How far the skin stands out from the plan line below the brow.
  function depth(s,v) {
    const chin=foot(s), reach=lerp(lerp(.040,.046,smooth(.3,.8,s)),.012,smooth(.84,1.12,s));
    const start=crease(s);
    // Below the ridge the chin is hollow and sweeps out to the lip.
    const w=clamp((start-v)/(start-chin-.026),0,1);
    const lip=reach*lerp(smooth(start,.235,v),w**1.9,smooth(.44,.62,s))+.010*smooth(.48,.66,s)*Math.exp(-(((v-start-.002)/.016)**2));
    const ledge=-.021*smooth(.518,.490,v)*smooth(1.02,.92,s);
    // The ring of the fog lamp looks straight ahead while the skin falls back.
    const r=Math.hypot(s-fog.s,v-fog.v), pod=smooth(.112,.080,r)*smooth(.519,.493,v)*(.019+.27*(s-fog.s));
    let d=lip+ledge+pod;
    for (const [path,r] of holes) d-=soft(away([s,v],path),r);
    const a=away([s,v],frame);
    if (a<0) { const b=Math.max(0,away([s,v],mouth)); d=lerp(d,-MOUTH,(-a/(b-a))**lerp(1.35,1.22,smooth(.30,.24,v))); }
    return d-.007*smooth(chin+.012,chin,v)**2;
  }
  const lift = ([s,v]) => {
    s=Math.abs(s);
    if (v<=brow) return out(s,v,depth(s,v));
    const t=(v-brow)/rise(s), a=out(s,brow), b=upper(s), l=rise(s), e=downhill(b), q=(1-t);
    const p1=[a[0],a[1]+.42*l,a[2]], p2=b.map((x,i)=>x+e[i]*.36*l);
    return a.map((x,i)=>q**3*x+3*q*q*t*p1[i]+3*q*t*t*p2[i]+t**3*b[i]);
  };
  const normal = (s,v) => {
    const h=.004, a=S.sub(lift([s+h,v]),lift([Math.max(0,s-h),v])), b=S.sub(lift([s,v+h]),lift([s,v-h]));
    return S.unit(S.cross(b,a));
  };
  const over = (s,v,d) => { const n=normal(Math.abs(s),v), p=lift([s,v]).map((x,i)=>x+n[i]*d); return s<0 ? S.mirror(p) : p; };

  // A point d metres in front of the plan line, on both sides of the car.
  const deepAt = (s,v,d) => { const p=out(Math.abs(s),v,d); return s<0?S.mirror(p):p; };

  // ---- openings of the panels behind, for shell.js ---------------------------------------------
  const lampPath = S.rounded([[.350,.618,.02],[.358,.660,.025],[.405,.703,.03],[.50,.7125,.05],[.62,.7105,.04],[.678,.700,.03],
    [.728,.660,.05],[.766,.612,.04],[.784,.5665,.012],[.60,.5645,.05],[.44,.5645,.05],[.366,.578,.035]],5);
  const vents = [
    S.rounded([[.080,-1.738,.004],[.18,-1.682,.06],[.30,-1.636,.06],[.436,-1.594,.008],[.408,-1.742,.008],[.30,-1.753,.05],[.18,-1.750,.05]],4),
    S.rounded([[.474,-1.588,.008],[.624,-1.540,.010],[.594,-1.708,.010],[.466,-1.728,.008]],4)];
  const behind = S.rounded([[nose-.02,.07,0],[-1.73,.07,0],[-1.73,.50,0],[-1.80,.53,0],[-1.94,.5635,0],[-2.0,.568,0],[nose-.02,.568,0]],1);
  // Rows of the side panel can climb higher than the panel itself ahead of the wheel. That fold goes too.
  const fold = [...range(12,i=>{ const z=lerp(nose-.02,-1.80,i/11); return [z,at(z)[2]+.0025]; }),[-1.80,.70],[nose-.02,.70]];
  const openings = [-1,1].flatMap(k=>[
    {path:fold,flat:p=>[p[2],p[1]],near:p=>p[0]*k>flank(p[2],at(p[2])[2])-.004&&p[2]<-1.76},
    {path:k<0?lampPath.map(([x,y])=>[-x,y]):lampPath,flat:p=>[p[0],p[1]],near:p=>p[2]<-1.4&&p[1]>.5},
    ...vents.map(path=>({path:path.map(([x,z])=>[k*x,z]),flat:p=>[p[0],p[2]],near:p=>p[1]>.6})),
    {path:behind,flat:p=>[p[2],p[1]],near:p=>p[0]*k>.45}]);
  // The flat pan and the inner walls of the wheel houses would hang below the chin.
  openings.push({path:[[-1.72,.05],[-1.50,.05],[-1.50,.172],[-1.72,.172]],flat:p=>[p[2],p[1]],near:p=>Math.abs(p[0])<.475&&Math.abs(p[0])>.44},{path:[[-2.3,-.7],[-1.66,-.7],[-1.66,.7],[-2.3,.7]],flat:p=>[p[2],p[0]],near:p=>p[1]<.1});
  // shell.js sends its panels through here. Without that the lamps lie flat on the bonnet.
  shape.cut = piece => { pierced=true; return pierce(piece,openings); };

  // ---- mouth: woven mesh in a rubber edge, behind it the cooler with its pipes, and the tow eye -------------
  function mouthParts(detail,pick) {
    const near=detail==='near', far=detail==='far';
    const inMouth=mouth.map(([s,v])=>[s*1.004,v]);
    if(near) add('GRILLE_MESH',woven(S.ccw(inMouth),.0205,.0013,([s,v],h)=>deepAt(s,v,-MOUTH-.0040+h)),'steel',null,{crease:130});
    else add('GRILLE_MESH',plate(inMouth,.002,{place:([s,v,d])=>deepAt(s,v,-MOUTH-.004+d)}).facing([0,0,-1]),'grille',p=>spotOn('guard',clamp(.5+p[0]/.76,0,1),clamp((.44-p[1])/.165,0,1)));
    // Rubber edge between bumper and mesh.
    const lip=finer(S.ccw(mouth),pick(.022,.05,.1),true), bead=pick([[-.0010,-.0010],[-.0004,.0030],[.0018,.0046],[.0044,.0040],[.0058,.0010],[.0060,-.0100]],[[-.0010,-.0010],[.0010,.0042],[.0050,.0030],[.0056,-.0060]],[[-.0010,.0010],[.0040,.0030],[.0050,-.0050]]);
    add('MOUTH_EDGE',loft(bead.map(([k,d])=>S.inset(lip,k).map(([s,v])=>deepAt(s,v,-MOUTH+d))),{caps:false}).facing([0,0,-1]),'gasket');
    if(far) { add('COOLER',plate(inMouth,.002,{place:([s,v,d])=>deepAt(s,v,-MOUTH-.023+d)}).facing([0,0,-1]),'dark'); return; }
    // Dark room behind the opening. It widens at once, so its walls are out of sight.
    const BACK=-1.982, wide=([s,v])=>[s*1.17,.36+(v-.36)*1.5];
    const room=[mouth.map(([s,v])=>deepAt(s,v,-MOUTH-.003)),mouth.map(p=>{ const [x,y]=wide(p), z=deepAt(p[0],p[1],-MOUTH-.006)[2]; return [x,y,z]; }),mouth.map(p=>{ const [x,y]=wide(p); return [x,y,BACK]; })];
    add('COOLER_ROOM',loft(room,{caps:[false,true]}).facing(p=>[-p[0],.36-p[1],-2.0-p[2]]),'dark');
    // The tow eye is screwed into the frame behind the bumper and comes through the mesh.
    const [ex,ey]=[-.262,.322], ez=deepAt(ex,ey,-MOUTH)[2], eye=rows=>S.lathe(rows,pick(12,6),{place:([d,a,b])=>[ex+a,ey+b,ez-d]});
    add('TOW_EYE',[eye([[-.060,.0080],[.028,.0080],[.030,.0062],[.036,.0060],[.036,.0001]]),S.tube(circle(.0195,pick(22,10)).map(([a,b])=>[ex,ey+a,ez-.053+b]),t=>.0056,{seg:pick(8,5),closed:true})],'polish');
    if(!near) return;
    add('TOW_PLATE',[S.box(.052,.040,.0030,{bevel:.0008,place:S.move(ex,ey,ez-.0052)}),eye([[.0065,.0140],[.0110,.0140],[.0120,.0128],[.0120,.0080]])],'steel');
    // Clips press the mesh into its edge.
    const clips=new Shape(), pins=new Shape();
    for(const [s,v,g] of [[-.30,.4265,0],[-.10,.4245,0],[.10,.4245,0],[.30,.4265,0],[-.22,.2905,1],[0,.2895,1],[.22,.2905,1]]) {
      const p=seat(deepAt(s,v,-MOUTH+.0012),[0,g?.2:-.2,-1]);
      clips.add(S.box(.022,.0110,.0016,{bevel:.0005,place:p})); pins.add(screw(([a,b,c])=>p([a,b,c+.0008]),.0023));
    }
    add('MESH_CLIPS',clips,'gasket'); add('CLIP_SCREWS',pins,'steel');

    // The cooler: flat bars with folded fins between them, a cast tank at each end.
    const Z=-2.046, half=.246, low=.264, tall=.196, count=16, pitch=tall/count, fins=new Shape(), bars=[];
    for(let i=0;i<count;i++) {
      const a=low+i*pitch, b=a+pitch;
      for(let k=0;k<3;k++) {
        const x=[k,k+1].map(q=>lerp(-half,half,q/3)), uv=(s,t)=>spotOn('guard',s,(i%8+t)/8);
        fins.quad([x[0],a,Z+.0045],[x[0],b,Z+.0045],[x[1],b,Z+.0045],[x[1],a,Z+.0045],uv(0,1),uv(0,0),uv(1,0),uv(1,1));
      }
      bars.push(sheet([-half,half].map(x=>[[x,a-.0030,Z+.0045],[x,a-.0024,Z+.0008],[x,a-.0012,Z],[x,a+.0012,Z],[x,a+.0024,Z+.0008],[x,a+.0030,Z+.0045]]),{out:[0,0,-1]}));
    }
    add('COOLER',fins.facing([0,0,-1]),'iron');
    add('COOLER_BARS',bars,'steel');
    const tank=new Shape(), welds=new Shape(), sleeves=new Shape(), bands=new Shape(), pipes=new Shape();
    // The tank gets lower and flatter towards its outer end.
    tank.add(loft([[0,1,1],[.030,1,1],[.052,.92,.92],[.064,.76,.80],[.068,.55,.60]].map(([d,h,t])=>S.rounded([[-.5,-.5,.020],[.5,-.5,.020],[.5,.5,.020],[-.5,.5,.020]].map(([a,b,r])=>[a*(tall+.012)*h,b*.070*t,r]),3).map(([y,z])=>[half+d,low+tall/2+y,Z+.030+z]))));
    for(let i=0;i<5;i++) tank.add(S.box(.040,.0044,.0060,{bevel:.0010,place:S.move(half+.026,low+.030+.034*i,Z-.0065)}));
    welds.add(S.tube(range(44,i=>[half+.0005+.0006*(i%2),lerp(low-.004,low+tall+.004,i/43),Z-.0052]),.0027,{seg:5}));
    // Out of the tank, through a rubber sleeve with two clamps, and in a bend to the back.
    const [px,py,pz]=[half+.060,.402,Z+.014], bend=[...range(3,i=>[px+.014+i*.010,py,pz]),...range(7,i=>{ const a=i/6*Math.PI/2; return [px+.040+.034*Math.sin(a),py,pz+.034*(1-Math.cos(a))]; }),[px+.074,py,pz+.070]];
    pipes.add(S.lathe([[0,.0215],[.020,.0215]],16,{place:([d,a,b])=>[px-.004+d,py+a,pz+b]}),S.tube(bend.slice(2),.0215,{seg:16}));
    const sleeve=rows=>S.lathe(rows,18,{place:([d,a,b])=>[px+d,py+a,pz+b]});
    sleeves.add(sleeve([[.004,.0218],[.0045,.0250],[.008,.0256],[.018,.0246],[.030,.0256],[.0335,.0250],[.034,.0218]]));
    for(const d of [.0065,.0265]) bands.add(sleeve([[d,.0252],[d+.0002,.0270],[d+.0050,.0270],[d+.0052,.0252]]),S.box(.0085,.0090,.0150,{bevel:.0010,place:([a,b,c])=>[px+d+.0026+a,py-.0185+b,pz-.0225+c]}));
    // Two brackets hang the cooler on the frame above it.
    const hooks=S.box(.020,.050,.0028,{bevel:.0008,place:S.move(.170,low+tall+.018,Z+.006)}), nuts=[-1,1].map(k=>hexHead(seat([.170+k*.0001,low+tall+(k<0?.000:.020),Z+.0046],[0,0,-1]),.0040));
    add('COOLER_TANKS',pair(tank),'alu',null,{crease:40}); add('COOLER_WELDS',pair(welds),'steel');
    add('COOLER_PIPES',pair(pipes),'polish'); add('COOLER_SLEEVES',pair(sleeves),'rubber'); add('SLEEVE_BANDS',pair(bands),'steel');
    add('COOLER_HOOKS',pair(hooks),'iron'); add('HOOK_BOLTS',pair(new Shape().add(nuts)),'steel');
    // The radiator fills the room behind it.
    const grid=new Shape();
    for(let i=0;i<4;i++) for(let j=0;j<2;j++) { const [x0,x1]=[i,i+1].map(q=>lerp(-.445,.445,q/4)), [y0,y1]=[j,j+1].map(q=>lerp(.250,.472,q/2)), z=BACK-.004; grid.quad([x0,y0,z],[x0,y1,z],[x1,y1,z],[x1,y0,z],spotOn('guard',0,1),spotOn('guard',0,0),spotOn('guard',1,0),spotOn('guard',1,1)); }
    add('RADIATOR',grid.facing([0,0,-1]),'iron');
  }

  function frontEnd(detail) {
    const near=detail==='near', far=detail==='far', level=near?0:far?2:1;
    const pick=(...v)=>v[level];

    // ---- bumper and nose panel -----------------------------------------------------------------
    const steps=pick(11,6,3);
    const end=v=>rear(Math.min(v,brow+(v-brow)*.9)), topV=s=>brow+rise(s);
    const across=(a,b,n)=>range(n,i=>lerp(a,b,i/n));
    const sLow=end(foot(end(.143))), sEnd=(()=>{ let s=end(brow+.07); for(let i=0;i<8;i++) s=end(topV(s)); return s; })();
    // The columns end on the rim, the rows follow the ridge of the chin.
    const cols=[...across(0,.38,pick(19,8,5)),...across(.38,1.24,pick(58,20,11))];
    const bed=finer(mesh,pick(.022,.035,.045)).filter((p,i,l)=>near||i%2===0||i===l.length-1);
    const lowS=[...cols.filter(s=>s<sLow-.012),sLow], topS=[...cols.filter(s=>s<sEnd-.012),sEnd], sideV=across(foot(sLow),topV(sEnd),pick(20,10,6));
    const rim=lowS.map(s=>[s,foot(s)]).concat(sideV.slice(1).map(v=>[end(v),v]),topS.slice(0,-1).reverse().map(s=>[s,topV(s)]),
      across(topV(0),mesh[0][1],pick(20,10,6)).slice(1).map(v=>[0,v]),bed,
      across(mesh.at(-1)[1],foot(0),pick(9,5,3)).slice(1).map(v=>[0,v]));
    const lowRows=pick([.04,.09,.16,.25,.36,.48,.6,.72,.83,.92],[.08,.25,.45,.65,.85],[.2,.6]);
    const midRows=pick([0,.035,.08,.14,.2,.27,.34,.41,.48,.55,.62,.69,.76,.83,.88,.92,.955,.985],[0,.08,.2,.33,.46,.6,.74,.86,.94],[0,.25,.5,.75,.93]);
    const lattice=cols.slice(1).flatMap(s=>[...lowRows.map(t=>[s,lerp(foot(s),crease(s),t)]),...midRows.map(t=>[s,lerp(crease(s),brow,t)]),
      ...range(steps,i=>[s,brow+rise(s)*i/steps])]).filter(p=>away(p,frame)>pick(.016,.02,.03));
    // Inside the mouth the points run from the wire mesh out to the edge of the bumper.
    const lengthOf=path=>path.reduce((a,p,i)=>[...a,i?a[i-1]+Math.hypot(p[0]-path[i-1][0],p[1]-path[i-1][1]):0],[]);
    const walk=(path,n)=>{ const l=lengthOf(path); return range(n,i=>{ const d=l.at(-1)*i/(n-1), k=clamp(l.findIndex(v=>v>=d),1,l.length-1); return mix(path[k-1],path[k],(d-l[k-1])/(l[k]-l[k-1])); }); };
    // On the edge itself the skin turns from up to forward within a centimetre. There the points stand close, or the light gets teeth.
    const bands=pick([[44,[.12,.27,.43,.6,.75]],[118,[.85,.90,.94,.97,1,1.03,1.06,1.10,1.15]]],[[22,[.25,.6]],[46,[.85,.95,1.03,1.1]]],[[12,[.5,1]]]);
    const funnel=bands.flatMap(([m,rows])=>{ const hem1=walk(mesh,m), hem2=walk(crest,m); return rows.flatMap(t=>range(m-2,i=>mix(hem1[i+1],hem2[i+1],t))); });
    // The raised collar round the fog lamp needs its own rows.
    const pod=pick([.0175,.0235,.0300,.0365,.0430,.0490],[.022,.040],[.030]).flatMap(d=>circle(fog.r+d,pick(40,14,9)).map(([a,b])=>[fog.s+a,fog.v+b]));
    const spots=[...lattice.filter(([s,v])=>Math.hypot(s-fog.s,v-fog.v)>fog.r+pick(.0545,.05,.05)),...pod,...funnel].filter(([s,v])=>v>foot(s)+.004);
    // The points must lie closer together than the next ones outside, or the triangles jump across the edge.
    const cut=(path,r)=>({path:near?finer(path,.022,true):finer(path.filter((p,i)=>i%pick(1,2,2)===0),pick(.022,.028,.045),true),
      rings:pick([.12*r,.4*r,r],[.35*r,r],[r])});
    const cuts=holes.map(([p,r])=>cut(p,r));
    const lit=([s,v])=>[...lift([s,v]),...normal(s,v)];
    const flat=skin({rim,holes:cuts,spots,lift:lit,gap:pick(.006,.012,.02)}).facing(p=>[p[0]*.6,.4,-1]);
    const nosePart=S.part('n','paint',flat);
    // The body behind the bumper as one patch, so that the lamp can lie on both.
    const patch=sheet(range(40,(i,n)=>{ const z=lerp(nose,-1.5,i/(n-1)), w=at(z)[4];
      return [[flank(z,at(z)[2]-.05),at(z)[2]-.05,z],...shoulder(z),...range(14,j=>{ const x=lerp(w,.2,(j+1)/14); return [x,hood(z,x),z]; })]; }),{out:[0,1,-.3]});
    const under=new Skin([nosePart,S.part('b','paint',patch,{crease:180})],.05);
    const lampHole=openings.filter(o=>o.path===lampPath);
    const noseCut=pierce(flat,lampHole);
    const hem=[];
    // Lower edge and rear edge turn inwards, so the bumper has a thickness from every side.
    hem.push(sheet(lowS.map(s=>[lift([s,foot(s)]),...[[-.004,-.005],[-.012,-.0075],[-.05,-.006]].map(([d,y])=>out(s,foot(s)+y,depth(s,foot(s))+d))]),{out:[0,-1,-.2]}));
    hem.push(sheet(sideV.map(v=>{ const p=lift([end(v),v]); return [p,[p[0]-.003,p[1],p[2]+.003],[p[0]-.012,p[1],p[2]+.004],[p[0]-.05,p[1],p[2]+.004]]; }),{out:[0,0,1]}));
    // The upper edge reaches a little under bonnet and wings, so no light shows in the gap.
    const tuck=pierce(sheet(topS.map(s=>{ const p=lift([s,topV(s)]), e=downhill(upper(s)); return [p,p.map((x,i)=>x-e[i]*.014-(i===0?.004*smooth(.5,.8,s):i===1?.004*(1-smooth(.5,.8,s)):0))]; }),{out:[.4,.6,-.6]}),lampHole);
    hem.push(tuck);
    // Dark floor behind the lip. It stays clear of the turned wheels.
    const tray=lowS.filter(s=>find(0,s)[2]<-1.72).map(s=>out(s,foot(s)-.005,depth(s,foot(s))-.045)), back=tray.at(-1);
    const floorEdge=[...tray,[back[0],.166,-1.70],[.40,.166,-1.66],[.36,.166,-.95],[0,.166,-.95]];
    const floor=new Shape();
    for(const [a,b,c] of S.triangles(floorEdge.map(p=>[p[0],p[2]]))) floor.tri(floorEdge[a],floorEdge[b],floorEdge[c]);
    add('FRONT_TRAY',pair(floor.facing([0,-1,0])),'dark');
    const edges=S.part('hem','paint',coat(pair(new Shape().add(hem)),.44),{crease:60});
    add('NOSE',new Shape(),'paint',null,shaded(new Shape().add(noseCut,mirrored(noseCut)),artwork(.44),edges));

    const seamLine=across(sx(.80),sEnd,pick(24,12,6)).map(s=>lift([s,topV(s)]));
    add('BUMPER_SEAM',pair(line(seamLine,.0022,pick(5,4,3))),'black');
    // The shut line between bonnet and nose panel, from lamp to lamp.
    add('NOSE_SEAM',line(range(pick(33,17,7),(i,n)=>{ const x=lerp(-.362,.362,i/(n-1)); return [x,hood(nose,x)-pick(.0006,.0004,-.0010),nose]; }),pick(.0019,.0022,.0032),pick(5,4,3)),'black');

    // ---- tunnels behind the openings -------------------------------------------------------------
    const tunnel=(name,c,r,back,deep,inner='black')=>{
      const edge=c.path.map(p=>lift(p)), push=(p,d)=>back(p,d);
      add(name+'_WALL',pair(loft([edge,edge.map(p=>push(p,.014))],{caps:false}).flip()),'paint',sideUV);
      add(name+'_TUNNEL',pair(loft([edge.map(p=>push(p,.014)),edge.map(p=>push(p,deep))],{caps:false}).flip()),inner);
      add(name+'_BACK',pair(loft([edge.map(p=>push(p,deep)),edge.map(p=>push(p,deep+.001))],{caps:[false,true]}).facing([0,0,-1])),'dark');
    };
    const astern=(p,d)=>[p[0]-.25*d,p[1],p[2]+d], inward=(p,d)=>[p[0]-d,p[1],p[2]-.3*d];
    tunnel('UPPER_DUCT',cuts[0],.013,astern,pierced?.10:.028);
    tunnel('LOWER_DUCT',cuts[1],.013,astern,pierced?.11:.04);
    tunnel('LOWER_PORT',cuts[3],.012,astern,.075);
    tunnel('ARCH_INLET',cuts[4],.013,inward,pierced?.07:.010);
    if(near) {
      // Wire mesh in the air ducts, each in a thin rubber edge.
      const wires=[], beads=[];
      for(const [c,back,deep,step] of [[cuts[0],astern,.062,.0255],[cuts[1],astern,.050,.0255],[cuts[4],inward,.022,.0215]]) {
        const o=S.inset(S.ccw(c.path),.0012);
        wires.push(woven(o,step,.0012,(p,h)=>back(lift(p),deep-h)));
        beads.push(S.tube(o.map(p=>back(lift(p),deep-.001)),.0024,{seg:5,closed:true}));
      }
      add('DUCT_MESH',pair(new Shape().add(wires)),'steel',null,{crease:130});
      add('DUCT_EDGES',pair(new Shape().add(beads)),'rubber',null,{crease:80});
      // The small round port feeds a ribbed hose for the brakes. A clamp holds it.
      const port=S.ccw(cuts[3].path), hoop=(k,d)=>S.inset(port,k).map(p=>astern(lift(p),d));
      add('BRAKE_HOSES',pair(loft(range(15,i=>hoop(i%2?.0052:.0024,.022+i*.0036)),{caps:false}).facing(p=>[lift([.832,.213])[0]-p[0],.213-p[1],-.2])),'rubber',null,{crease:70});
      add('HOSE_RINGS',pair(loft([[.0004,.015],[.0036,.0145],[.0040,.0155],[.0040,.0205],[.0020,.0215]].map(q=>hoop(...q)),{caps:false}).facing(p=>[lift([.832,.213])[0]-p[0],.213-p[1],-.2])),'steel');
    }

    mouthParts(detail,pick);

    // Small plate holder, screwed under the edge of the nose. It stands a little proud of the skin.
    const drop=[[.5020,-.0340],[.5008,-.0178],[.4985,-.0158],[.4880,-.0166],[.470,-.0325],[.455,-.0455],[.4495,-.0515],[.4465,-.0600],[.4465,-.075],[.462,-.115],[.496,-.06]];
    const ends=[[-.1920,1],[-.1912,.35],[-.1890,0]], widths=[...ends,...range(pick(7,3,1),(i,n)=>[n>1?lerp(-.15,.15,i/(n-1)):0,0]),...ends.slice().reverse().map(([s,e])=>[-s,e])];
    add('PLATE_PAD',loft(widths.map(([s,e])=>drop.map(([v,d])=>deepAt(s,v,d-e*.0030)))),'paint',()=>[.5,.5]);
    if(!far) add('PAD_PLUGS',[-.105,.105].map(s=>spin(pick([[-.001,.0062],[.0012,.0060],[.0020,.0045],[.0020,.0001]],[[-.001,.0062],[.002,.0050],[.002,.0001]]),pick(14,8),seat(deepAt(s,.4800,-.0236),[0,-.60,-.80]))),'rubber');

    // ---- fog lamps -------------------------------------------------------------------------------------
    const n=pick(36,20,12), fz=lift([fog.s+fog.r,fog.v])[2], turnOut=S.turn('y',-6), [fx]=find(0,fog.s).slice(1);
    const aim=(f)=>p=>{ const q=turnOut([p[1],p[2],-p[0]]); return [fx+q[0],fog.v+q[1],f+q[2]]; };
    const round=(pts,f,seg=n)=>S.lathe(pts,seg,{place:aim(f)});
    const face=fz+.014;
    const fogEdge=cuts[2].path.map(p=>lift(p));
    add('FOG_WALL',pair(loft([fogEdge,fogEdge.map(p=>[p[0],p[1],face+.012])],{caps:false}).flip()),'paint',sideUV);
    add('FOG_POCKET',pair(loft([fogEdge.map(p=>[p[0],p[1],face+.012]),fogEdge.map(p=>[p[0],p[1],face+.05]),fogEdge.map(p=>[lerp(fx,p[0],.5),lerp(fog.v,p[1],.5),face+.05])],{caps:false}).flip()),'black');
    add('FOG_RING',pair(round(pick([[-.05,.050],[-.007,.0530],[.0005,.0540],[.0040,.0534],[.0060,.0512],[.0062,.0490],[.0050,.0468],[.0030,.0456],[.0026,.0446],[-.003,.0440]],
      [[-.05,.050],[-.004,.0535],[.003,.0525],[.0055,.049],[.0035,.0445],[-.002,.0435]],[[-.05,.050],[-.004,.0535],[.0055,.049],[-.002,.0435]]),face)),'cream');
    // The reflector goes down in steps, and each step has flat facets that break up the light.
    add('FOG_BOWL',pair(round(pick([[-.003,.0440],[-.0100,.0408],[-.0092,.0384],[-.0165,.0344],[-.0157,.0318],[-.0225,.0268],[-.0217,.0242],[-.0275,.0178],[-.0267,.0152],[-.0290,.0110],[-.0290,.0001]],
      [[-.002,.0435],[-.013,.040],[-.024,.030],[-.030,.016],[-.031,.0001]],[[-.002,.0435],[-.022,.030],[-.031,.0001]]),face,pick(20,10,8))),'chrome',null,{crease:8});
    if(near) {
      // Bulb in its holder, with a cap on three legs that keeps the bare light off the road.
      add('FOG_HOLDER',pair(round([[-.0290,.0118],[-.0240,.0118],[-.0232,.0108],[-.0232,.0060]],face,18)),'iron');
      add('FOG_BULB',pair(new Shape().add(round([[-.0232,.0052],[-.0120,.0052]],face,12),round([[-.0135,.0070],[-.0135,.0082],[-.0060,.0082],[-.0036,.0070],[-.0026,.0040],[-.0024,.0001]],face,18),
        range(3,i=>{ const a=i*TURN/3+.5, q=[Math.cos(a),Math.sin(a)]; return S.tube([[-.0245,.0150],[-.0170,.0112],[-.0110,.0082]].map(([d,r])=>aim(face)([d,q[0]*r,q[1]*r])),.0010,{seg:4}); }))),'steel');
      // Ribs on the inside of the glass, close together at the sides, and the bright ring that holds it.
      const glassAt=(a,b)=>.0052-.0052*((a*a+b*b)/.0440**2)-.0014, ribs=new Shape();
      for(let i=-9;i<=9;i++) {
        const a=.0425*Math.sin(i*Math.PI/21), h=Math.sqrt(.0428**2-a*a);
        ribs.add(sheet([-.0008,0,.0008].map((o,k)=>range(5,j=>{ const b=lerp(-h,h,j/4); return aim(face)([glassAt(a,b)+(k===1?.0009:0),a+o,b]); })),{out:[0,0,-1]}));
      }
      add('FOG_RIBS',pair(ribs),'lens');
      add('FOG_TRIM',pair(S.tube(circle(.0452,30).map(([a,b])=>aim(face)([.0044,a,b])),.0010,{seg:5,closed:true})),'chrome');
      add('FOG_SCREWS',pair(new Shape().add([90,210,330].map(g=>{ const a=g*S.RAD, q=[.0502*Math.cos(a),.0502*Math.sin(a)]; return spin([[-.0010,.0024],[.0010,.0022],[.0014,.0014],[.0006,.0010],[.0006,.0001]],8,([u,v,w])=>aim(face)([.0060+w,q[0]+u,q[1]+v])); }))),'steel');
      // Two legs hold the lamp in its pocket.
      add('FOG_LEGS',pair(new Shape().add([-1,1].map(k=>S.box(.014,.0040,.030,{bevel:.0008,place:([a,b,c])=>aim(face)([-.020+c,k*.0550+a,-.010+b])})))),'iron');
    } else add('FOG_BULB',pair(round([[-.028,.0135],[-.012,.0135],[-.006,.011],[-.003,.006],[-.002,.0001]],face)),'steel');
    add('FOG_GLASS',pair(round(pick([[.0015,.0444],[.0026,.0400],[.0040,.0290],[.0050,.0150],[.0054,.0001]],[[-.001,.044],[.002,.036],[.005,.022],[.006,.0001]],[[-.001,.044],[.005,.022],[.006,.0001]]),face)),'glass');

    // ---- turn signals and side markers -----------------------------------------------------------------
    const amber=S.rounded([[.712,.476,.014],[.83,.484,.03],[.896,.4855,.014],[.906,.456,.02],[.890,.434,.014],[.79,.425,.03],[.722,.423,.014]],pick(4,2,1))
      .filter((p,i,all)=>{ const q=all[(i+1)%all.length]; return Math.hypot(p[0]-q[0],p[1]-q[1])>.002; }); // two points in one place would turn over when the edge is moved inwards
    const signal=([s,v,d])=>out(s,v,-.026+d), signalUV=p=>spotOn('markerFront',clamp((Math.abs(p[0])-.69)/.15,0,1),clamp((.49-p[1])/.07,0,1));
    const amberEdge=finer(S.ccw(amber),pick(.02,.05,.1),true), row_=(k,d)=>S.inset(amberEdge,k).map(([s,v])=>out(s,v,d));
    // The case has a rolled rubber edge that stands round the glass. With few corners a wide bevel would fold over at the short end.
    add('SIGNAL_CASE',pair(loft(pick([[-.001,-.055],[-.0012,-.0225],[-.0004,-.0200],[.0012,-.0192],[.0028,-.0200],[.0034,-.0260]],[[0,-.052],[0,-.0200],[.0030,-.0200],[.0034,-.0260]],[[0,-.052],[0,-.0205],[.0034,-.0205]]).map(q=>row_(...q)),{caps:[true,false]}).facing(p=>[0,p[1]-.455,-.02])),'gasket');
    add('SIGNAL',pair(plate(S.inset(amberEdge,.003),pick(.014,.014,.008),{bevel:pick(.010,.007,.004),steps:pick(4,2,1),place:signal}).solid()),'amber',signalUV,{lamp:'side',crease:60});
    if(near) {
      const ribs=new Shape(), field=S.inset(amberEdge,.0135);
      for(let s=.720;s<.905;s+=.0072) {
        const col=range(41,j=>[s,lerp(.424,.486,j/40)]).filter(p=>inside(p,field));
        if(col.length<6) continue;
        ribs.add(sheet([-.0022,0,.0022].map((o,k)=>range(4,j=>out(s+o,mix(col[0],col.at(-1),j/3)[1],-.0126+(k===1?.0016:0)))),{out:[.2,0,-1]}));
      }
      add('SIGNAL_RIBS',pair(ribs),'amber',signalUV,{lamp:'side',crease:20});
      const tab=seat(out(.700,.4505,-.034),S.unit([.1,0,-1]));
      add('SIGNAL_TABS',pair(S.box(.030,.016,.0024,{bevel:.0006,place:tab})),'iron');
      add('SIGNAL_SCREWS',pair(screw(([u,v,w])=>tab([u-.0035,v,w+.0012]),.0030)),'steel');
    }
    const marker=([u,v,d])=>over(sz(-1.80)+u,.518+v,d-.004);
    const oblong=(w,h,r)=>finer(roundRect(w,h,r,pick(4,2,1)),.02,true);
    // The way onto the skin is bent, so the outside is looked up again afterwards.
    add('MARKER_BEZEL',pair(plate(oblong(.092,.036,.011),.0085,{bevel:.0015,place:marker}).solid()),'gasket');
    add('MARKER',pair(plate(oblong(.084,.028,.008),.0125,{bevel:.004,steps:pick(3,2,1),place:marker}).solid()),'amber',
      p=>spotOn('markerFront',clamp((p[2]+1.845)/.09,.02,.98),clamp((.533-p[1])/.03,.05,.95)),{lamp:'side'});

    // ---- screws of the bumper: at the wheel arch, and below in the floor ---------------------------------
    if(near) {
      const heads=[.300,.232].map(v=>{ const s=rear(v)-.0135; return screw(seat(over(s,v,0),normal(s,v)),.0034); });
      for(const [x,z] of [[.10,-1.02],[.30,-1.02],[.10,-1.56],[.33,-1.60],[.52,-1.93],[.30,-2.06],[.08,-2.10]]) heads.push(hexHead(seat([x,.1660,z],[0,-1,0]),.0050));
      add('BUMPER_SCREWS',pair(new Shape().add(heads)),'steel');
      // Pressed beads make the floor stiff.
      add('TRAY_BEADS',pair(new Shape().add([.06,.20,.33].map(x=>loft(range(9,(i)=>{ const t=i/8, h=.0055*Math.sin(Math.PI*clamp(t*6,0,1)/2)*Math.sin(Math.PI*clamp((1-t)*6,0,1)/2)+.0004; return [[-.011,.0010],[-.006,-h],[.006,-h],[.011,.0010]].map(([a,b])=>[x+a,.166+b,lerp(-1.90,-1.10,t)]); }))))),'black');
    }

    // ---- artwork on the nose ------------------------------------------------------------------------------
    // From far away the bumper has few corners. There the print is laid on its real faces, or it would stand off like a loose sheet.
    const ground=far&&new Skin([nosePart],.05), laid=(a,v,k)=>{ const hit=ground.hit(over(Math.abs(a),v,.04),k.map(x=>-x),{far:.09}), p=hit?hit.p.map((x,i)=>x+k[i]*.0042):over(Math.abs(a),v,.006); return a<0?S.mirror(p):p; };
    const stamp=(part,name,s,v0,v1)=>{
      const n=pick(17,9,13), m=pick(13,7,7), uvOf=new Map();
      // The print takes its light from the skin below it, so its edges do not show.
      const rows=range(n,i=>range(m,j=>{ const a=lerp(-s,s,i/(n-1)), v=lerp(v0,v1,j/(m-1)), k=normal(Math.abs(a),v), p=[...(far?laid(a,v,k):over(a,v,pick(.0022,.003))),...(a<0?S.mirror(k):k)]; uvOf.set(p,decal(name,i/(n-1),1-j/(m-1))); return p; }));
      const g=new Shape();
      for(let i=0;i<n-1;i++) for(let j=0;j<m-1;j++) g.quad(rows[i][j],rows[i][j+1],rows[i+1][j+1],rows[i+1][j]);
      add(part,new Shape(),'paint',null,shaded(g.facing([0,.3,-1]),three=>three.map(p=>uvOf.get(p))));
    };
    stamp('EMBLEM','emblem',.0935,brow+.030,brow+rise(0)-.006);
    stamp('TWELVE','twelve',.165,.226,.277);

    lamps(detail,under,pick);
    bonnetVents(detail,pick);
  }

  // ---- headlamps ------------------------------------------------------------------------------------------
  function lamps(detail,under,pick) {
    const near=detail==='near', far=detail==='far';
    const memo=new Map();
    const onSkin=(x,y)=>{
      const key=Math.round(x*1e6)+','+Math.round(y*1e6);
      if(!memo.has(key)) {
        // A ray can slip through between nose and body, so it is tried again just beside.
        for(const o of [0,-.0015,.0015,-.004,.004]) {
          const hit=under.hit([x,y+o,-2.4],[0,0,1],{far:1.2});
          if(hit) { memo.set(key,[x,y,hit.p[2]]); break; }
        }
      }
      return memo.get(key) || [x,y,-1.9];
    };
    // Everything in the lamp is laid down from the cover along one direction: h is the way, negative is deeper.
    const lookOut=S.unit([.30,.52,-.80]), facing=[.3,.5,-.8];
    const laid=([x,y],h)=>onSkin(x,y).map((v,i)=>v+lookOut[i]*h), lay=(path,h)=>path.map(p=>laid(p,h));
    const thin=lampPath.filter((p,i)=>near||i%pick(1,2,3)===0), edge=S.ccw(thin), centre=[.585,.635];
    const stack=list=>loft(list.map(([k,h])=>lay(S.inset(edge,k),h)),{caps:false}).facing(facing);
    // Rubber in the gap between body and cover. It stands a little proud and reaches under the bonnet.
    add('HEADLAMP_SEAL',pair(stack(pick([[-.0030,-.0040],[-.0006,-.0004],[.0008,.0010],[.0026,.0016],[.0046,.0010],[.0060,-.0006],[.0072,-.0060]],[[0,.0004],[.0020,.0014],[.0052,.0002],[.0072,-.0060]],[[0,.0004],[.0052,.0004],[.0072,-.0060]]))),'gasket');
    const inner=S.inset(edge,.0065), dome=pick(7,4,3);
    add('CLEAR_LENSES',pair(loft(range(dome,(i,n)=>lay(inner.map(p=>mix(centre,p,(i+.001)/(n-1+.001))),lerp(.0035,0,(i/(n-1))**2)-.004)),{caps:false}).facing(facing)),'glass');
    // The cut edge of the cover: a lighter band all round, as thick as the plastic.
    if(!far) add('LENS_EDGE',pair(stack([[.0068,-.0062],[.0100,-.0068],[.0104,-.0100]])),'lens');

    // Housing: a wall that goes straight down, and a plate across it in which the three lamps stand.
    const PLATE=-.050, RIM=.0125;
    if(far) {
      add('HEADLAMP_PODS',pair(loft([lay(S.inset(edge,.0068),-.007),lay(S.inset(edge,RIM),PLATE),...range(3,(i,n)=>lay(S.inset(edge,RIM).map(p=>mix(p,centre,i/(n-1)*.998)),PLATE-.030))],{caps:false}).facing(facing)),'chrome');
    } else add('HEADLAMP_PODS',pair(stack([[.0068,-.0085],[.0106,-.0105],[RIM,PLATE-.004]])),'chrome');
    // Slope of the cover in the middle, to tell how deep a point lies.
    const across_=(a,b)=>S.sub(onSkin(...b),onSkin(...a));
    let slope_=S.unit(S.cross(across_([.53,.632],[.65,.632]),across_([.59,.598],[.59,.668]))); if(slope_[2]>0) slope_=S.mul(slope_,-1);
    const below=p=>(p[2]-onSkin(p[0],p[1])[2])*slope_[2], level=PLATE*S.dot(lookOut,slope_);

    // Two projector lamps look ahead out of their barrels. Each barrel goes back as far as its rim needs room under the cover.
    const eyes=[[.5965,.634,.0505],[.6830,.6265,.0345]].map(([x,y,r])=>{
      const axis=S.unit([.12,.42,-1]), u=S.unit(S.cross([0,1,0],axis)), v=S.cross(axis,u), o=onSkin(x,y);
      const at=([d,a,b])=>o.map((c,i)=>c+axis[i]*d+u[i]*a+v[i]*b);
      for(let i=0;i<80&&circle(r,12).some(q=>below(at([0,...q]))>-.0105);i++) o[2]+=.001;
      // Where the barrel goes through the plate, in the numbers of the lamp opening.
      const hole=circle(r-.0012,pick(36,20,12)).map(([a,b])=>{
        let lo=-.13, hi=.02;
        for(let i=0;i<22;i++) { const m=(lo+hi)/2; if(below(at([m,a,b]))<level) lo=m; else hi=m; }
        const p=at([lo,a,b]); return [p[0]-lookOut[0]*PLATE,p[1]-lookOut[1]*PLATE];
      });
      return {r,at,hole};
    });
    // The main reflector on the inner side.
    const box=S.inset(S.ccw(S.rounded([[.374,.614,.02],[.384,.662,.02],[.428,.692,.025],[.526,.697,.02],[.541,.64,.04],[.531,.583,.02],[.43,.578,.03],[.386,.588,.02]],pick(4,2,1))),.0045), mid=[.458,.634];
    if(!far) {
      const rim=finer(S.inset(edge,RIM-.0006),pick(.02,.04,.1),true), holes=[box,...eyes.map(e=>e.hole)];
      const spots=range(15,i=>range(6,j=>[.40+.025*i,.585+.022*j])).flat();
      add('LAMP_PLATE',pair(skin({rim,holes:holes.map(path=>({path})),spots,lift:p=>laid(p,PLATE),gap:.006}).facing(facing)),'alu');
    }
    const seg=pick(36,20,12);
    for(const [i,{r,at}] of eyes.entries()) {
      const turned=(rows,n=seg)=>pair(S.lathe(rows,n,{place:at})), q=r-.0095, k=r/.05;
      // A barrel with a rolled lip. Inside it steps down to the ball of glass.
      const steps=pick([[-.0020,r-.0044],[-.0070,r-.0052],[-.0070,r-.0066],[-.0115,r-.0072],[-.0115,r-.0086],[-.0155,r-.0090],[-.0155,q]],[[-.0020,r-.0044],[-.0155,r-.0075],[-.0155,q]],[[-.0155,q]]);
      add('REFLECTOR_'+i,turned([...pick([[-.075,r],[-.0040,r],[-.0014,r-.0006],[0,r-.0020],[-.0004,r-.0038]],[[-.075,r],[-.002,r],[0,r-.0025]],[[-.060,r],[0,r-.002]]),...steps]),'chrome',null,{crease:36});
      if(near) add('EYE_RING_'+i,turned([[-.0158,q+.0010],[-.0122,q+.0002],[-.0114,q-.0010],[-.0118,q-.0026],[-.0150,q-.0032]]),'glossBlack');
      add('PROJECTOR_'+i,turned(pick(range(9,j=>{ const a=j/8*Math.PI*.44+.06*Math.PI; return [-.0150+(.0125*k+.001)*(Math.sin(a)-Math.sin(.06*Math.PI)),j===8?.0001:(q-.0030)*Math.cos(a)/Math.cos(.06*Math.PI)]; }),
        [[-.0155,q],[-.0080,q*.80],[-.0040,q*.45],[-.0030,.0001]],[[-.0155,q],[-.0050,q*.5],[-.0030,.0001]])),'screen',null,{crease:70});
    }
    // Its bowl is made of rings. Every ring lies a step higher than the end of the one before, so the light breaks on each.
    const beamAt=(t,h)=>lay(box.map(p=>mix(mid,p,t)),h), rings=pick(6,3,2);
    const bowl=[beamAt(.93,-.0185),...range(rings,i=>{ const a=lerp(.93,.17,(i+1)/rings), h=-.0185-.044*(1-((rings-1-i)/rings)**2); return far?[beamAt(a,h)]:[beamAt(a+.012,h),beamAt(a,h+.0042)]; }).flat(),beamAt(.002,-.062)];
    add('MAIN_BEAM',pair(loft(bowl,{caps:false}).facing(facing)),'lens',p=>spotOn('headlamp',clamp((Math.abs(p[0])-.37)/.18,0,1),clamp((.70-p[1])/.125,0,1)),{lamp:'head',crease:30});
    add('BEAM_FRAME',pair(loft(pick([[0,PLATE-.002],[0,-.0175],[.0006,-.0156],[.0020,-.0146],[.0034,-.0154],[.0042,-.0190]],[[0,PLATE-.002],[0,-.0160],[.0036,-.0160],[.0042,-.0190]],[[0,-.030],[0,-.0160],[.0042,-.0170]]).map(([k,h])=>lay(S.inset(box,k),h)),{caps:false}).facing(p=>S.sub(p,laid(mid,-.040)).map((v,i)=>v+lookOut[i]*.01))),'chrome',null,{crease:40});
    if(!near) return;
    // Bulb with its holder, and a cap in front of it that sends the light back into the bowl.
    const bulb=seat(laid(mid,-.0605),S.unit([.12,.42,-1]));
    add('BULB_HOLDERS',pair(spin([[-.004,.0150],[.0030,.0150],[.0042,.0138],[.0042,.0108],[.0076,.0104],[.0076,.0060]],20,bulb)),'iron');
    add('HEAD_BULBS',pair(new Shape().add(spin([[.0070,.0058],[.0200,.0058]],14,bulb),spin([[.0185,.0076],[.0185,.0090],[.0300,.0090],[.0332,.0078],[.0346,.0048],[.0350,.0001]],20,bulb))),'polish',null,{crease:50});
    // Fine ribs stand on the wall of the housing. One sees them through the upper edge of the cover.
    const flutes=new Shape(), l=edge.map((p,i)=>Math.hypot(...S.sub([...p,0],[...edge[(i+1)%edge.length],0]))), total=l.reduce((a,b)=>a+b,0), wall=[S.inset(edge,.0111),S.inset(edge,RIM-.0004)];
    let i=0, gone=0;
    for(let d=0;d<total;d+=.0056) {
      while(d>gone+l[i]) gone+=l[i++];
      const t=(d-gone)/l[i], j=(i+1)%edge.length, w=[-1,0,1].map(o=>wall.map(path=>mix(path[i],path[j],t+o*.0016/l[i])));
      const deep=.0022, inn=S.unit([centre[0]-w[1][0][0],centre[1]-w[1][0][1],0]);
      flutes.add(sheet(w.map((q,k)=>[[0,-.0125],[1,PLATE+.002]].map(([e,h])=>laid(k===1?[q[e][0]+inn[0]*deep,q[e][1]+inn[1]*deep]:q[e],h))),{out:[inn[0],inn[1],0]}));
    }
    add('LENS_RIBS',pair(flutes),'chrome',null,{crease:20});
    // Pressed ribs along the foot of the plate.
    const field=S.inset(edge,.0165), press=new Shape(), free=p=>inside(p,field)&&[box,...eyes.map(e=>e.hole)].every(h=>away(p,h)>.0065);
    for(let x=.500;x<.76;x+=.0056) {
      const col=range(30,j=>[x,.578+.0010*j]).filter(p=>p[1]<.6045&&free(p));
      if(col.length>6) press.add(sheet([-.0017,0,.0017].map((o,k)=>[col[0],col.at(-1)].map(p=>laid([p[0]+o,p[1]],PLATE+(k===1?.0020:-.0002)))),{out:facing}));
    }
    add('PLATE_RIBS',pair(press),'alu',null,{crease:20});
    // Screws hold the plate.
    const screws=[[.6560,.6830],[.5460,.6900],[.7280,.6120]].filter(p=>[box,...eyes.map(e=>e.hole)].every(h=>away(p,h)>.004)&&away(p,edge)<-.017).map(p=>screw(seat(laid(p,PLATE+.0006),slope_),.0026));
    add('PLATE_SCREWS',pair(new Shape().add(screws)),'steel');
  }

  // ---- bonnet vents -----------------------------------------------------------------------------------------
  // Black frame, slats that fan out from the narrow end, a woven mesh below them and the dark of the engine bay.
  function bonnetVents(detail,pick) {
    const near=detail==='near', far=detail==='far', DEEP=pick(-.070,-.045,-.030);
    for(const [i,path] of vents.entries()) {
      const o=near?finer(S.ccw(path),.022,true):S.ccw(path.filter((p,j)=>j%pick(1,2,3)===0)), on=(p,h)=>[p[0],hood(p[1],p[0])+h,p[1]], ringAt=([k,h])=>S.inset(o,k).map(p=>on(p,h));
      add('HOOD_RECESS_'+i,pair(loft(pick([[-.0070,-.0024],[-.0068,.0012],[-.0056,.0022],[-.0014,.0022],[.0008,.0010],[.0014,-.0020],[.0014,DEEP]],[[-.0060,-.0020],[-.0050,.0022],[-.0006,.0022],[.0014,-.0020],[.0014,DEEP]],[[-.0040,.0004],[0,.0030],[.0020,DEEP]]).map(ringAt),{caps:false}).facing([0,1,0])),'black');
      const heart=S.inset(o,.0008), middle=[0,1].map(k=>heart.reduce((a,p)=>a+p[k],0)/heart.length);
      const floor=loft(range(pick(5,4,3),(j,n)=>heart.map(p=>on(mix(p,middle,j/(n-1)*.998),DEEP))),{caps:false}).facing([0,1,0]);
      add('HOOD_GRILLES_'+i,pair(floor),near?'dark':'grille',near?null:p=>spotOn('grille',clamp((Math.abs(p[0])-.07)/.56,0,1),clamp((p[2]+1.76)/.24,0,1)));
      if(far) continue;
      // The two long edges of the opening. Every slat runs between them and dives into the wall at its end.
      const long=i ? [[[.466,-1.728],[.594,-1.708]],[[.474,-1.588],[.624,-1.540]]] : [[[.080,-1.738],[.18,-1.750],[.30,-1.753],[.408,-1.742]],[[.080,-1.738],[.18,-1.688],[.30,-1.638],[.436,-1.594]]];
      const slats=new Shape(), count=i?4:5, sideAt=(p,u)=>{ const q=clamp(u,0,1)*(p.length-1), j=Math.min(p.length-2,Math.floor(q)), e=q-j+(u-clamp(u,0,1))*(p.length-1); return p[j].map((c,k)=>c+(p[j+1][k]-c)*e); };
      for(let k=1;k<count;k++) {
        const t=k/count, spine=range(pick(9,5),(j,n)=>{ const u=lerp(i?-.03:.30+.06*Math.abs(k-2.5),1.03,j/(n-1)); return mix(sideAt(long[0],u),sideAt(long[1],u),t); });
        slats.add(loft(spine.map(([x,z])=>pick([[-.0080,-.0250],[-.0084,-.0265],[-.0062,-.0272],[.0040,-.0078],[.0068,-.0044],[.0074,-.0028],[.0058,-.0024],[.0028,-.0050]],[[-.0080,-.0250],[-.0062,-.0272],[.0074,-.0036],[.0054,-.0024]]).map(([a,h])=>on([x,z+a],h)))).solid());
      }
      add('HOOD_SLATS_'+i,pair(slats),'gasket',null,{crease:40});
      if(!near) continue;
      add('HOOD_MESH_'+i,pair(woven(S.inset(o,.0010),.026,.0011,(p,h)=>on(p,-.040+h))),'iron',null,{crease:130});
      const row=S.inset(o,-.0036), l=row.map((p,j)=>Math.hypot(p[0]-row[(j+1)%row.length][0],p[1]-row[(j+1)%row.length][1])), whole=l.reduce((a,b)=>a+b,0), count_=i?10:16;
      let j=0, gone=0;
      const rivets=range(count_,k=>{ const d=whole*(k+.5)/count_; while(d>gone+l[j]) gone+=l[j++]; const p=mix(row[j],row[(j+1)%row.length],(d-gone)/l[j]); return spin([[-.0002,.0019],[.0008,.0016],[.0012,.0001]],6,seat(on(p,.0022),[0,1,0])); });
      add('HOOD_RIVETS_'+i,pair(new Shape().add(rivets)),'steel');
    }
    if(far) return;
    // Washer jets: a small black foot with two steel balls that look at the windscreen.
    const base=(x,z)=>([a,b,d])=>[x+a,hood(z+b,x+a)+d,z+b], jets=new Shape(), balls=new Shape(), X=.262, zj=-.806;
    jets.add(loft(pick([[1,-.0012],[1,.0016],[.90,.0052],[.70,.0076],[.40,.0084]],[[1,-.0012],[.90,.0050],[.50,.0084]]).map(([k,d])=>roundRect(.030*k,.017*k,.0076*k,pick(4,2)).map(([a,b])=>base(X,zj)([a,b,d]))),{caps:[false,true]}).facing([0,1,0]));
    if(near) for(const a of [-.0062,.0062]) balls.add(spin([[-.0010,.0026],[.0010,.0024],[.0020,.0014],[.0013,.0006],[.0013,.0001]],8,seat(base(X,zj)([a,.0072,.0050]),S.unit([a*20,.55,.80]))));
    add('WASHER_JETS',pair(jets),'black',null,{crease:50});
    if(near) add('WASHER_BALLS',pair(balls),'steel');
  }

  return frontEnd;
};
Object.assign(module.exports,{ skin, pierce, shaded, mirrored, artwork, coat, away, inside, finer, seat, spin, screw, hexHead, woven });
