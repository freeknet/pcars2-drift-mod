'use strict';
const S = require('../delorean/textures/shapes');
const P = require('../boss/panel');
const L = require('../boss/letters');
const { move, roundRect, plate, tube, loft, box } = S;

exports.profile = [[.865,-.054],[.891,-.015],[.934,-.006],[1.16,0],[1.38,-.003],[1.415,-.016]];

exports.badges = ({t,detail,add,rounded,pick}) => {
  function badge(name,word,x,y,h,width) {
    const type=L.text(word,{height:h,wide:1.3,bold:1.21,gap:.26,detail});
    const bounds=L.size(type), scale=width/(bounds.x1-bounds.x0);
    const place=([u,v,w])=>[x-u*scale,y+v,t-.009+w];
    add(name,'chrome',L.solid(type,.019,{bevel:pick(.003,.002,0),place}));
  }
  badge('RAM','RAM',0,1.147,.13,.70);
  badge('TRIM','LARAMIE',.556,.956,.032,.216);
  badge('DRIVE','4X4',-.61,.956,.036,.122);
  add('HANDLE','glossBlack',rounded(.259,.088,.027,.023,move(0,1.349,t-.012),.006));
  add('PULL','black',rounded(.171,.047,.016,.014,move(.022,1.348,t+.012)));
  add('BLADE','polish',rounded(.155,.009,.005,.003,move(.023,1.334,t+.027),.002));
  for (const [name,r,z,colour] of [['BEZEL',.021,.01,'iron'],['LENS',.014,.021,'smoke'],['DOT',.006,.027,'blueGrey']]) {
    add(name,colour,plate(S.circle(r,pick(24,14,8)),.009,{place:move(-.092,1.341,t+z),bevel:.002}));
  }
};

exports.lamps = ({at,us,pick,add,pair,rounded}) => {
  const loop = (w,h,r) => roundRect(w,h,r,pick(6,3,1)).map(([u,y])=>[u+.1725,y+1.14]);
  const edge = (w,h,r,z) => loop(w,h,r).map(p=>at(...p,z));
  const cover = (w,h,r,z) => P.fill(loop(w,h,r),us,[],(u,y)=>at(u,y,z),{out:[1,0,1]});
  add('SEAL','rubber',pair(loft([edge(.329,.427,.038,-.018),edge(.328,.426,.038,.009),
    edge(.315,.412,.033,.014),edge(.306,.403,.03,.012)],{caps:false})));
  add('LENS_EDGE','smoke',pair(loft([edge(.309,.406,.031,.009),edge(.306,.404,.031,.034),
    edge(.294,.39,.025,.046),edge(.278,.374,.022,.05)],{caps:false})));
  add('BUCKET','smoke',pair(cover(.307,.404,.031,.01)));
  const path=S.curve([[.293,1.307],[.232,1.307],[.18,1.293],[.14,1.246],[.132,1.14],
    [.14,1.031],[.18,.988],[.232,.974],[.293,.974]],pick(6,3,1));
  for (const [name,r,colour,z] of [['RED',.022,'red',.023],['GUIDE',.01,'ledRed',.037]]) {
    add(name,colour,pair(tube(path.map(p=>at(...p,z)),r,{seg:pick(14,9,6)})),'lamp_red','tail');
  }
  const place = (u,y,w) => ([x,v,z])=>at(u+x,y+v,w+z);
  add('BRAKE_FIELD','rimRed',pair(rounded(.124,.14,.016,.015,place(.244,1.178,.013))),'lamp_red','brake');
  add('REVERSE','lens',pair(rounded(.116,.054,.017,.01,place(.246,1.064,.013))),'lamp_white','reverse');
  add('SIDE_STRIP','red',pair(rounded(.065,.304,.012,.019,place(.075,1.14,.012))),'lamp_red','tail');
  const cells=[],lens=[],bars=[];
  for (let i=0;i<pick(9,5,2);i++) {
    const n=pick(9,5,2), u=.196+i*.098/(n-1);
    cells.push(rounded(.007,.114,.006,.003,place(u,1.178,.027),.001));
    lens.push(rounded(.006,.039,.004,.002,place(u,1.064,.03),.001));
    bars.push(rounded(.045,.009,.009,.004,place(.075,1.016+i*.248/(n-1),.023),.001));
  }
  add('BRAKES','red',pair(cells),'lamp_red','brake');
  add('REVERSE_OPTICS','ledCream',pair(lens),'lamp_white','reverse');
  add('SIDE_LEDS','ledRed',pair(bars),'lamp_red','tail');
  add('GLASS','smoke',pair(cover(.279,.375,.022,.05)),'glass');
};

exports.pads = (t,pick) => {
  const n=pick(23,13,6), rows=pick(4,3,1);
  return S.range(rows,j=>S.range(n,i=>box(.016,.006,.023,{
    place:S.chain(S.turn('y',-28),move(.348+i*.55/(n-1),.856,t+.021+(j-(rows-1)/2)*.033))
  }))).flat();
};

exports.centre = ({t,panel,rounded,add,pair}) => {
  const opening=roundRect(.39,.218,.024,4);
  const surround=roundRect(.578,.278,.032,4);
  panel('CENTRE',L.solid([{outer:surround,holes:[opening.reverse()]}],.159,
    {place:move(0,.697,t-.032),bevel:.005,back:true}));
  add('RECESS','black',rounded(.385,.215,.022,.023,move(0,.71,t+.05)),'plastic');
  add('EDGE','rubber',pair(box(.012,.215,.034,{place:move(.19,.71,t+.107)})));
};
