// Side panels, roof skin, wheel arches, skirts, bonnet, boot lid and underside of both cars.
'use strict';
const S = require('../delorean/textures/shapes');
const { Shape, curve, range, sheet, mix, lerp, clamp, smooth, loft, add: plus, sub, mul, cross, dot, unit } = S;
const { greenhouse, fuller, bolt } = require('./cabin');
const { sideUV, hoodUV, decal } = require('./paint');
const { pierce } = require('./supra/front');

// Wheel openings: from the hub to the edge, ahead of the wheel, behind it and above it.
const ARCH = {
  supra: { front:[.398,.36,.361], rear:[.371,.354,.367] },
  eclipse: { front:[.38,.38,.345], rear:[.39,.388,.366] }
};
// How far in the wall of the front wheel house stands. On the Eclipse the turned tyre comes closer to the middle.
const WALL = { supra:.445, eclipse:.422 };
// Lines along the car as [z, y]. The skirt ends at `skirt` (its lowest edge) and stands proud up to
// `ledge`. The skin between `ledge` and `brow` belongs to the door. Behind the door both lines go over
// into the lip of the scoop, see SCOOP.
const LINES = {
  supra: {
    skirt: [[-1,.126],[-.888,.128],[-.77,.146],[-.62,.166],[-.49,.18],[-.38,.188],[-.13,.197],[.11,.2],[.36,.2],[.5,.196],[.62,.188],[.74,.176],[.84,.165],[.926,.155],[1,.152]],
    ledge: [[-1.035,.615],[-1,.573],[-.96,.509],[-.925,.44],[-.9,.383],[-.884,.348],[-.866,.32],[-.843,.3055],[-.8,.3],[-.7,.299],[-.45,.301],[.1,.311],[.34,.319],[.5,.33],[.6,.336],[.7,.339],[1,.34]],
    brow: [[-1.035,.65],[-.96,.56],[-.9,.51],[-.8,.49],[.5,.49],[.6,.497],[1,.497]]
  },
  eclipse: {
    skirt: [[-1,.12],[-.88,.121],[-.746,.129],[-.606,.137],[-.396,.144],[-.046,.147],[.304,.149],[.55,.151],[.865,.152],[1,.152]],
    ledge: [[-1,.262],[-.835,.256],[-.75,.248],[-.73,.243],[-.69,.235],[-.46,.236],[-.18,.243],[.31,.249],[.365,.25],[.406,.263],[.435,.283],[.52,.291],[.6,.297],[1,.3]],
    brow: [[-1,.35],[-.76,.343],[-.74,.329],[-.394,.337],[-.044,.348],[.307,.361],[.455,.371],[.468,.375],[.492,.477],[.52,.478],[1,.478]]
  }
};
// The lip of the side scoop behind the door: from the ledge round the rear and forward again, as [z, y].
// Between the rows z0 and z1 it takes the place of the side panel, see scoopPatch().
const SCOOP = {
  supra: { z0:.6, z1:.845, round:.019, lip: [[.6,.336],[.65,.3385],[.697,.3405],[.723,.3435],[.742,.351],[.7605,.368],[.7725,.392],[.7785,.421],[.779,.45],[.774,.4735],[.763,.4905],[.746,.5005],[.72,.505],[.67,.504],[.6,.497]] },
  eclipse: { z0:.52, z1:.81, round:.0055, lip: [[.52,.291],[.578,.297],[.661,.3085],[.708,.3215],[.738,.343],[.756,.373],[.7655,.41],[.7705,.45],[.7705,.4635],[.7655,.473],[.752,.4765],[.72,.4775],[.66,.478],[.52,.478]],
    mesh: [[.3195,.703],[.335,.704],[.36,.7055],[.391,.705],[.43,.697],[.462,.6855]] } // front edge of the metal mesh as [y, z]
};
// Fuel flap on the right side. The one of the Eclipse is black on the paint sheet, so its gap follows the drawn edge.
const FLAP = {
  supra: S.roundRect(.158,.136,.034,6).map(([u,v]) => [1.63+u,.737+v]),
  eclipse: curve([[1.514,.8313],[1.477,.8287],[1.450,.8216],[1.4364,.8122],[1.4327,.7968],[1.432,.7639],[1.4334,.7345],[1.4393,.7125],[1.4518,.7014],[1.4774,.695],[1.5141,.6925],[1.5507,.694],[1.58,.6967],
    [1.6002,.7024],[1.6145,.7147],[1.6211,.733],[1.6233,.7623],[1.6196,.7916],[1.613,.8107],[1.602,.824],[1.5873,.8285],[1.5507,.831]],2,true)
};
const DOORS = {
  supra: {
    front: [[-.483,.878],[-.497,.8755],[-.52,.86],[-.568,.811],[-.605,.749],[-.621,.675],[-.626,.577],[-.615,.478],[-.59,.39],[-.548,.303]],
    rear: [[.642,.91],[.652,.89],[.685,.851],[.717,.766],[.723,.667],[.712,.58],[.69,.52],[.657,.456],[.617,.39],[.588,.352],[.55,.336]]
  },
  eclipse: {
    front: [[-.7,.828],[-.722,.79],[-.748,.73],[-.759,.67],[-.759,.568],[-.757,.477],[-.75,.393],[-.74,.323],[-.73,.267],[-.712,.243],[-.688,.237]],
    rear: [[.527,.888],[.534,.83],[.537,.77],[.532,.677],[.519,.595],[.495,.49],[.477,.397],[.459,.321],[.435,.287],[.406,.266],[.365,.253]]
  }
};

const RAD = Math.PI/180;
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
const otherSide = shape => { const o = new Shape(), flip = ([x,y,z,a,b,c]) => [-x,y,z,-a,b,c]; o.t = shape.t.map(([a,b,c,p,q,r]) => [flip(a),flip(c),flip(b),p,r,q]); return o; };
// Says which picture a shape gets. The number travels with the corners through every cut and into the mirrored side. The place on the picture
// is looked up last, because the right side has a place of its own there: its lettering reads the right way round.
const UVS = [sideUV, () => [.5,.5], p => decal('roof',.5+p[0]/.847,(p[2]-.147)/.526), p => sideUV([p[0],Math.min(p[1],1.17),p[2]])], [SIDE,PLAIN,ROOF,HIGH] = [0,1,2,3];
const tag = (shape, k) => { for (const t of shape.t) t[3] = t[4] = t[5] = [k]; return shape; };
// A lit shape as arrays for add().
function packed(shape) {
  const out = { positions:[], normals:[], uvs:[], indices:[] }, made = new Map();
  for (const t of shape.t) {
    if (Math.hypot(...cross(sub(t[1],t[0]),sub(t[2],t[0]))) < 1e-10) continue;
    for (let i = 0; i < 3; i++) {
      const p = t[i], n = unit(p.slice(3)), k = Math.round(t[3+i][0]), id = [...p.slice(0,3).map(v => Math.round(v*1e6)),...n.map(v => Math.round(v*400)),k].join();
      let v = made.get(id);
      if (v === undefined) { made.set(id,v = out.positions.length/3); out.positions.push(p[0],p[1],p[2]); out.normals.push(...n); out.uvs.push(...UVS[k](p)); }
      out.indices.push(v);
    }
  }
  return out;
}

