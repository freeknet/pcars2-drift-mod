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
    const a=planAt(Math.max(0,s-.012)), b=planAt(s+.012), l=Math.hypot(b[1]-a[1],b[2]-a[2]);
    return s<1e-6 ? [0,-1] : [(b[2]-a[2])/l,-(b[1]-a[1])/l];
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
  for(const [s,far,climb,down] of [[.331,.085,.083,.0005],[.352,.085,0,.0025],[.412,.05,0,.0025],[.445,.018,0,.0015]]) {
    const [,x,y,z]=read(low.slice(4).map(p=>[read(lowerS,p[0])[1],...p]),s), [,px,pz]=planAt(s), l=Math.hypot(x-px,z-pz);
    const flat=y-down+(y-down-S0-browRise(s))/l*far;
    seam.push([s,x+(x-px)/l*far,flat+climb,z+(z-pz)/l*far,flat]);
  }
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
    const bar=-.030-.022*Math.abs((v-.170)/.024)**2.4;
    d=lerp(lerp(bar,0,smooth(.196,.26,v)),d,pods(s));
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
    if(w>0) q[0]+=w*(archX(y)-place(last,v,true)[0]);
    return q;
  };
  const normal = (s,v) => {
    const h=.0015, a=S.sub(lift([s+h,v]),lift([Math.max(0,s-h),v])), b=S.sub(lift([s,v+h]),lift([s,v-h]));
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
    const topS=[...across(0,.366,pick(11,8,5)),...across(.366,sEnd,pick(35,22,12)),sEnd];
    const lowV=across(foot(ends[0]),under(ends[1]),pick(11,6,3)).slice(1), highV=across(above(ends[2]),topV(sEnd),pick(10,5,3)).slice(1);
    const bed=thinner(finer(frame,pick(.020,.04,.09)));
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
    const face=skin({rim:[...footLine,...lowV.map(v=>[sRear(v),v]),...underLine.slice().reverse()],holes:[cuts[1]],lift:litIn(null,under),gap,squeeze:.5,
      spots:cols.slice(1).flatMap(s=>{ const f=foot(s), e=under(s); return [...pick([.004,.010],[.010],[]).map(d=>f+d),...pick([.2,.4,.6,.8],[.35,.7],[.5]).map(t=>lerp(f+.012,e,t))].map(v=>[s,v]); })}).facing(forward);
    const lip=loft(pick([0,.07,.2,.38,.58,.8,1],[0,.12,.5,1],[0,1]).map(t=>underLine.map((p,i)=>litIn(under,above)(mix(p,aboveLine[i],t)))),{closed:false}).facing([.6,.5,-1]);
    const halo=pick([.007,.016],[.012],[]).flatMap(d=>S.inset(lipOfMouth,-d).filter(p=>p[0]>.004&&p[1]>above(p[0])+.004));
    const main=skin({rim:[...aboveLine,...highV.map(v=>[endS(v),v]),...topS.slice().reverse().map(s=>[s,topV(s)]),
        ...across(topV(0),frame[0][1],pick(20,10,6)).slice(1).map(v=>[0,v]),...bed],
      holes:[cuts[0]],lift:litIn(above,null),gap,squeeze:.5,
      spots:[...halo,...[...cols.slice(1),1.22].flatMap(s=>[...pick([.07,.18,.32,.47,.61,.74,.87],[.12,.3,.5,.7,.87],[.35,.7]).map(t=>lerp(above(s),S0,t)),
        // Close rows where the wall turns into the brow, there the light changes most.
        ...pick([-.005,.005,.010,.017,.026,.038,.054],[.012,.03],[]).map(d=>S0+d),
        S0,...pick([0,.3,.65],[0],[0]).map(t=>lerp(S0+.074,topV(s)-.088,t)),
        // and where the flat shelf bends up to the bonnet
        ...pick([.088,.078,.069,.060,.050,.034,.017],[.080,.060,.030],[.065]).map(d=>topV(s)-d).filter(v=>v>S0+.066)].map(v=>[s,v])).filter(p=>away(p,lipOfMouth)>clear)]}).facing(forward);
    // Above the inner tip the skin would cover the glass, so it is cut along the lamp.
    const flat=pierce(new Shape().add([face,lip,main,walls(bed,walk(mesh,bed.length)).facing([0,0,-1]),...cuts.flatMap(c=>c.wall)]),
      [{path:S.inset(lampEdge,.0004).map(p=>p[0]>cornerX+.004&&p[1]>read(low.map(q=>[q[0],q[1]]),p[0])[1]+.02 ? [p[0],p[1]+.04] : p),flat:p=>[p[0],p[1]],near:p=>p[0]<.46&&p[1]>.48}]);
    const onSide=p=>Math.abs(p[0])>.6&&(p[2]>-1.985||(p[2]>-2.12&&p[1]<.26&&!(p[4]>.3)));
    add('NOSE',new Shape(),'paint',null,shaded(new Shape().add([flat,mirrored(flat)]),artwork(onSide)));
    // Every free edge turns inwards, so the bumper has a thickness from all sides.
    const hem=[sheet(footLine.map(q=>{ const s=q[0], p=lift(q); return [p,...[[-.004,-.004],[-.012,-.006],[-.045,-.004]].map(([d,y])=>{ const [a,b]=outward(s); return [p[0]+a*d,p[1]+y,p[2]+b*d]; })]; }),{out:[0,-1,0]}),
      sheet([...lowV,...highV].map(v=>{ const p=lift([endS(v),v]); return [p,[p[0]-.009,p[1],p[2]+.001],[p[0]-.05,p[1],p[2]+.001]]; }),{out:[0,0,1]}),
      ...[topS.filter(s=>s<.28),topS.filter(s=>s>=.47)].map(list=>sheet(list.map(s=>{ const p=lift([s,topV(s)]), n=normal(s,topV(s)-.002); return [p,p.map((v,i)=>v-n[i]*.012)]; }),{out:[.2,.6,-.2]}))];
    add('NOSE_EDGES',pair(new Shape().add(hem)),'paint',p=>onSide(p)?sideUV(p):[.5,.5],{crease:60});
    // The floor closes the bumper from below, back to the wheels.
    const floor=sheet(footLine.map(([s,v])=>{ const p=lift([s,v]), [a,b]=outward(s), q=[p[0]+a*-.04,p[1]-.003,p[2]+b*-.04]; return [q,[Math.min(q[0],.49),Math.min(q[1],.12),-1.62]]; }),{out:[0,-1,0]});
    add('NOSE_FLOOR',pair(floor),'black');

    // ---- wing tip ---------------------------------------------------------------------------------------------------
    const rows=pick(17,9,5), wide=pick(22,11,6);
    const wing=sheet(range(rows,i=>[...range(wide,j=>tip(j/(wide-1),i/(rows-1))),(q=>[q[0]-.003,q[1],q[2]])(joinAt(i/(rows-1),.008))]),{out:[1,.4,-.2]});
    add('WING_TIPS',pair(wing),'paint',sideUV,{crease:60});
    add('BUMPER_SEAM',pair(new Shape().add([line(across(1.028,sEnd,pick(10,6,4)).concat(sEnd).map(s=>{ const q=seamAt(s); return [q[0]+.0004,q[1],q[2]-.0002]; }),.0022,pick(5,4,3)),
      line(range(pick(9,5,3),(i,n)=>{ const q=tip(i/(n-1),0); return [q[0],q[1]+.0006,q[2]]; }),.0022,pick(5,4,3))])),'black');
    // Tip of the bonnet, from the edge above the nose to the straight cut in the panel behind it.
    const front=x=>x<=cornerX ? bonnetZ(x) : upperZ(x);
    const acrossLid=[...across(0,cornerX,pick(10,5,3)),...across(cornerX,lidEnd,pick(16,8,4)),lidEnd];
    const lidRow=x=>range(pick(11,6,3),(j,n)=>{ const z=lerp(front(x),TIP,j/(n-1)), h=.002;
      return [x,lid(z,x),z,...S.unit([-(lid(z,x+h)-lid(z,Math.max(0,x-h)))/(h+Math.min(x,h)),1,-(lid(z+h,x)-lid(z-h,x))/(2*h)])]; });
    const lidHalf=loft(acrossLid.map(lidRow),{closed:false}).facing([0,1,0]);
    add('BONNET_TIP',new Shape(),'paint',null,shaded(new Shape().add([lidHalf,mirrored(lidHalf)]),three=>three.map(hoodUV)));
    add('BONNET_GAP',line(range(pick(25,13,7),(i,n)=>{ const x=lerp(-cornerX,cornerX,i/(n-1)), z=bonnetZ(x); return [x,lid(z,x)-.0008,z-.0012]; }),.0030,pick(6,4,3)),'black');

    // ---- mouth and side openings ------------------------------------------------------------------------------------------
    const deep=(s,v,d)=>{ const p=onPlan(Math.abs(s),v,0,d); return s<0?S.mirror(p):p; };
    const bedAt=both(mesh).map(([s,v])=>[s*1.003,v]);
    add('COOLER',plate(bedAt,.002,{place:([s,v,d])=>deep(s,v,MOUTH+.045-d)}).facing([0,0,-1]),'black');
    add('MOUTH_EDGE',loft([mouth.map(([s,v])=>deep(s,v,MOUTH-.001)),mouth.map(([s,v])=>deep(s,v,MOUTH+.046))],{caps:false}).flip(),'black');
    if(near) {
      // Each wire is a straight line in the flat, cut at the edge of the opening.
      const wires=[], lean=.60, step=.0124;
      for(const k of [-1,1]) for(let c=-.62;c<.62;c+=step) {
        const inn=range(55,i=>{ const v=lerp(.222,.360,i/54); return [c+k*(v-.284)*lean,v]; }).filter(p=>inside(p,bedAt));
        if(inn.length<3) continue;
        wires.push(line(range(2,i=>deep(...mix(inn[0],inn.at(-1),i),MOUTH+.004-k*.0008)),.0015,3));
      }
      add('GRILLE_MESH',wires,'alloy');
    } else add('GRILLE_MESH',plate(bedAt,.002,{place:([s,v,d])=>deep(s,v,MOUTH+.008-d)}).facing([0,0,-1]),'grille',p=>spotOn('guard',clamp(.5+p[0]/.80,0,1),clamp((.358-p[1])/.135,0,1)));
    const tunnel=(name,c,push,far,inner)=>{
      const edge0=c.inner.map(p=>lift(p));
      add(name+'_TUNNEL',pair(loft([edge0,edge0.map(p=>push(p,far))],{caps:false}).flip()),inner);
      add(name+'_BACK',pair(loft([edge0.map(p=>push(p,far)),edge0.map(p=>push(p,far+.001))],{caps:[false,true]}).facing([.3,0,-1])),inner);
    };
    tunnel('SIDE_DUCT',cuts[0],(p,d)=>[p[0]-.25*d,p[1],p[2]+d],pick(.07,.07,.07),'black');
    // Woven mesh lies a little behind the edge of the triangular duct.
    const slot=cuts[1].inner.map(p=>lift(p)), into=(p,d)=>[p[0]-d,p[1],p[2]];
    add('ARCH_INLET',pair(loft([slot.map(p=>into(p,.004)),slot.map(p=>into(p,.005))],{caps:[false,true]}).facing([1,0,0])),'grille',p=>spotOn('guard',clamp((p[2]+1.87)/.30,0,1),clamp((.30-p[1])/.28,0,1)));
    add('ARCH_INLET_EDGE',pair(loft([slot,slot.map(p=>into(p,.006))],{caps:false}).flip()),'black');

    // ---- side marker ---------------------------------------------------------------------------------------------------------
    const lozenge=(o)=>S.inset(S.ccw(S.rounded([[-.074,-.022,.016],[-.073,.019,.020],[.072,.027,.012],[.077,.004,.03],[.045,-.027,.03],[-.05,-.028,.016]],pick(4,3,2))),o);
    const mark=sOf(2,-1.827), marker=([u,v,d])=>over(mark+u,.398+v,d);
    // A cushion: rings from the edge to the middle, each lying on the skin.
    const cushion=(o,d,h,n)=>loft([o.map(p=>marker([...p,-.001])),...range(n,i=>{ const t=Math.cos(Math.PI/2*i/(n-1)); return o.map(p=>marker([p[0]*Math.max(t,.002),p[1]*Math.max(t,.002),d+h*Math.min(1,Math.sqrt(1-t*t)*1.6)])); })],{caps:false}).facing([1,0,0]);
    add('MARKER_BEZEL',pair(cushion(lozenge(-.0025),.0016,0,pick(4,3,3))),'gasket');
    add('MARKER',pair(cushion(lozenge(.0008),.0024,.0055,pick(6,4,3))),'amber',null,{lamp:'side'});

    // ---- artwork on the nose ---------------------------------------------------------------------------------------------------
    const vAt=(s,y)=>{ let a=S0, b=topV(s); for(let i=0;i<20;i++) { const m=(a+b)/2; if(lift([s,m])[1]<y) a=m; else b=m; } return a; };
    // The rows are even in height, so that the letters keep their shape in the view from the front.
    const stamp=(name,s0,s1,y0,y1,t0,t1)=>{
      const n=pick(25,13,7), k=pick(15,8,4), rows=range(n,i=>{ const s=lerp(s0,s1,i/(n-1)); return range(k,j=>over(s,vAt(Math.abs(s),lerp(y0,y1,j/(k-1))),.0022)); });
      const uv=(i,j)=>decal(name,i/(n-1),lerp(t1,t0,j/(k-1))), g=new Shape();
      for(let i=0;i<n-1;i++) for(let j=0;j<k-1;j++) g.quad(rows[i][j],rows[i][j+1],rows[i+1][j+1],rows[i+1][j],uv(i,j),uv(i,j+1),uv(i+1,j+1),uv(i+1,j));
      add(name,g.facing([0,.3,-1]),'paint');
    };
    stamp('robo',-.200,.193,.4860,.5545,.17,.82); // the cell has empty strips above and below the logo

    lamps(pick);
  }

  // ---- headlamps -----------------------------------------------------------------------------------------------------------------
  // Everything is placed in the view from the front, with the depth behind the glass.
  function lamps(pick) {
    const near=pick(1,0,0);
    const spot=(x,y,d)=>[x,y,lampZ(x,y,d)];
    const edgeLine=S.ccw(curve(lampEdge,pick(3,2,1),true)), centre=[.56,.553];
    const ringAt=(o,d)=>S.inset(edgeLine,o).map(([x,y])=>spot(x,y,d));
    // Dark gap and rubber round the glass. At the inner tip it reaches forward to the nose, below the glass it hangs down behind the skin.
    const reachOut=edgeLine.map(p=>p[1]<.53&&p[0]>.318&&p[0]<.475 ? spot(p[0],p[1]-.014,.0012) : p[0]<cornerX||(p[0]<.32&&p[1]<.53) ? noseAt(p[0]+(p[0]-.33)*.02,p[1]+(p[1]-.54)*.02).map((v,i)=>v+[-.0003,.0002,-.0008][i]) : null);
    const from=reachOut.findIndex((p,i)=>p&&!reachOut.at(i-1)), n=edgeLine.length;
    const tipRun=range(n,i=>(from+i)%n).filter(i=>reachOut[i]);
    add('LAMP_COLLAR',pair(sheet(tipRun.map(i=>[reachOut[i],spot(...edgeLine[i],.0008)]),{out:[-1,.3,-1]})),'gasket');
    add('HEADLAMP_SEAL',pair(loft([ringAt(-.0005,.0005),ringAt(.0012,.006),ringAt(.0055,.008),ringAt(.0070,.004)],{caps:false}).facing([.2,.3,-1])),'gasket');
    const rim=S.inset(edgeLine,.0062);
    const dome=(o,d,n)=>loft(range(n,i=>{ const t=(i+.001)/(n-1+.001); return S.inset(edgeLine,o).map(p=>{ const [x,y]=mix(centre,p,t); return spot(x,y,d-.004*Math.sqrt(Math.max(0,1-t**6))); }); }),{caps:false}).facing([.2,.4,-1]);
    add('CLEAR_LENSES',pair(dome(.0062,.003,pick(6,4,3))),'glass');
    // The bright housing: walls, a shelf along the bottom and the back.
    const depth=.062;
    const back=(x,y)=>lerp(.030,depth,smooth(.27,.42,x))*lerp(1,.75,smooth(.70,.80,x));
    const housing=loft([S.inset(edgeLine,.0110).map(([x,y])=>spot(x,y,.0095)),S.inset(edgeLine,.0118).map(([x,y])=>spot(x,y,back(x,y)*.6)),S.inset(edgeLine,.013).map(([x,y])=>spot(x,y,back(x,y))),
      ...range(pick(4,2,2),(i,n)=>S.inset(edgeLine,.013).map(p=>{ const [x,y]=mix(p,centre,(i+1)/n*.999); return spot(x,y,back(x,y)); }))],{caps:false}).facing([.1,.4,-1]);
    add('HEADLAMP_PODS',pair(housing),'chrome');
    // A bright frame runs round the inside of the glass.
    add('HEADLAMP_FRAME',pair(loft([[.0066,.0050],[.0076,.0062],[.0125,.0078],[.0136,.0095],[.0138,.018]].filter((r,i)=>pick(1,i!==1,i%2===0)).map(([o,d])=>ringAt(o,d)),{caps:false}).facing([.1,.3,-1])),'alloy');
    const cell=(outline,mid,front,deep,n)=>range(n,(i)=>{ const t=1-i/(n-1); return outline.map(p=>{ const [x,y]=mix(mid,p,Math.max(t,.002)); return spot(x,y,lerp(front,deep,1-t*t)); }); });
    // Main reflector: straight on the inner side, round on the outer side.
    const main=S.ccw(S.rounded([[.489,.5195,.004],[.489,.596,.004],[.60,.6045,.02],[.640,.585,.03],[.640,.538,.03],[.622,.5195,.012]],pick(5,3,2)));
    add('REFLECTOR_0',pair(loft(cell(main,[.566,.556],.016,.056,pick(7,4,3)),{caps:false}).facing([0,0,-1])),'lens',p=>spotOn('headlamp',clamp((Math.abs(p[0])-.485)/.16,0,1),clamp((.608-p[1])/.092,0,1)),{lamp:'head',crease:70});
    add('REFLECTOR_EDGE',pair(S.tube(main.map(([x,y])=>spot(x,y,.0155)),.0016,{seg:pick(5,4,3),closed:true})),'chrome');
    // The coated bowl mirrors blue and dark fields with bright gaps between them. They lie just above it.
    if(pick(1,1,0)) {
      const mid=[.566,.556], share=(x,y)=>{ // 0 in the middle of the bowl, 1 at its outline
        let far=9; main.forEach((p,i)=>{ const q=main[(i+1)%main.length], ax=x-mid[0], ay=y-mid[1], ex=q[0]-p[0], ey=q[1]-p[1], d=ax*ey-ay*ex; if(Math.abs(d)<1e-12) return;
          const t=((p[0]-mid[0])*ey-(p[1]-mid[1])*ex)/d, u=((p[0]-mid[0])*ay-(p[1]-mid[1])*ax)/d; if(t>0&&u>=-1e-6&&u<=1+1e-6) far=Math.min(far,t); }); return 1/far; };
      const on=(x,y)=>{ const t=share(x,y); return spot(x,y,lerp(.016,.056,1-t*t)-.0025); };
      const top=x=>{ let y=.62; while(share(x,y)>.93&&y>.53) y-=.001; return y; };
      // x at both ends, height of the lower edge at both ends
      const field=(x0,x1,y0,y1)=>sheet(range(pick(5,3,2),(i,n)=>{ const t=i/(n-1), x=lerp(x0,x1,t), h=top(x), l=Math.min(h-.002,lerp(y0,y1,t)); return range(pick(6,3,2),(j,m)=>on(x,lerp(l,h,j/(m-1)))); }),{out:[0,0,-1]});
      add('REFLECTOR_BLUE',pair(new Shape().add([field(.6045,.5895,.541,.553),field(.5470,.5215,.552,.537),field(.5120,.5055,.534,.531)])),'teal');
      add('REFLECTOR_DARK',pair(new Shape().add([field(.6315,.6065,.538,.528),field(.5875,.5695,.570,.573),field(.5670,.5485,.574,.566),field(.5195,.5135,.548,.530),field(.5035,.4945,.545,.528)])),'navy');
    }
    // One round chrome cap in front of it, held by a slim post, with the light of the bulb round it.
    const seg=pick(28,14,8), aim=(x,y,d)=>{ const o=spot(x,y,d); return ([a,b,c])=>[o[0]+b,o[1]+c,o[2]-a]; };
    const ball=aim(.566,.552,.030);
    add('PROJECTOR_0',pair(new Shape().add([S.lathe(range(pick(8,5,4),(i,n)=>{ const t=lerp(-.35,Math.PI/2,i/(n-1)); return [.004+.0165*Math.sin(t),Math.max(.0001,.0190*Math.cos(t))]; }),seg,{place:ball}),
      S.tube([[.566,.5345,.030],[.566,.522,.022]].map(q=>spot(...q)),.0022,{seg:pick(6,4,3),caps:false})])),'chrome');
    add('MAIN_BEAM_0',pair(S.lathe([[-.006,.0235],[-.002,.0222],[-.003,.0150]],seg,{place:ball})),'white',null,{lamp:'head'});
    // Second chamber with a small ring bulb.
    const small=S.ccw(circle(1,pick(28,14,8)).map(([a,b])=>[.4215+a*.0335,.5535+b*.0335]));
    add('REFLECTOR_1',pair(loft(cell(small,[.4215,.5535],.016,.044,pick(6,4,2)),{caps:false}).facing([0,0,-1])),'polish',null,{crease:20});
    add('REFLECTOR_RIM',pair(S.tube(small.map(([x,y])=>spot(x,y,.0155)),.0018,{seg:pick(5,4,3),closed:true})),'chrome');
    const eye=aim(.4245,.5545,.030);
    add('PROJECTOR_1',pair(S.lathe([[-.014,.0095],[.004,.0105],[.006,.0095],[.006,.0065],[0,.006]],seg,{place:eye})),'chrome');
    add('MAIN_BEAM_1',pair(S.lathe([[0,.0061],[.003,.0045],[.004,.0001]],seg,{place:eye})),'white',null,{lamp:'head'});
    // Amber only at the outer end, behind the clear glass.
    const amber=S.ccw(S.rounded([[.694,.5225,.005],[.696,.594,.008],[.712,.590,.02],[.752,.566,.04],[.784,.536,.015],[.784,.5225,.006]],pick(5,3,2)));
    add('CORNER_LENSES',pair(loft(cell(amber,[.738,.553],.018,.010,pick(5,3,2)),{caps:false}).facing([.2,.1,-1])),'amber',p=>spotOn('markerFront',clamp((Math.abs(p[0])-.685)/.105,0,1),clamp((.598-p[1])/.08,0,1)),{lamp:'side'});
    add('CORNER_WALL',pair(loft([amber.map(([x,y])=>spot(x,y,.0175)),amber.map(([x,y])=>spot(x,y,.046))],{caps:false})),'amber');
    if(near) {
      // Fine upright ribs at the inner end and on the clear part before the amber.
      const ribs=[], inGlass=S.inset(edgeLine,.0145);
      const rib=(x,lean,ok,d)=>{ const run=range(50,j=>{ const y=lerp(.495,.62,j/49); return [x+lean*(y-.55),y]; }).filter(p=>inside(p,inGlass)&&ok(p)); if(run.length>4) ribs.push(S.tube([run[0],mix(run[0],run.at(-1),.5),run.at(-1)].map(([a,b])=>spot(a,b,d)),.0011,{seg:3,caps:false})); };
      for(let x=.300;x<.386;x+=.0046) rib(x,0,()=>true,.0125);
      for(let x=.458;x<.486;x+=.0046) rib(x,0,()=>true,.0125);
      for(let x=.646;x<.70;x+=.0058) rib(x,.25,p=>p[0]<.688,.0125);
      add('LENS_RIBS',pair(new Shape().add(ribs)),'alloy');
      const slats=[];
      for(let x=.698;x<.785;x+=.0075) { const run=range(40,j=>[x,lerp(.52,.592,j/39)]).filter(p=>inside(p,S.inset(amber,.003))); if(run.length>4) slats.push(S.tube([run[0],run.at(-1)].map(([a,b])=>spot(a,b,.011)),.0010,{seg:3,caps:false})); }
      add('INDICATOR_RIBS',pair(new Shape().add(slats)),'amber',null,{lamp:'side'});
    }
  }

  return frontEnd;
};
Object.assign(module.exports,{ skin, pierce, shaded, mirrored, artwork, inside, away, soft, bend, read, fair });
