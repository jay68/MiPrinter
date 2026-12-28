'use strict';
/* ===== 元素 ===== */
const T=(text,o={})=>({id:uid(),type:'text',x:12,y:0,text,font:'ChillRound',size:40,bold:true,italic:false,align:'left',lh:1.12,ls:0,tone:'k',wrap:false,rot:0,...o});
const Q=(text,o={})=>({id:uid(),type:'qr',x:8,y:3,w:90,h:90,text,ecc:'M',rot:0,...o});
const B=(text,o={})=>({id:uid(),type:'bar',x:12,y:8,w:200,h:80,text,label:true,rot:0,...o});
const R=(o={})=>({id:uid(),type:'rect',x:12,y:8,w:160,h:80,fill:false,stroke:2,radius:0,rot:0,...o});
const I=(name,size=72,o={})=>({id:uid(),type:'icon',x:12,y:12,w:size,h:size,name,line:false,tone:'k',rot:0,...o});
const D=(kind,o={})=>({id:uid(),type:'deco',x:12,y:4,w:DECO[kind].w,h:DECO[kind].h,kind,t:DECO[kind].t,fill:false,rot:0,...o});
const N=(text,head='cap',o={})=>({id:uid(),type:'screw',x:12,y:20,text,head,drive:head==='pan'||head==='tap'?'cross':'hex',front:true,k:1,tone:'k',rot:0,...o});
const newDoc=(o={})=>({v:2,id:uid(),name:'未命名标签',auto:true,len:320,pad:12,ink:118,data:'',els:[],...o});

/* 导入的文件不可信：逐字段校验，未知类型直接丢弃；同时兼容旧版 1 的文件 */
const num=(v,d,a,b)=>Number.isFinite(+v)&&v!==null&&v!==''?clamp(+v,a,b):d;
function cleanDoc(o){
  if(!o||!Array.isArray(o.els))throw Error('这不是标签文件');
  const base={text:T(''),qr:Q(''),bar:B(''),rect:R(),icon:I('star'),deco:D('round'),screw:N(''),img:{id:'',type:'img',x:0,y:0,w:96,h:96,src:'',dither:true,th:128,inv:false,rot:0}};
  const els=o.els.filter(e=>e&&Object.hasOwn(base,e.type)).slice(0,300).map(e=>{
    const d=base[e.type],r={...d,id:uid()};
    for(const k in d){const v=e[k];if(k==='id'||k==='type'||typeof v!==typeof d[k])continue;r[k]=typeof v==='number'?num(v,d[k],-2400,2400):v;}
    if(r.type==='text'){if(e.inv===true)r.tone='inv';if(e.lh==null)r.lh=d.lh;}
    r.x=Math.round(r.x);r.y=Math.round(r.y);r.rot=[0,90,180,270].includes(r.rot)?r.rot:0;
    if('size' in r)r.size=clamp(r.size,8,120);if('lh' in r)r.lh=clamp(r.lh,.6,3);if('ls' in r)r.ls=clamp(r.ls,-10,60);if('t' in r)r.t=clamp(r.t,1,12);
    if('ecc' in r&&!['L','M','Q','H'].includes(r.ecc))r.ecc='M';if('align' in r&&!['left','center','right'].includes(r.align))r.align='left';
    if('tone' in r&&!['k','w','inv'].includes(r.tone))r.tone='k';
    if(r.type==='icon'&&!Object.hasOwn(ICONS,r.name)||r.type==='deco'&&!Object.hasOwn(DECO,r.kind))return null;
    if(r.type==='img'&&!/^data:image\/(png|jpeg|webp);base64,/.test(r.src))return null;
    if(r.type==='text'){r.w=num(e.w,undefined,4,2400);r.h=num(e.h,undefined,4,2400);if(r.w==null||r.h==null){r.wrap=false;r.w=undefined;}}
    else{r.w=Math.round(clamp(r.w,1,1200));r.h=Math.round(clamp(r.h,1,1200));}
    if(r.type==='rect')r.stroke=Math.round(clamp(r.stroke,1,48));
    if(r.type==='screw'){if(!Object.hasOwn(SCREW.HEADS,r.head))r.head='cap';if(!Object.hasOwn(SCREW.DRIVES,r.drive))r.drive='hex';r.k=clamp(r.k,.2,4);}
    if(typeof e.cx==='string')r.cx=e.cx.slice(0,20);
    if(Array.isArray(e.g)){const g=e.g.filter(x=>typeof x==='string').slice(0,8).map(x=>x.slice(0,20));if(g.length)r.g=g;}
    return r;}).filter(Boolean);
  return newDoc({id:typeof o.id==='string'?o.id.slice(0,20):uid(),name:String(o.name||'未命名标签').slice(0,40),auto:o.auto!==false,len:Math.round(num(o.len,320,MIN_LEN,MAX_LEN)),
    pad:Math.round(num(o.pad,12,0,160)),ink:Math.round(num(o.ink,118,40,220)),data:typeof o.data==='string'?o.data:'',els});
}

