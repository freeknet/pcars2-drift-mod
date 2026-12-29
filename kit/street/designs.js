// The two paint designs, our own: "Tidebreaker" for the Supra and "Static" for the Eclipse.
// Side artwork is drawn in metres on the car: z to the tail, y up from the ground.
'use strict';
const TIDE = { base:[6,62,78], deep:[4,30,42], copper:[178,92,44], bone:[224,211,184], foam:[92,158,160] };
const STATIC = { base:[40,13,46], deep:[18,6,24], mint:[122,232,186], pink:[240,176,202], haze:[86,36,92] };
const mix = (a,b,t) => a+(b-a)*t;
const tone = (c,k) => c.map(v => v*k);
const blend = (a,b,t) => a.map((v,i) => mix(v,b[i],t));
// The same row of numbers on every build, so both sides and all pictures agree.
const dice = seed => () => { seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; };

// Where the panels meet, as [z, y] on the side and [z, x] on the roof: the same points as in shell.js.
// paint.js makes the paint a little darker there.
const GAPS = {
  supra:{
    side:[[[-.483,.878],[-.497,.8755],[-.52,.86],[-.568,.811],[-.605,.749],[-.621,.675],[-.626,.577],[-.615,.478],[-.59,.39],[-.553,.33],[-.535,.318],[-.50,.313],
      [.10,.322],[.50,.342],[.585,.353],[.612,.372],[.64,.41],[.665,.46],[.69,.52],[.712,.58],[.723,.667],[.717,.766],[.685,.851],[.652,.89],[.642,.91]]],
    top:[[[.026,.63],[.026,.57],[.025,.5],[.02,.4],[.012,.25],[.008,.1],[.008,0]],[[.612,.61],[.61,.57],[.605,.5],[.6,.35],[.595,.15],[.595,0]]],
    bonnet:[[-2.06,.6],[-1.97,.65],[-1.78,.695],[-1.56,.722],[-1.28,.738],[-1.06,.742],[-.88,.735],[-.69,.718]], fuel:{ z:1.70,y:.742,r:.0585 }
  },
  eclipse:{
    side:[[[-.7,.828],[-.722,.79],[-.748,.73],[-.759,.67],[-.759,.568],[-.757,.477],[-.75,.393],[-.738,.32],[-.722,.283],[-.705,.270],[-.67,.265],
      [.10,.272],[.36,.278],[.41,.285],[.432,.303],[.455,.335],[.477,.40],[.498,.49],[.519,.595],[.532,.677],[.537,.77],[.534,.83],[.527,.888]]],
    top:[[[.640,0],[.640,.2],[.638,.35],[.638,.45],[.645,.52]]],
    fuel:{ z:1.61,y:.738,w:.142,h:.116 }
  }
};
// The openings of the wheels: middle, then the way to the edge ahead, behind and above. For words that run along an arch.
const ARCH = {
  supra:{ front:{ z:-1.275,y:.325,f:.398,b:.36,c:.361 }, rear:{ z:1.275,y:.325,f:.371,b:.354,c:.367 } },
  eclipse:{ front:{ z:-1.255,y:.315,f:.38,b:.38,c:.345 }, rear:{ z:1.255,y:.315,f:.39,b:.388,c:.366 } }
};
const SMALL = { w:.19,h:.17,round:.75,gap:.17,space:.42 }; // letters of the small prints: thin lines, wide apart

