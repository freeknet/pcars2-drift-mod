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
  const belt = .65, low = .325;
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

  // Recess for the number plate, with a shelf at the lower edge.
  const recess = (s,v) => .034*smooth(.392,.345,s)*smooth(.690,.676,v)*smooth(.494,.516,v);
  const base = (s,v) => {
    const [x,z]=planAt(s), back=clamp((z-tail)/(rear-tail),0,1);
    if (v<=belt) {
      const under=clamp((.43-v)/.105,0,1), w=flank(tail,v)-wide;
      return [x+w*smooth(.3,1,s/sEnd)-.012*under**2*smooth(.5,.9,s/sEnd)*back,v,z-(.030*under**2+recess(s,v))*Math.min(1,back*1.6)];
    }
    const t=(v-belt)/reachUp(s), [,pz,py]=along(side,t*sideEnd);
    const a=(rear-pz)/(rear-tail), b=(py-belt)/(hood(tail,0)-belt), [ex,ey,ez]=edgeAt(s);
    const y=lerp(belt,ey,b), end=smooth(.72,1,s/sEnd)*(1-t**6);
    const xx=lerp(x,ex,a), yy=lerp(belt,edgeAt(sEnd)[1],b);
    return [xx+end*(flank(tail,yy)-lerp(wide,edgeAt(sEnd)[0],a)),y,lerp(z,ez,a)-recess(s,v)*Math.min(1,back*1.6)];
  };
  const normal = (s,v) => {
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
  const lampPath = finer(S.rounded([[.203,.752,.022],[.212,.798,.03],[.262,.838,.04],[.47,.863,.12],[.66,.872,.05],[.716,.858,.03],[.733,.824,.03],[.700,.785,.045],[.45,.761,.12],[.30,.750,.06]],5),.024,true)
    .map(([x,y])=>seen(x,y));
  const pipeAt = [.615,.292,rear+.025], pipeR = .067;
  // The bumper makes room over the exhaust.
  const arch = s => {
    const d=s-sAt(pipeAt[0]), R=pipeR+.021, a=Math.sqrt(Math.max(0,R*R-d*d))-(low-pipeAt[1])-Math.max(0,Math.abs(d)-R);
    return .5*(a+Math.hypot(a,.014))-.0006;
  };

  // The side ends higher behind the wheel. shell.js cuts it there, see front.js.
  const trim = curve([[1.606,.164],[1.66,.185],[1.715,.205],[1.80,.238],[1.90,.268],[tail,.300]],3);
  const cutFront = shape.cut, below = [[trim[0][0],.05],...trim,[tail+.02,.300],[tail+.02,.05]];
  shape.cut = piece => pierce(cutFront(piece),[1,-1].map(k=>({path:below,flat:p=>[p[2],p[1]],near:p=>p[0]*k>.5&&p[2]>1.4})));

  function tailEnd(detail) {
    const near=detail==='near', far=detail==='far', level=near?0:far?2:1;
    const pick=(...v)=>v[level], across=(a,b,n)=>range(n,i=>lerp(a,b,i/n));
    const cols=[...across(0,.30,pick(9,5,3)),...across(.30,.42,pick(8,3,2)),...across(.42,sEnd,pick(24,12,7))];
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
      const rows=pick([.02,.05,.09,.14,.20,.27,.36,.46],[.05,.15,.3,.46],[.1,.35]);
      const upper=pick([.495,.503,.511,.518,.54,.57,.60,.63,.655,.674,.681,.688,.695,.715,.735,.755,.775,.795,.815,.84,.865,.89,.915,.94,.965,.985,1.005,1.02],[.496,.516,.55,.60,.65,.676,.69,.72,.75,.78,.81,.85,.89,.93,.97,1.0],[.496,.516,.60,.676,.69,.74,.79,.85,.92,.98]);
      const bottom=[...cols,...(notch?across(sAt(pipeAt[0])-.12,sAt(pipeAt[0])+.12,pick(16,8,6)):[]),sEnd].sort((a,b)=>a-b).filter((s,i,l)=>!i||s-l[i-1]>.006);
      const rowsAt=s=>[...rows.map(t=>lerp(foot(s),.49,t/.46*.96)),...upper.map(v=>v<=belt?v:belt+(v-belt)/sideEnd*reachUp(s)).filter(v=>v<top(s)-.006)];
      const wall=across(low,top(sEnd),pick(18,9,5)).slice(1).map(v=>[sEnd,v]);
      const rim=[...bottom.map(s=>[s,foot(s)]),...wall,[sEnd,top(sEnd)],...cols.slice().reverse().map(s=>[s,top(s)]),
        ...rowsAt(0).reverse().map(v=>[0,v])];
      const spots=cols.slice(1).flatMap(s=>rowsAt(s).map(v=>[s,v]));
      const cut=skin({rim,holes:[{path:lamp,rings}],spots,lift:lit,gap:pick(.004,.008,.014)}).facing(p=>[p[0]*.5,.3,1]);
      const hem=[
        sheet(bottom.map(s=>{ const p=on(s,foot(s)), q=on(s,foot(s),-.05); return [p,[lerp(p[0],q[0],.1),p[1]-.004,lerp(p[2],q[2],.1)],[lerp(p[0],q[0],.3),p[1]-.005,lerp(p[2],q[2],.3)],[q[0],p[1]-.003,q[2]],[q[0],.40,q[2]-.01]]; }),{out:[0,-1,-.1]}),
        sheet([...wall.map(p=>p[1]),low].sort((a,b)=>a-b).map(v=>{ const p=on(sEnd,v); return [p,[p[0]-.003,p[1],p[2]-.012]]; }),{out:[1,0,0]}),
        sheet([...cols,sEnd].map(s=>{ const p=on(s,top(s)); return [p,[p[0]-.002*s/sEnd,p[1]-.003,p[2]-.014]]; }),{out:[0,1,0]})];
      return { cut, hem:new Shape().add(hem) };
    };
    const left=make(true), right=make(false);
    const hems=S.part('hem','paint',coat([left.hem,right.hem.map(S.mirror)],.56),{crease:50});
    add('TAIL',new Shape(),'paint',null,shaded(new Shape().add(left.cut,mirrored(right.cut)),artwork(.56),hems));
    // Black floor above the exhaust, so that nobody looks into the car from below.
    const lid=[...cols.map(s=>on(s,.40,-.05)),[.60,.40,1.94],[.56,.40,1.63],[0,.40,1.63]].map(p=>[p[0],.398,p[2]-.008]);
    const tray=new Shape();
    for(const [a,b,c] of S.triangles(lid.map(p=>[p[0],p[2]]))) tray.tri(lid[a],lid[b],lid[c]);
    add('REAR_TRAY',pair(tray.facing([0,-1,0])),'dark');

    // ---- gaps -------------------------------------------------------------------------------------------
    const gap=seen(0,.80)[1], inner=seen(.207,.80)[0];
    add('BOOT_GAP',line(range(pick(17,9,5),(i,n)=>on(lerp(-inner,inner,i/(n-1)),gap,.0002)),.0026,pick(6,4,3)),'rubber');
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
    add('TAIL_PODS',pair(new Shape().add(wall.facing(p=>[.45-p[0],.81-p[1],.3]),ground)),'black');
    const lights=[[.296,.796,.047,'lens','reverse','plateLight'],[.415,.806,.0495,'red','tail','markerRear'],[.535,.817,.0495,'red','tail','markerRear'],[.650,.826,.0435,'amber','none','turnLens']];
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
    const [s,v]=seen(.233,.767), n=normal(s,v), hold=on(s,v,-.019), u=S.unit(S.cross([0,1,0],n)), w=S.cross(n,u);
    add('TAIL_SCREWS',pair(S.lathe([[0,.0085],[.004,.0085],[.0045,.007],[.0005,.006],[0,.0001]],pick(14,8,6),{place:([d,a,b])=>hold.map((q,k)=>q+n[k]*d+u[k]*a+w[k]*b)}).facing(n)),'iron');

    // Third brake lamp: a long slot in the hatch with a clear ribbed lens.
    const mid=seen(0,.915)[1], slotOf=(hw,hh,round)=>roundRect(2*hw,2*hh,round,pick(6,3,2));
    const at3=(d)=>([a,b])=>on(a,mid+b,d), frame=slotOf(.192,.0165,.0164), hole=slotOf(.184,.0095,.0094);
    // Only where the outline bends are there points, so the long sides get some more.
    const dense=p=>finer(p,pick(.02,.05,.1),true);
    const framed=[[frame,-.001],[frame,.0024],[slotOf(.1895,.014,.0139),.0036],[slotOf(.1855,.011,.0109),.0032],[hole,.0008]].map(([p,d])=>range(pick(88,44,24),k=>{ const q=dense(p); return at3(d)(q[Math.floor(k/pick(88,44,24)*q.length)]); }));
    add('BRAKE_FRAME',loft(framed,{caps:false}).facing([0,.6,.8]),'gasket');
    const strip=sheet(range(pick(33,17,9),(i,n)=>range(pick(5,3,2),(j,m)=>on(lerp(-.187,.187,i/(n-1)),mid+lerp(-.0112,.0112,j/(m-1)),.0012))),{out:[0,.6,.8]});
    add('BRAKE_STRIP',strip,'lens',p=>spotOn('plateLight',(((p[0]+.19)/.38*3)%1)*.94+.03,.35+.3*clamp((p[1]-.905)/.02,0,1)),{lamp:'brake'});
  }

  // ---- number plate, lettering, side markers, antenna ---------------------------------------------------------
  function plateAndMarks(detail,pick) {
    const c=on(0,.592), flat=([x,y,d])=>[x,c[1]+y,c[2]+d];
    add('PLATE_POCKET',plate(roundRect(.322,.160,.008,pick(4,2,1)),.0075,{bevel:.002,place:([x,y,d])=>flat([x,y,d+.001])}),'alloy');
    add('PLATE',plate(roundRect(.306,.146,.007,pick(4,2,1)),.003,{place:([x,y,d])=>flat([x,y,d+.0085])}),'paint',p=>decal('plate',.5-p[0]/.31,.5+(c[1]-p[1])/.149));
    if(detail!=='far') add('PLATE_BOLTS',[-.1,.1].flatMap(x=>[-.062,.062].map(y=>line([flat([x,y,.011]),flat([x,y,.0135])],.0042,8))),'chrome');
    const n=pick(19,9,5), at0=.452, h=.021, w=.166;
    const rows=range(n,i=>range(3,j=>on(sAt(Math.abs(lerp(-w,w,i/(n-1))))*Math.sign(lerp(-w,w,i/(n-1))),lerp(at0-h,at0+h,j/2),pick(.0022,.003,.005))));
    add('REAR_SCRIPT',sheet(rows,{out:[0,0,1]}),'paint',p=>decal('rear',.5-p[0]/(2*w),.5+(at0-p[1])/(2*h)));
    // Red lamps on the sides with two screws.
    const marker=([u,v,d])=>{ const z=1.840+u, y=.552+v; return [flank(z,y)+d,y,z]; };
    add('SIDE_REFLECTORS',pair(plate(roundRect(.120,.040,.0165,pick(5,3,2)),.010,{bevel:.005,steps:pick(3,2,1),place:([u,v,d])=>marker([-u,v,d])})),'red',null,{lamp:'tail'});
    if(detail!=='far') add('MARKER_SCREWS',pair(new Shape().add([-.047,.047].map(u=>line([marker([u,0,.009]),marker([u,0,.0112])],.0038,8)))),'chrome');
    // Short antenna on the right rear wing only.
    const foot=(()=>{ const z=1.80, x=.775; return [-x,shape.top(z,x),z]; })();
    const mast=(a,b,c)=>[foot[0]+a,foot[1]+b,foot[2]+c];
    add('ANTENNA',[S.lathe([[-.004,.017],[.004,.0165],[.012,.011],[.022,.0085]],pick(14,8,6),{place:([d,a,b])=>mast(a-d*.12,d-Math.abs(a)*.1,b*1.25)}).facing(p=>[p[0]-foot[0],.4,p[2]-foot[2]]),
      S.tube([mast(-.002,.016,0),mast(-.004,.05,.003),mast(-.007,.100,.008)],t=>lerp(.0066,.0042,t),{seg:pick(8,6,4)})],'black');
  }

  // ---- corners behind the wheels ---------------------------------------------------------------------------------
  function lowerCorners(detail,pick) {
    // A flat fin that leaves the body behind the wheel, grows outwards and ends in a slanted cut.
    const n=pick(22,11,6);
    const alongside=t=>{
      const z=lerp(1.79,2.085,t);
      if(z<tail) return { p:y=>[flank(z,y),y,z], out:S.unit([1,0,-.35]) };
      let a=sBow, b=sEnd;
      for(let i=0;i<24;i++) { const m=(a+b)/2; if(base(m,.33)[2]>z) a=m; else b=m; }
      const s=(a+b)/2, nrm=normal(s,.36), e=S.unit([nrm[0],0,nrm[2]]);
      return { p:y=>{ const b=base(s,Math.max(low,y)); return [b[0],y,b[2]]; }, out:e };
    };
    const fin=range(n,(i)=>{
      const t=i/(n-1), {p,out}=alongside(t), w=lerp(.004,.058,smooth(0,.42,t)), h=lerp(.245,.347,smooth(-.1,.68,t)), drop=lerp(.236,.224,t);
      const put=(y,d)=>p(y).map((c,k)=>c+out[k]*d);
      return [put(h+.004,-.012),put(h,.001),mix(put(h,.001),put(drop+.012,w),.55),put(drop+.010,w),put(drop+.002,w+.001),put(drop-.002,w-.005),put(drop+.004,w*.45),put(h-.030,-.012)];
    });
    // Dark floor between the lower edge of the side and the wheel.
    add('CORNER_FLOOR',pair(sheet(trim.map(([z,y])=>[[flank(z,y)-.002,y+.003,z],[flank(z,y)-.05,y+.005,z],[.60,y+.012,z]]),{out:[0,-1,0]})),'dark');
    add('REAR_SKIRTS',pair(loft(fin,{caps:[true,true]})),'paint',sideUV);
  }

  // ---- exhaust ------------------------------------------------------------------------------------------------------
  function exhaust(detail,pick) {
    const [x,y,z]=pipeAt, r=pipeR, seg=pick(40,18,12), tip=([d,a,b])=>[x+a,y+b,z+d];
    add('EXHAUST',[S.lathe([[-.34,.036],[-.325,.040],[-.262,r-.004],[-.252,r],[-.006,r],[-.001,r-.0015],[0,r-.0035],[-.002,r-.0055],[-.20,r-.0055]],seg,{place:tip}),
      S.tube(curve([[x,y,z-.335],[x-.02,y-.002,z-.40],[x-.10,y-.01,z-.50],[x-.17,y-.015,z-.62]],4),.036,{seg:pick(14,8,6)})],'polish');
    add('EXHAUST_DARK',S.lathe([[-.03,r-.006],[-.19,r-.007],[-.19,.0001]],seg,{place:tip}).facing(p=>[x-p[0],y-p[1],.5]),'dark');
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
    add('WING_FLAP',bar(foil([1.862,1.271],[1.972,1.318],.013,.008)),'polish');
    const panel=S.rounded([[1.686,1.284,.012],[1.952,1.352,.030],[1.985,1.335,.03],[1.997,1.262,.05],[1.964,1.167,.022],[1.674,1.171,.016]],pick(6,3,2));
    add('WING_ENDS',pair(plate(panel,.005,{bevel:.0012,place:([z,y,d])=>[span+.0005+d,y,z]}).facing(p=>[p[0]-span-.003,0,0])),'glossBlack');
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
    const bolt=(a,b,r=.0055)=>screws.push(line([a,b],r,pick(10,6,4)));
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
      const [z0,z1,y0,y1]=[1.861,1.985,1.214,1.280];
      const mark=k=>sheet([[[k*(span+.0077),y0,z0],[k*(span+.0077),y1,z0]],[[k*(span+.0077),y0,z1],[k*(span+.0077),y1,z1]]],{out:[k,0,0]});
      add('WING_MARK',[-1,1].map(mark),'paint',p=>decal('apr',p[0]>0?(p[2]-z0)/(z1-z0):(z1-p[2])/(z1-z0),(y1-p[1])/(y1-y0)));
    }
  }

  return { wing, tailEnd };
};
