// Rear end of the Supra: tail with its lamps, bumper, exhaust and the tall wing.
// The tail is one skin like the front bumper. s runs in metres along the plan line from the
// middle round the corner to the side, v is the height up to the belt and goes on over the
// hatch to the edge of the body.
'use strict';
const S = require('../../delorean/textures/shapes');
const { Shape, curve, range, sheet, mix, lerp, smooth, clamp, loft, plate, roundRect, circle } = S;
const { place: spotOn } = require('../../delorean/textures/sheet');
const { sideUV, decal } = require('../paint');
const { skin, pierce, shaded, mirrored, artwork, coat, away, inside, finer, seat, spin, screw, hexHead } = require('./front');
const { greenhouse } = require('../cabin');
const TURN = Math.PI*2;

// Looks up a list of rows by its first number.
const along = (rows, u) => {
  const k=rows.findIndex(r=>r[0]>=u), i=k<0?rows.length-1:Math.max(1,k), a=rows[i-1], b=rows[i];
  return mix(a,b,clamp((u-a[0])/(b[0]-a[0]),0,1));
};
const measured = points => { let l=0; return points.map((p,i)=>[i?l+=Math.hypot(...p.map((v,k)=>v-points[i-1][k])):0,...p]); };

module.exports = shape => {
  const { tail, rear, add, pair, line, at, flank, shoulder, hood } = shape;
  // Height of the painted skin as shell.js builds it. It is a little higher than the plain hood().
  const G = greenhouse(shape), heights = new Map();
  const skinY = (x,z) => { const key=Math.round(Math.abs(x)*1e6)+','+Math.round(z*1e6); if(!heights.has(key)) heights.set(key,G.skin(z,Math.abs(x)).p[1]); return heights.get(key); };

  // ---- shape of the tail ---------------------------------------------------------------------------
  const belt = .65, low = .315;
  // Plan line at the belt. It ends in the direction in which the side of the body comes in.
  const wide = flank(tail,belt), drift = (flank(tail,belt)-flank(tail-.05,belt))/.05;
  const bow = x => rear-.28*x*x;
  const round = range(17,(i,n)=>{
    const t=i/(n-1), q=1-t, p=[[.58,bow(.58)],[.70,bow(.58)-.039],[wide+drift*.075,tail+.075],[wide,tail]];
    const k=[q**3,3*q*q*t,3*q*t*t,t**3];
    return [0,1].map(j=>k.reduce((s,w,m)=>s+w*p[m][j],0));
  });
  const plan = measured([...range(25,i=>{ const x=.58*i/24; return [x,bow(x)]; }),...round.slice(1)]);
  const sEnd = plan.at(-1)[0], planAt = s => along(plan,s).slice(1);
  const sAt = x => { const i=clamp(plan.findIndex(p=>p[1]>=x),1,plan.length-1), a=plan[i-1], b=plan[i]; return lerp(a[0],b[0],(x-a[1])/(b[1]-a[1])); };
  // The edge of the body: over the hatch from the middle to the shoulder, down to the side.
  const edge = measured([...range(36,i=>{ const x=at(tail)[4]*i/36; return [x,hood(tail,x),tail]; }),...shoulder(tail).slice().reverse()]);
  const edgeEnd = edge.at(-1)[0], sBow = sAt(.58);
  const edgeAt = s => {
    const u=Math.max(0,s-sBow), room=sEnd-sBow, start=.96*sBow;
    return along(edge,Math.min(s,sBow)*.96+.96*u-(start+.96*room-edgeEnd)*(u/room)**2).slice(1);
  };
  // Side view of the middle: belt, crease above the plate, step at the hatch, lip.
  const side = measured(curve([[rear,.65],[rear-.006,.693],[rear-.025,.735],[rear-.053,.771],[rear-.080,.800],[rear-.126,.858],
    [rear-.154,.905],[rear-.177,.938],[rear-.203,.957],[tail,hood(tail,0)]],6));
  const sideEnd = side.at(-1)[0];
  const reachUp = s => { const [,y]=edgeAt(s); return sideEnd*lerp(1,(y-belt)/(hood(tail,0)-belt),.7); };
  const topOf = new Map();
  const top = s => { if(!topOf.has(s)) topOf.set(s,belt+reachUp(s)); return topOf.get(s); };

  const outward = s => { const a=planAt(Math.max(0,s-.02)), b=planAt(Math.min(sEnd,s+.02)), l=Math.hypot(b[0]-a[0],b[1]-a[1]); return s<1e-6?[0,1]:[(a[1]-b[1])/l,(b[0]-a[0])/l]; };
  // Recess for the number plate, with a shelf at the lower edge.
  const recess = (s,v) => .027*smooth(.352,.305,s)*smooth(.682,.668,v)*smooth(.486,.508,v);
  const base = (s,v) => {
    const [x,z]=planAt(s), back=clamp((z-tail)/(rear-tail),0,1);
    if (v<=belt) {
      // A slight belly, a waist under the plate and a rolled lip, then the bumper turns in.
      const under=clamp((.375-v)/.06,0,1), w=flank(tail,v)-wide, [ox,oz]=outward(s);
      const d=(.006*(1-((v-.545)/.105)**2)-.008*Math.exp(-(((v-.466)/.032)**2))+.014*Math.exp(-(((v-.388)/.032)**2))-.012*under**2-recess(s,v))*smooth(0,.55,back);
      return [x+w*smooth(.3,1,s/sEnd)+ox*d,v,z+oz*d];
    }
    const t=(v-belt)/reachUp(s), [,pz,py]=along(side,t*sideEnd);
    const a=(rear-pz)/(rear-tail), b=(py-belt)/(hood(tail,0)-belt), [ex,ey,ez]=edgeAt(s);
    const y=lerp(belt,ey,b), [ox,oz]=outward(s), d=recess(s,v)*smooth(0,.55,back), end=smooth(.72,1,s/sEnd)*(1-t**6);
    const xx=lerp(x,ex,a), yy=lerp(belt,edgeAt(sEnd)[1],b);
    return [xx+end*(flank(tail,yy)-lerp(wide,edgeAt(sEnd)[0],a))-ox*d,y,lerp(z,ez,a)-oz*d];
  };
  // At the end the light has to run on from the side of the body.
  const beside = v => {
    const y=base(sEnd,v)[1], h=.004, t=Math.min(y,at(tail)[2]-h);
    return S.unit([1,-(flank(tail,t+h)-flank(tail,t-h))/(2*h),(flank(tail-.03,t)-flank(tail,t))/.03]);
  };
  const normal = (s,v) => {
    const n=steep(s,v), k=smooth(sEnd-.09,sEnd,s)*smooth(belt+reachUp(sEnd)+.01,belt+.05,v);
    return k>0 ? S.unit(mix(n,beside(v),k)) : n;
  };
  const steep = (s,v) => {
    const h=.004, up=top(Math.abs(s)), a=S.sub(base(Math.min(sEnd,s+h),v),base(Math.max(0,s-h),v)), b=S.sub(base(s,Math.min(up,v+h)),base(s,Math.max(low-.01,v-h)));
    if (s<h) { const n=S.unit(S.cross([1,0,0],b)); return n[2]<0?S.mul(n,-1):n; }
    const n=S.unit(S.cross(a,b));
    return n[2]+n[0]<0 ? S.mul(n,-1) : n;
  };
  const on = (s,v,d=0) => {
    const u=Math.abs(s), n=normal(u,v), p=base(u,v).map((c,i)=>c+n[i]*d);
    return s<0 ? S.mirror(p) : p;
  };
  // Finds the place on the skin that is seen at x, y from behind.
  const seen = (x,y) => {
    let s=x, v=y<belt?y:belt+(y-belt)*1.25;
    for(let i=0;i<30;i++) {
      const p=base(s,v), h=.002, a=S.sub(base(Math.min(sEnd,s+h),v),p), b=S.sub(base(s,v+h),p);
      const ax=a[0]/h, ay=a[1]/h, bx=b[0]/h, by=b[1]/h, det=ax*by-bx*ay, ex=x-p[0], ey=y-p[1];
      if (Math.hypot(ex,ey)<1e-6||Math.abs(det)<1e-6) break;
      s=clamp(s+.8*(ex*by-bx*ey)/det,0,sEnd-.001); v=clamp(v+.8*(ax*ey-ex*ay)/det,low,top(s));
    }
    return [s,v];
  };

  // ---- openings ------------------------------------------------------------------------------------
  const lampPath = finer(S.rounded([[.206,.737,.022],[.211,.785,.03],[.243,.836,.045],[.48,.852,.14],[.655,.853,.05],[.728,.834,.035],[.760,.808,.030],[.770,.782,.022],[.752,.757,.030],[.69,.744,.07],[.45,.737,.12],[.30,.736,.06]],5),.024,true)
    .map(([x,y])=>seen(x,y));
  const pipeAt = [.638,.297,rear-.080], pipeR = .066;
  // The bumper makes room over the exhaust.
  const arch = s => {
    const d=s-sAt(pipeAt[0]), R=pipeR+.021, a=Math.sqrt(Math.max(0,R*R-d*d))-(low-pipeAt[1])-Math.max(0,Math.abs(d)-R);
    return .5*(a+Math.hypot(a,.014))-.0006;
  };

  // The side ends higher behind the wheel. shell.js cuts it there, see front.js.
  const trim = curve([[1.600,.183],[1.649,.201],[1.69,.226],[1.721,.246],[1.769,.262],[1.90,.285],[1.94,.303],[tail,.3145]],3);
  const cutFront = shape.cut, below = [[trim[0][0],.05],...trim,[tail+.02,.3145],[tail+.02,.05]];
  // The flat pan and the inner wall of the wheel house would hang below the bumper.
  const pan = [[1.60,-.7],[2.3,-.7],[2.3,.7],[1.60,.7]], wall = [[1.38,.05],[1.70,.05],[1.70,.235],[1.38,.235]];
  shape.cut = piece => pierce(cutFront(piece),[{path:pan,flat:p=>[p[2],p[0]],near:p=>p[1]<.1},
    {path:wall,flat:p=>[p[2],p[1]],near:p=>Math.abs(p[0])<.475&&Math.abs(p[0])>.44},
    ...[1,-1].map(k=>({path:below,flat:p=>[p[2],p[1]],near:p=>p[0]*k>.2&&p[2]>1.4}))]);

  // The artwork of the side ends on one column of the skin, under the outer lamp.
  const artS = sAt(.70), artLine = range(40,i=>{ const p=base(artS,lerp(low,top(artS),i/39)); return [p[1],p[0]-1e-4]; });
  const artEnd = y => along(artLine,y)[1];

  function tailEnd(detail) {
    const near=detail==='near', far=detail==='far', level=near?0:far?2:1;
    const pick=(...v)=>v[level], across=(a,b,n)=>range(n,i=>lerp(a,b,i/n));
    const side=pick([.29,.299,.306,.313,.321,.3285,.336,.344,.351,.358],[.29,.312,.330,.350],[.29,.35]);
    const cols=[...across(0,.29,pick(9,5,3)),...side,...across(.37,artS,pick(15,7,4)),...across(artS,sEnd,pick(16,8,5))];
    const lamp=lampPath.filter((p,i)=>near||i%2===0);
    const rings=pick([.0015,.004,.008],[.004],[]);
    const lit=([s,v])=>[...on(s,v,-gutter([s,v])),...edgeNormal(s,v)];
    // The skin rolls in a little round the lamp unit.
    const gutter=p=>{ const d=away(p,lampPath); return d>=.008?0:.008-Math.sqrt(Math.max(0,.008**2-(.008-Math.max(0,d))**2)); };
    const edgeNormal=(s,v)=>{
      const n=normal(s,v), g=gutter([s,v]);
      if(g<1e-5) return n;
      const h=.001, a=[(gutter([s+h,v])-gutter([s-h,v]))/(2*h),(gutter([s,v+h])-gutter([s,v-h]))/(2*h)], k=clamp(Math.hypot(...a),0,1.6), l=Math.hypot(...a)||1;
      const e=S.sub(base(Math.min(sEnd,s+h),v),base(Math.max(0,s-h),v)), f=S.sub(base(s,Math.min(top(s),v+h)),base(s,v-h));
      return S.unit(S.add(n,S.add(S.mul(S.unit(e),a[0]/l*k),S.mul(S.unit(f),a[1]/l*k))));
    };
    const make=notch=>{
      const foot=s=>low+(notch?arch(s):0);
      const rows=pick([.02,.06,.11,.16,.21,.26,.31,.37,.46],[.05,.16,.27,.40],[.12,.35]);
      const upper=pick([.487,.495,.503,.510,.53,.55,.57,.59,.61,.63,.65,.668,.675,.682,.695,.715,.735,.755,.775,.795,.815,.84,.865,.89,.915,.94,.965,.985,1.005,1.02],[.488,.508,.55,.60,.64,.668,.682,.71,.75,.78,.81,.85,.89,.93,.97,1.0],[.488,.508,.60,.668,.682,.74,.79,.85,.92,.98]);
      const bottom=[...cols,...(notch?across(sAt(pipeAt[0])-.12,sAt(pipeAt[0])+.12,pick(16,8,6)):[]),sEnd].sort((a,b)=>a-b).filter((s,i,l)=>!i||s-l[i-1]>.006);
      const rowsAt=s=>[...rows.map(t=>lerp(foot(s),.482,t/.46*.96)),...upper.map(v=>v<=belt?v:belt+(v-belt)/sideEnd*reachUp(s)).filter(v=>v<top(s)-.006)];
      const wall=across(low,top(sEnd),pick(18,9,5)).slice(1).map(v=>[sEnd,v]);
      const rim=[...bottom.map(s=>[s,foot(s)]),...wall,[sEnd,top(sEnd)],...cols.slice().reverse().map(s=>[s,top(s)]),
        ...rowsAt(0).reverse().map(v=>[0,v])];
      const spots=cols.slice(1).flatMap(s=>rowsAt(s).map(v=>[s,v]));
      const cut=skin({rim,holes:[{path:lamp,rings}],spots,lift:lit,gap:pick(.004,.008,.014)}).facing(p=>[p[0]*.5,.3,1]);
      // A strip with the same light runs on under the body and hides the joint.
      const strip=(points,back)=>points.slice(1).forEach((p,i)=>{
        const [a,b]=[points[i],p].map(([s,v])=>[...on(s,v),...normal(s,v)]), [c,d]=[a,b].map(q=>[...back(q),...q.slice(3)]), t=new Shape();
        t.quad(a,b,d,c); cut.add(t.facing(a.slice(3)));
      });
      strip([[sEnd,low],...wall,[sEnd,top(sEnd)]],q=>[q[0]-.0008,q[1],q[2]-.012]);
      strip([...cols,sEnd].map(s=>[s,top(s)]),q=>[q[0],q[1]-.0010,q[2]-.012]);
      const hem=[
        sheet(bottom.map(s=>{ const p=on(s,foot(s)), q=on(s,foot(s),-.05); return [p,[lerp(p[0],q[0],.1),p[1]-.004,lerp(p[2],q[2],.1)],[lerp(p[0],q[0],.3),p[1]-.005,lerp(p[2],q[2],.3)],[q[0],p[1]-.003,q[2]],[q[0],.40,q[2]-.01]]; }),{out:[0,-1,-.1]})];
      return { cut, hem:new Shape().add(hem) };
    };
    const left=make(true), right=make(false);
    const hems=S.part('hem','paint',coat([left.hem,right.hem.map(S.mirror)],artEnd),{crease:50});
    add('TAIL',new Shape(),'paint',null,shaded(new Shape().add(left.cut,mirrored(right.cut)),artwork(artEnd),hems));
    // Black floor above the exhaust, so that nobody looks into the car from below.
    const lid=[...cols.map(s=>on(s,.40,-.05)),[.60,.40,1.94],[.56,.40,1.63],[0,.40,1.63]].map(p=>[p[0],.398,p[2]-.008]);
    const tray=new Shape();
    for(const [a,b,c] of S.triangles(lid.map(p=>[p[0],p[2]]))) tray.tri(lid[a],lid[b],lid[c]);
    const slope=sheet([[1.622,.398],[1.25,.36],[.95,.19]].map(([z,y])=>[[0,y,z],[.52,y,z]]),{out:[0,-1,0]});
    add('REAR_TRAY',pair(tray.facing([0,-1,0]).add(slope)),'dark');

    // ---- gaps -------------------------------------------------------------------------------------------
    const gap=seen(0,.80)[1], inner=seen(.226,.80)[0], alongGap=(n,v,d)=>range(n,i=>on(lerp(-inner,inner,i/(n-1)),gap+v,d));
    add('BOOT_GAP',line(alongGap(pick(17,9,5),0,-.0008),.0040,pick(6,4,3)),'dark');
    if(near) {
      // The lid closes on a rubber lip. Two stops and the lock sit at the gap.
      add('BOOT_RUBBER',line(alongGap(33,-.0042,-.0006),.0021,6),'rubber');
      const lockAt=seat(on(0,gap+.0420,-.0002),normal(0,gap+.0420));
      add('BOOT_LOCK',spin([[-.002,.0110],[.0014,.0108],[.0024,.0098],[.0018,.0084],[-.0006,.0080]],24,lockAt),'chrome');
      add('LOCK_CORE',spin([[-.0010,.0081],[.0008,.0077],[.0012,.0001]],16,lockAt),'steel');
      add('LOCK_SLOT',S.box(.0022,.0092,.0012,{place:([a,b,c])=>lockAt([a,b,c+.0024])}),'dark');
    }
    const seam=curve([[.785,1.984],[.772,1.955],[.735,1.928],[.66,1.918],[.50,1.917],[.40,1.920],[.335,1.932]],pick(5,3,2));
    add('REAR_SEAM',pair(line(seam.map(([y,z])=>[flank(z,y)+.0003,y,z]),.0018,pick(5,4,3))),'rubber');

    lamps(detail,pick);
    brakeStrip(detail,pick);
    plateAndMarks(detail,pick);
    lowerCorners(detail,pick);
    exhaust(detail,pick);
    underside(detail,pick,.3975,s=>low+(s>0?arch(s):0));
  }

  // ---- lamp units ------------------------------------------------------------------------------------------
  // Four round lamps, each a unit of its own, stand in a deep dark housing under one clear cover.
  function lamps(detail,pick) {
    const near=detail==='near', far=detail==='far';
    const path=S.ccw(lampPath.filter((p,i)=>near||i%2===0));
    const lay=(p,d)=>p.map(([s,v])=>on(s,v,d));
    const stack=list=>loft(list.map(([k,d])=>lay(S.inset(path,k),d)),{caps:false}).facing([.2,.3,1]);
    // A level piece inside the outline. Its points are joined anew, so there is no seam along the middle.
    const spots=range(24,i=>range(7,j=>{ const [a,b]=[.21+.024*i,.745+.018*j]; return seen(a,b); })).flat();
    const fill=(k,d)=>skin({rim:S.inset(path,k),spots:far?[]:spots.filter((_,i)=>near||i%2===0),lift:([s,v])=>on(s,v,d),gap:.008}).facing([.2,.3,1]);
    add('TAIL_BEZELS',pair(stack(pick([[-.0010,-.0085],[.0002,-.0020],[.0010,-.0002],[.0024,.0012],[.0040,.0012],[.0054,.0004],[.0062,-.0010],[.0066,-.0050]],[[0,-.0075],[.0008,-.0005],[.0030,.0012],[.0058,.0002],[.0065,-.004]],[[0,-.0075],[.0010,.0006],[.0065,-.004]]))),'gasket');
    add('TAIL_COVER',pair(fill(.0060,-.0014)),'glass');
    if(near) add('COVER_EDGE',pair(stack([[.0064,-.0038],[.0088,-.0042],[.0090,-.0068]])),'lens');
    const DEEP=pick(-.038,-.036,-.036);
    add('TAIL_PODS',pair(new Shape().add(stack([[.0064,-.0055],[.0100,-.0075],[.0106,DEEP]]),fill(.0104,DEEP))),'black');
    const lights=[[.309,.789,.0465,'lens','reverse','plateLight'],[.432,.794,.049,'red','tail','markerRear'],[.557,.795,.049,'red','tail','markerRear'],[.678,.791,.0455,'amber','none','turnLens']];
    const seg=pick(36,18,12), collars=new Shape(), rings=new Shape(), screws=new Shape();
    // How deep a point lies under the skin, about.
    const depthOf=(p,n)=>{ const [s,v]=seen(p[0],p[1]); return S.dot(S.sub(on(s,v),p),n); };
    for(const [i,[x,y,r,colour,lamp,picture]] of lights.entries()) {
      const [s,v]=seen(x,y), n=normal(s,v);
      // The lamps look a little more straight back than the skin, and go in until the whole rim has room under the cover.
      const axis=S.unit([n[0]*.8,n[1]*.75,n[2]]), u=S.unit(S.cross([0,1,0],axis)), w=S.cross(axis,u), c=on(s,v);
      const place=([d,a,b])=>c.map((q,k)=>q+axis[k]*d+u[k]*a+w[k]*b), R=r+.0022;
      for(let k=0;k<60&&circle(R,10).some(q=>depthOf(place([0,...q]),n)<.0068);k++) c.forEach((_,j)=>{ c[j]-=n[j]*.0008; });
      const flat=p=>{ const q=S.sub(p,c); return [S.dot(q,u)/r,S.dot(q,w)/r]; };
      const turned=(p,m=seg)=>S.lathe(p,m,{place}).facing(axis);
      const uv=p=>{ const [a,b]=flat(p); return spotOn(picture,clamp(.5+a*.46,.02,.98),clamp(.5-b*.46,.02,.98)); };
      // Collar with a rolled edge, and a thin bright ring that holds the glass.
      collars.add(turned(pick([[-.045,R+.0026],[-.0040,R+.0026],[-.0016,R+.0020],[-.0004,R+.0008],[-.0004,R-.0006],[-.0020,R-.0018],[-.0060,r-.0006],[-.0165,r-.0010]],[[-.040,R+.0026],[-.0016,R+.0020],[-.0004,R],[-.0060,r-.0006]],[[-.020,R+.0020],[-.0004,R+.0010],[-.0060,r-.0006]])));
      if(near) rings.add(S.tube(circle(r-.0002,seg).map(q=>place([-.0028,...q])),.0009,{seg:5,closed:true}));
      const cap=k=>-.0040-.0100*k*k, brake=lamp==='tail', step=.60;
      if(!near) {
        const rows=ks=>ks.map(k=>[cap(k),Math.max(.0001,r*k)]);
        add('TAIL_ELEMENT_'+i,pair(turned(rows([1,.80,.60]))),colour,uv,{lamp,crease:180});
        add('TAIL_GLASS_'+i,pair(turned(rows([.60,.32,0]))),colour,uv,{lamp:brake?'brake':lamp,crease:180});
        continue;
      }
      // Outer part: small prisms in rings, like the reflector pattern of a real lens. The rows are turned against each other.
      const ribs=new Shape(), rowsOf=brake?3:2, cells=brake?40:44, edge0=.985, edge1=step+.015;
      for(let a=0;a<rowsOf;a++) for(let b=0;b<cells;b++) {
        const [k0,k1]=[a,a+1].map(q=>lerp(edge0,edge1,q/rowsOf)), at2=(k,g,h)=>place([cap(k)+h,r*k*Math.cos(g),r*k*Math.sin(g)]), g=q=>(b+q+(a%2)*.5)*2*Math.PI/cells;
        const q=[at2(k0,g(0),0),at2(k0,g(1),0),at2(k1,g(1),0),at2(k1,g(0),0)], tip=at2((k0+k1)/2,g(.5),brake?.0022:.0016);
        for(let e=0;e<4;e++) ribs.tri(q[e],q[(e+1)%4],tip);
      }
      // The rows of prisms do not share their corners, so a smooth ring lies behind them.
      ribs.facing(axis).add(turned([1.004,.86,.73,edge1].map(k=>[cap(k)-.0013,r*k])));
      add('TAIL_ELEMENT_'+i,pair(ribs),colour,uv,{lamp,crease:12});
      // Inner part: a groove round it, then rings that rise like saw teeth to a small boss in the middle.
      const groove=[[cap(edge1)-.0006,r*edge1],[-.0125,r*(edge1-.010)],[-.0125,r*(step-.018)]];
      collars.add(turned(groove));
      const teeth=5, saw=[[-.0125,r*(step-.018)],[cap(.58)+.0012,r*(step-.024)]];
      for(let e=0;e<teeth;e++) { const [k0,k1]=[e,e+1].map(q=>lerp(step-.030,.115,q/teeth)); saw.push([cap(k0)+.0018,r*k0],[cap(k1)-.0002,r*(k1+.006)]); }
      saw.push([cap(.11)+.0020,r*.112],[cap(0)+.0034,r*.070],[cap(0)+.0038,.0001]);
      add('TAIL_GLASS_'+i,pair(turned(saw)),colour,uv,{lamp:brake?'brake':lamp,crease:26});
    }
    add('TAIL_RINGS',pair(collars),'glossBlack',null,{crease:36});
    if(!near) return;
    add('LENS_HOLDERS',pair(rings),'polish',null,{crease:80});
    // Three screws hold the housing. Fine ribs on its floor follow the lamps.
    for(const [x,y] of [[.2385,.7600],[.3715,.8260],[.4945,.8400],[.7385,.7820]]) { const [s,v]=seen(x,y); if(away([s,v],path)<-.013) screws.add(screw(seat(on(s,v,DEEP+.0024),normal(s,v)),.0040)); }
    add('TAIL_SCREWS',pair(screws),'steel');
    const floorRibs=new Shape(), room=S.inset(path,.0125), busy=([s,v])=>{ const p=on(s,v); return lights.some(([x,y,r])=>Math.hypot(p[0]-x,p[1]-y)<r+.0050); };
    for(let v=.700;v<.90;v+=.0062) {
      let run=[];
      for(let s=.19;s<.86;s+=.005) {
        const ok=inside([s,v],room)&&!busy([s,v]);
        if(ok) run.push(s);
        if((!ok||s>=.855)&&run.length) {
          if(run.length>2) floorRibs.add(sheet([-.0011,0,.0011].map((o,k)=>range(Math.max(2,Math.ceil(run.length/6)+1),(j,m)=>on(lerp(run[0],run.at(-1),j/(m-1)),v+o,DEEP+(k===1?.0016:-.0002)))),{out:[.2,.3,1]}));
          run=[];
        }
      }
    }
    add('POD_RIBS',pair(floorRibs),'gasket',null,{crease:20});
  }

  // Third brake lamp: a long slot in the hatch with a clear ribbed lens, screwed down at both ends.
  function brakeStrip(detail,pick) {
    const near=detail==='near', mid=seen(0,.915)[1], slotOf=(hw,hh,round)=>roundRect(2*hw,2*hh,round,pick(6,3,2));
    const at3=(d)=>([a,b])=>on(a,mid+b,d), frame=slotOf(.182,.0165,.0164), hole=slotOf(.174,.0095,.0094);
    // Only where the outline bends are there points, so the long sides get some more.
    const dense=p=>finer(p,pick(.02,.05,.1),true);
    const framed=[[frame,-.001],[frame,.0024],[slotOf(.1795,.014,.0139),.0036],[slotOf(.1755,.011,.0109),.0032],[hole,.0008]].map(([p,d])=>range(pick(88,44,24),k=>{ const q=dense(p); return at3(d)(q[Math.floor(k/pick(88,44,24)*q.length)]); }));
    add('BRAKE_FRAME',loft(framed,{caps:false}).facing([0,.6,.8]),'gasket');
    // The picture runs to and fro three times, so its ends never meet in the middle of a triangle.
    const lens=p=>spotOn('plateLight',Math.abs((p[0]+.18)/.36*3%2-1)*.94+.03,.35+.3*clamp((p[1]-.905)/.02,0,1));
    const strip=sheet(range(pick(33,17,9),(i,n)=>range(pick(5,3,2),(j,m)=>on(lerp(-.177,.177,i/(n-1)),mid+lerp(-.0112,.0112,j/(m-1)),.0018))),{out:[0,.6,.8]});
    add('BRAKE_STRIP',strip,'lens',lens,{lamp:'brake'});
    if(!near) return;
    const ribs=new Shape();
    for(let i=0;i<54;i++) { const x=lerp(-.166,.166,i/53); ribs.add(sheet([-.0024,0,.0024].map((o,k)=>[-.0078,.0078].map(b=>on(x+o,mid+b,k===1?.0038:.0016))),{out:[0,.6,.8]})); }
    add('BRAKE_RIBS',ribs,'lens',lens,{lamp:'brake',crease:20});
    add('BRAKE_SCREWS',[-.1765,.1765].map(x=>screw(seat(on(x,mid,.0026),normal(Math.abs(x),mid)),.0021)),'steel');
  }

  // ---- number plate, lettering, side markers, antenna ---------------------------------------------------------
  function plateAndMarks(detail,pick) {
    const near=detail==='near', c=on(0,.580), flat=([x,y,d])=>[x,c[1]+y,c[2]+d];
    // Frame with a raised rim. The plate lies in it on a black board.
    const rimOf=(k,d)=>finer(roundRect(.322-2*k,.160-2*k,Math.max(.002,.008-k),pick(4,2,1)),pick(.03,.1,.4),true).map(([a,b])=>flat([a,b,d]));
    add('PLATE_POCKET',loft([[0,-.004],[0,.0068],[.0012,.0084],[.0040,.0090],[.0056,.0082],[.0062,.0062]].map(q=>rimOf(...q)),{caps:[false,true]}).facing([0,0,1]),'alloy');
    add('PLATE',plate(roundRect(.306,.146,.007,pick(4,2,1)),.003,{place:([x,y,d])=>flat([x,y,d+.0085])}),'paint',p=>decal('plate',.5-p[0]/.31,.5+(c[1]-p[1])/.149));
    if(detail!=='far') add('PLATE_BOLTS',[-.1,.1].flatMap(x=>[-.062,.062].map(y=>near?hexHead(seat(flat([x,y,.0118]),[0,0,1]),.0036):line([flat([x,y,.011]),flat([x,y,.0145])],.0048,6))),'chrome');
    // Two lamps hang under the upper edge of the recess and shine down on the plate.
    if(detail!=='far') {
      const lampOf=x=>([a,b,d])=>{ const t=-.55; return [x+a,.6705+b*Math.cos(t)-d*Math.sin(t),on(Math.abs(x),.6705)[2]+.0040+b*Math.sin(t)+d*Math.cos(t)]; };
      add('PLATE_LAMPS',[-.062,.062].map(x=>S.box(.054,.0135,.020,{bevel:pick(.003,.002),steps:pick(2,1),place:lampOf(x)})),'gasket');
      add('PLATE_LIGHTS',[-.062,.062].map(x=>S.box(.040,.0040,.0120,{bevel:near?.0012:0,place:([a,b,d])=>lampOf(x)([a,b-.0072,d])})),'lens',null,{lamp:'side'});
      if(near) add('PLATE_LAMP_SCREWS',[-.062,.062].flatMap(x=>[-.0225,.0225].map(a=>screw(([u,v,w])=>lampOf(x)([a+u,v,.0098+w]),.0018))),'steel');
    }
    const n=pick(19,9,5), at0=.446, h=.026, w=.316;
    const rows=range(n,i=>range(3,j=>on(sAt(Math.abs(lerp(-w,w,i/(n-1))))*Math.sign(lerp(-w,w,i/(n-1))),lerp(at0-h,at0+h,j/2),pick(.0022,.003,.005))));
    add('REAR_SCRIPT',sheet(rows,{out:[0,0,1]}),'paint',p=>decal('rear',.5-p[0]/(2*w),.5+(at0-p[1])/(2*h)));
    // Red lamps on the sides with two screws, on a rubber foot.
    const marker=([u,v,d])=>{ const z=1.840+u, y=.552+v; return [flank(z,y)+d,y,z]; };
    add('SIDE_REFLECTORS',pair(plate(roundRect(.126,.040,.0165,pick(5,3,2)),.010,{bevel:.005,steps:pick(3,2,1),place:([u,v,d])=>marker([-u,v,d])}).solid()),'red',null,{lamp:'tail'});
    if(near) add('MARKER_FEET',pair(plate(finer(roundRect(.1315,.0455,.0190,5),.02,true),.0052,{bevel:.0018,steps:2,place:([u,v,d])=>marker([-u,v,d-.002])}).solid()),'gasket');
    if(detail!=='far') add('MARKER_SCREWS',pair(new Shape().add([-.047,.047].map(u=>near?screw(([a,b,d])=>marker([u-a,b,d+.0092]),.0030):line([marker([u,0,.009]),marker([u,0,.0112])],.0038,8)))),'chrome');
    // Short antenna on the right rear wing only.
    const foot=(()=>{ const z=1.84, x=.775; return [-x,skinY(x,z),z]; })();
    const mast=(a,b,c)=>[foot[0]+a,foot[1]+b,foot[2]+c];
    add('ANTENNA',[S.lathe(pick([[-.004,.0185],[.0020,.0182],[.0034,.0168],[.0040,.0160],[.012,.0115],[.022,.0085],[.0225,.0070]],[[-.004,.017],[.004,.0165],[.012,.011],[.022,.0085]],[[-.004,.017],[.004,.0165],[.022,.0085]]),pick(18,8,6),{place:([d,a,b])=>mast(a-d*.12,d-Math.abs(a)*.1,b*1.25)}).facing(p=>[p[0]-foot[0],.4,p[2]-foot[2]]),
      S.tube([mast(-.002,.016,0),mast(-.004,.045,.003),mast(-.006,.088,.007)],t=>lerp(.0066,.0042,t),{seg:pick(8,6,4)})],'black');
    if(!near) return;
    // The mast is wound with a wire, and has a small ball on its end.
    const along2=t=>mast(lerp(-.002,-.006,t),lerp(.020,.088,t),lerp(0,.007,t)), radius=t=>lerp(.0066,.0043,t);
    add('ANTENNA_WIRE',[S.tube(range(73,i=>{ const t=i/72, a=t*2*Math.PI*9, q=along2(t*.94); return [q[0]+radius(t)*Math.cos(a),q[1],q[2]+radius(t)*Math.sin(a)]; }),.0009,{seg:3}),spin([[-.003,.0040],[.0010,.0050],[.0040,.0036],[.0052,.0001]],8,seat(along2(1),[0,1,.08]))],'rubber',null,{crease:120});
  }

  // ---- corners behind the wheels ---------------------------------------------------------------------------------
  // The lower quarter is a panel of its own. It stands proud of the side, does not lean in like the
  // body, and ends at the wheel opening, at the lower edge and at the joint of the bumper.
  const hub=[1.275,.327], opening=[.372,.37];
  const beside_=(z,y)=>flank(z,y)+.008*smooth(1.24,1,Math.hypot((z-hub[0])/opening[0],(Math.max(y,hub[1])-hub[1])/opening[1]))**2*(y>.3?1:0);
  const crest=[[1.50,.592],[1.592,.592],[1.631,.529],[1.673,.448],[1.709,.391],[1.739,.377],[1.811,.377],[1.93,.382]];
  const footX=[[1.58,.900],[1.65,.893],[1.72,.884],[1.80,.864],[1.866,.849],[1.93,.835]];
  const footY=z=>along(trim,Math.max(z,trim[0][0]))[1];
  const lower=(z,y)=>{
    const [,c]=along(crest,z), t=clamp((c-y)/(c-footY(z)),0,1);
    return Math.max(beside_(z,y),lerp(beside_(z,c),along(footX,z)[1],t))+.0045;
  };
  // Pairs of points: on the crease and the joint, and opposite on the wheel opening and the lower edge.
  const round_=y=>hub[0]+opening[0]*Math.sqrt(1-((y-hub[1])/opening[1])**2);
  const pairs=[[1.541,.5925,round_(.588),.588],[1.572,.593,round_(.565),.565],[1.592,.587,round_(.535),.535],[1.608,.567,round_(.505),.505],[1.631,.529,round_(.465),.465],[1.673,.448,round_(.415),.415],[1.700,.402,round_(.37),.37],
    [1.722,.382,round_(.328),.328],[1.739,.377,1.640,.290],[1.752,.376,1.624,.240],[1.768,.376,1.602,.186],[1.785,.3765,1.622,.190],[1.803,.377,1.649,.201],[1.830,.378,1.69,.226],[1.860,.379,1.721,.246],[1.890,.381,1.769,.262],[1.912,.381,1.82,.271],[1.921,.372,1.86,.278],[1.923,.340,1.895,.284],[1.924,.292,1.922,.288]];
  // The blade: its upper edge on the panel and under the bumper, its rim in the open.
  const blade=curve([[1.785,.274,0, 1.794,.260,.868],[1.822,.282,0, 1.828,.241,.873],[1.862,.292,0, 1.866,.222,.871],[1.905,.304,0, 1.925,.225,.861],
    [1.950,.318,.815, 1.978,.229,.846],[1.985,.322,.776, 2.014,.233,.830],[2.008,.330,.742, 2.031,.241,.821],[2.020,.334,.724, 2.036,.252,.815]]
    .map(([z,y,x,...rim])=>[z,y,x||lower(z,y)-.004,...rim]),3);
  function lowerCorners(detail,pick) {
    const every=pick(1,2,3), rail=curve(pairs,pick(4,2,1)).filter((p,i,l)=>i%(detail==='far'?2:1)===0||i===l.length-1);
    const v=pick([0,.02,.05,.09,.15,.25,.4,.6,.8,.93,1],[0,.05,.12,.35,.7,1],[0,.12,1]);
    const skinAt=(q,t)=>{
      const z=lerp(q[0],q[2],t), y=lerp(q[1],q[3],t), d=t*Math.hypot(q[2]-q[0],q[3]-q[1]);
      // The edge rolls down to the body.
      return [lower(z,y)-(d<.007?.0065*(1-Math.sqrt(1-(1-d/.007)**2)):0),y,z];
    };
    const rows=rail.map(q=>v.map(t=>skinAt(q,t)));
    // Along the wheel and below, the panel turns inwards, so it has a thickness.
    const turned=rail.map((q,i)=>{
      const p=rows[i].at(-1), a=rail[Math.max(0,i-1)], b=rail[Math.min(rail.length-1,i+1)], l=Math.hypot(b[2]-a[2],b[3]-a[3])||1;
      const n=[-(b[3]-a[3])/l,(b[2]-a[2])/l], k=n[0]*(q[2]-q[0])+n[1]*(q[3]-q[1])<0?-1:1;
      return [[0,0],[.0025,.003],[.009,.005],[.045,.0055]].map(([i,o])=>[p[0]-i,p[1]+k*n[1]*o,p[2]+k*n[0]*o]);
    });
    const panel=new Shape().add(sheet(rows,{out:[1,0,0]}),sheet(turned,{out:p=>[0,.36-p[1],1.72-p[2]].map(c=>-c)}));
    const top=blade.filter((p,i,l)=>i%every===0||i===l.length-1).map(([z,y,x,Z,Y,X])=>{
      const I=[x,y,z], O=[X,Y,Z], e=S.sub(O,I), w=S.len(e), u=S.mul(e,1/w), n=S.unit(S.cross(u,[-.12,0,1])), N=n[0]<0?S.mul(n,-1):n;
      const put=(t,h)=>I.map((c,k)=>c+e[k]*t+N[k]*h);
      return [put(-.12,-.004),put(0,0),put(.3,-.0035),put(.62,-.0035),put(.88,-.001),put(1-.004/w,0),put(1-.001/w,-.0015),put(1,-.0045),put(1-.001/w,-.0085),put(1-.004/w,-.010)];
    });
    const last=top.at(-1), wing=new Shape().add(sheet(top,{out:[1,.6,0]}));
    // The square end of the blade.
    const end=last.map(p=>[p[0]-.004,p[1]-.012,p[2]-.002]);
    wing.add(sheet([last.slice(0,7),last.slice(0,7).map((p,i)=>i>4?last[Math.min(9,13-i)]:end[i])],{out:[0,0,1]}));
    // The rolled lip under the bumper runs on along the side panel up to the skirt, or it would end in a step at the joint.
    if(detail!=='far') wing.add(sheet(trim.filter(([z])=>z>1.899).map(([z,y])=>[[0,0],[.005,.004],[.015,.005],[.05,.003]].map(([a,b])=>[flank(z,y)-a,y-b,z])),{out:[.2,-1,0]}));
    add('REAR_SKIRTS',pair(new Shape().add(panel,wing)),'paint',sideUV,{crease:42});
    // The panel is screwed on along the wheel opening.
    if(detail==='near') add('SKIRT_SCREWS',pair(new Shape().add([.392,.316,.240].map(y=>{ const z=round_(y)+.0145; return screw(seat([lower(z,y),y,z],S.unit([1,-(lower(z,y+.004)-lower(z,y-.004))/.008,-(lower(z+.004,y)-lower(z-.004,y))/.008])),.0036); }))),'steel');
    // Dark floor between the lower edge, the wheel and the blade.
    // Behind the skirt the body gets narrower, and the floor has to stay inside it.
    const floor=trim.map(([z,y])=>{ const x=z>1.92?Math.min(lower(1.92,y),flank(z,y+.006)+.008):lower(z,y); return [[x-.014,y+.006,z],[x-.06,y+.010,z],[.50,y+.020,z]]; });
    const under=top.map(p=>[p.at(-1),S.add(p[0],[-.004,-.012,0])]), front=rail.filter(q=>q[3]<=.33&&q[2]<1.65&&q[3]>.18);
    add('CORNER_FLOOR',pair(new Shape().add(sheet(floor,{out:[0,-1,0]}),sheet(under,{out:[-.3,-1,0]}),
      sheet(front.map(q=>[[lower(q[2],q[3])-.040,q[3],q[2]+.006],[.47,q[3],q[2]+.006]]),{out:[0,0,-1]}))),'dark');
  }

  // ---- exhaust ------------------------------------------------------------------------------------------------------
  function exhaust(detail,pick) {
    const near=detail==='near', far=detail==='far', [x,y,z]=pipeAt, r=pipeR, seg=pick(48,18,12), CORE=.0440;
    // The mouth is cut on a slant: the outer side and the lower side are shorter.
    const tip=([d,a,b])=>[x+a,y+b,z+d+clamp(1+d/.16,0,1)*(.16*b-.26*a)], turned=(rows,n=seg)=>S.lathe(rows,n,{place:tip});
    // Outer pipe, and the wall one sees inside it as far back as the inner pipe.
    add('EXHAUST',[turned([[-.262,.052],[-.258,r-.003],[-.250,r],[-.006,r],[-.002,r]]),turned([[-.002,r-.0055],[-.050,r-.0060]]),
      S.tube(curve([[x-.02,y-.03,1.65],[x-.06,y-.02,1.58],[x-.17,y-.02,1.48],[x-.24,y-.04,1.32]],4),.036,{seg:pick(16,8,6)})],'polish');
    // The edge is rolled outwards into a round bead.
    const bead=circle(1,pick(9,5,3)).map(([a,b])=>[-.0012+.0036*a,r-.0026+.0044*b]);
    add('TIP_LIP',turned([...bead,bead[0]]),'chrome',null,{crease:80});
    // Inner pipe: a cone leads from the outer wall to a perforated core.
    add('TIP_CORE',turned(far?[[-.050,r-.0060],[-.060,CORE],[-.150,CORE]]:[[-.050,r-.0060],[-.0530,CORE+.0050],[-.0500,CORE+.0030],[-.0490,CORE+.0012],[-.0500,CORE],[-.150,CORE]]),'steel',null,{crease:40});
    if(near) {
      const holes=new Shape();
      for(const [k,d] of [-.060,-.0705,-.081,-.0915,-.102].entries()) for(let i=0;i<20;i++) {
        const a=(i+k%2/2)*Math.PI/10, q=circle(1,6).map(([c,s])=>tip([d+.0035*c,Math.cos(a+.080*s)*(CORE-.0016),Math.sin(a+.080*s)*(CORE-.0016)]));
        for(let j=1;j<5;j++) holes.tri(q[0],q[j],q[j+1]);
      }
      holes.t=holes.t.map(t=>new Shape().tri(...t).facing([x-t[0][0],y-t[0][1],0]).t[0]);
      add('CORE_HOLES',holes,'dark');
      // Weld seams: small scales one after the other, where the tip is joined and on both ends of the silencer.
      const weld=(rows,m,at_)=>S.tube(range(m,i=>{ const a=i/m*TURN; return at_([Math.cos(a)*(rows+.0007*(i%2)),Math.sin(a)*(rows+.0007*(i%2))]); }),.0026,{seg:5,closed:true});
      add('EXHAUST_WELDS',[weld(r+.0002,56,q=>tip([-.170,...q])),weld(.0715,60,([a,b])=>[x-.012+a*1.12,y-.030+b*.92,1.636]),weld(.0715,60,([a,b])=>[x-.012+a*1.12,y-.030+b*.92,1.820])],'heatShield');
    }
    // Clamp and silencer behind it.
    const can=([d,a,b])=>[x-.012+a*1.12,y-.030+b*.92,1.625+d];
    add('SILENCER',[S.lathe([[-.300,.049],[-.255,.050],[-.253,.056],[-.262,.0575],[-.272,.056],[-.275,.050],[-.292,.0495]],seg,{place:tip}),
      S.lathe(pick([[-.02,.040],[-.004,.066],[.003,.0710],[.010,.0728],[.014,.0715],[.186,.0715],[.190,.0728],[.197,.0710],[.206,.066],[.245,.050]],[[-.02,.040],[-.004,.066],[.006,.071],[.200,.071],[.216,.066],[.245,.050]],[[-.02,.040],[.006,.071],[.200,.071],[.245,.050]]),pick(32,14,9),{place:can})],'steel');
    if(!far) {
      // The pipe hangs in rubber: a rod welded to it, a thick ring, and a hook on the floor of the car.
      const h=[x-.100,.366,1.905], rod=(pts,q)=>S.tube(curve(pts,pick(5,2)),q,{seg:pick(8,4)});
      add('HANGER_RODS',[rod([[x-r+.006,y+.006,1.930],[x-r-.016,y+.022,1.924],[h[0]+.004,h[1]-.014,h[2]+.012],[h[0],h[1]-.0125,h[2]-.018]],.0050),rod([[h[0]-.004,.401,h[2]+.022],[h[0]-.002,h[1]+.016,h[2]+.020],[h[0],h[1]+.0125,h[2]+.010],[h[0],h[1]+.0125,h[2]-.018]],.0050)],'iron');
      add('HANGER_RUBBER',S.tube(range(pick(20,8),(i,n)=>{ const a=i/n*TURN; return [h[0],h[1]+.0165*Math.sin(a)*1.25,h[2]+.0125*Math.cos(a)]; }),.0070,{seg:pick(8,4),closed:true,flat:[1.5,1]}),'rubber');
      // Bolt of the clamp.
      add('CLAMP_BOLT',[S.box(.030,.0130,.0150,{bevel:pick(.002,0),place:([a,b,c])=>[x-.012+a,y+.0600+b-.004,z-.264+c]}),...(near?[-1,1].map(k=>hexHead(seat([x-.012+k*.0150,y+.0560,z-.264],[k,0,0]),.0050)):[])],'steel');
    }
    const shieldAt=(i,n,q)=>{ const a=Math.PI*(-.06+1.12*i/(n-1)); return [x+.090*Math.cos(a),y+.090*Math.sin(a),q]; }, shieldEnd=on(sAt(x),.36)[2]-.030;
    add('EXHAUST_DARK',new Shape().add(turned(far?[[-.150,CORE],[-.19,CORE],[-.19,.0001]]:[[-.150,CORE],[-.250,CORE-.004],[-.250,.0001]]).facing(p=>[x-p[0],y-p[1],.5]),
      // Heat shield over the pipe, or the gap under the bumper would show the ground on the far side.
      sheet(range(pick(17,9,6),(i,n)=>[shieldEnd,1.95].map(q=>shieldAt(i,n,q))),{out:p=>[x-p[0],y-p[1],0]})),'dark');
    // Beads pressed into the shield, and its bright front edge.
    // They end where the bumper comes round the corner.
    const arc=q=>range(33,i=>shieldAt(i,33,q)).filter(p=>p[0]<x+.055);
    if(near) add('SHIELD_EDGE',[S.tube(arc(shieldEnd),.0016,{seg:5}),...[.030,.060].map(o=>S.tube(arc(shieldEnd-o),.0022,{seg:4}))],'heatShield');
  }

  // ---- underside: what one sees from low down behind the car ---------------------------------------------------------
  function underside(detail,pick,floorY,foot) {
    const near=detail==='near';
    if(detail==='far') return;
    // Well of the spare wheel, a pressed pan with a rim, ribs and a drain plug.
    const c=[-.120,floorY,1.835], down=([d,a,b])=>[c[0]+a,c[1]-d,c[2]+b*.92];
    add('SPARE_WELL',S.lathe(pick([[-.002,.262],[.0050,.258],[.0060,.246],[.0100,.240],[.0540,.228],[.0620,.222],[.0660,.212],[.0660,.150],[.0610,.142],[.0610,.0001]],[[-.002,.262],[.0060,.246],[.0580,.226],[.0660,.212],[.0620,.0001]]),pick(44,14),{place:down}).facing(p=>[p[0]-c[0],-.3,p[2]-c[2]]),'underbody',null,{crease:50});
    // Crash beam above the lower edge of the bumper, with the tow loop on it.
    const beam=range(pick(17,7),(i,n)=>{ const s=lerp(-.52,.52,i/(n-1)), p=on(s,.38,-.075); return p; });
    add('REAR_BEAM',loft(beam.map(([a,b,q])=>roundRect(.034,.050,.008,pick(3,1)).map(([o,h])=>[a,.372+h,q+o]))),'black');
    const lx=-.445, lz=on(sAt(.445),.36)[2]-.075;
    add('REAR_TOW_LOOP',S.tube(curve([[lx,.356,lz-.060],[lx,.322,lz-.046],[lx,.300,lz-.014],[lx,.302,lz+.020],[lx,.326,lz+.034],[lx,.356,lz+.030]],pick(5,2)),.0066,{seg:pick(9,5)}),'steel');
    if(!near) return;
    add('WELL_RIBS',range(8,i=>{ const a=i*TURN/8+.2; return loft([.152,.160,.200,.207].map((r,k)=>[-1,-.5,.5,1].map(o=>down([.0656+(k%3&&Math.abs(o)<1?.0036:-.0006),Math.cos(a)*r-Math.sin(a)*o*.0070,Math.sin(a)*r+Math.cos(a)*o*.0070])))).solid(); }),'underbody');
    add('WELL_PLUG',spin([[-.001,.0240],[.0030,.0232],[.0042,.0200],[.0024,.0180],[.0024,.0001]],18,seat(down([.0612,.030,.040]),[0,-1,0])),'rubber');
    // Nuts of the floor, plastic rivets that hold the bumper from below, and the loom of the lamps along the beam.
    const heads=[[.30,1.70],[.45,1.70],[-.46,1.70],[-.46,1.90],[.20,2.06],[-.30,2.09]].map(([a,b])=>hexHead(seat([a,floorY-.0004,b],[0,-1,0]),.0060)), rivets=new Shape();
    add('FLOOR_NUTS',heads,'steel');
    for(const s of [-.60,-.40,-.20,0,.20,.40]) {
      const p=on(s,foot(s),-.022), o=[p[0],foot(s)-.0046,p[2]];
      rivets.add(spin([[-.0010,.0078],[.0010,.0074],[.0022,.0050],[.0016,.0040],[.0016,.0001]],12,seat(o,[0,-1,0])));
    }
    add('HEM_RIVETS',rivets,'rubber');
    add('REAR_LOOM',S.tube(beam.map(([a,b,q],i)=>[a,.3440+.0014*(i%2),q+.004]),.0048,{seg:6}),'rubber');
    add('LOOM_CLIPS',[2,6,10,14].map(i=>S.box(.012,.013,.013,{bevel:.001,place:S.move(beam[i][0],.3452,beam[i][2]+.004)})),'gasket');
    // Four long beads stiffen the floor beside the well.
    add('FLOOR_BEADS',[[-.47,-.40],[.19,.19],[.25,.25]].map(([a,b])=>loft([[1.665,0],[1.680,1],[1.990,1],[2.005,0]].map(([q,h],i)=>[[-.012,.001],[-.006,-.0055*h],[.006,-.0055*h],[.012,.001]].map(([o,d])=>[lerp(a,b,i/3)+o,floorY+d-.0002,q])))),'dark');
  }

  // ---- wing ------------------------------------------------------------------------------------------------------------
  // A plate with windows and broken edges. It lies flat, place brings it onto the car.
  function cutPlate(rim, windows, thick, {bevel=.0009,step=.2,place}) {
    const h=thick/2, [edge,...holes]=[rim,...windows].map(p=>finer(S.ccw(p),step,true)), out=new Shape();
    const face=skin({rim:S.inset(edge,bevel),holes:holes.map(p=>({path:S.inset(p,-bevel)})),lift:([a,b])=>[a,b,0],gap:.002});
    out.add(face.map(([a,b])=>[a,b,h]).facing([0,0,1]),face.map(([a,b])=>[a,b,-h]).facing([0,0,-1]));
    const wall=(path,k)=>{
      const rows=[[-h,k*bevel],[bevel-h,0],[h-bevel,0],[h,k*bevel]].map(([d,o])=>(o?S.inset(path,o):path).map(([a,b])=>[a,b,d]));
      for(let r=1;r<4;r++) path.forEach((_,i)=>{ const j=(i+1)%path.length, q=[rows[r-1][i],rows[r-1][j],rows[r][j],rows[r][i]]; k>0?out.quad(...q):out.quad(...q.reverse()); });
    };
    wall(edge,1); holes.forEach(p=>wall(p,-1));
    return out.map(place);
  }
  function wing(detail) {
    const near=detail==='near', far=detail==='far', pick=(...v)=>v[near?0:far?2:1];
    const span=.885;
    // A wing section between leading and trailing edge, bent downwards like a real one. The trailing edge is blunt.
    const foil=(a,b,thick,bend)=>{
      const n=pick(20,8,4), l=[b[0]-a[0],b[1]-a[1]], q=[-l[1],l[0]], len=Math.hypot(...l), e=q.map(c=>c/len);
      const half=t=>thick*(1.48*Math.sqrt(t)-.63*t-1.76*t*t+1.42*t**3-.51*t**4)*.98+.0010, sag=t=>-bend*4*t*(1-t);
      const p=(t,k)=>[0,1].map(i=>a[i]+l[i]*t+e[i]*(sag(t)+k*half(t)));
      const ts=range(n+1,i=>(1-Math.cos(Math.PI*i/n))/2);
      return [...ts.slice().reverse().map(t=>p(t,1)),...ts.slice(1).map(t=>p(t,-1))];
    };
    const mainFoil=foil([1.683,1.207],[1.893,1.249],.024,.013), flapFoil=foil([1.869,1.2585],[1.980,1.327],.013,.011);
    const bar=section=>loft([-span,span].map(x=>section.map(([z,y])=>[x,y,z])),{caps:[true,true]});
    add('WING_MAIN',bar(mainFoil),'alloy');
    add('WING_FLAP',bar(flapFoil),'polish');
    // Height of the lower and the upper side of the main plane.
    const half=(mainFoil.length+1)/2, below=z=>along(mainFoil.slice(half-1),z)[1], above=z=>along(mainFoil.slice(0,half).reverse(),z)[1];
    const panel=S.rounded([[1.675,1.284,.014],[1.962,1.354,.030],[1.991,1.337,.03],[2.002,1.262,.05],[1.967,1.167,.022],[1.664,1.171,.018]],pick(6,3,2));
    add('WING_ENDS',pair(plate(panel,.005,{bevel:pick(.0014,.0012,.0012),steps:pick(2,1,1),place:([z,y,d])=>[span+.0005+d,y,z]}).facing(p=>[p[0]-span-.003,0,0])),'glossBlack',null,{crease:20});
    // Stands: flat plates with three windows, drawn as they are seen from the side.
    const side=([u,v])=>[1.547+u/1977,1.368-v/1977];
    const outline=S.rounded([[372,372,8],[640,349,14],[575,752,24],[664,800,6],[662,842,2],[230,842,2],[360,470,20]].map(([u,v,r])=>[...side([u,v]),r/1977]),pick(4,2,1));
    const windows=[[[395,459,14],[592,446,12],[594,472,10],[390,543,20],[366,520,14]],[[342,585,18],[566,503,16],[585,520,12],[560,662,16],[340,628,18]],[[322,644,18],[552,686,16],[548,755,18],[284,755,18]]]
      .map(w=>S.rounded(w.map(([u,v,r])=>[...side([u,v]),r/1977]),pick(4,2,1)));
    const xs=.417, thick=.0065, supports=[], pads=[], feet=[], links=[], screws=[], rings=[], angles=[], saddles=[];
    const stand=cutPlate(outline,windows,thick,{bevel:.0011,step:pick(.013,.03,.05),place:([z,y,d])=>[d,y,z]});
    // The lid falls to the side as well, so every foot is laid onto it point by point.
    const lid=skinY, upOn=(x,z)=>S.unit([-(lid(x+.004,z)-lid(x-.004,z))/.008,1,-(lid(x,z+.004)-lid(x,z-.004))/.008]);
    const slab=(x0,z0,w,l,t,base,surface=lid,k=1)=>{
      const ring=finer(S.ccw(roundRect(w,l,.007,pick(4,2,1))),pick(.02,.05,.2),true), at_=(path,d)=>path.map(([a,b])=>[x0+a,surface(x0+a,z0+b)+k*(base+d),z0+b]);
      return loft([at_(ring,-.0010),at_(ring,t-.0010),at_(S.inset(ring,.0010),t)],{caps:[false,true]}).facing(p=>[(p[0]-x0)*.3,k,(p[2]-z0)*.3]);
    };
    // Bolt with its washer. level 1 is only a short round head.
    const bolt=(p,n,r=.0050)=>near?screws.push(hexHead(seat(p,n),r)):screws.push(line([p,S.add(p,S.mul(n,r*1.1))],r*1.1,6));
    for(const k of [-1,1]) {
      supports.push(stand.map(([x,y,z])=>[k*xs+x,y,z]));
      // Bent plate under the wing.
      const strap=S.rounded([[336,372,8],[580,352,8],[584,446,12],[480,458,20],[384,452,10],[372,410,20]].map(([u,v,r])=>[...side([u,v]),r/1977]),pick(3,2,1));
      links.push(plate(strap,.005,{bevel:pick(.0009,0,0),place:([z,y,d])=>[k*(xs+thick/2+.0005+d),y,z]}).facing(p=>[p[0]-k*(xs+.006),0,0]));
      for(const p of [[405,410],[570,405]]) { const [z,y]=side(p); if(!far) { bolt([k*(xs+thick/2+.0055),y,z],[k,0,0]); bolt([k*(xs-thick/2),y,z],[-k,0,0]); } }
      // Angles tie the head of the stand to the wing: one leg on the stand, one along the lower side of the main plane.
      for(const e of [-1,1]) {
        const x0=k*xs+e*(e===k?thick/2+.0062:thick/2+.0004), leg=pick(range(7,i=>1.752+.0166*i),[1.752,1.802,1.8516],[1.752,1.8516]), t=.0030;
        saddles.push(loft(leg.map(z=>{ const y=below(z)-.0004, foot=side([0,z>1.80?392:398])[1]; return [[0,foot],[e*t,foot],[e*t,y-t],[e*.026,y-t],[e*.026,y],[0,y]].map(([a,b])=>[x0+a,b,z]); })));
        if(near) for(const z of [1.770,1.834]) bolt([x0+e*.0165,below(z)-.0034,z],S.unit([0,-1,.10]),.0036);
      }
      for(const z of [1.688,1.862]) {
        // A rubber pad on the paint, a plate on it, and two small angles that hold the foot, one on either side.
        pads.push(slab(k*xs,z,.080,.040,.0020,.0002)); feet.push(slab(k*xs,z,.074,.034,.0036,.0020));
        for(const e of [-1,1]) {
          const x0=k*xs+e*(thick/2+.0006), l=.026, prof=(z_)=>{ const y=lid(x0+e*.010,z_)+.0056; return [[0,y-.0010],[0,y+.0280],[e*.0026,y+.0280],[e*.0030,y+.0040],[e*.0044,y+.0026],[e*.0210,y+.0026+lid(x0+e*.021,z_)-lid(x0+e*.010,z_)],[e*.0210,y-.0010+lid(x0+e*.021,z_)-lid(x0+e*.010,z_)]].map(([a,b])=>[x0+a,b,z_]); };
          angles.push(loft([z-l/2,z+l/2].map(prof)));
          if(!far) { const x1=x0+e*.0135; bolt([x1,lid(x1,z)+.0082,z],upOn(x1,z),.0044); bolt([x1+e*.0155,lid(x1+e*.0155,z)+.0056,z+(e>0?.008:-.008)],upOn(x1+e*.0155,z),.0032); bolt([x0+e*.0027,lid(x0,z)+.0250,z],[e,0,0],.0040); }
        }
      }
      if(!far) for(const [z,y] of [[1.744,1.220],[1.850,1.283],[1.914,1.285],[1.856,1.228]]) { bolt([k*(span+.0055),y,z],[k,0,0],.0046); }
    }
    add('WING_BRACKETS',supports,'alloy',null,{crease:30});
    add('WING_PADS',pads,'rubber'); add('WING_SHOES',feet,'steel');
    add('WING_ANGLES',[...angles,...saddles],'alu',null,{crease:30});
    add('WING_DETAILS',links,'alloy');
    if(!far) {
      add('WING_BOLTS',screws,'chrome');
      const [z0,z1,y0,y1]=[1.862,1.984,1.219,1.280];
      const mark=k=>sheet([[[k*(span+.0077),y0,z0],[k*(span+.0077),y1,z0]],[[k*(span+.0077),y0,z1],[k*(span+.0077),y1,z1]]],{out:[k,0,0]});
      add('WING_MARK',[-1,1].map(mark),'paint',p=>{ const t=(p[2]-z0)/(z1-z0); return decal('apr',lerp(.172,.838,p[0]>0?t:1-t),(y1-p[1])/(y1-y0)); });
      // Five small arms hold the flap over the gap. Each is a thin plate that grips both planes.
      const upper=z=>along(flapFoil.slice(0,(flapFoil.length+1)/2).reverse(),z)[1];
      const arm=S.rounded([[1.846,above(1.846)-.004,.002],[1.846,above(1.846)+.010,.005],[1.872,1.2790,.010],[1.914,upper(1.914)+.0050,.005],[1.926,upper(1.926)+.0008,.002],[1.926,upper(1.926)-.006,.001],[1.878,1.2590,.002],[1.876,above(1.876)-.003,.001]],pick(3,1));
      const arms=[-.640,-.215,.215,.640];
      add('FLAP_ARMS',arms.map(x=>cutPlate(arm,near?[circle(.0042,8).map(([a,b])=>[1.8685+a,1.2655+b])]:[],.0050,{bevel:.0008,step:.03,place:([z,y,d])=>[x+d,y,z]})),'alloy',null,{crease:30});
      // Inside the end plates an angle carries each end of the main plane.
      add('END_ANGLES',pair(loft(pick(range(6,i=>1.732+.026*i),[1.732,1.797,1.862],[]).map(z=>{ const y=below(z)-.0004; return [[-.0002,y-.0180],[-.0002,y],[-.0240,y],[-.0240,y-.0028],[-.0030,y-.0028],[-.0030,y-.0180]].map(([a,b])=>[span+a,b,z]); }))),'alu',null,{crease:30});
    }
    if(!near) return;
    // Rubber edge along the rear of the end plates, the rivets of the inner angles, and flush screws in the main plane over the stands.
    const heads=new Shape();
    for(const k of [-1,1]) {
      for(const z of [1.752,1.797,1.842]) { heads.add(spin([[-.0002,.0034],[.0014,.0028],[.0022,.0001]],8,seat([k*(span-.0032),below(z)-.0120,z],[-k,0,0]))); heads.add(spin([[-.0002,.0034],[.0014,.0028],[.0022,.0001]],8,seat([k*(span-.0140),below(z)-.0032,z],S.unit([0,-1,.1])))); }
      for(const x of [-.0190,.0190]) for(const z of [1.770,1.834]) heads.add(spin([[-.0002,.0052],[.0006,.0048],[.0006,.0026],[-.0002,.0022],[-.0002,.0001]],10,seat([k*xs+x,above(z)+.0002,z],S.unit([0,1,-.18]))));
    }
    add('WING_RIVETS',heads,'steel');
    // The weld where the caps close both ends of the main plane.
    const capAt=k=>mainFoil.filter((_,i)=>i%2===0).map(([z,y])=>[k*(span-.0012),y,z]);
    add('WING_CAPS',[-1,1].map(k=>S.tube(capAt(k),.0016,{seg:4,closed:true})),'steel');
  }

  return { wing, tailEnd };
};
