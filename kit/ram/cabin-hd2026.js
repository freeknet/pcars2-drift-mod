'use strict';
const S=require('../delorean/textures/shapes');
const P=require('../boss/panel');
const {move,turn,chain,rounded,plate,loft,roundRect,range}=S;

module.exports = kit => {
  const {truck,d,near,far,pick,angles,tilt,panel,start,finish,parts,put,block,box,pipe,spin,disc,mark,
    label,stitch,seam,wheel,footwell,doors,lining,top,local,axle}=kit;
  const f=d.front, sides=[-1,1];
  start('DASH');
  const pad=range(pick(34,16,8),i=>{
    const x=S.lerp(-.87,.87,i/(pick(34,16,8)-1)), k=(x/.87)**2;
    return [[.9,-1.56],[1.327,-1.54],[1.402,-1.44],[1.411,-1.217],[1.391,-1.065],
      [1.35,-1.032],[.984,-1.02],[.9,-1.095]].map(([y,z])=>[x,y-.043*k,z+.152*k]);
  });
  put('dash',loft(pad));
  const strip=pad.map(row=>row.slice(2,6).map(p=>S.add(p,[0,.008,.006])));
  put('brown',S.sheet(strip,{out:[0,1,1],thick:.008}));
  stitch(strip.map(row=>row[2]),[0,1,1]);
  const passenger=move(-.489,1.243,-.988);
  block('black',passenger,.363,.138,.028,.016);
  block('screen',local(passenger,0,0,.029),.306,.112,.006,.009);
  block('black',move(-.484,1.043,-.996),.509,.189,.02,.023);
  block('trim',move(-.489,1.105,-.974),.117,.021,.009,.006);
  for (const s of sides) {
    const a=move(s*.755,1.235,-.928);
    block('black',a,.117,.171,.04,.015);
    block('alloy',local(a,0,0,.039),.1,.154,.007,.012);
    block('black',local(a,0,0,.047),.09,.144,.004,.011);
    for (let i=-3;i<=3;i++) block('lead',local(a,0,.018*i,.052),.079,.006,.008,.002);
  }

  start('CLUSTER');
  // The driver's sight line clears the rim at the same height as the 2019 dials.
  const cluster=panel;
  block('dash',local(cluster,0,-.014,-.182),.359,.15,.179,.032);
  block('black',local(cluster,0,0,-.029),.339,.118,.031,.018);
  block('glossBlack',local(cluster,0,0,.002),.321,.108,.003,.012);
  block('navy',local(cluster,0,0,.005),.306,.098,.002,.009);
  label('white',local(cluster,0,.001,.008),'3500',.013);
  label('ledRed',local(cluster,0,-.014,.008),'HEAVY DUTY',.005);
  const gauges=[['SPEED',.110,0,.045,120,20],['TACH',-.110,0,.045,7,1],
    ['WATER',.044,.022,.012,4,4],['FUEL',.015,.022,.012,4,4],
    ['OILT',-.015,.022,.012,4,4],['OILP',-.044,.022,.012,4,4]];
  for (const [id,x,y,r,max,step] of gauges) {
    const at=local(cluster,x,y,.008);
    const [zero,sweep]=angles[id];
    const angle=k=>zero+k*sweep/max;
    const arc=(a,b)=>range(32,i=>[a,b].map(v=>chain(turn('z',angle(i*max/31)),at)([0,r*v,0])));
    put('ledBlue',S.sheet(arc(.95,1),{out:[0,0,1]}));
    if (r<.02) {
      const title={WATER:'TEMP',FUEL:'FUEL',OILT:'OIL T',OILP:'OIL P'}[id];
      label('cream',local(at,0,.015,.001),title,.004);
    }
    for (let i=0;i<=max;i+=step/4) {
      const major=i%step===0;
      const place=chain(turn('z',angle(i)),at);
      const ink=id==='TACH' && i>=4?'ledRed':'white';
      mark(ink,local(place,0,r*.91,.001),r*.022,r*(major?.12:.06));
      if (major && r>.02) {
        const p=place([0,r*.69,.001]);
        label(ink,chain(turn('x',tilt),move(...p)),String(i),.006);
      }
    }
    if (r>.02) label('cream',local(at,0,-.016,.001),id==='SPEED'?'MPH':'RPM X1000',.005);
  }
  for (const [id,x,y,r] of gauges) {
    start(id,{slot:'NEEDLE_'+id,at:cluster([x,y,.009]),tilt});
    put('ledRed',plate([[-.001,-.006],[.001,-.006],[.001,r*.78],[0,r*.91],[-.001,r*.78]],.002,
      {place:turn('z',angles[id][0])}));
    disc('black',move(0,0,0),r*.11,.003);
  }

  start('CENTRE');
  const centre=chain(turn('x',-8),move(0,1.161,-.977));
  const shield=rounded([[-.209,.187,.032],[.209,.187,.032],[.181,-.155,.038],
    [0,-.213,.065],[-.181,-.155,.038]],pick(6,3,1));
  put('alloy',plate(shield,.064,{place:local(centre,0,0,-.047),bevel:.007}));
  put('black',plate(S.inset(S.ccw(shield),.008),.014,{place:local(centre,0,0,.014),bevel:.004}));
  block('glossBlack',local(centre,0,0,.027),.211,.322,.007,.013);
  const display=local(centre,0,0,.036);
  mark('navy',display,.198,.31);
  mark('screen',local(display,0,.042,.001),.19,.205);
  if (!far) {
    const road=(colour,path,width,z)=>pipe(colour,path.map(([x,y])=>display([x,y,z])),width,6);
    for (let i=-3;i<=3;i++) {
      road('blueGrey',[[i*.024,-.047],[i*.024+.007,.032],[i*.024+.006,.113]],.0008,.002);
      road('blueGrey',[[-.091,.036+i*.023],[.091,.041+i*.023]],.0008,.002);
    }
    const route=[[-.037,-.039],[-.033,-.01],[-.009,.003],[-.009,.041],[.024,.057],[.037,.099]];
    road('cream',route,.004,.003);
    road('ledBlue',route,.0025,.005);
    label('white',local(display,0,.135,.002),'NAVIGATION',.008);
  }
  label('white',local(display,0,-.083,.002),'RAM',.014);
  for (let i=-2;i<=2;i++) {
    const a=local(display,i*.038,-.127,.002);
    mark(i===0?'teal':'blueGrey',a,.034,.031);
    label('cream',local(a,0,0,.001),['PHONE','NAV','HOME','AUDIO','CLIM'][i+2],.005);
  }
  for (const s of sides) {
    const vent=local(centre,s*.16,.023,.03);
    block('iron',vent,.05,.275,.009,.011);
    block('black',local(vent,0,0,.01),.042,.264,.007,.009);
    for (let j=-6;j<=6;j++) block('lead',local(vent,0,j*.019,.016),.036,.007,.008,.002);
    block('alloy',local(vent,0,0,.024),.029,.012,.006,.003);
    for (let j=0;j<6;j++) {
      const a=local(centre,s*.125,.138-j*.039,.03);
      block('lead',a,.026,.033,.009,.006);
      label('white',local(a,0,0,.01),['AUTO','OFF','A/C','MAX','SYNC','REAR'][j],.005);
    }
    const knob=local(centre,s*.128,-.131,.03);
    disc('polish',knob,.021,.018);
    disc('black',local(knob,0,0,.018),.017,.006);
    mark('white',local(knob,0,.011,.025),.002,.006);
  }
  wheel();
  const pivot=axle([-.046,.018,-.123]);
  start('SHIFT',{slot:'GEARSHIFT',at:pivot});
  pipe('iron',[[0,0,0],[-.096,-.002,.015],[-.158,.006,.054]],.012);
  pipe('dash',[[-.13,.002,.034],[-.208,.011,.076]],.023);
  disc('alloy',move(-.183,.007,.092),.014,.003);
  disc('black',move(-.183,.007,.095),.011,.004);
  mark('white',move(-.183,.007,.1),.008,.002);
  start('CONSOLE');
  box('black',0,.767,-.515,.438,.274,.936);
  const deck=top(0,.969,-.512);
  const holes=sides.map(s=>S.circle(.074,pick(40,20,10)).map(([x,y])=>[x+s*.099,y+.05]));
  const outline=roundRect(.444,.939,.039,pick(6,3,1));
  const consoleTop=P.fill(outline,[],[],(x,y)=>deck([x,y,0]),{out:[0,1,0],holes});
  put('dash',consoleTop.map(p=>p.slice(0,3)));
  put('dash',P.strip(outline.map(p=>deck([...p,0])),outline.map(p=>deck([...p,-.069])),
    p=>[p[0],0,p[2]+.512],true));
  block('brown',top(0,.966,-.244),.434,.359,.076,.039);
  seam(top(0,1.043,-.244),.396,.31,.034);
  for (const s of sides) {
    const pad=top(s*.1,.969,-.814);
    block('lead',pad,.174,.235,.009,.021);
    block('rubber',local(pad,0,0,.01),.153,.213,.006,.016);
    const holder=top(s*.099,.97,-.562);
    spin('alloy',holder,[[0,.079],[.006,.079],[.009,.075],[.009,.069],[.006,.066]]);
    spin('glossBlack',holder,[[.006,.066],[.002,.063],[-.057,.061],[-.061,0]]);
    if (!far) for (const angle of [0,120,240]) {
      block('rubber',chain(move(0,.059,-.019),turn('z',angle),holder),.021,.012,.006,.004);
    }
  }
  footwell();
  start('SEATS');
  const seat=(at,w,h,depth)=>{
    block('dash',at,w,h,depth,.053);
    block('brown',local(at,0,0,depth),w*.68,h*.83,.012,.04);
    if (near) for (let i=-2;i<=2;i++) {
      const line=local(at,0,i*h*.15,depth+.013);
      mark('leather',line,w*.58,.003);
    }
    seam(local(at,0,0,depth+.014),w*.61,h*.76,.033);
    for (const k of sides) block('leather',local(at,k*w*.405,0,depth-.029),w*.19,h*.9,.078,.04);
  };
  for (const s of sides) {
    const x=s*.489;
    box('black',x,.733,-.348,.45,.183,.475);
    seat(top(x,.815,-.348),.494,.535,.146);
    const back=chain(turn('x',10),turn('y',180),move(x,1.214,-.096));
    seat(back,.508,.539,.148);
    block('dash',move(x,1.521,-.14),.267,.212,.17,.051);
    for (const k of sides) pipe('chrome',[[x+k*.078,1.46,-.058],[x+k*.078,1.541,-.058]],.009);
  }
  const rear=d.cabRear-.1;
  box('black',0,.72,rear-.233,1.42,.17,.477);
  block('dash',top(0,.787,rear-.235),1.46,.515,.16,.055);
  for (const k of [-1,0,1]) {
    const x=k*.478;
    block('brown',top(x,.947,rear-.263),.439,.458,.01,.035);
    seat(chain(turn('y',180),move(x,1.169,rear)),.468,.47,.135);
    block('dash',move(x,1.476,rear-.163),.235,.169,.137,.042);
    seam(top(x,.958,rear-.263),.409,.425,.035);
  }
  doors();
  lining();
  finish();
  return parts;
};
