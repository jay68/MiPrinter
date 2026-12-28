// 启动真正的桌面程序，用调试协议驱动它；蓝牙换成 Chromium 的仿真层，不碰真实打印机
import {spawn} from 'node:child_process';import fs from 'node:fs';import net from 'node:net';import path from 'node:path';import os from 'node:os';import {createRequire} from 'node:module';import {fileURLToPath} from 'node:url';
export const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),sleep=ms=>new Promise(r=>setTimeout(r,ms)),ADDR='09:09:09:09:09:09';
export const dataDir=n=>{const d=path.join(os.tmpdir(),'miprinter-test',n+'-'+process.pid);fs.rmSync(d,{recursive:true,force:true});fs.mkdirSync(d,{recursive:true});return d;};
const packed=process.env.MIPRINTER_EXE,exe=packed||createRequire(import.meta.url)('electron'); // 设了 MIPRINTER_EXE 就测打包好的程序
const port=()=>new Promise(r=>{const s=net.createServer().listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>r(p));});});
export async function launch(dir){
  fs.rmSync(path.join(dir,'emulated'),{force:true}); // 由 fakePrinter 在仿真就绪后写入，没有它程序不会使用蓝牙
  const n=await port(),env={...process.env,MIPRINTER_TEST_DATA:dir};delete env.ELECTRON_RUN_AS_NODE;
  const p=spawn(exe,[...(packed?[]:[root]),'--remote-debugging-port='+n],{stdio:'ignore',env}),base='http://127.0.0.1:'+n;
  const kill=()=>{try{p.kill();}catch{}};process.on('exit',kill);
  let t;for(let i=0;i<120&&!t;i++){await sleep(100);t=await fetch(base+'/json').then(r=>r.json()).then(a=>a.find(x=>x.type==='page'),()=>0);}
  if(!t)throw Error('程序没有启动');
  const open=async u=>{const w=new WebSocket(u);await new Promise((ok,no)=>{w.onopen=ok;w.onerror=no;});return w;};
  const ws=await open(t.webSocketDebuggerUrl),bw=await open((await (await fetch(base+'/json/version')).json()).webSocketDebuggerUrl);
  let id=0;const pend=new Map(),subs=new Map();
  ws.onmessage=bw.onmessage=m=>{const d=JSON.parse(m.data);if(d.id){const q=pend.get(d.id);pend.delete(d.id);d.error?q.no(Error(q.m+': '+d.error.message)):q.ok(d.result);}else(subs.get(d.method)||[]).forEach(f=>f(d.params));};
  const send=(m,params={})=>new Promise((ok,no)=>{pend.set(++id,{ok,no,m});(m.startsWith('BluetoothEmulation')?bw:ws).send(JSON.stringify({id,method:m,params}));});
  const on=(m,f)=>subs.set(m,[...(subs.get(m)||[]),f]);
  const ev=async(expression)=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
  const errs=[];on('Runtime.exceptionThrown',e=>errs.push(e.exceptionDetails.exception?.description||e.exceptionDetails.text));
  await send('Runtime.enable');await send('Page.enable');
  const until=async(js,ms=9000)=>{const s=Date.now();while(!(await ev(js))){if(Date.now()-s>ms)throw Error('等待超时: '+js+' | 提示='+await ev("$('#pmsg').textContent+' / '+$('#link').textContent"));await sleep(70);}};
  await until("typeof view!=='undefined'&&view.length>0");
  const shot=async f=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(f,Buffer.from(r.data,'base64'));};
  return {send,on,ev,until,errs,shot,emulated:()=>fs.writeFileSync(path.join(dir,'emulated'),''),close:async()=>{ws.close();bw.close();const gone=new Promise(r=>p.once('exit',r));kill();await Promise.race([gone,sleep(3000)]);}};
}
export function suite(name){let bad=0;console.log(name);return {
  step:async(n,f)=>{try{await f();console.log('  通过',n);return true;}catch(e){bad++;console.log('  失败',n,'\n    ',e.message.split('\n').slice(0,4).join('\n     '));return false;}},
  end:async(c)=>{if(c?.errs.length){bad++;console.log('  页面报错',c.errs.slice(0,3).join('\n'));}await c?.close();process.exit(bad?1:0);}};}
