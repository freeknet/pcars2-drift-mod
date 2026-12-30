// Roof, glass, pillars, seals, wipers, mirrors and door handles of both cars.
// The painted skin of the greenhouse belongs to the side panels, so shell.js builds it with
// the helpers of greenhouse(). Glass and rubber are here and lie on the same surface.
'use strict';
const S = require('../delorean/textures/shapes');
const { Shape, curve, range, sheet, move, chain, turn, mix, lerp, clamp, smooth, loft, plate, box, roundRect, add: plus, sub, mul, dot, cross, unit } = S;
const { sideUV, decal } = require('./paint');

// A button head bolt with a hexagon hole and its washer. It stands on p and looks along n; r is the radius of the head.
function bolt(p, n, r, near) {
  const U = unit(cross(Math.abs(n[1]) < .9 ? [0,1,0] : [0,0,1],n)), V = cross(n,U), place = ([a,b,c]) => plus(p,plus(mul(n,a*r),plus(mul(U,b*r),mul(V,c*r)))), turned = (rows,seg) => S.lathe(rows,seg,{ place });
  if (!near) return { washer:turned([[-.2,1.45],[.26,1.4],[.26,.7]],7), head:turned([[.2,1],[.62,.82],[.78,0]],6) };
  return { washer:turned([[-.2,1.5],[.25,1.48],[.32,1.38],[.32,.85]],12), head:new Shape().add(turned([[.30,1],[.55,.95],[.84,.52]],12),turned([[.84,.52],[.80,.44],[.40,.40],[.40,0]],6)) };
}

// The middle line of glass and roof, and the edge where they meet the pillars.
// [z and y of the middle, z, x and y of the edge, how late the section rolls off]
const TOPS = {
  supra: [
    [-.69,.878,-.555,.7,.883,2.2],[-.6,.921,-.476,.68,.925,2.2],[-.5,.97,-.389,.654,.969,2.2],
    [-.4,1.021,-.302,.625,1.016,2.2],[-.3,1.071,-.214,.595,1.067,2.2],[-.2,1.122,-.134,.563,1.113,2.2],
    [-.1,1.168,-.056,.532,1.155,2.2],[-.02,1.199,.008,.512,1.172,2.2],[.1,1.233,.12,.5,1.189,2.2],
    [.2,1.249,.22,.493,1.203,2.2],[.3,1.254,.31,.488,1.209,2.2],[.4,1.254,.405,.485,1.21,2.2],
    [.5,1.251,.5,.482,1.206,2.2],[.6,1.243,.6,.478,1.197,2.2],[.7,1.228,.705,.47,1.18,2.4],
    [.8,1.211,.815,.462,1.162,2.8],[.9,1.189,.905,.482,1.145,2.8],[1,1.165,.995,.507,1.125,2.6],
    [1.15,1.124,1.135,.556,1.084,2.4],[1.3,1.082,1.275,.586,1.041,2.2],[1.45,1.032,1.41,.604,.999,2.2],
    [1.58,.993,1.525,.608,.973,2.2],[1.66,.973,1.59,.602,.958,2.2]
  ],
  eclipse: [
    [-1.06,.85,-.79,.712,.845,2.2],[-.9,.928,-.668,.677,.922,2.2],[-.75,1.008,-.554,.644,.985,2.2],
    [-.6,1.089,-.44,.609,1.036,2.2],[-.45,1.162,-.326,.577,1.095,2.2],[-.33,1.205,-.235,.552,1.146,2.2],
    [-.2,1.232,-.15,.532,1.178,2.2],[-.1,1.249,-.07,.52,1.196,2.2],[0,1.262,.02,.51,1.21,2.2],
    [.15,1.271,.16,.5,1.222,2.2],[.3,1.274,.3,.494,1.226,2.2],[.45,1.273,.45,.49,1.222,2.4],
    [.6,1.269,.6,.484,1.208,3],[.7,1.265,.7,.478,1.188,3.8],[.77,1.257,.78,.472,1.165,4.4],
    [.87,1.233,.875,.488,1.127,4],[1,1.194,.99,.512,1.083,3.2],[1.15,1.15,1.125,.54,1.035,2.8],
    [1.3,1.108,1.26,.559,.998,2.6],[1.45,1.068,1.39,.568,.977,2.4],[1.58,1.03,1.5,.568,.966,2.2],
    [1.69,1.003,1.585,.55,.958,2.2]
  ]
};
// Upper edge of the side window: z, x, y. It starts and ends on the lower edge.
const ARCS = {
  supra: [
    [-.473,.752,.887],[-.423,.736,.918],[-.35,.716,.955],[-.25,.694,1.005],[-.2,.682,1.035],[-.137,.665,1.069],
    [-.074,.646,1.101],[-.01,.628,1.128],[.05,.613,1.146],[.12,.601,1.161],[.18,.594,1.17],[.25,.59,1.176],
    [.31,.588,1.178],[.38,.588,1.178],[.44,.589,1.177],[.57,.594,1.168],[.63,.599,1.159],[.7,.607,1.145],
    [.76,.619,1.1275],[.82,.632,1.1055],[.87,.647,1.083],[.91,.661,1.0615],[.938,.674,1.042],[.956,.684,1.026],[.968,.69,1.0125],[.9735,.694,1]
  ],
  eclipse: [
    [-.7,.774,.84],[-.631,.739,.893],[-.5,.705,.98],[-.417,.672,1.036],[-.33,.648,1.081],[-.239,.627,1.117],
    [-.15,.611,1.144],[-.061,.6,1.163],[.03,.591,1.175],[.116,.585,1.182],[.2,.581,1.185],[.28,.58,1.185],
    [.38,.581,1.179],[.513,.586,1.161],[.644,.603,1.132],[.73,.618,1.109],[.82,.636,1.081],[.9,.65,1.055],
    [.99,.667,1.023],[1.08,.681,.995],[1.167,.692,.971],[1.24,.698,.957],[1.283,.7,.952]
  ]
};
// Lower edge where it leaves the door line (height only), and the soft middle of the rear pillar.
const SILLS = { supra: [[.7,0],[.8,0],[.857,.0015],[.9,.0055],[.93,.0185],[.9475,.035],[.96,.052],[.968,.0645],[.9735,.0795]] };
const HAUNCH = [[.7,.607,1.145],[.76,.62,1.122],[.82,.637,1.092],[.88,.655,1.058],[.93,.673,1.029],[.985,.691,1],[1.05,.708,.971],[1.15,.722,.95],[1.3,.73,.94],[1.45,.733,.935],[1.6,.73,.929]];