// A row of breaking waves: each one climbs slowly and falls steeply. They grow towards the tail.
// The band begins as a thin point and then gets thick enough to reach under the next one.
function edges({ from,to,foot,rise,count,high,thick }) {
  const top=[], low=[];
  for(let i=0;i<count;i++) for(const [u,h] of [[0,0],[.74,1],[.82,.42]]) {
    const t=(i+u)/count, z=mix(from,to,t), y=foot+rise*t;
    top.push([z,y+mix(...high,t)*h]);
    low.push([z,y-mix(...thick,t)*Math.min(1,.12+(i+u)/.9)]);
  }
  top.push([to,foot+rise+high[1]*.2]);
  return { top,low };
}
function wave(run) { const { top,low }=edges(run); return [...top,...low.reverse()]; }
// The steep side of every wave lies in the shade, so the bands look folded and not flat.
function folds(run) {
  const { top,low }=edges(run), out=[];
  for(let i=0;i<run.count;i++) {
    const k=3*i+1, a=low[k], b=low[k+2]||[run.to,low.at(-1)[1]];
    out.push([top[k],top[k+1],top[k+2],b,a]);
  }
  return out;
}
// A line that follows an edge at a distance: from `near` to `far` metres beside it. Sharp corners are cut off a little.
function beside(points,near,far) {
  const way=points.slice(1).map(([z,y],i)=>{ const [a,b]=points[i], l=Math.hypot(z-a,y-b); return [(z-a)/l,(y-b)/l]; });
  const side=d=>points.map(([z,y],i)=>{ const p=way[Math.max(0,i-1)], q=way[Math.min(way.length-1,i)], m=[-(p[1]+q[1]),p[0]+q[0]], l=Math.hypot(...m), t=Math.min(1.6,2/l)*d/l; return [z+m[0]*t,y+m[1]*t]; });
  return [...side(near),...side(far).reverse()];
}
const heightOf = top => z => { const i=Math.max(1,top.findIndex(p=>p[0]>=z)), [a,b]=[top[i-1],top[i]]; return mix(a[1],b[1],(z-a[0])/(b[0]-a[0])); };
// A splinter with a light and a dark face. `way` 1 or -1 turns it over.
function splinter(fill,z,y,a,way,c) {
  const p=[[z,y],[z+a*1.9,y+way*a*.8],[z+a*.7,y-way*a*.35]];
  fill(p,c); fill([p[2],p[1],[(p[0][0]+p[2][0])/2,(p[0][1]+p[2][1])/2]],tone(c,.68));
}
// Small prints that belong to one place: what goes in, where the jack stands, which panel it is.
function prints(supra,{ words,arc,fill,left },ink,accent) {
  const id=supra?'supra':'eclipse', small=(s,z,y,high,c=ink)=>words(s,[z,y,z+s.length*high*.86,y+high],c,SMALL);
  const rule=(z0,z1,y,c=accent)=>fill([[z0,y],[z1,y],[z1,y+.0028],[z0,y+.0028]],c);
  const panel=(n,z,y)=>{ small(`${supra?'TB':'ST'} ${n} ${left?'L':'R'}`,z,y,.0125); rule(z,z+.075,y-.0072); };
  // Air for the tyres, along the arches.
  arc(supra?'TYRE 2.2 BAR':'TYRE 2.1 BAR',ARCH[id].front,supra?.020:.024,.585,.0150,ink,SMALL);
  // Bands or bars cover the rear arches, so the print for the rear stands ahead of the wheel.
  if(supra) small('TYRE 1.9 BAR',.674,.404,.0120); else small('TYRE 1.8 BAR',.560,.325,.0125);
  if(supra) {
    small('JACK',-.682,.286,.0135); small('JACK',.679,.360,.0135);
    small('TOW',1.868,.329,.0135);
    if(left) { small('FUSE BOX',-.722,.750,.0125); small('CUT OFF',-.722,.729,.0125,accent); }
    else small('98 RON',1.668,.6615,.0125);
    panel('02',-.800,.345); panel('03',.470,.378); panel('05',.760,.842); panel('06',1.985,.374);
  } else {
    small('JACK',-.578,.2515,.0120); small('JACK',.642,.2615,.0125);
    if(!left) small('TOW',1.868,.264,.0125);
    if(left) { small('FUSE BOX',-.898,.7615,.0110,accent); } else { fill([[1.570,.6845],[1.652,.6845],[1.652,.7100],[1.570,.7100]],STATIC.base); small('98 RON',1.5815,.6910,.0115); }
    panel('02',-.852,.302); panel('03',.300,.318); panel('05',.600,.748);
  }
}
function tide({ fill,words,arc,left }) {
  fill([[-2.4,.05],[2.5,.05],[2.5,.40],[-.40,.40],[-.74,.3905],[-1.05,.335],[-1.6,.25],[-2.4,.25]],TIDE.deep);
  const bands=[[-1.10,.515,TIDE.foam,[.05,.27]],[-1.02,.475,TIDE.bone,[.045,.235]],[-.88,.435,TIDE.copper,[.04,.20]],[-.72,.39,TIDE.deep,[.025,.14]]];
  const rows=bands.map(([from,foot,c,high])=>[{ from,to:2.42,foot,rise:.12,count:5,high,thick:c===TIDE.deep?[.08,.34]:[.055,.15] },c]);
  // The swell begins low on the nose and breaks at the front wheel.
  const swell=[[-2.22,.385,TIDE.foam],[-2.16,.350,TIDE.bone],[-2.08,.315,TIDE.copper],[-2.00,.275,TIDE.deep]].map(([from,foot,c])=>[{ from,to:-1.50,foot,rise:.05,count:2,high:[.03,.11],thick:[.04,.09] },c]);
  for(const list of [rows,swell]) {
    for(const [run,c] of list) { fill(wave(run),c); if(c!==TIDE.deep) for(const p of folds(run)) fill(p,tone(c,.84)); }
    // A fine copper line rides on the upper edge, and a quiet one follows the lower edge into the deep.
    const top=edges(list[0][0]).top, low=edges(list[3][0]).top;
    fill(beside(top,.0105,.0150),TIDE.copper);
    fill(beside(low,-.0165,-.0130),blend(TIDE.deep,TIDE.foam,.42));
  }
  // Spray: small splinters thrown off the crests.
  const roll=dice(7), crestAt=heightOf(edges(rows[0][0]).top);
  for(let i=0;i<58;i++) {
    const t=i/58, z=mix(-.5,2.12,t)+.05*roll(), y=.65+.22*t+.12*roll(), a=(.009+.03*roll()**1.6*(.4+t));
    if(z<.02&&y>.69) continue; // the words on the door
    if(!left&&Math.hypot(z-1.72,y-.72)<.105) continue; // the fuel cap and its print
    if(z>.70&&z<.87&&y>.79) continue; // the number of the panel
    splinter(fill,z,Math.max(y,Math.max(...[0,.3,.6,.9,1.2,1.5,1.9].map(k=>crestAt(z+a*k)))+.024+.4*a),a,1,[TIDE.bone,TIDE.copper,TIDE.foam][i%3]);
  }
  words('TIDEBREAKER',[-.46,.338,.40,.390],TIDE.bone,{ slant:.2 });
  words('SEVEN SWINGS',[-.50,.735,-.16,.765],TIDE.bone,{ slant:.2 });
  // Under the words a line that climbs and breaks once, like the mark of the car.
  fill([[-.503,.7205],[-.262,.7205],[-.244,.7275],[-.238,.7205],[-.166,.7205],[-.1665,.7170],[-.2395,.7170],[-.2445,.7215],[-.2605,.7170],[-.5035,.7170]],TIDE.copper);
  prints(true,{ words,arc,fill,left },TIDE.bone,TIDE.copper);
}
// The same swell from above, only on the left half of the car: over the bonnet and on over the roof.
// Points are z and x in metres.
function crest(fill,roof) {
  const run=roof ? { from:-.40,to:.86,rise:-.05,count:4,high:[.07,.085],thick:[.05,.05] } : { from:-2.02,to:-.60,rise:-.05,count:3,high:[.015,.085],thick:[.03,.05] };
  const rows=[[.092,TIDE.foam],[.046,TIDE.bone],[0,TIDE.copper],[-.046,TIDE.base]].map(([step,c])=>[{ ...run,from:run.from+(roof?0:(.092-step)*1.6),foot:(roof?.335:.487)+step },c]);
  for(const [r,c] of rows) { fill(wave(r),c); if(c!==TIDE.base) for(const p of folds(r)) fill(p,tone(c,.84)); }
  fill(beside(edges(rows[0][0]).top,.0095,.0135),TIDE.copper);
  const roll=dice(roof?31:19), n=roof?13:19;
  for(let i=0;i<n;i++) {
    const t=i/n, z=mix(run.from+.3,run.to,t)+.05*roll(), x=(roof?.20:.36)+.06*roll(), a=.008+.016*roll();
    if(!roof&&z>-1.66&&z<-1.16) continue; // the extractor
    splinter(fill,z,x,a,-1,[TIDE.bone,TIDE.copper,TIDE.foam][i%3]);
  }
}

