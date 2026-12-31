'use strict';

const S = require('../delorean/textures/shapes');
const { spot } = require('../delorean/textures/sheet');
const letters = require('../boss/letters');
const { Shape, add, sub, mul, len, unit, cross, mix, range, circle, roundRect, rounded,
  plate, loft, sheet, tube, curve, move, turn, chain, frame, mirror, RAD, TAU } = S;

// Degrees clockwise from twelve, as seen from the seat. The donor's small
// needles run backwards. The speed limit in the cockpit file is in km/h.
const angles = {
  SPEED: [-135, 232 * 120 * 1.609344 / 193], TACH: [-143.5, 234],
  WATER: [-141, -78], FUEL: [-141, -78], OILT: [-141, -78], OILP: [-141, -78],
  BOOST: [-132, 264], EGT: [-132, 264], DRIVE: [-132, 264]
};
const tilt = -13;
const shift = [.080, .913, -.673];
const axle = chain(turn('x', -20.71), move(.46191, 1.281553, -.71521));
const sides = [-1, 1];
const up = [0, 1, 0], forward = [0, 0, 1];
const top = (x, y, z) => frame([x,y,z], [1,0,0], [0,0,-1]);
const side = (x, y, z) => frame([x,y,z], [0,0,1], up);
const local = (at, x, y, z) => chain(move(x,y,z), at);
const close = line => [...line, line[0]];
const polar = (a, r, z) => [-r*Math.sin(a*RAD), r*Math.cos(a*RAD), z];

