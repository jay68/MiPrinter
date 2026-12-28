'use strict';
const {app,BrowserWindow,ipcMain,session,shell}=require('electron');
const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url');
const {pick,isPrinter,realName}=require('./pick.js');

const PAGE=path.join(__dirname,'..','app','index.html'),SCAN_MS=45000;
const file=n=>path.join(app.getPath('userData'),n);
const read=n=>{try{return JSON.parse(fs.readFileSync(file(n),'utf8'));}catch{return null;}};
const write=(n,v)=>{try{fs.mkdirSync(app.getPath('userData'),{recursive:true});fs.writeFileSync(file(n),JSON.stringify(v,null,2));}catch(e){console.error('保存失败',n,e.message);}};

const TEST=process.env.MIPRINTER_TEST_DATA; // 测试专用：独立数据目录，窗口放到屏幕外
if(TEST)app.setPath('userData',TEST);
if(!app.requestSingleInstanceLock())app.quit();
app.setAppUserModelId('jay68.miprinter');
let win=null;
app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus();}});

/* ===== 蓝牙 ===== 网页发起扫描，这里代替浏览器的选择窗口作决定 */
let saved=null,scan=null,job=Promise.resolve();
const shownName=()=>saved?.name||'xiaomi.printer';
const answer=id=>{const s=scan;if(!s||s.done)return;s.done=true;clearInterval(s.tick);const cb=s.cb;s.cb=null;
  // 还没拿到回调时，回调一到就会被取消（见 select-bluetooth-device），两轮扫描不会重叠
  if(cb)cb(id);
  // 电脑睡眠、开关蓝牙时，任何一步都可能没有回音。取消最多等 1.5 秒，连接最多等 35 秒，到点放弃这一轮，由界面重新扫描
  s.late=setTimeout(()=>s.quit?.(),id?35000:1500);};
function consider(){
  const s=scan;if(!s||s.done)return;
  const waited=Date.now()-s.since,hit=s.cb&&pick(s.list,{mode:s.mode,saved,waited});
  if(hit){s.picked=hit;answer(hit.deviceId);}
  else if(s.mode==='auto'&&waited>SCAN_MS)answer('');
}
async function connect(mode){
  // 测试时等仿真蓝牙就绪再动。抢在前面的话系统会用上真实蓝牙，扫到周围真实的设备
  while(TEST&&win&&!fs.existsSync(file('emulated')))await new Promise(r=>setTimeout(r,50));
  if(!win)return {ok:false,error:'窗口已关闭'};
  const s=scan={mode,since:Date.now(),list:[],cb:null,picked:null,done:false};s.tick=setInterval(consider,400);
  try{
    // 第二个参数模拟用户手势，网页才被允许发起蓝牙扫描
    // 新一轮扫描会顶掉上一轮没结束的，所以这里可以直接放弃等待
    const quit=new Promise((_,no)=>{s.quit=()=>{if(s.picked)win?.webContents.executeJavaScript('printer.on||printer.disconnect()').catch(()=>{});no(Error(s.picked?'连接超时':'chooser cancelled'));};}),asked=win.webContents.executeJavaScript('printer.connect().then(()=>printer.dev?.name||"")',true);
    asked.catch(()=>{});const told=await Promise.race([asked,quit]);
    if(s.picked){const id=s.picked.deviceId,p={id,name:realName(s.picked)||realName({deviceId:id,deviceName:told})||(saved?.id===id?saved.name:'')};if(p.id!==saved?.id||p.name!==saved?.name){saved=p;write('printer.json',saved);}}
    return {ok:true,name:shownName()};
  }catch(e){return {ok:false,found:!!s.picked,error:String(e?.message||e)};}
  finally{clearInterval(s.tick);clearTimeout(s.late);s.done=true;if(scan===s)scan=null;}
}
const ours=ev=>ev.senderFrame?.url.split(/[?#]/)[0]===pathToFileURL(PAGE).href;
const handle=(ch,fn)=>ipcMain.handle(ch,(ev,...a)=>{if(!ours(ev))throw Error('拒绝');return fn(...a);});
handle('bt:connect',mode=>{answer('');return job=job.catch(()=>{}).then(()=>connect(mode==='pick'?'pick':'auto'));});
handle('bt:choose',id=>{const s=scan,d=s?.list.find(x=>x.deviceId===id);if(d){s.picked=d;answer(id);}});
handle('bt:cancel',()=>answer(''));
handle('bt:saved',()=>saved&&{name:shownName()});
handle('bt:forget',()=>{saved=null;try{fs.rmSync(file('printer.json'),{force:true});}catch{}});

function create(){
  const b=TEST?{width:1380,height:880,x:-6000,y:0}:read('window.json')||{};
  win=new BrowserWindow({width:b.width||1380,height:b.height||880,x:b.x,y:b.y,minWidth:1080,minHeight:700,show:false,backgroundColor:'#c7dbf7',title:'标签铺',icon:path.join(__dirname,'icon.png'),
    titleBarStyle:'hidden',titleBarOverlay:{color:'#00000000',symbolColor:'#1b2140',height:58},
    webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,sandbox:true,nodeIntegration:false,spellcheck:false,backgroundThrottling:!TEST}});
  if(b.max)win.maximize();
  win.once('ready-to-show',()=>TEST?win.showInactive():win.show());
  const wc=win.webContents;
  wc.on('select-bluetooth-device',(ev,list,cb)=>{
    ev.preventDefault();const s=scan;
    if(!s||s.done)return cb('');
    s.list=list;s.cb=cb;consider();
    if(!s.done)wc.send('bt:list',{mode:s.mode,devices:list.filter(realName).map(d=>({id:d.deviceId,name:realName(d),printer:isPrinter(realName(d))}))});
  });
  wc.on('will-navigate',ev=>ev.preventDefault());
  wc.setWindowOpenHandler(({url})=>{if(/^https:\/\//.test(url))shell.openExternal(url);return {action:'deny'};});
  win.on('close',()=>{const n=win.getNormalBounds();write('window.json',{...n,max:win.isMaximized()});});
  win.on('closed',()=>{win=null;});
  win.loadFile(PAGE);
}
app.whenReady().then(()=>{
  saved=read('printer.json');if(!saved?.id)saved=null;
  else{const name=realName({deviceId:saved.id,deviceName:saved.name});if(name!==saved.name){saved.name=name;write('printer.json',saved);}} // 旧版本可能把占位文字存成了名字
  const allow=['local-fonts','clipboard-sanitized-write'];
  session.defaultSession.setPermissionRequestHandler((_wc,p,cb)=>cb(allow.includes(p)));
  session.defaultSession.setPermissionCheckHandler((_wc,p)=>allow.includes(p));
  create();
});
app.on('window-all-closed',()=>app.quit());
