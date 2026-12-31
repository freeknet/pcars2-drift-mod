'use strict';
const S = require('../delorean/textures/shapes');
const P = require('../boss/panel');
const { lathe, move, turn, roundRect, tube, smooth, lerp } = S;
const { grid } = require('./skin-shell');

module.exports = (w,dual,detail,blur,put,finish,ring) => {
  const pick=(a,b,c)=>({near:a,mid:b,far:c})[detail];
  const n=pick(96,48,24), lip=w.rimRadius-.018;
  const hub=dual ? -.01 : .147;
  const root=dual ? .022 : .073;
  const at=r=>lerp(hub,root,smooth(.108,lip,r));
  const spun=(name,profile,tone,seg=n)=>put(name,lathe(profile,seg),'wheel',finish(tone),42);
  const plate=dual ? -.045 : .031;
  spun('HUB',[[plate,.06],[plate,.12],[hub-.01,.122],[hub,.112],[hub,.071]],'polish');
  if (dual) spun('INNER',[[ -.234,.08],[-.136,.128],[-.067,lip],[-.044,lip],[-.028,.138],[plate,.095]],'steel');
  const tip=dual ? .112 : .185;
  spun('CAP',[[hub-.004,.071],[hub+.007,.074],[hub+.014,.067],[tip-.015,.066],
    [tip-.006,.063],[tip,.055],[tip+.003,.038],[tip+.003,0]],'polish');
  spun('BEAD',[[root-.018,lip],[root-.009,lip+.005],[root+.004,lip+.005],[root+.009,lip-.004]],'edge');
  if (blur) {
    spun('FACE',S.range(12,i=>{
      const r=lerp(lip,.11,i/11);
      return [at(r),r];
    }),'polish');
    spun('NUTS',[[hub,.103],[hub+.024,.1],[hub+.032,.08]],'steel');
    return;
  }
  // Each eighth of the dish has a real opening, including the turned edge of the cut.
  const sector=Math.PI/8;
  const outline=[[-sector,.11],[sector,.11],[sector,lip],[-sector,lip]];
  const hole=roundRect(.49,.041,.016,pick(6,3,1)).map(([a,r])=>[a,r+.163]);
  for (const p of hole) p[0]*=1-.22*(Math.abs(p[1]-.163)/.021)**2;
  const point=(a,r,depth=0)=>[at(r)-depth,r*Math.cos(a),r*Math.sin(a)];
  const dish=P.fill(outline,grid(-sector,sector,pick(10,6,3)),grid(.11,lip,pick(10,6,3)),point,
    {out:[1,0,0],holes:[hole]});
  const edge=depth=>hole.map(p=>point(...p,depth));
  const wall=P.strip(edge(0),edge(.013),p=>[0,.163-p[1],-p[2]],true);
  const spoke=(name,shape,tone)=>put(name,S.range(8,i=>shape.map(p=>turn('x',i*45)(p.slice(0,3)))),'wheel',finish(tone),48);
  spoke('DISH',dish,'polish');
  spoke('CUTS',wall,'steel');
  if (detail!=='far') {
    spoke('ROLLED_EDGE',tube(edge(0),.0024,{seg:pick(8,5),closed:true,up:[1,0,0]}),'edge');
    const inside=P.fill(outline,grid(-sector,sector,6),grid(.11,lip,6),(a,r)=>point(a,r,.013),
      {out:[-1,0,0],holes:[hole]});
    spoke('BACK',inside,'steel');
  }
  const lug=(name,profile,tone,seg)=>put(name,ring(8,.084,()=>lathe(profile,seg),22.5),'wheel',finish(tone));
  lug('NUTS',[[hub,.016],[hub+.02,.016],[hub+.025,.014],[hub+.028,.009],[hub+.028,0]],'polish',6);
  if (detail!=='far') {
    lug('WASHERS',[[hub-.002,.019],[hub+.004,.019],[hub+.007,.016]],'steel',pick(20,10));
    lug('COVERS',[[hub+.023,.013],[hub+.028,.012],[hub+.031,.008],[hub+.031,0]],'polish',pick(16,8));
    const valve=lathe([[0,.009],[.009,.009],[.014,.005],[.034,.005],[.039,.007],[.047,.007],[.047,0]],12,
      {place:S.chain(turn('z',32),move(root+.006,-lip,0))});
    put('VALVE',valve,'wheel',finish('steel'));
    spun('CAP_SEAM',[[tip-.011,.064],[tip-.01,.067],[tip-.006,.066],[tip-.005,.063]],'steel');
    spun('CAP_FACE',[[tip+.003,.044],[tip+.005,.043],[tip+.006,.039],[tip+.006,0]],'edge');
    spun('CAP_RING',[[hub+.003,.074],[hub+.008,.077],[hub+.011,.074],[hub+.012,.067]],'steel');
  }
};

module.exports.brake = (dual,detail,put,finish) => {
  const x=dual?-.252:-.065, n={near:96,mid:48,far:24}[detail];
  const rotor=lathe([[-.016,.099],[-.016,.169],[-.012,.172],[-.005,.172],[-.005,.154],
    [.005,.154],[.005,.172],[.012,.172],[.016,.169],[.016,.099]],n,{place:move(x,0,0)});
  put('ROTOR',rotor,'wheel',finish('disc'));
  const hub=lathe([[x-.018,.07],[x+.016,.102],[x+.021,.089],[dual?-.045:.031,.07],
    [dual?-.045:.031,0]],n);
  put('BELL',hub,'wheel',finish('steel'));
  if (detail==='near') {
    const vents=S.range(32,i=>S.box(.009,.021,.004,{place:S.chain(move(x,.161,0),turn('x',i*360/32))}));
    put('VANES',vents,'wheel',finish('steel'));
  }
};
