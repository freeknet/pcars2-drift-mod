// Roof, glass, pillars, seals, wipers, mirrors and door handles of both cars.
// The painted skin of the greenhouse belongs to the side panels, so shell.js builds it with
// the helpers of greenhouse(). Glass and rubber are here and lie on the same surface.
'use strict';
const S = require('../delorean/textures/shapes');
const { Shape, curve, range, sheet, move, chain, turn, mix, lerp, clamp, smooth, loft, plate, box, roundRect, add: plus, sub, mul, dot, cross, unit } = S;
const { sideUV, decal, inside, liner } = require('./paint');

// Looks up a list of [place, value]. Between two rows it is a straight line, outside it keeps the last value.
const follow = rows => z => {
  if (z <= rows[0][0]) return rows[0][1];
  const i = rows.findIndex(r => r[0] >= z);
  return i < 0 ? rows.at(-1)[1] : lerp(rows[i-1][1],rows[i][1],(z-rows[i-1][0])/(rows[i][0]-rows[i-1][0]));
};
// A button head bolt with a hexagon hole and its washer. It stands on p and looks along n; r is the radius of the head.
function bolt(p, n, r, near) {
  const U = unit(cross(Math.abs(n[1]) < .9 ? [0,1,0] : [0,0,1],n)), V = cross(n,U), place = ([a,b,c]) => plus(p,plus(mul(n,a*r),plus(mul(U,b*r),mul(V,c*r)))), turn_ = (rows,seg) => S.lathe(rows,seg,{ place });
  if (!near) return { washer:turn_([[-.2,1.45],[.26,1.4],[.26,.7]],7), head:turn_([[.2,1],[.62,.82],[.78,0]],6) };
  return { washer:turn_([[-.2,1.5],[.25,1.48],[.32,1.38],[.32,.85]],12), head:new Shape().add(turn_([[.30,1],[.55,.95],[.84,.52]],12),turn_([[.84,.52],[.80,.44],[.40,.40],[.40,0]],6)) };
}
// A closed outline, anticlockwise and with more points on its long sides, so that it follows a round skin.
const finer = (path, step = .024) => S.ccw(path).flatMap((p,i,o) => { const q = o[(i+1)%o.length], n = Math.max(1,Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/step)); return range(n,k => mix(p,q,k/n)); });
// Outlines of the dishes for the door handles as [z, y]. shell.js cuts them out of the door.
const HANDLE = {
  supra: finer(S.rounded([[.424,.7415,.005],[.430,.7535,.006],[.602,.7860,.012],[.648,.7805,.008],[.657,.7420,.007]],4)),
  eclipse: finer(S.roundRect(.172,.040,.013,5).map(([u,v]) => [.4135+u,.7285+v]))
};
// The mint of the paint, taken from the middle of the pulse line on the side.
const MINT = sideUV([1,.54,.30]);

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
    if (z > z1) { let s = (z-z1)/(tail-z1), t = t0/e[0]; for (let i = 0; i < 8; i++) { const p = boot(s,t); s += (z-p[2])/(tail-z1); t *= t0 ? t0/p[0] : 1; } return { p:boot(s,t), n:[0,1,0] }; }
    let q = z, t = t0/e[0];
    for (let i = 0; i < 12; i++) { const p = top(q,t); q += z-p[2]; t = t0/rows(q)[3]; }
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
  const { supra, add, pair, ring, flank } = shape, id = supra ? 'supra' : 'eclipse';
  const G = greenhouse(shape);
  const { top, side, low, topNormal, sideNormal, opening, corners, header, hatch, q0, q1, z0, z1, from, to } = G;

  // A flat strip along an edge. Every row is a list of [way inwards, height over the paint].
  // With onto() the rows follow the curved surface; otherwise they lie flat on its edge.
  function trim(path, rows, heart, closed = false, onto = null) {
    const n = path.length;
    return loft(path.map(({p,n:N},i) => {
      const a = path[closed ? (i+n-1)%n : Math.max(0,i-1)].p, b = path[closed ? (i+1)%n : Math.min(n-1,i+1)].p;
      let inward = unit(cross(N,sub(b,a)));
      if (dot(inward,sub(heart(p),p)) < 0) inward = mul(inward,-1);
      const most = path[i].room ?? 1; // in the points of a window the two edges must not cross
      return rows.map(([s,h]) => onto ? onto(plus(p,mul(inward,Math.min(s,most))),h) : plus(p,plus(mul(inward,Math.min(s,most)),mul(N,h))));
    }),{closed:false,wrap:closed}).facing(p => heart(p,true));
  }

  function cabin(detail) {
    const near = detail === 'near', far = detail === 'far', many = (a,b,c) => near ? a : far ? c : b;
    const sunk = (q, t, d) => plus(top(q,t),mul(topNormal(q,Math.abs(t)).map((v,i) => i ? v : v*Math.sign(t || 1)),-d));
    // ---- windscreen and rear window
    for (const [name,a,b] of [['WINDSCREEN',q0,header],['HATCH',hatch,q1]]) {
      const fine = name === 'WINDSCREEN' || !supra, rowsOf = range(many(fine ? 23 : 19,13,7),(i,n) => range(many(fine ? 25 : 19,15,9),(j,m) => sunk(lerp(a,b,i/(n-1)),2*j/(m-1)-1,.008)));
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
      for (let i = 0; i <= many(9,5,3); i++) put(line,lerp(t0,0,i/many(9,5,3)));
      const heart = (p,up) => up ? [0,1,0] : top((a+b)/2,0);
      const wide = front ? (supra ? .014 : .02) : .045;
      add(name+'_SEAL',pair(trim(half,[[-.004,-.002],[-.0025,.0016],[.004,.002],[.009,-.001]],heart)),'gasket');
      const onGlass = (p,h) => sunk(p[2],clamp(p[0]/top(p[2],1)[0],0,1),-h);
      add(name+'_BAND',pair(trim(half,far ? [[.0085,-.0030],[wide,-.0034]] : [[.0085,-.0030],[wide*.55,-.0032],[wide,-.0034]],heart,false,onGlass)),'glossBlack');
      if (!front && !far) { // the back of the band, as the mirror and the driver see it, with a wall down to the glass
        const few = near ? half : half.filter((_,i) => i%2 === 0 || i === half.length-1);
        add('HATCH_BAND_INNER',pair(new Shape().add([trim(few,[[0,-.0125],[wide,-.0125]],heart,false,onGlass).flip(),trim(few,[[wide,-.0125],[wide-.0006,-.0034]],heart,false,onGlass).facing(p => sub(heart(p),p))])),'lead',null,{ slot:'INTERIOR' });
      }
    }
    if (!supra) {
      // The word STATIC right under the roof, on a dark strip across the glass.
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
    const cloth = supra ? liner.plain : inside(false,'heather',.5,.5); // the plain colour of the cloth inside
    const e = 1e-4, middle = (post[0][0]+post[1][0])/2;
    add('DOOR_GLASS',pair(windowSheet(from+e,middle,.007,many(27,14,8))),'glass');
    add('QUARTER_GLASS',pair(windowSheet(middle,to-e,.007,many(25,13,8))),'glass');
    const at2 = (z,v) => ({p:side(z,v),n:sideNormal(z,v),room:supra && z > .9 ? .012 : .48*Math.hypot(...sub(side(z,1),side(z,low(z))))});
    const zs = spread(from+e,to-e,many(58,30,16));
    const loop = [...zs.map(z => at2(z,1)),...zs.slice(1,-1).reverse().map(z => at2(z,low(z)))];
    const heart = (p,up) => up ? [1,.35,0] : side(clamp(p[2],from+.09,to-.07),.5);
    add('WINDOW_TRIM',pair(trim(loop,[[-.004,-.002],[-.0028,.0018],[.005,.0024],[.011,-.0008]],heart,true)),'gasket');
    // Rubber caps on the sharp corners of the window, where the two seals meet.
    const cornerCap = (z, a, b, turn_) => {
      const o = side(z,.5), N = sideNormal(clamp(z,from+.03,to-.03),.5), T0 = unit(sub(side(clamp(z+.02,from+.001,to-.001),.5),side(clamp(z-.02,from+.001,to-.001),.5))), T = unit(sub(T0,mul(N,dot(T0,N)))), B = cross(N,T), seg = many(20,10,6);
      return loft([[1,-.006],[1,.0012],[.92,.0030],[.70,.0042],[.35,.0048]].filter((_,i) => !far || i%2 === 0).map(([k,h]) => S.circle(1,seg).map(([u,v]) => plus(plus(o,mul(N,h)),plus(mul(T,u*a*k),mul(B,v*b*k*(1+turn_*u)))))));
    };
    add('WINDOW_CORNERS',pair(new Shape().add([cornerCap(from+.012,.024,.012,.35),...(supra ? [] : [cornerCap(to-.012,.022,.0065,-.35)])])),'gasket',null,{ crease:50 });
    // The black border is wide above the glass and narrow along the door.
    const upper = zs.map(z => at2(z,1)), lower = zs.map(z => at2(z,low(z)));
    const w = supra ? .032 : .027;
    add('WINDOW_BAND',pair(new Shape().add(trim(upper,[[.009,-.0014],[w,-.0036]],heart),trim(lower,[[.009,-.0014],[supra?.02:.014,-.0036]],heart),
      windowSheet(to-.036,to-e,.0034,6))),'glossBlack');
    const strip = (z1At,z2At,d,n = 9) => sheet(range(n,(j,m) => { const t = j/(m-1); return range(3,k => { const z = lerp(z1At(t),z2At(t),k/2); return pane(z,t,d); }); }),{out:[1,.35,0]});
    add('B_POST',pair(strip(t => postZ(0,t),t => postZ(1,t),.0024)),'glossBlack');
    // The inner side. The seat looks at the back of band and post, and a sheet has none: so both have a second skin behind the
    // glass and a narrow wall down to the outer one. The skin of the post is cloth with a sewn line.
    const innerWall = (l, d0, d1, s) => trim(l,[[s,-d1],[s-.0006,-d0]],heart).facing(p => sub(heart(p),p));
    if (!far) {
      const zi = spread(from+e,to-e,many(34,22,0)), beside = (p, z, share) => supra || z < .56 ? p : { ...p, room:Math.min(p.room,share*Math.hypot(...sub(side(z,1),side(z,0)))) }, k_ = z => smooth(.6,1.16,z); // on Static they stay clear of the ring round the small window
      const up = zi.map(z => beside(at2(z,1),z,.45*lerp(.16,.38,k_(z)))), down = zi.map(z => beside(at2(z,low(z)),z,.55*lerp(.13,.2,k_(z)))), wd = supra ? .02 : .014;
      add('WINDOW_BAND_INNER',pair(new Shape().add([trim(up,[[-.012,-.0105],[w,-.0105]],heart).flip(),innerWall(up,.0036,.0105,w),trim(down,[[-.010,-.0105],[wd,-.0105]],heart).flip(),innerWall(down,.0036,.0105,wd),
        windowSheet(to-.036,to-e,.0105,4).flip()])),'lead',null,{ slot:'INTERIOR' });
    }
    const postSkin = strip(t => postZ(0,t)-.003,t => postZ(1,t)+.003,.0165,many(9,5,3)).flip(), postSide = (k, s) => { const zAt = t => postZ(k,t)+s*.003; return sheet(range(many(9,5,3),(j,m) => { const t = j/(m-1); return [pane(zAt(t),t,.0024),pane(zAt(t),t,.0165)]; }),{ out:[0,0,s] }); };
    add('B_POST_INNER',pair(new Shape().add([postSkin,postSide(0,-1),postSide(1,1)])),'paint',() => cloth,{ slot:'INTERIOR' });
    if (near) { // thread down the middle, in two rows on Static
      const seam = [], mid_ = t => (postZ(0,t)+postZ(1,t))/2, P = (t, side_, h) => { const z = mid_(t)+side_, p = pane(z,t,.0165), n = pane(z,t,.0265); return plus(p,mul(unit(sub(n,p)),h)); };
      for (const c of supra ? [0] : [-.006,.006]) for (let i = 0; i < 26; i++) { const a = .05+i*.0352, b = a+.0215, A = P(a,c,.0010), B = P(b,c,.0010); for (const k of [-.0009,.0009]) seam.push(new Shape().quad(P(a,c+k,-.0002),P(b,c+k,-.0002),B,A).facing(sub(P(a,c+k*3,.003),P(a,c,0)))); }
      add('B_POST_THREAD',pair(new Shape().add(seam)),supra ? 'copper' : 'paint',supra ? null : () => MINT,{ slot:'INTERIOR' });
    }
    if (!supra) {
      // Black corner panel that carries the mirror, and the dark frame round the small rear window.
      const sail = sheet(spread(from+e,-.5,8).map(z => range(6,(j,m) => pane(z,j/(m-1),.0028))),{out:[1,.35,0]});
      add('SAIL_PANEL',pair(sail),'black');
      const inner = (z,t) => { const k = smooth(.6,1.16,z); return [lerp(.13,.2,k),lerp(.84,.62,k)][t]; };
      const a = .6, b = 1.13, frame = [];
      const zz = [...spread(postZ(1,.5),to-e,many(30,16,10)),a-e,a,b,b+e].sort((p,q) => p-q); // sharp ends of the glass
      const reach = (z,t) => z < a || z > b ? .45 : inner(z,t), across5 = (z,from_,to_) => range(5,k => pane(z,lerp(from_,to_,k/4),.003)); // five points across, so the frame follows the curved glass
      frame.push(sheet(zz.map(z => across5(z,0,reach(z,0))),{out:[1,.35,0]}),sheet(zz.map(z => across5(z,reach(z,1),1)),{out:[1,.35,0]}));
      add('QUARTER_FRAME',pair(new Shape().add(frame)),'glossBlack');
      if (!far) { // its inner side, with a wall round the small window
        const zf = [...spread(postZ(1,.5),to-e,many(18,12,0)),a-.003,a-.003+e,b+.003-e,b+.003].sort((p,q) => p-q), row = (z, u, v) => range(4,k => pane(z,lerp(u,v,k/3),.0140)), tall = z => Math.hypot(...sub(pane(z,1,0),pane(z,0,0))), back = (z,t) => inner(clamp(z,a,b),t)+(t ? .0045 : -.0045)/tall(z), // 4.5 mm outside the ring
          most = (z,t) => z < a-.0029 || z > b+.0029 ? .45 : back(z,t), zw = spread(a-.0029,b+.0029,many(12,8,0));
        const edgeWall = (t, y) => sheet(zw.map(z => [pane(z,inner(clamp(z,a,b),t),.0054),pane(z,back(z,t),.0140)]),{ out:[0,y,0] }), endWall = (z, s) => sheet([[z+s*.0029,.0054],[z,.0140]].map(([w_,d]) => range(4,k => pane(w_,lerp(back(z,0),back(z,1),k/3),d))),{ out:[0,0,s] });
        add('QUARTER_FRAME_INNER',pair(new Shape().add([sheet(zf.map(z => row(z,0,most(z,0))),{ out:[1,.35,0] }).flip(),sheet(zf.map(z => row(z,most(z,1),1)),{ out:[1,.35,0] }).flip(),edgeWall(0,1),edgeWall(1,-1),endWall(a-.0029,1),endWall(b+.0029,-1)])),'paint',() => cloth,{ slot:'INTERIOR' });
      }
      const lineOf = [...spread(a+.001,b-.001,many(20,10,7)).map(z => pane(z,inner(z,0),.002)),...spread(a+.001,b-.001,many(20,10,7)).reverse().map(z => pane(z,inner(z,1),.002))];
      add('QUARTER_BORDER',pair(ring(lineOf,.0016)),'iron');
    }
    lining(detail);
    furniture(detail);
  }

  // The body skin has no inside, so a dark cloth hangs two centimetres under roof and pillars.
  function lining(detail) {
    const near = detail === 'near', n = near ? 18 : detail === 'far' ? 9 : 14, d = .02;
    const out = [], down = p => [p[0]*-.6,-1,0], dark = [];
    const roof = range(n,(i,N) => { const q = lerp(header-.012,hatch+.012,i/(N-1)); return range(near ? 7 : 9,(j,m) => plus(top(q,j/(m-1)*.985),[0,-d,0])); });
    out.push(sheet(roof,{out:down}));
    const post = range(n*2,(i,N) => { const z = lerp(z0+.01,z1,i/(N-1)); return range(5,(j,m) => { const v = lerp(z > to ? .1 : .97,2.12,j/(m-1)); return plus(v <= 2 ? side(z,v) : top(G.qAt(z),1-(v-2)*.4),[-d,-d*.6,0]); }); });
    out.push(sheet(post,{out:p => [-1,-.5,0]}));
    // A wall under the foot of the windscreen, or one could look over the dash into the empty nose.
    // Tidebreaker's gauges stand high, so on the driver's side the wall ends behind the top of the dash. The passenger's side goes on down.
    const ends = [[0,.812],[.12,.822],[.20,.826],[.30,.832],[.40,.837],[.50,.836],[.56,.818],[.60,.812],[.80,.790]];
    const low = x => { if (!supra) return .5; const i = Math.max(1,ends.findIndex(e => e[0] >= x)), [a,b] = ends[i-1], [c,d_] = ends[i]; return lerp(b,d_,Math.min(1,(x-a)/(c-a))); };
    const wall = (foot, s = 1) => sheet(range(supra ? 24 : near ? 12 : 6,(i,N) => { const t = i/(N-1), a = top(q0,t); return [[s*a[0]*1.02,a[1]-.007,a[2]+.012],[s*a[0]*1.02,foot(a[0]*1.02),a[2]+.012]]; }),{out:[0,0,1]});
    // Between skin and lining the pillars and the roof edge show their thickness: a dark wall, and a rubber lip on its edge.
    const some = near ? 34 : detail === 'far' ? 12 : 22, rim = [range(some,(i,N) => { const z = lerp(from+.02,to-.012,i/(N-1)); return [plus(side(z,1),mul(sideNormal(z,1),-.008)),plus(side(z,.97),[-d,-d*.6,0])]; })];
    for (const [q,s] of [[header,-1],[hatch,1]]) rim.push(range(near ? 18 : 6,(i,N) => { const t = i/(N-1)*.94; return [plus(top(q+s*.002,t),mul(topNormal(q,t),-.008)),plus(top(q+s*.012,t*.985),[0,-d,0])]; }));
    out.push(...rim.map((r,i) => sheet(r,{ out:i ? [0,0,i === 1 ? -1 : 1] : [0,-1,0] })));
    // The cloth of the roof is light enough to read in the low light of the cabin. Tidebreaker's has printed seams, Static's own cloth hangs below it.
    const [roofSheet,...others] = out, plain_ = supra ? liner.plain : inside(false,'heather',.5,.5), room = { slot:'INTERIOR' };
    dark.push(...(supra ? [wall(low),wall(() => .77,-1)] : pair(wall(low))));
    add('LINING_ROOF',pair(roofSheet),'paint',supra ? p => liner.at(Math.abs(p[0]),p[2]) : () => plain_,room);
    add('LINING',pair(new Shape().add(others)),'paint',() => plain_,room);
    add('LINING_WALL',new Shape().add(dark),'cloth');
    if (detail !== 'far') add('LINING_LIPS',pair(new Shape().add(rim.map(r => S.tube(r.map(a => a[1]),.0048,{ seg:near ? 5 : 3 })))),'rubber',null,room);
  }

  // A place on glass or roof in row q, t across from -1 to 1, h over the skin.
  const upTop = (q, t) => topNormal(q,Math.abs(t)).map((v,i) => i ? v : v*Math.sign(t || 1));
  const on = (q, t, h) => plus(top(q,t),mul(upTop(q,t),h));

  function furniture(detail) {
    wipers(detail);
    glassLines(detail);
    supra ? bladeMirror(detail) : roundMirror(detail);
    roofParts(detail);
    if (!supra) { rearBlind(detail); roofExtras(detail); sailBars(detail); }
    handles(detail);
  }

  // Static: a blind of level slats over the rear window. Every row has its own length, like the bars of the grille.
  // From behind one looks along the slats into the car. They stand on two rails, on rubber feet.
  function rearBlind(detail) {
    const near = detail === 'near', far = detail === 'far', X = .225, slats = [], rails = [], feet = [], caps = [], heads = [];
    const tOf = (q, x) => { let t = x/rowsHalf(q); for (let i = 0; i < 5; i++) t *= x ? x/top(q,t)[0] : 1; return t; }, rowsHalf = q => top(q,1)[0];
    const P = (q, x, h) => on(q,tOf(q,x),h);
    const rows = [[.845,.300],[.950,.395],[1.055,.335],[1.160,.430],[1.265,.365],[1.370,.405],[1.475,.310]], LONG = .074;
    // u: way back along the slat, w: height over its lower side
    const slat = (q, x, u, w) => { const p = P(q,x,.0118); return [p[0],p[1]-.05*u+w,p[2]+u]; };
    const section = far ? [[0,0],[0,.0034],[LONG,.0034],[LONG,-.0060]] : [[0,.0006],[.0006,0],[LONG-.0036,0],[LONG-.0030,-.0062],[LONG-.0006,-.0062],[LONG,-.0056],[LONG,.0022],[LONG-.0010,.0034],[.0012,.0034],[0,.0026]];
    for (const [q,W] of rows) {
      const n = near ? 16 : far ? 4 : 8, xs = range(n+1,i => lerp(-W,W,i/n));
      slats.push(loft(xs.map(x => section.map(([u,w]) => slat(q,x,u,w)))));
      // the outer end of every row is a short bar in the colour of the pulse
      for (const s of [-1,1]) { const a = W-.058, b = W-.004, m = near ? 4 : 2; if (!far) caps.push(loft(range(m,i => lerp(a,b,i/(m-1))).map(x => [[LONG-.0010,-.0050],[LONG+.0016,-.0046],[LONG+.0026,-.0036],[LONG+.0026,-.0006],[LONG+.0016,.0004],[LONG-.0010,.0004]].map(([u,w]) => slat(q,s*x,u,w))))); }
    }
    const q0_ = .722, q1_ = 1.592;
    for (const s of [-1,1]) {
      const qs = range(near ? 26 : far ? 5 : 12,(i,n) => lerp(q0_,q1_,i/(n-1)));
      rails.push(loft(qs.map(q => [[-.0045,.0036],[.0045,.0036],[.0045,.0105],[.0034,.0118],[-.0034,.0118],[-.0045,.0105]].map(([a,h]) => P(q,s*X+a,far && h > .01 ? .0088 : h)))));
      if (far) continue;
      // a small web under every slat at the rail
      for (const [q] of rows) rails.push(S.plate([[0,-.002],[LONG-.004,.0004],[LONG-.004,-.0075],[.034,-.0060]],.0044,{ place:([u,w,d]) => slat(q,s*X-.0022+d,u,w) }));
      for (const [q,long] of [[q0_-.004,.040],[1.105,.030],[q1_,.036]]) {
        const o = P(q,s*X,0), N = upTop(q,tOf(q,s*X)), T = unit(sub(P(q+.01,s*X,0),P(q-.01,s*X,0))), f = S.frame(o,T,cross(N,T),N);
        feet.push(S.plate(S.roundRect(long,.026,.008,near ? 5 : 2),.0056,{ bevel:.0012, steps:near ? 2 : 1, place:([u,v,d]) => f([u,v,d-.0014]) }));
        if (near && q < 1 || near && q > 1.5) for (const e of [-1,1]) { const b = bolt(plus(o,plus(mul(cross(N,T),e*.0085),mul(N,.0054))),N,.0022,false); heads.push(b.head,b.washer); }
      }
    }
    add('BLIND_SLATS',new Shape().add(slats),'lead',null,{ crease:32 });
    add('BLIND_RAILS',new Shape().add(rails),'black',null,{ crease:32 });
    if (far) return;
    add('BLIND_CAPS',new Shape().add(caps),'paint',() => MINT,{ crease:40 });
    add('BLIND_FEET',new Shape().add(feet),'rubber');
    if (heads.length) add('BLIND_BOLTS',new Shape().add(heads),'alu');
  }

  // Static: rubber strips in the seams of the roof, and a low scoop that brings air to the driver.
  function roofExtras(detail) {
    const near = detail === 'near', far = detail === 'far', many = (a,b,c) => near ? a : far ? c : b;
    // The strip lies 3 cm inside the edge of the roof. Its ends are flat and round off into the paint.
    const qa = header+.035, qb = .600, inner = (q, d) => 1-(.030+d)/top(q,1)[0];
    const qs = range(many(34,16,7),(i,n) => lerp(qa,qb,i/(n-1))), fade = q => smooth(qa,qa+.03,q)*smooth(qb,qb-.03,q);
    add('ROOF_STRIPS',pair(loft(qs.map(q => [[-.0052,-.0010],[-.0046,.0010],[-.0026,.0022],[.0026,.0022],[.0046,.0010],[.0052,-.0010]].filter((_,i) => !far || i%2 === 0 || i === 5).map(([d,h]) => on(q,inner(q,d),h > 0 ? h*lerp(.78,1,fade(q))*(far ? 2.6 : 1) : h)))),),'gasket',null,{ crease:46 });
    if (far) return;
    // The scoop: q runs back from its mouth, x across. Height falls to the rear, the sides lean in.
    const Q0 = -.150, Q1 = .085, W = .112, H = .030, high = k => H*Math.sqrt(Math.max(0,1-k**1.7)), wide = k => W-.030*k*k;
    const pt = (q, x, h) => on(q,x/top(q,x/.52)[0]*(x/.52 || 1),h), P = (k, s, h) => { const q = lerp(Q0,Q1,k), x = s, t = x/.52; return on(q,t*(x ? x/top(q,t)[0] : 1),h); };
    const arch = (k, o, n) => { // one section from the left foot over the top to the right foot, o: moved inwards
      const w = wide(k)-o, h = Math.max(.0030,high(k)-o), r = Math.min(.019,(h-.0022)*.95), foot = o ? [[-w,-.0010],[-w,.0022]] : [[-w-.0150,-.0012],[-w-.0146,.0014],[-w-.0138,.0021],[-w-.0012,.0022],[-w,.0030]];
      const pts = [...foot,...range(n,i => { const a = Math.PI*(1-i/(n-1)/2); return [-w+.005*h/H+r+r*Math.cos(a),h-r+r*Math.sin(a)]; })];
      return [...pts,...pts.map(([x,y]) => [-x,y]).reverse()]; };
    const ks = range(many(12,6),(i,n) => (i/(n-1))**.8*.985), bend = many(7,4);
    const hull = ks.map(k => arch(k,0,bend).map(([x,h]) => P(k,x,h)));
    // The upper edge of the mouth reaches further forward than its feet.
    const ahead = h => -.045*smooth(.004,H,h);
    const skin_ = hull.map((r,i) => { const f = clamp(1-ks[i]/.18,0,1); return f ? arch(ks[i],0,bend).map(([x,h]) => P(ks[i]+ahead(h)*f,x,h)) : r; });
    add('ROOF_SCOOP',new Shape().add([loft(skin_,{ closed:false }).facing([0,1,0]),loft([[.0040,.0042],[.0020,.0012],[0,0]].map(([o,d]) => arch(0,o,bend).slice(o ? 0 : 3,o ? undefined : -3).map(([x,h]) => P(ahead(h)-d*.4,x,h))),{ closed:false }).facing([0,.2,-1])]),'carbon',null,{ crease:44 });
    const tunnel = [0,.30].map(k => arch(0,.0040,bend).map(([x,h]) => P(ahead(h)*(k ? 0 : 1)+k,x*(k ? .955 : 1),Math.max(.0008,h*(1-k*.45)))));
    add('ROOF_SCOOP_DARK',new Shape().add([loft(tunnel,{ closed:false }).facing([0,-1,0]),sheet([.0006,.030].map(h => [-W,W].map(x => P(.30,x*.80,h*.80))),{ out:[0,0,-1] }),sheet([[0,-.0005],[.003,.0022],[.15,.0022],[.30,.0022]].map(([k,h]) => range(many(9,5),(i,N) => P(k,W*lerp(-1,1,i/(N-1))*lerp(.978,.945,k/.3),h))),{ out:[0,1,0] })]),'dark');
    // Two broken rows of bars stand in the mouth.
    const bar = (a, b, h) => loft([a,b].map(x => [[.02,-.0026],[.02,.0026],[.10,.0018],[.10,-.0018]].map(([k,v]) => P(k,x,h+v))));
    add('ROOF_SCOOP_BARS',new Shape().add([[-.092,-.030],[-.022,.048],[.056,.072]].map(([a,b]) => bar(a,b,.0175)).concat([[-.066,.010],[.018,.090]].map(([a,b]) => bar(a,b,.0085)))),'lead',null,{ crease:30 });
    add('ROOF_SCOOP_PEAKS',new Shape().add([bar(.080,.094,.0175),bar(-.094,-.074,.0085)]),'paint',() => MINT,{ crease:30 });
    if (!near) return;
    const heads = [];
    for (const [k,s] of [[.10,1],[.42,1],[.74,1],[.10,-1],[.42,-1],[.74,-1]]) { const x = s*(wide(k)+.0082), p = P(k,x,.0030), N = unit(sub(P(k,x,.02),P(k,x,0))); const b = bolt(p,N,.0026,near); heads.push(b.head,b.washer); }
    add('ROOF_SCOOP_BOLTS',new Shape().add(heads),'alu');
  }

  // Static: the black panel in front of the side window carries three pressed bars, the last one in mint.
  function sailBars(detail) {
    if (detail === 'far') return;
    const near = detail === 'near', pane = (z, y, h) => { let a = 0, b = 1; for (let i = 0; i < 20; i++) { const m = (a+b)/2; if (side(z,m)[1] < y) a = m; else b = m; } return plus(side(z,a),mul(sideNormal(z,a),h)); };
    const bar = (z0_, z1_, y) => { const o = S.ccw(S.roundRect(z1_-z0_,.0066,.0030,near ? 4 : 2).map(([u,v]) => [(z0_+z1_)/2+u,y+v])); return loft([[.0002,-.0034],[0,-.0008],[-.0009,.0002]].map(([d,h]) => S.inset(o,-d).map(([z,y_]) => pane(z,y_,h)))); };
    add('SAIL_BARS',pair(new Shape().add([bar(-.566,-.518,.9035),bar(-.550,-.518,.9165)])),'lead',null,{ crease:36 });
    add('SAIL_PEAK',pair(bar(-.5315,-.516,.9285)),'paint',() => MINT,{ crease:36 });
  }

  // Both wipers rest on the glass and point to the right side of the car. Each has a cap, an arm with a joint and a blade on two yokes.
  function wipers(detail) {
    const near = detail === 'near', far = detail === 'far', arms = [], blades = [], caps = [];
    for (const [pivot,tip] of supra ? [[.04,-.84],[.70,-.08]] : [[.12,-.82],[.74,-.04]]) {
      const lift = t => q0+(supra ? .050 : .036)+.012*(1-Math.abs(t)), n = near ? 16 : 7, from = lerp(pivot,tip,.24), at = k => lerp(from,tip,k);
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

  // Tinted upper edge with dots that grow smaller, and the heater lines in the rear window. All lie inside the glass.
  function glassLines(detail) {
    const near = detail === 'near', far = detail === 'far', sunk = (q,t,d) => on(q,t,-d);
    if (supra) add('SCREEN_TINT',sheet(range(near ? 5 : 3,(i,n) => range(near ? 25 : far ? 7 : 13,(j,m) => sunk(lerp(header-.0136,header-.082,i/(n-1)),.955*(2*j/(m-1)-1),.0036))),{ out:[0,1,0] }),'glossBlack');
    if (near) {
      const dots = new Shape(), edge = supra ? header-.082 : header-.156;
      for (let row = 0; row < 3; row++) for (let i = -44; i <= 44; i++) {
        const t = (i+(row%2)*.5)/47, q = edge-.0048-.0066*row, r = [.0024,.0018,.0012][row], c = sunk(q,t,.0036), N = upTop(q,t), U = unit(sub(sunk(q,t+.01,.0036),c)), V = cross(N,U), m = row < 2 ? 6 : 4, p = S.circle(r,m).map(([a,b]) => plus(c,plus(mul(U,a),mul(V,b))));
        for (let k = 1; k < m-1; k++) dots.tri(p[0],p[k],p[k+1]);
      }
      add('SCREEN_DOTS',dots.facing([0,1,0]),'glossBlack');
    }
    if (!near) return; // from further away the thin lines would only flicker
    const lines = [], a = hatch+.075, b = q1-.115, rows = 14, reach = q => Math.min(.86,opening(q)-.10), w = .0009;
    const flat = (pts) => { const s = sheet(pts,{ out:[0,1,0] }); lines.push(s,new Shape().add(s).map(p => p).flip()); };
    for (let i = 0; i < rows; i++) { const q = lerp(a,b,i/(rows-1)), T = reach(q); flat(range(15,(j,m) => { const t = T*(2*j/(m-1)-1); return [sunk(q-w,t,.0106),sunk(q+w,t,.0106)]; })); }
    for (const s of [-1,1]) flat(range(9,(j,m) => { const q = lerp(a-.004,b+.004,j/(m-1)), T = reach(clamp(q,a,b)); return [sunk(q,s*T,.0106),sunk(q,s*(T+.012),.0106)]; }));
    add('HEATER_LINES',new Shape().add(lines),'brown');
  }

  // ---- mirrors. Tidebreaker: a flat wing of carbon with a knife edge to the front, on a thin stalk.
  function bladeMirror(detail) {
    const near = detail === 'near', far = detail === 'far', n = near ? 6 : far ? 1 : 3;
    const outline = S.ccw(S.rounded([[.868,.914,.010],[.990,.932,.020],[1.002,.990,.012],[.878,.974,.014]],n)), [cx,cy] = [.935,.953], turned = x => -.262+.10*(x-cx);
    const row = (kx, ky, d, drop = 0) => outline.map(([x,y]) => { const X = cx+(x-cx)*kx; return [X,cy-drop+(y-cy)*ky,turned(X)-d]; });
    const steps = [[.97,.95,0],[1,1,.0035],[1,1,.016],[.995,.95,.034],[.98,.80,.054],[.955,.56,.071],[.925,.28,.083],[.905,.07,.0885]].map(([a,b,d]) => row(a,b,d,.10*d));
    const hollow = [row(.93,.88,.007),row(.945,.91,.0006)]; // the edge turns in to the glass
    add('MIRRORS',pair(loft([...hollow,...steps.filter((_,i) => !far || i%2 === 1)],{ caps:[false,true] })),'carbon',null,{ crease:50 });
    add('MIRROR_RIM',pair(loft([row(.932,.885,.0085),row(.932,.885,.0040),row(.905,.84,.0040),row(.905,.84,.0085)],{ caps:false }).facing([0,0,1])),'black');
    add('MIRROR_GLASS',pair(loft([row(.915,.86,.012),row(.915,.86,.0058)],{ caps:[false,true] })),'mirrorGlass');
    // The stalk is a small wing too. Its foot lies on the round top of the door.
    const arc = shape.shoulder(-.325), base = mix(arc[2],arc[3],.4), N = unit([arc[2][1]-arc[4][1],arc[4][0]-arc[2][0],0].map(v => -v)), out = N[0] < 0 ? mul(N,-1) : N, T = [0,0,-1], B = cross(out,T);
    const stalk = S.tube(curve([plus(base,mul(out,-.004)),plus(base,[.030,.030,.002]),[.900,.921,-.306],[.925,.940,-.304]],near ? 7 : far ? 2 : 4),t => .0092-.0022*t+.006*(1-t)**6,{ seg:near ? 14 : far ? 5 : 8, up:[0,1,0], flat:[1.9,.48] });
    const foot = S.plate(S.rounded([[-.040,-.012,.006],[.030,-.019,.008],[.030,.019,.008],[-.040,.012,.006]],near ? 4 : 2),.0075,{ bevel:.0018, steps:near ? 2 : 1, place:S.frame(plus(base,mul(out,-.0042)),T,B,out) });
    add('MIRROR_BASES',pair(new Shape().add([stalk,foot])),'carbon',null,{ crease:40 });
    if (far) return;
    const bolts = [-.029,.020].map(u => bolt(plus(plus(base,mul(out,.0032)),mul(T,u)),out,.0042,near));
    add('MIRROR_BOLTS',pair(new Shape().add(bolts.map(b => b.head))),'iron'); add('MIRROR_WASHERS',pair(new Shape().add(bolts.map(b => b.washer))),'copper');
  }

  // Static: a small round pod. A line of light divides it into a painted top and a dark bottom.
  function roundMirror(detail) {
    const near = detail === 'near', far = detail === 'far', [cx,cy] = [.892,.928], [A,B,D] = [.071,.0495,.066], n = near ? 28 : far ? 8 : 14, m = near ? 9 : far ? 3 : 5;
    const lean = x => -.512+.16*(x-cx), at = (v, psi, k = 1) => { const r = Math.sqrt(Math.max(0,1-(v/B)**2)), x = cx+A*k*r*Math.cos(psi); return [x,cy+v*k,lean(x)-D*k*r*Math.sin(psi)]; };
    // Rows of one height run from the outer end round the front to the inner end.
    const away = p => [p[0]-cx,p[1]-cy,p[2]-lean(p[0])], row = (v, k = 1) => range(n,(j,N) => at(v,Math.PI*j/(N-1),k));
    const dome = (a, b) => sheet(range(m,i => row(lerp(a,b,Math.sin(Math.PI/2*i/(m-1))))),{ out:away });
    const ledge = (v, up) => sheet([row(v),row(v,.955)],{ out:[0,up,0] }); // closes a half towards the line of light
    const hi = .0045, lo = -.0015;
    add('MIRRORS',pair(new Shape().add(dome(hi,B),ledge(hi,-1))),'paint');
    add('MIRROR_SHELLS',pair(new Shape().add(dome(lo,-B),ledge(lo,1))),far ? 'lead' : 'carbon');
    const patch = (v0, v1, a, b, k, out = 6) => sheet([v0,v1].map(v => range(out,(j,N) => at(v,Math.PI*lerp(a,b,j/(N-1)),k))),{ out:away });
    if (far) add('MIRROR_SIGNALS',pair(sheet([row(lo-.0004,.965),row(hi+.0004,.965)],{ out:away })),'ledAmber',null,{ lamp:'side' });
    else { // the line of light is broken: long in the middle, short towards the ends, on a black ground
      add('MIRROR_GROUND',pair(sheet([row(lo-.0004,.965),row(hi+.0004,.965)],{ out:away })),'gasket');
      const cells = [[.030,.075],[.095,.215],[.240,.300],[.325,.625],[.650,.705],[.730,.850],[.875,.910]];
      add('MIRROR_SIGNALS',pair(new Shape().add(cells.map(([a,b]) => patch(lo+.0007,hi-.0007,a,b,near ? .990 : 1,near ? 7 : 5)))),'ledAmber',null,{ lamp:'side' });
    }
    if (near) {
      // Two raised bars on the lower half, each with a mint piece at its outer end, bent like the shell.
      const rib = (v, a, b) => { const T = range(9,j => Math.PI*lerp(a,b,j/8)), h = [[-.0021,.990],[-.0019,1.019],[-.0011,1.030],[.0011,1.030],[.0019,1.019],[.0021,.990]]; return loft(T.map(t => h.map(([d,k]) => at(v+d,t,k)))); };
      add('MIRROR_RIBS',pair(new Shape().add([rib(-.0130,.30,.74),rib(-.0205,.38,.74)])),'lead',null,{ crease:34 });
      add('MIRROR_PEAKS',pair(new Shape().add([rib(-.0130,.20,.27),rib(-.0205,.30,.35)])),'paint',() => MINT,{ crease:34 });
    }
    const ringAt = (k, d) => S.circle(1,n*2).map(([u,v]) => { const x = cx+A*k*u; return [x,cy+B*k*v,lean(x)+d]; });
    add('MIRROR_RIM',pair(loft([ringAt(.985,-.0066),ringAt(1.032,-.0054),ringAt(1.036,-.0016),ringAt(1.024,.0030),ringAt(.965,.0036),ringAt(.94,.0010),ringAt(.94,-.004)],{ caps:false }).facing([0,0,1])),'black');
    add('MIRROR_GLASS',pair(loft([ringAt(.945,-.006),ringAt(.945,-.0012)],{ caps:[false,true] })),'mirrorGlass');
    // A thin ring of metal shines between rubber and glass.
    if (!far) add('MIRROR_RINGS',pair(loft([ringAt(.9395,.0004),ringAt(.9380,.0026),ringAt(.927,.0033),ringAt(.906,.0026),ringAt(.901,-.0014)],{ caps:false }).facing([0,0,1])),'alu',null,{ crease:50 });
    const root = side(-.60,.36), N = sideNormal(-.60,.36), arm = [plus(root,mul(N,-.004)),plus(root,[.022,.004,.010]),[.852,.902,-.540],[.872,.910,-.535]];
    if (near) { // a clamp on the arm, two bolts in its foot and the cable of the lamp under it
      const p = k => mix(arm[1],arm[2],k), look = { seg:14, up:[0,1,0], flat:[1.35,.75] };
      const heads = [-.021,.021].map(u => bolt(plus(plus(root,mul(N,.0044)),[0,0,u]),N,.0030,near));
      add('MIRROR_CLAMPS',pair(new Shape().add([S.tube([p(.36),p(.38),p(.54),p(.56)],t => t < .1 || t > .9 ? .0112 : .0126,look),...heads.map(b => b.head),...heads.map(b => b.washer)])),'alu',null,{ crease:36 });
      add('MIRROR_CABLES',pair(S.tube(curve([plus(root,plus(mul(N,.003),[.004,-.010,.012])),plus(p(.10),[0,-.0135,.004]),plus(p(.45),[0,-.0128,.002]),plus(p(.80),[0,-.0135,0]),plus(p(1),[.004,-.006,0])],5),.0019,{ seg:6 })),'cable');
    }
    add('MIRROR_BASES',pair(new Shape().add([S.tube(curve(arm,near ? 6 : far ? 1 : 3),t => .0105-.002*t+.008*(1-t)**5,{ seg:near ? 12 : far ? 5 : 7, up:[0,1,0], flat:[1.35,.75] }),
      S.plate(S.roundRect(.058,.030,.010,near ? 5 : 2),.0060,{ bevel:.0016, steps:near ? 2 : 1, place:S.frame(plus(root,mul(N,-.0016)),[0,0,-1],cross(N,[0,0,-1]),N) })])),'black',null,{ crease:40 });
  }

  // Static: five fins in a row at the rear edge of the roof and a short antenna. Tidebreaker: one low blade for the radio.
  function roofParts(detail) {
    const near = detail === 'near', far = detail === 'far', foot = [], fins = [];
    const stand = (q, x) => { let t = x/.49; for (let i = 0; i < 6; i++) t *= x ? x/top(q,t)[0] : 1; const o = top(q,t), N = upTop(q,t), T = unit(sub(top(q+.01,t),top(q-.01,t))); return S.frame(o,T,N,cross(T,N)); };
    const fin = (q, x, long, high, wide) => { // the outline climbs to the rear and falls steeply; thin at the edges, thick in the middle
      const f = stand(q,x), o = S.ccw(S.rounded([[-long*.5,-.003,0],[long*.24,high,.012],[long*.40,high*.96,.006],[long*.5,-.003,0]],near ? 5 : far ? 1 : 3)), rows = [[.0045,-wide*.42],[.0012,-wide*.5+.0004],[0,-wide*.5+.0014],[0,wide*.5-.0014],[.0012,wide*.5-.0004],[.0045,wide*.42]];
      fins.push(loft((far ? [rows[1],rows[4]] : rows).map(([d,w]) => S.inset(o,d*.6).map(([u,v]) => f([u,v,w*(1-.45*clamp(v/high,0,1))])))));
      if (!far) foot.push(S.plate(S.roundRect(long*1.10,wide*2.6,wide*1.2,near ? 5 : 2),.0034,{ bevel:.0010, place:([u,v,d]) => f([u-long*.02,d-.0010,-v]) }));
    };
    if (supra) { fin(.500,0,.105,.034,.012); add('ROOF_BLADE',new Shape().add(fins),'carbon',null,{ crease:44 }); if (foot.length) add('ROOF_BLADE_FOOT',new Shape().add(foot),'rubber'); return; }
    [-.30,-.15,0,.15,.30].forEach((x,i) => fin(.712-.010*Math.abs(i-2)**1.5,x,.085,[.020,.026,.031,.026,.020][i],.0085));
    add('ROOF_FINS',new Shape().add(fins),'lead',null,{ crease:44 });
    if (foot.length) add('ROOF_FIN_FEET',new Shape().add(foot),'rubber');
    const f = stand(.50,0), seg = near ? 18 : far ? 5 : 9, tilt = chain(turn('z',0),p => [p[0]+.42*Math.max(0,p[1]-.012),p[1],p[2]]), up = ([a,b,c]) => f(tilt([b,a,-c]));
    add('ANTENNA_FOOT',S.lathe(far ? [[-.002,.017],[.013,.010],[.015,0]] : [[-.002,.0175],[.0025,.0175],[.0045,.0160],[.0110,.0095],[.0145,.0070],[.0160,.0040],[.0160,0]],seg,{ place:up }),'black');
    const rod = [[.0140,.0036],[.026,.0036],[.027,.0024],...(near ? range(22,i => [.028+.0018*i,i%2 ? .0024 : .0030]) : []),[.0690,.0024],[.0830,.0021],[.0830,0]];
    add('ANTENNA_ROD',S.lathe(rod,near ? 10 : far ? 4 : 6,{ place:up }),'black');
    if (!far) add('ANTENNA_TIP',S.lathe([[.0826,.0021],[.0834,.0036],[.0868,.0040],[.0896,.0030],[.0906,0]],near ? 12 : 6,{ place:up }),'paint',() => MINT);
  }

  // ---- door handles: a dish in the door with a lever over its upper half. The hole in the skin is cut by shell.js.
  function handles(detail) {
    const near = detail === 'near', far = detail === 'far', path = HANDLE[id], lay = ([z,y],h) => [flank(z,y)+h,y,z];
    const ringOf = (o, d) => d ? S.inset(o,-d) : o, collar = (o, rows) => loft(rows.map(([d,h]) => ringOf(o,d).map(p => lay(p,h))),{ caps:false }).facing([1,0,0]);
    const cap = (o, h) => { const s = new Shape(); for (const [a,b,c] of S.triangles(o)) s.tri(lay(o[a],h),lay(o[b],h),lay(o[c],h)); return s.facing([1,0,0]); };
    add('HANDLE_RIMS',pair(collar(path,far ? [[.003,-.001],[.0015,.0022],[-.0004,.001]] : [[.0032,-.0014],[.0029,.0010],[.0018,.0023],[.0004,.0023],[-.0005,.0012],[-.0005,-.0030]])),'black',null,{ crease:44 });
    const heart = path.reduce((q,p) => [q[0]+p[0]/path.length,q[1]+p[1]/path.length],[0,0]);
    const dish = loft([[0,-.0006],[-.0004,-.0060],[-.0024,-.0120],[-.0062,-.0150]].map(([d,h]) => ringOf(path,d).map(p => lay(p,h))),{ caps:false }).facing(p => [.4,heart[1]-p[1],heart[0]-p[2]]).add(cap(ringOf(path,-.0062),-.0150));
    add('HANDLE_CUP',pair(dish),supra ? 'dark' : 'paint',supra ? null : () => [.5,.5]);
    // The levers. Tidebreaker: one blade in the shape of the wave. Static: three bars of different length.
    const levers = (supra ? [S.rounded([[.4335,.7455,.002],[.4365,.7512,.003],[.600,.7820,.009],[.6435,.7765,.006],[.6480,.7600,.004],[.560,.7580,.02],[.475,.7462,.02]],near ? 4 : far ? 1 : 2)]
      : [[.337,.392],[.3965,.4385],[.443,.490]].map(([a,b]) => S.roundRect(b-a,.0160,.0035,near ? 4 : far ? 1 : 2).map(([u,v]) => [(a+b)/2+u,.7330+v]))).map(S.ccw);
    const lever = o => loft((far ? [[0,-.008],[0,.003],[-.0016,.005]] : [[-.0006,-.0080],[0,-.0072],[0,.0026],[-.0005,.0040],[-.0018,.0050]]).map(([d,h]) => ringOf(o,d).map(p => lay(p,h))));
    add('HANDLES',pair(new Shape().add(levers.map(lever))),supra ? 'carbon' : 'lead',null,{ crease:36 });
    if (far) return;
    const [lz,ly] = supra ? [.668,.735] : [.512,.725], disc = (r, h) => S.circle(r,near ? 20 : 9).map(([u,v]) => lay([lz+u,ly+v],h));
    add('LOCKS',pair(loft([disc(.0078,-.002),disc(.0076,.0018),disc(.0066,.0026),disc(.0055,.0020),disc(.0052,.0004),disc(.0018,.0004)],{ caps:[false,true] }).facing([1,0,0])),'iron',null,{ crease:36 });
    if (supra) { // a copper line under the lever, and its hinge pin
      add('HANDLE_PINS',pair(S.lathe([[-.004,0],[-.004,.0030],[.0062,.0030],[.0070,.0022],[.0070,0]],near ? 12 : 6,{ place:([a,b,c]) => lay([.4550+b,.7492+c],a) })),'copper');
    }
  }

  return cabin;
};
module.exports.greenhouse = greenhouse;
module.exports.fuller = fuller;
module.exports.follow = follow;
module.exports.bolt = bolt;
module.exports.finer = finer;
module.exports.HANDLE = HANDLE;
module.exports.MINT = MINT;
