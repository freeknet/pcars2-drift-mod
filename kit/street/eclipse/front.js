// Front bumper, lamps, grille and bonnet vents of both cars.
'use strict';
const S = require('../../delorean/textures/shapes');
const { Shape, range, sheet, mix, lerp, smooth, clamp, loft, plate, roundRect, circle } = S;
const { picture } = require('../../delorean/textures/sheet');
const { sideUV, decal } = require('../paint');

module.exports = shape => {
  const { supra, nose, front, add, pair, line, ring, face, at, flank, hood } = shape;

  function frontEnd(detail) {
    const near=detail==='near', far=detail==='far';
    const w=at(nose)[1];
    const skin=(x,y,d=0)=>[x,y,front+.196*(Math.abs(x)/.85)**2.35+.032*smooth(.67,1,Math.abs(x)/.85)+d];
    const crown = x => {
      const u = Math.abs(x);
      return hood(nose,Math.min(u,.52))-.006 + (supra?.094:.064)*smooth(.28,.65,u)-.038*smooth(.70,.83,u);
    };
    const upper = (x,y,d=0) => {
      const t=clamp((y-.45)/(crown(x)-.45),0,1);
      const z=skin(x,.45)[2];
      return [x,y,lerp(z,nose-.035+.046*smooth(.43,.74,Math.abs(x)),t**1.45)+d];
    };
    const bumper = [];
    const outer = supra?.834:.845;
    const floor = supra?.103:.112;
    const inner = supra?.456:.399;
    const mouthHeight=supra?.259:.166;
    const mid=supra?.277:.269;
    const bottom=mid-mouthHeight/2, top=mid+mouthHeight/2;
    const high=.457;
    const edge = (x,y,d=0) => {
      const u=Math.abs(x)/outer;
      const v=smooth(floor,high,y);
      const roll=.032*smooth(.67,1,u);
      return [x,y,front+.196*u**2.35+.035*(1-v)+roll+d];
    };
    const wrap = (p,d=0) => edge(p[0],p[1],d);
    // Same count along each rim and its opening. The solid panel between
    // vents is built as a continuous strip with radius at the corners.
    const rounded = (x0,x1,y0,y1,r) => {
      const x=(x0+x1)/2,y=(y0+y1)/2;
      const p=roundRect(x1-x0,y1-y0,r,near?7:3);
      return p.map(([a,b])=>[x+a,y+b]);
    };
    const inlet = (name,surround,opening,depth,mesh=false) => {
      const rim=opening.map(p=>wrap(p,-.006));
      const back=opening.map(p=>wrap(p,depth));
      const bevel=opening.map(p=>wrap(p,.011));
      const middle=opening.map((p,i)=>wrap(mix(surround[i],p,.8),-.006));
      const frame=loft([surround.map(p=>wrap(p)),middle,rim],{caps:false}).facing([0,0,-1]);
      const tunnel=loft([rim,bevel,back],{caps:false}).flip();
      add(name+'_FRAME',frame,'paint');
      add(name+'_TUNNEL',tunnel,mesh?'gasket':'black');
      const shape=plate(opening,.006,{place:([x,y,d])=>edge(x,y,depth+d)});
      add(name+'_BACK',shape,'dark');
    };
    const n=near?7:3;
    const borderRing=(x0,x1,y0,y1)=>S.rounded([
      [x1,y1,.001],[x0,y1,.001],[x0,y0,.001],[x1,y0,.001]
    ],n);
    const opening=rounded(-inner,inner,bottom,top,supra?.036:.024);
    inlet('CENTRE_DUCT',borderRing(-inner-.032,inner+.032,floor+.027,high),opening,.106,true);
    for(const s of [-1,1]) {
      const inside=inner+.032;
      const x0=supra?.531:.57,x1=supra?.743:.735;
      const y0=supra?.188:.239, y1=supra?.391:.373;
      const r = supra?.05:.028;
      const outline=rounded(x0,x1,y0,y1,r);
      const side=outline.map(([x,y])=>{
        const t=(y-y0)/(y1-y0);
        return [x+(supra?-.055:.025)*(1-t),y+(supra?-.007:.006)*(x-x0)/(x1-x0)];
      });
      const map=p=>[s*p[0],p[1]];
      inlet('SIDE_DUCT_'+s,borderRing(inside,outer,floor+.027,high).map(map),side.map(map),.084);
      const foot = range(near?14:6,(i,m)=>{
        const t=i/(m-1);
        const x=lerp(inside,outer,t);
        const h=floor+.034+.033*t**3;
        return [edge(s*x,h,-.019),edge(s*x,h-.013,-.038),edge(s*x,floor,-.035),edge(s*x,floor,.02)];
      });
      bumper.push(sheet(foot,{out:[0,0,-1]}));
      const crease = range(near?24:11,(i,m)=>{
        const t=i/(m-1);
        const y=lerp(floor+.028,high,t);
        const q=edge(s*outer,y);
        const end=flank(nose,Math.max(y,.15));
        return [q,[s*(outer+.006),y,q[2]+.043],[s*(outer-.012),y,lerp(q[2],nose,.68)],
          [s*end,y,nose]];
      });
      bumper.push(sheet(crease,{out:[s,0,0]}));
      // Raised outer lip turns up to the marker and follows the wheel arch.
      const cutback = supra?.082:.104;
      const ledge=range(near?24:9,(i,m)=>{
        const t=i/(m-1);
        const x=lerp(inside,outer,t);
        const y=lerp(floor+.036,supra?.26:.402,t**2.9);
        const p=edge(s*x,y,-.015);
        return [p,edge(s*x,y-.012,-.032),edge(s*x,y-cutback*t-.018,-.036),
          edge(s*x,Math.max(floor,y-cutback*t-.04),-.004)];
      });
      bumper.push(sheet(ledge,{out:[0,.25,-1]}));
      const sideStart=edge(s*outer,.3)[2],sideEnd=supra?-1.707:-1.656;
      const skirtEdge = z=>lerp(outer,flank(z,.21)+.019,clamp((z-sideStart)/(sideEnd-sideStart),0,1));
      const sideWing=range(near?27:10,(i,m)=>{
        const t=i/(m-1),z=lerp(sideStart,sideEnd,t);
        const x=skirtEdge(z);
        const y=lerp(supra?.189:.395,.215,t);
        return [[s*x,y,z],[s*(x+.006),y-.01,z],[s*(x+.019),floor+.025,z],
          [s*(x+.004),floor,z],[s*(x-.039),floor,z]];
      });
      bumper.push(sheet(sideWing,{out:[s,0,0]}));
      const markerZ=supra?-1.997:-1.985;
      const marker = roundRect(supra?.105:.085,supra?.034:.046,.014,5);
      const place=([u,v,d])=>[s*(flank(markerZ+u,.412+v)+.006+d),.412+v,markerZ+u];
      add('MARKER_BEZEL_'+s,plate(marker,.006,{place}),'gasket');
      add('MARKER_'+s,plate(marker,.009,{bevel:.004,steps:2,place:([u,v,d])=>place([u*.93,v*.85,d+.004])}),'amber',null,{lamp:'side'});
      const vent = supra ? [[-2.017,.231],[-2.014,.332],[-1.986,.337],[-1.942,.309],[-1.937,.232]]
        : [[-1.967,.175],[-1.925,.235],[-1.865,.283],[-1.834,.293],[-1.835,.171]];
      const ventPath=S.rounded(vent.map(([u,v])=>[u,v,.012]),3);
      const inletSide=([z,y,d])=>[s*(Math.max(flank(z,y),skirtEdge(z))+.007+d),y,z];
      add('ARCH_INLET_'+s,plate(ventPath,.006,{place:inletSide}),supra?'dark':'grille',supra?null:picture('mesh',p=>[(p[2]+1.967)/.14,(.293-p[1])/.124]));
      add('ARCH_RIM_'+s,ring(ventPath.map(([z,y])=>inletSide([z,y,.006])),.004),'paint',sideUV);
      if (supra) {
        const lip = range(near?13:6,(i,m)=>{
          const z=lerp(sideStart,-1.788,i/(m-1));
          const x=skirtEdge(z);
          return [[s*(x+.008),.149,z],[s*(x+.008),.185,z],[s*x,.19,z]];
        });
        add('BUMPER_FLANK_'+s,sheet(lip,{out:[s,0,0]}),'paint',sideUV);
        const duct=plate(circle(.019,16),.005,{place:([u,v,d])=>edge(s*(.657+u),.159+v,-.041-d)});
        add('LOWER_PORT_'+s,duct,'black');
      }
    }
    const topEdge = range(near?53:19,(i,n)=>{
      const x=lerp(-w,w,i/(n-1)), p=clamp(x,-at(nose)[4],at(nose)[4]);
      const end=[x,hood(nose,p),nose];
      const top=upper(x,crown(x));
      return [top,mix(top,end,.5),end];
    });
    bumper.push(sheet(topEdge,{out:[0,1,-.5]}));
    bumper.push(sheet(range(near?53:19,(i,n)=>{
      const x=lerp(-w,w,i/(n-1));
      return range(near?12:6,(j,m)=>upper(x,lerp(high,crown(x),j/(m-1))));
    }),{out:[0,.4,-1]}));
    const belt = range(near?53:19,(i,n)=>{
      const x=lerp(-outer,outer,i/(n-1));
      return [edge(x,high),edge(x,high+.003,-.003),upper(clamp(x,-w,w),high)];
    });
    bumper.push(sheet(belt,{out:[0,0,-1]}));
    const bonnetCorners = range(near?18:7,(i,n)=>{
      const y=lerp(high,at(nose)[2],i/(n-1));
      const x=flank(nose,y);
      const p=upper(w,y);
      return [p,[lerp(p[0],x,.5)+.01,y,lerp(p[2],nose,.5)],[x,y,nose]];
    });
    bumper.push(...pair(sheet(bonnetCorners,{out:[1,0,0]})));
    const lipShape=range(near?39:17,(i,n)=>{
      const x=lerp(-outer,outer,i/(n-1));
      const sweep=smooth(inner,outer,Math.abs(x));
      const protrude=lerp(.013,.06,sweep);
      return [edge(x,floor+.03),edge(x,floor+.023,-protrude),edge(x,floor+.009,-protrude-.003),
        edge(x,floor,-protrude+.005),edge(x,floor-.006,.096)];
    });
    bumper.push(sheet(lipShape,{out:[0,0,-1]}));
    add('NOSE',bumper,'paint');
    const core = range(near?52:20,(i,n)=>{
      const x=lerp(-inner+.016,inner-.016,i/(n-1));
      return [edge(x,bottom+.012,.091),edge(x,top-.012,.091)];
    });
    add('COOLER',sheet(core,{out:[0,0,-1]}),supra?'alloy':'dark');
    if(!supra) {
      // Expanded metal over the black inner duct. Each wire follows the
      // curved bumper and ends at the edge of the opening.
      const wires = [], left=-inner+.01, right=inner-.01;
      const low=bottom+.009, high=top-.009;
      const run=(high-low)*.57;
      const step=.015;
      for(const sign of [-1,1]) {
        for(let x=left-run;x<=right;x+=step) {
          const start=clamp((left-x)/run,0,1), end=clamp((right-x)/run,0,1);
          if(end-start<.02) continue;
          const path=range(near?5:3,(i,n)=>{
            const t=lerp(start,end,i/(n-1));
            return edge(sign*(x+run*t),lerp(low,high,t),.087);
          });
          wires.push(line(path,.0014,4));
        }
      }
      add('GRILLE_MESH',wires,'alloy');
    }
    if(supra) {
      const fins=[];
      for(let i=0;i<(near?35:13);i++) {
        const y=lerp(bottom+.014,top-.014,i/(near?34:12));
        fins.push(line(range(near?15:6,(k,n)=>edge(lerp(-inner+.015,inner-.015,k/(n-1)),y,.087)),.002,4));
      }
      add('COOLER_FINS',fins,'iron');
      const divider = range(near?29:12,(i,n)=>{
        const x=lerp(-inner,inner,i/(n-1));
        return [edge(x,mid-.013,.034),edge(x,mid-.009,.023),edge(x,mid+.008,.023),edge(x,mid+.017,.042)];
      });
      add('INTAKE_BAR',sheet(divider,{out:[0,0,-1],thick:.008}),'glossBlack');
      const bar=pair(sheet(range(near?10:4,(i,n)=>{
        const x=lerp(.483,.741,i/(n-1));
        return [edge(x,.285,.019),edge(x,.314,.016)];
      }),{out:[0,0,-1]}));
      add('SIDE_SPLITTERS',bar,'paint');
    }
    const lampBody = supra ? [[.311,.512],[.343,.568],[.418,.611],[.517,.638],[.665,.645],[.714,.633],[.756,.599],[.768,.555],[.748,.513],[.684,.489],[.494,.478],[.358,.483]]
      : [[.272,.507],[.29,.539],[.372,.572],[.508,.596],[.659,.597],[.733,.585],[.773,.553],[.782,.501],[.731,.488],[.479,.48],[.312,.484]];
    const perimeter=S.rounded(lampBody.map(([a,b])=>[a,b,.019]),3);
    const glass = (x,y,d) => upper(x,y,d);
    // Follow the changing slope of the nose between the lamp and bonnet.
    const centre = [.548,.547];
    const lens = depth=>loft(range(8,(i,n)=>perimeter.map(p=>{
      const [x,y]=mix(centre,p,(i+.001)/(n-1+.001));
      return glass(x,y,depth);
    })),{caps:false}).facing([0,.6,-1]);
    add('HEADLAMP_PODS',pair(lens(-.007)),supra?'shell':'alloy');
    add('HEADLAMP_SEAL',pair(ring(perimeter.map(([x,y])=>glass(x,y,-.013)),.004)),'gasket');
    const bulbs = supra ? [[.43,.545,.05],[.555,.559,.062],[.69,.558,.054]]
      : [[.408,.53,.03],[.534,.54,.049],[.635,.54,.044]];
    for (const [i,[x,y,r]] of bulbs.entries()) {
      const m = (a,b,d) => glass(x+a,y+b,-.009-d);
      const n=near?40:18;
      const ringShape = S.lathe([[0,r],[.007,r],[.009,r*.93],[.008,r*.82],[.003,r*.62]],n)
        .map(([d,a,b])=>m(a,b,d)).facing([0,0,-1]);
      add('REFLECTOR_'+i,pair(ringShape),'chrome');
      const bowl = S.lathe([[.004,r*.62],[.006,r*.57],[.009,r*.46],[.012,r*.36],[.013,0]],n)
        .map(([d,a,b])=>m(a,b,d)).facing([0,0,-1]);
      add('PROJECTOR_'+i,pair(bowl),i===1?'blueGrey':'polish');
      const lamp = plate(circle(r*.49,n),.003,{bevel:.001,place:([u,v,d])=>m(u,v,d+.012)});
      add('MAIN_BEAM_'+i,pair(lamp),i===1?'white':'lens',null,{lamp:i===1?'head':'none'});
      if(near) {
        const ribs = [];
        for(let a=-4;a<=4;a++) {
          const p=r*a*.16, q=Math.sqrt((r*.82)**2-p**2);
          ribs.push(line([m(p,-q,.017),m(p,q,.017)],.00085,4));
        }
        add('LENS_RIBS_'+i,pair(new Shape().add(ribs)),'polish');
      }
    }
    // A framed clear lens sits ahead of the reflectors. The outer corner of
    // the Eclipse carries a separate amber chamber.
    add('CLEAR_LENSES',pair(lens(-.031)),'glass');
    if(!supra) {
      const indicator = [[.694,.503],[.772,.501],[.753,.551],[.695,.572]];
      add('CORNER_LENSES',pair(face(indicator.map(([x,y])=>glass(x,y,-.016)),[0,0,-1])),'amber',null,{lamp:'side'});
      const strips = [];
      for (let i=0;i<6;i++) {
        const x=.695+.01*i;
        strips.push(line([glass(x,.501,-.021),glass(x,.562-.006*i,-.021)],.001,4));
      }
      add('INDICATOR_RIBS',pair(new Shape().add(strips)),'bulb');
    }
    const label=(name,x,y,dx,dy) => {
      const panel = sheet(range(9,(i,n)=>{
        const a=lerp(x-dx,x+dx,i/(n-1));
        return range(6,(j,m)=>upper(a,lerp(y-dy,y+dy,j/(m-1)),-.003));
      }),{out:[0,0,-1]});
      add(name,panel,'paint',p=>decal(name,.5+(p[0]-x)/(dx*2),.5-(p[1]-y)/(dy*2)));
    };
    if(!supra) label('robo',0,.523,.183,.038);
    if(supra) label('emblem',0,.536,.067,.044);
    if(supra) {
      const vents = [
        [[.076,-1.556],[.371,-1.672],[.363,-1.472],[.203,-1.465]],
        [[.406,-1.684],[.542,-1.702],[.57,-1.444],[.415,-1.47]]
      ];
      for(const [i,p] of vents.entries()) {
        const rim = p.map(([x,z])=>[x,hood(z,x)+.008,z]);
        const vent = face(rim,[0,1,0]);
        add('HOOD_GRILLES_'+i,pair(vent),'glossBlack');
        add('HOOD_RECESS_'+i,pair(ring(rim,.006)),'black');
        if(near) {
          const slats = [];
          for(let a=1;a<6;a++) {
            const p=mix(rim[0],rim[3],a/6),q=mix(rim[1],rim[2],a/6);
            slats.push(line([p,q],.002,5));
          }
          add('HOOD_SLATS_'+i,pair(new Shape().add(slats)),'iron');
        }
      }
    }
  }

  return frontEnd;
};
