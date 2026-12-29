// Rear end of "Static": tail skin with the plate recess, the jaw of the bumper under a stepped line,
// diffuser with the exhaust slot, lamp band, ducktail with its blade and the two corner fins.
// The tail is one skin. A point on it is given by s, metres along the plan line from the middle to
// the wheel arch, and v, the height. The side panels of shell.js end where it starts.
// The shape that repeats everywhere is a row of short bars with gaps, a broken signal.
'use strict';
const S = require('../../delorean/textures/shapes');
const { Shape, curve, range, sheet, mix, lerp, smooth, clamp, loft, plate } = S;
const { sideUV, decal, inside:cellOf } = require('../paint');
const { fuller, greenhouse } = require('../cabin');
const { skin, pierce, shaded, read, fair, inside, away, soft, onto, stay, strap } = require('./front');

const GRAPHITE='lead';
const mint=()=>sideUV([1,.54,-.75]); // the pulse line of the side artwork is plain mint here, so the accents have the same lacquer
const pink=p=>cellOf(false,'pink',.5+p[0]*.2,.5+p[1]*.2); // the fabric of the straps

// ---- lines and openings in the flat -------------------------------------------------------------------
const across=(a,b,n)=>range(n,i=>lerp(a,b,i/n));
// Cuts the long pieces of a line, so that no triangle has to reach far along an edge.
const along=(path,step,closed)=>path.flatMap((p,i)=>{
  const q=path[i+1]||(closed&&path[0]);
  return q ? across(0,1,Math.max(1,Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/step))).map(t=>mix(p,q,t)) : [p];
});
const apart=(p,line,closed)=>{ // distance to a line
  let best=Infinity;
  for(let i=closed?0:1,n=line.length;i<n;i++) {
    const a=line[(i+n-1)%n], b=line[i], x=b[0]-a[0], y=b[1]-a[1], t=clamp(((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1),0,1);
    best=Math.min(best,(p[0]-a[0]-t*x)**2+(p[1]-a[1]-t*y)**2);
  }
  return Math.sqrt(best);
};
const beside=(line,d,closed)=>line.map((p,i)=>{ // the line moved to its left side by d
  const n=line.length, a=closed?line[(i+n-1)%n]:line[Math.max(0,i-1)], b=closed?line[(i+1)%n]:line[Math.min(n-1,i+1)], l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
  return [p[0]-(b[1]-a[1])/l*d,p[1]+(b[0]-a[0])/l*d];
});
// How far a rounded edge lies under the skin, d metres from the opening. Beyond the edge it goes on
// steeply, so that the light at the edge itself comes out right.
const drop=(d,r)=>d<0 ? r-d*5 : soft(d,r);
const grid=(rows,way)=>loft(rows,{closed:false}).facing(way); // an open net, seen from the side `way`
// A skin with openings. Every edge gets its own rows of points beside it, the rest is a wide net.
function panel({rim,holes=[],edges=[],net,step,lift}) {
  const ok=p=>inside(p,rim)&&holes.every(h=>!inside(p,h)), spots=[], box=[0,1].map(k=>[Math.min(...rim.map(p=>p[k])),Math.max(...rim.map(p=>p[k]))]);
  const gap=Math.max(.35*Math.min(...net),.6*step), wide=e=>Math.max(0,...e.rows);
  for(const e of edges) for(const d of e.rows) for(const k of d?[-1,1]:[1]) for(const p of beside(e.line,k*d,e.closed)) {
    if(ok(p)&&apart(p,e.line,e.closed)>.93*d&&apart(p,rim,true)>.6*d&&edges.every(o=>o===e||apart(p,o.line,o.closed)>=d*.999)) spots.push(p); // a point belongs to the edge that is nearest
  }
  const n=box.map(([a,b],k)=>Math.max(2,Math.round((b-a)/net[k])));
  for(let i=1;i<n[0];i++) for(let j=1;j<n[1];j++) {
    const p=[lerp(...box[0],i/n[0]),lerp(...box[1],j/n[1])];
    if(ok(p)&&apart(p,rim,true)>gap&&edges.every(o=>apart(p,o.line,o.closed)>wide(o)+gap)) spots.push(p);
  }
  return skin({rim,holes:holes.map(path=>({path})),spots,lift,gap:1e-4});
}
// The middle line of a half skin from a down to b, with the same rows of points at its rounded ends.
const middle=(a,b,step,from=[],to=[])=>{ const list=[...from.map(d=>a-d),...to.map(d=>b+d).reverse()], x=[a,...list,b]; return x.slice(1).flatMap((v,i)=>across(x[i],v,Math.max(1,Math.round((x[i]-v)/step)))).slice(1).map(v=>[0,v]); };
// One outline out of a rim and its holes: every hole hangs on the rest by a cut that is run through twice.
function joined(rim,holes) {
  let o=rim; const rest=holes.map(h=>h.slice().reverse());
  while(rest.length) {
    let best=[Infinity]; // the shortest cut, from a point that has none yet
    o.forEach((p,i)=>{ if(o.indexOf(p)===o.lastIndexOf(p)) rest.forEach((h,k)=>h.forEach((q,j)=>{ const d=Math.hypot(q[0]-p[0],q[1]-p[1]); if(d<best[0]) best=[d,i,k,j]; })); });
    const [,i,k,j]=best, [h]=rest.splice(k,1);
    o=[...o.slice(0,i+1),...h.slice(j),...h.slice(0,j+1),...o.slice(i)];
  }
  return o;
}
// Cuts every triangle along the line where f is 0. The new points lie on its edges, so the skin keeps its shape.
function split(shape,f) {
  const s=new Shape();
  for(const t of shape.t) {
    const v=t.slice(0,3).map(p=>{ const d=f(p); return Math.abs(d)<1e-4?0:d; });
    if(v.every(d=>d>=0)||v.every(d=>d<=0)) { s.tri(...t); continue; }
    const i=[0,1,2].find(k=>v[k]*v[(k+1)%3]<=0&&v[k]*v[(k+2)%3]<=0&&v[k]!==0), [a,b,c]=[0,1,2].map(k=>(i+k)%3); // the corner that is alone on its side
    const on=k=>mix(t[a],t[k],v[a]/(v[a]-v[k])), p=on(b), q=on(c);
    s.tri(t[a],p,q); s.tri(p,t[b],t[c]); s.tri(p,t[c],q);
  }
  return s;
}
// A flat board with openings: both faces and every edge. With b all edges are broken a little.
function board(rim,holes,thick,place,b=0) {
  rim=S.ccw(rim); holes=holes.map(h=>S.ccw(h));
  const n=S.sub(place([0,0,1]),place([0,0,0])), slim=(p,i)=>b?S.inset(p,i?-b:b):p;
  const face=w=>{ const o=joined(slim(rim,0),holes.map(h=>slim(h,1))), s=new Shape(); for(const t of S.triangles(o)) s.tri(...t.map(i=>place([o[i][0],o[i][1],w]))); return s.facing(w?n:S.mul(n,-1)); };
  const walls=[rim,...holes].map((p,i)=>{ const s=loft((b?[[slim(p,i),0],[p,b],[p,thick-b],[slim(p,i),thick]]:[[p,0],[p,thick]]).map(([q,w])=>q.map(a=>place([...a,w]))),{caps:false}); return i?s.flip():s; });
  return new Shape().add([face(0),face(thick),...walls]);
}
// Six-sided bolt on a washer. It stands on o and points along n.
function bolt(o,n,r=.0042) {
  const N=S.unit(n), U=S.unit(S.cross(Math.abs(N[1])<.9?[0,1,0]:[1,0,0],N)), V=S.cross(N,U), at=([x,y,z])=>o.map((v,i)=>v+N[i]*x+U[i]*y+V[i]*z);
  return new Shape().add([S.lathe([[-.001,r*1.6],[.0010,r*1.4],[.0010,r*.9]],r<.0028?6:8,{place:at}),S.lathe([[.0008,r],[r*.9,r*.93],[r*.9,.0001]],6,{place:at})]);
}

module.exports = shape => {
  const { tail, add, pair, line } = shape;
  const wide = fuller(shape), G = greenhouse(shape);
  const wheel = { z:1.255, y:.315, long:.388, high:.366 }; // the opening as in shell.js

  // ---- the panels in front of the tail, as shell.js builds them ----------------------------------------
  const archZ = y => wheel.z+wheel.long*Math.sqrt(Math.max(0,1-(Math.max(0,y-wheel.y)/wheel.high)**2));
  const flare = (z,y) => y<.3 ? 0 : .008*smooth(1.24,1,Math.hypot((z-wheel.z)/wheel.long,(Math.max(y,wheel.y)-wheel.y)/wheel.high))**2;
  const panelX = (z,y) => {
    if(y<=wide.at(z)[2]) return wide.flank(z,y)+flare(z,y);
    const arc=wide.shoulder(z), k=arc.findIndex(p=>p[1]>=y), i=k<0 ? arc.length-1 : Math.max(1,k), a=arc[i-1], b=arc[i];
    return lerp(a[0],b[0],clamp((y-a[1])/(b[1]-a[1]),0,1));
  };
  // The arch hangs straight down behind the wheel, as `upright` in shell.js has it. The corner meets it there.
  const sideX = (z,y) => {
    if(y>=.52) return panelX(z,y);
    const x=wide.flank(z,.46)-.02*(.46-Math.min(y,.46));
    return y>.32 ? lerp(x,panelX(z,y),smooth(.32,.52,y)) : x;
  };
  // Height of the shoulder, the pillar foot or the boot at any place. Further out than the shoulder it is the flank:
  // the ends of the lip hang down there.
  const deckY = (x,z) => {
    z=Math.min(z,tail);
    if(x<=G.belt(z)[0]) return G.skin(z,x).p[1];
    const arc=wide.shoulder(z);
    if(x>arc[0][0]) { let a=.70, b=arc[0][1]; for(let k=0;k<24;k++) { const m=(a+b)/2; if(panelX(z,m)>x) a=m; else b=m; } return b; }
    const i=clamp(arc.findIndex(p=>p[0]<=x),1,arc.length-1), a=arc[i-1], b=arc[i];
    return lerp(a[1],b[1],clamp((x-a[0])/(b[0]-a[0]),0,1));
  };

  // ---- plan of the tail: x and z of its widest line, then x and z of its upper edge under the lamps -------
  const TIP=1.7325; // front corner of the lamps, the seam to the side panel stands there
  // The lamp ends .778 from the middle. Where the side panel is wider than that, the end moves out with it.
  const spare=panelX(TIP,.781)-.778, give=z=>spare*smooth(1.93,TIP,z)**1.5;
  const rough=[];
  curve([[-.2,2.118,-.199,2.056],[0,2.121,0,2.06],[.2,2.118,.199,2.056],[.39,2.102,.383,2.036],[.47,2.093,.458,2.02],[.55,2.078,.532,1.999],[.65,2.050,.62,1.963],
    [.715,2.024,.675,1.93],[.765,1.985,.715,1.893],[.80,1.94,.740,1.858],[.828,1.885,.757,1.824],[.847,1.82,.768,1.789],[.858,1.765,.776,1.754],
    [.863,1.70,.778,1.70],[.863,1.60,.778,1.60],[.86,1.50,.77,1.50],[.855,1.40,.76,1.40]],14).slice(14)
    .forEach((p,i)=>rough.push([i?rough[i-1][0]+Math.hypot(p[0]-rough[i-1][1],p[1]-rough[i-1][2]):0,p[0],p[1],p[2]+give(p[3]),p[3],p[2]]));
  const { rows:plan, at:planAt } = fair(rough,[1,3,5]);
  const find = (k,v) => { // s where column k of the plan has the value v
    const up=plan.at(-1)[k]>plan[0][k], n=plan.findIndex(p=>up?p[k]>=v:p[k]<=v), i=n<0 ? plan.length-1 : Math.max(1,n), a=plan[i-1], b=plan[i];
    return lerp(a[0],b[0],clamp((v-a[k])/(b[k]-a[k]),0,1));
  };
  const sOfX = x => find(1,x), sOfZ = z => find(2,z), sTip = sOfZ(TIP);
  const outward = s => {
    if(s<1e-6) return [0,1];
    const a=planAt(Math.max(0,s-.012)), b=planAt(s+.012), l=Math.hypot(b[1]-a[1],b[2]-a[2]);
    return [-(b[2]-a[2])/l,(b[1]-a[1])/l];
  };
  const edgeY = s => lerp(.789,.781,smooth(.5,.8,planAt(s)[3]));

  // ---- the two lines that divide the tail ------------------------------------------------------------------
  const archS=v=>sOfZ(archZ(v)), endS=line=>{ let s=archS(line); for(let i=0;i<6;i++) s=archS(line); return s; };
  // STEP is a pulse: high in the middle under the plate, one step down to the corners. The jaw of the bumper
  // begins under it. HEM is the lower edge, the room under its high middle part belongs to the diffuser.
  const STEP=S.rounded([[0,.578],[sOfX(.350),.578,.022],[sOfX(.408),.480,.022],[sOfZ(1.90),.476,.05],[endS(.468),.468]],6);
  const HEM=S.rounded([[0,.374],[sOfX(.506),.374,.010],[sOfX(.534),.212,.018],[sOfX(.70),.199,.04],[sOfZ(1.86),.180,.05],[sOfZ(1.643),.158]],6);
  const JAW=beside(STEP,-.0032).map((p,i,list)=>i===0?[0,p[1]]:i===list.length-1?[endS(p[1]),p[1]]:p);
  const yOn=(line,s)=>read(line,s)[1];
  const PLATE=[[0,.606],[sOfX(.236),.606,.016],[sOfX(.262),.640,.022],[sOfX(.262),.734,.018],[sOfX(.246),.754,.014],[0,.754]]; // half of the opening round the plate
  const MOUTH=[[0,.390],[sOfX(.296),.390,.012],[sOfX(.330),.424,.012],[sOfX(.330),.472,.012],[sOfX(.306),.496,.012],[0,.496]]; // and of the grille
  // Slots behind the wheel. They lie in the gaps between the printed bars of the side artwork.
  const SLOTS=[[.3275,1.772,1.948],[.3615,1.812,1.905],[.3955,1.746,1.860],[.4295,1.790,1.925]];
  const slotPath=([y,a,b],n)=>S.ccw(S.rounded([[sOfZ(b),y-.0055,.004],[sOfZ(a),y-.0055,.004],[sOfZ(a),y+.0055,.004],[sOfZ(b),y+.0055,.004]],n));

  // Three pressed bars on each corner above the step, the same broken rows in the metal itself. They have black floors.
  const GROOVES=[[.556,.500,.610],[.588,.440,.700],[.620,.560,.660]], groovePath=([y,a,b],n)=>S.ccw(S.rounded([[sOfX(a),y-.0070,.006],[sOfX(b),y-.0070,.006],[sOfX(b),y+.0070,.006],[sOfX(a),y+.0070,.006]],n)).map(p=>p.slice(0,2));
  function base(s,v) { // the round skin of the body
    const [,x,z,tx,tz]=planAt(s), corner=smooth(.25,.70,x), [a,b]=outward(s);
    // It is never quite upright over a longer piece, a flat upright wall would mirror the horizon as a wavy line.
    const f=clamp((v-.50)/(edgeY(s)-.50),0,1.2)**lerp(5,3.2,corner), low=lerp(.022,.010,corner)*clamp((.50-v)/.10,0,1.5)**1.6;
    const own=[x+(tx-x)*f-a*low,v,z+(tz-z)*f-b*low], k=smooth(1.86,1.75,z);
    return k ? mix(own,[sideX(z,v),v,z],k) : own;
  }
  const out=(s,v,d)=>{ // a point d metres outside of the round skin, also on the other side of the car
    if(s<0) return S.mirror(out(-s,v,d));
    const p=base(s,v), [a,b]=outward(s);
    return [p[0]+a*d,p[1],p[2]+b*d];
  };
  const proud=s=>lerp(.012,.006,smooth(1.86,1.66,planAt(s)[2])); // how far the jaw stands out
  // Depth of both skins against the round one. `cut` are the openings with the radius of their edges.
  const upperDepth=(cut,bars=[])=>(s,v)=>-.0095*bars.reduce((m,p)=>{ const d=away([s,v],p); return Math.max(m,smooth(.0014,-.0036,d)); },0)-drop((v<yOn(STEP,s)?-1:1)*apart([s,v],STEP),.004)-(cut?drop((inside([s,v],cut)?-1:1)*apart([s,v],cut),.005):0);
  const jawDepth=(cut,slots=[])=>(s,v)=>{
    const d=(v>yOn(JAW,s)?-1:1)*apart([s,v],JAW), e=(v<yOn(HEM,s)?-1:1)*apart([s,v],HEM), top=proud(s);
    const shelf=d<0 ? -.010+d*5 : d<.0025 ? lerp(-.010,top-.006,d/.0025) : top-soft(d-.0025,.006);
    return shelf+.007*smooth(.055,0,e)*smooth(1.70,1.80,planAt(s)[2])-drop(e,.004)-(cut?drop((inside([s,v],cut)?-1:1)*apart([s,v],cut),.006):0)-slots.reduce((m,p)=>Math.max(m,drop(away([s,v],p),.0025)),0);
  };
  const skinOf=depth=>{
    const at=([s,v])=>s<0 ? S.mirror(at([-s,v])) : out(s,v,depth(s,v));
    const normal=([s,v],h=.0006)=>S.unit(S.cross(S.sub(at([s+h,v]),at([s-h,v])),S.sub(at([s,v+h]),at([s,v-h]))));
    return { at, normal, lit:p=>[...at(p),...normal(p),...p], over:(s,v,d)=>{ const p=at([s,v]), n=normal([s,v]); return p.map((x,i)=>x+n[i]*d); } };
  };
  const plainDepth=jawDepth(), plainJaw=skinOf(plainDepth); // without openings, for everything that is laid on
  const hemZ=x=>plainJaw.at([sOfX(Math.abs(x)),.3775])[2]; // rear edge of the middle, the diffuser is measured from here

  // ---- the lamps lie between the tail and the lip: x under the lamp, then the point of the upper edge -------
  const lampRows=[[0,0,.941,2.060],[.15,.15,.9405,2.057],[.288,.288,.935,2.047],[.40,.40,.929,2.031],[.50,.507,.9215,2.008],[.57,.585,.911,1.979],
    [.62,.630,.900,1.953],[.662,.660,.888,1.927],[.694,.688,.872,1.886],[.720,.712,.857,1.845],[.745,.739,.837,1.798],[.762,.758,.818,1.765],[.771,.770,.801,1.744],[.7765,.7765,.788,1.7355]];
  // The crest of the ducktail above them, and where the skin of the shell ends, both for the same places.
  const ridgeRows=[[0,1.062,2.128],[.15,1.060,2.124],[.288,1.054,2.112],[.40,1.042,2.092],[.509,1.019,2.060],[.588,.987,2.021],
    [.636,.957,1.985],[.668,.931,1.947],[.698,.904,1.898],[.723,.883,1.850],[.751,.857,1.796],[.771,.833,1.758],[.782,.812,1.7385],[.785,.795,1.7335]];
  const joinRows=[[0,1.795],[.15,1.796],[.288,1.799],[.40,1.805],[.50,1.813],[.572,1.817],
    [.612,1.813],[.645,1.800],[.675,1.783],[.702,1.765],[.729,1.7465],[.751,1.7335],[.766,1.7255],[.775,1.7235]];
  for(const p of lampRows) p[1]+=give(p[3]);
  for(const p of ridgeRows) p[0]+=give(p[2]);
  for(const p of joinRows) p[0]+=give(p[1])*smooth(.50,.70,p[0]);
  const last=base(sTip,edgeY(sTip));
  const U=[], tops=[[-.15,-.15,.9405,2.058],...lampRows,[NaN,...last]];
  curve(tops.map(p=>p.slice(1)),6).slice(6).forEach((p,i)=>U.push([i?U[i-1][0]+Math.hypot(...S.sub(p,U[i-1].slice(1))):0,...p]));
  const uEnd=U.at(-1)[0], uAt=i=>U[Math.min(U.length-1,i*6)][0];
  const keyed = (rows,end) => { const list=curve([rows[1].map((v,i)=>i?v:-v),...rows,end],6).slice(6); return u=>read(list.map((p,i)=>[U[i][0],...p]),u).slice(1); };
  const upperAt = u => read(U,u).slice(1);
  const underS = keyed(lampRows.map(p=>[find(5,p[0])]),[sTip]);
  const lowerAt = u => { const s=underS(u)[0]; return base(s,edgeY(s)); };
  const ridgeAt = keyed(ridgeRows,last), joinAt = keyed(joinRows,[last[0],last[2]]);
  // Lamp and lip meet along one line, so both use the same places.
  // Close to the tip the lines bend much, so the places lie closer there.
  const places=pick=>[...across(0,uAt(4),pick(8,5,3)),...across(uAt(4),uEnd-.07,pick(19,10,5)),...across(uEnd-.07,uEnd,pick(8,5,4)),uEnd-.002];
  // A point of the lamp: u along it, w from the lower to the upper edge, d outwards.
  const face = (u,w,d=0) => {
    const h=.004, k=clamp(u,h,uEnd-h), a=mix(lowerAt(k-h),upperAt(k-h),.5), b=mix(lowerAt(k+h),upperAt(k+h),.5), l=Math.hypot(b[0]-a[0],b[2]-a[2]);
    const p=mix(lowerAt(u),upperAt(u),w), o=d+.005*4*w*(1-w)*smooth(uEnd,uEnd-.12,u);
    return u<1e-6 ? [0,p[1],p[2]+o] : [p[0]-(b[2]-a[2])/l*o,p[1],p[2]+(b[0]-a[0])/l*o];
  };
  const lampHeight = u => Math.hypot(...S.sub(upperAt(u),lowerAt(u)));
  const uOfX = x => read(U.map(p=>[p[1],p[0]]),x)[1];
  const crestTable=range(121,i=>[ridgeAt(uEnd*i/120)[0],uEnd*i/120]), uOfRidge = x => read(crestTable,x)[1];

  // ---- the lip of the boot lid and the skin beside it, from the shell over the ridge down to the lamps -------
  const lipAt = (u,t) => { // t 0 at the shell, 1 at the ridge, 2 at the lamp
    const [jx,jz]=joinAt(u), R=ridgeAt(u), Q=upperAt(u);
    if(t>2) { const s=underS(u)[0], [a,b]=outward(s); return [Q[0]-a*.012,Q[1]-.002,Q[2]-b*.012]; } // and one behind the lamps
    if(t<0&&u>uEnd-1e-6) return lipAt(u,0); // the tip is one point
    if(t<0) { // a short tongue under the shell, so that no gap shows between the two
      const p=lipAt(u,0), q=lipAt(u,.05), l=Math.hypot(...S.sub(q,p))||1, n=lipNormal(u,.01);
      return p.map((v,i)=>v-(q[i]-v)/l*.006-n[i]*.0022);
    }
    const flat=k=>{ // on the skin of the shell, bent up to the ridge at the end
      const x=lerp(jx,R[0],k), z=lerp(jz,R[2],k), side=smooth(.69,.80,u/uEnd);
      const y0=deckY(x,z), top=[x,y0+(R[1]-deckY(R[0],R[2]))*k*k,z];
      if(!side) return top;
      const yj=deckY(jx,jz), y=lerp(yj,R[1],k), at=[panelX(z,y)+(R[0]-panelX(R[2],R[1]))*k*k,y,z];
      return mix(top,at,side);
    };
    if(t<=1) return flat(t);
    const hollow=.020*4*(t-1)*(2-t)*smooth(uEnd,uEnd*.55,u); // the rear face is hollow, so the crest throws a shadow
    return mix(R,Q,t-1).map((v,i)=>i===2?v-hollow:v);
  };
  // The edge itself is round: the straight lines before and after it are joined by a curve.
  const lipSkin = (u,t) => {
    const r0=.22, r1=clamp(.011/(Math.hypot(...S.sub(ridgeAt(u),upperAt(u)))+1e-5),.05,.75);
    const a=1-r0*.35, b=1+r1;
    if(t<=a) return lipAt(u,t);
    if(t>=b) return lipAt(u,t);
    const k=(t-a)/(b-a), p=lipAt(u,a), q=lipAt(u,b), m=ridgeAt(u);
    return p.map((v,i)=>v*(1-k)**2+2*k*(1-k)*m[i]+q[i]*k*k);
  };

  const lipNormal = (u,t) => { // at the very tip lamp and crest meet, so the last piece keeps the light of the place before it
    // The skin before the crest is measured over a longer way, or every small unevenness would break up the light on it.
    const top=t<.9, h=top?.012:.004, e=top?.05:.01, k=Math.min(u,uEnd-.012), a=S.sub(lipSkin(k+h,t),lipSkin(Math.max(0,k-h),t)), b=S.sub(lipSkin(k,Math.min(top?.92:2,t+e)),lipSkin(k,Math.max(0,t-e))), n=S.unit(S.cross(b,a));
    return u<1e-6 ? S.unit([0,n[1],n[2]]) : n;
  };

  // ---- openings of the panels in front, for shell.js ------------------------------------------------------------
  const seam=curve([[1.40,.640],[1.50,.656],[1.60,.667],[1.69,.676],[1.715,.680],[1.7285,.689],[TIP,.703]],5);
  const cutLine=[...across(0,uEnd-.07,36),...across(uEnd-.07,uEnd,8),uEnd].map(u=>{ const [x,z]=joinAt(u); return [x,z]; });
  const sideCut=[...range(14,i=>{ const y=lerp(wheel.y,.6431,i/13); return [archZ(y)+.0005,y]; }),...seam.filter(p=>p[0]>archZ(.6431)+.004),[TIP,.7805],[2.4,.7805],[2.4,-.1],[archZ(0)+.0005,-.1]];
  const cutFront=shape.cut || (p=>p);
  const openings=[{path:[[-1,1.25],[1,1.25],[1,2.4],[-1,2.4]],flat:p=>[p[0],p[2]],near:p=>p[1]<.15&&p[2]>0},
    ...[-1,1].flatMap(k=>[
      {path:sideCut,flat:p=>[p[2],p[1]],near:p=>p[0]*k>.3&&p[2]>1.2},
      {path:S.ccw([...cutLine,[last[0]+.0008,TIP],[1.2,TIP],[1.2,2.4],[0,2.4]].map(([x,z])=>[k*x,z])),flat:p=>[p[0],p[2]],near:p=>p[2]>1.6&&p[1]>.5&&p[0]*k>-.2}])];
  shape.cut = piece => pierce(cutFront(piece),openings);

  function tailEnd(detail) {
    const level={near:0,mid:1,far:2}[detail], pick=(...v)=>v[level], near=!level;
    const back=p=>[p[0]*.8,.1,1];
    // Both skins carry s and v behind the normal. The side artwork ends where the skin is ART metres behind the origin, its
    // dark lower band goes on round the tail in plain colour. All triangles are cut along both limits, in every level.
    // Above CALM the lamps would leave no more than a sliver of the next row of bars, so that strip stays plain too.
    const ART=1.968, BAND=.2455, CALM=.7735, artS=range(34,i=>{ const v=.14+.02*i; let a=0, b=sOfZ(1.85); for(let k=0;k<24;k++) { const m=(a+b)/2; if(base(m,v)[2]>ART) a=m; else b=m; } return [v,b]; });
    const past=p=>p[6]-read(artS,p[7])[1], over=p=>p[7]-BAND, calm=p=>p[7]-CALM, amount=(three,f)=>three.reduce((s,p)=>s+f(p),0);
    const other=([x,y,z,a,b,c,...sv])=>[-x,y,z,-a,b,c,...sv];
    const paint=(name,half)=>{
      half=[past,over,calm].reduce((s,f)=>split(s,f),half);
      const twin=new Shape(); twin.t=half.t.map(([a,b,c])=>[other(a),other(c),other(b)]);
      add(name,new Shape(),'paint',null,shaded(new Shape().add([half,twin]),three=>amount(three,past)>0&&amount(three,calm)<0 ? three.map(sideUV) : three.map(()=>amount(three,over)<0 ? decal('apr',.03,.5) : [.5,.5])));
    };
    const step=pick(.022,.036,.11), fine=pick(4,3,1), body=()=>[.5,.5];
    const round=path=>S.rounded(path,fine), tidy=line=>along(near?line:line.filter((p,i)=>i%pick(1,3,6)===0||i===line.length-1),step);
    const topLine=tidy(STEP), jawLine=beside(topLine,-.0032).map((p,i,l)=>i===0?[0,p[1]]:i===l.length-1?[endS(p[1]),p[1]]:p), hem=tidy(HEM);
    const plateLine=along(round(PLATE),step), mouth=along(round(MOUTH),step), slots=near?SLOTS.map(p=>along(slotPath(p,4),step*.5,true)):[];
    const whole=line=>[...line,...line.slice().reverse().map(([s,v])=>[-s,v])]; // both halves of an opening as one closed line
    const archAt=[...range(14,i=>lerp(wheel.y,.6431,i/13))].filter((v,i)=>near||i%pick(1,2,4)===0||i===13), arch=(a,b,from=[],to=[])=>[...from.map(d=>a+d),...archAt.filter(v=>v>a+.012&&v<b-.012),...to.map(d=>b-d).reverse()].map(v=>[archS(v),v]);
    // A wall that goes in from an edge: [depth, up] for every row. The first row is the edge itself.
    const lining=(at,path,rows,closed)=>loft((closed?[...path,path[0]]:path).map(([s,v])=>{ const p=at([s,v]), [a,b]=outward(s); return [p,...rows.map(([d,y])=>[p[0]-a*d,p[1]+y,p[2]-b*d])]; }),{closed:false});

    // ---- upper skin, from the step to the lamps ---------------------------------------------------------------
    // From far away the edges are not rounded.
    const grooves=level<2?GROOVES.map(p=>along(groovePath(p,pick(7,2,1)),step*.5,true)):[], upper=skinOf(level>1?()=>0:upperDepth(whole(plateLine),grooves)), jaw=skinOf(level>1?proud:jawDepth(whole(mouth),slots)), sA=topLine.at(-1), seamRun=seam.filter(p=>p[0]>archZ(.6431)+.004&&p[0]<TIP-1e-4).filter((p,i)=>i%pick(1,2,4)===0);
    const lampEdge=[...across(sTip,0,pick(44,20,9)),0].map(s=>[s,edgeY(s)]);
    const net=pick([.055,.046],[.085,.065],[.15,.10]), rows={ step:pick([.0007,.0018,.004],[.004],[]), plate:pick([.0008,.0022,.005],[.0015,.005],[]), jaw:pick([.0012,.0025,.0033,.0050,.0085],[.0025,.0085],[.012]), hem:pick([.0007,.0018,.004,.016],[.004],[]), mouth:pick([.0009,.0026,.006],[.002,.006],[]) };
    const upperRim=[...topLine,...arch(sA[1],.6431+.013,rows.step),...seamRun.map(([z,v])=>[sOfZ(z),v]),[sTip,.703],[sTip,.742],...lampEdge,...middle(edgeY(0),.754,step,[],rows.plate),...plateLine.slice().reverse(),...middle(.606,topLine[0][1],step,rows.plate,rows.step)];
    const high=panel({rim:upperRim,net,step,lift:upper.lit,edges:[{line:topLine,rows:rows.step},{line:plateLine,rows:rows.plate},{line:lampEdge,rows:pick([.008],[],[])},...grooves.map(line=>({line,closed:true,rows:pick([.0008,.0016,.0036,.0090],[.0014,.0060],[])}))]}).facing(back);
    const tuck=grid(lampEdge.map(([s,v])=>[upper.at([s,v]),out(s,v+.002,-.012)].map(p=>[...p,...upper.normal([s,v-.002]),s,v])),back);
    // ---- jaw of the bumper, under the step --------------------------------------------------------------------------
    const jawRim=[...hem,...arch(.158,jawLine.at(-1)[1],rows.hem.slice(0,3),rows.jaw),...jawLine.slice().reverse(),...middle(jawLine[0][1],.496,step,rows.jaw,rows.mouth),...mouth.slice().reverse(),...middle(.390,.374,step,rows.mouth,rows.hem.slice(0,3))];
    const low=panel({rim:jawRim,holes:slots,step,net:pick([.050,.040],[.085,.055],[.15,.08]),lift:jaw.lit,edges:[{line:jawLine,rows:rows.jaw},{line:hem,rows:rows.hem},
      {line:mouth,rows:rows.mouth},...slots.map(line=>({line,closed:true,rows:[.0008,.0025,.0075]}))]}).facing(back);
    paint('TAIL',new Shape().add([high,tuck,low]));

    // Every free edge turns inwards, so the skins have a thickness from all sides.
    const rim=hem.filter((p,i)=>i%pick(1,1,2)===0||i===hem.length-1), archEdge=[hem.at(-1),...arch(.158,jawLine.at(-1)[1],rows.hem.slice(0,3),rows.jaw),jawLine.at(-1)];
    add('REAR_EDGES',pair(new Shape().add([
      lining(upper.at,topLine,[[.006,.0003],[.014,.0006]]).facing([0,-1,0]), lining(jaw.at,jawLine,pick(1,1,0)?[[.004,-.0002],[.008,-.0006]]:[[.016,-.0006]]).facing([0,1,0]),
      lining(jaw.at,hem,[[.004,-.0006],[.012,.0004],[.024,.0040]]).facing([-.4,-1,0]),
      lining(upper.at,plateLine,[[.010,0],[.030,0]]).facing(p=>[-p[0],.68-p[1],0]), lining(jaw.at,mouth,[[.004,0],[.014,0]]).facing(p=>[-p[0],.443-p[1],0]),
      grid(archEdge.map(p=>{ const q=jaw.at(p); return [q,[q[0]-.003,q[1],q[2]-.0025],[q[0]-.030,q[1],q[2]-.0025]]; }),[0,0,-1])])),'paint',body,{crease:50});
    // A dark line lies in the gap of the step.
    add('STEP_GAP',pair(grid(topLine.map(([s,v])=>[[v+.012,-.0150],[v-.020,-.0150]].map(([y,d])=>out(s,y,d))),back)),'black');
    // The seam of the corner. It ends a little above the tip of the lamp, where four panels meet.
    add('TAIL_SEAM',pair(new Shape().add(line([...seam.filter(p=>p[0]>1.435).filter((p,i)=>near||i%pick(1,3,5)===0),[TIP,.72],[TIP,.75],[TIP,.7805],[1.7303,.7845]].map(([z,y])=>[panelX(z,y)+.0003,y,z]),.0019,pick(5,4,3)))),'black');

    // ---- closed on the inside: floor of the corners, wall behind the tyre, dark room beside the diffuser ----------------
    // The wall has the shape of the wheel house, which gets 5 percent wider further in, and stands 6 mm behind it.
    const wall=[.1625,...archAt].map((v,i)=>{
      const z=archZ(v), up=v-wheel.y, n=S.unit([0,Math.max(0,up)/wheel.high**2,(z-wheel.z)/wheel.long**2]), x=sideX(z,v), flat=up<0 ? lerp(.05,.125,smooth(wheel.y,.17,v)) : lerp(.05,.03,smooth(0,.14,up));
      const at=(x,k)=>[x,(i?v:x<.5?.184:v)+Math.max(0,up)*(k-1)+n[1]*.006,wheel.z+(z-wheel.z)*k+n[2]*.006];
      const [a,b,c]=at(.462,1.05); // here it turns forward and runs on 8 mm beside the inner wall of the house, which our own opening shortens
      return [[a,b,c-.09],[a,b,c],at(.4985,1.05),at(x-flat,1),at(x-.012,1)];
    });
    const floor=hem.filter(p=>p[0]>sOfX(.533)).filter((p,i,l)=>i%pick(2,1,1)===0||i===l.length-1).map(([s,v],i,l)=>{ const p=out(s,v+.0065,-.007); return i===l.length-1 ? [[p[0],p[1],1.644],[.498,.158,1.644]] : [p,[.498,lerp(.21,.158,smooth(2.0,1.65,p[2])),Math.min(p[2],2.05)]]; });
    add('REAR_CLOSEOUTS',pair(new Shape().add([grid(wall,[0,0,-1]),grid(floor,[0,-1,0])])),'underbody');

    slotsInside();
    pressed();
    grille(pick,step);
    plateRoom(pick);
    corners(pick);
    diffuser(pick);
    lip(pick);
    lamps(pick);

    // ---- artwork ------------------------------------------------------------------------------------------------------
    const stamp=(name,cell,skinned,x0,x1,y,wide)=>{ // x0 is the end where the picture starts, seen from behind; wide: width of the cell in heights
      const s0=Math.sign(x0)*sOfX(Math.abs(x0)), s1=Math.sign(x1)*sOfX(Math.abs(x1)), h=Math.abs(s1-s0)/wide, n=pick(13,7,4), k=pick(4,3,2);
      const p=range(n,i=>range(k,j=>skinned.over(lerp(s0,s1,i/(n-1)),y+h*(.5-j/(k-1)),.0022))), uv=(i,j)=>decal(cell,i/(n-1),j/(k-1)), g=new Shape();
      for(let i=0;i<n-1;i++) for(let j=0;j<k-1;j++) g.quad(p[i][j],p[i][j+1],p[i+1][j+1],p[i+1][j],uv(i,j),uv(i,j+1),uv(i+1,j+1),uv(i+1,j));
      add(name,g.facing([0,0,1]),'paint');
    };
    stamp('REAR_SCRIPT','rear',plainJaw,.170,-.170,.5345,6);
    stamp('REAR_SCRIPT_LEFT','second',plainJaw,.690,.440,.428,5.6);
    stamp('REAR_SCRIPT_RIGHT','third',plainJaw,-.440,-.690,.428,5.6);

    function slotsInside() { // each slot has walls and a dark floor. From further away a flat dark strip on the skin does.
      if(near) add('SIDE_SLOTS',pair(new Shape().add(slots.map(p=>lining(jaw.at,p,[[.005,0],[.022,0]],true).facing(q=>{ const y=p.reduce((s,a)=>s+a[1],0)/p.length; return [0,y-q[1],0]; })))),'black');
      const strip=([y,a,b])=>near ? sheet([.008,-.008].map(h=>range(5,i=>out(sOfZ(lerp(a-.004,b+.004,i/4)),y+h,-.012))),{out:[1,0,0]})
        : sheet([.0052,-.0052].map(h=>range(pick(0,7,5),(i,n)=>{ const s=sOfZ(lerp(a+.001,b-.001,i/(n-1))); return out(s,y+h,plainDepth(s,y)+pick(0,.002,.003)); })),{out:[1,0,0]});
      add('SIDE_SLOTS_FLOOR',pair(new Shape().add(SLOTS.map(strip))),'dark');
    }
    function pressed() { // a black floor in each pressed bar, and one mint inlay in the longest of them
      const wide=near?.0054:.0050, deep=pick(-.0070,-.0070,.0030), place=(a,b,n,f)=>range(n,i=>f(sOfX(lerp(a,b,i/(n-1)))));
      add('GROOVE_FLOORS',pair(new Shape().add(GROOVES.map(([y,a,b])=>sheet([wide,-wide].map(h=>place(a+.0016,b-.0016,pick(9,7,5),s=>out(s,y+h,deep))),{out:back([1,0,0])})))),'black');
      const [y,,b]=GROOVES[1], top=deep+pick(.0062,.0062,.0025), section=pick([[-.0030,deep-.001],[-.0030,top-.0008],[-.0022,top],[.0022,top],[.0030,top-.0008],[.0030,deep-.001]],[[-.0030,deep-.001],[-.0030,top],[.0030,top],[.0030,deep-.001]],[[-.0030,deep-.001],[-.0030,top],[.0030,top],[.0030,deep-.001]]);
      add('GROOVE_INLAYS',pair(loft(place(b-.062,b-.006,pick(4,3,2),s=>section.map(([v,d])=>out(s,y+v,d))))),'paint',mint,{crease:30});
    }
  }

  // ---- grille: rows of bars with gaps in front of a wire mesh ----------------------------------------------------------
  // [row, from, to] in metres from the middle. The rows are the same on both sides, a few bars carry the accent.
  function grille(pick,step) {
    const near=pick(1,0,0), at=(x,y,d)=>out(Math.sign(x)*sOfX(Math.abs(x)),y,.012-d), BAR=.0125, PITCH=.0205, FIRST=.4125;
    const bars=[[0,-.040,.040],[0,.062,.170],[0,.190,.286],[1,.018,.108],[1,.126,.158],[1,.178,.318],[2,-.066,.066],[2,.088,.226],[2,.244,.318],[3,.030,.062],[3,.080,.196],[3,.214,.306]];
    const accents=[[1,.126,.158],[3,.030,.062],[0,.190,.286]].map(String), y=j=>FIRST+j*PITCH;
    const bar=([j,a,b])=>{ // rounded nose in front, thin at the back
      const h=BAR/2, r=pick([[-h*.55,.026],[-h,.0095],[-h*.80,.0070],[-h*.3,.0058],[h*.3,.0058],[h*.80,.0070],[h,.0095],[h*.55,.026]],[[-h*.55,.026],[-h,.0085],[-h*.4,.0060],[h*.4,.0060],[h,.0085],[h*.55,.026]],[[-h,.026],[-h,.0065],[h,.0065],[h,.026]]);
      const n=pick(Math.max(2,Math.ceil((b-a)/.035)),2,2), xs=range(n,i=>lerp(a,b,i/(n-1)));
      return loft(xs.map(x=>r.map(([v,d])=>at(x,y(j)+v,d))));
    };
    const HOOK=.262, room=.013; // the bars leave a gap for the tow eye, and on the other side in the two middle rows for the strap
    const both=list=>list.flatMap(([j,a,b])=>a<0?[[j,a,b]]:[...(j===1&&a<HOOK&&b>HOOK?[[j,a,HOOK-room*1.4],[j,HOOK+room*1.4,b]]:[[j,a,b]]),...(a<HOOK&&b>HOOK?[[j,-b,-HOOK-room],[j,-HOOK+room,-a]].filter(([,p,q])=>q-p>.02):[[j,-b,-a]])]);
    add('GRILLE_BARS',both(bars.filter(b=>!accents.includes(String(b)))).map(bar),GRAPHITE,null,{crease:40});
    add('GRILLE_ACCENTS',both(bars.filter(b=>accents.includes(String(b)))).map(bar),'paint',mint,{crease:40});
    // Frame round the opening, a step behind the painted edge.
    const path=S.rounded(MOUTH,pick(4,2,1)), frame=along(S.ccw([...path,...path.slice(1,-1).reverse().map(([s,v])=>[-s,v])]),step*1.8,true);
    const turnIn=[[-.002,.0125],[.0032,.0125],[.0042,.0140],[.0042,.030]];
    add('GRILLE_FRAME',new Shape().add(S.range(turnIn.length-1,i=>{ const [a,b]=[turnIn[i],turnIn[i+1]].map(([o,d])=>S.inset(frame,o).map(([s,v])=>out(s,v,.012-d))); return loft([[...a,a[0]],[...b,b[0]]],{closed:false}).facing(p=>[-p[0]*.2,.443-p[1],.02]); })),'black',null,{crease:50});
    const dark=range(pick(13,7,5),(i,n)=>[[.506,.028],[.506,.052],[.380,.052],[.380,.028]].map(([v,d])=>at(lerp(-.345,.345,i/(n-1)),v,d))); // a box, one must not look up into the tail
    add('GRILLE_DARK',new Shape().add([grid(dark,p=>[0,.443-p[1],.02]),...[dark[0],dark.at(-1)].map(([a,b,c,d])=>new Shape().quad(a,b,c,d).facing([-a[0],0,0]))]),'dark');
    if(pick(1,1,0)) add('GRILLE_POSTS',[-.232,-.072,.072,.232].map(x=>loft([.386,.500].map(v=>[[x-.004,.0245],[x-.004,.040],[x+.004,.040],[x+.004,.0245]].map(([u,d])=>at(u,v,d))))),'black');
    if(near) {
      // Wires are so thin that a flat strip does for each of them.
      const wires=[], wire=(p,w,h)=>wires.push(sheet([-1,1].map(k=>p.map(([x,v,d])=>at(x+k*w,v+k*h,d))),{out:[0,0,1]}));
      for(let x=-.330;x<=.3301;x+=.0132) { const c=Math.abs(x)-.29, cut=c>0?c*.85:0; wire([[x,.388+cut,.035],[x,.498-cut*.6,.035]],.0008,0); }
      for(let v=.3965;v<.496;v+=.0132) wire(range(7,i=>[lerp(-.330,.330,i/6),v,.0325]),0,.0008);
      add('REAR_GRILLE_MESH',wires,'vent');
      // Four eyes of the parking sensors, flush in the jaw.
      const eye=(x,v,l)=>{ const s=Math.sign(x)*sOfX(Math.abs(x)), o=plainJaw.over(s,v,0), n=plainJaw.normal([s,v]), U=S.unit(S.cross([0,1,0],n)), V=S.cross(n,U); return S.lathe(l,14,{place:([a,b,c])=>o.map((p,i)=>p+n[i]*a+U[i]*b+V[i]*c)}); };
      const eyes=[-.385,-.215,.215,.385].map(x=>[x,Math.abs(x)>.3?.446:.5345]);
      add('SENSOR_RINGS',eyes.map(([x,v])=>eye(x,v,[[-.001,.0098],[.0006,.0096],[.0010,.0088],[.0006,.0080]])),'black');
      add('SENSOR_EYES',eyes.map(([x,v])=>eye(x,v,[[.0002,.0080],[.0012,.0070],[.0015,.0001]])),GRAPHITE);
    }
    // Tow eye: a folding ring on a fork that reaches through the grille on the right side.
    const X=-HOOK, Z=at(X,.443,0)[2], hook=([z,y,w])=>[X-.004+w,y,z];
    const eyePath=S.rounded([[Z-.030,.428,.006],[Z+.014,.420,.020],[Z+.046,.424,.022],[Z+.046,.474,.022],[Z+.014,.478,.020],[Z-.030,.464,.006]],pick(6,3,2)), hole=S.rounded([[Z+.004,.434,.012],[Z+.035,.434,.014],[Z+.035,.464,.014],[Z+.004,.464,.012]],pick(6,3,2));
    add('TOW_EYE',board(eyePath,[hole],.008,hook,pick(.0016,0,0)),'paint',mint,{crease:50});
    // A strap on the left side comes out between the bars and hangs over the lip of the grille.
    if(pick(1,1,0)) {
      const z=at(HOOK,.40,0)[2], loop=curve([[-.034,.4395],[.004,.4400],[.0225,.4310],[.0285,.4080],[.0275,.3740],[.0205,.3575],[.0135,.3735],[.0125,.4040],[.0080,.4220],[-.004,.4275],[-.034,.4270]],pick(4,2,1));
      const run=loop.map(([d,y])=>[HOOK,y,z+d]);
      add('REAR_STRAP',strap(run,[1,0,0],.0265,.0022),'paint',pink,{crease:30});
      if(near) { // the seam that holds the loop: two rows of stitches and a cross between them
        const front=y=>read(loop.slice(8,17).map(([d,v])=>[-v,d]),-y)[1]+.0014, stitch=(x0,y0,x1,y1)=>{ const n=Math.max(1,Math.round(Math.hypot(x1-x0,y1-y0)/.0034)); return range(n,i=>[i/n,(i+.62)/n].map(t=>[HOOK+lerp(x0,x1,t),lerp(y0,y1,t)])).map(([p,q])=>S.tube([p,q].map(([x,y])=>[x,y,z+front(y)]),.00055,{seg:4})); };
        const [x,a,b]=[.0095,.3960,.4180];
        add('REAR_STRAP_STITCHES',new Shape().add([stitch(-x,a,x,a),stitch(-x,b,x,b),stitch(-x,a,-x,b),stitch(x,a,x,b),stitch(-x,a,x,b),stitch(x,a,-x,b)].flat()),'white');
      }
    }
    if(near) add('TOW_FORK',new Shape().add([-1,1].flatMap(k=>[S.box(.004,.050,.040,{bevel:.001,place:S.move(X+k*.0068,.446,Z-.030)}),bolt([X+k*.0088,.446,Z-.0185],[k,0,0],.0045)])),'steel',null,{crease:40});
  }

  // ---- recess with the plate, its two lamps and the handle of the boot --------------------------------------------------
  function plateRoom(pick) {
    const near=pick(1,0,0), DEEP=.034;
    const floor=range(pick(7,5,3),(i,n)=>range(pick(17,9,5),(j,m)=>out(lerp(-1,1,j/(m-1))*sOfX(.268),lerp(.592,.774,i/(n-1)),-DEEP)));
    add('PLATE_ROOM',sheet(floor,{out:[0,0,1]}),'paint',()=>[.5,.5]);
    // The plate stands on the slope of the floor.
    const o=out(0,.672,-DEEP), up=S.unit(S.sub(out(0,.72,-DEEP),out(0,.62,-DEEP))), n=S.cross([1,0,0],up), W=.170, H=.0552;
    const on=([x,y,d])=>[x,o[1]+up[1]*y+n[1]*d,o[2]+up[2]*y+n[2]*d], flat=(w,h,r)=>S.roundRect(2*w,2*h,r,pick(4,2,1));
    add('PLATE_FRAME',plate(flat(W+.006,H+.006,.007),.0075,{bevel:.0015,steps:pick(2,1,1),place:on}),'black');
    const face=flat(W,H,.004), g=new Shape(), WORD=.112, TALL=2*WORD/3.09/2; // loose bars at both ends, the word in the middle
    const bars=([x,y])=>decal('roof',.5-.33*x/W,.5-.5*y/H), word=([x,y])=>decal('apr',.5-.5*x/WORD,.5-.5*y/TALL); // above and below the word the cell goes on in its plain ground
    const print=(path,uv)=>{ for(const t of S.triangles(path)) g.tri(...t.map(i=>on([...path[i],.0095])),...t.map(i=>uv(path[i]))); };
    for(const k of [-1,1]) print([[k*WORD,-H],...face.filter(p=>p[0]*k>WORD).sort((p,q)=>Math.atan2(p[1],p[0]*k)-Math.atan2(q[1],q[0]*k)),[k*WORD,H]],bars);
    for(const [a,b] of [[-H,-TALL],[-TALL,TALL],[TALL,H]]) print([[-WORD,a],[WORD,a],[WORD,b],[-WORD,b]],word);
    add('PLATE',g.facing([0,0,1]),'paint');
    add('PLATE_EDGE',loft([.0070,.0095].map(d=>flat(W,H,.004).map(([x,y])=>on([x,y,d]))),{caps:false}),'alu');
    if(near) add('PLATE_SCREWS',[-1,1].flatMap(k=>[-1,1].map(j=>{ const p=on([k*.118,j*.0465,.0095]); return S.lathe([[0,.0040],[.0014,.0036],[.0020,.0001]],10,{place:([a,b,c])=>[p[0]+b,p[1]+c*up[1]+a*n[1],p[2]+c*up[2]+a*n[2]]}); })),'steel');
    // Two lamps hang under the upper edge of the recess, between them the bar of the handle.
    const under=(w,h,d,x,y,z,r)=>S.box(w,h,d,{bevel:r,steps:pick(2,1,1),place:([a,b,c])=>[x+a,y+b,z+c]}), zL=out(0,.745,-.017)[2], hung=x=>zL-(out(0,.745,0)[2]-out(sOfX(Math.abs(x)),.745,0)[2]);
    add('PLATE_LAMP_CASES',[-.118,.118].map(x=>under(.062,.013,.026,x,.7490,hung(x),.003)),'black');
    add('PLATE_LIGHTS',[-.118,.118].map(x=>under(.048,.006,.016,x,.7415,hung(x)-.001,.002)),'white',null,{lamp:'tail'});
    add('BOOT_HANDLE',under(.118,.012,.022,0,.7485,zL+.001,.004),GRAPHITE);
    if(near) add('BOOT_BUTTON',under(.030,.004,.010,0,.7420,zL+.001,.0015),'rubber');
    // Beside the plate: a lock on one side, the socket of the diagnosis plug on the other.
    if(near) {
      const spot=(x,y,l,seg=16)=>{ const c=out(Math.sign(x)*sOfX(Math.abs(x)),y,-DEEP); return S.lathe(l,seg,{place:([a,b,d])=>[c[0]+b,c[1]+d*up[1]+a*n[1],c[2]+d*up[2]+a*n[2]]}); };
      add('PLATE_LOCKS',[spot(.216,.672,[[-.001,.0125],[.003,.0120],[.004,.0110],[.0032,.0090]]),spot(-.216,.672,[[-.001,.0125],[.003,.0120],[.004,.0110],[.0032,.0090]])],'black');
      add('LOCK_CORES',[spot(.216,.672,[[.002,.0090],[.0045,.0080],[.0048,.0001]]),spot(-.216,.672,[[.002,.0090],[.0030,.0080],[.0032,.0001]],6)],'steel');
    }
  }

  // ---- lower corners: a graphite blade under the skin and a broken reflector ----------------------------------------------
  function corners(pick) {
    const near=pick(1,0,0), s0=sOfX(.548), s1=sOfZ(1.652), n=pick(26,12,6), ss=range(n,i=>lerp(s0,s1,i/(n-1)));
    const wide=s=>.020*smooth(s0-.004,s0+.10,s)*lerp(1,.75,smooth(1.80,1.66,planAt(s)[2])), section=s=>{ const y=yOn(HEM,s)-.0036, d=plainDepth(s,y+.004), o=d+wide(s); return [[d-.026,y],[o-.001,y],[o,y-.0012],[o,y-.0058],[o-.0015,y-.0072],[d-.026,y-.0072]].map(([k,h])=>out(s,h,k)); };
    add('CORNER_BLADES',pair(loft(ss.map(section))),'carbon',null,{crease:40});
    if(near) add('CORNER_BOLTS',pair(new Shape().add([.12,.27,.42,.57,.72,.88].map(t=>{ const s=lerp(s0,s1,t), y=yOn(HEM,s)-.0036; return bolt(out(s,y,plainDepth(s,y+.004)+wide(s)*.55),[0,1,0],.0026); }))),'steel');
    // Three red bars of different length in one black frame.
    const Y=.3165, bars=[[.560,.612],[.619,.643],[.650,.694]], lay=(a,b,h,d0,d1,r)=>{
      const xs=range(pick(6,3,2),(i,m)=>lerp(sOfX(a),sOfX(b),i/(m-1)));
      return loft(xs.map(s=>[[-h,d0],[-h,d1-r],[-h+r,d1],[h-r,d1],[h,d1-r],[h,d0]].map(([v,d])=>{ const y=Y+v; return out(s,y,plainDepth(s,y)+d); })));
    };
    add('REFLECTOR_FRAMES',pair(lay(.553,.701,.0115,-.004,.0036,.0010)),'black');
    add('REAR_REFLECTORS',pair(new Shape().add(bars.map(([a,b])=>lay(a,b,.0070,0,.0060,.0010)))),'red');
  }

  // ---- diffuser: a graphite ramp from the flat floor up to the bumper, four fins and the exhaust slot -------------------
  const RAMP=curve([[.017,.386],[.024,.364],[.055,.337],[.10,.308],[.17,.266],[.26,.222],[.38,.184],[.55,.155],[.75,.136],[.95,.128]],4);
  const rampY=b=>read(RAMP,b)[1], EDGE_X=.4975, BOX_X=.186, BOX_Y=.2555, FINS=[.212,.356];
  function diffuser(pick) {
    const near=pick(1,0,0), body=new Shape(), REACH=RAMP.at(-1)[0];
    const spot=(x,b,y=rampY(b))=>{ const z=hemZ(x)-b; return [x,y,b>.55 ? lerp(z,1.25,(b-.55)/(REACH-.55)) : z]; };
    const bs=RAMP.map(r=>r[0]).filter((b,i)=>i%pick(1,2,4)===0||i===RAMP.length-1), xs=(a,b,n)=>range(n,i=>lerp(a,b,i/(n-1)));
    // The channels beside the middle, and the middle itself further ahead.
    const meet=.196; // here the flat bottom of the box runs into the ramp
    body.add(...[-1,1].map(k=>grid(xs(BOX_X,EDGE_X,pick(7,4,2)).map(x=>bs.map(b=>spot(k*x,b))),[0,-1,.5])));
    body.add(grid(xs(-BOX_X,BOX_X,pick(9,5,3)).map(x=>[meet,...bs.filter(b=>b>meet+.01)].map(b=>spot(x,b))),[0,-1,.5]));
    // Box round the exhaust: a face with the slot, a rounded lower edge, a flat bottom and two sides.
    const FACE=.010, R=.010, wall=x=>hemZ(x)-FACE, SLOT=S.roundRect(.316,.068,.022,pick(6,3,2)).map(([x,y])=>[x,y+.3135]);
    const faceRim=S.ccw([[-BOX_X,BOX_Y+R],[BOX_X,BOX_Y+R],[BOX_X,.390],[-BOX_X,.390]]);
    const lift=([x,y])=>[x,y,wall(x)-.010*smooth(.368,.390,y)], cut=pick(.02,.05,.12), sides=xs(-BOX_X,BOX_X,Math.round(2*BOX_X/cut)+1); // face and bottom share their points
    body.add(skin({rim:along(faceRim,cut,true),holes:[{path:along(SLOT,pick(.02,.05,.1),true)}],spots:near?range(17,i=>[lerp(-.17,.17,i/16),.366]):[],lift,gap:.002}).facing([0,0,1]));
    const under=x=>[...range(pick(5,3,2),(i,n)=>{ const a=Math.PI/2*i/(n-1); return [x,BOX_Y+R-R*Math.sin(a),wall(x)-R+R*Math.cos(a)]; }),spot(x,.10,BOX_Y),spot(x,meet)];
    body.add(grid(sides.map(under),[0,-1,.2]));
    for(const k of [-1,1]) { // side of the box, from the ramp down to its bottom
      const x=k*BOX_X, low=[[x,.390,wall(x)-.010],[x,BOX_Y+R,wall(x)],...under(x).slice(1)], up=low.map(p=>{ const b=hemZ(x)-p[2]; return [x,Math.max(p[1],rampY(b)),p[2]]; });
      body.add(grid(low.map((p,i)=>[p,up[i]]),[k,0,0]));
    }
    add('DIFFUSER',body,'carbon',null,{crease:35});

    // Fins with a stepped rear edge, and a low fence at both ends of the ramp.
    const bend=[.06,.10,.17,.26,.36,.46,.55], fin=(x,b1,tall)=>{
      const Z=hemZ(x), roof=[...bend,b1].filter(b=>b<=b1).map(b=>[Z-b,rampY(b)+.004]), foot=rampY(b1)-.004;
      const rear=tall ? [[Z+.010,.196],[Z+.010,.236],[Z-.012,.236],[Z-.012,.268],[Z+.006,.268],[Z+.006,.300],[Z-.018,.300],[Z-.026,.336],[Z-.050,.345]] : [[Z-.012,.196],[Z-.012,.300],[Z-.020,.372]];
      const line=[...rear.map(p=>[...p,near?.004:0]),...roof.map(p=>[...p,0]),[Z-b1,foot,.004],[Z-b1+.20,tall?.156:.158,.10],[Z-.12,tall?.170:.180,.10]];
      const holes=!tall||!near ? [] : [[Z-.150,Z-.040,.2065],[Z-.118,Z-.040,.2265]].map(([a,b,y])=>S.rounded([[a,y-.0055,.004],[b,y-.0055,.004],[b,y+.0055,.004],[a,y+.0055,.004]],pick(3,1,1)));
      return board(S.rounded(line,pick(3,1,1)),holes,.006,([z,y,w])=>[x-.003+w,y,z],pick(.0010,0,0));
    };
    add('DIFFUSER_FINS',[-1,1].flatMap(k=>FINS.map(x=>fin(k*x,.52,true))),GRAPHITE,null,{crease:30});
    add('DIFFUSER_FENCES',[-1,1].map(k=>fin(k*EDGE_X,.46,false)),GRAPHITE,null,{crease:30});
    // The two upper steps of every tall fin wear a cap in the accent colour.
    if(pick(1,1,0)) add('FIN_CAPS',[-1,1].flatMap(k=>FINS.flatMap(x=>{ const Z=hemZ(x); return [[Z+.0055,.2015,.2310,.0062],[Z+.0015,.2725,.2955,.0062]].map(([z,a,b,w])=>S.box(.0098,b-a,.0125,{bevel:near?.0016:0,steps:1,place:S.move(k*x,(a+b)/2,z+w-.0052)})); })),'paint',mint,{crease:40});
    if(near) {
      const feet=[], bolts=[];
      // Shoes of bare metal along the lower edge of the fins, they take the scrapes. A rod with nuts ties the fins together.
      const shoes=[], rods=[];
      for(const k of [-1,1]) {
        for(const x of FINS) { const Z=hemZ(x), low=[[Z-.300,.1588],[Z-.120,.1700],[Z+.0065,.1953]];
          shoes.push(loft(low.map(([z,y])=>[[-.0052,-.0026],[.0052,-.0026],[.0052,.0075],[-.0052,.0075]].map(([u,v])=>[k*x+u,y+v,z]))));
          for(const z of [Z-.030,Z-.105]) { const y=read(low,z)[1]; for(const e of [-1,1]) bolts.push(bolt([k*x+e*.0052,y+.0024,z],[e,0,0],.0021)); }
        }
        const z=hemZ(FINS[1])-.074, y=.2555; rods.push(S.tube([[k*(BOX_X-.004),y,z],[k*(EDGE_X-.001),y,z]],.0046,{seg:10}));
        for(const [x,e] of [[FINS[0],-1],[FINS[0],1],[FINS[1],-1],[FINS[1],1],[EDGE_X,-1]]) rods.push(S.lathe([[.0028,.0088],[.0040,.0088],[.0040,.0076],[.0088,.0076],[.0092,.0064],[.0092,.0040]],6,{place:onto([k*x,y,z],[k*e,0,0])}));
        rods.push(S.lathe([[.0002,.0100],[.0018,.0098],[.0018,.0076],[.0066,.0076],[.0066,.0040]],6,{place:onto([k*BOX_X,y,z],[k,0,0])}));
      }
      add('FIN_SHOES',shoes,'steel',null,{crease:30});
      add('FIN_RODS',rods,'alu',null,{crease:40});
      for(const k of [-1,1]) for(const x of FINS) for(const side of [-1,1]) { // angles that hold the fins on the ramp
        const u=k*x+side*.0030, v=k*x+side*.0170, run=range(7,i=>lerp(.085,.30,i/6));
        if(Math.abs(v)<BOX_X+.004) continue;
        feet.push(loft(run.map(b=>[[u,-.0005],[v,-.0005],[v,-.0030],[u+side*.0030,-.0030],[u+side*.0030,-.0150],[u,-.0150]].map(([a,h])=>spot(a,b,rampY(b)+h)))));
        for(const b of [.105,.192,.279]) { const q=spot((u+v)/2+side*.0015,b,rampY(b)-.0030), t=S.sub(spot(k*x,b+.01),spot(k*x,b-.01)); bolts.push(bolt(q,S.unit([0,t[2]>0?-t[2]:t[2],t[2]>0?t[1]:-t[1]]),.0030)); }
      }
      add('FIN_ANGLES',feet,'black',null,{crease:30});
      // Further ahead the ramp is stiffened: five pressed ribs of different length, and a bolted strip where it meets the flat floor.
      const rib=(x,b0,b1)=>loft(range(9,(i,n)=>{ const b=lerp(b0,b1,i/(n-1)), h=.0065*smooth(0,.12,i/(n-1))*smooth(1,.88,i/(n-1)); return [[-.011,.002],[-.0055,-h],[.0055,-h],[.011,.002]].map(([u,v])=>spot(x+u,b,rampY(b)+v)); }));
      add('DIFFUSER_RIBS',[[0,.34,.84],[-.142,.56,.86],[.142,.56,.86],[-.284,.48,.80],[.284,.48,.80]].map(r=>rib(...r)),GRAPHITE,null,{crease:30});
      add('DIFFUSER_STRIP',loft([-.478,.478].map(x=>[[.885,.002],[.885,-.0022],[.888,-.0030],[.922,-.0030],[.925,-.0022],[.925,.002]].map(([b,v])=>spot(x,b,rampY(b)+v)))),'black',null,{crease:30});
      for(const x of [-.43,-.258,-.086,.086,.258,.43]) bolts.push(bolt(spot(x,.905,rampY(.905)-.0030),[0,-1,0],.0036));
      for(const k of [-1,1]) for(const y of [.3525,.2745]) bolts.push(bolt([k*.1705,y,wall(.1705)+.0024],[0,0,1],.0026));
      add('DIFFUSER_BOLTS',bolts,'steel');
    }

    // ---- exhaust: one flat slot with two oval pipes, their ends stay inside of it
    const slotLine=along(SLOT,pick(.02,.05,.1),true), shape=(o,d)=>S.inset(slotLine,o).map(([x,y])=>[x,y,wall(x)+d]);
    add('EXHAUST_FRAME',loft([shape(-.0075,-.001),shape(-.0075,.0028),shape(-.0065,.0040),shape(-.0010,.0040),shape(.0004,.0030),shape(.0010,-.0120)].filter((r,i)=>pick(1,1,i%2===0||i===5)),{caps:false}).facing([0,0,1]),'alloy',null,{crease:32});
    add('EXHAUST_ROOM',new Shape().add([loft([shape(-.0014,-.010),shape(-.004,-.085)],{caps:false}).flip(),sheet([.268,.356].map(y=>[-.17,.17].map(x=>[x,y,wall(x)-.080])),{out:[0,0,1]})]),'dark');
    if(pick(1,1,0)) { // a heat shield of thin sheet lies round the slot, with a pressed bead
      const out_=(w,h,r)=>along(S.roundRect(w,h,r,pick(5,2)).map(([x,y])=>[x,y+.3135]),pick(.02,.06),true), hole=S.inset(S.ccw(along(SLOT,pick(.02,.06),true)),-.0045), shield=[board(out_(.356,.0935,.012),[hole],.0036,([x,y,w])=>[x,y,wall(x)-.0012+w],near?.0007:0)];
      if(near) { const bead=out_(.3440,.0900,.026); shield.push(loft([[-.0011,.0022],[-.0006,.0032],[.0006,.0032],[.0011,.0022]].map(([o,d])=>S.inset(bead,o).map(([x,y])=>[x,y,wall(x)+d])),{caps:false}).facing([0,0,1])); }
      add('EXHAUST_SHIELD',shield,'heatShield',null,{crease:36});
    }
    const n=pick(36,18,10), oval=(cx,k,d)=>S.circle(1,n).map(([a,b])=>{ const q=.55; return [cx+Math.sign(a)*Math.abs(a)**q*(.0665-k),.3135+Math.sign(b)*Math.abs(b)**(q+.2)*(.0265-k),wall(cx)+d]; });
    // The pipes stand out of the slot a little. Behind the rolled lip the metal shows the colours of heat, band by band.
    const pipes=(rows,side)=>[-.0755,.0755].map(x=>loft(rows.map(([k,d])=>oval(x,k,d)),{caps:false}).facing(p=>side ? [(p[0]-x)*side*.4,(p[1]-.3135)*side,0] : [0,0,1])), OUT=.0175;
    if(pick(0,0,1)) add('EXHAUST',[...pipes([[.0015,-.078],[0,OUT]],1),...pipes([[0,OUT],[.0030,OUT-.001]]),...pipes([[.0030,OUT-.001],[.0030,-.008]],-1)],'polish');
    else {
      add('EXHAUST',[...pipes([[.0015,-.078],[.0015,-.034],[0,-.031],[0,-.0060]],1),...pipes([[0,OUT-.0050],[-.0012,OUT-.0040],[-.0016,OUT-.0022],[-.0010,OUT-.0006],[.0004,OUT],[.0020,OUT-.0006],[.0030,OUT-.0024]].filter((r,i)=>near||i%2===0)),...pipes([[.0030,OUT-.0024],[.0030,OUT-.0075]],-1),...pipes([[.0030,-.0040],[.0030,-.030]],-1)],'polish',null,{crease:50});
      for(const [name,finish,a,b,c,d] of [['STRAW','bronze',-.0060,.0010,-.0040,.0020],['VIOLET','purple',.0010,.0068,.0020,.0065],['BLUE','blueGrey',.0068,OUT-.0050,.0065,OUT-.0075]]) add('EXHAUST_HEAT_'+name,[...pipes([[0,a],[0,b]],1),...pipes([[.0030,d],[.0030,c]],-1)],finish);
    }
    add('EXHAUST_DARK',[-.0755,.0755].map(x=>new Shape().add([loft([oval(x,.0030,-.028),oval(x,.0034,-.076)],{caps:false}).flip(),plate(oval(x,.0034,0).map(p=>p.slice(0,2)),.001,{place:([a,b,d])=>[a,b,wall(x)-.076+d]})])),'dark');
    // Dark walls close the small room between the fences and the corners of the bumper. The outer one turns in over the floor of the corner.
    add('REAR_CAVITY',[-1,1].flatMap(k=>[sheet([.392,.3735].map(y=>[.470,.4966].map(x=>[k*x,y,hemZ(x)-.021])),{out:[0,0,1]}),grid([[.392,.021],[.204,.021],[.2175,.050]].map(([y,b])=>[.4965,.530,.565].map(x=>[k*x,y,hemZ(x)-b])),[0,-.1,1])]),'dark');
  }

  // ---- lamp band ------------------------------------------------------------------------------------------------------------------
  // Level rows of red cells stand in a dark case behind one clear cover. Where the band gets lower, rows drop
  // out one after the other. The cells near the middle are dark, some of the others light up only with the brakes.
  function lamps(pick) {
    const DEEP=-.026, FIRST=.0135, PITCH=.0162, HIGH=.0098;
    const at=(u,y,d)=>{ const a=lowerAt(u)[1], b=upperAt(u)[1]; return face(u,(y-a)/(b-a),d); }, foot=lowerAt(0)[1];
    const us=places(pick);
    // The case: floor and walls. Its edge shows as a black line all round the cover.
    const slim=(u,m)=>Math.min(.45,m/lampHeight(u));
    const rowsOf=u=>{ const e=slim(u,.0045), k=smooth(uEnd,uEnd-.05,u), d=lerp(-.007,DEEP,k), edge=lerp(-.0055,-.010,k); return [[0,-.0005],[e*.6,-.0042],[e,edge],[e*1.25,d],[.5,d],[1-e*1.25,d],[1-e,edge],[1-e*.6,-.0042],[1,-.0005]]; };
    add('TAIL_BLACK',pair(grid(us.map(u=>rowsOf(u).map(([w,d])=>face(u,w,d))),p=>[p[0]*.8,.1,1])),'glossBlack',null,{crease:35});
    // The trim gets thinner towards the tip of the lamp, where its upper and lower half meet.
    const fade=u=>smooth(uEnd-.004,uEnd-.045,u), trim=(k,d)=>{ const p=us.map(u=>{ const w=slim(u,.0050); return face(u,k?1-w:w,d); }), all=[...p.slice(1).reverse().map(S.mirror),...p], thin=[...us.slice(1).reverse(),...us].map(fade); return line(all,t=>lerp(.0003,.0016,thin[Math.round(t*(all.length-1))]),pick(4,3,3)); };
    // Under the edge of the cover lies a flat black band, so one never looks past the glass at the cells.
    const rim=us.filter(u=>u<uEnd-.03), band=k=>pair(grid(rim.map(u=>[.0040,lerp(.0040,.0106,smooth(rim.at(-1),rim.at(-1)-.05,u))].map(m=>{ const w=slim(u,m); return face(u,k?1-w:w,-.0062); })),p=>[p[0]*.8,.1,1]));
    add('LAMP_GASKET',[trim(1,-.0022),trim(0,-.0022),...band(0),...band(1)],'gasket');

    // Where a row ends: the cover is no longer high enough there.
    const ends=range(8,j=>{
      const top=foot+FIRST+j*PITCH+HIGH+.0105; let a=.2, b=uEnd;
      if(upperAt(a)[1]<top) return a;
      for(let i=0;i<30;i++) { const m=(a+b)/2; if(upperAt(m)[1]>top) a=m; else b=m; }
      return Math.min(a,uEnd-.035);
    });
    const roll=(seed=>()=>{ seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; })(77);
    const cells={dim:[],tail:[],brake:[],reverse:[]};
    ends.forEach((end,j)=>{
      let u=.006+.05*roll();
      while(u<end-.012) {
        const calm=smooth(.34,.20,u), white=j>2&&j<6&&u>.135&&u<.245; // two short white rows on each side of the calm middle
        let to=Math.min(end,u+(white ? .050 : lerp(.022,.130,roll()**1.5)));
        if(end-to<.026) to=end;
        cells[white ? 'reverse' : u<.262 ? 'dim' : to===end||roll()<.64 ? 'tail' : 'brake'].push([j,u,to]);
        u=to+(white ? .006 : lerp(.006,.022,roll()**2)+calm*.05*roll());
      }
    });
    // One cell: a block with a broken edge.
    const cell=([j,a,b])=>{
      const y=foot+FIRST+j*PITCH, r=.0014, n=pick(Math.max(1,Math.round((b-a)/.045)),1,1);
      return loft(range(n+1,i=>lerp(a,b,i/n)).map(u=>[[0,-.022],[0,-.0082],[r,-.0082+r],[HIGH-r,-.0082+r],[HIGH,-.0082],[HIGH,-.022]].filter((q,i)=>pick(1,1,i!==2&&i!==3)).map(([h,e])=>at(Math.min(Math.max(u,.0001),uEnd-.002),y+h,e))));
    };
    // Near by the front of a cell is fluted like a real light guide: every ridge is about seven millimetres wide.
    const fluted=([j,a,b])=>{
      const y=foot+FIRST+j*PITCH, r=.0014, n=2*Math.max(1,Math.round((b-a)/.0075)), rows=range(n+1,i=>{ const u=Math.min(Math.max(lerp(a,b,i/n),.0001),uEnd-.002), e=i%2 ? -.0082 : i===0||i===n ? -.0100 : -.0093; return [[0,-.022],[0,e],[r,e+r],[HIGH-r,e+r],[HIGH,e],[HIGH,-.022]].map(([h,d])=>at(u,y+h,d)); });
      return loft(rows);
    };
    const put=(name,list,finish,lamp)=>add(name,pair(new Shape().add(list.map(pick(fluted,cell,cell)))),finish,null,lamp?{lamp,crease:12}:{crease:12});
    put('TAIL_CELLS',cells.tail,'ledRed','tail');
    put('BRAKE_CELLS',cells.brake,'ledRed','brake');
    put('REVERSE_CELLS',cells.reverse,'lens','reverse');
    put('DARK_CELLS',cells.dim,'red');
    // Thin shelves of metal between the rows and slim posts behind the cells give the case its depth.
    if(pick(1,1,0)) {
      const shelves=range(ends.length+1,j=>{
        const y=foot+FIRST+j*PITCH-(PITCH-HIGH)/2, end=Math.min(j?ends[j-1]:uEnd,j<ends.length?ends[j]:uEnd)-.010, n=pick(22,9);
        if(end<.1) return null;
        return loft(range(n+1,i=>lerp(.0001,end,i/n)).map(u=>[[-.0006,-.0245],[-.0006,-.0125],[.0006,-.0125],[.0006,-.0245]].map(([h,d])=>at(u,y+h,d))));
      }).filter(Boolean);
      add('LAMP_SHELVES',pair(new Shape().add(shelves)),'steel',null,{crease:30});
      if(pick(1,0)) add('LAMP_POSTS',pair(new Shape().add(range(11,i=>.035+i*.072).filter(u=>u<uEnd-.05).map(u=>{ const top=upperAt(u)[1]-.0125; return loft([foot+.0095,top].map(y=>[[-.0022,-.0250],[-.0022,-.0215],[.0022,-.0215],[.0022,-.0250]].map(([a,d])=>at(u+a,y,d)))); }))),'vent',null,{crease:30});
    }
    // The clear cover, one piece on each side, with a rounded edge. At the tip it dives into the black case, so its end is closed.
    const cover=u=>{ const e=slim(u,.0062), k=slim(u,.0100); return pick([[e,-.0036],[lerp(e,k,.3),-.0012],[k,.0004],[.3,.0012],[.5,.0014],[.7,.0012],[1-k,.0004],[1-lerp(e,k,.3),-.0012],[1-e,-.0036]],[[e,-.0030],[k,.0004],[.5,.0014],[1-k,.0004],[1-e,-.0030]],[[e,-.002],[.5,.0014],[1-e,-.002]]); };
    add('LAMP_COVER',pair(grid(us.map((u,i)=>cover(u).map(([v,d])=>face(u,v,i===us.length-1?-.0085:d))),p=>[p[0]*.8,.1,1])),'glass');
  }

  // ---- ducktail: lip of the boot lid, its gaps and the high brake lamp ----------------------------------------------------------------
  function lip(pick) {
    const us=[...places(pick),uEnd]; // it ends in one point, the tip that lamp, side panel and tail have in common
    // Top and rear face. From far away the crest is a plain edge, so the two do not share their light.
    const parts=pick([[-1,0,.2,.4,.6,.75,.85,.92,.96,.99,1.02,1.05,1.10,1.2,1.35,1.5,1.7,1.85,2]],[[-1,0,.25,.5,.75,.92,.96,1,1.04,1.09,1.2,1.4,1.65,2]],[[-1,0,.5,.91,1],[1,1.45,2]]);
    const tuck=u=>{ const h=.004, a=S.sub(lipSkin(Math.min(uEnd,u+h),2),lipSkin(Math.max(0,u-h),2)), b=S.sub(lipSkin(u,3),lipSkin(u,2)); return S.unit(S.cross(b,a)); };
    const uArt=us.reduce((a,b)=>Math.abs(b-uAt(10))<Math.abs(a-uAt(10))?b:a), lipLit=(u,t,a,b)=>[...lipSkin(u,t),...lipNormal(u,clamp(t,a,b)),u,t], other=([x,y,z,a,b,c,...ut])=>[-x,y,z,-a,b,c,...ut];
    const half=new Shape().add([...parts.map(ts=>grid(us.map(u=>ts.map(t=>lipLit(u,t,ts[0]<1?0:1.25,ts.at(-1)>1?2:.9))),ts[0]<1?[.3,1,.4]:[.3,0,1])),
      grid(us.map(u=>[2,3].map(t=>[...lipSkin(u,t),...tuck(u),u,t])),[0,-1,0])]); // the narrow face that turns in behind the lamps
    const twin=new Shape(); twin.t=half.t.map(([a,b,c])=>[other(a),other(c),other(b)]);
    add('BOOT_LIP',new Shape(),'paint',null,shaded(new Shape().add([half,twin]),three=>three.every(p=>p[6]>uArt-1e-6&&p[7]<.951) ? three.map(sideUV) : three.map(()=>[.5,.5])));
    // The gap of the boot lid goes on from the shell over the crest and down to the lamps.
    const seamX=z=>read([[1.6,.545],[1.7,.54],[1.8,.53],[1.92,.52],[2.045,.512],[2.2,.508]],z)[1];
    const gapAt=t=>{ let u=uOfX(.52); for(let i=0;i<8;i++) { const p=lipSkin(u,t); u+=seamX(p[2])-p[0]; } return lipSkin(u,t); };
    const start=gapAt(0), z0=start[2]-.008; // it begins a little on the shell, where the other half of the line ends
    add('BOOT_GAP',pair(line([[seamX(z0),deckY(seamX(z0),z0),z0],...range(pick(26,12,6),(i,n)=>gapAt(2*i/(n-1)))],.0016,pick(5,4,3))),'black');
    // High brake lamp: short red cells in a black strip across the rear face, the same broken row as below.
    const on=(x,t,d)=>{ const u=uOfRidge(Math.abs(x)), p=lipSkin(u,t), n=lipNormal(u,t), q=p.map((v,i)=>v+n[i]*d); return x<0?S.mirror(q):q; };
    const strip=(a,b,t0,t1,d0,d1,r)=>loft(range(pick(Math.max(2,Math.ceil((b-a)/.04)),Math.max(2,Math.ceil((b-a)/.09)),2),(i,n)=>{ const x=lerp(a,b,i/(n-1)); return [[t0,d0],[t0,d1-r],[t0+.012,d1],[t1-.012,d1],[t1,d1-r],[t1,d0]].map(([t,d])=>on(x,t,d)); }));
    add('HIGH_LAMP_STRIP',strip(-.262,.262,1.37,1.53,-.003,.0022,.001),'glossBlack',null,{crease:30});
    const list=[[-.030,.030],[.040,.108],[.118,.140],[.150,.186],[.196,.250]];
    add('HIGH_BRAKE_LAMP',[...list,...list.slice(1).map(([a,b])=>[-b,-a])].map(([a,b])=>strip(a,b,1.405,1.495,0,.0044,.001)),'ledRed',null,{lamp:'brake',crease:30});
  }

  // ---- on the boot: the blade on six stands, and an upright fin on each rear corner --------------------------------------------------------
  // The rear edge of the blade is broken into pieces of different depth. [from, to, how far it reaches back]
  const TEETH=[[0,.092,.052],[.092,.172,.030],[.172,.300,.062],[.300,.382,.038],[.382,.500,.054]];
  function wing(detail) {
    const level={near:0,mid:1,far:2}[detail], pick=(...v)=>v[level], near=!level;
    const crest=x=>{ const [a,b,c]=ridgeAt(uOfRidge(Math.abs(x))); return { y:b, z:c }; };
    const surface=(x,z)=>{ // height of the skin at a place on the boot or the ducktail
      let u=uOfX(Math.min(x,.76)), k=0;
      for(let i=0;i<14;i++) { const [,jz]=joinAt(u), R=ridgeAt(u); if(z<jz) return deckY(x,z); k=clamp(k+(z-lipSkin(u,k)[2])/(R[2]-jz),0,1); u=clamp(u+x-lipSkin(u,k)[0],0,uEnd); }
      return lipSkin(u,k)[1];
    };
    // Section of the blade at x: thick nose, thin tail, slightly hollow below. t from the nose (0) to the tail (1).
    const NOSE=.082, tilt=.17, LIFT=.043, mid=x=>{ const c=crest(x); return (z)=>c.y+LIFT+(z-c.z)*tilt+1.1*(z-c.z)**2; };
    const SAME=.024, thick=t=>.0125*(2.0*Math.sqrt(t)*(1-t)**.8+.16)*.62, tOf=d=>(d+NOSE)/(NOSE+.05); // d: metres behind the crest
    const ds=pick([0,.012,.04,.10,.22,.40,.62,.80,1],[0,.03,.15,.5,1],[0,.12,1]).map(t=>lerp(-NOSE,SAME,t));
    // Up to SAME every section is alike, only the thin tail behind it is longer or shorter.
    const section=(x,back)=>{ const c=crest(x), y=mid(x), run=[...ds.map(d=>[d,thick(tOf(d))]),[back,.0012]]; return [...run.map(([d,h])=>[x,y(c.z+d)+h,c.z+d]),...run.slice().reverse().map(([d,h])=>[x,y(c.z+d)-h*.8,c.z+d])]; };
    const cols=TEETH.flatMap(([a,b,back])=>{ const n=pick(Math.max(2,Math.round((b-a)/.03)),3,2); return range(n,k=>[lerp(a,b,k/(n-1)),back]); });
    const span=[...cols.slice(1).reverse().map(([x,b])=>[-x,b]),...cols];
    add('WING_BLADE',loft(span.map(([x,b])=>section(x,b))),'carbon',null,{crease:32});
    // A low upright strip in the accent colour caps the rear edge of the longer pieces.
    const flap=(a,b,back)=>loft(range(pick(4,2,2),(i,n)=>{ const x=lerp(a,b,i/(n-1)), z=crest(x).z+back, y=mid(x)(z); return [[z-.0014,y-.0032],[z-.0014,y+.0074],[z-.0006,y+.0084],[z+.0018,y+.0084],[z+.0026,y+.0074],[z+.0026,y-.0032]].map(([c,h])=>[x,h,c]); }));
    const long=TEETH.filter(t=>t[2]>.05);
    add('WING_STRIPS',long.flatMap(([a,b,k])=>a?[flap(a+.001,b-.001,k),flap(-b+.001,-a-.001,k)]:[flap(-b+.001,b-.001,k)]),'paint',mint,{crease:40});
    // Six stands: a thin leaning plate, a foot on the skin and a shoe under the blade.
    const stands=[], feet=[], bolts=[];
    for(const k of [-1,1]) for(const X of [.070,.236,.430]) {
      const x=k*X, c=crest(X), y0=z=>surface(X,z), top=z=>mid(X)(z)-.0030, a=c.z-.080, b=c.z-.014, T=.0025;
      const web=S.rounded([[a,y0(a)-.002,.002],[b,y0(b)-.002,.002],[b+.006,(y0(b)+top(b))/2,.02],[b+.004,top(b+.004),.002],[a+.022,top(a+.022),.002],[a+.016,(y0(a)+top(a+.02))/2,.02]],pick(3,2,1));
      stands.push(board(web,[],2*T,([z,y,w])=>[x-T+w,y,z],pick(.0006,0,0)));
      const pad=(z0,z1,h,w)=>{ // a strip that follows the skin
        const rows=range(pick(5,3,2),(i,n)=>lerp(z0,z1,i/(n-1))); return loft(rows.map(z=>[[-w,-.0015],[w,-.0015],[w,h-.0008],[w-.0008,h],[-w+.0008,h],[-w,h-.0008]].map(([u,v])=>[x+u,surface(X+u*k,z)+v,z])));
      };
      feet.push(pad(a-.006,b+.004,.0034,.0105));
      // The shoe follows the underside of the blade: 2.5 mm of it stand out, the rest is inside.
      feet.push(loft(range(pick(5,3,2),(i,n)=>lerp(a+.018,b+.008,i/(n-1))).map(z=>[[-.0085,-.0025],[.0085,-.0025],[.0085,.0015],[-.0085,.0015]].map(([u,v])=>[x+u,mid(X+u*k)(z)-.8*thick(tOf(z-c.z))+v,z]))));
      if(near) {
        const slope=(f,z)=>S.unit([0,1,-(f(z+.004)-f(z-.004))/.008]);
        for(const z of [a+.003,b-.006]) for(const s of [-1,1]) bolts.push(bolt([x+s*.0062,surface(X+s*k*.0062,z)+.0032,z],slope(y0,z),.0021));
        for(const z of [a+.030,b+.001]) bolts.push(bolt([x,mid(X)(z)+thick(tOf(z-c.z)),z],slope(mid(X),z),.0030));
      }
    }
    add('WING_BRACKETS',stands,'alu',null,{crease:30});
    add('WING_SHOES',feet,'black',null,{crease:30});
    if(near) add('WING_BOLTS',bolts,'steel');
    // An end plate closes each end of the blade. Its upper edge climbs in steps to the rear.
    {
      const X=.5, c=crest(X), m=mid(X), P=(d,h)=>[c.z+d,m(c.z+d)+h], T=.0046, out=k=>([z,y,w])=>[k*(X-.0014+w),y,z];
      const steps=[[-.096,-.012,.010],[-.052,-.021,.014],[.030,-.028,.014],[.067,-.029,.008],[.067,.047,.004],[.036,.047,.003],[.036,.036,.003],[-.004,.036,.003],[-.004,.025,.003],[-.048,.025,.003],[-.048,.014,.004],[-.096,.014,.008]].map(([d,h,r])=>[...P(d,h),r]);
      const slots=level?[]:[[-.036,.050,-.0165],[-.010,.050,.0165]].map(([a,b,h])=>S.rounded([[...P(a,h-.0032),.003],[...P(b,h-.0032),.003],[...P(b,h+.0032),.003],[...P(a,h+.0032),.003]],3));
      add('WING_PLATES',[-1,1].map(k=>board(S.rounded(steps,pick(3,1,0)).map(p=>p.slice(0,2)),slots,T,out(k),pick(.0010,0,0))),GRAPHITE,null,{crease:30});
      if(level<2) add('WING_PLATE_CAPS',[-1,1].flatMap(k=>[[.0385,.0665,.047],[-.0015,.0315,.036],[-.0460,-.0085,.025]].map(([a,b,h])=>loft([[-.0019,-.0030],[-.0019,.0010],[-.0008,.0022],[T+.0008,.0022],[T+.0019,.0010],[T+.0019,-.0030]].map(([w,y])=>[[a,h+y],[b,h+y]].map(([d,q])=>out(k)([...P(d,q),w]))).reduce((r,[p,q])=>[[...r[0],p],[...r[1],q]],[[],[]])))),'paint',mint,{crease:40});
      if(near) add('WING_PLATE_BOLTS',[-1,1].flatMap(k=>[-.062,-.020,.022].map(d=>bolt(out(k)([...P(d,.0015),T+.0007]),[k,0,0],.0032))),'alu');
    }
    // Two stays with threads hold the blade on the boot lid, and a latch on each side holds the lid. It is the one from the bonnet.
    const lidUp=(x,z)=>{ const h=.004; return S.unit([-(surface(x+h,z)-surface(x-h,z))/(2*h),1,-(surface(x,z+h)-surface(x,z-h))/(2*h)]); };
    if(level<2) {
      const rods=[], hexes=[], pads=[];
      for(const k of [-1,1]) {
        const x=.333, c=crest(x), z0=c.z-.232, z1=c.z-.058, n=lidUp(x,z0), foot=[x,surface(x,z0),z0], low=S.add(foot,S.mul(n,.0125)), high=[x,mid(x)(z1)-.8*thick(tOf(z1-c.z))-.0095,z1];
        const s=stay([k*low[0],low[1],low[2]],[k*high[0],high[1],high[2]],[1,0,0],.0031,level,.0084); rods.push(s.rod); hexes.push(s.hex);
        // a pad with two ears on the lid, and two ears under the blade
        const flat=S.frame(S.mirror(foot).map((v,i)=>i||k<0?v:-v),S.unit(S.cross([k*n[0],n[1],n[2]],[1,0,0])),[1,0,0],[k*n[0],n[1],n[2]]);
        pads.push(plate(S.roundRect(.044,.030,.008,pick(4,2)),.0040,{bevel:.0008,place:([a,b,d])=>{ const p=flat([a,b,0]); p[1]=surface(Math.abs(p[0]),p[2]); return p.map((v,i)=>v+(i?n[i]:k*n[0])*(d-.0010)); }}));
        for(const e of [-1,1]) {
          pads.push(plate(S.rounded([[-.0085,.001,.001],[.0085,.001,.001],[.0062,.0185,.006],[-.0062,.0185,.006]],pick(4,2)),.0020,{place:([a,b,d])=>flat([a,e*(.0042+d),b])}));
          pads.push(plate(S.rounded([[z1-.009,high[1]+.0125,.001],[z1+.009,high[1]+.0125,.001],[z1+.0062,high[1]-.006,.006],[z1-.0062,high[1]-.006,.006]],pick(4,2)),.0020,{place:([z,y,d])=>[k*x+e*(.0042+d),y,z]}));
          if(near) pads.push(bolt(flat([e*.0155,0,.0024]),[k*n[0],n[1],n[2]],.0021));
        }
      }
      add('WING_STAYS',rods,'alu',null,{crease:40});
      add('WING_STAY_NUTS',hexes,'paint',mint,{crease:30});
      add('WING_STAY_PADS',pads,'black',null,{crease:30});
      const X=.412, Z=1.842, n=lidUp(X,Z), U=S.unit(S.cross(n,[0,0,1])), V=S.cross(U,n), W=V[2]<0?S.mul(V,-1):V, o=[X,surface(X,Z),Z];
      const lay=([a,b,h])=>{ const p=o.map((v,i)=>v+U[i]*a+W[i]*b); p[1]=surface(p[0],p[2]); return p.map((v,i)=>v+n[i]*h); };
      const pill=(w,h,r,b,d0,d1,bevel)=>plate(S.roundRect(w,h,r,pick(5,3)).map(([x,y])=>[x,y+b]),d1-d0,{bevel,steps:pick(2,1),back:false,place:([x,y,d])=>lay([x,y,d+d0])}).facing(n);
      add('BOOT_LATCHES',pair(pill(.034,.094,.011,0,-.001,.0024,.0010)),'gasket');
      add('BOOT_LATCH_LEVERS',pair(new Shape().add([pill(.022,.058,.005,-.010,.0022,.0056,.0012),...(level?[]:[.0400,-.0418].map(b=>bolt(lay([0,b,.0024]),n,.0017)))])),GRAPHITE);
      add('BOOT_LATCH_BUTTONS',pair(pill(.016,.011,.0045,.0275,.0022,.0050,.0010)),'paint',mint);
    }
    // A small riveted sign on the middle of the blade.
    if(level<2) {
      const w=.050, z0=crest(0).z-.012, h=.0078, g=new Shape(), n=S.unit([0,1,-tilt]), t0=tOf(-.012);
      const p=(x,z)=>[x,mid(x)(z)+thick(t0)+.0022,z], uv=(x,t)=>decal('wing',.5-x/(2*w),t);
      const N=4; range(N,i=>{ const a=lerp(-w,w,i/N), b=lerp(-w,w,(i+1)/N); g.quad(p(a,z0-h),p(b,z0-h),p(b,z0+h),p(a,z0+h),uv(a,0),uv(b,0),uv(b,1),uv(a,1)); });
      add('WING_BADGE',g.facing(n),'paint');
    }

    // Corner fins: a slim plate with three slots of different length, on an angle that is bolted to the skin.
    const A=[.694,1.792], B=[.642,1.985], L=Math.hypot(B[0]-A[0],B[1]-A[1]), dir=[(B[0]-A[0])/L,(B[1]-A[1])/L], side=[dir[1],-dir[0]];
    const place=([s,y,w])=>[A[0]+dir[0]*s+side[0]*w,y,A[1]+dir[1]*s+side[1]*w], ground=s=>surface(A[0]+dir[0]*s,Math.min(A[1]+dir[1]*s,1.984));
    const base=range(pick(9,5,3),(i,n)=>{ const s=lerp(0,L-.004,i/(n-1)); return [s,ground(s)-.004,0]; }), TOP=1.058;
    const outline=S.rounded([...base,[L+.012,ground(L-.004)+.022,.012],[L+.030,TOP-.030,.03],[L+.030,TOP,.010],[L-.060,TOP-.004,.050],[.055,ground(.055)+.040,.09],[-.012,ground(0)+.004,.006]],pick(4,3,2));
    const slot=(a,b,y)=>S.rounded([[a,y-.0048,.0045],[b,y-.0048,.0045],[b,y+.0048,.0045],[a,y+.0048,.0045]],pick(3,2,1));
    const slotsOf=level>1 ? [] : [slot(L-.050,L+.016,TOP-.0190),slot(L-.090,L+.012,TOP-.0390),slot(L-.066,L+.008,TOP-.0590)];
    const fins=board(outline,slotsOf,.0056,p=>place([p[0],p[1],p[2]-.0028]),pick(.0012,0,0));
    add('CORNER_FINS',pair(fins),GRAPHITE,null,{crease:30});
    const foot=(s0,s1)=>loft(range(pick(7,4,2),(i,n)=>lerp(s0,s1,i/(n-1))).map(s=>[[-.0110,-.0016],[.0110,-.0016],[.0110,.0022],[.0056,.0032],[.0052,.0110],[-.0052,.0110],[-.0056,.0032],[-.0110,.0022]].map(([w,h])=>{ const p=place([s,0,w]); return [p[0],surface(p[0],Math.min(p[2],1.984))+h,p[2]]; })));
    add('FIN_FEET',pair(foot(.020,L-.012)),'black',null,{crease:30});
    if(near) add('FIN_BOLTS',pair(new Shape().add([.034,.082,.130,.176].flatMap(s=>[-1,1].map(k=>{ const p=place([s,0,k*.0084]), q=[p[0],surface(p[0],Math.min(p[2],1.984))+.0022,p[2]]; return bolt(q,[.25,1,0],.0020); })))),'steel');
  }

  return { wing, tailEnd };
};
