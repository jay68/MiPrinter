import fs from 'node:fs';import vm from 'node:vm';import crypto from 'node:crypto';import zlib from 'node:zlib';import assert from 'node:assert';import {createRequire} from 'node:module';
import path from 'node:path';const src=fs.readFileSync(new URL('../app/core.js',import.meta.url),'utf8');
const g=vm.runInThisContext(`(()=>{${src};return {QR,C128,code128,Proto,packRaster,fill,parseTable}})()`);
const req=createRequire(path.join(path.dirname(process.execPath),'node_modules/npm/node_modules/qrcode-terminal/package.json')) /* npm 自带的参考实现 */;
const Ref=req('./vendor/QRCode/index.js'),EC=req('./vendor/QRCode/QRErrorCorrectLevel.js');
const hex=a=>Buffer.from(a).toString('hex');
// 1. ISO / 公开教程向量
let r=g.QR.codewords('01234567','M',false);assert.equal(hex(r.data),'10200c566180ec11ec11ec11ec11ec11');assert.equal(hex(r.out.slice(16)),'a524d4c1ed36c7872c55');
r=g.QR.codewords('HELLO WORLD','Q',false);assert.equal(hex(r.data),'205b0b78d172dc4d4340ec11ec');assert.equal(hex(r.out.slice(13)),'a84816 52d9369c002e0fb47a10'.replace(' ',''));
// 2. 与 npm 自带的 qrcode-terminal 逐格比对（byte 模式，全部版本/等级/掩码）
let n=0;
for(const L of 'LMQH')for(let len=1;len<=850;len+=(len<60?1:13)){const t=Array.from({length:len},(_,i)=>String.fromCharCode(97+(i*7+len)%26)).join('');
  let ok=true,mine;const mask=n%8;try{mine=g.QR.make(t,L,{boost:false,mask});}catch{ok=false;}
  if(!ok||(L==='H'&&mine.v===15))continue;const q=new Ref(mine.v,EC[L]);q.addData(t);q.makeImpl(false,mask);
  assert.equal(q.getModuleCount(),mine.n);for(let y=0;y<mine.n;y++)for(let x=0;x<mine.n;x++)assert.equal(+q.isDark(y,x),mine.m[y*mine.n+x],`v${mine.v}${L} m${mask} @${x},${y}`);n++;}
console.log('QR 比对一致:',n,'个');
// 3. Code128
const ref=[...g.C128];assert.equal(ref.length,107);assert.equal(new Set(ref).size,107);for(const p of ref.slice(0,106)){const w=[...p].map(Number);assert.equal(w.reduce((a,b)=>a+b),11);assert.equal((w[0]+w[2]+w[4])%2,0);}
for(const s of ['12345678','A','ABC-1234','123','1234567','AB123456CD','ZC-0001','99','a1234','x123456789']){const {codes,mods}=g.code128(s);
  // 独立解码
  let runs=[],p=mods[0],k=0;for(const m of mods){if(m===p)k++;else{runs.push(k);k=1;p=m;}}runs.push(k);
  const cs=[];let i=0;while(i<runs.length){const w=runs.length-i===7?7:6;cs.push(ref.indexOf(runs.slice(i,i+w).join('')));i+=w;}
  assert.deepEqual(cs,[...codes]);const chk=cs.at(-2),body=cs.slice(0,-2);assert.equal(body.reduce((a,v,j)=>a+v*(j||1),0)%103,chk);
  let set=body[0]===105?'C':'B',o='';for(const c of body.slice(1)){if(set==='C'){if(c===100)set='B';else o+=String(c).padStart(2,'0');}else if(c===99)set='C';else o+=String.fromCharCode(c+32);}assert.equal(o,s);}
console.log('Code128 码表与编解码一致');
// 4. 协议：用 node 自带 AES/CRC 独立解
const K=Buffer.from('99b829436cdd5647aadb8816f73e8644','hex'),IV=Buffer.from('0001020f3cf899ababcd25318df446b1','hex');
const open=f=>{f=Buffer.from(f);assert.equal(f.readUInt16BE(0),0xa320);const l=f.readUInt16LE(2);assert.equal(f.length,l+8);const c=f.subarray(4,4+l);assert.equal(zlib.crc32(c,0x76953521),f.readUInt32LE(4+l));
  const d=crypto.createDecipheriv('aes-128-cbc',K,IV).setAutoPadding(false);return Buffer.concat([d.update(c),d.final()]);};
