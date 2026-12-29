// The cabin of the green Eclipse, in car space and metres. The game turns the
// steering wheel on a node of its own. Pictures for small printed faces: decals.js.
'use strict';
const S = require('../../delorean/textures/shapes');
const { spot, cell: swatch, SIZE } = require('../../delorean/textures/sheet');
const { inside } = require('../paint');
const { WEAVE, cells, LOWER } = require('./decals');
const { TAU, Shape, range, lerp, smooth, curve, loft, box, tube, lathe, plate, roundRect, rounded, circle,
  turn, move, chain, mirror, sheet, part, unit, add, sub, mul, dot, cross, len, frame, ccw, inset, triangles } = S;

// ---- tools ---------------------------------------------------------------------------------------------------------
// A smooth function through rows of [t, a, b, ...]. Beyond the ends it goes on straight.
function spline(list) {
  const rows=list.slice().sort((a,b)=>a[0]-b[0]), last=rows.length-1, slope=rows.map((_,i)=>{
    const a=rows[Math.max(0,i-1)], b=rows[Math.min(last,i+1)];
    return a.map((v,k)=>(b[k]-v)/(b[0]-a[0]));
  });
  return t => {
    let i=0;
    while (i<last-1 && t>rows[i+1][0]) i++;
    const a=rows[i], b=rows[i+1], h=b[0]-a[0], u=(t-a[0])/h;
    if (u<0||u>1) { const e=u<0?i:i+1; return rows[e].slice(1).map((v,k)=>v+slope[e][k+1]*(t-rows[e][0])); }
    const p=1-u, A=(1+2*u)*p*p, B=u*p*p*h, C=u*u*(3-2*u), D=-u*u*p*h;
    return a.slice(1).map((v,k)=>A*v+B*slope[i][k+1]+C*b[k+1]+D*slope[i+1][k+1]);
  };
}
const near2 = (a,b) => Math.abs(a[0]-b[0])<1e-9 && Math.abs(a[1]-b[1])<1e-9;
const side = (a,b,c) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);

// Cuts a flat outline with holes into triangles. Every hole is joined to the
// outline by the shortest free bridge, then corners are cut off one by one.
function fillIn(outline, holes) {
  let loop=ccw(outline).slice();
  const rings=holes.map(h=>ccw(h).slice().reverse()), left=rings.slice();
  while (left.length) {
    const edges=[loop,...left].flatMap(r=>r.map((p,i)=>[p,r[(i+1)%r.length]]));
    let best=null;
    left.forEach((ring,k)=>ring.forEach((h,j)=>loop.forEach((p,i)=>{
      const d=Math.hypot(h[0]-p[0],h[1]-p[1]);
      if (best && d>=best.d) return;
      if (edges.some(([a,b])=>!near2(a,p)&&!near2(b,p)&&!near2(a,h)&&!near2(b,h)
        && side(p,h,a)*side(p,h,b)<=0 && side(a,b,p)*side(a,b,h)<=0)) return;
      best={d,k,i,j};
    })));
    const [ring]=left.splice(best.k,1);
    loop=[...loop.slice(0,best.i+1),...ring.slice(best.j),...ring.slice(0,best.j+1),...loop.slice(best.i)];
  }
  const out=[];
  while (loop.length>3) {
    const n=loop.length, bent=loop.filter((p,i)=>side(loop[(i+n-1)%n],p,loop[(i+1)%n])<=1e-13);
    let best=-1, score=-1;
    for (let i=0;i<n;i++) {
      const a=loop[(i+n-1)%n], b=loop[i], c=loop[(i+1)%n], k=side(a,b,c);
      if (k<=1e-13) continue;
      const q=k/Math.max((a[0]-b[0])**2+(a[1]-b[1])**2,(c[0]-b[0])**2+(c[1]-b[1])**2,(a[0]-c[0])**2+(a[1]-c[1])**2);
      if (q<=score) continue;
      if (bent.some(p=>!near2(p,a)&&!near2(p,b)&&!near2(p,c)&&side(a,b,p)>=-1e-13&&side(b,c,p)>=-1e-13&&side(c,a,p)>=-1e-13)) continue;
      best=i; score=q;
    }
    if (best>=0) out.push([loop[(best+n-1)%n],loop[best],loop[(best+1)%n]]);
    loop.splice(best<0?loop.findIndex((p,i)=>side(loop[(i+n-1)%n],p,loop[(i+1)%n])<=1e-13):best,1);
  }
  out.push(loop);
  return out.filter(t=>side(...t)>1e-14);
}

// The pieces inside one field of the grid, joined to one area again. Points
// that only came from the cutting go, so every whole field is two triangles.
function joined(pieces, corners) {
  const key=p=>Math.round(p[0]*1e7)+','+Math.round(p[1]*1e7), edges=new Map(), next=new Map(), rings=[];
  for (const poly of pieces) poly.forEach((p,i)=>{
    const q=poly[(i+1)%poly.length], a=key(p), b=key(q);
    if (a===b) return;
    if (edges.has(b+'|'+a)) edges.delete(b+'|'+a); else edges.set(a+'|'+b,[p,q]);
  });
  for (const [k,[p,q]] of edges) { const a=k.split('|')[0]; if (next.has(a)) return null; next.set(a,[p,key(q)]); }
  while (next.size) {
    const ring=[]; let at=next.keys().next().value;
    while (next.has(at)) { const [p,to]=next.get(at); next.delete(at); ring.push(p); at=to; }
    rings.push(ring.filter((p,i)=>corners.has(key(p))||Math.abs(side(ring[(i+ring.length-1)%ring.length],p,ring[(i+1)%ring.length]))>1e-11));
  }
  const outer=rings.filter(r=>r.length>2&&S.ccw(r)===r), holes=rings.filter(r=>r.length>2&&S.ccw(r)!==r);
  return outer.length===1?fillIn(outer[0],holes):holes.length?null:outer.flatMap(r=>fillIn(r,[]));
}

// Lays a flat area on a curved surface: surface(a, b) gives the point. The area
// is cut along the lines `as` and `bs`, so that it can follow the curve, and the
// normals come from the surface itself, not from the cut triangles.
class Skin {
  constructor(outline, holes, as, bs, surface, { out=[0,1,1], uv=null }={}) {
    this.positions=[]; this.normals=[]; this.uvs=[]; this.indices=[];
    const known=new Map(), h=1e-4, lines=(from,at)=>typeof at==='number'?range(400,i=>(Math.floor(from/at)+i)*at):at;
    const cut=(polys,k,at)=>polys.flatMap(poly=>{
      const lo=Math.min(...poly.map(p=>p[k])), hi=Math.max(...poly.map(p=>p[k])), pieces=[];
      let rest=poly;
      for (const v of lines(lo,at)) {
        if (v<=lo+1e-7) continue;
        if (v>=hi-1e-7) break;
        const low=[], high=[];
        rest.forEach((p,i)=>{
          const q=rest[(i+1)%rest.length], a=p[k]-v, b=q[k]-v;
          if (a<=1e-9) low.push(p);
          if (a>=-1e-9) high.push(p);
          if (a<-1e-9&&b>1e-9||a>1e-9&&b<-1e-9) {
            const t=a/(a-b), m=[lerp(p[0],q[0],t),lerp(p[1],q[1],t)];
            m[k]=v; low.push(m); high.push(m);
          }
        });
        if (low.length>2) pieces.push(low);
        rest=high;
        if (rest.length<3) return pieces;
      }
      return [...pieces,rest];
    });
    const normal=(a,b)=>unit(cross(sub(surface(a+h,b),surface(a-h,b)),sub(surface(a,b+h),surface(a,b-h))));
    const centre=poly=>poly.reduce((s,p)=>[s[0]+p[0]/poly.length,s[1]+p[1]/poly.length],[0,0]);
    const corners=new Set([outline,...holes].flat().map(p=>Math.round(p[0]*1e7)+','+Math.round(p[1]*1e7))), fields=new Map();
    for (const poly of cut(cut(fillIn(outline,holes),0,as),1,bs)) {
      const m=centre(poly), id=[as,bs].map((at,k)=>typeof at==='number'?Math.floor(m[k]/at):at.filter(v=>v<m[k]).length).join();
      if (!fields.has(id)) fields.set(id,[]);
      fields.get(id).push(poly);
    }
    const polys=[...fields.values()].flatMap(list=>(joined(list,corners)||list).map(poly=>Object.assign(poly,{mid:centre(list[0])})));
    let facing=0;
    for (const p of polys) { const [a,b]=p[0]; facing+=dot(normal(a,b),typeof out==='function'?out(surface(a,b)):out); }
    const sign=facing<0?-1:1;
    for (const poly of polys) {
      const mid=poly.mid, ids=poly.map(([a,b])=>{
        const T=uv?uv(a,b,mid):null, key=[a.toFixed(6),b.toFixed(6),...(T||[]).map(v=>v.toFixed(5))].join();
        if (!known.has(key)) {
          known.set(key,this.positions.length/3);
          const P=surface(a,b);
          this.positions.push(...P); this.normals.push(...mul(normal(a,b),sign)); this.uvs.push(T||P);
        }
        return known.get(key);
      });
      for (let i=1;i<ids.length-1;i++) {
        if (side(poly[0],poly[i],poly[i+1])<1e-12) continue;
        this.indices.push(ids[0],...(sign>0?[ids[i],ids[i+1]]:[ids[i+1],ids[i]]));
      }
    }
  }
  mirrored() {
    const m=Object.create(Skin.prototype), flip=a=>a.map((v,i)=>i%3?v:-v);
    m.positions=flip(this.positions); m.normals=flip(this.normals);
    m.uvs=this.uvs.map(t=>t.length===3?mirror(t):t); m.indices=[];
    for (let i=0;i<this.indices.length;i+=3) m.indices.push(this.indices[i],this.indices[i+2],this.indices[i+1]);
    return m;
  }
}

// Line letters, 4 wide and 6 high, as in the pictures: strokes of two-digit points.
const LETTERS = { ...LOWER, D:'06003041453606', E:'40000646 0333', H:'0006 4046 0343', K:'0006 400346', L:'000646', N:'06004640', T:'0040 2026',
  U:'000516364540', X:'0046 4006', '/':'4006', 0:'103041453616050110', 1:'112026', 2:'01103041420646', 3:'01103041423313 334445361605', 4:'36300444',
  5:'400003334445361605', 6:'4130100105163645443303', 7:'004016', 8:'103041423313020110 1304051636454433',
  A:'0602204246 0444', B:'06003041423303 3344453606', C:'4130100105163645', F:'400006 0333', G:'41301001051636454323',
  I:'2026', M:'0600234046', O:'103041453616050110', P:'06003041423303', R:'06003041423303 2346',
  S:'413010010213334445361605', '.':'1616' };
// Letters as flat strips in the plane, x to the reader's right, centred.
function words(text, height, weight=.17) {
  const u=height/6, w=height*weight/2, all=new Shape(), width=text.length*5.6-1.6;
  [...text].forEach((ch,n)=>{
    for (const line of (LETTERS[ch]||'').split(' ').filter(Boolean)) {
      const p=line.match(/../g).map(q=>[(n*5.6+ +q[0]-width/2)*u,(3-q[1])*u]);
      for (let i=0;i<p.length-1;i++) {
        const [a,b]=[p[i],p[i+1]], l=Math.hypot(b[0]-a[0],b[1]-a[1])||1, d=l>1e-9&&(a[0]!==b[0]||a[1]!==b[1])?[(b[0]-a[0])/l,(b[1]-a[1])/l]:[1,0];
        const e=w*.55, q=(p,k,s)=>[p[0]+d[0]*e*k-d[1]*w*s,p[1]+d[1]*e*k+d[0]*w*s,0];
        all.quad(q(a,-1,-1),q(b,1,-1),q(b,1,1),q(a,-1,1));
      }
    }
  });
  return all;
}
const flat = (outline,w=0) => { // a flat face seen from +w
  const o=ccw(outline), s=new Shape();
  for (const t of triangles(o)) s.tri(...t.map(i=>[o[i][0],o[i][1],w]));
  return s;
};
// A half round bead on a surface, along a line. up: where its back points to, one
// direction or one per point. Its open side lies on the surface and is never seen.
function bead(points, up, r, steps=3, closed=true) {
  const n=points.length, many=Array.isArray(up[0]), s=new Shape(), rows=points.map((p,i)=>{
    const D=sub(points[closed?(i+1)%n:Math.min(n-1,i+1)],points[closed?(i+n-1)%n:Math.max(0,i-1)]), U=unit(many?up[i]:up), W=unit(cross(D,U));
    return range(steps+1,k=>{ const t=Math.PI*k/steps; return add(p,add(mul(W,r*Math.cos(t)),mul(U,r*Math.sin(t)))); });
  });
  for (let i=0;i<(closed?n:n-1);i++) for (let k=0;k<steps;k++) s.quad(rows[i][k],rows[(i+1)%n][k],rows[(i+1)%n][k+1],rows[i][k+1]);
  return s;
}

// Colours the shared picture does not have. The game smooths between its
// pixels, so a point on the border of two or four plain fields shows their mix.
const border = (x,y) => () => [x/SIZE,y/SIZE];
const [redX,redY]=swatch('cable'), [greyX,greyY]=swatch('underbody'), [goldX,goldY]=swatch('canGlass'), [ventX,ventY]=swatch('vent');
const CLOTH = {
  redCloth: border(redX+.12,redY+32), // strap and cable: the dark red-brown cushion
  greyCloth: border(greyX-.12,greyY+.34), // number, underbody and a little copper: warm light grey
  agedGold: border(goldX,goldY+32), // brassCan and canGlass: polished bronze
  spokes: border(ventX,ventY+32) // tubeGlass and vent: brushed brown metal
};
const finishOf = name => CLOTH[name]||spot(name);

