// 重拍 README 的截图到 docs/images。运行：pnpm shots
// 用真实程序和仿真打印机，窗口在屏幕外，不会出纸，也不会用到本机存的标签
import fs from 'node:fs';import path from 'node:path';
import {launch,dataDir,sleep,root,ADDR} from '../test/app.mjs';import {fakePrinter} from '../test/fake-printer.mjs';
const out=path.join(root,'docs/images'),dir=dataDir('shots');fs.mkdirSync(out,{recursive:true});setTimeout(()=>{console.error('超时');process.exit(1);},55000).unref();
fs.writeFileSync(path.join(dir,'printer.json'),JSON.stringify({id:ADDR,name:'xiaomi.printer'}));
const c=await launch(dir),P=await fakePrinter(c),run=js=>c.ev(`(async()=>{${js};await sleep(60)})()`);
const size=(width,height)=>c.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1.5,mobile:false});
const save=(n,data)=>{fs.writeFileSync(path.join(out,n+'.webp'),Buffer.from(data,'base64'));console.log(n,(data.length*.75/1024).toFixed(0)+' KB');};
async function shot(name,sel){
  await run("$('#toast').hidden=true;hover=null;overlay()");await sleep(350);
  const clip=sel?JSON.parse(await c.ev(`JSON.stringify((r=>({x:r.x,y:r.y,width:r.width,height:r.height,scale:1}))($('${sel}').getBoundingClientRect()))`)):undefined;
  const {data}=await c.send('Page.captureScreenshot',{format:'webp',quality:92,...(clip&&{clip})});if(name)save(name,data);return data;
}
await size(1380,880);await P.powerOn();await c.ev('desk.cancel()');await c.until('printer.on',14000);
// 截图里没有系统的窗口按钮，去掉给它们留的空位
await c.ev("document.head.insertAdjacentHTML('beforeend','<style>#top{padding-right:14px!important}</style>')");
const use=(g,name,after='')=>run(`load(await ready(PRESETS['${g}'].find(f=>f().name==='${name}')),false);await sleep(350);${after}`);

await use('厨房','开封日期',"openTab('preset');await sleep(2500)");await shot('hero');
await use('螺丝','杯头螺丝',"sel=new Set([doc.els.find(e=>e.type==='screw').id]);panel();refresh();openTab('preset');group='螺丝';goods();await sleep(900)");await shot('screw');
await use('螺丝','批量螺丝清单',"openTab('batch');await sleep(200);go(4);openPrint();await sleep(300)");await shot('batch');
await use('礼物心意','手作',"sel=new Set([doc.els.find(e=>e.type==='text').id]);panel();refresh();openTab('font');await sleep(1500)");await shot('fonts');
await run("closePrint();sel.clear();setRoll('cream')");await use('宠物植物','猫粮',"openTab('icon');group='动植物';goods();await sleep(400)");await shot('icons');
await run("setRoll('pink')");await use('礼物心意','平安喜乐',"openTab('deco');await sleep(400)");await shot('frames');
// 预设墙：把窗口拉高，一次看到大部分预设
await run("setRoll('white')");await size(1500,1240);await run("document.body.style.setProperty('--shelf','980px');openTab('preset');await sleep(2500)");await shot('presets','#shelf');
// 六种纸色拼成一张
await run("document.body.style.removeProperty('--shelf')");await size(1160,820);const rolls=[['white','收纳','五金工具'],['cream','厨房','咖啡豆'],['pink','礼物心意','谢谢'],['blue','日期','保质期'],['green','宠物植物','浇水'],['kraft','收纳','数据线']],pics=[];
for(const [r,g,n] of rolls){const cat=n==='浇水'?'日期':g;await run(`setRoll('${r}')`);await use(cat,n,"$('#tray').style.visibility=$('#view').style.visibility='hidden'");await sleep(450);pics.push(await shot('', '#stage'));}
save('rolls',await c.ev(`(async()=>{const im=await Promise.all(${JSON.stringify(pics)}.map(async d=>{const i=new Image();i.src='data:image/webp;base64,'+d;await i.decode();return i;})),w=im[0].width,h=Math.round(im[0].height*.86),k=.62,c=document.createElement('canvas');c.width=w*k*3;c.height=h*k*2;const g=c.getContext('2d');g.imageSmoothingQuality='high';im.forEach((i,n)=>g.drawImage(i,0,0,w,h,(n%3)*w*k,(n/3|0)*h*k,w*k,h*k));return c.toDataURL('image/webp',.92).split(',')[1]})()`));
if(c.errs.length)console.error('页面报错',c.errs);await c.close();process.exit(c.errs.length?1:0);
