// Draw the film graphics in metres on the two side views. The other side has
// its own lettering, so the car can be read from either side.
'use strict';
const { text } = require('../../tools/menu-assets');
const { clamp } = require('../delorean/textures/shapes');
const N = 4096;
const sideUV = ([x,y,z]) => [(2048+Math.sign(x)*z*800)/N,((x>0?940:1930)-y*800)/N];
const hoodUV = ([x,,z]) => [(860+x*1100)/N,(2420+(-z-.69)*1020)/N];
const labels = { apr:[2072,2240,470,152], robo:[2072,2450,538,156], plate:[2072,2710,640,300],
  banner:[2072,3160,1920,205],
  emblem:[3400,2230,274,235], rear:[2750,2660,1260,210], wing:[2870,2900,1020,158],
  roof:[2100,3620,1800,376] };
function decal(name,s,t) {
  const [x,y,w,h]=labels[name];
  return [(x+3+clamp(s,0,1)*(w-6))/N,(y+3+clamp(t,0,1)*(h-6))/N];
}
const white=[240,244,248], ink=[32,35,44], silver=[171,178,185], dark=[52,61,77];
const orange=[245,94,13], green=[72,211,13], blue=[0,112,196], cyan=[10,188,223];
const blank=()=>({w:N,h:N,d:Buffer.alloc(N*N*4)});

