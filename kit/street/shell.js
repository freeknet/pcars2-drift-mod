// Side panels, roof skin, wide arches, vents, skirts, bonnet, boot lid and underside of both cars.
'use strict';
const S = require('../delorean/textures/shapes');
const { Shape, curve, range, sheet, mix, lerp, clamp, smooth, loft, add: plus, sub, mul, cross, dot, unit } = S;
const { greenhouse, fuller, bolt, follow, finer, HANDLE, MINT } = require('./cabin');
const { sideUV, hoodUV, decal } = require('./paint');
const { pierce } = require('./supra/front');

// Wheel openings: from the hub to the edge, ahead of the wheel, behind it and above it.
const ARCH = {
  supra: { front:[.398,.36,.361], rear:[.371,.354,.367] },
  eclipse: { front:[.38,.38,.345], rear:[.39,.388,.366] }
};
// The arches that are bolted (Tidebreaker) or moulded (Static) onto the body. The first number runs round the opening:
// -1 to 0 is the leg ahead of the wheel, 0 to 1 the arc, 1 to 2 the leg behind it. Then the width of the
// arch and how far it stands out. At the Tidebreaker the width climbs slowly to a crest and falls steeply, like its waves.
const FLARES = {
  supra: {
    front: { low:[.19,.245], crest:5, rows:[[-1,.030,.004],[-.6,.038,.013],[0,.046,.021],[.3,.055,.027],[.5,.071,.031],[.70,.106,.034],[.79,.070,.032],[.9,.056,.030],[1,.052,.029],[2,.050,.028]] },
    rear: { low:[.288,.205], crest:5, rows:[[-1,.060,.030],[-.45,.090,.036],[0,.098,.038],[.3,.082,.038],[.5,.082,.038],[.70,.112,.039],[.79,.076,.037],[.9,.062,.034],[1,.055,.030],[1.5,.044,.018],[2,.030,.004]], slot:[-.62,.34] }
  },
  eclipse: {
    front: { low:[.20,.212], rows:[[-1,.040,0],[-.4,.062,.012],[0,.070,.019],[.5,.076,.024],[1,.070,.022],[2,.060,.018]] },
    rear: { low:[.212,.20], rows:[[-1,.060,.018],[0,.070,.024],[.5,.080,.030],[1,.074,.025],[1.5,.062,.013],[2,.044,0]] }
  }
};
const DOORS = {
  supra: {
    front: [[-.483,.878],[-.497,.8755],[-.52,.86],[-.568,.811],[-.605,.749],[-.621,.675],[-.626,.577],[-.615,.478],[-.59,.39],[-.553,.33]],
    rear: [[.642,.91],[.652,.89],[.685,.851],[.717,.766],[.723,.667],[.712,.58],[.69,.52],[.665,.46],[.64,.41],[.612,.372]],
    foot: [[-.553,.33],[-.535,.318],[-.50,.313],[.10,.322],[.50,.342],[.585,.353],[.612,.372]]
  },
  eclipse: {
    front: [[-.7,.828],[-.722,.79],[-.748,.73],[-.759,.67],[-.759,.568],[-.757,.477],[-.75,.393],[-.738,.32],[-.722,.283]],
    rear: [[.527,.888],[.534,.83],[.537,.77],[.532,.677],[.519,.595],[.498,.49],[.477,.40],[.455,.335],[.432,.303]],
    foot: [[-.722,.283],[-.705,.270],[-.67,.265],[.10,.272],[.36,.278],[.41,.285],[.432,.303]]
  }
};
const RAD = Math.PI/180;
// Lacquered carbon with a visible weave, see woven() in paint.js.
const CARBON = 'carbon', GRAPHITE = 'lead';

// Corners of a lit shape carry their own normal: x y z nx ny nz. So a cut through a panel leaves the light on it as it was.
function lit(shape, crease = 48) {
  const limit = Math.cos(crease*RAD), at = new Map(), faces = [], key = p => `${Math.round(p[0]*1e6)},${Math.round(p[1]*1e6)},${Math.round(p[2]*1e6)}`;
  for (const t of shape.t) {
    const g = cross(sub(t[1],t[0]),sub(t[2],t[0])), l = Math.hypot(...g), k = t.slice(0,3).map(key);
    if (!(l > 1e-10) || k[0] === k[1] || k[1] === k[2] || k[0] === k[2]) continue;
    const n = mul(g,1/l);
    faces.push({ t, n, k });
    for (let i = 0; i < 3; i++) {
      const e = unit(sub(t[(i+1)%3],t[i])), h = unit(sub(t[(i+2)%3],t[i])), list = at.get(k[i]) || [];
      list.push([n,Math.acos(clamp(dot(e,h),-1,1))]); at.set(k[i],list);
    }
  }
  const out = new Shape();
  out.t = faces.map(({ t, n, k }) => [...k.map((q,i) => {
    let m = [0,0,0];
    for (const [o,w] of at.get(q)) if (dot(o,n) > limit) m = plus(m,mul(o,w));
    return [t[i][0],t[i][1],t[i][2],...unit(m)];
  }),...t.slice(3)]);
  return out;
}
const across = shape => { const o = new Shape(), flip = ([x,y,z,a,b,c]) => [-x,y,z,-a,b,c]; o.t = shape.t.map(([a,b,c,p,q,r]) => [flip(a),flip(c),flip(b),p,r,q]); return o; };
// Says which picture a shape gets. The number travels with the corners through every cut.
const UVS = [sideUV, () => [.5,.5], p => decal('roof',.5+p[0]/.847,(p[2]-.147)/.526), p => sideUV([p[0],Math.min(p[1],1.17),p[2]]), p => decal('roof',.5+p[0]/1.30,(p[2]+.05)/.88)], [SIDE,PLAIN,ROOF,HIGH,WAVE] = [0,1,2,3,4]; // WAVE: the roof of Tidebreaker from glass to glass
const mark = (shape, k) => { for (const t of shape.t) t[3] = t[4] = t[5] = [k]; return shape; };
// A lit shape as arrays for add().
function packed(shape, uv = (p,k) => UVS[k](p)) {
  const out = { positions:[], normals:[], uvs:[], indices:[] }, made = new Map();
  for (const t of shape.t) {
    if (Math.hypot(...cross(sub(t[1],t[0]),sub(t[2],t[0]))) < 1e-10) continue;
    for (let i = 0; i < 3; i++) {
      const p = t[i], n = unit(p.slice(3)), k = t[3+i] ? Math.round(t[3+i][0]) : 0, id = [...p.slice(0,3).map(v => Math.round(v*1e6)),...n.map(v => Math.round(v*400)),k].join();
      let v = made.get(id);
      if (v === undefined) { made.set(id,v = out.positions.length/3); out.positions.push(p[0],p[1],p[2]); out.normals.push(...n); out.uvs.push(...uv(p,k)); }
      out.indices.push(v);
    }
  }
  return out;
}

