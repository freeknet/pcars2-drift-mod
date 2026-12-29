// Side panels, roof skin, wheel arches, skirts, bonnet, boot lid and underside of both cars.
'use strict';
const S = require('../delorean/textures/shapes');
const { Shape, curve, range, sheet, mix, lerp, clamp, smooth, loft, add: plus, sub, mul, cross, dot, unit } = S;
const { picture } = require('../delorean/textures/sheet');
const { greenhouse, fuller } = require('./cabin');
const { sideUV, hoodUV, decal } = require('./paint');

// Wheel openings: from the hub to the edge, ahead of the wheel, behind it and above it.
const ARCH = {
  supra: { front:[.402,.386,.379], rear:[.368,.372,.37] },
  eclipse: { front:[.38,.38,.345], rear:[.39,.388,.366] }
};
// Lines along the car as [z, y]. The skirt ends at `skirt` (its lowest edge), stands proud up to
// `ledge`, and the dent of the side scoop lies between `ledge` and `brow`.
const LINES = {
  supra: {
    skirt: [[-1,.126],[-.888,.128],[-.77,.146],[-.62,.166],[-.49,.18],[-.38,.188],[-.13,.197],[.11,.2],[.36,.2],[.5,.196],[.62,.188],[.74,.176],[.84,.165],[.926,.155],[1,.152]],
    ledge: [[-1.02,.6],[-.99,.576],[-.92,.462],[-.885,.366],[-.86,.32],[-.82,.302],[-.7,.299],[-.45,.301],[.1,.311],[.34,.319],[.5,.33],[.6,.338],[.68,.344],[.737,.355],[.769,.379],[.783,.41],[.788,.434],[.8,.434],[1,.434]],
    brow: [[-1.02,.62],[-.9,.52],[-.8,.49],[.5,.49],[.64,.5],[.72,.505],[.75,.499],[.769,.485],[.781,.462],[.788,.4345],[.8,.4345],[1,.4345]]
  },
  eclipse: {
    skirt: [[-1,.12],[-.88,.121],[-.746,.129],[-.606,.137],[-.396,.144],[-.046,.147],[.304,.149],[.55,.151],[.865,.152],[1,.152]],
    ledge: [[-1,.262],[-.835,.256],[-.75,.248],[-.73,.243],[-.69,.235],[-.46,.236],[-.18,.243],[.31,.249],[.365,.25],[.406,.263],[.435,.283],[.55,.294],[.668,.303],[.727,.316],[.746,.339],[.764,.39],[.772,.43],[.7745,.452],[.79,.452],[1,.452]],
    brow: [[-1,.35],[-.76,.343],[-.74,.329],[-.394,.337],[-.044,.348],[.307,.361],[.455,.371],[.468,.375],[.492,.478],[.55,.479],[.72,.475],[.752,.473],[.766,.468],[.7745,.4525],[.79,.4525],[1,.4525]]
  }
};
const DOORS = {
  supra: {
    front: [[-.505,.874],[-.52,.86],[-.568,.811],[-.605,.749],[-.621,.675],[-.626,.577],[-.615,.478],[-.59,.39],[-.548,.303]],
    rear: [[.642,.91],[.652,.89],[.685,.851],[.717,.766],[.723,.667],[.712,.58],[.69,.52],[.657,.456],[.617,.39],[.588,.352],[.55,.336]]
  },
  eclipse: {
    front: [[-.7,.828],[-.722,.79],[-.748,.73],[-.759,.67],[-.759,.568],[-.757,.477],[-.75,.393],[-.74,.323],[-.73,.267],[-.712,.243],[-.688,.237]],
    rear: [[.527,.888],[.534,.83],[.537,.77],[.532,.677],[.519,.595],[.495,.49],[.477,.397],[.459,.321],[.435,.287],[.406,.266],[.365,.253]]
  }
};

