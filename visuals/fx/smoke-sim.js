// The puff itself: a real 3D air flow with smoke in it, worked out on the graphics chip (WebGPU). Runs in the page that smoke-browser.js opens.
//   SMOKE.run(settings)   posts one block of numbers for each picture, see CHANNELS
// How it goes, for each small step in time:
//   1. new hot smoke comes in as small lumps near the middle, and hot smoke pushes outwards and a little up
//   2. the air may not be squeezed: a pressure is solved on grids of several sizes and taken out of the flow
//   3. flow and smoke are carried along (MacCormack, which keeps small detail sharp)
// Hot gas that pushes into still air breaks up into lobes on lobes. That is what makes the cauliflower look, so nobody has to draw it.
// Every length is a part of the box (0 to 1). Times are in units of our own: the setting pace says how many of them pass from one picture to the next.
'use strict';
const CHANNELS = 4; // for each pixel: light of the lamp and light of the sky (both times cover), cover (how much of the background thick smoke would hide), amount of smoke in the line of sight
const SMOKE = (() => {
  // The same random numbers on every run.
  const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  const shaders = (P, N) => {
    const f = v => { const s = String(+v); return /[.e]/.test(s) ? s : s + '.0'; }, SIZE = '@compute @workgroup_size(8,8,4)';
    const lib = `
const N=${N}; const H=${f(1 / N)};
struct Now { dt:f32, t:f32, count:f32, seed:f32, lumps:array<array<vec4f,3>,24> };
fn hash(p:vec3i)->vec3f { var q=vec3u(bitcast<vec3u>(p)); q=q*vec3u(1664525u)+vec3u(1013904223u); q.x+=q.y*q.z; q.y+=q.z*q.x; q.z+=q.x*q.y; q=q^(q>>vec3u(16u)); q.x+=q.y*q.z; q.y+=q.z*q.x; q.z+=q.x*q.y; return vec3f(q>>vec3u(8u))/8388607.5-1.0; }
fn noise(x:vec3f)->f32 { let i=vec3i(floor(x)); let f=fract(x); let u=f*f*f*(f*(f*6.0-15.0)+10.0); var r=0.0;
  for(var k=0;k<8;k++){ let o=vec3i(k&1,(k>>1)&1,k>>2); let w=mix(1.0-u,u,vec3f(o)); r+=w.x*w.y*w.z*dot(hash(i+o),f-vec3f(o)); } return r; }
`;
    // The three speeds of a cell sit on three of its faces, not in its middle. With all of them in the middle, odd and even cells drift apart and the smoke gets stripes along the grid.
    const back = `const E=mat3x3f(H*0.5,0.0,0.0,0.0,H*0.5,0.0,0.0,0.0,H*0.5);
fn vel(p:vec3f)->vec3f { return vec3f(textureSampleLevel(V,smp,p+E[0],0.0).x,textureSampleLevel(V,smp,p+E[1],0.0).y,textureSampleLevel(V,smp,p+E[2],0.0).z); }
fn back(p:vec3f,s:f32)->vec3f { let a=vel(p); return p-s*now.dt*vel(p-0.5*s*now.dt*a); }`;
    const out = (n, fmt) => `@group(0) @binding(${n}) var dst:texture_storage_3d<${fmt},write>;`;
    return {
      // New smoke, pushes and losses.
      force: `${lib}
@group(0) @binding(0) var<uniform> now:Now; @group(0) @binding(1) var V:texture_3d<f32>; @group(0) @binding(2) var S:texture_3d<f32>; @group(0) @binding(3) var C:texture_3d<f32>;
${out(4, 'rgba16float')} @group(0) @binding(5) var dstS:texture_storage_3d<rg16float,write>;
fn curl(i:vec3i)->f32 { return textureLoad(C,clamp(i,vec3i(0),vec3i(N-1)),0).w; }
${SIZE} fn main(@builtin(global_invocation_id) id:vec3u) {
  let i=vec3i(id); let p=(vec3f(id)+0.5)*H; let r=p-0.5; let d=length(r); let dt=now.dt;
  var v=textureLoad(V,i,0).xyz; var s=textureLoad(S,i,0).xy; var grow=0.0;
  // Hot smoke pushes away from the middle on all sides, so the puff has no fixed top and may be turned. A little more upwards, as real smoke.
  for(var k=0;k<3;k++){ var e=vec3i(0); e[k]=1; let rf=r-0.5*H*vec3f(e); let hot=0.5*(s.y+textureLoad(S,max(i-e,vec3i(0)),0).y); v[k]+=dt*hot*(rf[k]/max(length(rf),0.03)*${f(P.push)}+${f(P.rise)}*f32(k==1)); }
  // A grid eats the smallest whirls. This gives part of them back (vorticity confinement).
  let w=textureLoad(C,i,0).xyz; let g=vec3f(curl(i+vec3i(1,0,0))-curl(i-vec3i(1,0,0)),curl(i+vec3i(0,1,0))-curl(i-vec3i(0,1,0)),curl(i+vec3i(0,0,1))-curl(i-vec3i(0,0,1)));
  v+=dt*${f(P.whirl)}*cross(g/(length(g)+1e-5),w)*H;
  let edge=smoothstep(${f(P.rim)},0.49,d);
  v*=exp(-dt*(${f(P.drag)}+0.3*edge));
  for(var k=0;k<i32(now.count);k++){ let a=now.lumps[k][0]; let b=now.lumps[k][1]; let c=now.lumps[k][2]; let q=p-a.xyz; let l=length(q); if(l>a.w*1.9){continue;}
    let bump=noise(q*(1.7/a.w)+c.xyz)*0.55+noise(q*(4.1/a.w)-c.zxy)*0.33+noise(q*(9.0/a.w)+c.yzx)*0.2;
    let m=smoothstep(1.12,0.72,l/a.w+bump); let k1=m*(1.0-exp(-dt*b.w));
    s=max(s,mix(s,vec2f(1.0,1.0),k1)); v=mix(v,b.xyz,smoothstep(1.0,0.5,l/a.w)*0.5*(1.0-exp(-dt*b.w))); grow+=m*c.w; }
  // Smoke is lost in two ways: a part of what is there, and a fixed amount, so that thin smoke goes first and edges tear.
  // Both grow with the distance from the middle. A brake or a wall at the rim would press the smoke into a ball with a hard outline.
  let far=smoothstep(${f(P.near)},0.46,d+0.09*noise(p*4.0+vec3f(0.0,0.0,now.t*0.03))+0.05*noise(p*9.0)); let loss=far*far;
  s.x=max(0.0,s.x*exp(-dt*(${f(P.fade)}+${f(P.thinOut)}*loss))-dt*(${f(P.erode)}+${f(P.tear)}*loss));
  s.y=max(0.0,s.y*exp(-dt*(${f(P.cool)}+0.8*edge)));
  textureStore(dst,i,vec4f(v,grow)); textureStore(dstS,i,vec4f(s,0.0,0.0));
}`,
      curl: `${lib} @group(0) @binding(0) var V:texture_3d<f32>; ${out(1, 'rgba16float')}
fn g(i:vec3i)->vec3f { return textureLoad(V,clamp(i,vec3i(0),vec3i(N-1)),0).xyz; } fn mid(i:vec3i)->vec3f { return 0.5*(g(i)+vec3f(g(i+vec3i(1,0,0)).x,g(i+vec3i(0,1,0)).y,g(i+vec3i(0,0,1)).z)); }
${SIZE} fn main(@builtin(global_invocation_id) id:vec3u) { let i=vec3i(id); let x=mid(i+vec3i(1,0,0))-mid(i-vec3i(1,0,0)); let y=mid(i+vec3i(0,1,0))-mid(i-vec3i(0,1,0)); let z=mid(i+vec3i(0,0,1))-mid(i-vec3i(0,0,1));
  let w=vec3f(y.z-z.y,z.x-x.z,x.y-y.x)*0.5*f32(N); textureStore(dst,i,vec4f(w,length(w))); }`,
      div: `${lib} @group(0) @binding(0) var V:texture_3d<f32>; ${out(1, 'r32float')}
fn g(i:vec3i)->vec3f { return textureLoad(V,clamp(i,vec3i(0),vec3i(N-1)),0).xyz; }
${SIZE} fn main(@builtin(global_invocation_id) id:vec3u) { let i=vec3i(id); let m=g(i); let d=g(i+vec3i(1,0,0)).x-m.x+g(i+vec3i(0,1,0)).y-m.y+g(i+vec3i(0,0,1)).z-m.z;
  textureStore(dst,i,vec4f(d*f32(N)-textureLoad(V,i,0).w,0.0,0.0,0.0)); }`,
      // The pressure is solved on the coarsest grid first, then finer and finer. Outside the box it is 0: the box is open.
      halve: `@group(0) @binding(0) var a:texture_3d<f32>; ${out(1, 'r32float')}
${SIZE} fn main(@builtin(global_invocation_id) id:vec3u) { if(any(id>=textureDimensions(dst))){return;} var s=0.0; for(var k=0u;k<8u;k++){ s+=textureLoad(a,vec3i(id*2u+vec3u(k&1u,(k>>1u)&1u,k>>2u)),0).x; } textureStore(dst,vec3i(id),vec4f(s/8.0,0.0,0.0,0.0)); }`,
      finer: `@group(0) @binding(0) var a:texture_3d<f32>; @group(0) @binding(1) var smp:sampler; ${out(2, 'r32float')}
${SIZE} fn main(@builtin(global_invocation_id) id:vec3u) { let n=textureDimensions(dst); if(any(id>=n)){return;} textureStore(dst,vec3i(id),vec4f(textureSampleLevel(a,smp,(vec3f(id)+0.5)/vec3f(n),0.0).x,0.0,0.0,0.0)); }`,
      solve: `override odd:u32=0u; @group(0) @binding(0) var d:texture_3d<f32>; @group(0) @binding(1) var p:texture_storage_3d<r32float,read_write>;
fn g(i:vec3i,n:vec3i)->f32 { if(any(i<vec3i(0))||any(i>=n)){return 0.0;} return textureLoad(p,i).x; }
${SIZE} fn main(@builtin(global_invocation_id) id:vec3u) { let n=vec3i(textureDimensions(p)); let i=vec3i(i32(id.x)*2+i32((id.y+id.z+odd)&1u),i32(id.y),i32(id.z)); if(any(i>=n)){return;} let h=1.0/f32(n.x);
  let s=g(i+vec3i(1,0,0),n)+g(i-vec3i(1,0,0),n)+g(i+vec3i(0,1,0),n)+g(i-vec3i(0,1,0),n)+g(i+vec3i(0,0,1),n)+g(i-vec3i(0,0,1),n);
  let old=textureLoad(p,i).x; textureStore(p,i,vec4f(mix(old,(s-h*h*textureLoad(d,i,0).x)/6.0,1.15),0.0,0.0,0.0)); }`,
      project: `${lib} @group(0) @binding(0) var V:texture_3d<f32>; @group(0) @binding(1) var p:texture_3d<f32>; ${out(2, 'rgba16float')}
fn g(i:vec3i)->f32 { if(any(i<vec3i(0))||any(i>=vec3i(N))){return 0.0;} return textureLoad(p,i,0).x; }
${SIZE} fn main(@builtin(global_invocation_id) id:vec3u) { let i=vec3i(id); let q=(vec3f(g(i))-vec3f(g(i-vec3i(1,0,0)),g(i-vec3i(0,1,0)),g(i-vec3i(0,0,1))))*f32(N); textureStore(dst,i,vec4f(textureLoad(V,i,0).xyz-q,0.0)); }`,
      carry1: `${lib} @group(0) @binding(0) var<uniform> now:Now; @group(0) @binding(1) var V:texture_3d<f32>; @group(0) @binding(2) var a:texture_3d<f32>; @group(0) @binding(3) var smp:sampler; ${out(4, 'rg16float')} ${back}
${SIZE} fn main(@builtin(global_invocation_id) id:vec3u) { let p=(vec3f(id)+0.5)*H; textureStore(dst,vec3i(id),textureSampleLevel(a,smp,back(p,1.0),0.0)); }`,
      carry2: `${lib} @group(0) @binding(0) var<uniform> now:Now; @group(0) @binding(1) var V:texture_3d<f32>; @group(0) @binding(2) var a:texture_3d<f32>; @group(0) @binding(3) var smp:sampler; ${out(4, 'rg16float')} @group(0) @binding(5) var b:texture_3d<f32>; ${back}
${SIZE} fn main(@builtin(global_invocation_id) id:vec3u) { let i=vec3i(id); let p=(vec3f(id)+0.5)*H; let q=back(p,1.0);
  var r=textureLoad(b,i,0)+${f(P.sharpS)}*0.5*(textureLoad(a,i,0)-textureSampleLevel(b,smp,back(p,-1.0),0.0));
  // Without this limit the sharper method makes ripples.
  let c=vec3i(floor(q*f32(N)-0.5)); var lo=vec4f(1e9); var hi=vec4f(-1e9); for(var k=0;k<8;k++){ let t=textureLoad(a,clamp(c+vec3i(k&1,(k>>1)&1,k>>2),vec3i(0),vec3i(N-1)),0); lo=min(lo,t); hi=max(hi,t); }
  r=clamp(r,lo,hi); textureStore(dst,i,r); }`,
      // The same two steps for the flow itself: each of the three speeds starts from its own face.
      flow1: `${lib} @group(0) @binding(0) var<uniform> now:Now; @group(0) @binding(1) var V:texture_3d<f32>; @group(0) @binding(2) var smp:sampler; ${out(3, 'rgba16float')} ${back}
${SIZE} fn main(@builtin(global_invocation_id) id:vec3u) { let p=(vec3f(id)+0.5)*H; textureStore(dst,vec3i(id),vec4f(vel(back(p-E[0],1.0)).x,vel(back(p-E[1],1.0)).y,vel(back(p-E[2],1.0)).z,0.0)); }`,
      flow2: `${lib} @group(0) @binding(0) var<uniform> now:Now; @group(0) @binding(1) var V:texture_3d<f32>; @group(0) @binding(2) var smp:sampler; ${out(3, 'rgba16float')} @group(0) @binding(4) var b:texture_3d<f32>; ${back}
${SIZE} fn main(@builtin(global_invocation_id) id:vec3u) { let i=vec3i(id); let p=(vec3f(id)+0.5)*H; var r=vec3f(0.0); let was=textureLoad(V,i,0).xyz; let hat=textureLoad(b,i,0).xyz;
  for(var c=0;c<3;c++){ let f=p-E[c]; let q=back(f,1.0)+E[c]; var x=hat[c]+${f(P.sharpV)}*0.5*(was[c]-textureSampleLevel(b,smp,back(f,-1.0)+E[c],0.0)[c]);
    let g=vec3i(floor(q*f32(N)-0.5)); var lo=1e9; var hi=-1e9; for(var k=0;k<8;k++){ let t=textureLoad(V,clamp(g+vec3i(k&1,(k>>1)&1,k>>2),vec3i(0),vec3i(N-1)),0)[c]; lo=min(lo,t); hi=max(hi,t); } r[c]=clamp(x,lo,hi); }
  textureStore(dst,i,vec4f(r,0.0)); }`,
      // The smoke as it is drawn: near the end of the loop it goes over into the smoke from before the first picture. Each thins out from its thin parts inwards, as real smoke does.
      mixing: `@group(0) @binding(0) var a:texture_3d<f32>; @group(0) @binding(1) var b:texture_3d<f32>; @group(0) @binding(2) var<uniform> m:vec4f; ${out(3, 'r16float')}
${SIZE} fn main(@builtin(global_invocation_id) id:vec3u) { let i=vec3i(id); let x=textureLoad(a,i,0).x; let y=textureLoad(b,i,0).x; let s=m.x; let n=f32(textureDimensions(dst).x); let q=(vec3f(id)+0.5)/n-0.5;
  let u=max(0.0,x-0.55*s)*(1.0-s*s); let w=max(0.0,y-0.55*(1.0-s))*(1.0-(1.0-s)*(1.0-s)); var r=select(u+w,x,s<=0.0);
  r*=1.0-smoothstep(${f(P.edge0 * P.zoom)},${f(P.edge1 * P.zoom)},length(q.xy)); textureStore(dst,i,vec4f(r,0.0,0.0,0.0)); }`,
      keep: `@group(0) @binding(0) var a:texture_3d<f32>; ${out(1, 'r8unorm')}
${SIZE} fn main(@builtin(global_invocation_id) id:vec3u) { textureStore(dst,vec3i(id),vec4f(textureLoad(a,vec3i(id),0).x,0.0,0.0,0.0)); }`,
      // Light at each place in the smoke, on a grid of half the size: x the lamp from above, y the sky.
      light: `@group(0) @binding(0) var a:texture_3d<f32>; @group(0) @binding(1) var smp:sampler; ${out(2, 'rgba16float')}
const L=${`vec3f(${P.lamp.map(f)})`}; const SIG=${f(P.thick)};
fn way(p:vec3f,d:vec3f,h0:f32,grow:f32,n:i32)->f32 { var h=h0; var t=h0*0.6; var s=0.0; for(var k=0;k<n;k++){ s+=textureSampleLevel(a,smp,p+d*t,0.0).x*h; t+=h*0.5; h*=grow; t+=h*0.5; } return s*SIG; }
${SIZE} fn main(@builtin(global_invocation_id) id:vec3u) { let n=f32(textureDimensions(dst).x); let p=(vec3f(id)+0.5)/n; let t=way(p,normalize(L),1.0/n,1.09,26);
  // Light that is scattered many times goes deeper than light that is scattered once: three shares, each with less loss.
  let key=0.5*exp(-t)+0.32*exp(-0.35*t)+0.18*exp(-0.1*t); var sky=0.0; var ws=0.0;
  for(var k=0;k<18;k++){ let y=1.0-(f32(k)+0.5)/9.0; let c=sqrt(max(0.0,1.0-y*y)); let g=2.39996323*f32(k); let d=vec3f(c*cos(g),y,c*sin(g)); let o=way(p,d,1.4/n,1.42,9); let e=0.6*exp(-o)+0.4*exp(-0.25*o); let w=0.5+0.5*y; sky+=e*w; ws+=w; }
  textureStore(dst,vec3i(id),vec4f(key,sky/ws,0.0,0.0)); }`,
      // Looking through the smoke from the front, straight, without perspective.
      look: `@group(0) @binding(0) var a:texture_3d<f32>; @group(0) @binding(1) var b:texture_3d<f32>; @group(0) @binding(2) var smp:sampler; @group(0) @binding(3) var<storage,read_write> o:array<vec4f>; @group(0) @binding(4) var<uniform> m:vec4f;
const SIG=${f(P.thick)}; @compute @workgroup_size(8,8) fn main(@builtin(global_invocation_id) id:vec3u) { let W=u32(m.x); if(id.x>=W||id.y>=W){return;} var sum=vec4f(0.0);
  for(var q=0;q<4;q++){ let u=(vec2f(id.xy)+vec2f(0.25+0.5*f32(q&1),0.25+0.5*f32(q>>1)))/f32(W); var T=1.0; let st=1.0/${f(N)};
    for(var k=0;k<${N};k++){ let z=1.0-(f32(k)+0.25+0.125*f32(q))*st; let p=vec3f(0.5+(u.x-0.5)*${f(P.zoom)},0.5-(u.y-0.5)*${f(P.zoom)},z); let r=textureSampleLevel(a,smp,p,0.0).x; if(r<=0.0005){continue;} sum.w+=r*st; if(T<0.002){continue;}
      let e=1.0-exp(-r*SIG*st); let l=textureSampleLevel(b,smp,p,0.0); let w=T*e; sum+=vec4f(w*l.x,w*l.y,0.0,0.0); T*=1.0-e; } sum.z+=1.0-T; }
  o[id.y*W+id.x]=sum*0.25; }`,
    };
  };

  async function run(P) {
    const N = P.grid, W = P.size, F = P.frames, OV = P.overlap, SUB = Math.ceil(P.steps * P.pace);
    const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }); if (!adapter) throw new Error('this PC gives the browser no WebGPU');
    const need = ['texture-formats-tier1', 'float32-filterable'], missing = need.filter(f => !adapter.features.has(f)); if (missing.length) throw new Error('the graphics chip lacks ' + missing);
    const dev = await adapter.requestDevice({ requiredFeatures: need }); let broken = null; dev.addEventListener('uncapturederror', e => { broken ??= e.error.message; }); dev.lost.then(i => { broken ??= 'device lost: ' + i.message; });
    const U = GPUTextureUsage, vol = (n, format) => dev.createTexture({ size: [n, n, n], dimension: '3d', format, usage: U.TEXTURE_BINDING | U.STORAGE_BINDING }), two = (n, f) => [vol(n, f), vol(n, f)];
    const smp = dev.createSampler({ magFilter: 'linear', minFilter: 'linear' }), src = shaders(P, N), pipe = {}, make = (code, constants) => { const module = dev.createShaderModule({ code }); return dev.createComputePipeline({ layout: 'auto', compute: { module, entryPoint: 'main', constants } }); };
    for (const k of ['force', 'curl', 'div', 'halve', 'finer', 'project', 'carry1', 'carry2', 'flow1', 'flow2', 'mixing', 'keep', 'light', 'look']) pipe[k] = make(src[k]);
    pipe.red = make(src.solve, { odd: 0 }); pipe.black = make(src.solve, { odd: 1 });
    let V = two(N, 'rgba16float'), S = two(N, 'rg16float'); const T = vol(N, 'rgba16float'), TS = vol(N, 'rg16float'), C = vol(N, 'rgba16float'), D = [], Q = []; for (let n = N; n >= 10 && Number.isInteger(n); n /= 2) { D.push(vol(n, 'r32float')); Q.push(vol(n, 'r32float')); }
    const nowBuf = dev.createBuffer({ size: 16 + 24 * 48, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }), mixBuf = dev.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }), lookBuf = dev.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    const views = new Map(), bind = r => r instanceof GPUTexture ? views.get(r) ?? views.set(r, r.createView()).get(r) : r instanceof GPUBuffer ? { buffer: r } : r;
    let enc; const go = (p, list, x, y = x, z = x) => { const pass = enc.beginComputePass(); pass.setPipeline(p); pass.setBindGroup(0, dev.createBindGroup({ layout: p.getBindGroupLayout(0), entries: list.map((r, i) => ({ binding: i, resource: bind(r) })) })); pass.dispatchWorkgroups(Math.ceil(x / 8), Math.ceil(y / 8), Math.ceil(z / 4)); pass.end(); };
    // Short pieces of work with a breath in between, so the screen of the person at this PC stays smooth.
    const flush = async () => { dev.queue.submit([enc.finish()]); await dev.queue.onSubmittedWorkDone(); if (broken) throw new Error(broken); enc = dev.createCommandEncoder(); }; enc = dev.createCommandEncoder();

    // The plan of the lumps: one after the other, evenly in time, each at its own place near the middle.
    const rnd = random(P.seed), lumps = [], first = -OV - Math.ceil(P.warm / P.pace), last = F * P.pace, ball = () => { for (;;) { const v = [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1], l = Math.hypot(...v); if (l < 1 && l > 0.05) return v; } };
    let prev = [0, 0, 0]; for (let t = first * P.pace - P.life; t < last; t += P.every * (0.7 + 0.6 * rnd())) { let v; for (let k = 0; k < 20; k++) { v = ball(); if (Math.hypot(...v.map((x, j) => x - prev[j])) > 0.8) break; } prev = v; const l = Math.hypot(...v);
      lumps.push({ t, life: P.life * (0.7 + 0.6 * rnd()), at: v.map(x => x * P.spread), size: P.lump * (0.65 + 0.7 * rnd()), go: v.map(x => x / l * P.speed * (0.4 + rnd())), noise: [rnd() * 50, rnd() * 50, rnd() * 50] }); }
    let time = first * P.pace; const step = async dt => {
      const now = new Float32Array(4 + 24 * 12), live = lumps.filter(l => l.t <= time && l.t + l.life > time).slice(0, 24); now.set([dt, time, live.length, 0]);
      live.forEach((l, i) => { const a = (time - l.t) / l.life, big = l.size * (0.55 + 0.45 * Math.min(1, a * 3)); now.set([...l.at.map((x, j) => 0.5 + x + l.go[j] * (time - l.t) * 0.5), big, ...l.go, P.feed * Math.sin(Math.PI * Math.min(1, a + 0.15)), ...l.noise, P.grow * Math.sin(Math.PI * a)], 4 + i * 12); });
      dev.queue.writeBuffer(nowBuf, 0, now);
      go(pipe.curl, [V[0], C], N); go(pipe.force, [nowBuf, V[0], S[0], C, V[1], S[1]], N); V.reverse(); S.reverse(); await flush();
      go(pipe.div, [V[0], D[0]], N); for (let l = 1; l < D.length; l++) go(pipe.halve, [D[l - 1], D[l]], N >> l);
      for (let l = D.length - 1; l >= 0; l--) { const n = N >> l; if (l < D.length - 1) go(pipe.finer, [Q[l + 1], smp, Q[l]], n); const loops = l === D.length - 1 ? 24 : l ? 10 : P.solve; for (let k = 0; k < loops; k++) { go(pipe.red, [D[l], Q[l]], n / 2, n, n); go(pipe.black, [D[l], Q[l]], n / 2, n, n); } if (l < 2) await flush(); }
      go(pipe.project, [V[0], Q[0], V[1]], N); V.reverse();
      go(pipe.carry1, [nowBuf, V[0], S[0], smp, TS], N); go(pipe.carry2, [nowBuf, V[0], S[0], smp, S[1], TS], N); await flush();
      go(pipe.flow1, [nowBuf, V[0], smp, T], N); go(pipe.flow2, [nowBuf, V[0], smp, V[1], T], N); S.reverse(); V.reverse(); await flush(); time += dt; };

    const old = Array.from({ length: OV }, () => vol(N, 'r8unorm')), seen = vol(N, 'r16float'), lit = vol(N / 2, 'rgba16float'), bytes = W * W * CHANNELS * 4;
    const outBuf = dev.createBuffer({ size: bytes, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC }), read = dev.createBuffer({ size: bytes, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }); dev.queue.writeBuffer(lookBuf, 0, new Float32Array([W, 0, 0, 0]));
    const began = performance.now(), wanted = P.only ? new Set(P.only) : null, end = wanted ? Math.max(...wanted) + 1 : F;
    for (let i = first; i < end; i++) {
      if (i >= 0 && (!wanted || wanted.has(i))) {
        const s = OV ? Math.max(0, (i - (F - OV)) / OV) : 0; dev.queue.writeBuffer(mixBuf, 0, new Float32Array([s, 0, 0, 0]));
        go(pipe.mixing, [S[0], old[Math.max(0, i - (F - OV))] ?? S[0], mixBuf, seen], N); go(pipe.light, [seen, smp, lit], N / 2); await flush(); go(pipe.look, [seen, lit, smp, outBuf, lookBuf], W, W, 1); enc.copyBufferToBuffer(outBuf, 0, read, 0, bytes); await flush();
        await read.mapAsync(GPUMapMode.READ); await post('frame' + i, read.getMappedRange().slice(0)); read.unmap();
      } else if (i < 0 && i >= -OV) go(pipe.keep, [S[0], old[i + OV]], N);
      for (let k = 0; k < SUB; k++) await step(P.pace / SUB);
      if ((i - first) % 20 === 19) console.log(`step ${i - first + 1} of ${end - first}, ${((performance.now() - began) / 1000).toFixed(0)} s`);
    }
    dev.destroy(); return { seconds: (performance.now() - began) / 1000 };
  }
  return { run };
})();
if (typeof module !== 'undefined') module.exports = { CHANNELS };
