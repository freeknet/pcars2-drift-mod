'use strict';
const S = require('../delorean/textures/shapes');
const { spot } = require('../delorean/textures/sheet');
const { box, move, lathe, tube, turn, chain, curve } = S;
const pick=(detail,a,b,c)=>({near:a,mid:b,far:c})[detail];

exports.steps = (d,detail,put) => {
  const a=d.door+.054, b=d.cabRear-.11, z=(a+b)/2;
  const block=(x,y,w,h,len,r=0)=>box(w,h,len,{place:move(x,y,z),bevel:r});
  put('black',block(.991,.379,.215,.049,b-a,.011),true);
  put('polish',block(1.094,.389,.015,.027,b-a-.032,.005),true);
  put('rubber',block(.989,.405,.184,.008,b-a-.043,.003),true);
  for (const v of [a+.165,z,b-.16]) {
    put('iron',tube([[.422,.442,v],[.781,.39,v],[.825,.349,v],[.973,.361,v]],.029,{seg:6}),true);
    put('dark',box(.125,.085,.11,{place:move(.796,.411,v),bevel:.011}),true);
  }
  if (detail!=='far') {
    const n=pick(detail,70,35);
    put('lead',S.range(n,i=>box(.168,.004,.009,{place:move(.99,.41,S.lerp(a+.04,b-.04,i/(n-1)))})),true);
  }
};

exports.tank = (d,detail,put) => {
  const a=d.front+1.62, b=d.rear-.82;
  const section=[[.461,.52],[.48,.56],[.738,.56],[.788,.519],[.792,.401],
    [.756,.342],[.699,.313],[.514,.313],[.461,.359]];
  const row=(z,k)=>section.map(([x,y])=>[x,.44+(y-.44)*k,z]);
  put('black',S.loft([row(a,.62),row(a+.072,1),row(b-.085,1),row(b,.58)]));
  // The shield follows the bottom of the tank and folds over its outer edge.
  const shell=[[.485,.324],[.517,.302],[.702,.302],[.763,.333],[.8,.397],
    [.804,.441],[.814,.45],[.81,.46],[.794,.447],[.79,.4],[.75,.343],
    [.7,.313],[.519,.313],[.493,.333]];
  put('iron',S.loft([a+.089,b-.099].map(z=>shell.map(([x,y])=>[x,y,z]))));
  for (const t of [.15,.55,.86]) {
    const z=S.lerp(a,b,t);
    const strap=[[.47,.535],[.451,.36],[.512,.291],[.704,.291],[.774,.326],
      [.816,.405],[.816,.532],[.777,.572]];
    put('steel',tube(strap.map(([x,y])=>[x,y,z]),.013,{up:[0,0,1],flat:[.35,1],seg:6}));
    put('iron',box(.097,.045,.068,{place:move(.763,.542,z),bevel:.006}));
    if (detail!=='far') put('alu',lathe([[0,.012],[.013,.012],[.013,0]],6,{place:move(.812,.54,z)}));
  }
  const rail=[[.815,.385],[.875,.385],[.875,.398],[.83,.398],[.83,.493],
    [.875,.493],[.875,.507],[.815,.507]];
  put('iron',S.loft([a,b+.129].map(z=>rail.map(([x,y])=>[x,y,z]))));
  if (detail!=='far') {
    for (const z of [d.bedFront+.12,b-.24]) {
      put('steel',box(.019,.08,.09,{place:move(.84,.445,z),bevel:.006}));
      for (const y of [.422,.468]) {
        put('alu',lathe([[0,.011],[.009,.011],[.009,0]],6,{place:move(.85,y,z)}));
      }
    }
    put('rubber',tube([[.695,.51,b-.11],[.703,.59,b-.093],[.773,.709,b-.056],
      [.854,.854,b-.048]],.031,{seg:12}));
  }
};

exports.tip = d => [-1.092,.45,d.rear+.823,-.052,-.004,.024];
exports.exhaust = (d,detail,put) => {
  const f=d.front,r=d.rear, tip=exports.tip(d);
  const end=tip.slice(0,3), dir=S.unit(tip.slice(3));
  const start=S.sub(end,S.mul(dir,.218));
  const route=[[-.44,.605,f+.7],[-.52,.506,f+.82],[-.6,.398,f+1.07],[-.6,.395,r-1.03],
    [-.55,.506,r-.81],[-.48,.765,r-.48],[-.453,.827,r-.235],[-.465,.815,r+.234],
    [-.51,.586,r+.45],[-.605,.443,r+.586],start];
  put('steel',tube(curve(route,pick(detail,4,2,1)),.058,{seg:pick(detail,20,12,7)}));
  const at=S.frame(end,dir,[0,1,0]);
  const n=pick(detail,40,22,12);
  put('polish',lathe([[-.222,.059],[-.205,.0635],[-.004,.0635],[0,.06],[0,.054],
    [-.006,.052],[-.204,.052],[-.222,.059]],n,{place:at}).solid());
  put('black',lathe([[-.194,.051],[-.194,0]],n,{place:at}));
  put('iron',box(.283,.21,.747,{place:move(-.6,.415,r-1.464),bevel:.046}));
  if (detail!=='far') {
    for (const z of [f+1.17,r-1.16,r-1.74]) {
      put('steel',tube([[-.62,.46,z],[-.447,.523,z]],.012,{seg:8}));
      put('rubber',box(.059,.059,.039,{place:move(-.47,.512,z),bevel:.009}));
    }
    put('steel',lathe([[-.197,.064],[-.185,.069],[-.171,.069],[-.168,.063]],n,{place:at}));
  }
};

exports.engine = (truck,detail) => {
  const f=truck.dims.front, n=pick(detail,24,12,8);
  const block=(x,y,z,w,h,len,r=0)=>box(w,h,len,{place:move(x,y,f+z),bevel:r});
  const parts=[];
  const add=(name,colour,shape)=>parts.push(S.part('RAM_'+name,'metal',shape,{uv:spot(colour)}));
  add('BLOCK','iron',block(0,.913,.043,.597,.616,1.02,.047));
  add('PAN','black',block(0,.532,.125,.434,.236,.644,.024));
  add('HEAD','alu',block(0,1.243,.06,.531,.118,.933,.014));
  add('RADIATOR','dark',block(0,.824,-.664,1.37,.778,.106,.018));
  add('SHROUD','black',block(0,.853,-.55,1.21,.686,.115,.015));
  add('FIREWALL','underbody',block(0,1.025,.619,1.55,.765,.041));
  add('PIPES','steel',tube([[-.314,1.06,f+.1],[-.414,1.01,f+.26],[-.44,.605,f+.7]],.063,{seg:n}));
  add('FILTER','dark',lathe([[-.22,.071],[-.21,.081],[0,.081],[0,0]],n,
    {place:chain(turn('z',90),move(.298,.82,f-.256))}));
  add('MOUNTS','steel',[-1,1].map(s=>block(s*.37,.709,.078,.211,.104,.19,.01)));
  return parts;
};
