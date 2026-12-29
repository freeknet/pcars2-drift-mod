// Rear end of the Supra: tail with its lamps, bumper, exhaust and the tall wing.
// The tail is one skin like the front bumper. s runs in metres along the plan line from the
// middle round the corner to the side, v is the height up to the belt and goes on over the
// hatch to the edge of the body.
'use strict';
const S = require('../../delorean/textures/shapes');
const { Shape, curve, range, sheet, mix, lerp, smooth, clamp, loft, plate, roundRect, circle } = S;
const { place: spotOn } = require('../../delorean/textures/sheet');
const { sideUV, decal } = require('../paint');
const { skin, pierce, shaded, mirrored, artwork, coat, away, finer } = require('./front');

// Looks up a list of rows by its first number.
const along = (rows, u) => {
  const k=rows.findIndex(r=>r[0]>=u), i=k<0?rows.length-1:Math.max(1,k), a=rows[i-1], b=rows[i];
  return mix(a,b,clamp((u-a[0])/(b[0]-a[0]),0,1));
};
const measured = points => { let l=0; return points.map((p,i)=>[i?l+=Math.hypot(...p.map((v,k)=>v-points[i-1][k])):0,...p]); };

module.exports = shape => {
  const { tail, rear, add, pair, line, ring, at, flank, shoulder, hood } = shape;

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
    const gap=seen(0,.80)[1], inner=seen(.226,.80)[0];
    add('BOOT_GAP',line(range(pick(17,9,5),(i,n)=>on(lerp(-inner,inner,i/(n-1)),gap,-.0008)),.0040,pick(6,4,3)),'dark');
    const seam=curve([[.785,1.984],[.772,1.955],[.735,1.928],[.66,1.918],[.50,1.917],[.40,1.920],[.335,1.932]],pick(5,3,2));
    add('REAR_SEAM',pair(line(seam.map(([y,z])=>[flank(z,y)+.0003,y,z]),.0018,pick(5,4,3))),'rubber');

    lamps(detail,pick);
    plateAndMarks(detail,pick);
    lowerCorners(detail,pick);
    exhaust(detail,pick);
  }

  // ---- lamp units ------------------------------------------------------------------------------------------
  function lamps(detail,pick) {
    const near=detail==='near';
    const path=S.ccw(lampPath.filter((p,i)=>near||i%2===0));
    const lay=(p,d)=>p.map(([s,v])=>on(s,v,d));
    const heart=[0,1].map(k=>path.reduce((a,p)=>a+p[k],0)/path.length);
    const fill=(p,d,n)=>loft(range(n,i=>lay(p.map(q=>mix(q,[lerp(heart[0],q[0],.8),heart[1]],i/(n-1)*.999)),d)),{caps:false}).facing([.2,.3,1]);
    const rubber=S.inset(path,.0065), cover=S.inset(path,.006);
    add('TAIL_BEZELS',pair(loft([lay(path,-.0075),lay(S.inset(path,.0008),-.0005),lay(S.inset(path,.003),.0012),lay(S.inset(path,.0058),.0002),lay(rubber,-.004)],{caps:false}).facing([.2,.3,1])),'gasket');
    add('TAIL_COVER',pair(fill(cover,-.0012,pick(5,3,2))),'glass');
    // The housing lies deep enough to show that the lamps stand in it.
    const wall=loft([lay(rubber,-.003),lay(rubber,-.020)],{caps:false}).flip();
    const ground=fill(rubber,-.020,pick(6,4,2));
    add('TAIL_PODS',pair(new Shape().add(wall.facing(p=>[.49-p[0],.79-p[1],.3]),ground)),'black');
    const lights=[[.309,.789,.0465,'lens','reverse','plateLight'],[.432,.794,.049,'red','tail','markerRear'],[.557,.795,.049,'red','tail','markerRear'],[.678,.791,.0455,'amber','none','turnLens']];
    const seg=pick(36,18,12);
    for(const [i,[x,y,r,colour,lamp,picture]] of lights.entries()) {
      const [s,v]=seen(x,y), n=normal(s,v), c=on(s,v);
      // The lamps look a little more straight back than the skin.
      const axis=S.unit([n[0]*.8,n[1]*.75,n[2]]), u=S.unit(S.cross([0,1,0],axis)), w=S.cross(axis,u);
      const place=([d,a,b])=>c.map((q,k)=>q+axis[k]*d+u[k]*a+w[k]*b);
      const flat=p=>{ const q=S.sub(p,c); return [S.dot(q,u)/r,S.dot(q,w)/r]; };
      const spin=p=>S.lathe(p,seg,{place}).facing(axis);
      const uv=p=>{ const [a,b]=flat(p); return spotOn(picture,clamp(.5+a*.46,.02,.98),clamp(.5-b*.46,.02,.98)); };
      add('TAIL_RING_'+i,pair(spin([[-.026,r+.0035],[-.0125,r+.0032],[-.0105,r+.0018],[-.011,r],[-.0165,r-.0005]])),'gasket');
      const cap=(...q)=>q.map(k=>[-.0022-.0143*k*k,Math.max(.0001,r*k)]);
      const dome=cap(1,.93,.85,.74,.60), core=cap(.60,.45,.30,.15,0);
      // The outer red lamp has a ring in the glass, the inner part is the brake lamp.
      const step=i===2?[...cap(.60),[-.0105,r*.585],[-.0105,r*.555],...cap(.53,.40,.25,.12,0)]:core;
      add('TAIL_ELEMENT_'+i,pair(spin(dome)),colour,uv,{lamp,crease:180});
      add('TAIL_GLASS_'+i,pair(spin(step)),colour,uv,{lamp:lamp==='tail'?'brake':lamp,crease:i===2?40:180});
    }
    // Small screw in the inner corner of the housing.
    const [s,v]=seen(.236,.756), n=normal(s,v), hold=on(s,v,-.019), u=S.unit(S.cross([0,1,0],n)), w=S.cross(n,u);
    add('TAIL_SCREWS',pair(S.lathe([[0,.0085],[.004,.0085],[.0045,.007],[.0005,.006],[0,.0001]],pick(14,8,6),{place:([d,a,b])=>hold.map((q,k)=>q+n[k]*d+u[k]*a+w[k]*b)}).facing(n)),'iron');

    // Third brake lamp: a long slot in the hatch with a clear ribbed lens.
    const mid=seen(0,.915)[1], slotOf=(hw,hh,round)=>roundRect(2*hw,2*hh,round,pick(6,3,2));
    const at3=(d)=>([a,b])=>on(a,mid+b,d), frame=slotOf(.182,.0165,.0164), hole=slotOf(.174,.0095,.0094);
    // Only where the outline bends are there points, so the long sides get some more.
    const dense=p=>finer(p,pick(.02,.05,.1),true);
    const framed=[[frame,-.001],[frame,.0024],[slotOf(.1795,.014,.0139),.0036],[slotOf(.1755,.011,.0109),.0032],[hole,.0008]].map(([p,d])=>range(pick(88,44,24),k=>{ const q=dense(p); return at3(d)(q[Math.floor(k/pick(88,44,24)*q.length)]); }));
    add('BRAKE_FRAME',loft(framed,{caps:false}).facing([0,.6,.8]),'gasket');
    const strip=sheet(range(pick(33,17,9),(i,n)=>range(pick(5,3,2),(j,m)=>on(lerp(-.177,.177,i/(n-1)),mid+lerp(-.0112,.0112,j/(m-1)),.0012))),{out:[0,.6,.8]});
    add('BRAKE_STRIP',strip,'lens',p=>spotOn('plateLight',(((p[0]+.18)/.36*3)%1)*.94+.03,.35+.3*clamp((p[1]-.905)/.02,0,1)),{lamp:'brake'});
  }

  // ---- number plate, lettering, side markers, antenna ---------------------------------------------------------
  function plateAndMarks(detail,pick) {
    const c=on(0,.580), flat=([x,y,d])=>[x,c[1]+y,c[2]+d];
    add('PLATE_POCKET',plate(roundRect(.322,.160,.008,pick(4,2,1)),.0075,{bevel:.002,place:([x,y,d])=>flat([x,y,d+.001])}),'alloy');
    add('PLATE',plate(roundRect(.306,.146,.007,pick(4,2,1)),.003,{place:([x,y,d])=>flat([x,y,d+.0085])}),'paint',p=>decal('plate',.5-p[0]/.31,.5+(c[1]-p[1])/.149));
    if(detail!=='far') add('PLATE_BOLTS',[-.1,.1].flatMap(x=>[-.062,.062].map(y=>line([flat([x,y,.011]),flat([x,y,.0135])],.0042,8))),'chrome');
    const n=pick(19,9,5), at0=.446, h=.026, w=.316;
    const rows=range(n,i=>range(3,j=>on(sAt(Math.abs(lerp(-w,w,i/(n-1))))*Math.sign(lerp(-w,w,i/(n-1))),lerp(at0-h,at0+h,j/2),pick(.0022,.003,.005))));
    add('REAR_SCRIPT',sheet(rows,{out:[0,0,1]}),'paint',p=>decal('rear',.5-p[0]/(2*w),.5+(at0-p[1])/(2*h)));
    // Red lamps on the sides with two screws.
    const marker=([u,v,d])=>{ const z=1.840+u, y=.552+v; return [flank(z,y)+d,y,z]; };
    add('SIDE_REFLECTORS',pair(plate(roundRect(.126,.040,.0165,pick(5,3,2)),.010,{bevel:.005,steps:pick(3,2,1),place:([u,v,d])=>marker([-u,v,d])})),'red',null,{lamp:'tail'});
    if(detail!=='far') add('MARKER_SCREWS',pair(new Shape().add([-.047,.047].map(u=>line([marker([u,0,.009]),marker([u,0,.0112])],.0038,8)))),'chrome');
    // Short antenna on the right rear wing only.
    const foot=(()=>{ const z=1.84, x=.775; return [-x,shape.top(z,x),z]; })();
    const mast=(a,b,c)=>[foot[0]+a,foot[1]+b,foot[2]+c];
    add('ANTENNA',[S.lathe([[-.004,.017],[.004,.0165],[.012,.011],[.022,.0085]],pick(14,8,6),{place:([d,a,b])=>mast(a-d*.12,d-Math.abs(a)*.1,b*1.25)}).facing(p=>[p[0]-foot[0],.4,p[2]-foot[2]]),
      S.tube([mast(-.002,.016,0),mast(-.004,.045,.003),mast(-.006,.088,.007)],t=>lerp(.0066,.0042,t),{seg:pick(8,6,4)})],'black');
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
    add('REAR_SKIRTS',pair(new Shape().add(panel,wing)),'paint',sideUV,{crease:42});
    // Dark floor between the lower edge, the wheel and the blade.
    const floor=trim.map(([z,y])=>{ const x=lower(Math.min(z,1.92),y); return [[x-.014,y+.006,z],[x-.06,y+.010,z],[.50,y+.020,z]]; });
    const under=top.map(p=>[p.at(-1),S.add(p[0],[-.004,-.012,0])]), front=rail.filter(q=>q[3]<=.33&&q[2]<1.65&&q[3]>.18);
    add('CORNER_FLOOR',pair(new Shape().add(sheet(floor,{out:[0,-1,0]}),sheet(under,{out:[-.3,-1,0]}),
      sheet(front.map(q=>[[lower(q[2],q[3])-.040,q[3],q[2]+.006],[.47,q[3],q[2]+.006]]),{out:[0,0,-1]}))),'dark');
  }

  // ---- exhaust ------------------------------------------------------------------------------------------------------
  function exhaust(detail,pick) {
    const [x,y,z]=pipeAt, r=pipeR, seg=pick(40,18,12);
    // The mouth is cut on a slant: the outer side and the lower side are shorter.
    const tip=([d,a,b])=>[x+a,y+b,z+d+clamp(1+d/.16,0,1)*(.16*b-.26*a)];
    add('EXHAUST',[S.lathe([[-.262,.052],[-.258,r-.003],[-.250,r],[-.006,r],[-.001,r-.0015],[0,r-.0035],[-.002,r-.0055],[-.20,r-.0055]],seg,{place:tip}),
      S.tube(curve([[x-.02,y-.03,1.65],[x-.06,y-.02,1.58],[x-.17,y-.02,1.48],[x-.24,y-.04,1.32]],4),.036,{seg:pick(14,8,6)})],'polish');
    // Clamp and silencer behind it.
    const can=([d,a,b])=>[x-.012+a*1.12,y-.030+b*.92,1.625+d];
    add('SILENCER',[S.lathe([[-.300,.049],[-.255,.050],[-.253,.056],[-.262,.0575],[-.272,.056],[-.275,.050],[-.292,.0495]],seg,{place:tip}),
      S.lathe([[-.02,.040],[-.004,.066],[.006,.071],[.200,.071],[.216,.066],[.245,.050]],pick(28,14,9),{place:can})],'steel');
    add('EXHAUST_DARK',new Shape().add(S.lathe([[-.03,r-.006],[-.19,r-.007],[-.19,.0001]],seg,{place:tip}).facing(p=>[x-p[0],y-p[1],.5]),
      // Heat shield over the pipe, or the gap under the bumper would show the ground on the far side.
      sheet(range(pick(17,9,6),(i,n)=>{ const a=Math.PI*(-.06+1.12*i/(n-1)); return [on(sAt(x),.36)[2]-.030,1.95].map(q=>[x+.090*Math.cos(a),y+.090*Math.sin(a),q]); }),{out:p=>[x-p[0],y-p[1],0]})),'dark');
    add('TIP_LIP',S.tube(circle(r-.0028,seg).map(([a,b])=>tip([-.001,a,b])),.0028,{seg:pick(7,5,3),closed:true}),'chrome');
  }

  // ---- wing ------------------------------------------------------------------------------------------------------------
  function wing(detail) {
    const near=detail==='near', far=detail==='far', pick=(...v)=>v[near?0:far?2:1];
    const span=.885;
    // A wing section between leading and trailing edge, bent downwards like a real one.
    const foil=(a,b,thick,bend)=>{
      const n=pick(12,7,4), l=[b[0]-a[0],b[1]-a[1]], q=[-l[1],l[0]], len=Math.hypot(...l), e=q.map(c=>c/len);
      const half=t=>thick*(1.48*Math.sqrt(t)-.63*t-1.76*t*t+1.42*t**3-.51*t**4)*.98+.0008, sag=t=>-bend*4*t*(1-t);
      const p=(t,k)=>[0,1].map(i=>a[i]+l[i]*t+e[i]*(sag(t)+k*half(t)));
      const ts=range(n+1,i=>(1-Math.cos(Math.PI*i/n))/2);
      return [...ts.slice().reverse().map(t=>p(t,1)),...ts.slice(1).map(t=>p(t,-1))];
    };
    const bar=section=>loft([-span,span].map(x=>section.map(([z,y])=>[x,y,z])),{caps:[true,true]});
    add('WING_MAIN',bar(foil([1.683,1.207],[1.893,1.249],.024,.013)),'alloy');
    add('WING_FLAP',bar(foil([1.869,1.2585],[1.980,1.327],.013,.011)),'polish');
    const panel=S.rounded([[1.675,1.284,.014],[1.962,1.354,.030],[1.991,1.337,.03],[2.002,1.262,.05],[1.967,1.167,.022],[1.664,1.171,.018]],pick(6,3,2));
    add('WING_ENDS',pair(plate(panel,.005,{bevel:.0012,place:([z,y,d])=>[span+.0005+d,y,z]}).facing(p=>[p[0]-span-.003,0,0])),'glossBlack',null,{crease:25});
    // Stands: flat plates with three windows, drawn as they are seen from the side.
    const side=([u,v])=>[1.547+u/1977,1.368-v/1977];
    const outline=S.rounded([[372,372,8],[640,349,14],[575,752,24],[664,800,6],[662,842,2],[230,842,2],[360,470,20]].map(([u,v,r])=>[...side([u,v]),r/1977]),pick(4,2,1));
    const windows=[[[395,459,14],[592,446,12],[594,472,10],[390,543,20],[366,520,14]],[[342,585,18],[566,503,16],[585,520,12],[560,662,16],[340,628,18]],[[322,644,18],[552,686,16],[548,755,18],[284,755,18]]]
      .map(w=>finer(S.ccw(S.rounded(w.map(([u,v,r])=>[...side([u,v]),r/1977]),pick(4,2,1))),pick(.02,.03,.03),true));
    const stand=new Shape(), thick=.006, rim=finer(S.ccw(outline),pick(.02,.03,.03),true);
    const face=skin({rim,holes:windows.map(path=>({path})),lift:([z,y])=>[0,y,z],gap:.002});
    stand.add(face.map(([,y,z])=>[thick/2,y,z]).facing([1,0,0]),face.map(([,y,z])=>[-thick/2,y,z]).facing([-1,0,0]));
    const wallOf=(path,sign)=>loft([path.map(([z,y])=>[-thick/2,y,z]),path.map(([z,y])=>[thick/2,y,z])],{caps:false}).facing(p=>{
      let best=null,d=1e9; path.forEach((q,i)=>{ const o=path[(i+1)%path.length], m=mix(q,o,.5), e=Math.hypot(m[0]-p[2],m[1]-p[1]); if(e<d) { d=e; best=[o[1]-q[1],q[0]-o[0]]; } });
      return [0,best[1]*sign,best[0]*sign];
    });
    stand.add(wallOf(rim,1),...windows.map(w=>wallOf(w,-1)));
    const xs=.417, supports=[], feet=[], links=[], screws=[];
    const bolt=(a,b,r=.0055)=>screws.push(line([a,b],r,pick(14,6,4)));
    for(const k of [-1,1]) {
      supports.push(stand.map(([x,y,z])=>[k*xs+x,y,z]));
      // Bent plate under the wing.
      const strap=S.rounded([[336,372,8],[580,352,8],[584,446,12],[480,458,20],[384,452,10],[372,410,20]].map(([u,v,r])=>[...side([u,v]),r/1977]),pick(3,2,1));
      links.push(plate(strap,.005,{place:([z,y,d])=>[k*(xs+thick/2+.0005+d),y,z]}).facing(p=>[p[0]-k*(xs+.006),0,0]));
      for(const p of [[405,410],[570,405]]) { const [z,y]=side(p); bolt([k*(xs+.004),y,z],[k*(xs+.0125),y,z]); }
      for(const z of [1.688,1.862]) {
        // Two small angles hold each foot, one on either side.
        const y=hood(z,xs), slope=(hood(z+.02,xs)-hood(z-.02,xs))/.04;
        const lie=([a,b,d])=>[k*xs+a,y+b*slope+d,z+b];
        feet.push(plate(roundRect(.074,.034,.007,pick(3,2,1)),.0035,{place:([a,b,d])=>lie([a,b,d+.0004])}).facing(p=>[0,p[1]-(y+(p[2]-z)*slope+.002),0]));
        for(const e of [-1,1]) {
          feet.push(S.box(.003,.022,.026,{place:([a,b,c])=>[k*xs+e*(thick/2+.002)+a,y+.014+b+c*slope,z+c]}));
          bolt(lie([e*.024,0,.003]),lie([e*.024,0,.0085]),.005);
        }
        bolt([k*xs-.0085,y+.017,z],[k*xs+.0085,y+.017,z],.0048);
      }
      for(const [z,y] of [[1.744,1.220],[1.850,1.283],[1.914,1.285],[1.856,1.228]]) bolt([k*(span+.004),y,z],[k*(span+.0085),y,z]);
    }
    add('WING_BRACKETS',supports,'alloy');
    add('WING_SHOES',feet,'steel');
    add('WING_DETAILS',links,'alloy');
    if(!far) {
      add('WING_BOLTS',screws,'chrome');
      const [z0,z1,y0,y1]=[1.862,1.984,1.219,1.280];
      const mark=k=>sheet([[[k*(span+.0077),y0,z0],[k*(span+.0077),y1,z0]],[[k*(span+.0077),y0,z1],[k*(span+.0077),y1,z1]]],{out:[k,0,0]});
      add('WING_MARK',[-1,1].map(mark),'paint',p=>{ const t=(p[2]-z0)/(z1-z0); return decal('apr',lerp(.172,.838,p[0]>0?t:1-t),(y1-p[1])/(y1-y0)); });
    }
  }

  return { wing, tailEnd };
};
