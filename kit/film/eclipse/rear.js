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
const { skin, pierce, shaded, mirrored, artwork, read, fair, inside, onto, screw, bolt, woven } = require('./front');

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
    const a=planAt(Math.abs(s-.012)), b=planAt(s+.012), x=s<.012 ? -a[1] : a[1], l=Math.hypot(b[1]-x,b[2]-a[2]);
    return [-(b[2]-a[2])/l,(b[1]-x)/l];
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
    // Above the body line it leans in a little as well, so the light changes at that line and nowhere else.
    const lean=low+.030*Math.max(0,v-.50)*(1-Math.min(1,f)), own=[x+(tx-x)*f-a*lean,v,z+(tz-z)*f-b*lean], k=smooth(1.86,1.75,z);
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
  // The body line: the lower edge of the recess goes on to both sides as a step round the corners and runs out before
  // the wheel. Under it the bumper stands out by STEP.
  const STEP=.0085, lineY = s => { const [,x,z]=planAt(s); return .4835+.014*smooth(.26,.39,x)**2-.012*smooth(2.02,1.80,z); };
  const stepOut = (s,v) => { const [,x,z]=planAt(s), h=v-lineY(s); return h>.0075 ? 0 : STEP*smooth(.355,.425,x)*smooth(1.775,1.90,z)*smooth(.0060,-.0045,h)*lerp(.45,1,smooth(-.055,0,h)); };
  // Scoop in the skirt behind the wheel: a steep front wall and a floor that comes out to the rear.
  function scoop(z,v) {
    const inside=smooth(.250,.257,v)*smooth(.337,.330,v)*smooth(1.808,1.822,z)*clamp((2.012-z)/.11,0,1);
    const brow=(y,from,to)=>Math.exp(-(((v-y)/.006)**2))*smooth(from,from+.03,z)*smooth(to,to-.05,z);
    return .030*inside-.006*brow(.3435,1.745,1.985)-.006*brow(.2435,1.79,2.0);
  }
  const lift = ([s,v]) => {
    s=Math.abs(s);
    const r=railY(s), from=r+LEDGE, [a,b]=outward(s);
    if(v>=from) { const p=base(s,v), d=recess(s,v)-stepOut(s,v); return [p[0]-a*d,p[1],p[2]-b*d]; }
    const p=base(s,from), step=stepOut(s,from), o=railOut(s)+step*smooth(-.02,LEDGE,v-r), z=planAt(s)[2];
    // It starts from the skin above it, which still stands out by the step there. Without that the skin jumps back 4 mm
    // and looks at the ground, like a torn slit in the paint.
    let d=lerp(step,o,smooth(0,LEDGE+EDGE,from-v));
    if(v<r-EDGE) d-=.030*smooth(1.80,2.0,z)*((r-EDGE-v)/.13)**1.7+scoop(z,v);
    return [p[0]+a*d,v,p[2]+b*d];
  };
  const normal = (s,v) => {
    s=Math.abs(s);
    const h=.0012, before=s<h ? S.mirror(lift([h-s,v])) : lift([s-h,v]), a=S.sub(lift([s+h,v]),before), b=S.sub(lift([s,v+h]),lift([s,v-h]));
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
    // At far one column lies right at the end of the artwork, and the body line stands 3 mm further back there.
    const paint=(name,half,both=true)=>add(name,new Shape(),'paint',null,shaded(both?new Shape().add([half,mirrored(half)]):half,artwork(p=>p[2]<pick(1.93,1.93,1.934)&&Math.abs(p[0])>.56)));

    // ---- skin between the rail and the lamps. The rows below V are shared with the part beside the wheel. -------
    const low=s=>railY(s)-EDGE;
    // Rows of the net from the rail to V. They follow the body line A and the brow of the recess B, where the light changes.
    // Between them the side walls of the recess lean inwards. With few rows the sun draws a jagged streak on them.
    const rowsAt=(s,top)=>{ const a=low(s), A=lineY(s), B=.677+.010*smooth(.20,.39,planAt(s)[1])**2, from=(q,l)=>l.map(d=>q+d), part=(p,q,l)=>l.map(k=>lerp(p,q,k));
      return [...from(a,pick([0,.0030,.0068,.0106,.0145,.0180,.0260],[0,.0060,.0120,.0180],[0,.0180])),...part(a+.030,A-.026,pick([.33,.70],[.5],[])),...from(A,pick([-.022,-.014,-.0085,-.0045,-.0010,.0025,.0060,.0100,.0150,.0210,.0280,.0370],[-.016,-.0045,.0020,.0070,.0180,.0320],[-.006,.007,.024])),
        ...part(A+.040,B-.030,pick(range(11,i=>(i+1)/12),[.2,.4,.6,.8],[.5])),...from(B,pick([-.0260,-.0200,-.0150,-.0110,-.0070,-.0030,.0010,.0050,.0090],[-.022,-.012,-.003,.008],[-.018,.006])),top]; };
    const V=seamV(TIP), rows0=rowsAt(sTip,V), t0=rows0.map(v=>(v-rows0[0])/(V-rows0[0]));
    const t1=pick([.15,.3,.45,.6,.75,.88,1],[.35,.7,1],[.6,1]);
    const IN=.630, sIn=sOfX(IN); // with the ledge outside of it the skirt ends at x .645
    const cols=[...across(0,pick(.27,.29,.31),pick(6,4,2)),...pick([.27,.283,.295,.303,.310,.316,.321,.3255,.330,.334,.338,.342,.346,.351,.357,.364,.371,.378,.384,.390,.396,.402,.408,.415],[.29,.31,.33,.35,.37,.385,.40,.415],[.31,.38,.41]),...across(.426,IN,pick(8,4,2)),IN].map(sOfX);
    // The artwork of the side ends at z 1.93. With few columns one has to lie right there, or a ring on it is cut off early.
    const turn=[...(near?across(sIn,sOfZ(1.846),19):[...across(sIn,sOfZ(1.929),pick(0,4,2)),...across(sOfZ(1.929),sOfZ(1.846),pick(0,3,1))]),...pick([1.846,1.823,1.815,1.807,1.785,1.76],[1.846,1.826,1.806],[1.826]).map(sOfZ),sTip];
    const rear=[...cols,...turn.slice(1)];
    const inward=(s,v,d,y)=>{ const p=lift([s,v]), [a,b]=outward(s); return [p[0]-a*d,p[1]+y,p[2]-b*d]; };
    paint('TAIL',new Shape().add([
      grid(rear.map(s=>[...rowsAt(s,V).map(v=>lit(s,v)),...t1.map(t=>lit(s,lerp(V,edgeY(s),t),lerp(V,edgeY(s)-.002,t))),[...inward(s,edgeY(s),.012,.002),...normal(s,edgeY(s)-.002)]]),back),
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
    const LID=.374, far_=level===2;
    // Along its lower edge the valance has a lip that stands out, parallel to the edge.
    const lipY=x=>read([[-.637,.234],[-.605,.230],[-.50,.2205],[-.41,.214],[-.309,.207],[-.155,.200],[0,.1935],[.175,.187],[.45,.180]],x)[1]+.042;
    const lipOut=(x,y)=>far_ ? 0 : .0080*smooth(.0040,-.0060,y-lipY(x))*smooth(-.632,-.595,x)*smooth(.236,.200,x);
    const knob=(x,y)=>[-.010,-.146].reduce((z,c)=>{ const r=((x-c)/.036)**2+((y-.337)/(y>.337?.034:.0175))**2; return r<1 ? z+.019*(1-r)**.75 : z; },0);
    const sag=([x,y])=>[x,y,floor(x,y)+lipOut(x,y)+(near?knob(x,y):0)];
    const litSag=p=>{ const h=.0015, a=S.sub(sag([p[0]+h,p[1]]),sag([p[0]-h,p[1]])), b=S.sub(sag([p[0],p[1]+h]),sag([p[0],p[1]-h])); return [...sag(p),...S.unit(S.cross(a,b))]; };
    const notch=[[.440,LID],[.4275,.3715],[.417,.366],[.4085,.357],[.402,.347],[.390,.336],[.380,.315],[.371,.297],[.362,.277],[.352,.264],[.340,.259],[.327,.2605],[.312,.270],[.298,.279],[.283,.2835],[.268,.281],[.257,.272],[.2515,.258],[.250,.235],[.249,.208],[.243,.194],[.230,.1885]].filter((p,i)=>near||i%pick(1,2,3)===0||i===21);
    const under=[[.175,.187],[0,.1935],[-.155,.200],[-.309,.207],[-.41,.214],[-.50,.2205],[-.605,.230],[-.637,.234]];
    const along=(path,step)=>path.flatMap((p,i)=>{ const q=path[i+1]; return q ? across(0,1,Math.max(1,Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/step))).map(t=>mix(p,q,t)) : [p]; });
    const step=pick(.03,.07,.15), hem=along([...notch,...under],step);
    const rim=[...hem,...along([[-.637,.234],[-.637,LID]],step).slice(1),...along([[-.637,LID],[.440,LID]],step).slice(1,-1)];
    const spots=[...range(pick(35,14,6),(i,n)=>range(pick(5,3,2),(j,m)=>[lerp(-.63,.40,i/(n-1)),lerp(.20,.365,(j+.5)/m)])).flat().filter(([x,y])=>level>1||Math.abs(y-lipY(x))>.020),
      ...range(pick(44,18,0),(i,n)=>pick([.014,.0065,.0030,-.0010,-.0050,-.0095],[.007,-.001,-.008],[]).map(h=>{ const x=lerp(-.63,.232,i/(n-1)); return [x,lipY(x)+h]; })).flat(),
      ...(near?[-.010,-.146].flatMap(c=>[[0,.337],...[.5,.86,1.05].flatMap(r=>circle(r,12).map(([a,b])=>[a,b]))].map(([a,b])=>b===.337?[c,b]:[c+a*.036,.337+b*(b>0?.034:.0175)])):[])];
    paint('LOWER_VALANCE',skin({rim,spots,lift:litSag,gap:pick(.004,.012,.03)}).facing([0,.3,1]),false);
    // Under the rail the skin goes back to that part.
    const brow=[...cols.slice(1).reverse().map(s=>[-s,s]),...cols.map(s=>[s,s])];
    // Its underside is level and ends in front of the edge, so that no part of it hangs down or stands out behind.
    const lipUnder=brow.map(([way,s])=>[[0,0],[.003,-.0045],[.010,LID-.0005-low(s)]].map(([d,y])=>inward(s,low(s),d,y)).concat([(()=>{ const x=Math.min(lift([s,low(s)])[0],.64); return [x,LID-.0005,Math.min(floor(way*x,LID),inward(s,low(s),.012,0)[2])]; })()]).map(p=>way<0?S.mirror(p):p));
    // The upper outer corner of the hole for the exhaust is round too. This piece stands back behind the edge of the
    // skirt, and its top is hidden above the underside of the rail.
    const zC=lift([sIn,.36])[2]-.016, web=S.ccw([[.6455,.3760],[.604,.3760],[.604,.3735],...range(pick(9,4,3),(i,n)=>{ const a=Math.PI/2*i/(n-1); return [.6065+.0345*Math.sin(a),.339+.0345*Math.cos(a)]; }),[.6455,.339]]);
    add('REAR_LIP',new Shape().add([grid(lipUnder,[0,-1,0]),plate(web,.030,{place:([x,y,d])=>[x,y,zC-.030+d]})]),'paint',()=>[.5,.5],{crease:70});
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

    bumperParts(pick,{cols,turn,low,sL,sag,hem,floor,step});

    // ---- lip of the boot lid -----------------------------------------------------------------------------------------------------
    const us=[...across(0,uAt(4),pick(12,6,3)),...across(uAt(4),uEnd,pick(20,12,10)),uEnd-.002];
    const ts=pick([-1,0,.3,.55,.78,.92,.97,1.03,1.12,1.24,1.4,1.65,2,3],[-1,0,.4,.8,.95,1.05,1.25,1.6,2,3],[-1,0,.9,1.2,2,3]);
    const lipLit=(u,t)=>[...lipSkin(u,t),...lipNormal(u,clamp(t,0,2))];
    paint('BOOT_LIP',grid(us.map(u=>ts.map(t=>lipLit(u,t))),[.3,1,.4]));
    // Gap between boot lid and wing, from the shell down to the lamps.
    // It follows the line that shell.js draws on the hatch, and starts a little on it.
    const seamX=z=>read([[1.6,.545],[1.7,.54],[1.8,.53],[1.92,.52],[2.045,.512],[2.2,.508]],z)[1];
    const gapAt=t=>{ let u=uOfX(.52); for(let i=0;i<8;i++) { const p=lipSkin(u,t); u+=seamX(p[2])-p[0]; } return lipSkin(u,t); }, z0=gapAt(0)[2]-.008;
    add('BOOT_GAP',pair(line([[seamX(z0),deckY(seamX(z0),z0),z0],...range(pick(26,12,6),(i,n)=>gapAt(2*i/(n-1)))],.0017,pick(6,4,3))),'black');
    add('TAIL_SEAM',pair(new Shape().add(line([...seam.filter(p=>p[0]>1.435).filter((p,i)=>near||i%pick(1,3,5)===0),[TIP,.72],[TIP,.75],[TIP,.7835]].map(([z,y])=>[panelX(z,y)+.0003,y,z]),.0019,pick(5,4,3)))),'black');

    lamps(pick,across,grid);
    pocket(pick,near);

    // ---- artwork ---------------------------------------------------------------------------------------------------------------------
    const onNet=(s,v,d)=>{ // a point on the flat pieces of the skin itself
      const u=Math.abs(s), i=clamp(rear.findIndex(c=>c>=u),1,rear.length-1), n=normal(u,v);
      const [a,b]=[rear[i-1],rear[i]].map(c=>{ const l=rowsAt(c,V), k=clamp(l.findIndex(y=>y>=v),1,l.length-1); return mix(lift([c,l[k-1]]),lift([c,l[k]]),clamp((v-l[k-1])/(l[k]-l[k-1]),0,1)); });
      const p=mix(a,b,clamp((u-rear[i-1])/(rear[i]-rear[i-1]),0,1)).map((x,k)=>x+n[k]*d); return s<0 ? S.mirror(p) : p;
    };
    const stamp=(name,cell,s0,s1,v0,v1)=>{ // s0 is the end where the picture starts, seen from behind
      // With few triangles the skin runs up to 5 mm outside the true surface. There the print takes the same corners and lies on them.
      const own=near ? [] : rear.flatMap(s=>s?[-s,s]:[0]).filter(s=>(s-s0)*(s-s1)<0).map(s=>(s-s0)/(s1-s0)).sort((a,b)=>a-b);
      const ts=near ? range(15,i=>i/14) : [0,...own,1].filter((v,i,l)=>i===l.length-1||l[i+1]-v>.02||!i), n=ts.length, k=pick(5,3,2), g=new Shape();
      const p=ts.map(q=>range(k,j=>{ const s=lerp(s0,s1,q), v=lerp(v1,v0,j/(k-1)); return near ? over(s,v,.0022) : onNet(s,v,.0025); })), uv=(i,j)=>decal(cell,ts[i],j/(k-1));
      for(let i=0;i<n-1;i++) for(let j=0;j<k-1;j++) g.quad(p[i][j],p[i][j+1],p[i+1][j+1],p[i+1][j],uv(i,j),uv(i,j+1),uv(i+1,j+1),uv(i+1,j));
      add(name,g.facing([0,0,1]),'paint');
    };
    stamp('REAR_SCRIPT','rear',.2065,-.2000,.4005,.4647);
    stamp('REAR_SCRIPT_LEFT','second',sOfX(.672),sOfX(.369),.4077,.4518);
    stamp('REAR_SCRIPT_RIGHT','third',-sOfX(.434),-sOfX(.733),.4050,.4595);

    exhaust(pick);
  }

  // ---- lamps ------------------------------------------------------------------------------------------------------------------------------
  // Black case, red reflectors with their prisms, and in front of them the clear cover. Near by one looks through the cover
  // at small pyramids and round bowls, from far away a plain red lens does.
  function lamps(pick,across,grid) {
    const out=p=>[p[0]*.8,.1,1], mid=uAt(2), gap=.0045, near=pick(1,0,0), far=pick(0,0,1), DEEP=pick(-.0125,-.0125,-.0060);
    // Black frame behind everything, it shows as a line all round the lenses.
    // It starts a little behind the paint, which turns in there, so no black corner stands out over the lip.
    const us=[...across(0,uAt(5),pick(10,5,3)),...across(uAt(5),uEnd,pick(22,10,5)),uEnd-.001], hold=u=>smooth(uEnd,uEnd-.10,u);
    // The red floor climbs towards the tip, where the lamp is flat. The black lies behind it all the way.
    const deep=u=>lerp(-.0058,DEEP,hold(u)), share=(u,m)=>Math.min(.45,m/lampHeight(u));
    add('TAIL_BLACK',pair(grid(us.map(u=>{ const back=deep(u)-.0035; return [[0,-.0040],[share(u,.0045),-.0056],[share(u,.0100),back],[.5,back],[1-share(u,.0085),back],[1-share(u,.0042),-.0056],[1,-.0040]].map(([w,d])=>face(u,w,d)); }),out)),'black');
    // A rubber line runs all round the frame, at the tips the upper part turns into the lower one.
    const thick=m=>{ let a=uAt(8), b=uEnd; for(let i=0;i<30;i++) { const c=(a+b)/2; if(lampHeight(c)>m) a=c; else b=c; } return a; }; // the place where the lamp is only that high
    const turnAt=thick(.0148), rim=[...us.filter(u=>u<turnAt-.004),turnAt], low_=rim.map(u=>face(u,share(u,.0060),-.0035)), high_=rim.map(u=>face(u,1-share(u,.0055),-.0035));
    add('LAMP_GASKET',S.tube([...low_,...high_.slice().reverse(),...high_.slice(1).map(S.mirror),...low_.slice(1).reverse().map(S.mirror)],.0016,{seg:pick(5,3,3),closed:true}),'gasket');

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
    const rows=pick([0,.02,.07,.25,.5,.75,.93,.98,1],[0,.03,.5,.97,1],[0,.5,1]), tipU=thick(LOW+HIGH+.0015);
    const middle=[...across(0,mid-gap-.006,pick(6,3,2)),mid-gap-.006,mid-gap-.0018,mid-gap];
    const half=d=>grid(middle.map((u,i)=>{ const h=lampHeight(u), a=LOW/h, b=1-HIGH/h, k=middle.length-1-i, side=k===0?0:k===1?.0036:.005, m=rows.length; return range(m,j=>face(u,lerp(a,b,rows[j]),d+Math.min(side,j===0||j===m-1?0:j===1||j===m-2?.0036:.005))); }),out);
    const split=w=>read(SPLIT,w)[1], box=uOfX(.456);
    if(far) {
      add('LIGHTBAR',pair(half(-.0035)),'red');
      add('TAIL_LAMPS',pair(lens(box,split,rows,.0015,3)),'ledRed',null,{lamp:'tail'});
      add('TAIL_STOP',pair(lens(mid+gap,box,rows,.0015,1)),'ledRed',null,{lamp:'brake'});
      add('TAIL_REFLECTORS',pair(lens(split,tipU,rows,.0015,3)),'ledRed',null,{lamp:'tail'});
    } else {
      add('LAMP_COVER',pair(new Shape().add([half(-.0033),lens(mid+gap,tipU,rows,.0017,pick(22,11))])),'glass');
      // A place in the lamp: h metres over its lower edge, d outwards.
      const at=(u,h,d)=>face(clamp(u,0,uEnd-.002),h/lampHeight(u),d), 
        // A line across the lamp is given by its height in the whole lamp, the lens takes only a part of that. The floors, the
        // walls and the prisms all go through here, or the wall would stand beside the joint it covers.
        cross=(f,w)=>{ let u=typeof f==='function'?f(.5):f, W=w; for(let i=0;i<8;i++) { W=lerp(share(u,LOW),1-share(u,HIGH),w); if(typeof f==='function') u=f(W); } return [u,W]; },
        floorOf=(a,b,n)=>{ const m=typeof a==='function'||typeof b==='function' ? pick(8,4) : 2; return grid(across(0,1,n).concat(1).map(t=>range(m+1,j=>{ const w=j/m, u=lerp(cross(a,w)[0],cross(b,w)[0],t); return face(u,lerp(share(u,LOW-.002),1-share(u,HIGH-.002),w),deep(u)); })),out); };
      const bowls=[[lerp(mid,box,.52),'brake'],[lerp(box,.735,.40),'tail']].map(([u,lamp])=>({u,h:lampHeight(u)*.50,r:Math.min(.036,lampHeight(u)*.5-.017),lamp}));
      // Small pyramids side by side, like in a real reflector. Each has four sides that take the light one after the other.
      const PITCH=pick(.0098,.0200), top=u=>lampHeight(u)-HIGH-.0005;
      const prisms=(from,to,high,wide=1)=>{
        const g=new Shape(), a0=from(0), n=Math.ceil((to(0)-Math.min(a0,from(1))+.14)/(PITCH*wide));
        for(let j=0;j<16;j++) { const y0=LOW+.0005+j*PITCH, y1=y0+PITCH, ym=(y0+y1)/2;
          for(let i=0;i<n;i++) {
            // At a slanted wall both the lower and the upper corners have to stay clear of it.
            const edge=(f,pick_)=>pick_(...[y0,y1].map(y=>f(clamp(y/lampHeight(Math.min(f(.5),uEnd-.03)),0,1)))), left=edge(from,Math.max), u0=left+i*PITCH*wide, u1=u0+PITCH*wide, um=(u0+u1)/2;
            if(u1>edge(to,Math.min)||u1>tipU||y1>Math.min(top(u0),top(u1))) continue;
            if(bowls.some(b=>Math.hypot(um-b.u,ym-b.h)<b.r+PITCH*.62)) continue;
            const e=deep(um)+.0020, peak=high*lerp(.55,1,hold(um)), q=[at(u0,y0,e),at(u1,y0,e),at(u1,y1,e),at(u0,y1,e)], c=wide>1 ? [at(lerp(u0,u1,.25),ym,e+peak),at(lerp(u0,u1,.75),ym,e+peak)] : [at(um,ym,e+peak)];
            if(wide>1) g.add(new Shape().quad(q[0],q[1],c[1],c[0]).tri(q[1],q[2],c[1]).quad(q[2],q[3],c[0],c[1]).tri(q[3],q[0],c[0]));
            else g.add(new Shape().tri(q[0],q[1],c[0]).tri(q[1],q[2],c[0]).tri(q[2],q[3],c[0]).tri(q[3],q[0],c[0]));
          } }
        return g.facing(out);
      };
      const flat=v=>()=>v;
      add('LIGHTBAR',pair(new Shape().add([floorOf(0,mid-gap,pick(5,3)),prisms(flat(.004),flat(mid-gap-.002),.0030,2)])),'ledRed',null,{crease:8});
      add('TAIL_STOP',pair(new Shape().add([floorOf(mid+gap,box-.002,pick(4,2)),prisms(flat(mid+gap+.002),flat(box-.003),.0040)])),'ledRed',null,{lamp:'brake',crease:8});
      add('TAIL_LAMPS',pair(new Shape().add([floorOf(box+.002,w=>split(w)+.0006,pick(10,5)),prisms(flat(box+.003),w=>split(w)-.002,.0040)])),'ledRed',null,{lamp:'tail',crease:8});
      add('TAIL_REFLECTORS',pair(new Shape().add([floorOf(w=>split(w)-.0006,tipU,pick(12,5)),prisms(w=>split(w)+.003,flat(tipU),.0032)])),'ledRed',null,{lamp:'tail',crease:8});
      // Round bowls with rings, and the bulb in the middle of each.
      const spun=({u,h},list,seg)=>{ const o=at(u,h,DEEP), U=S.unit(S.sub(at(u+.004,h,DEEP),at(u-.004,h,DEEP))), W=S.unit(S.sub(at(u,h+.01,DEEP),at(u,h-.01,DEEP))), N=S.cross(U,W), k=N[2]<0?-1:1; return S.lathe(list,seg,{place:([a,b,c])=>o.map((v,i)=>v+N[i]*k*a+U[i]*b+W[i]*c)}); };
      const ringed=r=>[[.0022,r+.0018],[.0098,r+.0010],[.0104,r],[.0096,r-.0012],...range(near?5:2,(i,n)=>{ const q=r-.0012-(r-.0125)*(i+1)/n, z=.0096-.0066*(1-(q/r)**2); return near ? [[z+.0016,q+(r-.0125)/n*.30],[z,q]] : [[z,q]]; }).flat()];
      for(const lamp of ['brake','tail']) add(lamp==='brake'?'STOP_BOWLS':'TAIL_BOWLS',pair(new Shape().add(bowls.filter(b=>b.lamp===lamp).flatMap(b=>[spun(b,ringed(b.r),pick(36,16)),spun(b,near?[[.0010,.0130],[.0030,.0120],[.0034,.0092],[.0070,.0086],[.0094,.0060],[.0102,.0001]]:[[.0010,.0125],[.0080,.0070],[.0100,.0001]],pick(18,8))]))),'ledRed',null,{lamp,crease:14});
      // Red walls stand between the chambers, and run along the upper and the lower edge.
      const wall=(at_,d0,d1,t)=>loft(range(pick(9,5),(i,n)=>{ const [u,w]=cross(at_,i/(n-1)); return [[-t,d0],[-t,d1],[t,d1],[t,d0]].map(([a,d])=>face(u+a,w,d)); }));
      const ledge=(w,way)=>{ const list=[...across(0,tipU-.004,pick(30,12)),tipU-.004]; return grid(list.map(u=>[-.0038,deep(u)-.0005].map(d=>face(u,w(u),d))),[0,way,0]); };
      add('LAMP_WALLS',pair(new Shape().add([wall(box,DEEP-.001,-.0052,.0011),wall(split,DEEP-.001,-.0052,.0011),ledge(u=>share(u,LOW-.0006),1),ledge(u=>1-share(u,HIGH-.0006),-1)])),'red',null,{crease:30});
    }
    // Dark posts between the lenses, and the lock in the middle.
    const post=(u,r)=>line(range(pick(5,3,2),(i,n)=>face(u,lerp(.05,.95,i/(n-1)),-.0015)),r,pick(6,4,3));
    add('LENS_DIVIDERS',pair(new Shape().add([post(mid,.0034),...(far?[]:[loft([.05,.95].map(w=>[[-.0030,DEEP-.002],[-.0030,-.002],[.0030,-.002],[.0030,DEEP-.002]].map(([a,d])=>face(mid+a,w,d))))])])),'black');
    const lock=face(0,.72,.004), barrel=list=>S.lathe(list,pick(24,10,6),{place:([x,y,z])=>[lock[0]+y,lock[1]+z,lock[2]+x]});
    add('LAMP_LOCK',barrel(near?[[-.0160,.0118],[-.0010,.0118],[.0006,.0110],[.0010,.0098],[.0004,.0082],[.0004,.0066]]:[[-.0160,.0105],[.001,.0105],[.0025,.0090],[.0025,.0001]]),'black',null,{crease:40});
    if(near) {
      add('LAMP_LOCK_CORE',barrel([[-.0010,.0068],[.0018,.0066],[.0026,.0056],[.0026,.0001]]),'chrome');
      add('LAMP_LOCK_SLOT',S.box(.0018,.0072,.0010,{place:S.move(lock[0],lock[1],lock[2]+.0040)}),'dark');
    }
  }

  // ---- plate recess: reverse lamps, plate lamps and the smooth cover over the plate holes ----------------------------------------------------
  function pocket(pick,near) {
    // Everything here is placed in the view from behind and lies on the skin.
    const on=(x,y,d)=>over(Math.sign(x)*sOfX(Math.abs(x)),y,d), seg=pick(44,18,8), far=pick(0,0,1);
    const oval=(k,x,rx,ry,turn=.16)=>circle(1,seg).map(([a,b])=>{ const p=Math.sign(a)*Math.abs(a)**.92*rx, q=Math.sign(b)*Math.abs(b)**.92*ry; return [k*(x+p*Math.cos(turn)-q*Math.sin(turn)),.5955+p*Math.sin(turn)*.4+q]; });
    const rings=(k,list)=>loft(list.map(([rx,ry,d])=>oval(k,.2285,rx,ry).map(([x,y])=>on(x,y,d))),{caps:false}).facing([0,0,1]);
    const lit=p=>spotOn('headlamp',clamp(.5+(Math.abs(p[0])-.2285)/.09,.1,.9),clamp(.5-(p[1]-.5955)/.08,.1,.9));
    for(const k of [-1,1]) {
      // A bright ring on a rubber seat, a dish with fine rays, the bulb in it and a clear dome in front.
      add('REVERSE_TRIM_'+k*.218,rings(k,pick([[.0450,.0380,-.001],[.0450,.0380,.0038],[.0444,.0374,.0052],[.0434,.0364,.0056],[.0424,.0354,.0050],[.0420,.0350,.0034],[.0418,.0348,.0010]],[[.0450,.0380,-.001],[.0446,.0376,.0044],[.0430,.0360,.0050],[.0420,.0350,.002]],[[.0450,.0380,-.001],[.0440,.0370,.0042],[.0420,.0350,.002]])),'alloy',null,{crease:40});
      if(far) { add('REVERSE_'+k*.218,rings(k,[[.0420,.0350,.002],[.038,.031,.008],[.0001,.0001,.012]]),'lens',lit,{lamp:'reverse'}); continue; }
      add('REVERSE_SEAT_'+k*.218,rings(k,[[.0470,.0400,-.001],[.0468,.0398,.0016],[.0452,.0382,.0020]]),'gasket');
      const rays=near ? loft([[.0417,.0347,.0058],[.0330,.0275,.0034],[.0230,.0192,.0024],[.0130,.0110,.0022]].map(([rx,ry,d])=>oval(k,.2285,rx,ry).map(([x,y],i)=>on(x,y,d+(i%2?.0012:0)))),{caps:false}).facing([0,0,1]) : rings(k,[[.0417,.0347,.0050],[.0130,.0110,.0022]]);
      add('REVERSE_'+k*.218,rays,'lens',lit,{lamp:'reverse',crease:12});
      add('REVERSE_BULB_'+k*.218,rings(k,pick([[.0132,.0112,.0020],[.0126,.0106,.0038],[.0100,.0084,.0044],[.0078,.0066,.0074],[.0040,.0034,.0088],[.0001,.0001,.0091]],[[.0132,.0112,.0020],[.0090,.0080,.0060],[.0001,.0001,.0085]])),'white');
      add('REVERSE_GLASS_'+k*.218,rings(k,pick([[.0418,.0348,.0050],[.0414,.0344,.0072],[.0396,.0326,.0098],[.0330,.0272,.0126],[.0220,.0182,.0145],[.0110,.0091,.0154],[.0001,.0001,.0157]],[[.0418,.0348,.0050],[.0390,.0322,.0100],[.0220,.0182,.0145],[.0001,.0001,.0157]])),'glass');
    }
    if(near) {
      // Moulded ribs on the glass, and the two screws of each ring.
      const ribs=[], screws=[];
      for(const k of [-1,1]) {
        for(let j=-5;j<=5;j++) { const y=.5955+j*.0050, w=.034*Math.sqrt(Math.max(0,1-((y-.5955)/.030)**2)); ribs.push(S.tube(range(9,i=>{ const a=lerp(-w,w,i/8), r=Math.min(1,Math.hypot(a/.0418,(y-.5955)/.0348)); return on(k*(.2285+a),y,read([[0,.0157],[.263,.0154],[.526,.0145],[.79,.0126],[.947,.0098],[1,.0050]],r)[1]+.0005); }),.0008,{seg:3,caps:false})); }
        for(const a of [-1,1]) { const x=k*(.2285+a*.0437), y=.5955+a*.0028; screws.push(screw(on(x,y,.0042),[0,-.1,1],.0020)); }
      }
      add('REVERSE_RIBS',ribs,'mirrorGlass',null,{lamp:'reverse'});
      add('REVERSE_SCREWS',screws,'steel');
      // The screws of the plate stand on rubber feet, and the joints of the cover in the middle.
      add('PLATE_FEET',[.0985,-.0905].map(x=>S.lathe([[-.001,.0098],[.0016,.0094],[.0022,.0082],[.0022,.0040]],16,{place:onto(on(x,.6395,0),[0,-.1,1])})),'rubber');
      add('PLATE_SCREWS',[.0985,-.0905].map(x=>screw(on(x,.6395,.0020),[0,-.1,1],.0044)),'chrome');
      add('PLATE_JOINTS',[-.1715,.1715].map(x=>line(range(9,i=>on(x,lerp(.512,.648,i/8),-.0004)),.0013,5)),'black');
      add('PLATE_PLUGS',[-.1495,.1495].flatMap(x=>[.528,.636].map(y=>S.lathe([[-.001,.0062],[.0010,.0060],[.0018,.0048],[.0020,.0001]],12,{place:onto(on(x,y,0),[0,-.1,1])}))),'black');
    }
    // The plate lamps hang under the brow: a black case with two screws, the clear lens looks down.
    const lampsAt=[.0635,-.0605];
    if(far) { add('PLATE_LIGHTS',lampsAt.map(x=>round(.052,.0125,.030,x,.6585,2.080,.003)),'white'); return; }
    add('PLATE_LAMP_CASES',lampsAt.map(x=>S.box(.066,.0125,.032,{bevel:.0030,steps:pick(3,1),place:S.move(x,.6615,2.0790)})),'black');
    add('PLATE_LIGHTS',lampsAt.map(x=>S.box(.044,.0080,.0220,{bevel:.0024,steps:pick(3,1),place:S.move(x,.6545,2.0800)})),'white',null,{lamp:'tail'});
    if(near) {
      add('PLATE_LAMP_RIBS',lampsAt.flatMap(x=>range(7,i=>S.box(.0014,.0010,.0190,{place:S.move(x-.018+i*.006,.6502,2.0800)}))),'mirrorGlass');
      add('PLATE_LAMP_SCREWS',lampsAt.flatMap(x=>[-.0285,.0285].map(a=>screw([x+a,.6610,2.0948],[0,0,1],.0019))),'steel');
    }
  }

  // ---- what is fixed to the skin of the bumper: the seam and bolts of the skirt, vents behind the wheels, the rolled edge of the valance ---
  function bumperParts(pick,{cols,turn,low,sL,sag,hem,floor}) {
    const near=pick(1,0,0), far=pick(0,0,1), plain=(s,v,d)=>{ // on the skirt without its scoop
      const p=lift([s,v]), [a,b]=outward(s), k=v<low(s) ? scoop(planAt(s)[2],v)+d : d; return [p[0]+a*k,p[1],p[2]+b*k]; };
    // The skirt is a part of its own: a dark joint runs along under the rail to the wheel.
    // It bends at every column of the skin, else the skin covers it in between.
    const list=[cols.at(-1),...turn.slice(1),sOfZ(1.70),sOfZ(1.665)].filter((s,i,l)=>!i||s>l[i-1]+.002);
    add('SKIRT_SEAMS',pair(line(list.map(s=>{ const p=lift([s,low(s)-.0022]), [a,b]=outward(s); const d=pick(-.0002,0,.0010); return [p[0]+a*d,p[1],p[2]+b*d]; }),.0017,pick(6,4,3))),'black');
    // The rolled lower edge of the valance.
    add('VALANCE_BEAD',line(hem.map(p=>{ const q=sag(p); return [q[0],q[1]+.0016,q[2]-.0014]; }),.0036,pick(8,5,3)),'paint',()=>[.5,.5]);
    // The same joint goes on between the rail and the valance.
    add('VALANCE_SEAM',line(range(pick(25,9,3),(i,n)=>{ const x=lerp(-.625,.236,i/(n-1)); return [x,.3722,floor(x,.3722)+.0003]; }),.0016,pick(6,4,3)),'black');
    if(far) return;
    // A vent stands in the deep part of the scoop: a frame, woven mesh, and a dark floor behind it.
    const vent=[[1.828,.2625],[1.936,.2625],[1.936,.3245],[1.828,.3245]], shape=S.ccw(S.rounded(vent.map(p=>[...p,.012]),pick(5,2))), at=([z,v,d])=>plain(sOfZ(z),v,d);
    add('SKIRT_VENT_FRAMES',pair(loft(pick([[-.0022,-.0300],[-.0022,-.0036],[-.0014,-.0024],[.0028,-.0024],[.0038,-.0036],[.0038,-.0300]],[[-.0022,-.0300],[-.0022,-.0026],[.0036,-.0026],[.0036,-.0300]]).map(([o,d])=>S.inset(shape,o).map(([z,v])=>at([z,v,d]))),{caps:false}).facing([.5,0,.3])),'gasket',null,{crease:40});
    add('SKIRT_VENT_FLOORS',pair(sheet([.2625,.294,.3245].map(v=>range(pick(6,4),(i,n)=>{ const z=lerp(1.8285,1.9355,i/(n-1)), s=sOfZ(z), p=lift([s,v]), [a,b]=outward(s); return [p[0]+a*.0024,v,p[2]+b*.0024]; })),{out:[1,0,.4]})),'dark');
    const inner=S.inset(shape,.0030);
    if(near) add('SKIRT_VENTS',pair(new Shape().add(woven(p=>inside(p,inner),[1.826,1.938,.2605,.3265],([z,v,d])=>at([z,v,d-.0065]),{step:.0118,lean:.60,r:.0011,wave:.0009,mid:.2935}))),'alloy');
    else add('SKIRT_VENTS',pair(sheet([.2655,.294,.3215].map(v=>range(4,i=>at([lerp(1.8315,1.9325,i/3),v,-.0060]))),{out:[1,0,.4]})),'grille',p=>spotOn('guard',clamp((p[2]-1.828)/.22,0,1),clamp((.326-p[1])/.13,0,1)));
    // Bolts: the skirt on the bumper, the valance on its beam, and the cap over the tow eye.
    const bolts=[], N=(x,y)=>{ const h=.002, a=S.sub(sag([x+h,y]),sag([x-h,y])), b=S.sub(sag([x,y+h]),sag([x,y-h])); return S.unit(S.cross(a,b)); };
    if(near) {
      for(const z of [1.995,1.90,1.80,1.715]) { const s=sOfZ(z), v=low(s)-.0165; bolts.push(screw(over(s,v,.0002),normal(s,v),.0030)); bolts.push(S.mirror(over(s,v,.0002)) && screw(over(-s,v,.0002),S.mirror(normal(s,v)),.0030)); }
      for(const v of [.215,.300]) { const s=sOfZ(1.6525), n=normal(s,v); for(const k of [-1,1]) bolts.push(screw(over(k*s,v,.0002),k<0?S.mirror(n):n,.0028)); }
      for(const x of [-.590,-.450,-.310,.070,.225]) bolts.push(screw(sag([x,.3575]),N(x,.3575),.0030));
      add('SKIRT_BOLTS',bolts,'steel');
      const c=[-.395,.300], n=N(...c), o=sag(c), spin=onto(o,n);
      add('TOW_CAP',S.lathe([[-.001,.0290],[.0014,.0286],[.0022,.0272],[.0022,.0001]],32,{place:spin}),'paint',()=>[.5,.5],{crease:40});
      add('TOW_CAP_JOINT',S.lathe([[-.001,.0314],[.0017,.0306],[.0017,.0292],[-.001,.0284]],32,{place:spin}),'black');
      add('TOW_CAP_SLOT',S.box(.0140,.0030,.0012,{place:([a,b,d])=>S.add(sag([c[0]+a,c[1]-.0205+b]),S.mul(n,.0024+d))}),'black');
      // Rubber stoppers in the drain holes of the lower edge.
      add('VALANCE_PLUGS',[-.54,-.36,-.18,0,.14].map(x=>{ const y=read([[-.637,.234],[-.50,.2205],[-.309,.207],[0,.1935],[.175,.187]],x)[1]; return S.lathe([[-.003,.0062],[.0009,.0058],[.0014,.0044],[.0007,.0036],[.0007,.0001]],12,{place:onto(S.add(sag([x,y+.014]),S.mul(N(x,y+.014),.0018)),N(x,y+.014))}); }),'black');
    }
    // Behind the valance: the beam of the bumper with its two arms, seen from below and through the hole for the pipe.
    add('REAR_BEAM',new Shape().add([S.box(1.02,.052,.034,{bevel:.005,steps:pick(2,1),place:([a,b,c])=>[a-.08,b+.335,c+1.862]}),...[-.42,.235].map(x=>S.box(.046,.040,.150,{bevel:.004,place:S.move(x,.335,1.775)}))]),'lead',null,{crease:40});
  }

  // ---- exhaust: a flat polished silencer with one round pipe ------------------------------------------------------------------------------------
  function exhaust(pick) {
    const n=pick(56,20,10), near=pick(1,0,0), far=pick(0,0,1), can=[.488,.297], hole=[.500,.301], end=2.120;
    const ovalRow=(k,z,o=0)=>circle(1,n).map(([a,b])=>[can[0]+a*(.099*k+o),can[1]+b*(.0635*k+o),z]), ringRow=(r,z)=>circle(1,n).map(([a,b])=>[hole[0]+a*r,hole[1]+b*r,z]);
    const cap=(t,z)=>ovalRow(1,z).map((p,i)=>mix(p,ringRow(.0520,z)[i],t)), away=p=>[p[0]-hole[0],p[1]-hole[1],0];
    const skin=[ovalRow(1,1.71),ovalRow(1,2.028),ovalRow(1,2.034,.0022),ovalRow(1,2.039,.0016),ovalRow(.985,2.0425),cap(.10,2.0475),cap(.45,2.0555),cap(.85,2.0600),ringRow(.0520,2.0615),ringRow(.0520,end-.012)];
    add('EXHAUST',new Shape().add([loft(skin.filter((r,i)=>pick(1,![2,3,6].includes(i),![2,3,4,6,7].includes(i))),{caps:false}),
      // The end is rolled outwards into a round lip and goes back in on the inside.
      loft(range(pick(11,6,3),(i,m)=>{ const a=lerp(-.25*Math.PI,Math.PI*1.12,i/(m-1)); return ringRow(.0496+.0052*Math.cos(a),end-.0052+.0052*Math.sin(a)); }),{caps:false}).facing([0,0,1])]),'polish',null,{crease:44});
    add('TIP_LIP',loft([ringRow(.0520,end-.0122),ringRow(.0534,end-.0100),ringRow(.0540,end-.0084)],{caps:false}).facing(away),'chrome');
    // The inside: a bright sleeve, further in the pipe with its holes, and the dark behind it.
    add('EXHAUST_SLEEVE',loft([ringRow(.0446,end-.0060),ringRow(.0442,end-.0300),ringRow(.0410,end-.0360),ringRow(.0404,end-.0850)].slice(0,pick(4,4,2)),{caps:false}).facing(p=>S.mul(away(p),-1)),far?'dark':'steel',null,{crease:40});
    add('EXHAUST_DARK',new Shape().add([loft([ringRow(.0404,end-.0850),ringRow(.0404,end-.19)],{caps:false}).facing(p=>S.mul(away(p),-1)),plate(circle(.0445,n),.002,{place:([a,b,d])=>[hole[0]+a,hole[1]+b,end-.192+d]}).facing([0,0,1])]),'dark');
    if(far) return;
    // A strap round the silencer hangs on a rubber block under the floor.
    const band=(z0,z1,o)=>loft([[z0,-.0005],[z0,o],[z1,o],[z1,-.0005]].map(([z,k])=>ovalRow(1,z,k)),{caps:false}).solid();
    add('EXHAUST_STRAPS',new Shape().add([band(1.930,1.952,.0024),band(1.780,1.802,.0024)]),'steel',null,{crease:40});
    const X=.3705, Z=1.985;
    add('EXHAUST_HANGERS',new Shape().add([S.tube(curve([[.394,.288,Z-.004],[.380,.290,Z],[.3720,.298,Z],[X,.314,Z],[X,.326,Z]],pick(4,1)),.0046,{seg:pick(10,5)}),S.tube(curve([[X,.3480,Z],[X,.3600,Z],[X+.004,.3700,Z-.006],[X+.006,.3760,Z-.020]],pick(4,1)),.0046,{seg:pick(10,5)})]),'steel');
    add('EXHAUST_RUBBER',plate(S.roundRect(.026,.046,.0125,pick(5,2)),.016,{bevel:.0030,steps:pick(2,1),place:([a,b,d])=>[X+a,.3370+b,Z-.008+d]}),'rubber');
    if(!near) return;
    // Welds: a row of small scales where the pipe meets the cap and round the cap itself.
    const weld=(row,r,w)=>S.tube(row.flatMap((p,i)=>[p,mix(p,row[(i+1)%row.length],.5)]),r,{seg:5,closed:true}).map(p=>{ const a=Math.atan2(p[1]-row[0][1],p[0]-can[0]); return [p[0],p[1],p[2]+w*Math.sin(a*46)]; });
    add('EXHAUST_WELDS',[weld(ringRow(.0528,2.0628),.0024,.0007),weld(ovalRow(1,2.0300,.0006),.0019,.0005)],'steel');
    add('EXHAUST_RIVETS',range(12,i=>{ const a=(i+.5)/12*S.TAU, p=[can[0]+.0905*Math.cos(a),can[1]+.0555*Math.sin(a)]; const r=Math.hypot(p[0]-hole[0],p[1]-hole[1]); return r<.060 ? new Shape() : S.lathe([[-.002,.0034],[.0008,.0031],[.0020,.0018],[.0023,.0001]],10,{place:onto([p[0],p[1],2.0478],[0,0,1])}); }),'chrome');
    // Holes of the inner pipe.
    const holes=new Shape();
    for(let j=0;j<5;j++) for(let i=0;i<18;i++) { const a=(i+(j%2)/2)/18*S.TAU, z=end-.0425-j*.0085, r=.0389; const at=(u,v)=>[hole[0]+Math.cos(a+u/r)*r,hole[1]+Math.sin(a+u/r)*r,z+v]; const c=circle(.0027,6).map(([u,v])=>at(u,v)); for(let k=1;k<5;k++) holes.add(new Shape().tri(c[0],c[k],c[k+1]).facing([-Math.cos(a),-Math.sin(a),0])); }
    add('EXHAUST_HOLES',holes,'dark');
    add('EXHAUST_CLAMP_BOLTS',[1.941,1.791].map(z=>bolt([can[0]-.1010,can[1]+.004,z],[-1,0,0],.0044)),'chrome');
  }

  // ---- wing ---------------------------------------------------------------------------------------------------------------------------------------
  function wing(detail) {
    const level={near:0,mid:1,far:2}[detail], pick=(...v)=>v[level], near=!level, span=.703, STAND=.336;
    // A wing section from its nose to its tail: thick in front, thin behind, hollow below.
    const foil=(nose,end,thick,camber)=>{
      const l=Math.hypot(end[0]-nose[0],end[1]-nose[1]), a=(end[0]-nose[0])/l, b=(end[1]-nose[1])/l, half=t=>thick*(2.6*Math.sqrt(t)*(1-t)**.9+.10*(1-t)+.05);
      const ts=pick([0,.006,.02,.045,.085,.14,.22,.32,.44,.57,.70,.82,.92,1],[0,.05,.2,.5,1],[0,.15,1]), at=(t,s)=>{ const h=-camber*4*t*(1-t)+s*half(t)*.5; return [nose[0]+a*t*l-b*h,nose[1]+b*t*l+a*h]; };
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
      rows.slice(1).forEach((t,i)=>{ const p=(x,k)=>[x,...below(flapFoil,k,.0024)], q=k=>(.97-k)/.47; g.quad(p(w,rows[i]),p(-w,rows[i]),p(-w,t),p(w,t),decal('wing',0,q(rows[i])),decal('wing',1,q(rows[i])),decal('wing',1,q(t)),decal('wing',0,q(t))); });
      add('WING_BADGE',g.facing([0,-.3,1]),'paint');
    }

    // A low upright strip on the rear edge of the flap, and three small arms that keep the slot between the two elements.
    if(level<2) {
      const T=flapFoil[flapFoil.length/2-1], dir=S.unit([2.120-1.976,1.202-1.157,0]), up=[-dir[1],dir[0]], at=(a,b)=>[T[0]+dir[0]*a+up[0]*b,T[1]+dir[1]*a+up[1]*b];
      add('WING_GURNEY',loft([-span+.003,span-.003].map(x=>[[-.0110,.0004],[-.0110,.0026],[-.0008,.0026],[-.0008,.0110],[.0010,.0110],[.0010,-.0014],[.0002,-.0014],[.0002,.0004]].map(([a,b])=>{ const [z,y]=at(a,b); return [x,y,z]; }))),'alu',null,{crease:30});
      const arm=[[1.952,1.1290],[1.968,1.1500],[1.986,1.1590],[2.020,1.1690],[2.016,1.1560],[2.002,1.1440],[1.996,1.1300],[1.978,1.1240]];
      add('WING_ARMS',[-.352,0,.352].map(x=>plate(S.rounded(arm.map(p=>[...p,.004]),pick(3,1)),.006,{bevel:near?.0010:0,place:([z,y,d])=>[x-.003+d,y,z]}).solid()),'alloy',null,{crease:40});
      if(near) add('WING_ARM_BOLTS',[-.352,0,.352].flatMap(x=>[[1.9790,1.1385],[2.0040,1.1590]].flatMap(([z,y])=>[-1,1].map(k=>bolt([x+k*.0030,y,z],[k,0,0],.0026)))),'steel');
    }
    // Stands: a plate with two slots. Each stands between two angles on a foot that follows the boot, with rubber under it.
    const foot=(x,z)=>{ const u=uOfX(x), R=ridgeAt(u), [,jz]=joinAt(u); return z<jz ? deckY(x,z) : lipAt(u,clamp((z-jz)/(R[2]-jz),0,1))[1]; };
    const yF=foot(STAND,1.80), yR=foot(STAND,2.0), lump=(w,h,d,x,y,z,r)=>S.box(w,h,d,{bevel:r,steps:pick(2,1,1),place:S.move(x,y,z)});
    const seat=z=>below(mainFoil,(z-1.806)/.198)[0]; // height of the lower side of the main element
    const web=S.ccw(S.rounded([[1.787,yF+.004,.004],[2.008,yR+.004,.004],[2.006,1.030,.02],[1.993,seat(1.993)+.003,0],[1.93,seat(1.93)+.003,0],[1.866,seat(1.866)+.003,0],[1.842,1.050,.02]],pick(5,3,3)));
    const slots=[[[1.879,1.063,.006],[1.984,1.071,.006],[1.985,1.036,.006],[1.866,1.049,.006]],[[1.850,1.035,.005],[1.987,1.019,.005],[1.988,1.0045,.005],[1.832,1.008,.005]]].map(p=>S.ccw(S.rounded(p,pick(4,2,2))));
    // The plate is cut upright through both slots, so that each half is a plain outline without a hole.
    const CUT=1.93, part=(path,k)=>{ // the points of a closed outline on one side of the cut, with both places where it crosses
      const n=path.length, at=i=>path[(i+n)%n], start=range(n,i=>i).find(i=>(at(i)[0]-CUT)*k>0&&(at(i-1)[0]-CUT)*k<=0), cross=(a,b)=>mix(a.slice(0,2),b.slice(0,2),(CUT-a[0])/(b[0]-a[0])), out=[cross(at(start-1),at(start))];
      let i=start; for(;(at(i)[0]-CUT)*k>0;i++) out.push(at(i).slice(0,2));
      return [...out,cross(at(i-1),at(i))];
    };
    // Near by the edges are broken: the faces are a little smaller than the plate.
    const B=near?.0009:0, inner=S.inset(web,B), holesOut=slots.map(h=>S.inset(h,-B));
    const halves=[-1,1].map(k=>{ const [upper,lower]=holesOut.map(h=>part(h,k).reverse()), ring=part(inner,k); return S.ccw(k<0 ? [...ring,...lower,...upper] : [...ring,...upper,...lower]); });
    const stands=[], feet=[], pads=[], clamps=[], bolts=[], angles=[], marks=[];
    for(const k of [-1,1]) {
      const x=k*STAND, T=.004;
      for(const d of [-T,T]) for(const h of halves) { const g=new Shape(), at=i=>[x+d,h[i][1],h[i][0]]; for(const [a,b,c] of S.triangles(h)) g.tri(at(a),at(b),at(c)); stands.push(g.facing([d,0,0])); }
      for(const [path,slim,way] of [[web,inner,1],...slots.map((h,i)=>[h,holesOut[i],-1])]) {
        const rows=[...(near?[[slim,-T]]:[]),[path,-T+B],[path,T-B],...(near?[[slim,T]]:[])];
        stands.push(loft(rows.map(([p,w])=>p.map(([z,y])=>[x+w,y,z])),{caps:false}).facing(p=>{ let m=[0,0]; path.forEach(q=>{ m[0]+=q[0]/path.length; m[1]+=q[1]/path.length; }); return [0,way*(p[1]-m[1]),way*(p[2]-m[0])]; }));
      }
      for(const z of [1.800,1.995]) {
        const X=u=>Math.abs(x+u), n=S.unit([0,1,-(foot(STAND,z+.012)-foot(STAND,z-.012))/.024]);
        const slab=(w,d,h0,h1,r,b)=>{ const o=S.roundRect(w,d,r,pick(4,1,1)), row=(p,h)=>p.map(([a,c])=>[x+a,foot(X(a),z+c)+h,z+c]); return loft([row(o,h0),row(o,h1-b),...(b?[row(S.inset(o,b),h1)]:[])],{caps:[false,true]}).solid(); };
        if(level<2) pads.push(slab(.074,.040,-.0010,.0018,.007,near?.0005:0));
        feet.push(slab(.068,.034,level<2?.0010:-.001,.0055,.005,near?.0008:0));
        // Two angles hold the plate between them.
        if(level<2) for(const e of [-1,1]) angles.push(loft(range(pick(3,2),(i,m)=>lerp(-.0125,.0125,i/(m-1))).map(c=>[[T+.0002,.0040],[.0215,.0040],[.0215,.0078],[T+.0062,.0078],[T+.0034,.0106],[T+.0034,.0290],[T+.0002,.0290]].map(([a,h])=>[x+e*a,foot(X(e*a),z+c)*(h<.02?1:0)+(h<.02?0:foot(STAND,z))+h,z+c]))).solid());
        else feet.push(lump(.022,.026,.026,x,foot(STAND,z)+.015,z,.002));
        if(near) for(const e of [-1,1]) {
          for(const c of [-.0075,.0075]) bolts.push(bolt([x+e*.0160,foot(X(e*.016),z+c)+.0076,z+c],n,.0023));
          bolts.push(bolt([x+e*.0074,foot(STAND,z)+.0205,z],[e,0,0],.0032));
          for(const c of [-.0118,.0118]) bolts.push(screw([x+e*.0282,foot(X(e*.0282),z+c)+.0056,z+c],n,.0019));
        }
      }
      // Shoes under the main element, one long rail with a bolt through each end.
      if(level<2) {
        const rail=range(pick(9,4),(i,m)=>lerp(1.872,1.988,i/(m-1)));
        for(const e of [-1,1]) clamps.push(loft(rail.map(z=>[[T+.0002,.0010],[.0175,.0010],[.0175,-.0026],[T+.0036,-.0026],[T+.0036,-.0170],[T+.0002,-.0170]].map(([a,h])=>[x+e*a,seat(z)+h,z]))).solid());
        if(near) for(const e of [-1,1]) for(const z of [1.886,1.930,1.974]) { bolts.push(bolt([x+e*.0128,seat(z)-.0026,z],[0,-1,0],.0023)); bolts.push(bolt([x+e*.0074,seat(z)-.0105,z],[e,0,0],.0026)); }
        // Holes for the other angles of the wing.
        if(near) for(const e of [-1,1]) for(const [z,y] of [[1.857,1.0425],[1.996,1.0480],[1.996,1.0300]]) marks.push(S.lathe([[-.0005,.0031],[.0017,.0028],[.0016,.0001]],10,{place:onto([x+e*(T+.0002),y,z],[e,0,0])}));
      } else for(const z of [1.885,1.975]) clamps.push(lump(.038,.008,.024,x,seat(z)-.002,z,.0015));
      // Screws in the end plates, each in a cup.
      if(near) for(const [z,y] of [[1.876,1.107],[1.941,1.110],[1.994,1.164],[2.060,1.165]]) {
        clamps.push(S.lathe([[-.0004,.0098],[.0012,.0092],[.0016,.0080],[.0010,.0062]],18,{place:onto([k*(span+.008),y,z],[k,0,0])}));
        bolts.push(screw([k*(span+.0088),y,z],[k,0,0],.0056));
      }
    }
    add('WING_BRACKETS',new Shape().add(stands),'alu',null,{crease:40});
    add('WING_SHOES',feet,'polish',null,{crease:40});
    if(pads.length) { add('WING_PADS',pads,'rubber'); add('WING_ANGLES',angles,'alloy',null,{crease:36}); }
    add('WING_DETAILS',clamps,'polish',null,{crease:40});
    if(bolts.length) { add('WING_BOLTS',bolts,'chrome'); add('WING_HOLES',marks,'dark'); }
    // Point on the lower side of a section, t from the nose to the tail, just outside of the skin.
    function below(section,t,off=.0012) {
      const n=section.length/2, list=section.slice(n).reverse(), i=clamp(Math.floor(t*(n-1)),0,n-2), a=list[i], b=list[i+1], f=t*(n-1)-i, d=[b[0]-a[0],b[1]-a[1]], l=Math.hypot(...d);
      const p=mix(a,b,f); return [p[1]-d[0]/l*off,p[0]+d[1]/l*off];
    }
  }

  return { wing, tailEnd };
};
