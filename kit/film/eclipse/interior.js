// The cabin of the green Eclipse, in car space and metres. The game turns the
// steering wheel on a node of its own. Pictures for small printed faces: decals.js.
'use strict';
const S = require('../../delorean/textures/shapes');
const { spot, cell: swatch, place: picAt, SIZE } = require('../../delorean/textures/sheet');
const { inside } = require('../paint');
const { WEAVE, cells, LOWER } = require('./decals');
// The lines of roof and windscreen. Only top() is used here, and that needs nothing of the body below.
const ROOF = require('../cabin').greenhouse({ supra:false, fuller:true, tail:2.13, at:()=>[0,0,0,0,1,0,0], hood:()=>0, shoulder:()=>[] });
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

// ---- hardware ------------------------------------------------------------------------------------------------------
const on3 = place => (a,b,w) => place([a,b,w]);
// A flat bar on any surface at(a, b, lift), with a small chamfer round its top. n: steps along a, if the surface bends.
function tile(at,[a0,b0,a1,b1],low,high,cut=.0008,n=1) {
  const ring=(d,w)=>[...range(n+1,i=>at(lerp(a0+d,a1-d,i/n),b0+d,w)),...range(n+1,i=>at(lerp(a1-d,a0+d,i/n),b1-d,w))];
  const top=ring(cut,high), s=loft([ring(0,low),ring(0,high-cut),top],{caps:[false,false]}), m=top.length, lid=new Shape();
  for (let i=0;i<n;i++) lid.quad(top[i],top[i+1],top[m-2-i],top[m-1-i]);
  const a=(a0+a1)/2, b=(b0+b1)/2;
  return s.add(lid.facing(sub(at(a,b,high),at(a,b,low))));
}
// Moves every point of a shape by any function, to bend a flat piece.
function bent(shape,f) {
  const s=new Shape(), h=1e-4, p=shape.t[0][0], o=f(p), [x,y,z]=[[h,0,0],[0,h,0],[0,0,h]].map(e=>sub(f(add(p,e)),o));
  s.t=shape.t.map(([a,b,c,...uv])=>[f(a),f(b),f(c),...uv]);
  return dot(cross(x,y),z)<0?s.flip():s; // a mirroring keeps its outside
}
// A plate with holes of any form, from w = 0 to w = depth. The edges at the front are broken by a small chamfer.
function pierced(outline,holes,depth,{ cut=.0006, back=false }={}) {
  const o=ccw(outline), hs=holes.map(ccw), at=(l,w)=>l.map(([x,y])=>[x,y,w]), top=inset(o,cut), wide=hs.map(h=>inset(h,-cut)), s=new Shape();
  for (const t of fillIn(top,wide)) s.tri(...at(t,depth));
  s.add(loft([at(o,0),at(o,depth-cut),at(top,depth)],{caps:[false,false]}));
  hs.forEach((h,i)=>s.add(loft([at(h,0),at(h,depth-cut),at(wide[i],depth)],{caps:[false,false]}).flip()));
  if (back) for (const [a,b,c] of fillIn(o,hs)) s.tri(...at([a,c,b],0));
  return s;
}
// Thread: short raised stitches of even length along a line. ups: the way out of the cloth at every point.
function stitches(points,ups,{ long=.0062, gap=.0040, r=.0008 }={}) {
  const way=[0]; for (let i=1;i<points.length;i++) way.push(way[i-1]+len(sub(points[i],points[i-1])));
  const at=d=>{ let i=1; while (i<way.length-1&&way[i]<d) i++; const t=(d-way[i-1])/(way[i]-way[i-1]||1); return [S.mix(points[i-1],points[i],t),unit(S.mix(ups[i-1],ups[i],t))]; };
  const total=way.at(-1), n=Math.floor(total/(long+gap)), out=[];
  for (let i=0;i<n;i++) {
    const [a,u]=at((i+.2)*total/n), [b,v]=at((i+.2+long/(long+gap))*total/n);
    out.push(bead([add(a,mul(u,.0002)),add(b,mul(v,.0002))],[u,v],r,2,false));
  }
  return out;
}
// The line beside a line, on the same surface.
const beside = (points,ups,k) => points.map((p,i)=>add(p,mul(unit(cross(sub(points[Math.min(points.length-1,i+1)],points[Math.max(0,i-1)]),ups[i])),k)));
// The seam where a tube is welded on: a ring of small waves round its end.
function weld(p,way,r,n=12,thick=.0028) {
  const D=unit(way), U=unit(cross(Math.abs(D[1])<.9?[0,1,0]:[1,0,0],D)), V=cross(D,U);
  return loft(range(n,i=>{ const a=i*TAU/n, R=add(mul(U,Math.cos(a)),mul(V,Math.sin(a))), t=thick*(i%2?.78:1.12);
    return range(4,k=>{ const b=k*TAU/4; return add(p,add(mul(R,r+t*Math.cos(b)),mul(D,t*1.3*Math.sin(b)))); }); }),{wrap:true});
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

  // The front edge of the leather turns down through the apron. Else one looks from low in front between the two into the cabin.
  function leatherFront(detail) {
    const n=pick(detail,3,2,1), driver=range((TURN-3)*n+1,i=>leatherRow(3+i/n,false,detail).at(-1));
    const edge=[...driver,...leatherRow(TURN,true,detail).slice(leatherRow(TURN,false,detail).length)];
    return sheet(edge.map(([x,y,z])=>[[x,y,z],[x,y-.028,z+.002]]),{out:[0,0,-1]});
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
  // A screw with six sides on a washer, standing on a surface.
  const bolt = (r,place,near) => [spun([[0,r*1.55],[r*.25,r*1.5],[r*.25,r]],near?12:8,place), spun([[r*.2,r],[r*.85,r],[r*1.05,r*.82],[r*1.05,0]],6,place)];
  const thread = (a,b,up,w) => { // one stitch: a strip a little above the leather
    const s=mul(unit(cross(sub(b,a),up)),w), t=mul(unit(up),.0012);
    return new Shape().quad(...[sub(a,s),sub(b,s),add(b,s),add(a,s)].map(p=>add(p,t))).facing(up);
  };
  const cushionKey = (outline,height,place,steps=1) => plate(outline,height,{bevel:height*.5,steps,place});

  function dashboard(detail) {
    const out=[], near=detail==='near', far=detail==='far';
    out.push(piece('DASH_PAD',leather(detail),'gasket',{crease:60}));
    // On to the glass and in under the edge of the bonnet, so that no light comes through there.
    // The columns lie close, because the foot of the glass is curved and any gap at the seal shows the floor.
    const side=pick(detail,[.06,.12,.18,.24,.30,.35,.40,.45,.50,.55,.60,.63,.66],[.10,.20,.30,.40,.50,.58,.66],[.14,.27,.40,.53,.66]), wide=[...side.slice().reverse().map(x=>-x),0,...side];
    const apron=[[.788,-.655],[.800,-.70],[.804,-.74],[.814,-.80]].map(([y,z])=>wide.map(x=>[x,y-.012*smooth(.35,.66,Math.abs(x)),z]));
    // From there it climbs to the foot of the windscreen. Else one looks from outside past its front edge down to the pedals.
    const forward=x=>[x,.814-.012*smooth(.35,.66,Math.abs(x)),-.80], glassFoot=x=>under(x,ROOF.q0+.001,.0125);
    const toGlass=[0,...pick(detail,[.3,.55,.8,1],[.5,1],[1])].map(k=>wide.map(x=>{ const a=forward(x), b=glassFoot(x); return [x,lerp(a[1],b[1],k**1.5),lerp(a[2],b[2],k)]; }));
    toGlass.push(toGlass.at(-1).map(([x,y,z])=>[x,y-.012,z-.003])); // the front edge turns down behind the seal of the bonnet
    const corner=sheet([[[.655,.770,-.585],[.698,.843,-.585]],[[.655,.785,-.66],[.700,.848,-.66]],[[.655,.785,-.72],[.685,.805,-.72]],
      [[.655,.785,-.80],[.680,.796,-.80]]],{out:[-1,1,.2]});
    out.push(piece('DASH_APRON',[sheet(apron,{out:[0,1,.2]}),sheet(toGlass,{out:[0,1,.2]}),leatherFront(detail),...pair(corner)],'gasket'));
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
      const place=reader(x,q,deep+.004), n=pick(detail,r>.04?48:26,20,12);
      faces.push(flat(circle(r,n)).map(place));
      rings.push(spun(far?[[-.003,r+.0012],[.0018,r+.0012],[.0018,r-.0004],[0,r-.0010]]:[[-.003,r+.0026],[.0056,r+.0026],[.0072,r+.0016],[.0072,r+.0006],...(near?[[.0060,r-.0002]]:[]),[.0004,r-.0012]],n,place));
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
      if (near) out.push(piece('DIAL_RED',warm,'vermilion'),piece('WARNING_LAMPS',[-2,-1,0,1,2].map(k=>tile(on3(on(.353+k*.0125,.8290-.0012*k*k,deep+.001)),[-.0046,-.0032,.0046,.0032],0,.0026,.0006)),'smoke'),
        piece('TRIP_KNOB',spun([[0,.0042],[.0016,.0042],[.0020,.0026],[.0090,.0024],[.0100,.0036],[.0130,.0034],[.0136,0]],10,on(.353,.7270,deep+.001)),'black'),
        piece('CLUSTER_SCREWS',[[.4680,.7360],[.4480,.8180],[.2420,.8330],[.2350,.7050]].map(([x,q])=>bolt(.0024,on(x,q,deep+.001),true)),'iron'));
    }

    // ---- column ----
    const shroud=(w,h,d,shift=0)=>roundRect(w,h,.03,5).map(([x,y])=>onColumn([x,y+shift,d]));
    out.push(piece('STEERING_COLUMN',loft([shroud(.080,.074,-.043,-.004),shroud(.092,.086,-.047,-.004),shroud(.098,.093,-.06,-.004),shroud(.108,.104,-.13,-.008),
      shroud(.118,.112,-.22,-.012)],{caps:[true,false]}),'black',{crease:50}));
    if (near) out.push(piece('COLUMN_SEAMS',[-1,1].map(s=>tube([[s*.0490,-.004,-.061],[s*.0542,-.008,-.130],[s*.0592,-.012,-.215]].map(onColumn),.0015,{seg:4})),'dark'),
      // Lever that frees the height of the column.
      piece('COLUMN_LEVER',tube(curve([[-.018,-.050,-.112],[-.046,-.062,-.104],[-.074,-.068,-.092]],3).map(onColumn),u=>.0040+.0034*smooth(.45,.8,u),{seg:7}),'black'));
    if (!far) {
      const stalks=[], tips=[], marks=[];
      for (const s of [-1,1]) {
        const p=curve([[s*.044,.012,-.074],[s*.085,.022,-.073],[s*.128,.037,-.068],[s*.156,.045,-.064]],near?3:2).map(onColumn);
        stalks.push(tube(p,u=>.0052+.0042*smooth(.35,.6,u),{seg:near?8:5}));
        tips.push(tube([p.at(-1),add(p.at(-1),mul(unit(sub(p.at(-1),p.at(-2))),.007))],u=>.0094-.002*u,{seg:near?8:5}));
        if (near) for (const [k,wide] of [[4,.0016],[5,.0032],[6,.0016]]) { const D=unit(sub(p[k+1],p[k-1])), r=.0052+.0042*smooth(.35,.6,k/9)+.0009; marks.push(tube([sub(p[k],mul(D,wide/2)),add(p[k],mul(D,wide/2))],r,{seg:8})); }
        stalks.push(spun([[-.012,.017],[.004,.017],[.007,.013],[.007,0]],near?14:8,chain(turn('y',s*90),move(s*.050,.011,-.075),onColumn)));
      }
      out.push(piece('COLUMN_STALKS',stalks,'black'),piece('STALK_TIPS',tips,'lead'));
      if (near) out.push(piece('STALK_MARKS',marks,'number'));
      // Ignition lock with its worn metal ring, right of the column.
      const lock=chain(turn('y',-14),on(.226,.632,.002));
      out.push(piece('IGNITION_POD',spun([[-.03,.030],[.016,.0275],[.019,.0245],[.019,0]],near?20:12,lock),'black'),
        piece('IGNITION_RING',spun([[.018,.0225],[.0225,.022],[.0235,.0205],[.0222,.0185],[.0215,.0125],[.0205,.012],[.0205,0]],near?22:12,lock),'agedGold'),
        piece('IGNITION_SLOT',[spun([[.0205,.0092],[.0228,.009],[.0235,.008],[.0235,0]],near?12:8,lock),box(.0022,.010,.0012,{place:chain(move(0,0,.0245),lock)})],
          'gasket'));
      if (near) { // the key, with its ring and a leather tag
        const bow=rounded([[-.0115,0,.003],[.0115,0,.003],[.0125,.0120,.005],[.0070,.0205,.005],[-.0070,.0205,.005],[-.0125,.0120,.005]],2);
        out.push(piece('KEY_BLADE',[box(.0022,.0080,.0140,{place:chain(move(0,0,.0300),lock)}),tube(circle(.0105,16).map(([a,b])=>lock([a,b-.0105,.0515])),.0010,{seg:5,closed:true})],'steel'),
          piece('KEY_BOW',pierced(bow,[circle(.0032,8).map(([a,b])=>[a,b+.0152])],.0046,{back:true}).map(([a,b,w])=>[w-.0023,a,b+.0363]).map(lock),'black'),
          piece('KEY_TAG',plate(rounded([[-.0085,0,.004],[.0085,0,.004],[.0110,-.0400,.009],[-.0110,-.0400,.009]],3),.0024,{bevel:.0008,place:chain(turn('y',16),move(0,-.0195,.0500),lock)}),'strap'));
      }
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

    if (near) {
      // Lid of the fuse box in the lower panel, with a finger notch, and the screws of both panels.
      const kneeAt=(x,k)=>{ const [,,z]=face(x,.6), i=Math.min(drop.length-2,Math.floor(k)), [y,d]=S.mix(drop[i],drop[i+1],k-i); return [x,.6+.012*smooth(.2,.12,Math.abs(x-.32))+y,z+d]; };
      const outline=rounded([[.485,1.7,.15],[.635,1.7,.15],[.635,3.6,.15],[.485,3.6,.15]].map(([x,k])=>[x,k*.06,.008]),2).flatMap((p,i,o)=>{ const q=o[(i+1)%o.length], n=Math.max(1,Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/.018)); return range(n,j=>S.mix(p,q,j/n)); }).map(([x,k])=>kneeAt(x,k/.06));
      const out_=(x,k)=>unit(add(cross(sub(kneeAt(x-.01,k),kneeAt(x+.01,k)),sub(kneeAt(x,k-.1),kneeAt(x,k+.1))),[0,0,1e-9])), way=(x,k)=>{ const n=out_(x,k); return n[2]<0?mul(n,-1):n; };
      out.push(piece('FUSE_LID',bead(outline,outline.map(()=>[0,-.2,1]),.0018,2),'dark'));
      out.push(piece('PANEL_SCREWS',[[.660,2.2],[.455,2.2],[.180,2.2],[.560,1.95]].map(([x,k])=>{ const n=way(x,k); return spun([[-.001,.0088],[.0014,.0084],[.0024,.0062],[.0012,.0046],[.0012,0]],10,frame(kneeAt(x,k),[1,0,0],unit(cross(n,[1,0,0])),n)); }),'black'));
    }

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
      if (near) {
        // Keys stand on their printed places: x and y come from the pixels of the picture.
        const X=p=>(p-215)*.1725/430, Y=p=>(61-p)*.0462/122, key=(x,y,w,h)=>tile(on3(front),[X(x)+.0003,Y(y+h)+.0003,X(x+w)-.0003,Y(y)-.0003],-.0005,.0030,.0008), say=(t,x,y,h)=>words(t,h,.17).map(chain(move(X(x),Y(y),.0048),front));
        out.push(piece('STEREO_KEYS',[...range(6,i=>key(98+i*35,86,31,17)),...range(6,i=>key(318+(i%3)*34,34+Math.floor(i/3)*24,28,15)),key(318,86,96,17)],'blueGrey'),
          piece('STEREO_KEY_WORDS',[...range(6,i=>say(String(i+1),113.5+i*35,94.5,.0036)),say('BND',332,41.5,.0024),say('LOC',366,41.5,.0024),say('DISP',400,41.5,.0022),
            // The sign for eject, a triangle over a bar: the line font has no J.
            ...[[[-.0024,-.0002],[.0024,-.0002],[0,.0022]],[[-.0024,-.0017],[.0024,-.0017],[.0024,-.0008],[-.0024,-.0008]]].map(l=>flat(l).map(chain(move(X(366),Y(94.5),.0048),front)))],'dark'));
        // Slot for the disc with a lip above and below, a rim round the display and round the whole set.
        out.push(piece('STEREO_SLOT',tile(on3(front),[X(104),Y(21),X(340),Y(12)],-.0005,.0019,.0002),'dark'),
          piece('STEREO_LIPS',[[25.5,21.5],[11.5,7.5]].map(([a,b])=>tile(on3(front),[X(100),Y(a),X(344),Y(b)],-.0005,.0032,.0010)),'lead'),
          piece('STEREO_RIMS',[tube(roundRect(.0845,.0208,.003,2).map(([a,b])=>screen([a,b,-.0008])),.0015,{seg:5,closed:true}),tube(roundRect(.1770,.0508,.005,2).map(([a,b])=>front([a,b,-.0005])),.0022,{seg:5,closed:true})],'black'));
      }
      const dial=chain(move(-.0658,.0003,0),front);
      out.push(piece('STEREO_KNOB',near?[loft([[0,.0135],[.0062,.0133],[.0074,.0126]].map(([w,r])=>range(48,i=>{ const a=i*TAU/48, q=r-(i%2?.0005:0); return dial([q*Math.cos(a),q*Math.sin(a),w]); }),),{caps:[false,false]}),spun([[.0074,.0124],[.0085,.0114],[.0078,.0075],[.0066,0]],24,dial)]:[spun([[0,.0135],[.0065,.0132],[.0085,.0118],[.0078,.0075],[.0066,0]],16,dial)],'lead'),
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
    const turned=[], wells=[], bars=[], rims=[], skirts=[];
    DIALS.forEach(([x,q,r],i)=>{
      const place=reader(x,q), n=near?26:16, name=['airflow','fan','warmth'][i];
      wells.push(lathe([[0,r],[-.007,r]],n).map(([d,u,v])=>[u,v,d]).facing(p=>[-p[0],-p[1],0]).map(place));
      turned.push(printedDisc(name,r,chain(move(0,0,-.0065),place),n,.56));
      wells.push(spun([[-.0065,r*.60],[-.0005,r*.58],[.0015,r*.53],[.0015,0]],n,place));
      if (near) skirts.push(loft([[.0010,r*.545],[.0050,r*.525],[.0062,r*.485],[.0062,r*.20]].map(([w,q],k)=>range(36,j=>{ const a=j*TAU/36, g=q-(j%2&&k<2?.0006:0); return place([g*Math.cos(a),g*Math.sin(a),w]); })),{caps:[false,false]}));
      const a=[90,42,-46][i], grip=chain(turn('z',-a),place);
      bars.push(plate(roundRect(r*.30,r*1.62,r*.14,3),.011,{bevel:.0032,steps:near?2:1,place:chain(move(0,0,.001),grip)}));
      rims.push(box(r*.06,r*.46,.0030,{place:chain(move(0,r*.52,.0127),grip)}));
    });
    out.push(piece('HEATER_FACES',turned,'paint'),piece('HEATER_WELLS',wells,'dark'),piece('HEATER_DIALS',bars,'black'),piece('HEATER_MARKS',rims,'number'));
    if (near) out.push(piece('HEATER_SKIRTS',skirts,'gasket',{crease:35}));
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
    if (near) {
      out.push(piece('SWITCH_PRINTS',prints,'paint'));
      out.push(piece('SWITCH_LIGHTS',[[.0985,.7915,4],[.0975,.7645,4],[.0965,.7375,4]].map(([x,q,a])=>tile(on3(chain(turn('z',a),reader(x,q,.0004))),[.0082,.0040,.0106,.0058],.0040,.0076,.0004)),'ledAmber',glows));
      out.push(piece('TRIM_SCREWS',[[.552,.640],[.532,.792],[.128,.830],[-.128,.640],[-.112,.540],[.118,.540],[.300,.628]].map(([x,q])=>bolt(.0028,on(x,q,.0002),true)),'steel'));
      // Two outlets for warm air below the windscreen, each with a frame and a row of vanes.
      const outlets=[.195,-.195].map(x=>frame([x,.8062,-.752],[-1,0,0],unit([0,.010,-.06]),unit([0,.06,.010])));
      out.push(piece('DEFROST_BEDS',outlets.map(at=>tile(on3(at),[-.150,-.0125,.150,.0125],-.002,.0016,.0002)),'dark'),
        piece('DEFROST_FRAMES',outlets.map(at=>tube(roundRect(.306,.031,.007,3).map(([a,b])=>at([a,b,.0010])),.0032,{seg:5,closed:true})),'black'),
        piece('DEFROST_VANES',outlets.flatMap(at=>[...range(15,i=>tile(on3(at),[-.1415+i*.0202,-.0125,-.1395+i*.0202,.0125],.0008,.0044,.0003)),tile(on3(at),[-.150,-.0010,.150,.0010],.0008,.0036,.0003)]),'gasket'));
    }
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
      const lockAt=chain(move(.032,.0002,.0060),frame(lidAt(-.40,-.045),[1,0,0],[0,.99,-.12]));
      out.push(piece('GLOVE_LOCK',[spun([[0,.0056],[.0024,.0054],[.0030,.0044],[.0022,.0036],[.0022,0]],14,lockAt),box(.0010,.0050,.0008,{place:chain(move(0,0,.0036),lockAt)})],'steel'));
      const gap=rounded([[-.225,-.026,.01],[-.225,-.098,.015],[-.635,-.098,.015],[-.635,-.026,.01]],2);
      out.push(piece('GLOVE_GAP',bead(gap.flatMap((p,i)=>{ const q=gap[(i+1)%gap.length], n=Math.ceil(Math.abs(q[0]-p[0])/.035)||1;
        return range(n,k=>lidAt(lerp(p[0],q[0],k/n),lerp(p[1],q[1],k/n))); }),[0,0,1],.0024,2),'dark'));
      out.push(piece('GLOVE_HANDLE',[panel(.062,.0125,.005,.004,chain(move(.010,0,.005),frame(lidAt(-.40,-.045),[1,0,0],[0,.99,-.12])),1),
        panel(.016,.0125,.004,.004,chain(move(-.036,0,.005),frame(lidAt(-.40,-.045),[1,0,0],[0,.99,-.12])),1)],'vent'));
    }
    return out;
  }
  function sewnSeam(t) { // the seam with a point to each side of it
    const row=edgeAt(t), mid=row.slice(2,5), h=.0045, D=unit(row.slice(5,8));
    const before=edgeAt(t-.05).slice(2,5), after=edgeAt(t+.05).slice(2,5), N=unit(cross(sub(after,before),D)), up=N[1]+N[2]<0?mul(N,-1):N;
    return { up, mid, left:add(mid,add(mul(D,h),mul(up,.0008))), right:add(mid,add(mul(D,-h),mul(up,.0008))) };
  }

  function steering(detail) {
    // The steering node is in wheel space. Its donor matrix supplies the tilt.
    const near=detail==='near', far=detail==='far', radius=.166, extra={ slot:'STEERINGWHEEL' }, out=[];
    const rad=a=>a*Math.PI/180, seg=pick(detail,16,9,5);
    // Leather rim: thicker where the thumbs lie above and below the side spokes.
    const fat=a=>{ const d=Math.abs(((a+540)%360)-180), s=Math.min(d,180-d), below=a>180?1:0;
      return .0136+.0024*Math.exp(-(((s-(below?20:24))/11)**2))+.0008*smooth(60,35,s); };
    const arc=(from,to)=>{
      const n=Math.max(2,Math.round((to-from)/pick(detail,4,8,20)));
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
    const n=pick(detail,48,24,14), round=(points,k=n)=>lathe(points,k).map(([d,u,v])=>[u,v,d]);
    // Behind the ring a cone with three grooves goes down to the column.
    out.push(piece('WHEEL_HUB',round([...(far?[]:[[-.042,.030],[-.0400,.0335],...(near?[-.0375,-.0335,-.0295].flatMap(z=>[[z,.0345],[z+.0010,.0325],[z+.0020,.0325],[z+.0030,.0348]]):[]),[-.0235,.0360]]),[-.021,.040],[-.012,.0425],[-.0065,.043]],pick(detail,26,24,14)),'black',extra));
    // Round centre: polished gold ring with six screws, black button inside.
    out.push(piece('HORN_RING',round([[-.0075,.0455],[-.0035,.0468],[.0015,.0462],[.0048,.0435],[.0062,.0395],[.0066,.031],[.0058,.0283],[.0025,.0272],
      [.0008,.0268]]),'agedGold',extra));
    out.push(piece('HORN_BUTTON',round([[.0005,.0270],[.0034,.0262],[.0052,.0235],[.0064,.017],[.0068,.009],[.0068,0]]),'glossBlack',extra));
    if (!far) {
      const bolts=[], sockets=[];
      for (let i=0;i<6;i++) {
        const a=(i+.5)*TAU/6, at=move(.0368*Math.cos(a),.0368*Math.sin(a),0);
        if (near) { // a screw with a real hexagon hole, sunk a little into the ring
          bolts.push(spun([[.0060,.0052],[.0086,.0050],[.0096,.0042],[.0096,.0026]],14,at),spun([[.0096,.0026],[.0072,.0024]],6,at));
          sockets.push(flat(circle(.0024,6),.0072).map(at),spun([[.0067,.0062],[.0069,.0053]],14,at));
        } else { bolts.push(spun([[.006,.0047],[.0080,.0043],[.0084,0]],8,at)); sockets.push(flat(circle(.0021,6),.0088).map(at)); }
      }
      out.push(piece('HUB_FASTENERS',bolts,'spokes',extra),piece('HUB_SOCKETS',sockets,'dark',extra));
      // A small gold shield without any name.
      out.push(piece('HORN_MARK',plate(rounded([[-.0075,.0095,.002],[0,.0075,.001],[.0075,.0095,.002],[.0065,-.003,.006],[0,-.0105,.002],[-.0065,-.003,.006]],3),
        .0012,{bevel:.0005,place:move(0,.001,.0066)}),'brassCan',extra));
      // Red crossed stitches along the inner edge of the rim and on the sleeves.
      const threads=[], stitch=(p,q,up)=>threads.push(near?bead([add(p,mul(up,.0003)),add(q,mul(up,.0003))],[up,up],.00075,2,false):thread(p,q,up,.0007));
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
      // The leather of the spokes has a hem at the metal and a seam along both edges.
      if (near) for (const a of angles) for (const side_ of [-1,1]) { const p=range(5,i=>{ const r=lerp(.108,.148,i/4); return turn('z',a)([r,side_*lerp(.0165,.0215,i/4),lerp(-.0025,.0085,smooth(.10,.150,r))]); }); threads.push(...stitches(p,p.map(()=>[0,0,1]),{long:.0044,gap:.0028,r:.0007})); }
      out.push(piece('RIM_SEAMS',threads,'ledRed',extra));
      // Joints between the smooth and the grained leather.
      const joints=[38,142,218,322].map(a=>{ const g=range(seg,k=>inner(a,k*TAU/seg)); return bead(g.map(p=>p.P),g.map(p=>p.N),.0011,2); });
      if (near) joints.push(...angles.map(a=>tube(range(14,k=>{ const t=k*TAU/14, c=Math.cos(t), v=Math.sin(t); return turn('z',a)([.1035,.0222*Math.sign(c)*Math.abs(c)**.8,.0058*Math.sign(v)*Math.abs(v)**.9-.0085]); }),.0013,{seg:4,closed:true})));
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

  // Padding: rows of channels across the middle of the backrest and of the cushion. The height fades out at the piping.
  const channels=(from,to,count)=>({ from, to, lift:v=>{ const k=(v-from)/(to-from)*count; return k<=0||k>=count?0:Math.sin(Math.PI*(k%1))**.55; }, rows:steps=>range(count,i=>steps.map(k=>lerp(from,to,(i+k)/count))).flat().concat(to) });
  const BACK=channels(.425,.745,7), BASE=channels(.150,.800,6), PAD=.0062;
  const padded=(c,v)=>shellOut(.0004+PAD*BACK.lift(v)*smooth(0,.085,split(v)[0]-Math.abs(c)))(c,v);
  const paddedBase=(c,v)=>cushionOut(.0004+PAD*BASE.lift(v)*smooth(0,.085,splitC(v)-Math.abs(c)))(c,v);

  function seats(detail) {
    const near=detail==='near', far=detail==='far', out=[],
      both=make=>[-SEAT_X,SEAT_X].flatMap(x=>[make(x)].flat(Infinity).map(s=>s instanceof Skin?shifted(s,x):s.map(move(x,0,0))));
    const shifted=(s,x)=>{ const m=Object.assign(Object.create(Skin.prototype),s); m.positions=s.positions.map((v,i)=>i%3?v:v+x); return m; };
    const vs=near?HEIGHTS:HEIGHTS.filter((_,i)=>i%(far?4:2)===0||i>=HEIGHTS.length-(far?1:2)),
      cs=ACROSS.filter((_,i)=>!far||i%2===0).flatMap(c=>c?[-c,c]:[0]).sort((a,b)=>a-b), top=1.1205;
    const rows=vs.filter(v=>v>.33&&v<top), edge=[.32,...rows,top];
    const w=v=>upright(v)[1], hole=(s,back)=>rounded(SLOT,near?4:2).map(([x,y])=>[acrossAt(s*x,w(y),back),y]);
    const line=edge.map(v=>[split(v)[0],v]), sorted=l=>l.slice().sort((a,b)=>a-b).filter((v,i,o)=>!i||v-o[i-1]>1e-4);
    const middle=[...line.map(([c,v])=>[c,v]),...line.map(([c,v])=>[-c,v]).reverse()], inner_=near?[-.5,-.42,-.36,-.28,-.14,0,.14,.28,.36,.42,.5]:cs;
    const steps=near?[0,.12,.32,.5,.68,.88]:[0,.5], between=(l,p)=>sorted([...l.filter(v=>v<p.from-.004||v>p.to+.004),...p.rows(steps)]);
    // The black middle has the grain of a woven cloth.
    const woven=far?{}:{uv:(a,b)=>picAt('carpet',S.clamp(.5+a*.42,0,1),S.clamp(b*.86,0,1))};
    const front=new Skin(middle,far?[]:[hole(1,false),hole(-1,false)],inner_,far?vs:between(vs,BACK),far?shell:padded,{out:[0,.2,-1],...woven});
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
    out.push(piece('CUSHION_INSERTS',both(()=>new Skin([...inner,...inner.map(([c,v])=>[-c,v]).reverse()],[],inner_,far?vsC:between(vsC,BASE),far?cushion:paddedBase,{out:[0,1,-.4]})),'redCloth'));
    out.push(piece('SEAT_BASES',both(()=>block(.300,.062,.33,0,.232,.075,0)),'black'));
    if (far) return out;

    // Leather pads on the shoulders, hips and thighs: low pillows on the cloth, sewn on near their edge.
    const threads=[], darkThreads=[], sew=(surface,places,l,list=threads)=>{ const p=places.map(q=>surface(l)(...q)), u=places.map((q,i)=>unit(sub(surface(l+.01)(...q),p[i]))); list.push(...stitches(p,u,{long:.0072,gap:.0052})); };
    const pillow=(surface,c0,v0,rc,rv,s,tall,shape=0)=>{
      const round_=(n,k)=>range(n,i=>{ const a=i*TAU/n, e=p=>Math.sign(p)*Math.abs(p)**.8;
        return [c0+k*rc*e(Math.cos(a))+k*shape*Math.sin(a),v0+k*rv*e(Math.sin(a))]; }).map(([c,v])=>[s*c,v]);
      const lift=(c,v)=>{ const y=(v-v0)/rv, x=(s*c-c0-shape*y)/rc, r=Math.min(1,Math.abs(x)**2.5+Math.abs(y)**2.5); return -.0012+tall*(1-r*r); };
      if (near) { const p=round_(28,.80), l=[...p,p[0]], P=l.map(q=>surface(lift(...q))(...q)); threads.push(...stitches(P,l.map((q,i)=>unit(sub(surface(lift(...q)+.01)(...q),P[i]))),{long:.0072,gap:.0052})); }
      // Cut along the same lines as the cloth below, so that no cloth comes through.
      const seat=surface===cushionOut?vsC:vs, finer=cs.flatMap((c,i)=>i?[(c+cs[i-1])/2,c]:[c]);
      return new Skin(round_(near?24:12,1),[],finer,seat,(c,v)=>surface(lift(c,v))(c,v),{out:surface===cushionOut?[0,1,0]:[0,.1,-1]});
    };
    const pads=[1,-1].flatMap(s=>[pillow(shellOut,.83,.842,.115,.066,s,.0085,.02),pillow(shellOut,.84,.495,.125,.112,s,.0090),
      pillow(cushionOut,.86,.40,.125,.25,s,.0100)]);
    out.push(piece('SEAT_PADS',both(()=>pads),'gasket'));
    // Piping between the two cloths, rings round the belt holes and their walls.
    const along3=(surface,places,r,steps_,closed)=>bead(places.map(p=>surface(0)(...p)),places.map(p=>sub(surface(.01)(...p),surface(0)(...p))),r,steps_,closed);
    const upLine=(k,n)=>range(n,i=>{ const v=lerp(.335,.985,i/(n-1)); return [split(v)[0]+k,v]; }), baseLine=(k,n)=>range(n,i=>{ const v=lerp(0,.9,i/(n-1)); return [splitC(v)+k,v]; });
    const flip=(l,s)=>l.map(([c,v])=>[s*c,v]);
    const seams=[1,-1].flatMap(s=>[along3(shellOut,flip(upLine(0,near?30:12),s),.0029,near?3:2,false),along3(cushionOut,flip(baseLine(0,near?18:7),s),.0029,near?3:2,false)]);
    // On the back: a seam down each side and one across below the head.
    const backLine=(y0,y1,c,n)=>range(n,i=>[c,lerp(y0,y1,i/(n-1))]);
    seams.push(...[1,-1].map(s=>along3(shellOut,flip(backLine(.35,1.045,1.36,near?24:10),s),.0018,2,false)));
    out.push(piece('SEAT_SEAMS',both(()=>seams),'dark'));
    const walls=[], rings=[];
    for (const s of [1,-1]) {
      const a=hole(s,false).map(p=>shell(...p)), b=hole(s,true).map(p=>shell(...p)), m=mul(a.reduce(add,[0,0,0]),1/a.length);
      walls.push(loft([a,b],{caps:[false,false]}).facing(p=>[m[0]-p[0],m[1]-p[1],0]));
      rings.push(...[false,true].map(back=>along3(shellOut,hole(s,back),.0065,near?4:2,true)));
    }
    out.push(piece('HARNESS_SLOTS',both(()=>walls),'dark'),piece('SLOT_FRAMES',both(()=>rings),'black'));
    // Sewn name on the headrest.
    const letters=words('sparco',.030,.24).map(S.scale(.84,1.3,1)).map(p=>shellOut(.0022)(acrossAt(p[0],w(1.012+p[1]),false),1.012+p[1]));
    out.push(piece('SEAT_NAME',both(()=>[letters,flat([[-.056,-.0225],[.069,-.0225],[.069,-.0185],
      [-.056,-.0185]]).map(p=>shellOut(.0022)(acrossAt(p[0],w(1.012+p[1]),false),1.012+p[1]))].map(s=>s.facing([0,.2,-1]))),'cream'));
    // Hard shield on the lower back, with a rolled edge.
    const backAt=(x,y,l)=>shellOut(l)((x<0?-1:1)*acrossAt(Math.max(1e-5,Math.abs(x)),w(y),true),y);
    const shield=ccw(rounded([[-.112,.350,.02],[.112,.350,.02],[.128,.640,.035],[-.128,.640,.035]],near?5:2)).flatMap((p,i,o)=>{ const q=o[(i+1)%o.length], m=Math.max(1,Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/(near?.045:.12))); return range(m,k=>S.mix(p,q,k/m)); });
    const rimOf=(e,l)=>inset(shield,e).map(([x,y])=>backAt(x,y,l));
    out.push(piece('SEAT_SHIELDS',both(()=>[new Skin(inset(shield,.0045),[],near?.04:.12,near?.05:.15,(x,y)=>backAt(x,y,.0058),{out:[0,0,1]}),
      loft([rimOf(0,-.0010),rimOf(0,.0040),rimOf(.0015,.0055),rimOf(.0045,.0058)],{caps:[false,false]}).facing(p=>[p[0],p[1]-.5,.02])]),'gasket',{crease:60}));
    if (near) {
      for (const s of [1,-1]) {
        sew(shellOut,flip(upLine(.050,28),s),.0003,darkThreads); sew(cushionOut,flip(baseLine(.045,16),s),.0003,darkThreads);
        sew(shellOut,flip(upLine(-.028,28).filter(([,v])=>v<.76||v>.86),s),.0010); sew(shellOut,flip(backLine(.35,1.045,1.32,24),s),.0003,darkThreads);
      }
      for (let i=0;i<=7;i++) { const y=lerp(BACK.from,BACK.to,i/7), e=split(y)[0]-.045; sew(shellOut,range(9,k=>[lerp(-e,e,k/8),y]),.0009); }
      out.push(piece('SEAT_STITCHES',both(()=>threads),'leather'),piece('SEAT_STITCHES_DARK',both(()=>darkThreads),'gasket'));
      out.push(piece('SHIELD_CLIPS',both(()=>[[-.095,.375],[.095,.375],[.108,.612],[-.108,.612]].map(([x,y])=>{ const P=backAt(x,y,.0058), N=unit(sub(backAt(x,y,.0158),P)); return spun([[-.001,.0085],[.0016,.0080],[.0026,.0058],[.0016,.0042],[.0016,0]],12,frame(P,[1,0,0],unit(cross(N,[1,0,0])),N)); })),'black'));
    }

    // ---- belts ----
    // A strap of 45 mm. One that lies on the seat needs no face underneath.
    const strap=(path,ups,lying=true,wide=.0225)=>{
      const many=Array.isArray(ups[0]), s=new Shape(), rows_=path.map((p,i)=>{
        const D=unit(sub(path[Math.min(path.length-1,i+1)],path[Math.max(0,i-1)])), W=unit(cross(D,many?ups[i]:ups)), U=unit(cross(W,D));
        return [[-1,-1],[-1,1],[1,1],[1,-1]].map(([a,b])=>add(p,add(mul(W,-a*wide),mul(U,b*.0011))));
      });
      for (let i=0;i<path.length-1;i++) for (let k=0;k<(lying?3:4);k++) s.quad(rows_[i][k],rows_[i+1][k],rows_[i+1][(k+1)%4],rows_[i][(k+1)%4]);
      return s;
    };
    const belts=[], labels=[], buckles=[], tongues=[], tabs=[], sewn=[];
    const lift=.0098, onSeat=(x,y,l=lift)=>shellOut(l)(acrossAt(x,w(y),false),y), wayAt=y=>lerp(.040,.071,smooth(.42,.80,y));
    for (const s of [1,-1]) {
      const path=[...[.797,.78,.755,.72,.68,.64,.60,.56,.52,.48,.44].map(y=>onSeat(s*wayAt(y),y)),[s*.040,.394,.232],[s*.036,.369,.200],[s*.028,.362,.165]];
      belts.push(strap([[s*.0725,.812,path[0][2]+.030],...path],[0,.72,-.69]));
      // The printed pad is a flat sleeve round the strap.
      const from=.735, to=.545, count=near?9:4, rail=range(count+1,i=>{ const y=lerp(from,to,i/count); return [s*wayAt(y),y]; });
      const sleeve=(l,h)=>rail.map(([x,y])=>[-h,h].map(k=>onSeat(x+k,y,l)));
      const rows_=sleeve(lift+.0042,.0262), face_=new Shape();
      for (let i=0;i<count;i++) {
        const [a,b]=rows_[i], [d,c]=rows_[i+1], T=(j,k)=>inside(false,'belt',1-j/count,k);
        face_.quad(a,b,c,d,T(i,0),T(i,1),T(i+1,1),T(i+1,0)); // the name reads upwards
      }
      labels.push(face_.facing([0,.2,-1]));
      const low=sleeve(lift-.003,.0262);
      belts.push(loft([rows_.map(r=>r[0]),low.map(r=>r[0])],{closed:false}).facing([-1,0,0]),loft([rows_.map(r=>r[1]),low.map(r=>r[1])],{closed:false}).facing([1,0,0]));
      for (const i of [0,count]) belts.push(loft([rows_[i],low[i]],{closed:false}).facing([0,i?-1:1,0]));
      // Adjuster: black frame with a crossbar and a lifting tab, the loose end of the strap hangs below it.
      const y=.452, x=s*wayAt(y), P=onSeat(x,y,lift+.004), Q=onSeat(x,y+.01,lift+.004), V=unit(sub(Q,P)), at=frame(P,[1,0,0],V,unit(cross([1,0,0],V)).map(v=>-v));
      buckles.push(tube(roundRect(.060,.034,.006,near?2:1).map(([a,b])=>at([a,b,0])),.0036,{seg:near?6:4,closed:true}),box(.054,.007,.004,{bevel:near?.0012:0,place:chain(move(0,.002,0),at)}),
        box(.040,.0105,.0028,{bevel:near?.0010:0,place:chain(turn('x',-24),move(0,.0165,.0050),at)}));
      const hung=onSeat(s*wayAt(.446),.446,lift+.0052), end=[s*.041,.4015,.2175], down=unit(sub(hung,end));
      tabs.push(tile(on3(frame(hung,[1,0,0],down,unit(cross([1,0,0],down)).map(v=>-v))),[-.0215,-.030,.0215,.002],-.0010,.0012,.0003));
      if (near) for (const k of [.0030,-.0260]) { const f=frame(hung,[1,0,0],down,unit(cross([1,0,0],down)).map(v=>-v)), l=[[-.018,k],[.018,k]].map(([a,b])=>f([a,b-.002,.0012])); sewn.push(...stitches(l,l.map(()=>[0,.6,-.8]),{long:.0042,gap:.0022,r:.0006})); }
      // Lap belt over the thigh bolster, down to a hook on the floor.
      belts.push(strap(curve([[s*.030,.362,.150],[s*.075,.368,.172],[s*.125,.405,.192],[s*.168,.4215,.200],[s*.2025,.387,.206],[s*.214,.31,.212],[s*.216,.205,.216]],
        near?4:1),[.02,.5,-.86],false));
      buckles.push(box(.012,.030,.050,{bevel:near?.002:0,place:move(s*.216,.192,.2165)}));
      tongues.push(tile((a,b,l)=>[s*.032+a,.3640+l,.157+b],[-.012,-.020,.012,.020],-.002,.0022,.0006));
      if (near) tongues.push(tube(rounded([[-.022,-.008,.004],[.022,-.008,.004],[.022,.006,.004],[-.022,.006,.004]],2).map(([a,b])=>[s*(.049+b*.9),.3665+Math.abs(b)*.15,.166+a*.95]),.0022,{seg:6,closed:true}));
      // Behind the seat both straps run back over the bar of the cage and are buckled round it.
      const b=[s*.0725,.806,0], z=shellOut(.004)(s*acrossAt(.0725,w(.806),true),.806)[2], Rb=HARNESS.r+.0034, turnOn=a=>[s*.066,HARNESS.y+Rb*Math.sin(a),HARNESS.z+Rb*Math.cos(a)];
      belts.push(strap([[b[0],.8095,z-.020],[b[0],.806,z+.006],[s*.068,.790,lerp(z,HARNESS.z,.45)],turnOn(100*Math.PI/180)],[0,1,.12],false),
        strap(range(near?12:5,i=>turnOn(lerp(100,-165,i/(near?11:4))*Math.PI/180)),range(near?12:5,i=>{ const a=lerp(100,-165,i/(near?11:4))*Math.PI/180; return [0,Math.sin(a),Math.cos(a)]; }),false));
      const mid=S.mix([s*.068,.790,lerp(z,HARNESS.z,.45)],turnOn(100*Math.PI/180),.55), D=unit(sub(turnOn(100*Math.PI/180),[s*.068,.790,lerp(z,HARNESS.z,.45)])), f=frame(add(mid,[0,.0036,0]),[1,0,0],D,unit(cross(D,[1,0,0])));
      buckles.push(tube(roundRect(.060,.036,.005,near?2:1).map(([a,c])=>f([a,c,0])),.0032,{seg:near?6:4,closed:true}),box(.054,.006,.0045,{bevel:near?.001:0,place:f}));
    }
    // Between the legs one strap goes down through the cushion.
    belts.push(strap([[0,.3625,.120],[0,.3600,.090],[0,.3515,.072],[0,.336,.066]],[[0,1,0],[0,1,0],[0,.8,-.6],[0,.3,-1]]));
    // The lock: a housing with a broken edge, a red push button in its own frame.
    const lock=frame([0,.3530,.139],[-1,0,0],[0,0,-1],[0,1,0]), housing=(k,h)=>roundRect(.068*k,.050*k,.011*k,near?4:2).map(([a,b])=>lock([a,b,h]));
    out.push(piece('SHOULDER_HARNESSES',both(()=>[belts,tabs]),'belt'),piece('BELT_LABELS',bothPrinted(labels),'paint'),
      piece('BELT_ADJUSTERS',both(()=>buckles),'gasket'),piece('BELT_BUCKLES',both(()=>loft([housing(.93,0),housing(1,.003),housing(1,.0135),housing(.965,.0170),housing(.88,.0186)])),'black',{crease:50}),
      piece('BELT_TONGUES',both(()=>tongues),'polish'),
      piece('BELT_RELEASE',both(()=>tile(on3(lock),[-.0140,.0015,.0140,.0165],.0170,.0222,.0014)),'red'));
    if (near) out.push(piece('BELT_STITCHES',both(()=>sewn),'trim'),piece('BUCKLE_FRAMES',both(()=>[tube(roundRect(.0320,.0190,.003,2).map(([a,b])=>lock([a,b+.0090,.0186])),.0014,{seg:6,closed:true}),
      ...[-.0085,-.0125,-.0165].map(v=>tile(on3(lock),[-.018,v-.0010,.018,v+.0010],.0180,.0202,.0005))]),'lead'));
    function bothPrinted(l) { return [-SEAT_X,SEAT_X].flatMap(x=>l.map(s=>s.map(move(x,0,0)))); }

    // Steel side brackets with lightening holes, bolted to the shell, on sliders with a release bar, and the tilt levers beside the backs.
    const rails=[], knobs=[], brackets=[], bolts=[];
    for (const s of [-1,1]) {
      rails.push(block(.030,.014,.42,s*.150,.175,.075,near?.002:0,1),block(.020,.012,.36,s*.150,.189,.075,0));
      const at=frame([s*.162,.232,.075],[0,0,-s],[0,1,0],[s,0,0]);
      const outline=rounded([[-.165,-.042,.004],[.165,-.042,.004],[.165,.006,.012],[.120,.042,.014],[-.120,.042,.014],[-.165,.006,.012]],near?3:1);
      brackets.push(pierced(outline,near?[[-.092,.017],[0,.020],[.092,.017]].map(([x,r])=>circle(r,14).map(([a,b])=>[a+x,b-.006])):[],.0042,{back:true}).map(at));
      for (const z of [-.138,.138]) bolts.push(...bolt(.0052,chain(move(z,-.024,.0042),at),near));
      for (const z of [-.088,.088]) bolts.push(...bolt(.0052,chain(move(z,.0285,.0042),at),near));
      knobs.push(tube(range(near?12:8,i=>{ const a=i*TAU/(near?12:8); return [s*.205,.395+.027*Math.cos(a),.318+.016*Math.sin(a)]; }),.0045,{seg:near?5:4,closed:true}),tube([[s*.190,.395,.318],[s*.203,.395,.318]],.0085,{seg:near?10:6}));
    }
    out.push(piece('SEAT_RAILS',both(()=>rails),'steel'),piece('SEAT_BRACKETS',both(()=>brackets),'lead'),piece('SEAT_BOLTS',both(()=>bolts),'steel'),piece('SEAT_LEVERS',both(()=>knobs),'black'));
    out.push(piece('SEAT_SLIDER_BARS',both(()=>tube(curve([[-.146,.192,-.100],[-.146,.196,-.165],[-.120,.202,-.186],[0,.204,-.190],[.120,.202,-.186],[.146,.196,-.165],[.146,.192,-.100]],near?2:1),.0048,{seg:near?6:5})),'steel'));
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
    const base=inset(ccw(BOOT),.004), turns=near?44:far?10:18, foot=curve(base,3,true), round=range(turns,i=>foot[Math.floor(i*foot.length/turns)]);
    const neck=[0,.514,-.236], levels=pick(detail,[0,.06,.13,.20,.28,.36,.45,.54,.63,.72,.81,.90,1],[0,.25,.5,.75,1],[0,1]);
    const bootAt=(h,[x,q],more=0)=>{
      const P=on(x,q,-.003)([0,0,0]), a=Math.atan2(P[2]-neck[2],P[0]), k=h**.72,
        fold=1+(near?.055*Math.sin(h*TAU*2.6+.5*Math.sin(2*a)):0)*Math.sin(Math.PI*Math.min(1,h*1.05))+.070*Math.sin(5*a+6*h)*Math.sin(Math.PI*Math.min(1,h*1.05))+.035*Math.sin(11*a-5*h)*Math.sin(Math.PI*h);
      const r=lerp(Math.hypot(P[0],P[2]-neck[2]),.0165,k)*(h<1?fold:1)+more;
      return [r*Math.cos(a),lerp(P[1],neck[1],h**1.5*.62+h*.38)+.006*Math.sin(Math.PI*h),neck[2]+r*Math.sin(a)];
    }, boot=loft(levels.map(h=>round.map(p=>bootAt(h,p))),{caps:[false,false]});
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
      if (near) {
        out.push(piece('GEAR_SEAMS',seams.map(p=>pipe(p,.0008,4)),'vent'));
        // The gate of the five gears, let into the cap.
        const cap=frame([0,.6215,-.2335],[-1,0,0],[0,-.16,-.987],[0,.987,-.16]), gate=[[[-.0055,-.0046],[-.0055,.0046]],[[0,-.0046],[0,.0046]],[[.0055,-.0046],[.0055,.0046]],[[-.0055,0],[.0055,0]]];
        out.push(piece('GEAR_GATE',[...gate.map(([a,b])=>tile(on3(cap),[Math.min(a[0],b[0])-.0004,Math.min(a[1],b[1])-.0004,Math.max(a[0],b[0])+.0004,Math.max(a[1],b[1])+.0004],.0030,.0056,.0002)),
          ...[['1',-.0055,.0080],['2',-.0055,-.0080],['3',0,.0080],['4',0,-.0080],['5',.0055,.0080],['R',.0055,-.0080]].map(([t,a,b])=>words(t,.0032,.18).map(chain(move(a,b,.0056),cap)))],'number'));
        // Four sewn edges run up the boot, small screws hold its frame.
        const edges=[[1,1],[-1,1],[-1,-1],[1,-1]].map(([a,b])=>round.reduce((m,p)=>p[0]*a+(p[1]-.383)*b>m[0]*a+(m[1]-.383)*b?p:m));
        out.push(piece('BOOT_SEAMS',edges.flatMap(e=>{ const p=range(22,i=>bootAt(.03+i/21*.90,e,.0005)); return stitches(p,p.map(q=>unit(sub(q,[0,q[1]-.03,neck[2]]))),{long:.0052,gap:.0032,r:.0009}); }),'leather'));
        out.push(piece('CONSOLE_SCREWS',[[.0890,.480],[-.0890,.480],[.0865,.284],[-.0865,.284],[.092,.0365],[-.092,.0365]].map(([x,q])=>bolt(.0028,on(x,q,.0004),true)),'steel'));
      }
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
      if (near) out.push(piece('LID_GRIPS',lids.flatMap(([a,b])=>[.105,.1105,.116].map(q=>tile((u,v,l)=>on(u,v,l)([0,0,0]),[(a+b)/2-.020,q-.0012,(a+b)/2+.020,q+.0012],.0062,.0094,.0006))),'black'),
        piece('LID_HINGES',lids.flatMap(([a,b])=>[.25,.75].map(k=>tube([on(lerp(a,b,k)-.009,.2305,.0045)([0,0,0]),on(lerp(a,b,k)+.009,.2305,.0045)([0,0,0])],.0030,{seg:8}))),'black'));
      out.push(piece('CONSOLE_STRIP',new Skin(strip,[cupHole],TILE[0],TILE[1],lifted(0),{uv:carbon}),'paint'));
      const cupWall=[lineOn(cupHole,.0005),lineOn(cupHole.map(p=>p.map((v,i)=>lerp(cup[i],v,.9))),-.03)];
      out.push(piece('CUP_HOLDER',[loft(cupWall,{caps:[false,false]}).flip(),new Skin(cupHole.map(p=>p.map((v,i)=>lerp(cup[i],v,.9))),[],.05,.05,lifted(-.0299)),
        loop(lineOn(cupHole,.0012),.0024,near?7:4)],'glossBlack'));
    }
    const restRow=(z,w,y,h)=>[[-w,y-h],[-w*1.0,y-h*.45],[-w*.93,y-h*.12],[-w*.72,y],[0,y+.006],[w*.72,y],[w*.93,y-h*.12],[w*1.0,y-h*.45],[w,y-h]].map(([x,v])=>[x,v,z]);
    const rest=loft([[.171,.066,.505,.022],[.168,.074,.519,.036],[.176,.0785,.5285,.046],[.20,.080,.5345,.052],[.30,.081,.5385,.056],[.40,.081,.5385,.056],
      [.455,.080,.5345,.052],[.480,.0775,.5265,.044],[.488,.071,.515,.033],[.485,.064,.503,.021]].map(r=>restRow(...r)));
    out.push(piece('ARMREST_PAD',rest,'lead',{crease:70}));
    if (near) { // sewn edges along both sides of the armrest and across its ends
      const top=spline([[.171,.066,.505],[.176,.0785,.5285],[.20,.080,.5345],[.30,.081,.5385],[.40,.081,.5385],[.455,.080,.5345],[.480,.0775,.5265]]), at=(t,z)=>{ const [w,y]=top(z); return [t*w,y+.0062*(1-Math.min(1,Math.abs(t)/.72)**1.6)+.0004,z]; };
      const l=[...[-.70,.70].map(t=>range(24,i=>at(t,lerp(.186,.470,i/23)))),range(12,i=>at(lerp(-.68,.68,i/11),.200)),range(12,i=>at(lerp(-.68,.68,i/11),.456))], u=l.map((p,k)=>p.map(()=>k<2?[k?.35:-.35,.94,0]:[0,1,0]));
      out.push(piece('ARMREST_SEAMS',l.map((p,k)=>bead(p,u[k],.0013,2,false)),'dark'),piece('ARMREST_STITCHES',l.flatMap((p,k)=>[-.0042,.0042].flatMap(d=>stitches(beside(p,u[k],d),u[k],{long:.0070,gap:.0045}))),'leather'));
    }
    if (!far) out.push(piece('ARMREST_BOX',block(.148,.11,.300,0,.432,.327,.010,1),'gasket'),piece('ARMREST_LATCH',block(.034,.012,.008,0,.4865,.176,0),'black'));

    // Handbrake on the passenger's side of the console.
    const brake=curve([[-.097,.452,.118],[-.097,.474,.055],[-.0965,.502,-.022],[-.096,.531,-.098],[-.0955,.5455,-.136]],near?4:2);
    out.push(piece('HANDBRAKE',tube(brake,u=>lerp(.0125,.0148,smooth(.25,.45,u))-.0020*smooth(.93,1,u),{seg:near?12:far?5:8,flat:[.92,1.12],up:[0,1,0]}),'vent',
      {crease:60}));
    if (!far) {
      // Rubber sleeve with folds where the lever comes out of its slot, on a plate of its own.
      const foot_=curve([[-.0965,.446,.128],[-.0968,.462,.088],[-.0968,.481,.034],[-.0966,.494,-.002]],near?6:2), wave=u=>lerp(.0250,.0162,smooth(0,.95,u))+(near?.0018*Math.cos(u*TAU*6):.0035);
      out.push(piece('HANDBRAKE_SLEEVE',tube(foot_,wave,{seg:near?14:9,flat:[.82,1],up:[0,1,0]}),'rubber',{crease:35}));
      if (near) { // ribbed grip
        const l=brake.filter(p=>p[2]<-.030&&p[2]>-.126); out.push(piece('HANDBRAKE_RIBS',range(9,i=>{ const k=i/8*(l.length-1.01), j=Math.floor(k), p=S.mix(l[j],l[j+1],k-j), D=unit(sub(l[j+1],l[j])); return tube([sub(p,mul(D,.0024)),add(p,mul(D,.0024))],.0158,{seg:12,flat:[.92,1.12],up:[0,1,0]}); }),'rubber',{crease:35})); }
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
    out.push(piece('DOOR_CAPS',pair(tube(range(pick(detail,14,9,4),(i,n)=>{ const z=lerp(-.69,.66,i/(n-1)); const [x,y]=sill(z); return [x-.019,y-.003,z]; }),.0095,
      {seg:near?8:6,caps:[true,true]})),'black'));
    // Between the roll and the rubber of the window the top of the door is closed.
    out.push(piece('DOOR_LEDGES',pair(sheet(range(pick(detail,12,6,3),(i,n)=>{ const z=lerp(-.505,.655,i/(n-1)), t=(z+.527)/1.13; return [[.7070,sill(z)[1]+.0030,z],[lerp(.7572,.7507,t),.832+.0572*(z+.527),z]]; }),{out:[0,1,0]})),'gasket'));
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
    const speaker=flatOn(-.405,.355-armLine(-.405)[0],0), n=near?30:14;
    out.push(piece('DOOR_SPEAKERS',pair(spun([[-.001,.071],[.0045,.071],[.0035,.066],[.0015,.055],[.0030,.030],[.0045,.012],[.005,0]],n,speaker)),'dark'),
      piece('SPEAKER_BEZELS',pair(spun([[-.002,.080],[.005,.0792],[.0072,.0765],[.0070,.0725],[.0040,.0710]],n,speaker)),'black'));
    doorFittings(out,flatOn,cardUp,speaker,near);
    const crank=flatOn(-.205,.425-armLine(-.205)[0],0), m=near?14:8;
    out.push(piece('WINDOW_WINDERS',pair([spun([[-.002,.0245],[.0016,.0240],[.0030,.0215],[.0032,.0165],[.010,.0155],[.0135,.0125],[.0140,.0060],[.0128,.0050],[.0128,0]],m,crank),
      loft([[0,.0085],[-.030,.0072],[-.068,.0068]].map(([v,w])=>roundRect(w*2,.007,.003,2).map(([a,b])=>[a,v,.014+b]))).map(crank),
      spun([[.010,.0075],[.018,.0100],[.0215,.0086],[.0245,.0100],[.030,.0100],[.034,.0078],[.0345,0]],m,chain(move(0,-.066,0),crank))]),'black'));
    return out;
  }

  // What is screwed and sewn on to the door cards, only seen from close by.
  function doorFittings(out,flatOn,cardUp,speaker,near) {
    // Wire grille in front of the speaker, four screws in its ring.
    const wire=r=>tube(circle(r,near?22:12).map(([a,b])=>speaker([a,b,.0078+.0030*(1-(r/.07)**2)])),.0013,{seg:3,closed:true});
    out.push(piece('SPEAKER_GRILLES',pair([...(near?[.013,.027,.041,.055]:[.022,.048]).map(wire),...range(4,i=>tube([-1,-.5,0,.5,1].map(k=>speaker([k*.0705*Math.cos(i*TAU/8),k*.0705*Math.sin(i*TAU/8),.0078+.0030*(1-k*k)-.0008])),.0013,{seg:4}))]),'iron'));
    if (near) out.push(piece('SPEAKER_SCREWS',pair(range(4,i=>{ const a=(i+.5)*TAU/4; return bolt(.0024,chain(move(.0755*Math.cos(a),.0755*Math.sin(a),.0066),speaker),true); })),'steel'));
    // Seams with thread along the armrest and below the roll at the window.
    const tall=z=>sill(z)[1]-armLine(z)[0], line=(z0,z1,h)=>range(near?34:14,(i,n)=>{ const z=lerp(z0,z1,i/(n-1)); return [z,h(z)]; });
    const seams=[line(-.49,.62,()=>-.0330),line(-.47,.62,z=>tall(z)*.875)].map(l=>({ p:l.map(([z,h])=>card(z,h)), u:l.map(q=>cardUp(...q)) }));
    out.push(piece('DOOR_SEAMS',pair(seams.map(l=>bead(l.p,l.u,.0012,2,false))),'dark')); if (near) out.push(piece('DOOR_STITCHES',pair(seams.flatMap(l=>stitches(beside(l.p,l.u,-.0050),l.u,{long:.0085,gap:.0055}))),'leather'));
    // Map pocket at the bottom, open at the top, with a rolled lip.
    const bin=flatOn(.190,.285-armLine(.190)[0],0), L=.420, belly=u=>.030*(1-Math.abs(2*u/L)**5), wall=[[-.066,0],[-.063,.55],[-.052,.86],[-.010,1],[.034,1.05],[.050,1]];
    const us=(near?[-1,-.97,-.90,-.75,-.4,0,.4,.75,.90,.97,1]:[-1,-.95,-.75,0,.75,.95,1]).map(k=>k*L/2);
    out.push(piece('DOOR_POCKETS',pair(sheet(us.map(u=>wall.map(([b,k])=>bin([u,b,.0008+belly(u)*k]))),{out:[-1,0,0],thick:.0026})),'lead',{crease:50}));
    out.push(piece('POCKET_LIPS',pair(tube(us.map(u=>bin([u,.0510,.0002+belly(u)])),.0032,{seg:near?7:4})),'black'));
    if (near) out.push(
      piece('POCKET_LINES',pair([-.030,-.012,.006].map(b=>tube(us.slice(2,-2).map(u=>bin([u,b,.0008+belly(u)*lerp(.95,1.03,(b+.03)/.036)])),.0014,{seg:4}))),'black'));
    // Lamp in the lower corner at the back: it shows red to the rear when the door is open.
    const lampAt=flatOn(.590,.250-armLine(.590)[0],0);
    out.push(piece('DOOR_LAMPS',pair(tile(on3(lampAt),[-.032,-.013,.032,.013],-.002,.0052,.0016)),'black'),piece('DOOR_LAMP_LENSES',pair([tile(on3(lampAt),[.002,-.0095,.028,.0095],.0040,.0070,.0010)]),'red'),
      piece('DOOR_LAMP_GLASS',pair([tile(on3(lampAt),[-.028,-.0095,-.002,.0095],.0040,.0070,.0010)]),'white'));
    // Pin of the lock beside the window, knob for the outside mirror at the front.
    const pin=(z=>{ const [x,y]=sill(z); return [x-.019,y+.004,z]; })(.560);
    out.push(piece('LOCK_PINS',pair(lathe([[-.004,.0048],[0,.0048],[.004,.0040],[.018,.0044],[.024,.0052],[.027,.0042],[.0275,0]],near?10:6,{place:([d,a,b])=>[pin[0]+a,pin[1]+d,pin[2]+b]})),'black'));
    const stick=flatOn(-.500,.123,0);
    out.push(piece('MIRROR_KNOBS',pair([spun([[-.002,.0165],[.0024,.0160],[.0034,.0140],[.0010,.0110],[.0010,0]],near?20:10,stick),spun([[.0010,.0048],[.0095,.0040],[.0125,.0062],[.0165,.0062],[.0180,.0046],[.0182,0]],near?12:7,stick)]),'lead'));
    if (near) out.push(piece('CARD_SCREWS',pair([[-.40,.205],[-.12,.195],[.44,.200],[.60,.200],[-.545,.300]].map(([z,y])=>spun([[-.001,.0092],[.0014,.0088],[.0024,.0066],[.0012,.0050],[.0012,0]],8,flatOn(z,y-armLine(z)[0],0)))),'black'));
  }

  // ---- floor, pedals, cage, roof, rear -----------------------------------------------------------------------------
  const facingDriver = (x,y,z,tilt) => chain(mirror,turn('x',tilt),move(x,y,z)); // a plate the driver looks at: x to his right, y up, z to him
  function room(detail) {
    return [floor,extinguisher,pedals,cage,header,pillars,mirrorInside,rear,bottles].flatMap(make=>make(detail));
  }
  // Loop carpet: the grain of the shared picture, laid once over the whole floor. Walls and floor keep an even grain.
  const carpetOn=p=>picAt('carpet',S.clamp((p[0]+.72)/1.44,0,1),S.clamp((p[2]+1.55-Math.max(0,.62-p[2])*(p[1]-.165)*.9)/2.35,0,1));

  function floor(detail) {
    const near=detail==='near', far=detail==='far', out=[], look=far?{}:{uv:carpetOn};
    const xs=pick(detail,[-.70,-.60,-.40,-.20,0,.20,.40,.60,.70],[-.70,-.60,0,.60,.70],[-.70,-.60,.60,.70]), step=(a,b,n)=>range(n,i=>[.165,lerp(a,b,(i+1)/(n+1))]);
    const run=[[.80,-.713],[.50,-.715],[.36,-.70],[.24,-.62],[.180,-.52],[.165,-.46],...step(-.46,.60,pick(detail,7,3,0)),[.165,.60],[.185,.632],[.36,.650],[.388,.665],[.396,.70]];
    // Beside the sills the carpet rises a little, so it stays 2 mm over the floor of the shell, which climbs there too.
    const rise=(x,y)=>.105*Math.max(0,Math.abs(x)-.60)*S.clamp((.24-y)/.06,0,1);
    out.push(piece('FLOOR',sheet(run.map(([y,z])=>xs.map(x=>[x,y+rise(x,y),z])),{out:[0,1,1]}),'carpet',{crease:50,...look}));
    const post=sheet(pick(detail,[-.725,-.675,-.625,-.594],[-.725,-.660,-.594],[-.725,-.594]).map(z=>[[.706,.80],[.704,.60],[.700,.40],[.690,.165]].map(([x,y])=>[x+(z>-.60?.003:0),y,z])), // it ends right behind the front edge of the door card
      {out:[-1,0,0]});
    out.push(piece('KICK_PANELS',pair(post),'carpet',far?{}:{uv:p=>picAt('carpet',S.clamp((p[2]+.73)/1.3,0,1),p[1])}));
    if (far) return out;

    // Checker plate on both sides, bent up along the front wall, with a folded edge left and right.
    const normals=run_=>run_.map((_,i)=>{ const a=run_[Math.max(0,i-1)], b=run_[Math.min(run_.length-1,i+1)]; return unit([0,-(b[1]-a[1]),b[0]-a[0]]); });
    const sheets=[], bumps=[], screws=[];
    const tread=(X,W,points,cols,lines,spots)=>{
      const way=curve(points,near?4:2), N=normals(way), lip=[[-W,.0125],[-W+.0008,.0036],[-W+.0044,0],[W-.0044,0],[W-.0008,.0036],[W,.0125]];
      sheets.push(sheet(way.map(([y,z],i)=>lip.map(([u,h])=>add([X+u,y,z],mul(N[i],h)))),{out:[0,1,.3],thick:.003}));
      const l=[0]; for (let i=1;i<way.length;i++) l.push(l[i-1]+Math.hypot(way[i][0]-way[i-1][0],way[i][1]-way[i-1][1]));
      const at=(u,t)=>{ const d=t*l.at(-1); let i=1; while (i<l.length-1&&l[i]<d) i++; const k=(d-l[i-1])/(l[i]-l[i-1]); return [[X+u,lerp(way[i-1][0],way[i][0],k),lerp(way[i-1][1],way[i][1],k)],unit(S.mix(N[i-1],N[i],k))]; };
      const place=(u,t)=>{ const [P,n]=at(u,t); return frame(P,[-1,0,0],unit(cross(n,[-1,0,0])),n); };
      // Every bump is a lens with a ridge, its neighbours lie across to it.
      for (let i=0;i<cols;i++) for (let j=0;j<lines;j++) {
        const u=lerp(-W+.020,W-.020,i/(cols-1)), t=(j+.5)/lines;
        if (spots.some(([a,b])=>Math.hypot(a*(W-.018)-u,(b-t)*l.at(-1))<.017)) continue;
        const f=chain(turn('z',(i+j)%2?45:-45),place(u,t)), L=near?.0145:.019, B=near?.0034:.0048, h=.0021, s=new Shape();
        const k=[[-L,0],[-L*.5,-B],[L*.5,-B],[L,0],[L*.5,B],[-L*.5,B]].map(([a,b])=>[a,b,.0001]), r=[[-L*.42,0,h],[L*.42,0,h]];
        s.tri(k[0],k[1],r[0]).quad(k[1],k[2],r[1],r[0]).tri(k[2],k[3],r[1]).tri(k[3],k[4],r[1]).quad(k[4],k[5],r[0],r[1]).tri(k[5],k[0],r[0]);
        bumps.push(s.map(f));
      }
      if (near) for (const [a,b] of spots) screws.push(spun([[.0002,.0068],[.0014,.0060],[.0016,.0046],[.0006,.0030],[.0006,0]],9,place(a*(W-.018),b)));
    };
    // They end in front of the rails of the seats.
    tread(-.402,.205,[[.1705,-.150],[.1705,-.22],[.1705,-.30],[.1740,-.40],[.1945,-.477],[.250,-.556],[.312,-.612]],near?11:7,near?18:10,
      [-1,1].flatMap(s=>[.03,.36,.68,.965].map(t=>[s,t])).concat([[0,.03],[0,.965]]));
    tread(.335,.165,[[.1705,-.150],[.1705,-.30],[.1725,-.435],[.1800,-.487],[.1920,-.5245],[.2485,-.6180],[.306,-.6565]],near?9:6,near?16:9,
      [-1,1].flatMap(s=>[.04,.50,.95].map(t=>[s,t])));
    out.push(piece('FOOTPLATE',sheets,'alloy',{crease:50}),piece('RAISED_DIAMONDS',bumps,'polish',{crease:20}));
    if (near) out.push(piece('FOOTPLATE_SCREWS',screws,'steel'));

    // Sill plates along the foot of the doors: ribbed metal, bent up at the outer edge.
    const profile=[[.626,.1665],[.6275,.1752],...range(5,i=>[.6345+i*.0085,i]).flatMap(([x])=>[[x-.0024,.1752],[x-.0012,.1772],[x+.0012,.1772],[x+.0024,.1752]]),[.6760,.1752],[.6795,.1770],[.6805,.1880]];
    const strip=near?profile:profile.filter((_,i)=>i<2||i>=profile.length-3);
    out.push(piece('SILL_PLATES',pair(sheet([-.470,.05,.575].map(z=>strip.map(([x,y])=>[x,y,z])),{out:[-.2,1,0]})),'alu',{crease:30}));
    if (near) out.push(piece('SILL_SCREWS',pair([-.445,-.19,.05,.30,.550].map(z=>spun([[0,.0052],[.0014,.0048],[.0022,.0034],[.0010,.0022],[.0010,0]],8,frame([.6725,.1752,z],[0,0,1],[1,0,0],[0,1,0])))),'steel'));
    if (!near) return out;
    // Two brake lines run back along the foot of the tunnel, held by clips, and leave through the front wall.
    const run_=curve([[.1725,.398,-.6900],[.1725,.335,-.6685],[.1725,.285,-.6350],[.1725,.2480,-.5960],[.1725,.2230,-.5470],[.1720,.1960,-.4980],[.1630,.1900,-.4480],[.1475,.1880,-.385],[.1405,.1880,-.300],
      [.1365,.1880,-.180],[.1345,.1880,-.060]],3);
    const second=run_.map((p,i)=>{ const D=unit(sub(run_[Math.min(run_.length-1,i+1)],run_[Math.max(0,i-1)])), n=unit(cross(D,[1,0,0])); return add(p,mul(n,n[1]<0?-.0082:.0082)); });
    out.push(piece('BRAKE_LINES',[run_,second].map(l=>tube(l,.0030,{seg:7})),'steel'),piece('LINE_ENDS',box(.0150,.0300,.0200,{bevel:.0020,place:move(.1715,.4030,-.6950)}),'brassCan'),
      piece('LINE_CLIPS',[4,10,16,21,26].map(i=>{ const D=unit(sub(run_[i+1],run_[i-1])), V=unit(cross(D,[1,0,0])), n=V[1]<0?mul(V,-1):V;
        return box(.0100,.0200,.0100,{bevel:.0012,place:frame(add(run_[i],mul(n,.0042)),[1,0,0],n,cross([1,0,0],n))}); }),'black'));
    return out;
  }

  function extinguisher(detail) {
    const near=detail==='near', out=[];
    if (detail==='far') return out;
    // Fire extinguisher across the footwell of the passenger, in two cradles with steel straps.
    const axisY=.2300, axisZ=-.232, tankR=.044, lying=([d,u,v])=>[-.285-d,axisY+u,axisZ+v];
    out.push(piece('TANK',lathe([[0,0],[0,.016],[.006,.026],[.020,.038],[.036,tankR],[.225,tankR],[.238,.041],[.247,.032],[.250,0]],near?24:12).map(lying),'red',{crease:50}),
      piece('TANK_STRAPS',[.050,.200].map(d=>lathe([[d-.0085,.040],[d-.0085,tankR+.0018],[d+.0085,tankR+.0018],[d+.0085,.040]],near?24:12).map(lying)),'steel',{crease:50}),
      piece('TANK_CRADLES',[.050,.200].map(d=>block(.026,.030,.062,-.285-d,.187,axisZ,near?.003:0,1)),'black'));
    const wrap=(d0,d1,a0,a1,r,n)=>{ const l=new Shape(), P=(d,k)=>{ const a=lerp(a0,a1,k/n)*Math.PI/180; return lying([d,r*Math.sin(a),r*Math.cos(a)]); }; for (let k=0;k<n;k++) l.quad(P(d0,k),P(d1,k),P(d1,k+1),P(d0,k+1)); return l.facing([0,1,.6]); };
    out.push(piece('TANK_LABEL',wrap(.078,.172,22,82,tankR+.0016,near?6:3),'white'),piece('TANK_LABEL_BARS',[[70,77],[58,62],[50,53],[42,45],[34,37]].map(([a,b],i)=>wrap(.086,i?.150-.010*(i%2):.164,a,b,tankR+.0032,1)),'red'));
    out.push(piece('TANK_NECK',lathe([[.002,.011],[-.012,.011],[-.012,.015],[-.022,.015],[-.022,.009],[-.032,.009],[-.032,0]],near?14:7).map(lying),'steel',{crease:40}),
      piece('TANK_HANDLE',[[[-.018,.014,0],[-.028,.030,0],[-.010,.044,0],[.026,.050,0]],[[-.024,.012,0],[-.040,.022,0],[-.034,.034,0],[.012,.0605,0]]].map(p=>tube((near?curve(p,2):p).map(lying),1,{section:roundRect(2,2,.4,1),flat:[.0065,.0018],up:[0,0,1]})),'black',{crease:50}),
      piece('TANK_LATCHES',[.050,.200].map(d=>block(.013,.0055,.030,-.285-d,axisY+tankR+.0030,axisZ,near?.0012:0,1)),'polish'));
    return out;
  }

  function pedals(detail) {
    const near=detail==='near', out=[], plates=[], rubbers=[], arms=[], bolts=[];
    if (detail==='far') return out;
    // Drilled plates with rubber bars between the rows of holes. They lean away from the driver at the top.
    for (const [x,w,h,y,z,tilt,lines] of [[.205,.047,.138,.292,-.572,-32,6],[.318,.070,.066,.328,-.562,-20,3],[.414,.070,.066,.328,-.562,-20,3]]) {
      const at=facingDriver(x,y,z,tilt), curved=p=>at([p[0],p[1],p[2]-(near?1.6*p[1]*p[1]:0)]), gap=(h-.018)/lines, row=i=>-h/2+.009+gap*(i+.5);
      const holes=near?range(lines-1,i=>row(i)+gap/2).flatMap(v=>range(w>.05?4:3,(k,n)=>circle(.0030,8).map(([a,b])=>[a+lerp(-w/2+.011,w/2-.011,k/(n-1)),b+v]))):[];
      plates.push(bent(pierced(roundRect(w,h,.008,near?3:2),holes,.0050,{cut:.0008}),curved));
      for (let i=0;i<lines;i++) rubbers.push(tile(on3(curved),[-w/2+.007,row(i)-.0033,w/2-.007,row(i)+.0033],.0040,.0078,.0012));
      const back=at([0,0,-.0105]), way=x<.25?[back,[x,y+.085,z-.076],[x,.470,-.664],[x,.540,-.655]]:[back,[x,y+.060,z-.030],[x,.470,-.622],[x,.540,-.650]];
      arms.push(tube(curve(way,near?5:3),1,{section:roundRect(2,2,.3,1),flat:[.0045,.0105],up:[1,0,0]}),box(.020,.040,.006,{place:chain(move(0,0,-.0045),at)}));
      if (near) for (const s of [-1,1]) bolts.push(...bolt(.0028,chain(move(0,s*(h/2-.0052),.0040-1.6*(h/2-.0052)**2),at),true));
    }
    // One shaft carries all three, held by bent brackets.
    arms.push(...[.258,.366,.462].map(x=>block(.005,.074,.050,x,.560,-.664,.002,1)));
    out.push(piece('PEDAL_SHAFT',tube([[.180,.545,-.6535],[.476,.545,-.6535]],.0072,{seg:near?12:6}),'steel'));
    // Rest for the left foot, on two feet of its own.
    const rest=facingDriver(.556,.262,-.560,-44);
    plates.push(pierced(roundRect(.076,.180,.010,near?3:2),near?range(5,j=>range(3,i=>circle(.0042,8).map(([a,b])=>[a+(i-1)*.022,b+(j-2)*.032]))).flat():[],.0045,{cut:.0008}).map(rest));
    for (let j=0;j<6;j++) rubbers.push(tile(on3(rest),[-.030,(j-2.5)*.032-.0032,.030,(j-2.5)*.032+.0032],.0036,.0072,.0012));
    arms.push(...[-.060,.060].map(v=>box(.046,.012,.050,{place:chain(move(0,v,-.0262),rest)})));
    out.push(piece('PEDAL_ARMS',arms,'black',{crease:50}),piece('PEDAL_PLATES',plates,'alu'),piece('PEDAL_GRIPS',rubbers,'rubber'));
    if (near) out.push(piece('PEDAL_BOLTS',bolts,'steel'));
    return out;
  }

  // Thin cage: beside the windscreen pillars, under the roof rails, a hoop
  // behind the seats. Each front bar stands on the line from the driver's eye to
  // its pillar and covers no glass. That is why the two sides differ a little.
  const HARNESS={ y:.745, z:.662, r:.0145 }; // the bar behind the seats that carries the belts
  function cage(detail) {
    const near=detail==='near', far=detail==='far', out=[], R=.0155, seg=pick(detail,14,8,5), bend=p=>far?p:curve(p,3), bar=(p,r=R,n=seg)=>tube(p,r,{seg:n});
    const pillar=[[.668,.892,-.55],[.655,.950,-.415],[.630,1.020,-.30],[.600,1.085,-.20],[.577,1.135,-.10]];
    const front=(eyeX,k)=>pillar.map(p=>{ const eye=[eyeX,1.04,.13]; return add(eye,mul(sub(p,eye),k)); });
    const rail=(...eye)=>[[.650,.170,-.590],[.650,.45,-.600],[.650,.66,-.610],[.648,.79,-.590],...front(...eye),[.521,1.171,.02],[.506,1.194,.11],[.505,1.2035,.25],
      [.505,1.2035,.45],[.505,1.200,.655]];
    // Everything on top stays below the roof: the trim there lies up to 25 mm under the skin, the foam needs 21 mm more.
    // A point that is higher goes straight in from the skin until it has that room.
    const HEAD=.048, below=p=>{
      if (p[1]<1.05||p[2]<-.05) return p;
      let q=p[2], t=.8; const s=p[0]<0?-1:1, o=[Math.abs(p[0]),p[1],p[2]], top=ROOF.top;
      for (let i=0;i<60;i++) { // the place of the skin that is nearest
        const c=top(q,t), a=mul(sub(top(q+.001,t),c),1e3), b=mul(sub(top(q,t+.001),c),1e3), d=sub(o,c), A=dot(a,a), B=dot(b,b), C=dot(a,b), D=A*B-C*C;
        q+=.8*(dot(a,d)*B-dot(b,d)*C)/D; t=S.clamp(t+.8*(dot(b,d)*A-dot(a,d)*C)/D,0,1);
      }
      const n=ROOF.topNormal(q,t), more=HEAD-dot(sub(top(q,t),o),n), r=more>0?sub(o,mul(n,more)):o;
      return [s*r[0],r[1],r[2]];
    };
    const leftRail=bend(rail(.30,.905).map(below)), rightRail=bend(rail(-.30,.935).map(below)).map(mirror);
    const hoop=[[.600,.170,.652],[.612,.45,.657],[.612,.70,.660],[.594,.90,.663],[.556,1.075,.665],[.520,1.160,.667],[.462,1.203,.668],[.36,1.212,.668],[0,1.216,.668]].map(below);
    const whole=[...bend(hoop),...bend(hoop).slice(0,-1).reverse().map(mirror)];
    // The other bars meet the rails and the hoop, so they take their ends from them.
    const upper=hoop[5], railEnd=below([.505,1.200,.655]), railFront=below([.506,1.194,.112]), brace=add(upper,[-.008,0,0]);
    const cross_=[[-railFront[0],railFront[1],railFront[2]],[-.25,1.200,.105],[.25,1.200,.105],railFront].map(below);
    const stay=[S.mix(hoop[5],hoop[6],.55).map((v,i)=>i===2?v+.016:v),[.452,.93,1.05],[.440,.665,1.42]], sill=[[.606,.445,.640],[.618,.370,.20],[.625,.330,-.20],[.641,.300,-.545]];
    out.push(piece('CAGE_SIDE_RAILS',[bar(leftRail),bar(rightRail),...pair([bar(bend(stay)),bar(bend(sill),.0135)])],'paint',{crease:60}));
    out.push(piece('CAGE_CROSSBARS',[bar(whole),bar(near?curve(cross_,4):cross_),
      bar([[-.598,.30,.656],brace],.0135),bar([[-.609,HARNESS.y,HARNESS.z],[.609,HARNESS.y,HARNESS.z]],HARNESS.r)],'paint',{crease:60}));
    if (far) return out;

    // Feet: a thick plate under every leg, bolted down at its corners.
    const flatUp=(x,y,z)=>frame([x,y,z],[1,0,0],[0,0,-1],[0,1,0]), feet=[flatUp(.645,.168,-.590),flatUp(.598,.168,.594),flatUp(.440,.6515,1.424)];
    out.push(piece('CAGE_FEET',pair(feet.map(at=>plate(roundRect(.086,.086,.010,near?3:1),.0065,{bevel:.0014,place:at}))),'paint'));
    // Corner plates with a pressed hole, where bars meet.
    const gusset=(o,u,v,size=.105)=>{
      const U=unit(u), V=unit(v), at=frame(o,U,V,unit(cross(U,V))), k=size/.105;
      const outline=rounded([[.006,.006,0],[.105,.006,.004],[.105,.020,.006],[.020,.105,.006],[.006,.105,.004]].map(([a,b,r])=>[a*k,b*k,r]),near?3:1);
      const hole=(a,b,r)=>circle(r*k,near?12:8).map(([p,q])=>[p+a*k,q+b*k]), holes=near?[hole(.038,.038,.0145),...[[.072,.022],[.022,.072]].map(([a,b])=>circle(.0070*k,8).map(([p,q])=>[p+a*k,q+b*k]))]:[];
      return [pierced(outline,holes,.0034,{cut:.0006,back:true}).map(chain(move(0,0,-.0017),at)),...(near?[tube(hole(.038,.038,.0158).map(([p,q])=>at([p,q,0])),.0036,{seg:6,closed:true,flat:[.55,1]})]:[])];
    };
    const corners=[gusset([.609,HARNESS.y,HARNESS.z],[-1,0,0],[-.018,.20,.003]),gusset([.609,HARNESS.y,HARNESS.z],[-1,0,0],[.003,-.20,-.002],.085),
      gusset(railEnd,sub(below([.505,1.2035,.45]),railEnd),sub(hoop[7],hoop[6]),.095),gusset(railFront,sub(cross_[2],railFront),sub(below([.505,1.2035,.25]),railFront),.090),gusset([.648,.310,-.590],[-.06,.10,1],[0,1,0],.080)];
    out.push(piece('CAGE_GUSSETS',pair(corners.flat()),'paint'));
    // Rubber sleeves where the front legs go down through the dashboard.
    out.push(piece('CAGE_SLEEVES',[leftRail,rightRail].map(l=>{ const p=l.filter(q=>q[1]>.735&&q[1]<.850&&q[2]<-.4); return tube(p,u=>lerp(.0235,.0174,smooth(.35,1,u)),{seg:near?16:8}); }),'rubber',{crease:50}));
    // Foam beside and above the heads, held by straps.
    const inwards=p=>[p[0]-Math.sign(p[0])*.004,p[1]-.0050,p[2]], foam=[...[leftRail,rightRail].map(l=>l.filter(q=>q[2]>.12&&q[2]<.60).map(inwards)),
      ...[1,-1].map(s=>range(near?9:4,(i,n)=>{ const x=lerp(.225,.450,i/(n-1)), p=whole.find((q,k)=>k&&(q[0]-x)*(whole[k-1][0]-x)<=0&&q[1]>1); return [s*x,p[1]-.004,p[2]-.004]; }))];
    out.push(piece('CAGE_PADS',foam.map(p=>tube(p,.0245,{seg:near?16:8})),'cloth',{crease:60}));
    const straps=foam.flatMap(p=>[.08,.5,.92].map(t=>{ const i=Math.max(1,Math.min(p.length-2,Math.round(t*(p.length-1)))), D=unit(sub(p[i+1],p[i-1])); return [p[i],D]; }));
    out.push(piece('CAGE_PAD_STRAPS',straps.map(([p,D])=>tube([sub(p,mul(D,.0095)),add(p,mul(D,.0095))],.0272,{seg:near?16:8})),'lead',{crease:50}));
    if (!near) return out;
    // Welds round every joint.
    const down=(p,q,r,off)=>{ const D=unit(sub(q,p)); return weld(add(p,mul(D,off)),D,r); }, last=(l,a,b)=>[l.at(a),l.at(b)];
    const welds=[...pair([down([.600,.1745,.652],hoop[1],R,.0005),down(stay.at(-1),stay[1],R,.004),down(stay[0],stay[1],R,.010),down(sill[0],sill[1],.0135,R+.002),down(sill.at(-1),sill[2],.0135,R-.004)]),
      ...pair(down([.609,HARNESS.y,HARNESS.z],[0,HARNESS.y,HARNESS.z],HARNESS.r,R)),down(cross_[0],cross_[1],R,R),down(cross_[3],cross_[2],R,R),
      down([-.598,.30,.656],brace,.0135,R+.012),down(brace,[-.598,.30,.656],.0135,R+.006),
      ...[leftRail,rightRail].flatMap(l=>[weld([l[0][0],.1745,l[0][2]],[0,1,0],R),down(...last(l,-1,-2),R,.012)])];
    out.push(piece('CAGE_WELDS',welds,'paint',{crease:50}));
    const nuts=feet.flatMap(at=>[[-1,-1],[1,-1],[1,1],[-1,1]].flatMap(([a,b])=>bolt(.0046,chain(move(a*.031,b*.031,.0065),at),true)));
    out.push(piece('CAGE_BOLTS',pair(nuts),'steel'));
    return out;
  }

  // ---- above the windscreen: strip, visors, lamp, roof cloth ---------------------------------------------------------
  // The skin of glass and roof comes from cabin.js. x across, q along the car (its z in the middle), d below the skin.
  const under=(x,q,d)=>{ const t=Math.abs(x)/ROOF.top(q,1)[0], p=ROOF.top(q,t), n=ROOF.topNormal(q,t), s=x<0?-1:1; return [s*(p[0]-n[0]*d),p[1]-n[1]*d,p[2]-n[2]*d]; };
  const downAt=(x,q)=>sub(under(x,q,1),under(x,q,0));
  const hang=(x,q,d)=>{ const h=.002, U=unit(sub(under(x+h,q,d),under(x-h,q,d))), N=unit(cross(U,sub(under(x,q+h,d),under(x,q-h,d)))); return frame(under(x,q,d),U,cross(N,U),N); };
  // The dark strip with the title on the glass ends at q -.486. The visors lie behind it, so the view of the road stays free.
  const VISOR={ q0:-.462, q1:-.357, x0:.084, x1:.448, base:.0140, top:.0256 };
  const puff=(x,q)=>{ const e=Math.min(Math.abs(x)-VISOR.x0,VISOR.x1-Math.abs(x),q-VISOR.q0,VISOR.q1-q); return VISOR.top+.0036*smooth(.004,.026,e); }; // depth of the padded face
  function header(detail) {
    const near=detail==='near', far=detail==='far', out=[], down=[0,-1,.4];
    if (far) return out;
    const box4=(x0,q0,x1,q1,r)=>rounded([[x0,q0,r],[x1,q0,r],[x1,q1,r],[x0,q1,r]],near?4:2);
    const along=(x0,x1,q,d,n=near?24:10)=>range(n,i=>under(lerp(x0,x1,i/(n-1)),q,d));
    // Back of the strip on the glass, with a rubber cord on its lower edge.
    out.push(piece('SCREEN_STRIP',new Skin(ccw(box4(-.520,-.4675,.520,-.348,.022)),[],near?.065:.13,.06,(x,q)=>under(x,q,.0130),{out:down}),'gasket'));
    out.push(piece('SCREEN_STRIP_CORD',tube(along(-.500,.500,-.4680,.0142,near?34:14),.0024,{seg:near?6:4}),'black'));
    // Two padded sun visors in beige, folded up. Piping runs round their edge.
    const line=s=>{ const o=ccw(box4(VISOR.x0,VISOR.q0,VISOR.x1,VISOR.q1,.022)).flatMap((p,i,l)=>{ const q=l[(i+1)%l.length], n=Math.max(1,Math.ceil(Math.abs(q[0]-p[0])/(near?.045:.12))); return range(n,k=>S.mix(p,q,k/n)); }); return s>0?o:ccw(o.map(([x,q])=>[-x,q])); };
    const pads=[], cords=[], seams=[], threads=[];
    for (const s of [1,-1]) {
      const o=line(s), ring=(e,d)=>inset(o,e).map(([x,q])=>under(x,q,typeof d==='function'?d(x,q):d));
      pads.push(loft([ring(0,VISOR.base),ring(0,.0205),ring(.0018,.0240),ring(.0065,puff)],{caps:[false,false]}).facing(p=>{ const m=under(s*(VISOR.x0+VISOR.x1)/2,(VISOR.q0+VISOR.q1)/2,.02); return add(sub(p,m),[0,-.01,.004]); }));
      pads.push(new Skin(inset(o,.0065),[],near?.05:.12,near?.026:.05,(x,q)=>under(x,q,puff(x,q)),{out:down}));
      cords.push(tube(o.map(([x,q])=>under(x,q,.0215)),.0021,{seg:near?6:4,closed:true}));
      if (near) { const seam=inset(o,.0125), l=[...seam,seam[0]]; threads.push(stitches(l.map(([x,q])=>under(x,q,puff(x,q))),l.map(([x,q])=>downAt(x,q)))); }
    }
    out.push(piece('SUN_VISORS',pads,'ivory',{crease:60}),piece('VISOR_CORDS',cords,'leather'));
    // A soft roll covers the joint between the strip and the cloth of the roof.
    out.push(piece('HEADER_ROLL',tube(along(-.505,.505,-.3340,.0275,near?30:12),.0088,{seg:near?10:6}),'black',{crease:60}));
    const X=.415, Q=[-.324,.750];
    out.push(piece('ROOF_CLOTH',new Skin([[-X,Q[0]],[X,Q[0]],[X,Q[1]],[-X,Q[1]]],[],near?.075:.15,near?.09:.18,(x,q)=>under(x,q,.0265),{out:[0,-1,0]}),'cloth'));
    out.push(piece('ROOF_CORDS',[1,-1].map(s=>tube(range(near?26:10,(i,n)=>under(s*X,lerp(...Q,i/(n-1)),.0250)),.0042,{seg:near?6:4})),'black'));
    // Lamp behind the mirror: a housing with a clear lens and a slide.
    const lampAt=(a,b,l)=>under(-a,b,.0262+l), L=[-.0560,-.3130,.0560,-.2480];
    out.push(piece('ROOF_LAMP',tile(lampAt,L,0,.0150,.0030,4),'black'),piece('ROOF_LAMP_LENS',tile(lampAt,[-.0440,-.3040,.0230,-.2570],.0130,.0168,.0012,3),'white'));
    if (!near) return out;
    const at4=(x,q0,q1,n)=>({ p:range(n,i=>under(x,lerp(q0,q1,i/(n-1)),.0265)), u:range(n,i=>downAt(x,lerp(q0,q1,i/(n-1)))) });
    const across=q=>({ p:range(16,i=>under(lerp(-X,X,i/15),q,.0265)), u:range(16,i=>downAt(lerp(-X,X,i/15),q)) }), lines=[at4(-.215,...Q,26),at4(.215,...Q,26),across(.020),across(.360)];
    seams.push(...lines.map(l=>bead(l.p,l.u,.0014,2,false)));
    out.push(piece('ROOF_SEAMS',seams,'dark'));
    for (const l of lines) threads.push(stitches(beside(l.p,l.u,.0050),l.u,{long:.0085,gap:.0060}));
    out.push(piece('HEADER_STITCHES',threads,'leather'));
    // Hinge of the visors: a steel rod in two clamps with a screw each, a clip at the inner end.
    const rods=[], clamps=[], screws=[];
    for (const s of [1,-1]) {
      rods.push(tube(range(9,i=>under(s*lerp(.118,.415,i/8),-.3500,.0300)),.0030,{seg:8}));
      for (const x of [.150,.385]) {
        const at=hang(s*x,-.3550,.0135);
        clamps.push(box(.026,.015,.0220,{bevel:.0020,place:chain(move(0,0,.0105),at)}));
        screws.push(bolt(.0032,chain(move(0,-.0005,.0214),at),true));
      }
    }
    out.push(piece('VISOR_RODS',rods,'steel'),piece('VISOR_CLAMPS',clamps,'black'));
    // Small mirror in the visor of the passenger.
    const vanity=(a,b,w)=>under(-.275+a,-.4095+b,puff(-.275+a,-.4095+b)+w);
    out.push(piece('VANITY_FRAME',tile(vanity,[-.062,-.0285,.062,.0285],-.001,.0030,.0012,3),'black'),piece('VANITY_GLASS',tile(vanity,[-.055,-.0220,.055,.0220],.0026,.0046,.0004,3),'mirrorGlass'));
    out.push(piece('ROOF_LAMP_SLIDE',[tile(lampAt,[.0290,-.2960,.0480,-.2650],.0138,.0160,.0008),...[-.2910,-.2805,-.2700].map(q=>tile(lampAt,[.0310,q-.0022,.0460,q+.0022],.0155,.0186,.0008))],'lead'));
    for (const x of [-.0505,.0505]) screws.push(bolt(.0024,hang(x,-.2520,.0262+.0138),true));
    for (const x of [-.492,.492]) for (const q of [-.4440,-.3720]) screws.push(bolt(.0034,hang(x,q,.0130),true));
    out.push(piece('HEADER_SCREWS',screws,'steel'));
    return out;
  }

  // Trim on the front pillars and along the edges of the roof. Per row: z, then five points (x, y) from the side window to the glass or the
  // cloth of the roof, measured 5 mm in front of the lining of cabin.js. After the seventh row the glass ends and the roof begins.
  const PILLAR=[[-.735,.7409,.8208,.7306,.8245,.7070,.8440,.6848,.8587,.6761,.8649],[-.7,.7528,.8265,.7405,.8323,.7090,.8590,.6788,.8797,.6668,.8862],
    [-.64,.7203,.8728,.7119,.8788,.6856,.9015,.6596,.9163,.6487,.9232],[-.56,.6983,.9265,.6898,.9317,.6637,.9494,.6366,.9613,.6261,.9664],
    [-.46,.6684,.9925,.6596,.9952,.6329,.9979,.6046,1.0051,.5955,1.0123],[-.36,.6345,1.0508,.6263,1.0529,.6012,1.0569,.5760,1.0572,.5660,1.0634],
    [-.275,.6132,1.0879,.6045,1.0909,.5785,1.0936,.5523,1.1027,.5422,1.1084],[-.253,.6082,1.0961,.5985,1.1002,.5693,1.1083,.5402,1.1165,.4932,1.1367],
    [-.235,.6041,1.1028,.5936,1.1078,.5618,1.1203,.5303,1.1278,.4553,1.1507],[-.14,.5881,1.1314,.5766,1.1383,.5429,1.1546,.5085,1.1618,.4397,1.1789],
    [.02,.5702,1.1593,.5588,1.1657,.5230,1.1840,.4884,1.1902,.4238,1.2050],[.18,.5602,1.1693,.5478,1.1767,.5130,1.1960,.4773,1.2030,.4147,1.2166],
    [.34,.5585,1.1680,.5459,1.1759,.5090,1.1970,.4713,1.2060,.4097,1.2196],[.5,.5634,1.1491,.5490,1.1589,.5080,1.1860,.4663,1.1997,.4057,1.2159]];
  // Inside of the black corner at the front of the door window: z, then foot, middle and upper edge. It carries a small speaker.
  const SAIL=[[.766,.817,-.689,.765,.827,-.689,.761,.836,-.689],[.766,.818,-.668,.758,.837,-.668,.747,.854,-.668],[.759,.824,-.631,.745,.857,-.630,.728,.885,-.628],
    [.754,.827,-.581,.739,.877,-.579,.714,.919,-.577],[.751,.830,-.540,.735,.893,-.539,.705,.945,-.537],[.750,.832,-.502,.731,.908,-.501,.695,.970,-.499]];
  // It closes down on to the roll of the door and the corner of the dashboard, and runs in under the trim of the pillar. z, then the lowest
  // point and the two rows in front of the table above: [lowest x, y] per row of the whole surface.
  const SAIL_FRONT=[[.7265,.8120,-.790,.7280,.8145,-.790,.7270,.8175,-.790],[.7460,.8160,-.735,.7470,.8185,-.735,.7455,.8215,-.735]];
  const SAIL_LOW=[[.7050,.8370],[.7080,.8415],[.7010,.8405],[.6940,.8380],[.6925,.8340],[.6930,.8325],[.6980,.8350],[.7020,.8385]];
  const pillarEdge=spline(PILLAR.map(([z,a,b,c,d])=>[z,(a+c)/2+.0025,(b+d)/2+.0025]));
  function pillars(detail) {
    const near=detail==='near', far=detail==='far', out=[], split=(r,n)=>range(n,k=>r.slice(3*k,3*k+3));
    const corner=(near?curve(SAIL,2):SAIL).map(r=>split(r,3)), whole=[...SAIL_FRONT,...SAIL].map((r,i)=>[...SAIL_LOW[i],r[2],...r,...(i?pillarEdge(r[8]):[.7170,.8260]),r[8]]);
    const wide=(near?curve(whole,2):whole).map(r=>split(r,5)), end=wide.at(-1), face_=sheet(wide,{out:[-1,.3,.2]});
    out.push(piece('WINDOW_CORNER_TRIM',pair([face_,sheet([end,end.map(p=>add(p,[.0060,.0015,.001]))],{out:[0,0,1]})]),'black',{crease:60}));
    if (far) return out;
    const cut=PILLAR.map(([z,...p])=>range(5,k=>[p[2*k],p[2*k+1],z]).flat()), rows=curve(cut,near?3:1).map(r=>split(r,5));
    out.push(piece('PILLAR_TRIM',pair(sheet(rows,{out:[-1,-1,.2]})),'gasket',{crease:60}));
    if (!near) return out;
    const upOn=(i,k)=>{ const a=rows[Math.max(0,i-1)][k], b=rows[Math.min(rows.length-1,i+1)][k], c=rows[i][Math.max(0,k-1)], d=rows[i][Math.min(4,k+1)], N=unit(cross(sub(b,a),sub(d,c))); return N[0]*1+N[1]>0?mul(N,-1):N; };
    // Three clips with a screw hold the trim of each pillar.
    const clip=(i,k)=>{ const o=S.mix(rows[i][k],rows[i][k+1],.5), W=unit(add(upOn(i,k),upOn(i,k+1))), U=unit(cross(unit(sub(rows[i+1][k],rows[i-1][k])),W)); return frame(o,U,unit(cross(W,U)),W); };
    const clips=[[5,2],[11,2],[27,1]].map(q=>clip(...q));
    out.push(piece('PILLAR_CLIPS',pair(clips.map(at=>spun([[-.001,.0098],[.0020,.0092],[.0028,.0076],[.0016,.0060],[.0016,0]],18,at))),'black'),piece('PILLAR_SCREWS',pair(clips.map(at=>bolt(.0032,chain(move(0,0,.0016),at),true))),'steel'));
    // Small speaker in the corner of the window, behind three rings of wire.
    const at=(()=>{ const P=(u,v)=>{ const i=Math.min(corner.length-2,Math.floor(u*(corner.length-1))), t=u*(corner.length-1)-i, r=v*2, k=Math.min(1,Math.floor(r)); return S.mix(S.mix(corner[i][k],corner[i][k+1],r-k),S.mix(corner[i+1][k],corner[i+1][k+1],r-k),t); };
      const o=P(.70,.44), a=sub(P(.78,.44),P(.62,.44)), b=sub(P(.70,.62),P(.70,.26)), W=unit(cross(b,a)), N=W[0]>0?mul(W,-1):W, U=unit(a); return frame(add(o,mul(N,.0012)),U,unit(cross(N,U)),N); })();
    const wire=(r,w)=>tube(circle(r,14).map(([a,b])=>at([a,b,w])),.0011,{seg:4,closed:true});
    out.push(piece('TWEETER_RINGS',pair(spun([[-.004,.0268],[.0040,.0264],[.0064,.0250],[.0066,.0222],[.0046,.0209],[.0004,.0206]],28,at)),'lead'),piece('TWEETER_CONES',pair(spun([[.0006,.0206],[.0002,.0100],[.0022,.0060],[.0030,0]],24,at)),'dark'),
      piece('TWEETER_WIRES',pair([wire(.0065,.0058),wire(.0115,.0055),wire(.0165,.0050),...range(3,i=>tube([[-1,.0046],[-.4,.0060],[.4,.0060],[1,.0046]].map(([k,w])=>at([k*.0212*Math.cos(i*TAU/6),k*.0212*Math.sin(i*TAU/6),w])),.0011,{seg:4}))]),'iron'));
    return out;
  }

  // The mirror hangs on a short arm with a ball joint, its foot is glued to the glass above it.
  function mirrorInside(detail) {
    const near=detail==='near', out=[]; if (detail==='far') return out;
    const back=chain(turn('x',4),move(0,1.090,-.181)), form=roundRect(.196,.060,.022,near?6:3), ring=(a,b,w)=>form.map(([x,y])=>back([x*a,y*b,w]));
    out.push(piece('REAR_VIEW_HOUSING',loft([ring(.62,.50,-.024),ring(.86,.80,-.0195),ring(.97,.96,-.010),ring(1,1,-.001),ring(1,1,.0100),ring(.985,.950,.0128),ring(.955,.870,.0128),ring(.950,.855,.0108)],{caps:[true,false]}),'black',{crease:50}),
      piece('REAR_VIEW_GLASS',flat(form.map(([x,y])=>[x*.952,y*.858]),.0110).map(back),'mirrorGlass'));
    const foot=hang(0,-.3420,.0090), ball=back([0,.006,-.031]), knee=add(foot([0,0,.030]),[0,-.004,.010]);
    out.push(piece('REAR_VIEW_STALK',[tube(curve([ball,add(ball,[0,.024,-.026]),knee,foot([0,0,.010])],near?5:2),u=>.0062+.0012*Math.cos(u*TAU),{seg:near?10:6}),
      ...(near?[lathe(range(7,i=>{ const a=-Math.PI/2+i*Math.PI/6; return [.0105*Math.sin(a),.0105*Math.cos(a)]; }),14,{place:([a,b,c])=>add(ball,[a,b,c])}),
        lathe([[-.008,.0125],[.004,.0140],[.008,.0125],[.008,.008]],14,{place:([a,b,c])=>back([b,c+.006,-.024+a])})]:[])],'black',{crease:50}));
    if (near) out.push(piece('REAR_VIEW_FOOT',[plate(rounded([[-.017,-.024,.006],[.017,-.024,.006],[.013,.026,.010],[-.013,.026,.010]],3),.0110,{bevel:.0030,steps:2,place:foot})],'lead'),
      // Lever for driving at night, below the housing.
      piece('REAR_VIEW_LEVER',[box(.014,.018,.0060,{bevel:.0018,place:chain(move(0,-.0340,-.002),back)}),box(.020,.0070,.0090,{bevel:.0022,place:chain(move(0,-.0440,-.001),back)})],'lead'));
    return out;
  }

  // Luggage space: carpet, side panels over the wheel houses, and the walls that close it off.
  function rear(detail) {
    const near=detail==='near', far=detail==='far', out=[], look=far?{}:{uv:p=>picAt('carpet',S.clamp((p[0]+.72)/1.44,0,1),S.clamp((p[2]-.65+Math.max(0,p[1]-.50))/1.6,0,1))};
    // Rows of the side panels: z, floor, and how far the wheel house comes in there.
    const walls=[[.655,.40,0],[.72,.40,0],[.80,.42,.25],[.88,.44,.8],[.96,.45,1],[1.15,.47,1],[1.35,.50,1],[1.52,.50,.95],[1.62,.50,.75],[1.72,.52,.55],[1.76,.60,.5]];
    const tub=spline(walls.map(([z,,k])=>[z,k]));
    const deck=[[.396,.70],[.408,.80],[.417,.88],[.425,.95],[.448,1.13],[.470,1.165],[.494,1.18],[.503,1.20],...(far?[]:[[.504,1.32]]),[.505,1.45],...(far?[]:[[.505,1.58]]),[.505,1.70],[.52,1.735],[.60,1.746],
      [.80,1.750],[.860,1.752]];
    const cols=pick(detail,7,5,3);
    out.push(piece('REAR_DECK',sheet(deck.map(([y,z],i)=>{
      // The back wall follows the arched foot of the hatch.
      const last=i===deck.length-1, x=last?.60:z>1.72?.66:lerp(.660,.452,tub(z)[0]);
      return range(cols,k=>{ const t=2*k/(cols-1)-1; return [t*x,last?y+.030*(1-t*t):y,z]; });
    }),{out:[0,1,0]}),'carpet',{crease:50,...look}));
    // Above the back wall the skin of the tail is closed off up to the foot of the rear window.
    const foot=spline([[0,.997],[.2,.993],[.4,.980],[.55,.964],[.616,.955]]), xs=[-.616,-.55,-.4,-.2,0,.2,.4,.55,.616];
    out.push(piece('REAR_WALL',sheet([1.7565,1.7550].map((z,k)=>(far?xs.filter((_,i)=>i%2===0):xs).map(x=>[x,k?foot(Math.abs(x))[0]:lerp(.882,.846,Math.abs(x)/.6),z])),{out:[0,0,-1]}),'gasket'));
    // Black side panels: over the wheels they come far into the boot.
    const rim=spline([[.65,.713,.912],[.80,.707,.926],[.95,.701,.938],[1.10,.691,.948],[1.25,.678,.954],[1.32,.648,.956],[1.40,.602,.950],[1.55,.602,.912],
      [1.70,.608,.876],[1.76,.610,.862]]);
    // From the rim on up to the windows and the skin: without it the ground shows in the gap.
    const lip=spline([[.65,.735,.924],[.80,.731,.932],[.95,.723,.943],[1.10,.707,.951],[1.25,.694,.953],[1.32,.657,.9625],[1.40,.606,.9645],[1.55,.606,.960],[1.70,.612,.957],[1.76,.614,.955]]);
    const sideTop=z=>{ const [x,y]=rim(z), l=lip(z); return [[l[0],l[1]],[x,y],[x-.016,y-.020],[x-.026,y-.055],[Math.min(x-.030,.678),.80]]; };
    const rowAt=([z,floorY,k])=>[...sideTop(z),[lerp(.668,.600,k),.725],[lerp(.666,.520,k),lerp(.66,.678,k)],[lerp(.665,.463,k),lerp(.60,.640,k)],[lerp(.664,.447,k),lerp(.53,.585,k)],
      [lerp(.663,.443,k),floorY-.03]].map(([x,y])=>[x,y,z]);
    const panels=(far?walls.filter((_,i)=>i%2===0):curve(walls,near?3:1)).map(rowAt);
    out.push(piece('REAR_SIDES',pair(sheet(panels,{out:[-1,.5,0]})),'gasket',{crease:60}));
    // The post behind the door closes the corner between the door card and the side panel, seen from both sides.
    const first=rowAt(walls[0]), wallAt=y=>{ let i=1; while (i<first.length-1&&first[i][1]>y) i++; const a=first[i-1], b=first[i]; return lerp(b[0],a[0],S.clamp((y-b[1])/(a[1]-b[1]),0,1)); };
    const doorAt=y=>Math.min(...[.630,.650,.672].map(z=>card(z,y-armLine(z)[0])[0])), stripAt=y=>Math.min(doorAt(y),wallAt(y))-.0030;
    out.push(piece('POST_TRIM',pair(sheet(pick(detail,range(23,i=>lerp(.165,.895,i/22)),[.165,.36,.44,.48,.56,.64,.69,.722,.80,.86,.895],[.165,.722,.895]).map(y=>{
      // A flat strip 3 mm in front of both, its edges bend back into them. So no two faces run through each other at a flat angle.
      const d=doorAt(y), w=wallAt(y), m=stripAt(y);
      return [[d+.0020,y,.6280],[m,y,.6320],[m,y,.6855],[w+.0020,y,.6895]]; }),{out:[-1,0,0],thick:.004})),'gasket'));
    // Rubber seal of the door: it stands a little proud, so the joint stays shut from every side.
    out.push(piece('DOOR_SEALS',pair(tube(pick(detail,range(24,i=>lerp(.150,.905,i/23)),[.150,.36,.44,.48,.56,.64,.69,.722,.80,.86,.905],[.150,.36,.56,.722,.905]).map(y=>[stripAt(S.clamp(y,.17,.895))+.0040,y,.6590]),far?.0095:.0085,{seg:pick(detail,8,6,4)})),'gasket'));
    if (!near) return out;
    // Push clips along the panels, a pressed line below the window, and the edge of the carpet.
    const onSide=(z,v)=>{ const r=rowAt([z,...spline(walls)(z)]), i=Math.floor(v), t=v-i, P=S.mix(r[i],r[i+1],t), h=.01, q=rowAt([z+h,...spline(walls)(z+h)]), U=unit(sub(S.mix(q[i],q[i+1],t),P)), V=unit(sub(r[i],r[i+1])), W=unit(cross(U,V)); return frame(P,U,V,W[0]>0?mul(W,-1):W); };
    out.push(piece('PANEL_CLIPS',pair([[.75,5.5],[.75,7.5],[1.04,6.5],[1.42,6.5],[1.66,6.5],[1.04,8.6],[1.42,8.6]].map(([z,v])=>spun([[-.001,.0105],[.0018,.0098],[.0030,.0070],[.0022,.0052],[.0022,0]],10,onSide(z,v)))),'black'));
    const line=range(26,i=>onSide(lerp(.70,1.70,i/25),4.45)), P=line.map(f=>f([0,0,.0002])), U=line.map(f=>sub(f([0,0,1]),f([0,0,0])));
    out.push(piece('PANEL_LINES',pair(bead(P,U,.0022,2,false)),'black'));
    out.push(piece('CARPET_EDGE',tube(range(9,i=>[lerp(-.655,.655,i/8),.3985,.7000]),.0048,{seg:6}),'black'));
    return out;
  }

  // Two blue bottles in the boot, each in two padded cradles, with valve, gauge and a braided line that runs forward.
  function bottles(detail) {
    const near=detail==='near', far=detail==='far', out=[], n=pick(detail,30,16,8), Y=.594, Z=1.42, bands=[-.165,.075];
    const bodies=[], straps=[], pads=[], valves=[], collars=[], hoses=[], labels=[], stands=[], bolts=[], faces=[], marks=[], needles=[], nuts=[], latches=[];
    for (const s of [1,-1]) {
      const x=s*.215, along_=p=>[x+p[1],Y+p[2],Z+p[0]];
      bodies.push(lathe([[-.285,0],[-.285,.040],[-.279,.057],[-.265,.070],[-.243,.0765],[-.21,.078],[.115,.078],[.150,.0755],[.180,.0665],[.203,.051],[.219,.035],
        [.232,.0265],[.246,.0245]],n).map(along_));
      straps.push(...bands.map(z=>lathe([[z-.0125,.0785],[z-.0125,.0815],[z+.0125,.0815],[z+.0125,.0785]].slice(far?1:0,far?3:4),n).map(along_)));
      collars.push(lathe([[.240,.0245],[.241,.0275],[.256,.0275],[.258,.0245]],near?18:8).map(along_));
      if (far) { valves.push(block(.034,.036,.034,x,Y,Z+.272,.004,1)); continue; }
      const cz=Z+.274;
      valves.push(lathe([[.255,.0165],[.262,.0185],[.284,.0185],[.290,.0145],[.300,.0135],[.301,0]],near?6:6).map(along_), // six sides for the spanner
        tube([[x,Y+.012,cz],[x,Y+.042,cz]],.0085,{seg:near?12:6}),tube([[x-s*.012,Y,cz],[x-s*.026,Y,cz]],.0072,{seg:near?8:6}));
      // Hand wheel with six lobes.
      const wheel=(y,k)=>range(near?36:12,i=>{ const a=i*TAU/(near?36:12), r=(.0190+(near?.0018*Math.cos(6*a):0))*k; return [x+r*Math.cos(a),Y+y,cz+r*Math.sin(a)]; });
      collars.push(loft([wheel(.0415,.82),wheel(.0430,1),wheel(.0510,1),wheel(.0528,.86),wheel(.0518,.50)]));
      const X=x-s*.018, hose=curve([[x-s*.026,Y,cz],[x-s*.052,Y-.003,cz+.006],[x-s*.092,Y-.034,Z+.245],[x-s*.112,Y-.074,Z+.14],[x-s*.105,Y-.0815,Z-.02],[x-s*.130,Y-.0815,Z-.13],[s*.020,Y-.0810,Z-.176]],near?5:2);
      hoses.push(tube(hose,.0054,{seg:near?8:5}));
      stands.push(...bands.map(z=>{ // cradle, cut out for the bottle
        const o=[[-.074,-.089],[.074,-.089],[.074,-.050],...range(near?11:5,(i,m)=>{ const a=lerp(-32,-148,i/(m-1))*Math.PI/180; return [.0800*Math.cos(a),.0800*Math.sin(a)]; }).filter(([a])=>Math.abs(a)<.0735),[-.074,-.050]];
        return plate(o,.026,{bevel:.0015,place:([a,b,c])=>[x+a,Y+b,Z+z-.013+c]});
      }),...bands.map(z=>block(.212,.006,.034,x,.5085,Z+z,.0015,1)));
      const m=near?12:4, label=new Shape(), P=(i,j)=>{ const a=lerp(74,14,i/m)*Math.PI/180; return [x+s*.0798*Math.cos(a),Y+.0798*Math.sin(a),Z+lerp(-.135,.045,j)]; };
      for (let i=0;i<m;i++) label.quad(P(i,0),P(i+1,0),P(i+1,1),P(i,1),...[[0,i],[0,i+1],[1,i+1],[1,i]].map(([j,k])=>inside(false,'bottle',s>0?j:1-j,k/m)));
      labels.push(label.facing(p=>[p[0]-x,p[1]-Y,0]));
      if (!near) continue;
      pads.push(...bands.map(z=>lathe([[z-.0158,.0782],[z-.0158,.0797],[z+.0158,.0797],[z+.0158,.0782]],n).map(along_)));
      for (const z of bands) {
        // Clasp with a long screw on the inner side of every strap, two bolts in its foot.
        const a=(s>0?118:62)*Math.PI/180, at=frame([x+.0815*Math.cos(a),Y+.0815*Math.sin(a),Z+z],[-Math.sin(a),Math.cos(a),0],[0,0,1],[Math.cos(a),Math.sin(a),0]);
        latches.push(...[-.013,.013].map(u=>box(.0045,.022,.0130,{bevel:.0010,place:chain(move(u,0,.0060),at)})),tube([[-.021,0,.0075],[.019,0,.0075]].map(at),.0026,{seg:8}),spun([[.0155,.0052],[.0200,.0052],[.0205,.0040],[.0205,0]],6,chain(p=>[p[2],p[0],p[1]+.0075],at)));
        for (const u of [-.094,.094]) bolts.push(...bolt(.0042,frame([x+u,.5115,Z+z],[1,0,0],[0,0,-1],[0,1,0]),true));
      }
      nuts.push(spun([[0,.0088],[.0110,.0088],[.0116,.0072],[.0170,.0070],[.0172,.0050]],6,frame([X-s*.006,Y,cz],[0,0,1],[0,s,0],[-s,0,0])),
        spun([[0,.0084],[.0120,.0084],[.0126,.0068],[.0180,.0066]],6,frame([s*.0150,Y-.0810,Z-.176],[0,0,1],[0,-s,0],[s,0,0])));
      // Pressure gauge on the outer side, turned up to the reader.
      const N=unit([0,.62,.78]), dial=frame([x+s*.0430,Y+.006,cz+.002],[-1,0,0],unit(cross(N,[-1,0,0])),N);
      valves.push(tube([[x+s*.012,Y,cz],[x+s*.036,Y,cz]],.0050,{seg:8}));
      collars.push(spun([[-.0110,0],[-.0110,.0150],[-.0090,.0172],[.0020,.0172],[.0032,.0160],[.0020,.0148],[.0002,.0146]],24,dial));
      faces.push(flat(circle(.0148,24),.0004).map(dial));
      marks.push(...range(9,i=>{ const a=(-120+30*i)*TAU/360; return flat([[-.0004,.0105],[.0004,.0105],[.0004,.0132],[-.0004,.0132]],.0018).map(chain(turn('z',-a*360/TAU),dial)); }),spun([[.0016,.0022],[.0032,.0018],[.0032,0]],8,dial));
      needles.push(flat([[-.0007,-.0030],[.0007,-.0030],[.0002,.0112],[-.0002,.0112]],.0026).map(chain(turn('z',-38),dial)));
    }
    out.push(piece('REAR_BOTTLES',bodies,'blueWire'),piece('BOTTLE_BANDS',straps,'steel'),piece('BOTTLE_VALVES',valves,'brassCan',{crease:30}),
      piece('BOTTLE_COLLARS',collars,'chrome'));
    if (far) return out;
    // Both lines meet in a block, one goes on under the console.
    const main=curve([[0,.5130,Z-.195],[0,.5125,1.2060],[0,.5020,1.1760],[0,.4790,1.1540],[0,.4570,1.1260],[0,.4345,.955],[0,.4165,.800],[0,.4060,.705],[0,.3960,.6700],[0,.372,.6500]],near?4:2);
    hoses.push(tube(main,.0058,{seg:near?8:5}));
    out.push(piece('BOTTLE_LINES',hoses,'steel'),piece('BOTTLE_STANDS',stands,'black'),piece('BOTTLE_LABELS',labels,'paint'),
      piece('LINE_BLOCK',[box(.030,.020,.034,{bevel:.0025,place:move(0,.5150,Z-.176)}),...(near?[spun([[0,.0092],[.0120,.0092],[.0126,.0074],[.0180,.0072]],6,frame([0,.5140,Z-.193],[1,0,0],[0,1,0],[0,0,-1]))]:[])],'brassCan'));
    if (!near) return out;
    const clip=[[1.05,.0058],[.88,.0058],[.745,.0058]].map(([z,r])=>{ const i=main.findIndex(p=>p[2]<z), D=unit(sub(main[i+1],main[i-1])); return [tube([sub(main[i],mul(D,.006)),add(main[i],mul(D,.006))],r+.0014,{seg:10}),box(.026,.0030,.012,{bevel:.0008,place:move(-.012,main[i][1]-.0060,main[i][2])}),...bolt(.0032,frame([-.0175,main[i][1]-.0045,main[i][2]],[1,0,0],[0,0,-1],[0,1,0]),true)]; });
    out.push(piece('LINE_CLAMPS',clip,'lead'),piece('BOTTLE_PADS',pads,'rubber'),piece('BOTTLE_LATCHES',latches,'polish'),piece('BOTTLE_BOLTS',bolts,'steel'),piece('LINE_NUTS',nuts,'blueWire',{crease:25}),
      piece('BOTTLE_GAUGES',faces,'number'),piece('BOTTLE_GAUGE_MARKS',marks,'dark'),piece('BOTTLE_GAUGE_NEEDLES',needles,'red'));
    return out;
  }
  return { build({ detail='near' }={}) {
    return [dashboard,steering,seats,consoleParts,doors,room].flatMap(make=>make(detail));
  } };
}

module.exports = interior;
