// Front end of the Supra: bumper with its openings, nose panel, headlamps and bonnet vents.
// The bumper is one skin. A point on it is given by s, metres along the plan line from the
// middle to the wheel arch, and v, the height. depth() pushes the skin in and out.
'use strict';
const S = require('../../delorean/textures/shapes');
const { Shape, Skin, curve, range, sheet, mix, lerp, smooth, clamp, loft, plate, roundRect, circle } = S;
const { place: spotOn } = require('../../delorean/textures/sheet');
const { sideUV, decal } = require('../paint');

// ---- skins with openings, also used by rear.js ----------------------------------------------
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

  function frontEnd(detail) {
    const near=detail==='near', far=detail==='far', level=near?0:far?2:1;
    const pick=(...v)=>v[level];

    // ---- bumper and nose panel -----------------------------------------------------------------
    const steps=pick(11,6,3);
    const end=v=>rear(Math.min(v,brow+(v-brow)*.9)), topV=s=>brow+rise(s);
    const across=(a,b,n)=>range(n,i=>lerp(a,b,i/n));
    const sLow=end(foot(end(.143))), sEnd=(()=>{ let s=end(brow+.07); for(let i=0;i<8;i++) s=end(topV(s)); return s; })();
    // The columns end on the rim, the rows follow the ridge of the chin.
    const cols=[...across(0,.38,pick(15,8,5)),...across(.38,1.24,pick(44,20,11))];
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
    const m=pick(44,22,12), hem1=walk(mesh,m), hem2=walk(crest,m);
    const funnel=pick([.12,.27,.43,.6,.75,.86,.94,1,1.05,1.12],[.25,.6,.85,1,1.1],[.5,1]).flatMap(t=>range(m-2,i=>mix(hem1[i+1],hem2[i+1],t)));
    // The raised collar round the fog lamp needs its own rows.
    const pod=pick([.018,.024,.031,.038,.045,.052],[.022,.040],[.030]).flatMap(d=>circle(fog.r+d,pick(36,14,9)).map(([a,b])=>[fog.s+a,fog.v+b]));
    // Above it the collar runs into the ledge under the brow.
    const saddle=pick([.488,.494,.500,.506,.512,.518,.525],[],[]).flatMap(v=>across(.44,.72,24).map(s=>[s,v])).filter(([s,v])=>Math.hypot(s-fog.s,v-fog.v)>fog.r+.056);
    const spots=[...lattice.filter(([s,v])=>Math.hypot(s-fog.s,v-fog.v)>fog.r+pick(.058,.05,.05)&&!(near&&v>.486&&v<.527&&s>.435&&s<.725)),...pod,...saddle,...funnel].filter(([s,v])=>v>foot(s)+.004);
    const cut=(path,r)=>({path:near?finer(path,.022,true):path===slot?finer(path,.024,true):finer(path,.04,true).filter((p,i)=>i%2===0),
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

    // The gap over the bumper starts at the corner of the lamp.
    const lampEnd=(()=>{ let s=sx(.78); while(upper(s)[0]<.786) s+=.002; return s; })();
    add('BUMPER_SEAM',pair(line(across(lampEnd,sEnd,pick(24,12,6)).map(s=>lift([s,topV(s)])),.0022,pick(5,4,3))),'black');

    // ---- tunnels behind the openings -------------------------------------------------------------
    const tunnel=(name,c,r,back,deep,inner='black')=>{
      const edge=c.path.map(p=>lift(p)), push=(p,d)=>back(p,d);
      add(name+'_WALL',pair(loft([edge,edge.map(p=>push(p,.014))],{caps:false}).flip()),'paint',sideUV);
      add(name+'_TUNNEL',pair(loft([edge.map(p=>push(p,.014)),edge.map(p=>push(p,deep))],{caps:false}).flip()),inner);
      add(name+'_BACK',pair(loft([edge.map(p=>push(p,deep)),edge.map(p=>push(p,deep+.001))],{caps:[false,true]}).facing([0,0,-1])),'dark');
    };
    const astern=(p,d)=>[p[0]-.25*d,p[1],p[2]+d];
    tunnel('UPPER_DUCT',cuts[0],.013,astern,pierced?.10:.028);
    tunnel('LOWER_DUCT',cuts[1],.013,astern,pierced?.11:.04);
    tunnel('LOWER_PORT',cuts[3],.012,astern,.035);
    tunnel('ARCH_INLET',cuts[4],.013,(p,d)=>[p[0]-d,p[1],p[2]-.3*d],pierced?.07:.010);

    // ---- mouth: wire mesh in front of the cooler ----------------------------------------------------
    const deepAt=(s,v,d)=>{ const p=out(Math.abs(s),v,d); return s<0?S.mirror(p):p; };
    const inMouth=mouth.map(([s,v])=>[s*1.004,v]);
    add('COOLER',plate(inMouth,.002,{place:([s,v,d])=>deepAt(s,v,-MOUTH-.023+d)}).facing([0,0,-1]),'dark');
    add('MOUTH_EDGE',loft([mouth.map(([s,v])=>deepAt(s,v,-MOUTH+.002)),mouth.map(([s,v])=>deepAt(s,v,-MOUTH-.023))],{caps:false}).facing(p=>[-p[0],.36-p[1],0]),'black');
    if(near) add('COOLER_FINS',range(53,i=>line(range(2,j=>deepAt(lerp(-.37,.37,i/52),lerp(.280,.440,j),-MOUTH-.017)),.0024,4)),'iron');
    if(near) {
      // Each wire is a straight line in the flat, cut at the edge of the opening.
      const wires=[], tilt=.62, step=.0172;
      for(const k of [-1,1]) for(let c=-.62;c<.62;c+=step) {
        const inn=range(41,i=>{ const v=lerp(.282,.438,i/40); return [c+k*(v-.36)/tilt,v]; }).filter(p=>inside(p,inMouth));
        if(inn.length<3) continue;
        const a=inn[0], b=inn.at(-1);
        wires.push(line(range(3,i=>deepAt(...mix(a,b,i/2),-MOUTH-.002+k*.0006)),.00115,4));
      }
      add('GRILLE_MESH',wires,'steel');
    } else {
      add('GRILLE_MESH',plate(inMouth,.002,{place:([s,v,d])=>deepAt(s,v,-MOUTH-.004+d)}).facing([0,0,-1]),'grille',p=>spotOn('guard',clamp(.5+p[0]/.76,0,1),clamp((.44-p[1])/.165,0,1)));
    }
    // Small plate holder with square ends that hangs under the edge of the nose.
    const drop=[[.500,-.027],[.492,-.0245],[.470,-.036],[.453,-.050],[.448,-.055],[.4455,-.062],[.446,-.075],[.462,-.115],[.500,-.06]];
    const across2=[-.190,-.1885,...range(pick(7,3,1),(i,n)=>n>1?lerp(-.15,.15,i/(n-1)):0),.1885,.190];
    add('PLATE_PAD',loft(across2.map(s=>drop.map(([v,d])=>deepAt(s,v,Math.abs(s)>.189?d-.0015:d))),{caps:[true,true]}),'paint',()=>[.5,.5]);

    // ---- fog lamps -------------------------------------------------------------------------------------
    const n=pick(36,20,12), fz=lift([fog.s+fog.r,fog.v])[2], turnOut=S.turn('y',-6), [fx,,]=find(0,fog.s).slice(1);
    const aim=(f)=>p=>{ const q=turnOut([p[1],p[2],-p[0]]); return [fx+q[0],fog.v+q[1],f+q[2]]; };
    const spin=(pts,f)=>S.lathe(pts,n,{place:aim(f)});
    const face=fz+.014;
    const fogEdge=cuts[2].path.map(p=>lift(p));
    add('FOG_WALL',pair(loft([fogEdge,fogEdge.map(p=>[p[0],p[1],face+.012])],{caps:false}).flip()),'paint',sideUV);
    add('FOG_POCKET',pair(loft([fogEdge.map(p=>[p[0],p[1],face+.012]),fogEdge.map(p=>[p[0],p[1],face+.05]),fogEdge.map(p=>[lerp(fx,p[0],.5),lerp(fog.v,p[1],.5),face+.05])],{caps:false}).flip()),'black');
    add('FOG_RING',pair(spin([[-.05,.050],[-.004,.0535],[.002,.0528],[.0042,.0505],[.0030,.0478],[-.002,.0468]],face)),'alloy');
    // Flat facets, because the reflector of a clear lamp breaks up the light.
    add('FOG_BOWL',pair(S.lathe([[-.002,.0468],[-.013,.0425],[-.024,.030],[-.030,.016],[-.031,.0001]],pick(14,10,8),{place:aim(face)})),'chrome',null,{crease:8});
    add('FOG_BULB',pair(spin([[-.028,.0135],[-.012,.0135],[-.006,.011],[-.003,.006],[-.002,.0001]],face)),'steel');
    add('FOG_GLASS',pair(spin([[-.001,.047],[.002,.038],[.005,.022],[.006,.0001]],face)),'glass');

    // ---- turn signals and side markers -----------------------------------------------------------------
    const amber=S.rounded([[.712,.476,.014],[.83,.484,.03],[.896,.4855,.014],[.906,.456,.02],[.890,.434,.014],[.79,.425,.03],[.722,.423,.014]],pick(4,2,1));
    const signal=([s,v,d])=>out(s,v,-.026+d);
    add('SIGNAL_CASE',pair(plate(amber,.03,{place:([s,v,d])=>out(s,v,-.052+d)})),'gasket');
    add('SIGNAL',pair(plate(S.inset(S.ccw(amber),.003),.014,{bevel:.010,steps:pick(4,2,1),place:signal})),'amber',
      p=>spotOn('markerFront',clamp((Math.abs(p[0])-.69)/.15,0,1),clamp((.49-p[1])/.07,0,1)),{lamp:'side',crease:60});
    const marker=([u,v,d])=>over(sz(-1.80)+u,.518+v,d-.004);
    const oblong=(w,h,r)=>finer(roundRect(w,h,r,pick(4,2,1)),.02,true);
    add('MARKER_BEZEL',pair(plate(oblong(.092,.036,.011),.0085,{bevel:.0015,place:marker})),'gasket');
    add('MARKER',pair(plate(oblong(.084,.028,.008),.0125,{bevel:.004,steps:pick(3,2,1),place:marker})),'amber',
      p=>spotOn('markerFront',clamp((p[2]+1.845)/.09,.02,.98),clamp((.533-p[1])/.03,.05,.95)),{lamp:'side'});

    // ---- artwork on the nose ------------------------------------------------------------------------------
    // Each sheet takes its light from the skin below it, so only the drawing shows.
    const stamp=(part,name,s,v0,v1,lay=(a,v)=>{ const n=normal(Math.abs(a),v); return [...over(a,v,0),a<0?-n[0]:n[0],n[1],n[2]]; })=>{
      const n=pick(17,9,7), m=pick(17,9,7), d=pick(.0022,.003,.005), g=new Shape(), uvOf=new Map();
      const rows=range(n,i=>range(m,j=>{
        const q=lay(lerp(-s,s,i/(n-1)),lerp(v0,v1,j/(m-1))), p=[...q.slice(0,3).map((c,k)=>c+q[3+k]*d),...q.slice(3)];
        uvOf.set(p,decal(name,i/(n-1),1-j/(m-1))); return p;
      }));
      for(let i=1;i<n;i++) for(let j=1;j<m;j++) { g.tri(rows[i-1][j-1],rows[i-1][j],rows[i][j]); g.tri(rows[i-1][j-1],rows[i][j],rows[i][j-1]); }
      add(part,new Shape(),'paint',null,shaded(g.facing([0,.3,-1]),three=>three.map(p=>uvOf.get(p))));
    };
    // The emblem runs on over the joint, up to the front edge of the bonnet.
    const overJoint=(s,v)=>{
      const a=Math.abs(s), e=v-topV(a); if(e<=0) { const n=normal(a,v); return [...over(s,v,0),s<0?-n[0]:n[0],n[1],n[2]]; }
      const x=Math.sign(s)*upper(Math.abs(s))[0], z=nose+e*.86, h=.004;
      const n=S.unit([(hood(z,x-h)-hood(z,x+h))/(2*h),1,(hood(z-h,x)-hood(z+h,x))/(2*h)]);
      return [x,hood(z,x),z,...n];
    };
    stamp('EMBLEM','emblem',.0935,brow+.021,topV(0)+.015,overJoint);
    stamp('TWELVE','twelve',.165,.219,.277);
    add('BONNET_EDGE',line(range(pick(25,13,7),(i,n)=>{ const x=lerp(-.356,.356,i/(n-1)), z=-2.040+.022*(x/.356)**2; return [x,hood(z,x)+.0003,z]; }),.0014,pick(5,4,3)),'dark');
    // The yellow line of the sides goes on under the lamps. Its colour comes from the paint sheet.
    const atHeight=(s,y)=>{ let a=brow,b=topV(s); for(let i=0;i<20;i++) { const m=(a+b)/2; if(lift([s,m])[1]<y) a=m; else b=m; } return a; };
    const a0=sx(.57), a1=sz(-2.0), lime=sideUV([.8,.5515,-1.96]);
    add('NOSE_STRIPE',pair(sheet(range(pick(19,9,5),(i,n)=>{ const s=lerp(a0,a1,i/(n-1)), y=lerp(.542,.5505,smooth(.1,1,i/(n-1))); return [-.0036,.0036].map(w=>over(s,atHeight(s,y+w),pick(.0018,.0025,.004))); }),{out:[.4,.2,-1]})),'paint',()=>lime);

    lamps(detail,under,pick);
    bonnetVents(detail,pick);
  }

  // ---- headlamps ------------------------------------------------------------------------------------------
  function lamps(detail,under,pick) {
    const near=detail==='near';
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
    const lookOut=S.unit([.30,.52,-.80]);
    const rise=(p,h)=>p.map((v,i)=>v+lookOut[i]*h);
    // Without a hole in the bonnet everything is pressed flat and lies on top.
    const flatten=(q,layer)=>{
      let p=onSkin(q[0],q[1]), h=0;
      for(let i=0;i<4;i++) { h=S.dot(S.sub(q,p),lookOut); p=onSkin(q[0]-lookOut[0]*h,q[1]-lookOut[1]*h); }
      for(let i=0;i<6&&away(p,room)>0;i++) p=mix(p,[...centre,0],.06);
      return rise(onSkin(p[0],p[1]),layer+clamp(h+.1,0,.1)*.03);
    };
    const press=(s,layer)=>{ if(pierced) return s; const o=new Shape(); o.t=s.t.map(t=>[...t.slice(0,3).map(p=>flatten(p,layer)),...t.slice(3)]); return o; };
    const thin=lampPath.filter((p,i)=>near||i%pick(1,2,3)===0);
    const lay=(path,h)=>path.map(([x,y])=>rise(onSkin(x,y),h));
    const edge=S.ccw(thin), inner=S.inset(edge,.0065), room=S.inset(edge,.008), centre=[.585,.635];
    // Black rubber in the gap between body and glass.
    const rubber=loft([lay(edge,pierced?.0004:.0004),lay(S.inset(edge,.0014),pierced?-.003:.012),lay(S.inset(edge,.0052),pierced?-.0035:.0155),lay(inner,pierced?-.006:.0155)],{caps:false});
    add('HEADLAMP_SEAL',pair(rubber.facing([.3,.5,-.8])),'gasket');
    const dome=pick(7,4,3);
    const glass=loft(range(dome,(i,n)=>lay(inner.map(p=>mix(centre,p,(i+.001)/(n-1+.001))),lerp(.0035,0,(i/(n-1))**2)+(pierced?-.004:.0172))),{caps:false}).facing([.3,.5,-.8]);
    add('CLEAR_LENSES',pair(glass),'glass');

    const wall=S.inset(edge,.0068), floor=S.inset(edge,.016);
    const deep=(path,h)=>path.map(([x,y])=>rise(onSkin(x,y),h));
    const house=loft([deep(wall,-.007),deep(wall,-.045),deep(S.inset(edge,.010),-.085),...range(pick(6,4,3),(i,n)=>deep(floor.map(p=>mix(p,centre,i/(n-1)*.998)),-.098))],{caps:false}).facing([.2,.5,-.8]);
    add('HEADLAMP_PODS',pair(press(house,.0022)),'chrome');

    // Two round lenses look ahead out of chrome rings, like the projector lamps of the real car.
    const seg=pick(36,20,12);
    const eye=(x,y,r)=>{
      const tip=onSkin(x,y+r*.62), axis=S.unit([.12,.46,-1]), u=S.unit(S.cross([0,1,0],axis)), v=S.cross(axis,u);
      const o=rise([x,y,tip[2]],-.004);
      return pts=>S.lathe(pts,seg,{place:([d,a,b])=>o.map((c,i)=>c+axis[i]*d-u[i]*a+v[i]*b)});
    };
    for(const [i,[x,y,r]] of [[.610,.634,.056],[.708,.626,.042]].entries()) {
      const spin=eye(x,y,r);
      add('REFLECTOR_'+i,pair(press(spin([[-.075,r*1.04],[-.006,r],[0,r*.965],[.001,r*.92],[-.002,r*.87],[-.010,r*.83]]),.0075)),'chrome');
      add('PROJECTOR_'+i,pair(press(spin([[-.010,r*.83],[-.004,r*.72],[.002,r*.5],[.005,r*.25],[.006,.0001]]),.0095)),'screen');
    }
    // Ribbed main reflector on the inner side. Its picture carries the bright spot of the lit lamp.
    const box=S.rounded([[.374,.614,.02],[.384,.662,.02],[.428,.692,.025],[.532,.697,.02],[.548,.64,.04],[.538,.583,.02],[.43,.578,.03],[.386,.588,.02]],pick(4,2,1)), mid=[.462,.634];
    const bowl=range(pick(7,4,3),(i,n)=>{ const t=1-i/(n-1); return deep(box.map(p=>mix(mid,p,Math.max(t,.002))),-.014-.044*(1-t*t)); });
    add('MAIN_BEAM',pair(press(loft(bowl,{caps:false}).facing([.1,.4,-.9]),.0055)),'lens',p=>spotOn('headlamp',clamp((Math.abs(p[0])-.37)/.18,0,1),clamp((.70-p[1])/.125,0,1)),{lamp:'head',crease:80});
    add('BEAM_FRAME',pair(press(ring(deep(box,-.013),.0026),.007)),'chrome');
    if(near) {
      // Fluted band inside the glass along the upper edge and below the lenses.
      const flutes=[], h=pierced?-.0085:.0135;
      const inGlass=p=>inside(p,S.inset(edge,.009));
      const flute=(...p)=>flutes.push(S.tube(p.map(q=>rise(onSkin(...q),h)),.0010,{seg:3,caps:false}));
      for(let x=.385;x<.77;x+=.0058) {
        const lean=lerp(.10,.55,smooth(.40,.74,x));
        const row=range(60,j=>{ const y=lerp(.56,.715,j/59); return [x+lean*(.70-y),y]; }).filter(inGlass);
        if(row.length<4) continue;
        const end=row.at(-1), start=row.find(p=>p[1]>end[1]-.024);
        flute(start,mix(start,end,.5),end);
      }
      for(let x=.56;x<.755;x+=.0045) if(inGlass([x,.574])&&inGlass([x,.594])) flute([x,.574],[x,.594]);
      add('LENS_RIBS',pair(new Shape().add(flutes)),'lens');
    }
  }

  // ---- bonnet vents -----------------------------------------------------------------------------------------
  function bonnetVents(detail,pick) {
    for(const [i,path] of vents.entries()) {
      const on=(p,h)=>[p[0],hood(p[1],p[0])+h,p[1]], o=S.ccw(detail==='near'?path:path.filter((p,j)=>j%pick(1,2,3)===0));
      const lipOut=S.inset(o,-.0035);
      const deep=pierced?-.045:.0022;
      const well=[lipOut.map(p=>on(p,pierced?.0002:.0004)),o.map(p=>on(p,pierced?.0008:.003)),S.inset(o,.003).map(p=>on(p,pierced?-.002:.0024))];
      if(pierced) well.push(S.inset(o,.003).map(p=>on(p,deep)));
      add('HOOD_RECESS_'+i,pair(loft(well,{caps:false}).facing([0,1,0])),'black');
      const heart=S.inset(o,.0025), middle=[0,1].map(k=>heart.reduce((a,p)=>a+p[k],0)/heart.length);
      const floor=loft(range(pick(6,4,3),(i,n)=>heart.map(p=>on(mix(p,middle,i/(n-1)*.998),deep))),{caps:false}).facing([0,1,0]);
      add('HOOD_GRILLES_'+i,pair(floor),'grille',p=>spotOn('grille',clamp((Math.abs(p[0])-.07)/.56,0,1),clamp((p[2]+1.76)/.24,0,1)));
    }
  }

  return frontEnd;
};
Object.assign(module.exports,{ skin, pierce, shaded, mirrored, artwork, coat, away, finer });
