import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert';import {createRequire} from 'node:module';
import {launch,suite,dataDir,sleep,ADDR} from './app.mjs';import {fakePrinter} from './fake-printer.mjs';
const {pick,realName}=createRequire(import.meta.url)('../electron/pick.js'),t=suite('自动连接'),dir=dataDir('auto'),file=path.join(dir,'printer.json');
const A={deviceId:'A',deviceName:'xiaomi.printer.label'},B={deviceId:'B',deviceName:'xiaomi.printer.label'},X={deviceId:'X',deviceName:'WH-1000XM5'};
await t.step('挑选规则：记住的优先；第一次只有一台才自动选；耳机永远不选',async()=>{
  assert.equal(pick([X,B,A],{saved:{id:'A'}}),A);assert.equal(pick([X,A],{waited:200}),null);assert.equal(pick([X,A],{waited:1500}),A);
  assert.equal(pick([A,B],{waited:9000}),null);assert.equal(pick([X],{waited:99999}),null);assert.equal(pick([A],{mode:'pick',saved:{id:'A'}}),null);
  assert.equal(pick([B],{saved:{id:'A',name:A.deviceName},waited:3000}),null);assert.equal(pick([B],{saved:{id:'A',name:A.deviceName},waited:13000}),B);});
await t.step('名称：占位文字不当名字，中英文系统都认得',async()=>{const id='AA:BB:CC:00:00:01';for(const n of ['未知或不支持的设备 ('+id+')','Unknown or Unsupported Device ('+id+')','未知设备 (AA-BB-CC-DD-EE-FF)','',' '])assert.equal(realName({deviceId:id,deviceName:n}),'',n);assert.equal(realName({deviceId:id,deviceName:'xiaomi.printer'}),'xiaomi.printer');assert.equal(realName({deviceId:id,deviceName:'办公室 (二楼)'}),'办公室 (二楼)');
  assert.equal(pick([{deviceId:id,deviceName:'未知或不支持的设备 ('+id+')'}],{saved:{id,name:''}}).deviceId,id);});
fs.writeFileSync(file,JSON.stringify({id:'test-none',name:'__none__'})); // 先占位，避免测试时扫到真实打印机
let c=await launch(dir),P=await fakePrinter(c);
await t.step('手动选择一台后写入记录',async()=>{await P.appear();await c.ev('void choose()');for(let i=0;i<30&&!fs.readFileSync(file,'utf8').includes(ADDR);i++){await c.ev(`desk.choose('${ADDR}')`);await sleep(200);}await c.until('printer.on');await c.until("link==='on'");assert.equal(JSON.parse(fs.readFileSync(file)).id,ADDR);});
await t.step('断线后不用操作，自动重新连上',async()=>{const n=P.links;await c.ev('autoOn=true');await P.drop();await c.until('!printer.on',3000);await c.until('printer.on',12000);assert.ok(P.links>n);});
await t.step('点“断开”后不会自作主张重连',async()=>{await c.ev("openPrint()");await c.until("!!$('#dev [data-do=off]')");await c.ev("$('#dev [data-do=off]').click()");await sleep(2500);assert.equal(await c.ev('printer.on'),false);});
const kept=JSON.parse(fs.readFileSync(file)).name;
await c.close();fs.writeFileSync(file,JSON.stringify({id:ADDR,name:`未知或不支持的设备 (${ADDR})`}));c=await launch(dir);P=await fakePrinter(c);
await t.step('重启程序：打印机还没开机时等待，开机后自动连上',async()=>{await c.until("/等打印机开机/.test($('#link').textContent)");for(let i=0;i<2;i++){await c.ev('desk.cancel()');await sleep(1700);} // 换成空的仿真环境：周围一个设备都没有，也要能结束并重扫
  assert.equal(await c.ev('printer.on'),false);await P.powerOn();await c.until("printer.on&&/已连接/.test($('#link').textContent)",14000);});
await t.step('蓝牙没有回音时不会卡死：这一轮到点放弃，下一轮照常连上',async()=>{await c.ev("{const real=Bluetooth.prototype.requestDevice;let dead=1;Bluetooth.prototype.requestDevice=function(a){if(dead-->0){window.__dead=true;return new Promise(()=>{});}return real.call(this,a);};}autoOn=true;0");await P.drop();await c.until('window.__dead===true&&!printer.on',6000);await c.ev('desk.cancel()');await c.until('printer.on',9000);});
await t.step('存错的名字自动修正，界面显示“米家标签打印机”',async()=>{assert.doesNotMatch(kept,/未知|Unknown|09:09/);assert.doesNotMatch(JSON.parse(fs.readFileSync(file)).name,/未知|Unknown|09:09/);await c.ev('openPrint()');await sleep(150);const s=await c.ev("$('#dev .who').textContent");assert.equal(s,'米家标签打印机');});
await t.end(c);
