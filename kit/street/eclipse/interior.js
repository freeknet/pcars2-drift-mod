// The cabin of "Static", in car space and metres. Graphite, dark plum and satin black, mint thread and mint light.
// The repeating shape is a short horizontal bar: in the displays, the louvres, the plates, the ribs of the seats.
// The game turns the steering wheel on a node of its own. Pictures for small printed faces: decals.js.
'use strict';
const S = require('../../delorean/textures/shapes');
const { spot, SIZE } = require('../../delorean/textures/sheet');
const { inside } = require('../paint');
const { WEAVE, CLOTH, cells, REV, TUNE } = require('./decals');
// The lines of roof and windscreen. Only top() is used here, and that needs nothing of the body below.
const ROOF = require('../cabin').greenhouse({ supra:false, fuller:true, tail:2.13, at:()=>[0,0,0,0,1,0,0], hood:()=>0, shoulder:()=>[] });
const { TAU, Shape, range, lerp, clamp, smooth, curve, loft, box, tube, lathe, plate, roundRect, rounded,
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

// Line letters, 4 wide and 6 high: strokes of two-digit points, across and then down.
const LETTERS = {
  0:'103041453616050110', 1:'112026', 2:'01103041420646', 3:'01103041423313 334445361605', 4:'36300444', 5:'400003334445361605', 6:'4130100105163645443303',
  7:'004016', 8:'103041423313020110 1304051636454433', 9:'0516364541301001021343', '/':'4006', '.':'1616', ':':'2121 2525',
  A:'0602204246 0444', B:'06003041423303 3344453606', C:'4130100105163645', D:'06003041453606', E:'40000646 0333', F:'400006 0333', G:'41301001051636454323',
  H:'0006 4046 0343', I:'2026', K:'0006 400346', L:'000646', M:'0600234046', N:'06004640', O:'103041453616050110', P:'06003041423303', R:'06003041423303 2346',
  S:'413010010213334445361605', T:'0040 2026', U:'000516364540', V:'002640', W:'0016233640', X:'0046 4006', Y:'002340 2326'
};
const NARROW = { I:[1.6,.8], 1:[.8,1.6] }; // letters that need less than a whole cell: [empty on the left, width]
// Big figures are built like everything on this car: seven rows of short bars. One number per row, five bits wide.
const FIGURES = { 0:[14,17,17,17,17,17,14], 1:[4,12,4,4,4,4,14], 2:[14,17,1,14,16,16,31], N:[17,25,25,21,19,19,17] };

// Letters as flat strips in the plane, x to the reader's right, centred.
function words(text, height, weight=.17) {
  const u=height/6, w=height*weight/2, all=new Shape(), cut=ch=>NARROW[ch]||[0,4], width=[...text].reduce((l,ch)=>l+cut(ch)[1]+1.6,-1.6); let left=0;
  [...text].forEach(ch=>{
    const from=left-cut(ch)[0]; left+=cut(ch)[1]+1.6;
    for (const line of (LETTERS[ch]||'').split(' ').filter(Boolean)) {
      const p=line.match(/../g).map(q=>[(from+ +q[0]-width/2)*u,(3-q[1])*u]);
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

// ---- flat and square things ----------------------------------------------------------------------------------------
// Moves every point of a shape by any function, to bend a flat piece.
function bent(shape,f) {
  const s=new Shape(), h=1e-4, p=shape.t[0][0], o=f(p), [x,y,z]=[[h,0,0],[0,h,0],[0,0,h]].map(e=>sub(f(add(p,e)),o));
  s.t=shape.t.map(([a,b,c,...uv])=>[f(a),f(b),f(c),...uv]);
  return dot(cross(x,y),z)<0?s.flip():s; // a mirroring keeps its outside
}
// Cuts every triangle along the lines y = at, so that a flat piece can be bent there without cracks.
function sliced(shape,at) {
  const s=new Shape();
  let list=shape.t.map(t=>t.slice(0,3));
  for (const v of at) list=list.flatMap(t=>{
    const low=[], high=[];
    t.forEach((p,i)=>{
      const q=t[(i+1)%3], a=p[1]-v, b=q[1]-v;
      if (a<=1e-7) low.push(p);
      if (a>=-1e-7) high.push(p);
      if (a<-1e-7&&b>1e-7||a>1e-7&&b<-1e-7) { const [l,h]=a<0?[p,q]:[q,p], m=S.mix(l,h,(v-l[1])/(h[1]-l[1])); m[1]=v; low.push(m); high.push(m); }
    });
    return [low,high].flatMap(p=>range(Math.max(0,p.length-2),i=>[p[0],p[i+1],p[i+2]]));
  });
  s.t=list; return s;
}
const bar = (x,y,w,h,z=0) => new Shape().quad([x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]); // seen from +z
// A flat bar on any surface at(a, b, lift), with a small chamfer round its top. n: steps along a, if the surface bends.
function tile(at,[a0,b0,a1,b1],low,high,cut=.0008,n=1) {
  const ring=(d,w)=>[...range(n+1,i=>at(lerp(a0+d,a1-d,i/n),b0+d,w)),...range(n+1,i=>at(lerp(a1-d,a0+d,i/n),b1-d,w))];
  const top=ring(cut,high), s=loft([ring(0,low),ring(0,high-cut),top],{caps:[false,false]}), m=top.length, lid=new Shape();
  for (let i=0;i<n;i++) lid.quad(top[i],top[i+1],top[m-2-i],top[m-1-i]);
  const a=(a0+a1)/2, b=(b0+b1)/2;
  return s.add(lid.facing(sub(at(a,b,high),at(a,b,low))));
}
const on3 = place => (a,b,w) => place([a,b,w]);
// Flat shapes seen from +w get walls down to w - depth, for letters cut out of metal.
function raised(shape,depth) {
  const key=p=>p.map(v=>Math.round(v*1e7)).join(), open=new Map(), s=new Shape(); s.t=shape.t.slice();
  for (const t of shape.t) for (let i=0;i<3;i++) { const a=t[i], b=t[(i+1)%3], back=key(b)+'|'+key(a); if (open.has(back)) open.delete(back); else open.set(key(a)+'|'+key(b),[a,b]); }
  for (const [a,b] of open.values()) s.quad(add(a,[0,0,-depth]),add(b,[0,0,-depth]),b,a);
  return s;
}
// Cuts a hole of a convex form into a shape: `place` puts the outline into space, only faces nearer to it than `reach` are cut.
function holed(shape,place,outline,reach) {
  const o=ccw(outline), O=place([0,0,0]), axes=[[1,0,0],[0,1,0],[0,0,1]].map(e=>sub(place(e),O)), local=p=>axes.map(a=>dot(sub(p,O),a)), s=new Shape();
  for (const t of shape.t) {
    const q=t.slice(0,3).map(local);
    if (q.some(p=>Math.abs(p[2])>reach)) { s.t.push(t); continue; }
    let rest=q; const keep=[];
    for (let i=0;i<o.length&&rest.length>2;i++) { // what lies outside this edge stays, the rest goes on to the next edge
      const a=o[i], b=o[(i+1)%o.length], far=[], near=[];
      rest.forEach((p,j)=>{
        const n=rest[(j+1)%rest.length], u=side(a,b,p), v=side(a,b,n);
        if (u<=1e-12) far.push(p);
        if (u>=-1e-12) near.push(p);
        if (u<-1e-12&&v>1e-12||u>1e-12&&v<-1e-12) { const m=S.mix(p,n,u/(u-v)); far.push(m); near.push(m); }
      });
      if (far.length>2) keep.push(far);
      rest=near;
    }
    if (rest.length<3) { s.t.push(t); continue; } // the hole does not touch this face
    for (const p of keep) for (let i=1;i<p.length-1;i++) s.tri(place(p[0]),place(p[i]),place(p[i+1]));
  }
  return s;
}
// A plate with a few holes of any form, from w = 0 to w = depth. The edges at the front are broken by a small chamfer.
function pierced(outline,holes,depth,{ cut=.0006, back=false }={}) {
  const o=ccw(outline), hs=holes.map(ccw), at=(l,w)=>l.map(([x,y])=>[x,y,w]), top=inset(o,cut), wide=hs.map(h=>inset(h,-cut)), s=new Shape();
  for (const t of fillIn(top,wide)) s.tri(...at(t,depth));
  s.add(loft([at(o,0),at(o,depth-cut),at(top,depth)],{caps:[false,false]}));
  hs.forEach((h,i)=>s.add(loft([at(h,0),at(h,depth-cut),at(wide[i],depth)],{caps:[false,false]}).flip()));
  if (back) for (const [a,b,c] of fillIn(o,hs)) s.tri(...at([a,c,b],0));
  return s;
}
// The plate of this car: a rectangle with rows of bar-shaped slots. rows: [middle, height, [[from, to], ...]] from the bottom up.
// Every slot has a field of its own, and neighbours share their corners, so the plate can be bent without gaps.
function grate(w,h,rows,depth,{ round=2, cut=.0005, corner=.004, back=false }={}) {
  const s=new Shape(), at=(l,z)=>l.map(([x,y])=>[x,y,z]), X=w/2, Y=h/2;
  const ys=[-Y,...rows.slice(1).map((r,i)=>(rows[i][0]+rows[i][1]/2+r[0]-r[1]/2)/2),Y];
  const splits=rows.map(([,,list])=>list.slice(1).map((q,i)=>(list[i][1]+q[0])/2));
  rows.forEach(([y,high,list],i)=>{
    const xs=[-X,...splits[i],X], y0=ys[i], y1=ys[i+1];
    (list.length?list:[null]).forEach((slot,k)=>{
      const a=xs[k], b=xs[k+1], extra=(j,from,to)=>(splits[j]||[]).filter(x=>x>Math.min(from,to)+1e-6&&x<Math.max(from,to)-1e-6).sort((p,q)=>(p-q)*(to-from));
      const c=(x,y)=>Math.abs(x)===X&&Math.abs(y)===Y;
      const field=[...(c(a,y0)?[[a,y0+corner],[a+corner,y0]]:[[a,y0]]),...extra(i-1,a,b).map(x=>[x,y0]),...(c(b,y0)?[[b-corner,y0],[b,y0+corner]]:[[b,y0]]),
        ...(c(b,y1)?[[b,y1-corner],[b-corner,y1]]:[[b,y1]]),...extra(i+1,b,a).map(x=>[x,y1]),...(c(a,y1)?[[a+corner,y1],[a,y1-corner]]:[[a,y1]])];
      const hole=slot&&roundRect(slot[1]-slot[0],high,high*(round>1?.42:.24),round).map(([p,q])=>[p+(slot[0]+slot[1])/2,q+y]), wide=hole&&inset(hole,-cut);
      for (const t of fillIn(field,slot?[wide]:[])) s.tri(...at(t,depth));
      if (slot) s.add(loft([at(hole,0),at(hole,depth-cut),at(wide,depth)],{caps:[false,false]}).flip());
      if (back) for (const [p,q,r] of fillIn(field,slot?[hole]:[])) s.tri(...at([p,r,q],0));
    });
  });
  const rim=[...ys.slice(1,-1).map(y=>[-X,y]).reverse(),[-X,-Y+corner],[-X+corner,-Y],[X-corner,-Y],[X,-Y+corner],...ys.slice(1,-1).map(y=>[X,y]),
    [X,Y-corner],[X-corner,Y],[-X+corner,Y],[-X,Y-corner]];
  return s.add(loft([at(rim,0),at(rim,depth)],{caps:[false,false]}));
}
// Rows of slots that grow and shrink like the bars of an equalizer. The same seed gives the same plate.
const dice = seed => () => { seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; };
function slotRows(w,h,{ rows, high, edge=.012, seed=3, gap=.009, long=[.02,.06] }) {
  const roll=dice(seed);
  return range(rows,i=>{
    const list=[]; let x=-w/2+edge+roll()*.012;
    while (x<w/2-edge-long[0]*.7) { const l=Math.min(lerp(...long,roll()),w/2-edge-x); list.push([x,x+l]); x+=l+gap; }
    return [lerp(-h/2+edge+high/2,h/2-edge-high/2,rows>1?i/(rows-1):.5),high,list];
  });
}
// A line of even width in the plane, given by its points.
function trace(points,w,z=0) {
  const s=new Shape(), n=points.length, side=points.map((p,i)=>{
    const a=points[Math.max(0,i-1)], b=points[Math.min(n-1,i+1)], l=Math.hypot(b[0]-a[0],b[1]-a[1])||1; return [-(b[1]-a[1])/l*w/2,(b[0]-a[0])/l*w/2];
  });
  for (let i=0;i<n-1;i++) {
    const [p,q]=[points[i],points[i+1]], [u,v]=[side[i],side[i+1]];
    s.quad([p[0]-u[0],p[1]-u[1],z],[q[0]-v[0],q[1]-v[1],z],[q[0]+v[0],q[1]+v[1],z],[p[0]+u[0],p[1]+u[1],z]);
  }
  return s;
}
const figure = (ch,x,y,h) => { // one big figure: every row of set bits is one bar
  const pitch=h/7, w=h*.62/5, s=new Shape();
  FIGURES[ch].forEach((bits,row)=>{
    for (let i=0;i<5;i++) {
      if (!(bits>>4-i&1)) continue;
      let k=i; while (k<4&&bits>>3-k&1) k++;
      s.add(bar(x+i*w,y+(6-row)*pitch,(k-i+1)*w-w*.12,pitch*.70)); i=k;
    }
  });
  return s;
};
// Thread: short raised stitches of even length along a line. ups: the way out of the leather at every point.
function stitches(points,ups,{ long=.0056, gap=.0034, r=.0008, slant=0 }={}) {
  const way=[0]; for (let i=1;i<points.length;i++) way.push(way[i-1]+len(sub(points[i],points[i-1])));
  const at=d=>{ let i=1; while (i<way.length-1&&way[i]<d) i++; const t=(d-way[i-1])/(way[i]-way[i-1]||1); return [S.mix(points[i-1],points[i],t),unit(S.mix(ups[i-1],ups[i],t))]; };
  const total=way.at(-1), n=Math.floor(total/(long+gap)), out=[];
  for (let i=0;i<n;i++) {
    const [a,u]=at((i+.2)*total/n), [b,v]=at((i+.2+long/(long+gap))*total/n), w=mul(unit(cross(sub(b,a),u)),slant);
    out.push(bead([add(sub(a,w),mul(u,.0002)),add(add(b,w),mul(v,.0002))],[u,v],r,2,false));
  }
  return out;
}

// ---- finishes ------------------------------------------------------------------------------------------------------
// Lit things take their colour from the shared picture, which can glow. It has no pink, so that comes from one dot between
// its white and its red lamp field. A constant uv always reads the sharp picture.
const DOTS = { pinkLight:[1151.86,64.5] };
const LIGHT = { mint:'ledGreen', pink:'pinkLight' };
const PAINTED = ['plum','deep','cage','mint','pink','heather','ash']; // plain cells of our own on the paint sheet
const finishOf = name => {
  if (DOTS[name]) { const at=DOTS[name].map(v=>v/SIZE); return () => at; }
  if (PAINTED.includes(name)) { const at=inside(false,name,.5,.5); return () => at; }
  return spot(name);
};
const TILE=[.068,.068]; // the weave repeats after this many metres
const repeat=(name,margin)=>(a,b,mid)=>{
  const [w,h]=TILE, m=margin/cells[name][2], s=(a-Math.floor(mid[0]/w)*w)/w, t=(b-Math.floor(mid[1]/h)*h)/h;
  return inside(false,name,m+s*(1-2*m),m+(1-t)*(1-2*m));
};
const weave=repeat('weave',WEAVE.margin), linen=repeat('cloth',CLOTH.margin);

function interior() {
  const pick = (detail,a,b,c) => detail==='near'?a:detail==='mid'?b:c;
  // geometry: shapes, skins or lists of both.
  function piece(name, geometry, finish, { crease=40, uv, ...extra }={}) {
    if (extra.lamp==='glow'&&LIGHT[finish]) finish=LIGHT[finish];
    const list=[geometry].flat(Infinity), printed=finish==='paint'||PAINTED.includes(finish), plain=finish==='paint'?()=>[.5,.5]:finishOf(finish);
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
  const block = (w,h,d,x,y,z,bevel=.004,steps=1) =>
    box(w,h,d,{bevel:Math.min(bevel,w/3,h/3,d/3),steps,place:move(x,y,z)});
  const panel = (w,h,r,depth,place,steps=2) =>
    plate(roundRect(w,h,r,steps>1?4:2),depth,{bevel:Math.min(depth/2,.003),steps,place});
  const wheelAt = [.320,.71074,-.42361], lean = turn('x',-30), onColumn = p => add(lean(p),wheelAt);
  const glows = { lamp:'glow' }; // lit together with the side lamps
  const printed = (name,w,h,place) => { // a small picture on a flat rectangle, x to the reader's right
    const s=new Shape(), P=[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]], T=[[0,1],[1,1],[1,0],[0,0]].map(t=>inside(false,name,...t));
    return s.quad(...P.map(([a,b])=>[a,b,0]),...T).map(place);
  };
  const printedRing = (name,r,hole,place,n) => {
    const s=new Shape(), T=p=>inside(false,name,.5+p[0]/r/2,.5-p[1]/r/2);
    for (let i=0;i<n;i++) {
      const [a,b]=[i,i+1].map(k=>[Math.cos(k*TAU/n),Math.sin(k*TAU/n)]), q=[[a,hole],[a,1],[b,1],[b,hole]].map(([[c,s],k])=>[c*k*r,s*k*r]);
      s.quad(...q.map(p=>[...p,0]),...q.map(T));
    }
    return s.map(place);
  };
  const spun = (points,n,place) => lathe(points,n).map(([d,u,v])=>[u,v,d]).map(place); // round things standing on a surface
  const word = (text,h,x,y,place,weight=.17) => words(text,h,weight).map(chain(move(x,y,0),place)); // middle at x, y
  // A screw with six sides on a washer, standing on a surface.
  const bolt = (r,place,near) => [spun([[0,r*1.55],[r*.25,r*1.5],[r*.25,r]],near?12:8,place),
    spun([[r*.2,r],[r*.85,r],[r*1.05,r*.82],[r*1.05,0]],6,place)];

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
  const faceBead = (outline,r,steps,closed=true) => bead(lineOn(outline,0),outline.map(([x,q])=>{ const f=on(x,q); return sub(f([0,0,1]),f([0,0,0])); }),r,steps,closed);
  const flatBead = (outline,place,r,steps,lift=0) => bead(outline.map(([a,b])=>place([a,b,lift])),sub(place([0,0,1]),place([0,0,0])),r,steps);

  // Edge of the leather, from the driver's door up over the display, on over the
  // small screen and down the far side of the stack. Per row: the edge (x, q), where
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
  // One strip of leather: it rolls over the edge of the trim and runs in one curve to its far end.
  const leatherEdge=t=>{
    const h=.02, row=edgeAt(t), [x,q]=row, a=edgeXY(t-h), b=edgeXY(t+h), l=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const f=on(x,q), O=f([0,0,0]), N=sub(f([0,0,1]),O), T=sub(face(...b),face(...a)), B=mul(unit(cross(T,N)),l>0?1:-1);
    return { O, N, G:unit(sub(B,mul(N,row[8]))), D:unit(row.slice(5,8)), end:row.slice(2,5) };
  };
  const roll=({ O,N,G },a)=>add(add(O,mul(N,.0045)),add(mul(N,.007*Math.sin(a)),mul(G,.007*(1-Math.cos(a)))));
  const stretch=({ G,D,end },L,u)=>{
    const m=len(sub(end,L)), p=1-u, A=(1+2*u)*p*p, B=u*p*p, C=u*u*(3-2*u), E=-u*u*p;
    return add(add(mul(L,A),mul(G,B*m*1.05)),add(mul(end,C),mul(D,E*m)));
  };
  const leatherAt=(t,u)=>{ const e=leatherEdge(t); return stretch(e,roll(e,1.57),u); };
  function leatherRow(t,passengerSide,detail) {
    const e=leatherEdge(t), out=detail==='far'?[]:[add(e.O,mul(e.N,-.002))];
    for (const a of pick(detail,[0,.5,1,1.57],[0,1.57],[0])) out.push(roll(e,a));
    const L=out.at(-1);
    for (const u of pick(detail,[.05,.10,.16,.28,.42,.56,.7,.85,1],[.12,.3,.55,.8,1],[.35,.7,1])) out.push(stretch(e,L,u));
    if (!passengerSide) return out;
    const s=along(t), xs=pick(detail,[-.26,-.33,-.42,-.52,-.60,-.65,-.69],[-.26,-.40,-.58,-.69],[-.30,-.69]);
    return [...out,...curve([e.end,...xs.map(x=>passenger(x,s))],pick(detail,3,2,1)).slice(1)];
  }
  function leather(detail) {
    const n=pick(detail,3,2,1), first=range(TURN*n+1,i=>leatherRow(i/n,false,detail));
    const second=range(6*n+1,i=>leatherRow(TURN+i/n,true,detail)), under=(row,z)=>row.map(p=>add(p,[0,.004,z]));
    return [sheet([under(first[0],-.03),...first],{out:[.2,.6,.7]}), sheet([...second,under(second.at(-1),-.03)],{out:[0,.6,.7]})];
  }
  // The seam round the trim, a little way up the leather.
  function padSeam(from,to,n) {
    const at=range(n,i=>{
      const t=lerp(from,to,i/(n-1)), e=leatherEdge(t), u=.013/len(sub(e.end,e.O))/1.05, h=.004, P=leatherAt(t,u);
      const N=unit(cross(sub(leatherAt(t+h,u),leatherAt(t-h,u)),sub(leatherAt(t,u+h),leatherAt(t,u-h))));
      return [P,N[1]+N[2]<0?mul(N,-1):N];
    });
    return { points:at.map(a=>a[0]), ups:at.map(a=>a[1]) };
  }

  // Openings in the trim. SCREEN and TUNER: middle (x, q), width, height, corner.
  const SCREEN={ x:.326, q:.7675, w:.318, h:.139, r:.024 }, TUNER={ x:.022, q:.7455, w:.156, h:.070, r:.008 }, LOUVRE={ x:.020, q:.6895, w:.206, h:.032, r:.007 };
  const hole=({ x,q,w,h,r },n)=>outlineOn(x,q,roundRect(w,h,r,n));
  const BOOT=rounded([[.071,.462,.016],[-.071,.462,.016],[-.071,.304,.016],[.071,.304,.016]],4);
  function trimOutline(detail) {
    const n=pick(detail,3,2,1), edge=range(18*n+1,i=>edgeXY(i/n));
    const right=curve([[-.119,.515],[-.112,.47],[-.107,.42],[-.102,.36],[-.098,.302],[-.096,.252]],pick(detail,4,2,1));
    const left=curve([[.096,.252],[.098,.302],[.102,.36],[.107,.42],[.112,.47],[.117,.52],[.124,.565],[.142,.592]],pick(detail,4,2,1));
    return [...edge,...right,...left,[.22,.604],[.32,.611],[.42,.604],[.50,.597]];
  }

  // Louvres in an opening: rows of short bars across, thin vanes behind them.
  function louvres(place,w,h,r,{ slats=3, vanes=6, depth=.026 },near) {
    const o=roundRect(w,h,r,near?4:2), at=d=>o.map(([a,b])=>[a,b,d]), bars=[], back=[];
    const well=[loft([at(0),at(-depth)],{caps:[false,false]}).flip(),flat(o,-depth)].map(s=>s.map(place));
    for (let i=0;i<slats;i++) {
      const v=lerp(-h/2,h/2,(i+.5)/slats);
      bars.push(box(w-.002,h/slats*.30,.013,{bevel:.0008,place:chain(turn('x',-14),move(0,v,-.0085),place)}));
    }
    for (let i=1;i<=vanes;i++) back.push(box(.0018,h*.94,.007,{place:move(lerp(-w/2,w/2,i/(vanes+1)),0,-.0195)}));
    return { well, bars, vanes:back.map(s=>s.map(place)), rim:flatBead(o,place,.0019,near?3:2) };
  }

  // What the big display shows. x to the driver's right, y up, in millimetres from the middle.
  const PULSE=[[-55,4,3],[-34,-8,3],[-26,12.5,3.2],[-17,-10,3],[2,3,3.4],[27,9,3],[35,-11,2.8],[43,7,2.4],[60,2.5,2]];
  const pulse=x=>PULSE.reduce((s,[m,a,w])=>s+a*Math.exp(-(((x-m)/w)**2)),0);
  function displayLit(place,near) {
    const mm=chain(S.scale(.001,.001,1),move(0,0,.0026),place), mint=[], white=[], pink=[], off=[], put=(list,...s)=>list.push(...s.flat().map(q=>q.map(mm)));
    for (let i=0;i<REV.count;i++) {
      const hot=i>=REV.hot;
      if (i<REV.lit||hot) for (let j=0;j<REV.rows(i);j++) put(hot?pink:mint,bar(REV.left+i*REV.pitch,REV.foot+j*REV.step,REV.wide,REV.high));
    }
    if (near) {
      const label=(t,x,y,h)=>words(t,h,.15).map(move(x+(t.length*5.6-1.6)*h/12,y,0)); // begins at x
      for (const [t,x,y,h] of [['OIL',-131,-25,3.7],['WATER',-131,-35,3.7],['BOOST',-131,-45,3.7],['FUEL',91,-25,3.7],['VOLT',91,-35,3.7],['AIR',91,-45,3.7],['GEAR',-97,25,4],['KM/H',42,25,4.6],['X1000',109,-14,3.2]]) put(white,label(t,x,y,h));
      for (let k=0;k<=8;k++) put(white,words(String(k),4.6,.17).map(move(lerp(REV.left+3,98,k/8),-14,0)));
      const line=(from,to,dx,dy)=>range(Math.round((to-from)/2.4)+1,i=>{ const x=from+i*2.4; return [x+dx,-35.5+dy+pulse(x)]; });
      put(mint,trace(line(-84,81,0,0),1));
      for (const [a,b] of [[-62,-50],[-38,-22],[-14,-4],[20,32],[40,54]]) put(pink,trace(line(a,b,3.2,-1.6),.7));
      [[5,1],[6,1],[3,2]].forEach(([n],row)=>{ for (let i=0;i<7;i++) put(i<n?mint:pink,i<n||i===6?bar(-108+i*3.1,-26.8-row*10,2.2,3.8):[]); });
      [[5],[6],[4]].forEach(([n],row)=>{ for (let i=0;i<n;i++) put(mint,bar(110+i*3.1,-26.8-row*10,2.2,3.8)); });
    }
    for (let i=0;i<15;i++) put(i<5?mint:off,bar(-72+i*9.7,49.9,7.6,3)); // shift lights along the upper edge
    put(white,figure('N',-72,22.5,25),figure('0',18,22.5,25));
    put(mint,bar(-24,22.5,15.5,2.5),bar(-3,22.5,15.5,2.5)); // two empty places before the figure
    return { mint, white, pink, off };
  }

  function dashboard(detail) {
    const out=[], near=detail==='near', far=detail==='far', round=near?5:3;
    // The oval vent beside the door sits in a hole of the leather, so its slats and vanes have real depth behind them.
    const doorEnd=on(.629,.705,.0125), gap=[.054,.128,.010], pad=piece('DASH_PAD',far?leather(detail):leather(detail).map(s=>holed(s,doorEnd,roundRect(gap[0]+.003,gap[1]+.003,.0115,near?4:2),.06)),'gasket',{crease:60});
    out.push(pad);
    // On to the glass and in under the edge of the bonnet, so that no light comes through there.
    const APRON=[[-.66,-.822],[-.50,-.912],[-.35,-.980],[-.18,-1.030],[0,-1.060],[.18,-1.030],[.35,-.980],[.50,-.912],[.66,-.822]]; // x, and where the foot of the glass lies
    const apron=[[.788,-.655,0],[.800,-.70,0],[.804,-.74,0],[.814,-.80,0],[.820,-.80,.34],[.826,-.80,.68],[.830,-.80,1]].map(([y,z,t])=>APRON.map(([x,foot])=>[x,y-.012*smooth(.35,.66,Math.abs(x)),lerp(z,foot,t)]));
    const corner=sheet([[[.648,.742,-.560],[.698,.840,-.560]],[[.652,.765,-.585],[.698,.843,-.585]],[[.655,.785,-.66],[.700,.848,-.66]],[[.655,.786,-.72],[.714,.850,-.72]],
      [[.655,.794,-.77],[.715,.848,-.77]],[[.655,.800,-.80],[.710,.843,-.80]],[[.655,.806,-.822],[.695,.834,-.822]]],{out:[-1,1,.2]});
    out.push(piece('DASH_APRON',[sheet(apron,{out:[0,1,.2]}),...pair(corner)],'gasket'));
    // Where the shaft of the steering wheel goes through the trim there is a round hole with a rubber collar.
    const axis=lean([0,0,1]), axisQ=(()=>{ let lo=.62, hi=.72; for (let i=0;i<30;i++) { const m=(lo+hi)/2, [,y,z]=face(wheelAt[0],m); if (wheelAt[1]+(z-wheelAt[2])/axis[2]*axis[1]>y) lo=m; else hi=m; } return (lo+hi)/2; })();
    const shaftHole=outlineOn(wheelAt[0],axisQ,range(near?24:12,i=>[.0172*Math.cos(i*TAU/(near?24:12)),.0172*Math.sin(i*TAU/(near?24:12))]));
    const holes=far?[hole(SCREEN,1),BOOT]:[hole(SCREEN,round),hole(TUNER,2),hole(LOUVRE,near?4:2),shaftHole,BOOT];
    out.push(piece('DASH_TRIM',new Skin(trimOutline(detail),holes,far?.09:.034,far?.08:.03,lifted(0)),'black'));

    // ---- the big display: a deep frame in the trim, dark glass at its end ----
    const glass=reader(SCREEN.x,SCREEN.q,-.024), low=roundRect(.299,.1205,.014,far?1:round);
    const flatFrame=on(SCREEN.x,SCREEN.q,-.024), edgeOn=hole(SCREEN,far?1:round);
    out.push(piece('DISPLAY_WELL',loft([lineOn(edgeOn,-.001),low.map(([a,b],i)=>S.mix(lineOn([edgeOn[i]],-.012)[0],flatFrame([a,b,.010]),.55)),
      low.map(([a,b])=>flatFrame([a,b,0]))],{caps:[false,false]}).flip(),'lead',{crease:60}));
    out.push(piece('DISPLAY_GLASS',printed('display',.290,.112,chain(move(0,0,.0004),glass)),'paint'));
    const lit=displayLit(glass,near);
    out.push(piece('DISPLAY_BARS',lit.mint,'mint',glows),piece('DISPLAY_FIGURES',lit.white,'white',glows),piece('DISPLAY_LIMIT',lit.pink,'pink',glows));
    if (near) out.push(piece('DISPLAY_OFF',lit.off,'trim'));
    if (!far) {
      out.push(piece('DISPLAY_FRAME',pierced(low,[roundRect(.2885,.1105,.005,2)],.0042,{cut:.0012}).map(glass),'glossBlack'));
      out.push(piece('DISPLAY_HOOD',faceBead(edgeOn,.0036,near?4:2),'lead'));
      if (near) {
        // Four small screws hold the frame, a light above it dims the display.
        out.push(piece('DISPLAY_SCREWS',[[-.1465,-.057],[.1465,-.057],[-.1465,.057],[.1465,.057]].flatMap(([a,b])=>
          [spun([[0,.0019],[.0008,.0018],[.0008,0]],8,chain(move(a*.992,b*.985,.0042),glass))]),'steel'));
      }
    }

    // ---- column ----
    const shroud=(w,h,d,shift=0)=>roundRect(w,h,.018,near?4:2).map(([x,y])=>onColumn([x,y+shift,d]));
    out.push(piece('STEERING_COLUMN',loft([shroud(.066,.062,-.0765,-.004),shroud(.078,.074,-.0795,-.004),shroud(.084,.080,-.090,-.004),shroud(.100,.098,-.14,-.008),
      shroud(.114,.110,-.22,-.012)],{caps:[true,false]}),'black',{crease:50}));

    if (!far) {
      const n=near?24:12, ringOf=(r,d)=>range(n,i=>onColumn([r*Math.cos(i*TAU/n),r*Math.sin(i*TAU/n),d])), start=lineOn(shaftHole,-.0004);
      const inner=start.map(p=>{ const v=turn('x',30)(sub(p,wheelAt)), l=Math.hypot(v[0],v[1]); return onColumn([v[0]/l*.0160,v[1]/l*.0160,-.0755]); }); // the same angles, so nothing twists
      out.push(piece('COLUMN_COLLAR',loft([start,inner],{caps:[false,false]}).facing(p=>sub(add(wheelAt,mul(axis,dot(sub(p,wheelAt),axis))),p)),'rubber',{crease:60}),
        piece('COLUMN_RING',faceBead(shaftHole,.0021,near?4:2),'steel'),piece('COLUMN_BUSH',loft([ringOf(.0158,-.0766),ringOf(.0156,-.0742),ringOf(.0146,-.0736),ringOf(.0118,-.0736)],{caps:[false,false]}).facing(p=>axis),'steel'));
    }

    // ---- lower panels in plum ----
    const drop=[[-.006,-.012],[-.010,-.002],[-.030,.002],[-.055,-.004],[-.074,-.022],[-.082,-.055],[-.074,-.12],[-.03,-.21]];
    const kneeAt=x=>{ const [,,z]=face(x,.6), rim=.6+.012*smooth(.2,.12,Math.abs(x-.32)); return drop.map(([y,d])=>[x,rim+y,z+d]); };
    out.push(piece('KNEE_PANEL',sheet(range(pick(detail,18,9,5),(i,n)=>kneeAt(lerp(.688,.1445,i/(n-1)))),{out:[0,-.2,1]}),'plum',{crease:60}));
    const shelf=[[.002,-.022],[-.012,-.026],[-.020,-.020],[-.060,-.012],[-.105,-.010],[-.125,-.018],[-.138,-.042],[-.140,-.10],[-.11,-.20]];
    const gloveAt=x=>{ const [,y,z]=passenger(Math.min(x,-.20),1); return shelf.map(([a,b])=>[x,y+a+.006,z+b]); };
    out.push(piece('GLOVE_BOX',sheet(range(pick(detail,18,9,5),(i,n)=>gloveAt(lerp(-.152,-.69,i/(n-1)))),{out:[0,-.2,1]}),'plum',{crease:60}));
    if (far) {
      out.push(piece('TUNER_GLASS',printed('screen',.146,.060,reader(TUNER.x,TUNER.q,.004)),'paint'));
      return out;
    }

    // ---- small screen in the middle ----
    const tuner=reader(TUNER.x,TUNER.q,-.0045), tunerEdge=hole(TUNER,2), tunerFrame=roundRect(TUNER.w,TUNER.h,TUNER.r,2);
    out.push(piece('TUNER_FRAME',[loft([lineOn(tunerEdge,-.001),tunerFrame.map(([a,b])=>chain(mirror,tuner)([a,b,0]))],{caps:[false,false]}).flip(),
      pierced(roundRect(TUNER.w+.010,TUNER.h+.010,.012,near?4:2),[roundRect(.1455,.0595,.004,2)],.0052,{cut:.0014}).map(chain(move(0,0,.0045),tuner))],'lead'));
    out.push(piece('TUNER_GLASS',printed('screen',.146,.060,chain(move(0,0,.0055),tuner)),'paint'));
    const small=chain(S.scale(.001,.001,1),move(0,0,.0078),tuner), notes=[], peaks=[];
    for (let i=0;i<TUNE.count;i++) for (let j=0;j<TUNE.level[i];j++) (j>6?peaks:notes).push(bar(TUNE.left+i*TUNE.pitch,TUNE.foot+j*TUNE.step,TUNE.wide,TUNE.high).map(small));
    notes.push(bar(18,-25.4,31,3).map(small));
    out.push(piece('TUNER_BARS',notes,'mint',glows),piece('TUNER_PEAKS',peaks,'pink',glows));
    if (near) out.push(piece('TUNER_WORDS',[word('SIGNAL',4.6,-54,23.4,small),word('7/7',4.6,58,23.4,small),word('SEVEN SWINGS',4.6,-39,-23.6,small)],'white',glows));

    // ---- louvres: one low slot under the small screen, one tall frame beside the door ----
    const v0=louvres(on(LOUVRE.x,LOUVRE.q,-.001),LOUVRE.w-.002,LOUVRE.h-.002,.006,{slats:3,vanes:near?11:0},near);
    const oval=roundRect(.074,.150,.020,near?5:3);
    const v1=louvres(chain(move(0,0,.001),doorEnd),...gap,{slats:7,vanes:near?3:0,depth:.020},near);
    out.push(piece('VENT_HOUSING',[new Skin(oval,[roundRect(...gap,near?4:2)],.4,.4,(a,b)=>doorEnd([a,b,.001])),
      loft([oval.map(p=>[...p,.001]),oval.map(([a,b])=>[a*1.05,b*1.025,-.003]),oval.map(([a,b])=>[a*1.06,b*1.03,-.014])],{caps:[false,false]}).map(doorEnd)],'black'),
      piece('AIR_VENTS',[v0.well,v1.well],'dark'),piece('VENT_SLATS',[v0.bars,v1.bars],'lead'),piece('VENT_RIMS',[v0.rim,v1.rim],'lead'));
    if (near) {
      const tab=(place,x,y)=>[box(.011,.0062,.009,{bevel:.0012,place:chain(move(x,y,-.004),place)}),box(.0065,.0016,.0012,{place:chain(move(x,y,.0012),place)})];
      const tabs=[tab(on(LOUVRE.x,LOUVRE.q,-.001),-.052,0),tab(on(LOUVRE.x,LOUVRE.q,-.001),.052,0),tab(doorEnd,0,0)];
      out.push(piece('VENT_VANES',[v0.vanes,v1.vanes],'black'),piece('VENT_TABS',tabs.map(t=>t[0]),'black'),piece('VENT_TAB_MARKS',tabs.map(t=>t[1]),'mint'));
    }

    // ---- two round climate knobs with a small figure display between them ----
    const knobs=[], scales=[], marks=[], collars=[];
    [[.0880,'fan',70],[-.0480,'warmth',-38]].forEach(([x,name,a])=>{
      const place=reader(x,.6385,.0002), n=near?28:14;
      scales.push(printedRing(name,.0245,.70,chain(move(0,0,.0021),place),n));
      collars.push(spun([[0,.0262],[.0030,.0258],[.0034,.0248],[.0020,.0243]],n,place));
      // Knurled: every second point of the ring is a little further in.
      const ring=(d,r,k)=>range(n*(near?2:1),i=>{ const t=i*TAU/(n*(near?2:1)), q=r-(near&&i%2?k:0); return [q*Math.cos(t),q*Math.sin(t),d]; });
      knobs.push(loft([ring(.0008,.0172,0),ring(.0030,.0168,.0007),ring(.0150,.0160,.0007),ring(.0172,.0146,0),ring(.0164,.0120,0)],{caps:[false,true]}).map(place));
      marks.push(tile(on3(chain(turn('z',-a),place)),[-.0009,.0050,.0009,.0118],.0162,.0180,.0003),tile(on3(chain(turn('z',-a),place)),[-.0009,.0158,.0009,.0174],.004,.0150,.0003));
    });
    out.push(piece('CLIMATE_SCALES',scales,'paint'),piece('CLIMATE_RINGS',collars,'black'),piece('CLIMATE_KNOBS',knobs,'lead',{crease:30}),piece('CLIMATE_MARKS',marks,'mint',glows));
    const warm=reader(.020,.6385,.0002);
    out.push(piece('CLIMATE_GLASS',tile(on3(warm),[-.028,-.0130,.028,.0130],-.001,.0032,.0012),'glossBlack'));
    if (near) {
      const w=chain(S.scale(.001,.001,1),move(0,0,.0052),warm);
      out.push(piece('CLIMATE_FIGURES',[figure('2',-21,-6.5,13).map(w),figure('1',-11,-6.5,13).map(w),word('C',5,2.5,4,w),...range(5,i=>bar(9+i*3,-6.5,2,3+i*2.2).map(w))],'mint',glows));
    }

    // ---- three rows of square buttons ----
    const beds=[], caps=[], lights=[], letters=[], off=[];
    [[.5985,['IGN','PUMP','FAN','LAMP','WIPE','HEAT'],0b110101],[.5690,['MAP','LOG','MIX','DIFF','AIR','OIL'],0b011010],[.5400,['1','2','3','4','5','6'],0b100000]].forEach(([q,names,on_])=>{
      const place=reader(.008,q);
      beds.push(tile(on3(place),[-.0915,-.0133,.0915,.0133],-.004,.0028,.0012));
      names.forEach((name,i)=>{
        const x=-.0745+i*.0298, live=on_>>5-i&1;
        caps.push(tile(on3(place),[x-.0125,-.0103,x+.0125,.0103],.0020,.0072,.0011));
        (live?lights:off).push(tile(on3(place),[x-.0085,-.0068,x+.0085,-.0042],.0070,.0086,.0003));
        if (near) letters.push(word(name,.0046,x,.0022,chain(move(0,0,.0094),place)));
      });
    });
    out.push(piece('BUTTON_BEDS',beds,'lead'),piece('BUTTON_CAPS',caps,'black'),piece('BUTTON_LIGHTS',lights,'mint',glows),piece('BUTTON_OFF',off,'trim'));
    if (near) out.push(piece('BUTTON_WORDS',letters,'white',glows));

    // Hazard button and a round selector in the narrow strip between the two screens.
    const strip=reader(.1335,.7685), dial=reader(.1335,.7290,.0002);
    out.push(piece('HAZARD_BUTTON',[tile(on3(strip),[-.0115,-.0115,.0115,.0115],-.001,.0055,.0012)],'black'));
    out.push(piece('SELECTOR',[spun([[0,.0125],[.0016,.0120],[.0016,.0092],[.0110,.0086],[.0122,.0074],[.0118,0]],near?24:12,dial)],'lead'));
    if (near) {
      const tri=r=>range(3,i=>[r*Math.sin(i*TAU/3),r*Math.cos(i*TAU/3)-.001]);
      out.push(piece('HAZARD_MARK',pierced(tri(.0074),[tri(.0040)],.0009,{cut:.0002}).map(chain(move(0,0,.0052),strip)),'pink',glows),
        piece('SELECTOR_MARK',tile(on3(dial),[-.0007,.0020,.0007,.0070],.0112,.0128,.0003),'mint',glows));
      out.push(piece('DASH_PLAQUE',printed('plaque',.0720,.0110,reader(.040,.7985,.0044)),'paint'),
        piece('PLAQUE_BED',tile(on3(reader(.040,.7985)),[-.0375,-.0068,.0375,.0068],-.002,.0024,.0006),'steel'));
    }

    // Left of the display: three square buttons for the lamps, one above the other.
    const pod=reader(.5255,.7180), podCaps=[], podLights=[];
    out.push(piece('LIGHT_POD',tile(on3(pod),[-.0155,-.0470,.0155,.0470],-.006,.0030,.0014),'lead'));
    [.030,0,-.030].forEach((y,i)=>{ podCaps.push(tile(on3(pod),[-.0118,y-.0125,.0118,y+.0125],.0022,.0074,.0011));
      podLights.push(tile(on3(pod),[-.0075,y-.0085,.0075,y-.0060],.0072,.0088,.0003)); });
    out.push(piece('LIGHT_SWITCHES',podCaps,'black'),piece('LIGHT_SWITCH_MARKS',podLights,'mint',glows));
    if (near) out.push(piece('LIGHT_SWITCH_WORDS',[['LOW',.030],['HIGH',0],['FOG',-.030]].map(([t,y])=>word(t,.0044,0,y+.0028,chain(move(0,0,.0096),pod))),'white',glows));

    // Right of the column the start button, and between it and the stack three guarded toggles, one above the other. Nothing of the wheel hides them there.
    const nuts=[], levers=[], guards=[], backAt=on(.1475,.6545), back=p=>backAt(p), drops=[.0290,0,-.0290];
    const plateRow=tile(on3(back),[-.0185,-.0455,.0185,.0455],-.004,.0026,.0012);
    for (const h of drops) {
      const x=0, back=p=>backAt([p[0],p[1]+h+.0030,p[2]]);
      nuts.push(spun([[.0024,.0068],[.0062,.0068],[.0070,.0060],[.0070,0]],6,chain(move(x,0,0),back)));
      const up=1;
      levers.push(tube([[x,0,.006],[x,up*.0050,.0150],[x,up*.0085,.0215]].map(back),u=>.0022+.0014*u,{seg:near?8:5}));
      if (near) for (const s of [-1,1]) guards.push(tube(curve([[x+s*.0115,-.0075,.002],[x+s*.0115,-.0070,.0165],[x+s*.0115,.0110,.0165],[x+s*.0115,.0115,.002]],3).map(back),.0014,{seg:5}));
    }
    out.push(piece('TOGGLE_PLATE',plateRow,'lead'),piece('TOGGLE_NUTS',nuts,'steel'),piece('TOGGLES',levers,'polish'));
    if (near) out.push(piece('TOGGLE_GUARDS',guards,'black'),piece('TOGGLE_WORDS',['ECU','PUMP','FANS'].map((t,i)=>word(t,.0040,0,drops[2-i]-.0112,chain(move(0,0,.0046),mirror,back))),'white',glows));
    const starter=reader(.2020,.6450);
    out.push(piece('START_RING',spun([[0,.0225],[.0048,.0218],[.0060,.0205],[.0060,.0180],[.0030,.0172]],near?28:14,starter),'lead'),
      piece('START_LIGHT',spun([[.0036,.0171],[.0050,.0168],[.0050,.0150],[.0036,.0146]],near?28:14,starter),'mint',glows),
      piece('START_BUTTON',spun([[.0010,.0142],[.0070,.0140],[.0082,.0128],[.0076,0]],near?24:12,starter),'black'));
    out.push(piece('START_WORD',word('START',.0046,0,0,chain(move(0,0,.0100),starter),.2),'white',glows));

    // ---- passenger's side: a dark band with rows of bars that break up towards the door ----
    const long=.33, over=(x,d,lift)=>{
      const s=d/long, h=.002, P=passenger(x,s), N=unit(cross(sub(passenger(x+h,s),passenger(x-h,s)),sub(passenger(x,s-h),passenger(x,s+h)))); return add(P,mul(N,lift));
    };
    const BAND=[-.262,.214,-.640,.292], bandEdge=rounded([[BAND[0],BAND[1],.012],[BAND[2],BAND[1],.012],[BAND[2],BAND[3],.012],[BAND[0],BAND[3],.012]],near?4:2);
    const fine=o=>o.flatMap((p,i)=>{ const q=o[(i+1)%o.length], n=near?Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/.03)):1; return range(n,k=>[lerp(p[0],q[0],k/n),lerp(p[1],q[1],k/n)]); });
    const bandLine=(o,lift)=>fine(ccw(o)).map(([x,d])=>over(x,d,lift));
    out.push(piece('BAND_PANEL',[new Skin(inset(ccw(bandEdge),.0015),[],.03,.02,(x,d)=>over(x,d,.0030),{out:[0,.4,1]}),
      loft([bandLine(bandEdge,-.003),bandLine(bandEdge,.0018),bandLine(inset(ccw(bandEdge),.0015),.0030)],{caps:[false,false]}).facing(p=>sub(p,[-.45,.70,-.60]))],'black',{crease:60}));
    const rollBar=dice(12), tones={ lead:[], plum:[], lit:[] };
    for (let row=0;row<5;row++) {
      const d=lerp(.226,.280,row/4);
      for (let x=-.276-.012*rollBar();x>-.628;) {
        const t=(-.27-x)/.36, l=Math.min((.018+.075*rollBar())*(1.15-.75*t),x+.630), tone=rollBar();
        if (l<.006) break;
        tones[tone<.60?'lead':tone<.84?'plum':'lit'].push(tile(over,[x-l,d-.0042,x,d+.0042],.0020,tone<.84?.0068:.0058,.0010,near?Math.max(1,Math.ceil(l/.035)):1));
        x-=l+.006+rollBar()*.040*t*t+.004*t;
      }
    }
    out.push(piece('BAND_BARS',tones.lead,'lead'),piece('BAND_BARS_PLUM',tones.plum,'plum'),piece('BAND_LIGHTS',tones.lit,'mint',glows));
    if (near) {
      // The leather is made of flat pieces and lies up to 2 mm beside the formula, so every seam is set down on the finished piece.
      const mesh=new S.Skin([pad],.06), seat=(P,u)=>{ const h=mesh.hit(add(P,mul(u,.03)),mul(u,-1),{far:.06}); return h?h.p:P; };
      const groove=range(60,i=>lerp(-.268,-.662,i/59)), lineAt=d=>{ const ups=groove.map(x=>unit(sub(over(x,d,1),over(x,d,0)))); return { points:groove.map((x,i)=>seat(over(x,d,0),ups[i])), ups }; };
      const upper=lineAt(.198), lower=lineAt(.308);
      out.push(piece('BAND_SEAMS',[upper,lower].map(l=>bead(l.points,l.ups,.0010,2,false)),'dark'));
      out.push(piece('BAND_STITCHES',[.1935,.3125].map(d=>{ const l=lineAt(d); return stitches(l.points,l.ups); }),'mint'));
      // Outlet for the windscreen: a row of short slots near the glass.
      const outlet=grate(.392,.020,[[0,.0092,range(11,i=>[-.186+i*.034,-.186+i*.034+.0275])]],.0032,{ corner:.004,cut:.0007 }), outletAt=([a,b,w])=>{ const x=-.448-a, d=.0335-b, n=unit(sub(over(x,d,1),over(x,d,0))); return add(seat(over(x,d,0),n),mul(n,w)); };
      out.push(piece('DEFROST_FRAME',bent(outlet,outletAt),'lead'),piece('DEFROST_SLOTS',tile(on3(outletAt),[-.190,-.0070,.190,.0070],-.002,.0006,.0006,11),'dark'),
        piece('DEFROST_VANES',range(11,i=>tile((a,b,w)=>outletAt([a,b,w]),[-.186+i*.034,-.0008,-.186+i*.034+.0275,.0008],.0004,.0024,.0003)),'trim'));
      // The name in metal letters on the leather, and bars that break up like a bad signal.
      const badge=([a,b,w])=>{ const x=-.302-a, d=.1655-b, n=unit(sub(over(x,d,1),over(x,d,0))); return add(seat(over(x,d,0),n),mul(n,w)); }, rollName=dice(41), bits=[];
      out.push(piece('DASH_NAME',bent(raised(words('STATIC',.0200,.19).map(move(.0535,0,.0034)),.0044),badge),'polish',{ crease:30 }));
      for (let r=0;r<5;r++) for (let a=.118;a<.222;) { const l=Math.min((.008+.026*rollName())*(1.2-(a-.118)*5),.226-a), y=.0100-.0021-r*.0042; if (l>.002) bits.push(tile((p,q,w)=>badge([p,q,w]),[a,y-.0014,a+l,y+.0014],-.001,.0022,.0004)); a+=l+.0036+rollName()*(.003+(a-.118)*.13); }
      out.push(piece('DASH_NAME_BARS',bits,'mint'));
    }

    // Bright screws hold the trim, a small one in every corner that stays free.
    if (near) out.push(piece('TRIM_SCREWS',[[.549,.628],[.527,.786],[.151,.829],[-.108,.718],[-.123,.602],[-.103,.500],[.100,.500],[.472,.616],[.446,.849]].map(([x,q])=>bolt(.0030,on(x,q,.0002),true)),'polish'));

    // Beads round the openings catch the light, one on the frame of the shift boot too.
    out.push(piece('TRIM_BEADS',[faceBead(BOOT,.0028,near?3:2),flatBead(oval,doorEnd,.0022,2,-.001)],'lead'));
    // Seam where the leather of the stack meets the passenger's side, and mint thread all round the trim.
    if (near) {
      const seam=range(40,i=>sewnSeam(TURN+.35+5.6*i/39)), ring=padSeam(.15,17.85,150);
      out.push(piece('DASH_SEAM',[bead(seam.map(p=>p.mid),seam.map(p=>p.up),.0013,2,false),bead(ring.points,ring.ups,.0009,2,false)],'dark'));
      const beside=(l,k)=>l.points.map((p,i)=>{ const a=l.points[Math.max(0,i-1)], b=l.points[Math.min(l.points.length-1,i+1)]; return add(p,mul(unit(cross(sub(b,a),l.ups[i])),k)); });
      out.push(piece('DASH_STITCHES',[stitches(seam.map(p=>p.left),seam.map(p=>p.up)),stitches(seam.map(p=>p.right),seam.map(p=>p.up)),
        stitches(beside(ring,.0042),ring.ups),stitches(beside(ring,-.0042),ring.ups)],'mint'));
      // Every seam runs between two rows of its panel, the thread a little further down.
      const knee=k=>range(34,i=>lerp(.672,.160,i/33)).map(x=>{ const r=kneeAt(x); return S.mix(r[1],r[2],k); }), out_=range(34,()=>[0,.2,1]);
      const lid=k=>range(34,i=>lerp(-.165,-.675,i/33)).map(x=>{ const r=gloveAt(x); return S.mix(r[3],r[4],k); });
      out.push(piece('KNEE_SEAM',[bead(knee(.45),out_,.0010,2,false),bead(lid(.03),out_,.0010,2,false)],'dark'));
      out.push(piece('KNEE_STITCHES',[knee(.68),lid(.13)].map(l=>stitches(l,out_)),'mint'));
    }

    // Glove box: gap of the lid, a square latch and a pull tab.
    const bulge=spline(shelf.slice(2,6)), lidAt=(x,y)=>{ const [,b,z]=passenger(Math.min(x,-.20),1); return [x,b+y,z+bulge(y-.006)[0]]; };
    const latch=frame(lidAt(-.40,-.062),[1,0,0],[0,.99,-.12]);
    out.push(piece('GLOVE_LATCH',[tile(on3(latch),[-.046,-.0125,.046,.0125],-.004,.0045,.0014)],'black'));
    if (near) {
      const gapLine=rounded([[-.225,-.030,.008],[-.225,-.100,.008],[-.635,-.100,.008],[-.635,-.030,.008]],2);
      out.push(piece('GLOVE_GAP',bead(gapLine.flatMap((p,i)=>{ const q=gapLine[(i+1)%gapLine.length], n=Math.ceil(Math.abs(q[0]-p[0])/.035)||1;
        return range(n,k=>lidAt(lerp(p[0],q[0],k/n),lerp(p[1],q[1],k/n))); }),[0,0,1],.0022,2),'dark'));
      out.push(piece('GLOVE_BARS',[[-.036,.010],[-.036,.028],[-.036,.0]].map(([a,b],i)=>tile(on3(latch),[a,.0062-i*.0062-.0018,b,.0062-i*.0062+.0018],.0042,.0060,.0004)),'mint'));
    }
    return out;
  }
  function sewnSeam(t) { // the seam with a point to each side of it
    const row=edgeAt(t), mid=row.slice(2,5), h=.0045, D=unit(row.slice(5,8));
    const before=edgeAt(t-.05).slice(2,5), after=edgeAt(t+.05).slice(2,5), N=unit(cross(sub(after,before),D)), up=N[1]+N[2]<0?mul(N,-1):N;
    return { up, mid, left:add(mid,add(mul(D,h),mul(up,.0008))), right:add(mid,add(mul(D,-h),mul(up,.0008))) };
  }

  // ---- steering wheel: small, deep, with a flat lower edge --------------------------------------------------------
  // The steering node is in wheel space: middle of the rim at 0, z to the driver. Its donor matrix supplies the tilt.
  const RIM={ R:.163, flat:.130, bend:.042 };
  const rimLine=(()=>{ // middle line of the rim by length, from the right end of the flat piece anticlockwise
    const { R,flat:low,bend }=RIM, cx=Math.sqrt((R-bend)**2-(low-bend)**2), a0=Math.atan2(bend-low,cx), main=(Math.PI-2*a0)*R, turnIn=(a0+Math.PI/2)*bend;
    const total=main+2*turnIn+2*cx, at=s=>{
      s=(s%total+total)%total;
      const arc=(x,y,r,a)=>({ p:[x+r*Math.cos(a),y+r*Math.sin(a)], n:[Math.cos(a),Math.sin(a)] });
      if (s<main) return arc(0,0,R,a0+s/R);
      if (s<main+turnIn) return arc(-cx,bend-low,bend,Math.PI-a0+(s-main)/bend);
      if (s<main+turnIn+2*cx) return { p:[-cx+s-main-turnIn,-low], n:[0,-1] };
      return arc(cx,bend-low,bend,-Math.PI/2+(s-main-turnIn-2*cx)/bend);
    };
    return { at, total, main, turnIn, cx, top:main/2, ofAngle:deg=>(deg*Math.PI/180-a0)*R };
  })();
  const dish=r=>lerp(-.040,-.002,smooth(.040,.150,r)); // the hub lies 4 cm behind the rim
  function steering(detail) {
    const near=detail==='near', far=detail==='far', extra={ slot:'STEERINGWHEEL' }, out=[], seg=pick(detail,14,9,5), { ofAngle,total,main,turnIn }=rimLine;
    // Thicker where the thumbs lie, flatter towards the driver along the sides.
    const deg=s=>{ const { p }=rimLine.at(s); return Math.atan2(p[1],p[0])*180/Math.PI; };
    const fat=s=>{ const a=deg(s), up=a<-90?a+360:a; return .0138+.0026*Math.exp(-(((Math.abs(up-90)-59)/9)**2))+.0008*smooth(-20,-45,Math.min(up,180-up)); };
    const skin=(s,t,more=0)=>{ // a point on the leather: t runs round the section, 0 on the outer side
      const { p,n }=rimLine.at(s), r=fat(s)+more, e=k=>Math.sign(k)*Math.abs(k)**.9, u=r*1.02*e(Math.cos(t)), w=r*1.12*e(Math.sin(t));
      return [p[0]+n[0]*u,p[1]+n[1]*u,w];
    };
    const arc=(from,to,more=0,caps=false)=>{
      const cuts=[from]; // short steps in the narrow bends, long ones elsewhere
      for (let s=from;s<to-1e-6;) { const k=(s%total+total)%total, tight=k>main-.004&&k<main+turnIn||k>total-turnIn-.004; s=Math.min(to,s+pick(detail,tight?.0065:.0135,tight?.011:.024,.055)); cuts.push(s); }
      return loft(cuts.map(s=>range(seg,k=>skin(s,k*TAU/seg,more))),{caps:[caps,caps]});
    };
    const top=ofAngle(90), mark=.0065, grip=[[-26,44],[136,206]].map(g=>g.map(ofAngle));
    const smoothParts=[[grip[0][1],top-mark],[top+mark,grip[1][0]],[grip[1][1],grip[0][0]+total]];
    out.push(piece('WHEEL_RIM',smoothParts.map(g=>arc(...g)),'black',{...extra,crease:60}),piece('WHEEL_GRIPS',grip.map(g=>arc(...g,.0004)),'rubber',{...extra,crease:60}),
      piece('WHEEL_MARK',arc(top-mark,top+mark,.0005,true),'mint',{...extra,crease:60}));

    // Side spokes: one bent metal piece each, wide where the buttons sit.
    const spoke=[[.026,-.021,.021,.0062],[.045,-.0195,.0185,.0056],[.070,-.0195,.0170,.0050],[.095,-.0205,.0175,.0050],[.120,-.0225,.0195,.0056],[.138,-.0260,.0230,.0080],[.152,-.0290,.0260,.0100]];
    const arms=[0,180].map(a=>loft(spoke.map(([u,lo,hi,t])=>roundRect(hi-lo,t,t*.4,far?1:2).map(([v,w])=>[u,v+(lo+hi)/2,dish(u)+w])),{caps:[true,false]}).map(a?p=>[-p[0],p[1],p[2]]:p=>p));
    // Lower spoke: a plate with rows of bars cut through it.
    const reach=.119, from=.030, tall=reach-from, rows=[[-.0285,.0078,[[-.024,-.004],[.004,.024]]],[-.0110,.0078,[[-.019,.002],[.010,.019]]],[.0065,.0078,[[-.016,-.008],[0,.016]]],[.0240,.0066,[[-.011,.011]]]];
    const lower=bent(grate(.060,tall,far?[]:rows,.0048,{corner:.002,back:!far}),([x,y,w])=>{ const r=reach-(y+tall/2), k=smooth(.03,.12,r); return [x*lerp(.74,1.12,k),-r,dish(r)-.0024+w]; });
    if (far) lower.t.push(...bent(new Shape().quad([-.022,-.03,-.04],[.022,-.03,-.04],[.034,-.119,-.006],[-.034,-.119,-.006]),p=>p).t);
    out.push(piece('WHEEL_SPOKES',[...arms,lower],'lead',extra));

    // Hub: a round boss on a shaft that ends in the column, a ring with six screws and a square horn button with the mark of the car.
    const n=pick(detail,36,24,12), round=points=>lathe(points,n).map(([d,u,v])=>[u,v,d]);
    out.push(piece('WHEEL_HUB',round([[-.082,0],[-.082,.0105],[-.049,.0105],[-.048,.0350],[-.0455,.0380],[-.042,.0400],[-.0375,.0400],[-.0355,.0385],[-.0350,.0300]]),'black',extra));
    out.push(piece('HORN_RING',round([[-.0362,.0372],[-.0335,.0368],[-.0322,.0352],[-.0322,.0270],[-.0332,.0262]]),'lead',extra));
    const horn=(list,at)=>loft(list.map(([k,w])=>roundRect(.0400*k,.0400*k,.0105*k,far?1:near?4:2).map(([x,y])=>[x,y,w])),{caps:[false,true]}).map(at);
    out.push(piece('HORN_BUTTON',horn([[1,-.0335],[1,-.0270],[.96,-.0252],[.88,-.0246]],p=>p),'glossBlack',extra));
    const logo=[[-.0125,.0015],[-.0075,.0125],[-.0125,.0105],[-.0035,.0125],[-.0100,.0040]];
    out.push(piece('HORN_MARK',logo.map(([a,b],i)=>bar(a,.0088-i*.0050,b-a,.0031,-.0222)),'mint',{...extra,...glows}));
    if (far) return out;
    out.push(piece('HUB_FASTENERS',range(6,i=>{ const a=(i+.5)*TAU/6; return spun([[0,.0033],[.0022,.0031],[.0026,.0024],[.0010,.0017],[.0010,0]],near?10:6,move(.0317*Math.cos(a),.0317*Math.sin(a),-.0322)); }),'steel',extra));

    // Button boxes on the side spokes: two rows of square keys, one turning wheel each.
    const boxes=[], keys=[], lights=[], quiet=[], wheels=[], pinks=[];
    for (const s of [1,-1]) {
      const at=chain(turn('y',-20),move(.0985,-.0015,-.0165),s>0?p=>p:p=>[-p[0],p[1],p[2]]);
      boxes.push(loft([[1,0],[1,.0085],[.965,.0100]].map(([k,w])=>roundRect(.0520*k,.0365*k,.0065,near?3:1).map(([x,y])=>[x,y,w])),{caps:[false,true]}).map(at));
      [[-.0130,.0085],[.0020,.0085],[-.0130,-.0080],[.0020,-.0080]].forEach(([x,y],i)=>{
        keys.push(tile(on3(at),[x-.0062,y-.0062,x+.0062,y+.0062],.0095,.0132,.0010));
        (i===(s>0?1:2)?pinks:i===3?quiet:lights).push(tile(on3(at),[x-.0040,y-.0036,x+.0040,y-.0018],.0130,.0142,.0002));
      });
      const ring=(d,r)=>range(near?20:10,k=>{ const t=k*TAU/(near?20:10), q=r-(near&&k%2?.0006:0); return [.0165+d,q*Math.cos(t),.0085+q*Math.sin(t)]; });
      wheels.push(loft([ring(-.0036,.0068),ring(-.0030,.0074),ring(.0030,.0074),ring(.0036,.0068)]).map(at));
    }
    out.push(piece('WHEEL_KEY_BOXES',boxes,'black',extra),piece('WHEEL_KEYS',keys,'shell',extra),piece('WHEEL_KEY_LIGHTS',lights,'mint',{...extra,...glows}),
      piece('WHEEL_KEY_STOPS',pinks,'pink',{...extra,...glows}),piece('WHEEL_KEY_OFF',quiet,'trim',extra),piece('WHEEL_ROLLERS',wheels,'lead',{...extra,crease:30}));
    // Mint cross stitches along the inner edge of the rim, and the joints between smooth and rough leather.
    const threads=[], out_=(s,t)=>{ const { n }=rimLine.at(s); return unit([n[0]*Math.cos(t),n[1]*Math.cos(t),Math.sin(t)]); };
    const run=(a,b)=>{
      const m=Math.round((b-a)/(near?.0062:.0125));
      for (let i=0;i<m;i++) {
        const s=lerp(a,b,i/m), e=lerp(a,b,(i+.86)/m), lo=Math.PI-.62, hi=Math.PI-1.08;
        for (const [p,q] of near?[[lo,hi],[hi,lo]]:[[lo,hi]]) threads.push(bead([skin(s,p,.0007),skin(e,q,.0007)],[out_(s,p),out_(e,q)],.00062,2,false));
      }
    };
    run(ofAngle(13),top-.012); run(top+.012,ofAngle(167)); run(ofAngle(196),main+turnIn*.9); run(total-turnIn*.9,ofAngle(-16)+total);
    out.push(piece('RIM_SEAMS',threads,'mint',extra));
    const joints=grip.flat().map(s=>{ const g=range(seg,k=>k*TAU/seg); return bead(g.map(t=>skin(s,t)),g.map(t=>out_(s,t)),.0011,2); });
    out.push(piece('RIM_JOINTS',joints,'dark',extra));
    return out;
  }

  // ---- seats: a graphite shell with a rolled edge, cushions laid into it ---------------------------------------------
  // v runs from the front edge over the cushion and up the back, u across from -1 to 1. Every v has a point in the
  // middle of the seat (z, y), one on the edge of the shell (z, y) and half the width there.
  const SEAT_X=.36;
  const seatLine=spline([[0,-.150,.272,-.154,.284,.182],[.05,-.164,.312,-.166,.338,.193],[.10,-.136,.338,-.140,.378,.199],[.20,-.050,.345,-.058,.410,.204],
    [.30,.040,.339,.022,.428,.206],[.40,.130,.329,.090,.448,.206],[.48,.210,.321,.138,.476,.206],[.54,.258,.340,.170,.512,.206],[.60,.277,.398,.192,.562,.206],
    [.67,.290,.490,.212,.628,.207],[.74,.312,.600,.230,.704,.214],[.81,.334,.712,.240,.794,.226],[.86,.352,.802,.262,.868,.228],[.90,.366,.872,.326,.914,.204],
    [.93,.376,.922,.364,.944,.172],[.95,.384,.962,.362,.982,.158],[.975,.396,1.022,.344,1.034,.158],[.99,.408,1.076,.370,1.082,.146],[1,.420,1.112,.412,1.116,.112]]);
  const seatWide=spline([[0,0,0],[.3,.335,0],[.5,.56,.025],[.64,.705,.16],[.78,.845,.49],[.9,.945,.82],[1,1,1]]);
  const bare=(u,v)=>{ const [cz,cy,rz,ry,w]=seatLine(v), [X,F]=seatWide(Math.abs(u)); return [Math.sign(u)*X*w,cy+F*(ry-cy),cz+F*(rz-cz)]; };
  const seatUp=(u,v)=>{ const h=.004; return unit(cross(sub(bare(u,v+h),bare(u,v-h)),sub(bare(u+h,v),bare(u-h,v)))); };
  const seat=(u,v,lift=0)=>lift?add(bare(u,v),mul(seatUp(u,v),lift)):bare(u,v);
  const find=(f,to,a,b)=>{ for (let i=0;i<34;i++) { const m=(a+b)/2; if (f(m)<to) a=m; else b=m; } return (a+b)/2; };
  const seatV=y=>find(v=>seatLine(v)[1],y,.50,1), seatU=(x,v)=>Math.sign(x)*find(u=>seatWide(u)[0]*seatLine(v)[4],Math.abs(x),0,1);
  const RIBS=[[.075,.470,9],[.560,.800,8]], HEAD=[.921,.987];
  const headLift=(a,b)=>.0015+.019*Math.max(0,(1-Math.abs(a)**3.2)*(1-Math.abs(b)**2.6))**.45, headAt=(a,b)=>seat(a*.66,lerp(...HEAD,(b+1)/2),headLift(a,b)); // a, b from -1 to 1
  function seats(detail) {
    const near=detail==='near', far=detail==='far', out=[], both=list=>[-SEAT_X,SEAT_X].flatMap(x=>[list].flat(Infinity).map(s=>s instanceof Skin?shifted(s,x):s.map(move(x,0,0))));
    const shifted=(s,x)=>{ const m=Object.assign(Object.create(Skin.prototype),s); m.positions=s.positions.map((v,i)=>i%3?v:v+x); return m; };
    const vs=pick(detail,[0,.025,.05,.075,.10,.15,.20,.30,.40,.45,.48,.51,.54,.57,.60,.67,.74,.78,.81,.835,.86,.88,.90,.915,.93,.95,.965,.975,.985,.99,1],
      [0,.05,.10,.20,.30,.40,.48,.54,.60,.67,.74,.81,.86,.90,.93,.95,.975,.99,1],[0,.05,.12,.30,.48,.58,.74,.84,.90,.95,1]);
    const us=pick(detail,[-1,-.9,-.78,-.64,-.5,-.3,0,.3,.5,.64,.78,.9,1],[-1,-.84,-.64,-.4,0,.4,.64,.84,1],[-1,-.56,0,.56,1]), outline=[[-1,0],[1,0],[1,1],[-1,1]];
    // Two holes for the belts, between the back cushion and the headrest.
    const slots=far?[]:[1,-1].map(s=>rounded([[-.033,-.013,.009],[.033,-.013,.009],[.033,.013,.009],[-.033,.013,.009]],near?3:2).map(([x,y])=>{ const v=seatV(.815+y); return [seatU(s*.067+x,v),v]; }));
    const thick=(u,v)=>-(.010+.012*(1-u*u)*smooth(.02,.12,v)*smooth(1,.95,v));
    const outward=p=>p[1]<.33&&p[2]<.22?[0,-1,0]:[0,-.1,1];
    out.push(piece('SEAT_SHELLS',both([new Skin(outline,slots,us,vs,(u,v)=>seat(u,v),{out:p=>p[2]>.25?[0,.1,-1]:[0,1,0]}),
      new Skin(outline,slots,us,vs,(u,v)=>seat(u,v,thick(u,v)),{out:outward})]),'lead'));
    const edge=[...vs.map(v=>[1,v]),...us.slice(1,-1).reverse().map(u=>[u,1]),...vs.slice().reverse().map(v=>[-1,v]),...us.slice(1,-1).map(u=>[u,0])];
    out.push(piece('SEAT_EDGES',both(tube(edge.map(([u,v])=>seat(u,v,-.005)),.0078,{seg:near?6:far?4:5,closed:true})),'black',{crease:60}));
    // Horizontal ribs in plum: every rib is a low pillow with a sharp valley to the next one.
    const usRib=pick(detail,[-.52,-.49,-.42,-.25,0,.25,.42,.49,.52],[-.52,-.44,0,.44,.52],[-.5,0,.5]), step=pick(detail,[0,.12,.32,.5,.68,.88],[0,.25,.75],[0]);
    const ribs=RIBS.map(([a,b,count])=>sheet([...range(count,i=>step.map(k=>[lerp(a,b,(i+k)/count),k])).flat(),[b,0]].map(([v,k])=>usRib.map(u=>
      seat(u,v,far?.018:lerp(.0055,.0170,Math.sin(Math.PI*k)**.55)*smooth(.525,.46,Math.abs(u)+.004)+.001))),{out:a<.5?[0,1,-.2]:[0,.2,-1]}));
    // The pad of the headrest takes its normals from the form itself, so that no light breaks on it.
    const steps=pick(detail,[-1,-.98,-.92,-.80,-.58,-.30,0],[-1,-.93,-.7,0],[-1,-.7,0]), cuts=[...steps,...steps.slice(0,-1).reverse().map(v=>-v)];
    const head=far?sheet([-1,-.86,0,.86,1].map(b=>[-1,-.86,0,.86,1].map(a=>{ const e=Math.max(Math.abs(a),Math.abs(b)); return seat(a*.66,lerp(...HEAD,(b+1)/2),e>.99?.002:e>.8?.013:.020); })),{out:[0,.2,-1]})
      :new Skin([[-1,-1],[1,-1],[1,1],[-1,1]],[],cuts,cuts,(a,b)=>headAt(a,b),{out:[0,.2,-1]});
    out.push(piece('SEAT_RIBS',both([...ribs,head]),'plum',{crease:far?80:50}));
    out.push(piece('SEAT_BASES',both(block(.300,.060,.330,0,.224,.070,.004)),'black'));
    if (far) { // two flat straps, so that the seats do not look empty from outside
      const strip=(s,lo,hi,w,l)=>sheet(range(4,i=>{ const y=lerp(hi,lo,i/3), v=seatV(y), x=s*lerp(.026,.067,smooth(.40,.80,y)); return [-w,w].map(k=>seat(seatU(x+k,v),v,l)); }),{out:[0,.2,-1]});
      out.push(piece('SHOULDER_HARNESSES',both([1,-1].map(s=>strip(s,.44,.80,.0225,.024))),'belt'),piece('BELT_LABELS',both([1,-1].map(s=>strip(s,.55,.72,.0200,.030))),'mint'));
      return out;
    }

    // Side cushions with round ends: one along each thigh, one along each side of the back. Rings step up from their edge.
    const threads=[], pads=[1,-1].flatMap(s=>[[.070,.500,.0145,.40],[.545,.850,.0165,.37]].map(([a,b,tall,L])=>{
      const W=.080, o=rounded([[-W/2,-L/2,.030],[W/2,-L/2,.030],[W/2,L/2,.034],[-W/2,L/2,.034]],near?5:2);
      const line=o.flatMap((p,i)=>{ const q=o[(i+1)%o.length], n=Math.max(1,Math.round(Math.abs(q[1]-p[1])/(near?.036:.075))); return range(n,k=>S.mix(p,q,k/n)); });
      const at=([x,y],l)=>seat(s*lerp(.545,.935,x/W+.5),lerp(a,b,y/L+.5),l);
      const rings=pick(detail,[[0,0],[.0018,.50],[.0070,.80],[.019,.97]],[[0,0],[.004,.7],[.018,1]],[]).map(([d,k])=>inset(line,d).map(p=>at(p,.001+tall*k)));
      const spineOf=line.map(p=>at([0,Math.sign(p[1])*Math.min(Math.abs(p[1]),L/2-W/2)],.001+tall));
      if (near) { const seam=inset(line,.0125); threads.push(stitches([...seam,seam[0]].map(p=>at(p,.001+tall*.915)),[...seam,seam[0]].map(([x,y])=>seatUp(s*lerp(.545,.935,x/W+.5),lerp(a,b,y/L+.5))),{ long:.0070,gap:.0050 })); }
      return loft([...rings,spineOf],{caps:[false,false]}).facing(a<.5?[-s*.6,1,0]:[-s*.6,.1,-1]);
    }));
    out.push(piece('SEAT_PADS',both(pads),'gasket',{crease:60}));
    if (near) out.push(piece('SEAT_STITCHES',both(threads),'mint'));
    // Mint piping between ribs and side cushions and round the headrest.
    const cord=(places,r,lift,closed=false)=>tube(places.map(([u,v])=>seat(u,v,lift)),r,{seg:near?5:4,closed});
    const piping=[1,-1].flatMap(s=>RIBS.map(([a,b])=>cord(range(near?20:9,(i,n)=>[s*.533,lerp(a-.004,b+.006,i/(n-1))]),.0026,.0035)));
    const ring=rounded([[-.69,HEAD[0]-.004,.12],[.69,HEAD[0]-.004,.12],[.69,HEAD[1]+.002,.12],[-.69,HEAD[1]+.002,.12]],2);
    const loopOf=o=>o.flatMap((p,i)=>{ const q=o[(i+1)%o.length], n=Math.max(1,Math.ceil(Math.hypot((q[0]-p[0])*.16,(q[1]-p[1])*2.4)/(near?.022:.05))); return range(n,k=>[lerp(p[0],q[0],k/n),lerp(p[1],q[1],k/n)]); });
    piping.push(cord(loopOf([[-.69,HEAD[0]-.003],[.69,HEAD[0]-.003],[.69,HEAD[1]+.002],[-.69,HEAD[1]+.002]]),.0024,.0032,true));
    out.push(piece('SEAT_PIPING',both(piping),'mint',{crease:60}));
    // Belt holes: walls through the shell and a hard frame on both sides.
    const walls=[], frames=[];
    for (const o of slots) {
      const a=o.map(p=>seat(...p)), b=o.map(([u,v])=>seat(u,v,thick(u,v))), m=mul(a.reduce(add,[0,0,0]),1/a.length);
      walls.push(loft([a,b],{caps:[false,false]}).facing(p=>[m[0]-p[0],m[1]-p[1],0]));
      frames.push(tube(a,.0052,{seg:near?6:4,closed:true}),tube(b,.0052,{seg:near?6:4,closed:true}));
    }
    out.push(piece('HARNESS_SLOTS',both(walls),'dark'),piece('SLOT_FRAMES',both(frames),'black'));
    // Our name in thread on the headrest, the mark of the car on the back of the shell.
    const headTop=(x,y)=>{ const v=seatV(y), u=seatU(x,v), t=(v-HEAD[0])/(HEAD[1]-HEAD[0]); return seat(u,v,.0022+headLift(u/.66,2*t-1)); };
    out.push(piece('SEAT_NAME',both(words('STATIC',.022,.20).map(S.scale(1.02,1,1)).map(p=>headTop(p[0],1.000+p[1])).facing([0,.2,-1])),'mint'));
    const shellBack=(x,y,l)=>{ const v=seatV(y), u=seatU(x,v); return seat(u,v,thick(u,v)-l); };
    if (near) {
      const label=new Shape(), cols=6, lines=4, P=(i,j)=>shellBack(lerp(-.080,.080,i/cols),lerp(1.045,.966,j/lines),.0022), T=(i,j)=>inside(false,'seat',1-i/cols,j/lines); // read from behind
      for (let i=0;i<cols;i++) for (let j=0;j<lines;j++) label.quad(P(i,j+1),P(i+1,j+1),P(i+1,j),P(i,j),T(i,j+1),T(i+1,j+1),T(i+1,j),T(i,j));
      out.push(piece('SEAT_LABELS',both(label.facing([0,0,1])),'paint'));
      // Stiffening ribs on the back of the shell.
      const spine=[-.115,-.050,.050,.115].map(x=>tile((a,b,l)=>shellBack(a,b,l),[x-.007,.40,x+.007,.585],-.002,.0065,.0020).add());
      out.push(piece('SHELL_BARS',both(spine),'black'));
    }

    // ---- belts ----
    // A strap of 45 mm. One that lies on the seat needs no face underneath.
    const strap=(path,ups,lying=true,wide=.0225)=>{
      const many=Array.isArray(ups[0]), s=new Shape(), rows=path.map((p,i)=>{
        const D=unit(sub(path[Math.min(path.length-1,i+1)],path[Math.max(0,i-1)])), W=unit(cross(D,many?ups[i]:ups)), U=unit(cross(W,D));
        return [[-1,-1],[-1,1],[1,1],[1,-1]].map(([a,b])=>add(p,add(mul(W,-a*wide),mul(U,b*.0011))));
      });
      for (let i=0;i<path.length-1;i++) for (let k=0;k<(lying?3:4);k++) s.quad(rows[i][k],rows[i+1][k],rows[i+1][(k+1)%4],rows[i][(k+1)%4]);
      return s;
    };
    const belts=[], labels=[], buckles=[], tabs=[], tongues=[], LIFT=.0215, x0=.067, way=y=>lerp(.026,x0,smooth(.40,.80,y));
    const onSeat=(x,y,l=LIFT)=>{ const v=seatV(y), u=seatU(x,v); return seat(u,v,l); }, upOn=(x,y)=>{ const v=seatV(y); return seatUp(seatU(x,v),v); };
    for (const s of [1,-1]) {
      const ys=near?[.795,.775,.75,.71,.67,.63,.59,.55,.51,.47,.44]:[.795,.76,.68,.60,.52,.44];
      const path=[...ys.map(y=>onSeat(s*way(y),y)),[s*.024,.402,.218],[s*.022,.378,.190],[s*.018,.3705,.162]], ups=[...ys.map(y=>upOn(s*way(y),y)),[0,.75,-.66],[0,.95,-.3],[0,1,0]];
      const slotIn=(d,y)=>add(onSeat(s*x0,y,0),[0,0,d]);
      belts.push(strap([slotIn(.030,.815),slotIn(-.006,.812),...path],[[0,1,0],[0,.8,-.6],...ups]));
      // The printed pad is a flat sleeve round the strap.
      const from=.735, to=.535, count=near?9:4, rail=range(count+1,i=>{ const y=lerp(from,to,i/count); return [s*way(y),y]; });
      const sleeve=(l,h)=>rail.map(([x,y])=>[-h,h].map(k=>onSeat(x+k,y,l))), rows=sleeve(LIFT+.0050,.0270), low=sleeve(LIFT-.003,.0270), faceOf=new Shape();
      for (let i=0;i<count;i++) {
        const [a,b]=rows[i], [d,c]=rows[i+1], T=(j,k)=>inside(false,'belt',1-j/count,k);
        faceOf.quad(a,b,c,d,T(i,0),T(i,1),T(i+1,1),T(i+1,0)); // the name reads upwards
      }
      labels.push(faceOf.facing([0,.2,-1]));
      belts.push(loft([rows.map(r=>r[0]),low.map(r=>r[0])],{closed:false}).facing([-1,0,0]),loft([rows.map(r=>r[1]),low.map(r=>r[1])],{closed:false}).facing([1,0,0]));
      for (const i of [0,count]) belts.push(loft([rows[i],low[i]],{closed:false}).facing([0,i?-1:1,0]));
      // Adjuster: a frame with a crossbar, and a mint tab to pull it tight.
      const y=.470, x=s*way(y), P=onSeat(x,y,LIFT+.004), V=unit(sub(onSeat(x,y+.01,LIFT+.004),P)), at=frame(P,[1,0,0],V,unit(cross(V,[1,0,0])));
      buckles.push(tube(roundRect(.058,.034,.005,1).map(([a,b])=>at([a,b,0])),.0034,{seg:near?6:4,closed:true}),box(.054,.007,.004,{place:chain(move(0,.002,0),at)}));
      const top=onSeat(s*way(.452),.452,LIFT+.0022), along=unit(sub(top,[s*.024,.402,.2158])), tabAt=frame(top,[1,0,0],along,unit(cross(along,[1,0,0])));
      tabs.push(tile(on3(tabAt),[-.0115,-.044,.0115,.004],-.0005,.0012,.0004));
      if (near) labels.push(printed('beltTab',.0380,.0115,chain(turn('z',90),move(0,-.0200,.0032),tabAt)));
      // Lap belt over the side cushion, down to the floor.
      belts.push(strap(curve([[s*.020,.371,.150],[s*.070,.376,.170],[s*.120,.402,.186],[s*.168,.440,.176],[s*.207,.4635,.150],[s*.219,.430,.150],[s*.220,.33,.165],[s*.216,.235,.180]],near?3:1),
        range(near?22:8,i=>S.mix([s*.02,.95,-.3],[s*.98,.1,-.1],smooth(.45,.75,i/(near?21:7)))),false));
      tabs.push(block(.026,.0045,.016,s*.092,.3935,.1775,.001));
      tongues.push(block(.022,.004,.030,s*.034,.3735,.156,0));
      // Behind the seat both straps run to the crossbar of the cage.
      const b=shellBack(s*x0,.812,.004);
      belts.push(strap([[b[0],.8125,b[2]-.020],[b[0],.808,b[2]+.006],[s*.066,.786,.52],[s*.066,.7642,.6586]],[0,1,.12],false),
        strap(range(near?9:5,i=>{ const a=lerp(100,-150,i/(near?8:4))*Math.PI/180; return [s*.066,.745+.0195*Math.sin(a),.662-.0195*Math.cos(a)*-1]; }),
          range(near?9:5,i=>{ const a=lerp(100,-150,i/(near?8:4))*Math.PI/180; return [0,Math.sin(a),Math.cos(a)]; }),false));
    }
    // Between the legs one strap goes down through the cushion.
    belts.push(strap([[0,.3705,.128],[0,.3695,.098],[0,.3610,.082],[0,.348,.078]],[[0,1,0],[0,1,0],[0,.8,-.6],[0,.3,-1]]));
    out.push(piece('SHOULDER_HARNESSES',both(belts),'belt'),piece('BELT_LABELS',both(labels),'paint'),piece('BELT_ADJUSTERS',both(buckles),'steel'),piece('BELT_TABS',both(tabs),'mint'),
      piece('BELT_TONGUES',both(tongues),'steel'));
    // Round lock: a turning cross on a graphite disc.
    const lock=frame([0,.3700,.146],[-1,0,0],[0,.10,.995],[0,.995,-.10]), m=near?28:14;
    out.push(piece('BELT_BUCKLES',both(spun([[0,.0330],[.0085,.0325],[.0105,.0305],[.0105,0]],m,lock)),'black'),
      piece('BELT_LOCKS',both([spun([[.0100,.0245],[.0140,.0240],[.0150,.0225],[.0150,0]],m,lock),tile(on3(lock),[-.0060,-.0275,.0060,.0275],.0100,.0190,.0016),tile(on3(lock),[-.0275,-.0060,.0275,.0060],.0100,.0190,.0016)]),'lead'),
      piece('BELT_LOCK_MARKS',both([-.0032,0,.0032].map((y,i)=>tile(on3(lock),[-.0045,y-.0010,[.0015,.0045,-.0005][i],y+.0010],.0188,.0202,.0002))),'mint'));

    // Steel side brackets with bar slots, bolted to the shell, and the runners below.
    const brackets=[], bolts=[], rails=[];
    for (const s of [1,-1]) {
      const at=frame([s*.171,.232,.070],[0,0,-s],[0,1,0],[s,0,0]);
      brackets.push(grate(.330,.086,[[-.018,.0130,[[-.140,-.050],[-.030,.050],[.070,.140]]],[.010,.0130,[[-.140,-.085],[-.065,.040],[.060,.140]]]],.0040,{back:true,round:1}).map(at));
      for (const z of [-.135,.135]) bolts.push(...bolt(.0055,chain(move(z,.031,.004),at),near));
      rails.push(block(.030,.022,.400,s*.150,.178,.075,.002));
    }
    out.push(piece('SEAT_BRACKETS',both(brackets),'black'),piece('SEAT_BOLTS',both(bolts),'steel'),piece('SEAT_RAILS',both(rails),'steel'));
    return out;
  }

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

    // Shift lever: square leather boot with four mint seams, a short rod and a knob with sharp edges.
    const base=inset(ccw(BOOT),.003), turns=near?36:far?8:16, long=base.map((p,i)=>Math.hypot(p[0]-base[(i+1)%base.length][0],p[1]-base[(i+1)%base.length][1]));
    const total=long.reduce((a,b)=>a+b,0), foot=range(turns,i=>{ let d=i/turns*total, k=0; while (d>long[k]) d-=long[k++]; return S.mix(base[k],base[(k+1)%base.length],d/long[k]); });
    const neck=[0,.507,-.238], levels=pick(detail,[0,.10,.22,.36,.52,.68,.84,1],[0,.25,.5,.75,1],[0,1]);
    const bootAt=(i,h,more=0)=>{
      const [x,q]=foot[i], P=on(x,q,-.003)([0,0,0]), a=Math.atan2(P[2]-neck[2],P[0]), k=h**.62;
      const fold=1+(.050*Math.sin(h*TAU*2.4)+.025*Math.cos(4*a)*Math.sin(h*TAU*1.2))*Math.sin(Math.PI*Math.min(1,h*1.05));
      const r=lerp(Math.hypot(P[0],P[2]-neck[2]),.0135,k)*fold+more;
      return [r*Math.cos(a),lerp(P[1],neck[1],h**1.4*.62+h*.38)+.005*Math.sin(Math.PI*h),neck[2]+r*Math.sin(a)];
    };
    out.push(piece('SHIFT_BOOT',loft(levels.map(h=>range(turns,i=>bootAt(i,h))),{caps:[false,false]}),'black',{crease:70}));
    const knob=frame([0,.5885,-.2375],[1,0,0],[0,.12,.9928],[0,.9928,-.12]); // u across, v to the rear, w up
    const cube=(k,w)=>roundRect(.0430*k,.0440*k,.0070*k,far?1:2).map(([x,y])=>knob([x,y,w]));
    out.push(piece('GEAR_KNOB',loft([cube(.82,-.0235),cube(.95,-.0215),cube(1,-.0170),cube(1,.0165),cube(.965,.0200),cube(.90,.0212)]),'lead',{crease:30}));
    out.push(piece('GEAR_STEM',[tube([[0,.500,-.2385],[0,.566,-.2378]],.0062,{seg:near?12:6}),...(far?[]:[
      spun([[.500,.0150],[.5065,.0158],[.5100,.0158],[.5115,.0140],[.5115,.0062]].map(([y,r])=>[y-.51,r]),near?20:10,frame([0,.510,-.2385],[0,0,1],[1,0,0],[0,1,0])),
      spun([[0,.0062],[.0005,.0105],[.0120,.0105],[.0130,.0092],[.0130,.0062]],near?16:8,frame([0,.5300,-.2382],[0,0,1],[1,0,0],[0,1,0]))])],'steel'));
    if (!far) {
      // A mint line runs round the knob, the gate is printed on its top.
      out.push(piece('GEAR_LINE',loft([[-.0125,1.002],[-.0118,1.016],[-.0098,1.016],[-.0091,1.002]].map(([w,k])=>cube(k,w)),{caps:[false,false]}),'mint'),
        piece('GEAR_CAP',printed('pattern',.0310,.0325,chain(p=>[-p[0],-p[1],p[2]+.0232],knob)),'paint'));
      if (near) {
        const corners=range(4,k=>{ let best=0; foot.forEach(([x,q],i)=>{ const [sx,sq]=[[1,1],[-1,1],[-1,-1],[1,-1]][k], v=x*sx+(q-.383)*sq, b=foot[best][0]*sx+(foot[best][1]-.383)*sq; if (v>b) best=i; }); return best; });
        const middle=(i,h)=>[0,bootAt(i,h)[1]-.03,neck[2]];
        out.push(piece('BOOT_SEAMS',corners.map(i=>{ const p=range(20,k=>bootAt(i,.02+k/19*.93,.0006)); return stitches(p,p.map((q,k)=>unit(sub(q,middle(i,k/19)))),{long:.0050,gap:.0030,r:.0009}); }),'mint',{}));
        out.push(piece('BOOT_SCREWS',[[.0835,.470],[-.0835,.470],[.0835,.296],[-.0835,.296]].map(([x,q])=>bolt(.0030,on(x,q,.0002),true)),'steel'));
      }
    }

    // Upright hydraulic handbrake on the passenger's side: two cheeks with bar slots, a cylinder, a tall lever.
    const X=-.066, ground=.4475, cheek=[[-.088,0,.006],[.058,0,.006],[.058,.026,.008],[.020,.060,.010],[-.030,.060,.010],[-.088,.024,.010]].map(([z,y,r])=>[z,y,r]);
    const cheekAt=x=>frame([X+x,ground,0],[0,0,1],[0,1,0],[-1,0,0]), slotsOf=[[-.070,.0125,.026],[-.036,.0125,.030],[.004,.0125,.040],[-.022,.0290,.034]];
    const lever=curve([[X,.4850,-.012],[X+.0015,.560,-.006],[X+.0040,.640,.004],[X+.0060,.735,.018]],near?5:2);
    out.push(piece('HANDBRAKE',[tube(lever.slice(0,near?9:4),1,{caps:[true,true],section:roundRect(2,2,.3,1),flat:[.0052,.0105],up:[1,0,0]}),
      tube(lever.slice(near?8:3),.0098,{seg:near?10:5})],'lead',{crease:50}));
    const tip=lever.at(-1), way=unit(sub(tip,lever.at(-2))), grip=u=>add(tip,mul(way,u)), section=(u,r,n)=>{ const W=unit(cross([0,0,1],way)), V=cross(way,W), c=grip(u); return range(n,i=>add(c,add(mul(W,r*Math.cos(i*TAU/n)),mul(V,r*Math.sin(i*TAU/n))))); };
    const ridges=near?range(27,i=>[-.118+i*.0044,i%3===1?.0136:.0152]):[[-.118,.0148],[-.002,.0148]];
    out.push(piece('HANDBRAKE_GRIP',loft([[-.121,.0105],...ridges,[-.0005,.0105]].map(([u,r])=>section(u,r,pick(detail,14,8,5)))),'rubber',{crease:35}));
    if (far) out.push(piece('HANDBRAKE_BASE',block(.040,.055,.140,X,ground+.027,-.015,.004),'lead'));
    else {
      out.push(piece('HANDBRAKE_CAP',loft([[-.0005,.0128],[.0030,.0150],[.0110,.0150],[.0135,.0130]].map(([u,r])=>section(u,r,near?16:8))),'mint',{crease:35}));
      out.push(piece('HANDBRAKE_BASE',[-.0165,.0125].map(x=>pierced(rounded(cheek,near?3:2),near?slotsOf.map(([z,y,l])=>roundRect(l,.0072,.0030,1).map(([a,b])=>[z+l/2+a,y+b])):[],.0040,{back:true}).map(p=>cheekAt(x+.004)([p[0],p[1],p[2]]))),'lead'));
      const foot_=tile((a,b,l)=>[X-a,ground+l,b],[-.0300,-.0960,.0300,.0660],-.004,.0035,.0010);
      out.push(piece('HANDBRAKE_PLATE',foot_,'black'));
      const up=(x,z)=>frame([X+x,ground+.0035,z],[0,0,1],[1,0,0],[0,1,0]), side_=(y,z)=>frame([X+.0166,ground+y,z],[0,0,-1],[0,1,0],[1,0,0]);
      out.push(piece('HANDBRAKE_BOLTS',[...[[-.024,-.088],[.024,-.088],[-.024,.058],[.024,.058]].flatMap(([x,z])=>bolt(.0040,up(x,z),near)),...bolt(.0062,side_(.038,-.012),near),...bolt(.0040,side_(.034,.018),near)],'steel'));
      // Cylinder lying between the cheeks, its reservoir, the push rod and the braided hose.
      const lying=points=>lathe(points,near?18:10).map(([d,a,b])=>[X+a,ground+.034+b,d]);
      out.push(piece('HANDBRAKE_CYLINDER',[lying([[.006,.0070],[.007,.0108],[.046,.0108],[.047,.0125],[.056,.0125],[.057,.0108],[.080,.0108],[.082,.0088],[.090,.0088],[.0905,0]]),
        spun([[0,.0065],[.009,.0065]],near?12:7,frame([X,ground+.044,.066],[0,0,1],[1,0,0],[0,1,0]))],'steel'),
        piece('HANDBRAKE_TANK',spun([[.008,.0060],[.0085,.0138],[.040,.0145],[.0405,0]],near?18:9,frame([X,ground+.044,.066],[0,0,1],[1,0,0],[0,1,0])),'smoke'),
        piece('HANDBRAKE_LID',spun([[.0390,.0160],[.0480,.0160],[.0495,.0145],[.0495,0]],near?18:9,frame([X,ground+.044,.066],[0,0,1],[1,0,0],[0,1,0])),'black'),
        piece('HANDBRAKE_ROD',tube([[X,ground+.034,-.014],[X,ground+.034,.010]],.0036,{seg:near?8:5}),'mint'),
        piece('HANDBRAKE_HOSE',tube(curve([[X,ground+.034,.0880],[X,ground+.034,.106],[X-.010,ground+.026,.126],[X-.022,ground+.008,.134],[X-.026,ground-.012,.134]],near?5:2),.0044,{seg:near?8:5}),'polish'));
      if (near) out.push(piece('HANDBRAKE_LABEL',printed('brake',.0430,.0180,chain(move(-.018,0,.0020),frame([X+.0166,ground+.0125,.012],[0,0,1],[0,1,0],[1,0,0]))),'paint'));
    }

    // Beside it a satin plate: brake balance, a guarded main switch and rows of bars.
    if (!far) {
      const tray=rounded([[.100,.250,.010],[-.100,.250,.010],[-.103,.074,.006],[.103,.074,.006]],3), trayTop=inset(ccw(tray),.002);
      out.push(piece('CONSOLE_TRAY',[new Skin(trayTop,[],.05,.05,lifted(.0022)),
        loft([lineOn(ccw(tray),-.005),lineOn(ccw(tray),.0005),lineOn(trayTop,.0022)],{caps:[false,false]})],'black'));
      const bias=reader(.050,.108,.0022), n=near?28:14, ring=(d,r)=>range(n*(near?2:1),i=>{ const t=i*TAU/(n*(near?2:1)), q=r-(near&&i%2?.0007:0); return [q*Math.cos(t),q*Math.sin(t),d]; });
      out.push(piece('BALANCE_KNOB',[loft([ring(.0005,.0205),ring(.0030,.0212),ring(.0130,.0204),ring(.0150,.0188),ring(.0140,.0140)],{caps:[false,true]}).map(bias)],'lead',{crease:30}),
        piece('BALANCE_SCALE',range(11,i=>tile(on3(chain(turn('z',-75+15*i),bias)),[-.0010,.0245,.0010,.0275+(i%5?0:.0030)],-.001,.0016,.0003)),'mint'),
        piece('BALANCE_MARK',tile(on3(chain(turn('z',-20),bias)),[-.0011,.0060,.0011,.0170],.0120,.0162,.0003),'mint'));
      const main=reader(.050,.2060,.0022);
      out.push(piece('MAIN_SWITCH_BED',tile(on3(main),[-.0230,-.0230,.0230,.0230],-.003,.0030,.0012),'lead'),
        piece('MAIN_SWITCH',[spun([[.003,.0075],[.0075,.0075],[.0085,.0062],[.0085,0]],near?14:7,main),tube([[0,0,.008],[0,.006,.0190],[0,.0095,.0255]].map(main),u=>.0026+.0016*u,{seg:near?8:5})],'polish'));
      const guard=[-1,1].map(s=>pierced(rounded([[-.0200,.0030],[.0180,.0030],[.0180,.0140,],[.0040,.0260],[-.0140,.0260]].map(p=>[p[0],p[1],p[1]>.01?.004:0]),2),[],.0024,{cut:.0004,back:true}).map(([a,b,c])=>main([s*.0135-.0012+c,a,b])));
      out.push(piece('MAIN_SWITCH_GUARD',[...guard,box(.0290,.0024,.0200,{place:chain(turn('x',0),move(0,-.0130,.0160),main)})],'pink'));
      out.push(piece('CONSOLE_BARS',[[.018,.082],[.030,.090],[.012,.058],[.024,.074]].map(([a,b],i)=>tile(on3(on(0,.160,.0022)),[a,-.0140+i*.0092,b,-.0082+i*.0092],-.001,.0024,.0006)),'gasket'));
      if (near) out.push(piece('CONSOLE_WORDS',[word('MAIN',.0046,0,-.0175,chain(move(0,0,.0050),main)),word('F',.0052,-.0310,.010,chain(move(0,0,.0024),bias)),word('R',.0052,.0310,.010,chain(move(0,0,.0024),bias))],'white',glows));
      out.push(piece('CONSOLE_STRIP',new Skin([[.103,.069],[-.103,.069],[-.103,.004],[.103,.004]],[],TILE[0],TILE[1],lifted(0),{uv:weave}),'paint'));
    }
    // Armrest: a graphite box with a ribbed plum cushion.
    const REST=[.180,.488], shape=k=>[[-1,-.052],[-1,-.024],[-.94,-.007],[-.74,.002],[0,.006],[.74,.002],[.94,-.007],[1,-.024],[1,-.052]].map(([x,y])=>[x*.079*k,y]);
    const ribsOf=near?6:4, sections=far?[[REST[0],.96,-.004],[REST[1],.96,-.004]]:[[REST[0]-.004,.90,-.022],...range(ribsOf*(near?6:3)+1,i=>{ const t=i/(ribsOf*(near?6:3)), k=(t*ribsOf)%1; return [lerp(...REST,t),i&&t<1?1:.965,.0065*Math.sin(Math.PI*k)**.55-(i&&t<1?0:.004)]; }),[REST[1]+.004,.90,-.022]];
    out.push(piece('ARMREST_PAD',loft(sections.map(([z,k,l])=>shape(k).map(([x,y])=>[x,.529+y+(y>-.01?l:0),z]))),'plum',{crease:50}));
    if (!far) {
      out.push(piece('ARMREST_BOX',block(.150,.110,.300,0,.430,.334,.006,near?2:1),'gasket'));
      out.push(piece('ARMREST_PIPING',tube(rounded([[-.0795,.178],[.0795,.178],[.0795,.490],[-.0795,.490]].map(p=>[...p,.012]),near?3:1).map(([x,z])=>[x,.4785,z]),.0022,{seg:near?6:4,closed:true}),'mint'));
      out.push(piece('ARMREST_LATCH',tile((a,b,l)=>[a,b,.184-l],[-.020,.445,.020,.462],-.002,.006,.0014),'black'));
    }
    return out;
  }

  // ---- doors -----------------------------------------------------------------------------------------------------
  const armLine=spline([[-.62,.678],[-.3,.618],[0,.567],[.14,.542],[.3,.517],[.5,.492],[.68,.476]]);
  // Upper edge below the window: out to the rubber strip, rising to the rear.
  const sill=spline([[-.62,.712,.822],[-.55,.720,.834],[-.4,.722,.846],[-.2,.722,.860],[0,.7215,.873],[.2,.7215,.887],[.4,.7215,.900],[.55,.721,.910],[.68,.720,.918]]);
  const cardDrop=spline([[.165,.026],[.35,.033],[.5,.037],[.62,.039],[.70,.036],[.75,.029],[.775,.020],[.79,.009],[.797,0]]);
  // Inner face of the driver's door at (z, height above the armrest line). lift goes into the cabin.
  const card=(z,h,lift=0)=>{
    const y=armLine(z)[0]+h, near=lerp(.30,1,smooth(-.60,-.46,z));
    const ledge=.036*smooth(.013,.001,h)*smooth(-.085,-.006,h)*smooth(-.49,-.36,z)*lerp(1,.55,smooth(.15,.66,z));
    const [x,top]=sill(z);
    return [x-.013-cardDrop(y+.797-top)[0]*near-ledge-lift,y,z];
  };
  const cardUp=(z,h)=>{ const e=.003, n=unit(cross(sub(card(z,h+e),card(z,h-e)),sub(card(z+e,h),card(z-e,h)))); return n[0]>0?mul(n,-1):n; };
  const onCard=(z,h,lift=0)=>add(card(z,h),mul(cardUp(z,h),lift));
  function doors(detail) {
    const near=detail==='near', far=detail==='far', out=[], inward=[-1,.25,0];
    const zs=pick(detail,[-.60,-.565,-.53,-.50,-.47,-.44,-.40,-.34,-.28,-.21,-.14,-.07,0,.05,.10,.14,.20,.28,.36,.44,.52,.60,.68],range(17,i=>-.60+i*.08),
      range(9,i=>-.60+i*.16)), H=.014, tall=z=>sill(z)[1]-armLine(z)[0];
    const upper=sheet(zs.map(z=>[H,...pick(detail,[.17,.34,.50,.64,.76,.86,.94,1],[.3,.55,.75,.9,1],[.6,1]).map(k=>k*tall(z))].map(h=>card(z,h))),{out:inward});
    const hs=pick(detail,[H,.011,.008,.005,.001,-.006,-.016,-.030,-.048,-.068,-.088],[H,.008,.002,-.010,-.032,-.058,-.088],[H,.002,-.03,-.088]);
    const low=sheet(zs.map(z=>[...hs.map(h=>card(z,h)),...(near?[.35,.7,1]:[1]).map(k=>card(z,lerp(-.088,.165-armLine(z)[0],k)))]),{out:[-1,0,0]});
    const flatOn=(z,h,lift)=>{ const e=.003, P=onCard(z,h,lift), U=unit(sub(card(z+e,h),card(z-e,h))), V0=unit(sub(card(z,h+e),card(z,h-e))),
      N=unit(cross(V0,U)), W=N[0]>0?mul(N,-1):N; return frame(P,U,unit(cross(W,U)),W); };
    // Square plate in front with the release. Behind its opening the card is cut, so the cup is really deep.
    const plateAt=flatOn(-.390,.072,.0035), cup=roundRect(.092,.050,.010,near?4:2).map(([a,b])=>[a-.010,b+.004]);
    const outlineP=rounded([[-.078,-.046,.012],[.078,-.046,.012],[.070,.050,.012],[-.062,.050,.012]],near?4:2);
    out.push(piece('DOOR_CARDS',pair([far?upper:holed(upper,plateAt,inset(ccw(cup),-.0012),.03),low]),'gasket',{crease:75}));
    // Padded roll below the window.
    out.push(piece('DOOR_CAPS',pair(tube(range(pick(detail,16,10,5),(i,n)=>{ const z=lerp(-.69,.66,i/(n-1)); const [x,y]=sill(z); return [x-.019,y-.003,z]; }),.0095,
      {seg:near?8:6,caps:[true,true]})),'black'));

    // Between the roll and the rubber of the window the top of the door is closed.
    out.push(piece('DOOR_LEDGES',pair(sheet(range(pick(detail,12,6,3),(i,n)=>{ const z=lerp(-.505,.655,i/(n-1)), t=(z+.527)/1.13; return [[.7070,sill(z)[1]+.0030,z],[lerp(.7572,.7507,t),.832+.0572*(z+.527),z]]; }),{ out:[0,1,0] })),'gasket'));

    // Plum cushion above the armrest: rows of padded bars, every row a little longer than the one above.
    const ROWS=[[.0330,.0560,-.262,.475],[.0580,.0810,-.232,.430],[.0830,.1060,-.202,.360],[.1080,.1300,-.172,.265]];
    const pillow=([h0,h1,z0,z1])=>{
      const half=pick(detail,[0,.006,.018,.04,.09,.2,.35],[0,.02,.06,.25],[0]), ts=[...half,.5,...half.slice().reverse().map(t=>1-t)], m=near?6:far?2:4;
      return sheet(ts.map(t=>{ const end=smooth(-.012,.035,Math.min(t,1-t))**.5; return range(m+1,j=>{ const k=j/m, e=(1-Math.abs(2*k-1)**2.6)**.5; return onCard(lerp(z0,z1,t)+(k-.5)*-.020,lerp(h0,h1,k),far?.006:-.0008+.0112*end*e); }); }),{out:inward});
    };
    out.push(piece('DOOR_INSERTS',pair(ROWS.map(pillow)),'plum',{crease:60}));
    if (far) return out;
    // The upper half of the card is covered with the cloth of the roof, with a cord round its edge.
    const topOf=z=>tall(z)*.80, footOf=z=>lerp(.0195,.0285,smooth(-.330,-.275,z)), T0=topOf(-.492), m=near?18:6, foot=range(m,i=>{ const z=lerp(-.478,.600,i/(m-1)); return [z,footOf(z)]; }), top=range(m,i=>{ const z=lerp(.590,-.474,i/(m-1)); return [z,topOf(z)]; });
    const front=[[-.487,T0-.005],[-.492,T0-.017],[-.492,.032],[-.488,.0225]], rearEnd=[[.605,.034],[.605,topOf(.6)-.012]], clothEdge=ccw([...foot,...rearEnd,...top,...front]);
    const under_=inset(ccw(outlineP),.006).map(p=>{ const q=plateAt([...p,0]); return [q[2],q[1]-armLine(q[2])[0]]; }), hem=[...foot.slice(0,near?4:2).reverse(),...front.slice().reverse(),...top.slice().reverse()]; // the cord ends where the mint piping begins
    out.push(piece('DOOR_CLOTH',pair(new Skin(clothEdge,[under_],near?TILE[0]:.14,near?TILE[1]/2:.05,(z,h)=>onCard(z,h,.0022),{ out:inward,...(near?{ uv:linen }:{}) })),near?'paint':'heather'),
      piece('DOOR_CLOTH_CORD',pair(bead(hem.map(p=>onCard(...p,.0012)),hem.map(p=>cardUp(...p)),.0022,near?3:2,false)),'heather'));
    const line=(z0,z1,h,n=near?26:9)=>range(n,i=>{ const z=lerp(z0,z1,i/(n-1)); return [z,typeof h==='function'?h(z):h]; });
    const cord=(l,r,lift,steps=near?3:2)=>bead(l.map(p=>onCard(...p,lift)),l.map(p=>cardUp(...p)),r,steps,false);
    out.push(piece('DOOR_PIPING',pair(cord(line(-.262,.480,.0285),.0021,0)),'mint'));
    // Light strip under the cushion: short bars that break up towards the rear.
    const strip=[], dark=[], roll_=dice(9);
    for (let z=-.250;z<.46;) { const t=(z+.25)/.71, l=Math.min(.012+.050*roll_()*(1.1-t),.47-z); (roll_()<.80-.25*t?strip:dark).push(tile(onCard,[z,.0195,z+l,.0232],-.001,.0024,.0005)); z+=l+.006+.022*roll_()*t; }
    out.push(piece('DOOR_LIGHTS',pair(strip),'mint',glows),piece('DOOR_LIGHTS_OFF',pair(dark),'trim'));

    // The release: a cup, a flat pull bar and the lock key.
    out.push(piece('RELEASE_PLATES',pair([pierced(outlineP,[cup],.0030,{cut:.0010}).map(plateAt),loft([outlineP.map(p=>[...p,0]),outlineP.map(([a,b])=>[a*1.03,b*1.03,-.014])],{caps:[false,false]}).map(plateAt)]),'black'),
      piece('RELEASE_CUPS',pair([loft([cup.map(p=>[...p,.0004]),inset(ccw(cup),.003).map(p=>[...p,-.0085])],{caps:[false,false]}).flip().map(plateAt),flat(inset(ccw(cup),.003),-.0085).map(plateAt)]),'lead'));
    const lever=loft([[-.040,.0070,.0030],[-.036,.0095,.0044],[.026,.0095,.0044],[.030,.0070,.0030]].map(([u,h,d])=>roundRect(2*h,2*d,d*.7,1).map(([a,b])=>[u-.004,a+.006,b+.0042])));
    out.push(piece('DOOR_HANDLES',pair([lever.map(plateAt),box(.010,.016,.012,{place:chain(move(-.040,.006,-.002),plateAt)})]),'steel',{crease:40}));
    out.push(piece('HANDLE_MARKS',pair(tile(on3(plateAt),[.004,.0025,.0165,.0045],.0080,.0096,.0003)),'mint'));
    out.push(piece('DOOR_LOCKS',pair(tile(on3(plateAt),[.048,-.012,.066,.018],.0020,.0068,.0010)),'lead'));

    // Two window keys in a flat box on the armrest.
    const keysAt=(()=>{ const z=-.300, P=add(card(z,.0065),[.004,.004,0]), U=unit(sub(card(z+.01,.0065),card(z-.01,.0065))), W=unit(sub([0,1,0],mul(U,U[1]))); return frame(P,U,cross(W,U),W); })();
    out.push(piece('WINDOW_BOXES',pair(tile(on3(keysAt),[-.042,-.0140,.042,.0140],-.012,.0060,.0016)),'black'),
      piece('WINDOW_KEYS',pair([-.020,.020].map(x=>tile(on3(keysAt),[x-.0145,-.0095,x+.0145,.0095],.0050,.0100,.0014))),'lead'),
      piece('WINDOW_MARKS',pair([-.020,.020].map(x=>tile(on3(keysAt),[x-.0060,-.0012,x+.0060,.0012],.0095,.0112,.0003))),'mint',glows));

    // Speaker behind a grille of bars, low at the front.
    const speaker=flatOn(-.405,.355-armLine(-.405)[0],0), n=near?28:14, bars=[], marks=[], R=.0715, rollCone=dice(33);
    for (let i=0;i<(near?9:6);i++) { // rows of bars, broken like the mark of the car
      const count=near?9:6, y=lerp(-R,R,(i+.5)/count), half=Math.sqrt(Math.max(0,R*R-y*y))-.001;
      for (let a=-half;a<half-.004;) { const l=near?Math.min(.018+.060*rollCone(),half-a):2*half, b=half-a-l<.012?half:a+l; (near&&rollCone()>.80&&b-a<.05?marks:bars).push(tile(on3(speaker),[a,y-R/count*.50,b,y+R/count*.50],.0030,.0070,.0010)); a=b+.0045; }
    }
    out.push(piece('DOOR_SPEAKERS',pair(spun([[.0012,.0715],[.0010,.060],[.0016,.030],[.0024,.026],[.0030,.012],[.0032,0]],n,speaker)),'dark'),
      piece('SPEAKER_BARS',pair(bars),'black'),
      piece('SPEAKER_BEZELS',pair(spun([[-.002,.0835],[.0055,.0828],[.0085,.0800],[.0088,.0740],[.0070,.0722],[.0012,.0716]],n,speaker)),'lead'));
    if (near) {
      out.push(piece('SPEAKER_MARKS',pair(marks),'mint'));
      // Pull strap above the cushion: a woven band in two steel plates with a screw each.
      const strapRun=range(15,i=>{ const t=i/14, z=lerp(-.292,-.112,t), b=.0056+.0260*Math.sin(Math.PI*clamp((t-.06)/.88,0,1))**.8; return { z,b }; });
      const across_=k=>strapRun.map(({ z,b })=>onCard(z,.1590+k,b)), ups_=strapRun.map(({ z })=>cardUp(z,.1590));
      out.push(piece('PULL_STRAPS',pair(sheet(strapRun.map((_,i)=>[-.0140,-.0070,0,.0070,.0140].map(k=>across_(k)[i])),{ out:inward,thick:.0024 })),'ash',{ crease:60 }),
        piece('STRAP_STITCHES',pair([-.0110,.0110].flatMap(k=>stitches(across_(k),ups_,{ long:.0062,gap:.0040 }))),'mint'));
      const strapEnds=[-.2930,-.1110].map(z=>flatOn(z,.1590,.0064));
      out.push(piece('STRAP_PLATES',pair(strapEnds.map(at=>tile(on3(at),[-.0095,-.0175,.0095,.0175],-.0075,.0030,.0010))),'steel'),piece('STRAP_SCREWS',pair(strapEnds.map(at=>bolt(.0036,chain(move(0,0,.0030),at),true))),'polish'));
      // Net for small things between speaker and pocket. Its upper edge is a mint cord that stands off the door.
      const netAt=flatOn(-.180,.352-armLine(-.180)[0],0), NW=.205, NH=.098, netLift=(a,b)=>.0045+.021*Math.max(0,1-(2*a/NW)**2)*smooth(-1,.9,2*b/NH), knot=(a,b)=>netAt([a,b,netLift(a,b)]), cords=[];
      for (const s of [1,-1]) for (let c=-(NW+NH)/2+.011;c<(NW+NH)/2;c+=.0205) { // lines a = c + s b, cut at the edges
        const lo=Math.max(-NH/2,s>0?-NW/2-c:c-NW/2), hi=Math.min(NH/2,s>0?NW/2-c:c+NW/2); if (hi-lo<.006) continue;
        cords.push(tube(range(5,i=>{ const b=lerp(lo,hi,i/4); return knot(c+s*b,b); }),.00115,{ seg:3,caps:[false,false] }));
      }
      const rimOf=(a0,b0,a1,b1,n)=>range(n,i=>knot(lerp(a0,a1,i/(n-1)),lerp(b0,b1,i/(n-1))));
      out.push(piece('NET_CORDS',pair(cords),'ash',{ crease:80 }),piece('NET_EDGES',pair(tube([...rimOf(-NW/2,NH/2,-NW/2,-NH/2,4),...rimOf(-NW/2,-NH/2,NW/2,-NH/2,5).slice(1),...rimOf(NW/2,-NH/2,NW/2,NH/2,4).slice(1)],.0020,{ seg:5 })),'black'),
        piece('NET_TOPS',pair(tube(rimOf(-NW/2,NH/2,NW/2,NH/2,11),.0030,{ seg:6 })),'mint'),
        piece('NET_BOLTS',pair([[-1,-1],[1,-1],[1,1],[-1,1]].flatMap(([a,b])=>bolt(.0032,chain(move(a*NW/2,b*NH/2,.0022),netAt),true))),'polish'));
      out.push(piece('SPEAKER_BOLTS',pair(range(4,i=>{ const a=(i+.5)*TAU/4; return bolt(.0022,chain(move(.0770*Math.cos(a),.0770*Math.sin(a),.0086),speaker),true); })),'steel'));
      // Seams with mint thread: along the armrest and under the roll at the window.
      const arm=line(-.50,.62,-.0245,34), cap=line(-.48,.62,z=>tall(z)*.875,34), made=l=>({ points:l.map(p=>onCard(...p,0)), ups:l.map(p=>cardUp(...p)) });
      const seams=[arm,cap].map(made);
      out.push(piece('DOOR_SEAMS',pair(seams.map(l=>bead(l.points,l.ups,.0011,2,false))),'dark'),
        piece('DOOR_STITCHES',pair([arm.map(([z,h])=>[z,h-.0048]),cap.map(([z,h])=>[z,h-.0048])].map(made).flatMap(l=>stitches(l.points,l.ups))),'mint'));
      // Pocket below the armrest: a plate with bar slots, bolted at its corners.
      const pocket=flatOn(.150,.335-armLine(.150)[0],.0016), W=.400, T=.120;
      out.push(piece('DOOR_POCKETS',pair(grate(W,T,slotRows(W,T,{rows:4,high:.0105,seed:17,edge:.018,long:[.030,.105],gap:.012}),.0050,{corner:.012,cut:.0008,round:1}).map(pocket)),'black'),
        piece('POCKET_BACKS',pair(bar(-W/2,-T/2,W,T,.0006).map(pocket)),'dark'),
        piece('POCKET_BOLTS',pair([[-1,-1],[1,-1],[1,1],[-1,1]].flatMap(([a,b])=>bolt(.0030,chain(move(a*(W/2-.012),b*(T/2-.011),.0050),pocket),true))),'steel'));
    }
    return out;
  }

  // ---- floor, pedals, cage, rear ----------------------------------------------------------------------------------
  const facingDriver = (x,y,z,tilt) => chain(mirror,turn('x',tilt),move(x,y,z)); // a plate the driver looks at: x to his right, y up, z to him
  function room(detail) {
    return [floor,pedals,cage,header,pillars,mirrorInside,rear,rack].flatMap(make=>make(detail));
  }

  function floor(detail) {
    const near=detail==='near', far=detail==='far', out=[];
    // The carpet is the cloth of the roof: at the feet it gets even less light, and plain black showed nothing there. b: way along the floor.
    const run_=[[.775,-.713],[.50,-.715],[.36,-.70],[.24,-.62],[.180,-.52],[.165,-.46],[.165,.60],[.185,.632],[.36,.650],[.388,.665],[.396,.70]], ways=[0];
    for (let i=1;i<run_.length;i++) ways.push(ways[i-1]+Math.hypot(run_[i][0]-run_[i-1][0],run_[i][1]-run_[i-1][1]));
    const floorAt=(x,b)=>{ let i=1; while (i<ways.length-1&&ways[i]<b) i++; const t=(b-ways[i-1])/(ways[i]-ways[i-1]); return [x,lerp(run_[i-1][0],run_[i][0],t),lerp(run_[i-1][1],run_[i][1],t)]; };
    const tiles=(from,to,step)=>{ const l=[]; for (let k=Math.ceil(from/step)*step;k<to-1e-6;k+=step) if (k>from+1e-6) l.push(k); return l; }, long=ways.at(-1), step=near?TILE[1]:TILE[1]*2, thread=near?linen:(a,b,mid)=>linen(a/2,b/2,[mid[0]/2,mid[1]/2]), look=far?{ uv:()=>inside(false,'heather',.5,.5) }:{ uv:thread };
    const bends=[...tiles(0,long,step),...ways.slice(1,-1)].sort((a,b)=>a-b).filter((v,i,l)=>!i||v-l[i-1]>1e-4);
    out.push(piece('FLOOR',new Skin([[-.70,0],[.70,0],[.70,long],[-.70,long]],[],far?.35:tiles(-.70,.70,step),far?ways.slice(1,-1):bends,floorAt,{ out:[0,1,1],...look }),'paint'));
    const wallX=spline([[.165,.690],[.40,.700],[.60,.704],[.803,.706]]);
    out.push(piece('KICK_PANELS',pair(new Skin([[-.725,.165],[-.570,.165],[-.570,.803],[-.725,.803]],[],far?.35:tiles(-.725,-.570,step),far?.32:tiles(.165,.803,step),(z,y)=>[wallX(y)[0],y,z],{ out:[-1,0,0],...look })),'paint'));
    if (far) return out;
    // Plates with bar-shaped slots on both sides, bent up along the front wall.
    const plateOn=(X,W,run,{ rows,seed })=>{
      const way=[0]; for (let i=1;i<run.length;i++) way.push(way[i-1]+Math.hypot(run[i][0]-run[i-1][0],run[i][1]-run[i-1][1]));
      const L=way.at(-1), slope=run.map((_,i)=>{ const a=run[Math.max(0,i-1)], b=run[Math.min(run.length-1,i+1)]; return unit([0,-(b[1]-a[1]),b[0]-a[0]]); });
      const at=([x,y,w])=>{ const d=y+L/2; let i=1; while (i<way.length-1&&way[i]<d) i++;
        const t=(d-way[i-1])/(way[i]-way[i-1]), N=unit(S.mix(slope[i-1],slope[i],t)); return add([X-x,lerp(run[i-1][0],run[i][0],t),lerp(run[i-1][1],run[i][1],t)],mul(N,w)); };
      const screws=[-1,1].flatMap(s=>[-1,-.02,.96].map(k=>{ const p=[s*(W/2-.012),k*(L/2-.012),.0045], o=at(p), h=.004; // set flat on the plate
        return bolt(.0036,frame(o,[-1,0,0],unit(sub(at([p[0],p[1]+h,p[2]]),o)),unit(sub(at([p[0],p[1],p[2]+h]),o))),near); }));
      const folds=way.slice(1,-1).filter((_,i)=>dot(unit([0,run[i+1][0]-run[i][0],run[i+1][1]-run[i][1]]),unit([0,run[i+2][0]-run[i+1][0],run[i+2][1]-run[i+1][1]]))<.99998).map(d=>d-L/2);
      return [bent(sliced(grate(W,L,slotRows(W,L,{ rows,high:.0205,seed,edge:.023,long:[.045,.155],gap:.018 }),.0045,{ corner:.014,cut:.0009,round:1 }),folds),at),screws];
    };
    const left=plateOn(.340,.370,curve([[.1695,.090],[.1695,-.18],[.1695,-.42],[.1790,-.500],[.2290,-.590]],near?3:2),{ rows:near?12:8,seed:21 });
    const right=plateOn(-.410,.400,curve([[.1695,.090],[.1695,-.18],[.1695,-.42],[.1790,-.500],[.2430,-.610],[.3500,-.690]],near?3:2),{ rows:near?14:9,seed:8 });
    out.push(piece('FLOOR_PLATES',[left[0],right[0]],'alu'),piece('FLOOR_PLATE_BOLTS',[left[1],right[1]],'steel'));
    // Foot board behind the pedals, in bare metal like them.
    const toe=plateOn(.331,.298,[[.2370,-.6040],[.4080,-.6950]],{ rows:near?5:4,seed:5 });
    out.push(piece('FOOT_BOARD',toe[0],'alu'),piece('FOOT_BOARD_BOLTS',toe[1],'polish'));
    // Fire extinguisher across the passenger's footwell, in two cradles with mint straps.
    const axisY=.2275, axisZ=-.222, tankR=.044, lying=([d,u,v])=>[-.300-d,axisY+u,axisZ+v], turnN=near?26:12;
    out.push(piece('TANK',lathe([[0,0],[0,.016],[.006,.026],[.020,.038],[.036,tankR],[.225,tankR],[.238,.041],[.247,.032],[.250,0]],turnN).map(lying),'ash',{ crease:50 }),
      piece('TANK_STRAPS',[.050,.200].map(d=>lathe([[d-.0085,.040],[d-.0085,tankR+.0016],[d+.0085,tankR+.0016],[d+.0085,.040]],turnN).map(lying)),'mint',{ crease:50 }),
      piece('TANK_CRADLES',[.050,.200].map(d=>box(.026,.026,.062,{ bevel:.003,place:move(-.300-d,.186,axisZ) })),'black'));
    if (!near) return out;
    const label=new Shape(), LW=.074, LH=.066, L=(i,j)=>{ const a=(i/2-.5)*LW, f=.55-(.5-j/6)*LH/tankR; return [-.425-a,axisY+(tankR+.0007)*Math.cos(f),axisZ+(tankR+.0007)*Math.sin(f)]; }, T=(i,j)=>inside(false,'tank',i/2,j/6);
    for (let i=0;i<2;i++) for (let j=0;j<6;j++) label.quad(L(i,j+1),L(i+1,j+1),L(i+1,j),L(i,j),T(i,j+1),T(i+1,j+1),T(i+1,j),T(i,j));
    out.push(piece('TANK_LABEL',label.facing([0,1,.4]),'paint'));
    const neck=p=>lying(p), clip=[-.300-.050,axisY+tankR+.0020,axisZ];
    out.push(piece('TANK_NECK',lathe([[.002,.011],[-.012,.011],[-.012,.015],[-.022,.015],[-.022,.009],[-.032,.009],[-.032,0]],14).map(neck),'steel',{ crease:40 }),
      piece('TANK_HANDLE',[tube([[-.018,.014,0],[-.028,.030,0],[-.010,.044,0],[.026,.050,0]].map(neck),1,{ section:roundRect(2,2,.4,1),flat:[.0065,.0018],up:[0,0,1] }),tube([[-.024,.012,0],[-.040,.022,0],[-.034,.034,0],[.012,.0605,0]].map(neck),1,{ section:roundRect(2,2,.4,1),flat:[.0065,.0016],up:[0,0,1] })],'black',{ crease:50 }),
      piece('TANK_LATCHES',[0,-.150].map(d=>box(.013,.0050,.030,{ bevel:.0012,place:move(clip[0]+d,clip[1]+.0006,clip[2]) })),'polish'));
    // Heel plate with the name of the yard.
    const heel=([a,b,w])=>[.322-a,.1742+w,-.372-b];
    out.push(piece('HEEL_PLATE',tile(on3(heel),[-.110,-.034,.110,.034],-.0005,.0030,.0010),'steel'),piece('HEEL_WORDS',[word('DRIFT YARD',.0150,0,.006,chain(move(0,0,.0036),heel),.19),...[-.0185,-.0245].map((y,i)=>bar([-.070,-.045][i],y,[.130,.105][i],.0032,.0036).map(heel))],'dark'),
      piece('HEEL_BOLTS',[[-1,-1],[1,-1],[1,1],[-1,1]].flatMap(([a,b])=>bolt(.0034,chain(move(a*.101,b*.025,.0030),heel),true)),'polish'));
    // Two brake lines come through the wall and run back along the foot of the tunnel, held by clips.
    const linesAt=[[.1725,.398,-.6900],[.1725,.335,-.6685],[.1725,.285,-.6350],[.1725,.2480,-.5960],[.1725,.2230,-.5470],[.1720,.1960,-.4980],[.1630,.1870,-.4480],[.1475,.1820,-.385],[.1405,.1810,-.300],[.1365,.1810,-.180],[.1345,.1810,-.060]], run=curve(linesAt,3);
    out.push(piece('BRAKE_LINES',tube(run,.0033,{ seg:7 }),'steel'),piece('BRAKE_LINES_MINT',tube(run.map((p,i)=>{ const D=unit(sub(run[Math.min(run.length-1,i+1)],run[Math.max(0,i-1)])), N=unit(cross(D,[1,0,0])); return add(p,mul(N,N[1]<0?-.0082:.0082)); }),.0028,{ seg:7 }),'mint'),
      piece('LINE_ENDS',box(.0150,.0300,.0200,{ bevel:.0020,place:move(.1715,.4030,-.6950) }),'lead'),piece('LINE_CLIPS',[4,10,16,21,26].map(i=>{ const D=unit(sub(run[i+1],run[i-1])), V=unit(cross(D,[1,0,0])), N=V[1]<0?mul(V,-1):V; return box(.0100,.0200,.0100,{ bevel:.0012,place:frame(add(run[i],mul(N,.0042)),[1,0,0],N,cross([1,0,0],N)) }); }),'black'));
    return out;
  }

  function pedals(detail) {
    const near=detail==='near', far=detail==='far', out=[], plates=[], rubbers=[], arms=[], bolts=[];
    if (far) return out;
    // Plate, its rows of slots, and the rubber bars between them: [height, from, to].
    const hung=[[-.0205,.0070,[[-.027,-.006],[.004,.027]]],[-.0015,.0070,[[-.027,.008],[.018,.027]]],[.0185,.0070,[[-.027,-.014],[-.004,.027]]]], pads=[[-.0110,-.029,.029],[.0085,-.029,.029]];
    const tall=range(7,i=>[-.060+i*.0200,.0070,i%2?[[-.016,-.004],[.006,.016]]:[[-.016,.004],[.0105,.0170]]]);
    for (const [x,w,h,y,z,tilt,rows,lines] of [[.205,.047,.150,.292,-.572,-32,tall,range(6,i=>[-.050+i*.0200,-.018,.018])],
      [.318,.074,.072,.328,-.562,-20,hung,pads],[.414,.074,.072,.328,-.562,-20,hung,pads]]) {
      const at=facingDriver(x,y,z,tilt), curved=p=>at([p[0],p[1],p[2]-1.6*p[1]*p[1]]);
      plates.push(bent(grate(w,h,rows,.0050,{ corner:.006,cut:.0008,round:1 }),curved));
      for (const [v,a,b] of lines) rubbers.push(tile((a_,b_,l)=>curved([a_,b_,l]),[a,v-.0021,b,v+.0021],.0040,.0070,.0006));
      const back=at([0,0,-.004]), way=x<.25?[back,[x,y+.085,z-.076],[x,.470,-.664],[x,.540,-.655]]:[back,[x,y+.060,z-.030],[x,.470,-.622],[x,.540,-.650]];
      arms.push(tube(curve(way,near?4:2),1,{ section:roundRect(2,2,.3,1),flat:[.0045,.0105],up:[1,0,0] }),box(.020,.040,.006,{ place:chain(move(0,0,-.0045),at) }));
      if (near) for (const s of [-1,1]) bolts.push(...bolt(.0030,chain(move(0,s*(h/2-.0065),.0036-1.6*(h/2-.0065)**2),at),true));
    }
    // One shaft carries all three, held by bent brackets.
    arms.push(...[.258,.366,.462].map(x=>block(.005,.074,.050,x,.560,-.664,.002)));
    out.push(piece('PEDAL_SHAFT',tube([[.180,.545,-.6535],[.476,.545,-.6535]],.0072,{ seg:near?12:6 }),'steel'));
    // Rest for the left foot, on two feet of its own.
    const rest=facingDriver(.512,.268,-.548,-44), restRows=range(near?8:5,(i,n)=>[lerp(-.076,.076,i/(n-1)),near?.0085:.013,i%3===0?[[-.029,.029]]:i%3===1?[[-.029,-.008],[.004,.029]]:[[-.029,.012],[.022,.029]]]);
    plates.push(grate(.082,.186,restRows,.0050,{ corner:.010,cut:.0008,round:1 }).map(rest));
    arms.push(...[-.060,.060].map(v=>box(.050,.012,.050,{ place:chain(move(0,v,-.0262),rest) })));
    if (near) bolts.push(...[[-1,-1],[1,-1],[1,1],[-1,1]].flatMap(([a,b])=>bolt(.0030,chain(move(a*.0345,b*.0855,.0050),rest),true)));
    out.push(piece('PEDAL_ARMS',arms,'lead',{ crease:50 }),piece('PEDAL_PLATES',plates,'alu'),piece('PEDAL_GRIPS',rubbers,'rubber'));
    if (near) out.push(piece('PEDAL_BOLTS',bolts,'steel'));
    return out;
  }

  // Slim cage: along the windscreen pillars, under the roof edges, one hoop behind the seats. Each front bar stands on the
  // line from the driver's eye to its pillar and covers no glass. That is why the two sides differ a little.
  function cage(detail) {
    const near=detail==='near', far=detail==='far', out=[], R=.0145, seg=pick(detail,8,8,4), bend=p=>far?p:curve(p,near?4:2), bar=(p,r=R,n=seg)=>tube(p,r,{ seg:n });
    // Middle of each pillar as the driver sees it, given as if the pillar were on the left.
    const nearPillar=[[.664,.960,-.545],[.641,1.000,-.475],[.619,1.040,-.401],[.597,1.080,-.323],[.573,1.119,-.242],[.540,1.153,-.158]];
    const farPillar=[[.654,.960,-.546],[.632,1.000,-.476],[.613,1.040,-.400],[.596,1.080,-.317],[.579,1.118,-.230],[.559,1.150,-.140]];
    const front=(pillar,eyeX,k)=>pillar.map(p=>{ const eye=[eyeX,1.04,.13]; return add(eye,mul(sub(p,eye),k)); });
    const rail=(...eye)=>[[.652,.172,-.585],[.652,.45,-.598],[.652,.64,-.606],[.653,.79,-.590],[.649,.885,-.548],...front(...eye),[.511,1.157,.00],[.500,1.168,.10],[.495,1.178,.25],[.492,1.177,.42],[.486,1.168,.56],[.478,1.157,.664]];
    const leftRail=bend(rail(nearPillar,.30,.906)), rightRail=bend(rail(farPillar,-.30,.932)).map(mirror);
    const hoop=[[.624,.170,.596],[.628,.36,.612],[.628,.56,.644],[.630,.745,.662],[.632,.90,.665],[.616,1.00,.666],[.582,1.075,.667],[.533,1.124,.668],[.475,1.156,.668],[.39,1.183,.668],[.24,1.210,.668],[0,1.221,.668]];
    const whole=[...bend(hoop),...bend(hoop).slice(0,-1).reverse().map(mirror)];
    const sills=[[[.626,.318,.606],[.652,.300,.42],[.664,.282,.10],[.662,.268,-.30],[.652,.262,-.589]],[[.625,.244,.600],[.652,.228,.42],[.664,.216,.10],[.662,.204,-.30],[.652,.200,-.587]]];
    out.push(piece('CAGE_SIDE_RAILS',[bar(leftRail),bar(rightRail),...pair([bar(bend([[.476,1.150,.676],[.468,1.090,.78],[.470,.950,1.02],[.500,.728,1.405]]),.0125),...sills.map(l=>bar(bend(l),.0115))])],'cage',{ crease:60 }));
    const roofRails=[-1,1].map(s=>bar(bend([[s*.150,1.199,-.080],[s*.150,1.214,.03],[s*.150,1.224,.20],[s*.150,1.226,.40],[s*.150,1.216,.664]]),.0105));
    out.push(piece('CAGE_CROSSBARS',[bar(whole),bar(bend([[.516,1.150,-.080],[.43,1.164,-.080],[.30,1.186,-.080],[.15,1.200,-.080],[0,1.205,-.080],[-.15,1.200,-.080],[-.30,1.186,-.080],[-.43,1.164,-.080],[-.514,1.149,-.080]]),.0125),
      bar([[-.630,.745,.662],[.630,.745,.662]],.0165),...pair(bar([[.618,.250,.606],[.012,.745,.662]],.0115)),...roofRails,
      ...(far?[]:[...[.06,.19,.32,.45,.58].map(z=>bar([[-.150,1.2175+.009*Math.sin((z+.08)*4.2),z],[.150,1.2175+.009*Math.sin((z+.08)*4.2),z]],.0070,near?8:5)),
        ...pair([.38,.14,-.10,-.34].map((z,i)=>bar([[.6625-.001*i,.205+.026*z,z],[.6625-.001*i,.285+.045*z,z]],.0075,near?8:5)))])],'cage',{ crease:60 }));
    if (far) return out;
    // Feet with four bolts, plates with bar slots in the corners.
    const t=.227, feet=[[.652,.1695,-.585,0],[.624,.1695,.592,0],[.505,.7235,1.410,t]].map(([x,y,z,a])=>frame([x,y,z],[Math.cos(a),Math.sin(a),0],[0,0,1],[-Math.sin(a),Math.cos(a),0])), nuts=[];
    out.push(piece('CAGE_FEET',pair(feet.map(at=>box(.078,.078,.006,{ bevel:.0015,place:at }))),'cage'));
    if (near) for (const at of feet) for (const a of [-1,1]) for (const b of [-1,1]) nuts.push(bolt(.0042,chain(move(a*.029,b*.029,.0030),at),false));
    const gusset=(o,u,v)=>{ // corner between two bars with the directions u and v
      const U=unit(u), V=unit(v), at=frame(o,U,V,unit(cross(U,V)));
      const outline=rounded([[.006,.006,0],[.108,.006,.004],[.108,.018,.004],[.018,.108,.004],[.006,.108,.004]],near?3:1);
      const bars=near?[[.024,.024,.084],[.041,.024,.066],[.058,.024,.048]].map(([y,a,b])=>roundRect(b-a,.0090,.0022,1).map(([p,q])=>[p+(a+b)/2,q+y])):[];
      return pierced(outline,bars,.0030,{ cut:.0005,back:true }).map(chain(move(0,0,-.0015),at));
    };
    const hoopWay=(a,b)=>sub(b,a);
    out.push(piece('CAGE_GUSSETS',pair([gusset([.629,.745,.662],[-1,0,0],hoopWay([.630,.745,.662],[.632,.90,.665])),
      gusset([.478,1.157,.666],hoopWay([.478,1.157,.664],[.486,1.168,.56]),hoopWay([.475,1.156,.668],[.39,1.183,.668])),
      gusset([.515,1.150,-.079],hoopWay([.516,1.150,-.08],[.43,1.164,-.08]),hoopWay([.516,1.150,-.08],[.511,1.157,0]))]),'cage'));
    // Rubber sleeves where the front legs go down through the dashboard.
    out.push(piece('CAGE_SLEEVES',[leftRail,rightRail].map(l=>{ const p=l.filter(q=>q[1]>.742&&q[1]<.850&&q[2]<-.4); return tube(p,u=>lerp(.0220,.0162,smooth(.35,1,u)),{ seg:near?14:8 }); }),'rubber',{ crease:50 }));
    // Foam along both roof edges beside the heads, held by mint straps. It hangs a little inwards, away from the lining.
    const inwards=p=>[p[0]-Math.sign(p[0])*.007,p[1]-.0085,p[2]], foam=l=>{ const p=l.filter(q=>q[2]>.03&&q[2]<.47); return p.map(inwards); }, runs=[leftRail,rightRail].map(foam);
    out.push(piece('CAGE_PADS',runs.map(p=>tube(p,.0225,{ seg:near?14:8 })),'cloth',{ crease:60 }));
    const straps=runs.flatMap(p=>[.12,.5,.88].map(t=>{ const i=Math.max(1,Math.min(p.length-2,Math.round(t*(p.length-1)))), D=unit(sub(p[i+1],p[i-1])); return tube([sub(p[i],mul(D,.0085)),add(p[i],mul(D,.0085))],.0236,{ seg:near?14:8 }); }));
    out.push(piece('CAGE_PAD_STRAPS',straps,'mint',{ crease:50 }));
    // A second crossbar close behind the visors, with cloth pads, two clamps, and the cable of the radio.
    const onRail=(l,z)=>{ const i=l.findIndex((q,k)=>k&&q[1]>1&&(l[k-1][2]-z)*(q[2]-z)<=0), a=l[i-1], b=l[i]; return S.mix(a,b,(z-a[2])/(b[2]-a[2])); }, headBar=[onRail(leftRail,-.185),...[.485,.40,.30,.20,.10,0,-.10,-.20,-.30,-.40,-.485].map(x=>under(x,-.245,.0500)),onRail(rightRail,-.185)], barAt=spline(headBar.map(p=>p.slice())), P=x=>[x,...barAt(x)], span=(a,b,n)=>range(n,i=>P(lerp(a,b,i/(n-1))));
    out.push(piece('CAGE_HEADER_BAR',bar(near?[headBar[0],...span(.485,-.485,29),headBar.at(-1)]:headBar,.0125),'cage',{ crease:60 }));
    const barPads=[1,-1].map(s=>span(s*.135,s*.375,near?11:4));
    out.push(piece('HEADER_PADS',barPads.map(p=>tube(p,.0190,{ seg:near?14:8 })),'heather',{ crease:60 }),piece('HEADER_PAD_STRAPS',barPads.flatMap(p=>[p.slice(0,2),p.slice(-2)].map(([a,b])=>tube([S.mix(a,b,.15),S.mix(a,b,.75)],.0200,{ seg:near?14:8 }))),'mint',{ crease:50 }));
    if (near) {
      const round=(at,D,r,w,n=16)=>tube([sub(at,mul(D,w/2)),add(at,mul(D,w/2))],r,{ seg:n }), dirAt=x=>unit(sub(P(x+.004),P(x-.004))), clamps=[.460,-.460].map(x=>round(P(x),dirAt(x),.0160,.020));
      out.push(piece('HEADER_CLAMPS',clamps,'lead',{ crease:50 }),piece('CLAMP_SCREWS',[.460,-.460].map(x=>{ const D=dirAt(x), W=unit(sub([0,-.45,1],mul(D,dot([0,-.45,1],D)))); return bolt(.0034,frame(add(P(x),mul(W,.0156)),D,unit(cross(W,D)),W),true); }),'polish'));
      // The cable leaves a plug on the bar, runs to the left and down the front tube on the side of the driver.
      const eye=[.30,.95,.10], onTube=(l,r)=>l.map((p,i)=>{ const D=unit(sub(l[Math.min(l.length-1,i+1)],l[Math.max(0,i-1)])), E=sub(eye,p), N=unit(sub(E,mul(D,dot(E,D)))); return { p,D,N,q:add(p,mul(N,r)) }; });
      // On the bar it runs to the joint with the front tube, bends round it and goes down over the rubber sleeve, into which it runs through a small grommet.
      const J=headBar[0], down=leftRail.filter(q=>q[1]>.774&&q[1]<J[1]-.013&&q[2]<-.17).reverse(), padded=x=>.0125+.0024+.0068*smooth(.106,.130,x)*smooth(.404,.380,x);
      const barRun=[...span(.085,.485,18),S.mix(P(.485),J,.35),S.mix(P(.485),J,.68)], first=barRun.map((p,i)=>onTube(barRun,i<18?padded(p[0]):.0149)[i]);
      const sleeve=y=>y>.862?R:lerp(.0216,.0166,smooth(.780,.850,y)), second=down.map((p,i)=>onTube(down,sleeve(p[1])+.0022)[i]), round_=unit(add(first.at(-1).N,second[0].N)), corner=add(J,mul(round_,R+.0050));
      const last=second.at(-1), into=(d,k)=>add(last.q,add(mul(last.N,-d),mul(last.D,k))), way=[...first.map(w=>w.q),corner,...second.map(w=>w.q),into(.0015,.0050),into(.0060,.0095),into(.0110,.0120)];
      out.push(piece('RADIO_CABLE',tube([...way.slice(0,16),...curve(way.slice(16,24),4),...way.slice(24)],.0026,{ seg:6 }),'pink'));
      const clips=[...[3,14].map(i=>[first[i],.0125]),...[.12,.34,.52,.68].map(k=>[second[Math.round(k*(second.length-1))],R])];
      const hole=add(into(.0024,.0068),mul(last.N,.0006)), run=unit(sub(into(.0060,.0095),into(.0015,.0050)));
      out.push(piece('CABLE_GROMMET',lathe([[-.0030,.0001],[-.0030,.0050],[-.0012,.0062],[.0012,.0062],[.0030,.0050],[.0030,.0001]],10,{ place:frame(hole,unit(cross(run,[1,0,0])),unit(cross(run,cross(run,[1,0,0]))),run) }),'iron'));
      out.push(piece('CABLE_CLIPS',clips.flatMap(([w,r])=>[round(w.p,w.D,r+.0008,.0085),box(.0100,.0085,.0060,{ bevel:.0014,place:frame(add(w.q,mul(w.N,.0008)),w.D,unit(cross(w.N,w.D)),w.N) })]),'black'),
        piece('RADIO_PLUG',box(.030,.0150,.0110,{ bevel:.0020,place:frame(add(first[0].p,add(mul(first[0].N,.0165),[-.012,0,0])),first[0].D,unit(cross(first[0].N,first[0].D)),first[0].N) }),'lead'));
    }
    if (near) out.push(piece('CAGE_BOLTS',pair(nuts),'steel'));
    return out;
  }

  // ---- above the windscreen: strip, visors, map light, roof cloth ---------------------------------------------------
  // The skin of glass and roof comes from cabin.js. x across, q along the car (its z in the middle), d below the skin.
  const under=(x,q,d)=>{ const t=Math.abs(x)/ROOF.top(q,1)[0], p=ROOF.top(q,t), n=ROOF.topNormal(q,t), s=x<0?-1:1; return [s*(p[0]-n[0]*d),p[1]-n[1]*d,p[2]-n[2]*d]; };
  const downAt=(x,q)=>sub(under(x,q,1),under(x,q,0));
  const hang=(x,q,d)=>{ const h=.002, U=unit(sub(under(x+h,q,d),under(x-h,q,d))), N=unit(cross(U,sub(under(x,q+h,d),under(x,q-h,d)))); return frame(under(x,q,d),U,cross(N,U),N); };
  // The black strip on the glass ends at q -.486. Nothing in here comes lower in the driver's view, so the road stays as free as before.
  const VISOR={ q0:-.462, q1:-.357, x0:.084, x1:.448, base:.0140, top:.0262 };
  const puff=(x,q)=>{ const e=Math.min(Math.abs(x)-VISOR.x0,VISOR.x1-Math.abs(x),q-VISOR.q0,VISOR.q1-q); return VISOR.top+.0030*smooth(.006,.026,e); }; // depth of the padded face
  function header(detail) {
    const near=detail==='near', far=detail==='far', out=[], down=[0,-1,.4];
    if (far) return out;
    const box4=(x0,q0,x1,q1,r)=>rounded([[x0,q0,r],[x1,q0,r],[x1,q1,r],[x0,q1,r]],near?4:2);
    const along=(x0,x1,q,d,n=near?24:10)=>range(n,i=>under(lerp(x0,x1,i/(n-1)),q,d));
    // Plum strip along the glass with a mint cord on its lower edge.
    const stripEdge=ccw(box4(-.520,-.4675,.520,-.348,.022));
    out.push(piece('SCREEN_STRIP',new Skin(stripEdge,[],near?.065:.13,.06,(x,q)=>under(x,q,.0130),{ out:down }),'plum'));
    out.push(piece('SCREEN_STRIP_CORD',tube(along(-.500,.500,-.4680,.0142,near?34:14),.0024,{ seg:near?6:4 }),'mint'));
    // Two padded visors in the light cloth.
    const line=s=>{ const o=ccw(box4(VISOR.x0,VISOR.q0,VISOR.x1,VISOR.q1,.017)).flatMap((p,i,l)=>{ const q=l[(i+1)%l.length], n=Math.max(1,Math.ceil(Math.abs(q[0]-p[0])/(near?.045:.12))); return range(n,k=>S.mix(p,q,k/n)); }); return s>0?o:ccw(o.map(([x,q])=>[-x,q])); };
    const pads=[], rims=[], cords=[], threads=[];
    for (const s of [1,-1]) {
      const o=line(s), ring=(e,d)=>inset(o,e).map(([x,q])=>under(x,q,typeof d==='function'?d(x,q):d)), inner=inset(o,.0065);
      rims.push(loft([ring(0,VISOR.base),ring(0,.0210),ring(.0018,.0246),ring(.0065,puff)],{ caps:[false,false] }).facing(p=>{ const m=under(s*(VISOR.x0+VISOR.x1)/2,(VISOR.q0+VISOR.q1)/2,.02); return add(sub(p,m),[0,-.01,.004]); }));
      pads.push(new Skin(inner,[],TILE[0],TILE[1]/2,(x,q)=>under(x,q,puff(x,q)),{ out:down,uv:(a,b,mid)=>linen(a,b,[mid[0],mid[1]]) }));
      cords.push(tube(o.map(([x,q])=>under(x,q,.0226)),.0020,{ seg:near?6:4,closed:true }));
      if (near) { const seam=inset(o,.0115); threads.push(stitches([...seam,seam[0]].map(([x,q])=>under(x,q,puff(x,q))),[...seam,seam[0]].map(([x,q])=>downAt(x,q)),{ long:.0062,gap:.0040 })); }
    }
    out.push(piece('VISOR_RIMS',rims,'heather',{ crease:60 }),piece('VISOR_PADS',pads,'paint'),piece('VISOR_CORDS',cords,'mint'));
    // A soft roll covers the joint between the strip and the cloth of the roof.
    out.push(piece('HEADER_ROLL',tube(along(-.505,.505,-.3340,.0275,near?30:12),.0088,{ seg:near?10:6 }),'heather',{ crease:60 }));
    // The cloth under the roof, sewn in fields.
    const X=.415, Q=[-.324,.750], sheetOf=d=>(x,q)=>under(x,q,d);
    out.push(piece('ROOF_CLOTH',new Skin([[-X,Q[0]],[X,Q[0]],[X,Q[1]],[-X,Q[1]]],[],near?TILE[0]:TILE[0]*2,near?TILE[1]:TILE[1]*2,sheetOf(.0265),{ out:[0,-1,0],...(near?{ uv:linen }:{ uv:()=>inside(false,'heather',.5,.5) }) }),'paint'));
    const run=(x,q0,q1,n)=>range(n,i=>under(x,lerp(q0,q1,i/(n-1)),.0265)), sides=[1,-1].map(s=>range(near?26:10,i=>under(s*X,lerp(...Q,i/(near?25:9)),.0250)));
    out.push(piece('ROOF_CORDS',sides.map(p=>tube(p,.0042,{ seg:near?6:4 })),'mint'));
    // Map light between the visors: a housing, five bars of light like the mark of the car, two push buttons.
    const lampAt=(a,b,l)=>under(-a,b,.0135+l), L={ x:.0700, q0:-.4600, q1:-.3560 }, logo=[[-.0125,.0015],[-.0075,.0125],[-.0125,.0105],[-.0035,.0125],[-.0100,.0040]];
    out.push(piece('MAP_LIGHT',tile(lampAt,[-L.x,L.q0,L.x,L.q1],0,.0130,.0024,6),'lead'),
      piece('MAP_LIGHT_GLASS',tile(lampAt,[-.0490,-.4530,.0490,-.4040],.0110,.0142,.0008,4),'glossBlack'),
      piece('MAP_LIGHT_BARS',logo.map(([a,b],i)=>tile(lampAt,[a*3.2,-.4108-i*.0089-.0052,b*3.2,-.4108-i*.0089],.0134,.0162,.0006,2)),'mint',glows));
    if (!near) return out;
    const lengths=[-.300,-.215,.215,.300].map(x=>({ p:run(x,...Q,26),u:range(26,i=>downAt(x,lerp(...Q,i/25))),x })), across=[.020,.360].flatMap(q=>[-1,1].map(s=>({ p:range(8,i=>under(s*lerp(.220,X,i/7),q,.0265)),u:range(8,i=>downAt(s*lerp(.220,X,i/7),q)),q })));
    const aside=(l,k)=>l.p.map((p,i)=>{ const a=l.p[Math.max(0,i-1)], b=l.p[Math.min(l.p.length-1,i+1)]; return add(p,mul(unit(cross(sub(b,a),l.u[i])),k)); });
    out.push(piece('ROOF_SEAMS',[...lengths,...across].map(l=>bead(l.p,l.u,.0014,2,false)),'dark'));
    for (const l of [...lengths,...across]) for (const k of [-.0050,.0050]) threads.push(stitches(aside(l,k),l.u,{ long:.0062,gap:.0040 }));
    const rollTop=range(60,i=>lerp(-.49,.49,i/59)).map(x=>({ p:under(x,-.3340,.0275+.0088),u:downAt(x,-.3340) }));
    threads.push(stitches(rollTop.map(r=>r.p),rollTop.map(r=>r.u),{ long:.0062,gap:.0040 }));
    out.push(piece('HEADER_STITCHES',threads,'mint'));

    // Hinge of the visors: a steel rod in two clamps with a screw each.
    const rods=[], clamps=[], screws=[];
    for (const s of [1,-1]) {
      rods.push(tube(range(9,i=>under(s*lerp(.118,.415,i/8),-.3500,.0300)),.0030,{ seg:8 }));
      for (const x of [.150,.385]) {
        const at=hang(s*x,-.3550,.0135);
        clamps.push(box(.026,.015,.0220,{ bevel:.0020,place:chain(move(0,0,.0105),at) }));
        screws.push(bolt(.0032,chain(move(0,-.0005,.0214),at),true));
      }
    }
    // The name on the passenger's side, in thread, with bars that break up like a bad signal towards the mirror, which hides that end from the driver. On the driver's side a card with the start list.
    const onVisor=(x,q,lift=.0022)=>([a,b,w])=>under(x-a,q+b,puff(x-a,q+b)+lift+w), mid=(VISOR.q0+VISOR.q1)/2, name=[words('STATIC',.0290,.21).map(p=>[p[0]+.052,p[1],p[2]])], roll=dice(27);
    for (let r=0;r<5;r++) for (let a=.030;a<.106;) { const l=Math.min((.010+.026*roll())*(1.25-(a-.03)*5),.110-a), y=.0145-.0029-r*.0058; if (l>.003) name.push(bar(-a-l-.0010,y-.0018,l,.0037)); a+=l+.0042+roll()*(.004+(a-.03)*.14); }
    out.push(piece('VISOR_NAME',name.map(s=>bent(s,onVisor(-.306,mid))),'mint'));
    const laid=(cell,w,h,n,place)=>{ const s=new Shape(), P=(i,j)=>place([(i/n-.5)*w,(.5-j/2)*h,0]), T=(i,j)=>inside(false,cell,i/n,j/2); for (let i=0;i<n;i++) for (let j=0;j<2;j++) s.quad(P(i,j+1),P(i+1,j+1),P(i+1,j),P(i,j),T(i,j+1),T(i+1,j+1),T(i+1,j),T(i,j)); return s.facing(down); };
    out.push(piece('VISOR_CARDS',[laid('notes',.1130,.0616,5,onVisor(.335,mid,.0034)),laid('tag',.0460,.0120,2,onVisor(.150,mid-.030,.0034))],'paint'));
    const frame3=roundRect(.1190,.0676,.004,2);
    out.push(piece('VISOR_CARD_FRAME',[tube(frame3.map(([a,b])=>onVisor(.335,mid,.0022)([a,b,0])),.0021,{ seg:6,closed:true })],'steel'));
    out.push(piece('VISOR_RODS',rods,'steel'),piece('VISOR_CLAMPS',clamps,'lead'));

    out.push(piece('MAP_LIGHT_WORD',laid('lampLabel',.0500,.0130,2,([a,b,w])=>under(-a,-.3925+b,.0135+.0152+w)),'paint'));
    const push=[-.0420,.0420].map(x=>hang(x,-.3920,.0135+.0128));
    out.push(piece('MAP_LIGHT_RINGS',push.map(at=>spun([[0,.0082],[.0022,.0078],[.0026,.0066],[.0010,.0062]],18,at)),'steel'),piece('MAP_LIGHT_BUTTONS',push.map(at=>spun([[.0004,.0058],[.0040,.0056],[.0048,.0046],[.0046,0]],16,at)),'mint'));
    for (const x of [-.0590,.0590]) for (const q of [-.4500,-.3660]) screws.push(bolt(.0028,hang(x,q,.0135+.0126),true));
    // Bright screws along the strip, beside the visors.
    for (const x of [-.492,.492]) for (const q of [-.4440,-.3720]) screws.push(bolt(.0036,hang(x,q,.0130),true));
    out.push(piece('HEADER_SCREWS',screws,'polish'));
    return out;
  }

  // Cloth on the front pillars and along the edges of the roof. Per row: z, then five points (x, y) from the side window to the glass or the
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
  // It closes down on to the roll of the door and the corner of the dashboard, and runs in under the cloth of the pillar. z, then the lowest
  // point and the two rows in front of the table above: [lowest x, y] per row of the whole surface.
  const SAIL_FRONT=[[.7265,.8120,-.790,.7280,.8145,-.790,.7270,.8175,-.790],[.7460,.8160,-.735,.7470,.8185,-.735,.7455,.8215,-.735]];
  const SAIL_LOW=[[.7050,.8370],[.7080,.8415],[.7010,.8405],[.6940,.8380],[.6925,.8340],[.6930,.8325],[.6980,.8350],[.7020,.8385]];
  const pillarEdge=spline(PILLAR.map(([z,a,b,c,d])=>[z,(a+c)/2+.0025,(b+d)/2+.0025]));
  function pillars(detail) {
    const near=detail==='near', far=detail==='far', out=[], split=(r,n)=>range(n,k=>r.slice(3*k,3*k+3));
    const corner=(near?curve(SAIL,2):SAIL).map(r=>split(r,3)), whole=[...SAIL_FRONT,...SAIL].map((r,i)=>[...SAIL_LOW[i],r[2],...r,...(i?pillarEdge(r[8]):[.7170,.8260]),r[8]]);
    const wide=(near?curve(whole,2):whole).map(r=>split(r,5)), end=wide.at(-1), face=sheet(wide,{ out:[-1,.3,.2] });
    out.push(piece('WINDOW_CORNER_TRIM',pair([face,sheet([end,end.map(p=>add(p,[.0060,.0015,.001]))],{ out:[0,0,1] })]),'black',{ crease:60 }));
    if (far) return out;
    const cut=PILLAR.map(([z,...p])=>range(5,k=>[p[2*k],p[2*k+1],z]).flat()), n=near?3:1, rows=curve(cut,n).map(r=>split(r,5));
    out.push(piece('PILLAR_CLOTH',pair(sheet(rows,{ out:[-1,-1,.2] })),'heather',{ crease:60 }));
    if (!near) return out;
    const upOn=(i,k)=>{ const a=rows[Math.max(0,i-1)][k], b=rows[Math.min(rows.length-1,i+1)][k], c=rows[i][Math.max(0,k-1)], d=rows[i][Math.min(4,k+1)], N=unit(cross(sub(b,a),sub(d,c))); return N[0]*1+N[1]>0?mul(N,-1):N; };
    const seam=(k,from,to,lift=.0004)=>({ p:rows.slice(from,to).map((r,i)=>add(r[k],mul(upOn(i+from,k),lift))),u:rows.slice(from,to).map((r,i)=>upOn(i+from,k)) }), last=rows.length;
    const aside=(l,k)=>l.p.map((p,i)=>{ const a=l.p[Math.max(0,i-1)], b=l.p[Math.min(l.p.length-1,i+1)]; return add(p,mul(unit(cross(sub(b,a),l.u[i])),k)); });
    const lines=[seam(3,2,20),seam(1,2,last)];
    out.push(piece('PILLAR_SEAMS',pair(lines.map(l=>bead(l.p,l.u,.0011,2,false))),'dark'),piece('PILLAR_STITCHES',pair(lines.flatMap(l=>[-.0040,.0040].flatMap(k=>stitches(aside(l,k),l.u,{ long:.0062,gap:.0040 })))),'mint'));
    // Three clips with a screw hold the cloth of each pillar.
    const clip=(i,k)=>{ const o=S.mix(rows[i][k],rows[i][k+1],.5), W=unit(add(upOn(i,k),upOn(i,k+1))), U=unit(cross(unit(sub(rows[i+1][k],rows[i-1][k])),W)); return frame(o,U,unit(cross(W,U)),W); };
    const clips=[[5,2],[11,2],[27,1]].map(q=>clip(...q));
    out.push(piece('PILLAR_CLIPS',pair(clips.map(at=>spun([[-.001,.0098],[.0020,.0092],[.0028,.0076],[.0016,.0060],[.0016,0]],18,at))),'black'),piece('PILLAR_SCREWS',pair(clips.map(at=>bolt(.0032,chain(move(0,0,.0016),at),true))),'polish'));

    // Small speaker in the corner of the window.
    const [A,B]=[.44,.60], at=(()=>{ const P=(u,v)=>{ const i=Math.min(corner.length-2,Math.floor(u*(corner.length-1))), t=u*(corner.length-1)-i, r=v*2, k=Math.min(1,Math.floor(r)); return S.mix(S.mix(corner[i][k],corner[i][k+1],r-k),S.mix(corner[i+1][k],corner[i+1][k+1],r-k),t); };
      const o=P(.70,.44), a=sub(P(.78,.44),P(.62,.44)), b=sub(P(.70,.62),P(.70,.26)), W=unit(cross(b,a)), N=W[0]>0?mul(W,-1):W, U=unit(a); return frame(add(o,mul(N,.0012)),U,unit(cross(N,U)),N); })();
    const R=.0205, bars=[];
    for (let i=0;i<5;i++) { const y=lerp(-R,R,(i+.5)/5), half=Math.sqrt(R*R-y*y)-.0006, k=[.2,-.45,.5,-.1,.35][i]*half; bars.push([-half,k-.0014,y],[k+.0014,half,y]); }
    out.push(piece('TWEETER_RINGS',pair(spun([[-.004,.0268],[.0040,.0264],[.0064,.0250],[.0066,.0222],[.0046,.0209],[.0004,.0206]],28,at)),'lead'),piece('TWEETER_CONES',pair(spun([[.0006,.0206],[.0002,.0100],[.0022,.0060],[.0030,0]],24,at)),'dark'),
      piece('TWEETER_BARS',pair(bars.filter((_,i)=>i%4!==1).map(([a,b,y])=>tile(on3(at),[a,y-.0024,b,y+.0024],.0026,.0054,.0007))),'black'),piece('TWEETER_MARKS',pair(bars.filter((_,i)=>i%4===1).map(([a,b,y])=>tile(on3(at),[a,y-.0024,b,y+.0024],.0026,.0054,.0007))),'mint'));
    return out;
  }

  // Mirror on a short arm that is clamped to the front bar of the cage. It hangs above the horizon, clear of the road.
  function mirrorInside(detail) {
    const near=detail==='near', out=[]; if (detail==='far') return out;
    const back=chain(turn('x',6),move(0,1.124,-.176)), form=rounded([[-.098,-.021,.012],[.098,-.021,.012],[.110,.006,.012],[.100,.024,.012],[-.100,.024,.012],[-.110,.006,.012]],near?5:2);
    const ring=(k,j,w)=>form.map(([x,y])=>back([x*k,y*j,w]));
    out.push(piece('REAR_VIEW_HOUSING',loft([ring(.80,.55,-.020),ring(.93,.84,-.0165),ring(1,1,-.007),ring(1,1,.0090),ring(.985,.93,.0118),ring(.960,.86,.0118)],{ caps:[true,false] }),'black',{ crease:50 }),
      piece('REAR_VIEW_GLASS',flat(form.map(([x,y])=>[x*.962,y*.87]),.0106).map(back),'mirrorGlass'),
      piece('REAR_VIEW_STALK',[tube(curve([back([0,.002,-.018]),[0,1.150,-.186],[0,1.180,-.150],[0,1.2005,-.092]],near?4:2),.0055,{ seg:near?10:6 }),
        tube([[-.014,1.205,-.080],[.014,1.205,-.080]],.0172,{ seg:near?16:8 })],'lead',{ crease:50 }));
    if (near) out.push(piece('REAR_VIEW_BARS',[[-.030,.004],[-.012,.030],[-.036,-.012]].map(([a,b],i)=>tile((x,y,l)=>back([-x,y,-.0192-l]),[a,-.0085+i*.0068,b,-.0045+i*.0068],-.003,.0016,.0004)),'mint'));
    return out;
  }

  // Rows of the side panels in the boot: z, floor, and how far the wheel house comes in there.
  function rear(detail) {
    const near=detail==='near', far=detail==='far', out=[];
    const walls=[[.655,.40,0],[.70,.40,0],[.78,.415,.35],[.85,.43,.95],[.90,.442,1],[1.15,.47,1],[1.35,.50,1],[1.52,.50,1],[1.62,.50,.95],[1.72,.52,.55],[1.76,.60,.5]];
    const tub=spline(walls.map(([z,,k])=>[z,k]));
    const deck=[[.396,.70],[.408,.80],[.417,.88],[.425,.95],[.448,1.13],[.470,1.165],[.494,1.18],[.503,1.20],[.505,1.45],[.505,1.70],[.52,1.735],[.60,1.746],[.80,1.750],[.860,1.752]];
    out.push(piece('REAR_DECK',sheet(deck.map(([y,z],i)=>{
      // The back wall follows the arched foot of the hatch.
      const last=i===deck.length-1, x=last?.60:z>1.72?.66:lerp(.660,.452,tub(z)[0]);
      return [[-x,y,z],[0,last?y+.030:y,z],[x,y,z]];
    }),{ out:[0,1,0] }),'carpet',{ crease:50 }));
    // Above the back wall the skin of the tail is closed off up to the foot of the rear window.
    const foot=spline([[0,.997],[.2,.993],[.4,.980],[.55,.964],[.616,.955]]), across=[-.616,-.55,-.4,-.2,0,.2,.4,.55,.616];
    out.push(piece('REAR_WALL',sheet([1.7565,1.7550].map((z,k)=>(far?across.filter((_,i)=>i%2===0):across).map(x=>[x,k?foot(Math.abs(x))[0]:lerp(.882,.846,Math.abs(x)/.6),z])),{ out:[0,0,-1] }),'gasket'));
    const rim=spline([[.65,.713,.912],[.80,.707,.926],[.95,.701,.938],[1.10,.691,.948],[1.25,.678,.954],[1.32,.648,.956],[1.40,.602,.950],[1.55,.602,.912],[1.70,.608,.876],[1.76,.610,.862]]);
    // From the rim on up to the windows and the skin: without it the ground shows in the gap.
    const lip=spline([[.65,.735,.924],[.80,.731,.932],[.95,.723,.943],[1.10,.707,.951],[1.25,.694,.953],[1.32,.657,.9625],[1.40,.606,.9645],[1.55,.606,.960],[1.70,.612,.957],[1.76,.614,.955]]);
    const sideTop=z=>{ const [x,y]=rim(z), l=lip(z); return [[l[0],l[1]],[x,y],[x-.016,y-.020],[x-.026,y-.055],[Math.min(x-.030,.678),.80]]; };
    const rowAt=(z,floorY,k)=>[...sideTop(z),[lerp(.668,.605,k),lerp(.725,.739,k)],[lerp(.667,.505,k),lerp(.68,.717,k)],[lerp(.666,.468,k),lerp(.64,.706,k)],[lerp(.665,.451,k),lerp(.58,.684,k)],[lerp(.664,.446,k),lerp(.50,.62,k)],[lerp(.663,.443,k),floorY-.03]].map(([x,y])=>[x,y,z]);
    out.push(piece('REAR_SIDES',pair(sheet((far?walls.filter((_,i)=>i%2===0):curve(walls,near?2:1)).map(w=>rowAt(...w)),{ out:[-1,.5,0] })),'gasket',{ crease:60 }));
    // The post behind the door: it closes the corner between the door card and the side panel, seen from both sides.
    const first=rowAt(...walls[0]), wallAt=y=>{ let i=1; while (i<first.length-1&&first[i][1]>y) i++; const a=first[i-1], b=first[i]; return lerp(b[0],a[0],clamp((y-b[1])/(a[1]-b[1]),0,1)); };
    out.push(piece('POST_TRIM',pair(sheet(pick(detail,[.165,.36,.44,.48,.56,.64,.69,.722,.80,.86,.895],[.165,.44,.56,.722,.80,.895],[.165,.722,.895]).map(y=>[[card(.672,y-armLine(.672)[0])[0]+.004,y,.672],[(card(.672,y-armLine(.672)[0])[0]+wallAt(y))/2,y,.655],[wallAt(y),y,.652]]),{ out:[-.3,0,-1],thick:.004 })),'gasket'));
    // Rubber seal of the door: it stands a little proud, so the joint stays shut from every side.
    out.push(piece('DOOR_SEALS',pair(tube(curve([.150,.36,.44,.476,.56,.64,.722,.80,.86,.905].map(y=>[Math.min(card(.672,y-armLine(.672)[0])[0],y>.17?wallAt(y):9)+.003,y,.663]),near?2:1),far?.0095:.0085,{ seg:pick(detail,8,6,4) })),'gasket'));
    return out;
  }

  // ---- the rack in the boot: two amplifiers, a panel with level lamps, and their cables ----
  function rack(detail) {
    const near=detail==='near', far=detail==='far', out=[], TOP=.527, X=.196, W=.340, H=.056, Z=[1.362,1.592], roll=dice(33);
    // Seen from behind the car: x to the right, y away from the reader, z up.
    const above=(x,y,z)=>frame([x,y,z],[-1,0,0],[0,0,-1],[0,1,0]);
    out.push(piece('RACK_AMPS',[-X,X].map(x=>block(W,H,Z[1]-Z[0],x,TOP+.004+H/2,(Z[0]+Z[1])/2,.005,near?2:1)),'lead'));
    const slope={ low:[.566,1.346], high:[.652,1.262] }, prism=[[TOP,1.236],[TOP,1.346],slope.low,slope.high,[.652,1.236]];
    out.push(piece('RACK_PANEL',loft([-.372,.372].map(x=>prism.map(([y,z])=>[x,y,z]))),'black',{ crease:20 }));
    const V=unit([0,slope.high[0]-slope.low[0],slope.high[1]-slope.low[1]]), N=unit([0,-V[2],V[1]]), mid=[0,(slope.low[0]+slope.high[0])/2,(slope.low[1]+slope.high[1])/2];
    const face_=frame(mid,[-1,0,0],V,N);
    // Level lamps: columns of short bars, as in the displays of the dashboard.
    const lit=[], hot=[], idle=[], cols=far?10:20, rows=far?3:7, pitch=.470/cols, high=.084/rows, level=[4,6,7,6,5,3,5,6,7,7,5,4,3,4,6,5,3,2,2,1];
    for (let i=0;i<cols;i++) for (let j=0;j<rows;j++) {
      const on_=j<(far?Math.ceil(level[i*2]/2.4):level[i]), x=-.342+i*pitch, y=-.043+j*high, r=[x,y,pitch*.80,high*.62];
      (on_?j>=rows-2&&!far?hot:lit:idle).push(bar(...r,.0042).map(face_));
    }
    out.push(piece('RACK_LAMPS',lit,'mint',glows));
    if (far) return out;
    out.push(piece('RACK_PEAKS',hot,'pink',glows),piece('RACK_GLASS',tile(on3(face_),[-.352,-.0505,.136,.0495],-.003,.0020,.0010),'glossBlack'));
    if (near) out.push(piece('RACK_LAMPS_OFF',idle,'trim'));
    // Ribs on the amplifiers: rows of bars of uneven length round a flat label.
    const ribs=[], plum=[], labels=[], ends=[], nRows=near?8:4;
    for (const x of [-X,X]) for (let r=0;r<nRows;r++) {
      const z=lerp(Z[0]+.016,Z[1]-.016,r/(nRows-1)), inner=Math.abs(r-(nRows-1)/2)<1, wide=(Z[1]-Z[0]-.032)/(nRows-1)*.52;
      if (r===nRows/2) { const m=(Z[0]+Z[1])/2; labels.push(printed('ampLabel',.286,.0340,above(x,TOP+H+.0090,m)));
        ends.push(tile(on3(above(x,TOP+H+.004,m)),[-.149,-.0225,.149,.0225],-.002,.0030,.0010)); }
      for (let a=-W/2+.012;a<W/2-.014;) {
        const l=Math.min(.022+.085*roll(),W/2-.012-a), b=a+l, tone=roll();
        if (!(inner&&b>-.155&&a<.155)) (tone<.84?ribs:plum).push(tile((p,q,k)=>[x+p,TOP+H+.004+k,z+q],[a,-wide/2,b,wide/2],-.002,.0125,.0012));
        a=b+.007;
      }
    }
    out.push(piece('RACK_RIBS',ribs,'lead'),piece('RACK_RIBS_PLUM',plum,'plum'),piece('RACK_LABEL_BEDS',ends,'black'),piece('RACK_LABELS',labels,'paint'));
    // Tray on rubber feet, side plates with bar slots, a round bar across the rear.
    const cheek=grate(.372,.124,slotRows(.372,.124,{ rows:near?3:2,high:near?.0165:.025,seed:5,edge:.019,long:[.040,.120],gap:.016 }),.0040,{ corner:.016,round:1,back:true });
    out.push(piece('RACK_FRAME',[block(.752,.007,.384,0,TOP-.0035,1.420,.002),...pair(cheek.map(frame([.3725,TOP+.062,1.420],[0,0,-1],[0,1,0],[1,0,0])))],'black'),
      piece('RACK_BAR',tube([[-.3725,TOP+.106,1.590],[.3725,TOP+.106,1.590]],.0065,{ seg:near?12:6 }),'cage'));
    // Terminals at the rear. Four cables per amplifier run round the outside and go down through the floor.
    const ports=[], black=[], mint=[], pink=[], rings=[], plugs=[], feet=[], heads=[], n=near?6:4;
    for (const s of [1,-1]) {
      ports.push(tile((a,b,l)=>[s*X+a,TOP+.030+b,Z[1]+l],[-.128,-.015,.128,.015],-.002,.0070,.0012));
      for (let i=0;i<4;i++) {
        const x=s*(X+.105-i*.058), lane=.3965+i*.0105, y=.5145+(i%2)*.0100, end=1.225+i*.004;
        const way=[[x,TOP+.030,Z[1]+.006],[x,TOP+.029,Z[1]+.026],[x+s*.020,TOP+.018-i*.001,Z[1]+.038+i*.009],[s*(lane-.030),y+.006,Z[1]+.036+i*.008],[s*lane,y,Z[1]+.004+i*.004],[s*lane,y,1.46],[s*lane,y,1.30],[s*lane,y-.002,end+.018],[s*lane,.494,end]];
        [black,mint,black,pink][i].push(tube(curve(way,near?3:2),.0044,{ seg:n,caps:[false,false] }));
        plugs.push(tube([[x,TOP+.030,Z[1]+.006],[x,TOP+.030,Z[1]+.020]],.0070,{ seg:near?10:6 }));
      }
      rings.push(tile((a,b,l)=>[s*(.4125+a),.503+l,1.232+b],[-.0240,-.0165,.0240,.0165],-.003,.0036,.0012));
      if (near) for (const z of [1.36,1.52]) rings.push(tile((a,b,l)=>[s*(.4120+a),.5045+l,z+b],[-.0230,-.0070,.0230,.0070],-.002,.0255,.0020));
      for (const z of [1.262,1.578]) feet.push(tube([[s*.350,.5035,z],[s*.350,TOP-.007,z]],.0135,{ seg:near?14:7 }));
      if (near) for (const [z,y] of [[1.254,.020],[1.586,.020],[1.254,.106]]) heads.push(bolt(.0040,frame([s*.3765,TOP+y,z],[0,0,-1],[0,1,0],[s,0,0]),true));
    }
    out.push(piece('RACK_PORTS',ports,'black'),piece('RACK_PLUGS',plugs,'steel'),piece('RACK_CABLES',black,'cable'),piece('RACK_CABLES_MINT',mint,'mint'),piece('RACK_CABLES_PINK',pink,'pink'),
      piece('RACK_FEET',[feet,rings],'rubber'));
    // Right end of the panel: two round controls, the main switch, a sticker.
    const dials=[], points=[];
    for (const [x,a] of [[.178,-40],[.232,55]]) {
      const at=chain(move(x,-.016,.0002),face_), m=near?24:12, ring=(d,r,k)=>range(m*(near?2:1),i=>{ const t=i*TAU/(m*(near?2:1)), q=r-(near&&i%2?k:0); return [q*Math.cos(t),q*Math.sin(t),d]; });
      dials.push(loft([ring(0,.0180,0),ring(.0022,.0178,.0006),ring(.0130,.0168,.0006),ring(.0148,.0152,0)],{ caps:[false,true] }).map(at));
      points.push(tile(on3(chain(turn('z',-a),at)),[-.0010,.0050,.0010,.0130],.0138,.0156,.0003));
    }
    out.push(piece('RACK_DIALS',dials,'lead',{ crease:30 }),piece('RACK_DIAL_MARKS',points,'mint',glows));
    out.push(piece('RACK_SWITCH',[tile(on3(face_),[.276,-.034,.318,.002],-.002,.0040,.0012),tile(on3(chain(turn('x',7),move(.297,-.016,.0030),face_)),[-.0150,-.0125,.0150,.0125],-.002,.0070,.0014)],'glossBlack'));
    if (near) out.push(piece('RACK_BOLTS',heads,'steel'),piece('RACK_STICKERS',[printed('rack',.0600,.0254,chain(move(.205,.030,.0020),face_)),printed('switchLabel',.0500,.0160,chain(move(.297,.026,.0020),face_))],'paint'));
    return out;
  }

  return { build({ detail='near' }={}) {
    return [dashboard,steering,seats,consoleParts,doors,room].flatMap(make=>make(detail));
  } };
}
module.exports = interior;