// The doors and the tops of the wings are fuller than the plain stations of body.js. Bumpers and
// lamps start on those stations, so the difference fades out before nose and tail.
// [z, more half width, more half width at the glass, height of the sill line's half width, how full from 0 to 1]
const FULLER = {
  supra: [[-1.5,0,0,0,0],[-1.28,.001,0,0,.5],[-1.06,-.004,.004,0,.9],[-.98,.001,.008,0,1],[-.88,.015,.014,0,1],[-.69,.042,.026,0,1],
    [-.5,.053,.031,0,1],[.1,.057,.028,0,1],[.57,.049,.022,0,1],[.85,.032,.018,0,1],[1,.022,.013,0,1],[1.24,.004,.004,0,.6],[1.5,0,0,0,0]],
  eclipse: [[-1.85,0,0,0,0],[-1.5,0,0,0,.9],[-1.1,.001,0,.01,1],[-.95,.014,0,.03,1],[-.88,.022,.002,.04,1],[-.79,.026,.014,.043,1],[-.7,.028,.052,.043,1],
    [-.6,.029,.046,.044,1],[-.46,.03,.038,.045,1],[.1,.029,.031,.044,1],[.59,.023,.025,.034,1],[.87,.012,.017,.026,1],[1.24,0,.004,.01,1],[1.45,0,0,0,.8],[1.8,0,0,0,0]]
};
const FULL = { supra: { hang:.05, late:4, bend:[.32,.75] }, eclipse: { hang:.025, late:4.5, bend:[.3,.68] } };
function fuller(shape) {
  if (shape.fuller) return shape;
  const { supra } = shape, id = supra ? 'supra' : 'eclipse', more = table(FULLER[id],8), F = FULL[id];
  const at = z => { const r = [...shape.at(z)], m = more(z); r[1] += m[1]; r[4] += m[2]; r[5] += m[3]; return r; };
  const hang = (z, top) => lerp((supra ? .05 : .08)*Math.min(1,(top-.16)/.6),F.hang,more(z)[4]);
  function flank(z, y) {
    const [,w,top,,,sill] = at(z), t = (y-.16)/(top-.16);
    if (t < .5) return w-(w-sill)*(1-t/.5)**2;
    return w-hang(z,top)*((Math.min(t,1)-.5)/.5)**lerp(supra ? 3 : 2.2,F.late,more(z)[4]);
  }
  // At the Supra the top of the rear wing is flatter, so a soft valley forms where the pillar stands on it.
  function shoulder(z) {
    const [,w,h,c,x] = at(z), k = more(z)[4], from = [w-hang(z,h),h,z], to = [x,c-.022,z];
    const bend = [lerp(from[0],x,lerp(.38,F.bend[0],k)),lerp(h,to[1],lerp(.72,F.bend[1],k)+(supra ? .17*smooth(.62,.8,z)*smooth(1.8,1.4,z) : 0)),z];
    return range(7,(i,n) => mix(mix(from,bend,i/(n-1)),mix(bend,to,i/(n-1)),i/(n-1)));
  }
  function hood(z, x) {
    const [,,,c,half,,rise] = at(z), t = Math.min(1,Math.abs(x)/half);
    return c-.022*t*t+rise*(1-t**2.6);
  }
  return { ...shape, fuller:true, at, flank, shoulder, hood };
}

const table = (rows, steps = 10) => {
  const list = curve(rows, steps);
  return z => {
    if (z <= list[0][0]) return list[0];
    const i = list.findIndex(r => r[0] >= z);
    if (i < 0) return list.at(-1);
    const a = list[i-1], b = list[i];
    return mix(a, b, (z-a[0])/(b[0]-a[0] || 1));
  };
};

function greenhouse(plain) {
  const shape = fuller(plain);
  const { supra, tail, at, hood, shoulder } = shape, id = supra ? 'supra' : 'eclipse';
  const rows = table(TOPS[id]);
  const q0 = TOPS[id][0][0], q1 = TOPS[id].at(-1)[0];
  const header = supra ? -.02 : -.33, hatch = supra ? .8 : .77; // z of the glass edges in the middle
  const top = (q, t) => {
    const [,yc,zu,xu,yu,e] = rows(q);
    return [xu*t, yc+(yu-yc)*Math.abs(t)**e, q+(zu-q)*t*t];
  };
  const z0 = top(q0,1)[2], z1 = top(q1,1)[2];
  // The q of the row whose edge lies at z.
  const back = curve(TOPS[id],10).map(r => [r[2],r[0]]);
  const qAt = z => {
    if (z <= z0) return q0;
    const i = back.findIndex(r => r[0] >= z);
    if (i < 0) return q1;
    const [a,b] = [back[i-1],back[i]];
    return lerp(a[1],b[1],(z-a[0])/(b[0]-a[0]));
  };
  // Painted skin behind the rear glass, from the glass edge to the bumper.
  const last = at(tail)[4]*.86;
  const boot = (s, t) => {
    const a = top(q1,t), x = lerp(a[0],last*t,s), z = lerp(a[2],tail,s);
    return [x, hood(z,x)+(a[1]-hood(a[2],a[0]))*(1-smooth(0,.75,s)), z];
  };
  const belt = z => { const r = at(z); return [r[4],r[3]-.022,z]; };
  const edge = z => z <= z1 ? top(qAt(z),1) : boot((z-z1)/(tail-z1),1);

  const arc = table(ARCS[id]), haunch = supra && table(HAUNCH), sill = supra && table(SILLS.supra);
  const from = ARCS[id][0][0], to = ARCS[id].at(-1)[0], end = HAUNCH.at(-1);
  const mid = z => {
    const b = belt(z);
    if (z < from) { // the short piece ahead of the window
      const k = clamp((z-z0)/(from-z0),0,1), p = arc(from), c = belt(from);
      return plus(b, mul(sub([p[1],p[2],from],c),k));
    }
    if (z <= (supra ? .7 : to)) { const [,x,y] = arc(z); return [x,y,z]; }
    if (!supra) { const k = .3*smooth(to-.02,to+.25,z), p = mix(b,edge(z),k); return [p[0],p[1]+.012*k,z]; }
    if (z <= end[0]) { const [,x,y] = haunch(z); return [x,y,z]; }
    const c = belt(end[0]);
    return [b[0]+end[1]-c[0], b[1]+end[2]-c[1], z];
  };
  // Direction of the roof at its edge, in the plane of the section and pointing to the middle.
  function lean(z) {
    if (z > z1) { const a = boot((z-z1)/(tail-z1),1), y = shape.hood(z,a[0]-.03)-shape.hood(z,a[0]); return unit([-.03,y,0]); }
    const a = top(qAt(z),1), q = qAt(z), t = .96;
    let lo = q-.3, hi = q+.3;
    for (let i = 0; i < 24; i++) { const m = (lo+hi)/2; if (top(m,t)[2] < z) lo = m; else hi = m; }
    const b = top((lo+hi)/2,t);
    return unit([b[0]-a[0],b[1]-a[1],0]);
  }
  const hermite = (p, m, q, n, t) => {
    const a = 2*t**3-3*t*t+1, b = t**3-2*t*t+t, c = 3*t*t-2*t**3, d = t**3-t*t;
    return p.map((v,i) => v*a+m[i]*b+q[i]*c+n[i]*d);
  };
  // Section of the side from the belt line (v 0) over the window edge (v 1) to the roof (v 2).
  const cache = new Map();
  function section(z) {
    if (cache.has(z)) return cache.get(z);
    const a = belt(z), b = mid(z), c = edge(z), d1 = unit(sub(b,a)), d2 = unit(sub(c,b)), l1 = Math.hypot(...sub(b,a)), T = unit(plus(mul(d1,smooth(.004,.06,l1)),d2));
    const l2 = Math.hypot(...sub(c,b)), sh = shoulder(z), foot = unit(sub(sh[6],sh[5]));
    // Glass stands on the belt. Behind it the rear pillar flows out of the shoulder.
    const s1 = unit(mix(plus(d1,mul(sub(d1,T),.5)),plus(d1,foot),supra ? smooth(.78,1.03,z)*lerp(.25,1,smooth(1.35,1.7,z)) : smooth(to,to+.2,z)));
    const g = v => v <= 1 ? hermite(a,mul(s1,l1),b,mul(T,l1),v) : hermite(b,mul(T,l2),c,mul(lean(z),l2),v-1);
    // The round end of the Supra window is cut out of the smooth pillar, so v 1 has to follow the cut.
    let cut = 1;
    if (supra && z > .7) {
      const y = arc(Math.min(z,to))[2];
      let lo = 0, hi = 1.5;
      for (let i = 0; i < 24; i++) { const m = (lo+hi)/2; if (g(m)[1] < y) lo = m; else hi = m; }
      cut = z > to ? lerp(cutAtEnd(),1,smooth(to,to+.12,z)) : lo;
    }
    const f = v => g(v <= 1 ? v*cut : cut+(v-1)*(2-cut));
    f.cut = cut;
    cache.set(z,f);
    return f;
  }
  const cutAtEnd = () => section(to).cut;
  const side = (z, v) => section(z)(v);
  // How far up the section the glass starts.
  const low = z => {
    if (!supra || z <= .66) return z < from ? 1 : z > to ? 1 : 0;
    if (z >= to) return 1;
    const y = belt(z)[1]+sill(z)[1];
    let a = 0, b = 1;
    for (let i = 0; i < 22; i++) { const m = (a+b)/2; if (side(z,m)[1] < y) a = m; else b = m; }
    return (a+b)/2;
  };
  const normal = (f, u, v, du = 1e-3, dv = 1e-3) => {
    const n = unit(cross(sub(f(u+du,v),f(u-du,v)),sub(f(u,v+dv),f(u,v-dv))));
    return n;
  };
  const topNormal = (q, t) => { const n = normal(top,q,t); return n[1] < 0 ? mul(n,-1) : n; };
  // Where the window runs out, its height is nothing, so the direction comes from the pillar above it.
  const sideNormal = (z, v) => { const thin = Math.hypot(...sub(side(z,1),side(z,0))) < .05, n = normal(side,z,clamp(thin ? Math.max(v,1.06) : v,.002,1.998)); return n[0] < 0 ? mul(n,-1) : n; };
  // Height of the skin at any place of the greenhouse.
  const skin = (z, x) => {
    const e = edge(z);
    if (Math.abs(x) >= e[0]) {
      let a = 0, b = 2;
      for (let i = 0; i < 24; i++) { const m = (a+b)/2; if (side(z,m)[0] > Math.abs(x)) a = m; else b = m; }
      return { p:side(z,a), n:sideNormal(z,a) };
    }
    const t0 = Math.abs(x);
    // The foot of the rear glass runs in a bow, so in the middle the glass goes on behind the last row of the roof edge.
    const behind = z > z1 && z > top(q1,Math.min(1,t0/rows(q1)[3]))[2];
    if (behind) { let s = (z-z1)/(tail-z1), t = t0/e[0]; for (let i = 0; i < 8; i++) { const p = boot(s,t); s += (z-p[2])/(tail-z1); t *= t0 ? t0/p[0] : 1; } return { p:boot(s,t), n:[0,1,0] }; }
    let q = Math.min(z,q1), t = t0/e[0];
    for (let i = 0; i < 12; i++) { const p = top(q,t); q = Math.min(q+z-p[2],q1); t = t0/rows(q)[3]; }
    return { p:top(q,t), n:topNormal(q,t) };
  };
  // Rounded corners of the two glass openings: how far out the glass reaches in row q.
  const corners = supra
    ? { screen:[.07,.86], hatch:[.1,.72], foot:[.17,.66] }
    : { screen:[.09,.82], hatch:[.09,.84], foot:[.13,.72] };
  const opening = q => {
    const round = (d,[r,t]) => d >= r ? 1 : t+(1-t)*Math.sqrt(Math.max(0,1-(1-d/r)**2));
    if (q < header) return round(header-q,corners.screen);
    if (q <= hatch) return 0;
    return Math.min(round(q-hatch,corners.hatch),round(q1-q,corners.foot));
  };
  return { supra, top, side, boot, belt, edge, mid, low, section, skin, qAt, opening, corners, header, hatch, q0, q1, z0, z1, from, to, topNormal, sideNormal };
}

