// The two shells use the same panels but have different stations. Metres from
// the midpoint of the axles. The arch, shoulder, glass and sill meet on shared edges.
'use strict';
const S = require('../delorean/textures/shapes');
const { Shape, curve, range, mirror, sheet, part, move, chain, turn, mix, lerp,
  smooth, clamp, tube, box, loft, plate, roundRect, circle } = S;
const { spot, picture } = require('../delorean/textures/sheet');
const { sideUV, hoodUV, decal } = require('./paint');

// z, half width, shoulder, crown, half width at the glass, sill.
// The shoulder carries the high point of each fender. The crown carries the hood.
const supraBody = [
  [-2.06, .806, .578, .603, .543, .77],
  [-1.97, .843, .638, .645, .565, .79],
  [-1.78, .882, .711, .711, .593, .81],
  [-1.56, .905, .77, .739, .624, .81],
  [-1.28, .922, .795, .764, .65, .81],
  [-1.06, .911, .785, .785, .67, .806],
  [-.88, .89, .797, .819, .69, .797],
  [-.69, .865, .821, .84, .705, .795],
  [-.47, .856, .816, .84, .724, .792],
  [.10, .847, .802, .83, .722, .783],
  [.57, .86, .819, .838, .722, .787],
  [.85, .89, .841, .852, .709, .797],
  [1.24, .926, .873, .849, .692, .816],
  [1.54, .922, .878, .853, .659, .821],
  [1.77, .895, .863, .863, .62, .821],
  [1.97, .86, .855, .884, .592, .805],
  [2.12, .821, .836, .869, .559, .792]
];
const eclipseBody = [
  [-2.045, .771, .565, .598, .524, .748],
  [-1.94, .817, .613, .631, .548, .774],
  [-1.76, .857, .673, .697, .574, .79],
  [-1.51, .873, .728, .747, .612, .792],
  [-1.27, .882, .752, .773, .641, .795],
  [-1.04, .877, .765, .792, .677, .78],
  [-.88, .853, .79, .81, .695, .762],
  [-.69, .825, .81, .829, .7, .757],
  [-.46, .82, .81, .829, .712, .754],
  [.10, .823, .8, .82, .724, .756],
  [.59, .84, .815, .829, .718, .766],
  [.87, .853, .842, .85, .708, .773],
  [1.24, .882, .854, .867, .676, .79],
  [1.55, .879, .868, .882, .659, .792],
  [1.78, .858, .88, .891, .616, .789],
  [1.99, .824, .851, .862, .58, .777],
  [2.115, .79, .816, .839, .54, .765]
];

