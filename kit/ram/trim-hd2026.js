'use strict';
const S = require('../delorean/textures/shapes');
const L = require('../boss/letters');
const P = require('../boss/panel');
const { pair, line, grid } = require('./skin-shell');
const { Shape, rounded, roundRect, plate, inset } = S;

module.exports = ({truck,detail,width,put}) => {
  const {door}=truck.dims;
  const n=detail==='near'?5:2;
  const badge=new Shape(), red=new Shape(), type=new Shape(), handles=new Shape();
  const c=rounded([[.033,.045,.009],[-.019,.045,.011],[-.035,.032,.013],[-.035,-.029,.012],
    [-.021,-.045,.01],[.033,-.045,.008],[.033,-.021,.002],[-.008,-.021,.004],
    [-.008,.021,.004],[.033,.021,.002]],n);
  for (const s of [-1,1]) {
    const place=(z,y,depth=0)=>([u,v,w])=>[s*(width(y+v,z+s*u)+depth+w),y+v,z+s*u];
    const centre = door-.055;
    badge.add(L.solid([{outer:c,holes:[]}],.011,{place:place(centre,.981,.005),bevel:.002,back:true}));
    red.add(plate(roundRect(.076,.023,.003,n),.007,{place:place(centre,.916,.002)}));
    for (const [label,z,y,h,wide] of [['TURBO DIESEL',centre,.916,.007,.8],['LARAMIE',door+.182,.785,.033,1.05]]) {
      const words=L.text(label,{height:h,wide,detail,bold:1.02,gap:.13});
      type.add(L.solid(words,.005,{place:place(z,y,label==='LARAMIE'?.002:.009),bevel:h*.05}));
    }
    for (const end of truck.dims.doors) {
      const z=end-.184;
      const grip=line(-.071,.056,14).map(u=>{
        const w=.049-.008*(u/.071)**2;
        return [[-.007,w-.004],[-.004,w+.002],[.003,w+.002],[.006,w-.004]]
          .map(([v,t])=>place(z,1.289)([u,v,t]));
      });
      handles.add(S.loft(grip));
    }
  }
  put('DIESEL_BADGE',badge,'steel','metal');
  put('DIESEL_BAR',red,'red','metal');
  put('SIDE_TYPE',type,'chrome','metal');
  put('HANDLE_TRIM',handles,'chrome','metal');
};

// The creases fade into the cowl before they reach the windscreen.
module.exports.dome = (x,z) => {
  const a = Math.abs(x);
  const lift = .047 * (1-S.smooth(.42,.67,a)) + .014 * (1-S.smooth(.52,.55,a));
  return lift * (1-S.smooth(-.31,.275,z));
};

module.exports.bonnetRows = (half, detail) => {
  const count = { near: 20, mid: 10, far: 4 }[detail];
  const side = [...line(0,.42,count),.47,.51,.52,.535,.55,.575,.61,.67,.73,half];
  return [...side.slice(1).reverse().map(x=>-x),...side];
};

module.exports.vent = (truck,detail,put) => {
  const pick=(a,b,c)=>({near:a,mid:b,far:c})[detail];
  const f=truck.dims.front, n=pick(5,3,1);
  const top=(x,z,w=0)=>[x,truck.hood(x,z+f)+w,z+f];
  put('JETS',pair(S.box(.034,.015,.024,{place:S.move(...top(.613,.237,.006)),bevel:.005})),'black');
  const border=rounded([[0,-.279,.037],[.297,-.161,.033],[.347,.133,.039],
    [.305,.213,.031],[-.305,.213,.031],[-.347,.133,.039],[-.297,-.161,.033]],n);
  const surface=(o,w)=>P.fill(o,grid(-.35,.35,pick(24,12,6)),grid(-.28,.22,pick(20,10,5)),
    (x,z)=>top(x,z,w),{out:[0,1,0]});
  const rim=S.loft([[0,-.008],[0,.009],[.007,.018],[.018,.021],[.029,.013],[.03,.008]].map(([u,w])=>
    inset(border,u).map(p=>top(...p,w))),{caps:false,wrap:true}).solid();
  put('VENT_FRAME',rim,'dark');
  put('VENT_BASE',surface(inset(border,.023),.01),'black');
  const louvers=new Shape(), grille=new Shape();
  for (let i=0;i<3;i++) {
    const z=-.112+i*.099;
    const start=.047, end=.239+.022*i;
    const rows=line(start,end,pick(14,8,4)).map(x=>{
      const v=z+.255*x;
      return [[-.034,.008],[-.025,.024],[-.005,.036],[.008,.035],[.019,.012]]
        .map(([u,w])=>top(x,v+u,w));
    });
    louvers.add(S.loft(rows));
    if (detail!=='far') for (const x of grid(start,end,pick(32,16))) {
      const v=z+.255*x;
      grille.add(S.box(.002,.005,.04,{place:S.move(...top(x,v+.041,.013))}));
    }
    if (detail!=='far') for (let j=0;j<5;j++) {
      const row=line(start,end,12).map(x=>top(x,z+.255*x+.024+j*.008,.015));
      grille.add(S.tube(row,.0013,{seg:5}));
    }
  }
  put('LOUVERS',pair(louvers),'lead','metal');
  put('VENT_MESH',pair(grille),'iron','metal');
  const big=new Shape(), small=new Shape();
  for (const s of [-1,1]) {
    const place=(x,h)=>([u,v,w])=>top(s*(x-v),s*u+.003,w+h);
    big.add(L.solid(L.text('3500',{height:.047,wide:1.08,bold:1.26,detail}),.009,
      {place:place(.429,.003),bevel:.002}));
    small.add(L.solid(L.text('HEAVY DUTY',{height:.016,wide:1.03,bold:1.1,detail}),.006,
      {place:place(.48,.003)}));
  }
  put('HOOD_TYPE',big,'lead','metal');
  put('HD_TYPE',small,'red','metal');
};
