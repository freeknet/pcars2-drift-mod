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
// Lines along the car as [z, y]. The skirt ends at `skirt` (its lowest edge) and stands proud up to
// `ledge`. The skin between `ledge` and `brow` belongs to the door. Behind the door both lines go over
// into the lip of the scoop, see SCOOP.
const LINES = {
  supra: {
    skirt: [[-1,.126],[-.888,.128],[-.77,.146],[-.62,.166],[-.49,.18],[-.38,.188],[-.13,.197],[.11,.2],[.36,.2],[.5,.196],[.62,.188],[.74,.176],[.84,.165],[.926,.155],[1,.152]],
    ledge: [[-1.02,.6],[-.99,.576],[-.92,.462],[-.885,.366],[-.86,.32],[-.82,.302],[-.7,.299],[-.45,.301],[.1,.311],[.34,.319],[.5,.33],[.6,.336],[.7,.339],[1,.34]],
    brow: [[-1.02,.62],[-.9,.52],[-.8,.49],[.5,.49],[.6,.497],[1,.497]]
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
  supra: { z0:.6, z1:.845, round:.017, lip: [[.6,.336],[.65,.3385],[.697,.3405],[.723,.3435],[.742,.351],[.7605,.368],[.7725,.392],[.7785,.421],[.779,.45],[.774,.4735],[.763,.4905],[.746,.5005],[.72,.505],[.67,.504],[.6,.497]] },
  eclipse: { z0:.52, z1:.81, round:.0055, lip: [[.52,.291],[.578,.297],[.661,.3085],[.708,.3215],[.738,.343],[.756,.373],[.7655,.41],[.7705,.45],[.7705,.4635],[.7655,.473],[.752,.4765],[.72,.4775],[.66,.478],[.52,.478]],
    mesh: [[.3195,.703],[.335,.704],[.36,.7055],[.391,.705],[.43,.697],[.462,.6855]] } // front edge of the metal mesh as [y, z]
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
  const { z0, z1 } = SCOOP[id];
  const middle = supra ? [0,.06,.14,.23,.32,.41,.5,.59,.68,.77,.86,.94,1] : [0,.04,.1,.2,.3,.4,.5,.6,.7,.8,.9,.96,1];
  const upper = [.06,.3,.47,.63,.78,.9,1];
  const FIRST = 7, LAST = 25; // columns that frame the scoop
  // Skin behind the door. The Supra has a broad lobe round its scoop, the Eclipse a flat panel with a ridge over the duct.
  const ridge = (z, y) => .014*smooth(.484,.53,z)*smooth(.99,.8,z)*smooth(.562,.498,y)*smooth(.4,.476,y);
  function outer(z, y) {
    const x = flank(z,y);
    if (supra) {
      const late = smooth(.4,.49,y), wide = smooth(lerp(z0,.695,late),lerp(.735,.775,late),z), M = lines.ledge(z), crease = Math.max(.238,lines.skirt(z)+.05), xc = sill(z);
      const lobe = wide*((xc-flank(z,.238))*Math.max(0,1-Math.max(0,y-.238)/.312)**1.6+.016*smooth(.57,.44,y));
      if (y >= M) return x+lobe;
      const t = clamp((y-crease)/(M-crease),0,1), flat = lerp(xc,flank(z,M)+.009,t)+.003*Math.sin(t*Math.PI);
      return lerp(flat,x+lobe,wide);
    }
    const M = lines.ledge(z), proud = lerp(.013,.005,smooth(.5,.7,z)), top = q => flank(z,q)+lerp(proud,0,smooth(.38,.5,q))+.02*smooth(.5,.75,z)*smooth(.6,.47,q)+ridge(z,q);
    const neck = Math.max(.212,lines.skirt(z)+.056);
    return y >= M ? top(y) : lerp(sill(z),top(M),clamp((y-neck)/(M-neck),0,1));
  }
  function profile(z, thin) {
    const h = at(z)[2], in1 = z > -1.03 && z < 1.03, k = supra ? .0032 : .0035, behind = in1 && z >= z0;
    const M = lines.ledge(z), B = lines.brow(z), g = Math.min(k,(B-M)*.3);
    const out = [], put = (y,x) => out.push([y,x]), x = y => flank(z,y);
    let proud, high = 0, door = 0;
    if (supra) {
      proud = .009;
      if (in1) {
        const low = lines.skirt(z), crease = Math.max(.238,low+.05), wing = smooth(-.62,-.9,z)+smooth(.66,.92,z);
        const xc = sill(z), xb = xc-.012+.012*wing;
        put(low+.02,xb-.06); put(low,xb-.008); put(low+.008,xb); put(lerp(low,crease,.6),lerp(xb,xc,.72)); put(crease-.004,xc-.0006); put(crease+.004,xc-.0006);
        const flat = y => { const t = clamp((y-crease)/(M-crease),0,1); return lerp(xc,x(M)+proud,t)+.003*Math.sin(t*Math.PI); }, skin = z > z0 ? y => outer(z,y) : flat;
        for (const t of [.35,.7]) { const y = lerp(crease,M-.007,t); put(y,skin(y)); }
        if (z <= z0) { put(M-.006,flat(M-.006)-.0004); put(M-.0015,flat(M-.0015)-.003); }
      }
    } else {
      const kit = z > -.7 ? smooth(.484,.52,z) : smooth(-.757,-.762,z), frame = smooth(-.832,-.838,z);
      proud = lerp(.013,.005,smooth(.5,.7,z)); high = z > 0 ? 0 : .004*kit; door = z > -.7 ? .007*(1-smooth(.43,.468,z)) : lerp(.007,-.006,kit)+.014*frame;
      if (in1) {
        const low = lines.skirt(z), neck = Math.max(.212,low+.056), xn = sill(z);
        put(low+.02,xn-.06); put(low,xn); put(low+.006,xn+.0085); put(lerp(low,neck,.36),xn+.0125); put(lerp(low,neck,.76),xn+.0115); put(neck-.005,xn+.0035);
        put(neck,xn); put(lerp(neck,M,.55),behind ? outer(z,lerp(neck,M,.55)) : lerp(xn,x(M)+proud,.55));
        if (z <= z0) { const top = y => behind ? outer(z,y) : x(y)+proud; put(M-.006,top(M-.006)-.0004); put(M-.0015,top(M-.0015)-.003); }
      }
    }
    if (!in1) {
      for (const t of [0,0,.06,.12,.2,.3,.42,.55,.7,.85]) { const y = lerp(base,M,t); put(y,x(y)); }
      proud = high = door = 0;
    }
    // Behind the scoop the rows run on evenly over the smooth skin.
    const still = Math.max(B+k,Math.min(.5,h-.02)), highest = upper.map(t => lerp(still,h,t));
    const raised = y => behind ? outer(z,y) : x(y)+high*smooth(.67,.53,y)+(supra ? 0 : ridge(z,y));
    if (behind && z > z0) { const y0 = out.at(-1)[0]; for (let i = 1; i < LAST-FIRST; i++) { const y = lerp(y0,highest[1],i/(LAST-FIRST)); put(y,outer(z,y)); } }
    else {
      for (const v of middle) { const y = lerp(M+g,B-g,v); put(y,x(y)+door); }
      put(B+k,raised(B+k)); put(highest[0],raised(highest[0]));
    }
    for (const y of highest.slice(1)) put(y,raised(y));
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
  function groove(points, normals, w = .0044) {
    const n = points.length;
    return loft(points.map((p,i) => {
      const N = normals[i], along = sub(points[Math.min(n-1,i+1)],points[Math.max(0,i-1)]), c = unit(cross(N,along));
      return [[-.5,-.0012],[0,.0024],[.5,-.0012]].map(([s,h]) => plus(p,plus(mul(c,s*w),mul(N,h))));
    }),{closed:false}).facing(p => normals[Math.floor(n/2)]);
  }
  const outward = (f, u, v, d = 2e-3) => { const n = unit(cross(sub(f(u+d,v),f(u-d,v)),sub(f(u,v+d),f(u,v-d)))); return n[0] < 0 ? mul(n,-1) : n; };
  // Lays a line on the finished side, so it also follows the scoop.
  const onSide = (rows, body) => {
    const hits = rows.map(([z,y]) => body.hit([1.4,y,z],[-1,0,0],{far:.9})), p = rows.map(([z,y],i) => hits[i] ? hits[i].p : sideAt(z,y)), n = rows.map(([z,y],i) => hits[i] ? hits[i].n : outward(sideAt,z,y));
    return groove(p,n.map((v,i) => unit(plus(v,mul(plus(n[Math.max(0,i-1)],n[Math.min(n.length-1,i+1)]),.5)))));
  };
  const onSkin = rows => { const s = rows.map(([z,x]) => G.skin(z,x)); return groove(s.map(a => a.p),s.map(a => a.n)); };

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
    // How far the pocket is open: a hole for the air at the Supra, a flat mesh at the Eclipse.
    const open = supra ? lip.map(([z,y]) => smooth(.735,.765,z)*Math.sqrt(Math.max(0,1-((y-.436)/.054)**2))) : lip.map(() => 0);
    const dive = (z,y) => supra ? -.037*smooth(.062,.003,toLip(z,y))**1.2*smooth(.69,.75,z)*Math.max(0,1-((y-.432)/.072)**2) : -.004*smooth(.54,.66,z)*smooth(.03,.004,toLip(z,y));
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
      const n = away[i], u = .012*open[i], gap = .034*open[i];
      if (supra) return { wall:[deep[i]+gap,p[1]+n[1]*u,p[0]+n[0]*u], foot:[deep[i],p[1]+n[1]*u,p[0]+n[0]*u] };
      const y = Math.min(p[1],high), z = meshZ(y), wide = p[1] > low && p[0] > z+.001;
      const down = [deep[i]+.0004,p[1]-n[1]*.001,p[0]-n[0]*.001];
      return wide ? { wall:[Math.max(deep[i]+.0004,lerp(deep[i],tops[i]-.007,smooth(0,.03,p[0]-z))),p[1]-n[1]*.0012,p[0]-n[0]*.0012], foot:[flank(z,y)-.004,y,z] } : { wall:down, foot:down };
    });
    const lines3 = [];
    const bends = inner > 3 ? [0,22,45,68,90] : inner > 1 ? [0,45,90] : [0,90];
    const outsideW = inner > 3 ? [.62,.3,.1] : inner > 1 ? [.4] : [];
    outsideW.forEach((w,i) => lines3.push(outside(w,at0(i === outsideW.length-1 ? 1 : 0),at1(i ? 1 : 0))));
    bends.forEach((d,i) => lines3.push(roll(d,at0(i ? 2 : 1),at1(2))));
    if (supra && inner > 1) lines3.push(lineOf((p,n,i) => { const r = radius[i], k = open[i]; return [lerp(Math.max(deep[i],tops[i]-r),tops[i]-1.6*r,k),p[1]+n[1]*.2*r*k,p[0]+n[0]*.2*r*k]; },at0(2),at1(2)));
    lines3.push(ends(pocket.map(p => p.wall),at0(2),at1(2)));
    const foot = ends(pocket.map(p => p.foot),at0(3),at1(3));
    // The door skin in front of the hole. Its lines go over into the front row.
    const sill0 = front[first+3], brow0 = front[last-3];
    const height = lip.map(p => p[1]), goal = lip.map((p,i) => { const k = clamp((height[i]-height[0])/(height.at(-1)-height[0]),0,1); return lerp(sill0[1],brow0[1],.5*k+.5*i/(count-1)); });
    const insideW = inner > 3 ? [.03,.075,.14,.23,.35,.5,.7] : inner > 1 ? [.09,.24,.5] : [.4];
    const inside = insideW.map(w => ends(pocket.map((p,i) => { const z = lerp(p.foot[2],front[0][2],w), y = lerp(p.foot[1],goal[i],w); return [floor(z,y),y,z]; }),at0(3),at1(3)));
    const strip = (A,B) => { const s = new Shape(); for (let i = 0; i < A.length-1; i++) s.quad(A[i],A[i+1],B[i+1],B[i]); return s; };
    const paint = new Shape(), hole = new Shape();
    paint.add(zip(frame,along,lines3[0],rim.map(r => r.t)));
    for (let i = 1; i < lines3.length; i++) paint.add(strip(lines3[i-1],lines3[i]));
    // The first and the last piece belong to the step of the skin in the front row.
    const last3 = lines3.at(-1); paint.add(strip(last3.slice(0,2),foot.slice(0,2)),strip(last3.slice(-2),foot.slice(-2)));
    hole.add(strip(last3.slice(1,-1),foot.slice(1,-1)));
    [foot,...inside].forEach((l,i,all) => { if (i) paint.add(strip(all[i-1],l)); });
    const edge = front.slice(first+3,last-2), span = v => (v-edge[0][1])/(edge.at(-1)[1]-edge[0][1]);
    paint.add(zip(inside.at(-1),goal.map(span),edge,edge.map(p => span(p[1]))));
    // Crossed wires of the mesh, lying a little in front of the dark sheet.
    const wires = new Shape();
    if (!supra && inner > 1) {
      const sheetOf = new S.Skin([{ positions:hole.t.flatMap(t => [...t[0],...t[1],...t[2]]), indices:range(hole.t.length*3,i => i) }]);
      const on = (z,y) => { const h = sheetOf.hit([1.4,y,z],[-1,0,0],{far:.9}); return h && [h.p[0]+.0016,y,z]; };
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
      return { w, a:w.z-a, b:w.z+b, arc, round:(z,y) => Math.hypot((z-w.z)/(z < w.z ? a : b),(y-w.y)/c) };
    });
    const free = z => !wheels.some(a => z >= a.a-.012 && z <= a.b+.012);
    const wish = new Set(data.map(r => r[0]));
    const steps = many(84,46,22);
    for (let i = 1; i < steps; i++) wish.add(lerp(nose,tail,i/steps));
    const mark = supra ? [-.985,-.95,-.92,-.885,-.86,-.84,-.82] : [-.838,-.832,-.762,-.757,-.73,-.69,.406,.43,.442,.455,.468,.492];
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

    const drop = many([],[3,5,6,11,13,15,17,19,21,24,27,29],[0,2,3,4,5,6,11,12,13,15,16,17,19,20,21,24,26,27,29]);
    const thin = drop.length ? new Set(range(COLUMNS,i => i).filter(i => !drop.includes(i))) : null;
    const arcs = far ? [0,2,4,6] : near ? [0,1,2,3,4,5,6] : [0,1,2,4,6];
    const edges = [];
    const flanks = zs.map(([z,y0]) => {
      const p = profile(z,thin);
      const along = y => { const k = p.findIndex((q,j) => j > 1 && q[0] >= y), i = k < 0 ? p.length-1 : Math.max(1,k), a = p[i-1], b = p[i]; return lerp(a[1],b[1],clamp((y-a[0])/(b[0]-a[0] || 1),0,1)); };
      const flare = (y,x) => x+.008*wheels.reduce((v,a) => Math.max(v,smooth(1.24,1,a.round(z,Math.max(y,a.w.y)))**2),0)*(y > .3 ? 1 : 0);
      // The wheel arch pushes the points up in front of it, softly, so the light runs evenly round its edge.
      const h = p.at(-1)[0], room = h-y0, s = Math.min(.024,room*.3), soft = u => s*Math.log(1+Math.exp(u/s));
      const pts = p.map(([y,x]) => {
        if (!y0) return [flare(y,x),y,z];
        const up = soft(y-y0)*room/soft(room), Y = up < .0012 ? y0 : y0+up;
        return [flare(Y,along(Y)),Y,z];
      });
      const top = shoulder(z).filter((_,i) => arcs.includes(i)).slice(1);
      edges.push(pts[0]);
      return [...pts,...top];
    });
    const skin = new Shape();
    const grid = (target, rows, pick) => { for (let i = 0; i < rows.length-1; i++) for (let j = 0; j < rows[i].length-1; j++) { const t = pick ? pick(i,j,rows) : target; if (t) t.quad(rows[i][j],rows[i][j+1],rows[i+1][j+1],rows[i+1][j]); } };
    const sided = new Shape(), columns = thin ? [...thin] : range(COLUMNS,i => i), [first,last] = [FIRST,LAST].map(c => columns.indexOf(c));
    const isIn = zs.map(r => r[0] >= z0-1e-9 && r[0] < z1-1e-9);
    grid(sided,flanks,(i,j) => isIn[i] && j >= first && j < last ? null : sided);
    const scoopRows = flanks.filter(r => r[0][2] >= z0-1e-9 && r[0][2] <= z1+1e-9);
    const { paint:lobe, hole:dark, wires } = scoopPatch(scoopRows,first,last,many(46,24,13),many(4,2,1));
    // Turn a strip of the side so that most of it looks away from the car.
    const right = s => { let v = 0; for (const [a,b,c] of s.t) v += cross(sub(b,a),sub(c,a))[0]; return v < 0 ? s.flip() : s; };
    const turned = lobe.t.length; lobe.add(dark); right(lobe); dark.t = lobe.t.splice(turned);
    right(sided); sided.add(lobe);
    const body = new S.Skin([sided].map(q => ({ positions:q.t.flatMap(t => [...t[0],...t[1],...t[2]]), indices:range(q.t.length*3,i => i) })));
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
    add('SIDE_DUCT',pair(dark),far && !supra ? 'iron' : 'dark');
    if (wires.t.length) add('SIDE_MESH',pair(wires),'alloy');
    if (pocket.t.length) add('SCOOP_MOUTH',pair(pocket),'dark');

    bonnet(detail);
    seams(detail,body);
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

  function seams(detail, body) {
    const near = detail === 'near', d = DOORS[id], fine = rows => curve(rows,near ? 5 : 2), out = [];
    // Floor of the gap beside the bonnet.
    const gap = range(near ? 40 : 14,(i,n) => { const z = lerp(nose,rearEdge(1),i/(n-1)), b = G.belt(z); return [[b[0]+.0012,b[1]-.0012,z],[b[0]-.0006,b[1]-.0045,z],[b[0]-.0034,b[1]-.0045,z]]; });
    out.push(sheet(gap,{out:[0,1,0]}));
    out.push(onSide(fine(d.front),body),onSide(fine(d.rear),body));
    // Bottom of the door, along the ledge of the skirt.
    const [a,b] = [d.front.at(-1)[0],d.rear.at(-1)[0]];
    out.push(onSide(range(near ? 40 : 12,(i,n) => { const z = lerp(a,b,i/(n-1)); return [z,lines.ledge(z)+(supra ? .003 : .0035)]; }),body));
    const list = supra ? {
      side: [[[.708,.559],[.8,.561],[.9,.563],[.981,.564]]],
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
    for (const l of list.side) out.push(onSide(fine(l),body));
    for (const l of list.top) out.push(onSkin(fine(l)));
    add('SHUTLINES',pair(new Shape().add(out)),'black');
    // Fuel flap, on the right side only.
    const c = supra ? [1.63,.737,.158,.136,.034] : [1.52,.72,.15,.15,.03];
    const flap = S.roundRect(c[2],c[3],c[4],near ? 6 : 3).map(([u,v]) => [c[0]+u,c[1]+v]);
    flap.push(flap[0],flap[1]);
    const cap = onSide(flap,body);
    add('FUEL_DOOR',cap.map(S.mirror),'black');
  }

  function under_(detail, wheels) {
    const near = detail === 'near', out = [];
    add('UNDERPAN',sheet([-.51,.51].map(x => [-2.10,-.93,.93,2.10].map(z => [x,.128,z])),{out:[0,-1,0]}),'underbody');
    for (const [a,b] of [[nose,wheels[0].a-.007],[wheels[1].b+.007,tail]]) out.push(sheet(range(14,(i,n) => { const z = lerp(a,b,i/(n-1)); return [[.49,.13,z],[flank(z,base)+.0005,base+.0005,z]]; }),{out:[0,-1,0]}));
    // Floor between the skirts.
    const [a,b] = [wheels[0].b+.007,wheels[1].a-.007];
    out.push(sheet(range(near ? 30 : 12,(i,n) => { const z = lerp(a,b,i/(n-1)), p = profile(z)[0]; return [[.49,.13,z],[p[1],p[0],z]]; }),{out:[0,-1,0]}));
    add('CLOSEOUTS',pair(new Shape().add(out)),'black');
    if (!supra) add('NEON_TUBES',[-1,1].map(s => line([[s*.66,.13,-.84],[s*.66,.13,.82]],.01)),'ledGreen',null,{lamp:'glow'});
  }

  return shell;
};
