// Small pictures for the Eclipse cabin, drawn on a free strip of the paint sheet (x 2072 to 4090, y 1950 to 2230).
'use strict';
const cells = { // name: [x, y, width, height]
  carbon: [2072,1950,280,280], bead: [2362,1950,40,40],
  radio: [2412,1950,430,122], belt: [2412,2082,430,84], bottle: [2852,1950,260,138],
  hazard: [2852,2098,72,52], heater: [2930,2098,72,52], wiper: [3008,2098,40,80],
  airflow: [3122,1950,132,132], fan: [3260,1950,132,132], warmth: [3398,1950,132,132]
};
// The clear lacquer over the weave repeats in squares. A margin all round keeps the seams between them clean.
const WEAVE = { margin: 28, tow: 14 };
const TAU = Math.PI*2;
// Small letters as strokes, points from 0 to 7: across, then down.
const LOWER = { s:'4111021333443505', p:'0107 013142443505', a:'411102041545 4145', r:'0105 03122141', c:'411102041545', o:'113142443515040211' };

function draw({ fill, text }) {
  const at = (name,s,t) => { const [x,y,w,h] = cells[name]; return [x+s*w,y+t*h]; };
  const box = (x,y,w,h,c) => fill([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],c);
  const ground = (name,c) => box(...cells[name],c);
  const disc = (x,y,r,c) => fill(Array.from({length:48},(_,i)=>[x+r*Math.cos(i*TAU/48),y+r*Math.sin(i*TAU/48)]),c);
  // Part of a ring, angles clockwise from the top in degrees.
  const arc = (x,y,r,w,from,to,c) => {
    const n=Math.max(2,Math.ceil(Math.abs(to-from)/5)), side=k=>Array.from({length:n+1},(_,i)=>{
      const a=(from+(to-from)*i/n)*TAU/360;
      return [x+(r+k*w)*Math.sin(a),y-(r+k*w)*Math.cos(a)];
    });
    fill([...side(-.5),...side(.5).reverse()],c);
  };
  const ray = (x,y,a,r1,r2,w,c) => {
    const s=Math.sin(a*TAU/360), k=-Math.cos(a*TAU/360), p=-k*w/2, q=s*w/2;
    fill([[x+s*r1-p,y+k*r1-q],[x+s*r2-p,y+k*r2-q],[x+s*r2+p,y+k*r2+q],[x+s*r1+p,y+k*r1+q]],c);
  };
  const word = (s,x,y,h,c,weight=.17,slant=0) => text(s,x-(s.length*.933-.27)*h/2,y-h/2,h,c,{weight,slant});

  // Woven gold-brown carbon: tows of two directions, rounded by a lighter middle.
  ground('bead',[66,54,29]);
  const [cx,cy,cw] = cells.carbon, k = WEAVE.tow;
  for (let j=0;j<cw/k;j++) for (let i=0;i<cw/k;i++) {
    const across=(i+j)%2===0, x=cx+i*k, y=cy+j*k;
    const shades=across?[[36,29,14],[68,56,28],[84,69,35],[55,45,22]]:[[17,15,9],[28,24,14],[33,29,17],[22,19,11]];
    shades.forEach((c,n)=>across?box(x,y+n*k/4,k,k/4,c):box(x+n*k/4,y,k/4,k,c));
  }

  // Radio: grey-blue front, slot for the disc, two rows of keys. The display is a piece of its own.
  {
    const [x,y,w,h]=cells.radio, key=[92,99,108], ink=[17,20,25];
    ground('radio',[50,56,64]);
    box(x,y,w,5,[104,112,122]); box(x,y+h-5,w,5,[24,27,32]);
    box(x+104,y+12,236,9,ink);
    box(x+98,y+30,206,46,ink);
    for (let i=0;i<6;i++) { box(x+98+i*35,y+86,31,17,key); word(String(i+1),x+113.5+i*35,y+94.5,10,ink); }
    for (let i=0;i<3;i++) for (let j=0;j<2;j++) box(x+318+i*34,y+34+j*24,28,15,key);
    word('BND',x+332,y+41.5,8,ink); word('LOC',x+366,y+41.5,8,ink); word('DISP',x+400,y+41.5,7,ink);
    box(x+318,y+86,96,17,key); word('EJECT',x+366,y+94.5,10,ink);
    disc(x+50,y+62,38,[31,35,41]); word('VOL',x+50,y+112,9,[150,158,168]);
    word('4X45W',x+378,y+17,9,[150,158,168]);
  }

  // Pad on the shoulder belts: a blue name plate, then red and orange chequers up to a blue row.
  {
    const [x,y,w,h]=cells.belt, n=6, q=(h-10)/n;
    ground('belt',[232,233,230]);
    for (let i=0;i<13;i++) for (let j=0;j<n;j++) {
      if ((i+j)%2 || i>9 && (i*7+j*5)%3) continue;
      box(x+w-8-(i+1)*q,y+5+j*q,q,q,i<2?[36,92,160]:i<7?[201,38,34]:i<10?[235,112,28]:[240,178,40]);
    }
    box(x+8,y+5,w-194,h-10,[24,84,152]);
    // The name in round small letters above a line.
    const white=[240,241,238], pen=5.2, spot=(n,q)=>[x+24+(n*5.6+ +q[0])*6.5,y+30+(q[1]-3)*8.6];
    [...'sparco'].forEach((ch,n)=>{
      for (const line of LOWER[ch].split(' ')) {
        const p=line.match(/../g).map(q=>spot(n,q));
        p.forEach((a,i)=>{
          disc(...a,pen,white);
          const b=p[i+1]; if (!b) return;
          const l=Math.hypot(b[0]-a[0],b[1]-a[1]), u=(b[1]-a[1])*pen/l, v=(b[0]-a[0])*pen/l;
          fill([[a[0]-u,a[1]+v],[b[0]-u,b[1]+v],[b[0]+u,b[1]-v],[a[0]+u,a[1]-v]],white);
        });
      }
    });
    box(x+74,y+61,w-262,7,white);
  }

  // Switches and heater rings.
  const plastic=[37,41,46], print=[188,196,200];
  for (const name of ['hazard','heater','wiper']) ground(name,plastic);
  {
    const [x,y]=at('hazard',.5,.52), tri=(r,c)=>fill([[x,y-r],[x+r*.87,y+r*.5],[x-r*.87,y+r*.5]],c);
    tri(17,[205,44,34]); tri(10.5,plastic); tri(6.5,[205,44,34]);
  }
  {
    const [x,y]=at('heater',.5,.5);
    fill([[x-17,y-10],[x+17,y-10],[x+17,y+8],[x-17,y+8]],print); fill([[x-14,y-7],[x+14,y-7],[x+14,y+5],[x-14,y+5]],plastic);
    for (const d of [-7,0,7]) for (let i=0;i<5;i++) box(x+d-1.5+(i%2?1.5:-1.5),y-3+i*3.4,3,3.4,print);
  }
  {
    const [x,y]=at('wiper',.5,.5);
    word('ON',x,y-25,12,print); word('INT',x,y+26,12,print);
    fill([[x-14,y-9],[x+14,y-9],[x+10,y+9],[x-10,y+9]],print); fill([[x-10.5,y-6],[x+10.5,y-6],[x+7.5,y+6],[x-7.5,y+6]],plastic);
    ray(x,y+8,30,0,15,2.4,print);
  }
  for (const name of ['airflow','fan','warmth']) {
    const [x,y]=at(name,.5,.5);
    ground(name,[24,26,29]);
    disc(x,y,64,[42,45,50]); disc(x,y,41,[7,7,8]);
    if (name==='airflow') for (let i=0;i<7;i++) {
      const a=-105+35*i, px=x+52*Math.sin(a*TAU/360), py=y-52*Math.cos(a*TAU/360);
      disc(px-2,py-4,2.4,print); box(px-3.5,py-1,3,6,print); box(px-3.5,py+3,8,2,print); if(i%2) ray(px+5,py-2,150,0,6,2,print);
    }
    if (name==='fan') { word('OFF',x-46,y-20,9,print); for (let i=0;i<5;i++) disc(x+52*Math.sin((-20+32*i)*TAU/360),y-52*Math.cos((-20+32*i)*TAU/360),2+i*.7,print); }
    if (name==='warmth') { arc(x,y,53,9,-120,0,[28,104,170]); arc(x,y,53,9,4,120,[190,38,34]); }
  }

  // Label of the blue bottles.
  ground('bottle',[232,234,232]);
  { const [x,y,w,h]=cells.bottle; box(x+8,y+8,w-16,h-16,[196,24,22]); word('NOS',x+w/2,y+h/2,78,[240,241,238],.24,.14); }
}
module.exports = { cells, draw, WEAVE, LOWER };
