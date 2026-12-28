// 模拟打印机：用 node 自带的 AES/CRC 独立解码，不复用程序里的协议代码
import crypto from 'node:crypto';import zlib from 'node:zlib';import assert from 'node:assert';import {ADDR} from './app.mjs';
const K=Buffer.from('99b829436cdd5647aadb8816f73e8644','hex'),IV=Buffer.from('0001020f3cf899ababcd25318df446b1','hex'),SEED=0x76953521,U=s=>`0000${s}-0000-1000-8000-00805f9b34fb`;
export const wrap=(b,e=true)=>{let x=b;if(e){const z=Buffer.alloc(Math.ceil(b.length/16)*16);b.copy(z);const k=crypto.createCipheriv('aes-128-cbc',K,IV).setAutoPadding(false);x=Buffer.concat([k.update(z),k.final()]);}
  const h=Buffer.from([0xa3,e?0x20:0,x.length&255,x.length>>8]),t=Buffer.alloc(4);t.writeUInt32LE(zlib.crc32(x,SEED));return Buffer.concat([h,x,t]);};
export async function fakePrinter(c){
  const P={rx:Buffer.alloc(0),pages:[],cur:null,flags:0,free:16384,bad:0,writes:[],cmds:[],ackMs:100,printMs:400,links:0};let tx=null,nq=Promise.resolve();
  P.notify=b=>nq=nq.then(async()=>{for(let i=0;i<b.length;i+=20)await c.ev(`window.__notify?.(${JSON.stringify([...b.subarray(i,i+20)])})`).catch(()=>{});});
  P.status=()=>P.notify(wrap(Buffer.from([0x21,1,0x13,11,0,1,4,0,P.flags,0,0,0,2,1,0,0])));
  P.beat=()=>{const f=Buffer.alloc(4);f.writeUInt32LE(P.free);return P.notify(wrap(Buffer.concat([Buffer.from([0x10,1,0x1f,18,0,1,4,0]),f,Buffer.from([2,4,0,P.flags,0,0,0,3,1,0,80])]),false));};
  const feed=d=>{P.writes.push(d.length);P.rx=Buffer.concat([P.rx,d]);
    while(P.rx.length>=4){if(P.rx.readUInt16BE(0)!==0xa320){P.bad++;P.rx=P.rx.subarray(1);continue;}const n=P.rx.readUInt16LE(2);if(P.rx.length<n+8)return;
      const x=P.rx.subarray(4,4+n);if(zlib.crc32(x,SEED)!==P.rx.readUInt32LE(4+n)){P.bad++;P.rx=P.rx.subarray(1);continue;}
      const k=crypto.createDecipheriv('aes-128-cbc',K,IV).setAutoPadding(false),p=Buffer.concat([k.update(x),k.final()]);P.rx=P.rx.subarray(n+8);
      const body=p.subarray(5,5+p.readUInt16LE(3)),cmd=p.subarray(1,3).toString('hex');P.cmds.push(cmd);
      if(cmd==='0113')P.status();else if(cmd==='050b')P.cur={w:body.readUInt16LE(0),len:body.readUInt16LE(2),parts:[]};
      else if(cmd==='050d'){assert.equal(body.readUInt16LE(0),P.cur.parts.length+1);P.cur.total=body.readUInt16LE(2);P.cur.parts.push(Buffer.from(body.subarray(11)));}
      else if(cmd==='050c'){assert.equal(P.cur.parts.length,P.cur.total);const r=Buffer.concat(P.cur.parts);assert.equal(r.length,P.cur.len*12);P.pages.push({len:P.cur.len,more:body[8],r});P.cur=null;
        setTimeout(async()=>{await P.notify(wrap(Buffer.from([0x21,5,0x0c,0,0])));P.flags|=0x80;await P.beat();setTimeout(()=>{P.flags&=~0x80;P.beat();},P.printMs);},P.ackMs);}
    }};
  const B=(m,p={})=>c.send('BluetoothEmulation.'+m,p);
  await c.ev(`(()=>{const s=BluetoothRemoteGATTCharacteristic.prototype.startNotifications;let ch,val;BluetoothRemoteGATTCharacteristic.prototype.startNotifications=function(){ch=this;Object.defineProperty(ch,'value',{configurable:true,get:()=>val});return s.call(this)};window.__notify=a=>{val=new DataView(Uint8Array.from(a).buffer);ch.dispatchEvent(new Event('characteristicvaluechanged'));};})()`);
  await B('enable',{state:'powered-on',leSupported:true});c.emulated();
  c.on('BluetoothEmulation.gattOperationReceived',async e=>{if(e.type==='connection')P.links++;
    if(e.type==='discovery'&&!tx){const s=await B('addService',{address:ADDR,serviceUuid:U('fe95')});tx=(await B('addCharacteristic',{serviceId:s.serviceId,characteristicUuid:U('001f'),properties:{writeWithoutResponse:true}})).characteristicId;
      const rx=(await B('addCharacteristic',{serviceId:s.serviceId,characteristicUuid:U('0020'),properties:{notify:true}})).characteristicId;await B('addDescriptor',{characteristicId:rx,descriptorUuid:U('2902')});}
    await B('simulateGATTOperationResponse',{address:ADDR,type:e.type,code:0});});
  c.on('BluetoothEmulation.characteristicOperationReceived',e=>{if(e.type==='write')feed(Buffer.from(e.data,'base64'));B('simulateCharacteristicOperationResponse',{characteristicId:e.characteristicId,type:e.type,code:0}).catch(()=>{});});
  c.on('BluetoothEmulation.descriptorOperationReceived',e=>B('simulateDescriptorOperationResponse',{descriptorId:e.descriptorId,type:e.type,code:0}).catch(()=>{}));
  P.appear=()=>B('simulatePreconnectedPeripheral',{address:ADDR,name:'xiaomi.printer.label',manufacturerData:[],knownServiceUuids:[]});
  // 真机断开后会重新广播；仿真层不会，要自己补上
  P.advertise=()=>B('simulateAdvertisement',{entry:{deviceAddress:ADDR,rssi:-50,scanRecord:{name:'xiaomi.printer.label',uuids:[],appearance:0,txPower:0,manufacturerData:[]}}});
  const calling=()=>{for(let i=1;i<9;i++)setTimeout(()=>P.advertise().catch(()=>{}),i*900);};
  P.powerOn=async()=>{await P.appear();calling();};
  P.drop=async(back=true)=>{tx=null;P.rx=Buffer.alloc(0);await B('simulateGATTDisconnection',{address:ADDR});if(back)calling();};
  return P;
}
export const unrotate=p=>{const m=Buffer.alloc(p.len*96);for(let r=0;r<p.len;r++)for(let d=0;d<96;d++)if(p.r[r*12+(d>>3)]&(128>>(d&7)))m[(95-d)*p.len+r]=1;return m;};