// One bar of a bad signal. Its end falls apart into small blocks, some bars are cut lengthwise, and thin
// echoes run along below. to: turns metres along and up into points of the picture.
function bar(fill,roll,to,z0,z1,y,high,c,ground) {
  const box=(a,b,k0,k1,q)=>fill([to(a,y+high*k0),to(b,y+high*k0),to(b,y+high*k1),to(a,y+high*k1)],q);
  const long=z1-z0, torn=roll(), kind=roll(), echo=roll(), shift=roll();
  let end=z1;
  if(long>.055&&torn<.62) { // the blocks get smaller towards the end
    end=z0+long*mix(.55,.78,shift);
    for(let a=end+.004,k=0;a<z1-.002;k++) { const w=Math.max(.0040,(z1-a)*.34*(.6+.8*roll())); box(a,Math.min(z1,a+w),k%2?.36:0,k%2?1:.62,c); a+=w+.0042; }
  }
  box(z0,end,0,1,c);
  if(long>.040&&kind<.30) box(z0+long*.10,end,.40,.54,ground); // one dark line
  else if(long>.040&&kind<.46) { box(z0,end,.30,.42,ground); box(z0,end,.64,.76,ground); }
  if(echo<.42) box(z0+long*.22*shift,z0+long*(.45+.5*shift),-.38,-.22,blend(ground,c,.55));
}
function signal({ fill,words,arc,left }) {
  fill([[-2.4,.05],[2.5,.05],[2.5,.2455],[1.90,.2455],[-2.4,.21]],STATIC.deep); // level at the tail, where the corner of the bumper takes it on
  // The grid of the screen behind the pulse: small crosses, hardly lighter than the paint.
  const grid=blend(STATIC.base,STATIC.haze,.75);
  for(let i=0;i<30;i++) for(let j=0;j<9;j++) {
    const z=-.70+i*.04, y=.38+j*.04;
    if(y>.64&&z>.05||y>.73) continue;
    fill([[z-.0045,y-.0013],[z+.0045,y-.0013],[z+.0045,y+.0013],[z-.0045,y+.0013]],grid); fill([[z-.0013,y-.0045],[z+.0013,y-.0045],[z+.0013,y+.0045],[z-.0013,y+.0045]],grid);
  }
  // Rows of broken bars. Calm at the front wheel, noise at the tail.
  const roll=dice(23), fine=dice(77), step=.034, to=(z,y)=>[z,y];
  for(let row=0;row<17;row++) {
    const y=.30+row*step, middle=1-Math.abs(row-8)/9.5, begin=.30+.075*Math.abs(row-7)+.12*roll(), end=1.80+.15*((row*.618)%1);
    for(let z=y>.465&&y<.575?Math.max(.525,begin):begin;z<end;) { // the noise opens like a wedge behind the pulse
      const t=(z-.2)/2.2, long=mix(.20,.045,t)*(.35+roll()), gap=mix(.22,.022,t)*(.3+roll())*(1.7-middle);
      const c=roll(), jump=roll()<.16*t?step*.5:0;
      const stop=end-z-long<.03?end:z+long; // no splinters at the end
      bar(fill,fine,to,z,stop,y+jump,step*.62,c<.5?STATIC.mint:c<.78?STATIC.pink:STATIC.haze,STATIC.base);
      z+=long+gap;
    }
  }
  // Dust of the signal: single points between the rows, more of them at the tail.
  for(let i=0;i<150;i++) {
    const t=Math.sqrt(fine()), z=mix(.45,1.96,t), row=Math.floor(fine()*17), y=.30+row*step+step*.72, w=.004+.012*fine()**2, c=fine();
    fill([[z,y],[z+w,y],[z+w,y+.0046],[z,y+.0046]],c<.45?STATIC.mint:c<.7?STATIC.pink:STATIC.haze);
  }
  // One clean pulse runs through the noise.
  const pulse=[[-.98,.54],[-.52,.54],[-.42,.61],[-.31,.41],[-.16,.72],[-.02,.45],[.07,.57],[.14,.54],[.48,.54]];
  for(const [wide,c] of [[.030,STATIC.deep],[.013,STATIC.mint]]) {
    // One closed outline: at every corner both sides meet in a point, a very sharp one is cut off a little.
    const way=pulse.slice(1).map(([z,y],i)=>{ const [a,b]=pulse[i], l=Math.hypot(z-a,y-b); return [(z-a)/l,(y-b)/l]; });
    const side=k=>pulse.map(([z,y],i)=>{ const p=way[Math.max(0,i-1)], q=way[Math.min(way.length-1,i)], m=[-(p[1]+q[1]),p[0]+q[0]], l=Math.hypot(...m), t=Math.min(2.6,2/l)*wide*k/l; return [z+m[0]*t,y+m[1]*t]; });
    fill([...side(1),...side(-1).reverse()],c);
  }
  // A scale under the level parts of the pulse. Every fifth mark is longer.
  for(const [from,to,count] of [[-.720,-.535,20],[.180,.480,31]]) for(let i=0;i<count;i++) {
    const z=mix(from,to,i/(count-1)), l=i%5?.0065:.0125;
    fill([[z-.0015,.500-l],[z+.0015,.500-l],[z+.0015,.500],[z-.0015,.500]],i%5?STATIC.haze:STATIC.pink);
  }
  words('STATIC',[-.47,.296,.09,.366],STATIC.mint,{});
  words('DRIFT YARD',[.08,.655,.40,.687],STATIC.pink,{});
  prints(false,{ words,arc,fill,left },blend(STATIC.base,STATIC.pink,.82),STATIC.mint);
}
// Loose bars for flat places: the bonnet of the Eclipse. Box in pixels, perMetre: pixels for a metre across and along.
function bars(fill,[x0,y0,x1,y1],count,seed,perMetre=[1100,1020]) {
  const roll=dice(seed), fine=dice(seed+50), high=(y1-y0)/count, to=(a,b)=>[a*perMetre[0],y0+y1-b*perMetre[1]];
  for(let i=0;i<count;i++) for(let x=x0+roll()*(x1-x0)*.5;x<x1;) {
    const long=Math.min((x1-x0)*(.05+.22*roll()),x1-x), y=y0+i*high, c=roll();
    if(long>(x1-x0)*.04) bar(fill,fine,to,x/perMetre[0],(x+long)/perMetre[0],y/perMetre[1],high*.6/perMetre[1],c<.6?STATIC.mint:STATIC.pink,[24,25,28]);
    x+=long+(x1-x0)*(.04+.3*roll());
  }
}
// The signal field on the roof of the Eclipse. Metres: x to the left of the car, z to the tail. It is loud at the
// rear edge and dies away towards the windscreen, where the pulse of the sides crosses the car.
function field(fill,{ wide,from,to,mast }) { // mast: [x, z, half width, half length], stays free
  const roll=dice(61), fine=dice(15), step=.0262, n=Math.floor((to-from)/step), half=wide/2, at=(x,z)=>[x,z];
  for(let i=0;i<n;i++) {
    const z=to-(i+.72)*step, t=i/(n-1), reach=half*mix(1,.26,t**1.3)*(.90+.10*roll());
    for(let x=-reach;x<reach-.012;) {
      const inner=1-Math.abs(x)/half, long=mix(.105,.030,t)*(.35+roll()), stop=Math.min(reach,x+long), c=roll(), gap=mix(.014,.115,t**.8)*(.35+roll())*(1.35-.6*inner);
      if(!(mast&&x<mast[0]+mast[2]&&stop>mast[0]-mast[2]&&Math.abs(z+step*.3-mast[1])<mast[3])) bar(fill,fine,at,x,stop,z,step*.60,c<.46?STATIC.mint:c<.72?STATIC.pink:STATIC.haze,STATIC.base);
      x=stop+gap;
    }
  }
}
module.exports = { TIDE, STATIC, GAPS, tide, crest, signal, bars, field };
