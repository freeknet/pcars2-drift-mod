// Front end of the Tidebreaker: bumper with its openings, splitter, nose panel, headlamps and bonnet.
// The shape that repeats is a wave: it climbs slowly and falls steeply. The lip of the bumper, the
// fences, the dive planes, the lamps and the bonnet vent all follow it.
// The bumper is one skin. A point on it is given by s, metres along the plan line from the
// middle to the wheel arch, and v, the height. depth() pushes the skin in and out.
'use strict';
const S = require('../../delorean/textures/shapes');
const { Shape, Skin, curve, range, sheet, mix, lerp, smooth, clamp, loft, plate } = S;
const { place: spotOn } = require('../../delorean/textures/sheet');
const { sideUV, decal, inside: print } = require('../paint');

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
// Leaves out the points of a closed outline that lie less than tol beside the line between those that stay.
function slim(path, tol) {
  const thin=(i,j)=>{
    const [a,b]=[path[i],path[j%path.length]], l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
    let best=0, at=-1;
    for (let k=i+1;k<j;k++) { const d=Math.abs((b[0]-a[0])*(path[k][1]-a[1])-(b[1]-a[1])*(path[k][0]-a[0]))/l; if (d>best) { best=d; at=k; } }
    return best>tol ? [...thin(i,at),...thin(at,j)] : [a];
  };
  const half=path.length>>1;
  return [...thin(0,half),...thin(half,path.length)];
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
const seat = (o,n,up=[0,1,0]) => { const u=S.unit(S.cross(up,n)); return S.frame(o,u,S.cross(n,u),n); };
const spin = (points,n,place) => S.lathe(points,n,{place:([w,u,v])=>place([u,v,w])});
// A rod that holds a plate or a wing: a sleeve with left and right thread in the middle, a ball joint
// in a bracket at each end. a and b are the feet, na and nb the ways out of the surfaces there.
// Returns the finished pieces by what they are made of. level: 0 near, 1 mid, 2 far.
function stay(a, na, b, nb, level, { r=.0036, high=.014, up=[0,0,1] }={}) {
  const A=S.add(a,S.mul(na,high)), B=S.add(b,S.mul(nb,high)), way=S.unit(S.sub(B,A)), l=S.len(S.sub(B,A)), on=seat(A,way,Math.abs(way[0])>.9?[0,1,0]:[1,0,0]);
  const turned=(rows,n)=>spin(rows,n,on), rod=turned([[0,.0001],[0,r],[l,r],[l,.0001]],[8,6,4][level]);
  if (level===2) return { polish:[rod] };
  const out={ polish:[rod], copper:[turned([[l*.34,r],[l*.34,r*2],[l*.66,r*2],[l*.66,r]],6)], iron:[], steel:[] };
  for (const [o,n] of [[a,na],[b,nb]]) {
    const p=seat(o,n,Math.abs(S.dot(up,n))>.9?[1,0,0]:up);
    if (level) { out.iron.push(S.box(.024,.030,.0032,{place:([u,v,w])=>p([u,v,w+.0016])}),S.box(.016,.012,high,{place:([u,v,w])=>p([u,v,w+high/2])})); continue; }
    out.iron.push(S.box(.024,.034,.0032,{bevel:.0008,place:([u,v,w])=>p([u,v,w+.0016])}),
      ...[-1,1].map(k=>plate(S.rounded([[-.007,0,0],[.007,0,0],[.007,high+.006,.006],[-.007,high+.006,.006]],2),.0022,{place:([u,v,d])=>p([k*.0076+d-.0011,u,v])})));
    const ball=p([0,0,high]);
    out.steel.push(S.lathe(range(5,i=>{ const t=Math.PI*i/4; return [-.0064*Math.cos(t),Math.max(.0001,.0064*Math.sin(t))]; }),8,{place:q=>S.add(ball,q)}),
      ...[-1,1].map(k=>spin([[.0030,.0044],[.0060,.0040],[.0060,.0001]],6,q=>p([q[0],q[1]+k*.0125,q[2]]))));
  }
  for (const w of [l*.34-.007,l*.66+.002]) out.steel.push(turned([[w,r],[w,r*1.75],[w+.005,r*1.75],[w+.005,r]],6));
  return out;
}
// Wires in hexagons. Every cell brings a ring from the back of its wires down to its hole, so the
// rings of two neighbours make one round wire and all corners meet.
function honeycomb(ok,[s0,s1,v0,v1],size,wire,place,out=[0,0,-1]) {
  const net=new Shape(), R=size/Math.sqrt(3), star=range(6,i=>[Math.cos((i+.5)*Math.PI/3),Math.sin((i+.5)*Math.PI/3)]);
  for (let j=0;v0+j*1.5*R<v1+R;j++) for (let i=0;s0+(i-1)*size<s1;i++) {
    const c=[s0+(i+j%2/2)*size,v0+j*1.5*R];
    if (!ok(c)) continue;
    const row=(r,d)=>star.map(([a,b])=>place(c[0]+a*r,c[1]+b*r,d)), ridge=row(R,wire*.5), hole=row(R-wire*.6,0);
    range(6,k=>net.quad(ridge[k],ridge[(k+1)%6],hole[(k+1)%6],hole[k]));
  }
  return net.facing(out);
}
// Quick fastener over a gap: two turned cups with a rubber ring stretched round both. place: u across the gap, w out of the skin.
function ringLatch(place, level, apart=.030) {
  const cups=new Shape(), n=level?6:10, e=apart/2;
  for (const k of [-1,1]) cups.add(spin(level?[[-.002,.0092],[.0046,.0088],[.0056,.0001]]:[[-.002,.0094],[.0016,.0094],[.0030,.0068],[.0062,.0072],[.0054,.0040],[.0054,.0001]],n,([u,v,w])=>place([u+k*e,v,w])));
  const half=level?3:6, path=[1,-1].flatMap(k=>range(half,i=>{ const t=-Math.PI/2+Math.PI*i/(half-1); return place([k*(e+.0088*Math.cos(t)),k*.0088*Math.sin(t),.0042]); }));
  return { cups, band:S.tube(path,.0021,{seg:level?3:4,closed:true}) };
}

// Lacquered carbon with a visible weave, see woven() in paint.js.
const CARBON = 'carbon';

module.exports = shape => {
  const { nose, add, pair, line, at, flank, shoulder, hood, top } = shape;

  // ---- the plan line of the bumper: x and z along s, with the direction that points outwards --
  const brow = .52, foot = .140;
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
  const out = (s,v,d=0) => { const [,x,z]=find(0,s), [a,b]=slope(s); return [x+a*d,v,z+b*d]; };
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
    const steep=smooth(.022,-.002,y-at(z)[2]); // on the side straight down, over the shoulder with its slope, in between a mix
    if (steep===1) return [0,-1,0];
    const gx=(top(z,x+.004)-top(z,Math.max(0,x-.004)))/.008, gz=(top(Math.max(nose,z)+.008,x)-top(Math.max(nose,z),x))/.008;
    return S.unit(mix(S.unit([-gx,-(gx*gx+gz*gz),-gz]),[0,-1,0],steep));
  };
  const height = new Map();
  const rise = s => { if(!height.has(s)) { const a=out(s,brow), b=upper(s); height.set(s,Math.hypot(...S.sub(b,a))*1.04); } return height.get(s); };

  // ---- the lip: two breaking waves per side, in s and v -------------------------------------------
  // It climbs slowly from the middle, falls steeply beside the mouth, and a second wave runs from
  // there round the corner to the wheel. The skin above the lip hangs over the skin below it.
  const crest = S.rounded([[-.4,.458,0],[0,.456,0],[.34,.463,.16],[.598,.488,.014],[.650,.404,.016],[.93,.430,.2],[1.50,.522,0]],6);
  const lipAt = s => { const i=clamp(crest.findIndex(p=>p[0]>=s),1,crest.length-1); return lerp(crest[i-1][1],crest[i][1],(s-crest[i-1][0])/(crest[i][0]-crest[i-1][0])); };
  const above = (s,v) => { // distance to the lip, negative below it
    let best=Infinity;
    for (let i=1;i<crest.length;i++) {
      const [a,b]=crest[i-1], dx=crest[i][0]-a, dy=crest[i][1]-b, t=clamp(((s-a)*dx+(v-b)*dy)/(dx*dx+dy*dy),0,1);
      best=Math.min(best,(s-a-t*dx)**2+(v-b-t*dy)**2);
    }
    return Math.sqrt(best)*(v<lipAt(s)?-1:1);
  };

  // ---- openings, all in s and v ---------------------------------------------------------------
  const both = path => S.ccw([...path,...path.slice().reverse().filter(p=>p[0]>1e-9).map(([s,v])=>[-s,v])]);
  // The mouth follows the lip, its sides fall outwards.
  const mouth = S.rounded([[0,.428,0],[.34,.435,.16],[.556,.457,.012],[.640,.236,.012],[.612,.202,.010],[0,.202,0]],5);
  const bay = S.rounded([[.692,.386,.010],[.806,.394,.010],[.830,.232,.010],[.722,.232,.010]],4);
  const slot = S.rounded([[.829,.394,.008],[.868,.399,.008],[.896,.204,.008],[.858,.204,.008]],4);
  const SOFT = .0032, holes = [bay,slot,both(mouth)];

  // How far the skin stands out from the plan line. Below the lip it is a wedge that comes forward
  // to the splitter, on the sides nearly upright.
  const wedge = (s,v) => -.006+lerp(.036,.010,smooth(.74,1.02,s))*(.46-v)/(.46-foot);
  // Ahead of the wheel the bumper runs into the side of the body, as shell.js builds it under the wide arch: below
  // the widest line it hangs straight down. So bumper and wing are flush where the arch lies on both, and the lip
  // runs out before it gets there.
  const side = (z,y) => {
    const x=flank(z,.46)-.02*(.46-Math.min(y,.46));
    return y>=.52 ? bodyX(z,y) : lerp(x,flank(z,y),smooth(.32,.52,y));
  };
  const flush = s => smooth(sz(-1.87),sz(-1.735),s), lipLeft = s => 1-smooth(sz(-1.765),sz(-1.695),s);
  function depth(s,v) {
    const e=above(s,v), proud=lerp(.017,.008,smooth(.86,1.2,s))*lipLeft(s), k=flush(s);
    const over=proud*(1-clamp(e/Math.min(.058,brow-.002-lipAt(s)),0,1))**2;
    let d=lerp(wedge(s,v),over,smooth(-.011,.001,e))*(1-k)+over*k;
    if (k>0) { const p=find(0,s); d+=k*(side(p[2],v)-p[1])/slope(s)[0]; }
    for (const path of holes) d-=soft(away([s,v],path),SOFT);
    return d-.007*smooth(foot+.012,foot,v)**2;
  }
  const lift = ([s,v]) => {
    s=Math.abs(s);
    if (v<=brow) return out(s,v,depth(s,v));
    const t=(v-brow)/rise(s), a=out(s,brow), b=upper(s), l=rise(s), e=downhill(b), q=(1-t), k=flush(s);
    const p1=[a[0],a[1]+.42*l,a[2]], p2=b.map((x,i)=>x+e[i]*.36*l);
    const p=a.map((x,i)=>q**3*x+3*q*q*t*p1[i]+3*q*t*t*p2[i]+t**3*b[i]);
    if (k>0) p[0]=lerp(p[0],side(p[2],p[1]),k);
    return p;
  };
  const normal = (s,v) => {
    const h=.0015, a=S.sub(lift([s+h,v]),lift([Math.max(0,s-h),v])), b=S.sub(lift([s,v+h]),lift([s,v-h]));
    const n=S.unit(S.cross(b,a));
    return s<1e-6 ? S.unit([0,n[1],n[2]]) : n; // both halves meet in the middle without a bend
  };
  const onIt = ([s,v]) => { const p=lift([s,v]).slice(0,3); return s<0 ? S.mirror(p) : p; };
  const over = (s,v,d) => { const n=normal(Math.abs(s),v), p=lift([s,v]).map((x,i)=>x+n[i]*d); return s<0 ? S.mirror(p) : p; };
  // The same for everything inside the openings: d metres in front of the wedge, without lip and soft edges.
  const inn = (s,v,d) => { const p=out(Math.abs(s),v,wedge(Math.abs(s),v)+d); return s<0 ? S.mirror(p) : p; };

  // ---- openings of the panels behind, for shell.js ---------------------------------------------
  const lampPath = S.rounded([[.350,.618,.02],[.358,.660,.025],[.405,.703,.03],[.50,.7125,.05],[.62,.7105,.04],[.678,.700,.03],
    [.728,.660,.05],[.766,.612,.04],[.784,.5665,.012],[.60,.5645,.05],[.44,.5645,.05],[.366,.578,.035]],5);
  // The heat extractor in the middle of the bonnet, as [x, z]. Its sides are waves too: they widen slowly and close steeply.
  const vent = both(S.rounded([[0,-1.678,0],[.222,-1.655,.014],[.352,-1.292,.016],[.284,-1.180,.014],[0,-1.192,0]],5));
  const behind = S.rounded([[nose-.02,.07,0],[-1.73,.07,0],[-1.73,.50,0],[-1.80,.53,0],[-1.94,.5635,0],[-2.0,.568,0],[nose-.02,.568,0]],1);
  // Rows of the side panel can climb higher than the panel itself ahead of the wheel. That fold goes too.
  const fold = [...range(12,i=>{ const z=lerp(nose-.02,-1.80,i/11); return [z,at(z)[2]+.0025]; }),[-1.80,.70],[nose-.02,.70]];
  const openings = [-1,1].flatMap(k=>[
    {path:fold,flat:p=>[p[2],p[1]],near:p=>p[0]*k>flank(p[2],at(p[2])[2])-.004&&p[2]<-1.76},
    {path:k<0?lampPath.map(([x,y])=>[-x,y]):lampPath,flat:p=>[p[0],p[1]],near:p=>p[2]<-1.4&&p[1]>.5},
    {path:behind,flat:p=>[p[2],p[1]],near:p=>p[0]*k>.45}]);
  // From there to the wheel the wing ends at the shut line, so nothing of it lies right under the bumper. The walls
  // of the wheel house stay whole: they begin at the skin but do not lie on it.
  const hidden = [...range(12,i=>{ const z=lerp(-1.99,-1.54,i/11); return [z,seamHeight(z)+.0004]; }),[-1.54,.07],[-1.735,.07],[-1.735,.50],[-1.80,.525],[-1.93,.55],[-1.99,.555]];
  for (const k of [-1,1]) openings.push({path:hidden,flat:p=>[p[2],p[1]],near:p=>p[2]<-1.5&&p[1]<at(p[2])[3]-.021&&p[0]*k>bodyX(p[2],p[1])-.006});
  openings.push({path:vent,flat:p=>[p[0],p[2]],near:p=>p[1]>.6});
  // The flat pan and the inner walls of the wheel houses would hang below the chin.
  openings.push({path:[[-1.72,.05],[-1.50,.05],[-1.50,.172],[-1.72,.172]],flat:p=>[p[2],p[1]],near:p=>Math.abs(p[0])<.475&&Math.abs(p[0])>.44},{path:[[-2.3,-.7],[-1.66,-.7],[-1.66,.7],[-2.3,.7]],flat:p=>[p[2],p[0]],near:p=>p[1]<.1});
  // shell.js sends its panels through here.
  shape.cut = piece => pierce(piece,openings);

  // More points on an outline whose straight sides swell a little. On a dead straight side the triangles
  // of the skin could skip a point, and that would leave a crack.
  const swollen = (path,step) => { const c=S.ccw(path); return c.flatMap((p,i)=>{
    const q=c[(i+1)%c.length], dx=q[0]-p[0], dy=q[1]-p[1], n=Math.max(1,Math.round(Math.hypot(dx,dy)/step));
    return range(n,k=>{ const t=k/n, b=.008*t*(1-t); return [p[0]+dx*t+dy*b,p[1]+dy*t-dx*b]; });
  }); };

  // ---- small parts ---------------------------------------------------------------------------------
  const across = (a,b,n) => range(n,i=>lerp(a,b,i/n)), along = (a,b,n) => range(n,i=>lerp(a,b,i/(n-1)));
  const lengthOf = path => path.reduce((a,p,i)=>[...a,i?a[i-1]+Math.hypot(...p.map((x,k)=>x-path[i-1][k])):0],[]);
  const walk = (path,n) => { const l=lengthOf(path); return range(n,i=>{ const d=l.at(-1)*i/(n-1), k=clamp(l.findIndex(v=>v>=d),1,l.length-1); return mix(path[k-1],path[k],(d-l[k-1])/(l[k]-l[k-1])); }); };
  // Bolt with a round head on a washer.
  const bolt = (place,r=.0045) => spin([[-.0005,r*1.9],[.0011,r*1.8],[.0011,r],[.0011+r*.7,r*.86],[.0011+r*.7,r*.42],[.0011+r*.35,r*.36],[.0011+r*.35,.0001]],8,place);

  function frontEnd(detail) {
    const near=detail==='near', far=detail==='far', level=near?0:far?2:1;
    const pick=(...v)=>v[level];
    // Pieces that are only worth their triangles from close by.
    const extra=(...piece)=>{ if(near) add(...piece); };

    // ---- bumper and nose panel -----------------------------------------------------------------
    const end=v=>rear(Math.min(v,brow+(v-brow)*.9)), topV=s=>brow+rise(s);
    const sLow=end(foot), sEnd=(()=>{ let s=end(brow+.07); for(let i=0;i<8;i++) s=end(topV(s)); return s; })();
    const cols=[...across(0,.55,pick(23,11,5)),...across(.55,1.05,pick(27,14,7)),...across(1.05,1.40,pick(10,5,3))];
    // Under the corner of the lamp the upper edge turns to the side. In far it needs one more point there.
    const lowS=[...cols.filter(s=>s<sLow-.012),sLow], topS=[...cols.filter(s=>s<sEnd-.012),...pick([],[],[.87]),sEnd].sort((a,b)=>a-b);
    // The skin is made of three pieces: above the lip, the lip itself as clean rows, and below it.
    const lipEnd=(()=>{ let s=1.24; for(let i=0;i<8;i++) s=end(lipAt(s)); return s; })();
    const trail=finer([...crest.filter(p=>p[0]>-1e-9&&p[0]<lipEnd-.01),[lipEnd,lipAt(lipEnd)]].filter((p,i,l)=>i===l.length-1||i%pick(1,2,3)===0),pick(.014,.03,.04),false);
    const lipRows=pick([.0065,.003,.0005,-.002,-.0045,-.007,-.0095,-.0130],[.005,.0005,-.0035,-.0075,-.0125],[.003,-.0035,-.0120]).map(e=>trail.map((p,i)=>{
      if(i===0) return [0,p[1]+e];
      if(i===trail.length-1) return [end(p[1]+e),p[1]+e];
      const [a,b]=[trail[i-1],trail[i+1]], l=Math.hypot(b[0]-a[0],b[1]-a[1]);
      return [p[0]-(b[1]-a[1])/l*e,p[1]+(b[0]-a[0])/l*e];
    }));
    const lipTop=lipRows[0], lipLow=lipRows.at(-1), sideLow=across(foot,lipLow.at(-1)[1],pick(14,7,4)), sideTop=across(lipTop.at(-1)[1],topV(sEnd),pick(12,6,3));
    // The last row lies where the skin is flat again, so the soft edge stays a narrow line of light.
    const rings=pick([.12*SOFT,.45*SOFT,SOFT,SOFT+.0025],[.4*SOFT,SOFT,SOFT+.003],[SOFT]);
    // Half of the mouth from the top to the bottom, moved outwards row by row.
    const mouthRing=swollen(both(mouth),pick(.013,.03,.04));
    const half=d=>{ const o=S.inset(mouthRing,-d).filter(p=>p[0]>-1e-6), k=o.reduce((b,p,i)=>Math.abs(p[0])<1e-6&&p[1]<.3?i:b,0); return [...o.slice(k),...o.slice(0,k)].reverse(); };
    const edges=[0,...rings].map(half), hemOfMouth=edges.at(-1);
    const rimLow=lowS.map(s=>[s,foot]).concat(sideLow.slice(1).map(v=>[end(v),v]),lipLow.slice().reverse(),hemOfMouth,
      across(hemOfMouth.at(-1)[1],foot,pick(4,2,1)).slice(1).map(v=>[0,v]));
    const rimTop=lipTop.concat(sideTop.slice(1).map(v=>[end(v),v]),topS.slice(0,-1).reverse().map(s=>[s,topV(s)]),
      across(topV(0),lipTop[0][1],pick(15,8,7)).slice(1).map(v=>[0,v]));
    const lowRows=pick([.04,.12,.22,.34,.46,.58,.70,.82,.91,1],[.08,.3,.55,.8,1],[.5]), highRows=pick([.12,.4,.7,1],[.3,1],[.4,1]), steps=pick(11,6,5);
    const spotsLow=cols.slice(1).flatMap(s=>lowRows.map(t=>[s,lerp(foot,lipAt(s)-.024,t)]));
    const spotsTop=cols.slice(1).flatMap(s=>[...highRows.map(t=>lerp(lipAt(s)+.0125,brow,t)),...range(steps,i=>brow+rise(s)*(i+1)/(steps+1))].map(v=>[s,v]));
    const cuts=[bay,slot].map(path=>({path:swollen(far?path.filter((p,i)=>i%2===0):path,pick(.018,.028,.028)),rings}));
    const lit=([s,v])=>[...lift([s,v]),...normal(s,v)], gap=pick(.004,.008,.012);
    const ahead=p=>[p[0]*.6,.4,-1];
    const flat=new Shape().add(skin({rim:rimLow,holes:cuts,spots:spotsLow,lift:lit,gap}).facing(ahead),skin({rim:rimTop,spots:spotsTop,lift:lit,gap}).facing(ahead));
    // The rows of the lip and those of the soft edge round the mouth.
    for(const list of [lipRows,edges]) {
      const s=new Shape(), rows=list.map(row=>row.map(lit));
      for(let i=1;i<rows.length;i++) for(let j=1;j<rows[i].length;j++) s.quad(rows[i-1][j-1],rows[i-1][j],rows[i][j],rows[i][j-1]);
      flat.add(s.facing(ahead));
    }
    const sideV=[...sideLow,...lipRows.map(row=>row.at(-1)[1]).reverse(),...sideTop.slice(1)];
    const nosePart=S.part('n','paint',flat);
    // The body behind the bumper as one patch, so that the lamp can lie on both.
    const patch=sheet(range(40,(i,n)=>{ const z=lerp(nose,-1.5,i/(n-1)), w=at(z)[4];
      return [[flank(z,at(z)[2]-.05),at(z)[2]-.05,z],...shoulder(z),...range(14,j=>{ const x=lerp(w,.2,(j+1)/14); return [x,hood(z,x),z]; })]; }),{out:[0,1,-.3]});
    const under=new Skin([nosePart,S.part('b','paint',patch,{crease:180})],.05);
    const lampHole=openings.filter(o=>o.path===lampPath);
    // The upper edge reaches a little under bonnet and wings. It keeps the light of the skin, so nothing shows in the gap.
    flat.add(sheet(topS.map(s=>{
      const p=lift([s,topV(s)]), n=normal(s,topV(s)), e=downhill(upper(s));
      const w=smooth(.5,.8,s), under=(up,deep)=>[...p.map((x,i)=>x-e[i]*up-n[i]*deep),...n];
      return [[...p,...n],under(.0012,lerp(.0005,.0028,w)),under(.010,lerp(.004,pick(.012,.014,.022),w))];
    })).facing([.4,.6,-.6]));
    const noseCut=pierce(flat,lampHole);
    // Lower edge and rear edge turn inwards, so the bumper has a thickness from every side.
    const hem=[];
    hem.push(sheet(lowS.map(s=>[lift([s,foot]),...[[-.003,-.005],[-.012,-.0075],[-.05,-.0075]].map(([d,y])=>out(s,foot+y,depth(s,foot)+d))]),{out:[0,-1,-.2]}));
    hem.push(sheet(sideV.map(v=>{ const p=lift([end(v),v]); return [p,[p[0]-.003,p[1],p[2]+.003],[p[0]-.012,p[1],p[2]+.004],[p[0]-.05,p[1],p[2]+.004]]; }),{out:[0,0,1]}));
    // The dark water of the sides runs on under the mouth. Between the lamps the paint stays plain.
    const art=three=>{
      if(three.some(([x,y])=>Math.abs(x)<.44&&y>.32)) return three.map(()=>[.5,.5]);
      const k=three[0][0]+three[1][0]+three[2][0]<0?-1:1;
      return three.map(([x,y,z])=>sideUV([k,y,z]));
    };
    const edging=new Shape().add(pair(new Shape().add(hem)));
    edging.t=edging.t.map(t=>[...t.slice(0,3),...art(t.slice(0,3))]);
    add('NOSE',new Shape(),'paint',null,shaded(new Shape().add(noseCut,mirrored(noseCut)),art,S.part('hem','paint',edging,{crease:60})));

    // The gap over the bumper starts under the gasket of the lamp. From further away the skin has fewer points, there
    // the line lies a little higher.
    const lampEnd=(()=>{ let s=sx(.76); while(upper(s)[0]<.778) s+=.001; return s; })();
    add('BUMPER_SEAM',pair(line(across(lampEnd,sEnd,pick(24,18,12)).map(s=>lift([s,topV(s)]).map((x,i)=>x+normal(s,topV(s))[i]*pick(0,.0006,.0015))),pick(.0022,.0028,.0040),pick(5,4,3))),'black');

    // ---- frames of the openings ------------------------------------------------------------------
    // Rows of one outline, each a step further in and deeper: [inwards, depth].
    const middle=path=>[0,1].map(i=>path.reduce((a,p)=>a+p[i],0)/path.length);
    const rows=(path,list)=>{ const c=S.ccw(path); return list.map(([k,d])=>S.inset(c,k).map(([s,v])=>inn(s,v,d))); };
    const pit=(path,list,floor)=>{
      const c=inn(...middle(path),0), s=loft(rows(path,list),{caps:false}).facing(p=>S.sub(S.add(c,[0,0,-.02]),p));
      if(floor) s.add(loft(rows(path,[list.at(-1),[list.at(-1)[0],list.at(-1)[1]-.001]]),{caps:[false,true]}).facing([0,0,-1]));
      return s;
    };
    const fromSkin=path=>{ const c=S.ccw(path); return loft([c.map(onIt),c.map(([s,v])=>inn(s,v,-.013))],{caps:false}).facing(p=>S.sub(inn(...middle(path),0),p)); };
    const painted=s=>{ s.t=s.t.map(t=>[...t.slice(0,3),...art(t.slice(0,3))]); return s; };
    const MESH=-.070, frame=pick([[0,-.012],[.0025,-.0095],[.005,-.0095],[.016,-.0165],[.0175,-.020],[.0175,MESH+.002]],[[0,-.012],[.003,-.0095],[.016,-.0165],[.0175,MESH+.002]],[[0,-.010],[.016,-.0165],[.0175,MESH+.002]]);
    const wall=c=>painted(fromSkin(c)), [bayEdge,slotEdge]=cuts.map(c=>c.path);
    add('OPENING_WALLS',[wall(mouthRing),...pair(wall(bayEdge)),...pair(wall(slotEdge))],'paint',()=>[.5,.5]);
    const narrow=(k,d)=>pick([[0,-.012],[.002,-.010],[.004,-.010],[.008,-.014],[.009,-.018],[k,d]],[[0,-.012],[.003,-.010],[.008,-.014],[k,d]],[[0,-.010],[.008,-.014],[k,d]]);
    add('OPENING_FRAMES',[pit(mouthRing,frame),...pair(pit(bayEdge,narrow(.009,-.042),true)),...pair(pit(slotEdge,narrow(.009,-.050)))],CARBON,null,{crease:30});
    // Dark rooms behind the mesh of mouth and slot.
    const room=(()=>{
      const o=S.inset(S.ccw(mouthRing),.0175), first=o.map(([s,v])=>inn(s,v,MESH+.002)), last=first.map(([x,y])=>[x,y,-1.965]);
      return loft([first,last],{caps:[false,true]}).facing(p=>[-p[0],.33-p[1],-.3*(p[2]+2.05)-.05]);
    })();
    add('OPENING_ROOMS',[room,...pair(pit(slotEdge,[[.009,-.050],[.010,-.105]],true))],'dark');

    mouthParts(detail,pick,extra,MESH,mouthRing,slotEdge);
    lights(pick);
    splitter(detail,pick,extra);
    divePlanes(detail,pick,extra);

    // ---- artwork on the nose ------------------------------------------------------------------------
    // Each sheet takes its light from the skin below it, so only the drawing shows.
    const stamp=(part,name,s0,s1,v0,v1)=>{
      const n=pick(17,9,7), m=pick(11,7,5), d=pick(.0022,.003,.005), g=new Shape(), uvOf=new Map();
      const rows=range(n,i=>range(m,j=>{
        const s=lerp(s0,s1,i/(n-1)), v=lerp(v0,v1,j/(m-1)), q=normal(Math.abs(s),v), k=s<0?-1:1;
        const p=[...over(s,v,d),q[0]*k,q[1],q[2]]; uvOf.set(p,decal(name,i/(n-1),1-j/(m-1))); return p;
      }));
      for(let i=1;i<n;i++) for(let j=1;j<m;j++) { g.tri(rows[i-1][j-1],rows[i-1][j],rows[i][j]); g.tri(rows[i-1][j-1],rows[i][j],rows[i][j-1]); }
      add(part,new Shape(),'paint',null,shaded(g.facing([0,.3,-1]),three=>three.map(p=>uvOf.get(p))));
    };
    stamp('EMBLEM','emblem',-.108,.108,.556,.734);
    stamp('TIDE_SCRIPT','twelve',-.385,-.195,.492,.555);
    // The front edge of the bonnet as a sunken line.
    add('BONNET_EDGE',sheet(range(pick(25,13,7),(i,n)=>{ const x=lerp(-.356,.356,i/(n-1)), z=-2.040+.022*(x/.356)**2; return [[-.0021,-.0006],[0,.0017],[.0021,-.0006]].map(([a,h])=>[x,hood(z+a,x)+h,z+a]); }),{out:[0,1,-.3]}),'dark');

    if (!far) details(pick);
    lamps(detail,under,pick,extra);
    bonnet(pick,extra);
  }

  // ---- number panel on the nose, and rubber rings that hold the bumper to the wings -------------------------------------
  function details(pick) {
    const S0=.216, S1=.364, V0=.4895, V1=.5595, mid=[(S0+S1)/2,(V0+V1)/2], n=pick(12,7), m=pick(6,4);
    const rim=finer(S.ccw(S.roundRect(S1-S0+.006,V1-V0+.006,.007,pick(4,2)).map(([a,b])=>[mid[0]+a,mid[1]+b])),pick(.014,.03),true);
    add('NUMBER_FRAME',loft([[-.0006,-.0010],[0,.0034],[.0010,.0042],[.0026,.0042],[.0032,.0024]].map(([k,h])=>S.inset(rim,k).map(([s,v])=>over(s,v,h))),{caps:false}).facing([.1,.3,-1]),'glossBlack',null,{crease:40});
    const g=new Shape(), at2=(i,j)=>[lerp(S0,S1,i/(n-1)),lerp(V0,V1,j/(m-1))], uv=(i,j)=>print(true,'seven',i/(n-1),1-j/(m-1));
    for (let i=1;i<n;i++) for (let j=1;j<m;j++) { const q=[[i-1,j-1],[i,j-1],[i,j],[i-1,j]]; g.quad(...q.map(a=>over(...at2(...a),.0030)),...q.map(a=>uv(...a))); }
    add('NUMBER_PANEL',g.facing([.1,.3,-1]),'paint');
    if (pick(1,0)) add('NUMBER_SCREWS',new Shape().add([[S0+.007,V0+.007],[S1-.007,V0+.007],[S1-.007,V1-.007],[S0+.007,V1-.007]].map(([s,v])=>spin([[0,.0036],[.0014,.0034],[.0022,.0020],[.0012,.0014],[.0012,.0001]],8,seat(over(s,v,.0029),normal(s,v))))),'steel');
    const cups=new Shape(), bands=new Shape();
    for (const z of [-1.875,-1.715]) {
      // One disc stands on the wing and one on the bumper, so the ring lies along the line between them.
      const y=seamHeight(z), high=[bodyX(z,y+.017),y+.017,z], low=s=>over(s,y-.017,0), deep=low(sz(2*z-low(sz(z))[2])), p=mix(high,deep,.5), u=S.unit(S.sub(high,deep)), w=S.unit(S.cross(u,[(bodyX(z+.01,y)-bodyX(z-.01,y))/.02,0,1])), v=S.cross(w,u);
      const l=ringLatch(S.frame(p,u,v,w),pick(0,1),.034);
      cups.add(l.cups); bands.add(l.band);
    }
    add('NOSE_LATCHES',pair(cups),'copper',null,{crease:40}); add('NOSE_BANDS',pair(bands),'rubber');
  }

  // ---- mouth: hexagon mesh in front of a cooler, split by two blades ----------------------------------------
  function mouthParts(detail,pick,extra,MESH,ringOf,slotEdge) {
    const near=detail==='near', open=S.ccw(ringOf), hidden=S.inset(open,.0175);
    const within=grow=>c=>away(c,hidden)<grow;
    if (detail==='far') add('GRILLE_MESH',plate(hidden,.002,{place:([s,v,d])=>inn(s,v,MESH+d)}),'grille',p=>spotOn('grille',clamp(.5+p[0]/1.3,0,1),clamp((.47-p[1])/.28,0,1)));
    else {
      const size=near?.022:.034, wire=near?.0030:.0048;
      add('GRILLE_MESH',[honeycomb(within(size*.6),[-.64,.64,.20,.45],size,wire,(s,v,d)=>inn(s,v,MESH+d)),
        ...pair(honeycomb(c=>away(c,S.inset(S.ccw(slotEdge),.009))<.007,[.82,.91,.20,.41],near?.014:.02,near?.0024:.0036,(s,v,d)=>inn(s,v,-.052+d)))],'lead',null,{crease:120});
    }
    // The cooler is a flat core with a tank at each end. Bars are solid, the folded fins between them a picture.
    const front=-2.040, wide=.485, low=.186, tall=.316, count=pick(23,12,1), pitch=tall/count;
    const fins=new Shape(), bars=[];
    for (let i=0;i<count;i++) {
      const a=low+i*pitch, b=a+pitch;
      for (let k=0;k<4;k++) {
        const x=[k,k+1].map(q=>lerp(-wide,wide,q/4)), uv=(s,t)=>spotOn('guard',s,(i%8+t)/8);
        fins.quad([x[0],a,front+.004],[x[0],b,front+.004],[x[1],b,front+.004],[x[1],a,front+.004],uv(0,1),uv(0,0),uv(1,0),uv(1,1));
      }
      bars.push(sheet([-wide,wide].map(x=>[[x,a-.0030,front+.004],[x,a-.0020,front],[x,a+.0020,front],[x,a+.0030,front+.004]]),{out:[0,0,-1]}));
    }
    add('COOLER',fins.facing([0,0,-1]),'alu');
    add('COOLER_BARS',bars,'alu');
    const tank=(x,w)=>S.box(w,tall+.016,.080,{bevel:.020,steps:pick(3,2,1),place:S.move(x,low+tall/2,front+.034)});
    add('COOLER_TANKS',pair(tank(wide+.040,.080)),'alu');
    // Our name on the cooler, as if sprayed through a stencil.
    const sign=[[-.165,.268],[.165,.268],[.165,.374],[-.165,.374]].map(([x,y])=>[x,y,front-.0025]), corners=[[1,1],[0,1],[0,0],[1,0]].map(([s,t])=>decal('apr',1-s,t));
    add('COOLER_SIGN',new Shape().quad(...sign,...corners).facing([0,0,-1]),'paint');
    if (detail!=='far') {
      // A small oil cooler sits ahead of the big one on the left side of the car, with its own two hoses.
      const o=seat([.425,.300,-2.098],[Math.sin(.22),0,-Math.cos(.22)]), ribs=near?9:5, step=.117/ribs, edge=k=>near?{bevel:k}:{};
      add('OIL_COOLER',range(ribs,i=>S.box(.150,step*.5,.024,{...edge(.0016),place:p=>o([p[0],p[1]+(i-(ribs-1)/2)*step,p[2]])})),'iron');
      add('OIL_COOLER_ENDS',[-1,1].map(k=>S.box(.010,.128,.034,{...edge(.003),place:p=>o([p[0]+k*.079,p[1],p[2]])})),'polish');
      // Its two braided lines leave towards the middle, cross in front of the big cooler and climb at the other side.
      const nuts=[], collars=[], pipes=[], paths=[];
      for (const k of [-1,1]) {
        const y=k*.040, low_=k*.0095, start=[o([.112,y,0]),o([.128,y,.002])];
        nuts.push(S.lathe(near?[[0,.0090],[.010,.0090],[.010,.0115],[.020,.0115],[.020,.0085]]:[[0,.0110],[.020,.0110]],6,{place:([w,u,v])=>o([.083+w,y+v,-u])}));
        collars.push(S.lathe([[.020,.0092],[.036,.0092],[.036,.0060]],pick(10,6),{place:([w,u,v])=>o([.083+w,y+v,-u])}));
        const path=curve([...start,[.225,.262+k*.026,-2.116],[.150,.2505+low_,-2.112],[0,.2475+low_,-2.116],[-.200,.2500+low_,-2.108],[-.360,.2620+low_,-2.092],[-.440+low_*.6,.300,-2.078],[-.456+low_,.380,-2.070],[-.456+low_,.470,-2.066]],pick(4,2));
        paths.push(path); pipes.push(S.tube(path,.0068,{seg:pick(7,4)}));
      }
      add('OIL_FITTINGS',nuts,'teal'); add('OIL_COLLARS',collars,'copper');
      add('OIL_HOSES',pipes,'steel');
      // A tube of the frame runs along the foot of the mouth. The tow strap goes round it and clips hold the oil lines.
      const beam=x=>[x,.2205,find(1,Math.abs(x))[2]+.103];
      add('FRONT_BEAM',S.tube(range(pick(15,7),(i,n)=>beam(lerp(-.475,.475,i/(n-1)))),.0118,{seg:pick(12,6)}),'blueGrey');
      if (near) {
        const clips=[], heads=[];
        for (const x of [.105,-.075,-.255]) {
          const mid=[-1,1].map((_,i)=>paths[i].reduce((b,p)=>Math.abs(p[0]-x)<Math.abs(b[0]-x)?p:b)), y=(mid[0][1]+mid[1][1])/2, z=mid[0][2];
          clips.push(S.tube(S.roundRect(.0355,.0165,.0080,3).map(([a,b])=>[x,y+a,z+b]),.0016,{seg:4,closed:true,flat:[1,3]}));
          heads.push(spin([[0,.0040],[.0030,.0036],[.0030,.0001]],6,seat([x,y,z-.0078],[0,0,-1])));
        }
        add('LINE_CLIPS',clips,'copper'); add('CLIP_SCREWS',heads,'steel');
        // A disc horn hangs on the other side.
        const h=[-.352,.352,-2.094], horn=rows=>spin(rows,18,seat(h,S.unit([-.12,0,-1])));
        add('HORN',[horn([[-.022,.0001],[-.022,.020],[-.012,.034],[-.004,.0385],[0,.0385],[.002,.0345],[.0004,.0315],[.0030,.0275],[.0010,.0235],[.0036,.0190],[.0036,.0120]]),S.box(.014,.110,.003,{place:S.move(h[0],h[1]+.050,h[2]+.024)})],'glossBlack',null,{crease:50});
        add('HORN_HEART',horn([[.0030,.0125],[.0064,.0115],[.0072,.0090],[.0072,.0050],[.0100,.0045],[.0100,.0001]]),'copper',null,{crease:40});
      }
    }
    if (near) {
      add('COOLER_WELDS',pair(S.tube(range(40,i=>[wide+.001+.0007*(i%2),low+tall*i/39,front-.002]),.0028,{seg:5})),'steel');
      // Cast ribs on the tanks. Then the hoses of the big cooler, with two clamps each.
      add('TANK_RIBS',pair(new Shape().add(range(6,i=>S.box(.062,.0050,.006,{place:S.move(wide+.040,low+.075+.034*i,front-.0075)})))),'alu');
      const hose=[], clamps=[];
      for (const k of [-1,1]) {
        const path=curve([[k*.528,.218,front-.004],[k*.528,.214,front-.030],[k*.500,.206,front-.052],[k*.43,.200,front-.058]],5);
        hose.push(S.tube(path,.021,{seg:12}));
        for (const i of [1,4]) clamps.push(S.box(.011,.010,.018,{bevel:.001,place:([a,b,c])=>S.add(path[i],[a,b+.0255,c])}));
        clamps.push(...[1,4].map(i=>S.tube([path[i],mix(path[i],path[i+1],.9)],.0222,{seg:12})));
      }
      add('COOLER_HOSES',hose,'teal');
      add('HOSE_CLAMPS',clamps,'steel');
    }
    towStrap(detail,pick,extra);
    // Screws in the slope of the frame.
    extra('FRAME_SCREWS',pair(new Shape().add([[.09,.4205],[.33,.4255],[.545,.4485],[.584,.390],[.617,.272],[.52,.2115],[.38,.2115],[.10,.2115]].map(([s,v])=>{ const [a,b]=slope(s); return bolt(seat(inn(s,v,-.0128),S.unit([a,(v>.4?-1:v<.22?1:0)*.55,b])),.0022); }))),'steel');
    // Upright blades that lean like the sides of the mouth. Each is a wing in plan, with a copper nose.
    // Their front edge bends back at both ends and dives into the frame.
    const chord=(list,t)=>{ // section at height t: [behind the front edge, half thickness]
      const s=lerp(.290,.200,t), v=lerp(.206,.434,t), bow=.022*Math.abs(2*t-1)**7;
      const put=(u,d)=>inn(u,v,-Math.min(tail,d+bow));
      return [...list.map(([d,w])=>put(s+w,d)),...list.slice().reverse().filter(([,w])=>w>0).map(([d,w])=>put(s-w,d))];
    };
    const tail=-MESH-.004, wing=(list,n)=>pair(loft(range(n,i=>chord(list,.5-.5*Math.cos(Math.PI*i/(n-1))))));
    add('MOUTH_BLADES',wing(pick([[.010,.0052],[.018,.0060],[.034,.0056],[.052,.0040],[tail,.0014]],[[.010,.0052],[.030,.0058],[tail,.0014]],[[.010,.0055],[tail,.002]]),pick(13,7,4)),CARBON,null,{crease:40});
    add('BLADE_NOSES',wing(pick([[-.006,0],[-.0045,.0032],[-.001,.0054],[.005,.0066],[.013,.0068],[.0135,.0055]],[[-.006,0],[-.001,.0054],[.013,.0068]],[[-.006,0],[.012,.0068]]),pick(13,7,4)),'copper',null,{crease:50});
  }

  // ---- tow strap on the right side of the car: a loop of flat tape that comes through the mesh and hangs over the chin -----------------------
  function towStrap(detail,pick,extra) {
    const s0=-.445, wide=.040, thick=.0030;
    const path=curve([[-.096,.241],[-.056,.236],[-.012,.2285],[.009,.212],[.013,.186],[.016,.163],[.0235,.1515],[.031,.163],[.029,.190],[.021,.220],[-.010,.2395],[-.056,.244],[-.096,.248]],pick(5,2,1));
    const square=path.map((p,i)=>{ const a=path[Math.max(0,i-1)], b=path[Math.min(path.length-1,i+1)], l=Math.hypot(b[0]-a[0],b[1]-a[1]); return [-(b[1]-a[1])/l,(b[0]-a[0])/l]; });
    const on=(i,u,w)=>inn(s0+u,path[i][1]+square[i][1]*w,path[i][0]+square[i][0]*w);
    const t=thick/2, u=wide/2;
    add('TOW_STRAP',loft(path.map((_,i)=>[[-u,-t],[-u+.001,t],[u-.001,t],[u,-t]].map(([a,w])=>on(i,a,w)))),'brown',null,{crease:50});
    // Two seams along the tape and two across it that close the loop.
    const n=path.length, k=n-1-Math.round(n*.21), outer=(i,a)=>on(i,a,-t-.0004);
    const seams=[-1,1].map(q=>S.tube(range(n-8,i=>outer(i+4,q*(u-.005))),.0007,{seg:4}));
    for (const i of [k,k+2]) seams.push(S.tube([outer(i,.005-u),outer(i,u-.005)],.0007,{seg:4}));
    extra('TOW_SEAMS',seams,'cream');
    // A metal frame round the slit in the mesh, and the shackle that ties the tape to the tube behind it.
    extra('TOW_FRAME',S.tube(S.roundRect(.058,.030,.010,3).map(([a,b])=>inn(s0+a,.2415+b,-.0665)),.0030,{seg:5,closed:true}),'alloy');
    extra('TOW_SHACKLE',S.box(.050,.024,.010,{bevel:.0025,place:([a,b,c])=>inn(s0+a,.2435+b,-.099+c)}),'steel');
    // An arrow on the paint points at it.
    if (detail!=='far') add('TOW_ARROW',new Shape().add([[[-.541,.165],[-.541,.197],[-.500,.181]],[[-.560,.175],[-.560,.187],[-.544,.187]],[[-.560,.175],[-.544,.187],[-.544,.175]]].map(p=>{ const g=new Shape(); g.tri(...p.map(([s,v])=>over(s,v,.0024))); return g; })).facing([-.3,.2,-1]),'copper');
  }

  // ---- three light bars beside a tall air slot --------------------------------------------------------------
  function lights(pick) {
    // The bars step outwards on the way down, like the sides of their opening.
    const strip=(v0,v1,trim)=>{
      const edge=v=>{ const t=(v-.232)/.162; return [lerp(.722,.692,t)+trim,lerp(.830,.806,t)-trim]; }, [a,b]=edge(v0), [c,d]=edge(v1);
      return finer(S.rounded([[a,v0,.004],[b,v0,.004],[d,v1,.004],[c,v1,.004]],pick(3,2,1)),.024,true);
    };
    const on=base=>([s,v,d])=>inn(s,v,base+d);
    const bars=[[.352,.380],[.300,.328],[.248,.276]];
    add('LIGHT_CASES',pair(new Shape().add(bars.map(([a,b])=>plate(strip(a-.004,b+.004,.011),.018,{bevel:.0015,place:on(-.041)})))),'gasket');
    const bar=([a,b])=>pair(plate(strip(a,b,.016),.013,{bevel:pick(.006,.005,.004),steps:pick(4,2,1),place:on(-.026)}));
    const ribbed=([a,b])=>p=>spotOn('markerFront',clamp((Math.abs(p[0])-.66)/.14,.02,.98),clamp((b-p[1])/(b-a),.06,.94));
    add('SIDE_LIGHT',bar(bars[0]),'lens',null,{lamp:'side',crease:60});
    bars.slice(1).forEach((b,i)=>add('SIGNAL_'+i,bar(b),'amber',ribbed(b),{lamp:'side',crease:60}));
    // Thin shelves between the bars, they stand further forward than the glass.
    add('LIGHT_SHELVES',pair(new Shape().add([.340,.288].map(v=>plate(strip(v-.0018,v+.0018,.0085),.034,{place:on(-.041)})))),CARBON);
  }

  // ---- splitter with end fences and its two rods ----------------------------------------------------------------
  const TOP = .1295, THICK = .009;
  // How far the plate reaches out from the plan line. It grows towards the corner and drops there.
  const reach = curve([[-.2,.081],[0,.081],[.30,.086],[.60,.096],[.76,.100],[.84,.088],[.92,.062],[1.02,.050],[1.17,.050]],6);
  const reachAt = s => { const i=clamp(reach.findIndex(p=>p[0]>=s),1,reach.length-1); return lerp(reach[i-1][1],reach[i][1],(s-reach[i-1][0])/(reach[i][0]-reach[i-1][0])); };
  const last = sz(-1.735); // the plate ends clear of the turned wheel
  function splitter(detail,pick,extra) {
    const s=[...across(0,.62,pick(16,8,4)),...across(.62,.98,pick(18,9,5)),...along(.98,last,pick(8,4,3))];
    const all=[...s.slice(1).reverse().map(v=>-v),...s], on=(a,d,y)=>{ const p=out(Math.abs(a),y,d); return a<0?S.mirror(p):p; };
    const low=TOP-THICK, round=pick([[-.0030,0],[-.0012,-.0008],[0,-.0026]],[[-.0025,0],[0,-.0026]],[[0,0],[0,-.0026]]);
    const upperSide=all.map(a=>[on(a,-.055,TOP),on(a,reachAt(Math.abs(a))*.5,TOP),...round.map(([d,y])=>on(a,reachAt(Math.abs(a))+d,TOP+y))]);
    const lowerSide=all.map(a=>[on(a,reachAt(Math.abs(a)),low+.0024),on(a,reachAt(Math.abs(a))-.004,low),on(a,-.055,low)]);
    const ends=[all[0],all.at(-1)].map((a,i)=>{ const r=reachAt(Math.abs(a)); return sheet([[on(a,-.055,TOP),on(a,r-.002,TOP)],[on(a,-.055,low),on(a,r-.002,low)]],{out:[0,0,1]}); });
    add('SPLITTER',[sheet(upperSide,{out:[0,1,-.2]}),sheet(lowerSide,{out:[0,-1,-.2]}),...ends],CARBON,null,{crease:40});
    // Copper strip along the front edge, where the plate would touch the road first.
    add('SPLITTER_EDGE',sheet(all.map(a=>{ const r=reachAt(Math.abs(a)); return [[-.0004,TOP-.0026],[.0012,TOP-.0030],[.0012,low+.0028],[-.0004,low+.0024]].map(([d,y])=>on(a,r+d,y)); }),{out:[0,0,-1]}),'copper');
    // The floor behind it closes the bumper from below.
    const flat=[...all.map(a=>on(a,-.050,low+.0006)),[.866,low+.0006,-1.677],[.42,low+.0006,-1.655],[-.42,low+.0006,-1.655],[-.866,low+.0006,-1.677]], floor=new Shape();
    for (const [a,b,c] of S.triangles(flat.map(p=>[p[0],p[2]]))) floor.tri(flat[a],flat[b],flat[c]);
    // A small wall at its rear corner fills the space between the wheel house and the leg of the arch.
    const corner=[[.780,low+.0006],[.866,low+.0006],[.870,.188],[.857,.194],[.857,.250],[.780,.250]], wall=new Shape();
    for (const t of S.triangles(corner)) wall.tri(...t.map(i=>[...corner[i],-1.677]));
    add('FRONT_TRAY',[floor.facing([0,-1,0]),...pair(wall.facing([0,0,1]))],'dark');

    // End fences: a wave that climbs along the side and breaks ahead of the wheel.
    const from=.845, to=1.150, crestOf=t=>.004+.088*lerp(smooth(0,1,t/.80)*.55+.45*t/.80,1,smooth(.78,.80,t))*(1-.62*smooth(.82,1,t));
    const ts=[...along(0,.76,pick(13,7,4)),...along(.80,1,pick(8,4,3))];
    const fence=(t,y,d)=>{ const a=lerp(from,to,t); return out(a,TOP-.001+y,reachAt(a)-.006+d); };
    const slab=ts.map(t=>{ const h=crestOf(t); return [[0,0],[0,h-.0012],[-.0012,h],[-.0038,h],[-.005,h-.0012],[-.005,0]].filter((_,i)=>detail!=='far'||[0,1,4,5].includes(i)).map(([d,y])=>fence(t,y,d)); });
    add('SPLITTER_FENCES',pair(loft(slab)),CARBON,null,{crease:40});
    const sign=range(pick(7,4,3),(i,n)=>{ const t=lerp(.50,.865,i/(n-1)); return [.012,.048].map((y,j)=>[fence(t,y,pick(.0022,.003,.004)),decal('apr',i/(n-1),1-j)]); });
    // The word has to read from front to back on the left side and the other way round on the right one.
    const word=side=>{ const g=new Shape(); for(let i=1;i<sign.length;i++) { const q=[sign[i-1][0],sign[i][0],sign[i][1],sign[i-1][1]], uv=side>0?q.map(p=>p[1]):[[i-1,0],[i,0],[i,1],[i-1,1]].map(([k,j])=>decal('apr',1-k/(sign.length-1),1-j)); g.quad(...q.map(p=>side>0?p[0]:S.mirror(p[0])),...uv); } return g.facing([side,0,0]); };
    add('FENCE_SIGNS',[word(1),word(-1)],'paint');
    extra('FENCE_FEET',pair(new Shape().add([.30,.86].map(t=>{ const a=lerp(from,to,t), n=slope(a), o=S.frame(out(a,TOP,reachAt(a)-.011),[-n[1],0,n[0]],[0,1,0],[-n[0],0,-n[1]]); return new Shape().add(S.box(.026,.003,.022,{place:p=>o([p[0],p[1]+.0015,p[2]+.011])}),S.box(.026,.020,.003,{place:p=>o([p[0],p[1]+.010,p[2]+.0015])})); }))),'alu');
    if (detail==='near') {
      const bolts=[];
      for (const a of [.07,.17,.34,.44,.54,.77,.86]) bolts.push(bolt(seat([...out(a,TOP,reachAt(a)*.72)],[0,1,0],[0,0,1]),.0036));
      for (const t of [.30,.86]) { const a=lerp(from,to,t), n=slope(a); bolts.push(bolt(seat(out(a,TOP+.003,reachAt(a)-.024),[0,1,0],[0,0,1]),.0030),bolt(seat(fence(t,.012,0),[n[0],0,n[1]]),.0030)); }
      add('SPLITTER_BOLTS',pair(new Shape().add(bolts)),'steel');
    }

    // Two rods hold the plate. A sleeve with left and right thread in the middle sets their length.
    const a=out(.690,TOP,reachAt(.690)-.022), b=over(.654,.352,.020), way=S.unit(S.sub(b,a)), o=S.add(a,S.mul([0,1,0],.014)), l=Math.hypot(...S.sub(b,o));
    const dir=S.unit(S.sub(b,o)), rodAt=seat(o,dir,[1,0,0]), turnOn=(list,n)=>S.lathe(list,n,{place:([w,u,v])=>rodAt([u,v,w])});
    add('SPLITTER_RODS',pair(turnOn([[0,.0001],[0,.0034],[l,.0034],[l,.0001]],pick(10,6,4))),'polish');
    add('ROD_SLEEVES',pair(turnOn([[l*.36,.0036],[l*.36,.0068],[l*.64,.0068],[l*.64,.0036]],pick(6,6,4))),'copper',null,{crease:30});
    const n=normal(.654,.352), p=seat(over(.654,.352,0),n), plateSeat=seat([o[0],TOP,o[2]],[0,1,0],[0,0,1]);
    // A plate with one block instead of the two ears.
    if (detail==='mid') add('ROD_BRACKETS',pair(new Shape().add([[p,.024],[plateSeat,.018]].flatMap(([q,h])=>[S.box(.026,.030,.003,{place:([u,v,w])=>q([u,v,w+.0015])}),S.box(.019,.012,h,{place:([u,v,w])=>q([u,v,w+h/2])})]))),'iron');
    if (detail==='near') {
      const ball=c=>S.lathe(range(7,i=>{ const t=Math.PI*i/6; return [-.0068*Math.cos(t),Math.max(.0001,.0068*Math.sin(t))]; }),10,{place:p=>S.add(c,p)});
      const nut=w=>turnOn([[w,.0036],[w,.0060],[w+.005,.0060],[w+.005,.0036]],6);
      add('ROD_ENDS',pair(new Shape().add([ball(o),ball(b),nut(l*.36-.007),nut(l*.64+.002)])),'steel');
      const lug=(place,h)=>new Shape().add([S.box(.026,.030,.003,{bevel:.001,place:q=>place([q[0],q[1],q[2]+.0015])}),...[-1,1].map(k=>S.plate(S.rounded([[-.007,0,0],[.007,0,0],[.007,h+.006,.006],[-.007,h+.006,.006]],3),.002,{place:([u,w,d])=>place([k*.0085+d-.001,u,w])}))]);
      add('ROD_BRACKETS',pair(new Shape().add([lug(p,.020),lug(plateSeat,.014)])),'iron');
      add('ROD_BOLTS',pair(new Shape().add([p,plateSeat].flatMap(q=>[-1,1].map(k=>bolt(r=>q([r[0],r[1]+k*.011,r[2]+.003]),.0022))))),'steel');
    }
  }

  // ---- two dive planes per side -------------------------------------------------------------------------------------
  function divePlanes(detail,pick,extra) {
    const planes=[[.912,1.150,.262,.318,.060],[.925,1.165,.346,.396,.050]];
    const made=[], flanges=[], bolts=[];
    for (const [s0,s1,v0,v1,wide] of planes) {
      const place=t=>[lerp(s0,s1,t),lerp(v0,v1,t**1.25)];
      const width=t=>.006+(wide-.006)*Math.sin(Math.min(1,t/.86)*Math.PI/2)**.9*(1-.55*smooth(.87,1,t));
      const rowsOf=t=>{
        const [s,v]=place(t), n=normal(s,v), h=Math.hypot(n[0],n[2]), o=[n[0]/h,0,n[2]/h], p=over(s,v,-.003), w=width(t), k=Math.min(1,w/.03);
        return [[0,0],[w-.007*k,0],[w-.001*k,.004*k],[w+.001*k,.012*k],[w-.0015*k,.012*k],[w-.004*k,.0068*k],[w-.009*k,.0036],[0,.0036]].map(([d,y])=>[p[0]+o[0]*d,p[1]+y+d*.10,p[2]+o[2]*d]);
      };
      const ts=[...along(0,.85,pick(12,7,4)),...along(.88,1,pick(5,3,2))];
      made.push(loft(ts.map(rowsOf)));
      const flange=t=>{ const [s,v]=place(t); return [[.003,.0006],[.004,.0026],[.018,.0026],[.0195,.0004]].map(([y,d])=>over(s,v+y+.0016,d)); };
      flanges.push(sheet(along(.05,.99,pick(12,6,3)).map(flange),{out:[1,.1,-.4]}));
      for (const t of [.14,.40,.66,.92]) { const [s,v]=place(t); bolts.push(bolt(seat(over(s,v+.0125,.0026),normal(s,v)),.0030)); }
    }
    add('DIVE_PLANES',pair(new Shape().add(made)),CARBON,null,{crease:40});
    // From far away the skin is too coarse for a thin sheet right on top of it.
    if (detail!=='far') add('DIVE_FLANGES',pair(new Shape().add(flanges)),CARBON,null,{crease:30});
    extra('DIVE_BOLTS',pair(new Shape().add(bolts)),'steel');
  }

  // ---- headlamps ------------------------------------------------------------------------------------------
  function lamps(detail,under,pick,extra) {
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
    const lookOut=S.unit([.30,.52,-.80]), facing=[.3,.5,-.8];
    const lay=(path,h)=>path.map(([x,y])=>onSkin(x,y).map((v,i)=>v+lookOut[i]*h));
    const edge=slim(S.ccw(lampPath),pick(0,.0004,.0009)), inner=S.inset(edge,.0075), centre=[.585,.635];
    const stack=list=>loft(list.map(([k,h])=>lay(S.inset(edge,k),h)),{caps:false}).facing(facing);
    // Gasket: a rubber bead that stands a little proud in the gap between body and cover. Two rows lie outside the
    // opening under the bonnet: one close to it against a look from low down, one deep against a look from above. In far
    // the bonnet is coarse and ends further back, so there the deep row reaches further.
    add('HEADLAMP_SEAL',pair(stack(pick([[-.006,-.014],[-.0025,-.0032],[.0010,.0009],[.0028,.0017],[.0048,.0012],[.0062,-.0005],[.0075,-.0062]],[[-.006,-.014],[-.0025,-.0032],[.0020,.0015],[.0050,.001],[.0075,-.0062]],[[-.012,-.018],[-.0025,-.0032],[.0030,.0015],[.0075,-.0062]]))),'gasket');
    const dome=pick(7,4,3);
    add('CLEAR_LENSES',pair(loft(range(dome,(i,n)=>lay(inner.map(p=>mix(centre,p,(i+.001)/(n-1+.001))),lerp(.0035,0,(i/(n-1))**2)-.0025)),{caps:false}).facing(facing)),'glass');
    // Dark housing. Its rim is the black border of the cover, 3 mm behind the glass, and runs through the foot of the gasket.
    const house=stack([[.0062,-.0050],[.0096,-.0072],[.0165,-.0090],[.0175,-.0110],[.0190,-.045],[.026,-.090]]);
    house.add(loft(range(pick(5,3,2),(i,n)=>lay(S.inset(edge,.026).map((p,j)=>mix(p,centre,i/(n-1)*.998)),-.090-.004*Math.min(1,i))),{caps:false}).facing(facing));
    add('HEADLAMP_HOUSING',pair(house),'black');

    // Two projector modules one above the other, like steps under the sloping cover. All outlines lean like the blades.
    const steps=[[.470,.6150,-1.991,.168],[.524,.6570,-1.899,.146]], h=.043, yaw=16*S.RAD;
    const slanted=(a,b,r,u0=0)=>S.rounded([[u0-a/2+.35*b/2,-b/2,r],[u0+a/2+.35*b/2,-b/2,r],[u0+a/2-.35*b/2,b/2,r],[u0-a/2-.35*b/2,b/2,r]],pick(3,2,1));
    const cases=[], bowls=[], trims=[], glasses=[], ribs=[], stays=[];
    for (const [x,y,z,w] of steps) { // the upper one is shorter, because the cover narrows to the top
      const o=[x,y,z], place=S.frame(o,[Math.cos(yaw),0,Math.sin(yaw)],[0,1,0],[Math.sin(yaw),0,-Math.cos(yaw)]);
      const out3=slanted(w,h,.006), row=(k,d,path=out3)=>S.inset(S.ccw(path),k).map(([u,v])=>place([u,v,d])), look=[Math.sin(yaw),.1,-Math.cos(yaw)];
      const hull=loft([row(0,-.060),row(0,-.0025),row(.0008,-.0006),row(.0025,0),row(.0050,0),row(.0056,-.0014)],{caps:false});
      cases.push(hull.facing(p=>S.sub(p,place([0,0,-.03]))));
      bowls.push(loft([row(.0056,-.0014),row(.0100,-.0150)],{caps:[false,true]}).facing(look));
      if (!far) trims.push(S.tube(row(.0037,.0003),.0009,{seg:pick(5,3,3),closed:true}));
      // Three lens blocks per module.
      for (const k of [-1,0,1]) {
        const cell=slanted((w-.030)/3-.003,h-.0215,.0035,k*(w-.030)/3), hump=pick([[0,-.0152],[0,-.0100],[.0012,-.0078],[.0035,-.0060],[.0070,-.0050]],[[0,-.0152],[0,-.0090],[.0040,-.0055]],[[0,-.0152],[.0010,-.0060]]);
        glasses.push(loft(hump.map(([i,d])=>row(i,d,cell)),{caps:[false,true]}).facing(look));
      }
      if (near) for (let i=0;i<11;i++) ribs.push(S.box(.0016,.0062,.046,{place:([u,v,d])=>place([u+(i-5)*w/14-.35*h/2,v+h/2+.0028,d-.030])}));
      stays.push(S.box(.012,.016,.040,{place:([u,v,d])=>place([u+.045,v-h/2-.006,d-.036])}));
    }
    const pairOf=list=>pair(new Shape().add(list));
    add('PROJECTOR_CASES',pairOf(cases),'black',null,{crease:40});
    add('PROJECTOR_BOWLS',pairOf(bowls),'chrome',null,{crease:20});
    add('PROJECTOR_LENSES',pairOf(glasses),'lens',null,{lamp:'head',crease:50});
    if (!far) add('PROJECTOR_TRIMS',pairOf(trims),'copper');
    extra('PROJECTOR_FINS',pairOf(ribs),'alloy');
    extra('PROJECTOR_STAYS',pairOf(stays),'iron');

    // A round projector stands beside the lower module: a ball of glass in a chrome cup, a copper ring, and the
    // rings of its cooler behind. It stays clear of the sloping cover.
    {
      const [x,y,r,turned]=[.6310,.6165,.0225,24*S.RAD], z=Math.max(...range(12,i=>{ const a=i*Math.PI/6, u=r*Math.cos(a), v=r*Math.sin(a); return onSkin(x+u*Math.cos(turned),y+v)[2]-u*Math.sin(turned); }))+.0105;
      const place=S.frame([x,y,z],[Math.cos(turned),0,Math.sin(turned)],[0,1,0],[Math.sin(turned),0,-Math.cos(turned)]), n=pick(20,12,7), ring=rows=>spin(rows,n,place);
      add('EYE_BARRELS',pair(ring(pick([[-.050,.0205],[-.0045,.0205],[-.0020,.0225],[.0008,.0225],[.0016,.0216],[.0016,.0200],[-.0010,.0190]],[[-.050,.0205],[0,.0225],[.0016,.0205],[-.0010,.0190]],[[-.030,.0215],[.0010,.0215],[-.0010,.0190]]))),'glossBlack',null,{crease:40});
      add('EYE_CUPS',pair(ring([[-.0010,.0190],[-.0120,.0158]])),'chrome');
      add('EYE_LENSES',pair(ring(pick([[-.0125,.0158],[-.0090,.0153],[-.0050,.0130],[-.0020,.0092],[-.0004,.0045],[0,.0001]],[[-.0125,.0158],[-.0060,.0140],[-.0010,.0070],[0,.0001]],[[-.0120,.0158],[-.0020,.0090],[0,.0001]]))),'lens',null,{lamp:'head',crease:60});
      if (!far) add('EYE_RINGS',pair(S.tube(S.circle(.0211,n).map(([u,v])=>place([u,v,.0018])),.0013,{seg:pick(5,3),closed:true})),'copper');
      if (near) add('EYE_COOLERS',pair(ring([.013,.021,.029].flatMap(d=>[[-d-.003,.0205],[-d-.003,.0262],[-d,.0262],[-d,.0205]]))),'alloy',null,{crease:30});
    }
    if (near) {
      // A bright line follows the upper edge of the housing. On the black border at the foot stands a printed scale.
      const brow=S.inset(edge,.0188), first=brow.findIndex((p,i)=>p[1]>.660&&brow.at(i-1)[1]<=.660&&p[0]>.6), upper=range(brow.length,i=>brow[(first+i)%brow.length]), end=upper.findIndex(p=>p[1]<.618);
      add('HEAD_HALO',pair(S.tube(lay(upper.slice(0,end),-.0112).filter((_,i)=>i%2===0),.0011,{seg:4})),'polish');
      const ticks=new Shape(), foot=x=>.5645+.0088+.0020*Math.max(0,(x-.60)/.184);
      for (let i=0;i<33;i++) { const x=.432+.0084*i, y=foot(x), t=i%5?.0030:.0056; ticks.add(new Shape().quad(...lay([[x-.0008,y],[x+.0008,y],[x+.0008+t*.35,y+t],[x-.0008+t*.35,y+t]],-.0056))); }
      add('HEAD_SCALE',pair(ticks.facing(facing)),'cream');
    }

    // The light line runs along the lower edge and turns up steeply at the outer end.
    const way=S.rounded([[.392,.5905,0],[.440,.5870,.03],[.600,.5865,.05],[.752,.5880,.008],[.737,.6180,.02],[.708,.6490,0]],pick(5,3,1));
    const on=finer(way,pick(.018,.04,.08),false), spine=lay(on,-.0135);
    add('LIGHT_LINE',pair(S.tube(spine,.0036,{seg:pick(8,5,4),up:lookOut,flat:[1.15,.75]})),'lens',null,{lamp:'side',crease:80});
    add('LINE_CARRIER',pair(S.tube(lay(on,-.0190),.0072,{seg:pick(6,4,4),up:lookOut,flat:[1.1,.45]})),'iron');
    // Beside the projector three thin blades stand in the dark, their front edges follow the cover.
    const vane=x0=>{
      const lean=range(pick(7,4,2),(i,n)=>{ const y=lerp(.592,.690-.22*Math.max(0,x0-.64),i/(n-1)); return [x0-.38*(y-.592),y]; });
      const [a,b]=[lay(lean,-.0165),lay(lean,-.062)];
      return loft(a.map((p,i)=>[p,[p[0]+.0018,p[1],p[2]-.0014],[p[0]+.0036,p[1],p[2]],[b[i][0]+.0036,b[i][1],b[i][2]],b[i]]));
    };
    add('LAMP_VANES',pair(new Shape().add([.687,.705,.723].map(vane))),'vent',null,{crease:40});
  }

  // ---- what one sees through the gaps of the bonnet: the straight six with its coils, the air pipe, a brace and a can for the oil mist ---
  function engineBay(pick,on,rim,half) {
    const near=pick(1,0), down=(x,z,d)=>on([x,z],-d);
    if (near) {
      // The mesh lies evenly to both sides of the middle. Its wires end behind the wall of the well.
      const edge=S.ccw(rim), nearest=p=>edge.reduce((best,a,i)=>{ const b=edge[(i+1)%edge.length], u=b[0]-a[0], v=b[1]-a[1], t=clamp(((p[0]-a[0])*u+(p[1]-a[1])*v)/(u*u+v*v||1),0,1), q=[a[0]+u*t,a[1]+v*t], l=Math.hypot(p[0]-q[0],p[1]-q[1]); return l<best[0]?[l,q]:best; },[9])[1];
      add('HOOD_MESH',honeycomb(c=>away(c,edge)<.009,[-.360,.360,-1.67,-1.175],.0300,.0028,(x,z,d)=>down(...(away([x,z],edge)>0?nearest([x,z]):[x,z]),.044-d),[0,1,0]),'lead',null,{crease:120});
    }
    // The cam cover: a round back with ribs across it.
    const zs=pick(range(9,i=>lerp(-1.60,-1.215,i/8)),[-1.60,-1.215]), cover=(z,k,h)=>[[-.066,.112],[-.066,.086-h],[-.050,.072-h],[-.022,.068-h],[.082,.068-h],[.110,.072-h],[.126,.086-h],[.126,.112]].map(([x,d])=>down(.03+(x-.03)*k,z,d));
    add('CAM_COVER',loft(zs.map(z=>cover(z,1,0))),'teal',null,{crease:36});
    if (near) {
      add('CAM_RIBS',new Shape().add(zs.slice(1,-1).map(z=>loft([z-.0028,z+.0028].map(q=>cover(q,1.03,.0042))))),'teal',null,{crease:30});
      const coils=new Shape(), plugs=new Shape(), bolts=new Shape();
      for (let i=0;i<6;i++) {
        const z=-1.576+i*.0665, p=S.frame(down(.030,z,.0640),[1,0,0],[0,.15,1].map((v,_,a)=>v/Math.hypot(...a)),[0,1,-.15].map((v,_,a)=>v/Math.hypot(...a)));
        coils.add(S.box(.052,.026,.014,{bevel:.002,place:([u,v,w])=>p([u,v,w+.006])})); plugs.add(S.box(.012,.016,.009,{place:([u,v,w])=>p([u+.031,v,w+.006])}));
        bolts.add(spin([[.0128,.0045],[.0160,.0042],[.0160,.0001]],6,q=>p([q[0]-.017,q[1],q[2]])));
      }
      add('COIL_PACKS',coils,'glossBlack'); add('COIL_PLUGS',plugs,'copper'); add('COIL_BOLTS',bolts,'steel');
      add('COIL_LOOM',S.tube(range(12,i=>down(.074+.002*(i%2),lerp(-1.60,-1.20,i/11),.056)),.0042,{seg:6}),'yellowWire');
      // The can on the left side with its two braided hoses.
      const c=down(.262,-1.318,.150), up=q=>[c[0]+q[1],c[1]+q[0],c[2]-q[2]], can=(rows,k=14)=>S.lathe(rows,k,{place:up});
      add('MIST_CAN',can([[0,.036],[.070,.036],[.074,.033],[.074,.020]]),'alu',null,{crease:36}); add('MIST_CAP',can([[.074,.020],[.086,.020],[.089,.017],[.089,.0001]],8),'copper',null,{crease:30});
      add('MIST_HOSES',[-1,1].map(k=>S.tube(curve([up([.060,-.034,.012*k]),up([.064,-.052,.014*k]),up([.056,-.082,.030*k]),up([.030,-.112,.034*k])],3),.0062,{seg:6})),'steel');
    }
    const pipe=curve([down(-.330,-1.190,.150),down(-.215,-1.245,.092),down(-.145,-1.340,.082),down(-.125,-1.480,.086),down(-.100,-1.590,.108),down(-.060,-1.680,.150)],pick(4,2));
    add('HOOD_PIPE',S.tube(pipe,.0275,{seg:pick(12,6)}),'copper');
    // Across the back a brace ties the towers together.
    add('BAY_BRACE',S.tube([-.345,.345].map(x=>down(x,-1.262,.061)),.0105,{seg:pick(10,5)}),'polish');
    if (!near) return;
    const a=8, part=pipe.slice(a,a+4);
    add('PIPE_SLEEVE',S.tube(part,.0305,{seg:12}),'navy');
    add('PIPE_CLAMPS',[[part[0],mix(part[0],part[1],.32)],[mix(part[2],part[3],.62),mix(part[2],part[3],.94)]].map(p=>S.tube(p,.0325,{seg:12})),'steel');
  }

  // ---- heat extractor and pins of the bonnet ----------------------------------------------------------------------
  function bonnet(pick,extra) {
    const o=S.ccw(finer(vent,pick(.03,.06,.12),true)), on=(p,h)=>[p[0],hood(p[1],p[0])+h,p[1]];
    // Outward direction of the bonnet. climb: how much something on it rises to the rear on top of that.
    const upOn=([x,z],climb=0,h=.01)=>S.unit([(hood(z,x-h)-hood(z,x+h))/(2*h),1,(hood(z-h,x)-hood(z+h,x))/(2*h)-climb]);
    // The frame lies on the bonnet. Ahead of the opening it rises to a kick that pulls the hot air out.
    const kick=([,z])=>.0085*smooth(-1.625,-1.647,z);
    const ringAt=(k,h,own)=>S.inset(o,k).map((p,i)=>on(p,h+(own?kick(o[i]):0)));
    const rows=pick([[-.0265,-.0005],[-.0262,.0024],[-.0245,.0034],[-.012,.0036],[.0012,.0036,1],[.0030,.0024,1],[.0032,-.004,1],[.0032,-.062]],[[-.0265,-.0005],[-.0250,.0034],[-.012,.0036],[.0015,.0036,1],[.0032,.001,1],[.0032,-.062]],[[-.0265,-.001],[-.0250,.0045],[.0015,.0045,1],[.0032,-.062]]);
    const frame=loft(rows.slice(0,-1).map(([k,h,own])=>ringAt(k,h,own)),{caps:false}).facing([0,1,0]);
    add('HOOD_FRAME',frame,CARBON,null,{crease:40});
    const mid=[0,.80,-1.40];
    const DEEP=pick(-.150,-.150,-.075);
    add('HOOD_WELL',loft([ringAt(...rows.at(-2)),ringAt(.0032,DEEP)],{caps:false}).facing(p=>S.sub(mid,p)),'black');
    const sole=ringAt(.0032,DEEP), floor=new Shape();
    for (const [a,b,c] of S.triangles(sole.map(p=>[p[0],p[2]]))) floor.tri(sole[a],sole[b],sole[c]);
    add('HOOD_FLOOR',floor.facing([0,1,0]),'dark');
    // Five louvres with open gaps between them. The air leaves to the rear, so each one lies low in front and ends level with the bonnet.
    const half=z=>{ let a=0,b=.4; for(let i=0;i<20;i++) { const m=(a+b)/2; if(away([m,z],o)<0) a=m; else b=m; } return a-.0045; };
    const blade=[[0,-.030],[.014,-.0195],[.028,-.0100],[.040,-.0030],[.050,.0016],[.058,.0044]], LONG=.058, n=pick(9,5,2);
    const slats=[], studs=[], tips=[];
    for (let i=0;i<5;i++) {
      const z=-1.648+i*.0905, shown=pick(blade,blade.filter((_,k)=>k%2===0||k===5),[blade[0],blade[5]]);
      const row=k=>{ const top=shown.map(([d,h])=>{ const q=[k*half(clamp(z+d,-1.648,-1.198)),z+d]; return on(q,h); }); return [...top,...top.slice().reverse().map(([x,y,w])=>[x,y-.0026,w+.0010])]; };
      const lip=pick([-.0016,.0004,.0014],[-.0014,.0012],[-.0014,.0012]);
      tips.push(loft(range(n,j=>{ const k=lerp(-1,1,j/(n-1)), q=on([k*half(clamp(z+LONG,-1.648,-1.198)),z+LONG],.0044); return [[0,.0010],[.0024,.0006],[.0026,-.0030],[0,-.0034]].map(([a,h])=>[q[0],q[1]+h,q[2]+a]); })));
      slats.push(loft(range(n,j=>row(lerp(-1,1,j/(n-1))))));
      for (const k of [-1,1]) { const q=[k*(half(z+.050)-.013),z+.0475]; studs.push(bolt(seat(on(q,.0010),upOn(q,.40),[0,0,1]),.0026)); }
    }
    add('HOOD_LOUVRES',slats,CARBON,null,{crease:35});
    add('LOUVRE_TIPS',tips,'copper',null,{crease:35});
    // Below them one looks into the engine bay. A copper pipe brings the air round the right side of the engine.
    if (!pick(0,0,1)) engineBay(pick,on,o,z=>half(z)+.003);
    // Bolts of the frame, spread evenly along the middle of its flat outer strip. Further in the kick begins.
    const middle=S.inset(o,-.0182), l=lengthOf([...middle,middle[0]]);
    const spots=range(20,i=>{ const d=l.at(-1)*(i+.5)/20, k=l.findIndex(v=>v>=d); return mix(middle[k-1],middle[k%middle.length],(d-l[k-1])/(l[k]-l[k-1])); });
    extra('HOOD_BOLTS',[...spots.map(p=>bolt(seat(on(p,.0036),upOn(p),[0,0,1]),.0032)),...studs],'steel');

    // Flush quick-release pins: a blade-shaped plate with a lever and a copper button.
    const plates=[], levers=[], buttons=[], screws=[];
    for (const [x,z,turnBy] of [[.305,-1.930,-14],[.600,-1.020,-4]]) {
      const n=upOn([x,z]), t=turnBy*S.RAD;
      const base=seat([x,hood(z,x),z],n,[Math.sin(t),0,-Math.cos(t)]), lay=(path,h,opt={})=>S.plate(path,h+.003,{...opt,place:([u,v,d])=>base([u,v,d-.003])});
      const blade=S.rounded([[-.015,-.046,.006],[.011,-.046,.006],[.016,.030,.006],[.003,.050,.006],[-.012,.036,.006]],pick(4,2,1));
      plates.push(lay(blade,.0018,{bevel:.0010}));
      levers.push(lay(S.rounded([[-.0085,-.022,.003],[.0065,-.022,.003],[.0100,.026,.003],[.0025,.039,.003],[-.0070,.030,.003]],pick(3,2,1)),.0034,{bevel:.0008}));
      buttons.push(S.lathe([[.0015,.0056],[.0036,.0056],[.0044,.0046],[.0044,.0001]],pick(14,8,6),{place:([w,u,v])=>base([u-.0015,v-.034,w])}));
      for (const [u,v] of [[-.0100,-.0225],[.0085,-.0225],[.0092,.0350]]) screws.push(bolt(q=>base([q[0]+u+(v>0?.0015:0),q[1]+v,q[2]+.0018]),.0014));
    }
    add('HOOD_PINS',pair(new Shape().add(plates)),'glossBlack',null,{crease:40});
    add('PIN_LEVERS',pair(new Shape().add(levers)),'alloy',null,{crease:40});
    add('PIN_BUTTONS',pair(new Shape().add(buttons)),'copper',null,{crease:40});
    extra('PIN_SCREWS',pair(new Shape().add(screws)),'steel');
  }

  return frontEnd;
};
Object.assign(module.exports,{ skin, pierce, shaded, mirrored, artwork, coat, away, finer, seat, stay, ringLatch, honeycomb });