function fill(im,points,colour) {
  const min=Math.floor(Math.min(...points.map(p=>p[1]))), max=Math.ceil(Math.max(...points.map(p=>p[1])));
  for(let y=Math.max(0,min);y<Math.min(max,N);y++) {
    const row=[];
    for(let i=0;i<points.length;i++) {
      const [a,b]=points[i], [c,d]=points[(i+1)%points.length];
      if((b>y+.5)===(d>y+.5)) continue;
      row.push(a+(y+.5-b)*(c-a)/(d-b));
    }
    row.sort((a,b)=>a-b);
    for(let j=0;j<row.length-1;j+=2) {
      const start=Math.max(0,Math.ceil(row[j]-.5)), end=Math.min(N,Math.ceil(row[j+1]-.5));
      for(let x=start;x<end;x++) im.d.set(colour,4*(y*N+x));
    }
  }
}
function art(im,left,supra) {
  const sign=left?1:-1;
  const xy=([z,y])=>[2048+z*800*sign,(left?940:1930)-y*800];
  const polygon=(colour,...p)=>fill(im,p.map(xy),colour);
  const word=(s,z,y,size,colour,weight=.16,slant=.24)=>{
    const [x,b]=xy([z,y]),h=size*800;
    text(im,s,x-(s.length*.93-.23)*h/2,b-h*.5,h,colour,{weight,slant});
  };
  const stripe=(c,points,thickness)=>{
    for(let i=1;i<points.length;i++) {
      const [x,y]=points[i-1],[a,b]=points[i],k=thickness*.5/Math.hypot(a-x,b-y);
      const p=(y-b)*k,q=(a-x)*k;
      polygon(c,[x+p,y+q],[a+p,b+q],[a-p,b-q],[x-p,y-q]);
    }
  };
  if(supra) {
    require('./gladiator')({polygon,stripe,word});
    return;
  }
  // The wheel hubs in the profile photograph are 642 pixels apart. Place
  // the blue streaks in the same coordinates as the wheel openings.
  const pt=([x,y])=>[(x-660)*2.51/642,(592-y)*2.51/642];
  const poly=(c,...v)=>polygon(c,...v.map(pt));
  const red=[184,28,23], shadow=[3,77,125];
  poly(blue,[439,455],[467,434],[545,412],[600,401],[652,391],[759,379],[869,369],[968,361],
    [1022,370],[1047,381],[1016,391],[1070,397],[1010,406],[1035,414],[1003,419],
    [1047,428],[964,429],[916,428],[891,435],[847,436],[838,448],[833,464],[810,455],
    [818,445],[798,449],[786,464],[773,449],[728,443],[690,439],[639,438],[604,442],
    [568,448],[549,452],[516,450],[464,458]);
  poly(cyan,[495,427],[584,405],[649,388],[780,376],[886,366],[976,362],[1030,372],
    [989,377],[900,383],[795,392],[657,403],[586,418]);
  poly(shadow,[442,457],[471,437],[503,434],[559,415],[610,409],[577,436],[554,449],[515,459],[455,460]);
  poly(white,[441,455],[468,440],[502,435],[526,428],[545,418],[569,412],[559,422],[593,418],
    [609,413],[596,425],[574,444],[553,452],[538,457],[518,459],[487,455],[466,455]);
  poly(white,[591,408],[601,404],[663,397],[663,400],[625,403]);
  poly(white,[553,418],[574,412],[601,407],[584,413],[558,417]);
  poly(white,[681,387],[689,390],[707,387],[691,393],[638,398]);
  poly(white,[756,449],[769,449],[776,446],[782,449],[785,461],[769,455]);
  poly(white,[821,448],[830,447],[835,442],[836,455],[833,461],[825,455]);
  poly(white,[849,366],[862,372],[878,365],[871,372],[894,370],[871,377],[856,376]);
  // Small, separated tongues along the paint break near the taillamp.
  for(let i=0;i<14;i++) {
    const y=372+i*4.55, x=984+18*Math.sin(2.2*i);
    poly(i%3?cyan:blue,[x,y],[x+56,y-1],[x+84,y+2],[x+49,y+3],[x+79,y+6],[x+22,y+4]);
  }
  for(let i=0;i<7;i++) {
    const y=514+i*6.7, x=194+13*Math.sin(i*2.3);
    poly(i%2?cyan:blue,[x,y],[x+46,y-9],[x+48,y+3],[x+17,y+7],[x-30,y+16],[x+4,y+4]);
  }
  const mark=(s,x,y,height,colour,weight=.2,slant=.27)=>{
    const [z,h]=pt([x,y]);
    word(s,z,h,height*2.51/642,colour,weight,slant);
  };
  mark('TOYO TIRES',342,410,11,ink,.25);
  mark('EUROLITE',238,453,9,red,.2);
  mark('DRIVEN BY PAUL WALKER',648,395,6.5,ink,.21);
  mark('APR',451,476,11,red,.3);
  mark('MODERN',486,519,7.5,red);
  mark('ROBOCAR',558,517,9,red,.23);
  mark('STILLEN',626,516,9,red,.22);
  mark('TOYO',687,513,8,red);
  mark('GREDDY',747,513,8,red);
  mark('SPARCO',801,512,8,red);
  mark('NOS',805,482,10,red,.25);
  mark('EXCLUSIVE',865,444,8,red,.16);
  mark('AXIS',1122,449,10,red,.26);
  const oval = Array.from({length:41},(_,i)=>{
    const t=i*Math.PI/20;
    return pt([1123+22*Math.cos(t)+8*Math.sin(t),449+19*Math.sin(t)-12*Math.cos(t)]);
  });
  stripe(red,oval,.004);
  if(!left) mark('5',189,452,34,[209,37,47],.16,.10);
}
function texture(supra) {
  const colour=supra?orange:green, diff=blank(), spec=blank();
  const im=diff.d;
  const base=Buffer.from([...colour,255]);
  im.fill(base);
  spec.d.fill(Buffer.from([62,63,66,196]));
  for(const left of [true,false]) art(diff,left,supra);
  if(!supra) {
    // Alternating bands woven at 45 degrees on the carbon-look hood.
    for(let y=2350;y<3940;y++) for(let x=65;x<1670;x++) {
      const a=(x+y)>>2,b=(x-y)>>2;
      const h=(a&1)===(b&1)?33:25;
      const v=h+5*Math.sin((x-y)*.8)+3*Math.sin((x+y)*.8);
      im.set([v,v+2,v+3,255],4*(y*N+x));
    }
    // A white brush mark across the bonnet, surrounded by the elliptical
    // flicks visible in the head-on photograph.
    const stroke=(...points)=>fill(diff,points,white);
    stroke([370,3136],[452,3048],[689,2967],[512,3049],[433,3114],[427,3140],[522,3159],[843,3109],[707,3156],[509,3182],[403,3176]);
    stroke([850,2940],[1116,2874],[1270,2860],[1342,2882],[1337,2911],[1234,2960],[1288,2913],[1276,2891],[1134,2890],[902,2955]);
    stroke([564,2953],[600,2947],[584,3021],[655,2930],[683,2923],[666,3020],[741,2913],[738,2951],[686,3039],[664,3046],[654,2988],[606,3053],[573,3065]);
    stroke([792,2918],[842,2902],[818,3020],[877,3042],[826,3043],[806,3071],[782,3072],[789,3043],[700,3028],[719,3015],[753,2980],[803,2940],[767,3002],[800,3016]);
    stroke([923,2940],[1058,2898],[1148,2899],[1161,2915],[1140,2942],[1022,2980],[918,3029],[1084,3037],[1055,3046],[913,3053],[851,3039],[878,3020],[970,2987],[1092,2935],[1105,2919],[1050,2917],[937,2958]);
    stroke([943,3056],[1061,3048],[1153,3057],[965,3068],[877,3080]);
    for(let i=0;i<7;i++) stroke([490+36*i,3180-i*6],[516+36*i,3174-i*6],[523+36*i,3173-i*6],[501+36*i,3185-i*6]);
  }
  const label=(name,background,words,color,weight=.22,slant=.22)=>{
    const [x,y,w,h]=labels[name];
    fill(diff,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]],background);
    const size=Math.min(h*.69,w/(words.length*.96));
    text(diff,words,x+(w-words.length*size*.94)/2,y+(h-size)/2,size,color,{weight,slant});
  };
  label('apr',supra?ink:silver,'APR',supra?white:dark,.27,.36);
  label('robo',green,'',[212,25,9]);
  label('plate',ink,'EST 71',white,.165,.035);
  label('banner',ink,'',white);
  if(!supra) {
    const red=[197,23,22];
    const logo=(...points)=>fill(diff,points.map(([x,y])=>[2072+x,2450+y]),red);
    logo([14,39],[43,23],[133,23],[151,28],[159,45],[146,61],[108,72],[144,106],
      [94,106],[59,73],[47,107],[21,107],[56,37],[10,53]);
    fill(diff,[[2152,2491],[2204,2491],[2196,2501],[2147,2509]],green);
    text(diff,'OBOCAR',2224,2482,62,red,{weight:.3,slant:.15});
    text(diff,'MOTORSPORTS',2363,2561,20,red,{weight:.17,slant:.08});
    const title=(word,x,y,h)=>text(diff,word,x,y,h,white,{weight:.32,slant:.38});
    title('FAST',2127,3232,103);
    title('FURIOUS',2811,3232,103);
    title('THE',2430,3177,43);
    title('AND THE',3314,3177,43);
    // The wide forward strokes and the long top bars stand out on the glass.
    for(const x of [2111,2793]) {
      fill(diff,[[x,3348],[x+48,3217],[x+161,3217],[x+151,3241],[x+83,3241],
        [x+73,3269],[x+128,3269],[x+119,3294],[x+64,3294],[x+43,3348]],white);
    }
  }

  for(const p of [
    [[3426,2400],[3549,2299],[3633,2261],[3571,2314],[3640,2334],[3568,2321],[3538,2386],[3550,2328]],
    [[3465,2285],[3564,2322],[3602,2429],[3544,2342]]
  ]) fill(diff,p,[137,52,12]);
  label('rear',colour,supra?'ROADBOY':'ROBOCAR',supra?ink:[192,19,11],.2,.13);
  label('wing',silver,'APR PERFORMANCE',ink,.22,.22);
  if(!supra) {
    for(let i=0;i<7;i++) {
      const x=2120+52*i;
      fill(diff,[[x,3942],[x+42,3818],[x+144,3655],[x+88,3812],[x+190,3691],[x+136,3805]],i%2?blue:cyan);
      const p=5800-x;
      fill(diff,[[p,3942],[p-42,3818],[p-144,3655],[p-88,3812],[p-190,3691],[p-136,3805]],i%2?blue:cyan);
    }
  }
  return { diff:{w:N,h:N,px:im},spec:{w:N,h:N,px:spec.d} };
}
module.exports = { texture, sideUV, hoodUV, decal };
