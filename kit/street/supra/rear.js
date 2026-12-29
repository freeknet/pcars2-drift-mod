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
  let i=1, j=rows.length-1;
  while (i<j) { const m=(i+j)>>1; if (rows[m][0]>=u) j=m; else i=m+1; }
  const a=rows[i-1], b=rows[i];
  return mix(a,b,clamp((u-a[0])/(b[0]-a[0]||1),0,1));
};
const measured = points => { let l=0; return points.map((p,i)=>[i?l+=Math.hypot(...p.map((v,k)=>v-points[i-1][k])):0,...p]); };

module.exports = shape => {
  const { tail, rear, add, pair, line, ring, at, flank, shoulder, hood } = shape;

  // ---- shape of the tail ---------------------------------------------------------------------------
  // All numbers here are those of the real car. Our body may be wider and lower where the tail
  // starts: wider says how much, and up() takes a real height to its place on our car.
  const belt = .56, low = .335, back = rear+.047;
  const wide = flank(tail,belt), deck = hood(tail,0);
  const lampSide = .9*wide, wider = wide-.757, up = y => along([[belt,0],[.722,.40],[.781,.48],[.90,.60],[1.04,1],[2,1]],y)[1]*(deck-1.04)+y;
  const across = x => x+wider*smooth(.05,.70,x)*x/.757;
  // Plan line at the belt. It ends in the direction in which the side of the body comes in.
  const drift = (flank(tail,belt)-flank(tail-.05,belt))/.05;
  const plan = measured(curve([[-.15,back-.003],[0,back],[.15,back-.003],[.30,back-.013],[.41,back-.028],[.52,back-.057],[.61,back-.097],
    [.67,back-.137],[.71,back-.182],[.738,back-.232]].map(([x,z])=>[Math.sign(x)*across(Math.abs(x)),z]).concat([[wide,tail],[wide-drift*.05,tail-.05]]),32).slice(32,-32));
  const sEnd = plan.at(-1)[0], planAt = s => along(plan,s).slice(1);
  const sAt = x => { const i=clamp(plan.findIndex(p=>p[1]>=x),1,plan.length-1), a=plan[i-1], b=plan[i]; return lerp(a[0],b[0],(x-a[1])/(b[1]-a[1])); };
  // The edge of the body: over the hatch from the middle to the shoulder, down to the side.
  const edge = measured([...range(150,i=>{ const x=at(tail)[4]*i/150; return [x,hood(tail,x),tail]; }),...curve(shoulder(tail).slice().reverse(),20)]);
  const edgeEnd = edge.at(-1)[0], sBow = sAt(across(.56));
  const edgeAt = s => {
    const u=Math.max(0,s-sBow), room=sEnd-sBow, start=.96*sBow;
    return along(edge,Math.min(s,sBow)*.96+.96*u-(start+.96*room-edgeEnd)*(u/room)**2).slice(1);
  };
  // Side view of the middle: face of the bumper, its flat top, step at the hatch, lip.
  const side = measured(curve([[0,.52],[.0002,belt],[.0012,.60],[.0030,.64],[.0056,.68],[.0095,.710],[.0175,.732],[.034,.751],[.062,.765],[.087,.776],[.101,.788],[.106,.805],
    [.112,.842],[.128,.905],[.158,.982],[.176,1.010],[.205,1.027],[.240,1.036],[back-tail,1.04]].map(([d,y])=>[back-d,up(y)]),24).slice(24));
  const sideEnd = side.at(-1)[0];
  const levels = side.map(p=>[p[2],p[0]]), levelOf = y => along(levels,y)[1], levelV = y => y<belt ? y : belt+levelOf(y);
  const reachUp = s => { const [,y]=edgeAt(s); return sideEnd*lerp(1,(y-belt)/(deck-belt),.7); };
  const topOf = new Map();
  const top = s => { if(!topOf.has(s)) topOf.set(s,belt+reachUp(s)); return topOf.get(s); };
  // The edge of the body falls towards the side. The bumper below it stays level.
  const fall = y => { const q=clamp((y-up(.76))/(deck-up(.76)),0,1), h=.25; return q<h ? q*q/(h*(2-h)) : (2*q-h)/(2-h); };
  // Beside the lamp it goes over into the even roll of the body.
  const heightAt = (s,y,ey) => y-(deck-ey)*lerp(fall(y),clamp((y-belt)/(deck-belt),0,1),smooth(lampSide,sEnd,s));

  const outward = s => { const a=planAt(Math.max(0,s-.008)), b=planAt(Math.min(sEnd,s+.008)), l=Math.hypot(b[0]-a[0],b[1]-a[1]); return s<1e-6?[0,1]:[(a[1]-b[1])/l,(b[0]-a[0])/l]; };
  // Recess for the number plate: a level floor, soft ends, the bumper hangs over it a little.
  const recess = (s,v) => {
    const y=v<belt?v:along(side,(v-belt)/reachUp(s)*sideEnd)[2];
    return (.052-.27*s*s)*smooth(.362,.272,s)*smooth(.528,.548,y)*smooth(up(.728),up(.707),y);
  };
  // How far the bumper stands out below the belt: crease, then the lip turns in.
  const lip = curve([[.30,-.085],[.335,-.052],[.36,-.026],[.382,-.007],[.396,.0015],[.408,.004],[.422,.0015],[.45,-.0020],[.49,-.0004],[.525,0],[belt,-.0002],[.60,-.0012]],24);
  const base = (s,v) => {
    const [x,z]=planAt(s), far=clamp((z-tail)/(back-tail),0,1), [ox,oz]=outward(s);
    if (v<=belt) {
      const w=flank(tail,v)-wide, d=(along(lip,v)[1]-recess(s,v))*smooth(0,.55,far);
      return [x+w*smooth(.3,1,s/sEnd)+ox*d,v,z+oz*d];
    }
    const t=(v-belt)/reachUp(s), [,pz,py]=along(side,t*sideEnd), [ex,ey,ez]=edgeAt(s), y=heightAt(s,py,ey);
    // Towards the corner the lamps stand a little deeper behind the bumper.
    const q=(back-pz)/(back-tail), a=q+.34*q*(1-q)*smooth(.2,.6,s)*smooth(sEnd,sEnd-.1,s);
    const d=recess(s,v)*smooth(0,.55,far), end=smooth(.72,1,s/sEnd);
    const last=heightAt(sEnd,py,edgeAt(sEnd)[1]);
    return [lerp(x,ex,a)+end*(flank(tail,last)-lerp(wide,edgeAt(sEnd)[0],a))-ox*d,y,lerp(z,ez,a)-oz*d];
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
    const h=.004, up=top(Math.abs(s)), a=S.sub(base(Math.min(sEnd,s+h),v),base(Math.max(0,s-h),v)), b=S.sub(base(s,Math.min(up,v+h)),base(s,Math.max(low-.03,v-h)));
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

  // The same for a place that is seen at z, y from the side, and at x, y from behind.
  const onSide = (z,y) => {
    let a=sAt(.5), b=sEnd;
    for(let i=0;i<24;i++) {
      const m=(a+b)/2; let lo=low, hi=top(m);
      for(let j=0;j<20;j++) { const v=(lo+hi)/2; if(base(m,v)[1]<y) lo=v; else hi=v; }
      const p=base(m,lo); if(p[2]>z) a=m; else b=m;
      if(i===23) return away([m,lo],lampPath)>-.004 ? on(m,lo,.0003) : null;
    }
  };
  const onTop = (x,y) => on(...seen(x,y),.0004);

  // ---- openings ------------------------------------------------------------------------------------
  // The lamps keep their size, only their distances grow a little on a wider body.
  const lampAt = (x,y) => [.42+(x-.42)*(1+.9*wider)+.53*wider,up(y)];
  const lampPath = finer(curve([[.176,.800],[.1755,.822],[.181,.850],[.194,.873],[.218,.889],[.262,.8975],[.34,.8995],[.44,.9000],[.54,.897],[.605,.8895],
    [.640,.872],[.660,.846],[.6645,.824],[.659,.803],[.640,.787],[.60,.7815],[.50,.7805],[.34,.7815],[.215,.784],[.193,.7865],[.181,.792]],4,true),.024,true)
    .map(([x,y])=>seen(...lampAt(x,y)));
  const pipeAt = [across(.572),.316,back-.044], pipeR = .064;
  // The bumper is cut out over the exhaust, steep on the inner side and long on the outer one.
  const notch = curve([[.40,0],[.468,0],[.480,.005],[.494,.024],[.512,.046],[.535,.058],[.560,.061],[.585,.057],[.615,.036],[.643,.012],[.660,.001],[.672,0],[.78,0]].map(([x,h])=>[sAt(Math.min(wide,across(x))),h]),4);
  const arch = s => s<notch[0][0]||s>notch.at(-1)[0] ? 0 : Math.max(0,along(notch,s)[1]);
  // The lower edge comes down a little to the side.
  const sill = s => low-.0215*smooth(sAt(across(.66)),sEnd,s);

  // The side ends higher behind the wheel. shell.js cuts it there, see front.js.
  // It dips once more in front of the blade. Behind that the blade covers the edge.
  const trim = [...curve([[1.593,.182],[1.652,.198],[1.717,.2145],[1.773,.2265],[1.815,.231],[1.850,.2285],[1.885,.224]],3),[1.892,.2735],[1.945,.287],[1.972,.297],[tail,.3135]];
  const cutFront = shape.cut, below = [[trim[0][0],.05],...trim,[tail+.02,.3135],[tail+.02,.05]];
  // The flat pan and the inner wall of the wheel house would hang below the bumper.
  const pan = [[1.59,-.7],[2.3,-.7],[2.3,.7],[1.59,.7]], wall = [[1.38,.05],[1.70,.05],[1.70,.235],[1.38,.235]];
  shape.cut = piece => pierce(cutFront(piece),[{path:pan,flat:p=>[p[2],p[0]],near:p=>p[1]<.1},
    {path:wall,flat:p=>[p[2],p[1]],near:p=>Math.abs(p[0])<.475&&Math.abs(p[0])>.44},
    ...[1,-1].map(k=>({path:below,flat:p=>[p[2],p[1]],near:p=>p[0]*k>.2&&p[2]>1.4}))]);

  // The artwork of the side ends on one column of the skin, under the outer lamp.
  const artS = sAt(across(.60)), artLine = range(40,i=>{ const p=base(artS,lerp(sill(artS),top(artS),i/39)); return [p[1],p[0]-1e-4]; });
  const artEnd = y => along(artLine,y)[1];

  function tailEnd(detail) {
    const near=detail==='near', far=detail==='far', level=near?0:far?2:1;
    const pick=(...v)=>v[level], across_=(a,b,n)=>range(n,i=>lerp(a,b,i/n));
    // Closer columns where the ends of the plate recess bend.
    const ramp=pick([.262,.274,.286,.297,.307,.317,.327,.337,.347,.357,.368],[.262,.285,.31,.335,.365],[.27,.36]);
    const cols=[...across_(0,.25,pick(8,5,3)),...ramp,...across_(.385,artS,pick(11,6,4)),...across_(artS,sEnd,pick(17,9,5))];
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
    const make=piped=>{
      const foot=s=>sill(s)+(piped?arch(s):0);
      const rows=pick([.355,.370,.382,.391,.399,.407,.416,.426,.44,.458,.48,.50,.515,.525,.530,.534,.538,.542,.546,.552],[.365,.392,.408,.43,.47,.51,.53,.542],[.39,.42,.52]);
      const upper=pick([.575,.60,.62,.64,.66,.68,.692,.700,.705,.709,.713,.717,.721,.725,.730,.736,.743,.750,.757,.764,.771,.778,.785,.792,.80,.812,.827,.842,.86,.88,.90,.92,.94,.96,.98,.996,1.007,1.016,1.024,1.030,1.035],
        [.60,.64,.68,.704,.716,.728,.742,.756,.768,.78,.795,.82,.85,.88,.91,.95,.985,1.008,1.022,1.033],[.63,.704,.722,.75,.775,.80,.85,.90,.96,1.01,1.03]).map(y=>levelOf(up(y))/sideEnd);
      const bottom=[...cols,...(piped?across_(sAt(across(.462)),sAt(across(.672)),pick(18,9,6)):[]),sEnd].sort((a,b)=>a-b).filter((s,i,l)=>!i||s-l[i-1]>.006);
      const rowsAt=s=>{ const f=foot(s); return [...rows.map(v=>f>low+.004?lerp(f,belt,(v-low)/(belt-low)):v).filter(v=>v>f+.008),belt,...upper.map(t=>belt+t*reachUp(s)).filter(v=>v<top(s)-.005)]; };
      const wall=across_(sill(sEnd),top(sEnd),pick(18,9,5)).slice(1).map(v=>[sEnd,v]);
      const rim=[...bottom.map(s=>[s,foot(s)]),...wall,[sEnd,top(sEnd)],...cols.slice().reverse().map(s=>[s,top(s)]),
        ...rowsAt(0).reverse().map(v=>[0,v])];
      const spots=cols.slice(1).flatMap(s=>rowsAt(s).map(v=>[s,v]));
      const cut=skin({rim,holes:[{path:lamp,rings}],spots,lift:lit,gap:pick(.004,.008,.014)}).facing(p=>[p[0]*.5,.3,1]);
      // A strip with the same light runs on under the body and hides the joint.
      const strip=(points,back)=>points.slice(1).forEach((p,i)=>{
        const [a,b]=[points[i],p].map(([s,v])=>[...on(s,v),...normal(s,v)]), [c,d]=[a,b].map(q=>[...back(q),...q.slice(3)]), t=new Shape();
        t.quad(a,b,d,c); cut.add(t.facing(a.slice(3)));
      });
      strip([[sEnd,sill(sEnd)],...wall,[sEnd,top(sEnd)]],q=>[q[0]-.0008,q[1],q[2]-.012]);
      strip([...cols,sEnd].map(s=>[s,top(s)]),q=>[q[0],q[1]-.0010,q[2]-.012]);
      const hem=[
        sheet(bottom.map(s=>{ const p=on(s,foot(s)), n=outward(s), q=[p[0]-.045*n[0],p[1],p[2]-.045*n[1]]; return [p,[lerp(p[0],q[0],.1),p[1]-.004,lerp(p[2],q[2],.1)],[lerp(p[0],q[0],.3),p[1]-.005,lerp(p[2],q[2],.3)],[q[0],p[1]-.003,q[2]],[q[0],.40,q[2]-.01]]; }),{out:[0,-1,-.1]})];
      return { cut, hem:new Shape().add(hem) };
    };
    const left=make(true), right=make(false);
    const hems=S.part('hem','paint',coat([left.hem,right.hem.map(S.mirror)],artEnd),{crease:50});
    add('TAIL',new Shape(),'paint',null,shaded(new Shape().add(left.cut,mirrored(right.cut)),artwork(artEnd),hems));
    // Black floor above the exhaust, so that nobody looks into the car from below.
    const lid=[...cols.map(s=>on(s,.40,-.05)),[wide-.035,.40,1.74],[.60,.40,1.70],[.56,.40,1.63],[0,.40,1.63]].map(p=>[p[0],.398,p[2]-.008]);
    const tray=new Shape();
    for(const [a,b,c] of S.triangles(lid.map(p=>[p[0],p[2]]))) tray.tri(lid[a],lid[b],lid[c]);
    const slope=sheet([[1.622,.398],[1.25,.36],[.95,.19]].map(([z,y])=>[[0,y,z],[.52,y,z]]),{out:[0,-1,0]});
    add('REAR_TRAY',pair(tray.facing([0,-1,0]).add(slope)),'dark');

    // ---- gaps -------------------------------------------------------------------------------------------
    const gap=seen(0,up(.842))[1], inner=seen(...lampAt(.184,.842))[0];
    add('BOOT_GAP',line(range(pick(17,9,5),(i,n)=>on(lerp(-inner,inner,i/(n-1)),gap,-.0008)),.0042,pick(6,4,3)),'dark');
    // The joint of the bumper climbs up the side and bends round to the lamp.
    const sideAt=(z,y)=>{
      if(y<=at(z)[2]) return [flank(z,y)+.0003,y,z];
      let a=.4, b=flank(z,y); for(let i=0;i<24;i++) { const m=(a+b)/2; if(shape.top(z,m)>y) a=m; else b=m; }
      return [a+.0003,y+.0002,z];
    };
    const joint=[...curve([[.314,1.9765],[.345,1.967],[.38,1.962],[.44,1.960],[.66,1.960],[.715,1.9605],[.764,1.9625],[.789,1.967],[.805,1.975],[.814,1.984]],pick(4,2,2)).map(([y,z])=>sideAt(z,up(y))),
      ...curve([[.815,tail+.001],[.823,1.998],[.828,2.010],[.831,2.023],[.833,2.036],[.833,2.052],[.833,2.066]],pick(3,2,2)).map(([y,z])=>onSide(z,up(y))).filter(p=>p)];
    // The hatch seam of shell.js ends at the edge of the body and goes on to the lamp.
    const from=range(400,i=>sEnd*i/400).find(u=>edgeAt(u)[0]>=.64), to=seen(...lampAt(.617,.8825));
    const hatch=range(pick(9,6,5),(i,n)=>{ const t=i/(n-1), u=lerp(from,to[0],t); return on(u,lerp(top(u),to[1],t),.0003); });
    add('REAR_SEAM',pair(new Shape().add(line(joint,pick(.0018,.0018,.0028),pick(5,4,3)),line(hatch,pick(.0024,.0024,.0032),pick(5,4,3)))),'rubber');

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
    add('TAIL_PODS',pair(new Shape().add(wall.facing(p=>[lampAt(.42,.84)[0]-p[0],up(.84)-p[1],.3]),ground)),'black');
    const small=(up(.90)-up(.781))/.119;
    const lights=[[.262,.837,.0480,'lens','reverse','plateLight'],[.368,.839,.0525,'red','tail','markerRear'],[.478,.839,.0530,'red','tail','markerRear'],[.587,.835,.0470,'amber','none','turnLens']]
      .map(([x,y,r,...rest])=>[...lampAt(x,y),r*small,...rest]);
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
    const [s,v]=seen(...lampAt(.205,.806)), n=normal(s,v), hold=on(s,v,-.019), u=S.unit(S.cross([0,1,0],n)), w=S.cross(n,u);
    add('TAIL_SCREWS',pair(S.lathe([[0,.0085],[.004,.0085],[.0045,.007],[.0005,.006],[0,.0001]],pick(14,8,6),{place:([d,a,b])=>hold.map((q,k)=>q+n[k]*d+u[k]*a+w[k]*b)}).facing(n)),'iron');

    // Third brake lamp: a long slot in the hatch with a clear ribbed lens.
    const mid=seen(0,up(.982))[1], slotOf=(hw,hh,round)=>roundRect(2*hw,2*hh,round,pick(6,3,2));
    const at3=(d)=>([a,b])=>on(a,mid+b,d), frame=slotOf(.156,.0175,.0174), hole=slotOf(.148,.0105,.0104);
    // Only where the outline bends are there points, so the long sides get some more.
    const dense=p=>finer(p,pick(.02,.05,.1),true);
    const framed=[[frame,-.001],[frame,.0024],[slotOf(.1535,.015,.0149),.0036],[slotOf(.1495,.012,.0119),.0032],[hole,.0008]].map(([p,d])=>range(pick(88,44,24),k=>{ const q=dense(p); return at3(d)(q[Math.floor(k/pick(88,44,24)*q.length)]); }));
    add('BRAKE_FRAME',loft(framed,{caps:false}).facing([0,.6,.8]),'gasket');
    const strip=sheet(range(pick(33,17,9),(i,n)=>range(pick(5,3,2),(j,m)=>on(lerp(-.151,.151,i/(n-1)),mid+lerp(-.0122,.0122,j/(m-1)),.0012))),{out:[0,.6,.8]});
    add('BRAKE_STRIP',strip,'lens',p=>spotOn('plateLight',(((p[0]+.16)/.32*3)%1)*.94+.03,.35+.3*clamp((p[1]-up(.97))/.022,0,1)),{lamp:'brake'});
  }

  // ---- number plate, lettering, side markers, antenna ---------------------------------------------------------
  function plateAndMarks(detail,pick) {
    const c=on(0,levelV(.612)), flat=([x,y,d])=>[x,c[1]+y,c[2]+d];
    add('PLATE_POCKET',plate(roundRect(.322,.160,.008,pick(4,2,1)),.0075,{bevel:.002,place:([x,y,d])=>flat([x,y,d+.001])}),'alloy');
    add('PLATE',plate(roundRect(.306,.146,.007,pick(4,2,1)),.003,{place:([x,y,d])=>flat([x,y,d+.0085])}),'paint',p=>decal('plate',.5-p[0]/.31,.5+(c[1]-p[1])/.149));
    if(detail!=='far') add('PLATE_BOLTS',[-.1,.1].flatMap(x=>[-.062,.062].map(y=>line([flat([x,y,.011]),flat([x,y,.0135])],.0042,8))),'chrome');
    // The sheet takes its light from the skin below it, so only the letters show.
    const n=pick(25,13,7), m=pick(9,5,3), at0=.460, h=.026, w=.316, cut=.165;
    const spot=(i,j)=>{ const x=lerp(-cut,cut,i/(n-1)), u=sAt(Math.abs(x)), v=lerp(at0-h,at0+h,j/(m-1)), q=normal(u,v); return [...on(x<0?-u:u,v,pick(.0022,.003,.005)),x<0?-q[0]:q[0],q[1],q[2]]; };
    const rows=range(n,i=>range(m,j=>spot(i,j))), script=new Shape();
    for(let i=1;i<n;i++) for(let j=1;j<m;j++) { script.tri(rows[i-1][j-1],rows[i][j-1],rows[i][j]); script.tri(rows[i-1][j-1],rows[i][j],rows[i-1][j]); }
    add('REAR_SCRIPT',new Shape(),'paint',null,shaded(script.facing([0,0,1]),three=>three.map(p=>decal('rear',.5-p[0]/(2*w),.5+(at0-p[1])/(2*h)))));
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
  const crest=[[1.50,.592],[1.592,.592],[1.631,.529],[1.673,.448],[1.709,.391],[1.739,.377],[1.811,.376],[1.97,.377]];
  // Half width of the real car behind the wheel, and how much wider our body is there.
  const real=[[1.54,.893],[1.60,.886],[1.70,.854],[1.77,.831],[1.90,.784],[tail,.757]], broad=z=>flank(Math.min(z,tail),belt)/along(real,z)[1];
  const footX=[[1.58,.889],[1.65,.876],[1.72,.857],[1.80,.824],[1.822,.814],[1.90,.774],[1.98,.733]];
  const footY=z=>along(trim,Math.max(z,trim[0][0]))[1];
  const lower=(z,y)=>{
    const [,c]=along(crest,z), t=clamp((c-y)/(c-footY(z)),0,1);
    return Math.max(beside_(z,y)-.05*smooth(1.94,1.965,z),lerp(beside_(z,c),along(footX,z)[1]*broad(z),t))+.0045;
  };
  // Pairs of points: on the crease and the joint, and opposite on the wheel opening and the lower edge.
  const round_=y=>hub[0]+opening[0]*Math.sqrt(1-((y-hub[1])/opening[1])**2);
  const pairs=[[1.541,.5925,round_(.588),.588],[1.572,.593,round_(.565),.565],[1.592,.587,round_(.535),.535],[1.608,.567,round_(.505),.505],[1.631,.529,round_(.465),.465],[1.673,.448,round_(.415),.415],[1.700,.402,round_(.37),.37],
    [1.722,.382,round_(.328),.328],[1.739,.377,1.640,.290],[1.752,.376,1.623,.240],[1.768,.376,1.594,.183],[1.785,.376,1.622,.190],[1.803,.376,1.652,.198],[1.828,.376,1.70,.2105],[1.852,.376,1.745,.2212],[1.874,.3765,1.79,.2290],[1.893,.3765,1.825,.2305],[1.909,.377,1.858,.2276],[1.921,.377,1.884,.2242],[1.926,.377,1.893,.2738],[1.940,.377,1.918,.2802],[1.955,.376,1.945,.287],[1.961,.371,1.958,.291],[1.967,.345,1.969,.294],[1.975,.312,1.978,.296]];
  const root=z=>along([[1.80,.2525],[1.8155,.2565],[1.90,.277],[1.945,.287],[1.98,.297]],z)[1];
  // The blade: its upper edge on the panel and under the bumper, its rim in the open.
  const blade=curve([[1.808,.2545,0, 1.8155,.2520,.8165],[1.835,.261,0, 1.852,.238,.8195],[1.865,.269,0, 1.887,.2235,.820],[1.905,.278,0, 1.935,.222,.808],
    [1.945,.287,0, 1.985,.223,.792],[1.980,.303,.735, 2.035,.225,.771],[2.030,.324,.699, 2.068,.227,.755],[2.062,.333,.674, 2.085,.232,.745],[2.085,.337,.657, 2.091,.244,.736]]
    .map(([z,y,x,Z,Y,X])=>[z,y,x?x*broad(z):lower(z,y)-.004,Z,Y,X*broad(Z)]),3)
    // Along the panel it grows out of the lower edge, so both meet in one clean crease.
    .map(([z,y,x,Z,Y,X])=>{
      const k=smooth(1.975,1.945,z), v=root(z), e=lower(z,v);
      return [z,lerp(y,v,k),lerp(x,e-.002,k),Z,Y,lerp(X,Math.max(X,e+.001),k)];
    });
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
      return [[0,0],[.0014,.0027],[.0042,.0047],[.045,.0055]].map(([i,o])=>[p[0]-i,p[1]+k*n[1]*o,p[2]+k*n[0]*o]);
    });
    const panel=new Shape().add(sheet(rows,{out:[1,0,0]}),sheet(turned,{out:p=>[0,.36-p[1],1.72-p[2]].map(c=>-c)}));
    const top=blade.filter((p,i,l)=>i%every===0||i===l.length-1).map(([z,y,x,Z,Y,X])=>{
      const I=[x,y,z], O=[X,Y,Z], e=S.sub(O,I), w=S.len(e), u=S.mul(e,1/w), n=S.unit(S.cross(u,[-.12,0,1])), N=n[0]<0?S.mul(n,-1):n;
      const put=(t,h)=>I.map((c,k)=>c+e[k]*t+N[k]*h);
      // The narrow front end has no room for the hollow.
      const h=-.0035*Math.min(1,w/.06), d=Math.min(1,w/.03);
      return [put(-.25*smooth(2.085,2.04,z),-.002),put(0,0),put(.3,h),put(.62,h),put(.88,h*.3),put(1-.004*d/w,0),put(1-.001*d/w,-.0015*d),put(1,-.0045*d),put(1-.001*d/w,-.0085*d),put(1-.004*d/w,-.010*d)];
    });
    const last=top.at(-1), wing=new Shape().add(sheet(top,{out:[1,.6,0]}));
    // The square end of the blade.
    const end=last.map(p=>[p[0]-.004,p[1]-.012,p[2]-.002]);
    wing.add(sheet([last.slice(0,7),last.slice(0,7).map((p,i)=>i>4?last[Math.min(9,13-i)]:end[i])],{out:[0,0,1]}));
    // The side rolls in below like the bumper, so that the lower edge runs on without a step.
    const hem=sheet(range(pick(9,5,3),(i,n)=>{
      const z=lerp(1.955,tail,i/(n-1)), y=footY(z), x=flank(z,y);
      return [[-.0006,.003],[-.0003,0],[-.005,-.004],[-.015,-.005],[-.05,-.003]].map(([a,b])=>[x+a,y+b,z]);
    }),{out:[.2,-1,0]});
    add('REAR_SKIRTS',pair(new Shape().add(panel,wing,hem)),'paint',sideUV,{crease:42});
    // Dark floor between the lower edge, the wheel and the blade.
    const floor=trim.map(([z,y])=>{ const x=z<1.97?lower(z,y):flank(z,y); return [[x-.014,y+.006,z],[x-.06,y+.010,z],[.50,y+.020,z]]; });
    const under=top.map(p=>[p.at(-1),S.add(p[0],[-.004,-.012,0])]), front=rail.filter(q=>q[3]<=.33&&q[2]<1.65&&q[3]>.18);
    add('CORNER_FLOOR',pair(new Shape().add(sheet(floor,{out:[0,-1,0]}),sheet(under,{out:[-.3,-1,0]}),
      sheet(front.map(q=>[[lower(q[2],q[3])-.040,q[3],q[2]+.006],[.47,q[3],q[2]+.006]]),{out:[0,0,-1]}))),'dark');
  }

  // ---- exhaust ------------------------------------------------------------------------------------------------------
  function exhaust(detail,pick) {
    const [x,y,z]=pipeAt, r=pipeR, seg=pick(40,18,12);
    // The mouth is cut on a slant: the outer side and the lower side are shorter.
    const tip=([d,a,b])=>[x+a,y+b,z+d+clamp(1+d/.16,0,1)*(.16*b-.26*a)];
    add('EXHAUST',[S.lathe([[-.262,.052],[-.258,r-.003],[-.250,r],[-.006,r],[-.001,r-.0015],[0,r-.0030],[-.002,r-.0045],[-.016,r-.0045]],seg,{place:tip}),
      S.tube(curve([[x-.02,y-.03,1.65],[x-.06,y-.02,1.58],[x-.17,y-.02,1.48],[x-.24,y-.04,1.32]],4),.036,{seg:pick(14,8,6)})],'polish');
    // Clamp and silencer behind it.
    const can=([d,a,b])=>[x-.012+a*1.12,y-.030+b*.92,1.625+d];
    add('SILENCER',[S.lathe([[-.300,.049],[-.255,.050],[-.253,.056],[-.262,.0575],[-.272,.056],[-.275,.050],[-.292,.0495]],seg,{place:tip}),
      S.lathe([[-.02,.040],[-.004,.066],[.006,.071],[.200,.071],[.216,.066],[.245,.050]],pick(28,14,9),{place:can})],'steel');
    add('EXHAUST_DARK',new Shape().add(S.lathe([[-.014,r-.0045],[-.020,r-.0055],[-.19,r-.007],[-.19,.0001]],seg,{place:tip}).facing(p=>[x-p[0],y-p[1],.5]),
      // Heat shield over the pipe, or the gap under the bumper would show the ground on the far side.
      sheet(range(pick(17,9,6),(i,n)=>{ const a=Math.PI*(-.06+1.12*i/(n-1)); return [on(sAt(x),.36)[2]-.030,1.95].map(q=>[x+.090*Math.cos(a),y+.090*Math.sin(a),q]); }),{out:p=>[x-p[0],y-p[1],0]})),'dark');
    add('TIP_LIP',S.tube(circle(r-.0022,seg).map(([a,b])=>tip([-.001,a,b])),.0022,{seg:pick(7,5,3),closed:true}),'chrome');
  }

  // ---- wing ------------------------------------------------------------------------------------------------------------
  function wing(detail) {
    const near=detail==='near', far=detail==='far', pick=(...v)=>v[near?0:far?2:1];
    const span=.697, xs=.34;
    // The wing keeps its height over the hatch, whatever height the hatch of our body has.
    const feetAt=[1.796,1.972], raise=(hood(feetAt[0],xs)+hood(feetAt[1],xs))/2-1.0005, level=points=>points.map(([z,y,...rest])=>[z,y+raise,...rest]);
    // A wing section between leading and trailing edge, bent downwards like a real one.
    const foil=(a,b,thick,bend)=>{
      const n=pick(12,7,4), l=[b[0]-a[0],b[1]-a[1]], q=[-l[1],l[0]], len=Math.hypot(...l), e=q.map(c=>c/len);
      const half=t=>thick*(1.48*Math.sqrt(t)-.63*t-1.76*t*t+1.42*t**3-.51*t**4)*.98+.0008, sag=t=>-bend*4*t*(1-t);
      const p=(t,k)=>[0,1].map(i=>a[i]+l[i]*t+e[i]*(sag(t)+k*half(t)));
      const ts=range(n+1,i=>(1-Math.cos(Math.PI*i/n))/2);
      return [...ts.slice().reverse().map(t=>p(t,1)),...ts.slice(1).map(t=>p(t,-1))];
    };
    const bar=section=>loft([-span,span].map(x=>section.map(([z,y])=>[x,y,z])),{caps:[true,true]});
    add('WING_MAIN',bar(foil(...level([[1.742,1.2555],[1.963,1.2995]]),.025,.0135)),'alloy');
    add('WING_FLAP',bar(foil(...level([[1.938,1.3095],[2.055,1.3815]]),.0135,.0115)),'polish');
    const panel=S.rounded(level([[1.733,1.331,.015],[2.036,1.405,.032],[2.065,1.387,.032],[2.077,1.311,.052],[2.041,1.211,.023],[1.722,1.215,.019]]),pick(6,3,2));
    add('WING_ENDS',pair(plate(panel,.005,{bevel:.0012,place:([z,y,d])=>[span+.0005+d,y,z]}).facing(p=>[p[0]-span-.003,0,0])),'glossBlack',null,{crease:25});
    // Stands: flat plates with three windows, drawn as they are seen from the side.
    const side=([u,v])=>[1.6533+u/1955,1.4375-v/1955+raise];
    const outline=S.rounded([[372,372,8],[640,349,14],[575,752,24],[664,800,6],[662,870,2],[230,870,2],[360,470,20]].map(([u,v,r])=>[...side([u,v]),r/1955]),pick(4,2,1));
    const windows=[[[395,459,14],[592,446,12],[594,472,10],[390,543,20],[366,520,14]],[[342,585,18],[566,503,16],[585,520,12],[560,662,16],[340,628,18]],[[322,644,18],[552,686,16],[548,755,18],[284,755,18]]]
      .map(w=>finer(S.ccw(S.rounded(w.map(([u,v,r])=>[...side([u,v]),r/1955]),pick(4,2,1))),pick(.02,.03,.03),true));
    const stand=new Shape(), thick=.006, rim=finer(S.ccw(outline),pick(.02,.03,.03),true);
    const face=skin({rim,holes:windows.map(path=>({path})),lift:([z,y])=>[0,y,z],gap:.002});
    stand.add(face.map(([,y,z])=>[thick/2,y,z]).facing([1,0,0]),face.map(([,y,z])=>[-thick/2,y,z]).facing([-1,0,0]));
    const wallOf=(path,sign)=>loft([path.map(([z,y])=>[-thick/2,y,z]),path.map(([z,y])=>[thick/2,y,z])],{caps:false}).facing(p=>{
      let best=null,d=1e9; path.forEach((q,i)=>{ const o=path[(i+1)%path.length], m=mix(q,o,.5), e=Math.hypot(m[0]-p[2],m[1]-p[1]); if(e<d) { d=e; best=[o[1]-q[1],q[0]-o[0]]; } });
      return [0,best[1]*sign,best[0]*sign];
    });
    stand.add(wallOf(rim,1),...windows.map(w=>wallOf(w,-1)));
    const supports=[], feet=[], links=[], screws=[];
    const bolt=(a,b,r=.0055)=>screws.push(line([a,b],r,pick(14,6,4)));
    for(const k of [-1,1]) {
      supports.push(stand.map(([x,y,z])=>[k*xs+x,y,z]));
      // Bent plate under the wing.
      const strap=S.rounded([[336,372,8],[580,352,8],[584,446,12],[480,458,20],[384,452,10],[372,410,20]].map(([u,v,r])=>[...side([u,v]),r/1955]),pick(3,2,1));
      links.push(plate(strap,.005,{place:([z,y,d])=>[k*(xs+thick/2+.0005+d),y,z]}).facing(p=>[p[0]-k*(xs+.006),0,0]));
      for(const p of [[405,410],[570,405]]) { const [z,y]=side(p); bolt([k*(xs+.004),y,z],[k*(xs+.0125),y,z]); }
      for(const z of feetAt) {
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
      for(const [z,y] of level([[1.806,1.269],[1.917,1.336],[1.985,1.338],[1.925,1.277]])) bolt([k*(span+.004),y,z],[k*(span+.0085),y,z]);
    }
    add('WING_BRACKETS',supports,'alloy');
    add('WING_SHOES',feet,'steel');
    add('WING_DETAILS',links,'alloy');
    if(!far) {
      add('WING_BOLTS',screws,'chrome');
      const [z0,z1,y0,y1]=[1.930,2.0585,1.268+raise,1.332+raise];
      const mark=k=>sheet([[[k*(span+.0077),y0,z0],[k*(span+.0077),y1,z0]],[[k*(span+.0077),y0,z1],[k*(span+.0077),y1,z1]]],{out:[k,0,0]});
      add('WING_MARK',[-1,1].map(mark),'paint',p=>{ const t=(p[2]-z0)/(z1-z0); return decal('apr',lerp(.172,.838,p[0]>0?t:1-t),(y1-p[1])/(y1-y0)); });
    }
  }

  return { wing, tailEnd };
};