function interior() {
  const pick = (detail,a,b,c) => detail==='near'?a:detail==='mid'?b:c;
  // geometry: shapes, skins or lists of both.
  function piece(name, geometry, finish, { crease=40, uv, ...extra }={}) {
    const list=[geometry].flat(Infinity), printed=finish==='paint', plain=printed?()=>[.5,.5]:finishOf(finish);
    const out=part(name,printed?'paint':'interior',new Shape().add(list.filter(g=>g instanceof Shape)),
      { crease, uv:uv||plain, slot:'INTERIOR', ...extra });
    for (const skin of list.filter(g=>g instanceof Skin)) {
      const base=out.positions.length/3;
      out.positions.push(...skin.positions); out.normals.push(...skin.normals);
      for (const t of skin.uvs) out.uvs.push(...(t.length===3?plain(t):t));
      for (const i of skin.indices) out.indices.push(base+i);
    }
    return out;
  }
  const pair = shape => [shape].flat(Infinity).flatMap(s=>[s,s instanceof Skin?s.mirrored():s.map(mirror)]);
  const block = (w,h,d,x,y,z,bevel=.008,steps=2) =>
    box(w,h,d,{bevel:Math.min(bevel,w/3,h/3,d/3),steps,place:move(x,y,z)});
  const panel = (w,h,r,depth,place,steps=2) =>
    plate(roundRect(w,h,r,steps>1?4:2),depth,{bevel:Math.min(depth/2,.003),steps,place});
  const pipe = (points,radius,seg=8) => tube(points,radius,{seg});
  const loop = (points,radius,seg=6) => tube(points,radius,{seg,closed:true});
  const wheelAt = [.320,.71074,-.42361], lean = turn('x',-30), onColumn = p => add(lean(p),wheelAt);
  const glows = { lamp:'glow' }; // lit together with the side lamps

  // ---- the face of the dashboard --------------------------------------------------------------------------------
  // x across, q down the face: its height on the upright part. Below that the
  // face bends over and becomes the top of the console between the seats.
  const profile=spline([[.90,.90,-.595],[.71,.71,-.50],[.60,.60,-.445],[.56,.56,-.425],[.53,.532,-.4085],[.50,.508,-.384],
    [.47,.4895,-.354],[.44,.477,-.322],[.40,.4665,-.279],[.34,.458,-.212],[.28,.4535,-.145],[.20,.449,-.055],[.10,.444,.057],[0,.440,.17]]);
  const ease = t => t<=-.05?0:t>=.05?t:(t+.05)**2/.2;
  const face = (x,q) => {
    const [y,z]=profile(q), k=smooth(.42,.56,q);
    // The centre part turns towards the driver, the outer end follows the door.
    return [x,y,z+k*(.22*ease(.15-x)-.30*ease(x-.50))];
  };
  // A place on the face: x to the car's left, y up along the face, z out of it.
  const on = (x,q,lift=0) => {
    const h=.001, U=unit(sub(face(x+h,q),face(x-h,q))), N=unit(cross(U,sub(face(x,q+h),face(x,q-h))));
    return frame(add(face(x,q),mul(N,lift)),U,cross(N,U),N);
  };
  const reader = (...a) => chain(mirror,on(...a)); // the same with x to the driver's right, for letters
  const lifted = lift => (x,q) => on(x,q,lift)([0,0,0]);
  const outlineOn = (x,q,shape) => { const f=on(x,q); return shape.map(([a,b])=>{ const p=f([a,b,0]); return [p[0],p[1]]; }); };
  const lineOn = (outline,lift) => outline.map(([x,q])=>on(x,q,lift)([0,0,0]));
  // Beads on the face, and on any flat frame.
  const faceBead = (outline,r,steps) => bead(lineOn(outline,0),outline.map(([x,q])=>{ const f=on(x,q); return sub(f([0,0,1]),f([0,0,0])); }),r,steps);
  const flatBead = (outline,place,r,steps,lift=0) => bead(outline.map(([a,b])=>place([a,b,lift])),sub(place([0,0,1]),place([0,0,0])),r,steps);

  // Edge of the leather, from the driver's door up over the dials, on over the
  // vents and down the far side of the stack. Per row: the edge (x, q), where
  // the leather ends, which way it runs there, and how it leaves the edge.
  const EDGE=[
    [0,  .560,.600, .685,.592,-.508,  1,0,-.3,  .1],
    [1,  .567,.660, .686,.660,-.540,  1,0,-.3,  .1],
    [2,  .566,.720, .687,.725,-.574,  1,.05,-.35, .15],
    [3,  .553,.775, .686,.780,-.610,  .8,-.05,-.6, .5],
    [4,  .520,.822, .665,.797,-.680,  .3,-.3,-.9, 1],
    [5,  .465,.854, .56,.800,-.705,  0,-.3,-1, 1.35],
    [6,  .395,.871, .44,.805,-.71,  0,-.3,-1, 1.5],
    [7,  .320,.876, .33,.808,-.71,  0,-.3,-1, 1.5],
    [8,  .245,.869, .235,.810,-.71,  0,-.3,-1, 1.5],
    [9,  .175,.850, .15,.812,-.71,  0,-.3,-1, 1.5],
    [10, .105,.834, .06,.812,-.71,  0,-.3,-1, 1.5],
    [11, .035,.824, -.02,.812,-.71, -.3,-.2,-1, 1.5],
    [12,-.030,.808, -.085,.811,-.71, -1,0,-.1, 1.4],
    [13,-.085,.780, -.135,.822,-.625, -1,.03,-.1, 1.2],
    [14,-.120,.735, -.178,.795,-.530, -1,0,-.25, 1],
    [15,-.138,.685, -.200,.735,-.474, -1,.1,-.35, .9],
    [16,-.142,.630, -.198,.668,-.436, -1,.2,-.45, .85],
    [17,-.136,.580, -.178,.607,-.408, -1,.3,-.6, .8],
    [18,-.122,.525, -.150,.548,-.378, -1,.55,-.8, .8]
  ];
  const TURN=12; // from here on the leather runs on into the passenger's side
  const edgeAt=spline(EDGE), edgeXY=t=>edgeAt(t).slice(0,2);
  const along=spline([[12,0],[13,.2],[14,.42],[15,.60],[16,.76],[17,.9],[18,1]]);
  // The passenger's side: s runs from the windscreen down to the lower lip.
  const pad=spline([[0,.811,-.71],[.2,.822,-.638],[.42,.807,-.562],[.6,.762,-.514],[.76,.702,-.490],[.9,.645,-.483],[1,.612,-.492]]);
  const passenger=(x,s)=>{
    const [y,z]=pad(s), end=smooth(-.56,-.70,x), middle=smooth(-.40,-.20,x);
    return [x,y-.022*middle*s*s-.008*end,z+.012*middle*s-.05*end*smooth(0,.3,s)];
  };
  const inward=(t)=>{ // leather edge: place, way out of the face, way off the edge
    const h=.02, [x,q]=edgeXY(t), a=edgeXY(t-h), b=edgeXY(t+h), l=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const f=on(x,q), O=f([0,0,0]), N=sub(f([0,0,1]),O), T=sub(face(...b),face(...a));
    return { O, N, B:mul(unit(cross(T,N)),l>0?1:-1) };
  };
  function leatherRow(t,passengerSide,detail) {
    const row=edgeAt(t), { O,N,B }=inward(t), D=unit(row.slice(5,8)), end=row.slice(2,5);
    const G=unit(sub(B,mul(N,row[8]))), base=add(O,mul(N,.0045)), r=.007, out=[];
    if (detail!=='far') out.push(add(O,mul(N,-.002)));
    for (const a of pick(detail,[0,.5,1,1.57],[0,1.57],[0])) out.push(add(base,add(mul(N,r*Math.sin(a)),mul(G,r*(1-Math.cos(a))))));
    const L=out.at(-1), m=len(sub(end,L));
    for (const u of pick(detail,[.07,.16,.28,.42,.56,.7,.85,1],[.12,.3,.55,.8,1],[.35,.7,1])) {
      const p=1-u, A=(1+2*u)*p*p, B1=u*p*p, C=u*u*(3-2*u), E=-u*u*p;
      out.push(add(add(mul(L,A),mul(G,B1*m*1.05)),add(mul(end,C),mul(D,E*m))));
    }
    if (!passengerSide) return out;
    const s=along(t), xs=pick(detail,[-.26,-.33,-.42,-.52,-.60,-.65,-.69],[-.26,-.40,-.58,-.69],[-.30,-.69]);
    return [...out,...curve([end,...xs.map(x=>passenger(x,s))],pick(detail,3,2,1)).slice(1)];
  }
  function leather(detail) {
    const n=pick(detail,3,2,1), first=range(TURN*n+1,i=>leatherRow(i/n,false,detail));
    const second=range(6*n+1,i=>leatherRow(TURN+i/n,true,detail)), under=(row,z)=>row.map(p=>add(p,[0,.004,z]));
    return [sheet([under(first[0],-.03),...first],{out:[.2,.6,.7]}), sheet([...second,under(second.at(-1),-.03)],{out:[0,.6,.7]})];
  }

  // Openings in the carbon trim, as (x, q).
  const CLUSTER=curve([[.478,.655],[.503,.72],[.494,.785],[.455,.833],[.39,.854],[.32,.860],[.245,.853],[.187,.828],[.158,.78],[.150,.72],[.163,.668],[.22,.652],
    [.32,.655],[.42,.648]],3,true);
  const VENTS=rounded([[.071,.709,.012],[.074,.807,.02],[.0,.797,.05],[-.045,.780,.04],[-.0765,.750,.03],[-.0795,.7105,.012]],3);
  const DIALS=[[.078,.659,.0305],[.0125,.664,.0215],[-.0745,.660,.0305]];
  const SLIDER=[.0005,.6335], PLATE=[.0935,.615,.4985]; // half width, top, bottom
  const bay=(x,top,low,r)=>rounded([[x,top,r],[-x,top,r],[-x,low,r],[x,low,r]],2);
  const BOOT=rounded([[.080,.470,.03],[-.080,.470,.03],[-.084,.38,.05],[-.074,.296,.035],[.074,.296,.035],[.084,.38,.05]],4);
  const carbon=(a,b,mid)=>{ // the weave picture repeats every 48 mm
    const [w,h]=TILE, m=WEAVE.margin/cells.carbon[2], s=(a-Math.floor(mid[0]/w)*w)/w, t=(b-Math.floor(mid[1]/h)*h)/h;
    return inside(false,'carbon',m+s*(1-2*m),m+(1-t)*(1-2*m));
  };
  const TILE=[.048,.043];
  function trimOutline(detail) {
    const n=pick(detail,3,2,1), edge=range(18*n+1,i=>edgeXY(i/n));
    const right=curve([[-.119,.515],[-.112,.47],[-.107,.42],[-.102,.36],[-.092,.302],[-.066,.264],[0,.252]],pick(detail,4,2,1));
    const left=curve([[0,.252],[.066,.264],[.092,.302],[.102,.36],[.107,.42],[.112,.47],[.117,.52],[.124,.565],[.142,.592]],pick(detail,4,2,1)).slice(1);
    return [...edge,...right,...left,[.22,.604],[.32,.611],[.42,.604],[.50,.597]];
  }

  // A vent: opening with walls, louvres across and vanes behind them.
  function vent(place,opening,{ slats=7, vanes=3, depth=.03, thick=.0021 },detail) {
    const near=detail==='near';
    const o=ccw(opening), up=o.map(p=>p[1]), lo=Math.min(...up), hi=Math.max(...up), at=w=>o.map(([a,b])=>[a,b,w]);
    const width=v=>{ const xs=[]; o.forEach((p,i)=>{ const q=o[(i+1)%o.length]; if((p[1]>v)!==(q[1]>v)) xs.push(lerp(p[0],q[0],(v-p[1])/(q[1]-p[1]))); });
      return [Math.min(...xs),Math.max(...xs)]; };
    const hole=[loft([at(0),at(-depth)],{caps:[false,false]}).flip(),flat(o,-depth)].map(s=>s.map(place));
    const bars=[], back=[];
    for (let i=1;i<=slats;i++) {
      const v=lerp(lo,hi,i/(slats+1)), [a,b]=width(v);
      bars.push(tube([[a,v,-.006],[(a+b)/2,v,-.0045],[b,v,-.006]],1,{seg:near?5:4,caps:[false,false],up:[0,1,0],flat:[.0055,thick]}));
    }
    const [l,r]=width((lo+hi)/2);
    if (detail==='near') for (let i=1;i<=vanes;i++) back.push(box(.0016,(hi-lo)*.86,.010,{place:move(lerp(l,r,i/(vanes+1)),(lo+hi)/2,-.024)}));
    return { hole, bars:bars.map(s=>s.map(place)), vanes:back.map(s=>s.map(place)), rim:flatBead(o,place,.0020,near?3:2) };
  }
  const printed = (name,w,h,place) => { // a small picture on a flat rectangle, x to the reader's right
    const s=new Shape(), P=[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]], T=[[0,1],[1,1],[1,0],[0,0]].map(t=>inside(false,name,...t));
    return s.quad(...P.map(([a,b])=>[a,b,0]),...T).map(place);
  };
  const printedDisc = (name,r,place,n=40,hole=0) => {
    const s=new Shape(), T=p=>inside(false,name,.5+p[0]/r/2,.5-p[1]/r/2);
    for (let i=0;i<n;i++) {
      const [a,b]=[i,i+1].map(k=>[Math.cos(k*TAU/n),Math.sin(k*TAU/n)]), q=[[a,hole],[a,1],[b,1],[b,hole]].map(([[c,s],k])=>[c*k*r,s*k*r]);
      if (hole) s.quad(...q.map(p=>[...p,0]),...q.map(T)); else s.tri(...[[0,0],q[1],q[2]].map(p=>[...p,0]),...[[0,0],q[1],q[2]].map(T));
    }
    return s.map(place);
  };
  const spun = (points,n,place) => lathe(points,n).map(([d,u,v])=>[u,v,d]).map(place); // round things standing on a surface
  const thread = (a,b,up,w) => { // one stitch: a strip a little above the leather
    const s=mul(unit(cross(sub(b,a),up)),w), t=mul(unit(up),.0012);
    return new Shape().quad(...[sub(a,s),sub(b,s),add(b,s),add(a,s)].map(p=>add(p,t))).facing(up);
  };
  const cushionKey = (outline,height,place,steps=1) => plate(outline,height,{bevel:height*.5,steps,place});

  function dashboard(detail) {
    const out=[], near=detail==='near', far=detail==='far';
    out.push(piece('DASH_PAD',leather(detail),'gasket',{crease:60}));
    // On to the glass and in under the edge of the bonnet, so that no light comes through there.
    const apron=[[.788,-.655],[.800,-.70],[.804,-.74],[.814,-.80]].map(([y,z])=>[-.66,-.35,0,.35,.66].map(x=>[x,y-.012*smooth(.35,.66,Math.abs(x)),z]));
    const corner=sheet([[[.655,.770,-.585],[.698,.843,-.585]],[[.655,.785,-.66],[.700,.848,-.66]],[[.655,.785,-.72],[.685,.805,-.72]],
      [[.655,.785,-.80],[.680,.796,-.80]]],{out:[-1,1,.2]});
    out.push(piece('DASH_APRON',[sheet(apron,{out:[0,1,.2]}),...pair(corner)],'gasket'));
    const trimHoles=far?[CLUSTER,bay(...PLATE,.006),BOOT]:[CLUSTER,VENTS,...DIALS.map(([x,q,r])=>outlineOn(x,q,circle(r,near?26:16))),
      outlineOn(...SLIDER,roundRect(.064,.0145,.007,3)),bay(...PLATE,.006),BOOT];
    out.push(piece('DASH_TRIM',new Skin(trimOutline(detail),trimHoles,far?.096:TILE[0],far?.086:TILE[1],lifted(0),{uv:carbon}),'paint'));

    // ---- instruments: a black funnel behind the opening, dials at its end ----
    const deep=-.062, middle=[.327,.765], small=([x,q])=>[lerp(middle[0],x,.955),lerp(middle[1],q,.94)];
    const funnel=[lineOn(CLUSTER,-.001),lineOn(CLUSTER.map(p=>p.map((v,i)=>lerp(v,small(p)[i],.35))),-.024),lineOn(CLUSTER.map(small),deep)];
    out.push(piece('DRIVER_BINNACLE',loft(funnel,{caps:[false,false]}).flip(),'black',{crease:60}));
    out.push(piece('GAUGE_FACE',new Skin(CLUSTER.map(small),[],.4,.4,lifted(deep+.001)),'dark'));
    const gauges=[['tach',.412,.7715,.056],['speedo',.2935,.7715,.056],['fuel',.1955,.797,.0215],['temp',.1955,.746,.0215]];
    const faces=[], rings=[];
    for (const [,x,q,r] of gauges) {
      const place=reader(x,q,deep+.004), n=pick(detail,r>.04?36:20,20,12);
      faces.push(flat(circle(r,n)).map(place));
      rings.push(spun([[-.003,r+.0012],[.0018,r+.0012],[.0018,r-.0004],[0,r-.0010]],n,place));
    }
    out.push(piece('DIAL_FACES',faces,'black'),piece('DIAL_RINGS',rings,'gasket'));
    if (!far) {
      const marks=[], needles=[], caps=[], numbers=[], warm=[];
      // Everything printed on the faces is a flat strip just above them: sharp at any distance.
      const mark=(place,a,r1,r2,w)=>flat([[-w/2,r1],[w/2,r1],[w/2,r2],[-w/2,r2]],.0032).map(chain(turn('z',-a),place));
      const band=(place,from,to,r1,r2)=>{
        const n=Math.max(2,Math.round((to-from)/9)), s=new Shape(), p=(i,r)=>{ const a=lerp(from,to,i/n)*TAU/360; return [r*Math.sin(a),r*Math.cos(a),.0016]; };
        for (let i=0;i<n;i++) s.quad(p(i,r1),p(i+1,r1),p(i+1,r2),p(i,r2));
        return s.facing([0,0,1]).map(place);
      };
      const needle=(place,a,r,w,tail)=>needles.push(plate([[-w,-tail],[w,-tail],[w*.35,r],[-w*.35,r]],.0014,
        {bevel:.0005,place:chain(move(0,0,.0044),turn('z',-a),place)}));
      for (const [index,from,sweep,count,step] of [[0,-120,265,8,1],[1,-135,270,8,20]]) {
        const [,x,q,r]=gauges[index], place=reader(x,q,deep+.004);
        for (let i=0;i<=count;i++) {
          const a=from+sweep*i/count, t=a*TAU/360;
          marks.push(mark(place,a,r*.80,r*.95,.0013));
          if (near && i<count) for (let j=1;j<(index?4:5);j++) marks.push(mark(place,a+sweep*j/count/(index?4:5),r*.865,r*.95,.0006));
          const word=words(String(i*step),index?.0072:.0088,.18), R=r*(index?.655:.665);
          numbers.push(word.map(chain(move(R*Math.sin(t),R*Math.cos(t),.0032),place)));
        }
        if (near) {
          if (index) {
            numbers.push(words('MPH',.0055,.15).map(chain(move(0,-r*.36,.0032),place)),words('016651',.0050,.13).map(chain(move(0,-r*.56,.0032),place)));
            warm.push(band(place,-132,132,r*.475,r*.487),words('KM/H',.0042,.15).map(chain(move(0,r*.27,.0032),place)));
            for (let i=0;i<=13;i++) warm.push(mark(place,-132+264*i/13,r*.42,r*.487,.0009));
          } else {
            numbers.push(words('X1000R/MIN',.0040,.15).map(chain(move(-r*.10,-r*.42,.0032),place)));
            warm.push(band(place,from+sweep*6.6/8,from+sweep,r*.865,r*.95));
          }
        }
        needle(place,from+(index?0:.6)*sweep/count,r*.80,.0011,-.012);
        caps.push(spun([[0,.0085],[.0055,.0085],[.0068,.0072],[.0068,0]],near?20:12,place));
      }
      for (const [index,a] of [[2,18],[3,-14]]) {
        const [,x,q,r]=gauges[index], place=reader(x,q,deep+.004);
        needle(place,a,r*.70,.0008,-.004); caps.push(spun([[0,.004],[.0055,.0036],[.0055,0]],near?12:6,place));
        marks.push(band(place,-60,60,r*.80,r*.84),...[-60,-30,0,30,60].map(b=>mark(place,b,r*(b%60?.72:.62),r*.84,.0008)));
        if (near) {
          const [low,high,name]=index===2?['E','F','FUEL']:['C','H','TEMP'], letters=[[low,-.62,.06,.0050],[high,.62,.06,.0050],[name,0,-.55,.0036]];
          numbers.push(...letters.map(([s,u,v,k])=>words(s,k,.16).map(chain(move(r*u,r*v,.0032),place))));
          warm.push(band(place,index===2?-60:42,index===2?-42:60,r*.80,r*.90));
        }
      }
      out.push(piece('DIAL_TICKS',marks,'ledCream',glows),piece('DIAL_NUMBERS',numbers,'ledCream',glows),
        piece('DIAL_NEEDLES',needles,'ledRed',glows),piece('DIAL_CENTRES',caps,'black'));
      if (near) out.push(piece('DIAL_RED',warm,'vermilion'),piece('WARNING_LAMPS',[-.026,-.013,0,.013,.026].map(v=>smallLamp(on(.353,.7715+v,deep+.003))),'smoke'));
    }

    // ---- column ----
    const shroud=(w,h,d,shift=0)=>roundRect(w,h,.03,5).map(([x,y])=>onColumn([x,y+shift,d]));
    out.push(piece('STEERING_COLUMN',loft([shroud(.080,.074,-.043,-.004),shroud(.092,.086,-.047,-.004),shroud(.098,.093,-.06,-.004),shroud(.108,.104,-.13,-.008),
      shroud(.118,.112,-.22,-.012)],{caps:[true,false]}),'black',{crease:50}));
    if (!far) {
      const stalks=[], tips=[];
      for (const s of [-1,1]) {
        const p=curve([[s*.044,.012,-.074],[s*.085,.022,-.073],[s*.128,.037,-.068],[s*.156,.045,-.064]],near?3:2).map(onColumn);
        stalks.push(tube(p,u=>.0052+.0042*smooth(.35,.6,u),{seg:near?8:5}));
        tips.push(tube([p.at(-1),add(p.at(-1),mul(unit(sub(p.at(-1),p.at(-2))),.007))],u=>.0094-.002*u,{seg:near?8:5}));
        stalks.push(spun([[-.012,.017],[.004,.017],[.007,.013],[.007,0]],near?14:8,chain(turn('y',s*90),move(s*.050,.011,-.075),onColumn)));
      }
      out.push(piece('COLUMN_STALKS',stalks,'black'),piece('STALK_TIPS',tips,'lead'));
      // Ignition lock with its worn metal ring, right of the column.
      const lock=chain(turn('y',-14),on(.226,.632,.002));
      out.push(piece('IGNITION_POD',spun([[-.03,.030],[.016,.0275],[.019,.0245],[.019,0]],near?20:12,lock),'black'),
        piece('IGNITION_RING',spun([[.018,.0225],[.0225,.022],[.0235,.0205],[.0222,.0185],[.0215,.0125],[.0205,.012],[.0205,0]],near?22:12,lock),'agedGold'),
        piece('IGNITION_SLOT',[spun([[.0205,.0092],[.0228,.009],[.0235,.008],[.0235,0]],near?12:8,lock),box(.0022,.010,.0012,{place:chain(move(0,0,.0245),lock)})],
          'gasket'));
    }

    // ---- lower panels ----
    const drop=[[-.006,-.012],[-.010,-.002],[-.030,.002],[-.055,-.004],[-.074,-.022],[-.082,-.055],[-.074,-.12],[-.03,-.21]];
    const knee=range(pick(detail,18,9,5),(i,n)=>{
      const x=lerp(.688,.1445,i/(n-1)), [,,z]=face(x,.6), rim=.6+.012*smooth(.2,.12,Math.abs(x-.32));
      return drop.map(([y,d])=>[x,rim+y,z+d]);
    });
    const shelf=[[.002,-.022],[-.012,-.026],[-.020,-.020],[-.060,-.012],[-.105,-.010],[-.125,-.018],[-.138,-.042],[-.140,-.10],[-.11,-.20]];
    const glove=range(pick(detail,18,9,5),(i,n)=>{
      const x=lerp(-.152,-.69,i/(n-1)), [,y,z]=passenger(Math.min(x,-.20),1);
      return shelf.map(([a,b])=>[x,y+a+.006,z+b]);
    });
    out.push(piece('KNEE_PANEL',sheet(knee,{out:[0,-.2,1]}),'gasket',{crease:60}),piece('GLOVE_BOX',sheet(glove,{out:[0,-.2,1]}),'gasket',{crease:60}));

    // ---- centre stack: radio bay, pocket ----
    const [half,top,low]=PLATE, bayEdge=bay(half,top,low,.006), wall=d=>lineOn(bayEdge,d), back=-.012;
    out.push(piece('CENTRE_STACK',[loft([wall(-.001),wall(back)],{caps:[false,false]}).flip(),
      new Skin(bayEdge,far?[]:[bay(.080,.553,.507,.006)],.4,.012,lifted(back))],'gasket'));
    const radio=on(0,.5825,back);
    out.push(piece('STEREO',panel(.178,.0515,.004,.022,radio),'lead'));
    const front=reader(0,.5825,back+.0245);
    out.push(piece('STEREO_FRONT',printed('radio',.1725,.0462,front),'paint'));
    const screen=chain(move(-.0076,.0031,.0022),front);
    out.push(piece('RADIO_SCREEN',flat(roundRect(.0815,.0178,.002,2)).map(screen),'ledBlue',glows));
    if (!far) {
      out.push(piece('RADIO_TEXT',[words('FM1',.0042,.15).map(chain(move(-.0325,.0042,.002),screen)),words('101.1',.0105,.16).map(chain(move(.003,0,.002),screen)),
        words('PRG',.0042,.15).map(chain(move(.0325,-.0035,.002),screen))],'dark'));
      const dial=chain(move(-.0658,.0003,0),front);
      out.push(piece('STEREO_KNOB',[spun([[0,.0135],[.0065,.0132],[.0085,.0118],[.0078,.0075],[.0066,0]],near?32:16,dial)],'lead'),
        piece('STEREO_LIGHT',spun([[.0066,.0062],[.0096,.0058],[.0102,.0045],[.0102,0]],near?20:10,dial),'ledBlue',glows));
      // Rough blank plate below the radio.
      const pocket=bay(.080,.553,.507,.006), p=d=>lineOn(pocket,d);
      out.push(piece('POCKET',loft([p(back),p(back-.009)],{caps:[false,false]}).flip(),'black'),
        piece('POCKET_MAT',new Skin(pocket,[],.4,.012,lifted(back-.009)),'trim'));
    }

    // ---- heater ----
    if (far) {
      out.push(piece('HEATER_DIALS',DIALS.map(([x,q,r])=>spun([[0,r],[.004,r],[.005,0]],10,on(x,q))),'black'));
      out.push(piece('AIR_VENTS',[new Skin(inset(ccw(VENTS),.006),[],.4,.4,lifted(.002)),panel(.066,.148,.026,.004,on(.629,.705,.0125))],'dark'));
      return out;
    }
    const turned=[], wells=[], bars=[], rims=[];
    DIALS.forEach(([x,q,r],i)=>{
      const place=reader(x,q), n=near?26:16, name=['airflow','fan','warmth'][i];
      wells.push(lathe([[0,r],[-.007,r]],n).map(([d,u,v])=>[u,v,d]).facing(p=>[-p[0],-p[1],0]).map(place));
      turned.push(printedDisc(name,r,chain(move(0,0,-.0065),place),n,.56));
      wells.push(spun([[-.0065,r*.60],[-.0005,r*.58],[.0015,r*.53],[.0015,0]],n,place));
      const a=[90,42,-46][i], grip=chain(turn('z',-a),place);
      bars.push(plate(roundRect(r*.30,r*1.62,r*.14,3),.011,{bevel:.0032,steps:near?2:1,place:chain(move(0,0,.001),grip)}));
      rims.push(box(r*.06,r*.46,.0030,{place:chain(move(0,r*.52,.0127),grip)}));
    });
    out.push(piece('HEATER_FACES',turned,'paint'),piece('HEATER_WELLS',wells,'dark'),piece('HEATER_DIALS',bars,'black'),piece('HEATER_MARKS',rims,'number'));
    const slot=roundRect(.064,.0145,.007,3), track=reader(...SLIDER);
    out.push(piece('HEATER_SLIDER',[loft([slot.map(p=>[...p,0]),slot.map(p=>[...p,-.006])],{caps:[false,false]}).flip().map(track),flat(slot,-.006).map(track),
      box(.044,.0024,.001,{place:chain(move(.002,-.0015,-.0045),track)}),panel(.0085,.0095,.002,.012,chain(move(-.019,-.001,-.005),track))],'gasket'));

    // ---- centre vents with the switches beside them ----
    const hub=[-.002,.757], v0=on(...hub), local=([x,q])=>{ // from (x, q) to the flat frame of the vents
      const o=v0([0,0,0]), U=sub(v0([1,0,0]),o), V=sub(v0([0,1,0]),o), d=sub(face(x,q),o); return [dot(d,U),dot(d,V)];
    };
    const openings=[[[.060,.715,.006],[.0615,.8015,.01],[.005,.7935,.008],[.0035,.715,.006]],
      [[-.0035,.715,.006],[-.003,.7925,.008],[-.041,.7765,.016],[-.0625,.7525,.012],[-.064,.7155,.006]]]
      .map(o=>rounded(o.map(([x,q,r])=>[...local([x,q]),r]),3)), holes=[], slats=[], rimsV=[], vanes=[];
    for (const o of openings) { const v=vent(chain(move(0,0,-.003),v0),o,{slats:7,vanes:4},detail); holes.push(...v.hole); slats.push(...v.bars);
      vanes.push(...v.vanes); rimsV.push(v.rim); }
    const frameEdge=ccw(VENTS.map(local)), plane=(a,b)=>v0([a,b,-.003]);
    const housing=[new Skin(frameEdge,openings,.4,.4,plane),loft([frameEdge.map(p=>[...p,0]),frameEdge.map(p=>[...p,-.003])],{caps:[false,false]}).flip().map(v0)];
    const ends=[[.0660,.757,.030],[-.0710,.733,.024]].map(([x,q,h])=>lathe([[-.0024,.0095],[-.0018,.0105],[.0018,.0105],[.0024,.0095]].slice(near?0:1,near?4:3),
      near?20:12).map(p=>[p[0],p[1]*h/.021,p[2]]).map(chain(move(0,0,-.0065),on(x,q))));
    const tabs=[[.026,.7455],[-.030,.7565]].map(([x,q])=>box(.013,.0044,.007,{place:on(x,q,-.002)}));

    // ---- outer vents beside the driver's door ----
    const doorEnd=on(.629,.705,.0125), oval=roundRect(.070,.156,.030,6), upper=rounded([[-.025,.012,.006],[.025,.012,.006],[.025,.062,.022],[-.025,.062,.022]],4),
      lower=rounded([[-.026,-.064,.022],[.026,-.064,.022],[.027,.001,.006],[-.027,.001,.006]],4);
    housing.push(new Skin(oval,[upper,lower],.4,.4,(a,b)=>doorEnd([a,b,.001])),
      loft([oval.map(p=>[...p,.001]),ccw(oval).map(([a,b])=>[a*1.05,b*1.025,-.004]),oval.map(([a,b])=>[a*1.06,b*1.03,-.014])],{caps:[false,false]}).map(doorEnd));
    for (const o of [upper,lower]) { const v=vent(chain(move(0,0,.001),doorEnd),o,{slats:7,vanes:3,depth:.026,thick:.0017},detail); holes.push(...v.hole);
      slats.push(...v.bars); vanes.push(...v.vanes); }
    out.push(piece('VENT_HOUSING',housing,'lead'),piece('AIR_VENTS',holes,'dark'),piece('VENT_SLATS',slats,'lead'),piece('VENT_RIMS',rimsV,'lead'));
    if (near) out.push(piece('VENT_VANES',vanes,'black'),piece('VENT_WHEELS',ends,'rubber'),piece('VENT_TABS',tabs,'vent'));

    // Switches: three on the driver's side of the vents, one tall one beyond.
    const keys=[], prints=[], beads=[], oct=(w,h)=>roundRect(w,h,Math.min(w,h)*.46,near?4:3);
    const key=(x,q,w,h,print,tilt=0)=>{
      const place=chain(turn('z',tilt),reader(x,q,.0004));
      keys.push(cushionKey(oct(w,h),.0055,place));
      beads.push(flatBead(oct(w+.0065,h+.0065),place,.0019,near?3:2));
      if (print) prints.push(printed(print,...(h>w?[.0078,.0156]:[.0190,.0137]),chain(move(0,0,.0077),place)));
    };
    key(.0985,.7915,.0275,.0195,'hazard',4); key(.0975,.7645,.0275,.0195,'heater',4); key(.0965,.7375,.0275,.0195,null,4);
    key(-.0975,.7205,.0110,.024,'wiper',-13);
    key(-.0268,.6815,.0155,.0155,null);
    out.push(piece('SWITCH_CAPS',keys,'lead'));
    if (near) out.push(piece('SWITCH_PRINTS',prints,'paint'));
    // Small pod left of the dials: two blanks and the light switch.
    const pod=on(.5345,.7125), cellsOf=[[0,.030,.028],[0,0,.024],[0,-.031,.030]];
    out.push(piece('LIGHT_POD',panel(.040,.106,.015,.0035,pod),'shell'));
    const small3=cellsOf.map(([x,y,h])=>cushionKey(roundRect(.026,h-.003,.006,3),.0045,chain(move(x,y,.0032),pod)));
    out.push(piece('SWITCH_BEDS',small3,'lead'),piece('LIGHT_SWITCH',box(.015,.0035,.0014,{place:chain(move(0,-.027,.0080),pod)}),'red'));
    beads.push(flatBead(roundRect(.0445,.1105,.017,4),pod,.0023,near?3:2));
    // Round blank in the strip below the dials.
    const blank=on(.452,.6255);
    out.push(piece('TRIM_BLANK',spun([[0,.0125],[.0012,.0115],[.0012,0]],near?24:12,blank),'dark'));
    beads.push(flatBead(circle(.0135,near?18:12),blank,.0018,near?3:2));

    // Lacquer beads round every opening of the trim catch the light.
    const D=rounded([[.1185,.7045,.016],[.1215,.8135,.02],[.05,.8115,.06],[-.018,.7975,.06],[-.076,.769,.05],[-.1125,.724,.022],[-.1155,.7015,.012]],near?4:2);
    beads.push(faceBead(D,.0025,near?3:2),faceBead(inset(ccw(VENTS),-.0025),.0020,near?3:2),faceBead(CLUSTER,.0028,near?3:2),faceBead(BOOT,.0030,near?3:2));
    for (const [x,q,r] of DIALS) beads.push(faceBead(outlineOn(x,q,circle(r+.0015,near?26:16)),.0021,near?3:2));
    beads.push(faceBead(outlineOn(...SLIDER,roundRect(.067,.0175,.0085,3)),.0016,2));
    out.push(piece('TRIM_BEADS',beads,'paint',{uv:()=>inside(false,'bead',.5,.5)}));
    if (near) out.push(piece('TRIM_GROOVE',faceBead(inset(ccw(D),-.0046),.0011,2),'dark'));

    // Raised airbag cover on the passenger's side, with its gap, and the sewn
    // seam where the leather of the stack meets it.
    const long=.33, lid=rounded([[-.300,.19*long,.04],[-.332,.845*long,.055],[-.597,.845*long,.03],[-.597,.19*long,.03]],near?5:3);
    const over=lift=>(x,d)=>{
      const s=d/long, h=.002, P=passenger(x,s), N=unit(cross(sub(passenger(x+h,s),passenger(x-h,s)),sub(passenger(x,s-h),passenger(x,s+h)))); return add(P,mul(N,lift));
    };
    const ring=(o,lift)=>range(o.length*(near?3:1),i=>{ const k=near?3:1, a=o[Math.floor(i/k)], b=o[(Math.floor(i/k)+1)%o.length];
      return over(lift)(lerp(a[0],b[0],i%k/k),lerp(a[1],b[1],i%k/k)); });
    const lidIn=inset(ccw(lid),.0025);
    out.push(piece('AIRBAG_COVER',[new Skin(lidIn,[],.03,.015,over(.0042),{out:[0,.6,.8]}),
      loft([ring(ccw(lid),-.002),ring(ccw(lid),.0022),ring(inset(ccw(lid),.0008),.0036),ring(lidIn,.0042)],{caps:[false,false]}).facing(p=>sub(p,[-.45,.70,-.60]))],
      'shell',{crease:60}));
    if (near) {
      const gap=inset(ccw(lid),-.0012), up=ring(gap,1).map((p,i)=>sub(p,ring(gap,0)[i]));
      out.push(piece('AIRBAG_GAP',bead(ring(gap,0),up,.0015,2),'dark'));
      const srs=chain(mirror,frame(over(.0062)(-.392,.735*long),unit(sub(over(0)(-.391,.735*long),over(0)(-.393,.735*long))),
        unit(sub(over(0)(-.392,.73*long),over(0)(-.392,.74*long)))));
      out.push(piece('AIRBAG_WORD',[words('SRS',.0085,.16),words('AIRBAG',.0052,.16).map(move(0,-.0095,0))].map(s=>s.map(srs)),'vent'));
    }
    const seam=range(near?40:12,(i,n)=>sewnSeam(TURN+.35+5.6*i/(n-1)));
    if (near) {
      out.push(piece('DASH_SEAM',bead(seam.map(p=>p.mid),seam.map(p=>p.up),.0013,2,false),'dark'));
      const stitches=[];
      for (const s of [-1,1]) for (let i=0;i<seam.length-1;i++) for (const [a,b] of [[.08,.42],[.58,.92]]) {
        const p=k=>add(mul(seam[i][s<0?'left':'right'],1-k),mul(seam[i+1][s<0?'left':'right'],k)); stitches.push([p(a),p(b)]);
      }
      out.push(piece('DASH_STITCHES',stitches.map(([a,b])=>thread(a,b,[0,.7,.7],.0008)),'leather'));
    }

    // Glove box: gap of the lid and the pull handle.
    const bulge=spline(shelf.slice(2,6)), lidAt=(x,y)=>{ const [,b,z]=passenger(Math.min(x,-.20),1); return [x,b+y,z+bulge(y-.006)[0]]; };
    out.push(piece('GLOVE_LATCH',[panel(.105,.021,.008,.005,frame(lidAt(-.40,-.045),[1,0,0],[0,.99,-.12]),1)],'black'));
    if (near) {
      const gap=rounded([[-.225,-.026,.01],[-.225,-.098,.015],[-.635,-.098,.015],[-.635,-.026,.01]],2);
      out.push(piece('GLOVE_GAP',bead(gap.flatMap((p,i)=>{ const q=gap[(i+1)%gap.length], n=Math.ceil(Math.abs(q[0]-p[0])/.035)||1;
        return range(n,k=>lidAt(lerp(p[0],q[0],k/n),lerp(p[1],q[1],k/n))); }),[0,0,1],.0024,2),'dark'));
      out.push(piece('GLOVE_HANDLE',[panel(.062,.0125,.005,.004,chain(move(.010,0,.005),frame(lidAt(-.40,-.045),[1,0,0],[0,.99,-.12])),1),
        panel(.016,.0125,.004,.004,chain(move(-.036,0,.005),frame(lidAt(-.40,-.045),[1,0,0],[0,.99,-.12])),1)],'vent'));
    }
    return out;
  }
  const smallLamp = place => flat([[-.0028,-.0032],[.0028,-.0032],[.0028,.0032],[-.0028,.0032]]).map(place);
  function sewnSeam(t) { // the seam with a point to each side of it
    const row=edgeAt(t), mid=row.slice(2,5), h=.0045, D=unit(row.slice(5,8));
    const before=edgeAt(t-.05).slice(2,5), after=edgeAt(t+.05).slice(2,5), N=unit(cross(sub(after,before),D)), up=N[1]+N[2]<0?mul(N,-1):N;
    return { up, mid, left:add(mid,add(mul(D,h),mul(up,.0008))), right:add(mid,add(mul(D,-h),mul(up,.0008))) };
  }

  function steering(detail) {
    // The steering node is in wheel space. Its donor matrix supplies the tilt.
    const near=detail==='near', far=detail==='far', radius=.166, extra={ slot:'STEERINGWHEEL' }, out=[];
    const rad=a=>a*Math.PI/180, seg=pick(detail,11,8,5);
    // Leather rim: thicker where the thumbs lie above and below the side spokes.
    const fat=a=>{ const d=Math.abs(((a+540)%360)-180), s=Math.min(d,180-d), below=a>180?1:0;
      return .0136+.0024*Math.exp(-(((s-(below?20:24))/11)**2))+.0008*smooth(60,35,s); };
    const arc=(from,to)=>{
      const n=Math.max(2,Math.round((to-from)/pick(detail,5,9,20)));
      return loft(range(n+1,i=>{
        const a=lerp(from,to,i/n), c=Math.cos(rad(a)), s=Math.sin(rad(a)), r=fat(a);
        return range(seg,k=>{ const t=k*TAU/seg, u=radius+r*1.02*Math.cos(t), w=r*1.1*Math.sin(t); return [u*c,u*s,w]; });
      }),{caps:[false,false]});
    };
    const grips=[[-38,38],[142,218]];
    out.push(piece('WHEEL_RIM',[arc(38,142),arc(218,322)],'black',extra),piece('WHEEL_GRIPS',grips.map(g=>arc(...g)),'rubber',extra));
    // Spokes: brushed metal near the hub, wrapped in leather towards the rim.
    const angles=[4,176,270], place=(a,z=0)=>chain(move(0,0,z),turn('z',a));
    const metal=[[.028,-.030],[.045,-.0235],[.075,-.0195],[.122,-.0185],[.122,.0185],[.075,.0195],[.045,.0235],[.028,.030]];
    out.push(piece('WHEEL_SPOKES',angles.map(a=>plate(metal,.0052,{bevel:.0014,steps:far?1:2,place:place(a,-.0115)})),'spokes',extra));
    const sleeve=(a,wide)=>loft([[.103,.0215,.0052],[.112,.0225,.0068],[.128,.0235,.0085],[.146,.027+wide,.0105],[.162,.034+wide,.0105]].map(([r,w,h])=>
      range(far?6:12,k=>{ const t=k*TAU/(far?6:12), c=Math.cos(t), s=Math.sin(t);
        return [r,w*Math.sign(c)*Math.abs(c)**.8,h*Math.sign(s)*Math.abs(s)**.9-.0085+.0085*smooth(.112,.158,r)]; })),{caps:[true,false]}).map(turn('z',a));
    out.push(piece('SPOKE_LEATHER',angles.map((a,i)=>sleeve(a,i===2?.004:0)),'black',{...extra,crease:60}));
    const n=pick(detail,32,24,14), round=points=>lathe(points,n).map(([d,u,v])=>[u,v,d]);
    out.push(piece('WHEEL_HUB',round([[-.021,.040],[-.012,.0425],[-.0065,.043]]),'black',extra));
    // Round centre: polished gold ring with six screws, black button inside.
    out.push(piece('HORN_RING',round([[-.0075,.0455],[-.0035,.0468],[.0015,.0462],[.0048,.0435],[.0062,.0395],[.0066,.031],[.0058,.0283],[.0025,.0272],
      [.0008,.0268]]),'agedGold',extra));
    out.push(piece('HORN_BUTTON',round([[.0005,.0270],[.0034,.0262],[.0052,.0235],[.0064,.017],[.0068,.009],[.0068,0]]),'glossBlack',extra));
    if (!far) {
      const bolts=[], sockets=[];
      for (let i=0;i<6;i++) {
        const a=(i+.5)*TAU/6, at=move(.0368*Math.cos(a),.0368*Math.sin(a),0);
        bolts.push(lathe([[.006,.0047],[.0080,.0043],[.0084,0]],near?12:8).map(([d,u,v])=>[u,v,d]).map(at));
        sockets.push(flat(circle(.0021,6),.0088).map(at));
      }
      out.push(piece('HUB_FASTENERS',bolts,'spokes',extra),piece('HUB_SOCKETS',sockets,'dark',extra));
      // A small gold shield without any name.
      out.push(piece('HORN_MARK',plate(rounded([[-.0075,.0095,.002],[0,.0075,.001],[.0075,.0095,.002],[.0065,-.003,.006],[0,-.0105,.002],[-.0065,-.003,.006]],3),
        .0012,{bevel:.0005,place:move(0,.001,.0066)}),'brassCan',extra));
      // Red crossed stitches along the inner edge of the rim and on the sleeves.
      const threads=[], stitch=(p,q,up)=>threads.push(thread(p,q,up,.0007));
      const inner=(a,t)=>{ const r=fat(a)+.0002, c=Math.cos(rad(a)), s=Math.sin(rad(a)), u=radius-r*1.02*Math.cos(t), w=r*1.1*Math.sin(t);
        return { P:[u*c,u*s,w], N:unit([-Math.cos(t)*c,-Math.cos(t)*s,Math.sin(t)]) }; };
      const run=(from,to)=>{
        const m=Math.round(Math.abs(to-from)/(near?2.1:4.2));
        for (let i=0;i<m;i++) {
          const a=lerp(from,to,i/m), b=lerp(from,to,(i+1)/m), lo=.35, hi=1.0;
          const [p,q,r,s]=[inner(a,lo),inner(b,hi),inner(a,hi),inner(b,lo)];
          stitch(p.P,q.P,unit(add(p.N,q.N))); if (near) stitch(r.P,s.P,unit(add(r.N,s.N)));
        }
      };
      run(16,78); run(102,164); run(196,256); run(284,344);
      out.push(piece('RIM_SEAMS',threads,'ledRed',extra));
      // Joints between the smooth and the grained leather.
      const joints=[38,142,218,322].map(a=>{ const g=range(seg,k=>inner(a,k*TAU/seg)); return bead(g.map(p=>p.P),g.map(p=>p.N),.0011,2); });
      out.push(piece('RIM_JOINTS',joints,'gasket',extra));
    }
    return out;
  }

  // ---- bucket seats ----------------------------------------------------------------------------------------------
  // The shell is one skin round the seat: c runs across, 0 in the middle of the
  // front, 1 at the edge, 2 in the middle of the back. v is the height.
  const SEAT_X=.36;
  const across=spline([[0,0,0,0],[.3,.36,.01,0],[.5,.585,.10,0],[.64,.715,.50,0],[.76,.805,.88,0],[.86,.88,1,0],[.95,.945,.80,0],[1.04,.988,.38,0],[1.12,1,0,.10],
    [1.22,.985,0,.52],[1.34,.915,0,.90],[1.5,.76,0,1.10],[1.75,.38,0,1.18],[2,0,0,1.2]]);
  const upright=spline([[.30,.257,.178,.062,.055],[.36,.266,.190,.078,.055],[.46,.281,.204,.094,.054],[.55,.298,.207,.088,.052],[.63,.315,.199,.064,.050],
    [.70,.331,.199,.056,.050],
    [.78,.349,.212,.070,.050],[.85,.366,.222,.072,.050],[.90,.378,.212,.052,.049],[.94,.388,.186,.030,.048],[.98,.398,.164,.016,.047],[1.03,.410,.153,.009,.046],
      [1.07,.420,.139,.006,.043],[1.095,.428,.118,.004,.037],[1.110,.435,.090,.002,.028],[1.118,.441,.055,.001,.016],[1.121,.446,.004,0,.002]]);
  const shell = (c,v) => {
    const [X,f,g]=across(Math.abs(c)), [z,w,b,d]=upright(v), h=.004, tilt=(upright(v+h)[0]-upright(v-h)[0])/(2*h), l=Math.hypot(1,tilt);
    const k=f*b-g*d; return [Math.sign(c)*X*Math.max(w,0),v+k*tilt/l,z-k/l];
  };
  const shellOut = lift => (c,v) => {
    if (!lift) return shell(c,v);
    const h=.002, a=sub(shell(c+h,v),shell(c-h,v)), b=sub(shell(c,v+h),shell(c,v-h)), n=unit(cross(a,b));
    const front=Math.abs(c)<1?-1:1, sign=n[2]*front<0?-1:1; return add(shell(c,v),mul(n,lift*sign));
  };
  const acrossAt = (x,w,back) => { // which c lies x metres from the middle
    let lo=back?1.12:0, hi=back?2:.95; const X=Math.abs(x)/w;
    for (let i=0;i<30;i++) { const m=(lo+hi)/2; if ((across(m)[0]<X)===!back) lo=m; else hi=m; } return Math.sign(x)*(lo+hi)/2;
  };
  const HEIGHTS=[.34,.40,.46,.52,.58,.64,.70,.75,.80,.85,.885,.92,.95,.985,1.02,1.06,1.085,1.1,1.11,1.1165];
  const split=spline([[.30,.40],[.45,.43],[.58,.47],[.68,.49],[.78,.46],[.85,.45],[.90,.50],[.93,.62],[.955,.80],[.98,.93],[1.02,1.02],[1.121,1.08]]);
  const ACROSS=[0,.3,.5,.64,.76,.86,.95,1.04,1.12,1.22,1.34,1.5,1.75];
  const SLOT=[[.043,.772,.010],[.101,.783,.012],[.092,.832,.014],[.058,.838,.014]]; // one belt hole, x and height

  // The cushion: v runs from under the front edge back to the backrest.
  const crossways=spline([[0,0,0,0],[.4,.42,0,0],[.55,.575,.07,0],[.68,.71,.52,0],[.79,.81,.92,0],[.88,.885,1,0],[.96,.95,.80,0],[1.04,.99,.35,0],[1.1,1,0,.008],
    [1.25,1,0,.05],[1.4,.975,0,.10]]);
  const seatLine=spline([[0,-.112,.262,.178,0],[.06,-.139,.294,.186,.010],[.12,-.138,.324,.193,.026],[.2,-.106,.343,.201,.046],[.35,-.02,.346,.208,.060],
    [.55,.09,.339,.208,.066],[.75,.19,.329,.200,.068],[.92,.27,.321,.190,.066]]);
  const cushion = (c,v) => {
    const [X,f,g]=crossways(Math.abs(c)), [z,y,w,b]=seatLine(v), h=.004, a=seatLine(v-h), e=seatLine(v+h), dz=e[0]-a[0], dy=e[1]-a[1], l=Math.hypot(dz,dy), k=f*b;
    return [Math.sign(c)*X*w,y+k*dz/l-g,z-k*dy/l];
  };
  const cushionOut = lift => (c,v) => { const h=.002, n=unit(cross(sub(cushion(c,v+h),cushion(c,v-h)),sub(cushion(c+h,v),cushion(c-h,v))));
    return add(cushion(c,v),mul(n,n[1]<0?-lift:lift)); };

  function seats(detail) {
    const near=detail==='near', far=detail==='far', out=[],
      both=make=>[-SEAT_X,SEAT_X].flatMap(x=>[make(x)].flat(Infinity).map(s=>s instanceof Skin?shifted(s,x):s.map(move(x,0,0))));
    const shifted=(s,x)=>{ const m=Object.assign(Object.create(Skin.prototype),s); m.positions=s.positions.map((v,i)=>i%3?v:v+x); return m; };
    const vs=near?HEIGHTS:HEIGHTS.filter((_,i)=>i%(far?4:2)===0||i>=HEIGHTS.length-(far?1:2)),
      cs=ACROSS.filter((_,i)=>!far||i%2===0).flatMap(c=>c?[-c,c]:[0]).sort((a,b)=>a-b), top=1.1205;
    const rows=vs.filter(v=>v>.33&&v<top), edge=[.32,...rows,top];
    const w=v=>upright(v)[1], hole=(s,back)=>rounded(SLOT,near?3:2).map(([x,y])=>[acrossAt(s*x,w(y),back),y]);
    const line=edge.map(v=>[split(v)[0],v]);
    const middle=[...line.map(([c,v])=>[c,v]),...line.map(([c,v])=>[-c,v]).reverse()];
    const front=new Skin(middle,far?[]:[hole(1,false),hole(-1,false)],cs,vs,shell,{out:[0,.2,-1]});
    out.push(piece('SEAT_INSERTS',both(()=>front),'cloth'));
    // Grey-beige cloth on the bolsters, the sides and the whole back.
    const outward=p=>[p[0],0,p[2]-lerp(.262,.43,(p[1]-.3)/.8)];
    const half=s=>new Skin([...line.map(([c,v])=>[s*c,v]),...edge.slice().reverse().map(v=>[s*2,v])],far?[]:[hole(s,true)],cs,vs,shell,{out:outward});
    out.push(piece('BUCKET_SEATS',both(()=>[half(1),half(-1),...[half2(1),half2(-1)]]),'greyCloth'));
    function half2(s) { // bolsters of the cushion
      const list=vsC.map(v=>[s*splitC(v),v]);
      return new Skin([...list,...vsC.slice().reverse().map(v=>[s*1.4,v])],[],cs,vsC,cushion,{out:[s*.5,.9,-.2]});
    }
    const inner=vsC.map(v=>[splitC(v),v]);
    out.push(piece('CUSHION_INSERTS',both(()=>new Skin([...inner,...inner.map(([c,v])=>[-c,v]).reverse()],[],cs,vsC,cushion,{out:[0,1,-.4]})),'redCloth'));
    out.push(piece('SEAT_BASES',both(()=>block(.345,.075,.33,0,.232,.075,0)),'black'));
    if (far) return out;

    // Leather pads on the shoulders, hips and thighs: low pillows on the cloth.
    const pillow=(surface,c0,v0,rc,rv,s,tall,shape=0)=>{
      const o=range(near?20:12,i=>{ const a=i*TAU/(near?20:12), e=p=>Math.sign(p)*Math.abs(p)**.8;
        return [c0+rc*e(Math.cos(a))+shape*Math.sin(a),v0+rv*e(Math.sin(a))]; }).map(([c,v])=>[s*c,v]);
      const lift=(c,v)=>{ const y=(v-v0)/rv, x=(s*c-c0-shape*y)/rc, r=Math.min(1,Math.abs(x)**2.5+Math.abs(y)**2.5); return -.0012+tall*(1-r*r); };
      // Cut along the same lines as the cloth below, so that no cloth comes through.
      const seat=surface===cushionOut?vsC:vs, finer=cs.flatMap((c,i)=>i?[(c+cs[i-1])/2,c]:[c]);
      return new Skin(o,[],finer,seat,(c,v)=>surface(lift(c,v))(c,v),{out:surface===cushionOut?[0,1,0]:[0,.1,-1]});
    };
    const pads=[1,-1].flatMap(s=>[pillow(shellOut,.83,.842,.115,.066,s,.0085,.02),pillow(shellOut,.84,.495,.125,.112,s,.0090),
      pillow(cushionOut,.86,.40,.125,.25,s,.0100)]);
    out.push(piece('SEAT_PADS',both(()=>pads),'gasket'));
    // Piping between the two cloths, rings round the belt holes and their walls.
    const along3=(surface,places,r,steps,closed)=>bead(places.map(p=>surface(0)(...p)),places.map(p=>sub(surface(.01)(...p),surface(0)(...p))),r,steps,closed);
    const seams=[1,-1].flatMap(s=>[along3(shellOut,range(near?22:12,(i,n)=>{ const v=lerp(.335,.985,i/(n-1)); return [s*split(v)[0],v]; }),.0020,2,false),
      along3(cushionOut,range(near?14:7,(i,n)=>{ const v=lerp(0,.9,i/(n-1)); return [s*splitC(v),v]; }),.0020,2,false)]);
    out.push(piece('SEAT_SEAMS',both(()=>seams),'dark'));
    const walls=[], rings=[];
    for (const s of [1,-1]) {
      const a=hole(s,false).map(p=>shell(...p)), b=hole(s,true).map(p=>shell(...p)), m=mul(a.reduce(add,[0,0,0]),1/a.length);
      walls.push(loft([a,b],{caps:[false,false]}).facing(p=>[m[0]-p[0],m[1]-p[1],0]));
      rings.push(...[false,true].map(back=>along3(shellOut,hole(s,back),.0065,near?3:2,true)));
    }
    out.push(piece('HARNESS_SLOTS',both(()=>walls),'dark'),piece('SLOT_FRAMES',both(()=>rings),'black'));
    // Sewn name on the headrest.
    const letters=words('sparco',.030,.24).map(S.scale(.84,1.3,1)).map(p=>shellOut(.0022)(acrossAt(p[0],w(1.012+p[1]),false),1.012+p[1]));
    out.push(piece('SEAT_NAME',both(()=>[letters,flat([[-.056,-.0225],[.069,-.0225],[.069,-.0185],
      [-.056,-.0185]]).map(p=>shellOut(.0022)(acrossAt(p[0],w(1.012+p[1]),false),1.012+p[1]))].map(s=>s.facing([0,.2,-1]))),'cream'));

    // ---- belts ----
    // A strap of 45 mm. One that lies on the seat needs no face underneath.
    const strap=(path,up,lying=true)=>{
      const s=new Shape(), rows=path.map((p,i)=>{
        const D=unit(sub(path[Math.min(path.length-1,i+1)],path[Math.max(0,i-1)])), W=unit(cross(D,up)), U=unit(cross(W,D));
        return [[-1,-1],[-1,1],[1,1],[1,-1]].map(([a,b])=>add(p,add(mul(W,-a*.0225),mul(U,b*.0011))));
      });
      for (let i=0;i<path.length-1;i++) for (let k=0;k<(lying?3:4);k++) s.quad(rows[i][k],rows[i+1][k],rows[i+1][(k+1)%4],rows[i][(k+1)%4]);
      return s;
    };
    const belts=[], labels=[], buckles=[], plates=[], tongues=[];
    const lift=.0075, onSeat=(x,y,l=lift)=>add(shellOut(l)(acrossAt(x,w(y),false),y),[0,0,0]);
    for (const s of [1,-1]) {
      const path=[...[.797,.78,.755,.72,.68,.64,.60,.56,.52,.48,.44].map(y=>onSeat(s*lerp(.040,.071,smooth(.42,.80,y)),y)),[s*.040,.392,.232],[s*.036,.366,.200],
        [s*.028,.359,.165]];
      belts.push(strap([[s*.0725,.812,path[0][2]+.030],...path],[0,.72,-.69]));
      // The printed pad is a flat sleeve round the strap.
      const from=.735, to=.545, count=near?9:4, rail=range(count+1,i=>{ const y=lerp(from,to,i/count), x=s*lerp(.040,.071,smooth(.42,.80,y)); return [x,y]; });
      const sleeve=(l,h)=>rail.map(([x,y])=>[-h,h].map(k=>onSeat(x+k,y,l)));
      const rows=sleeve(lift+.0042,.0262), face=new Shape();
      for (let i=0;i<count;i++) {
        const [a,b]=rows[i], [d,c]=rows[i+1], T=(j,k)=>inside(false,'belt',1-j/count,k);
        face.quad(a,b,c,d,T(i,0),T(i,1),T(i+1,1),T(i+1,0)); // the name reads upwards
      }
      labels.push(face.facing([0,.2,-1]));
      const low=sleeve(lift-.003,.0262);
      belts.push(loft([rows.map(r=>r[0]),low.map(r=>r[0])],{closed:false}).facing([-1,0,0]),loft([rows.map(r=>r[1]),low.map(r=>r[1])],{closed:false}).facing([1,0,0]));
      for (const i of [0,count]) belts.push(loft([rows[i],low[i]],{closed:false}).facing([0,i?-1:1,0]));
      // Adjuster: black frame with a crossbar.
      const y=.452, x=s*lerp(.040,.071,smooth(.42,.80,y)), P=onSeat(x,y,lift+.004), Q=onSeat(x,y+.01,lift+.004), V=unit(sub(Q,P)),
        at=frame(P,[1,0,0],V,unit(cross([1,0,0],V)));
      buckles.push(tube(roundRect(.060,.034,.006,1).map(([a,b])=>at([a,b,0])),.0036,{seg:near?5:4,closed:true}),box(.054,.007,.004,{place:chain(move(0,.002,0),at)}));
      // Lap belt over the thigh bolster, down to the floor.
      belts.push(strap(curve([[s*.030,.360,.150],[s*.075,.365,.172],[s*.125,.402,.192],[s*.168,.419,.200],[s*.2005,.385,.206],[s*.212,.31,.212],[s*.214,.24,.216]],
        near?3:1),[.02,.5,-.86],false));
      tongues.push(block(.020,.004,.034,s*.026,.3645,.168,0));
      // Behind the seat both straps run down to one point.
      const b=[s*.0725,.806,0], z=v=>shellOut(.006)(s*acrossAt(.05,w(v),true),v)[2];
      belts.push(strap(curve([[b[0],.803,z(.80)-.035],[s*.070,.790,z(.79)+.004],[s*.045,.735,z(.735)+.004],[s*.012,.665,z(.665)+.008],[s*.006,.56,z(.56)+.03],
        [s*.004,.44,.47]],near?2:1),[0,.4,.9]));
    }
    plates.push(block(.066,.017,.046,0,.3625,.139,.005,1),block(.050,.020,.030,0,.364,.139,0));
    out.push(piece('SHOULDER_HARNESSES',both(()=>belts),'belt'),piece('BELT_LABELS',bothPrinted(labels),'paint'),
      piece('BELT_ADJUSTERS',both(()=>buckles),'gasket'),piece('BELT_BUCKLES',both(()=>plates),'black'),piece('BELT_TONGUES',both(()=>tongues),'polish'),
      piece('BELT_RELEASE',both(()=>block(.026,.007,.013,0,.3725,.129,0)),'red'));
    function bothPrinted(l) { return [-SEAT_X,SEAT_X].flatMap(x=>l.map(s=>s.map(move(x,0,0)))); }

    // Sliders and the tilt levers beside the backs.
    const rails=[], knobs=[];
    for (const s of [-1,1]) {
      rails.push(block(.026,.030,.42,s*.145,.182,.075,0),block(.012,.050,.30,s*.160,.212,.09,0));
      knobs.push(tube(range(near?10:8,i=>{ const a=i*TAU/(near?10:8); return [s*.205,.395+.027*Math.cos(a),.318+.016*Math.sin(a)]; }),.0045,{seg:4,closed:true}));
    }
    out.push(piece('SEAT_RAILS',both(()=>rails),'steel'),piece('SEAT_LEVERS',both(()=>knobs),'black'));
    return out;
  }
  const vsC=[0,.03,.06,.09,.12,.16,.2,.27,.35,.45,.55,.65,.75,.85,.92];
  const splitC=v=>splitCushion(v)[0];
  const splitCushion=spline([[0,.60],[.12,.56],[.3,.50],[.6,.48],[.92,.50]]);

  // ---- console between the seats ---------------------------------------------------------------------------------
  const edgeOfDeck=spline([[0,.104],[.2,.106],[.3,.109],[.42,.113],[.52,.122],[.565,.130],[.60,.147]]);
  function consoleParts(detail) {
    const near=detail==='near', far=detail==='far', out=[];
    const qs=pick(detail,[.60,.585,.57,.555,.54,.525,.51,.495,.48,.465,.45,.43,.41,.38,.34,.29,.24,.18,.10,0],[.60,.57,.54,.51,.48,.45,.41,.34,.24,.10,0],
      [.60,.54,.48,.41,.24,0]);
    const wallRow=q=>{
      const e=edgeOfDeck(q)[0], p=[[-.016,-.0045],[.006,-.0045],[.013,-.009],[.0175,-.019],[.020,-.040]].map(([x,l])=>on(e+x,q,l)([0,0,0]));
      const [,y,z]=p.at(-1); return [...p,[e+.021,lerp(y,.165,.35),z],[e+.019,.165,z]];
    };
    const rows=qs.map(wallRow), first=rows[0].map(p=>[p[0],p[1],-.715]);
    const wall=sheet([first,...rows,rows.at(-1).map(p=>[p[0]-.002,p[1],.64])],{out:[1,.4,0]});
    const deckQ=[.4975,...qs.filter(q=>q<.49)];
    const deck=sheet([...deckQ.map(q=>[-1,-.4,.4,1].map(s=>on(s*edgeOfDeck(q)[0],q,-.004)([0,0,0]))),[-1,-.4,.4,1].map(s=>[s*.102,.436,.64])],{out:[0,1,.2]});
    out.push(piece('TRANSMISSION_TUNNEL',[...pair(wall),deck],'gasket',{crease:60}));

    // Lever: soft leather boot with folds, tall leather grip.
    const base=inset(ccw(BOOT),.004), turns=near?36:far?10:18, foot=curve(base,3,true), round=range(turns,i=>foot[Math.floor(i*foot.length/turns)]);
    const neck=[0,.514,-.236], levels=pick(detail,[0,.12,.26,.42,.58,.74,.88,1],[0,.25,.5,.75,1],[0,1]);
    const boot=loft(levels.map(h=>round.map(([x,q],i)=>{
      const P=on(x,q,-.003)([0,0,0]), a=Math.atan2(P[2]-neck[2],P[0]), k=h**.72,
        fold=1+.085*Math.sin(5*a+7*h)*Math.sin(Math.PI*Math.min(1,h*1.05))+.04*Math.sin(11*a-5*h)*Math.sin(Math.PI*h);
      const r=lerp(Math.hypot(P[0],P[2]-neck[2]),.0165,k)*(h<1?fold:1);
      return [r*Math.cos(a),lerp(P[1],neck[1],h**1.5*.62+h*.38)+.006*Math.sin(Math.PI*h),neck[2]+r*Math.sin(a)];
    })),{caps:[false,false]});
    out.push(piece('SHIFT_BOOT',boot,'black',{crease:70}));
    const oval=(y,z,a,b)=>range(near?20:far?8:12,i=>{ const t=i*TAU/(near?20:far?8:12); return [a*Math.cos(t),y+.18*b*Math.sin(t),z+b*Math.sin(t)]; });
    const grip=[[.508,-.236,.0135,.0155],[.520,-.2365,.0155,.0175],[.545,-.2385,.0162,.0185],[.570,-.2395,.0172,.0205],[.592,-.2385,.0190,.0245],
      [.607,-.2365,.0195,.0262],[.617,-.2345,.0175,.0240],[.623,-.2330,.0125,.0175],[.6255,-.2325,.004,.006]];
    out.push(piece('GEAR_KNOB',loft((far?[0,2,5,8]:range(9,i=>i)).map(i=>oval(...grip[i]))),'rubber',{crease:60}));
    if (!far) {
      out.push(piece('GEAR_CAP',plate(roundRect(.021,.030,.009,near?5:3),.004,{bevel:.0025,steps:2,place:frame([0,.6215,-.2335],[1,0,0],[0,.16,.987],[0,.987,-.16])}),
        'glossBlack'));
      out.push(piece('GEAR_STEM',tube(oval(.5135,-.2362,.0158,.0178),.0024,{seg:near?5:4,closed:true}),'gasket'));
      const shape=spline(grip.slice(0,8).map((g,k)=>[k,...g]));
      const seams=[.5,-.5].map(s=>range(14,i=>{ const [y,z,a,b]=shape(i/13*6.6); return [s*1.62*a,y-.18*b*.6,z-b*.6]; }));
      if (near) out.push(piece('GEAR_SEAMS',seams.map(p=>pipe(p,.0008,4)),'vent'));
    }
    // Two lids in a grey plate, a strip of carbon with the cup holder, then the armrest.
    const strip=[[.103,.069],[-.103,.069],[-.103,.004],[.103,.004]], cup=[.052,.037], cupHole=circle(.029,near?20:12).map(([a,b])=>[cup[0]+a,cup[1]+b*.89]);
    const lids=[[-.093,-.004,.093,.226],[.004,.093,.093,.226]];
    if (!far) {
      const lid=([a,b,c,d])=>{ const o=rounded([[b,d,.008],[a,d,.008],[a,c,.008],[b,c,.008]],3), l=k=>lineOn(o.map(p=>p),k), top=inset(ccw(o),.0022);
        return [new Skin(top,[],.05,.05,lifted(.0072)),loft([l(.0008),l(.0052),lineOn(top,.0072)],{caps:[false,false]})]; };
      const tray=rounded([[.100,.243,.02],[-.100,.243,.02],[-.103,.074,.006],[.103,.074,.006]],4), trayTop=inset(ccw(tray),.002);
      out.push(piece('CONSOLE_TRAY',[new Skin(trayTop,[],.05,.05,lifted(.0022)),
        loft([lineOn(ccw(tray),-.005),lineOn(ccw(tray),.0005),lineOn(trayTop,.0022)],{caps:[false,false]})],'gasket'),
        piece('CONSOLE_LIDS',lids.map(lid),'lead',{crease:50}));
      out.push(piece('CONSOLE_STRIP',new Skin(strip,[cupHole],TILE[0],TILE[1],lifted(0),{uv:carbon}),'paint'));
      const cupWall=[lineOn(cupHole,.0005),lineOn(cupHole.map(p=>p.map((v,i)=>lerp(cup[i],v,.9))),-.03)];
      out.push(piece('CUP_HOLDER',[loft(cupWall,{caps:[false,false]}).flip(),new Skin(cupHole.map(p=>p.map((v,i)=>lerp(cup[i],v,.9))),[],.05,.05,lifted(-.0299)),
        loop(lineOn(cupHole,.0012),.0024,near?7:4)],'glossBlack'));
    }
    const restRow=(z,w,y,h)=>[[-w,y-h],[-w*1.0,y-h*.45],[-w*.93,y-h*.12],[-w*.72,y],[0,y+.006],[w*.72,y],[w*.93,y-h*.12],[w*1.0,y-h*.45],[w,y-h]].map(([x,v])=>[x,v,z]);
    const rest=loft([[.171,.066,.505,.022],[.168,.074,.519,.036],[.176,.0785,.5285,.046],[.20,.080,.5345,.052],[.30,.081,.5385,.056],[.40,.081,.5385,.056],
      [.455,.080,.5345,.052],[.480,.0775,.5265,.044],[.488,.071,.515,.033],[.485,.064,.503,.021]].map(r=>restRow(...r)));
    out.push(piece('ARMREST_PAD',rest,'lead',{crease:70}));
    if (!far) out.push(piece('ARMREST_BOX',block(.148,.11,.300,0,.432,.327,.010,1),'gasket'),piece('ARMREST_LATCH',block(.034,.012,.008,0,.4865,.176,0),'black'));

    // Handbrake on the passenger's side of the console.
    const brake=curve([[-.097,.452,.118],[-.097,.474,.055],[-.0965,.502,-.022],[-.096,.531,-.098],[-.0955,.5455,-.136]],near?4:2);
    out.push(piece('HANDBRAKE',tube(brake,u=>lerp(.0125,.0148,smooth(.25,.45,u))-.0020*smooth(.93,1,u),{seg:near?12:far?5:8,flat:[.92,1.12],up:[0,1,0]}),'vent',
      {crease:60}));
    if (!far) {
      const tip=brake.at(-1), way=unit(sub(tip,brake.at(-2)));
      out.push(piece('HANDBRAKE_BUTTON',tube([tip,add(tip,mul(way,.012)),add(tip,mul(way,.014))],u=>u>.9?.0045:.0062,{seg:near?12:6}),'gasket'));
    }
    return out;
  }

  // ---- doors -----------------------------------------------------------------------------------------------------
  const armLine=spline([[-.62,.678],[-.3,.618],[0,.567],[.14,.542],[.3,.517],[.5,.492],[.68,.476]]);
  // Upper edge below the window: out to the rubber strip, rising to the rear.
  const sill=spline([[-.62,.712,.822],[-.55,.720,.834],[-.4,.722,.846],[-.2,.722,.860],[0,.7215,.873],[.2,.7215,.887],[.4,.7215,.900],[.55,.721,.910],[.68,.720,.918]]);
  const cardDrop=spline([[.165,.026],[.35,.033],[.5,.037],[.62,.039],[.70,.036],[.75,.029],[.775,.020],[.79,.009],[.797,0]]);
  // Inner face of the driver's door at (z, height above the armrest line).
  const card=(z,h,out=0)=>{
    const y=armLine(z)[0]+h, near=lerp(.30,1,smooth(-.60,-.46,z));
    const ledge=.036*smooth(.013,.001,h)*smooth(-.085,-.006,h)*smooth(-.60,-.47,z)*lerp(1,.55,smooth(.15,.66,z));
    const [x,top]=sill(z);
    return [x-.013-cardDrop(y+.797-top)[0]*near-ledge+out,y,z];
  };
  function doors(detail) {
    const near=detail==='near', far=detail==='far', out=[];
    const zs=pick(detail,[-.60,-.565,-.53,-.50,-.47,-.44,-.40,-.34,-.28,-.21,-.14,-.07,0,.05,.10,.14,.20,.28,.36,.44,.52,.60,.68],range(17,i=>-.60+i*.08),
      range(9,i=>-.60+i*.16)), H=.014;
    const lens=curve([[-.505,.024],[-.506,.056],[-.472,.090],[-.40,.106],[-.30,.109],[-.18,.099],[-.05,.074],[.055,.043],[.118,.0205]],2),
      lensEnd=rounded([...lens.map(p=>[...p,0]),[.128,.0165,.004],[-.500,.0165,.006]],3);
    // The upper half in shares of its height, 0 at the armrest and 1 below the window.
    const tall=z=>sill(z)[1]-armLine(z)[0], share=([z,h])=>[z,h/tall(z)], inside_=[-1,.25,0];
    const upperEdge=[...zs.map(z=>share([z,H])),...zs.slice().reverse().map(z=>[z,1])], levels=near?[.17,.34,.50,.64,.76,.86,.94]:[.3,.55,.75,.9];
    const upperCard=new Skin(upperEdge,far?[]:[lensEnd.map(share)],zs,levels,(z,k)=>card(z,k*tall(z)),{out:inside_});
    const hs=pick(detail,[H,.011,.008,.005,.001,-.006,-.016,-.030,-.048,-.068,-.088],[H,.008,.002,-.010,-.032,-.058,-.088],[H,.002,-.03,-.088]);
    const low=sheet(zs.map(z=>[...hs.map(h=>card(z,h)),...(near?[.35,.7,1]:[1]).map(k=>card(z,lerp(-.088,.165-armLine(z)[0],k)))]),{out:[-1,0,0]});
    out.push(piece('DOOR_CARDS',pair([upperCard,low]),'gasket',{crease:75}));
    // Padded roll below the window.
    out.push(piece('DOOR_CAPS',pair(tube(range(pick(detail,14,9,4),(i,n)=>{ const z=lerp(-.60,.66,i/(n-1)); const [x,y]=sill(z); return [x-.019,y-.003,z]; }),.0095,
      {seg:near?8:6,caps:[true,true]})),'black'));
    if (far) {
      out.push(piece('DOOR_INLAYS',pair(new Skin(lensEnd,[],zs,1,(z,h)=>card(z,h,-.003),{out:inside_,uv:()=>inside(false,'bead',.5,.5)})),'paint'));
      return out;
    }
    // The long eye-shaped hollow above the armrest, lined with the carbon trim.
    const depth=.011, floor=(z,h)=>card(z,h,depth), line=(o,d)=>o.map(([z,h])=>card(z,h,d));
    out.push(piece('DOOR_HOLLOWS',pair(loft([line(lensEnd,0),line(lensEnd,depth)],
      {caps:[false,false]}).facing(p=>{ const c=armLine(p[2])[0]+.05; return [-.3,c-p[1],0]; })),'black'));
    out.push(piece('DOOR_INLAYS',pair(new Skin(lensEnd,[],near?TILE[0]:zs,near?TILE[1]:1,floor,{out:inside_,uv:near?carbon:()=>inside(false,'carbon',.5,.5)})),
      'paint'));
    const cardUp=(z,h)=>{ const e=.003, n=unit(cross(sub(card(z,h+e),card(z,h-e)),sub(card(z+e,h),card(z-e,h)))); return n[0]>0?mul(n,-1):n; };
    const cardBead=(o,d,r,steps)=>bead(line(o,d),o.map(p=>cardUp(...p)),r,steps);
    out.push(piece('DOOR_RIMS',pair(cardBead(near?lensEnd:lensEnd.filter((_,i)=>i%2===0),0,.0048,near?4:2)),'black'));
    if (near) out.push(piece('DOOR_BEADS',pair(cardBead(inset(ccw(lensEnd.map(p=>p.slice(0,2))),.0062),depth,.0016,2)),'paint',{uv:()=>inside(false,'bead',.5,.5)}));
    // Fresh-air grille at the front end of the hollow.
    const flatOn=(z,h,out)=>{ const e=.003, P=card(z,h,out), U=unit(sub(card(z+e,h,out),card(z-e,h,out))), V0=unit(sub(card(z,h+e,out),card(z,h-e,out))),
      N=unit(cross(V0,U)), W=N[0]>0?mul(N,-1):N; return frame(P,U,unit(cross(W,U)),W); };
    const grille=flatOn(-.448,.052,depth-.004), mouth=rounded([[-.034,-.024,.008],[.026,-.026,.008],[.036,.030,.010],[-.026,.030,.012]],3);
    const g=vent(grille,mouth,{slats:near?6:4,vanes:0,depth:.02,thick:.0016},detail);
    out.push(piece('DOOR_VENTS',pair(g.hole),'dark'),piece('DOOR_VENT_BARS',pair(g.bars),'gasket'),
      piece('DOOR_VENT_RIMS',pair(flatBead(mouth,grille,.0032,near?3:2)),'paint',{uv:()=>inside(false,'bead',.5,.5)}));
    // Handle in its bowl, lock slide beside it.
    const bowl=flatOn(-.255,.056,depth-.005), dish=S.scale(1,.56,1), ring=chain(dish,bowl);
    out.push(piece('HANDLE_RECESS',pair(spun([[-.004,.0670],[.0022,.0655],[.0026,.0635],[.0008,.0610],[-.0012,.050],[-.0016,0]],near?22:14,ring)),'glossBlack'));
    const lever=loft([[-.030,.0085,.004],[-.026,.0110,.0065],[-.010,.0115,.0085],[.010,.0105,.0095],[.026,.0085,.0085],
      [.032,.005,.005]].map(([u,h,d])=>range(near?10:6,i=>{ const t=i*TAU/(near?10:6); return [u,h*Math.cos(t)-.002-.0018*(u/.03)**2,.010+d*.55*Math.sin(t)]; })));
    out.push(piece('DOOR_HANDLES',pair([lever.map(bowl),box(.012,.012,.014,{place:chain(move(.022,-.002,.003),bowl)})]),'lead',{crease:60}));
    out.push(piece('DOOR_LOCKS',pair(panel(.013,.0085,.003,.009,chain(move(-.044,.001,-.003),bowl),1)),'steel'));
    // Grip slot in the armrest and the fine line below its edge.
    const pocket=roundRect(.165,.0088,.0044,near?5:2).map(([a,b])=>[.045+a,.0066+b]);
    out.push(piece('ARMREST_SLOTS',pair(new Skin(pocket,[],near?.02:.05,near?.0025:.02,
      (z,h)=>{ const e=.0008, P=card(z,h), n=unit(cross(sub(card(z,h+e),card(z,h-e)),sub(card(z+e,h),card(z-e,h)))); return add(P,mul(n,n[1]<0?-.0022:.0022)); },
      {out:[0,1,0]})),'dark'));
    if (near) out.push(piece('ARMREST_LINES',pair(tube(range(18,i=>card(lerp(-.52,.64,i/17),-.0245,-.0005)),.0018,{seg:4})),'black'));
    // Speaker low at the front, window winder behind it.
    const speaker=flatOn(-.405,.355-armLine(-.405)[0],0), n=near?22:14;
    out.push(piece('DOOR_SPEAKERS',pair(spun([[-.001,.071],[.0045,.071],[.0035,.066],[.0015,.055],[.0030,.030],[.0045,.012],[.005,0]],n,speaker)),'dark'),
      piece('SPEAKER_BEZELS',pair(spun([[-.002,.080],[.005,.0792],[.0072,.0765],[.0070,.0725],[.0040,.0710]],n,speaker)),'black'));
    const crank=flatOn(-.205,.425-armLine(-.205)[0],0), m=near?10:8;
    out.push(piece('WINDOW_WINDERS',pair([spun([[-.002,.017],[.010,.016],[.013,.012],[.013,0]],m,crank),
      loft([[0,.0085],[-.030,.0072],[-.068,.0068]].map(([v,w])=>roundRect(w*2,.007,.003,2).map(([a,b])=>[a,v,.014+b]))).map(crank),
      spun([[.010,.0075],[.018,.0098],[.030,.0098],[.034,.0075],[.0345,0]],m,chain(move(0,-.066,0),crank))]),'black'));
    return out;
  }

  // ---- floor, pedals, rear, cage -----------------------------------------------------------------------------------
  function room(detail) {
    const near=detail==='near', far=detail==='far', out=[];
    const across4=(y,z,x=.70)=>[-x,x].map(v=>[v,y,z]);
    out.push(piece('FLOOR',sheet([across4(.80,-.713),across4(.50,-.715),across4(.36,-.70),across4(.24,-.62),across4(.180,-.52),across4(.165,-.46),across4(.165,.60),
      across4(.185,.632),across4(.36,.650),across4(.388,.665),across4(.396,.70)],{out:[0,1,1]}),'carpet',{crease:50}));
    // Rows of the side panels: z, floor, and how far the wheel house comes in there.
    const rear=[[.655,.40,0],[.72,.40,0],[.80,.42,.25],[.88,.44,.8],[.96,.45,1],[1.15,.47,1],[1.35,.50,1],[1.52,.50,.95],[1.62,.50,.75],[1.72,.52,.55],[1.76,.60,.5]];
    const tub=spline(rear.map(([z,,k])=>[z,k]));
    const deck=[[.396,.70],[.408,.80],[.417,.88],[.425,.95],[.448,1.13],[.470,1.165],[.494,1.18],[.503,1.20],[.505,1.45],[.505,1.70],[.52,1.735],[.60,1.746],
      [.80,1.750],[.860,1.752]];
    out.push(piece('REAR_DECK',sheet(deck.map(([y,z],i)=>{
      // The back wall follows the arched foot of the hatch.
      const last=i===deck.length-1, x=last?.60:z>1.72?.66:lerp(.660,.452,tub(z)[0]);
      return [[-x,y,z],[0,last?y+.030:y,z],[x,y,z]];
    }),{out:[0,1,0]}),'carpet',{crease:50}));
    // Black side panels: over the wheels they come far into the boot.
    const rim=spline([[.65,.713,.912],[.80,.707,.926],[.95,.701,.938],[1.10,.691,.948],[1.25,.678,.954],[1.32,.648,.956],[1.40,.602,.950],[1.55,.602,.912],
      [1.70,.608,.876],[1.76,.610,.862]]);
    const sideTop=z=>{ const [x,y]=rim(z); return [[x,y],[x-.016,y-.020],[x-.026,y-.055],[Math.min(x-.030,.678),.80]]; };
    const sidePanel=sheet((far?rear.filter((_,i)=>i%2===0):curve(rear,near?2:1)).map(([z,floor,k])=>[...sideTop(z),[lerp(.668,.600,k),.725],
      [lerp(.666,.520,k),lerp(.66,.678,k)],[lerp(.665,.463,k),lerp(.60,.640,k)],[lerp(.664,.447,k),lerp(.53,.585,k)],
      [lerp(.663,.443,k),floor-.03]].map(([x,y])=>[x,y,z])),{out:[-1,.5,0]});
    out.push(piece('REAR_SIDES',pair(sidePanel),'gasket',{crease:60}));
    const post=sheet(pick(detail,[-.60,-.55,-.50,-.45],[-.60,-.50,-.45],
      [-.60,-.45]).map(z=>[[.706,.80],[.704,.60],[.700,.40],[.690,.165]].map(([x,y])=>[x,y,z-.125])),{out:[-1,0,0]});
    out.push(piece('KICK_PANELS',pair(post),'carpet'));

    if (!far) {
      const pedals=[], grips=[], arms=[];
      for (const [x,w,h,y,z,tilt] of [[.205,.044,.112,.292,-.560,28],[.315,.064,.056,.318,-.566,24],[.408,.062,.056,.318,-.566,24]]) {
        const face_=chain(turn('x',tilt),move(x,y,z));
        pedals.push(panel(w,h,.008,.007,face_,1));
        const lines=Math.round(h/.011);
        for (let j=0;j<lines;j++) grips.push(box(w*.74,.0042,.0026,{place:chain(move(0,(j-(lines-1)/2)*h*.82/lines,.0078),face_)}));
        arms.push(pipe(curve([[x,y,z-.004],[x,y+.10,z-.052],[x,y+.24,z-.075]],3),.0065,near?6:5));
      }
      out.push(piece('PEDAL_ARMS',arms,'black'),piece('PEDAL_PLATES',pedals,'alu'),piece('PEDAL_GRIPS',grips,'rubber'));
      // Bright tread plate on the passenger's floor, bent up at its front.
      const run=curve([[.176,.055],[.176,-.12],[.176,-.30],[.178,-.40],[.196,-.475],[.250,-.555],[.312,-.612]],near?4:2), W=.205, X=-.402;
      const plateAt=(u,t)=>{ const i=Math.min(run.length-2,Math.floor(t*(run.length-1))), k=t*(run.length-1)-i, a=run[i], b=run[i+1];
        return [[X+u,lerp(a[0],b[0],k),lerp(a[1],b[1],k)],unit([0,-(b[1]-a[1]),b[0]-a[0]])]; };
      out.push(piece('FOOTPLATE',sheet(run.map(([y,z])=>[-W,W].map(u=>[X+u,y,z])),{out:[0,1,.3],thick:.004}),'alloy'));
      const bumps=[], cols=near?7:5, lines=near?12:7;
      for (let i=0;i<cols;i++) for (let j=0;j<lines;j++) {
        const [P,N]=plateAt(lerp(-W+.024,W-.024,i/(cols-1)),(j+.5)/lines), s=(i+j)%2?1:-1, U=unit([1,0,0]), V=unit(cross(N,U)), D=unit(add(mul(U,s),V)), E=cross(N,D),
          q=(a,b,c)=>add(P,add(add(mul(D,a),mul(E,b)),mul(N,c)));
        const l=near?.0145:.022, b=near?.0042:.006, k=[q(-l,0,.0002),q(0,-b,.0002),q(l,0,.0002),q(0,b,.0002)], t=[q(-l*.45,0,.0026),q(l*.45,0,.0026)], hump=new Shape();
        hump.tri(k[0],k[1],t[0]).quad(k[1],k[2],t[1],t[0]).quad(k[3],k[0],t[0],t[1]).tri(k[2],k[3],t[1]); bumps.push(hump.facing(N));
      }
      out.push(piece('RAISED_DIAMONDS',bumps,'polish',{crease:20}));
    }

    // Thin cage: beside the windscreen pillars, under the roof rails, a hoop
    // behind the seats. Each front bar stands on the line from the driver's eye to
    // its pillar and covers no glass. That is why the two sides differ a little.
    const R=.0155, seg=near?8:far?5:6, bend=p=>far?p:curve(p,near?2:1), bar=(p,r=R)=>tube(p,r,{seg});
    const pillar=[[.668,.892,-.55],[.655,.950,-.415],[.630,1.020,-.30],[.600,1.085,-.20],[.577,1.135,-.10]];
    const front=(eyeX,k)=>pillar.map(p=>{ const eye=[eyeX,1.04,.13]; return add(eye,mul(sub(p,eye),k)); });
    const rail=(...eye)=>[[.650,.170,-.590],[.650,.45,-.600],[.650,.66,-.610],[.648,.79,-.590],...front(...eye),[.521,1.171,.02],[.506,1.194,.11],[.505,1.2035,.25],
      [.505,1.2035,.45],[.505,1.200,.655]];
    const hoop=[[.600,.170,.652],[.612,.45,.657],[.612,.70,.660],[.594,.90,.663],[.556,1.075,.665],[.520,1.160,.667],[.462,1.203,.668],[.36,1.212,.668],[0,1.216,.668]];
    const whole=[...bend(hoop),...bend(hoop).slice(0,-1).reverse().map(mirror)];
    out.push(piece('CAGE_SIDE_RAILS',[bar(bend(rail(.30,.905))),bar(bend(rail(-.30,.935))).map(mirror),
      ...pair([bar(bend([[.480,1.186,.690],[.462,.93,1.05],[.440,.665,1.42]])),
      bar(bend([[.606,.445,.640],[.618,.370,.20],[.625,.330,-.20],[.641,.300,-.545]]),.0135)])],'paint'));
    out.push(piece('CAGE_CROSSBARS',[bar(whole),bar([[-.504,1.195,.115],[-.25,1.200,.105],[.25,1.200,.105],[.504,1.195,.115]]),
      bar([[-.598,.30,.656],[.512,1.160,.667]],.0135),bar([[-.609,.745,.662],[.609,.745,.662]],.0135)],'paint'));
    if (!far) out.push(piece('CAGE_FEET',pair([block(.080,.007,.080,.645,.171,-.590,0),block(.080,.007,.080,.598,.171,.605,0),
      block(.070,.007,.090,.438,.655,1.424,0)]),'paint'));

    if (!far) {
      const back=move(0,1.083,-.181), face_=roundRect(.196,.060,.022,near?6:3);
      out.push(piece('REAR_VIEW_HOUSING',loft([[.62,.55,-.022],[.88,.86,-.016],[1,1,-.004],[1,1,.010],
        [.975,.94,.0135]].map(([a,b,z])=>face_.map(([x,y])=>back([x*a,y*b,z]))),{caps:[true,true]}),'black',{crease:50}),
        piece('REAR_VIEW_GLASS',flat(face_.map(([x,y])=>[x*.935,y*.83]),.0158).map(back),'mirrorGlass'),
        piece('REAR_VIEW_STALK',pipe(curve([[0,1.090,-.198],[0,1.112,-.190],[0,1.140,-.166]],3),.0065,near?10:6),'black'));
      // Beige sun visors, folded up behind the lettering on the glass.
      const visor=x=>loft([[-.0055,.94],[-.002,1],[.0055,.95]].map(([d,k])=>roundRect(.330*k,.112*k,.028,near?4:2).map(([a,b])=>[a,b,d]))).map(chain(turn('x',-71),
        move(x,1.164,.050)));
      out.push(piece('SUN_VISORS',[visor(.295),visor(-.295)],'ivory',{crease:60}));
    }

    // Blue bottles in the boot.
    const bottles=[], bands=[], valves=[], collars=[], hoses=[], labels=[], stands=[], n=pick(detail,16,14,8), Y=.594, Z=1.42;
    for (const s of [1,-1]) {
      const x=s*.215, along_=p=>[x+p[1],Y+p[2],Z+p[0]];
      bottles.push(lathe([[-.285,0],[-.285,.040],[-.279,.057],[-.265,.070],[-.243,.0765],[-.21,.078],[.115,.078],[.150,.0755],[.180,.0665],[.203,.051],[.219,.035],
        [.232,.0265],[.246,.0245]],n).map(along_));
      bands.push(...[-.165,.075].map(z=>lathe([[z-.0125,.0782],[z-.0125,.0805],[z+.0125,.0805],[z+.0125,.0782]].slice(far?1:0,far?3:4),n).map(along_)));
      collars.push(lathe([[.240,.0245],[.241,.0275],[.256,.0275],[.258,.0245]],near?14:8).map(along_));
      if (far) valves.push(block(.034,.036,.034,x,Y,Z+.272,.004,1));
      else {
        valves.push(lathe([[.255,.0165],[.262,.0185],[.284,.0185],[.290,.0145],[.300,.0135],[.301,0]],near?12:8).map(along_),
          pipe([[x,Y+.012,Z+.273],[x,Y+.040,Z+.273]],.0085,near?10:6));
        collars.push(lathe([[.040,.0085],[.0415,.0165],[.050,.0165],[.052,.0140],[.052,0]],near?10:8).map(([a,u,v])=>[x+u,Y+a,Z+.273+v]));
        hoses.push(pipe(curve([[x-s*.014,Y,Z+.274],[x-s*.060,Y-.004,Z+.282],[x-s*.105,Y-.040,Z+.235],[x-s*.120,Y-.078,Z+.12],[x-s*.105,Y-.083,Z-.10],
          [x-s*.10,Y-.090,Z-.235]],near?3:2),.0052,near?6:4));
        stands.push(...[-.165,.075].map(z=>block(.150,.020,.030,x,.514,Z+z,0)));
        const m=near?8:4, label=new Shape(), P=(i,j)=>{ const a=lerp(74,14,i/m)*Math.PI/180; return [x+s*.0803*Math.cos(a),Y+.0803*Math.sin(a),Z+lerp(-.135,.045,j)]; };
        for (let i=0;i<m;i++) label.quad(P(i,0),P(i+1,0),P(i+1,1),P(i,1),...[[0,i],[0,i+1],[1,i+1],[1,i]].map(([j,k])=>inside(false,'bottle',s>0?j:1-j,k/m)));
        labels.push(label.facing(p=>[p[0]-x,p[1]-Y,0]));
      }
    }
    out.push(piece('REAR_BOTTLES',bottles,'blueWire'),piece('BOTTLE_BANDS',bands,'steel'),piece('BOTTLE_VALVES',valves,'brassCan'),
      piece('BOTTLE_COLLARS',collars,'chrome'));
    if (!far) out.push(piece('BOTTLE_LINES',hoses,'cable'),piece('BOTTLE_STANDS',stands,'black'),piece('BOTTLE_LABELS',labels,'paint'));
    return out;
  }
  return { build({ detail='near' }={}) {
    return [dashboard,steering,seats,consoleParts,doors,room].flatMap(make=>make(detail));
  } };
}

module.exports = interior;
