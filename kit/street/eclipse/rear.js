// Tail, lamps, rear bumper, exhaust and wing of both cars.
'use strict';
const S = require('../../delorean/textures/shapes');
const { Shape, range, sheet, move, lerp, smooth, clamp, loft, plate, roundRect, circle } = S;
const { sideUV, decal } = require('../paint');

module.exports = shape => {
  const { supra, tail, rear, add, pair, round, line, ring, face, at, flank, hood } = shape;

  function wing(detail) {
    const h=supra?1.365:1.155,z=supra?2.015:1.98, span=supra?.83:.775;
    const aero = (y,d,angle) => {
      const cross = [[-.135,.004],[-.122,.020],[-.075,.027],[.05,.019],[.125,.002],
        [.13,-.002],[.043,-.008],[-.085,-.011],[-.127,-.008]];
      const row = x=>cross.map(([u,v])=>[x,y+v+u*angle,z+u+d]);
      return loft([row(-span),row(span)]);
    };
    add('WING_MAIN',aero(h,0,.166),'alloy');
    add('WING_FLAP',aero(h-.059,.028,.244),'polish');
    const panel = supra ? [[-.165,-.113],[-.17,.043],[-.147,.078],[.138,.019],[.161,-.008],[.141,-.158],[-.139,-.147]]
      : [[-.156,-.099],[-.165,.039],[-.138,.065],[.134,.014],[.158,-.012],[.148,-.111]];
    const side = plate(S.rounded(panel.map(([i,j])=>[i,j,.015]),4),.012,{bevel:.003,
      place:([u,v,w])=>[span+w,h+v,z+u]});
    add('WING_ENDS',pair(side),supra?'glossBlack':'cream');
    const supports=[], feet=[], links=[], screws=[];
    for (const sign of [-1,1]) {
      const x=sign*(supra?.417:.356);
      const base=hood(1.96,x);
      const p = (u,v,w) => [x+w,lerp(base,h-.055,v),z+u];
      const rail = (a,b,c,d)=>plate([[a,0],[b,0],[d,1],[c,1]],.013,{place:([u,v,w])=>p(u,v,w)});
      supports.push(rail(-.098,-.074,-.064,-.041), rail(.035,.058,.077,.09));
      for(const t of [0,.29,.56,.84,.966]) {
        const a=lerp(-.081,-.052,t),b=lerp(.047,.082,t);
        const span=plate([[a,t],[b,t],[b+.002,t+.05],[a+.002,t+.05]],.013,
          {place:([u,v,w])=>p(u,v,w)});
        supports.push(span);
      }
      feet.push(round(.061,.023,.165,x,base+.006,z-.023,.008));
      links.push(round(.064,.025,.174,x,h-.048,z,.005));
      if(detail!=='far') {
        for(const u of [-.092,.02,.092]) screws.push(line([[sign*span,h-.01,z+u],[sign*(span+.017),h-.01,z+u]],.006,10));
        for(const u of [-.075,.034]) screws.push(line([[x,base+.014,z+u],[x,base+.023,z+u]],.006,8));
      }
    }
    add('WING_BRACKETS',supports,'alloy');
    add('WING_SHOES',feet,'polish');
    add('WING_DETAILS',links,'iron');
    if(screws.length) add('WING_BOLTS',screws,'chrome');
    if(detail!=='far') {
      const p = (s,u,v)=>[s*(span+.013),h+v,z+u];
      const badge = face([[-.148,h+.015,z+.137],[.148,h+.015,z+.137],[.148,h-.012,z+.137],[-.148,h-.012,z+.137]],[0,0,1]);
      add('WING_BADGE',badge,'paint',p=>decal('wing',.5-p[0]/.304,(h+.015-p[1])/.027));
      add('WING_MARK',[-1,1].map(s=>face([p(s,-.076,-.014),p(s,.07,-.014),p(s,.07,-.074),p(s,-.076,-.074)],[s,0,0])),'paint',p=>decal('apr',.5+(p[0]>0?1:-1)*(p[2]-z)/.146,(-p[1]+h-.014)/.06));
    }
  }

  function tailEnd(detail) {
    const near=detail==='near';
    const w=at(tail)[1];
    const end = supra ? .182 : .327;
    const skin=(x,y,d=0)=>{
      const t=Math.abs(x)/w;
      const edge=(rear-tail-.027)*t**3;
      const round=.045*smooth(.37,.2,y)+.042*smooth(.702,.861,y);
      const pocket=.058*smooth(.295,.246,Math.abs(x))*smooth(.347,.376,y)*smooth(.584,.556,y);
      return [x,y,Math.max(tail+.009,rear-edge-round-pocket)+d];
    };
    const section = x => {
      const edge=clamp(x,-at(tail)[4],at(tail)[4]);
      const ledge = [[x,hood(tail,edge),tail],skin(x,.821),skin(x,.798),skin(x,.739),skin(x,.642),skin(x,.58),
        skin(x,.549),skin(x,.528),skin(x,.414),skin(x,.374),skin(x,.356),skin(x,.337)];
      if(supra) ledge.push(skin(x,.293),skin(x,.24),skin(x,.199),skin(x,.175,-.02),skin(x,.136,-.061));
      else ledge.push(skin(x,.327,.002),skin(x,.319,.006),skin(x,.305,.004));
      return ledge;
    };
    const sections=range(near?89:31,(i,n)=>section(lerp(-w,w,i/(n-1))));
    add('TAIL',sheet(sections,{out:[0,.2,1]}),'paint');
    const edge = section(w);
    const corners=edge.map(([x,y,z])=>{
      const side=flank(tail,Math.min(y,at(tail)[2]));
      return [[side,y,tail],[side+.012,y,lerp(tail,z,.57)],[x,y,z]];
    });
    add('REAR_SHOULDERS',pair(sheet(corners,{out:[1,0,0]})),'paint');
    const valance = range(near?29:14,(i,n)=>{
      const t=i/(n-1),x=lerp(-w,w,t);
      const rise=smooth(.62,.8,Math.abs(x));
      return [skin(x,end),skin(x,end-.009,.011),skin(x,end-.035,.019),skin(x,end-.052,-.015),
        [x,lerp(.141,.17,rise),rear-.154]];
    });
    add('REAR_LIP',sheet(valance,{out:[0,-.2,1]}),'paint');
    const rearFace=(name,xc,yc,dx,dy,finish,uv,extra={})=>{
      const grid=range(near?27:15,(i,n)=>range(near?8:4,(j,m)=>skin(lerp(xc-dx,xc+dx,i/(n-1)),lerp(yc-dy,yc+dy,j/(m-1)),.003)));
      add(name,sheet(grid,{out:[0,0,1]}),finish,uv,extra);
    };
    const pocket = (x,y,d=0)=>skin(x,y,d);
    const labelY=supra?.305:.344;
    rearFace('REAR_SCRIPT',0,labelY,.162,.016,'paint',p=>decal('rear',.5-p[0]/.324,.5+(labelY-p[1])/.032));
    if(supra) {
      add('PLATE_POCKET',plate(roundRect(.337,.16,.016,4),.007,{place:move(0,.465,rear-.052)}),'dark');
      add('PLATE',plate(roundRect(.309,.144,.009,4),.006,{place:move(0,.465,rear-.045)}),'paint',p=>decal('plate',.5-p[0]/.31,.5+(.465-p[1])/.145));
      add('PLATE_BOLTS',[-.125,.125].map(x=>line([[x,.512,rear-.04],[x,.512,rear-.033]],.0045,8)),'chrome');
      const rearSpat=range(near?20:8,(i,n)=>{
        const z=lerp(1.68,tail+.055,i/(n-1));
        const x=flank(Math.min(z,tail),.19);
        const t=smooth(1.7,2.19,z);
        return [[x,.217,z],[x+.033,.188,z],[x+.038,.148,z],[x+.028,.13-.016*t,z],[x-.04,.137,z]];
      });
      add('REAR_SKIRTS',pair(sheet(rearSpat,{out:[1,0,0],thick:.012})),'paint',sideUV);
      const reflector=(x,y,z)=>plate(roundRect(.109,.025,.012,5),.008,{bevel:.003,place:([u,v,d])=>[flank(z+u,y+v)+.002+d,y+v,z+u]});
      add('SIDE_REFLECTORS',pair(reflector(.84,.422,1.959)),'red',null,{lamp:'tail'});
      add('ANTENNA',line([[.755,.856,1.831],[.756,.931,1.822],[.756,.982,1.806]],.005),'black');
    } else {
      for(const x of [-.218,.218]) {
        const p = (u,v,d)=>pocket(x+u,.462+v,.014+d);
        add('REVERSE_TRIM_'+x,plate(roundRect(.102,.085,.04,5),.007,{place:([u,v,d])=>p(u,v,d)}),'chrome');
        add('REVERSE_'+x,plate(roundRect(.088,.069,.033,5),.011,{bevel:.005,place:([u,v,d])=>p(u,v,d+.004)}),'lens',null,{lamp:'reverse'});
      }
      add('PLATE_LIGHTS',[-.085,.085].map(x=>round(.061,.013,.023,x,.546,rear-.039,.004)),'white',null,{lamp:'tail'});
      const corner=range(near?21:9,(i,n)=>{
        const z=lerp(1.653,tail+.065,i/(n-1));
        const x=flank(Math.min(z,tail),.29);
        return [[x,.339,z],[x+.039,.334,z],[x+.052,.31,z],[x+.036,.248,z],[x+.046,.196,z],[x+.017,.156,z],[x-.053,.15,z]];
      });
      add('REAR_SKIRTS',pair(sheet(corner,{out:[1,0,0],thick:.018})),'paint',sideUV);
      const lower=range(near?36:14,(i,n)=>{
        const x=lerp(-.69,.28,i/(n-1));
        return [[x,.324,rear-.027],[x,.254,rear-.06],[x,.159,rear-.066],[x,.125,rear-.14]];
      });
      add('LOWER_VALANCE',sheet(lower,{out:[0,-.2,1]}),'paint');
      const rearDuct=plate(roundRect(.164,.088,.014,5),.004,{place:([u,v,d])=>[flank(1.953+u,.244+v)+.039+d,.244+v,1.953+u]});
      add('VALANCE_POCKETS',pair(rearDuct),'paint',sideUV);
      add('REAR_POCKET_EDGES',pair(line([[.81,.283,1.88],[.813,.278,1.996],[.805,.219,2.008],[.80,.213,1.881]],.005)),'paint');
    }
    const back = (x,y,d) => skin(x,y,d+.011);
    if(supra) {
      const outline=[[.157,.627],[.17,.697],[.206,.736],[.339,.752],[.492,.749],
        [.631,.737],[.706,.697],[.718,.649],[.701,.605],[.655,.594],[.23,.603]];
      const p=S.rounded(outline.map(([x,y])=>[x,y,.02]),4);
      add('TAIL_PODS',pair(plate(p,.016,{bevel:.006,place:([x,y,d])=>back(x,y,d)})),'glossBlack');
      add('TAIL_BEZELS',pair(ring(p.map(([x,y])=>back(x,y,.018)),.006)),'gasket');
      const lights = [[.236,.673,.052,'lens','reverse'],[.365,.676,.055,'red','tail'],[.5,.675,.055,'red','tail'],[.635,.661,.052,'amber','none']];
      for(const [i,[x,y,r,colour,lamp]] of lights.entries()) {
        const place=([u,v,d])=>back(x+u,y+v,d+.016);
        const l=S.lathe([[0,r+.006],[.009,r+.006],[.012,r+.003],[.012,r-.003]],near?32:16)
          .map(([d,u,v])=>place([u,v,d])).facing([0,0,1]);
        add('TAIL_RING_'+i,pair(l),'iron');
        const lens=plate(circle(r-.004,near?32:16),.011,{bevel:.004,steps:2,place});
        add('TAIL_ELEMENT_'+i,pair(lens),colour,null,{lamp});
        if(near) {
          const relief = [];
          for(const a of [.8,.64,.48,.31]) relief.push(ring(circle(r*a,24).map(([u,v])=>place([u,v,.012])),.0012));
          add('TAIL_GLASS_'+i,pair(new Shape().add(relief)),colour==='red'?'ledRed':colour,null,{lamp:lamp==='tail'?'brake':lamp});
        }
      }
      add('BOOT_GAP',line(range(14,(i,n)=>skin(lerp(-.166,.166,i/(n-1)),.65,.005)),.003),'rubber');
      add('BRAKE_STRIP',round(.211,.02,.013,0,.814,rear-.023,.006),'red',null,{lamp:'brake'});
    } else {
      const lens = (a,b,y0,y1,d) => sheet(range(near?41:15,(i,n)=>{
        const x=lerp(a,b,i/(n-1)), t=Math.abs(x)/.777;
        return [back(x,y0-.018*t**4,d),back(x,y1-.115*t**5,d)];
      }),{out:[0,0,1]});
      add('TAIL_BLACK',lens(-.795,.795,.608,.796,.009),'black');
      add('LIGHTBAR',lens(-.285,.285,.626,.777,.015),'red',null,{lamp:'tail'});
      add('TAIL_LAMPS',pair(lens(.29,.779,.624,.78,.015)),'red',null,{lamp:'tail'});
      add('TAIL_STOP',pair(lens(.328,.576,.644,.756,.018)),'red',null,{lamp:'brake'});
      add('LAMP_GASKET',pair(line(range(24,(i,n)=>{
        const x=lerp(0,.775,i/(n-1));
        return back(x,.783-.115*(x/.777)**5,.016);
      }),.005)),'gasket');
      add('LENS_DIVIDERS',pair(line([back(.287,.624,.022),back(.287,.776,.022)],.0045)),'black');
      add('LAMP_LOCK',line([back(0,.719,.024),back(0,.719,.032)],.011,12),'iron');
      add('TAIL_REFLECTORS',pair(lens(.665,.774,.628,.758,.02)),'red',null,{lamp:'tail'});
    }
    const x=supra?.542:.526;
    const length=rear+(supra?.014:-.022), y=supra?.191:.209;
    const tip = ([d,a,b])=>[x+a,y+b,length+d];
    const pipe=S.lathe([[-.37,.048],[-.26,.091],[-.035,.091],[-.014,.084],[-.005,.068],[0,.065],[.002,.058],[-.011,.056],[-.12,.056]],near?42:16).map(tip);
    add('EXHAUST',pipe,'polish');
    add('EXHAUST_DARK',plate(circle(.056,28),.01,{place:move(x,y,length-.042)}),'dark');
    add('TIP_LIP',ring(circle(.063,32).map(([a,b])=>[x+a,y+b,length]),.003),'chrome');
  }

  return { wing, tailEnd };
};