module.exports = plain => {
  const shape = fuller(plain);
  const { supra, tail, add, pair, line, ring, at, flank, hood } = shape;
  const G = greenhouse(shape);
  const { top, side, low, topNormal, sideNormal, opening, corners, header, hatch, q0, q1, z0, z1, from, to } = G;

  // A flat strip along an edge. Every row is a list of [way inwards, height over the paint]; a function gives other rows for every place from 0 to 1.
  // With onto() the rows follow the curved surface; otherwise they lie flat on its edge.
  function trim(path, rows, heart, closed = false, onto = null) {
    const n = path.length;
    return loft(path.map(({p,n:N},i) => {
      const a = path[closed ? (i+n-1)%n : Math.max(0,i-1)].p, b = path[closed ? (i+1)%n : Math.min(n-1,i+1)].p;
      let inward = unit(cross(N,sub(b,a)));
      if (dot(inward,sub(heart(p),p)) < 0) inward = mul(inward,-1);
      const most = path[i].room ?? 1; // in the points of a window the two edges must not cross
      return (rows.call ? rows(i/(n-1)) : rows).map(([s,h]) => onto ? onto(plus(p,mul(inward,Math.min(s,most))),h) : plus(p,plus(mul(inward,Math.min(s,most)),mul(N,h))));
    }),{closed:false,wrap:closed}).facing(p => heart(p,true));
  }

  function cabin(detail) {
    const near = detail === 'near', far = detail === 'far', many = (a,b,c) => near ? a : far ? c : b;
    const sunk = (q, t, d) => plus(top(q,t),mul(topNormal(q,Math.abs(t)).map((v,i) => i ? v : v*Math.sign(t || 1)),-d));
    // ---- windscreen and rear window
    for (const [name,a,b] of [['WINDSCREEN',q0,header],['HATCH',hatch,q1]]) {
      const rowsOf = range(many(23,13,7),(i,n) => range(many(25,15,9),(j,m) => sunk(lerp(a,b,i/(n-1)),2*j/(m-1)-1,.008)));
      add(name,sheet(rowsOf,{out:[0,1,0]}),'glass');
      // Half of the edge: up the side, round the corner, to the middle of the car.
      const half = [], put = (q,t) => half.push({p:top(q,t),n:topNormal(q,t)});
      const front = name === 'WINDSCREEN', [r,t0] = front ? corners.screen : corners.hatch, line = front ? header : hatch, sign = front ? -1 : 1;
      const [rf,tf] = front ? [0,1] : corners.foot, c = many(9,6,4);
      if (front) for (let i = 0; i < many(16,9,6); i++) put(lerp(q0,header-r,i/many(16,9,6)),1);
      else {
        for (let i = 0; i < many(8,5,3); i++) put(q1,lerp(0,tf,i/many(8,5,3)));
        for (let i = 0; i < c; i++) { const w = i/c*Math.PI/2; put(q1-rf*(1-Math.cos(w)),tf+(1-tf)*Math.sin(w)); }
        for (let i = 0; i < many(16,9,6); i++) put(lerp(q1-rf,hatch+r,i/many(16,9,6)),1);
      }
      for (let i = 0; i < c; i++) { const w = i/c*Math.PI/2; put(line+sign*r*(1-Math.sin(w)),t0+(1-t0)*Math.cos(w)); }
      for (let i = 0; i <= many(9,5,6); i++) put(line,lerp(t0,0,i/many(9,5,6))); // far too, or the edge of the roof stands off the straight pieces
      const heart = (p,up) => up ? [0,1,0] : top((a+b)/2,0);
      const wide = front ? (supra ? .014 : .02) : .045;
      // Its inner edge goes down through the black print. Else a slit stays open between the two, and one sees the cabin in it.
      add(name+'_SEAL',pair(trim(half,[[-.004,-.002],[-.0025,.0016],[.004,.002],[.009,-.001],[.0092,-.0050]],heart)),'gasket');
      // The black print follows the curve of the glass, or the middle of the window would come through it.
      const onGlass = (p,h) => { const q = G.skin(p[2],Math.min(Math.abs(p[0]),G.edge(p[2])[0]-1e-4)); return plus(q.p,mul(q.n,h)); };
      add(name+'_BAND',pair(trim(half,far ? [[.0085,-.0030],[wide,-.0034]] : [[.0085,-.0030],[lerp(.0085,wide,.5),-.0032],[wide,-.0034]],heart,false,onGlass)),'glossBlack');
      if (!front && !far) { // the back of the print, as the mirror and the driver see it, with a wall down to the glass
        const few = near ? half : half.filter((_,i) => i%2 === 0 || i === half.length-1);
        add('HATCH_BAND_INNER',pair(new Shape().add([trim(few,[[0,-.0125],[wide,-.0125]],heart,false,onGlass).flip(),trim(few,[[wide,-.0125],[wide-.0006,-.0034]],heart,false,onGlass).facing(p => sub(heart(p),p))])),'trim',null,{ slot:'INTERIOR' });
      }
    }
    if (!supra) {
      // The white film title right under the roof, on a dark strip across the glass.
      const wide = 1.12, tall = .152, rows = range(many(9,6,4),(i,n) => range(many(31,17,9),(j,m) => { const q = lerp(header-.004,header-.004-tall,i/(n-1)); return sunk(q,.965*(2*j/(m-1)-1),.0012); }));
      const strip = sheet(rows,{out:[0,1,0]});
      add('BANNER',strip,'paint',p => { const t = p[0]/.552; return decal('banner',.5+p[0]/wide,(header-.004+.095*t*t-p[2])/tall); });
    }
    // ---- side windows
    const post = supra ? [[.571,.596],[.638,.662]] : [[.503,.508],[.556,.561]]; // front and rear line of the B pillar: z at the top and at the belt
    const postZ = (k,v) => lerp(post[k][1],post[k][0],clamp(v,0,1));
    const pane = (z,t,d) => { const a = low(z), v = lerp(a,1,t); return plus(side(z,v),mul(sideNormal(z,v),-d)); };
    const spread = (a,b,n) => range(n,(i,N) => { const s = i/(N-1); return lerp(a,b,s*s*(3-2*s)); }); // closer rows at both ends
    const windowSheet = (a,b,d,n) => sheet(spread(a,b,n).map(z => range(many(9,6,4),(j,m) => pane(z,j/(m-1),d))),{out:[1,.35,0]});
    const e = 1e-4, middle = (post[0][0]+post[1][0])/2;
    add('DOOR_GLASS',pair(windowSheet(from+e,middle,.007,many(27,14,8))),'glass');
    add('QUARTER_GLASS',pair(windowSheet(middle,to-e,.007,many(25,13,8))),'glass');
    const at2 = (z,v) => ({p:side(z,v),n:sideNormal(z,v),room:Math.min(supra ? lerp(.04,.012,smooth(.84,.94,z)) : 1,.48*Math.hypot(...sub(side(z,1),side(z,low(z)))))});
    const zs = spread(from+e,to-e,many(58,30,16));
    const loop = [...zs.map(z => at2(z,1)),...zs.slice(1,-1).reverse().map(z => at2(z,low(z)))];
    const heart = (p,up) => up ? [1,.35,0] : side(clamp(p[2],from+.09,to-.07),.5);
    add('WINDOW_TRIM',pair(trim(loop,[[-.004,-.002],[-.0028,.0018],[.005,.0024],[.011,-.0008]],heart,true)),'gasket');
    // Rubber caps on the sharp corners of the window, where the two seals meet.
    const cornerCap = (z, a, b, wide) => {
      const o = side(z,.5), N = sideNormal(clamp(z,from+.03,to-.03),.5), T0 = unit(sub(side(clamp(z+.02,from+.001,to-.001),.5),side(clamp(z-.02,from+.001,to-.001),.5))), T = unit(sub(T0,mul(N,dot(T0,N)))), B = cross(N,T), seg = many(20,10,6);
      return loft([[1,-.006],[1,.0012],[.92,.0030],[.70,.0042],[.35,.0048]].filter((_,i) => !far || i%2 === 0).map(([k,h]) => S.circle(1,seg).map(([u,v]) => plus(plus(o,mul(N,h)),plus(mul(T,u*a*k),mul(B,v*b*k*(1+wide*u)))))));
    };
    add('WINDOW_CORNERS',pair(new Shape().add([cornerCap(from+.012,.024,.012,.35),...(supra ? [] : [cornerCap(to-.012,.022,.0065,-.35)])])),'gasket',null,{ crease:50 });
    if (!far) {
      // Over the window a small gutter leads the rain away. It runs out flat at both ends, and its foot goes under the seal, or a hairline of paint shows between them.
      const out = t => smooth(0,.06,t)*smooth(1,.94,t), some = list => near ? list : list.filter((_,i) => i%2 === 0);
      const gutter = spread(from+.05,to-(supra ? .13 : .06),many(48,24,0)).map(z => at2(z,1));
      add('DRIP_RAILS',pair(trim(gutter,t => some([[-.0142,-.0022],[-.0136,.0020],[-.0122,.0034],[-.0104,.0034],[-.0092,.0022],[-.0060,.0022],[-.0028,.0014]]).map(([s,h]) => [s,h > 0 ? lerp(-.0008,h,out(t)) : h]),heart)),'gasket',null,{ crease:50 });
      // Along the door a thick lip lies on the glass and wipes it when the window goes down.
      const lip = range(many(40,18,0),(i,n) => lerp(from+.05,postZ(0,0)-.004,i/(n-1))).map(z => at2(z,low(z)));
      add('BELT_SEALS',pair(trim(lip,t => some([[.0010,-.0006],[.0016,.0046],[.0040,.0064],[.0072,.0062],[.0098,.0036],[.0122,-.0016],[.0136,-.0066]]).map(([s,h]) => [s,h > 0 ? lerp(.0012,h,out(t)) : h]),heart)),'rubber',null,{ crease:50 });
    }
    // The black border is wide above the glass and narrow along the door.
    // It leaves out the B pillar, and on the Eclipse all behind it, because the black frame of the small window lies there. Two prints in one place would flicker.
    const w = supra ? .032 : .027, border = [];
    for (const [t,v,deep] of [[1,() => 1,w],[0,low,supra ? .02 : .014]]) for (const [a,b] of [[from+e,postZ(0,t)+.001],...(supra ? [[postZ(1,t)-.001,to-e]] : [])])
      border.push(trim([a,...zs.filter(z => z > a+.004 && z < b-.004),b].map(z => at2(z,v(z))),[[.009,-.0014],[deep,-.0036]],heart));
    if (supra) border.push(windowSheet(to-.036,to-e,.0034,6));
    add('WINDOW_BAND',pair(new Shape().add(border)),'glossBlack');
    const strip = (z1At,z2At,d,n = 9) => sheet(range(n,(j,m) => { const t = j/(m-1); return range(3,k => { const z = lerp(z1At(t),z2At(t),k/2); return pane(z,t,d); }); }),{out:[1,.35,0]});
    add('B_POST',pair(strip(t => postZ(0,t),t => postZ(1,t),.0024)),'glossBlack');
    // The inner side. The seat looks at the back of border and post, and a sheet has none: so both have a second skin behind the
    // glass and a narrow wall down to the outer one.
    const room = { slot:'INTERIOR' };
    if (!far) {
      const zi = spread(from+e,to-e,many(34,22,0)), k_ = z => smooth(.6,1.16,z), innerWall = (l, d0, d1, s) => trim(l,[[s,-d1],[s-.0006,-d0]],heart).facing(p => sub(heart(p),p));
      const beside = (p, z, share) => supra || z < .56 ? p : { ...p, room:Math.min(p.room,share*Math.hypot(...sub(side(z,1),side(z,0)))) }; // on the Eclipse they stay clear of the ring round the small window
      const up = zi.map(z => beside(at2(z,1),z,.45*lerp(.16,.38,k_(z)))), down = zi.map(z => beside(at2(z,low(z)),z,.55*lerp(.13,.2,k_(z)))), wd = supra ? .02 : .0165;
      add('WINDOW_BAND_INNER',pair(new Shape().add([trim(up,[[-.012,-.0105],[w,-.0105]],heart).flip(),innerWall(up,.0036,.0105,w),trim(down,[[-.010,-.0105],[wd,-.0105]],heart).flip(),innerWall(down,.0036,.0105,wd),
        windowSheet(to-.036,to-e,.0105,4).flip()])),'trim',null,room);
      // The rubber between door glass and rear glass stands a little out of the post.
      const joint = t => pane((postZ(0,t)+postZ(1,t))/2,t,.0012);
      add('B_POST_SEAL',pair(S.tube(range(many(9,5,0),(i,n) => joint(lerp(.02,.98,i/(n-1)))),.0030,{ seg:many(7,5,0) })),'rubber',null,{ crease:60 });
    }
    const postSkin = strip(t => postZ(0,t)-.003,t => postZ(1,t)+.003,.0165,many(9,5,3)).flip(), postSide = (k, s) => { const zAt = t => postZ(k,t)+s*.003; return sheet(range(many(9,5,3),(j,m) => { const t = j/(m-1); return [pane(zAt(t),t,.0024),pane(zAt(t),t,.0165)]; }),{ out:[0,0,s] }); };
    add('B_POST_INNER',pair(new Shape().add([postSkin,postSide(0,-1),postSide(1,1)])),'trim',null,room);
    if (!supra) {
      // Black corner panel that carries the mirror, and the dark frame round the small rear window.
      const sail = sheet(spread(from+e,-.5,8).map(z => range(6,(j,m) => pane(z,j/(m-1),.0028))),{out:[1,.35,0]});
      add('SAIL_PANEL',pair(sail),'black');
      const inner = (z,t) => { const k = smooth(.6,1.16,z); return [lerp(.13,.2,k),lerp(.84,.62,k)][t]; };
      const a = .6, b = 1.13, frame = [];
      const zz = [...spread(postZ(1,.5),to-e,many(30,16,10)),a-e,a,b,b+e].sort((p,q) => p-q); // sharp ends of the glass
      // Five points across, so the frame follows the curved glass and the glass does not come through it.
      const reach = (z,t) => z < a || z > b ? .45 : inner(z,t), across = (z,u,v) => range(many(5,4,2),(k,n) => pane(z,lerp(u,v,k/(n-1)),.003));
      frame.push(sheet(zz.map(z => across(z,0,reach(z,0))),{out:[1,.35,0]}),sheet(zz.map(z => across(z,reach(z,1),1)),{out:[1,.35,0]}));
      add('QUARTER_FRAME',pair(new Shape().add(frame)),'glossBlack');
      if (!far) { // its inner side, with a wall round the small window
        const zf = [...spread(postZ(1,.5),to-e,many(18,12,0)),a-.003,a-.003+e,b+.003-e,b+.003].sort((p,q) => p-q), row = (z,u,v) => range(4,k => pane(z,lerp(u,v,k/3),.0140)), tall = z => Math.hypot(...sub(pane(z,1,0),pane(z,0,0))), back = (z,t) => inner(clamp(z,a,b),t)+(t ? .0045 : -.0045)/tall(z), // 4.5 mm outside the ring
          most = (z,t) => z < a-.0029 || z > b+.0029 ? .45 : back(z,t), zw = spread(a-.0029,b+.0029,many(12,8,0));
        const edgeWall = (t,y) => sheet(zw.map(z => [pane(z,inner(clamp(z,a,b),t),.0054),pane(z,back(z,t),.0140)]),{ out:[0,y,0] }), endWall = (z,s) => sheet([[z+s*.0029,.0054],[z,.0140]].map(([w_,d]) => range(4,k => pane(w_,lerp(back(z,0),back(z,1),k/3),d))),{ out:[0,0,s] });
        add('QUARTER_FRAME_INNER',pair(new Shape().add([sheet(zf.map(z => row(z,0,most(z,0))),{ out:[1,.35,0] }).flip(),sheet(zf.map(z => row(z,most(z,1),1)),{ out:[1,.35,0] }).flip(),edgeWall(0,1),edgeWall(1,-1),endWall(a-.0029,1),endWall(b+.0029,-1)])),'trim',null,room);
      }
      const lineOf = [...spread(a+.001,b-.001,many(20,10,7)).map(z => pane(z,inner(z,0),.002)),...spread(a+.001,b-.001,many(20,10,7)).reverse().map(z => pane(z,inner(z,1),.002))];
      add('QUARTER_BORDER',pair(ring(lineOf,.0016)),'iron');
    }
    lining(detail);
    furniture(detail);
  }

  // The body skin has no inside, so a dark cloth hangs two centimetres under roof and pillars.
  function lining(detail) {
    const near = detail === 'near', n = near ? 26 : detail === 'far' ? 9 : 14, d = .02;
    const out = [], down = p => [p[0]*-.6,-1,0];
    const roof = range(n,(i,N) => { const q = lerp(header-.012,hatch+.012,i/(N-1)); return range(9,(j,m) => plus(top(q,j/(m-1)*.985),[0,-d,0])); });
    out.push(sheet(roof,{out:down}));
    const post = range(n*2,(i,N) => { const z = lerp(z0+.01,z1,i/(N-1)); return range(5,(j,m) => { const v = lerp(z > to ? .1 : .97,2.12,j/(m-1)); return plus(v <= 2 ? side(z,v) : top(G.qAt(z),1-(v-2)*.4),[-d,-d*.6,0]); }); });
    out.push(sheet(post,{out:p => [-1,-.5,0]}));
    // A wall under the foot of the windscreen, or one could look over the dash into the empty nose.
    out.push(sheet(range(near ? 12 : 6,(i,N) => { const t = i/(N-1), a = top(q0,t); return [[a[0]*1.02,a[1]-.007,a[2]+.012],[a[0]*1.02,.5,a[2]+.012]]; }),{out:[0,0,1]}));
    // Between skin and lining the pillars and the roof edge show their thickness: a dark wall, and a rubber lip on its edge.
    const some = near ? 34 : detail === 'far' ? 10 : 22, rim = [range(some,(i,N) => { const z = lerp(from+.02,to-.012,i/(N-1)); return [plus(side(z,1),mul(sideNormal(z,1),-.008)),plus(side(z,.97),[-d,-d*.6,0])]; })];
    for (const [q,s] of [[header,-1],[hatch,1]]) rim.push(range(near ? 18 : 6,(i,N) => { const t = i/(N-1)*.94; return [plus(top(q+s*.002,t),mul(topNormal(q,t),-.008)),plus(top(q+s*.012,t*.985),[0,-d,0])]; }));
    out.push(...rim.map((r,i) => sheet(r,{ out:i ? [0,0,i === 1 ? -1 : 1] : [0,-1,0] })));
    add('LINING',pair(new Shape().add(out)),'cloth');
    if (detail !== 'far') add('LINING_LIPS',pair(new Shape().add(rim.map(r => S.tube(r.map(a => a[1]),.0048,{ seg:near ? 6 : 3 })))),'rubber',null,{ slot:'INTERIOR' });
  }

  // A place on glass or roof in row q, t across from -1 to 1, h over the skin.
  const upTop = (q, t) => topNormal(q,Math.abs(t)).map((v,i) => i ? v : v*Math.sign(t || 1));
  const on = (q, t, h) => plus(top(q,t),mul(upTop(q,t),h));

  function furniture(detail) {
    wipers(detail);
    glassLines(detail);
    mirrors(detail);
    handles(detail);
  }

  // Both wipers rest on the glass and point to the right side of the car. Each has a cap, an arm with a joint and a blade on two yokes.
  function wipers(detail) {
    const near = detail === 'near', far = detail === 'far', arms = [], blades = [], caps = [];
    for (const [pivot,tip] of supra ? [[.02,-.86],[.7,-.06]] : [[.1,-.84],[.74,-.02]]) {
      const lift = t => q0+(supra ? .05 : .034)+.012*(1-Math.abs(t)), n = near ? 16 : 7, start = lerp(pivot,tip,.24), at = k => lerp(start,tip,k);
      const strip = (h, r, a, b, m = n) => S.tube(range(m,i => { const t = at(lerp(a,b,i/(m-1))); return on(lift(t),t,h); }),r,{ seg:near ? 6 : 4, up:upTop(q0,0), flat:[.55,1.5] });
      blades.push(strip(.0062,.0042,0,1)); // rubber
      if (!far) blades.push(strip(.0128,.0026,.02,.98)); // the spring steel on it
      const foot = on(q0+.004,pivot,.010), joint = on(q0+.018,lerp(pivot,tip,.13),.027), hook = on(lift(at(.46)),at(.46),.0235);
      arms.push(S.tube(curve([foot,mix(foot,joint,.5),joint],near ? 3 : 1),t => lerp(.0105,.0075,t),{ seg:near ? 8 : 5, up:upTop(q0,0), flat:[1.15,.62] }));
      arms.push(S.tube(curve([joint,plus(mix(joint,hook,.5),mul(upTop(q0,0),.004)),hook],near ? 4 : 2),t => lerp(.0062,.0040,t),{ seg:near ? 8 : 4, up:upTop(q0,0), flat:[1.1,.6] }));
      const N = upTop(q0,pivot), U = unit(sub(joint,foot)), V = unit(cross(N,U)), spin = (o, axis, rows, seg) => { const A = unit(cross(Math.abs(axis[0]) < .8 ? [1,0,0] : [0,0,1],axis)), B = cross(axis,A); return S.lathe(rows,seg,{ place:([a,b,c]) => plus(plus(o,mul(axis,a)),plus(mul(A,b),mul(B,c))) }); };
      caps.push(spin(foot,N,near ? [[-.022,.0125],[.0065,.0125],[.0085,.0110],[.0085,.0075],[.0120,.0068],[.0128,.0050],[.0128,0]] : [[-.022,.0125],[.0085,.0120],[.012,0]],near ? 16 : 7));
      if (far) continue;
      caps.push(spin(plus(joint,mul(V,-.0085)),V,[[0,0],[0,.0056],[.017,.0056],[.017,0]],near ? 12 : 6)); // pin of the joint
      for (const [a,b] of [[.14,.40],[.52,.80]]) arms.push(strip(.0168,.0021,a,b,near ? 6 : 3)); // yokes, with a claw at both ends
      arms.push(strip(.0215,.0025,.26,.66,near ? 6 : 3));
      if (near) for (const k of [.14,.40,.52,.80,.27,.66]) { const t = at(k), p = on(lift(t),t,k === .27 || k === .66 ? .0185 : .0135), W = unit(sub(top(lift(t)+.01,t),top(lift(t),t))); arms.push(box(.0075,.0100,.0085,{ bevel:.0016, place:S.frame(p,unit(cross(upTop(q0,t),W)),upTop(q0,t),W) })); }
    }
    add('WIPERS',new Shape().add(arms),'black',null,{ crease:40 });
    add('WIPER_BLADES',new Shape().add(blades),'rubber');
    add('WIPER_PIVOTS',new Shape().add(caps),'iron',null,{ crease:36 });
  }

  // Only near by: dots that grow smaller under the black border of the windscreen, and the heater lines in the rear window. From further
  // away such thin things would only flicker. The Eclipse has its film title there, so it gets no dots.
  function glassLines(detail) {
    if (detail !== 'near') return;
    if (supra) {
      const dots = new Shape();
      for (let row = 0; row < 3; row++) for (let i = -40; i <= 40; i++) {
        const t = (i+(row%2)*.5)/47, q = header-.0190-.0066*row, r = [.0024,.0018,.0012][row], c = on(q,t,-.0044), N = upTop(q,t), U = unit(sub(on(q,t+.01,-.0044),c)), V = cross(N,U), m = row < 2 ? 6 : 4, p = S.circle(r,m).map(([a,b]) => plus(c,plus(mul(U,a),mul(V,b))));
        for (let k = 1; k < m-1; k++) dots.tri(p[0],p[k],p[k+1]);
      }
      add('SCREEN_DOTS',dots.facing([0,1,0]),'glossBlack');
    }
    const lines = [], a = hatch+.075, b = q1-.115, rows = 14, reach = q => Math.min(.86,opening(q)-.10), w = .0009;
    const flat = pts => { const s = sheet(pts,{ out:[0,1,0] }); lines.push(s,new Shape().add(s).map(p => p).flip()); };
    for (let i = 0; i < rows; i++) { const q = lerp(a,b,i/(rows-1)), T = reach(q); flat(range(15,(j,m) => { const t = T*(2*j/(m-1)-1); return [on(q-w,t,-.0106),on(q+w,t,-.0106)]; })); }
    for (const s of [-1,1]) flat(range(9,(j,m) => { const q = lerp(a-.004,b+.004,j/(m-1)), T = reach(clamp(q,a,b)); return [on(q,s*T,-.0106),on(q,s*(T+.012),-.0106)]; }));
    add('HEATER_LINES',new Shape().add(lines),'brown');
  }

  function mirrors(detail) {
    if (supra) return bentMirror(detail);
    const near = detail === 'near', far = detail === 'far', n = near ? 7 : far ? 2 : 3;
    // Outline of the housing seen from the front, and how it closes from the glass to the nose.
    const outline = S.rounded([[.764,.934,.013],[.88,.94,.013],[.884,.998,.013],[.766,.991,.013]],n);
    const [cx,cy] = [.824,.966], back = x => -.508-.06*(.884-x);
    const row = (k,d) => outline.map(([x,y]) => { const X = cx+(x-cx)*k; return [X,cy+(y-cy)*k,back(X)-d]; });
    // Two halves with a joint between them: a frame that holds the glass, and the shell behind it.
    const frame = [row(.925,.004),row(.93,.0012),row(.955,-.0014),row(.985,-.0014),row(1,.0012),row(1,.0098),row(.985,.0104)];
    const shell = [row(.985,.0122),row(1,.0128),row(1,.018),row(.985,.034),row(.955,.045),row(.90,.053),row(.80,.0585),row(.66,.061)];
    add('MIRRORS',pair(near ? new Shape().add([loft(frame,{ caps:false }),loft(shell)]) : loft([row(.93,.001),row(1,-.002),row(1,.01),row(.98,.036),row(.9,.052),row(.7,.06)])),'glossBlack');
    if (near) add('MIRROR_JOINTS',pair(loft([row(.984,.0095),row(.984,.0130)],{ caps:false })),'dark');
    // The rubber round the glass has a round front edge.
    add('MIRROR_RIM',pair(near ? loft([row(.928,.006),row(.922,.0004),row(.908,-.0006),row(.880,-.0002),row(.868,.0010),row(.866,.006)],{ caps:false }).facing([0,0,1]) : loft([row(.9,.002),row(.9,-.0035)])),'black');
    add('MIRROR_GLASS',pair(near ? loft([row(.870,.006),row(.870,.0030)],{ caps:[false,true] }) : loft([row(.84,-.001),row(.84,-.0055)])),'mirrorGlass');
    // Arm: a foot with two bolts on the corner panel, a bent rod, and a ball under the housing with its clamp.
    const root = side(-.6,.4), N = sideNormal(-.6,.4), V = cross(N,[0,0,-1]), way = curve([[root[0]-.004,root[1]-.004,-.6],[.752,.886,-.588],[.782,.905,-.562],[.802,.925,-.545],[.808,.945,-.54]],near ? 7 : 3), arm = [S.tube(way,.0068,{seg:near ? 12 : 7})];
    arm.push(far ? box(.012,.026,.03,{ place:move(root[0]+.003,root[1]-.004,-.6) }) : S.plate(S.roundRect(.056,.027,.010,near ? 5 : 2),.0070,{ bevel:.0016, steps:near ? 2 : 1, place:S.frame(plus(root,mul(N,-.0016)),[0,0,-1],V,N) }));
    if (!far) arm.push(S.lathe(near ? [[-.017,.0068],[-.015,.0108],[-.010,.0126],[-.004,.0126],[0,.0118],[.002,.0145],[.006,.0145]] : [[-.016,.0075],[-.008,.0125],[.006,.0140]],near ? 16 : 7,{ place:([a,b,c]) => [.808+b,.936+a,-.54+c] }));
    add('MIRROR_BASES',pair(new Shape().add(arm)),'black',null,{ crease:44 });
    if (!near) return;
    const heads = [-.0205,.0205].map(u => bolt(plus(plus(root,mul(N,.0054)),[0,0,u]),N,.0030,true)), clamp_ = way[Math.round(way.length*.55)], next = way[Math.round(way.length*.55)+2];
    add('MIRROR_BOLTS',pair(new Shape().add([...heads.flatMap(b => [b.head,b.washer]),S.tube([clamp_,mix(clamp_,next,.5),next],.0088,{ seg:12 })])),'iron',null,{ crease:40 });
    // The cable for the motor hangs under the rod.
    const hang = [[way[0],.0060],[way[8],.0100],[way[15],.0108],[way[22],.0100],[way.at(-1),.0100]].map(([p,d]) => plus(p,[0,-d,.004]));
    add('MIRROR_CABLES',pair(S.tube(curve(hang,5),.0019,{ seg:6 })),'cable');
  }

  // The Supra mirror is one bent body: from the glass it runs forward, turns down and inward and stands on a foot on the door.
  function bentMirror(detail) {
    const [points,steps,flare] = detail === 'near' ? [44,5,7] : detail === 'far' ? [14,1,2] : [24,2,4];
    // More points where the outline turns, so the corners are round and the straight edges cost little.
    const fine = range(720,i => { const t = i*Math.PI/360, c = Math.cos(t), s = Math.sin(t), r = (c**4+s**4)**-.25; return [t,.08*c*r,.055*s*r]; }), run = [0];
    const way = i => Math.atan2(fine[(i+1)%720][2]-fine[i%720][2],fine[(i+1)%720][1]-fine[i%720][1]);
    for (let i = 0; i < 720; i++) { const a = fine[i], b = fine[(i+1)%720], turned = Math.abs(Math.sin(way(i+1)-way(i))); run.push(run[i]+Math.hypot(b[1]-a[1],b[2]-a[2])/.48+turned/5); }
    const round = range(points,k => fine[run.findIndex(v => v >= k*run[720]/points)][0]);
    // Cuts through the body: inner and outer x, then z and y of the lower and of the upper edge, and how square the cut is.
    const cuts = [[.853,1.006,-.231,.8805,-.231,.99,4.6],[.848,1.013,-.25,.879,-.259,.9915,4.4],[.841,.985,-.279,.8775,-.3035,.9825,4.2],[.8305,.944,-.293,.876,-.331,.9605,3.9],
      [.8215,.908,-.3005,.8735,-.352,.9245,3.3],[.8145,.886,-.3035,.8705,-.3645,.897,2.6],[.81,.866,-.3045,.8665,-.373,.876,2.2]];
    const ring = ([x0,x1,z0,y0,z1,y1,e],k = 1) => round.map(t => {
      const c = Math.cos(t), s = Math.sin(t), r = k*(Math.abs(c)**e+Math.abs(s)**e)**(-1/e), u = (c*r+1)/2, v = (s*r+1)/2;
      return [lerp(x0,x1,u)-.009*smooth(3,4.4,e)*u*(1-v),lerp(y0,y1,v),lerp(z0,z1,v)];
    });
    const low = (row,d,[x,y,z] = [.3,.9,.2]) => row.map(p => [p[0]-x*d,p[1]-y*d,p[2]-z*d]), seam = cuts.at(-1);
    // The rim: `inset` goes in from the edge, `d` goes forward. The outer end of the glass lies a little further back.
    const rim = (inset,d) => { const [x0,x1,,y0,,y1,e] = cuts[0]; return ring([x0+inset,x1-inset,0,y0+inset,0,y1-inset,e]).map(([x,y]) => [x,y,-.225-.13*(.93-Math.min(x,.93))+.1*Math.max(0,x-.93)-d]); };
    const lip = detail === 'far' ? [rim(.0075,.012),rim(.006,0),rim(0,.002)] : [rim(.0078,.014),rim(.0072,.0025),rim(.0052,.0004),rim(.0022,.0004),rim(0,.003)];
    // Near by the housing has a joint all round between the frame of the glass and the shell in front of it.
    const body = curve(cuts.slice(1),steps), k = 2, near = detail === 'near', gapEnd = near && mix(body[k],body[k+1],.55);
    const head = near ? [...lip,...body.slice(0,k+1).map(c => ring(c)),ring(body[k],.978)] : [...lip,...body.map(c => ring(c)),low(ring(seam,.97),.001)];
    const shell = near && [ring(gapEnd,.978),ring(gapEnd),...body.slice(k+1).map(c => ring(c)),low(ring(seam,.97),.001)];
    // The foot follows the round top of the door.
    const top = shape.shoulder(-.33), arc = top.reduce((o,p,i) => [...o,i ? o[i-1]+Math.hypot(p[0]-top[i-1][0],p[1]-top[i-1][1]) : 0],[]);
    const door = (along,z,out) => { let i = 1; while (i < arc.length-1 && along > arc[i]) i++; const a = top[i-1], b = top[i], t = (along-arc[i-1])/(arc[i]-arc[i-1]), l = arc[i]-arc[i-1]; return [lerp(a[0],b[0],t)+out*(b[1]-a[1])/l,lerp(a[1],b[1],t)+out*(a[0]-b[0])/l,z]; };
    const base = (k,out) => round.map(t => door(.06-.041*k*Math.cos(t),-.329-.058*k*Math.sin(t),out));
    const start = low(ring(seam,.995),.0024), end = base(1,.0005);
    const foot = [low(ring(seam,.96),.0018),...range(flare+1,i => { const t = i/flare, wide = .3*t+.7*t**3.5; return start.map((p,j) => [lerp(p[0],end[j][0],wide),lerp(p[1],end[j][1],t),lerp(p[2],end[j][2],wide)]); }),base(1,-.004)];
    add('MIRRORS',pair(near ? new Shape().add([loft(head,{caps:false}),loft(shell,{caps:[false,true]})]) : loft(head,{caps:[false,true]})),'paint');
    add('MIRROR_BASES',pair(loft(foot)),'paint');
    // Black: the rubber round the glass, the thin gap above the foot and the seal under it.
    const rubber = loft([rim(.0074,.013),rim(.0074,.0052),rim(.0095,.004),rim(.0135,.005),rim(.0142,.013)]);
    if (detail !== 'far') rubber.add(loft([low(ring(seam,.982),-.001),low(ring(seam,.982),.005)]),loft([base(1.022,-.003),base(1.022,.0008),base(.98,.0012)]));
    if (near) rubber.add(loft([ring(mix(body[k],body[k+1],-.2),.977),ring(mix(body[k],body[k+1],.75),.977)],{caps:false}));
    add('MIRROR_RIM',pair(rubber),'black');
    add('MIRROR_GLASS',pair(loft([rim(.0138,.012),rim(.0138,.0065)])),'mirrorGlass');
  }

  function handles(detail) {
    const near = detail === 'near', [n,m] = near ? [52,7] : detail === 'far' ? [14,2] : [26,3];
    const lay = (z,y,d) => [flank(z,y)+d,y,z], around = range(n,i => i*2*Math.PI/n);
    const paint = new Shape(), dark = new Shape(), metal = new Shape();
    // A ring of points between two curves over the length: `top` and `low` give the height for s = -1 (front) to 1 (rear).
    const loop = (z0,z1,top,low) => around.map(t => { const s = Math.cos(t); return [lerp(z0,z1,(s+1)/2),Math.sin(t) >= 0 ? top(s) : low(s)]; });
    const wall = (A,B,isDark) => A.forEach((p,j) => { const k = (j+1)%n; (isDark(p,A[k]) ? dark : paint).quad(p,A[k],B[k],B[j]); });
    // The slot for the key stands 1.7 mm over the lock, so it does not flicker.
    const keyhole = (z,y,h) => loft([-.0004,.0021].map(d => S.ccw(S.roundRect(.0013,.0058,.0005,2)).map(([u,v]) => { const p = [z+u,y+v]; return lay(...p,h(p)+d); })),{caps:[false,true]});
    const cover = row => { const c = row.reduce((q,p) => plus(q,p),[0,0,0]).map(v => v/row.length); return row.map((p,j) => [p,row[(j+1)%row.length],c]); };
    if (supra) {
      // One long raised body with a dome in its upper half, the finger opening under the dome and the lock behind it.
      const cz = .5245, cy = .762, L = .1305;
      const top = s => cy+.006+.019*Math.sqrt(1-Math.min(1,Math.abs(s))**4.5), low = s => cy+.006-.0305*Math.sqrt(1-Math.min(1,Math.abs(s))**2.6);
      const rise = ([z,y]) => { const s = clamp((z-cz)/L,-1,1), v = clamp((y-low(s))/(top(s)-low(s)+1e-6),0,1); return .0045+.0125*Math.sqrt(1-Math.abs(s)**3)*(v < .62 ? smooth(0,.62,v) : Math.sqrt(1-((v-.62)/.38)**2)); };
      const edge = loop(cz-L,cz+L,top,low), slot = loop(cz-.0728,cz+.0488,s => cy-.0085+.0105*(1-Math.abs(s)**3.4),s => cy-.0085-.0092*(1-Math.abs(s)**3.6));
      const between = t => edge.map(([z,y],j) => [lerp(slot[j][0],z,t),lerp(slot[j][1],y,t)]), out = (d,k,sink = 0) => edge.map(([z,y]) => lay(z+(z-cz)/L*k,y+(y-cy-.001)/.026*k-sink,d));
      const skin = [...range(m+1,i => between(.97*i/m).map(p => lay(...p,rise(p)))),out(.0042,-.0004),out(.0022,.0004),out(-.002,.0004)];
      for (let i = 0; i < skin.length-1; i++) wall(skin[i],skin[i+1],() => false);
      // Under the dome the opening is dark, below it a bright dish shows.
      const floor = (k,d) => slot.map(([z,y]) => lay(cz-.012+(z-cz+.012)*k,cy-.0112+(y-cy+.0112)*(k*.9),d));
      const deep = (p,q) => (p[1]+q[1])/2 > cy-.0112 || Math.abs((p[2]+q[2])/2-cz+.012) > .05;
      const rows = [skin[0],floor(.93,.0028),floor(.8,.002)];
      wall(rows[1],rows[0],deep); wall(rows[2],rows[1],() => false); paint.t.push(...cover(rows[2]));
      dark.add(loft([out(-.002,.0008,.0018),out(.0014,.0008,.0018),out(.0014,-.002)],{caps:[false,false]})); // a joint below the handle, well inside it on top
      if (detail !== 'far') { // joint at the rear end of the grip
        const z = cz+.0495, line = range(8,i => cy-.0085+.0315*i/7), row = (dz,d) => line.map(y => lay(z+dz,y,rise([z,y])+d));
        dark.add(sheet([row(-.0006,-.001),row(-.0003,.0008),row(.0003,.0008),row(.0006,-.001)],{out:[1,0,0]}));
      }
      const disc = (r,d) => S.circle(r,near ? 24 : 12).map(([u,v]) => { const p = [cz+.0942+u,cy+.0092+v]; return lay(...p,rise(p)+d); });
      dark.add(loft([disc(.0104,-.002),disc(.0104,.0012),disc(.0085,.0018),disc(.008,.0004)],{caps:[false,false]}));
      metal.add(loft([disc(.0083,-.002),disc(.008,.0009),disc(.004,.0004)],{caps:[false,true]}));
      if (near) dark.add(keyhole(cz+.0942,cy+.0092,([z,y]) => rise([z,y])));
    } else {
      // A flush plate up to the door edge. A flap with a groove over it covers the top of the finger opening.
      const front = .333, rear = .528, crest = curve([[front,.735],[.337,.751],[.352,.7605],[.384,.7685],[.43,.7755],[.48,.7805],[rear,.783]],4);
      const at = (list,z) => { let i = 1; while (i < list.length-1 && z > list[i][0]) i++; const [p,q] = [list[i-1],list[i]]; return lerp(p[1],q[1],clamp((z-p[0])/(q[0]-p[0]),0,1)); };
      const roof = z => at(crest,z), sill = z => .7085+.002*smooth(.4,.52,z)+.02*(1-Math.sqrt(1-clamp((.353-z)/.02,0,1)**2));
      // The rear end closes with round corners. Its points lie close there, so the edge follows the round door.
      const mid = .747, close = s => s > 0 ? Math.max(0,1-s**8)**.125 : 1;
      const edge = loop(front,rear,s => lerp(mid,roof(lerp(front,rear,(s+1)/2)),close(s)),s => lerp(mid,sill(lerp(front,rear,(s+1)/2)),close(s)));
      const slot = loop(.386,.496,s => .7435+.0035*(s+1)/2,s => .7435+.0035*(s+1)/2-.0315*(1-clamp((s+.5)/1.5,0,1)**2.3)*(s < -.97 ? Math.sqrt(Math.max(0,1-((-.97-s)/.03)**2)) : 1));
      // The plate keeps its height up to the gap of the door, and a thin joint runs all round it.
      const high = .0042, put = (row,d,k = 0) => row.map(([z,y]) => lay(z+(z-.43)/.1*k,y+(y-.745)/.035*k,d));
      const skin = [...range(m+1,i => slot.map(([z,y],j) => { const t = i/m, p = [lerp(z,edge[j][0],t),lerp(y,edge[j][1],t)]; return lay(...p,high-.0006*t); })),put(edge,.0016,.0012),put(edge,-.002,.0012)];
      for (let i = 0; i < skin.length-1; i++) wall(skin[i],skin[i+1],() => false);
      // The opening: black under the flap, the floor of the dish comes forward to its lower edge.
      const inner = slot.map(([z,y]) => lay(.44+(z-.44)*.985,.7405+(y-.7405)*.96,.0016)), depth = y => .0014+.0022*smooth(.735,.713,y);
      wall(inner,skin[0],p => p[1] > .728);
      const half = n/2, steps = near ? 6 : 3;
      for (let j = 0; j < half; j++) { // columns between the flat top and the curved bottom
        const col = q => range(steps+1,i => { const a = inner[q], b = inner[(n-q)%n], y = lerp(a[1],b[1],i/steps); return lay(a[2],y,depth(y)); }), [A,B] = [col(j),col(j+1)];
        for (let i = 0; i < steps; i++) (i < steps*.45 ? dark : paint).quad(A[i],A[i+1],B[i+1],B[i]);
      }
      // Groove over the flap, and the thin joint along the bottom and front.
      const strip = (line,w,d) => sheet([[-1,-.0012],[-.6,0],[.6,0],[1,-.0012]].map(([k,e]) => line.map(([z,y],i) => lay(z,y+w*k*(.3+.7*Math.sin(Math.PI*i/(line.length-1))**.6),d+e))),{out:[1,0,0]});
      dark.add(strip(crest.slice(near ? 5 : 1).filter(p => p[0] < .512).map(([z,y]) => [z+.006,y-.0075]),.0013,high+.0008));
      dark.add(loft([put(edge,-.002,.0021),put(edge,.0012,.0021),put(edge,.0012,-.001)],{caps:[false,false]}));
      const disc = (r,d) => S.circle(r,near ? 20 : 10).map(([u,v]) => lay(.3575+u,.727+v,d));
      dark.add(loft([disc(.0062,.001),disc(.0062,high+.001),disc(.0052,high+.0016),disc(.005,high+.0004)],{caps:[false,false]}));
      metal.add(loft([disc(.0051,.001),disc(.005,high+.001),disc(.002,high+.0004)],{caps:[false,true]}));
      if (near) dark.add(keyhole(.3575,.727,() => high));
    }
    add('HANDLE_CUP',pair(paint),'paint',sideUV);
    add('HANDLES',pair(dark),'dark');
    add('LOCKS',pair(metal),'iron');
  }

  return cabin;
};
module.exports.greenhouse = greenhouse;
module.exports.fuller = fuller;
module.exports.bolt = bolt;
