// Rear end of Tidebreaker: tail with its lamps, cut bumper, diffuser, exhaust and the low wing.
// The repeating shape is a blade that climbs slowly and falls steeply, like a breaking wave: the
// opening of the bumper, the lamps, the vents, the fins and the plates of the wing all use it.
// The tail is one skin like the front bumper. s runs in metres along the plan line from the
// middle round the corner to the side, v is the height up to the belt and goes on over the
// hatch to the edge of the body.
'use strict';
const S = require('../../delorean/textures/shapes');
const { Shape, curve, range, sheet, mix, lerp, smooth, clamp, loft, plate, roundRect, circle } = S;
const { place: spotOn } = require('../../delorean/textures/sheet');
const { sideUV, decal, heat, woven } = require('../paint');
const { skin, pierce, shaded, mirrored, artwork, away, finer, seat, stay, ringLatch, honeycomb } = require('./front');
const { greenhouse } = require('../cabin');
const { tailSpot } = require('./decals');

// Lacquered carbon with a visible weave, see woven() in paint.js.
const CARBON = 'carbon', COPPER = 'copper', BONE = 'cream';

// The same weave turned by 45 degrees: the piece takes its picture as if it lay turned.
const turnedWeave = piece => {
  const out=new Shape(), like=woven(piece.map(S.turn('y',45)),true);
  out.t=piece.t.map((t,i)=>[...t.slice(0,3),...like.t[i].slice(3)]);
  return out;
};

// Looks up a list of rows by its first number.
const along = (rows, u) => {
  let i=1, j=rows.length-1;
  while (i<j) { const m=(i+j)>>1; if (rows[m][0]>=u) j=m; else i=m+1; }
  const a=rows[i-1], b=rows[i];
  return mix(a,b,clamp((u-a[0])/(b[0]-a[0]||1),0,1));
};
const measured = points => { let l=0; return points.map((p,i)=>[i?l+=Math.hypot(...p.map((v,k)=>v-points[i-1][k])):0,...p]); };
// Direction across a line in the flat, to the right of the way it runs. closed: the line is a ring.
const across2 = (path, closed) => path.map((p,i)=>{
  const n=path.length, a=closed?path[(i+n-1)%n]:path[Math.max(0,i-1)], b=closed?path[(i+1)%n]:path[Math.min(n-1,i+1)], l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
  return [(b[1]-a[1])/l,-(b[0]-a[0])/l];
});
// Distance to an open line.
const toLine = (p, path) => {
  let best=9;
  for (let i=1;i<path.length;i++) {
    const [a,b]=path[i-1], dx=path[i][0]-a, dy=path[i][1]-b, t=clamp(((p[0]-a)*dx+(p[1]-b)*dy)/(dx*dx+dy*dy||1),0,1);
    best=Math.min(best,Math.hypot(p[0]-a-t*dx,p[1]-b-t*dy));
  }
  return best;
};
// Rows of points that bring their own normals (x y z nx ny nz). Every triangle looks along them.
const dressed = (rows, closed) => {
  const out=new Shape(), n=rows[0].length;
  const tri=(a,b,c)=>{ const g=S.cross(S.sub(b,a),S.sub(c,a)); if(S.len(g)>1e-11) S.dot(g,[3,4,5].map(k=>a[k]+b[k]+c[k]))<0 ? out.tri(a,c,b) : out.tri(a,b,c); };
  for (let i=1;i<rows.length;i++) for (let j=0;j<(closed?n:n-1);j++) {
    const k=(j+1)%n;
    tri(rows[i-1][j],rows[i-1][k],rows[i][k]); tri(rows[i-1][j],rows[i][k],rows[i][j]);
  }
  return out;
};
// Two directions across n, and a small turned piece standing on p along n.
const frameOf = n => { const u=S.unit(S.cross(Math.abs(n[1])<.9?[0,1,0]:[1,0,0],n)); return [u,S.cross(n,u)]; };
const spin = (p, n, profile, seg) => { const [u,w]=frameOf(n); return S.lathe(profile,seg,{place:([d,a,b])=>p.map((c,k)=>c+n[k]*d+u[k]*a+w[k]*b)}); };
// A plate with windows, all its edges are broken. It lies flat, place brings it onto the car.
function cutPlate(rim, windows, thick, { bevel=.0009, spots=[], gap=.003, step=.2, place }) {
  // Where a window comes close to the rim both need close points, or the triangles jump across.
  const out=new Shape(), h=thick/2, [edge,...holes]=[rim,...windows].map(p=>finer(S.ccw(p),step,true));
  const face=skin({rim:S.inset(edge,bevel),holes:holes.map(p=>({path:S.inset(p,-bevel)})),spots,lift:([a,b])=>[a,b,0],gap});
  out.add(face.map(([a,b])=>[a,b,h]).facing([0,0,1]),face.map(([a,b])=>[a,b,-h]).facing([0,0,-1]));
  const wall=(path,k)=>{
    const rows=[[-h,k*bevel],[-h+bevel,0],[h-bevel,0],[h,k*bevel]].map(([d,o])=>(o?S.inset(path,o):path).map(([a,b])=>[a,b,d]));
    for (let r=1;r<4;r++) path.forEach((_,i)=>{ const j=(i+1)%path.length, q=[rows[r-1][i],rows[r-1][j],rows[r][j],rows[r][i]]; k>0?out.quad(...q):out.quad(...q.reverse()); });
  };
  wall(edge,1); holes.forEach(p=>wall(p,-1));
  return out.map(place);
}
// Crossed wires of a mesh inside an outline. put(point, height) brings them onto the car.
function weave(path, put, { pitch=.0125, wide=.0017, step=.03, lean=.62, out }) {
  const made=new Shape(), mid=[0,1].map(k=>path.reduce((a,p)=>a+p[k],0)/path.length), far=Math.max(...path.map(p=>Math.hypot(p[0]-mid[0],p[1]-mid[1])))+pitch;
  for (const sign of [-1,1]) {
    const d=[Math.cos(lean),sign*Math.sin(lean)], n=[-d[1],d[0]], count=Math.ceil(far/pitch);
    for (let k=-count;k<=count;k++) {
      const at=(t,o=0)=>[0,1].map(i=>mid[i]+n[i]*(k*pitch+o)+d[i]*t);
      let from=null;
      for (let t=-far;t<=far+.004;t+=.004) {
        const is=t<=far&&away(at(t),path)<0;
        if (is&&from===null) from=t;
        if (!is&&from!==null) {
          const m=Math.max(1,Math.round((t-from)/step));
          made.add(sheet(range(m+1,i=>{ const q=lerp(from,t,i/m); return [[-.5,0],[0,.4],[.5,0]].map(([o,h])=>put(at(q,o*wide),(h+(sign>0?1.3:0))*wide)); }),{out}));
          from=null;
        }
      }
    }
  }
  return made;
}

