// Small pictures for the cabin of "Static", drawn on two free strips of the paint sheet (x 2072 to 4090, y 1950 to 2230 and y 3388 to 3600).
// The lit part of both screens is geometry in interior.js. Here is what lies behind it: grid, dark bars, frames.
'use strict';
const { STATIC } = require('../designs');
const cells = { // name: [x, y, width, height]
  display: [2072,1950,580,224], ampLabel: [2072,2178,420,50], switchLabel: [2496,2178,156,50],
  screen: [2656,1950,292,120], belt: [2656,2074,430,84], plaque: [2656,2162,430,66],
  plum: [2952,1950,60,60], deep: [3016,1950,60,60], cage: [3080,1950,60,60], beltTab: [2952,2014,188,56],
  weave: [3146,1950,280,280], fan: [3430,1950,136,136], warmth: [3570,1950,136,136], seat: [3430,2090,280,138],
  mint: [3090,2076,50,40], pink: [3090,2120,50,40],
  brake: [3714,1950,260,110], rack: [3714,2064,260,110], pattern: [3978,1950,108,112],
  cloth: [2080,3388,208,208], notes: [2300,3388,330,180], tank: [2642,3388,200,200], heather: [2854,3388,60,60], ash: [2918,3388,60,60],
  lampLabel: [2854,3460,230,60], tag: [2854,3530,230,60]
};
// The weave repeats in squares. A margin all round keeps the seams between them clean.
const WEAVE = { margin:28, row:16 }, CLOTH = { margin:24, row:8 };
// What the screens show, in millimetres from their middle. Columns of short bars, `lit` of them are on.
const REV = { size:[290,112], count:32, left:-129, pitch:8.1, wide:6.1, foot:-9, step:3.1, high:2.1, lit:14, hot:26, rows:i=>Math.round(3+5*(i/31)**1.3) };
const TUNE = { size:[146,60], count:22, left:-66, pitch:6.05, wide:4.7, foot:-13.5, step:3.05, high:2, rows:()=>9,
  level:[3,5,6,5,7,8,6,4,5,7,9,7,5,6,4,3,5,6,4,3,2,1] };
const TAU = Math.PI*2;