module.exports = plain => {
  const shape = fuller(plain);
  const { supra, data, nose, tail, pair, line, at, flank, shoulder, hood } = shape;
  // front.js and rear.js of each car cut the room for bumpers and lamps out of these panels.
  const cut = s => plain.cut ? plain.cut(s) : s;
  const add = (name, geometry, ...rest) => shape.add(name,cut(new Shape().add(geometry)),...rest);
  const id = supra ? 'supra' : 'eclipse', G = greenhouse(shape);
  const follow = rows => z => {
    if (z <= rows[0][0]) return rows[0][1];
    const i = rows.findIndex(r => r[0] >= z);
    if (i < 0) return rows.at(-1)[1];
    return lerp(rows[i-1][1],rows[i][1],(z-rows[i-1][0])/(rows[i][0]-rows[i-1][0]));
  };
  const lines = Object.fromEntries(Object.entries(LINES[id]).map(([k,v]) => [k,follow(curve(v,5))]));
  const base = supra ? .148 : .155;
  // Half width of the skirt at its crease.
  const sill = follow(curve(supra ? [[-1.03,.93],[-.8,.916],[-.5,.901],[-.26,.9],[.28,.911],[.6,.925],[.775,.95],[.92,.962],[1.03,.965]]
    : [[-1.03,.89],[-.88,.887],[-.6,.879],[.1,.876],[.45,.877],[.86,.881],[1.03,.882]],5));

  // Section of the flank from the lowest edge to the shoulder, as [y, x], always with the same
  // number of points. Skirt, door recess and side scoop are steps in this one skin.
  const { z0, z1 } = SCOOP[id];
  const middle = supra ? [0,.06,.14,.23,.32,.41,.5,.59,.68,.77,.86,.94,1] : [0,.04,.1,.2,.3,.4,.5,.6,.7,.8,.9,.96,1];
  const upper = [.06,.3,.47,.63,.78,.9,1];
  const KIT = 12, FIRST = 8, LAST = 27, COLUMNS = KIT+middle.length+1+upper.length; // columns of the skirt; FIRST and LAST frame the scoop
  const DROP = { near:[], mid:[3,5,7,13,15,17,19,21,23,29,31], far:[0,2,3,4,5,7,13,14,15,17,18,19,21,22,23,28,29,31] };
  // The rounded step at the top of the skirt: below the ledge, and how much of its thickness is gone.
  const STEP = [[.0085,0],[.0036,.16],[.0004,.55]];
  // Where the ledge climbs along the wheel the step has to stay equally wide across the line.
  const tilt = z => Math.min(3,Math.hypot(1,(lines.ledge(z+.004)-lines.ledge(z-.004))/.008));
  // How far the skirt of the Supra stands out at the ledge. Towards the scoop it swells and forms its lower lip.
  const swell = z => lerp(.0125,.05,smooth(.36,.8,z))*smooth(-1.035,-.985,z);
  const crease = z => Math.max(.238,lines.skirt(z)+.05);
  // On the Eclipse a flat panel with a ridge over the duct lies behind the door.
  const ridge = (z, y) => .014*smooth(.484,.53,z)*smooth(.99,.8,z)*smooth(.562,.498,y)*smooth(.4,.476,y);
  function outer(z, y) {
    const x = flank(z,y), M = lines.ledge(z);
    if (supra) {
      if (y >= M) { const t = clamp((y-M)/(.56-M),0,1); const back = smooth(z0,.74,z); return x+swell(z)*(1-t)**2.3*lerp(1,back,smooth(0,.45,t))+.013*back*smooth(1,.55,t)*smooth(0,.2,t); }
      const t = clamp((y-crease(z))/(M-crease(z)),0,1);
      return lerp(sill(z),flank(z,M)+swell(z),t)+.003*Math.sin(t*Math.PI);
    }
    const proud = lerp(.013,.005,smooth(.5,.7,z)), top = q => flank(z,q)+lerp(proud,0,smooth(.38,.5,q))+.02*smooth(.5,.75,z)*smooth(.6,.47,q)+ridge(z,q);
    const neck = Math.max(.212,lines.skirt(z)+.056);
    return y >= M ? top(y) : lerp(sill(z),top(M),clamp((y-neck)/(M-neck),0,1));
  }
  function profile(z) {
    const h = at(z)[2], in1 = z > -1.03 && z < 1.03, k = supra ? .0032 : .0035, behind = in1 && z >= z0;
    // Beside the bumpers there is no skirt, and at the nose the side is lower than the ledge.
    const M = in1 ? lines.ledge(z) : Math.min(lines.ledge(z),lerp(base,h,.62)), B = in1 ? lines.brow(z) : Math.min(lines.brow(z),lerp(base,h,.76)), g = Math.min(k,(B-M)*.3);
    const out = [], put = (y,x) => out.push([y,x]), x = y => flank(z,y);
    let high = 0, door = 0;
    if (!in1) for (const t of [0,0,.04,.08,.13,.19,.26,.34,.44,.57,.72,.87]) { const y = lerp(base,M,t); put(y,x(y)); }
    else {
      const low = lines.skirt(z), wide = tilt(z);
      let proud, skin;
      if (supra) {
        // The lower part stands out a little from the face above it, that gives the bright line along the car.
        const c = crease(z), xc = sill(z), xl = xc+.0055, xb = xl-.013+.012*(smooth(-.62,-.9,z)+smooth(.66,.88,z));
        put(low+.02,xb-.06); put(low,xb-.008); put(low+.008,xb); put(lerp(low,c,.6),lerp(xb,xl,.72)); put(c-.0065,xl); put(c-.0012,xl-.0019); put(c+.0008,xc);
        for (const t of [.4,.72]) { const y = lerp(c,M,t); put(y,outer(z,y)); }
        proud = swell(z); skin = y => outer(z,y);
      } else {
        const kit = z > -.7 ? smooth(.484,.52,z) : smooth(-.757,-.762,z), frame = smooth(-.832,-.838,z);
        proud = lerp(.013,.005,smooth(.5,.7,z)); high = z > 0 ? 0 : .004*kit; door = z > -.7 ? .007*(1-smooth(.43,.468,z)) : lerp(.007,-.006,kit)+.014*frame;
        const neck = Math.max(.212,low+.056), xn = sill(z), face = y => behind ? outer(z,y) : lerp(xn,x(M)+proud,(y-neck)/(M-neck));
        put(low+.02,xn-.06); put(low,xn); put(low+.006,xn+.0085); put(lerp(low,neck,.36),xn+.0125); put(lerp(low,neck,.76),xn+.0115); put(neck-.005,xn+.0035); put(neck,xn);
        for (const t of [.28,.58]) { const y = lerp(neck,M,t); put(y,face(y)); }
        skin = y => behind ? outer(z,y) : x(y)+proud;
      }
      if (z <= z0) for (const [d,gone] of STEP) { const y = M-d*wide*(supra ? 1+1.6*smooth(.34,.6,z) : 1); // the lip of the scoop starts as a broad ramp
        put(y,skin(y)-proud*gone); }
    }
    const still = Math.max(B+k,Math.min(.5,h-.02)), highest = upper.map(t => lerp(still,h,t));
    const raised = y => behind ? outer(z,y) : x(y)+high*smooth(.67,.53,y)+(supra ? 0 : ridge(z,y));
    // Behind the scoop the rows run on evenly over the smooth skin.
    if (behind && z > z0) { const y0 = out.at(-1)[0]; for (let i = 1; i < LAST-FIRST; i++) { const y = lerp(y0,highest[1],i/(LAST-FIRST)); put(y,outer(z,y)); } }
    else {
      for (const v of middle) { const y = lerp(M+g,B-g,v); put(y,x(y)+door); }
      put(B+k,raised(B+k)); put(highest[0],raised(highest[0]));
    }
    for (const y of highest.slice(1)) put(y,raised(y));
    return out;
  }
  const height = p => y => { const k = p.findIndex((q,j) => j > 1 && q[0] >= y), i = k < 0 ? p.length-1 : Math.max(1,k), a = p[i-1], b = p[i]; return lerp(a[1],b[1],clamp((y-a[0])/(b[0]-a[0] || 1),0,1)); };
  // Over a wheel the section begins at the edge of the opening. The points of the skirt share the room below its step,
  // the points above are pushed up softly, so the light runs evenly round the edge.
  function above(p, y0) {
    const foot = p[KIT][0], step = p[KIT-3][0], h = p.at(-1)[0], from = Math.max(y0,foot), room = h-from, s = Math.min(.024,room*.3);
    const soft = u => s*Math.log(1+Math.exp(u/s)), first = soft(foot-from), x = height(p);
    return p.map(([y],j) => { const Y = j >= KIT ? from+(soft(y-from)-first)*room/(soft(room)-first) : j > KIT-3 ? Math.max(y0,y) : lerp(y0,Math.max(y0,step),j/(KIT-3)); return [Y,x(Y)]; });
  }
  // Place on the side at any height, up to the edge of the glass.
  function sideAt(z, y) {
    const h = at(z)[2];
    if (y > h) {
      const arc = shoulder(z), i = arc.findIndex(p => p[1] >= y);
      if (i < 0) return arc.at(-1);
      const a = arc[Math.max(0,i-1)], b = arc[Math.max(1,i)];
      return mix(a,b,clamp((y-a[1])/(b[1]-a[1]),0,1));
    }
    const p = profile(z), i = Math.max(1,p.findIndex((q,j) => j > 1 && q[0] >= y));
    const a = p[i-1], b = p[i];
    return [lerp(a[1],b[1],clamp((y-a[0])/(b[0]-a[0] || 1),0,1)),y,z];
  }

  // The way of a line in point i. In a ring the last point is the first one again, so both have the same way and the joint closes.
  const alongAt = (points, i, ring) => { const n = points.length; return sub(points[i < n-1 ? i+1 : ring ? 1 : i],points[i ? i-1 : ring ? n-2 : 0]); };
  // A thin dark line in the paint. Its edges are sunk, only the round middle shows.
  function groove(points, normals, ring = false, w = .0044) {
    const n = points.length;
    return loft(points.map((p,i) => {
      const N = normals[i], c = unit(cross(N,alongAt(points,i,ring)));
      return [[-.5,-.0012],[0,.0024],[.5,-.0012]].map(([s,h]) => plus(p,plus(mul(c,s*w),mul(N,h))));
    }),{closed:false}).facing(p => normals[Math.floor(n/2)]);
  }
  const outward = (f, u, v, d = 2e-3) => { const n = unit(cross(sub(f(u+d,v),f(u-d,v)),sub(f(u,v+d),f(u,v-d)))); return n[0] < 0 ? mul(n,-1) : n; };
  // The finished side at a height, so lines and small parts also follow the scoop and the arches. On the round top the ray comes from above.
  const onBody = (body, z, y) => {
    const q = sideAt(z,y), n = outward(sideAt,z,y), h = n[0] > .5 ? body.hit([1.4,y,z],[-1,0,0],{far:.9}) : body.hit(plus(q,mul(n,.02)),mul(n,-1),{far:.05});
    return h ? { p:h.p, n:h.n } : { p:q, n };
  };
  const traced = (rows, body) => {
    const hits = rows.map(([z,y]) => onBody(body,z,y)), n = hits.map(h => h.n);
    return { p:hits.map(h => h.p), n:n.map((v,i) => unit(plus(v,mul(plus(n[Math.max(0,i-1)],n[Math.min(n.length-1,i+1)]),.5)))) };
  };
  // Rows of points across a line on the skin: `cuts` are pairs of way across and height.
  const beside = (points, normals, cuts, ring) => points.map((p,i) => {
    const N = normals[i], c = unit(cross(N,alongAt(points,i,ring)));
    return cuts.map(([s,h]) => plus(p,plus(mul(c,s),mul(N,h))));
  });
  const track = (...a) => loft(beside(...a),{ closed:false }), GAP = .0040;
  // Near by a gap is a real slot. The black goes up to the edge of the skin: a painted edge is too thin there, it lies too close to the black and breaks the line.
  // On the roof and the tail one looks along the skin, where nothing of a slot is left but single dots. So a low rubber strip fills the gap there.
  function slot(points, normals, ring, rubber = false) {
    const w = GAP/2;
    return track(points,normals,rubber ? [[.0002-w,-.0040],[-w,.0004],[-w*.6,.0022],[w*.6,.0022],[w,.0004],[w-.0002,-.0040]] : [[-w,.0004],[.0002-w,-.0085],[w-.0002,-.0085],[w,.0004]],ring).facing(normals[Math.floor(normals.length/2)]);
  }
  // The outline that is cut out of the skin for such a line, as it looks in the flat.
  const slotOf = (points, normals, flat, ring, [from,to] = [0,points.length]) => { const r = beside(points,normals,[[GAP/2,0],[-GAP/2,0]],ring).slice(from,to); return [...r.map(p => flat(p[0])),...r.map(p => flat(p[1])).reverse()]; };

  // Triangles between two lines with different numbers of points. The numbers in ta and tb say how far along a point is.
  function zip(A, ta, B, tb) {
    const s = new Shape(); let i = 0, j = 0;
    while (i < A.length-1 || j < B.length-1) {
      if (j === B.length-1 || i < A.length-1 && ta[i+1]+ta[i] < tb[j+1]+tb[j]) { s.tri(A[i],A[i+1],B[j]); i++; }
      else { s.tri(A[i],B[j+1],B[j]); j++; }
    }
    return s;
  }
  // Scoop behind the door. Every line runs from the front row, below the ledge, round the rear and forward again
  // to the front row above the brow: first the frame of the grid, then lines over the lip, down into the pocket
  // and back out over the skin of the door. `rows` are the finished rows of the grid from z0 to z1.
  function scoopPatch(rows, first, last, count, inner) {
    const S0 = SCOOP[id], front = rows[0], back = rows.at(-1), strips = [];
    const frame = [...rows.map(r => r[first]),...back.slice(first+1,last),...rows.map(r => r[last]).reverse()];
    const lengths = pts => { let l = 0; const a = pts.map((p,i) => i ? l += Math.hypot(p[1]-pts[i-1][1],p[2]-pts[i-1][2]) : 0); return a; };
    const along = lengths(frame), total = along.at(-1);
    // Points of the lip lie closer where it bends.
    const fine = curve(S0.lip,16), way = [0];
    for (let i = 1; i < fine.length; i++) {
      const [a,b,c] = [fine[i-1],fine[i],fine[Math.min(fine.length-1,i+1)]], turn = Math.abs(Math.atan2(c[1]-b[1],c[0]-b[0])-Math.atan2(b[1]-a[1],b[0]-a[0]));
      way.push(way[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1])+.06*Math.min(turn,2*Math.PI-turn));
    }
    const lip = range(count,(i,n) => { const w = way.at(-1)*i/(n-1), k = Math.max(1,way.findIndex(v => v >= w-1e-9)); return mix(fine[k-1],fine[k],clamp((w-way[k-1])/(way[k]-way[k-1] || 1),0,1)); });
    const away = lip.map((p,i) => { const a = lip[Math.max(0,i-1)], b = lip[Math.min(count-1,i+1)], n = unit([b[1]-a[1],a[0]-b[0],0]); return i === 0 ? [0,-1] : i === count-1 ? [0,1] : [n[0],n[1]]; });
    const toLip = (z,y) => { let d = 9; for (let i = 1; i < lip.length; i++) { const [a,b] = [lip[i-1],lip[i]], u = [b[0]-a[0],b[1]-a[1]], t = clamp(((z-a[0])*u[0]+(y-a[1])*u[1])/(u[0]**2+u[1]**2 || 1),0,1); d = Math.min(d,Math.hypot(z-a[0]-u[0]*t,y-a[1]-u[1]*t)); } return d; };
    // Where a line from the lip outwards meets the frame.
    const rim = lip.map((p,i) => {
      let best = null;
      for (let k = 1; k < frame.length; k++) {
        const a = [frame[k-1][2],frame[k-1][1]], b = [frame[k][2],frame[k][1]], u = [b[0]-a[0],b[1]-a[1]], n = away[i], det = n[0]*-u[1]+n[1]*u[0];
        if (Math.abs(det) < 1e-9) continue;
        const q = [a[0]-p[0],a[1]-p[1]], r = (q[0]*-u[1]+q[1]*u[0])/det, t = (n[0]*q[1]-n[1]*q[0])/det;
        if (r > 0 && t > -1e-6 && t < 1+1e-6 && (!best || r < best.r)) best = { r, t:along[k-1]+(along[k]-along[k-1])*t };
      }
      return best || { r:.05, t:i < count/2 ? 0 : total };
    });
    rim[0].t = 0; rim[count-1].t = total;
    // How far the pocket is open: a round hole for the air at the Supra, a flat mesh at the Eclipse.
    const open = supra ? lip.map(([z,y]) => smooth(.728,.762,z)*Math.sqrt(Math.max(0,1-((y-.445)/.05)**2))) : lip.map(() => 0);
    // The skin of the door dives into the Supra hole like a funnel.
    const dive = (z,y) => supra ? -.05*smooth(1,.12,Math.hypot(Math.max(0,.752-z)/.115,(y-.443)/.074)) : -.004*smooth(.54,.66,z)*smooth(.03,.004,toLip(z,y));
    const floor = (z,y) => flank(z,y)+dive(z,y);
    const meshZ = supra ? null : follow(S0.mesh), low = supra ? 0 : S0.mesh[0][0], high = supra ? 0 : S0.mesh.at(-1)[0];
    const ends = (A, a, b) => { A[0] = front[a]; A[count-1] = front[b]; return A; };
    const lineOf = (f, a, b) => ends(lip.map((p,i) => f(p,away[i],i)),a,b);
    const at0 = k => first+k, at1 = k => last-k;
    const outside = (w, a, b) => lineOf((p,n,i) => { const d = lerp(S0.round,rim[i].r,w), z = p[0]+n[0]*d, y = p[1]+n[1]*d; return [outer(z,y),y,z]; },a,b);
    const tops = lip.map((p,i) => { const n = away[i], r = S0.round, z = p[0]+n[0]*r, y = p[1]+n[1]*r; return outer(z,y); });
    const deep = lip.map(([z,y]) => floor(z,y)), radius = lip.map((p,i) => Math.max(.0004,Math.min(S0.round,.55*(tops[i]-deep[i]))));
    const roll = (deg, a, b) => lineOf((p,n,i) => { const r = radius[i], c = Math.sin(deg*Math.PI/180), d = r-r*c, z = p[0]+n[0]*d, y = p[1]+n[1]*d; return [Math.max(deep[i],tops[i]-r+r*Math.cos(deg*Math.PI/180)),y,z]; },a,b);
    const pocket = lip.map((p,i) => { // foot of the lip and front edge of the hole or mesh
      const n = away[i];
      if (supra) { // the rear wall ends half way down, the floor ends well ahead of it, and between them it is dark
        const k = open[i], u = .003*k, z = p[0]-.037*k, y = p[1], side = Math.max(deep[i],tops[i]-1.05*radius[i]);
        return { wall:[lerp(deep[i],Math.min(side,lerp(tops[i],deep[i],.52)),k),p[1]+n[1]*u,p[0]+n[0]*u], foot:[lerp(deep[i],floor(z,y)-.004,k),y,z] };
      }
      const y = Math.min(p[1],high), z = meshZ(y), wide = p[1] > low && p[0] > z+.001;
      const down = [deep[i]+.0004,p[1]-n[1]*.001,p[0]-n[0]*.001];
      return wide ? { wall:[Math.max(deep[i]+.0004,lerp(deep[i],tops[i]-.007,smooth(0,.03,p[0]-z))),p[1]-n[1]*.0012,p[0]-n[0]*.0012], foot:[flank(z,y)-.004,y,z] } : { wall:down, foot:down };
    });
    const lines3 = [];
    const bends = inner > 3 ? [0,22,45,68,90] : inner > 1 ? [0,45,90] : [0,90];
    const outsideW = inner > 3 ? [.62,.3,.1] : inner > 1 ? [.4] : [];
    outsideW.forEach((w,i) => lines3.push(outside(w,at0(i === outsideW.length-1 ? 1 : 0),at1(i ? 1 : 0))));
    bends.forEach((d,i) => lines3.push(roll(d,at0(Math.min(3,1+i)),at1(2))));
    lines3.push(ends(pocket.map(p => p.wall),at0(3),at1(2)));
    const foot = ends(pocket.map(p => p.foot),at0(4),at1(3));
    // The door skin in front of the hole. Its lines go over into the front row.
    const sill0 = front[first+4], brow0 = front[last-3];
    const height = lip.map(p => p[1]), goal = lip.map((p,i) => { const k = clamp((height[i]-height[0])/(height.at(-1)-height[0]),0,1); return lerp(sill0[1],brow0[1],.5*k+.5*i/(count-1)); });
    const insideW = inner > 3 ? [.03,.075,.14,.23,.35,.5,.7] : inner > 1 ? [.09,.24,.5] : [.4];
    const inside = insideW.map(w => ends(pocket.map((p,i) => { const z = lerp(p.foot[2],front[0][2],w), y = lerp(p.foot[1],goal[i],w); return [floor(z,y),y,z]; }),at0(4),at1(3)));
    const strip = (A,B) => { const s = new Shape(); for (let i = 0; i < A.length-1; i++) s.quad(A[i],A[i+1],B[i+1],B[i]); return s; };
    const paint = new Shape(), hole = new Shape();
    paint.add(zip(frame,along,lines3[0],rim.map(r => r.t)));
    for (let i = 1; i < lines3.length; i++) paint.add(strip(lines3[i-1],lines3[i]));
    // The first and the last piece belong to the step of the skin in the front row.
    const last3 = lines3.at(-1); paint.add(strip(last3.slice(0,2),foot.slice(0,2)),strip(last3.slice(-2),foot.slice(-2)));
    hole.add(strip(last3.slice(1,-1),foot.slice(1,-1)));
    [foot,...inside].forEach((l,i,all) => { if (i) paint.add(strip(all[i-1],l)); });
    const edge = front.slice(first+4,last-2), span = v => (v-edge[0][1])/(edge.at(-1)[1]-edge[0][1]);
    paint.add(zip(inside.at(-1),goal.map(span),edge,edge.map(p => span(p[1]))));
    // Crossed wires of the mesh, lying a little in front of the dark sheet.
    const wires = new Shape();
    if (!supra && inner > 1) {
      const sheetOf = new S.Skin([{ positions:hole.t.flatMap(t => [...t[0],...t[1],...t[2]]), indices:range(hole.t.length*3,i => i) }]);
      const on = (z,y) => { const h = sheetOf.hit([1.4,y,z],[-1,0,0],{far:.9}); return h && [h.p[0]+.0032,y,z]; };
      const pitch = .013, wide = .0042, top = high+.016;
      for (const sign of [-1,1]) for (let k = -14; k < 26; k++) {
        const zAt = y => .69+k*pitch+sign*(y-low)*.98;
        let run = [];
        const flush = () => {
          const pick = run.filter((_,i) => i === run.length-1 || i%8 === 0);
          if (pick.length > 1) wires.add(sheet(pick,{out:[1,0,0]}));
          run = [];
        };
        for (let y = low; y <= top; y += .0015) { const a = on(zAt(y)-wide/2,y), b = a && on(zAt(y)+wide/2,y); if (b) run.push([a,b]); else flush(); }
        flush();
      }
    }
    return { paint, hole, wires };
  }

  function shell(stance, detail) {
    const near = detail === 'near', far = detail === 'far', many = (a,b,c) => near ? a : far ? c : b;
    // ---- wheel openings and the rows of the side
    const wheels = [['front',stance.front],['rear',stance.rear]].map(([end,w]) => {
      const [a,b,c] = ARCH[id][end];
      const arc = range(many(45,25,13),(i,n) => { const t = Math.PI*i/(n-1); return [w.z-(t < Math.PI/2 ? a : b)*Math.cos(t),w.y+c*Math.sin(t)]; });
      return { w, a:w.z-a, b:w.z+b, wall:end === 'front' ? WALL[id] : .47, arc, round:(z,y) => Math.hypot((z-w.z)/(z < w.z ? a : b),(y-w.y)/c) };
    });
    const GAP = .0015; // the last whole row stands this far beside the opening
    const free = z => !wheels.some(a => z >= a.a-.012 && z <= a.b+.012);
    const wish = new Set(data.map(r => r[0]));
    const steps = many(84,46,22);
    for (let i = 1; i < steps; i++) wish.add(lerp(nose,tail,i/steps));
    const mark = supra ? [-1.02,-1,-.98,-.96,-.94,-.922,-.91,-.9,-.89,-.88,-.871,-.862,-.85,-.835,-.815] : [-.838,-.832,-.762,-.757,-.73,-.69,.406,.43,.442,.455,.468,.492];
    for (const z of far ? (supra ? [-.86] : [-.835]) : mark) wish.add(z);
    wish.add(z0); wish.add(z1);
    // Skin right before and right behind the side window, so that its ends close without a hole.
    const must = new Set([z0,z1,...(far ? [] : mark).filter(z => z > .4),G.z0,G.z1,G.from-4e-4,G.from,G.to,G.to+4e-4]);
    for (const z of must) wish.add(z);
    const { header, hatch, q0, q1, corners } = G, bend = many(7,5,3);
    const ringQ = (line,r,sign) => range(bend,(i,n) => line+sign*r*(1-Math.cos(i/(n-1)*Math.PI/2)));
    for (const q of [...ringQ(header,corners.screen[0],-1),...ringQ(hatch,corners.hatch[0],1),...ringQ(q1,corners.foot[0],-1)]) { const z = G.top(q,1)[2]; wish.add(z); must.add(z); }
    // The round end of the side window needs close rows.
    for (let i = 1; i < many(7,4,2); i++) { wish.add(G.to-(supra?.06:.12)*(1-Math.cos(i/many(7,4,2)*Math.PI/2))); wish.add(G.from+.1*(1-Math.cos(i/many(7,4,2)*Math.PI/2))); }
    if (!supra) for (const q of [-.2,-.183,-.167,-.143,-.138,-.131,-.122,-.11,-.09,-.065,-.035]) wish.add(G.top(q,1)[2]);
    let zs = [...wish].filter(free).map(z => [z,0]);
    for (const a of wheels) zs.push([a.a-GAP,0],...a.arc,[a.b+GAP,0]);
    // Rows of the glass and roof may lie above a wheel; there the row takes the height of the arch.
    for (const z of wish) for (const a of wheels) if (z > a.a+.004 && z < a.b-.004) {
      if (a.arc.some(p => Math.abs(p[0]-z) < .003)) continue;
      const i = a.arc.findIndex(p => p[0] > z), p = a.arc[i-1], q = a.arc[i];
      zs.push([z,lerp(p[1],q[1],(z-p[0])/(q[0]-p[0]))]);
    }
    zs.sort((a,b) => a[0]-b[0]);
    // Two rows less than a millimetre apart make slivers. The rows of an outline have to stay.
    const keep = r => must.has(r[0]) || wheels.some(a => a.arc.includes(r) || Math.abs(r[0]-a.a+GAP) < 1e-9 || Math.abs(r[0]-a.b-GAP) < 1e-9);
    zs = zs.reduce((list,r) => {
      const last = list.at(-1);
      if (last && r[0]-last[0] < 1e-3 && !(keep(r) && keep(last))) { if (keep(r)) list[list.length-1] = r; }
      else list.push(r);
      return list;
    },[]);

    const columns = range(COLUMNS,i => i).filter(i => !DROP[detail].includes(i));
    const arcs = far ? [0,2,4,6] : near ? [0,1,2,3,4,5,6] : [0,1,2,4,6];
    const flanks = zs.map(([z,y0]) => {
      const p = profile(z), rows = y0 ? above(p,y0) : p;
      const flare = (y,x) => x+.008*wheels.reduce((v,a) => Math.max(v,smooth(1.24,1,a.round(z,Math.max(y,a.w.y)))**2),0)*smooth(.2,.36,y);
      return [...columns.map(j => [flare(...rows[j]),rows[j][0],z]),...shoulder(z).filter((_,i) => arcs.includes(i)).slice(1)];
    });
    const skin = new Shape();
    const grid = (target, rows, pick) => { for (let i = 0; i < rows.length-1; i++) for (let j = 0; j < rows[i].length-1; j++) { const t = pick ? pick(i,j,rows) : target; if (t) t.quad(rows[i][j],rows[i][j+1],rows[i+1][j+1],rows[i+1][j]); } };
    // Turn a strip of the side so that most of it looks away from the car.
    const right = s => { let v = 0; for (const [a,b,c] of s.t) v += cross(sub(b,a),sub(c,a))[0]; return v < 0 ? s.flip() : s; };
    const sided = new Shape(), [first,last] = [FIRST,LAST].map(c => columns.indexOf(c));
    const isIn = zs.map(r => r[0] >= z0-1e-9 && r[0] < z1-1e-9), isEnd = zs.map((r,i) => i+1 < zs.length && !r[1] !== !zs[i+1][1]);
    grid(sided,flanks,(i,j) => isEnd[i] || isIn[i] && j >= first && j < last ? null : sided);
    const scoopRows = flanks.filter(r => r[0][2] >= z0-1e-9 && r[0][2] <= z1+1e-9);
    const { paint:lobe, hole:dark, wires } = scoopPatch(scoopRows,first,last,many(48,24,13),many(4,2,1));
    const turned = lobe.t.length; lobe.add(dark); right(lobe); dark.t = lobe.t.splice(turned);
    right(sided); sided.add(lobe);
    // Beside a wheel the last whole row ends in a flat face towards the tyre. Above the hub it meets the first row over the wheel.
    const wayUp = pts => { let l = 0; const a = pts.map((p,i) => i ? l += Math.hypot(...sub(p,pts[i-1])) : 0); return a.map(v => v/l); };
    const low = wheels.map(a => [a.a-GAP,a.b+GAP].map((z,back) => {
      const i = zs.findIndex(r => Math.abs(r[0]-z) < 1e-9), row = flanks[i], k = row.findIndex((p,j) => j > 0 && p[1] >= a.w.y), p = mix(row[k-1],row[k],(a.w.y-row[k-1][1])/(row[k][1]-row[k-1][1]));
      const next = flanks[back ? i-1 : i+1], tidy = pts => pts.filter((q,j) => !j || Math.hypot(...sub(q,pts[j-1])) > 1e-6), join = (A,B) => { if (A.length > 1 || B.length > 1) sided.add(right(zip(A,A.length > 1 ? wayUp(A) : [0],B,B.length > 1 ? wayUp(B) : [0]))); };
      // Where the step of the skirt lies above the hub, it has to run on from row to row without a notch.
      const step = columns.indexOf(KIT-3), c = row[step][1] > a.w.y+.004 ? step : 0;
      if (c) { join(tidy([p,...row.slice(k,c+1)]),tidy(next.slice(0,c+1))); join(row.slice(c),next.slice(c)); }
      else join(tidy([p,...row.slice(k)]),tidy(next));
      return [...row.slice(0,k),p];
    }));
    const body = new S.Skin([sided].map(q => ({ positions:q.t.flatMap(t => [...t[0],...t[1],...t[2]]), indices:range(q.t.length*3,i => i) })));
    skin.add(tag(sided,SIDE));

    // ---- roof, pillars and the frame of the rear window, all on the same rows
    const cabinRows = zs.map(r => r[0]).filter(z => z >= G.z0-1e-9);
    const kA = many(4,3,2), kB = many(7,5,3);
    const under = cabinRows.map(z => range(kA,(j,n) => G.side(z,lerp(0,G.low(z),j/(n-1)))));
    const over = cabinRows.map(z => range(kB,(j,n) => G.side(z,lerp(1,2,j/(n-1)))));
    const high = new Shape();
    for (const rows of [under,over]) { const s = new Shape(); grid(s,rows); high.add(s.facing([1,.6,0])); }
    skin.add(tag(high,HIGH));
    const across = [...new Set([...range(many(9,6,4),(i,n) => i/(n-1)),corners.screen[1],corners.hatch[1],corners.foot[1],...(supra ? [] : near ? [.1,.19,.23,.27,.3,.33,.358,.4,.44,.48,.52,.56,.6] : far ? [] : [.32,.42,.5])])].sort((a,b) => b-a);
    const roofQ = cabinRows.filter(z => z <= G.z1).map(z => [z,G.qAt(z)]);
    const plain = new Shape(), roof = new Shape(), pocket = new Shape();
    const part = (t0,q) => across.filter(t => t >= t0-1e-9).map(t => 1-(1-t)*(1-G.opening(q))/(1-t0));
    const cornersOf = [[q => q >= header-corners.screen[0]-1e-6 && q < header-1e-4,corners.screen[1],header,'after'],[q => q > hatch+1e-4 && q <= hatch+corners.hatch[0]+1e-6,corners.hatch[1],hatch,'before'],[q => q >= q1-corners.foot[0]-1e-6,corners.foot[1],q1,'after']];
    for (const [has,t0,lineQ] of cornersOf) {
      const qs = roofQ.map(r => r[1]).filter(has);
      const rows = qs.map(q => Math.abs(q-lineQ) < 1e-4 ? across.filter(t => t >= t0-1e-9).map(t => G.top(lineQ,t)) : part(t0,q).map(t => G.top(q,t)));
      const full = across.filter(t => t >= t0-1e-9).map(t => G.top(lineQ,t));
      if (Math.abs(qs.at(-1)-lineQ) > 1e-4 && lineQ > qs[0]) rows.push(full); else if (lineQ < qs[0]) rows.unshift(full);
      const s = new Shape(); grid(s,rows); (supra ? plain : roof).add(s.facing([0,1,0]));
    }
    const rq = [header,...roofQ.map(r => r[1]).filter(q => q > header+1e-4 && q < hatch-1e-4),hatch];
    if (supra) { const s = new Shape(); grid(s,rq.map(q => across.map(t => G.top(q,t)))); plain.add(s.facing([0,1,0])); }
    else scoop(rq,across,roof,pocket,grid);
    skin.add(tag(plain,PLAIN),tag(roof,supra ? PLAIN : ROOF));
    // Boot skin from the glass to the bumper.
    const bootZ = cabinRows.filter(z => z >= G.z1-1e-9);
    const lid = new Shape(); grid(lid,bootZ.map(z => across.map(t => G.boot((z-G.z1)/(tail-G.z1),t)))); skin.add(tag(lid.facing([0,1,0]),PLAIN));

    // ---- rounded edge of the wheel openings, one piece with the side so that the light flows round it
    const wells = [], trim = [], pins = [];
    wheels.forEach((a,w) => {
      const over = flanks.filter((_,i) => zs[i][1] && zs[i][0] >= a.a-1e-9 && zs[i][0] <= a.b+1e-9).map(r => r[0]), [front,rear] = low[w];
      const deep = p => lerp(.05,.125,smooth(a.w.y,.17,p[1])); // the flat face is widest at the bottom
      const far1 = 1+GAP/.0075; // the whole rows stand a little back, so their rounding is that much deeper
      const run = [...front.map(p => [p,[0,0,far1],front.at(-1)[0]-deep(p)]),...over.map(p => [p,unit([0,Math.min(0,a.w.y-p[1])-1e-6,a.w.z-p[2]]),9]),...rear.map(p => [p,[0,0,-far1],rear.at(-1)[0]-deep(p)]).reverse()];
      const lip = run.map(([[x,y,z],v,end]) => [...[[0,0],[.0012,.0032],[.0045,.0058],[.0095,.0068],[.03,.0075]].filter((_,i) => !far || i%2 === 0).map(([i,r]) => [x-i,y+v[1]*r,z+v[2]*r]),[Math.min(x-.03,end),y+v[1]*.0075,z+v[2]*.0075]]);
      const s = new Shape(); grid(s,lip); skin.add(tag(s.facing(p => [0,Math.min(0,a.w.y-p[1]),a.w.z-p[2]]),SIDE));
      archTrim(run,trim,many);
      // Further in the opening gets wider. In front it rises right behind the edge, because the turned tyre needs the room when the wheel moves up.
      const [high,long] = w ? [1.05,1.05] : [1.12,1.03], wide = p => [a.wall,a.w.y+Math.max(0,p[1]-a.w.y)*high+Math.min(0,p[1]-a.w.y),a.w.z+(p[2]-a.w.z)*long];
      const knee = p => { const q = wide(p), k = w ? .2 : lerp(.2,.75,smooth(.4,.9,(p[1]-a.w.y)/ARCH[id].front[2])); return [lerp(p[0],q[0],.2),lerp(p[1],q[1],k),lerp(p[2],q[2],k)]; }, inner = lip.map(r => r.at(-1));
      wells.push(sheet(inner.map(p => w ? [p,wide(p)] : [p,knee(p),wide(p)]),{out:p => [0,Math.min(0,a.w.y-p[1]),a.w.z-p[2]]}));
      wells.push(sheet(inner.slice(front.length,front.length+over.length).map(p => { const q = wide(p); return [q,[a.wall,Math.min(q[1],w ? footOf(q[2]) : .124),q[2]]]; }),{out:[1,0,0]}));
      if (far) return;
      // Pins hold the liner behind the edge, and screws the ends of skirt and bumper, on the flat face towards the tyre.
      const some = near ? 6 : 3, share = near ? t => .08+.24*2*t+(t > .5 ? .36 : 0) : t => lerp(.08,.92,t); // none right over the wheel, where the tyre comes up
      for (let i = 0; i < some; i++) { const k = Math.round(share(i/(some-1))*(over.length-1))+front.length, [,v] = run[k], e = lip[k].at(-1), T = sub(knee(e),e); pins.push([mix(e,knee(e),.3),unit(sub(v,mul(T,dot(v,T)/dot(T,T)))),.0062]); }
      for (const [leg,k] of [[front,1],[rear,-1]]) for (const y of near ? [.205,.265] : [.235]) {
        const i = leg.findIndex(p => p[1] >= y); if (i < 1) continue;
        const p = mix(leg[i-1],leg[i],(y-leg[i-1][1])/(leg[i][1]-leg[i-1][1] || 1));
        pins.push([[p[0]-.036,y,p[2]+k*(far1*.0075-.0004)],[0,0,k],.0056]);
      }
    });
    const lines = seams(detail,body), left = lit(skin);
    shape.add('QUARTERS',new Shape(),'paint',null,packed(pierce(cut(new Shape().add(left,otherSide(left))),lines.holes)));
    add('SHUTLINES',lines.dark,'black');
    if (trim.length) add('ARCH_TRIM',pair(new Shape().add(trim)),'gasket',null,{ crease:60 });
    if (pins.length) add('ARCH_PINS',pair(new Shape().add(pins.flatMap(([p,n,r]) => { const b = bolt(p,n,r,false); return [b.head,b.washer]; }))),'iron');
    // Not through the openings of the bumpers: a cut would tear holes into the wheel house behind them.
    shape.add('WHEEL_HOUSES',pair(new Shape().add(wells)),'underbody');
    add('SIDE_DUCT',pair(dark),far && !supra ? 'iron' : 'dark');
    if (wires.t.length) add('SIDE_MESH',pair(wires),'alloy');
    if (pocket.t.length) add('SCOOP_MOUTH',pair(pocket),'dark');

    bonnet(detail);
    under_(detail,wheels);
    running(detail,wheels);
  }
  // Rubber on the inner edge of a wheel opening: a soft bead over the folded lip.
  function archTrim(run, out, many) {
    const section = many([[.0095,.0062],[.0108,.0098],[.0155,.0108],[.0202,.0098],[.0215,.0062]],[[.0095,.0062],[.0155,.0104],[.0215,.0062]],null);
    if (!section) return;
    // The first and the last point lie behind the skirt. The rubber would run on to them as a thin line across the face.
    const way = run.slice(1,-1), rows = way.filter((_,i) => i === 0 || i === way.length-1 || i%2 === 0);
    out.push(sheet(rows.map(([[x,y,z],v]) => section.map(([i,r]) => [x-i,y+v[1]*r,z+v[2]*r])),{ out:p => { const w = p[2] < 0 ? -1.27 : 1.27; return [0,Math.min(0,.325-p[1]),w-p[2]]; } }));
  }

  // The hump of the Eclipse is the roof skin itself, lifted behind the mouth.
  const lift = follow([[-.143,.018],[-.137,.027],[-.126,.0325],[-.11,.0345],[-.085,.0335],[-.04,.0285],[0,.0235],[.15,.0145],[.3,.0105],[.45,.006],[.62,0]]);
  function scoop(rq, across, roof, pocket, grid) {
    const mouth = -.167, first = -.143, slot = .188, width = x => smooth(.285,.14,Math.abs(x));
    const up = (q,t,h) => plus(G.top(q,t),mul(G.topNormal(q,t),h));
    // The lower lip swells towards both ends until it meets the upper one.
    const lower = (q,t) => { const x = G.top(q,t)[0]; return up(q,t,lift(first)*width(x)*smooth(.1,slot,x)*smooth(-.2,mouth,q)); };
    const raised = (q,t) => up(q,t,lift(q)*width(G.top(q,t)[0]));
    const a = new Shape(), b = new Shape(), before = rq.filter(q => q < mouth-1e-3), after = rq.filter(q => q > first+1e-3);
    grid(a,[...before,mouth].map(q => across.map(t => lower(q,t))));
    grid(b,[first,...after].map(q => across.map(t => raised(q,t))));
    roof.add(a.facing([0,1,0]),b.facing([0,1,0]));
    // Skin beside the mouth, and the dark room behind it.
    const face = new Shape(), inside = [];
    for (let j = 0; j < across.length-1; j++) {
      const [t,u] = [across[j],across[j+1]];
      if (G.top(mouth,t)[0] > slot+1e-3 && G.top(mouth,u)[0] > slot-.004) face.quad(lower(mouth,t),lower(mouth,u),raised(first,u),raised(first,t));
      else { if (!inside.length) inside.push(t); inside.push(u); }
    }
    roof.add(face.facing([0,1,-.5]));
    const room = inside.map(t => { const x = G.top(mouth,t)[0], h = lift(first)*width(x), l = h*smooth(.1,slot,x), end = -.05, top = Math.max(l+.0004,lift(end)*width(x)-.003);
      return [lower(mouth,t),up(mouth+.02,t,l*.5),up(end,t,.0004),up(end,t,top),up(-.11,t,Math.max(l*.5+.0006,lift(-.11)*width(x)-.005)),raised(first,t)]; });
    const r = new Shape(); grid(r,room);
    pocket.add(r.facing(p => sub(plus(G.top(-.09,0),[p[0],.012,0]),p)));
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
    add('BONNET',sheet(fold,{out:[0,1,0]}),'paint',hoodUV);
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
    add('COWL',[s,...pair(new Shape().add([cap,wall]))],'black');
    if (far) return;
    // Ribs across the channel, as in the plastic grille over the air inlet of the cabin.
    const ribs = range(near ? 56 : 20,(i,N) => { const t = .94*(2*i/(N-1)-1), a = point(1,t), b = G.top(G.q0,t), P = (k,h) => plus(mix([a[0],a[1]-.0135,a[2]+.003],[b[0],b[1]-.0125,b[2]],k),[0,h,0]), w = near ? .0016 : .003;
      return loft([0,1].map(k => [[-w,-.004],[-w*.6,.0035],[w*.6,.0035],[w,-.004]].map(([x,h]) => plus(P(k,h),[x,0,0]))),{ closed:false }).facing([0,1,0]); });
    add('COWL_RIBS',ribs,'black');
    if (supra) return; // front.js brings the washer jets of the Supra
    // Two washer jets on the bonnet: a flat foot and a small ball that points at the glass.
    const jets = [];
    for (const x of [-.24,.24]) {
      const z = rearEdge(x/at(-.8)[4])-.055, p = [x,hood(z,x),z], N = unit(cross(sub([x,hood(z+.01,x),z+.01],p),sub([x+.01,hood(z,x+.01),z],p))), up = N[1] < 0 ? mul(N,-1) : N, U = unit(cross(up,[0,0,1])), V = cross(up,U), put = ([h,b,c]) => plus(p,plus(mul(up,h),plus(mul(U,b*.8),mul(V,c*1.35))));
      jets.push(S.lathe([[-.001,.0125],[.0012,.0122],[.0042,.0098],[.0058,.0060],[.0062,0]],near ? 18 : 8,{ place:put }));
      if (near) jets.push(S.lathe([[-.003,.0032],[.0026,.0030],[.0034,.0018],[.0034,0]],8,{ place:([a,b,c]) => plus(p,plus(mul(up,.0046+c),plus(mul(U,b),[0,0,.0060+a]))) }));
    }
    add('WASHER_JETS',jets,'black');
  }

  // All shut lines: what is cut out of the skin and what is dark. From further away a dark line on the skin does.
  function seams(detail, body) {
    const near = detail === 'near', d = DOORS[id], fine = rows => curve(rows,near ? 5 : 2), out = { dark:[], holes:[] };
    const put = ({ p, n }, sides, ring, rubber) => { const g = near ? slot(p,n,ring,rubber) : groove(p,n,ring); for (const k of sides) out.dark.push(k > 0 ? g : g.map(S.mirror)); };
    const onSide = (rows, sides = [1,-1], ring = false) => {
      const t = traced(rows,body), h = rows.length >> 1; if (ring) t.n[rows.length-1] = t.n[0];
      put(t,sides,ring);
      if (near) for (const k of sides) for (const half of ring ? [[0,h+1],[h,rows.length]] : [undefined]) out.holes.push({ path:slotOf(t.p,t.n,q => [q[2],q[1]],ring,half), flat:q => [q[2],q[1]], near:q => q[0]*k > .55 });
    };
    const onSkin = rows => {
      const s = rows.map(([z,x]) => G.skin(z,x)), t = { p:s.map(a => a.p), n:s.map(a => a.n) }; put(t,[1,-1],false,true);
      if (near) for (const k of [1,-1]) out.holes.push({ path:slotOf(t.p,t.n,q => [q[2],q[0]]), flat:q => [q[2],q[0]*k], near:q => q[1] > .83 && q[0]*k > -.05 });
    };
    // Floor of the gap beside the bonnet.
    const gap = range(near ? 40 : 14,(i,n) => { const z = lerp(nose,rearEdge(1),i/(n-1)), b = G.belt(z); return [[b[0]+.0012,b[1]-.0012,z],[b[0]-.0006,b[1]-.0045,z],[b[0]-.0034,b[1]-.0045,z]]; });
    out.dark.push(...pair(sheet(gap,{out:[0,1,0]})));
    // Round the door in one line. Both ends run up to the edge of the glass, under its seal, and its foot lies right above the skirt.
    const upTo = ([z]) => [z,G.belt(z)[1]-3e-4], a = d.front.at(-1)[0], b = d.rear.at(-1)[0], foot = z => [z,lines.ledge(z)+(supra ? .0058 : .0062)];
    onSide([...fine([upTo(d.front[0]),...d.front.slice(1,-1),foot(a)]).slice(0,-1),...fine(range(near ? 13 : 9,(i,n) => foot(lerp(a,b,i/(n-1))))).slice(0,-1),...fine([foot(b),...d.rear.slice(1,-1).reverse(),upTo(d.rear[0])])]);
    const list = supra ? {
      side: [[[.7145,.559],[.8,.561],[.9,.563],[.981,.564]]],
      top: [ // seams of the roof panel, and the hatch down to the tail lamp
        [[.026,.63],[.026,.57],[.025,.5],[.02,.4],[.012,.25],[.008,.1],[.008,0]],
        [[.612,.61],[.61,.57],[.605,.5],[.6,.35],[.595,.15],[.595,0]],
        [[.742,0],[.744,.15],[.752,.3],[.775,.4],[.82,.475],[.9,.55],[1,.605],[1.1,.638],[1.2,.66],[1.32,.678],[1.45,.69],[1.6,.692],[1.75,.688],[1.86,.678],[1.93,.665],[1.985,.64]]
      ]
    } : {
      side: [[[-.912,.514],[-.84,.516],[-.7645,.518]],[[.5135,.542],[.65,.544],[.8,.546],[.905,.547]]],
      top: [
        [[.655,0],[.655,.2],[.652,.35],[.65,.45],[.655,.52],[.668,.56],[.69,.6]],
        [[1.6,.545],[1.7,.54],[1.8,.53],[1.92,.52],[2.045,.512]]
      ]
    };
    for (const l of list.side) onSide(fine(l));
    for (const l of list.top) onSkin(fine(l));
    // Fuel flap, on the right side only.
    const flap = S.ccw(FLAP[id].filter((_,i) => near || i%2 === 0)).flatMap((p,i,o) => { const q = o[(i+1)%o.length], n = Math.max(1,Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/.024)); return range(n,k => mix(p,q,k/n)); });
    onSide([...flap,flap[0]],[-1],true);
    return out;
  }

  function under_(detail, wheels) {
    const near = detail === 'near', out = [];
    // It is narrow between the front wheels, because the turned tyre comes in there. On the Eclipse the floor of front.js begins ahead of them.
    const [f] = wheels;
    add('UNDERPAN',sheet([-1,1].map(s => [[.51,supra ? -2.10 : -1.66],[.51,f.a+.02],[f.wall+.003,f.a+.06],[f.wall+.003,f.b-.06],[.51,f.b-.02],[.51,.93],[.51,1.92],[.36,2.10]].map(([x,z]) => [s*x,.128,z])),{out:[0,-1,0]}),'underbody');
    for (const [a,b] of [[nose,wheels[0].a-.0015],[wheels[1].b+.0015,tail]]) out.push(sheet(range(14,(i,n) => { const z = lerp(a,b,i/(n-1)); return [[.49,.13,z],[flank(z,base)+.0005,base+.0005,z]]; }),{out:[0,-1,0]}));
    // Floor between the skirts.
    const [a,b] = [wheels[0].b+.0015,wheels[1].a-.0015];
    out.push(sheet(range(near ? 30 : 12,(i,n) => { const z = lerp(a,b,i/(n-1)), p = profile(z)[0]; return [[.49,.13,z],[p[1],p[0],z]]; }),{out:[0,-1,0]}));
    add('CLOSEOUTS',pair(new Shape().add(out)),'black');
    // From the seats one looks past the carpet on the back of that floor, which is not drawn. So it has an upper side too, a little higher.
    // It starts under the edge of the carpet, or it would come up through the carpet, the mats and the sill plates.
    const inside = range(near ? 14 : 5,(i,n) => { const z = lerp(a,b,i/(n-1)), p = profile(z)[0]; return [[.69,.1505,z],[p[1]-.012,Math.max(p[0]+.014,.150),z]]; });
    shape.add('FLOOR_INNER',pair(sheet(inside,{out:[0,1,0]})),'carpet',null,{ slot:'INTERIOR' });
    // On the Eclipse rear.js takes the floor away behind the rear axle and builds a room of its own. Beside and behind the wheel house a
    // slit stayed open there, and one at the front edge of that room and beside the exhaust, so a dark piece lies above each.
    if (!supra) { const y = .205, patch = (x0,x1,z0,z1) => sheet([[[x0,y,z0],[x0,y,z1]],[[x1,y,z0],[x1,y,z1]]],{out:[0,-1,0]});
      const wall = (x,z,y0,y1) => sheet([y0,y1].map(h => [[-x,h,z],[x,h,z]]),{out:[0,0,-1]}), step = new Shape().add([wall(.51,1.2485,.0925,.1290),wall(.66,1.7015,.172,.242)]), cover = sheet([.16,.2498].map(x => [[x,.190,1.703],[x,.246,1.94]]),{out:[0,-1,0]});
      shape.add('REAR_SEALS',new Shape().add([step,cover,...pair(new Shape().add([patch(.36,.462,1.235,1.67),patch(.44,.745,1.552,1.76),sheet([1.235,1.43,1.6,1.69].map(z => [[.456,footOf(z),z],[.456,.215,z]]),{out:[-1,0,0]})]))]),'black'); }
    if (!supra && !(detail === 'far')) add('NEON_CLIPS',[-1,1].flatMap(s => range(5,i => S.box(.032,.016,.020,{ bevel:near ? .003 : 0, place:S.move(s*.66,.137,-.76+.375*i) }))),'black');
    if (!supra) add('NEON_TUBES',[-1,1].map(s => line([[s*.66,.13,-.84],[s*.66,.13,.82]],.01)),'ledGreen',null,{lamp:'glow'});
  }

  // Behind the rear wheels the floor lies higher. The wall of the wheel house and the seals beside it go up with it, or a corner hangs down under the bumper.
  function footOf(z) { return supra ? lerp(.124,.300,smooth(1.10,1.50,z)) : z < 1.6 ? Math.max(.124,lerp(.0895,.155,(z-1.25)/.35)) : lerp(.155,.192,(z-1.6)/.1); }

  // What hangs under the car and in the wheel houses. The floor lies low, so all of it stays within three centimetres below it.
  function running(detail, wheels) {
    if (detail === 'far') return;
    const near = detail === 'near', seg = near ? 14 : 7, floor = [], metal = [], pipe = [], black = [], bolts = [], springs = [], pads = [], F = .128;
    // Pressed ribs along the floor and two cross members.
    const rib = (x, z0, z1, w = .024, h = .006) => floor.push(loft([[z0,-.002],[z0+.016,h],[z1-.016,h],[z1,-.002]].map(([z,k]) => [[x-w,F+.0004,z],[x-w*.55,F-k,z],[x+w*.55,F-k,z],[x+w,F+.0004,z]]),{ closed:false }).facing([0,-1,0]));
    for (const x of [-.44,-.34,-.24,.27,.36,.45]) { rib(x,-.84,-.20); rib(x,-.10,.62); }
    for (const z of [-.90,.80]) metal.push(S.box(.86,.022,.070,{ bevel:near ? .006 : 0, place:S.move(0,F-.004,z) }));
    // The exhaust: a pipe with two flanges and a flat silencer in its middle. At the rear it goes up over the axle to the part in rear.js.
    const way = curve(supra ? [[.02,.140,-.86],[.03,.129,-.70],[.05,.128,-.30],[.07,.128,.10],[.12,.128,.55],[.26,.131,.95],[.38,.150,1.22],[.40,.21,1.36]] : [[.02,.140,-.86],[.03,.129,-.70],[.05,.128,-.30],[.07,.128,.10],[.12,.128,.55],[.28,.131,.95],[.40,.150,1.22],[.45,.22,1.42]],near ? 5 : 2);
    pipe.push(S.tube(way,.027,{ seg }));
    pipe.push(loft([[-.17,.35],[-.155,.85],[-.13,1],[.13,1],[.155,.85],[.17,.35]].map(([z,k]) => S.roundRect(.15*k,.052*lerp(.85,1,k),.024*k,near ? 4 : 2).map(([x,y]) => [.085+x+z*.08,.128+y,.27+z]))));
    for (const z of [-.42,.62]) { const p = way.reduce((q,r) => Math.abs(r[2]-z) < Math.abs(q[2]-z) ? r : q); for (const k of [-.0045,.0045]) metal.push(S.plate(S.roundRect(.096,.044,.020,near ? 4 : 2),.006,{ place:([u,v,w]) => [p[0]+u,p[1]+v,p[2]+k-.003+w] })); if (near) for (const u of [-.037,.037]) { const b = bolt([p[0]+u,p[1],p[2]-.0075],[0,0,-1],.0055,false); bolts.push(b.head,b.washer); } }
    if (near) for (const z of [-.88,.03,.74]) { const p = way.reduce((q,r) => Math.abs(r[2]-z) < Math.abs(q[2]-z) ? r : q); black.push(S.box(.022,.018,.030,{ bevel:.004, place:S.move(p[0]+.040,p[1]-.002,p[2]) })); } // rubber hangers
    // Plugs in the floor, and the lines for brake and fuel in their clips.
    if (near) {
      for (const [x,z] of [[-.30,-.60],[-.30,.42],[.40,-.60],[.40,.42],[-.40,.05],[.31,.05]]) { const b = S.lathe([[-.001,.016],[.0024,.0150],[.0030,.0120],[.0016,.0100],[.0016,0]],14,{ place:([a,b_,c]) => [x+b_,F-a,z+c] }); black.push(b); }
      for (const x of [-.130,-.142,-.154]) metal.push(S.tube([[x,.1245,-.84],[x,.1245,0],[x,.1245,.74]],.0026,{ seg:5 }));
      for (const z of [-.70,-.38,-.06,.26,.58]) black.push(S.box(.036,.008,.012,{ bevel:.0015, place:S.move(-.142,.1235,z) }));
    }
    // Pads for the jack behind the skirts, on a folded rail.
    const under = z => profile(z)[0];
    for (const s of [1,-1]) {
      const zs = range(near ? 9 : 4,(i,n) => lerp(-.72,.72,i/(n-1))), Y = z => Math.max(F,under(z)[0]); // no lower than the skirt, so it does not show from the side
      black.push(loft(zs.map(z => { const x = s*(under(z)[1]-.045); return [[x-.0015,.003],[x-.0015,-.007],[x+.0015,-.007],[x+.0015,.003]].map(([a,b]) => [a,Y(z)+b,z]); })));
      for (const z of supra ? [-.66,.52] : [-.64,.56]) { const x = s*(under(z)[1]-.045); pads.push(S.box(.046,.018,.090,{ bevel:near ? .004 : 0, place:S.move(x,Y(z)-.004,z) })); if (near) pads.push(...[-.012,.012].map(a => S.box(.006,.004,.074,{ place:S.move(x+a,Y(z)-.0145,z) }))); }
      if (near) for (let i = 0; i < 8; i++) { // screws along the lower edge of the skirt
        const z = lerp(-.70,.68,i/7), [[y0,x0],[y1,x1]] = profile(z), p = [lerp(x0,x1,.60),lerp(y0,y1,.60),z], n = unit([y1-y0,-(x1-x0),0]), b = bolt([s*p[0],p[1],z],[s*n[0],n[1],0],.0048,false); bolts.push(b.head,b.washer);
      }
    }
    // In each wheel house: a lower arm of two tubes with rubber bushes, a track rod and a damper in its spring. The front wheels need
    // room to turn, so everything there stays close to the wall.
    wheels.forEach((a,i) => {
      // The front wheels turn by 50 degrees and more. Between the inner sides of the tyre at both ends only a wedge stays free: 13 cm deep at the hub
      // and 9 cm wide to each side at the wall. So the arms stand close together there.
      const { y, z } = a.w, front = !i, X = front ? .518 : .612, wall = a.wall-.010, inside = a.w.centreX-a.w.width/2;
      const ball = [Math.min(X,inside-.018),y-.125,z], strut = [front ? .486 : .528,0,z+(front ? 0 : .012)], high = y+.285, low_ = y-.045, one = [], coil = [], rubber = [];
      for (const k of front ? [-.068,.068] : [-.13,.12]) { one.push(S.tube([[wall-.01,y-.118,z+k],[lerp(wall,ball[0],.55),y-.124,z+k*.52],ball],.0125,{ seg:near ? 9 : 5, flat:[1,.72], up:[0,1,0] })); const [e,r] = front ? [.014,.0165] : [.022,.0195]; rubber.push(S.tube([[wall+.002,y-.118,z+k-e],[wall+.002,y-.118,z+k+e]],r,{ seg:near ? 10 : 6 })); }
      one.push(S.tube(front ? [[wall-.01,y-.062,z+.052],[.474,y-.065,z+.046]] : [[wall-.01,y-.062,z-.115],[ball[0]-.004,y-.066,z-.108]],.0078,{ seg:near ? 8 : 5 }));
      one.push(S.lathe([[-.024,.012],[-.020,.021],[.010,.021],[.022,.014],[.022,0]],near ? 12 : 6,{ place:([p,b,c]) => [ball[0]+b,ball[1]+p,ball[2]+c] }));
      const post = (rows, n) => S.lathe(rows,n,{ place:([p,b,c]) => [strut[0]+b,p,strut[2]+c] });
      one.push(post([[y-.115,0],[y-.115,.019],[low_,.0225],[low_+.004,.0375],[low_+.010,.0375],[low_+.012,.020],[y+.10,.020],[y+.104,.0085],[high,.0085]],near ? 14 : 7));
      if (near) { const turns = 6, n = turns*11; coil.push(S.tube(range(n+1,j => { const t = j/n, w = t*turns*2*Math.PI; return [strut[0]+.0335*Math.cos(w),lerp(low_+.014,high-.012,t),strut[2]+.0335*Math.sin(w)]; }),.0048,{ seg:5 })); }
      else coil.push(post([[low_+.012,.036],[high-.01,.036]],7));
      rubber.push(post([[high-.012,.040],[high,.043],[high+.030,.043]],near ? 14 : 7));
      metal.push(...pair(new Shape().add(one))); springs.push(...pair(new Shape().add(coil))); black.push(...pair(new Shape().add(rubber)));
    });
    add('FLOOR_RIBS',floor,'grille'); add('EXHAUST_PIPE',pipe,'steel'); add('ARMS',metal,'iron'); add('SPRINGS',springs,'blueGrey',null,{ crease:60 });
    add('UNDER_RUBBER',black,'black'); add('JACK_PADS',pads,'rubber');
    if (bolts.length) add('UNDER_BOLTS',bolts,'steel');
  }

  return shell;
};
