'use strict'; // Small depth buffer for leak.js and pic.js: which triangle does a camera see first, and from which side? tools/render.js cannot tell, it draws
// back faces too. cull(part number) says of which parts the back faces are left out, as the game does it. ray(pixel) gives the point that is seen.
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],X=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],U=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
function scene(parts){const T=[],own=[],names=[];let n=0;parts.forEach((p,id)=>{names.push(p);const o=p.offset||[0,0,0];for(let t=0;t<p.indices.length;t++){const i=3*p.indices[t];T.push(p.positions[i]+o[0],p.positions[i+1]+o[1],p.positions[i+2]+o[2]);if(t%3===2)own.push(id);}});return{T:Float64Array.from(T),own:Uint16Array.from(own),names};}
function view(s,{eye,target,fov=30,w=900,h=500,cull=()=>false}){const f=U(sub(target,eye)),r=U(X([0,1,0],f)),u=X(f,r),k=h/2/Math.tan(fov*Math.PI/360),zb=new Float64Array(w*h),id=new Int32Array(w*h).fill(-1);const n=s.own.length,T=s.T;
 const P=new Float64Array(9);for(let t=0;t<n;t++){let ok=1;for(let j=0;j<3;j++){const x=T[9*t+3*j]-eye[0],y=T[9*t+3*j+1]-eye[1],z=T[9*t+3*j+2]-eye[2],d=x*f[0]+y*f[1]+z*f[2];if(d<0.05){ok=0;break;}P[3*j]=w/2+(x*r[0]+y*r[1]+z*r[2])/d*k;P[3*j+1]=h/2-(x*u[0]+y*u[1]+z*u[2])/d*k;P[3*j+2]=1/d;}if(!ok)continue;
  const a=(P[3]-P[0])*(P[7]-P[1])-(P[4]-P[1])*(P[6]-P[0]);if(Math.abs(a)<1e-9)continue;
  if(cull(s.own[t])&&!facing(s,t,eye))continue;
  const x0=Math.max(0,Math.ceil(Math.min(P[0],P[3],P[6])-0.5)),x1=Math.min(w-1,Math.floor(Math.max(P[0],P[3],P[6])-0.5)),y0=Math.max(0,Math.ceil(Math.min(P[1],P[4],P[7])-0.5)),y1=Math.min(h-1,Math.floor(Math.max(P[1],P[4],P[7])-0.5));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const px=x+.5,py=y+.5,w0=((P[3]-px)*(P[7]-py)-(P[4]-py)*(P[6]-px))/a,w1=((P[6]-px)*(P[1]-py)-(P[7]-py)*(P[0]-px))/a,w2=1-w0-w1;if(w0<0||w1<0||w2<0)continue;const iz=w0*P[2]+w1*P[5]+w2*P[8],i=y*w+x;if(iz>zb[i]){zb[i]=iz;id[i]=t;}}}
 return{id,zb,w,h,ray:(i)=>{const x=(i%w+.5-w/2)/k,y=(h/2-Math.floor(i/w)-.5)/k,d=1/zb[i];return[0,1,2].map(a=>eye[a]+d*(f[a]+x*r[a]+y*u[a]));}};}
function facing(s,t,eye){const T=s.T,o=9*t,a=[T[o],T[o+1],T[o+2]],N=X(sub([T[o+3],T[o+4],T[o+5]],a),sub([T[o+6],T[o+7],T[o+8]],a));return dot(N,sub(eye,a))>0;}
module.exports={scene,view,facing};
