// The two paint designs, our own: "Tidebreaker" for the Supra and "Static" for the Eclipse.
// Side artwork is drawn in metres on the car: z to the tail, y up from the ground.
'use strict';
const TIDE = { base:[6,62,78], deep:[4,30,42], copper:[178,92,44], bone:[224,211,184], foam:[92,158,160] };
const STATIC = { base:[64,15,60], deep:[32,6,34], mint:[122,232,186], pink:[240,176,202], haze:[112,42,104] };
const mix = (a,b,t) => a+(b-a)*t;
// The same row of numbers on every build, so both sides and all pictures agree.
const dice = seed => () => { seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; };

// A row of breaking waves: each one climbs slowly and falls steeply. They grow towards the tail.
// The band begins as a thin point and then gets thick enough to reach under the next one.
function wave({ from,to,foot,rise,count,high,thick }) {
  const top=[], low=[];
  for(let i=0;i<count;i++) for(const [u,h] of [[0,0],[.74,1],[.82,.42]]) {
    const t=(i+u)/count, z=mix(from,to,t), y=foot+rise*t;
    top.push([z,y+mix(...high,t)*h]);
    low.push([z,y-mix(...thick,t)*Math.min(1,.12+(i+u)/.9)]);
  }
  top.push([to,foot+rise+high[1]*.2]);
  return [...top,...low.reverse()];
}
function tide({ fill,words }) {
  fill([[-2.4,.05],[2.5,.05],[2.5,.40],[1.0,.40],[-.60,.375],[-1.05,.335],[-1.6,.25],[-2.4,.25]],TIDE.deep);
  const bands=[[-1.10,.515,TIDE.foam,[.05,.27]],[-1.02,.475,TIDE.bone,[.045,.235]],[-.88,.435,TIDE.copper,[.04,.20]],[-.72,.39,TIDE.deep,[.025,.14]]];
  for(const [from,foot,tone,high] of bands) fill(wave({ from,to:2.42,foot,rise:.12,count:5,high,thick:tone===TIDE.deep?[.08,.34]:[.055,.15] }),tone);
  // The swell begins low on the nose and breaks at the front wheel.
  for(const [from,foot,tone] of [[-2.22,.385,TIDE.foam],[-2.16,.350,TIDE.bone],[-2.08,.315,TIDE.copper],[-2.00,.275,TIDE.deep]])
    fill(wave({ from,to:-1.50,foot,rise:.05,count:2,high:[.03,.11],thick:[.04,.09] }),tone);
  // Spray: small splinters thrown off the crests.
  const roll=dice(7);
  for(let i=0;i<34;i++) {
    const t=i/34, z=mix(-.5,2.1,t)+.05*roll(), y=.65+.22*t+.10*roll(), a=.012+.03*roll()*(.4+t);
    if(z<-.06&&y>.69) continue; // the words on the door
    fill([[z,y],[z+a*1.9,y+a*.8],[z+a*.7,y-a*.35]],[TIDE.bone,TIDE.copper,TIDE.foam][i%3]);
  }
  words('TIDEBREAKER',[-.43,.332,.43,.386],TIDE.bone,{ slant:.2 });
  words('SEVEN SWINGS',[-.50,.735,-.16,.765],TIDE.bone,{ slant:.2 });
}
// The same swell from above, only on the left half of the car: over the bonnet and on over the roof.
// Points are z and x in metres.
function crest(fill,roof) {
  const run=roof ? { from:-.40,to:.86,rise:-.05,count:4,high:[.07,.085],thick:[.05,.05] } : { from:-2.02,to:-.60,rise:-.05,count:3,high:[.015,.085],thick:[.03,.05] };
  for(const [step,tone] of [[.092,TIDE.foam],[.046,TIDE.bone],[0,TIDE.copper],[-.046,TIDE.base]])
    fill(wave({ ...run,from:run.from+(roof?0:(.092-step)*1.6),foot:(roof?.335:.487)+step }),tone);
  const roll=dice(roof?31:19);
  for(let i=0;i<(roof?7:12);i++) {
    const t=i/(roof?7:12), z=mix(run.from+.3,run.to,t)+.05*roll(), x=(roof?.20:.36)+.05*roll(), a=.010+.014*roll();
    if(!roof&&z>-1.66&&z<-1.16) continue; // the extractor
    fill([[z,x],[z+a*1.9,x-a*.8],[z+a*.7,x+a*.35]],[TIDE.bone,TIDE.copper,TIDE.foam][i%3]);
  }
}
function signal({ fill,words }) {
  fill([[-2.4,.05],[2.5,.05],[2.5,.2455],[1.90,.2455],[-2.4,.21]],STATIC.deep); // level at the tail, where the corner of the bumper takes it on
  // Rows of broken bars. Calm at the front wheel, noise at the tail.
  const roll=dice(23), step=.034;
  for(let row=0;row<17;row++) {
    const y=.30+row*step, middle=1-Math.abs(row-8)/9.5, begin=.30+.075*Math.abs(row-7)+.12*roll(), end=1.80+.15*((row*.618)%1);
    for(let z=y>.465&&y<.575?Math.max(.525,begin):begin;z<end;) { // the noise opens like a wedge behind the pulse
      const t=(z-.2)/2.2, long=mix(.20,.045,t)*(.35+roll()), gap=mix(.22,.022,t)*(.3+roll())*(1.7-middle);
      const tone=roll(), jump=roll()<.16*t?step*.5:0;
      const to=end-z-long<.03?end:z+long; // no splinters at the end
      fill([[z,y+jump],[to,y+jump],[to,y+jump+step*.62],[z,y+jump+step*.62]],tone<.5?STATIC.mint:tone<.78?STATIC.pink:STATIC.haze);
      z+=long+gap;
    }
  }
  // One clean pulse runs through the noise.
  const pulse=[[-.98,.54],[-.52,.54],[-.42,.61],[-.31,.41],[-.16,.72],[-.02,.45],[.07,.57],[.14,.54],[.48,.54]];
  for(const [wide,c] of [[.030,STATIC.deep],[.013,STATIC.mint]]) {
    // One closed outline: at every corner both sides meet in a point, a very sharp one is cut off a little.
    const way=pulse.slice(1).map(([z,y],i)=>{ const [a,b]=pulse[i], l=Math.hypot(z-a,y-b); return [(z-a)/l,(y-b)/l]; });
    const side=k=>pulse.map(([z,y],i)=>{ const p=way[Math.max(0,i-1)], q=way[Math.min(way.length-1,i)], m=[-(p[1]+q[1]),p[0]+q[0]], l=Math.hypot(...m), t=Math.min(2.6,2/l)*wide*k/l; return [z+m[0]*t,y+m[1]*t]; });
    fill([...side(1),...side(-1).reverse()],c);
  }
  words('STATIC',[-.47,.296,.09,.366],STATIC.mint,{});
  words('DRIFT YARD',[.08,.655,.40,.687],STATIC.pink,{});
}
// Loose bars for flat places: the bonnet and the roof of the Eclipse. Box in pixels.
function bars(fill,[x0,y0,x1,y1],count,seed,skip) { // skip: a box that stays free
  const roll=dice(seed), high=(y1-y0)/count;
  for(let i=0;i<count;i++) for(let x=x0+roll()*(x1-x0)*.5;x<x1;) {
    const long=Math.min((x1-x0)*(.05+.22*roll()),x1-x), y=y0+i*high, tone=roll();
    const free=skip&&x<skip[2]&&x+long>skip[0]&&y<skip[3]&&y+high*.6>skip[1];
    if(long>(x1-x0)*.04&&!free) fill([[x,y],[x+long,y],[x+long,y+high*.6],[x,y+high*.6]],tone<.6?STATIC.mint:STATIC.pink);
    x+=long+(x1-x0)*(.04+.3*roll());
  }
}
module.exports = { TIDE, STATIC, tide, crest, signal, bars };