// The same part carries several finishes. This keeps its name and its place
// in the mesh even when the small fittings disappear at a distance.
module.exports = truck => ({
  build({ detail = 'near' }) {
    const near = detail === 'near', far = detail === 'far';
    const pick = (a,b,c) => near ? a : far ? c : b;
    const parts = [];
    let model, name, options;
    function finish() {
      if (model) parts.push(S.part(name, 'interior', model, { crease: 48, ...options }));
    }
    function start(label, extra = {}) {
      finish();
      model = new Shape();
      name = 'CAB_' + label;
      options = { slot: 'INTERIOR', ...extra };
    }
    function put(colour, shape) {
      const uv = spot(colour);
      for (const [a,b,c] of shape.t) model.tri(a,b,c,uv(a),uv(b),uv(c));
    }
    const corners = pick(4,1,1);
    const rect = (w,h,r) => far ? [[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]]
      : roundRect(w,h,r,corners);
    const block = (colour, at, w,h,d,r=.006) => put(colour, plate(rect(w,h,r),d,
      { place:at, bevel:near ? Math.min(r*.45,d*.35) : 0 }));
    const box = (colour,x,y,z,w,h,d) => put(colour,S.box(w,h,d,{place:move(x,y,z)}));
    const pipe = (colour, points, radius, seg = pick(12,7,4), closed = false) =>
      put(colour, tube(points, radius, {seg,closed}));
    const spin = (colour, at, profile, n=pick(32,14,8)) =>
      put(colour, S.lathe(profile,n).map(([z,x,y]) => at([x,y,z])));
    const disc = (colour,at,r,h,n) => spin(colour,at,[[0,r],[h,r],[h,0]],n);
    const face = (colour,at,outline) => {
      const shape = new Shape();
      for (const ids of S.triangles(outline)) shape.tri(...ids.map(i => at([...outline[i],0])));
      put(colour,shape);
    };
    const mark = (colour,at,w,h) => face(colour,at,rect(w,h,0));
    const label = (colour,at,words,height,wide=1) => {
      if (far) return;
      const shape = new Shape();
      for (const g of letters.text(words,{height,detail:'far',bold:.86,wide})) {
        const {points,triangles} = letters.cutFlat(g.outer,g.holes);
        for (const ids of triangles) shape.tri(...ids.map(i => at([-points[i][0],points[i][1],0])));
      }
      put(colour,shape.flip());
    };
    const stitch = (line,normal,pitch=.009) => {
      if (far) return;
      const shape = new Shape();
      let next = pitch/2;
      for (let i=1;i<line.length;i++) {
        const a=line[i-1], b=line[i], length=len(sub(b,a)), direction=unit(sub(b,a));
        const n = typeof normal === 'function' ? normal(a) : normal;
        const across = mul(unit(cross(n,direction)),.00085);
        const half = mul(direction,pitch*.32);
        for (;next<length;next+=pitch) {
          const p=add(mix(a,b,next/length),mul(unit(n),.0015));
          const l=sub(p,half), r=add(p,half);
          shape.quad(sub(l,across),sub(r,across),add(r,across),add(l,across));
        }
        next-=length;
      }
      put(truck.cabin === 'hd2026' ? 'cream' : 'red',shape);
    };
    const seam = (at,w,h,r) => stitch(close(roundRect(w,h,r,6)).map(p=>at([...p,0])),
      sub(at([0,0,1]),at([0,0,0])));
    const bolt = (at,r=.005) => {
      if (far) return;
      disc('alloy',at,r,.004,6);
      if (near) face('dark',local(at,0,0,.0042),circle(r*.48,6));
    };
    const {dims:d} = truck;
    const front = d.front + 1.4;
    const dash = (x,y,z) => move(x,y,front+z);
    const panel = chain(turn('x',tilt),dash(.462,1.452,-.493));
    const centre = chain(turn('x',-9),dash(0,1.158,-.417));

    function instruments() {
      start('CLUSTER');
      // The wheel and the foreground cut off the old cluster. The two
      // large faces now sit in the gap above the rim, below the bonnet.
      const outline = roundRect(.337,.115,.038,pick(5,2,1));
      put('black',plate(outline,.045,{place:local(panel,0,0,-.047),bevel:.008}));
      const brow = [[-.174,-.055],[-.176,.015],[-.155,.052],[-.125,.057],[0,.058],
        [.125,.057],[.155,.052],[.176,.015],[.174,-.055]];
      const arch = (z,k) => curve(brow,pick(5,2,1)).map(([x,y])=>panel([x*k,y*k,z]));
      put('dash',loft([arch(-.18,1.04),arch(.019,1),arch(.026,.99),arch(.026,.962),
        arch(-.003,.96)],{closed:false}).facing(p=>[p[0]-.462,p[1]-1.26,0]));
      if (!far) {
        put('trim',loft([arch(.027,.98),arch(.027,.968)],{closed:false}).facing(forward));
        stitch(arch(.012,1.012),p=>[p[0]-.462,p[1]-1.26,0]);
      }
      block('glossBlack',local(panel,0,-.011,0),.096,.029,.006,.005);
      block('screen',local(panel,0,-.011,.007),.090,.024,.004,.004);
      if (!far) {
        label('white',local(panel,0,-.006,.012),'COMPOUND',.007);
        label('ledRed',local(panel,0,-.016,.012),'CUMMINS',.008);
      }
      const main = [
        ['SPEED',.110,'MPH',120,20,5],['TACH',-.110,'RPM',7,1,.2]
      ];
      for (const [id,x,title,max,major,minor] of main) {
        dial(id,local(panel,x,0,0),.049,title,max,major,minor);
      }
      for (const [id,x,y,title,ends] of [
        ['WATER',.041,.019,'TEMP',['0','120']],['FUEL',.014,.019,'FUEL',['E','F']],
        ['OILT',-.014,.019,'OIL T',['0','150']],['OILP',-.041,.019,'PSI',['0','80']]
      ]) dial(id,local(panel,x,y,0),.0125,title,4,4,1,ends);
    }

    function dial(id,at,r,title,max,major,minor,ends,reading) {
      const pod = reading !== undefined, small = !!ends;
      if (!pod) start('DIAL_'+id);
      const [zero,sweep] = angles[id];
      const n = small ? pick(24,9,6) : pick(56,20,10);
      const ink = pod ? 'black' : 'white';
      const angle = v => zero+sweep*v/max;
      const scale = r*.89;
      const rim = far ? [[0,r],[.012,r],[.012,scale]] :
        [[0,r],[.011,r],[.015,r*.96],[.015,r*.91],[.011,scale]];
      spin('steel',at,rim,n);
      spin(pod?'enamel':'glossBlack',at,[[.011,scale],[.004,scale],[.004,0]],n);
      if (!far) {
        if (!small) {
          spin('chrome',at,[[.015,r*.948],[.016,r*.94],[.016,r*.92],[.015,r*.912]],n);
          spin('iron',at,[[.011,scale],[.007,scale*.985],[.006,scale*.968]],n);
        }
        const tick = (a,lo,hi,width,colour) => {
          const pt = (l,x) => chain(move(x,l,.005),turn('z',a),at)([0,0,0]);
          put(colour,new Shape().quad(pt(lo,-width),pt(hi,-width),pt(hi,width),pt(lo,width)).facing(sub(at([0,0,1]),at([0,0,0]))));
        };
        const count = Math.round(max/minor);
        for (let i=0;i<=count;i++) {
          const v=i*minor, big=i%Math.round(major/minor)===0;
          if (!big && !near && !small && i%2) continue;
          const a=angle(v), red=id==='TACH' && v>=4;
          tick(a,scale*(big?.82:.91),scale*.966,scale*(big?.012:.006),red?'ledRed':ink);
          if (big && (near || !pod && !small)) {
            const word=ends ? ends[i?1:0] : String(v);
            const [x,y]=polar(a,scale*(small?.6:.694));
            const size = small ? .17 : pod ? .126 : id==='SPEED' ? .129 : .17;
            label(ink,local(at,x,y,.005),word,scale*size,word.length>2?.8:.94);
          }
        }
        if (id==='TACH') {
          const rows=range(25,i=>[.965,.996].map(k=>at(polar(angle(4+i*3/24),scale*k,.007))));
          put('ledRed',sheet(rows,{out:forward}));
        }
        if (!small) {
          label(ink,local(at,0,-scale*.4,.005),title,scale*(pod?.12:.14));
          if (id==='TACH') label('white',local(at,0,-scale*.60,.005),'X1000',.004);
          if (id==='EGT') label('black',local(at,0,-scale*.59,.005),'X100 F',.003);
          if (!pod) {
            spin('blueGrey',at,[[.005,scale*.575],[.005,scale*.562]],n);
            if (near) for (let i=0;i<max/minor;i++)
              tick(angle((i+.5)*minor),scale*.935,scale*.962,scale*.0035,'blueGrey');
          }
        } else if (near) label(ink,local(at,0,scale*.46,.005),title,.0027);
      }
      const point = r*.83, base = r*.19, w = r*.024;
      const pointer = plate([[-w,-base],[w,-base],[w,0],[w*.34,point],[-w*.34,point],[-w,0]],.002,
        {place:turn('z',angle(reading||0))});
      const pivot = local(at,0,0,.009);
      if (!pod) start(id,{slot:'NEEDLE_'+id,at:pivot([0,0,0]),tilt});
      const place = pod ? pivot : p=>p;
      put('ledRed',pointer.map(place));
      disc('black',place,r*.115,.005,pick(16,8,5));
      if (near) {
        spin('steel',place,[[.004,r*.1],[.006,r*.09],[.006,r*.066]],16);
        disc('glossBlack',local(place,0,0,.005),r*.065,.001,16);
      }
    }

    function dashboard() {
      start('DASH');
      const pad = [
        [-.94,1.34],[-.84,1.384],[-.65,1.39],[-.565,1.386],[-.52,1.37],
        [-.502,1.344],[-.502,1.295],[-.511,1.27],[-.515,1.065],[-.54,.989],
        [-.76,.978],[-.94,1.01]
      ];
      // The ends sweep back with the glass. The front edge rounds over the
      // trim strip, leaving the instrument hood above the rest of the pad.
      const half = far ? [0,.2,.48,.57,.74,.87] : [0,.2,.48,.57,.62,.66,.7,.74,.78,.82,.87];
      const xs = [...half.slice(1).reverse().map(x=>-x),...half];
      const sweep = x => .245*S.smooth(.57,.87,Math.abs(x));
      const profile = curve(pad,pick(3,1,1),true);
      const rows = xs.map(x=>profile.map(([z,y])=>{
        const k = Math.abs(x)/.87;
        return [x,y-.024*k**4,front+z+sweep(x)];
      }));
      put('dash',loft(rows));
      const line = (y,z) => xs.map(x=>[x,y-.024*(x/.87)**4,front+z+sweep(x)]);
      if (!far) {
        for (const y of [1.328,1.336]) stitch(line(y,-.502),forward);
        for (const s of sides) {
          const strip = (low,high,z) => xs.filter(x=>x>=.2 && x<=.82).map(x=>
            [low,high].map(y=>[s*x,y-.024*(x/.87)**4,front+z+sweep(x)]));
          put('glossBlack',sheet(strip(1.238,1.264,-.509),{out:forward,thick:.007}));
          put('chrome',sheet(strip(1.25,1.255,-.505),{out:forward,thick:.004}));
        }
      }
      for (const s of sides) {
        const at = chain(turn('y',-s*46),dash(s*.766,1.23,-.516+sweep(.766)));
        vent(at,.105,.168,true);
        if (near) {
          const defrost=top(s*.46,1.392,front-.73);
          block('grille',defrost,.45,.044,.004,.017);
          for (let i=-14;i<=14;i++) mark('trim',local(defrost,i*.014,0,.005),.003,.029);
        }
      }
      const glove = dash(-.483,1.124,-.44);
      block('black',glove,.436,.215,.027,.032);
      block('dash',local(glove,0,0,.03),.414,.194,.018,.024);
      block('glossBlack',local(glove,0,.047,.049),.103,.033,.006,.009);
      block('polish',local(glove,0,.053,.056),.085,.012,.006,.005);
      seam(local(glove,0,0,.049),.388,.168,.02);
      const knee = dash(.46,1.091,-.46);
      block('black',knee,.46,.177,.064,.022);
      if (!far) {
        const knob = dash(.739,1.074,-.357);
        disc('glossBlack',knob,.033,.012);
        disc('alloy',local(knob,0,0,.013),.024,.016);
        block('black',local(knob,0,0,.03),.016,.038,.006,.006);
        label('white',local(knob,0,.042,0),'AUTO',.006);
        const start = dash(.218,1.141,-.417);
        disc('polish',start,.023,.009);
        disc('black',local(start,0,0,.009),.019,.005);
        label('white',local(start,0,.005,.015),'START',.005);
        label('ledRed',local(start,0,-.004,.015),'STOP',.005);
      }
    }

    function vent(at,w,h,outer=false) {
      const depth=outer?.012:.019;
      block('black',local(at,0,0,-.012),w+.008,h+.008,depth+.012,.018);
      block('chrome',local(at,0,0,depth),w,h,.004,.016);
      block('glossBlack',local(at,0,0,depth+.004),w-.006,h-.006,.004,.014);
      block('dark',local(at,0,0,depth+.008),w-.019,h-.019,.003,.01);
      if (far) return;
      const n=near?10:4;
      for (let i=0;i<n;i++) {
        const y=(i-(n-1)/2)*(h-.041)/n;
        const slat=chain(turn('x',-20),move(0,y,depth+.014),at);
        put('lead',S.box(w-.028,.003,.012,{place:slat}));
      }
      block('steel',local(at,0,0,depth+.02),.035,.014,.006,.004);
      if (near) block('black',local(at,0,0,depth+.027),.024,.009,.003,.003);
    }

    function centreStack() {
      start('STACK');
      const shield = rounded([[-.195,.207,.04],[.195,.207,.04],[.19,-.074,.016],
        [.13,-.203,.034],[0,-.218,.02],[-.13,-.203,.034],[-.19,-.074,.016]],pick(5,2,1));
      const shell = (colour,scale,z,depth) => put(colour,plate(shield.map(([x,y])=>[x*scale,y*scale]),depth,
        {place:local(centre,0,0,z),bevel:far?0:.004}));
      shell('dash',1.03,-.025,.093);
      shell('black',1.015,.068,.01);
      shell('chrome',1,.078,.005);
      shell('glossBlack',.983,.083,.01);
      if (!far) {
        const border = (k,z) => close(shield).map(([x,y])=>centre([x*k,y*k,z]));
        put('black',sheet([border(.985,.084),border(.966,.095),border(.936,.096)],{out:forward}));
      }
      for (const s of sides) {
        vent(local(centre,s*.141,.037,.095),.066,.231);
        block('black',local(centre,s*.102,-.103,.095),.028,.102,.008,.006);
        if (near) for (const y of [-.14,-.119,-.098,-.077])
          mark(y<-.1?'ledBlue':'ledRed',local(centre,s*.102,y,.104),.01,.003);
        const knob=local(centre,s*.102,-.163,.097);
        disc('alloy',knob,.025,.017);
        disc('black',local(knob,0,0,.017),.021,.006);
        label('white',local(knob,0,0,.024),s>0?'VOL':'TUNE',.006);
        if (near) for (let i=0;i<40;i++)
          mark('black',chain(move(0,.025,.01),turn('z',i*9),knob),.001,.003);
      }
      block('black',local(centre,0,.012,.096),.201,.279,.006,.01);
      const display = local(centre,0,.012,.104);
      block('screen',display,.183,.245,.004,.004);
      if (!far) screen(local(display,0,0,.005));
      for (const s of sides) {
        for (let i=0;i<3;i++) {
          const b=local(centre,s*(.046+.035*i),.177,.095);
          block('black',b,.031,.028,.005,.004);
          if (near) label('white',local(b,0,0,.006),(s>0?['OFF','A/C','AUTO']:['SYNC','MAX','REAR'])[i],.005);
        }
      }
      block('red',local(centre,0,.177,.095),.041,.029,.006,.005);
      face('white',local(centre,0,.177,.102),[[-.009,-.006],[.009,-.006],[0,.009]]);
      face('red',local(centre,0,.177,.103),[[-.005,-.004],[.005,-.004],[0,.005]]);
      for (let i=-2;i<=2;i++) {
        const b=local(centre,i*.029,-.165,.095);
        block('black',b,.025,.031,.007,.004);
        if (!far) mark('ledAmber',local(b,0,.009,.008),.011,.002);
        if (near) label('white',local(b,0,-.004,.008),['TOW','ESC','OFF','P','4X4'][i+2],.005);
      }
    }

    function screen(at) {
      const line = (colour,points,width,z) => {
        const strokes=new Shape();
        for (let i=1;i<points.length;i++) {
          const a=[...points[i-1],z],b=[...points[i],z];
          const v=mul(unit(cross(sub(b,a),forward)),width/2);
          strokes.quad(sub(a,v),sub(b,v),add(b,v),add(a,v));
        }
        put(colour,strokes.map(at).flip());
      };
      mark('navy',local(at,0,.035,0),.177,.137);
      mark('black',local(at,0,.112,0),.177,.017);
      label('white',local(at,0,.112,.001),'6.7 L  CUMMINS',.008);
      // A fixed drawing of the two stages of the intake.
      if (near) for (let i=-4;i<=4;i++) {
        line('blueGrey',[[i*.019,-.032],[i*.019+.005,.097]],.001,.001);
        line('blueGrey',[[-.086,.03+i*.014],[.086,.026+i*.014]],.001,.001);
      }
      const pipe = [[.06,.052],[.06,.083],[-.043,.083],[-.043,.046]];
      line('ledRed',pipe,.007,.002);
      for (const [x,r] of [[.04,.029],[-.043,.021]]) {
        const turbo = local(at,x,.032,.003);
        face('alloy',turbo,circle(r,32));
        face('black',local(turbo,0,0,.001),circle(r*.76,32));
        for (let i=0;i<9;i++) {
          const blade = chain(turn('z',i*40),local(turbo,0,0,.002));
          face('steel',blade,[[0,0],[r*.32,r*.61],[0,r*.69]]);
        }
        face('white',local(turbo,0,0,.003),circle(r*.17,12));
      }
      label('white',local(at,.04,-.012,.003),'S480',.008);
      label('white',local(at,-.043,-.012,.003),'S363',.008);
      mark('black',local(at,0,-.062,0),.177,.049);
      label('white',local(at,0,-.054,.001),'COMPOUND',.011);
      label('blueGrey',local(at,0,-.073,.001),'TURBO DIESEL',.006);
      for (let i=-2;i<=2;i++) {
        const b=local(at,i*.035,-.104,0);
        mark(i===0?'teal':'navy',b,.033,.027);
        if (near) label('white',local(b,0,0,.001),['PHONE','NAV','HOME','AUDIO','CLIM'][i+2],.005);
      }
    }

    function wheel() {
      start('WHEEL',{slot:'STEERINGWHEEL',crease:65});
      const n=pick(96,40,20), m=pick(16,8,5);
      const rim = (a,t) => {
        const thumb = S.smooth(.25,.6,Math.sin(a))*S.smooth(.45,.85,Math.abs(Math.cos(a)));
        const r=.1765+Math.cos(t)*.0185-.007*thumb*(1-Math.cos(t));
        return [r*Math.cos(a),r*Math.sin(a),.021*Math.sin(t)];
      };
      put('dash',loft(range(n,i=>range(m,j=>rim(i*TAU/n,j*TAU/m))),{wrap:true}));
      if (!far) {
        const seam = range(n,i=>rim(i*TAU/n,2.23));
        stitch(close(seam),p=>[-p[0],-p[1],.22],.009);
        if (near) for (const a of [0,Math.PI,Math.PI*1.5]) {
          const line=range(16,i=>rim(a,i*TAU/16));
          pipe('black',line,.0018,6,true);
        }
      }
      for (const s of sides) {
        const spoke = [[.05,-.034],[.151,-.029],[.169,-.009],[.162,.028],[.11,.049],[.055,.043]];
        const lower = [[.021,-.049],[.06,-.05],[.119,-.12],[.088,-.146],[.039,-.099]];
        const faceAt=chain(S.scale(s,1,1),move(0,0,-.022));
        for (const outline of [spoke,lower]) {
          const edge = S.ccw(outline);
          put('black',plate(edge,.039,{place:faceAt,bevel:far?0:.005}));
          if (!far) {
            put('steel',plate(S.inset(edge,.006),.004,
              {place:local(faceAt,0,0,.04),bevel:near?.001:0}));
            put('glossBlack',plate(S.inset(edge,.009),.004,
              {place:local(faceAt,0,0,.044),bevel:near?.001:0}));
          }
        }
        const key=chain(S.scale(s,1,1),move(0,0,.025));
        block('black',local(key,.111,.008,0),.066,.053,.004,.012);
        if (!far) {
          for (let i=-1;i<=1;i++) {
            const b=move(s*.11,.008+i*.016,.029);
            block('rubber',b,.051,.014,.003,.005);
            if (near) label('white',local(b,0,0,.005),s>0?['BACK','OK','MENU'][i+1]:['SET','CANCEL','RES'][i+1],.006);
          }
          mark('steel',chain(turn('z',42),local(key,.071,-.089,-.001)),.003,.049);
        }
      }
      const hub = rounded([[-.091,.042,.036],[-.069,-.048,.024],[0,-.082,.044],
        [.069,-.048,.024],[.091,.042,.036],[0,.07,.04]],pick(6,3,1));
      put('black',plate(hub,.071,{place:move(0,0,-.037),bevel:far?.007:.014,steps:near?3:1}));
      if (!far) {
        put('lead',plate(S.inset(S.ccw(hub),.017),.009,{place:move(0,0,.034),bevel:.004}));
        const medallion=move(0,.003,.044);
        spin('alloy',medallion,[[0,.031],[.004,.03],[.005,.026],[.005,.024]]);
        disc('glossBlack',medallion,.025,.003);
        label('alloy',local(medallion,0,0,.004),'3500',.011);
        if (near) label('trim',move(0,-.047,.044),'AIRBAG',.004);
      }
      start('COLUMN');
      spin('black',axle,[[-.35,.034],[-.205,.034],[-.18,.047],[-.08,.052],[-.045,.036],[-.025,.036]]);
      if (!far) {
        spin('shell',axle,[[-.09,.052],[-.076,.054],[-.073,.05]]);
        for (const s of sides) {
          const stalk = [[s*.035,0,-.11],[s*.102,.014,-.106],[s*.16,.016,-.089]];
          pipe('black',stalk.map(axle),.007);
          pipe('lead',[[s*.135,.016,-.096],[s*.188,.018,-.081]].map(axle),.013);
          if (near) pipe('alloy',[[s*.158,.017,-.09],[s*.162,.017,-.089]].map(axle),.014);
        }
      }
    }

    function consoleBox() {
      start('CONSOLE');
      const base=front-.293, rear=front+.57;
      box('black',0,.8,(base+rear)/2,.405,.33,rear-base);
      block('dash',top(0,.955,front+.19),.442,.78,.038,.033);
      const lid=top(0,.993,front+.382);
      block('black',lid,.41,.356,.015,.04);
      block('dash',local(lid,0,0,.016),.4,.346,.068,.04);
      if (!far) {
        for (const d of [.022,.03]) seam(local(lid,0,0,.085),.4-d,.346-d,.032);
        block('alloy',local(lid,0,.169,.023),.087,.014,.014,.006);
        const tray=top(-.101,.994,front+.076);
        block('glossBlack',tray,.189,.196,.009,.024);
        for (const y of [-.047,.047]) {
          const cup=local(tray,0,y,.01);
          spin('chrome',cup,[[0,.045],[.005,.045],[.006,.042],[.006,.038]]);
          disc('dark',cup,.039,.003);
          if (near) for (const a of [0,120,240])
            block('rubber',chain(move(0,.037,.003),turn('z',a),cup),.018,.009,.006,.003);
        }
        const toggles=top(0,.994,front-.157);
        block('glossBlack',toggles,.372,.075,.012,.009);
        for (let i=-3;i<=3;i++) {
          const at=local(toggles,i*.048,0,.013);
          disc('steel',at,.013,.006,6);
          pipe('chrome',[[0,0,.005],[0,.006,.028]].map(at),.003);
          disc(i===3?'ledRed':'black',local(at,0,.006,.026),.005,.009,10);
          mark(i===3?'ledRed':'ledAmber',local(at,0,.023,0),.011,.003);
          if (near) label('white',local(at,0,-.023,0),['FAN','PUMP','AUX','LED','AIR','LOCK','ARM'][i+3],.006);
        }
      }
      const boot=top(shift[0],.991,shift[2]);
      block('alloy',boot,.16,.161,.008,.028);
      const folds=far?[[0,.069],[.059,.017]]:[[0,.069],[.012,.065],[.021,.049],
        [.03,.053],[.04,.034],[.049,.038],[.059,.017]];
      put('black',loft(folds.map(([z,r])=>circle(r,pick(32,12,6)).map(p=>boot([...p,z+.007]))),{caps:false}));
      if (near) for (const x of [-.061,.061]) for (const y of [-.063,.063]) bolt(local(boot,x,y,.008));
      const brake=top(.161,.993,front+.102);
      block('iron',brake,.068,.137,.04,.009);
      const handle=[[.16,.994,front+.107],[.164,1.173,front+.077],[.19,1.326,front+.055]];
      pipe('alloy',handle,.011);
      pipe('black',[[.172,1.22,front+.07],handle[2]],.019);
      if (!far) {
        pipe('red',[[.172,1.22,front+.07],[.174,1.23,front+.068]],.021);
        const master=side(.16,1.022,front+.108);
        disc('steel',master,.021,.079);
        disc('black',local(master,0,0,.079),.022,.009);
        bolt(move(.178,1.025,front+.117),.01);
      }
      start('SHIFT',{slot:'GEARSHIFT',at:shift});
      const stick=[[0,-.012,0],[0,.146,0],[-.02,.22,.024],[-.035,.359,.043]];
      pipe('chrome',curve(stick,pick(4,2,1)),.009);
      const ball=top(-.035,.359,.043);
      disc('alloy',local(ball,0,0,-.046),.015,.024);
      const steps=pick(12,6,4);
      spin('glossBlack',ball,range(steps+1,i=>[-.033*Math.cos(i*Math.PI/steps),.033*Math.sin(i*Math.PI/steps)]),pick(28,14,8));
      if (near) {
        const cap=local(ball,0,0,.033);
        disc('chrome',local(cap,0,0,-.005),.017,.005);
        disc('black',cap,.014,.001);
        label('white',local(cap,0,.005,.002),'1 3 5',.004);
        label('white',local(cap,0,-.005,.002),'2 4 6',.004);
      }
    }

    function footwell() {
      start('FLOOR');
      const rear = d.cabRear-.025;
      box('carpet',0,d.floor-.014,(rear+d.cowl+.11)/2,1.78,.03,rear-d.cowl-.11);
      box('black',0,.836,d.cowl+.118,1.72,.419,.025);
      for (const s of sides) {
        const mat=top(s*.493,d.floor+.002,front-.54);
        block('rubber',mat,.526,.66,.012,.045);
        if (near) {
          seam(local(mat,0,0,.013),.503,.636,.036);
          for (let i=-10;i<=10;i++) mark('lead',local(mat,0,i*.026,.013),.43,.004);
        }
      }
      for (const [x,h,w] of [[.298,.174,.062],[.455,.083,.11],[.626,.081,.09]]) {
        const z=front-.614;
        const at=chain(turn('x',-28),move(x,.824,z));
        pipe('iron',[[x,.829,z],[x,.984,z-.083],[x,1.083,z-.155]],.013);
        block('alloy',at,w,h,.014,.012);
        if (!far) {
          for (let i=0;i<(h>.1?8:4);i++) {
            const y=(i+.5)*.018-h*.5;
            mark('rubber',local(at,0,y,.015),w-.016,.008);
          }
        }
      }
    }

    function seats() {
      start('SEATS');
      const rail=front+.29, rear=d.cabRear-.06;
      const bolster = (at,w,h,depth) => {
        // The side pads rise towards the middle and roll over at the ends.
        const rows = [[0,1],[.34,1],[.68,.96],[.89,.84],[.98,.65],[1,.48]];
        const layers = near ? rows : [rows[0],rows[3],rows[5]];
        const form = layers.map(([z,k])=>roundRect(w*k,h-.042*(1-k),w*k*.44,near?5:1)
          .map(p=>at([...p,z*depth])));
        put('dash',loft(form));
        const edge = close(form.at(-2));
        stitch(edge,sub(at([0,0,1]),at([0,0,0])));
        if (near) {
          const binding = close(form[2]);
          pipe('black',binding.slice(0,-1),.002,6,true);
        }
      };
      for (const s of sides) {
        const x=s*.489;
        box('black',x,.737,rail,.443,.19,.474);
        for (const k of sides) box('iron',x+k*.16,.679,rail,.049,.089,.52);
        const bottom=top(x,.831,rail);
        const back=chain(turn('x',10),turn('y',180),move(x,1.227,rail+.235));
        const head=chain(turn('x',10),turn('y',180),move(x,1.623,rail+.305));
        block('dash',bottom,.5,.54,.147,.084);
        block('dash',back,.514,.55,.159,.09);
        block('dash',head,.295,.207,.135,.068);
        if (!far) {
          for (const k of sides) {
            pipe('chrome',[[k*.086,-.1,.059],[k*.086,-.168,.059]].map(head),.009);
            bolster(local(bottom,k*.193,0,.1),.117,.491,.076);
            bolster(local(back,k*.191,-.008,.121),.122,.472,.091);
            if (near) {
              const collar=local(head,k*.086,-.149,.06);
              pipe('black',[collar([0,-.005,0]),collar([0,.011,0])],.016);
            }
          }
          for (const [at,h] of [[bottom,.147],[back,.159]]) {
            block('black',local(at,0,0,h),.272,.466,.013,.041);
            seam(local(at,0,0,h+.014),.249,.439,.03);
            if (near) for (let i=-3;i<=3;i++) {
              block('cloth',local(at,0,i*.06,h+.014),.227,.055,.009,.017);
              stitch([[-.09,i*.06,h+.024],[.09,i*.06,h+.024]].map(at),sub(at([0,0,1]),at([0,0,0])));
            }
          }
          seam(local(head,0,0,.136),.258,.165,.053);
          if (near) {
            const border = roundRect(.276,.187,.057,7).map(p=>head([...p,.117]));
            pipe('black',border,.0024,6,true);
            label('trim',local(head,0,.01,.136),'3500',.019);
            for (const k of sides) {
              const row=local(head,0,.01+k*.018,.136);
              mark('red',row,.073,.0014);
            }
          }
          block('black',side(s*.723,.81,rail),.259,.055,.014,.018);
          if (near) {
            block('alloy',side(s*.739,.81,rail),.086,.015,.007,.006);
            disc('alloy',side(s*.739,.81,rail+.093),.014,.008);
          }
        }
        for (const k of sides) {
          const h=local(back,k*.073,.169,.184);
          if (!far) {
            block('glossBlack',h,.081,.041,.01,.017);
            block('dark',local(h,0,0,.011),.067,.028,.005,.013);
            if (near) {
              const frame = roundRect(.075,.035,.014,5).map(p=>h([...p,.01]));
              pipe('steel',frame,.0016,6,true);
            }
          }
          const path=[
            [x-k*.073,1.386,rail+.415],h([0,0,.017]),back([k*.073,.119,.205]),
            back([k*.062,-.148,.201]),back([k*.056,-.188,.215]),
            [x-k*.05,1.024,rail-.074],[x-k*.044,1.009,rail-.131]
          ];
          put('red',tube(path,1,{section:[[-.002,-.026],[.002,-.026],[.002,.026],[-.002,.026]],up:[1,0,0]}));
          if (!far) {
            const buckle=local(back,k*.067,-.039,.208);
            block('iron',buckle,.064,.05,.008,.006);
            for (const y of [-.012,.012]) mark('alloy',local(buckle,0,y,.009),.059,.006);
            const lap=top(x+k*.118,1.001,rail-.119);
            block('red',lap,.146,.052,.005,.011);
            block('steel',local(lap,-k*.07,0,.005),.035,.043,.005,.006);
            if (near) {
              for (const offset of [-.021,.021]) {
                const line=path.slice(1).map(p=>add(p,[offset,0,-.003]));
                pipe('rimRed',line,.0012,5);
                mark('rimRed',local(lap,0,offset,.006),.126,.0015);
              }
              const tag=local(back,k*.072,.076,.208);
              block('black',tag,.042,.064,.003,.004);
              label('white',local(tag,0,.009,.004),'3500',.008);
              mark('red',local(tag,0,-.004,.004),.033,.002);
              label('white',local(tag,0,-.014,.004),'DIESEL',.005);
            }
          }
        }
        if (!far) {
          const latch=top(x,1.002,rail-.122);
          disc('glossBlack',latch,.03,.019);
          spin('steel',latch,[[.015,.031],[.02,.03],[.022,.027],[.022,.022]]);
          disc('black',local(latch,0,0,.019),.022,.003);
          if (near) {
            disc('red',local(latch,0,0,.023),.012,.003);
            for (const a of [45,135,225,315])
              bolt(chain(move(0,.025,.022),turn('z',a),latch),.002);
          }
        }
      }
      if (d.doors.length>1) {
        const depth = Math.min(.52,rear-rail-.464);
        const cushion=top(0,.761,rear-depth/2);
        block('dash',cushion,1.464,depth,.17,.057);
        box('black',0,.714,rear-depth/2,1.395,.161,depth-.05);
        for (const k of [-1,0,1]) {
          const x=k*.483;
          const back=chain(turn('y',180),move(x,1.151,rear-.014));
          block('dash',back,.469,.49,.135,.05);
          if (!far) {
            block('black',local(back,0,0,.136),.338,.432,.02,.052);
            seam(local(back,0,0,.157),.307,.401,.042);
            seam(local(cushion,x,0,.171),.434,depth-.046,.04);
          }
          if (k) {
            block('dash',move(x,1.467,rear-.14),.23,.158,.126,.046);
            if (!far) seam(chain(turn('y',180),move(x,1.467,rear-.141)),.193,.123,.035);
          }
        }
      }
      start('ROLL_BAR');
      const z=rail+.405;
      const hoop=[[.728,.64,z],[.728,1.35,z],[.688,1.757,z],[.637,1.84,z],
        [.536,1.871,z],[0,1.889,z]];
      pipe('shell',curve([...hoop,...hoop.slice(0,-1).reverse().map(mirror)],pick(4,2,1)),.024);
      pipe('shell',[[-.724,1.386,z],[.724,1.386,z]],.022);
      for (const s of sides) {
        block('iron',top(s*.724,.633,z),.106,.124,.014,.012);
        if (!far) for (const x of [-.032,.032]) for (const dz of [-.042,.042]) bolt(top(s*.724+x,.647,z+dz),.007);
      }
    }

    function doors() {
      start('DOORS');
      for (const s of sides) {
        const flip = s===1?p=>p:mirror;
        const limits=[d.door,...d.doors];
        for (let i=1;i<limits.length;i++) {
          const a=limits[i-1]+.009,b=limits[i]-.009,mid=(a+b)/2,span=b-a;
          const wall=chain(side(.902,1.07,mid),flip);
          const section=[[.63,.929],[.76,.925],[1.01,.928],[1.25,.914],[1.36,.889],
            [1.392,.886],[1.413,.906],[1.414,.918],[1.38,.925],[1.02,.967],[.634,.959]];
          const rows=[a,b].map(z=>section.map(([y,x])=>flip([Math.min(x,truck.side(y,z)-.026),y,z])));
          put('dash',loft(rows));
          const trim=local(wall,0,.228,0);
          block('alloy',trim,span-.062,.027,.018,.009);
          const grip=local(wall,-span*.22,.147,0);
          block('glossBlack',grip,.161,.069,.024,.018);
          block('polish',local(grip,.003,0,.024),.116,.022,.018,.009);
          const pad=local(wall,.02,.012,.005);
          block('black',pad,span*.78,.129,.083,.036);
          block('dash',local(pad,0,.035,.059),span*.73,.062,.055,.025);
          const speaker=local(wall,-span*.29,-.236,0);
          disc('black',speaker,.138,.014,pick(40,16,8));
          if (!far) {
            seam(local(pad,0,.035,.115),span*.7,.047,.02);
            stitch([[.884,1.38,a+.018],[.884,1.38,b-.018]].map(flip),[-s,0,0]);
            block('lead',local(wall,0,-.125,.013),span*.61,.09,.04,.02);
            block('glossBlack',local(wall,0,-.122,.054),span*.54,.048,.008,.014);
            const grille=local(speaker,0,0,.015);
            spin('alloy',grille,[[0,.13],[.005,.128],[.005,.119],[0,.117]]);
            disc('grille',grille,.118,.003);
            if (near) for (let j=-15;j<=15;j++) {
              const y=j*.0074;
              mark('trim',local(grille,0,y,.004),2*Math.sqrt(.116**2-y*y),.0015);
            }
            const switchPanel=chain(turn('x',-90),local(pad,-span*.219,.067,.058));
            block('glossBlack',switchPanel,.153,.075,.008,.011);
            for (const x of [-.046,0,.046]) block('black',local(switchPanel,x,0,.008),.031,.045,.01,.005);
          }
        }
      }
    }

    function lining() {
      start('LINING');
      const roof=range(pick(12,6,3),i=>{
        const z=S.lerp(d.header+.08,truck.wall(1.9)-.026,i/(pick(12,6,3)-1));
        return range(pick(17,9,5),j=>{
          const x=S.lerp(-.725,.725,j/(pick(17,9,5)-1));
          return [x,truck.roof(x,z)-.025,z];
        });
      });
      put('cloth',sheet(roof,{out:[0,-1,0],thick:.008}));
      const wall=(x,y)=>[x,y,truck.wall(y)-.025];
      const panel = (a,b,low,high) => {
        const rows=range(pick(9,5,3),i=>[a,b].map(x=>wall(x,S.lerp(low,high,i/(pick(9,5,3)-1)))));
        put('black',sheet(rows,{out:[0,0,-1],thick:.009}));
      };
      panel(-.9,.9,d.floor,1.416);
      panel(-.7,.7,1.845,1.892);
      for (const s of sides) {
        panel(s*.556,s*.75,1.42,1.85);
        const pillar = range(pick(10,5,3),i=>{
          const t=i/(pick(10,5,3)-1);
          const [x,y,z]=truck.screen(s*S.lerp(truck.footX,truck.topX,t),t);
          return [s*(Math.abs(x)-.056),y-.016,z+.075];
        });
        const post = (path,r) => pipe('lead',path,r,pick(10,6,4));
        post(pillar,.032);
        const [a,b]=[mix(pillar[0],pillar.at(-1),s>0?.62:.29),mix(pillar[0],pillar.at(-1),s>0?.95:.78)];
        const handle=[a,add(a,[-s*.022,.005,.066]),add(b,[-s*.022,.005,.066]),b];
        pipe('dash',curve(handle,pick(5,2,1)),.016);
        if (near) for (const end of [a,b]) {
          const mount=add(end,[-s*.012,.003,.036]);
          pipe('black',[end,mount],.021);
          pipe('steel',[mount,add(mount,[-s*.003,0,.006])],.018);
        }
        const B=d.doors[0];
        const upright=(a,b)=> {
          const rows=[1.4,1.6,1.83,1.865].map(y=>[a,b].map(z=>[s*(truck.side(y,z)-.041),y,z]));
          put('lead',sheet(rows,{out:[-s,0,0],thick:.014}));
        };
        upright(B-.057,B+.057);
        const end = d.doors.at(-1);
        upright(end-.056,Math.min(end+.12,truck.wall(1.875)-.03));
        const edge=[d.header+.095,B,end,truck.wall(1.88)-.03];
        post(edge.map(z=>[s*.72,1.848,z]),.025);
        if (near) {
          const visor=chain(turn('x',90),move(s*.404,1.886,d.header+.242));
          block('lead',visor,.49,.185,.023,.028);
          block('black',local(visor,0,0,.023),.178,.093,.006,.011);
        }
      }
      if (truck.cabin === 'hd2026') return;
      const pod=chain(turn('x',-6),turn('y',-12),move(.684,1.52,d.cowl+.548));
      start('POD');
      put('black',plate(roundRect(.09,.232,.041,pick(4,2,1)),.067,
        {place:local(pod,0,0,-.068),bevel:near?.01:0}));
      for (const y of [-.075,.075]) {
        const a=pod([0,y,-.06]);
        const t = y>0 ? .36 : .09;
        const [x,h,z]=truck.screen(S.lerp(truck.footX,truck.topX,t),t);
        const b=[x-.06,h-.016,z+.083];
        pipe('black',[a,b],.018);
        if (near) pipe('iron',[mix(a,b,.85),b],.022);
      }
      for (const [i,id,title,max,reading] of [[0,'BOOST','BOOST',80,24],[1,'EGT','EGT',16,7],[2,'DRIVE','DRIVE PSI',100,37]]) {
        const at=local(pod,0,.075-i*.075,0);
        disc('shell',local(at,0,0,-.04),.037,.04);
        dial(id,at,.034,title,max,max/4,max/20,null,reading);
      }
    }

    if (truck.cabin === 'hd2026') return require('./cabin-hd2026')({
      truck, d, detail, pick, near, far, angles, tilt, panel, start, finish, parts, put, block, box, pipe,
      spin, disc, face, mark, label, stitch, seam, wheel, footwell, doors, lining, top, local, axle
    });
    dashboard();
    instruments();
    centreStack();
    wheel();
    consoleBox();
    footwell();
    seats();
    doors();
    lining();
    finish();
    return parts;
  }
});