/* ===== 预设 ===== 用一套很小的排版积木拼出来：行、列、底框 */
const PRESETS=(()=>{
  const W=e=>e&&e.put?e:leaf(e), SAMPLE={now:Date.now(),seq:1},leaf=e=>{if(e.type==='text')fitText(e);else if(e.type==='screw')fitScrew(e);const m=resolve(e,SAMPLE);return {w:m.w,h:m.h,put:(x,y)=>[{...e,id:uid(),x:Math.round(x),y:Math.round(y)}]};};
  const sum=(a,k)=>a.reduce((t,n)=>t+n[k],0),max=(a,k)=>Math.max(...a.map(n=>n[k]));
  const row=(gap,...k)=>{k=k.map(W);const h=max(k,'h');return {w:sum(k,'w')+gap*(k.length-1),h,put(x,y){const o=[];for(const n of k){o.push(...n.put(x,y+(h-n.h)/2));x+=n.w+gap;}return o;}};};
  const col=(gap,al,...k)=>{k=k.map(W);const w=max(k,'w');return {w,h:sum(k,'h')+gap*(k.length-1),put(x,y){const o=[];for(const n of k){o.push(...n.put(x+(w-n.w)*al,y));y+=n.h+gap;}return o;}};};
  const box=(kind,px,py,n,{dx=0,dy=0,...o}={})=>{n=W(n);const w=Math.round(n.w+px*2),h=Math.round(o.h||n.h+py*2);return {w,h,put:(x,y)=>[...leaf(D(kind,{w,h,...o})).put(x,y),...n.put(x+px+dx,y+(h-n.h)/2+dy)]};};
  const gap=w=>({w,h:1,put:()=>[]});
  const t=(text,size,font='ChillRound',o={})=>T(text,{size,font,bold:font==='ChillRound'||font==='WenKai'||font==='Fredoka',lh:1.06,...o});
  const s=(text,size,o={})=>T(text,{size,bold:false,lh:1.12,...o});
  const L=(name,node,o={})=>()=>{SAMPLE.row=parseTable(o.doc?.data||'').rows[0];const n=W(node());return newDoc({name,els:n.put(o.x??10,(HEAD-n.h)/2),pad:o.pad??10,...o.doc});};
  const ln=(h=70)=>R({w:2,h,fill:true});
  /* 螺丝：左边写字，右边画实物大小的图，换规格时图往右伸，不会撞到字 */
  const big=(v,o={})=>T(v,{size:50,font:'Bebas',bold:false,lh:1,...o}),nail=(name,sp,head,sub,o)=>L(name,()=>row(16,col(2,0,big(sp),s(sub,20)),N(sp,head,o)));
  return {
  '螺丝':[
    nail('杯头螺丝','M3×8','cap','杯头内六角'),
    nail('沉头螺丝','M3×10','flat','沉头内六角'),
    nail('半圆头螺丝','M4×12','button','半圆头内六角'),
    nail('盘头螺丝','M3×6','pan','盘头十字'),
    nail('外六角螺丝','M5×16','hex','外六角'),
    nail('自攻螺丝','M3×12','tap','自攻十字'),
    nail('机米','M3×5','set','机米内六角'),
    nail('螺母','M3','nut','螺母'),
    nail('垫片','M4','washer','垫片'),
    nail('铜柱','M3×10+6','standoff','铜柱'),
    L('螺丝加材质',()=>row(14,N('M3×8','cap'),col(2,0,big('M3×8'),row(6,T('304',{size:21,tone:'inv',lh:1.2}),s('不锈钢 约 200 颗',20))))),
    L('一格多种长度',()=>row(14,T('M3',{size:66,font:'Bebas',bold:false,tone:'inv',lh:1.12}),col(4,0,t('6 / 8 / 10 / 12',34,'Bebas'),s('杯头内六角 304',21)),N('M3×8','cap',{front:false}))),
    L('批量螺丝清单',()=>row(12,col(0,0,big('{规格}',{size:48,wrap:true,w:156}),s('{类型} {材质}',20,{wrap:true,w:156})),N('{类型} {规格}','cap')),{doc:{data:'类型\t规格\t材质\n杯头\tM3×8\t304\n杯头\tM3×12\t304\n沉头\tM3×10\t12.9 级\n半圆头\tM4×10\t304\n外六角\tM5×16\t8.8 级\n自攻十字\tM3×12\t镀锌\n螺母\tM3\t304\n垫片\tM3\t304\n铜柱\tM3×10+6\t黄铜'}}),
  ],
  '收纳':[
    L('五金工具',()=>row(14,I('wrench',68),col(4,0,t('五金工具',42,'Smiley'),s('螺丝 / 垫片 / 扎带',21)))),
    L('电池盒',()=>box('pill',26,0,row(10,I('battery-charging',58,{tone:'w'}),t('电池',50,'HuangYou',{tone:'w'})),{h:80,fill:true})),
    L('数据线',()=>box('tag',0,0,row(8,gap(38),I('usb',50),t('数据线',38),gap(12)),{h:82})),
    L('药箱',()=>row(12,I('first-aid-kit',76),col(2,0,t('家庭药箱',44,'HuangYou'),s('每半年检查一次有效期',19)))),
    L('换季衣物',()=>box('scallop',26,0,row(12,I('hoodie',48,{line:true}),t('冬季厚衣服',34,'KuaiLe')),{h:92})),
    L('杂物盒',()=>row(12,t('杂物',64,'Smiley'),ln(60),s('找不到的\n先来这里翻',23))),
    L('编号抽屉',()=>row(12,T('A{序号}',{size:62,font:'Bebas',bold:false,tone:'inv',lh:1.1}),col(3,0,t('第 {序号} 层抽屉',32),s('电阻 / 电容 / 排针',20)))),
    L('玩具',()=>box('burst',46,0,row(8,I('lego',38),t('玩具箱',32,'KuaiLe')),{h:94})),
  ],
  '厨房':[
    L('开封日期',()=>row(12,I('jar-label',66,{line:true}),col(4,0,t('番茄酱',34,'HuangYou'),s('开封 {日期}\n吃完 {日期+14}',21)))),
    L('冷冻',()=>row(10,I('snowflake',62,{line:true}),col(3,0,t('牛腩 500g',34),s('冻于 {日期}',22)),ln(60),t('冷冻',36,'Smiley'))),
    L('盐',()=>box('notch',26,0,t('盐',58,'MaShan'),{h:88})),
    L('糖',()=>box('classic',28,0,t('白砂糖',44,'XiaoWei'),{h:88})),
    L('咖啡豆',()=>row(12,I('coffee-bean',64),col(1,0,t('Ethiopia',31,'Pacifico',{lh:1.55}),s('中浅烘 / 烘焙于 {日期}',19)))),
    L('茶叶',()=>row(12,t('正山小种',46,'ZhiMang'),ln(56),s('武夷山\n2026 春',21,{font:'XiaoWei'}))),
    L('剩菜',()=>box('bubble',18,0,t('今天之内吃掉我',28,'KuaiLe'),{h:88,dy:-7})),
    L('辣',()=>row(10,I('fire',66),t('特辣',56,'HuangYou'),I('pepper',56))),
    L('杂粮',()=>box('double',20,0,row(10,I('grains',48,{line:true}),col(1,0,t('五谷杂粮',30,'WenKai'),s('{日期} 装罐',18))),{h:88})),
  ],
  '日期':[
    L('保质期',()=>row(12,T('保质期',{size:30,tone:'inv',lh:1.5}),col(3,0,T('{日期+30}',{size:46,font:'Bebas',bold:false,lh:1}),s('生产 {日期}',20)))),
    L('更换滤芯',()=>row(12,I('drop',60),col(3,0,t('净水器滤芯',30),s('本次更换 {日期}',21),s('下次更换 {日期+180}',21)))),
    L('当天',()=>row(10,I('calendar-check',60),T('{日期}',{size:56,font:'Bebas',bold:false,lh:1}))),
    L('浇水',()=>row(12,I('potted-plant',72),col(4,0,t('龟背竹',34,'KuaiLe'),s('每 7 天浇透一次',21)))),
    L('像素日期',()=>box('dash',18,0,col(4,0,T('{日期}',{size:36,font:'FusionPixel',bold:false,lh:1}),T('记得打卡',{size:24,font:'FusionPixel',bold:false,lh:1})),{h:86})),
  ],
  '线缆网络':[
    ()=>{const m=()=>W(row(8,I('broadcast',40),t('路由器',34))),a=m(),y=(HEAD-a.h)/2,half=a.w+44,els=[...a.put(22,y),...leaf(R({w:2,h:96,fill:true})).put(half,0)];
      for(const e of a.put(22,y))els.push({...e,id:uid(),x:half*2+2-e.x-e.w,y:HEAD-e.y-e.h,rot:180});return newDoc({name:'线缆对折',auto:false,len:half*2+2,els});},
    ()=>{const m=()=>W(t('主机 HDMI',34,'Smiley')),a=m(),y=(HEAD-a.h)/2,half=a.w+44,els=[...a.put(22,y),...leaf(D('l-dash',{w:96,h:2,t:2,rot:90})).put(half,0).map(e=>({...e,w:2,h:96}))];
      for(const e of a.put(22,y))els.push({...e,id:uid(),x:half*2+2-e.x-e.w,y:HEAD-e.y-e.h,rot:180});return newDoc({name:'显示器线',auto:false,len:half*2+2,els});},
    L('Wi-Fi',()=>row(12,Q('WIFI:T:WPA;S:my-wifi;P:12345678;;',{w:87,h:87}),col(3,0,row(8,I('wifi-high',34),t('my-wifi',34,'Fredoka')),s('密码 12345678',23),s('扫码直接连接',18)))),
    L('网线端口',()=>row(12,T('P{序号:2}',{size:58,font:'Bebas',bold:false,tone:'inv',lh:1.15}),col(3,0,t('书房网口',32),s('192.168.1.{序号}',21,{font:'Consolas'})))),
    L('插头',()=>row(10,I('plug',60),t('冰箱',46),t('勿拔',46,'ChillRound',{tone:'inv'}))),
    L('硬盘',()=>row(12,I('hard-drives',64),col(3,0,t('BACKUP 01',26,'PressStart',{lh:1.1}),s('照片与视频 / 4 TB',21)))),
  ],
  '办公':[
    L('文件夹',()=>row(12,I('folder',66),col(3,0,t('2026 合同',38,'Smiley'),s('归档 {日期}',21)))),
    L('资产编号',()=>row(14,col(4,0,t('固定资产',28),B('ZC-{序号:4}',{w:202,h:54})),I('seal-check',56))),
    L('姓名贴',()=>box('round',22,0,row(12,I('student',52),t('姓名',46,'WenKai')),{h:86})),
    L('机密',()=>box('double',24,0,row(10,I('lock-key',46),t('内部资料',40,'XiaoWei')),{h:86})),
    L('待办',()=>row(10,I('check-circle',56),t('已检查',42,'Smiley'),s('{日期}\n{时间}',22))),
    L('价格',()=>box('ticket',34,0,row(8,t('¥',34,'Fredoka'),t('29.9',62,'Bebas')),{h:88,fill:false})),
    L('折扣',()=>box('ribbon',44,0,t('限时特价',38,'HuangYou',{tone:'w'}),{h:78,fill:true})),
  ],
  '警示':[
    L('易碎',()=>row(12,T('易碎',{size:62,font:'HuangYou',bold:false,tone:'inv',lh:1.2}),s('轻拿轻放\n请勿倒置',26,{bold:true}),I('arrow-fat-lines-up',62))),
    L('高温',()=>col(6,.5,D('p-hazard',{w:230,h:18}),row(10,I('warning',46),t('小心高温',38,'Smiley')),D('p-hazard',{w:230,h:18}))),
    L('有电',()=>row(12,I('lightning',76),col(2,0,t('有电危险',42,'HuangYou'),s('非专业人员请勿打开',20)))),
    L('禁止',()=>row(12,I('prohibit',76),t('请勿触碰',46,'Smiley'))),
    L('请随手关门',()=>row(12,I('door',66),t('请随手关门',38,'KuaiLe'))),
  ],
  '礼物心意':[
    L('谢谢',()=>row(12,I('heart',46),t('Thank you',44,'Pacifico',{lh:1.6}),I('heart',46))),
    L('生日',()=>box('p-confetti',0,0,t('生日快乐',40,'KuaiLe',{tone:'inv',lh:1.25}),{w:300,h:96,dx:62})),
    L('手作',()=>box('stamp',26,0,row(10,I('hand-heart',46),col(0,0,t('手工制作',30,'WenKai'),t('made with love',24,'Caveat'))),{h:94})),
    L('送给你',()=>col(6,.5,row(10,t('送给最好的你',36,'ZhiMang'),I('gift',36)),D('l-vine',{w:250,h:22}))),
    L('平安喜乐',()=>box('classic',30,0,t('平安喜乐',46,'MaShan'),{h:90})),
    L('晚安',()=>row(12,I('moon-stars',62),col(2,0,t('晚安好梦',38,'HuangYou'),D('l-star',{w:150,h:16})))),
  ],
  '宠物植物':[
    L('猫粮',()=>row(12,I('cat',70),col(3,0,t('猫主子口粮',34,'KuaiLe'),s('早晚各 30 g',21)),I('paw-print',44))),
    L('狗狗',()=>box('bubble',20,0,row(8,I('dog',42),t('汪！开饭了',28,'KuaiLe')),{h:92,dy:-7})),
    L('多肉',()=>row(12,I('cactus',72),col(4,0,t('少浇水',38,'HuangYou'),D('l-wave',{w:130,h:12})))),
    L('种子',()=>row(12,I('clover',60),col(3,0,t('小番茄种子',30,'WenKai'),s('播种 {日期}',20)),D('l-vine',{w:90,h:24}))),
  ]};
})();
