// The two paint designs, our own: "Tidebreaker" for the Supra and "Static" for the Eclipse.
// Side artwork is drawn in metres on the car: z to the tail, y up from the ground.
'use strict';
const TIDE = { base:[6,62,78], deep:[4,30,42], copper:[178,92,44], bone:[224,211,184], foam:[92,158,160] };
const STATIC = { base:[64,15,60], deep:[32,6,34], mint:[122,232,186], pink:[240,176,202], haze:[112,42,104] };
const mix = (a,b,t) => a+(b-a)*t;
// The same row of numbers on every build, so both sides and all pictures agree.
const dice = seed => () => { seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; };

// A row of breaking waves: each one climbs slowly and falls steeply. They grow towards the tail.
function wave({ from,to,foot,rise,count,high,thick }) {
  const top=[], low=[];
  for(let i=0;i<count;i++) for(const [u,h] of [[0,0],[.74,1],[.82,.42]]) {
    const t=(i+u)/count, z=mix(from,to,t), y=foot+rise*t;
    top.push([z,y+mix(...high,t)*h]);
    low.push([z,y-mix(...thick,t)*(1-.35*h)]);
  }
  top.push([to,foot+rise+high[1]*.2]);
  return [...top,...low.reverse()];
}
function tide({ fill,words }) {
  fill([[-2.4,.05],[2.5,.05],[2.5,.36],[1.0,.35],[-.95,.335],[-1.6,.25],[-2.4,.25]],TIDE.deep);
  fill(wave({ from:-1.02,to:2.42,foot:.47,rise:.13,count:5,high:[.05,.30],thick:[.012,.10] }),TIDE.foam);
  fill(wave({ from:-.94,to:2.42,foot:.43,rise:.12,count:5,high:[.045,.26],thick:[.012,.10] }),TIDE.bone);
  fill(wave({ from:-.80,to:2.42,foot:.385,rise:.11,count:5,high:[.04,.22],thick:[.02,.17] }),TIDE.copper);
  fill(wave({ from:-.58,to:2.42,foot:.335,rise:.08,count:4,high:[.03,.15],thick:[.05,.30] }),TIDE.deep);
  // Spray: small splinters thrown off the crests.
  const roll=dice(7);
  for(let i=0;i<34;i++) {
    const t=i/34, z=mix(-.5,2.1,t)+.05*roll(), y=.62+.24*t+.10*roll(), a=.012+.03*roll()*(.4+t);
    if(z<-.06&&y>.69) continue; // the words on the door
    fill([[z,y],[z+a*1.9,y+a*.8],[z+a*.7,y-a*.35]],[TIDE.bone,TIDE.copper,TIDE.foam][i%3]);
  }
  words('TIDEBREAKER',[-.60,.282,.34,.338],TIDE.bone,{ slant:.2 });
  words('SEVEN SWINGS',[-.50,.735,-.16,.765],TIDE.bone,{ slant:.2 });
}
function signal({ fill,words }) {
  fill([[-2.4,.05],[2.5,.05],[2.5,.25],[-2.4,.21]],STATIC.deep);
  // Rows of broken bars. Calm at the front wheel, noise at the tail.
  const roll=dice(23), step=.034;
  for(let row=0;row<17;row++) {
    const y=.30+row*step, middle=1-Math.abs(row-8)/9.5, begin=.30+.075*Math.abs(row-7)+.12*roll();
    for(let z=begin;z<2.4;) { // the noise opens like a wedge behind the pulse
      const t=(z-.2)/2.2, long=mix(.20,.045,t)*(.35+roll()), gap=mix(.22,.022,t)*(.3+roll())*(1.7-middle);
      const tone=roll(), jump=roll()<.16*t?step*.5:0;
      fill([[z,y+jump],[z+long,y+jump],[z+long,y+jump+step*.62],[z,y+jump+step*.62]],tone<.5?STATIC.mint:tone<.78?STATIC.pink:STATIC.haze);
      z+=long+gap;
    }
  }
  // One clean pulse runs through the noise.
  const pulse=[[-.98,.54],[-.52,.54],[-.42,.61],[-.31,.41],[-.16,.72],[-.02,.45],[.07,.57],[.14,.54],[.48,.54]];
  for(const [wide,c] of [[.030,STATIC.deep],[.013,STATIC.mint]]) pulse.slice(1).forEach(([z,y],i)=>{
    const [a,b]=pulse[i], l=Math.hypot(z-a,y-b), n=[-(y-b)/l*wide,(z-a)/l*wide], e=[(z-a)/l*wide*.6,(y-b)/l*wide*.6];
    fill([[a-e[0]+n[0],b-e[1]+n[1]],[z+e[0]+n[0],y+e[1]+n[1]],[z+e[0]-n[0],y+e[1]-n[1]],[a-e[0]-n[0],b-e[1]-n[1]]],c);
  });
  words('STATIC',[-.55,.285,.25,.345],STATIC.mint,{});
  words('DRIFT YARD',[-1.42,.705,-1.12,.735],STATIC.pink,{});
}
// Loose bars for flat places: the bonnet and the roof of the Eclipse. Box in pixels.
function bars(fill,[x0,y0,x1,y1],count,seed) {
  const roll=dice(seed), high=(y1-y0)/count;
  for(let i=0;i<count;i++) for(let x=x0+roll()*(x1-x0)*.5;x<x1;) {
    const long=Math.min((x1-x0)*(.05+.22*roll()),x1-x), y=y0+i*high, tone=roll();
    fill([[x,y],[x+long,y],[x+long,y+high*.6],[x,y+high*.6]],tone<.6?STATIC.mint:STATIC.pink);
    x+=long+(x1-x0)*(.04+.3*roll());
  }
}
module.exports = { TIDE, STATIC, tide, signal, bars };