module.exports = shape => {
  const { tail, rear, add, pair, line, at, flank, shoulder, hood } = shape;

  // ---- shape of the tail ---------------------------------------------------------------------------
  // The heights are those of the narrow base body. Our body may be wider and lower where the tail
  // starts: wider says how much, and up() takes a real height to its place on our car.
  const belt = .56, back = rear+.047;
  const wide = flank(tail,belt), deck = hood(tail,0);
  const lampSide = .9*wide, wider = wide-.757, up = y => along([[belt,0],[.722,.40],[.781,.48],[.90,.60],[1.04,1],[2,1]],y)[1]*(deck-1.04)+y;
  const across = x => x+wider*smooth(.05,.70,x)*x/.757;
  // Plan line at the belt. It ends in the direction in which the side of the body comes in.
  const drift = (flank(tail,belt)-flank(tail-.05,belt))/.05;
  const plan = measured(curve([[-.15,back-.003],[0,back],[.15,back-.003],[.30,back-.013],[.41,back-.028],[.52,back-.057],[.61,back-.097],
    [.67,back-.137],[.71,back-.182],[.738,back-.232]].map(([x,z])=>[Math.sign(x)*across(Math.abs(x)),z]).concat([[wide,tail],[wide-drift*.05,tail-.05]]),32).slice(32,-32));
  const sEnd = plan.at(-1)[0], planAt = s => along(plan,s).slice(1);
  const sAt = x => { const i=clamp(plan.findIndex(p=>p[1]>=x),1,plan.length-1), a=plan[i-1], b=plan[i]; return lerp(a[0],b[0],clamp((x-a[1])/(b[1]-a[1]),0,1)); };
  // The edge of the body: over the hatch from the middle to the shoulder, down to the side.
  const outline = z => [...range(150,i=>{ const x=at(z)[4]*i/150; return [x,hood(z,x),z]; }),...curve(shoulder(z).slice().reverse(),20)];
  const edge = measured(outline(tail));
  const edgeEnd = edge.at(-1)[0], sBow = sAt(across(.56));
  const edgeAt = (s, rows=edge) => {
    const u=Math.max(0,s-sBow), room=sEnd-sBow, start=.96*sBow;
    return along(rows,Math.min(s,sBow)*.96+.96*u-(start+.96*room-edgeEnd)*(u/room)**2).slice(1);
  };
  // The same places a little further forward on the body, and the height of the boot skin itself.
  const FORE = tail-.0125, before = outline(FORE).map((p,i)=>[edge[i][0],...p]), G = greenhouse(shape);
  const lid = (z,x) => { const l=tail-G.z1, w=G.boot(0,1)[0]; let s=(z-G.z1)/l, t=Math.abs(x)/w, p; for (let i=0;i<8;i++) { p=G.boot(s,t); s+=(z-p[2])/l; t*=x?Math.abs(x)/p[0]:1; } return p[1]; };
  // Side view of the middle: face of the bumper, its flat top, step at the hatch, lip.
  const side = measured(curve([[0,.52],[.0002,belt],[.0012,.60],[.0030,.64],[.0056,.68],[.0095,.710],[.0175,.732],[.034,.751],[.062,.765],[.087,.776],[.101,.788],[.106,.805],
    [.112,.842],[.128,.905],[.158,.982],[.176,1.010],[.205,1.027],[.240,1.036],[back-tail,1.04]].map(([d,y])=>[back-d,up(y)]),24).slice(24));
  const sideEnd = side.at(-1)[0];
  const levels = side.map(p=>[p[2],p[0]]), levelOf = y => along(levels,y)[1];
  const reachUp = s => { const [,y]=edgeAt(s); return sideEnd*lerp(1,(y-belt)/(deck-belt),.7); };
  const topOf = new Map();
  const top = s => { if(!topOf.has(s)) topOf.set(s,belt+reachUp(s)); return topOf.get(s); };
  // The edge of the body falls towards the side. The bumper below it stays level.
  const fall = y => { const q=clamp((y-up(.76))/(deck-up(.76)),0,1), h=.25; return q<h ? q*q/(h*(2-h)) : (2*q-h)/(2-h); };
  // Beside the lamp it goes over into the even roll of the body.
  const heightAt = (s,y,ey) => y-(deck-ey)*lerp(fall(y),clamp((y-belt)/(deck-belt),0,1),smooth(lampSide,sEnd,s));
  const outward = s => { const a=planAt(Math.max(0,s-.008)), b=planAt(Math.min(sEnd,s+.008)), l=Math.hypot(b[0]-a[0],b[1]-a[1]); return s<1e-6?[0,1]:[(a[1]-b[1])/l,(b[0]-a[0])/l]; };

  // The lower half of the bumper is cut away. The cut climbs slowly from the middle to its crest and
  // falls steeply in front of the corner. LOW is where it meets the side of the body.
  const LOW = .300, CREST = [.618,.508], FOOT = [.742,.318];
  const underPath = S.rounded([[0,.432,0],[sAt(.190),.432,.05],[sAt(CREST[0]),CREST[1],.034],[sAt(FOOT[0]),FOOT[1],.034],[sEnd,LOW,0]],8);
  // The bumper leans in below its widest line and flares out to a lip along the cut.
  const lip = curve([[.24,-.060],[.29,-.036],[.34,-.021],[.39,-.011],[.44,-.0045],[.49,-.0008],[.53,0],[belt,0],[.60,0]],12);
  const flare = (s,v) => .0095*smooth(.032,.009,toLine([s,v],underPath))*smooth(sEnd-.015,sEnd-.13,s);
  const base = (s,v) => {
    const [x,z]=planAt(s), far=clamp((z-tail)/(back-tail),0,1), [ox,oz]=outward(s);
    if (v<=belt) {
      const w=flank(tail,v)-wide, d=along(lip,v)[1]*smooth(0,.55,far)+flare(s,v);
      return [x+w*smooth(.3,1,s/sEnd)+ox*d,v,z+oz*d];
    }
    const t=(v-belt)/reachUp(s), [,pz,py]=along(side,t*sideEnd), [ex,ey,ez]=edgeAt(s), y=heightAt(s,py,ey);
    // Towards the corner the lamps stand a little deeper behind the bumper.
    const q=(back-pz)/(back-tail), a=q+.34*q*(1-q)*smooth(.2,.6,s)*smooth(sEnd,sEnd-.1,s), end=smooth(.72,1,s/sEnd);
    const last=heightAt(sEnd,py,edgeAt(sEnd)[1]);
    return [lerp(x,ex,a)+end*(flank(tail,last)-lerp(wide,edgeAt(sEnd)[0],a)),y,lerp(z,ez,a)];
  };
  // At the end the light has to run on from the side of the body.
  const beside = v => {
    const y=base(sEnd,v)[1], h=.004, t=Math.min(y,at(tail)[2]-h);
    return S.unit([1,-(flank(tail,t+h)-flank(tail,t-h))/(2*h),(flank(tail-.03,t)-flank(tail,t))/.03]);
  };
  const steep = (s,v) => {
    const h=.004, high=top(Math.abs(s)), a=S.sub(base(Math.min(sEnd,s+h),v),base(Math.max(0,s-h),v)), b=S.sub(base(s,Math.min(high,v+h)),base(s,Math.max(LOW-.03,v-h)));
    if (s<h) { const n=S.unit(S.cross([1,0,0],b)); return n[2]<0?S.mul(n,-1):n; }
    const n=S.unit(S.cross(a,b));
    return n[2]+n[0]<0 ? S.mul(n,-1) : n;
  };
  const normal = (s,v) => {
    const n=steep(s,v), k=smooth(sEnd-.09,sEnd,s)*smooth(belt+reachUp(sEnd)+.01,belt+.05,v);
    return k>0 ? S.unit(mix(n,beside(v),k)) : n;
  };
  const on = (s,v,d=0) => {
    const u=Math.abs(s), n=normal(u,v), p=base(u,v).map((c,i)=>c+n[i]*d);
    return s<0 ? S.mirror(p) : p;
  };
  const lit = ([s,v],d=0) => [...on(s,v,d),...normal(s,v)];
  // Finds the place on the skin that is seen at x, y from behind.
  const seen = (x,y) => {
    let s=x, v=y<belt?y:belt+(y-belt)*1.25;
    for(let i=0;i<30;i++) {
      const p=base(s,v), h=.002, a=S.sub(base(Math.min(sEnd,s+h),v),p), b=S.sub(base(s,v+h),p);
      const ax=a[0]/h, ay=a[1]/h, bx=b[0]/h, by=b[1]/h, det=ax*by-bx*ay, ex=x-p[0], ey=y-p[1];
      if (Math.hypot(ex,ey)<1e-6||Math.abs(det)<1e-6) break;
      s=clamp(s+.8*(ex*by-bx*ey)/det,0,sEnd-.001); v=clamp(v+.8*(ax*ey-ex*ay)/det,LOW,top(s));
    }
    return [s,v];
  };
  // The same for both sides of the car, d in front of the skin.
  const onTop = (x,y,d=.0004) => { const [s,v]=seen(Math.abs(x),y); return on(x<0?-s:s,v,d); };
  const outAt = (x,y) => { const [s,v]=seen(Math.abs(x),y), n=normal(s,v); return x<0?S.mirror(n):n; };
  // An edge that rolls inwards over the radius r and goes on as a wall of the depth deep. path is its
  // line in the flat with the opening on its right (way 1) or on its left (way -1).
  const rolled = (path, r, deep, steps, { way=1, closed=false }={}) => {
    const out=across2(path,closed).map(e=>e.map(c=>c*way)), foot=path.map((q,i)=>q.map((c,k)=>c-out[i][k]*r));
    const rows=path.map((q,i)=>{
      const f=foot[i], e=out[i], h=.002, n=normal(...f), E=S.unit(S.sub(base(clamp(f[0]+e[0]*h,0,sEnd),f[1]+e[1]*h),base(clamp(f[0]-e[0]*h,0,sEnd),f[1]-e[1]*h)));
      const row=range(steps+1,k=>{
        const a=k/steps*Math.PI/2, p=base(clamp(f[0]+e[0]*r*Math.sin(a),0,sEnd),f[1]+e[1]*r*Math.sin(a));
        return [...p.map((c,j)=>c-n[j]*r*(1-Math.cos(a))),...S.unit(n.map((c,j)=>c*Math.cos(a)+E[j]*Math.sin(a)))];
      });
      const last=row.at(-1);
      row.push([...[0,1,2].map(j=>last[j]-n[j]*deep),...last.slice(3)]);
      return row;
    });
    // foot: where the open skin has to end. rows: the band, from the skin to the end of the wall.
    return { foot, rows:rows[0].map((_,k)=>rows.map(q=>q[k])) };
  };

  // The same for a place that is seen at z, y from the side.
  const onSide = (z,y) => {
    let a=sAt(.5), b=sEnd;
    for(let i=0;i<24;i++) {
      const m=(a+b)/2; let lo=LOW, hi=top(m);
      for(let j=0;j<20;j++) { const v=(lo+hi)/2; if(base(m,v)[1]<y) lo=v; else hi=v; }
      const p=base(m,lo); if(p[2]>z) a=m; else b=m;
      if(i===23) return away([m,lo],lampPath)>-.004 ? on(m,lo,.0003) : null;
    }
  };

  // ---- openings ------------------------------------------------------------------------------------
  // The outline and size of the lamps stay with the basic body, only their distances grow a little.
  const lampAt = (x,y) => [.42+(x-.42)*(1+.9*wider)+.53*wider,up(y)];
  const lampPath = S.ccw(finer(curve([[.176,.800],[.1755,.822],[.181,.850],[.194,.873],[.218,.889],[.262,.8975],[.34,.8995],[.44,.9000],[.54,.897],[.605,.8895],
    [.640,.872],[.660,.846],[.6645,.824],[.659,.803],[.640,.787],[.60,.7815],[.50,.7805],[.34,.7815],[.215,.784],[.193,.7865],[.181,.792]],4,true),.024,true)
    .map(([x,y])=>seen(...lampAt(x,y))));
  // Pocket for the plate, half of it, from the middle of its top round to the middle of its foot.
  const PLATE = .621, pocketAt = S.rounded([[0,.712,0],[.232,.712,.022],[.176,.533,.022],[0,.533,0]],6);
  // Three gills beside it. Each is a blade: a thin tip near the plate, a steep end near the corner.
  const GILLS = [[.330,.575],[.296,.6085],[.262,.642]].map(([x,y],i)=>{ const e=.500-.021*i; return [[x,y,.004],[e,y+.0225,.006],[e-.0095,y+.0385,.006]]; });

  // The side of the body ends higher behind the wheel, the blade of the diffuser covers the cut.
  // The vent behind the wheel is a wave of its own. shell.js cuts both, see front.js.
  const trim = [[1.590,.193],[1.640,.200],[1.75,.226],[tail,LOW]];
  const VENT = [[1.704,.380,.022],[1.905,.592,.026],[1.936,.374,.024]], ventPath = S.ccw(finer(S.rounded(VENT,9),.03,true));
  const cutFront = shape.cut, below = [[trim[0][0],.05],...trim,[tail+.02,LOW],[tail+.02,.05]];
  // The flat pan and the strips beside it end where the diffuser begins.
  const pan = [[1.588,-1],[2.3,-1],[2.3,1],[1.588,1]];
  shape.cut = piece => pierce(cutFront(piece),[{path:pan,flat:p=>[p[2],p[0]],near:p=>p[1]<.16},
    ...[1,-1].flatMap(k=>[below,ventPath].map(path=>({path,flat:p=>[p[2],p[1]],near:p=>p[0]*k>.2&&p[2]>1.4})))]);

  // Bolts: a head with six sides on a copper washer. They are collected and drawn as two pieces.
  const bolts = near => {
    const heads=new Shape(), rings=new Shape();
    return { heads, rings, put:(p,n,r=.0052)=>{
      heads.add(spin(p,n,near?[[.0018,r],[.0058,r],[.0066,r*.82],[.0066,.0001]]:[[-.001,r],[.0055,r],[.0055,.0001]],6));
      if (near) rings.add(spin(p,n,[[-.0015,r*1.75],[.0027,r*1.72],[.0031,r*.9]],11));
    } };
  };

  // Puts the pieces of some stays into parts, one for each material, on both sides of the car.
  const addStays = (name, list) => { const by={}; for (const s of list) for (const [k,v] of Object.entries(s)) (by[k]=by[k]||[]).push(...v); for (const [k,v] of Object.entries(by)) add(name+'_'+k.toUpperCase(),pair(new Shape().add(v)),k,null,{crease:36}); };

  function tailEnd(detail) {
    const near=detail==='near', far=detail==='far', level=near?0:far?2:1;
    const pick=(...v)=>v[level], span_=(a,b,n)=>range(n,i=>lerp(a,b,i/n));
    const fix=bolts(near);
    tailSkin(detail,pick,span_,fix);
    lamps(detail,pick);
    plateAndMarks(detail,pick,fix);
    spray(pick);
    vents(detail,pick,fix);
    diffuser(detail,pick,fix);
    exhaust(detail,pick,fix);
    rainLight(pick,fix);
    roofVent(detail,pick,fix);
    if (!far) {
      add('REAR_BOLTS',fix.heads,'steel');
      if (near) add('REAR_WASHERS',fix.rings,COPPER);
    }
  }

  // ---- painted skin ----------------------------------------------------------------------------------------
  function tailSkin(detail,pick,span_,fix) {
    const near=detail==='near', far=detail==='far';
    const under=finer(underPath,pick(.014,.035,.09)), lamp=lampPath.filter((p,i)=>near||i%2===0);
    const cutEdge=rolled(under,.007,.026,pick(4,2,1)), lampEdge=rolled(lamp,.006,.010,pick(4,2,1),{way:-1,closed:true});
    const pocket=finer(pocketAt,pick(.02,.05,.2)).map(([x,y])=>seen(x,y)), plateEdge=rolled(pocket,.005,.006,pick(3,2,1));
    const gills=far?[]:GILLS.map(g=>rolled(S.ccw(finer(S.rounded(g,pick(4,2)),pick(.012,.018),true).map(([x,y])=>seen(x,y))),.0035,.016,pick(3,1),{way:-1,closed:true}));
    const rings=pick([.005,.012],[.008],[]), collar=rings.map(d=>S.inset(S.ccw(lampEdge.foot),-d)).at(-1)||S.ccw(lampEdge.foot);

    const cols=[...span_(0,.60,pick(20,11,6)),...span_(.60,sEnd,pick(18,9,5))];
    const rows=pick([.32,.342,.364,.386,.408,.43,.452,.474,.495,.515,.537],[.345,.39,.43,.47,.51],[.38,.46]);
    const upper=pick([.585,.61,.635,.66,.68,.694,.704,.712,.719,.726,.733,.741,.750,.759,.768,.777,.786,.795,.81,.827,.845,.865,.89,.915,.94,.965,.985,1.000,1.012,1.021,1.029,1.035],
      [.61,.65,.688,.707,.72,.733,.75,.768,.785,.82,.86,.90,.94,.98,1.006,1.022,1.033],[.64,.704,.725,.75,.78,.82,.90,.97,1.01,1.03]).map(y=>levelOf(up(y))/sideEnd);
    const rowsAt=s=>[...rows,belt,...upper.map(t=>belt+t*reachUp(s))].filter(v=>v<top(s)-.005);

    // The corner of the bumper is a piece of its own. Its gap climbs from the crest of the cut to the
    // lamp, and the artwork of the side ends there. Above the lamp it ends at the gap of the hatch.
    const nearest=(path,q)=>path.reduce((b,p,i)=>Math.hypot(p[0]-q[0],p[1]-q[1])<Math.hypot(path[b][0]-q[0],path[b][1]-q[1])?i:b,0);
    const steps=(a,b)=>{ const n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/pick(.006,.012,.04))); return range(n+1,i=>mix(a,b,i/n)); };
    const from=cutEdge.foot[nearest(cutEdge.foot,[sAt(.605),.515])], onLamp=q=>{ const i=nearest(collar,q); return [collar[i],S.ccw(lampEdge.foot)[i]]; };
    const lower=onLamp(seen(...lampAt(.470,.7805))), higher=onLamp(seen(...lampAt(.617,.888)));
    const goal=range(400,i=>sEnd*i/400).find(u=>edgeAt(u)[0]>=.64);
    const cornerGap=steps(from,lower[0]), hatchGap=steps(higher[0],[goal,top(goal)]).slice(0,-1);
    const artLine=[...cornerGap,lower[1],higher[1],...hatchGap,[goal,top(goal)]].map(q=>{ const p=base(...q); return [p[1],p[0]-1e-4]; });
    const artEnd=y=>along(artLine,y)[1];

    // Rows that follow the edges, loose points everywhere else.
    const follow=(line,list)=>list.flatMap(d=>{ const o=across2(line); return line.map((p,i)=>[p[0]-o[i][0]*d,p[1]-o[i][1]*d]).filter(p=>p[0]>.004&&p[0]<sEnd-.004&&toLine(p,line)>d*.96); });
    const nearCut=pick([.006,.013,.020,.027,.035],[.012,.030],[.03]), nearPlate=pick([.006,.014],[.012],[]), room0=pick(.041,.040,.045), room1=pick(.018,.018,.02);
    const bands=[...follow(cutEdge.foot,nearCut),...follow(plateEdge.foot,nearPlate)];
    const gaps=[...cornerGap.slice(1,-1),...hatchGap.slice(1)], free=pick(.0045,.008,.02);
    const loose=[...bands,...cols.slice(1).flatMap(s=>rowsAt(s).map(v=>[s,v])).filter(p=>toLine(p,cutEdge.foot)>room0&&toLine(p,plateEdge.foot)>room1)]
      .filter(p=>toLine(p,cornerGap)>free&&toLine(p,hatchGap)>free);
    const low0=cutEdge.foot.at(-1)[1], wall=span_(low0,top(sEnd),pick(18,9,5)).slice(1).map(v=>[sEnd,v]);
    // The line in the middle needs the points of these rows too, or the flange would show a dent there.
    const p0=plateEdge.foot[0][1], p1=plateEdge.foot.at(-1)[1], c0=cutEdge.foot[0][1];
    const middle=[...nearCut.map(d=>c0+d).filter(v=>v<p1-.008),...nearPlate.flatMap(d=>[p1-d,p0+d]).filter(v=>v>p0||v>c0+room0),
      ...rowsAt(0).filter(v=>v>p0+room1||v<p1-room1&&v>c0+room0)].sort((a,b)=>b-a);
    const rim=[...cutEdge.foot,...wall,[sEnd,top(sEnd)],...cols.slice().reverse().map(s=>[s,top(s)]),
      ...middle.filter(v=>v>p0).map(v=>[0,v]),...plateEdge.foot,...middle.filter(v=>v<p1).map(v=>[0,v])];
    const cut=skin({rim,holes:[{path:lampEdge.foot,rings},...gills.map(g=>({path:g.foot,rings:[.004]}))],spots:[...loose,...gaps],lift:q=>lit(q),gap:pick(.0025,.005,.01)}).facing(p=>[p[0]*.5,.3,1]);
    cut.add(dressed(cutEdge.rows),dressed(plateEdge.rows),...[lampEdge,...gills].map(e=>dressed(e.rows,true)));
    // A channel with the same light runs on under the body and hides the joint. It lies deep enough not
    // to flicker, and its front side rises again, so no look through the joint gets past it.
    const channel=[[0,0],[.0015,pick(.0028,.0032,.0045)],[.0100,pick(.0028,.0032,.0045)],[.0125,pick(.0009,.0012,.0030)]];
    const strip=(points,ahead)=>{
      const list=points.map(q=>lit(q)), rows=list.map((p,i)=>{ // t runs forward on the body, n looks out of it
        const a=list[Math.max(0,i-1)], b=list[Math.min(list.length-1,i+1)], t=S.unit(S.sub(ahead(points[i],p),p)), m=S.unit(S.cross(t,S.sub(b,a))), n=S.dot(m,p.slice(3))<0?S.mul(m,-1):m;
        return { p:channel.map(([l,d])=>[...[0,1,2].map(k=>p[k]+t[k]*l-n[k]*d),...p.slice(3)]), n, t };
      });
      for (let i=1;i<rows.length;i++) for (let k=1;k<channel.length;k++) {
        const [a,b]=[rows[i-1],rows[i]], [dl,dd]=[0,1].map(j=>channel[k][j]-channel[k-1][j]);
        cut.add(new Shape().quad(a.p[k-1],b.p[k-1],b.p[k],a.p[k]).facing(S.add(S.mul(b.n,dl),S.mul(b.t,dd))));
      }
    };
    strip([[sEnd,low0],...wall,[sEnd,top(sEnd)]],(q,p)=>[flank(FORE,p[1]),p[1],FORE]);
    strip([...cols,sEnd].map(s=>[s,top(s)]),([s])=>edgeAt(s,before));
    // The middle has a picture of its own, laid on from behind. Where the bumper runs forward to the lamps it is laid on along the surface.
    const middleUV=p=>tailSpot(p[0],p[1]+.45*Math.max(0,planZ(p[0])-p[2]-.030)).map(v=>v/4096);
    add('TAIL',new Shape(),'paint',null,shaded(new Shape().add(cut,mirrored(cut)),three=>three.some(p=>Math.abs(p[0])<artEnd(p[1]))?three.map(middleUV):three.map(sideUV)));

    // A copper bead sits in the cut edge.
    const hem=cutEdge.rows.at(-1), bead=cutEdge.rows.at(-2).map((p,i)=>mix(p,hem[i],.62).slice(0,3).map((c,k)=>c+p[k+3]*.0006));
    const beads=bead.filter((p,i)=>p[0]<.748);
    add('CUT_BEAD',line([...beads.slice(1).reverse().map(S.mirror),...beads],pick(.0026,.0026,.004),pick(6,4,3)),COPPER);
    // Dark room behind the cut: up behind the edge, over to the crash beam and down to the diffuser.
    // Its front wall steps back near the side, where the duct of the vent needs the room.
    const wallZ=x=>lerp(1.90,1.945,clamp((x-.70)/.04,0,1)), ground=(x,z)=>rampY(Math.min(x,.80),z)+.002;
    // It starts a little behind the wall of the edge, or the light would shine between them.
    const start=cutEdge.rows.at(-2).map((p,i)=>mix(p,hem[i],.9).slice(0,3).map((c,k)=>c-p[k+3]*.0015));
    const room=start.map((p,i)=>{
      const [s,v]=under[i], [x,z]=planAt(s), [ox,oz]=outward(s), high=s<sAt(CREST[0])?Math.min(.535,v+.028):.535, w=wallZ(x);
      return [p,[x-ox*.062,high,z-oz*.062],[x,high,w],[Math.min(x*1.02,bladeX(w)-.0045),ground(x,w),w]];
    }).filter((p,i,l)=>!i||i===l.length-1||i%pick(3,2,1)===0);
    const walls=new Shape().add([0,1,2].map(k=>sheet(room.map(r=>[r[k],r[k+1]]),{out:p=>[-.2*p[0],.36-p[1],2-p[2]]})));
    // A wall from the last point of the edge to the end of the front wall. It stops the look
    // that comes from the other side of the car and slips past the edge.
    const [e0,e1,e2,e3]=room.at(-1), e4=[e0[0],ground(e0[0],e0[2]),e0[2]];
    walls.add(new Shape().tri(e0,e1,e2).tri(e0,e2,e3).tri(e0,e3,e4).facing([-.3,0,-1]));
    add('TAIL_ROOM',pair(walls),'dark');

    // The gills end in a dark box.
    if (!far) add('GILL_DUCTS',pair(new Shape().add(gills.map(g=>{
      const rim_=g.rows.at(-1).map(p=>p.slice(0,3)), mid=S.mul(rim_.reduce(S.add,[0,0,0]),1/rim_.length);
      return loft([rim_,rim_.map(p=>[p[0],p[1]+.012,p[2]-.030])],{caps:[false,true]}).facing(p=>[mid[0]-p[0],mid[1]-p[1],.02]);
    }))),'dark');

    // ---- gaps -------------------------------------------------------------------------------------------
    const gap=seen(0,up(.842))[1], inner=seen(...lampAt(.184,.842))[0];
    add('BOOT_GAP',line(range(pick(17,9,5),(i,n)=>on(lerp(-inner,inner,i/(n-1)),gap,pick(-.0008,-.0008,.0006))),.0042,pick(6,4,3)),'dark');
    // The joint of the bumper climbs up the side and bends round to the lamp.
    const sideAt=(z,y)=>{
      if(y<=at(z)[2]) return [flank(z,y)+.0007,y,z];
      let a=.4, b=flank(z,y); for(let i=0;i<24;i++) { const m=(a+b)/2; if(shape.top(z,m)>y) a=m; else b=m; }
      return [a+.0006,y+.0005,z];
    };
    const joint=[...curve([[.310,1.9765],[.345,1.967],[.38,1.962],[.44,1.960],[.66,1.960],[.715,1.9605],[.764,1.9625],[.789,1.967],[.805,1.975],[.814,1.984]],pick(4,2,2)).map(([y,z])=>sideAt(z,up(y))),
      ...curve([[.815,tail+.001],[.823,1.998],[.828,2.010],[.831,2.023],[.833,2.036],[.833,2.052],[.833,2.066]],pick(3,2,2)).map(([y,z])=>onSide(z,up(y))).filter(p=>p)];
    const lidGap=G.skin(tail-.006,.6425).p; // the gap of the boot lid in shell.js begins here
    const thin=pick(.0018,.0024,.0028), few=(l,n)=>l.filter((p,i)=>i%n===0||i===l.length-1);
    add('REAR_SEAM',pair(new Shape().add(line(joint,thin,pick(5,4,3)),line([...[higher[1],...few([...hatchGap,[goal,top(goal)]],2)].map(q=>on(...q,.0007)),lidGap],pick(.0024,.0024,.0032),pick(5,4,3)),
      line([[cornerGap[0][0],cornerGap[0][1]-.006],...few(cornerGap,3),lower[1]].map(q=>on(...q,.0007)),thin,pick(5,4,3)))),'rubber');

    // Bolts hold the bumper along the cut and on both sides of its corner piece.
    if (far) return;
    const track=measured(follow(cutEdge.foot,[.0165])), put=(s,v)=>[1,-1].forEach(k=>fix.put(on(k*s,v),k<0?S.mirror(normal(s,v)):normal(s,v)));
    for (const l of [.055,.165,.275,.385,.495,.60,.735]) put(...along(track,l).slice(1));
    const middleGap=mix(cornerGap[0],cornerGap.at(-1),.62);
    for (const d of [-.020,.020]) put(middleGap[0]+d,middleGap[1]);
  }

  // ---- lamp units ------------------------------------------------------------------------------------------
  // Under one cover stand three breaking waves of red light. In the hollow of each wave is the brake
  // lamp. A clear blade towards the middle is the reversing lamp, an amber one at the corner turns.
  function lamps(detail,pick) {
    const near=detail==='near', far=detail==='far', path=S.ccw(lampPath.filter((p,i)=>near||i%2===0)), DEEP=-.034;
    const lay=(p,d)=>p.map(([s,v])=>on(s,v,d)), middle=path.reduce((a,p)=>a+p[1],0)/path.length;
    // Inside the housing one direction for each s, or the bend of the skin below the lamp would show in it.
    const within=(s,v,d)=>{ const p=on(s,v), n=normal(s,middle); return p.map((c,k)=>c+n[k]*d); };
    const [s0,s1,v0,v1]=[0,1].flatMap(k=>[Math.min(...path.map(p=>p[k])),Math.max(...path.map(p=>p[k]))]), step=pick(.018,.04,.09);
    const inside=range(Math.ceil((s1-s0)/step),i=>s0+(i+.5)*step).flatMap(s=>range(Math.ceil((v1-v0)/step),i=>[s,v0+(i+.5)*step]));
    const fill=(rim,put)=>skin({rim,spots:inside,lift:put,gap:step*.4}).facing([.2,.3,1]);
    const towards=p=>[lampAt(.42,.84)[0]-p[0],up(.84)-p[1],.3];
    add('TAIL_BEZELS',pair(loft([[-.0022,-.0130],[.0012,-.0030],[.0032,-.0024],[.0052,-.0034],[.0056,-.0080]].map(([o,d])=>lay(S.inset(path,o),d)),{caps:false}).facing([.2,.3,1])),'gasket');
    add('TAIL_COVER',pair(fill(S.inset(path,.0044),([s,v])=>on(s,v,-.0044))),'glass');
    const inner=S.inset(path,.0050);
    add('TAIL_PODS',pair(new Shape().add(loft([lay(inner,-.0065),inner.map(q=>within(...q,DEEP))],{caps:false}).facing(towards),fill(inner,([s,v])=>within(s,v,DEEP)))),'smoke');

    // A flat outline in the numbers of the lamp opening, standing on the floor of the housing.
    // lit: only so much of it below its face glows. The rest is a dark foot, so the light keeps a clean edge.
    const feet=new Shape(), solid=(points,foot,high,n,lit,most=8)=>{
      const bevel=.0014;
      // The corners move first and are rounded then, so that thin tips stay clean.
      const sharp=S.ccw(points.map(p=>lampAt(p[0],p[1]))), radius=(points[0]===S.ccw(points)[0]?points:points.slice().reverse()).map(p=>p[2]);
      const ringOf=o=>{ const q=S.rounded((o?S.inset(sharp,o):sharp).map((p,i)=>[...p,radius[i]]),n); return q.flatMap((p,i)=>{ const e=q[(i+1)%q.length], m=i%(n+1)===n?Math.min(most,pick(8,3,1)):1; return range(m,k=>mix(p,e,k/m)); }); };
      const row=([o,d])=>ringOf(o).map(([x,y])=>within(...seen(x,y),d)), rows=[[0,lit?high-lit:foot],[0,high-bevel],[bevel*.35,high-bevel*.3],[bevel,high]].map(row);
      if (lit) feet.add(loft([row([0,foot]),rows[0]],{caps:false}));
      const s=loft(rows,{caps:false}), cap=new Shape(), last=rows.at(-1);
      for (const [a,b,c] of S.triangles(ringOf(bevel))) cap.tri(last[a],last[b],last[c]);
      return s.add(cap.facing([.2,.3,1]));
    };
    const wave=x=>[[x-.002,.7975,.003],[x+.088,.8885,.006],[x+.113,.7975,.003],[x+.1030,.7975,.002],[x+.0835,.8700,.005],[x+.0135,.7975,.003]];
    const heartOf=x=>[[x+.044,.7975,.003],[x+.0790,.8330,.004],[x+.0885,.7975,.003]];
    const n=pick(4,2,1), dots=new Shape();
    for (const [i,x] of [.250,.364,.478].entries()) {
      add('TAIL_WAVE_'+i,pair(solid(wave(x),DEEP,-.0125,n,.0045)),'ledRed',null,{lamp:'tail'});
      add('BRAKE_WAVE_'+i,pair(solid(heartOf(x),DEEP,-.0190,n,.0045)),'red',null,{lamp:'brake'});
      // Six bright points stand on each brake lamp, in rows that follow its slope.
      if (near) for (const [a,b] of [[.0545,.8020],[.0650,.8020],[.0755,.8020],[.0655,.8105],[.0755,.8105],[.0755,.8190]]) {
        const [s,v]=seen(...lampAt(x+a,b)); dots.add(spin(within(s,v,-.0190),normal(s,middle),[[-.0004,.0034],[.0013,.0030],[.0025,.0001]],6));
      }
    }
    if (near) add('BRAKE_POINTS',pair(dots),'ledRed',null,{lamp:'brake'});
    add('LAMP_FEET',pair(feet),'glossBlack');
    const clear=[[.196,.7985,.004],[.196,.825,.006],[.243,.876,.006],[.2475,.850,.006],[.2335,.7985,.004]], amber=[[.598,.7985,.004],[.578,.8840,.006],[.606,.8785,.008],[.643,.856,.012],[.646,.818,.012],[.632,.7985,.006]];
    // The reversing lamp is a stack of four clear bars that follow the slope of that corner.
    const leftOf=y=>y<.825?.196:lerp(.196,.243,(y-.825)/.051), rightOf=y=>y<.850?lerp(.2335,.2475,(y-.7985)/.0515):lerp(.2475,.243,(y-.850)/.026);
    const clearBars=far?[clear]:[[.7990,.8125],[.8175,.8310],[.8360,.8495],[.8545,.8665]].map(([a,b])=>[[leftOf(a),a,.0025],[rightOf(a),a,.0025],[rightOf(b),b,.0025],[leftOf(b),b,.0025]]);
    add('REVERSE_BLADE',pair(new Shape().add(clearBars.map(p=>solid(p,DEEP,-.0150,far?n:1,0,far?1:2)))),'lens',null,{lamp:'reverse'});
    add('TURN_BLADE',pair(solid(amber,DEEP,-.0150,n)),'amber',p=>spotOn('turnLens',clamp((Math.abs(p[0])-lampAt(.570,0)[0])/.09,.03,.97),clamp((lampAt(0,.892)[1]-p[1])/.10,.03,.97)),{lamp:'none'});
    if (far) return;
    // Fine ribs run in step with the climbing side of each wave and fill the floor between two waves.
    const ribs=new Shape(), climb=S.unit([.090,.091,0]), full_=[...[.250,.364,.478].flatMap(x=>[wave(x),heartOf(x)]),clear,amber].map(p=>S.ccw(p.map(q=>q.slice(0,2))));
    for (const x of [.250,.364,.478,.592]) for (let q=.0115;q<.115;q+=pick(.0066,.0132)) {
      const p=(t,o=0)=>[x-.002-q+climb[0]*t-climb[1]*o,.7975+climb[1]*t+climb[0]*o];
      const free=range(140,i=>i*.001).filter(t=>full_.every(f=>away(p(t),f)>.0032)&&away(seen(...lampAt(...p(t))),path)<-.0075);
      if (free.length<9) continue;
      ribs.add(sheet(range(Math.max(2,Math.round(free.length/pick(16,50))+1),(i,m)=>[[.0010,0],[0,.0026],[-.0010,0]].map(([o,h])=>within(...seen(...lampAt(...p(lerp(free[0],free.at(-1),i/(m-1)),o))),DEEP+h))),{out:[.2,.2,1]}));
    }
    add('LAMP_RIBS',pair(ribs),'lead');
    // The screws that hold the unit, a bright line over each wave and a bright rim round the amber lamp.
    if (near) {
      const crests=[.250,.364,.478].map(x=>line([[x+.004,.8075],[x+.030,.8360],[x+.056,.8635],[x+.0785,.8885]].map(([a,b])=>within(...seen(...lampAt(a,b)),-.0145)),.0013,5));
      const round=S.rounded(S.inset(S.ccw(amber.map(p=>lampAt(p[0],p[1]))),-.0030).map(p=>[...p,.008]),4), rim=finer(round,.02,true).map(q=>within(...seen(...q),-.0162));
      add('LAMP_LINES',pair(new Shape().add(crests,S.tube(rim,.0014,{seg:5,closed:true}))),COPPER);
      const screws=[[.2215,.806],[.572,.8060]].map(([x,y])=>{ const [s,v]=seen(...lampAt(x,y)); return spin(within(s,v,DEEP),normal(s,middle),[[0,.0062],[.0040,.0062],[.0046,.0050],[.0020,.0044],[.0020,.0001]],14); });
      add('TAIL_SCREWS',pair(new Shape().add(screws)),'steel');
      // A bright line runs round the inside of the housing, and a printed scale along its lower edge.
      add('LAMP_HALO',pair(S.tube(S.inset(path,.0066).filter((_,i)=>i%2===0).map(q=>within(...q,-.0150)),.0012,{seg:4,closed:true})),'polish');
      const ticks=new Shape();
      for (let i=0;i<46;i++) { const x=.226+.008*i, long=i%5?.0034:.0062; ticks.add(sheet([0,1].map(t=>[[-.0008,0],[0,.0022],[.0008,0]].map(([o,h])=>within(...seen(...lampAt(x+o,.7868+long*t)),DEEP+h))),{out:[.2,.3,1]})); }
      add('LAMP_SCALE',pair(ticks),BONE);
    }
  }
  // Third brake lamp: one thin line in the hatch. Its ends fall steeply.
  function brakeLine(pick) {
    const y=up(.984), rows=(half,out)=>range(pick(41,17,7),(i,n)=>{
      const x=lerp(-1,1,i/(n-1)), q=x*.262, drop=.017*smooth(.226,.262,Math.abs(q));
      return S.ccw(roundRect(half*2,.0034,.0016,2)).map(([a,b])=>onTop(q*(out?1:.985),y-drop+a,b+(out?.0010:.0036)));
    });
    add('BRAKE_FRAME',loft(rows(.0072,true)).solid(),'gasket');
    add('BRAKE_STRIP',loft(rows(.0034,false)).solid(),'ledRed',null,{lamp:'brake'});
  }

  // ---- number plate, lettering, side markers ---------------------------------------------------------------------
  // A picture laid on the painted skin takes its light from the skin below, so only the print shows.
  function sticker(name, piece, x0, y0, w, h, [n,m], lift) {
    const rows=range(n,i=>range(m,j=>{ const x=x0+lerp(-w/2,w/2,i/(n-1)), y=y0+lerp(-h/2,h/2,j/(m-1)); return [...onTop(x,y,lift),...outAt(x,y)]; })), s=new Shape();
    for(let i=1;i<n;i++) for(let j=1;j<m;j++) { s.tri(rows[i-1][j-1],rows[i][j-1],rows[i][j]); s.tri(rows[i-1][j-1],rows[i][j],rows[i-1][j]); }
    add(piece,new Shape(),'paint',null,shaded(s.facing([0,.2,1]),three=>three.map(p=>decal(name,.5-(p[0]-x0)/w,.5+(y0-p[1])/h))));
  }
  function plateAndMarks(detail,pick,fix) {
    const near=detail==='near', far=detail==='far';
    brakeLine(pick);
    // Black pocket with a level floor behind the painted edge.
    const floor=back-.034, half=finer(pocketAt,pick(.02,.05,.2)), full=S.ccw([...half,...half.slice(1,-1).reverse().map(([x,y])=>[-x,y])]);
    const mouth=S.inset(full,-.0038).map(([x,y])=>onTop(x,y,-.0085)), // it begins outside the painted wall
       foot=full.map(([x,y])=>[x*.985,PLATE+(y-PLATE)*.975,floor]);
    const cap=new Shape(); for (const [a,b,c] of S.triangles(foot.map(p=>[p[0],p[1]]))) cap.tri(foot[a],foot[b],foot[c]);
    add('PLATE_POCKET',new Shape().add(loft([mouth,foot],{caps:false}).facing(p=>[-p[0],PLATE-p[1],0]),cap.facing([0,0,1])),'black');
    const flat=([x,y,d])=>[x,PLATE-.004+y,floor+d];
    add('PLATE_HOLDER',plate(roundRect(.322,.156,.008,pick(4,2,1)),.0075,{bevel:.002,place:([x,y,d])=>flat([x,y,d+.004])}),'gasket');
    add('PLATE',plate(roundRect(.306,.1435,.007,pick(4,2,1)),.0025,{place:([x,y,d])=>flat([x,y,d+.0137])}),'paint',p=>decal('plate',.5-p[0]/.31,.5+(PLATE-.004-p[1])/.147));
    if (!far) for (const x of [-.1,.1]) for (const y of [-.0605,.0605]) fix.put(flat([x,y,.0162]),[0,0,1],.0036);
    // Two lamps hang from the upper edge and shine down on the plate.
    const lampOf=x=>([a,b,c])=>{ const t=-.62; return [x+a,.6905+b*Math.cos(t)-c*Math.sin(t),floor+.0235+b*Math.sin(t)+c*Math.cos(t)]; };
    add('PLATE_LAMPS',[-.052,.052].map(x=>S.box(.050,.013,.014,{bevel:pick(.003,.002,0),steps:pick(2,1,1),place:lampOf(x)})),'gasket');
    add('PLATE_LIGHTS',[-.052,.052].map(x=>S.box(.038,.004,.0085,{bevel:near?.0012:0,place:([a,b,c])=>lampOf(x)([a,b-.0072,c])})),'lens',null,{lamp:'side'});
    if (near) { // a small camera between them looks back when the car reverses
      add('REAR_CAMERA',S.box(.026,.017,.018,{bevel:.003,steps:2,place:lampOf(0)}),'gasket');
      const eye=rows=>S.lathe(rows,14,{place:([d,a,b])=>lampOf(0)([a,b-.0015,.0082+d])});
      add('CAMERA_RING',eye([[0,.0064],[.0022,.0064],[.0030,.0054],[.0016,.0046]]),COPPER); add('CAMERA_EYE',eye([[.0014,.0048],[.0026,.0030],[.0030,.0001]]),'glossBlack');
    }
    sticker('rear','REAR_SCRIPT',0,.4965,.324,.054,[pick(25,13,7),pick(7,4,3)],pick(.0022,.003,.005));
    sticker('emblem','REAR_EMBLEM',0,up(.905),.082,.070,[pick(7,4,3),pick(7,4,3)],pick(.0022,.003,.005));
    if (!far) { // arrow over the tow hook
      const arrow=[[-.513,.5425],[-.487,.5425],[-.500,.5240]].map(([x,y])=>onTop(x,y,.0022));
      add('TOW_ARROW',new Shape().tri(...arrow).facing([0,0,1]),BONE);
    }
    // Side markers: thin red blades above the vents.
    const dir=S.unit([1,.40,0]), marker=([u,v,d])=>flankAt(1.862+dir[0]*u-dir[1]*v,.655+dir[1]*u+dir[0]*v,d);
    const thin=(l,h)=>[[-l/2,-h/2,.003],[l/2-.012,-h/2,.003],[l/2,h/2,.003],[-l/2+.012,h/2,.003]];
    // They are flat over a round side, so far away with its few points they stand out a little more.
    const proud=far?.0095:.0075;
    add('MARKER_FRAMES',pair(plate(S.rounded(thin(.128,.023),pick(4,2,1)),proud,{bevel:.0015,place:([u,v,d])=>marker([u,v,d-.002])}).solid()),'gasket');
    add('SIDE_REFLECTORS',pair(plate(S.rounded(thin(.112,.0135),pick(4,2,1)),proud+.003,{bevel:.003,steps:pick(3,1,1),place:([u,v,d])=>marker([u,v,d-.001])}).solid()),'red',null,{lamp:'marker'});
    // Quick pins in the hatch, each with its ring on a short wire. From further away the copper disc and the head stay.
    const pins=new Shape(), wires=new Shape(), discs=new Shape();
    for (const k of [-1,1]) {
      const x=k*.535, y=up(.957), p=onTop(x,y,0), n=outAt(x,y), at2=d=>p.map((c,i)=>c+n[i]*d), [u,w]=frameOf(n);
      discs.add(spin(p,n,near?[[-.002,.019],[.0023,.019],[.0033,.0175],[.0033,.0062]]:[[-.004,.019],[pick(0,.0033,.0060),.0185],[pick(0,.0033,.0060),.0001]],pick(24,12,8)));
      if (!far) pins.add(spin(p,n,[[.001,.0055],[.0125,.0055],[.0145,.0040],[.0145,.0001]],pick(14,6)));
      if (!near) continue;
      const go=(a,b,d)=>at2(d).map((c,i)=>c+u[i]*a+w[i]*b);
      wires.add(line([go(-.011,0,.0085),go(.011,0,.0085)],.0013,6),S.tube(circle(.0075,14).map(([a,b])=>go(.0185+a,b,.0062+.10*a)),.0011,{seg:5,closed:true}));
      wires.add(line(curve([[.026,0,.0045],[.034,-.012,.0035],[.030,-.026,.0032],[.016,-.030,.0032]],4).map(q=>go(...q)),.0009,5));
    }
    add('HATCH_DISCS',discs,COPPER);
    if (!far) add('HATCH_PINS',pins,'steel');
    if (near) add('HATCH_WIRES',wires,'steel');
    // A rubber ring on each side holds the bumper to the car.
    if (far) return;
    const p=flankAt(1.9605,.708), latch=ringLatch(seat(p,S.unit(S.sub(flankAt(1.9605,.708,.01),p))),near?0:1);
    add('LATCH_CUPS',pair(latch.cups),COPPER,null,{crease:40}); add('LATCH_BANDS',pair(latch.band),'rubber');
  }

  // Spray: thin splinters come off the rear pillars, fly to the middle and get fewer and smaller on the
  // way. They go on from the artwork of the sides. Cut film on the skin, it takes its light from there.
  function spray(pick) {
    const FREE=1.984, films=range(3,()=>new Shape()), tones=[.28,.48,.68].map(t=>decal('emblem',.5,t)); // bone, copper, foam: inside the three crests
    const flat=([x,z],d)=>{ // on the boot skin, in x and z
      const h=.004, y=lid(z,x), n=S.unit([-(lid(z,x+h)-lid(z,x-h))/(2*h),1,-(lid(z+h,x)-lid(z-h,x))/(2*h)]);
      return [x+n[0]*d,y+n[1]*d,z+n[2]*d,...n];
    };
    const steep_=([x,y],d)=>[...onTop(x,y,d),...outAt(x,y)]; // on the hatch below it, in x and y
    // Feet of the wing, pins, brake line and emblem stay free.
    const onBoot=([x,z])=>x>.05&&Math.hypot(x-STAY[0],z-STAY[1])>.046&&x<.60-.30*Math.max(0,z-1.86)&&z>1.70&&z<FREE-.012&&(Math.abs(x-.335)>.043||z<1.758||z>2);
    const lampRim=S.ccw(lampPath), onHatch=([x,y])=>x>.07&&x<.60&&y<hood(tail,x)-.012&&away(seen(x,y),lampRim)>.014&&Math.hypot(x-.535,y-up(.957))>.055&&(x>.285||Math.abs(y-up(.978))>.022);
    const lift=pick(.0024,.0032,.0050), placed=[], put=(place,at_,u,v,size,tone)=>{
      const p=([a,b])=>[at_[0]+size*(u[0]*a+v[0]*b),at_[1]+size*(u[1]*a+v[1]*b)], ends=[[0,0],[2.3,.62],[.62,-.30]], middle=ends.map((e,i)=>mix(e,ends[(i+1)%3],.5));
      const ok=place===flat?onBoot:onHatch, heart=p([1,.12]), room=1.55*size; if (![...ends,...middle].every(e=>ok(p(e)))||placed.some(q=>q[0]===place&&Math.hypot(q[1]-heart[0],q[2]-heart[1])<room+q[3])) return;
      placed.push([place,...heart,room]);
      const P=ends.map(e=>place(p(e),lift)), M=middle.map(e=>place(p(e),lift)), up_=P[0].slice(3);
      for (const t of pick(1,1,0)?[[P[0],M[0],M[2]],[M[0],P[1],M[1]],[M[2],M[1],P[2]],[M[0],M[1],M[2]]]:[P]) films[tone].add(new Shape().tri(...t).facing(up_));
    };
    // The same row of throws on every build. What would touch a part or another splinter is left out.
    let seed=11; const roll=()=>{ seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; };
    for (let i=0;i<90;i++) {
      const f=roll()**1.7, z=lerp(1.71,1.965,roll()), size=lerp(.036,.011,f**.7)*lerp(.6,1.2,roll()), a=lerp(.35,.75,roll());
      put(flat,[lerp(.64,.06,f),z],[-Math.cos(a),Math.sin(a)],[Math.sin(a),Math.cos(a)],size,i%3);
    }
    for (let i=0;i<40;i++) {
      const f=roll()**1.7, y=lerp(.915,1.018,roll()), size=lerp(.026,.009,f**.7)*lerp(.6,1.2,roll()), a=lerp(.35,.75,roll());
      put(steep_,[lerp(.60,.10,f),up(y)],[-Math.cos(a),-Math.sin(a)],[-Math.sin(a),Math.cos(a)],size,i%3);
    }
    const [print]=films.reduce((done,s,k)=>[shaded(new Shape().add(s,mirrored(s)),three=>three.map(()=>tones[k]),...done)],[]);
    add('HATCH_SPRAY',new Shape(),'paint',null,print);
  }

  // ---- roof vent: a low hood of carbon that climbs slowly to the rear and ends open, with a mesh in its mouth ------------
  function roofVent(detail,pick,fix) {
    const near=detail==='near', far=detail==='far', z0=.088, z1=.318, wide=t=>lerp(.066,.098,t**.8), high=t=>.004+.034*smooth(-.18,1,t)**1.25*(1-.06*t);
    const on=(x,z,h)=>{ const {p,n}=G.skin(z,Math.abs(x)); return [x<0?-(p[0]+n[0]*h):p[0]+n[0]*h,p[1]+n[1]*h,p[2]+n[2]*h]; };
    // Across: a flat middle, round shoulders, steep sides and a narrow flange on the roof.
    const across_=pick([[-1.17,-.0012],[-1.165,.0024],[-1.045,.0027],[-1,.0034],[-.985,.45,1],[-.945,.80,1],[-.87,.96,1],[-.72,1,1],[-.36,1,1],[0,1,1]],[[-1.17,-.0010],[-1.165,.0024],[-1,.0034],[-.95,.78,1],[-.80,1,1],[0,1,1]],[[-1.12,-.003],[-.95,.8,1],[0,1,1]]);
    const all=[...across_,...across_.slice(0,-1).reverse().map(([u,...r])=>[-u,...r])], ts=pick([0,.08,.18,.30,.44,.58,.72,.86,1],[0,.2,.45,.72,1],[0,.5,1]);
    const row=t=>all.map(([u,h,k])=>on((Math.abs(u)>1?Math.sign(u)*lerp(Math.abs(u),1,smooth(.74,1,t)):u)*wide(t),lerp(z0,z1,t),k?.0034+(high(t)-.0034)*h:lerp(h,.0020,smooth(.86,1,t)))); // the flange runs out before the mouth
    const hood_=sheet(ts.map(t=>row(t)),{out:[0,1,0]});
    // The front end rolls down to the roof, the flange closes it behind the mouth.
    hood_.add(sheet([all.map(([u])=>on(u*wide(0)*.985,z0-.004,-.0020)),row(0)],{out:[0,1,-.6]}));
    add('ROOF_VENT',hood_,CARBON,null,{crease:34});
    // Copper lip round the open end, a dark throat behind it.
    const inner=all.filter(q=>q[2]), arc=(t,d)=>inner.map(([u,h])=>on(u*(wide(t)-d),lerp(z0,z1,t),.0034+Math.max(0,(high(t)-.0034)*h-d)));
    add('ROOF_VENT_LIP',sheet(pick([[1,0],[1.012,.0002],[1.014,.0016],[1.008,.0030],[.985,.0032]],[[1,0],[1.014,.0010],[.985,.0032]],[[1,0],[1.016,.004]]).map(([t,d])=>arc(t,d)),{out:([x,y])=>[x*2,1,1.2]}),COPPER,null,{crease:50});
    const throat=arc(.985,.0032), deep=arc(.55,.0050), room=sheet([throat,deep],{out:p=>[-p[0],-1,0]}), foot=(t,h=.0040)=>range(pick(7,5,2),(i,n)=>on(lerp(-.97,.97,i/(n-1))*wide(t),lerp(z0,z1,t),h));
    room.add(sheet([foot(1,-.0010),foot(1),foot(.78),foot(.55)],{out:[0,1,.3]}),sheet([deep,deep.map(p=>on(p[0],lerp(z0,z1,.55),.0040))],{out:[0,0,1]}));
    add('ROOF_VENT_ROOM',room,'dark');
    if (far) return;
    const t=.90, H=high(t)-.0040, W=wide(t)-.004;
    if (near) {
      const roofOf=u=>{ const v=Math.abs(u)/wide(t), i=Math.max(1,inner.findIndex(q=>-q[0]<=v)), [a,b]=[inner[i-1],inner[i]]; return .0034+(H-.0034)*lerp(a[1],b[1],clamp((-a[0]-v)/(b[0]-a[0]),0,1)); };
      add('ROOF_VENT_MESH',honeycomb(([u,v])=>Math.abs(u)<W-.003&&v>.004&&v<roofOf(u)-.001,[-W,W,.004,H],.0098,.0016,(u,v,d)=>{ const p=on(u,lerp(z0,z1,t),v); return [p[0],p[1],p[2]+d]; },[0,0,1]),'alloy',null,{crease:120});
      for (const k of [-1,1]) for (const q of [.10,.39,.68]) { const x=k*wide(q)*1.105, z=lerp(z0,z1,q); fix.put(on(x,z,.0024),S.unit(S.sub(on(x,z,.01),on(x,z,0))),.0030); }
    }
    // Two blades in the mouth guide the air out.
    add('ROOF_VENT_BLADES',new Shape().add([-1,1].map(k=>loft([.80,.99].map(q=>[[-.0009,.0010],[.0009,.0010],[.0009,high(q)-.0030],[-.0009,high(q)-.0030]].map(([o,h])=>on(k*(wide(q)*.36)+o,lerp(z0,z1,q),h)))))),COPPER);
  }

  // ---- rain light: a slanted block beside the pipes, as far from the middle as they are ---------------------------------------
  function rainLight(pick,fix) {
    const x0=-.1175, y0=.368, z0=planZ(.1175)-.050, place=([u,v,d])=>[x0+u,y0+v,z0+d], shape_=(w,h,r,u=0,v=0)=>S.rounded([[u-w/2-h*.21,v-h/2,r],[u+w/2-h*.21,v-h/2,r],[u+w/2+h*.21,v+h/2,r],[u-w/2+h*.21,v+h/2,r]],pick(3,2,1));
    // Its back stands just in front of the mesh.
    const rows=[[0,.0232],[0,.0405],[.0014,.0430],[.0045,.0430],[.0060,.0400]].filter((_,i)=>pick(1,1,i<3));
    add('RAIN_LIGHT_CASE',loft(rows.map(([k,d])=>S.inset(S.ccw(shape_(.108,.052,.007)),k).map(([u,v])=>place([u,v,d])))),'glossBlack',null,{crease:40});
    // Two rows of small lenses, each one leans like the block.
    const cells=pick([-2,-1,0,1,2].flatMap(i=>[-1,1].map(j=>[i*.0186+j*.0040,j*.0096])),[-1,1].map(j=>[j*.0040,j*.0096]),[[0,0]]), w=pick(.0160,.0900,.0900), h=pick(.0155,.0155,.0350);
    add('RAIN_LIGHT',new Shape().add(cells.map(([u,v])=>loft([[0,.0395],[0,.0425],[.0022,.0452]].map(([k,d])=>S.inset(S.ccw(shape_(w,h,.003,u,v)),k).map(([a,b])=>place([a,b,d])))))),'ledRed',null,{lamp:'tail',crease:50});
    if (!pick(1,0,0)) return;
    // Two legs stand on the ramp, a cable goes through the mesh to the crash beam, where a clip holds it.
    const legs=new Shape(), g=z0+.0270;
    for (const u of [-.034,.026]) {
      const y=rampY(x0,g)+.0052, lie=(rampY(x0,g+.02)-rampY(x0,g))/.02; legs.add(S.box(.012,y0-.024-y,.0030,{place:([a,b,c])=>[x0+u+a,(y+y0-.024)/2+b,g+c]}),S.box(.016,.0028,.022,{bevel:.0008,place:([a,b,c])=>[x0+u+a,y+.0010+b+lie*(.0125+c),g+.0125+c]}));
      fix.put([x0+u,y+.0010+lie*.014,g+.014],S.unit([0,1,-lie]),.0032);
    }
    const bx=-.262, beamZ=planZ(bx)-.092, onBeam=(x,h)=>[x,.401+h,beamZ];
    legs.add(S.box(.0090,.0072,.0150,{bevel:.0012,place:([a,b,c])=>[bx+a,.4038+b,beamZ+c]}));
    add('RAIN_LIGHT_LEGS',legs,'alu');
    for (const u of [-.050,.046]) fix.put(place([u+(u<0?-.0065:.0085),u<0?-.0185:.0185,.0410]),[0,0,1],.0022);
    add('RAIN_LIGHT_CABLE',S.tube(curve([place([-.030,.024,.031]),place([-.034,.039,.031]),place([-.060,.049,.018]),place([-.096,.046,-.018]),onBeam(-.250,.0032),onBeam(-.272,.0030),onBeam(-.284,-.0040)],3),.0030,{seg:6}),'copperWire');
  }

  // ---- vents behind the rear wheels ---------------------------------------------------------------------------
  const HUB=[1.275,.325], ARCH=[.354,.367];
  // The side of the body as shell.js builds it: it swells a little round the wheel opening.
  const swell=(z,y)=>flank(z,y)+.008*smooth(1.24,1,Math.hypot((z-HUB[0])/ARCH[0],(Math.max(y,HUB[1])-HUB[1])/ARCH[1]))**2*smooth(.2,.36,y);
  const flankAt=(z,y,d=0)=>{
    const h=.004, n=S.unit([1,-(swell(z,y+h)-swell(z,y-h))/(2*h),-(swell(z+h,y)-swell(z-h,y))/(2*h)]);
    return [swell(z,y),y,z].map((c,i)=>c+n[i]*d);
  };
  function vents(detail,pick,fix) {
    const near=detail==='near', far=detail==='far', path=far?S.ccw(S.rounded(VENT,2)):ventPath;
    // Far away the side of the body has few points and may stand out a little more.
    const lay=(o,d)=>S.inset(path,o).map(([z,y])=>flankAt(z,y,d+(far?.005:0)));
    const frame=[[-.0125,far?-.014:-.004],[-.0120,.0014],[-.0100,.0030],[-.0025,.0034],[-.0002,.0020],[.0006,-.0010],[.0012,-.028]];
    add('VENT_FRAMES',pair(loft((far?frame.filter((_,i)=>i%2===0):frame).map(q=>lay(...q)),{caps:false}).facing([1,0,0])),CARBON);
    // The duct begins outside the frame, its wall does not touch the edge of it.
    add('VENT_DUCTS',pair(loft([lay(-.0022,-.024),lay(.012,-.085)],{caps:[false,true]}).facing([1,0,0])),'dark');
    // Three blades run in step with the upper edge and lean into the wind.
    const [toe,crest]=VENT, l=Math.hypot(crest[0]-toe[0],crest[1]-toe[1]), u=[(crest[0]-toe[0])/l,(crest[1]-toe[1])/l], w=[u[1],-u[0]], blades=new Shape();
    for (const q of [.044,.084,.124]) {
      const p=t=>[toe[0]+u[0]*t+w[0]*q,toe[1]+u[1]*t+w[1]*q], inside=range(320,i=>i*.001).filter(t=>away(p(t),path)<0);
      if (inside.length<20) continue;
      const a=inside[0]-.003, b=inside.at(-1)+.003;
      blades.add(loft(range(pick(9,4,2),(i,n)=>{
        const m=p(lerp(a,b,i/(n-1)));
        return [[-.013,-.0005],[-.0105,.0006],[.010,-.0225],[.0072,-.0235]].map(([o,d])=>flankAt(m[0]+w[0]*o,m[1]+w[1]*o,d));
      })).solid());
    }
    add('VENT_BLADES',pair(blades),CARBON);
    const wires=near?weave(path,([z,y],h)=>flankAt(z,y,-.031+h),{pitch:.0115,out:[1,0,0]}):loft([lay(.0005,-.030),lay(.02,-.030)],{caps:[false,true]}).facing([1,0,0]);
    if (near) add('VENT_MESH',pair(wires),'steel');
    else add('VENT_MESH',pair(wires),'grille',p=>spotOn('grille',clamp((p[2]-1.69)/.26,0,1),clamp((.60-p[1])/.24,0,1)));
    if (near) for (const k of [1,-1]) for (const [z,y] of [[1.728,.4185],[1.802,.4965],[1.876,.5745],[1.9295,.480],[1.876,.3685],[1.782,.3712]]) {
      // The bolts sit in the middle of the flange, so the nearest place on it is looked up.
      const ring=S.inset(path,-.0068), q=ring.reduce((b,p)=>Math.hypot(p[0]-z,p[1]-y)<Math.hypot(b[0]-z,b[1]-y)?p:b), p=flankAt(...q,.0022), n=S.unit(S.sub(flankAt(...q,.01),flankAt(...q)));
      fix.put(k<0?S.mirror(p):p,k<0?S.mirror(n):n,.0030);
    }
  }

  // ---- diffuser and its side blades ------------------------------------------------------------------------------
  const byX=plan.map(p=>[p[1],p[2]]), planZ=x=>along(byX,Math.min(Math.abs(x),byX.at(-1)[0]))[1];
  const RAMP=1.585, SLOT=[.029,.206,1.965]; // where the ramp starts, and the slot for the two pipes: x, x, z
  const rampEnd=x=>Math.max(planZ(x)+.012,2.125);
  const rampY=(x,z)=>.131+.169*clamp((z-RAMP)/(rampEnd(x)-RAMP),0,1.2)**1.5;
  // The side blade lies on the body and stands free behind it. In front of its crest it climbs slowly.
  const BLADE=[[1.640,.127,.004],[1.640,.228,.004],[2.142,.384,.018],[2.214,.170,.012],[2.196,.150,.010]];
  const bladeTop=z=>lerp(.228,.384,(z-1.640)/.502);
  const FREE=1.885, slope=(swell(FREE+.004,.30)-swell(FREE-.004,.30))/.008; // from here on it runs straight
  const bladeX=z=>swell(Math.min(z,FREE),bladeTop(Math.min(z,FREE)))+.0048+slope*Math.max(0,z-FREE);
  function diffuser(detail,pick,fix) {
    const near=detail==='near', far=detail==='far', T=.0045;
    // Floor and ramp: columns across the car, rows along it. The slot stays open.
    const xs=pick([0,SLOT[0],.075,.117,.162,SLOT[1],.235,.31,.39,.47,.54,.60,.67,.74,1],[0,SLOT[0],SLOT[1],.33,.47,.60,.74,1],[0,SLOT[0],SLOT[1],.60,1]);
    const zs=pick([RAMP,1.650,1.72,1.80,1.88,SLOT[2]],[RAMP,1.650,1.82,SLOT[2]],[RAMP,1.650,SLOT[2]]), more=pick(6,3,2);
    const point=(k,col,r,d)=>{
      const wideX=col===1, x0=wideX?.80:col, z=r<zs.length?zs[r]:lerp(SLOT[2],rampEnd(x0),(r-zs.length+1)/more), x=wideX?bladeX(z)-.0028:col;
      return [k*x,rampY(x0,z)+d,z];
    };
    const ramp=new Shape();
    for (const k of [1,-1]) for (const [d,out] of [[0,[0,-1,.2]],[T,[0,1,-.2]]]) {
      const s=new Shape();
      for (let c=1;c<xs.length;c++) for (let r=1;r<zs.length+more;r++) {
        if (r===1&&xs[c]>.605) continue;                                             // room for the tyres
        if (k>0&&r>=zs.length&&xs[c]>SLOT[0]+1e-6&&xs[c]<SLOT[1]+1e-6) continue;      // the slot
        s.quad(point(k,xs[c-1],r-1,d),point(k,xs[c],r-1,d),point(k,xs[c],r,d),point(k,xs[c-1],r,d));
      }
      ramp.add(s.facing(out));
    }
    // Rear edge with its thickness, and the edges of the slot.
    const lastRow=zs.length+more-1, rearEdge=(k,list)=>sheet(list.map(c=>[point(k,c,lastRow,0),point(k,c,lastRow,T)]),{out:[0,0,1]});
    ramp.add(rearEdge(-1,xs),rearEdge(1,xs.filter(x=>x<=SLOT[0])),rearEdge(1,xs.filter(x=>x>=SLOT[1])));
    const deep=range(more+1,i=>zs.length-1+i);
    ramp.add(sheet(deep.map(r=>[point(1,SLOT[0],r,0),point(1,SLOT[0],r,T)]),{out:[1,0,0]}),sheet(deep.map(r=>[point(1,SLOT[1],r,0),point(1,SLOT[1],r,T)]),{out:[-1,0,0]}),
      sheet([SLOT[0],SLOT[1]].map(c=>[point(1,c,zs.length-1,0),point(1,c,zs.length-1,T)]),{out:[0,0,1]}));
    // The outer ends, the step beside the tyres, and in front the small step up from the flat pan.
    for (const k of [1,-1]) {
      const ends=(c,rows)=>sheet(rows.map(r=>[point(k,c,r,0),point(k,c,r,T)]),{out:[k,0,0]}), side=xs.filter(x=>x>=.60), first=xs.filter(x=>x<=.605);
      ramp.add(ends(1,range(lastRow,r=>r+1)),ends(.60,[0,1]),sheet(side.map(c=>[point(k,c,1,0),point(k,c,1,T)]),{out:[0,0,-1]}),
        sheet(first.map(x=>[.1272,.1316].map(y=>[k*x,y,RAMP+.0006])),{out:[0,0,1]}));
    }
    add('DIFFUSER',ramp,CARBON);
    // Behind the tyre a wall closes the room between the ramp and the body. A short piece of it runs
    // forward and closes the open lower corner of the wheel house.
    add('DIFFUSER_FRONT',pair(new Shape().add(sheet([[.1285,1.580],[rampY(.47,1.6485)+.001,1.6485]].map(([y,z])=>[[.4675,y,z],[.4675,.215,z]]),{out:[1,0,0]}),sheet([.4675,.60,.70,bladeX(1.65)-.003].map(x=>[[x,rampY(Math.min(x,.80),1.6485)+.001,1.6485],[x,.262,1.6485]]),{out:[0,0,-1]}))),'dark');
    const lipLine=list=>line(list.map(([k,c])=>{ const p=point(k,c,lastRow,T); return [p[0],p[1]+pick(.0018,.0018,.0030),p[2]-.0024]; }),pick(.0024,.0026,.004),pick(6,4,4));
    const wideEdge=xs.filter(x=>x<=.74);
    add('DIFFUSER_LIP',new Shape().add(lipLine([...wideEdge.slice().reverse().map(x=>[-1,x]),[1,SLOT[0]]]),lipLine(wideEdge.filter(x=>x>=SLOT[1]).map(x=>[1,x]))),COPPER);

    // Five upright fins. Seen from the side their rear edge climbs to a point behind the ramp.
    const fins=new Shape(), skids=new Shape(), angles=new Shape();
    for (const x0 of [-.47,-.235,0,.235,.47]) {
      const e=rampEnd(x0), k=Math.sign(x0), cant=.16*Math.abs(x0)/.47;
      const roof=range(pick(9,5,3),(i,n)=>{ const z=lerp(1.755,e-.004,i/(n-1)); return [z,rampY(x0,z)-.0006]; });
      const foot=[[e-.070,.124,.020],[1.880,.116,.030]], outline=[...roof,[e+.004,.3052],[e+.030,.345],[e+.052,.352]];
      const rim=S.rounded([...outline.map(([a,b],i)=>[a,b,i===outline.length-1?.006:0]),...foot],pick(5,3,1));
      const at2=([z,y,d])=>[x0+k*cant*(.30-y)+d,y,z];
      const hole=near?[S.rounded([[e-.155,.176,.006],[e-.062,.256,.007],[e-.044,.206,.006],[e-.060,.172,.006]],3)]:[];
      fins.add(cutPlate(rim,hole,.0055,{step:pick(.018,.08,.2),place:at2}));
      if (far) continue;
      const low=S.rounded([[1.790,.133,0],...foot.slice().reverse(),[e-.030,.184,0]],pick(5,2,1));
      skids.add(line(low.map(([z,y])=>at2([z,y-.0006,0])),.0042,pick(6,4,3)));
      if (!near) continue;
      for (const s of [-1,1]) {
        // One leg leans with the fin, the other lies under the ramp.
        const z0=e-.235, z1=e-.115, spot=(a,h,z)=>{ const y=rampY(x0,z)-h; return [at2([z,y,0])[0]+s*a,y,z]; };
        angles.add(loft([z0,(z0+z1)/2,z1].map(z=>[[.0022,.024],[.0050,.024],[.0050,.0028],[.022,.0028],[.022,-.0004],[.0022,-.0004]].map(([a,h])=>spot(a,h,z)))));
        const n=S.unit([0,-1,.42]);
        for (const z of [z0+.022,z1-.022]) { fix.put(spot(.0135,.0028,z),n,.0036); fix.put(spot(.0050,.0145,z),[s,0,0],.0036); }
      }
    }
    add('DIFFUSER_FINS',fins,CARBON,null,{crease:30});
    if (!far) add('FIN_SKIDS',skids,COPPER);
    if (near) add('FIN_ANGLES',angles,'alu');

    // Two rods carry the rear edge of the ramp, like those of the splitter at the front.
    {
      const x=.338, z=rampEnd(x)-.022, q=[.306,.503];
      addStays('DIFFUSER_STAYS',[stay([x,rampY(x,z)+T,z],S.unit([0,1,-.32]),onTop(...q,0),outAt(...q),near?0:far?2:1,{high:.016})]);
    }

    // Side blades: one outline for both, bent along the body.
    const rim=S.rounded(BLADE,pick(6,3,1)), inner=!far?range(14,i=>1.665+i*.036).flatMap(z=>[.185,.25,.315].filter(y=>y<bladeTop(z)-.02&&z<2.15).map(y=>[z,y])):[];
    const blade=cutPlate(rim,near?[S.rounded([[2.052,.292,.006],[2.128,.338,.008],[2.158,.262,.006],[2.142,.240,.006]],4)]:[],.005,{spots:inner,step:pick(.024,.06,.12),place:([z,y,d])=>[bladeX(z)+d,y,z]});
    add('SIDE_BLADES',pair(blade),CARBON,null,{crease:30});
    if (!far) {
      const top_=range(pick(15,6),(i,n)=>{ const z=lerp(1.648,2.118,i/(n-1)); return [bladeX(z),bladeTop(z)+.0008,z]; });
      add('BLADE_LINES',pair(line(top_,.0030,pick(6,4))),COPPER);
      for (const k of [1,-1]) for (const z of [1.694,1.779,1.864]) fix.put([k*(bladeX(z)+.0025),bladeTop(z)-.017,z],[k,0,0],.0050);
      const mark=k=>sheet([1.985,2.012,2.04,2.066,2.094].map(z=>[.206,.240].map(y=>[k*(bladeX(z)+.0046),y+(z-1.985)*.14,z])),{out:[k,0,0]});
      add('BLADE_MARKS',[1,-1].map(mark),'paint',p=>{ const t=(p[2]-1.985)/.109; return decal('apr',lerp(.12,.88,p[0]>0?t:1-t),(.240+(p[2]-1.985)*.14-p[1])/.034); });
    }

    // ---- what one sees through the cut: mesh in a frame, the crash beam and the tow hook
    const meshAt=(s,v,h=0)=>{ const [x,z]=planAt(s), [ox,oz]=outward(s); return [x-ox*(.032-h),v,z-oz*(.032-h)]; };
    const cutLine=finer(underPath,pick(.02,.05,.1)), rightOf=s=>cutLine.filter(p=>p[0]>s&&p[0]<sAt(.728));
    const field=s0=>[[s0,.288],[sAt(.728),.288],...rightOf(s0).slice().reverse().map(([s,v])=>[s,Math.max(v+.009,.29)]),[s0,along(cutLine,s0)[1]+.009]];
    const sides=[[1,sAt(.222)],[-1,.004]], turn=(k,p)=>k<0?S.mirror(p):p, wires=new Shape(), edges=new Shape();
    for (const [k,s0] of sides) {
      const area=S.ccw(field(s0));
      if (near) wires.add(weave(area,([s,v],h)=>turn(k,meshAt(s,v,h)),{out:[0,0,1]}));
      else { const s=new Shape(); for (const t of S.triangles(area)) s.tri(...t.map(i=>turn(k,meshAt(...area[i])))); wires.add(s.facing([0,0,1])); }
      if (near) edges.add(S.tube(finer(area,.03,true).map(([s,v])=>turn(k,meshAt(s,v,.001))),.0026,{seg:5,closed:true}));
    }
    if (near) { add('CUT_MESH',wires,'steel'); add('CUT_FRAME',edges,'steel'); }
    else add('CUT_MESH',wires,'grille',p=>spotOn('grille',clamp(.5+p[0]/1.5,0,1),clamp((.52-p[1])/.24,0,1)));
    if (far) return;
    const beam=k=>loft(range(pick(12,5),(i,n)=>{
      const s=lerp(sAt(.240),sAt(.690),i/(n-1)), [x,z]=planAt(s), [ox,oz]=outward(s);
      return S.ccw(roundRect(.030,.058,.007,pick(3,1))).map(([a,b])=>[k*(x-ox*(.092+a)),.372+b,z-oz*(.092+a)]);
    }));
    // The holes in the beam have a pressed rim that stands out towards the eye.
    const dark=new Shape(), rims=new Shape();
    if (near) for (const k of [1,-1]) for (const x of [.30,.42,.54,.65]) {
      const s=sAt(x), [,z]=planAt(s), [ox,oz]=outward(s), hole=profile=>spin([k*(x-ox*.077),.372,z-oz*.077],[k*ox,0,oz],profile,14);
      rims.add(hole([[-.0004,.0212],[.0032,.0186],[.0024,.0165]])); dark.add(hole([[.0024,.0165],[.0025,.0001]]));
    }
    add('CRASH_BEAM',[beam(1),beam(-1),rims],'alu');
    if (near) add('BEAM_HOLES',dark,'dark');
    // Tow hook on the right: a flat ring on a bar that comes out of the beam.
    const hx=-.500, hz=planZ(.500)+.042, hy=.392; // between two holes of the beam and clear of the rods of the diffuser
    const hook=S.rounded([[hz-.150,hy-.013,.002],[hz-.150,hy+.013,.002],[hz-.040,hy+.013,.014],[hz-.012,hy+.034,.016],[hz+.026,hy+.026,.018],[hz+.034,hy-.012,.018],[hz+.006,hy-.034,.018],[hz-.036,hy-.013,.014]],pick(5,2));
    const eye=S.rounded([[hz-.018,hy-.006,.008],[hz-.008,hy+.021,.008],[hz+.017,hy+.016,.008],[hz+.020,hy-.010,.008],[hz+.002,hy-.022,.008]],pick(5,2));
    add('TOW_HOOK',cutPlate(hook,[eye],.0105,{bevel:.0022,place:([z,y,d])=>[hx+d,y,z]}),COPPER,null,{crease:30});
    if (near) add('TOW_COLLAR',S.box(.034,.046,.007,{bevel:.002,steps:2,place:([a,b,c])=>[hx+a,hy+b,planZ(.500)-.026+c]}),'steel');
  }

  // ---- exhaust ------------------------------------------------------------------------------------------------------
  // Two pipes one above the other, left of the middle. One slanted cut runs through both mouths.
  const PIPE={ x:.1175, y:[.262,.362], r:.0415 };
  const STAY=[.462,1.905]; // foot of the outer wing stay on the boot, x and z
  function exhaust(detail,pick,fix) {
    const near=detail==='near', far=detail==='far', {x,r}=PIPE, seg=pick(36,18,10), mean=(PIPE.y[0]+PIPE.y[1])/2;
    // Way back from the slanted mouth, for the picture of the heat colours.
    const hot=([p,q,z])=>{ const y=PIPE.y[q<mean?0:1], s=.30*(q-mean); return heat(.5+Math.atan2(p-x,q-y)/(2*Math.PI),-(z-2.292-s)/(1+s/.17)); };
    const bands=new Map(), put=(finish,s)=>bands.set(finish,[...(bands.get(finish)||[]),s]), lips=new Shape(), inside=new Shape(), throat=new Shape(), holes=new Shape(), coils=new Shape();
    for (const y of PIPE.y) {
      const tip=([d,a,b])=>[x+a,y+b,2.292+d+clamp(1+d/.17,0,1)*.30*(y+b-mean)], spun=p=>S.lathe(p,seg,{place:tip});
      // Heat colours the metal: straw first, then violet and blue towards the hot mouth.
      put('heatShield',spun([[-.390,r],[-.170,r]]));
      put('paint',spun([[-.170,r],[-.0016,r]]));
      lips.add(spun([[-.0016,r],[-.0004,r-.0006],[0,r-.0016],[-.0006,r-.0030],[-.0020,r-.0036]].filter((_,i)=>near||i%2===0)));
      inside.add(spun([[-.0020,r-.0036],[-.030,r-.0040],[-.060,r-.0046]]));
      throat.add(spun([[-.060,r-.0046],[-.260,r-.010],[-.262,.0001]]));
      if (!near) continue;
      lips.add(S.tube(circle(r+.0008,28).map(([a,b])=>tip([-.129,a,b])),.0021,{seg:5,closed:true}));
      // A heat ring sits round the tip on eight small bridges. Its edges are rolled, a row of holes lets the air through.
      put('heatShield',spun([[-.088,r+.0008],[-.0872,r+.0052],[-.085,r+.0064],[-.061,r+.0064],[-.0588,r+.0052],[-.058,r+.0008]]));
      for (let i=0;i<14;i++) {
        const a=(i+.5)*Math.PI/7, u=[Math.cos(a),Math.sin(a)], q=[-u[1],u[0]], hole=S.circle(1,8).map(([c,s])=>tip([-.073+.0070*c,u[0]*(r+.0081)+q[0]*.0050*s,u[1]*(r+.0081)+q[1]*.0050*s])), g=new Shape();
        for (let k=1;k<7;k++) g.tri(hole[0],hole[k],hole[k+1]);
        throat.add(g.facing([u[0],u[1],0]));
      }
      // The wall inside is a sieve: two rows of dark holes behind the lip.
      for (const [d,o] of [[-.018,0],[-.034,.5]]) for (let i=0;i<18;i++) {
        const a=(i+o)*Math.PI/9, R=r-.0046+.0002, g=new Shape(), hole=S.circle(1,6).map(([c,s])=>tip([d+.0046*c,Math.cos(a+.115*s)*(R-.0019),Math.sin(a+.115*s)*(R-.0019)]));
        for (let k=1;k<5;k++) g.tri(hole[0],hole[k],hole[k+1]);
        holes.add(g.facing([-Math.cos(a),-Math.sin(a),.2]));
      }
      // Two springs pull the tip onto the system.
      for (const a of [.62,2.52]) {
        const c=Math.cos(a), s=Math.sin(a), up=y<mean?-1:1;
        coils.add(spin(tip([-.2065,c*(r+.0062),s*up*(r+.0062)]),[0,0,1],range(15,i=>[.0041*i,i%2?.0026:.0040]),5));
        coils.add(S.tube([-.211,-.206].map(d=>tip([d,c*(r+.0060),s*up*(r+.0060)])),.0014,{seg:4}),S.tube([[-.150,.0060],[-.142,.0060],[-.139,-.001]].map(([d,o])=>tip([d,c*(r+o),s*up*(r+o)])),.0014,{seg:4}));
      }
      // Clamp with its screw where the tip meets the system.
      put('steel',spun([[-.226,r],[-.2255,r+.0026],[-.2105,r+.0026],[-.210,r]]));
      put('steel',S.box(.010,.012,.022,{bevel:.001,place:([a,b,c])=>tip([-.218+a,(r+.007)*.94+b*.4,-.012+c*.8])}));
    }
    for (const [finish,list] of bands) add('PIPES_'+finish.toUpperCase(),new Shape().add(list),finish,finish==='paint'?hot:null);
    if (near) { add('PIPE_SIEVE',holes,'dark'); add('PIPE_SPRINGS',coils,'steel'); }
    add('PIPE_LIPS',lips,'chrome'); add('PIPE_INSIDE',inside,'iron'); add('PIPE_THROATS',throat,'dark');
    // Heat shield round the slot, open below and to the rear.
    const [a,b]=[SLOT[0]+.003,SLOT[1]-.003], mid=(a+b)/2, high=.4495, z1=planZ(.12)-.030, deep=[1.905,SLOT[2],2.03,2.10,2.16,z1];
    const shell=(o,z)=>[[a-o,rampY(a,z)-.001],[a-o,high-.018+o],[a+.018,high+o],[b-.018,high+o],[b+o,high-.018+o],[b+o,rampY(b,z)-.001]].map(([p,q])=>[p,q,z]);
    add('PIPE_SHIELD',new Shape().add(sheet(deep.map(z=>shell(0,z)),{out:p=>[mid-p[0],.33-p[1],0]}),sheet([shell(0,z1),shell(.0022,z1)],{out:[0,0,1]}),
      ...[0,5].map(i=>sheet(deep.map(z=>[shell(0,z)[i],shell(.0022,z)[i]]),{out:[0,-1,0]}))),'heatShield',null,{crease:50});
    add('PIPE_SHIELD_BACK',sheet(deep.map(z=>shell(.0022,z)),{out:p=>[p[0]-mid,p[1]-.33,0]}),'black',null,{crease:50});
    // Back wall of the slot, just around the pipes.
    add('PIPE_WALL',sheet([a,b].map(p=>[[p,rampY(p,1.91)+.002,1.910],[p,high,1.910]]),{out:[0,0,1]}),'dark');
    if (far) return;
    // A small bracket ties the two pipes together and to the shield.
    const brace=S.rounded([[-.013,-.012,.004],[-.013,.012,.004],[.013,.012,.004],[.013,-.012,.004]],2);
    add('PIPE_BRACE',S.box(.020,.022,.030,{bevel:.002,place:([p,q,c])=>[x+p,mean+q,2.165+c]}),'steel');
    if (!near) return;
    for (const k of [-1,1]) fix.put([x+k*.010,mean,2.158],[k,0,0],.0036);
    for (const y of [.31,.41]) { fix.put([a,y,2.17],[1,0,0],.0040); fix.put([b,y,2.17],[-1,0,0],.0040); }
  }

  // ---- wing ------------------------------------------------------------------------------------------------------------
  // One low plane that dips a little in the middle. Two swan necks hold it from above, so the air
  // below it stays clean. Its small end plates are waves that lean outwards.
  function wing(detail) {
    const near=detail==='near', far=detail==='far', pick=(...v)=>v[near?0:far?2:1], fix=bolts(near);
    const SPAN=.716, NECK=.335, dip=x=>.030*smooth(.54,.04,Math.abs(x));
    const front=x=>[1.985-.35*dip(x),1.178-dip(x)], end=x=>[2.240,1.214-.72*dip(x)];
    // A wing section between leading and trailing edge, bent downwards to press the car on the road.
    const section=x=>{
      const n=pick(14,7,4), a=front(x), b=end(x), l=[b[0]-a[0],b[1]-a[1]], q=[-l[1],l[0]], len=Math.hypot(...l), e=q.map(c=>c/len), thick=.027, bend=.019;
      const half=t=>thick*(1.48*Math.sqrt(t)-.63*t-1.76*t*t+1.42*t**3-.51*t**4)*.98+.0011, sag=t=>-bend*4*t*(1-t);
      const p=(t,k)=>[0,1].map(i=>a[i]+l[i]*t+e[i]*(sag(t)+k*half(t))), ts=range(n+1,i=>(1-Math.cos(Math.PI*i/n))/2);
      return [...ts.slice().reverse().map(t=>p(t,1)),...ts.slice(1).map(t=>p(t,-1))];
    };
    const over=(x,z)=>{ const s=section(x), n=(s.length+1)/2; return along(s.slice(0,n).reverse(),z)[1]; };
    const below=(x,z)=>{ const s=section(x); return along(s.slice((s.length-1)/2),z)[1]; };
    const xs=range(pick(33,15,7),(i,n)=>lerp(-SPAN,SPAN,i/(n-1)));
    if (far) add('WING_MAIN',loft(xs.map(x=>section(x).map(([z,y])=>[x,y,z]))),CARBON);
    else {
      // The wing is laid up in three parts. Outside the necks the weave is turned, and two slanted
      // lines, bone and copper, mark the joint. They lie in the skin of the wing, not on it.
      const SEAM=.462, lines=[0,.006,.0115,.0145].map(d=>SEAM+d), slant=x=>.36*smooth(.34,SEAM,Math.abs(x))*smooth(SEAM+.15,lines[3],Math.abs(x))*Math.sign(x);
      const row=x=>section(x).map(([z],j)=>{ const u=x+slant(x)*(z-2.11), [a,b]=section(u)[j]; return [u,b,a]; });
      const span=(a,b,n)=>range(n+1,i=>row(lerp(a,b,i/n))), both=(a,b,n,cap)=>[1,-1].map(k=>loft(span(k*a,k*b,n),{caps:[false,cap]}));
      add('WING_MAIN',[loft(span(-SEAM,SEAM,pick(20,10)),{caps:[false,false]}),...both(lines[1],lines[2],1,false)],CARBON);
      add('WING_TIPS',turnedWeave(new Shape().add(both(lines[3],SPAN,pick(7,4),true))),'paint');
      add('WING_LINES',both(SEAM,lines[1],1,false),BONE); add('WING_THREADS',both(lines[2],lines[3],1,false),COPPER);
    }
    // Copper strip that stands on the trailing edge. It takes the edge of the wing inside.
    add('WING_GURNEY',loft(xs.map(q=>{ const x=clamp(q,.002-SPAN,SPAN-.002), [z,y]=end(x); return [[-.0018,-.0042],[-.0018,.0125],[.0002,.0138],[.0023,.0125],[.0023,-.0042]].map(([a,b])=>[x,y+b,z+a]); })),COPPER);

    // End plates: thin waves, higher at the back, with a window under the crest.
    const plateLine=S.rounded([[1.944,1.126,.008],[1.956,1.188,.012],[2.216,1.276,.022],[2.284,1.118,.010]],pick(6,3,2)), lean=([z,y,d])=>[SPAN+.0030+d+.17*(y-1.178),y,z];
    const windows=far?[]:[S.rounded([[2.132,1.2330,.004],[2.196,1.2545,.006],[2.211,1.2295,.004]],pick(4,2,1)),
      ...(near?[0,1].map(i=>S.rounded([[1.972+.004*i,1.1330+.0135*i,.002],[2.052+.002*i,1.1365+.0135*i,.002],[2.058+.002*i,1.1420+.0135*i,.002],[1.979+.004*i,1.1395+.0135*i,.002]],1)):[])];
    add('WING_ENDS',pair(cutPlate(plateLine,windows,.005,{step:pick(.012,.03,.2),place:lean})),COPPER,null,{crease:30});
    // Swan necks with two slanted windows each.
    const y0=lid(1.86,NECK), pad=over(NECK,2.08);
    const necks=S.rounded([[1.788,y0+.004,.003],[1.812,y0+.128,.03],[1.862,1.236,.030],[1.922,1.270,.028],[2.058,1.262,.030],[2.142,over(NECK,2.142)+.022,.010],[2.142,over(NECK,2.142)+.004,.002],[2.082,pad+.004,0],[2.026,over(NECK,2.026)+.004,.004],[2.004,1.2235,.016],[1.956,1.2225,.020],[1.921,1.165,.026],[1.932,y0+.085,.03],[1.968,lid(1.968,NECK)+.004,.003]],pick(6,3,1));
    const holes=far?[]:[[[1.816,y0+.026,.006],[1.836,y0+.112,.010],[1.905,y0+.134,.010],[1.914,y0+.080,.012],[1.934,y0+.026,.006]],[[1.8475,y0+.146,.008],[1.8755,1.212,.012],[1.918,1.236,.012],[1.9095,y0+.166,.010]]].map(w=>S.rounded(w,pick(4,2)));
    const neck=cutPlate(necks,holes,.0095,{bevel:.0014,step:pick(.009,.016,.2),place:([z,y,d])=>[NECK+d,y,z]});
    add('WING_BRACKETS',pair(neck),CARBON,null,{crease:30});
    // Feet on the hatch and shoes on the wing follow the surface below them.
    const shoe=(x0,z0,w,l,surface,t)=>{
      const p=([a,b],d)=>[x0+a,surface(x0+a,z0+b)+d,z0+b], ring=finer(S.ccw(roundRect(w,l,.008,pick(4,2,1))),pick(.02,.04,.1),true), cap=S.inset(ring,.0012);
      return loft([ring.map(q=>p(q,-.0012)),ring.map(q=>p(q,t-.0012)),cap.map(q=>p(q,t))],{caps:[false,true]});
    };
    const feet=shoe(NECK,1.878,.062,.212,(x,z)=>lid(z,x),.0045), shoes=shoe(NECK,2.084,.054,.128,over,.0040);
    add('WING_SHOES',pair(new Shape().add(feet,shoes)),COPPER);
    // Outer stays: a rod from the boot to the wing on each side, with the same copper sleeve as at the front.
    {
      const [x,z]=STAY, h=.004, up_=S.unit([-(lid(z,x+h)-lid(z,x-h))/(2*h),1,-(lid(z+h,x)-lid(z-h,x))/(2*h)]), X=.592, Z=2.092;
      addStays('WING_STAYS',[stay([x,lid(z,x)+(far?.002:0),z],up_,[X,below(X,Z)-.0002,Z],S.unit([0,-1,.12]),near?0:far?2:1)]);
    }
    // A strip of light stands on the rear edge of each end plate.
    {
      const A=[2.2190,1.2690], B=[2.2810,1.1250], l=Math.hypot(B[0]-A[0],B[1]-A[1]), e=[(B[0]-A[0])/l,(B[1]-A[1])/l], n=[-e[1],e[0]];
      const at3=(t,x,o)=>lean([A[0]+e[0]*l*t+n[0]*o,A[1]+e[1]*l*t+n[1]*o,x-.0005]), bar=(a,b,list)=>loft([a,b].map(t=>list.map(([x,o])=>at3(t,x,o))));
      const lines=far?[[.12,.88]]:range(5,i=>[.105+i*.160,.105+i*.160+.146]);
      add('WING_LIGHT_CASES',pair(new Shape().add(bar(.075,.915,[[-.0074,-.0040],[.0074,-.0040],[.0074,.0062],[.0058,.0078],[-.0058,.0078],[-.0074,.0062]]))),'glossBlack',null,{crease:30});
      add('WING_LIGHTS',pair(new Shape().add(lines.map(([a,b])=>bar(a,b,[[-.0050,.0070],[.0050,.0070],[.0044,.0098],[-.0044,.0098]])))),'ledRed',null,{lamp:'tail'});
    }
    if (far) return;
    const both=(p,n,r)=>[1,-1].forEach(k=>fix.put([k*p[0],p[1],p[2]],[k*n[0],n[1],n[2]],r));
    for (const e of [-1,1]) {
      for (const z of [1.796,1.878,1.960]) both([NECK+e*.021,lid(z,NECK+e*.021)+.0048,z],S.unit([0,1,.03]),.0052);
      for (const z of [2.036,2.084,2.132]) both([NECK+e*.0175,over(NECK+e*.0175,z)+.0045,z],S.unit([0,1,-.12]),.0040);
    }
    for (const [z,y] of [[2.020,1.170],[2.110,1.182],[2.205,1.203]]) both([lean([z,y,.0025])[0],y,z],S.unit([1,-.17,0]),.0046);
    // The name of the team on a small plate of metal, riveted on the middle of the wing.
    const name=(x,z,d)=>[x,over(x,z)+d,z], half=.092, zOf=t=>2.128+.0285*t;
    if (near) for (const x of [-half-.006,half+.006]) fix.put(name(x,zOf(.5),.0004),S.unit([0,1,-.2]),.0026);
    add('WING_BOLTS',fix.heads,'steel');
    // The outer rows go down to the wing, so the plate has edges.
    const spread=(i,n)=>i===0?-.004:i===n-1?1.004:(i-1)/(n-3), rim_=(i,n)=>i===0||i===n-1;
    add('WING_NAME',sheet(range(pick(17,7),(i,n)=>range(6,j=>name(lerp(-half,half,spread(i,n)),zOf(spread(j,6)),rim_(i,n)||rim_(j,6)?-.0004:pick(.0026,.0034)))),{out:[0,1,0]}),'paint',
      p=>decal('wing',clamp(.5-p[0]/(2*half),0,1),clamp((p[2]-zOf(0))/.0285,0,1)),{crease:30});
    // Large word below the wing, for the eye that comes from behind.
    const wide=.40, deep=wide/3.1, zUnder=2.052, lean_=z=>.30*(zUnder+deep/2-z);
    add('WING_WORD',sheet(range(pick(17,9),(i,n)=>range(pick(7,5),(j,m)=>{ const z=zUnder+deep*j/(m-1), x=lerp(-wide/2,wide/2,i/(n-1))+lean_(z); return [x,below(x,z)-pick(.0024,.0032),z]; })),{out:[0,-1,0]}),'paint',
      p=>decal('apr',.5-(p[0]-lean_(p[2]))/wide,1-(p[2]-zUnder)/deep));
    // Word on the outside of the end plates, climbing with them.
    const word=k=>sheet([0,1].map(t=>[0,1].map(v=>{ const p=lean([2.108+.106*t-.012*v,1.1275+.022*t+.0335*v,.0047]); return [k*p[0],p[1],p[2]]; })),{out:[k,0,0]});
    add('WING_MARK',[1,-1].map(word),'paint',p=>{ const v=(p[1]-1.1275-.2075*(p[2]-2.108))/(.0335+.2075*.012), t=(p[2]-2.108+.012*v)/.106; return decal('apr',lerp(.10,.90,p[0]>0?t:1-t),1-v); });
    if (!near) return;
    add('WING_WASHERS',fix.rings,'black');
    // Angles beside the necks tie them to the feet.
    const angles=new Shape();
    for (const e of [-1,1]) for (const z of [1.837,1.919]) for (const [w,h,x,lift] of [[.0026,.026,.0066,.017],[.014,.0036,.0125,.0061]])
      angles.add(S.box(w,h,.026,{bevel:.0006,place:([a,b,c])=>[NECK+e*x+a,lid(z+c,NECK)+lift+b,z+c]}));
    add('WING_ANGLES',pair(angles),'alu');
    // A narrow ledge along the foot of each end plate, and a scale beside the shoe that tells the angle of the wing.
    const ledge=range(9,i=>lerp(1.962,2.262,i/8)).map(z=>{ const y=lerp(1.1262,1.1186,(z-1.944)/.34), w=.004+.018*smooth(1.95,2.20,z)*smooth(2.275,2.240,z), p=lean([z,y,.0024]); return [[-.002,0],[w-.0008,.0020],[w,.0030],[w-.0008,.0044],[-.002,.0034]].map(([a,b])=>[p[0]+a,p[1]+b,z]); });
    add('WING_LEDGES',pair(loft(ledge)),CARBON,null,{crease:34});
    const ticks=new Shape();
    for (let i=0;i<13;i++) { const z=2.030+.009*i, long=i%4?.007:.012; ticks.add(sheet([0,1].map(t=>[-.0007,.0007].map(o=>{ const x=NECK+.0315+long*t; return [x,over(x,z+o)+.0022,z+o]; })),{out:[0,1,0]})); }
    add('WING_SCALE',pair(ticks),BONE);
  }

  return { wing, tailEnd };
};