module.exports = plain => {
  const shape = fuller(plain);
  const { supra, data, nose, tail, pair, line, at, flank, shoulder, hood, add } = shape;
  const id = supra ? 'supra' : 'eclipse', G = greenhouse(shape);
  // front.js and rear.js of each car cut the room for bumpers and lamps out of these panels.
  const cut = s => plain.cut ? plain.cut(s) : s;
  const both = list => pair(new Shape().add(list));
  const flat = (name, geometry, ...rest) => shape.add(name,cut(new Shape().add(geometry)),...rest);
  const base = supra ? .148 : .155, waist = supra ? .17 : .16; // lowest edge of the side beside the bumpers, and under the skirts

  // ---- the side as a surface: from the lowest edge to the edge of bonnet and glass
  const share = [0,.05,.11,.17,.24,.31,.38,.45,.52,.585,.645,.70,.75,.80,.845,.885,.92,.95,.975,1];
  const DROP = { near:[], mid:[1,3,5,7,9,11,13,15,17], far:[1,2,3,5,6,7,9,10,11,13,14,15,17,18] };
  const footOf = z => Math.abs(z) < 1.03 ? waist : base;
  const sideRow = (z, y0, columns) => columns.map(t => { const y = lerp(y0 || footOf(z),at(z)[2],t); return [flank(z,y),y,z]; });
  // Place on the side at any height, up to the edge of the glass.
  function sideAt(z, y) {
    if (y <= at(z)[2]) return [flank(z,y),y,z];
    const arc = shoulder(z), i = arc.findIndex(p => p[1] >= y);
    if (i < 0) return arc.at(-1);
    const a = arc[Math.max(0,i-1)], b = arc[Math.max(1,i)];
    return mix(a,b,clamp((y-a[1])/(b[1]-a[1]),0,1));
  }
  const outward = (f, u, v, d = 2e-3) => { const n = unit(cross(sub(f(u+d,v),f(u-d,v)),sub(f(u,v+d),f(u,v-d)))); return n[0] < 0 ? mul(n,-1) : n; };
  const lay = (z, y, h = 0) => plus(sideAt(z,y),mul(outward(sideAt,z,y),h));

  // ---- small tools for things that lie on the side. Outlines are closed and given as [z, y].
  const grow = (path, d) => d ? S.inset(path,-d) : path;
  // Rings round an outline: how far outside it, and how high over the skin. A height can depend on the place.
  const collar = (path, rows, on = lay) => loft(rows.map(([d,h]) => grow(path,d).map(([z,y],i) => on(z,y,h.call ? h(...path[i]) : h))),{ caps:false }).facing([1,.15,0]);
  const lid = (path, h, on = lay) => { const s = new Shape(), p = path.map(([z,y]) => on(z,y,h.call ? h(z,y) : h)); for (const [a,b,c] of S.triangles(path)) s.tri(p[a],p[b],p[c]); return s.facing([1,.15,0]); };
  // The walls of a hole and its floor.
  function pocket(rim, depth, on = lay) {
    const path = grow(rim,.0028); // clear of the frame, which lines the first millimetres of the hole
    const mid = path.reduce((q,p) => [q[0]+p[0]/path.length,q[1]+p[1]/path.length],[0,0]), heart = on(...mid,0);
    const wall = loft([path.map(([z,y]) => on(z,y,.0004)),path.map(([z,y]) => on(z,y,-depth(z,y)*.5)),path.map(([z,y]) => on(z,y,-depth(z,y)))],{ caps:false }).facing(p => [0,heart[1]-p[1],heart[2]-p[2]]);
    return [wall,lid(path,(z,y) => -depth(z,y),on)];
  }
  const holeIn = path => [1,-1].map(k => ({ path, flat:p => [p[2],p[1]], near:p => p[0]*k > .55 }));

  // ---- shut lines
  // Rows of points across a line on the skin: `cuts` are pairs of way across and height.
  const beside = (points, normals, cuts) => points.map((p,i) => {
    const N = normals[i], along = sub(points[Math.min(points.length-1,i+1)],points[Math.max(0,i-1)]), c = unit(cross(N,along));
    return cuts.map(([s,h]) => plus(p,plus(mul(c,s),mul(N,h))));
  });
  const track = (...a) => loft(beside(...a),{ closed:false }), GAP = .0042;
  // The outline that is cut out of the skin for such a line, as it looks in the flat.
  const slotOf = (points, normals, flat) => { const r = beside(points,normals,[[GAP/2,0],[-GAP/2,0]]); return [...r.map(p => flat(p[0])),...r.map(p => flat(p[1])).reverse()]; };
  // Near by the gap is a real slot with painted edges and a dark floor. Further away a dark line on the skin does the same.
  function gap(points, normals, near) {
    const up = normals[Math.floor(normals.length/2)], w = GAP/2;
    if (!near) return { dark:track(points,normals,[[-w,-.0012],[0,.0022],[w,-.0012]]).facing(up) };
    // Both edges look at each other. The first triangle tells the way for the whole strip, because a line may run in a circle.
    const edge = k => {
      const s = track(points,normals,[[k*(w+.0003),-.0005],[k*(w+.0001),-.0045]]), [a,b,c] = s.t[0], way = mul(cross(normals[0],sub(points[1],points[0])),-k);
      return dot(cross(sub(b,a),sub(c,a)),way) < 0 ? s.flip() : s;
    };
    return { dark:track(points,normals,[[-w-.0003,-.0044],[-w,-.0095],[w,-.0095],[w+.0003,-.0044]]).facing(up), edges:[edge(1),edge(-1)] };
  }

  // ---- wide arches
  // The side without its lean to the sill, so that the legs of an arch hang straight down.
  function upright(z, y) {
    if (y >= .52) return sideAt(z,y);
    const x = flank(z,.46)-.02*(.46-Math.min(y,.46));
    return [y > .30 ? lerp(x,flank(z,y),smooth(.32,.52,y)) : x,y,z];
  }
  function flare(end, a, detail) {
    const near = detail === 'near', far = detail === 'far', many = (p,q,r) => near ? p : far ? r : q;
    const F = FLARES[id][end], rows = F.rows, k = F.crest;
    // Soft lines on both sides of the crest, the crest itself stays a corner.
    const soft = k ? [...curve(rows.slice(0,k+1),8),...curve(rows.slice(k),8).slice(1)] : curve(rows,8), W = follow(soft.map(r => [r[0],r[1]])), H = follow(soft.map(r => [r[0],r[2]]));
    const { w } = a, [f,b,c] = ARCH[id][end], [low0,low1] = F.low;
    // One place on the edge of the opening, with the way out in the plane of the side.
    const edge = v => {
      if (v < 0) return { z:a.a, y:lerp(w.y,low0,-v), out:[-1,0], v };
      if (v > 1) return { z:a.b, y:lerp(w.y,low1,v-1), out:[1,0], v };
      const t = Math.PI*v, r = t < Math.PI/2 ? f : b, l = Math.hypot(Math.cos(t)/r,Math.sin(t)/c);
      return { z:w.z-r*Math.cos(t), y:w.y+c*Math.sin(t), out:[-Math.cos(t)/r/l,Math.sin(t)/c/l], v };
    };
    // Slim air inlet in the arch, like a blade: it opens quickly at the foot and closes slowly to the top.
    const flange = w => Math.min(.022,.42*w), open = v => F.slot ? .050*smooth(F.slot[0],F.slot[0]+.16,v)*smooth(F.slot[1],F.slot[1]-.42,v) : 0;
    const slot = v => { const k = W(v)-flange(W(v)), s = open(v), c = lerp(k*.72,k*.70,Math.min(1,s/.02)); return [c-s/2,Math.min(c+s/2,k+.004)]; };
    // A point of the arch: u away from the opening, h over the side.
    const put = (e, u, h, bare) => {
      const z = e.z+e.out[0]*u, y = e.y+e.out[1]*u, p = upright(z,y), n = outward(upright,z,y), q = plus(p,mul(n,h));
      return bare ? { p:q, n, out:unit([0,e.out[1],e.out[0]]) } : q;
    };
    // How deep the skin lies behind the upright wall.
    const sunk = (e, u) => { const z = e.z+e.out[0]*u, y = e.y+e.out[1]*u; return y > .52 ? .006 : upright(z,y)[0]-flank(z,Math.max(y,.17))+.006; };
    const stops = [...new Set([...range(many(9,5,3),(i,n) => -1+i/n),...range(many(49,25,13),(i,n) => i/(n-1)),...range(many(9,5,3),(i,n) => 1+(i+1)/n),...(far ? [] : [...rows.map(r => r[0]),...(F.slot ? range(many(15,9),(i,n) => lerp(...F.slot,i/(n-1))) : [])])])].sort((p,q) => p-q).filter((v,i,l) => !i || v-l[i-1] > .004);
    return { F, W, H, edge, open, slot, flange, put, sunk, stops, near, far, many };
  }

  // Tidebreaker: a flat flange with bolts, a steep face with an edge on it and a rolled lip at the tyre.
  function boltedArch(end, a, detail) {
    const { F, W, H, edge, open, slot, flange, put, sunk, stops, near, far } = flare(end,a,detail), deep = -.030;
    // Two strips side by side: the face from the tyre to the inlet, and the foot from there to the flange.
    // Where there is no inlet they meet in one line on the steep part.
    const wallAt = v => { const h = H(v), k = W(v)-flange(W(v)); return follow([[0,h],[.004,h],[k*.44,h*.94],[k*.50,h*.90],[k*.82,h*.36],[k*.97,.0092],[k+.002,.0068]]); };
    const section = v => {
      const e = edge(v), w = W(v), h = H(v), k = w-flange(w), [i,o] = slot(v), L = Math.min(1,open(v)/.012), wall = wallAt(v);
      const face = [[-.005,-.030],[-.006,h*.5],[-.006,h-.005],[-.0046,h-.0016],[-.001,h],[.004,h],...[Math.min(k*.44,i*.86),Math.min(k*.50,i*.95),i].map(u => [u,wall(u)]),[i+.0014*L,wall(i)-.0014*L],[i+.0014*L,wall(i)-.006*L]];
      const foot = [[o-.0012*L,wall(o)-.005*L],[o-.0012*L,wall(o)-.0010*L],[o,wall(o)],...[Math.max(k*.82,o+.0004),Math.max(k*.97,o+.0008),Math.max(k+.002,o+.0012)].map(u => [u,wall(u)]),[w-.0022,.0060],[w-.0004,.0050],[w,.0036],[w,-sunk(e,w)]];
      const some = (rows, mid, few) => (near ? rows : rows.filter((_,j) => (far ? few : mid).includes(j))).map(q => put(e,...q));
      return [some(face,[0,2,3,4,7,8,10],[0,2,4,7,8]),some(foot,[0,2,3,5,7,8,9],[2,5,8,9])];
    };
    const skin = new Shape(), rows = stops.map(section);
    for (const i of [0,1]) skin.add(loft(rows.map(r => r[i]),{ closed:false }).facing([1,.2,0]));
    // Both ends are closed, so nobody looks behind the arch.
    for (const q of [rows[0],rows.at(-1)]) { const r = q.flat(), s = loft([r,r.map(p => [Math.min(p[0],flank(p[2],Math.max(.17,p[1]))-.004),p[1],p[2]])],{ closed:false }); skin.add(s.facing([0,-1,0])); }
    const out = { skin, seal:null, dark:null, heads:[], washers:[], blade:null };
    // Ahead of the front wheel the bumper stands further out than the side of the body, the more the lower. There the
    // seal is lifted onto it: [height, by how much], measured on the bumper of supra/front.js.
    const lift = follow([[.190,.0550],[.206,.0473],[.236,.0345],[.251,.0302],[.266,.0248],[.295,.0168],[.325,.0101],[.352,.0056],[.379,.0027],[.406,.0011],[.440,.0001],[.47,0]]);
    out.seal = loft(stops.map(v => { const e = edge(v), w = W(v)-.001, up = end === 'front' && v < .3 ? lift(clamp(put(e,w,0)[1],.19,.47)) : 0; return [[w,-.002],[w+.0012,.0022],[w+.0032,.0022],[w+.0044,-.002]].map(([u,h]) => put(e,u,h-(sunk(e,w)-.006)+up)); }),{ closed:false }).facing([1,.2,0]);
    if (F.slot) {
      // The duct behind the inlet: deep at the tyre side, and a ramp up to the door.
      const some = stops.filter((v,i) => [i-1,i,i+1].some(j => stops[j] !== undefined && open(stops[j]) > 1e-4)), room = v => { const e = edge(v), [i,o] = slot(v), y = wallAt(v), t = Math.min(1,open(v)/.03), h = y(i)-.0055; return [[i-.0008,h],[i-.0010,lerp(h-.004,deep,t)],[lerp(i,o,.45),lerp(h-.006,deep,t)],[o+.0010,y(o)-.0046]].map(q => put(e,...q)); };
      out.dark = loft(some.map(room),{ closed:false }).facing([1,.2,0]);
      if (!far) { // a copper blade along the middle of the inlet splits the air
        const vs = range(near ? 22 : 9,(i,n) => lerp(F.slot[0]+.06,F.slot[1]-.10,i/(n-1)));
        out.blade = loft(vs.map(v => { const e = edge(v), h = H(v), [i,o] = slot(v), m = lerp(i,o,.52), t = Math.min(.0016,(o-i)*.06), top = Math.min(h*.62,lerp(-.01,h*.62,open(v)/.022)); return [[m-t,-.028],[m-t,top-.0012],[m-t*.3,top],[m+t*.3,top],[m+t,top-.0012],[m+t,-.028]].map(([u,q]) => put(e,u+(q+.028)*.16,q)); }));
      }
      // The side panel under the inlet gets a hole of the same outline.
      const free = range(24,(i,n) => lerp(F.slot[0]+.09,F.slot[1]-.12,i/(n-1))), flat2 = (v,u) => { const e = edge(v); return [e.z+e.out[0]*u,e.y+e.out[1]*u]; };
      out.hole = S.ccw([...free.map(v => flat2(v,slot(v)[0]+.0022)),...free.map(v => flat2(v,slot(v)[1]-.0022)).reverse()]);
    }
    if (!far) { // bolts along the middle of the flange, always at the same distance
      const fine = range(400,i => lerp(...(F.slot ? [.30,1.86] : [-.86,1.42]),i/399)), way = [0], spot = v => put(edge(v),W(v)-flange(W(v))*.5,.0064,true);
      fine.forEach((v,i) => { if (i) way.push(way[i-1]+Math.hypot(...sub(spot(v).p,spot(fine[i-1]).p))); });
      const count = Math.round(way.at(-1)/.078);
      for (let i = 0; i <= count; i++) {
        const v = fine[Math.max(0,way.findIndex(l => l >= way.at(-1)*i/count-1e-9))];
        const { p, n } = spot(v), b = bolt(p,n,.0068,near);
        out.heads.push(b.head); out.washers.push(b.washer);
      }
    }
    return out;
  }
  // Static: one round swelling. It runs out into the side without an edge, so its light is that of the side there.
  // It ends where it meets the side, and the side is cut away below it, so the two never lie close together.
  function smoothArch(end, a, detail) {
    const { W, H, edge, put, stops, many } = flare(end,a,detail), r = .009, n = many(11,7,4);
    const back = (e, u) => { const z = e.z+e.out[0]*u, y = e.y+e.out[1]*u; return Math.max(0,upright(z,y)[0]-flank(z,Math.max(.17,y))); };
    // Height over the side at t, and the place where it has fallen to a given height.
    const rise = (e, h, t) => h*(.5+.5*Math.cos(Math.PI*t))-(.0010+.0022*smooth(.44,.30,e.y))*t*t;
    const meets = (e, h, least) => { let lo = .5, hi = 1; if (rise(e,h,lo) < least) return lo; for (let k = 0; k < 24; k++) { const m = (lo+hi)/2; if (rise(e,h,m) > least) lo = m; else hi = m; } return lo; };
    const section = v => {
      const e = edge(v), w = W(v), h = H(v), R = Math.min(r,h*.9+.001), wide = w-.003, rows = [[-.006,-.030,-90],[-.006,h-R-.002,-90]];
      for (const d of many([-60,-30],[-45],[])) rows.push([-.006+R*(1-Math.cos((90+d)*RAD)),h-R+R*Math.sin((90+d)*RAD),d]);
      // Near the sill the side falls back under the upright arch, so the arch leans back to it on its way out.
      const last = meets(e,h,.0004), lean = t => smooth(.15,last,t);
      for (let i = 0; i <= n; i++) {
        const t = last*i/n, u = -.006+R+wide*t, fall = back(e,u)*(lean(Math.min(1,t+.01))-lean(Math.max(0,t-.01)))/.02;
        rows.push([u,rise(e,h,t),Math.atan((h*Math.PI/2*Math.sin(Math.PI*t)+fall)/wide)/RAD*smooth(last,.70*last,t),back(e,u)*lean(t)]);
      }
      rows.push([rows.at(-1)[0]+.010,-.012,0,back(e,rows.at(-1)[0]+.010)]);
      return rows.map(([u,q,d,fall = 0]) => { const { p, n:N, out } = put(e,u,q,true); return [p[0]-fall,p[1],p[2],...unit(plus(mul(N,Math.cos(d*RAD)),mul(out,Math.sin(d*RAD))))]; });
    };
    const grid = stops.map(section), s = new Shape();
    for (let i = 0; i < grid.length-1; i++) for (let j = 0; j < grid[i].length-1; j++) {
      const face = new Shape().quad(grid[i][j],grid[i][j+1],grid[i+1][j+1],grid[i+1][j]);
      s.add(mark(face,j ? SIDE : PLAIN)); // the wall at the tyre has no picture, it would be drawn out into stripes there
    }
    // The outline of the side that is cut away, from beside the wheel opening to right before the end of the arch.
    let hole;
    if (detail !== 'far') {
      const least = many(.0009,.0018), free = stops.filter((v,i) => i%2 === 0 && v > -.97 && v < 1.97 && H(v) > .009), flat2 = (v,u) => { const e = edge(v); return [e.z+e.out[0]*u,e.y+e.out[1]*u]; };
      hole = S.ccw([...free.map(v => flat2(v,.010)),...free.map(v => { const h = H(v), R = Math.min(r,h*.9+.001); return flat2(v,-.006+R+(W(v)-.003)*meets(edge(v),h,least)); }).reverse()]);
    }
    // The gap between bumper and wing runs on over the front arch, always at the same height.
    let seam = null;
    if (a.w.z < 0) {
      const at = j => { let lo = 0, hi = .5; for (let k = 0; k < 24; k++) { const m = (lo+hi)/2; if (section(m)[j][1] < .507) lo = m; else hi = m; } return section((lo+hi)/2)[j]; };
      const way = range(grid[0].length-2,j => at(j+1)), halfWide = .0011;
      const past = v => { const e = edge(v), u = -.006+Math.min(r,H(v)*.9+.001)+W(v)-.003+.016, { p, n:N } = put(e,u,-.0001,true); return [p[0]-back(e,u),p[1],p[2],...N]; };
      let lo = 0, hi = .5; for (let k = 0; k < 24; k++) { const m = (lo+hi)/2; if (past(m)[1] < .507) lo = m; else hi = m; }
      way.push(past((lo+hi)/2)); // on to the gap of the bumper, which ends beside the arch
      seam = loft(way.map((p,j) => {
        const q = way[Math.max(0,j-1)], r = way[Math.min(way.length-1,j+1)], N = p.slice(3,6), T = unit(cross(N,[r[0]-q[0],r[1]-q[1],r[2]-q[2]])), P = p.slice(0,3);
        return [[-1,-.0010],[-1,.0005],[1,.0005],[1,-.0010]].map(([k,h]) => plus(plus(P,mul(T,k*halfWide)),mul(N,h)));
      }),{ closed:false }).facing([1,.2,0]);
    }
    return { skin:s.facing([1,.2,0]), seam, hole };
  }

  // ---- vents behind the front wheel: outline, and how far a place lies from the front edge (0) to the rear edge (1)
  const slanted = ([z0,y0],[z1,y1],wide,r) => { // from the upper to the lower front corner
    const zf = y => lerp(z0,z1,(y0-y)/(y0-y1));
    return { path:finer(S.rounded([[z0,y0,r],[z0+wide,y0+.014,r],[z1+wide*.86,y1,r],[z1,y1,r]],3)), back:(z,y) => clamp((z-zf(y))/(wide*.93),0,1), zf, y0, y1, wide };
  };
  const VENTS = supra ? [slanted([-.896,.640],[-.812,.395],.062,.007),slanted([-.795,.662],[-.722,.450],.058,.007)]
    : [[-.932,-.800,.672],[-.900,-.800,.640],[-.868,-.800,.608]].map(([a,b,y]) => ({ path:finer(S.roundRect(b-a,.0165,.0075,4).map(([u,v]) => [(a+b)/2+u,y+v])), back:z => clamp((z-a)/(b-a),0,1), a, b, y }));

  function vents(detail) {
    const near = detail === 'near', far = detail === 'far', frame = [], dark = [], slats = [], wires = [], heads = [], washers = [];
    for (const full of VENTS) {
      const v = near ? full : { ...full, path:full.path.filter((_,i) => i%2 === 0) }; // half the corners are enough from further away
      if (supra) {
        // The front edge stands up like a small hood and pulls the air out of the wheel house.
        const hood = (z,y) => .011*smooth(.55,0,v.back(z,y));
        frame.push(collar(v.path,far ? [[.010,-.001],[.008,(z,y) => .0034+hood(z,y)],[0,(z,y) => .003+hood(z,y)],[0,-.003]]
          : [[.0105,-.0015],[.0102,(z,y) => .0022+.8*hood(z,y)],[.0085,(z,y) => .0036+hood(z,y)],[.0015,(z,y) => .0040+hood(z,y)],[0,(z,y) => .0030+.95*hood(z,y)],[0,-.004]]));
        dark.push(...pocket(v.path,(z,y) => lerp(.052,.007,v.back(z,y))));
        if (far) continue;
        const n = Math.round((v.y0-v.y1)/.048);
        for (let i = 0; i < n; i++) { // slats across the hole, each one leans to the rear
          const y = lerp(v.y1,v.y0,(i+.62)/n), z = v.zf(y)-.001, rows = range(near ? 5 : 3,(k,m) => { const t = k/(m-1), q = z+v.wide*1.0*t, h = lerp(.004,-.0045,t), d = lerp(.030,.004,t), Y = y+.010*t; return [lay(q,Y,h),lay(q,Y-.0022,h),lay(q,Y-.012,h-d),lay(q,Y-.0098,h-d)]; });
          slats.push(loft(rows));
        }
        if (near) for (const way of [1,-1]) for (let c = v.y1-.05; c < v.y0+.05; c += .0135) { // crossed wires behind them, they run on under the frame
          const low = v.y1-.003, high = t => v.y0+.003+.014*t, y = t => c+way*.048*t, wide = y => v.wide*lerp(1,.86,(v.y0-y)/(v.y0-v.y1)), inside = range(25,i => i/24).filter(t => y(t) > low && y(t) < high(t));
          if (inside.length < 3) continue;
          const ends_ = [inside[0],inside.at(-1)], w = .0010;
          wires.push(sheet(ends_.map(t => [[-w,-.0012],[0,0],[w,-.0012]].map(([o,h]) => lay(v.zf(y(t))+wide(y(t))*lerp(-.055,1.055,t),y(t)+o,lerp(-.0335,-.0052,t)+h+way*.0006))),{ out:[1,0,0] }));
        }
        if (near) for (const b of [[[0,v.y0-.0045],[0,v.y1+.0045]],[[0,v.y0-.0045],[1,v.y0+.0095]]]) { // a flat strip holds the wires in front and at the top
          const strip = range(5,i => mix(b[0],b[1],i/4)), top = b[1][0], spot = ([t,y],o) => lay(v.zf(y)+v.wide*lerp(-.03,1.03,t)+(top ? 0 : o),y-(top ? o : 0),lerp(-.0318,-.0036,t));
          wires.push(sheet(strip.map(q => [spot(q,0),spot(q,.0032)]),{ out:[1,0,0] }));
        }
        if (near) for (const [y,k] of [[v.y0-.02,-.0052],[v.y1+.02,-.0052],[(v.y0+v.y1)/2,-.0052]]) { const z = v.zf(y)+v.wide*lerp(1,.90,(v.y0-y)/(v.y0-v.y1))-k, b = bolt(lay(z,y,.0036),outward(sideAt,z,y),.0032,false); heads.push(b.head); }
      } else {
        frame.push(collar(v.path,far ? [[.005,-.001],[.004,.0026],[0,.002],[0,-.003]] : [[.0056,-.0014],[.0053,.0016],[.0040,.0028],[.0012,.0028],[0,.0016],[0,-.004]]));
        dark.push(...pocket(v.path,z => lerp(.036,.005,v.back(z))));
      }
    }
    flat('FENDER_VENTS',both(frame),supra ? CARBON : GRAPHITE,null,{ crease:40 });
    flat('FENDER_DUCTS',both(dark),'dark');
    if (slats.length) flat('FENDER_SLATS',both(slats),'copper',null,{ crease:30 });
    if (wires.length) flat('FENDER_MESH',both(wires),'alloy');
    if (heads.length) flat('FENDER_RIVETS',both(heads),'steel');
  }

  // ---- skirts, bolted under the doors from arch to arch
  const STRIP = supra ? { // upper edge and step as [z, y]. Both climb slowly and fall steeply.
    top:follow([[-.93,.262],[-.3,.257],[.34,.260],[.56,.290],[.735,.338],[.765,.338],[.815,.302],[.93,.300]]), step:follow([[-.93,.186],[0,.196],[.5,.222],[.72,.250],[.75,.250],[.80,.200],[.93,.198]])
  } : { top:follow([[-.93,.238],[.93,.242]]) };
  const BARS = [.115,.045,.085,.030,.145,.060,.030,.100,.045,.130,.030,.075,.110,.040]; // lengths of the bars in the skirt of the Static
  function skirts(detail, wheels) {
    const near = detail === 'near', far = detail === 'far', z0 = wheels[0].b+.003, z1 = wheels[1].a-.003;
    const ends = z => Math.max(smooth(z0+.13,z0+.02,z),smooth(z1-.13,z1-.02,z));
    // At both ends the skirt stands wider than the arch and takes its foot in.
    const X = z => upright(z,.44)[0]+lerp(supra ? .011 : .010,supra ? (z < 0 ? .031 : .033) : .027,ends(z));
    const bars = []; let at0 = z0+.105;
    if (!supra) for (let i = 0; at0+BARS[i%BARS.length] < z1-.10; i++) { bars.push([at0,at0+BARS[i%BARS.length]]); at0 += BARS[i%BARS.length]+.026; }
    const steps = far ? 12 : near ? 56 : 26, zs = [...range(steps,(i,n) => lerp(z0,z1,i/(n-1))),...(supra ? [.56,.735,.765,.815] : far ? [] : bars.flat())].sort((a,b) => a-b).filter((z,i,l) => !i || z-l[i-1] > .003 || bars.flat().includes(z));
    const top = STRIP.top, mid = z => lerp(top(z)-(supra ? .046 : .034),top(z)-.007,ends(z));
    const section = z => {
      const y = top(z), b = flank(z,y), x = X(z), m = mid(z), half = [lerp(b+.005,x,.55),lerp(y,m,.42)];
      if (supra) { const s = STRIP.step(z);
        return [[.70,y-.02],[b-.006,y-.002],[b+.002,y],[b+.005,y-.0014],half,[x-.004,m+.0032],[x-.0006,m-.0006],[x+.001,s+.006],[x+.0002,s+.0014],[x-.003,s],[x-.014,s-.0012],[x-.016,s-.010],[x-.009,.176],[x-.0105,.162],[x-.017,.155],[.70,.154]]; }
      return [[.70,y-.02],[b-.006,y-.002],[b+.002,y],[b+.005,y-.0016],half,[x-.0035,m+.004],[x,m-.007],[x+.0006,.186],[x,BAR[1]],[x-.0015,BAR[0]],[x-.006,.149],[x-.014,.142],[x-.024,.139],[.70,.138]];
    };
    const BAR = [.160,.177], hollow = z => !supra && !far && bars.some(([a,b]) => z > a && z < b);
    const rows = zs.map(z => section(z).map(([x,y]) => [x,y,z])), skin = loft(rows,{ caps:[true,true] });
    if (!supra && !far) { // the bars are holes in the lower part: leave out these faces, then line each hole
      const [i0,i1] = [8,9], inBar = t => { const m = mul(plus(plus(t[0],t[1]),t[2]),1/3); return hollow(m[2]) && m[1] > BAR[0]-1e-4 && m[1] < BAR[1]+1e-4 && m[0] > .80; };
      skin.t = skin.t.filter(t => !inBar(t));
      const lining = new Shape(), light = [];
      for (const [a,b] of bars) {
        const line = zs.filter(z => z >= a-1e-9 && z <= b+1e-9), p = z => { const s = section(z); return [[...s[i0],z],[...s[i1],z]]; }, deep = .016;
        lining.add(sheet(line.map(z => { const [u] = p(z); return [u,[u[0]-deep,u[1],z]]; }),{ out:[0,-1,0] }),sheet(line.map(z => { const [,l] = p(z); return [l,[l[0]-deep,l[1],z]]; }),{ out:[0,1,0] }));
        for (const [z,d] of [[a,1],[b,-1]]) { const [u,l] = p(z); lining.add(new Shape().quad(u,l,[l[0]-deep,l[1],z],[u[0]-deep,u[1],z]).facing([0,0,d])); }
        light.push(sheet([a,b].map(z => { const [u,l] = p(z); return [[u[0]-deep,u[1],z],[l[0]-deep,l[1],z]]; }),{ out:[1,0,0] }));
      }
      skin.add(lining);
      add('SKIRT_BARS',both(light),'paint',() => MINT);
    }
    flat('SKIRTS',pair(skin),supra ? CARBON : GRAPHITE,null,{ crease:supra ? 34 : 42 });
    if (!supra) { if (far) add('SKIRT_BARS',pair(sheet([z0+.1,z1-.1].map(z => [[X(z)+.0025,BAR[1]-.004,z],[X(z)+.0010,BAR[0]+.004,z]]),{ out:[1,0,0] })),'paint',() => MINT); return; }

    // The flat blade under the step. It grows wider to the rear and ends steeply.
    const edge = z => X(z)+.010+.032*smooth(-.9,.72,z)*smooth(.885,.80,z)-.010*smooth(-.80,-.91,z);
    const blade = loft([...zs.filter(z => z > z0+.012 && z < z1-.012),...(far ? [] : [.84,.86])].sort((a,b) => a-b).map(z => { const x = edge(z); return [[.70,.1530],[x-.0018,.1530],[x,.1516],[x,.1494],[x-.0018,.1480],[.70,.1480]].map(([p,q]) => [p,q,z]); }));
    // Upright winglets on its rear end, each one higher than the one before.
    const fins = [], heads = [], washers = [];
    for (const [z,long,high] of [[.355,.134,.042],[.500,.144,.056],[.655,.154,.072]]) {
      const x = q => edge(q)-.0065, shapeOf = S.rounded([[z,.1525,0],[z+long*.80,.1525+high,.007],[z+long*.88,.1525+high*.97,.005],[z+long,.1525,0]],far ? 1 : 3);
      fins.push(S.plate(shapeOf,.0042,far ? {} : { bevel:.0012, place:([q,y,d]) => [x(q)+d-.0042,y,q] }));
      if (far) fins[fins.length-1] = S.plate(shapeOf,.0042,{ place:([q,y,d]) => [x(q)+d-.0042,y,q] });
      else fins.push(S.box(.016,.0026,long*.46,{ bevel:.0009, place:([a,b,c]) => [x(z+long*.55)-.010+a,.1540+b,z+long*.55+c] }));
      if (!far) for (const k of [.40,.70]) { const b = bolt([x(z+long*k)-.0115,.1552,z+long*k],[0,1,0],.0036,near); heads.push(b.head); washers.push(b.washer); }
    }
    flat('SKIRT_BLADES',pair(blade),CARBON,null,{ crease:34 });
    // A copper strip over its edge, like the one round the splitter.
    const strip = [z0+.0125,...zs.filter((z,i) => z > z0+.03 && z < z1-.03 && (i%2 === 0 || z > .70)),z1-.0125].map(z => { const x = edge(z); return [[x-.0050,.1528,z],[x-.0049,.1552,z],[x+.0024,.1549,z],[x+.0024,.1464,z]]; });
    flat('SKIRT_EDGES',pair(sheet(strip,{ out:[1,.6,0] })),'copper',null,{ crease:34 });
    flat('SKIRT_FINS',both(fins),CARBON,null,{ crease:34 });
    if (far) return;
    for (const z of range(9,i => lerp(z0+.17,.62,i/8))) {
      const s = section(z), [a,b] = [s[3],s[5]], q = [lerp(a[0],b[0],.36),lerp(a[1],b[1],.27),z], n = unit([a[1]-b[1],b[0]-a[0],0]), h = bolt(plus(q,mul(n,.0014)),n,.0062,near);
      heads.push(h.head); washers.push(h.washer);
    }
    flat('SKIRT_WASHERS',both(washers),'copper'); flat('SKIRT_BOLTS',both(heads),'iron');
  }

  // ---- fuel filler, on the right side only. Its outline, for the slot round the flap of the Static.
  const FUEL = supra ? { z:1.70, y:.742 } : { z:1.61, y:.738, path:finer(S.roundRect(.142,.116,.028,6).map(([u,v]) => [1.61+u,.738+v])) };
  function fuel(detail) {
    const near = detail === 'near', far = detail === 'far', seg = near ? 40 : far ? 12 : 20, { z, y } = FUEL, flip = s => new Shape().add(s).map(S.mirror);
    const disc = r => S.circle(r,seg).map(([u,v]) => [z+u,y+v]);
    // The cap lies in one plane, although the side under it is round.
    const p0 = sideAt(z,y), n0 = outward(sideAt,z,y), even = (q,v,h) => { const U = unit(cross([0,1,0],n0)), V = cross(n0,U); return plus(plus(p0,mul(n0,h)),plus(mul(U,-(q-z)),mul(V,v-y))); };
    const turned = (rows, caps) => loft(rows.map(([r,h,teeth = 0]) => S.circle(1,seg).map(([u,v],i) => { const R = r-(i%2)*teeth; return even(z+u*R,y+v*R,h); })),{ caps }).facing(n0);
    if (supra) { // a bolted ring with a screwed cap in it
      add('FUEL_RING',flip(turned(far ? [[.058,-.006],[.056,.006],[.043,.006],[.042,-.002]] : [[.0585,-.006],[.0585,.0036],[.0570,.0056],[.0450,.0056],[.0438,.0044],[.0425,-.002]],false)),CARBON,null,{ crease:34 });
      add('FUEL_CAP',flip([turned(far ? [[.0425,-.001],[.036,.008],[.001,.008]] : [[.0430,-.0015],[.0392,-.0010,near ? .0016 : 0],[.0390,.0076,near ? .0016 : 0],[.0368,.0096],[.0250,.0096],[.0240,.0078],[.001,.0078]],false)]),'alu',null,{ crease:30 });
      add('FUEL_SINK',flip([turned([[.046,.0016],[.001,.0016]],false)]),'dark');
      if (far) return;
      const heads = [], washers = [];
      for (let i = 0; i < 8; i++) { const w = (i+.5)*Math.PI/4, b = bolt(even(z+.0508*Math.cos(w),y+.0508*Math.sin(w),.0056),n0,.0038,near); heads.push(b.head); washers.push(b.washer); }
      // The grip across the cap, and a small arrow for the way it opens.
      const bar = loft([[.0190,.0072],[.0190,.0150],[.0175,.0168]].map(([k,h]) => S.roundRect(k*2,.0095-(h > .016 ? .0025 : 0),.003,3).map(([u,v]) => even(z+u*.94+v*.34,y+v*.94-u*.34,h))));
      add('FUEL_GRIP',flip(bar),'copper',null,{ crease:34 });
      if (near) { // the wire that keeps the cap on the car, and two marks that meet when it is closed
        const hold = (r,a,h) => even(z+r*Math.cos(a),y+r*Math.sin(a),h), way = curve([hold(.031,-2.45,.0088),hold(.036,-2.43,.0125),hold(.048,-2.36,.0150),hold(.0585,-2.22,.0110),hold(.0600,-2.04,.0085),hold(.0565,-1.88,.0100),hold(.0508,-1.7671,.0135)],3);
        add('FUEL_WIRE',flip([S.tube(way,.0011,{ seg:4 }),S.tube(S.circle(.0046,8).map(([u,v]) => even(z+.0508*Math.cos(-1.9635)+.0062+u,y+.0508*Math.sin(-1.9635)-.0012+v,.0132)),.0010,{ seg:4, closed:true })]),'steel');
        add('FUEL_MARKS',flip([[.0285,.0350,.0112],[.0465,.0550,.0072]].map(([a,b,h]) => S.box(b-a,.0028,.0016,{ place:([u,v,d]) => even(z+((a+b)/2+u-v)*.7071,y+((a+b)/2+u+v)*.7071,h-.0008+d) }))),'enamel');
      }
      add('FUEL_BOLTS',flip(heads),'iron'); add('FUEL_WASHERS',flip(washers),'copper');
      return;
    }
    // A flush flap: a dent for the finger at its rear edge, three short bars pressed into it.
    const dent = S.ccw(S.roundRect(.030,.040,.0135,near ? 6 : 3).map(([u,v]) => [z+.049+u,y+v]));
    add('FUEL_DENT',flip([collar(dent,far ? [[.003,-.001],[.0018,.0022],[-.002,.0006]] : [[.0036,-.0014],[.0030,.0014],[.0018,.0023],[.0004,.0022],[-.0024,.0008]]),lid(grow(dent,-.0024),.0008)]),'black',null,{ crease:44 });
    if (far) return;
    const ribs = [.052,.034,.044].map((l,i) => { const p = S.ccw(S.roundRect(l,.0062,.003,3).map(([u,v]) => [z-.052+l/2+u,y+.018-.018*i+v])); return [collar(p,[[.0008,-.001],[.0002,.0016],[-.0010,.0023]]),lid(grow(p,-.0010),.0023)]; });
    add('FUEL_RIBS',flip(ribs.flat()),GRAPHITE);
  }

  // ---- small signs as thin plates: where the jack goes, which way to tow, where the current is cut off
  function signs(detail) {
    if (detail === 'far') return;
    const near = detail === 'near', plate_ = (path, h = .0021) => { const p = S.ccw(path); return [collar(p,[[.0006,-.001],[.0002,h-.0004],[-.0006,h]]),lid(grow(p,-.0006),h)]; };
    const at1 = (z,y,pts) => pts.map(([u,v]) => [z+u,y+v]), jack = [], ground = [], tow = [];
    // A triangle over each place for the jack.
    for (const z of supra ? [-.70,.66] : [-.60,.62]) jack.push(...plate_(at1(z,supra ? (z < 0 ? .292 : .366) : .268,[[-.013,.011],[.013,.011],[0,-.011]])));
    // The arrow behind the rear wheel points to the tow hook.
    const [z,y] = supra ? [1.80,.335] : [1.80,.270];
    tow.push(...plate_(at1(z,y,[[-.040,-.006],[.010,-.006],[.010,-.016],[.040,0],[.010,.016],[.010,.006],[-.040,.006]])));
    add('JACK_SIGNS',both(jack),supra ? 'enamel' : 'white'); const signs = new Shape().add(both(tow)); if (!supra) signs.t = signs.t.filter(t => t[0][0] < 0); // its tow eye is at the rear on the right only
    add('TOW_SIGNS',signs,'yellow');
    // Main switch, on the left wing below the windscreen: a triangle with a flash, and the ring to pull.
    const [cz,cy] = supra ? [-.80,.742] : [-.90,.728], tri = k => [[-.024*k,-.0165*k],[.024*k,-.0165*k],[0,.0255*k]];
    ground.push(...plate_(at1(cz,cy,tri(1))));
    const flash = [[.0035,.012],[-.0065,-.0015],[-.0010,-.0010],[-.0040,-.0125],[.0065,.0025],[.0010,.0020]];
    add('SWITCH_SIGN',new Shape().add(ground),'blueWire');
    add('SWITCH_FLASH',new Shape().add(plate_(at1(cz,cy-.001,flash),.0044)),'yellow');
    const hz = cz+.046, n = outward(sideAt,hz,cy), p = sideAt(hz,cy), U = unit(cross([0,1,0],n)), V = cross(n,U), on = (u,v,h) => plus(plus(p,mul(n,h)),plus(mul(U,u),mul(V,v)));
    const cup = S.lathe([[-.002,.0115],[.0022,.0115],[.0030,.0105],[.0030,.0070],[.0010,.0060],[.0010,0]],near ? 20 : 10,{ place:([a,b,c]) => on(b,c,a) });
    const ring = S.tube(S.circle(.0135,near ? 20 : 10).map(([u,v]) => on(u,v-.0145,.0062+.0012*Math.sin(u*300))),.0016,{ seg:near ? 7 : 5, closed:true });
    add('SWITCH_CUP',cup,'black'); add('SWITCH_RING',[ring,S.lathe([[.0005,.0036],[.0086,.0036],[.0092,.0028],[.0092,0]],near ? 12 : 6,{ place:([a,b,c]) => on(b,c,a) })],'red');
  }

  function shell(stance, detail) {
    const near = detail === 'near', far = detail === 'far', many = (a,b,c) => near ? a : far ? c : b;
    // ---- wheel openings and the rows of the side
    const wheels = [['front',stance.front],['rear',stance.rear]].map(([end,w]) => {
      const [a,b,c] = ARCH[id][end];
      const arc = range(many(45,25,13),(i,n) => { const t = Math.PI*i/(n-1); return [w.z-(t < Math.PI/2 ? a : b)*Math.cos(t),w.y+c*Math.sin(t)]; });
      return { end, w, a:w.z-a, b:w.z+b, arc };
    });
    const GAP1 = .0015; // the last whole row stands this far beside the opening
    const free = z => !wheels.some(a => z >= a.a-.012 && z <= a.b+.012);
    const wish = new Set(data.map(r => r[0])), steps = many(92,46,22);
    for (let i = 1; i < steps; i++) wish.add(lerp(nose,tail,i/steps));
    // Skin right before and right behind the side window, so that its ends close without a hole.
    const must = new Set([G.z0,G.z1,G.from-4e-4,G.from,G.to,G.to+4e-4]);
    for (const z of must) wish.add(z);
    const { header, hatch, q1, corners } = G, bend = many(7,5,3);
    const ringQ = (line,r,sign) => range(bend,(i,n) => line+sign*r*(1-Math.cos(i/(n-1)*Math.PI/2)));
    for (const q of [...ringQ(header,corners.screen[0],-1),...ringQ(hatch,corners.hatch[0],1),...ringQ(q1,corners.foot[0],-1)]) { const z = G.top(q,1)[2]; wish.add(z); must.add(z); }
    // The round end of the side window needs close rows.
    for (let i = 1; i < many(7,4,2); i++) { wish.add(G.to-(supra?.06:.12)*(1-Math.cos(i/many(7,4,2)*Math.PI/2))); wish.add(G.from+.1*(1-Math.cos(i/many(7,4,2)*Math.PI/2))); }
    let zs = [...wish].filter(free).map(z => [z,0]);
    for (const a of wheels) zs.push([a.a-GAP1,0],...a.arc,[a.b+GAP1,0]);
    // Rows of the glass and roof may lie above a wheel; there the row takes the height of the arch.
    for (const z of wish) for (const a of wheels) if (z > a.a+.004 && z < a.b-.004) {
      if (a.arc.some(p => Math.abs(p[0]-z) < .003)) continue;
      const i = a.arc.findIndex(p => p[0] > z), p = a.arc[i-1], q = a.arc[i];
      zs.push([z,lerp(p[1],q[1],(z-p[0])/(q[0]-p[0]))]);
    }
    zs.sort((a,b) => a[0]-b[0]);
    // Two rows less than a millimetre apart make slivers. The rows of an outline have to stay.
    const keep = r => must.has(r[0]) || wheels.some(a => a.arc.includes(r) || Math.abs(r[0]-a.a+GAP1) < 1e-9 || Math.abs(r[0]-a.b-GAP1) < 1e-9);
    zs = zs.reduce((list,r) => {
      const last = list.at(-1);
      if (last && r[0]-last[0] < 1e-3 && !(keep(r) && keep(last))) { if (keep(r)) list[list.length-1] = r; }
      else list.push(r);
      return list;
    },[]);

    const columns = share.filter((_,i) => !DROP[detail].includes(i)), arcs = far ? [0,2,4,6] : near ? [0,1,2,3,4,5,6] : [0,1,2,4,6];
    const flanks = zs.map(([z,y0]) => [...sideRow(z,y0,columns),...shoulder(z).filter((_,i) => arcs.includes(i)).slice(1)]);
    const grid = (target, rows, pick) => { for (let i = 0; i < rows.length-1; i++) for (let j = 0; j < rows[i].length-1; j++) if (!pick || pick(i,j)) target.quad(rows[i][j],rows[i][j+1],rows[i+1][j+1],rows[i+1][j]); };
    // Turn a strip of the side so that most of it looks away from the car.
    const right = s => s.facing([1,0,0]);
    const side = new Shape(), isEnd = zs.map((r,i) => i+1 < zs.length && !r[1] !== !zs[i+1][1]);
    grid(side,flanks,i => !isEnd[i]);
    right(side);
    // Beside a wheel the last whole row ends in a flat face towards the tyre. Above the hub it meets the first row over the wheel.
    const wayUp = pts => { let l = 0; const a = pts.map((p,i) => i ? l += Math.hypot(...sub(p,pts[i-1])) : 0); return a.map(v => v/l); };
    const low = wheels.map(a => [a.a-GAP1,a.b+GAP1].map((z,back) => {
      const i = zs.findIndex(r => Math.abs(r[0]-z) < 1e-9), row = flanks[i], k = row.findIndex((p,j) => j > 0 && p[1] >= a.w.y), p = mix(row[k-1],row[k],(a.w.y-row[k-1][1])/(row[k][1]-row[k-1][1]));
      const next = flanks[back ? i-1 : i+1], here = [p,...row.slice(k)].filter((q,j,l) => !j || Math.hypot(...sub(q,l[j-1])) > 1e-6);
      side.add(right(zip(here,wayUp(here),next,wayUp(next))));
      return [...row.slice(0,k),p];
    }));
    const body = new S.Skin([{ positions:side.t.flatMap(t => [...t[0],...t[1],...t[2]]), indices:range(side.t.length*3,i => i) }]);
    const skin = new Shape().add(mark(side,SIDE));

    // ---- roof, pillars and the frame of the rear window, all on the same rows
    const cabinRows = zs.map(r => r[0]).filter(z => z >= G.z0-1e-9), kA = many(4,3,2), kB = many(7,5,3);
    const under = cabinRows.map(z => range(kA,(j,n) => G.side(z,lerp(0,G.low(z),j/(n-1)))));
    const over = cabinRows.map(z => range(kB,(j,n) => G.side(z,lerp(1,2,j/(n-1)))));
    const high = new Shape();
    for (const rows of [under,over]) { const s = new Shape(); grid(s,rows); high.add(s.facing([1,.6,0])); }
    skin.add(mark(high,HIGH));
    const wide = [...new Set([...range(many(9,6,4),(i,n) => i/(n-1)),corners.screen[1],corners.hatch[1],corners.foot[1]])].sort((a,b) => b-a);
    const roofQ = cabinRows.filter(z => z <= G.z1).map(z => [z,G.qAt(z)]), roof = new Shape();
    const part = (t0,q) => wide.filter(t => t >= t0-1e-9).map(t => 1-(1-t)*(1-G.opening(q))/(1-t0));
    const cornersOf = [[q => q >= header-corners.screen[0]-1e-6 && q < header-1e-4,corners.screen[1],header],[q => q > hatch+1e-4 && q <= hatch+corners.hatch[0]+1e-6,corners.hatch[1],hatch],[q => q >= q1-corners.foot[0]-1e-6,corners.foot[1],q1]];
    for (const [has,t0,lineQ] of cornersOf) {
      const qs = roofQ.map(r => r[1]).filter(has);
      const rows = qs.map(q => Math.abs(q-lineQ) < 1e-4 ? wide.filter(t => t >= t0-1e-9).map(t => G.top(lineQ,t)) : part(t0,q).map(t => G.top(q,t)));
      const full = wide.filter(t => t >= t0-1e-9).map(t => G.top(lineQ,t));
      if (Math.abs(qs.at(-1)-lineQ) > 1e-4 && lineQ > qs[0]) rows.push(full); else if (lineQ < qs[0]) rows.unshift(full);
      const s = new Shape(); grid(s,rows); roof.add(s.facing([0,1,0]));
    }
    const rq = [header,...roofQ.map(r => r[1]).filter(q => q > header+1e-4 && q < hatch-1e-4),hatch], panel = new Shape();
    grid(panel,rq.map(q => wide.map(t => G.top(q,t)))); roof.add(panel.facing([0,1,0]));
    skin.add(mark(roof,supra ? WAVE : ROOF));
    // Boot skin from the glass to the bumper.
    const boot = new Shape(); grid(boot,cabinRows.filter(z => z >= G.z1-1e-9).map(z => wide.map(t => G.boot((z-G.z1)/(tail-G.z1),t)))); skin.add(mark(boot.facing([0,1,0]),PLAIN));

    // ---- wheel houses. They begin at the edge of the openings, under the wide arches.
    const wells = [];
    wheels.forEach((a,w) => {
      const over = flanks.filter((_,i) => zs[i][1] && zs[i][0] >= a.a-1e-9 && zs[i][0] <= a.b+1e-9).map(r => r[0]), [front,rear] = low[w];
      const deep = p => lerp(.05,.125,smooth(a.w.y,.17,p[1])); // the flat face is widest at the bottom
      const run = [...front.map(p => [p,front.at(-1)[0]-deep(p)]),...over.map(p => [p,p[0]-lerp(.05,.03,smooth(a.w.y,a.w.y+.14,p[1]))]),...rear.map(p => [p,rear.at(-1)[0]-deep(p)]).reverse()];
      const lip = run.map(([[x,y,z],end]) => [[x,y,z],[x-.012,y,z],[end,y,z]]);
      const s = new Shape(); grid(s,lip); wells.push(s.facing(p => [0,Math.min(0,a.w.y-p[1]),a.w.z-p[2]]));
      // Further in the front opening gets wider, because the turned tyre needs the room. The rear one stays under the floor of the boot.
      const [wall,open] = a.w.z < 0 ? [.445,1.05] : [.47,1.02], out = p => [wall,a.w.y+Math.max(0,p[1]-a.w.y)*open+Math.min(0,p[1]-a.w.y),a.w.z+(p[2]-a.w.z)*open];
      wells.push(sheet(lip.map(r => [r.at(-1),out(r.at(-1))]),{ out:p => [0,Math.min(0,a.w.y-p[1]),a.w.z-p[2]] }));
      wells.push(sheet(run.map(([p]) => [out(p),[wall,.135,out(p)[2]]]),{ out:[1,0,0] })); // all of the edge, or a slit stays open below the hub where it leans
    });

    // ---- everything that is cut out of the skin: bumpers, lamps, shut lines, vents
    const lines = seams(near,body), left = lit(skin), flares = wheels.map(a => supra ? boltedArch(a.end,a,detail) : smoothArch(a.end,a,detail));
    const holes = [...VENTS.map(v => holeIn(v.path)),...flares.filter(a => a.hole).map(a => holeIn(a.hole)),holeIn(HANDLE[id]),...lines.holes].flat();
    const whole = cut(new Shape().add(left,across(left)));
    add('QUARTERS',new Shape(),'paint',null,packed(pierce(whole,holes)));
    if (lines.edges.length) add('PANEL_EDGES',lines.edges,'paint',p => Math.abs(p[0]) < .70 ? [.5,.5] : sideUV(p)); // on roof and hatch the plain colour
    add('SHUTLINES',cut(new Shape().add(lines.dark)),'black');
    const arched = flares.map(a => a.seam).filter(Boolean); if (arched.length) add('ARCH_SEAMS',both(arched),'black');
    // The openings of the lamps would also cut the ceiling of the front wheel houses, so only the lower half is cut.
    const inner = new Shape().add(both(wells)), half = (y0,y1) => pierce(inner,[{ path:[[-3,y0],[3,y0],[3,y1],[-3,y1]], flat:p => [p[2],p[1]], near:() => true }]);
    add('WHEEL_HOUSES',[cut(half(.5,2)),half(-1,.5)],'underbody');

    arches(flares);
    vents(detail);
    skirts(detail,wheels);
    fuel(detail);
    signs(detail);
    bonnet(detail);
    under_(detail,wheels);
  }
  // Triangles between two lines with different numbers of points. The numbers in ta and tb say how far along a point is.
  function zip(A, ta, B, tb) {
    const s = new Shape(); let i = 0, j = 0;
    while (i < A.length-1 || j < B.length-1) {
      if (j === B.length-1 || i < A.length-1 && ta[i+1]+ta[i] < tb[j+1]+tb[j]) { s.tri(A[i],A[i+1],B[j]); i++; }
      else { s.tri(A[i],B[j+1],B[j]); j++; }
    }
    return s;
  }

  function arches(made) {
    const paint = [], seal = [], dark = [], heads = [], washers = [], blades = [];
    for (const f of made) {
      if (!supra) { paint.push(f.skin); continue; }
      paint.push(lit(f.skin,30)); seal.push(f.seal); heads.push(...f.heads); washers.push(...f.washers);
      if (f.dark) dark.push(f.dark);
      if (f.blade) blades.push(f.blade);
    }
    const left = new Shape().add(paint);
    add('ARCHES',new Shape(),'paint',null,packed(new Shape().add(left,across(left))));
    if (!supra) return;
    add('ARCH_SEALS',both(seal),'gasket');
    add('ARCH_INTAKES',both(dark),'dark');
    if (blades.length) add('ARCH_BLADES',both(blades),'copper');
    if (heads.length) { add('ARCH_WASHERS',both(washers),'copper'); add('ARCH_BOLTS',both(heads),'iron'); }
  }

  // The bonnet ends along the foot of the windscreen, further forward in the middle.
  const rearEdge = t => (supra ? -.722+.137*t*t : -1.092+.272*t*t);
  function bonnet(detail) {
    const near = detail === 'near', far = detail === 'far', n = near ? 40 : far ? 10 : 22, m = near ? 25 : far ? 9 : 15;
    const point = (s,t) => { const z = lerp(nose,rearEdge(t),s), x = (at(z)[4]-.0022)*t; return [x,hood(z,x),z]; };
    const rows = range(n,(i,N) => range(m,(j,M) => point(i/(N-1),2*j/(M-1)-1)));
    // The sheet folds down at the sides and at the back, so the gap to the wing is a real one.
    const fold = rows.map(r => { const a = r[0], b = r.at(-1); return [[a[0]+.0005,a[1]-.009,a[2]],[a[0]+.0001,a[1]-.0016,a[2]],...r,[b[0]-.0001,b[1]-.0016,b[2]],[b[0]-.0005,b[1]-.009,b[2]]]; });
    const end = fold.at(-1);
    fold.push(end.map(([x,y,z]) => [x,y-.002,z+.0014]),end.map(([x,y,z]) => [x,y-.011,z+.0014]));
    flat('BONNET',sheet(fold,{out:[0,1,0]}),'paint',hoodUV);
    // Dark channel between bonnet and glass, where the wipers stand.
    const cowl = range(near ? 33 : 13,(i,N) => {
      const t = 2*i/(N-1)-1, a = point(1,t), b = G.top(G.q0,t);
      const g = [b[0],b[1]-.006,b[2]+.004];
      return [[a[0],a[1]-.0095,a[2]],mix([a[0],a[1]-.016,a[2]],[g[0],g[1]-.008,g[2]],.4),mix([a[0],a[1]-.014,a[2]],[g[0],g[1]-.006,g[2]],.85),g];
    });
    const s = sheet(cowl,{out:[0,1,0]});
    // Ends of the channel up to the shoulder of the wing.
    const t1 = cowl.at(-1), b0 = G.belt(rearEdge(1)), b1 = G.belt(G.z0);
    const cap = sheet([t1,range(4,i => { const p = mix(b0,b1,i/3); return [p[0]+.001,p[1]-.0012,p[2]]; })],{out:[0,1,0]});
    // The foot of the pillar is open to the front, so a small wall closes it under its edge.
    const wall = sheet(range(far ? 5 : 11,(i,N) => { const p = G.side(G.z0+.0006,2*i/(N-1)); return [[p[0]-.0006,p[1]-.0006,p[2]],[p[0]-.004,p[1]-.045,p[2]-.004]]; }),{out:[.2,0,-1]});
    flat('COWL',[s,...pair(new Shape().add([cap,wall]))],'black');
  }

  // All shut lines: what is cut out of the skin, the painted edges of the slots and what is dark.
  function seams(near, body) {
    const d = DOORS[id], n = near ? 5 : 2;
    // Long straight parts get more points first, or the curve would swing over at the corner beside them.
    const fine = rows => curve(rows.flatMap((p,i) => { const q = rows[i+1], k = q ? Math.max(1,Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/.13)) : 1; return range(k,j => j ? mix(p,q,j/k) : p); }),n), out = { dark:[], edges:[], holes:[] };
    const put = (points, normals, sides) => {
      const g = gap(points,normals,near);
      for (const k of sides) { const turn = k > 0 ? s => s : s => s.map(S.mirror); out.dark.push(turn(g.dark)); if (g.edges) out.edges.push(...g.edges.map(turn)); }
    };
    // On the side as [z, y]. The line is laid on the finished mesh, so it stays at the same depth.
    const onSide = (rows, sides = [1,-1]) => {
      const n = rows.map(([z,y]) => outward(sideAt,z,y)), p = rows.map(([z,y],i) => { const q = sideAt(z,y), h = body.hit(plus(q,mul(n[i],.02)),mul(n[i],-1),{ far:.04 }); return h ? h.p : q; });
      put(p,n,sides);
      if (near) for (const k of sides) out.holes.push({ path:slotOf(p,n,q => [q[2],q[1]]), flat:q => [q[2],q[1]], near:q => q[0]*k > .55 });
    };
    // On roof and hatch as [z, x].
    const onTop = rows => {
      const s = rows.map(([z,x]) => G.skin(z,x));
      const p = s.map(a => a.p), n = s.map(a => a.n);
      put(p,n,[1,-1]);
      if (near) for (const k of [1,-1]) out.holes.push({ path:slotOf(p,n,q => [q[2],q[0]]), flat:q => [q[2],q[0]*k], near:q => q[1] > .83 && q[0]*k > -.05 });
    };
    // Floor of the gap beside the bonnet.
    const rail = range(near ? 40 : 14,(i,n) => { const z = lerp(nose,rearEdge(1),i/(n-1)), b = G.belt(z); return [[b[0]+.0012,b[1]-.0012,z],[b[0]-.0006,b[1]-.0045,z],[b[0]-.0034,b[1]-.0045,z]]; });
    out.dark.push(...pair(sheet(rail,{ out:[0,1,0] })));
    // Round the door in one line. Both ends run up to the edge of the glass, under its seal.
    const upTo = ([z]) => [z,G.belt(z)[1]-3e-4];
    onSide(fine([upTo(d.front[0]),...d.front.slice(1),...d.foot.slice(1,-1),...d.rear.slice(1).reverse(),upTo(d.rear[0])]));
    for (const l of supra ? [ // seams of the roof panel, and the hatch down to the tail lamp
      [[.026,.63],[.026,.57],[.025,.5],[.02,.4],[.012,.25],[.008,.1],[.008,0]],
      [[.612,.61],[.61,.57],[.605,.5],[.6,.35],[.595,.15],[.595,0]],
      [[.742,0],[.744,.15],[.752,.3],[.775,.4],[.82,.475],[.9,.55],[1,.605],[1.1,.638],[1.2,.66],[1.32,.678],[1.45,.69],[1.6,.692],[1.75,.688],[1.86,.678],[1.93,.665],[1.985,.64]]
    ] : [
      [[.640,0],[.640,.2],[.638,.35],[.638,.45],[.645,.52],[.662,.56],[.69,.6]],
      [[1.6,.545],[1.7,.54],[1.8,.53],[1.92,.52],[2.045,.512]]
    ]) onTop(fine(l));
    if (FUEL.path) { const p = FUEL.path, h = p.length/2; onSide(p.slice(0,h+1),[-1]); onSide([...p.slice(h),p[0]],[-1]); }
    return out;
  }

  function under_(detail, wheels) {
    const near = detail === 'near', out = [];
    flat('UNDERPAN',sheet([-.492,.492].map(x => [-2.10,-.93,.93,2.10].map(z => [x,.128,z])),{out:[0,-1,0]}),'underbody');
    for (const [a,b] of [[nose,wheels[0].a-.0015],[wheels[1].b+.0015,tail]]) out.push(sheet(range(14,(i,n) => { const z = lerp(a,b,i/(n-1)); return [[.49,.13,z],[flank(z,base)+.0005,base+.0005,z]]; }),{out:[0,-1,0]}));
    // Floor between the skirts.
    const [a,b] = [wheels[0].b+.0015,wheels[1].a-.0015];
    out.push(sheet(range(near ? 30 : 12,(i,n) => { const z = lerp(a,b,i/(n-1)); return [[.49,.13,z],[flank(z,waist),waist,z]]; }),{out:[0,-1,0]}));
    flat('CLOSEOUTS',both(out),'black');
    if (supra) return;
    add('NEON_TUBES',[-1,1].map(s => line([[s*.66,.127,-.80],[s*.66,.127,.80]],.009)),'ledGreen',null,{lamp:'glow'});
    if (detail !== 'far') add('NEON_CLIPS',[-1,1].flatMap(s => range(5,i => S.box(.030,.020,.022,{ bevel:.004, place:S.move(s*.66,.133,-.78+.39*i) }))),'black');
  }

  return shell;
};
