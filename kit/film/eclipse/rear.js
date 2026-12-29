// Rear end of the Eclipse: tail skin with the plate recess, skirt corners, valance, lip of the
// boot lid, lamps, exhaust and wing.
// The tail is one skin. A point on it is given by s, metres along the plan line from the middle to
// the wheel arch, and v, the height. The side panels of shell.js end where it starts.
'use strict';
const S = require('../../delorean/textures/shapes');
const { Shape, curve, range, sheet, mix, lerp, smooth, clamp, loft, plate, circle } = S;
const { place: spotOn } = require('../../delorean/textures/sheet');
const { sideUV, decal } = require('../paint');
const { fuller, greenhouse } = require('../cabin');
const { skin, pierce, shaded, mirrored, artwork, read, fair } = require('./front');

module.exports = shape => {
  const { tail, add, pair, round, line } = shape;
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
  // Height of the shoulder, the pillar foot or the boot at any place.
  const deckY = (x,z) => {
    z=Math.min(z,tail);
    if(x<=G.belt(z)[0]) return G.skin(z,x).p[1];
    const arc=wide.shoulder(z), i=clamp(arc.findIndex(p=>p[0]<=x),1,arc.length-1), a=arc[i-1], b=arc[i];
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

  // ---- the rail: a ledge that runs round the whole tail, the skirt hangs under it --------------------------
  const byZ = list => s => { const [,x,z]=planAt(s); return read(list,x<.65 ? lerp(3,2.055,x/.65) : z)[1]; };
  const railY = byZ([[1.40,.350],[1.643,.356],[1.80,.370],[1.94,.383],[2.055,.387],[3,.384]]);
  const railOut = byZ([[1.40,.014],[1.643,.016],[1.75,.017],[1.86,.023],[1.95,.034],[2.02,.044],[2.055,.043],[2.4,.029],[3,.021]]);
  const bottomY = byZ([[1.40,.170],[1.643,.170],[1.714,.175],[1.838,.196],[1.944,.221],[2.02,.249],[2.06,.258],[3,.258]]);
  const LEDGE=.014, EDGE=.004;

  function base(s,v) { // the skin above the rail
    const [,x,z,tx,tz]=planAt(s), corner=smooth(.25,.70,x), [a,b]=outward(s);
    // It is never quite upright over a longer piece, a flat upright wall would mirror the horizon as a wavy line.
    const f=clamp((v-.50)/(edgeY(s)-.50),0,1.2)**lerp(5,3.2,corner), low=lerp(.022,.010,corner)*clamp((.50-v)/.10,0,1.5)**1.6;
    const own=[x+(tx-x)*f-a*low,v,z+(tz-z)*f-b*low], k=smooth(1.86,1.75,z);
    return k ? mix(own,[panelX(z,v),v,z],k) : own;
  }
  // Recess for the plate: nearly 5 cm deep under its brow. The side walls are steep under the brow and run
  // out softly further down, the brow swings up a little at its ends. Below lies a soft ledge.
  function recess(s,v) {
    const x=planAt(s)[1], b=.010*smooth(.20,.39,x)**2, down=smooth(.67,.55,v);
    const across=smooth(.410,lerp(.350,.305,down),x), foot=.014*smooth(.26,.39,x)**2;
    const ledge=.009*Math.exp(-(((v-.4835-foot)/.009)**2))*smooth(.405,.33,x);
    return across*smooth(.689+b,.665+b-.025*smooth(.33,.40,x),v)*smooth(.485+foot,.507+foot*2,v)*lerp(.032,.047,clamp((v-.50)/.15,0,1))-ledge;
  }
  // Scoop in the skirt behind the wheel: a steep front wall and a floor that comes out to the rear.
  function scoop(z,v) {
    const inside=smooth(.250,.257,v)*smooth(.337,.330,v)*smooth(1.808,1.822,z)*clamp((2.012-z)/.11,0,1);
    const brow=(y,from,to)=>Math.exp(-(((v-y)/.006)**2))*smooth(from,from+.03,z)*smooth(to,to-.05,z);
    return .030*inside-.006*brow(.3435,1.745,1.985)-.006*brow(.2435,1.79,2.0);
  }
  const lift = ([s,v]) => {
    s=Math.abs(s);
    const r=railY(s), from=r+LEDGE, [a,b]=outward(s);
    if(v>=from) { const p=base(s,v), d=recess(s,v); return [p[0]-a*d,p[1],p[2]-b*d]; }
    const p=base(s,from), o=railOut(s), z=planAt(s)[2];
    let d=o*smooth(0,LEDGE+EDGE,from-v);
    if(v<r-EDGE) d-=.030*smooth(1.80,2.0,z)*((r-EDGE-v)/.13)**1.7+scoop(z,v);
    return [p[0]+a*d,v,p[2]+b*d];
  };
  const normal = (s,v) => {
    s=Math.abs(s);
    const h=.0012, a=S.sub(lift([s+h,v]),lift([Math.max(0,s-h),v])), b=S.sub(lift([s,v+h]),lift([s,v-h]));
    return S.unit(S.cross(a,b));
  };
  const lit = (s,v,at=v) => [...lift([s,v]),...normal(s,at)];
  const over = (s,v,d) => { const n=normal(s,v), p=lift([s,v]).map((x,i)=>x+n[i]*d); return s<0 ? S.mirror(p) : p; };

  // ---- the lamps lie between the tail and the lip: x under the lamp, then the point of the upper edge -------
  const lampRows=[[0,0,.941,2.060],[.15,.15,.9405,2.057],[.288,.288,.935,2.047],[.40,.40,.929,2.031],[.50,.507,.9215,2.008],[.57,.585,.911,1.979],
    [.62,.630,.900,1.953],[.662,.660,.888,1.927],[.694,.688,.872,1.886],[.720,.712,.857,1.845],[.745,.739,.837,1.798],[.762,.758,.818,1.765],[.771,.770,.801,1.744],[.7765,.7765,.788,1.7355]];
  // The ridge of the lip above them, and where the skin of the shell ends, both for the same places.
  const ridgeRows=[[0,.995,2.063],[.15,.9935,2.060],[.288,.988,2.049],[.40,.977,2.031],[.509,.9625,2.006],[.588,.945,1.975],
    [.636,.928,1.948],[.668,.911,1.920],[.698,.892,1.879],[.723,.875,1.836],[.751,.853,1.788],[.771,.831,1.755],[.782,.812,1.7385],[.785,.795,1.7335]];
  const joinRows=[[0,1.90],[.15,1.90],[.288,1.90],[.40,1.90],[.50,1.90],[.572,1.885],
    [.612,1.862],[.645,1.836],[.675,1.805],[.702,1.776],[.729,1.750],[.751,1.7335],[.766,1.7255],[.775,1.7235]];
  for(const p of lampRows) p[1]+=give(p[3]);
  for(const p of ridgeRows) p[0]+=give(p[2]);
  for(const p of joinRows) p[0]+=give(p[1]);
  const last=lift([sTip,edgeY(sTip)]);
  const U=[], tops=[[-.15,-.15,.9405,2.058],...lampRows,[NaN,...last]];
  curve(tops.map(p=>p.slice(1)),6).slice(6).forEach((p,i)=>U.push([i?U[i-1][0]+Math.hypot(...S.sub(p,U[i-1].slice(1))):0,...p]));
  const uEnd=U.at(-1)[0], uAt=i=>U[Math.min(U.length-1,i*6)][0];
  const keyed = (rows,end) => { const list=curve([rows[1].map((v,i)=>i?v:-v),...rows,end],6).slice(6); return u=>read(list.map((p,i)=>[U[i][0],...p]),u).slice(1); };
  const upperAt = u => read(U,u).slice(1);
  const underS = keyed(lampRows.map(p=>[find(5,p[0])]),[sTip]);
  const lowerAt = u => { const s=underS(u)[0]; return lift([s,edgeY(s)]); };
  const ridgeAt = keyed(ridgeRows,last), joinAt = keyed(joinRows,[last[0],last[2]]);
  // A point of the lamp: u along it, w from the lower to the upper edge, d outwards.
  const face = (u,w,d=0) => {
    const h=.004, k=clamp(u,h,uEnd-h), a=mix(lowerAt(k-h),upperAt(k-h),.5), b=mix(lowerAt(k+h),upperAt(k+h),.5), l=Math.hypot(b[0]-a[0],b[2]-a[2]);
    const p=mix(lowerAt(u),upperAt(u),w), o=d+.005*4*w*(1-w)*smooth(uEnd,uEnd-.12,u);
    return u<1e-6 ? [0,p[1],p[2]+o] : [p[0]-(b[2]-a[2])/l*o,p[1],p[2]+(b[0]-a[0])/l*o];
  };
  const lampHeight = u => Math.hypot(...S.sub(upperAt(u),lowerAt(u)));
  const uOfX = x => read(U.map(p=>[p[1],p[0]]),x)[1];

  // ---- the lip of the boot lid and the skin beside it, from the shell over the ridge down to the lamps -------
  const lipAt = (u,t) => { // t 0 at the shell, 1 at the ridge, 2 at the lamp
    const [jx,jz]=joinAt(u), R=ridgeAt(u), Q=upperAt(u);
    if(t>2) { const s=underS(u)[0], [a,b]=outward(s); return [Q[0]-a*.012,Q[1]-.002,Q[2]-b*.012]; } // and one behind the lamps
    if(t<0) { // a short tongue under the shell, so that no gap shows between the two
      const p=lipAt(u,0), q=lipAt(u,.05), l=Math.hypot(...S.sub(q,p)), n=lipNormal(u,.01);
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
    return mix(R,Q,t-1);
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

  const lipNormal = (u,t) => {
    const h=.004, a=S.sub(lipSkin(Math.min(uEnd,u+h),t),lipSkin(Math.max(0,u-h),t)), b=S.sub(lipSkin(u,Math.min(2,t+.01)),lipSkin(u,Math.max(0,t-.01))), n=S.unit(S.cross(b,a));
    return u<1e-6 ? S.unit([0,n[1],n[2]]) : n;
  };

  // ---- openings of the panels in front, for shell.js ------------------------------------------------------------
  const seam=curve([[1.40,.640],[1.50,.656],[1.60,.667],[1.69,.676],[1.715,.680],[1.7285,.689],[TIP,.703]],5);
  const seamV = z => read(seam,z)[1];
  const cutLine=range(41,i=>{ const [x,z]=joinAt(uEnd*i/40); return [x,z]; });
  const sideCut=[...range(14,i=>{ const y=lerp(wheel.y,.6431,i/13); return [archZ(y)+.0005,y]; }),...seam.filter(p=>p[0]>archZ(.6431)+.004),[TIP,.7805],[2.4,.7805],[2.4,-.1],[archZ(0)+.0005,-.1]];
  const cutFront=shape.cut || (p=>p);
  const openings=[{path:[[-1,1.25],[1,1.25],[1,2.4],[-1,2.4]],flat:p=>[p[0],p[2]],near:p=>p[1]<.15&&p[2]>0},
    ...[-1,1].flatMap(k=>[
      {path:sideCut,flat:p=>[p[2],p[1]],near:p=>p[0]*k>.3&&p[2]>1.2},
      {path:S.ccw([...cutLine,[last[0]+.0008,TIP],[1.2,TIP],[1.2,2.4],[0,2.4]].map(([x,z])=>[k*x,z])),flat:p=>[p[0],p[2]],near:p=>p[2]>1.6&&p[1]>.5&&p[0]*k>-.2}])];
  shape.cut = piece => pierce(cutFront(piece),openings);

  function tailEnd(detail) {
    const level={near:0,mid:1,far:2}[detail], pick=(...v)=>v[level], near=!level;
    const across=(a,b,n)=>range(n,i=>lerp(a,b,i/n)), grid=(rows,out)=>loft(rows,{closed:false}).facing(out);
    const back=p=>[p[0]*.8,.1,1];
    const paint=(name,half,both=true)=>add(name,new Shape(),'paint',null,shaded(both?new Shape().add([half,mirrored(half)]):half,artwork(p=>p[2]<1.93&&Math.abs(p[0])>.56)));

    // ---- skin between the rail and the lamps. The rows below V are shared with the part beside the wheel. -------
    const V=seamV(TIP);
    const t0=pick([0,.010,.021,.033,.045,.056,.10,.19,.27,.297,.32,.345,.375,.42,.55,.72,.84,.875,.90,.925,.955,1],
      [0,.018,.036,.056,.17,.29,.32,.38,.6,.875,.92,.96,1],[0,.056,.33,.9,1]);
    const t1=pick([.2,.4,.58,.74,.88,1],[.35,.7,1],[.6,1]);
    const low=s=>railY(s)-EDGE;
    const IN=.630, sIn=sOfX(IN); // with the ledge outside of it the skirt ends at x .645
    const cols=[...across(0,pick(.27,.29,.31),pick(6,4,2)),...pick([.27,.285,.30,.315,.33,.345,.358,.370,.380,.389,.397,.405],[.29,.32,.35,.375,.395,.41],[.31,.38,.41]),...across(.42,IN,pick(7,4,2)),IN].map(sOfX);
    const turn=[...across(sIn,sOfZ(1.846),pick(19,7,3)),...pick([1.846,1.823,1.815,1.807,1.785,1.76],[1.846,1.826,1.806],[1.826]).map(sOfZ),sTip];
    const rear=[...cols,...turn.slice(1)];
    const inward=(s,v,d,y)=>{ const p=lift([s,v]), [a,b]=outward(s); return [p[0]-a*d,p[1]+y,p[2]-b*d]; };
    paint('TAIL',new Shape().add([
      grid(rear.map(s=>[...t0.map(t=>lit(s,lerp(low(s),V,t))),...t1.map(t=>lit(s,lerp(V,edgeY(s),t),lerp(V,edgeY(s)-.002,t))),[...inward(s,edgeY(s),.012,.002),...normal(s,edgeY(s)-.002)]]),back),
      grid(range(pick(13,6,3),(i,n)=>t0.map(t=>{ // beside the wheel, each row ends at the arch
        let v=lerp(low(sTip),V,t);
        for(let k=0;k<14;k++) { const z=archZ(v); v=lerp(low(sOfZ(z)),seamV(z),t); }
        const z=lerp(TIP,archZ(v),i/(n-1)), s=sOfZ(z);
        return lit(s,lerp(low(s),seamV(z),t));
      })),[1,0,0])]));

    // ---- skirt corners under the rail ---------------------------------------------------------------------------------
    const sEnd=v=>sOfZ(archZ(v));
    const beside=[...across(sTip,sOfZ(1.66),pick(3,2,1)),1];
    const block=[...turn.slice(0,-1),...beside];
    const fall=(s,t)=>{ // three groups of rows: down to the scoop, the scoop itself, and to the lower edge
      const a=low(s), d=bottomY(s), b=Math.min(a-.012,.346), c=Math.max(d+.006,.240);
      return t<=1 ? lerp(a,b,t) : t<=2 ? lerp(b,c,t-1) : lerp(c,d,t-2);
    };
    const falls=pick([0,.4,1,1.045,1.09,1.14,1.32,1.68,1.82,1.88,1.94,2,2.5,3],[0,1,1.1,1.2,1.5,1.8,1.93,2,3],[0,1,2,3]);
    const place=(s,t)=>{ if(s!==1) return [s,fall(s,t)]; let e=sEnd(.3); for(let k=0;k<6;k++) e=sEnd(fall(e,t)); return [e,fall(e,t)]; };
    const skirt=block.map(s=>falls.map(t=>place(s,t)));
    paint('REAR_SKIRTS',grid(skirt.map(c=>c.map(([s,v])=>lit(s,v))),back));
    const sL=sOfZ(1.665);
    // Every free edge turns inwards, so the skirt has a thickness from all sides.
    const end=skirt.at(-1), inner=skirt[0].map(([s,v])=>lift([s,v]));
    add('REAR_EDGES',pair(new Shape().add([
      grid(skirt.map(c=>c.at(-1)).map(([s,v])=>[[0,0],[.004,-.0035],[.012,-.004],[.045,.008]].map(([d,y])=>inward(s,v,d,y))),[0,-1,0]),
      grid(end.map(([s,v])=>{ const p=lift([s,v]); return [p,[p[0]-.004,p[1],p[2]-.0025],[p[0]-.05,p[1],p[2]-.0025]]; }),[0,0,-1]),
      // The inner end of the skirt is a wall beside the recess in the middle.
      grid(inner.map(p=>[p,[p[0]-.0015,p[1],p[2]-.004],[p[0]-.005,p[1],p[2]-.016],[p[0]-.022,p[1],p[2]-.15]]),[-1,0,.2])])),'paint',()=>[.5,.5],{crease:60});
    // From below one looks into the skirt, so it has an inner skin, a ceiling and the other side of its inner wall.
    const hollow=[...skirt.filter((c,i)=>i%pick(3,2,2)===0&&c[0][0]<sL),place(sL,0)&&falls.map(t=>place(sL,t))].map(c=>c.at(-1)).map(([s,v])=>[...[.004,.07,.36-v].map((y,i)=>{ const p=inward(s,v+y,[.040,.026,.030][i],0); return p; }),...(q=>[[.632,.362,Math.min(q[2],2.02)]])(inward(s,.36,.03,0))]);
    add('REAR_HOLLOWS',pair(grid(hollow.map(r=>r.map(p=>p)),p=>[.70-p[0],p[1]>.35?-1:-.1,1.80-p[2]])),'underbody');
    add('REAR_INNER_WALLS',pair(sheet([inner[0],inner.at(-1)].map(p=>[[p[0]-.001,p[1],p[2]-.012],[p[0]-.018,p[1],p[2]-.15]]),{out:[1,0,0]})),'underbody');
    // A panel closes the skirt behind the tyre. One sees it from behind under the raised lower edge.
    const liner=[0,.5,1].map(t=>[0,.35,.7,1].map(k=>{ const v=lerp(.345,lerp(.236,bottomY(sL)+.001,k),t), p=lift([sL,v]); return [lerp(.625,p[0]-.006,k),v,lerp(1.690,1.666,Math.min(1,k*1.5))]; }));
    add('REAR_LINERS',pair(sheet(liner,{out:[0,0,1]})),'paint',()=>[.5,.5]);
    add('REAR_LINER_BACKS',pair(sheet(liner.map(r=>r.map(p=>[p[0],p[1],p[2]-.006])),{out:[0,0,-1]})),'black');

    // ---- the middle under the rail: it falls back to the front, with a hole for the exhaust --------------------------------
    const floor=(x,y)=>read([[.17,1.905],[.185,1.915],[.20,1.922],[.27,1.984],[.315,2.022],[.34,2.038],[.36,2.048],[.376,2.054]],y)[1]-.10*x*x+.075*smooth(.54,.65,Math.abs(x))**2+.026*smooth(.218,.262,x)*smooth(.205,.27,y);
    const LID=.374;
    const knob=(x,y)=>[-.010,-.146].reduce((z,c)=>{ const r=((x-c)/.036)**2+((y-.337)/(y>.337?.034:.0175))**2; return r<1 ? z+.019*(1-r)**.75 : z; },0);
    const sag=([x,y])=>[x,y,floor(x,y)+(near?knob(x,y):0)];
    const litSag=p=>{ const h=.0015, a=S.sub(sag([p[0]+h,p[1]]),sag([p[0]-h,p[1]])), b=S.sub(sag([p[0],p[1]+h]),sag([p[0],p[1]-h])); return [...sag(p),...S.unit(S.cross(a,b))]; };
    const notch=[[.440,LID],[.4275,.3715],[.417,.366],[.4085,.357],[.402,.347],[.390,.336],[.380,.315],[.371,.297],[.362,.277],[.352,.264],[.340,.259],[.327,.2605],[.312,.270],[.298,.279],[.283,.2835],[.268,.281],[.257,.272],[.2515,.258],[.250,.235],[.249,.208],[.243,.194],[.230,.1885]].filter((p,i)=>near||i%pick(1,2,3)===0||i===21);
    const under=[[.175,.187],[0,.1935],[-.155,.200],[-.309,.207],[-.41,.214],[-.50,.2205],[-.605,.230],[-.637,.234]];
    const along=(path,step)=>path.flatMap((p,i)=>{ const q=path[i+1]; return q ? across(0,1,Math.max(1,Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/step))).map(t=>mix(p,q,t)) : [p]; });
    const step=pick(.03,.07,.15), hem=along([...notch,...under],step);
    const rim=[...hem,...along([[-.637,.234],[-.637,LID]],step).slice(1),...along([[-.637,LID],[.440,LID]],step).slice(1,-1)];
    const spots=[...range(pick(35,14,6),(i,n)=>range(pick(5,3,2),(j,m)=>[lerp(-.63,.40,i/(n-1)),lerp(.20,.365,(j+.5)/m)])).flat(),
      ...(near?[-.010,-.146].flatMap(c=>[[0,.337],...[.5,.86,1.05].flatMap(r=>circle(r,12).map(([a,b])=>[a,b]))].map(([a,b])=>b===.337?[c,b]:[c+a*.036,.337+b*(b>0?.034:.0175)])):[])];
    paint('LOWER_VALANCE',skin({rim,spots,lift:litSag,gap:pick(.004,.012,.03)}).facing([0,.3,1]),false);
    // Under the rail the skin goes back to that part.
    const brow=[...cols.slice(1).reverse().map(s=>[-s,s]),...cols.map(s=>[s,s])];
    const lipUnder=brow.map(([way,s])=>[[0,0],[.003,-.0045],[.010,-.0070]].map(([d,y])=>inward(s,low(s),d,y)).concat([(()=>{ const x=Math.min(lift([s,low(s)])[0],.64); return [x,LID-.0005,floor(x,LID)]; })()]).map(p=>way<0?S.mirror(p):p));
    // The upper outer corner of the hole for the exhaust is round too.
    const zC=lift([sIn,.36])[2]-.004, web=S.ccw([[.6455,.384],[.610,.384],[.610,.3745],...range(pick(7,4,3),(i,n)=>{ const a=Math.PI/2*i/(n-1); return [.611+.0345*Math.sin(a),.339+.0345*Math.cos(a)]; })]);
    add('REAR_LIP',new Shape().add([grid(lipUnder,[0,-1,0]),plate(web,.030,{place:([x,y,d])=>[x,y,zC-.015+d]})]),'paint',()=>[.5,.5],{crease:70});
    add('VALANCE_EDGE',grid(hem.map(p=>{ const q=sag(p); return [q,[q[0],q[1]+.002,q[2]-.006],[q[0],q[1]+.004,q[2]-.022]]; }),p=>[p[0]>.2?1:0,-1,0]),'paint',()=>[.5,.5]);
    // Dark room behind the hole and a dark floor to the front, so that one never sees through.
    const wall=1.70, room=[
      sheet([[.20,LID+.0008],[.645,LID+.0008]].map(([x,y])=>[[x,y,2.06-.08*x],[x,y,wall]]),{out:[0,-1,0]}),
      sheet([[-.66,.225],[-.55,.205],[-.40,.18],[.40,.18],[.55,.205],[.66,.225]].map(([x,y])=>[[x,.40,wall],[x,y,wall]]),{out:[0,-.2,1]}),
      sheet([-.51,.51].map(x=>[[x,.195,wall],[x,.158,1.60],[x,.0925,1.25]]),{out:[0,-1,0]}),
      ...[-1,1].flatMap(k=>[0,.003].map(d=>sheet([.40,.235].map(y=>[[k*(.612+d),y,1.90],[k*(.655+d),y,wall]]),{out:[d?k:-k,0,0]}))),
      sheet(along([notch.at(-1),...under],pick(.06,.12,.4)).map(p=>{ const q=sag(p); return [[q[0],q[1]+.004,q[2]-.021],[q[0],lerp(.18,.225,smooth(.40,.66,Math.abs(q[0]))),wall]]; }),{out:[0,-1,0]}),
      sheet([[.2505,.36],[.2505,.19]].map(([x,y])=>[[x,y,floor(x,y)-.02],[x,y,wall]]),{out:[1,0,0]})];
    add('REAR_CAVITY',new Shape().add(room),'dark');
    if(near) add('VALANCE_HOOKS',[-.010,-.146].map(c=>plate(circle(1,12).map(([a,b])=>[c+a*.012,.3185+b*.0032]),.002,{place:([x,y,d])=>[x,y,floor(x,y)+.0045+d]})),'dark');

    // ---- lip of the boot lid -----------------------------------------------------------------------------------------------------
    const us=[...across(0,uAt(4),pick(12,6,3)),...across(uAt(4),uEnd,pick(20,12,5)),uEnd-.002];
    const ts=pick([-1,0,.3,.55,.78,.92,.97,1.03,1.12,1.24,1.4,1.65,2,3],[-1,0,.4,.8,.95,1.05,1.25,1.6,2,3],[-1,0,.9,1.2,2,3]);
    const lipLit=(u,t)=>[...lipSkin(u,t),...lipNormal(u,clamp(t,0,2))];
    paint('BOOT_LIP',grid(us.map(u=>ts.map(t=>lipLit(u,t))),[.3,1,.4]));
    // Gap between boot lid and wing, from the shell down to the lamps.
    const gapU=t=>uOfX(lerp(.519,.507,clamp(t,0,1)));
    add('BOOT_GAP',pair(line(range(pick(17,9,5),(i,n)=>{ const t=2*i/(n-1); return lipSkin(gapU(t),t); }),.0016,pick(5,4,3))),'black');
    add('TAIL_SEAM',pair(new Shape().add(line([...seam.filter(p=>p[0]>1.435).filter((p,i)=>near||i%pick(1,3,5)===0),[TIP,.72],[TIP,.75],[TIP,.7805]].map(([z,y])=>[panelX(z,y)+.0003,y,z]),.0019,pick(5,4,3)))),'black');

    lamps(pick,across,grid);
    pocket(pick,near);

    // ---- artwork ---------------------------------------------------------------------------------------------------------------------
    const stamp=(name,cell,s0,s1,v0,v1)=>{ // s0 is the end where the picture starts, seen from behind
      const n=pick(15,8,5), k=pick(5,3,2), g=new Shape(), p=range(n,i=>range(k,j=>over(lerp(s0,s1,i/(n-1)),lerp(v1,v0,j/(k-1)),.0022))), uv=(i,j)=>decal(cell,i/(n-1),j/(k-1));
      for(let i=0;i<n-1;i++) for(let j=0;j<k-1;j++) g.quad(p[i][j],p[i][j+1],p[i+1][j+1],p[i+1][j],uv(i,j),uv(i,j+1),uv(i+1,j+1),uv(i+1,j));
      add(name,g.facing([0,0,1]),'paint');
    };
    stamp('REAR_SCRIPT','rear',.2065,-.2000,.4005,.4647);
    stamp('REAR_SCRIPT_LEFT','second',sOfX(.672),sOfX(.369),.4077,.4518);
    stamp('REAR_SCRIPT_RIGHT','third',-sOfX(.434),-sOfX(.733),.4050,.4595);

    exhaust(pick);
  }

  // ---- lamps ------------------------------------------------------------------------------------------------------------------------------
  function lamps(pick,across,grid) {
    const out=p=>[p[0]*.8,.1,1], mid=uAt(2), gap=.0045;
    // Black frame behind everything, it shows as a line all round the lenses.
    const us=[...across(0,uAt(5),pick(10,5,3)),...across(uAt(5),uEnd,pick(22,10,5)),uEnd-.001];
    add('TAIL_BLACK',pair(grid(us.map(u=>[[0,-.0005],[.03,-.006],[.5,-.009],[.97,-.006],[1,-.0005]].map(([w,d])=>face(u,w,d))),out)),'black');
    // A rubber line runs along the frame at the top and at the bottom.
    const rim=us.filter(u=>u<uEnd-.03), trim=(w,d)=>{ const p=rim.map(u=>face(u,w(u),d)); return line([...p.slice(1).reverse().map(S.mirror),...p],.0016,pick(4,3,3)); };
    add('LAMP_GASKET',[trim(u=>1-.0055/lampHeight(u),-.0035),trim(u=>.0060/lampHeight(u),-.0035)],'gasket');

    // A lens between two places along the lamp, with round edges that turn back into the frame.
    const LOW=.0125, HIGH=.0105;
    const lens=(from,to,rows,d,n)=>{
      const m=rows.length, at=(v,w)=>typeof v==='function'?v(w):v, own=w=>{ const a=at(from,w), b=at(to,w); return [a,a+.0018,...across(a+.006,b-.006,n),b-.006,b-.0018,b]; };
      const lists=rows.map(own), k=lists[0].length;
      return grid(range(k,i=>range(m,j=>{
        const u=lists[j][i], h=lampHeight(u), a=LOW/h, b=1-HIGH/h, side=[0,.0036,...Array(k-4).fill(.005),.0036,0][i];
        return face(u,a>b?(a+b)/2:lerp(a,b,rows[j]),d-.005+Math.min(side,j===0||j===m-1?0:j===1||j===m-2?.0036:.005));
      })),out);
    };
    const SPLIT=[[0,.795],[.3,.772],[.5,.752],[.7,.733],[.85,.708],[1,.672]]; // the curved line: height, place along the lamp
    const rows=pick([0,.02,.07,.25,.5,.75,.93,.98,1],[0,.03,.5,.97,1],[0,.5,1]), tipU=(()=>{ let a=uAt(8), b=uEnd; for(let i=0;i<30;i++) { const m=(a+b)/2; if(lampHeight(m)>LOW+HIGH+.0015) a=m; else b=m; } return a; })();
    const middle=[...across(0,mid-gap-.006,pick(6,3,2)),mid-gap-.006,mid-gap-.0018,mid-gap];
    const half=grid(middle.map((u,i)=>{ const h=lampHeight(u), a=LOW/h, b=1-HIGH/h, k=middle.length-1-i, side=k===0?0:k===1?.0036:.005, m=rows.length; return range(m,j=>face(u,lerp(a,b,rows[j]),-.0035+Math.min(side,j===0||j===m-1?0:j===1||j===m-2?.0036:.005))); }),out);
    add('LIGHTBAR',pair(half),'red');
    // The side lamp: the brake part beside the middle, the long tail lamp, and behind a curved line the reflector round the corner.
    const split=w=>read(SPLIT,w)[1], box=uOfX(.456);
    add('TAIL_LAMPS',pair(lens(box,split,rows,.0015,pick(11,6,3))),'ledRed',null,{lamp:'tail'});
    add('TAIL_STOP',pair(lens(mid+gap,box,rows,.0015,pick(4,2,1))),'ledRed',null,{lamp:'brake'});
    add('TAIL_REFLECTORS',pair(lens(split,tipU,rows,.0015,pick(10,5,3))),'ledRed',null,{lamp:'tail'});
    // Dark posts between the lenses, and the lock in the middle.
    const post=(u,r)=>line(range(pick(5,3,2),(i,n)=>face(u,lerp(.05,.95,i/(n-1)),-.0015)),r,pick(6,4,3));
    add('LENS_DIVIDERS',pair(post(mid,.0034)),'black');
    const lock=face(0,.72,.004), barrel=(r,h)=>S.lathe([[-.004,r],[h,r],[h+.0015,r-.0015],[h+.0015,.0001]],pick(16,10,6),{place:([x,y,z])=>[lock[0]+y,lock[1]+z,lock[2]+x]});
    add('LAMP_LOCK',barrel(.0105,.001),'black');
    if(pick(1,0,0)) add('LAMP_LOCK_CORE',barrel(.0065,.0025),'chrome');
  }

  // ---- plate recess: reverse lamps, plate lamps and the smooth cover over the plate holes ----------------------------------------------------
  function pocket(pick,near) {
    // Everything here is placed in the view from behind and lies on the skin.
    const on=(x,y,d)=>over(Math.sign(x)*sOfX(Math.abs(x)),y,d), seg=pick(32,16,8);
    const oval=(k,x,rx,ry,turn=.16)=>circle(1,seg).map(([a,b])=>{ const p=Math.sign(a)*Math.abs(a)**.92*rx, q=Math.sign(b)*Math.abs(b)**.92*ry; return [k*(x+p*Math.cos(turn)-q*Math.sin(turn)),.5955+p*Math.sin(turn)*.4+q]; });
    const rings=(k,list)=>loft(list.map(([rx,ry,d])=>oval(k,.2285,rx,ry).map(([x,y])=>on(x,y,d))),{caps:false}).facing([0,0,1]);
    for(const k of [-1,1]) {
      add('REVERSE_TRIM_'+k*.218,rings(k,[[.0450,.0380,-.001],[.0449,.0379,.0030],[.0440,.0370,.0042],[.0428,.0358,.0040],[.0420,.0350,.002]]),'alloy');
      add('REVERSE_'+k*.218,rings(k,pick([[.0420,.0350,.002],[.0415,.0345,.0060],[.0395,.0325,.0085],[.030,.0245,.0115],[.015,.0125,.0130],[.0001,.0001,.0133]],[[.0420,.0350,.002],[.0405,.0335,.0075],[.025,.02,.012],[.0001,.0001,.013]],[[.0420,.0350,.002],[.038,.031,.008],[.0001,.0001,.012]])),'lens',p=>spotOn('headlamp',clamp(.5+(Math.abs(p[0])-.2285)/.09,.1,.9),clamp(.5-(p[1]-.5955)/.08,.1,.9)),{lamp:'reverse'});
    }
    if(near) {
      // Fine ribs across the clear glass, and the round screw at its top.
      const ribs=[], screws=[];
      for(const k of [-1,1]) {
        for(let j=-6;j<=6;j++) { const y=.5955+j*.0046, w=.036*Math.sqrt(Math.max(0,1-((y-.5955)/.033)**2)); ribs.push(S.tube(range(5,i=>{ const a=lerp(-w,w,i/4), r=Math.hypot(a/.0415,(y-.5955)/.0345); return on(k*(.2285+a),y,.0133-.006*r*r+.0002); }),.0009,{seg:3,caps:false})); }
        screws.push(S.lathe([[0,.0034],[.0022,.003],[.0026,.0001]],8,{place:([x,y,z])=>{ const o=on(k*.2285,.6215,.0085); return [o[0]+y,o[1]+z,o[2]+x]; }}));
      }
      add('REVERSE_RIBS',ribs,'mirrorGlass',null,{lamp:'reverse'});
      add('REVERSE_SCREWS',screws,'iron');
      // Two small screws, and the joints of the cover in the middle.
      add('PLATE_SCREWS',[.0985,-.0905].map(x=>S.lathe([[0,.0052],[.002,.0046],[.003,.0001]],10,{place:([a,b,c])=>{ const o=on(x,.6395,0); return [o[0]+b,o[1]+c,o[2]+a]; }})),'chrome');
      add('PLATE_JOINTS',[-.1715,.1715].map(x=>line(range(6,i=>on(x,lerp(.506,.644,i/5),-.0004)),.0012,4)),'paint',()=>[.5,.5]);
    }
    // The plate lamps hang under the brow.
    add('PLATE_LIGHTS',[.0635,-.0605].map(x=>round(.052,.0125,.030,x,.6585,2.080,.003)),'white');
  }

  // ---- exhaust: a flat polished silencer with one round pipe ------------------------------------------------------------------------------------
  function exhaust(pick) {
    const n=pick(40,20,10), can=[.488,.297], hole=[.500,.301], end=2.120;
    const ovalRow=(k,z)=>circle(1,n).map(([a,b])=>[can[0]+a*.099*k,can[1]+b*.0635*k,z]), ringRow=(r,z)=>circle(1,n).map(([a,b])=>[hole[0]+a*r,hole[1]+b*r,z]);
    const cap=(t,z)=>ovalRow(1,z).map((p,i)=>mix(p,ringRow(.0520,z)[i],t));
    add('EXHAUST',loft([ovalRow(1,1.71),ovalRow(1,2.030),ovalRow(.995,2.040),cap(.10,2.0475),cap(.45,2.0555),cap(.85,2.0600),ringRow(.0520,2.0615),ringRow(.0520,end-.004),ringRow(.0515,end-.001),ringRow(.0498,end),ringRow(.0480,end-.001),ringRow(.0470,end-.004),ringRow(.0470,end-.010)]
      .filter((r,i)=>pick(1,![4,8].includes(i),![2,4,7,8,10].includes(i))),{caps:false}),'polish');
    add('TIP_LIP',loft([ringRow(.0515,end-.0085),ringRow(.0528,end-.0070),ringRow(.0532,end-.005),ringRow(.0528,end-.003),ringRow(.0510,end-.0015)],{caps:false}).facing(p=>[p[0]-hole[0],p[1]-hole[1],0]),'chrome');
    add('EXHAUST_DARK',new Shape().add([loft([ringRow(.0468,end-.008),ringRow(.0468,end-.16)],{caps:false}).flip(),plate(circle(.0468,n),.002,{place:([a,b,d])=>[hole[0]+a,hole[1]+b,end-.162+d]})]),'dark');
  }

  // ---- wing ---------------------------------------------------------------------------------------------------------------------------------------
  function wing(detail) {
    const level={near:0,mid:1,far:2}[detail], pick=(...v)=>v[level], span=.703, STAND=.336;
    // A wing section from its nose to its tail: thick in front, thin behind, hollow below.
    const foil=(nose,end,thick,camber)=>{
      const l=Math.hypot(end[0]-nose[0],end[1]-nose[1]), a=(end[0]-nose[0])/l, b=(end[1]-nose[1])/l, half=t=>thick*(2.6*Math.sqrt(t)*(1-t)**.9+.10*(1-t)+.05);
      const ts=pick([0,.015,.05,.12,.25,.42,.62,.82,1],[0,.05,.2,.5,1],[0,.15,1]), at=(t,s)=>{ const h=-camber*4*t*(1-t)+s*half(t)*.5; return [nose[0]+a*t*l-b*h,nose[1]+b*t*l+a*h]; };
      return [...ts.map(t=>at(t,1)),...ts.slice().reverse().map(t=>at(t,-1))];
    };
    const element=section=>loft([-span,span].map(x=>section.map(([z,y])=>[x,y,z])));
    const mainFoil=foil([1.806,1.099],[2.004,1.130],.020,.010), flapFoil=foil([1.976,1.157],[2.120,1.202],.013,.002);
    add('WING_MAIN',element(mainFoil),'paint',()=>decal('wing',.012,.5),{crease:40});
    add('WING_FLAP',element(flapFoil),'paint',()=>decal('wing',.012,.5),{crease:40});
    // End plates, read from the photo of the side.
    const outline=S.rounded([[1.797,1.047,.020],[2.098,1.047,.030],[2.135,1.100,.05],[2.137,1.190,.05],[2.118,1.240,.030],[2.085,1.238,.02],[1.818,1.160,.030],[1.791,1.132,.02]],pick(5,3,2));
    add('WING_ENDS',pair(plate(outline,.008,{bevel:.0018,steps:pick(2,1,1),place:([z,y,d])=>[span+d,y,z]})),'paint',()=>decal('apr',.03,.5),{crease:14});
    const mark=[[1.968,1.1285],[2.118,1.1285],[2.118,1.0785],[1.968,1.0785]];
    add('WING_MARK',[-1,1].map(k=>{ const p=mark.map(([z,y])=>[k*(span+.0102),y,z]), uv=([,y,z])=>decal('apr',.5+k*(z-2.043)/.161,(1.1285-y)/.05); return new Shape().quad(...p,...p.map(uv)).facing([k,0,0]); }),'paint');
    if(level<2) {
      const w=.093, rows=pick([.97,.81,.65,.50],[.97,.50],[]), g=new Shape();
      rows.slice(1).forEach((t,i)=>{ const p=(x,k)=>[x,...below(flapFoil,k)], q=k=>(.97-k)/.47; g.quad(p(w,rows[i]),p(-w,rows[i]),p(-w,t),p(w,t),decal('wing',0,q(rows[i])),decal('wing',1,q(rows[i])),decal('wing',1,q(t)),decal('wing',0,q(t))); });
      add('WING_BADGE',g.facing([0,-.3,1]),'paint');
    }

    // Stands: a thin plate with two slots, on small feet.
    const foot=(x,z)=>{ const u=uOfX(x), R=ridgeAt(u), [,jz]=joinAt(u); return z<jz ? deckY(x,z) : lipAt(u,clamp((z-jz)/(R[2]-jz),0,1))[1]; };
    const yF=foot(STAND,1.80), yR=foot(STAND,2.0), lump=(w,h,d,x,y,z,r)=>S.box(w,h,d,{bevel:r,steps:1,place:S.move(x,y,z)});
    const seat=z=>below(mainFoil,(z-1.806)/.198)[0]; // height of the lower side of the main element
    const web=S.ccw(S.rounded([[1.787,yF+.002,.004],[2.008,yR+.002,.004],[2.006,1.030,.02],[1.993,seat(1.993)+.003,0],[1.93,seat(1.93)+.003,0],[1.866,seat(1.866)+.003,0],[1.842,1.050,.02]],3));
    const slots=[[[1.879,1.063,.004],[1.984,1.071,.004],[1.985,1.036,.004],[1.866,1.049,.004]],[[1.850,1.035,.004],[1.987,1.019,.004],[1.988,1.0045,.004],[1.832,1.008,.004]]].map(p=>S.ccw(S.rounded(p,2)));
    // The plate is cut upright through both slots, so that each half is a plain outline without a hole.
    const CUT=1.93, part=(path,k)=>{ // the points of a closed outline on one side of the cut, with both places where it crosses
      const n=path.length, at=i=>path[(i+n)%n], start=range(n,i=>i).find(i=>(at(i)[0]-CUT)*k>0&&(at(i-1)[0]-CUT)*k<=0), cross=(a,b)=>mix(a.slice(0,2),b.slice(0,2),(CUT-a[0])/(b[0]-a[0])), out=[cross(at(start-1),at(start))];
      let i=start; for(;(at(i)[0]-CUT)*k>0;i++) out.push(at(i).slice(0,2));
      return [...out,cross(at(i-1),at(i))];
    };
    const halves=[-1,1].map(k=>{ const [upper,lower]=slots.map(h=>part(h,k).reverse()), ring=part(web,k); return S.ccw(k<0 ? [...ring,...lower,...upper] : [...ring,...upper,...lower]); });
    const stands=[], feet=[], clamps=[], bolts=[];
    for(const k of [-1,1]) {
      const x=k*STAND, T=.004;
      for(const d of [-T,T]) for(const h of halves) { const g=new Shape(), at=i=>[x+d,h[i][1],h[i][0]]; for(const [a,b,c] of S.triangles(h)) g.tri(at(a),at(b),at(c)); stands.push(g.facing([d,0,0])); }
      for(const [path,way] of [[web,1],...slots.map(h=>[h,-1])]) path.forEach((p,i)=>{ const q=path[(i+1)%path.length]; stands.push(new Shape().quad([x-T,p[1],p[0]],[x+T,p[1],p[0]],[x+T,q[1],q[0]],[x-T,q[1],q[0]]).facing([0,way*(p[0]-q[0]),way*(q[1]-p[1])])); });
      for(const [z,y] of [[1.800,yF],[1.995,yR]]) {
        const tilt=(foot(STAND,z+.012)-foot(STAND,z-.012))/.024;
        feet.push(lump(.068,.006,.030,0,0,0,.0015).map(p=>[x+p[0],y+.0028+p[1]+p[2]*tilt,z+p[2]]), lump(.022,.026,.026,x,y+.015,z,.002));
        if(!level) for(const e of [-.025,.025]) bolts.push(S.lathe([[0,.0055],[.004,.0055],[.005,.0045],[.005,.0001]],6,{place:([a,b,c])=>[x+e+b,y+.0055+a,z+c]}));
      }
      for(const z of [1.885,1.975]) clamps.push(lump(.038,.008,.024,x,seat(z)-.002,z,.0015));
      if(!level) for(const [z,y] of [[1.876,1.107],[1.941,1.110],[1.994,1.164],[2.060,1.165]]) bolts.push(S.lathe([[0,.0065],[.0025,.0062],[.0042,.004],[.0046,.0001]],10,{place:([a,b,c])=>[k*(span+.008+a),y+b,z+c]}).facing([k,0,0]));
    }
    add('WING_BRACKETS',new Shape().add(stands),'alu',null,{crease:40});
    add('WING_SHOES',feet,'polish');
    add('WING_DETAILS',clamps,'polish');
    if(bolts.length) add('WING_BOLTS',bolts,'chrome');
    // Point on the lower side of a section, t from the nose to the tail, just outside of the skin.
    function below(section,t) {
      const n=section.length/2, list=section.slice(n).reverse(), i=clamp(Math.floor(t*(n-1)),0,n-2), a=list[i], b=list[i+1], f=t*(n-1)-i, d=[b[0]-a[0],b[1]-a[1]], l=Math.hypot(...d);
      const p=mix(a,b,f); return [p[1]-d[0]/l*.0012,p[0]+d[1]/l*.0012];
    }
  }

  return { wing, tailEnd };
};
