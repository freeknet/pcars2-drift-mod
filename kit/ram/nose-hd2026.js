'use strict';
const S = require('../delorean/textures/shapes');
const P = require('../boss/panel');
const L = require('../boss/letters');
const { line, grid, pair, parts, edges, point } = require('./skin-shell');
const { spot } = require('../delorean/textures/sheet');
const { Shape, roundRect, rounded, inset, lerp, smooth, plate, tube, box, lathe } = S;

module.exports = (truck, detail) => {
  const { front: f, nose } = truck.dims;
  const { list, put, paint } = parts();
  const pick = (a,b,c) => ({ near:a, mid:b, far:c })[detail];
  const steps = pick(5,3,1), seg = pick(24,14,8);
  const out = [0,0,-1], up = [0,1,0];
  const face = (x,y,w=0) => [x,y,f-.967+truck.back(x)-w];
  const bump = (x,y,w=0) => [x,y,nose+truck.back(x)-w];
  const span = (a,b) => line(a,b,Math.ceil((b-a)/pick(.024,.045,.085)));
  const rect = (x,y,w,h,r) => roundRect(w,h,r,steps).map(([u,v])=>[x+u,y+v]);
  const panel = (o,at,w) => P.fill(o,grid(-1,1,pick(80,40,22)),[],(x,y)=>at(x,y,w),{out});
  const band = (o,at,profile) => {
    // Long edges need the same curve as the nose even between the corners.
    const count = o.map(([x],i)=>Math.max(1,Math.ceil(Math.abs(o[(i+1)%o.length][0]-x)/pick(.025,.05,.09))));
    return S.loft(profile.map(([d,w])=>{
      const ring = inset(o,d);
      return ring.flatMap((p,i)=>S.range(count[i],j=>at(...S.mix(p,ring[(i+1)%o.length],j/count[i]),w)));
    }),{caps:false,wrap:true}).solid();
  };
  const lamp = (name,shape,colour,kind) => {
    const uv = spot(colour);
    put(name,pair(shape),p=>uv(S.mul(p,.12)),colour==='ledAmber'?'lamp_amber':'lamp_white',{lamp:kind});
  };
  const mesh = new Shape(), backing = new Shape();
  function grilleMesh(o,at,level) {
    backing.add(panel(o,at,level-.012));
    if (detail==='far') return;
    const pitch = pick(.019,.029), r = pitch/Math.sqrt(3);
    const low = Math.min(...o.map(p=>p[1])), high = Math.max(...o.map(p=>p[1]));
    const half = Math.max(...o.map(p=>Math.abs(p[0])));
    for (let j=0;low+r+j*1.5*r<high-r;j++) {
      const y = low+r+j*1.5*r;
      const edge = o.flatMap((p,k)=>{
        const q=o[(k+1)%o.length];
        if ((p[1]>y)===(q[1]>y)) return [];
        return [lerp(p[0],q[0],(y-p[1])/(q[1]-p[1]))];
      });
      for (let i=-Math.floor(half/pitch);i<=half/pitch;i++) {
        const x = pitch*(i+.5*(j%2));
        if (Math.abs(x)>Math.max(...edge)-r) continue;
        const cell = (size,w) => S.circle(size,6,Math.PI/6).map(([u,v])=>at(x+u,y+v,w));
        const rim = cell(r,level), hole = cell(r-.002,level);
        for (let k=0;k<6;k++) {
          const l=(k+1)%6;
          mesh.quad(rim[l],rim[k],hole[k],hole[l]);
        }
      }
    }
  }

  const frame = rounded([[-.415,.87,.058],[.415,.87,.058],[.534,.94,.057],
    [.601,1.229,.072],[.521,1.262,.036],[.31,1.292,.06],[0,1.308,.06],
    [-.31,1.292,.06],[-.521,1.262,.036],[-.601,1.229,.072],[-.534,.94,.057]],steps);
  put('SURROUND',band(frame,face,[[0,-.097],[0,-.015],[.004,.008],[.014,.025],
    [.03,.034],[.045,.035],[.051,.028],[.057,.013],[.059,-.012],[.061,-.068],
    [.067,-.078],[.067,-.097]]),'chrome','metal');
  grilleMesh(inset(frame,.057),face,-.074);
  const cap = span(-.565,.565).map(x=>{
    const z=truck.hoodEdge(x), y=truck.hood(x,z);
    const h=1.304-.066*(x/.565)**2;
    return [face(x,h-.017,-.013),face(x,h-.005,-.032),[x,y-.012,z-.009],[x,y-.018,z+.009]];
  });
  paint('BROW',P.net(cap,[0,1,-1]));
  const rail = (width,y,h,depth,projection,bend=0) => S.loft(span(-width,width).map(x=>{
    const v=y+bend*(1-smooth(.05,width,Math.abs(x)));
    const w=projection-.009*(x/width)**2;
    return [[-h/2,depth],[-h/2,w-.014],[-h*.33,w-.004],[0,w],[h*.32,w-.002],
      [h/2,w-.012],[h/2,depth]].map(([a,b])=>face(x,v+a,b));
  }));
  put('NAMEPLATE',rail(.535,1.185,.137,-.08,.012),'dark');
  const ribs = new Shape(), wings = new Shape(), lips = new Shape();
  for (let j=0;j<pick(7,4,3);j++) {
    const y=1.139+j*.088/(pick(7,4,3)-1);
    ribs.add(S.loft(span(.344,.528).map(x=>[[-.003,.006],[0,.019],[.003,.015],[.003,.006]]
      .map(([a,b])=>face(x,y+a,b)))));
  }
  put('RIBS',pair(ribs),'steel','metal');
  for (let i=0;i<5;i++) {
    const half=.439+i*.019, height=.948+i*.037;
    wings.add(rail(half,height,.015,-.08,.012,.006));
    lips.add(S.sheet(span(-half,half).map(x=>{
      const y=height+.006*(1-smooth(.05,half,Math.abs(x)));
      const w=.012-.009*(x/half)**2;
      return [face(x,y-.006,w-.002),face(x,y-.003,w+.003),face(x,y+.001,w+.003)];
    }),{out}));
  }
  put('BLADES',wings,'chrome','metal',{uv:(p,n)=>spot(n[1]>.55?'iron':'chrome')(p)});
  put('BLADE_EDGES',lips,'polish','metal');
  const letters = L.text('RAM',{height:.115,wide:1.5,bold:1.36,gap:.42,detail});
  const size=L.size(letters);
  put('RAM',L.solid(letters,.023,{bevel:.004,place:([x,y,w])=>face(x*.628/(size.x1-size.x0),1.185+y,.009+w)}),
    'chrome','metal',{uv:(p,n)=>spot(n[2]<-.94?'alloy':'chrome')(p)});

  const opening = rounded([[-.395,.827,.02],[.395,.827,.02],[.446,.877,.026],[-.446,.877,.026]],steps);
  const apron = [[-.534,.805],[.534,.805],[.534,.947],[-.534,.947]];
  paint('APRON',P.fill(apron,grid(-.53,.53,32),[],(x,y)=>face(x,y,-.036),{holes:[opening],out}));
  put('INTAKE',band(opening,face,[[0,-.059],[0,-.026],[.004,-.021],[.011,-.021],[.014,-.059]]),'chrome','metal');
  grilleMesh(inset(opening,.01),face,-.056);

  const shells = new Shape(), trim = new Shape(), glass = new Shape(), projectors = new Shape();
  const drl = new Shape(), amber = new Shape(), optics = new Shape();
  const upper = rounded([[.587,1.098,.014],[.935,1.086,.016],[.973,1.111,.016],
    [.966,1.156,.015],[.863,1.173,.021],[.602,1.184,.016]],steps);
  const lower = rounded([[.56,.927,.018],[.845,.921,.024],[.919,.951,.026],
    [.925,1.053,.022],[.586,1.071,.019]],steps);
  const head = (x,y,w=0)=>face(x,y,w-.063);
  for (const o of [upper,lower]) {
    shells.add(panel(inset(o,.006),head,-.055));
    shells.add(band(o,head,[[0,-.058],[0,.002],[.004,.008],[.009,.008],[.014,.003],[.014,-.058]]));
    glass.add(band(o,head,[[.008,.005],[.011,.009],[.015,.006],[.015,-.002],[.008,-.002]]));
  }
  trim.add(band(upper,head,[[0,-.013],[0,.006],[.003,.011],[.007,.01],[.009,.004],[.009,-.013]]));
  const seam = span(.539,.8025).map(x=>{
    const z=truck.hoodEdge(x);
    return [x,truck.hood(x,z)-.008,z-.009];
  });
  // The shoulder turns across the lamp. Its outer end stands much farther back.
  const start=f-.557;
  const wing=line(1,0,pick(18,10,6)).map(t=>{
    const x=truck.fender(start,lerp(truck.shoulder(start),truck.gap(start,.8025),t))[0];
    const z=lerp(start,truck.hoodEdge(x),smooth(0,1,t));
    const [u,y]=truck.fender(z,lerp(truck.shoulder(z),truck.gap(z,.8025),t));
    return [u,y-.023,z-.011];
  });
  const bridge = [...seam,...wing.slice(1)].map(([x,y,z])=>{
    const high=1.186-.031*smooth(.74,.97,x);
    const front=head(x,high-.01,.004);
    const edge=head(x,high,.002);
    const end=[x,Math.max(y,high+.005),z+.009];
    return [front,edge,S.mix(edge,end,.55),end];
  });
  paint('HEADER',pair(P.net(bridge,[0,1,-1])));
  const joint=bridge.map(row=>[row[3],S.add(row[3],[0,-.011,.034])]);
  put('HEADER_SEAL',pair(P.net(joint,[0,1,-1])),'black');
  const cheek = span(.531,.958).map(x=>[.812,.86,.917,.969,1.076,1.143].map(y=>{
    const w=lerp(-.036,-.124,smooth(.532,.568,x));
    return face(x,y,w+.033*smooth(.907,.958,x));
  }));
  paint('CHEEK',pair(P.net(cheek,out)));
  const side = line(.833,1.151,12).map(y=>{
    const x=truck.side(y,start);
    return [head(.932,y,-.045),head(.958,y,-.028),[x-.005,y,start-.01],[x,y,start]];
  });
  paint('RETURNS',pair(P.net(side,[1,0,-1])));
  const strip = (pts,r,w) => tube(S.curve(pts,pick(5,3,1)).map(p=>head(...p,w)),r,{seg:pick(12,8,5),up:[0,0,1]});
  const brow=span(.594,.924).map(x=>{
    const y=1.085-.012*smooth(.65,.925,x);
    return [[-.012,-.047],[-.009,-.018],[-.004,.002],[.008,.002],[.011,-.03],[.013,-.047]]
      .map(([a,b])=>head(x,y+a,b));
  });
  paint('DIVIDER',pair(S.loft(brow)));
  put('DIVIDER_EDGE',pair(strip([[.594,1.086],[.726,1.084],[.855,1.078],[.911,1.074]],.003,.004)),'polish','metal');
  const guide=[[.612,1.165],[.755,1.159],[.858,1.154],[.898,1.15],[.937,1.144]];
  const path=S.curve(guide,pick(5,3,1));
  drl.add(S.loft(path.map(([x,y])=>[[-.006,-.018],[-.006,.002],[-.004,.005],
    [.005,.005],[.006,.002],[.006,-.018]].map(([v,w])=>head(x,y+v,w)))));
  trim.add(strip([[.577,.931],[.771,.927],[.844,.931],[.882,.948]],.003,.01));
  const facets = new Shape();
  if (detail!=='far') for (let i=0;i<8;i++) {
    const x=.895+i*.0065;
    facets.add(tube([head(x,1.11,-.013),head(x,1.132,-.013)],.0017,{seg:6}));
  }
  put('FACETS',pair(facets),'amber','metal');
  const marker = rounded([[.885,1.104,.006],[.938,1.101,.009],[.958,1.116,.008],
    [.951,1.139,.008],[.894,1.136,.005]],steps);
  amber.add(panel(marker,head,-.017));
  const edgeTrim = new Shape();
  for (let i=0;i<3;i++) {
    const x=.646+i*.082, y=1.126-.003*i;
    const o=rect(x,y,.039,.031,.006);
    optics.add(band(o,head,[[0,-.052],[0,-.013],[.003,-.008],[.006,-.013],[.006,-.052]]));
    edgeTrim.add(band(inset(o,.004),head,[[0,-.018],[0,-.011],[.002,-.009],[.003,-.018]]));
    projectors.add(panel(inset(o,.009),head,-.019));
  }
  // Only the thin edges of the optics catch the sun through the smoked lens.
  const prisms=new Shape();
  for (const y of [.974,1.019]) {
    const row=span(.606,.88).map(x=>{
      const v=y-.012*(x-.606)/.274;
      return [[-.009,-.052],[-.009,-.032],[-.005,-.028],[.005,-.028],[.009,-.032],[.009,-.052]]
        .map(([a,b])=>head(x,v+a,b));
    });
    optics.add(S.loft(row));
    for (let i=0;i<10;i++) {
      const x=.621+i*.027, v=y-.012*(x-.606)/.274;
      prisms.add(panel(rect(x,v,.019,.006,.002),head,-.024));
    }
  }
  put('LAMP_CASINGS',pair(shells),'dark');
  put('LAMP_EDGES',pair(trim),'chrome','metal');
  put('LAMP_INSERTS',pair(optics),'black');
  put('PRISMS',pair(prisms),'iron','metal');
  put('PROJECTOR_TRIM',pair(edgeTrim),'polish','metal');
  put('HEAD_COVERS',pair(glass),'black','glass');
  lamp('RUNNING',drl,'white','fog');
  lamp('MARKER',amber,'ledAmber','side');
  lamp('PROJECTORS',projectors,'ledCream','head');

  const inlet=rect(0,.632,.81,.137,.025), recess=rect(.501,.62,.155,.148,.035);
  const fog=rounded([[.628,.588,.025],[.871,.589,.025],[.88,.725,.027],[.645,.735,.024]],steps);
  const holes=[inlet,...[recess,fog].flatMap(o=>[o,o.map(([x,y])=>[-x,y])])];
  const outline=[[-.942,.445],[.942,.445],[.942,.806],[-.942,.806]];
  const bow=(x,y)=>bump(x,y,-.015*(1-smooth(.44,.58,y))-.018*smooth(.76,.81,y));
  const shield=P.fill(outline,grid(-.94,.94,pick(72,42,22)),[.465,.49,.52,.74,.78],bow,{out,holes});
  for (const [a,b] of edges(shield)) {
    if (Math.abs(a[0])>.941 || a[1]<.446 || a[1]>.805) continue;
    const deep=p=>S.add(point(p),[0,0,.06]);
    shield.quad(point(b),point(a),deep(a),deep(b));
  }
  const width=span(-.942,.942);
  shield.add(P.net(width.map(x=>[bow(x,.806),bump(x,.817,-.031),bump(x,.82,-.087),bump(x,.844,-.109),bump(x,.856,-.158)]),up));
  shield.add(P.net(width.map(x=>[bow(x,.445),bump(x,.424,-.046),bump(x,.419,-.14)]),[0,-1,0]));
  const wrap=line(.445,.806,12).map(y=>[bow(.942,y),bump(.961,y,-.016),bump(.974,y,-.023),
    [truck.side(y,f-.557),y,f-.557]]);
  shield.add(pair(P.net(wrap,[1,0,-1])));
  for (const [row,dir] of [[wrap[0],-1],[wrap.at(-1),1]]) {
    shield.add(pair(P.net([row,row.map(([x,y,z])=>[x-.018,y+.012*dir,z+.018]),
      row.map(([x,y,z])=>[x-.062,y+.012*dir,z+.026])],[0,dir,0])));
  }
  paint('BUMPER',shield);
  put('AIR_DAM',S.loft(width.map(x=>[[.424,-.046],[.413,.008],[.382,.016],[.365,.009],
    [.362,-.104],[.421,-.135]].map(([y,w])=>bump(x,y,w)))),'black');
  const black=new Shape(), bezels=new Shape(), lights=new Shape();
  for (const o of [inlet,recess,fog]) {
    const edge=band(o,bump,[[0,-.059],[0,.001],[.005,.006],[.012,.003],[.019,-.023],[.02,-.058]]);
    black.add(o===inlet?edge:pair(edge));
    if (o!==inlet) black.add(pair(panel(inset(o,.011),bump,-.055)));
  }
  grilleMesh(inset(inlet,.012),bump,-.045);
  const sensors=new Shape();
  for (const x of [.703,.808]) {
    const place=S.chain(S.turn('y',74),S.move(...bump(x,.66,-.031)));
    bezels.add(lathe([[-.018,.048],[.009,.048],[.017,.044],[.019,.036],[.01,.033]],seg,{place}));
    lights.add(lathe([[.01,.033],[.018,.026],[.023,.015],[.024,0]],seg,{place}));
    if (detail!=='far') bezels.add(lathe([[.014,.035],[.02,.034],[.022,.031],[.02,.028]],seg,{place}));
    sensors.add(lathe([[-.008,.015],[.001,.015],[.003,.011],[.003,0]],seg,
      {place:S.chain(S.turn('y',74),S.move(...bump(x,.512)))}));
  }
  put('FOG_RINGS',pair(bezels),'chrome','metal');
  lamp('FOGS',lights,'ledCream','fog');
  put('SENSORS',pair(sensors),'dark');
  put('FOG_BORDERS',pair(band(fog,bump,[[.007,.003],[.009,.009],[.014,.009],[.016,.003]])),'polish','metal');
  const hook = S.curve([[.466,.62,-.063],[.466,.62,.04],[.477,.62,.064],[.507,.62,.073],
    [.536,.62,.056],[.537,.62,-.06]],pick(5,3,1)).map(p=>bump(...p));
  put('HOOKS',pair(tube(hook,.017,{seg,flat:[1,1.3],up})),'black','metal');
  put('SOCKETS',pair([.466,.537].map(x=>lathe([[-.018,.025],[.012,.025],[.016,.022],[.016,.018]],seg,
    {place:S.chain(S.turn('y',90),S.move(...bump(x,.62,-.045)))}))),'iron','metal');
  put('RECESSES',black,'glossBlack');
  put('MESH',mesh,'trim','metal');
  put('BACKING',backing,'black');
  const at=S.frame([0,.632,nose-.018],[1,0,0],up,out);
  put('PLATE_MOUNT',box(.324,.169,.055,{bevel:.006,place:S.chain(S.move(0,0,-.026),at)}),'black');
  put('PLATE',plate(roundRect(.303,.151,.011,steps),.004,{place:at}),'number');
  const words=L.text(truck.plate,{height:.058,wide:.8,bold:.92,detail});
  const bounds=L.size(words);
  put('PLATE_TEXT',L.solid(words,.004,{place:S.chain(S.scale(.256/(bounds.x1-bounds.x0),1,1),S.move(0,0,.004),at)}),'black');
  put('PLATE_BOLTS',pair(plate(S.circle(.006,seg),.005,{place:S.chain(S.move(.127,.058,.004),at)})),'steel','metal');
  return list;
};
