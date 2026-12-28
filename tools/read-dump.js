// read-dump.js <file.dmp>: exception, thread and nearby return addresses from a crash dump of the game. Only reads.
const fs=require('fs'),b=fs.readFileSync(process.argv[2]);const n=b.readUInt32LE(8),d=b.readUInt32LE(12),S={};
for(let i=0;i<n;i++)S[b.readUInt32LE(d+i*12)]={size:b.readUInt32LE(d+i*12+4),at:b.readUInt32LE(d+i*12+8)};
console.log('time',new Date(b.readUInt32LE(20)*1000).toString(),'streams',Object.keys(S).join(' '));
const str=r=>b.toString('utf16le',r+4,r+4+b.readUInt32LE(r)),mods=[];
if(S[4]){const c=b.readUInt32LE(S[4].at);for(let i=0;i<c;i++){const o=S[4].at+4+i*108;mods.push({base:b.readBigUInt64LE(o),size:BigInt(b.readUInt32LE(o+8)),name:str(b.readUInt32LE(o+20)).split('\\').pop()})}}
const where=a=>{const m=mods.find(m=>a>=m.base&&a<m.base+m.size);return m?m.name+'+0x'+(a-m.base).toString(16):null};
const ranges=[];if(S[5]){const c=b.readUInt32LE(S[5].at);for(let i=0;i<c;i++){const o=S[5].at+4+i*16;ranges.push([b.readBigUInt64LE(o),BigInt(b.readUInt32LE(o+8)),b.readUInt32LE(o+12)])}}
if(S[9]){const c=Number(b.readBigUInt64LE(S[9].at));let p=b.readBigUInt64LE(S[9].at+8);for(let i=0;i<c;i++){const o=S[9].at+16+i*16,z=b.readBigUInt64LE(o+8);ranges.push([b.readBigUInt64LE(o),z,Number(p)]);p+=z}}
if(!S[6]||S[6].size<168){console.log('no exception record in this dump');process.exit(1)}
const e=S[6].at,tid=b.readUInt32LE(e),code=b.readUInt32LE(e+8),addr=b.readBigUInt64LE(e+24),np=b.readUInt32LE(e+32);
console.log('thread',tid,'code 0x'+code.toString(16),'at',where(addr)||'0x'+addr.toString(16),'params',Array.from({length:Math.min(np,4)},(_,i)=>'0x'+b.readBigUInt64LE(e+40+i*8).toString(16)).join(' '));
const ctx=b.readUInt32LE(e+164);if(!ctx||b.readUInt32LE(e+160)<0x100||!(b.readUInt32LE(ctx+0x30)&0x100000)){console.log('no 64 bit registers in this dump');process.exit(1)}
if(S[3])for(let i=0,p=S[3].at+4;i<b.readUInt32LE(S[3].at);i++,p+=48)if(b.readUInt32LE(p)===tid)ranges.push([b.readBigUInt64LE(p+24),BigInt(b.readUInt32LE(p+32)),b.readUInt32LE(p+36)]); // the thread's own stack
const names=['rax','rcx','rdx','rbx','rsp','rbp','rsi','rdi','r8','r9','r10','r11','r12','r13','r14','r15','rip'],R={};names.forEach((k,i)=>R[k]=b.readBigUInt64LE(ctx+0x78+i*8));
console.log(names.map(k=>k+'='+(where(R[k])||'0x'+R[k].toString(16))).join(' '));
const rg=ranges.find(r=>R.rsp>=r[0]&&R.rsp<r[0]+r[1]);if(rg){let o=rg[2]+Number(R.rsp-rg[0]),end=rg[2]+Number(rg[1]),k=0;for(;o+8<=end&&k<45;o+=8){const w=where(b.readBigUInt64LE(o));if(w){console.log('  stack',w);k++}}}
console.log('modules',mods.length,mods.map(m=>m.name).join(' ').slice(0,2500));