function body(supra) {
  const data = supra ? supraBody : eclipseBody;
  const nose = data[0][0], tail = data.at(-1)[0];
  const front = supra ? -2.242 : -2.226, rear = supra ? 2.276 : 2.212;
  const out = [];
  const add = (name, geometry, finish, uv, options = {}) => {
    const paint = finish === 'paint', glass = finish === 'glass' || finish === 'glass_black';
    const material = paint || glass ? finish : 'sheet';
    const map = uv || (paint ? () => [.5,.5] : glass ? p => [p[0],p[2]] : spot(finish));
    out.push(part(name, material, geometry, { uv: map, crease: 48, ...options }));
  };
  const pair = shape => [shape, shape.map(mirror)];
  const round = (w, h, d, x, y, z, r = .008) =>
    box(w, h, d, { bevel: r, steps: 2, place: move(x,y,z) });
  const line = (points, r, seg = 7) => tube(points, r, { seg });
  const ring = (path, r) => tube(path, r, { seg: 7, closed: true });
  const face = (points, direction) => sheet([points.slice(0,2),points.slice(2).reverse()],{out:direction});

  const stations = curve(data, 8);
  function at(z) {
    const i = stations.findIndex(p => p[0] >= z);
    if (i <= 0) return i === 0 ? stations[0] : stations.at(-1);
    const a = stations[i-1], b = stations[i];
    return mix(a,b,(z-a[0])/(b[0]-a[0]));
  }
  function flank(z, y) {
    const [,w,top,,,sill] = at(z);
    const t = (y-.16)/(top-.16);
    return w - (w-sill)*Math.max(0,1-t)**2.25 - .031*smooth(.75,1,t);
  }
  function shoulder(z) {
    const [,w,h,c,x] = at(z);
    return [[w-.031,h,z],[w-.066,h+.012,z],[x+.035,c-.013,z],[x,c-.022,z]];
  }
  function hood(z,x) {
    const [,,h,c,half] = at(z);
    const t = Math.abs(x)/half;
    return c-.022*t*t + (supra?.016:.012)*smooth(.95,.2,t)*smooth(nose,-1.7,z)*smooth(-.69,-1.14,z);
  }
  function shell(stance, detail) {
    const near = detail === 'near', far = detail === 'far';
    const base = supra ? .148 : .155;
    const edge = new Set(data.map(row=>row[0]));
    const steps = far?22:near?100:52;
    for (let i=1;i<steps;i++) edge.add(lerp(nose,tail,i/steps));
    const cuts = [stance.front,stance.rear].map(w => {
      const r = w.radius + (w.z<0?.054:.043);
      // Keep the lower legs upright. A circle continued below the hub folds
      // under itself when the side panel is sorted by distance along the car.
      const arc = range(near?61:far?17:33,(i,n)=>{
        const t=Math.PI*i/(n-1);
        return [w.z-r*Math.cos(t),w.y+r*Math.sin(t)];
      });
      const path=[[w.z-r,base],...arc,[w.z+r,base]];
      return {w,r,path};
    });
    const rows = [...edge].filter(z=>!cuts.some(a=>Math.abs(z-a.w.z)<=a.r)).map(z=>[z,base]);
    for(const a of cuts) rows.push(...a.path);
    rows.sort((a,b)=>a[0]-b[0]);
    const bodyRows = rows.map(([z,y])=>{
      const [,,h] = at(z);
      const flare = cuts.reduce((v,a)=>Math.max(v,smooth(a.r+.09,a.r-.01,Math.abs(z-a.w.z))),0);
      const point = t => {
        const height=lerp(y,h,t);
        const roll = .011*flare*(1-t)**4;
        return [flank(z,height)+roll,height,z];
      };
      return [point(0),point(.08),point(.27),point(.49),point(.69),point(.86),point(.96),...shoulder(z)];
    });
    add('QUARTERS',pair(sheet(bodyRows,{out:[1,.2,0]})),'paint',sideUV);
    const wells = [], rims = [];
    for (const a of cuts) {
      const arch = a.path.map(([z,y])=>[flank(z,y)+.011,y,z]);
      const inward = ([x,y,z]) => {
        const v = S.unit([0,y-a.w.y,z-a.w.z]);
        return [[x,y,z],[x-.009,y-.003*v[1],z-.003*v[2]],[x-.035,y-.005*v[1],z-.005*v[2]]];
      };
      rims.push(sheet(arch.map(inward),{out:p=>[0,a.w.y-p[1],a.w.z-p[2]]}));
      wells.push(sheet(arch.map(p=>[inward(p).at(-1),[.47,p[1],p[2]]]),{out:p=>[0,a.w.y-p[1],a.w.z-p[2]]}));
      wells.push(sheet(arch.slice(1,-1).map(([,y,z])=>[[.47,y,z],[.47,.1,z]]),{out:[1,0,0]}));
    }
    add('ARCH_LIPS',pair(new Shape().add(rims)),'paint',sideUV);
    add('WHEEL_HOUSES',pair(new Shape().add(wells)),'underbody');
    const start=cuts[0].w.z+cuts[0].r, end=cuts[1].w.z-cuts[1].r;
    const bottom = range(near?39:13,(i,n)=>{
      const z=lerp(start,end,i/(n-1));
      const x=at(z)[5], kick=smooth(.45,end,z);
      const lip=x+(supra?.07:.085)+.016*kick;
      const y=supra?.12:.11;
      return [[x-.018,.17,z],[x+.005,.176,z],[lip-.015,.17,z],
        [lip,.154,z],[lip+.006,y+.009,z],[lip-.017,y,z],[x-.056,y+.004,z],[x-.056,.16,z]];
    });
    add('ROCKERS',pair(loft(bottom)),'paint',sideUV);
    skirt(start,end,detail);
    add('UNDERPAN',sheet([[-2.10,-.93,.93,2.10].map(z=>[-.51,.092,z]),[-2.10,-.93,.93,2.10].map(z=>[.51,.092,z])],{out:[0,-1,0]}),'underbody');
    const fins = [-1,1].map(s=>[s*.76,.102,-.87]);
    if (!supra) {
      add('NEON_TUBES',fins.map(([x,y,z])=>line([[x,y,z],[x,y,.85]],.012)),'ledGreen',null,{lamp:'glow'});
    }
    const skin = (a,b,n,fn) => range(n,(i,N)=>{
      const z=lerp(a,b,i/(N-1)), half=at(z)[4];
      return range(far?9:21,(j,M)=>fn(z,half*(2*j/(M-1)-1)));
    });
    const bonnet = skin(nose,-.69,far?13:37,(z,x)=>[x,hood(z,x),z]);
    add('BONNET',sheet(bonnet,{out:[0,1,0]}),'paint',hoodUV);
    add('BOOT',sheet(skin(1.75,tail,far?5:13,(z,x)=>[x,hood(z,x),z]),{out:[0,1,0]}),'paint');
    const gaps = [];
    for (const s of [-1,1]) {
      gaps.push(line(bonnet.map(r=>r[s<0?0:r.length-1]),.0026,5));
      const door = [[-.66,.81],[-.70,.693],[-.649,.455],[-.565,.255],[-.48,.184],[.57,.184],[.65,.231],[.706,.37],[.69,.61],[.65,.813]];
      gaps.push(line(curve(door,near?6:2).map(([z,y])=>[s*(flank(z,y)+.0007),y,z]),.0024,5));
    }
    gaps.push(line(bonnet[0],.003,5));
    add('SHUTLINES',gaps,'black');
    const under = [];
    for (const [a,b] of [[nose,-1.6],[-.94,.94],[1.6,tail]]) {
      const run = range(14,(i,n)=>{
        const z=lerp(a,b,i/(n-1));
        return [[.49,.094,z],[flank(z,.15),.15,z]];
      });
      under.push(sheet(run,{out:[0,-1,0]}));
    }
    add('CLOSEOUTS',pair(new Shape().add(under)),'black');
  }

  // The Bomex skirt sweeps up to a small inlet. The RoboCar part has a
  // long recessed channel and a mesh pocket just ahead of the rear wheel.
  function skirt(start,end,detail) {
    const near=detail==='near';
    const y=supra?.19:.201;
    const skin = (z,h,depth=0) => [flank(z,h)+depth,h,z];
    const sill = range(near?49:18,(i,n)=>{
      const z=lerp(start,end,i/(n-1));
      const ramp=smooth(.48,end,z), x=flank(z,y);
      const top = y+.027+(supra?.137:.20)*ramp;
      const outer = x+.036+.048*ramp;
      return [[x-.026,y-.052,z],[outer+.024,y-.047,z],[outer+.019,y-.003,z],
        [outer+.011,y+.017,z],[x+.009,y+.02,z],[x+.012,top,z],[x-.012,top+.011,z]];
    });
    add('SILL_CHANNEL',pair(loft(sill)),'paint',sideUV);
    const cut=supra?[[.677,.353],[.686,.386],[.72,.389],[.768,.36],[.791,.296],[.757,.27],[.717,.283],[.689,.312]]
      :[[.765,.409],[.837,.412],[.845,.39],[.831,.33],[.806,.275],[.755,.271],[.742,.289],[.74,.38]];
    const outline=S.rounded(cut.map(([a,b])=>[a,b,.008]),3);
    const place=([a,b,d])=>skin(a,b,d+.029);
    const surround = outline.map(([a,b])=>place([a,b,.032]));
    const inset = outline.map(([a,b])=>place([a,b,.015]));
    add('SILL_INLET',pair(loft([surround,inset],{caps:false})),'paint',sideUV);
    add('SILL_MESH',pair(plate(outline,.003,{place:([a,b,d])=>place([a,b,d+.014])})),supra?'dark':'grille',
      supra?null:picture('mesh',p=>[(p[2]-.74)/.105,(.411-p[1])/.14]));
    add('SILL_RIM',pair(ring(surround,.005)),'paint',sideUV);
    if(!supra) {
      const accent=range(near?29:12,(i,n)=>{
        const q=lerp(start,end,i/(n-1)), t=smooth(.49,.83,q);
        const h=.214+.208*t;
        return [skin(q,h,.025+.037*t),skin(q,h+.013,.015+.027*t),skin(q,h+.026,.003)];
      });
      add('MESH_SKIRT_EDGE',pair(sheet(accent,{out:[1,.6,0]})),'paint',sideUV);
    }
  }

  // The windscreen and hatch glass follow the roof, with a narrower, higher
  // quarter window on the Supra. The wide black border is below the painted rails.
  function cabin(detail) {
    const near = detail === 'near';
    const stations = [
      [-.69,.82,.705],[-.55,.902,.678],[-.30,1.045,.62],[-.09,1.155,.575],
      [.12,1.225,.54],[.29,1.252,.535],[.55,1.252,.535],[.76,1.217,.546],
      [1,1.139,.574],[1.27,1.025,.603],[1.51,.935,.622],[1.75,.845,.629]
    ];
    if (!supra) {
      stations[3]=[-.09,1.19,.566];
      stations[4]=[.12,1.26,.545];
      stations[5]=[.29,1.291,.538];
      stations[6]=[.55,1.29,.538];
      stations[7]=[.76,1.255,.544];
      stations[8]=[1,1.172,.574];
      stations[11]=[1.75,.871,.629];
    }
    // Match the arch of the roof to the photographs with the tyres at rest.
    // The back of the Supra drops away sooner on its short rear quarter.
    for (const row of stations) {
      const [z,h] = row;
      row[1] = h - (supra?.023:.041)*smooth(.82,1.22,h);
      if (supra && z>.56) row[1] -= .035*smooth(.56,1.16,z)*smooth(1.75,1.35,z);
    }
    const roof = curve(stations,near?8:4);
    function crossSection(z) {
      const i = roof.findIndex(p=>p[0]>=z);
      const [,h,w] = i<1?roof[0]:mix(roof[i-1],roof[i],(z-roof[i-1][0])/(roof[i][0]-roof[i-1][0]));
      return { h,w };
    }
    const point = (z,t) => {
      const { h,w } = crossSection(z);
      return [w*t,h+.034*(1-t*t),z-.056*t*t*(smooth(.12,-.69,z)-smooth(.77,1.75,z))];
    };
    const crown = (z1,z2,t1,t2,finish,name) => {
      const rows=range(near?21:9,(i,n)=>range(near?23:11,(j,m)=>point(lerp(z1,z2,i/(n-1)),lerp(t1,t2,j/(m-1)))));
      add(name,sheet(rows,{out:[0,1,0]}),finish);
    };
    for(const [a,b,name] of [[-.69,.118,'WINDSCREEN'],[.773,1.75,'HATCH']]) {
      crown(a,b,-1,1,'glass',name);
      const black = [];
      for (const s of [-1,1]) black.push(line(range(24,(i,n)=>point(lerp(a,b,i/(n-1)),s)),.012));
      for (const z of [a,b]) black.push(line(range(32,(i,n)=>point(z,2*i/(n-1)-1)),.011));
      add(name+'_SEAL',black,'gasket');
    }
    // The glass wraps around the body at both ends. Fill the space between
    // the curved glass edge and the flatter edge of each painted panel.
    for (const [z,name] of [[-.69,'COWL'],[1.75,'HATCH_SEAT']]) {
      const rows = range(near?33:13,(i,n)=>{
        const t=2*i/(n-1)-1, x=at(z)[4]*t;
        const glass=point(z,t);
        const panel=[x,hood(z,x),z];
        const trough=mix(glass,panel,.5);
        trough[1]-=.013;
        return [glass,trough,panel];
      });
      add(name,sheet(rows,{out:[0,1,0]}),'gasket');
    }
    crown(.118,.773,-1,1,'paint','ROOF');
    if (!supra) {
      const stripes=range(near?27:12,(i,n)=>range(near?19:8,(j,m)=>{
        const p=point(lerp(.147,.673,i/(n-1)),lerp(-.88,.88,j/(m-1)));
        return [p[0],p[1]+.0027,p[2]];
      }));
      add('ROOF_GRAPHICS',sheet(stripes,{out:[0,1,0]}),'paint',p=>decal('roof',.5+p[0]/.847,(p[2]-.147)/.526));
    }
    if (!supra) {
      const visor = range(near?34:18,(i,n)=>range(6,(j,m)=>{
        const p=point(lerp(-.035,.106,j/(m-1)),lerp(-.95,.95,i/(n-1)));
        return [p[0],p[1]+.003,p[2]-.003];
      }));
      add('VISOR',sheet(visor,{out:[0,1,-1]}),'paint',p=>decal('banner',.5+p[0]/1.07,(.106-p[2]-.05*(p[0]/.54)**2)/.141));
    }
    const doors = [], rails = [], fixed = [], seals = [];
    const edge = (z,t) => {
      const p=point(z,1);
      const [,,,c,x]=at(z);
      const q=mix([x,c-.022,z],p,t);
      q[0]+=.027*Math.sin(t*Math.PI);
      return q;
    };
    const panel = (z1,z2,y1,y2) => sheet(range(near?21:10,(i,n)=>{
      const z=lerp(z1,z2,i/(n-1));
      return range(near?9:5,(j,m)=>edge(z,lerp(y1,y2,j/(m-1))));
    }),{out:[1,.35,0]});
    const pillar=supra?.575:.604;
    const end=supra?.996:1.337;
    const frontEdge=supra?-.537:-.556;
    add('APILLAR',pair(panel(-.69,frontEdge,0,1)),'paint');
    add('CPILLAR',pair(panel(end,1.75,0,1)),'paint');
    doors.push(panel(frontEdge,pillar-.032,.06,.887));
    const backEdge = pillar+.033;
    const window = (z,t) => {
      const f=smooth(backEdge,end,z);
      const lower=.052+(supra?.19:.104)*f**3;
      const upper=.91-(supra?.27:.27)*f**3;
      return edge(z,lerp(lower,upper,t));
    };
    const row = (t) => range(near?39:15,(i,n)=>window(lerp(backEdge,end,i/(n-1)),t));
    const quarter = range(near?39:15,(i,n)=>range(9,(j,m)=>window(lerp(backEdge,end,i/(n-1)),j/(m-1))));
    fixed.push(sheet(quarter,{out:[1,.32,0]}));
    for(const t of [0,1]) {
      const rail = range(near?39:15,(i,n)=>{
        const z=lerp(backEdge,end,i/(n-1));
        return [edge(z,t),window(z,t)];
      });
      rails.push(sheet(rail,{out:[1,.35,0]}));
      seals.push(line(row(t),.01));
    }
    rails.push(panel(frontEdge,pillar-.032,.887,1),panel(frontEdge,pillar-.032,0,.06));
    const border = (a,b,t) => range(near?41:17,(i,n)=>edge(lerp(a,b,i/(n-1)),t));
    for(const t of [.06,.887]) seals.push(line(border(frontEdge,pillar-.032,t),.011));
    for(const z of [frontEdge,pillar-.032]) seals.push(line(range(12,(i,n)=>edge(z,lerp(.06,.887,i/(n-1)))),.013));
    for(const z of [backEdge,end]) seals.push(line(range(12,(i,n)=>window(z,i/(n-1))),.012));
    add('DOOR_GLASS',pair(new Shape().add(doors)),'glass');
    add('QUARTER_GLASS',pair(new Shape().add(fixed)),'glass');
    add('ROOF_RAILS',pair(new Shape().add(rails)),'paint');
    add('WINDOW_TRIM',pair(new Shape().add(seals)),'gasket');
    add('B_POST',pair(panel(pillar-.032,backEdge,0,1)),'glossBlack');
    if(supra) {
      add('QUARTER_BORDER',pair(line(range(18,(i,n)=>window(backEdge+.029,i/(n-1))),.006)),'polish');
    } else {
      const trim = range(near?27:12,(i,n)=>{
        const z=lerp(backEdge+.062,end-.061,i/(n-1));
        return [window(z,.155),window(z,.82)];
      });
      const frame = [...trim.map(p=>p[0]),...trim.map(p=>p[1]).reverse()];
      add('QUARTER_BORDER',pair(ring(frame,.004)),'iron');
    }
    const corner=point(-.69,1);
    add('WINDSCREEN_EDGE',pair(face([corner,edge(-.69,0),edge(-.57,0),point(-.57,1)],[1,0,-1])),'paint');
    const wipers = [], hubs=[];
    for (const x of [-.45,.14]) {
      const y=point(-.677,x/.7)[1];
      const origin = [x,y+.012,-.704];
      const mid=[x+.25,y+.032,-.672], tip=[x+.47,y+.025,-.681];
      wipers.push(line([origin,mid,tip],.006),line([[x+.12,y+.027,-.695],[x+.52,y+.023,-.689]],.009));
      hubs.push(round(.04,.032,.04,...origin,.009));
    }
    add('WIPERS',wipers,'black');
    add('WIPER_PIVOTS',hubs,'iron');
    if (!supra) {
      const scoop=loft([
        [[-.22,1.247,.08],[-.2,1.306,.076],[0,1.317,.076],[.2,1.306,.076],[.22,1.247,.08]],
        [[-.195,1.255,.27],[-.166,1.316,.27],[0,1.327,.27],[.166,1.316,.27],[.195,1.255,.27]],
        [[-.155,1.251,.51],[-.14,1.285,.51],[0,1.29,.51],[.14,1.285,.51],[.155,1.251,.51]],
        [[-.11,1.246,.63],[-.10,1.253,.63],[0,1.261,.63],[.10,1.253,.63],[.11,1.246,.63]]
      ]);
      add('ROOF_SCOOP',scoop,'paint');
      add('SCOOP_MOUTH',plate(roundRect(.375,.041,.019,6),.012,{bevel:.003,place:move(0,1.287,.065)}),'dark');
      add('SCOOP_LIP',line([[-.19,1.291,.063],[-.16,1.31,.063],[0,1.317,.063],[.16,1.31,.063],[.19,1.291,.063]],.004),'paint');
    }
    // The compact black Eclipse mirrors sit on a thin stalk. The Supra
    // housings are deeper and blend directly into a colour-matched foot.
    const z=supra?-.454:-.49, joint=[flank(z,.8)-.057,.839,z];
    const x0=supra?.89:.88, width=supra?.154:.125, height=supra?.086:.062;
    const mirrorRow = (p,scale,offset) => roundRect(width*scale,height*scale,.02*scale,5)
      .map(([x,y])=>[x0+x,.904+y+offset,z+p]);
    const mirrorHead=loft([mirrorRow(-.079,.52,.003),mirrorRow(-.059,.83,.002),
      mirrorRow(-.024,1,0),mirrorRow(.019,1,0),mirrorRow(.033,.92,0)]);
    const stem=line([joint,[.796,.874,z],[x0-.047,.893,z]],supra?.024:.009,12);
    add('MIRROR_BASES',pair(stem),supra?'paint':'black');
    add('MIRRORS',pair(mirrorHead),supra?'paint':'glossBlack');
    add('MIRROR_RIM',pair(plate(roundRect(width*.9,height*.92,.016,4),.005,{place:move(x0,.904,z+.031)})),'black');
    add('MIRROR_GLASS',pair(plate(roundRect(width*.83,height*.8,.013,4),.003,{place:move(x0,.904,z+.036)})),'mirrorGlass');
    const handleZ=supra?.487:.452, y=supra?.735:.712, x=flank(handleZ,y);
    const place=chain(turn('y',90),move(x+.001,y,handleZ));
    add('HANDLE_CUP',pair(plate(roundRect(.155,.043,.018,4),.006,{place})),supra?'paint':'glossBlack',supra?sideUV:null);
    add('HANDLES',pair(plate(roundRect(.148,.024,.012,4),.016,{bevel:.005,steps:2,place:chain(move(0,.007,.006),place)})),'paint',sideUV);
    add('LOCKS',pair(line([[x+.008,y,handleZ+.062],[x+.023,y,handleZ+.062]],.006,10)),'chrome');
    const cap=roundRect(.163,.137,.029,5).map(([a,b])=>[flank(1.77+a,.692+b)+.001,.692+b,1.77+a]);
    add('FUEL_DOOR',ring(cap,.0028),'black');
  }

  function wing(detail) {
    const h=supra?1.365:1.155,z=supra?2.015:1.98, span=supra?.83:.775;
    const aero = (y,d,angle) => {
      const cross = [[-.135,.004],[-.122,.020],[-.075,.027],[.05,.019],[.125,.002],
        [.13,-.002],[.043,-.008],[-.085,-.011],[-.127,-.008]];
      const row = x=>cross.map(([u,v])=>[x,y+v+u*angle,z+u+d]);
      return loft([row(-span),row(span)]);
    };
    add('WING_MAIN',aero(h,0,.166),'alloy');
    add('WING_FLAP',aero(h-.059,.028,.244),'polish');
    const panel = supra ? [[-.165,-.113],[-.17,.043],[-.147,.078],[.138,.019],[.161,-.008],[.141,-.158],[-.139,-.147]]
      : [[-.156,-.099],[-.165,.039],[-.138,.065],[.134,.014],[.158,-.012],[.148,-.111]];
    const side = plate(S.rounded(panel.map(([i,j])=>[i,j,.015]),4),.012,{bevel:.003,
      place:([u,v,w])=>[span+w,h+v,z+u]});
    add('WING_ENDS',pair(side),supra?'glossBlack':'cream');
    const supports=[], feet=[], links=[], screws=[];
    for (const sign of [-1,1]) {
      const x=sign*(supra?.417:.356);
      const base=hood(1.96,x);
      const p = (u,v,w) => [x+w,lerp(base,h-.055,v),z+u];
      const rail = (a,b,c,d)=>plate([[a,0],[b,0],[d,1],[c,1]],.013,{place:([u,v,w])=>p(u,v,w)});
      supports.push(rail(-.098,-.074,-.064,-.041), rail(.035,.058,.077,.09));
      for(const t of [0,.29,.56,.84,.966]) {
        const a=lerp(-.081,-.052,t),b=lerp(.047,.082,t);
        const span=plate([[a,t],[b,t],[b+.002,t+.05],[a+.002,t+.05]],.013,
          {place:([u,v,w])=>p(u,v,w)});
        supports.push(span);
      }
      feet.push(round(.061,.023,.165,x,base+.006,z-.023,.008));
      links.push(round(.064,.025,.174,x,h-.048,z,.005));
      if(detail!=='far') {
        for(const u of [-.092,.02,.092]) screws.push(line([[sign*span,h-.01,z+u],[sign*(span+.017),h-.01,z+u]],.006,10));
        for(const u of [-.075,.034]) screws.push(line([[x,base+.014,z+u],[x,base+.023,z+u]],.006,8));
      }
    }
    add('WING_BRACKETS',supports,'alloy');
    add('WING_SHOES',feet,'polish');
    add('WING_DETAILS',links,'iron');
    if(screws.length) add('WING_BOLTS',screws,'chrome');
    if(detail!=='far') {
      const p = (s,u,v)=>[s*(span+.013),h+v,z+u];
      const badge = face([[-.148,h+.015,z+.137],[.148,h+.015,z+.137],[.148,h-.012,z+.137],[-.148,h-.012,z+.137]],[0,0,1]);
      add('WING_BADGE',badge,'paint',p=>decal('wing',.5-p[0]/.304,(h+.015-p[1])/.027));
      add('WING_MARK',[-1,1].map(s=>face([p(s,-.076,-.014),p(s,.07,-.014),p(s,.07,-.074),p(s,-.076,-.074)],[s,0,0])),'paint',p=>decal('apr',.5+(p[0]>0?1:-1)*(p[2]-z)/.146,(-p[1]+h-.014)/.06));
    }
  }

  function frontEnd(detail) {
    const near=detail==='near', far=detail==='far';
    const w=at(nose)[1];
    const skin=(x,y,d=0)=>[x,y,front+.196*(Math.abs(x)/.85)**2.35+.032*smooth(.67,1,Math.abs(x)/.85)+d];
    const crown = x => {
      const u = Math.abs(x);
      return hood(nose,Math.min(u,.52))-.006 + (supra?.094:.064)*smooth(.28,.65,u)-.038*smooth(.70,.83,u);
    };
    const upper = (x,y,d=0) => {
      const t=clamp((y-.45)/(crown(x)-.45),0,1);
      const z=skin(x,.45)[2];
      return [x,y,lerp(z,nose-.035+.046*smooth(.43,.74,Math.abs(x)),t**1.45)+d];
    };
    const bumper = [];
    const outer = supra?.834:.845;
    const floor = supra?.103:.112;
    const inner = supra?.456:.399;
    const mouthHeight=supra?.259:.166;
    const mid=supra?.277:.269;
    const bottom=mid-mouthHeight/2, top=mid+mouthHeight/2;
    const high=.457;
    const edge = (x,y,d=0) => {
      const u=Math.abs(x)/outer;
      const v=smooth(floor,high,y);
      const roll=.032*smooth(.67,1,u);
      return [x,y,front+.196*u**2.35+.035*(1-v)+roll+d];
    };
    const wrap = (p,d=0) => edge(p[0],p[1],d);
    // Same count along each rim and its opening. The solid panel between
    // vents is built as a continuous strip with radius at the corners.
    const rounded = (x0,x1,y0,y1,r) => {
      const x=(x0+x1)/2,y=(y0+y1)/2;
      const p=roundRect(x1-x0,y1-y0,r,near?7:3);
      return p.map(([a,b])=>[x+a,y+b]);
    };
    const inlet = (name,surround,opening,depth,mesh=false) => {
      const rim=opening.map(p=>wrap(p,-.006));
      const back=opening.map(p=>wrap(p,depth));
      const bevel=opening.map(p=>wrap(p,.011));
      const middle=opening.map((p,i)=>wrap(mix(surround[i],p,.8),-.006));
      const frame=loft([surround.map(p=>wrap(p)),middle,rim],{caps:false}).facing([0,0,-1]);
      const tunnel=loft([rim,bevel,back],{caps:false}).flip();
      add(name+'_FRAME',frame,'paint');
      add(name+'_TUNNEL',tunnel,mesh?'gasket':'black');
      const shape=plate(opening,.006,{place:([x,y,d])=>edge(x,y,depth+d)});
      add(name+'_BACK',shape,'dark');
    };
    const n=near?7:3;
    const borderRing=(x0,x1,y0,y1)=>S.rounded([
      [x1,y1,.001],[x0,y1,.001],[x0,y0,.001],[x1,y0,.001]
    ],n);
    const opening=rounded(-inner,inner,bottom,top,supra?.036:.024);
    inlet('CENTRE_DUCT',borderRing(-inner-.032,inner+.032,floor+.027,high),opening,.106,true);
    for(const s of [-1,1]) {
      const inside=inner+.032;
      const x0=supra?.531:.57,x1=supra?.743:.735;
      const y0=supra?.188:.239, y1=supra?.391:.373;
      const r = supra?.05:.028;
      const outline=rounded(x0,x1,y0,y1,r);
      const side=outline.map(([x,y])=>{
        const t=(y-y0)/(y1-y0);
        return [x+(supra?-.055:.025)*(1-t),y+(supra?-.007:.006)*(x-x0)/(x1-x0)];
      });
      const map=p=>[s*p[0],p[1]];
      inlet('SIDE_DUCT_'+s,borderRing(inside,outer,floor+.027,high).map(map),side.map(map),.084);
      const foot = range(near?14:6,(i,m)=>{
        const t=i/(m-1);
        const x=lerp(inside,outer,t);
        const h=floor+.034+.033*t**3;
        return [edge(s*x,h,-.019),edge(s*x,h-.013,-.038),edge(s*x,floor,-.035),edge(s*x,floor,.02)];
      });
      bumper.push(sheet(foot,{out:[0,0,-1]}));
      const crease = range(near?24:11,(i,m)=>{
        const t=i/(m-1);
        const y=lerp(floor+.028,high,t);
        const q=edge(s*outer,y);
        const end=flank(nose,Math.max(y,.15));
        return [q,[s*(outer+.006),y,q[2]+.043],[s*(outer-.012),y,lerp(q[2],nose,.68)],
          [s*end,y,nose]];
      });
      bumper.push(sheet(crease,{out:[s,0,0]}));
      // Raised outer lip turns up to the marker and follows the wheel arch.
      const cutback = supra?.082:.104;
      const ledge=range(near?24:9,(i,m)=>{
        const t=i/(m-1);
        const x=lerp(inside,outer,t);
        const y=lerp(floor+.036,supra?.26:.402,t**2.9);
        const p=edge(s*x,y,-.015);
        return [p,edge(s*x,y-.012,-.032),edge(s*x,y-cutback*t-.018,-.036),
          edge(s*x,Math.max(floor,y-cutback*t-.04),-.004)];
      });
      bumper.push(sheet(ledge,{out:[0,.25,-1]}));
      const sideStart=edge(s*outer,.3)[2],sideEnd=supra?-1.707:-1.656;
      const skirtEdge = z=>lerp(outer,flank(z,.21)+.019,clamp((z-sideStart)/(sideEnd-sideStart),0,1));
      const sideWing=range(near?27:10,(i,m)=>{
        const t=i/(m-1),z=lerp(sideStart,sideEnd,t);
        const x=skirtEdge(z);
        const y=lerp(supra?.189:.395,.215,t);
        return [[s*x,y,z],[s*(x+.006),y-.01,z],[s*(x+.019),floor+.025,z],
          [s*(x+.004),floor,z],[s*(x-.039),floor,z]];
      });
      bumper.push(sheet(sideWing,{out:[s,0,0]}));
      const markerZ=supra?-1.997:-1.985;
      const marker = roundRect(supra?.105:.085,supra?.034:.046,.014,5);
      const place=([u,v,d])=>[s*(flank(markerZ+u,.412+v)+.006+d),.412+v,markerZ+u];
      add('MARKER_BEZEL_'+s,plate(marker,.006,{place}),'gasket');
      add('MARKER_'+s,plate(marker,.009,{bevel:.004,steps:2,place:([u,v,d])=>place([u*.93,v*.85,d+.004])}),'amber',null,{lamp:'side'});
      const vent = supra ? [[-2.017,.231],[-2.014,.332],[-1.986,.337],[-1.942,.309],[-1.937,.232]]
        : [[-1.967,.175],[-1.925,.235],[-1.865,.283],[-1.834,.293],[-1.835,.171]];
      const ventPath=S.rounded(vent.map(([u,v])=>[u,v,.012]),3);
      const inletSide=([z,y,d])=>[s*(Math.max(flank(z,y),skirtEdge(z))+.007+d),y,z];
      add('ARCH_INLET_'+s,plate(ventPath,.006,{place:inletSide}),supra?'dark':'grille',supra?null:picture('mesh',p=>[(p[2]+1.967)/.14,(.293-p[1])/.124]));
      add('ARCH_RIM_'+s,ring(ventPath.map(([z,y])=>inletSide([z,y,.006])),.004),'paint',sideUV);
      if (supra) {
        const lip = range(near?13:6,(i,m)=>{
          const z=lerp(sideStart,-1.788,i/(m-1));
          const x=skirtEdge(z);
          return [[s*(x+.008),.149,z],[s*(x+.008),.185,z],[s*x,.19,z]];
        });
        add('BUMPER_FLANK_'+s,sheet(lip,{out:[s,0,0]}),'paint',sideUV);
        const duct=plate(circle(.019,16),.005,{place:([u,v,d])=>edge(s*(.657+u),.159+v,-.041-d)});
        add('LOWER_PORT_'+s,duct,'black');
      }
    }
    const topEdge = range(near?53:19,(i,n)=>{
      const x=lerp(-w,w,i/(n-1)), p=clamp(x,-at(nose)[4],at(nose)[4]);
      const end=[x,hood(nose,p),nose];
      const top=upper(x,crown(x));
      return [top,mix(top,end,.5),end];
    });
    bumper.push(sheet(topEdge,{out:[0,1,-.5]}));
    bumper.push(sheet(range(near?53:19,(i,n)=>{
      const x=lerp(-w,w,i/(n-1));
      return range(near?12:6,(j,m)=>upper(x,lerp(high,crown(x),j/(m-1))));
    }),{out:[0,.4,-1]}));
    const belt = range(near?53:19,(i,n)=>{
      const x=lerp(-outer,outer,i/(n-1));
      return [edge(x,high),edge(x,high+.003,-.003),upper(clamp(x,-w,w),high)];
    });
    bumper.push(sheet(belt,{out:[0,0,-1]}));
    const bonnetCorners = range(near?18:7,(i,n)=>{
      const y=lerp(high,at(nose)[2],i/(n-1));
      const x=flank(nose,y);
      const p=upper(w,y);
      return [p,[lerp(p[0],x,.5)+.01,y,lerp(p[2],nose,.5)],[x,y,nose]];
    });
    bumper.push(...pair(sheet(bonnetCorners,{out:[1,0,0]})));
    const lipShape=range(near?39:17,(i,n)=>{
      const x=lerp(-outer,outer,i/(n-1));
      const sweep=smooth(inner,outer,Math.abs(x));
      const protrude=lerp(.013,.06,sweep);
      return [edge(x,floor+.03),edge(x,floor+.023,-protrude),edge(x,floor+.009,-protrude-.003),
        edge(x,floor,-protrude+.005),edge(x,floor-.006,.096)];
    });
    bumper.push(sheet(lipShape,{out:[0,0,-1]}));
    add('NOSE',bumper,'paint');
    const core = range(near?52:20,(i,n)=>{
      const x=lerp(-inner+.016,inner-.016,i/(n-1));
      return [edge(x,bottom+.012,.091),edge(x,top-.012,.091)];
    });
    add('COOLER',sheet(core,{out:[0,0,-1]}),supra?'alloy':'dark');
    if(!supra) {
      // Expanded metal over the black inner duct. Each wire follows the
      // curved bumper and ends at the edge of the opening.
      const wires = [], left=-inner+.01, right=inner-.01;
      const low=bottom+.009, high=top-.009;
      const run=(high-low)*.57;
      const step=.015;
      for(const sign of [-1,1]) {
        for(let x=left-run;x<=right;x+=step) {
          const start=clamp((left-x)/run,0,1), end=clamp((right-x)/run,0,1);
          if(end-start<.02) continue;
          const path=range(near?5:3,(i,n)=>{
            const t=lerp(start,end,i/(n-1));
            return edge(sign*(x+run*t),lerp(low,high,t),.087);
          });
          wires.push(line(path,.0014,4));
        }
      }
      add('GRILLE_MESH',wires,'alloy');
    }
    if(supra) {
      const fins=[];
      for(let i=0;i<(near?35:13);i++) {
        const y=lerp(bottom+.014,top-.014,i/(near?34:12));
        fins.push(line(range(near?15:6,(k,n)=>edge(lerp(-inner+.015,inner-.015,k/(n-1)),y,.087)),.002,4));
      }
      add('COOLER_FINS',fins,'iron');
      const divider = range(near?29:12,(i,n)=>{
        const x=lerp(-inner,inner,i/(n-1));
        return [edge(x,mid-.013,.034),edge(x,mid-.009,.023),edge(x,mid+.008,.023),edge(x,mid+.017,.042)];
      });
      add('INTAKE_BAR',sheet(divider,{out:[0,0,-1],thick:.008}),'glossBlack');
      const bar=pair(sheet(range(near?10:4,(i,n)=>{
        const x=lerp(.483,.741,i/(n-1));
        return [edge(x,.285,.019),edge(x,.314,.016)];
      }),{out:[0,0,-1]}));
      add('SIDE_SPLITTERS',bar,'paint');
    }
    const lampBody = supra ? [[.311,.512],[.343,.568],[.418,.611],[.517,.638],[.665,.645],[.714,.633],[.756,.599],[.768,.555],[.748,.513],[.684,.489],[.494,.478],[.358,.483]]
      : [[.272,.507],[.29,.539],[.372,.572],[.508,.596],[.659,.597],[.733,.585],[.773,.553],[.782,.501],[.731,.488],[.479,.48],[.312,.484]];
    const perimeter=S.rounded(lampBody.map(([a,b])=>[a,b,.019]),3);
    const glass = (x,y,d) => upper(x,y,d);
    // Follow the changing slope of the nose between the lamp and bonnet.
    const centre = [.548,.547];
    const lens = depth=>loft(range(8,(i,n)=>perimeter.map(p=>{
      const [x,y]=mix(centre,p,(i+.001)/(n-1+.001));
      return glass(x,y,depth);
    })),{caps:false}).facing([0,.6,-1]);
    add('HEADLAMP_PODS',pair(lens(-.007)),supra?'shell':'alloy');
    add('HEADLAMP_SEAL',pair(ring(perimeter.map(([x,y])=>glass(x,y,-.013)),.004)),'gasket');
    const bulbs = supra ? [[.43,.545,.05],[.555,.559,.062],[.69,.558,.054]]
      : [[.408,.53,.03],[.534,.54,.049],[.635,.54,.044]];
    for (const [i,[x,y,r]] of bulbs.entries()) {
      const m = (a,b,d) => glass(x+a,y+b,-.009-d);
      const n=near?40:18;
      const ringShape = S.lathe([[0,r],[.007,r],[.009,r*.93],[.008,r*.82],[.003,r*.62]],n)
        .map(([d,a,b])=>m(a,b,d)).facing([0,0,-1]);
      add('REFLECTOR_'+i,pair(ringShape),'chrome');
      const bowl = S.lathe([[.004,r*.62],[.006,r*.57],[.009,r*.46],[.012,r*.36],[.013,0]],n)
        .map(([d,a,b])=>m(a,b,d)).facing([0,0,-1]);
      add('PROJECTOR_'+i,pair(bowl),i===1?'blueGrey':'polish');
      const lamp = plate(circle(r*.49,n),.003,{bevel:.001,place:([u,v,d])=>m(u,v,d+.012)});
      add('MAIN_BEAM_'+i,pair(lamp),i===1?'white':'lens',null,{lamp:i===1?'head':'none'});
      if(near) {
        const ribs = [];
        for(let a=-4;a<=4;a++) {
          const p=r*a*.16, q=Math.sqrt((r*.82)**2-p**2);
          ribs.push(line([m(p,-q,.017),m(p,q,.017)],.00085,4));
        }
        add('LENS_RIBS_'+i,pair(new Shape().add(ribs)),'polish');
      }
    }
    // A framed clear lens sits ahead of the reflectors. The outer corner of
    // the Eclipse carries a separate amber chamber.
    add('CLEAR_LENSES',pair(lens(-.031)),'glass');
    if(!supra) {
      const indicator = [[.694,.503],[.772,.501],[.753,.551],[.695,.572]];
      add('CORNER_LENSES',pair(face(indicator.map(([x,y])=>glass(x,y,-.016)),[0,0,-1])),'amber',null,{lamp:'side'});
      const strips = [];
      for (let i=0;i<6;i++) {
        const x=.695+.01*i;
        strips.push(line([glass(x,.501,-.021),glass(x,.562-.006*i,-.021)],.001,4));
      }
      add('INDICATOR_RIBS',pair(new Shape().add(strips)),'bulb');
    }
    const label=(name,x,y,dx,dy) => {
      const panel = sheet(range(9,(i,n)=>{
        const a=lerp(x-dx,x+dx,i/(n-1));
        return range(6,(j,m)=>upper(a,lerp(y-dy,y+dy,j/(m-1)),-.003));
      }),{out:[0,0,-1]});
      add(name,panel,'paint',p=>decal(name,.5+(p[0]-x)/(dx*2),.5-(p[1]-y)/(dy*2)));
    };
    if(!supra) label('robo',0,.523,.183,.038);
    if(supra) label('emblem',0,.536,.067,.044);
    if(supra) {
      const vents = [
        [[.076,-1.556],[.371,-1.672],[.363,-1.472],[.203,-1.465]],
        [[.406,-1.684],[.542,-1.702],[.57,-1.444],[.415,-1.47]]
      ];
      for(const [i,p] of vents.entries()) {
        const rim = p.map(([x,z])=>[x,hood(z,x)+.008,z]);
        const vent = face(rim,[0,1,0]);
        add('HOOD_GRILLES_'+i,pair(vent),'glossBlack');
        add('HOOD_RECESS_'+i,pair(ring(rim,.006)),'black');
        if(near) {
          const slats = [];
          for(let a=1;a<6;a++) {
            const p=mix(rim[0],rim[3],a/6),q=mix(rim[1],rim[2],a/6);
            slats.push(line([p,q],.002,5));
          }
          add('HOOD_SLATS_'+i,pair(new Shape().add(slats)),'iron');
        }
      }
    }
  }

  function tailEnd(detail) {
    const near=detail==='near';
    const w=at(tail)[1];
    const end = supra ? .182 : .327;
    const skin=(x,y,d=0)=>{
      const t=Math.abs(x)/w;
      const edge=(rear-tail-.027)*t**3;
      const round=.045*smooth(.37,.2,y)+.042*smooth(.702,.861,y);
      const pocket=.058*smooth(.295,.246,Math.abs(x))*smooth(.347,.376,y)*smooth(.584,.556,y);
      return [x,y,Math.max(tail+.009,rear-edge-round-pocket)+d];
    };
    const section = x => {
      const edge=clamp(x,-at(tail)[4],at(tail)[4]);
      const ledge = [[x,hood(tail,edge),tail],skin(x,.821),skin(x,.798),skin(x,.739),skin(x,.642),skin(x,.58),
        skin(x,.549),skin(x,.528),skin(x,.414),skin(x,.374),skin(x,.356),skin(x,.337)];
      if(supra) ledge.push(skin(x,.293),skin(x,.24),skin(x,.199),skin(x,.175,-.02),skin(x,.136,-.061));
      else ledge.push(skin(x,.327,.002),skin(x,.319,.006),skin(x,.305,.004));
      return ledge;
    };
    const sections=range(near?89:31,(i,n)=>section(lerp(-w,w,i/(n-1))));
    add('TAIL',sheet(sections,{out:[0,.2,1]}),'paint');
    const edge = section(w);
    const corners=edge.map(([x,y,z])=>{
      const side=flank(tail,Math.min(y,at(tail)[2]));
      return [[side,y,tail],[side+.012,y,lerp(tail,z,.57)],[x,y,z]];
    });
    add('REAR_SHOULDERS',pair(sheet(corners,{out:[1,0,0]})),'paint');
    const valance = range(near?29:14,(i,n)=>{
      const t=i/(n-1),x=lerp(-w,w,t);
      const rise=smooth(.62,.8,Math.abs(x));
      return [skin(x,end),skin(x,end-.009,.011),skin(x,end-.035,.019),skin(x,end-.052,-.015),
        [x,lerp(.141,.17,rise),rear-.154]];
    });
    add('REAR_LIP',sheet(valance,{out:[0,-.2,1]}),'paint');
    const rearFace=(name,xc,yc,dx,dy,finish,uv,extra={})=>{
      const grid=range(near?27:15,(i,n)=>range(near?8:4,(j,m)=>skin(lerp(xc-dx,xc+dx,i/(n-1)),lerp(yc-dy,yc+dy,j/(m-1)),.003)));
      add(name,sheet(grid,{out:[0,0,1]}),finish,uv,extra);
    };
    const pocket = (x,y,d=0)=>skin(x,y,d);
    const labelY=supra?.305:.344;
    rearFace('REAR_SCRIPT',0,labelY,.162,.016,'paint',p=>decal('rear',.5-p[0]/.324,.5+(labelY-p[1])/.032));
    if(supra) {
      add('PLATE_POCKET',plate(roundRect(.337,.16,.016,4),.007,{place:move(0,.465,rear-.052)}),'dark');
      add('PLATE',plate(roundRect(.309,.144,.009,4),.006,{place:move(0,.465,rear-.045)}),'paint',p=>decal('plate',.5-p[0]/.31,.5+(.465-p[1])/.145));
      add('PLATE_BOLTS',[-.125,.125].map(x=>line([[x,.512,rear-.04],[x,.512,rear-.033]],.0045,8)),'chrome');
      const rearSpat=range(near?20:8,(i,n)=>{
        const z=lerp(1.68,tail+.055,i/(n-1));
        const x=flank(Math.min(z,tail),.19);
        const t=smooth(1.7,2.19,z);
        return [[x,.217,z],[x+.033,.188,z],[x+.038,.148,z],[x+.028,.13-.016*t,z],[x-.04,.137,z]];
      });
      add('REAR_SKIRTS',pair(sheet(rearSpat,{out:[1,0,0],thick:.012})),'paint',sideUV);
      const reflector=(x,y,z)=>plate(roundRect(.109,.025,.012,5),.008,{bevel:.003,place:([u,v,d])=>[flank(z+u,y+v)+.002+d,y+v,z+u]});
      add('SIDE_REFLECTORS',pair(reflector(.84,.422,1.959)),'red',null,{lamp:'tail'});
      add('ANTENNA',line([[.755,.856,1.831],[.756,.931,1.822],[.756,.982,1.806]],.005),'black');
    } else {
      for(const x of [-.218,.218]) {
        const p = (u,v,d)=>pocket(x+u,.462+v,.014+d);
        add('REVERSE_TRIM_'+x,plate(roundRect(.102,.085,.04,5),.007,{place:([u,v,d])=>p(u,v,d)}),'chrome');
        add('REVERSE_'+x,plate(roundRect(.088,.069,.033,5),.011,{bevel:.005,place:([u,v,d])=>p(u,v,d+.004)}),'lens',null,{lamp:'reverse'});
      }
      add('PLATE_LIGHTS',[-.085,.085].map(x=>round(.061,.013,.023,x,.546,rear-.039,.004)),'white',null,{lamp:'tail'});
      const corner=range(near?21:9,(i,n)=>{
        const z=lerp(1.653,tail+.065,i/(n-1));
        const x=flank(Math.min(z,tail),.29);
        return [[x,.339,z],[x+.039,.334,z],[x+.052,.31,z],[x+.036,.248,z],[x+.046,.196,z],[x+.017,.156,z],[x-.053,.15,z]];
      });
      add('REAR_SKIRTS',pair(sheet(corner,{out:[1,0,0],thick:.018})),'paint',sideUV);
      const lower=range(near?36:14,(i,n)=>{
        const x=lerp(-.69,.28,i/(n-1));
        return [[x,.324,rear-.027],[x,.254,rear-.06],[x,.159,rear-.066],[x,.125,rear-.14]];
      });
      add('LOWER_VALANCE',sheet(lower,{out:[0,-.2,1]}),'paint');
      const rearDuct=plate(roundRect(.164,.088,.014,5),.004,{place:([u,v,d])=>[flank(1.953+u,.244+v)+.039+d,.244+v,1.953+u]});
      add('VALANCE_POCKETS',pair(rearDuct),'paint',sideUV);
      add('REAR_POCKET_EDGES',pair(line([[.81,.283,1.88],[.813,.278,1.996],[.805,.219,2.008],[.80,.213,1.881]],.005)),'paint');
    }
    const back = (x,y,d) => skin(x,y,d+.011);
    if(supra) {
      const outline=[[.157,.627],[.17,.697],[.206,.736],[.339,.752],[.492,.749],
        [.631,.737],[.706,.697],[.718,.649],[.701,.605],[.655,.594],[.23,.603]];
      const p=S.rounded(outline.map(([x,y])=>[x,y,.02]),4);
      add('TAIL_PODS',pair(plate(p,.016,{bevel:.006,place:([x,y,d])=>back(x,y,d)})),'glossBlack');
      add('TAIL_BEZELS',pair(ring(p.map(([x,y])=>back(x,y,.018)),.006)),'gasket');
      const lights = [[.236,.673,.052,'lens','reverse'],[.365,.676,.055,'red','tail'],[.5,.675,.055,'red','tail'],[.635,.661,.052,'amber','none']];
      for(const [i,[x,y,r,colour,lamp]] of lights.entries()) {
        const place=([u,v,d])=>back(x+u,y+v,d+.016);
        const l=S.lathe([[0,r+.006],[.009,r+.006],[.012,r+.003],[.012,r-.003]],near?32:16)
          .map(([d,u,v])=>place([u,v,d])).facing([0,0,1]);
        add('TAIL_RING_'+i,pair(l),'iron');
        const lens=plate(circle(r-.004,near?32:16),.011,{bevel:.004,steps:2,place});
        add('TAIL_ELEMENT_'+i,pair(lens),colour,null,{lamp});
        if(near) {
          const relief = [];
          for(const a of [.8,.64,.48,.31]) relief.push(ring(circle(r*a,24).map(([u,v])=>place([u,v,.012])),.0012));
          add('TAIL_GLASS_'+i,pair(new Shape().add(relief)),colour==='red'?'ledRed':colour,null,{lamp:lamp==='tail'?'brake':lamp});
        }
      }
      add('BOOT_GAP',line(range(14,(i,n)=>skin(lerp(-.166,.166,i/(n-1)),.65,.005)),.003),'rubber');
      add('BRAKE_STRIP',round(.211,.02,.013,0,.814,rear-.023,.006),'red',null,{lamp:'brake'});
    } else {
      const lens = (a,b,y0,y1,d) => sheet(range(near?41:15,(i,n)=>{
        const x=lerp(a,b,i/(n-1)), t=Math.abs(x)/.777;
        return [back(x,y0-.018*t**4,d),back(x,y1-.115*t**5,d)];
      }),{out:[0,0,1]});
      add('TAIL_BLACK',lens(-.795,.795,.608,.796,.009),'black');
      add('LIGHTBAR',lens(-.285,.285,.626,.777,.015),'red',null,{lamp:'tail'});
      add('TAIL_LAMPS',pair(lens(.29,.779,.624,.78,.015)),'red',null,{lamp:'tail'});
      add('TAIL_STOP',pair(lens(.328,.576,.644,.756,.018)),'red',null,{lamp:'brake'});
      add('LAMP_GASKET',pair(line(range(24,(i,n)=>{
        const x=lerp(0,.775,i/(n-1));
        return back(x,.783-.115*(x/.777)**5,.016);
      }),.005)),'gasket');
      add('LENS_DIVIDERS',pair(line([back(.287,.624,.022),back(.287,.776,.022)],.0045)),'black');
      add('LAMP_LOCK',line([back(0,.719,.024),back(0,.719,.032)],.011,12),'iron');
      add('TAIL_REFLECTORS',pair(lens(.665,.774,.628,.758,.02)),'red',null,{lamp:'tail'});
    }
    const x=supra?.542:.526;
    const length=rear+(supra?.014:-.022), y=supra?.191:.209;
    const tip = ([d,a,b])=>[x+a,y+b,length+d];
    const pipe=S.lathe([[-.37,.048],[-.26,.091],[-.035,.091],[-.014,.084],[-.005,.068],[0,.065],[.002,.058],[-.011,.056],[-.12,.056]],near?42:16).map(tip);
    add('EXHAUST',pipe,'polish');
    add('EXHAUST_DARK',plate(circle(.056,28),.01,{place:move(x,y,length-.042)}),'dark');
    add('TIP_LIP',ring(circle(.063,32).map(([a,b])=>[x+a,y+b,length]),.003),'chrome');
  }

  return {
    EXHAUSTS: [[supra?.542:.526,supra?.191:.209,rear+(supra?.014:-.022)]],
    build({stance,detail}) {
      out.length=0;
      shell(stance,detail);
      cabin(detail);
      wing(detail);
      frontEnd(detail);
      tailEnd(detail);
      return out.slice();
    }
  };
}
module.exports = body;