module.exports = plain => {
  const shape = fuller(plain);
  const { supra, data, nose, tail, add, pair, line, at, flank, shoulder, hood } = shape;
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
  const depth = supra
    ? (z,v) => -.052*smooth(.6,.772,z)**1.6*smooth(0,.6,v)*smooth(1,.76,v)
    : (z,v) => -(.034*smooth(.49,.7,z))*smooth(0,.07,v)*smooth(1,.93,v);
  const middle = supra ? [0,.12,.26,.42,.58,.72,.84,.93,1] : [0,.05,.12,.3,.5,.7,.88,.95,1];
  const upper = [.14,.3,.47,.63,.78,.9,1];
  function profile(z, thin) {
    const h = at(z)[2], in1 = z > -1.03 && z < 1.03, k = supra ? .0032 : .0035;
    const M = lines.ledge(z), B = lines.brow(z), g = Math.min(k,(B-M)*.3);
    const out = [], put = (y,x) => out.push([y,x]);
    const x = y => flank(z,y);
    let proud, high = 0, door = 0;
    if (supra) {
      proud = .009*(1-smooth(.6,.72,z));
      if (in1) {
        const low = lines.skirt(z), crease = Math.max(.238,low+.05), wing = smooth(-.62,-.9,z)+smooth(.66,.92,z);
        const xc = sill(z), xb = xc-.012+.012*wing;
        put(low+.02,xb-.06); put(low,xb-.008); put(low+.008,xb); put(lerp(low,crease,.6),lerp(xb,xc,.72)); put(crease-.004,xc-.0006); put(crease+.004,xc-.0006);
        for (const t of [.35,.7]) { const y = lerp(crease,M-.007,t); put(y,lerp(xc,x(M)+proud,t)+.004*Math.sin(t*Math.PI)); }
        put(M-.006,x(M-.006)+proud-.0004); put(M-.0015,x(M)+proud-.003);
      }
    } else {
      const kit = z > -.7 ? smooth(.484,.52,z) : smooth(-.757,-.762,z), frame = smooth(-.832,-.838,z);
      proud = .013; high = .006*kit; door = z > -.7 ? .007*(1-kit) : lerp(.007,-.006,kit)+.014*frame;
      if (in1) {
        const low = lines.skirt(z), neck = Math.max(.212,low+.056), xn = sill(z);
        put(low+.02,xn-.06); put(low,xn-.004); put(low+.006,xn+.004); put(lerp(low,neck,.36),xn+.0085); put(lerp(low,neck,.72),xn+.007); put(neck-.005,xn+.0015);
        put(neck,xn); put(lerp(neck,M,.55),lerp(xn,x(M)+proud,.55));
        put(M-.006,x(M-.006)+proud-.0004); put(M-.0015,x(M)+proud-.003);
      }
    }
    if (!in1) {
      for (const t of [0,0,.06,.12,.2,.3,.42,.55,.7,.85]) { const y = lerp(base,M,t); put(y,x(y)); }
      proud = high = door = 0;
    }
    for (const v of middle) { const y = lerp(M+g,B-g,v); put(y,x(y)+door+depth(z,v)); }
    const from = B+k;
    for (const t of [0,...upper]) { const y = lerp(from,h,t); put(y,x(y)+high*(1-smooth(.1,.5,t))); }
    return thin ? out.filter((_,i) => thin.has(i)) : out;
  }
  const COLUMNS = 10+middle.length+1+upper.length;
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

  // A thin dark line in the paint. Its edges are sunk, only the round middle shows.
  function groove(points, normals, w = .0056) {
    const n = points.length;
    return loft(points.map((p,i) => {
      const N = normals[i], along = sub(points[Math.min(n-1,i+1)],points[Math.max(0,i-1)]), c = unit(cross(N,along));
      return [[-.5,-.0012],[0,.0024],[.5,-.0012]].map(([s,h]) => plus(p,plus(mul(c,s*w),mul(N,h))));
    }),{closed:false}).facing(p => normals[Math.floor(n/2)]);
  }
  const outward = (f, u, v, d = 2e-3) => { const n = unit(cross(sub(f(u+d,v),f(u-d,v)),sub(f(u,v+d),f(u,v-d)))); return n[0] < 0 ? mul(n,-1) : n; };
  const onSide = rows => groove(rows.map(([z,y]) => sideAt(z,y)),rows.map(([z,y]) => outward(sideAt,z,y)));
  const onSkin = rows => { const s = rows.map(([z,x]) => G.skin(z,x)); return groove(s.map(a => a.p),s.map(a => a.n)); };

  function shell(stance, detail) {
    const near = detail === 'near', far = detail === 'far', many = (a,b,c) => near ? a : far ? c : b;
    // ---- wheel openings and the rows of the side
    const wheels = [['front',stance.front],['rear',stance.rear]].map(([end,w]) => {
      const [a,b,c] = ARCH[id][end];
      const arc = range(many(45,25,13),(i,n) => { const t = Math.PI*i/(n-1); return [w.z-(t < Math.PI/2 ? a : b)*Math.cos(t),w.y+c*Math.sin(t)]; });
      return { w, a:w.z-a, b:w.z+b, arc, round:(z,y) => Math.hypot((z-w.z)/(z < w.z ? a : b),(y-w.y)/c) };
    });
    const free = z => !wheels.some(a => z >= a.a-.012 && z <= a.b+.012);
    const wish = new Set(data.map(r => r[0]));
    const steps = many(84,46,22);
    for (let i = 1; i < steps; i++) wish.add(lerp(nose,tail,i/steps));
    const mark = supra ? [-.985,-.95,-.92,-.885,-.86,-.84,-.82,.6,.64,.67,.695,.72,.74,.757,.769,.777,.783,.787,.79,.83]
      : [-.838,-.832,-.762,-.757,-.73,-.69,.406,.435,.468,.48,.492,.52,.6,.65,.69,.712,.727,.74,.752,.762,.769,.7735,.7765,.8];
    for (const z of far ? (supra ? [-.86,.6,.7,.74,.787] : [-.835,.5,.6,.69,.775]) : mark) wish.add(z);
    // Skin right before and right behind the side window, so that its ends close without a hole.
    const must = new Set([G.z0,G.z1,G.from-4e-4,G.from,G.to,G.to+4e-4]);
    for (const z of must) wish.add(z);
    const { header, hatch, q0, q1, corners } = G, bend = many(7,5,3);
    const ringQ = (line,r,sign) => range(bend,(i,n) => line+sign*r*(1-Math.cos(i/(n-1)*Math.PI/2)));
    for (const q of [...ringQ(header,corners.screen[0],-1),...ringQ(hatch,corners.hatch[0],1),...ringQ(q1,corners.foot[0],-1)]) { const z = G.top(q,1)[2]; wish.add(z); must.add(z); }
    // The round end of the side window needs close rows.
    for (let i = 1; i < many(7,4,2); i++) { wish.add(G.to-(supra?.06:.12)*(1-Math.cos(i/many(7,4,2)*Math.PI/2))); wish.add(G.from+.1*(1-Math.cos(i/many(7,4,2)*Math.PI/2))); }
    if (!supra) for (const q of [-.2,-.183,-.167,-.143,-.138,-.131,-.122,-.11,-.09,-.065,-.035]) wish.add(G.top(q,1)[2]);
    let zs = [...wish].filter(free).map(z => [z,0]);
    for (const a of wheels) zs.push([a.a-.007,0],...a.arc,[a.b+.007,0]);
    // Rows of the glass and roof may lie above a wheel; there the row takes the height of the arch.
    for (const z of wish) for (const a of wheels) if (z > a.a+.004 && z < a.b-.004) {
      if (a.arc.some(p => Math.abs(p[0]-z) < .003)) continue;
      const i = a.arc.findIndex(p => p[0] > z), p = a.arc[i-1], q = a.arc[i];
      zs.push([z,lerp(p[1],q[1],(z-p[0])/(q[0]-p[0]))]);
    }
    zs.sort((a,b) => a[0]-b[0]);
    // Two rows less than a millimetre apart make slivers. The rows of an outline have to stay.
    const keep = r => must.has(r[0]) || wheels.some(a => a.arc.includes(r));
    zs = zs.reduce((list,r) => {
      const last = list.at(-1);
      if (last && r[0]-last[0] < 1e-3 && !(keep(r) && keep(last))) { if (keep(r)) list[list.length-1] = r; }
      else list.push(r);
      return list;
    },[]);

    const drop = many([],[3,5,7,11,12,14,16,21,23,25],[0,2,3,4,5,7,11,12,13,15,16,17,21,22,23,24,25]);
    const thin = drop.length ? new Set(range(COLUMNS,i => i).filter(i => !drop.includes(i))) : null;
    const arcs = far ? [0,2,4,6] : near ? [0,1,2,3,4,5,6] : [0,1,2,4,6];
    const edges = [];
    const flanks = zs.map(([z,y0]) => {
      const p = profile(z,thin);
      // Everything under the wheel arch is folded into one point on its edge.
      let foot = null;
      if (y0) { const i = Math.max(1,p.findIndex((q,j) => j > 1 && q[0] >= y0)), a = p[i-1], b = p[i]; foot = [y0,lerp(a[1],b[1],clamp((y0-a[0])/(b[0]-a[0] || 1),0,1))]; }
      const flare = (y,x) => x+.008*wheels.reduce((v,a) => Math.max(v,smooth(1.24,1,a.round(z,Math.max(y,a.w.y)))**2),0)*(y > .3 ? 1 : 0);
      const pts = p.map(([y,x]) => { const [Y,X] = foot && y <= y0 ? foot : [y,x]; return [flare(Y,X),Y,z]; });
      const top = shoulder(z).filter((_,i) => arcs.includes(i)).slice(1);
      edges.push(pts[0]);
      return [...pts,...top];
    });
    const skin = new Shape(), dark = new Shape();
    const grid = (target, rows, pick) => { for (let i = 0; i < rows.length-1; i++) for (let j = 0; j < rows[i].length-1; j++) { const t = pick ? pick(i,j,rows) : target; if (t) t.quad(rows[i][j],rows[i][j+1],rows[i+1][j+1],rows[i+1][j]); } };
    const ledgeAt = [...(thin || range(COLUMNS,i => i))].map(i => i-10); // column number inside the scoop
    const sided = new Shape();
    grid(sided,flanks,(i,j,r) => {
      const c = ledgeAt[j], c2 = ledgeAt[j+1], z = (r[i][j][2]+r[i+1][j][2])/2;
      if (c === undefined || c2 === undefined) return sided;
      const inside = supra ? z > .738 && c >= (far ? 0 : 2) && c2 <= (far ? 8 : 6) : z > .69 && c >= (far ? 0 : 2) && c2 <= (far ? 8 : 7);
      return inside && z < .79 ? dark : sided;
    });
    // Turn a strip of the side so that most of it looks away from the car.
    const right = s => { let v = 0; for (const [a,b,c] of s.t) v += cross(sub(b,a),sub(c,a))[0]; return v < 0 ? s.flip() : s; };
    right(sided); right(dark);
    skin.add(dress(sided,sideUV));

    // ---- roof, pillars and the frame of the rear window, all on the same rows
    const cabinRows = zs.map(r => r[0]).filter(z => z >= G.z0-1e-9);
    const kA = many(4,3,2), kB = many(7,5,3);
    const under = cabinRows.map(z => range(kA,(j,n) => G.side(z,lerp(0,G.low(z),j/(n-1)))));
    const over = cabinRows.map(z => range(kB,(j,n) => G.side(z,lerp(1,2,j/(n-1)))));
    const high = new Shape();
    for (const rows of [under,over]) { const s = new Shape(); grid(s,rows); high.add(s.facing([1,.6,0])); }
    skin.add(dress(high,p => sideUV([p[0],Math.min(p[1],1.17),p[2]])));
    const roofUV = supra ? () => [.5,.5] : p => decal('roof',.5+p[0]/.847,(p[2]-.147)/.526);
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
    skin.add(dress(plain,() => [.5,.5]),dress(roof,roofUV));
    // Boot skin from the glass to the bumper.
    const bootZ = cabinRows.filter(z => z >= G.z1-1e-9);
    const lid = new Shape(); grid(lid,bootZ.map(z => across.map(t => G.boot((z-G.z1)/(tail-G.z1),t)))); skin.add(dress(lid.facing([0,1,0]),() => [.5,.5]));

    // ---- rounded edge of the wheel openings, one piece with the side so that the light flows round it
    const wells = [];
    for (const a of wheels) {
      const run = edges.filter(p => p[2] >= a.a-.0071 && p[2] <= a.b+.0071);
      const lip = run.map(([x,y,z]) => {
        const v = unit([0,Math.min(0,a.w.y-y)-1e-6,a.w.z-z]);
        return [[0,0],[.0025,.0035],[.008,.0065],[.03,.0075]].map(([i,r]) => [x-i,y+v[1]*r,z+v[2]*r]);
      });
      const s = new Shape(); grid(s,lip); skin.add(dress(s.facing(p => [0,a.w.y-p[1],a.w.z-p[2]]),sideUV));
      const wall = a.w.z < 0 ? .445 : .47;
      wells.push(sheet(lip.map(r => [r.at(-1),[wall,r.at(-1)[1],r.at(-1)[2]]]),{out:p => [0,a.w.y-p[1],a.w.z-p[2]]}));
      wells.push(sheet(a.arc.map(([z,y]) => [[wall,y,z],[wall,.1,z]]),{out:[1,0,0]}));
    }
    add('QUARTERS',pair(skin),'paint',sideUV);
    add('WHEEL_HOUSES',pair(new Shape().add(wells)),'underbody');
    add('SIDE_DUCT',pair(dark),supra ? 'dark' : 'grille',supra ? null : picture('mesh',p => [(p[2]-.69)/.09,(.48-p[1])/.16]));
    if (pocket.t.length) add('SCOOP_MOUTH',pair(pocket),'dark');

    bonnet(detail);
    seams(detail);
    under_(detail,wheels);
  }
  const dress = (s,uv) => { for (const t of s.t) for (let i = 0; i < 3; i++) t[3+i] = uv(t[i]); return s; };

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
    add('COWL',[s,...pair(cap)],'black');
  }

  function seams(detail) {
    const near = detail === 'near', d = DOORS[id], fine = rows => curve(rows,near ? 5 : 2), out = [];
    // Floor of the gap beside the bonnet.
    const gap = range(near ? 40 : 14,(i,n) => { const z = lerp(nose,rearEdge(1),i/(n-1)), b = G.belt(z); return [[b[0]+.0012,b[1]-.0012,z],[b[0]-.0006,b[1]-.0045,z],[b[0]-.0034,b[1]-.0045,z]]; });
    out.push(sheet(gap,{out:[0,1,0]}));
    out.push(onSide(fine(d.front)),onSide(fine(d.rear)));
    // Bottom of the door, along the ledge of the skirt.
    const [a,b] = [d.front.at(-1)[0],d.rear.at(-1)[0]];
    out.push(onSide(range(near ? 40 : 12,(i,n) => { const z = lerp(a,b,i/(n-1)); return [z,lines.ledge(z)+(supra ? .003 : .0035)]; })));
    const list = supra ? {
      side: [[[.722,.553],[.8,.552],[.9,.55],[.965,.549]]],
      top: [ // seams of the roof panel, and the hatch down to the tail lamp
        [[.026,.63],[.026,.57],[.025,.5],[.02,.4],[.012,.25],[.008,.1],[.008,0]],
        [[.612,.61],[.61,.57],[.605,.5],[.6,.35],[.595,.15],[.595,0]],
        [[.742,0],[.744,.15],[.752,.3],[.775,.4],[.82,.475],[.9,.55],[1,.605],[1.1,.638],[1.2,.66],[1.32,.678],[1.45,.69],[1.6,.692],[1.75,.688],[1.86,.678],[1.93,.665],[1.985,.64]]
      ]
    } : {
      side: [[[-.912,.514],[-.84,.516],[-.762,.518]],[[.52,.542],[.65,.544],[.8,.546],[.905,.547]]],
      top: [
        [[.655,0],[.655,.2],[.652,.35],[.65,.45],[.655,.52],[.668,.56],[.69,.6]],
        [[1.6,.545],[1.7,.54],[1.8,.53],[1.92,.52],[2.045,.512]]
      ]
    };
    for (const l of list.side) out.push(onSide(fine(l)));
    for (const l of list.top) out.push(onSkin(fine(l)));
    add('SHUTLINES',pair(new Shape().add(out)),'black');
    // Fuel flap, on the right side only.
    const c = supra ? [1.63,.737,.158,.136,.034] : [1.52,.72,.15,.15,.03];
    const flap = S.roundRect(c[2],c[3],c[4],near ? 6 : 3).map(([u,v]) => [c[0]+u,c[1]+v]);
    flap.push(flap[0],flap[1]);
    const cap = onSide(flap);
    add('FUEL_DOOR',cap.map(S.mirror),'black');
  }

  function under_(detail, wheels) {
    const near = detail === 'near', out = [];
    add('UNDERPAN',sheet([-.51,.51].map(x => [-2.10,-.93,.93,2.10].map(z => [x,.092,z])),{out:[0,-1,0]}),'underbody');
    for (const [a,b] of [[nose,wheels[0].a-.007],[wheels[1].b+.007,tail]]) out.push(sheet(range(14,(i,n) => { const z = lerp(a,b,i/(n-1)); return [[.49,.094,z],[flank(z,base)+.0005,base+.0005,z]]; }),{out:[0,-1,0]}));
    // Floor between the skirts.
    const [a,b] = [wheels[0].b+.007,wheels[1].a-.007];
    out.push(sheet(range(near ? 30 : 12,(i,n) => { const z = lerp(a,b,i/(n-1)), p = profile(z)[0]; return [[.49,.094,z],[p[1],p[0],z]]; }),{out:[0,-1,0]}));
    add('CLOSEOUTS',pair(new Shape().add(out)),'black');
    if (!supra) add('NEON_TUBES',[-1,1].map(s => line([[s*.68,.108,-.84],[s*.68,.108,.82]],.011)),'ledGreen',null,{lamp:'glow'});
  }

  return shell;
};