function draw({ fill, text, coat=()=>{} }) { // coat: colour and sharpness of the reflection of a box, if paint.js offers it
  const box = (x,y,w,h,c) => fill([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],c);
  const ground = (name,c,shine) => { box(...cells[name],c); if (shine) coat(...cells[name],shine); };
  // Letter by letter, because I and 1 need only half a cell: [step, moved to the left], in heights.
  const step = ch => ch==='I'||ch==='1' ? [.52,.205] : ch===' ' ? [.62,0] : [.933,0], long = s => [...s].reduce((l,ch)=>l+step(ch)[0],-.27);
  const start = (s,x,y,h,c,weight=.2) => { for (const ch of s) { const [d,back]=step(ch); if (ch!==' ') text(ch,x-back*h,y-h/2,h,c,{weight,slant:0}); x+=d*h; } };
  const word = (s,x,y,h,c,weight=.2) => start(s,x-long(s)*h/2,y,h,c,weight);
  const roller = seed => () => { seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; };
  // The mark of the car: rows of short bars, broken like a bad signal.
  const signal = (x,y,w,h,c,rows=[[0,.45],[.12,.9],[0,1],[.3,.82],[.18,.5]]) => rows.forEach(([a,b],i)=>box(x+a*w,y+i*h/rows.length,(b-a)*w,h/rows.length*.62,c));
  const { mint, pink, base } = STATIC, black=[12,12,14], grey=[150,160,160];

  ground('plum',[46,14,52],[46,42,46,96]); ground('deep',[34,9,34],[34,32,34,60]); ground('cage',[60,18,66],[70,62,70,130]);

  ground('mint',mint,[52,56,54,70]); ground('pink',pink,[56,52,54,70]);

  // Both screens: nearly black glass with a trace of plum, a fine grid and all bars that are off.
  const glass = (name,layout,grid) => {
    const [x,y,w,h]=cells[name], [W,H]=layout.size, sx=(w-6)/W, sy=(h-6)/H, X=a=>x+3+(a+W/2)*sx, Y=b=>y+3+(H/2-b)*sy;
    coat(x,y,w,h,[28,28,30,200]);
    for (let i=0;i<14;i++) box(x,y+i*h/14,w,h/14+1,[9+i*.55,8+i*.12,13+i*.5]);
    for (const [a0,b0,a1,b1,step] of grid) {
      for (let a=a0;a<=a1+.01;a+=step) box(X(a)-.5,Y(b1),1,Y(b0)-Y(b1),[27,37,40]);
      for (let b=b0;b<=b1+.01;b+=step) box(X(a0),Y(b)-.5,X(a1)-X(a0),1,[27,37,40]);
    }
    for (let i=0;i<layout.count;i++) for (let j=0;j<layout.rows(i);j++)
      box(X(layout.left+i*layout.pitch),Y(layout.foot+j*layout.step+layout.high),layout.wide*sx,layout.high*sy,i>=(layout.hot||99)?[62,40,52]:[25,50,45]);
    return { X, Y, sx, sy };
  };
  {
    const { X, Y, sx } = glass('display',REV,[[-84,-50,84,-22,7]]);
    box(X(-134),Y(-17.6),268*sx,1.4,[70,38,66]); box(X(-134),Y(19.8),268*sx,1.4,[70,38,66]);
  }
  {
    const { X, Y, sx } = glass('screen',TUNE,[]);
    box(X(-66),Y(-17.4),132*sx,1.2,[70,38,66]); box(X(-66),Y(17.6),132*sx,1.2,[70,38,66]);
    box(X(18),Y(-22.6),48*sx,3,[40,62,58]);
  }

  // Pad on the shoulder belts: our name in mint on black, bars that break up towards the end.
  {
    const [x,y,w,h]=cells.belt, roll=roller(5);
    ground('belt',[16,16,18],[24,24,25,30]);
    box(x,y+4,w,3,mint); box(x,y+h-7,w,3,mint);
    word('STATIC',x+110,y+h/2,36,mint,.24);
    for (let j=0;j<5;j++) for (let a=218;a<w-14;) { const l=8+roll()*34*(1-(a-218)/320); box(x+a,y+15+j*11.6,Math.min(l,w-10-a),7,roll()<.7?mint:pink); a+=l+5+roll()*(6+(a-218)*.18); }
  }
  { const [x,y,w,h]=cells.beltTab; ground('beltTab',mint,[24,24,25,30]); word('SIGNAL',x+w/2,y+h/2,24,[24,20,28],.24); }
  // Plate on the dashboard.
  { const [x,y,w,h]=cells.plaque; ground('plaque',[26,26,29],[90,90,94,120]); box(x+6,y+6,w-12,2,grey); box(x+6,y+h-8,w-12,2,grey);
    signal(x+24,y+18,62,34,mint); start('DRIFT YARD',x+110,y+h/2,30,[206,212,210],.17); }
  { const [x,y,w,h]=cells.ampLabel; ground('ampLabel',black,[34,32,34,60]); signal(x+14,y+11,60,32,mint); start('STATIC',x+94,y+h/2,30,mint,.22); start('SIGNAL',x+270,y+h/2,16,pink,.2); box(x+270,y+h-9,120,3,pink); }
  { const [x,y,w,h]=cells.switchLabel; ground('switchLabel',black,[34,32,34,60]); word('SIGNAL',x+w/2,y+h/2,20,grey,.18); }
  // Back and head of the seats.
  { const [x,y,w,h]=cells.seat; ground('seat',[26,27,30],[60,60,64,90]); signal(x+30,y+20,220,46,mint); word('STATIC',x+w/2,y+103,42,mint,.22); }
  // Stickers on the hydraulic handbrake and on the rack in the boot.
  { const [x,y,w,h]=cells.brake; ground('brake',mint,[34,32,34,60]); box(x+8,y+8,w-16,h-16,[24,20,28]); word('DRIFT YARD',x+w/2,y+38,25,mint,.2); signal(x+30,y+64,200,28,pink,[[0,.3],[.1,.7],[.4,1]]); }
  { const [x,y,w,h]=cells.rack; ground('rack',pink,[34,32,34,60]); box(x+7,y+7,w-14,h-14,base); word('SEVEN',x+w/2,y+36,30,pink,.2); word('SWINGS',x+w/2,y+76,30,pink,.2); }
  // Gate of the gearbox for the top of the knob.
  {
    const [x,y,w,h]=cells.pattern, line=(a,b,c,d)=>box(x+a*w,y+b*h,(c-a)*w,(d-b)*h,mint);
    ground('pattern',[30,31,34]); line(.18,.48,.82,.52);
    for (const a of [.18,.48,.78]) line(a,.28,a+.04,.72);
    ['1','3','5'].forEach((s,i)=>word(s,x+w*(.2+.3*i),y+h*.16,15,mint)); ['2','4','R'].forEach((s,i)=>word(s,x+w*(.2+.3*i),y+h*.85,15,mint));
  }
  // Scales round the two climate knobs: air as growing bars, warmth from mint to pink.
  for (const name of ['fan','warmth']) {
    const [x,y,w,h]=cells[name], X=x+w/2, Y=y+h/2;
    ground(name,black,[40,40,42,60]);
    for (let i=0;i<15;i++) {
      const a=(-135+270*i/14)*TAU/360, long=name==='fan'?3+i*.75:9, s=Math.sin(a), c=-Math.cos(a), r=50, k=3.2, t=i/14;
      const tone=name==='fan'?mint:mint.map((v,n)=>v+(pink[n]-v)*t);
      fill([[X+s*r+c*k,Y+c*r-s*k],[X+s*(r+long)+c*k,Y+c*(r+long)-s*k],[X+s*(r+long)-c*k,Y+c*(r+long)+s*k],[X+s*r-c*k,Y+c*r+s*k]],tone);
    }
  }
  // Cloth of the roof, the visors and the doors: a coarse weave in grey plum. By day the cabin gets little light, so it is
  // much lighter than leather. Every second thread lies on top, and some short bars are woven in with another colour.
  {
    const [x,y,w,h]=cells.cloth, span=w-2*CLOTH.margin, r=CLOTH.row, roll=roller(77), n=Math.ceil(w/r);
    ground('cloth',[62,57,70],[34,32,38,40]);
    for (let j=0;j<n;j++) for (let i=0;i<n;i++) box(x+i*r+((i+j)%2?0:1),y+j*r+((i+j)%2?1:0),(i+j)%2?r:r-2,(i+j)%2?r-2:r,(i+j)%2?[86,80,97]:[70,64,79]);
    for (let j=0;j<span/r;j+=2) for (let k=0;k<2;k++) {
      const a=Math.floor(roll()*span/r)*r, l=(2+Math.floor(roll()*4))*r, c=roll()<.62?[92,48,92]:roll()<.7?[110,104,120]:[74,138,116];
      for (const dx of [-span,0,span]) for (const dy of [-span,0,span]) {
        const x0=Math.max(x,x+CLOTH.margin+a+dx), x1=Math.min(x+w,x+CLOTH.margin+a+l+dx), y0=y+CLOTH.margin+j*r+dy+2;
        if (x1>x0 && y0>=y && y0+r-4<=y+h) box(x0,y0,x1-x0,r-4,c);
      }
    }
  }
  ground('heather',[76,70,86],[38,36,42,60]); ground('ash',[104,100,112],[52,50,56,80]);
  // Card on the driver's visor: what to switch on before the start.
  { const [x,y,w,h]=cells.notes, ink=[30,22,36]; ground('notes',[206,206,196],[40,40,42,60]); box(x,y,w,38,mint.map(v=>v*.86)); start('START LIST',x+16,y+20,20,ink,.2);
    [['1  IGN','4  LOG'],['2  PUMP','5  LAMP'],['3  FAN','6  START']].forEach((row,i)=>row.forEach((t,k)=>{ start(t,x+16+k*164,y+66+i*42,20,ink,.17); box(x+16+k*164,y+83+i*42,132,2,[150,150,148]); })); }
  // Plate on the fire extinguisher, the word on the map light, a small woven tag.
  { const [x,y,w,h]=cells.tank; ground('tank',[214,214,206],[44,44,46,90]); box(x,y,w,30,[34,24,40]); box(x,y+h-30,w,30,[34,24,40]); word('FIRE',x+w/2,y+62,34,[34,24,40],.24); signal(x+40,y+92,120,44,pink.map(v=>v*.8)); word('2 KG  ABC',x+w/2,y+154,17,[34,24,40],.18); }
  { const [x,y,w,h]=cells.lampLabel; ground('lampLabel',black,[34,32,34,60]); word('MAP LIGHT',x+w/2,y+h/2,22,grey,.18); }
  { const [x,y,w,h]=cells.tag; ground('tag',mint,[24,24,25,30]); box(x+5,y+5,w-10,h-10,[24,20,28]); word('SEVEN SWINGS',x+w/2,y+h/2,17.5,mint,.2); }
  // Trim for the console and the doors: rows of short bars in graphite and plum on satin black.
  {
    const [x,y,w,h]=cells.weave, span=w-2*WEAVE.margin, roll=roller(41), rows=span/WEAVE.row;
    ground('weave',[15,15,17],[44,43,46,80]);
    for (let j=0;j<rows;j++) for (let a=roll()*30, end=a+span-8; a<end;) {
      const l=Math.min(14+roll()*52,end-a), t=roll(), c=t<.58?[29,29,33]:t<.93?[50,16,47]:[46,84,72];
      for (const dx of [-span,0,span]) for (const dy of [-span,0,span]) {
        const x0=Math.max(x,x+WEAVE.margin+a+dx), x1=Math.min(x+w,x+WEAVE.margin+a+l+dx), y0=y+WEAVE.margin+j*WEAVE.row+3+dy;
        if (x1>x0 && y0>=y && y0+9.5<=y+h) box(x0,y0,x1-x0,9.5,c);
      }
      a+=l+6+roll()*16;
    }
  }
}
module.exports = { cells, draw, WEAVE, CLOTH, REV, TUNE };
