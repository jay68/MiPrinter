'use strict';
/* ===== 蓝牙打印机 ===== */
const FAULT=['上盖没有合好','没有标签纸','卡纸了','打印头过热，等它凉一会儿','打印头异常'];
const LOST='打印机断开了连接，先看看这一张有没有打出来，再决定要不要重打';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
class Printer{
  on=false;flags=null;free=null;waits=new Set();writes=0;onchange=()=>{};onlost=()=>{};
  async connect(){
    if(this.on)return;
    if(!navigator.bluetooth)throw Error('这个浏览器不能连接蓝牙，请用桌面版，或用电脑版 Chrome、Edge 打开');
    if(await navigator.bluetooth.getAvailability?.()===false)throw Error('电脑蓝牙没有打开，请先在系统设置里打开');
    // 桌面版由主进程挑设备，每次都重新扫描；浏览器里则保留用户选过的设备
    if(window.desk)this.dev=null;
    const dev=this.dev??=await navigator.bluetooth.requestDevice({acceptAllDevices:true,optionalServices:[Proto.SVC]});
    try{
      if(!dev.bound){dev.bound=true;dev.addEventListener('gattserverdisconnected',()=>{const was=this.on;this.on=false;this.fail(Error(LOST));this.onchange();if(was)this.onlost();});}
      const g=await this.limit(dev.gatt.connect(),20000,'连接超时'),s=await g.getPrimaryService(Proto.SVC);
      this.tx=await s.getCharacteristic(Proto.TX);const rx=await s.getCharacteristic(Proto.RX);
      const reader=new Proto.Reader();let chain=Promise.resolve();
      rx.addEventListener('characteristicvaluechanged',ev=>{const v=ev.target.value;if(!v)return;const b=new Uint8Array(v.buffer.slice(v.byteOffset,v.byteOffset+v.byteLength));chain=chain.then(async()=>{for(const m of await reader.push(b))this.got(m);}).catch(()=>{});});
      await rx.startNotifications();this.flags=this.free=null;this.on=true;
      await this.send(await Proto.cmd(1,0x1e,[1]));await this.status();this.onchange();
    }catch(e){this.on=false;this.dev=null;try{dev.gatt.disconnect();}catch{}
      throw Error(e.name==='NotFoundError'||e.name==='SecurityError'?'选中的设备不是米家标签打印机，请重新选择':`连接失败：${e.message.replace(/[.。\s]+$/,'')}。请确认打印机已开机，并且手机上的米家没有连着它`);}
  }
  disconnect(){const d=this.dev;this.on=false;this.fail(Error(LOST));try{d?.gatt.disconnect();}catch{}this.onchange();}
  limit(p,ms,t){return Promise.race([p,sleep(ms).then(()=>{throw Error(t);})]);}
  got(m){if(m.flags?.length)this.flags=m.flags;if(m.free!=null)this.free=m.free;for(const w of [...this.waits])if(w.test(m)){this.waits.delete(w);w.ok(m);}this.onchange();}
  fail(e){for(const w of this.waits)w.no(e);this.waits.clear();}
  wait(test,ms,t){let w;const p=new Promise((ok,no)=>{w={test,ok,no};this.waits.add(w);setTimeout(()=>{if(this.waits.delete(w))no(Error(t));},ms);});p.catch(()=>{});return p;}
  async send(frame){for(let i=0;i<frame.length;i+=204){if(!this.on)throw Error(LOST);await this.tx.writeValueWithoutResponse(frame.slice(i,i+204));await sleep(++this.writes%3?30:90);}}
  async status(){for(let n=0;;n++){const p=this.wait(m=>m.flags,2500,'打印机没有回应');await this.send(await Proto.cmd(1,0x13));try{return await p;}catch(e){if(n||!this.on)throw e;}}}
  fault(){const f=this.flags?.[0]||0,i=[0,1,2,3,4].find(b=>f>>b&1);return i==null?null:FAULT[i];}
  get busy(){return !!((this.flags?.[0]||0)&0x80);}
  get low(){return !!((this.flags?.[0]||0)&0x40);}
  check(){const f=this.fault();if(f)throw Error(`打印机提示：${f}`);}
  async idle(ms){const end=Date.now()+ms;await sleep(400);for(;;){await this.status();this.check();if(!this.busy)return true;if(Date.now()>end)return false;await sleep(350);}}
  async page(raster,len,more){
    await this.status();this.check();
    await this.send(await Proto.start(len));
    for(const f of await Proto.data(raster)){
      for(let n=0;this.free!=null&&this.free<=500;n++){if(n>50)throw Error('打印机缓存一直没有腾空');await this.status();this.check();await sleep(400);}
      await this.send(f);}
    const ack=this.wait(m=>m.g===5&&m.c===0x0c,60000,'没有收到打印机的确认，请先看看实际有没有出纸，再决定要不要重打');
    await this.send(await Proto.finish(more));await ack;
    // 确认只代表收到数据；等它真正打完再发下一张。连续打印时状态位可能不清零，到时间就继续。
    return this.idle(more?len/DPMM*120+4000:30000);
  }
}
const printer=new Printer();