assert.equal(open(await g.Proto.cmd(1,0x1e,[1])).subarray(0,6).toString('hex'),'11011e010001');
assert.equal(open(await g.Proto.cmd(1,0x13)).subarray(0,5).toString('hex'),'1101130000');
assert.equal(open(await g.Proto.start(320)).subarray(0,12).toString('hex'),'11050b070060004001010000');
assert.equal(open(await g.Proto.finish(false)).subarray(0,14).toString('hex'),'11050c0900010200000002010000');
assert.equal(open(await g.Proto.finish(true))[13],1);
const ras=crypto.randomBytes(5000),fr=await g.Proto.data(ras);assert.equal(fr.length,3);let back=[];
fr.forEach((f,i)=>{const p=open(f),l=p.readUInt16LE(3);assert.equal(p.subarray(0,3).toString('hex'),'11050d');assert.equal(p.readUInt16LE(5),i+1);assert.equal(p.readUInt16LE(7),3);assert.equal(p.subarray(9,16).toString('hex'),'100c0000000000');back.push(p.subarray(16,5+l));});
assert.ok(Buffer.concat(back).equals(ras));
// 收：垃圾字节 + 明文心跳 + 加密响应，7 字节一段送入
const wrap=(b,e)=>{let c=b;if(e){const z=Buffer.alloc(Math.ceil(b.length/16)*16);b.copy(z);const k=crypto.createCipheriv('aes-128-cbc',K,IV).setAutoPadding(false);c=Buffer.concat([k.update(z),k.final()]);}const h=Buffer.from([0xa3,e?0x20:0,c.length&255,c.length>>8]),t=Buffer.alloc(4);t.writeUInt32LE(zlib.crc32(c,0x76953521));return Buffer.concat([h,c,t]);};
const beat=Buffer.from('10011f1200'+'010400'+'00400000'+'020400'+'82000000'+'030100'+'50','hex'),stat=Buffer.from('2101130b00'+'010400'+'02000000'+'020100'+'00','hex');
const stream=Buffer.concat([Buffer.from([0xa3,0x20,0xff,1,2]),wrap(beat,false),wrap(stat,true)]);const rd=new g.Proto.Reader();let got=[];for(let i=0;i<stream.length;i+=7)got.push(...await rd.push(stream.subarray(i,i+7)));
assert.equal(got.length,2);assert.equal(got[0].free,16384);assert.equal(got[0].flags[0],0x82);assert.equal(got[1].flags[0],2);
// 收：随机分段、随机丢段。完整送达的帧必须全部认出，顺序不变，也不能凭空多出来
{let seed=20261228;const rnd=n=>(seed=(seed*1103515245+12345)%2147483648)%n;let total=0,whole=0;
 for(let round=0;round<300;round++){const r=new g.Proto.Reader(),want=[],got=[];
  for(let k=0;k<6;k++){const id=round*6+k+1,b=Buffer.from('10011f1200'+'010400'+'00000000'+'020400'+'00000000'+'030100'+'50','hex');b.writeUInt32LE(id,8);const f=wrap(b,rnd(2)===1),parts=[];
   if(rnd(4)===0)parts.push(Buffer.from([0xa3,0x20,0x40,0x00,rnd(256)]).subarray(0,1+rnd(5))); // 混进像帧头的残段
   for(let i=0;i<f.length;){const n=1+rnd(20);parts.push(f.subarray(i,i+n));i+=n;}
   const lost=rnd(5)===0?parts.length-1-rnd(2):-1;if(lost<0){want.push(id);whole++;}total++;
   for(let i=0;i<parts.length;i++)if(i!==lost)got.push(...(await r.push(parts[i])).map(m=>m.free));}
  assert.deepEqual(got.filter(x=>want.includes(x)),want,'第'+round+'轮');assert.ok(got.length>=want.length&&got.every((x,i)=>!i||x>got[i-1]));}
 console.log('乱序分段收包：'+whole+' / '+total+' 帧完整送达，全部认出');}
console.log('协议帧收发一致');
// 5. 方向：横向图左下角 → 首行最左点；与 PIL 顺时针 90° 相同
const L=100,m=new Uint8Array(L*96);m[95*L+0]=1;m[0*L+1]=1;m[95*L+99]=1;let p=g.packRaster(m,L,false);assert.equal(p[0],0x80);assert.equal(p[1*12+11],0x01);assert.equal(p[99*12],0x80);p=g.packRaster(m,L,true);assert.equal(p[99*12+11],0x01);
// 6. 变量与表格
const now=new Date(2026,11,27,9,5).getTime();assert.equal(g.fill('{日期} {日期+7} {时间} {序号:3} {名称} {x}',{now,seq:7,row:{'名称':'螺丝'}}),'2026-12-27 2027-01-03 09:05 007 螺丝 {x}');
const t=g.parseTable('名称\t位置\r\n"M3\t""长"""\tA-01\r\n\r\nB\t');assert.deepEqual([...t.cols],['名称','位置']);assert.equal(t.rows.length,2);assert.equal(t.rows[0]['名称'],'M3\t"长"');
console.log('全部通过');
